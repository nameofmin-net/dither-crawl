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
  const HAIR = pal(['#120c1a', '#1d1430', '#2b1f45', '#3e2f62', '#57458a', '#7a66b4']);
  const HAT = pal(['#2a1440', '#45246a', '#643a92', '#8456b8', '#a678d6']);
  const GOLD = pal(['#5a3810', '#9a6820', '#d8a448', '#f4d47c', '#fff2c0']);
  const CLOTH = pal(['#1e0c2e', '#341650', '#4c2470', '#663490', '#8048ac']);
  // 드레스(짙은 자줏빛 벨벳)·비치는 소매·검정 스타킹·구두·의자 벨벳·나무
  const DRESS = pal(['#110818', '#1e0f2c', '#2e1842', '#44245c', '#5e3478']);
  const SLV = pal(['#22142e', '#382448', '#503460', '#6c4a7c', '#8c6698']);
  const STK = pal(['#08060b', '#140e16', '#261a24', '#3e2a34', '#624450', '#946c74']);
  const SHOE = pal(['#08040c', '#1a0c1c', '#30162e', '#522a48', '#946080']);
  const VEL = pal(['#1a0610', '#300b1c', '#4a132c', '#661e3e', '#863052']);
  const WOOD = pal(['#160a08', '#2a1610', '#44261a', '#623a26', '#845436']);
  const LIP = HX('#8e2040'), LIPH = HX('#c84a68'), LIPD = HX('#5a1028'), MOLE = HX('#3e1a22'), CHOK = HX('#1a0a1e');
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
  const GA = { on: false, cover: false, dbg: () => ({ M, O, mx, my, K }) };
  let root, cv, g2, img, B, BG, FG = null, FGI = null, DV = null, W = 0, H = 0, K = 1, mx = 0, my = 0;
  let shop = null, kind = 'any', T = 0, last = 0, raf = 0, trans = null, pull = null, item = null;
  let shake = 0, flash = 0, flashC = WHITE, dark = 0, darkTo = 0, sayT = null;
  const FX = [], PT = [], MOTES = [];
  // 미미: 얼굴(mood), 손 자리(부드럽게 따라감), 몸 들썩
  const M = { mood: 'smile', moodT: 0, blink: 2.5, hand: [null, null], jump: 0, hatJ: 0, shakeHead: 0, act: 'wave', actT: 1.8, lx: 0, ly: 0, wind: 0, talkU: 0, kick: 0, clapT: 0,
    lean: { x: 0, v: 0 }, tilt: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, tipY: { x: 3, v: 0 }, chm: { x: 0, v: 0 }, ear: { x: 0, v: 0 }, hair: { x: 0, v: 0 }, foot: { x: 0, v: 0 } };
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
    sayT = { until: T + hold + text.length * .03, iv }; M.talkU = T + text.length * .013 + .1;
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
    s.style.left = Math.round((hx + 30) * K) + 'px'; s.style.top = Math.round((hy - 22) * K) + 'px';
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
    tmpl = null; LEGC = null; placeUI();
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
    // 미미 의자: 높은 등받이(포도주빛 벨벳에 단추 누빔), 짙은 나무 틀에 금박, 굽은 다리 (앉은 몸·꼰 다리 뒤로 보임)
    { const cx0 = mx, top = my - 50, ow = 26;
      for (let y = my + 27; y <= my + 35; y++) for (let x = cx0 - 36; x <= cx0 + 36; x++) { const e = Math.hypot((x - cx0) / 36, (y - my - 31) / 4); if (e < 1 && bay(x, y) < .75 - e * .5) A[y * W + x] = mul(A[y * W + x], .55); }   // 바닥 그림자
      const leg = (s, x0, y0, y1, back) => {
        for (let y = y0; y <= y1; y++) {
          const t = (y - y0) / (y1 - y0), x = Math.round(x0 + s * (Math.sin(t * Math.PI * .9) * 2.2 - t * t * 1.6)), gd = t < .22 && !back;
          if (back) { putT(A, x, y, WOOD[1]); putT(A, x + 1, y, WOOD[0]); continue; }
          putT(A, x - 1, y, gd ? GOLD[3] : WOOD[3]); putT(A, x, y, gd ? GOLD[2] : WOOD[2]); putT(A, x + 1, y, gd ? GOLD[1] : WOOD[1]);
          if (y === y1) { putT(A, x + s * 2, y, GOLD[1]); putT(A, x - 1, y + 1, GOLD[1]); putT(A, x, y + 1, GOLD[0]); putT(A, x + 1, y + 1, GOLD[0]); }
        }
      };
      leg(-1, cx0 - 19, my + 11, my + 28, true); leg(1, cx0 + 19, my + 11, my + 28, true);
      for (let y = top - 7; y <= my + 3; y++) for (let x = cx0 - ow; x <= cx0 + ow; x++) {   // 등받이
        const dx = x - cx0, yo = top - 6 * Math.sqrt(Math.max(0, 1 - (dx / (ow + .5)) ** 2)); if (y < yo) continue;
        const ring = Math.min(ow - Math.abs(dx), y - yo);
        let c;
        if (ring < 1) c = WOOD[1];
        else if (ring < 2) c = dx < -2 || y - yo < 1.5 ? (bay(x, y) < .5 ? GOLD[3] : GOLD[2]) : GOLD[1];
        else if (ring < 3) c = WOOD[0];
        else {
          const ly = y - top, a = (dx + ly) / 9, b = (dx - ly) / 9, fa = a - Math.round(a), fb = b - Math.round(b);
          const puff = Math.min(Math.abs(fa), Math.abs(fb)) * 2;   // 0 누빔 주름 → 1 칸 가운데
          c = ramp(VEL, .22 + puff * .4 - dx / ow * .12 - ly * .004 - (1 - Math.min(1, Math.abs(dx) / 16)) * .14, x, y);
          if (Math.abs(fa) < .09 && Math.abs(fb) < .09) c = GOLD[1];
        }
        A[y * W + x] = c;
      }
      for (const s of [-1, 1]) {   // 꼭대기 금 구슬 장식
        const fx = cx0 + s * (ow - 1), fy = top - 2;
        disk(fx + .5, fy - .5, 2.3, GOLD[1], A); putT(A, fx - 1, fy - 1, GOLD[3]); putT(A, fx, fy - 2, GOLD[3]); putT(A, fx - 1, fy, GOLD[2]); putT(A, fx, fy - 3, GOLD[2]); putT(A, fx, fy - 4, GOLD[3]);
      }
      for (let y = my + 1; y <= my + 11; y++) for (let x = cx0 - 29; x <= cx0 + 29; x++) {   // 앉는 자리: 방석 윗면·금 술띠·앞면·나무 띠
        const dx = x - cx0, ry = y - my; if (Math.abs(dx) > 29 - Math.max(0, 2 - ry)) continue;
        let c;
        if (ry <= 4) c = ramp(VEL, .62 - dx / 29 * .2 - ry * .03, x, y);
        else if (ry === 5) c = (x & 1) ? GOLD[2] : GOLD[1];
        else if (ry <= 8) c = ramp(VEL, .3 - dx / 29 * .12, x, y);
        else if (ry === 9) c = GOLD[0];
        else c = Math.abs(dx) < 4 && ry === 10 ? GOLD[2] : ramp(WOOD, .45 - dx / 29 * .2, x, y);
        A[y * W + x] = c;
      }
      leg(-1, cx0 - 26, my + 12, my + 33, false); leg(1, cx0 + 26, my + 12, my + 33, false);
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
  /* ---------- 굽기: 탁자(미미 앞) — 기둥 하나짜리 작은 원탁: 별무늬 벨벳 보(짧은 자락·금 술), 짙은 나무 기둥에 금 고리, 굽은 발 셋 ---------- */
  function bakeFG() {
    const A = FG; A.fill(0);
    const rx = 26, ry = 6, cy = my;
    // 기둥: 위에서부터 [y, 반지름] 마디를 이어 깎음, 금 고리 셋
    const PR = [[8, 2.6], [12, 2.2], [17, 4.6], [21, 4.4], [24, 2.4], [27, 2.2], [29, 3.6], [32, 2.4], [36, 3.4], [39, 5.4]], RING = [9, 27, 38];
    const prof = y => { for (let i = 1; i < PR.length; i++) if (y <= PR[i][0]) { const [y0, r0] = PR[i - 1], [y1, r1] = PR[i], t = (y - y0) / (y1 - y0); return r0 + (r1 - r0) * (t * t * (3 - 2 * t)); } return 0; };
    for (let dy = PR[0][0]; dy <= PR[PR.length - 1][0]; dy++) {
      const r = prof(dy), gold = RING.some(g => Math.abs(dy - g) < 1);
      for (let x = Math.floor(mx - r); x <= mx + r; x++) {
        const u = (x + .5 - mx) / (r || 1); if (Math.abs(u) > 1) continue;
        const f = .62 - u * .36 + (1 - u * u) * .1;
        putT(A, x, cy + dy, gold ? ramp(GOLD, f + .1, x, cy + dy) : ramp(WOOD, f, x, cy + dy));
      }
    }
    for (const s of [-1, 0, 1]) {   // 굽은 발: 양옆은 밖으로 휘어 끝이 말리고, 가운데는 앞으로 짧게
      const n = s ? 16 : 6;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = s ? mx + s * (3 + t * 12 - Math.sin(t * Math.PI) * 1.5) : mx, y = cy + 37 + (s ? Math.sin(t * Math.PI * .5) * 5 - (t > .85 ? (t - .85) * 10 : 0) : t * 5), w = s ? 1.8 - t * .6 : 2.2 - t * .4;
        for (let yy = Math.floor(y - w); yy <= y + w; yy++) for (let xx = Math.floor(x - w); xx <= x + w; xx++) {
          const ddx = xx + .5 - x, ddy = yy + .5 - y; if (ddx * ddx + ddy * ddy > w * w) continue;
          putT(A, xx, yy, ramp(WOOD, .55 - ddy / w * .25 - ddx / w * .15 - (s > 0 ? .1 : 0), xx, yy));
        }
        if (i === n && s) { putT(A, Math.round(x + s), Math.round(y) - 1, GOLD[2]); putT(A, Math.round(x), Math.round(y) - 2, GOLD[1]); }
      }
    }
    // 바닥 그림자
    for (let y = cy + 40; y <= cy + 47; y++) for (let x = mx - 22; x <= mx + 22; x++) { const e = Math.hypot((x - mx) / 22, (y - cy - 43) / 3.5); if (e < 1 && !A[y * W + x] && bay(x, y) < .75 - e * .5) BG[y * W + x] = mul(BG[y * W + x], .5); }
    // 탁자 윗면(보)
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = mx - rx; x <= mx + rx; x++) {
      const e = ((x - mx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e > 1) continue;
      const dd = Math.hypot((x - mx + 10) / rx, (y - cy + 2) / ry);
      let c = ramp(CLOTH, .95 - dd * .55, x, y);
      if (e > .84) c = y > cy ? (e > .93 ? GOLD[1] : GOLD[2]) : CLOTH[1];
      else if (((x - mx + 300) % 12) === 6 && ((y - cy + 50) % 5) === 0) c = GOLD[1];
      putT(A, x, y, c);
    }
    // 짧은 자락: 앞일수록 길게, 물결 밑단에 금테, 물결 끝마다 금 술
    for (let x = mx - rx - 1; x <= mx + rx + 1; x++) {
      const ex = (x - mx) / rx, fr = Math.sqrt(Math.max(0, 1 - ex * ex)), top = cy + Math.round(ry * fr);
      const q = ((x - mx + 700) % 8) / 8, h = top + Math.round(2 + fr * 3 + Math.sin(q * Math.PI) * 1.6);
      for (let y = top; y <= h; y++) {
        let c = ramp(CLOTH, .48 + Math.cos(q * TAU) * .12 - Math.abs(ex) ** 3 * .35 + (x < mx ? .05 : -.05) - (y - top) * .02, x, y);
        if (y === top) c = GOLD[2]; else if (y === h) c = GOLD[0]; else if (y === h - 1) c = (x & 1) ? GOLD[2] : GOLD[1];
        putT(A, x, y, c);
      }
      if (q === 0 && Math.abs(ex) < .97) { putT(A, x, h + 1, GOLD[1]); putT(A, x, h + 2, GOLD[2]); putT(A, x, h + 3, GOLD[3]); putT(A, x - 1, h + 3, GOLD[1]); putT(A, x + 1, h + 3, GOLD[1]); putT(A, x, h + 4, GOLD[1]); }
    }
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
  // 그림은 겹(layer)마다 칠한 뒤 바깥 테두리와 구슬 쪽 가장자리 빛(rim)을 얹어 판에 붙임.
  //   몸(뒷머리·꼰 다리·드레스·얼굴·앞머리·모자) → 탁자 → (구슬 뒤로 간 팔) → 구슬 → 옆머리·귀고리 → 팔(윗팔은 옆머리 밑, 아래팔·손은 위)
  // 움직임은 용수철(sprg): 몸 기울기·고개 갸웃·모자 끝·참·귀고리·머리카락이 한 박자 늦게 따라옴. 한가할 땐 몸짓(act)을 바꿈
  const IRIS = pal(['#1e0c32', '#40237a', '#7052c0', '#a890ec']), SCL = HX('#e6def2'), LIDS = HX('#8a5a78');
  const sprg = (s, g, k, c, dt) => { const n = Math.ceil(dt * 240) || 1, h = dt / n; for (let i = 0; i < n; i++) { s.v += ((g - s.x) * k - s.v * c) * h; s.x += s.v * h; } };
  const IDLE = [['hover', 4], ['rest', 2], ['look', 2], ['cat', 1.2], ['chin', 1.6], ['hat', 1], ['wave', .6]];
  function pickIdle() { let s = 0; for (const [, w] of IDLE) s += w; let r = Math.random() * s; for (const [a, w] of IDLE) if ((r -= w) < 0) return a; return 'rest'; }
  const spinning = () => !!(pull && !pull.shown);
  const doing = () => spinning() ? 'spin' : M.mood === 'smile' ? M.act : M.mood;
  // 고개 갸웃: 목 위 줄을 위로 갈수록 옆으로 밂(정수 칸이라 도트가 안 뭉개짐)
  const shr = y => y < M.hy + 6 ? Math.round(M.tilt.x * (M.hy + 6 - y) / 14) : 0;
  const hput = (x, y, c) => put(x + shr(y), y, c);

  let LAY = null, CM = null;
  function layer(draw, rim = 1, keep = false, legs = false) {   // legs: 꼰 다리·치마까지 (몸 겹만)
    const x0 = Math.max(1, mx - (legs ? 80 : 66)), x1 = Math.min(W - 2, mx + 66), y0 = Math.max(1, my - 128), y1 = Math.min(H - 2, my + (legs ? 50 : 14));
    if (!LAY || LAY.length !== W * H) { LAY = new Uint32Array(W * H); CM = new Uint8Array(W * H); }
    for (let y = y0 - 1; y <= y1 + 1; y++) LAY.fill(0, y * W + x0 - 1, y * W + x1 + 2);
    const sv = B; B = LAY; try { draw(); } finally { B = sv; }
    const l = TIER[O.tier].lit, ox = mx, oy = my - 16 - O.lev, I = Math.min(1.3, O.I + O.pulse * .8) * rim * .6;
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) {
      const c = LAY[i];
      if (keep) CM[i] = c ? 1 : 0;
      if (c) {
        let d = c;
        if (I > .02) {   // 구슬을 향한 가장자리에 구슬 빛
          const dx = ox - x, dy = oy - y, dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < 54 && dd > 8) {
            const sx = dx > dd * .38 ? 1 : dx < -dd * .38 ? -1 : 0, sy = dy > dd * .38 ? 1 : dy < -dd * .38 ? -1 : 0;
            if ((sx && !LAY[i + sx]) || (sy && !LAY[i + sy * W])) { const q = (1 - dd / 54) * I; d = P(cap(R_(d) + l[0] * q), cap(G_(d) + l[1] * q), cap(B_(d) + l[2] * q)); }
          }
        }
        B[i] = d;
      } else if (LAY[i - 1] || LAY[i + 1] || LAY[i - W] || LAY[i + W]) B[i] = OUT;
    }
  }

  // 매 프레임 자세: 몸짓 고르기 → 기울기·갸웃·눈길·바람 목표 → 용수철
  function poseTick(dt) {
    const spin = spinning();
    if (M.mood === 'shock' && M.moodT < 2.2) M.mood = 'wow';
    if (!spin && M.mood === 'smile') { M.actT -= dt; if (M.actT <= 0) { const pv = M.act; let a = pickIdle(); if (a === pv) a = pickIdle(); M.act = a; M.actT = a === 'wave' ? 1.8 : 2.6 + Math.random() * 3.4; } }
    let lean = Math.sin(T * .53) * .9 + Math.sin(T * 1.37) * .3, tilt = 0, lx = 0, ly = 0, wind = 0;
    switch (doing()) {
      case 'spin': lean = Math.sin(T * 2.4) * .5; ly = 1; wind = .3 + O.tier * .17; break;
      case 'hover': ly = 1; tilt = Math.sin(T * .9) * .6; break;
      case 'look': tilt = 1; break;
      case 'cat': lx = 1; tilt = -.5; lean += .9; break;
      case 'chin': tilt = -1.15; lx = -1; lean -= .7; break;
      case 'hat': tilt = .6; ly = -1; break;
      case 'wave': tilt = .8; break;
      case 'wink': tilt = 1.15; break;
      case 'happy': tilt = Math.sin(M.clapT * 7) * .7; break;
      case 'wow': ly = -1; tilt = Math.sin(T * 3) * .3; break;
      case 'shock': ly = -1; wind = 1; break;
      case 'sad': ly = 1; tilt = -.7; break;
    }
    sprg(M.lean, lean, 18, 6, dt); sprg(M.tilt, tilt, 32, 8, dt);
    M.lx += (lx - M.lx) * Math.min(1, dt * 10); M.ly += (ly - M.ly) * Math.min(1, dt * 8); M.wind += (wind - M.wind) * Math.min(1, dt * 3);
    const br = Math.sin(T * 1.9), hxF = mx + M.lean.x + Math.sin(M.shakeHead * 30) * M.shakeHead * 4;
    const hyF = my - 57 + br * .6 - M.jump + (spin ? 1 : 0) + (M.mood === 'sad' ? 1 : 0);
    const vx = M.hxF == null ? 0 : (hxF - M.hxF) / Math.max(dt, 1e-3), vy = M.hyF == null ? 0 : (hyF - M.hyF) / Math.max(dt, 1e-3);
    M.hxF = hxF; M.hyF = hyF; M.hx = Math.round(hxF); M.hy = Math.round(hyF); M.tx = mx + Math.round(M.lean.x * .45);
    sprg(M.tip, -M.lean.x * 1.3 - M.tilt.x * 2.2 + Math.sin(T * 9) * M.wind * 2.5, 38, 4, dt); M.tip.v -= vx * dt * 3;
    sprg(M.tipY, 3 - M.wind * 3 + Math.sin(T * 1.1) * .6, 38, 4, dt); M.tipY.v -= vy * dt * 2.5;
    sprg(M.chm, -M.tip.v * .02, 30, 2.5, dt);
    sprg(M.ear, -M.tilt.x * .5, 34, 2.6, dt); M.ear.v -= vx * dt * .3;
    sprg(M.hair, -M.lean.x * .8, 20, 4, dt); M.hair.v -= vx * dt * 1.4;
    const dd = doing();   // 꼰 다리 발끝: 천천히 까딱, 기쁘면 빠르게, 놀라면 차올림
    sprg(M.foot, Math.sin(T * 1.7) * .09 + (dd === 'happy' ? Math.sin(T * 7) * .16 : dd === 'shock' ? .4 : dd === 'wow' ? .2 : dd === 'spin' ? Math.sin(T * 3.2) * .05 : 0), 60, 6, dt);
    M.kick = Math.max(0, M.kick - dt * 4); M.clapT += dt;
  }

  function backHair(hx, hy) {
    const sw = M.hair.x, wd = M.wind;
    for (let y = hy - 13; y <= hy + 42; y++) {
      const dy = y - hy, k = cl01((dy - 2) / 36);
      let hw = dy < 2 ? 12.8 * Math.sqrt(Math.max(0, 1 - ((dy - 2) / 14.5) ** 2)) : 12.8 + (dy - 2) * .13 + Math.sin(dy * .45 - T * 2) * .6 * k;
      hw += wd * k * (5 + Math.sin(dy * .6 - T * 12) * 2);
      const sx = (dy > 4 ? sw * k ** 1.2 + Math.sin(dy * .3 - T * 1.7) * .7 * k : 0) + shr(y);
      for (let x = Math.round(hx + sx - hw); x <= Math.round(hx + sx + hw); x++) {
        const xs = (x - hx - sx) / (hw || 1), q = (cl01((xs + 1) / 2) * 8.99), ci = q | 0, cu = q - ci;   // 머리 다발 9개
        const len = 30 + hash(ci, 11) * 9 - (ci > 2 && ci < 6 ? 5 : 0) + wd * 3 - Math.abs(cu - .5) * 2 * 4;
        if (dy > len) continue;
        const f = .4 + (cu < .4 ? .12 : cu > .82 ? -.14 : 0) - Math.abs(xs) * .06 + ((y + ci * 5) % 9 < 2 && cu < .55 ? .16 : 0) + (dy < 0 ? .08 : 0) - k * .08;
        put(x, y, ramp(HAIR, f, x, y));
      }
    }
  }
  // 드레스: 어깨가 드러나는 오프숄더(가슴선은 얕은 하트 모양에 금줄), 잘록한 허리에 금사슬, 앉은 엉덩이까지. 목엔 벨벳 초커(펜던트는 구슬 색)
  function torso(tx, hy) {
    const y0 = hy + 10, pl = TIER[O.tier].orb;
    for (let y = hy + 5; y <= y0 + 3; y++) for (let x = tx - 2; x <= tx + 2; x++) put(x, y, y < hy + 10 ? SKIN[1] : x > tx ? SKIN[2] : SKIN[3]);   // 목(턱 그늘)
    for (let x = tx - 2; x <= tx + 2; x++) put(x, hy + 11, CHOK);
    put(tx, hy + 12, pl[3]); put(tx, hy + 13, pl[2]);
    for (let y = y0; y <= my + 8; y++) {
      const dy = y - y0, hw = dy < 5 ? 4 + ez(dy / 5) * 9 : dy < 14 ? 13 - (dy - 5) * .11 : dy < 27 ? 12 - ez((dy - 14) / 13) * 2.6 : 9.4 + ez(Math.min(1, (dy - 27) / 16)) * 4.8;
      const rb = y > my + 3 ? Math.sqrt(Math.max(0, 1 - ((y - my - 3) / 6) ** 2)) : 1;
      for (let x = Math.round(tx - hw * rb); x <= Math.round(tx + hw * rb); x++) {
        if (Math.abs(x - tx) <= 2 && dy < 3) continue;
        const u = (x - tx) / hw, ax = Math.abs(x - tx), edge = 6.5 - Math.max(0, 1 - Math.abs(ax - 4.5) / 4) + (ax < 1.5 ? 1.5 : 0);
        let c;
        if (dy < edge) { c = ramp(SKIN, .8 - u * .25 - dy * .012, x, y); if (dy === 2 && ax >= 3 && ax <= 6) c = mul(SKIN[2], .96); }   // 맨 어깨·쇄골
        else if (dy < edge + 1) c = x < tx - 3 ? GOLD[3] : (x & 1) ? GOLD[2] : GOLD[1];   // 가슴선 금줄
        else {
          let f = .55 - u * .3 - dy * .003 + (1 - u * u) * .06;
          if (Math.abs(ax - 5.5) < .6 && dy > 9 && dy < 34) f -= .1;   // 솔기
          c = ramp(DRESS, f, x, y);
          if (dy === 26) c = x < tx ? GOLD[3] : GOLD[2]; else if (dy === 27) c = ((x + 64) % 3) ? GOLD[1] : GOLD[0];   // 금사슬 허리띠
        }
        put(x, y, c);
      }
    }
    { const y = y0 + 26; put(tx - 2, y + 1, GOLD[2]); put(tx - 2, y + 2, GOLD[1]); put(tx - 1, y + 3, pl[3]); }   // 허리띠 늘어뜨린 사슬 끝 구슬
  }
  // 다리: 오른다리를 왼다리 위로 꼬고 탁자 왼쪽으로 뻗음. 비치는 검정 스타킹(가운데는 살빛이 살짝, 가장자리는 짙게, 빛 쪽에 윤기)과 굽 높은 구두.
  //   치마는 무릎 조금 위까지. 위 다리 발끝은 용수철(M.foot)로 까딱임
  const LT = [-.6, -.8];
  function limb(ax, ay, bx, by, ra, rb, bg, paint) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2), nx = -dy / L, ny = dx / L, sg = nx * LT[0] + ny * LT[1] > 0 ? 1 : -1, R = Math.max(ra, rb) + bg + 1;
    for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.max(ay, by) + R; y++) for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.max(ax, bx) + R; x++) {
      const px = x + .5 - ax, py = y + .5 - ay, t = cl01((px * dx + py * dy) / L2), qx = px - dx * t, qy = py - dy * t;
      const r = ra + (rb - ra) * t + bg * Math.sin(Math.PI * cl01(t / .8)), d = Math.sqrt(qx * qx + qy * qy); if (d > r) continue;
      paint(x, y, t, (qx * nx + qy * ny) / r * sg, d / r, t * L);
    }
  }
  const stk = (x, y, v, k, hi = 0) => {   // 가운데는 살빛이 비치고 가장자리는 짙게, 빛 쪽에 윤기 줄
    let f = .28 + .32 * (1 - k * k) + .16 * v + hi;
    if (Math.abs(v - .45) < .14) f += .26; else if (v > .8) f += .12;
    put(x, y, ramp(STK, f, x, y));
  };
  function leg(hx, hy, kx, ky, ax, ay, tx, ty, hem, part = 3) {   // part 1 넓적다리, 2 종아리·발
    if (part & 1) limb(hx, hy, kx, ky, 5.4, 3.8, 0, (x, y, t, v, k, d) => {   // 넓적다리: 치마 → 금 밑단 → 스타킹
      if (t < hem) put(x, y, ramp(DRESS, .46 + v * .22 + (1 - k * k) * .06 - t * .05, x, y));
      else if (t < hem + .05) put(x, y, v > 0 ? GOLD[2] : GOLD[1]);
      else stk(x, y, v, k, t > .85 ? (t - .85) * .8 : 0);
    });
    if (!(part & 2)) return;
    limb(kx, ky, ax, ay, 3.4, 1.6, .7, (x, y, t, v, k) => stk(x, y, v, k, t < .12 ? .1 : 0));   // 종아리
    // 발: 뒤꿈치 → 발끝. 발등 윗부분만 스타킹, 나머지는 구두(빛 쪽 광택)
    const fdx = tx - ax, fdy = ty - ay, fl = Math.hypot(fdx, fdy) || 1, sx = fdx / fl, sy = fdy / fl, bx = sy, by = -sx;   // b: 발바닥 쪽
    const hx2 = ax - sx * 1.2 - bx * .3, hy2 = ay - sy * 1.2 - by * .3;
    limb(hx2, hy2, tx, ty, 2.2, 1.1, 0, (x, y, t, v, k) => {
      if (t < .38 && v > .1) stk(x, y, v, k);
      else put(x, y, v > .35 && k < .8 ? SHOE[4] : ramp(SHOE, .45 + v * .3 - t * .1, x, y));
    });
    const gx = bx * .87 + sx * .5, gy = by * .87 + sy * .5;   // 굽: 발바닥 수직에서 발끝 쪽으로 30도(디딘 발이면 곧게 섬)
    for (let q = 1.4; q <= 6; q += .5) put(hx2 + gx * q, hy2 + gy * q, q > 5.4 ? GOLD[1] : SHOE[1]);
  }
  // 긴 치마 자락: 무릎에서 바닥까지 떨어지고(굵은 주름), 왼쪽은 트임이라 꼰 다리가 그 사이로 나옴. 트임 가장자리·밑단에 금줄
  function skirt() {
    const y0 = my + 6, y1 = my + 42;
    for (let y = y0; y <= y1 + 2; y++) {
      const t = (y - y0) / (y1 - y0), xl = mx - 20 - t * 4 + Math.sin(y * .35) * .6, xr = mx + 13 + t * 8;
      for (let x = Math.floor(xl); x <= xr; x++) {
        const hem = y1 + Math.round(Math.sin((x - mx) * .42) * 1.2 + (x > mx ? 1 : 0)); if (y > hem) continue;
        const u = (x - xl) / (xr - xl), fold = Math.sin((x - mx) * .42 + .8);
        let c = ramp(DRESS, .4 + fold * .16 * cl01(t * 3) - u * .14 - (1 - cl01(t * 4)) * .14 - t * .06, x, y);
        if (x - xl < 1) c = y < y0 + 4 ? DRESS[1] : (y & 1) ? GOLD[2] : GOLD[1];   // 트임 금줄
        else if (hem - y < 1) c = GOLD[0]; else if (hem - y < 2) c = (x & 1) ? GOLD[2] : GOLD[1];
        put(x, y, c);
      }
    }
  }
  let LEGC = null;   // 안 움직이는 치마·왼다리·오른 넓적다리는 한 번만 그려 둠(판 크기가 바뀌면 다시)
  function legs() {
    const X = mx, Y = my, kx = X - 35, ky = Y + 8;
    if (!LEGC) {
      const sv = B, tmp = new Uint32Array(W * H); B = tmp;
      try {
        skirt();
        leg(X - 4, Y + 8, X - 31, Y + 13, X - 34, Y + 39, X - 41.5, Y + 43.5, .66);   // 왼다리: 발은 바닥에
        leg(X - 2, Y + 4, kx, ky, 0, 0, 0, 0, .66, 1);   // 오른다리 넓적다리: 왼다리 위에 꼼
      } finally { B = sv; }
      const ix = []; for (let i = 0; i < tmp.length; i++) if (tmp[i]) ix.push(i);
      LEGC = { ix: Int32Array.from(ix), c: Uint32Array.from(ix, i => tmp[i]) };
    }
    for (let i = 0, n = LEGC.ix.length; i < n; i++) B[LEGC.ix[i]] = LEGC.c[i];
    const th = .7 + M.foot.x, ax = kx - Math.sin(th) * 27, ay = ky + Math.cos(th) * 27, tf = th + .5;
    leg(0, 0, kx, ky, ax, ay, ax - Math.sin(tf) * 8, ay + Math.cos(tf) * 8, .66, 2);   // 오른 종아리·발: 발끝이 떠서 까딱임
  }
  function face(hx, hy) {
    const md = M.mood, spin = spinning(), tl = M.tilt.x;
    for (let y = hy - 10; y <= hy + 9; y++) {   // 둥근 볼, 뾰족한 턱
      const e = (y - hy + .5) / 9.6; let hw = 8.3 * Math.sqrt(Math.max(0, 1 - e * e)); if (y > hy + 2) hw *= 1 - (y - hy - 2) * .068;
      for (let x = Math.round(hx - hw); x <= Math.round(hx + hw); x++) { const u = (x - hx) / (hw + .01); hput(x, y, ramp(SKIN, .8 - u * .26 - Math.max(0, e) * .2 - (y > hy + 5 && u > .25 ? .12 : 0), x, y)); }
    }
    // 눈썹 (앞머리 사이로 보임)
    for (const s of [-1, 1]) {
      const bx = hx + s * 4, by = hy - 3 + (md === 'shock' || md === 'wow' ? -1 : 0), BR = mix(HAIR[2], SKIN[1], .3);
      const inn = md === 'sad' ? -1 : md === 'focus' || spin ? 1 : 0;
      hput(bx, by + inn, BR); hput(bx + s, by, BR); hput(bx + s * 2, by + (md === 'sad' ? 1 : 0), BR);
    }
    // 눈
    const blink = M.blink < .13, lx = Math.round(M.lx), ly = Math.round(M.ly), pl = TIER[O.tier].orb;
    for (const s of [-1, 1]) {
      const c0 = hx + (s < 0 ? -5 : 3), Y = hy + s * Math.round(tl * .55), oc = s < 0 ? -1 : 3, ic = s < 0 ? 2 : 0;
      const E = (c, r, col) => hput(c0 + c, Y + r, col);
      let kd = spin ? 'focus' : md;
      if ((md === 'wink' && s > 0) || md === 'happy') kd = 'arc';
      else if (blink && kd !== 'shock' && kd !== 'focus') kd = 'closed';
      if (kd === 'arc') { E(0, 2, EYE); E(1, 1, EYE); E(2, 2, EYE); E(oc, 3, EYE); E(oc + (s < 0 ? -1 : 1), 2, EYE); continue; }
      if (kd === 'closed') { E(0, 2, EYE); E(1, 3, EYE); E(2, 3, EYE); E(oc, 2, EYE); E(oc + (s < 0 ? -1 : 1), 1, EYE); E(ic, 1, LIDS); E(1, 1, LIDS); continue; }   // 감으면 긴 속눈썹
      if (kd === 'shock') {
        for (let c = 0; c < 3; c++) { E(c, -1, EYE); for (let r = 0; r < 4; r++) E(c, r, SCL); }
        E(oc, -1, EYE); E(1, 1, EYE); E(1, 2, IRIS[1]); E(0, 3, mul(SCL, .85)); E(2, 3, mul(SCL, .85)); continue;
      }
      if (kd === 'focus') {   // 반쯤 감고 구슬을 내려다봄, 눈동자에 구슬 빛
        for (let c = 0; c < 3; c++) { E(c, 1, EYE); E(c, 2, IRIS[1]); E(c, 3, c === 1 ? pl[4] : pl[3]); }
        E(oc, 1, EYE); E(oc, 2, EYE); continue;
      }
      const big = kd === 'wow', top = big ? -1 : ly > 0 || (md === 'smile' && ly === 0 && (M.act === 'look' || M.act === 'chin')) ? 1 : 0, ow = s < 0 ? -1 : 1;   // 손님을 볼 땐 눈꺼풀을 반쯤 내린 나른한 눈
      for (let c = 0; c < 3; c++) {
        E(c, top - 1, LIDS); E(c, top, EYE);
        for (let r = top + 1; r <= 3; r++) {
          const ci = c - lx, rb = 3 - r;
          let col = ci < 0 || ci > 2 ? SCL : rb === 0 ? (ci === 1 ? IRIS[3] : IRIS[2]) : rb === 1 ? (ci === 1 ? IRIS[0] : IRIS[1]) : IRIS[0];
          if (ly < 0 && r === 3) col = ci === 1 ? IRIS[2] : SCL;
          E(c, r, col);
        }
      }
      E(oc, top, EYE); E(oc + ow, top - 1, EYE); E(oc, top - 1, mul(EYE, 1.3)); if (!big) E(oc, top + 1, mul(EYE, 1.5));   // 날개 아이라인
      E(Math.max(0, Math.min(2, (big ? 0 : 0) + lx)), top + 1, WHITE);   // 반짝
      if (big) { E(2, 2, WHITE); E(1, 3, pl[4]); }
      if (md === 'sad') { E(oc, top + 1, EYE); if (s < 0 && (T % 3) < 2) hput(c0 + oc, Y + 4 + Math.floor((T % 3) * 2), HX('#9ad0ff')); }
      E(1, 4, mul(SKIN[2], .95));   // 아래 눈꺼풀
    }
    // 볼·코·입술(포도주빛, 아랫입술에 윤기)·입가 점. 평소엔 한쪽 입꼬리만 올린 웃음
    const hot = md === 'happy' || md === 'wink' || md === 'wow' || md === 'shock';
    if (hot) for (const s of [-1, 1]) for (const dx of [5, 6]) { const x = hx + s * dx, y = hy + 4; if (((x + y) & 1) || dx === 5) hput(x, y, BLUSH); }
    hput(hx, hy + 4, mul(SKIN[3], .86));
    const talk = T < M.talkU && (T * 9 % 1) < .55, m = hy + 6, IN = HX('#3a0c1c'), L = (x, y, c) => hput(hx + x, m + y, c);
    if (md === 'shock') { for (let y = 0; y < 3; y++) for (let x = -1; x <= 1; x++) L(x, y, y === 0 || x !== 0 ? LIP : y === 2 ? LIPH : IN); }
    else if (md === 'sad') { L(-1, 1, LIPD); L(0, 0, LIP); L(1, 1, LIPD); L(0, 1, LIPH); }
    else if (md === 'happy' || md === 'wink') { L(-2, 0, LIPD); L(-1, 0, LIP); L(0, 0, IN); L(1, 0, LIP); L(2, -1, LIPD); L(-1, 1, LIP); L(0, 1, LIPH); L(1, 1, LIP); }
    else if (md === 'wow' || talk || (spin && Math.sin(T * 9) > .2)) { L(-1, 0, LIP); L(0, 0, LIPD); L(1, 0, LIP); L(-1, 1, LIP); L(0, 1, IN); L(1, 1, LIP); L(0, 2, LIPH); }
    else if (spin) { L(-1, 0, LIPD); L(0, 0, LIP); L(1, 0, LIPD); L(0, 1, LIPH); }
    else { L(-1, 0, LIP); L(0, 0, LIPD); L(1, 0, LIP); L(2, -1, mul(SKIN[2], .82)); L(0, 1, LIPH); }
    hput(hx + 4, hy + 8, MOLE);
  }
  // 앞머리: 뾰족한 다발 일곱(가운데 한 가닥은 눈 사이로)
  const BANGS = [[-9, 2.8, 4], [-6, 2.2, 0], [-3, 2.2, -1], [0, 1.6, 1], [3, 2.2, -1], [6, 2.2, 0], [9, 2.8, 4]];
  function bangs(hx, hy) {
    for (let x = hx - 12; x <= hx + 12; x++) {
      const dx = x - hx; let bot = -5.5, cu = 0;
      for (const [c, w, tip] of BANGS) { const q = Math.abs(dx - c) / w; if (q > 1) continue; const yb = tip - q * 4.5; if (yb > bot) { bot = yb; cu = (dx - c) / w; } }
      const top = hy - Math.round(12 * Math.sqrt(Math.max(0, 1 - (dx / 13) ** 2))) - 1, yb = hy + Math.round(bot);
      for (let y = top; y <= yb; y++) {
        const rel = (y - top) / Math.max(1, yb - top);
        let f = .5 + (cu < -.25 ? .14 : cu > .5 ? -.12 : 0) - rel * .14 + (y - top < 3 ? .1 : 0);
        if (Math.abs(cu) > .82 && rel > .35) f -= .16;
        hput(x, y, ramp(HAIR, f, x, y));
      }
    }
  }
  // 모자: 양끝이 처진 넓은 챙 + 꺾여 늘어진 고깔(끝은 용수철) + 금띠·초승달 핀·별 + 끝에 매단 별 참
  function hat(hx, hy) {
    const cy = hy - 12 - Math.round(M.hatJ);
    for (let x = hx - 27; x <= hx + 27; x++) {
      const u = (x - hx) / 26.5; if (Math.abs(u) > 1) continue;
      const r = Math.sqrt(1 - u * u), dr = 3.2 * u * u + Math.sin(u * 4 + T * .9) * .5 * u * u;
      const yt = Math.round(cy - 4.3 * r + dr), yb = Math.round(cy + 3.6 * r + dr + 1);
      for (let y = yt; y <= yb; y++) hput(x, y, y === yb ? HAT[0] : y === yb - 1 ? (Math.abs(u) < .96 ? HAT[3] : HAT[1]) : ramp(HAT, .52 - u * .26 + (y - yt) / (yb - yt + 1) * .12, x, y));
    }
    const P0x = hx + 1, P0y = cy - 1, P1x = hx + M.tip.x * .3, P1y = cy - 33, P2x = hx + 17 + M.tip.x, P2y = cy - 27 + M.tipY.x;
    const at = t => { const a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return [a * P0x + b * P1x + c * P2x, a * P0y + b * P1y + c * P2y]; };
    for (let i = 0; i <= 64; i++) {
      const t = i / 64, [x, y] = at(t), tx = 2 * (1 - t) * (P1x - P0x) + 2 * t * (P2x - P1x), ty = 2 * (1 - t) * (P1y - P0y) + 2 * t * (P2y - P1y), tn = Math.hypot(tx, ty) || 1;
      let nx = ty / tn, ny = -tx / tn; if (nx > 0) { nx = -nx; ny = -ny; }   // 빛 받는 쪽(왼쪽)
      const r = 11.4 * (1 - t) ** 1.1 + .8 - (t > .5 && t < .6 ? .6 : 0), crease = t > .52 && t < .57;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const dx = xx + .5 - x, dy = yy + .5 - y; if (dx * dx + dy * dy > r * r) continue;
        if (yy > cy - 1 + Math.round(((xx - hx) / 12) ** 2 * 1.2)) continue;   // 챙 밑으로는 안 내려감
        const sd = (dx * nx + dy * ny) / r; let f = .56 + sd * .3 - t * .1 - (crease ? .2 : 0) - (Math.abs(sd) > .88 ? .18 : 0);
        hput(xx, yy, ramp(HAT, f, xx, yy));
      }
    }
    for (let x = hx - 11; x <= hx + 12; x++) { const bw = Math.round(((x - hx) / 12) ** 2 * 1.2); hput(x, cy - 1 + bw, GOLD[1]); hput(x, cy - 2 + bw, x < hx + 3 ? GOLD[3] : GOLD[2]); hput(x, cy - 3 + bw, GOLD[1]); }
    { const x = hx + 5, y = cy - 3; hput(x, y - 2, GOLD[4]); hput(x - 1, y - 1, GOLD[4]); hput(x - 1, y, GOLD[3]); hput(x - 1, y + 1, GOLD[3]); hput(x, y + 2, GOLD[2]); hput(x + 1, y - 2, GOLD[3]); }
    [[.3, -3], [.48, 2], [.7, 0]].forEach(([t, du], i) => { const [x, y] = at(t), tw = Math.sin(T * 2.6 + i * 2) > .55; const X = Math.round(x + du + shr(Math.round(y))), Y = Math.round(y); star4(X, Y, tw ? 2 : 1, GOLD[2], GOLD[4]); });
    const a = M.chm.x, sx = P2x + shr(Math.round(P2y)), sy = P2y;   // 별 참
    for (let j = 1; j <= 4; j++) put(sx + Math.sin(a) * j, sy + Math.cos(a) * j, GOLD[0]);
    const ex = Math.round(sx + Math.sin(a) * 6), ey = Math.round(sy + Math.cos(a) * 6), tw = Math.sin(T * 3.1) > .3;
    star4(ex, ey, tw ? 2 : 1, GOLD[2], GOLD[4]); put(ex, ey, tw ? WHITE : GOLD[4]);
  }
  function mimiBody() { const hx = M.hx, hy = M.hy; backHair(hx, hy); legs(); torso(M.tx, hy); face(hx, hy); bangs(hx, hy); hat(hx, hy); }

  // 앞 겹: 옆머리 + 귀고리 (어깨 위로 늘어져 윗팔을 가림)
  function sideLocks(hx, hy) {
    for (const s of [-1, 1]) for (let y = hy - 3; y <= hy + 27; y++) {
      const t = (y - hy + 3) / 30, hw = (1.9 - t * .6) * (t > .82 ? (1 - t) / .18 : 1);
      if (hw <= .2) continue;
      const c = hx + s * (9.9 + t * 3.4) + Math.sin(t * 4.5 - T * 2.1 + s) * .9 * t + M.hair.x * t * .9 + s * M.wind * t * 5 + shr(y);
      for (let x = Math.round(c - hw); x <= Math.round(c + hw); x++) { const u = (x - c) / hw * -s; put(x, y, ramp(HAIR, .5 + u * .18 + ((y + (s > 0 ? 3 : 0)) % 7 < 2 && u > 0 ? .14 : 0) - t * .1, x, y)); }
    }
    for (const s of [-1, 1]) {   // 귀고리: 흔들리는 초승달
      const ax = hx + s * 9 + shr(hy + 4), ay = hy + 4, a = M.ear.x * (s < 0 ? 1 : .8), ex = ax + Math.sin(a) * 3.5, ey = ay + Math.cos(a) * 3.5;
      put(ax, ay, GOLD[2]); put(ax + Math.sin(a) * 1.7, ay + Math.cos(a) * 1.7, GOLD[1]);
      put(ex, ey, GOLD[3]); put(ex - s, ey + 1, GOLD[2]); put(ex, ey + 2, GOLD[1]); put(ex + s, ey + 1, GOLD[4]);
    }
  }
  function mimiFront() { sideLocks(M.hx, M.hy); }

  // 팔: 어깨 → 팔꿈치 → 손목. 어깨는 맨살, 오프숄더 띠 아래로 비치는 소매. 넓은 종 모양 소매가 아래팔 밑으로 늘어지고, 소맷부리 금테 안에서 손이 나옴
  const HANDS = {
    rest: [[.25, 1.6], [.05, 2], [-.15, 1.9], [-.35, 1.5]], open: [[.5, 3], [.17, 3.6], [-.15, 3.4], [-.48, 2.6]],
    flat: [[.12, 3.2], [.04, 3.5], [-.04, 3.3], [-.12, 2.8]], cup: [[.3, 1.8], [.1, 2.1], [-.1, 2], [-.3, 1.7]],
    pinch: [[.15, 2.6], [0, 3], [-.15, 1.6], [-.3, 1.4]], vee: [[.3, 3.8], [-.06, 3.9], [-.3, 1.4], [-.45, 1.2]],
  };
  const THUMB = { rest: 1.4, open: 2.4, flat: 2, cup: 2, pinch: 2.4, vee: 1.4 };
  function sleeve(x, y, r, s, t, fore, mask) {
    for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const dx = xx + .5 - x, dy = yy + .5 - y; if (dx * dx + dy * dy > r * r || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const i = yy * W + xx; if (mask && CM[i]) continue;
      const v = dy / r; let f = .7 - v * .24 - dx / r * s * .05 - t * .06;
      if (fore && (t * 6 + .3) % 1 < .14 && v > -.4) f -= .13;   // 주름
      B[i] = ramp(SLV, f, xx, yy);
    }
  }
  function armUp(s, mask) {
    const h = M.hand[s < 0 ? 0 : 1]; if (!h) return;
    const Sx = M.tx + s * 12, Sy = M.hy + 15;
    limb(Sx, Sy, h.ex, h.ey, 3, 3.3, 0, (x, y, t, v, k, at) => {   // at: 어깨에서 픽셀
      if (mask && CM[y * W + x]) return;
      put(x, y, at < 2.6 ? ramp(SKIN, .82 + v * .12 - k * .1, x, y) : at < 3.6 ? (v > 0 ? GOLD[2] : GOLD[1]) : at < 5.6 ? ramp(DRESS, .5 + v * .2, x, y) : ramp(SLV, .68 + v * .26 - t * .06, x, y));
    });
  }
  function armLow(s) {
    const h = M.hand[s < 0 ? 0 : 1]; if (!h) return;
    let dx = h.x - h.ex, dy = h.y - h.ey; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    // 팔을 들면 넓은 소매가 팔꿈치 쪽으로 흘러내려 맨 팔뚝이 드러남
    const up = cl01((-dy - .2) * 1.7), tS = 1 - up * .5, fl = 1.4 * (1 - up * .5);
    const Wx = h.x - dx * 2.6, Wy = h.y - dy * 2.6, Cx = h.ex + (Wx - h.ex) * tS, Cy = h.ey + (Wy - h.ey) * tS, horiz = (.3 + .7 * Math.abs(dx)) * (1 - up), N = 18;
    for (let i = 0; i <= N; i++) {   // 늘어진 소매 자락
      const t = i / N, x = h.ex + (Cx - h.ex) * t, y = h.ey + (Cy - h.ey) * t, r = 3.2 + t * fl, dr = Math.round((1 + 4.5 * t ** 1.5) * horiz);
      for (let k = 1; k <= dr; k++) {
        const rr = r * (1 - .3 * k / dr), cy = y + k, last = k === dr;
        for (let yy = Math.floor(cy - rr); yy <= cy + rr; yy++) for (let xx = Math.floor(x - rr); xx <= x + rr; xx++) {
          const ddx = xx + .5 - x, ddy = yy + .5 - cy; if (ddx * ddx + ddy * ddy > rr * rr) continue;
          put(xx, yy, last && ddy / rr > .3 && t > .25 ? ((xx & 1) ? GOLD[2] : GOLD[1]) : ramp(SLV, .46 - k / dr * .12 + (((xx + 64) % 4) === 0 ? -.08 : 0), xx, yy));
        }
      }
    }
    for (let i = 0; i <= N; i++) { const t = i / N; sleeve(h.ex + (Cx - h.ex) * t, h.ey + (Cy - h.ey) * t, 3.2 + t * fl, s, t, true, false); }
    { const r = 3.2 + fl + .2; for (let yy = Math.floor(Cy - r); yy <= Cy + r; yy++) for (let xx = Math.floor(Cx - r); xx <= Cx + r; xx++) {   // 소맷부리: 금테 + 안쪽 어둠
      const ddx = xx + .5 - Cx, ddy = yy + .5 - Cy; if (ddx * ddx + ddy * ddy > r * r) continue;
      const p = ddx * dx + ddy * dy; if (p > -.5) put(xx, yy, UND); else if (p > -1.9) put(xx, yy, ddy < 0 ? GOLD[3] : GOLD[1]);
    } }
    if (up > .05) for (let i = 0; i <= 12; i++) {   // 맨 팔뚝
      const t = i / 12, x = Cx + (Wx - Cx) * t, y = Cy + (Wy - Cy) * t, r = 1.7 - t * .3;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const ddx = xx + .5 - x, ddy = yy + .5 - y; if (ddx * ddx + ddy * ddy > r * r) continue;
        put(xx, yy, ramp(SKIN, .78 - (ddx * -dy + ddy * dx) * s * .12, xx, yy));
      }
    }
    hand(h, s, dx, dy);
  }
  function hand(h, s, dx, dy) {
    const x = h.x, y = h.y, pose = h.pose || 'rest', F = HANDS[pose] || HANDS.rest, wg = h.wig || 0, px = -dy * s, py = dx * s;   // p: 엄지 쪽
    for (let yy = Math.floor(y - 2.4); yy <= y + 2.4; yy++) for (let xx = Math.floor(x - 2.4); xx <= x + 2.4; xx++) {
      const ddx = xx + .5 - x, ddy = yy + .5 - y; if (ddx * ddx + ddy * ddy > 2.4 * 2.4) continue;
      put(xx, yy, ramp(SKIN, .86 - (ddx * px + ddy * py) * -.06 - ddy * .05, xx, yy));
    }
    for (let j = 0; j < F.length; j++) {
      const [a0, len] = F[j], a = a0 * s + Math.sin(T * 5 + j * 1.3) * .17 * wg, ca = Math.cos(a), sa = Math.sin(a);
      const fx = dx * ca - dy * sa, fy = dx * sa + dy * ca, bx = x + dx * 1.7 + px * (1.2 - j * .8), by = y + dy * 1.7 + py * (1.2 - j * .8);
      for (let q = 0; q <= len; q += .5) put(bx + fx * q, by + fy * q, q > len - .8 ? SKIN[4] : SKIN[3]);
    }
    const tl = THUMB[pose] || 1.6, tx = dx * .45 + px * .9, ty = dy * .45 + py * .9, tn = Math.hypot(tx, ty) || 1;
    for (let q = 0; q <= tl; q += .5) put(x + px * 1.5 + tx / tn * q, y + py * 1.5 + ty / tn * q, q > tl - .8 ? SKIN[4] : SKIN[3]);
  }
  function handGoal(dt) {
    const ox = mx, oy = my - 16 - O.lev, hx = M.hx ?? mx, hy = M.hy ?? my - 57, tx = M.tx ?? mx, md = doing();
    let L, R, k = 150, c = 17;
    const rest = (s, d = 0) => ({ x: ox + s * (14 + d), y: my - 4, pose: 'rest', el: [tx + s * (22 + d * .5), my - 22] });
    switch (md) {
      case 'spin': { const a = O.spin, rx = 17 + M.kick * 4, ry = 6; L = { x: ox + Math.cos(a) * rx, y: oy - 1 + Math.sin(a) * ry, pose: 'open', front: Math.sin(a) > 0, wig: 1 }; R = { x: ox + Math.cos(a + Math.PI) * rx, y: oy - 1 + Math.sin(a + Math.PI) * ry, pose: 'open', front: Math.sin(a + Math.PI) > 0, wig: 1 }; k = 0; break; }
      case 'hover': { const a = T * 1.6; L = { x: ox - 15 + Math.sin(a) * 2.5, y: oy - 7 + Math.cos(a * 1.3) * 2, pose: 'open', wig: 1 }; R = { x: ox + 15 + Math.sin(a + 2) * 2.5, y: oy - 7 + Math.cos(a * 1.3 + 2) * 2, pose: 'open', wig: 1 }; break; }
      case 'wave': { L = rest(-1); const w = Math.sin(T * 10); R = { x: hx + 19 + w * 2.5, y: hy + 5 - Math.abs(w), pose: 'open', el: [tx + 17, hy + 27] }; break; }
      case 'chin': L = { x: hx - 4, y: hy + 10, pose: 'cup', el: [tx - 18, my - 10] }; R = rest(1, -1); break;
      case 'hat': L = rest(-1); R = { x: hx + 18, y: hy - 9, pose: 'pinch', el: [tx + 20, hy + 17] }; break;
      case 'wink': L = rest(-1, -2); R = { x: hx + 12, y: hy + 5, pose: 'vee', el: [tx + 15, hy + 28] }; break;
      case 'happy': { const ph = Math.abs(Math.sin(M.clapT * 7)), g = 1.5 + ph * 7; L = { x: tx - g, y: hy + 19, pose: 'flat', el: [tx - 14, hy + 30] }; R = { x: tx + g, y: hy + 19, pose: 'flat', el: [tx + 14, hy + 30] }; k = 320; c = 26; break; }
      case 'wow': L = { x: hx - 8, y: hy + 5, pose: 'flat', el: [tx - 10, hy + 27] }; R = { x: hx + 8, y: hy + 5, pose: 'flat', el: [tx + 10, hy + 27] }; break;
      case 'shock': { const w = Math.sin(T * 18) * 1.5; L = { x: hx - 20, y: hy - 9 + w, pose: 'open', el: [tx - 22, hy + 8] }; R = { x: hx + 20, y: hy - 9 - w, pose: 'open', el: [tx + 22, hy + 8] }; break; }
      case 'sad': L = { x: tx - 4, y: my - 8, pose: 'rest' }; R = { x: tx + 4, y: my - 8, pose: 'rest' }; break;
      default: L = rest(-1); R = rest(1);
    }
    for (const [i, g] of [[0, L], [1, R]]) {
      const s = i ? 1 : -1; let h = M.hand[i];
      if (!h) h = M.hand[i] = { x: g.x, y: g.y, vx: 0, vy: 0, ex: g.x, ey: g.y };
      if (k) { const n = Math.ceil(dt * 240) || 1, st = dt / n; for (let j = 0; j < n; j++) { h.vx += ((g.x - h.x) * k - h.vx * c) * st; h.vy += ((g.y - h.y) * k - h.vy * c) * st; h.x += h.vx * st; h.y += h.vy * st; } }
      else { const e = 1 - Math.exp(-30 * dt); h.x += (g.x - h.x) * e; h.y += (g.y - h.y) * e; h.vx = h.vy = 0; }
      h.pose = g.pose; h.wig = g.wig || 0; h.front = g.front ?? true;
      // 팔꿈치: 자세가 정해 준 자리, 아니면 어깨와 손 사이에서 바깥으로 굽힘
      let ex, ey;
      if (g.el) [ex, ey] = g.el;
      else {
        const Sx = tx + s * 12, Sy = hy + 15, ddx = h.x - Sx, ddy = h.y - Sy, d = Math.hypot(ddx, ddy) || 1;
        let nx = -ddy / d, ny = ddx / d; if (nx * s < 0) { nx = -nx; ny = -ny; }
        const bend = Math.min(9, Math.sqrt(Math.max(0, 19.5 ** 2 - (d / 2) ** 2)) * .55);
        ex = Sx + ddx / 2 + nx * bend; ey = Sy + ddy / 2 + ny * bend + 2;
      }
      const e = 1 - Math.exp(-(md === 'spin' ? 30 : 13) * dt); h.ex += (ex - h.ex) * e; h.ey += (ey - h.ey) * e;
    }
  }

  /* ---------- 구슬 ---------- */
  function orb() {
    const ox = mx, oy = my - 16 - Math.round(O.lev), R = 12, pl = TIER[O.tier].orb;
    // 받침: 둥근 금 받침 + 짧은 기둥 + 뒤쪽 발톱 둘
    for (let x = -9; x <= 9; x++) for (let y = -3; y <= 2; y++) { const e = (x / 9.5) ** 2 + (y / 3) ** 2; if (e <= 1) put(ox + x, my - 1 + y, e > .7 && y > 0 ? GOLD[0] : y < -1 ? GOLD[3] : x < -2 ? GOLD[2] : GOLD[1]); }
    for (let y = my - 6; y <= my - 3; y++) for (let x = -4; x <= 4; x++) put(ox + x, y, x < -1 ? GOLD[3] : x > 2 ? GOLD[0] : GOLD[2]);
    const claw = (s, front) => { for (let i = 0; i <= 14; i++) { const t = i / 14, x = ox + s * (4 + Math.sin(t * 2.6) * 8.5 - t * t * 3), y = my - 5 - t * 14; put(x, y, front ? (s < 0 ? GOLD[3] : GOLD[2]) : GOLD[1]); put(x + s, y, front ? GOLD[1] : GOLD[0]); if (i === 14) { put(x - s, y - 1, GOLD[4]); put(x - s * 2, y - 1, GOLD[2]); } } };
    claw(-1, false); claw(1, false);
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
    put(ox - 6, oy - 7, WHITE); put(ox - 5, oy - 7, WHITE); put(ox - 6, oy - 6, WHITE); put(ox - 7, oy - 5, pl[4]); put(ox - 3, oy - 8, pl[4]);
    for (let i = 0; i < 5; i++) put(ox + 3 + i, oy + 8 - (i > 2 ? i - 2 : 0), pl[3]);
    // 앞 발톱: 구슬 아래를 감싸 쥠
    for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) { const x = ox + s * (2 + i * .7), y = my - 6 - i * .9; put(x, y, s < 0 ? GOLD[3] : GOLD[2]); put(x + s, y + 1, GOLD[0]); if (i === 6) put(x - s, y - 1, GOLD[4]); }
    for (let x = -5; x <= 5; x++) put(ox + x, my - 6, (x + 9) % 3 ? GOLD[2] : GOLD[4]);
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
    M.kick = 1;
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
    M.mood = ['smile', 'wink', 'happy', 'wow', 'shock'][tier]; M.moodT = tier === 4 ? 4.2 : 3; M.clapT = 0; M.jump = tier >= 3 ? 3 : 0;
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
    poseTick(dt); handGoal(dt);
  }
  function render() {
    B.set(BG);
    drawLanterns(); drawCandles(); drawCat();
    motesTick(Math.min(.05, 1 / 60), pull && !pull.shown ? cl01(pull.t / 1.2) : 0);
    layer(mimiBody, 1, false, true);
    for (let i = 0; i < FGI.length; i++) B[FGI[i]] = FG[FGI[i]];
    const back = [-1, 1].filter(s => { const h = M.hand[s < 0 ? 0 : 1]; return h && !h.front; }), front = [-1, 1].filter(s => { const h = M.hand[s < 0 ? 0 : 1]; return h && h.front; });
    if (back.length) layer(() => { for (const s of back) { armUp(s, false); armLow(s); } });
    orb();
    layer(mimiFront, 1, true);
    if (front.length) layer(() => { for (const s of front) { armUp(s, true); armLow(s); } });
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
    M.mood = 'smile'; M.moodT = 0; M.hand = [null, null]; M.act = 'wave'; M.actT = 1.8; M.hxF = M.hyF = null; if (sayT) clearInterval(sayT.iv); sayT = null; root.querySelector('.gsay').classList.remove('on'); banner(false);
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
