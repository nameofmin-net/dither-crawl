//go:build windows

package main

// 화면 모드 (1.1): 게임 메뉴 「화면」(menu.js)이 DCApp.setDisplay({mode, w, h})로 부르고, 앱은 DCDisplay(상태)로 알려 줌.
//   window     테두리 있는 창. w×h = 창 안쪽 크기(실제 픽셀), 작업 영역 가운데에.
//   borderless 테두리 없이 모니터 가득. 바탕 화면 해상도 그대로(Alt+Tab이 빠름).
//   full       모니터 해상도를 w×h로 잠깐 바꾸고(ChangeDisplaySettingsEx CDS_FULLSCREEN) 그 위를 테두리 없이 가득.
//              다른 프로그램으로 넘어가면(Alt+Tab·브라우저 로그인) 바탕 화면 해상도로 돌리고 창을 내림, 다시 오면 다시 바꿈.
//              끌 때 돌려놓고, 앱이 죽어도 윈도우가 CDS_FULLSCREEN 모드를 돌려놓음.
// F11·Alt+Enter(inject.js)는 창 모드 ↔ 마지막으로 고른 전체화면 쪽(테두리 없는 창/전체화면). 고른 모드·해상도는 window.json에 둬서 다음에 켤 때 그대로.

import (
	"encoding/json"
	"fmt"
	"sort"
	"unsafe"
)

// DEVMODEW (디스플레이 쪽 공용체, 220바이트)
type devMode struct {
	DeviceName         [32]uint16
	SpecVersion        uint16
	DriverVersion      uint16
	Size               uint16
	DriverExtra        uint16
	Fields             uint32
	PositionX          int32
	PositionY          int32
	DisplayOrientation uint32
	DisplayFixedOutput uint32
	Color              int16
	Duplex             int16
	YResolution        int16
	TTOption           int16
	Collate            int16
	FormName           [32]uint16
	LogPixels          uint16
	BitsPerPel         uint32
	PelsWidth          uint32
	PelsHeight         uint32
	DisplayFlags       uint32
	DisplayFrequency   uint32
	ICMMethod          uint32
	ICMIntent          uint32
	MediaType          uint32
	DitherType         uint32
	Reserved1          uint32
	Reserved2          uint32
	PanningWidth       uint32
	PanningHeight      uint32
}

type monitorInfoEx struct {
	monitorInfo
	Device [32]uint16
}

const (
	enumCurrent     = ^uintptr(0) // ENUM_CURRENT_SETTINGS (-1)
	enumRegistry    = ^uintptr(1) // ENUM_REGISTRY_SETTINGS (-2): 바탕 화면 해상도(우리가 잠깐 바꿔도 그대로)
	cdsFullscreen   = 0x4
	dmPelsWidth     = 0x80000
	dmPelsHeight    = 0x100000
	dmDisplayFreq   = 0x400000
	swMinimize      = 6
	wmDisplayChange = 0x007E
	tDisp           = 5
)

var (
	dispMode    = "window"     // 지금 모드
	lastFull    = "borderless" // F11·Alt+Enter가 켜는 쪽
	fullW       int32          // 전체화면 해상도(0 = 바탕 화면 그대로)
	fullH       int32
	dispDev     [32]uint16 // 해상도를 바꾼 모니터 이름(\\.\DISPLAY1)
	dispChanged bool       // 지금 모니터 해상도를 바꿔 둠
	dispBusy    bool       // 모드를 바꾸는 중(그 사이 오는 WM_SIZE·WM_ACTIVATE는 무시)
	dispErr     string     // 다음 알림에 실을 말
)

// 창 모드로 고를 수 있는 크기(창 안쪽, 실제 픽셀). 작업 영역에 들어가는 것만 보여 줌
var winSizes = [][2]int32{
	{3840, 2160}, {3440, 1440}, {2560, 1600}, {2560, 1440}, {2560, 1080}, {1920, 1200}, {1920, 1080}, {1680, 1050},
	{1600, 900}, {1440, 900}, {1366, 768}, {1280, 800}, {1280, 720}, {1152, 648}, {1024, 576}, {960, 540},
}

func monitorExOf(h uintptr) monitorInfoEx {
	var mi monitorInfoEx
	mi.Size = uint32(unsafe.Sizeof(mi))
	call(pGetMonitorInfoW, call(pMonitorFromWindow, h, monitorNearest), uintptr(unsafe.Pointer(&mi)))
	return mi
}

func displayMode(dev *uint16, which uintptr) (devMode, bool) {
	var dm devMode
	dm.Size = uint16(unsafe.Sizeof(dm))
	r := call(pEnumDisplaySettingsW, uintptr(unsafe.Pointer(dev)), which, uintptr(unsafe.Pointer(&dm)))
	return dm, r != 0
}

// listModes: 모니터가 받는 해상도(32비트, 800x600 이상, 바탕 화면과 같은 방향). 해상도마다 Hz 하나(바탕 화면 Hz가 있으면 그것, 없으면 가장 높은 것)
func listModes(dev *uint16) [][3]int32 {
	reg, _ := displayMode(dev, enumRegistry)
	wide := reg.PelsWidth >= reg.PelsHeight
	best := map[[2]int32]int32{}
	for i := uintptr(0); i < 4000; i++ {
		dm, ok := displayMode(dev, i)
		if !ok {
			break
		}
		if dm.BitsPerPel < 24 || dm.PelsWidth < 800 || dm.PelsHeight < 600 || (dm.PelsWidth >= dm.PelsHeight) != wide {
			continue
		}
		k := [2]int32{int32(dm.PelsWidth), int32(dm.PelsHeight)}
		hz := int32(dm.DisplayFrequency)
		if old, ok := best[k]; !ok || hz == int32(reg.DisplayFrequency) || (old != int32(reg.DisplayFrequency) && hz > old) {
			best[k] = hz
		}
	}
	out := make([][3]int32, 0, len(best))
	for k, hz := range best {
		out = append(out, [3]int32{k[0], k[1], hz})
	}
	sort.Slice(out, func(i, j int) bool {
		a, b := out[i], out[j]
		if a[0]*a[1] != b[0]*b[1] {
			return a[0]*a[1] > b[0]*b[1]
		}
		return a[0] > b[0]
	})
	return out
}

// restoreDisplay: 바꿔 둔 모니터 해상도를 바탕 화면으로
func restoreDisplay() {
	if !dispChanged {
		return
	}
	call(pChangeDisplaySettingsExW, uintptr(unsafe.Pointer(&dispDev[0])), 0, 0, 0, 0)
	dispChanged = false
	if test != nil {
		test.log("display restored")
	}
}

// applyFullRes: 지금 모니터를 w×h로 (0이거나 바탕 화면과 같으면 바탕 화면 그대로). 모니터가 안 받으면 false
func applyFullRes(w, h int32) bool {
	mi := monitorExOf(hwnd)
	if dispChanged && mi.Device != dispDev {
		restoreDisplay()
	}
	dev := mi.Device
	reg, _ := displayMode(&dev[0], enumRegistry)
	if w <= 0 || h <= 0 || (uint32(w) == reg.PelsWidth && uint32(h) == reg.PelsHeight) {
		restoreDisplay()
		return true
	}
	var hz int32
	for _, m := range listModes(&dev[0]) {
		if m[0] == w && m[1] == h {
			hz = m[2]
		}
	}
	try := func(withHz bool) bool {
		var dm devMode
		dm.Size = uint16(unsafe.Sizeof(dm))
		dm.PelsWidth, dm.PelsHeight = uint32(w), uint32(h)
		dm.Fields = dmPelsWidth | dmPelsHeight
		if withHz && hz > 0 {
			dm.DisplayFrequency = uint32(hz)
			dm.Fields |= dmDisplayFreq
		}
		r := int32(call(pChangeDisplaySettingsExW, uintptr(unsafe.Pointer(&dev[0])), uintptr(unsafe.Pointer(&dm)), 0, cdsFullscreen, 0))
		if test != nil {
			test.log(fmt.Sprintf("ChangeDisplaySettingsEx %dx%d@%d → %d", w, h, hz, r))
		}
		return r == 0
	}
	if !try(true) && !try(false) {
		return false
	}
	dispDev, dispChanged = dev, true
	return true
}

func coverMonitor() {
	m := monitorOf(hwnd).Monitor
	call(pSetWindowPos, hwnd, 0, uintptr(m.Left), uintptr(m.Top), uintptr(m.Right-m.Left), uintptr(m.Bottom-m.Top), swpNoOwnerZOrder|swpFrameChanged)
}

// frameSize: 창 테두리·제목 줄 두께(안쪽 크기 → 바깥 크기에 더할 값)
func frameSize() (int32, int32) {
	r := rect{0, 0, 100, 100}
	call(pAdjustWindowRectExForDpi, uintptr(unsafe.Pointer(&r)), wsOverlappedWindow, 0, 0, uintptr(dpiOf(hwnd)))
	return r.Right - r.Left - 100, r.Bottom - r.Top - 100
}

// workSize: 창 모드로 쓸 수 있는 넓이(해상도를 바꿔 둔 동안엔 바탕 화면 해상도 기준)
func workSize() (int32, int32) {
	mi := monitorExOf(hwnd)
	ww, wh := mi.Work.Right-mi.Work.Left, mi.Work.Bottom-mi.Work.Top
	if dispChanged {
		if reg, ok := displayMode(&mi.Device[0], enumRegistry); ok {
			ww += int32(reg.PelsWidth) - (mi.Monitor.Right - mi.Monitor.Left)
			wh += int32(reg.PelsHeight) - (mi.Monitor.Bottom - mi.Monitor.Top)
		}
	}
	return ww, wh
}

// sizeClient: 창 안쪽을 w×h로, 작업 영역 가운데에 (최대화돼 있으면 풀고)
func sizeClient(w, h int32) {
	if call(pIsZoomed, hwnd) != 0 || call(pIsIconic, hwnd) != 0 {
		call(pShowWindow, hwnd, swRestore)
	}
	fw, fh := frameSize()
	ww, wh := w+fw, h+fh
	mi := monitorOf(hwnd)
	aw, ah := mi.Work.Right-mi.Work.Left, mi.Work.Bottom-mi.Work.Top
	if ww > aw {
		ww = aw
	}
	if wh > ah {
		wh = ah
	}
	call(pSetWindowPos, hwnd, 0, uintptr(mi.Work.Left+(aw-ww)/2), uintptr(mi.Work.Top+(ah-wh)/2), uintptr(ww), uintptr(wh), swpNoZOrder|swpNoActivate)
}

// setDisplay: 모드를 바꿈. 잘 안 되면 dispErr에 까닭(게임 알림으로)
func setDisplay(mode string, w, h int32) {
	if hwnd == 0 || (mode != "window" && mode != "borderless" && mode != "full") {
		return
	}
	if w < 0 || h < 0 || w > 16384 || h > 16384 {
		w, h = 0, 0
	}
	dispBusy = true
	defer func() { dispBusy = false }()
	style := call(pGetWindowLongPtrW, hwnd, gwlStyle)
	wasWin := dispMode == "window"
	if wasWin && mode != "window" {
		prevWP = windowPlacement{Length: uint32(unsafe.Sizeof(windowPlacement{}))}
		call(pGetWindowPlacement, hwnd, uintptr(unsafe.Pointer(&prevWP)))
	}
	switch mode {
	case "window":
		restoreDisplay()
		if !wasWin {
			call(pSetWindowLongPtrW, hwnd, gwlStyle, style|wsOverlappedWindow)
			call(pSetWindowPlacement, hwnd, uintptr(unsafe.Pointer(&prevWP)))
			call(pSetWindowPos, hwnd, 0, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoZOrder|swpNoOwnerZOrder|swpFrameChanged)
		}
		if w >= 320 && h >= 200 {
			sizeClient(w, h)
		}
	default:
		if wasWin {
			call(pSetWindowLongPtrW, hwnd, gwlStyle, style&^wsOverlappedWindow)
		}
		if mode == "full" {
			if !applyFullRes(w, h) {
				dispErr = fmt.Sprintf("이 모니터는 %d × %d를 받지 않아요<small>테두리 없는 창으로 켰어요</small>", w, h)
				mode = "borderless"
			} else {
				fullW, fullH = w, h
			}
		} else {
			restoreDisplay()
		}
		coverMonitor()
		lastFull = mode
	}
	dispMode = mode
	if test != nil {
		test.log(fmt.Sprintf("display %s %dx%d", mode, w, h))
	}
	savePlace()
	pushDisplay()
}

func toggleDisplay() {
	if dispMode == "window" {
		setDisplay(lastFull, fullW, fullH)
	} else {
		setDisplay("window", 0, 0)
	}
}

// setFull: 게임이 HTML 전체화면을 켜고 끌 때(예전 게임 파일·requestFullscreen) → 마지막 전체화면 쪽 / 창 모드
func setFull(on bool) {
	if on == (dispMode != "window") || hwnd == 0 {
		return
	}
	if on {
		setDisplay(lastFull, fullW, fullH)
	} else {
		setDisplay("window", 0, 0)
	}
	if test != nil {
		test.log(fmt.Sprintf("fullscreen %v", on))
	}
}

// 다른 프로그램으로 넘어가면 바탕 화면 해상도로 돌리고 창을 내림 (우리 프로세스 창이면 그대로: 앱의 알림 창 등)
func onDeactivate(other uintptr) {
	if dispMode != "full" || !dispChanged || dispBusy {
		return
	}
	if other != 0 {
		var pid uint32
		call(pGetWindowThreadProcessId, other, uintptr(unsafe.Pointer(&pid)))
		if pid == uint32(call(pGetCurrentProcessId)) {
			return
		}
	}
	restoreDisplay()
	call(pShowWindow, hwnd, swMinimize)
}

// 다시 띄우면(작업 표시줄) 해상도를 다시 바꿈
func onRestored() {
	if dispMode != "full" || dispChanged || dispBusy || (fullW == 0 && fullH == 0) {
		return
	}
	dispBusy = true
	if applyFullRes(fullW, fullH) {
		coverMonitor()
	}
	dispBusy = false
}

type dispState struct {
	Mode  string     `json:"mode"`
	Last  string     `json:"last"`
	Win   [2]int32   `json:"win"`   // 창 모드 안쪽 크기(창 모드가 아니면 돌아갈 크기)
	Max   bool       `json:"max"`   // 창이 최대화돼 있음
	Mon   [3]int32   `json:"mon"`   // 바탕 화면 해상도·Hz
	Cur   [3]int32   `json:"cur"`   // 지금 모니터 해상도·Hz
	Full  [2]int32   `json:"full"`  // 고른 전체화면 해상도(0 = 바탕 화면)
	Sizes [][2]int32 `json:"sizes"` // 창 모드 크기
	Modes [][3]int32 `json:"modes"` // 전체화면 해상도
	Dpi   uint32     `json:"dpi"`
	Err   string     `json:"err,omitempty"`
}

func displayState() dispState {
	mi := monitorExOf(hwnd)
	dev := mi.Device
	reg, _ := displayMode(&dev[0], enumRegistry)
	cur, _ := displayMode(&dev[0], enumCurrent)
	s := dispState{Mode: dispMode, Last: lastFull, Full: [2]int32{fullW, fullH}, Dpi: dpiOf(hwnd),
		Mon: [3]int32{int32(reg.PelsWidth), int32(reg.PelsHeight), int32(reg.DisplayFrequency)},
		Cur: [3]int32{int32(cur.PelsWidth), int32(cur.PelsHeight), int32(cur.DisplayFrequency)}}
	fw, fh := frameSize()
	if dispMode == "window" && call(pIsIconic, hwnd) == 0 {
		var r rect
		call(pGetClientRect, hwnd, uintptr(unsafe.Pointer(&r)))
		s.Win = [2]int32{r.Right - r.Left, r.Bottom - r.Top}
		s.Max = call(pIsZoomed, hwnd) != 0
	} else {
		r := prevWP.NormalPos
		s.Win = [2]int32{r.Right - r.Left - fw, r.Bottom - r.Top - fh}
		s.Max = prevWP.ShowCmd == swShowMaximized
	}
	ww, wh := workSize()
	d := int32(dpiOf(hwnd))
	for _, z := range winSizes {
		if z[0]+fw <= ww && z[1]+fh <= wh && z[0] >= 640*d/96 && z[1] >= 400*d/96 {
			s.Sizes = append(s.Sizes, z)
		}
	}
	s.Modes = listModes(&dev[0])
	s.Err, dispErr = dispErr, ""
	return s
}

func pushDisplay() {
	if !ready || hwnd == 0 {
		return
	}
	b, _ := json.Marshal(displayState())
	js("window.DCDisplay&&DCDisplay(" + string(b) + ")")
}
