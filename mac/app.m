// 맥 앱의 창: NSWindow 하나에 WKWebView 하나. 게임 파일은 Go(main.go)가 http://localhost:{포트}/dither-crawl/ 로 내준다.
// ARC 없이(cgo가 같은 CFLAGS로 C 파일도 굽기 때문) — 창·웹뷰·델리게이트는 앱이 끝날 때까지 살아 있어서 놓지 않는다.
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#include <stdlib.h>
#include <string.h>
#include "app.h"
#include "_cgo_export.h"

static NSWindow *win;
static WKWebView *web;
static NSString *injectSrc, *testSrc;
static BOOL debugOn, quitting;

#define MAINQ dispatch_get_main_queue()

// 웹 페이지가 쓰지 않은 키가 창까지 올라오면 AppKit이 「삑」 소리를 낸다 → 창에서 조용히 버림
@interface DCWindow : NSWindow
@end
@implementation DCWindow
- (void)keyDown:(NSEvent *)event {}
@end

@interface DCDelegate : NSObject <NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler>
@end

static DCDelegate *del;

static BOOL localHost(NSURL *u) {
  NSString *h = u.host.lowercaseString;
  return [h isEqualToString:@"localhost"] || [h isEqualToString:@"127.0.0.1"];
}

static void openOutside(NSURL *u) {
  NSString *s = u.scheme.lowercaseString;
  if (!([s isEqualToString:@"http"] || [s isEqualToString:@"https"] || [s isEqualToString:@"mailto"])) return;
  [[NSWorkspace sharedWorkspace] openURL:u];
}

static NSMenuItem *addItem(NSMenu *m, NSString *title, SEL action, NSString *key, NSEventModifierFlags mods) {
  NSMenuItem *it = [m addItemWithTitle:title action:action keyEquivalent:key];
  if (mods) it.keyEquivalentModifierMask = mods;
  return it;
}

static void buildMenu(void) {
  NSString *name = @"Dither Crawl";
  NSMenu *bar = [[NSMenu alloc] init];

  NSMenuItem *appItem = [[NSMenuItem alloc] init];
  NSMenu *appMenu = [[NSMenu alloc] initWithTitle:name];
  addItem(appMenu, [NSString stringWithFormat:@"%@ 정보", name], @selector(orderFrontStandardAboutPanel:), @"", 0);
  [appMenu addItem:[NSMenuItem separatorItem]];
  addItem(appMenu, [NSString stringWithFormat:@"%@ 가리기", name], @selector(hide:), @"h", 0);
  addItem(appMenu, @"기타 가리기", @selector(hideOtherApplications:), @"h", NSEventModifierFlagOption | NSEventModifierFlagCommand);
  addItem(appMenu, @"모두 보기", @selector(unhideAllApplications:), @"", 0);
  [appMenu addItem:[NSMenuItem separatorItem]];
  addItem(appMenu, [NSString stringWithFormat:@"%@ 종료", name], @selector(terminate:), @"q", 0);
  appItem.submenu = appMenu;
  [bar addItem:appItem];

  // 편집: 이름 칸 등에서 ⌘C·⌘V가 되게
  NSMenuItem *editItem = [[NSMenuItem alloc] init];
  NSMenu *edit = [[NSMenu alloc] initWithTitle:@"편집"];
  addItem(edit, @"실행 취소", @selector(undo:), @"z", 0);
  addItem(edit, @"실행 복귀", @selector(redo:), @"z", NSEventModifierFlagShift | NSEventModifierFlagCommand);
  [edit addItem:[NSMenuItem separatorItem]];
  addItem(edit, @"오려두기", @selector(cut:), @"x", 0);
  addItem(edit, @"복사하기", @selector(copy:), @"c", 0);
  addItem(edit, @"붙여넣기", @selector(paste:), @"v", 0);
  addItem(edit, @"전체 선택", @selector(selectAll:), @"a", 0);
  editItem.submenu = edit;
  [bar addItem:editItem];

  NSMenuItem *viewItem = [[NSMenuItem alloc] init];
  NSMenu *view = [[NSMenu alloc] initWithTitle:@"보기"];
  addItem(view, @"전체 화면 켜기/끄기", @selector(toggleFullScreen:), @"f", NSEventModifierFlagControl | NSEventModifierFlagCommand);
  viewItem.submenu = view;
  [bar addItem:viewItem];

  NSMenuItem *winItem = [[NSMenuItem alloc] init];
  NSMenu *wm = [[NSMenu alloc] initWithTitle:@"윈도우"];
  addItem(wm, @"최소화", @selector(performMiniaturize:), @"m", 0);
  addItem(wm, @"확대/축소", @selector(performZoom:), @"", 0);
  winItem.submenu = wm;
  [bar addItem:winItem];

  [NSApp setMainMenu:bar];
  [NSApp setWindowsMenu:wm];
}

static void createWindow(void) {
  WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
  WKUserContentController *ucc = [[WKUserContentController alloc] init];
  [ucc addScriptMessageHandler:del name:@"dc"];
  [ucc addUserScript:[[WKUserScript alloc] initWithSource:injectSrc injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  if (testSrc.length) [ucc addUserScript:[[WKUserScript alloc] initWithSource:testSrc injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
  cfg.userContentController = ucc;
  cfg.websiteDataStore = [WKWebsiteDataStore defaultDataStore]; // 저장(localStorage)은 앱 안에 남음
  cfg.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone; // 소리 바로
  cfg.applicationNameForUserAgent = @"Version/17.0 Safari/605.1.15 DitherCrawlApp/1.0 (Mac)";
  if (debugOn) {
    @try { [cfg.preferences setValue:@YES forKey:@"developerExtrasEnabled"]; } @catch (NSException *e) {}
  }

  NSRect vis = [[NSScreen mainScreen] visibleFrame];
  CGFloat w = MIN(1440, floor(vis.size.width * 0.86)), h = MIN(900, floor(vis.size.height * 0.86));
  win = [[DCWindow alloc] initWithContentRect:NSMakeRect(0, 0, w, h)
                                    styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
                                      backing:NSBackingStoreBuffered
                                        defer:NO];
  win.title = @"Dither Crawl";
  win.releasedWhenClosed = NO;
  win.collectionBehavior = NSWindowCollectionBehaviorFullScreenPrimary;
  win.backgroundColor = [NSColor colorWithSRGBRed:0x12 / 255.0 green:0x0d / 255.0 blue:0x08 / 255.0 alpha:1];
  win.contentMinSize = NSMakeSize(640, 400);
  win.delegate = del;
  [win center];
  [win setFrameAutosaveName:@"DitherCrawlMain"]; // 지난 자리·크기

  web = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, w, h) configuration:cfg];
  web.navigationDelegate = del;
  web.UIDelegate = del;
  web.allowsBackForwardNavigationGestures = NO;
  web.allowsMagnification = NO;
  @try { [web setValue:@NO forKey:@"drawsBackground"]; } @catch (NSException *e) {} // 처음 흰 화면 대신 창 바탕색
  if (@available(macOS 13.3, *)) { if (debugOn) web.inspectable = YES; }
  win.contentView = web;
  [win makeFirstResponder:web];
  [win makeKeyAndOrderFront:nil];
}

@implementation DCDelegate

- (void)applicationDidFinishLaunching:(NSNotification *)n {
  createWindow();
  [NSApp activateIgnoringOtherApps:YES];
  goReady();
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)a { return YES; }

- (BOOL)applicationShouldHandleReopen:(NSApplication *)a hasVisibleWindows:(BOOL)v {
  if (win.miniaturized) [win deminiaturize:nil];
  [win makeKeyAndOrderFront:nil];
  return YES;
}

- (void)applicationDidBecomeActive:(NSNotification *)n { goActive(); }

// 끄기 전에 한 번 저장(게임도 8초마다·가려질 때 저장) → 잠깐 기다렸다가 끔
- (void)finishQuit { [NSApp replyToApplicationShouldTerminate:YES]; }

- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)a {
  if (quitting || !web) return NSTerminateNow;
  quitting = YES;
  [web evaluateJavaScript:@"try{typeof saveNow==='function'&&saveNow()}catch(e){};1" completionHandler:nil];
  [self performSelector:@selector(finishQuit) withObject:nil afterDelay:1.2 inModes:@[ NSRunLoopCommonModes ]];
  return NSTerminateLater;
}

- (BOOL)windowShouldClose:(NSWindow *)w {
  [NSApp terminate:nil];
  return NO;
}

- (void)windowWillEnterFullScreen:(NSNotification *)n { goFull(1); }
- (void)windowDidEnterFullScreen:(NSNotification *)n { goFull(1); }
- (void)windowWillExitFullScreen:(NSNotification *)n { goFull(0); }
- (void)windowDidExitFullScreen:(NSNotification *)n { goFull(0); }

// 게임 밖으로 나가는 주소(위쪽 틀)는 기본 브라우저로. 새 창도.
- (void)webView:(WKWebView *)w decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(WKNavigationActionPolicy))h {
  NSURL *u = a.request.URL;
  NSString *s = u.scheme.lowercaseString;
  BOOL top = a.targetFrame == nil || a.targetFrame.isMainFrame;
  if ([s isEqualToString:@"about"] || [s isEqualToString:@"data"] || [s isEqualToString:@"blob"]) { h(WKNavigationActionPolicyAllow); return; }
  if (a.targetFrame == nil || (top && !localHost(u))) {
    openOutside(u);
    h(WKNavigationActionPolicyCancel);
    return;
  }
  h(WKNavigationActionPolicyAllow);
}

- (WKWebView *)webView:(WKWebView *)w createWebViewWithConfiguration:(WKWebViewConfiguration *)c forNavigationAction:(WKNavigationAction *)a windowFeatures:(WKWindowFeatures *)f {
  openOutside(a.request.URL);
  return nil;
}

- (void)webView:(WKWebView *)w didFinishNavigation:(WKNavigation *)n {
  goNav((char *)(w.URL.absoluteString ?: @"").UTF8String, 1);
}

- (void)navFailed:(WKWebView *)w error:(NSError *)e {
  if ([e.domain isEqualToString:NSURLErrorDomain] && e.code == NSURLErrorCancelled) return; // 우리가 막은 것
  NSString *u = e.userInfo[NSURLErrorFailingURLStringErrorKey] ?: (w.URL.absoluteString ?: @"");
  goNav((char *)u.UTF8String, 0);
}
- (void)webView:(WKWebView *)w didFailProvisionalNavigation:(WKNavigation *)n withError:(NSError *)e { [self navFailed:w error:e]; }
- (void)webView:(WKWebView *)w didFailNavigation:(WKNavigation *)n withError:(NSError *)e { [self navFailed:w error:e]; }

// 웹 페이지 프로세스가 죽으면(메모리 부족 등) 게임을 다시 연다
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)w { goGone(); }

- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)m {
  if (!m.frameInfo.isMainFrame || ![m.body isKindOfClass:[NSString class]]) return;
  NSString *page = m.webView.URL.absoluteString ?: @"";
  goMessage((char *)((NSString *)m.body).UTF8String, (char *)page.UTF8String);
}

@end

// ---------------------------------------------------------------- Go가 부르는 것

static NSString *str(const char *s) { return [[NSString alloc] initWithUTF8String:s ? s : ""]; } // +1: 쓴 블록이 놓음

void dcRun(const char *inject, const char *testInject, int debug) {
  @autoreleasepool {
    injectSrc = str(inject);
    testSrc = str(testInject);
    debugOn = debug != 0;
    // 메뉴에 저절로 붙는 「전체 화면」 항목 대신 「보기」 메뉴의 것 하나만
    [[NSUserDefaults standardUserDefaults] setBool:NO forKey:@"NSFullScreenMenuItemEverywhere"];
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
    del = [[DCDelegate alloc] init];
    NSApp.delegate = del;
    buildMenu();
  }
  [NSApp run];
}

void dcWake(void) {
  dispatch_async(MAINQ, ^{ goRunQueued(); });
}

void dcLoadURL(const char *url) {
  NSString *s = str(url);
  dispatch_async(MAINQ, ^{
    NSURL *u = [NSURL URLWithString:s];
    if (u && web) [web loadRequest:[NSURLRequest requestWithURL:u]];
    [s release];
  });
}

void dcLoadHTML(const char *html) {
  NSString *s = str(html);
  dispatch_async(MAINQ, ^{
    if (web) [web loadHTMLString:s baseURL:nil];
    [s release];
  });
}

void dcEval(const char *js) {
  NSString *s = str(js);
  dispatch_async(MAINQ, ^{
    if (web) [web evaluateJavaScript:s completionHandler:nil];
    [s release];
  });
}

void dcEvalResult(const char *js, int ident) {
  NSString *s = str(js);
  dispatch_async(MAINQ, ^{
    if (!web) { goEvalDone(ident, (char *)"ERR no webview"); [s release]; return; }
    [web evaluateJavaScript:s completionHandler:^(id r, NSError *e) {
      NSString *out;
      if (e) out = [@"ERR " stringByAppendingString:e.localizedDescription ?: @"?"];
      else if ([r isKindOfClass:[NSString class]]) out = r;
      else out = r ? [r description] : @"";
      goEvalDone(ident, (char *)out.UTF8String);
    }];
    [s release];
  });
}

void dcSnapshot(const char *path, int ident) {
  NSString *p = str(path);
  dispatch_async(MAINQ, ^{
    if (!web) { goSnapDone(ident, 0); [p release]; return; }
    WKSnapshotConfiguration *c = [[[WKSnapshotConfiguration alloc] init] autorelease];
    [web takeSnapshotWithConfiguration:c completionHandler:^(NSImage *img, NSError *e) {
      BOOL ok = NO;
      CGImageRef cg = img ? [img CGImageForProposedRect:NULL context:nil hints:nil] : NULL;
      if (cg) {
        NSBitmapImageRep *rep = [[[NSBitmapImageRep alloc] initWithCGImage:cg] autorelease];
        NSData *d = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
        ok = [d writeToFile:p atomically:YES];
      }
      goSnapDone(ident, ok ? 1 : 0);
      [p release];
    }];
  });
}

int dcOpenURL(const char *url) {
  if (!url || strncmp(url, "http", 4) != 0) return 0;
  NSString *s = str(url);
  dispatch_async(MAINQ, ^{
    NSURL *u = [NSURL URLWithString:s];
    if (u) [[NSWorkspace sharedWorkspace] openURL:u];
    [s release];
  });
  return 1;
}

void dcToggleFull(void) {
  dispatch_async(MAINQ, ^{ [win toggleFullScreen:nil]; });
}

void dcFront(void) {
  dispatch_async(MAINQ, ^{
    if (win.miniaturized) [win deminiaturize:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [win makeKeyAndOrderFront:nil];
  });
}
