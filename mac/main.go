//go:build darwin

// 디더 크롤 맥 앱 (윈도우 앱 windows/와 같은 틀).
// 앱 안에는 게임이 없고, 켤 때 GitHub에서 main의 게임 파일을 받아(바뀐 것만, windows/site 패키지 그대로)
// ~/Library/Application Support/DitherCrawl/site 에 두고, 이 맥 안에서만 열리는 작은 서버
// http://localhost:{포트}/dither-crawl/ 로 내준다 → WKWebView 창(app.m)이 그 주소를 연다.
// localhost는 cloud.js의 주소 검사·Firebase 승인 도메인에 들어 있어 구글 저장이 그대로 돈다.
// 구글 로그인은 웹뷰 안에서 막혀서 윈도우 앱처럼 기본 브라우저로 왕복(windows/login 패키지 그대로).
package main

/*
#cgo CFLAGS: -mmacosx-version-min=11.0 -Wno-deprecated-declarations
#cgo LDFLAGS: -framework Cocoa -framework WebKit -mmacosx-version-min=11.0
#include <stdlib.h>
#include "app.h"
*/
import "C"

import (
	_ "embed"
	"encoding/json"
	"flag"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
	"unsafe"

	"dithercrawl/windows/login"
	"dithercrawl/windows/site"
)

// 빌드 때 -ldflags "-X main.appName=…"
var appName = "1.0"

// 게임 주소의 포트. 저장(localStorage)은 주소(포트 포함)마다 따로라 늘 같은 포트를 쓴다.
// 다른 프로그램이 쓰고 있으면 다음 것(그때는 저장이 따로 보임).
var gamePorts = []int{47615, 47616, 47617, 47618}

//go:embed boot.html
var bootHTML string

//go:embed inject.js
var injectJS string

const testInjectJS = `window.__dcErr=[];addEventListener('error',function(e){__dcErr.push(String(e.message)+' @'+e.filename+':'+e.lineno)});addEventListener('unhandledrejection',function(e){__dcErr.push('rej '+String(e.reason&&e.reason.stack||e.reason))});`

var (
	dataDir  string
	st       *site.Site
	debug    bool
	port     int
	gameBase string // http://localhost:{port}/dither-crawl/

	uiMu sync.Mutex
	uiQ  []func()

	// 아래는 메인 스레드에서만
	ready, updating, firstRun, gameLoaded, full bool
	boot                                       = bootState{Pct: -1}
	note                                       string

	loginSrv     *login.Server
	loginWaiting bool
	pendingAuth  string

	test *selfTest
)

type bootState struct {
	Msg   string  `json:"msg"`
	Pct   float64 `json:"pct"`
	Sub   string  `json:"sub"`
	Retry bool    `json:"retry"`
}

func init() { runtime.LockOSThread() } // Cocoa는 메인 스레드에서만

func main() {
	flag.BoolVar(&debug, "debug", false, "웹 검사기(오른쪽 클릭 → 요소 검사) 켜기")
	testDir := flag.String("selftest", "", "시험: 이 폴더에 결과를 남기고 혼자 돌려 본 뒤 끔")
	dataFlag := flag.String("data", "", "데이터 폴더(기본 ~/Library/Application Support/DitherCrawl)")
	flag.Parse()

	if *testDir != "" {
		test = newSelfTest(*testDir)
		dataDir = filepath.Join(*testDir, "data")
		if b := os.Getenv("DC_BRANCH"); b != "" { // 시험: 그 가지의 게임 파일로 (Pages와 다른 파일은 raw에서)
			site.Branch = b
		}
	} else {
		home, _ := os.UserHomeDir()
		dataDir = filepath.Join(home, "Library", "Application Support", "DitherCrawl")
	}
	if *dataFlag != "" {
		dataDir = *dataFlag
	}
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		fmt.Fprintln(os.Stderr, "데이터 폴더를 만들지 못했어요:", dataDir, err)
		os.Exit(1)
	}
	st = site.New(dataDir)
	st.UA = "DitherCrawlApp/" + appName + " (Mac)"
	st.Token = os.Getenv("DC_GH_TOKEN")

	var err error
	if port, err = startServer(); err != nil {
		fmt.Fprintln(os.Stderr, "게임 서버를 띄우지 못했어요:", err)
		os.Exit(1)
	}
	gameBase = fmt.Sprintf("http://localhost:%d/dither-crawl/", port)
	if test != nil {
		test.log("game base " + gameBase)
	}

	info, _ := json.Marshal(map[string]string{"app": appName, "os": "mac"})
	infoLit, _ := json.Marshal(string(info))
	inj := C.CString(strings.Replace(injectJS, "'__INFO__'", string(infoLit), 1))
	tinj := C.CString("")
	if test != nil {
		tinj = C.CString(testInjectJS)
	}
	dbg := 0
	if debug || test != nil {
		dbg = 1
	}
	C.dcRun(inj, tinj, C.int(dbg)) // 돌아오지 않음
}

// ---------------------------------------------------------------- 메인 스레드로

func ui(f func()) {
	uiMu.Lock()
	uiQ = append(uiQ, f)
	uiMu.Unlock()
	C.dcWake()
}

//export goRunQueued
func goRunQueued() {
	uiMu.Lock()
	q := uiQ
	uiQ = nil
	uiMu.Unlock()
	for _, f := range q {
		f()
	}
}

func cstr(s string, f func(*C.char)) {
	c := C.CString(s)
	defer C.free(unsafe.Pointer(c))
	f(c)
}

func js(code string) {
	if ready {
		cstr(code, func(c *C.char) { C.dcEval(c) })
	}
}

func loadURL(u string) { cstr(u, func(c *C.char) { C.dcLoadURL(c) }) }

func openURL(u string) bool {
	ok := false
	cstr(u, func(c *C.char) { ok = C.dcOpenURL(c) != 0 })
	return ok
}

func openExternal(u string) {
	if !strings.HasPrefix(u, "https://") && !strings.HasPrefix(u, "http://") {
		return
	}
	if test != nil {
		test.log("open " + u)
		return
	}
	openURL(u)
}

// ---------------------------------------------------------------- 게임 파일 서버 (127.0.0.1·::1에만)

func startServer() (int, error) {
	ports := gamePorts
	if test != nil {
		ports = []int{0} // 시험은 빈 포트
	}
	var last error
	for _, p := range ports {
		ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err != nil {
			last = err
			continue
		}
		p = ln.Addr().(*net.TCPAddr).Port
		lns := []net.Listener{ln}
		if ln6, err := net.Listen("tcp", fmt.Sprintf("[::1]:%d", p)); err == nil { // 웹뷰가 localhost를 ::1로 먼저 찾을 때
			lns = append(lns, ln6)
		}
		srv := &http.Server{Handler: gameHandler{p}, ReadHeaderTimeout: 10 * time.Second}
		for _, l := range lns {
			go srv.Serve(l)
		}
		return p, nil
	}
	return 0, last
}

type gameHandler struct{ port int }

func (g gameHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	p := fmt.Sprint(g.port)
	if r.Host != "localhost:"+p && r.Host != "127.0.0.1:"+p && r.Host != "[::1]:"+p { // DNS 리바인딩 막기
		http.Error(w, "bad host", http.StatusForbidden)
		return
	}
	if r.Method != "GET" && r.Method != "HEAD" {
		http.Error(w, "method", http.StatusMethodNotAllowed)
		return
	}
	if r.URL.Path == "/" {
		http.Redirect(w, r, site.Path, http.StatusFound)
		return
	}
	pages := "https://" + site.Host
	rel, file, lazy, ok := st.Resolve(pages + r.URL.EscapedPath())
	if !ok { // 받아 둔 목록에 없는 주소: 인터넷(Pages)으로
		http.Redirect(w, r, pages+r.URL.RequestURI(), http.StatusFound)
		return
	}
	if lazy { // 나중에 받는 파일(도감 사진·스킬 GIF): 지금 받음
		if err := st.Lazy(rel); err != nil {
			if test != nil {
				test.log("lazy fail " + rel + ": " + err.Error())
			}
			http.Redirect(w, r, pages+r.URL.RequestURI(), http.StatusFound)
			return
		}
	}
	f, err := os.Open(file)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		http.NotFound(w, r)
		return
	}
	h := w.Header()
	h.Set("Content-Type", site.Mime(rel))
	h.Set("Cache-Control", "no-cache")
	h.Set("Access-Control-Allow-Origin", "*")
	http.ServeContent(w, r, "", fi.ModTime(), f) // Range(소리)·If-Modified-Since
}

// ---------------------------------------------------------------- 창에서 오는 것 (메인 스레드)

//export goReady
func goReady() {
	ready = true
	cstr(bootHTML, func(c *C.char) { C.dcLoadHTML(c) })
	startUpdate()
}

type pageMsg struct {
	T string `json:"t"`
	U string `json:"u"`
}

//export goMessage
func goMessage(body, page *C.char) {
	var m pageMsg
	if json.Unmarshal([]byte(C.GoString(body)), &m) != nil {
		return
	}
	game := strings.HasPrefix(C.GoString(page), gameBase)
	switch m.T {
	case "boot":
		pushBoot()
	case "retry":
		if !game {
			startUpdate()
		}
	case "signin":
		if game {
			startLogin()
		}
	case "open":
		if game {
			openExternal(m.U)
		}
	case "full":
		if game {
			C.dcToggleFull()
		}
	}
}

//export goNav
func goNav(u *C.char, ok C.int) {
	src := C.GoString(u)
	if test != nil {
		test.log(fmt.Sprintf("navigated %v %s", ok != 0, src))
	}
	if !strings.HasPrefix(src, gameBase) {
		return
	}
	gameLoaded = ok != 0
	if !gameLoaded {
		if strings.TrimSuffix(src, "index.html") == gameBase {
			setBoot(bootState{Msg: "게임을 열지 못했어요.", Pct: -1, Sub: src, Retry: true})
			cstr(bootHTML, func(c *C.char) { C.dcLoadHTML(c) })
		}
		return
	}
	pushFull()
	deliverAuth()
	if note != "" {
		n := note
		note = ""
		time.AfterFunc(4*time.Second, func() {
			ui(func() {
				b, _ := json.Marshal(n)
				js("try{typeof toast==='function'&&toast(" + string(b) + ",5)}catch(e){};0")
			})
		})
	}
	if test != nil {
		test.loaded(src)
	}
}

//export goGone
func goGone() {
	if test != nil {
		test.log("web content process gone")
	}
	gameLoaded = false
	setBoot(bootState{Msg: "게임을 다시 여는 중…", Pct: -1})
	loadURL(gameBase)
}

//export goFull
func goFull(on C.int) {
	full = on != 0
	pushFull()
}

func pushFull() {
	if gameLoaded {
		js(fmt.Sprintf("window.__dcFull&&__dcFull(%v);0", full))
	}
}

//export goActive
func goActive() {
	// 브라우저 로그인에서 토큰 없이 돌아옴: 잠깐 뒤 게임 쪽 기다림을 풂(나중에 토큰이 와도 로그인은 됨)
	if !loginWaiting {
		return
	}
	time.AfterFunc(1500*time.Millisecond, func() {
		ui(func() {
			if loginWaiting && pendingAuth == "" {
				loginWaiting = false
				js("window.DCAppAuth&&DCAppAuth(null);0")
			}
		})
	})
}

// ---------------------------------------------------------------- 게임 파일 받기

func setBoot(b bootState) { boot = b; pushBoot() }

func pushBoot() {
	if gameLoaded {
		return
	}
	b, _ := json.Marshal(boot)
	js("window.S&&S(" + string(b) + ");0")
}

type progress struct{ first bool }

func (p progress) On(done, total int, bytes, totalBytes int64) {
	if total == 0 {
		return
	}
	pct := float64(done) / float64(total)
	if totalBytes > 0 {
		pct = float64(bytes) / float64(totalBytes)
	}
	head := "업데이트 받는 중"
	if p.first {
		head = "게임 파일 받는 중 (처음 한 번)"
	}
	msg := fmt.Sprintf("%s\n%d / %d개 · %.1f / %.1f MB", head, done, total, float64(bytes)/1048576, float64(totalBytes)/1048576)
	ui(func() { setBoot(bootState{Msg: msg, Pct: pct}) })
}

func (progress) Confirm(int, int64) bool { return true } // 맥: 묻지 않고 받음

func startUpdate() {
	if updating {
		return
	}
	updating = true
	firstRun = !st.Ready()
	if firstRun {
		setBoot(bootState{Msg: "게임 파일을 받을 준비 중…", Pct: -1})
	} else {
		setBoot(bootState{Msg: "업데이트 확인 중…", Pct: -1})
	}
	first := firstRun
	go func() {
		r := st.Update(progress{first})
		ui(func() { updating = false; updateDone(r) })
	}()
}

func updateDone(r site.Result) {
	if test != nil {
		test.updated(r, st.Changed, st.LastError)
	}
	if r == site.Empty || !st.Ready() {
		setBoot(bootState{Msg: "게임 파일을 받지 못했어요.\n인터넷에 연결한 뒤 다시 시도해 주세요.", Pct: -1, Sub: st.LastError, Retry: true})
		return
	}
	switch {
	case r == site.Offline:
		note = "인터넷에 연결하지 못해 받아 둔 판으로 시작해요"
	case r == site.Partial:
		note = "업데이트를 다 받지 못해 지난 판으로 시작해요<small>다음에 켤 때 이어 받아요</small>"
	case r == site.Updated && !firstRun:
		note = fmt.Sprintf("새 판으로 업데이트했어요 (파일 %d개)", st.Changed)
	}
	setBoot(bootState{Msg: "게임을 여는 중…", Pct: -1})
	loadURL(gameBase)
}

// ---------------------------------------------------------------- 구글 로그인 (브라우저 왕복)

func startLogin() {
	if loginSrv == nil {
		s, err := login.Start(st.Dir(), func(id, at string) { ui(func() { takeAuth(id, at) }) })
		if err != nil {
			js("window.DCAppAuth&&DCAppAuth(null,'nobrowser');0")
			return
		}
		loginSrv = s
	}
	u := loginSrv.NewURL()
	if test != nil {
		test.loginURL(u)
		return
	}
	if !openURL(u) {
		js("window.DCAppAuth&&DCAppAuth(null,'nobrowser');0")
		return
	}
	loginWaiting = true
}

func takeAuth(id, at string) {
	o := map[string]string{"id": id}
	if at != "" {
		o["at"] = at
	}
	b, _ := json.Marshal(o)
	pendingAuth = string(b)
	deliverAuth()
	if test == nil {
		C.dcFront()
	}
}

func deliverAuth() {
	if pendingAuth == "" || !gameLoaded {
		return
	}
	a := pendingAuth
	pendingAuth = ""
	loginWaiting = false
	js("window.DCAppAuth&&DCAppAuth(" + a + ");0")
}
