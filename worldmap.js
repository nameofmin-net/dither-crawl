'use strict';
/* ---------- 이정표 돌 지도 (12/3) ----------
   이정표 돌에서 F를 누르면 나오는 세계 지도. 예전의 지역 표 대신, 손으로 그린 듯한 도트 섬 지도 위에
   마을과 지역(이끼 숲·거미 동굴·안개 늪·고블린 소굴·붉은 협곡·모래 바다·검은 돛 바다·무너진 성채·서리 고원·오우거 동굴·잿빛 화산·폭풍 첨탑·별빛 틈)이
   저마다 땅 색과 표지물로 놓이고, 구역마다 작은 이정표 돌 표시가 이야기 순서대로 구불구불한 점선 길로 이어져요.
   - 지도 그림(480x270 픽셀)은 한 번만 구워 두고(bakeBase), 열 때마다 진행 상태로 칠함(paint): 가 본 지역은 제 색, 다음에 갈 지역은 바랜 먹빛(옛 지도),
     그 너머는 구름에 가려 보이지 않아요. 깨운 이정표 돌은 빛나고 누르면 그 구역 입구로, 못 깨운 돌은 흐림.
   - 바다 길 둘: 마을 나루터 → 검은 돛 해적선(해적 사냥선), 마을 → 안개 늪 어귀(강을 거슬러 오르는 나룻배)
   - 매 프레임(약 15fps)은 구운 판을 복사해 불빛·용암·번개·별·물결·점선 반짝임·돌 표시만 얹음
   game.js renderWays가 window.WorldMap이 있으면 WorldMap.render(box)로 넘기고, 키는 WorldMap.key(k). 도감엔 안 읽음 */
(() => {
const MW = 480, MH = 270;
const P = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const R_ = c => c & 255, G_ = c => (c >>> 8) & 255, B_ = c => (c >>> 16) & 255;
const B8 = (() => { const m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]; return Float32Array.from(m, v => (v + .5) / 64); })();
const bay = (x, y) => B8[((y & 7) << 3) | (x & 7)];
const hsh = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vn(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hsh(xi, yi, s), b = hsh(xi + 1, yi, s), c = hsh(xi, yi + 1, s), d = hsh(xi + 1, yi + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y, s, o = 4) => { let t = 0, a = .5, f = 1, n = 0; for (let i = 0; i < o; i++) { t += a * vn(x * f, y * f, s + i * 17); n += a; a *= .5; f *= 2; } return t / n; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ramp = a => a.map(c => P(c[0], c[1], c[2]));
const pick = (pal, t, x, y) => { const n = pal.length - 1; if (t <= 0) return pal[0]; if (t >= n) return pal[n]; const i = Math.floor(t); return pal[t - i > bay(x, y) ? i + 1 : i]; };
const mix = (c1, c2, k) => P(R_(c1) + (R_(c2) - R_(c1)) * k | 0, G_(c1) + (G_(c2) - G_(c1)) * k | 0, B_(c1) + (B_(c2) - B_(c1)) * k | 0);
const lum = c => (R_(c) * .3 + G_(c) * .59 + B_(c) * .11) / 255;

// 지역 번호는 game의 REGIONS 그대로(0 숲 … 12 바다), 13은 마을. 바다·하늘·구름은 -1(늘 보임)
const TOWN = 13;
const LOOK = {
  13: { pal: ramp([[40, 56, 34], [62, 84, 44], [90, 114, 56], [126, 144, 76], [170, 176, 112]]), cliff: ramp([[36, 26, 22], [64, 46, 34], [92, 68, 46], [118, 90, 60]]) },
  0: { pal: ramp([[18, 40, 30], [28, 60, 38], [42, 86, 44], [68, 114, 52], [108, 148, 66]]), cliff: ramp([[32, 26, 22], [58, 44, 34], [84, 64, 46], [108, 84, 58]]) },
  8: { pal: ramp([[30, 26, 40], [46, 40, 58], [64, 58, 78], [88, 82, 102], [120, 114, 132]]), cliff: ramp([[22, 18, 30], [38, 32, 48], [56, 50, 68], [76, 70, 88]]) },
  1: { pal: ramp([[24, 38, 40], [36, 56, 50], [54, 78, 62], [80, 100, 74], [112, 126, 92]]), cliff: ramp([[28, 28, 26], [46, 46, 40], [66, 64, 52], [86, 84, 66]]) },
  9: { pal: ramp([[52, 36, 28], [78, 56, 38], [106, 80, 52], [136, 108, 70], [168, 140, 94]]), cliff: ramp([[40, 28, 22], [64, 46, 34], [90, 66, 46], [114, 86, 60]]) },
  2: { pal: ramp([[84, 34, 26], [124, 54, 34], [168, 82, 46], [202, 118, 64], [228, 160, 96]]), cliff: ramp([[64, 26, 22], [100, 42, 30], [138, 66, 42], [170, 92, 56]]) },
  10: { pal: ramp([[150, 104, 60], [188, 140, 82], [216, 176, 108], [236, 204, 142], [248, 228, 176]]), cliff: ramp([[96, 62, 36], [134, 92, 54], [170, 126, 76], [200, 160, 100]]) },
  12: { pal: ramp([[60, 40, 30], [90, 60, 40], [120, 84, 52], [150, 110, 70], [180, 140, 96]]), cliff: ramp([[40, 28, 20], [60, 42, 30], [80, 58, 40], [100, 74, 52]]) },
  4: { pal: ramp([[42, 50, 48], [62, 74, 66], [88, 100, 84], [118, 128, 106], [152, 158, 132]]), cliff: ramp([[34, 36, 42], [56, 58, 64], [80, 82, 86], [104, 104, 106]]) },
  3: { pal: ramp([[110, 130, 170], [146, 170, 204], [186, 208, 232], [218, 234, 248], [246, 252, 255]]), cliff: ramp([[62, 76, 112], [94, 112, 152], [128, 150, 190], [164, 186, 220]]) },
  11: { pal: ramp([[42, 30, 28], [64, 46, 40], [90, 64, 52], [118, 88, 66], [148, 116, 86]]), cliff: ramp([[30, 20, 18], [50, 34, 28], [70, 50, 40], [92, 68, 54]]) },
  5: { pal: ramp([[30, 26, 30], [48, 40, 42], [70, 60, 58], [96, 84, 78], [126, 112, 100]]), cliff: ramp([[20, 16, 20], [36, 30, 32], [54, 46, 46], [74, 64, 62]]) },
  6: { pal: ramp([[40, 70, 60], [56, 96, 70], [82, 126, 84], [118, 156, 102], [164, 190, 134]]), cliff: ramp([[40, 40, 56], [64, 64, 82], [92, 92, 110], [120, 120, 138]]) },
  7: { pal: ramp([[24, 16, 46], [44, 30, 80], [72, 52, 120], [110, 88, 168], [170, 150, 220]]), cliff: ramp([[20, 14, 36], [36, 26, 62], [56, 42, 92], [80, 62, 120]]) },
};
const INK = P(26, 16, 10), OUT = P(22, 16, 20);
const SEA = ramp([[22, 48, 80], [28, 62, 98], [36, 80, 116], [50, 104, 136], [80, 142, 160], [170, 214, 210], [226, 242, 232]]);
const CLOUD = ramp([[92, 116, 152], [134, 158, 192], [178, 198, 222], [218, 230, 242], [250, 252, 255]]);
const SEPIA = ramp([[54, 38, 26], [86, 62, 40], [120, 92, 60], [154, 124, 86], [188, 160, 118], [218, 196, 152]]);
const LAVA = ramp([[120, 30, 20], [196, 58, 24], [250, 116, 40], [255, 186, 80], [255, 238, 170]]);
const STONE = ramp([[52, 54, 60], [84, 86, 90], [118, 118, 118], [156, 154, 146], [196, 192, 178]]);
const WOOD = ramp([[48, 32, 22], [80, 54, 34], [114, 80, 48], [150, 110, 66]]);
const ROCK = { 8: ramp([[40, 34, 52], [66, 60, 82], [98, 92, 116], [136, 130, 152], [176, 170, 190]]), 9: ramp([[60, 44, 32], [96, 72, 50], [134, 104, 72], [170, 138, 98], [204, 174, 130]]),
  11: ramp([[46, 30, 28], [80, 54, 46], [116, 82, 64], [150, 112, 86], [186, 146, 112]]), 5: ramp([[28, 22, 26], [56, 46, 48], [90, 76, 72], [128, 110, 100], [166, 146, 128]]) };

// 구역 자리 (지도 픽셀). 이야기 순서 = ZONES 순서: 마을(남서 강어귀) → 숲 북쪽으로 → 거미 굴 → 늪 → 고블린 소굴(강 동쪽) → 협곡·사막(남쪽 바닷가)
// → 성채(사막 북쪽 끝 폭풍 언덕) → 서리 고원(가운데 고원) → 오우거 굴(고원 아래 산) → 화산(북동) → 폭풍 첨탑(구름 위 섬) → 별빛 틈(하늘의 금)
const NODE = {
  town: [72, 210],
  forest1: [56, 184], forest2: [80, 160], forest3: [62, 134],
  spider1: [88, 108], spider2: [116, 88],
  marsh1: [146, 78], marsh2: [178, 98], marsh3: [160, 128],
  goblin1: [192, 148], goblin2: [170, 176],
  canyon1: [196, 208], canyon2: [226, 220], canyon3: [256, 204],
  desert1: [284, 220], desert2: [314, 234],
  pirate1: [30, 245],
  castle1: [344, 212], castle2: [356, 184], castle3: [336, 156],
  frost1: [306, 136], frost2: [276, 120], frost3: [248, 100],
  ogre1: [220, 76], ogre2: [248, 58],
  volcano1: [278, 52], volcano2: [306, 64], volcano3: [330, 86],
  storm1: [372, 104], storm2: [394, 80], storm3: [416, 54],
  rift1: [438, 28], rift2: [462, 46], rift3: [452, 84],
};
// 땅을 채우는 원 (지역, x, y, 반경): 구역 자리 둘레 + 사이를 메우는 것
const FILL = [
  [TOWN, 72, 210, 24], [TOWN, 94, 224, 14],
  [0, 46, 196, 20], [0, 40, 160, 22], [0, 96, 168, 18], [0, 44, 132, 20], [0, 86, 136, 18], [0, 108, 192, 14],
  [8, 70, 100, 20], [8, 96, 76, 20], [8, 122, 64, 16], [8, 118, 104, 14],
  [1, 140, 96, 22], [1, 172, 76, 20], [1, 196, 108, 18], [1, 138, 124, 18], [1, 176, 126, 16],
  [0, 116, 150, 12], [0, 110, 178, 12], [9, 130, 160, 12], [9, 124, 196, 11], [1, 132, 140, 10],
  [9, 210, 136, 18], [9, 150, 170, 18], [9, 140, 196, 18], [9, 206, 172, 16], [9, 222, 150, 14],
  [2, 172, 214, 18], [2, 212, 196, 18], [2, 240, 186, 18], [2, 250, 222, 14],
  [10, 270, 196, 18], [10, 300, 210, 18], [10, 296, 238, 14], [10, 326, 232, 16],
  [4, 360, 198, 18], [4, 366, 160, 18], [4, 330, 176, 16], [4, 346, 132, 14],
  [3, 290, 154, 18], [3, 266, 140, 18], [3, 236, 124, 18], [3, 222, 102, 14], [3, 280, 96, 14], [3, 316, 112, 14],
  [11, 200, 60, 18], [11, 230, 44, 16], [11, 254, 76, 16], [11, 208, 86, 14],
  [5, 270, 32, 18], [5, 300, 38, 22], [5, 326, 60, 18], [5, 344, 92, 14], [5, 352, 120, 12],
];
// 폭풍 첨탑: 구름 위에 뜬 섬 (x, y, 가로 반경, 세로 반경)
const ISLES = [[372, 107, 12, 5], [398, 82, 17, 7], [418, 56, 12, 5], [430, 76, 5, 2.4], [358, 84, 4, 2]];
// 별빛 틈: 하늘에 간 금 (오른쪽 위)
const CRACK = [[424, 0], [434, 10], [430, 18], [446, 30], [450, 40], [470, 42], [460, 56], [468, 68], [452, 82], [458, 98], [446, 88], [440, 76], [450, 64], [436, 52], [426, 38], [416, 24], [414, 8]];
// 지역 이름표 자리 (가운데 x, 위 y)
const LBL = { 13: [100, 236], 0: [30, 142], 8: [92, 54], 1: [176, 64], 9: [214, 168], 2: [222, 236], 10: [304, 252], 12: [36, 255], 4: [384, 218], 3: [264, 146], 11: [212, 32], 5: [344, 30], 6: [376, 119], 7: [448, 112] };

let buf = null, own = null, curOwn = -1, spr = null, SNAP = null;
const put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= MW || y >= MH) return; const i = y * MW + x; buf[i] = c; own[i] = curOwn; if (spr) spr.add(i); };
const get = (x, y) => buf[clamp(y | 0, 0, MH - 1) * MW + clamp(x | 0, 0, MW - 1)];
const dim = (x, y, k = .45, c = INK) => put(x, y, mix(get(x, y), c, k));
// 표지물 하나를 그리는 동안 칠한 칸을 모아 두었다가 둘레에 짙은 선(손그림 지도 테두리)
function sprite(f, ink = OUT, sides = 15) {
  spr = new Set(); f(); const m = spr; spr = null; if (!m.size) return;
  const hit = new Set();
  for (const i of m) { const x = i % MW, y = (i / MW) | 0;
    if (sides & 1 && y > 0 && !m.has(i - MW)) hit.add(i - MW);
    if (sides & 2 && x > 0 && !m.has(i - 1)) hit.add(i - 1);
    if (sides & 4 && x < MW - 1 && !m.has(i + 1)) hit.add(i + 1);
    if (sides & 8 && y < MH - 1 && !m.has(i + MW)) hit.add(i + MW); }
  for (const i of hit) { buf[i] = ink; own[i] = curOwn; }
}
function ell(cx, cy, rx, ry, fn) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const u = (x + .5 - cx) / rx, v = (y + .5 - cy) / ry, d = u * u + v * v;
    if (d <= 1) { const c = fn(u, v, d, x, y); if (c != null) put(x, y, c); }
  }
}
function poly(pts, fn) {
  let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + .5, xs = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - .5); x <= Math.floor(xs[k + 1] - .5); x++) { const c = fn(x, y); if (c != null) put(x, y, c); }
  }
}
function line(x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 999; n++) { put(x0, y0, typeof c === 'function' ? c(x0, y0) : c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
const rect = (x, y, w, h, c) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) put(xx, yy, typeof c === 'function' ? c(xx, yy) : c); };
const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return [.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
  .5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]; };
function spline(pts, step = .04) { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let t = 0; t < 1; t += step) out.push(cr(p0, p1, p2, p3, t)); } out.push(pts[pts.length - 1]); return out; }

/* ---------- 땅 ---------- */
let REG = null, LANDM = null, HGT = null, WET = null;   // 지역(-1 바다), 땅 칸(1 대륙·2 뜬 섬), 높이, 강
function bakeLand() {
  const Z = window.ZONES || [];
  const anchors = FILL.map(([r, x, y, rr]) => ({ r, x, y, rr }));
  for (const z of Z) { const n = NODE[z.id]; if (!n || z.sea || (z.region || 0) === 6 || (z.region || 0) === 7) continue; anchors.push({ r: z.region || 0, x: n[0], y: n[1], rr: 20 }); }
  REG = new Int8Array(MW * MH).fill(-1); LANDM = new Uint8Array(MW * MH); HGT = new Float32Array(MW * MH); WET = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const wx = x + (fbm(x * .04, y * .04, 7) - .5) * 26, wy = y + (fbm(x * .04, y * .04, 9) - .5) * 26;
    let best = -9, reg = -1;
    for (const a of anchors) { const dx = wx - a.x, dy = (wy - a.y) * 1.1, v = 1 - Math.sqrt(dx * dx + dy * dy) / a.rr; if (v > best) { best = v; reg = a.r; } }
    const coast = best + (fbm(x * .07, y * .07, 3) - .5) * .5 + .12, i = y * MW + x;
    if (coast > 0) { LANDM[i] = 1; REG[i] = reg; }
    HGT[i] = fbm(x * .03, y * .03, 11, 3);
  }
  for (const [cx, cy, rx, ry] of ISLES) for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
    const u = (x + .5 - cx) / rx, v = (y + .5 - cy) / ry; if (u * u + v * v + (fbm(x * .2, y * .2, 31) - .5) * .4 < 1 && x >= 0 && y >= 0 && x < MW && y < MH) { const i = y * MW + x; LANDM[i] = 2; REG[i] = 6; }
  }
  for (const [px, py] of riverPts()) { const w = riverW(py); for (let y = Math.floor(py - w - 1); y <= py + w + 1; y++) for (let x = Math.floor(px - w - 1); x <= px + w + 1; x++) { const d = Math.hypot(x + .5 - px, y + .5 - py); if (x >= 0 && y >= 0 && x < MW && y < MH && LANDM[y * MW + x] === 1) { const i = y * MW + x; if (d < w) WET[i] = 2; else if (d < w + 1.1 && WET[i] !== 2) WET[i] = 1; } } }
}
const isLand = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && LANDM[y * MW + x] > 0;
const regAt = (x, y) => (x >= 0 && y >= 0 && x < MW && y < MH) ? REG[y * MW + x] : -1;
const wetAt = (x, y) => (x >= 0 && y >= 0 && x < MW && y < MH) ? WET[y * MW + x] : 0;
const free = (x, y, r = 2) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (wetAt(xx, yy)) return false; return true; };

// 강: 늪(안개 늪 어귀)에서 내려와 마을 동쪽 강어귀로. 나룻배 길도 이 강을 따라가요
const RIVER = [[150, 88], [146, 102], [136, 118], [126, 136], [118, 154], [112, 170], [104, 186], [98, 202], [94, 216], [92, 230], [92, 246]];
const riverW = y => y < 120 ? 1.1 : y < 190 ? 1.5 : 2.1;
let RIVP = null;
const riverPts = () => RIVP || (RIVP = spline(RIVER, .05));

function landColor(x, y) {
  const i = y * MW + x, r = REG[i], pal = (LOOK[r] || LOOK[0]).pal;
  const lit = (HGT[Math.max(0, y - 2) * MW + Math.max(0, x - 2)] - HGT[Math.min(MH - 1, y + 2) * MW + Math.min(MW - 1, x + 2)]) * 22;
  let t = 2.1 + clamp(lit, -.9, .9);
  if (!isLand(x + 1, y + 2) || !isLand(x, y + 2)) t -= .9; else if (!isLand(x - 2, y - 2) || !isLand(x, y - 2)) t += .7;   // 둔덕처럼: 남동 가장자리 그늘, 북서 가장자리 빛
  const n = fbm(x * .11, y * .11, 21, 3);
  switch (r) {
    case 0: t += (n - .5) * 1.4 - .2; break;
    case 1: { const w = fbm(x * .08, y * .08, 41, 3); if (w > .6) return w > .63 ? pick([P(20, 36, 42), P(28, 52, 56), P(40, 70, 70)], 1 + lit * .5 + (bay(x, y) - .5) * .6, x, y) : P(76, 98, 74); t += (n - .5) * 1.2 - .1; break; }
    case 2: { const b = Math.floor((y + fbm(x * .035, y * .035, 51) * 16) / 3) % 3; t += [0, .55, -.45][b]; break; }
    case 10: { const v = x * .16 + y * .5 + fbm(x * .03, y * .03, 61) * 9, f = v - Math.floor(v); t += f < .16 ? .9 : f > .82 ? -.7 : 0; break; }
    case 3: t = 2.7 + clamp(lit * 1.2, -1.2, 1.2) + (!isLand(x + 1, y + 2) ? -1 : 0); if (fbm(x * .2, y * .07, 81, 2) > .7) t -= .9; break;
    case 5: { const c = Math.abs(fbm(x * .07, y * .07, 71, 3) - .5); if (c < .016) return pick(LAVA, 2.2 - c * 40, x, y); t += (n - .5) - .2; break; }
    case 11: t += (n - .5) * 1.2 - .2; break;
    case 8: t += (n - .5) * 1.2; break;
    case 9: t += (n > .6 ? .7 : n < .38 ? -.5 : 0); break;
    case 4: t += (n > .62 ? -.8 : 0) + (n - .5) * .6; break;
    case TOWN: t += .1 + (n - .5) * .6; break;
  }
  return pick(pal, t, x, y);
}

function bakeBase() {
  buf = new Uint32Array(MW * MH); own = new Int8Array(MW * MH).fill(-1);
  bakeLand();
  // 절벽: 땅 아래로 몇 칸 두께(뜬 섬은 아래로 좁아지는 바위 뿌리)
  const cliff = new Int8Array(MW * MH), CD = 6;
  for (let x = 0; x < MW; x++) for (let y = 0; y < MH; y++) {
    const i = y * MW + x; if (LANDM[i]) continue;
    for (let k = 1; k <= 16; k++) { if (y - k < 0) break; const L = LANDM[(y - k) * MW + x]; if (L) { if (k <= (L === 2 ? 16 : CD)) cliff[i] = k; break; } }
  }
  for (const [cx, cy, rx, ry] of ISLES) for (let y = Math.floor(cy); y < cy + ry + 16; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
    if (x < 0 || y < 0 || x >= MW || y >= MH) continue; const i = y * MW + x; if (LANDM[i] || !cliff[i] || LANDM[(y - cliff[i]) * MW + x] !== 2) continue;
    const t = (y - cy - ry * .5) / (ry + rx * .7), half = rx * (1 - t) * (.9 + (fbm(x * .35, y * .1, 33) - .5) * .7);
    if (t > 0 && Math.abs(x + .5 - cx) > half) cliff[i] = 0;
  }
  const dist = new Uint8Array(MW * MH).fill(255), q = [];
  for (let i = 0; i < MW * MH; i++) if (LANDM[i] === 1 || (cliff[i] && LANDM[i - MW * cliff[i]] === 1)) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], d = dist[i]; if (d >= 60) continue; const x = i % MW;
    for (const j of [x > 0 ? i - 1 : -1, x < MW - 1 ? i + 1 : -1, i - MW, i + MW]) if (j >= 0 && j < MW * MH && dist[j] > d + 1) { dist[j] = d + 1; q.push(j); } }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x;
    if (LANDM[i] === 1) { curOwn = REG[i]; put(x, y, landColor(x, y)); continue; }
    const k = cliff[i];
    if (k && LANDM[i - k * MW] === 1) {
      const top = (y - k) * MW + x, r = REG[top], L = (LOOK[r] || LOOK[0]).cliff, fl = LANDM[top] === 2;
      curOwn = r;
      const below = y + 1 < MH && cliff[i + MW] === k + 1;
      if (!below) put(x, y, OUT);
      else if (k === 1) put(x, y, L[3]);
      else { const t = 2.3 - k / (fl ? 10 : CD) * 2 + ((x * 5 + (fl ? 0 : (hsh(x, 1, 5) * 3 | 0))) % 4 === 0 ? -.8 : 0) - ((x & 1) && k > 3 ? .3 : 0); put(x, y, pick(L, t, x, y)); }
      if (fl && !below && k > 2) { curOwn = -1; }
      continue;
    }
    curOwn = -1;
    const d = dist[i] === 255 ? 70 : dist[i];
    let t;
    if (d <= 1) t = bay(x, y + 1) < .7 ? 6 : 5;
    else if (d <= 3) t = 4 - (d - 2) * .5;
    else t = 3.2 - Math.min(2.2, (d - 3) * .14);
    t += (fbm(x * .02, y * .02, 91, 3) - .5) * .9;
    if (d > 3 && (x % 40 === 20 || y % 40 === 25) && ((x + y) & 3) < 2) t += .7;   // 옛 해도의 가는 격자
    put(x, y, pick(SEA, clamp(t, 0, 6), x, y));
  }
  for (let k = 0; k < 140; k++) { const x = (hsh(k, 1, 77) * MW) | 0, y = (hsh(k, 2, 77) * MH) | 0; if (dist[y * MW + x] < 7 || cliff[y * MW + x]) continue;   // 물결 자국
    const c = SEA[4]; put(x, y, c); put(x + 1, y + 1, c); put(x + 2, y + 1, c); put(x + 3, y, c); put(x + 4, y + 1, SEA[3]); put(x + 5, y + 1, SEA[3]); }
  // 땅 테두리: 바다에 닿는 칸은 짙은 선
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x; if (LANDM[i] !== 1) continue;
    if (!isLand(x, y - 1) || !isLand(x - 1, y) || !isLand(x + 1, y)) { curOwn = REG[i]; put(x, y, OUT); }
  }
  // 지역 경계: 옆 칸 지역이 다르면 짙은 점선
  for (let y = 1; y < MH; y++) for (let x = 1; x < MW; x++) {
    const i = y * MW + x; if (LANDM[i] !== 1) continue;
    const a = REG[i];
    if ((LANDM[i - 1] === 1 && REG[i - 1] !== a) || (LANDM[i - MW] === 1 && REG[i - MW] !== a)) { curOwn = a; if ((x + y) % 3) put(x, y, mix(get(x, y), INK, .5)); }
  }
  // 강
  curOwn = -1;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const w = WET[y * MW + x]; if (!w) continue; curOwn = REG[y * MW + x];
    if (w === 1) put(x, y, mix(get(x, y), INK, .55)); else put(x, y, pick(SEA, 3.3 + (bay(x, y) - .5) * .8 + (wetAt(x - 1, y - 1) === 2 ? 0 : .7), x, y)); }
  landmarks();
  clouds();
  SNAP = buf.slice();   // 하늘·바다 지역(뜬 섬·별빛 틈·해적선)이 구름 너머일 땐 이 판(그것들 없이)으로 되돌려요
  curOwn = 12; sprite(() => ship(30, 247)); curOwn = -1;
  drawIsles(cliff);
  drawRift();
  drawScroll();
  drawCompass(446, 196);
  return { buf, own };
}
// 뜬 섬: 구름밭 위에 (바위 뿌리 먼저, 그 위에 풀밭), 테두리는 섬 하나로
function drawIsles(cliff) {
  curOwn = 6; const L = LOOK[6].cliff;
  sprite(() => {
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x, k = cliff[i]; if (!k || LANDM[i] || LANDM[i - k * MW] !== 2) continue;
      const t = 3 - k * .28 + ((x * 3) % 4 === 0 ? -.7 : 0); put(x, y, pick(L, t, x, y)); }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (LANDM[y * MW + x] === 2) put(x, y, landColor(x, y));
  });
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x; if (LANDM[i] === 2 && LANDM[i + MW] !== 2 && y + 1 < MH) put(x, y + 1, L[3]); }
  // 폭풍 첨탑: 가운데 섬의 흰 돌 탑, 섬마다 작은 나무
  const pal = LOOK[6].pal;
  for (const [x, y] of [[366, 106], [377, 108], [412, 56], [423, 57], [390, 83], [407, 84]]) sprite(() => tree(x, y, 1.8, pal));
  sprite(() => { const x = 400, y = 82;
    for (let yy = 0; yy < 32; yy++) { const w = yy < 5 ? 1 : yy < 14 ? 2 : 3; for (let dx = -w; dx <= w; dx++) put(x + dx, y - yy, dx < 0 ? P(240, 240, 246) : dx === 0 ? P(206, 206, 220) : P(146, 146, 168)); }
    for (const yy of [9, 18, 26]) for (let dx = -3; dx <= 3; dx++) put(x + dx, y - yy, dx < 1 ? P(236, 204, 100) : P(180, 140, 60));
    put(x, y - 33, P(255, 236, 140)); put(x, y - 32, P(255, 236, 140)); put(x - 1, y - 6, P(40, 40, 60)); put(x - 1, y - 7, P(40, 40, 60)); put(x + 1, y - 14, P(40, 40, 60)); put(x, y - 22, P(40, 40, 60)); });
}
// 별빛 틈: 하늘에 간 금. 속은 별 박힌 밤하늘, 가장자리는 보랏빛, 둘레엔 떨어져 나온 별 조각(구역 발판)
const RIFTC = ramp([[8, 4, 20], [20, 10, 44], [40, 20, 80], [84, 50, 150], [150, 110, 220], [214, 190, 255], [255, 250, 255]]);
function drawRift() {
  curOwn = 7;
  // 둘레 보랏빛 번짐
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of CRACK) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const inC = (x, y) => { let c = false; for (let i = 0, j = CRACK.length - 1; i < CRACK.length; j = i++) { const a = CRACK[i], b = CRACK[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const M = new Uint8Array(MW * MH);
  for (let y = Math.max(0, y0 - 8); y <= Math.min(MH - 1, y1 + 8); y++) for (let x = Math.max(0, x0 - 8); x <= Math.min(MW - 1, x1 + 8); x++) if (inC(x + .5, y + .5)) M[y * MW + x] = 1;
  const near = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) if (xx >= 0 && yy >= 0 && xx < MW && yy < MH && M[yy * MW + xx] && (xx - x) ** 2 + (yy - y) ** 2 <= r * r) return true; return false; };
  for (let y = Math.max(0, y0 - 7); y <= Math.min(MH - 1, y1 + 7); y++) for (let x = Math.max(0, x0 - 7); x <= Math.min(MW - 1, x1 + 7); x++) {
    const i = y * MW + x; if (M[i]) continue;
    if (near(x, y, 1)) put(x, y, RIFTC[6]); else if (near(x, y, 2)) put(x, y, RIFTC[5]); else if (near(x, y, 4)) { if (bay(x, y) < .6) put(x, y, mix(get(x, y), RIFTC[4], .55)); } else if (near(x, y, 7) && bay(x, y) < .3) put(x, y, mix(get(x, y), RIFTC[3], .5));
  }
  for (let y = Math.max(0, y0); y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * MW + x; if (!M[i]) continue;
    const n = fbm(x * .09, y * .09, 141, 3);
    put(x, y, pick(RIFTC, .6 + n * 2.6, x, y));
    const h = hsh(x, y, 143); if (h < .05) put(x, y, h < .015 ? RIFTC[6] : RIFTC[5]); }
  // 떨어져 나온 별 조각 (구역 자리 밑 발판)
  for (const id of ['rift1', 'rift2', 'rift3']) { const n = NODE[id]; if (!n) continue; const [x, y] = n;
    sprite(() => poly([[x - 6, y + 1], [x + 6, y], [x + 2, y + 6], [x - 1, y + 8], [x - 4, y + 4]], (px, py) => pick(RIFTC, py <= y + 1 ? 4.5 : 3.2 - (py - y) * .3 - (px - x) * .1, px, py)), RIFTC[0]); }
}
// 제목 두루마리 (왼쪽 위): 양 끝이 말린 양피지
const PARCH = ramp([[120, 86, 52], [170, 132, 86], [210, 176, 122], [234, 210, 160], [248, 234, 196]]);
const SCROLL = { x: 8, y: 7, w: 112, h: 36 };
function drawScroll() {
  const { x, y, w, h } = SCROLL; curOwn = -1;
  sprite(() => {
    rect(x + 5, y + 2, w - 10, h - 4, (px, py) => pick(PARCH, 3.1 + (fbm(px * .2, py * .2, 151, 2) - .5) * 1.4 - (py > y + h - 6 ? .8 : 0), px, py));
    for (const [cx, sd] of [[x + 4, -1], [x + w - 5, 1]]) for (let yy = y; yy < y + h; yy++) for (let dx = -3; dx <= 3; dx++) {
      const t = dx / 3.5, c = 3.4 - Math.abs(t) * 1.8 * (sd < 0 ? (t < 0 ? 1.4 : .6) : (t > 0 ? 1.4 : .6)) - (yy === y || yy === y + h - 1 ? 1 : 0); put(cx + dx, yy, pick(PARCH, c, cx + dx, yy)); }
  }, P(60, 36, 20));
  for (let xx = x + 8; xx < x + w - 8; xx++) { if (xx % 2) put(xx, y + 4, PARCH[1]); if (xx % 2) put(xx, y + h - 5, PARCH[1]); }
}
// 나침반 (동쪽 바다): 큰 네 갈래 + 작은 네 갈래, 위는 N
function drawCompass(cx, cy) {
  curOwn = -1; const L = P(236, 222, 186), D = P(120, 90, 56), K = P(40, 28, 20);
  const arm = (a, len, wd) => { const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    poly([[cx + px * wd, cy + py * wd], [cx + ca * len, cy + sa * len], [cx - px * wd, cy - py * wd]], (x, y) => ((x + .5 - cx) * py - (y + .5 - cy) * px) * (a > 0 && a < 3 ? -1 : 1) > 0 ? L : D); };
  sprite(() => { for (let k = 0; k < 4; k++) arm(k * Math.PI / 2 + Math.PI / 4, 8, 2); for (let k = 0; k < 4; k++) arm(k * Math.PI / 2 - Math.PI / 2, 15, 3);
    ell(cx, cy, 2.4, 2.4, () => P(210, 170, 90)); }, K);
  ell(cx, cy, 13, 13, (u, v, d, x, y) => d > .86 && d < 1 && (x + y) % 2 ? mix(get(x, y), L, .5) : null);
  // N
  const nx = cx - 2, ny = cy - 24; for (let k = 0; k < 5; k++) { put(nx, ny + k, L); put(nx + 4, ny + k, L); put(nx + 1 + Math.min(3, k * .8 | 0), ny + k, L); }
}

/* ---------- 표지물 ---------- */
// 둥근 나무 (빛은 왼쪽 위)
function tree(x, y, r, pal, tr = P(58, 40, 26)) {
  put(x, y, tr); put(x + 1, y, mix(get(x + 1, y), INK, .55)); put(x + 2, y, mix(get(x + 2, y), INK, .3));
  ell(x + .5, y - r * .85, r, r * .85, (u, v, d, px, py) => {
    if (d > .74 && u + v > .5) return pal[0];
    return pick(pal, 2 - u * 1.3 - v * 1.7, px, py);
  });
}
function pine(x, y, h, pal, snow) {
  put(x, y, P(58, 40, 26)); dim(x + 1, y, .5);
  for (let k = 0; k < h; k++) { const w = Math.round(k * .42 + (k % 3 === 2 ? .4 : 0)), yy = y - h + k;
    for (let dx = -w; dx <= w; dx++) put(x + dx, yy, snow && k % 3 === 0 && dx <= 0 ? P(236, 244, 252) : dx < 0 ? pal[3] : dx === 0 ? pal[2] : pal[1]); }
}
// 산: 왼쪽 면 밝고 오른쪽 면 그늘, 꼭대기 눈
function mount(cx, by, w, h, pal, cap, seed = 1) {
  const px = cx + (hsh(cx, by, seed) - .5) * w * .25, py = by - h;
  sprite(() => poly([[cx - w / 2, by], [px, py], [cx + w / 2, by]], (x, y) => {
    const t = (y - py) / h, ridge = px + Math.sin(y * .45 + seed) * 1.6 * t + (x < px ? 0 : 0), left = x < ridge;
    const snow = cap && t < cap + (fbm(x * .3, y * .3, seed) - .5) * .3;
    if (snow) return left ? P(246, 250, 255) : (x - ridge < 1.5 ? P(206, 220, 238) : P(170, 188, 216));
    const gully = left && Math.abs(((x - px) / (t * w * .5 + .01)) * 3 % 1) < .12 && t > .3;
    return pick(pal, (left ? 3.3 - t * .9 : 1.4 - t * .5) - (gully ? .9 : 0) + (fbm(x * .2, y * .2, seed + 3) - .5) * .5, x, y);
  }), OUT, 7);
}
// 집: 벽 + 박공지붕 + 창 불빛
function house(x, y, w, h, roof, wall = [P(226, 210, 172), P(172, 150, 116)]) {
  sprite(() => {
    for (let yy = y - h + 1; yy <= y; yy++) for (let xx = x; xx < x + w; xx++) put(xx, yy, xx >= x + w - 2 ? wall[1] : wall[0]);
    const rh = Math.ceil(w / 2);
    for (let k = 0; k < rh; k++) for (let xx = x - 1 + k; xx <= x + w - k; xx++) put(xx, y - h - k, xx === x - 1 + k ? roof[2] : xx < x + w / 2 - .5 ? roof[1] : roof[0]);
    put(x + 1, y - 1, P(255, 214, 120)); if (w > 6) put(x + 3, y - 1, P(255, 214, 120)); put(x + w - 3, y, P(70, 46, 30)); put(x + w - 3, y - 1, P(70, 46, 30));
  });
  for (let xx = x; xx <= x + w + 1; xx++) dim(xx, y + 2, .4);
}
function cave(cx, by, w, h, rock, inner = P(10, 8, 12)) {
  sprite(() => ell(cx, by - h * .5, w, h * .85, (u, v, d, x, y) => pick(rock, 2.8 - u * 1.2 - v * 1.4, x, y)));
  ell(cx, by - h * .28, w * .45, h * .55, (u, v) => v > .6 ? null : (v < -.5 ? P(40, 30, 30) : inner));
}
function web(cx, cy, r, c) { for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 + .3; line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c); }
  for (const rr of [r * .4, r * .75]) for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7 + .3, b = a + Math.PI * 2 / 7; line(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cx + Math.cos(b) * rr, cy + Math.sin(b) * rr, c); } }
function tower(x, y, w, h, S, broken = 0) {
  for (let yy = y - h; yy <= y; yy++) for (let xx = x; xx < x + w; xx++) {
    if (broken && yy < y - h + broken && (xx - x) > (yy - (y - h)) * 1.4) continue;
    put(xx, yy, xx === x ? S[3] : xx >= x + w - 1 ? S[0] : ((yy + (xx >> 1)) % 3 === 0 ? S[1] : S[2]));
  }
  if (!broken) for (let xx = x - 1; xx <= x + w; xx++) { put(xx, y - h - 1, S[2]); if ((xx - x + 1) % 2 === 0) put(xx, y - h - 2, S[3]); }
  put(x + (w >> 1), y - (h >> 1), P(20, 16, 18)); put(x + (w >> 1), y - (h >> 1) - 1, P(20, 16, 18));
}
function skull(x, y, c = P(236, 226, 204), s = P(176, 164, 142)) { rect(x - 1, y - 1, 3, 2, c); put(x - 1, y + 1, s); put(x + 1, y + 1, s); put(x - 1, y - 1, P(30, 20, 20)); put(x + 1, y - 1, P(30, 20, 20)); put(x, y - 2, c); put(x - 1, y - 2, c); put(x + 1, y - 2, c); }
function nearNode(x, y, rx = 6, ry = 7) { for (const k in NODE) { const n = NODE[k]; if (Math.abs(n[0] - x) < rx && Math.abs(n[1] - y) < ry) return true; } return false; }

function landmarks() {
  const g = (r, f) => { curOwn = r; f(LOOK[r] ? LOOK[r].pal : null); };
  // 이끼 숲: 빽빽한 나무 + 무너진 사당 (숲길 끝)
  g(0, pal => {
    const S = STONE;
    sprite(() => {
      ell(80, 128, 10, 4.5, (u, v, d, x, y) => pick(S, 2.4 - v * 1.2 - u * .5, x, y));
      for (const [dx, h] of [[-7, 9], [-3, 6], [4, 11], [8, 5]]) for (let yy = 1; yy < h; yy++) { put(80 + dx, 128 - yy, S[3]); put(81 + dx, 128 - yy, S[1]); }
      for (let xx = 75; xx <= 86; xx++) put(xx, 117, xx < 80 ? S[4] : S[2]);
      put(84, 116, S[3]); put(85, 116, S[2]);
    });
    const pts = [];
    for (let k = 0; k < 900; k++) { const x = (10 + hsh(k, 1, 101) * 120) | 0, y = (104 + hsh(k, 2, 101) * 116) | 0; if (regAt(x, y) === 0 && regAt(x, y + 3) === 0 && regAt(x - 3, y) === 0 && regAt(x + 3, y) === 0 && free(x, y, 3)) pts.push([x, y]); }
    pts.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of pts) { if (nearNode(x, y) || (Math.abs(x - 80) < 13 && Math.abs(y - 124) < 10)) continue; tree(x, y, 2.3 + hsh(x, y, 9) * 1.5, pal); }
  });
  // 거미 동굴: 보랏빛 바위 언덕 + 굴 입구 + 거미줄·고치
  g(8, pal => {
    mount(78, 98, 30, 20, ROCK[8], 0, 6); mount(104, 84, 40, 30, ROCK[8], 0, 4); mount(124, 74, 22, 14, ROCK[8], 0, 5);
    cave(102, 86, 9, 12, ROCK[8]);
    web(102, 76, 9, P(224, 224, 240)); web(76, 90, 5, P(190, 190, 212));
    for (const [x, y] of [[94, 76], [112, 74], [88, 88], [118, 80]]) { line(x, y - 1, x, y - 5, P(190, 190, 210)); sprite(() => { put(x, y, P(236, 232, 220)); put(x, y + 1, P(206, 200, 188)); put(x, y + 2, P(176, 170, 160)); }); }
  });
  // 안개 늪: 갈대·죽은 나무·가라앉은 등대
  g(1, pal => {
    for (let k = 0; k < 160; k++) { const x = (124 + hsh(k, 3, 7) * 96) | 0, y = (60 + hsh(k, 4, 7) * 86) | 0; if (regAt(x, y) !== 1 || regAt(x, y + 3) !== 1 || !free(x, y, 1) || nearNode(x, y, 4, 5)) continue;
      const h = 2 + (hsh(k, 5, 7) * 3 | 0); for (let yy = 0; yy < h; yy++) put(x, y - yy, yy === h - 1 ? P(140, 136, 80) : pal[3 - (yy & 1)]); }
    for (const [x, y] of [[158, 106], [194, 86], [134, 138], [196, 120]]) sprite(() => { const c = P(64, 56, 46); line(x, y, x, y - 10, c); line(x, y - 5, x - 3, y - 8, c); line(x, y - 7, x + 3, y - 11, c); line(x - 3, y - 8, x - 5, y - 8, c); });
    // 등대: 웅덩이에 비스듬히 잠김
    ell(184, 140, 10, 4, (u, v, d, x, y) => d > .72 ? P(76, 100, 78) : pick([P(16, 30, 38), P(24, 46, 52), P(36, 64, 66)], 1.2 - v * .9, x, y));
    sprite(() => { for (let k = 0; k < 19; k++) { const x = 182 + k * .32, y = 140 - k, red = (k >> 2) % 2 === 0, w = k > 15 ? 1 : 2;
      for (let dx = -w; dx <= w; dx++) put(x + dx, y, red ? [P(110, 34, 32), P(150, 48, 42), P(196, 72, 56)][clamp(1 - dx, 0, 2)] : [P(150, 140, 126), P(196, 186, 168), P(236, 228, 210)][clamp(1 - dx, 0, 2)]); }
      rect(186, 117, 3, 3, P(60, 56, 56)); put(187, 118, P(255, 232, 150)); put(187, 116, P(60, 56, 56)); });
    for (let k = 0; k < 7; k++) put(176 + k * 3, 141, SEA[5]);
  });
  // 고블린 소굴: 갈색 바위 언덕 + 땅굴 + 나무 울타리 + 금화 + 깃발
  g(9, pal => {
    mount(208, 164, 22, 14, ROCK[9], 0, 9); mount(188, 172, 38, 24, ROCK[9], 0, 8);
    cave(186, 174, 8, 11, ROCK[9], P(14, 10, 8));
    sprite(() => { for (let k = 0; k < 10; k++) { const x = 168 + k * 3, y = 184 + (k % 2); line(x, y, x, y - 5, k & 1 ? WOOD[2] : WOOD[1]); put(x, y - 6, WOOD[3]); } line(168, 181, 195, 181, WOOD[0]); });
    sprite(() => ell(202, 178, 4, 2.5, (u, v, d, x, y) => (x + y) % 3 === 0 ? P(255, 240, 150) : (x + y) % 3 === 1 ? P(240, 190, 60) : P(190, 130, 30)));
    sprite(() => { line(212, 156, 212, 144, WOOD[1]); for (let k = 0; k < 5; k++) { put(213 + k, 144, P(200, 60, 40)); put(213 + k, 145, k < 4 ? P(160, 40, 30) : P(0, 0, 0)); put(213 + k, 146, k < 3 ? P(120, 30, 24) : null); } skull(215, 145, P(240, 230, 210)); });
  });
  // 붉은 협곡: 메사(평평한 바위 탁자) + 갈라진 골짜기 + 붉은등 둥지
  g(2, pal => {
    const mesa = (x, y, w, h) => sprite(() => {
      for (let yy = 0; yy <= h; yy++) { const ext = Math.round(yy * .4), x0 = x - ext, x1 = x + w + ext, band = yy % 3 === 2 ? -1 : 0;
        for (let xx = x0; xx < x1; xx++) { const rel = (xx - x0) / (x1 - x0); put(xx, y - h + yy, pal[clamp((rel < .3 ? 3 : rel > .72 ? 1 : 2) + band, 0, 4)]); } }
      for (let xx = x; xx < x + w; xx++) { put(xx, y - h - 1, xx < x + w * .6 ? pal[4] : pal[3]); put(xx, y - h - 2, xx < x + w * .6 ? pal[4] : pal[3]); }
    }, OUT, 15);
    line(176, 196, 186, 200, OUT); line(186, 200, 200, 196, OUT); line(200, 196, 210, 202, OUT); line(232, 210, 244, 214, OUT); line(244, 214, 252, 212, OUT);
    mesa(206, 198, 10, 8); mesa(236, 202, 7, 6); mesa(180, 224, 9, 6); mesa(240, 186, 13, 10); mesa(214, 228, 6, 4);
    sprite(() => ell(268, 196, 6, 3.4, (u, v, d, x, y) => pick([P(90, 20, 20), P(150, 36, 28), P(210, 70, 40), P(250, 140, 80)], 2.2 - u - v * 1.4, x, y)));
    put(267, 194, P(20, 10, 10)); put(270, 195, P(20, 10, 10)); line(262, 193, 260, 190, P(60, 20, 16)); line(274, 193, 276, 190, P(60, 20, 16));
  });
  // 모래 바다: 사암 기둥·고래 갈비뼈·오아시스
  g(10, pal => {
    const bone = P(240, 232, 210), bs = P(186, 172, 150);
    sprite(() => { for (let k = 0; k < 7; k++) { const x = 296 + k * 3.6, hh = 7 + (k < 4 ? k : 7 - k) * 1.3; for (let t = 0; t <= 10; t++) { const a = t / 10 * Math.PI; put(x + Math.cos(a) * 2.2, 236 - Math.sin(a) * hh, t < 5 ? bone : bs); } }
      line(292, 236, 322, 236, bs);
      ell(326, 233, 5, 3.4, (u, v, d, x, y) => pick([P(196, 186, 166), P(240, 234, 216)], 1.2 - v - u * .4, x, y)); put(324, 232, P(24, 20, 20)); put(325, 232, P(24, 20, 20)); });
    sprite(() => ell(272, 208, 6, 2.6, (u, v, d, x, y) => d > .6 ? P(120, 170, 90) : SEA[3 + (v < 0 ? 1 : 0)]));
    tree(268, 206, 2.2, LOOK[0].pal); tree(278, 207, 1.9, LOOK[0].pal);
    for (const [x, y, h] of [[292, 214, 10], [300, 204, 7], [334, 214, 8]]) sprite(() => { for (let yy = 0; yy < h; yy++) { put(x, y - yy, pal[4]); put(x + 1, y - yy, pal[2]); put(x + 2, y - yy, pal[1]); } put(x - 1, y - h, pal[3]); put(x + 3, y - h, pal[1]); });
  });
  // 무너진 성채: 폭풍 언덕 위 성
  g(4, pal => {
    mount(362, 176, 36, 14, pal, 0, 12);
    sprite(() => {
      for (let xx = 352; xx < 372; xx++) for (let yy = 158; yy <= 168; yy++) put(xx, yy, (yy % 3) ? STONE[2] : STONE[1]);
      for (let xx = 352; xx < 372; xx += 2) put(xx, 157, STONE[3]);
      tower(348, 168, 5, 16, STONE); tower(359, 166, 6, 22, STONE, 7); tower(370, 168, 5, 12, STONE);
      for (let yy = 162; yy <= 168; yy++) { put(361, yy, P(24, 18, 16)); put(362, yy, P(24, 18, 16)); }
      put(351, 158, P(255, 200, 110)); put(372, 162, P(255, 200, 110));
    });
  });
  // 서리 고원: 눈 덮인 봉우리·얼어붙은 호수·소나무·거인의 옥좌
  g(3, pal => {
    sprite(() => ell(282, 140, 13, 5, (u, v, d, x, y) => d > .76 ? P(150, 180, 214) : pick([P(150, 192, 226), P(192, 224, 244), P(232, 248, 255)], 1.5 - u * .7 - v, x, y)), P(110, 130, 170));
    line(276, 139, 280, 141, P(120, 160, 200)); line(287, 138, 290, 142, P(120, 160, 200));
    const M = ramp([[70, 86, 124], [100, 120, 160], [140, 160, 198], [180, 198, 228], [222, 234, 248]]);
    mount(234, 120, 26, 22, M, .5, 14); mount(258, 112, 20, 15, M, .45, 15); mount(318, 126, 18, 13, M, .45, 16); mount(296, 108, 16, 11, M, .5, 17);
    sprite(() => { rect(240, 96, 7, 4, P(170, 210, 240)); rect(240, 88, 2, 8, P(200, 230, 250)); rect(245, 88, 2, 8, P(140, 180, 220)); rect(242, 84, 3, 4, P(220, 240, 255)); put(243, 82, P(240, 250, 255)); }, P(60, 80, 120));
    const PN = ramp([[18, 46, 48], [28, 66, 62], [40, 90, 78], [64, 116, 96]]);
    for (const [x, y] of [[292, 152], [298, 154], [264, 138], [302, 120], [226, 130], [312, 148], [250, 132]]) sprite(() => pine(x, y, 7, PN, true));
  });
  // 오우거 동굴: 검붉은 산 + 큰 굴 + 모닥불 + 해골
  g(11, pal => {
    mount(248, 48, 24, 16, ROCK[11], 0, 19); mount(198, 70, 26, 18, ROCK[11], 0, 20); mount(222, 66, 38, 28, ROCK[11], 0, 18);
    cave(222, 68, 10, 13, ROCK[11], P(16, 8, 6));
    sprite(() => skull(222, 50, P(240, 230, 208), P(176, 164, 142)));
    for (const [x, y, c] of [[221, 65, P(255, 210, 120)], [222, 64, P(255, 240, 180)], [223, 65, P(255, 170, 70)], [222, 65, P(255, 150, 60)]]) put(x, y, c);
    sprite(() => { line(206, 74, 210, 72, P(230, 220, 200)); line(232, 74, 236, 76, P(230, 220, 200)); });
  });
  // 잿빛 화산: 큰 원뿔 + 분화구 + 용암 줄기
  g(5, () => {
    const V = ROCK[5];
    mount(332, 76, 24, 14, V, 0, 23);
    mount(300, 52, 60, 40, V, 0, 22);
    const tx = 300 + (hsh(300, 52, 22) - .5) * 15;
    ell(tx, 13, 6, 2, (u, v, d, x, y) => pick(LAVA, 2.8 - d * 1.6 - v, x, y));
    for (const [dx, len, s] of [[-3, 24, -.28], [2, 30, .32], [0, 18, .04]]) for (let k = 0; k < len; k++) { const x = tx + dx + s * k + Math.sin(k * .45 + dx) * .8; put(x, 14 + k, pick(LAVA, 3.6 - k / len * 2.8, x | 0, k)); if (k > 3) dim(x + 1, 14 + k, .3); }
  });
  // 마을 등불 나루: 광장·집들·큰 등불·부두
  g(TOWN, () => {
    ell(72, 210, 8, 4.5, (u, v, d, x, y) => pick(STONE, (x + y) % 3 ? 3 : 2.3, x, y));
    const ROOFS = [[P(110, 34, 26), P(166, 58, 42), P(204, 96, 66)], [P(46, 56, 84), P(70, 86, 122), P(110, 130, 160)], [P(104, 68, 34), P(146, 100, 54), P(190, 140, 80)], [P(54, 70, 40), P(86, 110, 60), P(126, 150, 84)]];
    for (const [x, y, w, h, r] of [[54, 202, 7, 4, 0], [82, 200, 7, 4, 1], [56, 218, 8, 4, 2], [74, 224, 7, 4, 3], [86, 214, 6, 3, 0], [46, 210, 6, 3, 1], [64, 196, 6, 3, 2]]) house(x, y, w, h, ROOFS[r]);
    sprite(() => { line(72, 210, 72, 198, WOOD[0]); line(71, 199, 73, 199, WOOD[1]); rect(71, 195, 3, 3, P(60, 44, 30)); put(72, 196, P(255, 214, 110)); put(72, 194, P(60, 44, 30)); });
    sprite(() => { for (let xx = 34; xx < 50; xx++) { put(xx, 219, WOOD[3 - (xx % 3 === 0)]); put(xx, 220, WOOD[1]); } for (let xx = 35; xx < 50; xx += 4) { put(xx, 221, WOOD[0]); put(xx, 222, WOOD[0]); } });
  });
  curOwn = -1;
}
function ship(x, y) {
  const hull = [P(34, 22, 16), P(62, 40, 26), P(92, 62, 38), P(120, 86, 52)], sail = [P(12, 10, 14), P(26, 22, 30), P(44, 40, 50), P(64, 60, 72)];
  poly([[x - 13, y - 4], [x + 14, y - 5], [x + 10, y + 2], [x - 9, y + 2]], (px, py) => py <= y - 4 ? hull[3] : py >= y + 1 ? hull[0] : py === y - 3 ? hull[2] : hull[1]);
  for (let xx = x - 9; xx < x + 10; xx += 3) put(xx, y - 2, P(206, 176, 96));
  for (const [mx, h, w] of [[x - 5, 19, 6], [x + 5, 15, 5]]) {
    line(mx, y - 5, mx, y - 6 - h, WOOD[1]);
    poly([[mx - w, y - h - 1], [mx + w, y - h - 2], [mx + w + 1, y - 9], [mx - w + 1, y - 8]], (px, py) => pick(sail, 2.2 - (px - mx) * .22 - (py - (y - h)) * .04, px, py));
    skull(mx, y - 6 - h * .5, P(220, 214, 200), P(170, 160, 150));
    put(mx + 1, y - 7 - h, P(210, 40, 40)); put(mx + 2, y - 7 - h, P(210, 40, 40)); put(mx + 3, y - 8 - h, P(170, 30, 30));
  }
  line(x + 14, y - 5, x + 19, y - 9, WOOD[1]);
}

/* ---------- 구름 ---------- */
// 뭉게구름: 둥근 덩이 여럿, 덩이마다 위가 밝고 아래가 그늘, 밑에 짙은 테
function cloud(cx, cy, w, h, seed) {
  const puffs = [], n = Math.max(3, Math.round(w / 7));
  for (let k = 0; k < n; k++) { const t = n === 1 ? .5 : k / (n - 1), r = h * (.55 + .45 * Math.sin(t * Math.PI)) * (.8 + hsh(k, seed, 3) * .4);
    puffs.push([cx - w / 2 + w * t, cy + h * .35 - r * .7 + (hsh(k, seed, 4) - .5) * h * .2, r]); }
  for (let k = 0; k < n - 1; k++) puffs.push([cx - w / 2 + w * (k + .5) / (n - 1), cy - h * .05 - (hsh(k, seed, 6)) * h * .3, h * (.45 + hsh(k, seed, 5) * .3)]);
  const x0 = Math.floor(cx - w / 2 - h), x1 = Math.ceil(cx + w / 2 + h), y0 = Math.floor(cy - h * 1.5), y1 = Math.ceil(cy + h * .6);
  sprite(() => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (y > cy + h * .45) continue;
    let best = -1; for (let k = 0; k < puffs.length; k++) { const [px, py, r] = puffs[k]; if (Math.hypot(x + .5 - px, (y + .5 - py) * 1.1) < r && (best < 0 || py > puffs[best][1])) best = k; }
    if (best < 0) continue;
    const [px, py, r] = puffs[best], v = (y + .5 - py) / r, u = (x + .5 - px) / r;
    put(x, y, pick(CLOUD, 3.6 - v * 2 - u * .6 - (y > cy + h * .2 ? 1.2 : 0), x, y));
  } }, CLOUD[0], 15);
}
function clouds() {
  curOwn = -1;
  // 하늘 구름밭 (폭풍 첨탑·별빛 틈 아래)
  for (const [x, y, w, h, s] of [[468, 126, 40, 10, 1], [430, 116, 46, 11, 2], [384, 142, 40, 9, 3], [404, 100, 30, 8, 5], [452, 98, 24, 7, 6]]) cloud(x, y, w, h, s);
  // 가장자리 구름
  for (const [x, y, w, h, s] of [[16, 10, 34, 9, 11], [64, 4, 40, 8, 12], [470, 262, 36, 10, 13], [432, 270, 40, 9, 14], [180, 270, 30, 6, 15], [6, 72, 18, 7, 16], [250, 6, 26, 6, 17], [146, 18, 22, 6, 18]]) cloud(x, y, w, h, s);
}


/* ---------- 글자: 갈무리 픽셀 폰트를 캔버스에 찍어 칸으로 ---------- */
const FONT_S = '10px Galmuri9', FONT_M = '12px Galmuri11';
const fontsOk = () => !document.fonts || (document.fonts.check(FONT_S) && document.fonts.check(FONT_M));
const TXT = new Map();
function textMask(str, font = FONT_S) {
  const key = font + '|' + str; if (TXT.has(key)) return TXT.get(key);
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); c.font = font;
  const cw = Math.ceil(c.measureText(str).width) + 3, h = parseInt(font, 10) + 6; cv.width = cw; cv.height = h;
  c.font = font; c.textBaseline = 'top'; c.fillStyle = '#fff'; c.fillText(str, 1, 1);
  const d = c.getImageData(0, 0, cw, h).data, m = new Uint8Array(cw * h); let top = h, bot = -1, rgt = 0, lft = cw;
  for (let y = 0; y < h; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 110) { m[y * cw + x] = 1; top = Math.min(top, y); bot = Math.max(bot, y); rgt = Math.max(rgt, x); lft = Math.min(lft, x); }
  const r = { cw, m, top: bot < 0 ? 0 : top, bot: Math.max(0, bot), l: bot < 0 ? 0 : lft, r: rgt, w: bot < 0 ? 0 : rgt - lft + 1, h: bot < 0 ? 0 : bot - top + 1 };
  if (fontsOk()) TXT.set(key, r); return r;
}
// T를 (x, y)에 (글자 칸의 왼쪽 위), ol이면 1칸 테두리
function drawText(B, T, x, y, c, ol) {
  const at = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) return -1; return yy * MW + xx; };
  if (ol != null) for (let yy = T.top - 1; yy <= T.bot + 1; yy++) for (let xx = T.l - 1; xx <= T.r + 1; xx++) {
    const on = yy >= 0 && yy < T.m.length / T.cw && xx >= 0 && xx < T.cw && T.m[yy * T.cw + xx]; if (on) continue;
    let nb = false; for (let a = -1; a <= 1 && !nb; a++) for (let b = -1; b <= 1; b++) { const y2 = yy + a, x2 = xx + b; if (y2 >= 0 && x2 >= 0 && x2 < T.cw && y2 * T.cw + x2 < T.m.length && T.m[y2 * T.cw + x2]) { nb = true; break; } }
    if (nb) { const i = at(x + xx - T.l, y + yy - T.top); if (i >= 0) B[i] = ol; }
  }
  for (let yy = T.top; yy <= T.bot; yy++) for (let xx = T.l; xx <= T.r; xx++) if (T.m[yy * T.cw + xx]) { const i = at(x + xx - T.l, y + yy - T.top); if (i >= 0) B[i] = typeof c === 'function' ? c(yy - T.top) : c; }
}

/* ---------- 진행 상태 ---------- */
// game.js의 전역은 let·const라 window에 없어서 이름으로 바로 부름 (도감·시험 판에는 없을 수 있어 typeof로 지킴)
const gC = () => (typeof C !== 'undefined' && C) || window.WM_TEST_C || {};
const gMAP = () => window.MAP || {};
const Zs = () => window.ZONES || [];
const zIdx = id => Zs().findIndex(z => z.id === id);
function regionOrder() { const o = []; for (const z of Zs()) { const r = z.region || 0; if (!o.includes(r)) o.push(r); } return o; }
function readState() {
  const c = gC(), M = gMAP();
  const ways = new Set(c.ways || [0]), cur = M.town ? -1 : (typeof M.zone === 'number' && M.zone >= 0 && Zs()[M.zone] ? M.zone : null);
  const order = regionOrder(); let last = 0;
  ways.forEach(z => { if (Zs()[z]) last = Math.max(last, order.indexOf(Zs()[z].region || 0)); });
  if (cur != null && cur >= 0) last = Math.max(last, order.indexOf(Zs()[cur].region || 0));
  const st = {}; order.forEach((r, i) => { st[r] = i <= last ? 'on' : i === last + 1 ? 'next' : 'far'; }); st[TOWN] = 'on';
  return { ways, cur, st, inTown: !!M.town, ferry: !!c.ferry, bossGone: c.bossGone || [], seeds: c.seeds || {}, kills: c.bossKillsBy || {} };
}
const regOfId = id => id === 'town' ? TOWN : ((Zs().find(z => z.id === id) || {}).region || 0);

/* ---------- 칠하기: 구운 판 + 상태(먹빛·구름) + 점선 길 + 이름표 ---------- */
let BASE = null, PB = null, FB = null, ST = null, PATH = null, IMG = null, STARS = null, SPARK = null;
const FOGC = ramp([[84, 96, 122], [124, 136, 160], [166, 176, 198], [204, 212, 226], [234, 238, 246]]);
const sepia = (c, x, y) => pick(SEPIA, lum(c) * 6.4 - .2, x, y);
function buildPath() {
  const ids = ['town', ...Zs().filter(z => !z.sea && NODE[z.id]).map(z => z.id)];
  const ctrl = [], segOf = [];
  ids.forEach((id, k) => { const a = NODE[id]; ctrl.push(a); segOf.push(k);
    if (k < ids.length - 1) { const b = NODE[ids[k + 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, sd = (k % 2 ? 1 : -1) * (.1 + hsh(k, 7, 99) * .12) * L;
      ctrl.push([(a[0] + b[0]) / 2 - dy / L * sd, (a[1] + b[1]) / 2 + dx / L * sd]); segOf.push(k); } });
  const dots = []; let acc = 3, px = ctrl[0][0], py = ctrl[0][1];
  for (let i = 0; i < ctrl.length - 1; i++) { const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let t = 0; t < 1; t += .02) { const [x, y] = cr(p0, p1, p2, p3, t); acc += Math.hypot(x - px, y - py); px = x; py = y; if (acc >= 6) { acc = 0; dots.push({ x: Math.round(x), y: Math.round(y), s: segOf[i] }); } } }
  const ferry = []; { const rp = riverPts().filter(p => p[1] > 84).reverse(); let a2 = 0, qx = rp[0][0], qy = rp[0][1]; for (const [x, y] of rp) { a2 += Math.hypot(x - qx, y - qy); qx = x; qy = y; ferry.push([Math.round(x), Math.round(y), (a2 % 5) < 2.5]); } }
  const sea = []; for (const [x, y] of spline([[35, 222], [44, 230], [45, 238]], .04)) sea.push([Math.round(x), Math.round(y)]);
  return { ids, dots, ferry, sea };
}
const accessible = id => id === 'town' || ST.ways.has(zIdx(id));
function paint() {
  ST = readState();
  if (!BASE) { const b = bakeBase(); BASE = { buf: b.buf.slice(), own: b.own.slice(), snap: SNAP }; PATH = buildPath(); }
  const src = BASE.buf, O = BASE.own, S = new Array(MW * MH);
  PB = new Uint32Array(src);
  const so = o => o < 0 ? 'on' : (ST.st[o] || 'on');
  for (let i = 0; i < MW * MH; i++) S[i] = so(O[i]);
  for (let i = 0; i < MW * MH; i++) { const s = S[i]; if (s === 'next') PB[i] = sepia(src[i], i % MW, (i / MW) | 0); else if (s === 'far' && SKYR.has(O[i])) PB[i] = BASE.snap[i]; }
  fogClouds(S, O);
  // 점선 길: 둘 다 깨운 돌이면 밝게, 아니면 흐리게. 구름 속은 안 보임
  const nodes = PATH.ids.map(id => NODE[id]);
  PATH.dots.forEach((d, k) => {
    if (nodes.some(n => Math.abs(n[0] - d.x) < 5 && Math.abs(n[1] - d.y) < 6)) { d.hide = true; return; }
    const i = d.y * MW + d.x, ea = ST.st[regOfId(PATH.ids[d.s])] === 'far' || ST.st[regOfId(PATH.ids[d.s + 1])] === 'far';
    if (i < 0 || i >= MW * MH || S[i] === 'far' || (ea && O[i] < 0)) { d.hide = true; return; }
    d.hide = false; d.lit = accessible(PATH.ids[d.s]) && accessible(PATH.ids[d.s + 1]); d.k = k;
    dot(PB, d.x, d.y, d.lit ? 2 : S[i] === 'next' ? 0 : 1);
  });
  if (ST.st[1] !== 'far' && ST.ferry) for (const [x, y, on] of PATH.ferry) if (on && S[y * MW + x] !== 'far') PB[y * MW + x] = P(214, 238, 236);
  if (ST.st[12] !== 'far') PATH.sea.forEach(([x, y], k) => { if ((k >> 1) % 2 === 0) { PB[y * MW + x] = P(214, 238, 236); if (y + 1 < MH) PB[(y + 1) * MW + x] = SEA[1]; } });
  // 지역 이름표
  const RG = window.REGIONS || [];
  for (const r in LBL) { const s = +r === TOWN ? 'on' : ST.st[r]; if (!s || s === 'far') continue;
    const name = +r === TOWN ? (window.TOWN_NAME || '등불 나루') : (RG[r] || {}).name; if (!name) continue;
    plaque(PB, textMask(name), LBL[r][0], LBL[r][1], s === 'next'); }
  // 두루마리: 제목과 깨운 돌 수
  const T1 = textMask('등불 나루 너머', FONT_M), n = Zs().filter((z, i) => ST.ways.has(i)).length, T2 = textMask(`깨운 이정표 돌 ${n} / ${Zs().length}`);
  drawText(PB, T1, SCROLL.x + (SCROLL.w - T1.w >> 1), SCROLL.y + 7, P(70, 40, 20));
  drawText(PB, T2, SCROLL.x + (SCROLL.w - T2.w >> 1), SCROLL.y + 22, P(124, 84, 46));
  FB = new Uint32Array(MW * MH); IMG = new ImageData(new Uint8ClampedArray(FB.buffer), MW, MH);
  if (!STARS) { STARS = []; SPARK = [];
    for (let i = 0; i < MW * MH; i++) { const x = i % MW, y = (i / MW) | 0; if (O[i] === 7 && hsh(x, y, 191) < .03) STARS.push([x, y, hsh(x, y, 193) * 6.28]); if (O[i] < 0 && hsh(x, y, 197) < .0016) SPARK.push([x, y, hsh(x, y, 199) * 6.28]); } }
}
// 구름 너머 땅: 뭉게구름 덩이로 덮어요 (덩이마다 왼쪽 위가 밝고 아래가 그늘, 앞 덩이 윗가에 테)
const SKYR = new Set([6, 7, 12]);
function fogClouds(S, O) {
  const far = new Uint8Array(MW * MH); let any = false;
  for (let i = 0; i < MW * MH; i++) if (S[i] === 'far' && !SKYR.has(O[i])) { far[i] = 1; any = true; }
  if (!any) return;
  const puffs = [];
  for (let gy = -4, row = 0; gy < MH + 14; gy += 12, row++) for (let gx = (row & 1) * 9 - 4; gx < MW + 14; gx += 18) {
    const big = hsh(gx, gy, 217) < .3, cx = gx + (hsh(gx, gy, 211) - .5) * 12, cy = gy + (hsh(gx, gy, 213) - .5) * 9, r = big ? 13 + hsh(gx, gy, 215) * 5 : 8 + hsh(gx, gy, 215) * 5;
    let hit = false; for (let a = 0; a < 8 && !hit; a++) { const x = Math.round(cx + Math.cos(a * .785) * r * .5), y = Math.round(cy + Math.sin(a * .785) * r * .5); if (x >= 0 && y >= 0 && x < MW && y < MH && far[y * MW + x]) hit = true; }
    if (hit || (cx >= 0 && cy >= 0 && cx < MW && cy < MH && far[(cy | 0) * MW + (cx | 0)])) puffs.push([cx, cy, r]);
  }
  const CS = 16, GW = Math.ceil(MW / CS) + 1, grid = Array.from({ length: GW * (Math.ceil(MH / CS) + 1) }, () => []);   // 덩이를 칸에 나눠 담아 픽셀마다 가까운 덩이만 봄
  puffs.forEach(([cx, cy, r], k) => { for (let gy = Math.max(0, Math.floor((cy - r) / CS)); gy <= Math.min(Math.ceil(MH / CS), Math.floor((cy + r) / CS)); gy++) for (let gx = Math.max(0, Math.floor((cx - r) / CS)); gx <= Math.min(GW - 1, Math.floor((cx + r) / CS)); gx++) grid[gy * GW + gx].push(k); });
  const pid = new Int16Array(MW * MH).fill(-1);
  const nearM = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (far[y * MW + x]) for (let yy = Math.max(0, y - 2); yy <= Math.min(MH - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(MW - 1, x + 2); xx++) nearM[yy * MW + xx] = 1;
  const near = (x, y) => nearM[y * MW + x] === 1;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = y * MW + x; if (!far[i] && !near(x, y)) continue;
    let best = -1; for (const k of grid[((y / CS) | 0) * GW + ((x / CS) | 0)]) { const [cx, cy, r] = puffs[k]; if (Math.abs(cy - y) > r || Math.abs(cx - x) > r) continue; if ((x + .5 - cx) ** 2 + ((y + .5 - cy) * 1.15) ** 2 < r * r && (best < 0 || cy > puffs[best][1])) best = k; }
    if (best < 0) { if (far[i]) PB[i] = FOGC[1]; continue; }
    pid[i] = best; const [cx, cy, r] = puffs[best], u = (x + .5 - cx) / r, v = (y + .5 - cy) / r;
    PB[i] = pick(FOGC, 3.3 - v * 2.2 - u * .8, x, y);
  }
  for (let y = 1; y < MH; y++) for (let x = 0; x < MW; x++) { const i = y * MW + x, a = pid[i], b = pid[i - MW]; if (a < 0) continue;
    if ((b >= 0 && b !== a && puffs[a][1] > puffs[b][1]) || (b < 0 && !far[i - MW])) PB[i] = FOGC[0]; }
}
// 점 하나: 2x2에 오른쪽 아래 그림자 (lv 2 밝음, 1 흐림, 0 먹빛)
const DOTC = [[P(98, 70, 44), P(70, 50, 30)], [P(150, 126, 96), P(104, 84, 62)], [P(255, 240, 196), P(226, 190, 120)]];
function dot(B, x, y, lv, hot) {
  const [a, b] = hot ? [P(255, 255, 255), P(255, 226, 150)] : DOTC[lv];
  const set = (xx, yy, c) => { if (xx >= 0 && yy >= 0 && xx < MW && yy < MH) B[yy * MW + xx] = c; };
  const o = lv === 0 ? P(60, 42, 26) : OUT;
  for (const [dx, dy] of [[-1, 0], [-1, 1], [0, -1], [1, -1], [2, 0], [2, 1], [0, 2], [1, 2]]) set(x + dx, y + dy, o);
  set(x, y, a); set(x + 1, y, a); set(x, y + 1, a); set(x + 1, y + 1, b);
}
const mixB = (B, x, y) => x < MW && y < MH ? mix(B[y * MW + x], INK, .4) : 0;
function plaque(B, T, cx, y, old) {
  const w = T.w + 8, h = T.h + 5, x = Math.round(cx - w / 2);
  const bg = old ? P(86, 64, 42) : P(40, 26, 16), bd = old ? P(150, 120, 84) : P(196, 150, 72), tx = old ? P(232, 212, 172) : P(246, 230, 190), sh = P(10, 6, 4);
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) continue;
    const edge = yy === y || yy === y + h - 1 || xx === x || xx === x + w - 1, corner = (yy === y || yy === y + h - 1) && (xx === x || xx === x + w - 1);
    if (!corner) B[yy * MW + xx] = edge ? bd : bg; }
  for (let xx = x + 1; xx <= x + w; xx++) if (y + h < MH && xx < MW) B[(y + h) * MW + xx] = sh;
  for (let yy = y + 1; yy < y + h; yy++) if (x + w < MW) B[yy * MW + x + w] = sh;
  drawText(B, T, x + 4, y + 3, tx);
}

/* ---------- 매 프레임: 불빛·용암·번개·별·물결·길 반짝임·돌 표시 ---------- */
const SPR = {
  way: ['...k...', '..kLk..', '.kLLDk.', '.kLcDk.', '.kLcDk.', '.kLLDk.', 'kLLLDDk', 'kkkkkkk'],
  arrow: ['kkkkkkk', 'kYYYYYk', '.kYYYk.', '..kYk..', '...k...'],
  skull: ['.www.', 'wkwkw', '.www.', '.w.w.'],
};
function blit(B, rows, x, y, pal) { for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) { const ch = rows[r][c], col = pal[ch]; if (col == null) continue; const xx = x + c, yy = y + r; if (xx >= 0 && yy >= 0 && xx < MW && yy < MH) B[yy * MW + xx] = col; } }
const halo = (B, cx, cy, r, c, k) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { if (x < 0 || y < 0 || x >= MW || y >= MH) continue; const d = Math.hypot(x + .5 - cx, y + .5 - cy) / r; if (d < 1 && bay(x, y) < (1 - d) * k) B[y * MW + x] = mix(B[y * MW + x], c, .55); } };
function anim(t) {
  const B = FB, on = r => ST.st[r] === 'on';
  // 바다 반짝임
  for (const [x, y, ph] of SPARK) { const v = Math.sin(t * 2.2 + ph); if (v > .82) B[y * MW + x] = v > .95 ? P(240, 250, 250) : SEA[4]; }
  // 마을 큰 등불
  halo(B, 72.5, 196.5, 5 + Math.sin(t * 9) * .5 + Math.sin(t * 23) * .3, P(255, 200, 110), .55); B[196 * MW + 72] = Math.sin(t * 13) > 0 ? P(255, 240, 170) : P(255, 214, 110);
  // 가라앉은 등대 불빛
  if (on(1) && Math.sin(t * 2.4) > .2) { halo(B, 187.5, 118.5, 4, P(255, 230, 150), .7); B[118 * MW + 187] = P(255, 255, 220); }
  // 화산: 분화구 끓음 + 연기
  if (on(5)) { const tx = 300 + (hsh(300, 52, 22) - .5) * 15;
    for (let k = 0; k < 10; k++) { const x = Math.round(tx - 5 + hsh(k, Math.floor(t * 8), 3) * 10), y = 12 + (hsh(k, Math.floor(t * 8), 4) * 3 | 0); if (BASE.own[y * MW + x] === 5) B[y * MW + x] = LAVA[3 + (k & 1)]; }
    for (let k = 0; k < 5; k++) { const ph = (t * .22 + k / 5) % 1, x = tx + ph * 14 + Math.sin(ph * 6 + k) * 2, y = 10 - ph * 20, r = 1.5 + ph * 3.5;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) { if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) continue; const d = Math.hypot(xx + .5 - x, yy + .5 - y) / r; if (d < 1 && bay(xx, yy) < (1 - ph) * .9) B[yy * MW + xx] = d < .5 && yy < y ? P(150, 140, 136) : P(96, 88, 88); } } }
  // 번개: 첨탑 꼭대기·성채 위 먹구름
  const bolt = (x, y, len, seed) => { let px = x; for (let k = 0; k < len; k++) { px += (hsh(k, seed, 7) - .5) * 2.2; const xx = Math.round(px), yy = y + k; if (xx >= 0 && yy >= 0 && xx < MW && yy < MH) { B[yy * MW + xx] = P(255, 255, 230); if (xx + 1 < MW) B[yy * MW + xx + 1] = P(200, 220, 255); } } };
  if (on(6)) { const ph = (t * .45) % 1; if (ph < .06 || (ph > .1 && ph < .13)) { bolt(396, 34, 15, Math.floor(t * .45)); halo(B, 400, 48, 9, P(220, 230, 255), .6); } }
  if (on(4)) { const ph = (t * .33 + .5) % 1; if (ph < .05) { bolt(358, 142, 12, Math.floor(t * .33) + 9); halo(B, 360, 150, 7, P(220, 230, 255), .5); } }
  // 별빛 틈: 별 깜빡임 + 가장자리 숨쉬기
  if (on(7)) for (const [x, y, ph] of STARS) { const v = Math.sin(t * 3 + ph); B[y * MW + x] = v > .6 ? P(255, 255, 255) : v > 0 ? RIFTC[5] : RIFTC[3]; }
  // 점선 길 반짝임: 깨운 길 위를 빛 알갱이가 마을에서부터 흘러가요
  if (PATH) { const n = PATH.dots.length; for (let k = 0; k < n; k++) { const d = PATH.dots[k]; if (d.hide || !d.lit) continue; if (((k - t * 7) % 14 + 14) % 14 < 1) dot(B, d.x, d.y, 2, true); } }
}
function nodes(t) {
  const B = FB, Z = Zs();
  for (const id of [...PATH.ids, ...Z.filter(z => z.sea).map(z => z.id)]) {
    const n = NODE[id]; if (!n) continue; const r = regOfId(id), s = r === TOWN ? 'on' : ST.st[r]; if (s === 'far') continue;
    const z = zIdx(id), acc = accessible(id), cur = id === 'town' ? ST.cur === -1 : ST.cur === z, sel = UI && UI.sel === id, hov = UI && UI.hov === id;
    const [x, y] = n;
    for (let xx = x - 3; xx <= x + 3; xx++) if (y + 1 < MH) B[(y + 1) * MW + xx] = mix(B[(y + 1) * MW + xx], INK, .5);
    if (acc && s === 'on') halo(B, x + .5, y - 3.5, 6.5 + Math.sin(t * 3 + x) * .8, P(120, 220, 255), .5);
    const rune = acc ? (Math.sin(t * 3 + x) > -.3 ? P(170, 244, 255) : P(110, 210, 240)) : P(70, 70, 82);
    const pal = s === 'next' ? { k: P(40, 28, 18), L: P(196, 170, 128), D: P(140, 112, 78), c: P(120, 94, 64) }
      : acc ? { k: OUT, L: P(214, 218, 226), D: P(128, 132, 150), c: rune } : { k: OUT, L: P(130, 130, 138), D: P(86, 86, 96), c: P(62, 62, 72) };
    if (id === 'town') { pal.L = P(255, 226, 150); pal.D = P(200, 150, 70); pal.c = P(255, 250, 220); }
    blit(B, SPR.way, x - 3, y - 7, pal);
    const Zd = Z[z];
    if (Zd && Zd.boss) { const gone = ST.bossGone.some(k => k.startsWith(`${z}:${ST.seeds[z]}:`)); blit(B, SPR.skull, x + 2, y - 11, { w: gone ? P(130, 124, 116) : P(236, 226, 206), k: gone ? P(60, 50, 50) : P(170, 30, 30) }); }
    if (cur) { const bob = Math.round(Math.sin(t * 5) * 1.2); blit(B, SPR.arrow, x - 3, y - 16 + bob, { k: OUT, Y: P(255, 214, 90) });
      const rr = 6 + (t * 6 % 3); for (let a = 0; a < 6.28; a += .2) { const xx = Math.round(x + Math.cos(a) * rr), yy = Math.round(y - 1 + Math.sin(a) * rr * .45); if (xx >= 0 && yy >= 0 && xx < MW && yy < MH && (a * 5 | 0) % 2) B[yy * MW + xx] = P(255, 214, 90); } }
    if (sel || hov) { const c = sel ? P(255, 226, 120) : P(236, 220, 180), x0 = x - 6, x1 = x + 6, y0 = y - 12, y1 = y + 3;
      for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) for (let k = 0; k < 3; k++) { const a = (cy) * MW + cx + dx * k, b = (cy + dy * k) * MW + cx; if (a >= 0 && a < MW * MH) B[a] = c; if (b >= 0 && b < MW * MH) B[b] = c; } }
  }
}

/* ---------- 창 ---------- */
let UI = null;
const isTouch = () => document.documentElement.classList.contains('touch');
const wmOpen = () => typeof townOpen === 'undefined' ? true : !!(townOpen && townOpen.type === 'way');
const WM_CSS = `
#townbox.wm { gap: 8px; }
#town .tbody.wmb { display: flex; justify-content: center; align-items: center; }
#town .wmwrap { position: relative; line-height: 0; border: 2px solid #8a6230; box-shadow: 0 0 0 2px #120b06, 0 6px 0 4px rgba(0,0,0,.35); }
#town .wmcv { display: block; image-rendering: pixelated; image-rendering: crisp-edges; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
#town .wmcard { position: absolute; z-index: 2; display: none; box-sizing: border-box; width: 214px; padding: 8px 10px 9px; line-height: 1.5; text-align: left;
  background: linear-gradient(#2a1a0e, #1c1109); border: 1px solid #c89a4a; box-shadow: 0 0 0 2px #120b06, 0 4px 0 2px rgba(0,0,0,.45); pointer-events: none; }
#town .wmcard b { display: block; margin-bottom: 2px; color: #f6dca0; font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: normal; }
#town .wmcard small { display: block; color: #c8b490; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; }
#town .wmcard small.bs { color: #ff9e86; } #town .wmcard small.bs.gone { color: #9a8a76; }
#town .wmcard em { display: block; margin-top: 5px; font-style: normal; color: #8ce6ff; font-size: 12px; font-family: Galmuri11, sans-serif; }
#town .wmcard em.no { color: #a89474; } #town .wmcard em.here { color: #ffd65a; }
#town .wmcard button { display: none; margin-top: 7px; width: 100%; min-height: 36px; font-size: 12px; font-family: Galmuri11, sans-serif; }
html.touch #town .wmcard { pointer-events: auto; width: 230px; }
html.touch #town .wmcard button { display: block; }
html.touch #town .wmcard em.pc { display: none; }
html.touch #town .tbody.wmb > .wmwrap { overflow: visible; padding: 0; min-height: 0; }
`;
function render(box) {
  if (!document.getElementById('wmcss')) { const st = document.createElement('style'); st.id = 'wmcss'; st.textContent = WM_CSS; document.head.appendChild(st); }
  stop();
  box.innerHTML = '';
  const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const head = el('div', 'thead');
  head.innerHTML = `<b style="color:rgb(140,230,255)">이정표 돌</b> <span>${isTouch() ? '깨운 돌을 눌러 고르고 「가기」' : '깨운 돌을 누르면 그 구역 입구로 가요 · 방향키로 고르고 Enter'}</span><button type="button" id="tclose" class="xbtn" title="닫기 (Esc)" aria-label="닫기"></button>`;
  const body = el('div', 'tbody wmb'), wrap = el('div', 'wmwrap'), cv = el('canvas', 'wmcv'), card = el('div', 'wmcard');
  cv.width = MW; cv.height = MH; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '이정표 돌 지도');
  wrap.append(cv, card); body.append(wrap); box.append(head, body);
  UI = { box, wrap, body, cv, ctx: cv.getContext('2d'), card, s: 2, sel: null, hov: null, pin: false, raf: 0, last: 0, ptr: 'mouse' };
  const cl = document.getElementById('tclose'); if (cl) cl.addEventListener('click', () => typeof closeTown === 'function' && closeTown());
  paint();
  UI.sel = ST.cur === -1 ? 'town' : ST.cur != null && Zs()[ST.cur] ? Zs()[ST.cur].id : 'town';
  fit(); frame(performance.now());
  const loc = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * MW, (e.clientY - r.top) / r.height * MH]; };
  cv.addEventListener('pointerdown', e => { UI.ptr = e.pointerType || 'mouse'; });
  cv.addEventListener('pointermove', e => {
    if ((e.pointerType || 'mouse') !== 'mouse') return;
    const id = nodeAt(...loc(e));
    if (id !== UI.hov) { UI.hov = id; UI.viaKey = false; if (id) showCard(id); else if (UI.pin && UI.sel) showCard(UI.sel); else hideCard(); }
    cv.style.cursor = id && canGo(id) ? 'pointer' : '';
  });
  cv.addEventListener('pointerleave', () => { UI.hov = null; if (UI.pin && UI.sel) showCard(UI.sel); else hideCard(); });
  cv.addEventListener('click', e => {
    const id = nodeAt(...loc(e)), touch = UI.ptr !== 'mouse';
    if (!touch) { if (id && canGo(id)) return go(id); if (id) { UI.sel = id; UI.pin = true; showCard(id); } return; }
    if (!id) { UI.pin = false; hideCard(); return; }
    if (UI.sel === id && UI.pin && canGo(id)) return go(id);
    UI.sel = id; UI.pin = true; showCard(id); snd('pick');
  });
  UI.loop = now => { if (!UI || !UI.cv.isConnected || !wmOpen()) { stop(); return; } UI.raf = requestAnimationFrame(UI.loop); if (now - UI.last < 66) return; UI.last = now; frame(now); };
  UI.raf = requestAnimationFrame(UI.loop);
  UI.onResize = () => UI && fit(); addEventListener('resize', UI.onResize);
  if (!fontsOk() && document.fonts) Promise.all([document.fonts.load(FONT_S), document.fonts.load(FONT_M)]).then(() => { TXT.clear(); if (UI && UI.box === box && UI.cv.isConnected) { paint(); frame(performance.now()); } });
}
function stop() { if (!UI) return; cancelAnimationFrame(UI.raf); if (UI.onResize) removeEventListener('resize', UI.onResize); UI = null; }
function frame(now) { if (!UI || !FB) return; const t = now / 1000; FB.set(PB); anim(t); nodes(t); UI.ctx.putImageData(IMG, 0, 0); }
function fit() {
  if (!UI) return;
  let aw, ah;
  if (isTouch()) { aw = UI.body.clientWidth - 8; ah = UI.body.clientHeight - 8; }
  else { const hh = (UI.box.querySelector('.thead') || {}).offsetHeight || 40; aw = innerWidth * .96 - 52; ah = innerHeight * .94 - hh - 56; }
  let s = Math.min(aw / MW, ah / MH); s = s >= 2 ? Math.floor(s) : Math.max(.5, s);
  UI.s = s; UI.cv.style.width = Math.round(MW * s) + 'px'; UI.cv.style.height = Math.round(MH * s) + 'px';
  if (UI.card.style.display === 'block' && UI.cardId) placeCard(UI.cardId);
}
const snd = n => { try { if (typeof sound === 'function') sound(n); } catch (e) { /* 소리 없어도 됨 */ } };
function visibleIds() {
  const out = []; for (const id of [...PATH.ids, ...Zs().filter(z => z.sea).map(z => z.id)]) { if (!NODE[id]) continue; const r = regOfId(id); if (r === TOWN || ST.st[r] !== 'far') out.push(id); } return out;
}
function nodeAt(lx, ly) { let best = null, bd = 90; for (const id of visibleIds()) { const [x, y] = NODE[id], d = (x - lx) ** 2 + (y - 4 - ly) ** 2 * .7; if (d < bd) { bd = d; best = id; } } return best; }
const isHere = id => id === 'town' ? ST.cur === -1 : ST.cur === zIdx(id);
const canGo = id => accessible(id) && !isHere(id) && ST.st[regOfId(id)] !== 'far';
function go(id) {
  const z = id === 'town' ? -1 : zIdx(id);
  if (typeof wayGo === 'function') wayGo(z); else console.log('wayGo', z);
}
function cardHtml(id) {
  const touch = isTouch(), here = isHere(id);
  const goLine = here ? '<em class="here">지금 여기</em>' : `<em class="pc">${UI && UI.viaKey ? 'Enter로 이동' : '누르면 이동'}</em><button type="button" class="wmgo">가기</button>`;
  if (id === 'town') {
    const open = typeof riftGateOpen === 'function' ? riftGateOpen() : false, n = ST.ways.size, need = typeof RIFT_WAYS !== 'undefined' ? RIFT_WAYS : 3;
    return `<b>${window.TOWN_NAME || '등불 나루'} (마을)</b><small>상점 · 대장간 · 창고 · 의뢰 게시판</small><small>균열 입구 ${open ? '열림 · 광장 동쪽 보랏빛 틈' : `닫힘 · 이정표 돌 ${Math.min(n, need)}/${need}`}</small>${goLine}`;
  }
  const z = zIdx(id), Z = Zs()[z], r = Z.region || 0, s = ST.st[r], RG = (window.REGIONS || [])[r] || {};
  const lv = typeof areaLevel === 'function' ? areaLevel(z) : Z.base, cap = typeof LV_CAP !== 'undefined' ? LV_CAP : 60;
  let h = `<b>구역 ${z + 1} · ${Z.name}</b><small>${RG.name || ''} · 몬스터 Lv ${lv}~${Math.min(cap, lv + 1)}</small>`;
  if (s === 'next') return h + '<em class="no">아직 가 보지 못한 곳</em>';
  if (typeof resText === 'function' && typeof REGION_RES !== 'undefined') h += `<small>${resText(REGION_RES[r] || {})}</small>`;
  if (Z.boss) { const B = (typeof BOSSES !== 'undefined' && BOSSES[Z.boss]) || {}, gone = ST.bossGone.some(k => k.startsWith(`${z}:${ST.seeds[z]}:`));
    h += `<small class="bs${gone ? ' gone' : ''}">☠ ${B.name || '보스'}${gone ? ' · 이번 길에서 쓰러뜨림' : ''}</small>`; }
  if (accessible(id)) return h + goLine;
  if (Z.sea) { const lk = typeof shipLock === 'function' ? shipLock() : null; return h + `<em class="no">${lk ? lk : '마을 나루터의 해적 사냥선을 타고 가요'}</em>`; }
  return h + '<em class="no">이정표 돌을 아직 못 만졌어요</em>';
}
function showCard(id) {
  const c = UI.card, html = cardHtml(id); if (!html) return hideCard();
  c.innerHTML = html; c.style.display = 'block'; UI.cardId = id;
  const b = c.querySelector('.wmgo'); if (b) { if (!canGo(id)) b.disabled = true; b.addEventListener('click', e => { e.stopPropagation(); if (canGo(id)) go(id); }); }
  placeCard(id);
}
function hideCard() { if (!UI) return; UI.card.style.display = 'none'; UI.cardId = null; }
function placeCard(id) {
  const c = UI.card, [nx, ny] = NODE[id], s = UI.s, W = MW * s, H = MH * s, cw = c.offsetWidth, ch = c.offsetHeight;
  let x = nx * s + 12 * s, y = ny * s - ch / 2 - 4 * s;
  if (x + cw > W - 4) x = nx * s - 12 * s - cw;
  x = clamp(x, 4, Math.max(4, W - cw - 4)); y = clamp(y, 4, Math.max(4, H - ch - 4));
  c.style.left = Math.round(x) + 'px'; c.style.top = Math.round(y) + 'px';
}
// 방향 키(방향키·WASD·패드 십자)로 깨운 돌 사이를 옮겨 다니고 Enter·스페이스로 가요
const DIRS = { arrowleft: [-1, 0], a: [-1, 0], t: [-1, 0], arrowright: [1, 0], d: [1, 0], z: [1, 0], arrowup: [0, -1], w: [0, -1], 1: [0, -1], arrowdown: [0, 1], s: [0, 1], q: [0, 1] };
function key(k) {
  if (!UI || !ST) return false;
  if (k === 'enter' || k === ' ') { if (UI.sel && canGo(UI.sel)) go(UI.sel); else snd('fail'); return true; }
  const d = DIRS[k]; if (!d) return false;
  const from = NODE[UI.sel] || NODE.town; let best = null, bw = 1e9;
  for (const id of visibleIds()) { if (id === UI.sel || !accessible(id)) continue; const [x, y] = NODE[id], dx = x - from[0], dy = y - from[1], L = Math.hypot(dx, dy) || 1, cos = (dx * d[0] + dy * d[1]) / L;
    if (cos < .35) continue; const w = L * (1 + 2.2 * (1 - cos)); if (w < bw) { bw = w; best = id; } }
  if (best) { UI.sel = best; UI.pin = true; UI.viaKey = true; showCard(best); snd('pick'); }
  return true;
}
window.WorldMap = { render, key, stop, MW, MH, NODE, _test: { bakeBase, paint, frame, get PB() { return PB; }, get FB() { return FB; } } };
})();
