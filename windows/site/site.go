// Package site는 게임 파일 보관소다 (안드로이드 앱 android/…/Site.java를 그대로 옮김).
//
// 켤 때(Update): GitHub API로 main 브랜치의 최신 커밋과 파일 목록(git 트리: 경로 → blob sha)을 받아
// 이 PC에 있는 것과 sha가 다른 파일만 받는다. 받는 곳은 GitHub Pages(?v=sha로 CDN 캐시를 피함),
// 받은 내용의 git blob sha가 목록과 다르면(Pages 배포가 아직 덜 됐을 때) raw.githubusercontent.com의
// 그 커밋 판으로 다시 받는다. 다 받아야만 한꺼번에 바꿔 끼워서(site-dl에 모았다가) 섞인 판이 생기지 않는다.
// 못 받으면(오프라인·한도) 받아 둔 판 그대로 연다.
//
// 게임 중(Resolve·Lazy): 웹뷰가 https://nameofmin-net.github.io/dither-crawl/… 을 부르면 받아 둔 파일을 내준다.
// 그래서 주소(origin)가 웹과 같아 구글 로그인·저장 코드가 그대로 돈다. 처음엔 안 받는 큰 폴더
// (도감 사진·스킬 GIF)는 부를 때 받아 두고, 목록에 없는 주소는 인터넷으로 그냥 보낸다.
package site

import (
	"crypto/sha1"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	Repo = "nameofmin-net/dither-crawl"
	Host = "nameofmin-net.github.io"
	Path = "/dither-crawl/"
	Base = "https://" + Host + Path
	Raw  = "https://raw.githubusercontent.com/" + Repo + "/"
)

// Branch: 받아 올 가지(시험만 바꿈: DC_BRANCH)
var Branch = "main"

// API는 시험(--fake-offline)에서 바꿀 수 있게 변수로 둔다.
var API = "https://api.github.com/repos/" + Repo + "/"

type Result int

const (
	UpToDate Result = iota
	Updated
	Offline
	Partial
	Empty
	Skipped
)

func (r Result) String() string {
	return [...]string{"up-to-date", "updated", "offline", "partial", "empty", "skipped"}[r]
}

// Progress: 받는 동안 알림. Confirm은 받기 전에 한 번(false면 안 받고 Skipped).
type Progress interface {
	On(done, total int, bytes, totalBytes int64)
	Confirm(n int, bytes int64) bool
}

type Site struct {
	mu        sync.Mutex
	dir, dl   string
	stateFile string

	commit                      string
	appCommit, appName, appNote string
	appCode                     int
	have                        map[string]string // PC에 있는 파일: 경로 → blob sha
	tree                        map[string]string // 맞춘 커밋의 파일 목록(나중에 받는 것 포함)

	lazyMu sync.Mutex
	lazy   map[string]*lazyJob // 지금 받는 중인 나중 파일(같은 파일을 두 번 안 받게)

	LastError string
	Changed   int
	UA        string
	Token     string // 시험용: GitHub API 토큰(비어 있으면 안 씀)
	Client    *http.Client
}

type lazyJob struct {
	done chan struct{}
	err  error
}

type state struct {
	Commit    string            `json:"commit"`
	AppCommit string            `json:"appCommit"`
	AppCode   int               `json:"appCode"`
	AppName   string            `json:"appName"`
	AppNotes  string            `json:"appNotes"`
	Have      map[string]string `json:"have"`
	Tree      map[string]string `json:"tree"`
}

// New: root 아래 site\(게임 파일)·site-dl\(받는 중)·site.json(목록)
func New(root string) *Site {
	s := &Site{
		dir:       filepath.Join(root, "site"),
		dl:        filepath.Join(root, "site-dl"),
		stateFile: filepath.Join(root, "site.json"),
		have:      map[string]string{},
		tree:      map[string]string{},
		lazy:      map[string]*lazyJob{},
		UA:        "DitherCrawlApp",
		Client:    &http.Client{Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, MaxIdleConnsPerHost: 8, ResponseHeaderTimeout: 20 * time.Second, TLSHandshakeTimeout: 10 * time.Second}},
	}
	os.MkdirAll(s.dir, 0o755)
	s.load()
	return s
}

func (s *Site) Dir() string { return s.dir }

// Eager: 처음에 받아 둘 파일인가. 개발 도구·문서·앱 파일·도감 사진·스킬 GIF는 부를 때만 받음.
func Eager(p string) bool {
	for _, pre := range []string{"tools/", "android/", "windows/", "mac/", "gallery-shots/", "gallery-skills/"} {
		if strings.HasPrefix(p, pre) {
			return false
		}
	}
	for _, seg := range strings.Split(p, "/") {
		if strings.HasPrefix(seg, ".") {
			return false
		}
	}
	switch Ext(p) {
	case "md", "py", "sh", "txt", "java", "keystore", "jks", "go", "mod", "sum", "exe", "apk", "syso", "dmg":
		return false
	}
	return true
}

func (s *Site) Commit() string { s.mu.Lock(); defer s.mu.Unlock(); return s.commit }

// App: main의 windows/version.json이 말하는 앱 판(code·이름·바뀐 점). 못 읽었으면 code 0
func (s *Site) App() (code int, name, notes string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.appCode, s.appName, s.appNote
}

func (s *Site) Ready() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.readyLocked()
}

func (s *Site) readyLocked() bool {
	if _, ok := s.have["index.html"]; !ok {
		return false
	}
	st, err := os.Stat(filepath.Join(s.dir, "index.html"))
	return err == nil && st.Mode().IsRegular()
}

func (s *Site) completeLocked() bool {
	if !s.readyLocked() {
		return false
	}
	for p, sha := range s.tree {
		if Eager(p) && s.have[p] != sha {
			return false
		}
	}
	return true
}

var shaRe = regexp.MustCompile(`^[0-9a-f]{40}$`)

// checkApp: 새 커밋이면 그 커밋의 windows/version.json을 한 번 읽어 둔다. 실패하면 다음에 다시.
func (s *Site) checkApp(latest string) {
	s.mu.Lock()
	same := latest == s.appCommit
	s.mu.Unlock()
	if same {
		return
	}
	code, name, notes := 0, "", ""
	b, err := s.get(Raw+latest+"/windows/version.json", "", 6*time.Second, 8*time.Second)
	if err != nil {
		var he httpErr
		if !errors.As(err, &he) || he.code != 404 { // 연결 실패: 다음에 다시 / 404: 이 커밋엔 없음
			return
		}
	} else {
		var v struct {
			Code  int    `json:"code"`
			Name  string `json:"name"`
			Notes string `json:"notes"`
		}
		if json.Unmarshal(b, &v) != nil {
			return
		}
		code, name, notes = v.Code, v.Name, v.Notes
	}
	s.mu.Lock()
	s.appCommit, s.appCode, s.appName, s.appNote = latest, code, name, notes
	s.saveLocked()
	s.mu.Unlock()
}

// Update: 바뀐 파일만 받아서 한꺼번에 바꿔 끼운다.
func (s *Site) Update(pr Progress) Result {
	s.Changed = 0
	lb, err := s.get(API+"commits/"+Branch, "application/vnd.github.sha", 6*time.Second, 8*time.Second)
	latest := strings.TrimSpace(string(lb))
	if err == nil && !shaRe.MatchString(latest) {
		err = errors.New("커밋 sha가 이상함")
	}
	if err != nil {
		s.LastError = err.Error()
		if s.Ready() {
			return Offline
		}
		return Empty
	}
	s.checkApp(latest)
	s.mu.Lock()
	if latest == s.commit && s.completeLocked() {
		s.mu.Unlock()
		return UpToDate
	}
	mine := make(map[string]string, len(s.have))
	for k, v := range s.have {
		mine[k] = v
	}
	s.mu.Unlock()

	type item struct {
		path, sha string
		size      int64
	}
	nt := map[string]string{}
	var need []item
	var total int64
	tb, err := s.get(API+"git/trees/"+latest+"?recursive=1", "application/vnd.github+json", 8*time.Second, 30*time.Second)
	if err == nil {
		var t struct {
			Truncated bool `json:"truncated"`
			Tree      []struct {
				Path string `json:"path"`
				Mode string `json:"mode"`
				Type string `json:"type"`
				Sha  string `json:"sha"`
				Size int64  `json:"size"`
			} `json:"tree"`
		}
		if err = json.Unmarshal(tb, &t); err == nil {
			if t.Truncated {
				err = errors.New("파일 목록이 잘림")
			}
			for _, o := range t.Tree {
				if o.Type != "blob" || o.Mode == "120000" { // 폴더·링크 제외
					continue
				}
				if !Safe(o.Path) || !shaRe.MatchString(o.Sha) {
					continue
				}
				nt[o.Path] = o.Sha
				if Eager(o.Path) && mine[o.Path] != o.Sha {
					need = append(need, item{o.Path, o.Sha, o.Size})
					total += o.Size
				}
			}
			if _, ok := nt["index.html"]; !ok && err == nil {
				err = errors.New("index.html이 없음")
			}
		}
	}
	if err != nil {
		s.LastError = err.Error()
		if s.Ready() {
			return Offline
		}
		return Empty
	}

	// 받기 전에 물어봄. 지난번에 받다 만 파일(site-dl에 있는 것)은 빼고 셈
	if len(need) > 0 {
		var left int64
		for _, e := range need {
			if st, err := os.Stat(filepath.Join(s.dl, e.sha)); err != nil || !st.Mode().IsRegular() {
				left += e.size
			}
		}
		if !pr.Confirm(len(need), left) {
			return Skipped
		}
	}

	// 받기: site-dl\{blob sha}에 모음(끊겨도 다음에 이어 받음)
	os.MkdirAll(s.dl, 0o755)
	n := len(need)
	var done, failed int32
	var bytes int64
	var errMu sync.Mutex
	pr.On(0, n, 0, total)
	jobs := make(chan item)
	var wg sync.WaitGroup
	for w := 0; w < 6; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for e := range jobs {
				f := filepath.Join(s.dl, e.sha)
				b, rerr := os.ReadFile(f)
				if rerr != nil || BlobSha(b) != e.sha {
					b, rerr = s.fetch(e.path, e.sha, latest)
					if rerr == nil {
						rerr = writeAtomic(f, b)
					}
				}
				if rerr != nil {
					atomic.StoreInt32(&failed, 1)
					errMu.Lock()
					s.LastError = e.path + ": " + rerr.Error()
					errMu.Unlock()
				} else {
					atomic.AddInt64(&bytes, int64(len(b)))
				}
				pr.On(int(atomic.AddInt32(&done, 1)), n, atomic.LoadInt64(&bytes), total)
			}
		}()
	}
	for _, e := range need {
		jobs <- e
	}
	close(jobs)
	wg.Wait()
	if failed != 0 {
		if s.Ready() {
			return Partial
		}
		return Empty
	}

	// 한꺼번에 바꿔 끼우기
	s.mu.Lock()
	left := map[string]int{}
	for _, e := range need {
		left[e.sha]++
	}
	for _, e := range need {
		src, dst := filepath.Join(s.dl, e.sha), s.local(e.path)
		os.MkdirAll(filepath.Dir(dst), 0o755)
		left[e.sha]--
		var err error
		if left[e.sha] > 0 { // 같은 내용 파일이 여럿이면 복사
			var b []byte
			if b, err = os.ReadFile(src); err == nil {
				err = writeAtomic(dst, b)
			}
		} else if err = os.Rename(src, dst); err != nil {
			var b []byte
			if b, err = os.ReadFile(src); err == nil {
				err = writeAtomic(dst, b)
			}
		}
		if err != nil {
			s.LastError = err.Error()
			s.saveLocked()
			s.mu.Unlock()
			return Partial
		}
		s.have[e.path] = e.sha
	}
	// 없어졌거나 바뀐 파일(나중에 받는 것 포함)은 지움
	for p, sha := range s.have {
		if nt[p] != sha {
			os.Remove(s.local(p))
			delete(s.have, p)
		}
	}
	s.tree = nt
	s.commit = latest
	s.saveLocked()
	s.mu.Unlock()
	os.RemoveAll(s.dl)
	s.Changed = n
	if n > 0 {
		return Updated
	}
	return UpToDate
}

// ---------------------------------------------------------------- 웹뷰에 내주기

// Resolve: 웹뷰가 부른 주소 → 이 PC의 파일. ok=false면 손대지 않음(인터넷으로).
// lazy=true면 목록에는 있는데 아직 안 받은 파일: Lazy(rel)로 받은 뒤 내줌.
func (s *Site) Resolve(uri string) (rel, file string, lazy, ok bool) {
	u, err := url.Parse(uri)
	if err != nil || u.Scheme != "https" || u.Host != Host || !strings.HasPrefix(u.Path, Path) {
		return "", "", false, false
	}
	p := u.Path[len(Path):]
	if p == "" || strings.HasSuffix(p, "/") {
		p += "index.html"
	}
	if !Safe(p) {
		return "", "", false, false
	}
	f := s.local(p)
	if st, err := os.Stat(f); err == nil && st.Mode().IsRegular() {
		return p, f, false, true
	}
	s.mu.Lock()
	_, inTree := s.tree[p]
	s.mu.Unlock()
	if !inTree {
		return "", "", false, false // 목록에 없는 주소: 웹뷰가 인터넷으로
	}
	return p, f, true, true
}

// Lazy: 나중에 받는 파일을 지금 받아 둔다(같은 파일을 동시에 부르면 한 번만 받음).
func (s *Site) Lazy(p string) error {
	s.lazyMu.Lock()
	if j, ok := s.lazy[p]; ok {
		s.lazyMu.Unlock()
		<-j.done
		return j.err
	}
	j := &lazyJob{done: make(chan struct{})}
	s.lazy[p] = j
	s.lazyMu.Unlock()
	defer func() {
		close(j.done)
		s.lazyMu.Lock()
		delete(s.lazy, p)
		s.lazyMu.Unlock()
	}()
	s.mu.Lock()
	sha, c := s.tree[p], s.commit
	s.mu.Unlock()
	if sha == "" {
		j.err = errors.New("목록에 없음")
		return j.err
	}
	b, err := s.fetch(p, sha, c)
	if err == nil {
		err = writeAtomic(s.local(p), b)
	}
	if err == nil {
		s.mu.Lock()
		s.have[p] = sha
		s.saveLocked()
		s.mu.Unlock()
	}
	j.err = err
	return err
}

// ---------------------------------------------------------------- 도구

func (s *Site) local(p string) string { return filepath.Join(s.dir, filepath.FromSlash(p)) }

// fetch: Pages에서 받고, 내용이 목록의 blob sha와 다르면 raw의 그 커밋 판으로.
func (s *Site) fetch(path, sha, commit string) ([]byte, error) {
	ep := encPath(path)
	var last error
	for _, u := range []string{Base + ep + "?v=" + sha[:12], Raw + commit + "/" + ep} {
		b, err := s.get(u, "", 10*time.Second, 60*time.Second)
		if err == nil {
			if BlobSha(b) == sha {
				return b, nil
			}
			err = fmt.Errorf("내용이 목록과 다름: %s", u)
		}
		last = err
	}
	return nil, last
}

type httpErr struct {
	code int
	url  string
}

func (e httpErr) Error() string { return fmt.Sprintf("HTTP %d %s", e.code, e.url) }

func (s *Site) get(u, accept string, connect, read time.Duration) ([]byte, error) {
	req, err := http.NewRequest("GET", u, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", s.UA)
	req.Header.Set("Cache-Control", "no-cache")
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	if s.Token != "" && strings.HasPrefix(u, "https://api.github.com/") {
		req.Header.Set("Authorization", "Bearer "+s.Token)
	}
	c := *s.Client
	c.Timeout = connect + read
	r, err := c.Do(req)
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		io.Copy(io.Discard, io.LimitReader(r.Body, 1<<16))
		return nil, httpErr{r.StatusCode, u}
	}
	return io.ReadAll(r.Body)
}

// BlobSha: git이 파일에 매기는 이름 sha1("blob {길이}\0" + 내용)
func BlobSha(b []byte) string {
	h := sha1.New()
	fmt.Fprintf(h, "blob %d\x00", len(b))
	h.Write(b)
	return hex.EncodeToString(h.Sum(nil))
}

func encPath(p string) string {
	segs := strings.Split(p, "/")
	for i, s := range segs {
		segs[i] = url.PathEscape(s)
	}
	return strings.Join(segs, "/")
}

var winReserved = regexp.MustCompile(`(?i)^(con|prn|aux|nul|com[0-9]|lpt[0-9])$`)

// Safe: 보관소 밖으로 나가거나 윈도우에서 이상하게 읽히는 경로는 안 받음(드라이브·스트림 ':', 예약 이름, 끝 점·빈칸).
func Safe(p string) bool {
	if p == "" || strings.HasPrefix(p, "/") || strings.Contains(p, "//") || len(p) > 400 {
		return false
	}
	for _, r := range p {
		if r < 0x20 || strings.ContainsRune(`\:*?"<>|`, r) {
			return false
		}
	}
	for _, seg := range strings.Split(p, "/") {
		if seg == "" || seg == "." || seg == ".." || strings.HasSuffix(seg, ".") || strings.HasSuffix(seg, " ") {
			return false
		}
		name := seg
		if i := strings.IndexByte(name, '.'); i >= 0 {
			name = name[:i]
		}
		if winReserved.MatchString(name) {
			return false
		}
	}
	return true
}

func Ext(p string) string {
	i, j := strings.LastIndexByte(p, '.'), strings.LastIndexByte(p, '/')
	if i > j {
		return strings.ToLower(p[i+1:])
	}
	return ""
}

func Mime(p string) string {
	switch Ext(p) {
	case "html", "htm":
		return "text/html; charset=utf-8"
	case "js", "mjs":
		return "text/javascript; charset=utf-8"
	case "css":
		return "text/css; charset=utf-8"
	case "json":
		return "application/json; charset=utf-8"
	case "webmanifest":
		return "application/manifest+json; charset=utf-8"
	case "svg":
		return "image/svg+xml"
	case "png":
		return "image/png"
	case "jpg", "jpeg":
		return "image/jpeg"
	case "gif":
		return "image/gif"
	case "webp":
		return "image/webp"
	case "ico":
		return "image/x-icon"
	case "mp3":
		return "audio/mpeg"
	case "ogg":
		return "audio/ogg"
	case "wav":
		return "audio/wav"
	case "m4a":
		return "audio/mp4"
	case "woff2":
		return "font/woff2"
	case "woff":
		return "font/woff"
	case "ttf":
		return "font/ttf"
	case "otf":
		return "font/otf"
	case "wasm":
		return "application/wasm"
	case "txt", "md":
		return "text/plain; charset=utf-8"
	}
	return "application/octet-stream"
}

var tmpN int64

func writeAtomic(f string, b []byte) error {
	dir := filepath.Dir(f)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	tmp := filepath.Join(dir, fmt.Sprintf(".%s.%d.tmp", filepath.Base(f), atomic.AddInt64(&tmpN, 1)))
	o, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = o.Write(b)
	if err == nil {
		err = o.Sync()
	}
	if cerr := o.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = os.Rename(tmp, f)
	}
	if err != nil {
		os.Remove(tmp)
		return fmt.Errorf("파일을 못 씀: %s: %w", f, err)
	}
	return nil
}

func (s *Site) load() {
	b, err := os.ReadFile(s.stateFile)
	var st state
	if err == nil {
		err = json.Unmarshal(b, &st)
	}
	if err != nil {
		return
	}
	s.commit, s.appCommit, s.appCode, s.appName, s.appNote = st.Commit, st.AppCommit, st.AppCode, st.AppName, st.AppNotes
	if st.Have != nil {
		s.have = st.Have
	}
	if st.Tree != nil {
		s.tree = st.Tree
	}
}

func (s *Site) saveLocked() {
	b, err := json.Marshal(state{s.commit, s.appCommit, s.appCode, s.appName, s.appNote, s.have, s.tree})
	if err == nil {
		err = writeAtomic(s.stateFile, b)
	}
	if err != nil {
		s.LastError = err.Error()
	}
}
