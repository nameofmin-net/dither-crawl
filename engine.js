'use strict';
// Shared pixel renderer for every game: orthographic camera, depth buffer, ramps, shadows, edges and wind.
// A game sets window.PP_SCENE before loading this file, then draws through these globals.
const SCENE = window.PP_SCENE || {};
const W = SCENE.width || 360, H = SCENE.height || 280, S = SCENE.scale || 10; // Dither Crawl: size and scale made configurable
// Dither Crawl 12/12 픽셀 2배 시험: PXD = 장면 픽셀 밀도(머리 스크립트 window.PX, 한 칸 13 × PXD픽셀). 2면 공·관(3D)은 저절로 촘촘해지고,
// 화면 픽셀로 찍는 점(drawDots)은 PXD×PXD 덩이로 찍어 예전과 같은 굵기. 도감(PX 없음, 제 scale 24)은 1
const PXD = window.PX > 1 ? window.PX | 0 : 1;
// Dither Crawl: W x H is the whole baked world; the canvas shows a VW x VH window of it (the camera)
// 12/5: 화면 크기는 게임 중에도 바뀜(setViewSize: 창 크기·메뉴 「게임 해상도」) — 세상(W x H)은 그대로, 보이는 창만
let VW = SCENE.viewWidth || W, VH = SCENE.viewHeight || H;
const SIN = 0.5, COS = Math.sqrt(3) / 2, R2 = Math.SQRT2;
const OX = SCENE.ox == null ? W / 2 : SCENE.ox, OY = SCENE.oy == null ? H / 2 + (SCENE.originY || 0) : SCENE.oy;
let SHADOW_X = SCENE.shadowX == null ? 1.3 : SCENE.shadowX, SHADOW_Y = SCENE.shadowY == null ? -.12 : SCENE.shadowY;
// Dither Crawl: 구역마다 해의 높이를 바꿀 수 있게(해질녘 = 긴 그림자). SHADOW_K = 기본보다 몇 배 긴지(그만큼 촘촘히 찍음)
const SHADOW_X0 = SHADOW_X, SHADOW_Y0 = SHADOW_Y;
let SHADOW_K = 1, SHADE1 = [.54, .52, .72], SHADE2 = [.36, .34, .56];
function setSun(sx, sy, shade1, shade2) {
  SHADOW_X = sx == null ? SHADOW_X0 : sx; SHADOW_Y = sy == null ? SHADOW_Y0 : sy;
  SHADOW_K = Math.max(1, Math.hypot(SHADOW_X, SHADOW_Y) / Math.hypot(SHADOW_X0, SHADOW_Y0));
  SHADE1 = shade1 || [.54, .52, .72]; SHADE2 = shade2 || [.36, .34, .56];
  LEAF_SHADOWS_BAKED = false;
}
function setShade(shade1, shade2) { SHADE1 = shade1; SHADE2 = shade2; }
// leaf shadows are normally cast every frame so they sway; a zone can bake them once instead (cheaper, and with a low
// sun the sway barely shows): call while baking, before the shadows are applied
let LEAF_SHADOWS_BAKED = false;
function bakeLeafShadows() {
  castShadow.inner = true;   // a leaf floats: no sweep down to the ground
  for (const l of leaves) if (l.k % 2 === 0) castShadow(l.x, l.y, l.z, l.r);
  castShadow.inner = false; LEAF_SHADOWS_BAKED = true;
}
const canvas = document.getElementById('c');
canvas.width = VW; canvas.height = VH;
const ctx = canvas.getContext('2d');
let image = ctx.createImageData(VW, VH);
const SCROLLS = VW !== W || VH !== H;
const pix = SCROLLS ? new Uint32Array(W * H) : new Uint32Array(image.data.buffer);
let screenPix = new Uint32Array(image.data.buffer);
// camera: top-left corner of the visible window, and the clip rectangle that all drawing stays inside
let viewX = 0, viewY = 0, clipX0 = 0, clipY0 = 0, clipX1 = W - 1, clipY1 = H - 1;
function setClip(x0, y0, x1, y1) { clipX0 = Math.max(0, x0 | 0); clipY0 = Math.max(0, y0 | 0); clipX1 = Math.min(W - 1, x1 | 0); clipY1 = Math.min(H - 1, y1 | 0); }
function setView(x, y) {
  viewX = clamp(Math.round(x), 0, W - VW); viewY = clamp(Math.round(y), 0, H - VH);
  setClip(viewX - 3, viewY - 3, viewX + VW + 2, viewY + VH + 2);
}
// Dither Crawl 12/5: 보이는 창 크기 바꾸기(캔버스·화면 버퍼만 새로, 세상 버퍼는 그대로). 세상보다 크게는 못 함. 바뀌었으면 true
function setViewSize(w, h) {
  if (!SCROLLS) return false;
  w = Math.max(64, Math.min(W, Math.round(w))); h = Math.max(64, Math.min(H, Math.round(h)));
  if (w === VW && h === VH) return false;
  VW = w; VH = h; canvas.width = VW; canvas.height = VH;
  image = ctx.createImageData(VW, VH); screenPix = new Uint32Array(image.data.buffer);
  setView(viewX, viewY);
  return true;
}
// copy a rectangle of src into dst (both world sized), only inside the clip
function copyClip(dst, src) {
  if (!SCROLLS) { dst.set(src); return; }
  for (let y = clipY0; y <= clipY1; y++) { const a = y * W + clipX0; dst.set(src.subarray(a, y * W + clipX1 + 1), a); }
}
// send the visible window to the canvas
let PRESENT_N = 0;   // Dither Crawl 12/4: 화면을 낸 횟수 (한 프레임 안에서만 쓰는 표시를 프레임마다 새로 — 패턴 경고 바탕)
function present() {
  PRESENT_N++;
  if (SCROLLS) for (let y = 0; y < VH; y++) { const a = (viewY + y) * W + viewX; screenPix.set(pix.subarray(a, a + VW), y * VW); }
  ctx.putImageData(image, 0, 0);
}
const zb = new Float32Array(W * H);
const bakedPix = new Uint32Array(W * H);
const bakedZ = new Float32Array(W * H);
const ground = new Uint8Array(W * H);
const shadowMask = new Uint8Array(W * H);
const groundZ = new Float32Array(W * H);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const BAYER_LO = .5 / 16, BAYER_HI = 15.5 / 16;
const COOL = [46, 38, 84], WARM = [255, 232, 180];
const SHOE = [226, 222, 212], BARK = [92, 74, 60];
const GRASS = [[34, 62, 50], [52, 88, 52], [82, 118, 54], [124, 146, 62], [168, 172, 76]];
const GRADIENT_Y = COS / (S * SIN), EDGE = .28;

const rgb = (r, g, b) => (255 << 24 | Math.min(255, b | 0) << 16 | Math.min(255, g | 0) << 8 | Math.min(255, r | 0)) >>> 0;
// hue-shifted ramp: shadows drift to violet, lights drift to warm yellow
let ramps = new WeakMap();
// Dither Crawl: a zone's light can recolour every ramp built from here on (해질녘: things drawn each frame get the grade
// the baked world got once). Setting it forgets the ramps made so far.
let RAMP_GRADE = null;
// 12/6 프레임: 그릴 때마다 새로 만드는 색 배열([60, 40, 36] 같은)도 값이 같으면 띠를 다시 셈하지 않게, 정수 색은 값으로도 기억(rampsV).
// 같은 배열은 예전처럼 먼저 그 배열로 찾음 → 결과는 예전과 같음
let rampsV = new Map();
function setRampGrade(fn) { RAMP_GRADE = fn || null; ramps = new WeakMap(); rampsV = new Map(); }
function rampOf(c) {
  let ramp = ramps.get(c);
  if (ramp) return ramp;
  const c0 = c[0], c1 = c[1], c2 = c[2];
  const key = (c0 | 0) === c0 && (c1 | 0) === c1 && (c2 | 0) === c2 && c0 >= 0 && c1 >= 0 && c2 >= 0 && c0 < 1024 && c1 < 1024 && c2 < 1024 ? c0 << 20 | c1 << 10 | c2 : -1;
  if (key >= 0) { ramp = rampsV.get(key); if (ramp) { ramps.set(c, ramp); return ramp; } }
  const mix = (m, tint, k) => rgb(lerp(c[0] * m, tint[0], k), lerp(c[1] * m, tint[1], k), lerp(c[2] * m, tint[2], k));
  ramp = [mix(.4, COOL, .34), mix(.62, COOL, .18), mix(.84, COOL, .05), mix(1, WARM, 0), mix(1.1, WARM, .22)];
  if (RAMP_GRADE) ramp = ramp.map(RAMP_GRADE);
  ramps.set(c, ramp); if (key >= 0) rampsV.set(key, ramp);
  return ramp;
}
const bayerAt = (ix, iy) => BAYER[(iy & 3) * 4 + (ix & 3)];
function tint(i, r, g, b) {
  const c = pix[i];
  pix[i] = rgb((c & 255) * r, (c >> 8 & 255) * g, (c >> 16 & 255) * b);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// Dither Crawl 12/2: 보스 몸에 쓰는 싼 결 — 나무결(bark)·돌(rock)·이끼(moss)는 픽셀마다 sin 해시 대신 이 표를 봐요 (64x64, 화면 픽셀에 붙음)
const GRAIN_T = (() => { const a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = hash(i & 63, i >> 6); return a; })();
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), fx), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}
function project(x, y, z) {
  const u = (x - y) / R2, v = (x + y) / R2;
  return { sx: OX + u * S, sy: OY + (v * SIN - z * COS) * S, d: v * COS + z * SIN };
}
function unproject(sx, sy) {
  const u = (sx - OX) / S, v = (sy - OY) / (S * SIN);
  return { x: (u + v) / R2, y: (v - u) / R2 };
}

// Dither Crawl 별밤 몸(12/2): the 'void' material's sky — a tiling 128x128 of nebula (0..3) and stars (4 dim, 5, 6 bright and
// twinkling), made once; VOID_T/VOID_OX/VOID_OY are set by the game each frame (twinkle time, slow drift)
let VOID_T = 0, VOID_OX = 0, VOID_OY = 0;
const VOID_COL = [[7, 5, 18], [18, 11, 40], [36, 20, 74], [62, 32, 112], [96, 84, 170], [176, 162, 250], [255, 248, 236]].map(c => rgb(...c));
const VOID_TEX = (() => {
  const N = 128, T = new Uint8Array(N * N);
  let h = 7; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
  const oct = c => { const g = Array.from({ length: c * c }, rnd), at = (x, y) => g[((y % c + c) % c) * c + ((x % c + c) % c)];
    return (x, y) => { const fx = x / N * c, fy = y / N * c, ix = Math.floor(fx), iy = Math.floor(fy), u = ease(fx - ix), v = ease(fy - iy);
      return lerp(lerp(at(ix, iy), at(ix + 1, iy), u), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), u), v); }; };
  const n1 = oct(4), n2 = oct(8), n3 = oct(16);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = n1(x, y) * .55 + n2(x, y) * .3 + n3(x, y) * .15, k = clamp((n - .38) * 4.2 + (BAYER[(y & 3) * 4 + (x & 3)] - .5) * .9, 0, 3);
    T[y * N + x] = Math.floor(k);
  }
  for (let k = 0; k < 150; k++) { const x = rnd() * N | 0, y = rnd() * N | 0, r = rnd(); T[y * N + x] = r < .55 ? 4 : r < .85 ? 5 : 6; }
  return T;
})();
let GHOST = null;   // Dither Crawl 12/2 망령: [y0, 1/(y1-y0)] — below screen row y0 a ball fades out in Bayer dither, gone by y1
let TUBE = null;   // set by capsule(): the tube's axis in screen space
let capture = null; // when set, sphere() records pixels instead of drawing them
let CAPZ = null;   // {x0, y0, w, h, d: Float32Array, c: Uint32Array}: capture 중 이 칸 안 픽셀마다 가장 앞 것만 받아 둠 (둔기 거신: 겹친 공을 다 쌓지 않게)
let RECOLOR = null;   // when set, every colour a creature is drawn with is swapped onto its region's palette
let MOBSCALE = null;   // when set, a creature is drawn bigger about its own feet
let BODY = null;     // when set, a creature's squash, stretch and lean bend every ball it is drawn with
// Dither Crawl 12/4 열린 맵: while the hero is drawn, every pixel of the hero — seen or hidden — keeps its front-most depth here
// ({ x0, y0, w, h, z }), so a silhouette can be shown where a tree or pillar stands in front (game.js drawXray)
let XRAY = null;
// 12/6 프레임: sphere의 재질(mode) 이름 → 숫자 (모르는 이름·없음은 0 = 기본 디더 칠하기)
const M_ROUGH = 1, M_ROCK = 2, M_VOID = 3, M_GLOSS = 4, M_GLOW = 5, M_SOLID = 6, M_PLATE = 7, M_MAIL = 8, M_BLADE = 9, M_BARK = 10, M_MOSS = 11, M_WOOD = 12, M_LACQ = 13, M_SHELL = 14, M_ICE = 15, M_LEATHER = 16, M_CLOTH = 17, M_FUR = 18;
const MODE_CODE = Object.assign(Object.create(null), { rough: M_ROUGH, rock: M_ROCK, void: M_VOID, gloss: M_GLOSS, glow: M_GLOW, solid: M_SOLID, plate: M_PLATE, mail: M_MAIL, blade: M_BLADE, bark: M_BARK, moss: M_MOSS, wood: M_WOOD, lacq: M_LACQ, shell: M_SHELL, ice: M_ICE, leather: M_LEATHER, cloth: M_CLOTH, fur: M_FUR });
function sphere(x, y, z, r, c, mode) {
  if (RECOLOR) c = RECOLOR(c);
  if (BODY) { const q = BODY(x, y, z, r); x = q[0]; y = q[1]; z = q[2]; r = q[3]; }
  if (MOBSCALE) { const M = MOBSCALE; x = M.x + (x - M.x) * M.k; y = M.y + (y - M.y) * M.k; z = M.z0 ? M.z0 + (z - M.z0) * M.k : z * M.k; r *= M.k; }   // z0: 떠 있는 높이는 키우지 않음 (둔기 거신)
  const ramp = rampOf(c), mc = MODE_CODE[mode] || 0;   // 12/6 프레임: 재질 이름을 픽셀마다 비교하지 않고 숫자로 한 번
  const XR = XRAY, GH = GHOST, TB = TUBE, CAP = capture, CZ = CAPZ, Z = zb, P = pix;   // 12/6 프레임: 픽셀마다 바깥 변수를 다시 읽지 않게(이 함수 안에선 안 바뀜)
  // Dither Crawl: project() inlined (no object per ball; same arithmetic, same pixels)
  const pu = (x - y) / R2, pv = (x + y) / R2, psx = OX + pu * S, psy = OY + (pv * SIN - z * COS) * S, pd = pv * COS + z * SIN, rp = Math.max(r * S, .75);
  const y0 = Math.max(clipY0, Math.floor(psy - rp)), y1 = Math.min(clipY1, Math.ceil(psy + rp));
  const x0 = Math.max(clipX0, Math.floor(psx - rp)), x1 = Math.min(clipX1, Math.ceil(psx + rp));
  for (let iy = y0; iy <= y1; iy++) {
   // Dither Crawl: per row, only the span that can be inside the ball (with a pixel spare each end); same pixels
   const dy = (iy + .5 - psy) / rp, dy2 = dy * dy;
   if (dy2 > 1) continue;
   const sq = Math.sqrt(1 - dy2) * rp, xa = Math.max(x0, Math.floor(psx - .5 - sq) - 1), xb = Math.min(x1, Math.ceil(psx - .5 + sq) + 1);
   for (let ix = xa; ix <= xb; ix++) {
    const dx = (ix + .5 - psx) / rp, nn = dx * dx + dy2;
    if (nn > 1) continue;
    const nz = Math.sqrt(1 - nn), d = pd + r * nz, i = iy * W + ix;
    if (XR) { const X = XR, qx = ix - X.x0, qy = iy - X.y0; if (qx >= 0 && qy >= 0 && qx < X.w && qy < X.h && d > X.z[qy * X.w + qx]) X.z[qy * X.w + qx] = d; }
    if (d <= Z[i]) continue;
    let cj = 0; if (CZ) { const qx = ix - CZ.x0, qy = iy - CZ.y0; if (qx < 0 || qy < 0 || qx >= CZ.w || qy >= CZ.h) continue; cj = qy * CZ.w + qx; if (d <= CZ.d[cj]) continue; }
    if (GH && BAYER[(iy & 3) * 4 + (ix & 3)] < (iy - GH[0]) * GH[1]) continue;
    let l, vz = nz;   // vz: how much the surface faces the camera (the tube's own direction taken out) — the void's rim
    if (TB) {   // 매끈한 관: light from the normal with the tube's own direction taken out, so the beads don't show
      const t = dx * TB[0] + dy * TB[1] + nz * TB[2]; let mx = dx - t * TB[0], my = dy - t * TB[1], mz = nz - t * TB[2];
      const m = Math.sqrt(mx * mx + my * my + mz * mz) || 1; mx /= m; my /= m; mz /= m;   // 12/6 프레임: Math.hypot은 픽셀마다 쓰기엔 몇 배 느려요(값은 마지막 자리까지 거의 같음)
      l = clamp(-.55 * mx - .6 * my + .58 * mz, 0, 1); vz = mz;
    } else l = clamp(-.55 * dx - .6 * dy + .58 * nz, 0, 1);
    if (mc === M_ROUGH) l += (hash(ix, iy) - .5) * .55;
    else if (mc === M_ROCK) l += (GRAIN_T[(iy & 63) * 64 + (ix & 63)] - .5) * .55;
    if (dy > .35) l = Math.max(l, .12 + dy * .24); // warm light bouncing off the ground
    if (CAP) {
      const cc = ramp[clamp(Math.floor(l * 4.4 + .2 + (bayerAt(ix, iy) - .5) * .7), 0, 4)];
      if (CZ) { CZ.d[cj] = d; CZ.c[cj] = cc; } else CAP.push(ix, iy, d, cc);
      continue;
    }
    Z[i] = d;
    if (mc === M_VOID) {   // Dither Crawl 별밤 몸(12/2): no shading inside, the night sky shows through (stars fixed to the world,
      // drifting slowly); only a rim of the given colour, bright on the lit side, says where the body's edge is
      if (vz < .4) { P[i] = ramp[l > .5 ? 4 : l > .22 ? 3 : 2]; continue; }
      if (vz < .58 && BAYER[(iy & 3) * 4 + (ix & 3)] < (.58 - vz) * 4) { P[i] = ramp[1]; continue; }
      const v = VOID_TEX[((iy + VOID_OY) & 127) * 128 + ((ix + VOID_OX) & 127)];
      P[i] = v === 6 && ((VOID_T * 2.5 + ix * .37 + iy * .61) & 3) === 0 ? VOID_COL[5] : VOID_COL[v]; continue;
    }
    if (mc === M_GLOSS && l > .9) { P[i] = rgb(255, 250, 232); continue; }
    if (mc === M_GLOW) { P[i] = rp > 1.6 && nn < .22 ? rgb(255, 252, 240) : ramp[nn > .8 ? 3 : 4]; continue; }   // 스스로 빛남: 그늘 없이 밝게 (무기 장식)
    // figures get flat bands with no dither, so they read as sharp shapes against the textured ground
    if (mc === M_SOLID) { P[i] = ramp[clamp(Math.floor(l * 4.4 + .2), 1, 4)]; continue; }
    // 재질별 픽셀 셰이딩 (픽셀 갑옷 기법): 판금은 강한 대비와 띠 모양 반사, 사슬은 고리 무늬와 반짝임,
    // 가죽은 낮은 대비에 작은 광, 천은 세로 주름, 털은 들쭉날쭉한 가장자리
    if (mc === M_PLATE) {
      let k = Math.floor(l * 5 - .3);
      if (Math.abs(dx + dy * .4 + .28) < .13 && l > .45) k = 4;   // a bright band down the curve of the plate
      if (nn > .78) k = Math.min(k, 1);                             // dark rim: the plate's edge
      P[i] = k >= 4 && l > .8 ? rgb(255, 250, 236) : ramp[clamp(k, 0, 4)]; continue;
    }
    if (mc === M_MAIL) {
      let k = Math.floor(l * 4.4 + .2);
      if ((ix + (iy & 1)) % 2 === 0) k -= 1;                         // rows of rings
      if (l > .78 && ((ix * 3 + iy) & 7) === 0) { P[i] = rgb(240, 244, 255); continue; }   // glints
      P[i] = ramp[clamp(k, 0, 4)]; continue;
    }
    if (mc === M_BLADE) {   // 칼날: 밝은 날 끝 한 줄, 가운데 어두운 홈, 테두리 없이
      let k = Math.floor(l * 5 - .2);
      if (Math.abs(dx - dy) < .18) k -= 1;
      if (l > .72 && ((ix + iy) & 1)) { P[i] = rgb(250, 252, 255); continue; }
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_BARK) {    // 나무껍질(보스): 나무와 같은 낮은 대비와 결, 결은 표에서
      let k = Math.floor(l * 3.4 + .8);
      if (GRAIN_T[(iy & 63) * 64 + ((ix >> 1) & 63)] < .18) k -= 1;
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_MOSS) {    // 이끼(보스): 털처럼 들쭉날쭉한 가장자리와 얼룩, 표에서
      const g = GRAIN_T[(iy & 63) * 64 + (ix & 63)];
      if (nn > .7 && GRAIN_T[(ix & 63) * 64 + ((iy + 17) & 63)] < .35) continue;
      P[i] = ramp[clamp(Math.floor(l * 4.2 + .3 + (g - .5) * 1.1), 1, 4)]; continue;
    }
    if (mc === M_WOOD) {    // 나무: 낮은 대비, 결 따라 어두운 줄
      let k = Math.floor(l * 3.4 + .8);
      if (hash(ix >> 1, iy) < .18) k -= 1;
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_LACQ) {    // 옻칠한 갑각(보스): 단단한 띠, 아주 작은 흰 광, 위쪽 테두리는 밝게·나머지 테두리는 어둡게
      if (l > .955) { P[i] = rgb(255, 240, 226); continue; }
      let k = Math.floor(l * 4.6 + .1);
      if (TB ? vz < .42 : nn > .84) k = !TB && dy < -.3 && l > .5 ? 4 : Math.min(k, 1);
      P[i] = ramp[clamp(k, 0, 4)]; continue;
    }
    if (mc === M_SHELL) {   // 갑각: 단단한 띠, 마디 선, 위쪽에 짧은 광
      let k = Math.floor(l * 5 - .2);
      if (Math.abs(dy * 3 % 1) < .12 && nn < .8) k -= 1;              // segment lines
      if (l > .82 && dx < 0) { P[i] = rgb(255, 246, 228); continue; }
      if (nn > .82) k = Math.min(k, 1);
      P[i] = ramp[clamp(k, 0, 4)]; continue;
    }
    if (mc === M_ICE) {     // 얼음: 각진 면(3픽셀 칸마다 밝기가 계단처럼), 가장자리 밝은 테, 반짝임
      const cell = hash(Math.floor(ix / 3), Math.floor(iy / 3));
      let k = Math.floor(l * 3.6 + cell * 1.2);
      if (nn > .7 && dy < 0) k = 4;
      if (l > .7 && cell > .9) { P[i] = rgb(250, 254, 255); continue; }
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_LEATHER) {
      let k = Math.floor(l * 3.6 + .7);
      if (hash(ix, iy) < .07) k -= 1;                                 // grain
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_CLOTH) {
      const k = Math.floor(l * 4.4 + .2 + Math.sin(ix * .9 + dy * 2) * .45);   // soft folds
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    if (mc === M_FUR) {
      const k = Math.floor(l * 4.2 + .3 + (hash(ix, iy) - .5) * 1.1);
      if (nn > .7 && hash(iy, ix) < .35) continue;                     // ragged edge
      P[i] = ramp[clamp(k, 1, 4)]; continue;
    }
    P[i] = ramp[clamp(Math.floor(l * 4.4 + .2 + (bayerAt(ix, iy) - .5) * .7), 0, 4)];
   }
  }
}
function capsule(a, b, r0, r1, colorOf, mode) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.ceil(len / (Math.min(r0, r1) * .45)));
  let ax = null;
  if (len > 1e-4 && mode !== 'rough' && mode !== 'fur') {
    const ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, uz = (b[2] - a[2]) / len;
    const sx = (ux - uy) / R2, v = (ux + uy) / R2, sy = v * SIN - uz * COS, sz = v * COS + uz * SIN, m = Math.hypot(sx, sy, sz) || 1;
    ax = [sx / m, sy / m, sz / m];
  }
  for (let k = 0; k <= n; k++) {
    const t = k / n, z = lerp(a[2], b[2], t);
    TUBE = k > 0 && k < n ? ax : null;   // the two end caps stay round
    sphere(lerp(a[0], b[0], t), lerp(a[1], b[1], t), z, lerp(r0, r1, t), colorOf(z), mode);
  }
  TUBE = null;
}
// 각진 도형: a box turned any way (c = centre, a/b/h = half-extent vectors). Each visible face is splatted
// pixel by pixel with flat light from its own normal, so edges read sharp instead of round.
function obb(c, A, B, Hh, col, mode, round) {
  if (RECOLOR) col = RECOLOR(col);
  if (BODY) { const q = BODY(c[0], c[1], c[2], 1); c = [q[0], q[1], q[2]]; }
  if (MOBSCALE) { const M = MOBSCALE; c = [M.x + (c[0] - M.x) * M.k, M.y + (c[1] - M.y) * M.k, M.z0 ? M.z0 + (c[2] - M.z0) * M.k : c[2] * M.k]; A = A.map(v => v * M.k); B = B.map(v => v * M.k); Hh = Hh.map(v => v * M.k); }
  const ramp = rampOf(col), axes = [A, B, Hh];
  const len = v => Math.hypot(v[0], v[1], v[2]) || 1e-6;
  for (let f = 0; f < 3; f++) for (const sg of [-1, 1]) {
    const N = axes[f], U = axes[(f + 1) % 3], V = axes[(f + 2) % 3], nl = len(N);
    const nx = N[0] / nl * sg, ny = N[1] / nl * sg, nz = N[2] / nl * sg;
    const ssx = (nx - ny) / R2, vv = (nx + ny) / R2, ssy = vv * SIN - nz * COS, ssz = vv * COS + nz * SIN;
    if (ssz <= 0.02) continue;   // facing away
    const l = clamp(-.55 * ssx - .6 * ssy + .58 * ssz + .15, 0, 1);
    if (round && f !== 0) continue;   // 12/6 프레임: 원판의 옆면은 점 하나도 안 찍으니 통째로 건너뜀(예전엔 점마다 건너뜀)
    const cu = Math.max(2, Math.ceil(len(U) * S * 2.2)), cv = Math.max(2, Math.ceil(len(V) * S * 2.2));
    // 12/6 프레임: project()를 풀어 씀(점마다 객체를 만들지 않게, 식은 그대로)·재질 이름은 한 번 비교·바깥 변수는 한 번 읽음
    const mPB = mode === 'plate' || mode === 'blade', mBl = mode === 'blade', mMail = mode === 'mail', mWL = mode === 'wood' || mode === 'leather', mRough = mode === 'rough';
    const CAP = capture, XR = XRAY, c0 = c[0], c1 = c[1], c2 = c[2], N0 = N[0] * sg, N1 = N[1] * sg, N2 = N[2] * sg;
    const kBase = Math.floor(l * 4.4 + .2);
    for (let i = 0; i <= cu; i++) for (let j = 0; j <= cv; j++) {
      const u = i / cu * 2 - 1, v = j / cv * 2 - 1;
      if (round && f === 0 && u * u + v * v > 1) continue;   // 원판: the broad faces are discs
      const x = c0 + N0 + U[0] * u + V[0] * v, y = c1 + N1 + U[1] * u + V[1] * v, z = c2 + N2 + U[2] * u + V[2] * v;
      const pu = (x - y) / R2, pv = (x + y) / R2, ix = (OX + pu * S) | 0, iy = (OY + (pv * SIN - z * COS) * S) | 0;
      if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
      const d = pv * COS + z * SIN + .02, k0 = iy * W + ix;
      if (CAP) { const CZ = CAPZ; if (CZ) { const qx = ix - CZ.x0, qy = iy - CZ.y0; if (qx < 0 || qy < 0 || qx >= CZ.w || qy >= CZ.h || d <= zb[k0]) continue; const cj = qy * CZ.w + qx; if (d > CZ.d[cj]) { CZ.d[cj] = d; CZ.c[cj] = ramp[clamp(kBase, 0, 4)]; } continue; } CAP.push(ix, iy, d, ramp[clamp(kBase, 0, 4)]); continue; }
      if (XR) { const X = XR, qx = ix - X.x0, qy = iy - X.y0; if (qx >= 0 && qy >= 0 && qx < X.w && qy < X.h && d > X.z[qy * X.w + qx]) X.z[qy * X.w + qx] = d; }
      if (d <= zb[k0]) continue;
      zb[k0] = d;
      let k = kBase;
      if (mPB) { const rim = round ? u * u + v * v > .74 : Math.abs(u) > .86 || Math.abs(v) > .86; if (rim && ssy < -.1) k = 4; else if (rim) k -= 1; if (mBl && Math.abs(v) < .2) k -= 1; }
      else if (mMail) { if ((ix + (iy & 1)) % 2 === 0) k -= 1; }
      else if (mWL) { if (hash(ix >> 1, iy) < .15) k -= 1; }
      else if (mRough) k += Math.round((hash(ix, iy) - .5) * 1.2);
      pix[k0] = ramp[clamp(k, 1, 4)];
    }
  }
}
function box(x0, y0, z0, x1, y1, z1, c, seed = 0) {
  if (RECOLOR) c = RECOLOR(c);
  const ramp = rampOf(c);
  const paint = (x, y, z, base, grain) => {
    const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
    if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return;
    const i = iy * W + ix;
    if (p.d <= zb[i]) return;
    zb[i] = p.d;
    pix[i] = ramp[clamp(Math.floor(base + (grain - .5) * 1.3 + (bayerAt(ix, iy) - .5) * .5), 0, 4)];
  };
  const step = .045, longX = x1 - x0 >= y1 - y0;
  for (let a = x0; a <= x1; a += step) for (let b = y0; b <= y1; b += step) {
    paint(a, b, z1, 3.4, longX ? noise(a * .8 + seed, b * 9) : noise(a * 9, b * .8 + seed));
  }
  for (let a = x0; a <= x1; a += step) for (let b = z0; b <= z1; b += step) paint(a, y1, b, 2.3, noise(a * .8 + seed, b * 9));
  for (let a = y0; a <= y1; a += step) for (let b = z0; b <= z1; b += step) paint(x1, a, b, 1.2, noise(a * .8 + seed, b * 9));
}
function castShadow(x, y, z, r, strength = 1, dither = .4) {
  if (MOBSCALE) { const M = MOBSCALE; x = M.x + (x - M.x) * M.k; y = M.y + (y - M.y) * M.k; z = M.z0 ? M.z0 + (z - M.z0) * M.k : z * M.k; r *= M.k; }   // z0: 떠 있는 높이는 키우지 않음 (둔기 거신)
  // a tall thing standing on the ground: sweep the blob from its foot out to the tip so the shadow stays attached
  if (window.BAKING && z > r * .9 && !castShadow.inner) { castShadow.inner = true; const n = Math.min(Math.ceil(8 * SHADOW_K), Math.ceil(z * SHADOW_K / Math.max(.25, r * .6))); for (let k = 0; k < n; k++) castShadow(x, y, z * k / n, r * (1 - k / n * .25), strength, dither); castShadow.inner = false; }
  // Dither Crawl: same pixels as before, found faster — project() inlined, rows and row ends that can't pass skipped
  // (the dither term is never below m), and pixels already as dark as this shadow not tested again
  const tx = x + SHADOW_X * z, ty = y + SHADOW_Y * z, pv = (tx + ty) / R2, psx = OX + (tx - ty) / R2 * S, psy = OY + (pv * SIN - 0 * COS) * S;
  const rx = r * S * 1.05, ry = rx * SIN + 1;
  const y0 = Math.max(clipY0, Math.floor(psy - ry)), y1 = Math.min(clipY1, Math.ceil(psy + ry));
  const x0 = Math.max(clipX0, Math.floor(psx - rx)), x1 = Math.min(clipX1, Math.ceil(psx + rx));
  const m = Math.min((BAYER_LO - .5) * dither, (BAYER_HI - .5) * dither);
  for (let iy = y0; iy <= y1; iy++) {
    const dy = (iy + .5 - psy) / ry, dy2 = dy * dy;
    if (dy2 + m > 1) continue;
    const sq = Math.sqrt(Math.max(0, 1 - dy2 - m)) * rx, xa = Math.max(x0, Math.floor(psx - .5 - sq) - 1), xb = Math.min(x1, Math.ceil(psx - .5 + sq) + 1);
    const row = iy * W, bay = (iy & 3) * 4;
    if (xa <= xb) { if (xa < shL[iy]) shL[iy] = xa; if (xb > shR[iy]) shR[iy] = xb; if (iy < shY0) shY0 = iy; if (iy > shY1) shY1 = iy; }
    for (let ix = xa; ix <= xb; ix++) {
      const i = row + ix;
      if (shadowMask[i] >= strength) continue;
      const dx = (ix + .5 - psx) / rx;
      if (dx * dx + dy2 + (BAYER[bay + (ix & 3)] - .5) * dither > 1) continue;
      shadowMask[i] = strength;
    }
  }
}
// 12/6 프레임: 그림자를 드리운 줄마다 그 가로 범위(shL..shR)만 적어 두고 applyShadows는 거기만 봐요(그 밖의 그림자 칸은 늘 0이라 같은 결과).
// 화면 밖이라 못 걷은 칸이 남은 줄은 범위를 그대로 둬요(넉넉하게 둬도 0인 칸은 건너뛰니 같음)
const shL = new Int32Array(H).fill(W), shR = new Int32Array(H).fill(-1);
let shY0 = H, shY1 = -1;
// 12/6 프레임: 색 곱하기를 채널마다 256칸 표로(tint·rgb와 같은 식을 미리 셈해 둔 것이라 값은 그대로). 표 하나 = [빨강 256, 초록 256 <<8, 파랑 256 <<16]
function tintLut(r, g, b) { const L = new Int32Array(768); for (let v = 0; v < 256; v++) { L[v] = Math.min(255, (v * r) | 0); L[256 + v] = Math.min(255, (v * g) | 0) << 8; L[512 + v] = Math.min(255, (v * b) | 0) << 16; } return L; }
let shLut1 = null, shLut2 = null, shLutK = null;
function applyShadows(refZ) {
  const S1 = SHADE1, S2 = SHADE2, k = shLutK;
  if (!k || k[0] !== S1[0] || k[1] !== S1[1] || k[2] !== S1[2] || k[3] !== S2[0] || k[4] !== S2[1] || k[5] !== S2[2]) { shLut1 = tintLut(S1[0], S1[1], S1[2]); shLut2 = tintLut(S2[0], S2[1], S2[2]); shLutK = [S1[0], S1[1], S1[2], S2[0], S2[1], S2[2]]; }
  const A = shLut1, B = shLut2, M = shadowMask, Gd = ground, Z = zb, P = pix;
  const ya = Math.max(clipY0, shY0), yb = Math.min(clipY1, shY1), cx0 = clipX0, cx1 = clipX1;
  for (let iy = ya; iy <= yb; iy++) {
    const l = shL[iy], r = shR[iy]; if (r < 0) continue;
    const row = iy * W;
    for (let i = row + Math.max(cx0, l), end = row + Math.min(cx1, r); i <= end; i++) {
      const s = M[i];
      if (!s) continue;
      M[i] = 0;
      if (!Gd[i] || Z[i] !== refZ[i]) continue;
      const c = P[i], T = s === 1 ? A : B;
      P[i] = 0xff000000 | T[c & 255] | T[256 + (c >> 8 & 255)] | T[512 + (c >> 16 & 255)];
    }
    if (l >= cx0 && r <= cx1) { shL[iy] = W; shR[iy] = -1; }
  }
  if (shY0 >= clipY0 && shY1 <= clipY1) { let lo = H, hi = -1; for (let iy = shY0; iy <= shY1; iy++) if (shR[iy] >= 0) { if (iy < lo) lo = iy; hi = iy; } shY0 = lo; shY1 = hi; }
}
// pixel-art edges from the depth buffer. The ground is never touched, so nothing halos around a figure:
// an object darkens its own silhouette against the ground, and gets a warm rim only over another object
let EDGE_LUT = null;   // 12/6 프레임: 테두리 색 셋(어둡게·따뜻한 테·옅게 어둡게)을 표로
function shadeEdges() {
  if (!EDGE_LUT) {
    const Wm = new Int32Array(768); for (let v = 0; v < 256; v++) { Wm[v] = Math.min(255, lerp(v, WARM[0], .3) | 0); Wm[256 + v] = Math.min(255, lerp(v, WARM[1], .3) | 0) << 8; Wm[512 + v] = Math.min(255, lerp(v, WARM[2], .22) | 0) << 16; }
    EDGE_LUT = [tintLut(.68, .66, .76), Wm, tintLut(.74, .72, .82)];
  }
  const LD = EDGE_LUT[0], LW = EDGE_LUT[1], LL = EDGE_LUT[2], Z = zb, GZ = groundZ, P = pix;
  const ya = Math.max(1, clipY0), yb = Math.min(H - 1, clipY1), xa = Math.max(1, clipX0), xb = Math.min(W - 1, clipX1);   // Dither Crawl: bounds worked out once
  for (let iy = ya; iy < yb; iy++) for (let i = iy * W + xa, end = iy * W + xb; i < end; i++) {
    const d = Z[i];
    if (d < -1e8 || d === GZ[i]) continue;
    const a = i - W, b = i + W, c = i - 1, e = i + 1;
    let T;
    if (Z[a] === GZ[a] || Z[b] === GZ[b] || Z[c] === GZ[c] || Z[e] === GZ[e]) T = LD;
    else if (d - Z[a] - GRADIENT_Y > EDGE || d - Z[c] > EDGE) T = LW;
    else if (Z[e] - d > EDGE || Z[b] - GRADIENT_Y - d > EDGE) T = LL;
    else continue;
    const p = P[i];
    P[i] = 0xff000000 | T[p & 255] | T[256 + (p >> 8 & 255)] | T[512 + (p >> 16 & 255)];
  }
}

const KIND_NONE = 0, KIND_GRASS = 3;
const kinds = new Uint8Array(W * H);
/* ---------- wind ---------- */
const WIND_FPS = 8; // stepped on purpose: the sway should feel hand-animated, not simulated
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tufts = [], leaves = [];
const staticShadow = new Uint8Array(W * H);
const tuftLit = GRASS.map(c => rgb(...c)), tuftDark = GRASS.map(c => rgb(c[0] * .54, c[1] * .52, c[2] * .72));
function growGrass() {
  for (let iy = 3; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const i = iy * W + ix;
    if (kinds[i] !== KIND_GRASS || hash(ix * 3, iy * 5) > .17 / PXD) continue;   // 픽셀 2배: 풀잎은 반만, 대신 키가 두 배(drawTufts)
    const height = 1 + (hash(ix, iy * 2) * 3 | 0);
    tufts.push({
      ix, iy, i, height, base: Math.round(noise(ix * .09, iy * .18) * 2.2),
      phase: ix * .11 + iy * .19 + hash(ix, iy) * .9,
      bloom: hash(ix * 7, iy) < .022 ? rgb(...(hash(ix, iy) > .5 ? [250, 246, 226] : [240, 200, 84])) : 0, g: 0, gt: NaN,
    });
  }
}
// Dither Crawl: a big map has hundreds of thousands of tufts. They are in row order (growGrass), so a start index per
// pixel row finds the ones in view without walking the whole list every frame; same tufts, same order as before
// 12/6 프레임: 풀잎마다 쓰는 값은 납작한 배열(typed array)에 옮겨 두고 봐요(객체 수십만 개를 프레임마다 훑지 않게). 바람 단계마다
// 한 번 셈하던 흔들림(gust)도 여기, 단계마다 칸마다 옆으로 밀리는 픽셀 수·꼭대기 한 칸 밝게(gust > 1)까지 같이 — 그림은 그대로
let tuftRows = null, tuftKey = null;
let tIx = null, tI = null, tH = null, tBase = null, tPhase = null, tBloom = null, tGt = null, tDx = null, tUp = null, tSC = null;
function indexTufts() {
  for (let k = 1; k < tufts.length; k++) if (tufts[k].iy < tufts[k - 1].iy || (tufts[k].iy === tufts[k - 1].iy && tufts[k].ix < tufts[k - 1].ix)) { tufts.sort((a, b) => a.iy - b.iy || a.ix - b.ix); break; }
  tuftRows = new Int32Array(H + 2);
  for (let iy = 0, k = 0; iy <= H + 1; iy++) { while (k < tufts.length && tufts[k].iy < iy) k++; tuftRows[iy] = k; }
  tuftKey = [tufts.length, tufts[0], tufts[tufts.length - 1]];
  const n = tufts.length;
  tIx = new Int32Array(n); tI = new Int32Array(n); tH = new Int32Array(n); tBase = new Int32Array(n);
  tPhase = new Float64Array(n); tBloom = new Uint32Array(n); tGt = new Float64Array(n).fill(NaN); tDx = new Int32Array(n * 4); tUp = new Int32Array(n); tSC = new Float64Array(n * 4).fill(NaN);
  for (let k = 0; k < n; k++) { const q = tufts[k]; tIx[k] = q.ix; tI[k] = q.i; tH[k] = q.height; tBase[k] = q.base; tPhase[k] = q.phase; tBloom[k] = q.bloom >>> 0; }
}
// 바람 한 단계의 흔들림 gust = sin(.8t + φ) + .5 sin(2.1t + 2.3φ). 풀잎마다 sin 두 번 대신 덧셈 정리(sin(a+φ) = sin a cos φ + cos a sin φ, 풀잎의 cos φ·sin φ는
// 처음 볼 때 한 번)로 셈. 쓰는 건 gust가 정하는 정수 셋뿐(칸마다 옆으로 밀리는 픽셀 수, gust > 1)이라, 그 경계 1e-7 안쪽이면 예전 식 그대로 다시 셈 → 그림은 픽셀까지 같음
let tuftT = NaN, tSa = 0, tCa = 0, tSb = 0, tCb = 0;
const TUFT_EPS = 1e-7;
function tuftStep(k, t) {
  if (t !== tuftT) { tuftT = t; tSa = Math.sin(t * .8); tCa = Math.cos(t * .8); tSb = Math.sin(t * 2.1); tCb = Math.cos(t * 2.1); }
  const o = k * 4;
  if (tSC[o] !== tSC[o]) { const ph = tPhase[k]; tSC[o] = Math.sin(ph); tSC[o + 1] = Math.cos(ph); tSC[o + 2] = Math.sin(ph * 2.3); tSC[o + 3] = Math.cos(ph * 2.3); }
  let g = tSa * tSC[o + 1] + tCa * tSC[o] + .5 * (tSb * tSC[o + 3] + tCb * tSC[o + 2]);
  const v2 = g * .95 * 2 / 3, v3 = g * .95 * 3 / 3, f2 = v2 - Math.floor(v2) - .5, f3 = v3 - Math.floor(v3) - .5;
  if ((f2 < TUFT_EPS && f2 > -TUFT_EPS) || (f3 < TUFT_EPS && f3 > -TUFT_EPS) || (g - 1 < TUFT_EPS && g - 1 > -TUFT_EPS)) { const ph = tPhase[k]; g = Math.sin(t * .8 + ph) + .5 * Math.sin(t * 2.1 + ph * 2.3); }   // 경계 가까이: 예전 식
  tDx[o + 1] = Math.round(g * .95 * 1 / 3); tDx[o + 2] = Math.round(g * .95 * 2 / 3); tDx[o + 3] = Math.round(g * .95 * 3 / 3);
  tUp[k] = g > 1 ? 1 : 0;
  tGt[k] = t;
}
function drawTufts(t) {
  if (!tuftKey || tuftKey[0] !== tufts.length || tuftKey[1] !== tufts[0] || tuftKey[2] !== tufts[tufts.length - 1]) indexTufts();
  const r0 = Math.max(0, clipY0), r1 = Math.min(H, clipY1 + 4 * PXD), cx0 = clipX0, cx1 = clipX1, cy0 = clipY0;
  const L1 = tuftLit[1], L2 = tuftLit[2], L3 = tuftLit[3], L4 = tuftLit[4], D1 = tuftDark[1], D2 = tuftDark[2], D3 = tuftDark[3], D4 = tuftDark[4];
  const ixs = tIx, rows = tuftRows, gts = tGt, dxs = tDx, P = pix, Z = zb, GZ = groundZ, K = kinds, SS = staticShadow;
  for (let iy = r0; iy <= r1; iy++) {
    const end = rows[iy + 1]; let lo = rows[iy], hi = end;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ixs[m] < cx0) lo = m + 1; else hi = m; }
    for (let n = lo; n < end; n++) {
    const ix = ixs[n];
    if (ix > cx1) break;
    // the wind moves in steps (WIND_FPS), so a tuft's gust is worked out once per step and reused until the next
    if (gts[n] !== t) tuftStep(n, t);
    const dark = SS[tI[n]] !== 0, h = tH[n], base = tBase[n] + tUp[n], bloom = tBloom[n], o = n * 4;
    for (let kk = 1, hk = h * PXD; kk <= hk; kk++) {
      const k = PXD === 1 ? kk : (kk + PXD - 1) / PXD | 0, jx = ix + dxs[o + k] * PXD, jy = iy - kk;   // 픽셀 2배: 한 마디 = PXD픽셀
      if (jx < cx0 || jx > cx1 || jy < cy0) continue;
      const j = jy * W + jx, kj = K[j];
      if ((kj !== KIND_GRASS && kj !== KIND_NONE) || Z[j] !== GZ[j]) continue;
      if (bloom !== 0 && kk === hk) { P[j] = bloom; continue; }
      const c = base + k;   // colors[clamp(base + k + (gust > 1 ? 1 : 0), 1, 4)]
      P[j] = dark ? (c <= 1 ? D1 : c === 2 ? D2 : c === 3 ? D3 : D4) : (c <= 1 ? L1 : c === 2 ? L2 : c === 3 ? L3 : L4);
    }
    }
  }
}
// Dither Crawl: on a big scrolling map, leaves are sorted into screen buckets so only nearby ones are looked at
const LEAF_CELL = 64;
let leafBuckets = null, leafCols = 0;
// Dither Crawl: a leaf's captured balls overlap, so many pixels come several times. drawLeaves z-tests a leaf's pixels in
// order (zb keeps float32), so a later copy that can never win is dropped, and so is an earlier one that the very next
// copy of its pixel always beats. Same picture, about a third fewer pixels to walk every frame; stored as Float64Array.
let leafCell = new Int32Array(0), leafFirst = new Int32Array(0), leafCnt = new Int32Array(0), leafStamp = new Int32Array(0), leafGen = 0;
function compactLeaf(leaf) {
  const px = leaf.pixels, n = px.length >> 2;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k < n; k++) { const x = px[k * 4], y = px[k * 4 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  leaf.bb = n ? [x0, y0, x1, y1] : null;   // its box on the baked map: drawLeaves skips clip tests when the box is in view
  if (px instanceof Float64Array || n < 2) { if (!(px instanceof Float64Array)) leaf.pixels = Float64Array.from(px); return; }
  const bw = x1 - x0 + 1, size = bw * (y1 - y0 + 1);
  if (leafStamp.length < size) { leafStamp = new Int32Array(size * 2); leafFirst = new Int32Array(size * 2); leafCnt = new Int32Array(size * 2); leafGen = 0; }
  if (leafCell.length < n) leafCell = new Int32Array(n * 2);
  const g = ++leafGen, order = [];
  // group the fragments by pixel, pixels in the order they first appear, each pixel's fragments in their own order
  for (let k = 0; k < n; k++) {
    const c = (px[k * 4 + 1] - y0) * bw + (px[k * 4] - x0); leafCell[k] = c;
    if (leafStamp[c] !== g) { leafStamp[c] = g; leafCnt[c] = 0; order.push(c); }
    leafCnt[c]++;
  }
  let at = 0; for (const c of order) { leafFirst[c] = at; at += leafCnt[c]; leafCnt[c] = 0; }
  const seq = new Int32Array(n); for (let k = 0; k < n; k++) { const c = leafCell[k]; seq[leafFirst[c] + leafCnt[c]++] = k; }
  const out = new Float64Array(n * 4), keep = []; let m = 0;
  for (const c of order) {
    const a = leafFirst[c], b = a + leafCnt[c];
    if (b - a === 1) { const k = seq[a] * 4; out[m++] = px[k]; out[m++] = px[k + 1]; out[m++] = px[k + 2]; out[m++] = px[k + 3]; continue; }
    keep.length = 0; let lo = -Infinity;
    for (let q = a; q < b; q++) {
      const k = seq[q], d = px[k * 4 + 2], f = Math.fround(d);
      if (d <= lo) continue;   // something before it here already left zb at least this deep: it never draws
      while (keep.length) { const e = px[keep[keep.length - 1] * 4 + 2]; if (d > Math.max(e, Math.fround(e))) keep.pop(); else break; }   // it always overdraws the one before
      keep.push(k); lo = Math.max(lo, Math.min(d, f));
    }
    for (const k0 of keep) { const k = k0 * 4; out[m++] = px[k]; out[m++] = px[k + 1]; out[m++] = px[k + 2]; out[m++] = px[k + 3]; }
  }
  leaf.pixels = out.slice(0, m);
}
function bucketLeaves() {
  for (const leaf of leaves) compactLeaf(leaf);
  leafCols = Math.ceil(W / LEAF_CELL) + 1;
  leafBuckets = Array.from({ length: leafCols * (Math.ceil(H / LEAF_CELL) + 1) }, () => []);
  for (const leaf of leaves) {
    if (!leaf.pixels.length) continue;
    const cx = clamp(Math.floor(leaf.pixels[0] / LEAF_CELL), 0, leafCols - 1), cy = clamp(Math.floor(leaf.pixels[1] / LEAF_CELL), 0, Math.ceil(H / LEAF_CELL));
    leafBuckets[cy * leafCols + cx].push(leaf);
  }
}
// with a low sun, leaves up and left of the view throw their shadows into it, so look that much further
function shadowReach() { return SHADOW_K > 1 && !LEAF_SHADOWS_BAKED ? [Math.max(0, (SHADOW_X - SHADOW_Y) / R2 * 6 * S), Math.max(0, (SHADOW_X + SHADOW_Y) / R2 * SIN * 6 * S)] : [0, 0]; }
function visibleLeaves() {
  if (!leafBuckets) return leaves;
  const [rx, ry] = shadowReach();
  const out = [], x0 = Math.max(0, Math.floor((clipX0 - 16 - rx) / LEAF_CELL)), x1 = Math.min(leafCols - 1, Math.floor((clipX1 + 16) / LEAF_CELL));
  const rows = leafBuckets.length / leafCols, y0 = Math.max(0, Math.floor((clipY0 - 16 - ry) / LEAF_CELL)), y1 = Math.min(rows - 1, Math.floor((clipY1 + 16) / LEAF_CELL));
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (const l of leafBuckets[cy * leafCols + cx]) out.push(l);
  return out;
}
// 12/6 프레임: 잎 픽셀을 [화면 칸 번호(Int32)·깊이(Float64)·색(Uint32)] 세 배열로 옮겨 두고(처음 그릴 때 한 번, 굽기가 끝난 뒤라 해질녘 색까지 그대로),
// 바람 한 단계 동안 같은 흔들림(sin 세 번)은 잎마다 기억 — 그림은 그대로
function leafFlat(leaf) {
  const px = leaf.pixels, n = px.length >> 2, I = new Int32Array(n), D = new Float64Array(n), Cc = new Uint32Array(n);
  for (let q = 0; q < n; q++) { I[q] = px[q * 4 + 1] * W + px[q * 4]; D[q] = px[q * 4 + 2]; Cc[q] = px[q * 4 + 3]; }
  leaf.fI = I; leaf.fD = D; leaf.fC = Cc; leaf.fSrc = px;
}
function drawLeaves(t) {
  const Z = zb, P = pix;
  for (const leaf of visibleLeaves()) {
    let swayX, dx, dy;
    if (leaf.swT === t) { swayX = leaf.swX; dx = leaf.swDx; dy = leaf.swDy; }
    else {
      const reach = clamp((leaf.z - 2.5) / 3, .3, 1);
      swayX = (Math.sin(t * .9 + leaf.x * .5 + leaf.z * .7) + .55 * Math.sin(t * 2.3 + leaf.k * 1.7)) * reach;
      dx = Math.round(swayX * .9); dy = Math.round(Math.sin(t * 1.3 + leaf.y + leaf.k) * reach * .45);
      leaf.swT = t; leaf.swX = swayX; leaf.swDx = dx; leaf.swDy = dy;
    }
    const px = leaf.pixels;
    if (px.length && (px[0] < clipX0 - 16 || px[1] < clipY0 - 16)) { if (leaf.k % 2 === 0 && !LEAF_SHADOWS_BAKED) castShadow(leaf.x + swayX * .12, leaf.y, leaf.z, leaf.r); continue; }   // only its shadow reaches the view
    const bb = leaf.bb, inside = bb && bb[0] + dx >= clipX0 && bb[1] + dy >= clipY0 && bb[2] + dx <= clipX1 && bb[3] + dy <= clipY1;
    if (inside) {   // Dither Crawl: the whole leaf is in view, so no clip test per pixel (same pixels)
      if (leaf.fSrc !== px) leafFlat(leaf);
      const di = dy * W + dx, I = leaf.fI, D = leaf.fD, Cc = leaf.fC, n = I.length;
      for (let q = 0; q < n; q++) {
        const i = I[q] + di, d = D[q];
        if (d <= Z[i]) continue;
        Z[i] = d;
        P[i] = Cc[q];
      }
    } else if (!bb || !(bb[2] + dx < clipX0 || bb[3] + dy < clipY0 || bb[0] + dx > clipX1 || bb[1] + dy > clipY1)) for (let n = 0; n < px.length; n += 4) {
      const ix = px[n] + dx, iy = px[n + 1] + dy;
      if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
      const i = iy * W + ix;
      if (px[n + 2] <= zb[i]) continue;
      zb[i] = px[n + 2];
      pix[i] = px[n + 3];
    }
    if (leaf.k % 2 === 0 && !LEAF_SHADOWS_BAKED) castShadow(leaf.x + swayX * .12, leaf.y, leaf.z, leaf.r);
  }
}
function bakeOcclusion() {
  const offsets = [];
  for (const r of [2, 4]) for (let k = 0; k < 8; k++) {
    offsets.push([Math.round(Math.cos(k * Math.PI / 4) * r), Math.round(Math.sin(k * Math.PI / 4) * r * .7)]);
  }
  const J = Int32Array.from(offsets, ([ox, oy]) => oy * W + ox), nJ = J.length;   // Dither Crawl: flat index steps (faster, same result)
  for (let iy = 4; iy < H - 4; iy++) for (let ix = 4; ix < W - 4; ix++) {
    const i = iy * W + ix;
    if (!ground[i] || zb[i] !== groundZ[i]) continue;
    let hits = 0;
    for (let n = 0; n < nJ; n++) { const j = i + J[n]; if (zb[j] !== groundZ[j]) hits++; }
    if (!hits) continue;
    if (hits >= 8) tint(i, .56, .54, .72);
    else if (hits / 8 > bayerAt(ix, iy)) tint(i, .74, .72, .84);
  }
}
function plot(x, y, z, color) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return;
  const i = iy * W + ix;
  if (p.d <= zb[i]) return;
  zb[i] = p.d;
  pix[i] = color;
}
// a gnarled trunk, then a dark core under silver-green leaf clusters that sway in drawLeaves
const CROWN = [[.1, 0, 3.7, 1.6], [-1.4, -.7, 3.3, 1.2], [1.6, .7, 3.4, 1.25], [-.6, 1.1, 3.9, 1.1], [.9, -1.1, 4, 1.1], [.2, .1, 4.9, 1.05]];
const LEAF_DEEP = [58, 84, 62], LEAF_MID = [100, 126, 78], LEAF_SILVER = [146, 162, 112];
// Dither Crawl 12/4 열린 맵: with LEAF_STILL the crown is drawn straight into the baked world with its shadow (no sway, nothing per frame),
// for the many trees out in the open ground
let LEAF_STILL = false;
function growTree(x, y, scale = 1, count = 420, seed = 0, palette = null) { // Dither Crawl: optional leaf palette [deep, mid, light]
  const bark = () => BARK;
  capsule([x, y, 0], [x + .3 * scale, y + .1 * scale, 2.2 * scale], .36 * scale, .22 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x - .8 * scale, y - .4 * scale, 3.3 * scale], .2 * scale, .13 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x + 1.2 * scale, y + .4 * scale, 3.4 * scale], .2 * scale, .13 * scale, bark, 'rough');
  for (let n = 0; n < count; n++) {
    const k = n + seed, [cx, cy, cz, spread] = CROWN[n % CROWN.length];
    const a = hash(k, 7) * 6.283, tilt = hash(k, 8) * 2 - 1, d = Math.cbrt(hash(k, 9)) * spread, flat = Math.sqrt(1 - tilt * tilt);
    const rx = cx + Math.cos(a) * flat * d, ry = cy + Math.sin(a) * flat * d, rz = cz + tilt * d * .8;
    const tone = hash(k, 10) + (rz - 4.2) * .22 + (d / spread - .5) * .3;
    const pal = palette || [LEAF_DEEP, LEAF_MID, LEAF_SILVER], leaf = tone > .72 ? pal[2] : tone > .3 ? pal[1] : pal[0];
    if (LEAF_STILL) { sphere(x + rx * scale, y + ry * scale, rz * scale, (.2 + hash(k, 11) * .22) * scale, leaf, 'rough'); if (k % 2 === 0) castShadow(x + rx * scale, y + ry * scale, rz * scale, .42 * scale); continue; }
    capture = [];
    sphere(x + rx * scale, y + ry * scale, rz * scale, (.2 + hash(k, 11) * .22) * scale, leaf, 'rough');
    leaves.push({ x: x + rx * scale, y: y + ry * scale, z: rz * scale, k, r: .42 * scale, pixels: capture });
    capture = null;
  }
}
function figure(px, py, yaw, pose, palette, addBone) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, base = pose.z || 0, k = pose.scale || 1;
  const P = (a, b, c) => [px + (fx * a + sx * b) * k, py + (fy * a + sy * b) * k, c * k + base];
  const add = (a, b, r0, r1, f) => addBone(a, b, r0 * k, r1 * k, f);
  const t = palette;
  const shirt = z => (Math.floor(z * 3.2) % 2 ? t.shirt : t.stripe); // about 3px bands: thinner ones read as noise
  const legs = () => t.legs, skin = () => t.skin;
  const crouch = pose.crouch || 0, lean = pose.lean || 0;
  const hipZ = 1.28 - crouch * .4;
  const hipA = -crouch * .15;
  const shA = hipA + Math.sin(lean) * .95, shZ = hipZ + Math.cos(lean) * .95;
  const neck = P(shA, 0, shZ + .08), head = P(shA + Math.sin(lean) * .32, 0, shZ + .36);
  const stance = pose.stance == null ? .2 : pose.stance;
  const footB = P(-stance * 1.2, .2, .12), footF = P(stance * 2, -.2, .12);
  const kneeB = P(-stance * .4 + crouch * .12, .22, .68 - crouch * .1);
  const kneeF = P(stance * 1.2 + crouch * .34, -.22, .72 - crouch * .08);
  const hipB = P(hipA, .15, hipZ), hipF = P(hipA, -.15, hipZ);
  add(hipB, kneeB, .17, .13, legs); add(kneeB, footB, .13, .1, legs);
  add(hipF, kneeF, .17, .13, legs); add(kneeF, footF, .13, .1, legs);
  add(footB, P(-stance * 1.2 + .16, .2, .08), .1, .09, () => SHOE);
  add(footF, P(stance * 2 + .16, -.2, .08), .1, .09, () => SHOE);
  add(P(hipA, 0, hipZ), neck, .3, .32, shirt);
  add(neck, head, .11, .12, skin);
  sphere2(add, head, .24, t.skin);
  sphere2(add, [head[0] - fx * .06, head[1] - fy * .06, head[2] + .08], .205, t.hair);
  const shR = P(shA, .36, shZ - .03), shL = P(shA, -.36, shZ - .03);
  const armR = pose.armR == null ? 0 : pose.armR, armL = pose.armL == null ? .08 : pose.armL;
  const elbowR = P(shA + Math.sin(armR) * .46, .4, shZ - .03 - Math.cos(armR) * .46);
  const handR = P(shA + Math.sin(armR + .18) * .95, .42, shZ - .03 - Math.cos(armR + .18) * .95);
  const elbowL = P(shA + Math.sin(armL) * .46, -.42, shZ - .03 - Math.cos(armL) * .46);
  const handL = P(shA + Math.sin(armL + .2) * .9, -.43, shZ - .03 - Math.cos(armL + .2) * .9);
  add(shR, elbowR, .12, .1, shirt); add(elbowR, handR, .09, .08, skin);
  add(shL, elbowL, .12, .1, shirt); add(elbowL, handL, .09, .08, skin);
  return handR;
}
function sphere2(add, c, r, color) { add(c, c, r, r, () => color); }
const dynamicAdd = (a, b, r0, r1, f, m) => { capsule(a, b, r0, r1, f, m || 'solid'); pendingShadows.push(a, r0, b, r1); };
const pendingShadows = [];
function flushShadows() {
  for (let i = 0; i < pendingShadows.length; i += 4) {
    const a = pendingShadows[i], ra = pendingShadows[i + 1], c = pendingShadows[i + 2];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) * SHADOW_K / .25));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      castShadow(lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t), ra * .9, 1, 0);
    }
    if (a[2] < .25) castShadow(a[0], a[1], 0, .2, 2, 0); // contact under the feet
  }
}
// 12/12 픽셀 2배: DOT_A = {x, y}면 점을 그 자리에서 PXD배 벌려 찍음(체력 막대·화살표처럼 화면 픽셀로 짠 도트 그림을 예전 크기로)
let DOT_A = null;
function drawDots(points, color) {
  if (PXD > 1) { drawDotsK(points, color); return; }
  for (const [sx, sy] of points) {
    const ix = sx | 0, iy = sy | 0;
    if (ix >= clipX0 && iy >= clipY0 && ix <= clipX1 && iy <= clipY1) pix[iy * W + ix] = color;
  }
}
function drawDotsK(points, color) {
  const k = PXD, A = DOT_A, ax = A ? A.x : 0, ay = A ? A.y : 0;
  for (const [sx, sy] of points) {
    const ix = A ? Math.floor(ax + (sx - ax) * k) : sx | 0, iy = A ? Math.floor(ay + (sy - ay) * k) : sy | 0;
    if (ix + k <= clipX0 || iy + k <= clipY0 || ix > clipX1 || iy > clipY1) continue;
    const x0 = Math.max(clipX0, ix), x1 = Math.min(clipX1, ix + k - 1), y0 = Math.max(clipY0, iy), y1 = Math.min(clipY1, iy + k - 1);
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * W + x0; x <= x1; x++, i++) pix[i] = color;
  }
}
// 화면 픽셀로 짠 도트 그림을 (x, y) 둘레에 PXD배로: fn 안의 drawDots가 그 자리에서 벌려 찍음
function dotsAt(x, y, fn) { if (PXD === 1) return fn(); const o = DOT_A; DOT_A = { x, y }; try { return fn(); } finally { DOT_A = o; } }
const ARROW = [
  '....ooooo....',
  '....oXXXo....',
  '....oXXXo....',
  '....oXXXo....',
  'oooooXXXooooo',
  'oXXXXXXXXXXXo',
  '.oXXXXXXXXXo.',
  '..oXXXXXXXo..',
  '...oXXXXXo...',
  '....oXXXo....',
  '.....oXo.....',
  '......o......',
];
const INK = rgb(28, 27, 25), SIGNAL = rgb(255, 214, 10), PAPER = rgb(255, 255, 255);
// signals get a white halo, so they separate from whatever busy detail sits behind them
function haloDots(points) {
  const halo = [];
  for (const [x, y] of points) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) halo.push([x + dx, y + dy]);
  drawDots(halo, PAPER);
}
// a bobbing arrow whose tip points at (sx, sy)
function drawArrow(sx, sy, time) { dotsAt(Math.round(sx), Math.round(sy), () => drawArrow1(sx, sy, time)); }
function drawArrow1(sx, sy, time) {
  const bob = STILL ? 0 : Math.floor(time * 3) % 2 * 2;
  const left = Math.round(sx) - 6, top = Math.round(sy) - ARROW.length - bob;
  const ink = [], fill = [];
  ARROW.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === 'o') ink.push([left + x, top + y]);
    if (cell === 'X') fill.push([left + x, top + y]);
  }));
  haloDots(ink);
  drawDots(ink, INK);
  drawDots(fill, SIGNAL);
}
function fit() {
  const dpr = window.devicePixelRatio || 1;
  const fitScale = Math.min(innerWidth / W, (innerHeight - 40) / H);
  const scale = Math.max(1, Math.floor(fitScale * dpr)) / dpr;
  canvas.style.width = W * scale + 'px';
  canvas.style.height = H * scale + 'px';
}
