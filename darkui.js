// 어두운 판타지 UI 톤(12/19, 사용자: "이거 참고해서 UI 다듬어보자. 하나씩만 만들어봐 지금 톤좀 잡게").
// 검은 바탕 + 1~2px 식은 청동 줄 + 가운데만 밝게 빛나는 선 + 도트 덩굴 장식, 글은 탕바(바탕 픽셀).
// 첫 번째: 화면 위 알림 띠 #toast(game.js toast()). 띠 양끝은 바탕으로 사라지고, 위아래 줄이 가운데에서 양옆으로 그어진 뒤 글이 떠오름.
// 장식은 켤 때 픽셀로 구워 CSS 변수(--dkorn 위·--dkornb 아래), CSS는 #darkuicss. game.js는 안 건드림(#toast 내용이 바뀌면 MutationObserver로 연출만 다시).
(() => {
  const PAL = { k: '#342a23', m: '#7a6854', l: '#c8b28e', w: '#f0e2c4' };
  // 띠 가운데 장식: 위로 솟은 계단 돔(체크 무늬 레이스), 6번째 줄이 띠의 줄(가운데가 밝음), 아래로 짧은 술. 아래쪽 줄은 이걸 뒤집어 씀
  const rows = [
    '...................klk...................',
    '...............klklklklklk...............',
    '...........kklklklklllklklklkk...........',
    '.......klklklklklkllwllklklklklklk.......',
    '...kklklklklklklklklllklklklklklklklkk...',
    'mmmmmmmmmmmmmmllllwwwwwllllmmmmmmmmmmmmmm',
    '.............kkmkmkmlmkmkmkk.............',
    '.................kmklkmk.................',
  ];
  const LINE_Y = 5;
  function bake() {
    const h = rows.length, w = rows[0].length, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } }));
    return c.toDataURL();
  }
  const W = rows[0].length * 2, H = rows.length * 2, LY = LINE_Y * 2;   // 화면에선 2배
  try { document.documentElement.style.setProperty('--dkorn', `url(${bake()})`); } catch (e) {}

  // 창 테두리 9조각(가는 청동 줄 + 모서리 매듭·줄 위 구슬). 왼쪽 위 12×12를 그려 나머지 셋은 뒤집어 씀, 가운데 12칸은 줄만(화면에선 2배)
  const CORNER = [
    'kkkkkk......',
    'kllllk.kkk..',
    'klwwmkkklkkk',
    'klwmmmmmwmmm',
    'klmmmkkkmkkk',
    'kkkmkk..k...',
    '..kmk.......',
    '.kkmk.......',
    '.klwmk......',
    '.kkmk.......',
    '..kmk.......',
    '..kmk.......',
  ];
  const EDGE = ['.', '.', 'k', 'm', 'k', '.', '.', '.', '.', '.', '.', '.'];   // 위 가장자리 한 열(위→아래)
  function bakeFrame() {
    const N = 12, S = N * 3, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const put = (x, y, ch) => { if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); } };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const ch = CORNER[y][x];
      put(x, y, ch); put(S - 1 - x, y, ch); put(x, S - 1 - y, ch); put(S - 1 - x, S - 1 - y, ch);
    }
    for (let i = N; i < S - N; i++) for (let d = 0; d < N; d++) { const ch = EDGE[d]; put(i, d, ch); put(i, S - 1 - d, ch); put(d, i, ch); put(S - 1 - d, i, ch); }
    return c.toDataURL();
  }
  try { document.documentElement.style.setProperty('--dkframe', `url(${bakeFrame()})`); } catch (e) {}

  const CSS = `
/* 알림 띠: 띠 바탕은 계단 가로 그러데이션(양끝이 바탕으로 사라짐) + 가운데 아주 옅은 빛 */
:root body #toast { min-width: min(560px, calc(100vw - 40px)); box-sizing: border-box; padding: 17px 96px 15px !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
  background:
    linear-gradient(90deg, rgba(84,70,58,0) 22%, rgba(84,70,58,.22) 50%, rgba(84,70,58,0) 78%),
    linear-gradient(90deg, rgba(14,12,13,0) 0, rgba(14,12,13,.35) 6%, rgba(14,12,13,.65) 12%, rgba(14,12,13,.86) 18%, rgba(14,12,13,.92) 24% 76%, rgba(14,12,13,.86) 82%, rgba(14,12,13,.65) 88%, rgba(14,12,13,.35) 94%, rgba(14,12,13,0) 100%) !important;
  color: #e9d8b8 !important; text-shadow: 0 2px 0 #0b0908 !important; letter-spacing: .04em; font-weight: 400 !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 21px; }
/* 위아래 줄: 양끝에서 사라지고 가운데로 갈수록 밝아지는 2px 선 + 가운데 장식(아래는 뒤집어서) */
:root body #toast::before, :root body #toast::after { content: ''; position: absolute; left: 0; right: 0; top: -${LY}px; height: ${H}px; pointer-events: none; image-rendering: pixelated;
  background: var(--dkorn) center top / ${W}px ${H}px no-repeat,
    linear-gradient(90deg, rgba(0,0,0,0) 0, #342a23 10%, #5e4f40 24%, #7a6854 36%, #a8916f 44%, #c8b28e 48% 52%, #a8916f 56%, #7a6854 64%, #5e4f40 76%, #342a23 90%, rgba(0,0,0,0) 100%) 0 ${LY}px / 100% 2px no-repeat; }
:root body #toast::after { top: auto; bottom: -${LY}px; transform: scaleY(-1); }
:root body #toast.dk::before, :root body #toast.dk::after { animation: dkline .32s steps(8) both; }
:root body #toast.dk { animation: dkin .3s steps(4) both; }
:root body #toast.dk::after { animation-name: dklineb; }
@keyframes dkline { from { clip-path: inset(0 50% 0 50%); } to { clip-path: inset(0 0 0 0); } }
@keyframes dklineb { from { clip-path: inset(0 50% 0 50%); } to { clip-path: inset(0 0 0 0); } }
@keyframes dkin { from { opacity: 0; } to { opacity: 1; } }
/* 안쪽 글: 첫 강조(색이 박힌 span)는 따뜻한 금빛 하나로, 작은 줄은 식은 회갈색 */
:root body #toast span[style*="color"] { color: #ecd3a0 !important; }
/* 제목이 따로 있는 알림(도전 과제 등): 제목을 크게 한 줄로 — 참고 그림 「MAP FOUND」 */
:root body #toast:has(small) > :is(b, strong, span[style*="color"]):first-child { display: block; margin-bottom: 2px; letter-spacing: .06em; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 36px; text-shadow: 0 2px 0 #0b0908, 0 0 12px rgba(236,211,160,.18); }
:root body #toast small { display: block; margin-top: 5px; color: #9d8b74 !important; text-shadow: 0 1px 0 #0b0908; letter-spacing: .02em; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 15px; }
html.touch body #toast { min-width: 0; padding: 13px 44px 11px !important; border-image: none !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; }

/* ===== 둘째: 아이템 툴팁 #tip·비교 카드 #tipc (ui.css 4절 위에 덮어씀) =====
   검은 판·가는 청동 9조각 테두리(--dkframe, 모서리 매듭)·제목은 등급 색 이름 + 띠 줄·구분선은 사라지는 줄 + 작은 마름모. 기능 색(오름·내림·원소·옵션 단계)은 그대로 */
:root body #tip, :root body #tipc { background: linear-gradient(180deg, rgba(22,19,21,.97), rgba(15,13,15,.97)) !important; border: 0 !important;
  box-shadow: 0 0 0 1px #050405, 0 6px 14px rgba(0,0,0,.55) !important; color: #cdbfa8; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
:root body #tip *, :root body #tipc * { font-family: Tangba12, Galmuri11, sans-serif !important; }
:root body #tip::before, :root body #tipc::before { inset: -7px !important; background: none !important; border: 24px solid transparent; border-image: var(--dkframe) 12 / 24px stretch; image-rendering: pixelated; }
:root body #tip .orn, :root body #tipc .orn { display: none !important; }
/* 제목: 바탕은 등급 색이 가운데만 아주 옅게 비치는 검은 띠, 아래 줄 가운데에 레이스 장식 */
:root body #tip .th, :root body #tipc .th { border: 0 !important; box-shadow: none !important; padding: 10px 26px 12px !important; margin-bottom: 8px !important;
  background: radial-gradient(ellipse 60% 120% at 50% 100%, color-mix(in srgb, var(--rc) 16%, transparent), transparent 70%), linear-gradient(180deg, rgba(0,0,0,.25), rgba(0,0,0,0)) !important; }
:root body #tip .th::after, :root body #tipc .th::after { inset: auto 0 -${LY}px 0 !important; height: ${H}px; border: 0 !important; image-rendering: pixelated;
  background: var(--dkorn) center top / ${W}px ${H}px no-repeat,
    linear-gradient(90deg, rgba(0,0,0,0) 0, #342a23 12%, #7a6854 34%, #c8b28e 50%, #7a6854 66%, #342a23 88%, rgba(0,0,0,0) 100%) 0 ${LY}px / 100% 2px no-repeat; }
:root body #tip .th .name, :root body #tipc .th .name { font-weight: 700; letter-spacing: .03em; text-shadow: 0 2px 0 #050405 !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif !important; line-height: 19px; }
:root body #tip .th .sub, :root body #tipc .th .sub { margin-top: 3px !important; color: #8f8070 !important; text-shadow: none !important; }
/* 아이콘 칸: 검은 우물 + 등급 색 테는 1px로 가늘게 */
:root body #tip .ti, :root body #tipc .ti { border-width: 1px !important; background: radial-gradient(circle at 50% 45%, #2a2420, #0c0a0b 70%) !important; box-shadow: 0 0 0 1px #050405, inset 0 0 0 1px rgba(0,0,0,.6) !important; }
:root body #tip .bigv b, :root body #tipc .bigv b { color: #efe2c6 !important; font-size: 24px; font-family: Tangba12, Galmuri11, sans-serif !important; }
:root body #tip .bigv span, :root body #tipc .bigv span, :root body #tip .r > span, :root body #tipc .r > span, :root body #tip .lv, :root body #tipc .lv { color: #8f8070 !important; }
:root body #tip .r > b, :root body #tipc .r > b, :root body #tip .lv b, :root body #tipc .lv b { color: #e9dcc3; }
/* 구분선: 양끝이 사라지는 1px 청동 줄 + 가운데 작은 마름모(등급 색 대신 청동) */
:root body #tip .sep, :root body #tipc .sep, :root body #tip hr, :root body #tipc hr {
  background: linear-gradient(90deg, rgba(0,0,0,0), #4a3e34 20%, #8a7660 50%, #4a3e34 80%, rgba(0,0,0,0)) center / 100% 1px no-repeat !important; }
:root body #tip .sep::after, :root body #tipc .sep::after, :root body #tip hr::after, :root body #tipc hr::after { width: 7px; height: 7px; top: 2px; margin-left: -4px; background: #c8b28e; box-shadow: none; outline: 1px solid #050405; }
:root body #tip .desc, :root body #tipc .desc { color: #a8977e !important; }
:root body #tip .cmph, :root body #tipc .cmph { color: #8f8070 !important; }
/* 아래 조작 줄: 더 어두운 판 + 위 줄 */
:root body #tip .foot, :root body #tipc .foot { background: rgba(0,0,0,.4) !important; border-top: 1px solid #342a23 !important; color: #9d8b74 !important; }
:root body #tip kbd, :root body #tipc kbd { border: 1px solid #5e4f42 !important; border-bottom-width: 2px !important; background: #1c1817 !important; color: #e0cfae !important; }
:root body #tipc .tag { border: 1px solid #5e4f42 !important; background: #141215; color: #c8b28e !important; letter-spacing: .04em; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif !important; line-height: 16px; }
:root body #tip .opt .rg, :root body #tipc .opt .rg, :root body #tip .opt .tr, :root body #tipc .opt .tr { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif !important; }
/* 폰 툴팁 아래 버튼(장착·잠그기·버리기): 검은 판 + 청동 테, 주 버튼(.go)만 위가 밝은 청동 */
html.touch :root body #tip .tact, html.touch body #tip .tact { background: rgba(0,0,0,.4) !important; border-top: 1px solid #342a23 !important; }
html.touch body #tip .tact button { background: linear-gradient(#24201f, #171415) !important; border: 1px solid #5e4f42 !important; box-shadow: inset 0 1px 0 rgba(200,178,142,.12), 0 0 0 1px #050405 !important; color: #d8c8aa !important; }
html.touch body #tip .tact .go { background: linear-gradient(#4a3e34, #2c2520) !important; border-color: #a8916f !important; color: #f0e2c4 !important; }
html.touch body #tip .tact .lk.on { color: #f0cf8e !important; border-color: #c8b28e !important; }

/* ===== 셋째: 창·버튼 전체 (12/19 사용자: "기본 버튼이나 인벤토리 등들도 다 전체적으로 손봐줘") =====
   공통 색을 어두운 톤으로 다시 잡고(index.html :root 변수), 마을(상점·대장간·창고·의뢰·수련장·균열 입구·스킬·이정표)·메뉴·도전 과제 창을
   검은 판 + 청동 9조각 테(--dkframe, border-image-outset으로 바깥에) + 제목 아래 사라지는 줄 + 검은 버튼으로. 가방·능력치 책은 book.js가 같은 톤으로 */
:root { --gilt: #a8916f; --gilt-d: #5e4f42; --leather: #141215; --leather2: #1d1a1b; --line: #4a3e34; --text: #d8c8aa; --muted: #7a6c5e; --dark: #141215; }
:root body :is(#town, #menu, #achdlg) .box { background: linear-gradient(180deg, #1c191b 0, #151315 40%, #100e10 100%) !important; color: #d8c8aa !important; outline: 0 !important;
  border: 2px solid transparent !important; border-image: var(--dkframe) 12 / 24px / 7px stretch !important; image-rendering: pixelated;
  box-shadow: inset 0 0 0 1px rgba(0,0,0,.5), inset 0 0 40px rgba(0,0,0,.45), 0 0 0 9px rgba(0,0,0,.18), 0 22px 40px rgba(0,0,0,.6) !important; }
:root body :is(#town, #menu, #achdlg) .box::before, :root body :is(#town, #menu, #achdlg) .box::after { display: none !important; }
/* 제목: 크림색 글 + 아래로 사라지는 청동 줄(왼쪽이 밝음) */
:root body :is(#town, #menu, #achdlg) .box h3 { color: #efe0c2 !important; text-shadow: 0 2px 0 #050405 !important; border: 0 !important; letter-spacing: .03em;
  background: linear-gradient(90deg, #a8916f 0, #7a6854 30%, rgba(74,62,52,.6) 70%, rgba(0,0,0,0) 100%) left bottom / 100% 1px no-repeat !important; padding: 2px 20px 6px 0 !important; }
:root body :is(#town, #menu, #achdlg) .thead { background: linear-gradient(90deg, rgba(0,0,0,0), #4a3e34 12%, #a8916f 50%, #4a3e34 88%, rgba(0,0,0,0)) bottom / 100% 1px no-repeat !important; }
:root body :is(#town, #menu, #achdlg) .thead b { color: #efe0c2 !important; text-shadow: 0 2px 0 #050405 !important; }
:root body :is(#town, #menu, #achdlg) .thead span, :root body :is(#town, #menu, #achdlg) .hint, :root body :is(#town, #menu, #achdlg) .cnt { color: #8f8070 !important; }
/* 칸(가방·창고·진열대·장비): 검은 우물, 올리면 청동 테 */
:root body :is(#town, #menu, #achdlg) :is(.slot, .cell, .bcell) { background: radial-gradient(circle at 50% 40%, #221e1f 0, #191617 55%, #0f0d0e 100%) !important; }
:root body :is(#town, #menu, #achdlg) :is(.slot, .cell) { border-color: #3a2f27 !important; box-shadow: inset 0 2px 0 rgba(0,0,0,.45), 0 1px 0 rgba(200,178,142,.08) !important; }
:root body :is(#town, #menu, #achdlg) :is(.slot, .cell):hover { border-color: #a8916f !important; box-shadow: inset 0 2px 0 rgba(0,0,0,.45), 0 0 0 3px rgba(200,178,142,.12) !important; }
:root body :is(#town, #menu, #achdlg) .tcard { border-color: #4a3e34 !important; background: rgba(0,0,0,.28) !important; box-shadow: inset 0 0 0 1px #050405 !important; }
/* 버튼: 검은 판 + 청동 테 + 위 밝은 줄 + 아래 턱, 올리면 테가 밝아지고 빛 테, 누르면 내려앉음 */
:root body :is(#town, #menu, #achdlg) button:not(.xbtn):not(#menuclose):not(#achclose):not(.mtab):not(.skslot):not([class*="sk"]), :root body .btns button, :root body .thead button:not(.xbtn) {
  background: linear-gradient(180deg, #2c2725 0, #241f1e 45%, #1b1717 55%, #151213 100%) !important; color: #e3d3b4 !important;
  border: 1px solid #5e4f42 !important; border-radius: 0 !important; text-shadow: 0 1px 0 #050405;
  box-shadow: inset 0 1px 0 rgba(200,178,142,.20), inset 0 -2px 0 rgba(0,0,0,.35), 0 0 0 1px #050405, 0 3px 0 #050405 !important; transition: none; }
:root body :is(#town, #menu, #achdlg) button:not(.xbtn):not(#menuclose):not(#achclose):not(.mtab):not(.skslot):not([class*="sk"]):hover:not(:disabled), :root body .btns button:hover:not(:disabled), :root body .thead button:not(.xbtn):hover:not(:disabled) {
  border-color: #c8b28e !important; color: #fff2d8 !important; background: linear-gradient(180deg, #3a3330 0, #2e2826 45%, #221d1d 55%, #1a1617 100%) !important;
  box-shadow: inset 0 1px 0 rgba(239,224,194,.30), inset 0 -2px 0 rgba(0,0,0,.35), 0 0 0 1px #050405, 0 3px 0 #050405, 0 0 0 4px rgba(200,178,142,.10) !important; }
:root body :is(#town, #menu, #achdlg) button:not(.xbtn):not(#menuclose):not(#achclose):not(.mtab):not(.skslot):not([class*="sk"]):active:not(:disabled), :root body .btns button:active:not(:disabled), :root body .thead button:not(.xbtn):active:not(:disabled) {
  transform: translateY(2px); box-shadow: inset 0 2px 0 rgba(0,0,0,.45), 0 0 0 1px #050405, 0 1px 0 #050405 !important; }
:root body :is(#town, #menu, #achdlg) button:disabled, :root body .btns button:disabled { filter: grayscale(.7) brightness(.8); }
/* ✕ 닫기: 검은 판 + 청동 테 */
:root body .xbtn, :root body #town button.xbtn, html:not(.touch) body #menuclose, html:not(.touch) body #achclose { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Cpath fill='%23c8b28e' d='M0 0h2v1h-2zM6 0h2v1h-2zM1 1h2v1h-2zM5 1h2v1h-2zM2 2h4v1h-4zM3 3h2v1h-2zM3 4h2v1h-2zM2 5h4v1h-4zM1 6h2v1h-2zM5 6h2v1h-2zM0 7h2v1h-2zM6 7h2v1h-2z'/%3E%3C/svg%3E") center / 16px 16px no-repeat, linear-gradient(#262120, #141112) !important; border: 1px solid #5e4f42 !important;
  box-shadow: inset 0 1px 0 rgba(200,178,142,.18), 0 0 0 1px #050405 !important; }
:root body .xbtn:hover, :root body #town button.xbtn:hover, html:not(.touch) body #menuclose:hover, html:not(.touch) body #achclose:hover { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Cpath fill='%23f0e2c4' d='M0 0h2v1h-2zM6 0h2v1h-2zM1 1h2v1h-2zM5 1h2v1h-2zM2 2h4v1h-4zM3 3h2v1h-2zM3 4h2v1h-2zM2 5h4v1h-4zM1 6h2v1h-2zM5 6h2v1h-2zM0 7h2v1h-2zM6 7h2v1h-2z'/%3E%3C/svg%3E") center / 16px 16px no-repeat, linear-gradient(#3a3230, #1e1a1a) !important; border-color: #c8b28e !important; }
/* 폰 「✕ 닫기」(game.js #touchclose): 검은 판 + 청동 테(책이 열려 있으면 book.js 붉은 판이 이김) */
html.touch body #touchclose { border: 1px solid #7a6854; color: #eadcc0; background: linear-gradient(#2a2422, #141112); box-shadow: inset 0 1px 0 rgba(200,178,142,.2), 0 0 0 1px #000, 0 3px 0 rgba(0,0,0,.6); text-shadow: 0 1px 0 #000; }
html.touch body #touchclose:active { background: linear-gradient(#3a3230, #1e1a1a); border-color: #c8b28e; }
/* 글 넣는 칸(균열 입구 「코드」 등): 검은 홈 */
:root body :is(#town, #menu, #achdlg) :is(input[type="text"], input:not([type]), input[type="number"], select) { background: #0c0a0b !important; color: #eadcc0 !important; border: 1px solid #5e4f42 !important; box-shadow: inset 0 2px 0 rgba(0,0,0,.6) !important; outline: none; }
:root body :is(#town, #menu, #achdlg) :is(input[type="text"], input:not([type]), input[type="number"], select):focus { border-color: #c8b28e !important; }
/* 막대(스크롤) */
:root body :is(#town, #menu, #achdlg) :is(.box, .box *) { scrollbar-width: thin; scrollbar-color: #5e4f42 transparent; }
`;
  const st = document.createElement('style'); st.id = 'darkuicss'; st.textContent = CSS; document.head.appendChild(st);
  // 내용이 바뀔 때마다 줄 긋기·글 떠오르기를 다시
  const t = document.getElementById('toast');
  if (t) {
    if (getComputedStyle(t).position === 'static') t.style.position = 'fixed';
    new MutationObserver(() => { t.classList.remove('dk'); void t.offsetWidth; t.classList.add('dk'); }).observe(t, { childList: true, characterData: true, subtree: true });
  }
  // 창 안 글꼴을 탕바로: 탕바N은 N px 전용이라 CSS로는 크기마다 못 고름 → 창 내용이 바뀌면(다음 프레임에 한 번) 글자가 있는 요소마다
  // 계산된 크기·글꼴을 보고 갈무리11(12·24·36px) → Tangba12, 갈무리14(15·30px) → Tangba15. 10px(갈무리9)·다른 글꼴은 그대로
  const FONT = { 12: 'Tangba12', 24: 'Tangba12', 36: 'Tangba12', 15: 'Tangba15', 30: 'Tangba15' };
  function refont(root) {
    for (const el of root.querySelectorAll('*')) {
      if (el.dataset.dkf) continue;
      let txt = false; for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) { txt = true; break; }
      if (!txt && !/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) continue;
      const cs = getComputedStyle(el), fam = cs.fontFamily;
      if (!/Galmuri1[14]/.test(fam.split(',')[0])) continue;
      const f = FONT[Math.round(parseFloat(cs.fontSize))]; if (!f) continue;
      el.style.setProperty('font-family', `${f}, ${fam}`); el.dataset.dkf = 1;
    }
  }
  const WINS = ['town', 'menu', 'achdlg'];
  for (const id of WINS) {
    const w = document.getElementById(id); if (!w) continue;
    let q = 0; const run = () => { q = 0; if (w.offsetParent !== null || getComputedStyle(w).display !== 'none') refont(w); };
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(run); }).observe(w, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  // ===== 넷째(12/19): 아래 HUD — 사용자가 준 참고 그림(구슬 둘 사이 스킬 칸, 양 끝 가고일 석상, 검은 쇠 띠). PC만(폰은 막대 HUD 그대로) =====
  // 가고일 석상(왼쪽 것, 오른쪽을 봄) W×H 픽셀 → canvas. 도형 sdf를 뒤→앞으로 칠하고 기울기로 빛(왼쪽 위)·구슬 쪽 테 빛, 바깥은 검은 줄, 앞 조각이 뒤를 덮는 경계는 한 단 어둡게
  function gargoyle(S = 1.3, OX = 4) {
    const W = Math.round(50 * S), H = Math.round(58 * S);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), bay = (x, y) => B[(y & 3) * 4 + (x & 3)];
    const hs = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    // 원시 도형 sdf
    const circ = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
    const ell = (cx, cy, rx, ry, rot = 0) => (x, y) => { const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry; return (Math.hypot(u, v) - 1) * Math.min(rx, ry); };
    const cap = (ax, ay, bx, by, ra, rb = ra) => (x, y) => { const px = x - ax, py = y - ay, vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy))); return Math.hypot(px - vx * t, py - vy * t) - (ra + (rb - ra) * t); };
    const poly = P => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], vx = bx - ax, vy = by - ay, px = x - ax, py = y - ay, t = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy))); d = Math.min(d, Math.hypot(px - vx * t, py - vy * t)); if ((ay > y) !== (by > y) && x < ax + (y - ay) * vx / vy) s = -s; } return s * d; };
    const U = (...f) => (x, y) => Math.min(...f.map(g => g(x, y)));
    const SUB = (a, b) => (x, y) => Math.max(a(x, y), -b(x, y));
    // 뒤 → 앞 차례. k: 밝기 곱(뒤는 어둡게)
    const parts = [
      { k: .7, f: SUB(poly([[19, 23], [13, 9], [7, 0], [3, 1], [0, 12], [-1, 27], [3, 35], [12, 33]]), U(circ(-2.2, 19, 2.6), circ(-1.6, 28, 2.6), circ(3, 37, 3), circ(9, 36.5, 2.4))) },   // 날개(막)
      { k: 1.2, f: U(cap(17, 22, 7, 1, 1.5, .8), cap(7, 1, 1, 13, .7, .4), cap(7, 1, 0, 24, .7, .4), cap(8, 3, 5, 33, .7, .4), cap(10, 7, 11, 33, .6, .4)) },   // 날개 뼈
      { k: .8, f: U(cap(9, 44, 4, 50, 2.2, 1.3), cap(4, 50, 1, 54, 1.3, .6)) },   // 꼬리
      { k: 1, f: ell(15, 40, 9, 7.5, -.2) },   // 엉덩이·허벅지
      { k: 1, f: ell(20, 28, 7.5, 11, .35) },   // 몸통(앞으로 숙임)
      { k: 1.02, f: ell(26, 22, 5.5, 4.5, .4) },   // 어깨
      { k: 1.05, f: U(circ(30, 15, 5.2), ell(35.5, 17.5, 4.4, 3, .25)) },   // 머리·주둥이
      { k: 1.15, f: ell(32.5, 12, 3.4, 1.5, .15) },   // 눈썹 뼈
      { k: 1.1, f: U(cap(28, 11, 24.5, 6, 1.9, 1.2), cap(24.5, 6, 20.5, 4, 1.2, .5), cap(31.5, 10, 30.5, 5, 1.5, 1), cap(30.5, 5, 28, 1.5, 1, .4)) },   // 뿔(뒤로 굽음)
      { k: .95, f: ell(36, 21, 3.4, 1.6, .3) },   // 아래턱
      { k: 1, f: ell(19, 43, 5, 6, .2) },   // 정강이
      { k: 1.05, f: U(cap(27, 25, 32, 38, 2.6, 2.1), ell(33, 41, 3.6, 2.4)) },   // 앞팔·손(무릎 짚음)
      { k: 1, f: U(ell(24, 49.5, 6.5, 2.4), ell(34, 44.2, 3.6, 1.6)) },   // 발·발톱
      { k: .9, f: poly([[-9, 52], [60, 52], [60, 58], [-9, 58]]) },   // 받침돌
    ];
    const STONE = [[8, 7, 8], [24, 21, 21], [41, 36, 34], [62, 55, 50], [90, 80, 70], [126, 113, 96], [172, 156, 128]];
    const own = new Int16Array(W * H).fill(-1), col = new Array(W * H);
    for (let pi = 0; pi < parts.length; pi++) { const P = parts[pi];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const px = (x + .5) / S - OX, py = (y + .5) / S, d = P.f(px, py); if (d > 0) continue;
        const e = .7, gx = P.f(px + e, py) - P.f(px - e, py), gy = P.f(px, py + e) - P.f(px, py - e), z = Math.min(1.6, -d * .55) + .35;
        const n = Math.hypot(gx, gy, z), L = (-gx * .62 - gy * .72 + z * .55) / n;   // 빛: 왼쪽 위
        let v = (1.2 + L * 4.4) * P.k + (gx > .35 && -d < 1.3 ? 1.1 : 0) + (hs(x >> 1, y >> 1) - .5) * .9 + (bay(x, y) - .5) * .8;
        if (pi === parts.length - 1) { const yy = y - Math.ceil(52 * S); v = 2.4 + (yy === 0 ? 2 : yy === 1 ? .8 : 0) - (x < 2 || x > W - 3 ? 1 : 0) + (bay(x, y) - .5) * .8 + ((x % 14 === 0 && yy > 1) ? -1.2 : 0); }
        own[y * W + x] = pi; col[y * W + x] = Math.max(1, Math.min(6, Math.floor(v)));
      } }
    // 테두리: 바깥은 검은 줄, 앞 조각이 뒤 조각을 덮는 경계는 한 단 어둡게
    const out = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = own[i], at = (X, Y) => (X < 0 || Y < 0 || X >= W || Y >= H) ? -1 : own[Y * W + X];
      let c;
      if (o < 0) { if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(v => v >= 0)) c = STONE[0]; else continue; }
      else { let k = col[i]; const nb = [at(x + 1, y), at(x, y + 1), at(x - 1, y), at(x, y - 1)]; if (nb.some(v => v >= 0 && v < o && v !== parts.length - 1)) k = Math.max(1, k - 2);
        c = STONE[k]; }
      out.set([c[0], c[1], c[2], 255], i * 4);
    }
    // 눈: 불씨
    { const ex = Math.round((31.5 + OX) * S), ey = Math.round(13.2 * S); for (const [x, y, c] of [[ex - 1, ey, [255, 150, 60]], [ex, ey, [255, 220, 140]], [ex - 1, ey + 1, [200, 60, 20]], [ex, ey + 1, [255, 120, 40]]]) out.set([...c, 255], (y * W + x) * 4); }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.putImageData(new ImageData(out, W, H), 0, 0); return cv;
  }

  try {
    const gl = gargoyle(), gr = document.createElement('canvas'); gr.width = gl.width; gr.height = gl.height;
    const x = gr.getContext('2d'); x.translate(gl.width, 0); x.scale(-1, 1); x.drawImage(gl, 0, 0);
    document.documentElement.style.setProperty('--dkgargL', `url(${gl.toDataURL()})`); document.documentElement.style.setProperty('--dkgargR', `url(${gr.toDataURL()})`);
    for (const id of ['hudbase', 'hudgL', 'hudgR']) if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); }
  } catch (e) {}
  // 12/19 다섯째(사용자가 준 참고 그림: 레벨 문장 아래 전투력): 레벨 문장 --dkcrest — 위로 뿔이 솟은 방패, 청동 테(위·왼쪽이 밝음)·검은 안쪽, 수는 HTML 글자로 얹음.
  //   능력치 책 머리(book.js .hero .crest)와 아래 HUD #hudcrest가 같이 씀(24×28을 화면 2배)
  function crest() {
    const W = 24, H = 28, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
    const inside = (x, y) => { const dx = Math.abs(x + .5 - W / 2), yy = y + .5;
      if (dx > 11.6) return false;
      if (yy < 4.5 && !(dx > 8 && yy > (11.6 - dx) * 1.2 - .6)) return yy > 3 && dx < 2.2 && yy > 1.5 + dx;   // 위 가운데 작은 뿔·양 끝 뿔
      if (yy <= 18) return dx <= 10.6 + (yy < 8 ? (8 - yy) * .25 : 0);
      return dx <= 10.6 - (yy - 18) * 1.08; };
    const M = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) M.push(inside(x, y) ? 99 : 0);
    for (let k = 1; k <= 6; k++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (M[i] !== 99) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => { const X = x + ox, Y = y + oy; return X < 0 || Y < 0 || X >= W || Y >= H || M[Y * W + X] === k - 1 || (k === 1 && M[Y * W + X] === 0); });
      if (nb) M[i] = k; }
    const BR = [[58, 46, 34], [104, 84, 58], [150, 124, 84], [196, 168, 116], [232, 212, 162]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = M[i]; if (!k) continue; let col;
      const lit = (W - x) / W * .5 + (H - y) / H * .7;   // 위·왼쪽이 밝음
      if (k === 1) col = [8, 6, 6];
      else if (k <= 3) col = BR[Math.max(0, Math.min(4, Math.round(lit * 3.2 + (k === 2 ? .6 : -.4))))];
      else if (k === 4) col = [10, 8, 8];
      else { const r = Math.hypot(x + .5 - W / 2, y + .5 - H * .42) / 12; col = [30 - r * 12, 26 - r * 11, 24 - r * 10].map(Math.round); }
      d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }
  try {
    document.documentElement.style.setProperty('--dkcrest', `url(${crest().toDataURL()})`);
    if (!document.getElementById('hudcrest')) { const d = document.createElement('div'); d.id = 'hudcrest'; d.innerHTML = '<span class="cr"><small>LV</small><b></b></span><span class="cp" title="전투력"><i></i><b></b></span>'; document.body.appendChild(d); }
  } catch (e) {}
  let hudK = '';
  function hudCp(lv, cp, para, icon) {   // game.js hud()가 부름: 레벨·전투력이 바뀔 때만 글을 바꿈
    const el = document.getElementById('hudcrest'); if (!el) return;
    const k = lv + '|' + cp + '|' + para; if (k === hudK) return; hudK = k;
    el.querySelector('.cr b').textContent = lv; el.querySelector('.cr').title = `레벨 ${lv}${para ? ` · 전설 ${para}` : ''}`;
    el.querySelector('.cp b').textContent = Math.round(cp).toLocaleString('ko-KR');
    const i = el.querySelector('.cp i'); if (icon && !i.dataset.s) { i.dataset.s = 1; i.style.backgroundImage = `url(${icon})`; }
  }
  const HUD = `
/* 아래 HUD(darkui 넷째): 검은 쇠 판 + 식은 청동 줄, 스킬·물약 칸은 패인 홈 */
#hudbase, #hudgL, #hudgR { display: none; }
html:not(.touch) body #skillbar { background: linear-gradient(#24201f, #141112) !important; border: 2px solid #050404 !important;
  box-shadow: inset 0 0 0 1px #6e5c48, inset 0 0 0 3px #0c0a0a, inset 0 4px 0 2px rgba(200,178,142,.07), 0 0 0 1px rgba(200,178,142,.14), 0 6px 10px rgba(0,0,0,.55) !important; }
html:not(.touch) body #skillbar::before, html:not(.touch) body #skillbar::after { background: radial-gradient(circle at 35% 35%, #d8c8a4 0 20%, #a8916f 20% 45%, #5e4f42 45% 75%, #2a2422 75%); box-shadow: 0 0 0 2px #050404; }
html:not(.touch) body #skillbar .sk { background: radial-gradient(ellipse at 50% 30%, #1a1616 0 40%, #0e0c0c 70%) !important; border: 2px solid #2c2522 !important;
  box-shadow: inset 0 3px 0 rgba(0,0,0,.7), inset 0 0 0 1px #000, 0 1px 0 rgba(200,178,142,.16) !important; }
html:not(.touch) body #skillbar .sk:not(.off):hover { border-color: #a8916f !important; box-shadow: inset 0 3px 0 rgba(0,0,0,.7), 0 0 0 1px #000, 0 0 10px rgba(200,170,110,.35) !important; }
html:not(.touch) body #skillbar .sk b { color: #c8b28e; }
html:not(.touch) body #skillbar .sk:not(:has(img)) span { color: #5e5248; }
html:not(.touch) body .potslot { border: 2px solid #2c2522; background: radial-gradient(ellipse at 50% 30%, #1a1616 0 40%, #0e0c0c 70%);
  box-shadow: inset 0 3px 0 rgba(0,0,0,.7), 0 0 0 1px #000, 0 0 0 3px #3a322c, 0 0 0 4px #050404, 0 6px 10px rgba(0,0,0,.5); }
html:not(.touch) body .potslot:hover { border-color: #a8916f; }
html:not(.touch) body .potslot b { color: #c8b28e; }
html:not(.touch) body #xpbig { height: 8px; background: #0a0808; border: 1px solid #3a322c; box-shadow: 0 0 0 1px #000, inset 0 1px 0 #000; }
html:not(.touch) body #xpbig i { background: linear-gradient(#ffcf7a, #e08a2c 50%, #a84a14); box-shadow: 0 0 6px rgba(240,140,50,.45); }
html:not(.touch) body #xpbig::before { background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 1px), rgba(0,0,0,.85) calc(10% - 1px) 10%); }
html:not(.touch) body #xpbig::after { top: -2px; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; font-weight: normal; color: #eadcc0; }
html:not(.touch) body .orb b { color: #c8b28e; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; font-weight: normal; }
html:not(.touch) body #keybar > div { background: linear-gradient(#262120, #141112); border: 1px solid #5e4f42; box-shadow: 0 0 0 1px #050404, inset 0 1px 0 rgba(200,178,142,.14); }
html:not(.touch) body #keybar > div:hover { border-color: #c8b28e; }
html:not(.touch) body #keybar b { color: #e0c088; } html:not(.touch) body #keybar em { color: #c4b294; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
@media (min-width: 1010px) {   /* 구슬을 잇는 받침판(ui.css 7-2)도 검은 쇠 */
  html:not(.touch) body #skillbar::before { background: linear-gradient(#1f1b1a, #0d0b0b); border-color: #3a322c; box-shadow: inset 0 -1px 0 rgba(200,178,142,.1), 0 1px 0 #000, 0 5px 0 3px rgba(0,0,0,.28); }
}
/* 레벨 문장 + 전투력(PC): 경험치 막대 가운데에 문장이 걸치고, 전투력은 그 아래 */
#hudcrest { display: none; }
html:not(.touch) body #hudcrest { display: block; position: fixed; z-index: 41; left: 50%; bottom: 8px; width: 0; height: 0; pointer-events: none; }
html:not(.touch) body #hudcrest .cr { position: absolute; left: -24px; bottom: 18px; width: 48px; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 6px; box-sizing: border-box;
  background: var(--dkcrest) 0 0 / 100% 100% no-repeat; image-rendering: pixelated; filter: drop-shadow(0 2px 0 #000) drop-shadow(0 0 6px rgba(0,0,0,.6)); pointer-events: auto; }
html:not(.touch) body #hudcrest .cr small { color: #a8916f; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 11px; }
html:not(.touch) body #hudcrest .cr b { color: #f0e2c0; font-weight: normal; font-size: 24px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 22px; text-shadow: 0 2px 0 #000; }
html:not(.touch) body #hudcrest .cp { position: absolute; left: 0; bottom: 4px; transform: translateX(-50%); display: flex; align-items: center; gap: 4px; padding: 1px 10px 2px; white-space: nowrap; pointer-events: auto;
  background: linear-gradient(90deg, transparent, rgba(0,0,0,.75) 22%, rgba(0,0,0,.75) 78%, transparent); }
html:not(.touch) body #hudcrest .cp i { width: 12px; height: 12px; background: center / 12px 12px no-repeat; image-rendering: pixelated; }
html:not(.touch) body #hudcrest .cp b { color: #8fe0dc; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 18px; text-shadow: 0 1px 0 #000; font-variant-numeric: tabular-nums; }
html:not(.touch) body #xpbig::after { text-align: left; padding-left: 8px; }   /* 가운데는 문장이 덮어서 글은 왼쪽에 */
html:not(.touch) body:has(#panels > .open, #menu.open, #achdlg.open, #scene.open, #bossintro.open, #opening.open, #creator.open) #hudcrest, html:not(.touch) body.campwake #hudcrest { visibility: hidden; }
/* 넓은 화면: 양 끝 가고일 + 둘을 잇는 쇠 받침(스킬바 밑 청동 판 대신) */
@media (min-width: 1360px) {
  html:not(.touch) body #hudbase { display: block; position: fixed; z-index: 39; left: calc(50% - 548px); width: 1096px; bottom: 10px; height: 62px; pointer-events: none;
    background: radial-gradient(circle, #a8916f 0 1px, #3a322c 1.5px 2px, transparent 2.5px) 20px 9px / 44px 44px repeat-x, linear-gradient(#1f1b1a, #110f0f 60%, #0a0909);
    border-top: 1px solid #050404; box-shadow: inset 0 1px 0 #7a6854, inset 0 2px 0 #050404, inset 0 3px 0 rgba(200,178,142,.12), inset 0 -2px 0 #000, 0 -6px 14px rgba(0,0,0,.35);
    clip-path: polygon(0 14px, 14px 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%); }
  html:not(.touch) body #hudbase::before { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 12px; background: linear-gradient(#2a2422, #141112); box-shadow: inset 0 1px 0 #5e4f42; }
  html:not(.touch) body #hudgL, html:not(.touch) body #hudgR { display: block; position: fixed; z-index: 42; bottom: 10px; width: 130px; height: 150px; pointer-events: none; image-rendering: pixelated; background: var(--dkgargL) 0 0 / 100% 100% no-repeat; filter: drop-shadow(0 4px 6px rgba(0,0,0,.6)); }
  html:not(.touch) body #hudgL { left: calc(50% - 614px); }
  html:not(.touch) body #hudgR { left: calc(50% + 484px); background-image: var(--dkgargR); }
  html:not(.touch) body #skillbar::before { display: none; }
  html:not(.touch) body:has(#panels > .open, #menu.open, #achdlg.open, #scene.open, #bossintro.open, #opening.open, #creator.open) :is(#hudbase, #hudgL, #hudgR) { visibility: hidden; }
  html:not(.touch) body.campwake :is(#hudbase, #hudgL, #hudgR) { visibility: hidden; }
}
`;
  { const s2 = document.createElement('style'); s2.id = 'darkhudcss'; s2.textContent = HUD; document.head.appendChild(s2); }
  window.DarkUI = { PAL, refont, hudCp };
})();
