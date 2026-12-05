//go:build windows

// 디더 크롤 윈도우 앱: 창 하나에 WebView2(엣지) 하나. 안드로이드 앱(android/)과 같은 틀이다.
// 켜면 site.Update()로 바뀐 게임 파일만 받고, 받아 둔 파일로 https://nameofmin-net.github.io/dither-crawl/ 을 연다
// (WebResourceRequested로 그 주소의 요청을 받아 둔 파일로 답함 → 주소가 웹과 같아 저장·로그인 코드가 그대로).
// 구글 로그인은 웹뷰 안에서 막혀 있어서(구글 정책) 기본 브라우저로 하고 토큰을 받아 온다(login 패키지, cloud.js DCAppAuth).
package main

import (
	_ "embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"unsafe"

	"dithercrawl/windows/login"
	"dithercrawl/windows/site"

	"github.com/wailsapp/go-webview2/pkg/edge"
	"golang.org/x/sys/windows"
)

// 빌드 때 -ldflags "-X main.appCode=… -X main.appName=…"
var (
	appCode = "1"
	appName = "1.0"
)

const (
	className = "DitherCrawlWindow"
	title     = "Dither Crawl"
	exeURL    = site.Base + "windows/dither-crawl.exe"
	wv2URL    = "https://go.microsoft.com/fwlink/p/?LinkId=2124703" // WebView2 런타임(에버그린) 설치

	tGiveUp    = 1
	tClose     = 2
	tAppUpdate = 3
	tNote      = 4
)

//go:embed boot.html
var bootHTML string

//go:embed inject.js
var injectJS string

var (
	hwnd     uintptr
	chromium *edge.Chromium
	web      wv
	env      unsafe.Pointer
	ready    bool // 웹뷰를 다 만들었나

	dataDir string
	st      *site.Site
	debug   bool

	uiMu sync.Mutex
	uiQ  []func()

	updating, firstRun, gameLoaded, closing bool
	boot                                    = bootState{Pct: -1}
	note                                    string // 게임이 열린 뒤 게임 알림(toast)으로 띄울 말

	loginSrv     *login.Server
	loginWaiting bool
	pendingAuth  string
	appAsked     bool

	prevWP windowPlacement // 창 모드로 돌아갈 자리 (display.go)

	test *selfTest
)

type bootState struct {
	Msg   string  `json:"msg"`
	Pct   float64 `json:"pct"`
	Sub   string  `json:"sub"`
	Retry bool    `json:"retry"`
}

// ui: UI 스레드에서 돌림 (웹뷰는 그 스레드에서만 만질 수 있음)
func ui(f func()) {
	uiMu.Lock()
	uiQ = append(uiQ, f)
	uiMu.Unlock()
	postMessage(hwnd, wmAppRun, 0, 0)
}

func runUI() {
	uiMu.Lock()
	q := uiQ
	uiQ = nil
	uiMu.Unlock()
	for _, f := range q {
		f()
	}
}

func fatal(msg string) {
	restoreDisplay()
	msgBox(hwnd, msg, title, mbOK|mbIconError|mbSetFg)
	os.Exit(1)
}

func main() {
	runtime.LockOSThread()
	flag.BoolVar(&debug, "debug", false, "F12로 개발자 도구")
	testDir := flag.String("selftest", "", "시험: 이 폴더에 데이터를 두고 혼자 돌려 본 뒤 결과를 남기고 끔")
	fakeOffline := flag.Bool("fake-offline", false, "시험: GitHub에 못 닿는 것처럼")
	dataFlag := flag.String("data", "", "데이터 폴더(기본 %LOCALAPPDATA%\\DitherCrawl)")
	flag.Parse()

	call(pSetProcessDpiAwarenessContext, ^uintptr(3)) // PER_MONITOR_AWARE_V2 (매니페스트에도 있음)

	if *testDir != "" {
		dataDir = filepath.Join(*testDir, "data")
		if *dataFlag != "" {
			dataDir = *dataFlag
		}
		test = newSelfTest(*testDir)
		if b := os.Getenv("DC_BRANCH"); b != "" { // 시험: 그 가지의 게임 파일로 (Pages와 다른 파일은 raw에서)
			site.Branch = b
		}
	} else {
		base := os.Getenv("LOCALAPPDATA")
		if base == "" {
			base = os.TempDir()
		}
		dataDir = filepath.Join(base, "DitherCrawl")
		if *dataFlag != "" {
			dataDir = *dataFlag
		}
		// 하나만: 이미 켜져 있으면 그 창을 앞으로
		if _, err := windows.CreateMutex(nil, false, u16("Local\\DitherCrawl.App")); errors.Is(err, windows.ERROR_ALREADY_EXISTS) {
			if h := call(pFindWindowW, uintptr(unsafe.Pointer(u16(className))), 0); h != 0 {
				bringToFront(h)
			}
			return
		}
	}
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		fatal("데이터 폴더를 만들지 못했어요:\n" + dataDir + "\n" + err.Error())
	}
	st = site.New(dataDir)
	st.UA = "DitherCrawlApp/" + appName + " (Windows)"
	st.Token = os.Getenv("DC_GH_TOKEN")
	if *fakeOffline {
		site.API = "http://127.0.0.1:9/"
	}

	createWindow()

	chromium = edge.NewChromium()
	chromium.DataPath = filepath.Join(dataDir, "WebView2")
	chromium.AdditionalBrowserArgs = []string{"--autoplay-policy=no-user-gesture-required"}
	if _, err := os.Stat(chromium.DataPath); err != nil {
		os.MkdirAll(chromium.DataPath, 0o755)
	}
	chromium.MessageCallback = onMessage
	chromium.WebResourceRequestedCallback = onRequest
	chromium.NavigationCompletedCallback = onNavCompleted
	chromium.ProcessFailedCallback = onProcessFailed
	chromium.ContainsFullScreenElementChangedCallback = func(*edge.ICoreWebView2, *edge.ICoreWebView2ContainsFullScreenElementChangedEventArgs) {
		setFull(web.containsFullScreen())
	}
	chromium.AcceleratorKeyCallback = onAccelKey
	if !embed() {
		return
	}
	setupWebView()
	ready = true
	chromium.Resize()
	chromium.Focus()

	chromium.NavigateToString(bootHTML)
	startUpdate()

	var m msgT
	for call(pGetMessageW, uintptr(unsafe.Pointer(&m)), 0, 0, 0) > 0 {
		call(pTranslateMessage, uintptr(unsafe.Pointer(&m)))
		call(pDispatchMessageW, uintptr(unsafe.Pointer(&m)))
	}
	if loginSrv != nil {
		loginSrv.Close()
	}
}

// embed: WebView2를 창에 넣음. 런타임이 없으면 설치 페이지로 안내
func embed() (ok bool) {
	defer func() {
		if r := recover(); r != nil {
			fatal(fmt.Sprint("게임 화면(WebView2)을 열지 못했어요.\n\n", r))
		}
	}()
	chromium.SetErrorCallback(func(err error) {
		if test != nil {
			test.log("embed fatal: " + err.Error())
			test.finish()
		}
		if msgBox(hwnd, "게임 화면(WebView2)을 열지 못했어요.\n\n"+err.Error()+
			"\n\n「Microsoft Edge WebView2 런타임」이 필요해요(윈도우 11에는 들어 있어요).\n「예」를 누르면 설치 페이지를 열어요. 설치한 뒤 다시 켜 주세요.", title, mbYesNo|mbIconError|mbSetFg) == idYes {
			shellOpen(wv2URL)
		}
		os.Exit(1)
	})
	return chromium.Embed(hwnd)
}

func setupWebView() {
	c := chromium.GetController()
	w, err := c.GetCoreWebView2()
	if err != nil {
		fatal("WebView2: " + err.Error())
	}
	web = wv{unsafe.Pointer(w)}
	env = unsafe.Pointer(chromium.Environment())
	chromium.SetErrorCallback(func(err error) { // 이제부터는 꺼지지 않게 기록만
		if test != nil {
			test.log("webview error: " + err.Error())
		}
	})

	// edge 패키지는 화면 배율 따라가기를 꺼 둠 → 켬(모니터를 옮기면 글자·도트 크기를 맞춤)
	if c3 := c.GetICoreWebView2Controller3(); c3 != nil {
		c3.PutShouldDetectMonitorScaleChanges(true)
		c3.PutRasterizationScale(float64(dpiOf(hwnd)) / 96)
	}
	chromium.SetBackgroundColour(0x12, 0x0d, 0x08, 255)

	chromium.PutIsGeneralAutofillEnabled(false)
	chromium.PutIsPasswordAutosaveEnabled(false)
	if s, err := chromium.GetSettings(); err == nil {
		s.PutIsStatusBarEnabled(false)
		s.PutAreDefaultContextMenusEnabled(false) // 오른쪽 클릭은 게임이 씀
		s.PutIsZoomControlEnabled(false)          // Ctrl+휠 확대 막기
		s.PutAreDevToolsEnabled(debug || test != nil)
		s.PutAreBrowserAcceleratorKeysEnabled(false) // F5·Ctrl+R·Ctrl+F·Ctrl+P 같은 브라우저 단축키 끔
		s.PutIsPinchZoomEnabled(false)
		s.PutIsSwipeNavigationEnabled(false)
		s.PutAreDefaultScriptDialogsEnabled(true)
		// 사용자 에이전트 뒤에 앱 이름(edge의 GetUserAgent는 결과 포인터를 잘못 넘겨 늘 실패 → 직접:
		// 설정 객체는 최신 판 하나의 표라 ICoreWebView2Settings2의 get/put_UserAgent = 21·22번)
		if ua := getStr(unsafe.Pointer(s), 21); ua != "" {
			if p, err := windows.UTF16PtrFromString(ua + " DitherCrawlApp/" + appName + " (Windows)"); err == nil {
				vcall(unsafe.Pointer(s), 22, uintptr(unsafe.Pointer(p)))
			}
		}
	}

	info, _ := json.Marshal(map[string]string{"app": appName, "os": "windows"})
	infoLit, _ := json.Marshal(string(info))
	chromium.Init(strings.Replace(injectJS, "'__INFO__'", string(infoLit), 1))
	if test != nil {
		chromium.Init(`window.__dcErr=[];addEventListener('error',function(e){__dcErr.push(String(e.message)+' @'+e.filename+':'+e.lineno)});addEventListener('unhandledrejection',function(e){__dcErr.push('rej '+String(e.reason&&e.reason.stack||e.reason))});`)
	}
	chromium.AddWebResourceRequestedFilter(site.Base+"*", edge.COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)

	// 게임 밖으로 나가는 주소는 기본 브라우저로
	web.addNavigationStarting(func(uri string, args unsafe.Pointer) {
		if strings.HasPrefix(uri, site.Base) || strings.HasPrefix(uri, "about:") || strings.HasPrefix(uri, "data:") {
			return
		}
		vcall(args, navPutCancel, 1)
		openExternal(uri)
	})
	web.addNewWindowRequested(func(uri string) bool {
		openExternal(uri)
		return true
	})
}

func openExternal(u string) {
	if !strings.HasPrefix(u, "https://") && !strings.HasPrefix(u, "http://") {
		return
	}
	if test != nil {
		test.opened(u)
		return
	}
	shellOpen(u)
}

func js(code string) {
	if ready {
		chromium.Eval(code)
	}
}

// ---------------------------------------------------------------- 창

func createWindow() {
	inst, _, _ := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetModuleHandleW").Call(0)
	icon := call(pLoadIconW, inst, 1) // winres: 아이콘 ID 1
	if icon == 0 {
		icon = call(pLoadIconW, 0, 32512)
	}
	wc := wndClassEx{
		Size:       uint32(unsafe.Sizeof(wndClassEx{})),
		Style:      0x3, // CS_HREDRAW|CS_VREDRAW
		WndProc:    windows.NewCallback(wndProc),
		Instance:   inst,
		Icon:       icon,
		IconSm:     icon,
		Cursor:     call(pLoadCursorW, 0, 32512),
		Background: call(pCreateSolidBrush, 0x00080d12), // #120d08
		ClassName:  u16(className),
	}
	call(pRegisterClassExW, uintptr(unsafe.Pointer(&wc)))
	hwnd = call(pCreateWindowExW, 0, uintptr(unsafe.Pointer(u16(className))), uintptr(unsafe.Pointer(u16(title))),
		wsOverlappedWindow|wsClipChildren, cwUseDefault, cwUseDefault, cwUseDefault, cwUseDefault, 0, 0, inst, 0)
	if hwnd == 0 {
		fatal("창을 만들지 못했어요")
	}
	show := placeWindow()
	call(pShowWindow, hwnd, show)
	call(pUpdateWindow, hwnd)
	// 지난번 화면 모드 그대로 (시험 땐 늘 창 모드로 시작)
	if startMode.Last == "full" || startMode.Last == "borderless" {
		lastFull = startMode.Last
	}
	fullW, fullH = startMode.FW, startMode.FH
	if test == nil && (startMode.Mode == "borderless" || startMode.Mode == "full") {
		setDisplay(startMode.Mode, fullW, fullH)
	}
}

type savedPlace struct {
	L, T, R, B int32
	Max        bool
	Mode       string `json:",omitempty"` // 화면 모드(display.go): window·borderless·full
	Last       string `json:",omitempty"` // F11이 켜는 쪽
	FW, FH     int32  `json:",omitempty"` // 전체화면 해상도(0 = 바탕 화면)
}

var startMode savedPlace // 켤 때 들어갈 화면 모드(window.json)

func placeFile() string { return filepath.Join(dataDir, "window.json") }

// placeWindow: 지난번 창 자리(없으면 1280x720을 가운데, 처음엔 최대화)
func placeWindow() uintptr {
	var sp savedPlace
	if b, err := os.ReadFile(placeFile()); err == nil && json.Unmarshal(b, &sp) == nil {
		startMode = sp
	}
	if sp.R-sp.L >= 320 && sp.B-sp.T >= 200 {
		r := rect{sp.L, sp.T, sp.R, sp.B}
		if call(pMonitorFromRect, uintptr(unsafe.Pointer(&r)), monitorDefaultNul) != 0 {
			wp := windowPlacement{Length: uint32(unsafe.Sizeof(windowPlacement{})), ShowCmd: swShowNormal, NormalPos: r}
			call(pSetWindowPlacement, hwnd, uintptr(unsafe.Pointer(&wp)))
			if sp.Max {
				return swShowMaximized
			}
			return swShowNormal
		}
	}
	d := dpiOf(hwnd)
	r := rect{0, 0, int32(1280 * d / 96), int32(720 * d / 96)}
	call(pAdjustWindowRectExForDpi, uintptr(unsafe.Pointer(&r)), wsOverlappedWindow, 0, 0, uintptr(d))
	mi := monitorOf(hwnd)
	w, h := r.Right-r.Left, r.Bottom-r.Top
	ww, wh := mi.Work.Right-mi.Work.Left, mi.Work.Bottom-mi.Work.Top
	if w > ww {
		w = ww
	}
	if h > wh {
		h = wh
	}
	x, y := mi.Work.Left+(ww-w)/2, mi.Work.Top+(wh-h)/2
	call(pSetWindowPos, hwnd, 0, uintptr(x), uintptr(y), uintptr(w), uintptr(h), swpNoZOrder|swpNoActivate)
	if test != nil {
		return swShowNormal
	}
	return swShowMaximized
}

func savePlace() {
	wp := prevWP
	if dispMode == "window" {
		wp = windowPlacement{Length: uint32(unsafe.Sizeof(windowPlacement{}))}
		call(pGetWindowPlacement, hwnd, uintptr(unsafe.Pointer(&wp)))
	}
	r := wp.NormalPos
	if r.Right-r.Left < 320 || r.Bottom-r.Top < 200 {
		return // 아직 창 자리를 모름
	}
	b, _ := json.Marshal(savedPlace{r.Left, r.Top, r.Right, r.Bottom, wp.ShowCmd == swShowMaximized, dispMode, lastFull, fullW, fullH})
	os.WriteFile(placeFile(), b, 0o644)
}

func wndProc(h, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmAppRun:
		runUI()
		return 0
	case wmSize:
		if wp != sizeMinimized {
			onRestored() // 전체화면(해상도 바꿈)에서 내렸다가 다시 띄움 → 해상도 다시
		}
		if ready {
			if wp == sizeMinimized {
				chromium.Hide() // 화면에 없으면 게임도 가려진 것으로(소리 줄임·저장)
			} else {
				chromium.Show()
				chromium.Resize()
			}
			setTimer(h, tDisp, 250) // 메뉴의 창 크기 글을 맞춤
		}
	case wmDisplayChange:
		if !dispBusy && dispMode != "window" && call(pIsIconic, h) == 0 {
			coverMonitor() // 바탕 화면 해상도가 바뀜 → 다시 가득
		}
		setTimer(h, tDisp, 250)
	case wmMove, wmMoving:
		if ready {
			chromium.NotifyParentWindowPositionChanged()
		}
	case wmActivate:
		if wp&0xffff == 0 {
			onDeactivate(lp) // 전체화면(해상도 바꿈)에서 다른 프로그램으로 → 바탕 화면 해상도로 돌리고 내림
		}
		if wp&0xffff != 0 { // 다시 앞으로
			if ready {
				chromium.Focus()
			}
			if loginWaiting {
				setTimer(h, tGiveUp, 1500)
			}
		}
	case wmSetFocus:
		if ready {
			chromium.Focus()
		}
	case wmGetMinMaxInfo:
		mm := (*minMaxInfo)(unsafe.Pointer(lp))
		d := int32(dpiOf(h))
		mm.MinTrackSize = point{640 * d / 96, 400 * d / 96}
		return 0
	case wmDpiChanged:
		if dispMode != "window" {
			coverMonitor()
			return 0
		}
		r := (*rect)(unsafe.Pointer(lp))
		call(pSetWindowPos, h, 0, uintptr(r.Left), uintptr(r.Top), uintptr(r.Right-r.Left), uintptr(r.Bottom-r.Top), swpNoZOrder|swpNoActivate)
		return 0
	case wmTimer:
		killTimer(h, wp)
		switch wp {
		case tGiveUp:
			if loginWaiting && pendingAuth == "" { // 토큰 없이 돌아옴: 게임 쪽 기다림을 풂(나중에 토큰이 와도 받아 줌)
				loginWaiting = false
				js("window.DCAppAuth&&DCAppAuth(null)")
			}
		case tClose:
			call(pDestroyWindow, h)
		case tAppUpdate:
			askAppUpdate()
		case tDisp:
			pushDisplay()
		case tNote:
			if note != "" {
				b, _ := json.Marshal(note)
				js("try{typeof toast==='function'&&toast(" + string(b) + ",5)}catch(e){}")
				note = ""
			}
		}
		return 0
	case wmClose:
		if closing {
			return 0
		}
		closing = true
		savePlace()
		if ready && gameLoaded {
			// 끄기 전에 한 번 저장 (게임도 8초마다·가려질 때 저장)
			web.exec("try{typeof saveNow==='function'&&saveNow()}catch(e){};1", func(uintptr, string) { call(pDestroyWindow, h) })
			setTimer(h, tClose, 1500)
			return 0
		}
		call(pDestroyWindow, h)
		return 0
	case wmDestroy:
		restoreDisplay()
		call(pPostQuitMessage, 0)
		return 0
	}
	r, _, _ := pDefWindowProcW.Call(h, msg, wp, lp)
	return r
}

func onAccelKey(vk uint) bool {
	switch vk {
	case vkF4:
		if keyDown(vkMenu) { // Alt+F4
			postMessage(hwnd, wmClose, 0, 0)
			return true
		}
	case vkF12:
		if debug {
			chromium.OpenDevToolsWindow()
			return true
		}
	}
	return false
}

// ---------------------------------------------------------------- 웹뷰 이벤트

func onRequest(req *edge.ICoreWebView2WebResourceRequest, args *edge.ICoreWebView2WebResourceRequestedEventArgs) {
	uri, err := req.GetUri()
	if err != nil {
		return
	}
	if m, _ := req.GetMethod(); m != "GET" && m != "HEAD" {
		return
	}
	rel, file, lazy, ok := st.Resolve(uri)
	if !ok {
		return // 인터넷으로
	}
	if !lazy {
		serveFile(args, rel, file)
		return
	}
	// 나중에 받는 파일(도감 사진·스킬 GIF): 받는 동안 웹뷰를 기다리게 하고(deferral) 다른 고루틴에서 받음
	d, err := args.GetDeferral()
	if err != nil {
		return
	}
	args.AddRef()
	go func() {
		lerr := st.Lazy(rel)
		ui(func() {
			if lerr == nil {
				serveFile(args, rel, file)
			} else if test != nil {
				test.log("lazy fail " + rel + ": " + lerr.Error())
			} // 못 받으면 응답 없이 넘김 → 웹뷰가 인터넷으로
			d.Complete()
			d.Release()
			args.Release()
		})
	}()
}

func serveFile(args *edge.ICoreWebView2WebResourceRequestedEventArgs, rel, file string) {
	b, err := os.ReadFile(file)
	if err != nil {
		return
	}
	resp := response(env, b, 200, "OK", "Content-Type: "+site.Mime(rel)+"\r\nCache-Control: no-cache\r\nAccess-Control-Allow-Origin: *")
	if resp == nil {
		return
	}
	args.PutResponse((*edge.ICoreWebView2WebResourceResponse)(resp))
	release(resp)
}

type pageMsg struct {
	T      string `json:"t"`
	U      string `json:"u"`
	M      string `json:"m"` // 화면 모드
	W      int32  `json:"w"`
	H      int32  `json:"h"`
	Toggle int    `json:"toggle"`
}

func onMessage(message string, sender *edge.ICoreWebView2, _ *edge.ICoreWebView2WebMessageReceivedEventArgs) {
	var m pageMsg
	if json.Unmarshal([]byte(message), &m) != nil {
		return
	}
	src := web.source()
	game := strings.HasPrefix(src, site.Base)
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
	case "display": // 메뉴 「화면」·F11·Alt+Enter
		if game {
			if m.Toggle != 0 {
				toggleDisplay()
			} else {
				setDisplay(m.M, m.W, m.H)
			}
		}
	case "display?":
		if game {
			pushDisplay()
		}
	}
}

func onNavCompleted(sender *edge.ICoreWebView2, args *edge.ICoreWebView2NavigationCompletedEventArgs) {
	src := web.source()
	okNav := getBool(unsafe.Pointer(args), ncGetIsSuccess)
	if test != nil {
		test.log(fmt.Sprintf("navigated %v %s", okNav, src))
	}
	if !strings.HasPrefix(src, site.Base) {
		return
	}
	gameLoaded = okNav
	if !okNav {
		return
	}
	deliverAuth()
	pushDisplay()
	if note != "" {
		setTimer(hwnd, tNote, 4000)
	}
	if !appAsked {
		setTimer(hwnd, tAppUpdate, 1500)
	}
	if test != nil {
		test.loaded()
	}
}

// 렌더러가 죽으면(메모리 부족 등) 게임을 다시 연다. 브라우저 프로세스가 죽으면 앱을 다시 켬
func onProcessFailed(sender *edge.ICoreWebView2, args *edge.ICoreWebView2ProcessFailedEventArgs) {
	kind, _ := args.GetProcessFailedKind()
	if test != nil {
		test.log(fmt.Sprintf("process failed %d", kind))
	}
	switch kind {
	case edge.COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED:
		if test == nil && !closing {
			if exe, err := os.Executable(); err == nil {
				shellOpen(exe)
			}
		}
		os.Exit(1)
	case edge.COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED, edge.COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE:
		gameLoaded = false
		setBoot(bootState{Msg: "게임을 다시 여는 중…", Pct: -1})
		chromium.Navigate(site.Base)
	}
}

// ---------------------------------------------------------------- 게임 파일 받기

func setBoot(b bootState) { boot = b; pushBoot() }

func pushBoot() {
	if gameLoaded {
		return
	}
	b, _ := json.Marshal(boot)
	js("window.S&&S(" + string(b) + ")")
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

func (progress) Confirm(int, int64) bool { return true } // PC: 묻지 않고 받음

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
	chromium.Navigate(site.Base)
}

// ---------------------------------------------------------------- 새 앱 판 알림

func askAppUpdate() {
	if appAsked || test != nil {
		return
	}
	code, name, notes := st.App()
	var mine int
	fmt.Sscan(appCode, &mine)
	if code <= mine {
		return
	}
	appAsked = true
	msg := ""
	if notes != "" {
		msg = notes + "\n\n"
	}
	msg += "게임 내용은 앱이 알아서 받지만, 앱(exe) 자체가 바뀐 건 새로 받아야 해요.\n" +
		"「예」를 누르면 브라우저에서 새 exe를 받아요. 지금 쓰는 exe를 받은 파일로 바꾸면 돼요(저장은 그대로예요)."
	if msgBox(hwnd, msg, "새 윈도우 앱 "+name+" 나왔어요", mbYesNo|mbIconInfo) == idYes {
		shellOpen(fmt.Sprintf("%s?v=%d", exeURL, code))
	}
}

// ---------------------------------------------------------------- 구글 로그인 (브라우저 왕복)

func startLogin() {
	if loginSrv == nil {
		s, err := login.Start(st.Dir(), func(id, at string) { ui(func() { takeAuth(id, at) }) })
		if err != nil {
			js("window.DCAppAuth&&DCAppAuth(null,'nobrowser')")
			return
		}
		loginSrv = s
	}
	u := loginSrv.NewURL()
	if test != nil {
		test.loginURL(u)
		loginWaiting = true
		return
	}
	if !shellOpen(u) {
		js("window.DCAppAuth&&DCAppAuth(null,'nobrowser')")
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
	killTimer(hwnd, tGiveUp)
	deliverAuth()
	if test == nil {
		bringToFront(hwnd)
	}
}

func deliverAuth() {
	if pendingAuth == "" || !gameLoaded {
		return
	}
	a := pendingAuth
	pendingAuth = ""
	loginWaiting = false
	js("window.DCAppAuth&&DCAppAuth(" + a + ")")
	if test != nil {
		test.log("auth delivered")
	}
}
