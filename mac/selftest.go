//go:build darwin

package main

// 시험(--selftest 폴더): GitHub 맥 러너에서 혼자 돌려 봄. 게임 파일 받기 → 게임 열기 → 상태 읽기·화면 찍기
// → 나중 파일(스킬 GIF) 받기 → 로그인 서버 → 훈련장 열기·화면 찍기 → result.json·log.txt·shot*.png 남기고 끔.

/*
#include <stdlib.h>
#include "app.h"
*/
import "C"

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

	"dithercrawl/windows/site"
)

type selfTest struct {
	dir   string
	t0    time.Time
	mu    sync.Mutex
	logf  *os.File
	res   map[string]any
	phase int
	login chan string
	done  bool
}

func newSelfTest(dir string) *selfTest {
	os.MkdirAll(dir, 0o755)
	f, _ := os.Create(filepath.Join(dir, "log.txt"))
	t := &selfTest{dir: dir, t0: time.Now(), logf: f, res: map[string]any{}, login: make(chan string, 1)}
	t.res["app"] = appName
	time.AfterFunc(9*time.Minute, func() { t.set("timeout", true); t.finish() })
	return t
}

func (t *selfTest) log(s string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.logf != nil {
		fmt.Fprintf(t.logf, "%6.1fs %s\n", time.Since(t.t0).Seconds(), s)
	}
}

func (t *selfTest) set(k string, v any) {
	t.mu.Lock()
	t.res[k] = v
	t.mu.Unlock()
}

func (t *selfTest) finish() {
	t.mu.Lock()
	if t.done {
		t.mu.Unlock()
		return
	}
	t.done = true
	t.res["seconds"] = time.Since(t.t0).Seconds()
	b, _ := json.MarshalIndent(t.res, "", "  ")
	os.WriteFile(filepath.Join(t.dir, "result.json"), b, 0o644)
	if t.logf != nil {
		fmt.Fprintf(t.logf, "%6.1fs finish\n", time.Since(t.t0).Seconds())
		t.logf.Close()
		t.logf = nil
	}
	t.mu.Unlock()
	os.Exit(0)
}

func (t *selfTest) updated(r site.Result, changed int, lastErr string) {
	t.log(fmt.Sprintf("update %s changed=%d err=%s commit=%s", r, changed, lastErr, st.Commit()))
	t.set("update", r.String())
	t.set("changed", changed)
	t.set("updateErr", lastErr)
	t.set("commit", st.Commit())
	t.set("updateSec", time.Since(t.t0).Seconds())
	if r == site.Empty || !st.Ready() {
		go t.finish()
	}
}

func (t *selfTest) loginURL(u string) {
	select {
	case t.login <- u:
	default:
	}
}

// loaded: 게임 페이지가 열릴 때마다 (첫 번째는 index, 두 번째는 훈련장)
func (t *selfTest) loaded(src string) {
	t.mu.Lock()
	t.phase++
	ph := t.phase
	t.mu.Unlock()
	switch ph {
	case 1:
		go t.title()
	case 2:
		go t.train()
	}
}

const diagJS = `(function(){var o={href:location.href,title:document.title,app:window.DCApp?DCApp.os:null,full:window.DCApp&&DCApp.isFull?DCApp.isFull():null,
secure:window.isSecureContext,vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio,canvas:document.querySelectorAll('canvas').length,
err:window.__dcErr||[],rtc:typeof RTCPeerConnection,audio:typeof (window.AudioContext||window.webkitAudioContext),G:typeof G};
try{localStorage.setItem('__dct','1');o.ls=localStorage.getItem('__dct');localStorage.removeItem('__dct')}catch(e){o.ls='ERR '+e}
try{o.cloud=typeof Cloud}catch(e){}
try{o.player=!!(G&&G.player)}catch(e){}
return JSON.stringify(o)})()`

func (t *selfTest) title() {
	time.Sleep(10 * time.Second)
	t.diag("title")
	t.snap("shot1-title.png")

	// 나중 파일: 받아 둔 목록에는 있지만 처음엔 안 받는 것
	if code, n, err := httpGet(gameBase + "gallery-skills/bw_back.gif"); err != nil {
		t.set("lazy", "ERR "+err.Error())
	} else {
		t.set("lazy", fmt.Sprintf("%d %dB", code, n))
	}
	// 받아 둔 목록에 없는 주소 → Pages로 넘김
	if code, _, err := httpGetNoRedirect(gameBase + "no-such-file.txt"); err == nil {
		t.set("unknownRedirect", code)
	}
	// 다른 Host 머리글은 막음
	if code, err := httpBadHost(gameBase + "index.html"); err == nil {
		t.set("badHost", code)
	}

	// 구글 로그인 서버(브라우저 왕복): 게임의 DCApp.signIn() → 앱이 주소를 만듦 → 그 페이지가 뜨는지
	ui(func() { js("try{DCApp.signIn()}catch(e){};0") })
	select {
	case u := <-t.login:
		t.log("login url " + u)
		page := strings.SplitN(u, "#", 2)[0]
		code, n, err := httpGet(page)
		t.set("login", fmt.Sprintf("%d %dB %v", code, n, err))
		base := strings.TrimSuffix(page, "/login")
		code, n, err = httpGet(base + "/vendor/firebase/firebase-auth.js")
		t.set("loginFirebase", fmt.Sprintf("%d %dB %v", code, n, err))
	case <-time.After(5 * time.Second):
		t.set("login", "no url")
	}

	// 전체화면 켜고 끄기 (맥 창 전체화면)
	ui(func() { js("try{DCApp.toggleFull()}catch(e){};0") })
	time.Sleep(3 * time.Second)
	t.set("fullOn", evalWait("String(window.DCApp&&DCApp.isFull&&DCApp.isFull())", 5*time.Second))
	t.snap("shot2-full.png")
	ui(func() { js("try{DCApp.toggleFull()}catch(e){};0") })
	time.Sleep(3 * time.Second)
	t.set("fullOff", evalWait("String(window.DCApp&&DCApp.isFull&&DCApp.isFull())", 5*time.Second))

	ui(func() { loadURL(gameBase + "train.html") })
	time.AfterFunc(60*time.Second, func() { t.set("trainTimeout", true); t.finish() })
}

func (t *selfTest) train() {
	time.Sleep(12 * time.Second)
	// 조금 움직이고 휘둘러 봄
	evalWait(`(function(){function k(t,key,code){document.dispatchEvent(new KeyboardEvent(t,{key:key,code:code,bubbles:true}))}k('keydown','d','KeyD');setTimeout(function(){k('keyup','d','KeyD')},700);return 'ok'})()`, 5*time.Second)
	time.Sleep(2 * time.Second)
	t.diag("train")
	t.snap("shot3-train.png")
	t.finish()
}

func (t *selfTest) diag(name string) {
	s := evalWait(diagJS, 10*time.Second)
	var v any
	if json.Unmarshal([]byte(s), &v) == nil {
		t.set(name, v)
	} else {
		t.set(name, s)
	}
	t.log(name + " " + s)
}

func (t *selfTest) snap(name string) {
	ok := snapWait(filepath.Join(t.dir, name), 15*time.Second)
	t.log(fmt.Sprintf("snapshot %s %v", name, ok))
	t.set("snap:"+name, ok)
}

// ---------------------------------------------------------------- 창 결과 기다리기

var (
	cbMu   sync.Mutex
	cbN    int
	evalCB = map[int]chan string{}
	snapCB = map[int]chan bool{}
)

func evalWait(code string, d time.Duration) string {
	cbMu.Lock()
	cbN++
	id := cbN
	ch := make(chan string, 1)
	evalCB[id] = ch
	cbMu.Unlock()
	cstr(code, func(c *C.char) { C.dcEvalResult(c, C.int(id)) })
	select {
	case s := <-ch:
		return s
	case <-time.After(d):
		return "ERR timeout"
	}
}

//export goEvalDone
func goEvalDone(id C.int, s *C.char) {
	cbMu.Lock()
	ch := evalCB[int(id)]
	delete(evalCB, int(id))
	cbMu.Unlock()
	if ch != nil {
		ch <- C.GoString(s)
	}
}

func snapWait(path string, d time.Duration) bool {
	cbMu.Lock()
	cbN++
	id := cbN
	ch := make(chan bool, 1)
	snapCB[id] = ch
	cbMu.Unlock()
	cstr(path, func(c *C.char) { C.dcSnapshot(c, C.int(id)) })
	select {
	case ok := <-ch:
		return ok
	case <-time.After(d):
		return false
	}
}

//export goSnapDone
func goSnapDone(id C.int, ok C.int) {
	cbMu.Lock()
	ch := snapCB[int(id)]
	delete(snapCB, int(id))
	cbMu.Unlock()
	if ch != nil {
		ch <- ok != 0
	}
}

// ---------------------------------------------------------------- HTTP

func httpGet(u string) (int, int, error) {
	c := &http.Client{Timeout: 30 * time.Second}
	r, err := c.Get(u)
	if err != nil {
		return 0, 0, err
	}
	defer r.Body.Close()
	b, _ := io.ReadAll(r.Body)
	return r.StatusCode, len(b), nil
}

func httpGetNoRedirect(u string) (int, string, error) {
	c := &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	r, err := c.Get(u)
	if err != nil {
		return 0, "", err
	}
	r.Body.Close()
	return r.StatusCode, r.Header.Get("Location"), nil
}

func httpBadHost(u string) (int, error) {
	req, _ := http.NewRequest("GET", u, nil)
	req.Host = "evil.example"
	r, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil {
		return 0, err
	}
	r.Body.Close()
	return r.StatusCode, nil
}
