/* ---------- 등불 나루 (12/3 넓힘): 구역마다 상점 성격에 맞는 집·소품·바닥·분위기 ----------
   배치(무엇이 어디에)는 map.js generateTown의 houses·quarters·buildings·yard·walks·gate, 그림은 여기.
   game.js 앞에서 읽어요(index·train·gallery). game.js 전역(G·MAP·glowSpots·fires·OBSTACLES·growGlowBulbs·buildBoat…)은 부를 때만 써요.
   game.js가 부르는 것: townObstacles(placeObstacles) · buildTown(bake) · townGround(groundColor) · drawNpcs(draw, 안에서 drawTownLife) ·
   nearNpc · buildWell·buildHouse(도감) · HOUSE(지도 점 색) · NPC_LOOK
   벽·지붕은 pane(): 평면 한 장을 픽셀마다 깊이를 보며 칠하는 붓. 무늬 함수 fn(a, z, base, ix, iy)는 그 면 위 자리(칸 단위)와
   면이 받는 빛(base: 1 그늘 ~ 3.5 윗면)을 받아 색을 돌려줘요(0이면 안 칠함). 집은 앞면(+y 또는 +x)과 옆면만 보이니 그 둘과 지붕만 칠해요. */

const TW = {
  plaster: [226, 214, 186], plaster2: [216, 200, 176], timber: [92, 62, 42], frame: [70, 48, 34],
  stone: [150, 144, 136], stone2: [132, 128, 124], stoneW: [170, 160, 146], mortar: [96, 90, 88],
  plank: [150, 108, 68], barn: [146, 96, 62], plankB: [112, 128, 140], log: [138, 98, 62],
  thatch: [204, 168, 98], shingle: [150, 82, 60], mossy: [104, 116, 82], slate: [82, 92, 114], tile: [182, 80, 56], blue: [72, 96, 136],
  door: [118, 78, 46], glass: [255, 214, 132], glass2: [232, 168, 92], iron: [58, 56, 64], gold: [226, 186, 90],
  crate: [170, 126, 78], straw: [214, 186, 112], sack: [192, 170, 124], rope: [150, 118, 76], cloth: [236, 228, 210],
  red: [196, 64, 56], green: [84, 140, 78], purple: [118, 72, 168], violet: [158, 112, 206], navy: [58, 72, 120],
  water: [70, 120, 150], coal: [46, 42, 46], ember: [255, 140, 60], leaf: [70, 130, 66],
};
// 지도 점·간판 색 (game.js 미니맵도 씀)
const HOUSE = {
  shop:  { wall: TW.plaster, roof: TW.tile, sign: [236, 200, 120] },
  smith: { wall: TW.stone, roof: TW.slate, sign: [255, 150, 70] },
  luck:  { wall: TW.violet, roof: TW.purple, sign: [200, 160, 255] },
  stash: { wall: TW.barn, roof: TW.mossy, sign: [190, 220, 150] },
  quest: { wall: [150, 120, 84], roof: [140, 60, 50], sign: [255, 210, 120] },
  trainer: { wall: [176, 150, 120], roof: TW.blue, sign: [150, 200, 255] },
};
const twNorm = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
function twTone(R, v, ix, iy) { const k = Math.floor(v + (BAYER[(iy & 3) * 4 + (ix & 3)] - .5) * .55); return R[k < 0 ? 0 : k > 4 ? 4 : k]; }

/* ---------- 붓: 평면 한 장 ---------- */
// P + s·U + t·V (s, t ∈ [0, 1]). N: 바깥 법선. two: 뒤에서 봐도 칠함(천·깃발). fn(a, z, base, ix, iy): a = s·|U|, z = t·|V| (칸)
// dz: 깊이를 그만큼 밀어요(-면 뒤로: 천막 입구 안쪽처럼 나중에 그린 것이 덮게)
function pane(P, U, V, N, fn, two, dz = 0) {
  let nx = N[0], ny = N[1], nz = N[2], vv = (nx + ny) / R2, ssz = vv * COS + nz * SIN;
  if (ssz <= .01) { if (!two) return; nx = -nx; ny = -ny; nz = -nz; vv = -vv; ssz = -ssz; if (ssz <= .01) return; }
  const ssx = (nx - ny) / R2, ssy = vv * SIN - nz * COS, l = clamp(-.55 * ssx - .6 * ssy + .58 * ssz + .15, 0, 1), base = 1 + l * 2.5;
  const lu = Math.hypot(U[0], U[1], U[2]), lv = Math.hypot(V[0], V[1], V[2]);
  const nu = Math.max(1, Math.ceil(lu * S * 2)), nv = Math.max(1, Math.ceil(lv * S * 2));
  for (let i = 0; i <= nu; i++) {
    const s = i / nu, ax = P[0] + U[0] * s, ay = P[1] + U[1] * s, az = P[2] + U[2] * s;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, x = ax + V[0] * t, y = ay + V[1] * t, z = az + V[2] * t, v = (x + y) / R2;
      const sx = OX + (x - y) / R2 * S, sy = OY + (v * SIN - z * COS) * S;
      if (sx < clipX0 || sy < clipY0 || sx >= clipX1 + 1 || sy >= clipY1 + 1) continue;
      const ix = sx | 0, iy = sy | 0, k = iy * W + ix, d = v * COS + z * SIN + .004 + dz;
      if (d <= zb[k]) continue;
      const c = fn(s * lu, t * lv, base, ix, iy);
      if (!c) continue;
      zb[k] = d; pix[k] = c; if (window.BAKING) ground[k] = 0;   // 벽·지붕엔 나뭇잎 그림자(땅 그림자)가 안 얹혀요
    }
  }
}
// 상자: 보이는 세 면(위·+y·+x)만. f(face, a, z, base, ix, iy) — face 0 위 · 1 앞(+y) · 2 옆(+x)
function cube(x0, y0, z0, x1, y1, z1, f) {
  pane([x0, y0, z1], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, 1], (a, b, base, ix, iy) => f(0, a, b, base, ix, iy));
  pane([x0, y1, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], [0, 1, 0], (a, z, base, ix, iy) => f(1, a, z, base, ix, iy));
  pane([x1, y1, z0], [0, y0 - y1, 0], [0, 0, z1 - z0], [1, 0, 0], (a, z, base, ix, iy) => f(2, a, z, base, ix, iy));
}
const flat = (c, k = 0, j = .3) => { const R = rampOf(c); return (f, a, z, base, ix, iy) => twTone(R, base + k + (hash(ix, iy) - .5) * j, ix, iy); };
// 집의 틀: 앞이 +y면 그대로, +x면 a·b를 맞바꿔요(거울). 그래서 늘 a = +ha 쪽 옆면과 b = +hb 쪽 앞면이 카메라에 보여요
function frameOf(o) {
  const fx = o.front === '+x';
  return { L: (a, b, z) => fx ? [o.x + b, o.y + a, z] : [o.x + a, o.y + b, z], D: (a, b, z) => fx ? [b, a, z] : [a, b, z] };
}

/* ---------- 벽 무늬 ---------- */
function wPlaster(L, h, o = {}) {
  const P = rampOf(o.c || TW.plaster), T = rampOf(o.t || TW.timber), st = o.story || 0, nb = Math.max(1, Math.round(L / (o.bay || 1.35))), w = L / nb;
  return (a, z, base, ix, iy) => {
    const u = a / w, bi = Math.floor(u), fu = u - bi, z0 = st && z > st ? st : 0, z1 = st && z <= st ? st : h, fz = (z - z0) / (z1 - z0);
    let beam = Math.min(fu, 1 - fu) * w < .085 || z < .16 || z > h - .14 || (st && Math.abs(z - st) < .09);
    if (!beam && (bi === 0 || bi === nb - 1)) { const g = bi === 0 ? fu : 1 - fu; beam = Math.abs(g - fz * .9) * w < .07; }   // 끝 칸마다 버팀대
    if (beam) return twTone(T, base - .4 + (hash(bi, Math.floor(z * 2)) - .5) * .5, ix, iy);
    return twTone(P, base + .15 + (noise(a * 2.4, z * 2.4) - .5) * .55 + (fz > .9 ? -.35 : 0), ix, iy);
  };
}
function wStone(o = {}) {
  const R = rampOf(o.c || TW.stone), M = rampOf(o.m || TW.mortar), ch = o.ch || .36;
  return (a, z, base, ix, iy) => {
    const row = Math.floor(z / ch), fz = z / ch - row, bl = .5 + hash(row, 3.1) * .35, ua = (a + hash(row, 7.3) * 2) / bl, col = Math.floor(ua), fa = ua - col;
    if (fz < .11 || fa < .07) return twTone(M, base - .5, ix, iy);
    return twTone(R, base + (hash(col, row) - .5) * .9 + (fz > .78 ? .35 : 0) - (fa > .9 ? .35 : 0) + (hash(ix, iy) - .5) * .35, ix, iy);
  };
}
function wPlank(o = {}) {
  const R = rampOf(o.c || TW.plank), bw = o.w || .3;
  return (a, z, base, ix, iy) => {
    const u = a / bw, bi = Math.floor(u), fu = u - bi;
    if (fu < .13) return twTone(R, base - 1.4, ix, iy);
    return twTone(R, base + (hash(bi, 1.7) - .5) * .8 + (noise(bi * 3.1, z * 3.5) - .5) * .6 - (fu > .82 ? .3 : 0), ix, iy);
  };
}
function wLog(o = {}) {
  const R = rampOf(o.c || TW.log), lh = .32;
  return (a, z, base, ix, iy) => {
    const r = z / lh, li = Math.floor(r), f = r - li;
    if (f < .09) return twTone(R, base - 1.6, ix, iy);
    return twTone(R, base - .8 + Math.sin(f * Math.PI) * 1.1 + (noise(a * 2.5, li * 7) - .5) * .6, ix, iy);
  };
}
// 맨 아래 돌 띠 (주춧돌)
const plinth = (wall, hz = .34) => { const R = rampOf(TW.stone2); return (a, z, base, ix, iy) => z < hz ? twTone(R, base - .2 + (hash(Math.floor(a * 2.2), 1) - .5) * .8 + (z > hz - .06 ? .4 : 0), ix, iy) : wall(a, z, base, ix, iy); };

/* ---------- 벽에 붙는 것: 문·창·간판 (그 칸 안에서만, 0이면 벽 무늬) ---------- */
const ICONS = {   // 간판 그림 8x6: . 비움, 나머지는 ICON_C 색
  shop:    ['...gg...', '...gg...', '..wrrw..', '.wrrrrw.', '.wrrrrw.', '..wwww..'],
  smith:   ['.kkkkkk.', 'kkkkkkkk', '..kkkk..', '...kk...', '..kkkk..', '.kkkkkk.'],
  stash:   ['.oooooo.', '.o.oo.o.', '.oooooo.', '.oo..oo.', '.o.oo.o.', '.oooooo.'],
  trainer: ['w......w', '.w....w.', '..w..w..', '...ww...', '..o..o..', '.o....o.'],
  home:    ['........', '...rr...', '..rrrr..', '.rrrrrr.', '..wwww..', '..w..w..'],
  gate:    ['...kk...', '..kyyk..', '..kyyk..', '..kyyk..', '...kk...', '...kk...'],
  mill:    ['.o.oo.o.', '..oooo..', 'oooyyooo', 'oooyyooo', '..oooo..', '.o.oo.o.'],   // 물레방아 바퀴
};
const ICON_C = { g: [120, 190, 120], w: [236, 236, 236], r: [210, 60, 60], k: [40, 38, 46], o: [196, 140, 80], y: [255, 214, 110] };
const FEAT = {
  door(f, a, z, base, ix, iy) {
    const w = f.a1 - f.a0, h = f.z1 - f.z0;
    if (f.arch && z > h - w / 2 && Math.hypot(a - w / 2, z - (h - w / 2)) > w / 2) return 0;
    const R = rampOf(f.c || TW.door), F = rampOf(TW.frame), edge = Math.min(a, w - a) < .07 || (!f.arch && z > h - .07);
    if (edge) return twTone(F, base - .5, ix, iy);
    if (Math.abs(a - w * .78) < .05 && Math.abs(z - h * .46) < .05) return rampOf(TW.gold)[4];   // 손잡이
    const strap = Math.abs(z - h * .24) < .045 || Math.abs(z - h * .7) < .045;
    const bi = Math.floor(a / .22);
    return twTone(R, base - .5 + (strap ? -1.1 : 0) + (a / .22 - bi < .15 ? -.8 : 0) + (hash(bi, 4) - .5) * .5, ix, iy);
  },
  barn(f, a, z, base, ix, iy) {   // 큰 두 짝 문: 테두리·가운데 틈·X 버팀대
    const w = f.a1 - f.a0, h = f.z1 - f.z0, R = rampOf(TW.door), F = rampOf(TW.frame), hw = w / 2, u = a < hw ? a : a - hw;
    if (Math.min(a, w - a) < .08 || z > h - .09 || Math.abs(a - hw) < .04) return twTone(F, base - .6, ix, iy);
    if (Math.min(u, hw - u) < .07 || z < .08 || Math.abs(z - h / 2) < .05) return twTone(R, base - .2, ix, iy);
    const lz = z < h / 2 ? z : z - h / 2, lh = h / 2;
    if (Math.abs(u / hw - lz / lh) < .07 || Math.abs((hw - u) / hw - lz / lh) < .07) return twTone(R, base - .1, ix, iy);
    return twTone(R, base - .9 + (hash(Math.floor(a / .2), 9) - .5) * .5, ix, iy);
  },
  win(f, a, z, base, ix, iy) {   // 창: 틀·십자 살·불 켜진 유리, 양옆 덧문
    const w = f.a1 - f.a0, h = f.z1 - f.z0, sh = f.sh ? .26 : 0, F = rampOf(TW.frame);
    if (sh && (a < sh || a > w - sh)) { const R = rampOf(f.sh), u = a < sh ? a : w - a; return u < .04 || z < .04 || z > h - .04 ? twTone(R, base - 1, ix, iy) : twTone(R, base - .3 + (Math.floor(z / .16) & 1 ? .25 : -.1), ix, iy); }
    const g = a - sh, gw = w - sh * 2;
    if (g < .06 || g > gw - .06 || z < .07 || z > h - .06 || Math.abs(g - gw / 2) < .035 || Math.abs(z - h * .55) < .035) return twTone(F, base - .4, ix, iy);
    if (f.bars && Math.abs((g / .16) % 1 - .5) < .2) return rampOf(TW.iron)[1];
    const G = rampOf(f.dark ? [70, 74, 96] : TW.glass);
    return twTone(G, 2.4 + (1 - z / h) * 1.2 + (bayerAt(ix, iy) - .5) * .3, ix, iy);
  },
  sign(f, a, z, base, ix, iy) {   // 간판: 테두리 + 그림
    const w = f.a1 - f.a0, h = f.z1 - f.z0, R = rampOf(f.c || TW.plank), F = rampOf(TW.frame);
    if (Math.min(a, w - a) < .07 || Math.min(z, h - z) < .06) return twTone(F, base - .3, ix, iy);
    const I = ICONS[f.icon]; if (I) {
      const iw = Math.min(w - .2, (h - .12) * 8 / 6 * 1.4), x0 = (w - iw) / 2, px = Math.floor((a - x0) / iw * 8), py = Math.floor((1 - (z - .06) / (h - .12)) * 6);
      if (px >= 0 && px < 8 && py >= 0 && py < 6 && I[py][px] !== '.') return rampOf(ICON_C[I[py][px]])[3];
    }
    return twTone(R, base + .1 + (hash(Math.floor(z / .1), 2) - .5) * .4, ix, iy);
  },
  open(f, a, z, base, ix, iy) {   // 대장간 큰 문: 어두운 안쪽, 바닥 쪽은 불빛
    const w = f.a1 - f.a0, h = f.z1 - f.z0, F = rampOf(TW.stone2);
    if (z > h - w / 2 && Math.hypot(a - w / 2, z - (h - w / 2)) > w / 2) return 0;
    if (z > h - w / 2 && Math.hypot(a - w / 2, z - (h - w / 2)) > w / 2 - .12) return twTone(F, base + (hash(Math.floor(Math.atan2(z - (h - w / 2), a - w / 2) * 5), 3) - .5), ix, iy);
    if (Math.min(a, w - a) < .12) return twTone(F, base + (hash(1, Math.floor(z / .3)) - .5) * .8, ix, iy);
    const glow = Math.max(0, 1 - z / 1.3) * (1 - Math.abs(a / w - .4) * 1.2);
    if (bayerAt(ix, iy) < glow * .8) return glow > .55 && bayerAt(ix + 1, iy) < .5 ? rgb(255, 150, 60) : rgb(170, 70, 40);
    return bayerAt(ix, iy) < .3 ? rgb(40, 28, 30) : rgb(26, 20, 24);
  },
  shopwin(f, a, z, base, ix, iy) {   // 진열창: 선반 두 줄에 물약·사과·빵
    const w = f.a1 - f.a0, h = f.z1 - f.z0, F = rampOf(TW.frame);
    if (a < .07 || a > w - .07 || z < .08 || z > h - .07 || Math.abs((a / (w / 3)) % 1) < .04) return twTone(F, base - .3, ix, iy);
    for (const sz of [.35, h * .62]) {
      if (Math.abs(z - sz) < .03) return twTone(F, base - .1, ix, iy);
      if (z > sz && z < sz + .26) { const k = Math.floor(a / .19), fa = a / .19 - k, c = [[214, 60, 60], [80, 120, 220], [100, 190, 110], [236, 196, 90], [214, 60, 60], [170, 100, 210]][(k + (sz > .4 ? 2 : 0)) % 6];
        if (fa > .2 && fa < .8 && z < sz + (fa > .4 && fa < .6 ? .26 : .19)) return twTone(rampOf(c), 2.3 + (fa < .4 ? .8 : 0), ix, iy); }
    }
    return twTone(rampOf(TW.glass2), 2.1 + (1 - z / h) * .8, ix, iy);
  },
  loft(f, a, z, base, ix, iy) {   // 다락 문 (곳간 박공)
    const w = f.a1 - f.a0, h = f.z1 - f.z0, R = rampOf(TW.door), F = rampOf(TW.frame);
    if (Math.min(a, w - a) < .07 || Math.min(z, h - z) < .07) return twTone(F, base - .5, ix, iy);
    return twTone(R, base - .6 + (Math.abs(a - w / 2) < .04 ? -1 : 0) + (hash(Math.floor(a / .2), 2) - .5) * .5, ix, iy);
  },
};
function feats(list, wall) {
  return (a, z, base, ix, iy) => {
    for (const f of list) if (a >= f.a0 && a <= f.a1 && z >= f.z0 && z <= f.z1) { const c = FEAT[f.k](f, a - f.a0, z - f.z0, base, ix, iy); if (c) return c; }
    return wall(a, z, base, ix, iy);
  };
}

/* ---------- 지붕 무늬 (a: 용마루 따라, t: 처마에서 위로) ---------- */
function rShingle(c, o = {}) {
  const R = rampOf(c), M = rampOf(TW.mossy), rowH = o.row || .3, w = o.w || .38;
  return (a, t, base, ix, iy) => {
    const row = Math.floor(t / rowH), ft = t / rowH - row, u = a / w + (row & 1) * .5, col = Math.floor(u), fu = u - col;
    if (ft < .17) return twTone(R, base - 1.2, ix, iy);
    if (fu < .07) return twTone(R, base - .8, ix, iy);
    if (o.moss && noise(a * .8 + 3, t * .8) > .64 && hash(col, row) > .3) return twTone(M, base - .2 + ft * .3, ix, iy);
    return twTone(R, base + (hash(col, row) - .5) * .9 + ft * .35, ix, iy);
  };
}
function rThatch(c) {
  const R = rampOf(c || TW.thatch);
  return (a, t, base, ix, iy) => { const row = Math.floor(t / .55), ft = t / .55 - row; return twTone(R, base - .25 + (noise(a * 9 + row * 3, t * 1.3) - .5) * 1.5 + (ft < .15 ? -.9 : 0) + ft * .3 + (t < .2 ? -.5 : 0), ix, iy); };
}
function rTile(c) {
  const R = rampOf(c || TW.tile);
  return (a, t, base, ix, iy) => { const u = a / .34, fu = u - Math.floor(u), row = Math.floor(t / .42), ft = t / .42 - row; return twTone(R, base + Math.cos(fu * 6.283) * .65 + (ft < .14 ? -1 : 0) + (hash(Math.floor(u), row) - .5) * .45, ix, iy); };
}

/* ---------- 박공집 (모든 집의 몸) ---------- */
// o: 집 (x, y, ha, hb, h, front). wf·we: 앞면·옆면 무늬 (옆면 a는 앞 모서리부터 뒤로, z는 땅부터 박공 꼭대기까지). roof: 지붕 무늬
// rh: 지붕 높이, ob·oa: 처마가 앞뒤·옆으로 나온 길이. 돌려줌: 틀(L·D)과 지붕 높이(그림자·연기 굴뚝 자리)
function gableHouse(o, wf, we, roof, opt = {}) {
  const { L, D } = frameOf(o), ha = o.ha, hb = o.hb, h = o.h, rh = opt.rh ?? hb * .85, ob = opt.ob ?? .45, oa = opt.oa ?? .35;
  const nrm = (a, b, c) => { const d = D(a, b, c); return twNorm(d[0], d[1], d[2]); };
  pane(L(-ha, hb, 0), D(2 * ha, 0, 0), D(0, 0, h), nrm(0, 1, 0), wf);
  pane(L(ha, hb, 0), D(0, -2 * hb, 0), D(0, 0, h), nrm(1, 0, 0), we);
  pane(L(ha, hb, h), D(0, -2 * hb, 0), D(0, 0, rh), nrm(1, 0, 0), (a, z, base, ix, iy) => z <= rh * (1 - Math.abs(a - hb) / hb) + .03 ? we(a, z + h, base, ix, iy) : 0);
  const eb = hb + ob, k = rh / hb, ez = h - ob * k, up = h + rh - ez, A0 = -ha - oa, AL = 2 * (ha + oa);
  const T = rampOf(TW.timber);
  pane(L(A0, eb, ez), D(AL, 0, 0), D(0, -eb, up), nrm(0, rh, hb), roof);
  pane(L(A0, -eb, ez), D(AL, 0, 0), D(0, eb, up), nrm(0, -rh, hb), roof);
  const bd = (a, z, base, ix, iy) => twTone(T, base - .3, ix, iy);
  pane(L(A0, eb, ez - .13), D(AL, 0, 0), D(0, 0, .13), nrm(0, 1, 0), bd);   // 처마 널
  pane(L(-A0, eb, ez - .13), D(0, -eb, up), D(0, 0, .15), nrm(1, 0, 0), bd);   // 박공 널 (앞쪽 반)
  pane(L(-A0, 0, h + rh - .13), D(0, -eb, -up), D(0, 0, .15), nrm(1, 0, 0), bd);
  capsule(L(A0, 0, h + rh + .02), L(-A0, 0, h + rh + .02), .09, .09, () => opt.ridge || TW.timber, 'solid');   // 용마루
  // 그림자: 집 바닥 위를 고르게, 지붕 높이만큼
  for (let a = -ha; a <= ha + .01; a += .9) for (let b = -hb; b <= hb + .01; b += .9) { const [x, y] = L(a, b, 0); castShadow(x, y, h + rh * (1 - Math.abs(b) / eb), .72); }
  return { L, D, rh, top: h + rh };
}
function houseObstacle(o, m = .15) {
  const fx = o.front === '+x', hx = (fx ? o.hb : o.ha) + m, hy = (fx ? o.ha : o.hb) + m;
  OBSTACLES.push({ kind: 'none', x: o.x, y: o.y, hx, hy, r: Math.hypot(hx, hy) });
}
function chimney(x, y, z0, z1, w = .7, c = TW.stone2) {
  const st = wStone({ c, ch: .3 });
  cube(x - w / 2, y - w / 2, z0, x + w / 2, y + w / 2, z1, (f, a, z, base, ix, iy) => f === 0 ? (Math.max(Math.abs(a - w / 2), Math.abs(z - w / 2)) < w / 2 - .12 ? rgb(30, 26, 28) : twTone(rampOf(c), base, ix, iy)) : st(a, z, base, ix, iy));
  TOWN_SMOKE.push({ x, y, z: z1 + .1, k: w });
}

/* ---------- 소품 ---------- */
function crate(x, y, z, s = .6, c = TW.crate) {
  const R = rampOf(c), F = rampOf([c[0] * .72, c[1] * .7, c[2] * .66]);
  cube(x - s / 2, y - s / 2, z, x + s / 2, y + s / 2, z + s, (f, a, b, base, ix, iy) => {
    const e = Math.min(a, s - a, b, s - b) < s * .13, br = f && Math.abs(a - b) < s * .08;
    return twTone(e || br ? F : R, base + (e ? .2 : br ? 0 : -.3) + (hash(Math.floor(b / .12) + f * 7, f) - .5) * .4, ix, iy);
  });
}
function barrel(x, y, z = 0, r = .3, hgt = .8, c = TW.plank) {
  capsule([x, y, z + r * .55], [x, y, z + hgt - r * .3], r, r, zz => { const u = (zz - z) / hgt; return Math.abs(u - .2) < .05 || Math.abs(u - .78) < .05 ? TW.iron : c; }, 'wood');
  castShadow(x, y, z + hgt * .6, r);
}
function sack(x, y, s = .3, c = TW.sack) { sphere(x, y, s * .8, s, c, 'rough'); sphere(x, y, s * 1.65, s * .3, c, 'rough'); capsule([x, y, s * 1.55], [x, y, s * 1.75], s * .12, s * .12, () => TW.rope, 'solid'); castShadow(x, y, s, s); }
function lampPost(x, y, h = 2.5, side = [.35, -.35]) {
  capsule([x, y, 0], [x, y, h], .07, .055, () => TW.iron, 'solid');
  sphere(x, y, .1, .14, TW.iron, 'solid');
  capsule([x, y, h - .15], [x + side[0], y + side[1], h - .05], .03, .03, () => TW.iron, 'solid');
  const lx = x + side[0], ly = y + side[1];
  capsule([lx, ly, h - .1], [lx, ly, h - .3], .015, .015, () => TW.iron, 'solid');
  sphere(lx, ly, h - .42, .14, LAMP_C, 'gloss'); sphere(lx, ly, h - .26, .09, TW.iron, 'solid');
  glowSpots.push({ x: lx, y: ly, z: h - .42, c: 3, ph: x + y });
  castShadow(x, y, h * .6, .12);
  OBSTACLES.push({ kind: 'none', x, y, r: .25, pass: true });
}
// 울타리: a→b 사이에 말뚝과 가로대 둘. skip(x, y)면 그 말뚝은 빼요(문 자리)
function fence(a, b, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (o.step || 1))), h = o.h || .85, c = o.c || TW.plank, pts = [];
  for (let k = 0; k <= n; k++) { const x = lerp(a[0], b[0], k / n), y = lerp(a[1], b[1], k / n); pts.push(o.skip && o.skip(x, y) ? null : [x, y]); }
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k]; if (!p) continue;
    capsule([p[0], p[1], 0], [p[0], p[1], h + .08], .06, .05, () => c, 'wood'); castShadow(p[0], p[1], h * .6, .1);
    const q = pts[k + 1]; if (q) for (const z of [h * .45, h * .85]) capsule([p[0], p[1], z], [q[0], q[1], z], .035, .035, () => c, 'wood');
  }
}
function ringFence(cx, cy, r, o = {}) {
  const n = Math.round(6.283 * r / (o.step || 1.05)), pts = [];
  for (let k = 0; k <= n; k++) { const t = k / n * 6.283, x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r; pts.push(o.skip && o.skip(x, y, t) ? null : [x, y]); }
  const h = o.h || .85, c = o.c || TW.plank;
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k]; if (!p) continue;
    capsule([p[0], p[1], 0], [p[0], p[1], h + .08], .06, .05, () => c, 'wood'); castShadow(p[0], p[1], h * .6, .1);
    const q = pts[k + 1]; if (q) for (const z of [h * .45, h * .85]) capsule([p[0], p[1], z], [q[0], q[1], z], .035, .035, () => c, 'wood');
  }
}
function flowers(x, y, r, n, seed, cols = [[230, 90, 110], [250, 210, 90], [200, 140, 230], [250, 250, 240]]) {
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k) * 6.283, d = Math.sqrt(hash(k, seed + 1)) * r, fx = x + Math.cos(a) * d, fy = y + Math.sin(a) * d, h = .18 + hash(k, seed) * .2;
    capsule([fx, fy, 0], [fx, fy, h], .025, .02, () => TW.leaf, 'solid');
    sphere(fx, fy, h + .04, .07, cols[(k + seed) % cols.length], 'solid');
  }
}
function bush(x, y, s = .6, c = [74, 120, 62]) { for (let k = 0; k < 5; k++) { const a = k * 1.3; sphere(x + Math.cos(a) * s * .35, y + Math.sin(a) * s * .35, s * .55 + (k & 1) * .12, s * (.45 + hash(k, x) * .15), c, 'rough'); } castShadow(x, y, s * .6, s * .8); }
function bench(x, y, alongX = true) {
  const d = alongX ? [.7, 0] : [0, .7];
  for (const s of [-1, 1]) capsule([x + d[0] * s * .85, y + d[1] * s * .85, 0], [x + d[0] * s * .85, y + d[1] * s * .85, .42], .05, .05, () => TW.iron, 'solid');
  obb([x, y, .46], [d[0], d[1], 0], [alongX ? 0 : .2, alongX ? .2 : 0, 0], [0, 0, .04], TW.plank, 'wood');
  castShadow(x, y, .4, .5);
  OBSTACLES.push({ kind: 'none', x, y, r: .5, pass: true });
}
// 천 한 장(깃발·차양·현수막): 양면, fn(a, z) 무늬
function cloth(P, U, V, fn) { const n = twNorm(U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]); pane(P, U, V, n, fn, true); }
// 줄에 매단 삼각 깃발 (장터): a에서 b까지 처지는 줄
function bunting(a, b, sag, cols) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / .5)), at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * sag];
  for (let k = 0; k < n; k++) capsule(at(k / n), at((k + 1) / n), .015, .015, () => TW.rope, 'solid');
  const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  for (let k = 1; k < n; k++) {
    const p = at(k / n), R = rampOf(cols[k % cols.length]);
    cloth([p[0] - ux * .16, p[1] - uy * .16, p[2] - .34], [ux * .32, uy * .32, 0], [0, 0, .34], (u, z, base, ix, iy) => Math.abs(u - .16) <= z / .34 * .16 + .01 ? twTone(R, base + .3, ix, iy) : 0);
  }
}
// 차양: 벽(z0)에서 앞으로(z1) 처지는 줄무늬 천 + 물결 끝단. L·D: 집 틀, a0~a1 폭, b0 벽, b1 끝
function awning(L, D, a0, a1, b0, b1, z0, z1, c1, c2) {
  const R1 = rampOf(c1), R2_ = rampOf(c2), P = L(a0, b1, z1), dz = z0 - z1, db = b0 - b1;
  const n = twNorm(...D(0, dz, -db)); const nn = n[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
  pane(P, D(a1 - a0, 0, 0), D(0, db, dz), nn, (a, t, base, ix, iy) => twTone(Math.floor(a / .42) & 1 ? R2_ : R1, base + .2 + (t < .12 ? -.6 : 0), ix, iy), true);
  pane(L(a0, b1, z1 - .2), D(a1 - a0, 0, 0), D(0, 0, .2), twNorm(...D(0, 1, 0)), (a, z, base, ix, iy) => { const fa = (a / .42) % 1; return z < .2 - Math.sin(fa * Math.PI) * .12 ? 0 : twTone(Math.floor(a / .42) & 1 ? R2_ : R1, base, ix, iy); }, true);
}
// 장터 노점: 기둥 넷, 줄무늬 차양, 판매대 위 물건
function stall(x, y, c1, c2, goods, seed) {
  for (const [dx, dy] of [[-1, -.7], [1, -.7], [-1, .7], [1, .7]]) capsule([x + dx, y + dy, 0], [x + dx, y + dy, dy < 0 ? 2.15 : 1.85], .05, .05, () => TW.timber, 'wood');
  const L = (a, b, z) => [x + a, y + b, z], D = (a, b, z) => [a, b, z];
  awning(L, D, -1.15, 1.15, -.85, .95, 2.2, 1.8, c1, c2);
  cube(x - .95, y - .2, 0, x + .95, y + .55, .8, (f, a, z, base, ix, iy) => twTone(rampOf(TW.plank), base - .2 + (f && Math.floor(a / .25) % 2 ? -.4 : 0), ix, iy));
  for (let k = 0; k < 9; k++) { const gx = x - .78 + (k % 5) * .38, gy = y - .05 + Math.floor(k / 5) * .32, c = goods[(k + seed) % goods.length]; sphere(gx, gy, .9, .11, c, 'gloss'); sphere(gx + .1, gy + .05, .92, .09, c, 'gloss'); }
  for (let a = -1; a <= 1; a += .5) castShadow(x + a, y, 2, .6);
  OBSTACLES.push({ kind: 'none', x, y: y + .2, hx: 1.05, hy: .5, r: 1.2 });
}
// 짐수레
function handcart(x, y, yaw) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), at = (a, b, z) => [x + fx * a - fy * b, y + fy * a + fx * b, z];
  obb(at(0, 0, .62), [fx * .8, fy * .8, 0], [-fy * .5, fx * .5, 0], [0, 0, .06], TW.plank, 'wood');
  for (const s of [-1, 1]) { obb(at(0, s * .5, .8), [fx * .8, fy * .8, 0], [-fy * .03, fx * .03, 0], [0, 0, .18], TW.plank, 'wood'); obb(at(-.1, s * .58, .38), [-fy * .04, fx * .04, 0], [fx * .36, fy * .36, 0], [0, 0, .36], TW.timber, 'wood', true); }
  for (const s of [-1, 1]) capsule(at(.75, s * .35, .62), at(1.6, s * .3, .2), .03, .03, () => TW.timber, 'wood');
  for (let k = 0; k < 4; k++) { const [sx, sy] = at(-.4 + k * .28, (k & 1) * .2 - .1, 0); sack(sx, sy, .22, k & 1 ? TW.sack : [180, 150, 100]); }
  castShadow(x, y, .7, .8);
}
function woodpile(x, y, n = 3, alongX = true) {
  for (let r = 0; r < n; r++) for (let k = 0; k < n - r + 2; k++) {
    const o = (k - (n - r + 1) / 2) * .3, z = .15 + r * .26, p = alongX ? [x + o, y] : [x, y + o];
    capsule(alongX ? [p[0], p[1] - .5, z] : [p[0] - .5, p[1], z], alongX ? [p[0], p[1] + .5, z] : [p[0] + .5, p[1], z], .14, .14, () => (k + r) % 3 ? TW.log : [156, 116, 76], 'rough');
  }
  castShadow(x, y, .5, .8);
}
function weaponRack(x, y, alongX = true, kinds = 'swords') {
  const d = alongX ? [1, 0] : [0, 1], w = .85;
  for (const s of [-1, 1]) capsule([x + d[0] * w * s, y + d[1] * w * s, 0], [x + d[0] * w * s, y + d[1] * w * s, 1.35], .05, .05, () => TW.timber, 'wood');
  capsule([x - d[0] * w, y - d[1] * w, 1.2], [x + d[0] * w, y + d[1] * w, 1.2], .04, .04, () => TW.timber, 'wood');
  capsule([x - d[0] * w, y - d[1] * w, .25], [x + d[0] * w, y + d[1] * w, .25], .04, .04, () => TW.timber, 'wood');
  for (let k = 0; k < 4; k++) {
    const o = -w + .35 + k * .38, bx = x + d[0] * o, by = y + d[1] * o, wood = kinds === 'wood';
    if (kinds === 'swords' && k === 3) { capsule([bx, by, .1], [bx, by, 2.1], .025, .025, () => TW.timber, 'wood'); capsule([bx, by, 1.9], [bx, by, 2.3], .05, .01, () => [200, 206, 216], 'gloss'); continue; }   // 창 하나
    capsule([bx, by + (alongX ? .08 : 0), .3], [bx, by + (alongX ? .08 : 0), .62], .035, .035, () => wood ? [150, 110, 70] : [70, 50, 40], 'solid');   // 자루
    capsule([bx - d[1] * .12, by - d[0] * .12 + (alongX ? .08 : 0), .62], [bx + d[1] * .12, by + d[0] * .12 + (alongX ? .08 : 0), .62], .03, .03, () => wood ? [130, 96, 60] : TW.gold, 'solid');   // 코등이
    capsule([bx, by + (alongX ? .08 : 0), .66], [bx, by + (alongX ? .08 : 0), 1.45], .045, .015, () => wood ? [176, 136, 88] : [206, 212, 222], wood ? 'wood' : 'gloss');
  }
  castShadow(x, y, 1, .5);
}
function armorStand(x, y) {
  capsule([x, y, 0], [x, y, 1.6], .04, .04, () => TW.timber, 'wood');
  capsule([x - .25, y, .02], [x + .25, y, .02], .04, .04, () => TW.timber, 'wood'); capsule([x, y - .25, .02], [x, y + .25, .02], .04, .04, () => TW.timber, 'wood');
  sphere(x, y, 1.2, .34, [170, 176, 188], 'gloss'); sphere(x, y, 1.02, .3, [150, 156, 170], 'gloss');   // 흉갑
  sphere(x - .3, y, 1.4, .16, [160, 166, 178], 'gloss'); sphere(x + .3, y, 1.4, .16, [160, 166, 178], 'gloss');   // 어깨
  sphere(x, y, 1.82, .2, [150, 156, 168], 'gloss'); capsule([x, y + .17, 1.78], [x, y + .2, 1.66], .05, .05, () => [40, 40, 48], 'solid');   // 투구
  castShadow(x, y, 1.1, .35);
}
// 거름망 그물: 두 장대 사이에 늘어진 그물(줄만 칠함) + 찌
function netRack(a, b) {
  for (const p of [a, b]) { capsule([p[0], p[1], 0], [p[0], p[1], 2.2], .06, .05, () => TW.timber, 'wood'); castShadow(p[0], p[1], 1.4, .1); }
  const R = rampOf([96, 104, 92]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  cloth([a[0], a[1], .45], [b[0] - a[0], b[1] - a[1], 0], [0, 0, 1.7], (u, z, base, ix, iy) => {
    const sagTop = 1.7 - Math.sin(u / L * Math.PI) * .25; if (z > sagTop) return 0;
    const gu = (u / .22) % 1, gz = ((z + u * .3) / .22) % 1; return gu < .14 || gz < .14 ? twTone(R, base - .2, ix, iy) : 0;
  });
  for (let k = 1; k < 6; k++) { const t = k / 6; sphere(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 2.12 - Math.sin(t * Math.PI) * .25, .07, [236, 130, 60], 'gloss'); }
}
function crane(x, y) {   // 강가 기중기: 기둥·팔·밧줄 끝 상자
  capsule([x, y, 0], [x, y, 3.7], .12, .1, () => TW.timber, 'wood');
  for (const [dx, dy] of [[.6, 0], [0, .6], [0, -.6]]) capsule([x + dx, y + dy, 0], [x, y, 1.4], .05, .05, () => TW.timber, 'wood');
  capsule([x + .5, y, 3.5], [x - 3, y, 3.7], .07, .07, () => TW.timber, 'wood');
  capsule([x, y, 2.6], [x - 1.4, y, 3.6], .05, .05, () => TW.timber, 'wood');
  sphere(x, y, 1.05, .24, [100, 80, 60], 'wood'); capsule([x - .2, y, 1.05], [x + .2, y, 1.05], .26, .26, () => TW.rope, 'rough');   // 감는 틀
  capsule([x - 2.8, y, 3.62], [x - 2.8, y, 1.75], .015, .015, () => TW.rope, 'solid');
  crate(x - 2.8, y, 1.05, .62);
  for (let z = .6; z < 3.7; z += .8) castShadow(x, y, z, .2);
}

/* ---------- 집마다 ---------- */
let TOWN_SMOKE = [], TOWN_FORGE = null, TOWN_CANDLES = [], TOWN_BALL = null, TOWN_LAMPS = [], TOWN_SIGNS = [];
const at3 = (F, a, b, z = 0) => F.L(a, b, z);
// 나루 창고: 비바람에 바랜 판자 곳간, 이끼 낀 지붕, X자 큰 문, 박공의 다락문·도르래. 앞에 상자·통·자루
function bBarn(o) {
  const ha = o.ha, hb = o.hb, h = o.h, wall = plinth(wPlank({ c: TW.barn }));
  const wf = feats([
    { k: 'barn', a0: ha - 1.25, a1: ha + 1.25, z0: 0, z1: 2.4 },
    { k: 'sign', a0: ha - .8, a1: ha + .8, z0: 2.52, z1: 3.05, icon: 'stash', c: HOUSE.stash.sign },
    { k: 'win', a0: .55, a1: 1.25, z0: 1.3, z1: 1.95, sh: [90, 110, 80] }, { k: 'win', a0: 2 * ha - 1.25, a1: 2 * ha - .55, z0: 1.3, z1: 1.95, sh: [90, 110, 80] },
  ], wall);
  const we = feats([{ k: 'loft', a0: hb - .55, a1: hb + .55, z0: h + .2, z1: h + 1.25 }, { k: 'door', a0: .5, a1: 1.4, z0: 0, z1: 1.9 }, { k: 'win', a0: 2 * hb - 1.5, a1: 2 * hb - .8, z0: 1.25, z1: 1.85 }], wall);
  const F = gableHouse(o, wf, we, rShingle(TW.mossy, { moss: true }), { rh: 2.2 });
  // 도르래 팔: 박공 꼭대기에서 밖으로
  capsule(F.L(ha - .2, 0, h + 1.55), F.L(ha + 1.1, 0, h + 1.55), .07, .07, () => TW.timber, 'wood');
  sphere(...F.L(ha + 1.0, 0, h + 1.42), .1, TW.iron, 'solid');
  capsule(F.L(ha + 1.0, 0, h + 1.35), F.L(ha + 1.0, 0, 1.25), .012, .012, () => TW.rope, 'solid');
  sack(...F.L(ha + 1.0, 0, 0).slice(0, 2), .26);
  // 앞마당: 상자 더미·통·자루·밧줄 뭉치
  crate(...F.L(-ha + .5, hb + .55).slice(0, 2), 0, .7); crate(...F.L(-ha + 1.25, hb + .5).slice(0, 2), 0, .62); crate(...F.L(-ha + .85, hb + .5).slice(0, 2), .7, .55);
  barrel(...F.L(ha - .4, hb + .5).slice(0, 2)); barrel(...F.L(ha + .25, hb + .65).slice(0, 2), 0, .28, .75);
  sack(...F.L(-ha + 2.1, hb + .45).slice(0, 2), .28); sack(...F.L(-ha + 2.5, hb + .6).slice(0, 2), .25, [176, 150, 104]);
  { const [x, y] = F.L(ha + 1.2, hb - .6); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; sphere(x + Math.cos(a) * .28, y + Math.sin(a) * .28, .08, .07, TW.rope, 'rough'); } }
  houseObstacle(o);
}
// 나루 잡화점: 2층 목골 회벽, 붉은 기와, 줄무늬 차양, 진열창, 앞에 물건 늘어놓은 판매대
function bShop(o) {
  const ha = o.ha, hb = o.hb, h = o.h, st = 2.35, wall = plinth(wPlaster(2 * ha, h, { story: st }));
  const wf = feats([
    { k: 'door', a0: 2 * ha - 2.05, a1: 2 * ha - 1.15, z0: 0, z1: 1.85, c: [96, 120, 80] },
    { k: 'shopwin', a0: .55, a1: 3.4, z0: .55, z1: 1.95 },
    { k: 'sign', a0: 2 * ha - 2.3, a1: 2 * ha - .9, z0: 2.55, z1: 3.12, icon: 'shop', c: HOUSE.shop.sign },
    ...[.55, 2.3].map(a0 => ({ k: 'win', a0, a1: a0 + 1.05, z0: 2.95, z1: 3.75, sh: [90, 130, 96] })),
  ], wall);
  const we = feats([{ k: 'win', a0: hb - .5, a1: hb + .5, z0: 1.0, z1: 1.75, sh: [90, 130, 96] }, { k: 'win', a0: hb - .45, a1: hb + .45, z0: 3.0, z1: 3.7 }, { k: 'win', a0: hb - .3, a1: hb + .3, z0: h + .3, z1: h + .9 }], wall);
  const F = gableHouse(o, wf, we, rTile(TW.tile), { rh: 1.9 });
  chimney(...F.L(-ha + 1.2, -hb * .4).slice(0, 2), h + .6, h + 2.6, .6);
  awning(F.L, F.D, -ha + .25, ha - .25, hb, hb + 1.3, 2.28, 2.0, [196, 64, 56], [240, 230, 210]);
  for (const a of [-ha + .35, ha - .35]) capsule(F.L(a, hb + 1.2, 0), F.L(a, hb + 1.2, 2.0), .05, .05, () => TW.timber, 'wood');
  // 2층 창 화분
  for (const a0 of [.55, 2.3]) { const ac = -ha + a0 + .52, [x, y] = F.L(ac, hb + .12); flowerBox(x, y, 2.82, o.front); }
  // 판매대: 물약 병·사과 바구니·빵, 옆에 통·자루
  const [tx, ty] = F.L(-ha + 1.95, hb + .95);
  cube(tx - .95, ty - .3, 0, tx + .95, ty + .3, .78, (f, a, z, base, ix, iy) => twTone(rampOf(TW.plank), base - .1 + (f && z < .1 ? -.6 : 0) + (f === 1 && Math.floor(a / .3) % 2 ? -.3 : 0), ix, iy));
  const POT = [[214, 56, 60], [70, 110, 220], [90, 190, 110]];
  for (let k = 0; k < 6; k++) { const px = tx - .75 + k * .3, py = ty - .1; capsule([px, py, .8], [px, py, .98], .07, .06, () => POT[k % 3], 'gloss'); sphere(px, py, 1.03, .03, [150, 110, 70], 'solid'); }
  for (let k = 0; k < 5; k++) sphere(tx - .55 + (k % 3) * .14, ty + .16 + Math.floor(k / 3) * .06, .86 + Math.floor(k / 3) * .08, .07, [210, 50, 44], 'gloss');
  capsule([tx + .35, ty + .14, .86], [tx + .7, ty + .14, .86], .07, .07, () => [212, 160, 90], 'rough');
  barrel(...F.L(ha - .45, hb + .7).slice(0, 2)); sack(...F.L(ha - 1.1, hb + .75).slice(0, 2), .27);
  // 차양 기둥에 걸린 등
  { const [x, y] = F.L(ha - .35, hb + 1.2); sphere(x, y, 1.7, .12, LAMP_C, 'gloss'); glowSpots.push({ x, y, z: 1.7, c: 3, ph: 1 }); }
  houseObstacle(o);
  OBSTACLES.push({ kind: 'none', x: tx, y: ty, hx: 1, hy: .35, r: 1.1, pass: false });
}
function flowerBox(x, y, z, front) {
  const alongX = front !== '+x', d = alongX ? [.42, 0] : [0, .42];
  cube(x - Math.abs(d[0]) - .02, y - Math.abs(d[1]) - .02 - (alongX ? .06 : 0), z, x + Math.abs(d[0]) + .02, y + Math.abs(d[1]) + .02 + (alongX ? .1 : 0), z + .18, flat([120, 84, 52], -.2));
  for (let k = 0; k < 5; k++) { const t = -1 + k * .5, fx = x + d[0] * t, fy = y + d[1] * t + (alongX ? .03 : 0); sphere(fx, fy, z + .25, .07, TW.leaf, 'rough'); sphere(fx + .03, fy, z + .3, .05, [[230, 90, 110], [250, 210, 90], [236, 236, 240]][k % 3], 'solid'); }
}
// 대장간: 거친 돌벽, 점판암 지붕, 아치형 큰 문 안쪽의 불빛, 옆으로 붙은 큰 굴뚝과 그 밑의 화덕. 마당에 모루·담금 물통·숫돌·무기 걸이
function bSmithy(o) {
  const ha = o.ha, hb = o.hb, h = o.h, wall = wStone();
  const wf = feats([
    { k: 'open', a0: .9, a1: 2.9, z0: 0, z1: 2.45 },
    { k: 'sign', a0: 3.4, a1: 4.8, z0: 2.08, z1: 2.62, icon: 'smith', c: HOUSE.smith.sign },
    { k: 'win', a0: 5.2, a1: 6.1, z0: 1.15, z1: 1.9, bars: true },
  ], wall);
  const we = feats([{ k: 'win', a0: .6, a1: 1.3, z0: 1.2, z1: 1.85, bars: true }], wall);
  const F = gableHouse(o, wf, we, rShingle(TW.slate, { row: .26, w: .3 }), { rh: 1.8 });
  // 연장: 문 옆 벽에 걸린 집게·망치
  for (const [a, z, l] of [[3.25, 1.5, .55], [3.45, 1.45, .5]]) capsule(F.L(-ha + a, hb + .05, z), F.L(-ha + a, hb + .05, z - l), .025, .02, () => TW.iron, 'solid');
  // 굴뚝 겸 화덕: 집 옆(+a 끝)에 붙은 돌 덩이, 앞면에 불 아가리
  const fa0 = ha - .25, fa1 = ha + 1.55, fb0 = hb - 2.0, fb1 = hb + .35, P0 = F.L(fa0, fb0), P1 = F.L(fa1, fb1);
  const x0 = Math.min(P0[0], P1[0]), x1 = Math.max(P0[0], P1[0]), y0 = Math.min(P0[1], P1[1]), y1 = Math.max(P0[1], P1[1]);
  const st = wStone({ c: [138, 120, 110] }), mouth = { a0: (fa1 - fa0) / 2 - .5, a1: (fa1 - fa0) / 2 + .5 };
  cube(x0, y0, 0, x1, y1, 1.45, (f, a, z, base, ix, iy) => {
    if (f === 1 && o.front !== '+x' && a > mouth.a0 && a < mouth.a1 && z > .28 && z < 1.12) { const g = 1 - Math.abs(a - (mouth.a0 + mouth.a1) / 2) / .5; return bayerAt(ix, iy) < .35 + g * .5 ? (z < .6 ? rgb(255, 214, 120) : rgb(255, 140, 50)) : rgb(150, 50, 30); }
    if (f === 0) return twTone(rampOf([120, 104, 96]), base - .3 + (hash(ix, iy) - .5) * .5, ix, iy);
    return st(a, z, base, ix, iy);
  });
  // 갓: 위로 좁아지는 돌, 그 위 굴뚝
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  cube(cx - .7, cy - .7, 1.45, cx + .7, cy + .7, 2.3, (f, a, z, base, ix, iy) => st(a, z, base - .2, ix, iy));
  chimney(cx, cy, 2.3, 6.6, .95, [128, 118, 112]);
  TOWN_FORGE = { x: cx, y: y1 + .02, z: .55, mouthX: cx, front: o.front };
  fires.push({ x: cx, y: y1 - .25, z: .4 });
  // 풀무
  { const [bx, by] = [x0 - .45, y1 - .2]; obb([bx, by, .55], [.32, 0, 0], [0, .22, 0], [0, 0, .12], [110, 74, 50], 'leather'); capsule([bx - .3, by, .55], [bx - .75, by, .62], .04, .04, () => TW.timber, 'wood'); }
  // 마당: 모루(map.js anvil), 담금 물통, 숫돌, 무기 걸이·갑옷, 석탄 더미, 장작
  const smith = (MAP.buildings || []).find(b => b.type === 'smith'), A = (smith && smith.anvil) || (() => { const q = F.L(-ha + 1.6, hb + 2.2); return { x: q[0], y: q[1] }; })();   // 도감엔 마을이 없어 문 앞에
  if (A) {
    capsule([A.x, A.y, 0], [A.x, A.y, .26], .3, .28, () => [104, 70, 42], 'wood');
    obb([A.x, A.y, .34], [.16, 0, 0], [0, .11, 0], [0, 0, .08], [56, 54, 62], 'plate');
    obb([A.x + .05, A.y, .5], [.38, 0, 0], [0, .18, 0], [0, 0, .08], [92, 90, 100], 'plate');
    capsule([A.x - .32, A.y, .51], [A.x - .62, A.y, .49], .1, .025, () => [92, 90, 100], 'plate');
    capsule([A.x + .1, A.y - .05, .62], [A.x + .12, A.y + .42, .6], .035, .035, () => [120, 80, 46], 'wood');
    obb([A.x + .1, A.y - .1, .64], [.11, 0, 0], [0, .05, 0], [0, 0, .05], [140, 136, 148], 'plate');
    castShadow(A.x, A.y, .4, .45);
    OBSTACLES.push({ kind: 'none', x: A.x, y: A.y, r: .5 });
    // 담금 물통
    const qx = A.x + 1.9, qy = A.y - .2;
    cube(qx - .55, qy - .3, 0, qx + .55, qy + .3, .55, (f, a, z, base, ix, iy) => f === 0 && Math.min(a, 1.1 - a, z, .6 - z) > .08 ? twTone(rampOf(TW.water), 2.4 + (hash(ix >> 1, iy) > .8 ? 1 : 0), ix, iy) : twTone(rampOf(TW.plank), base - .3 + (f && (Math.abs(z - .12) < .04 || Math.abs(z - .45) < .04) ? -1.2 : 0), ix, iy));
    OBSTACLES.push({ kind: 'none', x: qx, y: qy, hx: .6, hy: .35, r: .7 });
  }
  { const [gx, gy] = F.L(-ha - .4, hb + 2.1);   // 숫돌
    for (const s of [-1, 1]) capsule([gx + s * .3, gy, 0], [gx + s * .3, gy, .75], .045, .045, () => TW.timber, 'wood');
    obb([gx, gy, .72], [.08, 0, 0], [0, .42, 0], [0, 0, .42], [150, 140, 128], 'rough', true); capsule([gx - .32, gy, .72], [gx + .32, gy, .72], .03, .03, () => TW.iron, 'solid'); castShadow(gx, gy, .7, .4); }
  weaponRack(...F.L(-ha + .6, hb + .55).slice(0, 2), o.front !== '+x');
  armorStand(...F.L(-ha - .5, hb + .25).slice(0, 2));
  { const [cxx, cyy] = F.L(fa1 + .9, hb + 1.1); for (let k = 0; k < 16; k++) { const a = hash(k, 3) * 6.283, d = Math.sqrt(hash(k, 4)) * .55; sphere(cxx + Math.cos(a) * d, cyy + Math.sin(a) * d, .12 + (.55 - d) * .5, .16, TW.coal, 'rough'); } castShadow(cxx, cyy, .3, .6); }
  woodpile(...F.L(fa1 + .9, fb0 + .2).slice(0, 2), 3, o.front === '+x');
  houseObstacle(o);
  OBSTACLES.push({ kind: 'none', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hx: (x1 - x0) / 2 + .1, hy: (y1 - y0) / 2 + .1, r: 1.4 });
}
// 살림집: 벽·지붕을 바꿔 가며 (회벽 초가 · 돌벽 점판암 · 푸른 판자 붉은 너와 · 통나무 오두막)
function bHome(o) {
  const ha = o.ha, hb = o.hb, h = o.h, v = o.wall || 0;
  const wall = plinth(v === 0 ? wPlaster(2 * ha, h) : v === 1 ? wStone({ c: TW.stoneW }) : v === 2 ? wPlank({ c: TW.plankB, w: .26 }) : wLog(), v === 3 ? .2 : .34);
  const sh = [[90, 130, 96], [150, 70, 60], [236, 220, 180], [96, 110, 150]][v];
  const wf = feats([
    { k: 'door', a0: 2 * ha - 1.55, a1: 2 * ha - .75, z0: 0, z1: Math.min(1.75, h - 1.05), arch: v === 1, c: [[118, 78, 46], [92, 110, 140], [150, 70, 54], [110, 76, 46]][v] },
    { k: 'win', a0: .45, a1: 1.45, z0: .95, z1: Math.min(1.72, h - 1.05), sh },
  ], wall);
  const we = feats([{ k: 'win', a0: hb - .35, a1: hb + .35, z0: 1.0, z1: 1.65 }, { k: 'win', a0: hb - .25, a1: hb + .25, z0: h + .25, z1: h + .75 }], wall);
  const roof = [rThatch(), rShingle(TW.slate, { row: .26, w: .3 }), rShingle([168, 74, 52]), rThatch([186, 156, 96])][o.roof ?? v];
  const F = gableHouse(o, wf, we, roof, { rh: v === 0 || v === 3 ? hb * 1.05 : hb * .85, ob: v === 0 || v === 3 ? .55 : .4 });
  chimney(...F.L(-ha + .9, -hb * .35).slice(0, 2), h + .4, h + F.rh + .7, .5);
  { const [x, y] = F.L(-ha + .95, hb + .12); flowerBox(x, y, .8, o.front); }
  // 문 옆 등, 앞마당 꽃밭·덤불
  { const [x, y] = F.L(2 * ha - ha - .45, hb + .12); capsule([x, y, 1.9], F.L(ha - .45, hb + .4, 1.95), .025, .025, () => TW.iron, 'solid'); const q = F.L(ha - .45, hb + .4, 1.75); sphere(q[0], q[1], q[2], .1, LAMP_C, 'gloss'); glowSpots.push({ x: q[0], y: q[1], z: q[2], c: 3, ph: o.x }); }
  if (!o.hut) {
    flowers(...F.L(-ha + .9, hb + 1.3).slice(0, 2), .7, 9, (o.x * 3) | 0);
    bush(...F.L(-ha - .5, hb + .6).slice(0, 2), .6);
    fence(F.L(-ha - .2, hb + 2.1), F.L(ha - 2.2, hb + 2.1), { h: .7, step: .8 });
    fence(F.L(ha - .2, hb + 2.1), F.L(ha + .4, hb + 2.1), { h: .7, step: .6 });
  } else {   // 어부 오두막: 문 앞에 통발·노
    barrel(...F.L(ha - .2, hb + .7).slice(0, 2), 0, .26, .6);
    capsule(F.L(-ha + .3, hb + .25, .1), F.L(-ha + .6, hb + .3, 2), .04, .04, () => TW.timber, 'wood');
  }
  houseObstacle(o);
}
// 점술사 미미의 천막: 보라·연보라 줄무늬 둥근 천막, 금빛 테, 입구 안쪽의 수정 구슬, 꼭대기의 별 깃발
function bTent(o) {
  const cx = o.x, cy = o.y, r = o.r, hw = 1.65, top = o.h, R1 = rampOf(TW.purple), R2_ = rampOf(TW.violet), Gd = rampOf(TW.gold), open = Math.PI / 4;
  const prof = z => z < hw ? r * (1 + (hw - z) / hw * .04) : r * Math.max(0, (top - z) / (top - hw)) * 1.08;
  const nz = Math.max(40, Math.ceil(top * S * 1.6)), na = Math.ceil(r * 2 * Math.PI * S * 1.5);
  for (let i = 0; i <= na; i++) {
    const th = i / na * 6.283 - Math.PI, c = Math.cos(th), s = Math.sin(th);
    for (let j = 0; j <= nz; j++) {
      const z = j / nz * top, rr = prof(z); if (rr <= .001) continue;
      const slope = z < hw ? .04 * r / hw : r * 1.08 / (top - hw);
      const n = twNorm(c, s, slope), x = cx + c * rr, y = cy + s * rr;
      const vv = (n[0] + n[1]) / R2, ssz = vv * COS + n[2] * SIN; if (ssz <= .01) continue;
      const ssx = (n[0] - n[1]) / R2, ssy = vv * SIN - n[2] * COS, l = clamp(-.55 * ssx - .6 * ssy + .58 * ssz + .15, 0, 1), base = 1 + l * 2.5;
      const v = (x + y) / R2, sx = OX + (x - y) / R2 * S, sy = OY + (v * SIN - z * COS) * S;
      if (sx < clipX0 || sy < clipY0 || sx >= clipX1 + 1 || sy >= clipY1 + 1) continue;
      const ix = sx | 0, iy = sy | 0, k = iy * W + ix;
      const dth = Math.atan2(Math.sin(th - open), Math.cos(th - open)), inOpen = z < hw - .1 && Math.abs(dth) < .5 - z * .12;
      let d = v * COS + z * SIN + .004, col;
      if (inOpen) { d -= 1.6; col = bayerAt(ix, iy) < (1 - z / hw) * .55 ? rgb(120, 60, 150) : bayerAt(ix, iy) < .3 ? rgb(46, 28, 60) : rgb(30, 18, 40); }
      else if (z < hw && Math.abs(Math.abs(dth) - (.5 - z * .12)) < .1) col = twTone(R2_, base + .6, ix, iy);   // 걷어 묶은 자락
      else if (Math.abs(z - hw) < .09 || z < .12) col = twTone(Gd, base, ix, iy);   // 금빛 테
      else {
        const stripe = Math.floor((th + Math.PI) / 6.283 * 14) & 1;
        col = twTone(stripe ? R1 : R2_, base + (z > hw ? .2 : 0), ix, iy);
        if (z > hw + .3 && z < top - .5 && hash(Math.floor((th + 4) * 6), Math.floor(z * 3)) > .93) col = Gd[4];   // 금빛 별 점
        if (z < hw && z > hw - .38 && Math.abs(((th + Math.PI) / 6.283 * 28) % 1 - .5) > .28 && z > hw - .38 + Math.abs(((th + Math.PI) / 6.283 * 28) % 1 - .5) * .5) col = twTone(Gd, base - .2, ix, iy);   // 물결 띠
      }
      if (d <= zb[k]) continue;
      zb[k] = d; pix[k] = col; if (window.BAKING) ground[k] = 0;
    }
  }
  // 꼭대기: 장대·초승달·별 깃발
  capsule([cx, cy, top - .2], [cx, cy, top + .9], .04, .03, () => TW.gold, 'gloss');
  sphere(cx, cy, top + .95, .1, TW.gold, 'gloss');
  cloth([cx, cy, top + .45], [.75, -.2, -.05], [0, 0, .38], (u, z, base, ix, iy) => z <= .38 - u * .5 && z >= u * .0 ? twTone(rampOf([150, 90, 220]), base + .3, ix, iy) : 0);
  // 입구 안: 작은 탁자와 빛나는 수정 구슬 (매 프레임 빛: TOWN_BALL)
  const ix0 = cx + Math.cos(open) * (r - .75), iy0 = cy + Math.sin(open) * (r - .75);
  capsule([ix0, iy0, 0], [ix0, iy0, .62], .05, .05, () => [60, 40, 70], 'solid'); obb([ix0, iy0, .66], [.26, 0, 0], [0, .26, 0], [0, 0, .03], [90, 50, 110], 'solid', true);
  TOWN_BALL = { x: ix0, y: iy0, z: .86, r: .17 };
  for (let a = 0; a < 6.283; a += .9) castShadow(cx + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .6, top * .7, r * .5);
  castShadow(cx, cy, top, .8);
  OBSTACLES.push({ kind: 'none', x: cx, y: cy, r: r + .1 });
}
// 둘레: 늙은 나무, 줄에 매단 등, 촛불 돌, 수정 덩이, 빛버섯, 별 깔개 앞 작은 탁자
function luckYard(o) {
  const cx = o.x, cy = o.y;
  townTree(cx - 5.2, cy + 4.6, 1.15, 380, 77, [[70, 56, 96], [112, 86, 140], [168, 140, 196]]);
  OBSTACLES.push({ kind: 'none', x: cx - 5.2, y: cy + 4.6, r: .55 });
  const keeper = MAP.buildings.find(b => b.type === 'luck');
  // 등 줄: 천막 꼭대기에서 장대 둘로
  const poles = [[cx + 5.3, cy - 2.6], [cx + 3.4, cy + 5.4]];
  for (const [px, py] of poles) { capsule([px, py, 0], [px, py, 2.7], .05, .045, () => [70, 50, 80], 'wood'); castShadow(px, py, 1.6, .1); }
  for (const [px, py] of poles) {
    const a = [cx, cy, o.h - .3], b = [px, py, 2.6], n = 9;
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, P = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * .45]; capsule(P(t0), P(t1), .012, .012, () => TW.rope, 'solid'); if (k) { const q = P(t0), c = [[255, 190, 110], [200, 150, 255], [140, 220, 255]][k % 3]; sphere(q[0], q[1], q[2] - .12, .08, c, 'gloss'); TOWN_LAMPS.push({ x: q[0], y: q[1], z: q[2] - .12, c }); } }
  }
  // 깔개 앞 탁자: 별무늬 보, 수정 구슬, 카드
  const tx = cx + 2.55, ty = cy + .9;
  capsule([tx, ty, 0], [tx, ty, .7], .05, .05, () => [60, 40, 70], 'solid');
  obb([tx, ty, .74], [.42, 0, 0], [0, .42, 0], [0, 0, .04], [110, 60, 140], 'solid', true);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; capsule([tx + Math.cos(a) * .42, ty + Math.sin(a) * .42, .74], [tx + Math.cos(a) * .46, ty + Math.sin(a) * .46, .45], .03, .02, () => [96, 50, 124], 'solid'); }
  capsule([tx, ty, .78], [tx, ty, .86], .07, .05, () => TW.gold, 'gloss');
  TOWN_BALL.out = { x: tx, y: ty, z: 1.02, r: .16 };
  for (let k = 0; k < 3; k++) obb([tx - .2 + k * .14, ty + .2, .79], [.05, 0, 0], [0, .07, 0], [0, 0, .006], [236, 220, 180], 'solid');
  castShadow(tx, ty, .7, .45);
  OBSTACLES.push({ kind: 'none', x: tx, y: ty, r: .5 });
  // 촛불 돌·수정·빛버섯
  for (const [dx, dy] of [[1.4, 2.6], [3.9, -.6], [-2.4, 2.9], [3.3, 2.7]]) { const x = cx + dx, y = cy + dy; sphere(x, y, .12, .22, [120, 112, 126], 'rough'); for (let k = 0; k < 2; k++) { const ox = (k - .5) * .14; capsule([x + ox, y, .22], [x + ox, y, .42 + k * .08], .035, .035, () => [236, 226, 200], 'solid'); TOWN_CANDLES.push({ x: x + ox, y, z: .46 + k * .08 }); } }
  for (const [dx, dy, s] of [[-3.1, -1.2, 1], [-2.6, -2.2, .7], [2.2, -3.0, .8]]) { const x = cx + dx, y = cy + dy; for (let k = 0; k < 4; k++) { const a = k * 1.7 + dx; capsule([x, y, 0], [x + Math.cos(a) * .22 * s, y + Math.sin(a) * .22 * s, (.5 + hash(k, dx) * .35) * s], .1 * s, .02, () => k & 1 ? [170, 130, 240] : [210, 180, 255], 'gloss'); } castShadow(x, y, .4 * s, .3 * s); }
  for (const [dx, dy] of [[-4, 1.4], [-3.4, 3.6], [-6, 2.2], [1.6, 4.4], [5.2, 1.6]]) growGlowBulbs(cx + dx, cy + dy, .9, ((cx + dx) * 31 + dy * 7) | 0);
  flowers(cx - 1.2, cy + 3.6, 1.1, 12, 5, [[190, 120, 230], [236, 180, 250], [140, 100, 220]]);
  flowers(cx + 4.6, cy + 3.4, .8, 8, 6, [[190, 120, 230], [236, 180, 250]]);
}
// 수련장: 판자 뒷벽의 열린 헛간(목검·창·방패 걸이, 긴 의자), 모래 마당 둘레 울타리·문 깃발·과녁
function bShed(o) {
  const { L, D } = frameOf(o), ha = o.ha, hb = o.hb, h = o.h, hi = h + .55, nrm = (a, b, c) => twNorm(...D(a, b, c));
  const wall = wPlank({ c: [150, 116, 80] });
  pane(L(-ha, -hb, 0), D(2 * ha, 0, 0), D(0, 0, hi - .05), nrm(0, 1, 0), wall);   // 뒷벽 안쪽
  pane(L(ha, hb, 0), D(0, -2 * hb, 0), D(0, 0, h), nrm(1, 0, 0), (a, z, base, ix, iy) => z < .95 + (a / (2 * hb)) * (hi - h) * 0 ? wall(a, z, base, ix, iy) : 0);   // 옆 낮은 벽
  for (const a of [-ha, 0, ha]) capsule(L(a, hb, 0), L(a, hb, h), .08, .07, () => TW.timber, 'wood');
  // 외쪽 지붕: 뒤가 높고 앞이 낮게
  const R = rShingle(TW.blue, { row: .28 });
  pane(L(-ha - .35, hb + .5, h - .12), D(2 * ha + .7, 0, 0), D(0, -2 * hb - .9, hi - h + .12 + .1), twNorm(...D(0, hi - h, 2 * hb)), R);
  pane(L(-ha - .35, hb + .5, h - .24), D(2 * ha + .7, 0, 0), D(0, 0, .12), nrm(0, 1, 0), (a, z, base, ix, iy) => twTone(rampOf(TW.timber), base - .3, ix, iy));
  pane(L(ha + .35, hb + .5, h - .24), D(0, -2 * hb - .9, hi - h + .1), D(0, 0, .14), nrm(1, 0, 0), (a, z, base, ix, iy) => twTone(rampOf(TW.timber), base - .3, ix, iy));
  for (let a = -ha; a <= ha; a += .9) for (let b = -hb; b <= hb; b += .9) { const [x, y] = L(a, b, 0); castShadow(x, y, h + .3, .7); }
  // 안: 뒷벽에 무기 걸이, 방패, 긴 의자
  const [rx, ry] = L(-.5, -hb + .3); weaponRack(rx, ry, o.front !== '+x', 'wood');
  { const q = L(1.25, -hb + .12, 1.35); sphere(q[0], q[1], q[2], .32, [120, 80, 50], 'wood'); sphere(q[0] + .02, q[1] + .02, q[2], .12, TW.iron, 'gloss'); }
  { const [bx, by] = L(1.1, .1); bench(bx, by, o.front !== '+x'); }
  { const q = L(ha, hb, 0); OBSTACLES.push({ kind: 'none', x: o.x, y: o.y, hx: o.front === '+x' ? hb + .1 : ha + .1, hy: o.front === '+x' ? ha + .1 : hb + .1, r: Math.hypot(ha, hb) }); }
}
const buttFace = (d, x, y) => { const l = Math.hypot(d.x - x, d.y - y) || 1; return [(d.x - x) / l, (d.y - y) / l]; };   // 과녁 앞면 방향: 쏘는 자리 쪽
function trainYard(Q) {
  const cx = Q.x, cy = Q.y, r = Q.fr + .35, P = MAP.plaza, gate = Math.atan2(P.y - cy, P.x - cx), shed = MAP.houses.find(h => h.kind === 'shed');
  const inShed = (x, y) => shed && Math.abs(x - shed.x) < (shed.front === '+x' ? shed.hb : shed.ha) + .5 && Math.abs(y - shed.y) < (shed.front === '+x' ? shed.ha : shed.hb) + .5;
  const skip = (x, y, t) => Math.abs(Math.atan2(Math.sin(t - gate), Math.cos(t - gate))) < .3 || inShed(x, y);
  ringFence(cx, cy, r, { skip, h: .8 });
  // 문 양쪽 깃발: 푸른 바탕에 흰 칼 둘
  for (const s of [-1, 1]) {
    const t = gate + s * .34, x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r;
    capsule([x, y, 0], [x, y, 3.2], .07, .06, () => TW.timber, 'wood'); sphere(x, y, 3.25, .09, TW.gold, 'gloss'); castShadow(x, y, 2, .12);
    const ux = -Math.sin(gate) * s, uy = Math.cos(gate) * s, BR = rampOf([70, 100, 170]), I = ICONS.trainer;
    cloth([x, y, 1.6], [ux * .55, uy * .55, 0], [0, 0, 1.4], (u, z, base, ix, iy) => {
      if (z < .25 - Math.abs(u - .275) * .9) return 0;
      const px = Math.floor((s > 0 ? u : .55 - u) / .55 * 8), py = Math.floor((1 - (z - .35) / .85) * 6);
      if (px >= 0 && px < 8 && py >= 0 && py < 6 && I[py][px] !== '.' && z > .35) return rampOf(ICON_C[I[py][px]])[3];
      return twTone(BR, base + .4 + (z > 1.3 ? -.5 : 0), ix, iy);
    });
  }
  const D = MAP.drills || [], at = (deg, rr) => [cx + Math.cos(deg / 180 * Math.PI) * rr, cy + Math.sin(deg / 180 * Math.PI) * rr];
  // 과녁 (수련생 활쏘기, 쏘는 사람 쪽을 봐요): 짚 원판에 고리. 막힘은 townObstacles가 미리
  for (const d of D) if (d.kind === 'bow') for (const [x, y] of d.butts) {
    const rr = .62, [fx, fy] = buttFace(d, x, y), sx = -fy, sy = fx;   // 활 쏘는 수련생 쪽을 봐요
    for (const s of [-1, 1]) capsule([x + sx * s * .45 - fx * .25, y + sy * s * .45 - fy * .25, 0], [x + sx * s * .3, y + sy * s * .3, 1.2], .04, .04, () => TW.timber, 'wood');
    pane([x - sx * rr + fx * .05, y - sy * rr + fy * .05, .45], [2 * rr * sx, 2 * rr * sy, 0], [-fx * .12, -fy * .12, 2 * rr], twNorm(fx, fy, .06), (u, z, base, ix, iy) => { const d = Math.hypot(u - rr, z - rr) / rr; if (d > 1) return 0; const ring = Math.floor(d * 5); return twTone(rampOf(ring === 0 ? [236, 190, 60] : ring === 1 || ring === 3 ? [200, 60, 50] : [236, 226, 200]), base + .3 - (d > .9 ? .8 : 0), ix, iy); });
    castShadow(x, y, 1, .5);
  }
  // 칼 연습 말뚝 (12/7): 벤 자국 난 나무 기둥, 칼이 닿는 높이엔 짚을 감고 새끼로 묶음, 발치에 나무 부스러기
  for (const d of D) if (d.kind === 'pell') {
    const x = d.px, y = d.py;
    capsule([x, y, 0], [x, y, 1.95], .17, .15, () => [150, 110, 70], 'wood');
    for (let z = .45; z < 1.1; z += .2) capsule([x - .13, y + .1, z], [x + .1, y + .13, z + .05], .015, .015, () => [90, 60, 40], 'solid');   // 벤 자국
    capsule([x, y, 1.12], [x, y, 1.78], .21, .2, () => TW.straw, 'rough');   // 짚 감개
    for (const z of [1.16, 1.45, 1.74]) capsule([x - .03, y - .21, z], [x + .03, y + .21, z + .02], .025, .025, () => [120, 90, 56], 'solid');   // 새끼줄
    sphere(x, y, 1.97, .15, [130, 94, 60], 'wood');
    for (let k = 0; k < 6; k++) { const a = k * 2.4 + x, rr = .3 + (k % 3) * .14; obb([x + Math.cos(a) * rr, y + Math.sin(a) * rr, .02], [.05, .02, 0], [-.01, .03, 0], [0, 0, .015], [190, 150, 100], 'wood'); }
    castShadow(x, y, 1.2, .25);
  }
  // 울타리 안쪽: 짚 단 둘·나무칼 걸이(남쪽 울타리 밑) · 물통(헛간 옆)
  for (const [deg, rr] of [[74, 8.3], [83, 8.4]]) { const [x, y] = at(deg, rr); capsule([x - .4, y, .3], [x + .4, y, .3], .3, .3, () => TW.straw, 'rough'); castShadow(x, y, .4, .5); }
  { const [x, y] = at(100, 8.3); weaponRack(x, y, true, 'wood'); }
  { const [x, y] = at(-165, 7.2); barrel(x, y, 0, .3, .62, TW.plank); sphere(x, y, .62, .24, [80, 120, 150], 'gloss'); }   // 물통
}
// 물레방앗간 (12/7): 돌 아랫벽·판자 윗벽·두툼한 초가지붕. 앞(남)벽 서쪽엔 굴대가 나와 물레방아를 개울 위에 매달고(바퀴는 각도마다 찍어 둔 그림, 매 프레임),
// 마당 쪽 옆(동) 박공엔 두 짝 큰 문·바퀴 간판·다락 문·작은 창. 문 앞엔 밀가루 자루·기대 둔 맷돌·자루 실은 수레
let TOWN_WHEEL = null, TOWN_HIVES = [], MILL_SND = 0;
const WHEEL_N = 24, WHEEL_SYM = Math.PI / 3, WHEEL_SPIN = .55, WHEEL_WL = -.2;   // 살 여섯·물받이 열둘이라 60°마다 같은 모습 → 그 사이 24장. 초당 .55rad(서쪽으로 흐르는 물에 밑이 서쪽으로). 물낯(개울 lvl .22) 아래는 안 그려요
function bMill(o) {
  const ha = o.ha, hb = o.hb, h = o.h, Wh = o.wheel;
  const sw = wStone({ c: TW.stoneW, ch: .3 }), pk = wPlank({ c: [138, 100, 66], w: .27 });
  const wall = (a, z, base, ix, iy) => z < .95 + (noise(a * 1.3 + 4, 2) - .5) * .3 ? sw(a, z, base, ix, iy) : pk(a, z, base, ix, iy);
  const wf = feats([{ k: 'win', a0: 2 * ha - 1.45, a1: 2 * ha - .7, z0: 1.4, z1: 2.08, sh: [112, 92, 66] }], wall);
  const we = feats([
    { k: 'barn', a0: .55, a1: 2.15, z0: 0, z1: 1.95 },
    { k: 'sign', a0: .7, a1: 2.0, z0: 2.08, z1: 2.56, icon: 'mill', c: [176, 134, 84] },
    { k: 'loft', a0: hb - .38, a1: hb + .38, z0: h + .22, z1: h + 1.0 },
    { k: 'win', a0: 2 * hb - .95, a1: 2 * hb - .35, z0: 1.15, z1: 1.72 },
  ], wall);
  const F = gableHouse(o, wf, we, rThatch([196, 160, 96]), { rh: hb * 1.08, ob: .6, oa: .45 });
  // 용마루 덮개(짚을 꼬아 얹음)와 지붕 위 누름대
  for (let a = -ha - .3; a <= ha + .3; a += .5) sphere(...F.L(a, 0, h + F.rh - .02), .17, [168, 136, 82], 'rough');
  // 굴대: 벽의 받침돌에서 바퀴 너머까지, 바퀴통은 그대로(돌아도 같은 모습)
  const yW = o.y + hb, yA = Wh.y - Wh.th / 2 - .14, yB = Wh.y + Wh.th / 2 + .22;
  cube(Wh.x - .36, yW, Wh.z - .52, Wh.x + .36, yW + .26, Wh.z + .3, (f, a, z, base, ix, iy) => wStone({ c: TW.stone2, ch: .28 })(a, z, base, ix, iy));
  capsule([Wh.x, yW + .2, Wh.z], [Wh.x, yB, Wh.z], .1, .1, () => [82, 60, 44], 'wood');
  capsule([Wh.x, yA, Wh.z], [Wh.x, yB - .12, Wh.z], .23, .23, () => [108, 78, 52], 'wood');   // 바퀴통
  for (const y of [yA + .06, yB - .18]) capsule([Wh.x, y - .03, Wh.z], [Wh.x, y + .03, Wh.z], .25, .25, () => TW.iron, 'solid');   // 쇠테
  sphere(Wh.x, yB + .02, Wh.z, .09, TW.iron, 'solid');
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; castShadow(Wh.x + Math.cos(a) * Wh.r * .8, Wh.y, Wh.z + Math.sin(a) * Wh.r * .8, .3, .7); }
  buildWheel(Wh);
  // 문 앞 마당: 밀가루 자루 더미·상자, 벽에 기대 둔 맷돌, 자루 실은 수레
  const ex = o.x + ha, FL = [226, 218, 198];
  sack(ex + .55, o.y + hb - .25, .3, FL); sack(ex + .95, o.y + hb - .55, .28, FL); sack(ex + .5, o.y + hb + .25, .27, [210, 196, 160]);
  crate(ex + 1.05, o.y + hb + .2, 0, .55); sack(ex + 1.05, o.y + hb + .2 + .02, .2, FL);
  OBSTACLES.push({ kind: 'none', x: ex + .8, y: o.y + hb - .1, r: .75 });
  { const c = [ex + .18, o.y - hb + .75, .58];   // 맷돌: 둥근 판(굵기 축 A), 가운데 구멍
    obb(c, [.1, 0, .03], [0, .56, 0], [-.16, 0, .54], [150, 146, 140], 'rough', true);
    obb([c[0] + .02, c[1], c[2] + .01], [.11, 0, .033], [0, .1, 0], [-.03, 0, .1], [56, 52, 52], 'solid', true);
    castShadow(c[0], c[1], .5, .45); }
  handcart(ex + 3.4, o.y - 2.2, .45);
  OBSTACLES.push({ kind: 'none', x: ex + 3.6, y: o.y - 2.1, r: 1.1 });
  barrel(ex + .45, o.y - hb + .2); woodpile(ex + .5, o.y - hb - .55, 3, false);
  houseObstacle(o);
}
// 물레방아 한 장: al = 돌아간 각도. 안팎 테 두 겹씩 양쪽, 살 여섯, 물받이 열둘. 물낯 아래로 잠긴 데는 잘라요
function wheelDraw(Wh, al) {
  const cx = Wh.x, cz = Wh.z, R = Wh.r, P = (rad, ph, y) => [cx + Math.cos(ph) * rad, y, cz + Math.sin(ph) * rad];
  // 앞(남, 카메라 쪽) 테·살은 밝은 나무, 뒤(벽 쪽)는 그늘진 나무 — 두 겹이 한 덩이로 뭉개지지 않게
  const RIM = [[96, 68, 46], [146, 104, 64]], SPK = [[104, 74, 50], [164, 120, 74]], PAD = [180, 136, 84], WET = [104, 82, 62];
  const seg = (a, b, r, c) => {
    if (a[2] < WHEEL_WL && b[2] < WHEEL_WL) return;
    if (a[2] < WHEEL_WL || b[2] < WHEEL_WL) { const t = (WHEEL_WL - a[2]) / (b[2] - a[2]), m = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), WHEEL_WL]; if (a[2] < WHEEL_WL) a = m; else b = m; }
    capsule(a, b, r, r, () => c, 'wood');
  };
  for (const s of [0, 1]) {
    const y = Wh.y + (s - .5) * Wh.th;
    for (let k = 0; k < 36; k++) { const a0 = al + k / 36 * 6.283, a1 = al + (k + 1) / 36 * 6.283; seg(P(R, a0, y), P(R, a1, y), .085, RIM[s]); if (s) seg(P(R - .36, a0, y), P(R - .36, a1, y), .055, RIM[s]); }   // 안쪽 테는 앞에만 (뒤까지 두 겹이면 살이 뭉개져요)
    for (let j = 0; j < 6; j++) { const a = al + Math.PI / 12 + j * Math.PI / 3; seg(P(.26, a, y), P(R - .36, a, y), .07, SPK[s]); }
  }
  for (let i = 0; i < 12; i++) {
    const a = al + i * Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a);
    let r0 = R - .42, r1 = R + .18;
    if (sa < 0) { const lim = (WHEEL_WL - cz) / sa; if (lim <= r0 + .04) continue; r1 = Math.min(r1, lim); }
    const rm = (r0 + r1) / 2, hl = (r1 - r0) / 2, wet = sa < -.2 || (ca < 0 && sa < .45);   // 개울에서 막 올라온(서쪽) 물받이는 젖어서 짙게
    obb([cx + ca * rm, Wh.y, cz + sa * rm], [ca * hl, 0, sa * hl], [0, Wh.th / 2 + .05, 0], [-sa * .05, 0, ca * .05], wet ? WET : PAD, 'wood');
  }
}
// 굽기 때 각도 24장을 찍어 둬요(capture): 한 픽셀엔 가장 앞 점만 남겨 매 프레임 그 장만 깊이 보며 찍어요
function buildWheel(Wh) {
  const frames = [], box = [1e9, 1e9, -1e9, -1e9];
  for (let k = 0; k < WHEEL_N; k++) {
    capture = []; wheelDraw(Wh, k / WHEEL_N * WHEEL_SYM); const c = capture; capture = null;
    const best = new Map();
    for (let n = 0; n < c.length; n += 4) { const i = c[n + 1] * W + c[n], b = best.get(i); if (b === undefined || c[n + 2] > c[b + 2]) best.set(i, n); }
    const I = new Int32Array(best.size), D = new Float32Array(best.size), C = new Uint32Array(best.size); let j = 0;
    for (const [i, n] of best) { I[j] = i; D[j] = c[n + 2]; C[j] = c[n + 3]; j++; box[0] = Math.min(box[0], c[n]); box[1] = Math.min(box[1], c[n + 1]); box[2] = Math.max(box[2], c[n]); box[3] = Math.max(box[3], c[n + 1]); }
    frames.push({ I, D, C });
  }
  TOWN_WHEEL = { ...Wh, frames, box };
}
// 매 프레임: 바퀴(그 각도 그림) · 바퀴 밑 물보라와 하류로 흘러가는 거품 · 올라오는 물받이에서 떨어지는 물방울 · 가까우면 철썩·삐걱
const FOAM_C = [rgb(236, 246, 242), rgb(184, 222, 214), rgb(150, 198, 200)];
function waterDot(x, y, z, c) {
  const q = project(x, y, z), ix = q.sx | 0, iy = q.sy | 0;
  if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return;
  const i = iy * W + ix; if (q.d < zb[i] - .02 || (kinds[i] !== KIND_PIT && kinds[i] !== KIND_NONE)) return;
  pix[i] = c;
}
function drawMillWheel(t) {
  const Wh = TOWN_WHEEL; if (!Wh) return;
  const b = Wh.box; if (b[2] < clipX0 - 30 || b[0] > clipX1 + 30 || b[3] < clipY0 - 10 || b[1] > clipY1 + 30) return;
  const al = ((-t * WHEEL_SPIN) % WHEEL_SYM + WHEEL_SYM) % WHEEL_SYM, F = Wh.frames[Math.floor(al / WHEEL_SYM * WHEEL_N) % WHEEL_N];
  const I = F.I, D = F.D, Cc = F.C, all = b[0] >= clipX0 && b[2] <= clipX1 && b[1] >= clipY0 && b[3] <= clipY1;
  for (let k = 0; k < I.length; k++) {
    const i = I[k];
    if (!all) { const ix = i % W, iy = (i / W) | 0; if (ix < clipX0 || ix > clipX1 || iy < clipY0 || iy > clipY1) continue; }
    if (D[k] > zb[i]) { zb[i] = D[k]; pix[i] = Cc[k]; }
  }
  const cx = Wh.x, cz = Wh.z, R = Wh.r, hc = Math.sqrt(Math.max(0, R * R - (cz - WHEEL_WL) ** 2)), st = STILL ? 0 : Math.floor(t * 10);
  // 물받이가 물을 치는 자리: 하얗게 부서지는 물
  for (let n = 0; n < 44; n++) {
    const h1 = hash(n, st), h2 = hash(st + 3, n * 7), x = cx + (h1 * 2 - 1) * (hc + .25), y = Wh.y + (h2 - .5) * (Wh.th + .55);
    waterDot(x, y, WHEEL_WL, FOAM_C[Math.abs(x - cx) > hc - .3 || hash(n * 3, st) > .55 ? 0 : 1]);
  }
  // 하류(서쪽)로 흘러가며 흩어지는 거품
  for (let n = 0; n < 34; n++) {
    const u = (t * .32 + hash(n, 3)) % 1, x = cx - hc - .1 - u * 4.4, y = Wh.y + .1 + (hash(n, 5) - .5) * (.7 + u * 1.7) + Math.sin(t * 1.3 + n) * .08;
    if (hash(n, Math.floor(t * 5 + n)) < u * .8) continue;
    waterDot(x, y, WHEEL_WL, FOAM_C[u < .35 ? 0 : u < .7 ? 1 : 2]);
  }
  if (STILL) return;
  // 올라오는(서쪽) 물받이에서 떨어지는 물방울
  for (let n = 0; n < 16; n++) {
    const u = (t * 1.7 + n / 16 + hash(n, 2) * .3) % 1, a0 = Math.PI + .95 - hash(n, Math.floor(t * 1.7 + n / 16)) * 1.15, r0 = R + .08;
    const x = cx + Math.cos(a0) * r0 - u * .25, z = cz + Math.sin(a0) * r0 - 4.9 * (u * .5) ** 2, y = Wh.y + (hash(n, 4) - .5) * Wh.th;
    if (z < WHEEL_WL) continue;
    const q = project(x, y, z), ix = q.sx | 0, iy = q.sy | 0; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
    const i = iy * W + ix; if (q.d + .05 < zb[i]) continue; pix[i] = n & 1 ? rgb(214, 238, 244) : rgb(160, 206, 222);
  }
  const p = G.player; if (p && !G.paused && G.time > MILL_SND) {
    MILL_SND = G.time + 1.5 + Math.random() * 1.3;
    const d = Math.hypot(p.x - cx, p.y - Wh.y); if (d < 12) { const v = 1 - d / 12; sound('splash', .14 * v); if (Math.random() < .4) sound('creak', .2 * v); }
  }
}
// 개울가 꾸밈 (12/7): 기슭 길의 등·의자, 풀밭의 빨래터(빨랫돌·함지·빨랫줄)·건초 더미·벌통·꽃밭·바위
function brookDeco() {
  for (const [x, y] of [[49.6, 28.1], [60.6, 28.4], [71.2, 28.6], [49.8, 33.9], [62.8, 34.1]]) lampPost(x, y, 2.5, [.32, -.32]);
  bench(55.4, 27.9, true); bench(57.6, 34.6, true);
  // 물레방아 건너편 물가: 바퀴를 바라보는 긴 의자·등·물가 꽃
  bench(34.4, 34.6, true); lampPost(37.6, 35.4, 2.5, [.32, -.32]); flowers(32.6, 34.8, .7, 8, 27); flowers(38.4, 33.2, .6, 7, 28);
  // 빨래터: 물가 빨랫돌 셋, 함지·빨래 바구니, 빨랫줄에 널린 천
  for (const [x, y, r] of [[40.9, 32.6, .46], [42.1, 32.8, .4], [43.2, 32.55, .44]]) { obb([x, y, .07], [0, 0, .07], [r, 0, 0], [0, r * .8, 0], [160, 154, 146], 'rough', true); }
  { const x = 42.3, y = 34.1; capsule([x, y, .05], [x, y, .3], .42, .38, () => [150, 112, 72], 'wood'); obb([x, y, .33], [0, 0, .01], [.32, 0, 0], [0, .3, 0], [86, 140, 160], 'solid', true); castShadow(x, y, .3, .45); OBSTACLES.push({ kind: 'none', x, y, r: .5 }); }
  { const x = 43.4, y = 34.6; capsule([x, y, .05], [x, y, .32], .3, .34, () => [176, 140, 86], 'rough'); for (const [dx, c] of [[-.08, [236, 232, 220]], [.1, [120, 150, 200]]]) sphere(x + dx, y, .38, .16, c, 'cloth'); castShadow(x, y, .3, .35); }
  { const A = [39.6, 35.0], B = [43.6, 36.4], hz = 1.95;
    for (const [x, y] of [A, B]) { capsule([x, y, 0], [x, y, hz + .15], .06, .05, () => TW.timber, 'wood'); castShadow(x, y, 1.2, .1); OBSTACLES.push({ kind: 'none', x, y, r: .2 }); }
    const at = t => [lerp(A[0], B[0], t), lerp(A[1], B[1], t), hz - Math.sin(t * Math.PI) * .22];
    for (let k = 0; k < 12; k++) capsule(at(k / 12), at((k + 1) / 12), .012, .012, () => TW.rope, 'solid');
    const ux = B[0] - A[0], uy = B[1] - A[1];
    for (const [t0, t1, c, dz] of [[.08, .3, [236, 232, 220], .75], [.36, .52, [110, 140, 200], .55], [.58, .72, [200, 84, 72], .48], [.78, .93, [236, 220, 170], .62]]) {
      const P0 = at(t0), R0 = rampOf(c);
      cloth([P0[0], P0[1], P0[2] - dz], [ux * (t1 - t0), uy * (t1 - t0), 0], [0, 0, dz], (a, z, base, ix, iy) => twTone(R0, base + .5 + (Math.sin(a * 9) * .3) + (z > dz - .06 ? -.6 : 0), ix, iy));
    }
  }
  // 건초 더미 둘·기대 둔 쇠스랑
  for (const [x, y, s] of [[52.6, 42.4, .95], [54.6, 43.4, .8]]) { sphere(x, y, .55 * s, .82 * s, TW.straw, 'rough'); sphere(x, y, 1.05 * s, .55 * s, TW.straw, 'rough'); sphere(x, y, 1.42 * s, .25 * s, [196, 166, 100], 'rough'); castShadow(x, y, .9 * s, .9 * s); OBSTACLES.push({ kind: 'none', x, y, r: .85 * s }); }
  capsule([53.7, 41.6, 0], [53.5, 41.95, 1.5], .03, .03, () => TW.timber, 'wood');
  for (const d of [-.08, 0, .08]) capsule([53.5 + d, 41.95, 1.5], [53.5 + d * 1.4, 42.05, 1.78], .015, .012, () => TW.iron, 'solid');
  // 벌통: 낮은 널판 위 짚 벌통 셋 (둘레를 벌이 날아요)
  obb([71, 38.3, .2], [.35, 0, 0], [0, 1.5, 0], [0, 0, .05], TW.plank, 'wood');
  for (const dx of [-.25, .25]) for (const dy of [-1.3, 1.3]) capsule([71 + dx, 38.3 + dy, 0], [71 + dx, 38.3 + dy, .18], .04, .04, () => TW.timber, 'wood');
  for (const dy of [-1, 0, 1]) {
    const x = 71, y = 38.3 + dy;
    for (let k = 0; k < 6; k++) { const z = .28 + k * .12, r = .38 * Math.sqrt(Math.max(.05, 1 - (k / 6) ** 2)); for (let a = 0; a < 6.283; a += .45) sphere(x + Math.cos(a) * r, y + Math.sin(a) * r, z, .09, k & 1 ? [214, 180, 104] : [190, 156, 88], 'rough'); }
    sphere(x, y, 1.02, .1, [170, 140, 80], 'rough'); sphere(x + .36, y + .05, .32, .07, [40, 30, 24], 'solid');   // 꼭지·드나드는 구멍
    castShadow(x, y, .6, .4); TOWN_HIVES.push({ x, y, z: .7 });
  }
  OBSTACLES.push({ kind: 'none', x: 71, y: 38.3, hx: .5, hy: 1.6, r: 1.6 });
  // 꽃밭·덤불·물가 바위
  for (const [x, y, r, n, sd] of [[48.8, 40.6, 1, 12, 21], [60.2, 41.8, .9, 10, 22], [64.6, 39.8, .8, 9, 23], [68.6, 35.6, .7, 8, 24], [44.2, 39.8, .8, 9, 25], [70.2, 41.2, .9, 10, 26]]) flowers(x, y, r, n, sd);
  for (const [x, y, s] of [[51.2, 43.4, .55], [63.2, 43.2, .6], [73.2, 36.2, .5]]) bush(x, y, s, [70, 124, 60]);
  for (const [x, y, s] of [[38.3, 28.9, .4], [53.4, 29.2, .34], [58.8, 32.7, .38], [69.6, 32.8, .42], [74.6, 29.6, .36]]) { sphere(x, y, s * .45, s, [116, 112, 104], 'rough'); sphere(x + .08, y - .08, s * .85, s * .55, [92, 112, 66], 'rough'); castShadow(x, y, s * .5, s); }
}
// 개울의 오리 셋·벌통 둘레 벌 (매 프레임)
function drawBrookLife(t) {
  const Gp = MAP.gaps && MAP.gaps[0]; if (!Gp) return;
  const pts = Gp.pts, yAt = x => { for (let k = 1; k < pts.length; k++) if (x <= pts[k][0]) { const a = pts[k - 1], b = pts[k], f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], f); } return pts[pts.length - 1][1]; };
  const c0 = project(56, 31, 0); if (!(c0.sx < clipX0 - 160 || c0.sx > clipX1 + 160 || c0.sy < clipY0 - 80 || c0.sy > clipY1 + 80)) {
    for (let k = 0; k < 3; k++) {
      const ph = t * .1 + k * .9, x = 56 + Math.sin(ph) * 4.2 + k * .7, dir = Math.cos(ph) >= 0 ? 1 : -1, y = yAt(x) + (k - 1) * .42 + Math.sin(t * .6 + k * 2) * .12, z = WHEEL_WL;
      const bob = Math.sin(t * 3 + k) * .015, dip = Math.max(0, Math.sin(t * .8 + k * 2.3)) ** 12, col = k === 1 ? [236, 232, 222] : [150, 118, 84];
      sphere(x, y, z + .1 + bob, .17, col, 'solid'); sphere(x - dir * .17, y, z + .16 + bob, .08, col, 'solid');
      const hx = x + dir * (.17 + dip * .05), hz = z + .3 + bob - dip * .3;
      sphere(hx, y, hz, .1, k === 1 ? col : [52, 112, 70], 'solid'); sphere(hx + dir * .11, y, hz - .03, .045, [236, 160, 50], 'solid');
      for (let n = 1; n <= 3; n++) for (const s of [-1, 1]) waterDot(x - dir * (.2 + n * .17), y + s * n * .09, z, FOAM_C[n < 2 ? 1 : 2]);
    }
  }
  if (TOWN_HIVES.length && !STILL) {
    const h0 = TOWN_HIVES[1] || TOWN_HIVES[0], q0 = project(h0.x, h0.y, 1);
    if (!(q0.sx < clipX0 - 40 || q0.sx > clipX1 + 40 || q0.sy < clipY0 - 40 || q0.sy > clipY1 + 40)) {
      const a = [], b = [];
      for (let k = 0; k < 18; k++) { const H0 = TOWN_HIVES[k % TOWN_HIVES.length], ang = t * (1.6 + hash(k, 1)) + hash(k, 2) * 6.283, rr = .4 + hash(k, 3) * 1.1 + Math.sin(t * 2.3 + k) * .2, q = project(H0.x + Math.cos(ang) * rr, H0.y + Math.sin(ang) * rr * .8, H0.z + .2 + Math.sin(t * 5 + k * 1.7) * .25 + hash(k, 4) * .5); (k % 3 ? a : b).push([q.sx | 0, q.sy | 0]); }
      drawDots(a, rgb(250, 206, 70)); drawDots(b, rgb(46, 36, 30));
    }
  }
}
// 의뢰 게시판: 두 기둥, 작은 지붕, 쪽지들(붉은 표시 하나), 위에 등
function bBoard(o) {
  const x = o.x, y = o.y;
  for (const dx of [-1.25, 1.25]) { capsule([x + dx, y, 0], [x + dx, y, 2.5], .1, .09, () => TW.timber, 'wood'); castShadow(x + dx, y, 1.4, .12); }
  cube(x - 1.35, y - .1, .75, x + 1.35, y + .1, 2.15, (f, a, z, base, ix, iy) => twTone(rampOf([150, 110, 70]), base - .2 + (f === 1 && (Math.min(a, 2.7 - a) < .08 || Math.min(z, 1.4 - z) < .08) ? -.9 : 0) + (hash(Math.floor(z / .14), 3) - .5) * .5, ix, iy));
  for (let k = 0; k < 8; k++) {
    const nx = x - 1.1 + (k % 4) * .58 + hash(k, 3) * .08, nz = .92 + Math.floor(k / 4) * .6 + hash(k, 5) * .06, wide = k === 2 ? .46 : .38;
    pane([nx, y + .11, nz], [wide, 0, 0], [0, 0, .44], [0, 1, 0], (a, z, base, ix, iy) => {
      if (k === 2 && Math.hypot(a - .23, z - .26) < .08) return rgb(200, 50, 40);
      if (Math.abs(z - .32) < .02 || Math.abs(z - .22) < .02 || Math.abs(z - .12) < .02) return a > .06 && a < wide - .06 ? rgb(120, 110, 100) : rampOf([236, 226, 200])[3];
      return twTone(rampOf(k === 5 ? [236, 210, 150] : [236, 226, 200]), base + .4, ix, iy);
    });
  }
  pane([x - 1.6, y + .7, 2.35], [3.2, 0, 0], [0, -1.4, .45], twNorm(0, .45, 1.4), rShingle([140, 60, 50]));
  pane([x - 1.6, y + .7, 2.23], [3.2, 0, 0], [0, 0, .12], [0, 1, 0], (a, z, base, ix, iy) => twTone(rampOf(TW.timber), base - .3, ix, iy));
  sphere(x + 1.25, y + .3, 2.15, .12, LAMP_C, 'gloss'); glowSpots.push({ x: x + 1.25, y: y + .3, z: 2.15, c: 3, ph: 2 });
  castShadow(x, y, 2, 1.2);
  OBSTACLES.push({ kind: 'none', x, y, hx: 1.4, hy: .3, r: 1.4 });
}
// 마을 문: 돌 받침 위 두 기둥, 지붕 얹은 들보, 등불 간판, 양옆 말뚝 울타리
function buildGate(g) {
  const x = g.x, y = g.y, w = 3.3, h = 3.7;
  for (const s of [-1, 1]) {
    const py = y + s * w;
    cube(x - .4, py - .4, 0, x + .4, py + .4, .5, (f, a, z, base, ix, iy) => wStone()(a, z, base, ix, iy));
    capsule([x, py, .5], [x, py, h + .3], .2, .18, () => [120, 84, 52], 'wood');
    castShadow(x, py, h, .25);
    OBSTACLES.push({ kind: 'none', x, y: py, r: .45 });
    // 말뚝 울타리
    for (let k = 1; k <= 6; k++) { const yy = py + s * k * .42, hh = 1.6 + hash(k, s) * .3; capsule([x, yy, 0], [x, yy, hh], .13, .1, () => k & 1 ? [124, 92, 60] : [140, 104, 66], 'wood'); sphere(x, yy, hh + .05, .1, [150, 116, 76], 'wood'); castShadow(x, yy, hh * .6, .14); OBSTACLES.push({ kind: 'none', x, y: yy, r: .25 }); }
  }
  // 들보 + 작은 지붕
  cube(x - .22, y - w - .5, h, x + .22, y + w + .5, h + .32, (f, a, z, base, ix, iy) => twTone(rampOf([110, 76, 48]), base - .1 + (hash(Math.floor(a / .3), f) - .5) * .4, ix, iy));
  const R = rShingle([150, 82, 60]);
  pane([x + .75, y - w - .8, h + .3], [0, 2 * w + 1.6, 0], [-.75, 0, .55], twNorm(.55, 0, .75), R);
  pane([x - .75, y - w - .8, h + .3], [0, 2 * w + 1.6, 0], [.75, 0, .55], twNorm(-.55, 0, .75), R);
  pane([x - .75, y + w + .8, h + .3], [1.5, 0, 0], [0, 0, .55], [0, 1, 0], (a, z, base, ix, iy) => z <= .55 * (1 - Math.abs(a - .75) / .75) + .02 ? twTone(rampOf(TW.timber), base - .2, ix, iy) : 0);
  // 간판 (사슬 둘에 매단 판: 등불 그림)
  for (const s of [-1, 1]) capsule([x + .05, y + s * .55, h], [x + .05, y + s * .55, h - .5], .015, .015, () => TW.iron, 'solid');
  pane([x + .06, y + .75, h - 1.05], [0, -1.5, 0], [0, 0, .58], [1, 0, 0], (a, z, base, ix, iy) => FEAT.sign({ a0: 0, a1: 1.5, z0: 0, z1: .58, icon: 'gate', c: [180, 130, 80] }, a, z, base + 1, ix, iy));
  pane([x + .06, y - .75, h - 1.05], [0, 1.5, 0], [0, 0, .58], [0, 1, 0], (a, z, base, ix, iy) => twTone(rampOf([150, 106, 66]), base, ix, iy));
  // 기둥에 매단 등
  for (const s of [-1, 1]) { const ly = y + s * (w - .35), lx = x - .3; capsule([x - .15, ly, h - .3], [lx, ly, h - .3], .02, .02, () => TW.iron, 'solid'); sphere(lx, ly, h - .55, .13, LAMP_C, 'gloss'); glowSpots.push({ x: lx, y: ly, z: h - .55, c: 3, ph: s }); }
}
// 텃밭: 이랑 위 배추·당근 잎, 허수아비, 건초 더미, 닭장
function buildField(Q) {
  const cx = Q.x, cy = Q.y;
  for (let r = -3; r <= 3; r++) for (let k = -4; k <= 4; k++) {
    const x = cx + k * .62 + (r & 1) * .2, y = cy + r * .95; if (Math.hypot(x - cx, y - cy) > Q.fr - .6) continue;
    if ((r + 4) % 3 === 0) { sphere(x, y, .18, .2, [110, 170, 90], 'rough'); sphere(x, y, .3, .12, [150, 200, 110], 'rough'); }
    else for (let j = 0; j < 3; j++) capsule([x, y, 0], [x + (j - 1) * .08, y + .02, .28], .03, .01, () => [90, 160, 70], 'solid');
  }
  { const x = cx + .6, y = cy - .4; capsule([x, y, 0], [x, y, 2], .05, .05, () => TW.timber, 'wood'); capsule([x - .6, y, 1.45], [x + .6, y, 1.45], .04, .04, () => TW.timber, 'wood'); capsule([x, y, 1.05], [x, y, 1.6], .25, .22, () => [170, 90, 70], 'rough'); sphere(x, y, 1.85, .18, TW.straw, 'rough'); capsule([x - .26, y, 1.97], [x + .26, y, 1.97], .14, .04, () => [120, 90, 60], 'rough'); castShadow(x, y, 1.2, .3); }
  { const x = cx - 4.2, y = cy - 2.6; capsule([x - .5, y, .45], [x + .5, y, .45], .45, .45, () => TW.straw, 'rough'); sphere(x + .2, y - .1, .95, .35, TW.straw, 'rough'); castShadow(x, y, .7, .8); OBSTACLES.push({ kind: 'none', x, y, r: .8 }); }
  { const x = cx + 4.4, y = cy - 3.4, o = { x, y, ha: .9, hb: .7, h: .9, front: '+y' };   // 닭장
    gableHouse(o, plinth(wPlank({ c: [170, 130, 84] }), .1), wPlank({ c: [170, 130, 84] }), rShingle([168, 74, 52]), { rh: .6, ob: .2, oa: .15 }); houseObstacle(o, .05); }
  fence([cx - 5.2, cy + 4.4], [cx + 4.8, cy + 4.4], { h: .7, step: .9, skip: (x) => Math.abs(x - cx) < .7 });
}
// 광장 둘레의 꽃 화분·긴 의자, 거리 등
function plazaDeco() {
  const P = MAP.plaza, B = MAP.buildings;
  for (const [ang, kind] of [[-92, 'bench'], [-70, 'pot'], [-112, 'pot'], [102, 'bench'], [122, 'pot'], [-160, 'bench']]) {
    const a = ang / 180 * Math.PI, x = P.x + Math.cos(a) * (P.r - .6), y = P.y + Math.sin(a) * (P.r - .6);
    if (kind === 'bench') bench(x, y, Math.abs(Math.sin(a)) > .6);
    else { cube(x - .45, y - .45, 0, x + .45, y + .45, .5, (f, a2, z, base, ix, iy) => wStone({ c: TW.stoneW })(a2, z, base, ix, iy)); flowers(x, y, .35, 8, (x * 7) | 0); bush(x, y, .3, [80, 130, 66]); OBSTACLES.push({ kind: 'none', x, y, r: .55 }); }
  }
  // 거리 등: 길 가장자리에
  for (const [x, y, sx, sy] of [[44, -.4, .3, -.3], [41.4, 4.6, .3, -.3], [49.3, -9.2, -.3, -.3], [46.2, -14.4, -.3, -.3], [64.4, -7.7, .3, -.3], [68.5, -12.6, .3, -.3], [70.5, -.8, .3, -.3], [78.5, -.7, .3, -.3], [60.5, 9.9, .3, -.3], [47.6, 9.3, .3, -.3], [52.6, -17.6, .3, -.3], [62.6, -16.6, .3, -.3], [31.6, -9.4, .3, -.3], [31.4, 10.7, .3, -.3]]) lampPost(x, y, 2.5, [sx, sy]);
  // 장터 깃발 줄·노점·수레
  const M = MAP.quarters.find(q => q.id === 'market');
  if (M) {
    const BC = [[220, 70, 60], [250, 210, 90], [80, 140, 220], [100, 190, 110], [236, 236, 236]];
    const pl = [[M.x - 6.3, M.y - 2.2], [M.x + 6, M.y - 1.6], [M.x - 5.4, M.y + 3.6], [M.x + 5.2, M.y + 4]];
    for (const [x, y] of pl) { capsule([x, y, 0], [x, y, 3.2], .06, .05, () => TW.timber, 'wood'); sphere(x, y, 3.25, .08, TW.gold, 'gloss'); castShadow(x, y, 2, .1); OBSTACLES.push({ kind: 'none', x, y, r: .25 }); }
    bunting([pl[0][0], pl[0][1], 3.05], [pl[1][0], pl[1][1], 3.05], .55, BC);
    bunting([pl[2][0], pl[2][1], 3.05], [pl[3][0], pl[3][1], 3.05], .55, BC);
    bunting([pl[0][0], pl[0][1], 2.9], [pl[3][0], pl[3][1], 2.9], .7, BC);
    stall(M.x - 4.3, M.y + .6, [80, 150, 90], [240, 236, 220], [[220, 60, 50], [250, 190, 60], [120, 190, 80]], 1);
    stall(M.x + 4.3, M.y + 1.2, [230, 180, 60], [70, 100, 170], [[236, 220, 160], [200, 120, 60], [150, 90, 180]], 4);
    handcart(M.x + 1.6, M.y + 4.3, -.4);
    barrel(M.x - 5.6, M.y + 2.4); barrel(M.x - 5.1, M.y + 3.0, 0, .26, .7);
  }
}
function buildHouse(o) {
  if (!o.kind) o = galleryHouse(o);   // 도감: { type, x, y }만 오면 작게
  if (o.kind === 'barn') bBarn(o); else if (o.kind === 'shop') bShop(o); else if (o.kind === 'smithy') bSmithy(o); else if (o.kind === 'home') bHome(o);
  else if (o.kind === 'tent') bTent(o); else if (o.kind === 'shed') bShed(o); else if (o.kind === 'board') bBoard(o); else if (o.kind === 'mill') bMill(o);
}
function galleryHouse(b) {
  const g = { shop: { kind: 'shop', ha: 3.1, hb: 2.1, h: 4.4 }, smith: { kind: 'smithy', ha: 3, hb: 2.2, h: 3.2 }, stash: { kind: 'barn', ha: 3, hb: 2.2, h: 3 }, luck: { kind: 'tent', r: 1.9, h: 3.8 }, quest: { kind: 'board' }, trainer: { kind: 'shed', ha: 2, hb: 1.3, h: 2.4, front: '+x' } }[b.type] || { kind: 'home', ha: 2.2, hb: 1.8, h: 2.4 };
  return { front: '+y', ...g, x: b.x, y: b.y, id: b.type };
}
function buildTown() {
  const ob0 = OBSTACLES.length;
  TOWN_SMOKE = []; TOWN_FORGE = null; TOWN_CANDLES = []; TOWN_BALL = null; TOWN_LAMPS = []; TOWN_SIGNS = []; TOWN_WHEEL = null; TOWN_HIVES = [];
  for (const o of MAP.houses || []) buildHouse(o);
  const luck = (MAP.houses || []).find(o => o.kind === 'tent'); if (luck) luckYard(luck);
  const yard = (MAP.quarters || []).find(q => q.id === 'yard'); if (yard) trainYard(yard);
  const field = (MAP.quarters || []).find(q => q.id === 'field'); if (field) buildField(field);
  if (MAP.gate) buildGate(MAP.gate);
  buildWell(MAP.well);
  if (MAP.beacon) buildBeacon(MAP.beacon);
  buildPier();
  plazaDeco();
  dockDeco();
  if (MAP.gaps && MAP.gaps.length) brookDeco();   // 남쪽 개울가 (12/7)
  if (MAP.hunter && window.DN && DN.buildHunter) DN.buildHunter(MAP.hunter);   // 해적 사냥선 (검은 돛 바다로 가는 배, dungeon.js)
  townTrees();
  townWalk(ob0);
}
// 지으면서 놓은 소품(등·의자·노점·과녁·울타리 말뚝…)도 막히게: 걷는 격자는 그 전에 만들어졌으니 새로 생긴 막힘만 둘레 칸에 더해요
function townWalk(from) {
  for (let n = from; n < OBSTACLES.length; n++) {
    const o = OBSTACLES[n]; if (o.pass) continue;
    const ex = (o.hx || o.r) + 2, ey = (o.hy || o.r) + 2;
    const i0 = Math.max(0, Math.floor((o.x - ex - GB.x0) / GRID)), i1 = Math.min(GW - 1, Math.ceil((o.x + ex - GB.x0) / GRID));
    const j0 = Math.max(0, Math.floor((o.y - ey - GB.y0) / GRID)), j1 = Math.min(GH - 1, Math.ceil((o.y + ey - GB.y0) / GRID));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = GB.x0 + i * GRID, y = GB.y0 + j * GRID, k = j * GW + i, v = o.hx ? obRect(o, x, y) : o.r - Math.hypot(x - o.x, y - o.y);
      if (v > walkGrid[k]) walkGrid[k] = v;
    }
  }
}
function dockDeco() {
  crane(29.4, -5.6);
  netRack([29.2, -14.6], [29.2, -11.4]);
  for (const [x, y] of [[28.6, -1.4], [28.9, 2.2]]) { capsule([x, y, 0], [x, y, .6], .16, .14, () => [90, 80, 72], 'solid'); castShadow(x, y, .4, .2); OBSTACLES.push({ kind: 'none', x, y, r: .25, pass: true }); }   // 배 매는 말뚝
  for (let k = 0; k < 3; k++) crate(30.2 + (k % 2) * .7, 1 + Math.floor(k / 2) * .1, k === 2 ? .62 : 0, .6);
  barrel(31.3, 2.1); barrel(30.8, -2.6, 0, .28, .74);
  buildBoat(26.4, -21.5, -.9, .1);   // 뭍에 올려 둔 작은 배
}
// 마을 나무는 흔들리지 않게 구워 둬요: 잎을 매 프레임 다시 그리면(drawLeaves) 마을에서만 5ms 넘게 더 들어서. 잎 그림자도 한 번만
function townTree(x, y, s, n, seed, pal) {
  const n0 = leaves.length; growTree(x, y, s, n, seed, pal);
  const added = leaves.splice(n0); castShadow.inner = true;
  for (const l of added) { const px = l.pixels; for (let n = 0; n < px.length; n += 4) { const i = px[n + 1] * W + px[n]; if (px[n + 2] > zb[i]) { zb[i] = px[n + 2]; pix[i] = px[n + 3]; ground[i] = 0; } } }   // 잎 공(capture)을 그 자리에 찍어요
  for (let k = 0; k < added.length; k += 3) { const l = added[k]; castShadow(l.x, l.y, l.z, l.r); }
  castShadow.inner = false;
}
function townTrees() {   // 마을 안 나무: 늘 가리는 일 없는 북쪽·서쪽 가장자리에만
  for (const [x, y, s, sd] of [[50.5, -27, .95, 3], [66.5, -29.5, 1, 5], [77.5, -13.5, .85, 9], [86.5, -9.5, 1, 11], [38, -27.5, .9, 13], [27.6, -26.6, .8, 17]]) {
    townTree(x, y, s, 340, sd);
    OBSTACLES.push({ kind: 'none', x, y, r: .5 });
  }
}
function buildWell(w) {
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; sphere(w.x + Math.cos(a) * .6, w.y + Math.sin(a) * .6, .3, .2, [138, 134, 128], 'rough'); }
  sphere(w.x, w.y, .3, .42, [30, 52, 76], 'solid');
  capsule([w.x - .6, w.y, 0], [w.x - .6, w.y, 1.5], .05, .05, () => WOOD_DARK, 'solid');
  capsule([w.x + .6, w.y, 0], [w.x + .6, w.y, 1.5], .05, .05, () => WOOD_DARK, 'solid');
  for (let t = -.75; t <= .75; t += .1) capsule([w.x + t, w.y, 1.5], [w.x + t, w.y - .35, 1.3], .07, .07, () => [168, 70, 56], 'solid');
  capsule([w.x - .55, w.y, 1.2], [w.x + .55, w.y, 1.2], .05, .05, () => WOOD, 'wood');
  capsule([w.x + .1, w.y, 1.18], [w.x + .1, w.y, .7], .01, .01, () => TW.rope, 'solid'); capsule([w.x + .1, w.y, .55], [w.x + .1, w.y, .72], .09, .08, () => WOOD, 'wood');
  castShadow(w.x, w.y, .8, .7);
}
function buildPier() {   // the pier posts, a lantern at its end, and the moored boat
  const P = MAP.pier;
  for (let x = P.x0 + .3; x < P.x1; x += 1.4) for (const y of [P.y0, P.y1]) capsule([x, y, -.3], [x, y, .35], .09, .09, () => WOOD_DARK, 'solid');
  { const x = P.x0 + .3, y = P.y0; capsule([x, y, .3], [x, y, 2.1], .06, .05, () => WOOD_DARK, 'solid'); capsule([x, y, 2], [x + .35, y - .1, 2.05], .03, .03, () => TW.iron, 'solid'); sphere(x + .35, y - .1, 1.85, .13, LAMP_C, 'gloss'); glowSpots.push({ x: x + .35, y: y - .1, z: 1.85, c: 3, ph: 4 }); }
  buildBoat(P.x0 + 1.2, P.y1 + 1.4, 0);
}
function townObstacles() {
  // 집·소품의 막힘은 지을 때(buildTown) 넣으면 늦어요(걷는 격자가 먼저) — 여기서 모양만 미리
  for (const o of MAP.houses || []) {
    if (o.kind === 'tent') OBSTACLES.push({ kind: 'none', x: o.x, y: o.y, r: o.r + .1 });
    else if (o.kind === 'board') OBSTACLES.push({ kind: 'none', x: o.x, y: o.y, hx: 1.4, hy: .3, r: 1.4 });
    else houseObstacle(o);
    if (o.kind === 'mill' && o.wheel) OBSTACLES.push({ kind: 'none', x: o.wheel.x - .9, y: o.wheel.y + 1.3, r: 3.2, pass: true });   // 물레방아 둘레엔 덤불·고사리를 안 둬요(바퀴를 가려서). 물·집이라 원래 못 걷는 자리
  }
  const sm = (MAP.houses || []).find(o => o.kind === 'smithy');
  if (sm) { const F = frameOf(sm), P0 = F.L(sm.ha - .25, sm.hb - 2.0), P1 = F.L(sm.ha + 1.55, sm.hb + .35); OBSTACLES.push({ kind: 'none', x: (P0[0] + P1[0]) / 2, y: (P0[1] + P1[1]) / 2, hx: Math.abs(P1[0] - P0[0]) / 2 + .1, hy: Math.abs(P1[1] - P0[1]) / 2 + .1, r: 1.6 }); }
  const smith = (MAP.buildings || []).find(b => b.type === 'smith');
  if (smith && smith.anvil) OBSTACLES.push({ kind: 'none', x: smith.anvil.x, y: smith.anvil.y, r: .5 }, { kind: 'none', x: smith.anvil.x + 1.9, y: smith.anvil.y - .2, hx: .6, hy: .35, r: .7 });
  OBSTACLES.push({ kind: 'none', x: MAP.well.x, y: MAP.well.y, r: .85 });
  for (const [x, y] of yardSpots()) OBSTACLES.push({ kind: 'none', x, y, r: .3 });   // 수련장 허수아비 기둥
  for (const d of MAP.drills || []) {   // 수련생 (12/7): 서는 자리·말뚝·과녁
    if (d.kind === 'pell') OBSTACLES.push({ kind: 'none', x: d.x, y: d.y, r: .38 }, { kind: 'none', x: d.px, y: d.py, r: .3 });
    else if (d.kind === 'spar') for (const q of [d.a, d.b]) OBSTACLES.push({ kind: 'none', x: q[0], y: q[1], r: .42 });
    else if (d.kind === 'bow') { OBSTACLES.push({ kind: 'none', x: d.x, y: d.y, r: .38 }); for (const [x, y] of d.butts) OBSTACLES.push({ kind: 'none', x, y, r: .55 }); }
  }
  if (MAP.beacon) OBSTACLES.push({ kind: 'none', x: MAP.beacon.x, y: MAP.beacon.y, r: 1 });
  if (MAP.rift) for (const u of [-1.45, 0, 1.45]) { const [x, y] = riftAt(MAP.rift, u, 0); OBSTACLES.push({ kind: 'none', x, y, r: u ? .4 : .6 }); }   // 균열 입구: 선돌 둘과 틈
  if (MAP.gate) for (const s of [-1, 1]) { OBSTACLES.push({ kind: 'none', x: MAP.gate.x, y: MAP.gate.y + s * 3.3, r: .45 }); for (let k = 1; k <= 6; k++) OBSTACLES.push({ kind: 'none', x: MAP.gate.x, y: MAP.gate.y + s * (3.3 + k * .42), r: .25 }); }
}

/* ---------- 바닥 ---------- */
const TG = {
  cob: [[96, 90, 86], [124, 116, 108], [146, 138, 126], [166, 158, 144], [186, 178, 162]],
  brick: [[118, 58, 44], [150, 78, 56], [176, 98, 70], [198, 122, 88], [214, 148, 110]],
  cinder: [[34, 30, 32], [52, 46, 46], [70, 62, 60], [90, 80, 74], [112, 100, 90]],
  sand: [[150, 124, 88], [180, 152, 108], [204, 178, 128], [222, 198, 148], [236, 218, 172]],
  moss: [[38, 46, 50], [52, 64, 62], [66, 82, 72], [84, 102, 84], [104, 120, 96]],
  soil: [[62, 44, 34], [82, 58, 42], [104, 74, 52], [124, 92, 64], [146, 112, 80]],
  plank: [[70, 52, 40], [110, 80, 54], [136, 100, 66], [156, 118, 78], [176, 138, 94]],
  earth: [[92, 74, 56], [120, 96, 70], [146, 120, 88], [168, 142, 104], [188, 166, 128]],
  flour: [[168, 160, 146], [194, 188, 174], [214, 208, 194], [230, 226, 212], [244, 242, 232]],
};
const tgPick = (R, v, ix, iy) => { const k = Math.floor(v + (bayerAt(ix, iy) - .5) * .7); return rgb(...R[k < 0 ? 0 : k > 4 ? 4 : k]); };
function townGround(x, y, ix, iy, i, d, fine) {
  if (d >= .3) return 0;
  const M = MAP, P = M.plaza;
  // 강가 널빤지 (강 따라 길게)
  const q = M.quay; if (q && y > q.y0 && y < q.y1 && !onPier(x, y)) {
    const wl = waterLine(y), e = x - wl - .7;
    if (e > -.05 && e < q.w + (noise(y * .4, 3) - .5) * .8) {
      kinds[i] = KIND_FLOOR;
      const b = Math.floor((x - wl) * 2.6), seg = Math.floor((y + b * 1.37) / 2.6), fy = (y + b * 1.37) / 2.6 - seg, fb = (x - wl) * 2.6 - b;
      if (fb < .1 || fy < .025) return rgb(...TG.plank[0]);
      if (Math.abs(fy - .5) < .03 && Math.abs(fb - .5) < .12 && fine > .5) return rgb(60, 56, 60);   // 못
      return tgPick(TG.plank, 2.2 + (hash(b, seg) - .5) * 1.2 + (noise(x * 1.5, y * 8) - .5) * .9, ix, iy);
    }
  }
  if (P && Math.hypot(x - P.x, y - P.y) < P.r + (noise(x * .6, y * .6) - .5) * 2.2) return 0;   // 광장: 원래 돌바닥
  for (const Q of M.quarters || []) {
    if (!Q.floor) continue;
    const r = Math.hypot(x - Q.x, y - Q.y), edge = Q.fr + (noise(x * .7 + Q.x, y * .7) - .5) * 1.5;
    if (r < edge) return FLOORS[Q.floor](x, y, ix, iy, i, fine, Q, edge - r);
  }
  if (d < 0 && pathDistFast(x, y) < 1.55 + (noise(x * 1.3, y * 1.3) - .5) * .7) return FLOORS.cob(x, y, ix, iy, i, fine);
  return 0;
}
const FLOORS = {
  cob(x, y, ix, iy, i, fine) {   // 자갈길: 엇갈린 줄의 둥근 돌, 사이는 흙
    kinds[i] = KIND_FLOOR;
    const ry = y * 2.5, row = Math.floor(ry), fy = ry - row, rx = x * 2.1 + (row & 1) * .5 + hash(row, 4) * .3, col = Math.floor(rx), fx = rx - col;
    const dd = Math.hypot((fx - .5) * 1.1, (fy - .5) * 1.25);
    if (dd > .5 + (hash(col, row) - .5) * .12) return fine > .6 ? rgb(...TG.cob[0]) : rgb(102, 84, 66);
    return tgPick(TG.cob, 2.2 + (hash(col, row) - .5) * 1.4 + (.3 - fy) * 1.2 + (.5 - fx) * .5, ix, iy);
  },
  brick(x, y, ix, iy, i, fine, Q) {   // 장터: 바구니 짜기 벽돌 (칸마다 결이 엇갈림), 가운데 원 무늬
    kinds[i] = KIND_FLOOR;
    const rc = Math.hypot(x - Q.x, y - Q.y);
    if (Math.abs(rc - 2.2) < .14 || Math.abs(rc - 2.6) < .08) return tgPick(TG.cob, 2.6 + (fine - .5), ix, iy);
    if (rc < 2.2) { const a = Math.atan2(y - Q.y, x - Q.x), ring = Math.floor(rc / .42), k = Math.floor((a + 4) * (ring + 2) * .9); const fr = rc / .42 - ring; if (fr < .14) return rgb(...TG.brick[0]); return tgPick(TG.cob, 2.3 + (hash(ring, k) - .5) * 1.3, ix, iy); }
    const cx = Math.floor(x / .9), cy = Math.floor(y / .9), fx = x / .9 - cx, fy = y / .9 - cy, along = (cx + cy) & 1;
    const u = along ? fx : fy, v = along ? fy : fx, bi = Math.floor(v * 2), fv = v * 2 - bi;
    if (fv < .1 || u < .05) return rgb(...TG.brick[0]);
    return tgPick(TG.brick, 2.4 + (hash(cx * 2 + bi, cy) - .5) * 1.3 + (fv > .8 ? -.4 : 0), ix, iy);
  },
  cinder(x, y, ix, iy, i, fine, Q, inside) {   // 대장간 마당: 검은 숯 자갈, 녹물 얼룩, 화덕 앞은 붉은 기
    kinds[i] = KIND_DIRT;
    if (fine > .96) return rgb(24, 22, 26);
    if (fine < .025) return rgb(150, 84, 50);
    const F = TOWN_FORGE_AT(), w = F ? Math.max(0, 1 - Math.hypot(x - F[0], y - F[1]) / 3.2) : 0;
    const c = tgPick(TG.cinder, 2 + (noise(x * 3, y * 3) - .5) * 1.6 + (fine - .5) * .8 + Math.min(1, inside * .6) * .4, ix, iy);
    return w > 0 && bayerAt(ix, iy) < w * .45 ? rgb(Math.min(255, (c & 255) + 50), (c >> 8 & 255) + 14, (c >> 16 & 255)) : c;
  },
  sand(x, y, ix, iy, i, fine, Q) {   // 수련장: 다진 모래에 갈퀴 자국, 발자국
    kinds[i] = KIND_DIRT;
    const rake = Math.sin(Math.hypot(x - Q.x, y - Q.y) * 7 + noise(x * .8, y * .8) * 3);
    const foot = noise(x * 2.4 + 7, y * 2.4) > .72 && hash(Math.floor(x * 3), Math.floor(y * 3)) > .55;
    return tgPick(TG.sand, 2.4 + (rake > .75 ? -.7 : 0) + (foot ? -.9 : 0) + (fine - .5) * .6 + (noise(x * .5, y * .5) - .5) * .6, ix, iy);
  },
  moss(x, y, ix, iy, i, fine, Q) {   // 점술 숲: 보랏빛 도는 이끼, 꽃잎, 디딤돌, 천막 앞 별무늬 깔개
    const t = MAP.houses.find(h => h.kind === 'tent'), lk = MAP.buildings.find(b => b.type === 'luck');
    if (t && lk) {
      const rx = t.x + 2.55, ry = t.y + .9, rr = Math.hypot(x - rx, y - ry);
      if (rr < 1.55) {   // 별 깔개
        kinds[i] = KIND_FLOOR;
        const a = Math.atan2(y - ry, x - rx), star = .55 + .45 * Math.pow(Math.abs(Math.cos(a * 2.5)), 6);
        if (rr > 1.42) return rgb(214, 170, 80);
        if (rr > 1.3) return bayerAt(ix, iy) < .5 ? rgb(120, 60, 150) : rgb(98, 46, 128);
        if (rr < star * 1.05 && rr > star * 1.05 - .12) return rgb(236, 196, 100);
        return rr < star * 1.05 ? (bayerAt(ix, iy) < .3 ? rgb(84, 40, 116) : rgb(70, 32, 100)) : (bayerAt(ix, iy) < .5 ? rgb(56, 26, 84) : rgb(48, 22, 72));
      }
      // 디딤돌: 천막에서 광장 쪽으로
      for (let k = 0; k < 5; k++) { const sx = t.x + 3.4 + k * 1.15, sy = t.y - .4 - k * 1.05, sr = Math.hypot((x - sx) * 1.1, y - sy); if (sr < .42 + hash(k, 2) * .08) { kinds[i] = KIND_FLOOR; return tgPick([[90, 84, 100], [116, 110, 124], [140, 134, 148], [160, 154, 166], [180, 176, 186]], 2.6 - sr * 2 + (fine - .5) * .6, ix, iy); } }
    }
    kinds[i] = KIND_GRASS;
    if (fine > .965) return rgb(200, 130, 236);
    if (fine > .945) return rgb(240, 196, 250);
    return tgPick(TG.moss, 2 + (noise(x * 1.6, y * 1.6) - .5) * 1.6 + (fine - .5) * .7, ix, iy);
  },
  mill(x, y, ix, iy, i, fine, Q) {   // 방앗간 마당 (12/7): 다져진 흙, 흩어진 지푸라기, 문 앞은 밀가루가 묻어 허옇게, 수레바퀴 자국
    kinds[i] = KIND_DIRT;
    const M = MAP.houses.find(h => h.kind === 'mill');
    if (fine > .968 && hash(ix >> 1, iy) > .35) return rgb(220, 194, 118);   // 지푸라기
    const fl = M ? Math.max(0, 1 - Math.hypot((x - M.x - M.ha - .7) * 1.1, (y - M.y - .2) * .75) / 2.3) : 0;
    if (fl > 0 && bayerAt(ix, iy) < fl * .6) return tgPick(TG.flour, 2.4 + (fine - .5) * .9, ix, iy);
    const rut = Math.abs(((x * .55 - y + 40) % 1.6 + 1.6) % 1.6 - .8) < .06 && noise(x * .4, y * .4) > .42;
    return tgPick(TG.earth, 2.1 + (noise(x * 2.2, y * 2.2) - .5) * 1.1 + (fine - .5) * .7 - (rut ? .9 : 0), ix, iy);
  },
  meadow(x, y, ix, iy, i, fine, Q) {   // 개울 건너 풀밭 (12/7): 밝은 풀에 토끼풀·미나리아재비·패랭이 점, 사람이 다녀 닳은 흙길
    if (pathDistFast(x, y) < .58 + (noise(x * 1.4, y * 1.4) - .5) * .5) {
      kinds[i] = KIND_DIRT;
      if (fine > .97) return rgb(...GRASS[2]);
      return tgPick(TG.earth, 2.1 + (noise(x * 3, y * 3) - .5) * 1.1 + (fine - .5) * .6, ix, iy);
    }
    kinds[i] = KIND_GRASS;
    if (fine > .972) return rgb(...[[250, 246, 230], [250, 214, 80], [236, 132, 168], [186, 156, 236]][(hash(ix >> 1, iy >> 1) * 4) | 0]);
    const t = noise(x * .8, y * .8) * 1.05 + (fine - .5) * .5 + .22 + (noise(x * .13 + 40, y * .13) - .5) * .4;
    return rgb(...GRASS[clamp(Math.floor(t * 4.2), 1, 4)]);
  },
  field(x, y, ix, iy, i, fine, Q) {   // 텃밭: 이랑과 고랑
    kinds[i] = KIND_DIRT;
    const ridge = Math.cos((y - Q.y) / .95 * 6.283);
    return tgPick(TG.soil, 2 + ridge * .9 + (fine - .5) * .6 + (noise(x * 2, y * 2) - .5) * .5, ix, iy);
  },
};
const TOWN_FORGE_AT = () => { const s = MAP.houses && MAP.houses.find(o => o.kind === 'smithy'); if (!s) return null; const F = frameOf(s); return F.L(s.ha + .65, s.hb + .6); };

/* ---------- 매 프레임: 굴뚝 연기, 화덕 불빛·불티, 수정 구슬, 촛불, 반딧불 ---------- */
const SMOKE_C = [rgb(222, 220, 226), rgb(184, 182, 192), rgb(140, 138, 152)];
function drawTownLife() {
  if (!MAP.town) return;
  const t = STILL ? 0 : G.time, pts = [[], [], []];
  for (const s of TOWN_SMOKE) {
    const q0 = project(s.x, s.y, s.z);
    if (q0.sx < clipX0 - 40 || q0.sx > clipX1 + 60 || q0.sy < clipY0 - 10 || q0.sy > clipY1 + 120) continue;
    const big = s.k > .8, n = big ? 11 : 7;
    for (let k = 0; k < n; k++) {
      const u = ((t * (big ? .32 : .22) + k / n) % 1), x = s.x + u * u * (big ? 2.6 : 1.6) + Math.sin(t * .7 + k * 2.1) * .2 * u, y = s.y - u * .6, z = s.z + u * (big ? 3.6 : 2.4);
      const q = project(x, y, z), r = ((big ? 3 : 2) + u * (big ? 9 : 6)) | 0, fade = Math.min(1, (1 - u) * 1.6) * (big ? .9 : .75);
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const dd = (dx * dx + dy * dy) / (r * r); if (dd > 1) continue;
        const px = (q.sx | 0) + dx, py = (q.sy | 0) + dy; if (px < clipX0 || py < clipY0 || px > clipX1 || py > clipY1) continue;
        if (bayerAt(px, py) > fade * (1 - dd * .7)) continue;
        if (zb[py * W + px] > q.d) continue;
        pts[dy < -r * .3 ? 0 : dd > .6 ? 2 : 1].push([px, py]);
      }
    }
  }
  drawDots(pts[0], SMOKE_C[0]); drawDots(pts[1], SMOKE_C[1]); drawDots(pts[2], SMOKE_C[2]);
  // 화덕: 아가리 앞 바닥이 일렁이고, 가끔 불티
  const F = TOWN_FORGE;
  if (F) {
    const fa = TOWN_FORGE_AT(), c0 = project(fa[0], fa[1], 0), GR = 22, fl = .8 + .2 * Math.sin(t * 9) * Math.sin(t * 5.3);
    if (!(c0.sx < clipX0 - GR || c0.sx > clipX1 + GR || c0.sy < clipY0 - GR || c0.sy > clipY1 + GR)) {
      for (let iy = Math.max(clipY0, (c0.sy - GR * .6) | 0); iy < Math.min(clipY1, c0.sy + GR * .6); iy++) for (let ix = Math.max(clipX0, (c0.sx - GR) | 0); ix < Math.min(clipX1, c0.sx + GR); ix++) {
        const d = Math.hypot((ix - c0.sx) / GR, (iy - c0.sy) / (GR * .6)); if (d >= 1) continue;
        const i = iy * W + ix; if (zb[i] !== groundZ[i]) continue;
        if (bayerAt(ix, iy) < (1 - d) * .45 * fl) { const cc = pix[i]; pix[i] = rgb(Math.min(255, (cc & 255) + 54), Math.min(255, ((cc >> 8) & 255) + 22), ((cc >> 16) & 255) * .9); }
      }
      if (!STILL && Math.random() < .25) G.sparks.push({ x: F.x + (Math.random() - .5) * .5, y: F.y + .1, z: .7, vx: (Math.random() - .5) * .8, vy: .3 + Math.random() * .6, vz: 1.2 + Math.random() * 1.6, t: 0, life: .5 + Math.random() * .4, color: Math.random() < .5 ? [255, 200, 90] : [255, 130, 50], small: true });
    }
  }
  // 수정 구슬: 천막 안·탁자 위, 숨 쉬듯 빛이 바뀜
  if (TOWN_BALL) for (const b of [TOWN_BALL, TOWN_BALL.out]) {
    if (!b) continue;
    const q = project(b.x, b.y, b.z); if (q.sx < clipX0 - 20 || q.sx > clipX1 + 20 || q.sy < clipY0 - 20 || q.sy > clipY1 + 20) continue;
    const k = (Math.sin(t * 1.7 + b.x) + 1) / 2;
    sphere(b.x, b.y, b.z, b.r, k > .5 ? [190, 150, 255] : [140, 200, 255], 'gloss');
    sphere(b.x - .04, b.y - .04, b.z + .05, b.r * .35, [255, 255, 255], 'gloss');
    const pts2 = []; for (let n = 0; n < 10; n++) { const a = n / 10 * 6.283 + t * .8, rr = 5 + k * 3; pts2.push([q.sx + Math.cos(a) * rr, q.sy + Math.sin(a) * rr * .8]); }
    if (Math.floor(t * 4) % 2) drawDots(pts2, rgb(214, 190, 255));
  }
  // 촛불·등 줄
  { const fl = [], hot = []; for (const c of TOWN_CANDLES) { const q = project(c.x, c.y, c.z); if (q.sx < clipX0 || q.sx > clipX1 || q.sy < clipY0 || q.sy > clipY1) continue; const j = Math.floor(t * 8 + c.x * 3) % 3; fl.push([q.sx | 0, (q.sy | 0) - 1], [q.sx | 0, (q.sy | 0) - 2 - (j === 0 ? 1 : 0)]); hot.push([q.sx | 0, q.sy | 0]); } drawDots(fl, rgb(255, 170, 70)); drawDots(hot, rgb(255, 240, 180)); }
  for (const l of TOWN_LAMPS) { const q = project(l.x, l.y, l.z); if (q.sx < clipX0 || q.sx > clipX1 || q.sy < clipY0 || q.sy > clipY1) continue; if (Math.sin(t * 2 + l.x * 3) > .2) drawDots([[q.sx - 2, q.sy], [q.sx + 2, q.sy], [q.sx, q.sy - 2], [q.sx, q.sy + 2]], rgb(...l.c)); }
  drawMillWheel(t); drawBrookLife(t);   // 남쪽 개울가 (12/7): 물레방아·물보라·오리·벌
  // 점술 숲: 보랏빛 반딧불이 천막 둘레를 떠돌아요
  const tent = MAP.houses && MAP.houses.find(h => h.kind === 'tent');
  if (tent && !STILL) {
    const c = project(tent.x, tent.y, 1);
    if (!(c.sx < clipX0 - 80 || c.sx > clipX1 + 80 || c.sy < clipY0 - 80 || c.sy > clipY1 + 80)) {
      const a = [], b = [];
      for (let k = 0; k < 22; k++) { const ang = hash(k, 1) * 6.283 + t * (.12 + hash(k, 2) * .2), rr = 2.6 + hash(k, 3) * 4.2, z = .6 + hash(k, 4) * 2.4 + Math.sin(t * .9 + k) * .4; if (Math.sin(t * 2.1 + k * 1.9) < -.2) continue; const q = project(tent.x + Math.cos(ang) * rr, tent.y + Math.sin(ang) * rr, z); (k % 3 ? a : b).push([q.sx | 0, q.sy | 0]); }
      drawDots(a, rgb(214, 170, 255)); drawDots(b, rgb(160, 230, 255));
    }
  }
}

/* ---------- 상점 주인·마을 사람 (매 프레임) ---------- */
const NPC_LOOK = {
  shop:  { shirt: [196, 120, 70], stripe: [170, 96, 56], legs: [80, 70, 64], skin: [232, 196, 160], hair: [120, 80, 50] },
  luck:  { shirt: [150, 100, 190], stripe: [110, 70, 150], legs: [60, 50, 70], skin: [220, 180, 150], hair: [40, 34, 40] },
  smith: { shirt: [110, 100, 96], stripe: [84, 76, 72], legs: [60, 52, 48], skin: [200, 150, 120], hair: [60, 46, 40] },
  stash: { shirt: [120, 150, 100], stripe: [96, 124, 80], legs: [90, 80, 60], skin: [236, 206, 170], hair: [200, 200, 190] },
  quest: { shirt: [70, 90, 140], stripe: [200, 170, 90], legs: [60, 56, 70], skin: [226, 190, 156], hair: [170, 70, 50] },
  trainer: { shirt: [60, 84, 120], stripe: [150, 200, 255], legs: [50, 46, 56], skin: [214, 170, 136], hair: [30, 28, 34] },
};
const FOLK_LOOK = [
  { shirt: [180, 150, 110], stripe: [140, 110, 80], legs: [70, 60, 56], skin: [230, 196, 160], hair: [90, 60, 40] },
  { shirt: [120, 70, 80], stripe: [200, 180, 150], legs: [60, 56, 64], skin: [210, 166, 130], hair: [200, 180, 140] },
  { shirt: [90, 120, 110], stripe: [70, 96, 88], legs: [80, 70, 60], skin: [236, 204, 170], hair: [40, 34, 30] },
  { shirt: [200, 190, 160], stripe: [150, 70, 60], legs: [70, 66, 80], skin: [226, 186, 150], hair: [150, 90, 50] },
];
/* ---------- 사람 몸으로 그리는 마을 사람 (12/7) ----------
   걷는 마을 사람·창고지기·수련생은 주인공과 같은 몸(game.js heroFigure)으로 그려요. 걸음도 주인공과 같은 식 —
   간 거리로 발 박자(gaitAdvance: 디딘 발은 땅에 박혀 미끄러지지 않음), 반대쪽 팔 흔들기(armSwingA), 들썩임·숨쉬기, 몸 스프링(smoothPose).
   figure 옷(shirt·stripe·legs·skin·hair)에 눈·신발·머리 모양을 더한 옷은 hfLook이 한 번 만들어 둬요 */
const hfLook = (L, o) => L._hf || (L._hf = Object.assign({ eyes: [26, 22, 28], boot: [104, 72, 48], bootMat: 'leather', mat: 'cloth', hairStyle: 0 }, L, o));
// 걷는 몸: 주인공 맨몸 걸음(heroPoseBase)과 같은 식. s는 사람마다 들고 다니는 상태(걸음 박자·몸 스프링), yaw는 가고 싶은 쪽
function npcWalkPose(s, x, y, yaw) {
  const now = G.time, dt = clamp(now - (s.t ?? now), 0, .1); s.t = now;
  const dx = s.x == null ? 0 : x - s.x, dy = s.y == null ? 0 : y - s.y, d = Math.hypot(dx, dy); s.x = x; s.y = y;
  if (s.fy == null) s.fy = yaw;
  if (dt > 0) {
    const go = d > 1e-3 && d < 1;   // 1칸 넘게 뛰었으면(화면 밖에 있다 돌아옴) 걸음 대신 자리만
    s.fy += clamp(angDiff(yaw, s.fy), -5 * dt, 5 * dt);   // 한 번에 휙 돌지 않게
    s.gaitV = lerp(s.gaitV || 0, go ? d / dt : 0, 1 - Math.pow(.002, dt));
    if (go) gaitAdvance(s, d, s.gaitV, dt, angDiff(Math.atan2(dy, dx), s.fy));
    s.gaitK = clamp((s.gaitK || 0) + (go ? dt * 9 : -dt * 7), 0, 1);
  }
  const g = s.walk || 0, K = s.gaitK || 0, br = Math.sin(now * 2.2 + (s.ph || 0)) * (1 - K), rk = s.runK ?? 0, gS = s.gaitS || 1;
  const c = Math.max(gaitFoot(g, 1, rk, gS).c, gaitFoot(g, -1, rk, gS).c);
  const sw = armSwingPhase(s, true), [aR, bR] = armSwingA(-sw, rk, 1), [aL, bL] = armSwingA(sw, rk, 1);
  return { crouch: .06 + K * .06 + K * (rk * .07 * c + (1 - rk) * .04 * (1 - c)) - br * .015, lean: K * (.08 + .14 * rk), stance: .16 * (1 - K),
    armR: lerp(.12, aR, K), armL: lerp(.1 + br * .02, aL, K), bendR: lerp(.22, bR, K), bendL: lerp(.2, bL, K),
    z: K * (rk * .08 * (1 - c) + (1 - rk) * .045 * c), gait: g, gaitK: K, runK: rk, gaitS: gS, stepRel: s.stepRel || 0,
    twist: sw * (.12 + .1 * rk) * K, twG: armSwingPhase(s) * (.12 + .1 * rk) * K, shift: .05 * K - br * .01, look: 0 };
}
// 몸 좌표 (heroFigure와 같은 식): 어깨 가운데에서 앞 f·오른쪽 s·위 z. D는 방향만
function bodyFrame(x, y, yaw, pose) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, cr = pose.crouch || 0, ln = pose.lean || 0;
  const hipZ = 1.28 - cr * .4, shA = -cr * .15 + (pose.shift || 0) + Math.sin(ln) * .95, shZ = hipZ + Math.cos(ln) * .95 + (pose.z || 0);
  return { L: (f, s, z) => [x + fx * (shA + f) + sx * s, y + fy * (shA + f) + sy * s, shZ + z], D: (f, s, z) => n3([fx * f + sx * s, fy * f + sy * s, z]), fx, fy, sx, sy };
}
const n3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const sstep = k => k * k * (3 - 2 * k);
// 열쇠 장면 사이를 부드럽게: keys = [[u, {…}], …] (u 0~1, 차례대로). 숫자·숫자 배열 칸을 섞어요
function kfAt(keys, u) {
  let i = 0; while (i < keys.length - 2 && u >= keys[i + 1][0]) i++;
  const [u0, A] = keys[i], [u1, B] = keys[i + 1], e = keys[i + 1][2] || sstep, k = e(clamp((u - u0) / ((u1 - u0) || 1), 0, 1)), o = {};
  for (const n in A) { const a = A[n], b = B[n] ?? a; o[n] = Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k); }
  return o;
}
const easeIn = k => k * k * k, easeOut = k => 1 - (1 - k) ** 3;
// 나무 칼: 손 h에서 방향 d로 (자루·코등이·날·칼끝)
function woodSword(h, d, L = 1.02) {
  d = n3(d); let u = n3([d[1], -d[0], 0]); if (!isFinite(u[0]) || Math.abs(d[2]) > .97) u = [1, 0, 0];
  const P = k => [h[0] + d[0] * k, h[1] + d[1] * k, h[2] + d[2] * k];
  dynamicAdd(P(-.17), P(.05), .04, .04, () => [70, 46, 34], 'leather');
  sphere(...P(-.19), .045, [120, 86, 54], 'wood');
  const g = P(.07); capsule([g[0] - u[0] * .13, g[1] - u[1] * .13, g[2]], [g[0] + u[0] * .13, g[1] + u[1] * .13, g[2]], .032, .032, () => [128, 92, 58], 'wood');
  dynamicAdd(P(.09), P(L), .062, .04, () => [138, 98, 60], 'wood');   // 짙은 참나무: 모래 바닥에서도 보이게
}
const hear = (x, y, R = 11) => { const P = G.player; if (!P || (window.Camp && Camp.on)) return 0; const d = Math.hypot(P.x - x, P.y - y); return d > R ? 0 : 1 - d / R; };
function chips(x, y, z, n, col = [196, 156, 104]) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; G.sparks.push({ x, y, z, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, vz: 1.2 + Math.random() * 2, t: 0, life: .35, color: col, small: true }); } }

/* ---------- 수련생 (12/7) ----------
   수련장 모래 마당에서 저마다 연습해요 (자리는 map.js MAP.drills): 말뚝 치기 둘(세로·사선·가로 베기를 돌아가며, 넷째마다 숨 고르기),
   대련 한 쌍(번갈아 치고 막기), 활쏘기 하나(화살통 → 시위 걸기 → 당겨 겨누기 → 쏘기, 과녁 둘을 번갈아, 꽂힌 화살은 마지막 셋씩).
   말을 걸 수는 없어요(MAP.buildings에 없음). 움직임은 모두 G.time으로 정해져 두 화면이 같아요 */
const TRAINEE_LOOK = [
  { shirt: [214, 202, 168], stripe: [196, 184, 150], legs: [84, 70, 60], skin: [232, 196, 160], hair: [96, 62, 40], belt: [96, 66, 40], tabard: [70, 100, 160], hairStyle: 0 },
  { shirt: [204, 194, 162], stripe: [186, 176, 144], legs: [70, 66, 78], skin: [204, 156, 120], hair: [30, 26, 30], belt: [96, 66, 40], tabard: [70, 100, 160], hairStyle: 1 },
  { shirt: [210, 198, 166], stripe: [192, 180, 148], legs: [78, 68, 60], skin: [236, 206, 174], hair: [196, 140, 70], belt: [110, 74, 44], tabard: [70, 100, 160], hairStyle: 2 },
  { shirt: [96, 108, 136], stripe: [84, 94, 120], legs: [60, 56, 64], skin: [220, 180, 146], hair: [60, 44, 36], belt: [110, 74, 44], knee: [120, 96, 70], hairStyle: 0 },
  { shirt: [108, 118, 78], stripe: [94, 104, 68], legs: [86, 72, 54], skin: [226, 190, 154], hair: [140, 70, 40], belt: [96, 66, 40], cuff: [120, 82, 50], hairStyle: 2 },
];
const TRAINEE_S = [];   // drill마다 몸 상태 (소리 한 번만 내기 등)
const SWORD_REST = { lean: .12, crouch: .1, twist: 0, shift: 0, stance: .34, armL: .75, bendL: 1.25 };
// 칼 한 번 휘두르기 열쇠 장면 (몸 좌표): kind 0 세로 · 1 사선(오른 어깨 → 왼쪽 아래) · 2 가로(오른쪽 → 왼쪽). strike의 칼 방향은 맞힐 자리로 따로
const CUT_KEYS = [
  { wind: { h: [.02, .2, .36], d: [-.5, .06, .86], lean: -.02, crouch: .06, twist: .25, shift: -.05, armL: .9, bendL: 1.1, stance: .34 },
    hit: { h: [.68, .05, -.42], lean: .3, crouch: .17, twist: -.2, shift: .1, armL: -.25, bendL: .5, stance: .44 }, z: 1.62 },
  { wind: { h: [-.02, .42, .26], d: [-.35, .55, .76], lean: 0, crouch: .08, twist: .45, shift: -.05, armL: .8, bendL: 1.2, stance: .36 },
    hit: { h: [.64, -.12, -.5], lean: .26, crouch: .2, twist: -.35, shift: .1, armL: -.15, bendL: .6, stance: .46 }, z: 1.42 },
  { wind: { h: [.06, .55, -.22], d: [-.6, .62, .18], lean: .04, crouch: .14, twist: .6, shift: -.04, armL: .7, bendL: 1.3, stance: .4 },
    hit: { h: [.64, -.04, -.5], lean: .22, crouch: .2, twist: -.3, shift: .08, armL: -.1, bendL: .7, stance: .46 }, z: 1.28 },
];
const GUARD_H = [.5, .12, -.55], GUARD_D = [.55, -.05, .84];
// 한 사람의 칼 연습 몸짓: 겨눔 → 들기 → 베기(tm[2]에 맞음) → 멈춤 → 겨눔. C: 맞힐 자리(세계). 손 자리는 몸 좌표로 섞고, 칼 방향은 세계로 섞어요
const CUT_TM = [.28, .55, .63, .76];
const trBody = o => { const r = {}; for (const k in o) if (k !== 'h' && k !== 'd') r[k] = o[k]; return r; };
function trCutPose(x, y, yaw, kind, u, C, tm = CUT_TM, ext) {
  const K = CUT_KEYS[kind], R = SWORD_REST, Hb = ext ? { ...K.hit, ...ext } : K.hit, back = { ...Hb, lean: Hb.lean - .06 };
  const body = kfAt([[0, R], [tm[0], R], [tm[1], trBody(K.wind)], [tm[2], trBody(Hb), easeIn], [tm[3], trBody(back), easeOut], [1, R]], u);
  const F = bodyFrame(x, y, yaw, body), Hh = F.L(...Hb.h), Hd = n3([C[0] - Hh[0], C[1] - Hh[1], C[2] - Hh[2]]), gd = F.D(...GUARD_D), wd = F.D(...K.wind.d);
  const hd = kfAt([[0, { h: GUARD_H, d: gd }], [tm[0], { h: GUARD_H, d: gd }], [tm[1], { h: K.wind.h, d: wd }], [tm[2], { h: Hb.h, d: Hd }, easeIn], [tm[3], { h: [Hb.h[0] - .06, Hb.h[1], Hb.h[2] + .08], d: Hd }, easeOut], [1, { h: GUARD_H, d: gd }]], u);
  return { ...body, h: F.L(...hd.h), d: n3(hd.d) };
}
function drawTrainees() {
  const D = MAP.drills; if (!D || (window.Camp && Camp.on)) return;
  const t = G.time;
  D.forEach((d, i) => {
    const s = TRAINEE_S[i] || (TRAINEE_S[i] = { a: {}, b: {} });
    if (d.kind === 'pell') drawPellDrill(d, s.a, i, t);
    else if (d.kind === 'spar') drawSpar(d, s, i, t);
    else if (d.kind === 'bow') drawArcher(d, s.a, i, t);
  });
}
// 보이는 창(viewX·VW)과 잘림(clip) 안인지, 몸이 다 들어가게 2.5칸 여유
const onScreen = (x, y) => { const q = project(x, y, 1), m = S * 2.5; return !(q.sx < Math.max(clipX0, viewX) - m || q.sx > Math.min(clipX1, viewX + VW) + m || q.sy < Math.max(clipY0, viewY) - m || q.sy > Math.min(clipY1, viewY + VH) + m); };
// 말뚝 치기: 세로·사선·가로 베기를 돌아가며, 넷째마다 숨 고르기(이마 훔치기)
function drawPellDrill(d, s, i, t) {
  if (!onScreen(d.x, d.y)) return;
  const P = 1.75 + i * .17, T = t + i * 1.31, n = Math.floor(T / P), u = (T - n * P) / P, kind = n % 4, yaw = Math.atan2(d.py - d.y, d.px - d.x);
  const look = hfLook(TRAINEE_LOOK[d.look % TRAINEE_LOOK.length]);
  let o;
  if (kind === 3) {   // 숨 고르기: 칼끝을 내리고 왼손으로 이마를 훔쳐요
    const w = Math.sin(clamp(u, 0, 1) * Math.PI), br = Math.sin(T * 2.6) * .02;
    const F = bodyFrame(d.x, d.y, yaw, SWORD_REST);
    o = { ...SWORD_REST, lean: .04 + br, crouch: .04, stance: .26, armL: lerp(.75, 2.3, w), bendL: lerp(1.25, 1.6, w), h: F.L(.42, .2, -.7), d: F.D(.7, -.1, -.3), look: -.15 * w };
  } else {
    // 맞힐 자리: 말뚝 앞면, 베기마다 높이가 달라요
    const C = [d.px - Math.cos(yaw) * .05, d.py - Math.sin(yaw) * .05, CUT_KEYS[kind].z];
    o = trCutPose(d.x, d.y, yaw, kind, u, C);
    if (u > .62 && s.hit !== n) { s.hit = n; const v = hear(d.x, d.y); if (v > 0) { sound('thud', .16 * v); if (v > .5) sound('swish', .05 * v); } chips(C[0], C[1], C[2], 5, kind === 0 ? TW.straw : [196, 156, 104]); }
  }
  trainSwordBody(d.x, d.y, yaw, o, look, s);
}
// 칼 든 몸 그리기: o.h 오른손 자리(세계)·o.d 칼 방향, 왼손은 각도(armL·bendL) 또는 o.hL(두 손으로 막기)
function trainSwordBody(x, y, yaw, o, look, s) {
  const pose = { stance: o.stance, lean: o.lean, crouch: o.crouch, twist: o.twist, shift: o.shift, armR: .5, bendR: .6, armL: o.armL, bendL: o.bendL, look: o.look || 0, ikR: o.h, ikRW: 1 };
  if (o.hL) { pose.ikL = o.hL; pose.ikLW = 1; }
  const fig = heroFigure(x, y, yaw, pose, look);
  woodSword(fig.handR, o.d);
  return fig;
}
// 대련: 반 박자마다 치는 쪽과 막는 쪽이 바뀌어요 — 막는 쪽은 칼을 머리 위로 가로 눕히고 왼손으로 칼등을 받쳐요, 부딪히면 막는 쪽이 반걸음 밀려요
function drawSpar(d, S, i, t) {
  const mx = (d.a[0] + d.b[0]) / 2, my = (d.a[1] + d.b[1]) / 2; if (!onScreen(mx, my)) return;
  const half = 1.45, T = t + i * .7, n = Math.floor(T / half), u = (T - n * half) / half, atkA = n % 2 === 0;
  const yawA = Math.atan2(d.b[1] - d.a[1], d.b[0] - d.a[0]), yawB = yawA + Math.PI;
  // 막는 사람의 막는 자세 (열쇠 장면 그대로라 치는 사람이 겨눌 자리가 늘 같아요)
  const BLOCK = { ...SWORD_REST, lean: -.04, crouch: .16, twist: -.1, shift: -.04, stance: .4, armL: 1.6, bendL: 1.3 };
  const def = atkA ? d.b : d.a, atk = atkA ? d.a : d.b, yawD = atkA ? yawB : yawA, yawT = atkA ? yawA : yawB;
  const Fd0 = bodyFrame(def[0], def[1], yawD, BLOCK), bH = Fd0.L(.46, .3, .14), bD = Fd0.D(.05, -1, .12);
  const C = [bH[0] + bD[0] * .55, bH[1] + bD[1] * .55, bH[2] + bD[2] * .55];
  // 치는 사람: 세로 베기로 막는 칼 가운데를 내리쳐요
  const cut = trCutPose(atk[0], atk[1], yawT, 0, u, C, [.2, .5, .6, .78], { stance: .5, shift: .14 });
  // 막는 사람: 겨눔 → 들어 막기(.6 전에) → 밀림(.6) → 내림
  const push = u > .6 ? Math.exp(-(u - .6) * 9) * Math.min(1, (u - .6) * 30) : 0;
  const kD = kfAt([[0, { ...SWORD_REST, w: 0 }], [.32, { ...SWORD_REST, w: 0 }], [.54, { ...BLOCK, w: 1 }, easeOut], [.86, { ...BLOCK, w: 1 }], [1, { ...SWORD_REST, w: 0 }]], u);
  kD.shift -= push * .16; kD.lean -= push * .08;
  const Fd = bodyFrame(def[0], def[1], yawD, kD), gh = Fd.L(...GUARD_H), gd = Fd.D(...GUARD_D), bh = Fd.L(.46, .3, .14), bd = Fd.D(.05, -1, .12);
  const dh = lerp3(gh, bh, kD.w), dd = n3(lerp3(gd, bd, kD.w)), dfn = { ...kD, h: dh, d: dd, hL: kD.w > .5 ? [dh[0] + dd[0] * .5, dh[1] + dd[1] * .5, dh[2] + dd[2] * .5 + .02] : null };
  if (u > .6 && S.hit !== n) { S.hit = n; const v = hear(mx, my); if (v > 0) sound('hit_shoot', .2 * v); chips(C[0], C[1], C[2], 4); }
  const LA = hfLook(TRAINEE_LOOK[d.look[0] % TRAINEE_LOOK.length]), LB = hfLook(TRAINEE_LOOK[d.look[1] % TRAINEE_LOOK.length]);
  trainSwordBody(atk[0], atk[1], yawT, cut, atkA ? LA : LB, atkA ? S.a : S.b);
  trainSwordBody(def[0], def[1], yawD, dfn, atkA ? LB : LA, atkA ? S.b : S.a);
}
// 활쏘기: 한 발에 3.4초 — 화살통(.0~.18) → 시위에 걸기(~.34) → 들어 당기기(~.55) → 겨누기(~.7) → 쏨(.7) → 손 뒤로(~.8) → 활 내림
const BOW_P = 3.4, BOW_REL = .7, ARROW_V = 15;
function drawArcher(d, s, i, t) {
  const B = d.butts, nB = B.length, T = t + i * 1.9, n = Math.floor(T / BOW_P), u = (T - n * BOW_P) / BOW_P;
  const bi = n => ((n % nB) + nB) % nB, tgt = n => { const [bx, by] = B[bi(n)], [fx, fy] = buttFace(d, bx, by), a = hash(n, 3) * 6.283, r = Math.sqrt(hash(n, 7)) * .38, z = 1.07 + Math.sin(a) * r, o = Math.cos(a) * r, k = .05 - .12 * (z - .45) / 1.24; return [bx - fy * o + fx * k, by + fx * o + fy * k, z]; };
  const yawTo = n => { const [bx, by] = B[bi(n)]; return Math.atan2(by - d.y, bx - d.x); };
  const yawN = yawTo(n), yawP = yawTo(n - 1), yaw = u < .3 ? yawP + angDiff(yawN, yawP) * sstep(clamp(u / .3, 0, 1)) : yawN;
  const REST = { lean: .04, crouch: .04, twist: 0, shift: 0, stance: .26, hR: [.12, .3, -.78], hL: [.3, -.34, -.82], ax: 0, dr: 0, ar: 0 };
  const QUIV = { ...REST, hR: [-.2, .3, .28], twist: .15, ar: 1 };
  const NOCK = { ...REST, hR: [.42, -.06, -.38], hL: [.56, -.24, -.46], ax: .45, ar: 1, lean: .08 };
  const DRAW = { lean: .02, crouch: .08, twist: .32, shift: .02, stance: .4, hR: [.04, .06, .18], hL: [.88, -.14, -.02], ax: 1, dr: 1, ar: 1 };
  const AIM = { ...DRAW, hR: [.0, .07, .19] };
  const FOL = { ...DRAW, hR: [-.18, .34, .2], dr: 0, ar: 0 };
  const k = kfAt([[0, REST], [.08, REST], [.18, QUIV], [.34, NOCK], [.55, DRAW], [.7, AIM], [.73, FOL, easeOut], [.82, FOL], [1, REST]], u);
  // 날아가는 화살·꽂힌 화살 (쏜 때의 몸으로 셈, 그 몸은 늘 같은 DRAW)
  const nockAt = m => { const F = bodyFrame(d.x, d.y, yawTo(m), DRAW); return F.L(...DRAW.hR); };
  for (let m = n; m >= n - 6; m--) {
    const tR = (m * BOW_P + BOW_REL * BOW_P) - i * 1.9, A = nockAt(m), Hh = tgt(m), L = Math.hypot(Hh[0] - A[0], Hh[1] - A[1], Hh[2] - A[2]), tf = L / ARROW_V, dt = t - tR;
    if (dt < 0) continue;
    const dir = n3([Hh[0] - A[0], Hh[1] - A[1], Hh[2] - A[2]]);
    if (dt < tf) { const k2 = dt / tf, q = [lerp(A[0], Hh[0], k2), lerp(A[1], Hh[1], k2), lerp(A[2], Hh[2], k2) + Math.sin(k2 * Math.PI) * .18]; drawArrowAt(q, dir, .78); }
    else {
      if (m >= n - 5 && onScreen(Hh[0], Hh[1])) drawArrowAt([Hh[0] + dir[0] * .08, Hh[1] + dir[1] * .08, Hh[2] + dir[2] * .08], dir, .66, true);   // 촉은 과녁 속
      if (s.thunk !== m && dt - tf < .2) { s.thunk = m; const v = hear(Hh[0], Hh[1]); if (v > 0) sound('hit_shoot', .14 * v); }
    }
  }
  if (!onScreen(d.x, d.y)) return;
  if (u >= BOW_REL && s.loose !== n) { s.loose = n; const v = hear(d.x, d.y); if (v > 0) sound('bow', .22 * v); }
  const F = bodyFrame(d.x, d.y, yaw, k), hR = F.L(...k.hR), hL = F.L(...k.hL);
  const look = hfLook(TRAINEE_LOOK[d.look % TRAINEE_LOOK.length]);
  const fig = heroFigure(d.x, d.y, yaw, { stance: k.stance, lean: k.lean, crouch: k.crouch, twist: k.twist, shift: k.shift, look: -k.twist * .9, ikR: hR, ikRW: 1, ikL: hL, ikLW: 1 }, look);
  // 화살통: 등에 비스듬히, 깃이 오른 어깨 위로
  { const q0 = F.L(-.28, .08, -.75), q1 = F.L(-.34, .26, .02); dynamicAdd(q0, q1, .1, .12, () => [120, 80, 48], 'leather'); for (let j = 0; j < 3; j++) capsule([q1[0], q1[1], q1[2]], [q1[0] + (j - 1) * .04, q1[1] - .03, q1[2] + .16], .025, .02, () => [236, 226, 200], 'solid'); }
  // 활: 왼손에 쥔 채로, 당길수록 세워지고(ax) 두 끝이 뒤로 휘어요(dr)
  const G0 = fig.handL, fw = [Math.cos(yaw), Math.sin(yaw), 0], up = n3(lerp3(F.D(.82, 0, .5), [0, 0, 1], k.ax)), bk = k.dr;
  let prev = null; const tipT = [], tipB = [];
  for (let j = 0; j <= 8; j++) {
    const v = j / 4 - 1, bend = (.12 + .1 * bk) * v * v, q = [G0[0] + up[0] * v * .66 - fw[0] * bend, G0[1] + up[1] * v * .66 - fw[1] * bend, G0[2] + up[2] * v * .66];
    if (prev) dynamicAdd(prev, q, Math.abs(v) < .3 ? .05 : .035, Math.abs(v) < .3 ? .05 : .03, () => Math.abs(v) < .2 ? [70, 46, 30] : [128, 88, 52], 'wood');
    if (j === 0) tipB.push(...q); if (j === 8) tipT.push(...q); prev = q;
  }
  const nockP = bk > .02 ? fig.handR : lerp3(lerp3(tipT, tipB, .5), [G0[0] - fw[0] * .1, G0[1] - fw[1] * .1, G0[2]], .5);
  capsule(tipT, nockP, .012, .012, () => [236, 230, 210], 'solid'); capsule(nockP, tipB, .012, .012, () => [236, 230, 210], 'solid');
  if (k.ar > .5) {   // 화살: 당길 땐 시위에서 활 앞으로, 그 전엔 손에 쥐고
    if (bk > .02) { const tip = [G0[0] + fw[0] * .14, G0[1] + fw[1] * .14, G0[2] + .02]; drawArrowAt(tip, n3([tip[0] - nockP[0], tip[1] - nockP[1], tip[2] - nockP[2]]), .8); }
    else drawArrowAt(lerp3(fig.handR, [fig.handR[0] + fw[0], fig.handR[1] + fw[1], fig.handR[2] + .5], .35), n3([fw[0], fw[1], .7]), .72);
  }
}
// 화살 한 대: 촉 q에서 뒤로 len (꽂혔으면 촉은 과녁 속)
function drawArrowAt(q, dir, len, stuck) {
  const b = [q[0] - dir[0] * len, q[1] - dir[1] * len, q[2] - dir[2] * len];
  capsule(b, q, .018, .018, () => [176, 140, 96], 'wood');
  if (!stuck) capsule(q, [q[0] - dir[0] * .07, q[1] - dir[1] * .07, q[2] - dir[2] * .07], .035, .01, () => [150, 156, 166], 'gloss');
  const f = [b[0] + dir[0] * .14, b[1] + dir[1] * .14, b[2] + dir[2] * .14];
  capsule(b, f, .045, .03, () => [226, 70, 60], 'solid');
}

// 마을 사람: 길(MAP.walks)을 따라 오가다 끝에서 잠깐 서요(사람 몸·걸음은 위 npcWalkPose). 고양이는 화덕 옆, 닭은 텃밭에
const FOLK_S = [];
function drawTownFolk() {
  const W0 = MAP.walks; if (!W0 || (window.Camp && Camp.on)) return;   // 나루터 야영지(밤): 마을 사람들은 집에 들어갔어요
  const t = G.time, P = G.player;
  W0.forEach((route, i) => {
    const segs = []; let tot = 0; for (let k = 1; k < route.length; k++) { const l = Math.hypot(route[k][0] - route[k - 1][0], route[k][1] - route[k - 1][1]); segs.push(l); tot += l; }
    const sp = 1.45, rest = 3, per = (tot / sp + rest) * 2, u = ((t + i * 7.3) % per);
    let dist, back = false, moving = true;
    let rT = 0;   // 길 끝에서 서 있은 시간
    if (u < tot / sp) dist = u * sp; else if (u < tot / sp + rest) { dist = tot; moving = false; rT = u - tot / sp; } else if (u < tot / sp * 2 + rest) { dist = tot - (u - tot / sp - rest) * sp; back = true; } else { dist = 0; moving = false; rT = u - tot / sp * 2 - rest; back = true; }
    let k = 0; while (k < segs.length - 1 && dist > segs[k]) { dist -= segs[k]; k++; }
    const a = route[k], b = route[k + 1], f = clamp(dist / segs[k], 0, 1), x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f);
    const q = project(x, y, 1); if (q.sx < clipX0 - 30 || q.sx > clipX1 + 30 || q.sy < clipY0 - 40 || q.sy > clipY1 + 40) return;
    let yaw = Math.atan2(b[1] - a[1], b[0] - a[0]) + (back ? Math.PI : 0);
    if (!moving && rT > 1.6) yaw += Math.PI;   // 길 끝에서 잠깐 서 있다가 돌아갈 쪽으로 돌아서요
    if (!moving && P && Math.hypot(P.x - x, P.y - y) < 3) yaw = Math.atan2(P.y - y, P.x - x);
    // 주인공과 같은 몸·같은 걸음 (12/7): 간 거리로 발 박자, 반대쪽 팔 흔들기
    const S = FOLK_S[i] || (FOLK_S[i] = { ph: i * 1.7, bob: i });
    const pose = npcWalkPose(S, x, y, yaw);
    if (!onScreen(x, y)) return;   // 화면 밖: 걸음 박자만 이어 가요
    if (i === 1) { pose.armL = .32; pose.bendL = 1.15; }   // 바구니를 옆구리에
    if (i === 3) { pose.armR = 2.75; pose.bendR = .55; }   // 머리에 인 짐을 한 손으로 받쳐요
    smoothPose(S, pose);
    const fig = heroFigure(x, y, S.fy, pose, hfLook(FOLK_LOOK[i % FOLK_LOOK.length], { hairStyle: [0, 2, 1, 0][i % 4] }));
    if (i === 1) { const h = fig.handL; obb([h[0] - fig.sx * .12, h[1] - fig.sy * .12, h[2] - .12], [fig.fx * .16, fig.fy * .16, 0], [fig.sx * .13, fig.sy * .13, 0], [0, 0, .1], [176, 140, 80], 'wood'); capsule([h[0], h[1], h[2] + .04], [h[0] - fig.sx * .12, h[1] - fig.sy * .12, h[2] - .02], .015, .015, () => [140, 104, 60], 'wood'); }   // 바구니
    if (i === 3) { const hd = fig.head; sphere(hd[0], hd[1], hd[2] + .42, .21, [200, 176, 120], 'rough'); sphere(hd[0], hd[1], hd[2] + .25, .13, [230, 220, 196], 'cloth'); }   // 머리에 인 짐(받침 똬리)
  });
  { // 고양이: 화덕 옆 따뜻한 자리에서 낮잠, 가끔 기지개
    const fa = TOWN_FORGE_AT(); if (!fa) return;
    const per = 12, u = (t % per) / per, k = u < .6 ? 0 : u < .7 ? (u - .6) / .1 : u < .9 ? 1 : 1 - (u - .9) / .1;
    const x = fa[0] + 1.3 + (u > .7 && u < .9 ? (u - .7) / .2 * .8 : u >= .9 ? .8 : 0), y = fa[1] + .9, fur = [214, 150, 80];
    if (k < .05) { sphere(x, y, .14, .2, fur, 'fur'); sphere(x + .14, y + .05, .22, .11, fur, 'fur'); capsule([x - .15, y, .08], [x + .05, y + .2, .06], .04, .03, () => fur, 'fur'); }
    else { const h = .16 + k * .08, walk = u > .7 && u < .9 ? 1 : 0; capsule([x - .2, y, h], [x + .15, y, h], .1, .09, () => fur, 'fur'); sphere(x + .26, y, h + .1, .1, fur, 'fur');
      sphere(x + .3, y - .05, h + .2, .035, [120, 80, 50], 'fur'); sphere(x + .3, y + .05, h + .2, .035, [120, 80, 50], 'fur');
      for (const [dx, dy] of [[-.15, -.06], [-.15, .06], [.1, -.06], [.1, .06]]) capsule([x + dx, y + dy, h], [x + dx + Math.sin(t * 9 + dx * 9) * .03 * walk, y + dy, 0], .03, .025, () => fur, 'fur');
      capsule([x - .22, y, h + .02], [x - .38, y + Math.sin(t * 3) * .1, h + .28], .025, .02, () => fur, 'fur'); }
  }
  { // 닭: 텃밭 닭장 앞
    const Q = (MAP.quarters || []).find(q => q.id === 'field'); if (!Q) return;
    for (let k = 0; k < 3; k++) {
      const ph = t * .35 + k * 2.1, x = Q.x + 3.2 + Math.cos(ph) * (.9 + k * .3), y = Q.y - 1.4 + Math.sin(ph * 1.3) * .7, yaw = ph + Math.PI / 2;
      const peck = Math.max(0, Math.sin(t * 5 + k * 3)) ** 6, col = k === 1 ? [150, 96, 60] : [236, 230, 220], fx = Math.cos(yaw), fy = Math.sin(yaw);
      sphere(x, y, .2, .14, col, 'fur'); sphere(x - fx * .12, y - fy * .12, .3, .08, col, 'fur');
      const hx = x + fx * (.13 + peck * .06), hy = y + fy * (.13 + peck * .06), hz = .38 - peck * .25;
      sphere(hx, hy, hz, .07, col, 'fur'); sphere(hx, hy, hz + .07, .03, [210, 50, 40], 'solid'); sphere(hx + fx * .07, hy + fy * .07, hz - .01, .025, [240, 180, 60], 'solid');
      capsule([x, y, .1], [x, y, 0], .015, .015, () => [230, 170, 60], 'solid');
    }
  }
}
function drawNpcs() {
  if (!MAP.town) return;
  const p = G.player;
  for (const b of MAP.buildings) {
    if (b.type === 'quest' && G.haelAt) { drawHaelWake(b, G.haelAt); continue; }   // 나루터에서 깨어날 때(12/7): 하엘은 짚자리 머리맡에
    const q = project(b.nx, b.ny, 1);
    if (q.sx < clipX0 - 30 || q.sx > clipX1 + 30 || q.sy < clipY0 - 40 || q.sy > clipY1 + 40) continue;
    XRAY = typeof hlOn === 'function' ? hlOn(b, b.nx, b.ny) : null;   // 말을 걸 수 있는 주인: 몸 픽셀을 모아 노란 테두리 (game.js drawHl)
    const near = p && Math.hypot(p.x - b.nx, p.y - b.ny) < 5;
    const yaw = near ? Math.atan2(p.y - b.ny, p.x - b.nx) : b.face;
    const breathe = Math.sin(G.time * 2 + b.nx) * .04;
    const sw = b.type === 'smith' && G.smith && G.time - G.smith.t0 < 1.6 ? G.time - G.smith.t0 : -1;
    if (sw >= 0 && b.anvil) {   // 망치질: he steps to the anvil and brings the hammer down three times, the last one hardest
      const ax = b.anvil.x, ay = b.anvil.y, sx = ax, sy = ay + .75, ph = (sw % .4) / .4, up = ph < .6 ? ph / .6 : 1 - (ph - .6) / .4;
      const lift = sw > 1.2 ? Math.min(1, (sw - 1.2) / .25) * 1.2 : up;   // 3 blows then a big wind-up for the verdict
      figure(sx, sy, -Math.PI / 2, { stance: .2, lean: .12 - lift * .1, armR: .2 + lift * 1.3, armL: .3 }, NPC_LOOK.smith, dynamicAdd);
      const hz = .95 + lift * .9, hy = sy - .55 + lift * .35;
      capsule([sx + .22, sy - .1, 1.05], [sx + .22, hy, hz], .035, .035, () => [120, 80, 46], 'wood');
      obb([sx + .22, hy, hz], [.12, 0, 0], [0, .06, 0], [0, 0, .06], [140, 136, 148], 'plate');
      sphere(sx, sy, 2.0, .22, [60, 46, 40], 'solid');
      if (!G.smith.hit) G.smith.hit = 0;
      const blow = sw < 1.2 ? Math.floor(sw / .4) : -1;
      if (blow >= 0 && ph > .6 && G.smith.hit <= blow) { G.smith.hit = blow + 1; sound('anvil_hit', .4); pfx('parry', ax, ay, { z: .75, r: .28 + blow * .05, palette: ELEM_PAL.fire, life: .4 }); for (let i = 0; i < 5; i++) { const a2 = Math.random() * 6.283; G.sparks.push({ x: ax, y: ay, z: .6, vx: Math.cos(a2) * 1.2, vy: Math.sin(a2) * 1.2, vz: 2 + Math.random() * 2, t: 0, life: .4, color: [255, 190, 90], small: true }); } }
      continue;
    }
    if (b.type === 'stash') { drawStashKeeper(b, near, yaw); continue; }   // 창고지기: 상자를 나르며 걸어 다녀요 (사람 몸·걸음, 12/7)
    // 생활 모션: each keeper busies themselves when you are not right beside them, and turns to you when you are
    let x = b.nx, y = b.ny, fy = yaw, pose = { stance: .12, lean: breathe, armR: b.type === 'smith' ? .5 + Math.max(0, Math.sin(G.time * 4)) * .6 : .05, armL: .1 };
    const T = G.time + b.nx * 1.7, idle = !near;
    if (idle && b.type === 'shop') {   // 잡화상: sweeps the step with a broom, side to side
      const s = Math.sin(T * 3); fy = b.face + s * .35; Object.assign(pose, { lean: .22, armR: .5 + s * .2, armL: .5 - s * .2 });
      const fx = Math.cos(fy), fyy = Math.sin(fy), bx = x + fx * .55 + -fyy * s * .25, by = y + fyy * .55 + fx * s * .25;
      capsule([x + fx * .25, y + fyy * .25, 1.0], [bx, by, .08], .03, .03, () => [150, 110, 64], 'wood');
      obb([bx, by, .06], [-fyy * .14, fx * .14, 0], [fx * .04, fyy * .04, 0], [0, 0, .06], [200, 176, 96], 'fur');
    } else if (idle && b.type === 'luck') {   // 점술사: juggles three lucky orbs
      Object.assign(pose, { armR: .9 + Math.sin(T * 6) * .3, armL: .9 - Math.sin(T * 6) * .3 });
      for (let k = 0; k < 3; k++) { const ph = T * 2.2 + k * 2.094, hx = Math.cos(ph) * .32, hz = 1.75 + Math.abs(Math.sin(ph)) * .6;
        sphere(x + Math.cos(b.face) * .35 + -Math.sin(b.face) * hx, y + Math.sin(b.face) * .35 + Math.cos(b.face) * hx, hz, .09, [[255, 200, 90], [150, 200, 255], [230, 120, 220]][k], 'gloss'); }
    } else if (idle && b.type === 'quest') {   // 나루지기: pins notes to the board, steps back to read them
      const bd = b.house || b, c = (T * .2) % 1; fy = Math.atan2(bd.y - y, bd.x - x);
      if (c < .5) Object.assign(pose, { armR: 1.3 + Math.sin(T * 9) * .1, armL: .3, lean: -.05 });
      else Object.assign(pose, { armR: .2, armL: .55, lean: .08 + Math.sin(T) * .03 });
      if (c < .5) obb([x + Math.cos(fy) * .45, y + Math.sin(fy) * .45, 1.7], [-Math.sin(fy) * .12, Math.cos(fy) * .12, 0], [Math.cos(fy) * .01, Math.sin(fy) * .01, 0], [0, 0, .15], [236, 224, 190], 'cloth');
    } else if (idle && b.type === 'trainer') {   // 수련 교관: drills slow sword forms with a wooden blade
      const s = Math.sin(T * 2.4), cut = Math.max(0, s); Object.assign(pose, { stance: .35, lean: .1 + cut * .15, armR: .4 + cut * 1.1, armL: .4 + cut * .9 });
      const fx = Math.cos(fy), fyy = Math.sin(fy), hz = 1.05 + cut * .7, ex = x + fx * (.35 + (1 - cut) * .45), ey = y + fyy * (.35 + (1 - cut) * .45);
      capsule([x + fx * .3, y + fyy * .3, hz], [ex + fx * .3, ey + fyy * .3, hz + .25 + cut * .5], .04, .03, () => [176, 136, 88], 'wood');
    }
    figure(x, y, fy, pose, NPC_LOOK[b.type], dynamicAdd);
    if (b.type === 'luck') { sphere(x, y, 2.1, .2, [120, 76, 160], 'solid'); capsule([x, y, 2.2], [x - .05, y + .05, 2.6], .14, .02, () => [110, 64, 160], 'solid'); }   // 뾰족 모자
    if (b.type === 'smith') sphere(x, y, 2.0, .22, [60, 46, 40], 'solid');
  }
  XRAY = null;
  drawTrainees();
  drawTownFolk();
  drawTownLife();
}
// 창고지기 베른 (12/7): 곳간 앞을 상자를 안고 오가요 — 2.4칸을 걸어가 곳간 쪽으로 돌아서 상자를 고쳐 안고, 다시 돌아와요.
// 주인공과 같은 몸·걸음(npcWalkPose). 손님이 오면 그 자리에 서서 상자를 내려놓고 돌아봐요
const STASH_S = { ph: 3, bob: 3 };
function drawStashKeeper(b, near, yawP) {
  const S = STASH_S, now = G.time, dt = clamp(now - (S.lt ?? now), 0, .1), T = now + b.nx * 1.7, u = T % 9; S.lt = now;
  const w = u < 2 ? sstep(u / 2) : u < 4.5 ? 1 : u < 6.5 ? 1 - sstep((u - 4.5) / 2) : 0, want = b.nx + (w - .5) * 2.4;
  if (S.wx == null || Math.abs(S.wx - want) > 4) S.wx = want;
  if (!near) S.wx += clamp(want - S.wx, -1.9 * dt, 1.9 * dt);
  const x = S.wx, y = b.ny, mv = !near && Math.abs(want - S.wx) > .03, endT = u < 4.5 ? u - 2 : u - 6.5;
  const yaw = near ? yawP : mv ? (want > S.wx ? 0 : Math.PI) : endT > .3 && endT < 2.2 ? -Math.PI / 2 : (u < 4.5 ? 0 : Math.PI);
  const pose = npcWalkPose(S, x, y, yaw), carry = !near;
  if (!onScreen(x, y)) return;
  if (carry) {
    const set = !mv && endT > .6 && endT < 1.9 ? Math.sin((endT - .6) / 1.3 * Math.PI) : 0;   // 곳간 앞에서 상자를 내려 고쳐 안아요
    Object.assign(pose, { armR: .78 - set * .3, armL: .78 - set * .3, bendR: 1.0 - set * .3, bendL: 1.0 - set * .3, crouch: (pose.crouch || 0) + set * .35, lean: (pose.lean || 0) + .04 + set * .2 });
  }
  smoothPose(S, pose);
  const fig = heroFigure(x, y, S.fy, pose, hfLook(NPC_LOOK.stash, { hairStyle: 1 })), fx = fig.fx, fy = fig.fy;
  if (carry) { const m = lerp3(fig.handR, fig.handL, .5); obb([m[0] + fx * .2, m[1] + fy * .2, m[2] + .04], [fx * .2, fy * .2, 0], [-fy * .22, fx * .22, 0], [0, 0, .18], [150, 108, 62], 'wood'); }
  else obb([x + fig.sx * .62, y + fig.sy * .62, .18], [fx * .2, fy * .2, 0], [-fy * .22, fx * .22, 0], [0, 0, .18], [150, 108, 62], 'wood');   // 발치에 내려놓은 상자
}
// 깨어날 때의 하엘: 짚자리 머리맡에 한쪽 무릎을 꿇고 앉아, 손등불을 들고 내려다봐요 (불빛은 camp.js night가 G.haelAt.lamp로)
function drawHaelWake(b, A) {
  const p = G.player; XRAY = null;
  const yaw = p ? Math.atan2(p.y - A.y, p.x - A.x) : b.face, br = Math.sin(G.time * 1.6) * .03;
  const hand = figure(A.x, A.y, yaw, { crouch: .78, lean: .34 + br, stance: .34, armR: 1.05, armL: .35 }, NPC_LOOK[b.type], dynamicAdd);
  const lx = hand[0], ly = hand[1], lz = hand[2] - .22;
  capsule([lx, ly, hand[2]], [lx, ly, lz + .16], .012, .012, () => [60, 56, 60], 'solid');   // 고리
  obb([lx, ly, lz], [.09, 0, 0], [0, .09, 0], [0, 0, .12], LAMP_C, 'gloss');
  sphere(lx, ly, lz + .15, .07, [64, 60, 70], 'solid');
  A.lamp = [lx, ly, lz];
}
function nearNpc(r = 2.4) {
  if (!MAP.town || !G.player) return null;
  const p = G.player;
  let best = null, bd = r;
  for (const b of MAP.buildings) { const d = Math.hypot(p.x - b.nx, p.y - b.ny); if (d < bd) { bd = d; best = b; } }
  return best;
}
