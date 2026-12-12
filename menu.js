'use strict';
/* 메뉴 창 (12/5): Esc·M·☰(폰 ≡)으로 여는 게임 메뉴. 디아블로4·로스트아크·패스 오브 엑자일 설정 창처럼 왼쪽 분류(게임·화면·소리·게임 설정·조작),
   오른쪽은 줄마다 이름·설명 | 고르는 칸(누름 칸 seg·◀ ▶ 고르기 step·밀대 rng).
   화면: 화면 모드(창 모드·테두리 없는 창·전체화면)·해상도는 윈도우 앱(DCApp.setDisplay, 1.1부터)만 진짜로 바꿈 — 브라우저는 Fullscreen API 전체화면만,
   폰·안드로이드 앱은 되는 것만 보이고 나머지는 흐리게. 게임 해상도(장면 1픽셀 = 기기 픽셀 k개, 머리 스크립트 ppView)·최대 프레임·밝기·화면 흔들림·FPS 표시는 어디서나, 게임 중 바로.
   저장: localStorage dc_disp (DISP). 윈도우 앱의 창 모드·해상도는 앱이 window.json에 둠(켤 때 그 모드로).
   game.js보다 먼저 읽어 #menu 안을 새로 짬 → game.js가 읽을 때 붙이는 단축키 버튼(data-k·data-act)·음량 밀대(#volmus·#volsfx)·조이스틱(#menujoy)·
   클라우드 칸(#menucloud, cloud.js)이 이 자리에 붙는다. 게임 함수(toast·setMusic·setLootF…)는 누를 때만 부름 */
(() => {
const el = id => document.getElementById(id);
const MENU = el('menu');
if (!MENU) return;

/* ---------- 설정 값 ---------- */
const DISP_DEF = { scale: 'auto', cap: 0, bright: 100, shake: 100, fps: false };
const DISP = window.DISP = { ...DISP_DEF };
try { const d = JSON.parse(localStorage.getItem('dc_disp') || 'null'); if (d && typeof d === 'object') Object.assign(DISP, d); } catch (e) {}
const num = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
DISP.bright = num(DISP.bright, 70, 130, 100); DISP.shake = num(DISP.shake, 0, 100, 100);
if (![0, 30, 60, 120].includes(DISP.cap)) DISP.cap = 0;
if (DISP.scale !== 'auto' && !(DISP.scale >= 1 && DISP.scale <= 12)) DISP.scale = 'auto';
const saveDisp = () => { try { localStorage.setItem('dc_disp', JSON.stringify(DISP)); } catch (e) {} };

/* ---------- 어디서 도나: web(브라우저) · win(윈도우 앱 1.1+, 창 모드 API) · win1(예전 윈도우 앱) · mac(맥 앱, 창 전체화면 DCApp.toggleFull·isFull) · android ---------- */
const appKind = () => { const a = window.DCApp; if (!a) return 'web'; if (a.os === 'mac') return 'mac'; if (!a.pc) return 'android'; return typeof a.setDisplay === 'function' ? 'win' : 'win1'; };
const touchy = () => document.documentElement.classList.contains('touch');
const macFull = () => { try { return appKind() === 'mac' && !!DCApp.isFull(); } catch (e) { return false; } };
const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || macFull();
const fsCan = () => { if (appKind() === 'mac') return true; try { return typeof fsAvail === 'function' ? fsAvail() : false; } catch (e) { return false; } };

/* ---------- 도트 아이콘 (12x12, 2배) ---------- */
const ICONS = {
  game: ['..........##', '.........#o#', '........#o#.', '.......#o#..', '......#o#...', '.#...#o#....', '..#.#o#.....', '...##o#.....', '...+##......', '..+..##.....', '.+....#.....', '............'],
  disp: ['............', '.##########.', '.#oooooooo#.', '.#o-oooooo#.', '.#oo-ooooo#.', '.#oooooooo#.', '.#oooooooo#.', '.##########.', '.....##.....', '....####....', '..########..', '............'],
  snd: ['............', '.....#......', '....##...#..', '..###o#...#.', '..#oo##.#.#.', '..#oo##.#.#.', '..#oo##.#.#.', '..###o#...#.', '....##...#..', '.....#......', '............', '............'],
  set: ['............', '....#..#....', '..#.####.#..', '...######...', '..###..###..', '.###....###.', '.###....###.', '..###..###..', '...######...', '..#.####.#..', '....#..#....', '............'],
  keys: ['............', '............', '.##########.', '.#oooooooo#.', '.#o#o#o#oo#.', '.#oooooooo#.', '.#oo#o#o#o#.', '.#oooooooo#.', '.#oo####oo#.', '.##########.', '............', '............'],
};
const ICON_PAL = { '#': '#e8c870', 'o': '#3a5470', '-': '#9fc4e8', '+': '#8a6a40' };
const ICON_URL = {};
function iconURL(k) {
  if (ICON_URL[k]) return ICON_URL[k];
  const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d');
  ICONS[k].forEach((row, y) => [...row].forEach((ch, i) => { if (ICON_PAL[ch]) { x.fillStyle = ICON_PAL[ch]; x.fillRect(i, y, 1, 1); } }));
  return ICON_URL[k] = c.toDataURL();
}

/* ---------- 틀 ---------- */
const TABS = [['game', '게임'], ['disp', '화면'], ['snd', '소리'], ['set', '게임 설정'], ['keys', '조작']];
const row = (id, name, sub, ctl) => `<div class="srow" data-row="${id}"><div class="sl"><b>${name}</b><small>${sub}</small></div><div class="sc">${ctl}</div></div>`;
const seg = id => `<div class="seg" data-s="${id}"></div>`;
const step = id => `<div class="step" data-s="${id}"><button type="button" class="sa" data-d="-1" aria-label="앞">◀</button><span class="sv"></span><button type="button" class="sa" data-d="1" aria-label="뒤">▶</button></div>`;
const rng = (id, a, b, st, attr = '') => `<div class="rng"><input type="range" data-s="${id}" min="${a}" max="${b}" step="${st}" ${attr}><span class="rv"></span></div>`;
MENU.querySelector('.box').className = 'box mbox';
MENU.querySelector('.box').innerHTML = `
<nav class="mside">
  <div class="mhead"><b>메뉴</b><small id="mwho"></small></div>
  <div class="mtabs" role="tablist">${TABS.map(([k, n], i) => `<button type="button" role="tab" data-tab="${k}"${i ? '' : ' class="on"'}><img src="${iconURL(k)}" alt="">${n}</button>`).join('')}</div>
  <div class="mfoot"><button type="button" id="menuresume" class="mgo">계속하기 <kbd>Esc</kbd></button><button type="button" data-act="title">메인 메뉴로</button></div>
</nav>
<div class="mpane">
  <section class="mtab on" data-tab="game">
    <h3>게임 <small>메뉴가 열려 있는 동안 게임은 멈춰요</small></h3>
    <div class="mgrid">
      <button type="button" data-k="i">가방 <kbd>I</kbd></button><button type="button" data-k="p">능력치 <kbd>P</kbd></button><button type="button" data-k="u">숙련도·스킬 <kbd>U</kbd></button>
      <button type="button" data-act="ach">도전 과제 <kbd>Y</kbd></button><button type="button" data-k="1">물약 <kbd>1</kbd></button><button type="button" data-k="q">마나 물약 <kbd>Q</kbd></button>
      <button type="button" data-k="b">마을 귀환 <kbd>B</kbd></button><button type="button" data-k="f">줍기·열기·대화 <kbd>F</kbd></button>
    </div>
    <div id="menucloud"></div>
    <div class="hint">슬롯 바꾸기·새 캐릭터는 「메인 메뉴로」 나가서 타이틀에서 해요</div>
  </section>
  <section class="mtab" data-tab="disp">
    <h3>화면 <small id="dispnote"></small></h3>
    ${row('mode', '화면 모드', '<span id="modesub"></span>', seg('mode'))}
    ${row('res', '해상도', '<span id="ressub"></span>', step('res'))}
    <div class="sapply" id="dispapply"><span>바꾼 화면 설정을 아직 적용하지 않았어요</span><button type="button" class="mgo" data-s="apply">적용</button><button type="button" data-s="cancel">취소</button></div>
    ${row('scale', '게임 해상도', '도트 하나의 크기 · 작을수록 도트가 크고 화면이 가까워져요 (게임 중에도 바로)', step('scale'))}
    ${row('px', '픽셀 밀도 · 시험', '2배는 한 칸을 26픽셀로 두 배 촘촘히 그려요 · 더 무거워요 · 바꾸면 게임을 다시 읽어요(저장은 그대로)', seg('px'))}
    ${row('cap', '최대 프레임', '노트북 배터리·발열을 아끼려면 60이나 30', seg('cap'))}
    ${row('bright', '밝기', '게임 화면만 (창·글자는 그대로)', rng('bright', 70, 130, 5))}
    ${row('shake', '화면 흔들림', '타격·폭발 때 화면이 흔들리는 세기 · 어지러우면 줄이세요', rng('shake', 0, 100, 10))}
    ${row('fps', 'FPS 표시', '화면 위 가운데에 초당 프레임', seg('fps'))}
    <div class="sfoot"><button type="button" data-s="reset">화면 설정 기본값으로</button></div>
  </section>
  <section class="mtab" data-tab="snd">
    <h3>소리</h3>
    ${row('mus', '음악 크기', '배경 음악·환경음', rng('mus', 0, 100, 1, 'id="volmus"'))}
    ${row('sfx', '효과음 크기', '타격·스킬·알림 소리', rng('sfx', 0, 100, 1, 'id="volsfx"'))}
    ${row('music', '음악', '끄면 효과음만', seg('music'))}
    ${row('mute', '소리 전체', '끄면 모든 소리가 꺼져요 · 다른 창으로 가면 저절로 조용해져요', seg('mute'))}
  </section>
  <section class="mtab" data-tab="set">
    <h3>게임 설정</h3>
    ${row('pet', '펫', '데리고 다닐 펫 · 누를 때마다 다음 펫', '<button type="button" class="sbtn" id="petbtn" data-s="pet">펫</button>')}
    ${row('loot', '아이템 필터 <kbd>G</kbd>', '고른 등급 이하 장비는 떨어지는 자리에서 가루가 돼요 · 더 좋은 장비(▲)·세트는 그대로', seg('loot'))}
    ${row('labels', '몬스터 이름표', '정예·보스 이름은 늘 보여요', seg('labels'))}
    ${row('aim', '스킬 조준', '멀리 쏘거나 땅을 고르는 스킬: 누르면 땅에 사거리·범위가 보여요 · 클릭해서 쏘기(우클릭·Esc 취소) · 키를 떼면 쏘기 · 바로 쏘기(누르는 순간 커서 자리로)', seg('aim'))}
    <div id="menujoy"></div>
  </section>
  <section class="mtab" data-tab="keys">
    <h3>조작</h3>
    <table class="keys">
      <tr><td>WASD</td><td>이동</td></tr><tr><td>클릭 · J</td><td>공격 (꾹 눌렀다 떼면 모아 치기)</td></tr><tr><td>우클릭 · 2~9</td><td>스킬 (U 창에서 단축키 칸으로 끌어 놓기) · 멀리 쏘는 스킬은 땅에 범위가 보이면 클릭으로 쏘기, 우클릭·Esc 취소, 같은 키를 한 번 더 누르면 커서 자리로 (게임 설정 「스킬 조준」)</td></tr>
      <tr><td>Space · Shift · K</td><td>구르기</td></tr><tr><td>R · C · T · Z</td><td>궁극기 · 방패 스킬 · 유물 능력 · 무기 세트 교체</td></tr><tr><td>1 / Q</td><td>물약 / 마나 물약</td></tr>
      <tr><td>I · Tab</td><td>가방 (끌어서 장착·정리 · 가방에서 X: 분해 모드)</td></tr><tr><td>P</td><td>능력치 (포인트 찍기)</td></tr><tr><td>U</td><td>숙련도·스킬</td></tr>
      <tr><td>F</td><td>줍기 · 상자 · 상인 · 등불 · 이정표</td></tr><tr><td>B</td><td>한 번 누르면 2초 안에 마을로 귀환 (공격·구르기·스킬·맞거나 다시 누르면 취소)</td></tr>
      <tr><td>G</td><td>아이템 필터 (고른 등급 이하 장비 자동 분해)</td></tr><tr><td>Y</td><td>도전 과제</td></tr>
      <tr><td>Esc · M</td><td>메뉴 열기·닫기 · 열린 창 닫기</td></tr><tr><td>Alt+Enter</td><td>전체화면 켜기/끄기 <span class="winonly">(윈도우 앱은 F11도)</span><span class="maconly">(맥 앱은 ⌃⌘F도)</span></td></tr>
      <tr><td>게임패드</td><td>왼쪽 스틱 이동 · 오른쪽 스틱 조준 · RT 공격 · A 구르기 · B 줍기·대화(창 닫기) · LT·X·Y·LB·RB 스킬 2~6 · RS 궁극기 · LS 방패 · ↑↓ 물약 · ← 유물 · → 무기 교체 · View 가방 · Menu 메뉴</td></tr>
    </table>
  </section>
</div>
<button type="button" id="menuclose">닫기 (Esc)</button>
<div class="mconfirm" id="dispok"><div><b>이 화면 설정을 유지할까요?</b><span id="dispokt"></span><p><button type="button" class="mgo" data-s="keep">유지</button><button type="button" data-s="revert">되돌리기</button></p></div></div>`;

const CSS = `
#menu .box.mbox { display: grid !important; grid-template-columns: 176px minmax(0, 1fr); gap: 0 18px; width: 840px; max-width: calc(100vw - 24px); height: 560px; max-height: calc(100vh - 24px); padding: 14px 16px !important; min-width: 0; position: relative; }
#menu .mside { display: flex; flex-direction: column; gap: 10px; min-height: 0; border-right: 2px solid rgba(106,80,48,.7); padding-right: 14px; }
#menu .mhead b { display: block; font: 700 15px Galmuri14, Galmuri11, sans-serif; color: #e8c870; letter-spacing: 2px; }
#menu .mhead small { display: block; margin-top: 4px; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; color: #b89a6a; line-height: 14px; }
#menu .mtabs { display: flex; flex-direction: column; gap: 4px; margin: 0; border: none; }
#menu .mtabs button { display: flex; align-items: center; gap: 8px; flex: none; height: 38px; padding: 0 10px; margin: 0; text-align: left; color: #c8b088; border-color: #5a4226; position: relative; cursor: pointer; }
#menu .mtabs button img { width: 24px; height: 24px; image-rendering: pixelated; opacity: .7; }
#menu .mtabs button.on { background: linear-gradient(90deg, #6e522f 0% 33%, #5a4226 33% 66%, #47341e 66% 100%); color: #fff2d0; border-color: #e8c870; }
#menu .mtabs button.on img { opacity: 1; }
#menu .mtabs button.on::before { content: ''; position: absolute; left: -1px; top: -1px; bottom: -1px; width: 4px; background: #ffd27a; }
#menu .mfoot { margin-top: auto; display: flex; flex-direction: column; gap: 6px; }
#menu .mfoot button { height: 36px; padding: 0 10px; display: flex; align-items: center; justify-content: space-between; cursor: pointer; }
#menu button.mgo { border-color: #e8c870; color: #fff2d0; background: linear-gradient(#7a5a30 0% 33%, #684c28 33% 66%, #573f20 66% 100%); }
#menu button.mgo:hover { background: linear-gradient(#8c6a3a 0% 33%, #785a30 33% 66%, #644a28 66% 100%); }
#menu .mpane { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-right: 40px; scrollbar-width: thin; scrollbar-color: #8a6a40 transparent; }
#menu .mtab { display: none; } #menu .mtab.on { display: block; }
#menu .mtab > h3 { display: flex; align-items: baseline; gap: 10px; margin: 2px 0 10px !important; font: 700 15px Galmuri14, Galmuri11, sans-serif; color: #e8c870; }
#menu .mtab > h3 small { font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; font-weight: normal; color: #a89060; }
#menu .mgrid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
#menu .mgrid button { display: flex; justify-content: space-between; align-items: center; padding: 0 10px; height: 36px; cursor: pointer; }
#menu #menucloud { margin-top: 14px; }
#menu #menucloud h3 { margin: 0 0 6px !important; font: 700 12px Galmuri11, sans-serif; color: #e8c870; }
#menu .hint { margin-top: 12px; font-size: 12px; font-family: Galmuri11, sans-serif; color: #a89060; }
#menu .srow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 8px 0; border-bottom: 1px dashed rgba(138,106,64,.35); }
#menu .srow .sl b { display: block; font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: normal; color: #f2dcae; }
#menu .srow .sl small { display: block; margin-top: 3px; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; color: #a89060; line-height: 13px; }
#menu .srow.off .sl b { color: #a89470; }
#menu .srow .sl kbd { font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; padding: 0 4px; }
#menu .sc { display: flex; justify-content: flex-end; min-width: 0; }
#menu .seg { display: flex; }
#menu .seg button { height: 30px; padding: 0 10px; margin-left: -1px; color: #c8b088; cursor: pointer; white-space: nowrap; position: relative; }
#menu .seg button.on { z-index: 1; border-color: #e8c870; color: #fff2d0; background: linear-gradient(#7a5a30 0% 33%, #684c28 33% 66%, #573f20 66% 100%); box-shadow: inset 0 1px 0 rgba(255,230,170,.35); }
#menu .seg button:disabled, #menu .step button:disabled, #menu .sbtn:disabled { opacity: .38; cursor: not-allowed; border-color: #5a4226; color: #a89470; }
#menu .seg button:disabled.on { opacity: .7; }
#menu .step { display: flex; align-items: stretch; height: 30px; }
#menu .step .sa { width: 30px; padding: 0; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; cursor: pointer; color: #e8c870; }
#menu .step .sv { display: flex; align-items: center; justify-content: center; min-width: 190px; padding: 0 8px; margin: 0 -1px; border: 1px solid #8a6a40; background: rgba(12,8,4,.55); font-size: 12px; font-family: Galmuri11, sans-serif; color: #fff2d0; white-space: nowrap; }
#menu .step .sv small { margin-left: 6px; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; color: #b89a6a; }
#menu .step.off .sv { color: #a89470; border-color: #5a4226; }
#menu .step.stg .sv { border-color: #ffd27a; box-shadow: 0 0 0 1px rgba(255,210,122,.35); }
#menu .rng { display: flex; align-items: center; gap: 10px; }
#menu .rng input { width: 190px; accent-color: #c8862a; margin: 0; cursor: pointer; }
#menu .rng .rv { width: 40px; text-align: right; font-size: 12px; font-family: Galmuri11, sans-serif; color: #fff2d0; }
#menu .sbtn { height: 30px; min-width: 190px; padding: 0 12px; cursor: pointer; }
#menu .sapply { display: none; align-items: center; gap: 8px; margin: 8px 0 2px; padding: 8px 10px; border: 1px solid #c8a050; background: rgba(90,66,30,.35); font-size: 12px; font-family: Galmuri11, sans-serif; color: #ffd98a; }
#menu .sapply.on { display: flex; } #menu .sapply span { flex: 1; } #menu .sapply button { height: 30px; padding: 0 14px; cursor: pointer; }
#menu .sfoot { display: flex; justify-content: flex-end; margin-top: 12px; } #menu .sfoot button { height: 30px; padding: 0 12px; cursor: pointer; }
#menu .mconfirm { display: none; position: absolute; inset: 0; z-index: 5; align-items: center; justify-content: center; background: rgba(8,5,2,.72); }
#menu .mconfirm.on { display: flex; }
#menu .mconfirm > div { padding: 18px 22px; border: 2px solid #e8c870; background: #241808; box-shadow: 0 0 0 1px #000, 0px 8px 0 6px rgba(0,0,0,.5); text-align: center; }
#menu .mconfirm b { display: block; font: 700 15px Galmuri14, Galmuri11, sans-serif; color: #ffd98a; }
#menu .mconfirm span { display: block; margin-top: 6px; font-size: 12px; font-family: Galmuri11, sans-serif; color: #d8c098; }
#menu .mconfirm p { display: flex; gap: 8px; justify-content: center; margin: 14px 0 0; } #menu .mconfirm p button { height: 32px; min-width: 96px; cursor: pointer; }
#menu table.keys { width: 100%; border-collapse: collapse; }
#menu .keys td { padding: 5px 10px 5px 0; border-bottom: 1px dashed rgba(138,106,64,.35); vertical-align: top; }
html:not(.dcwin) #menu .winonly { display: none; }
html:not(.dcmac) #menu .maconly { display: none; }
#fpsc { position: fixed; left: 50%; top: 4px; transform: translateX(-50%); z-index: 58; padding: 1px 6px; font-size: 12px; font-family: Galmuri11, sans-serif; color: #c8f0a0; background: rgba(0,0,0,.55); pointer-events: none; display: none; text-shadow: 0 1px 0 #000; }
#fpsc.on { display: block; }
/* 폰: 큰 창처럼 화면 가득(--ww x --wh를 --wk배), 오른쪽 위 ✕ 자리는 비워 둠 */
html.touch #menu { align-items: flex-start; justify-content: flex-start; }
html.touch #menu .box.mbox { position: fixed; left: 0; top: 0; width: var(--ww, 100vw); height: var(--wh, 100vh); max-width: none; max-height: none !important; overflow: hidden; transform: scale(var(--wk, 1)); transform-origin: 0 0;
  grid-template-columns: 150px minmax(0, 1fr); padding: 8px 12px !important; }
html.touch #menu .mside { gap: 6px; overflow-y: auto; overscroll-behavior: contain; padding-right: 10px; }
html.touch #menu .mhead small { display: none; }
html.touch #menu .mtabs button { height: 38px; min-height: 38px; }
html.touch #menu .mfoot button { height: 36px; min-height: 36px; }
html.touch #menu .mpane { padding-right: 96px; }
html.touch #menu .mgrid { grid-template-columns: 1fr 1fr; }
html.touch #menu .srow { padding: 6px 0; }
html.touch #menu .seg button, html.touch #menu .step, html.touch #menu .sbtn { height: 34px; min-height: 34px; }
html.touch #menu .step .sv { min-width: 170px; }
`;
{ const st = document.createElement('style'); st.id = 'menucss'; st.textContent = CSS; document.head.appendChild(st); }
const fpsEl = document.createElement('div'); fpsEl.id = 'fpsc'; document.body.appendChild(fpsEl);
if (appKind() === 'win' || appKind() === 'win1') document.documentElement.classList.add('dcwin');
if (appKind() === 'mac') { document.documentElement.classList.add('dcmac'); addEventListener('dcfullchange', () => { try { refresh(); } catch (e) {} }); }   // 맥 앱: 창 전체화면이 바뀌면(초록 단추·⌃⌘F) 메뉴 글도

/* ---------- 칸 그리기 ---------- */
const Q = s => MENU.querySelector(s);
const QA = s => MENU.querySelectorAll(s);
function segFill(id, opts, cur) {   // opts: [값, 글, 못 누름 이유(없으면 누를 수 있음)]
  const s = Q(`.seg[data-s="${id}"]`); if (!s) return;
  const key = JSON.stringify(opts) + '|' + cur;
  if (s.dataset.key === key) return; s.dataset.key = key;
  s.innerHTML = opts.map(([v, t, why]) => `<button type="button" data-v="${v}"${String(v) === String(cur) ? ' class="on"' : ''}${why ? ` disabled title="${why}"` : ''}>${t}</button>`).join('');
}
function stepFill(id, text, can, o = {}) {
  const s = Q(`.step[data-s="${id}"]`); if (!s) return;
  s.querySelector('.sv').innerHTML = text;
  const [a, b] = s.querySelectorAll('.sa'); a.disabled = !can || !o.prev; b.disabled = !can || !o.next;
  s.classList.toggle('off', !can); s.classList.toggle('stg', !!o.staged);
  if (o.why) s.title = o.why; else s.removeAttribute('title');
}
const rowOff = (id, off) => { const r = Q(`.srow[data-row="${id}"]`); if (r) r.classList.toggle('off', !!off); };
const setText = (id, t) => { const e = el(id); if (e && e.innerHTML !== t) e.innerHTML = t; };

/* ---------- 게임 해상도: 장면 1픽셀 = 기기 픽셀 k개 (머리 스크립트 ppView). 게임 중 바로 바뀜 (engine setViewSize) ---------- */
function scaleOpts() {
  if (typeof window.ppOut !== 'function') return [['auto', '자동']];
  const o = ppOut(), out = [];
  const a = ppView('auto');
  out.push(['auto', `자동 · ${a.w} × ${a.h}`]);
  for (let k = 1; k <= 12; k++) {
    const w = Math.ceil(o.w / k), h = Math.ceil(o.h / k);
    if (w > 960 * (window.PX || 1) || h > 600 * (window.PX || 1)) continue;   // 넘치면 960x600(픽셀 2배면 1920x1200)로 잘려 늘려 보임: 그런 배율은 '자동'이 이미 고름
    if (h < 200 * (window.PX || 1)) break;
    out.push([k, `${w} × ${h}<small>도트 ${k}배</small>`]);
  }
  return out;
}
function applyScale() {
  if (window.Camp && Camp.on && Camp.relayout) { Camp.relayout(); return; }   // 나루터 모닥불 장면은 게임 해상도의 2배 확대 (camp.js applyView)
  if (typeof window.ppView !== 'function' || typeof setViewSize !== 'function') return;
  const v = ppView(DISP.scale); setViewSize(v.w, v.h);   // 카메라는 다음 프레임에 주인공을 다시 가운데로(updateCamera)
}
let rzT = 0;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { applyScale(); if (MENU.classList.contains('open')) refresh(); }, 120); });
function applyLook() {
  const c = el('c'); if (c) c.style.filter = DISP.bright !== 100 ? `brightness(${(DISP.bright / 100).toFixed(2)})` : '';
  fpsEl.classList.toggle('on', !!DISP.fps);
}
applyLook();

/* ---------- 윈도우 앱 창 상태 (DCApp.setDisplay·getDisplay → 앱이 DCDisplay(상태)를 부름) ---------- */
let app = null, stg = null, okT = 0, okPrev = null, okTimer = 0;
const MODE_NAME = { window: '창 모드', borderless: '테두리 없는 창', full: '전체화면' };
window.DCDisplay = s => {
  if (!s || typeof s !== 'object') return;
  app = s;
  if (s.err) try { toast(s.err, 3.5); } catch (e) {}
  if (MENU.classList.contains('open')) refresh();
};
if (appKind() === 'win') try { DCApp.getDisplay(); } catch (e) {}
const appMode = () => (stg && stg.mode) || (app && app.mode) || 'window';
function resList(mode) {   // [[w, h, 글]]
  if (!app) return [];
  if (mode === 'full') {
    const L = (app.modes || []).map(([w, h, hz]) => [w, h, `${w} × ${h}<small>${hz ? hz + 'Hz' : ''}${app.mon && w === app.mon[0] && h === app.mon[1] ? ' · 바탕 화면' : ''}</small>`]);
    if (!L.length && app.mon) L.push([app.mon[0], app.mon[1], `${app.mon[0]} × ${app.mon[1]}<small>바탕 화면</small>`]);
    return L;
  }
  const L = (app.sizes || []).map(([w, h]) => [w, h, `${w} × ${h}`]);
  const cw = app.win && app.win[0], ch = app.win && app.win[1];
  if (cw && !L.some(r => r[0] === cw && r[1] === ch)) {
    L.push([cw, ch, `${cw} × ${ch}<small>${app.max ? '최대화' : '지금 크기'}</small>`]);
    L.sort((a, b) => b[0] * b[1] - a[0] * a[1] || b[0] - a[0]);
  }
  return L;
}
function resOf(mode) {   // 적용된 해상도 (전체화면을 바탕 화면 그대로 두었으면 모니터 값)
  if (!app) return [0, 0];
  if (mode === 'full') return app.full && app.full[0] ? app.full : (app.mon || [0, 0]);
  if (mode === 'window') return app.win || [0, 0];
  return app.mon || [0, 0];
}
const curRes = mode => stg && stg.mode === mode && stg.w ? [stg.w, stg.h] : resOf(mode);   // 고르는 중이면 고른 값
const staged = () => !!(stg && app) && (stg.mode !== app.mode || (stg.mode !== 'borderless' && (stg.w !== resOf(stg.mode)[0] || stg.h !== resOf(stg.mode)[1])));
function stage(mode, w, h) {
  if (!app) return;
  if (!w) [w, h] = resOf(mode);
  stg = { mode, w, h };
  if (!staged()) stg = null;
  refresh();
}
function applyStaged() {
  if (!stg || !app) return;
  const prev = { mode: app.mode, w: resOf(app.mode)[0], h: resOf(app.mode)[1] };
  const s = stg; stg = null;
  try { DCApp.setDisplay({ mode: s.mode, w: s.w, h: s.h }); } catch (e) {}
  try { sound('equip'); } catch (e) {}
  // 전체화면(모니터 해상도를 바꿈)은 화면이 안 나올 수도 있어서 12초 안에 「유지」를 안 누르면 되돌림 (윈도우 해상도 바꾸기처럼)
  if (s.mode === 'full' && (s.w !== prev.w || s.h !== prev.h || prev.mode !== 'full')) askKeep(prev);
  refresh();
}
function askKeep(prev) {
  okPrev = prev; okT = 12; el('dispok').classList.add('on');
  const tick = () => { setText('dispokt', `${okT}초 뒤에 예전 설정(${MODE_NAME[prev.mode]}${prev.mode !== 'borderless' ? ` ${prev.w} × ${prev.h}` : ''})으로 돌아가요`); if (okT-- <= 0) return keep(false); okTimer = setTimeout(tick, 1000); };
  clearTimeout(okTimer); tick();
}
function keep(yes) {
  clearTimeout(okTimer); el('dispok').classList.remove('on');
  if (!yes && okPrev) { try { DCApp.setDisplay({ mode: okPrev.mode, w: okPrev.w, h: okPrev.h }); } catch (e) {} }
  okPrev = null; refresh();
}

/* ---------- 화면 칸 채우기 ---------- */
function refreshDisp() {
  const kind = appKind(), dpr = window.devicePixelRatio || 1;
  let outW = Math.round(innerWidth * dpr), outH = Math.round(innerHeight * dpr);
  if (touchy() && typeof window.ppOut === 'function') { const o = ppOut(); outW = Math.round(o.w); outH = Math.round(o.h); }   // 폰은 레이아웃을 넓혀 두어서 기기 화면(물리 픽셀)으로
  const WIN_WHY = '윈도우 앱(1.1부터)에서만 돼요';
  // 화면 모드
  if (kind === 'win') {
    const m = appMode();
    segFill('mode', [['window', '창 모드'], ['borderless', '테두리 없는 창'], ['full', '전체화면']], m);
    setText('modesub', !app ? '창 정보를 받는 중…' : m === 'window' ? '테두리가 있는 창 · 크기를 골라요' : m === 'borderless' ? '모니터 가득, 바탕 화면 해상도 그대로 · 다른 창으로 넘나들기 쉬워요' : '모니터 해상도를 바꿔 가득 채워요 · Alt+Tab 하면 바탕 화면으로 돌아가요');
  } else if (kind === 'mac') {
    segFill('mode', [['window', '창 모드'], ['borderless', '테두리 없는 창', '맥 앱은 창 모드·전체화면만 있어요'], ['full', '전체화면']], fsNow() ? 'full' : 'window');
    setText('modesub', '전체화면 <kbd>⌃⌘F</kbd> · <kbd>Option+Enter</kbd> · 창의 초록 단추');
  } else if (kind === 'android') {
    segFill('mode', [['window', '창 모드', '앱은 늘 전체화면이에요'], ['borderless', '테두리 없는 창', '앱은 늘 전체화면이에요'], ['full', '전체화면', '앱은 늘 전체화면이에요']], 'full');
    setText('modesub', '안드로이드 앱은 늘 화면을 꽉 채워요');
  } else {
    const can = fsCan() || fsNow();
    const why = touchy() ? '이 브라우저는 전체화면을 막아요 · 「홈 화면에 추가」로 열면 꽉 차요' : '이 화면에서는 전체화면을 켤 수 없어요 · 브라우저의 F11을 써 주세요';
    segFill('mode', [['window', touchy() ? '브라우저' : '창 모드'], ['borderless', '테두리 없는 창', WIN_WHY], ['full', '전체화면', can ? '' : why]], fsNow() ? 'full' : 'window');
    setText('modesub', kind === 'win1' ? '윈도우 앱을 새 판(1.1)으로 받으면 테두리 없는 창·해상도도 골라요' : !can ? why : touchy() ? '전체화면으로 주소창·아래 막대를 숨겨요' : '전체화면 <kbd>Alt+Enter</kbd> · 테두리 없는 창·창 크기는 윈도우 앱에서');
  }
  // 해상도
  if (kind === 'win' && app) {
    const m = appMode(), L = resList(m), [w, h] = curRes(m), i = L.findIndex(r => r[0] === w && r[1] === h);
    if (m === 'borderless') { stepFill('res', `${w} × ${h}<small>모니터 그대로</small>`, false, { why: '테두리 없는 창은 바탕 화면 해상도를 그대로 써요' }); setText('ressub', '테두리 없는 창은 모니터 해상도 그대로예요'); }
    else {
      stepFill('res', i >= 0 ? L[i][2] : `${w} × ${h}`, L.length > 0, { prev: i < L.length - 1, next: i > 0, staged: !!stg });
      setText('ressub', m === 'window' ? '창 안쪽 크기 (실제 픽셀) · 모니터보다 큰 크기는 안 보여요' : '모니터가 받는 해상도 · 낮추면 글자·도트가 커져요');
    }
    rowOff('res', m === 'borderless');
  } else {
    const dev = kind === 'android' || touchy();
    stepFill('res', `${outW} × ${outH}<small>${dev ? '기기 화면' : '지금 창 크기'}</small>`, false, { why: dev ? '기기 화면 그대로예요' : kind === 'mac' ? '창 테두리를 끌어서 바꿔요' : WIN_WHY });
    setText('ressub', dev ? '기기 화면 그대로 · 아래 「게임 해상도」로 도트 크기를 골라요' : kind === 'mac' ? '창 크기는 창 테두리를 끌어서 · 아래 「게임 해상도」로 도트 크기를 골라요' : kind === 'win1' ? '창 크기는 창 테두리를 끌어서 · 새 판(1.1)에서 고를 수 있어요' : '브라우저는 창 크기를 못 바꿔요 · 창 테두리를 끌거나 아래 「게임 해상도」로');
    rowOff('res', true);
  }
  Q('#dispapply').classList.toggle('on', kind === 'win' && staged());
  // 게임 해상도
  const S = scaleOpts(), si = Math.max(0, S.findIndex(r => String(r[0]) === String(DISP.scale)));
  stepFill('scale', S[si][1], S.length > 1, { prev: si > 0, next: si < S.length - 1 });
  segFill('px', [[1, '1배 · 13픽셀'], [2, '2배 · 26픽셀']], window.PX || 1);
  segFill('cap', [[0, '제한 없음'], [120, '120'], [60, '60'], [30, '30']], DISP.cap);
  const b = Q('input[data-s="bright"]'); if (document.activeElement !== b) b.value = DISP.bright; Q('[data-row="bright"] .rv').textContent = DISP.bright + '%';
  const k = Q('input[data-s="shake"]'); if (document.activeElement !== k) k.value = DISP.shake; Q('[data-row="shake"] .rv').textContent = DISP.shake ? DISP.shake + '%' : '끔';
  segFill('fps', [[1, '켜기'], [0, '끄기']], DISP.fps ? 1 : 0);
  setText('dispnote', kind === 'win' ? '윈도우 앱' : kind === 'win1' ? '윈도우 앱 (예전 판)' : kind === 'mac' ? '맥 앱' : kind === 'android' ? '안드로이드 앱' : touchy() ? '모바일 브라우저' : '브라우저');
}
function refreshSnd() {
  try {
    const m = Q('input[data-s="mus"]'), s = Q('input[data-s="sfx"]');
    if (typeof musVol !== 'undefined') { if (document.activeElement !== m) m.value = Math.round(musVol * 100); if (document.activeElement !== s) s.value = Math.round(sfxVol * 100); }
    Q('[data-row="mus"] .rv').textContent = m.value + '%'; Q('[data-row="sfx"] .rv').textContent = s.value + '%';
    segFill('music', [[1, '켜짐'], [0, '꺼짐']], musicOn ? 1 : 0);
    segFill('mute', [[0, '켜짐'], [1, '꺼짐']], muted ? 1 : 0);
  } catch (e) {}
}
function refreshSet() {
  try {
    const p = el('petbtn'); if (p && typeof petLabel === 'function' && typeof C !== 'undefined' && C) p.textContent = petLabel();
    segFill('loot', [[0, '모두 줍기'], [1, '흔함'], [2, '레어 이하'], [3, '유니크 이하']], lootF);
    segFill('labels', [[1, '켜짐'], [0, '꺼짐']], mobLabels ? 1 : 0);
    segFill('aim', [['click', '클릭해서'], ['release', '떼면'], ['quick', '바로']], window.Aim ? Aim.mode : 'click');   // 스킬 조준 (aim.js) · 폰은 늘 버튼 끌기라 줄을 숨겨요
    { const r = Q('.srow[data-row="aim"]'); if (r) r.style.display = touchy() || !window.Aim ? 'none' : ''; }
  } catch (e) {}
}
function refreshWho() {
  try {
    if (typeof C === 'undefined' || !C || window.titleOpen) { setText('mwho', ''); return; }
    const z = C.zone, zn = z < 0 ? (typeof TOWN_NAME !== 'undefined' ? TOWN_NAME : '마을') : (ZONES[z] ? ZONES[z].name : '');
    const m = Math.floor((C.playT || 0) / 60), hh = Math.floor(m / 60);
    setText('mwho', `${C.name || '모험가'} · Lv ${C.level}<br>${G && G.rift ? '균열 ' + (G.rift.depth || '') + '층' : zn}<br>플레이 ${hh ? hh + '시간 ' : ''}${m % 60}분`);
  } catch (e) {}
}
function refresh() { refreshWho(); refreshDisp(); refreshSnd(); refreshSet(); }

/* ---------- 누르기 ---------- */
MENU.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled || !MENU.contains(b)) return;
  const sg = b.closest('.seg'), stp = b.closest('.step'), id = (sg || stp || b).dataset.s;
  if (!id) return;
  ev.stopPropagation();
  const v = sg ? b.dataset.v : null, d = stp ? +b.dataset.d : 0;
  const snd = () => { try { sound('pick'); } catch (e) {} };
  switch (id) {
    case 'mode': {
      const kind = appKind();
      if (kind === 'win') stage(v);
      else if ((v === 'full') !== fsNow()) { try { toggleFullscreen(); } catch (e) {} setTimeout(refresh, 300); }
      snd(); break;
    }
    case 'res': {
      const m = appMode(), L = resList(m), [w, h] = curRes(m); let i = L.findIndex(r => r[0] === w && r[1] === h);
      i = i < 0 ? 0 : Math.max(0, Math.min(L.length - 1, i - d)); if (L[i]) stage(m, L[i][0], L[i][1]); snd(); break;
    }
    case 'apply': applyStaged(); break;
    case 'cancel': stg = null; refresh(); snd(); break;
    case 'keep': keep(true); break;
    case 'revert': keep(false); break;
    case 'scale': {
      const S = scaleOpts(); let i = Math.max(0, S.findIndex(r => String(r[0]) === String(DISP.scale)));
      i = Math.max(0, Math.min(S.length - 1, i + d)); DISP.scale = S[i][0]; saveDisp(); applyScale(); refresh(); snd(); break;
    }
    case 'px':   // 픽셀 밀도(12/12 시험): 세상 버퍼 크기가 바뀌어서 다시 읽음
      if (+v !== (window.PX || 1)) { try { localStorage.setItem('dc_px', String(+v)); } catch (e) {} try { if (autoSaveOk()) save(); } catch (e) {} snd();
        try { const u = new URL(location.href); if (u.searchParams.has('px')) { u.searchParams.set('px', String(+v)); location.replace(u.href); break; } } catch (e) {}
        location.reload(); }
      break;
    case 'cap': DISP.cap = +v; saveDisp(); refresh(); snd(); break;
    case 'fps': DISP.fps = v === '1'; saveDisp(); applyLook(); refresh(); snd(); break;
    case 'reset': Object.assign(DISP, DISP_DEF); saveDisp(); applyScale(); applyLook(); refresh(); snd(); try { toast('화면 설정을 기본값으로 돌렸어요'); } catch (e) {} break;
    case 'music': try { ensureAudio(); setMusic(v === '1'); } catch (e) {} refresh(); break;
    case 'mute': try { ensureAudio(); setMuted(v === '1'); } catch (e) {} refresh(); break;
    case 'pet': try { cyclePet(); } catch (e) {} refresh(); break;
    case 'loot': try { setLootF(+v); } catch (e) {} refresh(); break;
    case 'labels': try { if ((v === '1') !== mobLabels) setMobLabels(v === '1'); } catch (e) {} refresh(); break;
    case 'aim': if (window.Aim) Aim.setMode(v); refresh(); snd(); break;
  }
});
MENU.addEventListener('input', ev => {
  const t = ev.target, id = t.dataset && t.dataset.s; if (!id) return;
  if (id === 'bright') { DISP.bright = +t.value; saveDisp(); applyLook(); }
  else if (id === 'shake') { DISP.shake = +t.value; saveDisp(); }
  const rv = t.parentNode.querySelector('.rv'); if (rv) rv.textContent = id === 'shake' && !+t.value ? '끔' : t.value + '%';
});
MENU.addEventListener('change', ev => { const id = ev.target.dataset && ev.target.dataset.s; if (id === 'shake' && DISP.shake) try { G.shake = Math.max(G.shake || 0, .35); } catch (e) {} });

/* ---------- 탭 ---------- */
function tab(k) {
  for (const t of QA('.mtabs button')) t.classList.toggle('on', t.dataset.tab === k);
  for (const s of QA('.mtab')) s.classList.toggle('on', s.dataset.tab === k);
  const p = Q('.mpane'); if (p) p.scrollTop = 0;
  if (k === 'disp' && appKind() === 'win') try { DCApp.getDisplay(); } catch (e) {}
  refresh();
}
el('menuresume').addEventListener('click', ev => { ev.stopPropagation(); try { toggleMenu(false); } catch (e) {} });

/* ---------- FPS: game.js frame()이 그릴 때마다 부름 ---------- */
let fN = 0, fT0 = 0;
function fpsTick(now) {
  if (!DISP.fps) return;
  fN++; if (!fT0) fT0 = now;
  if (now - fT0 >= 500) { fpsEl.textContent = Math.round(fN * 1000 / (now - fT0)) + ' FPS'; fN = 0; fT0 = now; }
}

window.GameMenu = {
  tab, refresh, fpsTick, applyScale,
  // 메뉴가 열릴 때(game.js toggleMenu)
  onOpen() { stg = null; refresh(); if (appKind() === 'win') try { DCApp.getDisplay(); } catch (e) {} },
  onClose() { if (okPrev) keep(true); stg = null; },
  // Esc: 「유지할까요?」가 떠 있으면 되돌리기, 고르다 만 화면 설정이 있으면 그것만 취소
  esc() { if (okPrev) { keep(false); return true; } if (stg) { stg = null; refresh(); return true; } return false; },
  get app() { return app; },
};
})();
