//go:build windows

package main

import (
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")
	shell32  = windows.NewLazySystemDLL("shell32.dll")
	shlwapi  = windows.NewLazySystemDLL("shlwapi.dll")
	gdi32    = windows.NewLazySystemDLL("gdi32.dll")

	pRegisterClassExW               = user32.NewProc("RegisterClassExW")
	pCreateWindowExW                = user32.NewProc("CreateWindowExW")
	pDefWindowProcW                 = user32.NewProc("DefWindowProcW")
	pShowWindow                     = user32.NewProc("ShowWindow")
	pUpdateWindow                   = user32.NewProc("UpdateWindow")
	pGetMessageW                    = user32.NewProc("GetMessageW")
	pTranslateMessage               = user32.NewProc("TranslateMessage")
	pDispatchMessageW               = user32.NewProc("DispatchMessageW")
	pPostMessageW                   = user32.NewProc("PostMessageW")
	pPostQuitMessage                = user32.NewProc("PostQuitMessage")
	pDestroyWindow                  = user32.NewProc("DestroyWindow")
	pSetWindowLongPtrW              = user32.NewProc("SetWindowLongPtrW")
	pGetWindowLongPtrW              = user32.NewProc("GetWindowLongPtrW")
	pSetWindowPos                   = user32.NewProc("SetWindowPos")
	pGetWindowPlacement             = user32.NewProc("GetWindowPlacement")
	pSetWindowPlacement             = user32.NewProc("SetWindowPlacement")
	pMonitorFromWindow              = user32.NewProc("MonitorFromWindow")
	pMonitorFromRect                = user32.NewProc("MonitorFromRect")
	pGetMonitorInfoW                = user32.NewProc("GetMonitorInfoW")
	pLoadIconW                      = user32.NewProc("LoadIconW")
	pLoadCursorW                    = user32.NewProc("LoadCursorW")
	pSetTimer                       = user32.NewProc("SetTimer")
	pKillTimer                      = user32.NewProc("KillTimer")
	pSetForegroundWindow            = user32.NewProc("SetForegroundWindow")
	pGetForegroundWindow            = user32.NewProc("GetForegroundWindow")
	pGetWindowThreadProcessId       = user32.NewProc("GetWindowThreadProcessId")
	pAttachThreadInput              = user32.NewProc("AttachThreadInput")
	pBringWindowToTop               = user32.NewProc("BringWindowToTop")
	pIsIconic                       = user32.NewProc("IsIconic")
	pFlashWindowEx                  = user32.NewProc("FlashWindowEx")
	pMessageBoxW                    = user32.NewProc("MessageBoxW")
	pFindWindowW                    = user32.NewProc("FindWindowW")
	pSetProcessDpiAwarenessContext  = user32.NewProc("SetProcessDpiAwarenessContext")
	pGetDpiForWindow                = user32.NewProc("GetDpiForWindow")
	pAdjustWindowRectExForDpi       = user32.NewProc("AdjustWindowRectExForDpi")
	pSendInput                      = user32.NewProc("SendInput")
	pGetKeyState                    = user32.NewProc("GetKeyState")
	pGetWindowRect                  = user32.NewProc("GetWindowRect")
	pGetClientRect                  = user32.NewProc("GetClientRect")
	pIsZoomed                       = user32.NewProc("IsZoomed")
	pChangeDisplaySettingsExW       = user32.NewProc("ChangeDisplaySettingsExW")
	pEnumDisplaySettingsW           = user32.NewProc("EnumDisplaySettingsW")
	pGetCurrentProcessId            = kernel32.NewProc("GetCurrentProcessId")
	pGetCurrentThreadId             = kernel32.NewProc("GetCurrentThreadId")
	pShellExecuteW                  = shell32.NewProc("ShellExecuteW")
	pSHCreateMemStream              = shlwapi.NewProc("SHCreateMemStream")
	pSHCreateStreamOnFileEx         = shlwapi.NewProc("SHCreateStreamOnFileEx")
	pCreateSolidBrush               = gdi32.NewProc("CreateSolidBrush")
)

const (
	wsOverlappedWindow = 0x00CF0000
	wsClipChildren     = 0x02000000
	cwUseDefault       = 0x80000000

	gwlStyle = ^uintptr(15) // -16

	swpNoSize         = 0x0001
	swpNoMove         = 0x0002
	swpNoZOrder       = 0x0004
	swpNoActivate     = 0x0010
	swpFrameChanged   = 0x0020
	swpNoOwnerZOrder  = 0x0200
	monitorDefaultNul = 0
	monitorNearest    = 2

	swShowNormal    = 1
	swShowMaximized = 3
	swShow          = 5
	swRestore       = 9

	wmDestroy       = 0x0002
	wmMove          = 0x0003
	wmSize          = 0x0005
	wmActivate      = 0x0006
	wmSetFocus      = 0x0007
	wmClose         = 0x0010
	wmGetMinMaxInfo = 0x0024
	wmTimer         = 0x0113
	wmMoving        = 0x0216
	wmDpiChanged    = 0x02E0
	wmAppRun        = 0x8001
	wmAppWake       = 0x8002

	sizeMinimized = 1

	mbOK          = 0x0
	mbYesNo       = 0x4
	mbIconError   = 0x10
	mbIconWarning = 0x30
	mbIconInfo    = 0x40
	mbSetFg       = 0x10000
	idYes         = 6

	vkMenu = 0x12
	vkF4   = 0x73
	vkF11  = 0x7A
	vkF12  = 0x7B
)

type point struct{ X, Y int32 }
type rect struct{ Left, Top, Right, Bottom int32 }

type msgT struct {
	Hwnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      point
	Private uint32
}

type wndClassEx struct {
	Size       uint32
	Style      uint32
	WndProc    uintptr
	ClsExtra   int32
	WndExtra   int32
	Instance   uintptr
	Icon       uintptr
	Cursor     uintptr
	Background uintptr
	MenuName   *uint16
	ClassName  *uint16
	IconSm     uintptr
}

type windowPlacement struct {
	Length   uint32
	Flags    uint32
	ShowCmd  uint32
	MinPos   point
	MaxPos   point
	NormalPos rect
}

type monitorInfo struct {
	Size    uint32
	Monitor rect
	Work    rect
	Flags   uint32
}

type minMaxInfo struct {
	Reserved, MaxSize, MaxPosition, MinTrackSize, MaxTrackSize point
}

type flashInfo struct {
	Size    uint32
	Hwnd    uintptr
	Flags   uint32
	Count   uint32
	Timeout uint32
}

// INPUT(키보드) — x64에서 40바이트
type keyInput struct {
	Type  uint32
	_     uint32
	Vk    uint16
	Scan  uint16
	Flags uint32
	Time  uint32
	Extra uintptr
	_     [8]byte
}

func u16(s string) *uint16 { p, _ := windows.UTF16PtrFromString(s); return p }

func call(p *windows.LazyProc, a ...uintptr) uintptr { r, _, _ := p.Call(a...); return r }

func postMessage(h uintptr, m uint32, w, l uintptr) { call(pPostMessageW, h, uintptr(m), w, l) }

func setTimer(h uintptr, id uintptr, ms uint32) { call(pSetTimer, h, id, uintptr(ms), 0) }
func killTimer(h uintptr, id uintptr)            { call(pKillTimer, h, id) }

func msgBox(h uintptr, text, title string, flags uintptr) int {
	return int(call(pMessageBoxW, h, uintptr(unsafe.Pointer(u16(text))), uintptr(unsafe.Pointer(u16(title))), flags))
}

func shellOpen(u string) bool {
	return call(pShellExecuteW, 0, uintptr(unsafe.Pointer(u16("open"))), uintptr(unsafe.Pointer(u16(u))), 0, 0, swShowNormal) > 32
}

func dpiOf(h uintptr) uint32 {
	if pGetDpiForWindow.Find() != nil {
		return 96
	}
	d := uint32(call(pGetDpiForWindow, h))
	if d == 0 {
		return 96
	}
	return d
}

func monitorOf(h uintptr) monitorInfo {
	mi := monitorInfo{Size: uint32(unsafe.Sizeof(monitorInfo{}))}
	call(pGetMonitorInfoW, call(pMonitorFromWindow, h, monitorNearest), uintptr(unsafe.Pointer(&mi)))
	return mi
}

func windowRect(h uintptr) rect {
	var r rect
	call(pGetWindowRect, h, uintptr(unsafe.Pointer(&r)))
	return r
}

func keyDown(vk uintptr) bool { return int16(call(pGetKeyState, vk)) < 0 }

func sendKeys(vks []uint16, up []bool) {
	in := make([]keyInput, len(vks))
	for i := range vks {
		in[i].Type = 1
		in[i].Vk = vks[i]
		if up[i] {
			in[i].Flags = 2
		}
	}
	call(pSendInput, uintptr(len(in)), uintptr(unsafe.Pointer(&in[0])), unsafe.Sizeof(keyInput{}))
}

// 다른 프로그램(브라우저)이 앞에 있어도 게임 창을 앞으로. 안 되면 작업 표시줄에서 깜빡임
func bringToFront(h uintptr) {
	if call(pIsIconic, h) != 0 {
		call(pShowWindow, h, swRestore)
	}
	fg := call(pGetForegroundWindow)
	me := call(pGetCurrentThreadId)
	ft := call(pGetWindowThreadProcessId, fg, 0)
	if fg != 0 && ft != me {
		call(pAttachThreadInput, me, ft, 1)
		call(pBringWindowToTop, h)
		call(pSetForegroundWindow, h)
		call(pAttachThreadInput, me, ft, 0)
	} else {
		call(pSetForegroundWindow, h)
	}
	if call(pGetForegroundWindow) != h {
		fi := flashInfo{Size: uint32(unsafe.Sizeof(flashInfo{})), Hwnd: h, Flags: 3 | 12, Count: 0}
		call(pFlashWindowEx, uintptr(unsafe.Pointer(&fi)))
	}
}

var _ = syscall.Errno(0)
