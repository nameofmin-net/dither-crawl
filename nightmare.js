'use strict';
/* nightmare.js — 악몽 보스 「잠들지 않는 눈 눅타르」 (12/12, 사용자가 보여 준 그림의 분위기만 참고한 새 디자인)
   틈 아래, 용의 꿈이 고여 썩은 곳에서 자란 살덩이. 땅에 반쯤 묻힌 울퉁불퉁한 몸(혹 여럿)이 숨 쉬듯 부풀고,
   꼭대기에는 하늘을 보는 큰 눈 하나(호박빛 홍채·붉은 테·세로로 찢어진 동공, 살 눈꺼풀이 위아래로 덮어요),
   몸 둘레 혹마다 세로로 찢어진 입(이빨이 안쪽으로), 둘레에는 두 겹 촉수(앞 겹은 살빛, 뒤 겹은 검붉게 땅을 기어요),
   촉수 몇은 끝이 눈이고 몇은 뼈 갈고리, 몸에는 보랏빛 핏줄이 심장 박동처럼 깜빡여요.
   game.js는 window.Nightmare가 있을 때만 불러요(mobDrawer·mobScaleOf). */
(() => {
const NM = window.Nightmare = window.Nightmare || {};
const TAU = Math.PI * 2;

/* ---------- 색 ---------- */
const NC = {
  flesh: [158, 86, 102], fleshL: [204, 132, 136], fleshD: [110, 54, 78], fleshDD: [66, 28, 52],
  back: [70, 30, 56], backL: [100, 46, 76],
  gum: [132, 34, 62], maw: [30, 6, 20], tongue: [186, 64, 100], tooth: [236, 226, 204], bone: [214, 204, 182],
  sclera: [238, 228, 214], iris: [255, 186, 66], irisRim: [206, 44, 40], pupil: [18, 4, 12],
  vein: [226, 96, 255], veinH: [255, 196, 255], veinD: [104, 34, 120], pus: [196, 236, 120],
  sucker: [232, 176, 174],
};
// 촉수 길이 따라 살빛이 밝아지는 띠 (값이 같은 색 배열은 엔진이 띠를 다시 안 셈)
const qcol = (a, b, u) => { u = Math.round(Math.max(0, Math.min(1, u)) * 4) / 4; return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)]; };
const v3 = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  nrm: a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; },
  scale: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  crs: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};
const rngOf = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- 몸의 생김새 (보스마다 한 번) ---------- */
const NK = window.GALLERY ? .62 : 1.4;   // 그릴 때 키우는 배율 (몸 좌표 그대로, MOBSCALE로) · 도감은 칸이 좁아 작게 (12/13)
const BODY_R = 2.1, EYE_R = 1.32, CAM_A = Math.PI / 4;   // CAM_A: 카메라 쪽(세상 +x+y) — 몸은 늘 이쪽을 봐요(눈·입이 잘 보이게)
function shape(e) {
  if (e.nmS) return e.nmS;
  const R = rngOf(77731), T = [];
  const push = o => { o.id = T.length; T.push(o); };
  // 굵은 촉수 9: 살빛, 옆구리에서 나와 땅을 기다가 끝이 말려요 (끝이 눈·뼈 갈고리인 것도)
  const side = (i, n, gap) => CAM_A + gap + (i + .5) / n * (TAU - 2 * gap);   // 몸 앞(카메라 쪽) gap 안은 비워 둬요 — 아가리·입이 보이게
  for (let i = 0; i < 9; i++) push({ kind: 'thick', a: side(i, 9, .62) + (R() - .5) * .25, L: 5.4 + R() * 2.2, r0: .55 + R() * .12, rb: 1.9, zb: 1.05,
    curl: (R() < .62 ? 1 : -1) * (1.4 + R() * 1.4), ph: R() * TAU, wv: .7 + R() * .5, sp: .8 + R() * .5, tip: i % 3 === 1 ? 'eye' : i % 3 === 2 ? 'hook' : '', eyeAt: R() < .55 ? .3 + R() * .3 : 0 });
  // 채찍 촉수 8: 가늘고 빨리 꿈틀
  for (let i = 0; i < 8; i++) push({ kind: 'whip', a: side(i, 8, .5) + (R() - .5) * .3, L: 4 + R() * 1.8, r0: .24 + R() * .06, rb: 2.05, zb: 1.4 + R() * .4,
    curl: (R() < .5 ? 1 : -1) * (2.2 + R() * 1.6), ph: R() * TAU, wv: 1.2 + R() * .6, sp: 1.6 + R() * .8, tip: '', eyeAt: 0 });
  // 뒤 겹 10: 검붉고 길게, 땅에 납작
  for (let i = 0; i < 10; i++) push({ kind: 'back', back: true, a: (i + .25) / 10 * TAU + (R() - .5) * .3, L: 6.8 + R() * 2.6, r0: .46 + R() * .1, rb: 1.6, zb: .5,
    curl: (R() < .5 ? 1 : -1) * (2 + R() * 1.5), ph: R() * TAU, wv: .55 + R() * .35, sp: .5 + R() * .35, tip: '', eyeAt: 0 });
  // 등 뒤 왕관 3: 높이 솟아 굽어 있어요 (멀리서도 보이는 모습)
  for (let i = 0; i < 3; i++) push({ kind: 'crown', crown: true, a: CAM_A + Math.PI + (i - 1) * .75, L: 5.6 + R() * .8, r0: .5, rb: 1.2, zb: 2.2,
    curl: (i - 1 || 1) * 1.6, ph: R() * TAU, wv: .5, sp: .7, tip: i === 1 ? 'eye' : 'hook', eyeAt: .45 });
  // 몸의 혹: 아래 둘레 8 · 눈 둘레 6
  const lobes = [];
  for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + .1 + (R() - .5) * .25; lobes.push({ a, d: 1.45 + R() * .25, z: .9 + R() * .35, r: 1.0 + R() * .32, ph: R() * TAU, seed: j * 31 + 7 }); }
  // 입: 카메라 쪽 양옆 혹 둘 (가운데는 큰 아가리)
  lobes.slice().sort((a, b) => Math.abs(angD(a.a, CAM_A)) - Math.abs(angD(b.a, CAM_A))).forEach((l, k) => { if (k >= 1 && k <= 2) { l.mouth = true; l.mk = k; } else if (k === 0) l.front = true; });
  // 작은 눈: 혹마다 여기저기 (카메라 쪽 반에 많이)
  const eyes = [];
  for (let j = 0; j < 9; j++) { const L = lobes[j % 8]; if (L.mouth) continue; eyes.push({ L, a: L.a + (R() - .5) * .9, h: (R() - .3) * .7, r: .16 + R() * .12, ph: R() * TAU }); }
  return (e.nmS = { T, lobes, eyes });
}
const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/* ---------- 자세 (상태마다 목표, 부드럽게) ----------
   몸: puff 부풂 · rise 몸을 세움 · open 눈 뜸(0 감음, 1 보통, 1.3 크게) · dil 동공(가늘게 0 ~ 둥글게 1) · gape 입 벌림 · maw 큰 아가리 · glow 핏줄 빛 · hot 눈이 붉어짐
   촉수마다: lift 치켜듦 · slam 곧게 뻗어 땅에 붙음 · aim 겨누는 방향(없으면 제 각) · ext 길이 */
const POSE0 = { puff: 0, rise: 0, open: 1, dil: .25, gape: .15, maw: .12, glow: .5, hot: 0, sink: 0 };
function bodyPose(e) {
  const st = e.state, t = G.time, P = { ...POSE0 };
  P.gape = .12 + Math.max(0, Math.sin(t * 1.7)) ** 6 * .35; P.maw = .1 + Math.max(0, Math.sin(t * .9 + 1)) ** 8 * .3;
  if (st === 'roar') Object.assign(P, { puff: .6, rise: .35, open: 1.3, dil: .05, gape: 1, maw: 1, glow: 1, hot: .6 });
  else if (/W$/.test(st || '')) Object.assign(P, { puff: .35, rise: .2, open: 1.25, dil: .08, gape: .5, maw: .45, glow: .9, hot: 1 });
  else if (st === 'groggy') Object.assign(P, { puff: -.3, rise: -.25, open: .22, dil: .9, gape: .35, maw: .5, glow: .15, hot: 0 });
  else if (st === 'dead') Object.assign(P, { puff: -.5, rise: -.6, open: 0, dil: 1, gape: .6, maw: .8, glow: 0, sink: 1 });
  else if (st === 'sleep') Object.assign(P, { open: 0, gape: 0, maw: 0, glow: .25, puff: -.1 });
  if (e.nmPose) Object.assign(P, e.nmPose);
  return P;
}
function tentPose(e, T) {
  const o = e.nmTent && e.nmTent[T.id];
  const P = { lift: T.crown ? .95 : 0, slam: 0, aim: null, ext: 1 };
  const st = e.state;
  if (st === 'roar' && !T.back) P.lift = T.crown ? 1 : .55 + .3 * Math.sin(T.ph);
  if (st === 'groggy' || st === 'dead') { P.ext = .9; if (T.crown) P.lift = .25; }
  if (o) Object.assign(P, o);
  return P;
}

/* ---------- 그리기 ---------- */
function drawNightmare(e) {
  const t = G.time, S0 = shape(e), dead = e.state === 'dead';
  const R = e.nmR || (e.nmR = { P: null, TP: {}, tt: t, blink: 0, nextBlink: t + 2 });
  const dt = clamp(t - R.tt, 0, .1); R.tt = t;
  const tg = bodyPose(e), P = R.P || (R.P = { ...tg }), a = 1 - Math.exp(-dt * 6);
  for (const k in tg) P[k] = lerp(P[k] ?? tg[k], tg[k], a);
  // 깜빡임: 가끔 (눈을 크게 뜬 동안은 안 깜빡여요)
  if (t > R.nextBlink && tg.open <= 1.05 && tg.open > .5) { R.blink = .22; R.nextBlink = t + 2.5 + Math.random() * 4; }
  if (R.blink > 0) R.blink -= dt;
  const blinkK = R.blink > 0 ? Math.sin(clamp(1 - R.blink / .22, 0, 1) * Math.PI) : 0;
  const k = dead ? clamp(e.t / 2.2, 0, 1) : 1; if (k <= .02) return;
  const fl = e.flash > 0, cx = e.x, cy = e.y;
  const C = c => fl ? FLASH : c;
  const sink = P.sink * (1 - k) * 2.2;
  const BODY0 = BODY, MS0 = MOBSCALE; BODY = null; MOBSCALE = { x: cx, y: cy, k: NK };   // 땅에 박힌 살덩이: 맞아도 밀리지 않아요 · 제 크기로 키워 그려요
  try {
    castShadow(cx, cy, 1.4, BODY_R * 1.3, 1, .2);
    const beat = Math.pow(Math.max(0, Math.sin(t * 2.4)), 8), breathe = Math.sin(t * 1.1) * .05;
    const tgt = NM.lookAt ? NM.lookAt(e) : G.player;
    for (const T of S0.T) drawTent(e, R, T, t, dt, cx, cy, fl, k, tgt);
    // 몸통: 땅에 퍼진 밑동 + 가운데 덩이 + 둘레 혹
    const pf = 1 + P.puff * .08 + breathe + beat * .025, zr = P.rise * .4 - sink;
    const core = [cx, cy, 1.5 + zr];
    sphere(cx, cy, .45 - sink, BODY_R * 1.15 * k, C(NC.fleshDD), 'rough');
    sphere(core[0], core[1], core[2], BODY_R * pf * k, C(NC.flesh), undefined);
    if (!fl && k > .5) partMarks(core, BODY_R * pf * NK, 11, { patches: 7, patchC: NC.fleshD, cracks: 6, glow: lerpC(NC.vein, [255, 70, 90], P.hot), rate: 2.4, len: .8, wig: 1.1 });
    for (const L of S0.lobes) {
      if (L.front) { L.w = null; continue; }   // 몸 앞은 큰 아가리 자리
      const lp = 1 + Math.sin(t * 1.3 + L.ph) * .05 + P.puff * .1 + beat * .04;
      L.w = [cx + Math.cos(L.a) * L.d * pf, cy + Math.sin(L.a) * L.d * pf, L.z + zr * .6]; L.rr = L.r * lp * k;
      const col = L.mouth || L.front ? NC.flesh : (L.seed % 3 ? NC.fleshD : NC.flesh);
      sphere(L.w[0], L.w[1], L.w[2], L.rr, C(col), L.seed % 2 ? 'gloss' : undefined);
      if (!fl && k > .5) partMarks(L.w, L.rr * NK, L.seed, { patches: 3, patchC: NC.fleshDD, cracks: 2, glow: NC.vein, rate: 2.4 + L.ph, len: .7 });
      if (L.mouth && k > .3) drawMouth(L.w, L.a, L.rr, P.gape * (.75 + .25 * Math.sin(t * 9 + L.ph * 3)), 5, fl, false);
    }
    // 큰 아가리: 몸 앞(카메라 쪽) 눈 아래로 세로로 찢어진
    if (k > .3) drawMouth([core[0], core[1], core[2] - .15], CAM_A, BODY_R * pf * k, P.maw * (.9 + .1 * Math.sin(t * 7)), 7, fl, true);
    // 등뼈 가시: 눈 뒤로 휘어 솟은 뼈 (부러진 갈비처럼)
    for (let j = 0; j < 5; j++) {
      const a2 = CAM_A + Math.PI + (j - 2) * .48, d0 = [Math.cos(a2), Math.sin(a2)], L2 = (1.5 + (j % 2) * .6 + (j === 2 ? .5 : 0)) * k;
      let p = [cx + d0[0] * 1.5, cy + d0[1] * 1.5, 2.3 + zr], r2 = .3;
      for (let q = 0; q < 4; q++) { const u = (q + 1) / 4, n = [cx + d0[0] * (1.5 + L2 * u * .8), cy + d0[1] * (1.5 + L2 * u * .8), 2.3 + zr + L2 * Math.sin(u * 1.4) * 1.05], r3 = .3 * (1 - u) + .03;
        taper(p, n, r2 * k, r3 * k, C(q < 1 ? NC.fleshL : NC.bone), 'lacq'); p = n; r2 = r3; }
    }
    // 눈 둘레 살 테 (눈꺼풀 바깥) 와 눈
    const E = [cx + .3, cy + .3, 3.05 + zr * 1.3];
    const n0 = v3.nrm([.5, .5, .72]), right = v3.nrm(v3.crs([0, 0, 1], n0)), up = v3.crs(n0, right);
    for (let j = 0; j < 7; j++) {
      const a2 = j / 7 * TAU + .4, d = v3.add(v3.add(v3.add([0, 0, 0], right, Math.cos(a2)), up, Math.sin(a2)), n0, -.35);
      const p = v3.add(E, v3.nrm(d), EYE_R * 1.08), rr = (.55 + .12 * Math.sin(j * 2.3)) * k * (1 + P.puff * .1);
      sphere(p[0], p[1], p[2], rr, C(j % 2 ? NC.fleshL : NC.flesh), 'gloss');
    }
    R.eyeW = [cx + (E[0] - cx) * NK, cy + (E[1] - cy) * NK, E[2] * NK];   // 눈빛 광선이 나가는 자리 (세상 좌표)
    if (k > .15) drawEye(e, R, E, EYE_R * k, P, blinkK, t, fl, tgt, n0, right, up);
    // 작은 눈: 혹 겉에 박혀 나를 봐요
    if (k > .5) for (const q of S0.eyes) {
      const L = q.L; if (!L.w) continue;
      const d = v3.nrm([Math.cos(q.a), Math.sin(q.a), q.h]), p = v3.add(L.w, d, L.rr * .92);
      smallEye(p[0], p[1], p[2], q.r * (fl ? 1 : 1), tgt, t + q.ph, false, fl);
    }
    // 빛나는 고름 혹
    if (!fl) for (let j = 0; j < 7; j++) { const a2 = j * 2.17 + .4, d = 1.95, z = .7 + (j % 3) * .5; sphere(cx + Math.cos(a2) * d, cy + Math.sin(a2) * d, z + zr * .5, .14 * k, j % 3 ? NC.veinH : NC.pus, 'glow'); }
  } finally { BODY = BODY0; MOBSCALE = MS0; }
}
const lerpC = (a, b, u) => [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)];

// 큰 눈: 카메라 쪽으로 기운 하늘을 보는 눈알, 홍채는 노리는 사람 쪽으로, 위아래 살 눈꺼풀
function drawEye(e, R, E, Rr, P, blinkK, t, fl, tgt, n0, right, up) {
  const C = c => fl ? FLASH : c;
  let lx = tgt ? tgt.x - E[0] : 0, ly = tgt ? tgt.y - E[1] : 0; const lm = Math.hypot(lx, ly) || 1;
  const wob = (P.open > 1.1 ? .05 : .12) * Math.sin(t * 2.7), lookK = clamp(lm / 7, .3, .55);
  const look = v3.nrm(v3.add(n0, [lx / lm * lookK + wob * right[0], ly / lm * lookK + wob * right[1], -.1]));
  sphere(E[0], E[1], E[2], Rr, C(NC.sclera), 'gloss');
  // 핏발: 흰자 가장자리에서 홍채 쪽으로
  if (!fl) {
    const red = rgb(206, 60, 72), redD = rgb(150, 34, 56);
    for (let j = 0; j < 11; j++) {
      const a0 = j / 11 * TAU + .3, pts = [];
      for (let s = 0; s <= 5; s++) { const a = a0 + Math.sin(j * 3.1 + s * 1.7) * .22, rad = 1 - s * .09, d = v3.nrm(v3.add(v3.add(v3.scale(n0, Math.cos(rad * 1.3)), right, Math.cos(a) * Math.sin(rad * 1.3)), up, Math.sin(a) * Math.sin(rad * 1.3)));
        pts.push(partProj(v3.add(E, d, Rr * 1.004), 0)); }
      for (let s = 1; s < pts.length; s++) zLine(pts[s - 1], pts[s], s < 3 ? redD : red, 1, .01);
    }
  }
  // 홍채: 붉은 테 + 호박빛 (눈알 밖으로 조금 볼록), 동공은 세로로 찢어진 틈
  const hot = P.hot, irisC = lerpC(NC.iris, [255, 110, 80], hot * .75), rimC = lerpC(NC.irisRim, [110, 8, 26], hot * .5);
  const lr = v3.nrm(v3.crs([0, 0, 1], look)), lu = v3.crs(look, lr);
  const ci = v3.add(E, look, Rr * .58), ci2 = v3.add(E, look, Rr * .7);
  if (P.open * (1 - blinkK) > .18) {
  sphere(ci[0], ci[1], ci[2], Rr * .58, C(rimC), 'lacq');
  sphere(ci2[0], ci2[1], ci2[2], Rr * .5, C(irisC), 'gloss');
  const pc = v3.add(E, look, Rr * 1.13);
  const ph = Rr * (.36 - P.dil * .12), pw = Rr * (.095 + P.dil * .16);
  taper(v3.add(pc, lu, ph), v3.add(pc, lu, -ph), pw, pw, C(NC.pupil), 'solid');
  }
  if (!fl && P.open * (1 - blinkK) > .18) {   // 빛 두 점
    for (const [o1, o2, c] of [[-.26, .26, rgb(255, 255, 255)], [.2, -.18, rgb(255, 232, 200)]]) {
      const g = partProj(v3.add(v3.add(v3.add(E, look, Rr * 1.17), lr, Rr * o1), lu, Rr * o2), 0), ix = g.sx | 0, iy = g.sy | 0;
      if (ix < clipX0 || ix >= clipX1 || iy < clipY0 || iy > clipY1) continue;
      const i = iy * W + ix; if (g.d > zb[i] - .4) { pix[i] = c; if (o1 < 0) { pix[i + 1] = c; pix[i + W] = c; } }
    }
  }
  // 눈꺼풀: 위·아래 살 주름이 눈알 겉을 덮어요 (open 0이면 맞닿음)
  const open = clamp(P.open * (1 - blinkK), 0, 1.35);
  const vt = lerp(.03, .72, Math.min(1, open)) + Math.max(0, open - 1) * .5, vb = -lerp(.02, .6, Math.min(1, open)) - Math.max(0, open - 1) * .35;
  for (const side of [1, -1]) {
    const edge = side > 0 ? vt : vb;
    for (let row = 0; row < 5; row++) for (let j = -8; j <= 8; j++) {
      const u = j / 8 * 1.5, ve = edge * (1 - .55 * (u / 1.5) ** 2);   // 눈꼬리 쪽은 좁게 (아몬드)
      const v = side > 0 ? ve + .12 + row * .22 : ve - .12 - row * .22;
      if (Math.abs(v) > 1.55) continue;
      const d = v3.nrm(v3.add(v3.add(v3.scale(n0, Math.cos(u) * Math.cos(v)), right, Math.sin(u) * Math.cos(v)), up, Math.sin(v)));
      const p = v3.add(E, d, Rr * (row === 0 ? 1.03 : 1.0));
      sphere(p[0], p[1], p[2], Rr * (row === 0 ? .15 : .2), C(row === 0 ? NC.fleshL : row & 1 ? NC.flesh : NC.fleshD), row === 0 ? 'gloss' : 'rough');
    }
  }
}

// 입: 혹(또는 몸) 겉을 따라 세로로 찢어진 입(아몬드꼴), 입술에서 안쪽으로 난 이빨. big: 몸 앞 큰 아가리 (혀·목구멍 빛)
function drawMouth(c, ang, r, gape, nT, fl, big) {
  const C = c2 => fl ? FLASH : c2;
  gape = clamp(gape, 0, 1.1);
  const out = v3.nrm([Math.cos(ang), Math.sin(ang), big ? -.05 : .2]);
  const side = v3.nrm(v3.crs([0, 0, 1], out)), up = v3.crs(out, side);
  const span = big ? .62 : .55, W0 = r * ((big ? .05 : .07) + gape * (big ? .17 : .2));
  // 겉 위의 점: u -1(아래) ~ 1(위), 옆 o (r 단위), 밖으로 lift
  const at = (u, o, lift) => { const a = u * span, d = v3.nrm(v3.add(v3.add(v3.scale(out, Math.cos(a)), up, Math.sin(a)), side, o)); return v3.add(c, d, r * (1 + lift)); };
  const wOf = u => W0 * Math.sqrt(Math.max(0, 1 - u * u)) / r;   // 아몬드꼴 벌어짐 (r 단위)
  const NS = big ? 8 : 6;
  // 속: 검붉은 틈 (겉에서 조금 안쪽, 벌어진 만큼 굵게)
  for (let j = 0; j < NS; j++) {
    const u0 = -1 + j / NS * 2, u1 = u0 + 2 / NS;
    const w0 = Math.max(.02, wOf(u0 + .001)), w1 = Math.max(.02, wOf(Math.min(.999, u1)));
    taper(at(u0, 0, -w0 * .35), at(u1, 0, -w1 * .35), r * w0, r * w1, C(NC.maw), 'solid');
  }
  if (big && gape > .25 && !fl) {
    const th = at(-.15, 0, -W0 / r * .6); sphere(th[0], th[1], th[2], W0 * .55, NC.tongue, 'gloss');
    const gl = at(.2, 0, -W0 / r * .4); sphere(gl[0], gl[1], gl[2], W0 * .28, lerpC(NC.vein, NC.veinH, .4), 'glow');
  }
  for (const sd of [-1, 1]) {
    // 입술(잇몸): 틈 가장자리를 따라
    const lip = u => at(u, sd * (wOf(u) + .04), .02);
    for (let j = 0; j < NS; j++) { const u0 = -1.05 + j / NS * 2.1, u1 = u0 + 2.1 / NS; taper(lip(u0), lip(u1), r * (big ? .07 : .085), r * (big ? .07 : .085), C(j & 1 ? NC.gum : lerpC(NC.gum, NC.flesh, .4)), 'gloss'); }
    // 이빨: 입술에서 틈 가운데로 (가운데가 길게)
    for (let j = 0; j < nT; j++) {
      const u = (j + .5) / nT * 1.8 - .9, wu = wOf(u), len = (big ? .07 : .09) + .06 * (1 - u * u) + (j & 1 ? .025 : 0);
      const b = at(u, sd * (wu + .02), .03), tip = at(u - .04 * sd, sd * Math.max(-.02, wu - len - wu * .35), .015);
      taper(b, tip, r * (big ? .05 : .06), r * .012, C(NC.tooth), 'solid');
    }
  }
}

// 촉수 하나: 몸 옆구리 → 땅을 기다가 끝이 말림(평소) / 치켜들어 둥글게 굽음(lift) / 겨눈 쪽으로 곧게 땅에 붙음(slam)
const TENT_C = {
  thick: [NC.fleshD, NC.fleshL], whip: [NC.flesh, NC.fleshL], back: [NC.fleshDD, NC.backL], crown: [NC.fleshDD, NC.flesh],
};
function drawTent(e, R, T, t, dt, cx, cy, fl, k, tgt) {
  const tg = tentPose(e, T), TP = R.TP[T.id] || (R.TP[T.id] = { ...tg, aim: tg.aim ?? T.a });
  const sn = tg.snap || 7, a = 1 - Math.exp(-dt * sn);
  TP.lift = lerp(TP.lift, tg.lift, a); TP.slam = lerp(TP.slam, tg.slam, a); TP.ext = lerp(TP.ext, tg.ext, a);
  TP.aim += angD(tg.aim ?? T.a, TP.aim) * a;
  const N = T.kind === 'whip' ? 12 : 15, L = T.L * TP.ext * k, ds = L / N, lift = TP.lift, slam = TP.slam;
  const base = T.a + angD(TP.aim, T.a) * Math.min(1, slam * 1.2 + lift * .5);
  let x = cx + Math.cos(base) * T.rb, y = cy + Math.sin(base) * T.rb, z = T.zb * (k < 1 ? k : 1);
  const pts = [], rOf = s => T.r0 * Math.pow(1 - s, .85) + (T.kind === 'whip' ? .035 : .055);
  for (let j = 0; j <= N; j++) {
    const s = j / N, r = rOf(s) * (k < 1 ? .5 + .5 * k : 1);
    pts.push([x, y, z, r, s]);
    if (j === N) break;
    const calm = 1 - Math.max(slam, lift * .7);
    const wr = calm * T.wv * .5 * Math.sin(s * 5.2 - t * 2 * T.sp + T.ph) * Math.min(1, s * 2.4);
    const cu = (1 - slam) * T.curl * Math.max(0, (s - .55) / .45) ** 2 * (1 + .3 * Math.sin(t * 1.2 + T.ph)) * (1 - lift * .55);
    const th = base + angD(TP.aim, base) * slam + wr + cu;
    const lie = -.7 * Math.max(0, 1 - s * 3.4) + (1 - slam) * .6 * Math.max(0, (s - .78) / .22) ** 2 + (T.kind === 'whip' ? .25 * Math.sin(t * 3 + T.ph + s * 4) * s : 0);
    const rise = 1.45 - s * 2.35 + Math.sin(t * 1.6 + T.ph) * .1;
    const phi = lerp(lie, rise, lift);
    x += Math.cos(phi) * Math.cos(th) * ds; y += Math.cos(phi) * Math.sin(th) * ds; z += Math.sin(phi) * ds;
    z = Math.max(z, rOf(s) * .75);
  }
  R.tip = R.tip || {}; R.tip[T.id] = pts[pts.length - 1];
  const C = c => fl ? FLASH : c, [c0, c1] = TENT_C[T.kind];
  for (let j = 1; j < pts.length; j++) {
    const A = pts[j - 1], B = pts[j];
    taper([A[0], A[1], A[2]], [B[0], B[1], B[2]], A[3], B[3], C(qcol(c0, c1, B[4] * 1.15)), 'lacq');
  }
  if (fl || k < .5) return;
  // 빨판: 한쪽 옆구리에 줄지어 (끝으로 갈수록 작게)
  if (T.kind !== 'whip') for (let j = 4; j < pts.length - 1; j += 2) {
    const A = pts[j], B = pts[j + 1], dx = B[0] - A[0], dy = B[1] - A[1], m = Math.hypot(dx, dy) || 1, sd = T.curl > 0 ? 1 : -1;
    const sx = -dy / m * sd, sy = dx / m * sd;
    sphere(A[0] + sx * A[3] * .8, A[1] + sy * A[3] * .8, A[2] - A[3] * .15, A[3] * .34, T.back ? NC.back : NC.sucker, 'gloss');
  }
  // 작은 눈 (촉수 등)
  if (T.eyeAt) { const j = Math.round(T.eyeAt * N), A = pts[j]; smallEye(A[0], A[1], A[2] + A[3] * .62, A[3] * .66, tgt, t + T.ph); }
  // 끝: 눈 · 뼈 갈고리
  const tip = pts[pts.length - 1], pre = pts[pts.length - 3];
  if (T.tip === 'eye') smallEye(tip[0], tip[1], tip[2] + .1, T.crown ? .42 : .32, tgt, t * 1.3 + T.ph, true);
  else if (T.tip === 'hook') {
    const dx = tip[0] - pre[0], dy = tip[1] - pre[1], dz = tip[2] - pre[2], m = Math.hypot(dx, dy, dz) || 1, sg = Math.sign(T.curl) || 1;
    const b2 = [tip[0] + dx / m * .5, tip[1] + dy / m * .5, tip[2] + dz / m * .5 + .12];
    taper([tip[0], tip[1], tip[2]], b2, .12, .06, NC.bone, 'lacq');
    taper(b2, [b2[0] - dy / m * .32 * sg, b2[1] + dx / m * .32 * sg, b2[2] - .22], .06, .015, NC.bone, 'lacq');
  }
}
function smallEye(x, y, z, r, tgt, ph, big, fl) {
  if (fl) { sphere(x, y, z, r, FLASH, 'solid'); return; }
  const closed = Math.sin(ph * .7) > .97;   // 가끔 감아요
  sphere(x, y, z, r, closed ? NC.fleshL : NC.sclera, 'gloss');
  if (closed) return;
  let dx = tgt ? tgt.x - x : 1, dy = tgt ? tgt.y - y : 1; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  const d = v3.nrm([dx * .75 + .35, dy * .75 + .35, .6]);
  sphere(x + d[0] * r * .5, y + d[1] * r * .5, z + d[2] * r * .5, r * .58, big ? NC.irisRim : NC.iris, 'lacq');
  sphere(x + d[0] * r * .82, y + d[1] * r * .82, z + d[2] * r * .82, r * .3, NC.pupil, 'solid');
}

/* ---------- 둥지 (투기장): 바닥·장식·보스 ---------- */
// 바닥: 검붉은 살 바닥, 가운데서 뻗는 핏줄, 고리 홈(거리 가늠), 가장자리는 부풀어 오른 살 테두리. 발판·다리는 더 어둡게
const FL = [[34, 14, 28], [50, 22, 40], [68, 32, 52], [92, 46, 66], [124, 64, 84]];
const FL_RGB = FL.map(c => rgb(...c)), VEIN_RGB = [rgb(64, 24, 70), rgb(94, 36, 106), rgb(132, 58, 152)], BONE_RGB = [rgb(150, 136, 118), rgb(196, 184, 160), rgb(226, 216, 194)];
function groundAt(x, y, ix, iy, i, d, fine) {
  const A = MAP.nm; if (!A || d > ISLE_EDGE + .05) return null;
  kinds[i] = KIND_FLOOR;
  const dx = x - A.x, dy = y - A.y, r = Math.hypot(dx, dy), inA = r < A.r + 2.2;
  const n = noise(x * .45, y * .45), n2 = noise(x * 1.6 + 40, y * 1.6), by = (bayerAt(ix, iy) - .5) * .8;
  let lv = 1.4 + (n - .5) * 1.6 + (n2 - .5) * .7 + by;
  if (inA) {
    const ang = Math.atan2(dy, dx);
    // 가장자리 살 테: 부풀어 밝게, 가장 바깥은 다시 어둡게(낭떠러지 쪽)
    const edge = A.r - r;
    if (edge < 1.6) lv += edge > .5 ? .9 * (1 - (edge - .5) / 1.1) : -.6 + edge * 2.4;
    // 고리 홈: 6칸·11칸 (둘레에 섰을 때 얼마나 떨어졌는지 보이게)
    for (const rr of [6, 11]) { const g = Math.abs(r - rr); if (g < .32) { lv -= .9 * (1 - g / .32); if (g < .12 && fine > .55) return VEIN_RGB[0]; } }
    // 가운데서 뻗는 핏줄 (물결치며, 멀어질수록 가늘게)
    const w = ang * 9 + Math.sin(r * .35 + ang * 3) * .9 + (noise(r * .2, ang * 2) - .5) * 1.4, vv = Math.abs(Math.sin(w)), thin = .05 + .07 * clamp(1 - r / A.r, 0, 1);
    if (r > 4.2 && r < A.r - 1 && vv < thin) return VEIN_RGB[vv < thin * .45 && fine > .3 ? 2 : 1];
    // 보스 밑: 살이 땅에 퍼진 자리는 더 짙게
    if (r < 4.5) lv -= (4.5 - r) * .25;
  } else lv -= .5;   // 발판·다리
  // 잔 핏줄 그물
  const cell = Math.abs(noise(x * 2.4 + 9, y * 2.4) - .5);
  if (cell < .018 && fine > .2) return VEIN_RGB[0];
  if (fine > .992) return FL_RGB[4];
  return FL_RGB[clamp(Math.floor(lv), 0, 3)];
}
// 장식: 투기장 가장자리 안쪽에 뼈 가시·살 혹·작은 눈(바깥은 낭떠러지라 그려지지 않아요), 발판 옆 틈 기둥
function decorate(lo, hi, inView) {
  const A = MAP.nm; if (!A) return;
  const R = rngOf(MAP.seed * 31 + 5);
  const n = 34;
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU + (R() - .5) * .12, rr = A.r - .35 - R() * .55, x = A.x + Math.cos(a) * rr, y = A.y + Math.sin(a) * rr;
    if (!inView(x, y)) continue;
    if (Math.abs(angD(a, Math.PI)) < .2) continue;   // 서쪽 다리 자리
    const kind = R();
    if (kind < .45) {   // 뼈 가시: 바깥으로 휘어 솟음
      const h = 1.2 + R() * 2.2, out = [Math.cos(a), Math.sin(a)], lean = .35 + R() * .4;
      let p = [x, y, 0], r0 = .32 + R() * .12;
      for (let q = 1; q <= 5; q++) { const u = q / 5, np = [x + out[0] * lean * u * u * h, y + out[1] * lean * u * u * h, h * u], r1 = r0 * (1 - u * .85);
        taper(p, np, r0 * (1 - (u - .2) * .85), r1, q < 2 ? FL[3] : BONE_RGB && [206 - q * 6, 194 - q * 6, 170 - q * 6], 'lacq'); p = np; }
      castShadow(x, y, h * .4, .4);
    } else if (kind < .8) {   // 살 혹
      const r1 = .5 + R() * .55; sphere(x, y, r1 * .35, r1, FL[3], 'gloss'); sphere(x + .2, y - .15, r1 * .7, r1 * .6, FL[4], 'gloss');
      if (R() < .4) { const e = r1 * .35; sphere(x + Math.cos(a + 3.9) * r1 * .5, y + Math.sin(a + 3.9) * r1 * .5, r1 * .8, e, NC.sclera, 'gloss'); sphere(x + Math.cos(a + 3.9) * r1 * .62, y + Math.sin(a + 3.9) * r1 * .62, r1 * .85, e * .45, NC.pupil, 'solid'); }
      castShadow(x, y, r1 * .4, r1);
    } else {   // 땅에서 솟은 촉수 그루터기 (끝이 말림)
      const h = 1.4 + R() * 1.4, cu = R() < .5 ? 1 : -1; let p = [x, y, 0], th = a;
      for (let q = 1; q <= 6; q++) { const u = q / 6; th += cu * u * .7; const np = [p[0] + Math.cos(th) * .25 * u, p[1] + Math.sin(th) * .25 * u, h * Math.sin(u * 1.4) / Math.sin(1.4)];
        taper(p, np, .34 * (1 - (u - 1 / 6) * .8), .34 * (1 - u * .8), qcol(NC.fleshDD, NC.flesh, u), 'lacq'); p = np; }
      castShadow(x, y, h * .4, .35);
    }
  }
  // 들어온 발판: 서쪽 끝 틈 기둥 둘 (마을로 나가는 길)
  const P = MAP.clearings[0];
  for (const sd of [-1, 1]) { const x = P.x - 2.6, y = P.y + sd * 2.2; if (!inView(x, y)) continue;
    capsule([x, y, 0], [x, y, 2.6], .42, .3, z => z > 2 ? [170, 130, 240] : FL[2], 'rough'); sphere(x, y, 2.8, .22, [236, 210, 255], 'glow'); castShadow(x, y, 1.3, .45); }
}
function obstacles() {
  // 투기장 안은 비워 둬요(즉사 패턴을 피해 달릴 자리). 가장자리 장식은 낭떠러지 쪽이라 막을 것도 없어요
}
// 보스 하나: 투기장 한가운데
// 12/13: 처음엔 능력치 점수·강화 없이 재서(초당 12~15만) 9,800만으로 잡았는데, tools/balance/cp.js '최고'(다 레전더리·무기 +30·방어구 +15·주 능력치 295)로
// 다시 재니 실제 초당 피해가 41만~76만(가운데 63만, tools/nmshot/dps.js BEST=1) → 약 5억 4천만: 최고 장비 둘이 패턴 피하며(절반만 때림) 14분 남짓, 혼자면 28분 남짓(30분 빠듯)
const NM_HPK = 11000;   // 지역 보스(30) 기준 배율 — 혼자든 둘이든 같은 체력(협동 체력 배율을 안 받아요)
function populate() {
  const A = MAP.nm; if (!A || A.none) return null;   // 12/13 날개 던전(불구덩이·포대·회랑)엔 눅타르가 없어요 — 중간보스·잔몹은 nmkeep.js
  spawnEnemy('boss', A.x, A.y, LV_CAP);
  const e = G.enemies[G.enemies.length - 1];
  e.hp = e.maxHp = Math.round(e.maxHp * NM_HPK / 30);
  Object.assign(e, { kind: 'nightmare', bossId: 'nightmare', nm: true, r: 3.1, noclip: true, state: 'sleep', hx: A.x, hy: A.y, yaw: CAM_A, noKb: true });
  return e;
}
// 권장 전투력 (12/13, game.js combatPower·cpEhp·CP_K): n명이 한 판 시간 − 5분 안에(체력은 nmHp: 던전 넷의 합), 패턴을 피하느라 NM_UP만큼만 때린다고 보고 셈
// 12/13 던전 넷 한 판: RUN_MIN분 중 5분 여유, 체력은 넷의 합(D.hpK: 눅타르 체력에 견준 — 날개는 중간보스 1/8 + 잔몹 약 20마리, 둥지는 눅타르 + 잔몹 조금)
// 12/14 다시(사용자: "악몽 권장전투력 계산 다시해서, 반영해줘. 아닌거같아"): 예전엔 실제 초당 피해 ≈ cpAtk × 1.9를 모든 무기에 같이 쓰고 생존은 내 것을 그대로 넣어서,
//   만렙 갓 맞춘 장비(무기 에픽 +15)면 둔기·단검·권갑도 「둘이면 알맞아요」(실제로는 57~83분)였어요(직업 8 × 장비 3단계 중 둘이 OK 23칸, 실제로 되는 건 19칸 · 혼자 OK 12칸, 실제 9칸).
//   tools/balance/classes.js(딜 스킬 빌드, 쿨·마나 지킴)로 잰 실제 ÷ cpAtk가 무기마다 .87(단검)~2.27(지팡이)이라 NM_AR을 무기 종류마다(장비 '좋음' 단계에서 잰 값),
//   생존은 max(내 것, 기준 NM_EHP): 중간보스 기본 한 방(hitBase × K_BOSS × 보스 배율 × 장비 배율)을 NM_HITS번(큰 패턴 두 번쯤) 버티는 만큼.
//   내가 그보다 단단하면 예전처럼 공격만 보고, 무르면 그만큼 공격이 더 있어야 해요. 48칸 중 44칸이 실제 55분 안에 되는지와 맞고(예전 37칸), 틀린 넷은 경계 ±10% 안
const NM_UP = .5, NM_HITS = 5;
const NM_AR = { slash: 1.7, cleave: 2.23, smash: .95, thrust: 1.53, stab: .87, shoot: 2, staff: 2.27, fist: 1.15 }, NM_AR0 = 1.6;
const nmHp = () => mobHpAt(LV_CAP, NM_HPK, true) * DUNS.reduce((a, D) => a + D.hpK, 0);   // 한 판 전체 (날개 셋 + 둥지)
const nmEhp = () => NM_HITS * hitBase(LV_CAP) * ((window.NmKeep && NmKeep.K_BOSS) || 1.55) * BOSS_DMG_ELSE * gearDmgK(LV_CAP);
function nmNeed(n, st = ST) {
  if (typeof cpEhp !== 'function' || typeof CP_K === 'undefined') return 0;
  const kind = (st.mainBase && st.mainBase.kind) || 'slash', ar = NM_AR[kind] || NM_AR0;
  const atk = nmHp() / (n * (RUN_MIN - 5) * 60 * NM_UP * ar);
  return cpRound(CP_K * Math.sqrt(atk * Math.max(nmEhp(), cpEhp(st, C.level))));
}

// uq·uqChance는 도감 표시용(무엇이 몇 %로) — 실제 굴림은 down()이 해요(bossDown이 고유 굴림 앞에서 넘겨줘요)
if (typeof BOSSES !== 'undefined') BOSSES.nightmare = { name: '잠들지 않는 눈 눅타르', home: '악몽의 둥지 · 종결 보스', uq: ['uq_nm_1h', 'uq_nm_2h', 'uq_nm_mc', 'uq_nm_sp', 'uq_nm_dg', 'uq_nm_bw', 'uq_nm_st', 'uq_nm_fs', 'uq_nm_eye', 'uq_nm_ring', 'uq_nm_neck', 'uq_nm_cloak'], uqChance: .015 / 4, uqPer: '상자당' };
/* ======================================================================
   싸움 (12/12, 12/13 즉사는 넷만): 즉사 넷(삼키기·시선·사슬·봉인 실패), 나머지는 최대 체력 비율 강타 · 이번 주 3번 · 30분 안에
   방장(혼자면 나)이 패턴·씨앗·노릴 자리를 정해 친구에게 보내요('nmp'). 두 화면이 같은 씨앗으로 같은 바닥을 짜고,
   판정은 저마다 제 캐릭터만(doom.js와 같은 방식). 봉인·핏줄 사슬처럼 둘이 같이 하는 건 방장이 판정해 알려요('nms'·'nmc'·'nmk').
   둘 다(혼자면 나) 쓰러지면 3초 뒤 둥지 입구에서 다시(보스도 처음부터), 30분 시계는 그동안에도 계속 흘러요.
   ====================================================================== */
// 12/13 (사용자: "중간보스를 각각 던전 하나씩으로 하자 한던전에 3마리랑 최종보스있는게아니라", "매번 시도(입장)할때마다 최종보스가 열리게. 인던 같은느낌")
// 던전 넷: 성의 날개 셋(중간보스 하나씩)과 둥지. 입장 한 번 = 한 판(인던): 이번 주 도전 1번을 쓰고 판(C.nmRun)을 새로 열어요.
// 그 판에서 날개 셋을 정해진 차례로 깨면 둥지가 열려요(깬 날개 보스방 가운데에 다음 던전으로 가는 틈) · 둥지의 눅타르까지 RUN_MIN분(실제 시각).
// 12/13 (사용자: "중간보스는 순서대로 쥐,총쏘는애,뿔달린애 순으로 깨야 , 최종보스 나오는거임. 이전에깻다해서 이어하기럾음", "나갈때 정말 나갈거냐고 물어보기")
// 차례: 기사의 회랑(쥐 기사 그노릭) → 포대(외눈 포병 볼그) → 불구덩이(뿔 마수 우그라스) → 둥지. 판은 둥지를 깨거나, 시간이 다 되거나, 성에서 나가면(도개교·귀환·포기·메인 메뉴·다시 켬) 끝
// — 쓴 도전은 돌아오지 않고 이어 하기도 없어요(나가기 전에 askLeave로 물어봐요). 다음 판은 다시 첫 날개부터
// zone은 map.js ZONES id(nmd가 같은 id) · hpK는 권장 전투력용(눅타르 체력 = 1)
const DUNS = [   // 이 차례대로 깨요 (WINGS 순서 = 판의 차례)
  { id: 'gallery', zone: 'nmGallery', name: '기사의 회랑', boss: 'nkKnight', bn: '갉는 기사 그노릭', where: '동쪽 날개', hpK: 1 / 8 + .03 },
  { id: 'battery', zone: 'nmBattery', name: '포대', boss: 'nkGunner', bn: '외눈 포병 볼그', where: '남쪽 날개', hpK: 1 / 8 + .03 },
  { id: 'pit', zone: 'nmPit', name: '불구덩이', boss: 'nkBrute', bn: '불구덩이 마수 우그라스', where: '북쪽 날개', hpK: 1 / 8 + .03 },
  { id: 'nest', zone: 'nightmare', name: '악몽의 둥지', boss: 'nightmare', bn: '잠들지 않는 눈 눅타르', where: '깨진 봉인문 너머', hpK: 1.01 },
];
const WINGS = DUNS.slice(0, 3);
const RUN_MIN = 60, RUN_MS = RUN_MIN * 60000;   // 한 판: 날개 셋 + 둥지 (예전 한 던전 성 50분 + 던전 넷 오가는 시간)
function dunOf(d) { return DUNS.find(q => q.id === d) || DUNS[3]; }
const dunHere = () => dunOf(MAP && MAP.nmd);
const WEEK_N = 3, CHAIN_D = 12, SEAL_T = 30, SEAL_R = 1.7, SOLO_LIT = 3, CO_LIT = .5, GATES = [.66, .33];
const REVIVE_K = 3;   // 협동: 쓰러진 사람이 친구 옆에서 일어나기까지 coop.js REVIVE_T(10초) × 3
const UQ_P = .015;    // 고유 장비: 예전 처치당 1.5% (사용자 12/13: "확률은 1%대로"). 12/13부터 상자 안에서 그 1/4(nmbox.js UQ_K) — 도감 BOSSES.nightmare.uqChance는 상자당
const PAL = ['#12020a', '#3a0618', '#7a1030', '#c81e4a', '#ff5a8a', '#ffc0e0', '#ffffff'];
const VPAL = ['#140820', '#3a1250', '#6a2a8a', '#a24ad0', '#e296ff', '#f6dcff', '#ffffff'];
const CO = () => window.Coop && Coop.on && Coop.synced && Coop.peer && Coop.peer.M ? Coop : null;
const role = () => window.Coop && Coop.on && Coop.guest ? 'g' : 'h';
const leads = () => !(window.Coop && Coop.on && Coop.guest);   // 혼자거나 방장: 패턴을 정하고 판정을 알려요
function posOf(who) {   // 'h' 방장(혼자면 나) · 'g' 친구 — 쓰러진 사람은 없음
  if (who === role()) return G.over ? null : G.player;
  const c = CO(); return c && !c.peer.dead ? c.peer.M : null;
}
const bossE = () => { for (const e of G.enemies) if (e.nm) return e; return null; };
const easeO = u => 1 - (1 - u) * (1 - u);

/* ---------- 땅 모양 (x, y) → 죽는 자리인지 ---------- */
const K = {
  disc: (cx, cy, r) => (x, y) => (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r,
  ann: (cx, cy, r0, r1) => (x, y) => { const d = (x - cx) * (x - cx) + (y - cy) * (y - cy); return d >= r0 * r0 && d < r1 * r1; },
  ray: (cx, cy, a, r0, r1, hw) => { const ux = Math.cos(a), uy = Math.sin(a); return (x, y) => { const dx = x - cx, dy = y - cy, s = dx * ux + dy * uy; return s > r0 && s < r1 && Math.abs(dx * uy - dy * ux) < hw; }; },
  sec: (cx, cy, a, half, r0, r1) => (x, y) => { const dx = x - cx, dy = y - cy, d = dx * dx + dy * dy; return d >= r0 * r0 && d < r1 * r1 && Math.abs(angD(Math.atan2(dy, dx), a)) < half; },
  or: (...f) => (x, y) => { for (const g of f) if (g(x, y)) return true; return false; },
};

/* ---------- 패턴 ---------- */
// 즉사(kill)는 넷만: 오래 보이는 삼키기·규칙이 분명한 시선·둘이 푸는 사슬·봉인 실패. 나머지는 최대 체력 비율 피해(k, 방어도 무시, 구르기 무적이면 피함)
const PAT = {
  slam:   { n: '촉수 내려찍기', h: '빗금 친 줄 밖으로 비켜요', k: .55 },
  whip:   { n: '기습 채찍', h: '0.5초! 바로 옆으로 비켜요', k: .35 },
  sweep:  { n: '휩쓸기', h: '몸에 바짝 붙거나 반대쪽으로', k: .7 },
  devour: { n: '삼키기', h: '끌려가지 말고 옆·뒤로 멀리', kill: true },
  erupt:  { n: '땅 뚫는 촉수', h: '멈추지 말고 계속 움직여요', k: .3 },
  beam:   { n: '눈빛 광선', h: '조준이 멈추면 바로 옆으로', k: .75 },
  gaze:   { n: '악몽의 시선', h: '눈을 보지 말고 등을 돌려요', kill: true },
  rings:  { n: '고리 터뜨리기', h: '먼저 터지는 고리 반대쪽에 섰다가 바로 건너요', k: .6 },
  chain:  { n: '핏줄 사슬', h: `묶인 둘이 ${CHAIN_D}칸 넘게 떨어져요`, kill: true },
  seal:   { n: '꿈의 봉인', h: '두 봉인 위에 동시에 서요 · 30초 안에', kill: true },
};
const LAST_K = 1.2;   // 33% 아래(마지막 단계)는 강타 피해 ×1.2
const POOL = [
  ['slam', 'whip', 'sweep', 'devour', 'erupt', 'beam'],
  ['slam', 'whip', 'sweep', 'devour', 'erupt', 'beam', 'gaze', 'rings', 'chain', 'gaze', 'rings'],
  ['slam', 'whip', 'sweep', 'devour', 'erupt', 'beam', 'gaze', 'rings', 'chain', 'gaze', 'rings'],
];
const COMBO = [['rings', 'whip'], ['gaze', 'erupt'], ['sweep', 'beam'], ['slam', 'erupt'], ['devour', 'whip'], ['chain', 'beam'], ['rings', 'beam'], ['gaze', 'slam']];
const SEAL_POOL = ['whip', 'erupt', 'beam'];
const GAP = [2.6, 2.1, 1.5];
const RAYW = 1.4;
let WID = 0;
const tt = (c, s) => Math.max(.5, s * c.tk);
const wave = (c, o) => { const w = Object.assign({ id: ++WID, t0: 0, done: false, ready: !o.setup }, o); if (w.show == null) w.show = w.t0; c.W.push(w); return w; };
const BUILD = {
  slam(c) {
    const A = c.A, R = c.rnd, n = [3, 4, 5][c.ph], angs = [];
    for (const who of ['h', 'g']) if (c.T[who]) angs.push(Math.atan2(c.T[who][1] - A.y, c.T[who][0] - A.x) + (R() - .5) * .16);
    for (let k = 0; k < 80 && angs.length < n; k++) { const a = R() * TAU; if (angs.every(b => Math.abs(angD(a, b)) > .62)) angs.push(a); }
    const at1 = tt(c, 1.3);
    wave(c, { at: at1, kill: K.or(...angs.map(a => K.ray(A.x, A.y, a, 2.4, A.r + 2, RAYW))), tents: angs.map(a => ({ kind: 'thick', a, reach: A.r })), boom: 'slam', angs });
    if (c.ph >= 1) {
      const b2 = angs.map(a => a + (R() < .5 ? -1 : 1) * .36);
      wave(c, { t0: at1, show: .3, at: at1 + tt(c, .8), kill: K.or(...b2.map(a => K.ray(A.x, A.y, a, 2.4, A.r + 2, RAYW))), tents: b2.map(a => ({ kind: 'thick', a, reach: A.r })), boom: 'slam', angs: b2 });
    }
  },
  whip(c) {   // 0.5초 채찍: 맞을 사람 자리를 그 순간에 재요
    const A = c.A, N = [3, 3, 4][c.ph];
    for (const who of ['h', 'g']) if (c.T[who]) for (let i = 0; i < N; i++) {
      const t0 = .3 + i * .62 + (who === 'g' ? .31 : 0);
      wave(c, { t0, at: t0 + .5, who, boom: 'whip', setup(w) {
        const p = posOf(who); if (!p) { w.kill = null; return; }
        const a = Math.atan2(p.y - A.y, p.x - A.x), d = Math.hypot(p.x - A.x, p.y - A.y), L = Math.min(A.r + 2, d + 3.5);
        w.kill = K.ray(A.x, A.y, a, 2.4, L, 1.1); w.tents = [{ kind: 'whip', a, reach: L - .5 }]; w.angs = [a]; w.len = L;
      } });
    }
  },
  sweep(c) {
    const A = c.A, R = c.rnd, ws = ['h', 'g'].filter(w => c.T[w]), who = ws[Math.floor(R() * ws.length)] || 'h', q = c.T[who] || [A.x + 1, A.y];
    const a = Math.atan2(q[1] - A.y, q[0] - A.x), half = 1.83, HUG = 4.7, hug = K.disc(A.x, A.y, HUG), at1 = tt(c, 1.7);
    const fan = a0 => [-1.1, -.37, .37, 1.1].map(d => ({ kind: 'thick', a: a0 + d, reach: A.r }));
    wave(c, { at: at1, kill: K.sec(A.x, A.y, a, half, HUG, A.r + 2), hl: hug, boom: 'sweep', sa: a, tents: fan(a) });
    if (c.ph >= 1) wave(c, { t0: at1, show: .2, at: at1 + tt(c, 1), kill: K.sec(A.x, A.y, a + Math.PI, half, HUG, A.r + 2), hl: hug, boom: 'sweep', sa: a + Math.PI, tents: fan(a + Math.PI) });
  },
  devour(c) {
    const A = c.A, T = tt(c, 2.6);
    c.pull = { v0: 1.3, v1: 4.3, t1: T };
    c.pose = { maw: 1.25, gape: 1, open: 1.3, hot: .8, puff: .5, rise: .2 };
    wave(c, { at: T, kill: K.or(K.disc(A.x, A.y, 6.8), K.sec(A.x, A.y, CAM_A, .6, 0, A.r + 2)), boom: 'devour' });
  },
  erupt(c) {   // 발밑에서 솟는 촉수: 앞 것이 터지는 순간 지금 자리를 재요 (1.0 → 0.7 → 0.5 → 0.5초)
    const S0 = [1, .7, .5, .5, .5].slice(0, c.ph >= 2 ? 5 : 4);
    for (const who of ['h', 'g']) if (c.T[who]) {
      let t = .25 + (who === 'g' ? .2 : 0);
      for (const s of S0) { const d = Math.max(.5, s * c.tk);
        wave(c, { t0: t, at: t + d, who, boom: 'erupt', setup(w) { const p = posOf(who); w.kill = p ? K.disc(p.x, p.y, 1.9) : null; w.pt = p ? [p.x, p.y] : null; } });
        t += d; }
    }
  },
  beam(c) {   // 눈빛 광선: 1.1초 따라오다 멈추고 0.5초 뒤 쏴요
    const A = c.A, N = [2, 2, 3][c.ph];
    c.pose = { open: 1.35, hot: 1, dil: 0, glow: .9 };
    c.track = [];
    for (const who of ['h', 'g']) if (c.T[who]) for (let i = 0; i < N; i++) {
      const t0 = 1.25 + i * 1.65 + (who === 'g' ? .5 : 0);
      c.track.push({ who, a: t0 - 1.1, b: t0 });
      wave(c, { t0, at: t0 + .5, who, boom: 'beam', setup(w) {
        const p = posOf(who); if (!p) { w.kill = null; return; }
        const a = Math.atan2(p.y - A.y, p.x - A.x); w.kill = K.ray(A.x, A.y, a, 2.2, A.r + 2, 1.25); w.angs = [a];
      } });
    }
  },
  gaze(c) {   // 악몽의 시선: 그 순간 눈 쪽을 보고 있으면(앞 80° 안) 쓰러져요
    const T = tt(c, 2.2);
    c.pose = { open: 1.55, hot: 1, dil: 0, glow: 1, rise: .35, puff: .3 };
    c.gaze = { t1: T };
    wave(c, { at: T, boom: 'gaze', killP: p => Math.abs(angD(p.yaw || 0, Math.atan2(c.A.y - p.y, c.A.x - p.x))) < 1.4 });
  },
  rings(c) {   // 안 고리·바깥 고리가 0.55초 사이로 번갈아 터져요
    const A = c.A, R = c.rnd, rs = 7.4 + R() * 2.2, outer = R() < .5, n = c.ph >= 2 ? 3 : 2;
    const O = K.ann(A.x, A.y, rs, A.r + 2), I = K.disc(A.x, A.y, rs);
    let t = tt(c, 1.6), prev = 0;
    for (let i = 0; i < n; i++) { const o = (i % 2 === 0) === outer; wave(c, { t0: prev, show: 0, at: t, kill: o ? O : I, boom: 'ring', rr: rs, outer: o }); prev = t; t += .55; }
  },
  chain(c) {   // 핏줄 사슬: 둘이 묶여요(혼자면 땅에서 솟은 촉수 눈에) — 정한 때까지 CHAIN_D칸 넘게 떨어져야
    const A = c.A, R = c.rnd, T = tt(c, 4.6);
    c.pose = { glow: 1, hot: .6, puff: .3 };
    if (c.T.h && c.T.g) c.chain = { a: 'h', b: 'g', at: T };
    else {
      const who = c.T.h ? 'h' : 'g', q = c.T[who] || [A.x + 6, A.y]; let ax = q[0] + 3, ay = q[1];
      for (let k = 0; k < 40; k++) { const a = R() * TAU, d = 2.5 + R() * 1.5, x = q[0] + Math.cos(a) * d, y = q[1] + Math.sin(a) * d, r = Math.hypot(x - A.x, y - A.y); if (r < A.r - 1.5 && r > 4.5) { ax = x; ay = y; break; } }
      c.chain = { a: who, anchor: [ax, ay], at: T };
    }
  },
};

/* ---------- 보스 한 마리의 싸움 상태 ---------- */
function fight(e) { return e.nmF || (e.nmF = { casts: [], cd: 3, last: [], gate: 0, seal: null, rel: [], spikes: [], fx: [] }); }
function resetFight(e) {
  const F = e.nmF; if (F) for (const c of F.casts) c.dead = true;
  e.nmF = null; e.nmTent = {}; e.nmBusy = {}; e.nmPose = null;
}
// 촉수 하나를 빌려 써요: 그 각에 가장 가까운 쉬는 촉수
function grabTent(e, kind, a, until) {
  const S0 = shape(e); let best = null, bd = 9;
  e.nmBusy = e.nmBusy || {};
  for (const T of S0.T) { if (T.kind !== kind || (e.nmBusy[T.id] || 0) > G.time) continue; const d = Math.abs(angD(T.a, a)); if (d < bd) { bd = d; best = T; } }
  if (!best) return null;
  e.nmBusy[best.id] = until; return best;
}
const extFor = (T, reach) => clamp((reach / NK - T.rb) / T.L, .6, 2.3);
function tentUp(c, w) {
  const e = c.e; if (!w.tents) return;
  e.nmTent = e.nmTent || {};
  w.held = [];
  const dur = w.at - c.t;
  for (const q of w.tents) {
    const T = grabTent(e, q.kind, q.a, G.time + dur + .8); if (!T) continue;
    e.nmTent[T.id] = { lift: q.kind === 'whip' ? .7 : 1, aim: q.a, ext: q.kind === 'whip' ? .9 : .8, snap: dur < .7 ? 14 : 6 };
    w.held.push([T, q]);
  }
}
function tentDown(c, w) {
  const e = c.e, F = fight(e); if (!w.held) return;
  for (const [T, q] of w.held) { e.nmTent[T.id] = { lift: 0, slam: 1, aim: q.a, ext: extFor(T, q.reach), snap: 34 }; F.rel.push({ id: T.id, at: G.time + .6 }); }
}

/* ---------- 시작: 방장(혼자면 나)이 고르고 친구에게 알려요 ---------- */
function targetsNow() {
  const T = {}; for (const w of ['h', 'g']) { const p = posOf(w); if (p) T[w] = [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100]; }
  return T;
}
function cast(e, id, seed, T, ph, net) {
  const A = MAP.nm, F = fight(e);
  const c = { id, e, A, P: PAT[id], seed, rnd: rngOf(seed), T, ph, tk: ph >= 2 ? .8 : 1, t: 0, W: [], net: !!net, pose: null, beatAt: -9 };
  BUILD[id](c);
  c.end = Math.max(.6, ...c.W.map(w => w.at)) + .4;
  if (c.chain) c.end = Math.max(c.end, c.chain.at + .5);
  F.casts.push(c);
  if (c.pose) e.nmPose = c.pose;
  return c;
}
function begin(e, ids, ph) {   // 방장·혼자: 한 번에 하나(마지막 단계는 둘을 겹쳐서)
  const T = targetsNow(), cs = [];
  for (const id of ids) { const seed = Math.random() * 4294967296 | 0; cs.push(cast(e, id, seed, T, ph, false)); send({ t: 'nmp', id, seed, T, ph }); }
  announce(e, cs.map(c => c.P));
}
function announce(e, Ps) {
  banner(Ps.map(P => P.n).join(' · '), Ps.map(P => P.h).join(' / '), Ps.map(P => P.kill ? '즉사' : `체력 ${Math.round(P.k * (e.nmF && Math.min(2, e.nmF.gate) >= 2 ? LAST_K : 1) * 100)}%`).join(' · '), Ps.some(P => P.kill));
  sound('doom_toll', .85); if (window.bossVoice) bossVoice(e, 'roar', 1.2);
  G.shake = Math.max(G.shake, .4); fsQuake('v', 5, .6, 9);
  pfx('charge-up', e.x, e.y, { z: 4, r: 2.6, life: 1.2, palette: VPAL });
}
const send = m => { if (window.Coop && Coop.on && Coop.synced && Coop.nmSend) Coop.nmSend(m); };

/* ---------- AI (방장·혼자, 몹 루프 안): 깨기·체력 문턱·다음 패턴 고르기 ---------- */
function ai(e, dt, dx, dy, dist, p, over) {
  e.vx = e.vy = 0; e.x = e.hx; e.y = e.hy; e.yaw = CAM_A; e.gauge = 0; e.stun = 0; e.slow = 0; e.slowT = 0; e.fearT = 0;
  const F = fight(e);
  if (e.state === 'sleep') { if (!e.awake) return; e.state = 'roar'; e.t = 2.4; F.cd = 3.4; return; }
  if (G.bossIntro) return;
  // 체력 문턱(66%·33%): 봉인이 깨질 때까지 그 아래로 안 내려가요
  if (F.seal) e.hp = Math.max(e.hp, F.seal.gate * e.maxHp);
  else if (F.gate < GATES.length && e.hp <= GATES[F.gate] * e.maxHp) { e.hp = Math.max(1, Math.round(GATES[F.gate] * e.maxHp)); startSeal(e, F, Math.random() * 4294967296 | 0); return; }
  if (e.state === 'roar' || e.state === 'groggy') { if (e.t <= 0) e.state = 'idle'; else return; }
  const busy = F.casts.length > 0;
  e.state = busy ? 'castW' : 'idle';
  if (busy) return;
  if ((F.cd -= dt) > 0) return;
  const ph = Math.min(2, F.gate), sealed = !!F.seal;
  const pool = (sealed ? SEAL_POOL : POOL[ph]).filter(id => !F.last.includes(id) && (id !== 'chain' || true));
  let ids;
  if (!sealed && ph >= 2 && Math.random() < .6) ids = COMBO.filter(q => !q.some(id => F.last.includes(id)))[0] && COMBO[Math.floor(Math.random() * COMBO.length)];
  if (!ids) ids = [pool[Math.floor(Math.random() * pool.length)] || 'whip'];
  F.last = [...ids, ...F.last].slice(0, sealed ? 1 : 3);
  begin(e, ids, ph);
  F.cd = sealed ? 3.2 : GAP[ph];
  e.state = 'castW';
}

/* ---------- 매 프레임 (방장·친구·혼자 모두, 몹 루프 밖) ---------- */
function runCast(c, dt) {
  const e = c.e, p = G.player;
  c.t += dt;
  for (const w of c.W) {
    if (!w.ready && c.t >= w.t0) { w.ready = true; w.setup(w); }
    if (w.ready && !w.up && c.t >= w.t0) { w.up = true; tentUp(c, w); }
  }
  // 똑딱: 가장 급한 차례 기준으로 빨라져요
  let w0 = null; for (const w of c.W) if (!w.done && w.ready && c.t >= w.t0 && (!w0 || w.at < w0.at)) w0 = w;
  if (w0) {
    const k = clamp((c.t - w0.t0) / Math.max(.01, w0.at - w0.t0), 0, 1), iv = lerp(.7, .16, k * k);
    if (c.t - c.beatAt >= iv) { c.beatAt = c.t; sound('doom_tick', .45 + .4 * k); }
    if (!w0.rise && w0.at - w0.t0 > 1 && w0.at - c.t < .9) { w0.rise = true; sound('doom_riser', .6); }
  }
  for (const w of c.W) if (w.ready && !w.done && c.t >= w.at) fire(c, w);
  // 삼키기: 갈수록 세게 끌어당겨요
  if (c.pull && c.t < c.pull.t1 && !G.over && !p.leap) {
    const P = c.pull, k = clamp(c.t / P.t1, 0, 1), v = lerp(P.v0, P.v1, k), ddx = c.A.x - p.x, ddy = c.A.y - p.y, d = Math.hypot(ddx, ddy);
    if (d > 3.4) moveBy(p, ddx / d * v * dt, ddy / d * v * dt, .4);
    if (Math.random() < .7) { const a = Math.random() * TAU, r = 4 + Math.random() * 10; G.sparks.push({ x: c.A.x + Math.cos(a) * r, y: c.A.y + Math.sin(a) * r, z: .1 + Math.random() * .6, vx: -Math.cos(a) * (5 + 5 * k), vy: -Math.sin(a) * (5 + 5 * k), vz: 0, t: 0, life: r / (7 + 5 * k), color: [200, 90, 150], small: true, float: true }); }
  }
  if (c.chain && !c.chain.done && c.t >= c.chain.at) chainJudge(c);
  if (c.t >= c.end) endCast(c);
}
function endCast(c) {
  const e = c.e, F = fight(e);
  c.dead = true; F.casts = F.casts.filter(q => q !== c);
  if (e.nmPose === c.pose) { const o = F.casts.find(q => q.pose); e.nmPose = o ? o.pose : null; }
}
function fire(c, w) {
  w.done = true;
  tentDown(c, w);
  boom(c, w);
  const p = G.player;
  if (G.over || c.dead) return;
  if (w.killP ? w.killP(p) : w.kill && Math.hypot(p.x - c.A.x, p.y - c.A.y) < c.A.r + 2.5 && w.kill(p.x, p.y)) { if (c.P.kill) die(c.P.n); else hit(c, w); }
}
function boom(c, w) {
  const A = c.A, e = c.e, F = fight(e), p = G.player;
  const pts = (k, n) => { const out = []; for (let q = 0; q < 300 && out.length < n; q++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (A.r + .5), x = A.x + Math.cos(a) * d, y = A.y + Math.sin(a) * d; if (k(x, y) && Math.hypot(x - p.x, y - p.y) < 13 && !out.some(o => Math.hypot(o[0] - x, o[1] - y) < 2.4)) out.push([x, y]); } return out; };
  switch (w.boom) {
    case 'slam': for (const a of w.angs) { for (const d of [5.5, 10, 14.5]) { const x = A.x + Math.cos(a) * d, y = A.y + Math.sin(a) * d; shock(x, y, { r: 1.6, col: [255, 70, 110], n: 6 }); } pfx('ground-slam', A.x + Math.cos(a) * 8, A.y + Math.sin(a) * 8, { r: 2, palette: PAL, light: .6 }); }
      bossImpact(A.x, A.y, 2.2, { snd: 'giant_slam' }); break;
    case 'whip': { const a = w.angs ? w.angs[0] : 0, L = w.len || 8; pfx('whip-crack', A.x + Math.cos(a) * L * .7, A.y + Math.sin(a) * L * .7, { r: 1.8, palette: PAL, light: .7, angle: a });
      sound('swish', 1); sound('sk_whoosh', .7); shock(A.x + Math.cos(a) * L * .8, A.y + Math.sin(a) * L * .8, { r: 1.2, col: [255, 90, 140], n: 6 }); G.shake = Math.max(G.shake, .25); break; }
    case 'sweep': for (const [x, y] of pts(w.kill, 6)) pfx('shadow-tendrils', x, y, { r: 1.6, palette: VPAL, light: .6 }); sound('boss_whirl', 1); bossImpact(A.x, A.y, 1.6, {}); break;
    case 'devour': pfx('implosion', A.x, A.y, { z: 1.5, r: 4.5, palette: PAL, light: 1 }); for (const [x, y] of pts(w.kill, 4)) pfx('dark-explosion', x, y, { r: 1.6, palette: PAL, light: .6 }); sound('doom_blast'); sound('squelch', 1); G.shake = Math.max(G.shake, .8); break;
    case 'erupt': if (w.pt) { F.spikes.push({ x: w.pt[0], y: w.pt[1], t0: G.time, T: .95, s: Math.random() * 9 }); pfx('earth-spike', w.pt[0], w.pt[1], { r: 1.5, palette: PAL, light: .5 }); dustRing(w.pt[0], w.pt[1], 7, 1, [120, 50, 80]); sound('ground_crack', .9); G.shake = Math.max(G.shake, .3); } break;
    case 'beam': if (w.angs) { F.fx.push({ k: 'beam', a: w.angs[0], t0: G.time, T: .32 }); const a = w.angs[0]; for (const d of [6, 11]) pfx('smite', A.x + Math.cos(a) * d, A.y + Math.sin(a) * d, { r: 1.4, palette: PAL, light: .8 }); sound('sk_beam', 1); G.shake = Math.max(G.shake, .45); } break;
    case 'gaze': F.fx.push({ k: 'gaze', t0: G.time, T: .5 }); sound('sk_curse', 1); sound('doom_blast', .7); G.flash = Math.max(G.flash || 0, .5); pfx('hex-sigil', A.x, A.y, { z: 4.2, r: 2.4, palette: VPAL, light: 1 }); break;
    case 'ring': for (const [x, y] of pts(w.kill, 7)) pfx('dark-explosion', x, y, { r: 1.5, palette: w.outer ? PAL : VPAL, light: .6 }); sound('doom_blast', .9); G.shake = Math.max(G.shake, .6); fsQuake('v', 7, .5, 9); break;
  }
}
// 강타: 최대 체력 비율(방어도 무시). 구르기·무적이면 피하고, 막 세운 방패·피해 감소·보호막은 깎아요
function hit(c, w) {
  const p = G.player, P = c.P; if (G.over) return;
  const k = P.k * (c.ph >= 2 ? LAST_K : 1);
  if (NM._god) { NM._god(P.n, k); return; }   // 시험: 맞은 것만 기록
  if (p.iframe > 0 || p.veilT > 0) { burst(p.x, p.y, 1.1, 6, [230, 220, 255]); return; }
  let dmg = ST.maxHp * k;
  if (p.guardT > 0) dmg *= .7;
  if (p.drT > 0) dmg *= 1 - (p.drK || 0);
  if (p.barrier > 0) { const ab = Math.min(p.barrier, dmg); p.barrier -= ab; dmg -= ab; burst(p.x, p.y, 1.1, 8, [170, 220, 255]); }
  dmg = Math.round(dmg);
  if (dmg > 0) { p.hp -= dmg; addFloater(p.x, p.y, 2.2, dmg, HURT, false, p); }
  p.iframe = .6; p.hurt = .25; p.combatT = 0;
  sound('hurt_boss', .9); G.shake = Math.max(G.shake, .45); G.hitstop = .06; padRumble(.8, .6, 220);
  const a = Math.atan2(p.y - c.A.y, p.x - c.A.x); fsKick(a, 6); fsQuake(a, 4, .3, 20);
  pfx('blunt-hit', p.x, p.y, { z: 1, k: 1.2, light: .5, angle: a, palette: PAL });
  if (p.hp <= 0) { p.hp = 0; p.heal = 0; G.over = true; sound('fail'); setStatus(`「${P.n}」에 쓰러졌어요`, 1e9); }
  hud();
}
function die(name) {
  const p = G.player; if (G.over) return;
  if (NM._god) { NM._god(name); return; }   // 시험(tools/nmshot/fight.js): 죽는 대신 기록만
  p.hp = 0; p.heal = 0; p.hurt = .25; G.over = true;
  sound('doom_kill'); sound('fail');
  pfx('dark-explosion', p.x, p.y, { r: 1.5, palette: PAL, light: .8 });
  burst(p.x, p.y, 1, 26, [200, 30, 90]);
  setStatus(`「${name}」에 쓰러졌어요`, 1e9);
  hud();
}
// 핏줄 사슬 판정: 혼자면 나, 협동이면 방장이 둘 사이를 재서 알려요
function chainJudge(c) {
  const H = c.chain; H.done = true;
  if (c.net) return;   // 친구 쪽: 방장이 'nmc'로 알려 줘요
  const pa = posOf(H.a), pb = H.anchor ? { x: H.anchor[0], y: H.anchor[1] } : posOf(H.b);
  if (!pa || !pb) { snap(c, true); return; }   // 한 사람이 이미 쓰러졌으면 사슬도 끊겨요
  const ok = Math.hypot(pa.x - pb.x, pa.y - pb.y) >= CHAIN_D;
  snap(c, ok); send({ t: 'nmc', ok: ok ? 1 : 0 });
}
function snap(c, ok) {
  const H = c.chain; H.res = ok ? 1 : -1; H.resT = G.time;
  if (ok) { sound('doom_safe'); setStatus('핏줄 사슬이 끊어졌어요!', 2); const pa = posOf(H.a); if (pa) pfx('blessing', pa.x, pa.y, { r: 1, light: .6 }); }
  else { sound('doom_blast'); die(c.P.n); }
}

/* ---------- 꿈의 봉인 (66%·33%): 두 봉인에 동시에 — 혼자면 3초 안에 둘 다 ---------- */
function sealOf(seed, gate) {
  const A = MAP.nm, R = rngOf(seed), a0 = R() * TAU, pts = [a0, a0 + 1.92].map(a => [A.x + Math.cos(a) * 10, A.y + Math.sin(a) * 10]);
  return { pts, t: 0, lit: [0, 0], on: [0, 0], gate, seed, said: [0, 0] };
}
function startSeal(e, F, seed) {
  F.seal = sealOf(seed, GATES[F.gate]); F.gate++;
  for (const c of F.casts) endCast(c);
  e.state = 'roar'; e.t = 1.6; F.cd = 4.5; F.last = [];
  send({ t: 'nmp', id: 'seal', seed, gate: F.gate });
  sealFx(e);
}
function sealFx(e) {
  banner(PAT.seal.n, CO() ? PAT.seal.h : `봉인 둘을 ${SOLO_LIT}초 안에 차례로 밟아요 · 30초 안에`);
  sound('doom_toll', 1); sound('sk_ward', 1); if (window.bossVoice) bossVoice(e, 'roar', 1.3);
  pfx('divine-shield', e.x, e.y, { z: 2.5, r: 4, palette: VPAL, light: 1, life: 1.6 });
  G.shake = Math.max(G.shake, .7); fsQuake('v', 8, .9, 9);
  const F = fight(e); for (const q of F.seal.pts) pfx('rune-circle', q[0], q[1], { r: 1.8, palette: VPAL, light: .9, life: 2 });
}
function sealTick(e, F, dt) {
  const S0 = F.seal; S0.t += dt;
  if (!leads()) return;   // 친구 쪽: 방장이 'nms'로 알려 줘요
  const LIT = CO() ? CO_LIT : SOLO_LIT, was = S0.lit.map(v => v > 0 ? 1 : 0).join();
  S0.pts.forEach((q, i) => {
    let on = 0; for (const w of ['h', 'g']) { const p = posOf(w); if (p && Math.hypot(p.x - q[0], p.y - q[1]) < SEAL_R) on = 1; }
    S0.on[i] = on; S0.lit[i] = on ? LIT : Math.max(0, S0.lit[i] - dt);
    if (on && !S0.said[i]) { S0.said[i] = 1; sound('fs_bell', .8); pfx('holy-pillar', q[0], q[1], { r: 1.2, palette: VPAL, light: .9 }); }
    if (!on && S0.lit[i] <= 0) S0.said[i] = 0;
  });
  const now = S0.lit.map(v => v > 0 ? 1 : 0).join();
  if (now !== was) send({ t: 'nms', l: S0.lit.map(v => v > 0 ? 1 : 0) });
  if (S0.lit[0] > 0 && S0.lit[1] > 0) { sealBreak(e, F); send({ t: 'nms', b: 1 }); return; }
  if (S0.t > SEAL_T) { send({ t: 'nmk' }); F.seal = null; die(PAT.seal.n); setStatus('봉인을 못 깨서 악몽이 깨어났어요', 1e9); }
}
function sealBreak(e, F) {
  const S0 = F.seal; if (!S0) return;
  for (const q of S0.pts) { pfx('ice-shatter', q[0], q[1], { z: 1, r: 1.8, palette: VPAL, light: .9 }); burst(q[0], q[1], 1, 20, [230, 180, 255]); }
  pfx('ice-shatter', e.x, e.y, { z: 2.4, r: 4, palette: VPAL, light: 1 });
  F.seal = null; for (const c of F.casts) endCast(c);
  if (leads()) { e.state = 'groggy'; e.t = 8; e.vulnT = 8; e.vulnK = .5; F.cd = 1; }
  sound('doom_break'); bossStagger(e); G.flash = Math.max(G.flash || 0, .35); G.shake = Math.max(G.shake, .6);
  setStatus('봉인을 깼어요! 8초 그로기 · 받는 피해 +50%', 3);
}

/* ---------- 전멸 · 30분 · 이번 주 3번 ---------- */
const weekNo = () => { const d = new Date(), days = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); return Math.floor((days + 3) / 7); };   // 월요일 0시(이 기기 시각)부터 한 주
// 12/13 사용자: "횟수 초기화해줘" — 이 값이 캐릭터의 C.nmRst와 다르면 이번 주 쓴 횟수를 한 번 지워요(다시 초기화하려면 1 올리기)
// 2: 던전이 넷(한 판 = 날개 셋 → 둥지)으로 바뀌어(같은 날) 이번 주를 새로 3/3
const NM_RESET = 2;
// 이번 주: C.nmWk = { w: 주 번호, n: 쓴 도전 수 } · 지금 판: C.nmRun = { id, t0, end, paid, k: { 깬 날개 id: 1 }, done }
function week() {
  if (C && C.nmRst !== NM_RESET) { C.nmRst = NM_RESET; delete C.nmWk; delete C.nmRun; saveDirty = true; }
  let W = C.nmWk;
  if (!W || W.w !== weekNo()) W = C.nmWk = { w: weekNo(), n: 0 };
  if (typeof W.n !== 'number') W.n = 0;
  return W;
}
const usedNow = () => week().n;
const leftNow = () => Math.max(0, WEEK_N - usedNow());
function spend() { if (leftNow() <= 0) return false; week().n++; saveDirty = true; return true; }
const runNow = () => { week(); const R = C.nmRun; return R && !R.done && Date.now() < R.end ? R : null; };
function newRun(id, paid, end) { C.nmRun = { id: id || (Date.now().toString(36) + ((Math.random() * 1e6) | 0).toString(36)), t0: Date.now(), end: end || Date.now() + RUN_MS, paid: !!paid, k: {}, done: false }; saveDirty = true; return C.nmRun; }
const wingDone = d => { const R = runNow(); return !!(R && R.k && R.k[d]); };
const wingsDone = () => WINGS.filter(D => wingDone(D.id)).length;
const nestOpen = () => !!runNow() && wingsDone() >= WINGS.length;
const nextDun = () => WINGS.find(D => !wingDone(D.id)) || DUNS[3];
const runTitle = D => `${D.id === 'nest' ? '악몽의 둥지' : `악몽의 성 · ${D.name}`}`;
// 날개 중간보스를 쓰러뜨림 (nmkeep.js NK.down): 이 판에 깬 날개로 적고, 보스방 가운데에 다음 던전(남은 날개 · 셋 다면 둥지)으로 가는 틈을 열어요
function wingDown(e) {
  const D = dunHere(), R = runNow(), before = nestOpen();
  if (R) { R.k[D.id] = 1; saveDirty = true; }
  const pay = R ? R.paid !== false : !RUN || RUN.paid !== false;
  if (RUN) RUN.wing = true;
  const room = e.room && window.NmKeep && NmKeep.roomById ? NmKeep.roomById(e.room) : null, M = MAP;
  if (R) later(2.4, () => { if (MAP === M) openPortal(room ? room.x : e.hx ?? e.x, room ? room.y : e.hy ?? e.y); });
  return { n: wingsDone(), opened: !before && nestOpen(), pay, next: R ? nextDun() : null };
}
// 다음 던전으로 가는 틈: 그 판이 남아 있는 동안, 방장(혼자면 나)이 밟으면 둘 다 넘어가요(친구는 방장을 따라)
function openPortal(x, y) {
  MAP.nmPortal = { x, y, t0: G.time };
  const D = nextDun();
  sound('rift_warp', .9); sound('gate', .6); G.shake = Math.max(G.shake, .3);
  pfx('implosion', x, y, { z: 1, r: 2.4, palette: VPAL, light: 1 }); later(.4, () => pfx('halo', x, y, { z: 1.4, r: 2.2, palette: VPAL, light: 1 }));
  toast(`${D.id === 'nest' ? '둥지로 가는 틈이 열렸어요' : `다음 날개 「${D.name}」로 가는 틈이 열렸어요`}<small>보스방 가운데 · 밟으면 넘어가요${CO() ? ' (방장이 밟으면 같이)' : ''} · 성에서 나가면 이번 도전은 끝나요</small>`, 5);
}
function portalTick() {
  const PT = MAP.nmPortal; if (!PT) return;
  if (typeof PFX !== 'undefined' && (!PT.fx || !PFX.includes(PT.fx))) PT.fx = pfx('portal', PT.x, PT.y, { z: .05, k: .8, palette: VPAL, life: 1e6, light: .7 });
  const p = G.player; if (!p || G.over || G.changing || GEM.on) return;
  if (Math.hypot(p.x - PT.x, p.y - PT.y) > 1.5) return;
  if (!leads()) { if (!(PT.msgT > G.time)) { PT.msgT = G.time + 3; setStatus('방장이 틈을 밟으면 같이 넘어가요', 2.5); } return; }
  if (!(PT.msgT > G.time)) { PT.msgT = G.time + 3; go(nextDun().id); }
}
let RUN = null, wipeT = 0, timeSent = 0, lateT = 0, waitT = 0;
const HOST = { run: null, left: 0, at: 0 };   // 친구 쪽: 방장 판 번호·남은 시간('nmg'·'nmt')
const entry = () => {   // 다시 서는 곳: 성 입구 (악몽의 성 봉인문이 열렸으면 문 바로 안쪽, nmkeep.js)
  const K = MAP.keep; if (K && window.NmKeep && NmKeep.gateOpen && NmKeep.gateOpen()) return [K.gate.x + 2.4, K.gate.y];
  const P = MAP.clearings[0]; return [P.x + 1.6, P.y + .4];
};
const fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const leftMs = () => RUN ? RUN.end - Date.now() : 0;
function runTick(dt) {
  if (RUN && !RUN.out && RUN.d && MAP.nmd && RUN.d !== MAP.nmd) RUN = null;   // 12/13 다른 악몽 던전으로 옮겨 왔어요(틈·방장을 따라): 같은 판의 다음 던전
  if (!RUN) {
    if (G.changing || GEM.on) return;   // 입장 보석 연출 중엔 아직 옛 자리(G.nmGo는 새 던전 몫)
    const guest = window.Coop && Coop.on && Coop.guest;
    if (guest && !Coop.synced) return;   // 친구: 방장을 따라 막 닿았으면 명단을 받을 때까지
    const D = dunHere();
    let R = null, paid;
    if (guest) {   // 친구: 방장 판 번호로 — 같은 판이면 이어서(도전 안 씀), 새 판이면 제 도전 1번 (없으면 보상 없이)
      if (!HOST.run && (waitT += dt) < 4) return;
      R = C.nmRun;
      if (!R || R.done || !HOST.run || R.id !== HOST.run) {
        const before = leftNow(); paid = spend(); R = newRun(HOST.run, paid, HOST.run ? Date.now() + HOST.left - (Date.now() - HOST.at) : 0);
        if (Date.now() - GEM.guestAt > 60000) later(.5, () => gems(paid ? before : 0, null, '악몽의 성'));   // 방장 입장 때 못 봤으면(늦게 붙음 등)
        if (!paid) later(1.5, () => toast('이번 주 도전을 다 써서 보상 없이 함께해요<small>보상은 남은 도전이 있을 때만 · 월요일 0시에 다시 3번</small>', 4));
      }
      paid = R.paid;
    } else {
      R = G.nmGo ? runNow() : null;
      if (!R) {   // 저장된 자리가 악몽 던전이었거나(다시 켬) 판이 끝났는데 들어왔으면 마을로
        RUN = { end: Infinity, out: true };
        changeZone(-1, 'start', `꿈에서 깼어요<small>성에서 나와서 이번 도전은 끝났어요 · 악몽의 성은 마을 균열 입구에서 다시 들어가요</small>`);
        return;
      }
      paid = R.paid;
    }
    RUN = { d: D.id, end: R.end, paid, won: false };
    G.nmGo = false; wipeT = 0; timeSent = 0; lateT = 0; waitT = 0;
    return;
  }
  if (RUN.out) return;
  portalTick(); if (!RUN) return;   // 틈을 밟아 다음 던전으로(go가 RUN을 비움)
  // 방장: 친구에게 판 번호·남은 시간
  if (CO() && Coop.host && Date.now() - timeSent > 2000) { timeSent = Date.now(); send({ t: 'nmt', left: Math.round(leftMs()), run: C.nmRun && C.nmRun.id }); }
  if (!RUN.won && leftMs() <= 0 && !G.changing) {
    if (leads()) { RUN.won = true; RUN.fail = true; timeUp(); }
    else if ((lateT += dt) > 6) { RUN.won = true; timeUp(); }   // 친구 쪽: 방장이 데려가지 않으면 혼자라도
  }
  // 전멸: 둘 다(혼자면 나) 쓰러지면 3초 뒤 입구에서 다시
  const c = CO(), all = G.over && (!c || c.peer.dead);
  if (all && leads() && !RUN.won) { if ((wipeT += dt) > 3) { wipeT = 0; wipe(); send({ t: 'nmw' }); } } else wipeT = 0;
}
function timeUp() {
  sound('fail'); G.rift = null;
  if (C.nmRun) { C.nmRun.done = true; saveDirty = true; }
  changeZone(-1, 'start', `시간이 다 됐어요<small>악몽에서 깨어났어요 · 이번 도전은 끝 · 이번 주 남은 도전 ${leftNow()}/${WEEK_N}</small>`);
}
function wipe() {
  const e = bossE(); if (e) resetBoss(e);
  G.over = false;
  respawn(false, entry());
  const d = document.getElementById('deathui'); if (d) d.remove();
  toast(`${MAP.nmd === 'nest' ? '둥지' : '성'} 입구에서 다시 시작해요<small>남은 시간 ${fmt(leftMs())} · 보스도 처음부터</small>`, 3.5);
  sound('rift_warp', .8);
}
function resetBoss(e) {
  resetFight(e);
  e.hp = e.maxHp; e.state = 'sleep'; e.awake = false; e.t = 0; e.x = e.hx; e.y = e.hy; e.vulnT = 0; e.gauge = 0; e.flash = 0;
}

/* ---------- 매 프레임 진입점 (game.js update 끝) ---------- */
let wasNm = false;
function endRun() { const R = C.nmRun; if (R && !R.done) { R.done = true; R.left = true; saveDirty = true; } }
function tick(dt) {
  if (!MAP.nm) {   // 성에서 나왔어요(마을로): 이번 판은 끝 — 이어 하기 없음 (12/13)
    if (wasNm) { wasNm = false; endRun(); }
    if (RUN) { RUN = null; hudOff(); }
    if (LEAVE.on && !G.over) leaveClose();
    return;
  }
  wasNm = true;
  runTick(dt);
  const e = bossE(); if (!e) return;
  const F = fight(e);
  for (let i = F.rel.length - 1; i >= 0; i--) if (G.time >= F.rel[i].at) { if (e.nmTent) delete e.nmTent[F.rel[i].id]; F.rel.splice(i, 1); }
  F.spikes = F.spikes.filter(s => G.time - s.t0 < s.T); F.fx = F.fx.filter(f => G.time - f.t0 < f.T);
  if (!alive(e)) { if (F.casts.length || F.seal) { for (const c of F.casts.slice()) endCast(c); F.seal = null; } return; }
  for (const c of F.casts.slice()) if (!c.dead) runCast(c, dt);
  if (F.seal) sealTick(e, F, dt);
}
// 친구 쪽: 방장이 보낸 것
function net(m) {
  const e = bossE();
  switch (m.t) {
    case 'nmg': HOST.run = m.run || null; HOST.left = m.left || RUN_MS; HOST.at = Date.now(); if (!MAP.nm) { GEM.guestAt = Date.now(); gems(leftNow(), null, '악몽의 성'); } return;   // 방장이 새 판을 열었어요: 친구도 제 남은 횟수로(쓰는 건 던전에 닿을 때)
    case 'nmp': if (!e || !alive(e)) return; if (m.id === 'seal') { const F = fight(e); for (const c of F.casts.slice()) endCast(c); F.gate = m.gate; F.seal = sealOf(m.seed, GATES[m.gate - 1]); sealFx(e); return; }
      announce(e, [PAT[m.id]]); cast(e, m.id, m.seed, m.T || {}, m.ph | 0, true); return;
    case 'nms': if (!e) return; { const F = fight(e); if (!F.seal) return; if (m.b) { sealBreak(e, F); return; } if (m.l) m.l.forEach((v, i) => { if (v && !F.seal.lit[i]) { sound('fs_bell', .8); pfx('holy-pillar', F.seal.pts[i][0], F.seal.pts[i][1], { r: 1.2, palette: VPAL, light: .9 }); } F.seal.lit[i] = v ? 1 : 0; }); } return;
    case 'nmc': if (!e) return; { const c = fight(e).casts.find(q => q.chain); if (c) { c.chain.done = true; snap(c, !!m.ok); } else if (!m.ok) die(PAT.chain.n); } return;
    case 'nmk': if (e) fight(e).seal = null; die(PAT.seal.n); setStatus('봉인을 못 깨서 악몽이 깨어났어요', 1e9); return;
    case 'nmw': wipe(); return;
    case 'nmt': if (m.run) { HOST.run = m.run; HOST.left = m.left; HOST.at = Date.now(); } if (RUN && !RUN.out && !RUN.won) { RUN.end = Date.now() + m.left; if (C.nmRun && C.nmRun.id === m.run) C.nmRun.end = RUN.end; } return;
  }
}

/* ---------- 바닥 칠하기 (doom.js paint를 여러 차례가 겹치게) ---------- */
const FILL = [178, 8, 40], STRIPE = [24, 0, 14], EDGE = [255, 64, 110], FILL_H = [214, 84, 18], EDGE_H = [255, 168, 64],   // 즉사는 붉은 빛, 강타는 주황
      WHITE = [255, 255, 255], GOLD = [255, 214, 110], GOLD_E = [255, 248, 214], NEXT_E = [255, 120, 170];
const blendTo = (i, c, ai) => { const px = pix[i], r = px & 255, g = px >> 8 & 255, b = px >> 16 & 255; pix[i] = (4278190080 | (b + ((c[2] - b) * ai >> 8)) << 16 | (g + ((c[1] - g) * ai >> 8)) << 8 | (r + ((c[0] - r) * ai >> 8))) >>> 0; };
let MK = null;
const AF = new Int16Array(32 * 16), AG = new Int16Array(16), LATE = new Uint8Array(32), SF = new Array(32).fill(FILL), SE = new Array(32).fill(EDGE);
function visible(F) {   // [w, c, 'a'(지금 차례)|'n'(다음 차례 옅게)], 터지는 순서대로
  const L = [];
  for (const c of F.casts) for (const w of c.W) {
    if (w.done || !w.kill) continue;
    if (w.ready && c.t >= w.t0) L.push([w, c, 'a']); else if (!w.setup && c.t >= w.show) L.push([w, c, 'n']);
  }
  L.sort((a, b) => (a[2] === b[2] ? 0 : a[2] === 'a' ? -1 : 1) || (a[0].at - a[1].t) - (b[0].at - b[1].t));
  return L.slice(0, 31);
}
function mask(A, L) {
  const sig = L.map(q => q[0].id + q[2]).join();
  if (MK && MK.sig === sig && MK.ax === A.x) return MK;
  const RR = A.r + 1.5, RR2 = RR * RR;
  const c = [project(A.x - RR, A.y - RR, 0), project(A.x + RR, A.y - RR, 0), project(A.x - RR, A.y + RR, 0), project(A.x + RR, A.y + RR, 0)];
  const bx0 = Math.max(0, Math.floor(Math.min(c[0].sx, c[1].sx, c[2].sx, c[3].sx))) & ~1, bx1 = Math.min(W - 1, Math.ceil(Math.max(c[0].sx, c[1].sx, c[2].sx, c[3].sx)));
  const by0 = Math.max(0, Math.floor(Math.min(c[0].sy, c[1].sy, c[2].sy, c[3].sy))) & ~1, by1 = Math.min(H - 1, Math.ceil(Math.max(c[0].sy, c[1].sy, c[2].sy, c[3].sy)));
  const gw = ((bx1 - bx0) >> 1) + 1, gh = ((by1 - by0) >> 1) + 1, n = gw * gh;
  let M = MK;
  if (!M || M.V.length < n) M = { V: new Uint8Array(n), EK: new Uint8Array(n), L: new Int32Array(gh), R: new Int32Array(gh) };
  if (M.L.length < gh) { M.L = new Int32Array(gh); M.R = new Int32Array(gh); }
  Object.assign(M, { sig, ax: A.x, bx0, by0, gw, gh, list: L });
  const { V, EK } = M, du = 2 / S / R2, act = L.filter(q => q[2] === 'a'), nxt = L.filter(q => q[2] === 'n');
  const ai = act.map(q => L.indexOf(q) + 1), ni = nxt.map(q => L.indexOf(q) + 1);
  for (let gy = 0; gy < gh; gy++) {
    const v = (by0 + gy * 2 + 1 - OY) / (S * SIN), row = gy * gw, u0 = (bx0 + 1 - OX) / S;
    let x = (u0 + v) / R2, y = (v - u0) / R2;
    for (let gx = 0; gx < gw; gx++, x += du, y -= du) {
      const ddx = x - A.x, ddy = y - A.y; let m = 0;
      if (ddx * ddx + ddy * ddy < RR2 && L.length) {
        for (let k = 0; k < act.length; k++) if (act[k][0].kill(x, y)) { m = ai[k]; break; }
        if (!m) for (let k = 0; k < act.length; k++) if (act[k][0].hl && act[k][0].hl(x, y)) { m = 64 | ai[k]; break; }
        if (!m) for (let k = 0; k < nxt.length; k++) if (nxt[k][0].kill(x, y)) { m = 32 | ni[k]; break; }
      }
      V[row + gx] = m;
    }
  }
  for (let gy = 0; gy < gh; gy++) {
    const row = gy * gw; let l = gw, r = -1;
    for (let gx = 0; gx < gw; gx++) {
      const j = row + gx, m = V[j]; if (!m) { EK[j] = 0; continue; }
      if (gx < l) l = gx; r = gx;
      EK[j] = m | ((gx > 0 && V[j - 1] !== m) || (gx < gw - 1 && V[j + 1] !== m) || (gy > 0 && V[j - gw] !== m) || (gy < gh - 1 && V[j + gw] !== m) ? 128 : 0);
    }
    M.L[gy] = l; M.R[gy] = r;
  }
  return (MK = M);
}
function paint() {
  const A = MAP.nm, e = bossE(); if (!A || !e || !alive(e) || !e.nmF) return;
  const L = visible(e.nmF); if (!L.length) return;
  const M = mask(A, L), { EK, bx0, by0, gw, gh } = M;
  const sy0 = Math.max(clipY0, by0), sy1 = Math.min(clipY1, by0 + gh * 2 - 1); if (sy1 < sy0) return;
  const scroll = Math.floor(G.time * 12), flick = Math.floor(G.time * 12) % 2;
  L.forEach(([w, c], i) => {
    const k = clamp((c.t - w.t0) / Math.max(.01, w.at - w.t0), 0, 1), pb = Math.exp(-(c.t - c.beatAt) * 5), aF = .26 + .2 * pb + (k > .72 ? .16 : 0);
    LATE[i + 1] = k > .72 ? 1 : 0; SF[i + 1] = c.P.kill ? FILL : FILL_H; SE[i + 1] = c.P.kill ? EDGE : EDGE_H;
    for (let q = 0; q < 16; q++) AF[(i + 1) * 16 + q] = (aF + (BAYER[q] - .5) * .1) * 256 | 0;
  });
  for (let q = 0; q < 16; q++) AG[q] = (.24 + (BAYER[q] - .5) * .08) * 256 | 0;
  const aS = 140, a92 = 235, a95 = 243, a70 = 179, a32 = 82;
  for (let iy = sy0; iy <= sy1; iy++) {
    const gy = (iy - by0) >> 1, r = M.R[gy]; if (r < 0) continue;
    const row = gy * gw, wrow = iy * W, by = (iy & 3) * 4, sc = iy + scroll;
    const x0 = Math.max(clipX0, bx0 + M.L[gy] * 2), x1 = Math.min(clipX1, bx0 + r * 2 + 1);
    for (let ix = x0; ix <= x1; ix++) {
      const m = EK[row + ((ix - bx0) >> 1)];
      if (!m) { if (!((ix - bx0) & 1)) ix++; continue; }
      const i = wrow + ix; if (!ground[i] || zb[i] !== groundZ[i]) continue;
      const sl = m & 31, edge = m & 128, mode = m & 96;
      if (mode === 0) { if (edge) blendTo(i, LATE[sl] && flick ? WHITE : SE[sl], a92); else if (((ix + sc) & 15) < 5) blendTo(i, STRIPE, aS); else blendTo(i, SF[sl], AF[sl * 16 + by + (ix & 3)]); }
      else if (mode === 64) { if (edge) blendTo(i, GOLD_E, a95); else blendTo(i, GOLD, AG[by + (ix & 3)]); }
      else { if (edge) { if (!((ix + iy) & 2)) blendTo(i, NEXT_E, a70); } else if (((ix + sc) & 15) < 3) blendTo(i, STRIPE, a32); }
    }
  }
}

/* ---------- 그리기: 솟는 촉수·광선·사슬·봉인 (깊이 있는 것) ---------- */
const BEAM_C = [rgb(255, 250, 240), rgb(255, 120, 160), rgb(200, 30, 80)], TRACK_C = [rgb(255, 70, 90), rgb(150, 20, 50)], VEINL = [rgb(226, 96, 255), rgb(150, 50, 190), rgb(255, 200, 255)];
function line3(a, b, cols, w) { const pa = partProj(a, 0), pb = partProj(b, 0); cols.forEach((col, k) => zLine({ sx: pa.sx, sy: pa.sy + k - (cols.length >> 1), d: pa.d }, { sx: pb.sx, sy: pb.sy + k - (cols.length >> 1), d: pb.d }, col, w, .5)); }
function drawWorld() {
  const A = MAP.nm, e = bossE(); if (!A || !e || !e.nmF) return;
  const F = e.nmF, t = G.time, eye = (e.nmR && e.nmR.eyeW) || [e.x + .4, e.y + .4, 4.3];
  // 솟는 촉수: 땅에서 튀어나와 꿈틀하다 들어가요
  for (const s of F.spikes) {
    const u = (t - s.t0) / s.T, up = u < .12 ? easeO(u / .12) : u > .7 ? Math.max(0, 1 - (u - .7) / .3) : 1, H0 = 3.4 * up;
    if (H0 < .1) continue;
    let p = [s.x, s.y, 0]; const N = 7;
    for (let j = 1; j <= N; j++) { const v = j / N, q = [s.x + Math.sin(v * 2.6 + s.s + t * 3) * .45 * v, s.y + Math.cos(v * 2.2 + s.s) * .3 * v, H0 * v]; taper(p, q, .55 * (1 - v * .75) + .08, .55 * (1 - (j + 1) / N * .75) + .06, j > 4 ? NC.fleshL : NC.flesh, 'lacq'); p = q; }
    if (up > .6) smallEye(p[0], p[1], p[2] + .1, .26, G.player, t + s.s, true);
    castShadow(s.x, s.y, H0 * .5, .6);
  }
  for (const c of F.casts) {
    // 눈빛 조준: 따라오는 동안은 가늘게, 멈추면 굵게 깜빡
    if (c.track) for (const q of c.track) {
      if (c.t < q.a || c.t > q.b + .5) continue;
      const w = c.W.find(x => x.who === q.who && Math.abs(x.t0 - q.b) < .01);
      let a; if (c.t < q.b) { const p = posOf(q.who); if (!p) continue; a = Math.atan2(p.y - A.y, p.x - A.x); } else if (w && w.angs) a = w.angs[0]; else continue;
      const end = [A.x + Math.cos(a) * (A.r + 1), A.y + Math.sin(a) * (A.r + 1), .4];
      if (c.t < q.b) line3(eye, end, [TRACK_C[1]], 1); else if (Math.floor(t * 16) % 2) line3(eye, end, TRACK_C, 2);
    }
    // 핏줄 사슬
    if (c.chain && (!c.chain.res || t - c.chain.resT < .4)) {
      const H = c.chain, pa = posOf(H.a), pb = H.anchor ? { x: H.anchor[0], y: H.anchor[1] } : posOf(H.b);
      if (H.anchor) { const [x, y] = H.anchor; taper([x, y, 0], [x + .1, y, 1.2], .32, .16, NC.flesh, 'lacq'); taper([x + .1, y, 1.2], [x, y + .05, 1.9], .16, .1, NC.fleshL, 'lacq'); smallEye(x, y + .05, 2.05, .26, G.player, t, true); }
      if (pa && pb && !H.res) {
        const d = Math.hypot(pa.x - pb.x, pa.y - pb.y), n = Math.max(4, Math.round(d / .45)), tense = clamp(d / CHAIN_D, 0, 1), col = tense >= 1 ? NC.pus : NC.vein;
        for (let j = 0; j <= n; j++) { const v = j / n, sag = (1 - tense) * 1.1 * Math.sin(v * Math.PI), x = lerp(pa.x, pb.x, v), y = lerp(pa.y, pb.y, v), z = .9 - sag + .08 * Math.sin(t * 9 + j);
          sphere(x, y, Math.max(.15, z), .085 + .03 * Math.sin(t * 6 + j * .7), j % 3 ? col : NC.veinH, 'glow'); }
      }
    }
  }
  // 악몽의 시선: 눈이 부풀며 빛나고, 보라 실이 살아 있는 사람들에게 닿아요
  for (const c of F.casts) if (c.gaze && c.t < c.gaze.t1) {
    const k = c.t / c.gaze.t1, pul = .5 + .5 * Math.sin(t * (8 + 14 * k));
    sphere(eye[0], eye[1], eye[2] + .1, .5 + .9 * k * pul, [210, 120, 255], 'glow');
    for (const w of ['h', 'g']) { const p = posOf(w); if (p && Math.floor(t * 10 + (w === 'g' ? 1 : 0)) % 2) line3(eye, [p.x, p.y, 1.1], [rgb(220, 140, 255)], 1); }
  }
  for (const f of F.fx) if (f.k === 'beam') {   // 쏜 광선
    const u = (t - f.t0) / f.T, end = [A.x + Math.cos(f.a) * (A.r + 1.5), A.y + Math.sin(f.a) * (A.r + 1.5), .3];
    line3(eye, end, u < .5 ? BEAM_C.concat(BEAM_C.slice(0, 2)) : BEAM_C, u < .5 ? 3 : 2);
    sphere(eye[0], eye[1], eye[2], .7 * (1 - u), [255, 230, 240], 'glow');
  }
  // 꿈의 봉인: 땅의 고리 + 떠 있는 눈 결정, 밟으면 금빛 기둥
  if (F.seal) for (let i = 0; i < 2; i++) {
    const [x, y] = F.seal.pts[i], lit = F.seal.lit[i] > 0, col = lit ? [255, 220, 120] : [200, 120, 255], hot = lit ? [255, 250, 220] : [240, 210, 255];
    for (let j = 0; j < 12; j++) { const a = j / 12 * TAU + t * (lit ? 1.6 : .5); sphere(x + Math.cos(a) * SEAL_R, y + Math.sin(a) * SEAL_R, .08, .1, j % 3 ? col : hot, 'glow'); }
    const bob = 1.3 + Math.sin(t * 2.2 + i * 2) * .15;
    sphere(x, y, bob, .38, col, 'glow'); sphere(x, y, bob, .16, hot, 'glow');
    if (lit) line3([x, y, 0], [x, y, 7], [rgb(255, 230, 160)], 2);
    castShadow(x, y, bob, .4);
  }
}

/* ---------- 화면 글: 패턴 이름 띠 · 남은 시간 · 시선 가장자리 ---------- */
const HUDCSS = `
#nmban { position: fixed; left: 50%; top: 23%; transform: translateX(-50%); z-index: 44; pointer-events: none; display: none; text-align: center; padding: 8px 46px 10px;
  background: linear-gradient(90deg, rgba(26, 2, 22, 0) 0%, rgba(26, 2, 22, .9) 14% 86%, rgba(26, 2, 22, 0) 100%); border-top: 2px solid #b02a8a; border-bottom: 2px solid #b02a8a; white-space: nowrap; }
#nmban.on { display: block; animation: nmIn .42s steps(5) both; }
#nmban .dl { font-size: 12px; font-family: Galmuri11, sans-serif; color: #ffb060; letter-spacing: 4px; }
#nmban .dl.kill { color: #ff5a7a; }
#nmban .dn { font-size: 30px; font-family: Galmuri14, sans-serif; color: #fff0f6; text-shadow: 2px 2px 0 #4a0638, -2px 0 0 #4a0638, 0 -2px 0 #4a0638; margin: 2px 0; }
#nmban .dh { font-size: 15px; font-family: Galmuri14, sans-serif; color: #ffd86a; }
@keyframes nmIn { 0% { transform: translateX(-50%) scale(1.8); opacity: 0; } 60% { transform: translateX(-50%) scale(.94); opacity: 1; } 100% { transform: translateX(-50%) scale(1); opacity: 1; } }
#nmv { position: fixed; inset: 0; pointer-events: none; opacity: 0; z-index: 5; box-shadow: inset 0 0 0 38px rgba(96, 10, 120, .46), inset 0 0 0 64px rgba(96, 10, 120, .28), inset 0 0 0 92px rgba(96, 10, 120, .14); }
#nmhud { position: fixed; left: 50%; top: 76px; transform: translateX(-50%); z-index: 30; pointer-events: none; display: none; text-align: center; }
#nmhud .tm { display: inline-block; font-size: 24px; font-family: Galmuri11, sans-serif; color: #ffe8f4; background: rgba(30, 4, 24, .86); border: 2px solid #7a2a64; box-shadow: 0 2px 0 #000; padding: 1px 14px; }
#nmhud .tm.low { color: #ff7070; border-color: #c81e2a; }
#nmhud .tm.won { color: #ffe08a; border-color: #c89a2a; }
#nmhud .sb { font-size: 12px; font-family: Galmuri11, sans-serif; color: #e8c8dc; margin-top: 3px; text-shadow: 0 1px 0 #000; }
#nmhud .st { font-size: 12px; font-family: Galmuri11, sans-serif; color: #ffd86a; margin-top: 2px; text-shadow: 0 1px 0 #000; }
#nmhud .st:empty { display: none; }
`;
let built = false, banUntil = 0, hudKey = '';
function build() {
  if (built || !document.body) return built;
  built = true;
  const st = document.createElement('style'); st.id = 'nmcss'; st.textContent = HUDCSS; document.head.appendChild(st);
  for (const id of ['nmban', 'nmv', 'nmhud']) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  $('nmhud').innerHTML = '<div class="tm"></div><div class="sb"></div><div class="st"></div>';
  return true;
}
function banner(n, h, tag, kill) {
  if (!build()) return;
  const b = $('nmban');
  b.innerHTML = `<div class="dl${kill ? ' kill' : ''}">악몽 · ${tag || '즉사'}</div><div class="dn">「${n}」</div><div class="dh">${h}</div>`;
  b.className = ''; void b.offsetWidth; b.className = 'on';
  banUntil = G.time + 2.6;
}
function hudOff() { if (!built) return; $('nmhud').style.display = 'none'; $('nmv').style.opacity = 0; $('nmban').className = ''; hudKey = ''; }
function hudTick() {
  if (!MAP.nm || !RUN || RUN.out) { if (built && hudKey) hudOff(); return; }
  if (!build()) return;
  const H = $('nmhud'); H.style.display = 'block';
  if (banUntil && G.time > banUntil) { banUntil = 0; $('nmban').className = ''; }
  const ms = leftMs(), e = bossE(), F = e && e.nmF;
  let st = '';
  if (F && F.seal) st = `봉인 ${F.seal.lit.map(v => v > 0 ? '◆' : '◇').join(' ')} · ${Math.max(0, Math.ceil(SEAL_T - F.seal.t))}초`;
  else if (F) { const c = F.casts.find(q => q.chain && !q.chain.done); if (c) { const H2 = c.chain, pa = posOf(H2.a), pb = H2.anchor ? { x: H2.anchor[0], y: H2.anchor[1] } : posOf(H2.b); if (pa && pb) st = `사슬 ${Math.hypot(pa.x - pb.x, pa.y - pb.y).toFixed(1)} / ${CHAIN_D}칸 · ${Math.max(0, c.chain.at - c.t).toFixed(1)}초`; } }
  const tm = RUN.won && !RUN.fail ? `처치! ${fmt(RUN.clear || 0)}` : fmt(ms), cls = 'tm' + (RUN.won && !RUN.fail ? ' won' : ms < 5 * 60000 ? ' low' : '');
  const D = dunOf(RUN.d), sb = `${D.name}${D.id === 'nest' ? '' : ` · 깬 날개 ${wingsDone()}/3`} · 이번 주 남은 도전 ${leftNow()}/${WEEK_N}${RUN.paid ? '' : ' · 보상 없음'}`;
  const key = tm + cls + sb + st;
  if (key !== hudKey) { hudKey = key; const [a, b, c] = H.children; a.textContent = tm; a.className = cls; b.textContent = sb; c.textContent = st; }
  // 시선: 가장자리가 보랏빛으로 맥박
  let v = 0; if (F) for (const c of F.casts) if (c.gaze && c.t < c.gaze.t1) v = Math.max(v, (.35 + .45 * (c.t / c.gaze.t1)) * (.75 + .25 * Math.sin(G.time * 14)));
  $('nmv').style.opacity = v.toFixed(2);
}
const lookAt = e => { const F = e.nmF; if (F) for (const c of F.casts) { if (c.track) { const q = c.track.find(q => c.t >= q.a && c.t <= q.b + .5); if (q) { const p = posOf(q.who); if (p) return p; } } } return posOf(role()) || G.player; };

/* ---------- 죽음 화면 · 균열 입구 칸 ---------- */
function deathHtml() {
  const c = CO(), alone = !c || c.peer.dead;
  return `<h1>죽었습니다</h1><p>${alone ? `곧 ${MAP.nmd === 'nest' ? '둥지' : '성'} 입구에서 다시 시작해요` : `${c.peer.name}이(가) 버티면 ${10 * REVIVE_K}초 뒤 그 옆에서 일어나요 · 둘 다 쓰러지면 입구에서 다시`} · 남은 시간 ${fmt(leftMs())}</p><div class="row"><button data-k="town">포기하고 마을로 (이번 도전 끝)</button></div>`;
}
function deathBind(d) { d.querySelector('[data-k=town]').onclick = () => { if (G.changing) return; const out = () => { if (G.changing) return; d.remove(); G.rift = null; changeZone(-1, 'start'); }; if (!askLeave('town', out)) out(); }; }
/* ---------- 입장 연출: 이번 주 보석 셋 중 하나가 「챙!」 깨져요 (12/13) ----------
   작은 판(GW×GH, 판 1픽셀 = 화면 K픽셀)에 손으로 찍는 보석 셋: 깎은 면(왼쪽 위에서 빛)·가운데 세로 동공(악몽의 눈)·양옆 쇠 고리와 잇는 핏줄.
   이미 쓴 자리는 빈 테, 이번에 쓸 보석은 맥박 → 금이 번지며 떨림 → 깨지며 조각이 튀고(pixelfx Ice shatter·Hit flash) 남은 수가 줄어요.
   방장·혼자는 start에서 연출이 끝나면 둥지로, 친구는 둥지에 닿아 도전을 쓸 때 보여 줘요. 누르면 건너뜀 */
const GW = 132, GH = 64, GEM_X = [36, 66, 96], GEM_Y = 30;
const U32 = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const hexU = h => U32(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const GR = ['#22041c', '#5a0e3a', '#9c1c60', '#dc3c8c', '#ff94cc', '#ffe0f2'].map(hexU);
const G_DARK = U32(12, 0, 10), G_CRACK = U32(255, 236, 248), G_HALO = U32(104, 26, 80), G_HALO2 = U32(150, 44, 112);
const G_MET = [U32(40, 34, 46), U32(74, 64, 82), U32(128, 116, 136)], G_VEIN = [U32(70, 16, 50), U32(126, 34, 88)];
const G_EMPTY = [U32(18, 8, 18, 220), U32(64, 44, 62)];
const H1 = 8, GD = -2, H2 = 13, WT = 4.5, HW = 8.5;
const gemHalf = y => (y < -H1 || y > H2 ? -1 : y <= GD ? WT + (HW - WT) * (y + H1) / (GD + H1) : HW * (H2 - y) / (H2 - GD));
// 깎은 면 하나하나의 밝기(0~5), 밖이면 -1
function gemShade(dx, dy) {
  const hw = gemHalf(dy); if (hw < 0 || Math.abs(dx) > hw) return -1;
  const u = dx / Math.max(1, hw);
  let s;
  if (dy <= GD) s = dy < -H1 + 3 && Math.abs(dx) < WT - .5 ? 4 : u < -.45 ? 4 : u < 0 ? 3 : u < .45 ? 2 : 1;
  else s = Math.abs(dy - GD) < .6 ? (u < 0 ? 5 : 2) : u < -.5 ? 3 : u < 0 ? 2 : u < .5 ? 1 : 0;
  if (Math.abs(dx) > hw - 1 || dy < -H1 + 1) s = dx < 0 && dy < GD ? Math.min(5, s + 1) : Math.max(0, s - 1);   // 테두리: 빛 쪽은 밝게, 반대쪽은 어둡게
  return s;
}
const GEM = { on: false, n: 0, guestAt: -1e9 };   // n: 띄운 횟수(시험), guestAt: 친구가 방장 입장 알림('nmg')으로 띄운 시각
function gemCss() {
  if ($('nmgemcss')) return;
  const st = document.createElement('style'); st.id = 'nmgemcss'; st.textContent = `
#nmgem { position: fixed; left: 0; top: 0; right: 0; bottom: 0; z-index: 95; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer;
  background: radial-gradient(ellipse at center, rgba(40, 4, 30, .93), rgba(0, 0, 0, .98) 70%); opacity: 0; transition: opacity .24s steps(4); }
#nmgem.on { opacity: 1; }
#nmgem canvas { image-rendering: pixelated; }
#nmgem .gt { font-size: 15px; font-family: Galmuri14, sans-serif; color: #ff8ac4; letter-spacing: 8px; margin-bottom: 4px; }
#nmgem .gl { font-size: 12px; font-family: Galmuri11, sans-serif; color: #d8b0c8; margin-top: 6px; }
#nmgem .gn { font-size: 30px; font-family: Galmuri14, sans-serif; color: #fff0f8; text-shadow: 2px 2px 0 #4a0638, -2px 0 0 #4a0638; }
#nmgem .gn.pop { animation: nmgpop .4s steps(6); }
@keyframes nmgpop { 0% { transform: scale(1.7); color: #ff5a9a; } 100% { transform: scale(1); } }
#nmgem .gs { font-size: 10px; font-family: Galmuri9, sans-serif; color: #8a6a80; margin-top: 10px; }`;
  document.head.appendChild(st);
}
// 금: 동공 둘레에서 바깥으로 뻗는 갈래 다섯(점 차례대로 그어요)
function gemCracks(rnd) {
  const segs = [];
  for (let b = 0; b < 5; b++) {
    let x = (rnd() - .5) * 2, y = (rnd() - .5) * 4, a = b / 5 * TAU + rnd() * .9;
    for (let k = 0; k < 4; k++) { const L = 2 + rnd() * 3, nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 1.3; segs.push([x, y, nx, ny, b]); x = nx; y = ny; a += (rnd() - .5) * 1.3; if (gemHalf(Math.round(y)) < Math.abs(x)) break; }
  }
  segs.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
  return segs;
}
function gemFx(name, x, y, o = {}) {
  const L = window.PFXLIB && PFXLIB.fx[name] ? PFXLIB : window.PFXUI && PFXUI.fx[name] ? PFXUI : null; if (!L) return;
  const mod = L.fx[name], [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin || [w / 2, h / 2];
  try {
    const inst = L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, light: o.light ?? .85, actor: { x: 0, y: 0, mask: { w: 1, h: 1, data: [0] } }, ...(o.palette ? { palette: o.palette } : {}) });
    GEM.fx.push({ L, inst, f: L.createFrame(w, h, 0, 0), w, h, ox, oy, x, y, k: o.k || 1, t: 0, hard: (mod.meta.duration || 2) + 1 });
  } catch (e) { /* 효과가 없어도 연출은 계속 */ }
}
function gemDrawFx(B) {
  const cap = v => (v > 255 ? 255 : v);
  for (const e of GEM.fx) {
    e.L.clearFrame(e.f); e.inst.draw(e.f);
    const Cc = e.f.color, Lt = e.f.light, inv = 1 / e.k, x0 = Math.round(e.x - e.ox * e.k), y0 = Math.round(e.y - e.oy * e.k);
    for (let y = Math.max(0, y0); y <= Math.min(GH - 1, y0 + Math.ceil(e.h * e.k) - 1); y++) {
      const row = Math.min(e.h - 1, ((y - y0) * inv) | 0) * e.w;
      for (let x = Math.max(0, x0); x <= Math.min(GW - 1, x0 + Math.ceil(e.w * e.k) - 1); x++) {
        const n = row + Math.min(e.w - 1, ((x - x0) * inv) | 0), c = Cc[n], l = Lt[n] & 0xfcfcfc; if (!c && !l) continue;
        const i = y * GW + x; let d = B[i]; const ca = c >>> 24;
        if (ca) { if (!(d >>> 24)) d = c; else { const a = ca / 255, b1 = 1 - a; d = U32((c & 255) * a + (d & 255) * b1, ((c >>> 8) & 255) * a + ((d >>> 8) & 255) * b1, ((c >>> 16) & 255) * a + ((d >>> 16) & 255) * b1); } }   // 빈 칸(투명)엔 효과 색을 그 알파 그대로
        if (l) d = U32(cap((d & 255) + (l & 255)), cap(((d >>> 8) & 255) + ((l >>> 8) & 255)), cap(((d >>> 16) & 255) + ((l >>> 16) & 255)), Math.max(d >>> 24, 200));
        B[i] = d;
      }
    }
  }
}
// 판 한 장: 핏줄·고리·보석(살아 있는 것·이미 쓴 빈 테·이번에 깨지는 것)·조각·효과
function gemPaint(t) {
  const B = GEM.B, used = GEM.used, tgt = GEM.tgt; B.fill(0);
  const crackK = clamp((t - .55) / .6, 0, 1), broke = tgt >= 0 && t >= 1.2, shake = !broke && crackK > 0 ? (Math.random() < .5 ? -1 : 1) * (crackK > .5 ? 1 : 0) : 0;
  // 핏줄: 고리끼리 출렁이며 이어져요
  for (let x = GEM_X[0] + 10; x <= GEM_X[2] - 10; x++) {
    const near = GEM_X.some(cx => Math.abs(x - cx) < 12); if (near) continue;
    const y = GEM_Y + GD + Math.round(Math.sin(x * .35 + t * 3) * 1.2); B[y * GW + x] = G_VEIN[0]; if ((x + Math.floor(t * 8)) % 6 < 2) B[(y - 1) * GW + x] = G_VEIN[1];
  }
  for (let g = 0; g < 3; g++) {
    const cx = GEM_X[g] + (g === tgt ? shake : 0), cy = GEM_Y, gy = cy + GD;
    // 쇠 고리 둘(보석 허리 양옆)
    for (const sd of [-1, 1]) for (let k = 1; k <= 3; k++) { const x = cx + sd * (Math.ceil(HW) + k); B[(gy - 1) * GW + x] = G_MET[2]; B[gy * GW + x] = G_MET[1]; B[(gy + 1) * GW + x] = G_MET[0]; }
    const dead = g < used || (g === tgt && broke), alive = !dead, glow = g === tgt ? .55 + .45 * Math.sin(t * 9) : .25 + .15 * Math.sin(t * 2.4 + g);
    for (let y = cy - H1 - 6; y <= cy + H2 + 5; y++) for (let x = cx - 16; x <= cx + 16; x++) {
      if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      const dx = x - cx + .5, dy = y - cy + .5, s = gemShade(dx, dy), i = y * GW + x, bay = BAYER[(y & 3) * 4 + (x & 3)];
      if (s < 0) {   // 둘레 빛(살아 있는 보석만, 디더)
        if (!alive) continue;
        const d = Math.hypot(dx, dy * .75), v = (1 - (d - 7) / 9) * glow; if (v > bay) B[i] = v > .7 + bay * .3 ? G_HALO2 : G_HALO;
        continue;
      }
      if (dead) { const hw = gemHalf(dy); B[i] = Math.abs(dx) > hw - 1 || dy < -H1 + 1 || dy > H2 - 1 ? G_EMPTY[1] : G_EMPTY[0]; continue; }
      let c = s;
      // 동공: 세로로 찢어진 틈, 둘레는 밝게
      const pr = 1 - ((dy - 1) / 6.5) ** 2, pw = 1.2 * pr;
      if (pr > 0 && Math.abs(dx) < pw) { B[i] = G_DARK; continue; }
      if (pr > 0 && Math.abs(dx) < pw + 1.4) c = Math.min(5, c + 1 + (glow > .8 ? 1 : 0));
      if (g === tgt && crackK > 0) c = Math.min(5, c + (Math.random() < crackK * .25 ? 1 : 0));
      B[i] = GR[c];
    }
    // 반짝: 왼쪽 위 면에 십자
    if (alive && ((t * 1.3 + g * .37) % 1.6) < .22) { const x = cx - 4, y = cy - 5; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) B[(y + b) * GW + x + a] = GR[5]; }
    // 금
    if (g === tgt && crackK > 0 && !broke) {
      const n = Math.ceil(GEM.cracks.length * crackK);
      for (let k = 0; k < n; k++) { const [x0, y0, x1, y1] = GEM.cracks[k], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5)); for (let q = 0; q <= m; q++) { const x = Math.round(cx + x0 + (x1 - x0) * q / m), y = Math.round(cy + y0 + (y1 - y0) * q / m); if (gemShade(x - cx + .5, y - cy + .5) >= 0) B[y * GW + x] = G_CRACK; } }
    }
  }
  // 조각
  for (const p of GEM.shards) { if (p.t >= p.life) continue; const x = Math.round(p.x), y = Math.round(p.y); for (let a = 0; a < p.s; a++) for (let b = 0; b < p.s; b++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < GW && Y < GH) B[Y * GW + X] = (p.t / p.life > .7 && (X + Y) & 1) ? GR[1] : p.c; } }
  gemDrawFx(B);
  // 깨지는 순간 하얗게 번쩍
  if (broke && t < 1.32) { const v = 1 - (t - 1.2) / .12, cx = GEM_X[tgt]; for (let y = 0; y < GH; y++) for (let x = Math.max(0, cx - 16); x <= Math.min(GW - 1, cx + 16); x++) { const i = y * GW + x; if (B[i] >>> 24 && Math.random() < v * .8) B[i] = GR[5]; } }
  GEM.ctx.putImageData(GEM.img, 0, 0);
}
function gemShatter() {
  const cx = GEM_X[GEM.tgt], cy = GEM_Y;
  for (let k = 0; k < 34; k++) {
    let dx, dy; do { dx = (Math.random() - .5) * 2 * HW; dy = -H1 + Math.random() * (H1 + H2); } while (gemShade(dx, dy) < 0);
    const a = Math.atan2(dy, dx), v = 30 + Math.random() * 70;
    GEM.shards.push({ x: cx + dx, y: cy + dy, vx: Math.cos(a) * v + (Math.random() - .5) * 20, vy: Math.sin(a) * v * .7 - 40 - Math.random() * 30, t: 0, life: .7 + Math.random() * .7, s: Math.random() < .35 ? 2 : 1, c: GR[2 + Math.floor(Math.random() * 4)] });
  }
  gemFx('hit-spark', cx, cy, { palette: PAL, k: .7, light: 1 });
  sound('frost_burst', 1); sound('doom_blast', .6);
  const cv = GEM.cv; let n = 0; const sh = () => { if (!GEM.on || n++ > 7) { cv.style.transform = ''; return; } cv.style.transform = `translate(${(Math.random() - .5) * 2 * GEM.K}px, ${(Math.random() - .5) * 2 * GEM.K}px)`; setTimeout(sh, 35); }; sh();
  const gn = GEM.el.querySelector('.gn'); gn.textContent = `${GEM.after}/${WEEK_N}`; gn.className = 'gn'; void gn.offsetWidth; gn.className = 'gn pop';
}
// before: 쓰기 전 남은 수(1~3). done: 끝나면(건너뛰어도) 부름
// before가 0이면(친구가 이번 주 도전을 다 씀) 빈 테 셋만 보이고 「보상 없이 함께해요」
function gems(before, done, title = '악몽의 둥지') {
  if (GEM.on) gemEnd(true);
  gemCss(); GEM.n++;
  const none = before <= 0, T_END = none ? 2 : 2.4;
  const K = Math.max(2, Math.min(7, Math.round(innerHeight / 160)));
  const el = document.createElement('div'); el.id = 'nmgem';
  el.innerHTML = `<div class="gt">${title.replace(/ /g, '').split('').join(' ')}</div><canvas width="${GW}" height="${GH}" style="width:${GW * K}px;height:${GH * K}px"></canvas><div class="gl">${none ? '이번 주 도전을 다 썼어요' : '이번 주 남은 도전'}</div><div class="gn">${Math.max(0, before)}/${WEEK_N}</div><div class="gs">${none ? '보상 없이 함께해요 · ' : ''}누르면 건너뛰어요</div>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), img = ctx.createImageData(GW, GH);
  Object.assign(GEM, { on: true, el, cv, ctx, img, K, B: new Uint32Array(img.data.buffer), used: WEEK_N - Math.max(0, before), tgt: none ? -1 : WEEK_N - before, after: Math.max(0, before - 1), t0: performance.now(), last: performance.now(), shards: [], fx: [], cracks: gemCracks(rngOf((Math.random() * 1e9) | 0)), ev: 0, done });
  el.onclick = () => gemEnd(false);
  requestAnimationFrame(() => el.classList.add('on'));
  sound('doom_toll', .8); if (none) later(.6, () => sound('fail', .6));
  const step = () => {
    if (!GEM.on || GEM.el !== el) return;
    const now = performance.now(), t = (now - GEM.t0) / 1000, dt = Math.min(.05, (now - GEM.last) / 1000); GEM.last = now;
    if (none) GEM.ev = 9;
    if (GEM.ev === 0 && t >= .55) { GEM.ev = 1; sound('sk_ice', .7); }
    if (GEM.ev === 1 && t >= .9) { GEM.ev = 2; sound('sk_ice', .9); }
    if (GEM.ev === 2 && t >= 1.2) { GEM.ev = 3; gemShatter(); }
    for (const p of GEM.shards) { p.t += dt; p.vy += 170 * dt; p.vx *= Math.pow(.4, dt); p.x += p.vx * dt; p.y += p.vy * dt; }
    for (const e of GEM.fx) { e.t += dt; e.inst.update(dt); }
    GEM.fx = GEM.fx.filter(e => !e.inst.done() && e.t < e.hard);
    gemPaint(t);
    if (t >= T_END) { gemEnd(false); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function gemEnd(quiet) {
  if (!GEM.on) return;
  const el = GEM.el, done = GEM.done; GEM.on = false; GEM.done = null;
  el.classList.remove('on'); setTimeout(() => el.remove(), 260);
  if (!quiet && done) done();
}
// 12/13 한 판(인던): start가 이번 주 도전 1번을 쓰고 새 판을 열어 첫 날개로, 판 안에서는 go가 다음 던전으로(틈 · 도전 안 씀)
function go(d) {
  const R = runNow(); if (!R) { setStatus('이번 도전 시간이 끝났어요 · 균열 입구에서 새로 시작해요', 2.6); sound('fail'); return false; }
  const D = dunOf(d), N = nextDun();
  if (D.id !== N.id) { setStatus(D.id === 'nest' ? `악몽의 둥지는 날개 셋을 차례로 다 깨야 열려요 (${wingsDone()}/3)` : wingDone(D.id) ? `이번 도전에서 ${D.name}은(는) 이미 깼어요` : `차례대로 깨요 · 지금은 ${N.name}`, 2.6); sound('fail'); return false; }
  const z = ZONES.findIndex(q => q.id === D.zone); if (z < 0 || G.changing || GEM.on) return false;
  G.nmGo = true; G.rift = null; RUN = null;
  if (typeof closeTown === 'function') closeTown();
  changeZone(z, 'start', `${runTitle(D)}<small>${D.bn} · 깬 날개 ${wingsDone()}/3 · 남은 시간 ${fmt(R.end - Date.now())}</small>`);
  return true;
}
function start() {
  if (leftNow() <= 0) { setStatus('이번 주 도전을 다 썼어요 · 월요일 0시에 다시 3번', 2.4); sound('fail'); return false; }
  const D = WINGS[0], z = ZONES.findIndex(q => q.id === D.zone); if (z < 0) return false;   // 새 판은 늘 첫 날개부터
  if (GEM.on || G.changing) return false;
  endRun();   // 남아 있던 판(꺼졌다 켬 등)은 끝
  const before = leftNow(); spend(); const R = newRun(null, true); G.nmGo = true; G.rift = null; RUN = null;
  if (typeof closeTown === 'function') closeTown();
  send({ t: 'nmg', d: D.id, run: R.id, left: RUN_MS });   // 같이 있는 친구도 지금 제 남은 횟수로 보석 연출 · 판 번호
  // 보석 하나가 깨진 뒤 첫 날개로 (건너뛰어도 같이)
  gems(before, () => { if (!G.changing) changeZone(z, 'start', `${runTitle(D)}<small>${RUN_MIN}분 안에 날개 셋을 차례로 → 둥지의 ${DUNS[3].bn} · 이번 주 남은 도전 ${leftNow()}/${WEEK_N}</small>`); }, '악몽의 성');
  return true;
}

/* ---------- 균열 입구 창 「악몽의 성」 탭 (game.js renderRift: col로 칸 셋 중 왼쪽·가운데, 오른쪽은 친구와 같이) ---------- */
// 12/13 (사용자: "균열과 악몽은 탭으로 분리해줘") — 왼쪽: 차례(날개 셋 → 둥지)·들어가기, 가운데: 한 판 규칙·권장 전투력·보상
function tab({ col, btn, el, h3, hint, guest, co }) {
  if (runNow() && !MAP.nm && !GEM.on) endRun();   // 마을에 있는데 판이 남았으면(꺼졌다 켬) 끝 — 이어 하기 없음
  const left = leftNow();
  const L = col('rcol1');
  h3(L, '차례대로 깨요', `이번 주 ${left}/${WEEK_N}`);
  const rows = el(L, 'nmrows');
  DUNS.forEach((D, i) => {
    el(rows, 'nmrow' + (D.id === 'nest' ? ' nest' : '') + (i === 0 ? ' first' : ''),
      `<span class="no">${i + 1}</span><span class="nn"><b>${D.name}</b><small>${D.bn}</small></span><span class="nr">${D.id === 'nest' ? '<em class="lk">마지막</em>' : i === 0 ? '<em class="go">첫 관문</em>' : ''}</span>`);
    if (i < DUNS.length - 1) el(rows, 'nmarrow', '▼');
  });
  const b = guest ? btn(`<b>방장이 열어요</b><small>방장이 도전을 시작하면 내 도전도 1번 써요 (없으면 보상 없이)</small>`, () => {}, true)
    : left > 0 ? btn(`<b>▶ 악몽의 성 도전 시작</b><small>이번 주 도전 1번을 써요 (${left}/${WEEK_N}) · ${WINGS[0].name}부터${co ? ' · 둘이 같이' : ''}</small>`, () => start(), false)
    : btn('<b>이번 주 도전을 다 썼어요</b><small>월요일 0시에 다시 3번</small>', () => {}, true);
  b.className = 'waybtn rgo nmgo'; L.appendChild(b);
  const M = col('rscroll');
  const card = el(M, 'nmcard', `<b>한 번 입장 = 한 판</b><ul>
<li>날개 셋의 중간보스를 <em>${WINGS.map(D => D.name).join(' → ')}</em> 차례로 깨면 둥지가 열려요</li>
<li>중간보스를 쓰러뜨리면 보스방 가운데에 다음 던전으로 가는 틈이 열려요${co ? ' (방장이 밟으면 같이)' : ''}</li>
<li>한 판은 <em>${RUN_MIN}분</em> · 죽어도 메뉴를 열어도 시간이 흘러요 · 둘 다 쓰러지면 그 던전 입구에서 다시</li>
<li><em>성에서 나가면 이번 도전은 끝</em> · 쓴 도전은 돌아오지 않고 이어 하기도 없어요</li></ul>`);
  if (typeof combatPower === 'function') {   // 권장 전투력: 둘이(이 판의 기준)·혼자, 내 전투력과 견줘요
    const me = combatPower().cp, duo = nmNeed(2), solo = nmNeed(1), r = me / Math.max(1, duo), low = r < 1;
    const d = document.createElement('div'); d.className = 'nmcp' + (low ? ' low' : '');
    d.innerHTML = `<span class="k">권장 전투력 · 둘이</span><b>${cpFmt(duo)}</b><span class="k">혼자면</span><b class="so">${cpFmt(solo)}</b><span class="k">내 전투력</span><b class="me">${cpFmt(me)}</b>`
      + `<i class="bar"><u style="width:${Math.min(100, r * 100).toFixed(0)}%"></u></i><small>${low ? `${Math.round((1 - r) * 100)}% 모자라요 · ${RUN_MIN}분 안에 둥지까지 빠듯해요` : me >= solo ? '혼자서도 해볼 만해요' : '둘이면 알맞아요 · 혼자는 빠듯해요'}</small>`;
    d.title = `둘이(혼자) ${RUN_MIN - 5}분 안에, 패턴을 피하느라 절반만 때린다고 보고 셈 · 한 판(날개 셋 + 둥지) 체력 합 ${cpFmt(nmHp())}\n든 무기 종류의 스킬까지 친 실제 딜로 셈 · 중간보스 큰 한 방을 두 번쯤 못 버티면 그만큼 공격이 더 있어야 해요`;
    card.appendChild(d);
  }
  el(M, 'nmcard nmrew', `<b>보상 · 이번 주 도전을 썼을 때</b><ul>
<li>중간보스마다 <em>악몽의 작은 상자</em> 하나 (보상 8개 · 고유 0.375%)</li>
<li>${DUNS[3].bn} · <em>악몽의 큰 상자</em> 하나 (세트 둘 포함 8개) · 균열 조각 60 · 골드</li>
<li>${co ? '둘 다 제 가방에 하나씩 · ' : ''}도전을 다 썼으면 보상 없이 함께해요</li></ul>`);
  tabCss();
}
function tabCss() {
  if ($('nmpcss')) return;
  const st = document.createElement('style'); st.id = 'nmpcss'; st.textContent = `
.nmrows { display: flex; flex-direction: column; gap: 0; margin: 2px 0 8px; }
.nmrow { display: flex; align-items: center; gap: 8px; padding: 6px 10px; min-height: 50px; box-sizing: border-box; border: 1px solid #4a1e3e; background: rgba(30, 4, 22, .55); }
.nmrow.first { border-color: #c04a8a; background: rgba(90, 14, 58, .6); }
.nmrow .no { flex: none; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; border: 1px solid #8a3a6e; color: #ffb0dc; font-size: 15px; font-family: Galmuri14, sans-serif; }
.nmrow .nn { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.nmrow .nn b { font-size: 15px; font-family: Galmuri14, sans-serif; font-weight: normal; color: #f6c8e2; white-space: nowrap; }
.nmrow .nn small { font-size: 12px; font-family: Galmuri11, sans-serif; color: #b892aa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nmrow.nest { border-color: #8a2a4a; } .nmrow.nest .nn b { color: #ff9ad0; }
.nmrow .nr { display: flex; align-items: center; gap: 5px; flex: none; }
.nmrow .nr em { font-style: normal; padding: 1px 5px; border: 1px solid #6a4a5a; color: #a88898; font-size: 12px; font-family: Galmuri11, sans-serif; } .nmrow .nr em.go { border-color: #c04a8a; color: #ffb0dc; }
.nmarrow { text-align: center; color: #8a3a6e; font-size: 12px; font-family: Galmuri11, sans-serif; line-height: 14px; }
.nmcard { margin: 0 0 8px; padding: 10px 12px; background: rgba(40, 6, 30, .7); border: 1px solid #6a2456; }
.nmcard > b { display: block; font-size: 15px; font-family: Galmuri14, sans-serif; font-weight: normal; color: #ff9ad0; }
.nmcard ul { margin: 6px 0 0; padding: 0 0 0 16px; } .nmcard li { font-size: 15px; font-family: Galmuri14, sans-serif; line-height: 1.35; color: #d8b8cc; margin: 4px 0; } .nmcard li em { font-style: normal; color: #ffd0ea; }
.nmcard .nmcp { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-items: baseline; margin-top: 10px; padding: 6px 8px; border: 1px solid #4a8a3a; background: rgba(60, 120, 40, .14); }
.nmcard .nmcp .k { font-size: 12px; font-family: Galmuri11, sans-serif; color: #b8d8a8; }
.nmcard .nmcp b { display: block; margin: 0; text-align: right; font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: normal; color: #c8f0a8; font-variant-numeric: tabular-nums; }
.nmcard .nmcp b.so { font-size: 15px; font-family: Galmuri14, sans-serif; color: #8fb87a; }
.nmcard .nmcp b.me { color: #fff6dc; }
.nmcard .nmcp .bar { grid-column: 1 / -1; height: 7px; margin-top: 3px; background: #1e2418; border: 1px solid #3a5a2a; } .nmcard .nmcp .bar u { display: block; height: 100%; background: linear-gradient(90deg, #4a9a3a, #9be27a); }
.nmcard .nmcp small { grid-column: 1 / -1; font-size: 12px; font-family: Galmuri11, sans-serif; color: #8fc070; }
.nmcard .nmcp.low { border-color: #a04a3a; background: rgba(140, 40, 30, .18); } .nmcard .nmcp.low b { color: #ff8a7a; } .nmcard .nmcp.low b.so { color: #c07a70; } .nmcard .nmcp.low b.me { color: #ffd0c4; } .nmcard .nmcp.low small, .nmcard .nmcp.low .k { color: #e8b0a0; }
.nmcard .nmcp.low .bar u { background: linear-gradient(90deg, #9a3a2a, #e27a6a); }
#town button.waybtn.rgo.nmgo { margin-top: 0; min-height: 64px; border-color: #c04a8a !important; background: linear-gradient(#7a1e4e 0% 20%, #661a42 20% 50%, #521434 50% 80%, #3e0e28 80% 100%) !important; }
#town button.waybtn.rgo.nmgo b { font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: normal; }
#town button.waybtn.rgo.nmgo small { font-size: 12px; font-family: Galmuri11, sans-serif; color: #f0c0dc; }
#town button.waybtn.rgo.nmgo:hover:not(:disabled) { border-color: #ffb0dc !important; }
html:not(.touch) #town .tbody.riftb.t-nm { grid-template-columns: 320px minmax(0, 1fr) 288px; }
html.touch .nmcard li { font-size: 12px; font-family: Galmuri11, sans-serif; margin: 2px 0; } html.touch .nmcard > b { font-size: 15px; font-family: Galmuri14, sans-serif; }
html.touch .nmrow { min-height: 38px; padding: 3px 8px; } html.touch .nmrow .nn b { font-size: 15px; font-family: Galmuri14, sans-serif; } html.touch .nmrow .nn small { font-size: 10px; font-family: Galmuri9, sans-serif; }
html.touch .nmrow .no { width: 20px; height: 20px; font-size: 12px; font-family: Galmuri11, sans-serif; } html.touch .nmrow .nr em { font-size: 10px; font-family: Galmuri9, sans-serif; } html.touch .nmarrow { font-size: 10px; font-family: Galmuri9, sans-serif; line-height: 10px; }
html.touch #town button.waybtn.rgo.nmgo { min-height: 0; } html.touch #town button.waybtn.rgo.nmgo b { font-size: 15px; font-family: Galmuri14, sans-serif; } html.touch #town button.waybtn.rgo.nmgo small { font-size: 10px; font-family: Galmuri9, sans-serif; }
html.touch .nmcard .nmcp b { font-size: 15px; font-family: Galmuri14, sans-serif; } html.touch .nmcard .nmcp b.so { font-size: 12px; font-family: Galmuri11, sans-serif; } html.touch .nmcard .nmcp .k, html.touch .nmcard .nmcp small { font-size: 10px; font-family: Galmuri9, sans-serif; }`; document.head.appendChild(st);
}

/* ---------- 나가기 확인 (12/13 사용자: "나갈때 정말 나갈거냐고 물어보기") ----------
   악몽의 성(날개·둥지)에서 마을로 가는 길(서쪽 도개교·귀환·죽음 화면 「포기하고 마을로」·메뉴 「메인 메뉴로」) 앞에서 물어요.
   askLeave(how, yes): 창을 띄웠으면 참(부르는 쪽은 그 길을 멈춰요), 「나가기」면 yes(). 판이 끝난 뒤(RUN 없음)나 악몽 밖이면 거짓 */
const LEAVE = { on: false, el: null, yes: null };
const LEAVE_WHY = { exit: '서쪽 도개교로', recall: '귀환해서', town: '포기하고', title: '메인 메뉴로 나가면' };
function askLeave(how, yes) {
  if (!MAP.nm || !RUN || RUN.out || RUN.won) return false;
  if (LEAVE.on) return true;
  leaveCss();
  const c = CO(), guest = c && Coop.guest, left = leftNow();
  const el = document.createElement('div'); el.id = 'nmleave';
  el.innerHTML = `<div class="bx"><b>악몽의 성에서 나갈까요?</b><p>${how === 'title' ? '메인 메뉴로 나가면' : `${LEAVE_WHY[how] || ''} 마을로 나가면`} <em>이번 도전은 끝</em>나요</p>`
    + `<small>쓴 도전은 돌아오지 않아요 · 다시 들어가면 새 도전(첫 날개부터) · 이번 주 남은 도전 ${left}/${WEEK_N}${c ? guest ? ` · 나 혼자 나가요(${c.peer.name}은(는) 계속)` : ` · ${c.peer.name}도 같이 나가요` : ''}</small>`
    + `<div class="row"><button type="button" data-k="stay" class="stay">계속 싸우기 <kbd>Esc</kbd></button><button type="button" data-k="go" class="go">나가기</button></div></div>`;
  document.body.appendChild(el);
  Object.assign(LEAVE, { on: true, el, yes });
  el.querySelector('[data-k=stay]').onclick = () => leaveClose();
  el.querySelector('[data-k=go]').onclick = () => { const f = LEAVE.yes; leaveClose(); if (f) f(); };
  el.addEventListener('pointerdown', ev => { if (ev.target === el) leaveClose(); });
  requestAnimationFrame(() => el.classList.add('on'));
  sound('pick');
  return true;
}
function leaveClose() { if (!LEAVE.on) return; const el = LEAVE.el; Object.assign(LEAVE, { on: false, el: null, yes: null }); if (el) el.remove(); }
function leaveKey(ev) {   // 창이 열린 동안 키는 여기서 끝: Esc는 「계속 싸우기」 (game.js keydown 맨 앞 · 창 쪽 capture 둘 다)
  if (!LEAVE.on) return false;
  ev.preventDefault(); ev.stopImmediatePropagation();
  if (ev.key === 'Escape' && !ev.repeat) leaveClose();
  return true;
}
addEventListener('keydown', ev => { leaveKey(ev); }, true);
function leaveCss() {
  if ($('nmleavecss')) return;
  const st = document.createElement('style'); st.id = 'nmleavecss'; st.textContent = `
#nmleave { position: fixed; inset: 0; z-index: 97; display: flex; align-items: center; justify-content: center; background: rgba(10, 0, 8, .6); opacity: 0; transition: opacity .15s; }
#nmleave.on { opacity: 1; }
#nmleave .bx { max-width: min(640px, 94vw); padding: 24px 30px 20px; text-align: center; border: 3px solid #c04a8a; background: #24081a; box-shadow: 0 0 0 1px #000, 0 10px 0 8px rgba(0,0,0,.5); }
#nmleave b { display: block; font-size: 30px; font-family: Galmuri14, sans-serif; font-weight: normal; color: #ffb0dc; }
#nmleave p { margin: 14px 0 0; font-size: 15px; font-family: Galmuri14, sans-serif; color: #f0d8e6; } #nmleave p em { font-style: normal; color: #ff7a7a; }
#nmleave small { display: block; margin-top: 8px; font-size: 12px; font-family: Galmuri11, sans-serif; line-height: 1.4; color: #b892aa; }
#nmleave .row { display: flex; gap: 12px; justify-content: center; margin-top: 20px; }
#nmleave button { min-width: 160px; height: 48px; padding: 0 16px; cursor: pointer; font-size: 15px; font-family: Galmuri14, sans-serif; color: #f6e6ee; background: #3a1430; border: 2px solid #8a3a6e; }
#nmleave button.go { background: #5a1420; border-color: #e0504a; color: #ffd8d0; } #nmleave button:hover { filter: brightness(1.2); }
#nmleave kbd { font-size: 12px; font-family: Galmuri11, sans-serif; opacity: .7; }
html.touch #nmleave b { font-size: 24px; font-family: Galmuri11, sans-serif; } html.touch #nmleave button { height: 52px; min-width: 140px; }`; document.head.appendChild(st);
}

// 지도 밑 구역 띠·도착 글 (game.js updateHud·zoneTitle)
function hudInfo() {
  const D = dunHere();
  if (D.id === 'nest') return `<b>악몽의 둥지</b><small>종결 보스 · 즉사 패턴 넷 · 나가면 이번 도전 끝</small>`;
  return `<b>악몽의 성 · ${D.name}</b><small>${D.bn} · 깬 날개 ${wingsDone()}/3 · 나가면 이번 도전 끝</small>`;
}
function zoneTitle(d) {
  const D = d ? dunOf(d) : dunHere();
  return D.id === 'nest' ? `<small>별빛 틈 아래 · 깨진 봉인문 너머</small><b>악몽의 둥지</b><em>${D.bn} · 즉사 패턴 넷</em>`
    : `<small>별빛 틈 아래 · 악몽의 성 ${D.where}</small><b>${D.name}</b><em>잔몹 무리 너머 ${D.bn}</em>`;
}

/* ---------- 쓰러뜨림: 보상 (game.js bossDown이 효과·소리 뒤에 불러요) ---------- */
// 직업별 고유 무기(지금 든 무기 종류) + 고유 장비 넷: 처치마다 UQ_P, 아직 못 얻은 것부터
const UQ_WPN = { slash: 'uq_nm_1h', cleave: 'uq_nm_2h', smash: 'uq_nm_mc', thrust: 'uq_nm_sp', stab: 'uq_nm_dg', shoot: 'uq_nm_bw', staff: 'uq_nm_st', fist: 'uq_nm_fs' };
const UQ_GEAR = ['uq_nm_eye', 'uq_nm_ring', 'uq_nm_neck', 'uq_nm_cloak'];
function uqPick() {
  const m = C.equip && C.equip.main, k = m && BASES[m.base] ? BASES[m.base].kind : null, cls = C.look && typeof START_WPN !== 'undefined' && START_WPN[C.look.cls];
  const wk = k || (cls && BASES[cls.id] ? BASES[cls.id].kind : 'slash'), wid = UQ_WPN[wk] || UQ_WPN.slash;
  const got = C.uqGot || {}, gear = UQ_GEAR.filter(id => BASES[id]), fresh = gear.filter(id => !got[id]);
  if (BASES[wid] && (Math.random() < .5 || !gear.length)) return wid;
  const pool = fresh.length ? fresh : gear; return pool[Math.floor(Math.random() * pool.length)];
}
function down(e, nth) {
  const R = runNow(), pay = R ? R.paid !== false : !RUN || RUN.paid !== false;
  if (RUN && !RUN.won) { RUN.won = true; RUN.clear = R ? Date.now() - R.t0 : RUN_MS - leftMs(); if (pay && (!C.nmBest || RUN.clear < C.nmBest)) C.nmBest = RUN.clear; }   // 한 판 전체 걸린 시간(날개 셋 + 둥지)
  if (R) { R.done = true; R.clear = RUN ? RUN.clear : 0; }   // 이 판은 끝 — 다음 판은 다시 날개부터
  C.nmKills = (C.nmKills || 0) + 1;
  try { const k = bossKey(e); C.bossGone = (C.bossGone || []).filter(q => q !== k); } catch (err) {}   // 다음 주에 다시 들어와도 보스가 있게(보통 보스는 쓰러지면 등불에서 깨울 때까지 없음)
  resetFight(e); e.nmF = null;
  gainXp(mobXp(e.lvl) * 60);
  let g = 0, box = false;
  if (pay) {
    g = Math.round(3 * Math.pow(1.07, e.lvl - 1) * 80 * (.8 + Math.random() * .4) * (1 + ST.gold / 100));
    for (let k = 0; k < 6; k++) dropAt(e.x, e.y, { gold: Math.ceil(g / 6) });
    // 12/13 장비는 큰 상자에(nmbox.js: 보상 8개, 세트 둘 이상, 고유는 상자마다 UQ_P의 1/4) — 두 화면 저마다 제 가방에 하나
    if (window.NmBox) box = NmBox.give('b', e.lvl + 1);
    C.riftShards = (C.riftShards || 0) + 60; C.scrolls = (C.scrolls || 0) + 2;
    dropScrolls(e.x, e.y, 4);
  }
  toast(`잠들지 않는 눈 눅타르 쓰러뜨림!${nth === 1 ? ' (처음)' : ` (${nth}번째)`}<small>${!pay ? '이번 주 도전이 없어 보상은 없어요' : `악몽의 큰 상자${box ? '가 가방에 들어왔어요' : '는 가방이 꽉 차서 맡아 뒀어요'} · 균열 조각 +60 · 골드 ${g}`} · ${fmt(RUN ? RUN.clear || 0 : 0)}</small>`, 6);
  G.slowT = 2.2; G.killCam = { x: e.x, y: e.y }; G.flash = Math.max(G.flash || 0, .7);
  pfx('dark-explosion', e.x, e.y, { z: 2, r: 4, palette: PAL, light: 1 }); pfx('halo', e.x, e.y, { z: 4, r: 3, palette: VPAL, light: 1, delay: .6 });
  saveDirty = true; hud();
}
// 봉인 동안은 피해가 0 (체력 문턱은 ai가 지켜요)
const dmgOut = (e, d) => e.nmF && e.nmF.seal ? 0 : d;

if (typeof BOSS_LINE !== 'undefined') BOSS_LINE.nightmare = '눈을… 감지… 않았구나. 그럼 꿈속에 같이 있자.';
Object.assign(NM, { ai, tick, net, paint, drawWorld, hud: hudTick, lookAt, deathHtml, deathBind, tab, askLeave, leaveKey, leaving: () => LEAVE.on, start, down, dmgOut, entry, resetBoss, left: leftNow, uqPick, UQ_P,
  DUNS, dun: dunHere, dunOf, wingDown, wingDone, wingsDone, nestOpen, hudInfo, zoneTitle, go, run: runNow, nextDun,
  gems, need: nmNeed, reviveK: () => (MAP.nm ? REVIVE_K : 1), _t: { mk: () => MK, RUN: () => RUN, noRun: () => { RUN = null; }, newRun, week, endRun, fight, cast, begin, startSeal, PAT, BUILD, weekNo, spend, wipe, sealOf, visible, gemN: () => GEM.n } });

NM.draw = drawNightmare;
NM.ground = groundAt; NM.decorate = decorate; NM.obstacles = obstacles; NM.populate = populate;
NM.shape = shape;
NM.COL = NC;
})();
