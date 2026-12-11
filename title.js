// title.js — 타이틀 화면 도트 연출.
// 제목 DITHER CRAWL과 등불 문장을 캔버스에 직접 도트로 그린다 (금빛 램프 + 바이어 디더, 외곽선, 디더 빛무리).
// 열릴 때: 화면이 디더로 밝아지고 → 문장이 켜지고 → 제목이 왼쪽부터 불씨처럼 타오르며 나타난다.
// 슬롯을 고르면: 문장이 확 타오르고, 고른 판자에서부터 디더로 어두워지며 들어간다.
// game.js보다 먼저 읽힌다. game.js가 부르는 것: TitleFx.open(fresh), TitleFx.leave(btn, cb, mode), TitleFx.veilOut(), TitleFx.veil(cb, at, hold).
(function () {
  'use strict';
  const BM = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const bay = (x, y) => (BM[((y & 7) << 3) | (x & 7)] + .5) / 64;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const pack = c => ((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;   // ImageData word (little-endian RGBA)
  const P = s => pack(hex(s));
  const GOLD = ['#3e1504', '#6e2a08', '#a4440e', '#d8701a', '#f49a30', '#ffc458', '#ffe08e', '#fff3c8', '#fffdf0'].map(P);
  const OUT = P('#240b02'), SHADOW = P('#0c0401'), GLOW_N = P('#ff9c3a'), GLOW_F = P('#a84a0e'), HOT = P('#fffbe8'), EMBER = P('#ffb040');
  const INNER = ['#120601', '#200b03', '#341406', '#4c1e08', '#66290b'].map(P);
  const FR_TL = P('#ffe6a8'), FR_TR = P('#ffbc58'), FR_BL = P('#e8862c'), FR_BR = P('#a44c10'), FR_IN = P('#3a1404');
  const RING = P('#c8742a'), RING_B = P('#ffd08a'), RING_D = P('#6a3410'), LINE = P('#ffb050'), LINE_D = P('#b8641e');
  const now = () => performance.now();

  // ── 제목(12/11 새로): 'DITHER' / 'CRAWL' 두 줄, 잉크 너비를 같게 맞춘 낡은 금빛 글자 ──
  //    한 자씩 Cinzel을 4배로 그려 칸마다 덮인 비율로 도트를 삼는다(절반 가까이 덮인 칸만).
  //    DITHER의 I 자리는 등불: 그 불빛이 가까운 글자일수록 밝은 금, 멀수록 어두운 청동(매 프레임 일렁임).
  //    글자 윗면엔 이끼와 떨어진 잎, 아래 줄엔 담쟁이. 모양은 한 번 굽고(buildTitle) 매 프레임은 빛만 다시 칠한다(drawTitle)
  let TA = null;
  const MOSS = ['#16240a', '#263e14', '#3c5e1e', '#58822a', '#7ea838', '#b0d05a'].map(P);
  const IVY = ['#0e1c08', '#1a3412', '#2a5022', '#40722c', '#629a3e', '#94c656'].map(P);
  const AUT = ['#3a1204', '#722608', '#b0460c', '#e06e18', '#ffa034', '#ffd47a'].map(P);
  const IRON = ['#0c0705', '#1e120a', '#342012', '#52341a', '#7c582a', '#b08440'].map(P);
  const FLAME = [P('#c4520e'), P('#f08c26'), P('#ffbc4c'), P('#ffe490'), P('#fffbe8')];
  const BRONZE = ['#1a140c', '#2c2214', '#463822', '#665432', '#8c784a', '#b4a26a', '#d8c890', '#f4eac0'].map(P);   // 등불이 안 닿는 글자: 새벽빛에 식은 청동
  const PALS = [GOLD, MOSS, IVY, AUT];
  const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, s) => { const f = Math.floor(x), u = x - f, a = hash2(f, s), b = hash2(f + 1, s); return a + (b - a) * u * u * (3 - 2 * u); };
  function buildTitle() {
    const F = 30, S = 4, LINES = ['DITHER', 'CRAWL'], LAMP = [0, 1];   // [줄, 글자]: 등불이 서는 자리(DITHER의 I)
    const font = '900 ' + F * S + 'px Cinzel, "Trajan Pro", Georgia, serif';
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const GS = Math.ceil(F * 1.8), BASE = Math.round(F * 1.3);
    cv.width = GS * S; cv.height = GS * S;
    const glyph = ch => {   // 한 글자: 잉크 칸만 { w, top(기준선 위 칸 수), px: [[x, 기준선에서 y]] }
      g.clearRect(0, 0, cv.width, cv.height); g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
      g.fillText(ch, Math.round(F * .3) * S, BASE * S);
      const d = g.getImageData(0, 0, cv.width, cv.height).data, on = [];
      let x0 = 1e9, x1 = -1, y0 = 1e9;
      for (let y = 0; y < GS; y++) for (let x = 0; x < GS; x++) {
        let s = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) s += d[(((y * S + j) * cv.width) + x * S + i) * 4 + 3];
        if (s / (255 * S * S) >= .45) { on.push([x, y]); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
      }
      if (x1 < 0) return { w: 6, top: 0, px: [] };
      return { w: x1 - x0 + 1, top: BASE - y0, px: on.map(([x, y]) => [x - x0, y - BASE]) };
    };
    const GL = LINES.map((s, li) => [...s].map((ch, ci) => li === LAMP[0] && ci === LAMP[1] ? { lamp: true, w: 11, top: 0, px: [] } : glyph(ch)));
    const capH = Math.max(12, ...GL.flat().map(q => q.top));
    const inkW = GL.map(l => l.reduce((s, q) => s + q.w, 0)), GAP = 3;
    const TW = Math.max(...GL.map((l, i) => inkW[i] + GAP * (l.length - 1)));
    const LG = Math.round(capH * .38), PAD = 14, TOP = PAD + 4;
    const W = TW + PAD * 2, H = TOP + capH * 2 + LG + PAD + 3, N = W * H;
    const base = [TOP + capH, TOP + capH * 2 + LG];   // 줄마다 기준선(잉크 맨 아래 줄 + 1)
    const M = new Uint8Array(N), MAT = new Uint8Array(N), LV = new Float32Array(N), LN = new Int8Array(N).fill(-1), LK = new Uint8Array(N);
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const at = (x, y) => inb(x, y) ? M[y * W + x] : 0;
    const put = (x, y, m, v) => { if (!inb(x, y)) return; const i = y * W + x; M[i] = 1; MAT[i] = m; LV[i] = v; LK[i] = 0; };
    const glyphAt = [];   // [줄][글자] = 왼쪽 x
    let lamp = null;
    GL.forEach((l, li) => {
      const gap = (TW - inkW[li]) / Math.max(1, l.length - 1); let x = PAD; glyphAt[li] = [];
      l.forEach((q, ci) => {
        const gx = Math.round(x); glyphAt[li][ci] = gx;
        if (q.lamp) lamp = { cx: gx + 5, y0: base[li] - capH - 3, y1: base[li] - 1 };
        else for (const [px, py] of q.px) { const X = gx + px, Y = base[li] + py; if (inb(X, Y)) { M[Y * W + X] = 1; LN[Y * W + X] = li; } }
        x += q.w + gap;
      });
    });
    // 금빛 글자 결: 줄마다 위가 밝고, 가운데 아래 한 줄 다시 빛나고, 아래로 어두워지는 금속 띠 + 모서리 깎기
    const STOPS = [[0, 7.2], [.16, 6.2], [.4, 4.6], [.5, 3.7], [.6, 5.1], [.8, 3.2], [1, 1.6]];
    const ramp = u => { for (let i = 1; i < STOPS.length; i++) if (u <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i]; return lerp(a[1], b[1], (u - a[0]) / (b[0] - a[0])); } return 1.6; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!M[i] || LN[i] < 0) continue;
      const b = base[LN[i]];
      let v = ramp(clamp((y - (b - capH)) / Math.max(1, capH - 1), 0, 1));
      if (!at(x, y - 1)) v += 1.4; else if (!at(x, y - 2)) v += .5;
      if (!at(x, y + 1)) v -= 1.2;
      if (!at(x - 1, y)) v += .4; if (!at(x + 1, y)) v -= .4;
      LV[i] = v;
    }
    // 등불(I 자리): 고리 → 지붕 → 유리(불꽃) 몸 → 받침
    const L = lamp, hl = L.y1 - L.y0 + 1, iron = (x, y, v) => { if (!inb(x, y)) return; const i = y * W + x; M[i] = 1; LK[i] = 5; LV[i] = v; };
    const glassT = L.y0 + 8, glassB = L.y1 - 4;
    for (let r = 0; r < hl; r++) {
      const y = L.y0 + r, cx = L.cx;
      if (r === 0) for (let k = -1; k <= 1; k++) iron(cx + k, y, 4);
      else if (r === 1) { iron(cx - 1, y, 3.4); iron(cx + 1, y, 2.2); }
      else if (r === 2) iron(cx, y, 3);
      else if (r <= 6) { const hw = r - 2; for (let k = -hw; k <= hw; k++) iron(cx + k, y, k <= -hw + 1 ? 4.3 : k >= hw - 1 ? 2.2 : 3.1); }
      else if (r === 7) for (let k = -5; k <= 5; k++) iron(cx + k, y, k < 0 ? 3.6 : 2.6);   // 처마
      else if (y <= glassB) {
        iron(cx - 4, y, 3.2); iron(cx + 4, y, 1.8);
        for (let k = -3; k <= 3; k++) { const i = y * W + cx + k; M[i] = 1; LK[i] = 6; }
      } else { const hw = y === glassB + 2 ? 3 : 5; for (let k = -hw; k <= hw; k++) iron(cx + k, y, y === glassB + 1 ? (k < 0 ? 3.8 : 2.8) : y === L.y1 ? 1 : 2); }
    }
    const fx = L.cx, fy = glassB - 4;   // 불꽃 가운데
    // 이끼: 글자 윗면을 따라 군데군데(아래 줄이 더), 가끔 위로 솟은 풀 몇 칸
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!M[i] || LN[i] < 0 || MAT[i] || at(x, y - 1)) continue;
      const li = LN[i], n = vnoise(x / 3.2, 11 + li * 7) * .7 + vnoise(x / 1.3, 5) * .3;
      if (n < (li ? .5 : .62)) continue;
      const h = hash2(x, y);
      put(x, y, 1, 3.4 + h * 1.2);
      if (M[i + W] && LN[i + W] >= 0 && n > (li ? .6 : .7)) put(x, y + 1, 1, 2.2 + h);
      if (h > .62 && !at(x, y - 1)) { put(x, y - 1, 1, 4 + h); if (h > .9 && !at(x, y - 2)) put(x, y - 2, 1, 4.6); }
    }
    // 떨어진 잎: T 가로획 위, E 가운데 팔 위, L 받침 위
    const topAt = (x, y0, y1) => { for (let y = y0; y <= y1; y++) if (at(x, y) && !at(x, y - 1)) return y; return -1; };
    const LEAF = [[-2, -1, 2.2], [-1, -1, 3.2], [0, -1, 3.4], [1, -1, 2.4], [-1, -2, 4.4], [0, -2, 4.8], [1, -2, 3.6], [2, -2, 2.8], [1, -3, 4.2], [2, -3, 3.4], [-3, -1, 1.4]];
    const leaf = (li, ci, fxr, y0, y1, flip) => {
      const q = GL[li][ci]; if (!q || q.lamp) return;
      const x = glyphAt[li][ci] + Math.round(q.w * fxr), y = topAt(x, base[li] + y0, base[li] + y1); if (y < 0) return;
      for (const [dx, dy, v] of LEAF) put(x + (flip ? -dx : dx), y + dy + 1, 3, v);
    };
    leaf(0, 2, .78, -capH, -capH + 3, false);
    leaf(0, 4, .45, -Math.round(capH * .62), -Math.round(capH * .38), true);
    leaf(1, 4, .7, -7, -2, false);
    // 담쟁이: 아래 줄 왼쪽 밑에서 C를 타고 오르는 줄기 하나, 아랫단을 따라 기는 줄기 하나
    const LUP = [[0, -3, 4.8], [-1, -2, 4.6], [0, -2, 4.2], [1, -2, 3.6], [-1, -1, 4.2], [0, -1, 3.8], [1, -1, 3.2], [2, -1, 2.6], [0, 0, 3], [1, 0, 2.4]];
    const LSM = [[0, -2, 4.6], [-1, -1, 4], [0, -1, 3.6], [1, -1, 2.8], [0, 0, 3]];
    const ivy = (pts, seed) => {
      let side = 1, next = 3;
      pts.forEach(([x, y], j) => {
        x = Math.round(x); y = Math.round(y);
        put(x, y, 2, 2.6); if (!at(x, y - 1)) put(x, y - 1, 2, 3.3);
        if (j >= next) {   // 잎: 줄기 양쪽으로 번갈아, 크기·간격은 조금씩 다르게
          const h = hash2(j, seed); next = j + 3 + Math.round(h * 3); side = -side;
          const [px, py] = pts[Math.min(pts.length - 1, j + 1)], tx = px - x, ty = py - y, tl = Math.hypot(tx, ty) || 1;
          const nx = -ty / tl * side, ny = tx / tl * side, up = ny < 0 || (Math.abs(ny) < .5 && side > 0);
          const lx = Math.round(x + nx * 1.2), ly = Math.round(y + ny * 1.2), T = h > .3 ? LUP : LSM, fl = h > .55 ? -1 : 1;
          for (const [dx, dy, v] of T) put(lx + dx * fl, ly + (up ? dy : -dy), 2, up ? v : v - .5);
        }
      });
    };
    const b2 = base[1], x0 = PAD;
    const climb = [], creep = [];
    for (let s = 0; s <= 1; s += 1 / 30) climb.push([x0 - 3 + Math.sin(s * 5.2) * 1.4 + s * 2, b2 + 3 - s * capH * .78]);
    for (let s = 0; s <= 1; s += 1 / 60) creep.push([x0 - 3 + s * TW * .46, b2 + 1.6 + Math.sin(s * 13) * 1.3 + s * .6]);
    ivy(creep, 3); ivy(climb, 9);
    // 종류: 4 글자(재질 MAT) · 5 쇠 · 6 유리 · 3 테두리 · 2 그림자 · 1 빛무리
    const kind = new Uint8Array(N), gd = new Float32Array(N).fill(99);
    for (let i = 0; i < N; i++) if (M[i]) { kind[i] = LK[i] || 4; gd[i] = 0; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (M[i]) continue;
      for (let j = -1; j <= 1 && !kind[i]; j++) for (let k = -1; k <= 1; k++) if (at(x + k, y + j)) { kind[i] = 3; break; }
    }
    const o1 = kind.slice();   // 테두리 두 겹째(숲 배경에서 글자가 묻히지 않게)
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (o1[i]) continue;
      if (o1[i - 1] === 3 || o1[i + 1] === 3 || o1[i - W] === 3 || o1[i + W] === 3) kind[i] = 3;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (kind[i]) continue;
      if ((y > 0 && kind[i - W] === 3) || (y > 1 && kind[i - 2 * W] === 3 && kind[i - W] !== 0)) kind[i] = 2;
    }
    for (let p = 0; p < 2; p++) {   // 빛무리 거리: 두 번 훑는 chamfer
      const r = p ? -1 : 1;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const y = p ? H - 1 - yy : yy, x = p ? W - 1 - xx : xx, i = y * W + x;
        let v = gd[i];
        const t = (a, b, c) => { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H) { const u = gd[Y * W + X] + c; if (u < v) v = u; } };
        t(-r, 0, 1); t(0, -r, 1); t(-r, -r, 1.41); t(r, -r, 1.41); gd[i] = v;
      }
    }
    // 등불 빛: 거리로 줄어드는 세기 LT, 불을 향한 모서리 RIM, 등불 둘레 빛무리 거리 DL
    const LT = new Float32Array(N), RIM = new Uint8Array(N), DL = new Float32Array(N), R = 5.5, RL = 22;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, dx = fx - x, dy = (fy - y) * 1.15, d = Math.hypot(dx, dy);
      LT[i] = 1 / (1 + (d / 34) * (d / 34)); DL[i] = d;
      if (kind[i] === 4 && d > 0) { const ux = dx / d, uy = dy / d; if (!at(Math.round(x + ux * 1.4), Math.round(y + uy * 1.4))) RIM[i] = 1; }
      if (!kind[i] && (gd[i] <= R || d <= RL)) kind[i] = 1;
    }
    return { W, H, kind, lv: LV, mat: MAT, gd, R, LT, RIM, DL, RL, fx, fy, glassT, glassB, cx: L.cx };
  }

  function drawTitle(ctx, img, t, glowMul, shine) {
    const A = TA, W = A.W, H = A.H, buf = new Uint32Array(img.data.buffer), REV = 1.15;
    const front = t < 0 ? -1e9 : t >= REV ? 1e9 : ease(t / REV) * (W + 34) - 17;
    // 등불 일렁임: 느린 숨 + 빠른 떨림, 가끔 잦아듦
    const fl = clamp(.84 + .06 * Math.sin(t * 11.3) + .05 * Math.sin(t * 17.9 + 1.3) + .05 * Math.sin(t * 4.1 + .4) - Math.max(0, Math.sin(t * .9) - .93) * 2, .6, 1.05) * Math.min(1, .55 + glowMul * .45);
    const fh = 7 + Math.round(1.4 + Math.sin(t * 9.7) * .9 + Math.sin(t * 15.3) * .6), sw = Math.sin(t * 6.3) * .7 + Math.sin(t * 13.1) * .3;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const k = A.kind[i]; if (!k) { buf[i] = 0; continue; }
      const b = bay(x, y), e = (front - x) / 15;
      if (e < b) { buf[i] = 0; continue; }
      const hot = e < b + .55, L = A.LT[i] * fl;
      if (k === 1) {   // 디더 빛무리: 글자 둘레(등불에 가까울수록 진하게) + 등불 둘레
        const gl = A.gd[i] <= A.R ? Math.pow(1 - A.gd[i] / A.R, 2.4) * (.04 + .8 * A.LT[i]) * glowMul : 0;
        const ll = A.DL[i] < A.RL ? Math.pow(1 - A.DL[i] / A.RL, 1.8) * .8 * fl : 0;
        const dens = Math.max(gl, ll) * (hot ? 1.8 : 1);
        buf[i] = dens > bay(x + 3, y + 5) ? (hot ? EMBER : ll > gl ? (A.DL[i] < A.RL * .5 ? GLOW_N : GLOW_F) : A.gd[i] < 2.2 ? GLOW_N : GLOW_F) : 0; continue;
      }
      if (hot) { buf[i] = k >= 4 ? HOT : EMBER; continue; }
      if (k === 2) { buf[i] = SHADOW; continue; }
      if (k === 3) { buf[i] = OUT; continue; }
      if (k === 5) {   // 쇠: 불 쪽 안 모서리가 데워진다
        let v = A.lv[i] + (A.DL[i] < 5.5 ? 1.4 * fl : 0) + L * .8;
        v = clamp(v, 0, IRON.length - 1.001); const f = v | 0; buf[i] = IRON[f + (v - f > b ? 1 : 0)]; continue;
      }
      if (k === 6) {   // 유리: 아래 불꽃, 위로 갈수록 옅은 불빛, 왼쪽에 유리 빛줄
        const dx = x - A.cx, r = A.fy + 3 - y, u = r / fh;
        if (r >= 0 && u <= 1) {
          const hw = 2.1 * (1 - Math.pow(u, 1.2)) + .2, ox = dx - sw * u;
          if (Math.abs(ox) <= hw) { const c = u < .4 && Math.abs(ox) < .8 ? 4 : u < .7 ? (Math.abs(ox) < hw - .7 ? 3 : 2) : (u < .88 ? 1 : 0); buf[i] = FLAME[c]; continue; }
        }
        let v = 3.6 + 3 * fl * Math.max(0, 1 - Math.hypot(dx, (y - A.fy) * .8) / 7) - (A.fy - y) * .05;
        if (dx === -2 && y < A.fy - 2) v += 1.2;
        v = clamp(v, 0, GOLD.length - 1.001); const f = v | 0; buf[i] = GOLD[f + (v - f > b ? 1 : 0)]; continue;
      }
      const m = A.mat[i], pal = PALS[m];
      let v;
      let p = pal;
      if (m === 0) {   // 불빛 웅덩이 안은 금, 밖은 식은 청동: 경계는 바이어 디더로
        const warm = clamp((L - .19) / .15, 0, 1), sh = shine != null ? Math.abs(x + (H - y) * .75 - shine) : 99;
        if (warm > bay(x + 2, y + 1)) v = A.lv[i] * .6 - .5 + 4.2 * L + (A.RIM[i] ? 2.4 * L : 0);
        else { p = BRONZE; v = A.lv[i] * .74 + .5; }
        if (sh < 7) v += (1 - sh / 7) * 3;
      } else v = A.lv[i] - 1.3 + 3 * L + (A.RIM[i] ? 1.2 * L : 0);
      v = clamp(v, 0, p.length - 1.001); const f = v | 0;
      buf[i] = p[f + (v - f > b ? 1 : 0)];
    }
    ctx.putImageData(img, 0, 0);
  }

  // ── 등불 문장: 마름모 틀, 가운데 불씨, 점선 고리, 빛줄과 반짝이 ──
  const CW = 88, CH = 64, CX = 44, CY = 32;
  function drawCrest(ctx, img, t, flare) {
    const buf = new Uint32Array(img.data.buffer); buf.fill(0);
    const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < CW && y < CH) buf[y * CW + x] = c; };
    if (t < 0) { ctx.putImageData(img, 0, 0); return; }
    const frameA = ease(t / .55);
    let coreR = t < .3 ? 0 : t < .55 ? lerp(.5, 7.5, (t - .3) / .25) : t < .95 ? lerp(7.5, 4.6, ease((t - .55) / .4)) : 4.6 + .4 * Math.sin(t * 5.3) + .25 * Math.sin(t * 11.7);
    coreR += flare * 5;
    const ringU = clamp((t - .5) / .85, 0, 1), lineU = ease((t - .65) / .5);
    // 바깥 빛무리 (마름모 둘레)
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const dx = x - CX, dy = y - CY, s = Math.abs(dx) + Math.abs(dy);
      if (s > 15 && s <= 20 + flare * 10) {
        const dens = Math.pow(1 - (s - 15) / (5 + flare * 10), 2.2) * (.42 + flare * .5) * (.9 + .1 * Math.sin(t * 2.3)) * frameA;
        if (dens > bay(x + 2, y + 1)) buf[y * CW + x] = s < 17 ? GLOW_N : GLOW_F;
      }
    }
    // 빛줄: 마름모에서 바깥으로 뻗고, 끝으로 갈수록 성기게
    const ray = (len, fn) => { for (let k = 0; k <= len; k++) { const u = k / len; if (u > lineU) break; const dens = Math.pow(1 - u, 1.1); if (dens > bay(k, 3)) fn(k, u < .45 ? LINE : LINE_D); } };
    ray(26, (k, c) => { put(CX - 17 - k, CY, c); put(CX + 17 + k, CY, c); });
    ray(13, (k, c) => { put(CX, CY - 17 - k, c); put(CX, CY + 17 + k, c); });
    // 점선 고리: 위에서부터 시계 방향으로 이어지고, 다 그려지면 천천히 돈다
    const rot = t * .18 + flare * 3;
    for (let k = 0; k < 80; k += 2) {
      const u = k / 80; if (u >= ringU) break;
      const a = -Math.PI / 2 + u * Math.PI * 2 + (ringU >= 1 ? rot : 0);
      const x = Math.round(CX + Math.cos(a) * 25), y = Math.round(CY + Math.sin(a) * 25);
      put(x, y, k % 10 === 0 ? RING_B : RING);
    }
    for (let k = 0; k < 64; k += 4) {
      const u = k / 64; if (u >= ringU) break;
      const a = -Math.PI / 2 + u * Math.PI * 2 - (ringU >= 1 ? rot * .6 : 0);
      put(Math.round(CX + Math.cos(a) * 20.5), Math.round(CY + Math.sin(a) * 20.5), RING_D);
    }
    // 마름모 틀과 안쪽
    for (let y = CY - 15; y <= CY + 15; y++) for (let x = CX - 15; x <= CX + 15; x++) {
      const dx = x - CX, dy = y - CY, s = Math.abs(dx) + Math.abs(dy); if (s > 15) continue;
      if (frameA < 1 && bay(x, y) >= frameA) continue;
      let c;
      if (s === 15) c = OUT;
      else if (s >= 13) c = dy < 0 ? (dx <= 0 ? FR_TL : FR_TR) : (dx <= 0 ? FR_BL : FR_BR);
      else if (s === 12) c = FR_IN;
      else {
        const rr = Math.hypot(dx, dy), v = clamp((1 - rr / 12) * 4.2 + (coreR > 0 ? coreR / 9 : 0), 0, 3.999), f = v | 0;
        c = INNER[f + (v - f > bay(x, y) ? 1 : 0)];
        const hal = coreR * 2.3;
        if (coreR > 0 && rr < hal && Math.pow(1 - rr / hal, 1.5) * .85 > bay(x + 5, y + 2)) c = rr < coreR * 1.5 ? GLOW_N : FR_BR;
        if (coreR > 0 && rr <= coreR) { const w = clamp((1 - rr / coreR) * 9 + 1.2, 0, 7.999), g = w | 0; c = GOLD[g + (w - g > bay(x, y) ? 1 : 0)]; }
      }
      buf[y * CW + x] = c;
    }
    // 반짝이 (위·아래 빛줄 끝)
    if (lineU > .8) for (const [sx, sy, ph] of [[CX, CY - 28, 0], [CX, CY + 28, 2.1]]) {
      const big = Math.sin(t * 2.6 + ph) > -.2 ? 2 : 1;
      put(sx, sy, HOT);
      for (let r = 1; r <= big; r++) { const c = r === 1 ? RING_B : RING; put(sx - r, sy, c); put(sx + r, sy, c); put(sx, sy - r, c); put(sx, sy + r, c); }
    }
    // 점화 고리: 불이 켜지는 순간과 슬롯을 고를 때 한 번씩 퍼진다
    const burst = (bt, r0, r1) => {
      if (bt < 0 || bt > .6) return; const R = lerp(r0, r1, ease(bt / .6)), dens = (1 - bt / .6) * .9;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const dd = Math.abs(Math.hypot(x - CX, y - CY) - R); if (dd < 1.3 && dens > bay(x + 1, y + 6)) buf[y * CW + x] = dd < .6 ? HOT : EMBER; }
    };
    burst(t - .42, 12, 40);
    if (flare > 0) burst(flareT - .02, 10, 44);
    ctx.putImageData(img, 0, 0);
  }

  // ── 디더 막: 화면 전체를 4px 칸으로 덮고 걷는다 ──
  let veil = null, vctx = null, vimg = null, vAnim = null, vLev = 0, vSeq = 0;
  function veilEnsure() {
    const W = Math.ceil(innerWidth / 4), H = Math.ceil(innerHeight / 4);
    if (!veil) {
      veil = document.createElement('canvas'); veil.id = 'oveil';
      veil.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:400;pointer-events:none;image-rendering:pixelated;display:none';
      document.body.appendChild(veil); vctx = veil.getContext('2d');
    }
    if (veil.width !== W || veil.height !== H) { veil.width = W; veil.height = H; vimg = vctx.createImageData(W, H); }
  }
  const VC = P('#050604');
  function veilPaint(p, cx, cy) {   // p: 0 = 걷힘, 1 이상 = 다 덮임. cx, cy가 있으면 그 점에서부터 번진다
    veilEnsure(); const W = veil.width, H = veil.height, buf = new Uint32Array(vimg.data.buffer);
    vLev = Math.max(0, p);
    if (p <= 0) { veil.style.display = 'none'; return; }
    veil.style.display = 'block';
    const md = cx != null ? Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) : 1;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const th = cx != null ? bay(x, y) * .5 + Math.hypot(x - cx, y - cy) / md * .5 : bay(x, y);
      buf[i] = th < p ? VC : 0;
    }
    vctx.putImageData(vimg, 0, 0);
  }
  function veilTo(from, to, dur, at, done) {
    const t0 = now(), id = {}; vAnim = id;
    const c = at ? [at[0] / 4, at[1] / 4] : [null, null];
    const step = () => {
      if (vAnim !== id) return;
      const u = clamp((now() - t0) / dur, 0, 1); veilPaint(lerp(from, to, u), c[0], c[1]);
      if (u < 1) requestAnimationFrame(step); else { vAnim = null; if (done) done(); }
    };
    step();
  }

  // ── 시간표 ──
  const TF = window.TitleFx = { busy: false };
  const INTRO = 3.3;
  let op, ocv, octx, oimg, ccv, cctx, cimg, T0 = 0, raf = 0, lastDraw = 0, introTimer = 0, flare = 0, flareT = 0, flareT0 = 0, px = 4, swallow = false;
  function layout() {
    if (!TA || !ocv) return;
    const want = innerWidth < 700 ? innerWidth * .62 : Math.min(innerWidth * .4, 800);   // 두 줄 제목: 왼쪽 단에 들어가게
    let k = want / TA.W; k = k >= 2 ? Math.floor(k) : Math.max(1, Math.round(k * 4) / 4);
    k = Math.min(k, Math.max(1, Math.floor(innerHeight / (TA.H * 2.6))));
    px = k;
    ocv.style.width = TA.W * k + 'px'; ocv.style.height = TA.H * k + 'px';
    ccv.style.width = CW * k + 'px'; ccv.style.height = CH * k + 'px';
    op.style.setProperty('--px', k + 'px'); op.style.setProperty('--tw', TA.W * k + 'px');
  }
  function setup() {
    if (op) return true;
    op = document.getElementById('opening'); ocv = document.getElementById('otitlecv'); ccv = document.getElementById('ocrestcv');
    if (!op || !ocv || !ccv) { op = null; return false; }
    cctx = ccv.getContext('2d'); ccv.width = CW; ccv.height = CH; cimg = cctx.createImageData(CW, CH);
    octx = ocv.getContext('2d');
    const make = () => { if (TA) return; TA = buildTitle(); if (!TA) return; ocv.width = TA.W; ocv.height = TA.H; oimg = octx.createImageData(TA.W, TA.H); layout(); };
    const fl = document.fonts && document.fonts.load ? document.fonts.load('900 104px Cinzel') : Promise.resolve();
    Promise.race([fl, new Promise(r => setTimeout(r, 1600))]).then(make, make);
    addEventListener('resize', () => { layout(); });
    // 등장 중에 누르거나 키를 치면 연출을 건너뛴다 (보이지 않는 슬롯이 눌리지 않게 그 클릭은 삼킨다)
    op.addEventListener('pointerdown', e => { if (introOn()) { finishIntro(); swallow = true; e.stopPropagation(); e.preventDefault(); } }, true);
    op.addEventListener('click', e => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('keydown', e => { if (introOn() && op.classList.contains('open')) finishIntro(); }, true);
    return true;
  }
  const tNow = () => (now() - T0) / 1000;
  const introOn = () => op && op.classList.contains('oin');
  function finishIntro() { T0 = Math.min(T0, now() - INTRO * 1000); op.classList.remove('oin'); clearTimeout(introTimer); if (!TF.busy) { vAnim = null; veilPaint(0); } }
  function loop() {
    raf = 0;
    if (!op || !op.classList.contains('open')) return;
    const n = now(), t = tNow(), fast = t < INTRO + .2 || TF.busy;
    if (n - lastDraw >= (fast ? 30 : 66)) {
      lastDraw = n;
      if (TF.busy) { flareT = (n - flareT0) / 1000; flare = ease(flareT / .5); }
      drawCrest(cctx, cimg, t - .15, flare);
      if (TA) {
        const tt = t - .95, ph = (t - INTRO) % 6.5;
        const shine = t > INTRO && ph < 1.1 ? lerp(-25, TA.W + 25, ph / 1.1) : null;
        const gm = .9 + .1 * Math.sin(t * 2.1) + .05 * Math.sin(t * 5.3) + flare * .5;
        drawTitle(octx, oimg, tt, gm, shine);
      }
    }
    raf = requestAnimationFrame(loop);
  }
  TF.open = function (fresh) {
    if (!setup()) return;
    layout();
    if (fresh) {
      T0 = now(); op.classList.add('oin'); clearTimeout(introTimer); introTimer = setTimeout(() => op.classList.remove('oin'), INTRO * 1000);
      veilPaint(1); veilTo(1, 0, 900);
    }
    flare = 0; TF.busy = false; op.classList.remove('ogo');
    if (!raf) raf = requestAnimationFrame(loop);
  };
  // mode: 'clear' 이어 하기(제목만 닫힘) · 'black' 새 모험(프롤로그) · 'reload' 다른 슬롯 불러오기
  TF.leave = function (btn, cb, mode) {
    if (TF.busy || !setup()) return; finishIntro();
    TF.busy = true; flareT0 = now(); flare = 0; const my = ++vSeq;   // 앞의 veil이 걷으려던 차례는 버린다
    op.classList.add('ogo'); if (btn) btn.classList.add('ochosen');
    const r = btn ? btn.getBoundingClientRect() : { x: innerWidth / 2, y: innerHeight / 2, width: 0, height: 0 };
    const at = [r.x + r.width / 2, r.y + r.height / 2];
    setTimeout(() => veilTo(Math.min(vLev, 1.02), 1.02, Math.max(1, 700 * (1 - Math.min(vLev, 1.02) / 1.02)), at, () => {
      try { cb(); } catch (e) { console.error(e); }
      if (mode === 'reload') return;
      TF.busy = false; flare = 0; op.classList.remove('ogo'); if (btn) btn.classList.remove('ochosen');
      setTimeout(() => { if (my === vSeq) veilTo(1, 0, mode === 'black' ? 1100 : 800); }, mode === 'black' ? 350 : 200);
    }), 380);
  };
  // 다른 슬롯을 불러와 새로 열린 페이지: 까만 막에서 시작해 걷는다
  TF.veilOut = function () { veilPaint(1); setTimeout(() => veilTo(1, 0, 900), 250); };
  // 장면 바꾸기(야영지 → 아침 광장 등): 디더 막으로 덮고 cb, 잠깐 뒤 걷는다
  // 막이 아직 덮여 있거나 걷히는 중에 또 부르면 지금 덮인 만큼에서 이어 덮고, 앞의 막이 걷히려던 차례는 버린다(타이틀 장면 바꾸기를 빨리 두 번 누를 때)
  TF.veil = function (cb, at, hold) {
    const my = ++vSeq, from = Math.min(vLev, 1.02);
    veilTo(from, 1.02, Math.max(1, 650 * (1 - from / 1.02)), at, () => { try { cb(); } catch (e) { console.error(e); } setTimeout(() => { if (my === vSeq) veilTo(1, 0, 1000); }, hold || 320); });
  };   // hold: 다 덮인 채 기다리는 ms (나루터 잠드는 글)
  TF.debug = () => ({ T: tNow(), px, W: TA && TA.W, H: TA && TA.H, intro: introOn(), busy: TF.busy });
})();
