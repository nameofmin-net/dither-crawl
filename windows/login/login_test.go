package login

import (
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestServer(t *testing.T) {
	dir := t.TempDir()
	os.MkdirAll(filepath.Join(dir, "vendor", "firebase"), 0o755)
	os.WriteFile(filepath.Join(dir, "vendor", "firebase", "firebase-app.js"), []byte("export const x=1"), 0o644)
	os.WriteFile(filepath.Join(dir, "game.js"), []byte("secret"), 0o644)
	got := make(chan [2]string, 1)
	s, err := Start(dir, func(id, at string) { got <- [2]string{id, at} })
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	u := s.NewURL()
	st := u[strings.Index(u, "#s=")+3:]
	base := strings.Replace(u[:strings.Index(u, "/login")], "localhost", "127.0.0.1", 1)
	get := func(p, host string) int {
		req, _ := http.NewRequest("GET", base+p, nil)
		if host != "" {
			req.Host = host
		}
		r, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		return r.StatusCode
	}
	post := func(body, origin string) int {
		req, _ := http.NewRequest("POST", base+"/auth", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		if origin != "" {
			req.Header.Set("Origin", origin)
		}
		r, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		return r.StatusCode
	}
	if c := get("/login", ""); c != 200 {
		t.Errorf("/login %d", c)
	}
	if c := get("/vendor/firebase/firebase-app.js", ""); c != 200 {
		t.Errorf("firebase %d", c)
	}
	if c := get("/game.js", ""); c != 404 {
		t.Errorf("game.js should be 404, got %d", c)
	}
	if c := get("/vendor/firebase/../../game.js", ""); c == 200 {
		t.Errorf("traversal served")
	}
	if c := get("/login", "evil.example:80"); c != 403 {
		t.Errorf("bad host %d", c)
	}
	if c := post(`{"s":"00000000000000000000000000000000","id":"x"}`, ""); c != 410 {
		t.Errorf("wrong state %d", c)
	}
	if c := post(`{"s":"`+st+`","id":"tok","at":"acc"}`, "http://evil.example"); c != 403 {
		t.Errorf("bad origin %d", c)
	}
	if c := post(`{"s":"`+st+`","id":"tok","at":"acc"}`, "http://localhost:"+strconv.Itoa(s.Port())); c != 200 {
		t.Errorf("good %d", c)
	}
	if g := <-got; g != [2]string{"tok", "acc"} {
		t.Errorf("delivered %v", g)
	}
	if c := post(`{"s":"`+st+`","id":"tok"}`, ""); c != 410 {
		t.Errorf("reuse %d", c)
	}
	if s.Idle() {
		t.Error("idle right away")
	}
}

