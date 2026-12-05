//go:build windows

package main

// go-webview2의 edge 패키지에 없는 WebView2 호출(내비게이션 막기·새 창·스크립트 결과·화면 찍기·응답 만들기)을
// 가상 함수 표 번호로 직접 부른다. 번호는 WebView2.h의 순서(edge 패키지 iCoreWebView2Vtbl과 같음).

import (
	"sync"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

const (
	// ICoreWebView2
	wvGetSource                   = 4
	wvNavigate                    = 5
	wvAddNavigationStarting       = 7
	wvExecuteScript               = 29
	wvCapturePreview              = 30
	wvCallDevToolsProtocolMethod  = 36
	wvAddNewWindowRequested       = 44
	wvGetContainsFullScreenElement = 54
	// ICoreWebView2Environment
	envCreateWebResourceResponse = 4
	// ICoreWebView2NavigationStartingEventArgs
	navGetUri    = 3
	navPutCancel = 8
	// ICoreWebView2NewWindowRequestedEventArgs
	nwGetUri     = 3
	nwPutHandled = 6
	// ICoreWebView2NavigationCompletedEventArgs
	ncGetIsSuccess      = 3
	ncGetWebErrorStatus = 4
)

var pCoTaskMemFree = windows.NewLazySystemDLL("ole32.dll").NewProc("CoTaskMemFree")

func vcall(obj unsafe.Pointer, idx int, args ...uintptr) uintptr {
	vtbl := *(*unsafe.Pointer)(obj)
	fn := *(*uintptr)(unsafe.Add(vtbl, idx*int(unsafe.Sizeof(uintptr(0)))))
	r, _, _ := syscall.SyscallN(fn, append([]uintptr{uintptr(obj)}, args...)...)
	return r
}

func release(obj unsafe.Pointer) {
	if obj != nil {
		vcall(obj, 2)
	}
}

// getStr: LPWSTR* 를 돌려주는 get_ 함수 (CoTaskMemFree로 풂)
func getStr(obj unsafe.Pointer, idx int) string {
	var p *uint16
	if int32(vcall(obj, idx, uintptr(unsafe.Pointer(&p)))) < 0 || p == nil {
		return ""
	}
	s := windows.UTF16PtrToString(p)
	pCoTaskMemFree.Call(uintptr(unsafe.Pointer(p)))
	return s
}

func getBool(obj unsafe.Pointer, idx int) bool {
	var b int32
	vcall(obj, idx, uintptr(unsafe.Pointer(&b)))
	return b != 0
}

// ---- Go로 만든 COM 처리기 (이벤트·완료 알림 하나짜리). 참조 수는 Go가 관리: keep에 두는 동안 살아 있음

type comHandler struct {
	vtbl   *handlerVtbl
	invoke func(a, b uintptr) uintptr
	once   bool
}

type handlerVtbl struct{ qi, addRef, release, invoke uintptr }

var (
	hVtbl = &handlerVtbl{
		qi: windows.NewCallback(func(this, iid, out uintptr) uintptr {
			if out != 0 {
				*(*uintptr)(unsafe.Pointer(out)) = this
			}
			return 0
		}),
		addRef:  windows.NewCallback(func(this uintptr) uintptr { return 1 }),
		release: windows.NewCallback(func(this uintptr) uintptr { return 1 }),
		invoke: windows.NewCallback(func(this, a, b uintptr) uintptr {
			h := (*comHandler)(unsafe.Pointer(this))
			r := h.invoke(a, b)
			if h.once {
				keepMu.Lock()
				delete(keep, h)
				keepMu.Unlock()
			}
			return r
		}),
	}
	keepMu sync.Mutex
	keep   = map[*comHandler]bool{}
)

func newHandler(once bool, fn func(a, b uintptr) uintptr) *comHandler {
	h := &comHandler{vtbl: hVtbl, invoke: fn, once: once}
	keepMu.Lock()
	keep[h] = true
	keepMu.Unlock()
	return h
}

func (h *comHandler) ptr() uintptr { return uintptr(unsafe.Pointer(h)) }

type token struct{ v int64 }

// ---- ICoreWebView2 위의 일들

type wv struct{ p unsafe.Pointer }

func (w wv) addNavigationStarting(fn func(uri string, args unsafe.Pointer)) {
	var t token
	h := newHandler(false, func(sender, args uintptr) uintptr {
		a := unsafe.Pointer(args)
		fn(getStr(a, navGetUri), a)
		return 0
	})
	vcall(w.p, wvAddNavigationStarting, h.ptr(), uintptr(unsafe.Pointer(&t)))
}

func (w wv) addNewWindowRequested(fn func(uri string) bool) {
	var t token
	h := newHandler(false, func(sender, args uintptr) uintptr {
		a := unsafe.Pointer(args)
		if fn(getStr(a, nwGetUri)) {
			vcall(a, nwPutHandled, 1)
		}
		return 0
	})
	vcall(w.p, wvAddNewWindowRequested, h.ptr(), uintptr(unsafe.Pointer(&t)))
}

// exec: 스크립트를 돌리고 결과(JSON 글)를 done으로 (UI 스레드에서 불림). done이 nil이면 결과를 안 기다림
func (w wv) exec(js string, done func(hr uintptr, json string)) {
	var hp uintptr
	if done != nil {
		hp = newHandler(true, func(hr, res uintptr) uintptr {
			s := ""
			if res != 0 {
				s = windows.UTF16PtrToString((*uint16)(unsafe.Pointer(res)))
			}
			done(hr, s)
			return 0
		}).ptr()
	}
	if int32(vcall(w.p, wvExecuteScript, uintptr(unsafe.Pointer(u16(js))), hp)) < 0 && done != nil {
		done(1, "")
	}
}

// cdp: DevTools 프로토콜 한 번 (시험에서 사용자 손짓이 있는 것처럼 스크립트를 돌릴 때)
func (w wv) cdp(method, params string, done func(hr uintptr, json string)) {
	h := newHandler(true, func(hr, res uintptr) uintptr {
		s := ""
		if res != 0 {
			s = windows.UTF16PtrToString((*uint16)(unsafe.Pointer(res)))
		}
		done(hr, s)
		return 0
	})
	vcall(w.p, wvCallDevToolsProtocolMethod, uintptr(unsafe.Pointer(u16(method))), uintptr(unsafe.Pointer(u16(params))), h.ptr())
}

// capture: 지금 화면을 PNG 파일로
func (w wv) capture(path string, done func(ok bool)) {
	var stream unsafe.Pointer
	// STGM_CREATE|STGM_WRITE|STGM_SHARE_EXCLUSIVE
	if int32(call(pSHCreateStreamOnFileEx, uintptr(unsafe.Pointer(u16(path))), 0x1000|0x1|0x10, 0x80, 1, 0, uintptr(unsafe.Pointer(&stream)))) < 0 {
		done(false)
		return
	}
	h := newHandler(true, func(hr, _ uintptr) uintptr {
		release(stream)
		done(int32(hr) >= 0)
		return 0
	})
	if int32(vcall(w.p, wvCapturePreview, 0, uintptr(stream), h.ptr())) < 0 {
		release(stream)
		done(false)
	}
}

func (w wv) source() string { return getStr(w.p, wvGetSource) }

func (w wv) containsFullScreen() bool { return getBool(w.p, wvGetContainsFullScreenElement) }

// response: 바이트로 웹 응답 하나 만들기 (메모리 스트림)
func response(env unsafe.Pointer, body []byte, status int, reason, headers string) unsafe.Pointer {
	var stream unsafe.Pointer
	if len(body) > 0 {
		stream = unsafe.Pointer(call(pSHCreateMemStream, uintptr(unsafe.Pointer(&body[0])), uintptr(len(body))))
		if stream == nil {
			return nil
		}
		defer release(stream)
	}
	var resp unsafe.Pointer
	if int32(vcall(env, envCreateWebResourceResponse, uintptr(stream), uintptr(status), uintptr(unsafe.Pointer(u16(reason))), uintptr(unsafe.Pointer(u16(headers))), uintptr(unsafe.Pointer(&resp)))) < 0 {
		return nil
	}
	return resp
}
