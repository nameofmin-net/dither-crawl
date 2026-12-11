// 맥 앱이 모든 문서 맨 앞에 넣는 스크립트 (WKUserScript, 문서 시작). 게임 페이지(앱이 내주는 localhost)에서만 한다.
// - window.DCApp: cloud.js가 구글 로그인을 앱에 맡김(DCApp.signIn → 앱이 브라우저로 로그인 → DCAppAuth). pc: true면 game.js가 전체화면 버튼을 그대로 둠
// - 전체화면: DCApp.toggleFull → 맥 창 전체화면(초록 단추·⌃⌘F와 같음), DCApp.isFull()·'dcfullchange' 이벤트 (menu.js)
// - window.open: 게임 밖 주소는 기본 브라우저로
(function () {
  if (!/^http:\/\/localhost:\d+\/dither-crawl\//.test(location.href)) return;
  var post = function (o) { try { window.webkit.messageHandlers.dc.postMessage(JSON.stringify(o)); } catch (e) { /* 앱 밖 */ } };
  var info = '__INFO__';
  var full = false;
  // 앱이 부름: 창이 전체화면이 되거나 풀릴 때
  window.__dcFull = function (v) {
    v = !!v;
    if (v === full) return;
    full = v;
    try { dispatchEvent(new Event('dcfullchange')); } catch (e) { /* ignore */ }
  };
  window.DCApp = Object.freeze({
    pc: true,
    os: 'mac',
    signIn: function () { post({ t: 'signin' }); },
    info: function () { return info; },
    toggleFull: function () { post({ t: 'full' }); },
    isFull: function () { return full; }
  });
  window.open = function (u) { try { post({ t: 'open', u: String(new URL(u, location.href)) }); } catch (x) { /* ignore */ } return null; };
  // 웹뷰 기본 오른쪽 클릭 메뉴(「다시 로드」 등) 끔 — 오른쪽 클릭은 게임이 씀
  addEventListener('contextmenu', function (e) { e.preventDefault(); });
})();
