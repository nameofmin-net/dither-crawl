// titlescene.js — 타이틀 첫 화면 배경: 길 떠나기 전의 새벽 숲 (12/11).
// 화면 픽셀을 k배로 키운 작은 판(높이 약 280px)에 손으로 찍듯 굽는다: 숲 끝에서 새어 드는 새벽빛(소실점) · 안개 낀 먼 나무 세 겹 ·
// 빛 쪽으로 굽이 나가는 흙길 · 앞쪽 큰 줄기와 머리 위 잎 덩이(빛 쪽 가장자리만 밝게, 역광) · 이정표.
// 매 프레임(약 30fps)은 구운 뒤판을 베끼고 그 위에: 소실점에서 퍼지는 빛살 · 바람에 흩날리는 나뭇잎(멀고·가깝고·코앞 세 겹, 뒤집히며 돎) ·
// 빛살 속 먼지 · 길 위에서 등불을 든 모험가의 뒷모습(망토 자락이 바람에) · 앞판(줄기·덤불) · 흔들리는 잎 덩이 · 풀잎.
// 바람은 잔잔하다가 가끔 한 번씩 몰아쳐요(gust): 그때 잎이 더 쏟아지고 풀·망토·잎 덩이가 크게 흔들려요.
// game.js는 모름: #opening이 열려 있고 고르기 장면(.osel)이 아닐 때만 스스로 돌아요. 화면 배치·캐릭터 선택 화면 CSS도 여기서 넣어요.
(function () {
  'use strict';
  const op = document.getElementById('opening'); if (!op) return;
  const BM = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const bay = (x, y) => (BM[((y & 7) << 3) | (x & 7)] + .5) / 64;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, u) => a + (b - a) * u;
  const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const pk = c => ((255 << 24) | (clamp(Math.round(c[2]), 0, 255) << 16) | (clamp(Math.round(c[1]), 0, 255) << 8) | clamp(Math.round(c[0]), 0, 255)) >>> 0;
  const unpk = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
  const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
  const H2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vn(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = H2(xi, yi, s), b = H2(xi + 1, yi, s), c = H2(xi, yi + 1, s), d = H2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s, o = 3) => { let a = 0, f = 1, m = .5, t = 0; for (let i = 0; i < o; i++) { a += vn(x * f, y * f, s + i * 31) * m; t += m; f *= 2.03; m *= .5; } return a / t; };
  let seedN = 1; const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
  // 한 줄 램프(어두움 → 밝음)에서 v(0..len-1, 소수)를 바이어로 섞어 고름
  const pickR = (R, v, x, y) => { v = clamp(v, 0, R.length - 1.001); const f = v | 0; return R[f + (v - f > bay(x, y) ? 1 : 0)]; };
  const ramp = (cs, fog, k) => cs.map(h => pk(mix(hex(h), fog, k)));

  // ── 색 ──
  const FOG = hex('#cfd6b0'), SUN = hex('#fff4d0');
  const GLOW = ['#2a3a30', '#3a4e3e', '#516650', '#6f8164', '#93a07a', '#b8bc8e', '#d9d3a0', '#efe2b0', '#fbf0c8', '#fffbe8'].map(h => pk(hex(h)));
  const LEAF_D = ['#0b120d', '#122017', '#1a2d1e', '#243d25', '#30502c'];   // 잎 덩이 (어둠 → 밝음)
  const BARK_D = ['#0c0a08', '#15110d', '#201913', '#2d241a', '#3d3122'];
  const RIM = ['#7a6a3a', '#b89a50', '#e8c878', '#fff0b8'].map(h => pk(hex(h)));   // 역광 테두리
  const GRASS = ['#16241a', '#1f3422', '#2b4629', '#3d5f31', '#56793b', '#7a9848', '#a8b860'];
  const DIRT = ['#1e1812', '#2e241a', '#433424', '#5c4830', '#7a6040', '#a08458', '#cbb07c', '#efdcaa'];

  // ── 판 ──
  let cv = null, ctx = null, img = null, W = 0, H = 0, K = 1, S = null, raf = 0, last = 0, t0 = 0, built = '', rzT = 0;
  // 구운 것: back(뒤판) front(앞판, 0 = 비침) air(빛살이 닿는 곳 0..1) path·자리 정보, 잎 덩이 조각 canopy, 풀 grass
  function build() {
    const dpr = Math.min(3, window.devicePixelRatio || 1), dw = innerWidth * dpr, dh = innerHeight * dpr;
    K = Math.max(1, Math.round(dh / 280)); W = Math.ceil(dw / K); H = Math.ceil(dh / K);
    if (W > 900) { K = Math.ceil(dw / 900); W = Math.ceil(dw / K); H = Math.ceil(dh / K); }
    const key = W + 'x' + H; if (built === key && S) return;
    built = key; seedN = 7331;
    cv.width = W; cv.height = H; cv.style.width = (W * K / dpr) + 'px'; cv.style.height = (H * K / dpr) + 'px';
    img = ctx.createImageData(W, H);
    const N = W * H, back = new Uint32Array(N), front = new Uint32Array(N), air = new Float32Array(N), depth = new Uint8Array(N);
    const hz = Math.round(H * .52), vx = Math.round(W * (W / H > 1.5 ? .63 : .6)), vy = hz - 2;   // 소실점(해가 숨은 숲 끝)
    const put = (buf, x, y, c, d) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; buf[i] = c; if (d != null) depth[i] = d; };
    const glowAt = (x, y) => { const dx = (x - vx) / 1.7, dy = (y - vy) * (y < vy ? 1.05 : 1.6); return Math.hypot(dx, dy) / (H * .62); };
    // 나무 하나: 줄기(빛 쪽 가장자리만 밝게, 나무껍질 줄무늬) + 가지 + 잎 덩이. tall이면 줄기가 화면 위로 뚫고 올라가고 잎은 맨 위에
    const tree = (x, base, hgt, w, cr, fogK, rimK, buf, dd, tall) => {
      const B = ramp(BARK_D, FOG, fogK), Lf = ramp(LEAF_D, FOG, fogK), R = RIM.map(c => pk(mix(unpk(c), FOG, fogK * .5)));
      const lean = (rnd() - .5) * (tall ? .06 : .12), top = base - hgt, side = Math.sign(vx - x) || 1, sid = (rnd() * 1e4) | 0, near = clamp(1.2 - Math.abs(x - vx) / W * 1.6, .3, 1);
      for (let y = Math.max(0, Math.floor(top)); y <= Math.min(H - 1, base); y++) {
        const u = (base - y) / hgt, fl = u < .06 ? (1 - u / .06) * w * .8 : 0, ww = w * (1 - u * .25) + fl, cx = x + lean * (base - y);
        for (let xx = Math.floor(cx - ww / 2); xx <= Math.ceil(cx + ww / 2); xx++) {
          const o = (xx - cx) / (ww / 2 + .01); if (Math.abs(o) > 1) continue;
          const bark = fbm(xx * .8, y * .07, sid) - .5, lit = o * side;
          let c = pickR(B, 1.3 + bark * 2.4 + lit * .8 - (Math.abs(o) > .85 ? .6 : 0), xx, y);
          const outer = lit > 0 && (side > 0 ? xx + 1 > cx + ww / 2 : xx - 1 < cx - ww / 2);
          if (outer && ww > 1.5 && rimK > 0 && near * rimK > .35 && bay(xx + 3, y) < .5 + near * rimK * .6) c = R[near * rimK > .75 ? 2 : 1];
          put(buf, xx, y, c, dd);
        }
      }
      if (!tall) for (let b = 0; b < 3; b++) {   // 가지
        const y0 = base - hgt * (.45 + rnd() * .35), dir = rnd() < .5 ? -1 : 1, len = w * (2 + rnd() * 3);
        for (let s = 0; s < len; s++) { const xx = x + lean * (base - y0) + dir * s, yy = y0 - s * (.5 + rnd() * .1); put(buf, xx, yy, B[1], dd); if (w > 3) put(buf, xx, yy + 1, B[0], dd); }
      }
      const nb = tall ? 3 + (rnd() * 3 | 0) : 3 + (rnd() * 4 | 0), lx = x + lean * hgt;
      for (let b = 0; b < nb; b++) {
        const cx = (tall ? x : lx) + (rnd() - .5) * cr * 1.8, cy = tall ? -8 + rnd() * H * .2 : top + (rnd() - .3) * cr * .9, r = cr * (.55 + rnd() * .5);
        blob(buf, cx, cy, r, (rnd() * 1e4) | 0, Lf, R, rimK, dd);
      }
    };
    // 잎 덩이: 얼룩 원, 가장자리는 잎 모양으로 성기게, 안쪽은 잎 뭉치 무늬, 소실점 쪽 바깥 테만 빛
    const blob = (buf, cx, cy, r, s2, Lf, R, rimK, dd) => {
      const ldx = vx - cx, ldy = vy - cy, ln = Math.hypot(ldx, ldy) || 1, lx = ldx / ln, ly = ldy / ln, near = clamp(1.3 - glowAt(cx, cy) * .7, .3, 1.1);
      const ox = Math.round(lx * 1.4), oy = Math.round(ly * 1.4);
      const inside = (x, y) => { const dx = (x - cx) / r, dy = (y - cy) / (r * .82), d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        return d <= 1 + (vn(Math.cos(ang) * 2.4 + s2, Math.sin(ang) * 2.4, s2) - .5) * .5 + (H2(x, y, s2) - .5) * .12 + (vn(x * .6, y * .6, s2 + 5) - .5) * .4; };
      for (let y = Math.floor(cy - r * 1.3); y <= Math.ceil(cy + r * 1.3); y++) for (let x = Math.floor(cx - r * 1.3); x <= Math.ceil(cx + r * 1.3); x++) {
        if (x < 0 || y < 0 || x >= W || y >= H || !inside(x, y)) continue;
        const dx = (x - cx) / r, dy = (y - cy) / (r * .82), d = Math.hypot(dx, dy), nx = dx / (d || 1), ny = dy / (d || 1), facing = nx * lx + ny * ly, cl = vn(x * .3, y * .36, s2 + 9);
        let c = pickR(Lf, .9 + (1 - Math.min(1, d)) * .5 - dy * .6 + (cl > .56 ? .9 : cl < .4 ? -.4 : 0) + facing * .5, x, y);
        if (facing > .15 && rimK * near > .3 && !inside(x + ox, y + oy)) c = R[facing > .6 && rimK * near > .7 ? 2 : 1];
        else if (!inside(x, y + 1) && !inside(x + 1, y) && !inside(x - 1, y)) c = Lf[0];
        put(buf, x, y, c, dd);
      }
    };
    // 1. 하늘·안개빛: 소실점에서 둥글게 밝음
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = glowAt(x, y), v = (1 - Math.pow(clamp(d, 0, 1), .62)) * 9.2 + (fbm(x * .05, y * .09, 3) - .5) * .9;
      back[y * W + x] = pickR(GLOW, v, x, y); air[y * W + x] = 1;
    }
    // 길: 아래(t=0)에서 소실점(t=1)까지. 굽이는 사인 두 번
    const by = H + 6, bx = Math.round(W * .57);
    const pathAt = t => { const e = Math.pow(1 - t, 1.55); return { x: vx + (bx - vx) * Math.pow(1 - t, 1.2) + Math.sin(t * Math.PI * 1.6) * W * .045 * (1 - t), y: vy + 3 + (by - vy - 3) * e, w: lerp(2.2, W * .36, Math.pow(1 - t, 1.7)) }; };
    const P = []; for (let k = 0; k <= 400; k++) P.push(pathAt(k / 400));
    const pathRow = new Array(H).fill(null);
    for (let k = P.length - 1; k >= 0; k--) { const p = P[k], y = Math.round(p.y); if (y >= 0 && y < H && !pathRow[y]) pathRow[y] = p; }
    for (let y = H - 1, lastP = null; y >= 0; y--) { if (pathRow[y]) lastP = pathRow[y]; else if (y > vy && lastP) pathRow[y] = lastP; }
    // 2. 땅(한 번에): 멀수록 안개, 소실점 가까울수록 밝음. 길은 흙(바퀴 자국 둘·가장자리 풀)
    const G0 = GRASS.map(h => hex(h)), D0 = DIRT.map(h => hex(h)), GR = [], DR = [];
    for (let k = 0; k <= 16; k++) { GR.push(G0.map(c => pk(mix(c, FOG, k / 16 * .8)))); DR.push(D0.map(c => pk(mix(c, FOG, k / 16 * .7)))); }
    for (let y = vy; y < H; y++) {
      const g = (y - vy) / (H - vy), fk = Math.round((1 - sm(g * 1.5)) * 16), Gr = GR[fk], Dr = DR[fk], pr = pathRow[y];
      for (let x = 0; x < W; x++) {
        const i = y * W + x, L = clamp(1.25 - glowAt(x, y) * 1.3, 0, 1.2) * (1 - g * .35);
        const n = fbm(x * .09, y * .26, 11), tuft = fbm(x * .4, y * .85, 12), jag = (n - .5) * 3.4 * (.5 + g);
        let c;
        if (pr && Math.abs(x - pr.x) < pr.w / 2 + jag) {
          const u = (x - pr.x) / (pr.w / 2), rut = Math.abs(Math.abs(u) - .4) < .08 + g * .02 ? -1 : 0, edge = Math.abs(u) > .8 ? -.9 : 0;
          c = pickR(Dr, .7 + L * 5.6 + (n - .5) * 1.5 + rut + edge + (tuft > .74 ? -.8 : 0), x, y);
        } else c = pickR(Gr, .2 + L * 4.4 + (n - .5) * 1.4 + (tuft - .5) * 2.2, x, y);
        back[i] = c; air[i] = .5 * (1 - g * .6); depth[i] = 0;
      }
    }
    // 나무 그림자: 소실점에서 밑동을 지나 화면 아래로 뻗는 띠 (멀수록 가늘게, 끝으로 갈수록 성기게)
    const SHD = new Map(), shd = c => { let o = SHD.get(c); if (o == null) { o = pk(mix(unpk(c), [8, 14, 12], .42)); SHD.set(c, o); } return o; };
    const shadow = (x, base, w, li) => {
      const dx = x - vx, dy = Math.max(1, base - vy), sl = dx / dy, len = Math.min(H - base, dy * (2.2 + li * .4));
      for (let y = base; y < Math.min(H, base + len); y++) {
        const u = (y - base) / len, cx = x + (y - base) * sl, hw = Math.max(.5, w * .55 * (y - vy) / dy);
        for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) {
          if (xx < 0 || xx >= W) continue; const i = y * W + xx; if (depth[i]) continue;
          if (bay(xx, y) < .85 * (1 - u * u)) { back[i] = shd(back[i]); air[i] *= .4; }
        }
      }
    };
    // 땅 위 고사리·떨어진 잎: 가까울수록 크게
    const LEAFG = ['#b85a20', '#d88a30', '#e8b848', '#a8382a', '#c8a040', '#8a9a30'].map(h => hex(h));
    for (let k = 0; k < Math.round(W * H / 260); k++) {
      const x = rnd() * W, y = vy + 3 + Math.pow(rnd(), .8) * (H - vy - 3), g = (y - vy) / (H - vy), i = (y | 0) * W + (x | 0);
      if (depth[i]) continue;
      const c = pk(mix(LEAFG[(rnd() * LEAFG.length) | 0], FOG, (1 - sm(g * 1.5)) * .7)), n = g > .5 ? 2 : 1;
      for (let a = 0; a < n; a++) put(back, x + a, y, a && rnd() < .5 ? shd(c) : c);
    }
    const fern = (x, y, sz, fogK) => {
      const Fr = ramp(['#0e1a10', '#16281a', '#223c22', '#33552c', '#4d7038'], FOG, fogK), Rr = RIM.map(c => pk(mix(unpk(c), FOG, fogK * .5)));
      const n = 5 + (rnd() * 4 | 0);
      for (let f = 0; f < n; f++) {
        const a = -Math.PI / 2 + (f / (n - 1) - .5) * 2.6 + (rnd() - .5) * .3, L = sz * (.6 + rnd() * .5), bend = (rnd() < .5 ? -1 : 1) * .25;
        for (let s2 = 0; s2 < L; s2 += .5) {
          const u = s2 / L, aa = a + bend * u * 2 + (a > -Math.PI / 2 ? 1 : -1) * u * u * .9, px = x + Math.cos(aa) * s2, py = y + Math.sin(aa) * s2 * .8;
          const top = Math.sin(aa) < -.3;
          put(back, px, py, top && u > .3 && (px > vx ? -1 : 1) * Math.cos(aa) < .6 && rnd() < .5 ? Rr[1] : Fr[Math.min(4, 1 + Math.floor(u * 2.5 + rnd()))]);
          if (u > .15 && u < .9 && (s2 * 2 | 0) % 2 === 0) { const lf = (1 - u) * sz * .22 + .6; for (const sd of [-1, 1]) for (let q = .5; q < lf; q += .5) put(back, px + Math.cos(aa + sd * 1.2) * q, py + Math.sin(aa + sd * 1.2) * q * .8 + q * .3, Fr[2]); }
        }
      }
    };
    const pathClear = (x, y, m) => { const pr = pathRow[Math.min(H - 1, Math.max(0, Math.round(y)))]; return !pr || Math.abs(x - pr.x) > pr.w / 2 + m; };
    // 3. 나무 겹 (먼 것부터). 가까운 겹은 길을 비켜 서고, 줄기가 화면 위로 뚫고 올라가 머리 위 잎 덩이에 닿아요
    const layers = [
      { n: W / 7, base: [0, 2], h: [.5, .85], w: [1, 2.2], cr: [5, 11], fog: .84, rimK: .45, gap: W * .045, bush: .8 },
      { n: W / 11, base: [3, 8], h: [.7, 1], w: [1.8, 3.4], cr: [8, 15], fog: .68, rimK: .6, gap: W * .06, bush: .64 },
      { n: W / 17, base: [9, 18], h: [.9, 1.15], w: [3, 5.5], cr: [12, 20], fog: .5, rimK: .8, gap: W * .08, bush: .46 },
      { n: W / 26, base: [24, 52], h: [3, 3], w: [6, 10], cr: [20, 30], fog: .3, rimK: .9, gap: 0, bush: .28, tall: true },
      { n: W / 60, base: [70, 120], h: [3, 3], w: [11, 17], cr: [26, 36], fog: .12, rimK: 1, gap: 0, bush: .1, tall: true },
    ];
    layers.forEach((Ly, li) => {
      const xs = [], n = Math.round(Ly.n);
      for (let k = 0; k < n * 6 && xs.length < n; k++) {
        const x = rnd() * (W + 40) - 20, base = Math.round(vy + lerp(Ly.base[0], Ly.base[1], rnd()));
        if (base >= H + 20) continue;
        const pr = pathRow[Math.min(H - 1, base)], wmax = Ly.w[1];
        if (Ly.gap && Math.abs(x - vx) < Ly.gap + wmax * 2) continue;   // 숲 끝의 빛 틈
        if (pr && Math.abs(x - pr.x) < pr.w / 2 + wmax * 1.6 + 4) continue;   // 길 비키기
        if (Ly.tall && li === 4 && x > W * .3 && x < W * .86) continue;
        if (xs.some(o => Math.abs(o.x - x) < W / n * .5)) continue;
        xs.push({ x, base });
      }
      xs.sort((a, b) => a.base - b.base);
      for (const o of xs) o.w = lerp(Ly.w[0], Ly.w[1], rnd());
      if (li >= 1) for (const o of xs) shadow(o.x, o.base, o.w, li);   // 아침 해가 숲 끝에 있어서 그림자는 이쪽(화면 아래)으로 길게
      const Bu = ramp(LEAF_D, FOG, Ly.fog * .95), Rb = RIM.map(c => pk(mix(unpk(c), FOG, Ly.fog * .5)));
      for (const o of xs) {
        const hgt = Ly.tall ? o.base + 30 : (o.base - vy + 46) * lerp(Ly.h[0], Ly.h[1], rnd()) + 12, w = o.w, cr = lerp(Ly.cr[0], Ly.cr[1], rnd());
        tree(o.x, o.base, hgt, w, cr, Ly.fog, Ly.rimK, back, li + 1, Ly.tall);
        for (let yy = Math.max(0, o.base - hgt | 0); yy <= Math.min(H - 1, o.base); yy++) for (let xx = Math.floor(o.x - w); xx <= o.x + w; xx++) if (xx >= 0 && xx < W && depth[yy * W + xx] === li + 1) air[yy * W + xx] = .25;
      }
      // 덤불 줄: 그 겹의 밑동을 가려요 (길 위는 빼고)
      const nb = Math.round(W / (8 + li * 6));
      for (let k = 0; k < nb; k++) {
        const x = rnd() * W, y = vy + lerp(Ly.base[0], Ly.base[1], rnd()) + 1, pr = pathRow[Math.min(H - 1, Math.max(0, Math.round(y)))], r = (2 + li * 2.4) * (.7 + rnd() * .7);
        if (pr && Math.abs(x - pr.x) < pr.w / 2 + r * .6) continue;
        if (Ly.gap && Math.abs(x - vx) < Ly.gap * .6) continue;
        if (rnd() > Ly.bush + .25) continue;
        blob(back, x, y - r * .45, r, 300 + li * 50 + k, Bu, Rb, Ly.rimK * .8, li + 1);
      }
    });
    for (let k = 0; k < Math.round(W / 6); k++) {   // 고사리: 길 가장자리 쪽에 더 많이
      const y = vy + 18 + Math.pow(rnd(), .7) * (H - vy - 18), g = (y - vy) / (H - vy), pr = pathRow[Math.min(H - 1, Math.round(y))];
      const x = pr && rnd() < .55 ? pr.x + (rnd() < .5 ? -1 : 1) * (pr.w / 2 + 2 + rnd() * pr.w * .5) : rnd() * W;
      if (!pathClear(x, y, 2)) continue;
      fern(x, y, 3 + g * 16, (1 - sm(g * 1.4)) * .6);
    }
    // 길가 돌·흙덩이
    for (let k = 0; k < 30; k++) {
      const t = rnd() * .75, p = pathAt(t), side = rnd() < .5 ? -1 : 1, x = p.x + side * (p.w / 2 + (rnd() - .4) * 5 * (1 - t)), y = p.y + (rnd() - .5) * 2, r = (1 - t) * (1.2 + rnd() * 2.4) + .5;
      const St = ramp(['#121110', '#22201c', '#3a3630', '#5c564c', '#8a8274'], FOG, t * .6);
      for (let yy = Math.floor(y - r); yy <= y + r * .5; yy++) for (let xx = Math.floor(x - r * 1.4); xx <= x + r * 1.4; xx++) {
        const dx = (xx - x) / (r * 1.4), dy = (yy - y) / r; if (dx * dx + dy * dy > 1) continue;
        put(back, xx, yy, pickR(St, 1.2 - dy * 1.5 + dx * (vx > x ? .8 : -.8) + (1 - glowAt(xx, yy)) * 1.6, xx, yy));
      }
    }
    // 이정표: 길 왼쪽 가장자리 (두 팔은 숲 끝과 옆길을 가리킴)
    { const p = pathAt(.3), x = Math.round(p.x - p.w / 2 - 6), y = Math.round(p.y), Wd = ['#140e0a', '#24180f', '#3a2818', '#56402a', '#7a5c3c'].map(h => pk(hex(h)));
      for (let yy = y - 30; yy <= y; yy++) for (let xx = x - 1; xx <= x + 1; xx++) put(back, xx, yy, xx === x + 1 && bay(xx, yy) < .7 ? RIM[1] : pickR(Wd, 1.5 + (xx - x) * .7, xx, yy), 4);
      const board = (y0, dir, len) => {
        for (let yy = y0; yy < y0 + 5; yy++) for (let s = 0; s < len; s++) { const xx = x + dir * (s + 1) + (dir > 0 ? 0 : -1); const tipC = s > len - 4 ? Math.abs(yy - y0 - 2) <= len - 1 - s : true; if (!tipC) continue; put(back, xx, yy, yy === y0 ? RIM[1] : yy === y0 + 4 ? Wd[0] : pickR(Wd, 2.2 + (H2(xx, yy, 3) - .5) * 1.2, xx, yy), 4); }
      };
      board(y - 28, 1, 17); board(y - 21, -1, 12); }
    // 4. 앞판: 왼쪽·오른쪽 큰 줄기(뿌리·이끼), 아래 덤불, 위 잎 덩이(따로 흔들리게 조각으로)
    const bigTrunk = (x, w, lean) => {
      const B = BARK_D.map(h => pk(hex(h))), side = Math.sign(vx - x), sid = (rnd() * 1e4) | 0;
      for (let y = 0; y < H; y++) {
        const u = y / H, root = Math.pow(Math.max(0, u - .78) / .22, 2) * w * .9, ww = w + root, cx = x + lean * (H - y);
        for (let xx = Math.floor(cx - ww / 2); xx <= Math.ceil(cx + ww / 2); xx++) {
          const o = (xx - cx) / (ww / 2); if (Math.abs(o) > 1 + (vn(y * .2, 0, sid) - .5) * .12) continue;
          const bark = fbm(xx * .35, y * .05, sid) - .5, moss = fbm(xx * .2, y * .2, sid + 3), lit = o * side;
          let c = pickR(B, 1.2 + bark * 2.6 + lit * .7 + (Math.abs(o) > .9 ? -.8 : 0), xx, y);
          if (moss > .62 && lit < .3) c = pickR(LEAF_D.map(h => pk(hex(h))), 1 + (moss - .62) * 9, xx, y);
          if (lit > .8 && bay(xx, y + 1) < (lit - .78) * 4 * (.55 + (1 - y / H) * .3)) c = RIM[lit > .93 ? 2 : 1];
          put(front, xx, y, c);
        }
      }
    };
    bigTrunk(W * .07, W * .085, .03); bigTrunk(W * .955, W * .07, -.02);
    { const x = W * .205; const B = BARK_D.map(h => pk(hex(h)));   // 왼쪽 둘째 줄기(조금 가늘고 뒤)
      for (let y = Math.round(H * .08); y < H; y++) { const ww = W * .022 + Math.pow(Math.max(0, y / H - .84) / .16, 2) * W * .03, cx = x - (H - y) * .04;
        for (let xx = Math.floor(cx - ww / 2); xx <= cx + ww / 2; xx++) { const o = (xx - cx) / (ww / 2), lit = o; let c = pickR(B, 1.6 + (fbm(xx * .4, y * .06, 77) - .5) * 2.4 + lit * .6, xx, y); if (lit > .7 && bay(xx, y) < .5) c = RIM[1]; put(front, xx, y, c); } } }
    // 아래 덤불·고사리 (앞판, 어두운 실루엣에 빛 가장자리)
    const Fd = LEAF_D.map(h => pk(hex(h)));
    for (let k = 0; k < 22; k++) {
      const left = k < 13, x = left ? rnd() * W * .42 : W * .78 + rnd() * W * .24, y = H - rnd() * H * .07, r = 6 + rnd() * 12;
      if (!left && x < W * .8) continue;
      blob(front, x, y, r, 500 + k, Fd, RIM, .7, null);
    }
    // 위 잎 덩이: 조각마다 따로 그려 두고 매 프레임 조금씩 흔들어 찍음
    const canopy = [];
    const nC = Math.round(W / 34);
    for (let k = 0; k < nC; k++) {
      const u = (k + rnd() * .6) / nC, x = u * W, nearVp = Math.abs(x - vx) < W * .16;
      const cy = -6 + rnd() * H * (nearVp ? .1 : .2) + (x < W * .3 ? H * .04 : 0), r = (nearVp ? 14 : 20) + rnd() * 16;
      const sw = Math.ceil(r * 2.8), sh = Math.ceil(r * 2.4), spr = new Uint32Array(sw * sh), ox = Math.round(x - sw / 2), oy = Math.round(cy - sh / 2);
      // blob을 조각 버퍼에 (좌표를 옮겨서)
      const Lf = LEAF_D.map(h => pk(hex(h)));
      const s2 = 900 + k, ldx = vx - x, ldy = vy - cy, ln = Math.hypot(ldx, ldy) || 1, lx = ldx / ln, ly = ldy / ln;
      for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
        const X = xx + ox, Y = yy + oy, dx = (X - x) / r, dy = (Y - cy) / (r * .8), d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const edge = 1 + (vn(Math.cos(ang) * 2.6 + s2, Math.sin(ang) * 2.6, s2) - .5) * .55 + (H2(X, Y, s2) - .5) * .2 + (vn(X * .6, Y * .6, s2 + 5) - .5) * .4;
        if (d > edge) continue;
        const nx = dx / (d || 1), ny = dy / (d || 1), facing = nx * lx + ny * ly, rim = d / edge, cl = vn(X * .28, Y * .34, s2 + 9);
        let c = pickR(Lf, .5 + (1 - rim) * .4 + dy * .25 + (cl > .58 ? .9 : cl < .4 ? -.5 : 0) + facing * .4, X, Y);
        if (rim > .9 && facing > .35 && bay(X, Y + 2) < (facing - .2) * 1.6) c = RIM[facing > .75 && rim > .96 ? 2 : 1];
        spr[yy * sw + xx] = c;
      }
      canopy.push({ spr, sw, sh, ox, oy, ph: rnd() * 6.28, amp: .6 + rnd() * 1.2 });
    }
    // 풀잎 (앞): 아래 가장자리를 따라
    const grass = [];
    for (let x = 0; x < W; x += .9 + rnd() * .9) {
      const pr = pathRow[H - 1], onPath = pr && Math.abs(x - pr.x) < pr.w * .38;
      if (onPath && rnd() < .85) continue;
      grass.push({ x, y: H - 1 - rnd() * 4, h: 3 + rnd() * (onPath ? 3 : 9), c: rnd(), ph: rnd() * 6.28 });
    }
    // 모험가 자리: 길 위 앞쪽, 소실점 조금 왼쪽
    const fp = pathAt(.1);
    S = { back, front, air, depth, hz, vx, vy, canopy, grass, fig: { x: Math.round(fp.x - W * .015), y: Math.round(fp.y - H * .035) }, pathAt, leaves: [], motes: [], rays: [], N };
    // 빛살: 소실점에서 퍼지는 각도들 (세기는 천천히 바뀜)
    for (let k = 0; k < 7; k++) S.rays.push({ a: -Math.PI + .35 + (k + rnd() * .7) / 7 * (Math.PI - .7), w: .03 + rnd() * .07, s: .5 + rnd() * .6, ph: rnd() * 6.28, sp: .12 + rnd() * .25 });   // 위(나무 사이)
    for (let k = 0; k < 6; k++) S.rays.push({ a: .12 + (k + rnd() * .8) / 6 * (Math.PI - .24), w: .025 + rnd() * .05, s: .5 + rnd() * .5, ph: rnd() * 6.28, sp: .12 + rnd() * .25 });   // 아래(땅 위로 길게)
    for (let k = 0; k < 120; k++) S.leaves.push(newLeaf(true));
    for (let k = 0; k < 40; k++) S.motes.push({ x: rnd() * W, y: rnd() * H * .9, ph: rnd() * 6.28, s: .3 + rnd() * .7 });
    // 빛살용: 각 픽셀의 소실점 쪽 각도(칸 RB개)와 세기(공기·거리)
    S.abin = new Uint16Array(N); S.fall = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = Math.hypot(x - vx, (y - vy) * 1.3), a = Math.atan2(y - vy, x - vx);
      S.abin[i] = Math.floor((a + Math.PI) / (2 * Math.PI) * RB) % RB;
      S.fall[i] = d < 6 ? 0 : air[i] * Math.min(1, d / 26) * Math.max(0, 1 - d / (H * 1.3));
    }
  }

  // ── 나뭇잎 ──
  const LEAF_C = [['#5a8a2c', '#88b040', '#30501c'], ['#9ab43c', '#c8d860', '#5a6a1c'], ['#e0a830', '#f8d060', '#8a5a14'], ['#d8782a', '#f0a048', '#7a3a10'], ['#b04a26', '#d87040', '#5a2010'], ['#c8b048', '#ecdc80', '#6a5a1c']]
    .map(a => a.map(h => pk(hex(h))));
  function newLeaf(init) {
    const z = Math.random(), lay = z < .55 ? 0 : z < .94 ? 1 : 2;   // 0 멀리(작게·흐리게) 1 가운데 2 코앞(크게)
    const fromTop = Math.random() < .45;
    return { x: init ? Math.random() * W : fromTop ? Math.random() * W * .9 : -6 - Math.random() * 30, y: init ? Math.random() * H : fromTop ? -4 - Math.random() * 20 : Math.random() * H * .7,
      lay, len: lay === 0 ? 1 + Math.random() * .8 : lay === 1 ? 1.8 + Math.random() * 1.4 : 3 + Math.random() * 2, c: LEAF_C[(Math.random() * LEAF_C.length) | 0],
      a: Math.random() * 6.28, spin: (Math.random() - .5) * 6, flip: Math.random() * 6.28, fs: 2 + Math.random() * 5, ph: Math.random() * 6.28, sp: .7 + Math.random() * .6 };
  }
  let wind = .5, gust = 0;
  function windAt(t) {
    const g = Math.pow(Math.max(0, Math.sin(t * .19 + 1.3)), 6) + .7 * Math.pow(Math.max(0, Math.sin(t * .113 + 4)), 8);
    return { w: .45 + .2 * Math.sin(t * .7) + .15 * Math.sin(t * 1.9 + 1) + g * 1.3, g };
  }

  // ── 한 프레임 ──
  function frame(t, dt) {
    const buf = new Uint32Array(img.data.buffer), B = S.back, F = S.front, N = S.N;
    buf.set(B);
    const wv = windAt(t); wind = wv.w; gust = wv.g;
    // 빛살: 소실점에서 퍼지는 줄, 공기가 있는 곳만 디더로 밝힘 (각도 칸마다 세기를 먼저 셈)
    const rb = RBUF; rb.fill(0);
    for (const r of S.rays) {
      const a = r.a + Math.sin(t * r.sp + r.ph) * .035, s2 = r.s * (.5 + .5 * Math.sin(t * r.sp * 1.7 + r.ph * 2)), w = r.w * (.85 + .15 * Math.sin(t * .5 + r.ph));
      const b0 = Math.floor((a - w + Math.PI) / (2 * Math.PI) * RB), b1 = Math.ceil((a + w + Math.PI) / (2 * Math.PI) * RB);
      for (let b = b0; b <= b1; b++) { const ab = (b + .5) / RB * 2 * Math.PI - Math.PI, u = 1 - Math.abs(ab - a) / w; if (u > 0) rb[(b + RB) % RB] += u * u * s2; }
    }
    for (let i = 0; i < N; i++) {
      const f = S.fall[i]; if (f <= 0) continue;
      const v = rb[S.abin[i]] * f * 1.55; if (v <= .02) continue;
      const x = i % W, y = (i / W) | 0, b = bay(x + 4, y + 1);
      if (v > b) buf[i] = v > .45 + b * .55 ? lift2(buf[i]) : lift(buf[i]);
    }
    // 먼지 (빛 속에서만 반짝)
    for (const m of S.motes) {
      m.x += (wind * 6 + Math.sin(t * .8 + m.ph) * 2) * dt * m.s; m.y += Math.sin(t * .6 + m.ph * 3) * 3 * dt;
      if (m.x > W + 2) { m.x = -2; m.y = Math.random() * H * .9; }
      const x = m.x | 0, y = m.y | 0; if (x < 0 || y < 0 || x >= W || y >= H) continue;
      if (Math.sin(t * 2.4 + m.ph * 5) > .2) buf[y * W + x] = pk([255, 240, 190]);
    }
    // 멀리 나는 잎 (앞판 뒤)
    drawLeaves(buf, t, dt, 0);
    drawFigure(buf, t);
    drawLeaves(buf, t, dt, 1, true);
    // 앞판
    for (let i = 0; i < N; i++) { const c = F[i]; if (c) buf[i] = c; }
    // 위 잎 덩이 (흔들림)
    for (const c of S.canopy) {
      const sx = Math.round(Math.sin(t * (1.1 + c.amp * .3) + c.ph) * c.amp * (.5 + wind * .9)), sy = Math.round(Math.sin(t * .9 + c.ph * 1.7) * .6 * wind);
      for (let yy = 0; yy < c.sh; yy++) { const Y = yy + c.oy + sy; if (Y < 0 || Y >= H) continue; const row = Y * W, sr = yy * c.sw;
        for (let xx = 0; xx < c.sw; xx++) { const v = c.spr[sr + xx]; if (!v) continue; const X = xx + c.ox + sx; if (X >= 0 && X < W) buf[row + X] = v; } }
    }
    // 풀잎
    const GR = GRASS.map(h => pk(hex(h)));
    for (const g of S.grass) {
      const bend = (wind * .9 + Math.sin(t * 2.2 + g.ph + g.x * .05) * .35) * g.h * .45;
      for (let s = 0; s <= g.h; s++) {
        const u = s / g.h, x = Math.round(g.x + bend * u * u), y = Math.round(g.y - s); if (x < 0 || x >= W || y < 0 || y >= H) continue;
        buf[y * W + x] = u > .8 && g.c > .5 ? RIM[1] : GR[Math.min(GR.length - 1, Math.floor(u * 3 + g.c * 2))];
      }
    }
    drawLeaves(buf, t, dt, 2);
    ctx.putImageData(img, 0, 0);
  }
  const RB = 1440, RBUF = new Float32Array(RB);
  const LIFT = new Map(), LIFT2 = new Map();
  function lift2(c) { let o = LIFT2.get(c); if (o == null) { o = pk(mix(unpk(c), [255, 238, 186], .55)); if (LIFT2.size < 4096) LIFT2.set(c, o); } return o; }
  function lift(c) { let o = LIFT.get(c); if (o == null) { const a = unpk(c); o = pk(mix(a, [255, 228, 160], .28)); if (LIFT.size < 4096) LIFT.set(c, o); } return o; }
  function drawLeaves(buf, t, dt, lay, adv) {
    for (let n = 0; n < S.leaves.length; n++) {
      const L = S.leaves[n]; if (L.lay !== lay) continue;
      const sc = lay === 0 ? .55 : lay === 1 ? 1 : 1.9;
      L.x += ((14 + wind * 34) * L.sp + Math.sin(t * 1.3 + L.ph) * 6) * sc * dt;
      L.y += (7 + Math.sin(t * L.fs * .4 + L.ph) * 9 - gust * 4) * sc * dt * L.sp;
      L.a += L.spin * dt * (.4 + wind); L.flip += L.fs * dt * (.5 + wind * .8);
      if (L.x > W + 8 || L.y > H + 8) { Object.assign(L, newLeaf(false), { lay }); continue; }
      const f = Math.cos(L.flip), ca = Math.cos(L.a), sa = Math.sin(L.a), len = L.len, wid = Math.max(.35, Math.abs(f) * len * .55);
      const col = f > .2 ? L.c[1] : f < -.2 ? L.c[0] : L.c[2], dark = L.c[2];
      const px = lay === 2 ? 2 : 1;
      for (let i = -len; i <= len; i += .7) for (let j = -wid; j <= wid; j += .7) {
        const u = i / len, lim = wid * Math.sqrt(Math.max(0, 1 - u * u)); if (Math.abs(j) > lim + .2) continue;
        const X = Math.round(L.x + (ca * i - sa * j) * px), Y = Math.round(L.y + (sa * i + ca * j) * px);
        const c = Math.abs(f) < .25 ? dark : j > 0 ? col : L.c[0];
        for (let yy = 0; yy < px; yy++) for (let xx = 0; xx < px; xx++) { const x = X + xx, y = Y + yy; if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = lay === 0 ? lift(c) : c; }
      }
      void adv;
    }
  }
  // 모험가 뒷모습: 두건 · 망토(자락이 바람에) · 등짐과 말아 둔 담요 · 어깨 위 칼자루 · 오른손에 늘어뜨린 등불. 숲 끝 빛을 마주 봐서 테두리만 밝아요
  const FIG = { out: pk(hex('#0a0706')), cl: ['#170c0a', '#24120e', '#341a13', '#47241a', '#5e3022'].map(h => pk(hex(h))), pack: ['#140e09', '#22180f', '#342616', '#4a3620'].map(h => pk(hex(h))),
    roll: ['#1e2018', '#2e3226', '#444a36', '#5c6448'].map(h => pk(hex(h))), boot: pk(hex('#100a08')), leg: pk(hex('#1c1612')), steel: pk(hex('#9aa0aa')), steelD: pk(hex('#4a4e56')), hilt: pk(hex('#3a2414')), gold: pk(hex('#c89a48')) };
  const FM = new Map();
  function drawFigure(buf, t) {
    const { x: fx, y: fy } = S.fig, sc = H / 228, M = FM; M.clear();
    const set = (x, y, c, part) => { const X = Math.round(fx + x * sc), Y = Math.round(fy + y * sc); if (X < 0 || Y < 0 || X >= W || Y >= H) return; M.set(Y * W + X, [c, part, X, Y]); };
    const fillE = (cx, cy, rx, ry, cf, part) => { for (let y = -ry; y <= ry; y += .45) for (let x = -rx; x <= rx; x += .45) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) set(cx + x, cy + y, cf(x / rx, y / ry), part); };
    const w = wind, fl = (Math.sin(t * 6.1) * .5 + Math.sin(t * 9.7 + 1) * .3) * (.35 + w * .65);
    // 다리 (망토 밑으로 정강이·장화만), 왼발에 무게
    for (let y = -14; y <= 0; y += .45) for (const [x0, x1] of [[-3.9, -1.1], [1.2, 3.8]]) for (let x = x0; x <= x1; x += .45) set(x + (y > -2 && x0 > 0 ? .4 : 0), y, y > -4.5 ? FIG.boot : FIG.leg, 'leg');
    // 망토: 어깨(-36)에서 자락(-8)까지 넓어지고, 아래로 갈수록 바람 쪽(오른쪽)으로 날림. 자락 끝은 너덜너덜
    for (let y = -37; y <= -6; y += .45) {
      const u = clamp((y + 37) / 30, 0, 1), sh = y < -34 ? (y + 37) / 3 : 1, half = (5.4 + u * 4.6) * (.75 + sh * .25), sway = u * u * (2 + w * 4.5 + fl * 2.2);
      for (let x = -half; x <= half; x += .45) {
        const xs = x + sway * (x + half) / (half * 2) + Math.sin(y * .5 + t * 5) * u * u * .6;
        const hem = -8.5 + Math.sin(x * 1.4 + t * 6.5 + y) * 1.3 * u + (x > 0 ? fl * 1.2 : 0);
        if (y > hem) continue;
        const fold = Math.sin(x * 1.25 + u * 2 + Math.sin(t * 3) * u) > .55 ? -.9 : 0, lit = (x + half) / (half * 2);
        set(xs, y, FIG.cl[clamp(Math.round(1 + lit * 2.2 + fold - u * .4), 0, 4)], 'cloak');
      }
    }
    // 등짐: 가죽 가방(덮개·버클) + 그 위에 가로로 말아 묶은 담요
    for (let y = -33; y <= -18; y += .45) for (let x = -5.2; x <= 5.2; x += .45) {
      const r = y > -21 ? 5.2 - (y + 21) * 1.1 : 5.2; if (Math.abs(x) > r) continue;
      set(x, y, y < -29 ? FIG.pack[2] : Math.abs(x) < .8 && y > -27 && y < -24 ? FIG.gold : FIG.pack[x > 2.5 ? 3 : x < -3 ? 0 : 1], 'pack');
    }
    fillE(0, -35.6, 8, 2.8, (u, v) => FIG.roll[clamp(Math.round(2 - v * 1.4 + (Math.abs(u) > .85 ? -1 : 0)), 0, 3)], 'roll');
    for (const x of [-4.4, 4.4]) for (let y = -38.4; y <= -32.8; y += .45) set(x, y, FIG.pack[0], 'strap');
    // 두건: 둥근 머리 + 어깨로 흘러내리는 자락 + 뒤로 처진 끝
    fillE(0, -42.4, 4.3, 4.6, (u, v) => FIG.cl[v < -.4 ? 3 : 2], 'hood');
    for (let y = -40; y <= -36.5; y += .45) { const hw = 4.4 + (y + 40) * .75; for (let x = -hw; x <= hw; x += .45) set(x, y, FIG.cl[2], 'hood'); }
    for (let k = 0; k < 6; k++) set(-1.6 - k * .35 + Math.sin(t * 4) * .2 * k / 6, -46.6 + k * .5, FIG.cl[2], 'hood');
    // 칼: 오른 어깨 위로 자루·코등이·칼집 끝
    for (let k = 0; k < 10; k++) { const X = 4.2 + k * .42, Y = -36.2 - k * 1.02; set(X, Y, k < 2 ? FIG.steelD : k < 8 ? FIG.hilt : FIG.gold, 'sword'); set(X + .45, Y, k < 2 ? FIG.steelD : FIG.hilt, 'sword'); }
    for (let k = -3; k <= 3; k++) set(5 + k * .7, -38.6 + k * .32, k === 0 ? FIG.gold : FIG.steel, 'sword');
    // 오른팔(망토 밖으로)과 늘어뜨린 등불
    for (let y = -34; y <= -20; y += .45) for (let x = 0; x <= 2.2; x += .45) set(7.6 + x + (y + 34) * .08, y, FIG.cl[x > 1.2 ? 3 : 2], 'arm');
    const lx = 10.9 + Math.sin(t * 1.7) * .25, ly = -13 + Math.sin(t * 2.3) * .2;
    for (let y = -19.6; y <= ly - 3.6; y += .45) set(lx - .2, y, FIG.out, 'lamp');
    for (let y = ly - 3.6; y <= ly + 3; y += .45) for (let x = lx - 2.2; x <= lx + 2.2; x += .45) {
      const top = y < ly - 2.2, glass = Math.abs(x - lx) < 1.3 && y > ly - 2.2 && y < ly + 2.2;
      if (top && Math.abs(x - lx) > (y - (ly - 3.6)) * 1.6 + .5) continue;
      set(x, y, glass ? pk([255, 214 + Math.sin(t * 13) * 24, 120 + Math.sin(t * 9) * 20]) : FIG.out, 'lamp');
    }
    // 등불 빛: 땅·망토에 따뜻한 디더 웅덩이 (사람보다 먼저, 뒤 배경에)
    const LX = Math.round(fx + lx * sc), LY = Math.round(fy + ly * sc), R = 30 * sc * (1 + Math.sin(t * 9) * .03 + Math.sin(t * 15.3) * .02);
    for (let y = Math.max(0, LY - R | 0); y < Math.min(H, LY + R); y++) for (let x = Math.max(0, LX - R * 1.5 | 0); x < Math.min(W, LX + R * 1.5); x++) {
      const d = Math.hypot((x - LX) / 1.5, (y - LY) * (y > LY ? 1.7 : 1.05)) / R; if (d >= 1) continue;
      const v = (1 - d) * (1 - d); if (v > bay(x + 2, y + 5) * .85) buf[y * W + x] = warm(buf[y * W + x], v);
    }
    // 찍기: 빛(위·숲 끝 쪽)을 받는 가장자리는 금빛 테, 나머지 가장자리는 어두운 외곽선, 등불 쪽은 따뜻하게
    for (const [i, [c, part, x, y]] of M) {
      const up = !M.has(i - W), rt = !M.has(i + 1), lf = !M.has(i - 1), dn = !M.has(i + W), toV = S.vx > x ? rt : lf;
      let o = c;
      if (part !== 'lamp') {
        if (up || toV) o = up && toV ? RIM[3] : (up ? bay(x, y) < .75 : bay(x, y) < .6) ? RIM[2] : RIM[1];
        else if (dn || lf || rt) o = FIG.out;
        else if (Math.hypot(x - LX, y - LY) < 7 * sc && part !== 'pack') o = warm(c, .5);
      }
      buf[i] = o;
    }
  }
  const WARM = new Map();
  function warm(c, v) { const k = (c * 8 + Math.round(v * 6)) >>> 0; let o = WARM.get(k); if (o == null) { o = pk(mix(unpk(c), [255, 196, 110], .12 + v * .42)); if (WARM.size < 8192) WARM.set(k, o); } return o; }

  // ── 돌리기 ──
  const want = () => op.classList.contains('open') && !op.classList.contains('osel') && document.visibilityState !== 'hidden';
  function loop(now) {
    raf = 0; if (!want()) return;
    const n = now || performance.now();
    if (n - last >= 31) { const dt = Math.min(.1, (n - last) / 1000); last = n; try { frame((n - t0) / 1000, dt); } catch (e) { console.error(e); return; } }
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'otbg'; cv.setAttribute('aria-hidden', 'true'); op.insertBefore(cv, op.firstChild); ctx = cv.getContext('2d'); }
    build(); if (!t0) t0 = performance.now(); last = performance.now() - 40;
    if (!raf) raf = requestAnimationFrame(loop);
  }
  addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (cv && want()) { build(); } }, 180); });
  document.addEventListener('visibilitychange', () => { if (want() && !raf) start(); });
  // #opening이 열리거나 고르기 장면에서 돌아오면 다시 돌아요
  new MutationObserver(() => { if (want() && !raf) start(); }).observe(op, { attributes: true, attributeFilter: ['class'] });
  // ── 화면 배치 (12/11): 숲 그림이 화면을 덮고, 제목·메뉴는 왼쪽 어두운 쪽에 ──
  const st = document.createElement('style'); st.id = 'tscss';
  st.textContent = `
html body #opening { background: #070906; align-items: stretch; justify-content: flex-start; overflow: hidden; }
#opening .otbg { position: absolute; left: 0; top: 0; z-index: 0; image-rendering: pixelated; pointer-events: none; }
#opening::before { content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none; background: linear-gradient(90deg, rgba(4,6,4,.86), rgba(4,6,4,.62) 26%, rgba(4,6,4,.2) 42%, rgba(4,6,4,0) 54%), linear-gradient(rgba(0,0,0,.35), transparent 18%, transparent 80%, rgba(0,0,0,.45)); }
#opening .embers { display: none; }
#opening .obox { position: absolute; z-index: 1; left: clamp(20px, 5.5vw, 110px); top: 50%; translate: 0 -54%; text-align: left; padding: 0; }
#opening .obox::before { display: none; }
#opening .ocwrap { display: none; }
#opening .otitle { justify-content: flex-start; margin: 0 0 0 calc(var(--px, 4px) * -11); }
#opening .orule { margin: calc(var(--px, 4px) * -6) 0 4px; width: min(100%, calc(var(--tw, 600px) - var(--px, 4px) * 22)); justify-content: flex-start; }
#opening .orule b:first-child { flex: none; width: 18px; }
#opening .osub { margin: 6px 0 clamp(18px, 6vh, 64px); letter-spacing: 2px; }
#opening #oslots { display: flex; flex-direction: column; align-items: flex-start; }
#opening .ohint { justify-content: flex-start; margin-top: clamp(16px, 5vh, 54px); }
#opening .ohint i:first-child { display: none; }
#opening .ofoot { justify-content: flex-start; }
/* 첫 메뉴: 나무 판자 대신 글자 줄 (올리면 ◆ 표시와 금빛) */
#opening .obtn.omode { width: auto; min-width: 0; margin: 4px 0; padding: 8px 18px 8px 26px; text-align: left; background: none !important; box-shadow: none !important; border: 0 !important; border-image: none !important; filter: none;
  font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: 700; letter-spacing: 2px; color: #f4e6c4; text-shadow: 2px 0 #060402, -2px 0 #060402, 0 2px #060402, 0 -2px #060402, 2px 2px #060402; -webkit-font-smoothing: none; transition: color .15s, transform .15s; }
#opening .obtn.omode small { font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: 400; letter-spacing: 1px; color: #c8b088; margin-top: 4px; text-shadow: 1px 0 #060402, -1px 0 #060402, 0 1px #060402, 0 -1px #060402; }
#opening .obtn.omode::before { content: ''; position: absolute; left: 4px; top: 19px; width: 10px; height: 10px; border-radius: 0; background: #ffc860; box-shadow: 0 0 0 2px #3a1e06, 0 0 10px 2px rgba(255,180,70,.6); transform: rotate(45deg) scale(0); transition: transform .15s steps(3); }
#opening .obtn.omode::after { content: ''; position: absolute; left: 26px; right: 18px; bottom: 2px; height: 2px; top: auto; width: auto; border-radius: 0; background: linear-gradient(90deg, #ffb04a, transparent); box-shadow: none; transform: scaleX(0); transform-origin: left; transition: transform .2s steps(4); }
#opening .obtn.omode:hover, #opening .obtn.omode:focus-visible { color: #ffe7a8; transform: translateX(6px); outline: none; }
#opening .obtn.omode:hover::before, #opening .obtn.omode:focus-visible::before { transform: rotate(45deg) scale(1); }
#opening .obtn.omode:hover::after, #opening .obtn.omode:focus-visible::after { transform: scaleX(1); }
#opening .obtn.omode:active { transform: translateX(6px) translateY(2px); }
#opening .oslotrow { margin: 0; }
@media (max-width: 760px), (max-height: 560px) { #opening .obox { left: 18px; } #opening .osub { margin-bottom: 12px; } }
/* 빈 슬롯 셋(숲 화면): 판자 대신 글자 줄 */
#opening .obtn.slot { width: auto; min-width: 0; margin: 2px 0; padding: 8px 18px 8px 26px; text-align: left; background: none !important; box-shadow: none !important; border: 0 !important; border-image: none !important; filter: none; opacity: 1; }
#opening .obtn.slot::before { content: ''; position: absolute; left: 4px; top: 19px; width: 10px; height: 10px; border-radius: 0; background: #ffc860; box-shadow: 0 0 0 2px #3a1e06, 0 0 10px 2px rgba(255,180,70,.6); transform: rotate(45deg) scale(0); transition: transform .15s steps(3); }
#opening .obtn.slot::after { content: none; }
#opening .obtn.slot:hover { filter: none; color: #ffe7a8; transform: translateX(6px); box-shadow: none !important; } #opening .obtn.slot:hover::before { transform: rotate(45deg) scale(1); }
#opening .oslotrow { width: auto; margin: 0; display: flex; align-items: center; gap: 8px; } #opening .oslotrow .odel { position: static; transform: none; margin: 0; }
/* ── 캐릭터 고르기 (.osel): 장면은 게임 화면(camp.js), 여기는 카드·버튼 ── */
#opening.osel { background: transparent; }
#opening.osel .otbg, #opening.osel .obox { display: none; }
#opening.osel::before { background: linear-gradient(270deg, rgba(6,4,2,.82), rgba(6,4,2,.5) 22%, rgba(6,4,2,0) 38%), linear-gradient(rgba(0,0,0,.45), transparent 16%, transparent 78%, rgba(0,0,0,.55)); }
#osel { display: none; }
#opening.osel #osel { display: block; position: absolute; inset: 0; z-index: 2; pointer-events: none; }
#osel > * { pointer-events: auto; }
#osel .oshead { position: absolute; left: clamp(18px, 4vw, 64px); top: clamp(14px, 4vh, 44px); pointer-events: none; }
#osel .oshead h2 { margin: 0; font: 700 24px Galmuri11, sans-serif; letter-spacing: 4px; color: #ffe2a0; text-shadow: 2px 0 #0c0602, -2px 0 #0c0602, 0 2px #0c0602, 0 -2px #0c0602, 0 0 14px rgba(255,170,70,.45); }
#osel .oshead p { margin: 8px 0 0; font: 12px Galmuri11, sans-serif; letter-spacing: 2px; color: #e6cf9e; text-shadow: 0 1px 2px #000, 0 0 6px #000; }
#osel .oscards { position: absolute; right: clamp(16px, 3.5vw, 60px); top: 50%; translate: 0 -50%; width: clamp(260px, 22vw, 340px); display: flex; flex-direction: column; gap: 12px; }
#osel .oscard { position: relative; }
#osel .oscmain { display: block; width: 100%; padding: 12px 16px 12px 18px; text-align: left; cursor: pointer; color: #f4e6c4; background: linear-gradient(90deg, rgba(34,22,10,.92), rgba(20,12,6,.86)); border: 2px solid #4a3218; box-shadow: inset 0 0 0 1px rgba(0,0,0,.7), 0 6px 14px rgba(0,0,0,.55); transition: border-color .15s, transform .15s; }
#osel .oscmain .sn { display: block; font: 700 24px Galmuri11, sans-serif; letter-spacing: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 2px 2px 0 #000; }
#osel .oscmain small { display: block; margin-top: 4px; font: 12px Galmuri11, sans-serif; color: #d8bc88; }
#osel .oscmain small.pl { color: #a8b890; }
#osel .oscmain i { position: absolute; right: 10px; top: 8px; font: normal 10px Galmuri9, sans-serif; color: #8a7450; }
#osel .oscard.empty .oscmain { background: rgba(14,10,6,.62); border-style: dashed; border-color: #5a4a30; }
#osel .oscard.empty .oscmain .sn { font: 15px Galmuri14, Galmuri11, sans-serif; color: #d8c49a; letter-spacing: 1px; }
#osel .oscmain:hover, #osel .oscard.hov .oscmain { border-color: #a8783a; transform: translateX(-4px); }
#osel .oscard.on .oscmain { border-color: #ffc860; background: linear-gradient(90deg, rgba(74,46,14,.95), rgba(34,20,8,.9)); box-shadow: inset 0 0 0 1px rgba(255,220,150,.35), 0 0 0 2px rgba(255,180,70,.25), 0 0 22px rgba(255,170,60,.35), 0 6px 14px rgba(0,0,0,.55); transform: translateX(-10px); }
#osel .oscard.on .oscmain::before { content: ''; position: absolute; left: -16px; top: 50%; width: 10px; height: 10px; background: #ffc860; transform: translateY(-50%) rotate(45deg); box-shadow: 0 0 0 2px #3a1e06, 0 0 10px 2px rgba(255,180,70,.7); }
#osel .osctools { display: none; position: absolute; right: 12px; bottom: 10px; gap: 6px; }
#osel .oscard.on .osctools { display: flex; }
#osel .osctools .odel, #osel .osctools .ocopy { position: static; transform: none; margin: 0; width: auto; padding: 4px 8px; box-shadow: none; }
#osel .osgo { position: absolute; left: 36%; bottom: clamp(16px, 6vh, 64px); translate: -50% 0; text-align: center; }
#osel .osname b { display: block; font: 700 36px Galmuri11, sans-serif; letter-spacing: 2px; color: #ffe2a0; text-shadow: 3px 0 #0c0602, -3px 0 #0c0602, 0 3px #0c0602, 0 -3px #0c0602, 0 0 18px rgba(255,170,70,.45); white-space: nowrap; }
#osel .osname small { display: block; margin: 6px 0 12px; font: 12px Galmuri11, sans-serif; letter-spacing: 1px; color: #e6cf9e; text-shadow: 0 1px 2px #000, 0 0 6px #000; }
#osel .osgobtn { display: inline-block; width: 280px; margin: 0; padding: 12px 20px; font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: 700; letter-spacing: 3px; color: #fff3da; }
#osel .osfoot { position: absolute; left: clamp(16px, 3vw, 48px); bottom: clamp(12px, 3vh, 28px); display: flex; align-items: center; flex-wrap: wrap; gap: 10px; max-width: 30vw; }
#osel .osfoot .ofoot { margin: 0; gap: 8px; }
#osel .oshint { margin: 0; }
#opening .oslabels { position: absolute; inset: 0; z-index: 1; pointer-events: none; display: none; }
#opening.osel .oslabels { display: block; }
#opening .oslab { position: absolute; left: 0; top: 0; text-align: center; white-space: nowrap; pointer-events: none; opacity: .82; transition: opacity .2s; }
#opening .oslab b { display: block; padding: 2px 8px 3px; font: 12px Galmuri11, sans-serif; color: #f6e2b0; background: rgba(12,7,3,.66); border: 1px solid rgba(232,192,112,.34); text-shadow: 0 1px 0 #000; }
#opening .oslab small { display: block; margin-top: 2px; font: 10px Galmuri9, sans-serif; color: #c8a868; text-shadow: 0 1px 0 #000, 0 0 4px #000; }
#opening .oslab.on { opacity: 1; z-index: 1; } #opening .oslab.on b { color: #fff6d8; border-color: #ffd680; background: rgba(48,28,8,.88); box-shadow: 0 0 0 2px rgba(255,190,90,.25), 0 0 12px rgba(255,180,80,.45); }
@media (max-width: 760px), (max-height: 560px) {
  #osel .oscards { width: 220px; gap: 6px; right: 10px; } #osel .oscmain { padding: 6px 10px; } #osel .oscmain .sn { font: 15px Galmuri14, Galmuri11, sans-serif; } #osel .oscmain small.pl { display: none; }
  #osel .osgo { left: 33%; bottom: 10px; } #osel .osname b { font: 700 24px Galmuri11, sans-serif; } #osel .osname small { margin: 2px 0 6px; } #osel .osgobtn { width: 200px; padding: 6px 12px; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
  #osel .oshead { top: 8px; left: 12px; } #osel .oshead p { display: none; } #osel .osfoot { max-width: 24vw; bottom: 8px; left: 8px; } #osel .oshint, #osel .osfoot .onote { display: none; }
}
`;
  document.head.appendChild(st);
  window.TitleScene = { start, debug: () => ({ W, H, K, built }), bench: n => { const a = performance.now(); for (let k = 0; k < n; k++) frame(k / 30, 1 / 30); return +((performance.now() - a) / n).toFixed(2); } };
  if (want()) start();
})();
