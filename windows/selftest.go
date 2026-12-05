//go:build windows

package main

// --selftest 폴더: 사람 손 없이 앱을 한 번 돌려 보고(받기 → 게임 열기 → 화면 찍기 → 나중 파일 → 전체화면 → 바깥 주소 → 로그인 서버)
// 폴더에 result.json·log.txt·shot*.png를 남기고 끈다. GitHub Actions 윈도우 러너에서 돌림(.github/workflows/windows-app.yml).

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unsafe"

	"dithercrawl/windows/site"
)

type selfTest struct {
	dir     string
	mu      sync.Mutex
	logs    []string
	res     map[string]any
	loadCh  chan struct{}
	loadOne sync.Once
	opens   []string
	login   string
	t0      time.Time
	done    sync.Once
}

func newSelfTest(dir string) *selfTest {
	os.MkdirAll(dir, 0o755)
	t := &selfTest{dir: dir, res: map[string]any{}, loadCh: make(chan struct{}), t0: time.Now()}
	go t.run()
	go func() { // 무슨 일이 있어도 6분 뒤엔 끝
		time.Sleep(6 * time.Minute)
		t.log("timeout")
		t.finish()
	}()
	return t
}

func (t *selfTest) log(s string) {
	t.mu.Lock()
	t.logs = append(t.logs, fmt.Sprintf("%7.2fs %s", time.Since(t.t0).Seconds(), s))
	t.mu.Unlock()
}

func (t *selfTest) set(k string, v any) { t.mu.Lock(); t.res[k] = v; t.mu.Unlock() }

func (t *selfTest) updated(r site.Result, n int, e string) {
	t.log(fmt.Sprintf("update %v changed=%d err=%q", r, n, e))
	t.set("update", map[string]any{"result": r.String(), "changed": n, "err": e, "sec": time.Since(t.t0).Seconds()})
}

func (t *selfTest) loaded() { t.loadOne.Do(func() { close(t.loadCh) }) }

func (t *selfTest) opened(u string) {
	t.mu.Lock()
	t.opens = append(t.opens, u)
	t.mu.Unlock()
	t.log("open external " + u)
}

func (t *selfTest) loginURL(u string) { t.mu.Lock(); t.login = u; t.mu.Unlock(); t.log("login url " + u) }

func (t *selfTest) finish() {
	t.done.Do(func() {
		t.mu.Lock()
		t.res["log"] = t.logs
		t.res["opened"] = t.opens
		b, _ := json.MarshalIndent(t.res, "", "  ")
		t.mu.Unlock()
		os.WriteFile(filepath.Join(t.dir, "result.json"), b, 0o644)
		os.WriteFile(filepath.Join(t.dir, "log.txt"), []byte(strings.Join(t.logs, "\n")), 0o644)
	})
}

// eval: UI 스레드에서 스크립트를 돌리고 결과를 기다림
func (t *selfTest) eval(code string) string {
	ch := make(chan string, 1)
	ui(func() { web.exec(code, func(hr uintptr, s string) { ch <- s }) })
	select {
	case s := <-ch:
		return s
	case <-time.After(20 * time.Second):
		return "timeout"
	}
}

func (t *selfTest) cdpEval(expr string) string {
	ch := make(chan string, 1)
	p, _ := json.Marshal(map[string]any{"expression": expr, "userGesture": true, "awaitPromise": true, "returnByValue": true})
	ui(func() { web.cdp("Runtime.evaluate", string(p), func(hr uintptr, s string) { ch <- fmt.Sprintf("%#x %s", hr, s) }) })
	select {
	case s := <-ch:
		return s
	case <-time.After(20 * time.Second):
		return "timeout"
	}
}

func (t *selfTest) shot(name string) {
	ch := make(chan bool, 1)
	path := filepath.Join(t.dir, name)
	ui(func() { web.capture(path, func(ok bool) { ch <- ok }) })
	select {
	case ok := <-ch:
		t.log(fmt.Sprintf("shot %s %v", name, ok))
	case <-time.After(20 * time.Second):
		t.log("shot timeout " + name)
	}
}

func (t *selfTest) state() map[string]any {
	ch := make(chan map[string]any, 1)
	ui(func() {
		wr := windowRect(hwnd)
		mi := monitorOf(hwnd)
		var cr rect
		call(pGetClientRect, hwnd, uintptr(unsafe.Pointer(&cr)))
		mx := monitorExOf(hwnd)
		cur, _ := displayMode(&mx.Device[0], enumCurrent)
		ch <- map[string]any{"full": dispMode != "window", "mode": dispMode, "changed": dispChanged, "client": [2]int32{cr.Right, cr.Bottom}, "disp": [3]uint32{cur.PelsWidth, cur.PelsHeight, cur.DisplayFrequency}, "win": wr, "monitor": mi.Monitor, "fg": call(pGetForegroundWindow) == hwnd, "dpi": dpiOf(hwnd)}
	})
	return <-ch
}

func (t *selfTest) run() {
	defer func() {
		if r := recover(); r != nil {
			t.log(fmt.Sprint("panic: ", r))
		}
		t.finish()
		ui(func() { postMessage(hwnd, wmClose, 0, 0) })
	}()
	select {
	case <-t.loadCh:
	case <-time.After(4 * time.Minute):
		t.log("game never loaded")
		t.shot("shot-boot.png")
		return
	}
	t.set("loadedSec", time.Since(t.t0).Seconds())
	time.Sleep(12 * time.Second) // 게임 첫 로딩(지도 굽기)·타이틀
	probe := `JSON.stringify({href:location.href,title:document.title,dc:!!window.DCApp,pc:!!(window.DCApp&&DCApp.pc),info:window.DCApp&&DCApp.info(),saveNow:typeof saveNow,toast:typeof toast,auth:typeof DCAppAuth,errs:window.__dcErr||[],w:innerWidth,h:innerHeight,dpr:devicePixelRatio,ua:navigator.userAgent,fonts:document.fonts.status,titleOpen:!!window.titleOpen,loading:!!(document.getElementById('loading')&&getComputedStyle(document.getElementById('loading')).display!=='none'),fullbtn:(document.getElementById('fullbtn')||{}).style&&document.getElementById('fullbtn').style.display})`
	t.set("probe", t.eval(probe))
	t.shot("shot1-title.png")

	// 나중 파일(스킬 GIF): 받아서 내주는지
	t.eval(`window.__lz='wait';fetch('gallery-skills/fs_u_seal.gif').then(r=>r.blob().then(b=>{window.__lz=r.status+' '+r.headers.get('content-type')+' '+b.size})).catch(e=>{window.__lz='err '+e});1`)
	time.Sleep(6 * time.Second)
	t.set("lazy", t.eval(`String(window.__lz)`))
	t.eval(`window.__mz='wait';fetch('no/such/file.js').then(r=>{window.__mz=r.status}).catch(e=>{window.__mz='err'});1`)

	// 전체화면: F11 키 → 상태, 다시 F11, Alt+Enter, 사용자 손짓 있는 requestFullscreen(DevTools)
	ui(func() { bringToFront(hwnd); chromium.Focus() })
	time.Sleep(800 * time.Millisecond)
	sendKeys([]uint16{vkF11, vkF11}, []bool{false, true})
	time.Sleep(2 * time.Second)
	t.set("f11_on", t.state())
	t.set("f11_doc", t.eval(`!!document.fullscreenElement`))
	t.shot("shot2-full.png")
	sendKeys([]uint16{vkF11, vkF11}, []bool{false, true})
	time.Sleep(2 * time.Second)
	t.set("f11_off", t.state())
	sendKeys([]uint16{vkMenu, 0x0D, 0x0D, vkMenu}, []bool{false, false, true, true})
	time.Sleep(2 * time.Second)
	t.set("altenter_on", t.state())
	t.eval(`document.fullscreenElement&&document.exitFullscreen();1`)
	time.Sleep(2 * time.Second)
	t.set("cdp_full", t.cdpEval(`document.documentElement.requestFullscreen().then(()=>'ok',e=>'err '+e)`))
	time.Sleep(2 * time.Second)
	t.set("cdp_on", t.state())
	t.eval(`document.fullscreenElement&&document.exitFullscreen();1`)
	time.Sleep(2 * time.Second)
	t.set("cdp_off", t.state())

	// 화면 모드(1.1): 메뉴 「화면」이 쓰는 DCApp.setDisplay → 앱이 DCDisplay(상태)
	t.eval(`DCApp.setDisplay({mode:'window'});1`)
	time.Sleep(1500 * time.Millisecond)
	t.eval(`DCApp.getDisplay();1`)
	time.Sleep(800 * time.Millisecond)
	st0 := t.eval(`JSON.stringify(window.GameMenu?GameMenu.app:'no menu.js')`)
	t.set("disp_state", st0)
	t.eval(`DCApp.setDisplay({mode:'window',w:1024,h:576});1`)
	time.Sleep(1500 * time.Millisecond)
	t.set("disp_win1024", t.state())
	t.set("disp_win1024_page", t.eval(`JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,VW:typeof VW!=='undefined'?VW:0,VH:typeof VH!=='undefined'?VH:0})`))
	t.eval(`DCApp.setDisplay({mode:'borderless'});1`)
	time.Sleep(1500 * time.Millisecond)
	t.set("disp_borderless", t.state())
	t.eval(`toggleMenu(true);GameMenu.tab('disp');1`)
	time.Sleep(1200 * time.Millisecond)
	t.shot("shot4-menu-borderless.png")
	// 전체화면: 바탕 화면이 아닌 해상도 하나로 바꿔 보고 → 창 모드로 돌아오면 바탕 화면 해상도로
	var ds struct {
		Mon   [3]int32
		Modes [][3]int32
	}
	if strings.HasPrefix(st0, "{") || strings.HasPrefix(st0, "\"{") {
		raw := st0
		var sv string
		if json.Unmarshal([]byte(st0), &sv) == nil {
			raw = sv
		}
		json.Unmarshal([]byte(raw), &ds)
	}
	pick := [3]int32{}
	for _, m := range ds.Modes {
		if (m[0] != ds.Mon[0] || m[1] != ds.Mon[1]) && m[0] <= ds.Mon[0] {
			pick = m
			break
		}
	}
	t.set("disp_pick", pick)
	if pick[0] > 0 {
		t.eval(fmt.Sprintf(`DCApp.setDisplay({mode:'full',w:%d,h:%d});1`, pick[0], pick[1]))
		time.Sleep(3 * time.Second)
		t.set("disp_full", t.state())
		t.set("disp_full_page", t.eval(`JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,VW:typeof VW!=='undefined'?VW:0,VH:typeof VH!=='undefined'?VH:0,ok:document.getElementById('dispok').className})`))
		t.shot("shot5-menu-full.png")
		t.eval(`document.querySelector('#menu [data-s=keep]').click();1`)
	}
	sendKeys([]uint16{vkMenu, 0x0D, 0x0D, vkMenu}, []bool{false, false, true, true}) // Alt+Enter: 전체화면 → 창 모드
	time.Sleep(2500 * time.Millisecond)
	t.set("disp_altenter_back", t.state())
	t.eval(`DCApp.setDisplay({mode:'window',w:1280,h:720});1`)
	time.Sleep(1500 * time.Millisecond)
	t.set("disp_win1280", t.state())
	t.shot("shot6-menu-window.png")
	t.set("disp_errs", t.eval(`JSON.stringify(window.__dcErr||[])`))
	t.eval(`toggleMenu(false);1`)

	// 바깥 주소는 막고 브라우저로
	t.eval(`window.open('https://example.com/popup');1`)
	t.eval(`location.href='https://example.com/nav';1`)
	time.Sleep(2 * time.Second)
	t.set("after_nav", t.eval(`location.href`))

	// 로그인: 게임이 DCApp.signIn → 로그인 서버 주소 → 페이지·SDK가 열리는지 → 가짜 토큰을 넘기면 DCAppAuth까지
	t.eval(`DCApp.signIn();1`)
	time.Sleep(1500 * time.Millisecond)
	t.mu.Lock()
	lu := t.login
	t.mu.Unlock()
	if lu != "" {
		base := lu[:strings.Index(lu, "/login")]
		lr := map[string]any{}
		for _, p := range []string{"/login", "/vendor/firebase/firebase-auth.js", "/fonts/Galmuri11.woff2", "/game.js"} {
			r, err := http.Get(base + p)
			if err != nil {
				lr[p] = err.Error()
				continue
			}
			io.Copy(io.Discard, r.Body)
			r.Body.Close()
			lr[p] = r.StatusCode
		}
		s := lu[strings.Index(lu, "#s=")+3:]
		r, err := http.Post(base+"/auth", "application/json", strings.NewReader(`{"s":"`+s+`","id":"fake-token"}`))
		if err == nil {
			lr["auth"] = r.StatusCode
			r.Body.Close()
		} else {
			lr["auth"] = err.Error()
		}
		t.set("login", lr)
		time.Sleep(3 * time.Second)
		t.set("after_login", t.eval(`JSON.stringify({errs:(window.__dcErr||[]).slice(-5),note:(document.querySelector('#cloudnote,#ocloud')||{}).textContent||''})`))
	}
	t.shot("shot3-end.png")
	t.set("missing", t.eval(`String(window.__mz)`)) // 없는 파일 → 404
	t.set("errs_end", t.eval(`JSON.stringify(window.__dcErr||[])`))
	_ = unsafe.Pointer(nil)
}
