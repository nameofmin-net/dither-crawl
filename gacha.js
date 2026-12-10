'use strict';
/* ---------- 운수 상자 뽑기 화면 (12/10) ----------
   사용자: "랜덤 상점도 대화 걸면 화면 전환해서. 뽑기 누르면 상점 주인이 마법 구슬을 돌리면서 뽑히는 효과, 등급별로 연출 다르게"
   점술사 미미(운수 상자 노점)에게 말을 걸면 화면이 디더로 어두워졌다가 별빛 천막 안으로 바뀌어요: 탁자 너머 미미와 수정 구슬, 오른쪽에 상자 고르기·뽑기.
   뽑기를 누르면 값을 치르고 아이템은 곧바로 가방에 들어가요(game.js luckDraw, 연출 도중 나가도 그대로). 그다음은 보여 주기만:
   미미가 두 손으로 구슬을 돌리고(점점 빨라지고 구슬이 떠오름, 떠다니던 먼지가 빨려 듦) 구슬 빛이 레어(파랑) → 유니크(보라) → 에픽(분홍) → 레전더리(금)
   한 칸씩 올라가다 나온 등급에서 멈춰요(올라갈 때마다 '딩'이 한 음씩 높아짐). 에픽부터는 천막이 어두워지고 빨려 들었다(implosion) 터지며,
   레전더리는 하늘에서 금빛 기둥(holy-pillar)·LEGENDARY! 글자·깃털·별똥·도는 빛살·금화 비, 고양이도 놀라 뛰어요.
   그림: W×H 작은 판(장면 한 픽셀 = 화면 K픽셀, 1080p에서 약 384×216)에 손으로 찍어요(천막·미미·탁자·구슬·고양이, 4×4 디더).
   효과는 pixelfx(PFXLIB·PFXUI)를 그 판에 1:1로 그대로 찍고(게임과 같은 도트 밀도), 구슬 빛은 둘레 픽셀에 디더 고리로 더해요.
   game.js가 부르는 것: Gacha.open(b)(openTown) · hide()(closeTown) · refresh()(renderTown) · key(k)(keydown) · cover(frame: 다 덮은 동안 세상 안 그림) */
(() => {
  if (!document.getElementById('town') || window.GALLERY) return;
  const TAU = Math.PI * 2, cl01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ez = t => t * t * (3 - 2 * t), eo = t => 1 - (1 - t) * (1 - t);
  const P = (r, g, b) => ((255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
  const HX = s => P(parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16));
  const R_ = c => c & 255, G_ = c => (c >>> 8) & 255, B_ = c => (c >>> 16) & 255;
  const cap = v => v < 0 ? 0 : v > 255 ? 255 : v;
  const mul = (c, m) => P(cap(R_(c) * m), cap(G_(c) * m), cap(B_(c) * m));
  const mix = (a, b, t) => P(cap(R_(a) + (R_(b) - R_(a)) * t), cap(G_(a) + (G_(b) - G_(a)) * t), cap(B_(a) + (B_(b) - B_(a)) * t));
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const BY4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const BY8 = (() => { let m = [[0]]; for (let s = 0; s < 3; s++) { const n = m.length, o = []; for (let y = 0; y < n * 2; y++) { o[y] = []; for (let x = 0; x < n * 2; x++) o[y][x] = m[y % n][x % n] * 4 + [[0, 2], [3, 1]][(y / n) | 0][(x / n) | 0]; } m = o; } return m.flat().map(v => (v + .5) / 64); })();
  const bay = (x, y) => BY4[((y & 3) << 2) | (x & 3)];
  const ramp = (pal, f, x, y) => { const n = pal.length - 1, v = f * n; if (v <= 0) return pal[0]; if (v >= n) return pal[n]; const i = v | 0; return pal[v - i > bay(x, y) ? i + 1 : i]; };
  const pal = a => a.map(HX);

  /* ---------- 색 ---------- */
  const SKIN = pal(['#7a4a44', '#b07862', '#d8a084', '#eec4a2', '#fadcc0']);
  const HAIR = pal(['#140e1c', '#22182e', '#342642', '#4e3c62']);
  const HAT = pal(['#2a1440', '#45246a', '#643a92', '#8456b8', '#a678d6']);
  const ROBE = pal(['#2c1a46', '#4a2e70', '#6c4898', '#9468c0', '#b48ade']);
  const GOLD = pal(['#5a3810', '#9a6820', '#d8a448', '#f4d47c', '#fff2c0']);
  const CLOTH = pal(['#1e0c2e', '#341650', '#4c2470', '#663490', '#8048ac']);
  const OUT = HX('#120a1c'), UND = HX('#2a1838'), MOUTH = HX('#9a3c52'), BLUSH = HX('#f0909c'), EYE = HX('#24141c'), WHITE = HX('#fffaf0');
  // 구슬·빛 등급 색 (0 처음 보랏빛, 1 레어, 2 유니크, 3 에픽, 4 레전더리): 구슬 다섯 단, pixelfx 일곱 단, 빛 [r,g,b], 글자 css
  const TIER = [
    { orb: pal(['#1c1030', '#3a2462', '#6a4aa8', '#a88ae0', '#ece2ff']), fx: VOID_PAL, lit: [150, 110, 230], css: '#c9a8ff' },
    { orb: pal(['#0a1a40', '#16408a', '#2f78d8', '#7ab8ff', '#e0f0ff']), fx: ['#0c1a3a', '#1b3f80', '#2f78d8', '#5aa8ff', '#9ad0ff', '#e0f0ff', '#ffffff'], lit: [90, 160, 255], css: RARITY[1].css },
    { orb: pal(['#1e0a3a', '#45208a', '#7a3ccc', '#b884ee', '#f0e0ff']), fx: ['#1e0a3a', '#3d1a70', '#6a34b4', '#9a62e0', '#c9a0ff', '#efe0ff', '#ffffff'], lit: [180, 100, 255], css: RARITY[2].css },
    { orb: pal(['#3a0a24', '#801c56', '#d0408a', '#f286bb', '#ffe0ef']), fx: ['#3a0a24', '#741a4a', '#b8307a', '#e8609e', '#ff9cc8', '#ffe0ef', '#ffffff'], lit: [255, 110, 180], css: RARITY[3].css },
    { orb: pal(['#4a2406', '#9a5410', '#e08a20', '#ffc050', '#fff4c0']), fx: ['#3a2008', '#8a4a10', '#d07a18', '#ffa040', '#ffd070', '#fff3c0', '#ffffff'], lit: [255, 180, 70], css: RARITY[4].css },
  ];
  const LINES = {
    spin: ['구슬아 구슬아, 이 손님 운을 보여 줘…', '빙글빙글… 별빛이 모여요.', '쉿, 구슬이 속삭이고 있어요.', '눈 감고 소원 하나 빌어 봐요.'],
    up3: ['어? 더… 더 올라가요!', '분홍빛이에요! 구슬이 떨려요!'],
    up4: ['이, 이건…!', '금빛이에요?!'],
    r1: ['레어예요. 나쁘지 않죠?', '파란 빛, 무난한 운이에요.', '꽝은 아니에요, 후후.'],
    r2: ['유니크! 제 모자 색이랑 같네요.', '보랏빛 운이에요. 오늘 좀 되는데요?'],
    r3: ['에픽이에요! 구슬이 이렇게 떨린 건 오랜만이에요!', '분홍 번개라니… 대단해요!'],
    r4: ['레, 레전더리?! 이 구슬로 이런 건 처음 봐요!', '황금빛이에요! 오늘은 당신 날이네요!'],
    gold: n => `골드가 ${n.toLocaleString()} 모자라요. 다음에 또 와요~`,
    bag: '가방이 꽉 찼어요. 자리를 좀 비우고 와요.',
  };
  const KINDS = [['weapon', '무기'], ['armor', '방어구'], ['acc', '장신구'], ['any', '아무거나']];

  /* ---------- 소리 (game.js 소리 표에 더함: 샘플은 이미 받는 것들) ---------- */
  Object.assign(SOUNDS2, {
    ga_open: [[523, 784, .25, .035, 'sine'], [1047, 1568, .3, .02, 'sine', .1]],
    ga_spin: [[220, 660, 1.2, .045, 'sine'], [330, 990, 1.2, .025, 'triangle', .05], [2000, 6000, 1.1, .018, 'noise', .1]],
    ga_step1: [[784, 784, .35, .07, 'triangle'], [1568, 1568, .3, .022, 'sine']],
    ga_step2: [[988, 988, .35, .07, 'triangle'], [1976, 1976, .3, .022, 'sine']],
    ga_step3: [[1175, 1175, .4, .08, 'triangle'], [2349, 2349, .35, .028, 'sine'], [587, 587, .3, .03, 'square']],
    ga_step4: [[1397, 1397, .55, .09, 'triangle'], [2794, 2794, .45, .032, 'sine'], [698, 698, .5, .045, 'square']],
    ga_suck: [[1800, 120, .45, .06, 'sine'], [6000, 400, .45, .04, 'noise']],
    ga_r1: SOUNDS2.drop2, ga_r2: SOUNDS2.drop3, ga_r3: SOUNDS2.drop4, ga_r4: SOUNDS2.drop5,
    ga_fail: [[300, 200, .18, .06, 'triangle'], [220, 150, .22, .05, 'triangle', .12]],
    ga_close: [[1200, 600, .2, .025, 'sine']],
  });
  Object.assign(SFX, {
    ga_open: { L: [[['shim_soft'], .32], [['sparkle'], .22, .18]], syn: .6, rate: [1, 1] },
    ga_close: { L: [[['cloth1', 'cloth2'], .3]], syn: .5 },
    ga_spin: { L: [[['riser'], .34, 0, 1.05], [['shim_soft'], .22, .05], [['sk_whirl'], .16, .25]], syn: .7, rate: [1, 1] },
    ga_step1: { L: [[['fbell_s'], .28, 0, 1]], syn: 1, rate: [1, 1] },
    ga_step2: { L: [[['fbell_s'], .3, 0, 1.12], [['sparkle'], .18]], syn: 1, rate: [1, 1] },
    ga_step3: { L: [[['fbell_s'], .32, 0, 1.26], [['sparkle'], .24], [['sk_zap'], .12]], syn: 1, rate: [1, 1] },
    ga_step4: { L: [[['fbell_s'], .36, 0, 1.41], [['shimmer'], .3], [['sk_holy'], .22, .05]], syn: 1, rate: [1, 1], duck: .8 },
    ga_suck: { L: [[['sk_dark'], .3], [['whoosh_m'], .22]], syn: .8, rate: [1, 1] },
    ga_r1: { L: [[['sparkle'], .42], [['coindrop'], .28]], syn: .8, rate: [1, 1] },
    ga_r2: { L: [[['shimmer'], .34], [['sparkle'], .45, .05]], syn: .8, rate: [1, 1] },
    ga_r3: { L: [[['boom_dull'], .35], [['sk_zap'], .22], [['shimmer'], .4, .04], [['sparkle'], .5, .1], [['flourish'], .3, .2]], syn: .7, rate: [1, 1], duck: 1.4 },
    ga_r4: { L: [[['boom'], .45], [['holy_descend'], .45, .05], [['treasure'], .5, .25], [['flourish'], .45, .4], [['sparkle'], .5, .55], [['coins1', 'coins2'], .35, .75]], syn: .6, rate: [1, 1], duck: 3.2 },
    ga_fail: { L: [[['poof'], .25]], syn: .8 },
  });
  for (const s of ['ga_open', 'ga_close', 'ga_spin', 'ga_step1', 'ga_step2', 'ga_step3', 'ga_step4', 'ga_suck', 'ga_r1', 'ga_r2', 'ga_r3', 'ga_r4', 'ga_fail'])
    for (const l of SFX[s].L) for (const n of l[0]) if (!SAMPLE_NAMES.includes(n)) SAMPLE_NAMES.push(n);

  /* ---------- 판 ---------- */
  const GA = { on: false, cover: false };
  let root, cv, g2, img, B, BG, FG = null, FGI = null, DV = null, W = 0, H = 0, K = 1, mx = 0, my = 0;
  let shop = null, kind = 'any', T = 0, last = 0, raf = 0, trans = null, pull = null, item = null;
  let shake = 0, flash = 0, flashC = WHITE, dark = 0, darkTo = 0, sayT = null;
  const FX = [], PT = [], MOTES = [];
  // 미미: 얼굴(mood), 손 자리(부드럽게 따라감), 몸 들썩
  const M = { mood: 'smile', moodT: 0, blink: 2.5, hand: [null, null], jump: 0, hatJ: 0, shakeHead: 0 };
  // 구슬: 지금 색(단), 돌기, 떠오름, 밝기
  const O = { tier: 0, spin: 0, w: 1.2, lev: 0, I: .55, pulse: 0, white: 0 };
  const CAT = { jump: 0, blink: 3 };
  let tmpl = null;

  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) B[y * W + x] = c; };
  const putT = (A, x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) A[y * W + x] = c; };
  const addL = (x, y, r, g, b) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x, c = B[i]; B[i] = P(cap(R_(c) + r), cap(G_(c) + g), cap(B_(c) + b)); };
  const blend = (x, y, c, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; B[i] = mix(B[i], c, a); };
  const disk = (cx, cy, r, c, A = B) => { const r2 = r * r; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const dx = x + .5 - cx, dy = y + .5 - cy; if (dx * dx + dy * dy <= r2) putT(A, x, y, c); } };
  const star4 = (x, y, s, c, c2) => { put(x, y, c2 || c); for (let i = 1; i <= s; i++) { put(x + i, y, c); put(x - i, y, c); put(x, y + i, c); put(x, y - i, c); } };

  /* ---------- 화면 틀 (DOM) ---------- */
  function build() {
    if (root) return;
    const st = document.createElement('style'); st.id = 'gachacss';
    st.textContent = `
#gacha { position: fixed; inset: 0; z-index: 66; display: none; overflow: hidden; background: transparent; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
#gacha.on { display: block; }
#gacha .gcv { position: absolute; left: 0; top: 0; image-rendering: pixelated; image-rendering: crisp-edges; }
#gacha .gtop { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 10px; padding: 10px 16px 18px; color: #d8cce8; font-size: 12px; font-family: Galmuri11, sans-serif; background: linear-gradient(rgba(8, 4, 14, .82), rgba(8, 4, 14, 0)); opacity: 0; transition: opacity .3s; pointer-events: none; }
#gacha .gtop b { color: #d8b4ff; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; text-shadow: 0 2px 0 #000; }
#gacha .gtop .gm { margin-left: auto; color: #ffe08a; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; display: flex; align-items: center; gap: 6px; text-shadow: 0 2px 0 #000; }
#gacha .gtop .gm img { width: 16px; height: 16px; image-rendering: pixelated; }
#gacha .gtop .xbtn { pointer-events: auto; margin-left: 12px; }
#gacha.ui .gtop, #gacha.ui .gpanel { opacity: 1; }
#gacha.ui { background: #0a0612; }
#gacha .gpanel { position: absolute; right: 20px; top: 50%; width: 288px; transform: translateY(-50%); box-sizing: border-box; padding: 14px 16px 12px; background: rgba(18, 12, 26, .94); color: #ece6da; border: 2px solid #9a78d0; box-shadow: 5px 5px 0 #07040c, inset 0 0 0 1px #2e2044; opacity: 0; transition: opacity .3s; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .gpanel h3 { margin: 0 0 8px; color: #e4ccff; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; display: flex; align-items: baseline; gap: 8px; }
#gacha .gpanel h3 small { color: #8a7aa0; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; }
#gacha .gkinds { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#gacha .gkinds button { display: flex; align-items: center; gap: 6px; padding: 4px 6px; background: #221830; color: #cfc4dc; border: 1px solid #4a3a62; cursor: pointer; text-align: left; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .gkinds button img { width: 24px; height: 24px; image-rendering: pixelated; flex: none; }
#gacha .gkinds button kbd { margin-left: auto; color: #6a5a80; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; }
#gacha .gkinds button:hover { border-color: #9a78d0; color: #fff; }
#gacha .gkinds button.on { background: #3a2458; border-color: #ffd36a; color: #fff2c8; box-shadow: inset 0 0 0 1px #8a6a20; }
#gacha .godds { margin: 9px 0 8px; line-height: 1.6; color: #9a8cb0; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .godds span { white-space: nowrap; }
#gacha .gdraw { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 46px; cursor: pointer; color: #fff4d0; background: linear-gradient(#7a4fb0 0 50%, #5c3690 50% 100%); border: 2px solid #ffd36a; box-shadow: 0 3px 0 #2a1440, inset 0 1px 0 rgba(255, 255, 255, .25); font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; text-shadow: 0 2px 0 #2a1440; }
#gacha .gdraw:hover:not(:disabled) { background: linear-gradient(#9064cc 0 50%, #6e44a8 50% 100%); }
#gacha .gdraw:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 #2a1440; }
#gacha .gdraw em { font-style: normal; display: flex; align-items: center; gap: 4px; color: #ffe08a; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
#gacha .gdraw em img { width: 16px; height: 16px; image-rendering: pixelated; }
#gacha .gdraw.poor em { color: #ff8a7a; }
#gacha .gdraw:disabled { cursor: default; filter: saturate(.4) brightness(.8); }
#gacha .gres { margin-top: 10px; min-height: 96px; }
#gacha .gcard { position: relative; border: 2px solid var(--rc); background: color-mix(in srgb, var(--rc) 10%, #16101e); padding: 8px 10px; animation: gacard .35s ease-out; cursor: default; }
#gacha .gcard img { float: right; width: 32px; height: 32px; margin: 0 0 4px 6px; image-rendering: pixelated; border: 1px solid var(--rc); background: #0e0a14; }
#gacha .gcard .nm { font-weight: bold; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; line-height: 1.3; }
#gacha .gcard .sb { color: #9a8cb0; margin: 2px 0 5px; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .gcard .st { color: #ece6da; font-size: 12px; font-family: Galmuri11, sans-serif; } #gacha .gcard .st b { color: #fff; }
#gacha .gcard .op { color: #8cc4ff; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .gcard .ok { clear: both; margin-top: 5px; color: #8ad88a; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; }
#gacha .gres.old .gcard { opacity: .35; animation: none; }
#gacha .gempty { color: #6a5a80; line-height: 1.6; padding: 10px 2px; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .ghint { margin-top: 8px; color: #6a5a80; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; }
#gacha .gsay { position: absolute; max-width: 230px; padding: 7px 10px; background: #f6ecd8; color: #2a1830; border: 2px solid #2a1830; box-shadow: 3px 3px 0 rgba(0, 0, 0, .45); transform: translateY(-100%); opacity: 0; transition: opacity .2s; pointer-events: none; line-height: 1.45; font-size: 12px; font-family: Galmuri11, sans-serif; }
#gacha .gsay.on { opacity: 1; }
#gacha .gsay::after { content: ''; position: absolute; left: 10px; bottom: -8px; width: 8px; height: 8px; background: #f6ecd8; border: 2px solid #2a1830; border-top: 0; border-right: 0; transform: skewY(-40deg); transform-origin: 0 0; }
#gacha .gban { position: absolute; transform: translateX(-50%); text-align: center; pointer-events: none; opacity: 0; white-space: nowrap; }
#gacha .gban.on { opacity: 1; animation: gaban .45s cubic-bezier(.2, 1.6, .4, 1); }
#gacha .gban i { display: block; font-style: normal; letter-spacing: 2px; font-weight: bold; text-shadow: 0 3px 0 #0a0610, 0 0 12px currentColor; font-size: 24px; font-family: Galmuri11, sans-serif; }
#gacha .gban b { display: inline-block; margin-top: 4px; padding: 2px 10px; background: rgba(10, 6, 16, .78); border: 1px solid currentColor; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
#gacha .gban.t4 i { font-size: 36px; font-family: Galmuri11, sans-serif; }
@keyframes gaban { 0% { transform: translateX(-50%) scale(.3); } 100% { transform: translateX(-50%) scale(1); } }
@keyframes gacard { 0% { transform: translateY(6px); opacity: 0; } 100% { transform: none; opacity: 1; } }
html.gacha #tip, html.gacha #tipc, html.gacha #tipc2 { z-index: 68 !important; }
html.touch #gacha .gtop { padding-right: 240px; }
html.touch #gacha .gpanel { top: 76px; right: 10px; transform: scale(var(--wk, 1)); transform-origin: 100% 0; max-height: calc((100% - 86px) / var(--wk, 1)); overflow-y: auto; overscroll-behavior: contain; }
html.touch #gacha .ghint { display: none; }
html.touch #gacha .gkinds button kbd { display: none; }
`;
    document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'gacha'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '운수 상자 노점');
    root.innerHTML = `<canvas class="gcv"></canvas>
<div class="gtop"><b>운수 상자 노점</b><span>점술사 미미</span><span class="gm"><img alt=""><em></em></span><button type="button" class="xbtn gx" aria-label="나가기" title="나가기 (Esc)"></button></div>
<div class="gsay"><span></span></div>
<div class="gban"><i></i><b></b></div>
<div class="gpanel"><h3>운수 상자 <small>흔함은 안 나와요</small></h3><div class="gkinds"></div><div class="godds"></div>
<button type="button" class="gdraw"><span>구슬 돌리기</span><em><img alt=""><b></b></em></button>
<div class="gres"></div><div class="ghint">Space 뽑기·넘기기 · 1~4 상자 · Esc 나가기</div></div>`;
    document.body.appendChild(root);
    cv = root.querySelector('.gcv'); g2 = cv.getContext('2d');
    const gold = iconURL('gold');
    root.querySelector('.gm img').src = gold; root.querySelector('.gdraw em img').src = gold;
    root.querySelector('.gx').addEventListener('click', () => GA.close());
    root.querySelector('.gdraw').addEventListener('click', ev => { ev.stopPropagation(); ev.currentTarget.blur(); ensureAudio(); pullNow(); });   // 눌린 버튼에 초점이 남으면 Space가 한 번 더 눌러요(넘기기)
    const kd = root.querySelector('.gkinds');
    KINDS.forEach(([k, nm], i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k;
      b.innerHTML = `<img alt=""><span>${nm}</span><kbd>${i + 1}</kbd>`;
      b.addEventListener('click', ev => { ev.stopPropagation(); b.blur(); setKind(k); });
      kd.appendChild(b);
    });
    root.querySelector('.godds').innerHTML = RARITY.map((r, i) => LUCK_WEIGHTS[i] ? `<span style="color:${r.css}">${r.name} ${LUCK_WEIGHTS[i]}%</span>` : '').filter(Boolean).join(' · ');
    // 장면을 누르면: 도는 중이면 넘기기
    cv.addEventListener('pointerdown', () => { ensureAudio(); if (pull && !pull.shown) skip(); });
    const res = root.querySelector('.gres');
    res.addEventListener('pointerenter', ev => { const it = item && item.it; if (it && !TOUCHY() && ev.target === res) showTip(it, ev, 'bag'); }, true);
    res.addEventListener('pointermove', ev => { if (item && !TOUCHY()) moveTip(ev); });
    res.addEventListener('pointerleave', () => hideTip());
    res.addEventListener('click', ev => { const it = item && item.it; if (it && TOUCHY()) showTip(it, { target: res, clientX: res.getBoundingClientRect().left, clientY: res.getBoundingClientRect().top }, 'bag'); });
    addEventListener('resize', () => { if (GA.on) layout(); });
  }
  function kindIcon(k) {
    if (k === 'weapon') return iconURL(C.equip && C.equip.main ? C.equip.main.base : 'wpn_1h_001');
    if (k === 'armor') return iconURL(C.equip && C.equip.chest ? C.equip.chest.base : 'arm_ch_001');
    if (k === 'acc') return iconURL('acc_nk_001');
    return typeof riftIcon === 'function' ? riftIcon('chest', '#b884ee') : iconURL('acc_rl_001');
  }
  function setKind(k) {
    kind = k; try { localStorage.setItem('dc_luckkind', k); } catch (e) {}
    for (const b of root.querySelectorAll('.gkinds button')) b.classList.toggle('on', b.dataset.k === k);
    sound('pick', .6);
  }
  GA.refresh = function () {
    if (!root) return;
    root.querySelector('.gm em').textContent = C.gold.toLocaleString();
    const d = root.querySelector('.gdraw'); d.querySelector('em b').textContent = LUCK_PRICE.toLocaleString();
    d.classList.toggle('poor', C.gold < LUCK_PRICE);
    d.disabled = !!(pull && !pull.free);
    d.querySelector('span').textContent = pull && !pull.free ? '구슬이 도는 중…' : item ? '한 번 더' : '구슬 돌리기';
  };
  function showCard() {
    const res = root.querySelector('.gres'); res.classList.remove('old');
    if (!item) { res.innerHTML = '<div class="gempty">상자를 고르고 구슬을 돌려 봐요.<br>나온 장비는 바로 가방에 들어가요.<br>아이템 레벨은 내 레벨 +1.</div>'; return; }
    const it = item.it, r = rarOf(it), css = r.css, st = statLines(it);
    res.innerHTML = `<div class="gcard" style="--rc:${css}"><img src="${iconURL(it.base)}" alt=""><div class="nm" style="color:${css}">${itemName(it)}</div>` +
      `<div class="sb">${r.name} ${BASES[it.base].type} · 아이템 레벨 ${it.ilvl}</div>` +
      st.slice(0, 3).map(([k, v]) => `<div class="st">${k} <b>${v}</b></div>`).join('') +
      (it.opts || []).map(o => `<div class="op">${fmtOption(o, it)}</div>`).join('') +
      `<div class="ok">✓ 가방에 넣었어요${TOUCHY() ? ' · 누르면 자세히' : ' · 올리면 자세히'}</div></div>`;
  }
  function say(text, hold = 3.2) {
    const el = root.querySelector('.gsay'), sp = el.querySelector('span');
    clearInterval(sayT && sayT.iv); let n = 0;
    const iv = setInterval(() => { n = Math.min(text.length, n + 2); sp.textContent = text.slice(0, n); if (n >= text.length) clearInterval(iv); }, 26);
    sayT = { until: T + hold + text.length * .03, iv };
    sp.textContent = ''; el.classList.add('on'); placeUI();
  }
  function banner(on) {
    const el = root.querySelector('.gban');
    if (!on || !item) { el.classList.remove('on'); return; }
    const it = item.it, r = rarOf(it);
    el.className = 'gban t' + item.tier; el.style.color = r.css;
    el.querySelector('i').textContent = isSet(it) ? `${RARITY[it.rarity].name} · 세트` : `${r.name}${item.tier >= 3 ? '!' : ''}`;
    el.querySelector('b').textContent = itemName(it);
    void el.offsetWidth; el.classList.add('on'); placeUI();
  }
  function placeUI() {
    if (!root) return;
    const s = root.querySelector('.gsay'), hx = mx, hy = my - 60;
    s.style.left = Math.round((hx + 24) * K) + 'px'; s.style.top = Math.round((hy - 22) * K) + 'px';
    const b = root.querySelector('.gban');
    b.style.left = Math.round(mx * K) + 'px'; b.style.top = Math.round(Math.min(H - 30, my + 50) * K) + 'px';
  }

  /* ---------- 크기: 장면 픽셀이 화면 픽셀 몇 개인지(기기 픽셀로 정수배), 판 크기, 미미 자리 ---------- */
  function layout() {
    const dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight;
    const kd = Math.max(1, Math.round(Math.min(vh * dpr / 220, vw * dpr / 400)));
    K = kd / dpr; W = Math.ceil(vw / K); H = Math.ceil(vh / K);
    cv.width = W; cv.height = H; cv.style.width = (W * K) + 'px'; cv.style.height = (H * K) + 'px';
    img = g2.createImageData(W, H); B = new Uint32Array(img.data.buffer); BG = new Uint32Array(W * H); FG = new Uint32Array(W * H);
    const pr = root.querySelector('.gpanel').getBoundingClientRect(), pw = pr.width ? (vw - pr.left) / K : 300 / K;
    mx = Math.round(Math.max(90, (W - pw) / 2)); my = Math.round(H * .56 + 6);
    bakeBG(); bakeFG();
    DV = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - mx) / 1.3, dy = y - (my - 24); DV[y * W + x] = cl01((Math.sqrt(dx * dx + dy * dy) - 34) / 150); }
    tmpl = null; placeUI();
  }

  /* ---------- 굽기: 천막 안(뒤) ---------- */
  function bakeBG() {
    const A = BG, ax = mx, ay = -Math.round(H * .7), floorY = my + 6;
    const PA = pal(['#0e0818', '#170e26', '#211434', '#2c1b44', '#38234f']), PB = pal(['#0c0716', '#130b20', '#1b112c', '#25173a', '#2f1e46']);
    const RIB = HX('#4a3420'), RIBH = HX('#7a5a30');
    const N = 15, span = 1.5;   // 천 폭: 꼭짓점에서 본 각도로 N폭
    for (let y = 0; y < floorY; y++) for (let x = 0; x < W; x++) {
      const a = Math.atan2(x - ax, y - ay), u = (a / span + .5) * N + .5, pi = Math.floor(u), fr = u - pi;
      const dist = Math.hypot(x - ax, y - ay), px = Math.abs(fr - .5) * span / N * dist;   // 솔기까지 픽셀
      const fold = Math.sin(fr * Math.PI), vg = cl01((y + 10) / (floorY * .9)), side = 1 - Math.min(1, Math.abs(x - mx) / (W * .75)) * .35;
      let f = (.18 + .62 * fold) * (.45 + .55 * vg) * side;
      let c = ramp(pi & 1 ? PB : PA, f, x, y);
      const seam = (span / N * dist) / 2 - px;
      if (seam < .9) c = RIB; else if (seam < 1.8 && (y & 1)) c = mul(RIB, .7);
      if (seam < .9 && ((y + pi * 3) % 9) === 0) c = RIBH;
      A[y * W + x] = c;
    }
    // 천 무늬: 폭 가운데 줄을 따라 작은 금빛 별
    for (let pi = -N; pi < N * 2; pi++) {
      const a = ((pi - .5 + .5) / N - .5) * span; if (Math.abs(a) > 1.6) continue;
      for (let d = H * .78; d < H * 2.2; d += 23) {
        const jx = (hash(pi, d | 0) - .5) * 10, x = Math.round(ax + Math.sin(a) * d + jx), y = Math.round(ay + Math.cos(a) * d);
        if (y < 3 || y > floorY - 4 || x < 2 || x > W - 3) continue;
        const big = hash(d | 0, pi) > .7, c1 = HX('#6a5030'), c2 = HX('#b08a48');
        putT(A, x, y, c2); putT(A, x + 1, y, c1); putT(A, x - 1, y, c1); putT(A, x, y + 1, c1); putT(A, x, y - 1, c1);
        if (big) { putT(A, x + 2, y, c1); putT(A, x - 2, y, c1); putT(A, x, y + 2, c1); putT(A, x, y - 2, c1); }
      }
    }
    // 미미 뒤 둥근 걸개: 남빛 밤하늘에 초승달·별, 금테
    const tx = mx, ty = my - 70, tr = 47, NIGHT = pal(['#070a1c', '#0c1230', '#131b44', '#1c2658']);
    for (let y = ty - tr - 3; y <= ty + tr + 3; y++) for (let x = tx - tr - 3; x <= tx + tr + 3; x++) {
      const d = Math.hypot(x + .5 - tx, y + .5 - ty); if (d > tr + 2.5 || y >= floorY) continue;
      let c;
      if (d > tr) c = d > tr + 1.5 ? GOLD[0] : (x + y) & 1 ? GOLD[2] : GOLD[1];
      else if (d > tr - 1.2) c = GOLD[0];
      else { const f = .85 - d / tr * .7 + (ty - y) * .003; c = ramp(NIGHT, f, x, y); }
      putT(A, x, y, c);
    }
    { const cx0 = tx - 21, cy0 = ty - 20, R = 11, mo = pal(['#8a6a30', '#c8a050', '#f0d488', '#fff0c0']);   // 초승달
      for (let y = cy0 - R; y <= cy0 + R; y++) for (let x = cx0 - R; x <= cx0 + R; x++) {
        const d1 = Math.hypot(x - cx0, y - cy0), d2 = Math.hypot(x - cx0 - 5, y - cy0 + 3);
        if (d1 <= R && d2 > R - 1) putT(A, x, y, ramp(mo, .9 - d1 / R * .5 - (x - cx0) * .02, x, y));
      } }
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 7) * TAU, r = Math.sqrt(hash(i, 9)) * (tr - 5), x = Math.round(tx + Math.cos(a) * r), y = Math.round(ty + Math.sin(a) * r);
      if (Math.hypot(x - tx + 21, y - ty + 20) < 13) continue;
      const c = i % 5 ? HX('#8a94d0') : HX('#e8ecff'); putT(A, x, y, c); if (i % 7 === 0) { putT(A, x + 1, y, HX('#4a5498')); putT(A, x - 1, y, HX('#4a5498')); putT(A, x, y + 1, HX('#4a5498')); putT(A, x, y - 1, HX('#4a5498')); }
    }
    // 매단 장식: 줄 끝 수정 조각·별 (천장에서)
    for (const [dx, len, kind] of [[-128, 46, 0], [-86, 30, 1], [92, 36, 0], [134, 52, 1], [-170, 40, 1], [176, 30, 0]]) {
      const x = mx + dx; if (x < 2 || x > W - 3) continue;
      for (let y = 0; y < len; y++) putT(A, x, y, (y & 3) ? HX('#3a2a40') : HX('#5a4060'));
      if (kind === 0) { const cr = pal(['#3a2a6a', '#6a54b0', '#a890e8', '#e6dcff']); for (let y = 0; y < 8; y++) { const w = y < 4 ? y * .6 : (8 - y) * .5; for (let xx = -w; xx <= w; xx++) putT(A, x + Math.round(xx), len + y, ramp(cr, .8 - (xx + w) / (2 * w + .01) * .6 - y * .03, x + xx, len + y)); } }
      else { const c1 = GOLD[2], c2 = GOLD[1]; putT(A, x, len, c1); for (let i = 1; i <= 2; i++) { putT(A, x + i, len + 2, c2); putT(A, x - i, len + 2, c2); } putT(A, x, len + 1, c1); putT(A, x, len + 2, GOLD[3]); putT(A, x, len + 3, c1); putT(A, x, len + 4, c2); }
    }
    // 바닥: 널마루, 미미 자리 둘레에 둥근 깔개
    const FL = pal(['#120a0c', '#1e1214', '#2a1a1a', '#382420']);
    for (let y = floorY; y < H; y++) {
      const v = (y - floorY) / Math.max(1, H - floorY), row = Math.floor(Math.pow(v, .7) * 9);
      for (let x = 0; x < W; x++) {
        const seam = Math.abs(Math.pow(v, .7) * 9 - row - .5) > .44, off = (row * 37) % 50, plank = ((x + off) % 50) === 0;
        let f = .35 + .35 * v - Math.abs(x - mx) / W * .3; if (seam || plank) f *= .4;
        A[y * W + x] = ramp(FL, f, x, y);
      }
    }
    for (let x = 0; x < W; x++) { putT(A, x, floorY, HX('#08040c')); putT(A, x, floorY + 1, (x & 1) ? HX('#120a12') : HX('#08040c')); }
    { const cy0 = my + 40, rx = 122, ry = 22, RUG = pal(['#2a0c18', '#46142a', '#62203c', '#7a2e4a']);   // 깔개
      for (let y = cy0 - ry; y <= cy0 + ry; y++) for (let x = mx - rx; x <= mx + rx; x++) {
        const e = Math.hypot((x - mx) / rx, (y - cy0) / ry); if (e > 1 || y < floorY + 2) continue;
        let c = ramp(RUG, .75 - e * .45, x, y);
        if (e > .9) c = e > .96 ? GOLD[0] : (x & 1 ? GOLD[1] : GOLD[0]);
        else if (Math.abs(e - .78) < .025) c = GOLD[1];
        else if (e < .7 && ((Math.round((x - mx) / 6) + Math.round((y - cy0) / 3)) & 1) && ((x + y * 2) % 6 === 0)) c = RUG[3];
        putT(A, x, y, c);
      }
      for (let y = cy0 + ry - 6; y <= cy0 + ry + 2; y++) for (let x = mx - 80; x <= mx + 80; x++) { const e = Math.hypot((x - mx) / 80, (y - (cy0 + ry - 2)) / 5); if (e < 1 && bay(x, y) < .5) putT(A, x, y, mul(A[y * W + x] || 0, .7)); }
    }
    // 왼쪽: 책 더미 위 촛불(불꽃은 매 프레임), 오른쪽: 고양이 방석
    const bx = mx - 104, by = my + 34;
    if (bx > 4) {
      const BOOK = [[HX('#5a2030'), HX('#7a3040')], [HX('#203a5a'), HX('#2e5078')], [HX('#4a3a18'), HX('#6a5424')]];
      [[0, 26, 5], [2, 22, 4], [-1, 24, 5]].forEach(([o, w, h], i) => { const y0 = by - (i + 1) * 5; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) putT(A, bx - w / 2 + o + x, y0 + y, y === 0 ? BOOK[i][1] : x === w - 1 ? mul(BOOK[i][0], .7) : BOOK[i][0]); for (let x = 2; x < w - 2; x++) putT(A, bx - w / 2 + o + x, y0 + h - 1, HX('#d8ccb0')); });
      for (const [dx, h] of [[-7, 9], [0, 14], [7, 7]]) for (let y = 0; y < h; y++) for (let x = -1; x <= 1; x++) putT(A, bx + dx + x, by - 15 - y, x < 0 ? HX('#f4e8d0') : x > 0 ? HX('#b8a890') : HX('#e4d6bc'));
      for (let y = 0; y < 6; y++) { putT(A, bx - 30 + (y & 1), by - y, HX('#3a2a6a')); }
      // 수정 덩이
      const CR = pal(['#2a1a5a', '#5a40a8', '#9a7ce8', '#e0d4ff']);
      for (const [dx, h, w] of [[24, 13, 3], [29, 9, 2], [19, 7, 2]]) for (let y = 0; y < h; y++) { const ww = y > h - 3 ? (h - y) * .7 : w; for (let x = -ww; x <= ww; x++) putT(A, bx + dx + Math.round(x), by - y, ramp(CR, .85 - (x + ww) / (2 * ww + .01) * .7 + y * .01, bx + x, by - y)); }
    }
    const cx = mx + 104, cy = my + 36;
    if (cx < W - 4) {
      const CU = pal(['#2a1040', '#4a1e6a', '#6a3090', '#8a48b0']);
      for (let y = -5; y <= 4; y++) for (let x = -13; x <= 13; x++) { const e = Math.hypot(x / 13, y / 5); if (e <= 1) putT(A, cx + x, cy + y, ramp(CU, .85 - e * .5 - y * .04, cx + x, cy + y)); }
      for (const s of [-1, 1]) { putT(A, cx + s * 13, cy + 1, GOLD[2]); putT(A, cx + s * 13, cy + 2, GOLD[1]); putT(A, cx + s * 14, cy + 3, GOLD[2]); }
    }
  }
  /* ---------- 굽기: 탁자(미미 앞) — 별무늬 벨벳 보, 금테, 술 ---------- */
  function bakeFG() {
    const A = FG; A.fill(0);
    const rx = 66, ry = 12, cy = my, hem = my + 44;
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = mx - rx; x <= mx + rx; x++) {
      const e = ((x - mx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e > 1) continue;
      const dd = Math.hypot((x - mx + 16) / rx, (y - cy + 3) / ry);
      let c = ramp(CLOTH, .95 - dd * .55, x, y);
      if (e > .86) c = y > cy ? (e > .94 ? GOLD[1] : GOLD[2]) : CLOTH[1];
      else if (((x - mx + 300) % 14) === 0 && ((y - cy + 50) % 6) === 0) c = GOLD[1];
      putT(A, x, y, c);
    }
    for (let x = mx - rx - 5; x <= mx + rx + 5; x++) {
      const ex = (x - mx) / rx, top = Math.abs(ex) <= 1 ? cy + Math.round(ry * Math.sqrt(1 - ex * ex)) : cy + 1;
      const h = hem + Math.round(Math.abs(Math.sin((x - mx) * .26)) * 2);
      for (let y = top; y <= h; y++) {
        const k = (y - cy) / (hem - cy), lim = rx + k * 5; if (Math.abs(x - mx) > lim) continue;
        const fold = Math.sin((x - mx) * .31 + Math.sin(x * .07) * 1.2), edge = Math.abs(x - mx) / lim;
        let c = ramp(CLOTH, .52 + fold * .2 - edge ** 3 * .45 - k * .12 + (x < mx ? .06 : -.04), x, y);
        if (y - top < 2) c = y - top < 1 ? GOLD[2] : GOLD[0];
        else if (h - y < 3) c = h - y < 1 ? GOLD[0] : (x & 1 ? GOLD[2] : GOLD[1]);
        else { const sx = (x - mx + 600) % 18, sy = (y - cy + (Math.floor((x - mx + 600) / 18) & 1) * 7) % 14; if ((sx === 9 && Math.abs(sy - 7) <= 1) || (sy === 7 && Math.abs(sx - 9) <= 1)) c = sx === 9 && sy === 7 ? GOLD[2] : mix(c, GOLD[1], .7); }
        putT(A, x, y, c);
      }
      if (((x - mx + 600) % 9) === 4 && Math.abs(x - mx) < rx + 4) { putT(A, x, h + 1, GOLD[1]); putT(A, x, h + 2, GOLD[2]); putT(A, x, h + 3, GOLD[1]); putT(A, x, h + 4, GOLD[0]); }
    }
    // 바닥 그림자
    for (let y = hem + 2; y <= hem + 8; y++) for (let x = mx - rx - 6; x <= mx + rx + 6; x++) { const e = Math.hypot((x - mx) / (rx + 6), (y - hem - 3) / 5); if (e < 1 && !A[y * W + x] && bay(x, y) < .6 - e * .4) BG[y * W + x] = mul(BG[y * W + x], .5); }
    const idx = []; for (let i = 0; i < A.length; i++) if (A[i]) idx.push(i); FGI = Int32Array.from(idx);
  }

  /* ---------- 매 프레임: 등 줄·촛불·고양이·먼지 ---------- */
  function drawLanterns() {
    const n = Math.ceil(W / 34) + 2, sag = 16, y0 = 4;
    const yAt = x => y0 + sag * (1 - ((x - mx) / (W * .62)) ** 2) + Math.sin(T * .8 + x * .02);
    for (let x = 0; x < W; x++) { const y = yAt(x); put(x, y, HX('#3a2a30')); }
    const COL = [[HX('#ffcf70'), [255, 190, 90]], [HX('#ff8aa8'), [255, 120, 150]], [HX('#b890ff'), [170, 120, 255]]];
    for (let i = -Math.ceil(n / 2); i <= Math.ceil(n / 2); i++) {
      const x = Math.round(mx + i * 34 + 17), y = Math.round(yAt(x)) + 1; if (x < -4 || x > W + 4) continue;
      const [c, l] = COL[(i + 99) % 3], fl = .8 + Math.sin(T * 7 + i * 2.1) * .1 + Math.sin(T * 13 + i) * .06, sw = Math.round(Math.sin(T * 1.3 + i) * .8);
      glow(x + sw, y + 5, 11, l, .32 * fl);
      put(x + sw, y, HX('#2a1a20')); for (let yy = 1; yy < 8; yy++) { const w = yy === 1 || yy === 7 ? 1 : 2; for (let xx = -w; xx <= w; xx++) put(x + sw + xx, y + yy, yy === 1 || yy === 7 ? HX('#3a2420') : xx === -w ? mul(c, 1.15) : xx === w ? mul(c, .7) : c); }
      put(x + sw, y + 8, HX('#3a2420'));
    }
  }
  function glow(x, y, r, l, k) {   // 디더 빛: 둘레 픽셀에 고리 단으로 더함
    const r2 = r * r;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const d2 = (xx - x) ** 2 + (yy - y) ** 2; if (d2 > r2) continue;
      const f = (1 - Math.sqrt(d2) / r) ** 2 * k, q = Math.floor(f * 6 + bay(xx, yy)) / 6; if (q <= 0) continue;
      addL(xx, yy, l[0] * q, l[1] * q, l[2] * q);
    }
  }
  function drawCandles() {
    const bx = mx - 104, by = my + 34; if (bx < 4) return;
    for (const [dx, h, ph] of [[-7, 9, 0], [0, 14, 1.7], [7, 7, 3.1]]) {
      const x = bx + dx, y = by - 15 - h, fl = Math.sin(T * 11 + ph) + Math.sin(T * 17 + ph * 2) * .5, lean = fl > .9 ? 1 : fl < -.9 ? -1 : 0;
      glow(x, y - 2, 13, [255, 170, 80], .3 + fl * .03);
      put(x, y, HX('#3a2a20')); put(x + lean, y - 1, HX('#ff9a30')); put(x, y - 1, HX('#fff0a0')); put(x + lean, y - 2, HX('#ffd060')); put(x + lean, y - 3, fl > 0 ? HX('#ff8a20') : HX('#ffc040')); if (fl > .3) put(x + lean, y - 4, HX('#c05010'));
    }
  }
  function drawCat() {
    const cx = mx + 104, cy = my + 32 - Math.round(CAT.jump); if (cx > W - 4) return;
    const BK = HX('#0e0a12'), HI = HX('#2e2438'), EYEC = HX('#ffd65a');
    for (let y = -7; y <= 0; y++) for (let x = -6; x <= 6; x++) { const e = Math.hypot(x / 6, (y + 3) / 5); if (e <= 1) put(cx + x, cy + y, x < -3 && y < -3 ? HI : BK); }
    for (let y = -14; y <= -7; y++) for (let x = -4; x <= 4; x++) { const e = Math.hypot(x / 4.3, (y + 10.5) / 3.8); if (e <= 1) put(cx + x, cy + y, x < -2 && y < -11 ? HI : BK); }
    for (const s of [-1, 1]) { put(cx + s * 3, cy - 15, BK); put(cx + s * 3, cy - 16, BK); put(cx + s * 2, cy - 15, BK); put(cx + s * 3, cy - 15, s < 0 ? HX('#4a2a3a') : BK); }
    CAT.blink -= 1 / 60;
    const open = CAT.blink > .15 || CAT.jump > 1;
    if (CAT.blink < 0) CAT.blink = 2.5 + hash(T * 10 | 0, 3) * 4;
    for (const s of [-2, 1]) { if (open) { put(cx + s, cy - 11, EYEC); put(cx + s + 1, cy - 11, CAT.jump > 1 ? EYEC : HX('#7a5a10')); } else { put(cx + s, cy - 10, HX('#3a3040')); put(cx + s + 1, cy - 10, HX('#3a3040')); } }
    put(cx, cy - 9, HX('#c07080'));
    const sw = Math.sin(T * 1.7) * 3 + (CAT.jump > 0 ? 3 : 0);
    for (let i = 0; i < 12; i++) { const t = i / 11, x = cx + 5 + t * 6, y = cy - 1 - t * 9 + Math.sin(t * 3 + T * 1.7) * 1.5, xx = x + sw * t * t; put(xx, y, BK); put(xx + 1, y, BK); }
  }
  function motesTick(dt, spinK) {
    if (!MOTES.length) for (let i = 0; i < 26; i++) MOTES.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), vx: 0, vy: 0 });
    const ox = mx, oy = my - 16 - O.lev;
    for (const m of MOTES) {
      m.vx += (Math.sin(T * .7 + m.s * 9) * 2 - m.vx) * dt; m.vy += (-1.5 - m.s - m.vy) * dt;
      if (spinK > 0) {
        const dx = ox - m.x, dy = oy - m.y, d = Math.hypot(dx, dy) || 1;
        m.vx += (dx / d * 60 + -dy / d * 50) * spinK * dt; m.vy += (dy / d * 60 + dx / d * 50) * spinK * dt;
        if (d < 10) { m.x = Math.random() < .5 ? -2 : W + 2; m.y = Math.random() * H; m.vx = m.vy = 0; }
      }
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y < -3) { m.y = H + 2; m.x = Math.random() * W; }
      if (m.x < -5 || m.x > W + 5) { m.x = (m.x + W) % W; }
      const tw = Math.sin(T * (1.5 + m.s * 2) + m.s * 20);
      if (tw > -.4) put(m.x, m.y, tw > .7 ? HX('#e8dcff') : HX('#7a6a9a'));
    }
  }

  /* ---------- 미미 ---------- */
  function face(hx, hy) {
    const md = M.mood, blink = M.blink < .12;
    // 얼굴
    for (let y = hy - 9; y <= hy + 9; y++) {
      const e = (y - hy) / 9.5; let hw = 8.3 * Math.sqrt(Math.max(0, 1 - e * e)); if (y > hy + 3) hw *= 1 - (y - hy - 3) * .055;
      for (let x = Math.round(hx - hw); x <= Math.round(hx + hw); x++) { const u = (x - hx) / (hw + .01); put(x, y, ramp(SKIN, .78 - u * .32 - Math.max(0, e) * .25, x, y)); }
    }
    const ex = [hx - 5, hx + 2], ey = hy + 1;
    const closed = md === 'focus' || (blink && md !== 'shock' && md !== 'wow');
    for (let s = 0; s < 2; s++) {
      const x = ex[s];
      if (md === 'wink' && s === 1 || md === 'happy') { put(x - 1, ey + 1, EYE); put(x, ey, EYE); put(x + 1, ey, EYE); put(x + 2, ey + 1, EYE); continue; }   // ^ 감은 웃음
      if (closed) { put(x, ey + 2, EYE); put(x + 1, ey + 2, EYE); put(x - 1, ey + 1, mul(EYE, 1.6)); put(x + 2, ey + 1, mul(EYE, 1.6)); continue; }
      const tall = md === 'shock' || md === 'wow' ? 4 : 3, y0 = ey - (tall - 3);
      for (let y = 0; y < tall; y++) { put(x, y0 + y, EYE); put(x + 1, y0 + y, EYE); }
      put(x, y0, WHITE); if (md === 'shock') put(x + 1, y0 + tall - 1, HX('#5a3a70'));
      put(x - 1, y0, EYE); put(x + 2, y0, EYE);   // 속눈썹
    }
    // 눈썹
    const by = md === 'shock' || md === 'wow' ? ey - 4 : md === 'sad' ? ey - 2 : ey - 3;
    for (let s = 0; s < 2; s++) { const x = ex[s]; put(x, by + (md === 'sad' ? (s ? 0 : 1) : 0), HAIR[1]); put(x + 1, by + (md === 'sad' ? (s ? 1 : 0) : 0), HAIR[1]); }
    put(hx - 1, hy + 4, SKIN[1]);   // 코
    for (const x of [hx - 7, hx - 6, hx + 4, hx + 5]) if ((x + hy) & 1 || md === 'shock' || md === 'wow') put(x, hy + 4, BLUSH);
    const mY = hy + 6, mX = hx - 1;
    if (md === 'shock') { for (let y = 0; y < 3; y++) for (let x = -1; x <= 1; x++) put(mX + x, mY + y - 1, y === 2 && x === 0 ? HX('#e07080') : MOUTH); }
    else if (md === 'wow' || md === 'focus' && Math.sin(T * 9) > 0) { put(mX, mY, MOUTH); put(mX + 1, mY, MOUTH); put(mX, mY + 1, MOUTH); put(mX + 1, mY + 1, MOUTH); }
    else if (md === 'sad') { put(mX - 1, mY + 1, MOUTH); put(mX, mY, MOUTH); put(mX + 1, mY, MOUTH); put(mX + 2, mY + 1, MOUTH); }
    else { put(mX - 1, mY - 1, MOUTH); put(mX, mY, MOUTH); put(mX + 1, mY, MOUTH); put(mX + 2, mY - 1, MOUTH); if (md === 'happy' || md === 'wink') { put(mX, mY + 1, HX('#e07080')); put(mX + 1, mY + 1, HX('#e07080')); } }
  }
  function mimiBody() {
    const bob = Math.round(Math.sin(T * 1.6) * .6) - Math.round(M.jump), hx = mx + Math.round(Math.sin(M.shakeHead * 30) * M.shakeHead * 4), hy = my - 60 + bob;
    M.hx = hx; M.hy = hy;
    // 뒷머리
    for (let y = hy - 10; y <= hy + 27; y++) {
      let hw = y < hy + 2 ? 12.5 * Math.sqrt(Math.max(0, 1 - ((y - hy - 2) / 12.5) ** 2)) : 12.5 + (y - hy - 2) * .08;
      for (let x = Math.round(hx - hw); x <= Math.round(hx + hw); x++) {
        if (y > hy + 21 && hash(x, 3) * 6 < y - hy - 21) continue;
        const u = (x - hx) / hw, strand = ((x * 3 + (y >> 1)) % 7) === 0;
        put(x, y, strand && u < .4 ? HAIR[3] : ramp(HAIR, .62 - u * .3, x, y));
      }
    }
    // 몸(가운)
    const y0 = hy + 12;
    for (let y = y0; y <= my + 2; y++) {
      const dy = y - y0, hw = dy < 4 ? 8 + dy * 1.3 : 13.2 + (dy - 4) * .16;
      for (let x = Math.round(hx - hw); x <= Math.round(hx + hw); x++) {
        const u = (x - hx) / hw; let c = ramp(ROBE, .56 - u * .3 - dy * .006 - (Math.abs(u) > .88 ? .22 : 0), x, y);
        if (dy > 12 && ((x - hx + 70) % 7) === 3) c = mul(c, .8);
        put(x, y, c);
      }
    }
    for (let y = hy + 8; y < y0 + 3; y++) for (let x = hx - 2; x <= hx + 2; x++) put(x, y, x > hx ? SKIN[1] : SKIN[2]);   // 목
    for (let i = 0; i <= 11; i++) {   // V 깃: 안은 어두운 속옷, 가장자리 금실
      const y = y0 + i, w = Math.round(6.5 - i * .58);
      for (let x = hx - w; x <= hx + w; x++) put(x, y, i < 3 ? SKIN[1] : UND);
      put(hx - w - 1, y, GOLD[2]); put(hx + w + 1, y, GOLD[1]);
    }
    for (let i = 1; i < 9; i += 2) { put(hx - 6 + i * .6, y0 + i, GOLD[1]); put(hx + 6 - i * .6, y0 + i, GOLD[1]); }
    { const py = y0 + 10; put(hx, py, GOLD[3]); put(hx - 1, py + 1, GOLD[2]); put(hx, py + 2, HX('#b8f0ff')); put(hx + 1, py + 1, GOLD[2]); put(hx, py + 1, HX('#6ad0ff')); }   // 목걸이 보석
    for (const [dx, dy] of [[-10, 20], [9, 26], [-6, 31]]) { put(hx + dx, y0 + dy, GOLD[1]); put(hx + dx + 1, y0 + dy, GOLD[0]); put(hx + dx - 1, y0 + dy, GOLD[0]); put(hx + dx, y0 + dy - 1, GOLD[0]); put(hx + dx, y0 + dy + 1, GOLD[0]); }
    face(hx, hy);
    // 앞머리·옆머리
    const BANG = [3, 4, 5, 6, 5, 4, 6, 7, 5, 3, 2, 4, 6, 5, 7, 6, 4, 5, 6, 5, 3];
    for (let i = 0; i < BANG.length; i++) { const x = hx - 10 + i; for (let y = 0; y < BANG[i]; y++) put(x, hy - 9 + y, y === 0 || (i % 5 === 1 && y < 3) ? HAIR[3] : y === BANG[i] - 1 ? HAIR[1] : HAIR[2]); }
    for (const s of [-1, 1]) for (let y = hy - 4; y <= hy + 24; y++) { const k = (y - hy + 4) / 28, x0 = hx + s * (9 + k * 4); for (let w = 0; w < 4 - k * 1.5; w++) put(x0 + s * w * -1 + (s > 0 ? 0 : 0), y, w === 0 ? HAIR[1] : ((y + w) % 5 ? HAIR[2] : HAIR[3])); }
    for (const s of [-1, 1]) { const x = hx + s * 9, y = hy + 5; put(x, y, GOLD[3]); put(x, y + 1, GOLD[2]); put(x - 1 * s, y + 2, GOLD[2]); put(x, y + 3, GOLD[1]); put(x + s, y + 2, GOLD[2]); }   // 금 귀고리
    // 모자: 챙 → 뾰족 원뿔(끝이 오른쪽으로 꺾임) → 금띠·초승달 장식 → 반짝이는 별
    const hj = Math.round(M.hatJ), cy = hy - 9 - hj;
    for (let y = cy - 5; y <= cy + 5; y++) for (let x = hx - 25; x <= hx + 25; x++) {
      const e = ((x - hx) / 24.5) ** 2 + ((y - cy) / 4.6) ** 2; if (e > 1) continue;
      put(x, y, e > .78 ? HAT[0] : y < cy ? ramp(HAT, .38 - (x - hx) / 60, x, y) : ramp(HAT, .7 - (x - hx) / 50 - (y - cy) * .05, x, y));
    }
    const base = cy - 2, tip = hy - 48 - hj, sw = Math.sin(T * 1.3) * 1.4;
    for (let y = base; y >= tip; y--) {
      const t = (base - y) / (base - tip), c0 = hx + 1 + 3 * t + 13 * t ** 4 + sw * t ** 3, hw = 11.8 * Math.pow(1 - t, 1.05) + .5;
      for (let x = Math.round(c0 - hw); x <= Math.round(c0 + hw); x++) { const u = (x - (c0 - hw)) / (2 * hw + .01); put(x, y, u > .93 && hw > 2 ? HAT[0] : ramp(HAT, .95 - u * .75 - t * .1, x, y)); }
    }
    for (let x = hx - 12; x <= hx + 13; x++) { put(x, base, GOLD[1]); put(x, base - 1, x < hx + 4 ? GOLD[3] : GOLD[2]); put(x, base - 2, GOLD[1]); }
    { const x = hx + 5, y = base - 1; put(x, y - 2, GOLD[4]); put(x - 1, y - 1, GOLD[4]); put(x - 1, y, GOLD[3]); put(x - 1, y + 1, GOLD[3]); put(x, y + 2, GOLD[2]); }
    [[.32, -3], [.55, 2], [.74, -1]].forEach(([t, du], i) => {
      const y = Math.round(base - t * (base - tip)), x = Math.round(hx + 1 + 3 * t + 13 * t ** 4 + sw * t ** 3 + du);
      const tw = Math.sin(T * 2.6 + i * 2) > .6; star4(x, y, tw ? 2 : 1, GOLD[2], GOLD[4]);
    });
  }
  // 팔: 어깨에서 손까지 넓은 소매(밖으로 처진 굽은 줄), 금빛 소맷부리, 손
  function arm(s) {
    const hx = M.hx, hy = M.hy, h = M.hand[s === -1 ? 0 : 1]; if (!h) return;
    const Sx = hx + s * 12, Sy = hy + 15, Ex = Sx + s * (6 + Math.abs(h.x - Sx) * .3), Ey = Math.max(Sy + 4, (Sy + h.y) / 2 + 3);
    const pts = [];
    for (let i = 0; i <= 36; i++) { const t = i / 36, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; pts.push([a * Sx + b * Ex + c * h.x, a * Sy + b * Ey + c * h.y, t]); }
    for (const [x, y, t] of pts) if (t < .9) disk(x, y, 3.7 + t * 2.4, OUT);
    for (const [x, y, t] of pts) if (t < .9) { const r = 2.5 + t * 2.4; for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) { const dx = xx + .5 - x, dy = yy + .5 - y; if (dx * dx + dy * dy > r * r) continue; put(xx, yy, t > .82 ? (dy < 0 ? GOLD[3] : GOLD[1]) : ramp(ROBE, .8 - dy / r * .22 - s * .07 - t * .12, xx, yy)); } }
    // 손
    const x = Math.round(h.x), y = Math.round(h.y), open = h.open;
    for (let yy = -2; yy <= 2; yy++) for (let xx = -3; xx <= 3; xx++) { const m = Math.abs(xx) * .8 + Math.abs(yy); if (m > 3.3) continue; put(x + xx, y + yy, m > 2.6 || yy === 2 ? SKIN[1] : ramp(SKIN, .85 - xx * s * .05 - yy * .06, x + xx, y + yy)); }
    if (open) { for (const fx of [-2, 0, 2]) { put(x + fx, y - 3, SKIN[2]); put(x + fx, y - 4, SKIN[3]); } put(x - s * 3, y - 1, SKIN[2]); }
    else { put(x - s * 3, y, SKIN[2]); put(x + s * 2, y + 3, SKIN[1]); }
  }
  function handGoal(dt) {
    const ox = mx, oy = my - 16 - O.lev, hx = M.hx ?? mx, hy = M.hy ?? my - 60;
    let L, R, rate = 10;
    const st = pull && !pull.shown ? 'spin' : M.mood;
    if (st === 'spin') { const a = O.spin, rxx = 17, ryy = 6; L = { x: ox + Math.cos(a) * rxx, y: oy - 1 + Math.sin(a) * ryy, open: true, front: Math.sin(a) > 0 }; R = { x: ox + Math.cos(a + Math.PI) * rxx, y: oy - 1 + Math.sin(a + Math.PI) * ryy, open: true, front: Math.sin(a + Math.PI) > 0 }; rate = 30; }
    else if (st === 'shock') { const w = Math.sin(T * 18) * 1.5; L = { x: hx - 23, y: hy - 2 + w, open: true }; R = { x: hx + 23, y: hy - 2 - w, open: true }; rate = 14; }
    else if (st === 'wow') { L = { x: hx - 20, y: hy + 8, open: true }; R = { x: hx + 20, y: hy + 8, open: true }; }
    else if (st === 'happy' || st === 'wink') { L = { x: ox - 16, y: oy + 2, open: true }; R = { x: ox + 16, y: oy + 2, open: true }; }
    else if (st === 'sad') { L = { x: hx - 5, y: hy + 24 }; R = { x: hx + 5, y: hy + 24 }; }
    else { const wv = (T % 7) > 5.6 ? Math.sin((T % 7 - 5.6) * 9) : 0; L = { x: ox - 21, y: my - 3 - Math.abs(wv) * 4 }; R = { x: ox + 21 + wv * 2, y: my - 3 - Math.abs(wv) * 7, open: !!wv }; }
    for (const [i, g] of [[0, L], [1, R]]) {
      const h = M.hand[i];
      if (!h) { M.hand[i] = { ...g }; continue; }
      const k = 1 - Math.exp(-rate * dt); h.x += (g.x - h.x) * k; h.y += (g.y - h.y) * k; h.open = g.open; h.front = g.front ?? true;
    }
  }

  /* ---------- 구슬 ---------- */
  function orb() {
    const ox = mx, oy = my - 16 - Math.round(O.lev), R = 12, pl = TIER[O.tier].orb;
    // 받침: 금빛 발톱 셋
    for (let x = -7; x <= 7; x++) for (let y = -2; y <= 2; y++) if ((x / 7.5) ** 2 + (y / 2.5) ** 2 <= 1) put(ox + x, my - 1 + y, y < 0 ? GOLD[3] : y > 0 ? GOLD[0] : GOLD[2]);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { put(ox + s * (5 + (i > 3 ? 1 : 0)), my - 3 - i, i > 4 ? GOLD[3] : s < 0 ? GOLD[2] : GOLD[1]); }
    // 그림자 (떠 있으면 받침 위에 옅게)
    const wl = O.white > 0;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d2 = x * x + y * y; if (d2 > R * R + R * .6) continue;
      const n = Math.sqrt(d2) / R, X = ox + x, Y = oy + y;
      if (n > .94) { put(X, Y, wl ? WHITE : mul(pl[0], .8)); continue; }
      const th = Math.atan2(y, x), sw = Math.sin(th * 3 - n * 7 + O.spin * 1.6) * (1 - n * .5), core = (1 - n) ** 2;
      let f = .3 + sw * .26 + core * (.5 + O.I * .25) + O.pulse * .4 - n ** 4 * .35;
      put(X, Y, wl ? (bay(X, Y) < .6 ? WHITE : pl[4]) : ramp(pl, cl01(f), X, Y));
    }
    if (!wl) for (let i = 0; i < 6; i++) { const a = O.spin * (.7 + i * .17) + i * 2.1, r = R * (.25 + (i % 3) * .22); put(ox + Math.cos(a) * r, oy + Math.sin(a) * r * .8, pl[4]); }
    // 유리 반짝임
    put(ox - 6, oy - 7, WHITE); put(ox - 5, oy - 7, WHITE); put(ox - 6, oy - 6, WHITE); put(ox - 7, oy - 5, pl[4]); put(ox - 3, oy - 8, pl[4]);
    for (let i = 0; i < 5; i++) put(ox + 3 + i, oy + 8 - (i > 2 ? i - 2 : 0), pl[3]);
  }

  /* ---------- 빛·어둠 ---------- */
  function lightPass() {
    const ox = mx, oy = my - 16 - O.lev, l = TIER[O.tier].lit, I = O.I + O.pulse * .8;
    if (I > .02) {
      const R = 46 + I * 34, r2 = R * R, k = Math.min(1.3, I) * .42;
      for (let y = Math.max(0, Math.floor(oy - R)); y <= Math.min(H - 1, oy + R); y++) for (let x = Math.max(0, Math.floor(ox - R)); x <= Math.min(W - 1, ox + R); x++) {
        const d2 = (x - ox) ** 2 + (y - oy) ** 2; if (d2 > r2 || d2 < 150) continue;
        const f = (1 - Math.sqrt(d2) / R) ** 2 * k, q = Math.floor(f * 6 + bay(x, y)) / 6; if (q <= 0) continue;
        const i = y * W + x, c = B[i]; B[i] = P(cap(R_(c) + l[0] * q), cap(G_(c) + l[1] * q), cap(B_(c) + l[2] * q));
      }
    }
    if (item && item.glow > 0) glow(item.x, item.y, 22 + item.tier * 5, TIER[item.tier].lit, item.glow * .3);
  }
  function darkPass() {
    if (dark < .02) return;
    for (let i = 0; i < B.length; i++) {
      const v = DV[i] * dark; if (v < .03) continue;
      const x = i % W, y = (i / W) | 0, q = Math.floor(v * 4 + bay(x, y)) / 4; if (q <= 0) continue;
      const c = B[i], m = 1 - q * .85; B[i] = P(R_(c) * m, G_(c) * m, B_(c) * m * 1.05);
    }
  }

  /* ---------- pixelfx를 판에 ---------- */
  const NO_ACTOR = { x: 0, y: 0, mask: { w: 1, h: 1, data: [0] } };
  function fx(name, x, y, o = {}) {
    const L = window.PFXLIB && PFXLIB.fx[name] ? PFXLIB : window.PFXUI && PFXUI.fx[name] ? PFXUI : null; if (!L) return null;
    const mod = L.fx[name], [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin || [w / 2, h / 2];
    let inst;
    try { inst = L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, light: o.light ?? .85, actor: NO_ACTOR, ...(o.palette ? { palette: o.palette } : {}), ...(o.opts || {}) }); } catch (e) { console.warn('gacha fx', name, e); return null; }
    const e = { L, inst, f: L.createFrame(w, h, 0, 0), w, h, ox, oy, x, y, t: 0, life: o.life ?? null, hard: (o.life ?? mod.meta.duration ?? 3) + 1.5, delay: o.delay || 0, front: !!o.front, drawn: -1, ride: o.ride || null, k: o.k || 1 };
    FX.push(e); return e;
  }
  function fxTick(dt) {
    for (const e of FX) { if (e.delay > 0) { e.delay -= dt; continue; } e.t += dt; e.inst.update(dt); if (e.life != null && e.t >= e.life && !e.stopped) { e.inst.stop(); e.stopped = true; } }
    for (let i = FX.length - 1; i >= 0; i--) if (FX[i].inst.done() || FX[i].t > FX[i].hard) FX.splice(i, 1);
  }
  function fxDraw(front) {
    for (const e of FX) {
      if (e.delay > 0 || e.front !== front) continue;
      if (e.drawn < 0 || e.t - e.drawn >= 1 / 30 || e.t < e.drawn) { e.L.clearFrame(e.f); e.inst.draw(e.f); e.drawn = e.t; }
      const Cc = e.f.color, Lt = e.f.light, w = e.w, k = e.k, inv = 1 / k, x0 = Math.round((e.ride ? e.ride.x : e.x) - e.ox * k), y0 = Math.round((e.ride ? e.ride.y : e.y) - e.oy * k);
      const xa = Math.max(0, x0), xb = Math.min(W - 1, x0 + Math.ceil(w * k) - 1), ya = Math.max(0, y0), yb = Math.min(H - 1, y0 + Math.ceil(e.h * k) - 1);
      for (let y = ya; y <= yb; y++) {
        const row = Math.min(e.h - 1, ((y - y0) * inv) | 0) * w, pr = y * W;
        for (let x = xa; x <= xb; x++) {
          const n = row + Math.min(w - 1, ((x - x0) * inv) | 0), c = Cc[n], l = Lt[n] & 0xfcfcfc; if (!c && !l) continue;
          const pi = pr + x; let d = B[pi]; const ca = c >>> 24;
          if (ca === 255) d = c; else if (ca) { const a = ca / 255, b1 = 1 - a; d = P((c & 255) * a + (d & 255) * b1, ((c >>> 8) & 255) * a + ((d >>> 8) & 255) * b1, ((c >>> 16) & 255) * a + ((d >>> 16) & 255) * b1); }
          if (l) d = P(cap((d & 255) + (l & 255)), cap(((d >>> 8) & 255) + ((l >>> 8) & 255)), cap(((d >>> 16) & 255) + ((l >>> 16) & 255)));
          B[pi] = d;
        }
      }
    }
  }
  /* ---------- 내 알갱이: 별 반짝·불티·금화 ---------- */
  function burst(n, x, y, tier, sp = 60, kind = 'star') {
    const pl = TIER[tier].orb;
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random() * .9); PT.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .3, t: 0, life: .6 + Math.random() * .7, c: pl[3 + (Math.random() < .4 ? 1 : 0)], k: kind, g: kind === 'coin' ? 120 : 30 }); }
  }
  function ptTick(dt) {
    for (const p of PT) { p.t += dt; p.vx *= Math.pow(.2, dt); p.vy = p.vy * Math.pow(.35, dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = PT.length - 1; i >= 0; i--) if (PT[i].t > PT[i].life || PT[i].y > H + 4) PT.splice(i, 1);
    for (const p of PT) {
      const k = 1 - p.t / p.life;
      if (p.k === 'coin') { const s = Math.abs(Math.sin(p.t * 9 + p.life * 10)); put(p.x, p.y, GOLD[3]); if (s > .4) put(p.x + 1, p.y, GOLD[2]); put(p.x, p.y + 1, GOLD[1]); if (s > .9) put(p.x, p.y - 1, WHITE); }
      else if (k > .5) star4(p.x, p.y, k > .8 ? 2 : 1, p.c, WHITE);
      else if (bay(p.x | 0, p.y | 0) < k * 2) put(p.x, p.y, p.c);
    }
  }

  /* ---------- 아이템: 구슬에서 솟아 빙글 돌다 멈춤 ---------- */
  function itemPix(it) {
    const Pp = iconPixels(it.base), px = [], mask = [];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const q = Pp[y] && Pp[y][x]; mask.push(!!q); px.push(q ? P(q[0], q[1], q[2]) : 0); }
    return { px, mask };
  }
  function drawItem() {
    if (!item) return;
    const I = item, sc = I.out != null ? Math.max(0, 1 - I.out / .25) : 1; if (sc <= 0) return;
    const s = Math.cos(I.rot) * sc, cx = I.x, cy = I.y, edge = TIER[I.tier].orb[4], back = Math.cos(I.rot) < 0;
    // 등급 빛살 (에픽 이상): 아이템 뒤에서 천천히 돎
    if (I.tier >= 3 && I.rays > 0) {
      const R = I.tier === 4 ? 58 : 40, l = TIER[I.tier].lit, nr = I.tier === 4 ? 12 : 8;
      for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(H - 1, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(W - 1, cx + R); x++) {
        const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy); if (d > R || d < 6) continue;
        const a = Math.atan2(dy, dx), v = Math.sin(a * nr + T * (I.tier === 4 ? .9 : .6)); if (v < .55) continue;
        const f = (1 - d / R) * (v - .55) / .45 * I.rays * .7, q = Math.floor(f * 4 + bay(x, y)) / 4; if (q <= 0) continue;
        addL(x, y, l[0] * q, l[1] * q, l[2] * q);
      }
    }
    const A = Math.abs(s), w = Math.max(.6, 16 * A), x0 = Math.round(cx - w), x1 = Math.round(cx + w), y0 = Math.round(cy - 16 * sc);
    const hs = Math.max(1, Math.round(32 * sc));
    // 테두리 먼저(한 칸 바깥), 그다음 그림
    for (let pass = 0; pass < 2; pass++) for (let yy = 0; yy < hs; yy++) {
      const v = Math.min(31, (yy / sc) | 0);
      for (let x = x0; x <= x1; x++) {
        let u = Math.floor((x - cx) / (s || 1e-3) + 16); if (u < 0 || u > 31) continue;
        if (!I.pix.mask[v * 32 + u]) continue;
        if (pass === 0) { put(x - 1, y0 + yy, edge); put(x + 1, y0 + yy, edge); put(x, y0 + yy - 1, edge); put(x, y0 + yy + 1, edge); }
        else put(x, y0 + yy, back ? mul(I.pix.px[v * 32 + u], .45) : A < .25 ? mix(I.pix.px[v * 32 + u], WHITE, .5) : I.pix.px[v * 32 + u]);
      }
    }
  }

  /* ---------- 뽑기 ---------- */
  function pullNow() {
    if (!GA.on || (trans && trans.dir < 0)) return;
    if (pull && !pull.shown) { skip(); return; }
    if (pull && !pull.free) return;
    const r = luckDraw(kind);
    if (r.why) {
      sound('ga_fail'); M.mood = 'sad'; M.moodT = 2.2; M.shakeHead = .6;
      say(r.why === 'bag' ? LINES.bag : LINES.gold(r.short)); GA.refresh(); return;
    }
    const it = r.it, tier = Math.max(1, Math.min(4, it.rarity));
    if (item) item.out = 0;
    const tS = s => 1.15 + (s - 1) * .62, tH = tS(tier) + (tier >= 3 ? .5 : .38), tR = tier >= 3 ? tH + .55 : tH;
    pull = { it, tier, t: 0, tR, shown: false, free: false, ev: [] };
    for (let s = 1; s <= tier; s++) pull.ev.push([tS(s), () => stepTo(s, tier)]);
    if (tier >= 3) pull.ev.push([tH, () => { fx('implosion', mx, my - 16 - O.lev, { palette: TIER[tier].fx, k: tier === 4 ? .85 : .6 }); sound('ga_suck'); M.mood = 'wow'; }]);
    pull.ev.push([tR, reveal]);
    M.mood = 'focus'; M.moodT = 99; O.tier = 0; O.pulse = .4;
    fx('rune-circle', mx, my - 2, { palette: TIER[0].fx, life: tR });
    pull.charge = fx('spell-charge', mx - 13, my - 16 + 28, { palette: TIER[0].fx, life: tR, light: .7 });
    if (pull.charge) pull.charge.ride = { get x() { return mx - 13; }, get y() { return my - 16 - O.lev + 28; } };
    sound('ga_spin'); say(pickOne(LINES.spin), 2); banner(false); root.querySelector('.gres').classList.add('old'); GA.refresh();
  }
  function stepTo(s, tier) {
    O.tier = s; O.white = .07; O.pulse = .7 + s * .12; shake = Math.max(shake, s >= 3 ? s * .35 : 0);
    if (!pull.skipping) sound('ga_step' + s);
    burst(5 + s * 3, mx, my - 16 - O.lev, s, 40 + s * 12);
    if (pull.charge) { pull.charge.inst.stop(); pull.charge.stopped = true; }
    if (s < tier || s === 4) {
      pull.charge = fx('spell-charge', mx - 13, my - 16 + 28, { palette: TIER[s].fx, life: pull.tR - pull.t, light: .7 });
      if (pull.charge) pull.charge.ride = { get x() { return mx - 13; }, get y() { return my - 16 - O.lev + 28; } };
    }
    if (s === 3) { darkTo = .4; if (tier > 3 || !pull.skipping) say(pickOne(LINES.up3), 1.4); }
    if (s === 4) { darkTo = .72; CAT.jump = 8; say(pickOne(LINES.up4), 1.4); }
  }
  function skip() {
    if (!pull || pull.shown) return;
    pull.skipping = true;
    for (const [t, f] of pull.ev) if (t > pull.t && f !== reveal) f();
    pull.ev = pull.ev.filter(([, f]) => f === reveal); pull.t = pull.tR - .001;
  }
  function reveal() {
    const P0 = pull, it = P0.it, tier = P0.tier, ox = mx, oy = my - 16 - O.lev;
    P0.shown = true; O.tier = tier; O.white = .12; O.pulse = 1.4;
    item = { it, tier, pix: itemPix(it), x: ox, y: oy, rot: 0, t: 0, glow: 1, rays: 0, spins: tier >= 3 ? 3 : tier === 2 ? 2 : 1 };
    flash = [0, .35, .5, .75, 1][tier]; flashC = TIER[tier].orb[4]; shake = Math.max(shake, [0, .6, 1, 2.2, 4][tier]);
    darkTo = [0, 0, .12, .32, .45][tier];
    const fp = TIER[tier].fx;
    fx('mana-burst', ox, oy + 41, { palette: fp });
    burst(8 + tier * 7, ox, oy, tier, 70 + tier * 20);
    if (tier >= 2) fx('rune-circle', mx, my - 2, { palette: fp, life: 1.6 });
    if (tier >= 3) { fx('star-fall', ox + 30, my + 2, { palette: fp, delay: .15 }); fx('level-up', ox, my - 50, { palette: fp, delay: .25, light: .55, opts: { text: tier === 4 ? 'LEGENDARY!' : 'EPIC!' }, front: true }); }
    if (tier === 4) {
      fx('holy-pillar', ox, oy + 6, { palette: fp });
      fx('feather-burst', ox, oy - 30, { palette: fp, delay: .55, k: .8 });
      fx('star-fall', ox - 60, my + 10, { palette: fp, delay: .45 });
      for (let i = 0; i < 40; i++) PT.push({ x: mx + (Math.random() - .5) * 220, y: -10 - Math.random() * 80, vx: (Math.random() - .5) * 10, vy: 20 + Math.random() * 30, t: 0, life: 3 + Math.random(), c: GOLD[3], k: 'coin', g: 70 });
      CAT.jump = 10; M.hatJ = 6;
    }
    sound('ga_r' + tier);
    M.mood = ['smile', 'wink', 'happy', 'wow', 'shock'][tier]; M.moodT = tier === 4 ? 4 : 3; M.jump = tier >= 3 ? 3 : 0;
    say(pickOne(LINES['r' + tier]) + (isSet(it) ? ' 게다가 세트 장비예요!' : ''), 3.5);
    setTimeout(() => { if (item && item.it === it) { banner(true); showCard(); } }, 380);
  }

  /* ---------- 매 프레임 ---------- */
  function tick(dt) {
    T += dt;
    if (trans) { trans.t += dt; if (trans.dir > 0 && trans.t > .62) { trans = null; GA.cover = true; root.classList.add('ui'); if (!sayT) say(pickOne(NPC_TALK.luck), 3); } else if (trans && trans.dir < 0 && trans.t > .5) { trans = null; closeTown(); return; } }
    if (pull) {
      pull.t += dt;
      while (pull.ev.length && pull.ev[0][0] <= pull.t) pull.ev.shift()[1]();
      if (!pull.shown) { const k = cl01(pull.t / 1.1); O.w = 1.5 + ez(k) * 12 + O.tier * 3; O.lev += (4.5 - O.lev) * Math.min(1, dt * 3); O.I = .6 + k * .4 + O.tier * .12; darkTo = Math.max(darkTo, k * .15 * (O.tier < 3 ? 1 : 0)); }
      else { O.w += (1.2 - O.w) * Math.min(1, dt * 2); O.lev += (0 - O.lev) * Math.min(1, dt * 2.5); O.I += (.55 + item.tier * .05 - O.I) * Math.min(1, dt * 1.5); if (pull.t > pull.tR + .7 && !pull.free) { pull.free = true; GA.refresh(); } }
    } else { O.w += (1.2 - O.w) * Math.min(1, dt * 2); O.I += (.5 - O.I) * Math.min(1, dt); }
    O.spin += O.w * dt; O.pulse = Math.max(0, O.pulse - dt * 2.2); O.white = Math.max(0, O.white - dt);
    dark += (darkTo - dark) * Math.min(1, dt * 3);
    if (pull && pull.shown && pull.t > pull.tR + 2.5) darkTo = Math.max(0, darkTo - dt * .15);
    if (item) {
      item.t += dt;
      if (item.out != null) { item.out += dt; if (item.out > .3 && item !== null && pull && item.it !== pull.it) item = null; }
      else {
        const k = cl01(item.t / .6), ty = my - 16 - 18;
        item.y = (my - 16) + (ty - (my - 16)) * eo(k) + (k >= 1 ? Math.sin(item.t * 2.2) * 1.5 : 0); item.x = mx;
        item.rot = eo(cl01(item.t / (.5 + item.spins * .25))) * TAU * item.spins;
        item.glow = .55 + .45 * Math.max(0, 1 - item.t / 1.2) + (item.tier >= 3 ? .15 : 0);
        item.rays = item.tier >= 3 ? Math.min(1, item.t / .5) * (item.t < 3 ? 1 : .55) : 0;
        if (item.tier >= 2 && Math.random() < dt * (item.tier * 2)) burst(1, mx + (Math.random() - .5) * 30, item.y + (Math.random() - .5) * 26, item.tier, 10);
      }
    }
    if (M.moodT > 0 && M.moodT < 90) { M.moodT -= dt; if (M.moodT <= 0) M.mood = 'smile'; }
    M.blink -= dt; if (M.blink < 0) M.blink = 2.4 + Math.random() * 3;
    M.jump = Math.max(0, M.jump - dt * 10); M.hatJ = Math.max(0, M.hatJ - dt * 14); M.shakeHead = Math.max(0, M.shakeHead - dt);
    CAT.jump = Math.max(0, CAT.jump - dt * 18);
    shake = Math.max(0, shake - dt * 5); flash = Math.max(0, flash - dt * 2.6);
    if (sayT && T > sayT.until) { root.querySelector('.gsay').classList.remove('on'); clearInterval(sayT.iv); sayT = null; }
    fxTick(dt);
    handGoal(dt);
  }
  function render() {
    B.set(BG);
    drawLanterns(); drawCandles(); drawCat();
    motesTick(Math.min(.05, 1 / 60), pull && !pull.shown ? cl01(pull.t / 1.2) : 0);
    mimiBody();
    for (let i = 0; i < FGI.length; i++) B[FGI[i]] = FG[FGI[i]];
    for (const s of [-1, 1]) { const h = M.hand[s < 0 ? 0 : 1]; if (h && !h.front) arm(s); }
    orb();
    for (const s of [-1, 1]) { const h = M.hand[s < 0 ? 0 : 1]; if (h && h.front) arm(s); }
    darkPass(); lightPass();
    fxDraw(false); drawItem(); fxDraw(true); ptTick(1 / 60);
    if (flash > .01) { for (let i = 0; i < B.length; i++) { const x = i % W, y = (i / W) | 0; if (BY8[((y & 7) << 3) | (x & 7)] < flash * .95 * (1 - DV[i] * .9) - .05) B[i] = flash > .6 && DV[i] < .3 ? WHITE : flashC; } }   // 구슬에서 번지는 디더 빛 (화면 전체를 깜빡이진 않음)
    if (trans) {
      const k = trans.dir > 0 ? trans.t / .62 : 1 - trans.t / .5, a = cl01(k * 2), b = cl01(k * 2 - 1), DK = HX('#0a0612');
      for (let i = 0; i < B.length; i++) { const x = i % W, y = (i / W) | 0, v = BY8[((y & 7) << 3) | (x & 7)]; if (v >= b) B[i] = v < a ? DK : 0; }
    }
    g2.putImageData(img, 0, 0);
    const sx = shake > .05 ? Math.round((Math.random() - .5) * shake * 2) : 0, sy = shake > .05 ? Math.round((Math.random() - .5) * shake * 2) : 0;
    cv.style.transform = sx || sy ? `translate(${sx * K}px, ${sy * K}px)` : '';
  }
  function loop(now) {
    if (!GA.on) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    tick(dt); if (!GA.on) return;
    try { render(); } catch (e) { console.warn('gacha', e); }
    raf = requestAnimationFrame(loop);
  }

  /* ---------- 열고 닫기 ---------- */
  GA.open = function (b) {
    build(); shop = b; GA.on = true; GA.cover = false;
    try { const k = localStorage.getItem('dc_luckkind'); if (KINDS.some(x => x[0] === k)) kind = k; } catch (e) {}
    root.classList.add('on'); root.classList.remove('ui'); document.documentElement.classList.add('gacha');
    for (const b2 of root.querySelectorAll('.gkinds button')) { b2.classList.toggle('on', b2.dataset.k === kind); b2.querySelector('img').src = kindIcon(b2.dataset.k); }
    layout();
    pull = null; item = null; FX.length = 0; PT.length = 0; O.tier = 0; O.lev = 0; O.w = 1.2; dark = darkTo = 0; flash = 0; shake = 0;
    M.mood = 'smile'; M.moodT = 0; M.hand = [null, null]; if (sayT) clearInterval(sayT.iv); sayT = null; root.querySelector('.gsay').classList.remove('on'); banner(false);
    trans = { dir: 1, t: 0 }; showCard(); GA.refresh();
    sound('ga_open');
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  };
  GA.close = function () {
    if (!GA.on || (trans && trans.dir < 0)) return;
    if (pull && !pull.shown) skip();
    trans = { dir: -1, t: 0 }; GA.cover = false; root.classList.remove('ui'); hideTip();
    root.querySelector('.gsay').classList.remove('on'); banner(false); sound('ga_close');
  };
  GA.hide = function () {
    if (!GA.on) return;
    GA.on = false; GA.cover = false; trans = null; pull = null; cancelAnimationFrame(raf);
    root.classList.remove('on', 'ui'); document.documentElement.classList.remove('gacha'); hideTip(); FX.length = 0; PT.length = 0;
    if (sayT) clearInterval(sayT.iv); sayT = null;
  };
  GA.key = function (k) {
    if (trans && trans.dir < 0) return;
    if (k === 'escape' || k === 'f') return GA.close();
    if (k === ' ' || k === 'enter' || k === 'j') return pullNow();
    const n = '1234'.indexOf(k); if (n >= 0 && !(pull && !pull.free)) return setKind(KINDS[n][0]);
    if ((k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd') && !(pull && !pull.free)) { const i = KINDS.findIndex(x => x[0] === kind); setKind(KINDS[(i + (k === 'arrowleft' || k === 'a' ? 3 : 1)) % 4][0]); }
  };
  window.Gacha = GA;
})();
