// Package login: 윈도우 앱의 구글 로그인.
//
// 구글은 웹뷰(WebView2) 안 로그인을 막는다. 그래서 「구글 계정으로」를 누르면 이 PC 안에서만 열리는 작은 서버
// (http://localhost:{포트}, 127.0.0.1·::1에만 묶음)를 띄우고 기본 브라우저로 그 로그인 페이지를 연다.
// 거기서 팝업 로그인(Firebase signInWithPopup: localhost는 Firebase 승인 도메인) → 페이지가 구글 ID 토큰을
// 같은 서버로 POST /auth {s, id, at} → 확인값 s가 맞으면 앱이 게임의 DCAppAuth({id, at})로 넘김 → signInWithCredential.
// Firebase SDK·글꼴은 앱이 받아 둔 게임 파일(site\vendor\firebase·fonts)에서 내준다.
package login

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed page.html
var pageFS embed.FS

// TTL: 로그인 창을 연 뒤 이만큼 안에 돌아오면 받음
const TTL = 30 * time.Minute

// 내주는 게임 파일(이것만)
var static = map[string]string{
	"/vendor/firebase/firebase-app.js":  "text/javascript; charset=utf-8",
	"/vendor/firebase/firebase-auth.js": "text/javascript; charset=utf-8",
	"/fonts/Galmuri11.woff2":            "font/woff2",
	"/fonts/Galmuri11-Bold.woff2":       "font/woff2",
	"/icon-192.png":                     "image/png",
}

type Server struct {
	siteDir string
	deliver func(id, at string)
	port    int
	lns     []net.Listener
	srv     *http.Server

	mu     sync.Mutex
	states map[string]time.Time
	last   time.Time
}

// Start: 127.0.0.1(과 되면 ::1)의 빈 포트에 서버를 띄운다. deliver는 토큰이 오면 (다른 고루틴에서) 불림.
func Start(siteDir string, deliver func(id, at string)) (*Server, error) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	s := &Server{siteDir: siteDir, deliver: deliver, port: ln.Addr().(*net.TCPAddr).Port, states: map[string]time.Time{}, last: time.Now()}
	s.lns = append(s.lns, ln)
	if ln6, err := net.Listen("tcp", fmt.Sprintf("[::1]:%d", s.port)); err == nil { // 브라우저가 localhost를 ::1로 먼저 찾을 때
		s.lns = append(s.lns, ln6)
	}
	s.srv = &http.Server{Handler: s, ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 20 * time.Second, WriteTimeout: 30 * time.Second}
	for _, l := range s.lns {
		go s.srv.Serve(l)
	}
	return s, nil
}

func (s *Server) Port() int { return s.port }

// NewURL: 확인값을 하나 만들어 로그인 페이지 주소를 돌려줌
func (s *Server) NewURL() string {
	b := make([]byte, 16)
	rand.Read(b)
	st := hex.EncodeToString(b)
	s.mu.Lock()
	s.states[st] = time.Now()
	s.last = time.Now()
	s.mu.Unlock()
	return fmt.Sprintf("http://localhost:%d/login#s=%s", s.port, st)
}

// Idle: 마지막 요청 뒤로 TTL이 지났고 기다리는 확인값이 없으면 true (꺼도 됨)
func (s *Server) Idle() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, t := range s.states {
		if time.Since(t) > TTL {
			delete(s.states, k)
		}
	}
	return len(s.states) == 0 && time.Since(s.last) > TTL
}

func (s *Server) Close() { s.srv.Close() }

func (s *Server) hostOK(h string) bool {
	p := strconv.Itoa(s.port)
	return h == "localhost:"+p || h == "127.0.0.1:"+p || h == "[::1]:"+p
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if !s.hostOK(r.Host) { // DNS 리바인딩 막기
		http.Error(w, "bad host", http.StatusForbidden)
		return
	}
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	switch {
	case r.URL.Path == "/login" && r.Method == "GET":
		b, _ := pageFS.ReadFile("page.html")
		h.Set("Content-Type", "text/html; charset=utf-8")
		w.Write(b)
	case r.URL.Path == "/auth" && r.Method == "POST":
		s.auth(w, r)
	case r.URL.Path == "/favicon.ico":
		http.Redirect(w, r, "/icon-192.png", http.StatusFound)
	default:
		ct, ok := static[r.URL.Path]
		if !ok || r.Method != "GET" {
			http.NotFound(w, r)
			return
		}
		b, err := os.ReadFile(filepath.Join(s.siteDir, filepath.FromSlash(strings.TrimPrefix(r.URL.Path, "/"))))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		h.Set("Content-Type", ct)
		w.Write(b)
	}
}

func (s *Server) auth(w http.ResponseWriter, r *http.Request) {
	if o := r.Header.Get("Origin"); o != "" && !s.hostOK(strings.TrimPrefix(o, "http://")) {
		http.Error(w, "bad origin", http.StatusForbidden)
		return
	}
	var q struct{ S, ID, At string }
	body, _ := io.ReadAll(io.LimitReader(r.Body, 64<<10))
	if json.Unmarshal(body, &q) != nil || q.ID == "" || len(q.S) != 32 {
		http.Error(w, "bad request", http.StatusBadRequest)
		return
	}
	s.mu.Lock()
	t, ok := s.states[q.S]
	if ok {
		delete(s.states, q.S) // 한 번만
	}
	s.last = time.Now()
	s.mu.Unlock()
	if !ok || time.Since(t) > TTL {
		http.Error(w, "stale", http.StatusGone)
		return
	}
	s.deliver(q.ID, q.At)
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"ok":true}`))
}
