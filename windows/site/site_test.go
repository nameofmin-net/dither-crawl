package site

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSafe(t *testing.T) {
	good := []string{"index.html", "fonts/Galmuri11.woff2", "audio/sfx/a b.mp3", "gallery-skills/fs_u_seal.gif"}
	bad := []string{"", "/etc/passwd", "../x", "a/../b", "a//b", "a/./b", `a\b`, "c:/x", "a:b", "con", "nul.txt", "x/aux.js", "a/b.", "a/b ", "x\x00y"}
	for _, p := range good {
		if !Safe(p) {
			t.Errorf("Safe(%q) = false", p)
		}
	}
	for _, p := range bad {
		if Safe(p) {
			t.Errorf("Safe(%q) = true", p)
		}
	}
}

func TestEager(t *testing.T) {
	for p, want := range map[string]bool{
		"index.html": true, "game.js": true, "audio/music/town.mp3": true, "vendor/firebase/firebase-app.js": true,
		"tools/x.js": false, "android/dither-crawl.apk": false, "windows/dither-crawl.exe": false, "gallery-skills/a.gif": false,
		".github/workflows/x.yml": false, "CLAUDE.md": false, "x/.hidden": false,
	} {
		if Eager(p) != want {
			t.Errorf("Eager(%q) != %v", p, want)
		}
	}
}

func TestBlobSha(t *testing.T) {
	// git hash-object of empty file / "hello\n"
	if BlobSha(nil) != "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391" {
		t.Error("empty")
	}
	if BlobSha([]byte("hello\n")) != "ce013625030ba8dba906f756967f9e9ca394464a" {
		t.Error("hello")
	}
}

type prog struct{ last [4]int64 }

func (p *prog) On(d, n int, b, tb int64)        { p.last = [4]int64{int64(d), int64(n), b, tb} }
func (p *prog) Confirm(n int, bytes int64) bool { return true }

// 진짜 GitHub에서 받기: DC_NET_TEST=폴더 로 켬 (처음 받기 → 다시 켜면 그대로 → 오프라인)
func TestNetwork(t *testing.T) {
	root := os.Getenv("DC_NET_TEST")
	if root == "" {
		t.Skip("DC_NET_TEST not set")
	}
	s := New(root)
	s.Token = os.Getenv("DC_GH_TOKEN")
	p := &prog{}
	r := s.Update(p)
	t.Logf("first: %v changed=%d progress=%v err=%q commit=%s", r, s.Changed, p.last, s.LastError, s.Commit())
	if r != Updated && r != UpToDate {
		t.Fatalf("first update: %v %s", r, s.LastError)
	}
	if !s.Ready() {
		t.Fatal("not ready")
	}
	// 모든 받은 파일이 목록의 sha와 같은지
	for p, sha := range s.have {
		b, err := os.ReadFile(s.local(p))
		if err != nil || BlobSha(b) != sha {
			t.Errorf("bad file %s", p)
		}
	}
	r2 := New(root).Update(p)
	if r2 != UpToDate {
		t.Errorf("second update: %v", r2)
	}
	// 나중 파일
	rel, f, lazy, ok := s.Resolve(Base + "gallery-skills/fs_u_seal.gif")
	t.Logf("resolve lazy: %s %s %v %v", rel, f, lazy, ok)
	if ok && lazy {
		if err := s.Lazy(rel); err != nil {
			t.Errorf("lazy: %v", err)
		}
		if _, err := os.Stat(f); err != nil {
			t.Errorf("lazy file missing")
		}
	}
	if _, _, _, ok := s.Resolve("https://example.com/dither-crawl/index.html"); ok {
		t.Error("other host resolved")
	}
	if rel, _, _, ok := s.Resolve(Base); !ok || rel != "index.html" {
		t.Error("base → index.html")
	}
	if _, _, _, ok := s.Resolve(Base + "nope/none.js"); ok {
		t.Error("unknown path resolved")
	}
	// 오프라인
	old := API
	API = "http://127.0.0.1:9/"
	defer func() { API = old }()
	if r3 := New(root).Update(p); r3 != Offline {
		t.Errorf("offline: %v", r3)
	}
	code, name, notes := s.App()
	t.Logf("app version on main: %d %q %q", code, name, notes)
	t.Logf("files: %d in %s", len(s.have), filepath.Join(root, "site"))
}
