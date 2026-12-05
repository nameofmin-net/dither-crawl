// 윈도우 앱이 모든 문서 맨 앞에 넣는 스크립트 (AddScriptToExecuteOnDocumentCreated). 게임 페이지에서만 한다.
// - window.DCApp: cloud.js가 구글 로그인을 앱에 맡김(DCApp.signIn → 앱이 브라우저로 로그인 → DCAppAuth). pc: true면 game.js가 전체화면 버튼을 그대로 둠
// - F11·Alt+Enter: 전체화면 켜기/끄기 (requestFullscreen → 앱이 창을 화면 가득으로)
// - window.open: 게임 밖 주소는 기본 브라우저로
(function () {
  if (location.href.indexOf('https://nameofmin-net.github.io/dither-crawl/') !== 0) return;
  var post = function (o) { try { window.chrome.webview.postMessage(JSON.stringify(o)); } catch (e) { /* 앱 밖 */ } };
  var info = '__INFO__';
  window.DCApp = Object.freeze({
    pc: true,
    os: 'windows',
    signIn: function () { post({ t: 'signin' }); },
    info: function () { return info; }
  });
  addEventListener('keydown', function (e) {
    if (e.key !== 'F11' && !(e.key === 'Enter' && e.altKey)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    var d = document, p = null;
    try { p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (x) { /* ignore */ }
    if (p && p.catch) p.catch(function () {});
  }, true);
  window.open = function (u) { try { post({ t: 'open', u: String(new URL(u, location.href)) }); } catch (x) { /* ignore */ } return null; };
})();
