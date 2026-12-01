'use strict';
/* ================= Dither Crawl: prototype 0.2 (stage 1: Moss Forest farming) ================= */
const WALL_H = 1.3;
const HERO = { shirt: [44, 112, 116], stripe: [228, 220, 196], legs: [52, 46, 60], hair: [132, 62, 40], skin: [222, 170, 132] };
const STEEL = [196, 202, 212], BRASS = [200, 152, 72], WOOD = [150, 110, 70], WOOD_DARK = [100, 72, 46], REED = [150, 150, 90], GRIP = [44, 112, 116];
const STONE_TONES = [[150, 146, 140], [160, 156, 149], [169, 165, 157], [178, 174, 165]];
const GROUT = [112, 106, 104];
const DIRT = [132, 100, 72];
const WALL = [150, 140, 128], WALL_DARK = [128, 118, 108];
const MOSS = [96, 138, 70], MOSS_ELITE = [74, 112, 58], MOSS_ANGRY = [176, 84, 60], FLASH = [255, 250, 236], HORN = [228, 214, 182], EYE = [30, 26, 30];
const CAP = [176, 78, 62], STEM = [226, 214, 190], SPORE = [196, 210, 120];
const KIND_FLOOR = 1, KIND_DIRT = 2;
const WATER = [[30, 52, 76], [40, 72, 98], [58, 98, 124], [150, 196, 206]];
const HP_RED = rgb(200, 58, 44), HP_BG = rgb(60, 52, 58), WHITE = rgb(255, 255, 255), HURT = rgb(236, 70, 52), GROGGY_Y = rgb(255, 210, 60);
const FIRE_C = rgb(255, 140, 50), COLD_C = rgb(140, 200, 255), LIGHT_C = rgb(250, 240, 120), SPORE_C = rgb(196, 210, 120);
const TRAIL = [rgb(255, 246, 214), rgb(255, 226, 150), rgb(236, 188, 96)];
const FIST = { name: '맨손', kind: 'slash', min: 2, max: 4, interval: .3, range: .8, kb: .3, hs: .04, groggy: 2 };
// how each kind of weapon swings: duration cap, hit arc (half angle), when in the swing it can hit, move speed while swinging
const SWEEP = { slash: 1.3, cleave: 1.7, stab: .5 };   // half-width of the drawn blade sweep (weaponTip)
const KINDS = {
  // wind: anticipation (the blade cocks back), dur: the cut itself (fast in), rec: follow-through and settle
  // lunge: how far the body steps into the blow; from: how far into the cut it starts to hit
  stab:   { wind: .04, dur: .09, rec: .07, arc: .6,  from: .15, slow: .6,  lunge: .25 },
  slash:  { wind: .07, dur: .10, rec: .12, arc: 1.35, from: .15, slow: .42, lunge: .3 },
  cleave: { wind: .14, dur: .14, rec: .20, arc: 1.75, from: .2, slow: .3,  lunge: .35 },
  smash:  { wind: .14, dur: .12, rec: .18, arc: 1.0, from: .85, slow: .3,  lunge: .15 },
  thrust: { wind: .08, dur: .12, rec: .14, arc: .32, from: .2, slow: .4,  lunge: .5 },
  shoot:  { wind: .2, dur: .04, rec: .18, arc: 0,   from: 1,  slow: .45, lunge: -.12 },
  staff:  { wind: .13, dur: .07, rec: .16, arc: 0,   from: 1,  slow: .5,  lunge: .05 },   // 지팡이: raise, point, a bolt leaves the head
};

/* ---------- the map: where you can walk ---------- */
const segDist = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
};
const OBSTACLES = [];   // pillars and boulders inside the open ground: { x, y, r }
// signed distance to the edge of the open ground: negative inside, positive in the forest
function mapDist(x, y) {
  let d = 1e9;
  for (const c of MAP.clearings) d = Math.min(d, Math.hypot(x - c.x, y - c.y) - c.r);
  for (const [a, b] of MAP.paths) d = Math.min(d, segDist(x, y, a, b) - 3.1);
  d += (noise(x * .35 + 9, y * .35) - .5) * 1.6;
  if (MAP.pools) for (const q of MAP.pools) d = Math.max(d, poolEdge(q, x, y) + .45);
  if (MAP.water) {
    if (onPier(x, y)) return Math.min(d, Math.max(MAP.pier.x0 - x, x - MAP.pier.x1, MAP.pier.y0 - y, y - MAP.pier.y1) * 2);
    d = Math.max(d, waterLine(y) + .8 - x);
  }
  return d;
}
// how far inside a marsh pool (x, y) is: positive in the water; the shore wobbles
const poolEdge = (q, x, y) => q.r + (noise(x * .9 + q.x, y * .9) - .5) * .7 - Math.hypot(x - q.x, y - q.y);
function inPool(x, y) {
  let w = -1e9;
  if (MAP.pools) for (const q of MAP.pools) w = Math.max(w, poolEdge(q, x, y));
  return w;
}
const GRID = .25, GB = MAP_BOUNDS, GW = Math.ceil((GB.x1 - GB.x0) / GRID) + 1, GH = Math.ceil((GB.y1 - GB.y0) / GRID) + 1;
const walkGrid = new Float32Array(GW * GH);   // distance to the edge, obstacles included: for moving
const distGrid = new Float32Array(GW * GH);   // the same without obstacles: for painting the ground
const pathGrid = new Float32Array(GW * GH);   // distance to the nearest trail centre line
function buildWalkGrid() {
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const x = GB.x0 + i * GRID, y = GB.y0 + j * GRID, k = j * GW + i;
    let d = mapDist(x, y), pd = 1e9;
    for (const [a, b] of MAP.paths) pd = Math.min(pd, segDist(x, y, a, b));
    distGrid[k] = d; pathGrid[k] = pd;
    for (const o of OBSTACLES) if (!o.pass) d = Math.max(d, o.r - Math.hypot(x - o.x, y - o.y));   // small props (chests, stones, logs…) you walk through; only walls and trees stop you
    walkGrid[k] = d;
  }
}
// smooth lookups into a grid; outside the map it is all deep forest
function sampleGrid(g, x, y, outside) {
  const fx = (x - GB.x0) / GRID, fy = (y - GB.y0) / GRID, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= GW - 1 || j >= GH - 1) return outside;
  const u = fx - i, v = fy - j, k = j * GW + i;
  return lerp(lerp(g[k], g[k + 1], u), lerp(g[k + GW], g[k + GW + 1], u), v);
}
const mapDistFast = (x, y) => sampleGrid(distGrid, x, y, 12);
const pathDistFast = (x, y) => sampleGrid(pathGrid, x, y, 99);
// how far (x, y) is from the edge of walkable ground; positive means blocked
function blockedBy(x, y) {
  const i = Math.round((x - GB.x0) / GRID), j = Math.round((y - GB.y0) / GRID);
  if (i < 0 || j < 0 || i >= GW || j >= GH) return 9;
  return walkGrid[j * GW + i];
}
const canStand = (x, y, r) => blockedBy(x, y) < -r * .6;
// move with sliding along edges
function moveBy(o, dx, dy, r) {
  if (!dx && !dy) return false;
  if (canStand(o.x + dx, o.y + dy, r)) { o.x += dx; o.y += dy; return false; }
  let hit = true;
  if (canStand(o.x + dx, o.y, r)) { o.x += dx; hit = false; }
  else if (canStand(o.x, o.y + dy, r)) { o.y += dy; hit = false; }
  return hit;
}
function areaAt() { return MAP.zone; }

/* ---------- ground ---------- */
// each region repaints the grass: the engine's GRASS ramp and the tuft colours are swapped in place
const GRASS_FOREST = GRASS.map(c => c.slice());
const GRASS_MARSH = [[38, 46, 44], [62, 72, 54], [98, 100, 62], [138, 130, 76], [176, 160, 98]];
const MUD = [102, 84, 62], MURK = [[22, 34, 34], [32, 50, 46], [48, 70, 60], [128, 150, 128]], LILY = [[60, 104, 62], [92, 138, 70], [210, 200, 220]];
let fernPal = null, broadPal = null, canopyPal = null;   // set per region by applyRegion
function applyRegion(r) {
  const src = r >= 3 ? (REGION_LOOK[r] || {}).grass || GRASS_FROST : r === 2 ? GRASS_CANYON : r === 1 ? GRASS_MARSH : GRASS_FOREST;
  // regions 3+ wear the canyon's shapes in their own colours (기획 「픽셀 표현」: 기준색만 바꿔 넣기)
  const L = REGION_LOOK[r] || { rock: ROCK_CANYON, sand: SAND_CANYON, thorn: [96, 66, 48], scrub: SCRUB_CANYON, grass: src };
  L.rock.forEach((c, k) => { ROCK_RED[k] = c.slice(); });
  L.sand.forEach((c, k) => { SAND[k] = c; });
  L.thorn.forEach((c, k) => { THORN[k] = c; });
  L.scrub.forEach((c, k) => { SCRUB[k] = c.slice(); });
  (L.grass || src).forEach((c, k) => { GRASS[k] = c.slice(); tuftLit[k] = rgb(...c); tuftDark[k] = rgb(c[0] * .54, c[1] * .52, c[2] * .72); });
  fernPal = r >= 2 ? FERN_CANYON : r === 1 ? FERN_MARSH : FERN; broadPal = r >= 2 ? BROAD_CANYON : r === 1 ? BROAD_MARSH : BROAD; canopyPal = r >= 2 ? SCRUB : r === 1 ? WILLOW : JUNGLE;
}
// still black water: deeper is darker, a few pale glints, lily pads painted flat on top
function murkColor(x, y, ix, iy, depth, fine) {
  const cell = Math.floor(x * 1.6) * 31 + Math.floor(y * 1.6);
  if (depth > .5 && hash(cell, 7) < .16) {
    const cx = Math.floor(x * 1.6) + .5, cy = Math.floor(y * 1.6) + .5, r = Math.hypot(x * 1.6 - cx, y * 1.6 - cy), ang = Math.atan2(y * 1.6 - cy, x * 1.6 - cx);
    if (r < .36 && Math.abs(angDiff(ang, hash(cell, 8) * 6.283)) > .35) {
      if (hash(cell, 9) < .2 && r < .1) return rgb(...LILY[2]);
      return rgb(...LILY[r < .22 || bayerAt(ix, iy) > .6 ? 1 : 0]);
    }
  }
  if (noise(x * .8, y * 3.2) > .74 && fine > .55) return rgb(...MURK[3]);
  return rgb(...MURK[clamp(Math.floor((1 - clamp(depth / 1.6, 0, 1)) * 2.4 + (noise(x * .5, y * .5) - .5) * .8 + (bayerAt(ix, iy) - .5) * .7), 0, 2)]);
}
// out in the marsh beyond the trails the ground is half water: only to look at, you never walk there
const swampWater = (x, y, d) => MAP.region === 1 && d > 1.3 ? noise(x * .22 + 5, y * .22 - 3) - .52 + (noise(x * .9, y * .9) - .5) * .12 : -1;
// how far inside a lava seam / ice sheet (x, y) is: positive inside. Seams are long and thin, sheets round and wobbly
function hazardAt(x, y, kind) {
  let w = -1e9, hit = null;
  if (MAP.hazards) for (const h of MAP.hazards) {
    if ((kind && h.kind !== kind) || h.kind === 'none') continue;
    const dx = x - h.x, dy = y - h.y, c = Math.cos(h.ang), s = Math.sin(h.ang);
    const u = dx * c + dy * s, v = (-dx * s + dy * c) * (h.kind === 'lava' ? 1 + h.sx * .3 : 1);
    const e = h.kind === 'trap' ? h.r - Math.max(Math.abs(dx), Math.abs(dy)) : h.r + (noise(x * 1.3 + h.x, y * 1.3) - .5) * (h.kind === 'lava' ? .5 : .8) - Math.hypot(u, v);
    if (e > w) { w = e; hit = h; }
  }
  return hit ? { w, h: hit } : null;
}
function hazardColor(z, ix, iy, fine) {
  const w = z.w;
  if (z.h.kind === 'lava') {
    if (w < .18) return fine < .5 ? rgb(20, 16, 18) : rgb(46, 30, 28);                                  // cooled black crust at the lip
    const t = Math.min(1, (w - .18) * 1.6) + (noise(ix * .21, iy * .37) - .5) * .5;
    return t > .75 ? rgb(255, 214, 110) : t > .45 ? (bayerAt(ix, iy) < .5 ? rgb(250, 140, 50) : rgb(255, 180, 80)) : t > .2 ? rgb(214, 74, 34) : rgb(120, 36, 24);
  }
  if (z.h.kind === 'bog') {   // 진창: brown-green shallows with scum and ripple lines
    if (w < .15) return fine < .5 ? rgb(58, 42, 28) : rgb(78, 58, 36);
    const sc = noise(ix * .09, iy * .13);
    if (sc > .64) return bayerAt(ix, iy) < .5 ? rgb(140, 156, 62) : rgb(112, 132, 54);
    return Math.abs(((w * 2.2) % 1) - .5) < .05 ? rgb(130, 120, 84) : bayerAt(ix, iy) < .4 ? rgb(34, 36, 28) : rgb(48, 46, 34);
  }
  if (z.h.kind === 'trap') {   // 함정 발판: an iron plate riveted at the rim, a grid of holes the spikes come out of
    if (w < .1) return rgb(24, 20, 24);
    if (w < .24) return (ix + iy) % 6 < 3 ? rgb(210, 170, 70) : rgb(40, 34, 30);   // hazard stripes round the rim
    const hx = ((ix * .5 + iy) / 4 | 0), hy = ((iy - ix * .5) / 4 | 0), hole = ((ix * .5 + iy) % 4 < 1.2) && ((iy - ix * .5 + 400) % 4 < 1.2);
    return hole ? rgb(14, 12, 16) : bayerAt(ix, iy) < .3 + fine * .2 ? rgb(92, 70, 58) : rgb(116, 90, 72);
  }
  if (z.h.kind === 'rift') {   // 균열: a violet hole into the night, a bright rim
    if (w < .14) return rgb(230, 210, 255);
    if (w < .28) return bayerAt(ix, iy) < .5 ? rgb(150, 100, 230) : rgb(110, 70, 200);
    return fine > .97 ? rgb(255, 255, 255) : fine > .93 ? rgb(190, 170, 255) : rgb(14, 8, 34);
  }
  if (w < .12) return rgb(232, 244, 252);                                                                   // frost rim
  const streak = Math.abs(((ix + iy * .5) % 23) - 11) < 1 && fine < .7;
  return streak ? rgb(240, 250, 255) : bayerAt(ix, iy) < .2 + (noise(ix * .05, iy * .08) - .5) * .5 ? rgb(150, 196, 226) : rgb(176, 214, 238);
}
function groundColor(x, y, ix, iy, i) {
  const fine = hash(ix, iy), d = mapDistFast(x, y), ru = MAP.ruins || MAP.plaza;
  if (d < 0 && MAP.hazards && MAP.hazards.length) { const z = hazardAt(x, y); if (z && z.w > 0) { kinds[i] = KIND_FLOOR; return hazardColor(z, ix, iy, fine); } }
  if (MAP.region >= 2) return canyonGround(x, y, ix, iy, i, d, fine);
  if (MAP.region === 1) {
    const w = Math.max(inPool(x, y), swampWater(x, y, d) * 6);
    if (w > 0) { kinds[i] = KIND_NONE; return murkColor(x, y, ix, iy, w, fine); }
    if (w > -.55) { kinds[i] = KIND_DIRT; return rampOf(MUD)[clamp(Math.floor(1.4 + (fine - .5) * 1.4 + (noise(x * 4, y * 4) - .5) + (w + .55) * 1.2), 0, 3)]; }   // wet black mud round the water
  }
  if (MAP.water) {
    if (onPier(x, y)) {   // planks across the water
      kinds[i] = KIND_FLOOR;
      const plank = Math.floor((x + 100) * 2.2), gap = (x + 100) * 2.2 - plank < .1;
      if (gap) return rgb(70, 52, 40);
      return rampOf(WOOD)[clamp(Math.floor(2 + (hash(plank, 3) - .5) * 1.4 + (noise(x * 8, y * 1.5) - .5) * 1.2 + (bayerAt(ix, iy) - .5) * .6), 1, 4)];
    }
    const wl = waterLine(y);
    if (x < wl) {
      kinds[i] = KIND_NONE;
      const deep = clamp((wl - x) / 6, 0, 1), rip = noise(x * .7, y * 2.6);
      if (rip > .72 && fine > .4) return rgb(...WATER[3]);
      return rgb(...WATER[clamp(Math.floor((1 - deep) * 2.2 + (noise(x * .4, y * .4) - .5) * 1.2 + (bayerAt(ix, iy) - .5) * .7), 0, 2)]);
    }
    if (x < wl + .7) { kinds[i] = KIND_DIRT; return rampOf([150, 130, 96])[clamp(Math.floor(2 + (fine - .5) * 1.5), 1, 4)]; }   // a muddy bank
  }
  const inRuin = ru && Math.hypot(x - ru.x, y - ru.y) < ru.r + (noise(x * .6, y * .6) - .5) * 2.2;
  if (inRuin && d < 0) {
    kinds[i] = KIND_FLOOR;
    const tx = (x + 100) / 2, ty = (y + 100) / 2 + (Math.floor((x + 100) / 2) % 2) * .5;
    const gx = tx - Math.floor(tx), gy = ty - Math.floor(ty);
    if ((gx < .04 || gy < .045) && fine > .12) return rgb(...GROUT);
    if (noise(x * 1.3, y * 1.3) > .74) { kinds[i] = KIND_GRASS; return rgb(...GRASS[1 + (fine > .5 ? 1 : 0)]); } // moss eating the floor
    const crack = noise(x * 3, y * 3) > .78 && fine > .5;
    if (crack) return rgb(...GROUT);
    const tile = hash(Math.floor(tx) * 3.1, Math.floor(ty) * 7.7);
    const v = .45 + (tile - .5) * .5 + (noise(x * .8, y * .8) - .5) * .4;
    return rgb(...STONE_TONES[clamp(Math.floor(v * 4 + (bayerAt(ix, iy) - .5) * .6), 0, 3)]);
  }
  const onPath = d < 0 && pathDistFast(x, y) < 1.05 + noise(x * 2, y * 2) * .5;
  if (d < 0 && (onPath || noise(x * .5 + 3, y * .5) > .66 + noise(x * 2.2, y * 2.2) * .12)) {
    kinds[i] = KIND_DIRT;
    const ramp = rampOf(MAP.region === 1 ? MUD : DIRT);
    if (MAP.region === 1 && noise(x * 1.7 + 11, y * 1.7) > .72) return rampOf(MURK[2])[fine > .8 ? 4 : 2];   // puddles on the trail
    if (fine > .975) return ramp[4];
    return ramp[clamp(Math.floor(1.5 + (.25 + noise(x * 3, y * 3) * .6) * 2.4 + (bayerAt(ix, iy) - .5) * .9), 1, 4)];
  }
  kinds[i] = KIND_GRASS;
  // open ground is brighter; the forest floor darkens the deeper in it goes
  const shade = d < 0 ? 0 : -clamp(d / 3, 0, 1.3);
  const t = noise(x * .9, y * .9) * 1.15 + (fine - .5) * .55 - .1 + (noise(x * .12 + 40, y * .12) - .5) * .5 + shade;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}
// would something tall here stand in front of ground you can walk on?
// spots that must never sit behind a big plant: chests and the signposts at the ways out
let mustSee = [];
function hidesWalkable(x, y, height, wide = 2.4) {
  const u = (x - y) / R2, v = (x + y) / R2;
  for (const m of mustSee) { const du = m.u - u, dv = v - m.v; if (Math.abs(du) < wide + .6 && dv > -.8 && dv < height * 1.75 + .8) return true; }
  for (let du = -wide; du <= wide; du += .8) for (let dv = -.5; dv <= height * 1.75; dv += .7) {
    const qu = u + du, qv = v - dv, qx = (qu + qv) / R2, qy = (qv - qu) / R2;
    if (blockedBy(qx, qy) < .2) return true;
  }
  return false;
}
/* ---------- 붉은 협곡: orange cliffs, a dry riverbed, dead thorn bushes ---------- */
const GRASS_CANYON = [[72, 42, 34], [110, 62, 42], [150, 88, 54], [186, 120, 70], [214, 160, 104]];
const SAND = [222, 178, 120], ROCK_RED = [[96, 46, 36], [138, 70, 46], [176, 98, 58], [210, 140, 86], [232, 186, 128]];
const FERN_CANYON = [[86, 64, 40], [120, 90, 52], [156, 120, 64], [190, 152, 84]];
const BROAD_CANYON = [[90, 70, 44], [124, 96, 56], [160, 126, 70]];
const SCRUB = [[78, 70, 40], [116, 104, 52], [160, 140, 70]], THORN = [96, 66, 48], EMBER_C = [255, 150, 60];
/* ---------- 서리 고원: the canyon's rock under snow, blue ice in the cracks, a white sky falling ---------- */
const ROCK_CANYON = ROCK_RED.map(c => c.slice()), SAND_CANYON = SAND.slice(), SCRUB_CANYON = SCRUB.map(c => c.slice());
const ROCK_FROST = [[52, 64, 86], [84, 102, 130], [124, 146, 172], [176, 196, 216], [226, 236, 246]];
const SAND_FROST = [214, 226, 238], SCRUB_FROST = [[60, 78, 76], [88, 112, 104], [196, 214, 226]];
const GRASS_FROST = [[70, 86, 104], [110, 128, 148], [156, 174, 192], [196, 210, 224], [232, 240, 248]];
const REGION_LOOK = {
  3: { rock: ROCK_FROST, sand: SAND_FROST, thorn: [70, 84, 104], scrub: SCRUB_FROST, grass: GRASS_FROST, sky: 'snow' },
  4: { rock: [[40, 38, 52], [66, 64, 82], [98, 96, 114], [138, 136, 152], [188, 186, 200]], sand: [150, 146, 140], thorn: [70, 66, 70], scrub: [[56, 66, 54], [80, 92, 68], [116, 126, 94]],
       grass: [[46, 50, 56], [70, 74, 80], [98, 102, 106], [128, 132, 136], [166, 168, 172]], sky: 'storm' },
  5: { rock: [[20, 18, 22], [40, 36, 40], [66, 58, 60], [100, 86, 80], [150, 120, 100]], sand: [96, 76, 66], thorn: [50, 40, 40], scrub: [[90, 40, 30], [170, 74, 40], [250, 150, 60]],
       grass: [[30, 28, 30], [50, 46, 48], [74, 68, 66], [100, 92, 88], [130, 120, 112]], sky: 'ash' },
  6: { rock: [[56, 60, 90], [86, 92, 130], [124, 132, 170], [170, 178, 210], [220, 226, 244]], sand: [204, 200, 182], thorn: [80, 84, 110], scrub: [[70, 90, 110], [100, 130, 150], [180, 210, 230]],
       grass: [[90, 96, 130], [120, 128, 160], [150, 160, 190], [184, 192, 220], [220, 226, 244]], sky: 'storm' },
  // 프롤로그 동굴: wet slate-grey stone, a dark gravel floor, no grass at all; the torch warms it in darkPass
  cave: { rock: [[18, 18, 22], [36, 36, 42], [58, 56, 62], [88, 86, 92], [132, 130, 134]], sand: [92, 84, 76], thorn: [60, 56, 54], scrub: [[40, 40, 44], [60, 60, 64], [90, 90, 96]],
       grass: [[24, 24, 28], [36, 36, 40], [50, 48, 52], [66, 62, 64], [86, 82, 82]] },
  7: { rock: [[14, 10, 30], [30, 22, 60], [56, 40, 100], [96, 70, 150], [160, 130, 220]], sand: [110, 96, 170], thorn: [60, 46, 100], scrub: [[60, 40, 110], [120, 90, 200], [240, 220, 255]],
       grass: [[10, 8, 24], [22, 18, 46], [36, 30, 70], [56, 48, 100], [90, 80, 150]], sky: 'stars' },
};
// the sky over each region (기획: 냉기는 눈, 불은 재와 불똥, 번개는 가끔 화면이 번쩍)
function drawSky() {
  const k = (REGION_LOOK[MAP.region] || {}).sky;
  if (k === 'snow') drawSnow(); else if (k === 'ash') { drawEmbers(); drawAsh(); } else if (k === 'storm') drawStorm(); else if (k === 'stars') drawStars();
}
function drawAshDark() {
  const k = G.ashDark || 0; if (k <= .02 || !G.player) return;
  G.ashDark = Math.max(0, k - .012);
  const q = project(G.player.x, G.player.y, 1), R0 = (1.25 - k * .7) * Math.min(W, H) * .5;
  const dark = rgb(26, 22, 24), R2 = R0 * R0, k2 = 2 * k / R0;
  for (let iy = 0; iy < H; iy += 1) {   // 성능: skip the clear disc in each row, squared distances, no per-pixel hypot inside it
    const dy = iy - q.sy, dy2 = dy * dy, half = dy2 < R2 ? Math.sqrt(R2 - dy2) : -1, cx0 = q.sx - half, cx1 = q.sx + half, row = iy * W;
    for (let ix = (iy & 1); ix < W; ix += 2) {
      if (half >= 0 && ix >= cx0 && ix <= cx1) { ix = (Math.floor(cx1) + 1) | 0; ix += (ix & 1) !== (iy & 1) ? 1 : 0; ix -= 2; continue; }
      const dx = ix - q.sx, over = Math.sqrt(dx * dx + dy2) - R0;
      if (bayerAt(ix, iy) < Math.min(.85, over * k2)) pix[row + ix] = dark;
    }
  }
}
function drawAsh() {
  if (STILL) return;
  const t = G.time, pts = [];
  for (let k = 0; k < 60; k++) { const x = ((hash(k, 7) * W + Math.sin(t * .5 + k) * 12 + t * 3) % W + W) % W, y = ((hash(k, 8) * H + t * (6 + hash(k, 9) * 8)) % H + H) % H; pts.push([x | 0, y | 0]); }
  drawDots(pts, rgb(120, 112, 110));
}
function drawStorm() {
  if (STILL) return;
  const t = G.time, pts = [];
  for (let k = 0; k < 80; k++) { const x = ((hash(k, 2) * W - t * 30) % W + W) % W, y = ((hash(k, 3) * H + t * (160 + hash(k, 4) * 80)) % H + H) % H; pts.push([x | 0, y | 0], [(x | 0) - 1, (y | 0) - 2]); }
  drawDots(pts, rgb(150, 160, 190));
  const f = (t * .23) % 1, flash = f < .02 || (f > .05 && f < .06);   // a lightning flash every few seconds
  if (flash && G.player) { for (let i = 0; i < pix.length; i += 3) tint(i, 1.25, 1.25, 1.35); }
}
function drawStars() {
  if (STILL) return;
  const t = G.time, dim = [], hot = [];
  for (let k = 0; k < 90; k++) {
    const x = ((hash(k, 2) * W + Math.sin(t * .2 + k) * 6) % W + W) % W, y = ((hash(k, 3) * H - t * (2 + hash(k, 5) * 3)) % H + H) % H, tw = Math.sin(t * 3 + k * 1.7);
    (tw > .6 ? hot : dim).push([x | 0, y | 0]);
    if (tw > .9) hot.push([(x | 0) + 1, y | 0], [(x | 0) - 1, y | 0], [x | 0, (y | 0) + 1], [x | 0, (y | 0) - 1]);
  }
  drawDots(dim, rgb(140, 120, 220)); drawDots(hot, rgb(255, 245, 255));
}
function drawSnow() {
  if (STILL) return;
  const t = G.time, pts = [], big = [];
  for (let k = 0; k < 70; k++) {
    const sp = 10 + hash(k, 1) * 14, x = ((hash(k, 2) * W + Math.sin(t * .9 + k) * 8 - t * 4) % W + W) % W;
    const y = ((hash(k, 3) * H + t * sp) % H + H) % H;
    (hash(k, 4) < .3 ? big : pts).push([x | 0, y | 0]);
  }
  drawDots(pts, rgb(210, 224, 240)); drawDots(big, rgb(250, 252, 255));
  for (const [x, y] of big) drawDots([[x + 1, y]], rgb(250, 252, 255));
}
// the cliff faces: layered rock, every band its own tone
const strata = z => ROCK_RED[clamp(1 + Math.floor((Math.sin(z * 3.1) + Math.sin(z * 7.3 + 1)) * .9 + 1.2), 0, 4)];
function canyonGround(x, y, ix, iy, i, d, fine) {
  if (d >= 0) {   // outside the open ground: bare red rock with a few cracks
    kinds[i] = KIND_NONE;
    const n = noise(x * .35, y * .35), crack = noise(x * 2.6 + 4, y * 2.6) > .8 && fine > .35;
    if (crack) return rgb(...ROCK_RED[0]);
    // 자갈: little pale pebbles, each with a dark pixel of shadow under it
    const gx = x * 3.2, gy = y * 3.2, cx = Math.floor(gx), cy = Math.floor(gy), hp = hash(cx, cy + 77);
    if (hp > .86) { const px0 = cx + .3 + hash(cy, cx) * .4, py0 = cy + .3 + hash(cx + 9, cy) * .4, dd = Math.hypot(gx - px0, gy - py0);
      if (dd < .16) return rgb(...(hp > .95 ? SAND : ROCK_RED[4] || ROCK_RED[3]));
      if (dd < .24 && gy > py0) return rgb(...ROCK_RED[0]); }
    // 퇴적 띠: faint sediment bands sweeping across the flats
    const band = Math.sin((x + y * .6) * .9 + noise(x * .2, y * .2) * 5);
    if (band > .975 && noise(x * .15 + 60, y * .15) > .55 && ((ix + iy) & 1)) return rgb(...ROCK_RED[3]);
    // 마른 풀: a few dry straw blades in the cracks
    if (!MAP.cave && noise(x * 1.7 + 30, y * 1.7) > .78 && fine > .7 && (iy & 1)) return rgb(196, 160, 96);
    return rgb(...ROCK_RED[clamp(Math.floor(1 + n * 2.2 - clamp(d / 4, 0, 1) + (bayerAt(ix, iy) - .5) * .8 + (fine - .5) * .5), 0, 3)]);
  }
  if (MAP.cave) return caveFloor(x, y, ix, iy, i, d, fine);
  const onPath = pathDistFast(x, y) < 1.3 + noise(x * 2, y * 2) * .7;
  if (onPath || noise(x * .5 + 3, y * .5) > .7) {   // the dry riverbed: pale sand, mud cracked into plates
    kinds[i] = KIND_DIRT;
    const ramp = rampOf(SAND);
    const cx = x * 1.4 + noise(x * 2, y * 2) * .6, cy = y * 1.4 + noise(y * 2 + 9, x * 2) * .6;
    if (Math.min(cx - Math.floor(cx), cy - Math.floor(cy)) < .06 && onPath) return ramp[1];
    if (fine > .985) return ramp[4];
    return ramp[clamp(Math.floor(2 + (noise(x * 3, y * 3) - .5) * 1.6 + (bayerAt(ix, iy) - .5) * .9), 1, 4)];
  }
  kinds[i] = KIND_GRASS;   // dusty scrub between the stones
  const shade = -clamp((d + 1.2) / 2.5, 0, .8);
  const t = noise(x * .9, y * .9) * 1.1 + (fine - .5) * .55 + (noise(x * .12 + 40, y * .12) - .5) * .5 + shade * .5;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}
// a sandstone spire: stacked blocks, each a little narrower, banded like the cliffs
// 동굴 바닥: dark wet gravel, flat slabs of bedrock, and shallow puddles that catch the torchlight
function caveFloor(x, y, ix, iy, i, d, fine) {
  kinds[i] = KIND_DIRT;
  const pud = noise(x * .45 + 17, y * .45 - 9) + (noise(x * 2.2, y * 2.2) - .5) * .12;
  if (pud > .7 && d < -.6) {   // 물웅덩이: black water, a lighter rim, a few glints
    kinds[i] = KIND_NONE;
    if (pud < .715) return rgb(70, 72, 76);
    if (noise(x * .9, y * 3.4) > .76 && fine > .6) return rgb(150, 160, 172);
    return rgb(...(bayerAt(ix, iy) < (pud - .7) * 4 ? [14, 18, 24] : [26, 32, 40]));
  }
  const slab = noise(x * .8 + 40, y * .8);
  if (slab > .66) {   // 암반: smooth flat bedrock with a dark seam round it
    if (slab < .675) return rgb(26, 26, 30);
    return rampOf(ROCK_RED[2])[clamp(Math.floor(2 + (noise(x * 3, y * 3) - .5) * 1.2 + (bayerAt(ix, iy) - .5) * .7), 1, 3)];
  }
  if (fine > .965) return rgb(...ROCK_RED[3]);   // 자갈 반짝임
  const t = noise(x * 1.3, y * 1.3) * 1.1 + (fine - .5) * .6 + (bayerAt(ix, iy) - .5) * .5 - clamp((d + 1.5) / 3, 0, .6);
  return rgb(...GRASS[clamp(Math.floor(t * 3.6), 0, 4)]);
}
// 동굴 벽: heaped wet boulders, a lip of rock overhanging the floor with stalactites under it, a sheen of water running down
const CAVE_WET = [96, 112, 130];
function growCaveRock(x, y, sc, seed, ga) {
  const g = ga != null ? ga : Math.atan2(-(mapDistFast(x, y + .6) - mapDistFast(x, y - .6)), -(mapDistFast(x + .6, y) - mapDistFast(x - .6, y)));   // toward the open floor
  const gx = Math.cos(g), gy = Math.sin(g), n = 4 + Math.floor(hash(seed, 1) * 3), H = (1.6 + hash(seed, 2) * 1.6) * sc;
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k + 3) * 6.283, d = (.3 + hash(k, seed) * .7) * sc, r = (.7 + hash(seed, k + 9) * .5) * sc, z = H * (k / n) * .8 + r * .4;
    sphere(x + Math.cos(a) * d - gx * z * .15, y + Math.sin(a) * d - gy * z * .15, z, r, ROCK_RED[1 + (k % 2)], 'rough');
  }
  // 젖은 막: a thin film of water down the face toward the light
  for (let z = .15; z < H * .8; z += .14) { const w = Math.sin(z * 7 + seed) * .12; sphere(x + gx * .75 * sc + w * gy, y + gy * .75 * sc - w * gx, z, .07 * sc, CAVE_WET, 'gloss'); }
  // 처마와 종유석: an overhang at the top, icicle-like stone teeth hanging off its edge
  const lx = x + gx * .55 * sc, ly = y + gy * .55 * sc, lz = H;
  sphere(lx, ly, lz, .55 * sc, ROCK_RED[2], 'rough');
  for (let k = 0; k < 4; k++) {
    const o = (k - 1.5) * .28 * sc, tx = lx + gx * .25 * sc - gy * o, ty = ly + gy * .25 * sc + gx * o, L = (.35 + hash(seed, k + 20) * .6) * sc;
    capsule([tx, ty, lz - .2 * sc], [tx, ty, lz - .2 * sc - L], .11 * sc, .015, () => k & 1 ? ROCK_RED[3] : ROCK_RED[2], 'gloss');
  }
  for (let z = .4; z < H; z += .5) castShadow(x, y, z, .9 * sc);
}
// 석순: a ringed cone of dripstone, wet at the tip; tall ones reach the roof and become columns
function growStalagmite(x, y, h, r, seed, column) {
  const segs = Math.max(3, Math.round(h * 3));
  for (let k = 0; k < segs; k++) {
    const z0 = h * k / segs, z1 = h * (k + 1) / segs, r0 = r * (1 - k / segs * .85), r1 = r * (1 - (k + 1) / segs * .85), wob = (hash(seed, k) - .5) * .06;
    capsule([x + wob, y, z0], [x - wob, y, z1], r0 * (1.05 + (k & 1) * .06), r1, () => ROCK_RED[1 + ((k + seed) % 3 === 0 ? 2 : 1)], 'rough');
  }
  sphere(x, y, h, Math.max(.04, r * .18), CAVE_WET, 'gloss');
  if (column) {   // 돌기둥: the roof's stalactite meets it halfway
    capsule([x, y, h + .2], [x, y, 4.6], r * .25, r * 1.1, () => ROCK_RED[2], 'rough');
    sphere(x, y, h + .1, r * .3, ROCK_RED[3], 'rough');
  }
  for (let z = .3; z < h; z += .5) castShadow(x, y, z, r * .8);
}
function decorateCave(lo, hi, inView) {
  // 1. 벽: boulder heaps and columns where the floor gives way to rock
  for (let gx = lo; gx <= hi; gx += 2.6) for (let gy = lo; gy <= hi; gy += 2.6) {
    const x = gx + (hash(gx, gy + 1) - .5) * 1.6, y = gy + (hash(gy + 1, gx) - .5) * 1.6;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 17 + y * 5) | 0;
    if (d < 1.4 || d > 7) continue;
    const sc = .8 + hash(x, y) * .5;
    if (hidesWalkable(x, y, 3.4 * sc, 1.8 * sc)) { if (!hidesWalkable(x, y, 1.2, 1)) growCaveRock(x, y, sc * .45, seed); continue; }
    if (d > 2.6 && hash(seed, 31) < .22 && !hidesWalkable(x, y, 4.8, 1.2)) growStalagmite(x, y, 1.6 + hash(seed, 32), .55, seed, true);
    else growCaveRock(x, y, sc, seed);
    OBSTACLES.push({ kind: 'none', x, y, r: .9 * sc });
  }
  // 2. 가장자리: stalagmites in clumps along the edge of the floor, loose stones, a few bones
  for (let gx = lo; gx <= hi; gx += 1.5) for (let gy = lo; gy <= hi; gy += 1.5) {
    const x = gx + (hash(gx, gy) - .5) * 1.2, y = gy + (hash(gy, gx) - .5) * 1.2;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 13 + y * 7) | 0, roll = hash(x * 3.3, y * 1.7);
    if (d < .5) {
      if (d < -1 && roll < .03) sphere(x, y, .06, .12, ROCK_RED[3], 'rough');
      else if (d < -1.5 && roll > .985) { capsule([x - .25, y, .05], [x + .25, y + .1, .05], .05, .05, () => [196, 186, 160], 'solid'); sphere(x - .28, y, .07, .08, [206, 196, 170], 'solid'); }   // 뼈 한 토막
      continue;
    }
    if (d > 2.2 || OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .4)) continue;
    const small = hidesWalkable(x, y, 1.4, 1);
    if (roll < .45) { const n = 1 + Math.floor(hash(seed, 2) * 3);
      for (let k = 0; k < n; k++) { const a = hash(seed, k + 4) * 6.283, dd = k ? .25 + hash(k, seed) * .2 : 0, h = (small ? .3 : .6 + hash(seed, k + 7) * 1.1) * (k ? .6 : 1);
        growStalagmite(x + Math.cos(a) * dd, y + Math.sin(a) * dd, h, (small ? .12 : .2) + h * .08, seed + k, false); } }
    else if (roll < .75) { const r = (small ? .22 : .35) + hash(y, x) * .25; sphere(x, y, r * .5, r, ROCK_RED[2], 'rough'); sphere(x + r * .3, y - r * .3, r * .9, r * .3, CAVE_WET, 'gloss'); castShadow(x, y, r * .6, r * .9); }
  }
}
// 물방울: drops fall from the dark roof near you, ring out on the floor with a plink and an echo
function drawCaveDrips(dt) {
  const p = G.player; if (!p) return;
  const D = G.drips || (G.drips = []);
  if (!STILL && Math.random() < dt * 1.6) {
    for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = 1.5 + Math.random() * 6, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (mapDistFast(x, y) < .3) { D.push({ x, y, z: 4.2, vz: 0, t: 0 }); break; } }
  }
  const fall = [], ring = [];
  for (const d of D) {
    if (d.z > 0) { d.vz -= 16 * dt; d.z = Math.max(0, d.z + d.vz * dt);
      for (let k = 0; k < 3; k++) { const q = project(d.x, d.y, d.z + k * .08); fall.push([q.sx | 0, q.sy | 0]); }
      if (d.z === 0) { d.t = 0; const dist = Math.hypot(d.x - p.x, d.y - p.y); sound('drip', clamp(1.1 - dist / 8, .15, 1)); } }
    else { d.t += dt; const R = .08 + d.t * .6;
      for (let a = 0; a < 6.283; a += .6) { const q = project(d.x + Math.cos(a) * R, d.y + Math.sin(a) * R * .9, .02); if (bayerAt(q.sx | 0, q.sy | 0) < 1 - d.t * 1.6) ring.push([q.sx | 0, q.sy | 0]); }
      if (d.t < .18) for (let k = 0; k < 3; k++) { const a = k * 2.1 + d.x, q = project(d.x + Math.cos(a) * d.t * 1.2, d.y + Math.sin(a) * d.t * 1.2, Math.sin(d.t / .18 * Math.PI) * .25); fall.push([q.sx | 0, q.sy | 0]); } }
  }
  G.drips = D.filter(d => d.z > 0 || d.t < .6);
  drawDots(fall, rgb(200, 220, 236)); drawDots(ring, rgb(96, 110, 124));
}
function growSpire(x, y, scale, seed) {
  if (MAP.region === 3) { growFrostCrag(x, y, scale, seed); return; }
  if (MAP.region === 4) { growRuinWall(x, y, scale, seed); return; }
  if (MAP.region === 6) { growStormSpire(x, y, scale, seed); return; }
  if (MAP.region === 7) { growStarShards(x, y, scale, seed); return; }
  if ([2, 5].includes(ZONES[MAP.zone] ? ZONES[MAP.zone].region || 0 : 2)) { // 후두: wind-carved sandstone (성채·첨탑·틈은 쌓은 돌덩이 그대로) — a banded column that pinches at the neck, a darker cap stone, rubble at its foot
    const w = (.8 + hash(seed, 1) * .45) * scale, H = (2.6 + hash(seed, 2) * 2.2) * scale, lean = [(hash(seed, 3) - .5) * .4 * scale, (hash(seed, 4) - .5) * .4 * scale];
    const col = z => strata(z + seed * .1), segs = 3 + Math.floor(hash(seed, 5) * 2);
    let z0 = 0, r0 = w;
    for (let k = 0; k < segs; k++) {   // each tier bulges then pinches: rounded, uneven, never a box
      const z1 = H * (k + 1) / segs, pinch = k === segs - 1 ? .55 : .72 + hash(seed, k + 6) * .2, r1 = w * pinch * (1 - k * .08);
      const ox = lean[0] * z1 / H, oy = lean[1] * z1 / H, px = lean[0] * z0 / H, py = lean[1] * z0 / H;
      capsule([x + px, y + py, z0], [x + (px + ox) / 2, y + (py + oy) / 2, (z0 + z1) / 2], r0, r0 * (1.02 + hash(seed, k + 12) * .08), col, 'rough');
      capsule([x + (px + ox) / 2, y + (py + oy) / 2, (z0 + z1) / 2], [x + ox, y + oy, z1], r0 * 1.05, r1, col, 'rough');
      z0 = z1; r0 = r1 * 1.1;
    }
    // the cap stone: harder, darker rock that kept the column standing
    const cx = x + lean[0], cy = y + lean[1], cw = w * (.75 + hash(seed, 20) * .35);
    obb([cx, cy, H + .18 * scale], [cw, 0, 0], [0, cw * .8, 0], [0, 0, .2 * scale], ROCK_RED[1], 'plate', true);
    sphere(cx + cw * .2, cy - cw * .1, H + .38 * scale, cw * .55, ROCK_RED[2], 'rough');
    for (let k = 0; k < 4; k++) { const a = hash(seed, k + 30) * 6.283, d = w * (1.1 + hash(k, seed) * .5); sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, .1 * scale, (.15 + hash(seed, k + 34) * .15) * scale, ROCK_RED[1 + (k & 1)], 'rough'); }
    castShadow(x, y, H, w * 1.1);
    return;
  }
  let w = (.9 + hash(seed, 1) * .5) * scale, z = 0;
  const n = 3 + Math.floor(hash(seed, 2) * 3);
  for (let k = 0; k < n; k++) {
    const h = (.7 + hash(seed, k + 3) * .6) * scale, ox = (hash(seed, k + 9) - .5) * .25 * scale, oy = (hash(seed, k + 19) - .5) * .25 * scale;
    box(x - w + ox, y - w + oy, z, x + w + ox, y + w + oy, z + h, strata(z + seed * .1), seed + k);
    castShadow(x, y, z + h, w * 1.2);
    z += h; w *= .78 + hash(seed, k + 29) * .12;
  }
  if (hash(seed, 40) < .6) sphere(x, y, z + .15 * scale, w * 1.1, ROCK_RED[3], 'rough');   // a balanced cap stone
}
// 서리 고원 바위: a crag of tilted granite slabs instead of stacked crates — drifts of snow on the up-facing tops,
// cracks of blue ice between the slabs, icicles under the overhangs, a skirt of drift snow round the foot
function growFrostCrag(x, y, scale, seed) {
  const GR = [[78, 86, 104], [98, 108, 126], [122, 132, 150]], SNOW = [236, 242, 250], ICE = [160, 204, 236];
  const n = 3 + Math.floor(hash(seed, 2) * 3);
  let top = 0;
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k + 3) * 6.283, d = k ? (.35 + hash(seed, k + 7) * .45) * scale : 0, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
    const h = (k ? 1 + hash(seed, k + 11) * 1.4 : 2.2 + hash(seed, 13) * 1.4) * scale, w = (.35 + hash(seed, k + 17) * .3) * scale, dp = w * (.6 + hash(k, seed) * .4);
    const yaw = hash(seed, k + 23) * 3.14, tx = (hash(seed, k + 29) - .5) * .5, ty = (hash(seed, k + 31) - .5) * .5;   // a slab leaning a little
    const A = [Math.cos(yaw) * w, Math.sin(yaw) * w, 0], B = [-Math.sin(yaw) * dp, Math.cos(yaw) * dp, 0], H = [tx * h * .5, ty * h * .5, h / 2];
    obb([cx + tx * h * .25, cy + ty * h * .25, h / 2], A, B, H, GR[(k + Math.floor(hash(seed, k) * 3)) % 3], 'plate');
    // snow lies on the top of each slab, a little lump spilling over one edge
    const sx = cx + tx * h * .5, sy = cy + ty * h * .5;
    obb([sx, sy, h + .04 * scale], [A[0] * 1.02, A[1] * 1.02, 0], [B[0] * 1.02, B[1] * 1.02, 0], [0, 0, .07 * scale], SNOW, 'cloth');
    sphere(sx + A[0] * .5, sy + A[1] * .5, h + .05 * scale, .16 * scale, SNOW, 'fur');
    if (hash(seed, k + 37) < .55) for (let j = 0; j < 3; j++) {   // icicles hanging from the slab's lip
      const u = (j - 1) * .5, ix = cx + B[0] * 1.05 + A[0] * u, iy = cy + B[1] * 1.05 + A[1] * u, iz = h * (.55 + hash(seed, j + k * 5) * .3);
      capsule([ix, iy, iz], [ix, iy, iz - (.18 + hash(j, seed + k) * .22) * scale], .035 * scale, .005, () => ICE, 'ice');
    }
    if (k && hash(seed, k + 41) < .5) capsule([cx, cy, .05], [(cx + x) / 2, (cy + y) / 2, h * .4], .06 * scale, .03 * scale, () => ICE, 'ice');   // a vein of blue ice in the crack
    top = Math.max(top, h);
  }
  for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283 + hash(seed, j + 51), r = (.7 + hash(seed, j + 53) * .4) * scale; sphere(x + Math.cos(a) * r, y + Math.sin(a) * r, .04, (.22 + hash(j, seed) * .15) * scale, SNOW, 'fur'); }
  castShadow(x, y, top, .9 * scale);
}
// 무너진 성채: a stretch of broken curtain wall — dressed stone in courses, the top bitten away unevenly,
// sometimes a stub of tower or half an arch, fallen blocks and moss at the foot
function growRuinWall(x, y, scale, seed) {
  const ST_C = [[104, 100, 108], [124, 120, 126], [144, 140, 144]], MOSS_C = [92, 112, 70];
  const yaw = hash(seed, 1) * 3.14, ux = Math.cos(yaw), uy = Math.sin(yaw), vx = -uy, vy = ux;
  const len = Math.round(3 + hash(seed, 2) * 4), bw = .55 * scale, bh = .42 * scale, th = .32 * scale, base = 3 + Math.floor(hash(seed, 3) * 4);
  const tower = hash(seed, 4) < .35, arch = !tower && hash(seed, 5) < .4;
  for (let i = 0; i < len; i++) {
    const rows = Math.max(1, base - Math.floor(Math.abs(i - len * .4) * (.6 + hash(seed, i + 7))) + (hash(i, seed) < .3 ? -1 : 0));
    for (let r = 0; r < rows; r++) {
      if (arch && r < 3 && i >= Math.floor(len / 2) - 1 && i <= Math.floor(len / 2)) continue;   // the gap under an arch
      const off = (r & 1) * .5, s = (i - len / 2 + off) * bw * 2, cx = x + ux * s, cy = y + uy * s, cz = bh * (r + .5);
      const j = (hash(i * 7 + r, seed) - .5) * .06 * scale;   // stones not quite square any more
      obb([cx + vx * j, cy + vy * j, cz], [ux * bw * .96, uy * bw * .96, 0], [vx * th, vy * th, 0], [0, 0, bh * .47], ST_C[Math.floor(hash(r, i + seed) * 3)], 'plate');
      if (r === rows - 1 && hash(i, r + seed) < .5) sphere(cx, cy, cz + bh * .5, .14 * scale, MOSS_C, 'fur');
    }
  }
  if (arch) { const m = Math.floor(len / 2) - .5, s = (m - len / 2) * bw * 2, cx = x + ux * s, cy = y + uy * s;
    for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI, rr = bw * 1.1; obb([cx + ux * Math.cos(a) * rr, cy + uy * Math.cos(a) * rr, bh * 2.6 + Math.sin(a) * rr], [ux * .14 * scale, uy * .14 * scale, 0], [vx * th, vy * th, 0], [0, 0, .12 * scale], ST_C[2], 'plate'); } }
  if (tower) { const s = (len / 2 - .2) * bw * 2, cx = x + ux * s, cy = y + uy * s, H = bh * (base + 2 + hash(seed, 9) * 3);
    capsule([cx, cy, 0], [cx, cy, H], .75 * scale, .7 * scale, z => ST_C[Math.floor(z / bh) % 3], 'plate');
    for (let k = 0; k < 6; k++) if (hash(k, seed + 3) < .65) { const a = k / 6 * 6.283; obb([cx + Math.cos(a) * .62 * scale, cy + Math.sin(a) * .62 * scale, H + .15 * scale], [.14 * scale, 0, 0], [0, .14 * scale, 0], [0, 0, .15 * scale], ST_C[1], 'plate'); } }
  for (let k = 0; k < 4; k++) {   // blocks that came down, half sunk and tilted
    const a = hash(seed, k + 20) * 6.283, d = (.9 + hash(k, seed + 2) * 1.2) * scale, fx = x + Math.cos(a) * d + vx * .6 * scale, fy = y + Math.sin(a) * d + vy * .6 * scale, t = hash(seed, k + 30) * 1.2;
    obb([fx, fy, bh * .3], [Math.cos(t) * bw * .8, Math.sin(t) * bw * .8, .08], [-Math.sin(t) * th, Math.cos(t) * th, 0], [0, -.05, bh * .4], ST_C[k % 3], 'plate');
  }
  castShadow(x, y, bh * base, len * bw * .6);
}
// 폭풍 첨탑: a tall dark basalt needle of hexagonal columns, scorched black where lightning has struck,
// an iron rod with copper coil on top, blue glow in the cracks; sometimes a small rod staked in the ground nearby
function growStormSpire(x, y, scale, seed) {
  const BAS = [[58, 62, 78], [74, 80, 98], [92, 100, 120]], SCORCH = [34, 32, 40], GLOW = [150, 210, 255], IRON = [80, 84, 92], COPPER = [196, 120, 70];
  const n = 3 + Math.floor(hash(seed, 1) * 4); let top = 0, tx = x, ty = y;
  for (let k = 0; k < n; k++) {   // a bundle of six-sided columns, the middle one tallest
    const a = k / n * 6.283 + hash(seed, k + 2), d = k ? (.32 + hash(seed, k + 3) * .2) * scale : 0, cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
    const H = (k ? 1.6 + hash(seed, k + 5) * 1.6 : 3.6 + hash(seed, 6) * 1.8) * scale, w = (k ? .2 : .28) * scale;
    for (let s = 0; s < 6; s += 2) { const t = s / 6 * 3.14; obb([cx, cy, H / 2], [Math.cos(t) * w, Math.sin(t) * w, 0], [-Math.sin(t) * w * .58, Math.cos(t) * w * .58, 0], [0, 0, H / 2], BAS[(k + s / 2) % 3], 'plate'); }
    obb([cx, cy, H + .02], [w * .9, 0, 0], [0, w * .9, 0], [0, 0, .03], hash(seed, k + 9) < .5 ? SCORCH : BAS[2], 'plate');   // flat broken top
    if (hash(seed, k + 11) < .6) capsule([cx + w * .9, cy, H * .3], [cx + w * .8, cy + w * .3, H * .7], .02, .015, () => GLOW, 'gloss');   // glowing crack
    if (H > top) { top = H; tx = cx; ty = cy; }
  }
  // the lightning rod: iron shaft, copper coil, a bright tip
  capsule([tx, ty, top], [tx, ty, top + 1.3 * scale], .045 * scale, .025 * scale, () => IRON, 'plate');
  for (let k = 0; k < 4; k++) sphere(tx, ty, top + (.3 + k * .18) * scale, .075 * scale, COPPER, 'gloss');
  sphere(tx, ty, top + 1.35 * scale, .06 * scale, [230, 245, 255], 'gloss');
  if (window.ROD_TIPS) ROD_TIPS.push({ x: tx, y: ty, z: top + 1.35 * scale });
  if (hash(seed, 20) < .5) {   // a little rod staked in the scorched ground beside it, a ring of black glass round its foot
    const a = hash(seed, 21) * 6.283, sx = x + Math.cos(a) * 1.4 * scale, sy = y + Math.sin(a) * 1.4 * scale;
    capsule([sx, sy, 0], [sx, sy, 1.1 * scale], .03 * scale, .02 * scale, () => IRON, 'plate'); sphere(sx, sy, 1.12 * scale, .045 * scale, COPPER, 'gloss');
    for (let j = 0; j < 6; j++) { const b = j / 6 * 6.283; sphere(sx + Math.cos(b) * .35 * scale, sy + Math.sin(b) * .35 * scale, .02, .1 * scale, SCORCH, 'gloss'); }
  }
  for (let k = 0; k < 3; k++) { const a = hash(seed, k + 30) * 6.283, d = (.7 + hash(k, seed) * .5) * scale; sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, .08, .16 * scale, BAS[k % 3], 'rough'); }
  castShadow(x, y, top, .55 * scale);
}
// 별빛 틈: shards of a broken star — violet crystal blades jutting at angles from a dark rock base,
// pale cores, a few small shards hanging in the air above as if gravity forgot them
function growStarShards(x, y, scale, seed) {
  const BASE = [[40, 34, 58], [58, 50, 80]], CR = [[110, 80, 190], [150, 120, 230], [200, 180, 255]], CORE = [240, 230, 255];
  sphere(x, y, .15 * scale, .7 * scale, BASE[0], 'rough'); sphere(x + .3 * scale, y - .2 * scale, .2 * scale, .45 * scale, BASE[1], 'rough');
  const n = 4 + Math.floor(hash(seed, 1) * 4); let top = 0;
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k + 2) * 6.283, tilt = .15 + hash(seed, k + 3) * .55, L = (k ? 1 + hash(seed, k + 4) * 1.6 : 2.6 + hash(seed, 5) * 1.4) * scale, w = (.12 + hash(k, seed) * .1) * scale;
    const bx = x + Math.cos(a) * .25 * scale, by = y + Math.sin(a) * .25 * scale, dx = Math.cos(a) * Math.sin(tilt), dy = Math.sin(a) * Math.sin(tilt), dz = Math.cos(tilt);
    const c = [bx + dx * L / 2, by + dy * L / 2, .2 + dz * L / 2], Hh = [dx * L / 2, dy * L / 2, dz * L / 2], U = [-Math.sin(a) * w, Math.cos(a) * w, 0], V = [dz * Math.cos(a) * w * .7, dz * Math.sin(a) * w * .7, -Math.sin(tilt) * w * .7];
    obb(c, U, V, Hh, CR[k % 3], 'ice');
    capsule([c[0] + Hh[0] * .9, c[1] + Hh[1] * .9, c[2] + Hh[2] * .9], [c[0] + Hh[0] * 1.15, c[1] + Hh[1] * 1.15, c[2] + Hh[2] * 1.15], w * .8, .01, () => CR[2], 'ice');   // pointed tip
    capsule([c[0] - Hh[0] * .5, c[1] - Hh[1] * .5, c[2] - Hh[2] * .5], [c[0] + Hh[0] * .6, c[1] + Hh[1] * .6, c[2] + Hh[2] * .6], w * .25, w * .15, () => CORE, 'gloss');   // the bright core
    top = Math.max(top, c[2] + Hh[2]);
  }
  for (let k = 0; k < 3; k++) { const a = hash(seed, k + 40) * 6.283, d = (.5 + hash(k, seed + 4) * .7) * scale; sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, top + (.4 + k * .35) * scale, (.07 + hash(seed, k + 44) * .06) * scale, CR[2], 'gloss'); }
  castShadow(x, y, top * .7, .6 * scale);
}
function growBoulder(x, y, r, seed) {
  sphere(x, y, r * .55, r, ROCK_RED[hash(seed, 5) < .5 ? 2 : 1], 'rough');
  if (hash(seed, 6) < .5) sphere(x + r * .5, y - r * .3, r * .3, r * .45, ROCK_RED[2], 'rough');
  castShadow(x, y, r * .6, r * .9);
}
// a dead thorn bush: bare twisted twigs, a few dry leaves
function growThornBush(x, y, scale, seed) {
  const n = 6 + Math.floor(hash(seed, 1) * 4);
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283 + hash(seed, k) * .8, len = (.6 + hash(k, seed) * .5) * scale, h = (.5 + hash(seed, k + 4) * .6) * scale;
    const e = [x + Math.cos(a) * len, y + Math.sin(a) * len, h];
    capsule([x, y, .05], e, .05 * scale, .015, () => THORN, 'solid');
    const m = [x + Math.cos(a) * len * .6, y + Math.sin(a) * len * .6, h * .6];
    capsule(m, [m[0] + Math.cos(a + 1) * .25 * scale, m[1] + Math.sin(a + 1) * .25 * scale, m[2] + .2 * scale], .025, .01, () => THORN, 'solid');
    if (hash(k, seed + 3) < .6) sphere(e[0], e[1], e[2], .09 * scale, SCRUB[k % 3], 'rough');
  }
  castShadow(x, y, .4 * scale, .6 * scale);
}
// a squat cactus-like succulent: pale green paddles with orange tips
function growPaddle(x, y, scale, seed) {
  if (MAP.region === 3) { growBoulder(x, y, .3 * scale, seed); return; }
  const n = 2 + Math.floor(hash(seed, 1) * 3);
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k + 2) * 6.283, l = (.35 + hash(k, seed) * .3) * scale;
    const b = [x, y, .25 * scale], t = [x + Math.cos(a) * l, y + Math.sin(a) * l, (.6 + hash(seed, k + 5) * .5) * scale];
    capsule(b, t, .16 * scale, .11 * scale, () => [118, 140, 92], 'solid');
    sphere(t[0], t[1], t[2] + .08 * scale, .05 * scale, [236, 140, 70], 'solid');
  }
  sphere(x, y, .2 * scale, .2 * scale, [96, 120, 80], 'solid');
  castShadow(x, y, .4 * scale, .4 * scale);
}
function decorateCanyon(lo, hi, inView) {
  // 1. spires and tall rock stacks behind the open ground
  for (let gx = lo; gx <= hi; gx += 4.4) for (let gy = lo; gy <= hi; gy += 4.4) {
    const x = gx + (hash(gx, gy + 1) - .5) * 3, y = gy + (hash(gy + 1, gx) - .5) * 3;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y);
    if (d < 2 || d > 9 || hash(x * 1.7, y * 2.9) > .62) continue;
    const sc = 1 + hash(x, y) * .5;
    if (hidesWalkable(x, y, 4.2 * sc, 2.6 * sc) || OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + 2 * sc)) continue;
    growSpire(x, y, sc, (x * 17 + y * 5) | 0);
    OBSTACLES.push({ kind: 'none', x, y, r: 1.2 * sc });
  }
  // 2. boulders, thorn bushes and paddles along the edges; a few pebbles out in the open
  for (let gx = lo; gx <= hi; gx += 1.9) for (let gy = lo; gy <= hi; gy += 1.9) {
    const x = gx + (hash(gx, gy) - .5) * 1.5, y = gy + (hash(gy, gx) - .5) * 1.5;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 13 + y * 7) | 0, roll = hash(x * 3.3, y * 1.7);
    if (d < .7) {
      if (d < -1 && hash(x * 5.1, y * 2.3) < .05) sphere(x, y, .08, .14, ROCK_RED[2], 'rough');
      else if (d < -1 && hash(x * 2.1, y * 6.3) < .03) growPaddle(x, y, .6, seed);
      continue;
    }
    if (OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
    if (d > 1.8) { if (roll < .025) growBoulder(x, y, .35, seed); continue; }
    swayOn = false;
    const big = !hidesWalkable(x, y, 1.6);
    if (roll < .32) growBoulder(x, y, (big ? .45 : .28) + hash(y, x) * .3, seed);
    else if (roll < .55) growThornBush(x, y, big ? 1.2 : .7, seed);
    else if (roll < .66) growPaddle(x, y, big ? 1.1 : .7, seed);
    else if (roll < .78 && big && !hidesWalkable(x, y, 2.4)) growSpire(x, y, .55 + hash(x, y) * .2, seed);
    else if (roll < .9) growBoulder(x, y, .3 + hash(y, x) * .2, seed);
  }
  swayOn = true;
}
// floating embers over the canyon: a few sparks drift up through the whole view
function drawEmbers() {
  if (STILL) return;
  const t = G.time, pts = [], hot = [];
  for (let k = 0; k < 46; k++) {
    const sp = 14 + hash(k, 1) * 18, x = ((hash(k, 2) * W + Math.sin(t * .7 + k) * 10 + t * 6) % W + W) % W;
    const y = ((hash(k, 3) * H - t * sp) % H + H) % H;
    (hash(k, 4) < .35 ? hot : pts).push([x | 0, y | 0]);
  }
  drawDots(pts, rgb(220, 110, 50)); drawDots(hot, rgb(255, 200, 110));
}
// 붉은 협곡 발견 장소: a giant's bones, an abandoned ore cart, the raiders' watchtower
const BONE_C = [228, 214, 186], CART_C = [104, 76, 56], ORE_C = [214, 120, 60];
function canyonPoiObstacles(p) {
  const R = mapRng(p.seed);
  if (p.type === 'bones') { p.a = R() * 6.283; OBSTACLES.push({ kind: 'none', x: p.x - Math.cos(p.a) * 1.6, y: p.y - Math.sin(p.a) * 1.6, r: .9, pass: true }); }
  else if (p.type === 'cart') { p.a = R() * 3.14; OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: .9, pass: true }); }
  else if (p.type === 'tower') OBSTACLES.push({ kind: 'none', x: p.x - .8, y: p.y - .8, r: 1.3 });
  else if (p.type === 'icefall') OBSTACLES.push({ kind: 'none', x: p.x - .9, y: p.y - .9, r: 1.4 });
  else if (p.type === 'mammoth') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.3 });
  else if (p.type === 'cairn') OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: .6, pass: true });
}
const ICE_C = [[96, 150, 200], [150, 200, 236], [214, 238, 252]];
function buildFrostPoi(p) {
  if (p.type === 'icefall') {   // 얼어붙은 폭포: icicle columns hanging off a rock lip, a frozen pool at the foot
    const tx = p.x - .9, ty = p.y - .9;
    box(tx - 1.2, ty - 1.2, 0, tx + 1.2, ty + 1.2, 3.2, ROCK_RED[1], 31);
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 1.6 - .2 + Math.PI * .1, x = tx + 1.25 * Math.cos(a), y = ty + 1.25 * Math.sin(a), h = 1.4 + hash(k, 7) * 1.6;
      capsule([x, y, 3.2], [x + .05, y + .05, 3.2 - h], .22, .03, () => ICE_C[k % 3], 'gloss');
    }
    for (let k = 0; k < 10; k++) sphere(tx + 1.4 + (hash(k, 3) - .5) * 1.6, ty + 1.4 + (hash(k, 4) - .5) * 1.6, .03, .5, ICE_C[1 + (k % 2)], 'gloss');
    sphere(tx, ty, 3.35, 1.2, ROCK_RED[4], 'rough');
    glowSpots.push({ x: tx + 1.3, y: ty + 1.3, z: .2, c: 1, ph: 2 });
    castShadow(tx, ty, 3, 1.5);
  } else if (p.type === 'mammoth') {   // 얼음 속 거수: a huge shaggy beast caught in a block of ice, one tusk sticking out
    const tx = p.x - .6, ty = p.y - .6;
    sphere(tx, ty, 1.1, 1.05, [120, 80, 60], 'rough'); sphere(tx + .9, ty + .3, 1.25, .6, [104, 70, 54], 'rough');
    capsule([tx + 1.3, ty + .5, .9], [tx + 2.1, ty + .9, 1.4], .1, .05, () => [236, 226, 200], 'solid');
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; sphere(tx + Math.cos(a) * .9, ty + Math.sin(a) * .9, .9 + (k % 3) * .35, .75, ICE_C[k % 2 ? 1 : 2], 'gloss'); }
    sphere(tx, ty, 2.1, .8, ICE_C[2], 'gloss');
    castShadow(tx, ty, 1.6, 1.5);
  } else if (p.type === 'cairn') {   // 눈 덮인 돌탑: travellers' stacked stones with a frayed blue prayer cloth
    let z = 0, w = .55;
    for (let k = 0; k < 6; k++) { const h = .28 + hash(k, 2) * .12; sphere(p.x + (hash(k, 5) - .5) * .1, p.y, z + h * .6, w, ROCK_RED[1 + (k % 2)], 'rough'); z += h; w *= .82; }
    sphere(p.x, p.y, z + .12, w * 1.1, ROCK_RED[4], 'rough');
    capsule([p.x, p.y, z], [p.x + 1.6, p.y + .9, .1], .015, .015, () => [140, 120, 100], 'solid');
    for (let k = 1; k < 7; k++) { const t = k / 7; sphere(p.x + 1.6 * t, p.y + .9 * t, z * (1 - t) + .1 - .15 * Math.sin(t * 3.14), .09, k % 2 ? [80, 130, 200] : [220, 220, 230], 'solid'); }
    castShadow(p.x, p.y, z * .6, .7);
  }
}
function buildCanyonPoi(p) {
  buildFrostPoi(p);
  if (p.type === 'bones') {   // a long spine and the ribs of something huge, the skull at one end
    const a = p.a, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    for (let t = -2.4; t <= 2.4; t += .2) sphere(p.x + ca * t, p.y + sa * t, .18, .16, BONE_C, 'rough');
    for (let t = -1.8; t <= 1.6; t += .5) for (const sd of [-1, 1]) {
      const b = [p.x + ca * t, p.y + sa * t, .2], m = [b[0] + px * sd * .9, b[1] + py * sd * .9, 1.1 - Math.abs(t) * .15], e = [b[0] + px * sd * 1.3, b[1] + py * sd * 1.3, .05];
      capsule(b, m, .09, .07, () => BONE_C, 'solid'); capsule(m, e, .07, .05, () => BONE_C, 'solid');
      castShadow(m[0], m[1], m[2], .3);
    }
    const s = [p.x - ca * 2.9, p.y - sa * 2.9];
    sphere(s[0], s[1], .5, .6, BONE_C, 'rough'); sphere(s[0] - ca * .5, s[1] - sa * .5, .35, .38, BONE_C, 'rough');
    for (const sd of [-1, 1]) { sphere(s[0] - ca * .2 + px * sd * .28, s[1] - sa * .2 + py * sd * .28, .65, .12, [40, 30, 28], 'solid'); capsule([s[0] + px * sd * .4, s[1] + py * sd * .4, .8], [s[0] + px * sd * .9 + ca * .6, s[1] + py * sd * .9 + sa * .6, 1.4], .1, .03, () => BONE_C, 'solid'); }
    castShadow(s[0], s[1], .6, .7);
  } else if (p.type === 'cart') {   // a tipped ore cart on a short run of rail
    const a = p.a, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    for (const sd of [-1, 1]) capsule([p.x - ca * 2.6 + px * sd * .45, p.y - sa * 2.6 + py * sd * .45, .05], [p.x + ca * 2.6 + px * sd * .45, p.y + sa * 2.6 + py * sd * .45, .05], .04, .04, () => [110, 104, 100], 'solid');
    for (let t = -2.4; t <= 2.4; t += .6) capsule([p.x + ca * t - px * .7, p.y + sa * t - py * .7, .02], [p.x + ca * t + px * .7, p.y + sa * t + py * .7, .02], .07, .07, () => WOOD_DARK, 'solid');
    box(p.x - .6, p.y - .45, .3, p.x + .6, p.y + .45, 1.1, CART_C, 4);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) sphere(p.x + sx * .45, p.y + sy * .5, .2, .18, [70, 66, 64], 'solid');
    for (let k = 0; k < 6; k++) sphere(p.x + .9 + (hash(k, 1) - .5) * .9, p.y + .6 + (hash(k, 2) - .5) * .9, .12, .16, k % 2 ? ORE_C : ROCK_RED[1], 'rough');
    glowSpots.push({ x: p.x + .9, y: p.y + .6, z: .2, c: 3, ph: 1 });
    castShadow(p.x, p.y, .8, .9);
  } else if (p.type === 'tower') {   // a rickety lookout of poles, a plank floor and a red rag flag
    const tx = p.x - .8, ty = p.y - .8, H2 = 2.6;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) capsule([tx + sx * .7, ty + sy * .7, 0], [tx + sx * .55, ty + sy * .55, H2 + .7], .08, .07, () => WOOD_DARK, 'solid');
    box(tx - .8, ty - .8, H2, tx + .8, ty + .8, H2 + .12, WOOD, 6);
    capsule([tx - .7, ty + .7, .6], [tx + .7, ty - .7, H2 - .2], .04, .04, () => WOOD, 'solid');
    capsule([tx + .55, ty + .55, H2 + .7], [tx + .55, ty + .55, H2 + 1.8], .04, .04, () => WOOD_DARK, 'solid');
    for (let k = 0; k < 6; k++) sphere(tx + .55 + k * .12, ty + .55, H2 + 1.65 - k * .03 - (k % 2) * .05, .1, [190, 50, 40], 'solid');
    castShadow(tx, ty, H2, 1.1);
    fires.push({ x: p.x + 1, y: p.y + .6 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; sphere(p.x + 1 + Math.cos(a) * .4, p.y + .6 + Math.sin(a) * .4, .06, .1, ROCK_RED[1], 'rough'); }
  }
}

/* ---------- giant undergrowth: ferns, broad leaves, glowing bulbs, towering trees ---------- */
const FERN = [[34, 78, 50], [52, 104, 56], [86, 140, 62], [128, 172, 72]];
const BROAD = [[30, 84, 70], [44, 112, 84], [70, 140, 96]];
const FERN_MARSH = [[44, 60, 46], [70, 88, 52], [110, 118, 64], [150, 146, 80]];
const BROAD_MARSH = [[42, 66, 56], [62, 88, 62], [92, 110, 70]];
const WILLOW = [[46, 62, 54], [80, 100, 66], [132, 142, 88]];
const REEDS = [[96, 96, 58], [140, 132, 74], [186, 170, 104]], CATTAIL = [92, 60, 42], DEAD_BARK = [96, 90, 84];
const GLOW_A = [110, 236, 220], GLOW_B = [196, 150, 255], STALK = [60, 96, 70];
const glowSpots = [];
const JUNGLE = [[34, 80, 56], [62, 128, 70], [118, 174, 84]];   // where the bulbs are, for the shimmer drawn every frame
// draw into a capture so the shape can sway with the wind like the tree leaves
// only plants right at the edge of the open ground sway: thousands of moving pixels everywhere would cost too much
let swayOn = true;
function swaying(x, y, z, k, r, draw) {
  if (!swayOn) { draw(); return; }
  capture = [];
  draw();
  leaves.push({ x, y, z: Math.max(z, 2.6), k: k * 2 + 1, r, pixels: capture });   // odd k: no moving shadow
  capture = null;
}
function growFern(x, y, scale, seed) {
  const n = 7 + Math.floor(hash(seed, 1) * 4);
  for (let f = 0; f < n; f++) {
    const a = f / n * 6.283 + hash(seed, f) * .6, len = (1.7 + hash(f, seed) * .9) * scale, rise = (1.5 + hash(seed + f, 3) * .8) * scale;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    const at = t => [x + ca * len * t, y + sa * len * t, .15 + rise * Math.sin(t * Math.PI * .72) - .55 * scale * t * t];
    const P = fernPal || FERN;
    swaying(x + ca * len * .6, y + sa * len * .6, rise, seed * 13 + f, .5 * scale, () => {
      for (let t = 0; t <= 1; t += .045) {
        const c = at(t), tone = P[clamp(Math.floor(t * 3.2 + hash(f, t * 50) * .8), 0, 3)];
        sphere(c[0], c[1], c[2], .06 * scale, P[0], 'solid');
        if (t < .08) continue;
        const ll = (.62 * (1 - t) + .14) * scale;
        for (const side of [-1, 1]) for (let q = .25; q <= 1; q += .25) {
          sphere(c[0] + px * side * ll * q, c[1] + py * side * ll * q, c[2] - .12 * q * scale, (.085 + .04 * (1 - q)) * scale, tone, 'rough');
        }
      }
    });
    for (let t = .2; t <= 1; t += .2) { const c = at(t); castShadow(c[0], c[1], c[2], .45 * scale * (1 - t * .5)); }
  }
}
function growBroadLeaf(x, y, scale, seed) {
  const n = 4 + Math.floor(hash(seed, 2) * 3);
  for (let f = 0; f < n; f++) {
    const a = f / n * 6.283 + hash(seed, f + 9) * .9, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    const h = (1.1 + hash(f, seed + 4) * .9) * scale, len = (1.5 + hash(seed, f + 5) * .6) * scale, wid = .55 * scale;
    const tip = [x + ca * .5 * scale, y + sa * .5 * scale, h];
    capsule([x, y, 0], tip, .07 * scale, .05 * scale, () => STALK, 'solid');
    const BP = broadPal || BROAD, col = BP[f % 3];
    swaying(tip[0] + ca * len * .5, tip[1] + sa * len * .5, h, seed * 7 + f, .6 * scale, () => {
      for (let u = 0; u <= 1; u += .07) {
        const w = Math.sin(u * Math.PI) * wid * (1 - u * .3);
        for (let v = -1; v <= 1; v += .25) {
          const bx = tip[0] + ca * len * u + px * v * w, by = tip[1] + sa * len * u + py * v * w;
          const bz = tip[2] + .25 * scale * u - .9 * scale * u * u - Math.abs(v) * .12 * scale;
          sphere(bx, by, bz, .12 * scale, Math.abs(v) < .2 ? BP[0] : col, 'solid');
        }
      }
    });
    for (let u = .2; u <= 1; u += .25) castShadow(tip[0] + ca * len * u, tip[1] + sa * len * u, tip[2] - .5 * u, .45 * scale);
  }
}
function growGlowBulbs(x, y, scale, seed) {
  const n = 3 + Math.floor(hash(seed, 3) * 4), col = hash(seed, 4) > .45 ? GLOW_A : GLOW_B;
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k + 20) * 6.283, d = hash(k, seed + 21) * .45 * scale, h = (.35 + hash(seed + k, 22) * .55) * scale;
    const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
    capsule([bx, by, 0], [bx + Math.cos(a) * .12, by + Math.sin(a) * .12, h], .035, .03, () => STALK, 'solid');
    sphere(bx + Math.cos(a) * .12, by + Math.sin(a) * .12, h + .05, .1 * scale, col, 'gloss');
    glowSpots.push({ x: bx + Math.cos(a) * .12, y: by + Math.sin(a) * .12, z: h + .05, c: col === GLOW_A ? 0 : 1, ph: hash(seed, k) * 6.28 });
  }
}
function growGiantTree(x, y, scale, seed) {
  // flared roots, a tall trunk, then the usual crown lifted high, with vines hanging from it
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * 6.283 + hash(seed, k) * .5;
    capsule([x, y, .9 * scale], [x + Math.cos(a) * 1.1 * scale, y + Math.sin(a) * 1.1 * scale, 0], .3 * scale, .1 * scale, () => BARK, 'rough');
  }
  capsule([x, y, 0], [x + .2 * scale, y + .1 * scale, 3.4 * scale], .5 * scale, .32 * scale, () => BARK, 'rough');
  for (let k = 0; k < 4; k++) castShadow(x, y, k * scale, .55 * scale);
  growTree(x + .2 * scale - .3 * scale, y + .1 * scale - .1 * scale, scale, 260, seed, canopyPal || JUNGLE);
  const vine = () => [70, 110, 62];
  for (let k = 0; k < 7; k++) {
    const vx = x + (hash(seed, k + 40) - .5) * 3.2 * scale, vy = y + (hash(k + 40, seed) - .5) * 3.2 * scale, top = (2.8 + hash(k, 41) * .8) * scale;
    const bottom = top - (1.2 + hash(seed, k + 42) * 1.6) * scale;
    capsule([vx, vy, top], [vx, vy, bottom], .04, .03, vine, 'solid');
    for (let z = bottom; z < top; z += .3) sphere(vx + (hash(z, k) - .5) * .12, vy, z, .07, (fernPal || FERN)[1 + (hash(k, z) > .5 ? 1 : 0)], 'solid');
  }
}
/* ---------- 안개 늪: reeds, dead trees, willows, black pools ---------- */
function growReeds(x, y, scale, seed, heads = true) {
  const n = 14 + Math.floor(hash(seed, 5) * 9);
  swaying(x, y, 1.2 * scale, seed * 3 + 1, .5 * scale, () => {
    for (let k = 0; k < n; k++) {
      const a = hash(seed, k + 50) * 6.283, d = hash(k, seed + 51) * .35 * scale, h = (1 + hash(seed + k, 52) * .8) * scale;
      const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, lean = .18 + hash(k, 53) * .3;
      const tip = [bx + Math.cos(a) * lean * scale, by + Math.sin(a) * lean * scale, h], col = REEDS[k % 3];
      capsule([bx, by, 0], tip, .05 * scale, .02 * scale, () => col, 'solid');
      if (heads && k % 4 === 0) capsule([lerp(bx, tip[0], .72), lerp(by, tip[1], .72), h * .72], [lerp(bx, tip[0], .88), lerp(by, tip[1], .88), h * .88], .07 * scale, .07 * scale, () => CATTAIL, 'solid');
    }
  });
  castShadow(x, y, .5 * scale, .4 * scale);
}
function growDeadTree(x, y, scale, seed) {
  const lx = (hash(seed, 60) - .5) * .5 * scale, ly = (hash(seed, 61) - .5) * .5 * scale, H = (3 + hash(seed, 62) * 1.2) * scale;
  const at = t => [x + lx * t, y + ly * t, H * t], bark = () => DEAD_BARK;
  for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + hash(seed, k) * .7; capsule([x, y, .6 * scale], [x + Math.cos(a) * .8 * scale, y + Math.sin(a) * .8 * scale, 0], .2 * scale, .07 * scale, bark, 'rough'); }
  capsule(at(0), at(1), .34 * scale, .1 * scale, bark, 'rough');
  for (let t = .1; t < 1; t += .18) castShadow(...at(t), .4 * scale);
  const nb = 4 + Math.floor(hash(seed, 63) * 3);
  for (let b = 0; b < nb; b++) {
    const t = .45 + b / nb * .5, a = hash(seed, b + 70) * 6.283, len = (1.1 + hash(b, seed + 71) * .9) * scale * (1.1 - t * .5);
    const o = at(t), e = [o[0] + Math.cos(a) * len, o[1] + Math.sin(a) * len, o[2] + len * (.35 + hash(b, 72) * .4)];
    capsule(o, e, .12 * scale * (1 - t * .5), .03 * scale, bark, 'rough');
    for (let w = 0; w < 2; w++) {
      const aa = a + (w ? .7 : -.7), m = [lerp(o[0], e[0], .65), lerp(o[1], e[1], .65), lerp(o[2], e[2], .65)];
      capsule(m, [m[0] + Math.cos(aa) * .5 * scale, m[1] + Math.sin(aa) * .5 * scale, m[2] + .35 * scale], .04 * scale, .015, bark, 'solid');
    }
    if (hash(b, seed + 73) < .55) {   // grey moss hanging off the branch
      const m = [lerp(o[0], e[0], .7), lerp(o[1], e[1], .7), lerp(o[2], e[2], .7)], drop = (.6 + hash(b, 74) * .9) * scale;
      swaying(m[0], m[1], m[2], seed * 5 + b, .3, () => { for (let z = 0; z < drop; z += .12) sphere(m[0] + (hash(z, b) - .5) * .1, m[1], m[2] - z, .06 * (1 - z / drop * .5), [118, 128, 104], 'solid'); });
    }
    castShadow(e[0], e[1], e[2], .3 * scale);
  }
}
function growStump(x, y, seed) {
  const r = .3 + hash(seed, 80) * .2, h = .4 + hash(seed, 81) * .5;
  capsule([x, y, 0], [x, y, h], r, r * .85, () => DEAD_BARK, 'rough');
  sphere(x, y, h, r * .8, [126, 110, 88], 'solid');
  castShadow(x, y, h * .6, r);
}
function decorateMarsh(lo, hi, inView) {
  // 1. tall dead trees and drooping willows behind the open ground
  for (let gx = lo; gx <= hi; gx += 5.2) for (let gy = lo; gy <= hi; gy += 5.2) {
    const x = gx + (hash(gx, gy + 1) - .5) * 3, y = gy + (hash(gy + 1, gx) - .5) * 3;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y);
    if (d < 2.4 || d > 9 || hash(x * 1.7, y * 2.9) > .6 || swampWater(x, y, d) > -.02) continue;
    const sc = 1.1 + hash(x, y) * .4;
    if (hidesWalkable(x, y, 6.4 * sc, 3.6 * sc) || OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + 2.5 * sc)) continue;
    if (hash(x * 3.7, y) < .55) growDeadTree(x, y, sc, (x * 17 + y * 5) | 0); else growGiantTree(x, y, sc * .9, (x * 17 + y * 5) | 0);
    OBSTACLES.push({ kind: 'none', x, y, r: 1.2 * sc });
  }
  // 2. reeds everywhere the ground is wet, a thinner undergrowth than the forest, stumps in the water
  for (let gx = lo; gx <= hi; gx += 1.9) for (let gy = lo; gy <= hi; gy += 1.9) {
    const x = gx + (hash(gx, gy) - .5) * 1.5, y = gy + (hash(gy, gx) - .5) * 1.5;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 13 + y * 7) | 0, roll = hash(x * 3.3, y * 1.7), pool = inPool(x, y);
    if (OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
    swayOn = d < 2.6 && hash(x * 2.1, y * 4.3) < .6;
    if (MAP.ferry && Math.hypot(x - MAP.ferry.x, y - MAP.ferry.y) < 3.4) continue;   // keep the punt and its post in sight
    if (pool > -1.2 && pool < .6) {   // the rim of a pool: reeds, low enough to see over
      if (roll < .6) growReeds(x, y, hidesWalkable(x, y, 1.8) ? .55 : .9, seed);
      if (pool > 0 && hash(x, y * 3) < .35) glowSpots.push({ x, y, z: .7 + hash(y, x) * .6, c: 2, ph: hash(seed, 2) * 6.28 });
      continue;
    }
    if (d < .7) {
      if (d < -1 && hash(x * 5.1, y * 2.3) < .05) growReeds(x, y, .45, seed, false);
      continue;
    }
    if (d > 7 && roll > .35) continue;
    const wet = swampWater(x, y, d) * 6;
    if (wet > 0) {
      if (roll < .45) growReeds(x, y, 1.1 + hash(y, x) * .4, seed);
      else if (roll < .53) growStump(x, y, seed);
      else if (roll < .6) glowSpots.push({ x, y, z: .6 + hash(y, x), c: 2, ph: hash(seed, 3) * 6.28 });
      continue;
    }
    const tall = 1.2 + hash(y, x) * .4;
    if (roll < .34) growReeds(x, y, hidesWalkable(x, y, 2 * tall) ? .6 : tall, seed);
    else if (roll < .5) { if (!hidesWalkable(x, y, 2.4 * tall)) growFern(x, y, tall, seed); else growFern(x, y, .6, seed); }
    else if (roll < .62) { if (!hidesWalkable(x, y, 2 * tall)) growBroadLeaf(x, y, tall * .9, seed); else growBroadLeaf(x, y, .55, seed); }
    else if (roll < .72 && !hidesWalkable(x, y, 3.6)) growTree(x, y, .6 + hash(x, y) * .3, 110, seed, canopyPal);
    else if (roll < .8) growStump(x, y, seed);
    else if (roll < .86) {
      const r = .3 + hash(y, x) * .35;
      sphere(x, y, r * .5, r, [104, 106, 98], 'rough');
      sphere(x + .1, y - .1, r * .9, r * .5, [92, 104, 64], 'rough');
      castShadow(x, y, r * .6, r * .9);
    } else growReeds(x, y, .7, seed);
  }
  swayOn = true;
}
function decorateField() {
  const corners = [unproject(0, 0), unproject(W, 0), unproject(0, H), unproject(W, H)];
  const lo = Math.floor(Math.min(...corners.map(c => Math.min(c.x, c.y)))) - 6;
  const hi = Math.ceil(Math.max(...corners.map(c => Math.max(c.x, c.y)))) + 6;
  const inView = (x, y) => { const sp = project(x, y, 0); return !(sp.sx < -40 || sp.sx > W + 40 || sp.sy < -10 || sp.sy > H + 90); };
  if (MAP.cave) decorateCave(lo, hi, inView); else if (MAP.region >= 2) decorateCanyon(lo, hi, inView); else if (MAP.region === 1) decorateMarsh(lo, hi, inView); else {
  // 1. towering trees on the far side of the open ground, where they never hide the player
  for (let gx = lo; gx <= hi; gx += 5.2) for (let gy = lo; gy <= hi; gy += 5.2) {
    const x = gx + (hash(gx, gy + 1) - .5) * 3, y = gy + (hash(gy + 1, gx) - .5) * 3;
    if (!inView(x, y) || (MAP.water && x < waterLine(y) + 2)) continue;
    const d = mapDistFast(x, y);
    if (d < 2.4 || d > 9 || hash(x * 1.7, y * 2.9) > .55) continue;
    const sc = 1.15 + hash(x, y) * .35;
    if (hidesWalkable(x, y, 6.4 * sc, 3.6 * sc) || OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + 2.5 * sc)) continue;
    growGiantTree(x, y, sc, (x * 17 + y * 5) | 0);
    OBSTACLES.push({ kind: 'none', x, y, r: 1.2 * sc });
  }
  // 2. the undergrowth: giant ferns and broad leaves crowd the edges of every path and clearing
  for (let gx = lo; gx <= hi; gx += 1.9) for (let gy = lo; gy <= hi; gy += 1.9) {
    const x = gx + (hash(gx, gy) - .5) * 1.5, y = gy + (hash(gy, gx) - .5) * 1.5;
    if (!inView(x, y) || (MAP.water && x < waterLine(y) + .9)) continue;
    const d = mapDistFast(x, y);
    if (d < .7) {
      // a few glowing bulbs out in the open, low enough to walk past
      if (d < -1 && hash(x * 5.1, y * 2.3) < .07) growGlowBulbs(x, y, .8, (x * 31 + y * 3) | 0);
      continue;
    }
    if (OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
    const roll = hash(x * 3.3, y * 1.7), seed = (x * 13 + y * 7) | 0;
    if (d > 7 && roll > .35) continue;
    swayOn = d < 2.6 && hash(x * 2.1, y * 4.3) < .6;                     // deep forest: mostly hidden, keep it light
    const tall = 1.25 + hash(y, x) * .45;
    if (roll < .34) {
      if (!hidesWalkable(x, y, 2.4 * tall)) growFern(x, y, tall, seed);
      else growFern(x, y, .62, seed);                      // in front of the path: small enough to see over
    } else if (roll < .56) {
      if (!hidesWalkable(x, y, 2 * tall)) growBroadLeaf(x, y, tall, seed);
      else growBroadLeaf(x, y, .6, seed);
    } else if (roll < .7) growGlowBulbs(x, y, 1, seed);
    else if (roll < .8 && !hidesWalkable(x, y, 3.6)) growTree(x, y, .6 + hash(x, y) * .3, 110, seed, canopyPal || JUNGLE);
    else if (roll < .86) {
      const r = .3 + hash(y, x) * .35;
      sphere(x, y, r * .5, r, [116, 124, 112], 'rough');
      sphere(x + .1, y - .1, r * .9, r * .5, [80, 128, 70], 'rough');   // moss cap
      castShadow(x, y, r * .6, r * .9);
    } else growFern(x, y, .7, seed);
  }
  }
  // the ruined shrine: broken pillars and a few wall stubs
  for (const o of OBSTACLES) {
    if (o.kind === 'pillar') {
      const h = o.h;
      box(o.x - .45, o.y - .45, 0, o.x + .45, o.y + .45, h, hash(o.x, o.y) > .5 ? WALL : WALL_DARK, (o.x * 7) | 0);
      for (let z = .3; z < h; z += .4) castShadow(o.x, o.y, z, .5);
    } else if (o.kind === 'feat') drawFeature(o);
    else if (o.kind === 'rock') {
      sphere(o.x, o.y, o.r * .45, o.r * .95, MAP.region >= 2 ? ROCK_RED[2] : [132, 128, 120], 'rough');
      if (MAP.region >= 2) sphere(o.x + .1, o.y - .1, o.r * .75, o.r * .55, ROCK_RED[3], 'rough');
      castShadow(o.x, o.y, o.r * .5, o.r);
    }
  }
}
// one landmark per region, each its own shape (not a recolour)
function drawFeature(o) {
  const { x, y, r, v } = o, rg = MAP.region, sd = (x * 7 + y * 13) | 0;
  if (rg === 0) {          // 이끼 숲: a cut stump with moss and a ring of pale mushrooms
    for (let z = 0; z < .55; z += .12) sphere(x, y, z + .06, r * (1 - z * .3), [96, 70, 48], 'rough');
    sphere(x, y, .62, r * .8, [150, 120, 84], 'solid');
    sphere(x - .1, y + .1, .66, r * .45, [92, 140, 70], 'rough');
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + v * 6; sphere(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1, .12, .1, MUSH_CAP, 'gloss'); }
    castShadow(x, y, .4, r);
  } else if (rg === 1) {   // 안개 늪: a drowned snag, bare branches, reeds round its foot
    capsule([x, y, 0], [x + .1, y - .05, 1.9], r * .45, r * .18, () => [70, 66, 56], 'rough');
    capsule([x + .05, y, 1.2], [x + .7, y + .2, 1.7], .09, .03, () => [84, 78, 64], 'solid');
    capsule([x + .05, y, 1.5], [x - .5, y - .2, 2.1], .08, .03, () => [84, 78, 64], 'solid');
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + v * 4, d = r * (1 + hash(k, sd) * .4); capsule([x + Math.cos(a) * d, y + Math.sin(a) * d, 0], [x + Math.cos(a) * d * 1.1, y + Math.sin(a) * d * 1.1, .5 + hash(sd, k) * .4], .04, .02, () => [118, 120, 70], 'solid'); }
    for (let z = .3; z < 1.9; z += .4) castShadow(x, y, z, r * .5);
  } else if (MAP.cave) {   // 동굴: a clump of dripstone standing out on the floor
    growStalagmite(x, y, 1.1 + v * .9, r * .9, sd, false); growStalagmite(x + r * .7, y - r * .4, .5 + v * .4, r * .45, sd + 1, false);
  } else if (rg === 2) {   // 붉은 협곡: a banded sandstone hoodoo with a cap rock
    for (let z = 0; z < 1.5; z += .16) sphere(x, y, z + .1, r * (1 - z * .32) * (1 + .08 * Math.sin(z * 9)), ROCK_RED[(z * 6 | 0) % 2 + 1], 'rough');
    sphere(x, y, 1.6, r * .9, ROCK_RED[3], 'rough');
    for (let z = .3; z < 1.6; z += .4) castShadow(x, y, z, r * .7);
  } else if (rg === 3) {   // 서리 고원: a cluster of blue ice spikes
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + v * 5, d = k ? r * .55 : 0, h = (k ? .9 : 1.7) + hash(k, sd) * .5;
      capsule([x + Math.cos(a) * d, y + Math.sin(a) * d, 0], [x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d * 1.5, h], r * (k ? .3 : .45), .02, () => k & 1 ? [150, 200, 236] : [200, 232, 250], 'gloss'); }
    for (let z = .3; z < 1.6; z += .4) castShadow(x, y, z, r * .6);
  } else if (rg === 4) {   // 무너진 성채: a broken wall stub with a fallen block
    const h = .8 + v * .9;
    box(x - r, y - .25, 0, x + r, y + .25, h, WALL, sd);
    box(x - r * .9, y - .22, h, x - r * .1, y + .22, h + .3, WALL_DARK, sd + 1);
    box(x + r * .6, y + .4, 0, x + r * 1.2, y + .9, .35, WALL_DARK, sd + 2);
    for (let z = .3; z < h; z += .4) castShadow(x, y, z, r);
  } else if (rg === 5) {   // 잿빛 화산: a black glass spire split by glowing lava
    capsule([x, y, 0], [x + .1, y, 1.5 + v * .5], r * .7, .05, () => [36, 30, 40], 'gloss');
    capsule([x + r * .5, y + .2, 0], [x + r * .7, y + .3, .8], r * .35, .04, () => [50, 40, 48], 'gloss');
    for (let z = .1; z < 1.2; z += .12) sphere(x + r * .3, y + r * .45, z, .05, z < .6 ? [255, 160, 60] : [220, 80, 40], 'solid');
    sphere(x, y, .02, r * 1.2, [120, 40, 24], 'solid');
    for (let z = .3; z < 1.5; z += .4) castShadow(x, y, z, r * .6);
  } else if (rg === 6) {   // 폭풍 첨탑: a copper lightning rod on a stone plinth, a bright tip
    box(x - r * .7, y - r * .7, 0, x + r * .7, y + r * .7, .4, WALL, sd);
    capsule([x, y, .4], [x, y, 2.4], .07, .04, () => [190, 120, 70], 'gloss');
    for (let k = 0; k < 3; k++) capsule([x, y, .9 + k * .45], [x + .3, y, 1 + k * .45], .04, .03, () => [170, 100, 60], 'solid');
    sphere(x, y, 2.45, .12, [220, 240, 255], 'solid');
    for (let z = .3; z < 2.2; z += .5) castShadow(x, y, z, .3);
  } else {                 // 별빛 틈: a violet star crystal hanging just off the ground
    const f = .25 + .08 * Math.sin(G.time * 1.6 + v * 6);
    capsule([x, y, f], [x, y, f + 1.4], r * .5, .03, () => [170, 130, 240], 'gloss');
    capsule([x, y, f], [x, y, f - .35], r * .5, .02, () => [120, 90, 200], 'gloss');
    sphere(x, y, f + .7, r * .25, [250, 240, 255], 'solid');
    castShadow(x, y, f + .5, r * .5);
  }
}
function placeObstacles() {
  const ru = MAP.ruins, R = mapRng(MAP.seed * 13 + MAP.zone);
  // pillars in a broken ring around the shrine centre
  if (ru) for (let k = 0; k < 8; k++) {
    if (k === 2 || k === 5) continue;
    const a = k / 8 * 6.283 + .3;
    OBSTACLES.push({ kind: 'pillar', x: ru.x + Math.cos(a) * 4.6 * (window.ROOM_K || 1), y: ru.y + Math.sin(a) * 4.6 * (window.ROOM_K || 1), r: .75, h: .8 + hash(k, 3) * 1.4 });
  }
  // a few boulders out in the open, away from the trail and the places worth finding
  if (MAP.way) OBSTACLES.push({ kind: 'none', x: MAP.way.x, y: MAP.way.y, r: .5, pass: true });
  if (MAP.town) { townObstacles(); return; }
  if (MAP.arena) {   // 훈련장: a ring of stone posts at the edge, two weapon racks, a few archery butts
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; OBSTACLES.push({ kind: 'pillar', x: MAP.plaza.x + Math.cos(a) * 12.6, y: MAP.plaza.y + Math.sin(a) * 12.6, r: .6, h: .7 + (k % 2) * .5 }); }
    for (const [dx, dy] of [[-8, -6], [-8.6, 5.4], [8.4, 6.2]]) OBSTACLES.push({ kind: 'rock', x: MAP.plaza.x + dx, y: MAP.plaza.y + dy, r: .6, pass: true });
    return;
  }
  for (const c of MAP.clearings) {
    if (c.main === 0 || R() < .45) continue;
    const a = R() * 6.283, d = c.r * (.55 + R() * .25), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
    if (MAP.pois.some(p => Math.hypot(p.x - x, p.y - y) < 3.2) || MAP.chests.some(h => Math.hypot(h.x - x, h.y - y) < 2)) continue;
    let pd = 1e9; for (const [p, q] of MAP.paths) pd = Math.min(pd, segDist(x, y, p, q));
    if (pd < 3.1) continue;
    OBSTACLES.push({ kind: 'rock', x, y, r: .5 + R() * .35, pass: true });
  }
  // 지형 다양화: each region scatters its own landmarks through the clearings; these stop you, so fights bend round them
  for (const c of MAP.clearings) {
    if (c.main === 0 || c.r < 5) continue;
    const want = 1 + Math.floor(R() * (c.r > 8 ? 4 : 2.5));
    for (let k = 0, made = 0; k < 24 && made < want; k++) {
      const a = R() * 6.283, d = c.r * (.25 + R() * .6), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d, r = .45 + R() * .4;
      if (MAP.pois.some(p => Math.hypot(p.x - x, p.y - y) < 3.6) || MAP.chests.some(h => Math.hypot(h.x - x, h.y - y) < 2.2)
        || MAP.lanterns.some(h => Math.hypot(h.x - x, h.y - y) < 2.4) || MAP.exits.some(h => Math.hypot(h.x - x, h.y - y) < 4)
        || (MAP.pools || []).some(q => Math.hypot(q.x - x, q.y - y) < q.r + r + 1)
        || OBSTACLES.some(o => o.kind !== 'none' && Math.hypot(o.x - x, o.y - y) < o.r + r + 1.6)) continue;
      let pd = 1e9; for (const [p, q] of MAP.paths) pd = Math.min(pd, segDist(x, y, p, q));
      if (pd < 2.3) continue;
      OBSTACLES.push({ kind: 'feat', x, y, r, v: R() }); made++;
    }
  }
  // 지형 기믹: lava seams on the volcano (기획 '바닥 피하기'), ice sheets on the plateau ('움직임 제한')
  MAP.hazards = [];
  const hz = MAP.region === 5 ? 'lava' : MAP.region === 3 ? 'ice' : MAP.region === 1 ? 'bog' : MAP.region === 7 ? 'rift' : MAP.region === 4 ? 'trap' : null;
  if (hz) for (const c of MAP.clearings) {
    if (c.main === 0 || c.r < 5) continue;
    const want = hz === 'trap' ? 2 + Math.floor(R() * 3) : hz === 'rift' ? 1 : hz === 'ice' ? 1 + (c.r > 8 ? 1 : 0) : 1 + Math.floor(R() * 2.4);
    for (let k = 0, made = 0; k < 30 && made < want; k++) {
      const a = R() * 6.283, d = c.r * (.1 + R() * .5), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      const r = hz === 'ice' ? 1.8 + R() * 1.4 : hz === 'bog' ? 2.4 + R() * 1.2 : hz === 'trap' ? 1.3 : hz === 'rift' ? 1.05 : 2.2 + R() * 1.2;
      if (MAP.exits.some(h => Math.hypot(h.x - x, h.y - y) < r + 3) || MAP.lanterns.some(h => Math.hypot(h.x - x, h.y - y) < r + 2)
        || MAP.chests.some(h => Math.hypot(h.x - x, h.y - y) < r + 1.5) || MAP.pois.some(p => Math.hypot(p.x - x, p.y - y) < r + 2.5)
        || MAP.hazards.some(h => Math.hypot(h.x - x, h.y - y) < h.r + r + 1.5) || OBSTACLES.some(o => o.kind === 'feat' && Math.hypot(o.x - x, o.y - y) < o.r + r + .5)) continue;
      MAP.hazards.push({ kind: hz, x, y, r, sx: .6 + R() * .8, ang: hz === 'trap' ? .785 : R() * 3.14, ph: R() * 3.2 }); made++;
    }
  }
  // 별빛 틈: rifts come in pairs; step into one and you come out of the other
  if (hz === 'rift') { const rs = MAP.hazards.filter(h => h.kind === 'rift'); if (rs.length % 2) rs.pop().kind = 'none';
    for (let k = 0; k + 1 < rs.length; k += 2) { rs[k].to = rs[k + 1]; rs[k + 1].to = rs[k]; rs[k].hue = rs[k + 1].hue = k / 2; } }
  for (const p of MAP.pois) poiObstacles(p);
  for (const c of MAP.chests) OBSTACLES.push({ kind: 'none', x: c.x, y: c.y, r: .55, pass: true });
  if (MAP.ferry) OBSTACLES.push({ kind: 'none', x: MAP.ferry.sx, y: MAP.ferry.sy, r: .3, pass: true });
}
/* ---------- places worth finding ---------- */
const TENT = [150, 120, 84], TENT_DARK = [120, 92, 64], ASH = [70, 64, 66], STONE_GREY = [138, 134, 128], MUSH_CAP = [120, 220, 210], MUSH_CAP2 = [200, 160, 255];
const fires = [];   // campfires burning on the map, drawn every frame
function poiObstacles(p) {
  canyonPoiObstacles(p);
  const R = mapRng(p.seed);
  if (p.type === 'camp') OBSTACLES.push({ kind: 'none', x: p.x - 1.2, y: p.y - 1, r: 1.1, pass: true });
  else if (p.type === 'stones') for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.283 + R() * .3;
    OBSTACLES.push({ kind: 'none', x: p.x + Math.cos(a) * 2.6, y: p.y + Math.sin(a) * 2.6, r: .45, pass: true });
  } else if (p.type === 'log') {
    const a = R() * 3.14;
    p.a = a;
    for (let t = -1; t <= 1; t += .25) OBSTACLES.push({ kind: 'none', x: p.x + Math.cos(a) * 2.4 * t, y: p.y + Math.sin(a) * 2.4 * t, r: .55, pass: true });
  } else if (p.type === 'wreck') {
    p.a = R() * 6.283;
    for (let t = -1; t <= 1; t += .5) OBSTACLES.push({ kind: 'none', x: p.x + Math.cos(p.a) * 1.4 * t, y: p.y + Math.sin(p.a) * 1.4 * t, r: .7, pass: true });
  } else if (p.type === 'stilts') OBSTACLES.push({ kind: 'none', x: p.x - .8, y: p.y - .8, r: 1.6 });
  else if (p.type === 'lighthouse') OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: 1.7 });
}
// a flat-bottomed punt: ribs across a keel, a seat plank
function buildBoat(x, y, yaw, z = .15, broken = 0) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw), px = -sa, py = ca;
  for (let t = -1; t <= 1 - broken; t += .1) {
    const half = .55 * Math.sqrt(1 - t * t * .8), cx = x + ca * t * 1.6, cy = y + sa * t * 1.6;
    capsule([cx - px * half, cy - py * half, z], [cx + px * half, cy + py * half, z], .12, .12, () => [120, 84, 56], 'solid');
    if (Math.abs(t) < .9) for (const sd of [-1, 1]) sphere(cx + px * sd * half, cy + py * sd * half, z + .18, .1, [100, 70, 48], 'solid');   // gunwales
  }
  box(x - .25 * Math.abs(ca) - .2 * Math.abs(px), y - .25 * Math.abs(sa) - .2 * Math.abs(py) - .2, z, x + .25 * Math.abs(ca) + .2 * Math.abs(px), y + .25 * Math.abs(sa) + .2 * Math.abs(py) + .2, z + .2, WOOD, 3);
  for (let t = -1; t <= 1 - broken; t += .5) castShadow(x + ca * t * 1.5, y + sa * t * 1.5, z, .7);
}
const LH_STONE = [[184, 176, 160], [150, 84, 70]], LAMP_C = [255, 214, 130];
const beacons = [];   // lighthouse lamps: a sweeping beam drawn every frame
function buildPoi(p) {
  buildCanyonPoi(p);
  const R = mapRng(p.seed);
  if (p.type === 'camp') {
    // a sagging A-frame tent, a cold bedroll, a ring of stones round a fire that someone left burning
    const tx = p.x - 1.2, ty = p.y - 1;
    for (let t = -1; t <= 1.001; t += .1) {
      const x = tx + t, sag = (1 - t * t) * .12, ridge = [x, ty, 1.25 - sag];
      capsule(ridge, [x, ty + .95, 0], .08, .08, () => (Math.abs(t) > .95 ? TENT_DARK : TENT), 'solid');
      capsule(ridge, [x, ty - .95, 0], .08, .08, () => TENT_DARK, 'solid');
    }
    capsule([tx + 1.05, ty, 0], [tx + 1.05, ty, 1.4], .05, .05, () => WOOD_DARK, 'solid');   // tent poles
    capsule([tx - 1.05, ty, 0], [tx - 1.05, ty, 1.4], .05, .05, () => WOOD_DARK, 'solid');
    for (let t = -1; t <= 1; t += .4) castShadow(tx + t, ty, .6, .9);
    capsule([p.x + .6, p.y - 1.6, .08], [p.x + 1.6, p.y - 1.2, .08], .16, .16, () => [110, 70, 60], 'solid');   // bedroll
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; sphere(p.x + .9 + Math.cos(a) * .42, p.y + .6 + Math.sin(a) * .42, .06, .11, STONE_GREY, 'rough'); }
    capsule([p.x + .65, p.y + .45, .06], [p.x + 1.15, p.y + .75, .1], .06, .06, () => WOOD_DARK, 'solid');
    capsule([p.x + .65, p.y + .75, .1], [p.x + 1.15, p.y + .45, .06], .06, .06, () => WOOD_DARK, 'solid');
    fires.push({ x: p.x + .9, y: p.y + .6 });
    for (let k = 0; k < 3; k++) sphere(p.x - .2 + k * .35, p.y + 1.6, .2, .22, [118, 92, 60], 'solid');   // sacks
  } else if (p.type === 'stones') {
    // a ring of standing stones, one fallen, moss on their tops
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * 6.283 + R() * .3, x = p.x + Math.cos(a) * 2.6, y = p.y + Math.sin(a) * 2.6, h = 1.2 + R() * 1.1;
      if (k === 4) { capsule([x - .6, y, .25], [x + .7, y + .3, .25], .3, .26, () => STONE_GREY, 'rough'); continue; }
      capsule([x, y, 0], [x + (R() - .5) * .2, y, h], .38, .26, () => STONE_GREY, 'rough');
      sphere(x, y, h + .05, .22, MOSS, 'rough');
      for (let z = .3; z < h; z += .4) castShadow(x, y, z, .4);
    }
    sphere(p.x, p.y, .1, .5, [110, 106, 100], 'rough');   // a flat altar stone in the middle
  } else if (p.type === 'log') {
    // a giant trunk lying across the hollow, mossy on top, ferns along it
    const a = p.a, ca = Math.cos(a), sa = Math.sin(a);
    capsule([p.x - ca * 2.6, p.y - sa * 2.6, .55], [p.x + ca * 2.6, p.y + sa * 2.6, .5], .6, .5, () => BARK, 'rough');
    for (let t = -2.2; t <= 2.2; t += .5) sphere(p.x + ca * t, p.y + sa * t, 1.05, .22, MOSS, 'rough');
    for (let t = -2.6; t <= 2.6; t += .6) castShadow(p.x + ca * t, p.y + sa * t, .5, .65);
    sphere(p.x + ca * 2.7, p.y + sa * 2.7, .5, .45, [150, 120, 90], 'solid');   // the cut end
    swayOn = false; growFern(p.x - sa * 1.2, p.y + ca * 1.2, .6, p.seed); swayOn = true;
  } else if (p.type === 'mushring') {
    // a fairy ring of glowing toadstools
    for (let k = 0; k < 11; k++) {
      const rr = Math.min(2.3, p.r * .55), a = k / 11 * 6.283 + R() * .2, x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr, h = .3 + R() * .35, col = k % 3 ? MUSH_CAP : MUSH_CAP2;
      capsule([x, y, 0], [x, y, h], .07, .06, () => STEM, 'solid');
      sphere(x, y, h + .05, .16 + R() * .06, col, 'gloss');
      glowSpots.push({ x, y, z: h + .05, c: col === MUSH_CAP ? 0 : 1, ph: R() * 6.28 });
    }
  } else if (p.type === 'wreck') {
    // a punt that sank on its side and was left in the mud, ribs showing at the broken end, oar and net
    const a = p.a, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    for (let t = -1; t <= .55; t += .1) {
      const half = .8 * Math.sqrt(1 - t * t * .75), cx = p.x + ca * t * 2.2, cy = p.y + sa * t * 2.2;
      capsule([cx - px * half, cy - py * half, .05], [cx + px * half * .4, cy + py * half * .4, .05 + half * .9], .1, .1, () => (t > .3 ? WOOD_DARK : [116, 86, 60]), 'solid');
      capsule([cx - px * half, cy - py * half, .05], [cx - px * half * 1.2, cy - py * half * 1.2, .7], .09, .09, () => [100, 74, 52], 'solid');
    }
    for (let t = .6; t <= 1; t += .2) {   // bare ribs
      const cx = p.x + ca * t * 2.2, cy = p.y + sa * t * 2.2;
      capsule([cx - px * .6, cy - py * .6, .05], [cx - px * .7, cy - py * .7, .8 - (t - .6)], .05, .04, () => WOOD_DARK, 'solid');
      capsule([cx + px * .3, cy + py * .3, .05], [cx + px * .2, cy + py * .2, .6 - (t - .6)], .05, .04, () => WOOD_DARK, 'solid');
    }
    for (let t = -1; t <= 1; t += .4) castShadow(p.x + ca * t * 2, p.y + sa * t * 2, .5, .9);
    capsule([p.x + px * 1.6 - ca, p.y + py * 1.6 - sa, .06], [p.x + px * 1.4 + ca * .8, p.y + py * 1.4 + sa * .8, .08], .05, .05, () => WOOD, 'solid');   // the oar
    for (let k = 0; k < 9; k++) sphere(p.x - px * 1.6 + (R() - .5) * 1.2, p.y - py * 1.6 + (R() - .5) * 1.2, .05, .12, [150, 140, 110], 'rough');   // a rotting net
    capsule([p.x - ca * 2.6, p.y - sa * 2.6, 0], [p.x - ca * 2.6, p.y - sa * 2.6, 1.3], .07, .06, () => WOOD_DARK, 'solid');   // the post it was tied to
    sphere(p.x - ca * 2.6 + .2, p.y - sa * 2.6, 1.15, .13, [200, 255, 160], 'gloss');
    glowSpots.push({ x: p.x - ca * 2.6 + .2, y: p.y - sa * 2.6, z: 1.15, c: 2, ph: 1 });
  } else if (p.type === 'stilts') {
    // a hut up on poles out of the wet: plank floor, board walls, a reed roof, a ladder
    const x = p.x - .8, y = p.y - .8, F = 1.3;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) capsule([x + dx * 1.1, y + dy * 1.1, 0], [x + dx * 1.1, y + dy * 1.1, F + .1], .09, .08, () => WOOD_DARK, 'solid');
    box(x - 1.35, y - 1.35, F, x + 1.35, y + 1.35, F + .14, WOOD, 7);
    box(x - 1.05, y - 1.05, F + .14, x + 1.05, y + 1.05, F + 1.25, [128, 104, 76], 11);
    box(x + .5, y + 1.0, F + .14, x + .95, y + 1.07, F + .95, [52, 40, 34], 2);   // the doorway, dark
    for (let t = -1.25; t <= 1.25; t += .1) {
      const ridge = [x + t, y, F + 2.2];
      capsule(ridge, [x + t, y + 1.4, F + 1.15], .09, .09, () => REEDS[t > 1.15 || t < -1.15 ? 0 : 1], 'solid');
      capsule(ridge, [x + t, y - 1.4, F + 1.15], .09, .09, () => REEDS[0], 'solid');
    }
    for (let k = 0; k < 6; k++) capsule([x + .7, y + 1.45 + k * .0, F - k * .24], [x + 1.05, y + 1.45, F - k * .24], .03, .03, () => WOOD, 'solid');   // ladder rungs
    capsule([x + .7, y + 1.45, 0], [x + .7, y + 1.45, F], .04, .04, () => WOOD_DARK, 'solid');
    capsule([x + 1.05, y + 1.45, 0], [x + 1.05, y + 1.45, F], .04, .04, () => WOOD_DARK, 'solid');
    for (let z = .4; z < F + 2; z += .4) castShadow(x, y, z, 1.4);
    sphere(x + 1.2, y + 1.3, F + .9, .12, LAMP_C, 'gloss');
    glowSpots.push({ x: x + 1.2, y: y + 1.3, z: F + .9, c: 2, ph: 2 });
  } else if (p.type === 'lighthouse') {
    // the old lighthouse of the drowned harbour, leaning, half sunk, its lamp still turning
    const tilt = [.35, -.2], H = 6.4, at = t => [p.x + tilt[0] * t, p.y + tilt[1] * t, H * t];
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; sphere(p.x + Math.cos(a) * 1.5, p.y + Math.sin(a) * 1.5, .1, .45 + R() * .2, [116, 112, 104], 'rough'); }   // the tumbled footing
    for (let b = 0; b < 8; b++) capsule(at(b / 8), at((b + 1) / 8), 1.25 - b / 8 * .35, 1.25 - (b + 1) / 8 * .35, () => LH_STONE[Math.floor(b / 2) % 2], 'rough');   // faded red and white bands
    const top0 = at(1), top = [top0[0], top0[1], top0[2] + .8];   // the lamp room sits on the rounded crown
    box(top[0] - 1.05, top[1] - 1.05, top[2] - .1, top[0] + 1.05, top[1] + 1.05, top[2] + .08, [92, 88, 90], 5);   // the gallery floor
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; capsule([top[0] + Math.cos(a) * .62, top[1] + Math.sin(a) * .62, top[2]], [top[0] + Math.cos(a) * .62, top[1] + Math.sin(a) * .62, top[2] + 1], .05, .05, () => [60, 58, 64], 'solid'); }
    sphere(top[0], top[1], top[2] + .5, .38, LAMP_C, 'gloss');
    for (let k = 0; k < 6; k++) { const r = .82 - k * .14; box(top[0] - r, top[1] - r, top[2] + 1 + k * .14, top[0] + r, top[1] + r, top[2] + 1.14 + k * .14, [120, 66, 56], 9); }   // a stepped roof
    for (let t = .1; t <= 1; t += .1) castShadow(...at(t), 1.1);
    box(p.x + .3, p.y + 1.05, 0, p.x + .9, p.y + 1.2, 1.4, [46, 38, 36], 1);   // the door
    beacons.push({ x: top[0], y: top[1], z: top[2] + .5 });
  }
}
/* ---------- 등불 나루: houses round a stone plaza, a pier, a boat ---------- */
const HOUSE = {
  shop:  { wall: [196, 178, 150], roof: [168, 70, 56], sign: [236, 200, 120] },
  smith: { wall: [128, 120, 116], roof: [74, 72, 84], sign: [255, 150, 70] },
  luck:  { wall: [150, 110, 160], roof: [120, 76, 160], sign: [200, 160, 255] },
  stash: { wall: [170, 140, 104], roof: [86, 110, 70], sign: [190, 220, 150] },
  quest: { wall: [150, 120, 84], roof: [140, 60, 50], sign: [255, 210, 120] },
  trainer: { wall: [176, 150, 120], roof: [60, 84, 120], sign: [150, 200, 255] },
};
function townObstacles() {
  for (const b of MAP.buildings) {
    if (b.type === 'luck' || b.type === 'quest') { OBSTACLES.push({ kind: 'none', x: b.x, y: b.y, r: b.type === 'quest' ? 1 : 1.5 }); continue; }
    OBSTACLES.push({ kind: 'none', x: b.x, y: b.y, r: 2.6 });
  }
  OBSTACLES.push({ kind: 'none', x: MAP.well.x, y: MAP.well.y, r: .85 });
  if (MAP.beacon) OBSTACLES.push({ kind: 'none', x: MAP.beacon.x, y: MAP.beacon.y, r: 1 });
}
// an A-frame roof over a box of walls; the door goes on whichever near side faces the plaza
function house(b, H) {
  const w = 1.9, x0 = b.x - w, x1 = b.x + w, y0 = b.y - w, y1 = b.y + w, h = 2.3;
  box(x0, y0, 0, x1, y1, h, H.wall, (b.x * 3) | 0);
  box(x0 - .05, y0 - .05, 0, x1 + .05, y1 + .05, .25, [96, 90, 86], 2);   // stone footing
  for (let t = -1.25; t <= 1.25; t += .08) {
    const x = b.x + t * w, ridge = [x, b.y, h + 1.5];
    capsule(ridge, [x, y1 + .35, h - .1], .09, .09, () => H.roof, 'solid');
    capsule(ridge, [x, y0 - .35, h - .1], .09, .09, () => H.roof, 'solid');
  }
  for (let t = -1.2; t <= 1.2; t += .4) for (let z = .4; z < h + 1; z += .5) castShadow(b.x + t * w, b.y, z, 1.3);
  const pz = MAP.plaza || { x: b.x + 5, y: b.y + 5 }, doorX = (pz.x - b.x) > (pz.y - b.y);
  if (doorX) { box(x1, b.y - .4, 0, x1 + .04, b.y + .4, 1.25, WOOD_DARK, 3); box(x1, b.y + .7, 1.35, x1 + .3, b.y + 1.3, 1.75, H.sign, 1); }
  else { box(b.x - .4, y1, 0, b.x + .4, y1 + .04, 1.25, WOOD_DARK, 3); box(b.x + .7, y1, 1.35, b.x + 1.3, y1 + .3, 1.75, H.sign, 1); }
  // little windows either side of the door
  for (const s of [-1, 1]) {
    if (doorX) box(x1, b.y + s * .95 - .2, .75, x1 + .03, b.y + s * .95 + .2, 1.15, [255, 220, 140], 0);
    else box(b.x + s * .95 - .2, y1, .75, b.x + s * .95 + .2, y1 + .03, 1.15, [255, 220, 140], 0);
  }
  return doorX;
}
function buildTown() {
  for (const b of MAP.buildings) buildHouse(b);
  buildWell(MAP.well);
  if (MAP.beacon) buildBeacon(MAP.beacon);
  buildPier();
  buildLamps();
}
function buildHouse(b) {
  {
    const H = HOUSE[b.type];
    if (b.type === 'luck') {
      // a market stall: four posts, a striped awning, and stacked mystery boxes
      for (const [dx, dy] of [[-1.2, -.9], [1.2, -.9], [-1.2, .9], [1.2, .9]]) capsule([b.x + dx, b.y + dy, 0], [b.x + dx, b.y + dy, 1.9], .06, .06, () => WOOD_DARK, 'solid');
      for (let t = -1.35; t <= 1.35; t += .07) capsule([b.x + t, b.y - 1.05, 2.1], [b.x + t, b.y + 1.15, 1.75], .07, .07, () => (Math.floor((t + 2) * 2.5) % 2 ? H.roof : [236, 226, 210]), 'solid');
      for (let t = -1.2; t <= 1.2; t += .4) castShadow(b.x + t, b.y, 1.9, .9);
      box(b.x - 1.1, b.y - .3, 0, b.x + 1.1, b.y + .5, .85, WOOD, 4);   // the counter
      box(b.x - .9, b.y - .2, .85, b.x - .3, b.y + .3, 1.25, [120, 76, 160], 1);
      box(b.x - .1, b.y - .2, .85, b.x + .4, b.y + .25, 1.15, [214, 168, 60], 2);
      box(b.x + .55, b.y - .15, .85, b.x + .95, b.y + .25, 1.1, [118, 116, 124], 3);
      box(b.x - .9, b.y - 1, 0, b.x - .2, b.y - .45, .6, [120, 76, 160], 5);
      return;
    }
    if (b.type === 'quest') {   // 의뢰 게시판: two posts, a little roof, a board pinned with notes
      for (const dx of [-1.1, 1.1]) capsule([b.x + dx, b.y, 0], [b.x + dx, b.y, 2.3], .09, .08, () => WOOD_DARK, 'solid');
      box(b.x - 1.25, b.y - .1, .7, b.x + 1.25, b.y + .1, 2, WOOD, 11);
      for (let k = 0; k < 6; k++) { const nx = b.x - .9 + (k % 3) * .62 + hash(k, 3) * .1, nz = .95 + Math.floor(k / 3) * .55;
        box(nx, b.y + .1, nz, nx + .42, b.y + .16, nz + .4, k === 2 ? [255, 200, 120] : [236, 226, 200], 20 + k); }
      for (let t = -1.4; t <= 1.4; t += .08) capsule([b.x + t, b.y - .5, 2.25], [b.x + t, b.y + .5, 2.45], .07, .07, () => H.roof, 'solid');
      castShadow(b.x, b.y, 1.5, 1.2);
      return;
    }
    house(b, H);
    if (b.type === 'smith') {
      // chimney, anvil and a forge fire by the door
      box(b.x - 1.2, b.y - 1.3, 2.3, b.x - .6, b.y - .7, 4.3, [96, 90, 86], 2);
      const ax = b.x + 2.6, ay = b.y + 1.6;
      capsule([ax, ay, 0], [ax, ay, .22], .3, .28, () => [104, 70, 42], 'wood');   // stump
      obb([ax, ay, .3], [.16, 0, 0], [0, .11, 0], [0, 0, .08], [56, 54, 62], 'plate');   // waist
      obb([ax + .05, ay, .46], [.36, 0, 0], [0, .17, 0], [0, 0, .08], [92, 90, 100], 'plate');   // face
      capsule([ax - .3, ay, .47], [ax - .58, ay, .45], .1, .025, () => [92, 90, 100], 'plate');   // horn
      capsule([ax + .1, ay - .05, .58], [ax + .12, ay + .42, .56], .035, .035, () => [120, 80, 46], 'wood');   // hammer handle
      obb([ax + .1, ay - .1, .6], [.11, 0, 0], [0, .05, 0], [0, 0, .05], [140, 136, 148], 'plate');   // hammer head
      fires.push({ x: b.x + 2.6, y: b.y - .4 });
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; sphere(b.x + 2.6 + Math.cos(a) * .4, b.y - .4 + Math.sin(a) * .4, .1, .14, [96, 90, 86], 'rough'); }
    } else if (b.type === 'shop') {
      // barrels and crates out front
      for (let k = 0; k < 3; k++) capsule([b.x + 2.4, b.y - 1.6 + k * .6, 0], [b.x + 2.4, b.y - 1.6 + k * .6, .7], .27, .27, () => WOOD, 'solid');
      box(b.x - 1.2, b.y + 2.4, 0, b.x - .5, b.y + 3, .6, WOOD, 6);
      box(b.x - 1.1, b.y + 2.5, .6, b.x - .6, b.y + 2.9, 1.0, WOOD, 7);
    } else if (b.type === 'stash') {
      box(b.x + 2.4, b.y + .8, 0, b.x + 3, b.y + 1.4, .55, WOOD, 6);
      box(b.x - 1.4, b.y + 2.4, 0, b.x - .8, b.y + 3, .55, WOOD, 8);
      capsule([b.x - .3, b.y + 2.7, 0], [b.x - .3, b.y + 2.7, .7], .27, .27, () => WOOD, 'solid');
    } else if (b.type === 'trainer') {
      // 수련장: a straw dummy on a post and a rack of practice weapons
      const dx = b.x + 2.7, dy = b.y + 1.4;
      capsule([dx, dy, 0], [dx, dy, 1.5], .07, .07, () => WOOD_DARK, 'solid');
      capsule([dx - .55, dy, 1.2], [dx + .55, dy, 1.2], .06, .06, () => WOOD_DARK, 'solid');
      capsule([dx, dy, .7], [dx, dy, 1.35], .28, .24, () => [206, 178, 104], 'solid');
      sphere(dx, dy, 1.6, .2, [214, 186, 112], 'rough');
      const rx = b.x - 1.6, ry = b.y + 2.6;
      capsule([rx - .7, ry, 0], [rx - .7, ry, 1.1], .05, .05, () => WOOD_DARK, 'solid'); capsule([rx + .7, ry, 0], [rx + .7, ry, 1.1], .05, .05, () => WOOD_DARK, 'solid');
      capsule([rx - .75, ry, 1], [rx + .75, ry, 1], .05, .05, () => WOOD, 'solid');
      for (let k = 0; k < 4; k++) capsule([rx - .45 + k * .3, ry + .12, .1], [rx - .5 + k * .3, ry - .05, 1.25], .04, .03, () => (k % 2 ? [150, 150, 160] : WOOD), 'solid');
    }
  }
}
// 큰 등불: a stepped stone plinth, four iron ribs and a brass bowl; the flame itself is drawn live (drawBeacon)
function buildBeacon(b) {
  box(b.x - .9, b.y - .9, 0, b.x + .9, b.y + .9, .3, [128, 124, 120], 31);
  box(b.x - .6, b.y - .6, .3, b.x + .6, b.y + .6, .6, [150, 146, 140], 32);
  capsule([b.x, b.y, .6], [b.x, b.y, 2.3], .2, .14, () => [70, 64, 66], 'solid');
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + .785; capsule([b.x + Math.cos(a) * .2, b.y + Math.sin(a) * .2, 2.2], [b.x + Math.cos(a) * .55, b.y + Math.sin(a) * .55, 2.75], .05, .05, () => [60, 56, 60], 'solid'); }
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; sphere(b.x + Math.cos(a) * .5, b.y + Math.sin(a) * .5, 2.45, .12, BRASS, 'gloss'); }
  for (let z = .4; z < 2.4; z += .5) castShadow(b.x, b.y, z, .5);
}
const beaconLevel = () => C.cleared ? STORY.length : Math.min(STORY.length, (C.story && C.story.ch) || 0);
function drawBeacon() {
  const b = MAP.beacon; if (!b || !MAP.town) return;
  const F = G.beaconFx, flare = F ? Math.max(0, 1 - Math.abs(F.t - 1.6) / 1.2) : 0;
  const k = beaconLevel() / STORY.length, t = G.time, pw = .18 + k * .82 + flare * .8;
  // 빛: the ground and walls round the beacon warm up through the dither, wider with every shard
  const c0 = project(b.x, b.y, 2.5), GR = 14 + pw * 70;
  for (let iy = Math.max(clipY0, (c0.sy - GR * .7) | 0); iy < Math.min(clipY1, c0.sy + GR * .7); iy++) for (let ix = Math.max(clipX0, (c0.sx - GR) | 0); ix < Math.min(clipX1, c0.sx + GR); ix++) {
    const d = Math.hypot((ix - c0.sx) / GR, (iy - c0.sy) / (GR * .7)); if (d >= 1) continue;
    const kk = (1 - d) * (.35 + pw * .4) * (.9 + .1 * Math.sin(t * 9));
    if (bayerAt(ix, iy) < kk) { const i = iy * W + ix, cc = pix[i]; pix[i] = rgb(Math.min(255, (cc & 255) + 60), Math.min(255, ((cc >> 8) & 255) + 34), ((cc >> 16) & 255) * .85); }
  }
  // the flame: a tongue of pixels, noisy at the edge, licking up; white core, gold, orange, red tips
  const FH = 8 + pw * 34, FW = 4 + pw * 9, base = project(b.x, b.y, 2.5);
  for (let y = 0; y < FH; y++) {
    const v = y / FH, sway = Math.sin(t * 6 + v * 4) * v * FW * .35, wv = FW * Math.pow(1 - v, .8) * (1 + .25 * Math.sin(t * 13 + v * 9));
    for (let x = -FW - 2; x <= FW + 2; x++) {
      const u = Math.abs(x - sway) / Math.max(.5, wv) + (noise(x * .3 + t * 3, y * .25 - t * 6) - .5) * .7;
      if (u > 1) continue;
      const hot = (1 - u) * (1 - v * .7), ix = (base.sx + x) | 0, iy = (base.sy - y) | 0;
      if (ix < clipX0 || ix > clipX1 || iy < clipY0 || iy > clipY1) continue;
      pix[iy * W + ix] = hot > .75 ? rgb(255, 252, 230) : hot > .5 ? rgb(255, 220, 110) : hot > .28 ? (bayerAt(ix, iy) < .5 ? rgb(255, 160, 60) : rgb(250, 130, 44)) : rgb(210, 70, 34);
    }
  }
  // 되찾은 조각들: every shard brought home circles the flame, slowly, each in its own place
  const lv = Math.min(STORY.length - 1, beaconLevel() - ((F && !F.boom) || G.handing ? 1 : 0));
  for (let n = 0; n < lv; n++) { const a = n / (STORY.length - 1) * 6.283 + t * .35; drawLampShard([b.x + Math.cos(a) * 1.05, b.y + Math.sin(a) * 1.05, 3.1 + Math.sin(t * 1.8 + n * 1.3) * .15], .24, [Math.cos(a + 1.57) * .5, Math.sin(a + 1.57) * .5, .85], .6); }
  if (!STILL && Math.random() < .2 + pw * .6) G.sparks.push({ x: b.x + (Math.random() - .5) * .4, y: b.y + (Math.random() - .5) * .4, z: 3 + pw, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, vz: 1.5 + pw * 2, t: 0, life: .9, color: Math.random() < .5 ? [255, 200, 90] : [255, 130, 50], small: true });
}
// 조각 건네기: a shard flies from your hand into the bowl, the flame flares and a ring rolls over the plaza
function updateBeaconFx(dt) {
  const F = G.beaconFx; if (!F || !MAP.beacon) return;
  F.t += dt;
  const b = MAP.beacon, p = G.player;
  F.fp = null;
  if (F.t < 1.2) { const u = F.t / 1.2, x = lerp(p.x, b.x, u), y = lerp(p.y, b.y, u), z = 1.2 + Math.sin(u * Math.PI) * 2.5 + u * 1.5; F.fp = [x, y, z];
    for (let k = 0; k < 3; k++) G.sparks.push({ x, y, z, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: .5, t: 0, life: .5, color: [255, 240, 180], small: k > 0 }); }
  if (F.t < .05 && !F.flew) { F.flew = true; sound('shard_fly'); }
  if (!F.boom && F.t >= 1.2) { F.boom = true; G.flash = Math.max(G.flash || 0, .5); G.shake = Math.max(G.shake, .35); sound('beacon_flare');
    for (let k = 0; k < 3; k++) later(k * .15, () => G.fx.push({ type: 'ring', x: b.x, y: b.y, t0: G.time, r: 4 + k * 3, col: [255, 210, 120], T: .6 }));
    toast(`큰 등불이 밝아졌어요<small>등불의 조각 ${beaconLevel()}/${STORY.length}</small>`, 3); }
  if (F.t > 3) G.beaconFx = null;
}
function buildWell(w) {
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; sphere(w.x + Math.cos(a) * .6, w.y + Math.sin(a) * .6, .3, .2, [138, 134, 128], 'rough'); }
  sphere(w.x, w.y, .3, .42, [30, 52, 76], 'solid');
  capsule([w.x - .6, w.y, 0], [w.x - .6, w.y, 1.5], .05, .05, () => WOOD_DARK, 'solid');
  capsule([w.x + .6, w.y, 0], [w.x + .6, w.y, 1.5], .05, .05, () => WOOD_DARK, 'solid');
  for (let t = -.75; t <= .75; t += .1) capsule([w.x + t, w.y, 1.5], [w.x + t, w.y - .35, 1.3], .07, .07, () => [168, 70, 56], 'solid');
  castShadow(w.x, w.y, .8, .7);
}
function buildPier() {   // the pier posts and a moored boat
  const P = MAP.pier;
  for (let x = P.x0 + .3; x < P.x1; x += 1.4) for (const y of [P.y0, P.y1]) capsule([x, y, -.3], [x, y, .35], .09, .09, () => WOOD_DARK, 'solid');
  buildBoat(P.x0 + 1.2, P.y1 + 1.4, 0);
}
function buildLamps() {   // cobbled ground lamps round the plaza edge
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.283 + .5, x = MAP.plaza.x + Math.cos(a) * 9.4, y = MAP.plaza.y + Math.sin(a) * 9.4;
    if (MAP.buildings.some(b => Math.hypot(b.x - x, b.y - y) < 3.6) || Math.hypot(x - MAP.well.x, y - MAP.well.y) < 2) continue;
    capsule([x, y, 0], [x, y, 1.3], .05, .05, () => WOOD_DARK, 'solid');
    sphere(x, y, 1.38, .13, [255, 206, 110], 'gloss');
    glowSpots.push({ x, y, z: 1.38, c: 0, ph: k });
    OBSTACLES.push({ kind: 'none', x, y, r: .3, pass: true });
  }
}
// the shopkeepers, drawn every frame so they breathe and turn to face you
const NPC_LOOK = {
  shop:  { shirt: [196, 120, 70], stripe: [170, 96, 56], legs: [80, 70, 64], skin: [232, 196, 160], hair: [120, 80, 50] },
  luck:  { shirt: [150, 100, 190], stripe: [110, 70, 150], legs: [60, 50, 70], skin: [220, 180, 150], hair: [40, 34, 40] },
  smith: { shirt: [110, 100, 96], stripe: [84, 76, 72], legs: [60, 52, 48], skin: [200, 150, 120], hair: [60, 46, 40] },
  stash: { shirt: [120, 150, 100], stripe: [96, 124, 80], legs: [90, 80, 60], skin: [236, 206, 170], hair: [200, 200, 190] },
  quest: { shirt: [70, 90, 140], stripe: [200, 170, 90], legs: [60, 56, 70], skin: [226, 190, 156], hair: [170, 70, 50] },
  trainer: { shirt: [60, 84, 120], stripe: [150, 200, 255], legs: [50, 46, 56], skin: [214, 170, 136], hair: [30, 28, 34] },
};
// 마을 주민과 동물: villagers stroll between the shops, a cat naps and stretches, chickens peck about the board
const FOLK_LOOK = [
  { shirt: [180, 150, 110], stripe: [140, 110, 80], legs: [70, 60, 56], skin: [230, 196, 160], hair: [90, 60, 40] },
  { shirt: [120, 70, 80], stripe: [200, 180, 150], legs: [60, 56, 64], skin: [210, 166, 130], hair: [200, 180, 140] },
  { shirt: [90, 120, 110], stripe: [70, 96, 88], legs: [80, 70, 60], skin: [236, 204, 170], hair: [40, 34, 30] },
];
function drawTownFolk() {
  const B = MAP.buildings; if (!B || B.length < 4) return;
  const t = G.time, P = G.player;
  for (let i = 0; i < 3; i++) {
    const a = B[i], c = B[(i + 3) % B.length], per = 14 + i * 3, u = ((t + i * 5.3) % per) / per;
    const w = u < .4 ? u / .4 : u < .5 ? 1 : u < .9 ? 1 - (u - .5) / .4 : 0, moving = (u < .4 || (u >= .5 && u < .9));
    const ox = (i - 1) * .8, x = lerp(a.nx + 1.4, c.nx + 1.4, w) + ox, y = lerp(a.ny + 1.6, c.ny + 1.6, w) + ox * .5;
    let yaw = Math.atan2(c.ny - a.ny, c.nx - a.nx) + (u >= .5 ? Math.PI : 0);
    if (!moving && P && Math.hypot(P.x - x, P.y - y) < 3) yaw = Math.atan2(P.y - y, P.x - x);
    const s = moving ? Math.sin(t * 7 + i) : 0;
    figure(x, y, yaw, { stance: .12 + Math.abs(s) * .25, lean: moving ? .06 : 0, armR: .1 + Math.max(0, s) * .3, armL: .1 + Math.max(0, -s) * .3 }, FOLK_LOOK[i], dynamicAdd);
    if (i === 1) obb([x + Math.cos(yaw + 1.4) * .3, y + Math.sin(yaw + 1.4) * .3, .85], [.12, 0, 0], [0, .1, 0], [0, 0, .08], [176, 140, 80], 'wood');
  }
  { // 고양이
    const b = B.find(q => q.type === 'smith') || B[0], per = 12, u = (t % per) / per, k = u < .6 ? 0 : u < .7 ? (u - .6) / .1 : u < .9 ? 1 : 1 - (u - .9) / .1;
    const x = b.nx + 2 + (u > .7 && u < .9 ? (u - .7) / .2 * 1.2 : u >= .9 ? 1.2 : 0), y = b.ny + 2.6, fur = [214, 150, 80];
    if (k < .05) { sphere(x, y, .14, .2, fur, 'fur'); sphere(x + .14, y + .05, .22, .11, fur, 'fur'); capsule([x - .15, y, .08], [x + .05, y + .2, .06], .04, .03, () => fur, 'fur'); }
    else { const h = .16 + k * .08, walk = u > .7 && u < .9 ? 1 : 0; capsule([x - .2, y, h], [x + .15, y, h], .1, .09, () => fur, 'fur'); sphere(x + .26, y, h + .1, .1, fur, 'fur');
      sphere(x + .3, y - .05, h + .2, .035, [120, 80, 50], 'fur'); sphere(x + .3, y + .05, h + .2, .035, [120, 80, 50], 'fur');
      for (const [dx, dy] of [[-.15, -.06], [-.15, .06], [.1, -.06], [.1, .06]]) capsule([x + dx, y + dy, h], [x + dx + Math.sin(t * 9 + dx * 9) * .03 * walk, y + dy, 0], .03, .025, () => fur, 'fur');
      capsule([x - .22, y, h + .02], [x - .38, y + Math.sin(t * 3) * .1, h + .28], .025, .02, () => fur, 'fur'); }
  }
  { // 닭
    const b = B.find(q => q.type === 'quest') || B[0];
    for (let k = 0; k < 3; k++) {
      const ph = t * .35 + k * 2.1, x = b.nx + 1.6 + Math.cos(ph) * (.9 + k * .3), y = b.ny - 1.2 + Math.sin(ph * 1.3) * .7, yaw = ph + Math.PI / 2;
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
    const q = project(b.nx, b.ny, 1);
    if (q.sx < clipX0 - 30 || q.sx > clipX1 + 30 || q.sy < clipY0 - 40 || q.sy > clipY1 + 40) continue;
    const near = p && Math.hypot(p.x - b.nx, p.y - b.ny) < 5;
    const yaw = near ? Math.atan2(p.y - b.ny, p.x - b.nx) : b.face;
    const breathe = Math.sin(G.time * 2 + b.nx) * .04;
    const sw = b.type === 'smith' && G.smith && G.time - G.smith.t0 < 1.6 ? G.time - G.smith.t0 : -1;
    if (sw >= 0) {   // 망치질: he steps to the anvil and brings the hammer down three times, the last one hardest
      const ax = b.x + 2.6, ay = b.y + 1.6, sx = ax, sy = ay + .75, ph = (sw % .4) / .4, up = ph < .6 ? ph / .6 : 1 - (ph - .6) / .4;
      const lift = sw > 1.2 ? Math.min(1, (sw - 1.2) / .25) * 1.2 : up;   // 3 blows then a big wind-up for the verdict
      figure(sx, sy, -Math.PI / 2, { stance: .2, lean: .12 - lift * .1, armR: .2 + lift * 1.3, armL: .3 }, NPC_LOOK.smith, dynamicAdd);
      const hz = .95 + lift * .9, hy = sy - .55 + lift * .35;
      capsule([sx + .22, sy - .1, 1.05], [sx + .22, hy, hz], .035, .035, () => [120, 80, 46], 'wood');
      obb([sx + .22, hy, hz], [.12, 0, 0], [0, .06, 0], [0, 0, .06], [140, 136, 148], 'plate');
      sphere(sx, sy, 2.0, .22, [60, 46, 40], 'solid');
      if (!G.smith.hit) G.smith.hit = 0;
      const blow = sw < 1.2 ? Math.floor(sw / .4) : -1;
      if (blow >= 0 && ph > .6 && G.smith.hit <= blow) { G.smith.hit = blow + 1; sound('hit_smash', .35); pfx('parry', ax, ay, { z: .75, r: .28 + blow * .05, palette: ELEM_PAL.fire, life: .4 }); for (let i = 0; i < 5; i++) { const a2 = Math.random() * 6.283; G.sparks.push({ x: ax, y: ay, z: .6, vx: Math.cos(a2) * 1.2, vy: Math.sin(a2) * 1.2, vz: 2 + Math.random() * 2, t: 0, life: .4, color: [255, 190, 90], small: true }); } }
      continue;
    }
    // 생활 모션: each keeper busies themselves when you are not right beside them, and turns to you when you are
    let x = b.nx, y = b.ny, fy = yaw, pose = { stance: .12, lean: breathe, armR: b.type === 'smith' ? .5 + Math.max(0, Math.sin(G.time * 4)) * .6 : .05, armL: .1 };
    const T = G.time + b.nx * 1.7, idle = !near;
    if (idle && b.type === 'shop') {   // 잡화상: sweeps the step with a broom, side to side
      const s = Math.sin(T * 3); fy = b.face + s * .35; Object.assign(pose, { lean: .22, armR: .5 + s * .2, armL: .5 - s * .2 });
      const fx = Math.cos(fy), fyy = Math.sin(fy), bx = x + fx * .55 + -fyy * s * .25, by = y + fyy * .55 + fx * s * .25;
      capsule([x + fx * .25, y + fyy * .25, 1.0], [bx, by, .08], .03, .03, () => [150, 110, 64], 'wood');
      obb([bx, by, .06], [-fyy * .14, fx * .14, 0], [fx * .04, fyy * .04, 0], [0, 0, .06], [200, 176, 96], 'fur');
    } else if (idle && b.type === 'luck') {   // 떠돌이 상인: juggles three lucky orbs
      Object.assign(pose, { armR: .9 + Math.sin(T * 6) * .3, armL: .9 - Math.sin(T * 6) * .3 });
      for (let k = 0; k < 3; k++) { const ph = T * 2.2 + k * 2.094, hx = Math.cos(ph) * .32, hz = 1.75 + Math.abs(Math.sin(ph)) * .6;
        sphere(x + Math.cos(b.face) * .35 + -Math.sin(b.face) * hx, y + Math.sin(b.face) * .35 + Math.cos(b.face) * hx, hz, .09, [[255, 200, 90], [150, 200, 255], [230, 120, 220]][k], 'gloss'); }
    } else if (idle && b.type === 'stash') {   // 창고지기: carries a crate back and forth along the wall
      const c = (T * .25) % 2, w = c < 1 ? c : 2 - c, walk = Math.sin(T * 6) * .5;
      const dx = -Math.sin(b.face), dy = Math.cos(b.face); x += dx * (w - .5) * 2.2; y += dy * (w - .5) * 2.2;
      fy = Math.atan2(dy, dx) + (c < 1 ? 0 : Math.PI); Object.assign(pose, { stance: .12 + walk * .2, armR: .8, armL: .8, lean: .06 });
      obb([x + Math.cos(fy) * .35, y + Math.sin(fy) * .35, 1.15], [Math.cos(fy) * .2, Math.sin(fy) * .2, 0], [-Math.sin(fy) * .22, Math.cos(fy) * .22, 0], [0, 0, .18], [150, 108, 62], 'wood');
    } else if (idle && b.type === 'quest') {   // 나루지기: pins notes to the board, steps back to read them
      const c = (T * .2) % 1; fy = b.face + Math.PI;
      if (c < .5) Object.assign(pose, { armR: 1.3 + Math.sin(T * 9) * .1, armL: .3, lean: -.05 });
      else Object.assign(pose, { armR: .2, armL: .55, lean: .08 + Math.sin(T) * .03 });
      if (c < .5) obb([x + Math.cos(fy) * .45, y + Math.sin(fy) * .45, 1.7], [-Math.sin(fy) * .12, Math.cos(fy) * .12, 0], [Math.cos(fy) * .01, Math.sin(fy) * .01, 0], [0, 0, .15], [236, 224, 190], 'cloth');
    } else if (idle && b.type === 'trainer') {   // 수련 교관: drills slow sword forms with a wooden blade
      const s = Math.sin(T * 2.4), cut = Math.max(0, s); Object.assign(pose, { stance: .35, lean: .1 + cut * .15, armR: .4 + cut * 1.1, armL: .4 + cut * .9 });
      const fx = Math.cos(fy), fyy = Math.sin(fy), hz = 1.05 + cut * .7, ex = x + fx * (.35 + (1 - cut) * .45), ey = y + fyy * (.35 + (1 - cut) * .45);
      capsule([x + fx * .3, y + fyy * .3, hz], [ex + fx * .3, ey + fyy * .3, hz + .25 + cut * .5], .04, .03, () => [176, 136, 88], 'wood');
    }
    figure(x, y, fy, pose, NPC_LOOK[b.type], dynamicAdd);
    if (b.type === 'luck') sphere(x, y, 2.1, .2, [120, 76, 160], 'solid');
    if (b.type === 'smith') sphere(x, y, 2.0, .22, [60, 46, 40], 'solid');
    continue;
    if (b.type === 'luck') sphere(b.nx, b.ny, 2.1, .2, [120, 76, 160], 'solid');   // a pointed hat, more or less
    if (b.type === 'smith') sphere(b.nx, b.ny, 2.0, .22, [60, 46, 40], 'solid');
  }
  drawTownFolk();
}
function nearNpc(r = 2.4) {
  if (!MAP.town || !G.player) return null;
  const p = G.player;
  let best = null, bd = r;
  for (const b of MAP.buildings) { const d = Math.hypot(p.x - b.nx, p.y - b.ny); if (d < bd) { bd = d; best = b; } }
  return best;
}
// a signpost where a trail leaves the map
// the ferry between the town pier and the edge of the marsh
function ferrySpot() {
  if (MAP.town) return { x: MAP.pier.x0 + 1.2, y: MAP.pier.y1 + 1.4, r: 2.6 };
  if (MAP.ferry) return { x: MAP.ferry.x, y: MAP.ferry.y, r: 3.2 };
  return null;
}
function nearFerry() {
  const f = ferrySpot(), p = G.player;
  return f && p && !G.over && Math.hypot(f.x - p.x, f.y - p.y) < f.r ? f : null;
}
// 다음 사냥터는 앞 사냥터의 보스를 쓰러뜨려야 열려요: 숲 → 늪은 오르둔, 늪 → 협곡은 두르감
const GATES = { 1: { boss: 'ordun', text: '안개 늪으로 가는 길이 막혀 있어요 · 무너진 사당의 뿌리 거인 오르둔을 쓰러뜨리면 열려요' }, 2: { boss: 'queen', text: '협곡으로 가는 길이 막혀 있어요 · 검은물 거한 두르감을 쓰러뜨리면 열려요' }, 4: { boss: 'redback', text: '성채로 가는 길이 막혀 있어요 · 붉은등 둥지의 붉은등 우두머리를 쓰러뜨리면 열려요' }, 3: { boss: 'lord', text: '고원으로 가는 길이 눈에 막혀 있어요 · 빈 왕좌의 성주를 쓰러뜨리면 열려요' }, 5: { boss: 'frost', text: '화산으로 가는 길이 막혀 있어요 · 서리 거인 이스베른을 쓰러뜨리면 열려요' }, 6: { boss: 'ashlord', text: '첨탑으로 가는 길이 막혀 있어요 · 재의 군주를 쓰러뜨리면 열려요' }, 7: { boss: 'stormward', text: '별빛 틈이 아직 닫혀 있어요 · 번개빛 수호자를 쓰러뜨리면 열려요' } };
function gateLock(to) {
  const Z = ZONES[to]; if (!Z) return null;
  const r = Z.region || 0, g = GATES[r];
  if (C.storyGate) {   // 메인 퀘스트를 따라야 길이 열려요
    const S = C.story || { ch: 0, on: false };
    if (MAP.town && to === 0 && S.ch === 0 && !S.on) return '하엘의 부탁을 먼저 들어요 · 광장 서쪽 의뢰 게시판';
    if (g && MAP.zone >= 0 && (ZONES[MAP.zone].region || 0) !== r) {
      const idx = STORY.findIndex(c => c.boss === g.boss);
      if (idx >= 0 && S.ch <= idx) return (C.bossKillsBy && C.bossKillsBy[g.boss]) ? `등불의 조각을 하엘에게 건네야 길이 열려요 · ${STORY[idx].title}` : g.text;
    }
    return null;
  }
  if (!g || MAP.zone < 0 || (ZONES[MAP.zone].region || 0) === r || (C.bossKillsBy && C.bossKillsBy[g.boss])) return null;
  return g.text;
}
function useFerry() {
  if (MAP.town && !C.ferry) { setStatus('안개 늪에 한 번 가 봐야 사공이 배를 띄워 줘요 (무너진 사당 동쪽)', 3.5); return; }
  sound('oar');
  if (MAP.town) changeZone(ZONES.findIndex(z => z.ferry), 'ferry', `나룻배를 타고 안개 늪으로<small>${ZONES.find(z => z.ferry).name} · 몬스터 Lv ${areaLevel(ZONES.findIndex(z => z.ferry))}~</small>`);
  else changeZone(-1, 'ferry');
}
function buildSign(ex) {
  const dir = ex.x < 0 ? -1 : 1;
  capsule([ex.x - dir * 1.2, ex.y - 1.6, 0], [ex.x - dir * 1.2, ex.y - 1.6, 1.4], .07, .06, () => WOOD_DARK, 'solid');
  box(ex.x - dir * 1.2 - .1, ex.y - 2.2, 1.0, ex.x - dir * 1.2 + .1, ex.y - 1.0, 1.3, WOOD, 4);
  castShadow(ex.x - dir * 1.2, ex.y - 1.6, 1, .5);
}
/* ---------- 이정표 돌 and 귀환 (기획 「마을과 사냥터」 마을 시설) ---------- */
// every zone entrance has a waystone: walk up to it once and it remembers the place; F at any waystone (or the one
// in town) opens the list of places you can step to. Holding B for three seconds takes you home and leaves a lantern
// gate where you stood; the gate in town takes you straight back to it.
const RUNE_C = [140, 230, 255], WAY_STONE = [118, 120, 128];
function buildWaystone(w) {
  for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + .3; sphere(w.x + Math.cos(a) * .55, w.y + Math.sin(a) * .55, .05, .13, STONE_GREY, 'rough'); }
  box(w.x - .28, w.y - .2, 0, w.x + .28, w.y + .2, 1.5, WAY_STONE, 9);
  box(w.x - .22, w.y - .16, 1.5, w.x + .22, w.y + .16, 1.75, WAY_STONE, 10);
  sphere(w.x, w.y, 1.95, .17, RUNE_C, 'gloss'); glowSpots.push({ x: w.x, y: w.y, z: 1.95, c: 0, ph: 1 });
  for (const sd of [-1, 1]) for (let z = .5; z < 1.4; z += .3) sphere(w.x + sd * .12, w.y + .21, z, .04, RUNE_C, 'gloss');   // runes on the camera side too
  for (let z = .4; z < 1.4; z += .32) sphere(w.x + .29, w.y, z, .05, RUNE_C, 'gloss');   // a column of runes facing the path
  glowSpots.push({ x: w.x + .3, y: w.y, z: .9, c: 0, ph: 0 });
  castShadow(w.x, w.y, 1, .45);
}
const nearWay = () => { const w = MAP.way, p = G.player; return w && p && !G.over && Math.hypot(w.x - p.x, w.y - p.y) < 2.1 ? w : null; };
const portalSpot = () => (MAP.town ? (C.portal && MAP.portal) : C.portal && C.portal.zone === MAP.zone && C.portal.seed === MAP.seed ? C.portal : null);
const nearPortal = () => { const q = portalSpot(), p = G.player; return q && p && !G.over && Math.hypot(q.x - p.x, q.y - p.y) < 1.8 ? q : null; };
function registerWay() {
  C.ways = C.ways || [0];
  if (MAP.town || !MAP.way || C.ways.includes(MAP.zone)) return;
  const p = G.player;
  if (Math.hypot(MAP.way.x - p.x, MAP.way.y - p.y) > 2.4) return;
  C.ways.push(MAP.zone); saveDirty = true; sound('rare');
  toast(`이정표 돌 등록<small>${ZONES[MAP.zone].name} · 이제 아무 이정표 돌에서 F로 올 수 있어요</small>`, 2.6);
  burst(MAP.way.x, MAP.way.y, 1.6, 16, RUNE_C);
}
function usePortal() {
  if (MAP.town) { const P = C.portal; changeZone(P.zone, 'portal', `등불 문을 지나 돌아왔어요<small>${ZONES[P.zone].name}</small>`); }
  else changeZone(-1, 'portal', `등불 문을 지나 ${TOWN_NAME}으로<small>마을 광장의 등불 문으로 다시 돌아갈 수 있어요</small>`);
}
function updateRecall(dt) {
  const p = G.player;
  if (MAP.town || G.over || G.changing || !G.keys.has('b') || p.atk > 0 || p.roll > 0 || p.pull > 0) { p.recall = 0; return; }
  p.recall = (p.recall || 0) + dt;
  if (Math.random() < dt * 20) { const a = Math.random() * 6.283; G.sparks.push({ x: p.x + Math.cos(a) * .7, y: p.y + Math.sin(a) * .7, z: .1, vx: 0, vy: 0, vz: 2.5, t: 0, life: .5, color: LAMP_C, small: true }); }
  if (p.recall >= 3) {
    p.recall = 0;
    C.portal = { zone: MAP.zone, seed: MAP.seed, x: p.x, y: p.y }; saveDirty = true;
    sound('level');
    changeZone(-1, 'portal', `귀환 · ${TOWN_NAME}<small>떠난 자리에 등불 문이 남았어요 · 광장의 등불 문으로 돌아가요</small>`);
  }
}
function drawRecall() {
  const p = G.player;
  if (!(p.recall > 0)) return;
  const k = p.recall / 3, pts = [], n = 40;
  for (let i = 0; i < n * k; i++) { const a = -Math.PI / 2 + i / n * 6.283, q = project(p.x + Math.cos(a) * .9, p.y + Math.sin(a) * .9, .02); pts.push([q.sx, q.sy], [q.sx + 1, q.sy]); }
  drawDots(pts, rgb(...LAMP_C));
}
// the lantern gate: an upright ring of lamp light with a slow swirl of sparks inside it
function drawPortal() {
  const q = portalSpot();
  if (!q) return;
  drawGate(q.x, q.y, G.time);
}
const GATE_PAL = { lamp: [[255, 196, 96], [255, 250, 220], [255, 190, 100], [255, 246, 210], LAMP_C], next: [[110, 190, 255], [230, 248, 255], [120, 200, 255], [220, 244, 255], [150, 220, 255]], back: [[255, 206, 110], [255, 250, 220], [255, 200, 120], [255, 246, 210], [255, 226, 138]], lock: [[170, 60, 50], [230, 110, 90], [150, 50, 44], [200, 90, 70], [190, 70, 60]] };
function drawGate(x, y, t, pal = GATE_PAL.lamp, still = false) {
  const R0 = .78, Z0 = 1.2, n = 22, at = a => [x + Math.cos(a) * R0 * .7, y - Math.cos(a) * R0 * .7, Z0 + Math.sin(a) * R0 * 1.25];
  for (let k = 0; k < n; k++) {
    const a0 = k / n * 6.283, a1 = (k + 1) / n * 6.283, hot = (k + Math.floor(t * 8)) % 6 === 0;
    capsule(at(a0), at(a1), .11, .11, () => hot && !still ? pal[1] : pal[0], 'gloss');
  }
  for (const sd of [-1, 1]) sphere(x + sd * R0 * .7, y - sd * R0 * .7, .12, .16, STONE_GREY, 'rough');   // two footing stones
  // the swirl: screen-space dots spiralling in, bright in the middle
  const warm = [], hotP = [];
  if (still) { ring(x, y, .95, 26, pal[4], true); return; }
  for (let k = 0; k < 70; k++) {
    const f = ((k * .137 + t * .35) % 1), a = k * 2.399 + t * 2.2, r = (1 - f) * .95;
    const pt = project(x + Math.cos(a) * r * R0 * .7, y - Math.cos(a) * r * R0 * .7, Z0 + Math.sin(a) * r * R0 * 1.25);
    (r < .35 ? hotP : warm).push([Math.round(pt.sx), Math.round(pt.sy)]);
  }
  drawDots(warm, rgb(...pal[2])); drawDots(hotP, rgb(...pal[3]));
  ring(x, y, .95, 26, pal[4], true);
  castShadow(x, y, .1, .7, 1, .4);
}
function wayDest(z) { return z < 0 ? TOWN_NAME + ' (마을)' : `구역 ${z + 1} ${ZONES[z].name}`; }
function renderWays(box) {
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'thead';
  head.innerHTML = `<b style="color:rgb(${RUNE_C.join(',')})">이정표 돌</b> <span>가 본 구역 입구로 바로 가요</span><button type="button" id="tclose">닫기 (Esc)</button>`;
  box.appendChild(head);
  const body = document.createElement('div'); body.className = 'tbody'; body.style.flexDirection = 'column';
  box.appendChild(body);
  const ways = C.ways || [0];
  const go = z => () => { closeTown(); changeZone(z, 'way', z < 0 ? undefined : `이정표 돌 · ${ZONES[z].name}<small>몬스터 Lv ${areaLevel(z)}~${Math.min(LV_CAP, areaLevel(z) + 1)} · ${resText(REGION_RES[ZONES[z].region || 0])}</small>`); };
  const row = (label, sub, z, here) => { const b = btn(`${label}  ·  ${sub}`, go(z), here); b.style.textAlign = 'left'; b.style.width = '100%'; return b; };
  if (!MAP.town) body.appendChild(row(wayDest(-1), '상점·대장간·창고', -1, false));
  if (MAP.town && (C.ways || []).length >= 3) {   // 균열 던전: from town only, once a few waystones are known
    const h = document.createElement('div'); h.className = 'hint'; h.style.margin = '10px 0 4px'; h.textContent = `균열 던전 · 최고 ${C.riftBest || 0}층 · 내려갈수록 강한 적과 좋은 보상`;
    body.appendChild(h);
    const rb = (d, t) => { const b = btn(t, () => { closeTown(); startRift(d); }); b.style.textAlign = 'left'; b.style.width = '100%'; body.appendChild(b); };
    rb(1, `균열 1층부터  ·  Lv ${riftLevel(1)}`);
    if ((C.riftBest || 0) >= 5) { const d = Math.floor(C.riftBest / 5) * 5; rb(d, `균열 ${d}층부터  ·  Lv ${riftLevel(d)}`); }
    // 균열 상점: shards from guardians buy sure things
    const h2 = document.createElement('div'); h2.className = 'hint'; h2.style.margin = '8px 0 4px'; h2.textContent = `균열 상점 · 가진 조각 ${C.riftShards || 0}개`; body.appendChild(h2);
    const L = Math.min(LV_CAP, C.level || 1);
    const buy = (cost, label, make) => { const b = btn(`${label}  ·  조각 ${cost}개`, () => {
      if ((C.riftShards || 0) < cost) { setStatus('균열 조각이 모자라요', 2); sound('fail'); return; }
      const it = make(); if (it && bagPut(it) < 0) { setStatus('가방에 자리가 없어요', 2); sound('fail'); return; }
      C.riftShards -= cost; saveDirty = true; sound('salvage'); setStatus(it ? `${BASES[it.base].name} 획득` : '구매했어요', 2.5); renderWays(box);
    }); b.style.textAlign = 'left'; b.style.width = '100%'; body.appendChild(b); };
    const pool = () => Object.keys(BASES).filter(id => !BASES[id].fixed && BASES[id].slot);
    buy(12, '에픽 장비 상자 (무작위 부위)', () => { const p = pool(); return maybeSet(makeItem(p[Math.random() * p.length | 0], 3, L)); });
    buy(30, '레전더리 장비 상자 (무작위 부위)', () => { const p = pool(); return maybeSet(makeItem(p[Math.random() * p.length | 0], 4, L)); });
    buy(80, '고유 장비 (계획된 6종 중 하나)', () => makeItem(PLAN_UQ[Math.random() * PLAN_UQ.length | 0], 5, L));
    buy(5, '강화 가루 30개', () => { C.dust = (C.dust || 0) + 30; return null; });
  }
  REGIONS.forEach((R, r) => {
    const zs = ZONES.map((Z, z) => z).filter(z => (ZONES[z].region || 0) === r);
    const h = document.createElement('div'); h.className = 'hint'; h.style.margin = '10px 0 4px'; h.textContent = R.name;
    body.appendChild(h);
    if (r === 0 && (C.bossGone || []).length) { const n = document.createElement('div'); n.className = 'hint'; n.style.fontSize = '12px'; n.textContent = '☠ 표시: 이번 길에서 잡은 보스예요. 등불에서 길을 바꾸면 다시 나와요.'; body.appendChild(n); }
    for (const z of zs) {
      const nd = (C.bossGone || []).filter(k => k.startsWith(`${z}:${C.seeds[z]}:`)).length;
      if (ways.includes(z)) { const r0 = row(wayDest(z), `Lv ${areaLevel(z)}~${Math.min(LV_CAP, areaLevel(z) + 1)}${nd ? `  ·  ☠ 보스 처치${nd > 1 ? ' ×' + nd : ''}` : ''}`, z, z === MAP.zone); if (nd) r0.title = '이번 길에서 잡은 보스는 등불에서 길을 바꿀 때까지 다시 나오지 않아요'; body.appendChild(r0); }
      else { const d = document.createElement('div'); d.className = 'hint'; d.textContent = `구역 ${z + 1} ${ZONES[z].name} · 아직 이정표 돌을 만지지 않았어요`; body.appendChild(d); }
    }
  });
  $('tclose').addEventListener('click', closeTown);
}
// wipe everything baked for the previous map
function resetWorld() {
  OBSTACLES.length = 0; tufts.length = 0; leaves.length = 0; glowSpots.length = 0; fires.length = 0; beacons.length = 0;
  applyRegion(MAP.cave ? 'cave' : MAP.region || 0);
  kinds.fill(0); ground.fill(0); shadowMask.fill(0); staticShadow.fill(0);
}
function bake() {
  window.ROD_TIPS = []; window.BAKING = true; queueMicrotask(() => { window.BAKING = false; });   // tall props get attached shadows while baking
  resetWorld();
  setClip(0, 0, W - 1, H - 1);
  placeObstacles();
  mustSee = [...MAP.chests, ...(MAP.ferry ? [MAP.ferry, { x: MAP.ferry.sx, y: MAP.ferry.sy }] : []), ...MAP.exits.map(e => ({ x: e.x - Math.sign(e.x - 30) * 1.2, y: e.y - 1.6 }))].map(m => ({ u: (m.x - m.y) / R2, v: (m.x + m.y) / R2 }));
  buildWalkGrid();
  zb.fill(-1e9);
  pix.fill(WHITE);
  const lavaOn = MAP.region === 5 && MAP.hazards && MAP.hazards.length; lavaPx = [];
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy, i);
    if (!c) continue;
    if (lavaOn) { const z = hazardAt(g.x, g.y, 'lava'); if (z && z.w > -1.1) lavaPx.push(i, g.x, g.y, z.w); }
    pix[i] = c; ground[i] = 1;
    zb[i] = (g.x + g.y) / R2 * COS;
  }
  growGrass();
  // thin out swaying grass deep in the forest: it costs time every frame
  const keep = tufts.filter(t => { const g = unproject(t.ix, t.iy); return mapDistFast(g.x, g.y) < 4 || hash(t.ix * 1.3, t.iy * .7) < .3; });
  tufts.length = 0; for (const t of keep) tufts.push(t);
  groundZ.set(zb);
  decorateField();
  for (const p of MAP.pois) buildPoi(p);
  for (const ex of MAP.exits) buildSign(ex);
  if (MAP.way) buildWaystone(MAP.way);
  if (MAP.town) buildTown();
  if (MAP.ferry) {   // the punt back to town, tied to a post with a lamp
    const f = MAP.ferry;
    buildBoat(f.x, f.y, f.yaw);
    capsule([f.sx, f.sy, 0], [f.sx, f.sy, 1.5], .08, .07, () => WOOD_DARK, 'solid');
    sphere(f.sx + .25, f.sy - .25, 1.2, .15, LAMP_C, 'gloss');
    glowSpots.push({ x: f.sx + .25, y: f.sy - .25, z: 1.2, c: 2, ph: 0 });
    castShadow(f.sx, f.sy, .8, .3);
  }
  bucketLeaves();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  bakedPix.set(pix);
  bakedZ.set(zb);
  LAVA = new Float32Array(lavaPx); lavaPx = null;
}
// 용암 디테일: the seams are repainted every frame: slow churning flow, drifting black crust plates with hot cracks,
// bubbles that swell and pop, a crusted lip with embers, and a flickering warm glow thrown on the ground round them
let LAVA = new Float32Array(0), lavaPx = null;
// 균열: two counter-turning rings of light round each rift, a pale column rising out of it, motes falling in
function drawTraps() {
  const P = G.player;
  for (const h of MAP.hazards) {
    if (h.kind !== 'trap' || Math.hypot(h.x - P.x, h.y - P.y) > 18) continue;
    const ph = trapPhase(h);
    if (ph > 1.9 && ph <= 2.6) {   // warning: the rim blinks red and the plate shivers
      if (Math.floor(G.time * 12) % 2) { const pts = []; for (let t = -h.r; t <= h.r; t += .08) for (const [a, b] of [[t, -h.r], [t, h.r], [-h.r, t], [h.r, t]]) { const q = project(h.x + a, h.y + b, .03); pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, rgb(255, 80, 60)); }
      for (let k = 0; k < 4; k++) { const q = project(h.x + (hash(k, 1) - .5) * h.r * 1.6, h.y + (hash(k, 2) - .5) * h.r * 1.6, .05 + (ph - 1.9) * .15); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]], rgb(230, 230, 240)); }
    } else if (ph > 2.6) {   // the spikes: a bed of steel points, fast out, drawn as live shapes
      const k = Math.min(1, (ph - 2.6) / .08), hgt = .75 * k * (ph > 3.05 ? (TRAP_T - ph) / .15 : 1);
      for (let a = -h.r + .2; a < h.r; a += .32) for (let b = -h.r + .2; b < h.r; b += .32) {
        const x = h.x + a, y = h.y + b;
        capsule([x, y, 0], [x, y, hgt], .09, .01, () => [214, 214, 230], 'gloss');
      }
    }
  }
}
function drawRifts() {
  if (MAP.region === 4 && MAP.hazards) return drawTraps();
  if (MAP.region !== 7 || !MAP.hazards) return;
  const t = STILL ? 0 : G.time, P = G.player;
  for (const h of MAP.hazards) {
    if (!h.to || Math.hypot(h.x - P.x, h.y - P.y) > 18) continue;
    const a0 = [], a1 = [], col = [], cool = (P.riftCd || 0) > 0;
    for (let a = 0; a < 6.283; a += .09) {
      const r1 = h.r * 1.15 + Math.sin(a * 3 + t * 2) * .08, q = project(h.x + Math.cos(a + t * .8) * r1, h.y + Math.sin(a + t * .8) * r1, .03);
      if (Math.sin(a * 5 + t * 3) > -.2) a0.push([q.sx | 0, q.sy | 0]);
      const r2 = h.r * .6, q2 = project(h.x + Math.cos(a - t * 1.3) * r2, h.y + Math.sin(a - t * 1.3) * r2, .03);
      if (Math.sin(a * 4 - t * 4) > .3) a1.push([q2.sx | 0, q2.sy | 0]);
    }
    for (let z = 0; z < 2.6; z += .08) { const q = project(h.x, h.y, z); if (bayerAt(q.sx | 0, (q.sy | 0) + ((t * 20) | 0)) < .55 - z * .2) col.push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
    drawDots(a0, cool ? rgb(120, 90, 180) : rgb(200, 170, 255)); drawDots(a1, rgb(255, 255, 255)); drawDots(col, rgb(214, 196, 255));
  }
}
function drawLava() {
  if (!LAVA.length || MAP.region !== 5) return;
  const t = STILL ? 0 : G.time, y0 = clipY0 * W, y1 = (clipY1 + 1) * W;
  const fl = .75 + .25 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
  for (let n = 0; n < LAVA.length; n += 4) {
    const i = LAVA[n]; if (i < y0 || i >= y1) continue;
    const ix = i % W; if (ix < clipX0 || ix > clipX1) continue;
    if (bakedZ[i] !== groundZ[i]) continue;                    // a rock or prop baked on top: leave it
    const iy = (i / W) | 0, x = LAVA[n + 1], y = LAVA[n + 2], w = LAVA[n + 3], b = bayerAt(ix, iy);
    if (w <= 0) {                                              // the glow on the ground round the seam
      const k = (1 + w / 1.1) * fl;
      if (b < k * .55) { const c = pix[i], cr = c & 255, cg = (c >> 8) & 255, cb = (c >> 16) & 255;
        pix[i] = rgb(Math.min(255, cr + 70 * k + 20), Math.min(255, cg + 26 * k), Math.max(0, cb - 10)); }
      continue;
    }
    if (w < .2) {                                              // crusted lip, embers winking in it
      const e = hash(ix * 3 + ((t * 2) | 0), iy * 5);
      pix[i] = e > .93 ? rgb(255, 150, 60) : b < .5 ? rgb(22, 16, 18) : rgb(52, 32, 28);
      continue;
    }
    // crust plates drift over the flow; their edges glow
    const pl = noise(x * 1.6 - t * .09, y * 1.6 + t * .05);
    if (w > .55 && pl > .64) {
      if (pl < .675) { pix[i] = b < .5 ? rgb(255, 200, 90) : rgb(240, 110, 40); continue; }
      const sh = hash(ix >> 1, iy >> 1);
      pix[i] = sh < .15 ? rgb(70, 40, 34) : pl > .72 ? rgb(30, 22, 24) : rgb(46, 30, 30);
      continue;
    }
    // the flow: bright veins that move, deep red pools between
    let f = noise(x * 2.1 + t * .35, y * 2.1 - t * .2) * .6 + noise(x * 5 - t * .6, y * 4 + t * .3) * .4;
    f += Math.min(.3, (w - .2) * .4);
    // bubbles: one per cell, swells then pops
    const cx = Math.floor(x * 1.4), cy = Math.floor(y * 1.4), ph = (t * .7 + hash(cx, cy) * 9) % 3;
    if (ph < 1 && w > .5) {
      const bx = (cx + .5) / 1.4, by = (cy + .5) / 1.4, rr = ph * .22, dd = Math.hypot(x - bx, (y - by));
      if (Math.abs(dd - rr) < .045) f = 1.2; else if (dd < rr) f = .95;
    }
    pix[i] = f > 1 ? rgb(255, 246, 190) : f > .78 ? rgb(255, 214, 110) : f > .62 ? (b < .5 ? rgb(255, 170, 70) : rgb(250, 136, 48))
      : f > .48 ? rgb(226, 86, 36) : f > .36 ? (b < .5 ? rgb(170, 48, 28) : rgb(200, 64, 30)) : rgb(120, 30, 24);
  }
  // heat: now and then a puff of dark smoke lifts off a seam
  if (!STILL && Math.random() < .08) {
    const h = MAP.hazards[Math.floor(Math.random() * MAP.hazards.length)], a = Math.random() * 6.283;
    G.sparks.push({ x: h.x + Math.cos(a) * h.r * .4, y: h.y + Math.sin(a) * h.r * .4, z: .2, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, vz: .8, t: 0, life: 1.2, color: [60, 50, 52], small: false });
  }
}

/* ---------- the character: persists between sessions ---------- */
const SAVE_KEYS = ['dither-crawl-stage1', 'dither-crawl-slot2', 'dither-crawl-slot3'];   // 저장 슬롯 3개 (1번은 예전 저장 그대로)
let saveSlot = 0; try { saveSlot = Math.max(0, Math.min(2, +(localStorage.getItem('dc_slot') || 0))); } catch (e) {}
let SAVE_KEY = SAVE_KEYS[saveSlot];
let musVol = 1, sfxVol = 1; try { musVol = +(localStorage.getItem('dc_musvol') ?? 1); sfxVol = +(localStorage.getItem('dc_sfxvol') ?? 1); } catch (e) {}
let C = null;      // level, xp, gold, dust, equip, bag
let ST = null;     // numbers worked out from the equipment
const newSeeds = () => ZONES.map(() => 1 + Math.floor(Math.random() * 1e6));
function newCharacter() {
  const c = { level: 1, xp: 0, gold: 0, dust: 0, statPoints: 0, stats: { str: 0, dex: 0, vit: 0, wil: 0 }, potions: 3, clears: 0, cp: 0, zone: 0, ways: [0], portal: null, mastery: {}, skills: { picks: {}, ranks: {} }, seeds: newSeeds(), opened: [], found: [], stash: Array(40).fill(null), equip: {}, bag: Array(BAG_W * BAG_H).fill(null) };
  for (const s of SLOTS) c.equip[s.id] = null;
  c.equip.main = makeItem('wpn_1h_001', 0, 1);
  c.stash = Array(STASH_W * STASH_H).fill(null); c.stashGrid = 1; c.bagGrid = 1;
  c.stashTabs = [c.stash, Array(STASH_W * STASH_H).fill(null), Array(STASH_W * STASH_H).fill(null)]; c.stashTab = 0;
  return c;
}
function loadCharacter() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const c = JSON.parse(raw);
      for (const it of [...Object.values(c.equip), ...c.bag, ...(c.stash || [])]) if (it && it.uid >= itemUid) itemUid = it.uid + 1;
      if (!c.seeds) c.seeds = newSeeds();
      if (!c.ways) c.ways = [0];
      if (!c.mastery) {   // saves from before 숙련도: count everything so far toward the weapon in hand
        const k = (c.equip.main && BASES[c.equip.main.base] && BASES[c.equip.main.base].kind) || 'slash';
        let xp = c.xp || 0; for (let l = 1; l < c.level; l++) xp += 80 * Math.pow(l, 2.25) + 120;
        c.mastery = { [k]: { xp, lv: 1 } };
      }
      if (!c.skills) c.skills = { picks: {}, ranks: {} };
      if (c.stats && c.stats.wil == null) c.stats.wil = 0;   // 의지 came later
      while (c.seeds.length < ZONES.length) c.seeds.push(1 + Math.floor(Math.random() * 1e6));   // new zones since this save
      return c;
    }
  } catch (e) { /* storage blocked or broken: start fresh */ }
  return newCharacter();
}
let saveDirty = false, saveTimer = 0;
// 죽음: 50레벨부터 이번 레벨 경험치의 10%를 잃어요 (레벨은 내려가지 않아요)
function deathText() {
  if (C.level < 50) return '쓰러졌다… 잃은 것은 없어요(50레벨 전). 어디서 다시 시작할지 고르세요';
  const lost = Math.min(C.xp, Math.round(xpNeed(C.level) * .1)); C.xp -= lost; saveDirty = true;
  return `쓰러졌다… 경험치 ${lost.toLocaleString()}을 잃었어요. 어디서 다시 시작할지 고르세요`;
}
let noSave = !!window.TRAIN;
function save() { if (noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(C)); } catch (e) { /* ignore */ } saveDirty = false; }
const xpNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
const mobXp = l => Math.round(6 * Math.pow(l, 1.4) + 6);
const hitDamage = l => 10.5 * Math.pow(1.07, l - 1) * (1 + Math.max(0, l - 24) * .012) * riftMul('dmg');   // one ordinary enemy hit at that level; past the canyon each level hits a little harder

function computeStats() {
  const eq = C.equip, items = SLOTS.map(s => eq[s.id]).filter(Boolean);
  let armorSum = 0, hpSum = 0, block = 0;
  for (const it of items) { const s = itemStats(it); armorSum += s.armor; hpSum += s.hp; block += s.block; }
  const P = { str: 0, dex: 0, vit: 0, wil: 0, ...(C.stats || {}) }, wb = eq.main ? BASES[eq.main.base] : FIST;
  const SB = setBonuses(items), oitems = items.concat(SB.pseudo, paraPseudo());   // 전설 레벨 포인트도 옵션처럼   // 세트 보너스는 옵션처럼 더해요
  const sb = statBonus(P, wb.stat || '힘');
  const st = {
    armor: Math.round(armorSum * (1 + optSum(oitems, 'armor') / 100)) + P.str,
    maxMp: Math.round(40 + C.level * 2 + (P.dex || 0) * 1.5 + P.wil * 2 + optSum(oitems, 'mp')), mregen: optSum(oitems, 'mregen'),
    maxHp: Math.round(60 * hpScale(C.level) + hpSum + optSum(oitems, 'hp')) + P.vit * 4,
    block: block ? Math.min(50, block + optSum(oitems, 'block')) : 0,
    atk: optSum(oitems, 'atk') + sb.atk, crit: Math.min(60, 5 + optSum(oitems, 'crit')), aspd: optSum(oitems, 'aspd') + sb.aspd,
    fire: optSum(oitems, 'fire'), cold: optSum(oitems, 'cold'), light: optSum(oitems, 'light'),
    onkill: optSum(oitems, 'onkill'), regen: optSum(oitems, 'regen'), move: optSum(oitems, 'move'), gold: optSum(oitems, 'gold'),
    resFire: Math.round(optSum(oitems, 'res_fire') + P.wil * .25), resCold: Math.round(optSum(oitems, 'res_cold') + P.wil * .25), resLight: Math.round(optSum(oitems, 'res_light') + P.wil * .25),
    kbBonus: (C.equip.off && BASES[C.equip.off.base] && BASES[C.equip.off.base].slot === 'off' && !BASES[C.equip.off.base].kind) ? .35 : 0,
    cdr: Math.min(40, Math.round(P.wil * .3 * 10) / 10),
  };
  st.fx = {};   // 고유 effects worn: id → strength (1 고유, .5 레전더리); the strongest counts
  for (const it of items) { const f = itemFx(it); if (f) st.fx[f.id] = Math.max(st.fx[f.id] || 0, f.k); }
  for (const id of SB.fx) st.fx[id] = 1; st.sets = SB.n;   // 세트 4개: 그 세트의 전설 효과를 온전한 세기로
  const main = eq.main, off = eq.off;
  st.mainBase = main ? BASES[main.base] : FIST;
  st.dual = !!(main && off && BASES[off.base].kind === 'stab');
  st.interval = Math.max(.12, st.mainBase.interval / (1 + st.aspd / 100) * (st.dual ? .87 : 1));
  // average damage per second, for the sheet and the tooltip compare
  const handAvg = it => { if (!it) return (FIST.min + FIST.max) / 2; const s = itemStats(it); return (s.min + s.max) / 2; };
  const avg = st.dual ? (handAvg(main) + handAvg(off)) / 2 : handAvg(main);
  const elem = (st.fire + st.cold + st.light) / 100;
  st.dps = avg * ((1 + st.atk / 100) * (1 + st.crit / 100) + elem) / st.interval;
  return st;
}
// 힘·민첩 add damage, more when they are the weapon's main stat; 민첩 also speeds attacks; 활력 adds health
const STAT_INFO = [
  ['str', '힘', '공격력 +0.5% (주 능력치면 +1%) · 방어도 +1'],
  ['dex', '민첩', '공격력 +0.5% (주 능력치면 +1%) · 공격 속도 +0.3%'],
  ['vit', '활력', '최대 체력 +4'],
  ['wil', '의지', '스킬 재사용 대기 −0.3% (최대 40%) · 모든 저항 +0.25% · 최대 마나 +2'],
];
function statBonus(P, main) {
  const both = main.includes('+'), per = name => (main.includes(name) ? (both ? .75 : 1) : .5);
  const wil = main.includes('의지') ? (P.wil || 0) * 1.1 : 0;   // 지팡이: 의지 drives the magic
  return { atk: Math.round((P.str * per('힘') + P.dex * per('민첩') + wil) * 10) / 10, aspd: Math.round(P.dex * .3 * 10) / 10 };
}
function damageReduction(armor, attackerLevel) {
  return Math.min(.75, armor / (armor + 40 * Math.pow(1.075, attackerLevel - 1)));
}

/* ---------- state ---------- */
const G = {
  time: 0, hitstop: 0, shake: 0, kills: 0, over: false, paused: false, area: 0, cleared: false,
  player: null, enemies: [], floaters: [], sparks: [], drops: [], arrows: [], lobs: [], orbs: [], mists: [], clouds: [], zaps: [], ashes: [], clones: [], bombs: [], flames: [], foeArrows: [], motes: [], skillQ: [], traps: [], discs: [], fields: [], hammers: [], poofs: [], cds: {},
  mouse: null, keys: new Set(), trail: null, lit: [true, false], cam: null, fx: [], pxs: [], spikes: [], chests: [], changing: false, exitCd: 0,
};
function newPlayer(at) {
  const l = MAP.lanterns[C.cp || 0] || MAP.lanterns[0] || { x: 0, y: 0 };   // 동굴엔 등불이 없어요
  const [x, y] = at || [l.x + 1.2, l.y + 1];
  return { x, y, vx: 0, vy: 0, yaw: .6, hp: ST.maxHp, walk: 0,
    atk: 0, atkDur: .22, atkDir: 1, atkCd: 0, hitSet: new Set(), queued: false, offTurn: false, shot: false,
    roll: 0, rollCd: 0, rx: 0, ry: 0, iframe: 0, hurt: 0, heal: 0, goto: null, slow: 0, at: null, act: null };
}
const LV_CAP = 60;   // the highest monster level so far (the end of the red canyon)
const areaLevel = a => G.rift && a === G.rift.z ? G.rift.L : a < 0 ? 1 : Math.min(LV_CAP - 1, ZONES[a].base + Math.min(2, C.clears || 0));
// keys for things found or opened on this layout of this zone
const spotKey = (kind, i) => `${kind}${MAP.zone}:${MAP.seed}:${i}`;
const restState = type => type === 'spore' || type === 'wisp' ? 'idle' : 'chase';
const isToad = e => e.type === 'toad' || e.kind === 'toad';
// 레벨 색: red when the foe outlevels you, orange a little above, green below, cream even
const lvColor = e => { const dl = (e.lvl || 1) - (C.level || 1); return dl >= 3 ? '#ff5a48' : dl >= 1 ? '#ffb070' : dl <= -3 ? '#6ad070' : dl <= -1 ? '#b8e090' : '#f0e4c8'; };
const MOB_NAMES = { horn: '이끼뿔', fox: '가시덤불 여우', spore: '포자 버섯', toad: '혀 두꺼비', lancer: '갈대 창병', wisp: '서리불 도깨비', beetle: '바위 갑충', bat: '불씨 박쥐', raider: '협곡 약탈자', wolf: '서리 늑대', golem: '얼음 갑충', warden: '녹슨 파수꾼', armor: '번개 맞은 갑옷', xbow: '성벽 석궁병', slime: '용암 슬라임', crow: '재 까마귀', obsidian: '흑요석 골렘', thunderbird: '천둥 깃털 새', stoneguard: '번개돌 파수꾼', windsprite: '바람 정령', mote: '떠도는 점', mirror: '거울 그림자', shard: '깨진 별 조각', goblin: '보물 고블린', rival: '차원 너머의 모험가' };
const mobName = e => affixName(e) + mobBaseName(e);
const mobBaseName = e => e.ename || (e.type === 'elite' ? ELITE_NAME(e) : MOB_NAMES[e.alias] || (e.frost && isBeetle(e) ? '얼음 갑충' : MOB_NAMES[e.type]) || '몬스터');
const ELITE_NAME = e => e.ename ? e.ename : isToad(e) ? (e.frost ? '서리 두꺼비' : '안개 두꺼비') : e.kind === 'furnace' ? '용광로 갑충' : '큰뿔 이끼뿔';
// 몬스터 속성 저항 (기획 「피해 공식」: 적의 저항은 속성 추가 피해에만). Each hunting ground resists its own element
// and is weak to the opposite one; a few kinds lean further. Negative = takes more. Capped at 75%.
const REGION_RES = [{ fire: 0, cold: 0, light: 0 }, { fire: -25, cold: 50, light: 0 }, { fire: 50, cold: -25, light: 0 }, { fire: -25, cold: 50, light: 0 }, { fire: 0, cold: -25, light: 50 }, { fire: 60, cold: -30, light: 0 }, { fire: -15, cold: 0, light: 60 }, { fire: 35, cold: 35, light: 35 }];
const KIND_RES = {
  spore: { fire: -25 }, wisp: { cold: 25, fire: -15 }, toad: { light: -20 }, bat: { fire: 75 }, beetle: { light: 25 }, raider: { fire: 25, cold: -10 },
  furnace: { fire: 75, cold: -40 }, frost: { cold: 60, fire: -30, light: 15 }, ashlord: { fire: 70, cold: -30 }, rift: { fire: 45, cold: 45, light: 45 }, queen: { cold: 60, fire: -25 }, redback: { fire: 60, cold: -25, light: 25 }, keeper: { light: 60, cold: 40 }, ordun: { fire: -30, cold: 20 },
};
function resOf(e, region = (typeof MAP !== 'undefined' && MAP && MAP.region) || 0) {
  const r = { ...REGION_RES[region] }, k = KIND_RES[e.kind] || KIND_RES[e.type === 'boss' ? 'ordun' : e.type] || {};
  for (const el in k) r[el] = Math.min(75, r[el] + k[el]);
  return r;
}
const RES_NAME = { fire: '불', cold: '냉기', light: '번개' };
function resText(r) {
  const strong = Object.keys(r).filter(k => r[k] > 0).map(k => `${RES_NAME[k]} ${r[k]}%`), weak = Object.keys(r).filter(k => r[k] < 0).map(k => `${RES_NAME[k]} ${-r[k]}%`);
  return [strong.length ? '저항 ' + strong.join(' · ') : '', weak.length ? '약점 ' + weak.join(' · ') : ''].filter(Boolean).join(' / ') || '속성 저항 없음';
}
// 기획 「사냥터별 적과 보스」 4·6·7·8: each region's monsters are drawn and moved by one of the earlier kinds,
// in that region's own colours, and some add a trick of their own (see mobTrick)
const MOB_ALIAS = {};
[
  ['warden', 'lancer', '녹슨 파수꾼', [[70, 40, 30], [150, 84, 50], [214, 150, 100]], 1.3],
  ['armor', 'horn', '번개 맞은 갑옷', [[44, 48, 62], [110, 118, 140], [214, 222, 240]], 1.1],
  ['xbow', 'raider', '성벽 석궁병', [[40, 44, 60], [90, 96, 120], [190, 190, 200]], 1],
  ['slime', 'toad', '용암 슬라임', [[90, 20, 10], [220, 90, 30], [255, 220, 120]], 1],
  ['crow', 'bat', '재 까마귀', [[20, 18, 22], [60, 56, 60], [140, 130, 130]], 1],
  ['obsidian', 'beetle', '흑요석 골렘', [[16, 12, 22], [50, 40, 70], [150, 120, 190]], 1.3],
  ['thunderbird', 'bat', '천둥 깃털 새', [[40, 50, 90], [120, 150, 220], [255, 240, 150]], 1.1],
  ['stoneguard', 'beetle', '번개돌 파수꾼', [[50, 54, 70], [120, 126, 150], [240, 230, 140]], 1.2],
  ['windsprite', 'wisp', '바람 정령', [[90, 120, 140], [170, 210, 220], [240, 255, 255]], 1],
  ['mote', 'wisp', '떠도는 점', [[40, 20, 80], [140, 100, 230], [255, 240, 255]], 1.1],
  ['mirror', 'fox', '거울 그림자', [[10, 8, 20], [40, 36, 70], [120, 110, 170]], 1.4],
  ['shard', 'horn', '깨진 별 조각', [[50, 30, 100], [170, 140, 240], [255, 250, 220]], .9],
].forEach(([id, base, name, pal, hp]) => { MOB_ALIAS[id] = { id, base, name, pal, hp }; });
// elites and bosses of the later regions, and any helper a boss calls up, wear the region palette
const REGION_MOB_PAL = {
  4: [[44, 48, 62], [110, 118, 140], [214, 222, 240]], 5: [[60, 20, 14], [180, 70, 30], [255, 200, 100]],
  6: [[40, 50, 90], [120, 150, 220], [255, 240, 150]], 7: [[30, 16, 70], [130, 90, 220], [255, 240, 255]],
};
const ELITE_OF = { 4: { kind: undefined, name: '피뢰탑 기사', r: .9 }, 5: { kind: 'furnace', name: '분화구 지기', r: 1 }, 6: { kind: undefined, name: '폭풍 부르는 사제', r: .9 }, 7: { kind: 'furnace', name: '별자리 파수꾼', r: 1 } };
const recolorCache = new Map();
function recolorFor(pal) {
  let m = recolorCache.get(pal);
  if (!m) { m = new WeakMap(); recolorCache.set(pal, m); }
  return c => {
    if (!Array.isArray(c)) return c;
    let o = m.get(c); if (o) return o;
    const l = (c[0] * .3 + c[1] * .55 + c[2] * .15) / 255;
    if (l > .93 || l < .1) o = c;   // white flashes and black eyes stay
    else { const k = clamp((l - .12) / .7, 0, 1), a = k < .5 ? pal[0] : pal[1], b = k < .5 ? pal[1] : pal[2], t = k < .5 ? k * 2 : k * 2 - 1; o = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    m.set(c, o); return o;
  };
}
/* 정예 접두어: 정예(와 이름 붙은 우두머리)는 1~2개, 20레벨부터 2개. 이름 앞에 붙고 몸 둘레에 그 색 기운이 돌아요 */
const AFFIX = {
  swift:  { n: '빠른',     c: [140, 230, 255], d: '움직임 ×1.45' },
  tough:  { n: '단단한',   c: [200, 190, 170], d: '체력 ×1.6' },
  burn:   { n: '불타는',   c: [255, 120, 40],  d: '곁에 있으면 화상' },
  split:  { n: '분열하는', c: [150, 255, 120], d: '쓰러지면 작은 무리로 갈라져요' },
  vamp:   { n: '흡혈하는', c: [230, 40, 70],   d: '때릴 때마다 체력 회복' },
  frost:  { n: '얼어붙은', c: [180, 220, 255], d: '맞으면 잠깐 느려져요' },
};
function rollAffixes(e) {
  const ids = Object.keys(AFFIX), n = e.lvl >= 20 ? 2 : 1 + (Math.random() < .3 ? 1 : 0);
  e.affix = [];
  while (e.affix.length < n) { const k = ids[Math.floor(Math.random() * ids.length)]; if (!e.affix.includes(k)) e.affix.push(k); }
  if (e.affix.includes('tough')) e.hp = e.maxHp = Math.round(e.maxHp * 1.6);
  if (e.affix.includes('swift')) e.spdK = 1.45;
}
const affixName = e => e.affix && e.affix.length ? e.affix.map(k => AFFIX[k].n).join(' ') + ' ' : '';
function affixTick(e, dt, dist) {
  if (!alive(e) || !e.affix) return;
  fxLists();
  const z = .4 + (e.r || .5) * 1.2, p = G.player;
  for (const k of e.affix) if (Math.random() < dt * 10) { const a = Math.random() * 6.283, r = (e.r || .5) * 1.1; G.bits.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, z: z * Math.random(), vx: 0, vy: 0, vz: 1.2, t: 0, life: .5, big: Math.random() < .3, c: AFFIX[k].c }); }
  if (e.affix.includes('burn') && e.awake && dist < (e.r || .8) + 1.3) {
    e.burnAura = (e.burnAura || 0) - dt;
    if (e.burnAura <= 0) { e.burnAura = .6; if (p.roll <= 0) { const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(e.lvl) * .12, e.x, e.y, e.lvl, false, 'elite'); G.atkE = was; burst(p.x, p.y, .8, 5, [255, 130, 40]); } }
  }
}
function affixOnHit(A) {   // the elite's swing landed on you
  if (!A || !A.affix) return;
  if (A.affix.includes('vamp')) { const h = Math.round(A.maxHp * .05); A.hp = Math.min(A.maxHp, A.hp + h); burst(A.x, A.y, 1, 8, [230, 40, 70]); }
  if (A.affix.includes('frost')) { const p = G.player; p.chill = Math.max(p.chill || 0, 1.5); burst(p.x, p.y, 1, 8, [180, 220, 255]); }
}
function affixOnDeath(e) {
  if (!e.affix || !e.affix.includes('split')) return;
  const kin = G.enemies.find(o => o !== e && o.type !== 'elite' && o.type !== 'boss' && !o.ename && !o.ev && alive(o)), t = kin ? (kin.alias || kin.type) : 'horn';   // 그 구역의 흔한 몹으로 갈라져요
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + Math.random(), x = e.x + Math.cos(a) * 1.1, y = e.y + Math.sin(a) * 1.1;
    if (!canStand(x, y, 1)) continue;
    spawnEnemy(t, x, y, Math.max(1, e.lvl - 1)); const o = G.enemies[G.enemies.length - 1];
    o.awake = true; o.cd = .5 + Math.random() * .5; o.hp = o.maxHp = Math.round(o.maxHp * .6); o.r *= .8; o.flash = .3;
  }
  burst(e.x, e.y, .6, 20, AFFIX.split.c);
}
function spawnEnemy(type, x, y, L) {
  const reg = typeof MAP !== 'undefined' && MAP ? MAP.region || 0 : 0, frost = reg === 3;
  const A = MOB_ALIAS[type] || null;
  if (type === 'wolf') type = 'fox'; else if (type === 'golem') type = 'beetle'; else if (A) type = A.base;
  const pal = A ? A.pal : (REGION_MOB_PAL[reg] || null);
  const hpMult = type === 'boss' ? 30 : type === 'beetle' ? 1.4 : type === 'bat' ? .5 : type === 'fox' ? .6 : type === 'raider' ? .85 : type === 'lancer' ? .9 : type === 'elite' ? 5 : type === 'spore' ? .8 : type === 'wisp' ? .7 : type === 'toad' ? 1.15 : 1;
  // 밸런스 점검(11/28): gear outgrows ×1.09 per level, so past Lv24 enemies grow a little faster, and the old ×1.6→×1.25 cliff at Lv24 is gone
  const hp = Math.round(30 * Math.pow(1.09, L - 1) * Math.pow(1.1 / 1.09, Math.max(0, L - 24)) * hpMult * (type === 'boss' ? 1 : 1.6));
  G.enemies.push({ type, lvl: L, x, y, hx: x, hy: y, vx: 0, vy: 0, yaw: Math.random() * 6.28, hp, maxHp: hp,
    r: type === 'boss' ? 1.6 : type === 'elite' ? .82 : type === 'spore' ? .5 : type === 'wisp' ? .45 : type === 'toad' ? .6 : type === 'lancer' || type === 'raider' ? .45 : type === 'beetle' ? .6 : type === 'bat' ? .4 : type === 'fox' ? .42 : .55, noclip: type === 'bat', awake: false, phase: 0,
    state: restState(type), t: 0, cd: (type === 'spore' || type === 'wisp' ? 1.8 : 1) + Math.random(), flash: 0, dx: 0, dy: 0, hitPlayer: false, bob: Math.random() * 6,
    charges: 0, gauge: 0, lock: 0, slow: 0, burn: 0, burnDps: 0, burnTick: 0, uid: Math.random(), frost, pal, alias: A ? A.id : null });
  { const e = G.enemies[G.enemies.length - 1]; if (e.r) e.r *= 1 + ((type === 'boss' ? 1.55 : MOB_SCALE[type] || 1) - 1) * .6; }
  if (A) { const e = G.enemies[G.enemies.length - 1]; e.hp = e.maxHp = Math.round(e.maxHp * (A.hp || 1)); if (A.r) e.r = A.r; }
  if (G.rift && type !== 'boss') { const e = G.enemies[G.enemies.length - 1]; e.hp = e.maxHp = Math.round(e.maxHp * riftMul('hp') * (1 + G.rift.depth * .04)); }
  if (frost) { const e = G.enemies[G.enemies.length - 1]; if (type === 'fox') { e.hp = e.maxHp = Math.round(e.maxHp * 1.5); e.r = .5; } if (type === 'beetle') { e.hp = e.maxHp = Math.round(e.maxHp * 1.2); e.r = .7; } }
  if (type === 'elite' && !MAP.town && !window.GALLERY) rollAffixes(G.enemies[G.enemies.length - 1]);
}
// fill the zone with packs: one in each clearing on the trail, some in the side pockets
function populate() {
  G.enemies = [];
  if (MAP.town) { G.cleared = true; return; }   // no fighting in town
  const z = MAP.zone, Z = ZONES[z], spots = [];
  const farFromLanterns = (x, y) => MAP.lanterns.every(l => Math.hypot(x - l.x, y - l.y) > 5.5) && MAP.exits.every(e => Math.hypot(x - e.x, y - e.y) > 5);
  for (const c of MAP.clearings) {
    if (c.main === 0 || ((MAP.ruins || Z.boss) && (c === MAP.elites[0] || Math.hypot(c.x - MAP.elites[0].x, c.y - MAP.elites[0].y) < MAP.elites[0].r))) continue;   // 넓어진 보스방 안쪽은 보스 차지   // the boss's shrine (or lighthouse) is left to the boss
    const packs = c.pocket ? (Math.random() < .85 ? 1 : 0) : c.r > 7.5 ? 3 : 2;
    let made = 0, tries = 0;
    while (made < packs && tries++ < 120) {
      const ang = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * (c.r - 1.5);
      const x = c.x + Math.cos(ang) * rr, y = c.y + Math.sin(ang) * rr;
      if (!canStand(x, y, 1.6) || !farFromLanterns(x, y) || spots.some(s => Math.hypot(s[0] - x, s[1] - y) < 4)) continue;
      spots.push([x, y]); made++;
      const L = areaLevel(z) + (Math.random() < .4 ? 1 : 0) + (c.pocket && Math.random() < .3 ? 1 : 0);
      let horns = Z.spores ? 2 : 2 + (Math.random() < .5 ? 1 : 0), spores = Z.spores ? 1 + (Math.random() < .35 ? 1 : 0) : 0, toads = 0, wisps = 0;
      let lancers = 0;
      const extra = [];
      if (Z.kinds) {   // the marsh and canyon: a pack mixes the zone's kinds, about four strong
        horns = 0; spores = 0;
        const n = 3 + (Math.random() < .5 ? 1 : 0);
        for (let k = 0; k < n; k++) { const t = k < Z.kinds.length ? Z.kinds[k] : Z.kinds[Math.floor(Math.random() * Z.kinds.length)]; if (t === 'toad') toads++; else if (t === 'lancer') lancers++; else if (t === 'wisp') wisps++; else extra.push(t); }
        if (wisps > 1) { wisps--; if (Z.region === 3) extra.push('wolf'); else toads++; }
        while (extra.filter(t => t === 'raider').length > 1) extra[extra.indexOf('raider')] = 'beetle';   // one archer per pack
        if (extra.includes('bat')) extra.push('bat');   // bats come as a flock
        if (extra.includes('wolf')) extra.push('wolf');   // wolves hunt in pairs at least
      } else if ((Z.region || 0) === 0 && Math.random() < (z === 0 ? .2 : .35)) {   // 가시덤불 여우: a pack of three or four
        horns = 0; spores = 0;
        for (let k = 3 + (Math.random() < .5 ? 1 : 0); k > 0; k--) extra.push('fox');
      }
      const put = type => {
        for (let k = 0; k < 20; k++) {
          const ex = x + (Math.random() - .5) * 2.6, ey = y + (Math.random() - .5) * 2.6;
          if (canStand(ex, ey, .7)) { spawnEnemy(type, ex, ey, Math.min(LV_CAP, L)); return; }
        }
      };
      for (let k = 0; k < horns; k++) put('horn');
      for (let k = 0; k < spores; k++) put('spore');
      for (let k = 0; k < toads; k++) put('toad');
      for (let k = 0; k < wisps; k++) put('wisp');
      for (let k = 0; k < lancers; k++) put('lancer');
      for (const t of extra) put(t);
    }
  }
  // elites guard the end of the trail, and deeper in, one hidden pocket
  if (MAP.ruins) spawnEnemy('boss', MAP.ruins.x + .5, MAP.ruins.y + .5, Math.min(9, areaLevel(z) + 2));
  if (Z.boss === 'queen' && MAP.holes) {   // the queen sits in the middle hole of her nest
    spawnEnemy('boss', MAP.holes[0].x, MAP.holes[0].y, Math.min(LV_CAP, areaLevel(z) + 2));
    const q = G.enemies[G.enemies.length - 1];
    q.hp = q.maxHp = Math.round(q.maxHp * 40 / 30);   // 기획: 지역 보스 체력 ×40
    Object.assign(q, { kind: 'queen', r: 1.3, noclip: true, state: 'up' });
  }
  const LATE_BOSS = { queen: { kind: 'brute', r: 1.35, state: 'chase' }, lord: { kind: 'redback', r: 1.5, state: 'chase' }, ashlord: { kind: 'ashlord', r: 1.6, state: 'chase' }, stormward: { kind: 'keeper', r: 1.1 }, rift: { kind: 'rift', r: 1.6, state: 'chase' } };
  if (LATE_BOSS[Z.boss]) {   // 성주 · 재의 군주 · 번개빛 수호자 · 틈을 지키는 것
    const c = MAP.elites[0];
    spawnEnemy('boss', c.x, c.y, Math.min(LV_CAP, areaLevel(z) + 2));
    const q = G.enemies[G.enemies.length - 1];
    q.hp = q.maxHp = Math.round(q.maxHp * (Z.boss === 'rift' ? 60 : 42) / 30);
    Object.assign(q, LATE_BOSS[Z.boss], { bossId: Z.boss });
  }
  if (Z.boss === 'frost') {   // the frost giant sits on his throne at the end of the trail
    const c = MAP.elites[0];
    spawnEnemy('boss', c.x, c.y, Math.min(LV_CAP, areaLevel(z) + 2));
    const q = G.enemies[G.enemies.length - 1];
    q.hp = q.maxHp = Math.round(q.maxHp * 40 / 30);
    Object.assign(q, { kind: 'frost', r: 1.6, state: 'chase' });
  }
  if (Z.boss === 'redback') {   // the red-back waits in the middle of the last clearing
    const c = MAP.elites[0];
    spawnEnemy('boss', c.x, c.y, Math.min(LV_CAP, areaLevel(z) + 2));
    const q = G.enemies[G.enemies.length - 1];
    q.hp = q.maxHp = Math.round(q.maxHp * 40 / 30);
    Object.assign(q, { kind: 'redback', r: 1.5, state: 'chase' });
  }
  // 숨은 보스: some layouts, the drowned keeper waits by the old lighthouse in a hidden hollow
  if (MAP.hideout && Math.random() < .35) {
    const c = MAP.hideout, lh = MAP.pois.find(q => q.type === 'lighthouse');
    let at = [c.x + .6, c.y + 1.4];
    for (let k = 0; k < 40 && !canStand(at[0], at[1], 1.4); k++) at = [c.x + (Math.random() - .5) * k * .2, c.y + 1 + (Math.random() - .5) * k * .2];
    spawnEnemy('boss', at[0], at[1], Math.min(LV_CAP, areaLevel(z) + 3));
    Object.assign(G.enemies[G.enemies.length - 1], { kind: 'keeper', r: 1.1 });
    if (lh) lh.keeper = true;
  }
  for (const c of MAP.elites) {
    if ((MAP.ruins || Z.boss) && c === MAP.elites[0]) continue;   // the shrine belongs to the boss
    for (let k = 0; k < 30; k++) {
      const x = c.x + (Math.random() - .5) * k * .3, y = c.y + (Math.random() - .5) * k * .3;
      if (canStand(x, y, 1)) { spawnEnemy('elite', x, y, Math.min(LV_CAP, areaLevel(z) + 1)); if (Z.region === 1) Object.assign(G.enemies[G.enemies.length - 1], { kind: 'toad', r: .95 }); if (Z.region === 2) Object.assign(G.enemies[G.enemies.length - 1], { kind: 'furnace', r: .95 }); if (Z.region === 3) Object.assign(G.enemies[G.enemies.length - 1], { kind: 'toad', r: 1 }); if (ELITE_OF[Z.region]) { const el = G.enemies[G.enemies.length - 1], d = ELITE_OF[Z.region]; Object.assign(el, { kind: d.kind, r: d.r, ename: d.name }); } break; }
    }
  }
  G.cleared = false;
}
function setupChests() {
  G.chests = MAP.chests.map((c, i) => { const open = C.opened.includes(spotKey('c', i)); return { ...c, i, open, t: open ? 1 : 0, seen: false }; });
  for (const p of MAP.pois) p.found = C.found.includes(spotKey('p', MAP.pois.indexOf(p)));
}
// 잡은 보스는 길이 바뀔 때(등불에서 새 길)까지 다시 나오지 않아요: keyed by zone, its layout seed and home spot
const bossKey = e => `${C.zone}:${C.seeds[C.zone]}:${Math.round(e.hx ?? e.x)},${Math.round(e.hy ?? e.y)}`;
function respawn(fresh, at) {
  ST = computeStats();
  G.player = newPlayer(at);
  G.floaters = []; G.sparks = []; G.spikes = []; G.arrows = []; G.lobs = []; G.orbs = []; G.mists = []; G.ashes = []; G.clones = []; G.bombs = []; G.flames = []; G.foeArrows = []; G.fields = []; G.hammers = []; G.poofs = []; G.bits = []; G.dusts = []; G.cracks = []; G.icicles = []; G.sigs = []; G.clouds = []; G.zaps = []; G.fx = []; G.pxs = []; G.motes = [];
  if (fresh) { G.drops = []; G.lit = MAP.lanterns.map((l, k) => k === 0 || k <= (C.cp || 0)); populate(); if (!G.rift) { const gone = C.bossGone || []; G.enemies = G.enemies.filter(e => e.type !== 'boss' || !gone.includes(bossKey(e))); } setupChests(); evRoll(); }
  else for (const e of G.enemies) if (e.awake && e.state !== 'dead') {
    // the forest settles while you are away: woken packs go home and heal
    e.awake = false; e.x = e.hx; e.y = e.hy; e.hp = e.maxHp; e.state = restState(e.type); e.gauge = 0; e.burn = 0;
  }
  G.over = false;
  G.area = areaAt(G.player.x, G.player.y);
  G.cam = null;
  hud();
}
function restartRun() {
  if (G.cleared) C.clears = (C.clears || 0) + 1;
  // a new layout for this zone: new trails, new pockets, new chests
  C.seeds[C.zone] = 1 + Math.floor(Math.random() * 1e6);
  const key = `${C.zone}:`;
  C.opened = C.opened.filter(k => !k.slice(1).startsWith(key)); C.found = C.found.filter(k => !k.slice(1).startsWith(key));
  changeZone(C.zone, 'start', `${['숲', '늪', '협곡'][ZONES[C.zone].region || 0]}의 길이 바뀌었어요<small>${ZONES[C.zone].name} · 몬스터 Lv ${areaLevel(C.zone)}~${Math.min(LV_CAP, areaLevel(C.zone) + 1)}</small>`);
}
// walk to another zone: generate it, bake it behind a curtain, and drop the hero at the right edge
/* ---------- 균열 던전: endless floors on known maps, each with its own twists; kill the guardian to go deeper ---------- */
const RIFT_MODS = [
  { id: 'hp', n: '단단한 적', d: '적 체력 +60%', bad: true },
  { id: 'dmg', n: '사나운 적', d: '적 피해 +40%', bad: true },
  { id: 'elite', n: '엘리트 무리', d: '엘리트가 더 나와요', bad: true },
  { id: 'swarm', n: '떼거리', d: '적 수 +50%', bad: true },
  { id: 'loot', n: '풍요', d: '장비 드롭 +60%' },
  { id: 'xp', n: '깨달음', d: '경험치 +60%' },
];
function riftMul(k) {
  const R = G.rift; if (!R || !R.mods.includes(k)) return 1;
  return { hp: 1.6, dmg: 1.4, loot: 1.6, xp: 1.6 }[k] || 1;
}
function riftLevel(d) { return Math.min(LV_CAP - 1, Math.max(3, (C.level || 1) - 2) + Math.floor(d / 2)); }
function startRift(d) {
  const known = (C.ways || [0]).filter(z => !ZONES[z].ferry);
  const z = known[Math.floor(Math.random() * known.length)] ?? 0;
  const bad = RIFT_MODS.filter(m => m.bad).sort(() => Math.random() - .5), good = RIFT_MODS.filter(m => !m.bad).sort(() => Math.random() - .5);
  const nBad = Math.min(4, 1 + Math.floor(d / 3)), mods = [...bad.slice(0, nBad), ...good.slice(0, d % 2 ? 1 : 0)].map(m => m.id);
  G.rift = { depth: d, z, seed: (Math.random() * 1e9) | 0, L: riftLevel(d), mods, cleared: false };
  const txt = mods.map(id => RIFT_MODS.find(m => m.id === id)).map(m => `${m.bad ? '▼' : '▲'} ${m.n}(${m.d})`).join(' · ');
  changeZone(z, 'start', `균열 ${d}층<small>몬스터 Lv ${G.rift.L} · ${txt}</small>`);
  sound('gate');
}
// a floor's extra foes and its guardian, far from where you step in
function riftPopulate() {
  const R = G.rift, p = G.player, L = R.L;
  G.enemies = G.enemies.filter(e => e.type !== 'boss');   // the zone's own boss stays home: the guardian rules the rift
  const normals = G.enemies.filter(e => e.type !== 'boss' && e.type !== 'elite');
  if (R.mods.includes('swarm')) for (const e of normals.slice(0, Math.ceil(normals.length / 2))) { const a = Math.random() * 6.28, x = e.x + Math.cos(a) * 1.2, y = e.y + Math.sin(a) * 1.2; if (canStand(x, y, .5)) spawnEnemy(e.alias || e.type, x, y, e.lvl); }
  if (R.mods.includes('elite')) for (const c of MAP.clearings.slice(1, 4)) { if (canStand(c.x + 1, c.y, 1)) spawnEnemy('elite', c.x + 1, c.y, L + 1); }
  const far = MAP.clearings.slice().sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y))[0];
  let at = null; for (let k = 0; k < 40 && !at; k++) { const a = k * 2.4, d = k * .1, x = far.x + Math.cos(a) * d, y = far.y + Math.sin(a) * d; if (canStand(x, y, 1)) at = [x, y]; }
  if (at && R.depth % 10 === 0) {   // 균열의 군주: every tenth floor one of the great foes comes through, rift-touched
    const K = [{ kind: 'redback', r: 1.5, state: 'chase' }, { kind: 'ashlord', r: 1.6, state: 'chase' }, { kind: 'frost', r: 1.6, state: 'chase' }][(R.depth / 10 - 1) % 3];
    spawnEnemy('boss', at[0], at[1], L + 3);
    const e = G.enemies[G.enemies.length - 1];
    Object.assign(e, K, { bossId: 'riftlord', riftBoss: true }); e.hp = e.maxHp = Math.round(e.maxHp * (45 + R.depth) / 30);
    at = null;
  }
  if (at) {
    spawnEnemy('elite', at[0], at[1], L + 2);
    const e = G.enemies[G.enemies.length - 1];
    e.riftBoss = true; e.ename = '균열 수호자'; e.hp = e.maxHp = Math.round(e.maxHp * 2.5); e.r *= 1.25; if (!e.alias) e.pal = CURSE_PAL;
  }
}
function riftCleared(e) {
  const R = G.rift; if (!R || R.cleared) return;
  R.cleared = true; C.riftBest = Math.max(C.riftBest || 0, R.depth); saveDirty = true;
  const sh = 2 + Math.floor(R.depth / 2) + (e.type === 'boss' ? 25 : 0); C.riftShards = (C.riftShards || 0) + sh;
  for (let k = 0; k < 2 + Math.floor(R.depth / 4); k++) dropAt(e.x + (Math.random() - .5) * 1.5, e.y + (Math.random() - .5) * 1.5, { item: rollDrop('elite', R.L + 1 + Math.floor(R.depth / 3)) });
  dropAt(e.x, e.y, { gold: Math.round(40 * Math.pow(1.08, R.L) * (1 + R.depth * .15)) });
  G.shake = .6; sound('level'); burst(e.x, e.y, 1, 30, [200, 150, 255]);
  toast(`균열 ${R.depth}층 정복 · 균열 조각 +${sh}<small>아무 출구로나 나가면 ${R.depth + 1}층 · 마을 길로 나가면 귀환 · 최고 ${C.riftBest}층</small>`, 4);
}
/* ---------- 프롤로그: 어두운 동굴, 횃불 하나, 잠든 거대한 용 — 그리고 마을에서 깨어나기 ---------- */
function startPrologue() {
  const eq = { ...C.equip }; for (const k in C.equip) C.equip[k] = null;   // 맨몸: nothing but a torch
  noSave = true; G.pro = { phase: 'walk', t: 0, eq, said: {}, hits: 0, rise: 0, flash: 0, fade: 0 };
  document.body.classList.add('pro');
  window.MAP = generateCave(); bake(); try { buildMinimap(); } catch (e) {}
  respawn(true, [MAP.clearings[0].x - 2, MAP.clearings[0].y]); G.enemies = []; G.chests = []; G.curse = null; G.merch = null; G.evRivalAt = null; G.drops = []; G.player.yaw = 0;
  proSay('…차갑다. 여기가 어디지.', 3.2);
}
function proSay(t, hold = 3) { const el = $('prosay') || (() => { const d = document.createElement('div'); d.id = 'prosay'; document.body.appendChild(d); return d; })(); el.textContent = t; el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, hold * 1000); }
function proTick(dt) {
  const P = G.pro; if (!P || !G.player) return;
  const p = G.player, H = MAP.hall, D = P.dragon; P.t += dt; G.enemies.length = 0; p.hp = Math.max(p.hp, 1);
  const say = (k, t, h) => { if (!P.said[k]) { P.said[k] = 1; proSay(t, h); } };
  if (P.phase === 'walk') {
    if (P.t > 4) say('a', '몸에 아무것도… 없다. 손에 든 횃불 하나뿐.', 3.2);
    if (Math.hypot(p.x - MAP.box.x, p.y - MAP.box.y) < 1.6) say('box', '낡은 궤짝. 텅 비어 있다.', 2.5);
    if (p.x > 22) say('b', '저 안쪽에서… 숨소리가 들린다.', 3);
    if (p.x > H.x - 9) { P.phase = 'wake'; P.t = 0; P.dragon = { x: p.x + 10, y: p.y - 7.5 }; sound('kill_big', .9); setTimeout(() => { sound('growl', 1); sound('growl', .8); }, 1400); G.shake = .6; proSay('땅이 울린다—', 2); }
  } else if (P.phase === 'wake') {
    P.rise = Math.min(1, P.t / 2.2); G.shake = Math.max(G.shake, .15);
    if (P.t > 2.4) { P.phase = 'fight'; P.t = 0; proSay('용…? 도망칠 곳이 없다. 싸울 수밖에.', 3); }
  } else if (P.phase === 'fight') {
    if (p.at != null && !P.swing && Math.hypot(p.x - D.x, p.y - D.y) < 13) { P.swing = true; P.hits++; addFloater(D.x - 2, D.y, 2.5, 0, rgb(200, 200, 200)); burst(D.x - 2.2, D.y, 1.5, 6, [255, 220, 160]); sound('block'); if (P.hits === 2) proSay('…상처 하나 나지 않는다.', 2.5); }
    if (p.at == null) P.swing = false;
    if (P.t > 9 || P.hits >= 5) { P.phase = 'charge'; P.t = 0; sound('growl', 1); proSay('가슴의 불빛이… 부풀어 오른다.', 1.6); }
  } else if (P.phase === 'charge') {
    P.beam = false; P.ch = Math.min(1, P.t / 1.3); G.shake = Math.max(G.shake, .08 + P.ch * .2);
    if (Math.random() < .7) { const M = P.mouth || [D.x, D.y, 5], a = Math.random() * 6.283; G.sparks.push({ x: M[0] + Math.cos(a) * 2, y: M[1] + Math.sin(a) * 2, z: M[2] + (Math.random() - .5) * 2, vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4, vz: 0, t: 0, life: .45, color: [255, 140, 240], small: true }); }
    if (P.t > 1.4) { P.phase = 'breath'; P.t = 0; P.ch = 0; sound('sk_whoosh', 1); sound('kill_big', .8); proSay('', .1); }
  } else if (P.phase === 'breath') {
    const M = P.mouth || [D.x, D.y, 4], mx = M[0], my = M[1];
    P.beam = true;   /* 자홍 광선: drawn in drawBeamFx; where it lands the floor bursts into magenta flame */
    for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, d = Math.random() * (1.5 + P.t * 4), v = 2 + Math.random() * 5; G.sparks.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 4, t: 0, life: .45 + Math.random() * .4, small: true, color: Math.random() < .3 ? [255, 200, 250] : Math.random() < .5 ? [230, 90, 220] : [150, 60, 170] }); }
    G.shake = Math.max(G.shake, .7); P.flash = Math.min(1, P.t / 1.4);
    if (P.t > 1.5 && !P.fell) { P.fell = true; sound('kill_big', 1); p.hp = 1; }
    if (P.t > 1.6) { P.phase = 'dark'; P.t = 0; }
  } else if (P.phase === 'dark') {
    P.fade = Math.min(1, P.t / 1.2);
    if (P.t > 1.4 && !P.done) { P.done = true; endPrologue(); }
  }
}
function endPrologue() {
  const P = G.pro;
  const v = document.createElement('div'); v.id = 'problack'; v.innerHTML = '<p>…</p>'; document.body.appendChild(v);
  setTimeout(() => { v.querySelector('p').textContent = '뜨거운 빛. 그리고 아무것도.'; }, 900);
  setTimeout(() => {
    G.pro = null; document.body.classList.remove('pro');   /* still no saving until the character is made */ ST = computeStats();
    changeZone(-1, 'start');
    const wait = setInterval(() => { if (G.changing) return; clearInterval(wait); v.classList.add('out'); setTimeout(() => v.remove(), 1600);
      const p = G.player; p.yaw = -.785; G.wakeMat = { x: p.x, y: p.y, yaw: p.yaw }; G.wake = { t0: performance.now() }; G.bareTown = true; G.paused = true; G.keys.clear();
      setTimeout(() => sound('roll', .5), 2400); setTimeout(() => sound('roll', .4), 4400);
      setTimeout(() => { G.wake = null; G.paused = false; }, WAKE_T * 1000);
      setTimeout(() => playScene(['정신이 들어요? 다행이다… 사흘을 꼬박 잠들어 있었어요.', '나룻배 사공이 강가에 쓰러져 있는 당신을 건져 왔어요. 몸에 걸친 거라곤 다 타 버린 천 조각뿐이었고요.', '그날 밤 동쪽 하늘이 갈라지면서 불꽃이 쏟아졌어요. 혹시… 거기서 뭔가 본 거예요?', '…용이라고요? 설마. 그래도 꿈은 아니었나 봐요. 그날부터 광장의 큰 등불이 흔들리기 시작했거든요.', '그런데… 이름이 뭐였죠? 얼굴도 잘 기억이 안 나요. 거울 앞에 한번 서 봐요.'],
        () => { G.bareTown = false; window.titleOpen = true; openCreator(); }, { title: '등불 나루에서 눈을 뜨다' }), WAKE_T * 1000 + 400);
    }, 100);
  }, 2600);
}
// 동굴의 어둠: everything outside the torch falls off to black through a 4x4 dither; the dragon's fire lights its own
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function darkPass() {
  const P = G.pro, p = G.player; if (!p) return;
  const fl = 1 + Math.sin(G.time * 13) * .04 + Math.sin(G.time * 31) * .03;
  const lights = [];
  const hq = G._bowHand ? project(...G._bowHand) : project(p.x, p.y, 1.3);
  lights.push([hq.sx - viewX, hq.sy - viewY - 6, 120 * fl]);
  if (P && P.dragon && P.rise > 0) { const q = project(P.dragon.x, P.dragon.y, 3); lights.push([q.sx - viewX, q.sy - viewY, 40 + P.rise * 210 + (P.phase === 'breath' ? 200 : 0)]); }
  const flash = P ? P.flash : 0, fade = P ? P.fade : 0, BLACK = 0xff060404;
  if (fade >= 1) { for (let y = 0; y < VH; y++) pix.fill(BLACK, (viewY + y) * W + viewX, (viewY + y) * W + viewX + VW); return; }
  if (flash > .7 && fade <= 0) return;   /* 하얗게 타는 순간: no darkness to work out at all */
  const full = flash > .05;   /* during the white flash every pixel is shaded; otherwise only the boxes round the lights */
  let x0 = VW, x1 = 0, y0 = VH, y1 = 0;
  for (const [lx, ly, r] of lights) { x0 = Math.min(x0, lx - r | 0); x1 = Math.max(x1, lx + r | 0); y0 = Math.min(y0, ly - r / 1.3 | 0); y1 = Math.max(y1, ly + r / 1.3 | 0); }
  if (full) { x0 = 0; x1 = VW - 1; y0 = 0; y1 = VH - 1; }
  x0 = Math.max(0, x0); x1 = Math.min(VW - 1, x1); y0 = Math.max(0, y0); y1 = Math.min(VH - 1, y1);
  const L2 = lights.map(([lx, ly, r]) => [lx, ly, 1 / (r * r)]);
  for (let y = 0; y < VH; y++) {
    const row = (viewY + y) * W + viewX;
    if (y < y0 || y > y1) { pix.fill(BLACK, row, row + VW); continue; }
    if (x0 > 0) pix.fill(BLACK, row, row + x0); if (x1 < VW - 1) pix.fill(BLACK, row + x1 + 1, row + VW);
    const bq = (y & 3) * 4; let prevLit = 0;
    for (let x = x0; x <= x1; x++) {
      let lit = 0;
      if (x & 1) lit = prevLit; else for (const [lx, ly, ir] of L2) { const dx = x - lx, dy = (y - ly) * 1.3, d2 = (dx * dx + dy * dy) * ir; if (d2 < 1) { const v = 1 - d2; if (v > lit) lit = v; } }
      prevLit = lit; lit = Math.min(1, lit + flash * .9) * (1 - fade);
      const lv = Math.min(4, Math.floor(lit * 4 + (BAYER4[bq + (x & 3)] + .5) / 16)), i = row + x;
      if (lv <= 0) { pix[i] = BLACK; continue; }
      const c = pix[i], k = Math.min(1, Math.pow(lv / 3.2, 1.4));
      const Lm = ((c & 255) + (c >> 8 & 255) + (c >> 16 & 255)) / 3;
      const r = ((c & 255) * .6 + Lm * .5) * k, g = ((c >> 8 & 255) * .6 + Lm * .34) * k, b = ((c >> 16 & 255) * .6 + Lm * .22) * k;
      pix[i] = 0xff000000 | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);
    }
  }
}
// 용: a mountain of dark scales, the neck rearing up out of the hall's far wall, two embers for eyes
function drawDragon() {   /* 검보라 용: hovering on great ribbed wings, a long whip of a tail, a magenta beam for breath */
  const P = G.pro, D = P && P.dragon, p = G.player; if (!D || !p) return;
  const r = P.rise, t = G.time, S = P.S || 3.2, f = D.f != null ? D.f : (D.f = Math.atan2(p.y - D.y, p.x - D.x)), ch = P.ch || 0;
  const fx = Math.cos(f), fy = Math.sin(f), lift = r * 2.4 + Math.sin(t * 2.2) * .25 * r;
  const W3 = (u, v, z) => [D.x + (fx * u - fy * v) * S, D.y + (fy * u + fx * v) * S, (z + lift) * S];
  const body = [42, 30, 48], dark = [26, 18, 32], hi = [96, 66, 110], memA = [150, 64, 120], memB = [70, 30, 66], rib = [34, 22, 40], edge = [230, 120, 190];
  const cap = (a, b, r0, r1, c, m = 'solid') => capsule(a, b, r0 * S, r1 * S, () => c, m);
  // 몸통: lean, chest high, hips low
  for (let k = 0; k <= 14; k++) {   /* 겹겹의 몸: overlapping rings along a gently curving spine, belly plates lighter, a seam of shadow between each */
    const u = .9 - k * .17, wv = Math.sin(t * 1.4 - k * .3) * .06 * k / 14, rad = .32 + Math.sin((k / 14) * 3.1416) * .26 - (k > 10 ? (k - 10) * .03 : 0), z0 = 1.35 - k * .03 + Math.sin(k / 14 * 3.1416) * .12;
    const c = W3(u, wv, z0); sphere(c[0], c[1], c[2], rad * S, k % 2 ? body : [52, 36, 60], 'gloss');
    const bp = W3(u + .02, wv, z0 - rad * .55); sphere(bp[0], bp[1], bp[2], rad * .55 * S, k % 2 ? hi : [80, 56, 92], 'solid');
  }
  // 다리: hanging claws
  for (const s2 of [-1, 1]) { const k = W3(.5, s2 * .45, .9), hnd = W3(.9, s2 * .5, .3 + Math.sin(t * 2 + s2) * .05); cap(k, hnd, .16, .1, dark); cap(W3(-1.1, s2 * .4, .8), W3(-.9, s2 * .55, .05), .2, .12, dark); }
  // 꼬리: a long whip that sways and curls at the end into a little fin
  let prev = W3(-1.4, 0, 1);
  for (let k = 1; k <= 12; k++) { const u = -1.4 - k * .38, sw = Math.sin(t * 1.4 - k * .45) * .12 * k, cu = k > 9 ? (k - 9) * .35 : 0, nx = W3(u + cu, sw + cu * .8, 1 - k * .09 + cu * .3); cap(prev, nx, .22 - k * .014, .2 - k * .014, body); prev = nx; }
  for (const s2 of [-1, 1]) cap(prev, [prev[0] - fy * s2 * .4 * S, prev[1] + fx * s2 * .4 * S, prev[2] + .2 * S], .08, .02, memA);
  // 날개: two great fans, arm bone then four finger ribs, the skin between dithered rose and plum, a bright rim on the trailing edge
  const fs = P.phase === 'charge' ? 6.5 : P.phase === 'breath' ? 4 : 3.4, amp = .5 + r * 1.1;
  const fl = lag => r > 0 || P.phase !== 'walk' ? Math.sin(t * fs - lag) : -.6;   /* the beat rolls from shoulder to tip */
  const NF = 6;
  for (const s2 of [-1, 1]) {
    const sh = W3(.4, s2 * .45, 1.6), el = W3(-.1, s2 * (1.6 + r * .4), 2.5 + fl(0) * .8 * amp), wr = W3(-.45, s2 * (3 + r * .8), 3.4 + fl(.35) * 1.5 * amp);
    cap(sh, el, .16, .12, rib); cap(el, wr, .12, .08, rib);
    // 손가락뼈: six curved ribs, each a short chain of segments so it bends with the beat
    const fingers = [];
    for (let k = 0; k < NF; k++) {
      const q = k / (NF - 1), ang = -.25 - q * 2.1, len = 4.4 - q * 1.6, lag = .6 + q * .5, pts = [wr];
      for (let n = 1; n <= 6; n++) { const u = n / 6, bend = Math.sin(u * 1.6) * .35 * (1 - q * .5), a = ang - u * u * (.55 + q * .25);
        const du = Math.cos(a) * len * u, dv = Math.sin(-a) * len * u + 0, dz = fl(lag + u * .4) * (1.2 + q * .3) * amp * u - q * 1.2 * u + Math.sin(u * 3.1416) * (.5 - q * .3);
        pts.push(W3(-.45 + Math.sin(a) * len * u * .8 - q * .6 * u, s2 * (3 + r * .8 + Math.cos(a + 1.57) * 0 + Math.abs(Math.cos(a)) * len * u * (1 - q * .3)), 3.4 + fl(.35) * 1.5 * amp + dz)); }
      fingers.push(pts);
    }
    fingers.push([wr, W3(-1.2, s2 * 2.2, 1.6 + fl(1.2) * .6 * amp), W3(-1.8, s2 * 1.2, 1.1 + fl(1.3) * .4 * amp)]);   // the inner edge back to the hip
    const mA = [], mB = [], mE = [];
    const quad = (A, B, Cc, Dd, edgeOn) => { for (let u = 0; u <= 1; u += .03) for (let w = 0; w <= 1; w += .03) {
      const x = (A[0] * (1 - u) + B[0] * u) * (1 - w) + (Dd[0] * (1 - u) + Cc[0] * u) * w, y = (A[1] * (1 - u) + B[1] * u) * (1 - w) + (Dd[1] * (1 - u) + Cc[1] * u) * w, z = (A[2] * (1 - u) + B[2] * u) * (1 - w) + (Dd[2] * (1 - u) + Cc[2] * u) * w;
      const q2 = project(x, y, z), pt = [q2.sx | 0, q2.sy | 0]; (edgeOn && u > .93 ? mE : (pt[0] + pt[1]) & 1 ? mA : mB).push(pt); } };
    for (let k = 0; k < fingers.length - 1; k++) { const F = fingers[k], Gn = fingers[k + 1], m = Math.min(F.length, Gn.length);
      for (let n = 0; n < m - 1; n++) { const sag = n === m - 2 ? .82 : 1;   // 가장자리 물결: the skin sags between the finger tips
        const C2 = Gn[n + 1], B2 = F[n + 1], mid = [(B2[0] + C2[0]) / 2, (B2[1] + C2[1]) / 2, (B2[2] + C2[2]) / 2], c0 = F[0];
        quad(F[n], B2, sag < 1 ? [c0[0] + (C2[0] - c0[0]) * sag + (mid[0] - C2[0]) * .1, c0[1] + (C2[1] - c0[1]) * sag, c0[2] + (C2[2] - c0[2]) * sag] : C2, Gn[n], n === m - 2); } }
    // 몸쪽 막: shoulder, elbow and wrist to the hip
    quad(sh, el, wr, W3(-1.8, s2 * 1.2, 1.1), false);
    drawDots(mB, rgb(...memB)); drawDots(mA, rgb(...memA)); drawDots(mE, rgb(...edge));
    for (const F of fingers.slice(0, NF)) for (let n = 0; n < F.length - 1; n++) cap(F[n], F[n + 1], Math.max(.02, .07 - n * .009), Math.max(.015, .06 - n * .009), rib);
    cap(wr, [wr[0], wr[1], wr[2] + .35 * S], .07, .02, [200, 190, 200], 'gloss');   // 엄지 발톱
  }
  // 목과 머리: an S of neck, a narrow skull with swept horns, eyes like coals
  const roar = P.phase === 'fight' ? Math.max(0, Math.sin(t * 1.1)) ** 6 : 0, snap = Math.sin(t * 7) * .25 * roar; P.roar = roar;
  const n1 = W3(1.3 - ch * .3 - roar * .3, snap, 2 + ch * .3 + roar * .4), hd = W3(2 - ch * .7 + roar * .3, snap * 1.6, 2.5 + r * .2 + ch * .5 + roar * .2), sn = W3(2.8 - ch * .7 + roar * .45, snap * 2, 2.2 + r * .1 + ch * .5 + roar * .1), jaw = P.phase === 'breath' ? .32 : .06 + roar * .3;
  { const n0 = W3(.85, 0, 1.5); for (let k = 0; k <= 10; k++) { const u = k / 10, a1 = 1 - u, b1 = u;   /* 목: a chain of rings bent through n1 */
      const x = a1 * a1 * n0[0] + 2 * a1 * b1 * n1[0] + b1 * b1 * hd[0], y = a1 * a1 * n0[1] + 2 * a1 * b1 * n1[1] + b1 * b1 * hd[1], z = a1 * a1 * n0[2] + 2 * a1 * b1 * n1[2] + b1 * b1 * hd[2];
      sphere(x, y, z, (.3 - u * .1) * S, k % 2 ? body : [52, 36, 60], 'gloss'); sphere(x, y, z - (.16 - u * .05) * S, (.15 - u * .05) * S, k % 2 ? hi : [80, 56, 92], 'solid'); } }
  cap(hd, sn, .22, .1, body, 'gloss'); cap([hd[0], hd[1], hd[2] - .12 * S], [sn[0], sn[1], sn[2] - (.12 + jaw) * S], .14, .06, dark);
  for (const s2 of [-1, 1]) { cap([hd[0] - fy * s2 * .12 * S, hd[1] + fx * s2 * .12 * S, hd[2] + .1 * S], W3(1.3 - ch * .7, s2 * .3, 3 + r * .2 + ch * .5), .06, .02, [170, 150, 170], 'gloss'); }
  for (let k = 0; k < 7; k++) { const b = W3(1.6 - k * .45, 0, (k < 2 ? 2.3 : 1.55 - k * .04) + .05); cap(b, [b[0], b[1], b[2] + .22 * S], .05, .01, memA); }   // 등 지느러미
  if (r > .2) { const blink = Math.floor(t * 3) % 19 === 0, e = W3(2.35 - ch * .7, 0, 2.6 + r * .15 + ch * .5); for (const s2 of [-1, 1]) sphere(e[0] - fy * s2 * .1 * S, e[1] + fx * s2 * .1 * S, e[2], .045 * S, blink ? dark : [255, 120, 230], 'gloss'); }
  if (ch > 0) sphere(sn[0], sn[1], sn[2], (.08 + ch * .14) * S, [255, 150, 240], 'gloss');
  P.mouth = sn; P.chestZ = W3(.6, 0, 1.3);
  if (G.pro === P && !window.GALLERY) {
    if (roar > .9 && !P.roared) { P.roared = true; sound('growl', 1); G.shake = Math.max(G.shake, .35); } if (roar < .2) P.roared = false;
    const beat = Math.sin(t * fs); if (beat < -.95 && !P.gust && r > .5) { P.gust = true; G.shake = Math.max(G.shake, .18);   /* 날갯바람: each downbeat throws a ring of grit off the floor */
      for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283, d = 2 + Math.random() * 3; G.sparks.push({ x: D.x + Math.cos(a) * d, y: D.y + Math.sin(a) * d, z: .1, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, vz: .8, t: 0, life: .5, color: [150, 120, 100], small: true }); } }
    if (beat > 0) P.gust = false;
  }
}
function drawProBeam() {
  const P = G.pro, p = G.player; if (!P || P.phase !== 'breath' || !P.mouth) return;
  const a = project(...P.mouth), b = project(p.x, p.y, .2), core = [], glow = [], n = Math.max(20, Math.hypot(b.sx - a.sx, b.sy - a.sy) | 0), BW = 2.5 + Math.sin(G.time * 40) * .8;
  for (let i = 0; i <= n; i++) { const u = i / n, x = a.sx + (b.sx - a.sx) * u, y = a.sy + (b.sy - a.sy) * u, w = BW + u * 4; core.push([x | 0, y | 0], [x | 0, (y | 0) + 1], [x | 0, (y | 0) - 1]); for (let k = 1; k <= w; k++) if ((i + k) % 2 === 0) glow.push([x | 0, (y | 0) - k], [x | 0, (y | 0) + k]); }
  drawDots(glow, rgb(220, 80, 210)); drawDots(core, rgb(255, 220, 255));
  const fl = [[], [], []], R = 1 + Math.min(1, P.t / .7) * 4.2;   /* 자홍 불길: tongues of flame licking up round where the beam lands */
  for (let k = 0; k < 700; k++) { const a1 = k * 2.39996, d = Math.sqrt((k * .618) % 1) * R, h = (1 - d / R) * (2.6 + Math.sin(G.time * 9 + k) * .8) * Math.random();
    const q = project(p.x + Math.cos(a1) * d, p.y + Math.sin(a1) * d * .8, h); fl[h > 1.6 ? 0 : h > .6 ? 1 : 2].push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
  drawDots(fl[2], rgb(120, 40, 140)); drawDots(fl[1], rgb(220, 80, 210)); drawDots(fl[0], rgb(255, 190, 250));
}
function drawTorch() {
  const h = G._bowHand; if (!h) return;
  capsule([h[0], h[1], h[2] - .25], [h[0], h[1], h[2] + .45], .045, .04, () => [96, 64, 40], 'wood');
  const pts = [], core = [];
  for (let k = 0; k < 16; k++) { const u = (G.time * 2.4 + k * .37) % 1, a = k * 2.4, q = project(h[0] + Math.cos(a) * .08 * (1 - u), h[1] + Math.sin(a) * .08 * (1 - u), h[2] + .5 + u * .45); (u < .4 ? core : pts).push([q.sx | 0, q.sy | 0]); }
  drawDots(pts, rgb(255, 130, 40)); drawDots(core, rgb(255, 230, 150));
  if (Math.random() < .1) G.sparks.push({ x: h[0], y: h[1], z: h[2] + .8, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, vz: 1.2, t: 0, life: .6, color: [255, 180, 80], small: true });
}
Object.assign(window, { proTick, darkPass, drawTorch, drawDragon, drawProBeam, startPrologue });   /* this block is not the top level */
function changeZone(z, side, msg) {
  if (G.changing) return;
  G.changing = true; sound('gate');
  const from = MAP.zone;
  loadShow(z < 0 ? '마을로 가는 중…' : REGIONS[ZONES[z].region || 0].verb);
  const step = (p, f) => new Promise(r => setTimeout(() => { f(); loadSet(p); r(); }, 30));
  (async () => {
    await step(.12, () => { C.zone = z; C.cp = 0; saveDirty = true; });
    let next = null;
    await step(.45, () => { next = z < 0 ? generateTown() : generateZone(z, G.rift && G.rift.z === z ? G.rift.seed : C.seeds[z]); });
    // the new map goes live, is baked and given its player in one go, so no frame ever sees it half made
    await step(.9, () => { window.MAP = next; if (z < 0) G.stock = makeStock(); bake(); buildMinimap();
    let at = null;
    if (ZONES[z] && ZONES[z].region === 1 && !C.ferry) { C.ferry = true; setTimeout(() => setStatus('안개 늪에 닿았어요 · 이제 마을 부두의 나룻배로 바로 올 수 있어요', 4), 2400); }
    if (side === 'ferry') {
      const f = MAP.ferry, c0 = MAP.clearings[0];
      const cand = MAP.town ? [MAP.pier.x0 + 1.4, (MAP.pier.y0 + MAP.pier.y1) / 2] : [f.sx + (c0.x - f.sx) * .3, f.sy + (c0.y - f.sy) * .3];
      if (canStand(cand[0], cand[1], .5)) at = cand;
    }
    if (side === 'way' && MAP.way) {   // step out beside the waystone, on the path side
      for (let k = 0; k < 40 && !at; k++) { const a = k * 2.4, d = 1.3 + k * .05, x = MAP.way.x + Math.cos(a) * d, y = MAP.way.y + Math.sin(a) * d; if (canStand(x, y, .5)) at = [x, y]; }
    }
    if (side === 'portal') {
      const P = C.portal, q = MAP.town ? MAP.portal : P && P.seed === MAP.seed ? P : null;
      if (q) for (let k = 0; k < 40 && !at; k++) { const a = k * 2.4, d = 1.1 + k * .05, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; if (canStand(x, y, .5)) at = [x, y]; }
      if (!MAP.town) C.portal = null;   // walked back through: the gate closes behind you
    }
    if (side === 'end') {
      const ex = MAP.exits.find(e => e.to === from) || MAP.exits[MAP.exits.length - 1], dir = ex.x < MAP.clearings[0].x ? 1 : -1;
      for (let k = 0; k < 40 && !at; k++) { const x = ex.x + dir * (3 + k * .2), y = ex.y + (Math.random() - .5) * k * .1; if (canStand(x, y, .5)) at = [x, y]; }
    }
    respawn(true, at);
    if (G.rift && G.rift.z === z) riftPopulate();
    });
    G.exitCd = 1.2;
    loadSet(1); await loadDone();
    G.changing = false;
    zoneTitle(z); if (msg) toast(msg, 2.2);
    save();
  })();
}
// 로딩 화면: a little campfire that catches and grows brighter as the percentage climbs
const LOAD_TIPS = [
  '팁 · 구르기를 하는 동안에는 공격을 맞지 않아요. 바닥에 경고가 보이면 굴러서 피하세요.',
  '팁 · 등불을 켜 두면 쓰러졌을 때 거기서 다시 일어날 수 있어요.',
  '팁 · B를 3초 누르고 있으면 마을로 돌아가요. 떠난 자리에는 등불 문이 남아요.',
  '팁 · +7부터는 강화에 실패하면 한 단계 내려가요. 보호 주문서가 막아 줘요.',
  '팁 · 한 번 잡은 보스는 등불에서 길을 바꾸기 전까지 다시 나오지 않아요.',
  '팁 · 균열 조각을 모아 이정표 돌의 균열 상점에서 확실한 장비를 살 수 있어요.',
  '팁 · 가방의 인형을 누르면 내 캐릭터를 크게 보고 돌려 볼 수 있어요.',
  '팁 · 지역마다 강한 속성이 달라요. 맞는 저항 장비를 챙기세요.',
  '팁 · 엘리트 무리는 잡기 어렵지만 더 좋은 장비를 떨어뜨려요.',
  '이야기 · 광장의 큰 등불이 꺼져 가요. 지역마다 우두머리가 그 불씨 한 조각씩을 삼켰대요.',
  '이야기 · 나루지기 하엘은 게시판의 쪽지를 하루에도 몇 번씩 고쳐 붙여요.',
  '이야기 · 대장장이 툴크의 모루는 할아버지 때부터 쓰던 거래요.',
  '이야기 · 떠돌이 상인 미미의 구슬 중 하나는 진짜 행운을 가져온다고들 해요.',
];
const LOAD = { p: 0, shown: 0, t0: 0, on: false };
function loadShow(text) {
  const el = $('loading');
  if (!$('loadfire')) { el.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:10px"><canvas id="loadfire" width="64" height="56" style="width:256px;height:224px;image-rendering:pixelated"></canvas><div id="loadtxt"></div><div style="width:220px;height:8px;background:#1c140c;border:2px solid #4a3220;box-shadow:0 2px 0 #000"><div id="loadbar" style="height:100%;width:0;background:linear-gradient(#ffd27a,#d07a2a)"></div></div><div id="loadpct" style="font-size: 12px; font-family: Galmuri11, sans-serif;color:#c8a878"></div><div id="loadtip" style="max-width:420px;margin-top:8px;font-size: 12px; font-family: Galmuri11, sans-serif;color:#a89070;text-align:center;line-height:1.6"></div></div>`; }
  $('loadtxt').textContent = text; $('loadtip').textContent = LOAD_TIPS[Math.random() * LOAD_TIPS.length | 0]; el.style.display = 'flex';
  Object.assign(LOAD, { p: 0, shown: 0, t0: performance.now(), on: true });
  requestAnimationFrame(loadTick);
}
const loadSet = p => { LOAD.p = Math.max(LOAD.p, p); };
const loadDone = () => new Promise(r => { LOAD.done = r; });
function loadTick(now) {
  if (!LOAD.on) return;
  LOAD.shown += (LOAD.p - LOAD.shown) * .12 + .002; LOAD.shown = Math.min(LOAD.shown, LOAD.p);
  const k = LOAD.shown, c = $('loadfire'), x = c.getContext('2d'), t = now / 1000;
  x.clearRect(0, 0, 64, 56);
  const px = (X, Y, col) => { x.fillStyle = col; x.fillRect(X, Y, 1, 1); };
  // warm glow on the ground, growing with the fire
  for (let y = 36; y < 56; y++) for (let X = 0; X < 64; X++) { const d = Math.hypot((X - 32) / 1.6, y - 46) / (6 + k * 22); if (d < 1 && ((X + y) & 1 || d < .55)) px(X, y, `rgba(255,${150 + k * 60 | 0},70,${(1 - d) * (.15 + k * .5)})`); }
  // logs and ring of stones
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, sx = 32 + Math.cos(a) * 14 | 0, sy = 47 + Math.sin(a) * 5 | 0; x.fillStyle = `rgb(${70 + k * 60 | 0},${64 + k * 40 | 0},${60 + k * 20 | 0})`; x.fillRect(sx - 2, sy - 1, 4, 3); }
  x.fillStyle = '#5a3a20'; x.fillRect(21, 44, 22, 3); x.fillStyle = '#6e4626'; x.fillRect(23, 41, 18, 3); x.fillStyle = '#3a2412'; x.fillRect(21, 46, 22, 1);
  // flame: from a few embers to a tall tongue, flickering
  const H = 3 + k * 26, W = 3 + k * 9;
  for (let y = 0; y < H; y++) { const v = y / H, w = W * (1 - v * v) * (.8 + .2 * Math.sin(t * 9 + y * .7)), sway = Math.sin(t * 5 + y * .3) * v * 2.5;
    for (let X = -w; X <= w; X++) { const e = Math.abs(X) / (w || 1), col = e < .35 && v < .6 ? '#fff4c8' : e < .7 && v < .8 ? '#ffc23a' : '#e0601e'; if (e < 1 && (e < .8 || (X + y + (t * 20 | 0)) & 1)) px(32 + X + sway | 0, 42 - y, col); } }
  // sparks rise once it has caught
  for (let i = 0; i < k * 10; i++) { const u = (t * .7 + i * .137) % 1; px(32 + Math.sin(i * 7 + t * 2) * 6 * u | 0, 40 - u * (14 + k * 16) | 0, u < .7 ? '#ffd27a' : '#c05020'); }
  $('loadbar').style.width = (k * 100).toFixed(0) + '%';
  $('loadpct').textContent = (k * 100 | 0) + '%';
  $('loading').style.background = `radial-gradient(ellipse at 50% 40%, rgb(${42 + k * 40 | 0},${30 + k * 20 | 0},${18 + k * 6 | 0}), #0e0a06)`;
  if (LOAD.p >= 1 && LOAD.shown > .995 && now - LOAD.t0 > 700) { LOAD.on = false; $('loading').style.display = 'none'; const d = LOAD.done; LOAD.done = null; d && d(); return; }
  requestAnimationFrame(loadTick);
}

/* ---------- chests: rare, a little shine, and a fistful of loot ---------- */
const CHEST = [
  { name: '나무 상자', body: [138, 98, 60], band: [84, 66, 52], gold: 1, items: 1 },
  { name: '쇠 상자', body: [118, 116, 124], band: [70, 68, 78], gold: 2, items: 2 },
  { name: '황금 상자', body: [214, 168, 60], band: [150, 96, 40], gold: 4, items: 3 },
];
function nearChest(r = 1.7) {
  const p = G.player;
  let best = null, bd = r;
  for (const c of G.chests) { if (c.open) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
  return best;
}
function openChest(c) {
  if (c.open) return;
  c.open = true; c.t = 0; questEvent('chest');
  C.opened.push(spotKey('c', c.i));
  const T = CHEST[c.tier], L = Math.min(LV_CAP, areaLevel(MAP.zone) + c.tier);
  const g = Math.max(1, Math.round(8 * Math.pow(1.07, L - 1) * (.7 + Math.random() * .6) * T.gold * (1 + ST.gold / 100)));
  dropAt(c.x, c.y, { gold: g });
  for (let k = 0; k < T.items; k++) {
    const it = rollDrop('elite', L);
    if (k === 0 && c.tier && it.rarity < c.tier + 1) { it.rarity = c.tier + 1; it.opts = rollOptions(BASES[it.base], it.rarity); }   // the box promises at least this much
    dropAt(c.x, c.y, { item: it });
  }
  if (c.tier) C.potions = 3; C.mpots = 3;
  burst(c.x, c.y, .7, 14 + c.tier * 8, c.tier === 2 ? [255, 214, 120] : [220, 200, 160]);
  sound(c.tier ? 'rare' : 'coin');
  setStatus(`${T.name}를 열었다!${c.tier ? ' 물약도 가득 찼어요.' : ''}`, 2.6);
  gainXp(mobXp(L) * (1 + c.tier));
  saveDirty = true; hud();
}
function drawChest(c) {
  const q = project(c.x, c.y, .4);
  if (q.sx < clipX0 - 24 || q.sx > clipX1 + 24 || q.sy < clipY0 - 24 || q.sy > clipY1 + 30) return;
  const T = CHEST[c.tier], x0 = c.x - .55, x1 = c.x + .55, y0 = c.y - .38, y1 = c.y + .38, h = .55;
  box(x0, y0, 0, x1, y1, h, T.body, c.i * 3);
  for (const bx of [x0 + .18, x1 - .18]) box(bx - .05, y0 - .015, 0, bx + .05, y1 + .015, h + .015, T.band, 1);   // iron bands
  box(x0 - .015, y0 - .015, 0, x1 + .015, y1 + .015, .07, T.band, 2);                                            // a foot rim
  const k = c.open ? ease(clamp(c.t / .4, 0, 1)) : 0;
  if (k < .35) {
    // the lid, closed, with a brass lock on the front
    box(x0 - .03, y0 - .03, h, x1 + .03, y1 + .03, h + .16 * (1 - k), T.body, c.i * 3 + 1);
    for (const bx of [x0 + .18, x1 - .18]) box(bx - .05, y0 - .04, h, bx + .05, y1 + .04, h + .17, T.band, 1);
    box(c.x - .08, y1 + .02, h - .14, c.x + .08, y1 + .06, h + .08, BRASS, 5);
  } else {
    // open: a dark inside with a glint of coins, and the lid standing up at the back
    box(x0 + .06, y0 + .06, h + .01, x1 - .06, y1 - .06, h + .03, [40, 30, 26], 0);
    for (let n = 0; n < 4 + c.tier * 3; n++) sphere(x0 + .15 + hash(n, c.i) * .8, y0 + .12 + hash(c.i, n) * .5, h + .05, .06, [255, 214, 90], 'gloss');
    box(x0 - .03, y0 - .14, h, x1 + .03, y0 - .02, h + .55 * k, T.body, c.i * 3 + 1);
  }
  castShadow(c.x, c.y, .25, .62, 1, .3);
}
function drawChestShine(c) {
  if (c.open) return;
  const q = project(c.x, c.y, .7);
  if (q.sx < clipX0 - 20 || q.sx > clipX1 + 20 || q.sy < clipY0 - 40 || q.sy > clipY1 + 30) return;
  const t = G.time * 1.3 + c.i * 1.7, f = t - Math.floor(t);
  if (f < .25) {   // a little four-point twinkle that comes and goes
    const r = f < .12 ? 2 : 3, ox = Math.round(Math.sin(c.i * 3.1) * 4), oy = -4;
    drawDots([[q.sx + ox, q.sy + oy], [q.sx + ox - r, q.sy + oy], [q.sx + ox + r, q.sy + oy], [q.sx + ox, q.sy + oy - r], [q.sx + ox, q.sy + oy + r]], rgb(255, 246, 200));
  }
  if (c.tier === 2) {
    const pts = [], off = Math.floor(G.time * 10);
    for (let k = 4; k < 34; k++) if ((k + off) % 4 !== 0) pts.push([q.sx, q.sy - k]);
    drawDots(pts, rgb(255, 214, 110));
  }
}

/* ---------- hud ---------- */
const $ = id => document.getElementById(id);
/* 희귀도 오라: good gear shows — sparks rise around the hero in the colour of the best piece worn, motes circle for legendary and better */
function heroAura(dt) {
  const p = G.player; if (!p || G.over) return;
  let best = -1; for (const s of SLOTS) { const it = C.equip[s.id]; if (it && it.rarity > best) best = it.rarity; }
  if (best < 2) return;
  const setOn = best <= 4 && ST && ST.sets && Object.values(ST.sets).some(n => n >= 2);   // 세트 2개 이상: 오라가 세트 초록으로
  const col = setOn ? SET_RGB : RARITY[best].rgb, rate = [0, 0, 2.5, 4, 6, 9][best];
  if (Math.random() < dt * rate) { const a = Math.random() * 6.283, r = .35 + Math.random() * .35; G.sparks.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: .2 + Math.random() * 1.2, vx: 0, vy: 0, vz: 1.2 + Math.random(), t: 0, life: .7, color: col, small: true, float: true }); }
  if (best >= 4 && Math.random() < dt * 10) { const a = G.time * 2.4 + Math.random() * .4, r = .75; G.sparks.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: 1 + Math.sin(G.time * 3) * .3, vx: 0, vy: 0, vz: 0, t: 0, life: .35, color: best >= 5 ? [255, 236, 200] : col, small: true, float: true }); }
  if (best >= 5 && (p.auraT = (p.auraT || 0) - dt) <= 0) { p.auraT = 2.2; G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 1.4, col, T: .6 }); }
}
/* 보스 공간 연출: in a boss fight the arena itself joins in — the roof sheds stone, the ground cracks with lava, ice falls,
   lightning finds marked ground — faster as the boss weakens */
function arenaHazard(dt) {
  if (MAP.town) return;
  const p = G.player, b = G.enemies.find(e => e.type === 'boss' && e.awake && e.state !== 'dead');
  if (!b || Math.hypot(b.x - p.x, b.y - p.y) > 15) { G.arenaT = 3; return; }
  if ((G.arenaT = (G.arenaT ?? 3) - dt) > 0) return;
  const hpK = b.hp / b.maxHp; G.arenaT = 2.2 + hpK * 3;
  const el0 = (ZONES[MAP.zone] || {}).elem, els = ['fire', 'cold', 'light'];
  const n = 2 + (hpK < .5 ? 1 : 0) + (hpK < .25 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, r = k === 0 ? .6 : 2 + Math.random() * 3.5, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
    if (!canStand(x, y, .3)) continue;
    G.icicles.push({ x, y, t: 0, T: 1.3 + k * .15, lvl: b.lvl, el: el0 && el0 !== 'all' ? el0 : els[(Math.random() * 3) | 0], r: 1.5, arena: true });
  }
  G.shake = Math.max(G.shake, .12); sound('heavy');
  if (!G.arenaSaid) { G.arenaSaid = true; setStatus('보스 공간이 흔들려요 · 바닥 표시를 피하세요', 2.5); }
}
/* 몬스터 크기: people stand as tall as the hero, the bugs are grown wrong and big */
const MOB_SCALE = { raider: 1.6, lancer: 1.55, beetle: 1.65, bat: 1.35, horn: 1.2, fox: 1.2, toad: 1.25, spore: 1.15, wisp: 1.1, elite: 1.25 };
const BOSS_SCALE = { rift: 1.75, ashlord: 1.6, keeper: 1.6, frost: 1.5, redback: 1.55 };
function mobScaleOf(e) {
  if (e.type === 'boss') {   // 보스: much bigger; on waking it rears up from a crouch to full height
    const k = BOSS_SCALE[e.bossId] || BOSS_SCALE[e.kind] || 1.45;
    if (e.wokeAt == null) return k * .9;
    const t = clamp((G.time - e.wokeAt) / 1.3, 0, 1);
    return k * (t < 1 ? .9 + .1 * EASE.outQuad(t) + Math.sin(t * Math.PI) * .12 : 1);
  } return (MOB_SCALE[e.type] || 1) * (e.type !== 'elite' && e.ename ? 1.15 : 1); }
function manaCost(id) { const s = SKILLS[id]; return Math.round((6 + (s.tier || 1) * 1.1 + Math.min(10, s.cd || 0) * .8) * (runeOf(id) === 'swift' ? .75 : 1)); }
/* 디아블로식 구슬: two dithered glass orbs in the bottom corners, life on the left, mana on the right */
const ORB_N = 72;
/* 구슬 고도화: a bronze housing with rivets and two horns, thick glass, liquid with a swirling surface, rising bubbles,
   a lighter "just lost" band that drains after a hit, and a glass glint on top */
function orbPaint(cv, f, base, t, lag = f) {
  if (!cv) return;
  const N = ORB_N, g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data, c = N / 2 - .5, R0 = N / 2 - 9;
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => B[(y & 3) * 4 + (x & 3)];
  const BRONZE = [[44, 28, 14], [92, 62, 30], [150, 108, 52], [206, 162, 90], [246, 214, 150]];
  const put = (x, y, col) => { const i = (y * N + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
  const mul = (col, k) => col.map(v => Math.max(0, Math.min(255, v * k)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - c, dy = y - c, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    // horns: two curled bronze spurs on the upper sides
    const hornL = Math.hypot(dx + R0 * .78, dy + R0 * .78) < 5.5 - Math.max(0, -(dx + R0 * .78) - (dy + R0 * .78)) * .4;
    const hornR = Math.hypot(dx - R0 * .78, dy + R0 * .78) < 5.5 - Math.max(0, (dx - R0 * .78) - (dy + R0 * .78)) * .4;
    if (r > R0 + 7.5 && !hornL && !hornR) continue;
    if (r > R0 || hornL || hornR) {   // the housing: bevelled bronze, lit from the upper left, rivets every 30°
      const rim = clamp((r - R0) / 7.5, 0, 1), light = -Math.cos(a + 2.36) * .5 + .5;
      let k = Math.floor(clamp(light * 3 + (rim < .25 ? 1 : rim > .8 ? -1 : 0) + (bay(x, y) - .5) * .9, 0, 4));
      const ra = ((a + Math.PI) / (Math.PI / 6)) % 1, rr = Math.abs(r - (R0 + 3.6));
      if (Math.abs(ra - .5) < .09 && rr < 1.4 && !hornL && !hornR) k = light > .5 ? 4 : 3;
      if (r > R0 + 6.6 && !hornL && !hornR) k = 0;
      put(x, y, BRONZE[k]); continue;
    }
    // inside the glass
    const surf = N - 9 - f * (N - 18) + Math.sin(x * .28 + t * 2.6) * 1.4 + Math.sin(x * .11 - t * 1.7) * 1.1;
    const lagS = N - 9 - lag * (N - 18);
    let col;
    if (y >= surf) {
      // liquid: deeper toward the bottom and edges, a slow swirl of lighter dither
      const depth = (y - surf) / (N - surf + 1), edge = r / R0;
      const swirl = Math.sin(a * 3 + t * 1.3 + r * .25) * .5 + .5;
      let k = .95 - depth * .35 - edge * edge * .45 + (swirl > .72 && bay(x, y) < .4 ? .25 : 0) + (bay(x, y) - .5) * .18;
      if (y - surf < 1.6) k += .55;   // meniscus
      col = mul(base, k);
      // bubbles rising
      for (let q = 0; q < 5; q++) { const bx = c + Math.sin(q * 2.1 + t * .7) * R0 * .5, by = N - 9 - ((t * (6 + q * 2) + q * 13) % (N - 18)); if (by > surf + 2 && Math.hypot(x - bx, y - by) < 1.3) col = mul(base, 1.6); }
    } else if (y >= lagS && lag > f) {   // what was just lost: a pale band that drains away
      col = bay(x, y) < .6 ? mul(base, .55).map(v => v + 40) : [40, 30, 36];
    } else {
      const k = .2 + (1 - r / R0) * .12 + (bay(x, y) < .25 ? .05 : 0);
      col = [44 * k * 3, 34 * k * 3, 48 * k * 3];
    }
    // the glass: a dark band at the rim, a curved glint at the upper left, a small bounce light lower right
    if (r > R0 - 1.5) col = mul(col, .55);
    const gl = Math.hypot(dx + R0 * .32, dy + R0 * .38);
    if (gl < R0 * .34 && gl > R0 * .22 && dx + R0 * .32 < 1 && dy + R0 * .38 < 2 && (dx + R0 * .32) + (dy + R0 * .38) < -2 && bay(x, y) < .75) col = col.map(v => v * .35 + 255 * .65);
    if (Math.hypot(dx + R0 * .42, dy + R0 * .1) < 2) col = [255, 250, 236];
    if (Math.abs(r - R0 * .82) < .8 && a > .3 && a < 1.2 && bay(x, y) < .5) col = col.map(v => v * .6 + 200 * .4);
    put(x, y, col);
  }
  g.putImageData(img, 0, 0);
}
let orbLast = '', orbLagH = 1, orbLagM = 1;
function drawHudOrbs() {
  const p = G.player; if (!p || !ST.maxHp || !$('orbhp')) return;
  const fh = clamp(p.hp / ST.maxHp, 0, 1), fm = clamp((p.mp ?? ST.maxMp) / ST.maxMp, 0, 1), t = Math.round(G.time * 10) / 10;
  orbLagH = orbLagH > fh ? Math.max(fh, orbLagH - .004) : fh; orbLagM = orbLagM > fm ? Math.max(fm, orbLagM - .004) : fm;
  const key = fh.toFixed(3) + fm.toFixed(3) + orbLagH.toFixed(2) + orbLagM.toFixed(2) + t; if (key === orbLast) return; orbLast = key;
  const low = fh < .3 && Math.sin(G.time * 8) > 0;
  orbPaint($('orbhp'), fh, low ? [255, 80, 60] : p.poisonT > 0 ? [90, 190, 60] : [205, 36, 28], G.time, orbLagH);
  orbPaint($('orbmp'), fm, [46, 86, 224], G.time + 1.7, orbLagM);
  $('orbhpt').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${ST.maxHp}`;
  $('orbmpt').textContent = `${Math.floor(p.mp ?? ST.maxMp)} / ${ST.maxMp}`;
}
// 남은 포인트 알림: stat points (bag) and skill points for the weapon in hand (U), on the menu button too
function ptsBadges() {
  let sk = 0; try { const k = weaponKind(); sk = pointsLeft(k) + (hasShield() ? pointsLeft('shield') : 0); } catch (e) {}
  const sp = (C.statPoints || 0) + (C.level >= 60 ? paraFree() : 0), key = sp + ':' + sk;
  if (ptsBadges.k === key) return; ptsBadges.k = key;
  const set = (el, n) => { if (!el) return; el.classList.toggle('pts', n > 0); if (n > 0) el.dataset.n = n; else delete el.dataset.n; };
  set($('menubtn'), sp + sk); set(document.querySelector('#menu button[data-k="p"]'), sp); set(document.querySelector('#menu button[data-k="u"]'), sk);
}
function hud() {
  const p = G.player;
  $('hpfill').style.width = Math.max(0, p.hp / ST.maxHp * 100) + '%';
  $('hptext').textContent = `${Math.max(0, Math.ceil(p.hp))}/${ST.maxHp}`; drawHudOrbs();
  const PL = C.level >= 60 ? paraState() : null;
  $('lv').innerHTML = `Lv ${C.level}` + (PL && PL.lv ? ` <span style="color:#ffa040">✦${PL.lv}</span>` : '') + (C.statPoints || (PL && paraFree()) ? ` <span style="color:#c8961e">+${(C.statPoints || 0) + (PL ? paraFree() : 0)}</span>` : '');
  ptsBadges();
  const need = xpNeed(C.level);
  const xf = PL ? PL.xp / paraNeed(PL.lv) : C.xp / need;   // 60레벨부터는 전설 레벨 막대
  $('xpfill').style.width = xf * 100 + '%'; $('xpfill').style.background = PL ? '#ffa040' : '';
  if ($('xpbig')) { $('xpbig').firstElementChild.style.width = xf * 100 + '%'; $('xpbig').dataset.t = PL ? `Lv 60 · 전설 ${PL.lv} · ${Math.floor(xf * 100)}%` : `Lv ${C.level} · ${Math.floor(xf * 100)}%`; }
  $('xptext').textContent = PL ? `전설 ${PL.lv} · ${Math.floor(xf * 100)}%` : `${Math.floor(xf * 100)}%`;
  let pots = '';
  for (let k = 0; k < 3; k++) {
    const f = clamp(C.potions - k, 0, 1);
    pots += f >= 1 ? '<i class="pip on"></i>' : f > 0 ? `<i class="pip part" style="--f:${Math.round(f * 100)}%"></i>` : '<i class="pip"></i>';
  }
  $('pots').innerHTML = pots;
  if ($('potH')) {   // 하단 물약 칸: the bottle fills to what is left, with the count beside the key
    const h = C.potions, m = C.mpots ?? 3;
    $('potH').style.setProperty('--f', Math.round(h / 3 * 100) + '%'); $('potH').querySelector('em').textContent = Math.floor(h);
    $('potM').style.setProperty('--f', Math.round(m / 3 * 100) + '%'); $('potM').querySelector('em').textContent = Math.floor(m);
    $('potH').classList.toggle('empty', h < 1); $('potM').classList.toggle('empty', m < 1);
  }
  let mp = '';
  for (let k = 0; k < 3; k++) { const f = clamp((C.mpots ?? 3) - k, 0, 1); mp += f >= 1 ? '<i class="pip mana on"></i>' : f > 0 ? `<i class="pip mana part" style="--f:${Math.round(f * 100)}%"></i>` : '<i class="pip mana"></i>'; }
  $('mpots').innerHTML = mp;
  const left = G.enemies.filter(e => e.state !== 'dead').length;
  const z = MAP.zone, opened = G.chests.filter(c => c.open).length, found = MAP.pois.filter(p => p.found).length;
  if (MAP.town) $('info').textContent = `${TOWN_NAME} · 마을 · 상인 앞에서 F · 동쪽 길로 숲`;
  else $('info').textContent = (G.rift ? `균열 ${G.rift.depth}층${G.rift.cleared ? ' · 수호자 처치' : ''} · ` : '') + `구역 ${z + 1} ${ZONES[z].name} · 몬스터 Lv ${areaLevel(z)} · 남은 적 ${left} · 발견 ${found}/${MAP.pois.length} · 상자 ${opened}/${G.chests.length}`;
  $('gold').textContent = C.gold;
  $('dust').textContent = C.dust;
}
let statusTimer = 0;
function setStatus(t, hold = 2.4) { $('status').textContent = t; statusTimer = hold; }
let toastTimer = 0;
/* 구역 이름: fades in over the middle of the screen when you arrive, then away */
function zoneTitle(z) {
  const el = $('zonetitle'); if (!el) return;
  const reg = z < 0 ? null : REGIONS[ZONES[z].region || 0];
  el.innerHTML = z < 0 ? `<small>마을</small><b>${TOWN_NAME}</b><em>상인 앞에서 F</em>`
    : `<small>${reg ? reg.name : ''} · 구역 ${z + 1}</small><b>${ZONES[z].name}</b><em>몬스터 Lv ${areaLevel(z)}~${Math.min(LV_CAP, areaLevel(z) + 1)} · ${resText(REGION_RES[ZONES[z].region || 0])}</em>`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function toast(html, hold = 2.2) { const t = $('toast'); t.innerHTML = html; t.style.display = 'block'; toastTimer = hold; }

/* ---------- helpers ---------- */
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/* 게임패드(12/1): 표준 배치(엑스박스·듀얼센스). 왼쪽 스틱 이동, 오른쪽 스틱 조준, RT 공격(누르고 있으면 모으기).
   나머지 버튼은 키보드 키를 누른 것과 똑같이 보낸다 — 창이 열려 있으면 B는 Esc */
const PAD_KEYS = { 0: ' ', 1: 'f', 2: '3', 3: '4', 4: '5', 5: '6', 6: '2', 10: 'c', 11: 'r', 12: '1', 13: 'q', 14: 't', 15: 'z', 8: 'i', 9: 'm' };
const PAD_DEAD = .28;
const pad = { on: false, down: {}, move: [0, 0], aim: null, aimT: -9, rt: false, idx: -1 };
const padWin = () => invOpen || statsOpen || !!townOpen || ($('menu') && $('menu').classList.contains('open')) || ($('achdlg') && $('achdlg').classList.contains('open')) || ($('bigdoll') && $('bigdoll').classList.contains('open'));
function padKey(type, key) { dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })); }
function pollPad() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for (const g of list || []) if (g && g.connected && g.mapping === 'standard') { gp = g; break; }
  if (!gp) { if (pad.on) { pad.on = false; pad.move = [0, 0]; pad.aim = null; } return; }
  if (!pad.on) { pad.on = true; pad.idx = gp.index; if (!window.titleOpen) toast('게임패드 연결됨<small>왼쪽 스틱 이동 · 오른쪽 스틱 조준 · RT 공격 · A 구르기 · B 줍기·대화 · LT·X·Y·LB·RB 스킬 2~6 · RS 궁극기 · LS 방패 · ↑↓ 물약 · ← 유물 · → 무기 교체 · View 가방 · Menu 메뉴</small>', 6); }
  const ax = gp.axes, dz = v => Math.abs(v) < PAD_DEAD ? 0 : (v - Math.sign(v) * PAD_DEAD) / (1 - PAD_DEAD);
  pad.move = [dz(ax[0] || 0), dz(ax[1] || 0)];
  const rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
  if (Math.hypot(rx, ry) > .35) { const wx = rx + ry, wy = ry - rx; pad.aim = Math.atan2(wy, wx); pad.aimT = G.time; G.mouse = null; }
  else if (G.time - pad.aimT > .25) pad.aim = null;
  if (Math.hypot(pad.move[0], pad.move[1]) > 0) G.mouse = null;   // 패드로 움직이면 마우스 조준을 놓는다
  const B = gp.buttons, now = {};
  for (let i = 0; i < B.length; i++) now[i] = !!(B[i] && (B[i].pressed || B[i].value > .5));
  for (let i = 0; i < B.length; i++) {
    if (now[i] === !!pad.down[i]) continue;
    if (i === 7) {   // RT: 마우스 왼쪽 버튼과 같다 (누르면 모으기 시작, 떼면 공격)
      if (now[i] && !padWin() && !window.titleOpen) { ensureAudio(); if (G.over) { const b = document.querySelector('#deathui button'); if (b) b.click(); } else if (holdable() && !G.paused && G.player && !(G.player.roll > 0) && !G.player.chan) G.player.hold = { t: 0 }; else attack(); }
      else if (!now[i] && G.player && G.player.hold) holdRelease();
      continue;
    }
    let key = PAD_KEYS[i]; if (key == null) continue;
    if (now[i]) {
      if (G.over && i === 0) { const b = document.querySelector('#deathui button'); if (b) { b.click(); continue; } }
      if (i === 1 && (padWin() || G.scene || G.bossIntro)) key = 'Escape';
      padKey('keydown', key);
    } else padKey('keyup', key === ' ' ? ' ' : key);
  }
  pad.down = now;
}
function padRumble(strong, weak, ms) {
  if (!pad.on) return;
  try { const g = navigator.getGamepads()[pad.idx], v = g && g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); } catch (e) {}
}
/* 모바일 터치(12/1): 왼쪽 아래 어디든 누르면 그 자리에 조이스틱, 오른쪽 아래 공격·구르기·스킬 4칸·궁극기·물약·줍기, 위에 창 버튼.
   공격·스킬을 누르면 가장 가까운 적을 자동으로 겨눈다. 터치 기기(html.touch, index.html 머리 스크립트)에서만 만든다 */
const touch = { on: false, move: [0, 0], aim: null, aimT: -9, held: new Set(), el: null, t: 0, slots: [] };
const TOUCHY = () => document.documentElement.classList.contains('touch');
const stickAim = () => pad.aim != null ? pad.aim : touch.aim;
function touchTarget(range) {
  const p = G.player; let best = null, bd = range, bs = 1e9;
  for (const e of G.enemies) { if (!alive(e) || e.state === 'spawn') continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - (e.r || .5); if (d > bd) continue; const s = d + Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.yaw)) * .8; if (s < bs) { bs = s; best = e; } }
  return best;
}
function touchAim() { const p = G.player, e = p && touchTarget(9); touch.aim = e ? Math.atan2(e.y - p.y, e.x - p.x) : null; touch.aimT = G.time; G.mouse = null; }
const TOUCH_CSS = `
html.touch #skillbar, html.touch #keybar, html.touch .potslot, html.touch #xpbig, html.touch #menubtn, html.touch #musicbtn, html.touch #mute { display: none !important; }
html.touch .orb { transform: scale(.6); transform-origin: top left; top: 12px; bottom: auto; } html.touch #orbL { left: 252px; } html.touch #orbR { left: 344px; right: auto; }
html.touch #questhud { transform: scale(.82); transform-origin: top right; top: 58px; right: 8px; }
html.touch #bottom { bottom: auto; top: 104px; left: 260px; right: 260px; justify-content: center; }
#touchui { position: fixed; inset: 0; z-index: 42; pointer-events: none; display: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
html.touch #touchui { display: block; }
html.touch body:has(#panels > .open) #touchui, html.touch body:has(#town.open) #touchui, html.touch body:has(#menu.open) #touchui, html.touch body:has(#achdlg.open) #touchui,
html.touch body:has(#scene.open) #touchui, html.touch body:has(#bossintro.open) #touchui, html.touch body:has(#opening.open) #touchui, html.touch body:has(#creator.open) #touchui, html.touch body:has(#bigdoll.open) #touchui, html.touch body:has(#deathui) #touchui { display: none; }
html.touch body:has(#panels > .open) .orb, html.touch body:has(#town.open) .orb, html.touch body:has(#menu.open) .orb, html.touch body:has(#achdlg.open) .orb, html.touch body:has(#bigdoll.open) .orb { display: none; }
body.pro #touchui .top, body.pro #touchui .tb:not([data-t=atk]):not([data-t=roll]) { display: none; }
html.touch .box { max-height: calc(100vh - 16px); } html.touch #town.skills #townbox { margin-bottom: 0; max-height: calc(100vh - 16px); }
html.touch #panels .box { -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
#touchui .zone { position: absolute; left: 0; bottom: 0; width: 42%; height: 72%; pointer-events: auto; touch-action: none; }
#touchui .base { position: absolute; width: 150px; height: 150px; margin: -75px 0 0 -75px; border-radius: 50%; border: 3px solid rgba(232, 200, 112, .55); background: radial-gradient(rgba(20, 14, 8, .25), rgba(20, 14, 8, .5)); opacity: .45; transition: opacity .15s; }
#touchui .base.on { opacity: 1; transition: none; }
#touchui .knob { position: absolute; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #f6e2a8, #c8962e 60%, #6a4a1a); box-shadow: 0 3px 0 rgba(0,0,0,.5); }
#touchui .tb { position: absolute; pointer-events: auto; touch-action: none; border-radius: 50%; box-sizing: border-box; border: 3px solid #8a6230; color: #f6e6c0; text-align: center; display: flex; align-items: center; justify-content: center; flex-direction: column;
  background: radial-gradient(circle at 40% 35%, rgba(86, 61, 36, .92), rgba(36, 25, 14, .92)); box-shadow: 0 3px 0 rgba(0,0,0,.55); font-size: 12px; font-family: Galmuri11, sans-serif; overflow: hidden; }
#touchui .tb.down { filter: brightness(1.45); transform: scale(.94); }
#touchui .tb.off { opacity: .38; }
#touchui .tb img { width: 64%; height: 64%; image-rendering: pixelated; pointer-events: none; }
#touchui .tb b { font-size: 24px; font-family: Galmuri11, sans-serif; line-height: 1; pointer-events: none; }
#touchui .tb em { font-style: normal; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; pointer-events: none; }
#touchui .tb u { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(rgba(10, 8, 12, .72) var(--cd, 0%), transparent 0); text-decoration: none; pointer-events: none; }
#touchui .tb i { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: 24px; font-family: Galmuri11, sans-serif; color: #fff; text-shadow: 0 2px 0 #000; pointer-events: none; }
#touchui .tb .n { position: absolute; right: 6px; bottom: 2px; font-size: 12px; font-family: Galmuri11, sans-serif; color: #ffd24a; text-shadow: 0 1px 0 #000; }
#touchui .top { position: absolute; top: 8px; right: 8px; display: flex; gap: 6px; pointer-events: auto; }
#touchui .top button { height: 42px; min-width: 58px; padding: 0 8px; border: 2px solid #8a6230; color: #f2dcaa; background: linear-gradient(#563d24, #322110); font-size: 12px; font-family: Galmuri11, sans-serif; touch-action: manipulation; position: relative; }
#touchui .top button.pts::after { content: attr(data-n); position: absolute; right: -6px; top: -8px; min-width: 18px; padding: 1px 3px; background: #e0602a; color: #fff; border: 1px solid #000; font-size: 12px; font-family: Galmuri11, sans-serif; }
#touchclose { position: fixed; z-index: 70; right: 8px; top: 8px; display: none; height: 46px; padding: 0 16px; border: 2px solid #b0703a; color: #ffe8c0; background: linear-gradient(#6a3a20, #3a1e10); box-shadow: 0 3px 0 rgba(0,0,0,.55); font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; touch-action: manipulation; }
html.touch #touchclose.on { display: block; }
html.touch #tip, html.touch #tipc { max-width: 46vw; }
#rotatemsg { position: fixed; inset: 0; z-index: 5000; opacity: 1 !important; visibility: visible !important; transform: none !important; display: none; flex-direction: column; gap: 18px; align-items: center; justify-content: center; background: #120d08; color: #f2dcaa; text-align: center; padding: 24px; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
#rotatemsg .ph { width: 70px; height: 116px; border: 4px solid #e8c870; border-radius: 12px; animation: rot 2.2s ease-in-out infinite; }
#rotatemsg button { padding: 10px 18px; border: 2px solid #8a6230; color: #f2dcaa; background: linear-gradient(#563d24, #322110); font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
@keyframes rot { 0%, 30% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }
@media (orientation: portrait) { html.touch #rotatemsg { display: flex; } }
`;
// 오른쪽 아래 버튼 자리 (화면 오른쪽·아래에서 중심까지, 지름). k: 보낼 키, aim: 누를 때 가까운 적 겨누기
const TOUCH_BTNS = [
  { id: 'atk', r: 100, b: 100, d: 136, aim: true },
  { id: 'roll', r: 252, b: 54, d: 84, k: ' ', lab: '<b>↻</b><em>구르기</em>' },
  { id: 'h0', r: 240, b: 162, d: 78, k: '2', aim: true, slot: 0 },
  { id: 'h1', r: 196, b: 248, d: 78, k: '3', aim: true, slot: 1 },
  { id: 'h2', r: 108, b: 270, d: 78, k: '4', aim: true, slot: 2 },
  { id: 'h3', r: 34, b: 214, d: 66, k: '5', aim: true, slot: 3 },
  { id: 'ult', r: 336, b: 128, d: 70, k: 'r', aim: true, lab: '<b>R</b><em>궁극기</em>' },
  { id: 'pot', r: 336, b: 44, d: 60, k: '1', lab: '<b style="color:#ff6a5a">♥</b><em>물약</em>' },
  { id: 'mana', r: 408, b: 44, d: 60, k: 'q', lab: '<b style="color:#6aa8ff">◆</b><em>마나</em>' },
  { id: 'f', r: 410, b: 124, d: 64, k: 'f', lab: '<b>F</b><em>줍기·대화</em>' },
  { id: 'z', r: 330, b: 216, d: 54, k: 'z', lab: '<b>Z</b><em>무기</em>' },
  { id: 'c', r: 396, b: 216, d: 54, k: 'c', aim: true, lab: '<b>C</b><em>방패</em>' },
  { id: 't', r: 462, b: 216, d: 54, k: 't', lab: '<b>T</b><em>유물</em>' },
];
function buildTouch() {
  if (touch.el || window.GALLERY || !document.documentElement.classList.contains('touch')) return;
  const st = document.createElement('style'); st.id = 'touchcss'; st.textContent = TOUCH_CSS; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'touchui'; touch.el = ui;
  ui.innerHTML = `<div class="zone"><div class="base" style="left:140px;top:calc(100% - 130px)"><div class="knob"></div></div></div>` +
    TOUCH_BTNS.map(b => `<div class="tb" data-t="${b.id}" style="right:${b.r - b.d / 2}px;bottom:${b.b - b.d / 2}px;width:${b.d}px;height:${b.d}px">${b.lab || ''}<u></u><i></i></div>`).join('') +
    `<div class="top"><button type="button" data-k="i">가방</button><button type="button" data-k="u">스킬</button><button type="button" data-k="p">능력치</button><button type="button" data-k="b">귀환</button><button type="button" data-k="m">메뉴</button><button type="button" data-full="1">⛶</button></div>`;
  document.body.appendChild(ui);
  const rm = document.createElement('div'); rm.id = 'rotatemsg';
  rm.innerHTML = `<div class="ph"></div><div>화면을 가로로 돌려 주세요</div><button type="button">가로 전체화면으로</button>`;
  rm.querySelector('button').addEventListener('click', () => { goFullLand(); });
  document.body.appendChild(rm);
  const cl = document.createElement('button'); cl.id = 'touchclose'; cl.type = 'button'; cl.textContent = '✕ 닫기';
  cl.addEventListener('click', ev => { ev.stopPropagation(); hideTip(); padKey('keydown', 'Escape'); padKey('keyup', 'Escape'); }); document.body.appendChild(cl); touch.close = cl;
  // 창 안 물건: 손가락으로 한 번 누르면 설명만(손을 떼도 남는다), 같은 것을 한 번 더 누르면 원래 클릭(장착·구매 등), 가방에서 길게 누르면 분해(우클릭)
  const TIPS = '.bitem, #inv .slot, #town .cell';
  let armed = null, lp = 0, lpFired = false, lastTouch = 0;
  addEventListener('pointerleave', ev => { if (ev.pointerType === 'touch' && ev.target.closest && ev.target.closest(TIPS)) ev.stopPropagation(); }, true);
  addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch') return; lastTouch = performance.now(); lpFired = false; clearTimeout(lp);
    const el = ev.target.closest && ev.target.closest(TIPS);
    if (!el) { if (!ev.target.closest('#tip, #tipc')) hideTip(); return; }
    if (el.closest('#bag')) lp = setTimeout(() => { lpFired = true; armed = null; hideTip(); el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); }, 550);
  }, true);
  const lpStop = () => clearTimeout(lp);
  addEventListener('pointerup', lpStop, true); addEventListener('pointercancel', lpStop, true);
  addEventListener('pointermove', ev => { if (ev.pointerType === 'touch' && (Math.abs(ev.movementX) + Math.abs(ev.movementY) > 6)) lpStop(); }, true);
  addEventListener('contextmenu', ev => { if (performance.now() - lastTouch < 1500 && ev.isTrusted) { ev.preventDefault(); ev.stopPropagation(); } }, true);   // 브라우저가 스스로 띄우는 길게 누르기 메뉴는 막는다(위에서 직접 보냄)
  addEventListener('click', ev => {
    if (performance.now() - lastTouch > 800) return;
    const el = ev.target.closest && ev.target.closest(TIPS);
    if (lpFired) { lpFired = false; ev.stopPropagation(); ev.preventDefault(); return; }
    if (!el) return;
    if (armed !== el || !el.isConnected) { armed = el; ev.stopPropagation(); ev.preventDefault(); return; }
    armed = null; setTimeout(hideTip, 0);
  }, true);
  // 조이스틱: 왼쪽 아래 영역 어디를 눌러도 그 자리에서 시작
  const zone = ui.querySelector('.zone'), base = zone.querySelector('.base'), knob = base.querySelector('.knob'), R = 62;
  let sid = null, ox = 0, oy = 0;
  const place = (x, y) => { const r = zone.getBoundingClientRect(); base.style.left = (x - r.left) + 'px'; base.style.top = (y - r.top) + 'px'; };
  zone.addEventListener('pointerdown', ev => {
    ev.preventDefault(); ev.stopPropagation(); ensureAudio(); if (sid != null) return;
    sid = ev.pointerId; try { zone.setPointerCapture(sid); } catch (e) {} ox = ev.clientX; oy = ev.clientY; place(ox, oy); base.classList.add('on'); knob.style.transform = '';
  });
  zone.addEventListener('pointermove', ev => {
    if (ev.pointerId !== sid) return; ev.preventDefault(); ev.stopPropagation();
    let dx = ev.clientX - ox, dy = ev.clientY - oy; const l = Math.hypot(dx, dy);
    if (l > R) { ox += dx / l * (l - R); oy += dy / l * (l - R); place(ox, oy); dx = dx / l * R; dy = dy / l * R; }   // 손가락이 멀리 가면 받침이 따라온다
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const m = Math.hypot(dx, dy) / R; touch.move = m < .18 ? [0, 0] : [dx / R, dy / R];
  });
  const end = ev => { if (ev.pointerId !== sid) return; ev.stopPropagation(); sid = null; touch.move = [0, 0]; base.classList.remove('on'); knob.style.transform = ''; base.style.left = '140px'; base.style.top = 'calc(100% - 130px)'; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  // 버튼: 누르는 동안 키를 누른 것과 같다. 공격은 마우스 왼쪽처럼(누르고 있으면 모으기)
  for (const el of ui.querySelectorAll('.tb')) {
    const B = TOUCH_BTNS.find(b => b.id === el.dataset.t); let pid = null;
    el.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation(); if (pid != null || el.classList.contains('off')) return; pid = ev.pointerId; try { el.setPointerCapture(pid); } catch (e) {}
      ensureAudio(); el.classList.add('down'); if (B.aim) { touch.held.add(B.id); touchAim(); }
      const key = B.slot != null ? HOT_KEYS[touch.slots[B.slot]] : B.k; el.dataset.key = key || '';
      if (B.slot != null && !key) { el.classList.remove('down'); touch.held.delete(B.id); pid = null; return; }
      if (B.id === 'atk') { const p = G.player; if (G.over) return; if (holdable() && !G.paused && p && !(p.roll > 0) && !p.chan) p.hold = { t: 0 }; else attack(); }
      else padKey('keydown', key);
    });
    const up = ev => {
      if (ev.pointerId !== pid) return; ev.stopPropagation(); pid = null; el.classList.remove('down'); touch.held.delete(B.id);
      if (B.id === 'atk') { if (G.player && G.player.hold) holdRelease(); } else padKey('keyup', el.dataset.key || B.k);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', ev => ev.preventDefault());
  }
  for (const b of ui.querySelectorAll('.top button')) b.addEventListener('click', ev => { ev.stopPropagation(); ensureAudio(); if (b.dataset.full) goFullLand(); else { padKey('keydown', b.dataset.k); padKey('keyup', b.dataset.k); } });
  { const h = document.querySelector('#opening .ohint span'); if (h) h.textContent = '왼쪽 조이스틱 이동 · 오른쪽 버튼 공격 · 메뉴는 오른쪽 위'; }
  touch.on = true;
}
function goFullLand() { try { toggleFullscreen(); } catch (e) {} setTimeout(() => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) {} }, 350); }
// 버튼 그림·대기 시간 (0.1초마다), 누르고 있는 동안 계속 겨누기
function touchTick(dt) {
  if (!touch.on || !G.player) return;
  if (touch.held.size) touchAim(); else if (touch.aim != null && G.time - touch.aimT > .35) touch.aim = null;
  if ((touch.t -= dt) > 0) return; touch.t = .1;
  touch.close.classList.toggle('on', !!padWin());
  const ui = touch.el, hb = hotbar(), get = id => ui.querySelector(`[data-t="${id}"]`);
  const cdSet = (el, cd, max) => { const f = cd > 0 && max ? Math.min(1, cd / max) : 0; el.querySelector('u').style.setProperty('--cd', Math.round(f * 100) + '%'); el.querySelector('i').textContent = cd > 0 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd)) : ''; };
  // 스킬 버튼 넷: 단축키 칸(2~9) 가운데 지금 무기로 쓸 수 있는 것을 앞에서부터
  touch.slots = []; for (let i = 0; i < hb.length && touch.slots.length < 4; i++) if (hb[i] && SKILLS[hb[i]] && hotUsable(hb[i])) touch.slots.push(i);
  for (let i = 0; i < 4; i++) {
    const el = get('h' + i), id = touch.slots[i] != null ? hb[touch.slots[i]] : null, s = id && SKILLS[id], ok = !!s, key = id || '';
    if (el.dataset.s !== key) { el.dataset.s = key; el.innerHTML = (s ? `<img src="${skillIconURL(id)}" alt="">` : '<em>스킬</em>') + '<u></u><i></i>'; el.style.borderColor = s ? ROLE_C[s.role] : ''; }
    el.classList.toggle('off', !ok); cdSet(el, ok ? G.cds[id] || 0 : 0, ok ? (G.cdFull && G.cdFull[id]) || s.cd : 0);
  }
  { const el = get('atk'), w = C.equip.main, k = w ? w.base : ''; if (el.dataset.w !== k) { el.dataset.w = k; el.innerHTML = (w ? `<img src="${iconURL(w.base)}" alt="">` : '<b>✊</b>') + '<u></u><i></i>'; } }
  { const u = ultId(), el = get('ult'); el.classList.toggle('off', !u); cdSet(el, u ? G.cds[u] || 0 : 0, u ? SKILLS[u].cd : 0); }
  { const sh = hasShield() ? shieldId() : null, el = get('c'); el.style.display = sh ? '' : 'none'; if (sh) cdSet(el, G.cds[sh] || 0, SKILLS[sh].cd); }
  get('t').style.display = C.equip.relic ? '' : 'none';
  const potN = (el, n) => { let t = el.querySelector('.n'); if (!t) { t = document.createElement('span'); t.className = 'n'; el.appendChild(t); } t.textContent = Math.floor(n); el.classList.toggle('off', n < 1); };
  potN(get('pot'), C.potions || 0); potN(get('mana'), C.mpots ?? 0);
  { const near = !!(nearNpc() || nearChest() || nearWay() || nearPortal() || (G.drops || []).some(d => Math.hypot(d.x - G.player.x, d.y - G.player.y) < 2)); get('f').style.opacity = near ? 1 : .5; }
  const pts = (k, n) => { const b = ui.querySelector(`.top button[data-k="${k}"]`); if (!b) return; b.classList.toggle('pts', n > 0); if (n > 0) b.dataset.n = n; };
  let sk = 0; try { sk = pointsLeft(weaponKind()) + (hasShield() ? pointsLeft('shield') : 0); } catch (e) {}
  pts('p', (C.statPoints || 0) + (C.level >= 60 ? paraFree() : 0)); pts('u', sk);
}
function moveInput() {
  const k = G.keys;
  let sx = 0, sy = 0;
  if (touch.move[0] || touch.move[1]) { sx = touch.move[0]; sy = touch.move[1]; const wx = sx + sy, wy = sy - sx, l = Math.hypot(wx, wy); return [wx / l, wy / l]; }
  if (pad.on && (pad.move[0] || pad.move[1])) { sx = pad.move[0]; sy = pad.move[1]; const wx = sx + sy, wy = sy - sx, l = Math.hypot(wx, wy); return [wx / l, wy / l]; }
  if (k.has('w') || k.has('arrowup')) sy -= 1;
  if (k.has('s') || k.has('arrowdown')) sy += 1;
  if (k.has('a') || k.has('arrowleft')) sx -= 1;
  if (k.has('d') || k.has('arrowright')) sx += 1;
  // screen directions to world: screen right = (+x, -y), screen down = (+x, +y)
  let wx = sx + sy, wy = sy - sx;
  const len = Math.hypot(wx, wy);
  return len ? [wx / len, wy / len] : [0, 0];
}
function aimYaw() {
  const p = G.player;
  if (stickAim() != null) return stickAim();
  if (!G.mouse) return p.yaw;
  const g = unproject(G.mouse.x + viewX, G.mouse.y + viewY + 1.2 * COS * S); // aim at chest height
  return Math.atan2(g.y - p.y, g.x - p.x);
}
function addFloater(x, y, z, value, color, crit) { const a = Math.random() * 6.283; G.floaters.push({ x, y, z, value, color, t: 0, crit: !!crit, vx: Math.cos(a) * .6, vy: Math.sin(a) * .6, vz: crit ? 3.2 : 2.2, life: crit ? 1.1 : .8 }); }
function burst(x, y, z, n, color) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, s = 2 + Math.random() * 4;
    G.sparks.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * 4, t: 0, life: .35 + Math.random() * .3, color });
  }
}
/* ---------- pixelfx kit for skills: shockwaves, grit, dust, cracks, auras, glints ----------
   After pixelfx's rules: a 1~2 frame white hero frame, fast in and slow out, hard ramp steps (no smooth gradients),
   light from the top left, secondary motion (grit that bounces, dust that hangs), and nothing pops off: it all
   dissolves through the 4x4 Bayer dither before it ends. The old shapes (rings, smears, sparks) stay; this dresses them. */
const hexRGB = h => typeof h === 'string' ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : h;
const FXR_CACHE = new Map();
// seven hard steps, dark base to white core: [0] shadow … [3] the colour … [6] white
function fxRamp(col) {
  col = hexRGB(col || [236, 220, 180]);
  const key = col.join(); if (FXR_CACHE.has(key)) return FXR_CACHE.get(key);
  const mix = (a, b, k) => rgb(Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k)));
  const dark = [28, 24, 30], R = [mix(dark, col, .38), mix(dark, col, .62), mix(dark, col, .82), mix(col, col, 0), mix(col, [255, 255, 255], .35), mix(col, [255, 252, 236], .68), rgb(255, 255, 255)];
  FXR_CACHE.set(key, R); return R;
}
const fxLists = () => { G.bits = G.bits || []; G.dusts = G.dusts || []; G.cracks = G.cracks || []; };
// a ground blow: the ring, plus grit, dust and cracks when it is heavy
function shock(x, y, o = {}) {
  if (G.curSk) { o = { ...o, r: (o.r || 2.4) * skAoe() }; skFx('area', x, y, 0, { r: o.r }); }
  fxLists();
  G.fx.push({ type: 'ring', x, y, t0: G.time, r: o.r || 2.4, col: o.col, slam: !!o.slam, T: o.slam ? .42 : .32 });
  if (o.slam) { grit(x, y, o.n || 12, o.dirt || DIRT, o.r || 2.4); dustRing(x, y, o.dust || 7, (o.r || 2.4) * .55, o.dustC); cracks(x, y, o.r || 2.4, o.crack || 6); }
  else if (o.dust) dustRing(x, y, o.dust, (o.r || 2.4) * .45, o.dustC);
}
function grit(x, y, n, col, r = 2) {
  fxLists();
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, v = (1.5 + Math.random() * 3.5) * Math.min(1.4, r / 2.2);
    G.bits.push({ x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 5, t: 0, life: .7 + Math.random() * .5,
      big: Math.random() < .35, c: k % 4 === 0 ? [120, 116, 110] : col });
  }
}
function dustRing(x, y, n, r, col) {
  fxLists();
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283 + Math.random() * .5, v = .8 + Math.random() * 1.4;
    G.dusts.push({ x: x + Math.cos(a) * r * .6, y: y + Math.sin(a) * r * .6, z: .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -k * .012, life: .38 + Math.random() * .22, r0: .1, r1: .2 + Math.random() * .1, c: col || [150, 128, 100] });
  }
}
function cracks(x, y, r, n) {
  fxLists();
  const lines = [];
  for (let k = 0; k < n; k++) {
    let a = k / n * 6.283 + Math.random() * .6, d = .25, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    const L = [[px, py]], len = r * (.45 + Math.random() * .4);
    while (d < len) { a += (Math.random() - .5) * .9; const s = .14 + Math.random() * .14; px += Math.cos(a) * s; py += Math.sin(a) * s; d += s; L.push([px, py]); }
    lines.push(L);
  }
  G.cracks.push({ lines, t: 0, life: .9 });
}
// a buff: motes spiral up out of the feet in the skill's colour, around a tinted ring
function aura(col, o = {}) {
  const p = G.player;
  G.fx.push({ type: 'aura', x: p.x, y: p.y, t0: G.time, col, n: o.n || 26, follow: o.follow !== false });
  G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: .8, col, T: .3 });
}
// the anticipation: a four-point glint in the skill's colour, on the hand, the frame the skill fires
function glint(x, y, z, col, big) { G.fx.push({ type: 'glint', x, y, z, t0: G.time, col, big: !!big }); }


// element on a hit, after pixelfx's fire / ice / lightning sets: embers that climb, ice shards that fall and ring, a crackle
const ELEM_C = { fire: [255, 140, 50], cold: [150, 210, 255], light: [255, 230, 110] };
function elemHitFx(e, fire, cold, light) {
  if (!(fire > 0 || cold > 0 || light > 0)) return;
  fxLists();
  const z = 1 + (e.r || .5) * .4, R = (e.r || .5);
  if (fire > 0) {   // a fire flare: a hot puff of orange ring, embers thrown high, ash dust
    for (let k = 0; k < 16; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2.4; G.sparks.push({ x: e.x, y: e.y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 4, t: 0, life: .45 + Math.random() * .35, color: k % 3 === 0 ? [255, 236, 150] : k % 2 ? [255, 190, 80] : ELEM_C.fire, small: k > 9 }); }
    G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time + .06, r: R + 1.4, col: ELEM_C.fire, T: .32, fire: true });
    glint(e.x, e.y, z + .2, '#ffb050', true);
    dustRing(e.x, e.y, 5, .3, [90, 80, 78]);
  }
  if (cold > 0) {   // ice: a frost ring that bursts out late (after the white flash), big shards that fall and bounce
    for (let k = 0; k < 11; k++) { const a = Math.random() * 6.283, v = 1.6 + Math.random() * 2.4; G.bits.push({ x: e.x, y: e.y, z: z + .2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2.5 + Math.random() * 3.5, t: 0, life: .7 + Math.random() * .4, big: k < 6, c: k % 2 ? [220, 240, 255] : ELEM_C.cold }); }
    G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time + .06, r: R + 1.6, col: ELEM_C.cold, T: .4 });
    glint(e.x, e.y, z + .4, '#cfeaff', true);
  }
  if (light > 0) {   // lightning: a branching bolt from above and a big star
    glint(e.x, e.y, z + .5, '#ffe66e', true);
    G.zaps.push({ a: [e.x - .2, e.y - 1.6], b: [e.x, e.y], t: .14, col: [255, 250, 200] });
    for (let k = 0; k < 3; k++) { const a = Math.random() * 6.283; G.zaps.push({ a: [e.x, e.y], b: [e.x + Math.cos(a) * 1.1, e.y + Math.sin(a) * 1.1], t: .1, col: [255, 230, 110] }); }
    for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, v = 3 + Math.random() * 2; G.sparks.push({ x: e.x, y: e.y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 2, t: 0, life: .22, color: [255, 245, 170], small: true }); }
  }
}
// burning and chilled foes keep showing it: embers climb off a burning one, frost motes sift off a slowed one
function statusFx(e, dt) {
  if (!alive(e)) return;
  fxLists();
  const z = .4 + (e.r || .5) * 1.2;
  if (e.burn > 0 && Math.random() < dt * 22) { const a = Math.random() * 6.283, r = (e.r || .5) * .7; G.sparks.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, z: z * Math.random(), vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, vz: 2 + Math.random() * 2, t: 0, life: .35 + Math.random() * .3, color: Math.random() < .5 ? [255, 200, 80] : ELEM_C.fire, small: Math.random() < .6 }); }
  if ((e.slow > 0 || e.slowT > 0) && Math.random() < dt * 14) { const a = Math.random() * 6.283, r = (e.r || .5) * .8; G.bits.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, z: z + .3, vx: 0, vy: 0, vz: -.5, t: 0, life: .6, big: false, c: Math.random() < .5 ? [220, 240, 255] : ELEM_C.cold }); }
}
// a projectile lands: a small hot star, splinters, a puff where it hit the ground or the wall
function arrowHitFx(x, y, z, yaw, solid) {
  fxLists();
  glint(x, y, z, '#fff0c8', false);
  for (let k = 0; k < 3; k++) { const a = yaw + Math.PI + (Math.random() - .5) * 1.6, v = 1.5 + Math.random() * 2; G.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.5 + Math.random() * 2, t: 0, life: .4, big: false, c: [200, 170, 120] }); }
  if (solid) dustRing(x, y, 3, .15);
}

// 기 모으기 (pixelfx charge-up): motes are pulled in from a ring toward the hand, faster as they near it (ease-in),
// a ring closes in on each beat, and at full charge a white flash and a held pulsing star
function gatherTick(dt, k, col, hand) {
  const p = G.player; G.gather = G.gather || [];
  const rate = 70 + k * 90;
  if (Math.random() < dt * rate) {
    const a = Math.random() * 6.283, r = 1.3 + Math.random() * .6;
    G.gather.push({ x0: p.x + Math.cos(a) * r, y0: p.y + Math.sin(a) * r, z0: .2 + Math.random() * 1.8, t: 0, life: .28 + Math.random() * .14, col, big: Math.random() < .3 });
  }
  const beat = Math.floor((G.cht || 0) / .32), nb = Math.floor(((G.cht || 0) + dt) / .32); G.cht = (G.cht || 0) + dt;
  if (nb !== beat && k < 1) G.fx.push({ type: 'gring', t0: G.time, col, k });
  if (k >= 1 && !G.chFull) { G.chFull = true; glint(hand[0], hand[1], hand[2], col, true); G.flash = Math.max(G.flash || 0, .06); sound('hum'); }
  G.chHand = hand; G.chCol = col; G.chK = k;
}
function gatherEnd() { G.cht = 0; G.chFull = false; G.chK = 0; }
function updateGather(dt) { G.gather = (G.gather || []).filter(m => (m.t += dt) < m.life); }
function drawGather() {
  const h = G.chHand; if (!h || !G.gather) return;
  for (const m of G.gather) {
    const u = EASE.inQuad(m.t / m.life), R = fxRamp(m.col);
    const x = lerp(m.x0, h[0], u), y = lerp(m.y0, h[1], u), z = lerp(m.z0, h[2], u), q = project(x, y, z);
    const u2 = EASE.inQuad(Math.max(0, m.t - .03) / m.life), q2 = project(lerp(m.x0, h[0], u2), lerp(m.y0, h[1], u2), lerp(m.z0, h[2], u2));
    drawDots([[q2.sx, q2.sy]], R[3]); drawDots([[q.sx, q.sy]], u > .6 ? R[6] : R[5]);
    drawDots([[q.sx + 1, q.sy], [q.sx, q.sy + 1]], R[4]); if (m.big) drawDots([[q.sx + 1, q.sy + 1], [q.sx - 1, q.sy]], R[5]);
  }
  if (G.chK > 0 && G.player) {   // a small hot core at the hand that grows with the charge, pulsing when full
    const q = project(h[0], h[1], h[2]), R = fxRamp(G.chCol), r = G.chK >= 1 ? 3 + (Math.sin(G.time * 30) > 0 ? 1 : 0) : 1 + Math.round(G.chK * 2), pts = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r) pts.push([q.sx + dx, q.sy + dy]);
    drawDots(pts, R[5]); drawDots([[q.sx, q.sy]], R[6]);
  }
}
function drawGRing(f) {
  const u = G.time - f.t0, T = .3; if (u > T || !G.player) return;
  const p = G.player, k = EASE.inQuad(u / T), r = 1.6 * (1 - k) + .3, R = fxRamp(f.col), pts = [];
  for (let n = 0; n < 32; n++) { const a = n / 32 * 6.283, q = project(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, .05); if ((n + Math.round(u * 60)) % 3) pts.push([q.sx, q.sy], [q.sx + 1, q.sy]); }
  drawDots(pts, u > T * .7 ? R[6] : R[4]);
}
function updateFxKit(dt) {
  fxLists(); updateGather(dt);
  { const p = G.player; if (p && !p.charge && !p.chan && !(p.aimT > 0) && G.cht) gatherEnd(); }
  for (const b of G.bits) {
    b.t += dt; if (b.rest) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 24 * dt;
    if (b.z <= .02) { b.z = .02; if (Math.abs(b.vz) < 2.2) { b.rest = true; b.vz = 0; } else { b.vz = -b.vz * .32; b.vx *= .5; b.vy *= .5; } }
  }
  G.bits = G.bits.filter(b => b.t < b.life);
  for (const d of G.dusts) {
    d.t += dt; if (d.t < 0) continue;
    const drag = Math.pow(.02, dt); d.vx *= drag; d.vy *= drag;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += .35 * dt;
  }
  G.dusts = G.dusts.filter(d => d.t < d.life);
  for (const c of G.cracks) c.t += dt;
  G.cracks = G.cracks.filter(c => c.t < c.life);
}
// a translucent ball: only the pixels the dither lets through, lit from the top left in two hard steps
function puff(x, y, z, r, col, dens) {
  const p = project(x, y, z), rp = Math.max(r * S, .75), R = fxRamp(col);
  const y0 = Math.max(clipY0, Math.floor(p.sy - rp)), y1 = Math.min(clipY1, Math.ceil(p.sy + rp));
  const x0 = Math.max(clipX0, Math.floor(p.sx - rp)), x1 = Math.min(clipX1, Math.ceil(p.sx + rp));
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - p.sx) / rp, dy = (iy + .5 - p.sy) / rp, nn = dx * dx + dy * dy;
    if (nn > 1) continue;
    const i = iy * W + ix;
    if (p.d + r * .5 < zb[i]) continue;                         // behind something solid
    // a solid lit body that shrinks as it thins; only the rim and the last of it go through the dither (no checkerboard)
    const core = dens * dens;
    if (nn > core && bayerAt(ix, iy) > dens * (1 - nn) * 1.6) continue;
    const l = -.62 * dx - .72 * dy + (1 - nn) * .25;
    pix[i] = l > .45 ? R[5] : l > .05 ? R[4] : l > -.4 ? R[3] : R[2];
  }
}
function drawFxKit() {
  fxLists();
  // cracks first: they are on the floor
  for (const c of G.cracks) {
    const k = c.t / c.life, grow = EASE.outExpo(clamp(c.t / .12, 0, 1)), dens = k < .4 ? 1 : 1 - (k - .4) / .6;
    for (const L of c.lines) {
      const m = Math.max(1, Math.round((L.length - 1) * grow));
      for (let s = 0; s < m; s++) {
        const a = project(L[s][0], L[s][1], .01), b = project(L[s + 1][0], L[s + 1][1], .01), n = Math.max(1, Math.round(Math.hypot(b.sx - a.sx, b.sy - a.sy)));
        for (let j = 0; j <= n; j++) {
          const ix = Math.round(lerp(a.sx, b.sx, j / n)), iy = Math.round(lerp(a.sy, b.sy, j / n));
          if (bayerAt(ix, iy) > dens) continue;
          drawDots([[ix, iy]], c.t < .05 ? rgb(255, 236, 190) : rgb(40, 32, 28));
          if (s < 2 && c.t < .25) drawDots([[ix, iy - 1]], rgb(255, 220, 150));   // hot near the centre for a moment
        }
      }
    }
  }
  for (const d of G.dusts) {
    if (d.t < 0) continue;
    const k = d.t / d.life;
    puff(d.x, d.y, d.z, lerp(d.r0, d.r1, EASE.outQuad(Math.min(1, k * 2))) * (1 - k * .5), d.c, .8 * (1 - k));
  }
  for (const b of G.bits) {
    const k = b.t / b.life, q = project(b.x, b.y, b.z), ix = Math.round(q.sx), iy = Math.round(q.sy);
    if (k > .7 && bayerAt(ix, iy) > (1 - k) / .3) continue;
    const R = fxRamp(b.c);
    if (b.big) { drawDots([[ix, iy], [ix + 1, iy + 1]], R[2]); drawDots([[ix + 1, iy]], R[3]); drawDots([[ix, iy - 1]], R[5]); }
    else drawDots([[ix, iy]], b.t < .06 ? R[6] : R[4]);
  }
}
// burst sparks get a short hot streak behind them: white head while fresh, cooling to the colour, dissolving at the end
function drawSparks() {
  for (const s of G.sparks) {
    sphere(s.x, s.y, s.z + .05, s.small ? .045 : .07, s.color, 'solid');
    if (s.small) continue;
    const k = s.t / s.life, R = fxRamp(s.color), q = project(s.x, s.y, s.z + .05), q2 = project(s.x - s.vx * .035, s.y - s.vy * .035, s.z + .05 - s.vz * .035);
    const n = Math.min(6, Math.round(Math.hypot(q2.sx - q.sx, q2.sy - q.sy)));
    for (let j = 1; j <= n; j++) {
      const ix = Math.round(lerp(q.sx, q2.sx, j / n)), iy = Math.round(lerp(q.sy, q2.sy, j / n));
      if (k > .6 && bayerAt(ix, iy) > (1 - k) / .4) continue;
      drawDots([[ix, iy]], k < .25 && j === 1 ? R[6] : j < n / 2 ? R[4] : R[2]);
    }
  }
}
function drawAura(f) {
  const u = G.time - f.t0, p = G.player; if (u > .8 || !p) return;
  const R = fxRamp(f.col), cx = f.follow ? p.x : f.x, cy = f.follow ? p.y : f.y, rise = EASE.outQuart(clamp(u / .8, 0, 1));
  for (let k = 0; k < f.n; k++) {
    const life = .45 + (k % 5) * .07, t0 = (k % 7) * .035, a = k * 2.399 + u * 4, uu = (u - t0) / life;
    if (uu < 0 || uu > 1) continue;
    const r = .7 - uu * .35 + Math.sin(k) * .1, z = .1 + EASE.outQuad(uu) * (1.6 + (k % 3) * .5);
    const q = project(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z), ix = Math.round(q.sx), iy = Math.round(q.sy);
    if (uu > .65 && bayerAt(ix, iy) > (1 - uu) / .35) continue;
    if (k % 4 === 0) { drawDots([[ix, iy - 1], [ix, iy + 1], [ix - 1, iy], [ix + 1, iy]], R[4]); drawDots([[ix, iy]], R[6]); }
    else drawDots([[ix, iy], [ix, iy + 1]], uu < .3 ? R[6] : uu < .6 ? R[5] : R[3]);
  }
  void rise;
}
function drawGlint(f) {
  const u = G.time - f.t0, T = f.big ? .2 : .14; if (u > T) return;
  const q = project(f.x, f.y, f.z), R = fxRamp(f.col), k = u / T, L = Math.round((f.big ? 9 : 6) * (k < .3 ? k / .3 : 1 - (k - .3) / .7 * .8));
  const cx = Math.round(q.sx), cy = Math.round(q.sy), pts = [], mid = [];
  for (let d = 1; d <= L; d++) { const c = d < L * .45 ? pts : mid; c.push([cx + d, cy], [cx - d, cy], [cx, cy + Math.round(d * .7)], [cx, cy - Math.round(d * .7)]); }
  drawDots(mid, R[4]); drawDots(pts, R[6]);
  drawDots([[cx, cy]], rgb(255, 255, 255));
  if (u < .05) drawDots([[cx + 1, cy + 1], [cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1]], R[5]);
}
const alive = e => e.state !== 'spawn' && e.state !== 'dead' && e.state !== 'under';   // 'under': the queen below the water

/* ---------- the attack act (timing after pixelfx's acts: wind-up the other way, a snap, a freeze, follow-through) ---------- */
const EASE = {
  outQuad: t => 1 - (1 - t) * (1 - t), outQuart: t => 1 - Math.pow(1 - t, 4), inOutQuad: t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)), inQuad: t => t * t,
};
const STEP = 1 / 24;   // wind-up and recovery poses move in hand-animated steps; the cut itself is smooth and fast
function swingPhase(p) {
  const A = p.act, t = p.at;
  if (t < A.wind) return { phase: 'wind', w: clamp(Math.floor(t / STEP) * STEP / Math.max(A.wind, .001) + STEP / A.wind, 0, 1) };
  if (t < A.wind + A.dur) return { phase: 'cut', k: clamp((t - A.wind) / A.dur, 0, 1) };
  return { phase: 'rec', r: clamp(Math.ceil((t - A.wind - A.dur) / STEP) * STEP / Math.max(A.rec, .001), 0, 1) };
}
const BACK = -.22, OVER = 1.1;   // how far the blade cocks back before the cut, and how far it overshoots
// where along the swing the blade is drawn (0 start of the cut, 1 end), and how much of the rest pose is mixed in
function bladeK(ph) {
  if (ph.phase === 'wind') return { k: BACK * EASE.outQuad(ph.w), rest: 1 - EASE.outQuad(ph.w) };
  if (ph.phase === 'cut') return { k: lerp(BACK, OVER, EASE.outQuart(ph.k)), rest: 0 };
  return { k: lerp(OVER, 1, ph.r), rest: EASE.inOutQuad(ph.r) };
}
const SMEAR_RAMPS = {
  // dark to white; the steel ramp follows pixelfx's sword slash palette
  steel: ['#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#b8c9e8', '#e8f1ff', '#ffffff'],
  shadow: ['#120e1c', '#2a2240', '#3e3460', '#5a4c84', '#7a6aa8', '#a094c8', '#c8c0e0'],
  fire: ['#4a1712', '#c9281f', '#f2561d', '#ff8a2a', '#ffe26b', '#fff3a6', '#ffffff'],
  cold: ['#1b2b55', '#2a5c9a', '#4aa3d8', '#8fd8f0', '#c8f0ff', '#eefcff', '#ffffff'],
  light: ['#3a2a10', '#8a6a10', '#d8b020', '#f4e04a', '#fff38a', '#fffbd0', '#ffffff'],
};
for (const k in SMEAR_RAMPS) SMEAR_RAMPS[k] = SMEAR_RAMPS[k].map(h => rgb(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)));
function smearRamp() {
  if (G.curSk && SKILLS[G.curSk]) return skillRamp(G.curSk);   // 스킬이 그린 칼자국은 스킬 색
  const m = Math.max(ST.fire, ST.cold, ST.light);
  if (m <= 0) return SMEAR_RAMPS.steel;
  return m === ST.fire ? SMEAR_RAMPS.fire : m === ST.cold ? SMEAR_RAMPS.cold : SMEAR_RAMPS.light;
}
// the moment the cut starts: a smear follows the blade, dust kicks up behind the front foot
const SWING_FX = { stab: 'claw-swipe', slash: 'sword-slash', cleave: 'heavy-cleave', smash: 'hammer-smash', thrust: 'thrust' };
const ELEM_PAL = { fire: ['#4a1712', '#c9281f', '#f2561d', '#ff8a2a', '#ffe26b', '#fff3a6', '#ffffff'], cold: ['#1b2b55', '#2a5c9a', '#4aa3d8', '#8fd8f0', '#c8f0ff', '#eefcff', '#ffffff'], light: ['#3a2a10', '#8a6a10', '#d8b020', '#f4e04a', '#fff38a', '#fffbd0', '#ffffff'] };
// a direction on the ground as an angle on screen, and the flip that keeps right-facing effects upright
function screenDir(x, y, yaw) { const a = project(x, y, 0), b = project(x + Math.cos(yaw), y + Math.sin(yaw), 0), ang = Math.atan2(b.sy - a.sy, b.sx - a.sx); return Math.cos(ang) < 0 ? { angle: ang - Math.PI, flip: true } : { angle: ang, flip: false }; }
// 평타 효과: the swing itself in the weapon's look (tinted by the gear's element), and a hit spark on whatever it meets
function swingPfx(p, kind) {
  const name = SWING_FX[kind]; if (!name) return;
  const el = gearElem(), d = screenDir(p.x, p.y, p.yaw);
  pfx(name, p.x, p.y, { z: .2, ...d, light: .7, ...(el ? { palette: ELEM_PAL[el] } : {}) });
}
let hitPfxT = -9;
function hitPfx(e, crit, el) {
  if (G.time - hitPfxT < .07 && !crit) return; hitPfxT = G.time;
  const p = G.player, d = screenDir(e.x, e.y, Math.atan2(e.y - p.y, e.x - p.x));
  pfx(crit ? 'crit-hit' : ST.mainBase.kind === 'smash' ? 'blunt-hit' : 'hit-spark', e.x, e.y, { z: .9, ...d, light: .8, k: crit ? 1.15 : 1, ...(el ? { palette: ELEM_PAL[el] } : {}) });
}
// 스킬 칼자국 색: 스킬의 원소(있으면), 없으면 역할 색(딜 주황 · 탱 파랑 · 디버프 보라 · 그로기 노랑)
const SK_RAMP = {};
function skillRamp(id) {
  const rp = runePal(id), key = id + (rp || '');
  if (SK_RAMP[key]) return SK_RAMP[key];
  const f = SKILL_FX[id] || {}, pal = palOf(rp || f.pal);
  if (pal) return SK_RAMP[key] = pal.map(h => rgb(...hexRGB(h)));
  const c = hexRGB(ROLE_C[(SKILLS[id] || {}).role] || '#ffffff');
  return SK_RAMP[key] = [...[.18, .38, .62, .85, 1].map(m => c.map(v => v * m)), c.map(v => v + (255 - v) * .55), [255, 255, 255]].map(v => rgb(...v));
}
// 스킬 안에서 휘두르는 소리: 평타의 swish/heavy 대신 (스킬 목록 안에서만 씀)
function skSwing(h) { if (G.skHush) return; const n = h ? 'sk_swing_h' : 'sk_swing'; sound(n, sndGain(n, -28)); }   // 시전 소리가 나는 순간에는 조용히 (skHush)
function releaseSwing(p) {
  const isSk = !!(p.onRelease || p.swingSk);
  if (p.onRelease) { const f = p.onRelease, was = G.curSk; p.onRelease = null; G.curSk = p.swingSk || null; try { f(); } finally { G.curSk = was; } }
  if (isSk && p.act && p.act.kind !== 'shoot' && p.act.kind !== 'staff') swingPfx(p, p.act.kind);   // 평타는 칼자국 하나만, 스킬일 때만 추가 이펙트
  const kind = p.act.kind, hand = p.offTurn ? C.equip.off : C.equip.main;
  const reach = .6 + (hand ? BASES[hand.base].range : FIST.range);
  if (kind === 'staff') { sound('orb', .8); return; }
  if (ST.mainBase.kind === 'shoot') {
    sound('bow');
    G.fx.push({ type: 'twang', x: p.x + Math.cos(p.yaw) * .4, y: p.y + Math.sin(p.yaw) * .4, yaw: p.yaw, t0: G.time });
    return;
  }
  if (ST.fx.clone) spawnClone(p);
  if (kind === 'thrust' && !p.offTurn && ST.fx.dash) {   // 이끼여왕의 뿔: the thrust carries you along the line
    const len = 3.6 * ST.fx.dash;
    p.dash = { t: .2, T: .2, vx: Math.cos(p.yaw) * len / .2, vy: Math.sin(p.yaw) * len / .2 };
    p.iframe = Math.max(p.iframe, .25); G.shake = Math.max(G.shake, .12);
  }
  const hvy = kind === 'smash' || kind === 'cleave';
  if (isSk) { const sn = hvy ? 'sk_swing_h' : 'sk_swing'; sound(sn, sndGain(sn, -27)); } else sound(hvy ? 'heavy' : 'swish');
  G.fx.push({ type: kind === 'thrust' ? 'streak' : 'smear', kind, x: p.x, y: p.y, yaw: p.yaw, dir: p.atkDir, reach: reach * (isSk ? 1.1 : 1), t0: G.time, sweep: p.act.dur,
    W: ({ stab: .42, slash: .5, cleave: .55, smash: .5 }[kind] || .6) * (isSk ? 1.2 : 1), ramp: isSk && p.swingSk ? skillRamp(p.swingSk) : smearRamp() });
  const fx = Math.cos(p.yaw), fy = Math.sin(p.yaw);
  for (let k = 0; k < 4; k++) G.sparks.push({ x: p.x - fx * .3, y: p.y - fy * .3, z: .05, vx: -fx * (1 + Math.random() * 2) + (Math.random() - .5) * 2, vy: -fy * (1 + Math.random() * 2) + (Math.random() - .5) * 2, vz: 1 + Math.random() * 1.5, t: 0, life: .3 + Math.random() * .15, color: DIRT, small: true });
}
// a heavy head meets the floor: a ring of force, flying grit, a hard shake
function slamGround(p) {
  const k = { k: OVER, rest: 0 }, hand = p.offTurn ? C.equip.off : C.equip.main;
  const reach = .6 + (hand ? BASES[hand.base].range : FIST.range);
  const at = weaponTip(p, 'smash', [p.x, p.y, 1], reach, 1, 0, 0);
  shock(at[0], at[1], { slam: true, r: 2, n: 6, dust: 4, crack: 4 });
  if (ST.fx.ash && !p.offTurn) ashPatch(at[0], at[1], ST.fx.ash);
  G.shake = Math.max(G.shake, .2); G.hitstop = Math.max(G.hitstop, .05);
  for (let n = 0; n < 10; n++) {
    const a = Math.random() * 6.283, v = 2 + Math.random() * 3;
    G.sparks.push({ x: at[0], y: at[1], z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 4, t: 0, life: .4 + Math.random() * .3, color: n % 3 ? DIRT : [120, 116, 110], small: n % 2 === 0 });
  }
  sound('thud');
}
// the hit itself: a white cross flare with one long ray along the blow, and a spray of hot pixel sparks
function hitFlare(e, crit, ramp) {
  const p = G.player, a = project(e.x, e.y, .7), b = project(p.x, p.y, .7);
  const ang = Math.atan2(a.sy - b.sy, a.sx - b.sx);
  G.fx.push({ type: 'flare', x: e.x, y: e.y, z: .7 + (e.type === 'elite' ? .4 : 0), ang, crit, ramp: ramp || SMEAR_RAMPS.steel, t0: G.time });
  const wx = Math.cos(Math.atan2(e.y - p.y, e.x - p.x)), wy = Math.sin(Math.atan2(e.y - p.y, e.x - p.x));
  for (let k = 0; k < (crit ? 12 : 7); k++) {
    const sp = 3 + Math.random() * 5, ox = (Math.random() - .5) * 1.4;
    G.pxs.push({ x: e.x, y: e.y, z: .7, vx: (wx + -wy * ox) * sp, vy: (wy + wx * ox) * sp, vz: 1 + Math.random() * 4, t: 0, life: .2 + Math.random() * .25, px: null });
  }
}

// experience sparks: a little puff out of the fallen enemy that then flies into the hero
function xpMotes(x, y, n) {
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, s = 1.5 + Math.random() * 2.5; (G.motes = G.motes || []).push({ x, y, z: .6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * 2, t: 0, d: .25 + Math.random() * .2 }); }
}
function updateMotes(dt) {
  const p = G.player; if (!G.motes) return;
  for (const m of G.motes) {
    m.t += dt;
    if (m.t < m.d) { m.x += m.vx * dt; m.y += m.vy * dt; m.z = Math.max(.2, m.z + m.vz * dt); m.vz -= 9 * dt; continue; }
    const dx = p.x - m.x, dy = p.y - m.y, dz = 1 - m.z, d = Math.hypot(dx, dy, dz), v = Math.min(d, (6 + (m.t - m.d) * 30) * dt);
    if (d < .25) { m.done = true; continue; }
    m.x += dx / d * v; m.y += dy / d * v; m.z += dz / d * v;
  }
  G.motes = G.motes.filter(m => !m.done && m.t < 3);
}
// 지역 날씨: world-anchored ambient particles around the hero, one kind per region (dithered pixels, no alpha)
// 피뢰침 번개: now and then lightning comes down onto a rod near you — a jagged white-blue line from the sky, a flash on the tip, sparks
// 용암 분출: in the volcano, a seam near you sometimes coughs up a fountain of lava drops
function lavaSpurts() {
  const p = G.player; if (!p || MAP.region !== 5 || G.time < (G.lavaNext || 0)) return;
  G.lavaNext = G.time + 1.8 + Math.random() * 3;
  const H = (MAP.hazards || []).filter(h => Math.hypot(h.x - p.x, h.y - p.y) < 14);
  let x, y; if (H.length) { const h = H[Math.random() * H.length | 0], a = Math.random() * 6.283, d = Math.random() * h.r * .5; x = h.x + Math.cos(a) * d; y = h.y + Math.sin(a) * d; }
  else { const a = Math.random() * 6.283, d = 5 + Math.random() * 7; x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; }
  for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, s = Math.random() * 1.4; G.sparks.push({ x, y, z: .05, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 4 + Math.random() * 4, t: 0, life: .7 + Math.random() * .5, color: i % 3 ? [255, 120 + Math.random() * 80 | 0, 40] : [255, 230, 140], small: i % 2 === 0 }); }
  pfx('small-explosion', x, y, { z: .1, r: .4, life: .5 });
  if (Math.hypot(x - p.x, y - p.y) < 8) sound('lava_hiss', .4);
}
function drawRodBolts() {
  lavaSpurts();
  const p = G.player; if (!p || MAP.region !== 6 || !window.ROD_TIPS || !ROD_TIPS.length) return;
  if (!G.rodBolt || G.time - G.rodBolt.t0 > .5) {
    if (G.time > (G.rodNext || 0)) {
      G.rodNext = G.time + 2.5 + Math.random() * 4;
      const near = ROD_TIPS.filter(r => Math.hypot(r.x - p.x, r.y - p.y) < 16);
      if (near.length) { const r = near[Math.random() * near.length | 0]; G.rodBolt = { ...r, t0: G.time, sd: Math.random() * 1e3 };
        sound('sk_thunder', .25 + Math.max(0, .35 - Math.hypot(r.x - p.x, r.y - p.y) * .02)); G.shake = Math.max(G.shake || 0, .05);
        for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283; G.sparks.push({ x: r.x, y: r.y, z: r.z, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, vz: 1 + Math.random() * 2, t: 0, life: .35, color: [200, 230, 255], small: true }); } }
    }
    if (!G.rodBolt || G.time - G.rodBolt.t0 > .5) return;
  }
  const b = G.rodBolt, u = G.time - b.t0; if (Math.floor(u * 20) % 3 === 2 && u > .15) return;   // it flickers
  const core = [], glow = [], top = project(b.x - 1.5, b.y - 1, 16), tip = project(b.x, b.y, b.z);
  let x = top.sx, y = top.sy; const steps = 14;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps, nx = lerp(top.sx, tip.sx, t) + (k < steps ? (Math.sin(b.sd + k * 3.7) * 7) : 0), ny = lerp(top.sy, tip.sy, t);
    const n = Math.max(Math.abs(nx - x), Math.abs(ny - y)) | 0;
    for (let s = 0; s <= n; s++) { const px = Math.round(lerp(x, nx, s / (n || 1))), py = Math.round(lerp(y, ny, s / (n || 1))); core.push([px, py]); glow.push([px - 1, py], [px + 1, py]); }
    x = nx; y = ny;
  }
  const fl = []; for (let a = 0; a < 6.283; a += .4) for (const r of [3, 5]) fl.push([Math.round(tip.sx + Math.cos(a) * r), Math.round(tip.sy + Math.sin(a) * r * .6)]);
  drawDots(glow, rgb(110, 160, 255)); drawDots(fl, rgb(170, 210, 255)); drawDots(core, rgb(245, 250, 255));
}
function drawWeather() {
  drawRodBolts();
  const p = G.player; if (!p || window.GALLERY || MAP.cave) return;   // 동굴엔 반딧불 없음
  const reg = MAP.town ? -1 : (ZONES[MAP.zone] ? ZONES[MAP.zone].region || 0 : 0), t = G.time, W = 46;
  const h = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const wrap = (v, c) => c + ((v - c) % W + W * 1.5) % W - W / 2;
  const A = [], B = [], C2 = [];
  const put = (x, y, z, arr, dx = 0, dy = 0) => { const q = project(x, y, z), sx = Math.round(q.sx), sy = Math.round(q.sy); arr.push([sx, sy], [sx + 1, sy], [sx, sy + 1], [sx + 1, sy + 1]); if (dx) arr.push([sx + 2, sy], [sx + 3, sy], [sx - 1, sy + 1]); };
  let n = 0, cA, cB;
  if (reg === -1 || reg === 0) {   // 반딧불: slow wandering lights that blink
    n = reg === -1 ? 60 : 120; cA = rgb(255, 236, 130); cB = rgb(170, 220, 90);
    for (let i = 0; i < n; i++) { const on = Math.sin(t * (1.2 + h(i, 5)) + i * 3) > .2; if (!on) continue;
      const x = wrap(h(i, 1) * W + Math.sin(t * .3 + i) * 1.5, p.x), y = wrap(h(i, 2) * W + Math.cos(t * .25 + i * 2) * 1.5, p.y);
      const fz = .6 + h(i, 3) * 1.6 + Math.sin(t + i) * .2; put(x, y, fz, h(i, 4) < .5 ? A : B); const q = project(x, y, fz), qx = Math.round(q.sx), qy = Math.round(q.sy); C2.push([qx - 1, qy], [qx + 2, qy + 1], [qx, qy - 1], [qx + 1, qy + 2]); }
  } else if (reg === 1) {   // 포자: pale motes drifting up through the fog
    n = 180; cA = rgb(200, 220, 170); cB = rgb(140, 170, 120);
    for (let i = 0; i < n; i++) { const z = (h(i, 3) * 4 + t * .25) % 4; put(wrap(h(i, 1) * W + Math.sin(t * .4 + i) * .6, p.x), wrap(h(i, 2) * W, p.y), z, z < 2 ? A : B); }
  } else if (reg === 2) {   // 모래바람: short dust streaks blown along
    n = 207; cA = rgb(236, 180, 120); cB = rgb(200, 130, 80);
    for (let i = 0; i < n; i++) put(wrap(h(i, 1) * W + t * (3 + h(i, 4) * 3), p.x), wrap(h(i, 2) * W + t * 1.2, p.y), .2 + h(i, 3) * 1.4, h(i, 5) < .5 ? A : B, 2, 0);
  } else if (reg === 3) {   // 눈: flakes falling and swaying
    n = 315; cA = rgb(250, 252, 255); cB = rgb(190, 210, 236);
    for (let i = 0; i < n; i++) { const z = 7 - (h(i, 3) * 7 + t * (1 + h(i, 4) * .8)) % 7; put(wrap(h(i, 1) * W + Math.sin(t * 1.3 + i) * .4 + t * .3, p.x), wrap(h(i, 2) * W, p.y), z, h(i, 5) < .6 ? A : B); }
  } else if (reg === 4) {   // 재: grey ash settling slowly
    n = 180; cA = rgb(170, 166, 160); cB = rgb(110, 106, 104);
    for (let i = 0; i < n; i++) { const z = 6 - (h(i, 3) * 6 + t * .5) % 6; put(wrap(h(i, 1) * W + Math.sin(t * .7 + i) * .8, p.x), wrap(h(i, 2) * W, p.y), z, h(i, 5) < .5 ? A : B); }
  } else if (reg === 5) {   // 불티: embers rising and fading from orange to red
    n = 207; cA = rgb(255, 200, 90); cB = rgb(220, 80, 30);
    for (let i = 0; i < n; i++) { const z = (h(i, 3) * 5 + t * (1 + h(i, 4))) % 5; put(wrap(h(i, 1) * W + Math.sin(t * 2 + i) * .3, p.x), wrap(h(i, 2) * W, p.y), z, z < 2.5 ? A : B); }
  } else if (reg === 6) {   // 비: slanted rain streaks
    n = 315; cA = rgb(170, 200, 240); cB = rgb(120, 150, 200);
    for (let i = 0; i < n; i++) { const z = 8 - (h(i, 3) * 8 + t * 9) % 8; const q = project(wrap(h(i, 1) * W - t * 2, p.x), wrap(h(i, 2) * W, p.y), z), sx = Math.round(q.sx), sy = Math.round(q.sy); for (let k = 0; k < 4; k++) (k < 2 ? A : B).push([sx - k, sy - k * 2]); }
  } else if (reg === 7) {   // 별가루: twinkling motes, white and violet
    n = 180; cA = rgb(255, 255, 255); cB = rgb(190, 150, 255);
    for (let i = 0; i < n; i++) { const tw = Math.sin(t * 3 + i * 1.7); if (tw < -.3) continue; const x = wrap(h(i, 1) * W, p.x), y = wrap(h(i, 2) * W, p.y), z = .5 + h(i, 3) * 3 + Math.sin(t * .5 + i) * .3; put(x, y, z, tw > .8 ? A : B); if (tw > .9) { const q = project(x, y, z); A.push([Math.round(q.sx) + 1, Math.round(q.sy)], [Math.round(q.sx) - 1, Math.round(q.sy)], [Math.round(q.sx), Math.round(q.sy) + 1], [Math.round(q.sx), Math.round(q.sy) - 1]); } }
  }
  if (C2.length) drawDots(C2, rgb(150, 160, 60)); if (A.length) drawDots(A, cA); if (B.length) drawDots(B, cB);
}
function drawMotes() {
  if (!G.motes || !G.motes.length) return;
  const a = [], b = [];
  for (const m of G.motes) { const q = project(m.x, m.y, m.z), x = Math.round(q.sx), y = Math.round(q.sy); a.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); b.push([x - 1, y], [x + 2, y + 1]); }
  drawDots(b, rgb(120, 200, 110)); drawDots(a, rgb(220, 255, 170));
}
// a critical hit: a white star of rays bursts out of the hit point
function drawStar(f) {
  const u = G.time - f.t0; if (u > .16) return true;
  const q = project(f.x, f.y, f.z), k = u / .16, pts = [], core = [];
  for (let r = 0; r < 8; r++) {
    const a = r / 8 * 6.283 + .2, L = (r % 2 ? 5 : 8) * (.4 + k * .8);
    for (let d = 2 + k * 3; d < L; d += 1) pts.push([Math.round(q.sx + Math.cos(a) * d), Math.round(q.sy + Math.sin(a) * d * .8)]);
  }
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (Math.abs(dx) + Math.abs(dy) <= 1 - (k > .5 ? 1 : 0)) core.push([Math.round(q.sx) + dx, Math.round(q.sy) + dy]);
  drawDots(pts, rgb(255, 236, 150)); drawDots(core, rgb(255, 255, 240));
}
// level up: a column of light that rises around the hero for a second
function drawPillar(f) {
  const u = G.time - f.t0, p = G.player; if (u > 1.4 || !p) return true;
  const pts = [], hot = [], fade = u < .8 ? 1 : 1 - (u - .8) / .6;
  { // 빛기둥: a beam of light from the sky onto the hero, wide at first, thinning out
    const b = project(p.x, p.y, 0), t = project(p.x, p.y, 14), hw = Math.round((u < .12 ? u / .12 : 1) * 7 * fade + 1), edge = [], core = [], glow = [];
    for (let y = Math.round(t.sy); y <= Math.round(b.sy); y++) for (let x = -hw - 2; x <= hw + 2; x++) {
      const ax = Math.abs(x), dith = ((x + y) & 1) === 0;
      if (ax <= hw * .35) core.push([Math.round(b.sx) + x, y]); else if (ax <= hw) { if (dith || ax < hw * .7) edge.push([Math.round(b.sx) + x, y]); } else if (dith && (y & 1)) glow.push([Math.round(b.sx) + x, y]);
    }
    drawDots(glow, rgb(255, 200, 110)); drawDots(edge, rgb(255, 226, 150)); drawDots(core, rgb(255, 252, 232));
  }
  for (let k = 0; k < 46 * fade; k++) {
    const a = k * 2.4 + u * 5, r = .55 + Math.sin(k * 1.7) * .12, z = ((k * .173 + u * 1.6) % 1) * 3.2;
    const q = project(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, z);
    (k % 3 ? pts : hot).push([Math.round(q.sx), Math.round(q.sy)]);
  }
  drawDots(pts, rgb(255, 214, 110)); drawDots(hot, rgb(255, 250, 220));
  if (u < .45) ring(p.x, p.y, .4 + u * 3, 30, [255, 226, 138], true);
}

/* ---------- 무기 숙련도와 스킬 (기획 「무기 숙련도와 스킬」) ---------- */
// No classes: the weapon in your hand is your skill set. Using a weapon raises its mastery (1~20, apart from the
// character level); every mastery level adds +1% damage with that weapon and a skill point. At mastery 3, 6, 10, 15
// and 20 you pick one of four roles (딜·탱·디버프·그로기) — this build fills mastery 3 for all six weapons and the shield.
const MASTERY_KINDS = ['stab', 'slash', 'cleave', 'smash', 'thrust', 'shoot', 'staff', 'shield'];
const MASTERY_NAME = { stab: '짧은검', slash: '한손검', cleave: '양손검', smash: '둔기·도끼', thrust: '창', shoot: '활', staff: '지팡이', shield: '방패' };
const SKILL_TIERS = [3, 6, 10, 15, 20], SLOT_OF_TIER = { 3: 'rmb', 6: 'q', 10: 'e', 20: 'r' }, SLOT_KEYS = { rmb: '우클릭', q: 'Q', e: 'E', r: 'R', c: 'C' };
const cumXp = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += xpNeed(l); return s + (L - f) * xpNeed(f); };
const masteryNeed = M => M <= 1 ? 0 : cumXp(1.6 * M);   // 빠른 숙련: 예전 2.25 → 1.6 (필요 경험치 약 1/3)
function masteryOf(kind) { C.mastery = C.mastery || {}; return C.mastery[kind] || (C.mastery[kind] = { xp: 0, lv: 1 }); }
function refreshMastery(kind) { const m = masteryOf(kind); let M = 1; while (M < 20 && m.xp >= masteryNeed(M + 1)) M++; m.lv = M; return M; }
const masteryLv = kind => masteryOf(kind).lv || 1;
const weaponKind = () => (C.equip.main ? BASES[C.equip.main.base].kind : FIST.kind) || 'slash';
const hasShield = () => { const o = C.equip.off; return !!o && BASES[o.base].slot === 'off' && !BASES[o.base].kind; };
function gainMastery(n) {
  const kinds = [weaponKind()];
  if (hasShield()) kinds.push('shield');
  const top = Math.max(...MASTERY_KINDS.map(masteryLv));
  for (const kind of kinds) {
    const m = masteryOf(kind), before = m.lv || 1;
    m.xp += n * (kind === 'shield' ? .5 : 1) * (before <= top - 5 ? 3 : 1);   // 따라잡기: far behind the best one, triple
    const after = refreshMastery(kind);
    if (after > before) {
      const opens = SKILL_TIERS.filter(t => t > before && t <= after);
      toast(`${MASTERY_NAME[kind]} 숙련도 ${after}!<small>${MASTERY_NAME[kind]} 피해 +${after}% · 스킬 포인트 +${after - before}${opens.length ? ` · 숙련도 ${opens.join('·')} 스킬을 고를 수 있어요 (U)` : ''}</small>`, 3);
      sound('level'); G.fx.push({ type: 'pillar', t0: G.time });
    }
  }
}
// skill picks and ranks live on the character: C.skills = { picks: { slash: { 3: 'sl_dash' } }, ranks: { sl_dash: 2 } }
function skillState() { C.skills = C.skills || { picks: {}, ranks: {} }; return C.skills; }
const pickOf = (kind, tier) => ((skillState().picks[kind] || {})[tier]) || null;
const rankOf = id => skillState().ranks[id] || 0;
const pointsLeft = kind => masteryLv(kind) - SKILL_LIST.filter(s => s.w === kind).reduce((a, s) => a + rankOf(s.id), 0);
const potency = id => 1 + .15 * (Math.max(1, rankOf(id)) - 1);   // each rank past the first: +15%
/* 스킬 룬(12/1): 랭크 3이 되면 스킬마다 룬 하나를 끼워 성질을 바꾼다. 스킬마다 고를 수 있는 룬은 세 가지(역할에 맞춘 넷 중 셋).
   원소 룬은 그 스킬의 칼자국·화살·타격 이펙트 색도 바꾼다. 전투가 끝나고 5초 뒤에 바꿀 수 있다 */
const RUNE_RANK = 3;
const RUNES = {
  fire:  { n: '불꽃', c: '#ff8a3a', pal: 'fire', d: '맞은 적이 3초 동안 피해의 45%만큼 더 불타요' },
  frost: { n: '서리', c: '#8fd8f0', pal: 'cold', d: '맞은 적이 2.5초 동안 45% 느려져요' },
  storm: { n: '번개', c: '#f4e04a', pal: 'light', d: '맞힐 때마다 가까운 적 2마리에게 번개가 튀어요 (피해 35%)' },
  reach: { n: '확산', c: '#9be27a', d: '범위 +30% · 화살 스킬은 양옆으로 한 발씩 더 (피해 50%)' },
  swift: { n: '속사', c: '#c8e0ff', d: '재사용 대기 −30% · 마나 −25%' },
  reap:  { n: '처형', c: '#ff5a5a', d: '체력 35% 이하인 적에게 피해 +60% · 처치하면 재사용 대기 1초 감소' },
  leech: { n: '흡혈', c: '#e0507a', d: '스킬 피해의 5%만큼 체력을 회복해요' },
};
const RUNE_POOL = { 딜: ['reap', 'fire', 'reach', 'storm'], 탱: ['leech', 'swift', 'frost', 'reach'], 디버프: ['frost', 'storm', 'reach', 'swift'], 그로기: ['storm', 'swift', 'reap', 'fire'] };
function runeChoices(id) {
  const s = SKILLS[id], pool = (s && RUNE_POOL[s.role]) || ['fire', 'frost', 'reach', 'swift'];
  const h = [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return pool.filter((_, i) => i !== h % pool.length);   // 이웃한 스킬끼리 고를 거리가 조금씩 다르게
}
const runeOf = id => (id && SKILLS[id] && !SKILLS[id].passive && rankOf(id) >= RUNE_RANK && (skillState().runes || {})[id]) || null;
const skAoe = () => AOE * (runeOf(G.curSk) === 'reach' ? 1.3 : 1);
const runePal = id => { const r = RUNES[runeOf(id)]; return r && r.pal ? r.pal : null; };

/* --- helpers the skills share --- */
function foesNear(x, y, r) { if (G.curSk) r *= skAoe(); return G.enemies.filter(e => alive(e) && Math.hypot(e.x - x, e.y - y) < r + e.r); }
function foesCone(r, arc) { const p = G.player; if (p.giantT > 0) r *= 1.5; if (G.curSk) { r *= AOE; arc = Math.min(1.6, arc * 1.2); } return foesNear(p.x, p.y, r).filter(e => Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.yaw)) < arc || Math.hypot(e.x - p.x, e.y - p.y) < e.r + .4); }
function aimFoe(range) {
  const p = G.player; let best = null, bs = 1e9;
  for (const e of G.enemies) {
    if (!alive(e)) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > range + e.r) continue;
    const a = Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.yaw)), s = a * 3 + d * .3;
    if (a < 1.3 && s < bs) { bs = s; best = e; }
  }
  return best;
}
// 보스 템포(12/1): 깨어난 보스는 모든 동작·기술이 20% 빠르다. 체력이 절반 아래로 내려가면 격노해서 35%
const BOSS_TEMPO = 1.2, BOSS_RAGE = 1.35;
function bossTempo(e) {
  if (!e.raged && e.hp < e.maxHp * .5) { e.raged = true; bossRage(e); }
  if (e.raged && Math.random() < .3) G.sparks.push({ x: e.x + (Math.random() - .5) * e.r * 1.4, y: e.y + (Math.random() - .5) * e.r * 1.4, z: .6 + Math.random() * 1.8, vx: 0, vy: 0, vz: 1.6 + Math.random(), t: 0, life: .45 + Math.random() * .3, color: Math.random() < .5 ? [255, 96, 48] : [255, 190, 90], small: true });
  return e.raged ? BOSS_RAGE : BOSS_TEMPO;
}
function bossRage(e) {   // 격노: a roar, three red rings, a hard shake; from here on it is faster and sheds embers
  sound('growl'); sound('kill_big', .5); G.shake = Math.max(G.shake, .35); G.hitstop = Math.max(G.hitstop, .12); e.flash = .2;
  for (let k = 0; k < 3; k++) later(k * .11, () => G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 1.6 + k * 1.3, col: [255, 70, 40], T: .5 }));
  if (!window.GALLERY) setStatus(`${bossOf(e).name} — 격노! 더 빨라져요`, 2.4);
}
function wake(e) { if (!e.awake) { e.awake = true; e.cd = .6 + Math.random(); } }
function skillHit(e, mult, groggy = 0) { if (!alive(e)) return;
  if (weaponKind() === 'staff') {   // 지팡이 패시브
    const amp = pasOn('sf_p_amp'), sip = pasOn('sf_p_siphon'), chill = pasOn('sf_p_chill'), sh = pasOn('sf_p_shock');
    if (amp) mult *= 1 + .15 * amp;
    if (sh) groggy += 4 * sh;
    if (chill) { e.slowT = Math.max(e.slowT || 0, 1.5); e.slowK = Math.max(e.slowK || 0, Math.min(.5, .2 * chill)); }
    if (sip) { const p = G.player; if (G.time - (p.sipT || 0) > .25) { p.sipT = G.time; p.hp = Math.min(ST.maxHp, p.hp + ST.maxHp * .008 * sip); } }
  } wake(e); skFx('hit', e.x, e.y, .8);  dealDamage(e, C.equip.main, mult); if (groggy) addGroggy(e, groggy); crowdHit(e);
  const col = ROLE_C[G.castRole] || '#ffffff'; glint(e.x, e.y, 1 + (e.r || .5) * .6, col, mult >= 2); burst(e.x, e.y, 1, 3, hexRGB(col)); }
function stunFoe(e, t) { if (!alive(e) || e.type === 'boss') return; e.stun = Math.max(e.stun || 0, e.type === 'elite' ? t * .5 : t); }
// 그로기 규칙: elites and bosses fill a gauge; ordinary enemies are stunned for a moment instead
function addGroggy(e, n) {
  if (!alive(e)) return;
  n *= pasGroggy();
  if (e.type === 'elite' || e.type === 'boss') {
    if (e.state === 'groggy' || e.lock > 0) return;
    e.gauge += n;
    if (e.gauge >= 100) { e.gauge = 100; e.state = 'groggy'; e.t = 4; e.vx = e.vy = 0; setStatus('그로기! 4초 동안 받는 피해 +50%'); sound('groggy'); }
  } else stunFoe(e, n >= 30 ? 1.5 : 1);
}
function shove(e, k) { if (!alive(e) || e.type === 'boss') return; const p = G.player, a = Math.atan2(e.y - p.y, e.x - p.x), m = 1.7 * (e.type === 'elite' ? .4 : 1); e.vx += Math.cos(a) * k * m; e.vy += Math.sin(a) * k * m; if (k * m > 9) fling(e); }
// 날려보내기: for a moment it slides far and can't act; slammed into a wall or rock it takes a heavy blow and is stunned
function fling(e) { if (!alive(e) || e.type === 'boss') return; if (!(e.flungT > 0)) sound('fling', .8); e.flungT = .45; e.stun = Math.max(e.stun || 0, .45); }
function flungUpdate(e, dt) {
  if (!(e.flungT > 0)) return false;
  e.flungT -= dt;
  if (Math.random() < .6) G.sparks.push({ x: e.x, y: e.y, z: .05, vx: -e.vx * .1, vy: -e.vy * .1, vz: .6, t: 0, life: .3, color: DIRT, small: true });
  return true;
}
function wallSlam(e) {
  e.flungT = 0; e.vx = e.vy = 0;
  const d = Math.max(1, Math.round(e.maxHp * (e.type === 'elite' ? .06 : .15) + hitDamage(C.level) * 2));
  e.hp -= d; e.flash = .15; addFloater(e.x, e.y, 1.6, d, rgb(255, 220, 140), true);
  stunFoe(e, 1.2); sound('wall_slam'); questEvent('slam', e); G.shake = Math.max(G.shake, .25); G.hitstop = Math.max(G.hitstop, .08);
  shock(e.x, e.y, { r: 1.2, col: [255, 230, 180], slam: true, n: 8 });
  if (!G.slamSaid) { G.slamSaid = true; setStatus('벽꿍! 벽에 부딪힌 적은 큰 피해를 입고 기절해요', 2); }
  if (e.hp <= 0) killEnemy(e);
}
// play the weapon's own swing and run `fn` the moment the cut starts
function startSwing(fn) {
  const p = G.player, kind = KINDS[ST.mainBase.kind] || KINDS.slash;
  const total = kind.wind + kind.dur + kind.rec, fit = Math.min(1, Math.max(ST.interval, .3) * .95 / total);
  p.act = { wind: kind.wind * fit, dur: kind.dur * fit, rec: kind.rec * fit, kind: ST.mainBase.kind };
  p.at = 0; p.atk = 1; p.atkCd = Math.max(p.atkCd || 0, ST.interval); p.atkDir *= -1; p.hitSet = new Set(); p.shot = false; p.released = false; p.slammed = false; p.offTurn = false; p.goto = null;
  p.onRelease = fn; p.swingSk = G.curSk;   // 스킬 휘두르기: the blow lands later, but still as this skill (its hit art, sound, reach)
}
function startDash(len, opts = {}) {
  const p = G.player, a = p.yaw + (opts.back ? Math.PI : 0), T = opts.T || .2;
  p.dash = { t: T, T, vx: Math.cos(a) * len / T, vy: Math.sin(a) * len / T, mult: opts.mult, groggy: opts.groggy, kb: opts.kb, noHit: !!opts.noHit, onEnd: opts.onEnd, sk: G.curSk };
  p.hitSet = new Set(); p.iframe = Math.max(p.iframe, T + .05); G.shake = Math.max(G.shake, .1);
  dustRing(p.x - Math.cos(a) * .3, p.y - Math.sin(a) * .3, 4, .25); grit(p.x, p.y, 4, DIRT, 1.2);
}
/* 화살이 나오는 곳: the bow hand as the hero was last drawn, so the shot leaves the bow at any facing */
function bowOrigin(yaw) {
  const p = G.player, h = G._bowHand, ok = h && Math.hypot(h[0] - p.x, h[1] - p.y) < 1;
  return ok ? [h[0] + Math.cos(yaw) * .15, h[1] + Math.sin(yaw) * .15] : [p.x + Math.cos(yaw) * .5, p.y + Math.sin(yaw) * .5];
}
// 스킬 화살 색 (12/1): 기본 화살과 한눈에 달라 보이게. 쏠 때 활 끝이 그 색으로 번쩍, 날아가며 그 색 빛과 꼬리
const RUNE_TINT = { fire: [255, 140, 60], cold: [150, 220, 255], light: [250, 235, 110] };
const ARROW_TINT = { bw_multi: [225, 235, 255], bw_back: [200, 225, 255], bw_kb: [255, 190, 110], bw_pierce: [150, 235, 255], bw_mark: [200, 130, 255], bw_heavy: [255, 215, 120],
  bw_seek: [150, 255, 170], bw_u_barrage: [255, 140, 60] };
function fireArrow(yaw, o = {}) {
  const p = G.player, [ox, oy] = bowOrigin(yaw), tint = o.tint || (G.curSk && (RUNE_TINT[runePal(G.curSk)] || ARROW_TINT[G.curSk])) || null;
  G.arrows.push({ x: ox, y: oy, dx: Math.cos(yaw), dy: Math.sin(yaw), sx: p.x, sy: p.y, item: C.equip.main, t: 0, sk: G.curSk, tint, ...o });
  if (!o.side && !o.bolt && !o.knife && runeOf(G.curSk) === 'reach') for (const sd of [-1, 1]) fireArrow(yaw + sd * .2, { ...o, side: true, mult: (o.mult || 1) * .5, big: false, ...(o.hit ? { hit: new Set() } : {}) });   // 확산 룬
  if (tint && !o.bolt) {   // 활 끝 섬광: 색 불꽃 몇 점과 작은 고리
    for (let n = 0; n < 7; n++) { const a = yaw + (Math.random() - .5) * 1.4, v = 2 + Math.random() * 3; G.sparks.push({ x: ox, y: oy, z: AZ, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (Math.random() - .3) * 2, t: 0, life: .22 + Math.random() * .12, color: tint, small: true }); }
    G.fx.push({ type: 'ring', x: ox + Math.cos(yaw) * .2, y: oy + Math.sin(yaw) * .2, t0: G.time, r: o.big ? .7 : .5, col: tint, T: .18 });
  }
}
function drawSkillArrow(a) {
  const c = a.tint, big = a.big || (a.mult || 1) > 1.4, w = big ? .065 : .05, P = (b, n = 0) => [a.x - a.dx * b - a.dy * n, a.y - a.dy * b + a.dx * n, AZ];
  const hot = c.map(v => Math.round(v + (255 - v) * .6)), glow = [];
  for (let u = 0; u <= 1; u += .09) for (const n of [-1, 1]) { const q = project(...P(u * .9 + .02, n * (big ? .1 : .08))); glow.push([q.sx | 0, q.sy | 0]); }
  if (a.streak) for (let u = 1; u <= 2.4; u += .07) { if (Math.random() < (u - 1) / 1.6) continue; const q = project(...P(u)); glow.push([q.sx | 0, q.sy | 0]); }   // 관통: 지나온 길에 길게 남는 빛줄기
  drawDots(glow, rgb(...c));
  capsule(P(.9), P(.12), w, w, () => [214, 176, 112], 'solid');
  capsule(P(.18), P(-.1), w * 2, .02, () => hot, 'gloss');
  for (const s2 of [-1, 1]) capsule(P(.9), P(.72, .1 * s2), .03, .02, () => c, 'solid');
  if (Math.random() < .8) G.sparks.push({ x: a.x - a.dx * .9, y: a.y - a.dy * .9, z: AZ, vx: -a.dx * 2 + (Math.random() - .5), vy: -a.dy * 2 + (Math.random() - .5), vz: Math.random() - .5, t: 0, life: .25, color: c, small: true });
}
const later = (t, fn) => G.skillQ.push({ t, fn, sk: G.curSk });
function buffRing(color, n = 18) { const p = G.player; burst(p.x, p.y, 1, Math.round(n * .25), color); aura(color, { n: Math.round(n * .7) + 4 }); }

// 숙련도 6·10 helpers
function foesLine(len, w) { if (G.curSk) { len *= 1.25 * (runeOf(G.curSk) === 'reach' ? 1.3 : 1); w *= skAoe(); } const p = G.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return G.enemies.filter(e => { if (!alive(e)) return false; const dx = e.x - p.x, dy = e.y - p.y, f = dx * c + dy * s, side = Math.abs(-dx * s + dy * c); return f > -.3 && f < len + e.r && side < w + e.r; }); }
/* 범위 타격감: the more foes one skill catches in the same moment, the harder it lands */
function crowdHit(e) {
  const M = G.crowd && G.crowd.t === G.time ? G.crowd : (G.crowd = { t: G.time, n: 0, x: 0, y: 0 });
  M.n++; M.x += e.x; M.y += e.y;
  if (M.n >= 3) shove(e, .35 + Math.min(.5, M.n * .05));
  if (M.n === 3 || M.n === 6 || M.n === 10) {
    const k = M.n / 3, cx = M.x / M.n, cy = M.y / M.n;
    G.hitstop = Math.max(G.hitstop, .05 + k * .03); G.shake = Math.max(G.shake, .18 + k * .1);
    G.fx.push({ type: 'ring', x: cx, y: cy, t0: G.time, r: 2.2 + k, col: [255, 236, 190], T: .35, slam: k > 1 });
    burst(cx, cy, .6, 8 + M.n * 2, [255, 230, 170]);
    sound(M.n >= 6 ? 'heavy' : 'block');
    if (M.n >= 6) setStatus(`한 번에 ${M.n}마리!`, 1);
  }
}
function avgHit() { const s = C.equip.main ? itemStats(C.equip.main) : FIST; return (s.min + s.max) / 2 * (1 + ST.atk / 100); }
function bleed(e, t, dps) { if (!alive(e)) return; e.bleedT = Math.max(e.bleedT || 0, t); e.bleedDps = Math.max(e.bleedT > 0 ? e.bleedDps || 0 : 0, dps); }
function armorDown(e, t, k) { e.breakT = Math.max(e.breakT || 0, t); e.vulnT = Math.max(e.vulnT || 0, t); e.vulnK = Math.max(e.vulnT > 0 ? e.vulnK || 0 : 0, k * .5); }   // 방어도 −X%: shells crack, and the blow lands half that much harder
function addField(x, y, r, t, o) { const f0 = fxOf(); if (G.curSk) { r *= skAoe(); if (f0 && (f0.field || f0.area)) pfx(f0.field || f0.area, x, y, { life: Math.min(t, 4), light: .7, r: SKILLS[G.curSk] && SKILLS[G.curSk].tier === 20 ? Math.min(5, r * 1.15) : Math.min(3, r * .85), ...(palOf(f0.pal) ? { palette: palOf(f0.pal) } : {}) }); } G.fields.push({ x, y, r, t, T: t, tick: 0, ...o }); }
/* 집중 유지 스킬: hold the key that cast it. whirl = spin and walk, beam = a line of light that follows the cursor, draw = pull and let go */
function startChan(kind, R, max) {
  const p = G.player;
  p.chan = { kind, R, max, t: 0, tick: kind === 'whirl' ? 0 : .05, snd: 0, fx: 0, key: G.castKey || '', sk: G.curSk };
}
function beamEnd(p) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw); let d = .6;
  while (d < 10 && blockedBy(p.x + c * d, p.y + s * d) <= .4) d += .2;
  return d;
}
function chanTick(p, dt) {
  const ch = p.chan; ch.t += dt; ch.tick -= dt; ch.snd -= dt; ch.fx -= dt;
  const held = (ch.key && G.keys.has(ch.key)) || (G.demoHold && ch.t < Math.min(ch.max, 2.2));
  const was = G.curSk; G.curSk = ch.sk;
  try {
    if (ch.kind === 'whirl') {
      if (ch.tick <= 0) { ch.tick = .3; spinFx(); p.atkDir = 1; smearFx('smash', 2, .55); sound('sk_whirl', .8); for (const e of foesNear(p.x, p.y, 2)) skillHit(e, .55 * ch.R); }
      p.mp = Math.max(0, (p.mp ?? ST.maxMp) - dt * 5);
    } else if (ch.kind === 'beam') {
      p.yaw = aimYaw(); ch.len = beamEnd(p);
      if (ch.tick <= 0) { ch.tick = .12; for (const e of foesLine(ch.len / 1.25, .5)) skillHit(e, .4 * ch.R, 6 * ch.R); }
      if (ch.snd <= 0) { ch.snd = .42; sound('sk_beam'); }
      if (ch.fx <= 0) { ch.fx = .2; pfx('zap-hit', p.x + Math.cos(p.yaw) * ch.len, p.y + Math.sin(p.yaw) * ch.len, { z: 1, r: .45, palette: ELEM_PAL.light, angle: p.yaw }); }
      G.shake = Math.max(G.shake, .05);
      p.mp = Math.max(0, (p.mp ?? ST.maxMp) - dt * 8);
    } else if (ch.kind === 'flame') {   // 화염 방사: a cone of fire from the staff head, following the cursor
      p.yaw = aimYaw();
      if (ch.tick <= 0) { ch.tick = .15; for (const e of foesCone(3.4, .5)) skillHit(e, .35 * ch.R); }
      for (let n = 0; n < 5; n++) { const a = p.yaw + (Math.random() - .5) * .7, v = 7 + Math.random() * 5, h = .9 + Math.random() * .5;
        G.sparks.push({ x: p.x + Math.cos(p.yaw) * .9, y: p.y + Math.sin(p.yaw) * .9, z: 1.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (Math.random() - .5) * 1.5, t: 0, life: .32, color: Math.random() < .3 ? [255, 236, 140] : Math.random() < .6 ? [255, 140, 50] : [214, 60, 30], small: n % 2 === 0 }); }
      if (ch.snd <= 0) { ch.snd = .5; sound('sk_fire', .6); }
      p.mp = Math.max(0, (p.mp ?? ST.maxMp) - dt * 7);
    } else if (ch.kind === 'chain') {   // 번개 줄기: from the spear tip to the nearest foe ahead, then hop on to the next
      p.yaw = aimYaw();
      if (ch.tick <= 0) {
        ch.tick = .22; const tip = [p.x + Math.cos(p.yaw) * 1.2, p.y + Math.sin(p.yaw) * 1.2];
        let from = tip, hit = new Set();
        for (let n = 0; n < 4; n++) {
          const pool = (n ? foesNear(from[0], from[1], 3.2) : foesCone(6, .6)).filter(e => !hit.has(e)).sort((a, b) => Math.hypot(a.x - from[0], a.y - from[1]) - Math.hypot(b.x - from[0], b.y - from[1]));
          const e = pool[0]; if (!e) break; hit.add(e);
          const mx = (from[0] + e.x) / 2 + (Math.random() - .5) * .6, my = (from[1] + e.y) / 2 + (Math.random() - .5) * .6;
          G.zaps.push({ a: from, b: [mx, my], t: .16, col: [200, 230, 255] }, { a: [mx, my], b: [e.x, e.y], t: .16, col: [255, 255, 255] });
          skillHit(e, .45 * ch.R * (n ? .8 : 1)); from = [e.x, e.y];
        }
        if (!hit.size) { const a = p.yaw + (Math.random() - .5) * .8; G.zaps.push({ a: tip, b: [tip[0] + Math.cos(a) * 2.2, tip[1] + Math.sin(a) * 2.2], t: .12, col: [170, 210, 255] }); }
        sound('sk_zap', .7);
      }
      p.mp = Math.max(0, (p.mp ?? ST.maxMp) - dt * 6);
    } else if (ch.kind === 'wall') {   // 전진 방벽: shield up, walk it forward, whatever is in front gets shoved
      p.yaw = aimYaw(); p.drT = Math.max(p.drT || 0, .15); p.drK = Math.max(p.drK || 0, .6); p.steadyT = Math.max(p.steadyT || 0, .15);
      const nx = p.x + Math.cos(p.yaw) * 1.8 * dt, ny = p.y + Math.sin(p.yaw) * 1.8 * dt; if (canStand(nx, ny, .4)) { p.x = nx; p.y = ny; }
      if (ch.tick <= 0) { ch.tick = .3; let n = 0; for (const e of foesCone(1.6, .9)) { skillHit(e, .3 * ch.R, 8 * ch.R); shove(e, 7); n++; } if (n) { sound('block', .8); G.shake = Math.max(G.shake, .1); } dustRing(p.x + Math.cos(p.yaw) * .8, p.y + Math.sin(p.yaw) * .8, 3, .5); }
    } else if (ch.kind === 'mist') {   // 그림자 연무: blink behind the next foe and cut, again and again
      if (ch.tick <= 0) {
        ch.tick = .35; ch.done = ch.done || new Set();
        let pool = foesNear(p.x, p.y, 5).filter(e => !ch.done.has(e)); if (!pool.length) { ch.done.clear(); pool = foesNear(p.x, p.y, 5); }
        const e = pool.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (e) {
          ch.done.add(e); const a = Math.atan2(e.y - p.y, e.x - p.x), bx = e.x + Math.cos(a) * (e.r + .6), by = e.y + Math.sin(a) * (e.r + .6);
          pfx('blink-out', p.x, p.y, { z: 1, r: .5, palette: VOID_PAL, life: .5 });
          if (canStand(bx, by, .4)) { p.x = bx; p.y = by; }
          p.yaw = a + Math.PI; p.atkDir = -(p.atkDir || 1); p.iframe = Math.max(p.iframe, .2);
          pfx('blink-in', p.x, p.y, { z: 1, r: .5, palette: VOID_PAL, life: .5 }); smearFx('stab', 1.6, .5); sound('sk_blink', .6);
          skillHit(e, .9 * ch.R);
        }
      }
      p.mp = Math.max(0, (p.mp ?? ST.maxMp) - dt * 5);
    } else {
      p.yaw = aimYaw();
      gatherTick(dt, Math.min(1, ch.t / 1.4), [180, 230, 255], [p.x + Math.cos(p.yaw) * .55, p.y + Math.sin(p.yaw) * .55, 1.1]);
    }
  } finally { G.curSk = was; }
  const out = ch.kind !== 'draw' && (p.mp ?? 1) <= 0;
  if ((!held && ch.t > .15) || ch.t >= ch.max || out || G.over) {
    if (ch.kind === 'draw') {
      const k = Math.min(1, ch.t / 1.4), R = ch.R; G.curSk = ch.sk;
      try { fireArrow(p.yaw, { mult: (1.5 + 3 * k) * R, noFall: true, range: 10 + 6 * k, speed: 26 + 12 * k, big: k > .6, kb: 3 + 6 * k, ...(k >= 1 ? { pierce: true, hit: new Set() } : {}) }); } finally { G.curSk = was; }
      sound('bow'); if (k >= 1) sound('sk_beam_on', .6); G.shake = Math.max(G.shake, .08 + .2 * k); startSwing(null);
    }
    if (ch.kind === 'beam') gatherEnd && G.cht && gatherEnd();
    p.chan = null;
  }
}
function drawChan(p) {
  const ch = p.chan; if (!ch) return;
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw), t = G.time;
  if (ch.kind === 'beam') {   // 빛줄기: a white core, a pale blue sheath that flickers, dithered at the edges
    const len = ch.len || 6, core = [], mid = [], edge = [], a = project(p.x + c * .55, p.y + s * .55, 1.05), b = project(p.x + c * len, p.y + s * len, 1.05);
    const L = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1, ux = (b.sx - a.sx) / L, uy = (b.sy - a.sy) / L, grow = Math.min(1, ch.t / .12);
    for (let d = 0; d < L * grow; d += .6) {
      const w = 1.6 + Math.sin(d * .35 - t * 40) * .6 + (d < 6 ? (6 - d) * .25 : 0);
      for (let o = -w - 1.5; o <= w + 1.5; o += .8) {
        const x = Math.round(a.sx + ux * d - uy * o), y = Math.round(a.sy + uy * d + ux * o), ao = Math.abs(o);
        if (ao < w * .45) core.push([x, y]); else if (ao < w) mid.push([x, y]); else if (bayerAt(x, y) < .35) edge.push([x, y]);
      }
    }
    drawDots(edge, rgb(80, 150, 230)); drawDots(mid, rgb(150, 215, 255)); drawDots(core, rgb(255, 255, 255));
  } else if (ch.kind === 'draw') {   // 조준선: tightens as the bow fills, gold when full
    const k = Math.min(1, ch.t / 1.4), pts = [], len = 4 + 6 * k;
    for (let d = .6; d < len; d += .22) { const q = project(p.x + c * d, p.y + s * d, .1); if (bayerAt(q.sx | 0, q.sy | 0) < .3 + k * .7) pts.push([q.sx | 0, q.sy | 0]); }
    drawDots(pts, k >= 1 ? rgb(255, 240, 150) : rgb(170, 220, 255));
  }
}
function spinFx() { const p = G.player; G.fx.push({ type: 'spin', x: p.x, y: p.y, t0: G.time, ramp: smearRamp() }); dustRing(p.x, p.y, 6, 1.1); skFx('area', p.x, p.y, .3, { r: 2.4 }); p.iframe = Math.max(p.iframe, .12); spinBody(); }
// body animations for skills: a full turn, a throw
function spinBody(T = .3) { const p = G.player; p.spinAnim = { t0: G.time, T, dir: p.atkDir || 1 }; }
function throwBody(hide) { const p = G.player; p.throwAnim = { t0: G.time, T: .32, hide }; }
function smearFx(kind, reach, W) { const p = G.player; G.fx.push({ type: 'smear', kind, x: p.x, y: p.y, yaw: p.yaw, dir: p.atkDir, reach, t0: G.time, sweep: .1, W, ramp: smearRamp() }); }

/* --- the 28 mastery-3 skills: 6 weapons × 4 roles, and the shield's four for the C slot --- */
// d: description (with the rank's numbers), cd: seconds, go(R): R is potency (1 at rank 1, +.15 a rank)
/* --- 지팡이 (법사) --- */
// the stone's colour: the gear's leaning element if any, else the staff's own
function staffOrb(b) {
  const el = typeof gearElem === 'function' ? gearElem() : null;
  return el ? ELEM_C[el] : (b && b.orb) || [255, 150, 60];
}
// basic attack: a small bolt that flies straight and pops on the first foe
function fireBolt(p, hand) {
  const b = hand ? BASES[hand.base] : null, col = staffOrb(b);
  G.arrows.push({ x: p.x + Math.cos(p.yaw) * .7, y: p.y + Math.sin(p.yaw) * .7, dx: Math.cos(p.yaw), dy: Math.sin(p.yaw), sx: p.x, sy: p.y, item: hand, t: 0,
    bolt: true, col, speed: 15, range: (b && b.range) || 7, noFall: true, r: .14,
    burst: (x, y) => splash(x, y, .95, .35, hand, col) });   // 일반 공격도 살짝 터져요: a small pop, 35% to whoever stands close
}
// 터짐: hits everyone within r (bar the one already struck straight on) for a share of a normal hit
function splash(x, y, r, share, hand, col, skip) {
  for (const e of foesNear(x, y, r)) { if (e === skip) continue; wake(e); dealDamage(e, hand, share); }
  pfx('small-explosion', x, y, { z: .7, r: r * .5, life: .35 });
  if (col) burst(x, y, .7, Math.round(4 + r * 4), col);
}
// 꾹 눌러 모으기 (활·지팡이): hold the attack to draw; let go early for a normal shot. Full draw in 1.1 s.
const HOLD_MIN = .28, HOLD_FULL = 1.1;
const holdable = () => !!(ST.mainBase && ST.mainBase.kind) && !MAP.town;   // every weapon can be held now: melee too
function holdTick(p, dt) {
  const h = p.hold; if (!h) return;
  h.t += dt; p.yaw = aimYaw(); p.combatT = 0;
  const k = Math.min(1, Math.max(0, (h.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN)));
  if (h.t > HOLD_MIN && !h.snd) { h.snd = true; sound('draw'); }
  if (k >= 1 && !h.full) { h.full = true; sound('level', .35); burst(p.x, p.y, 1.1, 10, ST.mainBase.kind === 'staff' ? [255, 190, 110] : [220, 240, 255]); }
  if (h.t > HOLD_MIN && Math.random() < dt * (10 + k * 30)) {   // motes gathering in to the hand
    const a = Math.random() * 6.283, d = 1.4 - k * .6, hx = p.x + Math.cos(p.yaw) * .5, hy = p.y + Math.sin(p.yaw) * .5;
    G.sparks.push({ x: hx + Math.cos(a) * d, y: hy + Math.sin(a) * d, z: 1 + Math.random() * .5, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, vz: 0, t: 0, life: .3, color: ST.mainBase.kind === 'staff' ? [255, 170 + k * 60, 80] : [200, 230, 255], small: true });
  }
}
// 모으기 게이지: a small dithered bar over the head — fills warm, blinks white when full
/* 보호막: a translucent dome just round the body — dithered fill, a bright rim, two white glints, a ripple where it was struck */
let AZ = 1.3;   /* 화살 높이: the bow hand, not the knee */
function drawShieldDome(p, t) {
  const R = .58, H = 4, fill = [], rim = [], hi = [], rip = [], hitAge = p.barHitT != null ? G.time - p.barHitT : 9;
  for (let i = 0; i < 15; i++) {
    const el = i / 14 * 1.5708;
    const rr = R * Math.sqrt(Math.cos(el)) + .04, zz = .05 + (H - .05) * Math.sin(el);
    const n = Math.max(8, Math.round(44 * Math.cos(el)) + 6);
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.283 + t * .6 + i * .3, q = project(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, zz), px = [q.sx | 0, q.sy | 0];
      const side = Math.abs(Math.sin(a - .4));   // the silhouette edges read brightest
      let dh = 9; if (hitAge < .45) { dh = Math.abs(((a - p.barHitA + 9.425) % 6.283) - 3.1416); }
      if (hitAge < .5 && dh < .7 + hitAge * 3 && dh > hitAge * 3 - .3 && Math.abs(zz - 1.8) < 1.9 - hitAge * 2) rip.push(px);
      else if (side > .9 || i === 14 || i === 0) rim.push(px);
      else if ((k + i + ((t * 8) | 0)) % 2 === 0) fill.push(px);
    }
  }
  for (const [a0, z0] of [[2.3, 2.6], [2.6, 1.4]]) for (let k = 0; k < 4; k++) { const q = project(p.x + Math.cos(a0 + k * .09) * (R + .05), p.y + Math.sin(a0 + k * .09) * (R + .05), z0 + k * .12); hi.push([q.sx | 0, q.sy | 0]); }
  const fl = .75 + Math.sin(t * 5) * .15;
  drawDots(fill, rgb(70 * fl, 140 * fl, 230 * fl)); drawDots(rim, rgb(150, 215, 255)); drawDots(hi, rgb(250, 252, 255));
  if (rip.length) drawDots(rip, rgb(230, 245, 255));
}
/* 모으기 화살: an energy arrow takes shape on the bow, longer and brighter with the draw */
function drawEnergyArrow(x, y, dx, dy, k, fly) {   /* a real arrow, a size up, white-hot, with a soft glow round it */
  const z = AZ, S = 1.25 + .25 * k, L = .9 * S, w = .055 * S, P = (b, n = 0) => [x - dx * b - dy * n, y - dy * b + dx * n, z];
  const glow = [];
  for (let u = 0; u <= 1; u += .07) for (const n of [-1, 1]) { const q = project(...P(u * L + .02, n * (.08 + .04 * k))); glow.push([q.sx | 0, q.sy | 0]); }
  { const q = project(...P(-.12)); glow.push([q.sx | 0, q.sy | 0]); }
  if (Math.floor(G.time * 20) % 2 || k < 1) drawDots(glow, rgb(200, 230, 255));
  capsule(P(L), P(.12 * S), w, w, () => [235, 242, 255], 'gloss');
  capsule(P(.16 * S), P(-.08 * S), w * 2, .02, () => [255, 255, 255], 'gloss');
  for (const sg of [-1, 1]) capsule(P(L), P(L - .2 * S, .11 * S * sg), .035 * S, .02, () => [220, 236, 255], 'solid');
  if (fly && Math.random() < .9) G.sparks.push({ x: x - dx * L, y: y - dy * L, z, vx: -dx * 2 + (Math.random() - .5), vy: -dy * 2 + (Math.random() - .5), vz: (Math.random() - .5), t: 0, life: .3, color: [230, 240, 255], small: true });
}
/* 모으기 마력구: the orb that will fly grows over the staff head, with a ring of motes closing in */
function drawChargeOrb(p) {
  if (p.hold.t < HOLD_MIN) return;
  const k = Math.min(1, (p.hold.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN)), hand = C.equip.main, col = staffOrb(hand ? BASES[hand.base] : null);
  const x = p.x + Math.cos(p.yaw) * .6, y = p.y + Math.sin(p.yaw) * .6, z = 1.6, r = .08 + .22 * k, wob = Math.sin(G.time * 30) * .012 * k;
  sphere(x, y, z, r + .05 + wob, col.map(v => Math.round(v * .7)), 'solid'); sphere(x, y, z + .02, r, col, 'gloss'); sphere(x - .02, y - .02, z + .05, r * .45, [255, 255, 240], 'gloss');
  const pts = [], n = 10, d = .45 - .25 * k;
  for (let i = 0; i < n; i++) { const a = i / n * 6.283 + G.time * (3 + 5 * k), q = project(x + Math.cos(a) * d, y + Math.sin(a) * d, z + Math.sin(a * 2 + G.time * 4) * .15); pts.push([q.sx | 0, q.sy | 0]); }
  drawDots(pts, k >= 1 && Math.floor(G.time * 10) % 2 === 0 ? rgb(255, 255, 255) : rgb(...col));
}
/* 근접 모아치기: the blade side glows, heat climbs off the body and a ring of dust draws in round the feet */
function drawChargeMelee(p) {
  if (p.hold.t < HOLD_MIN) return;
  const k = Math.min(1, (p.hold.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN)), t = G.time, full = k >= 1 && Math.floor(t * 10) % 2 === 0;
  const flame = [], core = [], ring = [], hx = p.x + Math.cos(p.yaw) * .45, hy = p.y + Math.sin(p.yaw) * .45;
  for (let i = 0; i < 10 + k * 30; i++) { const u = (t * (1.5 + k) + i * .37) % 1, a = i * 2.4, r = .16 + .14 * k, q = project(hx + Math.cos(a) * r * (1 - u), hy + Math.sin(a) * r * (1 - u), 1.2 + u * (1 + 1.8 * k)); (u < .35 ? core : flame).push([q.sx | 0, q.sy | 0]); }
  const R = .9 - .4 * k;
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283 + t * 2, q = project(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, .05); ring.push([q.sx | 0, q.sy | 0]); }
  drawDots(ring, rgb(200, 160, 110)); drawDots(flame, full ? rgb(255, 255, 255) : rgb(230, 80 + k * 80, 40)); drawDots(core, rgb(255, 230, 170));
}
function drawChargeArrow(p) {
  const k = Math.min(1, Math.max(0, (p.hold.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN))); if (p.hold.t < HOLD_MIN) return;
  const dx = Math.cos(p.yaw), dy = Math.sin(p.yaw), f = .2 + .8 * k, jit = k >= 1 ? Math.sin(G.time * 40) * .01 : 0;
  const [ox, oy] = bowOrigin(p.yaw); drawEnergyArrow(ox + dx * (.45 + .3 * k + jit), oy + dy * (.45 + .3 * k + jit), dx, dy, f * (Math.random() < .15 + k ? 1 : .8), 0);
}
function drawHoldBar(p) {
  const k = Math.min(1, Math.max(0, (p.hold.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN))), q = project(p.x, p.y, 2.5), x0 = Math.round(q.sx) - 12, y0 = Math.round(q.sy) - 4;
  const edge = [], back = [], fill = [], hi = [], full = k >= 1, blink = full && Math.floor(G.time * 10) % 2 === 0;
  for (let x = -1; x <= 24; x++) { edge.push([x0 + x, y0 - 1], [x0 + x, y0 + 3]); }
  for (let y = 0; y < 3; y++) { edge.push([x0 - 1, y0 + y], [x0 + 24, y0 + y]); for (let x = 0; x < 24; x++) (x < k * 24 ? (y === 0 ? hi : fill) : back).push([x0 + x, y0 + y]); }
  const staff = ST.mainBase.kind === 'staff';
  drawDots(edge, rgb(20, 14, 10)); drawDots(back, rgb(60, 44, 34));
  const melee = !staff && ST.mainBase.kind !== 'shoot';
  drawDots(fill, blink ? rgb(255, 255, 255) : staff ? rgb(255, 140 + k * 80, 60) : melee ? rgb(230, 70 + k * 60, 50) : rgb(120 + k * 80, 190 + k * 50, 255));
  drawDots(hi, blink ? rgb(255, 255, 255) : staff ? rgb(255, 230, 160) : rgb(220, 245, 255));
  for (const t of [.5]) drawDots([[x0 + Math.round(24 * t), y0 + 1]], rgb(20, 14, 10));   // a notch at half draw
}
function holdRelease() {
  const p = G.player, h = p && p.hold; if (!h) return; p.hold = null;
  if (h.t < HOLD_MIN || G.over || p.roll > 0) { attack(); return; }
  const k = Math.min(1, (h.t - HOLD_MIN) / (HOLD_FULL - HOLD_MIN)), hand = C.equip.main, b = hand ? BASES[hand.base] : null;
  startSwing(null); p.shot = true; p.yaw = aimYaw();
  const mk = ST.mainBase.kind;
  if (mk !== 'shoot' && mk !== 'staff') {   // 근접 모아치기
    const mult = 1.4 + 1.4 * k, hit = e => { wake(e); dealDamage(e, hand, mult); if (e.type !== 'boss') { const a = Math.atan2(e.y - p.y, e.x - p.x); e.vx += Math.cos(a) * (3 + 4 * k); e.vy += Math.sin(a) * (3 + 4 * k); } };
    if (mk === 'smash') {   // 내려찍기: a ring of broken ground round the blow
      const fx = p.x + Math.cos(p.yaw) * .9, fy = p.y + Math.sin(p.yaw) * .9, R2_ = 1.6 + 1.2 * k;
      later(.12, () => { shock(fx, fy, { r: R2_, slam: true, col: [220, 190, 140] }); pfx('small-explosion', fx, fy, { r: R2_ * .5, life: .5 }); dustRing(fx, fy, 10, R2_ * .8); for (const e of foesNear(fx, fy, R2_)) { hit(e); addGroggy(e, 10 + 15 * k); } G.shake = Math.max(G.shake, .15 + .2 * k); sound('kill_big', .8); });
    } else if (mk === 'thrust') {   // 꿰뚫기: a lunge and a long line through everything ahead
      startDash(1.2 + k, {}); later(.1, () => { for (const e of foesLine(3 + 1.5 * k, .55)) hit(e); pfx('mana-burst', p.x + Math.cos(p.yaw) * 1.5, p.y + Math.sin(p.yaw) * 1.5, { z: 1, r: .6, life: .35 }); sound('heavy'); });
    } else {   // 회전 베기: one full turn, everything round you
      const RR = 1.7 + .9 * k; spinFx(); sound('heavy');
      for (const e of foesNear(p.x, p.y, RR)) hit(e);
      if (k >= 1) later(.18, () => { spinFx(); for (const e of foesNear(p.x, p.y, RR)) hit(e); });   // full draw: a second turn
      G.shake = Math.max(G.shake, .08 + .1 * k);
    }
    p.atkCd = atkIvl() * 1.3; return;
  }
  if (ST.mainBase.kind === 'shoot') {   // 관통 화살: 줄지어 선 적을 3마리까지 꿰뚫음
    fireArrow(p.yaw, { item: hand, pierce: true, pierceMax: 3, charged: .4 + .6 * k, hit: new Set(), mult: 1.3 + 1.2 * k, speed: 30, range: 11 + 3 * k, noFall: true, kb: 2 + 4 * k, sk: null });
    sound('twang'); sound('sk_whoosh', .5 + k * .4); G.shake = Math.max(G.shake, .06 + k * .1);
    pfx('mana-burst', p.x + Math.cos(p.yaw) * .7, p.y + Math.sin(p.yaw) * .7, { z: 1, r: .4 + k * .3, life: .35 });
  } else {   // 모은 마력탄: grows with the draw and bursts wide where it lands
    const col = staffOrb(b), R = 1.2 + 1.4 * k;
    G.arrows.push({ x: p.x + Math.cos(p.yaw) * .7, y: p.y + Math.sin(p.yaw) * .7, dx: Math.cos(p.yaw), dy: Math.sin(p.yaw), sx: p.x, sy: p.y, item: hand, t: 0,
      bolt: true, col, speed: 13, range: ((b && b.range) || 7) + 2, noFall: true, r: .2 + .16 * k, mult: 1.2 + 1.3 * k,
      burst: (x, y) => { splash(x, y, R, .6 + .6 * k, hand, col); shock(x, y, { r: R, col }); G.shake = Math.max(G.shake, .1 + k * .2); sound(k >= 1 ? 'kill_big' : 'hit_smash', .7); } });
    sound('orb'); sound('sk_whoosh', .5);
  }
  p.atkCd = atkIvl() * 1.2;
}
// a magic missile for skills: o.col, o.size, o.burst(x, y) when it lands
function spellBolt(yaw, o) { const p = G.player; fireArrow(yaw, { bolt: true, speed: 13, range: 9, noFall: true, col: [255, 150, 60], r: .22, ...o }); }
// one lightning strike from the sky onto a spot
function skyStrike(x, y, R, mult, groggy = 0, r = 1.2) {
  G.zaps.push({ a: [x + (Math.random() - .5) * .6, y - 2.2], b: [x, y], t: .18, col: [255, 255, 255] }, { a: [x - .4, y - 1.2], b: [x + .2, y - .4], t: .14, col: [190, 220, 255] });
  pfx('lightning-strike', x, y, { r: r * .9, palette: ELEM_PAL.light, life: .6 });
  for (const e of foesNear(x, y, r)) skillHit(e, mult * R, groggy);
  G.shake = Math.max(G.shake, .12); sound('sk_thunder', .6);
}
// where the cursor points, at most `max` tiles away and never inside a wall
function aimSpot(max) {
  const p = G.player, e = aimFoe(max); if (e) return [e.x, e.y];
  let d = max; while (d > 1 && blockedBy(p.x + Math.cos(p.yaw) * d, p.y + Math.sin(p.yaw) * d) > .4) d -= .5;
  return [p.x + Math.cos(p.yaw) * d, p.y + Math.sin(p.yaw) * d];
}
const STAFF_SKILLS = [
  // 숙련도 3
  { id: 'sf_fire', w: 'staff', tier: 3, role: '딜', name: '화염구', cd: 4, d: R => `터지는 불덩이를 날림, 맞은 자리 주변 ${Math.round(170 * R)}%`,
    go: R => { const p = G.player; startSwing(null); const sp = ST.fx && ST.fx.split; for (const da of sp ? [0, -.32, .32] : [0]) { const m = da ? .7 * sp : 1; spellBolt(p.yaw + da, { col: [255, 140, 50], r: .3, burst: (x, y) => { shock(x, y, { r: 1.6, col: [255, 150, 70] }); pfx('small-explosion', x, y, { r: 1.1, life: .8 }); for (const e of foesNear(x, y, 1.6)) skillHit(e, 1.7 * R * m); sound('kill_big', .6); } }); } } },
  { id: 'sf_ward', w: 'staff', tier: 3, role: '탱', name: '마력 보호막', cd: 10, d: R => `5초 동안 최대 체력 ${Math.round(18 * R)}% 보호막`,
    go: R => { const p = G.player; p.barrier = ST.maxHp * .18 * R; p.barrierT = 5; buffRing([150, 200, 255], 22); } },
  { id: 'sf_frost', w: 'staff', tier: 3, role: '디버프', name: '서리 고리', cd: 7, d: R => `주변 적 3초 동안 이동 −${Math.round(Math.min(70, 40 * R))}% (${Math.round(80 * R)}%)`,
    go: R => { const p = G.player; shock(p.x, p.y, { r: 2.6, col: [170, 225, 255] }); for (const e of foesNear(p.x, p.y, 2.6)) { e.slowT = 3; e.slowK = Math.min(.7, .4 * R); skillHit(e, .8 * R); } } },
  { id: 'sf_gust', w: 'staff', tier: 3, role: '그로기', name: '돌풍', cd: 6, d: R => `앞쪽 부채꼴을 바람으로 밀쳐내고 그로기 +${Math.round(18 * R)} (70%)`,
    go: R => { const p = G.player; startSwing(null); for (let k = 0; k < 14; k++) { const a = p.yaw + (Math.random() - .5) * 1.4, v = 6 + Math.random() * 4; G.sparks.push({ x: p.x + Math.cos(a) * .6, y: p.y + Math.sin(a) * .6, z: .5 + Math.random(), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0, t: 0, life: .35, color: [220, 240, 230], small: true }); }
      for (const e of foesCone(3.2, .75)) { skillHit(e, .7 * R, 18 * R); shove(e, 10); } } },
  // 숙련도 6
  { id: 'sf_chain', w: 'staff', tier: 6, role: '딜', name: '연쇄 번개', cd: 5, d: R => `가까운 적에게 번개, 5명까지 옮겨 붙음 (한 번 ${Math.round(110 * R)}%)`,
    go: R => { const p = G.player; let from = [p.x + Math.cos(p.yaw) * .8, p.y + Math.sin(p.yaw) * .8], hit = new Set();
      const first = aimFoe(7) || foesCone(7, .8)[0]; if (!first) return '대상이 없어요';
      startSwing(null);
      for (let n = 0, e = first; n < 5 && e; n++) {
        hit.add(e); const t = e, f0 = from; later(n * .07, () => { G.zaps.push({ a: f0, b: [t.x, t.y], t: .2, col: [255, 255, 255] }, { a: f0, b: [(f0[0] + t.x) / 2 + .3, (f0[1] + t.y) / 2 - .2], t: .16, col: [170, 210, 255] }); skillHit(t, 1.1 * R * Math.pow(.85, n)); });
        from = [e.x, e.y]; e = foesNear(e.x, e.y, 3.5).filter(q => !hit.has(q)).sort((a, b) => Math.hypot(a.x - from[0], a.y - from[1]) - Math.hypot(b.x - from[0], b.y - from[1]))[0];
      } } },
  { id: 'sf_blink', w: 'staff', tier: 6, role: '탱', name: '점멸', cd: 6, d: R => `조준한 쪽으로 ${(4 + R).toFixed(1)}칸 순간이동, 0.5초 무적`,
    go: R => { const p = G.player, L = 4 + R; let d = L; while (d > .5 && !canStand(p.x + Math.cos(p.yaw) * d, p.y + Math.sin(p.yaw) * d, .4)) d -= .25;
      pfx('blink-out', p.x, p.y, { z: 1, r: .6, life: .5 }); p.x += Math.cos(p.yaw) * d; p.y += Math.sin(p.yaw) * d; p.iframe = Math.max(p.iframe, .5); pfx('blink-in', p.x, p.y, { z: 1, r: .6, life: .5 }); } },
  { id: 'sf_burn', w: 'staff', tier: 6, role: '디버프', name: '불길 지대', cd: 8, d: R => `조준한 곳에 4초 동안 불길, 안의 적 초당 무기 피해의 ${Math.round(60 * R)}%·공격 속도 −20%`,
    go: R => { const [x, y] = aimSpot(6); startSwing(null); addField(x, y, 2, 4, { dps: avgHit() * .6 * R, atkSlowK: .2, col: [255, 120, 50] }); } },
  { id: 'sf_spike', w: 'staff', tier: 6, role: '그로기', name: '바위 솟기', cd: 7, d: R => `앞으로 땅에서 바위가 솟아 줄 위 그로기 +${Math.round(25 * R)} (100%)`,
    go: R => { const p = G.player, c = Math.cos(p.yaw), sn = Math.sin(p.yaw); startSwing(null); for (let k = 1; k <= 5; k++) later(k * .06, () => { const x = p.x + c * k * 1.2, y = p.y + sn * k * 1.2; shock(x, y, { r: .9, slam: true, n: 4, dust: 2, crack: 2 }); });
      for (const e of foesLine(6.5, .9)) skillHit(e, 1 * R, 25 * R); G.shake = Math.max(G.shake, .2); } },
  // 숙련도 10
  { id: 'sf_flame', w: 'staff', tier: 10, role: '딜', name: '화염 방사', cd: 7, d: R => `누르고 있는 동안 앞으로 불길을 뿜음 (0.15초마다 ${Math.round(35 * R)}%, 최대 3초)`,
    go: R => { startChan('flame', R, 3); } },
  { id: 'sf_ice', w: 'staff', tier: 10, role: '탱', name: '얼음 갑옷', cd: 14, d: R => `6초 동안 받는 피해 −${Math.round(Math.min(50, 30 * R))}%, 때린 적 1초 둔화`,
    go: R => { const p = G.player; p.drT = 6; p.drK = Math.min(.5, .3 * R); p.iceArmorT = 6; buffRing([170, 225, 255], 26); } },
  { id: 'sf_twister', w: 'staff', tier: 10, role: '디버프', name: '회오리', cd: 10, d: R => `조준한 곳에 4초 회오리, 주변 적을 끌어당기고 이동 −${Math.round(Math.min(70, 35 * R))}%`,
    go: R => { const [x, y] = aimSpot(6); startSwing(null); addField(x, y, 2.4, 4, { slowK: Math.min(.7, .35 * R), pull: 2.6, dps: avgHit() * .2 * R, col: [210, 235, 220] }); } },
  { id: 'sf_bolt', w: 'staff', tier: 10, role: '그로기', name: '낙뢰', cd: 8, d: R => `조준한 곳에 0.4초 뒤 번개, 그로기 +${Math.round(40 * R)} (220%)`,
    go: R => { const [x, y] = aimSpot(8); startSwing(null); addField(x, y, 1.4, .4, { col: [200, 220, 255] }); later(.4, () => skyStrike(x, y, R, 2.2, 40 * R, 1.5)); } },
  // 숙련도 15 (패시브: 지팡이를 들고 스킬로 때릴 때)
  { id: 'sf_p_amp', w: 'staff', tier: 15, role: '딜', passive: true, name: '원소 증폭', cd: 0, d: R => `스킬 피해 +${Math.round(15 * R)}%` },
  { id: 'sf_p_siphon', w: 'staff', tier: 15, role: '탱', passive: true, name: '흡수 마법', cd: 0, d: R => `스킬로 때릴 때마다 체력 ${(.8 * R).toFixed(1)}% 회복 (초당 최대 4번)` },
  { id: 'sf_p_chill', w: 'staff', tier: 15, role: '디버프', passive: true, name: '서리 손길', cd: 0, d: R => `스킬에 맞은 적 1.5초 동안 이동 −${Math.round(Math.min(50, 20 * R))}%` },
  { id: 'sf_p_shock', w: 'staff', tier: 15, role: '그로기', passive: true, name: '충격 마법', cd: 0, d: R => `모든 스킬의 그로기 +${Math.round(4 * R)}` },
  // 숙련도 20
  { id: 'sf_u_meteor', w: 'staff', tier: 20, role: '딜', name: '유성우', cd: 50, d: R => `조준한 넓은 곳에 2.5초 동안 운석 6개 (한 개 ${Math.round(220 * R)}%)`,
    go: R => { const [cx, cy] = aimSpot(8); startSwing(null); addField(cx, cy, 4, 3, { col: [255, 110, 60] });
      for (let k = 0; k < 6; k++) { const a = k * 2.4 + Math.random(), r = k ? 1 + Math.random() * 2.6 : 0, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        later(k * .4, () => pfx('meteor', x, y, { k: .9, light: .95 }));
        later(k * .4 + .62, () => { shock(x, y, { r: 2.2, slam: true, col: [255, 160, 80] }); pfx('small-explosion', x, y, { r: 1.6, life: .9 }); G.shake = Math.max(G.shake, .45); G.hitstop = Math.max(G.hitstop, .05); sound('kill_big'); for (const e of foesNear(x, y, 2.2)) skillHit(e, 2.2 * R, 12); }); } } },
  { id: 'sf_u_aegis', w: 'staff', tier: 20, role: '탱', name: '원소 결계', cd: 55, d: R => `${(6 * R).toFixed(1)}초 동안 받는 피해 −50%, 1초마다 주변을 밀쳐내는 원소 고리`,
    go: R => { const p = G.player; p.drT = 6 * R; p.drK = .5; p.aegisT = 6 * R; p.aegisTick = 0; buffRing([200, 160, 255], 34); } },
  { id: 'sf_u_blizzard', w: 'staff', tier: 20, role: '디버프', name: '눈보라', cd: 50, d: R => `조준한 넓은 곳에 6초 눈보라: 이동 −${Math.round(Math.min(70, 50 * R))}%·공격 속도 −30%, 초당 무기 피해의 ${Math.round(50 * R)}%`,
    go: R => { const [x, y] = aimSpot(8); startSwing(null); addField(x, y, 4, 6, { slowK: Math.min(.7, .5 * R), atkSlowK: .3, dps: avgHit() * .5 * R, col: [200, 235, 255], snow: true }); } },
  { id: 'sf_u_storm', w: 'staff', tier: 20, role: '그로기', name: '천둥 폭풍', cd: 50, d: R => `3초 동안 주변에 번개 12번, 한 번마다 그로기 +${Math.round(15 * R)} (한 번 ${Math.round(120 * R)}%)`,
    go: R => { const p = G.player; for (let k = 0; k < 12; k++) later(.1 + k * .25, () => { const near = foesNear(p.x, p.y, 6), e = near[Math.floor(Math.random() * near.length)];
      const a = Math.random() * 6.283, r = 1 + Math.random() * 4, x = e ? e.x : p.x + Math.cos(a) * r, y = e ? e.y : p.y + Math.sin(a) * r; skyStrike(x, y, R, 1.2, 15 * R, 1.3); }); } },
];
const SKILL_LIST = [
  // 짧은검: 빠르고 치고 빠지기
  { id: 'st_shadow', w: 'stab', tier: 3, role: '딜', name: '그림자 걸음', cd: 6, d: R => `조준한 적 뒤로 순간이동해 찌르기 (${Math.round(250 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(7); if (!e) return '대상이 없어요';
      const a = Math.atan2(e.y - p.y, e.x - p.x), tx = e.x + Math.cos(a) * (e.r + .6), ty = e.y + Math.sin(a) * (e.r + .6);
      burst(p.x, p.y, 1, 12, [90, 76, 130]); dustRing(p.x, p.y, 6, .35, [90, 76, 130]); if (canStand(tx, ty, .4)) { p.x = tx; p.y = ty; } p.yaw = a + Math.PI; p.iframe = Math.max(p.iframe, .3);
      burst(p.x, p.y, 1, 12, [90, 76, 130]); startSwing(() => skillHit(e, 2.5 * R)); } },
  { id: 'st_smoke', w: 'stab', tier: 3, role: '탱', name: '연막', cd: 10, d: R => `${(3 * R).toFixed(1)}초 동안 주변 적의 공격이 50% 빗나감`,
    go: R => { G.player.smokeT = 3 * R; buffRing([170, 170, 180], 24); sound('puff'); } },
  { id: 'st_expose', w: 'stab', tier: 3, role: '디버프', name: '약점 노출', cd: 7, d: R => `대상이 받는 피해 +${Math.round(15 * R)}%, 5초`,
    go: R => { const e = aimFoe(3); startSwing(() => { const t = e && alive(e) ? e : foesCone(2, .8)[0]; if (t) { t.vulnT = 5; t.vulnK = .15 * R; skillHit(t, 1); } }); } },
  { id: 'st_trip', w: 'stab', tier: 3, role: '그로기', name: '발 걸기', cd: 5, d: R => `앞쪽 적 그로기 +${Math.round(15 * R)}, 일반 적 1초 기절`,
    go: R => startSwing(() => { for (const e of foesCone(1.9, .9)) skillHit(e, .8, 15 * R); }) },
  // 한손검: 균형
  { id: 'sl_dash', w: 'slash', tier: 3, role: '딜', name: '돌진 베기', cd: 5, d: R => `짧게 돌진하며 길 위의 적을 베기 (${Math.round(200 * R)}%)`,
    go: R => { startDash(3.6, { mult: 2 * R }); G.fx.push({ type: 'smear', kind: 'slash', x: G.player.x, y: G.player.y, yaw: G.player.yaw, dir: 1, reach: 2, t0: G.time, sweep: .12, W: .6, ramp: smearRamp() }); skSwing(); } },
  { id: 'sl_taunt', w: 'slash', tier: 3, role: '탱', name: '도발', cd: 9, d: R => `주변 적을 끌어들이고 ${(3 * R).toFixed(1)}초 동안 받는 피해 −20%`,
    go: R => { const p = G.player; for (const e of foesNear(p.x, p.y, 6.5)) { wake(e); if (e.type !== 'boss') { const a = Math.atan2(p.y - e.y, p.x - e.x); e.vx += Math.cos(a) * 7; e.vy += Math.sin(a) * 7; } }
      p.drT = 3 * R; p.drK = .2; buffRing([255, 140, 110], 20); sound('growl'); } },
  { id: 'sl_disarm', w: 'slash', tier: 3, role: '디버프', name: '무장 해제 베기', cd: 7, d: R => `대상 공격력 −${Math.round(20 * R)}%, 5초 (120%)`,
    go: R => startSwing(() => { for (const e of foesCone(2.2, .9).slice(0, 2)) { e.weakT = 5; e.weakK = Math.min(.6, .2 * R); skillHit(e, 1.2); } }) },
  { id: 'sl_upper', w: 'slash', tier: 3, role: '그로기', name: '올려베기', cd: 6, d: R => `띄워서 1초 무력화, 그로기 +${Math.round(20 * R)} (130%)`,
    go: R => startSwing(() => { for (const e of foesCone(2.2, .9)) skillHit(e, 1.3, 20 * R); }) },
  // 양손검: 넓고 무겁게
  { id: 'cl_spin', w: 'cleave', tier: 3, role: '딜', name: '두 바퀴 베기', cd: 6, d: R => `두 번 돌며 주변 베기 (한 바퀴 ${Math.round(150 * R)}%)`,
    go: R => { const spin = () => { const p = G.player; G.fx.push({ type: 'spin', x: p.x, y: p.y, t0: G.time, ramp: smearRamp() }); skFx('area', p.x, p.y, .3, { r: 2.6 }); spinBody(.28); skSwing(1); for (const e of foesNear(p.x, p.y, 2.6)) skillHit(e, 1.5 * R); };
      spin(); later(.28, spin); G.player.iframe = Math.max(G.player.iframe, .2); } },
  { id: 'cl_brace', w: 'cleave', tier: 3, role: '탱', name: '버티기 자세', cd: 10, d: R => `${(2 * R).toFixed(1)}초 동안 밀리지 않고 받는 피해 −30%`,
    go: R => { const p = G.player; p.steadyT = 2 * R; p.drT = 2 * R; p.drK = .3; buffRing([230, 210, 160], 20); sound('thud'); } },
  { id: 'cl_break', w: 'cleave', tier: 3, role: '디버프', name: '갑옷 깨기', cd: 7, d: R => `앞쪽 적 방어 −30%·받는 피해 +${Math.round(10 * R)}%, 5초 (130%)`,
    go: R => startSwing(() => { for (const e of foesCone(2.4, .8)) { e.breakT = 5; e.vulnT = 5; e.vulnK = Math.max(e.vulnT > 0 ? e.vulnK || 0 : 0, .1 * R); skillHit(e, 1.3); } }) },
  { id: 'cl_shoulder', w: 'cleave', tier: 3, role: '그로기', name: '어깨 돌격', cd: 6, d: R => `들이받아 밀어내기, 그로기 +${Math.round(20 * R)}`,
    go: R => { startDash(2.6, { mult: .8, groggy: 20 * R, kb: 9 }); skSwing(1); } },
  // 둔기 (도끼도 여기에): 묵직하게 눌러 넘어뜨리기
  { id: 'sm_leap', w: 'smash', tier: 3, role: '딜', name: '돌진 망치', cd: 6, d: R => `달려들어 내려치기, 주변 ${Math.round(220 * R)}%`,
    go: R => { startDash(3.2, { noHit: true, T: .24, onEnd: () => { const p = G.player; shock(p.x + Math.cos(p.yaw) * .9, p.y + Math.sin(p.yaw) * .9, { slam: true }); G.shake = Math.max(G.shake, .3); sound('hit_smash');
      for (const e of foesNear(p.x + Math.cos(p.yaw) * .9, p.y + Math.sin(p.yaw) * .9, 2.2)) skillHit(e, 2.2 * R); } }); startSwing(null); } },
  { id: 'sm_iron', w: 'smash', tier: 3, role: '탱', name: '철갑 두르기', cd: 12, d: R => `5초 동안 방어도 +${Math.round(50 * R)}%`,
    go: R => { const p = G.player; p.armT = 5; p.armK = .5 * R; buffRing([180, 184, 196], 22); sound('shell'); } },
  { id: 'sm_bone', w: 'smash', tier: 3, role: '디버프', name: '뼈 울림', cd: 7, d: R => `대상 이동 −${Math.round(Math.min(70, 40 * R))}%, 3초 (120%)`,
    go: R => startSwing(() => { for (const e of foesCone(2.3, .8).slice(0, 2)) { e.slowT = 3; e.slowK = Math.min(.7, .4 * R); skillHit(e, 1.2); } }) },
  { id: 'sm_quake', w: 'smash', tier: 3, role: '그로기', name: '지진 강타', cd: 7, d: R => `앞쪽 부채꼴 그로기 +${Math.round(20 * R)} (120%)`,
    go: R => startSwing(() => { const p = G.player; for (let k = 1; k <= 3; k++) later(k * .07, () => shock(p.x + Math.cos(p.yaw) * k * 1.1, p.y + Math.sin(p.yaw) * k * 1.1, { slam: true, r: 3 }));
      G.shake = Math.max(G.shake, .25); for (const e of foesCone(3.4, .7)) skillHit(e, 1.2, 20 * R); }) },
  // 창: 거리를 재며 꿰뚫기
  { id: 'th_leap', w: 'thrust', tier: 3, role: '딜', name: '도약 찌르기', cd: 6, d: R => `뛰어들며 찌르기 (${Math.round(230 * R)}%)`,
    go: R => { startDash(4.2, { mult: 2.3 * R, T: .22 }); G.fx.push({ type: 'streak', kind: 'thrust', x: G.player.x, y: G.player.y, yaw: G.player.yaw, dir: 1, reach: 4.6, t0: G.time, sweep: .14, W: .5, ramp: smearRamp() }); skSwing(); } },
  { id: 'th_wall', w: 'thrust', tier: 3, role: '탱', name: '창벽', cd: 8, d: R => `${(1 + .2 * (R - 1) / .15).toFixed(1)}초 안에 맞으면 막고 반격 (${Math.round(200 * R)}%)`,
    go: R => { const p = G.player; p.wallT = 1 + .2 * (R - 1) / .15; p.wallK = 2 * R; buffRing([220, 220, 230], 14); sound('block'); } },
  { id: 'th_pull', w: 'thrust', tier: 3, role: '디버프', name: '끌어당기기', cd: 7, d: R => `대상을 끌어오고 ${Math.round(Math.min(70, 40 * R))}% 감속, 2초`,
    go: R => { const p = G.player, e = aimFoe(5.5); if (!e) return '대상이 없어요';
      G.zaps.push({ a: [p.x, p.y], b: [e.x, e.y], t: .2, col: [230, 220, 190] });
      if (e.type !== 'boss') { const a = Math.atan2(e.y - p.y, e.x - p.x), want = 1.2 + e.r; moveBy(e, p.x + Math.cos(a) * want - e.x, p.y + Math.sin(a) * want - e.y, e.r); }
      e.slowT = 2; e.slowK = Math.min(.7, .4 * R); skillHit(e, .8); sound('draw'); } },
  { id: 'th_shaft', w: 'thrust', tier: 3, role: '그로기', name: '자루 휘두르기', cd: 5, d: R => `넓게 휘둘러 그로기 +${Math.round(20 * R)} (130%)`,
    go: R => { const p = G.player; G.fx.push({ type: 'smear', kind: 'cleave', x: p.x, y: p.y, yaw: p.yaw, dir: p.atkDir, reach: 2.6, t0: G.time, sweep: .14, W: .72, ramp: smearRamp() }); skSwing(1); skFx('area', p.x + Math.cos(p.yaw) * 1.2, p.y + Math.sin(p.yaw) * 1.2, .2, { r: 2.2 });
      for (const e of foesCone(2.6, 1.6)) skillHit(e, 1.3, 20 * R); } },
  // 활: 멀리서 차근차근
  { id: 'bw_multi', w: 'shoot', tier: 3, role: '딜', name: '다중 사격', cd: 5, d: R => `부채꼴로 화살 5발 (한 발 ${Math.round(110 * R)}%)`,
    go: R => { const p = G.player; for (let k = -2; k <= 2; k++) fireArrow(p.yaw + k * .17, { mult: 1.1 * R }); sound('bow'); G.fx.push({ type: 'twang', x: p.x + Math.cos(p.yaw) * .4, y: p.y + Math.sin(p.yaw) * .4, yaw: p.yaw, t0: G.time }); } },
  { id: 'bw_back', w: 'shoot', tier: 3, role: '탱', name: '물러서며 쏘기', cd: 6, d: R => `뒤로 뛰며 한 발 (${Math.round(150 * R)}%)`,
    go: R => { const p = G.player; startDash(3, { back: true, noHit: true, T: .22 }); fireArrow(p.yaw, { mult: 1.5 * R }); sound('bow'); } },
  { id: 'bw_trap', w: 'shoot', tier: 3, role: '디버프', name: '덫 설치', cd: 8, d: R => `밟으면 ${(2 * R).toFixed(1)}초 속박 (12초 동안 놓여 있음)`,
    go: R => { const p = G.player, d = 2.2, tx = p.x + Math.cos(p.yaw) * d, ty = p.y + Math.sin(p.yaw) * d; G.traps.push({ x: canStand(tx, ty, .3) ? tx : p.x, y: canStand(tx, ty, .3) ? ty : p.y, t: 12, R }); const tr = G.traps[G.traps.length - 1]; pfx('heavy-landing', tr.x, tr.y, { r: .45, life: .6 }); sound('equip'); } },
  { id: 'bw_kb', w: 'shoot', tier: 3, role: '그로기', name: '넉백 화살', cd: 6, d: R => `맞은 적을 밀쳐내고 그로기 +${Math.round(15 * R)} (120%)`,
    go: R => { fireArrow(G.player.yaw, { mult: 1.2, groggy: 15 * R, kb: 10, big: true }); } },
  // 방패: C 슬롯
  { id: 'sh_throw', w: 'shield', tier: 3, role: '딜', name: '방패 던지기', cd: 7, d: R => `적 3명에게 튕기는 방패 (${Math.round(150 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(7) || foesNear(p.x, p.y, 7)[0]; if (!e) return '대상이 없어요'; G.discs.push({ x: p.x, y: p.y, z: 1, tgt: e, left: 3, mult: 1.5 * R, hit: new Set(), back: false, spin: 0 }); throwBody('shield'); skSwing(); } },
  { id: 'sh_raise', w: 'shield', tier: 3, role: '탱', name: '방패 올리기', cd: 8, d: R => `${(2.5 * R).toFixed(1)}초 동안 앞쪽에서 오는 피해 −60%`,
    go: R => { const p = G.player; p.guardT = 2.5 * R; buffRing([200, 200, 210], 12); sound('block'); } },
  { id: 'sh_shout', w: 'shield', tier: 3, role: '디버프', name: '도발 외침', cd: 10, d: R => `주변 적 공격력 −${Math.round(15 * R)}%, 5초`,
    go: R => { const p = G.player; for (const e of foesNear(p.x, p.y, 6)) { wake(e); e.weakT = 5; e.weakK = Math.max(e.weakT > 0 ? e.weakK || 0 : 0, .15 * R); } buffRing([255, 180, 120], 24); sound('growl'); } },
  { id: 'sh_bash', w: 'shield', tier: 3, role: '그로기', name: '방패 밀치기', cd: 6, d: R => `앞쪽 적을 밀쳐내고 그로기 +${Math.round(20 * R)}`,
    go: R => { const p = G.player; shock(p.x + Math.cos(p.yaw) * 1, p.y + Math.sin(p.yaw) * 1, { r: 1.7, col: [200, 214, 236], dust: 4 }); sound('hit_fist');
      for (const e of foesCone(1.9, 1)) { skillHit(e, .8, 20 * R); shove(e, 10); } } },
  /* --- 숙련도 6 (Q) and 10 (E) --- */
  // 짧은검
  { id: 'st_whirl', w: 'stab', tier: 6, role: '딜', name: '그림자 연무', cd: 7, d: R => `누르고 있는 동안 가까운 적 뒤로 차례차례 순간이동하며 베기 (한 번 ${Math.round(90 * R)}%, 최대 2.5초)`,
    go: R => { startChan('mist', R, 2.5); } },
  { id: 'st_parry', w: 'stab', tier: 6, role: '탱', name: '흘려보내기', cd: 6, d: R => `${R.toFixed(1)}초 안에 근접 공격을 받으면 피하고 반격 (${Math.round(180 * R)}%)`,
    go: R => { const p = G.player; p.wallT = R; p.wallK = 1.8 * R; buffRing([150, 130, 200], 12); sound('block'); } },
  { id: 'st_bleed', w: 'stab', tier: 6, role: '디버프', name: '출혈 베기', cd: 6, d: R => `앞쪽 적 2명에게 5초 동안 출혈 (초당 무기 피해의 ${Math.round(35 * R)}%)`,
    go: R => startSwing(() => { for (const e of foesCone(2, .9).slice(0, 2)) { bleed(e, 5, avgHit() * .35 * R); skillHit(e, 1); } }) },
  { id: 'st_vital', w: 'stab', tier: 6, role: '그로기', name: '급소 찌르기', cd: 6, d: R => `대상 하나 그로기 +${Math.round(25 * R)} (120%)`,
    go: R => { const e = aimFoe(2.6); startSwing(() => { const t = e && alive(e) ? e : foesCone(2, .8)[0]; if (t) skillHit(t, 1.2, 25 * R); }); } },
  { id: 'st_dance', w: 'stab', tier: 10, role: '딜', name: '칼춤', cd: 8, d: R => `3초 동안 움직이며 주변을 저절로 베기 (한 번 ${Math.round(60 * R)}%)`,
    go: R => { const p = G.player; p.danceT = 3; p.danceK = .6 * R; p.danceTick = 0; skSwing(); } },
  { id: 'st_veil', w: 'stab', tier: 10, role: '탱', name: '그림자 장막', cd: 10, d: R => `${(3 * R).toFixed(1)}초 동안 숨어서 적이 노리지 못함`,
    go: R => { const p = G.player; p.veilT = 3 * R; burst(p.x, p.y, 1, 20, [70, 60, 110]); sound('puff'); } },
  { id: 'st_knives', w: 'stab', tier: 10, role: '디버프', name: '단검 투척', cd: 6, d: R => `부채꼴로 단검 3개, 맞으면 3초 동안 이동 −30% (한 개 ${Math.round(90 * R)}%)`,
    go: R => { const p = G.player; throwBody(); for (let k = -1; k <= 1; k++) fireArrow(p.yaw + k * .22, { mult: .9 * R, range: 8, knife: true, onHit: e => { e.slowT = 3; e.slowK = Math.max(e.slowK || 0, .3); } }); skSwing(); } },
  { id: 'st_frenzy', w: 'stab', tier: 10, role: '그로기', name: '난도질', cd: 7, d: R => `5번 연달아 찌르기, 마지막에 그로기 +${Math.round(30 * R)} (한 번 ${Math.round(50 * R)}%)`,
    go: R => { startSwing(null); for (let k = 0; k < 5; k++) later(k * .1, () => { const p = G.player; p.atkDir *= -1; smearFx('stab', 1.9, .5); skSwing(); for (const e of foesCone(1.9, .9)) skillHit(e, .5 * R, k === 4 ? 30 * R : 0); }); } },
  // 한손검
  { id: 'sl_gale', w: 'slash', tier: 6, role: '딜', name: '질풍 베기', cd: 7, d: R => `앞으로 3번 돌진하며 베기 (한 번 ${Math.round(110 * R)}%)`,
    go: R => { for (let k = 0; k < 3; k++) later(k * .24, () => { startDash(2.4, { mult: 1.1 * R }); smearFx('slash', 2, .6); skSwing(); }); } },
  { id: 'sl_counter', w: 'slash', tier: 6, role: '탱', name: '반격 자세', cd: 5, d: R => `${(.6 * R).toFixed(1)}초 안에 맞으면 막고 반격 (${Math.round(250 * R)}%)`,
    go: R => { const p = G.player; p.wallT = .6 * R; p.wallK = 2.5 * R; buffRing([220, 220, 240], 12); sound('block'); } },
  { id: 'sl_gap', w: 'slash', tier: 6, role: '디버프', name: '갑옷 틈 찌르기', cd: 6, d: R => `대상 방어도 −${Math.round(20 * R)}%, 6초 (110%)`,
    go: R => { const e = aimFoe(2.6); startSwing(() => { const t = e && alive(e) ? e : foesCone(2.2, .8)[0]; if (t) { armorDown(t, 6, .2 * R); skillHit(t, 1.1); } }); } },
  { id: 'sl_pommel', w: 'slash', tier: 6, role: '그로기', name: '자루 치기', cd: 6, d: R => `앞쪽 적 2명 그로기 +${Math.round(30 * R)} (90%)`,
    go: R => startSwing(() => { for (const e of foesCone(1.8, .9).slice(0, 2)) skillHit(e, .9, 30 * R); sound('hit_fist'); }) },
  { id: 'sl_cross', w: 'slash', tier: 10, role: '딜', name: '십자 베기', cd: 7, d: R => `X자로 두 번 베기 (한 번 ${Math.round(160 * R)}%)`,
    go: R => { const cut = (s) => { const p = G.player; G.fx.push({ type: 'smear', kind: 'slash', x: p.x, y: p.y, yaw: p.yaw + s * .35, dir: s, reach: 2.6, t0: G.time, sweep: .12, W: .7, ramp: smearRamp() }); skSwing(); for (const e of foesCone(2.6, .9)) skillHit(e, 1.6 * R); };
      startSwing(() => cut(1)); later(.14, () => cut(-1)); } },
  { id: 'sl_vow', w: 'slash', tier: 10, role: '탱', name: '수호의 맹세', cd: 12, d: R => `6초 동안 최대 체력 ${Math.round(15 * R)}% 보호막`,
    go: R => { const p = G.player; p.barrier = ST.maxHp * .15 * R; p.barrierT = 6; buffRing([255, 230, 150], 22); sound('level'); } },
  { id: 'sl_judge', w: 'slash', tier: 10, role: '디버프', name: '심판 표식', cd: 8, d: R => `대상이 받는 치명타 피해 +${Math.round(30 * R)}%, 8초`,
    go: R => { const e = aimFoe(4); startSwing(() => { const t = e && alive(e) ? e : foesCone(2.2, .8)[0]; if (t) { t.judgeT = 8; t.judgeK = .6 * R; skillHit(t, 1); G.fx.push({ type: 'star', x: t.x, y: t.y, z: 1.6, t0: G.time }); } }); } },
  { id: 'sl_round', w: 'slash', tier: 10, role: '그로기', name: '회전 베기', cd: 6, d: R => `주변 적 모두 그로기 +${Math.round(15 * R)} (100%)`,
    go: R => { spinFx(); skSwing(); for (const e of foesNear(G.player.x, G.player.y, 2.4)) skillHit(e, 1, 15 * R); } },
  // 양손검
  { id: 'cl_charge', w: 'cleave', tier: 6, role: '딜', name: '모아베기', cd: 6, d: R => `Q를 누르고 있다 떼면 베기, 오래 모을수록 강함 (최대 ${Math.round(300 * R)}%)`,
    go: R => { const p = G.player; p.charge = { t: 0, R, key: G.castKey || 'q' }; sound('draw'); } },
  { id: 'cl_plant', w: 'cleave', tier: 6, role: '탱', name: '검 꽂기', cd: 9, d: R => `주변 적 3초 둔화, ${(3 * R).toFixed(1)}초 동안 받는 피해 −20%`,
    go: R => { const p = G.player; addField(p.x, p.y, 2.8, 3, { slowK: .4, col: [230, 210, 160] }); p.drT = 3 * R; p.drK = .2; G.shake = Math.max(G.shake, .25); shock(p.x, p.y, { slam: true }); sound('thud'); } },
  { id: 'cl_cry', w: 'cleave', tier: 6, role: '디버프', name: '전장의 함성', cd: 10, d: R => `주변 적 ${(2 * R).toFixed(1)}초 공포 (보스는 공격력 −20%)`,
    go: R => { const p = G.player; for (const e of foesNear(p.x, p.y, 5)) { wake(e); if (e.type === 'boss') { e.weakT = 2 * R; e.weakK = Math.max(e.weakK || 0, .2); } else e.fearT = 2 * R * (e.type === 'elite' ? .5 : 1); } buffRing([255, 120, 90], 26); G.shake = Math.max(G.shake, .2); sound('growl'); } },
  { id: 'cl_leap', w: 'cleave', tier: 6, role: '그로기', name: '도약 내려베기', cd: 7, d: R => `뛰어올라 내려베기, 착지 주변 그로기 +${Math.round(35 * R)} (140%)`,
    go: R => { startSwing(null); startDash(3.4, { noHit: true, T: .3, onEnd: () => { const p = G.player, x = p.x + Math.cos(p.yaw) * .8, y = p.y + Math.sin(p.yaw) * .8; shock(x, y, { slam: true }); G.shake = Math.max(G.shake, .35); skSwing(1);
      for (const e of foesNear(x, y, 2.2)) skillHit(e, 1.4, 35 * R); } }); } },
  { id: 'cl_giant', w: 'cleave', tier: 10, role: '딜', name: '거인 베기', cd: 8, d: R => `한 방 ${Math.round(260 * R)}%, 정예와 보스에게는 1.5배`,
    go: R => startSwing(() => { G.shake = Math.max(G.shake, .3); for (const e of foesCone(2.6, .8)) skillHit(e, 2.6 * R * (e.type === 'elite' || e.type === 'boss' ? 1.5 : 1)); }) },
  { id: 'cl_blood', w: 'cleave', tier: 10, role: '탱', name: '광전사의 피', cd: 14, d: R => `8초 동안 준 피해의 ${Math.round(10 * R)}%만큼 체력 회복`,
    go: R => { const p = G.player; p.leechT = 8; p.leechK = .1 * R; buffRing([220, 60, 60], 22); sound('growl'); } },
  { id: 'cl_dread', w: 'cleave', tier: 10, role: '디버프', name: '위압', cd: 10, d: R => `주변 적 공격 속도 −${Math.round(Math.min(60, 25 * R))}%, 6초`,
    go: R => { const p = G.player; for (const e of foesNear(p.x, p.y, 5.5)) { wake(e); e.atkSlowT = 6; e.atkSlowK = Math.min(.6, .25 * R); } buffRing([150, 90, 200], 24); sound('growl'); } },
  { id: 'cl_stomp', w: 'cleave', tier: 10, role: '그로기', name: '대지 찍기', cd: 8, d: R => `주변 원형 그로기 +${Math.round(25 * R)} (110%)`,
    go: R => startSwing(() => { const p = G.player; for (let k = 0; k < 3; k++) later(k * .08, () => shock(p.x, p.y, { slam: true, r: 3 })); G.shake = Math.max(G.shake, .35); sound('hit_smash'); for (const e of foesNear(p.x, p.y, 2.8)) skillHit(e, 1.1, 25 * R); }) },
  // 둔기
  { id: 'sm_whirl', w: 'smash', tier: 6, role: '딜', name: '철퇴 윈드휠', cd: 7, d: R => `누르고 있는 동안 철퇴를 돌리며 움직이고 주변을 계속 강타 (0.3초마다 ${Math.round(55 * R)}%, 최대 4초, 마나를 계속 씀)`,
    go: R => { startChan('whirl', R, 4); } },
  { id: 'sm_shock', w: 'smash', tier: 6, role: '탱', name: '충격 고리', cd: 8, d: R => `주변 적을 밀어내고 ${(2 * R).toFixed(1)}초 동안 받는 피해 −20%`,
    go: R => { const p = G.player; for (const e of foesNear(p.x, p.y, 3)) { wake(e); shove(e, 11); } p.drT = 2 * R; p.drK = .2; buffRing([200, 200, 210], 26); G.shake = Math.max(G.shake, .25); sound('hit_smash'); } },
  { id: 'sm_dent', w: 'smash', tier: 6, role: '디버프', name: '갑옷 찌그러뜨리기', cd: 5, d: R => `대상 방어도 −${Math.round(25 * R)}%, 8초, 2번까지 쌓임 (110%)`,
    go: R => startSwing(() => { for (const e of foesCone(2.3, .8).slice(0, 2)) { e.dentN = Math.min(2, (e.breakT > 0 ? e.dentN || 0 : 0) + 1); armorDown(e, 8, .25 * R * e.dentN); skillHit(e, 1.1); } }) },
  { id: 'sm_stun', w: 'smash', tier: 6, role: '그로기', name: '기절 일격', cd: 6, d: R => `그로기 +${Math.round(30 * R)}, 일반 적 1.5초 기절 (120%)`,
    go: R => { const e = aimFoe(2.6); startSwing(() => { const t = e && alive(e) ? e : foesCone(2.2, .8)[0]; if (t) { skillHit(t, 1.2, 30 * R); stunFoe(t, 1.5); } }); } },
  { id: 'sm_hammer', w: 'smash', tier: 10, role: '딜', name: '되돌아오는 망치', cd: 7, d: R => `망치를 던지고, 돌아올 때 한 번 더 (한 번 ${Math.round(150 * R)}%)`,
    go: R => { const p = G.player; G.hammers.push({ x: p.x, y: p.y, dx: Math.cos(p.yaw), dy: Math.sin(p.yaw), d: 0, max: 6, back: false, hitA: new Set(), hitB: new Set(), mult: 1.5 * R, spin: 0 }); throwBody('main'); skSwing(); } },
  { id: 'sm_forge', w: 'smash', tier: 10, role: '탱', name: '대장장이의 인내', cd: 10, d: R => `4초 동안 받은 피해의 ${Math.round(30 * R)}%를 다음 공격에 더함 · 그동안 피해 −15%`,
    go: R => { const p = G.player; p.storeT = 4; p.storeK = .3 * R; p.stored = 0; p.drT = 4; p.drK = .15; buffRing([255, 160, 70], 20); sound('shell'); } },
  { id: 'sm_quakezone', w: 'smash', tier: 10, role: '디버프', name: '진동 지대', cd: 9, d: R => `5초 동안 앞쪽 범위 이동 −${Math.round(Math.min(70, 30 * R))}%, 공격 속도 −${Math.round(Math.min(50, 20 * R))}%`,
    go: R => startSwing(() => { const p = G.player, x = p.x + Math.cos(p.yaw) * 2.5, y = p.y + Math.sin(p.yaw) * 2.5; addField(x, y, 2.6, 5, { slowK: Math.min(.7, .3 * R), atkSlowK: Math.min(.5, .2 * R), col: [240, 210, 150], quake: true }); G.shake = Math.max(G.shake, .3); sound('hit_smash'); }) },
  { id: 'sm_pound', w: 'smash', tier: 10, role: '그로기', name: '망치질', cd: 8, d: R => `다음 기본 공격 3번의 그로기 ${(1 + R).toFixed(1)}배, 일반 적은 잠깐 기절`,
    go: R => { const p = G.player; p.emp = { n: 3, k: 0, g: 1 + R }; buffRing([255, 210, 90], 16); sound('shell'); } },
  // 창
  { id: 'th_flurry', w: 'thrust', tier: 6, role: '딜', name: '연속 찌르기', cd: 5, d: R => `앞으로 4번 찌르기 (한 번 ${Math.round(70 * R)}%)`,
    go: R => { startSwing(null); for (let k = 0; k < 4; k++) later(k * .1, () => { const p = G.player; G.fx.push({ type: 'streak', kind: 'thrust', x: p.x, y: p.y, yaw: p.yaw + (Math.random() - .5) * .12, dir: 1, reach: 3, t0: G.time, sweep: .1, W: .45, ramp: smearRamp() }); skSwing(); for (const e of foesLine(3.2, .7)) skillHit(e, .7 * R); }); } },
  { id: 'th_sweep', w: 'thrust', tier: 6, role: '탱', name: '휩쓸기', cd: 7, d: R => `주변을 밀쳐내고 ${(2 * R).toFixed(1)}초 동안 받는 피해 −20% (60%)`,
    go: R => { const p = G.player; spinFx(); skSwing(1); for (const e of foesNear(p.x, p.y, 2.8)) { skillHit(e, .6); shove(e, 10); } p.drT = 2 * R; p.drK = .2; } },
  { id: 'th_leg', w: 'thrust', tier: 6, role: '디버프', name: '다리 찌르기', cd: 6, d: R => `대상 이동 −${Math.round(Math.min(70, 40 * R))}%, 4초 (100%)`,
    go: R => { G.fx.push({ type: 'streak', kind: 'thrust', x: G.player.x, y: G.player.y, yaw: G.player.yaw, dir: 1, reach: 3, t0: G.time, sweep: .12, W: .45, ramp: smearRamp() }); skSwing();
      const t = aimFoe(3.2) || foesLine(3.2, .8)[0]; if (t) { t.slowT = 4; t.slowK = Math.min(.7, .4 * R); skillHit(t, 1); } } },
  { id: 'th_vault', w: 'thrust', tier: 6, role: '그로기', name: '장대 뛰기', cd: 7, d: R => `뛰어올라 착지 주변 그로기 +${Math.round(30 * R)} (120%)`,
    go: R => { startDash(4, { noHit: true, T: .32, onEnd: () => { const p = G.player; shock(p.x, p.y, { slam: true }); G.shake = Math.max(G.shake, .3); skSwing(1); for (const e of foesNear(p.x, p.y, 2)) skillHit(e, 1.2, 30 * R); } }); } },
  { id: 'th_javelin', w: 'thrust', tier: 10, role: '딜', name: '번개 줄기', cd: 7, d: R => `누르고 있는 동안 창끝에서 번개가 앞쪽 적에게 튀고, 3명까지 옮겨 붙음 (0.22초마다 ${Math.round(45 * R)}%, 최대 3초)`,
    go: R => { startChan('chain', R, 3); } },
  { id: 'th_twirl', w: 'thrust', tier: 10, role: '탱', name: '회오리 창', cd: 9, d: R => `${(2 * R).toFixed(1)}초 동안 창을 돌려 날아오는 것을 막고 주변 타격`,
    go: R => { const p = G.player; p.spinGuardT = 2 * R; p.spinTick = 0; p.spinK = .5 * R; skSwing(); } },
  { id: 'th_skewer', w: 'thrust', tier: 10, role: '디버프', name: '꿰뚫기', cd: 7, d: R => `일직선 적 모두 5초 출혈 (초당 무기 피해의 ${Math.round(35 * R)}%) (120%)`,
    go: R => { const p = G.player; G.fx.push({ type: 'streak', kind: 'thrust', x: p.x, y: p.y, yaw: p.yaw, dir: 1, reach: 4.6, t0: G.time, sweep: .14, W: .55, ramp: smearRamp() }); sound('hit_stab');
      for (const e of foesLine(4.6, .7)) { bleed(e, 5, avgHit() * .35 * R); skillHit(e, 1.2); } } },
  { id: 'th_stake', w: 'thrust', tier: 10, role: '그로기', name: '말뚝 박기', cd: 7, d: R => `세게 밀쳐내기, 벽에 박히면 그로기 +${Math.round(50 * R)} (아니면 +${Math.round(25 * R)})`,
    go: R => { G.fx.push({ type: 'streak', kind: 'thrust', x: G.player.x, y: G.player.y, yaw: G.player.yaw, dir: 1, reach: 3, t0: G.time, sweep: .12, W: .55, ramp: smearRamp() }); sound('hit_stab');
      const t = aimFoe(3) || foesLine(3, .8)[0]; if (!t) return; skillHit(t, 1.2); shove(t, 16); t.stakeT = .35; t.stakeR = R; } },
  // 활
  { id: 'bw_pierce', w: 'shoot', tier: 6, role: '딜', name: '관통 화살', cd: 5, d: R => `일직선으로 꿰뚫는 화살 (${Math.round(180 * R)}%)`,
    go: R => { fireArrow(G.player.yaw, { mult: 1.8 * R, pierce: true, hit: new Set(), range: 12, big: true, streak: true }); } },
  { id: 'bw_smoke', w: 'shoot', tier: 6, role: '탱', name: '연막 화살', cd: 9, d: R => `맞은 자리에 연기, ${(4 * R).toFixed(1)}초 동안 안의 적 공격 50% 빗나감`,
    go: R => { fireArrow(G.player.yaw, { mult: .6, range: 7, burst: (x, y) => addField(x, y, 2.4, 4 * R, { miss: true, col: [170, 170, 180], smoke: true }) }); sound('bow'); } },
  { id: 'bw_mark', w: 'shoot', tier: 6, role: '디버프', name: '표적 지정', cd: 6, d: R => `맞은 적이 받는 피해 +${Math.round(20 * R)}%, 6초`,
    go: R => { fireArrow(G.player.yaw, { mult: 1, onHit: e => { e.vulnT = 6; e.vulnK = Math.max(e.vulnK || 0, .2 * R); G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1.6, t0: G.time }); } }); } },
  { id: 'bw_heavy', w: 'shoot', tier: 6, role: '그로기', name: '무거운 화살', cd: 7, d: R => `0.5초 당겨 쏘기, 그로기 +${Math.round(30 * R)} (200%)`,
    go: R => { const p = G.player; p.aimT = p.aimT0 = .5; sound('draw'); later(.5, () => { fireArrow(p.yaw, { mult: 2, groggy: 30 * R, kb: 6, big: true, speed: 26 }); sound('sk_heavyshot', sndGain('sk_heavyshot', -22)); G.shake = Math.max(G.shake, .1); }); } },
  { id: 'bw_snipe', w: 'shoot', tier: 10, role: '딜', name: '모아쏘기', cd: 7, d: R => `누르고 있다 떼면 발사, 오래 모을수록 세고 끝까지 모으면 꿰뚫음 (${Math.round(150 * R)}%~${Math.round(450 * R)}%)`,
    go: R => { startChan('draw', R, 1.6); } },
  { id: 'bw_leap', w: 'shoot', tier: 10, role: '탱', name: '후퇴 도약', cd: 8, d: R => `크게 뒤로 뛰고 착지한 자리 3초 감속 지대 (이동 −${Math.round(Math.min(70, 40 * R))}%)`,
    go: R => { startDash(5, { back: true, noHit: true, T: .3, onEnd: () => { const p = G.player; addField(p.x, p.y, 2.4, 3, { slowK: Math.min(.7, .4 * R), col: [140, 200, 160] }); } }); } },
  { id: 'bw_rain', w: 'shoot', tier: 10, role: '디버프', name: '화살비', cd: 9, d: R => `조준한 곳에 5초 화살비, 이동 −${Math.round(Math.min(70, 30 * R))}%, 조금씩 피해`,
    go: R => { const p = G.player, e = aimFoe(8), x = e ? e.x : p.x + Math.cos(p.yaw) * 4, y = e ? e.y : p.y + Math.sin(p.yaw) * 4; addField(x, y, 2.4, 5, { slowK: Math.min(.7, .3 * R), dps: avgHit() * .3 * R, col: [236, 226, 200], rain: true }); sound('bow'); } },
  { id: 'bw_seek', w: 'shoot', tier: 10, role: '그로기', name: '유도 화살', cd: 8, d: R => `따라가는 화살 5발, 한 발마다 그로기 +${Math.round(8 * R)} (한 발 ${Math.round(60 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(9) || foesNear(p.x, p.y, 9)[0]; if (!e) return '대상이 없어요'; for (let k = 0; k < 5; k++) later(k * .08, () => { fireArrow(p.yaw + (k - 2) * .35, { mult: .6 * R, groggy: 8 * R, home: e, range: 12, noFall: true }); sound('bow'); }); } },
  // 방패
  { id: 'sh_riposte', w: 'shield', tier: 6, role: '딜', name: '받아치기', cd: 6, d: R => `2초 동안 방패를 들고, 그사이 맞거나 막으면 다음 공격 +${Math.round(100 * R)}%`,
    go: R => { const p = G.player; p.ripT = 2; p.ripK = R; p.guardT = Math.max(p.guardT || 0, 2); buffRing([255, 200, 120], 12); sound('block'); } },
  { id: 'sh_barrier', w: 'shield', tier: 6, role: '탱', name: '보호막', cd: 12, d: R => `6초 동안 최대 체력 ${Math.round(20 * R)}% 보호막`,
    go: R => { const p = G.player; p.barrier = ST.maxHp * .2 * R; p.barrierT = 6; buffRing([150, 210, 255], 22); sound('level'); } },
  { id: 'sh_blind', w: 'shield', tier: 6, role: '디버프', name: '눈부신 방패', cd: 8, d: R => `앞쪽 적 ${(2 * R).toFixed(1)}초 실명 (공격이 모두 빗나감)`,
    go: R => { const p = G.player; burst(p.x + Math.cos(p.yaw) * .8, p.y + Math.sin(p.yaw) * .8, 1.1, 24, [255, 250, 220]); sound('crit'); for (const e of foesCone(3.2, .9)) { wake(e); e.blindT = 2 * R * (e.type === 'boss' ? .5 : 1); } } },
  { id: 'sh_charge', w: 'shield', tier: 6, role: '그로기', name: '전진 방벽', cd: 8, d: R => `누르고 있는 동안 방패를 앞세워 밀고 나감: 앞쪽 피해 −60%, 부딪힌 적 밀쳐내기와 그로기 +${Math.round(8 * R)} (0.3초마다, 최대 3초)`,
    go: R => { startChan('wall', R, 3); } },
  { id: 'sh_reflect', w: 'shield', tier: 10, role: '딜', name: '반사 자세', cd: 8, d: R => `${(2 * R).toFixed(1)}초 동안 날아오는 것을 되돌려 보냄 (${Math.round(150 * R)}%)`,
    go: R => { const p = G.player; p.reflectT = 2 * R; p.reflectK = 1.5 * R; p.guardT = Math.max(p.guardT || 0, 2 * R); buffRing([220, 240, 255], 14); sound('block'); } },
  { id: 'sh_anchor', w: 'shield', tier: 10, role: '탱', name: '대지 고정', cd: 12, d: R => `${(4 * R).toFixed(1)}초 동안 밀리지 않고 받는 피해 −30%`,
    go: R => { const p = G.player; p.steadyT = 4 * R; p.drT = 4 * R; p.drK = .3; buffRing([200, 180, 140], 22); G.shake = Math.max(G.shake, .15); sound('thud'); } },
  { id: 'sh_smite', w: 'shield', tier: 10, role: '디버프', name: '방패 강타', cd: 7, d: R => `대상 방어도 −${Math.round(30 * R)}%, 6초 (100%)`,
    go: R => { const p = G.player; shock(p.x + Math.cos(p.yaw), p.y + Math.sin(p.yaw), { r: 1.7, col: [200, 214, 236], dust: 4 }); sound('hit_fist'); const t = aimFoe(2.2) || foesCone(2, 1)[0]; if (t) { armorDown(t, 6, .3 * R); skillHit(t, 1); } } },
  { id: 'sh_slam', w: 'shield', tier: 10, role: '그로기', name: '방패 내려찍기', cd: 7, d: R => `앞쪽 적 그로기 +${Math.round(35 * R)} (100%)`,
    go: R => startSwing(() => { const p = G.player, x = p.x + Math.cos(p.yaw), y = p.y + Math.sin(p.yaw); shock(x, y, { slam: true }); G.shake = Math.max(G.shake, .3); sound('hit_smash'); for (const e of foesNear(x, y, 1.8)) skillHit(e, 1, 35 * R); }) },
  // ===== 숙련도 15: 패시브 (그 무기를 들고 있을 때 늘 켜짐, 단계에서 하나만) =====
  { id: 'st_p_back', w: 'stab', tier: 15, role: '딜', passive: true, name: '급소', cd: 0, d: R => `적의 등 뒤에서 치면 치명타 확률 +${Math.round(20 * R)}%p` },
  { id: 'st_p_nimble', w: 'stab', tier: 15, role: '탱', passive: true, name: '날렵함', cd: 0, d: R => `구르기 재사용 −30%, 구른 뒤 0.5초 동안 받는 피해 −${Math.round(Math.min(80, 50 * R))}%` },
  { id: 'st_p_blood', w: 'stab', tier: 15, role: '디버프', passive: true, name: '피의 맛', cd: 0, d: R => `출혈 중인 적에게 주는 피해 +${Math.round(15 * R)}%` },
  { id: 'st_p_nerve', w: 'stab', tier: 15, role: '그로기', passive: true, name: '신경 찌르기', cd: 0, d: R => `모든 공격의 그로기 +${Math.round(20 * R)}%` },
  { id: 'sl_p_rhythm', w: 'slash', tier: 15, role: '딜', passive: true, name: '기사의 리듬', cd: 0, d: R => `3번 연속 적중하면 다음 타격 피해 +${Math.round(50 * R)}%` },
  { id: 'sl_p_mate', w: 'slash', tier: 15, role: '탱', passive: true, name: '방패의 벗', cd: 0, d: R => `방패를 들면 받는 피해 −${Math.round(10 * R)}%, 막기 +${Math.round(5 * R)}%p` },
  { id: 'sl_p_read', w: 'slash', tier: 15, role: '디버프', passive: true, name: '약점 간파', cd: 0, d: R => `약화가 걸린 적에게 주는 피해 +${Math.round(20 * R)}%` },
  { id: 'sl_p_combo', w: 'slash', tier: 15, role: '그로기', passive: true, name: '연계술', cd: 0, d: R => `3번 연속 적중할 때마다 그로기 +${Math.round(10 * R)} 추가` },
  { id: 'cl_p_hunger', w: 'cleave', tier: 15, role: '딜', passive: true, name: '피의 굶주림', cd: 0, d: R => `적을 쓰러뜨리면 3초 동안 공격 속도 +${Math.round(20 * R)}%` },
  { id: 'cl_p_endure', w: 'cleave', tier: 15, role: '탱', passive: true, name: '버티는 몸', cd: 0, d: R => `체력이 30% 이하일 때 받는 피해 −${Math.round(Math.min(60, 25 * R))}%` },
  { id: 'cl_p_wound', w: 'cleave', tier: 15, role: '디버프', passive: true, name: '상처 벌리기', cd: 0, d: R => `약화가 걸린 적에게 치명타 확률 +${Math.round(15 * R)}%p` },
  { id: 'cl_p_weight', w: 'cleave', tier: 15, role: '그로기', passive: true, name: '묵직함', cd: 0, d: R => `밀쳐내기 +${Math.round(50 * R)}%, 그로기 +${Math.round(20 * R)}%` },
  { id: 'sm_p_bone', w: 'smash', tier: 15, role: '딜', passive: true, name: '뼈 부수기', cd: 0, d: R => `기절하거나 그로기인 적에게 주는 피해 +${Math.round(40 * R)}%` },
  { id: 'sm_p_plate', w: 'smash', tier: 15, role: '탱', passive: true, name: '철갑', cd: 0, d: R => `방어도 +${Math.round(30 * R)}%` },
  { id: 'sm_p_after', w: 'smash', tier: 15, role: '디버프', passive: true, name: '여진', cd: 0, d: R => `내가 기절시킨 적의 기절이 끝날 때 충격파, 주변 적 3초 이동 −${Math.round(Math.min(70, 40 * R))}%` },
  { id: 'sm_p_heavy', w: 'smash', tier: 15, role: '그로기', passive: true, name: '무거운 손', cd: 0, d: R => `모든 공격의 그로기 +${Math.round(30 * R)}%` },
  { id: 'th_p_reach', w: 'thrust', tier: 15, role: '딜', passive: true, name: '거리 유지', cd: 0, d: R => `3칸 이상 떨어진 적에게 주는 피해 +${Math.round(20 * R)}%` },
  { id: 'th_p_arm', w: 'thrust', tier: 15, role: '탱', passive: true, name: '긴 팔', cd: 0, d: R => `맞힌 적을 더 멀리 밀어내고, 받는 피해 −${Math.round(10 * R)}%` },
  { id: 'th_p_pierce', w: 'thrust', tier: 15, role: '디버프', passive: true, name: '관통술', cd: 0, d: R => `창에 맞은 적은 4초 동안 받는 피해 +${Math.round(10 * R)}%` },
  { id: 'th_p_focus', w: 'thrust', tier: 15, role: '그로기', passive: true, name: '창끝 집중', cd: 0, d: R => `모든 찌르기의 그로기 +${Math.round(25 * R)}%` },
  { id: 'bw_p_sniper', w: 'shoot', tier: 15, role: '딜', passive: true, name: '저격수', cd: 0, d: R => `화살이 멀리 날아가도 피해가 줄지 않고, 화살 피해 +${Math.round(10 * R)}%` },
  { id: 'bw_p_feet', w: 'shoot', tier: 15, role: '탱', passive: true, name: '사냥꾼의 발', cd: 0, d: R => `이동 속도 +${Math.round(15 * R)}%` },
  { id: 'bw_p_eagle', w: 'shoot', tier: 15, role: '디버프', passive: true, name: '독수리 눈', cd: 0, d: R => `내가 건 약화의 지속 시간 +${Math.round(50 * R)}%` },
  { id: 'bw_p_blunt', w: 'shoot', tier: 15, role: '그로기', passive: true, name: '둔기 화살촉', cd: 0, d: R => `모든 화살의 그로기 +${Math.round(30 * R)}%` },
  { id: 'sh_p_edge', w: 'shield', tier: 15, role: '딜', passive: true, name: '날 선 테두리', cd: 0, d: R => `막을 때 공격한 적에게 ${Math.round(80 * R)}% 반사 피해` },
  { id: 'sh_p_wall', w: 'shield', tier: 15, role: '탱', passive: true, name: '철벽', cd: 0, d: R => `막기 +${Math.round(10 * R)}%p` },
  { id: 'sh_p_awe', w: 'shield', tier: 15, role: '디버프', passive: true, name: '위압적인 방어', cd: 0, d: R => `막을 때마다 공격한 적의 속도 −${Math.round(10 * R)}%, 3번까지 쌓임` },
  { id: 'sh_p_counter', w: 'shield', tier: 15, role: '그로기', passive: true, name: '되받아치기', cd: 0, d: R => `막을 때 공격한 적 그로기 +${Math.round(15 * R)}` },
  // ===== 숙련도 20: 궁극기 (R 키) =====
  { id: 'st_u_haste', w: 'stab', tier: 20, role: '딜', name: '천 개의 칼집', cd: 45, d: R => `${(4 * R).toFixed(1)}초 동안 공격 속도 2배`,
    go: R => { const p = G.player; p.hasteT = 4 * R; buffRing([255, 140, 90], 30); G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 2.6, col: [255, 170, 110], T: .4 }); sound('level'); } },
  { id: 'st_u_clones', w: 'stab', tier: 20, role: '탱', name: '그림자 분신', cd: 50, d: R => `${(8 * R).toFixed(1)}초 동안 분신 둘이 곁을 돌며 적 공격의 절반을 대신 받음`,
    go: R => { const p = G.player; p.decoyT = 8 * R; p.decoyCol = [120, 96, 170]; burst(p.x, p.y, 1, 26, [90, 76, 130]); dustRing(p.x, p.y, 10, .5, [90, 76, 130]); sound('puff'); } },
  { id: 'st_u_mark', w: 'stab', tier: 20, role: '디버프', name: '암살 표식', cd: 40, d: R => `조준한 적 10초 동안 받는 피해 +${Math.round(40 * R)}%, 쓰러뜨리면 짧은검 스킬 재사용 초기화`,
    go: R => { const e = aimFoe(8); if (!e) return '대상이 없어요'; wake(e); e.vulnT = 10; e.vulnK = Math.max(e.vulnK || 0, .4 * R); e.assassinT = 10; skFx('hit', e.x, e.y, 1); G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1.8, t0: G.time }); burst(e.x, e.y, 1.6, 18, [200, 60, 80]); sound('crit'); } },
  { id: 'st_u_para', w: 'stab', tier: 20, role: '그로기', name: '마비의 일격', cd: 45, d: R => `정예·보스의 그로기 게이지 70 즉시 채움, 일반 적 3초 기절 (${Math.round(150 * R)}%)`,
    go: R => { const e = aimFoe(3); startSwing(() => { const t = e && alive(e) ? e : foesCone(2, .9)[0]; if (!t) return; skillHit(t, 1.5 * R); if (t.type === 'elite' || t.type === 'boss') addGroggy(t, 70); else stunFoe(t, 3); G.zaps.push({ a: [t.x - .4, t.y - .3], b: [t.x + .4, t.y + .3], t: .25, col: [255, 236, 120] }); sound('groggy'); }); } },
  { id: 'sl_u_storm', w: 'slash', tier: 20, role: '딜', name: '검기 폭풍', cd: 45, d: R => `앞으로 꿰뚫는 검기 5발 (한 발 ${Math.round(180 * R)}%)`,
    go: R => { const p = G.player; startSwing(null); for (let k = 0; k < 5; k++) later(k * .07, () => { fireArrow(p.yaw + (k - 2) * .16, { mult: 1.8 * R, pierce: true, hit: new Set(), range: 9, noFall: true, big: true, speed: 22 }); smearFx('slash', 2.2, .7); skSwing(); }); } },
  { id: 'sl_u_unyield', w: 'slash', tier: 20, role: '탱', name: '불굴', cd: 50, d: R => `4초 동안 받는 피해 −70%, 맞을 때마다 반격 (${Math.round(120 * R)}%)`,
    go: R => { const p = G.player; p.drT = 4; p.drK = .7; p.counterT = 4; p.counterK = 1.2 * R; p.steadyT = 4; buffRing([255, 220, 150], 30); G.shake = Math.max(G.shake, .2); sound('block'); } },
  { id: 'sl_u_subdue', w: 'slash', tier: 20, role: '디버프', name: '굴복의 검', cd: 45, d: R => `주변 적 6초 동안 공격력·이동 −${Math.round(Math.min(60, 30 * R))}%`,
    go: R => { const p = G.player; startSwing(null); G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 4.5, col: [199, 155, 255], T: .5, slam: true }); sound('growl'); for (const e of foesNear(p.x, p.y, 4.5)) { wake(e); e.weakT = 6; e.weakK = Math.min(.6, .3 * R); e.slowT = 6; e.slowK = Math.min(.6, .3 * R); burst(e.x, e.y, 1.4, 6, [199, 155, 255]); } } },
  { id: 'sl_u_flurry', w: 'slash', tier: 20, role: '그로기', name: '천 번 베기', cd: 40, d: R => `한 적을 2초 동안 10번 베기, 한 번마다 그로기 +${Math.round(8 * R)} (한 번 ${Math.round(50 * R)}%)`,
    go: R => { const t = aimFoe(3) || foesCone(2.2, 1)[0]; if (!t) return '대상이 없어요'; for (let k = 0; k < 10; k++) later(k * .2, () => { const p = G.player; if (!alive(t)) return; p.yaw = Math.atan2(t.y - p.y, t.x - p.x); p.atkDir *= -1; smearFx('slash', 1.9, .5); skSwing(); skillHit(t, .5 * R, 8 * R); }); } },
  { id: 'cl_u_exec', w: 'cleave', tier: 20, role: '딜', name: '처형인의 일격', cd: 45, d: R => `앞쪽 적에게 잃은 체력에 비례한 큰 한 방 (${Math.round(250 * R)}%~${Math.round(750 * R)}%)`,
    go: R => startSwing(() => { G.shake = Math.max(G.shake, .4); G.hitstop = Math.max(G.hitstop, .1); sound('hit_smash'); for (const e of foesCone(2.8, .8).slice(0, 3)) { const miss = 1 - Math.max(0, e.hp) / (e.maxHp || e.hp || 1); skillHit(e, (2.5 + 5 * miss) * R); burst(e.x, e.y, 1, 14, [220, 40, 50]); } }) },
  { id: 'cl_u_storm', w: 'cleave', tier: 20, role: '탱', name: '칼날 폭풍', cd: 55, d: R => `5초 동안 돌며 움직이고 받는 피해 −40%, 주변 계속 베기 (${Math.round(70 * R)}%)`,
    go: R => { const p = G.player; p.stormT = 5; p.stormK = .7 * R; p.stormTick = 0; p.drT = 5; p.drK = .4; skSwing(); } },
  { id: 'cl_u_rift', w: 'cleave', tier: 20, role: '디버프', name: '대지 가르기', cd: 45, d: R => `앞으로 땅을 갈라 줄 위의 적 방어도 −${Math.round(40 * R)}%, 6초 (${Math.round(150 * R)}%)`,
    go: R => { const p = G.player, c = Math.cos(p.yaw), s = Math.sin(p.yaw); startSwing(() => { for (let k = 1; k <= 7; k++) later(k * .05, () => { shock(p.x + c * k, p.y + s * k, { r: 1, col: [200, 160, 110], dust: 3 }); }); G.shake = Math.max(G.shake, .35); sound('thud'); for (const e of foesLine(7.5, 1)) { skillHit(e, 1.5 * R); armorDown(e, 6, .4 * R); } }); } },
  { id: 'cl_u_titan', w: 'cleave', tier: 20, role: '그로기', name: '거신의 일격', cd: 55, d: R => `0.6초 모아 초대형 내려베기, 그로기 +${Math.round(100 * R)} (${Math.round(350 * R)}%)`,
    go: R => { const p = G.player; p.aimT = p.aimT0 = .6; sound('draw'); later(.6, () => startSwing(() => { const x = p.x + Math.cos(p.yaw) * 1.6, y = p.y + Math.sin(p.yaw) * 1.6; shock(x, y, { r: 3.2, slam: true }); G.shake = Math.max(G.shake, .7); G.hitstop = Math.max(G.hitstop, .14); sound('hit_smash'); for (const e of foesNear(x, y, 3.2)) skillHit(e, 3.5 * R, 100 * R); })); } },
  { id: 'sm_u_meteor', w: 'smash', tier: 20, role: '딜', name: '운석 낙하', cd: 55, d: R => `조준한 곳에 0.9초 뒤 운석, 넓은 범위 (${Math.round(400 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(9), x = e ? e.x : p.x + Math.cos(p.yaw) * 5, y = e ? e.y : p.y + Math.sin(p.yaw) * 5; addField(x, y, 3.5, .9, { col: [255, 110, 60] }); startSwing(null); later(.28, () => pfx('meteor', x, y, { k: 1.5, light: .95 })); later(.9, () => { shock(x, y, { r: 3.5, slam: true, col: [255, 160, 80] }); burst(x, y, 1, 40, [255, 140, 60]); G.shake = Math.max(G.shake, .8); G.hitstop = Math.max(G.hitstop, .12); sound('hit_smash'); for (const t of foesNear(x, y, 3.5)) skillHit(t, 4 * R, 30); }); } },
  { id: 'sm_u_giant', w: 'smash', tier: 20, role: '탱', name: '거인의 분노', cd: 60, d: R => `${(10 * R).toFixed(1)}초 동안 몸집이 커지고 받는 피해 −30%, 스킬 범위 +50%`,
    go: R => { const p = G.player; p.giantT = 10 * R; p.drT = 10 * R; p.drK = .3; buffRing([255, 200, 120], 34); G.shake = Math.max(G.shake, .3); sound('growl'); } },
  { id: 'sm_u_collapse', w: 'smash', tier: 20, role: '디버프', name: '대지 붕괴', cd: 50, d: R => `조준한 곳 8초 동안 이동 −${Math.round(Math.min(70, 50 * R))}%, 그 안의 적 방어도 −${Math.round(20 * R)}%`,
    go: R => { const p = G.player, e = aimFoe(8), x = e ? e.x : p.x + Math.cos(p.yaw) * 4, y = e ? e.y : p.y + Math.sin(p.yaw) * 4; startSwing(() => { shock(x, y, { r: 3.5, col: [170, 130, 90], dust: 8 }); addField(x, y, 3.5, 8, { slowK: Math.min(.7, .5 * R), col: [150, 116, 84], quake: true }); G.shake = Math.max(G.shake, .4); sound('thud'); for (const t of foesNear(x, y, 3.5)) { wake(t); armorDown(t, 8, .2 * R); } }); } },
  { id: 'sm_u_aval', w: 'smash', tier: 20, role: '그로기', name: '산사태', cd: 45, d: R => `앞으로 3번 내려찍기, 매번 그로기 +${Math.round(40 * R)} (한 번 ${Math.round(130 * R)}%)`,
    go: R => { for (let k = 0; k < 3; k++) later(k * .45, () => startSwing(() => { const p = G.player, d = 1.4 + k * 1.1, x = p.x + Math.cos(p.yaw) * d, y = p.y + Math.sin(p.yaw) * d; shock(x, y, { slam: true }); G.shake = Math.max(G.shake, .35); sound('hit_smash'); for (const e of foesNear(x, y, 1.9)) skillHit(e, 1.3 * R, 40 * R); })); } },
  { id: 'th_u_dragon', w: 'thrust', tier: 20, role: '딜', name: '용 찌르기', cd: 45, d: R => `긴 일직선 거대 찌르기 (${Math.round(350 * R)}%)`,
    go: R => { const p = G.player; p.aimT = p.aimT0 = .35; sound('draw'); later(.35, () => { startSwing(null); G.fx.push({ type: 'streak', kind: 'thrust', x: p.x, y: p.y, yaw: p.yaw, dir: 1, reach: 9, t0: G.time, sweep: .12, W: .9, ramp: smearRamp() }); for (let k = 1; k <= 9; k++) burst(p.x + Math.cos(p.yaw) * k, p.y + Math.sin(p.yaw) * k, 1, 3, [255, 220, 140]); G.shake = Math.max(G.shake, .4); skSwing(1); for (const e of foesLine(9, .9)) skillHit(e, 3.5 * R); }); } },
  { id: 'th_u_phalanx', w: 'thrust', tier: 20, role: '탱', name: '철벽 창진', cd: 50, d: R => `${(6 * R).toFixed(1)}초 동안 날아오는 공격을 모두 막고, 앞쪽 피해 −60%`,
    go: R => { const p = G.player; p.phalanxT = 6 * R; p.guardT = Math.max(p.guardT || 0, 6 * R); buffRing([200, 214, 236], 28); sound('block'); } },
  { id: 'th_u_rain', w: 'thrust', tier: 20, role: '디버프', name: '천 개의 창', cd: 50, d: R => `조준한 곳에 4초 창비, 그 안의 적 방어도 −${Math.round(30 * R)}%, 6초`,
    go: R => { const p = G.player, e = aimFoe(8), x = e ? e.x : p.x + Math.cos(p.yaw) * 4, y = e ? e.y : p.y + Math.sin(p.yaw) * 4; startSwing(null); addField(x, y, 3, 4, { rain: true, dps: avgHit() * .6 * R, col: [210, 214, 226] }); sound('bow'); for (const t of foesNear(x, y, 3)) { wake(t); armorDown(t, 6, .3 * R); } } },
  { id: 'th_u_thunder', w: 'thrust', tier: 20, role: '그로기', name: '천둥 낙하', cd: 50, d: R => `높이 뛰어 내리꽂기, 그로기 +${Math.round(80 * R)} (${Math.round(250 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(7), len = e ? Math.min(7, Math.max(0, Math.hypot(e.x - p.x, e.y - p.y) - .6)) : 4; startDash(len, { noHit: true, T: .35, onEnd: () => { shock(p.x, p.y, { r: 2.6, slam: true, col: [255, 240, 160] }); for (let k = 0; k < 4; k++) { const a = k * 1.57 + .4; G.zaps.push({ a: [p.x, p.y], b: [p.x + Math.cos(a) * 2.2, p.y + Math.sin(a) * 2.2], t: .2, col: [255, 240, 160] }); } G.shake = Math.max(G.shake, .6); sound('hit_smash'); for (const t of foesNear(p.x, p.y, 2.6)) skillHit(t, 2.5 * R, 80 * R); } }); sound('roll'); } },
  { id: 'bw_u_barrage', w: 'shoot', tier: 20, role: '딜', name: '폭발 연사', cd: 45, d: R => `3초 동안 터지는 화살 20발 난사 (한 발 ${Math.round(70 * R)}% + 폭발 ${Math.round(40 * R)}%)`,
    go: R => { for (let k = 0; k < 20; k++) later(k * .15, () => { const p = G.player; fireArrow(p.yaw + (Math.random() - .5) * .3, { mult: .7 * R, burst: (x, y) => { shock(x, y, { r: 1.2, col: [255, 160, 80] }); for (const e of foesNear(x, y, 1.3)) skillHit(e, .4 * R); } }); sound('sk_boomshot', sndGain('sk_boomshot', -27)); }); } },
  { id: 'bw_u_hawk', w: 'shoot', tier: 20, role: '탱', name: '정령 매', cd: 50, d: R => `${(10 * R).toFixed(1)}초 동안 매가 적의 공격 절반을 끌고, 1초마다 쪼기 (${Math.round(60 * R)}%)`,
    go: R => { const p = G.player; p.decoyT = 10 * R; p.decoyCol = [150, 220, 255]; p.hawkT = 10 * R; p.hawkK = .6 * R; p.hawkTick = 0; burst(p.x, p.y, 2, 22, [150, 220, 255]); sound('level'); } },
  { id: 'bw_u_sky', w: 'shoot', tier: 20, role: '디버프', name: '하늘 화살', cd: 50, d: R => `조준한 넓은 곳에 5초 화살비, 이동 −${Math.round(Math.min(70, 40 * R))}%`,
    go: R => { const p = G.player, e = aimFoe(9), x = e ? e.x : p.x + Math.cos(p.yaw) * 5, y = e ? e.y : p.y + Math.sin(p.yaw) * 5; addField(x, y, 4, 5, { rain: true, slowK: Math.min(.7, .4 * R), dps: avgHit() * .5 * R, col: [236, 226, 200] }); for (let k = 0; k < 5; k++) later(k * .06, () => { fireArrow(p.yaw - 1.2 + k * .1, { mult: .1, range: 2 }); sound('bow'); }); } },
  { id: 'bw_u_cannon', w: 'shoot', tier: 20, role: '그로기', name: '관통 광선', cd: 45, d: R => `누르고 있는 동안 조준한 쪽으로 꿰뚫는 빛줄기, 0.12초마다 ${Math.round(40 * R)}%·그로기 +${Math.round(6 * R)} (최대 3초)`,
    go: R => { startChan('beam', R, 3); } },
  { id: 'sh_u_storm', w: 'shield', tier: 20, role: '딜', name: '방패 폭풍', cd: 50, d: R => `6초 동안 방패가 주변을 돌며 타격 (0.4초마다 ${Math.round(50 * R)}%)`,
    go: R => { const p = G.player; p.orbitT = 6; p.orbitK = .5 * R; p.orbitTick = 0; skSwing(); } },
  { id: 'sh_u_fort', w: 'shield', tier: 20, role: '탱', name: '성채', cd: 55, d: R => `${(6 * R).toFixed(1)}초 동안 제자리에 버티며 받는 피해 −90%`,
    go: R => { const p = G.player; p.rootT = 6 * R; p.drT = 6 * R; p.drK = .9; p.steadyT = 6 * R; buffRing([200, 214, 236], 36); shock(p.x, p.y, { r: 2, col: [200, 214, 236], dust: 6 }); G.shake = Math.max(G.shake, .3); sound('thud'); } },
  { id: 'sh_u_subdue', w: 'shield', tier: 20, role: '디버프', name: '굴복의 진', cd: 45, d: R => `주변 적 6초 동안 받는 피해 +${Math.round(25 * R)}%`,
    go: R => { const p = G.player; G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 4.5, col: [199, 155, 255], T: .5, slam: true }); sound('growl'); for (const e of foesNear(p.x, p.y, 4.5)) { wake(e); e.vulnT = 6; e.vulnK = Math.max(e.vulnK || 0, .25 * R); G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1.6, t0: G.time }); } } },
  { id: 'sh_u_giant', w: 'shield', tier: 20, role: '그로기', name: '거인 방패 낙하', cd: 50, d: R => `조준한 곳에 거대한 방패를 떨어뜨려 그로기 +${Math.round(80 * R)} (${Math.round(220 * R)}%)`,
    go: R => { const p = G.player, e = aimFoe(7), x = e ? e.x : p.x + Math.cos(p.yaw) * 4, y = e ? e.y : p.y + Math.sin(p.yaw) * 4; addField(x, y, 2.6, .5, { col: [200, 214, 236] }); sound('draw'); later(.5, () => { shock(x, y, { r: 2.6, slam: true, col: [220, 230, 245] }); G.shake = Math.max(G.shake, .6); sound('hit_smash'); for (const t of foesNear(x, y, 2.6)) skillHit(t, 2.2 * R, 80 * R); }); } },
];
SKILL_LIST.push(...STAFF_SKILLS);
const SKILLS = Object.fromEntries(SKILL_LIST.map(s => [s.id, s]));
// 숙련도 15 패시브: on only while its weapon (or the shield) is in hand, and only the one picked at that tier
function computeStatsSafe() { try { ST = computeStats(); } catch (e) {} }
function pasOn(id) { const s = SKILLS[id]; if (!s || pickOf(s.w, 15) !== id) return 0; if (s.w === 'shield' ? !hasShield() : weaponKind() !== s.w) return 0; return potency(id); }
const debuffed = e => ['vulnT', 'weakT', 'slowT', 'breakT', 'bleedT', 'judgeT', 'atkSlowT', 'fearT', 'blindT'].some(k => e[k] > 0) || e.stun > 0;
function pasGroggy() { return 1 + .2 * pasOn('st_p_nerve') + .3 * pasOn('sm_p_heavy') + .2 * pasOn('cl_p_weight') + .25 * pasOn('th_p_focus') + .3 * pasOn('bw_p_blunt'); }
function atkIvl() { const p = G.player, h = pasOn('cl_p_hunger'); return ST.interval * (p && p.hasteT > 0 ? .5 : 1) / (p && p.hungerT > 0 && h ? 1 + .2 * h : 1); }
function onBlock(A) {   // 방패 패시브: what happens to the one whose blow you caught
  if (!A || !alive(A)) return;
  const e1 = pasOn('sh_p_edge'), e2 = pasOn('sh_p_awe'), e3 = pasOn('sh_p_counter');
  if (e1) { dealDamage(A, C.equip.main, .8 * e1); glint(A.x, A.y, 1, '#e8e8f0', false); }
  if (e2) { A.atkSlowT = 3; A.atkSlowK = Math.min(.3 * e2, (A.atkSlowT > 0 ? A.atkSlowK || 0 : 0) + .1 * e2); A.slowT = 3; A.slowK = Math.max(A.slowK || 0, Math.min(.3 * e2, .1 * e2 * 3)); }
  if (e3) addGroggy(A, 15 * e3);
}
const ROLE_C = { 딜: '#ff8a5a', 탱: '#8fc8ff', 디버프: '#c79bff', 그로기: '#ffd24a' };

/* ---------- pixelfx effects, played live in the world (pfx.js is a build of patch-gg/pixelfx, MIT) ----------
   Each effect draws into its own small frame (opaque colour + additive light) and is laid over the scene at the
   projected spot: colour pixels replace what is there, light adds. Effects keep their own palettes, so lightning,
   fire, frost, wind, shadow and earth each look like themselves. */
const PFX = [];
const PFX_K = 1;
// 몬스터 죽음: the creature's own poof (deathPoof, in its colours) already does the work for flesh and fur, so beasts get no extra
// burst. Only things that are not flesh break apart in their own way: shells crack, ghosts fade out, slimes splash, empty armour lets
// its spirit go, star things scatter. The cursed ones leave a little violet curse.
const DEATH_FX = {
  spore: ['poison-cloud', 1], wisp: ['spirit-flame', .9], windsprite: ['feather-burst', .9], mote: ['blink-out', .9],
  slime: ['acid-splash', 1, 'fire'], armor: ['smoke-bomb', .9], warden: ['smoke-bomb', .8],
  thunderbird: ['feather-burst', 1], crow: ['feather-burst', .8], shard: ['star-fall', .8], mirror: ['blink-out', 1],
  obsidian: ['ice-shatter', 1, 'obsid'], stoneguard: ['ice-shatter', 1, 'stone'],
};
const DEATH_PAL = { fire: null, obsid: ['#0c0a12', '#1e1830', '#3a2e58', '#5a4c84', '#8c7ab8', '#c0b0e0', '#ffffff'], stone: ['#1a1a20', '#3a3a46', '#5a5a6a', '#8a8a9a', '#b8b8c4', '#e0e0e8', '#ffffff'] };
// 사망 조각: each kind breaks apart its own way — shell plates, slime drops, spore puffs, fur tufts, horns, a dropped spear
function deathBits(e) {
  if (e.type === 'boss' || e.ev) return;
  const L = G.debris || (G.debris = []), R = (a, b) => a + Math.random() * (b - a), big = e.type === 'elite' ? 1.5 : 1;
  const P0 = G.player, ba = P0 ? Math.atan2(e.y - P0.y, e.x - P0.x) : 0;
  const add = (n, o) => { for (let i = 0; i < n; i++) { const a = ba + R(-1.6, 1.6), sp = R(o.sp[0], o.sp[1]) * (o.out || 1);
    L.push({ x: e.x, y: e.y, z: R(o.z[0], o.z[1]) * big, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(o.vz[0], o.vz[1]), r: R(o.r[0], o.r[1]) * big, col: Array.isArray(o.col[0]) ? o.col[i % o.col.length] : o.col,
      mode: o.mode || 'solid', g: o.g ?? 16, drag: o.drag ?? 1, life: R(o.life[0], o.life[1]), t: 0, bounce: o.bounce ?? .35, splat: o.splat, rise: o.rise, flat: o.flat, spin: R(0, 6.28), long: o.long }); } };
  if (L.length > 140) L.splice(0, L.length - 140);
  if (isBeetle(e)) {   // 껍질이 쪼개져 튀어요
    const c = e.frost ? [118, 168, 206] : e.kind === 'furnace' ? [104, 70, 60] : BEETLE;
    add(6, { sp: [2, 4.5], z: [.4, .6], vz: [3, 6], r: [.1, .16], col: [c, BEETLE_DARK], mode: 'shell', life: [1, 1.5], flat: true, bounce: .45 });
    add(5, { sp: [1, 3], z: [.2, .3], vz: [2, 4], r: [.03, .05], col: BEETLE_DARK, life: [.8, 1.1], long: .18 });
  } else if (isToad(e) || e.alias === 'slime' || e.type === 'slime') {   // 물방울: 튀었다가 바닥에 퍼져요
    const lava = e.alias === 'slime' || e.type === 'slime', c = lava ? [255, 140, 50] : e.frost ? [176, 204, 222] : TOAD;
    add(10, { sp: [2, 5], z: [.3, .5], vz: [3, 7], r: [.06, .12], col: [c, lava ? [255, 200, 90] : TOAD_BELLY], mode: 'gloss', life: [.9, 1.3], splat: true, bounce: 0 });
  } else if (e.type === 'spore') {   // 포자 구름이 피어올라요
    add(4, { sp: [1.5, 3], z: [.6, .8], vz: [2, 4], r: [.1, .14], col: CAP, life: [.8, 1.1], bounce: .3 });
    add(9, { sp: [.3, 1.2], z: [.4, .9], vz: [.5, 1.5], r: [.05, .1], col: [SPORE, [230, 236, 170]], life: [1.2, 1.8], g: 0, rise: true, drag: .5 });
  } else if (e.type === 'horn') {   // 뿔이 떨어지고 이끼 뭉치가 흩어져요
    add(2, { sp: [2, 3.5], z: [.6, .8], vz: [4, 6], r: [.06, .08], col: HORN, mode: 'shell', life: [1.1, 1.4], long: .3, bounce: .5 });
    add(7, { sp: [1.5, 4], z: [.3, .6], vz: [2, 5], r: [.07, .12], col: [MOSS, MOSS_ELITE], mode: 'fur', life: [.8, 1.2] });
  } else if (e.type === 'fox') {   // 털 뭉치가 천천히 내려앉아요
    const c = e.frost ? [190, 200, 214] : FOX_C;
    add(8, { sp: [1, 3], z: [.4, .7], vz: [2, 3.5], r: [.05, .09], col: [c, e.frost ? [236, 242, 248] : FOX_BELLY], mode: 'fur', life: [1.1, 1.6], g: 3.5, drag: .6, bounce: 0 });
  } else if (e.type === 'lancer') {   // 창을 떨어뜨리고 갈대 치마가 흩어져요
    add(1, { sp: [1, 1.5], z: [1, 1.1], vz: [3, 4], r: [.035, .035], col: REED, life: [1.4, 1.4], long: 1.2, bounce: .3 });
    add(7, { sp: [1.5, 3.5], z: [.4, .7], vz: [2, 4], r: [.03, .05], col: REED_SKIRT, life: [.9, 1.3], long: .22, g: 8 });
  } else if (e.type === 'bat') {   // 날개 조각이 팔랑이며 떨어지고 불씨가 흩어져요
    add(4, { sp: [.6, 1.6], z: [1.2, 1.6], vz: [0, 1], r: [.06, .09], col: BAT_WING, mode: 'leather', life: [1.2, 1.6], g: 2.5, drag: .5, flat: true, bounce: 0 });
    add(5, { sp: [1, 3], z: [1.3, 1.5], vz: [1, 3], r: [.03, .05], col: EMBER_C, mode: 'gloss', life: [.5, .8] });
  } else if (e.type === 'raider') {
    add(5, { sp: [1.5, 3.5], z: [.6, 1], vz: [3, 5], r: [.05, .09], col: [[150, 150, 156], [110, 80, 56]], mode: 'shell', life: [.9, 1.3], flat: true, bounce: .4 });
  }
}
function updateDebris(dt) {
  const L = G.debris; if (!L || !L.length) return;
  for (const d of L) {
    d.t += dt; if (d.landed) continue;
    const dr = Math.pow(d.drag < 1 ? .2 : .6, dt); d.vx *= dr; d.vy *= dr;
    d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.spin += dt * 9;
    if (d.rise) { d.vz = d.vz * Math.pow(.3, dt) + .4 * dt; continue; }
    d.vz -= d.g * dt; if (d.drag < 1 && d.vz < -1.2) d.vz = -1.2;   // 털·날개는 천천히
    if (d.z <= d.r * .5) { d.z = d.r * .5; if (d.splat || Math.abs(d.vz) < 1.2 || !d.bounce) { d.landed = true; d.vx = d.vy = 0; } else { d.vz = -d.vz * d.bounce; d.vx *= .6; d.vy *= .6; } }
  }
  G.debris = L.filter(d => d.t < d.life);
}
function drawDebris() {
  const L = G.debris; if (!L) return;
  for (const d of L) {
    const k = 1 - Math.max(0, (d.t - d.life * .6) / (d.life * .4)), r = d.r * (d.rise ? 1 + d.t * .8 : 1) * k; if (r < .012) continue;
    if (d.landed && d.splat) { const w = r * (1.6 + Math.min(1, d.t * 3)); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) sphere(d.x + a * w * .55, d.y + b * w * .55, .02, w * .55, d.col, d.mode); continue; }
    if (d.long) { const c = Math.cos(d.spin * (d.landed ? 0 : 1)), sn = Math.sin(d.spin * (d.landed ? 0 : 1)), h = d.long / 2, tz = d.landed ? 0 : sn * h; capsule([d.x - c * h, d.y - sn * h * .3, d.z - tz], [d.x + c * h, d.y + sn * h * .3, d.z + tz], r, r * .7, () => d.col, d.mode); continue; }
    if (d.flat) { const c = Math.cos(d.spin), sn = Math.sin(d.spin); for (const q of [-1, 1]) sphere(d.x + c * r * .5 * q, d.y + sn * r * .5 * q, d.z, r * .75, d.col, d.mode); continue; }
    sphere(d.x, d.y, d.z, r, d.col, d.mode);
  }
}
/* ---------- 펫: a little companion that follows you and fetches gold and items (it never fights) ---------- */
// 펫 8종: 1장을 끝내면 하엘이 아기 여우를 맡기고, 나머지는 지역마다 몬스터가 떨어뜨리는 알에서 깨어나요
const PETS = [null,
  { name: '아기 여우', look: 'fox', c: [222, 128, 60], c2: [250, 236, 214], region: 0 },
  { name: '이끼 거북', look: 'turtle', c: [110, 150, 90], c2: [86, 70, 50], region: 1 },
  { name: '모래 도마뱀', look: 'lizard', c: [214, 170, 110], c2: [150, 96, 60], region: 2 },
  { name: '눈송이 부엉이', look: 'owl', c: [214, 206, 188], c2: [150, 124, 92], fly: true, region: 3 },
  { name: '줄무늬 고양이', look: 'cat', c: [150, 146, 140], c2: [96, 90, 86], region: 4 },
  { name: '불씨 도깨비', look: 'ember', c: [255, 150, 60], c2: [255, 230, 140], fly: true, region: 5 },
  { name: '구름 양', look: 'sheep', c: [236, 236, 244], c2: [70, 66, 80], region: 6 },
  { name: '별빛 나방', look: 'moth', c: [150, 140, 230], c2: [255, 240, 180], fly: true, region: 7 },
];
const EGG_NEED = 40;   // 알은 몬스터 40마리를 더 잡으면 깨어나요
function petsOwned() { if (!C) return []; if (!C.pets) C.pets = C.story && C.story.ch >= 1 ? [1] : [];   /* 1장을 이미 끝낸 세이브는 여우부터 */ return C.pets; }
function petKind() { const k = C ? C.pet || 0 : 0; return k && petsOwned().includes(k) ? k : 0; }
function petLabel() { const o = petsOwned(); return o.length ? '펫: ' + (PETS[petKind()] ? PETS[petKind()].name : '없음') + ` (${o.length}/8)` : '펫: 아직 없음'; }
function setPet(k) { C.pet = k; saveDirty = true; G.pet = null; if ($('petbtn')) $('petbtn').textContent = petLabel(); toast(PETS[k] ? `${PETS[k].name}이(가) 따라와요` : '펫을 마을에 두었어요'); }
function cyclePet() { const o = [0, ...petsOwned().slice().sort((a, b) => a - b)]; if (o.length < 2) { toast('아직 펫이 없어요<small>1장을 끝내면 하엘이 맡길 아이가 있대요</small>'); return; } setPet(o[(o.indexOf(petKind()) + 1) % o.length]); }
function gainPet(k, why) {
  const o = petsOwned(); if (o.includes(k)) return; o.push(k); C.pet = k; G.pet = null; saveDirty = true;
  if ($('petbtn')) $('petbtn').textContent = petLabel();
  const p = G.player; if (p) { burst(p.x, p.y, .8, 16, [255, 230, 150]); dustRing(p.x, p.y, 8, .8, [255, 236, 190]); }
  sound('rare'); toast(`새 펫: ${PETS[k].name}!<small>${why} · 메뉴의 「펫」으로 바꿀 수 있어요 (${o.length}/8)</small>`, 4);
}
// 알: a kill in a region whose pet you don't have yet may drop its egg; carrying one, every kill warms it
function petEggOnKill(e) {
  if (!C || !petsOwned().length || e.type === 'boss' || e.ev || G.rift) return;
  if (C.egg) { C.egg.n++; if (C.egg.n % 10 === 0 && C.egg.n < EGG_NEED) setStatus(`알이 따뜻해져요… (${C.egg.n}/${EGG_NEED})`, 2); if (C.egg.n >= EGG_NEED) { const k = C.egg.k; C.egg = null; gainPet(k, '알이 깨어났어요'); } return; }
  const r = MAP.zone >= 0 && ZONES[MAP.zone] ? ZONES[MAP.zone].region || 0 : -1, k = PETS.findIndex(q => q && q.region === r);
  if (k < 1 || petsOwned().includes(k)) return;
  if (Math.random() < (e.type === 'elite' || e.ename ? .25 : .012)) {
    C.egg = { k, n: 0 }; saveDirty = true; burst(e.x, e.y, .6, 12, [255, 244, 210]); sound('rare');
    toast(`알을 주웠어요!<small>${ZONES[MAP.zone].name}의 따뜻한 알 · 몬스터를 ${EGG_NEED}마리 더 잡으면 깨어나요</small>`, 4);
  }
}
function updatePet(dt) {
  const k = petKind(), p = G.player; if (!k || !p || !PETS[k]) { G.pet = null; return; }
  const P = G.pet || (G.pet = { x: p.x - 1, y: p.y - 1, yaw: 0, stride: 0, z: 0, tgt: null, joy: 0, spd: 0 });
  if (Math.hypot(P.x - p.x, P.y - p.y) > 14) { P.x = p.x - 1; P.y = p.y - 1; P.tgt = null; }   // 순간이동·구역 이동: 곁으로
  if (P.tgt && !G.drops.includes(P.tgt)) P.tgt = null;
  if (!P.tgt && !G.over) {   // 가까운 것부터, 너무 멀리는 안 가요
    let bd = 7.5; for (const d of G.drops) { if (d.hop < .35 || !(d.gold || bagFit(d.item) >= 0)) continue; if (!d.gold && (d.petT = (d.petT || G.time)) > G.time - 2.5) continue;   /* 아이템은 2.5초 보고 나서 */ const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < bd) { bd = dd; P.tgt = d; } }
  }
  let tx, ty, want;
  if (P.tgt) { tx = P.tgt.x; ty = P.tgt.y; want = 0; }
  else { const a = (p.yaw || 0) + 1.75; tx = p.x + Math.cos(a) * 1.4; ty = p.y + Math.sin(a) * 1.4;   /* 옆에서 나란히 */ want = .4; }
  const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy);
  const sp = P.tgt ? 7.5 : d > 4 ? 7 : d > 1 ? 4.2 : 0;
  P.spd += (sp - P.spd) * Math.min(1, dt * 8);
  if (d > want && P.spd > .1) { const m = Math.min(d, P.spd * dt); P.x += dx / d * m; P.y += dy / d * m; P.yaw = Math.atan2(dy, dx); P.stride += dt * P.spd * 3.2; }
  else if (!P.tgt) P.yaw += (Math.atan2(p.y - P.y, p.x - P.x) - P.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? dt * 2 : -dt * 2;
  if (P.tgt && d < .45) { if (pickUp(P.tgt)) { P.joy = .5; burst(P.x, P.y, .5, 5, [255, 230, 150]); } P.tgt = null; }
  if (P.joy > 0) P.joy -= dt;
}
function drawPet() {
  const P = G.pet, k = petKind(); if (!P || !PETS[k]) return;
  const D = PETS[k], L = D.look, fx = Math.cos(P.yaw), fy = Math.sin(P.yaw), sx = -fy, sy = fx, g = P.stride, run = clamp(P.spd / 6, 0, 1), t = G.time;
  if (D.fly) {   // 나는 펫: hovers at shoulder height, flaps faster when it hurries
    const z = 1.5 + Math.sin(t * 3) * .08 + (P.joy > 0 ? .3 : 0), fl = Math.sin(t * (8 + run * 10)) * .3;
    const Q = (f, s2, h) => [P.x + fx * f + sx * s2, P.y + fy * f + sy * s2, z + h];
    if (L === 'owl') {
      sphere(...Q(0, 0, 0), .2, D.c, 'fur'); sphere(...Q(.04, 0, .2), .15, D.c, 'fur');
      for (const sd of [-1, 1]) { sphere(...Q(.15, sd * .06, .22), .045, [255, 210, 90], 'gloss'); sphere(...Q(.18, sd * .06, .22), .02, [30, 24, 20], 'solid');
        capsule(Q(0, sd * .15, .05), Q(-.1, sd * (.42 - Math.abs(fl) * .1), .05 + fl), .08, .03, () => D.c2, 'fur'); capsule(Q(.05, sd * .08, .32), Q(.03, sd * .12, .42), .03, .01, () => D.c2, 'solid'); }
      capsule(Q(.17, 0, .17), Q(.22, 0, .12), .025, .01, () => [200, 160, 70], 'solid');
    } else if (L === 'ember') {   // 불씨 도깨비: a flickering flame with two eyes, sparks trailing
      const fk = 1 + Math.sin(t * 17) * .08;
      sphere(...Q(0, 0, 0), .17 * fk, D.c, 'gloss'); sphere(...Q(.02, 0, .04), .11 * fk, D.c2, 'gloss');
      for (let n = 0; n < 4; n++) { const a = t * 6 + n * 1.6; capsule(Q(-.04, Math.sin(a) * .06, .1), Q(-.12 - n * .03, Math.sin(a) * .1, .3 + (n % 2) * .08 + Math.sin(a * 1.3) * .05), .07, .01, () => n % 2 ? D.c : D.c2, 'gloss'); }
      for (const sd of [-1, 1]) sphere(...Q(.14, sd * .05, .04), .025, [60, 20, 10], 'solid');
      if (Math.random() < .15) G.sparks.push({ x: P.x, y: P.y, z: z + .1, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 1, t: 0, life: .5, color: D.c2, small: true });
    } else {   // 별빛 나방: soft body, four big wings beating, glowing antennae
      sphere(...Q(0, 0, 0), .1, D.c, 'fur'); capsule(Q(-.05, 0, -.02), Q(-.25, 0, -.06), .08, .04, () => D.c, 'fur');
      for (const sd of [-1, 1]) { const w = Math.sin(t * 14) * .25;
        capsule(Q(.02, sd * .06, .03), Q(.05, sd * .34, .1 + w), .1, .07, () => D.c, 'leather'); capsule(Q(-.08, sd * .05, .02), Q(-.18, sd * .26, .04 + w * .7), .08, .05, () => D.c, 'leather');
        sphere(...Q(.05, sd * .28, .1 + w), .035, D.c2, 'gloss'); capsule(Q(.08, sd * .03, .06), Q(.16, sd * .07, .2), .012, .012, () => D.c, 'solid'); sphere(...Q(.16, sd * .07, .2), .025, D.c2, 'gloss'); }
    }
    castShadow(P.x, P.y, 0, .2, 2, 0); return;
  }
  const hop = P.joy > 0 ? Math.sin((.5 - P.joy) / .5 * Math.PI) * .3 : 0, slow = L === 'turtle' ? .5 : 1;
  const bob = Math.abs(Math.sin(g)) * .05 * run * slow + hop, pitch = Math.sin(g) * .05 * run * slow;
  const lowH = L === 'turtle' || L === 'lizard' ? .12 : .2;
  const P0 = (f, s2, h) => [P.x + fx * f + sx * s2, P.y + fy * f + sy * s2, h], Q = (f, s2, h) => P0(f, s2, h + bob + f * pitch);
  const legC = L === 'cat' ? D.c2 : L === 'sheep' ? D.c2 : L === 'fox' ? [90, 50, 30] : D.c;
  for (const [f, sd, ph, hind] of [[.13, -1, 0, 0], [.13, 1, .55, 0], [-.13, -1, Math.PI, 1], [-.13, 1, Math.PI + .55, 1]])
    quadLeg((a, b, c) => c < .08 ? P0(a, b, c) : Q(a, b, c), f, sd * (L === 'lizard' || L === 'turtle' ? .1 : .06), lowH, g, ph, Math.max(run, .05) * slow, lowH + .08, .03, .025, () => legC, 'solid', hind);
  let H;
  if (L === 'turtle') {   // 이끼 거북: a domed shell with moss on top, a slow little head
    sphere(...Q(0, 0, .17), .2, D.c2, 'shell'); sphere(...Q(-.02, 0, .25), .15, D.c, 'fur'); H = Q(.24, 0, .16 + Math.sin(t * 2) * .02); sphere(...H, .07, [150, 170, 110], 'solid');
    for (const sd of [-1, 1]) sphere(...Q(.29, sd * .035, .19), .015, [30, 24, 20], 'solid');
  } else if (L === 'lizard') {   // 모래 도마뱀: long and low, a tail that wags with each step
    capsule(Q(-.15, 0, .14), Q(.15, 0, .15), .08, .07, () => D.c, 'shell'); H = Q(.25, 0, .17); capsule(Q(.15, 0, .16), H, .07, .05, () => D.c, 'solid');
    for (let i = 0; i < 3; i++) sphere(...Q(-.1 + i * .1, 0, .21), .03, D.c2, 'solid');
    const tw = Math.sin(g * 1) * .12 * Math.max(run, .2); capsule(Q(-.18, 0, .13), Q(-.48, tw, .06), .06, .015, () => D.c, 'shell');
    for (const sd of [-1, 1]) sphere(...Q(.27, sd * .04, .2), .018, [30, 24, 20], 'solid');
  } else if (L === 'sheep') {   // 구름 양: a puff of white wool, a dark face
    for (const [a, b, c] of [[-.1, 0, .3], [.08, 0, .31], [0, .08, .3], [0, -.08, .3], [-.02, 0, .38]]) sphere(...Q(a, b, c), .12, D.c, 'fur');
    H = Q(.22, 0, .33); sphere(...H, .075, D.c2, 'solid'); for (const sd of [-1, 1]) { capsule(Q(.2, sd * .06, .36), Q(.17, sd * .13, .33), .025, .015, () => D.c2, 'solid'); sphere(...Q(.27, sd * .03, .35), .015, [240, 230, 200], 'solid'); }
  } else {   // 여우·고양이
    capsule(Q(-.15, 0, .25), Q(.13, 0, .27), .1, .09, () => D.c, 'fur');
    H = Q(.26, 0, .37 + (run < .1 ? Math.sin(t * 2) * .015 : 0)); sphere(...H, .1, D.c, 'fur');
    if (L === 'fox') { capsule(H, Q(.38, 0, .33), .05, .02, () => D.c2, 'solid'); for (const sd of [-1, 1]) capsule(Q(.25, sd * .05, .44), Q(.23, sd * .08, .56), .035, .01, () => D.c, 'solid'); }
    else { for (const sd of [-1, 1]) capsule(Q(.26, sd * .06, .44), Q(.25, sd * .07, .52), .035, .01, () => D.c, 'solid');
      for (let i = 0; i < 3; i++) capsule(Q(-.1 + i * .09, -.09, .32), Q(-.1 + i * .09, .09, .32), .02, .02, () => D.c2, 'solid'); }
    for (const sd of [-1, 1]) sphere(...Q(.34, sd * .045, .4), .022, [30, 24, 20], 'solid');
    const tw = Math.sin(t * (run > .1 ? 9 : 3)) * .08 + (P.joy > 0 ? Math.sin(t * 30) * .1 : 0);
    if (L === 'fox') { capsule(Q(-.2, 0, .28), Q(-.42 - run * .05, tw, .34), .06, .09, () => D.c, 'fur'); sphere(...Q(-.48 - run * .06, tw * 1.2, .35), .06, D.c2, 'fur'); }
    else capsule(Q(-.2, 0, .3), Q(-.28, tw, .55 - run * .15), .03, .025, () => D.c, 'solid');
  }
  if (P.tgt && P.tgt.gold) sphere(...Q(.36, 0, .3), .04, [255, 214, 80], 'gloss');
  castShadow(P.x, P.y, .3, .2, 1, 0);
}
function mobDeathFx(e) {
  if (e.ev) return;   // events have their own
  const id = e.alias || (e.frost && isBeetle(e) ? 'icegolem' : e.type);
  let d = DEATH_FX[id];
  if (id === 'icegolem') d = ['ice-shatter', 1];
  const elite = e.type === 'elite' || !!e.ename;
  if (e.cursed) pfx('curse', e.x, e.y, { z: .8, k: .8, palette: VOID_PAL });
  if (!d) { if (elite) G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: (e.r || .8) * 1.6, T: .3 }); return; }   // beasts: their poof is enough; elites one small ring
  const pal = d[2] === 'fire' ? ELEM_PAL.fire : d[2] ? DEATH_PAL[d[2]] : undefined;
  pfx(d[0], e.x, e.y, { z: .4, r: (e.r || .5) * d[1] * (elite ? 1.3 : 1.05), life: .7, ...(pal ? { palette: pal } : {}) });   // 몸 크기에 맞춰
}
function mobFxPal() { const el = (ZONES[MAP.zone] || {}).elem; return el && el !== 'all' ? ELEM_PAL[el] : undefined; }
function pfx(name, x, y, o = {}) {
  const L = window.PFXLIB; if (!L || !L.fx[name] || !G) return null;
  if (PFX.length > 28) PFX.shift();   // 성능: at most 28 at once, the oldest goes first
  const mod = L.fx[name], meta = mod.meta || {}, [w0, h0] = meta.size || [128, 128], [ox0, oy0] = meta.origin || [w0 / 2, h0 / 2];
  const rot = o.angle || 0, side = Math.ceil(Math.max(w0, h0) * (rot ? 1.5 : 1));
  const w = rot ? side * 2 : w0, h = rot ? side * 2 : h0, ox = rot ? side : ox0, oy = rot ? side : oy0;
  const inst = L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, angle: rot, flip: !!o.flip, light: o.light ?? .85, ...(o.palette ? { palette: o.palette } : {}) });
  // 크기: o.r is the radius in tiles the effect should cover; without it, o.k scales the art as drawn
  let k = (o.k || 1) * PFX_K;
  if (o.r) k = clamp(o.r * 2 * S / (Math.max(w0, h0) * .6), .25, 3);   // the art fills about 60% of its canvas
  // 수명: looping art (auras, tornados) stops by itself after o.life or 1.2 s; nothing lives past its length + 1 s
  const life = o.life ?? (meta.loop ? 1.2 : null), hard = (o.life ?? meta.duration ?? 3) + 1;
  const e = { inst, x, y, z: o.z || 0, w, h, ox, oy, frame: L.createFrame(w, h, 0, 0), k, life, hard, t: 0, follow: o.follow, delay: o.delay || 0 };
  PFX.push(e); return e;
}
function updatePfx(dt) {
  for (const e of PFX) {
    if (e.delay > 0) { e.delay -= dt; continue; }
    e.t += dt; e.inst.update(dt);
    if (e.life != null && e.t >= e.life) e.inst.stop();
    if (e.follow) { e.x = e.follow.x; e.y = e.follow.y; }
  }
  for (let i = PFX.length - 1; i >= 0; i--) if (PFX[i].inst.done() || PFX[i].t > PFX[i].hard) PFX.splice(i, 1);
}
function drawPfx() {
  const L = window.PFXLIB; if (!L) return;
  for (const e of PFX) {
    if (e.delay > 0) continue;
    const q = project(e.x, e.y, e.z), k = e.k, x0 = Math.round(q.sx - e.ox * k), y0 = Math.round(q.sy - e.oy * k);
    const kw = Math.ceil(e.w * k), kh = Math.ceil(e.h * k);
    const xa = Math.max(clipX0, x0), xb = Math.min(clipX1, x0 + kw - 1), ya = Math.max(clipY0, y0), yb = Math.min(clipY1, y0 + kh - 1);
    if (xa > xb || ya > yb) continue;   // off screen: skip the draw too
    const f = e.frame;
    // 성능: the effect's own drawing runs at 30 fps at most; the frame is reused in between
    if (e.drawnAt == null || e.t - e.drawnAt >= 1 / 30 || e.t < e.drawnAt) { L.clearFrame(f); e.inst.draw(f); e.drawnAt = e.t; }
    const C = f.color, Lt = f.light, w = e.w, inv = 1 / k;
    // walk the screen pixels it covers (not every source pixel k×k times) and sample back into the frame
    let sx = e.sxMap; if (!sx || sx.k !== k || sx.length !== kw) { sx = e.sxMap = new Int32Array(kw); sx.k = k; for (let x = 0; x < kw; x++) sx[x] = Math.min(w - 1, (x * inv) | 0); }
    for (let iy = ya; iy <= yb; iy++) {
      const row = Math.min(e.h - 1, ((iy - y0) * inv) | 0) * w, prow = iy * W;
      for (let ix = xa; ix <= xb; ix++) {
        const n = row + sx[ix - x0], c = C[n], l = Lt[n] & 0xfcfcfc;   // light under 4 per channel is invisible: skip it
        if (!c && !l) continue;
        const pi = prow + ix; let d = pix[pi];
        const ca = c >>> 24;
        if (ca === 255) d = c;
        else if (ca) { const a = ca / 255, b1 = 1 - a; d = rgb((c & 255) * a + (d & 255) * b1, ((c >>> 8) & 255) * a + ((d >>> 8) & 255) * b1, ((c >>> 16) & 255) * a + ((d >>> 16) & 255) * b1); }
        if (l) d = rgb((d & 255) + (l & 255), ((d >>> 8) & 255) + ((l >>> 8) & 255), ((d >>> 16) & 255) + ((l >>> 16) & 255));
        pix[pi] = d;
      }
    }
  }
}

/* 스킬마다 다른 효과와 소리: one hand-picked line per skill, chosen for what the skill does, not for words in its name.
   c: at you when it fires (cr: its size in tiles) · h: on each foe it strikes (hr) · a: where it lands (size from the blow's own radius)
   f: a lasting zone · s: the sound when you cast it · hs: the sound on each foe · p: how you move · pal: a palette · fol: the cast art rides on you */
const VP = 'void', LP = 'light', FP = 'fire', CP = 'cold';
const SKILL_LOOK = {
  // 짧은검 — 그림자처럼 짧고 날카롭게
  st_shadow:  { c: 'blink-out', cr: .7, pal: VP, h: 'double-slash', hr: .6, s: 'sk_blink', p: 'lunge' },
  st_smoke:   { c: 'smoke-bomb', cr: 1.6, s: 'sk_smoke', p: 'crouch' },
  st_expose:  { h: 'hex-sigil', hr: .5, pal: VP, s: 'sk_curse', p: 'lunge' },
  st_trip:     { c: 'heavy-landing', cr: .5, h: 'blunt-hit', hr: .5, s: 'sk_sweep', hs: 'thud', p: 'crouch' },
  st_whirl:   { h: 'dagger-flurry', hr: .5, pal: VP, s: 'sk_blink', hs: 'hit_stab' },
  st_parry:   { c: 'parry', cr: .6, s: 'block', p: 'crouch' },
  st_bleed:   { h: 'claw-swipe', hr: .55, s: 'sk_whoosh', hs: 'splat', p: 'lunge' },
  st_vital:    { c: 'hit-flash', cr: .45, h: 'crit-hit', hr: .55, s: 'sk_stab', hs: 'crit', p: 'lunge' },
  st_dance:   { h: 'dagger-flurry', hr: .45, s: 'sk_whirl', hs: 'sk_tick', p: 'flurry' },
  st_veil:    { c: 'shadow-tendrils', cr: .9, pal: VP, s: 'sk_dark', p: 'crouch' },
  st_knives:  { h: 'hit-spark', hr: .4, s: 'sk_throw', hs: 'hit_stab', p: 'throw' },
  st_frenzy:  { h: 'dagger-flurry', hr: .5, s: 'sk_whoosh', hs: 'sk_tick', p: 'flurry' },
  st_u_haste: { c: 'charge-up', cr: .8, pal: VP, s: 'sk_charge', p: 'raise' },
  st_u_clones:{ c: 'smoke-bomb', cr: 1.2, pal: VP, s: 'sk_blink', p: 'raise' },
  st_u_mark:  { h: 'curse', hr: .6, pal: VP, s: 'sk_curse', p: 'raise' },
  st_u_para:  { h: 'zap-hit', hr: .8, s: 'sk_zap', hs: 'crit', p: 'lunge' },
  // 한손검 — 강철과 빛, 정직한 베기
  sl_dash:    { h: 'sword-slash', hr: .6, s: 'sk_whoosh', p: 'lunge' },
  sl_taunt:   { c: 'shield-block', cr: 1, s: 'sk_cry', p: 'raise' },
  sl_disarm:  { h: 'parry', hr: .55, s: 'sk_whoosh', hs: 'block', p: 'lunge' },
  sl_upper:   { h: 'uppercut', hr: .7, s: 'sk_whoosh', hs: 'hit_smash', p: 'upper' },
  sl_gale:    { h: 'sword-slash', hr: .55, s: 'sk_whoosh', p: 'lunge' },
  sl_counter: { c: 'parry', cr: .6, s: 'block', p: 'crouch' },
  sl_gap:      { c: 'hit-flash', cr: .4, h: 'thrust', hr: .5, s: 'sk_stab', hs: 'shell', p: 'lunge' },
  sl_pommel:  { h: 'blunt-hit', hr: .5, s: 'sk_whoosh', hs: 'thud', p: 'lunge' },
  sl_cross:   { h: 'double-slash', hr: .8, s: 'sk_whoosh', hs: 'crit', p: 'lunge' },
  sl_vow:     { c: 'divine-shield', cr: .75, s: 'sk_ward', p: 'raise' },
  sl_judge:   { h: 'smite', hr: .8, pal: LP, s: 'sk_holy', p: 'raise' },
  sl_round:   { a: 'spin-slash', s: 'sk_whirl', p: 'spin' },
  sl_u_storm: { h: 'sword-slash', hr: .6, pal: LP, s: 'sk_volley', hs: 'hit_slash', p: 'lunge' },
  sl_u_unyield:{ c: 'divine-shield', cr: .85, pal: LP, s: 'sk_shield', p: 'raise' },
  sl_u_subdue:{ c: 'mana-burst', cr: 2.4, pal: LP, s: 'sk_holy', p: 'raise' },
  sl_u_flurry:{ h: 'double-slash', hr: .5, s: 'sk_whoosh', hs: 'sk_tick', p: 'flurry' },
  // 양손검 — 무겁고 뜨겁게
  cl_spin:    { a: 'spin-slash', s: 'sk_whirl', hs: 'hit_slash', p: 'spin' },
  cl_brace:   { c: 'heavy-landing', cr: .9, s: 'sk_earth', p: 'stomp' },
  cl_break:    { c: 'charge-up', cr: .6, h: 'heavy-cleave', hr: .8, s: 'sk_heavy', hs: 'shell', p: 'slam' },
  cl_shoulder:{ h: 'blunt-hit', hr: .6, s: 'sk_whoosh', hs: 'thud', p: 'lunge' },
  cl_charge:  { h: 'heavy-cleave', hr: 1.1, pal: FP, s: 'sk_charge', hs: 'crit' },
  cl_plant:   { c: 'earth-spike', cr: 1.4, s: 'sk_earth', p: 'slam' },
  cl_cry:     { c: 'thunderclap', cr: 2.2, pal: FP, s: 'sk_cry', p: 'raise' },
  cl_leap:    { a: 'heavy-landing', h: 'heavy-cleave', hr: .8, s: 'sk_whoosh', hs: 'hit_smash', p: 'leap' },
  cl_giant:   { h: 'heavy-cleave', hr: 1.3, pal: FP, s: 'sk_whoosh', hs: 'crit', p: 'slam' },
  cl_blood:   { c: 'spirit-flame', cr: .7, pal: 'blood', s: 'sk_fire', p: 'raise' },
  cl_dread:   { c: 'implosion', cr: 2, pal: 'blood', s: 'sk_cry', p: 'raise' },
  cl_stomp:   { a: 'ground-slam', s: 'sk_earth', p: 'slam' },
  cl_u_exec:  { h: 'scythe-reap', hr: 1.3, s: 'sk_dark', hs: 'crit', p: 'slam' },
  cl_u_storm: { c: 'fire-tornado', cr: 1.3, fol: 1, life: 5, s: 'sk_whirl', hs: 'hit_slash' },
  cl_u_rift:  { a: 'earth-spike', h: 'heavy-cleave', hr: .6, s: 'sk_earth', p: 'slam' },
  cl_u_titan: { a: 'ground-slam', h: 'heavy-cleave', hr: 1.2, pal: FP, s: 'sk_charge', hs: 'kill_big', p: 'slam' },
  // 둔기 — 대지를 울리는 소리
  sm_leap:    { a: 'ground-slam', s: 'sk_whoosh', p: 'leap' },
  sm_iron:    { c: 'shield-block', cr: .85, s: 'sk_shield', p: 'raise' },
  sm_bone:     { h: 'blunt-hit', hr: .6, s: 'sk_heavy', hs: 'groggy', p: 'slam' },
  sm_quake:   { a: 'quake', s: 'sk_earth', p: 'slam' },
  sm_whirl:   { h: 'blunt-hit', hr: .45, s: 'sk_whirl', hs: 'hit_smash' },
  sm_shock:   { c: 'heavy-landing', cr: 2.2, s: 'kill_big', p: 'slam' },
  sm_dent:     { c: 'charge-up', cr: .55, h: 'hammer-smash', hr: .8, s: 'sk_heavy', hs: 'shell', p: 'slam' },
  sm_stun:     { h: 'blunt-hit', hr: .7, s: 'sk_heavy', hs: 'groggy', p: 'slam' },
  sm_hammer:  { h: 'blunt-hit', hr: .75, s: 'sk_throw', hs: 'hit_smash', p: 'throw' },
  sm_forge:   { c: 'spirit-flame', cr: .7, pal: FP, s: 'sk_fire', p: 'raise' },
  sm_quakezone:{ f: 'quake', s: 'sk_earth', p: 'slam' },
  sm_pound:   { c: 'heavy-landing', cr: .8, s: 'sk_charge', p: 'raise' },
  sm_u_meteor:{ a: 'big-explosion', s: 'sk_fall', hs: 'kill_big', p: 'raise' },
  sm_u_giant: { c: 'dirt-explosion', cr: 1.6, s: 'sk_earth', p: 'raise' },
  sm_u_collapse:{ f: 'quake', a: 'dirt-explosion', s: 'sk_earth', p: 'slam' },
  sm_u_aval:  { a: 'earth-spike', s: 'sk_earth', hs: 'hit_smash', p: 'slam' },
  // 창 — 번개처럼 곧게
  th_leap:    { h: 'thrust', hr: .8, s: 'sk_whoosh', p: 'leap' },
  th_wall:    { c: 'spark-arc', cr: .7, life: 1, s: 'sk_zap', p: 'crouch' },
  th_pull:    { h: 'whip-crack', hr: .8, s: 'sk_throw', hs: 'hit_stab', p: 'throw' },
  th_shaft:   { a: 'spear-sweep', s: 'sk_whoosh', hs: 'thud' },
  th_flurry:  { h: 'thrust', hr: .55, s: 'sk_whoosh', hs: 'sk_tick', p: 'flurry' },
  th_sweep:   { a: 'spear-sweep', s: 'sk_whoosh', p: 'spin' },
  th_leg:      { c: 'spark-arc', cr: .5, h: 'zap-hit', hr: .45, s: 'sk_stab', hs: 'sk_zap', p: 'lunge' },
  th_vault:   { a: 'heavy-landing', s: 'sk_whoosh', p: 'leap' },
  th_javelin: { c: 'charge-up', cr: .6, h: 'zap-hit', hr: .45, s: 'sk_thunder', p: 'crouch' },
  th_twirl:   { c: 'electrified', cr: .9, fol: 1, life: 2, s: 'sk_whirl', hs: 'sk_zap' },
  th_skewer:   { h: 'thrust', hr: .7, s: 'sk_stab', hs: 'splat', p: 'lunge' },
  th_stake:   { h: 'thrust', hr: .85, s: 'sk_whoosh', hs: 'kill_big', p: 'lunge' },
  th_u_dragon:{ c: 'charge-up', cr: .9, h: 'zap-hit', hr: .7, s: 'sk_thunder', p: 'lunge' },
  th_u_phalanx:{ c: 'shield-block', cr: 1.1, s: 'sk_shield', p: 'stomp' },
  th_u_rain:  { f: 'lightning-strike', h: 'zap-hit', hr: .5, s: 'sk_thunder', hs: 'sk_zap', p: 'raise' },
  th_u_thunder:{ a: 'thunderclap', h: 'lightning-strike', hr: .9, s: 'sk_thunder', p: 'leap' },
  // 활 — 바람과 깃
  bw_multi:   { h: 'hit-spark', hr: .45, s: 'sk_volley' },
  bw_back:     { c: 'heavy-landing', cr: .6, h: 'hit-spark', hr: .45, s: 'sk_dodge' },
  bw_trap:    { f: 'root-snare', s: 'salvage', p: 'crouch' },
  bw_kb:       { h: 'blunt-hit', hr: .7, s: 'sk_knock', hs: 'thud', p: 'crouch' },
  bw_pierce:   { h: 'thrust', hr: .6, s: 'sk_pierce', hs: 'hit_stab', p: 'lunge' },
  bw_smoke:   { a: 'smoke-bomb', s: 'sk_smoke' },
  bw_mark:     { h: 'hex-sigil', hr: .5, s: 'sk_markshot', hs: 'sk_curse' },
  bw_heavy:   { h: 'crit-hit', hr: .8, s: 'draw', hs: 'hit_smash', p: 'crouch' },
  bw_snipe:   { h: 'bullet-impact', hr: .9, s: 'draw', hs: 'crit', p: 'crouch' },
  bw_leap:     { f: 'thorns', s: 'sk_dodge' },
  bw_rain:    { f: 'icicle-fall', pal: 'steel', s: 'sk_volley', hs: 'hit_shoot' },
  bw_seek:    { h: 'hit-spark', hr: .5, s: 'sk_volley' },
  bw_u_barrage: { h: 'small-explosion', hr: .8, pal: FP, s: 'sk_volley', hs: 'kill_big', p: 'raise' },
  bw_u_hawk:  { c: 'feather-burst', cr: 1, s: 'sk_whoosh', p: 'raise' },
  bw_u_sky:   { f: 'star-fall', s: 'sk_volley', p: 'raise' },
  bw_u_cannon:{ h: 'zap-hit', hr: .45, pal: LP, s: 'sk_beam_on', hs: 'hit_shoot', p: 'crouch' },
  // 지팡이 — 원소를 부리는 법사
  sf_fire:    { h: 'hit-spark', hr: .45, pal: FP, s: 'sk_fire', hs: 'hit_fist', p: 'lunge' },
  sf_ward:    { c: 'divine-shield', cr: .8, pal: CP, s: 'sk_ward', p: 'raise' },
  sf_frost:   { c: 'frost-nova', cr: 2.4, h: 'ice-shatter', hr: .45, s: 'sk_ice', p: 'slam' },
  sf_gust:    { c: 'leaf-storm', cr: 1, h: 'hit-spark', hr: .4, s: 'sk_whoosh', hs: 'thud', p: 'lunge' },
  sf_chain:   { h: 'zap-hit', hr: .55, s: 'sk_zap', hs: 'sk_zap', p: 'lunge' },
  sf_blink:   { s: 'sk_blink' },
  sf_burn:    { f: 'fire-ring', s: 'sk_fire', p: 'raise' },
  sf_spike:   { a: 'earth-spike', h: 'blunt-hit', hr: .45, s: 'sk_earth', p: 'slam' },
  sf_flame:   { h: 'hit-spark', hr: .35, pal: FP, s: 'sk_fire', hs: 'hit_fist', p: 'lunge' },
  sf_ice:     { c: 'freeze', cr: .8, s: 'sk_ice', p: 'raise' },
  sf_twister: { f: 'tornado', s: 'sk_whirl', p: 'raise' },
  sf_bolt:    { h: 'zap-hit', hr: .6, s: 'sk_charge', hs: 'crit', p: 'raise' },
  sf_u_meteor:{ c: 'charge-up', cr: .9, pal: FP, h: 'hit-spark', hr: .5, s: 'sk_fall', p: 'raise' },
  sf_u_aegis: { c: 'rune-circle', cr: 1.2, fol: 1, life: 6, pal: VP, s: 'sk_ward', p: 'raise' },
  sf_u_blizzard:{ f: 'snowflake-burst', s: 'sk_ice', p: 'raise' },
  sf_u_storm: { c: 'charge-up', cr: 1, pal: LP, s: 'sk_thunder', p: 'raise' },
  // 방패 — 금속이 울리는 수호
  sh_throw:   { h: 'parry', hr: .55, s: 'sk_throw', hs: 'block', p: 'throw' },
  sh_raise:   { c: 'shield-block', cr: .8, s: 'sk_shield', p: 'raise' },
  sh_shout:   { c: 'mana-burst', cr: 2, pal: LP, s: 'sk_cry', p: 'raise' },
  sh_bash:     { h: 'blunt-hit', hr: .6, s: 'sk_bash', hs: 'thud', p: 'lunge' },
  sh_riposte: { c: 'parry', cr: .7, s: 'sk_shield', p: 'crouch' },
  sh_barrier: { c: 'divine-shield', cr: .8, s: 'sk_ward', p: 'raise' },
  sh_blind:   { c: 'hit-flash', cr: 1.2, h: 'hit-flash', hr: .6, s: 'sk_holy', p: 'raise' },
  sh_charge:  { c: 'shield-block', cr: .7, life: 3, fol: 1, h: 'blunt-hit', hr: .45, s: 'sk_shield', hs: 'thud', p: 'crouch' },
  sh_reflect: { c: 'shield-block', cr: 1, life: 2, s: 'sk_shield', p: 'raise' },
  sh_anchor:  { c: 'rune-circle', cr: 1, life: 1.5, s: 'sk_earth', p: 'stomp' },
  sh_smite:    { c: 'hit-flash', cr: .6, h: 'smite', hr: .8, pal: LP, s: 'sk_bash', hs: 'sk_holy', p: 'slam' },
  sh_slam:     { a: 'ground-slam', s: 'sk_heavy', hs: 'thud', p: 'slam' },
  sh_u_storm: { c: 'rune-circle', cr: 1.6, fol: 1, life: 6, pal: LP, h: 'shield-block', hr: .5, s: 'sk_whirl', hs: 'block' },
  sh_u_fort:  { c: 'holy-pillar', cr: 1.2, s: 'sk_holy', p: 'raise' },
  sh_u_subdue:{ c: 'hex-sigil', cr: 2.2, pal: LP, s: 'sk_curse', p: 'raise' },
  sh_u_giant: { a: 'smite', s: 'sk_fall', hs: 'kill_big', p: 'raise' },
};
const BLOOD_PAL = ['#2a0a0e', '#5c1018', '#8f1a22', '#c42a2a', '#e8584a', '#f8a08a', '#ffffff'];
const STEEL_PAL = ['#16161c', '#34343e', '#5a5a66', '#8a8a96', '#c0bcae', '#e8e2d0', '#ffffff'];   // 화살비: falling arrowheads in grey steel and pale wood
const palOf = n => n === VP ? VOID_PAL : n === 'blood' ? BLOOD_PAL : n === 'steel' ? STEEL_PAL : n ? ELEM_PAL[n] : null;
const SKILL_FX = {};
for (const s of SKILL_LIST) {
  const L = SKILL_LOOK[s.id] || {};
  SKILL_FX[s.id] = { cast: L.c, hit: L.h, area: L.a, field: L.f, pose: L.p, cr: L.cr || .8, hr: L.hr || .5, pal: L.pal, fol: !!L.fol, life: L.life, snd: L.s, hsnd: L.hs, castOn: !!L.c };
}
// the skill being cast right now (also carried by its queued hits and its arrows)
function fxOf() { return G.curSk ? SKILL_FX[G.curSk] : null; }
/* 스킬 손맛 (12/1): one rule for every skill, so a higher tier and a higher rank always feel heavier.
   소리 크기: the skill sounds were cut at very different loudness (measured with ffmpeg ebur128: 17 dB apart, a 3-tier
   swish under a 3-tier meteor), so each cast and hit sound is played at a set loudness for its tier instead.
   첫 타격: the first foe a cast strikes gets the tier's weight — a stop-frame, a shake, a thump that deepens by tier,
   a ring in the role colour; ranks 3+ add sparks. 최대 랭크(5): a small gold flourish when you cast it. */
const SK_TW = { 3: 0, 6: 1, 10: 2, 15: 2, 20: 3 };
const SK_CAST_DB = [-23, -22, -21, -20];
const SND_LUFS = { block: -31.3, bow: -32.3, crit: -24.3, draw: -28.9, groggy: -24.9, heavy: -31.5, hit_fist: -26.2, hit_shoot: -30.5, hit_slash: -22.7, hit_smash: -23.8, hit_stab: -27.6,
  jab: -27.9, kill_big: -21.8, roll: -26.7, salvage: -26, shell: -28.2, sk_beam_on: -25.8, sk_blink: -22.4, sk_charge: -21.9, sk_cry: -23.8, sk_curse: -26.7, sk_dark: -20.2, sk_earth: -24.6,
  sk_fall: -16.7, sk_fire: -26.4, sk_holy: -26.2, sk_ice: -27.1, sk_shield: -28.2, sk_smoke: -25, sk_throw: -25.2, sk_thunder: -29.3, sk_tick: -31.4, sk_volley: -19.8, sk_ward: -24.1,
  sk_whirl: -23.4, sk_whoosh: -21.3, sk_zap: -29.4, splat: -24.2, swish: -33.6, thud: -29.5,
  sk_swing: -23.8, sk_swing_h: -22.3, sk_stab: -24.8, sk_sweep: -26.1, sk_heavy: -22.4, sk_bash: -28, sk_pierce: -22.8, sk_knock: -26.1, sk_markshot: -28.6,
  sk_heavyshot: -24.1, sk_boomshot: -32, sk_dodge: -23.7 };
const sndGain = (kind, db) => SND_LUFS[kind] == null ? .8 : clamp(Math.pow(10, (db - SND_LUFS[kind]) / 20), .4, 2.6);
const SK_STOP = [.025, .04, .055, .075], SK_SHAKE = [0, .05, .1, .18];
function skPunch(x, y) {
  const q = G.skPunch; if (!q || q.id !== G.curSk || q.done || G.time - q.t > 3) return;
  q.done = true;
  const s = SKILLS[q.id], col = hexRGB(ROLE_C[s.role]);
  G.hitstop = Math.max(G.hitstop, SK_STOP[q.tw] + .004 * (q.rk - 1)); G.shake = Math.max(G.shake, SK_SHAKE[q.tw]); padRumble(.15 + .2 * q.tw, .3, 60 + 30 * q.tw);
  if (q.tw) { sound('sk_hit' + (q.tw + 1), .85 + .05 * (q.rk - 1)); G.fx.push({ type: 'ring', x, y, t0: G.time, r: .6 + .3 * q.tw, col, T: .28 }); }
  if (q.rk >= 3) for (let n = 0; n < 2 + q.rk * 2; n++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 2.5; G.sparks.push({ x, y, z: .7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 3, t: 0, life: .3 + Math.random() * .2, color: n % 2 ? col : [255, 240, 200], small: true }); }
}
function masteredFlourish(s) {   // 최대 랭크: gold motes spiral up round you and a soft chime
  const p = G.player; sound('sk_mastered', .9);
  for (let n = 0; n < 12; n++) { const a = n / 12 * 6.283, r = .55; G.sparks.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: .2 + (n % 3) * .25, vx: -Math.sin(a) * 1.4, vy: Math.cos(a) * 1.4, vz: 2.2 + (n % 4) * .35, t: 0, life: .55, color: n % 3 ? [255, 214, 110] : hexRGB(ROLE_C[s.role]), small: true }); }
}
const fxSeen = new Map();
function skFx(kind, x, y, z, o) {
  const f = fxOf(); if (!f || !f[kind]) return;
  const key = G.curSk + kind + Math.round(x * 2) + ',' + Math.round(y * 2), now = G.time;
  if (now - (fxSeen.get(key) || -9) < .2) return; fxSeen.set(key, now);
  if (fxSeen.size > 400) fxSeen.clear();
  const el = kind === 'hit' ? gearElem() : null, pal = palOf(runePal(G.curSk) || f.pal) || (el ? ELEM_PAL[el] : null);
  // 크기: a hit covers about one foe, an area its blow's own radius, never the whole screen.
  // 단계·랭크(12/1): a higher tier and every rank past the first paint it a little larger, so mastery shows
  const sk = SKILLS[G.curSk], ult = sk && sk.tier === 20, tw = SK_TW[sk ? sk.tier : 3] || 0, rk = Math.max(1, rankOf(G.curSk));
  const grow = kind === 'hit' ? 1 + .05 * Math.min(tw, 2) + .05 * (rk - 1) : 1 + .04 * (rk - 1);
  const r = (kind === 'hit' ? f.hr : kind === 'area' ? Math.min(ult ? 4 : 3.2, ((o && o.r) || 2) * (ult ? 1.1 : .8)) : (o && o.r) || 1.5) * (ult ? 1.5 : 1) * grow;
  const { r: _r, ...rest } = o || {};
  pfx(f[kind], x, y, { z, r, life: kind === 'hit' ? .9 : 1.5, ...(pal ? { palette: pal } : {}), ...rest });   // 스킬 이펙트는 길어야 2초 남짓
  if (kind === 'hit' && f.hsnd) sound(f.hsnd, sndGain(f.hsnd, -25 + tw));
  if (kind === 'hit') skPunch(x, y);
  if (el) for (let n = 0; n < 5; n++) { const a = Math.random() * 6.283; G.sparks.push({ x, y, z: z + .2, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, vz: 1.5 + Math.random() * 2, t: 0, life: .35, color: el === 'fire' ? [255, 150, 60] : el === 'cold' ? [170, 225, 255] : [255, 240, 130], small: true }); }
}
// 스킬 동작: leap, slam, raise, crouch, lunge (spin uses spinBody)
function skillPose(s) {
  const f = SKILL_FX[s.id], p = G.player; if (!f || !f.pose) return;
  if (f.pose === 'spin') { spinBody(.35); return; }
  p.sPose = { k: f.pose, t0: G.time, T: { leap: .55, slam: .5, raise: .6, crouch: .55, lunge: .35, throw: .45, upper: .5, flurry: .6, stomp: .5 }[f.pose] };
}
function applySkillPose(p, o) {
  const sp = p.sPose; if (!sp) return;
  const u = (G.time - sp.t0) / sp.T; if (u >= 1 || u < 0) { if (u >= 1) p.sPose = null; return; }
  const bell = Math.sin(u * Math.PI);
  // 체중: every skill pose loads and drives the weight, so the whole body takes part
  const pre = u < .35 ? Math.sin(u / .35 * Math.PI / 2) : 1 - (u - .35) / .65;
  o.shift = (o.shift || 0) + ({ leap: u < .2 ? -.15 * bell * 2 : .12 * bell, slam: u < .45 ? -.18 * pre : .22 * (1 - u) * 1.8, raise: -.06 * bell, crouch: -.1 * bell, lunge: .28 * bell }[sp.k] || 0);
  o.twist = (o.twist || 0) + ({ slam: u < .45 ? -.3 * pre : .15 * (1 - u), lunge: .25 * bell, crouch: -.2 * bell }[sp.k] || 0);
  o.look = 0;
  if (sp.k === 'leap') { o.z = (o.z || 0) + bell * 1.5; o.crouch = (o.crouch || 0) + (u < .18 ? u / .18 * .45 : u > .82 ? (u - .82) / .18 * .55 : 0); o.armR = lerp(o.armR || 0, 2.5, bell); o.armL = lerp(o.armL || 0, 2.3, bell); o.lean = (o.lean || 0) + .3 * bell; o.gaitK = 0; }
  else if (sp.k === 'slam') { const up = u < .45 ? EASE.outQuad(u / .45) : 1 - EASE.inQuad((u - .45) / .55); o.armR = lerp(.4, 3, up); o.armL = lerp(.3, 2.8, up); o.lean = u < .45 ? -.25 * up : .55 * (1 - up); o.crouch = (o.crouch || 0) + (u > .45 ? .45 * Math.sin((u - .45) / .55 * Math.PI) : 0); o.z = (o.z || 0) + (u < .45 ? .35 * up : 0); o.gaitK = 0; }
  else if (sp.k === 'raise') { o.armR = lerp(o.armR || 0, 2.7, bell); o.armL = lerp(o.armL || 0, 2.7, bell); o.lean = (o.lean || 0) - .3 * bell; o.z = (o.z || 0) + .12 * bell; }
  else if (sp.k === 'crouch') { o.crouch = (o.crouch || 0) + .5 * bell; o.lean = (o.lean || 0) + .25 * bell; o.stance = lerp(o.stance || .2, .55, bell); o.gaitK = (o.gaitK || 0) * (1 - bell); }
  // 새 동작 (12/1): 던지기 · 올려치기 · 난타 · 발 구르기
  else if (sp.k === 'throw') { const back = u < .4, k = back ? EASE.outQuad(u / .4) : 1 - EASE.inQuad((u - .4) / .6);   // 크게 젖혔다가 몸을 던지듯 앞으로
    o.armR = back ? lerp(o.armR || 0, 2.9, k) : lerp(1.1, 2.9, k); o.lean = (o.lean || 0) + (back ? -.22 * k : .42 * (1 - k)); o.twist = (o.twist || 0) + (back ? -.4 * k : .35 * (1 - k)); o.stance = lerp(o.stance || .2, .6, bell); }
  else if (sp.k === 'upper') { const lo = u < .35, k = lo ? u / .35 : EASE.outQuad((u - .35) / .65);   // 낮게 웅크렸다가 칼을 하늘로 쳐올리며 솟구치기
    o.crouch = (o.crouch || 0) + (lo ? .45 * k : .45 * (1 - k)); o.armR = lo ? lerp(o.armR || 0, .2, k) : lerp(.2, 3, Math.min(1, k * 1.4)); o.lean = (o.lean || 0) + (lo ? .25 * k : .25 - .5 * k); o.z = (o.z || 0) + (lo ? 0 : Math.sin(k * Math.PI) * .3); }
  else if (sp.k === 'flurry') { const w = Math.sin(u * Math.PI * 10);   // 난타: 허리를 좌우로 빠르게 비틀며 연달아 찌르기
    o.lean = (o.lean || 0) + .35 * bell; o.stance = lerp(o.stance || .2, .62, bell); o.twist = (o.twist || 0) + .32 * w * bell; o.armR = lerp(o.armR || 0, 1.45 + .35 * Math.sin(u * Math.PI * 10 + 1), bell); o.shift = (o.shift || 0) + .08 * w * bell; }
  else if (sp.k === 'stomp') { const up = u < .4, k = up ? EASE.outQuad(u / .4) : (u - .4) / .6;   // 발 구르기: 발끝으로 몸을 세웠다가 쿵 내려앉기
    o.z = (o.z || 0) + (up ? .2 * k : .2 * Math.max(0, 1 - k * 4)); o.crouch = (o.crouch || 0) + (up ? 0 : .5 * Math.sin(Math.min(1, k * 1.6) * Math.PI)); o.armR = lerp(o.armR || 0, up ? .9 : .5, bell); o.armL = lerp(o.armL || 0, up ? .9 : .4, bell); o.stance = lerp(o.stance || .2, .7, bell); o.lean = (o.lean || 0) + (up ? -.1 * k : .18 * (1 - k)); }
  else if (sp.k === 'lunge') { o.lean = (o.lean || 0) + .65 * bell; o.stance = lerp(o.stance || .2, .7, bell); o.crouch = (o.crouch || 0) + .2 * bell; o.armR = lerp(o.armR || 0, 1.55, bell); }
}
// the weapon's element (기획: 속성 전환): gear that leans on one element dresses every skill in it
function gearElem() { const f = ST.fire || 0, c = ST.cold || 0, l = ST.light || 0, m = Math.max(f, c, l); return m < 12 ? null : m === f ? 'fire' : m === c ? 'cold' : 'light'; }
const ELEM_FX = { fire: 'fire-ring', cold: 'frost-nova', light: 'thunderclap' }, ELEM_HIT = { fire: 'spirit-flame', cold: 'ice-shatter', light: 'zap-hit' };
const AOE = 1.2;   // 스킬 범위 (맵·몹이 늘어 1.2로): every skill reaches this much further than it used to

// C 슬롯: one shield skill, the one picked last (or set with a click in the U window)
function cSkill() { const st = skillState(), pk = st.picks.shield || {}; if (st.cTier && st.cTier !== 15 && pk[st.cTier]) return pk[st.cTier]; for (const t of [20, 10, 6, 3]) if (pk[t]) return pk[t]; return null; }
// which skill a slot holds right now
/* ---------- skill icons: a 28 px pixel badge per skill. A bevelled disc in the role colour with a gilt rim,
   the motif of what the skill does in the middle (dash, spin, guard, mark, stun, shot, cloud, charge…),
   and the weapon it belongs to in the corner, drawn with the item icons' own pixels. ---------- */
const SKILL_ICON_WEAPON = { stab: 'wpn_dg_001', slash: 'wpn_1h_001', cleave: 'wpn_2h_001', smash: 'wpn_mc_001', thrust: 'wpn_sp_001', shoot: 'wpn_bw_001', staff: 'wpn_st_001', shield: 'shd_001' };
const MOTIF_RULES = [
  ['rain', /화살비/], ['drop', /출혈|피\b|광전사/], ['eye', /약점|노출|표식|표적|심판|지정/], ['shout', /함성|외침|도발|위압|울림/],
  ['quake', /지진|대지|진동|충격/], ['leap', /도약|장대|뛰기/], ['hammer', /망치|강타|내려찍기|찍기|박기/], ['reflect', /반사|반격|받아치기|흘려|되돌아/],
  ['xcut', /십자|난도질|칼춤|연속|질풍|거인/], ['pierce', /찌르기|꿰뚫|관통|틈/], ['bow2', /다중|유도|넉백|사격/],
  ['charge', /모아|저격|무거운 화살|급소/], ['spin', /회전|회오리|바퀴|휩쓸|칼춤|회오리/], ['shot', /화살|투척|던지기|사격|유도|관통|창 투척|단검 투척/],
  ['cloud', /연막|지대|장막|덫|화살비/], ['dash', /돌진|도약|걸음|장대|후퇴|뛰기/], ['mark', /표식|노출|약점|깨기|찌그러|틈|다리|심판|위압|함성|표적|출혈|해제|외침|도발|뼈/],
  ['stun', /기절|강타|지진|찍기|밀치기|돌격|발 걸기|올려|자루|망치질|대지|충격|말뚝|넉백/], ['guard', /자세|두르기|올리기|맹세|피|인내|흘려|막|보호|고정|반사|받아|창벽|버티기/],
];
function skillMotif(s) { const t = s.name + ' ' + s.id; for (const [m, re] of MOTIF_RULES) if (re.test(t)) return m; return 'cut'; }
const skillIconCache = new Map();
// every skill gets its own icon: skills that share a motif, weapon and tier are told apart by a variant
// (mirrored, a ring of sparks, a second small glyph) and by an accent colour from their name
let skillVariantOf = null;
function skillVariant(id) {
  if (!skillVariantOf) {
    skillVariantOf = {}; const n = {};
    for (const s of SKILL_LIST) { const k = skillMotif(s) + '|' + s.w + '|' + (s.tier >= 20 ? 5 : s.tier >= 15 ? 4 : s.tier >= 10 ? 3 : s.tier >= 6 ? 2 : 1); skillVariantOf[s.id] = n[k] = (n[k] == null ? 0 : n[k] + 1); }
  }
  return skillVariantOf[id] || 0;
}
function skillIconURL(id) {
  if (skillIconCache.has(id)) return skillIconCache.get(id);
  const s = SKILLS[id]; if (!s) return '';
  const N = 28, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), col = hexRGB(ROLE_C[s.role]);
  const css = (r, gg, b) => `rgb(${r | 0},${gg | 0},${b | 0})`, mix = (a, b, k) => css(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  let flipX = false;
  const px0 = (x, y, f) => { if (x >= 0 && y >= 0 && x < N && y < N) { g.fillStyle = f; g.fillRect(x, y, 1, 1); } };
  const px = (x, y, f) => px0(flipX ? 30 - x : x, y, f);
  // the disc: four hard steps lit from the top left, a dark rim, a gilt ring
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x + .5 - 14) / 13, dy = (y + .5 - 14) / 13, d = Math.hypot(dx, dy);
    if (d > 1) continue;
    if (d > .9) { px(x, y, (dx + dy < -.2) ? '#f2d898' : '#8a6430'); continue; }
    if (d > .83) { px(x, y, '#1a1008'); continue; }
    const l = -.6 * dx - .7 * dy - d * .25;
    px(x, y, l > .35 ? mix([20, 14, 10], col, .62) : l > -.05 ? mix([20, 14, 10], col, .45) : l > -.45 ? mix([20, 14, 10], col, .3) : mix([20, 14, 10], col, .18));
  }
  const W = '#fff8e4', B = mix(col, [255, 255, 255], .45), D = '#1a1008';
  const dot = (x, y, f = W) => { px(x + 1, y + 1, D); px(x, y, f); };
  const line = (x0, y0, x1, y1, f = W) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) px(Math.round(lerp(x0, x1, i / n)) + 1, Math.round(lerp(y0, y1, i / n)) + 1, D); for (let i = 0; i <= n; i++) px(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), f); };
  const arc = (cx, cy, r, a0, a1, f = W) => { for (let a = a0; a <= a1; a += .08) px(Math.round(cx + Math.cos(a) * r) + 1, Math.round(cy + Math.sin(a) * r) + 1, D); for (let a = a0; a <= a1; a += .08) px(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), f); };
  const m = skillMotif(s), cx = 15, cy = 11, v = skillVariant(id);
  let hsh = 0; for (const ch of id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  const ACC = ['#9ad8ff', '#ffb050', '#ffe66e', '#c8a0ff', '#8ef0b0', '#ff8a8a'][hsh % 6];
  flipX = v % 2 === 1;
  if (m === 'rain') { for (const o of [-6, 0, 6]) { line(cx + o, cy - 8, cx + o, cy + 4); line(cx + o, cy + 4, cx + o - 2, cy + 2, B); line(cx + o, cy + 4, cx + o + 2, cy + 2, B); } }
  else if (m === 'drop') { for (let y = -7; y <= 5; y++) { const w = y < -1 ? Math.round((y + 7) * .6) : Math.round(Math.sqrt(Math.max(0, 25 - (y - 1) * (y - 1) * 1.2))); line(cx - w, cy + y, cx + w, cy + y, y > 2 ? B : '#e04838'); } dot(cx - 2, cy, W); }
  else if (m === 'eye') { arc(cx, cy + 6, 9, -2.5, -.65); arc(cx, cy - 6, 9, .65, 2.5); arc(cx, cy, 3, 0, 6.3, B); dot(cx, cy); }
  else if (m === 'shout') { line(cx - 8, cy - 2, cx - 4, cy - 2); line(cx - 8, cy + 2, cx - 4, cy + 2); line(cx - 4, cy - 2, cx, cy - 6); line(cx - 4, cy + 2, cx, cy + 6); line(cx, cy - 6, cx, cy + 6); arc(cx + 1, cy, 4, -1, 1, B); arc(cx + 1, cy, 7, -1, 1); }
  else if (m === 'quake') { line(cx - 9, cy + 4, cx + 9, cy + 4, B); line(cx - 1, cy + 4, cx + 2, cy); line(cx + 2, cy, cx - 2, cy - 3); line(cx - 2, cy - 3, cx + 1, cy - 7); line(cx - 6, cy + 4, cx - 8, cy); line(cx + 5, cy + 4, cx + 8, cy + 1); }
  else if (m === 'leap') { arc(cx, cy + 6, 8, -3.0, -.3); line(cx + 7, cy + 3, cx + 7, cy - 1); line(cx + 7, cy + 3, cx + 3, cy + 3); line(cx - 9, cy + 7, cx + 9, cy + 7, B); }
  else if (m === 'hammer') { line(cx - 7, cy + 7, cx + 2, cy - 2, B); for (let k = -3; k <= 3; k++) line(cx + 1 + k, cy - 5 - k, cx + 4 + k, cy - 2 - k); line(cx + 7, cy + 2, cx + 9, cy + 4); line(cx + 5, cy + 4, cx + 6, cy + 7); }
  else if (m === 'reflect') { arc(cx, cy, 6, -2.4, 2.4); line(cx - 5, cy + 4, cx - 8, cy + 4); line(cx - 5, cy + 4, cx - 5, cy + 7); line(cx - 9, cy - 6, cx - 2, cy - 1, B); }
  else if (m === 'xcut') { line(cx - 7, cy - 7, cx + 7, cy + 7); line(cx + 7, cy - 7, cx - 7, cy + 7); line(cx - 7, cy - 5, cx + 5, cy + 7, B); }
  else if (m === 'pierce') { line(cx - 9, cy, cx + 6, cy); line(cx + 6, cy - 3, cx + 9, cy); line(cx + 6, cy + 3, cx + 9, cy); arc(cx + 1, cy, 4, -1.2, 1.2, B); arc(cx + 1, cy, 4, 1.9, 4.4, B); }
  else if (m === 'bow2') { arc(cx - 3, cy, 8, -1.3, 1.3); line(cx - 1, cy - 8, cx - 1, cy + 8, B); line(cx - 6, cy, cx + 9, cy); line(cx + 9, cy, cx + 6, cy - 3); line(cx + 9, cy, cx + 6, cy + 3); }
  else if (m === 'dash') { for (const o of [0, 5]) { line(cx - 6 + o, cy - 4, cx - 2 + o, cy, o ? W : B); line(cx - 2 + o, cy, cx - 6 + o, cy + 4, o ? W : B); } line(cx - 10, cy, cx - 5, cy, B); }
  else if (m === 'spin') { arc(cx, cy, 6, -2.6, 2.2); arc(cx, cy, 3, .4, 4.4, B); line(cx + 3, cy + 6, cx + 5, cy + 3); line(cx + 3, cy + 6, cx + 6, cy + 7); }
  else if (m === 'guard') { line(cx - 5, cy - 5, cx + 5, cy - 5); line(cx - 5, cy - 5, cx - 5, cy + 1); line(cx + 5, cy - 5, cx + 5, cy + 1); line(cx - 5, cy + 1, cx, cy + 6); line(cx + 5, cy + 1, cx, cy + 6); line(cx, cy - 3, cx, cy + 3, B); line(cx - 3, cy - 1, cx + 3, cy - 1, B); }
  else if (m === 'mark') { arc(cx, cy, 6, 0, 6.3); arc(cx, cy, 3, 0, 6.3, B); line(cx, cy - 9, cx, cy - 7); line(cx, cy + 7, cx, cy + 9); line(cx - 9, cy, cx - 7, cy); line(cx + 7, cy, cx + 9, cy); dot(cx, cy); }
  else if (m === 'stun') { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, L = k % 2 ? 4 : 7; line(cx + Math.round(Math.cos(a) * 2), cy + Math.round(Math.sin(a) * 2), cx + Math.round(Math.cos(a) * L), cy + Math.round(Math.sin(a) * L), k % 2 ? B : W); } dot(cx, cy); }
  else if (m === 'shot') { line(cx - 8, cy + 6, cx + 6, cy - 6); line(cx + 6, cy - 6, cx + 2, cy - 6); line(cx + 6, cy - 6, cx + 6, cy - 2); line(cx - 8, cy + 6, cx - 8, cy + 3, B); line(cx - 8, cy + 6, cx - 5, cy + 6, B); }
  else if (m === 'cloud') { arc(cx - 3, cy + 1, 3, 2.6, 5.5); arc(cx + 2, cy - 1, 4, 3.6, 6.6); arc(cx + 5, cy + 2, 2.5, 4.8, 8); line(cx - 6, cy + 4, cx + 7, cy + 4); line(cx - 4, cy + 7, cx + 4, cy + 7, B); }
  else if (m === 'charge') { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + .3; line(cx + Math.round(Math.cos(a) * 8), cy + Math.round(Math.sin(a) * 8), cx + Math.round(Math.cos(a) * 4), cy + Math.round(Math.sin(a) * 4), B); } arc(cx, cy, 2, 0, 6.3); dot(cx, cy); }
  else { arc(cx - 2, cy + 6, 9, -1.4, -.1); arc(cx - 2, cy + 6, 7, -1.3, -.2, B); }
  flipX = false;
  const vv = Math.floor(v / 2) % 4;
  if (vv === 1) for (let k = 0; k < 5; k++) { const a = -1.9 + k * .45; dot(Math.round(cx + Math.cos(a) * 10), Math.round(cy + Math.sin(a) * 10), ACC); }
  else if (vv === 2) { line(cx + 6, cy - 9, cx + 6, cy - 5, ACC); line(cx + 4, cy - 7, cx + 8, cy - 7, ACC); }
  else if (vv === 3) { dot(cx - 8, cy - 7, ACC); dot(cx - 6, cy - 9, ACC); dot(cx - 9, cy - 4, ACC); }
  if (v >= 8) arc(cx, cy, 9, 3.6, 5.2, ACC);
  px0(23, 4, ACC); px0(24, 5, ACC); px0(22, 5, ACC); px0(23, 6, ACC);   // the skill's own accent jewel, top right
  // the weapon, small, bottom left, on a dark plate
  const wg = iconGrid(SKILL_ICON_WEAPON[s.w]);
  for (let y = 0; y < 16; y += 2) for (let x = 0; x < 16; x += 2) {
    const v = wg[y][x] !== '.' ? wg[y][x] : wg[y + 1] && wg[y + 1][x + 1] !== '.' ? wg[y + 1][x + 1] : '.';
    if (v === '.') continue;
    px(3 + x / 2, 17 + y / 2, ICON_COLORS[v]);
  }
  // tier pips along the bottom: 1, 2 or 3 gold dots
  const tiers = s.tier >= 20 ? 5 : s.tier >= 15 ? 4 : s.tier >= 10 ? 3 : s.tier >= 6 ? 2 : 1;
  const sp = tiers > 3 ? 2 : 3, x0 = tiers > 3 ? 15 : 17;
  for (let k = 0; k < tiers; k++) { px(x0 + k * sp, 23, '#ffe7a8'); px(x0 + 1 + k * sp, 23, '#b08436'); px(x0 + k * sp, 24, '#7a5a28'); }
  const url = c.toDataURL(); skillIconCache.set(id, url); return url;
}
// 단축키 칸 2~9: skills dragged in from the U window. A skill only fires with its own weapon (or shield) in hand.
const HOT_N = 8, HOT_KEYS = ['2', '3', '4', '5', '6', '7', '8', '9'];
function hotbar() { if (!C.hotbar || C.hotbar.length !== HOT_N) C.hotbar = Array(HOT_N).fill(null); return C.hotbar; }
function hotUsable(id) { const s = SKILLS[id]; if (!s) return false; if (s.w === 'shield') return hasShield() && (rankOf(id) > 0 || pickOf('shield', s.tier) === id); return s.w === weaponKind() && (rankOf(id) > 0 || pickOf(s.w, s.tier) === id); }
function hotPlace(id, i) {
  const hb = hotbar(), from = hb.indexOf(id);
  if (i == null) { if (from >= 0) return; i = hb.indexOf(null); if (i < 0) return; }
  if (from >= 0) hb[from] = hb[i];   // dragging onto a filled slot swaps the two
  hb[i] = id; saveDirty = true; skillBarKey = '';
}
function hotSeed() {   // first time: whatever the old keys held goes into 2, 3, 4, 5, 6
  if (C.hotbar) return;
  hotbar();
  for (const k of MASTERY_KINDS) { const pk = (skillState().picks || {})[k] || {}; for (const t of SKILL_TIERS) if (pk[t] && t !== 15) hotPlace(pk[t]); }
}
function slotSkill(slot) {
  if (slot[0] === 'h') { const id = hotbar()[+slot.slice(1)]; return id && hotUsable(id) ? id : null; }
  if (slot === 'c') return hasShield() ? cSkill() : null;
  const tier = +Object.keys(SLOT_OF_TIER).find(t => SLOT_OF_TIER[t] === slot);
  return pickOf(weaponKind(), tier);
}
function useSlot(slot) {
  const p = G.player;
  if (p.chan) return;
  if (G.over || G.paused || p.roll > 0 || p.pull > 0 || MAP.town) { if (MAP.town && !G.paused) setStatus('마을에서는 스킬을 쓸 수 없어요'); return; }
  const id = slotSkill(slot);
  if (!id && slot[0] === 'h') {
    const want = hotbar()[+slot.slice(1)], s = want && SKILLS[want];
    setStatus(!s ? `${HOT_KEYS[+slot.slice(1)]}번 칸이 비어 있어요 · U 창에서 스킬을 끌어다 놓으세요` : s.w === 'shield' ? '방패를 들어야 쓸 수 있어요' : `${MASTERY_NAME[s.w]}을(를) 들어야 쓸 수 있어요`, 1.5);
    return;
  }
  if (!id) {
    if (slot === 'c' && !hasShield()) setStatus('방패를 들어야 C 스킬을 쓸 수 있어요');
    else { const tier = slot === 'c' ? 3 : +Object.keys(SLOT_OF_TIER).find(t => SLOT_OF_TIER[t] === slot), kind = slot === 'c' ? 'shield' : weaponKind();
      setStatus(masteryLv(kind) >= tier ? `${MASTERY_NAME[kind]} 숙련도 ${tier} 스킬을 아직 안 골랐어요 · U로 고르기` : `${MASTERY_NAME[kind]} 숙련도 ${tier}에 열려요 (지금 ${masteryLv(kind)})`); }
    return;
  }
  if ((G.cds[id] || 0) > 0) { setStatus(`${SKILLS[id].name} · ${G.cds[id].toFixed(1)}초 뒤에 다시`, .8); return; }
  castSkill(id);
}
// 빌드 핵심 장비: what the worn 고유 effects add to every cast
function skillFx(id, s, cost) {
  const F = ST.fx || {}, p = G.player;
  if (F.refund) p.mp = Math.min(ST.maxMp, p.mp + cost * .3 * F.refund);
  if (F.skyfall && s.role === '딜') { const e = aimFoe(8) || foesNear(p.x, p.y, 6)[0]; if (e) later(.15, () => { if (alive(e)) skyStrike(e.x, e.y, potency(id), .9 * F.skyfall, 0, 1); }); }
  if (F.echo && !G.echoing && Math.random() < .3 * F.echo && s.tier < 20) later(.5, () => {
    if (G.over || G.paused) return;
    G.echoing = true; G.curSk = id; try { s.go(potency(id)); } catch (e) {} finally { G.curSk = null; G.echoing = false; }
    glint(p.x, p.y, 1, [200, 220, 255], true); setStatus(`메아리 · ${s.name}`, 1);
  });
}
function castSkill(id) {
  const p = G.player, s = SKILLS[id];
  p.yaw = aimYaw(); p.combatT = 0; p.swingEmp = null; p.charge = null;
  G.castRole = s.role;
  const cost = manaCost(id);
  if ((p.mp ?? ST.maxMp) < cost) { setStatus('마나가 모자라요', 1); sound('block'); return false; }
  const tw = SK_TW[s.tier] || 0, rk = Math.max(1, rankOf(id));
  G.skPunch = { id, t: G.time, tw, rk };   // 첫 타격의 무게: armed before go(), since many skills strike inside it
  G.curSk = id; let fail; const look = SKILL_FX[id] || {};
  G.skHush = !!look.snd;   // 스킬 소리: its own cast sound replaces the generic whooshes inside go()
  try { fail = s.go(potency(id)); } finally { G.curSk = null; G.skHush = false; }
  if (fail) { setStatus(fail, 1); return false; }
  { const f = SKILL_FX[id]; skillPose(s); if (f && f.snd) sound(f.snd, sndGain(f.snd, SK_CAST_DB[tw]));
    if (f && f.castOn && f.cast) pfx(f.cast, p.x, p.y, { z: 0, r: f.cr * (s.tier === 20 ? 1.5 : 1) * (1 + .05 * (rk - 1)), ...(f.fol ? { follow: p } : {}), life: f.life || 1.3, ...(palOf(f.pal) ? { palette: palOf(f.pal) } : {}) });
  }
  if (rk >= 5) masteredFlourish(s);
  if (s.tier === 20) ultCut(s);
  glint(p.x + Math.cos(p.yaw) * .45, p.y + Math.sin(p.yaw) * .45, 1.25 + .08 * (rk - 1), ROLE_C[s.role], s.tier >= 10 || rk >= 3);
  p.mp = (p.mp ?? ST.maxMp) - cost;
  skillFx(id, s, cost);
  G.cds[id] = s.cd * (1 - .04 * (Math.max(1, rankOf(id)) - 1)) * (1 - (ST.cdr || 0) / 100) * (runeOf(id) === 'swift' ? .7 : 1);
  (G.cdFull = G.cdFull || {})[id] = G.cds[id];   // 단축키 칸의 대기 막대가 실제 대기 시간으로 차오르게
  return true;
}

// 궁극기 연출 (pixelfx 순서): 모으기 → 터짐 → 멈칫 → 회복. The world slows, the screen darkens to the edges,
// the name slides in on a band in the role colour, light gathers into you and bursts out in two rings.
let ultCutTimer = 0;
function ultCut(s) {
  const p = G.player, col = hexRGB(ROLE_C[s.role]);
  G.slowT = Math.max(G.slowT || 0, .55); G.hitstop = Math.max(G.hitstop, .08); G.shake = Math.max(G.shake, .35); G.flash = Math.max(G.flash || 0, .25);
  for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283, r = 2.4 + (k % 3) * .5; G.sparks.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: .4 + (k % 4) * .4, vx: -Math.cos(a) * r * 3.2, vy: -Math.sin(a) * r * 3.2, vz: 0, t: 0, life: .3, color: col, small: k % 2 === 0 }); }
  later(.12, () => { G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 3.4, col, T: .45, slam: true }); G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 5.5, col: [255, 244, 214], T: .6 }); burst(p.x, p.y, 1.2, 30, col); G.fx.push({ type: 'pillar', t0: G.time }); sound('heavy'); });
  sound('level');
  const el = $('ultcut'); if (!el || G.demo) return;
  el.style.setProperty('--uc', ROLE_C[s.role]);
  el.querySelector('.nm').innerHTML = `<small>궁극기</small>${s.name}<small>${MASTERY_NAME[s.w]}</small>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(ultCutTimer); ultCutTimer = setTimeout(() => el.classList.remove('on'), 1150);
}
/* 기획 스킬 줄: R 궁극기(숙련도 10 스킬) · C 방패 스킬 · T 유물 능력 · Z 무기 세트 교체 */
function ultId() {
  const w = weaponKind(), u = pickOf(w, 20);
  if (u) return u;
  const pk = pickOf(w, 10);
  if (pk) return pk;
  return SKILL_LIST.find(s => s.w === w && s.tier === 10 && rankOf(s.id) > 0)?.id || null;
}
function shieldId() {
  { const st = skillState(); if (st.cTier && (st.picks.shield || {})[st.cTier] && st.cTier !== 15) return st.picks.shield[st.cTier]; }
  for (const t of [20, 10, 6, 3]) { const pk = pickOf('shield', t); if (pk) return pk; const r = SKILL_LIST.find(s => s.w === 'shield' && s.tier === t && rankOf(s.id) > 0); if (r) return r.id; }
  return null;
}
function useUlt() {
  if (G.over || G.paused || MAP.town) return;
  const id = ultId(); if (!id) return setStatus('궁극기가 없어요 · 숙련도 20(또는 10)에서 U 창으로 골라요', 2);
  if (G.cds[id] > 0) return setStatus(`${SKILLS[id].name} 재사용 대기 ${G.cds[id].toFixed(1)}초`, 1);
  castSkill(id);
}
function useShieldSkill() {
  if (G.over || G.paused || MAP.town) return;
  if (!hasShield()) return setStatus('방패를 들어야 써요', 1.5);
  const id = shieldId(); if (!id) return setStatus('방패 스킬이 없어요 · U 창 방패 탭에서 골라요', 2);
  if (G.cds[id] > 0) return setStatus(`${SKILLS[id].name} 재사용 대기 ${G.cds[id].toFixed(1)}초`, 1);
  castSkill(id);
}
// 유물 T 능력: each relic's strongest option decides what it does when you press T
const RELIC_T = {
  fire:  { name: '불꽃 폭발', cd: 18, d: '주변 적에게 200% 피해 + 3초 화상' },
  cold:  { name: '서리 폭발', cd: 18, d: '주변 적에게 150% 피해 + 3초 둔화' },
  light: { name: '번개 사슬', cd: 16, d: '가까운 적 6마리에 차례로 180% 피해' },
  heal:  { name: '생명의 숨', cd: 30, d: '최대 체력의 35% 회복' },
  move:  { name: '질주', cd: 20, d: '5초 동안 이동 속도 +40%' },
  crit:  { name: '집중', cd: 24, d: '6초 동안 치명타 확률 +25%' },
};
function relicPower(it) {
  if (!it) return null;
  const b = BASES[it.base], imp = { ...(b.imp || {}) }; for (const o of it.opts || []) imp[o.k || o.id] = (imp[o.k || o.id] || 0) + (o.v || 0);
  const score = { fire: imp.fire || 0, cold: imp.cold || 0, light: imp.light || 0, heal: (imp.hp || 0) / 4 + (imp.regen || 0) * 4 + (imp.armor || 0) / 2, move: (imp.move || 0) * 1.5, crit: (imp.crit || 0) * 2 };
  let best = 'heal', v = -1; for (const k in score) if (score[k] > v) { v = score[k]; best = k; }
  return best;
}
function useRelic() {
  if (G.over || G.paused || MAP.town) return;
  const it = C.equip.relic; if (!it) return setStatus('유물을 껴야 써요', 1.5);
  const k = relicPower(it), R0 = RELIC_T[k], p = G.player;
  if (G.cds.relicT > 0) return setStatus(`${R0.name} 재사용 대기 ${G.cds.relicT.toFixed(1)}초`, 1);
  if (k === 'fire' || k === 'cold') {
    const col = k === 'fire' ? [255, 130, 50] : [150, 210, 255];
    dustRing(p.x, p.y, 28, 3.2, col); burst(p.x, p.y, 1, 26, col); G.shake = Math.max(G.shake || 0, .25);
    for (const e of foesNear(p.x, p.y, 3.4)) { skillHit(e, k === 'fire' ? 2 : 1.5); if (k === 'fire') { e.burn = 3; e.burnDps = Math.max(e.burnDps || 0, hitDamage(C.level) * .6); } else { e.slow = 3; e.slowK = .5; } }
    sound(k === 'fire' ? 'hit_smash' : 'shell');
  } else if (k === 'light') {
    let from = p, hit = new Set();
    for (let n = 0; n < 6; n++) { const e = G.enemies.filter(e => alive(e) && !hit.has(e)).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
      if (!e || Math.hypot(e.x - from.x, e.y - from.y) > 6) break; hit.add(e); G.zaps.push({ a: [from.x, from.y], b: [e.x, e.y], t: .22, col: [220, 230, 255] }); burst(e.x, e.y, 1, 8, [200, 220, 255]); later(n * .06, () => skillHit(e, 1.8)); from = e; }
    if (!hit.size) return setStatus('가까이에 적이 없어요', 1);
    sound('crit');
  } else if (k === 'heal') { const h = Math.round(ST.maxHp * .35); p.hp = Math.min(ST.maxHp, p.hp + h); addFloater(p.x, p.y, 2.2, '+' + h, [120, 230, 120]); buffRing([120, 230, 120], 26); sound('potion'); }
  else if (k === 'move') { p.dashBuffT = 5; buffRing([200, 230, 255], 22); sound('roll'); }
  else if (k === 'crit') { p.focusT = 6; buffRing([255, 220, 120], 22); sound('rare'); }
  G.cds.relicT = R0.cd * (1 - (ST.cdr || 0) / 100);
  setStatus(`${R0.name}!`, 1);
}
function swapWeapons() {
  if (G.over || G.paused || (G.player.atk > 0)) return;
  const cur = { main: C.equip.main, off: C.equip.off }, nx = C.swapSet || { main: null, off: null };
  C.equip.main = nx.main; C.equip.off = nx.off; C.swapSet = cur; C.weaponSet = (C.weaponSet || 1) === 1 ? 2 : 1;
  equipChanged(); sound('equip');
  const n = C.equip.main ? BASES[C.equip.main.base].name : '맨손';
  setStatus(`무기 세트 ${C.weaponSet} · ${n}`, 1.5);
}
let keybarT = 0;
function updateKeybar(dt) {
  const el = $('keybar'); if (!el || (keybarT -= dt) > 0) return; keybarT = .1;
  const set = (k, name, cd, max, ok) => { const b = el.querySelector(`[data-key="${k}"]`); if (!b) return; b.querySelector('em').textContent = name; b.classList.toggle('off', !ok);
    const f = cd > 0 && max ? Math.min(1, cd / max) : 0; b.style.setProperty('--cd', Math.round(f * 100) + '%'); b.querySelector('i').textContent = cd > 0 ? Math.ceil(cd) : ''; };
  const u = ultId(), sh = hasShield() ? shieldId() : null, rk = C.equip.relic ? relicPower(C.equip.relic) : null;
  set('r', u ? SKILLS[u].name : '궁극기', u ? G.cds[u] : 0, u ? SKILLS[u].cd : 0, !!u);
  set('c', sh ? SKILLS[sh].name : '방패', sh ? G.cds[sh] : 0, sh ? SKILLS[sh].cd : 0, !!sh);
  set('t', rk ? RELIC_T[rk].name : '유물', G.cds.relicT || 0, rk ? RELIC_T[rk].cd : 0, !!rk);
  set('z', '세트 ' + (C.weaponSet || 1), 0, 0, true);
}
/* --- per frame: buffs, cooldowns, traps, the thrown shield, queued hits --- */
function updateSkills(dt) {
  const p = G.player;
  for (const id in G.cds) if (G.cds[id] > 0) G.cds[id] -= dt;
  updateKeybar(dt);
  for (const k of ['dashBuffT', 'focusT', 'smokeT', 'wallT', 'guardT', 'drT', 'armT', 'steadyT', 'veilT', 'danceT', 'spinGuardT', 'reflectT', 'ripT', 'storeT', 'leechT', 'barrierT', 'aimT', 'hasteT', 'decoyT', 'counterT', 'rootT', 'nimbleT', 'hungerT', 'giantT', 'stormT', 'phalanxT', 'hawkT', 'orbitT']) if (p[k] > 0) p[k] -= dt;
  if (p.iceArmorT > 0) p.iceArmorT -= dt;
  if (p.aegisT > 0) { p.aegisT -= dt; if ((p.aegisTick -= dt) <= 0) { p.aegisTick = 1; shock(p.x, p.y, { r: 2.4, col: [200, 160, 255] }); pfx('mana-burst', p.x, p.y, { r: 1.6, palette: VOID_PAL, life: .6 }); for (const e of foesNear(p.x, p.y, 2.4)) { wake(e); shove(e, 8); } } }   // 원소 결계
  if (p.stormT > 0 && (p.stormTick -= dt) <= 0) { p.stormTick = .3; p.atkDir = 1; smearFx('cleave', 2.3, .8); G.fx.push({ type: 'spin', x: p.x, y: p.y, t0: G.time, ramp: smearRamp() }); spinBody(.3); sound('swish'); for (const e of foesNear(p.x, p.y, 2.3)) skillHit(e, p.stormK); }
  if (p.orbitT > 0 && (p.orbitTick -= dt) <= 0) { p.orbitTick = .4; const a = G.time * 9; for (let k = 0; k < 2; k++) burst(p.x + Math.cos(a + k * 3.14) * 1.6, p.y + Math.sin(a + k * 3.14) * 1.6, .9, 5, [220, 230, 245]); sound('hit_fist', .5); for (const e of foesNear(p.x, p.y, 2)) skillHit(e, p.orbitK); }
  if (p.hawkT > 0 && (p.hawkTick -= dt) <= 0) { p.hawkTick = 1; const e = foesNear(p.x, p.y, 7).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (e) { G.zaps.push({ a: [e.x - .8, e.y - .8], b: [e.x, e.y], t: .15, col: [150, 220, 255] }); burst(e.x, e.y, 1.4, 8, [150, 220, 255]); skillHit(e, p.hawkK); } }
  if (p.decoyT > 0 && Math.random() < dt * 14) { const a = G.time * 3 + (Math.random() < .5 ? 0 : 3.14); G.sparks.push({ x: p.x + Math.cos(a) * 1.3, y: p.y + Math.sin(a) * 1.3, z: .3 + Math.random() * 1.2, vx: 0, vy: 0, vz: .6, t: 0, life: .4, color: p.decoyCol || [120, 96, 170], small: true }); }
  if (p.giantT > 0 && Math.random() < dt * 6) aura([255, 200, 120], { n: 6 });
  if (p.hasteT > 0 && Math.random() < dt * 10) G.sparks.push({ x: p.x, y: p.y, z: 1, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1, t: 0, life: .3, color: [255, 170, 110], small: true });
  if (!(p.barrierT > 0)) p.barrier = 0;
  if (p.danceT > 0 && (p.danceTick -= dt) <= 0) { p.danceTick = .22; p.atkDir *= -1; smearFx('stab', 1.9, .55); G.fx.push({ type: 'spin', x: p.x, y: p.y, t0: G.time, ramp: smearRamp() }); spinBody(.22); sound('swish'); for (const e of foesNear(p.x, p.y, 1.9)) skillHit(e, p.danceK); }
  if (p.spinGuardT > 0 && (p.spinTick -= dt) <= 0) { p.spinTick = .3; G.fx.push({ type: 'spin', x: p.x, y: p.y, t0: G.time, ramp: smearRamp() }); spinBody(.3); for (const e of foesNear(p.x, p.y, 1.9)) skillHit(e, p.spinK); }
  if (p.spinGuardT > 0 || p.reflectT > 0 || p.phalanxT > 0) {   // 회오리 창 / 반사 자세: what flies at you stops, or goes back
    for (const a of [...G.foeArrows, ...G.orbs]) if (!a.dead && Math.hypot(a.x - p.x, a.y - p.y) < 1.3) {
      a.dead = true; burst(a.x, a.y, 1, 6, [230, 230, 240]); sound('block');
      if (p.reflectT > 0) { const yaw = Math.atan2(-a.dy, -a.dx); G.arrows.push({ x: a.x, y: a.y, dx: Math.cos(yaw), dy: Math.sin(yaw), sx: a.x, sy: a.y, item: C.equip.main, t: 0, mult: p.reflectK, noFall: true }); }
    }
    G.foeArrows = G.foeArrows.filter(a => !a.dead); G.orbs = G.orbs.filter(o => !o.dead);
  }
  if (p.aimT > 0 && p.aimT0) gatherTick(dt, Math.min(1, 1 - p.aimT / p.aimT0), [150, 210, 255], [p.x + Math.cos(p.yaw) * .55, p.y + Math.sin(p.yaw) * .55, 1.1]);
  if (p.chan) chanTick(p, dt);
  if (p.hold) holdTick(p, dt);
  if (p.charge) {   // 모아베기: hold the key, let go to cut
    const ch = p.charge; ch.t += dt;
    const held = G.keys.has(ch.key) || G.demoHold;
    { const tip = weaponTip(p, 'cleave', null, 1.2, 0, 0, 0); gatherTick(dt, Math.min(1, ch.t / 1.2), [255, 200, 90], tip); }
    if (ch.t > .25 && Math.random() < dt * 8) G.sparks.push({ x: p.x + (Math.random() - .5), y: p.y + (Math.random() - .5), z: .2, vx: 0, vy: 0, vz: 2 + Math.random() * 2, t: 0, life: .3, color: ch.t >= 1.2 ? [255, 240, 150] : [255, 180, 90], small: true });
    if (ch.t >= (G.demoHold ? 1.2 : 1.6) || (!held && ch.t > .3)) {
      const k = Math.min(1, ch.t / 1.2), R = ch.R; p.charge = null;
      startSwing(() => { G.shake = Math.max(G.shake, .15 + k * .3); for (const e of foesCone(2.8, .9)) skillHit(e, (1 + 2 * k) * R); });
    }
  }
  for (const f of G.fields) {
    f.t -= dt; f.tick -= dt; const tick = f.tick <= 0; if (tick) f.tick = .5;
    for (const e of G.enemies) if (alive(e) && Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r) {
      if (f.slowK) { e.slowT = Math.max(e.slowT || 0, .25); e.slowK = Math.max(e.slowT > .25 ? e.slowK || 0 : 0, f.slowK); }
      if (f.atkSlowK) { e.atkSlowT = Math.max(e.atkSlowT || 0, .25); e.atkSlowK = Math.max(e.atkSlowK || 0, f.atkSlowK); }
      if (f.miss) e.missT = Math.max(e.missT || 0, .25);
      if (f.pull && e.type !== 'boss') { const d = Math.hypot(f.x - e.x, f.y - e.y); if (d > .4) { const nx = e.x + (f.x - e.x) / d * f.pull * dt, ny = e.y + (f.y - e.y) / d * f.pull * dt; if (canStand(nx, ny, e.r * .8)) { e.x = nx; e.y = ny; } } }
      if (f.dps && tick) { const d = Math.max(1, Math.round(f.dps * .5)); wake(e); e.hp -= d; e.flash = .06; addFloater(e.x, e.y, 1.3, d, WHITE); if (e.hp <= 0) killEnemy(e); }
    }
  }
  G.fields = G.fields.filter(f => f.t > 0);
  for (const h of G.hammers) {   // 되돌아오는 망치
    h.spin += dt * 18; const v = 14 * dt;
    if (!h.back) { h.x += h.dx * v; h.y += h.dy * v; h.d += v; if (h.d >= h.max || blockedBy(h.x, h.y) > .4) { h.back = true; sound('swish'); } }
    else { const dx = p.x - h.x, dy = p.y - h.y, d = Math.hypot(dx, dy); if (d < .5) { h.done = true; continue; } h.x += dx / d * v * 1.2; h.y += dy / d * v * 1.2; }
    const hs = h.back ? h.hitB : h.hitA;
    for (const e of G.enemies) if (alive(e) && !hs.has(e) && Math.hypot(e.x - h.x, e.y - h.y) < e.r + .5) { hs.add(e); skillHit(e, h.mult); }
  }
  G.hammers = G.hammers.filter(h => !h.done);
  p.combatT = (p.combatT || 0) + dt;
  for (const q of G.skillQ) { q.t -= dt; if (q.t <= 0 && !q.done) { q.done = true; const was = G.curSk; G.curSk = q.sk || null; try { q.fn(); } finally { G.curSk = was; } } }
  G.skillQ = G.skillQ.filter(q => !q.done);
  for (const tr of G.traps) {
    tr.t -= dt;
    for (const e of G.enemies) if (alive(e) && !tr.used && Math.hypot(e.x - tr.x, e.y - tr.y) < e.r + .35) {
      tr.used = true; wake(e); sound('hit_stab');
      if (e.type === 'boss') { e.slowT = 2 * tr.R; e.slowK = .5; } else stunFoe(e, 2 * tr.R);
      burst(tr.x, tr.y, .3, 10, [150, 140, 120]);
    }
  }
  G.traps = G.traps.filter(t => t.t > 0 && !t.used);
  for (const d of G.discs) {
    d.spin += dt * 20;
    const tgt = d.back ? p : d.tgt, dx = tgt.x - d.x, dy = tgt.y - d.y, dist = Math.hypot(dx, dy), v = 16 * dt;
    if (dist <= v + .3) {
      if (d.back) { d.done = true; continue; }
      if (alive(d.tgt)) { skillHit(d.tgt, d.mult); d.hit.add(d.tgt); }
      d.left--;
      const next = d.left > 0 ? foesNear(d.x, d.y, 5).filter(e => !d.hit.has(e)).sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y))[0] : null;
      if (next) d.tgt = next; else d.back = true;
    } else { d.x += dx / dist * v; d.y += dy / dist * v; }
    if (!d.back && !alive(d.tgt)) d.back = true;
  }
  G.discs = G.discs.filter(d => !d.done);
}
// enemy debuff clocks; called for each enemy in the main loop
function tickDebuffs(e, dt0) {
  const eg = pasOn('bw_p_eagle'), dt = eg ? dt0 / (1 + .5 * eg) : dt0;
  for (const k of ['vulnT', 'weakT', 'slowT', 'breakT', 'fearT', 'blindT', 'atkSlowT', 'judgeT', 'missT']) if (e[k] > 0) e[k] -= dt;
  if (e.bleedT > 0 && alive(e)) {   // 출혈: a red tick every half second
    e.bleedT -= dt; e.bleedTick = (e.bleedTick || 0) + dt;
    if (e.bleedTick >= .5) { e.bleedTick = 0; const d = Math.max(1, Math.round(e.bleedDps * .5)); e.hp -= d; addFloater(e.x, e.y, 1.3, d, rgb(220, 60, 60)); G.sparks.push({ x: e.x, y: e.y, z: .8, vx: 0, vy: 0, vz: -1, t: 0, life: .4, color: [190, 30, 40], small: true }); if (e.hp <= 0) killEnemy(e); }
  }
  if (e.stakeT > 0) {   // 말뚝 박기: did the shove end against a wall?
    e.stakeT -= dt;
    if (e.bonk) { e.stakeT = 0; addGroggy(e, 50 * e.stakeR); G.shake = Math.max(G.shake, .3); G.hitstop = Math.max(G.hitstop, .07); sound('hit_smash'); sound('sk_earth', .6); burst(e.x, e.y, .8, 14, [200, 190, 170]); pfx('earth-spike', e.x, e.y, { r: .9, life: .9 }); }
    else if (e.stakeT <= 0) addGroggy(e, 25 * e.stakeR);
  }
}

/* --- drawing --- */
function drawSkillFx() {
  const p = G.player, t = G.time;
  if (p.smokeT > 0) {   // a drifting grey cloud round the hero
    const pts = [], hi = [];
    for (let k = 0; k < 140; k++) { const a = k * 2.4 + t * .8, r = .6 + ((k * .37 + t * .3) % 1) * 2.6, q = project(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, .15 + (k % 7) * .14), x = q.sx | 0, y = q.sy | 0; (k % 3 ? pts : hi).push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); }
    drawDots(pts, rgb(150, 148, 160)); drawDots(hi, rgb(206, 204, 214));
  }
  if (p.guardT > 0) { const pts = []; for (let k = -6; k <= 6; k++) { const a = p.yaw + k * .14; for (const z of [.5, .9, 1.3]) { const q = project(p.x + Math.cos(a) * .75, p.y + Math.sin(a) * .75, z); pts.push([q.sx | 0, q.sy | 0]); } } drawDots(pts, rgb(210, 214, 230)); }
  if (p.wallT > 0) { const pts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + t * 9, q = project(p.x + Math.cos(a) * 1.1, p.y + Math.sin(a) * 1.1, 1); pts.push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); } drawDots(pts, rgb(240, 236, 220)); }
  if (p.armT > 0 && Math.floor(t * 6) % 2) ring(p.x, p.y, .7, 16, [190, 196, 210], true);
  if (p.steadyT > 0) ring(p.x, p.y, .6, 12, [230, 210, 160], true);
  for (const tr of G.traps) { for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; sphere(tr.x + Math.cos(a) * .22, tr.y + Math.sin(a) * .22, .05, .05, [150, 146, 140], 'gloss'); } sphere(tr.x, tr.y, .04, .08, [110, 90, 70], 'solid'); }
  for (const d of G.discs) { sphere(d.x, d.y, d.z, .22, BASES[C.equip.off ? C.equip.off.base : 'shd_001'].color || [150, 120, 90], 'solid'); sphere(d.x + Math.cos(d.spin) * .12, d.y + Math.sin(d.spin) * .12, d.z + .05, .07, [220, 220, 230], 'gloss'); }
  if (p.barrier > 0) drawShieldDome(p, t);
  if (p.veilT > 0) { const pts = []; for (let k = 0; k < 40; k++) { const a = k * 2.4 + t * 2, r = .3 + (k % 5) * .1, q = project(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, .2 + (k % 9) * .17); pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, rgb(70, 60, 110)); }
  if (p.ripT > 0 || p.reflectT > 0) ring(p.x + Math.cos(p.yaw) * .7, p.y + Math.sin(p.yaw) * .7, .35 + Math.sin(t * 20) * .05, 10, p.reflectT > 0 ? [220, 240, 255] : [255, 200, 120], true);
  if (p.emp) for (let k = 0; k < p.emp.n; k++) { const a = t * 4 + k * 2.1; sphere(p.x + Math.cos(a) * .5, p.y + Math.sin(a) * .5, 1.5, .05, p.emp.g > 1 ? [255, 210, 90] : [255, 160, 90], 'gloss'); }
  if (p.storeT > 0 || p.stored > 0) ring(p.x, p.y, .5 + Math.min(.5, (p.stored || 0) / Math.max(1, ST.maxHp)), 14, [255, 150, 60], true);
  if (p.chan) drawChan(p);
  if (p.hold && p.hold.t > HOLD_MIN * .5) { drawHoldBar(p); if (ST.mainBase.kind === 'shoot') drawChargeArrow(p); else if (ST.mainBase.kind === 'staff') drawChargeOrb(p); else drawChargeMelee(p); }
  if (p.aimT > 0 || p.charge) {   // 조준·모으기: a line that tightens
    const k = p.charge ? Math.min(1, p.charge.t / 1.2) : 1 - p.aimT, pts = [], len = p.charge ? 2.8 : 9;
    for (let d = .6; d < len; d += .22) { const q = project(p.x + Math.cos(p.yaw) * d, p.y + Math.sin(p.yaw) * d, .1); if (bayerAt(q.sx | 0, q.sy | 0) < .3 + k * .7) pts.push([q.sx | 0, q.sy | 0]); }
    drawDots(pts, k >= 1 ? rgb(255, 240, 150) : rgb(255, 170, 90));
  }
  for (const f of G.fields) {   // 지대: ground rings, smoke, falling arrows
    const fade = Math.min(1, f.t / .4), pts = [], hi = [];
    for (let k = 0; k < 48; k++) { const a = k / 48 * 6.283 + t * .3, q = project(f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, .35 + (f.quake ? Math.abs(Math.sin(t * 30 + k)) * .12 : 0)), x = q.sx | 0, y = q.sy | 0; if (fade > .5 || k % 2) pts.push([x, y], [x + 1, y]); }
    if (f.smoke) for (let k = 0; k < 90; k++) { const a = k * 2.4 + t * .6, r = ((k * .37 + t * .2) % 1) * f.r, q = project(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, .2 + (k % 6) * .2), x = q.sx | 0, y = q.sy | 0; (k % 3 ? hi : pts).push([x, y], [x + 1, y]); }
    if (f.rain) for (let k = 0; k < 9; k++) { const u = (t * 2.2 + k * .37) % 1, a = k * 2.4 + Math.floor(t * 2.2 + k * .37) * 1.7, r = (k % 4 + 1) / 4 * f.r * .9, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r, z = .3 + (1 - u) * 4; capsule([x, y, z + .5], [x, y, z], .03, .03, () => [236, 226, 200], 'solid'); if (u > .85) hi.push([project(x, y, .3).sx | 0, project(x, y, .3).sy | 0]); }
    if (f.quake) for (let k = 0; k < 40; k++) { const a = k * 2.4, r = (k % 5 + 1) / 5 * f.r, q = project(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, .3 + Math.abs(Math.sin(t * 25 + k)) * .25), x = q.sx | 0, y = q.sy | 0; hi.push([x, y], [x + 1, y]); }
    drawDots(pts, rgb(...f.col)); if (hi.length) drawDots(hi, f.smoke ? rgb(200, 200, 208) : f.quake ? rgb(255, 236, 180) : rgb(250, 244, 226));
  }
  for (const h of G.hammers) { const hx = Math.cos(h.spin) * .2, hy = Math.sin(h.spin) * .2; capsule([h.x - hx, h.y - hy, 1], [h.x + hx, h.y + hy, 1], .04, .04, () => [120, 90, 60], 'solid'); sphere(h.x + hx, h.y + hy, 1, .16, [170, 172, 180], 'gloss'); castShadow(h.x, h.y, 1, .15, 1, .4); }
  for (const a of G.arrows) if (a.spear) capsule([a.x - a.dx * 1.3, a.y - a.dy * 1.3, AZ], [a.x, a.y, AZ], .045, .03, () => [150, 115, 70], 'solid');
  for (const e of G.enemies) {
    if (!alive(e)) continue;
    const q = project(e.x, e.y, (e.type === 'boss' ? 3.4 : e.type === 'elite' ? 2.4 : 1.7)), dots = [];
    if (e.stun > 0) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; dots.push([(q.sx + Math.cos(a) * 5) | 0, (q.sy + Math.sin(a) * 2) | 0]); }
    if (dots.length) drawDots(dots, rgb(255, 230, 120));
    if (e.fearT > 0) for (let k = 0; k < 2; k++) dots.push([(q.sx - 2 + k * 4) | 0, (q.sy - 9 - Math.abs(Math.sin(t * 12 + k)) * 2) | 0]);
    if (e.blindT > 0) for (let k = -3; k <= 3; k++) dots.push([(q.sx + k) | 0, (q.sy - 7) | 0]);
    const marks = [[e.vulnT, [255, 90, 80]], [e.weakT, [170, 170, 180]], [e.slowT, [120, 190, 255]], [e.bleedT, [200, 30, 40]], [e.judgeT, [255, 215, 90]], [e.atkSlowT, [150, 90, 200]], [e.missT, [200, 200, 208]]].filter(m => m[0] > 0);
    marks.forEach(([, c], i) => drawDots([[q.sx - 4 + i * 4, q.sy - 4], [q.sx - 3 + i * 4, q.sy - 4], [q.sx - 4 + i * 4, q.sy - 3], [q.sx - 3 + i * 4, q.sy - 3]].map(([x, y]) => [x | 0, y | 0]), rgb(...c)));
  }
}
function drawSpin(f) {
  const u = G.time - f.t0; if (u > .25) return;
  const k = u / .25, pts = [[], [], []];
  for (let n = 0; n < 48; n++) { const a = n / 48 * 6.283 + k * 6, r = 1.2 + k * 1.3; const q = project(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, .8); pts[n % 3].push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
  const R = f.ramp || SMEAR_RAMPS.steel; drawDots(pts[0], R[6]); drawDots(pts[1], R[4]); drawDots(pts[2], R[2]);
}

/* --- the skill bar at the bottom of the screen --- */
let skillBarKey = '';
// ── 특수 이벤트: 보물 고블린, 차원 너머의 모험가 ─────────────────────
const VOID_PAL = ['#1a0d33', '#3d1f73', '#6a3bc4', '#9b6bff', '#c9a8ff', '#efe2ff', '#ffffff'];
const RIVAL_NAME = '차원 너머의 모험가';
const RIVAL_HELLO = ['…여긴 또 어느 세계지? 너, 꽤 강해 보이는데.', '내 세계의 등불도 꺼져 가. 네 힘을 시험해 보자.', '같은 길을 걷는 자… 넌 나의 다른 가능성인가?', '틈이 날 여기로 끌어왔어. 비켜 줄 생각은 없겠지?'];
const RIVAL_BYE = ['큭… 틈이 닫히고 있어. 다음엔… 내가 이긴다.', '이 세계의 너는 강하구나. 내 세계로 돌아가 더 단련하겠어.', '좋은 싸움이었다. 언젠가 다른 틈에서 다시 보자.', '돌아가야 해… 내 세계의 등불이 날 부르고 있어.', '기억해 둬. 난 너만큼 자라서 돌아올 거야.'];
const pickLine = a => a[Math.floor(Math.random() * a.length)];
function evRoll() {
  G.evRivalAt = null;
  if (MAP.town || MAP.cave) { G.curse = null; G.merch = null; return; }   // 마을·프롤로그 동굴: 이벤트 없음
  const z = MAP.zone, far = MAP.clearings.filter(c => !c.pocket && Math.hypot(c.x - G.player.x, c.y - G.player.y) > 14);
  if (Math.random() < .15 && far.length) {   // 보물 고블린: 지역에 들어올 때 15%
    const c = far[Math.floor(Math.random() * far.length)];
    spawnEnemy('fox', c.x, c.y, areaLevel(z) + 1);
    const e = G.enemies[G.enemies.length - 1];
    Object.assign(e, { ev: 'goblin', ename: '보물 고블린', pal: [[70, 46, 10], [200, 150, 40], [255, 236, 150]], alias: null, frost: false, r: .5, evT: 0, lastHp: 0 });
    e.hp = e.maxHp = Math.round(e.maxHp * 4); e.lastHp = e.hp;
    later(1.5, () => { toast('<b>보물 고블린</b>이 어딘가에 나타났어요<small>도망치기 전에 잡으면 보물이 쏟아져요</small>', 3); sound('drop4'); });
  }
  G.curse = null; G.merch = null;
  const spots = MAP.clearings.filter(c => Math.hypot(c.x - G.player.x, c.y - G.player.y) > 10);
  const spotIn = c => { for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, d = Math.random() * Math.max(0, c.r - 2), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d; if (canStand(x, y, 1.2)) return [x, y]; } return null; };
  if (spots.length && Math.random() < .2) { const q = spotIn(spots[Math.floor(Math.random() * spots.length)]); if (q) G.curse = { x: q[0], y: q[1], state: 'idle', t: 0, foes: [] }; }   // 저주받은 상자 20%
  if (spots.length && Math.random() < .2) { const q = spotIn(spots[Math.floor(Math.random() * spots.length)]); if (q && !(G.curse && Math.hypot(G.curse.x - q[0], G.curse.y - q[1]) < 5)) G.merch = { x: q[0], y: q[1], yaw: Math.random() * 6.28, stock: merchStock() }; }   // 떠돌이 상인 20%
  if ((C.level || 1) >= 4 && Math.random() < .3) G.evRivalAt = G.time + 20 + Math.random() * 35;   // 차원 너머의 모험가: 30%, 잠시 뒤 틈을 열고 나타남
}
function evWorld(dt) {
  if (G.evRivalAt == null || G.time < G.evRivalAt || G.over || MAP.town) return;
  const p = G.player;
  if (G.enemies.some(e => e.type === 'boss' && e.awake && alive(e))) { G.evRivalAt = G.time + 10; return; }
  let x = p.x, y = p.y;
  for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, d = 4.5 + Math.random() * 2; if (canStand(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, .8)) { x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; break; } }
  G.evRivalAt = null;
  const wins = C.rivalWins || 0, L = C.level || 1;
  spawnEnemy('raider', x, y, L);
  const e = G.enemies[G.enemies.length - 1];
  Object.assign(e, { ev: 'rival', ename: RIVAL_NAME, pal: [[30, 14, 60], [110, 70, 200], [230, 210, 255]], alias: null, frost: false, r: .5, awake: true, state: 'spawn', t: 1.1, evCd: 3, cd: 1.5 });
  e.hp = e.maxHp = Math.round(e.maxHp * 9 * (1 + wins * .12));
  { const k = ST.mainBase.kind; if (k !== 'shoot' && k !== 'staff') { e.melee = k; e.reach = .6 + (C.equip.main ? BASES[C.equip.main.base].range : FIST.range); } }   // 나와 같은 무기 종류로 싸움   // 나와 같은 레벨, 이길수록 조금씩 더 단단해짐
  pfx('rune-circle', x, y, { z: .1, k: 2, palette: VOID_PAL, life: 1.4 }); pfx('blink-in', x, y, { z: 1, k: 2, palette: VOID_PAL, delay: .5 });
  G.shake = Math.max(G.shake, .3); sound('rift_warp', .8);
  toast(`<b>${RIVAL_NAME}</b> Lv ${L}${wins ? ` · ${wins + 1}번째 만남` : ''}<small>“${pickLine(RIVAL_HELLO)}”</small>`, 4);
}
function goblinAI(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (dist < 11) e.evT += dt;
  if (e.hp < e.lastHp) {   // 맞을 때마다 금화를 흘림
    if (Math.random() < .5) dropAt(e.x, e.y, { gold: Math.max(1, Math.round(2 * Math.pow(1.07, e.lvl - 1))) });
    e.lastHp = e.hp;
  }
  if (Math.random() < dt * 8) G.sparks.push({ x: e.x + (Math.random() - .5) * .5, y: e.y + (Math.random() - .5) * .5, z: 1, vx: 0, vy: 0, vz: 1.2, t: 0, life: .5, color: Math.random() < .5 ? [255, 220, 90] : [255, 250, 200], small: true });
  if (e.evT > 16) {   // 너무 오래 쫓기면 틈으로 도망
    pfx('blink-out', e.x, e.y, { z: 1, k: 1.6, palette: ELEM_PAL.light }); burst(e.x, e.y, 1, 16, [255, 220, 90]);
    e.state = 'dead'; e.t = 0; toast('보물 고블린이 도망쳤어요…', 2.2); return;
  }
  let ax = 0, ay = 0;
  if (dist < 9) { ax = -dx / (dist || 1); ay = -dy / (dist || 1); ax += Math.sin(G.time * 2 + e.bob) * .5; ay += Math.cos(G.time * 2 + e.bob) * .5; }
  else if (Math.hypot(e.hx - e.x, e.hy - e.y) > 3) { ax = e.hx - e.x; ay = e.hy - e.y; }
  const m = Math.hypot(ax, ay);
  if (m > .01) { const s = (dist < 9 ? 4.4 : 1.6) * spd; e.x += ax / m * s * dt; e.y += ay / m * s * dt; e.yaw = Math.atan2(ay, ax); e.stride = (e.stride || 0) + dt * 12; }
}
function evTick(e, dt, dx, dy, dist) {
  if (e.ev !== 'rival' || !alive(e)) return;
  { const h = rivalHero(e); if (!e.melee) { const aim = e.state === 'aim', loose = e.state === 'loose'; h.atk = aim || loose ? 1 : 0; h.act = { wind: .75, dur: .05, rec: .35, kind: 'shoot' }; h.at = aim ? .75 - Math.max(0, e.t) : loose ? .8 + (.35 - Math.max(0, e.t)) : 0; } }
  if (Math.random() < dt * 10) G.sparks.push({ x: e.x + (Math.random() - .5) * .6, y: e.y + (Math.random() - .5) * .6, z: .3 + Math.random() * 1.4, vx: 0, vy: 0, vz: .8, t: 0, life: .6, color: Math.random() < .5 ? [150, 100, 255] : [230, 210, 255], small: true });
  e.skCd = (e.skCd ?? 4) - dt;
  if (e.skCd <= 0 && dist < 9 && !e.swing && !G.over && !(e.stun > 0)) { e.skCd = 5 + Math.random() * 3; rivalSkill(e, dx, dy, dist); return; }
  e.evCd -= dt;
  if (e.evCd > 0 || G.over || e.stun > 0) return;
  e.evCd = 2.6 + Math.random() * 1.6;
  if (dist > 8 || dist < 2 || Math.random() < .4) {   // 차원 걸음: 틈을 열고 내 곁으로
    for (let k = 0; k < 20; k++) { const a = Math.random() * 6.283, d = 4 + Math.random() * 2, nx = G.player.x + Math.cos(a) * d, ny = G.player.y + Math.sin(a) * d;
      if (canStand(nx, ny, .8)) { pfx('blink-out', e.x, e.y, { z: 1, k: 1.3, palette: VOID_PAL }); e.x = nx; e.y = ny; pfx('blink-in', nx, ny, { z: 1, k: 1.3, palette: VOID_PAL }); sound('rift_warp', .4); e.state = 'chase'; e.cd = .5; break; } }
  } else if (!e.melee) {   // 부채꼴 세 발
    const a0 = Math.atan2(dy, dx); e.yaw = a0;
    for (let k = -1; k <= 1; k++) { const a = a0 + k * .22; G.foeArrows.push({ x: e.x + Math.cos(a) * .5, y: e.y + Math.sin(a) * .5, dx: Math.cos(a), dy: Math.sin(a), t: 0, lvl: e.lvl, src: 'normal' }); }
    pfx('spell-charge', e.x, e.y, { z: 1, k: 1, palette: VOID_PAL }); sound('bow');
  }
}
// 차원 너머의 모험가: drawn with the hero's own body and gear (swapped in for a moment), white hair and a violet cape
function rivalHero(e) {
  const h = e.hero || (e.hero = { walk: 0, gaitK: 0, px: e.x, py: e.y });
  const mv = Math.hypot(e.x - h.px, e.y - h.py); h.px = e.x; h.py = e.y;
  const dt = G.dtLast || .016; h.v = lerp(h.v || 0, mv / dt, .2); gaitAdvance(h, mv, h.v, dt, 0); h.gaitK = lerp(h.gaitK, mv > .004 ? 1 : 0, .2);
  return h;
}
function drawRival(e) {
  const P0 = G.player, over = G.over, h = e.hero || rivalHero(e);
  const fake = { ...P0, x: e.x, y: e.y, yaw: e.yaw, walk: h.walk, gaitK: h.gaitK, runK: h.runK, gaitS: h.gaitS, stepRel: 0, roll: 0, iframe: 0, hurt: e.flash > 0 ? .2 : 0, dash: null, charge: null, sPose: null, spinAnim: null, throwAnim: null,
    atk: h.atk || 0, act: h.act || null, at: h.at || 0, offTurn: false, rival: true, veilT: 0, decoyT: 0 };
  G.player = fake; G.over = false; RECOLOR = null;
  try { drawHero(); } catch (err) {} finally { G.player = P0; G.over = over; }
}
function rivalMelee(e, dt, dx, dy, dist, spd) {
  const h = rivalHero(e), K = KINDS[e.melee] || KINDS.slash, slow = 2.6, reach = e.reach;
  if (e.swing) {
    const S = e.swing; S.t += dt;
    const A = { wind: K.wind * slow, dur: K.dur * slow, rec: K.rec * slow, kind: e.melee };
    h.act = A; h.at = S.t; h.atk = 1;
    if (!S.hit && S.t >= A.wind + A.dur * K.from) {
      S.hit = true;
      const p = G.player, ddx = p.x - e.x, ddy = p.y - e.y, d = Math.hypot(ddx, ddy), off = Math.abs(angDiff(Math.atan2(ddy, ddx), e.yaw));
      if (d < reach + .4 && off < Math.max(.6, K.arc) && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 1.2, e.x, e.y, e.lvl, e.melee === 'smash' || e.melee === 'cleave', 'normal');
      pfx(SWING_FX[e.melee] || 'sword-slash', e.x + Math.cos(e.yaw) * reach * .6, e.y + Math.sin(e.yaw) * reach * .6, { z: 1, k: 1.2, angle: e.yaw, palette: VOID_PAL });
      sound('swish');
    }
    if (S.t >= A.wind + A.dur + A.rec) { e.swing = null; h.atk = 0; h.act = null; e.cd = .5 + Math.random() * .6; }
    return;
  }
  e.cd -= dt;
  e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -7 * dt, 7 * dt);
  if (dist > reach * .8) { const s2 = 3.7 * spd; e.x += dx / (dist || 1) * s2 * dt; e.y += dy / (dist || 1) * s2 * dt; }
  if (e.cd <= 0 && dist < reach + .3 && !G.over) { e.swing = { t: 0 }; e.yaw = Math.atan2(dy, dx); }
}
// 모험가의 스킬: my own weapon's skills, read off its name, with a violet floor warning first (보스 패턴 장치 재사용)
function rivalSkill(e, dx, dy, dist) {
  const kind = e.melee || 'shoot', p = G.player, top = (C.rivalWins || 0) >= 3 ? 20 : 10;
  const pool = SKILL_LIST.filter(s => s.w === kind && !s.passive && s.tier <= top);
  if (!pool.length) return;
  const sk = pool[Math.floor(Math.random() * pool.length)], F = SKILL_FX[sk.id] || {}, a = Math.atan2(dy, dx);
  const fx = { warn: 'rune-circle', boom: [F.area || F.hit || 'mana-burst', F.hit || 'hit-spark'] };
  const base = { T: 1.05, col: [170, 110, 255], mul: sk.tier >= 20 ? 2.4 : 1.6, fx, who: 'rival', lvl: e.lvl };
  e.yaw = a;
  if (kind === 'thrust') sigAdd(e, { ...base, shape: 'line', x: e.x, y: e.y, a, len: 7.5, w: .75 });
  else if (kind === 'shoot') for (let k = -1; k <= 1; k++) sigAdd(e, { ...base, shape: 'line', x: e.x, y: e.y, a: a + k * .3, len: 10, w: .55 });
  else if (kind === 'slash') sigAdd(e, { ...base, shape: 'cone', x: e.x, y: e.y, a, arc: 2.2, len: Math.max(4, Math.min(dist + 1.5, 6)) });
  else if (kind === 'stab') sigAdd(e, { ...base, shape: 'circle', x: p.x, y: p.y, r1: 1.7, T: .85 });
  else sigAdd(e, { ...base, shape: 'circle', x: p.x, y: p.y, r1: 2.7 });   // cleave, smash: a big blow where I stand
  if (F.cast) pfx(F.cast, e.x, e.y, { z: 1, k: 1.5, palette: VOID_PAL });
  pfx('spell-charge', e.x, e.y, { z: 1.2, k: 1.2, palette: VOID_PAL });
  if (e.melee) later(base.T - K_WIND(e.melee), () => { if (alive(e)) e.swing = { t: 0, skill: true }; });
  setStatus(`${RIVAL_NAME}: 「${sk.name}」!`, 1.6); sound('sig_warn', .7);
}
const K_WIND = k => (KINDS[k] || KINDS.slash).wind * 2.6;
// 저주받은 상자: open it and the curse spills out as two waves of the zone's monsters; clear them and the box gives up its hoard
const CURSE_PAL = [[40, 14, 50], [130, 50, 150], [240, 170, 255]];
function nearCurse(r = 1.9) { const c = G.curse, p = G.player; return c && c.state === 'idle' && Math.hypot(c.x - p.x, c.y - p.y) < r ? c : null; }
function nearMerch(r = 2.2) { const m = G.merch, p = G.player; return m && Math.hypot(m.x - p.x, m.y - p.y) < r ? m : null; }
function curseWave(c, n) {
  const Z = ZONES[MAP.zone] || {}, L = areaLevel(MAP.zone) + 1;
  for (let k = 0; k < n; k++) {
    let x = c.x, y = c.y;
    for (let t = 0; t < 20; t++) { const a = Math.random() * 6.283, d = 2.5 + Math.random() * 2.5; if (canStand(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, .8)) { x = c.x + Math.cos(a) * d; y = c.y + Math.sin(a) * d; break; } }
    const kinds = Z.kinds || (Z.spores ? ['horn', 'spore'] : ['horn', 'fox']);
    spawnEnemy(kinds[Math.floor(Math.random() * kinds.length)], x, y, L);
    const e = G.enemies[G.enemies.length - 1];
    e.awake = true; e.state = 'spawn'; e.t = .7; e.cursed = true; if (!e.alias) e.pal = CURSE_PAL; e.hx = c.x; e.hy = c.y;
    c.foes.push(e);
    pfx('grasping-hands', x, y, { z: 0, r: .5, life: .6, palette: VOID_PAL });
  }
}
function openCurse(c) {
  c.state = 'fight'; c.t = 0; c.wave = 1;
  pfx('dark-explosion', c.x, c.y, { z: .5, r: .9, life: .6, palette: VOID_PAL }); G.shake = Math.max(G.shake, .12); sound('sig_warn');
  curseWave(c, 6);
  toast('<b>저주받은 상자</b>의 봉인이 풀렸어요!<small>쏟아지는 저주를 모두 물리치면 상자가 열려요</small>', 3);
}
function updateCurse(dt) {
  const c = G.curse; if (!c) return;
  c.t += dt;
  if (c.state !== 'fight') return;
  if (c.wave === 1 && (c.t > 9 || c.foes.every(e => e.state === 'dead'))) { c.wave = 2; curseWave(c, 6 + Math.floor(Math.random() * 4)); setStatus('저주가 한 번 더 몰려와요!', 2); }
  else if (c.wave === 2 && c.foes.every(e => e.state === 'dead' || !G.enemies.includes(e))) {
    c.state = 'open'; c.t = 0; C.ac = C.ac || {}; C.ac.curse = (C.ac.curse || 0) + 1;
    const L = Math.min(LV_CAP, areaLevel(MAP.zone) + 2);
    pfx('holy-pillar', c.x, c.y, { z: 0, r: .8, life: .8 }); pfx('mana-burst', c.x, c.y, { z: .6, r: .8, life: .6, palette: ELEM_PAL.light }); burst(c.x, c.y, 1, 14, [255, 214, 120]);
    dropAt(c.x, c.y, { gold: Math.round(8 * Math.pow(1.07, L - 1) * 6 * (1 + ST.gold / 100)) });
    for (let k = 0; k < 3; k++) { const it = rollDrop('elite', L); if (it.rarity < 3) { it.rarity = 3; it.opts = rollOptions(BASES[it.base], 3); } later(.15 * k, () => dropAt(c.x, c.y, { item: it })); }
    C.potions = 3; C.mpots = 3; gainXp(mobXp(L) * 6); C.scrolls = (C.scrolls || 0) + 2;
    sound('rare'); toast('저주가 걷히고 상자가 열렸어요!<small>유니크 이상 3개 · 📜 보호 주문서 2장 · 물약 가득</small>', 3); saveDirty = true; hud();
  }
}
// 떠돌이 상인: a pedlar under a towering pack; sells a few better things than the town shop, for more
function merchStock() {
  const out = [];
  for (let k = 0; k < 6; k++) { const it = rollDrop('elite', Math.min(LV_CAP, (C.level || 1) + 2)); const want = k < 2 ? 3 : 2; if (it.rarity < want) { it.rarity = want; it.opts = rollOptions(BASES[it.base], want); } if (it.rarity > 4) { it.rarity = 4; it.opts = rollOptions(BASES[it.base], 4); } it.merch = true; out.push(it); }
  return out;
}
const MERCH_TALK = ['길 위에서만 파는 물건이야. 다음 틈엔 여기 없을걸?', '이 짐 보이지? 세 개의 세계를 돌며 모은 거라고.', '등불 나루 잡화점엔 이런 거 없지. 값은 좀 세지만.', '서두르게. 난 바람 따라 금방 떠나거든.'];
function openMerch(m) {
  G.stockKeep = G.stock; G.stock = m.stock; G.merchOpen = true;
  openTown({ type: 'shop', name: '떠돌이 상인의 짐', npc: '떠돌이 상인 미로', talk: pickLine(MERCH_TALK), merch: true });
}
function drawEvents() {
  const c = G.curse;
  if (c) {
    const op = c.state === 'open', k = op ? clamp(c.t / .4, 0, 1) : 0, x0 = c.x - .55, x1 = c.x + .55, y0 = c.y - .38, y1 = c.y + .38, h = .55, pulse = .5 + Math.sin(G.time * 4) * .5;
    const body = [70, 40, 80], band = [30, 20, 36];
    box(x0, y0, 0, x1, y1, h, body, 7);
    for (const bx of [x0 + .18, x1 - .18]) box(bx - .05, y0 - .015, 0, bx + .05, y1 + .015, h + .015, band, 1);
    if (!op) {
      box(x0 - .03, y0 - .03, h, x1 + .03, y1 + .03, h + .16, body, 8);
      for (const bx of [x0 + .18, x1 - .18]) box(bx - .05, y0 - .04, h, bx + .05, y1 + .04, h + .17, band, 1);
      sphere(c.x, y1 + .05, h, .09, [180 + pulse * 75, 90, 255], 'gloss');   // a glowing violet seal
      capsule([x0 - .1, c.y, h + .1], [x1 + .1, c.y, h + .1], .03, .03, () => [150, 120, 170], 'solid');   // chains
      capsule([c.x, y0 - .1, h + .1], [c.x, y1 + .1, h + .1], .03, .03, () => [150, 120, 170], 'solid');
      if (Math.random() < .25) G.sparks.push({ x: c.x + (Math.random() - .5), y: c.y + (Math.random() - .5), z: .4, vx: 0, vy: 0, vz: 1.2, t: 0, life: .8, color: Math.random() < .5 ? [170, 90, 230] : [80, 30, 110], small: true });
      if (c.state === 'fight') ring(c.x, c.y, 1 + pulse * .3, 28, rgb(200, 120, 255), true);
    } else {
      box(x0 + .06, y0 + .06, h + .01, x1 - .06, y1 - .06, h + .03, [40, 30, 26], 0);
      for (let n = 0; n < 9; n++) sphere(x0 + .15 + hash(n, 3) * .8, y0 + .12 + hash(3, n) * .5, h + .05, .06, [255, 214, 90], 'gloss');
      box(x0 - .03, y0 - .14, h, x1 + .03, y0 - .02, h + .55 * k, body, 8);
    }
    castShadow(c.x, c.y, .25, .62, 1, .3);
  }
  const m = G.merch;
  if (m) {
    const p = G.player, near = p && Math.hypot(p.x - m.x, p.y - m.y) < 5, yaw = near ? Math.atan2(p.y - m.y, p.x - m.x) : m.yaw;
    figure(m.x, m.y, yaw, { stance: .12, lean: .15 + Math.sin(G.time * 2) * .03, armR: .2, armL: .1 }, { shirt: [90, 120, 110], stripe: [200, 170, 90], legs: [70, 60, 50], skin: [220, 186, 150], hair: [90, 80, 70] }, dynamicAdd);
    const bx = -Math.cos(yaw) * .42, by = -Math.sin(yaw) * .42;
    sphere(m.x + bx, m.y + by, 1.7, .5, [150, 110, 70], 'solid');   // the huge pack
    sphere(m.x + bx * 1.1, m.y + by * 1.1, 2.4, .36, [120, 86, 56], 'solid');
    sphere(m.x + bx * 1.2, m.y + by * 1.2, 2.85, .2, [180, 60, 50], 'solid');   // a rolled red rug on top
    sphere(m.x - by * .5 + bx, m.y + bx * .5 + by, 1.2, .1, [255, 210, 120], 'gloss');   // a lantern on its side
    sphere(m.x, m.y, 2.5, .3, [80, 60, 44], 'solid');   // wide hat
    castShadow(m.x, m.y, 1, .5, 1, .3);
  }
}
// ── 도전 과제: goals with a reward; counted from C.ac (questEvent and the event hooks), checked once a second ──
const acv = k => (C.ac && C.ac[k]) || 0;
const ACH = [
  ['kill100', '⚔', '사냥꾼의 첫걸음', '몬스터 100마리 처치', () => C.killsTotal || 0, 100, 200, 5],
  ['kill1000', '🗡', '숲의 공포', '몬스터 1000마리 처치', () => C.killsTotal || 0, 1000, 1500, 30],
  ['elite50', '👑', '정예 사냥꾼', '정예 50마리 처치', () => acv('elite'), 50, 800, 20],
  ['boss1', '🌳', '첫 번째 등불 조각', '보스 처음 쓰러뜨리기', () => C.bossKills || 0, 1, 300, 10],
  ['boss20', '🔥', '군주 사냥', '보스 20번 쓰러뜨리기', () => C.bossKills || 0, 20, 3000, 60],
  ['slam30', '💥', '벽꿍 장인', '벽꿍 30번', () => acv('slam'), 30, 400, 10],
  ['chest25', '📦', '상자 수집가', '상자 25개 열기', () => acv('chest'), 25, 500, 15],
  ['lava10', '🌋', '불구덩이 배웅', '용암 위에서 적 10마리 처치', () => acv('lava'), 10, 600, 15],
  ['gob1', '💰', '도둑 잡았다!', '보물 고블린 잡기', () => acv('goblin'), 1, 500, 10],
  ['gob10', '🤑', '황금 사냥꾼', '보물 고블린 10마리 잡기', () => acv('goblin'), 10, 4000, 50],
  ['rival1', '🌀', '다른 세계의 나', '차원 너머의 모험가 이기기', () => C.rivalWins || 0, 1, 600, 15],
  ['rival5', '✨', '차원을 넘는 맞수', '차원 너머의 모험가 5번 이기기', () => C.rivalWins || 0, 5, 3000, 60],
  ['curse3', '🟣', '저주 풀이꾼', '저주받은 상자 3개 열기', () => acv('curse'), 3, 1500, 30],
  ['merch5', '🎒', '단골 손님', '떠돌이 상인에게 5번 사기', () => acv('merch'), 5, 800, 20],
  ['enh7', '🔨', '대장장이 견습', '장비를 +7까지 강화', () => acv('enhMax'), 7, 1000, 0],
  ['enh10', '🌟', '빛나는 무기', '장비를 +10까지 강화', () => acv('enhMax'), 10, 3000, 0],
  ['enh15', '☀', '전설의 담금질', '장비를 +15까지 강화', () => acv('enhMax'), 15, 10000, 0],
  ['enhFail20', '🪦', '망치는 배신하지 않는다…', '강화 20번 실패하기', () => acv('enhFail'), 20, 2000, 40],
  ['lv30', '📈', '노련한 모험가', '30레벨 달성', () => C.level || 1, 30, 2000, 40],
  ['lv60', '🏮', '큰 등불의 수호자', '60레벨 달성', () => C.level || 1, 60, 10000, 150],
];
function achTick() {
  if (window.GALLERY || !C || G.over || G.pro) return;   // 프롤로그에서는 업적 없음
  C.achDone = C.achDone || {};
  for (const [id, icon, name, , val, need, gold, dust] of ACH) {
    if (C.achDone[id] || val() < need) continue;
    C.achDone[id] = true; C.gold += gold; C.dust = (C.dust || 0) + dust; saveDirty = true;
    toast(`<span style="color:#ffd24a">${icon} 도전 과제 달성!</span> ${name}<small>보상 금화 ${gold}${dust ? ` · 가루 ${dust}` : ''} · Y로 목록 보기</small>`, 3.4);
    sound('quest_done'); hud(); break;   // one at a time, the next on the following tick
  }
}
function renderAch() {
  C.achDone = C.achDone || {};
  const n = ACH.filter(a => C.achDone[a[0]]).length;
  $('achsum').textContent = `${n} / ${ACH.length}`;
  $('achlist').innerHTML = ACH.map(([id, icon, name, desc, val, need, gold, dust]) => { const done = C.achDone[id], v = Math.min(need, val());
    return `<div class="ach${done ? ' done' : ''}"><span class="ic">${icon}</span><span><b>${name}</b><small>${desc} · ${v} / ${need}</small><div class="bar"><i style="width:${v / need * 100}%"></i></div></span><span class="rw">${done ? '받음 ✓' : `금화 ${gold}${dust ? `<br>가루 ${dust}` : ''}`}</span></div>`; }).join('');
}
function toggleAch(open = !$('achdlg').classList.contains('open')) { if (open) renderAch(); $('achdlg').classList.toggle('open', open); G.paused = open || invOpen || statsOpen || !!townOpen; if (open) G.keys.clear(); }
function evDeath(e) {
  C.ac = C.ac || {}; C.ac[e.ev] = (C.ac[e.ev] || 0) + 1;
  if (e.ev === 'goblin') {
    pfx('big-explosion', e.x, e.y, { z: .5, k: 2, palette: ELEM_PAL.light }); burst(e.x, e.y, 1.5, 40, [255, 220, 90]);
    const g = Math.round(3 * Math.pow(1.07, e.lvl - 1) * 40 * (1 + ST.gold / 100));
    for (let k = 0; k < 10; k++) later(k * .05, () => dropAt(e.x, e.y, { gold: Math.ceil(g / 10) }));
    for (let k = 0; k < 4; k++) later(.2 + k * .1, () => dropAt(e.x, e.y, { item: rollDrop('elite', e.lvl + 1) }));
    const sc = Math.random() < .5 ? 1 : 0; C.scrolls = (C.scrolls || 0) + sc;
    toast(`<b>보물 고블린</b>을 잡았어요!<small>금화 ${g} · 장비 4개${sc ? ' · 📜 보호 주문서 1장' : ''}</small>`, 3); sound('victory');
  } else if (e.ev === 'rival') {
    C.rivalWins = (C.rivalWins || 0) + 1;
    pfx('implosion', e.x, e.y, { z: 1, k: 2, palette: VOID_PAL }); pfx('blink-out', e.x, e.y, { z: 1, k: 2.2, palette: VOID_PAL, delay: .3 });
    for (let k = 0; k < 3; k++) later(k * .15, () => G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time }));
    G.slowT = Math.max(G.slowT || 0, 1); G.flash = Math.max(G.flash || 0, .35);
    for (let k = 0; k < 2; k++) dropAt(e.x, e.y, { item: rollDrop('elite', e.lvl + 1) });
    dropAt(e.x, e.y, { gold: Math.round(3 * Math.pow(1.07, e.lvl - 1) * 12 * (1 + ST.gold / 100)) });
    gainXp(mobXp(e.lvl) * 8);
    toast(`<b>${RIVAL_NAME}</b>가 원래 세계로 돌아가요<small>“${pickLine(RIVAL_BYE)}”</small>`, 4.5);
  }
}
function updateSkillBar() {
  const bar = $('skillbar'); if (!bar) return;
  hotSeed();
  const hb = hotbar();
  const html = hb.map((id, i) => {
    const s = id && SKILLS[id], ok = s && hotUsable(id), cd = ok ? Math.max(0, G.cds[id] || 0) : 0, cdf = s && cd > 0 ? Math.round(Math.min(1, cd / ((G.cdFull && G.cdFull[id]) || s.cd || 1)) * 20) * 5 : 0, mc = s ? manaCost(id) : 0, lowMp = ok && (G.player.mp ?? ST.maxMp) < mc;
    return `<div class="sk${!ok ? ' off' : ''}${cd > 0 ? ' cd' : ''}${lowMp ? ' nomp' : ''}" data-hot="${i}" ${s ? 'draggable="true"' : ''} style="${s ? `border-color:${ROLE_C[s.role]}` : ''}" title="${s ? s.name + (ok ? '' : ' · ' + (s.w === 'shield' ? '방패 필요' : MASTERY_NAME[s.w] + ' 필요')) : '빈 칸'}">${s ? `<img src="${skillIconURL(id)}" alt="">` : ''}<b>${HOT_KEYS[i]}${i === 0 ? '·우' : ''}</b><span>${s ? s.name : '비어 있음'}</span>${s ? `<em>${mc}</em>` : ''}${s && runeOf(id) ? `<small title="${RUNES[runeOf(id)].n} 룬" style="position:absolute;right:5px;top:5px;width:6px;height:6px;transform:rotate(45deg);background:${RUNES[runeOf(id)].c};box-shadow:0 0 0 1px #17120c"></small>` : ''}${cd > 0 ? `<u style="--cd:${cdf}%"></u><i>${cd.toFixed(cd < 1 ? 1 : 0)}</i>` : ''}</div>`;
  }).join('');
  if (html !== skillBarKey) { bar.innerHTML = html; skillBarKey = html; }
}
// drag and drop: from the U window onto a slot, slot to slot to swap, a slot dropped anywhere else to empty it
{
  const bar = $('skillbar');
  if (bar) {
    bar.addEventListener('contextmenu', ev => { const el = ev.target.closest('.sk'); if (!el) return; ev.preventDefault(); const i = +el.dataset.hot; if (!hotbar()[i]) return; hotbar()[i] = null; saveDirty = true; skillBarKey = ''; sound('pick'); setStatus(`${HOT_KEYS[i]}번 칸을 비웠어요`, 1.2); updateSkillBar(); if (townOpen && townOpen.type === 'skills') renderTown(); });
    bar.addEventListener('dragstart', ev => { const el = ev.target.closest('.sk'); if (!el) return; ev.dataTransfer.setData('text/plain', 'hot:' + el.dataset.hot); ev.dataTransfer.effectAllowed = 'move'; });
    bar.addEventListener('dragover', ev => { if (ev.target.closest('.sk')) { ev.preventDefault(); ev.target.closest('.sk').classList.add('over'); } });
    bar.addEventListener('dragleave', ev => { const el = ev.target.closest('.sk'); if (el) el.classList.remove('over'); });
    bar.addEventListener('drop', ev => {
      const el = ev.target.closest('.sk'); if (!el) return; ev.preventDefault(); ev.stopPropagation();
      const d = ev.dataTransfer.getData('text/plain'), i = +el.dataset.hot, hb = hotbar();
      if (d.startsWith('skill:')) { hotPlace(d.slice(6), i); sound('equip'); setStatus(`${SKILLS[d.slice(6)].name} → ${HOT_KEYS[i]}번`, 1.2); }
      else if (d.startsWith('hot:')) { const j = +d.slice(4); [hb[i], hb[j]] = [hb[j], hb[i]]; saveDirty = true; skillBarKey = ''; sound('equip'); }
      updateSkillBar(); if (townOpen && $('town').querySelector('#tclose')) { /* the U window stays as it is */ }
    });
    addEventListener('dragend', ev => {   // a slot dragged off the bar and let go: empty it
      const el = ev.target && ev.target.closest && ev.target.closest('#skillbar .sk');
      if (el && ev.dataTransfer.dropEffect === 'none') { hotbar()[+el.dataset.hot] = null; saveDirty = true; skillBarKey = ''; updateSkillBar(); }
    });
  }
}

/* --- the U window: masteries, and picking / ranking the skills of the weapon in hand --- */
let hoverSkill = null;
// 룬 칸: 랭크 3부터 세 룬 중 하나. 누르면 끼우고, 끼운 룬을 다시 누르면 뺀다 (전투 중에는 못 바꿈)
function runeRow(s, r, calm, box) {
  const w = document.createElement('div'); w.className = 'runes'; w.style.cssText = 'clear:both;display:flex;gap:4px;margin-top:5px;flex-wrap:wrap';
  const st = skillState(), cur = (st.runes || {})[s.id];
  if (r < RUNE_RANK) { w.innerHTML = `<span style="color:#6d6678;font-size: 12px; font-family: Galmuri11, sans-serif">룬: 랭크 ${RUNE_RANK}에 열려요</span>`; return w; }
  for (const id of runeChoices(s.id)) {
    const R = RUNES[id], on = cur === id, b = document.createElement('button'); b.type = 'button';
    b.style.cssText = `font-size: 12px; font-family: Galmuri11, sans-serif;padding:2px 6px;border:1px solid ${R.c} !important;color:${on ? '#17120c' : R.c} !important;background:${on ? R.c : 'rgba(10,8,14,.55)'} !important;cursor:pointer`;
    b.textContent = `${on ? '◆' : '◇'} ${R.n}`; b.title = `${R.n} 룬 · ${R.d}`;
    b.addEventListener('pointerenter', () => setStatus(`${R.n} 룬 · ${R.d}`, 3));
    b.addEventListener('click', ev => {
      ev.stopPropagation();
      if (!calm && cur) { setStatus('룬은 전투가 끝나고 5초 뒤에 바꿀 수 있어요', 1.5); sound('block'); return; }
      st.runes = st.runes || {}; if (on) delete st.runes[s.id]; else st.runes[s.id] = id;
      saveDirty = true; sound(on ? 'pick' : 'rare'); setStatus(on ? `${s.name}에서 ${R.n} 룬을 뺐어요` : `${s.name}에 ${R.n} 룬 · ${R.d}`, 2); renderSkills(box); updateSkillBar();
    });
    w.appendChild(b);
  }
  if (cur && RUNES[cur]) { const d = document.createElement('div'); d.style.cssText = `width:100%;color:${RUNES[cur].c};font-size: 12px; font-family: Galmuri11, sans-serif`; d.textContent = RUNES[cur].d; w.appendChild(d); }
  return w;
}
function renderSkills(box) {
  box.innerHTML = ''; hoverSkill = null;
  const head = document.createElement('div'); head.className = 'thead';
  head.innerHTML = `<b style="color:#ffd24a">숙련도와 스킬</b> <span>든 무기를 쓸수록 그 무기 숙련도가 올라요</span><button type="button" id="tclose">닫기 (Esc)</button>`;
  box.appendChild(head);
  const body = document.createElement('div'); body.className = 'tbody'; body.style.flexDirection = 'column'; body.style.gap = '10px';
  box.appendChild(body);
  // all seven masteries
  const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(7,1fr);gap:6px';
  const cur = weaponKind();
  for (const k of MASTERY_KINDS) {
    const M = masteryLv(k), m = masteryOf(k), a = masteryNeed(M), b = masteryNeed(M + 1), f = M >= 20 ? 1 : (m.xp - a) / (b - a);
    const d = document.createElement('div'); d.style.cssText = `border:1px solid ${k === cur || (k === 'shield' && hasShield()) ? '#ffd24a' : '#4a4456'};padding:6px;font-size:12px;font-family:Galmuri11, sans-serif`;
    d.innerHTML = `<b>${MASTERY_NAME[k]}</b><br>숙련도 ${M}<div style="height:4px;background:#2a2632;margin:4px 0"><div style="height:4px;width:${Math.round(f * 100)}%;background:#c8961e"></div></div><span style="color:#9a93a6">피해 +${M}% · 포인트 ${pointsLeft(k)}</span>`;
    grid.appendChild(d);
  }
  body.appendChild(grid);
  const kinds = [cur, ...(hasShield() ? ['shield'] : [])];
  const calm = (G.player.combatT || 0) >= 5;
  for (const k of kinds) {
    const h = document.createElement('div'); h.className = 'hint'; h.style.marginTop = '6px';
    h.innerHTML = `<b style="color:#f4efe4">${MASTERY_NAME[k]}</b> 스킬 · ${TOUCHY() ? '누르면 고르기 · 다시 누르면 랭크 업 · 고른 스킬은 전투 화면 오른쪽 스킬 버튼에 (지금 무기 것 앞에서 4개)' : '고른 스킬에 마우스를 올리고 2~9를 누르거나 끌어서 단축키 칸에 놓기 · 단축키 칸 우클릭: 비우기 · 다시 누르면 랭크 업'} · 남은 포인트 ${pointsLeft(k)}`;
    body.appendChild(h);
    for (const tier of SKILL_TIERS) {
      const list = SKILL_LIST.filter(s => s.w === k && s.tier === tier);
      const row = document.createElement('div'); row.style.cssText = 'display:grid;grid-template-columns:70px repeat(4,1fr);gap:6px;align-items:stretch';
      row.innerHTML = `<div style="font-size: 12px; font-family: Galmuri11, sans-serif;color:#9a93a6;padding-top:6px">숙련도 ${tier}${tier === 15 ? '<br>패시브' : tier === 20 ? '<br>궁극기' : ''}</div>`;
      if (!list.length) { const d = document.createElement('div'); d.style.cssText = 'grid-column:span 4;font-size: 12px; font-family: Galmuri11, sans-serif;color:#6d6678;padding:6px;border:1px dashed #3a3444'; d.textContent = '다음 업데이트에서 열려요'; row.appendChild(d); body.appendChild(row); continue; }
      const open = masteryLv(k) >= tier, picked = pickOf(k, tier);
      for (const s of list) {
        const r = rankOf(s.id), sel = r > 0 || picked === s.id, R = potency(s.id);
        const c = document.createElement('div');
        c.style.cssText = `border:1px solid ${sel ? ROLE_C[s.role] : '#3a3444'};background:${sel ? 'rgba(255,255,255,.06)' : 'transparent'};padding:6px;font-size:12px;font-family:Galmuri11, sans-serif;opacity:${open ? 1 : .45};cursor:${open ? 'pointer' : 'default'}`;
        c.innerHTML = `<img src="${skillIconURL(s.id)}" alt="" style="float:left;width:42px;height:42px;image-rendering:pixelated;margin:0 6px 2px 0">` + `<span style="color:${ROLE_C[s.role]}">${s.role}</span> <b>${s.name}</b>${r ? ` <span style="color:#ffd24a">랭크 ${r}</span>` : ''}${k === 'shield' && sel && cSkill() === s.id ? ' <span style="color:#8fc8ff">[C]</span>' : ''}<br><span style="color:#c9c2d4">${s.d(R)}</span><br>${s.passive ? `<span style="color:#9fe0a0">패시브 · ${s.w === 'shield' ? '방패를' : MASTERY_NAME[s.w] + '을(를)'} 들면 늘 켜짐${picked === s.id ? '' : r ? ' · 눌러서 켜기' : ''}</span>` : `<span style="color:#7aa0ff">마나 ${manaCost(s.id)}</span> · <span style="color:#7d7688">쿨타임 ${(s.cd * (1 - .04 * (Math.max(1, r) - 1))).toFixed(1)}초</span>${tier === 20 && s.w !== 'shield' ? ' · <span style="color:#ffd24a">R 키</span>' : ''}`}`;
        if (sel && !s.passive) {
          c.draggable = true; c.title = '끌어서 아래 단축키 칸(2~9)에 놓기';
          c.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', 'skill:' + s.id); ev.dataTransfer.effectAllowed = 'copy'; });
          c.addEventListener('pointerenter', () => { hoverSkill = s.id; c.classList.add('hov'); });
          c.addEventListener('pointerleave', () => { if (hoverSkill === s.id) hoverSkill = null; c.classList.remove('hov'); });
          c.innerHTML += `<div style="color:#ffd24a;font-size: 12px; font-family: Galmuri11, sans-serif;margin-top:3px">${hotbar().includes(s.id) ? `단축키 ${HOT_KEYS[hotbar().indexOf(s.id)]}번 · ` : ''}2~9 키 또는 끌어 놓기</div>`;
          c.appendChild(runeRow(s, r, calm, box));
        }
        if (open) c.addEventListener('click', () => {
          const st = skillState();
          if (!sel || (s.passive && picked !== s.id)) {
            if (!r) { if (pointsLeft(k) < 1) { setStatus('스킬 포인트가 없어요 · 숙련도를 올리면 생겨요', 2); return; } st.ranks[s.id] = 1; }
            (st.picks[k] = st.picks[k] || {})[tier] = s.id;
            if (s.passive) { setStatus(`${s.name} 패시브를 켰어요`, 1.5); computeStatsSafe(); }
            else { if (k === 'shield') st.cTier = tier; hotPlace(s.id); }
          } else if (k === 'shield' && !s.passive && cSkill() !== s.id) {
            st.cTier = tier; setStatus(`${s.name}을(를) C 키에 놓았어요`, 1.5);
          } else {
            if (r >= 5) { setStatus('최대 랭크예요', 1.5); return; }
            if (pointsLeft(k) < 1) { setStatus('스킬 포인트가 없어요', 1.5); return; }
            st.ranks[s.id] = r + 1;
          }
          saveDirty = true; sound('equip'); renderSkills(box);
        });
        row.appendChild(c);
      }
      body.appendChild(row);
    }
  }
  const foot = document.createElement('div'); foot.className = 'hint';
  foot.textContent = '처음 고를 때 포인트 1개가 들어요. 고른 스킬을 다시 누르면 포인트 1개로 랭크가 올라요(최대 5, 랭크마다 효과 +15%, 쿨타임 −4%). 배운 스킬은 같은 단계에 여러 개여도 모두 쓸 수 있어요. 다른 스킬로 바꾸는 건 전투가 끝나고 5초 뒤부터 무료예요. 랭크 3이 되면 룬 하나를 끼울 수 있어요(불꽃·서리·번개는 효과 색도 바뀌어요).';
  body.appendChild(foot);
  $('tclose').addEventListener('click', closeTown);
}

// 즉시 약공격: melee enemies that are already next to you swipe at once, with no telegraph. Weak (half a normal hit),
// so the big telegraphed attacks still matter, but standing in a pack is no longer free.
const JABBERS = new Set(['horn', 'elite', 'fox', 'lancer', 'toad', 'beetle']);
function startJab(e, dx, dy) {
  e.state = 'jab'; e.t = .2; e.jabHit = false; e.yaw = Math.atan2(dy, dx);
  G.fx.push({ type: 'jab', x: e.x, y: e.y, yaw: e.yaw, r: e.r, t0: G.time });
  sound('jab');
}
function updateJab(e, dt, dx, dy, dist) {
  const p = G.player;
  if (e.t > .1) { e.x += Math.cos(e.yaw) * 2.6 * dt; e.y += Math.sin(e.yaw) * 2.6 * dt; }
  if (!e.jabHit && e.t <= .12) {
    e.jabHit = true;
    if (dist < e.r + 1 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * (e.type === 'elite' ? .75 : .5), e.x, e.y, e.lvl, false, e.type === 'elite' ? 'elite' : 'normal');
  }
  if (e.t <= 0) { e.state = 'chase'; e.jabCd = 1 + Math.random(); }
}
function drawJab(f) {
  const u = G.time - f.t0; if (u > .14) return;
  const pts = [];
  for (let k = -3; k <= 3; k++) {
    const a = f.yaw + k * .22, d = f.r + .45 + u * 2;
    const q = project(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, .55);
    pts.push([Math.round(q.sx), Math.round(q.sy)], [Math.round(q.sx) + 1, Math.round(q.sy)]);
  }
  drawDots(pts, u < .07 ? rgb(255, 250, 236) : rgb(255, 140, 110));
}

/* ---------- actions ---------- */
function attack() {
  const p = G.player;
  if (G.over || G.paused || p.roll > 0 || p.chan) return;
  if (p.atk > 0 || p.atkCd > 0) { p.queued = true; return; }
  p.yaw = aimYaw();
  const kind = KINDS[ST.mainBase.kind];
  // the whole act fits inside the attack interval: faster weapons squeeze every phase
  const total = kind.wind + kind.dur + kind.rec, fit = Math.min(1, atkIvl() * .95 / total);
  p.act = { wind: kind.wind * fit, dur: kind.dur * fit, rec: kind.rec * fit, kind: ST.mainBase.kind };
  p.critSwing = p.rollCrit > 0; p.rollCrit = 0; p.onRelease = null; p.swingSk = null; p.combatT = 0; p.charge = null;
  p.swingEmp = p.emp && p.emp.n > 0 ? p.emp : null; if (p.swingEmp && --p.emp.n <= 0) p.emp = null;
  p.at = 0; p.atk = 1; p.atkCd = atkIvl(); p.atkDir *= -1; p.hitSet = new Set(); p.shot = false; p.released = false; p.slammed = false;
  p.offTurn = ST.dual ? !p.offTurn : false;
  p.act.kind = p.offTurn ? 'stab' : ST.mainBase.kind;
  p.goto = null;
  if (ST.mainBase.kind === 'shoot') sound('draw');
}
const ROLL_T = .5;
function roll() {
  const p = G.player;
  if (G.over || G.paused || p.roll > 0 || p.pull > 0) return;   // a tongue round you: no rolling out of it
  // 바람길: a second charge that recharges on its own
  const spare = (ST.fx.roll2 || 0) >= 1 && p.rollCd > 0 && !(p.rollCd2 > 0);
  if (p.rollCd > 0 && !spare) return;
  let [mx, my] = moveInput();
  if (!mx && !my) { mx = Math.cos(p.yaw); my = Math.sin(p.yaw); }
  p.rx = mx; p.ry = my; p.roll = ROLL_T; if (spare) p.rollCd2 = .8; else p.rollCd = .8 * (pasOn('st_p_nimble') ? .7 : 1); p.nimbleT = ROLL_T + .5; if (ST.fx.roll2) p.rollCrit = ROLL_T + .9; p.iframe = Math.max(p.iframe, .42);
  for (let n = 0; n < 7; n++) G.sparks.push({ x: p.x - mx * .3, y: p.y - my * .3, z: .05, vx: -mx * 3 + (Math.random() - .5) * 3, vy: -my * 3 + (Math.random() - .5) * 3, vz: 1.5 + Math.random() * 2, t: 0, life: .3, color: DIRT, small: true });
  p.atk = 0; p.at = null; p.queued = false; p.onRelease = null;
  p.yaw = Math.atan2(my, mx);
  sound('roll');
  if (ST.fx.rollnova) later(ROLL_T, () => {   // 회오리 장화: a whirlwind where the roll ends
    if (G.over) return; const k = ST.fx.rollnova;
    shock(p.x, p.y, { r: 2.2, col: [200, 235, 220] }); pfx('mana-burst', p.x, p.y, { r: 1.4, life: .5 }); sound('sk_whoosh', .7);
    for (const e of foesNear(p.x, p.y, 2.2)) skillHit(e, 1.2 * k, 6);
  });
}
function drinkMana() {
  const p = G.player;
  if (G.over || G.paused) return;
  if ((C.mpots ?? 3) < 1) { setStatus('마나 물약이 비었어요. 적을 잡으면 조금씩 차요.'); return; }
  if ((p.mp ?? ST.maxMp) >= ST.maxMp) { setStatus('마나가 가득 찼어요.'); return; }
  C.mpots = (C.mpots ?? 3) - 1; p.mheal = 1.5; saveDirty = true;
  sound('potion'); hud();
}
function drinkPotion() {
  const p = G.player;
  if (G.over || G.paused) return;
  if (C.potions < 1) { setStatus('물약이 비었어요. 적을 잡으면 조금씩 차요.'); return; }
  if (p.hp >= ST.maxHp) { setStatus('체력이 가득 찼어요.'); return; }
  C.potions -= 1; p.heal = 2; saveDirty = true;
  sound('potion'); hud();
}
// 피해 기획: in an element's region, ordinary enemies hit 70% physical + 30% element, elites 60/40, bosses 50/50.
// Armour cuts the physical part, resistance the element part. Cold also slows you 30% for a second.
const ELEM_SHARE = { normal: .3, elite: .4, boss: .5 };
const elemShare = src => (MAP.zone >= 0 && ZONES[MAP.zone] && ZONES[MAP.zone].elem ? ELEM_SHARE[src || 'normal'] : 0);
// 용암 틈: standing in it burns 7%/s of max life, less with fire resistance; rolling over it is safe
function lavaFloor(dt) {
  const p = G.player;
  if (!MAP.hazards || !MAP.hazards.length || MAP.region !== 5) return;
  if (Math.random() < dt * 6) {   // the seams spit sparks near you
    const h = MAP.hazards[Math.floor(Math.random() * MAP.hazards.length)];
    if (Math.hypot(h.x - p.x, h.y - p.y) < 14) { const a = Math.random() * 6.283, d = Math.random() * h.r * .6;
      G.sparks.push({ x: h.x + Math.cos(a) * d, y: h.y + Math.sin(a) * d, z: .05, vx: 0, vy: 0, vz: 2 + Math.random() * 2, t: 0, life: .6, color: Math.random() < .5 ? [255, 180, 70] : [255, 110, 40], small: true }); }
  }
  const z = hazardAt(p.x, p.y, 'lava');
  if (!z || z.w < .15 || p.roll > 0 || p.iframe > 0) { p.lavaT = 0; return; }
  const res = clamp((ST.resFire || 0) - (C.level > 50 ? 30 : C.level > 30 ? 15 : 0), -50, 75) / 100;
  p.hp -= ST.maxHp * .07 * (1 - res) * dt; p.combatT = 0;
  p.lavaT = (p.lavaT || 0) + dt;
  if (Math.random() < dt * 18) G.sparks.push({ x: p.x + (Math.random() - .5) * .5, y: p.y + (Math.random() - .5) * .5, z: .1, vx: 0, vy: 0, vz: 2.5, t: 0, life: .4, color: [255, 150, 50], small: true });
  if (p.lavaT > .6) { p.lavaT = 0; sound('lava_hiss'); sound('hurt', .6); setStatus('용암 위예요! 구르기로 건너요', 1.2); }
  if (p.hp <= 0) { p.hp = 0; G.over = true; p.heal = 0; sound('fail'); setStatus(deathText(), 1e9); }
}
// 나머지 지역 기믹: 진창 물보라, 협곡 낙석, 첨탑 낙뢰, 별빛 틈 균열 (each shown on the ground before it lands)
const TRAP_T = 3.2, trapPhase = h => (G.time + h.ph) % TRAP_T;
function terrainEvents(dt) {
  const p = G.player, rg = MAP.region;
  if (MAP.town || MAP.cave || G.over) return;   // 프롤로그 동굴: 협곡 낙석 없음
  if (rg === 4 && MAP.hazards) for (const h of MAP.hazards) {   // 성채 함정: spikes shoot up on a beat; the plate rattles first
    if (h.kind !== 'trap') continue;
    const ph = trapPhase(h), up = ph > 2.6;
    if (up && !h.up) { h.up = true; h.hit = new Set();
      if (Math.hypot(h.x - p.x, h.y - p.y) < 14) { sound('trap_spike', .7); for (let k = 0; k < 6; k++) G.bits.push({ x: h.x + (Math.random() - .5) * 1.4, y: h.y + (Math.random() - .5) * 1.4, z: .2, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 2.5, t: 0, life: .4, big: false, c: [200, 196, 210] }); } }
    if (!up) h.up = false;
    if (ph > 1.9 && ph < 2.6 && !h.warned) { h.warned = true; if (Math.hypot(h.x - p.x, h.y - p.y) < 7) sound('trap_warn', .5); } else if (ph < 1.9) h.warned = false;
    if (!up) continue;
    const on = (x, y) => Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) < h.r;
    if (!h.hit.has('p') && on(p.x, p.y) && p.roll <= 0) { h.hit.add('p'); hurtPlayer(hitDamage(areaLevel(MAP.zone)) * 1.6, h.x, h.y, areaLevel(MAP.zone), true); if (!G.trapSaid) { G.trapSaid = true; setStatus('함정 발판! 덜컹거리면 비켜요', 2); } }
    for (const e of G.enemies) if (!h.hit.has(e) && e.type !== 'boss' && !e.flying && on(e.x, e.y)) { h.hit.add(e); envHit(e, .25, [210, 210, 230], '적이 함정에 걸렸어요!'); stunFoe(e, .6); }
  }
  if (rg === 1 && hazardAt(p.x, p.y, 'bog')?.w > .1 && p.gaitK > .5 && Math.random() < dt * 2.5) sound('squelch', .6);
  if (rg === 1 && hazardAt(p.x, p.y, 'bog')?.w > .1 && (Math.abs(p.iceVx || 0) + 1) && Math.random() < dt * 8)
    G.sparks.push({ x: p.x + (Math.random() - .5) * .5, y: p.y + (Math.random() - .5) * .5, z: .05, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 1.2, t: 0, life: .35, color: [96, 90, 60], small: true });
  if (rg === 2 || rg === 6) {   // falling rocks off the canyon walls / lightning on the spire
    G.terrT = (G.terrT ?? 4) - dt;
    if (G.terrT <= 0) {
      G.terrT = (rg === 6 ? 3.5 : 4.5) + Math.random() * 3;
      const n = rg === 2 ? 1 + (Math.random() < .5 ? 1 : 0) : 1, lvl = areaLevel(MAP.zone);
      for (let k = 0; k < n; k++) {
        const a = Math.random() * 6.283, d = k ? 2 + Math.random() * 3 : .6 + Math.random() * 2, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!canStand(x, y, .3)) continue;
        G.icicles.push(rg === 2 ? { x, y, t: 0, T: 1.4, lvl, el: 'fire', r: 1.25, arena: true, rock: true } : { x, y, t: 0, T: 1.2, lvl, el: 'light', r: 1.4, arena: true, bolt: true });
      }
      if (rg === 6) { G.flash = Math.max(G.flash || 0, .15); }
      else { G.shake = Math.max(G.shake, .08); }
    }
  }
  if (rg === 7) {   // rifts: shimmer, and carry you to the twin
    for (const h of MAP.hazards) if (h.to && Math.random() < dt * 5 && Math.hypot(h.x - p.x, h.y - p.y) < 16) {
      const a = Math.random() * 6.283; G.sparks.push({ x: h.x + Math.cos(a) * h.r, y: h.y + Math.sin(a) * h.r, z: .05, vx: -Math.cos(a) * .6, vy: -Math.sin(a) * .6, vz: 1.4, t: 0, life: .7, color: Math.random() < .5 ? [200, 170, 255] : [255, 255, 255], small: true }); }
    p.riftCd = Math.max(0, (p.riftCd || 0) - dt);
    const z = hazardAt(p.x, p.y, 'rift');
    if (z && z.w > .3 && z.h.to && !p.riftCd) {
      const o = z.h.to, ang = Math.atan2(o.y - z.h.y, o.x - z.h.x);
      let tx = o.x + Math.cos(ang) * (o.r + .9), ty = o.y + Math.sin(ang) * (o.r + .9);
      for (let k = 0; k < 12 && !canStand(tx, ty, .4); k++) { const b = ang + k * .52; tx = o.x + Math.cos(b) * (o.r + .9); ty = o.y + Math.sin(b) * (o.r + .9); }
      burst(p.x, p.y, .6, 10, [190, 160, 255]);
      p.x = tx; p.y = ty; p.riftCd = 2.5; p.iceVx = p.iceVy = 0;
      burst(p.x, p.y, .6, 14, [230, 220, 255]); sound('rift_warp'); G.hitstop = .06;
      G.fx.push({ type: 'ring', x: o.x, y: o.y, t0: G.time, r: 1.8, col: [200, 170, 255], T: .35 });
      if (!G.riftSaid) { G.riftSaid = true; setStatus('균열이 다른 균열로 이어져 있어요', 2); }
    }
  }
}
function hurtPlayer(raw, fromX, fromY, attackerLevel, strong, src) {
  const p = G.player;
  if (p.iframe > 0 || G.over || p.veilT > 0) return;
  if (p.iceArmorT > 0 && G.atkE && alive(G.atkE)) { G.atkE.slowT = Math.max(G.atkE.slowT || 0, 1); G.atkE.slowK = Math.max(G.atkE.slowK || 0, .4); }   // 얼음 갑옷
  if (p.decoyT > 0 && Math.random() < .5) { burst(p.x + (Math.random() - .5) * 1.6, p.y + (Math.random() - .5) * 1.6, 1, 8, p.decoyCol || [120, 96, 170]); p.iframe = .2; return; }   // 분신·정령 매가 대신 맞음
  if (p.recall > 0) { p.recall = 0; setStatus('맞아서 귀환이 끊겼어요', 1.6); }
  p.combatT = 0;
  const A = G.atkE;
  if (A && alive(A)) {   // the enemy swinging right now (not its projectiles)
    if ((A.blindT || 0) > 0) { burst(p.x, p.y, 1.2, 5, [255, 250, 220]); p.iframe = .2; return; }   // 실명: it swings at nothing
    if (((A.missT || 0) > 0 || (p.smokeT > 0 && Math.hypot(A.x - p.x, A.y - p.y) < 3.6)) && Math.random() < .5) { burst(p.x, p.y, 1.2, 5, [190, 190, 200]); p.iframe = .2; return; }
    if (A.weakT > 0) raw *= 1 - (A.weakK || 0);
    affixOnHit(A);
    if (p.wallT > 0) { p.wallT = 0; sound('block'); burst(p.x, p.y, 1.1, 12, [240, 236, 220]); p.iframe = .35; dealDamage(A, C.equip.main, p.wallK || 2); return; }
  }
  if (p.ripT > 0) { p.ripT = 0; p.emp = { n: 1, k: p.ripK || 1, g: 1 }; burst(p.x, p.y, 1.2, 14, [255, 200, 120]); setStatus('받아치기! 다음 공격 강화', 1.2); }
  if (p.guardT > 0 && fromX != null && Math.abs(angDiff(Math.atan2(fromY - p.y, fromX - p.x), p.yaw)) < 1.4) raw *= .4;
  if (p.drT > 0) raw *= 1 - (p.drK || 0);
  { const n = pasOn('st_p_nimble'); if (n && p.nimbleT > 0) raw *= 1 - Math.min(.8, .5 * n); }
  { const m = pasOn('sl_p_mate'); if (m && hasShield()) raw *= 1 - .1 * m; }
  { const en = pasOn('cl_p_endure'); if (en && p.hp < ST.maxHp * .3) raw *= 1 - Math.min(.6, .25 * en); }
  { const ar = pasOn('th_p_arm'); if (ar) raw *= 1 - .1 * ar; }
  let dmg = raw;
  const blk = ST.block ? ST.block + 5 * pasOn('sl_p_mate') + 10 * pasOn('sh_p_wall') : 0;
  if (blk && Math.random() * 100 < blk) {
    onBlock(A);
    masteryOf('shield').xp += 2 * C.level; refreshMastery('shield');
    if (!strong) { burst(p.x, p.y, 1.2, 6, [230, 230, 240]); sound('block'); p.iframe = .3; return; }
    dmg *= .5; sound('block');
  }
  let elem = MAP.zone >= 0 && ZONES[MAP.zone] ? ZONES[MAP.zone].elem : null;
  if (elem === 'all') elem = ['fire', 'cold', 'light'][Math.floor(Math.random() * 3)];   // 별빛 틈: each blow is one of the three
  const share = elemShare(src), res = Math.max(-50, Math.min(75, ((elem === 'fire' ? ST.resFire : elem === 'light' ? ST.resLight : ST.resCold) || 0) - (C.level > 50 ? 30 : C.level > 30 ? 15 : 0))) / 100;   // 기획: 30레벨 넘으면 저항 −15%, 50레벨 넘으면 −30%
  const cold = dmg * share * (1 - res);
  dmg = Math.max(1, Math.round(dmg * (1 - share) * (1 - damageReduction(ST.armor * (p.armT > 0 ? 1 + (p.armK || 0) : 1) * (1 + .3 * pasOn('sm_p_plate')), attackerLevel)) + cold));
  if (share > 0 && elem === 'fire') {   // 불: the fire part keeps burning for two seconds more
    p.scorch = 2; p.scorchDps = Math.max(p.scorchDps || 0, cold * .2);
  } else if (share > 0 && elem === 'light') {   // 번개: a crackle, no slow
    G.zaps.push({ a: [p.x - .3, p.y - .2], b: [p.x + .3, p.y + .2], t: .1, col: [255, 240, 160] });
  } else if (share > 0) {
    p.chill = 1;
    for (let n = 0; n < 8; n++) { const a = Math.random() * 6.283; G.sparks.push({ x: p.x, y: p.y, z: 1, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, vz: 2 + Math.random() * 2, t: 0, life: .35, color: [170, 220, 255], small: true }); }
  }
  if (p.storeT > 0) p.stored = (p.stored || 0) + dmg * (p.storeK || .3);   // 대장장이의 인내
  if (p.barrier > 0) {   // 보호막 eats the blow first
    if (fromX != null) { p.barHitA = Math.atan2(fromY - p.y, fromX - p.x); p.barHitT = G.time; }
    const ab = Math.min(p.barrier, dmg); p.barrier -= ab; dmg = Math.round(dmg - ab);
    burst(p.x, p.y, 1.1, 8, [170, 220, 255]);
    if (dmg <= 0) { p.iframe = .4; sound('block'); addFloater(p.x, p.y, 2.2, Math.round(ab), rgb(150, 210, 255)); return; }
  }
  p.hp -= dmg; p.iframe = .6; p.hurt = .25; padRumble(.55, .3, 140);
  if (A && alive(A) && A.type !== 'boss') { const big = A.type === 'elite' || strong; pfx(['beetle', 'golem', 'armor', 'warden', 'stoneguard', 'obsidian'].some(k => (A.type + (A.kind || '')).includes(k)) ? 'blunt-hit' : 'claw-swipe', p.x, p.y, { z: 1, k: big ? 1.5 : 1, angle: Math.atan2(p.y - A.y, p.x - A.x), palette: mobFxPal() }); }   // 적 근접 공격 효과
  if (p.counterT > 0 && A && alive(A)) { later(.05, () => { if (alive(A)) { smearFx('slash', 2, .6); sound('swish'); dealDamage(A, C.equip.main, p.counterK || 1.2); } }); }   // 불굴
  if (ST.fx.thorns) thornsBack(dmg * .5 * ST.fx.thorns);
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  if (!(p.steadyT > 0)) { p.vx += Math.cos(a) * 9; p.vy += Math.sin(a) * 9; }
  G.shake = .25; G.hitstop = .06;
  addFloater(p.x, p.y, 2.2, dmg, HURT);
  sound('hurt');
  if (p.hp <= 0) {
    G.over = true; p.heal = 0; sound('fail');
    setStatus(deathText(), 1e9);
  }
  hud();
}

// 가시 돌비늘: what hurt you comes back on everyone close
function thornsBack(v) {
  const p = G.player, d = Math.max(1, Math.round(v));
  for (const e of G.enemies) {
    if (!alive(e) || Math.hypot(e.x - p.x, e.y - p.y) > 2.6 + e.r) continue;
    e.hp -= d; e.flash = .1; addFloater(e.x, e.y, 1.4, d, [200, 200, 190]);
    G.zaps.push({ a: [p.x, p.y], b: [e.x, e.y], t: .12, col: [214, 208, 196] });
    if (e.hp <= 0) killEnemy(e);
  }
  for (let n = 0; n < 10; n++) { const a = n / 10 * 6.283; G.sparks.push({ x: p.x, y: p.y, z: .9, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, vz: 1, t: 0, life: .25, color: [200, 196, 186], small: true }); }
}
// 잿빛 도끼: a patch of burning ash where the head came down
function ashPatch(x, y, k) {
  const hand = C.equip.main, s = hand ? itemStats(hand) : FIST;
  G.ashes.push({ x, y, r: 1.4, t: 3 * k, T: 3 * k, dps: (s.min + s.max) / 2 * .5 });
}
// 쌍둔 그림자: a see-through double that cuts a beat after you, from your side
function spawnClone(p) {
  const side = p.atkDir || 1, a = p.yaw, ox = -Math.sin(a) * .55 * side, oy = Math.cos(a) * .55 * side;
  G.clones.push({ x: p.x + ox, y: p.y + oy, yaw: a, t: .12, life: .42, done: false, dir: -(p.atkDir || 1), k: ST.fx.clone, hand: p.offTurn ? C.equip.off : C.equip.main });
}

/* ---------- dealing damage ---------- */
// 적도 지형의 영향을 받아요: lava burns them, bog and ice slow them, rifts carry them off, and falling rocks,
// lightning and a boss's own signature blows hit whatever stands there. Lure them in.
function envHit(e, frac, col, label) {
  if (!alive(e) || e.state === 'dead' || e.state === 'spawn') return;
  const d = Math.max(1, Math.round(e.maxHp * (e.type === 'boss' ? frac * .15 : frac)));
  e.hp -= d; e.flash = .12; addFloater(e.x, e.y, 1.3, d, rgb(...col));
  if (label && !G.envSaid) { G.envSaid = true; setStatus(label, 1.6); }
  if (e.hp <= 0) killEnemy(e);
}
function enemyTerrain(e, dt) {
  if (!MAP.hazards || !MAP.hazards.length || e.flying || e.type === 'bat' || e.type === 'wisp' || e.state === 'dead') return 1;
  const rg = MAP.region;
  if (rg === 5) { const z = hazardAt(e.x, e.y, 'lava'); if (z && z.w > .15) {
      e.lavaAt = G.time; e.burn = Math.max(e.burn || 0, .6); e.burnTick = e.burnTick || 0; e.burnDps = Math.max(e.burnDps || 0, e.maxHp * (e.type === 'boss' ? .012 : .09));
      if (Math.random() < dt * 10) G.sparks.push({ x: e.x + (Math.random() - .5) * .6, y: e.y + (Math.random() - .5) * .6, z: .2, vx: 0, vy: 0, vz: 2.4, t: 0, life: .4, color: [255, 150, 50], small: true });
      if (Math.random() < dt * 2) sound('lava_hiss', .5);
      if (!G.envSaid) { G.envSaid = true; setStatus('적이 용암에 타고 있어요!', 1.6); } } return 1; }
  if (rg === 1) return hazardAt(e.x, e.y, 'bog')?.w > .1 ? .5 : 1;
  if (rg === 3) { const z = hazardAt(e.x, e.y, 'ice'); if (z && z.w > 0) { e.yaw += (Math.random() - .5) * dt * 4; return .7; } return 1; }
  if (rg === 7 && e.type !== 'boss') {
    e.riftCd = Math.max(0, (e.riftCd || 0) - dt);
    const z = hazardAt(e.x, e.y, 'rift');
    if (z && z.w > .3 && z.h.to && !e.riftCd) { const o = z.h.to, a = Math.random() * 6.283;
      burst(e.x, e.y, .6, 8, [190, 160, 255]); e.x = o.x + Math.cos(a) * (o.r + .8); e.y = o.y + Math.sin(a) * (o.r + .8); e.riftCd = 4; burst(e.x, e.y, .6, 10, [230, 220, 255]); sound('rift_warp', .5); }
  }
  return 1;
}
// 룬이 맞힌 적에게: 불타기·느려짐·번개 튐·흡혈·처형 (번개는 dealDamage를 다시 부르지 않고 직접 깎는다)
let runeSndT = -9;
function runeHit(e, dmg, rn, sk) {
  const P = G.player, snd = n => { if (G.time - runeSndT > .12) { runeSndT = G.time; sound(n, sndGain(n, -31)); } };
  if (rn === 'fire') { e.burn = Math.max(e.burn || 0, 3); e.burnTick = e.burnTick || 0; e.burnDps = Math.max(e.burnDps || 0, dmg * .45 / 3); snd('sk_fire'); }
  else if (rn === 'frost') { e.slowT = Math.max(e.slowT || 0, 2.5); e.slowK = Math.max(e.slowK || 0, .45); snd('sk_ice'); burst(e.x, e.y, 1, 4, [170, 225, 255]); }
  else if (rn === 'storm') {
    const near = G.enemies.filter(o => o !== e && alive(o) && Math.hypot(o.x - e.x, o.y - e.y) < 3.5).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, 2);
    for (const o of near) { const d = Math.max(1, Math.round(dmg * .35)); o.hp -= d; o.flash = .08; wake(o); o.lastHit = { dmg: d, t: G.time, el: 'light' }; addFloater(o.x, o.y, 1.4, d, LIGHT_C); G.zaps.push({ a: [e.x, e.y], b: [o.x, o.y], t: .18 }); if (o.hp <= 0) killEnemy(o); }
    if (near.length) snd('sk_zap');
  }
  else if (rn === 'leech') { const h = dmg * .05; if (P.hp < ST.maxHp) { P.hp = Math.min(ST.maxHp, P.hp + h); if (Math.random() < .3) burst(P.x, P.y, 1.2, 2, [224, 80, 122]); } }
  else if (rn === 'reap' && e.hp <= 0 && G.cds[sk] > 0) { G.cds[sk] = Math.max(0, G.cds[sk] - 1); glint(P.x, P.y, 1.6, RUNES.reap.c, false); }
}
function dealDamage(e, handItem, falloff = 1) {
  const b = handItem ? BASES[handItem.base] : FIST, s = handItem ? itemStats(handItem) : FIST;
  const roll = s.min + Math.random() * (s.max - s.min);
  const behind = Math.abs(angDiff(Math.atan2(G.player.y - e.y, G.player.x - e.x), e.yaw || 0)) > 1.9;
  const crit = Math.random() * 100 < ST.crit + (G.player.focusT > 0 ? 25 : 0) + (behind ? 20 * pasOn('st_p_back') : 0) + (debuffed(e) ? 15 * pasOn('cl_p_wound') : 0) || !!G.player.critSwing;
  // 여섯 번째 반지: hitting the same enemy again and again stacks damage
  const P0 = G.player;
  let stackMult = 1;
  if (ST.fx.stack) { if (P0.stkE === e) { stackMult = 1 + P0.stk * .1 * ST.fx.stack; P0.stk = Math.min(5, P0.stk + 1); } else { P0.stkE = e; P0.stk = 1; } }
  falloff *= stackMult;
  const R = resOf(e); if (e.alias === 'mote') { const el = ['fire', 'cold', 'light'][e.elemI || 0]; R.fire = R.cold = R.light = -30; R[el] = 75; }
  const fire = roll * ST.fire / 100 * (1 - R.fire / 100), cold = roll * ST.cold / 100 * (1 - R.cold / 100), light = roll * ST.light / 100 * (1 - R.light / 100);
  const groggyMult = e.state === 'groggy' ? 1.5 : 1;
  let shell = armorCut(e, b);   // 붉은 협곡: shells turn part of the blow aside
  if (e.alias === 'warden' && e.state !== 'groggy' && !(e.shieldBroken > 0)) {   // 녹슨 파수꾼: the shield takes blows from the front
    const fa = Math.atan2(P0.y - e.y, P0.x - e.x);
    if (Math.abs(angDiff(fa, e.yaw)) < 1.1) {
      shell = 1 - (1 - shell) * (b.kind === 'smash' ? .55 : .2);
      e.shieldHp = (e.shieldHp == null ? 4 : e.shieldHp) - (b.kind === 'smash' ? 2 : 1);
      glint(e.x + Math.cos(e.yaw) * .4, e.y + Math.sin(e.yaw) * .4, 1, '#e8e8f0', false); sound('block');
      if (e.shieldHp <= 0) { e.shieldBroken = 6; e.shieldHp = 4; burst(e.x, e.y, 1, 14, [150, 84, 50]); setStatus('파수꾼의 방패가 깨졌다!'); }
    }
  }
  let pas = 1;   // 숙련도 15 패시브
  { const k1 = pasOn('st_p_blood'), k2 = pasOn('sl_p_read'), k3 = pasOn('sm_p_bone'), k4 = pasOn('th_p_reach'), k5 = pasOn('sl_p_rhythm'), k6 = pasOn('bw_p_sniper');
    if (k1 && e.bleedT > 0) pas *= 1 + .15 * k1;
    if (k2 && debuffed(e)) pas *= 1 + .2 * k2;
    if (k3 && (e.stun > 0 || e.state === 'groggy')) pas *= 1 + .4 * k3;
    if (k4 && Math.hypot(e.x - P0.x, e.y - P0.y) >= 3) pas *= 1 + .2 * k4;
    if (k6) pas *= 1 + .1 * k6;
    if (k5 || pasOn('sl_p_combo')) { P0.rhy = (P0.rhy || 0) + 1; if (P0.rhy > 3) { P0.rhy = 0; if (k5) { pas *= 1 + .5 * k5; glint(e.x, e.y, 1.2, '#ffd24a', false); } } else if (P0.rhy === 3 && pasOn('sl_p_combo')) addGroggy(e, 10 * pasOn('sl_p_combo')); }
    const k7 = pasOn('th_p_pierce'); if (k7 && b.kind === 'thrust') { e.vulnT = Math.max(e.vulnT || 0, 4); e.vulnK = Math.max(e.vulnK || 0, .1 * k7); }
    const k8 = pasOn('sm_p_after'); if (k8 && e.stun > 0 && !e.afterQ && e.type !== 'boss') { e.afterQ = 1; later(e.stun, () => { e.afterQ = 0; if (!alive(e)) return; shock(e.x, e.y, { r: 1.8, col: [200, 170, 120], dust: 4 }); for (const o of foesNear(e.x, e.y, 2.2)) { o.slowT = 3; o.slowK = Math.max(o.slowK || 0, Math.min(.7, .4 * k8)); } }); } }
  const rsk = G.runeSk || G.curSk, rn = rsk ? runeOf(rsk) : null;   // 스킬 룬
  if (rn === 'reap' && e.hp <= e.maxHp * .35) falloff *= 1.6;
  const skill = pas * (1 + masteryLv(b.kind || 'slash') / 100) * (e.vulnT > 0 ? 1 + (e.vulnK || 0) : 1);   // 숙련도 +1%/lv, 약점 노출 등
  const emp = P0.swingEmp;   // 받아치기·망치질: the next swing carries more
  let dmg = Math.max(1, Math.round((roll * (1 + ST.atk / 100) * (crit ? 2 + (e.judgeT > 0 ? e.judgeK || 0 : 0) : 1) + fire + cold + light) * falloff * groggyMult * (1 - shell) * skill * (emp ? 1 + (emp.k || 0) : 1)));
  if (P0.stored > 0 && !(P0.storeT > 0)) { dmg += Math.round(P0.stored); P0.stored = 0; G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1, t0: G.time }); }
  if (e.riftShield > 0) { dmg = Math.max(1, Math.round(dmg * .15)); glint(e.x, e.y, 3, '#ffe08a', false); }
  e.hp -= dmg; e.flash = .1;
  { const skp = (SKILL_FX[rsk] || {}).pal, skEl = (rn && RUNES[rn].pal) || (['fire', 'cold', 'light'].includes(skp) ? skp : null), share = (fire + cold + light) / Math.max(1, roll);
    e.lastHit = { dmg, crit, t: G.time, sk: !!rsk, el: skEl || (share >= .25 ? (fire >= cold && fire >= light ? 'fire' : cold >= light ? 'cold' : 'light') : null), kind: b.kind }; }   // 마지막 일격: 죽는 모습을 정한다
  if (rn) runeHit(e, dmg, rn, rsk);
  if (!G.curSk) hitPfx(e, crit, fire > cold && fire > light && fire > 0 ? 'fire' : cold > light && cold > 0 ? 'cold' : light > 0 ? 'light' : null);
  if (e.alias === 'mote') { e.elemI = ((e.elemI || 0) + 1) % 3; e.pal = MOTE_PAL[e.elemI]; }   // 떠도는 점: every hit turns it to the next element
  if (P0.leechT > 0) P0.hp = Math.min(ST.maxHp, P0.hp + dmg * (P0.leechK || 0));
  if (emp && emp.g > 1 && e.type !== 'elite' && e.type !== 'boss') stunFoe(e, .5);
  // 밀치기: blunt weapons throw foes much further (more on a crit); a big throw sends them flying (see flung)
  const heavy = (b.kind === 'smash' ? 2.2 : b.kind === 'cleave' ? 1.3 : 1) * (crit ? 1.5 : 1) * (1 + (ST.kbBonus || 0)) * (1 + .5 * pasOn('cl_p_weight')) * (pasOn('th_p_arm') ? 1.5 : 1);
  const a = Math.atan2(e.y - G.player.y, e.x - G.player.x), kb = (6 + b.kb * 8) * heavy * (e.type === 'boss' ? .06 : e.type === 'elite' ? .35 : 1);
  e.vx += Math.cos(a) * kb; e.vy += Math.sin(a) * kb;
  if (kb > 13) fling(e);
  if (e.type === 'horn' && e.state === 'windup') { e.state = 'stun'; e.t = .5; } // hitting a charger mid wind-up interrupts it
  if (e.type === 'spore' && e.state === 'puff') { e.state = 'idle'; e.cd = 1.2; }
  if (e.type === 'toad' && e.state === 'aim') { e.state = 'rest'; e.t = .6; e.cd = 1.2; }   // a hit while it takes aim spoils the tongue
  if (e.type === 'wisp' && e.state === 'cast') { e.state = 'idle'; e.cd = 1.4; }
  if (e.type === 'lancer' && e.state === 'windup') { e.state = 'retreat'; e.t = .3; }
  if (e.type === 'raider' && e.state === 'aim') { e.state = 'chase'; e.cd = 1; }
  if ((e.type === 'elite' || e.type === 'boss') && e.state !== 'groggy' && e.lock <= 0) {
    e.gauge += b.groggy * (e.type === 'boss' ? .7 : 2) * (crit ? 1.5 : 1) * (emp && emp.g || 1) * pasGroggy();
    if (e.gauge >= 100) { e.gauge = 100; e.state = 'groggy'; e.t = 4; e.vx = e.vy = 0; setStatus('그로기! 4초 동안 받는 피해 +50%'); sound('groggy'); }
  }
  if (cold > 0) e.slow = 1;
  if (fire > 0) { e.burn = 3; e.burnDps = fire / 3; }
  elemHitFx(e, fire, cold, light);
  if (light > 0) {
    let best = null, bd = 3;
    for (const o of G.enemies) if (o !== e && alive(o)) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
    if (best) {
      const chain = Math.max(1, Math.round(light / (1 - R.light / 100) * (1 - resOf(best).light / 100) * .5));
      best.hp -= chain; best.flash = .08;
      addFloater(best.x, best.y, 1.4, chain, LIGHT_C);
      G.zaps.push({ a: [e.x, e.y], b: [best.x, best.y], t: .15 });
      if (best.hp <= 0) killEnemy(best);
    }
  }
  addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), dmg, shell >= .6 ? rgb(150, 146, 140) : crit ? SIGNAL : fire > cold && fire > light && fire > 0 ? FIRE_C : WHITE, crit);
  hitFlare(e, crit, fire > 0 || cold > 0 || light > 0 ? smearRamp() : null);
  e.squash = .14;
  bodyHit(e, a, crit || b.kb > .5);
  G.hitstop = Math.max(G.hitstop, b.hs * 1.3 + (crit ? .04 : 0)); G.shake = Math.max(G.shake, crit ? .18 : .06 + b.kb * .06);
  sound(crit ? 'crit' : shell >= .6 ? 'shell' : b.kind === 'smash' ? 'hit_smash' : b.kind === 'stab' || b.kind === 'thrust' ? 'hit_stab' : b.kind === 'shoot' ? 'hit_shoot' : b.kind ? 'hit_slash' : 'hit_fist');
  if (crit) G.fx.push({ type: 'star', x: e.x, y: e.y, z: .9 + (e.type === 'elite' ? .4 : 0), t0: G.time });
  if (e.hp <= 0) killEnemy(e);
}
const MOTE_PAL = [[[90, 20, 10], [230, 110, 40], [255, 230, 150]], [[20, 40, 90], [110, 180, 240], [230, 246, 255]], [[80, 70, 10], [230, 210, 70], [255, 252, 200]]];
/* ---------- 엔딩: the rift closes, the light runs home, every lantern in the town comes on ---------- */
function startEnding() {
  if (G.ending) return;
  const p = G.player;
  G.ending = { t: 0, x: p.x, y: p.y, first: !C.cleared };
  C.cleared = (C.cleared || 0) + 1; saveDirty = true;
  sound('victory'); G.shake = .8;
}
function updateEnding(dt) {
  if (G.endingAt && G.time > G.endingAt) { G.endingAt = 0; startEnding(); }
  const E = G.ending; if (!E) return;
  E.t += dt;
  const p = G.player;
  if (E.t < 3.2 && !E.inTown) {   // shards of night are pulled into a pillar of light where the boss fell
    for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r = 6 + Math.random() * 5; G.sparks.push({ x: E.x + Math.cos(a) * r, y: E.y + Math.sin(a) * r, z: Math.random() * 4, vx: -Math.cos(a) * r * 1.2, vy: -Math.sin(a) * r * 1.2, vz: 2, t: 0, life: .8, color: [ELEM_C.fire, ELEM_C.cold, ELEM_C.light, [255, 250, 255]][k % 4], small: k % 2 === 0 }); }
    if (Math.random() < dt * 6) G.fx.push({ type: 'ring', x: E.x, y: E.y, t0: G.time, r: 2 + Math.random() * 4, col: [230, 220, 255], T: .5 });
    G.shake = Math.max(G.shake, .15);
  }
  if (E.t > 3.2 && !E.inTown) {   // white out, then home
    E.inTown = true; E.t = 0;
    changeZone(-1, 'home', '틈이 닫혔어요<small>등불 나루로 돌아가는 중…</small>');
  }
  if (E.inTown && E.t > .4 && !E.lit) { E.lit = true; const S = C.story; if (S && S.ch === STORY.length - 1) { S.ch = STORY.length; S.on = false; C.gold += STORY[STORY.length - 1].gold; saveDirty = true; updateQuestHud(); } G.beaconFx = { t: 1.15 }; }
  if (E.inTown && E.t > 3.4 && !E.shown) { E.shown = true; showEnding(); }
}
function drawEndingFx() {
  const E = G.ending; if (!E) return;
  if (!E.inTown) {
    const k = clamp(E.t / 3.2, 0, 1), q = project(E.x, E.y, 0), w = 6 + k * 40;
    for (let iy = 0; iy < H; iy++) for (let ix = Math.max(0, (q.sx - w) | 0); ix < Math.min(W, q.sx + w); ix++) { const d = Math.abs(ix - q.sx) / w; if (bayerAt(ix, iy) > d) pix[iy * W + ix] = d < .3 ? rgb(255, 252, 240) : rgb(220, 210, 255); }
    if (k > .7) { const f = (k - .7) / .3; for (let i = 0; i < pix.length; i++) if (bayerAt(i % W, (i / W) | 0) < f) pix[i] = rgb(255, 252, 244); }
  } else if (MAP.town) {   // lanterns coming on one by one: warm dots rising over the whole town
    const n = Math.min(160, E.t * 26), t = G.time, pts = [], hot = [];
    for (let k = 0; k < n; k++) { const x = (hash(k, 11) * W) | 0, y = ((hash(k, 12) * H * .9) - Math.max(0, E.t - k / 26) * 3 % H + H) % H | 0; (Math.sin(t * 4 + k) > .3 ? hot : pts).push([x, y]); }
    drawDots(pts, rgb(255, 190, 90)); drawDots(hot, rgb(255, 236, 170));
  }
}
function showEnding() {
  const m = Math.floor((C.playT || 0) / 60), h = Math.floor(m / 60);
  const el = document.createElement('div'); el.id = 'ending';
  el.innerHTML = `<div class="box"><div class="et">별빛 틈이 닫혔어요</div>
    <p>깨진 밤하늘이 다시 이어지고, 틈에서 새어 나오던 것들이 잠잠해졌어요.<br>광장의 큰 등불이 여덟 조각을 모두 되찾아 다시 타올라요.</p>
    <p class="say">하엘: "${STORY[STORY.length - 1].outro.join(' ')}"</p>
    <table><tr><td>레벨</td><td>${C.level}</td></tr><tr><td>플레이 시간</td><td>${h}시간 ${m % 60}분</td></tr><tr><td>쓰러뜨린 적</td><td>${C.killsTotal || 0}</td></tr><tr><td>보스 처치</td><td>${C.bossKills || 0}번</td></tr><tr><td>틈을 닫은 횟수</td><td>${C.cleared}번</td></tr></table>
    <p class="sm">Dither Crawl · 끝까지 함께해 줘서 고마워요</p><button id="endok">계속 모험하기</button></div>`;
  document.body.appendChild(el); G.paused = true;
  document.getElementById('endok').onclick = () => { el.remove(); G.paused = false; G.ending = null; setStatus('보스는 등불에서 다시 깨울 수 있어요 · 더 좋은 장비를 찾아 보세요', 4); };
}
// what some later monsters keep doing while alive (기획 표의 「하는 짓」)
function mobTrick(e, dt) {
  if (!alive(e) || !e.awake) return;
  const p = G.player, a = e.alias;
  if (e.shieldBroken > 0) e.shieldBroken -= dt;
  if (a === 'stoneguard') {   // 번개돌 파수꾼: two standing near each other hold a line of lightning between them
    const o = G.enemies.find(q => q !== e && q.alias === 'stoneguard' && alive(q) && q.awake && Math.hypot(q.x - e.x, q.y - e.y) < 6.5 && q.uid > e.uid);
    e.link = o || null;
    if (o) {
      const dx = o.x - e.x, dy = o.y - e.y, L = Math.hypot(dx, dy) || 1, t = clamp(((p.x - e.x) * dx + (p.y - e.y) * dy) / (L * L), 0, 1);
      const d = Math.hypot(e.x + dx * t - p.x, e.y + dy * t - p.y);
      e.linkT = (e.linkT || 0) - dt;
      if (d < .45 && p.roll <= 0 && e.linkT <= 0) { e.linkT = .5; hurtPlayer(hitDamage(e.lvl) * .7, p.x, p.y, e.lvl, false); }
      if (Math.random() < dt * 20) G.zaps.push({ a: [e.x, e.y], b: [o.x, o.y], t: .06, col: [255, 240, 150] });
    }
  } else if (a === 'windsprite' && e.state === 'cast' && e.t < dt * 1.5) {   // 바람 정령: a gust shoves you away
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (d < 5 && p.roll <= 0) {
      for (let s = 0; s < 10; s++) { const nx = p.x + dx / d * .25, ny = p.y + dy / d * .25; if (!canStand(nx, ny, .3)) break; p.x = nx; p.y = ny; }
      dustRing(p.x, p.y, 4, .2, [220, 236, 240]); sound('swish');
    }
  } else if (a === 'mirror' && e.state === 'chase') {   // 거울 그림자: copies your steps a beat late, mirrored
    if (e.px != null) { const mx = p.x - e.px, my = p.y - e.py; e.x -= mx * .6; e.y += my * .6; if (!canStand(e.x, e.y, .3)) { e.x += mx * .6; e.y -= my * .6; } }
    e.px = p.x; e.py = p.y;
  } else if (a === 'crow' && Math.hypot(p.x - e.x, p.y - e.y) < 6) G.ashDark = Math.min(1, (G.ashDark || 0) + dt * .5);   // 재 까마귀: ash dims what you can see
}
// what some later monsters do when they die (기획 표의 「하는 짓」)
function mobDeathTrick(e) {
  const p = G.player, a = e.alias;
  if (a === 'armor') {   // 번개 맞은 갑옷: lightning jumps out of the empty armour
    for (let k = 0; k < 4; k++) { const t = Math.random() * 6.283; G.zaps.push({ a: [e.x, e.y], b: [e.x + Math.cos(t) * 2, e.y + Math.sin(t) * 2], t: .16, col: [255, 240, 160] }); }
    if (Math.hypot(p.x - e.x, p.y - e.y) < 2 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * .9, e.x, e.y, e.lvl, false);
  } else if (a === 'slime') {   // 용암 슬라임: a pool of fire where it burst, and a big one splits in two
    G.flames.push({ x: e.x, y: e.y, r: 1, t: 2.6, T: 2.6, lvl: e.lvl, tick: 0, src: 'normal' });
    if (!e.child) for (let k = 0; k < 2; k++) {
      const t = Math.random() * 6.283, x = e.x + Math.cos(t) * .8, y = e.y + Math.sin(t) * .8;
      if (!canStand(x, y, .4)) continue;
      spawnEnemy('slime', x, y, e.lvl); const c = G.enemies[G.enemies.length - 1];
      Object.assign(c, { child: true, r: .4, awake: true, state: 'spawn', t: .4 }); c.hp = c.maxHp = Math.round(c.maxHp * .35);
    }
  } else if (a === 'shard') {   // 깨진 별 조각: bursts round itself
    G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 2, col: [220, 200, 255], T: .3 });
    glint(e.x, e.y, 1, '#f0e6ff', true);
    if (Math.hypot(p.x - e.x, p.y - e.y) < 2 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 1.1, e.x, e.y, e.lvl, false);
  }
}
/* ---------- 의뢰 (나루지기 하엘의 게시판) ----------
   Three notices at a time, up to three taken. Each asks for something done in a region you have reached, many of them
   about using the ground: lure foes into lava, slam them into walls. Finished ones are handed in at the board. */
const QUEST_T = [
  { k: 'kill', n: [18, 30], t: (n, r) => `${REGIONS[r].name}에서 몬스터 ${n}마리 처치`, inRegion: true },
  { k: 'elite', n: [2, 4], t: (n, r) => `${REGIONS[r].name}의 정예 ${n}마리 처치`, inRegion: true },
  { k: 'chest', n: [2, 4], t: n => `보물 상자 ${n}개 열기` },
  { k: 'poi', n: [2, 3], t: n => `숨은 장소 ${n}곳 찾기` },
  { k: 'slam', n: [3, 6], t: n => `적을 벽꿍 ${n}번 시키기 (둔기·방패로 날려 벽에 박기)` },
  { k: 'lava', n: [3, 6], t: n => `잿빛 화산에서 적 ${n}마리를 용암으로 처치`, need: 5 },
  { k: 'boss', n: [1, 1], t: (n, r) => `${REGIONS[r].name}의 주인 쓰러뜨리기`, inRegion: true, boss: true },
];
const QUEST_LINE = {
  offer: ['나루에 일손이 모자라요. 하나 맡아 줄래요?', '숲이 요즘 시끄러워요. 게시판 좀 봐 주세요.', '보상은 넉넉히 챙겨 둘게요.'],
  done: ['정말 해냈군요! 약속한 보상이에요.', '나루 사람들이 고마워할 거예요.'],
};
const NPC_TALK = {
  shop: ['어서 와요, 물약은 늘 넉넉해요.', '쓸모없는 건 여기 팔고 가요.', '오늘은 손님이 많네요.'],
  smith: ['쇠는 뜨거울 때 두드려야지.', '무기 맡기면 제대로 손봐 주지.', '둔기는 좋아. 벽에 박아 버리면 그만이거든.'],
  luck: ['운수 상자, 하나 열어 볼래요?', '오늘 운이 좋아 보이는데요?', '꽝도 인생이에요, 후후.'],
  stash: ['맡긴 건 하나도 안 잃어버려요.', '탭이 셋이에요. 넉넉하죠?', '창고는 늘 열려 있어요.'],
  quest: QUEST_LINE.offer,
  trainer: ['잘못 익힌 건 다시 익히면 돼.', '검이든 창이든, 손에 맞는 게 따로 있지.', '돈 내면 처음부터 다시 가르쳐 주마.'],
};
const pickOne = a => a[Math.floor(Math.random() * a.length)];
function reachedRegions() { const rs = new Set(); for (const z of C.ways || [0]) rs.add(ZONES[z].region || 0); return [...rs]; }
function makeQuest() {
  const rs = reachedRegions(), top = Math.max(...rs);
  let T, r, tries = 0;
  const have = C.quests ? [...C.quests.board, ...C.quests.taken].map(q => q.k) : [];
  do { T = pickOne(QUEST_T); r = pickOne(rs); tries++; } while (tries < 30 && ((tries < 20 && have.includes(T.k)) || (T.need != null && !rs.includes(T.need)) || (T.boss && !ZONES.some(Z => (Z.region || 0) === r && Z.boss))));
  if (T.need != null) r = T.need;
  const n = T.n[0] + Math.floor(Math.random() * (T.n[1] - T.n[0] + 1)), lvl = Math.max(areaLevel(ZONES.findIndex(Z => (Z.region || 0) === r)), C.level - 2);
  const gold = Math.round((40 + lvl * 14) * (T.boss ? 3 : 1) * (.8 + n / T.n[1] * .4)), dust = Math.round((5 + lvl) * (T.boss ? 2.5 : 1));
  return { id: Math.random().toString(36).slice(2, 8), k: T.k, r, n, got: 0, text: T.t(n, r), inRegion: !!T.inRegion, gold, dust, xp: Math.round(30 + lvl * lvl * 3), top: r === top };
}
function questInit() {
  if (!C.quests) C.quests = { board: [], taken: [], done: 0 };
  while (C.quests.board.length < 3) C.quests.board.push(makeQuest());
}
function questEvent(k, e) {
  if (C) { C.ac = C.ac || {}; C.ac[k] = (C.ac[k] || 0) + 1; }   // 도전 과제 counters
  if (!C || !C.quests || !C.quests.taken.length) return;
  for (const q of C.quests.taken) {
    if (q.k !== k || q.got >= q.n) continue;
    if (q.inRegion && (MAP.region || 0) !== q.r) continue;
    q.got++; saveDirty = true;
    if (q.got >= q.n) { toast(`의뢰 완료<small>${q.text} · 게시판에서 보상을 받아요</small>`, 2.6); sound('quest_done'); }
    else if (q.n <= 6 || q.got % 5 === 0) setStatus(`의뢰 · ${q.text} (${q.got}/${q.n})`, 1.4);
  }
  updateQuestHud();
}
function updateQuestHud() {
  let el = $('questhud');
  if (!el) { el = document.createElement('div'); el.id = 'questhud'; document.body.appendChild(el); }
  const t = C && C.quests ? C.quests.taken : [], st = C ? storyState() : {};
  const sl = C && C.needIntro ? `<div class="qs">하엘에게 말 걸기 · 광장 서쪽 게시판</div>` : st.S && st.S.on && st.ch ? `<div class="${st.ready ? 'qd' : 'qs'}">${st.ready ? '✔ 하엘에게 조각을 건네요' : `${st.ch.title} · ${bossOf({ bossId: st.ch.boss }).name}`}</div>` : '';
  el.style.display = t.length || sl ? '' : 'none';
  el.innerHTML = sl + (t.length ? `<b>의뢰</b>` : '') + t.map(q => `<div class="${q.got >= q.n ? 'qd' : ''}">${q.got >= q.n ? '✔ ' : ''}${q.text} <span>${Math.min(q.got, q.n)}/${q.n}</span></div>`).join('');
}
/* ---------- 이야기: 꺼져 가는 큰 등불 ----------
   The great lantern in the plaza is dying. Each region's master swallowed a shard of its flame when the rift opened;
   Hael sends you after them one by one, and the story is told in her words between the hunts. */
const STORY = [
  { boss: 'ordun', title: '1장 · 뿌리 속의 불씨', gold: 120, xp: 200,
    intro: ['광장의 큰 등불 봤어요? 백 년 동안 꺼진 적이 없는 불인데… 요즘 자꾸 흔들려요.', '사흘 전 밤, 하늘에 금이 가는 걸 봤어요. 그때 불꽃이 여러 조각으로 튀어 나갔죠.', '한 조각은 숲 동쪽 무너진 사당으로 떨어졌어요. 거기 사는 뿌리 거인 오르둔이 삼켜 버렸대요. 되찾아 줄래요?'],
    outro: ['이 따뜻한 빛… 맞아요, 등불의 조각이에요!', '등불이 조금 밝아졌어요. 그런데 늪 쪽에서도 같은 빛을 봤다는 뱃사공 얘기가 있어요.'] },
  { boss: 'queen', title: '2장 · 검은물 아래', gold: 260, xp: 600,
    intro: ['사공 말로는 검은물 웅덩이 바닥에서 빛이 깜빡인대요.', '늪 끝에 사는 거한 두르감이 조각을 주워 몽둥이에 박아 넣었대요. 그 몽둥이로 땅을 내리치면 바닥이 갈라져요. 멀리 뛰어오를 때 그림자를 봐요.'],
    outro: ['몽둥이에 박혀 그렇게 두들겨 맞고도 꺼지지 않았네요. 이 불은 생각보다 질겨요.', '등불이 두 조각만큼 밝아졌어요. 다음은… 협곡이에요. 거기 사람들은 불을 훔쳐 가는 벌레 얘기를 해요.'] },
  { boss: 'redback', title: '3장 · 붉은 등껍질', gold: 420, xp: 1400,
    intro: ['붉은 협곡의 붉은등 우두머리가 조각을 등껍질에 박아 넣었대요.', '그래서 그렇게 단단한 거래요. 둔기로 두드리면 껍질이 갈라질지도 몰라요.'],
    outro: ['등껍질 조각이 아직도 뜨겁네요!', '협곡 너머 성채에서 누군가 등불의 빛을 왕관처럼 쓰고 있다는 소문이 돌아요.'] },
  { boss: 'lord', title: '4장 · 빈 왕좌', gold: 640, xp: 2800,
    intro: ['무너진 성채의 성주는 오래전에 죽었어요. 그런데 조각이 떨어진 날부터 다시 걷기 시작했대요.', '등불의 불이 빈 갑옷을 움직이고 있는 거예요. 불을 되찾으면 그도 쉴 수 있을 거예요.'], 
    outro: ['성주가… 고맙다고 했다고요? 그 사람도 원래는 나루를 지키던 사람이었대요.', '이제 절반이에요. 고원은 춥지만, 조각이 얼음 속에서 빛나는 게 멀리서도 보인대요.'] },
  { boss: 'frost', title: '5장 · 얼음 속의 불', gold: 900, xp: 4600,
    intro: ['서리 거인 이스베른이 조각을 얼음 속에 가뒀어요. 녹지 않게 하려고 고원 전체를 얼려 버렸죠.', '빙판에서는 미끄러워요. 서두르지 말고 한 발씩.'],
    outro: ['얼음이 녹으면서 조각이 노래하는 것 같았다고요? …등불 소리예요. 옛날엔 밤마다 들렸어요.', '다음 조각은 화산에 있어요. 거기는 원래 불의 땅이라, 조각이 너무 커졌을지도 몰라요.'] },
  { boss: 'ashlord', title: '6장 · 재의 왕관', gold: 1250, xp: 7000,
    intro: ['재의 군주는 조각을 먹고 스스로 불이 되었어요. 땅이 용암으로 변하는 게 그 때문이에요.', '용암을 피하되, 그 녀석의 졸개들은 용암으로 밀어 넣어 버려요.'],
    outro: ['이 조각은 거의 등불만큼 밝아요…! 손 데지 않았어요?', '마지막 두 조각은 하늘 가까이에 있어요. 폭풍 첨탑의 번개빛 수호자가 지키고 있대요.'] },
  { boss: 'stormward', title: '7장 · 번개를 붙잡은 탑', gold: 1700, xp: 10000,
    intro: ['첨탑의 수호자는 원래 하늘의 금을 막으려고 세운 거래요.', '그런데 조각을 지키다 보니 자기가 막아야 할 게 뭔지 잊어버렸나 봐요. 깨워 줘요.'],
    outro: ['수호자가 쓰러지면서 하늘의 금이 더 크게 벌어졌어요. 이제 틈 안이 보여요.', '마지막 조각은… 틈 그 자체 안에 있어요. 거기 있는 건 지금까지의 주인들을 다 합친 것 같은 무언가래요.'] },
  { boss: 'rift', title: '마지막 장 · 틈을 닫다', gold: 2600, xp: 16000,
    intro: ['돌아오지 못할 수도 있다는 거 알아요. 그래도 부탁해요.', '모든 조각이 모이면 등불이 틈을 비출 거예요. 빛이 닿으면 틈은 닫혀요. …그렇게 전해져 내려와요.'],
    outro: ['보세요, 광장의 등불이 다시 타올라요! 하늘의 금도 사라졌어요.', '나루 사람들은 이 밤을 오래 기억할 거예요. 당신 이름도요. 고마워요, 정말로.'] },
];
/* ---------- 튜토리얼: chapter 1 teaches the controls one at a time, each step ticks off when you actually do it ---------- */
const TUT = [
  { key: 'WASD', text: '걸어 보세요', done: T => Math.hypot(G.player.x - T.x0, G.player.y - T.y0) > 3 },
  { key: 'F', text: '광장 서쪽 게시판의 하엘에게 말을 걸고 1장을 맡아요', done: () => !C.needIntro },
  { key: '→', text: '동쪽 길로 마을을 나가 이끼 숲으로 가요', done: () => MAP.zone === 0 },
  { key: '좌클릭 / J', text: '몬스터를 공격해서 쓰러뜨려요', done: T => G.kills > T.k0 },
  { key: 'Space', text: '구르기로 공격을 피해요 (구르는 동안은 무적)', done: () => G.player.roll > 0 },
  { key: '1 / Q', text: '생명 물약(1)과 마나 물약(Q)을 마셔요', done: () => G.player.heal > 0 || G.player.mheal > 0 },
  { key: 'I', text: '가방을 열어 떨어진 장비를 끼워 봐요', done: () => invOpen },
  { key: 'F', text: '등불에 불을 붙이면 거기서 다시 시작하고 물약도 채워져요', done: T => !MAP.town && (G.lit || []).filter(Boolean).length > T.l0 },
  { key: 'U', text: '레벨이 오르면 U로 스킬을 배워요. 이제 오르둔을 찾아 동쪽 끝 사당으로!', done: T => T.u },
];
function tutTick() {
  if (!C || C.tut == null || C.tut >= TUT.length) return;
  const T = G.tutT || (G.tutT = { x0: G.player.x, y0: G.player.y, k0: G.kills, at: G.time });
  if (T.step !== C.tut) { T.step = C.tut; T.x0 = G.player.x; T.y0 = G.player.y; T.k0 = G.kills; T.at = G.time; T.l0 = MAP.town ? 99 : (G.lit || []).filter(Boolean).length; T.z0 = MAP.zone; drawTut(); }
  if (T.z0 !== MAP.zone) { T.z0 = MAP.zone; T.l0 = (G.lit || []).filter(Boolean).length; }
  if (C.tut === TUT.length - 1 && G.time - T.at > 7) T.u = true;
  if (G.time - T.at > .6 && TUT[C.tut].done(T)) { C.tut++; saveDirty = true; sound('pick'); drawTut(); }
}
function drawTut() {
  let el = $('tut');
  if (!el) { el = document.createElement('div'); el.id = 'tut'; document.body.appendChild(el); }
  if (C.tut == null || C.tut >= TUT.length) { el.style.display = 'none'; return; }
  const s2 = TUT[C.tut];
  el.style.display = ''; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  el.innerHTML = `<small>안내 ${C.tut + 1}/${TUT.length}</small><kbd>${s2.key}</kbd> ${s2.text}`;
}
function storyState() {
  if (!C.story) C.story = { ch: 0, on: false };
  const S = C.story, ch = STORY[S.ch];
  if (!ch) return { S, ch: null, ready: false };
  return { S, ch, ready: S.on && !!(C.bossKillsBy && C.bossKillsBy[ch.boss]) };
}
// where the main quest wants you now, on this map: the board in town, the boss here, or the exit towards it
/* ---------- 보스 등장: the world stops, the camera swings to the boss, bars close in and its name lands with one line ---------- */
const BOSS_LINE = {
  ordun: '뿌리 깊은 곳에서… 불이 따뜻하구나. 돌려줄 수 없다.',
  keeper: '등불은 꺼졌다. 나는 아직 지키고 있는데.',
  queen: '이 빛은 내 몽둥이 거다. 빼 가고 싶으면 머리부터 내놔라.',
  redback: '이 껍질은 불로 달궈졌다. 네 무기가 먼저 부서진다.',
  lord: '왕좌는 비었으나 칼은 아직 내 손에 있다.',
  frost: '불은 얼음 속에서 가장 아름답다. 녹이지 마라.',
  ashlord: '나는 불을 삼켰고, 이제 불이 나다.',
  stormward: '하늘의 금을 지키라 했다. …무엇으로부터였지?',
  rift: '조각들이 모두 너를 따라왔구나. 이제 나에게 돌아올 시간이다.',
};
function bossIntro(e) {
  const id = e.bossId || e.kind || 'ordun', B = bossOf(e);
  C.bossSeen = C.bossSeen || {}; const first = !C.bossSeen[id]; C.bossSeen[id] = 1; saveDirty = true;
  G.bossIntro = { e, t0: performance.now(), T: first ? 3400 : 1800 }; G.paused = true; G.keys.clear();
  let el = $('bossintro');
  if (!el) { el = document.createElement('div'); el.id = 'bossintro'; document.body.appendChild(el); el.addEventListener('click', bossIntroEnd); }
  el.innerHTML = `<div class="lb top"></div><div class="lb bot"></div><div class="bi"><small>${B.home} · Lv ${e.lvl}</small><b>${B.name}</b>${first ? `<p>“${BOSS_LINE[id] || '…'}”</p>` : ''}</div>`;
  el.classList.remove('open'); void el.offsetWidth; el.classList.add('open');
  sound('boss_in');
  clearTimeout(G.biTimer); G.biTimer = setTimeout(bossIntroEnd, G.bossIntro.T);
}
function bossIntroEnd() {
  if (!G.bossIntro) return;
  G.bossIntro = null; G.paused = !!(townOpen || invOpen || statsOpen || G.scene); G.camEaseT = .6; clearTimeout(G.biTimer);
  const el = $('bossintro'); if (el) el.classList.remove('open');
}
/* ---------- 대화 컷신: letterbox bars, Hael's pixel portrait, lines typed out one at a time ---------- */
function haelPortrait() {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32; const x = cv.getContext('2d'), L = NPC_LOOK.quest;
  const c = a => `rgb(${a.join(',')})`, px = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
  px(0, 0, 32, 32, '#1c130c');
  for (let i = 0; i < 32; i++) px(0, i, 32, 1, `rgba(255,170,80,${.05 + i / 32 * .12})`);   // lantern light from below
  px(6, 24, 20, 8, c(L.shirt)); px(14, 24, 4, 8, c(L.stripe)); px(8, 24, 2, 8, c(L.stripe.map(v => v * .8)));
  px(13, 20, 6, 5, c(L.skin.map(v => v * .85)));
  px(10, 8, 12, 13, c(L.skin)); px(10, 18, 12, 3, c(L.skin.map(v => v * .9)));
  px(9, 5, 14, 5, c(L.hair)); px(8, 7, 3, 12, c(L.hair)); px(21, 7, 3, 12, c(L.hair)); px(8, 18, 2, 8, c(L.hair.map(v => v * .8))); px(22, 18, 2, 8, c(L.hair.map(v => v * .8)));
  px(12, 12, 2, 2, '#2a1a14'); px(18, 12, 2, 2, '#2a1a14'); px(12, 12, 1, 1, '#fff6e0'); px(18, 12, 1, 1, '#fff6e0');
  px(15, 15, 2, 1, c(L.skin.map(v => v * .8))); px(14, 18, 4, 1, '#9a4a3a');
  px(23, 22, 3, 4, '#ffd27a'); px(24, 21, 1, 1, '#fff1c0');   // the little lantern pin she wears
  return cv;
}
function playScene(lines, onEnd, opts = {}) {
  closeTown(); if (invOpen) toggleInv(false); if (statsOpen) toggleStats(false);
  G.scene = { lines, i: 0, ch: 0, onEnd, t0: performance.now() }; G.paused = true; G.keys.clear();
  let el = $('scene');
  if (!el) { el = document.createElement('div'); el.id = 'scene'; el.innerHTML = '<div class="lb top"></div><div class="lb bot"></div><div class="sbox"><div class="spor"></div><div class="stxt"><b>나루지기 하엘</b><p></p><small>Space · 클릭: 다음 &nbsp; Esc: 건너뛰기</small></div></div><div class="stitle"></div>'; document.body.appendChild(el);
    el.addEventListener('click', () => sceneNext()); el.querySelector('.spor').appendChild(haelPortrait()); }
  el.querySelector('.stitle').textContent = opts.title || '';
  el.classList.add('open'); sceneType();
}
function sceneType() {
  const S = G.scene; if (!S) return;
  const p = $('scene').querySelector('p'), line = S.lines[S.i];
  clearInterval(S.iv); S.ch = 0; p.textContent = '';
  S.iv = setInterval(() => { S.ch = Math.min(line.length, S.ch + 2); p.textContent = line.slice(0, S.ch); if (S.ch % 6 === 0) sound('pick', .15); if (S.ch >= line.length) clearInterval(S.iv); }, 28);
}
function sceneNext() {
  const S = G.scene; if (!S) return;
  const line = S.lines[S.i];
  if (S.ch < line.length) { clearInterval(S.iv); S.ch = line.length; $('scene').querySelector('p').textContent = line; return; }
  S.i++; if (S.i >= S.lines.length) return sceneEnd(); sceneType();
}
function sceneEnd() {
  const S = G.scene; if (!S) return;
  clearInterval(S.iv); G.scene = null; G.paused = false; $('scene').classList.remove('open');
  if (S.onEnd) S.onEnd();
}
// 목표 화살표: off screen, a gold arrowhead rides the screen edge pointing at the goal; on screen, a little arrow bobs over it
function drawGoalArrow() {
  if (G.scene || G.bossIntro || !G.player || G.over) return;
  const goal = storyGoal(); if (!goal) return;
  const q = project(goal.x, goal.y, 2.2), cx = viewX + VW / 2, cy = viewY + VH / 2, M = 26;
  const inside = q.sx > viewX + M && q.sx < viewX + VW - M && q.sy > viewY + M && q.sy < viewY + VH - M;
  const tri = (x, y, a, sz, col, out) => {   // a filled arrowhead pointing along a
    const ca = Math.cos(a), sa = Math.sin(a), pts = [], rim = [];
    for (let u = -sz; u <= sz * 1.8; u++) { const hw = (sz * 1.8 - u) * .4; for (let v = -hw; v <= hw; v++) { const X = x + ca * u - sa * v, Y = y + sa * u + ca * v; (Math.abs(v) > hw - 1.2 || u < -sz + 1.2 ? rim : pts).push([X, Y]); } }
    drawDots(rim, out); drawDots(pts, col);
  };
  const on = Math.floor(G.time * 4) % 2, gold = on ? rgb(255, 214, 90) : rgb(255, 236, 160), dark = rgb(40, 24, 10);
  if (inside) { const b = Math.abs(Math.sin(G.time * 4)) * 5; tri(q.sx, q.sy - 22 - b, Math.PI / 2, 5, gold, dark); return; }
  // keep clear of the HUD: the bottom bar and orbs eat the lower part of the screen, the minimap the top-left
  const top = viewY + 40, bot = viewY + VH - 215, lft = viewX + 40, rgt = viewX + VW - 40, ccy = (top + bot) / 2;
  const a = Math.atan2(q.sy - ccy, q.sx - cx), ca = Math.cos(a), sa = Math.sin(a);
  const k = Math.min((rgt - lft) / 2 / Math.abs(ca || 1e-6), (bot - top) / 2 / Math.abs(sa || 1e-6)), pulse = Math.sin(G.time * 5) * 3;
  const x = cx + ca * (k + pulse), y = ccy + sa * (k + pulse);
  tri(x, y, a, 12, gold, dark);
  tri(x - ca * 18, y - sa * 18, a, 6, rgb(210, 150, 60), dark);   // a second smaller chevron trailing it
}
function storyGoal() {
  if (!C || !C.storyGate) return null;
  const board = MAP.town && MAP.buildings ? MAP.buildings.find(b => b.type === 'quest') : null;
  const { S, ch, ready } = storyState();
  if (C.needIntro || (S && !S.on) || ready) {
    if (!ch && !C.needIntro) return null;
    if (board) return { x: board.nx, y: board.ny };
    const ex = MAP.exits.find(e => e.to === 'town') || MAP.exits.find(e => typeof e.to === 'number' && e.to < MAP.zone);
    return ex || null;
  }
  if (!ch) return null;
  const tz = ch.boss === 'ordun' ? 2 : ZONES.findIndex(Z => Z.boss === ch.boss);
  if (MAP.zone === tz) { const b = G.enemies.find(e => e.type === 'boss' && e.state !== 'dead'); return b ? { x: b.x, y: b.y } : null; }
  const fwd = MAP.town ? MAP.exits[0] : MAP.exits.find(e => typeof e.to === 'number' && (tz > MAP.zone ? e.to > MAP.zone : e.to < MAP.zone)) || MAP.exits.find(e => e.to === 'town');
  return fwd || null;
}
function storyCard(body) {
  const { S, ch, ready } = storyState();
  const d = document.createElement('div'); d.className = 'qcard story';
  if (!ch) { d.innerHTML = `<div class="qt">이야기 · 완결</div><div class="say">하엘: "등불은 오늘도 잘 타고 있어요. 언제든 들러요."</div>`; body.appendChild(d); return; }
  const lines = ready ? ch.outro : ch.intro;
  d.innerHTML = `<div class="qt">이야기 · ${ch.title}</div>` + lines.map(l => `<div class="say">하엘: "${l}"</div>`).join('') +
    (S.on && !ready ? `<div class="qr">목표: ${bossOf({ bossId: ch.boss }).name} 쓰러뜨리기 · ${bossOf({ bossId: ch.boss }).home}</div>` : `<div class="qr">보상 <img src="${iconURL('gold')}" alt=""> ${ch.gold} · 경험치 ${ch.xp} · 물약 +1</div>`);
  const b = document.createElement('button'); b.type = 'button';
  if (!S.on) { b.textContent = '맡기'; b.addEventListener('click', () => { S.on = true; C.needIntro = false; saveDirty = true; sound('pick'); updateQuestHud();
    playScene(ch.intro, () => toast(`${ch.title}<small>목표: ${bossOf({ bossId: ch.boss }).name} · ${bossOf({ bossId: ch.boss }).home}</small>`, 3.5), { title: ch.title }); }); d.appendChild(b); }
  else if (ready) { b.textContent = '조각 건네기'; b.addEventListener('click', () => {
    C.gold += ch.gold; gainXp(ch.xp); C.potions = (C.potions || 0) + 1; S.ch++; S.on = false; saveDirty = true; sound('level');
    updateQuestHud(); G.beaconFx = null; G.handing = true; const firstPet = S.ch === 1 && !petsOwned().includes(1);
    playScene(firstPet ? [...ch.outro, '아, 그리고… 숲에서 길을 잃은 아기 여우가 당신을 졸졸 따라왔더라고요. 데려가 줄래요? 떨어진 걸 잘 주워 와요.'] : ch.outro, () => { G.handing = false; G.beaconFx = { t: 0 }; if (firstPet) gainPet(1, '하엘이 맡긴 아기 여우'); }, { title: ch.title + ' · 완료' }); }); d.appendChild(b); }
  body.appendChild(d);
}
function renderQuests(outer) {
  questInit();
  const body = document.createElement('div'); body.style.cssText = 'display:block;width:100%;max-height:52vh;overflow:auto;padding-right:4px'; outer.appendChild(body);
  const Q = C.quests;
  const sec = (title) => { const h = document.createElement('div'); h.className = 'hint'; h.style.margin = '10px 0 4px'; h.textContent = title; body.appendChild(h); };
  const card = (q, btnLabel, fn, dim) => {
    const d = document.createElement('div'); d.className = 'qcard' + (dim ? ' dim' : '');
    d.innerHTML = `<div class="qt">${q.text}</div><div class="qr">보상 <img src="${iconURL('gold')}" alt=""> ${q.gold} · <img src="${iconURL('dust')}" alt=""> ${q.dust} · 경험치 ${q.xp}${q.got ? ` · 진행 ${Math.min(q.got, q.n)}/${q.n}` : ''}</div>`;
    if (btnLabel) { const b = document.createElement('button'); b.type = 'button'; b.textContent = btnLabel; b.addEventListener('click', fn); d.appendChild(b); }
    body.appendChild(d);
  };
  storyCard(body);
  sec(`맡은 의뢰 ${Q.taken.length}/3 · 지금까지 완료 ${Q.done}개`);
  if (!Q.taken.length) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = '아직 맡은 의뢰가 없어요.'; body.appendChild(h); }
  for (const q of Q.taken) {
    if (q.got >= q.n) card(q, '보상 받기', () => {
      Q.taken = Q.taken.filter(x => x !== q); Q.done++;
      C.gold += q.gold; C.dust += q.dust; gainXp(q.xp); sound('coin'); saveDirty = true;
      townMsg(`하엘: "${pickOne(QUEST_LINE.done)}" (+${q.gold}G, 가루 ${q.dust}, 경험치 ${q.xp})`); updateQuestHud(); renderTown();
    });
    else card(q, '포기', () => { Q.taken = Q.taken.filter(x => x !== q); saveDirty = true; updateQuestHud(); renderTown(); }, true);
  }
  sec('게시판');
  for (const q of Q.board) card(q, Q.taken.length < 3 ? '맡기' : '', () => {
    Q.board = Q.board.filter(x => x !== q); Q.taken.push(q); Q.board.push(makeQuest()); saveDirty = true; sound('pick');
    townMsg(`하엘: "${q.text}, 부탁해요!"`); updateQuestHud(); renderTown();
  });
  const rb = document.createElement('button'); rb.type = 'button'; rb.textContent = '게시판 새로 붙이기 (20G)';
  rb.addEventListener('click', () => { if (C.gold < 20) { townMsg('골드가 모자라요.'); return; } C.gold -= 20; Q.board = [makeQuest(), makeQuest(), makeQuest()]; saveDirty = true; sound('coin'); renderTown(); });
  body.appendChild(rb);
}
/* 죽는 모습(12/1): 마지막 일격에 따라 — 불은 재가 되어 흩날리고, 냉기는 얼어서 산산조각, 번개는 감전돼 그을린다.
   원소가 아니어도 아주 세게 맞으면 멀리 날아가고(한 방에 체력의 80% 이상), 훨씬 넘치면(250%↑, 치명타나 스킬) 도트 조각으로 부서진다 */
function deathStyle(e, bodyC) {
  if (e.type === 'boss' || e.ev || e.dummy) return null;
  const lh = e.lastHit && G.time - e.lastHit.t < .6 ? e.lastHit : null, R = (a, b) => a + Math.random() * (b - a);
  const el = (lh && lh.el) || (e.burn > 0 ? 'fire' : null), over = lh ? lh.dmg / Math.max(1, e.maxHp) : 0, big = e.type === 'elite' ? 1.5 : 1;
  const L = G.debris || (G.debris = []), cz = (e.r || .5) * 1.1, ba = e.dieA || 0;
  const piece = (n, o) => { for (let i = 0; i < n; i++) { const a = (o.any ? R(0, 6.283) : ba + R(-1.2, 1.2)), sp = R(o.sp[0], o.sp[1]);
    L.push({ x: e.x, y: e.y, z: R(o.z[0], o.z[1]) * big, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(o.vz[0], o.vz[1]), r: R(o.r[0], o.r[1]) * big, col: o.col[i % o.col.length], mode: o.mode || 'solid', g: o.g ?? 16, drag: o.drag ?? 1, life: R(o.life[0], o.life[1]), t: 0, bounce: o.bounce ?? .35, splat: o.splat, rise: o.rise, flat: o.flat, spin: R(0, 6.28), long: o.long, landed: o.landed }); } };
  if (L.length > 170) L.splice(0, L.length - 170);
  if (el === 'fire') {   // 재: 몸이 검게 타며 재가 피어오르고 불티가 날린다, 발밑에 그을음
    e.t = e.dieT = .55; e.pal = [[18, 14, 12], [58, 46, 40], [190, 96, 40]];   // 몸이 숯빛으로 (그리는 쪽 RECOLOR)
    piece(12 * big, { any: true, sp: [.2, .9], z: [.3, 1.1], vz: [.6, 1.6], r: [.06, .11], col: [[58, 52, 48], [86, 78, 70], [40, 36, 34]], life: [1.1, 1.8], g: 0, rise: true, drag: .5 });
    piece(6 * big, { any: true, sp: [.6, 2], z: [.3, .6], vz: [1, 2.5], r: [.03, .05], col: [[34, 28, 26], [60, 40, 30]], life: [2.5, 3.5], bounce: .2 });   // 숯 부스러기
    for (let i = 0; i < 14 * big; i++) { const a = R(0, 6.283), v = R(.3, 1.4); G.sparks.push({ x: e.x + Math.cos(a) * .3, y: e.y + Math.sin(a) * .3, z: R(.3, 1.2), vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: R(1.5, 3.5), t: 0, life: R(.6, 1.1), color: i % 3 ? [255, 150, 60] : [255, 220, 120], small: true }); }
    pfx('spirit-flame', e.x, e.y, { z: .2, r: .7 * big, palette: ELEM_PAL.fire, life: .8, light: .8 });
    sound('sk_fire', sndGain('sk_fire', -29)); return 'fire';
  }
  if (el === 'cold') {   // 얼음: 얼어붙었다가 산산조각, 몸은 바로 사라진다
    e.t = e.dieT = .05;
    pfx('ice-shatter', e.x, e.y, { z: cz, r: .8 * big, palette: ELEM_PAL.cold, life: .7 });
    piece(10 * big, { any: true, sp: [2, 5], z: [.4, 1], vz: [2.5, 6], r: [.04, .07], col: ICE_C, mode: 'gloss', life: [.9, 1.4], long: .26, bounce: .4 });
    piece(8 * big, { any: true, sp: [1, 3.5], z: [.3, .9], vz: [2, 4], r: [.05, .09], col: [bodyC.map(v => Math.round(v * .5 + 90)), [214, 238, 252]], mode: 'shell', life: [.8, 1.2], flat: true, bounce: .3 });
    G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 1.4 * big, col: [170, 225, 255], T: .3 });
    sound('sk_ice', sndGain('sk_ice', -26)); return 'frost';
  }
  if (el === 'light') {   // 감전: 떨면서 쓰러지고, 번개가 땅으로 흘러 검은 연기가 오른다
    e.shockD = true; e.t = e.dieT = .8; e.pal = [[16, 14, 20], [70, 64, 70], [255, 240, 150]];   // 그을린 몸에 번개 빛
    for (let i = 0; i < 3; i++) { const a = R(0, 6.283), d = R(.8, 1.6); G.zaps.push({ a: [e.x, e.y], b: [e.x + Math.cos(a) * d, e.y + Math.sin(a) * d], t: .22 }); }
    piece(7 * big, { any: true, sp: [.2, .6], z: [.6, 1.2], vz: [.6, 1.2], r: [.07, .12], col: [[40, 38, 44], [70, 66, 74]], life: [1, 1.5], g: 0, rise: true, drag: .5 });
    for (let i = 0; i < 12; i++) { const a = R(0, 6.283), v = R(2, 5); G.sparks.push({ x: e.x, y: e.y, z: cz, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: R(1, 4), t: 0, life: R(.25, .5), color: i % 2 ? [250, 240, 120] : [255, 255, 230], small: true }); }
    pfx('spark-arc', e.x, e.y, { z: cz, r: .7 * big, palette: ELEM_PAL.light, life: .6 });
    sound('sk_zap', sndGain('sk_zap', -26)); return 'shock';
  }
  if (over >= 2.5 && lh && (lh.crit || lh.sk)) {   // 도트 조각: 몸이 작은 조각으로 터져 나간다
    e.t = e.dieT = .03;
    const dk = bodyC.map(v => Math.round(v * .6)), lt = bodyC.map(v => Math.min(255, Math.round(v * 1.25 + 20)));
    piece(22 * big, { sp: [3, 8], z: [.2, 1.2], vz: [2, 7], r: [.04, .075], col: [bodyC, dk, lt, bodyC], life: [.9, 1.5], bounce: .45 });
    piece(6, { any: true, sp: [1, 3], z: [.3, .8], vz: [1, 3], r: [.05, .08], col: [[150, 30, 34], [110, 20, 24]], mode: 'gloss', life: [1.5, 2.2], splat: true, bounce: 0 });
    G.hitstop = Math.max(G.hitstop, .07); G.shake = Math.max(G.shake, .22);
    sound('shell', .7); return 'shatter';
  }
  if (over >= .8 || (lh && lh.crit && over >= .5) || (lh && lh.kind === 'smash' && over >= .5)) {   // 날아감: 맞은 방향으로 크게 호를 그리며 날아가 쿵
    const W = Math.min(3.4, 1.6 + over * .9) * (e.type === 'elite' ? .6 : 1);
    e.dieW = Math.max(e.dieW || 1, W); e.t = e.dieT = .8;
    later(.55, () => { dustRing(e.x + Math.cos(ba) * .9 * e.dieW, e.y + Math.sin(ba) * .9 * e.dieW, 6, .5); sound('thud', .55); });
    return 'launch';
  }
  return null;
}
function killEnemy(e) {
  if (e.state === 'dead') return;
  e.state = 'dead'; e.t = e.type === 'boss' ? .35 : .6; G.kills++;
  affixOnDeath(e);
  { const P0 = G.player; e.dieA = P0 ? Math.atan2(e.y - P0.y, e.x - P0.x) : 0; e.dieW = isBeetle(e) || e.type === 'elite' ? .5 : e.type === 'bat' || e.type === 'spore' || e.type === 'wisp' ? 1.3 : 1; }   // 쓰러짐: 맞은 쪽 반대로 튕겨 나가요 C.killsTotal = (C.killsTotal || 0) + 1;
  questEvent('kill', e); if (e.type === 'elite' || e.ename) questEvent('elite', e); if (e.type === 'boss') { questEvent('boss', e); later(.1, () => { const st = storyState(); if (st.ready) { toast(`등불의 조각을 되찾았어요<small>마을의 하엘에게 가져가요</small>`, 3); updateQuestHud(); } }); }
  if (e.lavaAt && G.time - e.lavaAt < 1.2) questEvent('lava', e);
  { const P = G.player; if (pasOn('cl_p_hunger')) P.hungerT = 3; if (e.assassinT > 0) { for (const id in G.cds) if (SKILLS[id] && SKILLS[id].w === 'stab') G.cds[id] = 0; setStatus('암살 표식! 짧은검 스킬 재사용 초기화', 1.5); } }
  if (e.riftBoss) riftCleared(e);
  if (e.type === 'boss') { bossDown(e); return; }
  mobDeathTrick(e);
  if (e.ev) evDeath(e);
  mobDeathFx(e);
  deathBits(e);
  petEggOnKill(e);
  const bodyC = e.type === 'spore' ? CAP : isToad(e) ? TOAD : e.type === 'wisp' ? WISP : e.type === 'lancer' ? LIZ : isBeetle(e) ? BEETLE : e.type === 'bat' ? BAT_C : e.type === 'raider' ? RAIDER_CLOTH : e.type === 'fox' ? FOX_C : MOSS;
  const how = deathStyle(e, bodyC);   // 원소·세게 맞은 죽음 (12/1)
  if (how !== 'shatter' && how !== 'frost') deathPoof(e, bodyC);
  burst(e.x, e.y, .5, e.type === 'elite' ? 18 : 8, bodyC);
  sound(e.type === 'elite' ? 'kill_big' : 'kill');
  G.hitstop = Math.max(G.hitstop, e.type === 'elite' ? .12 : .04); G.shake = Math.max(G.shake, e.type === 'elite' ? .3 : .1);
  G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time });
  xpMotes(e.x, e.y, e.type === 'elite' ? 14 : 5);
  const p = G.player;
  p.mp = Math.min(ST.maxMp, (p.mp ?? 0) + 3);
  if (ST.onkill) p.hp = Math.min(ST.maxHp, p.hp + ST.onkill);
  C.potions = Math.min(3, C.potions + (e.type === 'elite' ? 1 : .12)); C.mpots = Math.min(3, (C.mpots ?? 3) + (e.type === 'elite' ? 1 : .1));
  gainXp(Math.round(mobXp(e.lvl) * (e.type === 'elite' ? 5 : 1) * riftMul('xp')));   // 일반 몹 경험치 ×0.65 보정은 12/1에 되돌림(원래대로 ×1)
  // loot
  const src = e.type === 'elite' ? 'elite' : 'normal';
  if (Math.random() < GOLD_CHANCE[src]) {
    const g = Math.max(1, Math.round(3 * Math.pow(1.07, e.lvl - 1) * (.6 + Math.random() * .8) * (src === 'elite' ? 5 : 1) * (1 + ST.gold / 100)));
    dropAt(e.x, e.y, { gold: g });
  }
  if (Math.random() < DROP_CHANCE[src] * riftMul('loot')) dropAt(e.x, e.y, { item: rollDrop(src, e.lvl) });
  if (src === 'elite' && Math.random() < .5) dropAt(e.x, e.y, { item: rollDrop(src, e.lvl) });
  saveDirty = true;
  hud();
}
// 뿌리 거인 오르둔 falls: a shower of loot, and it grows back when the forest is laid out again
const BOSS_NAME = '뿌리 거인 오르둔';
const BOSSES = {
  ordun: { name: BOSS_NAME, home: '무너진 사당의 주인', uq: ['uq_ordun', 'uq_ordun2'], uqChance: .2 },
  keeper: { name: '등대지기 망령 하르벤', home: '숨은 보스 · 가라앉은 등대', uq: ['uq_keeper', 'uq_keeper2', 'uq_keeper3'], uqChance: .25 },
  queen: { name: '검은물 거한 두르감', home: '안개 늪의 주인', uq: ['uq_queen', 'uq_queen2', 'uq_queen3'], uqChance: .2 },
  redback: { name: '붉은등 우두머리', home: '붉은 협곡의 주인', uq: ['uq_redback', 'uq_redback2'], uqChance: .2 },
  frost: { name: '서리 거인 이스베른', home: '서리 고원의 주인', uq: ['uq_frost', 'uq_frost2'], uqChance: .2 },
  lord: { name: '빈 왕좌의 성주', home: '무너진 성채의 주인', uq: ['uq_lord', 'uq_lord2'], uqChance: .2 },
  ashlord: { name: '재의 군주', home: '잿빛 화산의 주인', uq: ['uq_ash2', 'uq_ash3', 'uq_ash4'], uqChance: .2 },
  stormward: { name: '번개빛 수호자', home: '폭풍 첨탑의 주인', uq: ['uq_storm', 'uq_storm2', 'uq_storm3'], uqChance: .2 },
  riftlord: { name: '균열의 군주', home: '균열 심층', uq: [], uqChance: 0 },
  rift: { name: '틈을 지키는 것', home: '별빛 틈 · 마지막 보스', uq: ['uq_rift', 'uq_rift2', 'uq_rift3'], uqChance: .25 },
};
const bossOf = e => BOSSES[e.bossId || e.kind || 'ordun'];
// a boss goes out big (after pixelfx's big-explosion and shatter-death): a long freeze on a white body, a huge poof,
// three shock rings one after another, a second smaller burst a beat later, a shower of stars and a long shake
function bossDeathFx(e, tint) {
  e.flash = .3; G.hitstop = .28; G.shake = .55;
  deathPoof(e, tint, Math.min(2, .9 + (e.r || 1.4) * .5));
  for (let k = 0; k < 2; k++) later(.05 + k * .13, () => { G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time }); G.shake = Math.max(G.shake, .35 - k * .08); });
  later(.3, () => { const a = Math.random() * 6.283; deathPoof({ x: e.x + Math.cos(a) * .7, y: e.y + Math.sin(a) * .7, r: e.r, type: 'elite' }, tint, 1.1); sound('kill_big'); });
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, sp = 2 + Math.random() * 4; G.sparks.push({ x: e.x, y: e.y, z: 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 4 + Math.random() * 6, t: 0, life: .7 + Math.random() * .6, color: Math.random() < .5 ? [255, 216, 74] : [255, 243, 166], small: false }); }
}
// 등불의 조각: it pulls free of the fallen boss from the very spot it was lodged, rises, and hangs turning over a ring of light
// until you walk up to it; then it darts into your hands. Leave the map first and it simply comes with you.
const SHARD_PICK = 1.9;
function shardGot(F) {
  const p = G.player; F.got = true; G.flash = Math.max(G.flash || 0, .4); sound('beacon_flare', .6); burst(p.x, p.y, 1, 24, [255, 220, 120]);
  for (let k = 0; k < 2; k++) later(k * .12, () => G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 2 + k * 1.4, col: [255, 214, 130], T: .45 }));
  if (window.GALLERY) return;
  const st = storyState(); toast(st.ready ? '등불의 조각을 되찾았어요<small>마을의 하엘에게 가져가요</small>' : '등불의 조각이 빛나요<small>하엘에게 이야기를 들으면 건넬 수 있어요</small>', 3.2); updateQuestHud();
}
function updateShard(dt) {
  const F = G.shardFx; if (!F) return;
  if (F.zone !== MAP.zone) { if (!F.got) shardGot(F); G.shardFx = null; return; }
  F.t += dt;
  const p = G.player, RISE = 1.7;
  if (F.take == null) {
    if (F.t < RISE) {   // pulled out: a quick tug free, then an easy arc up to where it will hang
      const u = F.t / RISE, e2 = 1 - Math.pow(1 - u, 3);
      F.px = lerp(F.from[0], F.x, e2); F.py = lerp(F.from[1], F.y, e2); F.pz = lerp(F.from[2], F.hz, e2) + Math.sin(u * Math.PI) * 1.1;
    } else {
      F.px = F.x; F.py = F.y; F.pz = F.hz + Math.sin((F.t - RISE) * 2.2) * .12;
      const bell = Math.floor((F.t - RISE) / 1.5); if (bell !== F.bell) { F.bell = bell; sound('shard_chime', .3); }
      const near = Math.hypot(p.x - F.x, p.y - F.y) < SHARD_PICK && !G.over && !G.paused;
      if (near || F.auto && F.t > RISE + .2 || F.t > RISE + 18) { F.take = F.t; F.tx = F.px; F.ty = F.py; F.tz = F.pz; sound('shard_fly', .5); }
    }
  } else {   // into your hands
    const u = Math.min(1, (F.t - F.take) / .38);
    F.px = lerp(F.tx, p.x, u * u); F.py = lerp(F.ty, p.y, u * u); F.pz = lerp(F.tz, 1.3, u) + Math.sin(u * Math.PI) * .5;
    if (u >= 1 && !F.got) shardGot(F);
    if (F.t - F.take > .5) { G.shardFx = null; return; }
  }
  if (Math.random() < .35) G.sparks.push({ x: F.px + (Math.random() - .5) * .5, y: F.py + (Math.random() - .5) * .5, z: F.pz, vx: 0, vy: 0, vz: -.4, t: 0, life: .7, color: Math.random() < .5 ? [255, 220, 120] : [255, 250, 220], small: true });
}
// 가져가는 조각: the shard you are carrying home floats at your shoulder until it is in the beacon
function shardCarried() {
  if (!C || G.pro || G.wake || MAP.cave || G.shardFx || window.GALLERY && !G.galShard) return false;
  if (G.handing) return true;
  const S = C.story, ch = S && STORY[S.ch];
  return !!(ch && ch.boss !== 'rift' && C.bossKillsBy && C.bossKillsBy[ch.boss]);
}
function drawShard() {
  const F = G.shardFx, t = G.time;
  if (F && F.px != null) {
    const hover = F.take == null && F.t >= 1.7, k = hover ? Math.min(1, (F.t - 1.7) / .6) : 0;
    if (k > 0) {   // 땅의 빛 고리와 빛기둥: where to walk to
      const pts = [], hot = [], R = SHARD_PICK * (.92 + .08 * Math.sin(t * 3));
      for (let n = 0; n < 64; n++) { const a = n / 64 * 6.283 + t * .4, q = project(F.x + Math.cos(a) * R, F.y + Math.sin(a) * R, .03); if ((n + (t * 8 | 0)) % 4) (n % 2 ? pts : hot).push([q.sx | 0, q.sy | 0]); }
      for (let n = 0; n < 90; n++) { const a = n * 2.399, d = R * .85 * Math.sqrt((n + .5) / 90), q = project(F.x + Math.cos(a) * d, F.y + Math.sin(a) * d, .03); if (hash(n, t * 4 | 0) < (1 - d / R) * .5 * k) pts.push([q.sx | 0, q.sy | 0]); }
      const top = project(F.px, F.py, F.pz), bot = project(F.x, F.y, 0);
      for (let y = bot.sy | 0; y > top.sy; y -= 1) for (let dx = -2; dx <= 2; dx++) { const x = (top.sx | 0) + dx; if (hash(x * 7 + (t * 10 | 0), y) < (.42 - Math.abs(dx) * .14) * k) pts.push([x, y]); }
      drawDots(pts, rgb(255, 196, 100)); drawDots(hot, rgb(255, 244, 200));
    }
    const c = project(F.px, F.py, F.pz), rays = [];   // 돌아가는 빛살
    for (let n = 0; n < 8; n++) { const a = n / 8 * 6.283 + t * 1.5, L = 20 + Math.sin(t * 6 + n) * 6; for (let r = 11; r < L; r += 1) if (bayerAt(r, n) < .5) rays.push([c.sx + Math.cos(a) * r, c.sy + Math.sin(a) * r * .8]); }
    drawDots(rays, rgb(255, 214, 120));
    drawLampShard([F.px, F.py, F.pz], .42, [Math.cos(t * 2.4) * .55, Math.sin(t * 2.4) * .55, .8], 1.1);
  }
  const B = G.beaconFx;
  if (B && B.fp) drawLampShard(B.fp, .28, [Math.cos(t * 6) * .5, Math.sin(t * 6) * .5, .8], .8);   // 등불로 날아가는 조각
  else if (shardCarried()) { const p = G.player, a = t * .9; drawLampShard([p.x + Math.cos(a) * .6, p.y + Math.sin(a) * .6, 2.35 + Math.sin(t * 2.3) * .1], .22, [Math.cos(t * 1.7) * .4, Math.sin(t * 1.7) * .4, .9], .9); }
}
const BOSS_TINT = { lord: [[92, 96, 118], [214, 186, 90]], ashlord: [[70, 64, 66], [255, 130, 50]], stormward: [[190, 200, 230], [255, 220, 110]], rift: [[60, 40, 110], [200, 170, 255]] };   // 늦은 보스: 저마다의 파편 색
function bossDown(e) {
  const B = bossOf(e), keeper = e.kind === 'keeper' && !BOSS_TINT[e.bossId], BT = BOSS_TINT[e.bossId];
  bossDeathFx(e, BT ? BT[0] : keeper ? WISP : e.kind === 'queen' ? QUEEN_C : e.kind === 'brute' ? [150, 112, 92] : e.kind === 'redback' ? REDBACK : e.kind === 'frost' ? ICE_GIANT : BARK);
  if (BT) { burst(e.x, e.y, 1.1, 50, BT[0]); burst(e.x, e.y, 1.6, 26, BT[1]); burst(e.x, e.y, 1.3, 14, LAMP_C); } else if (keeper) { burst(e.x, e.y, 1.2, 22, WISP); burst(e.x, e.y, 1.4, 10, LAMP_C); } else if (e.kind === 'brute') { burst(e.x, e.y, 1, 26, [150, 112, 92]); burst(e.x, e.y, .6, 20, [62, 72, 38]); burst(e.x, e.y, 1.3, 10, [126, 92, 58]); } else if (e.kind === 'queen') { burst(e.x, e.y, 1, 26, QUEEN_C); burst(e.x, e.y, 1.2, 12, [214, 236, 250]); } else if (e.kind === 'redback') { burst(e.x, e.y, 1, 60, REDBACK); burst(e.x, e.y, 1.6, 30, SHELL_HOT); } else { burst(e.x, e.y, 1.2, 60, BARK); burst(e.x, e.y, 2, 30, MOSS); }
  sound('kill_big'); later(.5, () => sound('victory')); xpMotes(e.x, e.y, 30);
  if (!G.rift) { C.bossGone = (C.bossGone || []).filter(k => k.split(':')[1] == C.seeds[k.split(':')[0]]); C.bossGone.push(bossKey(e)); }
  C.potions = 3; C.mpots = 3; C.bossKills = (C.bossKills || 0) + 1;
  C.bossKillsBy = C.bossKillsBy || {}; const bk = e.bossId || e.kind || 'ordun'; C.bossKillsBy[bk] = (C.bossKillsBy[bk] || 0) + 1;
  const nth = C.bossKillsBy[bk];
  // 고유: a fair chance every time, and certain on the third kill if it never came
  C.uqGot = C.uqGot || {};
  // each boss has its own set: a roll picks one, preferring ones you have not found; the third kill guarantees a new one
  const list = [].concat(B.uq || []), fresh = list.filter(id => !C.uqGot[id]);
  const uq = list.length && (Math.random() < B.uqChance || (nth >= 3 && fresh.length && nth % 3 === 0));
  let uqId = null;
  if (uq) { const pool = fresh.length ? fresh : list, id = pool[Math.floor(Math.random() * pool.length)]; uqId = id; C.uqGot[id] = true; dropAt(e.x, e.y, { item: makeItem(id, 5, e.lvl + 1) }); }
  gainXp(mobXp(e.lvl) * 25);
  C.scrolls = (C.scrolls || 0) + 1; later(1.2, () => setStatus('📜 강화 보호 주문서 1장을 얻었어요', 2.4));
  const g = Math.round(3 * Math.pow(1.07, e.lvl - 1) * 25 * (.8 + Math.random() * .4) * (1 + ST.gold / 100));
  for (let k = 0; k < 4; k++) dropAt(e.x, e.y, { gold: Math.ceil(g / 4) });
  for (let k = 0; k < 3; k++) { const b = dropBases(MAP.region || 0), it = maybeSet(makeItem(b[Math.floor(Math.random() * b.length)], pickWeighted(dropWeights('boss', e.lvl)), e.lvl + 1)); dropAt(e.x, e.y, { item: it }); }
  toast(`${B.name} 쓰러뜨림!${nth === 1 ? ' (처음)' : ` (${nth}번째)`}<small>${uqId && BASES[uqId] ? `고유 「${BASES[uqId].name}」 · ` : ''}유니크 이상 3개 · 골드 ${g} · 등불에서 F로 다시 깨울 수 있어요</small>`, 4.5);
  saveDirty = true; hud();
  // 처치 연출: time slows, the camera holds on the body, and if it carried a lantern shard the shard rises out of it
  G.slowT = 1.8; G.killCam = { x: e.x, y: e.y }; G.flash = Math.max(G.flash || 0, .6);
  if (STORY.some(c => c.boss === bk)) { const hz = 2.3, from = e.shardAt ? e.shardAt.slice() : [e.x, e.y, 1.6];
    G.shardFx = { x: e.x, y: e.y, t: 0, from, hz, zone: MAP.zone, auto: bk === 'rift' }; }
  if (e.bossId === 'rift') G.endingAt = G.time + 2.2;
}
/* 아이템 필터 (G·메뉴·가방): 고른 등급 이하 장비는 바닥에 떨어지는 대신 그 자리에서 가루로 분해된다.
   더 좋은 장비(▲)·세트·고유는 늘 떨어진다. 설정은 이 브라우저에 저장 */
const LOOT_F = ['모두 줍기', '흔함 자동 분해', '레어까지 자동 분해', '유니크까지 자동 분해'];
let lootF = 0; try { lootF = Math.max(0, Math.min(3, +(localStorage.getItem('dc_lootf') || 0) || 0)); } catch (e) {}
function lootFiltered(it) {
  if (!lootF || !it || it.rarity >= lootF || isSet(it)) return false;
  const b = BASES[it.base]; if (!b || !b.slot || b.fixed) return false;
  try { return upgradeOf(it) !== 1; } catch (e) { return false; }
}
const lootFLabel = () => `아이템 필터: ${LOOT_F[lootF]}`;
function setLootF(n, quiet) {
  lootF = (n + LOOT_F.length) % LOOT_F.length; try { localStorage.setItem('dc_lootf', lootF); } catch (e) {}
  for (const id of ['lootbtn', 'lootFBtn']) if ($(id)) $(id).innerHTML = (id === 'lootbtn' ? lootFLabel() : `필터: ${LOOT_F[lootF].replace(' 자동 분해', '')}`) + ' <kbd>G</kbd>';
  if (!quiet) { sound('equip'); toast(`${lootFLabel()}<small>${lootF ? `${RARITY[lootF - 1].name} 이하 장비는 떨어지는 자리에서 가루가 돼요 · 더 좋은 장비(▲)·세트는 그대로 떨어져요` : '모든 장비가 바닥에 떨어져요'} · G로 바꿔요</small>`, 3); }
}
let autoDust = { n: 0, dust: 0, t: -9 };
function dustAway(x, y, it) {
  const got = RARITY[it.rarity].dust; C.dust = (C.dust || 0) + got; saveDirty = true;
  if (G.time - autoDust.t > 2.5) autoDust = { n: 0, dust: 0, t: G.time };
  autoDust.n++; autoDust.dust += got; autoDust.t = G.time;
  setStatus(`필터: 장비 ${autoDust.n}개 자동 분해 · 가루 +${autoDust.dust}`, 2);
  const c = itemRgb(it);   // 떨어질 자리에서 가루 한 줌이 피어오른다
  for (let k = 0; k < 9; k++) { const a = Math.random() * 6.283, v = .4 + Math.random() * .8; G.sparks.push({ x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, z: .3 + Math.random() * .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.2 + Math.random() * 1.4, t: 0, life: .5 + Math.random() * .3, color: k % 3 ? [220, 214, 200] : c, small: true }); }
}
function dropAt(x, y, what) {
  if (what.item && lootFiltered(what.item)) { dustAway(x, y, what.item); return; }
  const a = Math.random() * 6.283, d = .3 + Math.random() * .7;
  let tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d;
  if (!canStand(tx, ty, .3)) { tx = x; ty = y; }
  G.drops.push({ ...what, x: tx, y: ty, fx: x, fy: y, hop: 0, id: Math.random().toString(36).slice(2) });
  if (what.item && what.item.rarity >= 1) sound('drop' + Math.min(5, what.item.rarity));
}
/* 전설 레벨(12/1): 60레벨 뒤 경험치는 전설 레벨로 쌓인다. 오를 때마다 전설 포인트 1 → 네 갈래(갈래마다 최대 50)에 P 창에서 찍기 */
const PARA_CAP = 50;
const PARA = [
  { k: 'might', n: '무력', c: '#ff8a5a', per: [['atk', 1]], d: '공격력 +1%' },
  { k: 'grit', n: '강인', c: '#8fc8ff', per: [['hp', 4], ['armor', .5]], d: '최대 체력 +4 · 방어도 +0.5%' },
  { k: 'craft', n: '재주', c: '#ffd24a', per: [['crit', .1], ['aspd', .2]], d: '치명타 확률 +0.1%p · 공격 속도 +0.2%' },
  { k: 'luck', n: '행운', c: '#9be27a', per: [['gold', 1], ['move', .1]], d: '골드 획득 +1% · 이동 속도 +0.1%' },
];
const paraNeed = n => Math.round(xpNeed(59) * (.5 + .01 * n));
const paraState = () => C.para || (C.para = { lv: 0, xp: 0, pts: {} });
const paraFree = () => { const P = C && C.para; return P ? P.lv - PARA.reduce((a, t) => a + (P.pts[t.k] || 0), 0) : 0; };
function paraPseudo() {
  const P = C && C.para; if (!P || !P.lv) return [];
  const opts = []; for (const t of PARA) { const n = P.pts[t.k] || 0; if (n) for (const [id, v] of t.per) opts.push({ id, v: +(v * n).toFixed(2) }); }
  return opts.length ? [{ base: null, opts }] : [];
}
function paraGain(n) {
  const P = paraState(); P.xp += n; let up = 0;
  while (P.xp >= paraNeed(P.lv)) { P.xp -= paraNeed(P.lv); P.lv++; up++; }
  saveDirty = true;
  if (!up) return;
  const p = G.player; G.fx.push({ type: 'pillar', t0: G.time }); burst(p.x, p.y, 1, 30, [255, 170, 70]); burst(p.x, p.y, 1.6, 12, [255, 240, 200]);
  toast(`<span style="color:#ffa040">전설 레벨 ${P.lv}!</span><small>전설 포인트 +${up} · P 능력치 창 아래에서 무력·강인·재주·행운에 찍어요</small>`, 3);
  sound('level'); hud(); if (statsOpen) renderSheet();
}
function spendPara(k, n) {
  const P = paraState(), t = PARA.find(x => x.k === k); if (!t) return;
  n = Math.min(n, paraFree(), PARA_CAP - (P.pts[k] || 0)); if (n <= 0) return;
  P.pts[k] = (P.pts[k] || 0) + n; sound('equip'); equipChanged();
}
function gainXp(n) {
  gainMastery(n);
  if (C.level >= 60) return paraGain(n);
  C.xp += n;
  while (C.level < 60 && C.xp >= xpNeed(C.level)) {
    C.xp -= xpNeed(C.level); C.level++; C.statPoints += 5;
    const before = ST.maxHp;
    ST = computeStats();
    G.player.hp = ST.maxHp;
    G.fx.push({ type: 'pillar', t0: G.time }); burst(G.player.x, G.player.y, 1, 24, [255, 226, 138]);
    toast(`레벨 ${C.level}!<small>최대 체력 ${before} → ${ST.maxHp} · 능력치 포인트 +5 (P 능력치 창에서 찍기)</small>`, 2.6);
    sound('level');
  }
  if (C.level >= 60 && C.xp > 0) { const r = C.xp; C.xp = 0; paraGain(r); }   // 60을 찍고 남은 경험치는 전설 레벨로
}

/* ---------- picking up ---------- */
/* 격자 가방: 10×6 cells; an item sits at its top-left cell index and covers w×h cells */
const BAG_W = 10, BAG_H = 6;
function itemSize(it) {
  const b = BASES[it.base] || {};
  if (b.kind) return b.hands === 2 ? [2, 3] : b.kind === 'stab' ? [1, 2] : [1, 3];
  return ({ off: [2, 2], head: [2, 2], chest: [2, 3], hands: [2, 2], feet: [2, 2], ring: [1, 1], neck: [1, 1], relic: [1, 2] })[b.slot] || [1, 1];
}
const itemArea = it => { const [w, h] = itemSize(it); return w * h; };
const STASH_W = 10, STASH_H = 8;
const gridDims = list => list === C.stash ? [STASH_W, STASH_H] : [BAG_W, BAG_H];
function gCover(list, skip = -1) {
  const [BW, BH] = gridDims(list), cov = new Int16Array(BW * BH).fill(-1);
  list.forEach((it, i) => { if (!it || i === skip) return; const [w, h] = itemSize(it), x0 = i % BW, y0 = (i / BW) | 0; for (let y = y0; y < Math.min(BH, y0 + h); y++) for (let x = x0; x < Math.min(BW, x0 + w); x++) cov[y * BW + x] = i; });
  return cov;
}
function gFitsAt(list, it, i, skip = -1, cov = gCover(list, skip)) {
  const [BW, BH] = gridDims(list), [w, h] = itemSize(it), x0 = i % BW, y0 = (i / BW) | 0;
  if (i < 0 || x0 + w > BW || y0 + h > BH) return false;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (cov[y * BW + x] >= 0) return false;
  return true;
}
function gFit(list, it, skip = -1) {
  const [BW, BH] = gridDims(list), cov = gCover(list, skip);
  for (let x = 0; x < BW; x++) for (let y = 0; y < BH; y++) if (gFitsAt(list, it, y * BW + x, skip, cov)) return y * BW + x;
  return -1;
}
function bagCover(skip = -1) {   // which item index covers each cell (-1 free)
  const cov = new Int16Array(BAG_W * BAG_H).fill(-1);
  C.bag.forEach((it, i) => { if (!it || i === skip) return; const [w, h] = itemSize(it), x0 = i % BAG_W, y0 = (i / BAG_W) | 0; for (let y = y0; y < Math.min(BAG_H, y0 + h); y++) for (let x = x0; x < Math.min(BAG_W, x0 + w); x++) cov[y * BAG_W + x] = i; });
  return cov;
}
function bagFitsAt(it, i, skip = -1, cov = bagCover(skip)) {
  const [w, h] = itemSize(it), x0 = i % BAG_W, y0 = (i / BAG_W) | 0;
  if (i < 0 || x0 + w > BAG_W || y0 + h > BAG_H) return false;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (cov[y * BAG_W + x] >= 0) return false;
  return true;
}
function bagFit(it, skip = -1) {   // first top-left where it fits, column by column like a real bag
  const cov = bagCover(skip);
  for (let x = 0; x < BAG_W; x++) for (let y = 0; y < BAG_H; y++) if (bagFitsAt(it, y * BAG_W + x, skip, cov)) return y * BAG_W + x;
  return -1;
}
function bagPut(it, prefer = -1) { const i = prefer >= 0 && bagFitsAt(it, prefer) ? prefer : bagFit(it); if (i >= 0) C.bag[i] = it; return i; }
function bagSpace(it) { return bagFit(it || { base: '' }); }
function pickUp(d) {
  if (d.gold) { C.gold += d.gold; sound('coin'); }
  else {
    const i = bagFit(d.item);
    if (i < 0) { setStatus('가방에 들어갈 자리가 없어요. I로 열어서 정리하거나 분해하세요.'); return false; }
    C.bag[i] = d.item; d.item.fresh = 1;
    const b = BASES[d.item.base], r = rarOf(d.item);
    setStatus(`주웠다: ${r.name} ${b.name}`);
    sound(d.item.rarity >= 2 ? 'rare' : 'pick');
    if (invOpen) renderInv();
  }
  G.drops = G.drops.filter(x => x !== d);
  saveDirty = true; hud();
  return true;
}
function pickNearest() {
  const p = G.player;
  let best = null, bd = 2;
  for (const d of G.drops) { const dd = Math.hypot(d.x - p.x, d.y - p.y); if (dd < bd) { bd = dd; best = d; } }
  if (best) pickUp(best);
}

function nearLantern() {
  const p = G.player;
  return MAP.lanterns.findIndex((l, k) => G.lit[k] && Math.hypot(l.x - p.x, l.y - p.y) < 2.2);
}
function useLantern() {
  if (G.over || G.paused || MAP.town || nearLantern() < 0) return;
  restartRun();
}

/* ---------- update ---------- */
function update(dt) {
  if (statusTimer > 0 && (statusTimer -= dt) <= 0) $('status').textContent = '';
  if (toastTimer > 0 && (toastTimer -= dt) <= 0) $('toast').style.display = 'none';
  if (saveDirty && (saveTimer += dt) > 1.5) { saveTimer = 0; save(); }
  if (window.creatorScene && window.creatorTick) window.creatorTick(dt);
  if (G.pro && !G.paused) proTick(dt);
  if (G.paused) return;
  if (G.slowT > 0) { G.slowT -= dt; dt *= G.slowT > .4 ? .22 : .22 + (1 - G.slowT / .4) * .78; if (G.slowT <= 0) G.killCam = null; }
  updateShard(dt);
  C.playT = (C.playT || 0) + dt; updateEnding(dt);
  G.shake = Math.max(0, G.shake - dt);
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  G.time += dt;   // time stands still during a hit-stop, effects included
  const p = G.player;
  if (p.scorch > 0 && !G.over) {
    p.hp -= (p.scorchDps || 0) * dt;
    if (Math.random() < dt * 12) G.sparks.push({ x: p.x + (Math.random() - .5) * .5, y: p.y + (Math.random() - .5) * .5, z: .6 + Math.random(), vx: 0, vy: 0, vz: 1.5, t: 0, life: .35, color: [255, 150, 60], small: true });
    if (p.hp <= 0) { p.hp = 0; G.over = true; p.heal = 0; sound('fail'); setStatus(deathText(), 1e9); }
    if (p.scorch - dt <= 0) p.scorchDps = 0;
  }
  for (const k of ['atkCd', 'roll', 'rollCd', 'rollCd2', 'rollCrit', 'iframe', 'hurt', 'chill', 'scorch']) p[k] = Math.max(0, (p[k] || 0) - dt);
  // the attack act: wind-up, cut, follow-through
  if (p.at != null) {
    p.at += dt;
    const A = p.act;
    if (!p.released && p.at >= A.wind) { p.released = true; releaseSwing(p); }
    if (p.at >= A.wind + A.dur + A.rec) { p.at = null; p.atk = 0; }
    else {
      p.atk = 1;
      // step into the blow during the cut
      const ph = swingPhase(p), lunge = KINDS[ST.mainBase.kind].lunge;
      if (ph.phase === 'cut' && !G.over) moveBy(p, Math.cos(p.yaw) * lunge / A.dur * dt, Math.sin(p.yaw) * lunge / A.dur * dt, .4);
    }
  }
  if (p.dash) {
    p.dash.t -= dt;
    moveBy(p, p.dash.vx * dt, p.dash.vy * dt, .4);
    G.sparks.push({ x: p.x, y: p.y, z: .3 + Math.random() * .8, vx: -p.dash.vx * .15, vy: -p.dash.vy * .15, vz: .5, t: 0, life: .25, color: [200, 230, 170], small: true });
    if (!p.dash.noHit) for (const e of G.enemies) if (alive(e) && !p.hitSet.has(e) && Math.hypot(e.x - p.x, e.y - p.y) < e.r + .8) {
      p.hitSet.add(e); wake(e); { const was = G.curSk; G.curSk = p.dash.sk || null; try { if (G.curSk) { skFx('hit', e.x, e.y, .8); glint(e.x, e.y, 1 + (e.r || .5) * .6, ROLE_C[SKILLS[G.curSk].role], false); } dealDamage(e, C.equip.main, p.dash.mult || 1); } finally { G.curSk = was; } }
      if (p.dash.groggy) addGroggy(e, p.dash.groggy);
      if (p.dash.kb) shove(e, p.dash.kb);
    }
    if (p.dash.t <= 0) { const d = p.dash, was = G.curSk; p.dash = null; if (d.onEnd) { G.curSk = d.sk || null; try { d.onEnd(); } finally { G.curSk = was; } } }
  }
  for (const c of G.clones) {
    c.t -= dt; c.life -= dt;
    if (!c.done && c.t <= 0) {
      c.done = true;
      const b = c.hand ? BASES[c.hand.base] : FIST, reach = .6 + b.range, arc = KINDS[b.kind] ? KINDS[b.kind].arc : 1;
      G.fx.push({ type: 'smear', kind: b.kind, x: c.x, y: c.y, yaw: c.yaw, dir: c.dir, reach, t0: G.time, sweep: .1, W: .55, ramp: SMEAR_RAMPS.shadow });
      for (const e of G.enemies) {
        if (!alive(e)) continue;
        const d = Math.hypot(e.x - c.x, e.y - c.y);
        if (d > reach + e.r || (Math.abs(angDiff(Math.atan2(e.y - c.y, e.x - c.x), c.yaw)) > arc && d > e.r + .3)) continue;
        dealDamage(e, c.hand, .6 * c.k);
      }
    }
  }
  G.clones = G.clones.filter(c => c.life > 0);
  for (const a of G.ashes) {
    a.t -= dt;
    for (const e of G.enemies) if (alive(e) && Math.hypot(e.x - a.x, e.y - a.y) < a.r + e.r * .5) { e.burn = Math.max(e.burn || 0, .6); e.burnDps = Math.max(e.burnDps || 0, a.dps); e.burnTick = e.burnTick || 0; }
    if (Math.random() < dt * 14) G.sparks.push({ x: a.x + (Math.random() - .5) * a.r * 1.6, y: a.y + (Math.random() - .5) * a.r * 1.6, z: .05, vx: 0, vy: 0, vz: 1.5 + Math.random() * 1.5, t: 0, life: .5, color: Math.random() < .5 ? [255, 140, 50] : [120, 110, 104], small: true });
  }
  G.ashes = G.ashes.filter(a => a.t > 0);
  if (p.queued && p.atkCd <= 0 && p.atk <= 0) { p.queued = false; attack(); }
  if (!G.over) {
    if (p.heal > 0) { const h = Math.min(p.heal, dt); p.hp = Math.min(ST.maxHp, p.hp + ST.maxHp * .4 * h / 2); p.heal -= h; }
    if (ST.regen) p.hp = Math.min(ST.maxHp, p.hp + ST.regen * dt);
    p.mp = Math.min(ST.maxMp, (p.mp ?? ST.maxMp) + (ST.maxMp * (p.combatT > 3 ? .09 : .04) + (ST.mregen || 0)) * dt);
    if (p.mheal > 0) { const h = Math.min(p.mheal, dt); p.mp = Math.min(ST.maxMp, p.mp + ST.maxMp * .6 * h / 1.5); p.mheal -= h; }
    drawHudOrbs();
    heroAura(dt); arenaHazard(dt); tutTick(); updateBeaconFx(dt); lavaFloor(dt); terrainEvents(dt); updateSigs(dt); updateIcicles(dt);
  }

  // player movement
  const inCloud = G.clouds.some(c => Math.hypot(c.x - p.x, c.y - p.y) < c.r);
  const px0 = p.x, py0 = p.y;
  if (!G.over && p.pull > 0 && p.puller) {
    // dragged in on a tongue: no control until it lets go
    p.pull -= dt;
    const e = p.puller, tx = e.x + Math.cos(e.yaw) * (e.r + .55), ty = e.y + Math.sin(e.yaw) * (e.r + .55);
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), step = Math.min(d, 15 * dt);
    if (d > .05) { p.x += dx / d * step; p.y += dy / d * step; }
    if (p.pull <= 0 || d < .1) { p.pull = 0; p.puller = null; }
  } else if (!G.over) {
    if (p.roll > 0) {
      // fast out of the dive, slowing as you come up
      const k = 1 - p.roll / ROLL_T, sp = k < ROLL_LAND ? 12 : k < ROLL_UP ? 9.5 - (k - ROLL_LAND) * 6 : 6.5 * (1 - (k - ROLL_UP) / (1 - ROLL_UP)) + 1;
      const k2 = 1 - (p.roll - dt) / ROLL_T;
      if (k < ROLL_LAND && k2 >= ROLL_LAND) { burst(p.x, p.y, .1, 8, DIRT); sound('thud'); }
      p.x += p.rx * sp * dt; p.y += p.ry * sp * dt;
      if (Math.random() < .5) G.sparks.push({ x: p.x - p.rx * .3, y: p.y - p.ry * .3, z: .05, vx: -p.rx * 1.5 + (Math.random() - .5) * 2, vy: -p.ry * 1.5 + (Math.random() - .5) * 2, vz: 1 + Math.random() * 1.5, t: 0, life: .25, color: DIRT, small: true });
      if (p.roll - dt <= 0) for (let n = 0; n < 6; n++) G.sparks.push({ x: p.x + p.rx * .3, y: p.y + p.ry * .3, z: .05, vx: p.rx * 3 + (Math.random() - .5) * 3, vy: p.ry * 3 + (Math.random() - .5) * 3, vz: 1.5 + Math.random() * 2, t: 0, life: .3, color: DIRT, small: true });
    } else {
      let [mx, my] = moveInput();
      if (mx || my) p.goto = null;
      else if (p.goto) {
        const d = G.drops.includes(p.goto) ? p.goto : null;
        if (!d) p.goto = null;
        else {
          const dx = d.x - p.x, dy = d.y - p.y, dd = Math.hypot(dx, dy);
          if (dd < 1.5) { pickUp(d); p.goto = null; } else { mx = dx / dd; my = dy / dd; }
        }
      }
      const kind = KINDS[ST.mainBase.kind];
      const ph = p.atk > 0 ? swingPhase(p).phase : null;
      const speed = (ph === 'rec' ? 5.2 * (.5 + kind.slow * .5) : ph ? 5.2 * kind.slow : 5.2) * (1 + ST.move / 100 + .15 * pasOn('bw_p_feet') + (p.dashBuffT > 0 ? .4 : 0)) * (p.rootT > 0 ? 0 : 1) * (p.chan ? ({ whirl: .75, wall: 0, mist: 0, chain: .3, flame: .3 }[p.chan.kind] ?? .35) : 1) * (inCloud ? .6 : 1) * (p.chill > 0 ? .7 : 1) * (MAP.region === 1 && hazardAt(p.x, p.y, 'bog')?.w > .1 ? .55 : 1);
      const ice = MAP.hazards && MAP.hazards.length ? hazardAt(p.x, p.y, 'ice') : null;
      if (ice && ice.w > 0) {   // 빙판: you keep sliding and steer slowly (기획 '움직임 제한')
        const k = 1 - Math.pow(.25, dt);
        p.iceVx = lerp(p.iceVx || 0, mx * speed * 1.15, k); p.iceVy = lerp(p.iceVy || 0, my * speed * 1.15, k);
        p.x += p.iceVx * dt; p.y += p.iceVy * dt;
        if (Math.hypot(p.iceVx, p.iceVy) > 2 && Math.random() < dt * 12) G.sparks.push({ x: p.x, y: p.y, z: .05, vx: -p.iceVx * .2, vy: -p.iceVy * .2, vz: .8, t: 0, life: .3, color: [230, 246, 255], small: true });
      } else {
        if (p.iceVx || p.iceVy) { p.x += p.iceVx * dt; p.y += p.iceVy * dt; p.iceVx *= Math.pow(.002, dt); p.iceVy *= Math.pow(.002, dt); if (Math.hypot(p.iceVx, p.iceVy) < .2) p.iceVx = p.iceVy = 0; }
        p.x += mx * speed * dt; p.y += my * speed * dt;
      }
      const moving = !!(mx || my);
      // 걸음은 아래에서(벽에 막힌 뒤) 실제로 간 거리로 셈: 여기선 가려던 거리와 방향만 적어 둬요
      if (moving) { p.stepIn = Math.hypot(mx, my) * speed * dt; p.stepDir = Math.atan2(my, mx); }
      if (p.atk <= 0) p.yaw = stickAim() != null ? stickAim() : G.mouse && !p.goto ? aimYaw() : (mx || my ? Math.atan2(my, mx) : p.yaw);
    }
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.vx *= Math.pow(.0005, dt); p.vy *= Math.pow(.0005, dt);
  { const dx = p.x - px0, dy = p.y - py0; p.x = px0; p.y = py0; moveBy(p, dx, dy, .4); }
  heroGait(p, Math.hypot(p.x - px0, p.y - py0), dt);

  // lanterns: light them to set where you come back, and to refill potions
  if (!G.over) MAP.lanterns.forEach((l, k) => {
    if (Math.hypot(l.x - p.x, l.y - p.y) > 1.8) return;
    if (!G.lit[k]) {
      G.lit[k] = true; C.potions = 3; C.mpots = 3; saveDirty = true; sound('level');
      setStatus('등불을 밝혔다 · 물약이 가득 찼어요. 쓰러지면 여기서 다시 시작해요.', 3.5);
      burst(l.x, l.y, 1.8, 16, [255, 214, 120]);
    }
    if (C.cp !== k) { C.cp = k; saveDirty = true; }
  });
  // chests open when you walk into them; finding a place gives a little experience
  for (const c of G.chests) {
    if (c.open) { c.t += dt; continue; }
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < 11) c.seen = true;
    if (!G.over && d < 1.25) openChest(c);
  }
  if (!G.over) MAP.pois.forEach((q, i) => {
    if (q.found || Math.hypot(q.x - p.x, q.y - p.y) > 5.5) return;
    q.found = true; C.found.push(spotKey('p', i)); saveDirty = true; questEvent('poi');
    toast(`발견: ${POI_NAMES[q.type]}<small>경험치 +${mobXp(areaLevel(MAP.zone)) * 3}</small>`, 2.2);
    gainXp(mobXp(areaLevel(MAP.zone)) * 3); sound('level'); hud();
  });
  // trails off the edge of the map lead to the next zone
  G.exitCd = Math.max(0, G.exitCd - dt);
  if (!G.over && !G.changing && G.exitCd <= 0) for (const ex of MAP.exits) {
    if (Math.hypot(ex.x - p.x, ex.y - p.y) > 1.6) continue;
    if (G.rift) {   // 균열: the town trail leaves the rift; any other trail goes one floor down once the guardian is dead
      if (ex.to === 'town') { G.rift = null; changeZone(-1, 'end', '균열에서 빠져나왔어요'); break; }
      if (!G.rift.cleared) { if (!G.gateMsg || G.time - G.gateMsg > 3) { setStatus('균열 수호자를 쓰러뜨려야 아래층 길이 열려요', 3); G.gateMsg = G.time; } const a = Math.atan2(p.y - ex.y, p.x - ex.x); p.x = ex.x + Math.cos(a) * 1.7; p.y = ex.y + Math.sin(a) * 1.7; break; }
      startRift(G.rift.depth + 1); break;
    }
    if (ex.to === 'town') { changeZone(-1, 'end'); break; }
    const lock = gateLock(ex.to);
    if (lock) {   // 기획: the next hunting ground opens when its gatekeeper falls
      if (!G.gateMsg || G.time - G.gateMsg > 3) { setStatus(lock, 3); G.gateMsg = G.time; }
      const a = Math.atan2(p.y - ex.y, p.x - ex.x); p.x = ex.x + Math.cos(a) * 1.7; p.y = ex.y + Math.sin(a) * 1.7; break;
    }
    changeZone(ex.to, ex.to > MAP.zone ? 'start' : 'end'); break;
  }

  // walking over gold picks it up; items too, while there is room in the bag
  // 줍기: only while you walk — loot that lands around you (a chest's reward) waits until you step to it
  const walking = Math.hypot(p.x - (p._pkx ?? p.x), p.y - (p._pky ?? p.y)) > .001; p._pkx = p.x; p._pky = p.y;
  // 골드 자석: 가까운 골드는 서 있어도 굴러와서 저절로 주워진다
  if (!G.over) for (const d of [...G.drops]) {
    if (!d.gold || d.hop < 1) continue;
    const dx = p.x - d.x, dy = p.y - d.y, dd = Math.hypot(dx, dy);
    if (dd < .55) { pickUp(d); continue; }
    if (dd < 3.6) { d.mag = (d.mag || 0) + dt; const v = Math.min(dd, (1.5 + d.mag * 22) * dt); d.x += dx / dd * v; d.y += dy / dd * v; d.fx = d.x; d.fy = d.y; }
  }
  if (!G.over && walking) for (const d of [...G.drops]) {
    if (d.hop < .35) continue;
    if (Math.hypot(d.x - p.x, d.y - p.y) < 1.5) {
      if (d.gold || bagFit(d.item) >= 0) pickUp(d);
      else if (!(G.fullMsgT > G.time)) { G.fullMsgT = G.time + 3; setStatus(`가방에 ${itemSize(d.item).join('×')} 자리가 없어요 · I에서 「정리」하거나 분해하세요`, 2.5); sound('block'); }
    }
  }

  // the player's hits
  const kindName = ST.mainBase.kind, kind = KINDS[kindName];
  const sph = p.atk > 0 ? swingPhase(p) : null;
  if (sph && sph.phase !== 'wind') {
    const k = sph.phase === 'cut' ? sph.k : 1;
    const hand = p.offTurn ? C.equip.off : C.equip.main;
    if (kindName === 'shoot') {
      if (!p.shot) {
        p.shot = true;
        { const [ox, oy] = bowOrigin(p.yaw); G.arrows.push({ x: ox, y: oy, dx: Math.cos(p.yaw), dy: Math.sin(p.yaw), sx: p.x, sy: p.y, item: hand, t: 0 }); }
      }
    } else if (kindName === 'staff') {
      if (!p.shot && k >= .4) { p.shot = true; fireBolt(p, hand); }
    } else if (kindName === 'smash' && !p.slammed && k >= .85) {
      p.slammed = true; slamGround(p);
    }
    if (kindName !== 'shoot' && kindName !== 'staff' && sph.phase === 'cut' && k >= kind.from) {
      const reach = .6 + (hand ? BASES[hand.base].range : FIST.range);
      for (const e of G.enemies) {
        if (!alive(e) || p.hitSet.has(e)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > reach + e.r) continue;
        const rel = angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.yaw), tol = .3 + Math.atan2(e.r, Math.max(d, .3));
        if (d > e.r + .3) {   // 모션 판정: only what the blade has swept through so far, and only as far as the tip has reached
          if (Math.abs(rel) > kind.arc + tol - .3) continue;
          const H = SWEEP[kindName];
          if (H && rel * (p.atkDir || 1) > -H + 2 * H * k + tol) continue;
          if (kindName === 'thrust' && d - e.r > .5 + (reach - .5) * Math.min(1, k / .45) + .2) continue;
        }
        p.hitSet.add(e);
        dealDamage(e, hand);
      }
    }
  }
  // arrows fly straight; past 4 tiles they hit softer, down to 60% at 9
  for (const ar of G.arrows) {
    if (ar.home && alive(ar.home)) {   // 유도 화살: bend toward the mark
      const want = Math.atan2(ar.home.y - ar.y, ar.home.x - ar.x), cur = Math.atan2(ar.dy, ar.dx), na = cur + Math.max(-9 * dt, Math.min(9 * dt, angDiff(want, cur)));
      ar.dx = Math.cos(na); ar.dy = Math.sin(na);
    }
    const step = (ar.speed || 22) * dt;
    ar.x += ar.dx * step; ar.y += ar.dy * step; ar.t += dt;
    const flown = ar.home ? ar.t * (ar.speed || 22) : Math.hypot(ar.x - ar.sx, ar.y - ar.sy);
    if (flown > (ar.range || 9) || blockedBy(ar.x, ar.y) > .4) { ar.dead = true; arrowHitFx(ar.x, ar.y, .9, Math.atan2(ar.dy, ar.dx), true); if (ar.burst) { const was = G.curSk; G.curSk = ar.sk || null; ar.burst(ar.x - ar.dx * .5, ar.y - ar.dy * .5); G.curSk = was; } continue; }
    for (const e of G.enemies) {
      if (!alive(e) || (ar.hit && ar.hit.has(e))) continue;
      if (Math.hypot(e.x - ar.x, e.y - ar.y) < e.r + .15) {
        const falloff = ar.noFall || flown <= 4 || pasOn('bw_p_sniper') ? 1 : 1 - .4 * (flown - 4) / 5;
        wake(e); G.runeSk = ar.sk || null; try { dealDamage(e, ar.item, falloff * (ar.mult || 1)); } finally { G.runeSk = null; }
        if (ar.groggy) addGroggy(e, ar.groggy);
        if (ar.sk) { const was = G.curSk; G.curSk = ar.sk; skFx('hit', e.x, e.y, .8); G.curSk = was; }
        if (ar.kb) { const a = Math.atan2(ar.dy, ar.dx); if (e.type !== 'boss') { e.vx += Math.cos(a) * ar.kb; e.vy += Math.sin(a) * ar.kb; } }
        arrowHitFx(ar.x, ar.y, AZ, Math.atan2(ar.dy, ar.dx), false);
        if (ar.onHit) ar.onHit(e, ar);
        if (ar.pierce) { ar.hit.add(e); if (!ar.pierceMax || ar.hit.size < ar.pierceMax) continue; }   // pierceMax: 그만큼 맞히면 멈춤
        if (ar.burst) { const was = G.curSk; G.curSk = ar.sk || null; ar.burst(ar.x, ar.y); G.curSk = was; }
        ar.dead = true; break;
      }
    }
  }
  G.arrows = G.arrows.filter(a => !a.dead);

  // enemies
  for (const e of G.enemies) {
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) + (p.veilT > 0 ? 40 : 0);   // 그림자 장막: they lose you
    // packs sleep until you come close or hit one of them, then the whole pack wakes
    if (!e.awake && e.state !== 'dead') {
      if (dist < (e.type === 'boss' ? 12 : 7.5) || e.hp < e.maxHp) {   // 보스방이 넓어져서 보스는 12칸에서 깬다
        for (const o of G.enemies) if (!o.awake && Math.hypot(o.x - e.x, o.y - e.y) < 5) { o.awake = true; o.cd = .6 + Math.random(); }
        if (e.type !== 'boss' && !MAP.town) {   // the noise carries: the nearest packs come running too
          const near = G.enemies.filter(o => !o.awake && o.state !== 'dead' && o.type !== 'boss' && Math.hypot(o.x - e.x, o.y - e.y) < 14).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, 9);
          for (const o of near) { o.awake = true; o.cd = 1.2 + Math.hypot(o.x - e.x, o.y - e.y) * .12 + Math.random() * .5; o.flash = .15; }
          if (near.length >= 3) { setStatus(`소리를 듣고 주변 무리 ${near.length}마리가 몰려와요!`, 2); sound('growl'); }
        }
        if (e.type === 'elite') setStatus(`${mobName(e)}(정예 Lv ${e.lvl})이 깨어났다!`);
        if (e.type === 'boss') { e.wokeAt = G.time; G.hitstop = Math.max(G.hitstop, .25); for (let k = 0; k < 3; k++) G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 1.4 + k * 1.1, col: [255, 220, 170], T: .45 + k * .2, slam: true }); burst(e.x, e.y, .4, 26, [180, 150, 120]); bossIntro(e); sound(e.kind === 'keeper' ? 'hum' : 'growl'); sound('heavy'); G.shake = .9; G.ashDark = Math.max(G.ashDark || 0, .9); }
      } else { e.flash = Math.max(0, e.flash - dt); continue; }
    }
    const ex0 = e.x, ey0 = e.y;
    e.flash = Math.max(0, e.flash - dt);
    e.slow = Math.max(0, e.slow - dt);
    e.lock = Math.max(0, e.lock - dt);
    const edt = dt * (e.atkSlowT > 0 ? 1 - (e.atkSlowK || 0) : 1) * (e.type === 'boss' && e.awake && alive(e) ? bossTempo(e) : 1);   // 위압·진동 지대: everything it does comes slower; 보스는 더 빠르게
    e.t -= edt;
    if (e.affix) affixTick(e, dt, dist);
    if (e.burn > 0 && alive(e)) {
      e.burn -= dt; e.burnTick += dt;
      if (e.burnTick >= .5) { e.burnTick = 0; const d = Math.max(1, Math.round(e.burnDps * .5)); e.hp -= d; addFloater(e.x, e.y, 1.3, d, FIRE_C); if (e.hp <= 0) killEnemy(e); }
    }
    tickDebuffs(e, dt); statusFx(e, dt); mobTrick(e, dt);
    const spd = (e.spdK || 1) * (e.slow > 0 ? .7 : 1) * (e.slowT > 0 ? 1 - (e.slowK || 0) : 1) * enemyTerrain(e, dt);
    if (e.state === 'spawn') { if (e.t <= 0) e.state = restState(e.type); continue; }
    if (e.state === 'dead') continue;
    G.atkE = e;
    if (e.ev) evTick(e, edt, dx, dy, dist);
    if (e.ev === 'goblin') goblinAI(e, edt, dx, dy, dist, spd);
    else if (e.ev === 'rival' && e.melee && !(e.stun > 0)) rivalMelee(e, edt, dx, dy, dist, spd);
    else if (e.stun > 0 && e.state !== 'groggy') { e.stun -= dt; }
    else if (e.fearT > 0 && e.state !== 'groggy') { const a = Math.atan2(-dy, -dx); e.vx = Math.cos(a) * 3.2 * spd; e.vy = Math.sin(a) * 3.2 * spd; e.yaw = a; }   // 공포: it runs
    else {
    if (e.state === 'chase' && JABBERS.has(e.type) && !G.over) {   // up close, a quick swipe with no warning
      e.jabCd = (e.jabCd == null ? .6 + Math.random() : e.jabCd) - edt;
      if (e.jabCd <= 0 && dist < e.r + .85) startJab(e, dx, dy);
    }
    if (e.state === 'jab') updateJab(e, edt, dx, dy, dist);
    else if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } }
    else if (e.type === 'spore') updateSpore(e, edt, dx, dy, dist, spd);
    else if (isToad(e)) updateToad(e, edt, dx, dy, dist, spd);
    else if (e.type === 'wisp') updateWisp(e, edt, dx, dy, dist, spd);
    if (e.type === 'boss' && e.awake && !G.over) bossSignature(e, edt);
    if (e.type === 'boss') e.kind === 'keeper' ? updateKeeper(e, edt, dx, dy, dist, spd) : e.kind === 'queen' ? updateQueen(e, edt, dx, dy, dist, spd) : e.kind === 'redback' ? updateRedback(e, edt, dx, dy, dist, spd) : updateBoss(e, edt, dx, dy, dist, spd);
    else if (e.type === 'lancer') updateLancer(e, edt, dx, dy, dist, spd);
    else if (isBeetle(e)) updateBeetle(e, edt, dx, dy, dist, spd);
    else if (e.type === 'bat') updateBat(e, edt, dx, dy, dist, spd);
    else if (e.type === 'raider') updateRaider(e, edt, dx, dy, dist, spd);
    else if (e.type === 'fox') updateFox(e, edt, dx, dy, dist, spd);
    else updateHorn(e, edt, dx, dy, dist, spd);
    }
    const flying = flungUpdate(e, dt);
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.vx *= Math.pow(flying ? .08 : .002, dt); e.vy *= Math.pow(flying ? .08 : .002, dt);
    if (e.noclip) { e.vx = e.vy = 0; }
    else { const mx = e.x - ex0, my = e.y - ey0; e.x = ex0; e.y = ey0; e.bonk = moveBy(e, mx, my, e.r); if (flying && alive(e) && Math.hypot(e.vx, e.vy) > 4 && (e.bonk || Math.hypot(e.x - ex0, e.y - ey0) < Math.hypot(mx, my) * .6)) wallSlam(e); }
  }
  G.atkE = null;
  // keep enemies from stacking on each other or the player
  const live = G.enemies.filter(e => alive(e) && e.awake);
  for (let a = 0; a < live.length; a++) {
    for (let b = a + 1; b < live.length; b++) {
      const A = live[a], B = live[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .01, min = A.r + B.r;
      if (d < min) { const push = (min - d) / 2; moveBy(A, -dx / d * push, -dy / d * push, A.r); moveBy(B, dx / d * push, dy / d * push, B.r); }
    }
    const A = live[a], dx = p.x - A.x, dy = p.y - A.y, d = Math.hypot(dx, dy) || .01, min = A.r + .35;
    if (d < min && p.roll <= 0) moveBy(A, -dx / d * (min - d), -dy / d * (min - d), A.r);
  }
  G.enemies = G.enemies.filter(e => e.state !== 'dead' || e.t > 0);

  // spore lobs land where the player stood, leaving a slowing cloud
  for (const l of G.lobs) {
    l.t += dt;
    if (l.t >= l.T) {
      l.dead = true;
      if (Math.hypot(p.x - l.x1, p.y - l.y1) < 1.1 && p.roll <= 0) hurtPlayer(hitDamage(l.lvl), l.x1, l.y1, l.lvl, false);
      G.clouds.push({ x: l.x1, y: l.y1, r: 1.3, t: 3 });
      burst(l.x1, l.y1, .3, 10, SPORE);
      sound('splat');
    }
  }
  G.lobs = G.lobs.filter(l => !l.dead);
  // wisp orbs float straight on, over water and reeds, and fade out
  for (const o of G.orbs) {
    o.t += dt; o.x += o.dx * 5.2 * dt; o.y += o.dy * 5.2 * dt;
    if (o.t > 1.9) { o.dead = true; pfx(o.fire ? 'smoke-bomb' : 'snowflake-burst', o.x, o.y, { z: 1, k: .6 }); continue; }
    if (Math.hypot(p.x - o.x, p.y - o.y) < .5 && p.iframe <= 0 && !G.over) { o.dead = true; pfx(o.fire ? 'small-explosion' : 'ice-shatter', p.x, p.y, { z: .8, r: .4, life: .4 }); hurtPlayer(hitDamage(o.lvl) * (o.fire ? 2 * .9 : 1.25), o.x, o.y, o.lvl, false, o.src); burst(o.x, o.y, 1, 6, o.fire ? SHELL_HOT : WISP); }
  }
  G.orbs = G.orbs.filter(o => !o.dead);
  updateFireFx(dt);
  registerWay(); updateRecall(dt); updateMotes(dt); updateSkills(dt); updatePfx(dt); evWorld(dt); updateCurse(dt); if ((G.achT = (G.achT || 0) + dt) > 1) { G.achT = 0; achTick(); } updatePoofs(dt); updateSkillBar();
  { const hv = $('hurtv'); if (hv) { const o = Math.max(0, G.player.hurt || 0) / .25 * .8; if (hv._o !== o) { hv.style.opacity = o; hv._o = o; } } }
  for (const m of G.mists) m.t -= dt;
  G.mists = G.mists.filter(m => m.t > 0);
  for (const c of G.clouds) c.t -= dt;
  G.clouds = G.clouds.filter(c => c.t > 0);
  for (const z of G.zaps) z.t -= dt;
  G.zaps = G.zaps.filter(z => z.t > 0);
  for (const d of G.drops) d.hop = Math.min(1, d.hop + dt * 2.5);

  for (const f of G.floaters) { f.t += dt; f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; f.vz = (f.vz == null ? 1.6 : f.vz) - 5 * dt; f.z += Math.max(-.5, f.vz) * dt; }
  G.floaters = G.floaters.filter(f => f.t < (f.life || .8));
  G.fx = G.fx.filter(f => G.time - f.t0 < (f.type === 'pillar' ? 1.2 : f.type === 'aura' ? .85 : .6));
  for (const s of G.pxs) {
    s.t += dt; s.px = project(s.x, s.y, s.z);
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= 22 * dt;
    if (s.z < 0) { s.z = 0; s.vz *= -.35; s.vx *= .5; s.vy *= .5; }
  }
  G.pxs = G.pxs.filter(s => s.t < s.life);
  for (const e of G.enemies) if (e.squash) e.squash = Math.max(0, e.squash - dt);
  updateDebris(dt); updatePet(dt);
  for (const s of G.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z = Math.max(0, s.z + s.vz * dt); s.vz -= (s.float ? 0 : 18) * dt; }
  G.sparks = G.sparks.filter(s => s.t < s.life);

  if (!G.over && !G.cleared && !MAP.town && !MAP.cave && G.enemies.length === 0) {
    G.cleared = true;
    toast(`${ZONES[MAP.zone].name}을(를) 모두 정리했어요!<small>등불 옆에서 F를 누르면 길이 새로 나고 몬스터 Lv +1</small>`, 4);
  }
  if (Math.floor(G.time * 4) !== Math.floor((G.time - dt) * 4)) hud();
}
// the boss: slow, heavy, every blow shown on the ground first
const SLAM_R = 3.8, ROOT_LEN = 11, ROOT_W = .75;
function updateIcicles(dt) {
  if (!G.icicles || !G.icicles.length) return;
  const p = G.player;
  for (const c of G.icicles) {
    c.t += dt;
    if (!c.done && c.t >= c.T) {
      c.done = true; sound('thud', .6);
      const ec = ELEM_C[c.el || 'cold'];
      shock(c.x, c.y, { r: 1.2, col: ec, n: 6 });
      if (c.rock) { G.shake = Math.max(G.shake, .25); burst(c.x, c.y, .3, 14, [150, 96, 70]); sound('rock_fall'); }
      else if (c.el === 'fire') G.flames.push({ x: c.x, y: c.y, r: .9, t: 2, T: 2, lvl: c.lvl, tick: 0, src: 'boss' });
      if (c.el === 'light') G.zaps.push({ a: [c.x, c.y - 3], b: [c.x, c.y], t: .14, col: [255, 245, 180] });
      if (c.bolt) { G.zaps.push({ a: [c.x + .6, c.y - 6], b: [c.x - .3, c.y - 2.5], t: .2, col: [255, 255, 255] }, { a: [c.x - .3, c.y - 2.5], b: [c.x, c.y], t: .2, col: [255, 255, 255] }); G.flash = Math.max(G.flash || 0, .35); sound('thunder'); }
      for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 2; G.bits.push({ x: c.x, y: c.y, z: .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 2, t: 0, life: .6, big: k < 3, c: k % 2 ? [230, 244, 255] : ec }); }
      if (c.rock || c.bolt) for (const e of G.enemies) if (Math.hypot(e.x - c.x, e.y - c.y) < (c.r || 1.05) + e.r * .5) envHit(e, .3, c.bolt ? [255, 240, 140] : [220, 170, 130], c.bolt ? '낙뢰가 적을 맞혔어요!' : '낙석이 적을 덮쳤어요!');
      if (Math.hypot(p.x - c.x, p.y - c.y) < (c.r || 1.05) && p.roll <= 0) { hurtPlayer(hitDamage(c.lvl) * (c.arena ? 1.2 : 2.2), c.x, c.y, c.lvl, true, 'boss'); if ((c.el || 'cold') === 'cold' && !c.rock) p.chill = 2; }
    }
  }
  G.icicles = G.icicles.filter(c => c.t < c.T + .5);
}
// a shrinking dithered circle on the ground, then the icicle drops in from above and stays a moment as a shard
function drawIcicles() {
  if (!G.icicles) return;
  for (const c of G.icicles) {
    const k = clamp(c.t / c.T, 0, 1), pts = [], hot = [];
    if (!c.done) {
      const cr = c.r || 1.05;
      for (let a = 0; a < 6.283; a += .2 / cr) { const q = project(c.x + Math.cos(a) * cr, c.y + Math.sin(a) * cr, .02); (k > .7 && Math.floor(G.time * 16) % 2 ? hot : pts).push([q.sx | 0, q.sy | 0]); }
      const r = cr * k; for (let a = 0; a < 6.283; a += .4 / cr) { const q = project(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, .02); pts.push([q.sx | 0, q.sy | 0]); }
      const ec = ELEM_C[c.el || 'cold'];
      drawDots(pts, rgb(...ec)); drawDots(hot, rgb(255, 255, 255));
      if (c.rock && k > .5) {   // a boulder tumbling down, its shadow already on the ground
        const z = (1 - (k - .5) / .5) * 10;
        sphere(c.x, c.y, z + .35, .45, ROCK_RED[2], 'rough'); sphere(c.x + .1, c.y - .1, z + .5, .25, ROCK_RED[3], 'rough');
      } else if (c.rock) {} else if (k > .6) {   // falling: a thin white spear from the sky
        const z = (1 - (k - .6) / .4) * 9, line = [];
        for (let h = 0; h < 1.4; h += .1) { const q = project(c.x, c.y, z + h); line.push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
        drawDots(line, c.el === 'fire' ? rgb(255, 180, 90) : c.el === 'light' ? rgb(255, 245, 180) : rgb(226, 242, 255));
      }
    } else {
      const u = (c.t - c.T) / .5, line = [];
      for (let h = 0; h < .9 * (1 - u); h += .1) { const q = project(c.x, c.y, h); if (bayerAt(q.sx | 0, q.sy | 0) > u) line.push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
      if (c.rock) { const s2 = 1 - u * .6; sphere(c.x, c.y, .2 * s2, .42 * s2, ROCK_RED[2], 'rough'); sphere(c.x + .4, c.y + .2, .1, .18 * s2, ROCK_RED[1], 'rough'); }
      else drawDots(line, c.bolt ? rgb(255, 250, 200) : rgb(190, 228, 255));
    }
  }
}
/* ---------- 보스 전용 패턴: one signature move per boss, every one drawn on the floor first ----------
   Telegraphs follow pixelfx: the shape fills in through the dither as the blow nears, its edge blinks white for the
   last beat, then a one-frame white flash, a shock ring and grit where it lands. Shapes: circle, donut, line, cone, and
   'inverse' (everything round the boss burns except a few safe circles). */
const SIG_INFO = {
  ordun: '뿌리 감옥 · 가운데로 들어가요!', keeper: '등불 십자 · 빛줄기 사이로!', queen: '대지 가르기 · 갈라지는 줄 사이로!',
  redback: '독침 줄기 · 줄 사이로!', frost: '서리 파문 · 고리를 하나씩 넘어요!', lord: '왕의 칼날 · 등 뒤로 돌아가요!',
  ashlord: '운석 낙하 · 큰 원 밖으로!', stormward: '연쇄 번개 · 길에서 벗어나요!', rift: '별 붕괴 · 빛나는 원 안으로!',
};
function sigInside(g, x, y) {
  const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy);
  if (g.shape === 'circle') return d < g.r1;
  if (g.shape === 'donut') return d > g.r0 && d < g.r1;
  if (g.shape === 'line') { const c = Math.cos(g.a), s2 = Math.sin(g.a), u = dx * c + dy * s2, v = Math.abs(-dx * s2 + dy * c); return u > 0 && u < g.len && v < g.w; }
  if (g.shape === 'cone') return d < g.len && d > .3 && Math.abs(angDiff(Math.atan2(dy, dx), g.a)) < g.arc / 2;
  if (g.shape === 'inverse') return d < g.r1 && !g.safe.some(q => Math.hypot(x - q.x, y - q.y) < q.r);
  return false;
}
function sigAdd(e, o) { G.sigs = G.sigs || []; const g = Object.assign({ t: 0, lvl: e.lvl, mul: 2.4, el: null, col: [255, 120, 90], who: e.bossId || e.kind || 'ordun' }, o); G.sigs.push(g); sigWarnFx(g); }
/* 보스 패턴 pixelfx: each boss warns and strikes in its own element. warn plays over the telegraph, boom where it lands */
const SIG_FX = {
  ordun:     { warn: 'root-snare', boom: ['earth-spike', 'thorns'] },
  keeper:    { warn: 'halo', boom: ['holy-pillar', 'smite'] },
  queen:     { warn: 'curse', boom: ['shadow-tendrils', 'dark-explosion'] },
  redback:   { warn: 'poison-cloud', boom: ['poison-cloud', 'acid-splash'] },
  frost:     { warn: 'snowflake-burst', boom: ['ice-spikes', 'frost-nova'] },
  lord:      { warn: 'hex-sigil', boom: ['scythe-reap', 'heavy-cleave'] },
  ashlord:   { warn: 'spell-charge', boom: ['big-explosion', 'fire-ring'] },
  stormward: { warn: 'charge-up', boom: ['lightning-strike', 'thunderclap'] },
  rift:      { warn: 'rune-circle', boom: ['implosion', 'star-fall'] },
};
// a few spots along a pattern's shape, for effects to stand on
function sigSpots(g, n) {
  const out = [];
  if (g.shape === 'line') for (let k = 0; k < n; k++) { const u = (k + .5) / n * g.len; out.push([g.x + Math.cos(g.a) * u, g.y + Math.sin(g.a) * u]); }
  else if (g.shape === 'cone') for (let k = 0; k < n; k++) { const u = g.len * (.35 + .55 * (k % 2)), b = g.a + (k / Math.max(1, n - 1) - .5) * g.arc * .8; out.push([g.x + Math.cos(b) * u, g.y + Math.sin(b) * u]); }
  else if (g.shape === 'donut') for (let k = 0; k < n; k++) { const b = k / n * 6.283, r = (g.r0 + g.r1) / 2; out.push([g.x + Math.cos(b) * r, g.y + Math.sin(b) * r]); }
  else if (g.shape === 'inverse') { out.push([g.x, g.y]); for (const q of g.safe || []) out.push([q.x, q.y]); }
  else { out.push([g.x, g.y]); if (g.r1 > 2.5) for (let k = 0; k < n - 1; k++) { const b = k / (n - 1) * 6.283; out.push([g.x + Math.cos(b) * g.r1 * .6, g.y + Math.sin(b) * g.r1 * .6]); } }
  return out;
}
// 보스 패턴 이펙트 크기: no bigger than the patch of ground the pattern covers, and never huge
function sigFxR(g) { const r = g.shape === 'line' ? (g.w || .6) * 1.6 : g.shape === 'cone' ? g.len * .22 : g.shape === 'donut' ? (g.r1 - g.r0) * .45 : (g.r1 || 1.5) * .6; return clamp(r, .6, 1.6); }
function sigWarnFx(g) {
  const f = g.fx || SIG_FX[g.who]; if (!f) return;
  const [x, y] = sigSpots(g, 1)[0];
  if (g.shape === 'inverse') { for (const q of g.safe || []) pfx('halo', q.x, q.y, { life: g.T, r: q.r || 1.2, light: .9 }); pfx(f.warn, g.x, g.y, { life: g.T, r: 1.6 }); return; }
  pfx(f.warn, x, y, { life: g.T, r: sigFxR(g) * .8, light: .6 });
}
function sigBoomFx(g) {
  const f = g.fx || SIG_FX[g.who]; if (!f) return;
  const n = g.shape === 'line' ? (g.len > 10 ? 2 : 1) : g.shape === 'donut' ? 5 : g.shape === 'cone' ? 3 : g.r1 > 2.5 ? 4 : 1;
  sigSpots(g, n).forEach(([x, y], i) => pfx(f.boom[i % f.boom.length], x, y, { r: sigFxR(g), delay: i * .04, light: .85, ...(f.boom[i % f.boom.length] === 'scythe-reap' || f.boom[i % f.boom.length] === 'heavy-cleave' ? screenDir(x, y, g.a || 0) : {}) }));
}
function bossSignature(e, dt) {
  const p = G.player, id = e.bossId || e.kind || 'ordun', frac = e.hp / e.maxHp;
  if (Math.hypot(p.x - e.x, p.y - e.y) > 16) return;
  e.sigCd = (e.sigCd == null ? 5 : e.sigCd) - dt;
  if (e.sigCd > 0) return;
  e.sigCd = frac < .5 ? 7.5 : 10;
  const a = Math.atan2(p.y - e.y, p.x - e.x), C1 = ELEM_C;
  if (id === 'ordun') sigAdd(e, { shape: 'donut', x: p.x, y: p.y, r0: 1.4, r1: 4.6, T: 1.6, col: [255, 170, 70], mul: 2.6, roots: true });
  else if (id === 'keeper') { for (let k = 0; k < 4; k++) sigAdd(e, { shape: 'line', x: p.x - Math.cos(k * 1.571) * 6, y: p.y - Math.sin(k * 1.571) * 6, a: k * 1.571, len: 12, w: .75, T: 1.3, col: [255, 230, 150] });
    for (let k = 0; k < 4; k++) sigAdd(e, { shape: 'line', x: p.x - Math.cos(k * 1.571 + .785) * 6, y: p.y - Math.sin(k * 1.571 + .785) * 6, a: k * 1.571 + .785, len: 12, w: .75, T: 2.2, col: [255, 230, 150] }); }
  else if (id === 'queen') for (let k = 0; k < 3; k++) sigAdd(e, { shape: 'line', x: e.x, y: e.y, a: a + (k - 1) * .5, len: 11, w: .85, T: 1.05 + k * .35, col: [236, 164, 92], mul: 2.4, rocks: true });   // 두르감: three blows, three lines of rock
  else if (id === 'redback') { const c = Math.cos(a + 1.571), s2 = Math.sin(a + 1.571);
    for (let k = -3; k <= 3; k++) sigAdd(e, { shape: 'line', x: e.x + c * k * 1.9, y: e.y + s2 * k * 1.9, a, len: 13, w: .55, T: 1.2 + (k & 1) * .7, col: [190, 255, 90] }); }
  else if (id === 'frost') for (let k = 0; k < 3; k++) sigAdd(e, { shape: k ? 'donut' : 'circle', x: e.x, y: e.y, r0: k * 3, r1: k * 3 + 3, T: 1.2 + k * .55, col: C1.cold, el: 'cold' });
  else if (id === 'lord') { sigAdd(e, { shape: 'cone', x: e.x, y: e.y, a, arc: 2, len: 7, T: 1.3, col: [255, 240, 200], mul: 3 }); sigAdd(e, { shape: 'cone', x: e.x, y: e.y, a: a + Math.PI, arc: 2, len: 7, T: 2.1, col: [255, 240, 200], mul: 3 }); }
  else if (id === 'ashlord') sigAdd(e, { shape: 'circle', x: p.x, y: p.y, r1: 3.3, T: 2, col: C1.fire, el: 'fire', mul: 3.4, meteor: true });
  else if (id === 'stormward') { const d = Math.hypot(p.x - e.x, p.y - e.y);
    for (let k = 1; k <= 7; k++) { const u = k / 7 * (d + 3); sigAdd(e, { shape: 'circle', x: e.x + Math.cos(a) * u, y: e.y + Math.sin(a) * u, r1: 1.4, T: .9 + k * .14, col: C1.light, el: 'light', mul: 2, bolt: true }); } }
  else if (id === 'rift') { const safe = [];
    for (let k = 0; k < 3; k++) { const b = Math.random() * 6.283, d = 2.5 + Math.random() * 4; safe.push({ x: e.x + Math.cos(b) * d, y: e.y + Math.sin(b) * d, r: 1.3 }); }
    sigAdd(e, { shape: 'inverse', x: e.x, y: e.y, r1: 9, safe, T: 2.4, col: [200, 160, 255], mul: 3.2 }); }
  else return;
  toast(`${bossOf(e).name}<small>${SIG_INFO[id] || ''}</small>`, 1.8); sound('sig_warn');
}
function updateSigs(dt) {
  if (!G.sigs || !G.sigs.length) return;
  const p = G.player;
  for (const g of G.sigs) {
    g.t += dt;
    if (g.who === 'ashlord' && g.meteor && !g.pre && g.t >= g.T - .62) { g.pre = true; pfx('meteor', g.x, g.y, { r: 1.8, light: .9 }); }
    if (g.done || g.t < g.T) continue;
    g.done = true; sigBoomFx(g);
    const col = g.col, cx = g.shape === 'line' ? g.x + Math.cos(g.a) * g.len / 2 : g.shape === 'cone' ? g.x + Math.cos(g.a) * g.len * .5 : g.x,
      cy = g.shape === 'line' ? g.y + Math.sin(g.a) * g.len / 2 : g.shape === 'cone' ? g.y + Math.sin(g.a) * g.len * .5 : g.y;
    shock(cx, cy, { r: g.r1 || g.len * .5 || 2, col, n: 8, slam: !!(g.meteor || g.roots || g.rocks || g.shape === 'inverse') });
    G.shake = Math.max(G.shake, g.roots || g.meteor ? .75 : g.shape === 'inverse' ? .45 : .18);   // 지진 같은 기술은 화면을 크게 흔들어요 sound(g.bolt ? 'thunder' : 'sig_boom', g.meteor || g.shape === 'inverse' ? 1 : .6);
    if (g.bolt) G.zaps.push({ a: [g.x + .4, g.y - 6], b: [g.x, g.y], t: .16, col: [255, 255, 255] });
    if (g.meteor) for (let k = 0; k < 5; k++) { const b = k / 5 * 6.283; G.flames.push({ x: g.x + Math.cos(b) * 1.8, y: g.y + Math.sin(b) * 1.8, r: .9, t: 3, T: 3, lvl: g.lvl, tick: 0, src: 'boss' }); }
    if (g.rocks) { const n0 = G.spikes.length; bruteSlabs(g.x, g.y, g.a, Math.round(g.len / .85), .85); if (g.who === 'rift') tintSlabs(n0, RIFT_SLAB); dustRing(g.x + Math.cos(g.a) * 1.5, g.y + Math.sin(g.a) * 1.5, 10, 1.4); }
    if (g.roots) for (let k = 0; k < 20; k++) { const b = k / 20 * 6.283; G.spikes.push({ x: g.x + Math.cos(b) * 3, y: g.y + Math.sin(b) * 3, a: b, t: -k * .01 }); }
    if (g.meteor || g.shape === 'inverse') G.flash = Math.max(G.flash || 0, .3);
    for (const e of G.enemies) if (e.type !== 'boss' && sigInside(g, e.x, e.y)) envHit(e, .45, g.col, '보스 공격에 졸개들이 휘말렸어요!');
    if (p.roll <= 0 && sigInside(g, p.x, p.y)) { hurtPlayer(hitDamage(g.lvl) * g.mul, cx, cy, g.lvl, true, 'boss'); if (g.el === 'cold') p.chill = 2; }
  }
  G.sigs = G.sigs.filter(g => g.t < g.T + .35);
}
const SIG_Z = .16;   // above the shrine's raised floor
function drawSigs() {
  if (!G.sigs || !G.sigs.length) return;
  for (const g of G.sigs) {
    const k = clamp(g.t / g.T, 0, 1), fill = [], edge = [], hot = [];
    let x0, x1, y0, y1;
    if (g.shape === 'line') { const ex = g.x + Math.cos(g.a) * g.len, ey = g.y + Math.sin(g.a) * g.len; x0 = Math.min(g.x, ex) - g.w; x1 = Math.max(g.x, ex) + g.w; y0 = Math.min(g.y, ey) - g.w; y1 = Math.max(g.y, ey) + g.w; }
    else { const r = g.r1 || g.len; x0 = g.x - r; x1 = g.x + r; y0 = g.y - r; y1 = g.y + r; }
    const st = .22, blink = k > .75 && Math.floor(G.time * 18) % 2;
    if (g.done) {   // the blow: a white frame, then the shape dissolving through the dither
      const u = (g.t - g.T) / .35;
      for (let x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) if (sigInside(g, x, y)) { const q = project(x, y, SIG_Z); if (bayerAt(q.sx | 0, q.sy | 0) > u) (u < .25 ? hot : fill).push([q.sx | 0, q.sy | 0]); }
      drawDots(hot, rgb(255, 255, 255)); drawDots(fill, rgb(...g.col)); continue;
    }
    for (let x = x0; x <= x1; x += st) for (let y = y0; y <= y1; y += st) {
      if (!sigInside(g, x, y)) continue;
      const q = project(x, y, SIG_Z), ix = q.sx | 0, iy = q.sy | 0;
      const isEdge = !sigInside(g, x + st, y) || !sigInside(g, x - st, y) || !sigInside(g, x, y + st) || !sigInside(g, x, y - st);
      if (isEdge) (blink ? hot : edge).push([ix, iy]);
      else if (bayerAt(ix, iy) < .22 + k * .5) fill.push([ix, iy]);
    }
    if (g.shape === 'inverse') for (const q0 of g.safe) for (let b = 0; b < 6.283; b += .12) { const q = project(q0.x + Math.cos(b) * q0.r, q0.y + Math.sin(b) * q0.r, SIG_Z); hot.push([q.sx | 0, q.sy | 0]); }
    const dark = g.col.map(c => c * .75);
    drawDots(fill, rgb(...dark)); drawDots(edge, rgb(...g.col)); drawDots(hot, rgb(255, 255, 255));
    if (g.meteor && k > .55) { const z = (1 - (k - .55) / .45) * 12; sphere(g.x + z * .3, g.y - z * .3, z + .4, .7, [70, 40, 30], 'rough'); sphere(g.x + z * .3 - .2, g.y - z * .3 + .2, z + .3, .35, [255, 160, 60], 'solid'); }
  }
}
// 틈을 지키는 것: four stages by health, each adding the tricks of earlier bosses on top of the root giant's slam and roots
const RIFT_STAGE = [
  { at: 1, name: '1단계 · 뿌리와 서리', pool: ['ice', 'ice'] },
  { at: .75, name: '2단계 · 늪과 등딱지', pool: ['cleave', 'dash', 'ice', 'cleave'] },
  { at: .5, name: '3단계 · 성채와 화산', pool: ['shield', 'lava', 'dash', 'leap'] },
  { at: .25, name: '마지막 단계 · 폭풍', pool: ['pads', 'lava', 'shield', 'cleave', 'leap', 'dash', 'ice'] },
];
function riftSpecial(e, dt, dx, dy, dist) {
  const p = G.player, frac = e.hp / e.maxHp;
  let st = 0; for (let k = 0; k < RIFT_STAGE.length; k++) if (frac <= RIFT_STAGE[k].at) st = k;
  if ((e.stage || 0) !== st) {   // a new stage: the crack flares, everything stops for a beat
    e.stage = st; e.rs = null; e.jz = 0; e.riftCd = 2.2;
    toast(`틈을 지키는 것<small>${RIFT_STAGE[st].name}</small>`, 2.4); sound('boss_in');
    G.hitstop = .25; G.shake = .6;
    for (let k = 0; k < 3; k++) later(k * .12, () => G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 4 + k * 2, col: [ELEM_C.fire, ELEM_C.cold, ELEM_C.light][k], T: .5 }));
  }
  if (e.riftShield > 0) e.riftShield -= dt;
  if (e.rs) {   // a special in progress
    const r = e.rs; r.t -= dt;
    if (r.k === 'leap') {   // 두르감: it heaves itself up and comes down on the red ring, rock bursting up round where it lands
      const u = clamp(1 - r.t / r.T, 0, 1), m = u * u * (3 - 2 * u);
      e.x = lerp(r.sx, r.lx, m); e.y = lerp(r.sy, r.ly, m); e.jz = Math.sin(u * Math.PI) * 3.2 + (u < .2 ? -u * 2 : 0);
      if (Math.random() < .5) G.sparks.push({ x: e.x + (Math.random() - .5) * 2, y: e.y + (Math.random() - .5) * 2, z: 2 + e.jz, vx: 0, vy: 0, vz: -1.5, t: 0, life: .4, color: [200, 170, 255], small: true });
      if (r.t <= 0) { e.jz = 0; e.rs = null; const n0 = G.spikes.length; bruteLandRocks(e); tintSlabs(n0, RIFT_SLAB); dustRing(e.x, e.y, 18, 2.4); sound('heavy'); G.shake = Math.max(G.shake, .6); }
      return true;
    }
    if (r.k === 'dash') {   // 붉은등: it curls up and rolls straight through where you stood
      if (r.ph === 0) { if (r.t <= 0) { r.ph = 1; r.t = .55; sound('heavy'); } return true; }
      e.x += r.dx * 13 * dt; e.y += r.dy * 13 * dt;
      if (!canStand(e.x, e.y, 1)) { e.x -= r.dx * 13 * dt; e.y -= r.dy * 13 * dt; r.t = 0; G.shake = .4; }
      if (!r.hit && Math.hypot(p.x - e.x, p.y - e.y) < e.r + .5 && p.roll <= 0) { r.hit = true; hurtPlayer(hitDamage(e.lvl) * 2.4, e.x, e.y, e.lvl, true, 'boss'); }
      if (Math.random() < .6) dustRing(e.x, e.y, 2, .2, [150, 130, 220]);
      if (r.t <= 0) e.rs = null;
      return true;
    }
    if (r.t <= 0) e.rs = null;
    return true;
  }
  e.riftCd = (e.riftCd == null ? 3 : e.riftCd) - dt;
  if (e.riftCd > 0 || G.over || e.state !== 'chase') return false;
  const pool = RIFT_STAGE[e.stage || 0].pool, k = pool[Math.floor(Math.random() * pool.length)];
  e.riftCd = st >= 3 ? 3.2 : 4.5;
  if (k === 'ice') return false;   // the normal pattern rolls the icicles itself
  if (k === 'cleave') {   // 두르감의 대지 가르기: three lines of rock split out toward you, all at once; stand between them
    const a = Math.atan2(dy, dx); e.yaw = a;
    for (let q = -1; q <= 1; q++) sigAdd(e, { shape: 'line', x: e.x, y: e.y, a: a + q * .42, len: 11, w: .8, T: 1.1, col: [236, 164, 92], mul: 2.2, rocks: true });
    setStatus('땅이 세 갈래로 갈라진다 · 줄 사이로!'); return false;
  }
  if (k === 'leap') {
    let lx = p.x, ly = p.y; if (!canStand(lx, ly, .8)) { lx = lerp(e.x, p.x, .5); ly = lerp(e.y, p.y, .5); }
    const T = 1.25; e.rs = { k, t: T, T, sx: e.x, sy: e.y, lx, ly };
    sigAdd(e, { shape: 'circle', x: lx, y: ly, r1: 3.2, T, col: [255, 96, 84], mul: 2.6 });
    sound('growl'); setStatus('틈이 뛰어오른다 · 빨간 고리 밖으로!'); return true;
  }
  if (k === 'dash') { const d = Math.hypot(dx, dy) || 1; e.rs = { k, t: .7, ph: 0, dx: dx / d, dy: dy / d }; e.yaw = Math.atan2(dy, dx); G.zaps.push({ a: [e.x, e.y], b: [e.x + dx / d * 7, e.y + dy / d * 7], t: .7, col: [255, 120, 140] }); return true; }
  if (k === 'shield') { e.riftShield = 3.5; setStatus('별빛 방패! 3.5초 동안 피해를 거의 안 받아요'); G.fx.push({ type: 'aura', x: e.x, y: e.y, t0: G.time, col: [255, 220, 110] }); return false; }
  if (k === 'lava') {
    const a = Math.random() * 3.14, ca = Math.cos(a), sa = Math.sin(a);
    for (let q = -5; q <= 5; q++) { const x = p.x + ca * q * 1.3, y = p.y + sa * q * 1.3; if (canStand(x, y, .2)) G.bombs.push({ x, y, t: .9 + Math.abs(q) * .06, T: .9 + Math.abs(q) * .06, lvl: e.lvl, src: 'boss' }); }
    setStatus('바닥이 불타오른다!'); return false;
  }
  if (k === 'pads') {
    const safe = Math.floor(Math.random() * 3); G.icicles = G.icicles || [];
    for (let q = 0; q < 3; q++) { const a = q / 3 * 6.283 + G.time; if (q !== safe) G.icicles.push({ x: p.x + Math.cos(a) * 2.4, y: p.y + Math.sin(a) * 2.4, t: 0, T: 1.4, lvl: e.lvl, el: 'light', r: 2.2 }); }
    G.icicles.push({ x: p.x, y: p.y, t: 0, T: 1.4, lvl: e.lvl, el: 'light', r: 1.3 });
    setStatus('번개가 떨어진다 · 빛나지 않는 곳으로!'); return false;
  }
  return false;
}
function updateBoss(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.kind === 'brute') return updateBrute(e, dt, dx, dy, dist, spd);
  if (e.kind === 'rift') for (const s of G.spikes) if (e.rs) s.t += dt;   // 특수 공격 동안에도 솟은 바위는 가라앉아요
  if (e.kind === 'rift' && e.awake && riftSpecial(e, dt, dx, dy, dist)) return;
  if (e.kind === 'ashlord' && e.awake && !G.over) {   // 재의 군주: rows of floor tiles turn to lava one after another
    e.lavaCd = (e.lavaCd == null ? 4 : e.lavaCd) - dt;
    if (e.lavaCd <= 0) {
      e.lavaCd = e.hp / e.maxHp < .5 ? 5 : 7;
      const a = Math.random() * 3.14, ca = Math.cos(a), sa = Math.sin(a), off = (Math.random() - .5) * 2;
      for (let k = -5; k <= 5; k++) { const x = p.x + ca * k * 1.3 - sa * off, y = p.y + sa * k * 1.3 + ca * off; if (canStand(x, y, .2)) G.bombs.push({ x, y, t: .9 + Math.abs(k) * .06, T: .9 + Math.abs(k) * .06, lvl: e.lvl, src: 'boss' }); }
      setStatus('바닥이 용암으로 바뀐다!');
    }
  }
  for (const s of G.spikes) s.t += dt;
  if (e.state === 'chase') {
    e.cd -= dt;
    const turn = angDiff(Math.atan2(dy, dx), e.yaw);
    e.yaw += clamp(turn, -2.2 * dt, 2.2 * dt);
    if (dist > 2.6) { e.x += Math.cos(e.yaw) * 1.25 * spd * dt; e.y += Math.sin(e.yaw) * 1.25 * spd * dt; }
    const frac = e.hp / e.maxHp;
    if (e.phase < 2 && frac < (e.phase === 0 ? .66 : .33)) { e.phase++; e.state = 'summonW'; e.t = .9; sound('growl'); return; }
    if (e.cd <= 0 && !G.over) {
      if ((e.kind === 'frost' || e.kind === 'rift' || e.kind === 'ashlord') && Math.random() < (e.kind === 'frost' ? .35 : .3)) {   // 이스베른: icicles fall where you stand and round you
        e.state = 'iceW'; e.t = .5;
        G.icicles = G.icicles || [];
        const n = frac < .5 ? 7 : 5;
        for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = k === 0 ? 0 : 1.6 + Math.random() * 2.4; G.icicles.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, t: 0, T: 1.1 + k * .08, lvl: e.lvl, el: e.kind === 'ashlord' ? 'fire' : e.kind === 'rift' ? ['fire', 'cold', 'light'][k % 3] : 'cold' }); }
      }
      else if (dist < SLAM_R + .4 && Math.random() < .65) { e.state = 'slamW'; e.t = .95; }
      else if (dist < 11) {
        e.state = 'rootW'; e.t = 1.05;
        const a = Math.atan2(dy, dx), n = frac < .5 ? 5 : 3, spread = frac < .5 ? .32 : .42;
        e.lines = Array.from({ length: n }, (_, k) => a + (k - (n - 1) / 2) * spread);
      }
      if (e.state !== 'chase') sound('growl');
    }
  } else if (e.state === 'iceW') {
    if (e.t <= 0) { e.state = 'rec'; e.t = .4; e.cd = 1.6 + Math.random(); }
  } else if (e.state === 'slamW') {
    if (e.t <= 0) {
      e.state = 'rec'; e.t = .8; e.cd = 1.2 + Math.random() * .8;
      G.shake = Math.max(G.shake, .35); sound('thud');
      burst(e.x, e.y, .2, 30, e.kind === 'frost' ? [220, 236, 250] : DIRT);
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; G.spikes.push({ x: e.x + Math.cos(a) * SLAM_R * .8, y: e.y + Math.sin(a) * SLAM_R * .8, a, t: 0, small: true }); }
      if (Math.hypot(p.x - e.x, p.y - e.y) < SLAM_R && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 3.5, e.x, e.y, e.lvl, true);
    }
  } else if (e.state === 'rootW') {
    if (e.t <= 0) {
      e.state = 'rec'; e.t = .6; e.cd = 1.4 + Math.random();
      sound('thud'); G.shake = Math.max(G.shake, .2);
      let hit = false;
      for (const a of e.lines) {
        const ca = Math.cos(a), sa = Math.sin(a);
        for (let d = 1.4; d < ROOT_LEN; d += .7) G.spikes.push({ x: e.x + ca * d, y: e.y + sa * d, a, t: -d * .03 });
        const along = (p.x - e.x) * ca + (p.y - e.y) * sa, across = Math.abs(-(p.x - e.x) * sa + (p.y - e.y) * ca);
        if (along > 1 && along < ROOT_LEN && across < ROOT_W) hit = true;
      }
      if (hit && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 2.6, e.x, e.y, e.lvl, true);
    }
  } else if (e.state === 'summonW') {
    if (e.t <= 0) {
      e.state = 'rec'; e.t = .5; e.cd = 1;
      for (let k = 0; k < 3; k++) {
        const a = k / 3 * 6.283 + Math.random(), x = e.x + Math.cos(a) * 3, y = e.y + Math.sin(a) * 3;
        if (!canStand(x, y, .6)) continue;
        spawnEnemy(e.kind === 'frost' ? 'wolf' : e.kind === 'ashlord' ? 'slime' : e.kind === 'rift' ? ['mote', 'mirror', 'shard'][k % 3] : 'horn', x, y, Math.max(1, e.lvl - 1));
        const m = G.enemies[G.enemies.length - 1]; m.awake = true; m.state = 'spawn'; m.t = .7;
        burst(x, y, .3, 12, MOSS);
      }
      setStatus(e.kind === 'ashlord' ? '재의 군주가 용암 슬라임을 불러냈다!' : e.kind === 'rift' ? '틈에서 별빛 것들이 쏟아진다!' : e.kind === 'frost' ? '이스베른이 서리 늑대를 불러냈다!' : '오르둔이 이끼뿔을 불러냈다!');
    }
  } else if (e.state === 'rec') {
    if (e.t <= 0) e.state = 'chase';
  }
}
// 등대지기 망령 하르벤: floats, never hurries. Sweeps the lantern beam round, raises black water under you,
// slips through the fog to your side and bursts into a ring of orbs. Calls the marsh to help at 2/3 and 1/3.
const BEAM_LEN = 10, BEAM_W = .85, BEAM_ARC = 2.3, DROWN_R = 1.35, NOVA_N = 14;
function updateKeeper(e, dt, dx, dy, dist, spd) {
  if (e.bossId === 'stormward' && e.awake && !G.over) {   // 번개빛 수호자: three rings on the floor, lightning falls on two of them
    if (!e.pads) e.pads = [0, 1, 2].map(k => { const a = k / 3 * 6.283 + .5; return { x: e.hx + Math.cos(a) * 4.2, y: e.hy + Math.sin(a) * 4.2 }; });
    e.padCd = (e.padCd == null ? 3 : e.padCd) - dt;
    if (e.padCd <= 0) {
      e.padCd = e.hp / e.maxHp < .5 ? 4.5 : 6;
      const safe = Math.floor(Math.random() * 3);
      G.icicles = G.icicles || [];
      e.pads.forEach((q, k) => { if (k !== safe) G.icicles.push({ x: q.x, y: q.y, t: 0, T: 1.5, lvl: e.lvl, el: 'light', r: 2.3 }); });
      e.safePad = safe; setStatus('번개가 떨어질 발판이 빛난다 · 빛나지 않는 발판으로!');
    }
  }
  const p = G.player, frac = e.hp / e.maxHp;
  if (e.state === 'chase') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2 * dt, 2 * dt);
    if (dist > 4.5) { e.x += Math.cos(e.yaw) * 1.4 * spd * dt; e.y += Math.sin(e.yaw) * 1.4 * spd * dt; }
    else if (dist < 2.5) { e.x -= Math.cos(e.yaw) * .9 * spd * dt; e.y -= Math.sin(e.yaw) * .9 * spd * dt; }
    if (e.phase < 2 && frac < (e.phase === 0 ? .66 : .33)) { e.phase++; e.state = 'summonW'; e.t = 1; sound('hum'); return; }
    if (e.cd <= 0 && !G.over) {
      const r = Math.random(), last = e.lastMove;
      let mv = dist < 6 && r < .45 ? 'sweep' : r < .75 ? 'drown' : 'blink';
      if (mv === last) mv = mv === 'sweep' ? 'drown' : mv === 'drown' ? 'blink' : 'sweep';
      e.lastMove = mv;
      if (mv === 'sweep') {
        const a = Math.atan2(dy, dx), dir = Math.random() < .5 ? 1 : -1;
        e.state = 'sweepW'; e.t = 1; e.a0 = a - dir * BEAM_ARC / 2; e.a1 = a + dir * BEAM_ARC / 2; e.yaw = a;
      } else if (mv === 'drown') {
        const n = frac < .5 ? 7 : 5;
        e.state = 'drownW'; e.t = 1.05;
        e.pools = [{ x: p.x, y: p.y }];
        for (let k = 1, tries = 0; k < n && tries < 60; tries++) {
          const a = Math.random() * 6.283, d = 1.8 + Math.random() * 3, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
          if (blockedBy(x, y) > 0 || e.pools.some(q => Math.hypot(q.x - x, q.y - y) < DROWN_R * 1.6)) continue;
          e.pools.push({ x, y }); k++;
        }
      } else {
        e.state = 'blinkW'; e.t = .55;
        for (let k = 0; k < 30; k++) {
          const a = Math.random() * 6.283, d = 2.6 + Math.random() * 1.2, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
          if (canStand(x, y, 1.2)) { e.bx = x; e.by = y; break; }
        }
        if (e.bx == null) { e.bx = e.x; e.by = e.y; }
      }
      sound('hum');
    }
  } else if (e.state === 'sweepW') {
    if (e.t <= 0) { e.state = 'sweep'; e.T = 1.15; e.t = e.T; e.hitPlayer = false; sound('orb'); }
  } else if (e.state === 'sweep') {
    const k = 1 - clamp(e.t / e.T, 0, 1), a = lerp(e.a0, e.a1, ease(k)), ca = Math.cos(a), sa = Math.sin(a);
    e.yaw = a; e.beam = a;
    const along = (p.x - e.x) * ca + (p.y - e.y) * sa, across = Math.abs(-(p.x - e.x) * sa + (p.y - e.y) * ca);
    if (!e.hitPlayer && along > .6 && along < BEAM_LEN && across < BEAM_W && p.roll <= 0) { e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * 2.4, e.x, e.y, e.lvl, true); }
    if (e.t <= 0) { e.state = 'rec'; e.t = .7; e.cd = 1.2 + Math.random() * .8; e.beam = null; }
  } else if (e.state === 'drownW') {
    if (e.t <= 0) {
      let hit = false;
      for (const q of e.pools) {
        if (Math.hypot(p.x - q.x, p.y - q.y) < DROWN_R) hit = true;
        G.clouds.push({ x: q.x, y: q.y, r: DROWN_R, t: 2.4, col: rgb(120, 170, 150) });
        for (let n = 0; n < 7; n++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2; G.sparks.push({ x: q.x, y: q.y, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 4, t: 0, life: .5, color: n % 2 ? MURK[2] : MURK[3], small: n % 3 === 0 }); }
      }
      if (hit && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 2.2, p.x + .1, p.y + .1, e.lvl, true);
      sound('splat'); G.shake = Math.max(G.shake, .15);
      e.state = 'rec'; e.t = .6; e.cd = 1.3 + Math.random() * .8; e.pools = null;
    }
  } else if (e.state === 'blinkW') {
    if (e.t <= 0) {
      burst(e.x, e.y, 1.6, 14, WISP);
      e.x = e.bx; e.y = e.by; e.bx = null; e.vx = e.vy = 0;
      burst(e.x, e.y, 1.6, 14, WISP);
      e.state = 'novaW'; e.t = .7; e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
    }
  } else if (e.state === 'novaW') {
    if (e.t <= 0) {
      const n = frac < .5 ? NOVA_N + 4 : NOVA_N, off = Math.random();
      for (let k = 0; k < n; k++) { const a = (k + off) / n * 6.283; G.orbs.push({ x: e.x + Math.cos(a) * .9, y: e.y + Math.sin(a) * .9, dx: Math.cos(a), dy: Math.sin(a), t: 0, lvl: e.lvl }); }
      sound('orb'); G.shake = Math.max(G.shake, .12);
      e.state = 'rec'; e.t = .8; e.cd = 1.4 + Math.random() * .6;
    }
  } else if (e.state === 'summonW') {
    if (e.t <= 0) {
      e.state = 'rec'; e.t = .5; e.cd = 1;
      ['wisp', 'wisp', 'toad'].forEach((type, k) => {
        const a = k / 3 * 6.283 + Math.random(), x = e.x + Math.cos(a) * 3.2, y = e.y + Math.sin(a) * 3.2;
        if (!canStand(x, y, .6)) return;
        spawnEnemy(type, x, y, Math.max(1, e.lvl - 1));
        const m = G.enemies[G.enemies.length - 1]; m.awake = true; m.state = 'spawn'; m.t = .7;
        burst(x, y, .5, 12, WISP);
      });
      setStatus('하르벤이 늪의 것들을 불러냈다!');
    }
  } else if (e.state === 'rec') {
    if (e.t <= 0) e.state = 'chase';
  }
}
// 네 발 짐승(이끼뿔·큰뿔·여우·늑대): 박쥐만큼 빠르게 쫓아온다. 같은 움직임을 빌려 쓰는 갑옷·갑충·별 조각·거울 그림자는 그대로
const isBeast = e => !e.alias && (e.type === 'horn' || e.type === 'fox' || (e.type === 'elite' && !isToad(e) && !isBeetle(e)));
function updateHorn(e, dt, dx, dy, dist, spd) {
  const elite = e.type === 'elite', p = G.player, run = isBeast(e) ? (elite ? 3.4 : 4) : (elite ? 1.5 : 1.8);
  if (e.state === 'chase') {
    e.cd -= dt;
    const turn = angDiff(Math.atan2(dy, dx), e.yaw);
    e.yaw += clamp(turn, -4 * dt, 4 * dt);
    if (dist > 1.4 + (elite ? .3 : 0)) { e.x += Math.cos(e.yaw) * run * spd * dt; e.y += Math.sin(e.yaw) * run * spd * dt; }
    if (e.cd <= 0 && dist < 6.5 && !G.over) {
      e.state = 'windup'; e.t = elite ? .75 : .65; e.charges = elite ? 2 : 1;
      e.yaw = Math.atan2(dy, dx); e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw);
      sound('growl');
    }
  } else if (e.state === 'windup') {
    if (e.t <= 0) { e.state = 'charge'; e.t = .42; e.hitPlayer = false; }
  } else if (e.state === 'charge') {
    e.x += e.dx * 12 * spd * dt; e.y += e.dy * 12 * spd * dt;
    if (Math.random() < .6) G.sparks.push({ x: e.x, y: e.y, z: .05, vx: -e.dx * 2 + (Math.random() - .5) * 2, vy: -e.dy * 2 + (Math.random() - .5) * 2, vz: 1.5, t: 0, life: .3, color: DIRT });
    if (!e.hitPlayer && dist < e.r + .6 && p.roll <= 0) { e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * 3 * (elite ? 1.5 : 1), e.x, e.y, e.lvl, true); }
    const wall = e.bonk;
    if (e.t <= 0 || wall) {
      if (wall) { G.shake = Math.max(G.shake, .08); sound('thud'); }
      if (e.charges > 1 && !G.over) {
        // big horn: turn and charge again right away
        e.charges--; e.state = 'windup'; e.t = .4;
        e.yaw = Math.atan2(p.y - e.y, p.x - e.x); e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw);
      } else { e.state = 'stun'; e.t = .8; e.cd = 1.4 + Math.random() * 1.2; }
    }
  } else if (e.state === 'stun') {
    if (e.t <= 0) e.state = 'chase';
  }
}
/* ---------- 가시덤불 여우: forest pack hunters that surround you and dart in to bite ---------- */
const FOX_C = [214, 118, 58], FOX_DARK = [150, 74, 40], FOX_BELLY = [240, 214, 176], FOX_THORN = [96, 70, 48];
const FOX_RING = 2.7;
function updateFox(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  e.stride = (e.stride || 0) + dt * 13;
  if (e.hasteT > 0) { e.hasteT -= dt; spd *= 1.4; }
  if (e.frost && e.state === 'chase' && (e.howlCd = (e.howlCd == null ? 3 + Math.random() * 4 : e.howlCd) - dt) <= 0 && dist < 9 && !G.over) {
    e.state = 'howl'; e.t = .8; e.howlCd = 9 + Math.random() * 4; sound('growl');
  }
  if (e.state === 'howl') {   // 서리 늑대: head up, a cold ring, and the whole pack runs faster for four seconds
    if (e.t <= 0) {
      e.state = 'chase';
      for (const o of G.enemies) if (o.type === 'fox' && alive(o) && Math.hypot(o.x - e.x, o.y - e.y) < 9) o.hasteT = 4;
      G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 3.2, col: ELEM_C.cold, T: .5 });
      glint(e.x, e.y, 1.1, '#e6f4ff', true);
    }
    return;
  }
  if (e.state === 'chase') {   // run to a spot on a ring around the player; each fox keeps its own side of the ring
    e.cd -= dt;
    const pack = G.enemies.filter(o => o.type === 'fox' && alive(o) && o.awake), i = pack.indexOf(e), n = Math.max(1, pack.length);
    if (e.ring == null) e.ring = Math.random() * 6.283;
    const slot = (i / n) * 6.283 + G.time * .35 + ((pack[0] && pack[0].ring) || 0);
    const tx = p.x + Math.cos(slot) * FOX_RING, ty = p.y + Math.sin(slot) * FOX_RING, ddx = tx - e.x, ddy = ty - e.y, d = Math.hypot(ddx, ddy) || 1;
    const v = Math.min(d, (isBeast(e) ? (d > 2 ? 5.2 : 3.6) : (d > 2 ? 4.4 : 2.6)) * spd * dt);
    e.x += ddx / d * v; e.y += ddy / d * v;
    e.yaw += clamp(angDiff(d > .6 ? Math.atan2(ddy, ddx) : Math.atan2(dy, dx), e.yaw), -7 * dt, 7 * dt);
    // only one fox bites at a time, so the rest keep you boxed in
    const biting = pack.some(o => o !== e && (o.state === 'crouch' || o.state === 'bite'));
    if (e.cd <= 0 && dist < 4 && !biting && !G.over) { e.state = 'crouch'; e.t = .38; e.yaw = Math.atan2(dy, dx); sound('growl'); }
  } else if (e.state === 'crouch') {   // ears back, low to the ground: the bite is coming
    e.yaw = Math.atan2(dy, dx);
    if (e.t <= 0) { e.state = 'bite'; e.t = .26; e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); e.hitPlayer = false; sound('swish'); }
  } else if (e.state === 'bite') {
    e.x += e.dx * 11 * spd * dt; e.y += e.dy * 11 * spd * dt;
    if (!e.hitPlayer && dist < e.r + .55 && p.roll <= 0) { e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * .8, e.x, e.y, e.lvl, false); }
    if (e.t <= 0 || e.bonk) { e.state = 'back'; e.t = .45; }
  } else if (e.state === 'back') {   // spring back out to the ring
    const bk = isBeast(e) ? 5 : 4; e.x -= e.dx * bk * spd * dt; e.y -= e.dy * bk * spd * dt;
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.6 + Math.random() * 1.4; }
  }
}
function drawFoxMark(e) {
  if (e.state !== 'crouch') return;
  lineMark(e.x, e.y, e.yaw, 2.4, .18, HURT, Math.floor(G.time * 14));
}
function drawFox(e) {
  let z = 0, sq = 1, a = 1;
  if (e.state === 'spawn') z = -(e.t / .7) * .8;
  if (e.state === 'dead') sq = Math.max(.05, Math.min(1, e.t / .35));
  if (e.squash) sq *= 1 - e.squash * .9;
  const crouch = e.state === 'crouch' ? .7 : 1, lunge = e.state === 'bite' ? 1 : 0;
  const fl = e.flash > 0, wf = e.frost, col = fl ? FLASH : wf ? [170, 184, 200] : FOX_C, dark = fl ? FLASH : wf ? [92, 104, 124] : FOX_DARK, belly = fl ? FLASH : wf ? [236, 242, 248] : FOX_BELLY;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const g = e.stride || 0, run = e.state === 'chase' ? 1 : lunge ? .6 : .12;
  // 질주: the back flexes (front up while the hinds push), the whole body bobs twice a stride
  const bob = Math.abs(Math.sin(g)) * .07 * run, pitch = Math.sin(g) * .09 * run;
  const P0 = (f, s2, h) => [e.x + fx * f + sx * s2, e.y + fy * f + sy * s2, z + h * sq * crouch];
  const P = (f, s2, h) => P0(f, s2, h + bob + f * pitch);
  for (const [f, sd, ph, hind] of [[.22, -1, 0, 0], [.22, 1, .55, 0], [-.22, -1, Math.PI, 1], [-.22, 1, Math.PI + .55, 1]])
    quadLeg((a, b, c) => c < .2 ? P0(a, b, c) : P(a, b, c), f + lunge * (f > 0 ? .1 : -.1), sd * .1, .32, g, ph, run, .5, .05, .035, () => dark, 'solid', hind);
  capsule(P(-.25, 0, .38), P(.25, 0, .42), .17 * a, .15 * a, () => col, 'fur');   // a long low body
  capsule(P(-.15, 0, .3), P(.2, 0, .32), .1, .1, () => belly, 'solid');
  // the head, a pointed snout and tall ears
  const H = P(.46 + lunge * .08, 0, .55);
  sphere(...H, .14, col, 'fur');
  capsule(H, P(.68 + lunge * .1, 0, .5 - lunge * .05), .08, .035, () => belly, 'solid');
  sphere(...P(.72 + lunge * .1, 0, .5), .03, EYE, 'solid');
  const earBack = e.state === 'crouch' ? -.12 : -.1 * run;   // 귀를 젖히고 달려요
  for (const side of [-1, 1]) {
    capsule(P(.44, side * .08, .64), P(.4 + earBack, side * .11, .86 + earBack * .5), .05, .015, () => dark, 'solid');
    sphere(...P(.56, side * .06, .6), .025, e.state === 'crouch' && Math.floor(G.time * 14) % 2 ? [255, 90, 60] : [255, 210, 110], 'gloss');
  }
  // bramble thorns along the spine
  for (let k = 0; k < 5; k++) { const f = -.24 + k * .12; capsule(P(f, 0, .54), P(f - .08, (k % 2 ? .05 : -.05), .72), .035, .01, () => fl ? FLASH : FOX_THORN, 'solid'); }
  // a big brush tail with a pale tip, swinging
  const sw = Math.sin(g * .5) * .18 * (1 - run * .5), tl = run * .12;   // running: the tail streams out behind
  capsule(P(-.36, 0, .45), P(-.66 - tl, sw, .58 + Math.sin(g) * .05 * run - tl * .3), .1, .14, () => col, 'fur');
  sphere(...P(-.78 - tl * 1.4, sw * 1.3, .6 - tl * .3), .1, belly, 'fur');
  castShadow(e.x, e.y, z + .5, .35, 1, 0);
}
function updateSpore(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  e.yaw = Math.atan2(dy, dx);
  if (e.state === 'idle') {
    e.cd -= dt;
    // shuffle to keep a middle distance from the player
    const want = dist < 3.5 ? -1 : dist > 6 ? 1 : 0;
    e.x += Math.cos(e.yaw) * .7 * want * spd * dt; e.y += Math.sin(e.yaw) * .7 * want * spd * dt;
    if (e.cd <= 0 && dist < 9 && !G.over) { e.state = 'puff'; e.t = .6; e.tx = p.x; e.ty = p.y; sound('puff'); }
  } else if (e.state === 'puff') {
    if (e.t <= 0) {
      G.lobs.push({ x0: e.x, y0: e.y, x1: e.tx, y1: e.ty, t: 0, T: .9, lvl: e.lvl });
      e.state = 'idle'; e.cd = 3 + Math.random() * 1.4;
    }
  }
}

// 늪 두꺼비 (기획): hops closer, then a tongue shot along a marked line. If it catches you it reels you in.
// Sidestep the line, or roll through it. Hitting it while it takes aim spoils the shot. 안개 두꺼비 (정예) also spits
// a bank of thick fog that hides everything inside it.
const TONGUE = e => e.type === 'elite' ? 7.5 : 6, TONGUE_W = .5;
function startTongue(e, aimT) {
  const p = G.player;
  e.state = 'aim'; e.t = aimT; e.T = aimT;
  e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
  sound('croak');
}
function tongueHits(e, len) {
  const p = G.player, ca = Math.cos(e.yaw), sa = Math.sin(e.yaw);
  const along = (p.x - e.x) * ca + (p.y - e.y) * sa, across = Math.abs(-(p.x - e.x) * sa + (p.y - e.y) * ca);
  return along > 0 && along < len + .3 && across < TONGUE_W + .25 && p.roll <= 0 && p.iframe <= 0;
}
function updateToad(e, dt, dx, dy, dist, spd) {
  const big = e.type === 'elite', p = G.player, L = TONGUE(e);
  if (e.state === 'chase') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -5 * dt, 5 * dt);
    e.hop = (e.hop || 0) + dt * (big ? 1.8 : 2.3);
    if (e.hop % 1 < .45 && dist > 2.2) { const v = (big ? 2.4 : 3) * spd; e.x += Math.cos(e.yaw) * v * dt; e.y += Math.sin(e.yaw) * v * dt; }
    if (e.cd <= 0 && !G.over) {
      if (big && (e.fogCd || 0) <= 0 && dist < 9) { e.state = 'fogW'; e.t = .8; e.fogCd = 9; sound('puff'); }
      else if (dist < L - .3) startTongue(e, big ? .8 : .7);
    }
    e.fogCd = (e.fogCd || 0) - dt;
  } else if (e.state === 'aim') {
    if (e.t <= 0) { e.state = 'tongue'; e.t = .16; e.ext = 0; }
  } else if (e.state === 'tongue') {
    e.ext = clamp(1 - e.t / .16, 0, 1);
    if (e.t <= 0) {
      if (!G.over && tongueHits(e, L)) {
        e.state = 'reel'; e.t = .4; e.grab = true;
        p.pull = .4; p.puller = e; p.goto = null;
        hurtPlayer(hitDamage(e.lvl) * (big ? 1.6 : 1.2), e.x, e.y, e.lvl, false, big ? 'elite' : 'normal');
        p.vx = p.vy = 0; p.iframe = Math.max(p.iframe, .45);
      } else { e.state = 'reel'; e.t = .3; e.grab = false; }
    }
  } else if (e.state === 'reel') {
    e.ext = clamp(e.t / (e.grab ? .4 : .3), 0, 1);
    if (e.grab && p.puller === e) e.ext = clamp(Math.hypot(p.x - e.x, p.y - e.y) / L, 0, 1);
    if (e.t <= 0) { e.state = 'rest'; e.t = big ? 1 : .85; e.cd = 1.8 + Math.random() * 1.2; e.ext = 0; }
  } else if (e.state === 'fogW') {
    if (e.t <= 0) {
      G.mists.push({ x: e.x, y: e.y, r: 4.6, t: 6, T: 6 });
      burst(e.x, e.y, 1, 16, [210, 220, 214]);
      e.state = 'rest'; e.t = .6; e.cd = .8;
    }
  } else if (e.state === 'rest') {
    if (e.t <= 0) e.state = 'chase';
  }
}
// 서리불 도깨비 (기획): a cold blue flame that keeps its distance and throws frost-fire; a hit leaves you slowed
function updateWisp(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  e.yaw = Math.atan2(dy, dx);
  if (e.state === 'idle') {
    e.cd -= dt;
    const want = dist < 4.5 ? -1 : dist > 7 ? 1 : 0, side = Math.sin(G.time * .8 + e.bob) * .7, c = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    e.x += (c * want * 1.4 - sn * side) * spd * dt; e.y += (sn * want * 1.4 + c * side) * spd * dt;
    if (e.cd <= 0 && dist < 10 && !G.over) { e.state = 'cast'; e.t = .8; sound('hum'); }
  } else if (e.state === 'cast') {
    if (e.t <= 0) {
      for (let k = 0; k < 3; k++) {
        const a = e.yaw + (k - 1) * .3;
        G.orbs.push({ x: e.x + Math.cos(a) * .4, y: e.y + Math.sin(a) * .4, dx: Math.cos(a), dy: Math.sin(a), t: 0, lvl: e.lvl });
      }
      sound('orb'); e.state = 'idle'; e.cd = 2.6 + Math.random() * 1.2;
    }
  }
}
// 갈대 창병 (기획): a lizard with a reed spear. Keeps just out of reach, stabs from range, then hops back.
const LANCE = 2.9;
function updateLancer(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'chase') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -5 * dt, 5 * dt);
    const want = dist > 3.1 ? 1 : dist < 2 ? -1 : 0, side = Math.sin(G.time * 1.1 + e.bob) * .6, c = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    e.x += (c * want * 2.4 - sn * side) * spd * dt; e.y += (sn * want * 2.4 + c * side) * spd * dt;
    e.stride = (e.stride || 0) + dt * 9 * (want || Math.abs(side) > .3 ? 1 : 0);
    if (e.cd <= 0 && dist < LANCE + .6 && !G.over) { e.state = 'windup'; e.t = .55; e.yaw = Math.atan2(dy, dx); e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); sound('draw'); }
  } else if (e.state === 'windup') {
    if (e.t <= 0) { e.state = 'thrust'; e.t = .16; e.hitPlayer = false; sound('swish'); }
  } else if (e.state === 'thrust') {
    e.x += e.dx * 8 * dt; e.y += e.dy * 8 * dt;
    const along = (p.x - e.x) * e.dx + (p.y - e.y) * e.dy, across = Math.abs(-(p.x - e.x) * e.dy + (p.y - e.y) * e.dx);
    if (!e.hitPlayer && along > 0 && along < LANCE && across < .55 && p.roll <= 0) { e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * 1.6, e.x, e.y, e.lvl, false, 'normal'); }
    if (e.t <= 0) { e.state = 'retreat'; e.t = .38; }
  } else if (e.state === 'retreat') {
    e.x -= e.dx * 5.5 * dt; e.y -= e.dy * 5.5 * dt;
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.3 + Math.random() * 1.1; }
  }
}
/* ---------- 붉은 협곡의 적 (기획 「마을과 사냥터」 3. 단단한 적) ---------- */
// 바위 갑충: a stone-backed beetle. Its shell turns most of a blow aside; blunt weapons crack it.
// 용광로 갑충 (정예): its shell heats until it glows and hardly feels a thing, then it vents fire round itself.
// 불씨 박쥐: flock overhead and drop embers that burn where they land. 협곡 약탈자: archers who keep their distance.
// 붉은등 우두머리 (보스): a huge beetle. Shell shut it shrugs off almost everything; flip it with the groggy gauge.
const isBeetle = e => e.type === 'beetle' || e.kind === 'furnace' || e.kind === 'redback';
function armorOf(e) {
  if (e.state === 'groggy') return 0;
  if (e.type === 'beetle') return e.state === 'stun' ? .2 : .45;
  if (e.kind === 'furnace') return e.state === 'heat' ? .85 : e.state === 'vent' ? 0 : .45;
  if (e.kind === 'redback') return e.shut ? .9 : e.state === 'dazed' ? .1 : .5;
  return 0;
}
// blunt weapons crack shells: only a third of the armour counts against them
const armorCut = (e, b) => Math.max(0, armorOf(e) - (e.breakT > 0 ? .3 : 0)) * (b && b.kind === 'smash' ? .35 : 1);
const BEETLE = [120, 64, 46], BEETLE_DARK = [76, 40, 34], BEETLE_BELLY = [170, 120, 80], SHELL_HOT = [255, 150, 70], BAT_C = [70, 44, 50], BAT_WING = [110, 60, 58];
const RAIDER_C = [150, 104, 72], RAIDER_CLOTH = [170, 60, 44], REDBACK = [150, 38, 30];
const BAT_Z = 1.9;
function updateBeetle(e, dt, dx, dy, dist, spd) {
  const elite = e.kind === 'furnace', p = G.player;
  if (elite && (e.state === 'chase' || e.state === 'stun')) {
    e.heatCd = (e.heatCd == null ? 4 : e.heatCd) - dt;
    if (e.heatCd <= 0 && e.state === 'chase' && dist < 8) { e.state = 'heat'; e.t = 2.4; e.heatCd = 9; sound('hum'); return; }
  }
  if (e.state === 'heat') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2 * dt, 2 * dt);
    if (Math.random() < .5) G.sparks.push({ x: e.x + (Math.random() - .5), y: e.y + (Math.random() - .5), z: 1, vx: 0, vy: 0, vz: 2, t: 0, life: .4, color: SHELL_HOT, small: true });
    if (e.t <= 0) {   // the shell vents: a ring of fire, then it is soft for a moment
      if (dist < 2.8 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 2.4, e.x, e.y, e.lvl, true, 'elite');
      G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, fire: true });
      for (let n = 0; n < 24; n++) { const a = n / 24 * 6.283; G.sparks.push({ x: e.x, y: e.y, z: .3, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, vz: 1, t: 0, life: .35, color: n % 2 ? SHELL_HOT : [255, 220, 120] }); }
      G.shake = Math.max(G.shake, .2); sound('thud');
      e.state = 'vent'; e.t = 1.6;
    }
    return;
  }
  if (e.state === 'vent') { if (e.t <= 0) e.state = 'chase'; return; }
  const was = e.state;
  updateHorn(e, dt, dx, dy, dist, spd * (elite ? .9 : .8));
  if (e.frost && e.type === 'beetle') {   // 얼음 갑충: a snow trail while it charges, and a frost burst where it stops that chills you
    if (e.state === 'charge' && Math.random() < .7) G.bits.push({ x: e.x, y: e.y, z: .2, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 1.5, t: 0, life: .5, big: false, c: [230, 244, 255] });
    if (was === 'charge' && e.state !== 'charge') {
      G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 1.9, col: ELEM_C.cold, T: .35 });
      if (Math.hypot(p.x - e.x, p.y - e.y) < 1.9 && p.roll <= 0) p.chill = 1.5;
    }
  }
}
function updateBat(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  e.flap = (e.flap || 0) + dt * 14;
  if (e.state === 'chase') {   // circle over the player, a little out of reach
    e.cd -= dt;
    e.orbit = (e.orbit || Math.random() * 6) + dt * (1.1 + e.bob * .05);
    const tx = p.x + Math.cos(e.orbit) * 3.2, ty = p.y + Math.sin(e.orbit) * 3.2, ddx = tx - e.x, ddy = ty - e.y, d = Math.hypot(ddx, ddy) || 1;
    const v = Math.min(d, 4.2 * spd * dt);
    e.x += ddx / d * v; e.y += ddy / d * v; e.yaw = Math.atan2(ddy, ddx);
    if (e.cd <= 0 && !G.over && dist < 8) {   // dive over where you stand and let an ember fall
      e.state = 'swoop'; e.t = .55; e.tx = p.x + p.vx * .2; e.ty = p.y + p.vy * .2;
      G.bombs.push({ x: e.tx, y: e.ty, t: 1, T: 1, lvl: e.lvl });
      sound('swish');
    }
  } else if (e.state === 'swoop') {
    const ddx = e.tx - e.x, ddy = e.ty - e.y, d = Math.hypot(ddx, ddy) || 1, v = Math.min(d, 7 * dt);
    e.x += ddx / d * v; e.y += ddy / d * v; e.yaw = Math.atan2(ddy, ddx);
    if (e.t <= 0) { e.state = 'chase'; e.cd = 3 + Math.random() * 2; }
  }
}
function updateRaider(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'chase') {   // keep 5~7 tiles away, sidestepping
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -5 * dt, 5 * dt);
    const want = dist > 7 ? 1 : dist < 4.6 ? -1 : 0, side = Math.sin(G.time * .9 + e.bob) * .8, c = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    e.x += (c * want * 2.2 - sn * side) * spd * dt; e.y += (sn * want * 2.2 + c * side) * spd * dt;
    e.stride = (e.stride || 0) + dt * 9 * (want || Math.abs(side) > .3 ? 1 : 0);
    if (e.cd <= 0 && dist < 10 && !G.over) { e.state = 'aim'; e.t = .75; sound('draw'); }
  } else if (e.state === 'aim') {
    e.yaw = Math.atan2(dy, dx);
    if (e.t <= 0) {
      G.foeArrows.push({ x: e.x + Math.cos(e.yaw) * .5, y: e.y + Math.sin(e.yaw) * .5, dx: Math.cos(e.yaw), dy: Math.sin(e.yaw), t: 0, lvl: e.lvl, src: 'normal' });
      sound('bow'); e.state = 'loose'; e.t = .35;
    }
  } else if (e.state === 'loose') { if (e.t <= 0) { e.state = 'chase'; e.cd = 2 + Math.random() * 1.2; } }
}
// the boss: open while it walks, shut while it rolls or spins; dazed for a moment after a roll hits a wall
const RB_ROLL = 13;
function updateRedback(e, dt, dx, dy, dist, spd) {
  const p = G.player, half = e.hp < e.maxHp / 2;
  e.shut = e.state === 'roll' || e.state === 'spin' || e.state === 'chargeW';
  if (!e.summoned) e.summoned = 0;
  if (e.state === 'chase') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2.2 * dt, 2.2 * dt);
    if (dist > 2.4) { e.x += Math.cos(e.yaw) * 1.5 * spd * dt; e.y += Math.sin(e.yaw) * 1.5 * spd * dt; }
    e.stride = (e.stride || 0) + dt * 6;
    const want = e.hp < e.maxHp * (2 - e.summoned) / 3 && e.summoned < 2;
    if (want) { e.state = 'summonW'; e.t = 1; e.summoned++; sound('growl'); }
    else if (e.cd <= 0 && !G.over) {
      const pick = (e.moves = (e.moves || 0) + 1) % 3;
      if (pick === 1) { e.state = 'chargeW'; e.t = .9; e.yaw = Math.atan2(dy, dx); e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); sound('growl'); }
      else if (pick === 2) { e.state = 'spinW'; e.t = .6; }
      else { e.state = 'stompW'; e.t = .85; }
    }
  } else if (e.state === 'chargeW') {
    if (e.t > .3) { e.yaw = Math.atan2(dy, dx); e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); }
    if (e.t <= 0) { e.state = 'roll'; e.t = 1.4; e.hitPlayer = false; e.bonk = false; }
  } else if (e.state === 'roll') {
    e.x += e.dx * RB_ROLL * dt; e.y += e.dy * RB_ROLL * dt;
    if (Math.random() < .8) G.sparks.push({ x: e.x - e.dx, y: e.y - e.dy, z: .05, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, vz: 2, t: 0, life: .3, color: SAND });
    if (!e.hitPlayer && dist < e.r + .6 && p.roll <= 0) { e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * 2 * 2.6, e.x, e.y, e.lvl, true, 'boss'); }
    if (e.bonk || e.t <= 0) {
      if (e.bonk) { G.shake = .35; sound('thud'); burst(e.x, e.y, 1, 16, ROCK_RED[2]); e.state = 'dazed'; e.t = 1.6; }
      else { e.state = 'chase'; e.cd = 1; }
    }
  } else if (e.state === 'dazed') {
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2; }
  } else if (e.state === 'spinW') {
    if (e.t <= 0) { e.state = 'spin'; e.t = half ? 2.8 : 2.2; e.shot = 0; }
  } else if (e.state === 'spin') {   // shut and spinning, it creeps after you and sprays embers in a spiral
    e.yaw += dt * 7;
    e.x += Math.cos(Math.atan2(dy, dx)) * 1.2 * dt; e.y += Math.sin(Math.atan2(dy, dx)) * 1.2 * dt;
    e.shot -= dt;
    if (e.shot <= 0) {
      e.shot = half ? .1 : .14;
      for (let k = 0; k < 2; k++) { const a = e.yaw + k * Math.PI; G.orbs.push({ x: e.x + Math.cos(a) * 1.4, y: e.y + Math.sin(a) * 1.4, dx: Math.cos(a), dy: Math.sin(a), t: 0, lvl: e.lvl, fire: true, src: 'boss' }); }
    }
    if (dist < e.r + .5 && p.roll <= 0 && p.iframe <= 0) hurtPlayer(hitDamage(e.lvl) * 2 * 1.2, e.x, e.y, e.lvl, false, 'boss');
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.4; }
  } else if (e.state === 'stompW') {
    if (e.t <= 0) {
      if (dist < 3.6 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 2 * 2, e.x, e.y, e.lvl, true, 'boss');
      G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, fire: true });
      for (let k = 0; k < (half ? 5 : 3); k++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 3; G.bombs.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, t: .7 + k * .15, T: .7 + k * .15, lvl: e.lvl, src: 'boss' }); }
      G.shake = .4; sound('thud');
      e.state = 'rec'; e.t = .9;
    }
  } else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = 1.3; } }
  else if (e.state === 'summonW') {
    if (e.t <= 0) {
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * 6.283, x = e.x + Math.cos(a) * 3.5, y = e.y + Math.sin(a) * 3.5;
        if (!canStand(x, y, .7)) continue;
        spawnEnemy(k === 2 ? 'bat' : 'beetle', x, y, e.lvl - 2);
        const m = G.enemies[G.enemies.length - 1]; m.awake = true; m.state = 'spawn'; m.t = .7;
      }
      e.state = 'chase'; e.cd = 1.2;
    }
  }
}
// embers from the bats (and the boss's stomp) fall where the ring shrinks, then burn there a while
function updateFireFx(dt) {
  const p = G.player;
  for (const b of G.bombs) {
    b.t -= dt;
    if (b.t <= 0) {
      b.dead = true;
      if (Math.hypot(p.x - b.x, p.y - b.y) < 1 && p.roll <= 0) hurtPlayer(hitDamage(b.lvl) * (b.src === 'boss' ? 2 : 1.1), b.x, b.y, b.lvl, false, b.src || 'normal');
      G.flames.push({ x: b.x, y: b.y, r: 1, t: 2.6, T: 2.6, lvl: b.lvl, tick: 0, src: b.src || 'normal' });
      burst(b.x, b.y, .2, 10, SHELL_HOT);
    }
  }
  G.bombs = G.bombs.filter(b => !b.dead);
  for (const f of G.flames) {
    f.t -= dt; f.tick -= dt;
    if (f.tick <= 0 && Math.hypot(p.x - f.x, p.y - f.y) < f.r && !G.over) { f.tick = .5; p.scorch = Math.max(p.scorch || 0, 1.2); p.scorchDps = Math.max(p.scorchDps || 0, hitDamage(f.lvl) * .5); }
    if (Math.random() < dt * 10) G.sparks.push({ x: f.x + (Math.random() - .5) * f.r * 1.4, y: f.y + (Math.random() - .5) * f.r * 1.4, z: .05, vx: 0, vy: 0, vz: 1.5 + Math.random() * 2, t: 0, life: .45, color: Math.random() < .5 ? SHELL_HOT : [255, 220, 120], small: true });
  }
  G.flames = G.flames.filter(f => f.t > 0);
  for (const a of G.foeArrows) {
    a.t += dt; a.x += a.dx * 14 * dt; a.y += a.dy * 14 * dt;
    if (a.t > .8 || blockedBy(a.x, a.y) > .4) { a.dead = true; if (a.t <= .8) pfx('ricochet', a.x, a.y, { z: 1.1, k: .8, angle: Math.atan2(-a.dy, -a.dx) }); continue; }
    if (Math.hypot(p.x - a.x, p.y - a.y) < .5 && p.iframe <= 0 && p.roll <= 0 && !G.over) { a.dead = true; pfx('bullet-impact', p.x, p.y, { z: 1.1, k: 1.1, angle: Math.atan2(a.dy, a.dx) }); hurtPlayer(hitDamage(a.lvl) * 1.4, a.x - a.dx, a.y - a.dy, a.lvl, false, a.src); }
  }
  G.foeArrows = G.foeArrows.filter(a => !a.dead);
}
/* drawing */
function drawBeetle(e) {
  const elite = e.kind === 'furnace', boss = e.kind === 'redback', S = boss ? 2.6 : elite ? 1.6 : 1, t = G.time;
  let z = 0, sq = 1, col = boss ? REDBACK : elite ? [104, 70, 60] : e.frost ? [118, 168, 206] : BEETLE;
  if (e.state === 'spawn') z = -(e.t / .7) * .8 * S;
  if (e.state === 'dead') sq = Math.max(.05, Math.min(1, e.t / .35));
  if (e.state === 'windup' || e.state === 'chargeW' || e.state === 'stompW' || e.state === 'spinW' || e.state === 'summonW') { if (Math.floor(t * 14) % 2) col = MOSS_ANGRY; }
  if (e.state === 'heat') { const k = 1 - e.t / 2.4; col = [lerp(col[0], 255, k), lerp(col[1], 140, k), lerp(col[2], 60, k)]; }
  if (e.state === 'vent' || e.state === 'dazed') col = [col[0] * .8, col[1] * .8, col[2] * .8];
  if (e.slow > 0) col = [col[0] * .8, col[1] * .9, Math.min(255, col[2] * 1.4 + 40)];
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;
  const flip = e.state === 'groggy';   // on its back, legs in the air
  const rolling = e.state === 'roll' || e.state === 'spin' || e.state === 'charge';
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + (fx * f + sx * s2) * S, e.y + (fy * f + sy * s2) * S, z + h * S * sq];
  const ball = (c, r, cc, m = 'solid') => sphere(c[0], c[1], c[2], r * S * sq, cc, m);
  if (flip) {
    ball(P(0, 0, .3), .48, BEETLE_BELLY);
    for (let k = 0; k < 6; k++) { const side = k < 3 ? -1 : 1, f = (k % 3 - 1) * .25, w = Math.sin(t * 16 + k) * .1; capsule(P(f, side * .25, .55), P(f + w, side * .45, 1), .05 * S, .03 * S, () => BEETLE_DARK, 'solid'); }
    castShadow(e.x, e.y, z + .5 * S, .5 * S, 1, 0);
    return;
  }
  const moving = e.state === 'chase' || e.state === 'retreat', gg = (e.stride || t * 8) * 1.3, run = moving ? 1 : .1;
  // 세 발씩 번갈아: tripod gait — front+back of one side with the middle of the other; the shell rocks side to side
  const lift = (rolling ? .08 : 0) + Math.abs(Math.sin(gg)) * .025 * run, walk = 0, rock = Math.sin(gg) * .035 * run;
  const P0 = P; const Pr = (f, s2, h) => P0(f, s2, h + s2 * rock);
  if (!rolling) for (let k = 0; k < 6; k++) {
    const side = k < 3 ? -1 : 1, i = k % 3, f = (i - 1) * .28, ph = ((i === 1) === (side > 0)) ? 0 : Math.PI;
    const a = gg + ph, sw = Math.sin(a) * .13 * run, up = Math.max(0, Math.cos(a)) * .12 * run;
    const hip = Pr(f, side * .3, .28 + lift), foot = P0(f + sw + (i - 1) * .1, side * .64, .02 + up), knee = P0(f + sw * .5 + (i - 1) * .06, side * .5, .42 + lift + up * .8);
    capsule(hip, knee, .055 * S, .045 * S, () => BEETLE_DARK, 'solid'); capsule(knee, foot, .045 * S, .025 * S, () => BEETLE_DARK, 'solid');
  }
  // the shell: a low dome with a ridge, plates along the back
  const shell = e.shut || rolling ? 1.08 : 1;
  ball(P(-.05, 0, .34 + lift), .46 * shell, col);
  ball(P(-.12, 0, .5 + lift), .34 * shell, col, 'shell');
  if (boss || elite) {   // wing cases: a dark seam down the back, black spots, a dark rim
    const dk = e.flash > 0 ? FLASH : [40, 20, 20];
    for (let k = 0; k <= 8; k++) { const f = -.5 + k * .1; ball(P(f, 0, .8 + lift - Math.abs(f + .05) * .5), .03, dk); }
    if (boss) for (const [f, sd] of [[-.25, .22], [.05, .28], [-.4, .1], [-.1, .36]]) for (const side of [-1, 1]) ball(P(f, side * sd, .7 + lift - sd * .3), .07, dk);
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283; ball(P(-.05 + Math.cos(a) * .44, Math.sin(a) * .44, .12), .05, dk); }
  }
  for (let k = 0; k < 4; k++) ball(P(-.35 + k * .18, 0, .72 + lift - Math.abs(k - 1.5) * .05), .07, boss ? [214, 90, 60] : elite ? [200, 120, 80] : ROCK_RED[2], 'rough');
  if (elite || boss) for (let k = 0; k < 5; k++) { const a = -1 + k * .5; ball(P(-.1 + Math.cos(a) * .3, Math.sin(a) * .36, .62 + lift), .06, e.state === 'heat' || boss ? SHELL_HOT : [150, 100, 80], 'gloss'); }
  if (boss && e.flash <= 0) {   // 등껍질에 박힌 등불 조각, gold seams running from it through the shell
    const sc = P(-.08, 0, .84 + lift), dz = e.state === 'dazed';
    partMarks(P(-.12, 0, .5 + lift), .34 * shell * S * sq, 83, { cracks: 6, from: true, at: sc, len: .6, glow: dz ? [150, 90, 50] : [255, 180, 90], crackC: [50, 16, 14], rate: 5 });
    drawLampShard(sc, .085 * S * sq, [-fx * .35, -fy * .35, .9], dz ? .3 : 1);
  }
  if (!(e.shut || rolling)) {   // head and mandibles out when open
    ball(P(.42, 0, .28), .17, BEETLE_DARK);
    for (const side of [-1, 1]) {
      capsule(P(.52, side * .08, .22), P(.75, side * .14, .18), .045 * S, .02 * S, () => [60, 34, 30], 'solid');
      ball(P(.52, side * .1, .36), .04, e.state === 'dazed' ? [120, 110, 90] : [255, 200, 120], 'gloss');
    }
    if (!boss) capsule(P(.45, 0, .38), P(.7, 0, .62), .06 * S, .02 * S, () => ROCK_RED[3], 'solid');   // a short horn
    else for (const side of [-1, 1]) capsule(P(.4, side * .12, .42), P(.75, side * .35, 1), .09 * S, .025 * S, () => [70, 30, 28], 'solid');
  }
  if (e.state === 'dazed') for (let k = 0; k < 3; k++) { const a = t * 4 + k * 2.1; sphere(e.x + Math.cos(a) * .6, e.y + Math.sin(a) * .6, z + 1.4 * S, .07, [255, 230, 120], 'gloss'); }
  castShadow(e.x, e.y, z + .5 * S, .55 * S, 1, 0);
}
function drawBat(e) {
  let a = 1, z = BAT_Z + Math.sin((e.flap || 0) * .3 + e.bob) * .15;
  if (e.state === 'spawn') a = 1 - e.t / .7;
  if (e.state === 'dead') { z *= Math.min(1, e.t / .35); }
  if (e.state === 'swoop') z -= .4;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx, col = e.flash > 0 ? FLASH : BAT_C, wing = e.flash > 0 ? FLASH : BAT_WING;
  // 날갯짓: the body rises on each downstroke; the wing bends at the wrist, folding on the way up; tucked in a swoop
  const fp = e.flap || 0, up = Math.sin(fp) * .38, fold = Math.max(0, Math.cos(fp)) * .35, tuck = e.state === 'swoop' ? .6 : 0;
  z += -Math.cos(fp) * .06;
  sphere(e.x, e.y, z, .22 * a, col, 'fur');
  sphere(e.x + fx * .18, e.y + fy * .18, z + .08, .14 * a, col, 'fur');
  for (const side of [-1, 1]) {
    capsule([e.x + fx * .18 + sx * side * .05, e.y + fy * .18 + sy * side * .05, z + .16], [e.x + fx * .2 + sx * side * .07, e.y + fy * .2 + sy * side * .07, z + .26], .03, .01, () => col, 'solid');   // ears
    const reach = (1 - tuck) * (1 - fold * .5), wr = [e.x + sx * side * .48 * reach - fx * (.02 + tuck * .2), e.y + sy * side * .48 * reach - fy * (.02 + tuck * .2), z + up * .6 + .05];
    const tip = [wr[0] + sx * side * .42 * reach - fx * (.08 + fold * .25), wr[1] + sy * side * .42 * reach - fy * (.08 + fold * .25), z + up - fold * .25];
    capsule([e.x + sx * side * .12, e.y + sy * side * .12, z + .04], wr, .13 * a, .08, () => wing, 'leather');   // 팔뚝
    capsule(wr, tip, .08, .03, () => wing, 'leather');   // 손가락 막
    capsule(wr, [e.x + sx * side * .4 * reach - fx * .3, e.y + sy * side * .4 * reach - fy * .3, z - .05 + up * .4], .07, .04, () => wing, 'leather');
    capsule(tip, [e.x + sx * side * .45 * reach - fx * .3, e.y + sy * side * .45 * reach - fy * .3, z - .05 + up * .4], .04, .03, () => wing, 'leather');
    sphere(e.x + fx * .22 + sx * side * .04, e.y + fy * .22 + sy * side * .04, z + .09, .025, [255, 170, 80], 'gloss');
  }
  sphere(e.x - fx * .05, e.y - fy * .05, z - .14, .05, EMBER_C, 'gloss');   // the ember it carries
  castShadow(e.x, e.y, 0, .3, 2, 0);
}
function drawRaider(e) {
  let z = 0, sq = 1, col = RAIDER_C;
  if (e.state === 'spawn') z = -(e.t / .7) * 1.2;
  if (e.state === 'dead') sq = Math.max(.05, Math.min(1, e.t / .35));
  if (e.state === 'aim' && Math.floor(G.time * 14) % 2) col = MOSS_ANGRY;
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + fx * f + sx * s2, e.y + fy * f + sy * s2, z + h * sq];
  const st = Math.sin((e.stride || 0)) * .2;
  for (const side of [-1, 1]) capsule(P(0, side * .12, .6), P(side * st, side * .14, .02), .08, .07, () => [90, 70, 56], 'solid');
  capsule(P(0, 0, .65), P(0, 0, 1.25), .22, .2, () => e.flash > 0 ? FLASH : RAIDER_CLOTH, 'cloth');   // a red wrap
  sphere(...P(0, 0, 1.45), .17, col, 'solid');
  sphere(...P(-.02, 0, 1.55), .17, e.flash > 0 ? FLASH : [190, 150, 100], 'cloth');   // a head scarf
  capsule(P(-.12, 0, 1.55), P(-.4, -.1, 1.2), .06, .03, () => RAIDER_CLOTH, 'solid');   // its tail in the wind
  sphere(...P(.15, -.06, 1.47), .03, EYE, 'solid'); sphere(...P(.15, .06, 1.47), .03, EYE, 'solid');
  // the bow, held out in front; drawn when aiming
  const drawn = e.state === 'aim' ? 1 - e.t / .75 : 0, c = P(.35, .05, 1.1);
  for (let k = -4; k <= 4; k++) { const tt = k / 4, q = [c[0] + fx * .15 * (1 - tt * tt), c[1] + fy * .15 * (1 - tt * tt), c[2] + .5 * tt]; sphere(q[0], q[1], q[2], .04, WOOD_DARK, 'solid'); }
  const nock = [c[0] - fx * (.05 + drawn * .35), c[1] - fy * (.05 + drawn * .35), c[2]];
  capsule([c[0] + fx * .02, c[1] + fy * .02, c[2] + .5], nock, .012, .012, () => [230, 220, 196], 'solid');
  capsule(nock, [c[0] + fx * .02, c[1] + fy * .02, c[2] - .5], .012, .012, () => [230, 220, 196], 'solid');
  if (drawn > 0) capsule(nock, [nock[0] + fx * .7, nock[1] + fy * .7, nock[2]], .02, .02, () => [255, 160, 80], 'solid');
  castShadow(e.x, e.y, z + 1, .35, 1, 0);
}
// 보물 고블린: a hunched little green thief, long ears, a huge patched gold sack on its back that bounces as it runs, coins spilling
function drawGoblin(e) {
  let z = 0, sq = 1;
  if (e.state === 'spawn') z = -(e.t / .7) * 1;
  if (e.state === 'dead') sq = Math.max(.05, Math.min(1, e.t / .35));
  const fl = e.flash > 0, skin = fl ? FLASH : [96, 150, 60], skinD = fl ? FLASH : [60, 100, 40], cloth = fl ? FLASH : [110, 70, 40];
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + fx * f + sx * s2, e.y + fy * f + sy * s2, z + h * sq];
  const g = e.stride || 0, st = Math.sin(g) * .22, hop = Math.abs(Math.sin(g)) * .08;
  for (const side of [-1, 1]) { capsule(P(0, side * .1, .42 + hop), P(side * st, side * .12, .04), .06, .055, () => skinD, 'solid'); sphere(...P(side * st + .05, side * .12, .04), .07, cloth, 'solid'); }
  capsule(P(-.02, 0, .45 + hop), P(.1, 0, .82 + hop), .17, .15, () => cloth, 'cloth');   // ragged vest, leaning forward
  sphere(...P(.2, 0, 1 + hop), .21, skin, 'solid');   // big head
  sphere(...P(.33, 0, .94 + hop), .06, skinD, 'solid');   // nose
  for (const side of [-1, 1]) capsule(P(.17, side * .12, 1.04 + hop), P(.05, side * .38, 1.16 + hop), .05, .015, () => skin, 'solid');   // long ears
  sphere(...P(.31, -.07, 1.02 + hop), .03, [255, 230, 90], 'solid'); sphere(...P(.31, .07, 1.02 + hop), .03, [255, 230, 90], 'solid');   // greedy yellow eyes
  for (const side of [-1, 1]) capsule(P(.08, side * .16, .8 + hop), P(-.12, side * .26, 1.05 + hop), .045, .04, () => skin, 'solid');   // arms up, clutching the sack
  // the sack: bounces a beat behind the body
  const sb = Math.abs(Math.sin(g - .7)) * .14, bag = fl ? FLASH : [196, 150, 70], bagD = fl ? FLASH : [140, 100, 46];
  sphere(...P(-.38, 0, .86 + sb), .27, bag, 'leather');
  sphere(...P(-.36, .1, .98 + sb), .1, bagD, 'solid');   // a patch
  capsule(P(-.38, 0, 1.1 + sb), P(-.36, 0, 1.22 + sb), .1, .05, () => bagD, 'solid');   // tied neck
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + G.time * 3; sphere(...P(-.36 + Math.cos(a) * .08, Math.sin(a) * .08, 1.27 + sb), .055, fl ? FLASH : [255, 214, 70], 'gloss'); }   // coins heaped at the mouth
  if (!fl && Math.floor(G.time * 6 + e.bob) % 3 === 0) { const q = project(...P(-.35, 0, 1.6 + sb)); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]], rgb(255, 250, 200)); }   // a glint
  castShadow(e.x, e.y, z + .8, .4, 1, 0);
}
function drawCanyonMarks(e) {
  const tick = Math.floor(G.time * 12);
  if (e.type === 'raider' && e.state === 'aim') {
    const pts = [], k = 1 - e.t / .75;
    for (let d = .6, n = 0; d < 11; d += .35, n++) { if ((n + tick) % 3 === 0) continue; const q = project(e.x + Math.cos(e.yaw) * d, e.y + Math.sin(e.yaw) * d, 1.1); pts.push([q.sx, q.sy]); }
    drawDots(pts, k > .6 ? HURT : rgb(236, 150, 110));
  }
  if (e.kind === 'furnace' && e.state === 'heat') ring(e.x, e.y, 2.8 * (1 - e.t / 2.4) + .3, 32, rgb(255, 150, 70), true);
  if (e.kind === 'redback') {
    if (e.state === 'chargeW') { const pts = [], ca = Math.cos(e.yaw), sa = Math.sin(e.yaw); for (let d = 1.4, n = 0; d < 12; d += .3, n++) { if ((n + tick) % 3 === 0) continue; for (const side of [-1, 1]) { const q = project(e.x + ca * d - sa * side * 1.4, e.y + sa * d + ca * side * 1.4, 0); pts.push([q.sx, q.sy], [q.sx + 1, q.sy], [q.sx, q.sy + 1], [q.sx + 1, q.sy + 1]); } } drawDots(pts, HURT); }
    else if (e.state === 'stompW') { ring(e.x, e.y, 3.6, 46, HURT, true); ring(e.x, e.y, 3.6 * (1 - e.t / .85), 36, rgb(255, 150, 70), true); }
    else if (e.state === 'spinW') ring(e.x, e.y, 1.8, 24, rgb(255, 150, 70), true);
  }
}
function drawFireFx() {
  for (const b of G.bombs) {   // a shrinking ring where the ember will land, the ember falling into it
    const k = 1 - b.t / b.T;
    ring(b.x, b.y, 1, 20, HURT, true); ring(b.x, b.y, 1 - k * .8, 14, rgb(255, 150, 70), true);
    const q = project(b.x, b.y, (1 - k) * 3);
    drawDots([[q.sx, q.sy], [q.sx + 1, q.sy], [q.sx, q.sy + 1], [q.sx + 1, q.sy + 1]], rgb(255, 200, 110));
  }
  for (const f of G.flames) {
    const fade = Math.min(1, f.t / .6), hot = [], dim = [];
    for (let n = 0; n < 50; n++) {
      if (hash(n, 11) > fade) continue;
      const r = Math.sqrt(hash(n, 7)) * f.r, a = hash(n, 3) * 6.283, q = project(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 0);
      ((n + Math.floor(G.time * 8)) % 3 === 0 ? hot : dim).push([q.sx, q.sy], [q.sx + 1, q.sy]);
    }
    drawDots(dim, rgb(200, 80, 40)); drawDots(hot, rgb(255, 190, 90));
  }
  for (const a of G.foeArrows) {
    const pts = [];
    for (let k = 0; k <= 12; k++) { const q = project(a.x - a.dx * k * .12, a.y - a.dy * k * .12, 1.1), ix = q.sx | 0, iy = q.sy | 0; if (k > 5 && bayerAt(ix, iy) < k / 12 - .2) continue; pts.push([ix, iy], [ix, iy - 1]); }   // 적 화살: 붉은 경고색 꼬리, 2픽셀 두께
    drawDots(pts.slice(0, 4), rgb(255, 240, 200)); drawDots(pts.slice(4, 12), rgb(255, 110, 70)); drawDots(pts.slice(12), rgb(170, 50, 40));
  }
}

// 검은물 두꺼비 여왕 (기획): lives in the holes of her nest. Sinks, surfaces from another hole, shoots her tongue to
// drag you in, then bursts cold all round her. Calls toads from the other holes at 2/3 and 1/3.
const QUEEN_NOVA = 3.6, QUEEN_TONGUE = 9;
function updateQueen(e, dt, dx, dy, dist, spd) {
  const p = G.player, holes = MAP.holes || [{ x: e.x, y: e.y }], frac = e.hp / e.maxHp;
  e.noclip = true;
  if (e.state === 'chase') e.state = 'up';
  if (e.state === 'up') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2.5 * dt, 2.5 * dt);
    if (e.phase < 2 && frac < (e.phase === 0 ? .66 : .33)) { e.phase++; e.state = 'summonW'; e.t = 1; sound('croak'); return; }
    if (e.cd <= 0 && !G.over) {
      if ((e.moves || 0) >= 2 || dist > QUEEN_TONGUE + 2) { e.state = 'dive'; e.t = .6; e.moves = 0; sound('splat'); }
      else { e.state = 'aim'; e.t = .85; e.T = .85; e.yaw = Math.atan2(dy, dx); e.moves = (e.moves || 0) + 1; sound('croak'); }
    }
  } else if (e.state === 'aim') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -.8 * dt, .8 * dt);   // she tracks you a little while she aims
    if (e.t <= 0) { e.state = 'tongue'; e.t = .18; e.ext = 0; }
  } else if (e.state === 'tongue') {
    e.ext = clamp(1 - e.t / .18, 0, 1);
    if (e.t <= 0) {
      const ca = Math.cos(e.yaw), sa = Math.sin(e.yaw), along = (p.x - e.x) * ca + (p.y - e.y) * sa, across = Math.abs(-(p.x - e.x) * sa + (p.y - e.y) * ca);
      e.grab = !G.over && along > 0 && along < QUEEN_TONGUE + .3 && across < .8 && p.roll <= 0 && p.iframe <= 0;
      if (e.grab) { p.pull = .5; p.puller = e; p.goto = null; p.vx = p.vy = 0; hurtPlayer(hitDamage(e.lvl) * 1.4, e.x, e.y, e.lvl, false, 'boss'); p.iframe = Math.max(p.iframe, .5); }
      e.state = 'reel'; e.t = e.grab ? .5 : .3;
    }
  } else if (e.state === 'reel') {
    e.ext = e.grab && p.puller === e ? clamp(Math.hypot(p.x - e.x, p.y - e.y) / QUEEN_TONGUE, 0, 1) : clamp(e.t / .3, 0, 1);
    if (e.t <= 0) { e.ext = 0; e.state = 'novaW'; e.t = .9; sound('hum'); }
  } else if (e.state === 'novaW') {
    if (e.t <= 0) {
      if (Math.hypot(p.x - e.x, p.y - e.y) < QUEEN_NOVA && p.roll <= 0) { hurtPlayer(hitDamage(e.lvl) * 3, e.x, e.y, e.lvl, true, 'boss'); p.chill = 2.2; }
      for (let n = 0; n < 28; n++) { const a = n / 28 * 6.283, v = 5 + Math.random() * 2; G.sparks.push({ x: e.x, y: e.y, z: .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 2, t: 0, life: .55, color: n % 2 ? [180, 230, 255] : [240, 250, 255], small: n % 3 === 0 }); }
      G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time });
      G.shake = Math.max(G.shake, .3); sound('thud');
      e.state = 'rec'; e.t = 1; e.cd = .6;
    }
  } else if (e.state === 'rec') {
    if (e.t <= 0) e.state = 'up';
  } else if (e.state === 'dive') {
    if (e.t <= 0) {
      const here = holes.findIndex(h => Math.hypot(h.x - e.x, h.y - e.y) < .5);
      const others = holes.map((h, i) => i).filter(i => i !== here);
      // surface somewhere near you, but not on top of you
      others.sort((a, b) => Math.abs(Math.hypot(holes[a].x - p.x, holes[a].y - p.y) - 4) - Math.abs(Math.hypot(holes[b].x - p.x, holes[b].y - p.y) - 4));
      e.next = holes[others[Math.random() < .7 ? 0 : Math.min(others.length - 1, 1)]];
      e.state = 'under'; e.t = 1.2; burst(e.x, e.y, .2, 14, MURK[3]);
    }
  } else if (e.state === 'under') {
    if (e.t <= 0) {
      e.x = e.next.x; e.y = e.next.y; e.state = 'rise'; e.t = .45; e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
      if (Math.hypot(p.x - e.x, p.y - e.y) < 2.2 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 1.8, e.x, e.y, e.lvl, true, 'boss');
      for (let n = 0; n < 16; n++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2.5; G.sparks.push({ x: e.x, y: e.y, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 5, t: 0, life: .6, color: n % 2 ? MURK[2] : MURK[3], small: n % 3 === 0 }); }
      sound('splat'); G.shake = Math.max(G.shake, .15);
    }
  } else if (e.state === 'rise') {
    if (e.t <= 0) { e.state = 'up'; e.cd = .5; }
  } else if (e.state === 'summonW') {
    if (e.t <= 0) {
      e.state = 'rec'; e.t = .5;
      for (const h of holes) {
        if (Math.hypot(h.x - e.x, h.y - e.y) < .5 || Math.random() < .35) continue;
        for (let k = 0; k < 12; k++) {
          const a = Math.random() * 6.283, x = h.x + Math.cos(a) * 1.9, y = h.y + Math.sin(a) * 1.9;
          if (!canStand(x, y, .6)) continue;
          spawnEnemy('toad', x, y, Math.max(1, e.lvl - 2));
          const m = G.enemies[G.enemies.length - 1]; m.awake = true; m.state = 'spawn'; m.t = .7;
          burst(x, y, .3, 10, MURK[3]); break;
        }
      }
      setStatus('여왕이 둥지에서 두꺼비들을 불러냈다!');
    }
  }
}

/* ---------- drawing the hero ---------- */
/* 외형 꾸미기: chosen in the menu, kept in the save */
const LOOK_HAIR = [{ n: '적갈색', c: [132, 62, 40] }, { n: '검정', c: [36, 30, 34] }, { n: '금발', c: [214, 172, 86] }, { n: '은발', c: [196, 196, 204] }, { n: '갈색', c: [92, 60, 36] }, { n: '붉은색', c: [176, 52, 36] }, { n: '청록', c: [52, 128, 132] }];
const LOOK_STYLE = ['묶은 머리', '짧은 머리', '긴 머리', '꽁지 없음'];
const LOOK_SKIN = [{ n: '보통', c: [222, 170, 132] }, { n: '밝음', c: [240, 200, 170] }, { n: '구릿빛', c: [184, 126, 88] }, { n: '짙음', c: [120, 80, 56] }];
const LOOK_CAPE = [{ n: '갑옷 따라' }, { n: '진홍', c: [124, 40, 40] }, { n: '남색', c: [40, 52, 110] }, { n: '숲빛', c: [44, 86, 50] }, { n: '검정', c: [32, 28, 34] }, { n: '흰색', c: [210, 204, 190] }, { n: '없음', none: true }];
const START_WPN = [
  { id: 'wpn_1h_001', n: '검사', d: '한손검 · 방패와 함께 균형 잡힌 베기' },
  { id: 'wpn_2h_001', n: '대검사', d: '양손검 · 느리지만 넓게 쓸어 베기' },
  { id: 'wpn_mc_001', n: '전투 수도사', d: '둔기 · 내려찍어 기절시키기' },
  { id: 'wpn_sp_001', n: '창잡이', d: '창 · 긴 사거리의 찌르기' },
  { id: 'wpn_dg_001', n: '도적', d: '단검 · 빠른 연속 찌르기, 양손에 하나씩' },
  { id: 'wpn_bw_001', n: '사냥꾼', d: '활 · 멀리서 쏘기' },
  { id: 'wpn_st_001', n: '마법사', d: '지팡이 · 원소 탄환과 불·번개·얼음 마법' },
];
function setStartWeapon(i) {
  const w = START_WPN[i] || START_WPN[0];
  C.equip.main = makeItem(w.id, 0, 1); ST = computeStats();
}
function buildLookMenu() {
  const el = $('lookmenu'); if (!el) return;
  const L = C.look || (C.look = {});
  const row = (label, key, list, sw) => `<div class="lrow"><span>${label}</span>${list.map((o, i) => `<button class="lsw${(L[key] || 0) === i ? ' on' : ''}" data-lk="${key}" data-li="${i}" title="${o.n || o}">${sw && o.c ? `<i style="background:rgb(${o.c})"></i>` : ''}${sw && o.c ? '' : (o.n || o)}</button>`).join('')}</div>`;
  const wi = L.wpn || 0;
  const wrow = $('creator') && $('creator').contains(el) ? `<div class="lrow"><span>시작 무기</span>${START_WPN.map((w, i) => `<button class="lsw wsw${wi === i ? ' on' : ''}" data-lk="wpn" data-li="${i}" title="${w.d}"><img src="${iconURL(w.id)}" alt="">${w.n}</button>`).join('')}</div><div class="wdesc">${START_WPN[wi].d}</div>` : '';
  el.innerHTML = wrow + row('머리 색', 'hair', LOOK_HAIR, true) + row('머리 모양', 'style', LOOK_STYLE) + row('피부', 'skin', LOOK_SKIN, true) + row('망토', 'cape', LOOK_CAPE, true);
}
// 투구 모양: one look per style, built from the same round pieces as the body (flat parts are thin boxes)
function drawHelm(add, t, head, neck, hfx, hfy, hsx, hsy, fx, fy, pitch) {
  const H = (f, s, z) => [head[0] + hfx * f + hsx * s, head[1] + hfy * f + hsy * s, head[2] + z];
  const hc = () => t.helm, tc = () => t.helmTrim || t.helm, k = t.helmKind || 'hood', m = t.helmMat || 'cloth';
  const dome = (r, z, mat) => add(H(-.04, 0, z), H(-.04, 0, z), r, r, hc, mat || m);
  const band = (z, r, c) => add(H(-.02, .26, z), H(-.02, -.26, z), r, r, c || tc);
  const fan = (cz, tipZ, R, rimZ, n, rr, alt) => { const tip = H(-.02, 0, tipZ); for (let i = 0; i < n; i++) { const a = i / n * 6.283, q = H(-.02 + Math.cos(a) * R, Math.sin(a) * R, rimZ); add(tip, q, rr * .6, rr, alt && i % 2 ? tc : hc, m); } };
  const hair = () => add(H(-.06, 0, .08), H(-.06, 0, .08), .205, .205, () => t.hair);
  const drape = (mat, len) => add(H(-.14, 0, -.05), [neck[0] - hfx * .16, neck[1] - hfy * .16, neck[2] - (len || .02)], .2, .17, hc, mat);
  const horns = c => { for (const sd of [1, -1]) { const b0 = H(0, sd * .2, .18), b1 = H(-.04, sd * .36, .3), b2 = H(-.1, sd * .4, .48); add(b0, b1, .07, .05, c); add(b1, b2, .05, .02, c); } };
  if (k === 'brim') {   // 삿갓: a wide, shallow straw cone over a little cap
    dome(.23, .06); fan(0, .5, .6, .12, 26, .06, true); add(H(-.02, 0, .12), H(-.02, 0, .12), .07, .07, tc);
    if (!pitch) add(H(.08, .2, -.04), H(.14, 0, -.2), .02, .02, tc);   // 끈
  } else if (k === 'cap') {   // 챙모자·사냥꾼 모자: dome, a short brim all round, a feather
    dome(.25, .1); fan(0, .16, .38, .06, 18, .05, false); band(.12, .05);
    add(H(-.04, -.22, .16), H(-.28, -.3, .42), .05, .02, tc);
  } else if (k === 'furcap') {   // 털모자: big fluffy crown with ear flaps
    dome(.29, .12, 'fur'); for (const sd of [1, -1]) add(H(0, sd * .22, -.02), H(-.02, sd * .22, -.16), .09, .07, hc, 'fur'); band(.02, .07, tc);
  } else if (k === 'hood' || k === 'furhood') {   // 두건: over the hair, hanging down the back of the neck
    dome(.27, .07, k === 'furhood' ? 'fur' : m); drape(k === 'furhood' ? 'fur' : m);
    if (k === 'furhood') add(H(.1, .24, -.02), H(.1, -.24, -.02), .07, .07, tc, 'fur');
  } else if (k === 'coif' || k === 'circlet') {   // 사슬 두건: mail to the shoulders; 사슬관 adds a ring of points
    dome(.27, .07, 'mail'); drape('mail', .1); add(H(-.06, .2, -.12), H(-.06, -.2, -.12), .14, .14, hc, 'mail');
    if (k === 'circlet') { band(.16, .04); for (let i = -2; i <= 2; i++) add(H(.02, i * .1, .18), H(.02, i * .1, .32 - Math.abs(i) * .04), .03, .015, tc); }
  } else if (k === 'crown') {   // 왕관: the hair shows, a metal ring with points sits on it
    hair(); add(H(-.04, .21, .16), H(-.04, -.21, .16), .06, .06, hc, 'plate');
    for (let i = -2; i <= 2; i++) add(H(.02 + (2 - Math.abs(i)) * .02, i * .1, .2), H(.02, i * .1, .38 - Math.abs(i) * .04), .04, .02, hc, 'plate');
    if (t.crest) add(H(.17, 0, .2), H(.17, 0, .2), .05, .05, () => t.crest);
  } else {   // 쇠 투구들: a round dome first
    dome(.27, .08, 'plate'); band(-.02, .07, hc);
    if (k === 'helm') add(H(.22, 0, .06), H(.25, 0, -.14), .035, .03, hc);   // 코가리개
    if (k === 'half') band(.04, .045);
    if (k === 'knight') {   // 면갑: a flat visor with a dark slit, a plume on top
      obb(H(.2, 0, -.02), [hfx * .03, hfy * .03, 0], [hsx * .2, hsy * .2, 0], [0, 0, .15], t.helm, 'plate');
      obb(H(.235, 0, .03), [hfx * .01, hfy * .01, 0], [hsx * .15, hsy * .15, 0], [0, 0, .02], [24, 22, 28], 'solid');
      add(H(-.04, 0, .34), H(-.4, 0, .3), .08, .03, tc);
    }
    if (k === 'mask') {   // 가면투구: a face plate in the trim colour with two eye slits
      obb(H(.21, 0, -.04), [hfx * .03, hfy * .03, 0], [hsx * .19, hsy * .19, 0], [0, 0, .17], t.helmTrim || t.helm, 'plate');
      for (const sd of [1, -1]) obb(H(.245, sd * .08, .03), [hfx * .01, hfy * .01, 0], [hsx * .045, hsy * .045, 0], [0, 0, .015], [255, 120, 60], 'solid');
    }
    if (k === 'beetle') {   // 갑충 투구: one curved horn up the front and two little mandibles
      add(H(.14, 0, .2), H(.22, 0, .42), .07, .05, hc, 'plate'); add(H(.22, 0, .42), H(.12, 0, .56), .05, .02, tc);
      for (const sd of [1, -1]) add(H(.18, sd * .16, -.12), H(.28, sd * .08, -.18), .04, .02, tc);
    }
    if (k === 'horn') horns(() => [226, 214, 186]);
    if (t.crest && k !== 'knight') add(H(.12, 0, .34), H(-.3, 0, .22), .06, .03, () => t.crest);
  }
}
function heroLook(p) {
  const eq = C.equip, b = id => eq[id] && BASES[eq[id].base];
  const chest = b('chest'), head = b('head'), hands = b('hands'), feet = b('feet');
  const look = {
    shirt: chest ? chest.color : HERO.shirt, stripe: chest ? chest.color2 : HERO.stripe,
    legs: HERO.legs, hair: (LOOK_HAIR[(C.look || {}).hair] || LOOK_HAIR[0]).c, skin: (LOOK_SKIN[(C.look || {}).skin] || LOOK_SKIN[0]).c,
    helm: head ? head.color : null, glove: hands ? hands.color : null, boot: feet ? feet.color : null,
  };
  // 외형 고도화: every slot shows on the hero
  const grey = c => c && Math.max(...c) - Math.min(...c) < 40 && c[0] > 90;
  const shade = (c, k) => c.map(v => Math.max(0, Math.min(255, Math.round(v * k))));
  // 이름대로 생긴 투구: 삿갓은 삿갓, 두건은 두건 (helmStyle in items.js reads the name), colours from the item itself
  look.helmKind = head ? helmStyle(eq.head.base) : null;
  look.helmMetal = head && /^(helm|half|knight|mask|beetle|horn)$/.test(look.helmKind);
  look.crest = head && eq.head.rarity >= 3 ? shade(head.color2 || head.color, 1.5) : null;
  look.chestKind = chest ? chestStyle(eq.chest.base) : null; look.handKind = hands ? handStyle(eq.hands.base) : null; look.footKind = feet ? footStyle(eq.feet.base) : null;
  look.pauldron = chest && (look.chestKind === 'plate' || (look.chestKind === 'mail' && (chest.armor || 0) >= 14)) ? (chest.color2 || chest.color) : null;
  look.belt = chest ? (chest.color2 || [92, 74, 60]) : null;
  look.neck = eq.neck ? iconAccent(eq.neck.base) : null;
  look.ring = eq.ring1 || eq.ring2 ? iconAccent((eq.ring1 || eq.ring2).base) : null;
  look.relic = eq.relic ? iconAccent(eq.relic.base) : null;
  look.cuff = hands && eq.hands.rarity >= 2 ? shade(hands.color2 || hands.color, 1.4) : null;
  look.bootTrim = feet && eq.feet.rarity >= 2 ? shade(feet.color2 || feet.color, 1.4) : null;
  // 망토: a cloak in the chest piece's trim colour (a worn red one without armour), gold edge on rare chests
  // 재질: 각 부위가 무엇으로 만들어졌는지 (판금·사슬·가죽·천·털)
  const matOf = (bb, def) => bb ? (bb.mat || (grey(bb.color) ? 'plate' : def)) : null;
  look.mat = matOf(chest, 'cloth'); look.helmMat = matOf(head, 'cloth'); look.gloveMat = matOf(hands, 'leather'); look.bootMat = matOf(feet, 'leather');
  look.robe = look.chestKind === 'robe';
  look.hairStyle = (C.look || {}).style || 0;
  // 착용 고도화: each piece reads at a glance — helm shapes, a chest emblem, gauntlet cuffs, knee guards
  const hh = id => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  look.helmTrim = head ? (head.color2 ? shade(head.color2, 1.1) : shade(head.color, .7)) : null;
  look.emblem = chest ? shade(chest.color2 || chest.color, 1.45) : null;
  look.tabard = chest ? (chest.color2 || null) : null;
  look.gauntlet = look.handKind === 'gauntlet' ? hands.color : null;
  look.knee = feet && (grey(feet.color) || (feet.armor || 0) >= 7) ? (feet.color2 || feet.color) : null;
  const capeC = LOOK_CAPE[(C.look || {}).cape];
  look.cape = capeC && capeC.c ? capeC.c : capeC && capeC.none ? null : chest ? (chest.color2 || chest.color).map(v => Math.round(v * .72)) : [124, 44, 40];
  look.capeEdge = chest && eq.chest.rarity >= 2 ? shade(chest.color2 || chest.color, 1.5) : [186, 140, 70];
  look.eyes = [28, 20, 18];
  if (p.rival) { look.cape = [70, 36, 140]; look.capeEdge = [200, 170, 255]; look.hair = [226, 226, 240]; look.eyes = [190, 110, 255]; look.tabard = [110, 70, 200]; }   // 차원 너머의 나: 흰 머리, 보라 망토
  // 프롤로그 맨몸: bare skin, a ragged loincloth, bare feet, no cloak — nothing but the torch
  if ((G.pro || G.wake || G.bareTown) && !p.rival) { look.bare = true; look.shirt = look.stripe = look.legs = look.skin; look.cape = null; look.belt = null; look.mat = 'solid'; }
  if (p.hurt > 0) { look.shirt = [200, 90, 80]; look.stripe = [220, 120, 100]; }
  return look;
}
// key poses for each kind of weapon: cocked back (WIND) and at the end of the cut (CUT)
const ACT_POSES = {
  staff:  { WIND: { crouch: .12, lean: -.12, stance: .3, armR: 2.3, armL: .5, shift: -.06 }, CUT: { crouch: .18, lean: .25, stance: .4, armR: 1.5, armL: .2, shift: .1 } },
  stab:   { WIND: { crouch: .2, lean: -.08, stance: .3, armR: .55, armL: .35, shift: -.06 }, CUT: { crouch: .28, lean: .38, stance: .48, armR: 1.6, armL: -.2, shift: .14 } },
  slash:  { WIND: { crouch: .3, lean: -.18, stance: .34, armR: 2.55, armL: -.35, shift: -.1 }, CUT: { crouch: .38, lean: .42, stance: .46, armR: 1.05, armL: -.45, shift: .16 } },
  cleave: { WIND: { crouch: .38, lean: -.28, stance: .4, armR: 2.8, armL: 2.4, shift: -.16 }, CUT: { crouch: .5, lean: .5, stance: .52, armR: .85, armL: .75, shift: .2 } },
  smash:  { WIND: { crouch: .05, lean: -.32, stance: .3, armR: 3.05, armL: 2.7, shift: -.14 }, CUT: { crouch: .6, lean: .58, stance: .46, armR: .7, armL: .6, shift: .14 } },
  thrust: { WIND: { crouch: .32, lean: -.22, stance: .42, armR: .45, armL: .95, shift: -.14 }, CUT: { crouch: .3, lean: .48, stance: .62, armR: 1.55, armL: 1.35, shift: .26 } },
  shoot:  { WIND: { crouch: .16, lean: .06, stance: .32, armR: 1.35, armL: 1.5, shift: -.02 }, CUT: { crouch: .1, lean: -.1, stance: .3, armR: 1.05, armL: 1.5, shift: -.06 } },
};
const mixPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k] == null ? a[k] : b[k], t); return o; };
/* 부드러운 몸: every joint follows its target through a spring instead of jumping to it.
   Arms are a little loose (they overshoot and settle, like real follow-through), the trunk is firmer,
   and while the blade is actually cutting the springs tighten so a hit still lands on its frame. */
const POSE_SPRING = { look: [9, .9], shift: [20, .8], twist: [24, .75], crouch: [26, .9], lean: [22, .85], stance: [20, .9], armR: [24, .62], armL: [20, .62], bendR: [26, .7], bendL: [24, .7] };
function smoothPose(p, o) {
  const now = G.time, S = p.poseS || (p.poseS = { t: now, x: {}, v: {} }), dt = clamp(now - S.t, 0, .05); S.t = now;
  if (o.free || p.roll > 0) { for (const k in POSE_SPRING) { if (o[k] != null) S.x[k] = o[k]; S.v[k] = 0; } return o; }
  if (dt <= 0) { for (const k in POSE_SPRING) if (o[k] != null && S.x[k] != null) o[k] = S.x[k]; return o; }   // drawn twice in one frame: same pose
  const cutting = p.atk > 0 && p.act && swingPhase(p).phase === 'cut', tight = cutting ? 2.4 : p.atk > 0 ? 1.5 : 1;
  for (const k in POSE_SPRING) {
    const target = o[k]; if (target == null) continue;
    if (S.x[k] == null) { S.x[k] = target; S.v[k] = 0; continue; }
    const [w0, z] = POSE_SPRING[k], w = w0 * tight;
    // small steps: one big step of a stiff spring overshoots further each frame and the body stretches like rubber
    const n = Math.ceil(dt * w / .25), h = dt / n;
    for (let i = 0; i < n; i++) { S.v[k] += (w * w * (target - S.x[k]) - 2 * z * w * S.v[k]) * h; S.x[k] += S.v[k] * h; }
    if (!isFinite(S.x[k]) || Math.abs(S.x[k] - target) > 2) { S.x[k] = target; S.v[k] = 0; }   // never far from where the pose wants to be
    o[k] = S.x[k];
  }
  // 사람다움: a slow sway of weight from foot to foot when standing, and the head of a run leads with the chest
  const K = o.gaitK || 0, idle = 1 - K;
  o.lean = (o.lean || 0) + Math.sin(now * 1.3 + (p.bob || 0)) * .025 * idle;
  o.stance = (o.stance == null ? .2 : o.stance) + Math.sin(now * .65) * .03 * idle;
  return o;
}
function heroPose(p) {
  const o = heroPoseRaw(p);
  return smoothPose(p, o);
}
function heroPoseRaw(p) {
  const o = heroPoseBase(p);
  if (p.roll > 0) return o;
  applySkillPose(p, o);
  if (p.dash) { const k = Math.sin(clamp(1 - p.dash.t / p.dash.T, 0, 1) * Math.PI); o.lean = lerp(o.lean || 0, p.dash.vx * Math.cos(p.yaw) + p.dash.vy * Math.sin(p.yaw) < 0 ? -.35 : .7, k); o.crouch = (o.crouch || 0) + .2 * k; o.stance = lerp(o.stance || .2, .55, k); o.gaitK = (o.gaitK || 0) * (1 - k); }
  if (p.charge) { const k = Math.min(1, p.charge.t / .25); o.crouch = lerp(o.crouch || 0, .42, k); o.lean = lerp(o.lean || 0, -.2, k); o.stance = lerp(o.stance || .2, .5, k); o.gaitK = (o.gaitK || 0) * .3; }
  if (p.hurt > 0 && !(p.atk > 0)) { const k = Math.sin(p.hurt / .25 * Math.PI); o.lean = (o.lean || 0) - .45 * k; o.crouch = (o.crouch || 0) + .12 * k; o.armR = (o.armR || 0) + .5 * k; o.armL = (o.armL || 0) + .6 * k; o.bendR = (o.bendR || .2) + .5 * k; o.bendL = (o.bendL || .2) + .5 * k; o.flinch = k; }
  return o;
}
// 시선: the nearest awake foe within 7 tiles, else a slow idle glance around
function lookAt(p) {
  if (!G.enemies || p !== G.player) return 0;
  let best = null, bd = 7;
  for (const e of G.enemies) { if (!alive(e) || !e.awake) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
  if (best) return clamp(angDiff(Math.atan2(best.y - p.y, best.x - p.x), p.yaw), -1.1, 1.1);
  return Math.sin(G.time * .37) * .35 * (1 - (p.gaitK || 0));
}
/* 걸음 (12/1 개편): 걸음 박자는 시간이 아니라 실제로 간 거리로 세요. 디딘 발은 몸이 가는 만큼 정확히 뒤로 가서 땅에 박히고
   (미끄러짐 없음), 걸음 길이·박자·디딘 시간은 속도에 따라 걷기 ↔ 달리기로 바뀌어요. 옆·뒤로 가면 발도 그쪽으로 디뎌요 */
const GAIT_SIDE = .55;   // 옆걸음은 보폭을 줄이고 대신 더 잦게
const gaitStride = (rk, v) => lerp(1.0, 1.5, rk) + .3 * clamp(v / 5.2 - 1, 0, 1);   // 한 걸음(칸): 걸을 땐 짧게, 달릴수록·빨라질수록 길게
function gaitAdvance(p, dist, v, dt, rel) {
  const rk = clamp((v - 2.4) / 2.2, 0, 1), k = 1 - Math.pow(.02, dt || .016);
  p.runK = p.runK == null ? rk : lerp(p.runK, rk, k);
  p.gaitS = gaitStride(p.runK, v);
  if (rel != null) p.stepRel = (p.stepRel || 0) + angDiff(rel, p.stepRel || 0) * (1 - Math.pow(.0005, dt || .016));
  const f = Math.hypot(Math.cos(p.stepRel || 0), GAIT_SIDE * Math.sin(p.stepRel || 0));
  p.walk = (p.walk || 0) + dist * Math.PI / p.gaitS / f;
}
function heroGait(p, moved, dt) {
  const want = p.stepIn || 0; p.stepIn = 0;
  const d = want > 0 ? Math.min(want, moved) : 0, v = dt > 0 ? d / dt : 0;
  p.gaitV = lerp(p.gaitV || 0, v, 1 - Math.pow(.002, dt));
  if (d > 0) { gaitAdvance(p, d, p.gaitV, dt, angDiff(p.stepDir, p.yaw)); footstep(p); }
  p.gaitK = clamp((p.gaitK || 0) + (want > 0 && d > want * .25 ? dt * 9 : -dt * 7), 0, 1);   // 벽에 막혀 못 가면 제자리 걸음 대신 멈춰 서요
}
// 한 발의 위치: u 0은 딛는 순간. 디딘 동안(D)은 몸 속도로 똑바로 뒤로, 든 동안은 부드럽게 앞으로 (달릴 땐 뒤꿈치가 먼저 차올라요)
function gaitFoot(g, side, rk, S) {
  let u = g / (2 * Math.PI) + (side > 0 ? 0 : .5); u -= Math.floor(u);
  const D = .6 - .22 * rk, A = D * S, H = .16 + .18 * rk;
  if (u < D) { const k = u / D; return { x: A - 2 * A * k, lift: 0, c: Math.sin(Math.PI * k), heel: clamp((k - .55) / .45, 0, 1), toe: 0, A }; }
  const t = (u - D) / (1 - D), e = t * t * (3 - 2 * t);
  return { x: -A + 2 * A * e, lift: H * Math.sin(Math.PI * Math.pow(t, .8 - .25 * rk)), c: 0, heel: 0, toe: t < .45 ? 1 - t / .45 : -clamp((t - .7) / .3, 0, 1), A };
}
function heroPoseBase(p) {
  const kind = ST.mainBase.kind, bow = kind === 'shoot', shield = C.equip.off && BASES[C.equip.off.base].slot === 'off';
  if (p.roll > 0) return rollPose(1 - p.roll / ROLL_T);
  // run cycle: legs step through (feet lift on the way forward), arms swing against the legs with bent elbows,
  // the body dips at each footfall and leans into the run; standing still it breathes
  const g = p.walk || 0, K = p.gaitK || 0, breathe = Math.sin(G.time * 2.2) * (1 - K);
  const rk = p.runK == null ? 1 : p.runK, gS = p.gaitS || 1.5, c = Math.max(gaitFoot(g, 1, rk, gS).c, gaitFoot(g, -1, rk, gS).c);
  // 달리기: 디딘 발 위에서 눌렸다가(가장 낮음) 차고 나가 떠요 · 걷기: 디딘 다리 위를 지날 때 가장 높아요
  const bobZ = K * (rk * .08 * (1 - c) + (1 - rk) * .045 * c), dip = K * (rk * .07 * c + (1 - rk) * .04 * (1 - c));
  const swing = Math.cos(g) * (.4 + .2 * rk) * K;
  const armL = bow ? 1.1 : shield ? .75 : .08 + swing + breathe * .02;
  const idle = { crouch: .08 + K * .08 + dip - breathe * .015, lean: K * (.1 + .14 * rk), stance: .16 * (1 - K), armR: .3 - swing * .9 + K * .1,
    armL, bendR: .18 + K * (.45 + .3 * rk), bendL: .2 + (bow || shield ? 0 : K * (.45 + .3 * rk)), z: bobZ, gait: g, gaitK: K, runK: rk, gaitS: gS, stepRel: p.stepRel || 0,
    twist: -Math.cos(g) * (.12 + .1 * rk) * K, shift: .05 * K - breathe * .01, look: lookAt(p) };
  if (p.atk > 0 && p.act) {
    const P = ACT_POSES[p.act.kind] || ACT_POSES.slash, ph = swingPhase(p);
    let wind = { ...P.WIND }, cut = { ...P.CUT };
    if (p.offTurn) {
      // the off-hand dagger: the left arm does the work, the right hangs back
      wind = { ...wind, armL: P.WIND.armR, armR: .1 }; cut = { ...cut, armL: P.CUT.armR, armR: -.3 };
    } else if (shield && !bow) { wind.armL = .9; cut.armL = .9; }
    const keep = o => ({ ...o, gait: idle.gait, gaitK: idle.gaitK * .6, runK: idle.runK, gaitS: idle.gaitS, stepRel: idle.stepRel, z: idle.z * .5, look: 0 });
    if (ph.phase === 'wind') return keep(mixPose(idle, wind, EASE.outQuad(ph.w)));
    if (ph.phase === 'cut') return keep(mixPose(wind, cut, EASE.outQuart(ph.k)));
    return keep(mixPose(cut, idle, EASE.inOutQuad(ph.r)));
  }
  return idle;
}
// the dive roll, in four beats:
//  throw  — push off, the body stretches out nearly flat, arms reaching ahead, legs trailing, a low hop
//  land   — hands and shoulder meet the ground, the body starts to turn over
//  roll   — tucked, head over heels, one full turn along the ground
//  rise   — come up out of a crouch, already leaning into the next step
const ROLL_LAND = .26, ROLL_UP = .72;
function rollPose(k) {
  const still = { gait: 0, gaitK: 0, bendR: .4, bendL: .4 };
  if (k < ROLL_LAND) {
    const a = k / ROLL_LAND, e = EASE.outQuad(a), hop = Math.sin(a * Math.PI) * .3;
    return { ...still, crouch: .15 + e * .1, lean: .2 + e * 1.05, stance: .3 - e * .55, armR: .4 + e * 2.1, armL: .4 + e * 2.1, bendR: .15, bendL: .15,
      z: hop + e * .05, pitch: e * .55, pivotZ: 1, free: true };
  }
  if (k < ROLL_UP) {
    const a = (k - ROLL_LAND) / (ROLL_UP - ROLL_LAND), e = EASE.inOutQuad(a);
    const tuck = Math.sin(Math.min(1, a * 1.6) * Math.PI / 2);   // curls up quickly after landing
    return { ...still, crouch: .25 + tuck * .65, lean: 1.25 - tuck * .65, stance: -.25 + tuck * .4, armR: 2.5 - tuck * 1.4, armL: 2.5 - tuck * 1.6, bendR: .15 + tuck * 1.2, bendL: .15 + tuck * 1.2,
      z: -.42 + Math.sin(a * Math.PI) * .06, pitch: .55 + e * (Math.PI * 2 - .55), pivotZ: .95, free: true };
  }
  const a = (k - ROLL_UP) / (1 - ROLL_UP), e = EASE.outQuad(a);
  return { ...still, crouch: .9 - e * .72, lean: .6 - e * .4, stance: .15 + e * .05, armR: 1.1 - e * .8, armL: .9 - e * .8, bendR: 1.35 - e * 1, bendL: 1.35 - e * 1,
    z: -.42 * (1 - e) * (1 - e), pitch: 0, pivotZ: .95, free: a < .3 };
}
// 깨어나기: flat on the straw mat, breathing; a twitch of the hand; curls up onto the knees; a hand to the aching head,
// a look round the strange room; then pushes up onto the feet the way the dive roll comes out of its crouch
const WAKE_T = 5.4;
function wakePose(t) {
  const still = { gait: 0, gaitK: 0 };
  const LIE = { ...still, pitch: -Math.PI / 2, pivotZ: .32, z: 0, crouch: 0, lean: 0, stance: .06, armR: .1, armL: .1, bendR: .1, bendL: .1 };
  const KNEEL = { ...still, pitch: 0, pivotZ: .95, z: -.42, crouch: .9, lean: .6, stance: .15, armR: 1.1, armL: .9, bendR: 1.35, bendL: 1.35 };
  const DAZE = { ...KNEEL, lean: .42, armL: 2.75, bendL: 2.25 };
  const STAND = { ...still, pitch: 0, pivotZ: .95, z: 0, crouch: .05, lean: .05, stance: .2, armR: 0, armL: .08, bendR: .18, bendL: .2 };
  if (t < 2.4) { const o = { ...LIE }; o.z = Math.max(0, Math.sin(t * 2.6)) * .02;   // 숨: the chest rises and falls
    if (t > 1.5 && t < 2.2) { const k = Math.sin((t - 1.5) / .7 * Math.PI); o.armR = .1 + k * .55; o.bendR = .1 + k * .8; }   // 손가락이 꿈틀
    return o; }
  if (t < 3.5) { const k = EASE.inOutQuad((t - 2.4) / 1.1), o = mixPose(LIE, KNEEL, k); o.z = lerp(0, -.42, k) + Math.sin(k * Math.PI) * .1; return o; }
  if (t < 4.4) return mixPose(KNEEL, DAZE, Math.sin(Math.min(1, (t - 3.5) / .35) * Math.PI / 2));
  return mixPose(DAZE, STAND, EASE.outQuad(Math.min(1, (t - 4.4) / (WAKE_T - 4.4 - .1))));
}
function drawWakeMat() {
  // 짚자리: the straw mat they laid you on, a rolled blanket for a pillow
  const m = G.wakeMat, fx = Math.cos(m.yaw), fy = Math.sin(m.yaw), sx = -fy, sy = fx, cx = m.x - fx * .85, cy = m.y - fy * .85;
  obb([cx, cy, .03], [fx * 1.35, fy * 1.35, 0], [sx * .6, sy * .6, 0], [0, 0, .03], [168, 140, 88], 'rough');
  for (let k = -5; k <= 5; k++) capsule([cx + fx * k * .24 - sx * .58, cy + fy * k * .24 - sy * .58, .07], [cx + fx * k * .24 + sx * .58, cy + fy * k * .24 + sy * .58, .07], .015, .015, () => [128, 104, 62], 'solid');   // 엮은 짚 줄
  capsule([m.x - fx * 2.05 - sx * .45, m.y - fy * 2.05 - sy * .45, .16], [m.x - fx * 2.05 + sx * .45, m.y - fy * 2.05 + sy * .45, .16], .15, .15, () => [124, 54, 46], 'cloth');   // 담요 베개
  castShadow(cx, cy, .05, .9, .6);
}
// the engine's figure(), extended so armor can recolor and reshape parts, and both hands are returned
function heroFigure(px, py, yaw, pose, t) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, base = pose.z || 0;
  // pitch: the whole body turns head-over-heels about a point in the belly (for the dive roll)
  const pitch = pose.pitch || 0, pc = Math.cos(pitch), ps = Math.sin(pitch), pz = pose.pivotZ == null ? 1 : pose.pivotZ;
  const P = pitch ? (a, b, c) => { const da = a, dc = c - pz, a2 = da * pc + dc * ps, c2 = pz - da * ps + dc * pc; return [px + fx * a2 + sx * b, py + fy * a2 + sy * b, c2 + base]; }
    : (a, b, c) => [px + fx * a + sx * b, py + fy * a + sy * b, c + base];
  const add = dynamicAdd;
  const shirt = z => (Math.floor(z * 3.2) % 2 ? t.shirt : t.stripe);
  const legs = () => t.legs, skin = () => t.skin, boot = () => t.boot, glove = () => t.glove;
  const crouch = pose.crouch || 0, lean = pose.lean || 0;
  // 체중 이동: shift slides the hips (and everything above) forward or back over planted feet
  const hipZ = 1.28 - crouch * .4, hipA = -crouch * .15 + (pose.shift || 0);
  const shA = hipA + Math.sin(lean) * .95, shZ = hipZ + Math.cos(lean) * .95;
  const neck = P(shA, 0, shZ + .08), head = P(shA + Math.sin(lean) * .32, 0, shZ + .36);
  // 고개: the face can turn on its own (look), ahead of the shoulders; hair, eyes, nose and helm follow the face
  const lk = pitch ? 0 : clamp((pose.look ?? 0) + (pose.twist || 0) * .6, -1.3, 1.3), lc = Math.cos(lk), ls = Math.sin(lk);
  const hfx = fx * lc + sx * ls, hfy = fy * lc + sy * ls, hsx = -hfy, hsy = hfx;
  const stance = pose.stance == null ? .2 : pose.stance;
  // each foot: the planted stance, blended with the step cycle; feet stay on the ground (z ≥ 0) even when the body bobs
  const K = pose.gaitK || 0, g = pose.gait || 0, rk = pose.runK == null ? 1 : pose.runK, gS = pose.gaitS || 1.5, rel = pose.stepRel || 0, rc = Math.cos(rel), rs = Math.sin(rel) * GAIT_SIDE;
  const leg = (side, rest, F) => {
    // F: gaitFoot — x along the way you're going (stance part moves back exactly as fast as the body goes forward)
    const lift = F.lift, heelUp = F.heel * .09 * K;   // 발끝으로 차고 나가기: the heel comes up, the toe stays down
    const fa = lerp(rest, F.x * rc, K), fb = side * .2 + F.x * rs * K, fz = .12 + lift * K + heelUp - base;
    // 골반: the hips turn a little against the shoulders (counter-twist), so the trunk winds up between them
    const hTw = pitch ? 0 : -(pose.twist || 0) * .35, hip = P(hipA - Math.sin(hTw) * side * .15, side * .15 * Math.cos(hTw), hipZ);
    const footZ = pose.free ? fz : Math.max(.12 - base, fz), foot = P(fa, fb, footZ);
    // the knee sits between hip and foot, pushed forward: more when the leg is lifted
    const knee = P((hipA + fa) / 2 + .14 + crouch * .2 + lift * .55 * K, side * .21 + (fb - side * .2) * .5, (hipZ + footZ) / 2 + .02 - crouch * .05);
    add(hip, knee, .17, .13, legs);
    const sandal = t.footKind === 'sandal';
    if (t.boot && !sandal) add(knee, foot, t.footKind === 'greave' ? .16 : .15, .12, boot, t.bootMat); else add(knee, foot, .13, .1, sandal ? skin : legs);
    if (sandal) add(lerp3(knee, foot, .82), lerp3(knee, foot, .88), .11, .11, boot, 'cloth');   // 짚신 끈
    if (t.bootTrim) add(lerp3(knee, foot, .15), lerp3(knee, foot, .22), .17, .17, () => t.bootTrim);
    // 발목: 든 발은 처음엔 발끝이 아래로(차고 나간 뒤), 내딛기 직전엔 발끝이 들려요(뒤꿈치로 딛기)
    const tz = footZ - .04 - heelUp - F.toe * .07 * K, toe = P(fa + .18 - Math.abs(F.toe) * .04 * K, fb, pose.free ? tz : Math.max(.08 - base, tz));
    add(foot, toe, t.boot ? .12 : .1, t.boot ? .11 : .09, t.boot ? boot : t.bare ? skin : () => SHOE, t.boot ? t.bootMat : 'solid');
  };
  leg(1, -stance * 1.2, gaitFoot(g, 1, rk, gS)); leg(-1, stance * 2, gaitFoot(g, -1, rk, gS));
  const tm = t.mat || 'solid';
  add(P(hipA, 0, hipZ), neck, .3, .32, shirt, tm);
  if (!pitch && tm === 'plate') {   // 가슴판
    const h0 = P(hipA, 0, hipZ + .05), h1 = neck, c = lerp3(h0, h1, .5), H = [(h1[0] - h0[0]) / 2, (h1[1] - h0[1]) / 2, (h1[2] - h0[2]) / 2];
    // 몸통은 둥근 그대로 두고, 앞에만 얇은 가슴판을 덧대요 (판금은 판, 사슬·가죽은 몸통 그대로)
    if (tm === 'plate') obb([c[0] + fx * .2, c[1] + fy * .2, c[2] + .06], [fx * .06, fy * .06, 0], [sx * .24, sy * .24, 0], H.map(v => v * .62), t.shirt, 'plate');
  }
  add(neck, head, .11, .12, skin);
  add(head, head, .24, .24, skin);
  if (t.helm) drawHelm(add, t, head, neck, hfx, hfy, hsx, hsy, fx, fy, pitch);
  else add([head[0] - hfx * .06, head[1] - hfy * .06, head[2] + .08], [head[0] - hfx * .06, head[1] - hfy * .06, head[2] + .08], .205, .205, () => t.hair);
  // the shoulders turn with the swing (twist) while the hips stay facing ahead
  const tw = pitch ? 0 : pose.twist || 0, tc = Math.cos(tw), ts = Math.sin(tw);
  const PU = tw ? (a, b, c) => P(a * tc - b * ts, a * ts + b * tc, c) : P;
  const shR = PU(shA, .36, shZ - .03), shL = PU(shA, -.36, shZ - .03);
  if (tw) add(lerp3(shR, shL, .12), lerp3(shR, shL, .88), .15, .15, shirt, tm);   // 어깨선: the yoke shows the chest turning
  const armR = pose.armR == null ? 0 : pose.armR, armL = pose.armL == null ? .08 : pose.armL;
  let elbowR = PU(shA + Math.sin(armR) * .46, .4, shZ - .03 - Math.cos(armR) * .46);
  // the forearm hangs from the elbow at the arm angle plus the bend
  const bendR = pose.bendR == null ? .18 : pose.bendR, bendL = pose.bendL == null ? .2 : pose.bendL;
  let handR = PU(shA + Math.sin(armR) * .46 + Math.sin(armR + bendR) * .49, .42, shZ - .03 - Math.cos(armR) * .46 - Math.cos(armR + bendR) * .49);
  let elbowL = PU(shA + Math.sin(armL) * .46, -.42, shZ - .03 - Math.cos(armL) * .46);
  let handL = PU(shA + Math.sin(armL) * .46 + Math.sin(armL + bendL) * .44, -.43, shZ - .03 - Math.cos(armL) * .46 - Math.cos(armL + bendL) * .44);
  // hands that hold something reach for it: two-bone IK from the shoulder, the elbow bending out and down
  if (pose.ikR && pose.ikRW > 0) [elbowR, handR] = reachArm(shR, elbowR, handR, pose.ikR, pose.ikRW, .46, .49, [sx, sy], [fx, fy]);
  if (pose.ikL && pose.ikLW > 0) [elbowL, handL] = reachArm(shL, elbowL, handL, pose.ikL, pose.ikLW, .46, .44, [-sx, -sy], [fx, fy]);
  if (G.player && px === G.player.x && py === G.player.y) { G._bowHand = handL; if (ST && ST.mainBase && ST.mainBase.kind === 'shoot') AZ = Math.max(.9, Math.min(1.8, handL[2])); }
  const vest = t.chestKind === 'vest' || t.chestKind === 'straw', armC = vest ? skin : shirt, armM = vest ? 'solid' : tm;   // 조끼·도롱이는 팔이 드러나요
  add(shR, elbowR, .12, .1, armC, armM); add(shL, elbowL, .12, .1, armC, armM);
  if (t.glove && t.handKind === 'wrap') { for (const [e, h] of [[elbowR, handR], [elbowL, handL]]) { add(e, h, .09, .08, skin); add(lerp3(e, h, .7), lerp3(e, h, .9), .1, .095, glove, 'cloth'); } }   // 손목띠: 감은 천만
  else if (t.glove) { add(elbowR, handR, .1, .1, glove, t.gloveMat); add(elbowL, handL, .1, .1, glove, t.gloveMat);
    if (t.handKind === 'mitten') { add(handR, handR, .13, .13, glove, 'fur'); add(handL, handL, .13, .13, glove, 'fur'); } }
  else { add(elbowR, handR, .09, .08, skin); add(elbowL, handL, .09, .08, skin); }
  if (t.cuff) { add(lerp3(elbowR, handR, .55), lerp3(elbowR, handR, .62), .12, .12, () => t.cuff); add(lerp3(elbowL, handL, .55), lerp3(elbowL, handL, .62), .12, .12, () => t.cuff); }
  if (t.pauldron) for (const sd of [1, -1]) { const q = PU(shA - .02, sd * .4, shZ + .06); obb(q, [fx * .17, fy * .17, 0], [sx * .13, sy * .13, -sd * .05], [0, 0, .07], t.pauldron, 'plate'); }   // 각진 어깨받이
  if (t.mat === 'fur') add(lerp3(shR, shL, .1), lerp3(shR, shL, .9), .17, .17, () => t.stripe, 'fur');   // 털 목도리
  if (t.chestKind === 'straw') for (const sd of [1, 0, -1]) add(P(shA - .02, sd * .3, shZ + .02), P(shA - .12, sd * .42, shZ - .5), .2, .14, shirt, 'fur');   // 도롱이: 어깨부터 늘어진 짚
  if (t.chestKind === 'robe') { add(shR, lerp3(shR, elbowR, .9), .14, .16, shirt, tm); add(shL, lerp3(shL, elbowL, .9), .14, .16, shirt, tm); }   // 법복: 넓은 소매
  if (t.mat === 'plate') add(P(shA + .26, 0, shZ - .1), P(hipA + .24, 0, hipZ + .2), .06, .05, () => t.shirt.map(v => Math.min(255, v + 40)), 'plate');   // 가슴판 능선
  if (t.belt) add(P(hipA + .02, .3, hipZ + .1), P(hipA + .02, -.3, hipZ + .1), .09, .09, () => t.belt);
  if (t.neck) { add(P(shA + .2, -.12, shZ - .02), P(shA + .26, 0, shZ - .16), .025, .025, () => [214, 176, 96]); add(P(shA + .26, 0, shZ - .2), P(shA + .26, 0, shZ - .2), .075, .075, () => t.neck); }
  if (t.ring) add(handR, handR, .06, .06, () => t.ring);
  if (!pitch) {
    if (t.tabard) add(P(shA + .17, 0, shZ - .12), P(hipA + .19, 0, hipZ - .18), .12, .07, () => t.tabard);   // a cloth panel down the front
    if (t.emblem) add(P(shA + .29, 0, shZ - .22), P(shA + .29, 0, shZ - .22), .075, .075, () => t.emblem);
    if (t.gauntlet) { add(lerp3(elbowR, handR, .3), lerp3(elbowR, handR, .45), .14, .14, () => t.gauntlet, t.gloveMat === 'leather' ? 'leather' : 'plate'); add(lerp3(elbowL, handL, .3), lerp3(elbowL, handL, .45), .14, .14, () => t.gauntlet, t.gloveMat === 'leather' ? 'leather' : 'plate'); }
    if (t.knee) for (const kn of [-1, 1]) add(P(hipA + .2 + crouch * .2, kn * .21, (hipZ + .12) / 2 + .04), P(hipA + .2 + crouch * .2, kn * .21, (hipZ + .12) / 2 + .04), .1, .1, () => t.knee, 'plate');
  }
  if (!pitch) {   // 디테일: tunic skirt flaring over the hips, a cross strap with a pouch, a nose, hair that swings behind
    const sk = () => t.stripe, sw = Math.sin(g) * .05 * K;
    const ck = t.chestKind, sl = t.robe ? .85 : ck === 'coat' || ck === 'straw' ? .66 : t.mat === 'mail' ? .5 : ck === 'vest' ? .2 : .34, sm = ck === 'straw' ? 'fur' : t.mat === 'plate' ? 'plate' : t.mat === 'mail' ? 'mail' : t.mat === 'fur' ? 'fur' : 'cloth';   // 로브는 발목까지, 사슬은 무릎까지
    if (t.bare) {   // 허리천: a wrap of sackcloth round the hips, a frayed flap front and back that swings with the stride
      const LC = () => [84, 62, 42], LD = () => [62, 46, 32];
      add(P(hipA + .02, .27, hipZ + .02), P(hipA + .02, -.27, hipZ + .02), .17, .17, LC, 'cloth');
      for (const fb of [.22, -.22]) add(P(hipA + fb, .2, hipZ + .02), P(hipA + fb, -.2, hipZ + .02), .13, .13, LC, 'cloth');   // 앞뒤로 두른 천
      add(P(hipA + .2, 0, hipZ), P(hipA + .26 - .06 * K + sw * .5, 0, hipZ - .4), .1, .08, LD, 'cloth');
      add(P(hipA - .18, 0, hipZ), P(hipA - .26 - .04 * K, 0, hipZ - .32), .1, .08, LD, 'cloth');
      add(P(hipA + .08, .2, hipZ + .08), P(hipA + .1, .23, hipZ - .14), .04, .03, () => [150, 124, 92], 'cloth');   // 매듭
    } else {
    for (const sd of [-1, 0, 1]) add(P(hipA + sd * .02, sd * .2, hipZ + .05), P(hipA - .04 * K + (sd ? 0 : .06), sd * (.28 + (t.robe ? .06 : 0)) + sw, hipZ - sl), .16, t.robe ? .17 : .13, sk, sm);
    add(P(shA + .14, .28, shZ - .04), P(hipA + .16, -.26, hipZ + .14), .04, .04, () => [96, 66, 40]);
    add(P(hipA + .05, -.3, hipZ + .05), P(hipA + .05, -.3, hipZ + .05), .1, .1, () => [120, 84, 50]);
    }
    add([head[0] + hfx * .23, head[1] + hfy * .23, head[2] - .04], [head[0] + hfx * .25, head[1] + hfy * .25, head[2] - .06], .045, .04, skin);
    if (!t.helm) {
      const bk = Math.sin(G.time * 3 + g) * .04 + .1 * K, hs = t.hairStyle || 0;
      if (hs === 0) add([head[0] - hfx * .2, head[1] - hfy * .2, head[2] + .05], [head[0] - hfx * (.36 + bk), head[1] - hfy * (.36 + bk), head[2] - .3], .1, .06, () => t.hair);
      if (hs === 2) { add([head[0] - hfx * .14, head[1] - hfy * .14, head[2]], [head[0] - hfx * (.24 + bk), head[1] - hfy * (.24 + bk), head[2] - .55], .2, .14, () => t.hair);
        add([head[0] + hsx * .2, head[1] + hsy * .2, head[2]], [head[0] + hsx * .22 - hfx * .05, head[1] + hsy * .22 - hfy * .05, head[2] - .3], .07, .05, () => t.hair);
        add([head[0] - hsx * .2, head[1] - hsy * .2, head[2]], [head[0] - hsx * .22 - hfx * .05, head[1] - hsy * .22 - hfy * .05, head[2] - .3], .07, .05, () => t.hair); }
      if (hs === 1) add([head[0] - hfx * .1, head[1] - hfy * .1, head[2] + .2], [head[0] - hfx * .1, head[1] - hfy * .1, head[2] + .2], .2, .2, () => t.hair);
      add([head[0] + hfx * .14 + hsx * .1, head[1] + hfy * .14 + hsy * .1, head[2] + .2], [head[0] + hfx * .2 - hsx * .08, head[1] + hfy * .2 - hsy * .08, head[2] + .12], .07, .06, () => t.hair);
    }
  }
  if (t.bare && pitch) { add(P(hipA + .02, .27, hipZ + .02), P(hipA + .02, -.27, hipZ + .02), .17, .17, () => [84, 62, 42], 'cloth'); for (const fb of [.22, -.22]) add(P(hipA + fb, .2, hipZ + .02), P(hipA + fb, -.2, hipZ + .02), .13, .13, () => [84, 62, 42], 'cloth'); }
  if (t.eyes && !pitch) {   // eyes and brow, so the face reads which way you look
    const ez = head[2] + .02, ef = .21;
    add([head[0] + hfx * ef + hsx * .09, head[1] + hfy * ef + hsy * .09, ez], [head[0] + hfx * ef + hsx * .09, head[1] + hfy * ef + hsy * .09, ez], .04, .04, () => t.eyes);
    add([head[0] + hfx * ef - hsx * .09, head[1] + hfy * ef - hsy * .09, ez], [head[0] + hfx * ef - hsx * .09, head[1] + hfy * ef - hsy * .09, ez], .04, .04, () => t.eyes);
  }
  if (t.cape && !pitch) {   // the cloak hangs from the shoulders, streams back with speed and flutters with the stride
    const fl = Math.sin(G.time * 7 + g) * .08 * K, sway = Math.sin(g) * .06 * K, ct = () => t.cape;
    let prev = [P(shA - .2, .3, shZ), P(shA - .2, -.3, shZ)];
    for (let i = 1; i <= 3; i++) {
      const d = i / 3, a = shA - .22 - d * (.12 + K * .55) - d * d * fl * 3, z = shZ - d * (1.05 - K * .3), wd = .32 + d * .1;
      const cur = [P(a, wd + sway * d, z), P(a, -wd + sway * d, z)];
      add(prev[0], cur[0], .1, .1, ct); add(prev[1], cur[1], .1, .1, ct); add(lerp3(prev[0], prev[1], .5), lerp3(cur[0], cur[1], .5), .14, .14, ct);
      if (i === 3) add(cur[0], cur[1], .06, .06, () => t.capeEdge);
      prev = cur;
    }
    add(P(shA - .05, .3, shZ + .04), P(shA - .05, -.3, shZ + .04), .1, .1, () => t.capeEdge);   // the clasp band at the collar
  }
  if (t.relic) { add(P(hipA, -.32, hipZ + .02), P(hipA + .02, -.36, hipZ - .14), .02, .02, () => [214, 176, 96]); add(P(hipA + .02, -.37, hipZ - .22), P(hipA + .02, -.37, hipZ - .22), .1, .1, () => t.relic); }
  return { handR, handL, head, fx, fy, sx, sy };
}
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// two-bone arm: from shoulder S to the target T (blended in by w), elbow pushed toward `out` (the arm's own side) and down
function reachArm(S, E0, H0, T, w, a, b, out, fwd) {
  let H = lerp3(H0, T, w);
  let dx = H[0] - S[0], dy = H[1] - S[1], dz = H[2] - S[2], d = Math.hypot(dx, dy, dz) || 1e-3;
  const max = a + b - .02;
  if (d > max) { H = [S[0] + dx / d * max, S[1] + dy / d * max, S[2] + dz / d * max]; dx = H[0] - S[0]; dy = H[1] - S[1]; dz = H[2] - S[2]; d = max; }
  const ux = dx / d, uy = dy / d, uz = dz / d;
  let nx = out[0] * .8 - fwd[0] * .25, ny = out[1] * .8 - fwd[1] * .25, nz = -.7;
  const dot = nx * ux + ny * uy + nz * uz; nx -= ux * dot; ny -= uy * dot; nz -= uz * dot;
  const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const along = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - along * along));
  const E = [S[0] + ux * along + nx * h, S[1] + uy * along + ny * h, S[2] + uz * along + nz * h];
  return [lerp3(E0, E, w), H];
}
const GRIP_LEN = { stab: .5, slash: .95, cleave: 1.2, smash: .85, thrust: 1.0, staff: .95 };   // hand to tip
// where the weapon tip is during a swing (or at rest), for each kind of weapon
function weaponTip(p, kindName, hand, reach, k, fx, fy) {
  const at = (a, r, z) => [p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, z];
  if (k == null) {
    const len = { stab: .55, slash: 1.05, cleave: 1.35, smash: .95, thrust: 1.2 }[kindName] || 1;
    // 걷기 무기 자세: heavy weapons ride on the shoulder and bounce with each step; blades are carried low,
    // point trailing back, swinging a little against the stride; standing still the weapon stands up
    const K = p.gaitK || 0, g = p.walk || 0, bob = Math.abs(Math.cos(g)) * .1 * K, sw = Math.cos(g) * .25 * K;
    if (kindName === 'thrust') return [hand[0] + fx * lerp(1.3, .7, K) - fy * .2 * K, hand[1] + fy * lerp(1.3, .7, K) + fx * .2 * K, hand[2] + lerp(1.0, .55, K) + bob];
    const heavy = kindName === 'cleave' || kindName === 'smash';
    const back = heavy ? lerp(-.35, -.55 - sw * .3, K) : lerp(.35, -.55 + sw, K), up = heavy ? lerp(len, len * .62 + bob, K) : lerp(len, len * .35 - bob * .5, K);
    const side = heavy ? .25 * K : .3 * K;
    return [hand[0] + fx * back - fy * side, hand[1] + fy * back + fx * side, hand[2] + up];
  }
  const d = p.atkDir;
  switch (kindName) {
    case 'stab': return at(p.yaw + (k * 1.0 - .5) * d, reach * (.75 + .25 * Math.sin(k * Math.PI)), 1.25 - .15 * k);
    case 'cleave': return at(p.yaw + (k * 3.4 - 1.7) * d, reach, lerp(2.3, .75, EASE.inOutQuad(clamp((k - BACK) / .9, 0, 1))));   // from over the shoulder, down through
    case 'smash': {   // 포물선 내려찍기: the head swings up over the shoulder and falls in a round arc to the ground in front
      const th = lerp(-.4, 2.3, Math.pow(clamp(k, 0, 1), 1.5));
      return at(p.yaw + .25 * d * (1 - k), .15 + reach * .85 * Math.sin(th), Math.max(.3, 1.2 + 1.25 * Math.cos(th)));
    }
    case 'staff': return at(p.yaw + .35 * (1 - k), reach * (.55 + .3 * k), 2.3 - .7 * clamp(k, 0, 1));
    case 'thrust': { const e = k < .45 ? k / .45 : 1 - (k - .45) / .55 * .6; return at(p.yaw, .5 + (reach - .5) * e, 1.0); }
    default: return at(p.yaw + (k * 2.6 - 1.3) * d, reach, lerp(1.8, .85, clamp((k - BACK) / (OVER - BACK), 0, 1)));   // a diagonal cut, high to low
  }
}
/* 무기 외형: each base gets a look from its own id and picture: curve, ripple, spikes, guard width, a gem for good ones */
const weaponLooks = new Map();
function weaponLook(item) {
  const id = item.base, b = BASES[id];
  let L = weaponLooks.get(id);
  if (!L) {
    let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const v = h % 4, main = iconMainColor(id), acc = iconAccent(id), mx = Math.max(...main);
    const metalish = Math.max(...main) - Math.min(...main) < 50;
    L = {
      v, bend: v === 1 ? .12 : v === 3 ? -.06 : 0, wave: v === 3 && b.kind !== 'stab', spikes: v === 2 && (b.kind === 'cleave' || b.fixed),
      wide: v === 3 ? 1.25 : v === 1 ? .9 : 1, guardW: v === 2 ? .3 : v === 1 ? .14 : .2,
      blade: metalish && mx > 120 ? main : STEEL, grip: null, guard: acc,
      edge: b.region >= 3 || b.fixed ? acc : null, gem: b.fixed || b.region >= 4 ? acc : null,
    };
    // 외형 지정(form): new bases name their silhouette outright
    const F = b.form;
    if (F === 'stiletto') Object.assign(L, { bend: 0, wave: false, wide: .6, spikes: false });
    else if (F === 'kris') Object.assign(L, { bend: 0, wave: true, wide: 1.1 });
    else if (F === 'kukri') Object.assign(L, { bend: .22, wave: false, wide: 1.3 });
    else if (F === 'saber') Object.assign(L, { bend: .17, wave: false, wide: 1, guardW: .16 });
    else if (F === 'broad') Object.assign(L, { bend: 0, wave: false, wide: 1.5, guardW: .3 });
    else if (F === 'rapier') Object.assign(L, { bend: 0, wave: false, wide: .5, guardW: .1, basket: true });
    else if (F === 'falchion') Object.assign(L, { bend: .1, wave: false, wide: 1.35, flare: true });
    else if (F === 'zwei') Object.assign(L, { bend: 0, wave: false, wide: 1, guardW: .36, spikes: true });
    else if (F === 'morning') Object.assign(L, { v: 1 });
    else if (F === 'hammer') Object.assign(L, { v: 2 });
    if (b.blade) L.blade = b.blade;
    weaponLooks.set(id, L);
  }
  return L;
}
function drawHeld(item, hand, tip, fx, fy) {
  const b = item ? BASES[item.base] : null, id = item ? item.base : 'fist';
  if (id === 'fist') return;
  const grip = (f, col, r) => { const g = lerp3(hand, tip, f); dynamicAdd(hand, g, r, r, () => col, 'leather'); return g; };
  const WL = weaponLook(item);
  const BL = b.blade || WL.blade;   // every base has its own blade colour, shape and fittings
  const side = () => { const dx = tip[0] - hand[0], dy = tip[1] - hand[1], n = Math.hypot(dx, dy) || 1; return [-dy / n, dx / n]; };
  // a blade that can curve (bend) or ripple (wave): a chain of short capsules from g to tip
  const bladeChain = (g, w0, w1, col) => {
    const [cx, cy] = side(), N = 6; let prev = g;
    for (let k = 1; k <= N; k++) {
      const t = k / N, base = lerp3(g, tip, t), off = WL.bend * Math.sin(t * Math.PI) * .9 + (WL.wave ? Math.sin(t * 18) * .035 : 0);
      const q = [base[0] + cx * off, base[1] + cy * off, base[2]];
      { const H = [(q[0] - prev[0]) / 2, (q[1] - prev[1]) / 2, (q[2] - prev[2]) / 2], hl = Math.hypot(...H) || 1, wd = lerp(w0, w1, t - .5 / N) * 1.25;
        const dn = [H[0] / hl, H[1] / hl, H[2] / hl], th = [dn[1] * 0 - dn[2] * cy, dn[2] * cx - dn[0] * 0, dn[0] * cy - dn[1] * cx];   // 납작한 칼날: wide across, thin through
        obb(lerp3(prev, q, .5), [cx * wd, cy * wd, 0], [th[0] * .018, th[1] * .018, th[2] * .018], [H[0] * 1.08, H[1] * 1.08, H[2] * 1.08], col, 'blade'); }
      prev = q;
    }
    if (WL.spikes) for (let k = 1; k <= 3; k++) { const q = lerp3(g, tip, k / 4); capsule(q, [q[0] - cx * .16, q[1] - cy * .16, q[2] + .04], .035, .01, () => col, 'solid'); }
    if (WL.edge) { const q = lerp3(g, tip, .55); sphere(q[0], q[1], q[2] + .02, .045, WL.edge, 'gloss'); }
  };
  const pommel = () => { if (WL.gem) sphere(hand[0] - (tip[0] - hand[0]) * .08, hand[1] - (tip[1] - hand[1]) * .08, hand[2] - (tip[2] - hand[2]) * .08, .055, WL.gem, 'gloss'); };
  if (b.kind === 'stab') { const g = grip(.2, b.grip || WL.grip || REED, .06); bladeChain(g, .06, .02, BL); pommel(); }
  else if (b.kind === 'slash') {
    const g = grip(.13, b.grip || WL.grip || GRIP, .065);
    const [cx0, cy0] = side(), gw = WL.guardW, cx = cx0 * gw, cy = cy0 * gw;
    capsule([g[0] - cx, g[1] - cy, g[2]], [g[0] + cx, g[1] + cy, g[2] + (WL.v === 2 ? .06 : 0)], .045, .045, () => b.guard || WL.guard, 'plate');
    if (WL.basket) sphere(g[0], g[1], g[2], .09, b.guard || WL.guard, 'plate');   // 바구니 손잡이
    bladeChain(g, .075 * WL.wide, .045 * WL.wide, BL); pommel();
  } else if (b.kind === 'cleave') {
    const g = grip(.18, b.grip || WL.grip || WOOD_DARK, .07);
    const [cx0, cy0] = side(), cx = cx0 * (WL.guardW + .08), cy = cy0 * (WL.guardW + .08);
    capsule([g[0] - cx, g[1] - cy, g[2]], [g[0] + cx, g[1] + cy, g[2]], .05, .05, () => b.guard || WL.guard, 'plate');
    bladeChain(g, (WL.flare ? .08 : .11) * WL.wide, (WL.flare ? .12 : .06) * WL.wide, BL); pommel();
  } else if (b.kind === 'smash') {
    const g = lerp3(hand, tip, .78);
    dynamicAdd(hand, g, .06, .07, () => b.shaft || WOOD, 'wood');
    if (b.axe) {   // a broad blade on one side, a spike on the other
      const dx = tip[0] - hand[0], dy = tip[1] - hand[1], n = Math.hypot(dx, dy) || 1, cx = -dy / n, cy = dx / n;
      // 도끼 날: a flat wedge out to one side, its cutting edge brighter
      obb([tip[0] + cx * .24, tip[1] + cy * .24, tip[2] + .02], [cx * .2, cy * .2, 0], [-cy * .025, cx * .025, 0], [0, 0, .2], b.head, 'blade');
      obb([tip[0] + cx * .43, tip[1] + cy * .43, tip[2] + .02], [cx * .025, cy * .025, 0], [-cy * .03, cx * .03, 0], [0, 0, .24], [240, 236, 228], 'blade');
      if (b.form === 'double') {   // 양날도끼: a second blade where the spike would be
        obb([tip[0] - cx * .24, tip[1] - cy * .24, tip[2] + .02], [cx * .2, cy * .2, 0], [-cy * .025, cx * .025, 0], [0, 0, .2], b.head, 'blade');
        obb([tip[0] - cx * .43, tip[1] - cy * .43, tip[2] + .02], [cx * .025, cy * .025, 0], [-cy * .03, cx * .03, 0], [0, 0, .24], [240, 236, 228], 'blade');
        capsule([tip[0], tip[1], tip[2]], [tip[0], tip[1], tip[2] + .22], .05, .015, () => b.head, 'plate');
      } else capsule([tip[0], tip[1], tip[2]], [tip[0] - cx * .22, tip[1] - cy * .22, tip[2] + .05], .06, .02, () => b.head, 'solid');
    } else if (b.head && !b.form) {   // the anchor: a crossbar with curled flukes
      const dx = tip[0] - hand[0], dy = tip[1] - hand[1], n = Math.hypot(dx, dy) || 1, cx = -dy / n * .26, cy = dx / n * .26;
      capsule([tip[0] - cx, tip[1] - cy, tip[2]], [tip[0] + cx, tip[1] + cy, tip[2]], .1, .1, () => b.head, 'plate');
      for (const sd of [-1, 1]) sphere(tip[0] + cx * sd * 1.1, tip[1] + cy * sd * 1.1, tip[2] + .1, .08, b.head, 'solid');
      sphere(tip[0], tip[1], tip[2] - .06, .1, [80, 82, 88], 'solid');
    } else if (WL.v === 1 || WL.v === 3) {   // a flanged mace: a metal ball with spikes all round
      sphere(tip[0], tip[1], tip[2], .17, b.head || WL.blade, 'gloss');
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; capsule([tip[0], tip[1], tip[2]], [tip[0] + Math.cos(a) * .26, tip[1] + Math.sin(a) * .26, tip[2] + (k % 2 ? .1 : -.06)], .05, .015, () => WL.blade, 'plate'); }
      capsule([tip[0], tip[1], tip[2]], [tip[0], tip[1], tip[2] + .3], .05, .015, () => WL.blade, 'plate');
      if (WL.gem) sphere(tip[0], tip[1], tip[2] + .05, .06, WL.gem, 'gloss');
    } else if (WL.v === 2) {   // a war hammer: a squared head across the shaft
      const [cx, cy] = side();
      obb(tip, [cx * .24, cy * .24, 0], [-cy * .12, cx * .12, 0], [0, 0, .12], WL.blade, 'plate');   // 망치 머리: a squared block
      capsule([tip[0] + cx * .22, tip[1] + cy * .22, tip[2]], [tip[0] + cx * .34, tip[1] + cy * .34, tip[2] - .06], .07, .03, () => WL.blade, 'plate');
    } else {
      sphere(tip[0], tip[1], tip[2], .2, WOOD_DARK, 'wood');
      sphere(tip[0] + .08, tip[1] - .05, tip[2] + .12, .07, [80, 58, 38], 'wood');
    }
    castShadow(tip[0], tip[1], tip[2], .2, 1, 0);
  } else if (b.kind === 'staff') {   // 지팡이: a long shaft past the hand, a claw of wood holding a glowing stone
    const dx = tip[0] - hand[0], dy = tip[1] - hand[1], dz = tip[2] - hand[2], n = Math.hypot(dx, dy, dz) || 1, ux = dx / n, uy = dy / n, uz = dz / n;
    tip = [hand[0] + ux * GRIP_LEN.staff, hand[1] + uy * GRIP_LEN.staff, hand[2] + uz * GRIP_LEN.staff];   // 길이 고정: 손에서 늘 같은 거리
    const back = [hand[0] - ux * .75, hand[1] - uy * .75, hand[2] - uz * .75], head = [tip[0] - ux * .1, tip[1] - uy * .1, tip[2] - uz * .1];
    dynamicAdd(back, head, .045, .055, () => b.shaft || WOOD, 'wood');
    const px = -uy * .12, py = ux * .12, F = b.form;
    if (F === 'crystal') {   // 수정 지팡이: a tall faceted crystal standing on the shaft instead of a claw
      const oc = staffOrb(b), gl = .7 + Math.sin(G.time * 4) * .1;
      obb([tip[0], tip[1], tip[2] + .2], [px * .9, py * .9, 0], [-py * .9, px * .9, 0], [ux * .05, uy * .05, .26], oc, 'ice');
      capsule([tip[0], tip[1], tip[2] + .44], [tip[0], tip[1], tip[2] + .62], .1, .005, () => oc, 'ice');
      for (const sd of [-1, 1]) capsule([tip[0], tip[1], tip[2] + .05], [tip[0] + px * sd * 1.6, tip[1] + py * sd * 1.6, tip[2] + .3], .04, .01, () => oc, 'ice');
      sphere(tip[0], tip[1], tip[2] + .12, .04 * gl, [255, 255, 255], 'gloss');
      if (Math.random() < .2) G.sparks.push({ x: tip[0], y: tip[1], z: tip[2] + .3, vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, vz: .8, t: 0, life: .35, color: oc, small: true });
      return;
    }
    if (F === 'crook') {   // 굽은 지팡이: the top curls over in a hook, the stone hanging inside it
      let prev = head; for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI * 1.1, q = [head[0] + ux * Math.sin(a) * .22 + px * (1 - Math.cos(a)) * 1.4, head[1] + uy * Math.sin(a) * .22 + py * (1 - Math.cos(a)) * 1.4, head[2] + Math.sin(a) * .25]; capsule(prev, q, .04, .035, () => b.shaft || WOOD_DARK, 'wood'); prev = q; }
      const oc = staffOrb(b); sphere(head[0] + px * 1.6, head[1] + py * 1.6, head[2] + .05, .08 + Math.sin(G.time * 5) * .01, oc, 'gloss');
      return;
    }
    if (F === 'ring') {   // 고리 지팡이: a metal ring round the stone, turning slowly
      const oc = staffOrb(b), t = G.time * 1.5; let prev = null;
      for (let k = 0; k <= 10; k++) { const a = k / 10 * 6.283, q = [tip[0] + Math.cos(a) * .17 * Math.cos(t), tip[1] + Math.sin(a) * .17, tip[2] + .06 + Math.cos(a) * .17 * Math.sin(t)]; if (prev) capsule(prev, q, .022, .022, () => [210, 190, 130], 'plate'); prev = q; }
      sphere(tip[0], tip[1], tip[2] + .06, .09 + Math.sin(G.time * 5) * .012, oc, 'gloss');
      return;
    }
    for (const sd of [-1, 1]) capsule([head[0] - ux * .12 + px * sd * .4, head[1] - uy * .12 + py * sd * .4, head[2] - uz * .12], [tip[0] + px * sd, tip[1] + py * sd, tip[2] + .08], .035, .02, () => b.shaft || WOOD_DARK, 'wood');
    const oc = staffOrb(b), pulse = .1 + Math.sin(G.time * 5) * .012;
    sphere(tip[0], tip[1], tip[2] + .04, pulse, oc, 'gloss');
    sphere(tip[0] - .03, tip[1] - .03, tip[2] + .09, .035, [255, 255, 255], 'gloss');
    if (Math.random() < .25) G.sparks.push({ x: tip[0], y: tip[1], z: tip[2] + .05, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, vz: .8 + Math.random(), t: 0, life: .35, color: oc, small: true });
  } else if (b.kind === 'thrust') {
    const dx = tip[0] - hand[0], dy = tip[1] - hand[1], dz = tip[2] - hand[2], n = Math.hypot(dx, dy, dz) || 1;
    const back = [hand[0] - dx / n * .7, hand[1] - dy / n * .7, hand[2] - dz / n * .7];
    const tipBase = [tip[0] - dx / n * .3, tip[1] - dy / n * .3, tip[2] - dz / n * .3];
    dynamicAdd(back, tipBase, .05, .05, () => b.shaft || WOOD, 'wood');
    const F = b.form;
    if (F === 'glaive') {   // 언월도: a long curved blade riding the end of the pole
      const px = -dy / n, py = dx / n; let prev = tipBase;
      for (let k = 1; k <= 5; k++) { const t = k / 5, q = [lerp(tipBase[0], tip[0] + dx / n * .25, t) + px * Math.sin(t * Math.PI) * .12, lerp(tipBase[1], tip[1] + dy / n * .25, t) + py * Math.sin(t * Math.PI) * .12, lerp(tipBase[2], tip[2] + dz / n * .25, t)];
        const H = [(q[0] - prev[0]) / 2, (q[1] - prev[1]) / 2, (q[2] - prev[2]) / 2], w = .1 * (1 - t * .7);
        obb(lerp3(prev, q, .5), [px * w, py * w, 0], [0, 0, .02], H, BL, 'blade'); prev = q; }
    } else if (F === 'halberd') {   // 미늘창: a spear point with an axe blade and a back hook
      const px = -dy / n, py = dx / n;
      capsule(tipBase, tip, .06, .015, () => BL, 'blade');
      obb([tipBase[0] + px * .17, tipBase[1] + py * .17, tipBase[2]], [px * .15, py * .15, 0], [dx / n * .02, dy / n * .02, 0], [dx / n * .14, dy / n * .14, .14], BL, 'blade');
      capsule(tipBase, [tipBase[0] - px * .2, tipBase[1] - py * .2, tipBase[2] + .06], .04, .01, () => BL, 'blade');
    } else if (F === 'trident') {
      capsule(tipBase, tip, .05, .015, () => BL, 'blade');
      const px = -dy / n * .15, py = dx / n * .15;
      capsule([tipBase[0] - px, tipBase[1] - py, tipBase[2]], [tipBase[0] + px, tipBase[1] + py, tipBase[2]], .035, .035, () => BL, 'plate');
      for (const sd of [-1, 1]) capsule([tipBase[0] + px * sd, tipBase[1] + py * sd, tipBase[2]], [tip[0] + px * sd - dx / n * .08, tip[1] + py * sd - dy / n * .08, tip[2] - dz / n * .08], .035, .012, () => BL, 'blade');
    } else capsule(tipBase, tip, .08 * WL.wide, .02, () => BL, 'blade');
    if (WL.v === 2 && !b.barbs && !F) {   // a trident: two more points beside the first
      const px = -dy / n * .14, py = dx / n * .14;
      for (const sd of [-1, 1]) capsule([tipBase[0] + px * sd, tipBase[1] + py * sd, tipBase[2]], [tip[0] + px * sd - dx / n * .12, tip[1] + py * sd - dy / n * .12, tip[2] - dz / n * .12], .04, .015, () => BL, 'blade');
    }
    if (WL.gem) sphere(tipBase[0], tipBase[1], tipBase[2], .05, WL.gem, 'gloss');
    if (b.barbs) {   // the harpoon's barbs, swept back from the point
      const px = -dy / n * .13, py = dx / n * .13;
      for (const sd of [-1, 1]) capsule([tipBase[0] + (tip[0] - tipBase[0]) * .45, tipBase[1] + (tip[1] - tipBase[1]) * .45, tipBase[2] + (tip[2] - tipBase[2]) * .45], [tipBase[0] + px * sd - dx / n * .08, tipBase[1] + py * sd - dy / n * .08, tipBase[2]], .03, .02, () => BL, 'solid');
    }
  }
}
function drawBow(p, hand, handR, look, k) {
  const fx = look.fx, fy = look.fy, c = [hand[0] + fx * .1, hand[1] + fy * .1, hand[2]];
  const bb = C.equip.main ? BASES[C.equip.main.base] : {}, F = bb.form, H = F === 'long' ? 1.02 : .78, LIMB = bb.limb || WOOD;
  // 굽은활: the tips flick forward again past the grip curve; 장궁: taller and gentler
  const pt = t => { const bow = F === 'long' ? .16 * (1 - t * t) : .22 * (1 - t * t), rec = F === 'recurve' ? Math.max(0, Math.abs(t) - .7) * .5 : 0; return [c[0] + fx * (bow - rec), c[1] + fy * (bow - rec), c[2] + H * t]; };
  let prev = pt(-1);
  for (let k2 = 1; k2 <= 8; k2++) { const q = pt(-1 + k2 / 4); capsule(prev, q, .05, .05, () => k2 % 4 === 0 ? WOOD_DARK : LIMB, 'wood'); prev = q; }
  if (bb.form) { sphere(c[0] + fx * .2, c[1] + fy * .2, c[2], .055, bb.string && bb.string[0] !== 230 ? bb.string : [180, 140, 90], 'leather'); }
  castShadow(c[0], c[1], c[2], .25, 1, 0);
  const top = pt(1), bot = pt(-1), drawn = k > 0;
  const mid = drawn ? handR : [c[0] - fx * .02, c[1] - fy * .02, c[2]];
  const SC = bb.string || [230, 220, 196];
  capsule(top, mid, .015, .015, () => SC, 'solid');
  capsule(mid, bot, .015, .015, () => SC, 'solid');
  if (drawn) {   // the nocked arrow lies from the string hand over the bow hand
    const tipA = [c[0] + fx * .3, c[1] + fy * .3, c[2]];
    capsule(handR, tipA, .025, .025, () => [200, 180, 140], 'solid');
    capsule([tipA[0] - fx * .06, tipA[1] - fy * .06, tipA[2]], [tipA[0] + fx * .06, tipA[1] + fy * .06, tipA[2]], .04, .01, () => STEEL, 'solid');
  }
}
function drawShield(hand, look, item) {
  const b = BASES[item.base], fx = look.fx, fy = look.fy, sx = look.sx, sy = look.sy;
  const c = [hand[0] + fx * .16, hand[1] + fy * .16, hand[2] + .05];
  // 둥근 방패: a flat disc facing out, a rim ring a touch wider behind it, a boss in the middle
  if (b.form === 'kite' || b.form === 'tower') {   // 연 방패 (pointed foot) · 큰방패 (a tall slab)
    const tall = b.form === 'tower' ? .62 : .5, w = b.form === 'tower' ? .38 : .34;
    obb(c, [fx * .05, fy * .05, 0], [sx * w, sy * w, 0], [0, 0, tall], b.color2, 'plate');
    obb([c[0] + fx * .02, c[1] + fy * .02, c[2] + .02], [fx * .05, fy * .05, 0], [sx * (w - .05), sy * (w - .05), 0], [0, 0, tall - .06], b.color, b.mat || 'plate');
    if (b.form === 'kite') capsule([c[0] + fx * .03, c[1] + fy * .03, c[2] - tall], [c[0] + fx * .03, c[1] + fy * .03, c[2] - tall - .22], .2, .02, () => b.color2, 'plate');
    capsule([c[0] + fx * .08, c[1] + fy * .08, c[2] - tall * .7], [c[0] + fx * .08, c[1] + fy * .08, c[2] + tall * .7], .03, .03, () => b.color2, 'plate');   // a centre rib
    capsule([c[0] + fx * .08 - sx * w * .7, c[1] + fy * .08 - sy * w * .7, c[2] + tall * .3], [c[0] + fx * .08 + sx * w * .7, c[1] + fy * .08 + sy * w * .7, c[2] + tall * .3], .03, .03, () => b.color2, 'plate');
    castShadow(c[0], c[1], c[2], .4, 1, 0);
    return;
  }
  obb(c, [fx * .045, fy * .045, 0], [sx * .44, sy * .44, 0], [0, 0, .44], b.color2, 'plate', true);
  obb([c[0] + fx * .02, c[1] + fy * .02, c[2]], [fx * .045, fy * .045, 0], [sx * .36, sy * .36, 0], [0, 0, .36], b.color, b.mat || 'wood', true);
  sphere(c[0] + fx * .09, c[1] + fy * .09, c[2], .09, b.color2, 'gloss');
  castShadow(c[0], c[1], c[2], .4, 1, 0);
}
function drawHero() {
  const p = G.player;
  const look = heroLook(p);

  if (G.over) {
    const fx = Math.cos(p.yaw), fy = Math.sin(p.yaw);
    capsule([p.x - fx * .8, p.y - fy * .8, .25], [p.x + fx * .5, p.y + fy * .5, .25], .28, .3, () => look.shirt, 'solid');
    sphere(p.x + fx * .85, p.y + fy * .85, .25, .24, look.helm || HERO.hair, 'solid');
    return;
  }
  if (p.iframe > 0 && p.roll <= 0 && p.hurt > 0 && Math.floor(G.time * 20) % 2) return; // blink after a hit
  if (G.wake) {   // 깨어나는 중: the scripted get-up, nothing in the hands
    const t = (performance.now() - G.wake.t0) / 1000, look2 = t > 3.6 && t < 4.4 ? Math.sin((t - 3.6) * 7) * .28 : 0;
    heroFigure(p.x, p.y, p.yaw + look2, wakePose(t), look); return;
  }
  const pose = heroPose(p);
  const main = C.equip.main, off = C.equip.off, kindName = ST.mainBase.kind;
  const ph = p.atk > 0 && p.act ? swingPhase(p) : null;
  const reachOf = it => .6 + (it ? BASES[it.base].range : FIST.range);
  const shielded = off && BASES[off.base].slot === 'off';
  const sa = p.spinAnim && G.time - p.spinAnim.t0 < p.spinAnim.T ? (G.time - p.spinAnim.t0) / p.spinAnim.T : -1;
  const ta = p.throwAnim && G.time - p.throwAnim.t0 < p.throwAnim.T ? (G.time - p.throwAnim.t0) / p.throwAnim.T : -1;
  const yawD = p.yaw + (sa >= 0 ? EASE.outQuad(sa) * 6.283 * (p.spinAnim.dir || 1) : 0) + (pose.flinch ? Math.sin(G.time * 60) * .04 * pose.flinch : 0);
  const fx0 = Math.cos(yawD), fy0 = Math.sin(yawD), sx0 = -fy0, sy0 = fx0, bz = (pose.z || 0) - (pose.crouch || 0) * .4;
  const W0 = (f, s, z) => [p.x + fx0 * f + sx0 * s, p.y + fy0 * f + sy0 * s, z + bz];
  if (kindName === 'shoot' && p.roll <= 0) {
    // 활: the bow arm comes up and straight, the string hand draws back to the jaw, lets go, and settles
    let up = 0, draw = 0, flick = 0;
    if (ph) {
      if (ph.phase === 'wind') { up = EASE.outQuad(Math.min(1, ph.w * 1.6)); draw = EASE.inOutQuad(ph.w); }
      else if (ph.phase === 'cut') { up = 1; draw = 1 - ph.k; flick = ph.k; }
      else { up = 1 - EASE.inOutQuad(ph.r); flick = 1 - ph.r; }
    }
    if (p.aimT > 0 || p.charge || (p.hold && p.hold.t > HOLD_MIN)) { up = 1; draw = 1; flick = 0; }
    const bowH = W0(lerp(.42, .8, up), lerp(-.18, -.06, up), lerp(1.55, 2.12, up));
    const string = W0(lerp(.42, .72, up), lerp(-.1, -.04, up), lerp(1.55, 2.12, up));
    const anchor = W0(.12, .14, 2.3), after = W0(-.05, .3, 2.25), rest = W0(.25, .34, 1.45);
    let hR = up > 0 ? lerp3(string, anchor, draw) : rest;
    if (flick > 0) hR = lerp3(hR, after, Math.sin(flick * Math.PI / 2) * (1 - draw));
    if (!ph && !(p.aimT > 0)) hR = rest;
    pose.ikL = bowH; pose.ikLW = 1; pose.ikR = hR; pose.ikRW = up > 0 || ph ? Math.max(.6, up) : 0;
    pose.twist = -.25 * up;
    const fig = heroFigure(p.x, p.y, yawD, pose, look);
    drawBow(p, fig.handL, fig.handR, fig, draw > .02 ? draw : 0);
    return;
  }
  let tipSet = null;
  const twoHand = !shielded && main && (kindName === 'cleave' || kindName === 'smash' || kindName === 'thrust');
  const gripLen = main ? GRIP_LEN[kindName] || .9 : 0;
  if (sa >= 0 && p.roll <= 0 && kindName !== 'shoot') {
    // 돌기: the weapon held straight out to the side while the whole body turns
    const side = (p.spinAnim.dir || 1) > 0 ? 1 : 1, hand = W0(.3, .55 * side, 1.75), tip = W0(.35, (.55 + gripLen) * side, 1.55);
    pose.ikR = hand; pose.ikRW = 1; if (twoHand) { pose.ikL = W0(.32, .35, 1.75); pose.ikLW = 1; }
    pose.lean = .15; pose.crouch = .3; pose.gaitK = 0; tipSet = tip;
  } else if (ta >= 0 && p.roll <= 0) {
    // 던지기: the arm cocks back over the shoulder, then whips through and follows down
    const left = p.throwAnim.hide === 'shield', sd = left ? -1 : 1;
    const back = W0(-.35, .5 * sd, 2.55), fwd = W0(.85, .2 * sd, 1.95), down = W0(.6, .1 * sd, 1.4);
    const hand = ta < .35 ? lerp3(W0(.2, .45 * sd, 1.6), back, EASE.outQuad(ta / .35)) : ta < .65 ? lerp3(back, fwd, EASE.inQuad((ta - .35) / .3)) : lerp3(fwd, down, EASE.outQuad((ta - .65) / .35));
    if (left) { pose.ikL = hand; pose.ikLW = 1; } else { pose.ikR = hand; pose.ikRW = 1; }
    pose.twist = ta < .35 ? -.5 * sd * EASE.outQuad(ta / .35) : lerp(-.5, .4, EASE.inQuad(Math.min(1, (ta - .35) / .3))) * sd;
    pose.lean = ta < .35 ? -.15 : .3; pose.stance = .45; pose.gaitK = 0;
  } else if (p.charge && kindName !== 'shoot') {
    // 모아베기: the blade drawn back low behind the hip, trembling as it fills
    const k = Math.min(1, p.charge.t / 1.2), j = k >= 1 ? Math.sin(G.time * 70) * .03 : 0;
    const hand = W0(-.15, .45, 1.6 + j);
    pose.ikR = hand; pose.ikRW = 1; if (twoHand) { pose.ikL = W0(-.05, .25, 1.65); pose.ikLW = 1; }
    pose.twist = -.6; tipSet = W0(-.15 - gripLen * .8, .45 + gripLen * .35, 1.6 + gripLen * .45 + j);
  } else if (ph && p.roll <= 0) {
    // the hand rides the weapon: put it one weapon-length back from the tip, toward the chest
    const kn = p.offTurn ? 'stab' : kindName, it = p.offTurn ? off : main, b = bladeK(ph), w = 1 - b.rest;
    const tip = weaponTip(p, kn, null, reachOf(it), b.k, fx0, fy0), chest = [p.x, p.y, 1.95 + bz];
    let ux = tip[0] - chest[0], uy = tip[1] - chest[1], uz = tip[2] - chest[2]; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const L = it ? GRIP_LEN[kn] || .9 : 0, hand = [tip[0] - ux * L, tip[1] - uy * L, tip[2] - uz * L];
    if (p.offTurn) { pose.ikL = hand; pose.ikLW = w; } else { pose.ikR = hand; pose.ikRW = w; }
    if (!p.offTurn && !shielded && (kn === 'cleave' || kn === 'smash' || kn === 'thrust')) {   // two hands on the haft
      const g = kn === 'thrust' ? .55 : .2; pose.ikL = [hand[0] - ux * g, hand[1] - uy * g, hand[2] - uz * g]; pose.ikLW = w;
    }
    const ta = Math.atan2(tip[1] - p.y, tip[0] - p.x);
    pose.twist = clamp(angDiff(ta, p.yaw), -1.3, 1.3) * (kn === 'thrust' ? .2 : .45) * w;
  }
  const fig = heroFigure(p.x, p.y, yawD, pose, look);
  // the tip blends from its rest place into the act, so the blade never jumps
  const tipOf = (kn, hand, reach, active) => {
    const rest = weaponTip(p, kn, hand, reach, null, fig.fx, fig.fy);
    if (!active || !ph) return rest;
    const b = bladeK(ph), at = weaponTip(p, kn, hand, reach, b.k, fig.fx, fig.fy);
    return b.rest > 0 ? lerp3(at, rest, b.rest) : at;
  };
  const thrownMain = (ta >= .5 && p.throwAnim.hide === 'main') || G.hammers.length || G.arrows.some(a => a.spear);
  const thrownShield = (ta >= .5 && p.throwAnim.hide === 'shield') || G.discs.length;
  const tipMain = tipSet ? [fig.handR[0] + tipSet[0] - pose.ikR[0], fig.handR[1] + tipSet[1] - pose.ikR[1], fig.handR[2] + tipSet[2] - pose.ikR[2]] : tipOf(kindName, fig.handR, reachOf(main), !p.offTurn);
  if (!thrownMain) { drawHeld(main, fig.handR, tipMain, fig.fx, fig.fy); enhGlow(main, fig.handR, tipMain); }
  enhAura(p);
  if (off) {
    const ob = BASES[off.base];
    if (ob.slot === 'off') { if (!thrownShield) drawShield(fig.handL, fig, off); }
    else { const to = tipOf('stab', fig.handL, reachOf(off), p.offTurn); drawHeld(off, fig.handL, to, fig.fx, fig.fy); enhGlow(off, fig.handL, to); }
  }
}

/* ---------- attack effects, drawn in screen pixels over the scene ---------- */
// The smear crescent, the hit flare (cross rays round a white diamond) and the act timing are adapted from pixelfx
// (https://github.com/patch-gg/pixelfx, MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez), whose
// slash and impact recipes adapt Sprite Fusion's open-source pixel art VFX (https://www.spritefusion.com/pixel-art-vfx).
// fill a triangle in screen space; attr gives each corner (v, q) and shade(v, q, ix, iy) returns a color or 0
function fillTri(A, B, Cc, shade) {
  const x0 = Math.max(clipX0, Math.floor(Math.min(A[0], B[0], Cc[0]))), x1 = Math.min(clipX1, Math.ceil(Math.max(A[0], B[0], Cc[0])));
  const y0 = Math.max(clipY0, Math.floor(Math.min(A[1], B[1], Cc[1]))), y1 = Math.min(clipY1, Math.ceil(Math.max(A[1], B[1], Cc[1])));
  const d = (B[1] - Cc[1]) * (A[0] - Cc[0]) + (Cc[0] - B[0]) * (A[1] - Cc[1]);
  if (Math.abs(d) < 1e-6) return;
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const px = ix + .5, py = iy + .5;
    const l1 = ((B[1] - Cc[1]) * (px - Cc[0]) + (Cc[0] - B[0]) * (py - Cc[1])) / d;
    const l2 = ((Cc[1] - A[1]) * (px - Cc[0]) + (A[0] - Cc[0]) * (py - Cc[1])) / d, l3 = 1 - l1 - l2;
    if (l1 < -.01 || l2 < -.01 || l3 < -.01) continue;
    const c = shade(l1 * A[2] + l2 * B[2] + l3 * Cc[2], l1 * A[3] + l2 * B[3] + l3 * Cc[3], ix, iy);
    if (c) pix[iy * W + ix] = c;
  }
}
// the smear (after pixelfx's sword slash): a crescent that is thickest just behind the leading edge and tapers
// to a hair at the tail, white on the outer rim while young, cooling down the ramp with age and towards the tail
function drawSmear(f) {
  const u = G.time - f.t0, hold = .035, trail = .16;
  const head = EASE.outQuart(clamp(u / f.sweep, 0, 1)), tail = clamp((u - f.sweep - hold) / trail, 0, 1);
  if (tail >= 1) return;
  const ghost = { x: f.x, y: f.y, yaw: f.yaw, atkDir: f.dir };
  const k0 = lerp(BACK, OVER, EASE.inOutQuad(tail) * head), k1 = lerp(BACK, OVER, head);
  if (k1 - k0 < .02) return;
  const age = clamp(u / (f.sweep + hold + trail), 0, 1), R = f.ramp, n = R.length, N = 22, pts = [];
  for (let i = 0; i <= N; i++) {
    const kk = lerp(k0, k1, i / N), T = weaponTip(ghost, f.kind, null, f.reach, kk, 0, 0);
    const base = f.kind === 'smash' ? [f.x, f.y, 1.25] : [f.x, f.y, T[2]];
    const B = lerp3(base, T, 1 - f.W), tq = project(T[0], T[1], T[2]), bq = project(B[0], B[1], B[2]);
    pts.push([tq.sx, tq.sy, i / N, 0], [bq.sx, bq.sy, i / N, 1]);
  }
  const shade = (v, q, ix, iy) => {
    const w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(v, 0, 1) * .94 + .03, 2.2))), .6) * (1 - tail * .5);
    if (q > w) return 0;
    const qq = q / Math.max(w, .01);
    if (Math.min(1, v / .4) * (1 - tail) < bayerAt(ix, iy)) return 0;   // the tail dissolves through the dither
    const ci = qq < .22 && age < .5 ? 0 : Math.round(qq * (n - 1) * .75 + age * 2.4 - v * .8 + .4);
    return R[n - 1 - clamp(ci, 0, n - 1)];
  };
  for (let i = 0; i < N; i++) {
    const a = pts[i * 2], b = pts[i * 2 + 1], c = pts[i * 2 + 2], d = pts[i * 2 + 3];
    fillTri(a, b, c, shade); fillTri(b, d, c, shade);
  }
}
// a spear thrust: three hard lines shooting along the blow, white in front, cooling behind
function drawStreak(f) {
  const u = G.time - f.t0, head = EASE.outQuart(clamp(u / f.sweep, 0, 1)), fade = clamp((u - f.sweep) / .14, 0, 1);
  if (fade >= 1) return;
  const fx = Math.cos(f.yaw), fy = Math.sin(f.yaw), R = f.ramp;
  const a = project(f.x + fx * .4, f.y + fy * .4, 1), b = project(f.x + fx * (.5 + f.reach * head * 1.05), f.y + fy * (.5 + f.reach * head * 1.05), 1);
  const len = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1, dx = (b.sx - a.sx) / len, dy = (b.sy - a.sy) / len;
  const start = len * fade;
  for (const [off, lenK] of [[0, 1], [-1.5, .7], [1.5, .55]]) {
    for (let d = start; d <= len * lenK + (off ? 0 : 4); d += .7) {
      const v = d / len, ci = v > .85 ? 6 : v > .6 ? 5 : v > .35 ? 4 : 3;
      if (off && bayerAt(Math.round(a.sx + dx * d), Math.round(a.sy + dy * d)) > .7) continue;
      drawDots([[a.sx + dx * d - dy * off, a.sy + dy * d + dx * off]], R[off ? ci - 1 : ci]);
    }
  }
}
function drawFlare(f) {
  const u = G.time - f.t0, q = project(f.x, f.y, f.z), C = f.ramp, big = f.crit ? 1.5 : 1;
  if (u > .12) return;
  const rays = u < .035 ? [[0, 15 * big, 2], [Math.PI, 4 * big, 2], [-Math.PI / 2, 8 * big, 2], [Math.PI / 2, 6 * big, 2], [-Math.PI / 4, 4, 1]]
    : [[0, 8 * big, 1], [-Math.PI / 2, 4, 1], [Math.PI / 2, 3, 1]];
  for (const [da, L, w] of rays) {
    const a = f.ang + da, c = Math.cos(a), s = Math.sin(a);
    for (let d = 0; d <= L; d += .5) {
      const v = d / L, hw = w * Math.pow(1 - v, 1.6);
      const col = v < .3 ? C[6] : v < .62 ? C[5] : v < .88 ? C[4] : C[3];
      drawDots([[q.sx + c * d, q.sy + s * d]], col);
      if (hw > .45) for (let o = .5; o <= hw; o += .5) drawDots([[q.sx + c * d - s * o, q.sy + s * d + c * o], [q.sx + c * d + s * o, q.sy + s * d - c * o]], C[4]);
    }
  }
  // the core: a crisp white diamond with a pale rim
  const r = u < .035 ? Math.round(2 * big) : 1, dots = [], rim = [];
  for (let dy = -r - 1; dy <= r + 1; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) {
    const m = Math.abs(dx) + Math.abs(dy);
    if (m <= r) dots.push([q.sx + dx, q.sy + dy]); else if (m === r + 1) rim.push([q.sx + dx, q.sy + dy]);
  }
  drawDots(rim, C[3]); drawDots(dots, C[6]);
}
function drawRing(f) {
  // a shockwave: a white hero frame at the centre, a hard leading edge in three ramp steps that drags to a stop
  // (outExpo), dashes that open as it slows, and an inner band that dissolves through the dither. Heavy ones are thicker.
  const T = f.T || .3, u = G.time - f.t0; if (u > T || u < 0) return;
  const k = EASE.outExpo(clamp(u / T, 0, 1)), age = u / T, R = fxRamp(f.col || (f.fire ? [255, 150, 70] : [236, 220, 180]));
  const Rr = f.r || 2.4, r = .3 + k * (Rr - .3), N = Math.max(28, Math.round(r * 22)), spin = Math.floor(u * 40);
  if (u < .05) {   // hero frame: a flat white-hot disc on the ground, gone in two frames
    const rc = .35 + u * 6, pts = [], rim = [];
    for (let n = 0; n < 24; n++) for (const rr of [rc, rc * .6, rc * .3]) { const a = n / 24 * 6.283, q = project(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr, 0); (rr === rc ? rim : pts).push([q.sx, q.sy]); }
    drawDots(rim, R[5]); drawDots(pts, R[6]);
  }
  const lead = [], mid = [], tail = [];
  for (let n = 0; n < N; n++) {
    if (age > .3 && (n + spin) % 5 === 0) continue;          // dashes open up as the ring slows
    const a = n / N * 6.283, c = Math.cos(a), s = Math.sin(a);
    const q = project(f.x + c * r, f.y + s * r, 0);
    lead.push([q.sx, q.sy], [q.sx + 1, q.sy]);
    const q1 = project(f.x + c * (r - .13), f.y + s * (r - .13), 0); mid.push([q1.sx, q1.sy]);
    if (f.slam) { const q3 = project(f.x + c * (r - .26), f.y + s * (r - .26), 0); mid.push([q3.sx, q3.sy]); }
    const q2 = project(f.x + c * (r - (f.slam ? .42 : .3)), f.y + s * (r - (f.slam ? .42 : .3)), 0), ix = Math.round(q2.sx), iy = Math.round(q2.sy);
    if (bayerAt(ix, iy) < (1 - age) * .8) tail.push([ix, iy]);
  }
  const fade = (L, d) => age < .6 ? L : L.filter(([x, y]) => bayerAt(Math.round(x) + d, Math.round(y)) < (1 - age) / .4);
  drawDots(fade(tail, 1), R[2]);
  drawDots(fade(mid, 2), age < .25 ? R[5] : R[3]);
  drawDots(fade(lead, 0), age < .12 ? R[6] : age < .45 ? R[5] : R[4]);
}
function drawTwang(f) {
  const u = G.time - f.t0;
  if (u > .1) return;
  const q = project(f.x, f.y, 1.05), fx = Math.cos(f.yaw), fy = Math.sin(f.yaw);
  const a = project(f.x + fx, f.y + fy, 1.05), dx = a.sx - q.sx, dy = a.sy - q.sy, l = Math.hypot(dx, dy) || 1;
  const pts = [];
  for (let d = 2; d < 12 - u * 60; d += 1) pts.push([q.sx + dx / l * d, q.sy + dy / l * d]);
  drawDots(pts, rgb(255, 255, 255));
  drawDots([[q.sx - dy / l * 3, q.sy + dx / l * 3], [q.sx + dy / l * 3, q.sy - dx / l * 3]], rgb(240, 230, 200));
}
const PX_SPARK = [rgb(255, 255, 255), rgb(255, 243, 166), rgb(255, 226, 107), rgb(255, 138, 42)];
function drawAttackFx() {
  for (const f of G.fx) {
    if (f.type === 'smear') drawSmear(f);
    else if (f.type === 'streak') drawStreak(f);
    else if (f.type === 'flare') drawFlare(f);
    else if (f.type === 'star') drawStar(f);
    else if (f.type === 'spin') drawSpin(f);
    else if (f.type === 'pillar') drawPillar(f);
    else if (f.type === 'jab') drawJab(f);
    else if (f.type === 'ring') drawRing(f);
    else if (f.type === 'twang') drawTwang(f);
    else if (f.type === 'aura') drawAura(f);
    else if (f.type === 'glint') drawGlint(f);
    else if (f.type === 'gring') drawGRing(f);
  }
  drawFxKit(); drawGather(); drawIcicles(); drawSigs(); drawShard();
  for (const s of G.pxs) {
    const q = project(s.x, s.y, s.z), c = PX_SPARK[clamp(Math.floor(s.t / s.life * 4), 0, 3)];
    const pts = [[q.sx, q.sy]];
    if (s.px && s.t < s.life * .6) pts.push([(q.sx + s.px.sx) / 2, (q.sy + s.px.sy) / 2]);   // a short streak while it is fast
    drawDots(pts, c);
  }
}

/* ---------- creature body motion (after pixelfx's acts: anticipation, release, a target on a spring, recovery) ---------- */
// Every creature gets two damped springs: squash/stretch (sq: < 0 flat, > 0 tall, volume kept) and lean (lx, ly: the top
// tips over while the feet stay put). Wind-ups crouch and rock back away from the blow, releases stretch and pitch forward,
// a hit kicks the lean away from the hero and squashes the body, heavy hits shiver it. pixelfx's straw target uses the
// same spring (stiffness 60, damping 3.4); these are stiffer so small creatures snap.
const WIND_STATES = new Set(['windup', 'aim', 'puff', 'cast', 'crouch', 'heat']);
const GO_STATES = new Set(['charge', 'bite', 'thrust', 'tongue', 'swoop', 'dive', 'loose', 'jab', 'roll', 'vent']);
const BACK_STATES = new Set(['rec', 'back', 'retreat', 'rest', 'reel']);
function bodyAnim(e) {
  const A = e.anim || (e.anim = { sq: 0, sv: 0, lx: 0, ly: 0, vx: 0, vy: 0, t: G.time, shiver: 0 });
  const dt = clamp(G.time - A.t, 0, .05); A.t = G.time;
  const st = e.state || '', wind = WIND_STATES.has(st) || /W$/.test(st), go = GO_STATES.has(st), back = BACK_STATES.has(st);
  // bosses rock less while they walk, but their wind-ups and blows change the silhouette as much as anyone's
  const big = e.type === 'boss' ? (wind || go ? .8 : st === 'dead' ? 1 : .35) : e.type === 'elite' ? .7 : 1;
  const fx = Math.cos(e.yaw || 0), fy = Math.sin(e.yaw || 0);
  let tq = 0, tl = 0;
  if (wind) { tq = -.24; tl = -.22; }
  else if (go) { tq = .2; tl = .3; }
  else if (back) { tq = -.06; tl = -.08; }
  else if (st === 'groggy' || st === 'dazed') { tq = -.12; tl = Math.sin(G.time * 5) * .12; }
  else if (st === 'stun') tq = -.06;
  else if (st === 'chase') { tq = Math.sin(G.time * 9 + (e.bob || 0)) * .05; tl = .06; }
  if (st === 'dead') { tq = -.5; tl = 0; }
  // stiff, well-damped springs: fast in, a small overshoot, settle
  A.sv += (-140 * (A.sq - tq * big) - 11 * A.sv) * dt; A.sq += A.sv * dt;
  A.vx += (-120 * (A.lx - fx * tl * big) - 10 * A.vx) * dt; A.lx += A.vx * dt;
  A.vy += (-120 * (A.ly - fy * tl * big) - 10 * A.vy) * dt; A.ly += A.vy * dt;
  A.sq = clamp(A.sq, -.55, .5); A.lx = clamp(A.lx, -.6, .6); A.ly = clamp(A.ly, -.6, .6);
  if (A.shiver > 0) A.shiver -= dt;
  return A;
}
// a blow: the body is knocked away from the hero, squashed, and shivers if it was heavy
function bodyHit(e, a, heavy) {
  const A = e.anim; if (!A) return; e._hitAt = G.time;
  const k = e.type === 'boss' ? .25 : e.type === 'elite' ? .55 : 1;
  A.vx += Math.cos(a) * 4.5 * k * (heavy ? 1.5 : 1); A.vy += Math.sin(a) * 4.5 * k * (heavy ? 1.5 : 1); A.sv -= 5 * k;
  if (heavy) A.shiver = .14;
}
function bodyXf(e) {
  const A = bodyAnim(e);
  // 피격: any hit (arrow, spell, burn) shows — a fresh flash knocks the body back from the hero and squashes it
  if ((e.flash || 0) > (A.pf || 0) + .02 && e.state !== 'dead' && G.time - (e._hitAt || -9) > .05) { const P0 = G.player; if (P0) bodyHit(e, Math.atan2(e.y - P0.y, e.x - P0.x), e.flash >= .14); }
  A.pf = e.flash || 0;
  let cx = e.x, cy = e.y, lift = 0, tl = 0;
  if (e.state === 'dead' && e.dieA != null) {   // 사망: flung away, a small arc, toppling over as it lands
    const k = clamp(1 - e.t / (e.dieT || .6), 0, 1), W = e.dieW || 1, ease = 1 - (1 - k) * (1 - k);
    const jit = e.shockD && k < .8 ? ((Math.floor(G.time * 40) & 1) ? .06 : -.06) : 0;   // 감전: 쓰러지는 동안 떨린다
    const ox = Math.cos(e.dieA) * ease * .9 * W + jit, oy = Math.sin(e.dieA) * ease * .9 * W;
    lift = Math.sin(Math.min(1, k * 1.4) * Math.PI) * .32 * W; tl = Math.min(1, k * 1.6) * (W < .8 ? .45 : .8);
    return (x, y, z, r) => [x + ox + Math.cos(e.dieA) * tl * z, y + oy + Math.sin(e.dieA) * tl * z, z * (1 - tl * .35) + lift, r];
  }
  const s = 1 + A.sq, w = 1 / Math.sqrt(s);
  const sh = A.shiver > 0 ? (Math.floor(G.time * 40) & 1 ? .05 : -.05) : 0;
  return (x, y, z, r) => [cx + (x - cx) * w + A.lx * z + sh, cy + (y - cy) * w + A.ly * z, z * s, r * (.5 + .5 * w)];
}
function withBody(fn) { return function (e) { if (BODY || !e) return fn.apply(this, arguments); BODY = bodyXf(e); try { return fn.apply(this, arguments); } finally { BODY = null; } }; }

/* ---------- death poof (after pixelfx's spawn/poof: a white pop, a ring of soft balls thrown out and stopped by drag,
   swelling as they slow, speed lines, little stars spun off, the cloud lifting and thinning away) ---------- */
function deathPoof(e, tint, scale) {
  const big = scale || (e.type === 'elite' ? 1.5 : 1), cz = (e.r || .5) * 1.1, balls = [];
  const lite = !scale && e.type !== 'boss' && !e.ev && (isBeetle(e) || isToad(e) || ['spore', 'horn', 'fox', 'lancer', 'bat', 'raider', 'slime'].includes(e.type) || e.alias === 'slime');   // 조각이 있는 몹: 연기는 작고 짧게
  const R = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R(-.2, .2), sp = R(6.5, 9.5) * big; balls.push({ x: e.x, y: e.y, z: cz, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(-.5, 1.5), r0: R(.15, .21) * big, r1: R(.27, .38) * big, life: R(.6, .9), age: -R(0, .03) }); }
  for (let i = 0; i < 4; i++) { const a = R(0, 6.283), sp = R(1.5, 4); balls.push({ x: e.x, y: e.y, z: cz, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(1, 2.5), r0: .22 * big, r1: R(.36, .48) * big, life: R(.75, 1.05), age: -R(.02, .06) }); }
  for (let i = 0; i < 5; i++) { const a = R(0, 6.283), sp = R(11, 15) * big; balls.push({ x: e.x, y: e.y, z: cz, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(0, 1), r0: .12, r1: R(.16, .24), life: R(.28, .42), age: -R(.01, .04) }); }
  if (lite) for (const q of balls) { q.r0 *= .55; q.r1 *= .5; q.life *= .55; q.vx *= .7; q.vy *= .7; }
  G.poofs.push({ x: e.x, y: e.y, z: cz * (scale ? 1.6 : 1), t: 0, balls, tint: tint || [150, 150, 170], big });
  for (let i = 0; i < 6; i++) { const a = R(0, 6.283), sp = R(3, 6); G.sparks.push({ x: e.x, y: e.y, z: cz + .3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: R(3, 6), t: 0, life: R(.45, .8), color: Math.random() < .5 ? [255, 216, 74] : [255, 243, 166], small: false }); }
}
function updatePoofs(dt) {
  updateFxKit(dt);
  for (const P of G.poofs) {
    P.t += dt;
    for (const b of P.balls) {
      b.age += dt; if (b.age < 0) continue;
      const drag = Math.pow(.004, dt); b.vx *= drag; b.vy *= drag; b.vz = b.vz * drag + .9 * dt;   // fast out, stopped by drag, then it lifts
      b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(.15, b.z + b.vz * dt);
    }
  }
  G.poofs = G.poofs.filter(P => P.t < 1.2);
}
function drawPoofs() {
  for (const P of G.poofs) {
    const T = P.tint, mixc = (k, w) => [lerp(k[0], T[0], w), lerp(k[1], T[1], w), lerp(k[2], T[2], w)];
    const ramp = [mixc([42, 36, 64], .2), mixc([94, 88, 120], .25), mixc([154, 148, 180], .2), mixc([205, 200, 224], .1), [242, 240, 250]].map(c => rgb(c[0] | 0, c[1] | 0, c[2] | 0));
    if (P.t < .07) {   // the pop: a white hero frame
      const q = project(P.x, P.y, P.z), rr = (2 + P.t / .07 * 6) * P.big, dots = [];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (dx * dx + dy * dy <= rr * rr) dots.push([q.sx + dx, q.sy + dy]);
      drawDots(dots, rgb(255, 255, 255));
    }
    if (P.t < .16) {   // speed lines flicked out between the balls
      const q = project(P.x, P.y, P.z), u = P.t / .16, pts = [];
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .13, r0 = (6 + u * 16) * P.big, r1 = r0 + (1 - u) * 8; for (let d = r0; d < r1; d += .7) pts.push([q.sx + Math.cos(a) * d, q.sy + Math.sin(a) * d * .75]); }
      drawDots(pts, rgb(255, 255, 255));
    }
    // each ball: a body, a denser core, a lit cap on the upper left; it swells as it slows and thins away at the end
    const order = P.balls.filter(b => b.age >= 0 && b.age < b.life).sort((a, b) => a.z - b.z);
    for (const b of order) {
      const u = b.age / b.life, q = project(b.x, b.y, b.z), r = lerp(b.r0, b.r1, EASE.outQuad(Math.min(1, u * 1.6))) * (u > .7 ? 1 - (u - .7) / .3 * .7 : 1) * S;
      const body = [], core = [], cap = [], shade = [];
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const n = (dx * dx + dy * dy) / (r * r); if (n > 1) continue;
        const X = q.sx + dx, Y = q.sy + dy;
        if (u > .6 && bayerAt(X | 0, Y | 0) < (u - .6) / .4) continue;   // thinning, from the inside out
        const l = -(dx + dy) / r;   // lit from the upper left
        (l > .55 && n > .25 ? cap : l < -.45 ? shade : n < .3 ? core : body).push([X, Y]);
      }
      const c = u < .1 ? 4 : u < .35 ? 3 : 2;
      drawDots(shade, ramp[Math.max(0, c - 2)]); drawDots(body, ramp[c - 1]); drawDots(core, ramp[c]); drawDots(cap, ramp[Math.min(4, c + 1)]);
    }
  }
}

/* ---------- drawing enemies ---------- */
// 통통 튀기: one hop cycle h∈[0,1) → height (0‥1), vertical stretch sv and width sw. Airborne first, then a landing squash, a rest and a crouch before the next jump
function hopShape(h) {
  const A = .45;
  if (h < A) { const k = h / A, s = Math.sin(k * Math.PI); return { z: s, sv: 1 + (k < .5 ? .2 : .1) * Math.sin(Math.min(1, k * 2.2) * Math.PI), sw: 1 - .07 * s, air: true }; }
  const k = (h - A) / (1 - A);
  if (k < .28) { const s = Math.sin(k / .28 * Math.PI); return { z: 0, sv: 1 - .3 * s, sw: 1 + .16 * s }; }   // 착지: 납작
  if (k > .72) { const s = Math.sin((k - .72) / .28 * Math.PI * .5); return { z: 0, sv: 1 - .2 * s, sw: 1 + .1 * s }; }   // 웅크렸다가
  return { z: 0, sv: 1 + Math.sin(k * 9) * .02, sw: 1 };
}
// a soft round body squashed or stretched: stacked balls when tall, a ring of balls when flat
function blob(x, y, z0, r, sv, sw, col, mode, fx, fy) {
  if (sv >= 1) { const rr = r * sw; sphere(x, y, z0 + rr, rr, col, mode); if (sv > 1.01) sphere(x - fx * .04, y - fy * .04, z0 + r * (2 * sv - 1) - rr * .1, rr * .86, col, mode); return z0 + r * sv; }
  const R = r * sv, W = Math.max(0, r * sw - R) * .9, sx = -fy, sy = fx;
  sphere(x, y, z0 + R, R, col, mode);
  if (W > .01) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sphere(x + (fx * a + sx * b) * W, y + (fy * a + sy * b) * W, z0 + R * .92, R * .9, col, mode);
  return z0 + R;
}
// lands with a little puff of dust
function hopLand(e, air, r, col) { if (e._air && !air && e.state !== 'dead' && typeof dustRing === 'function') dustRing(e.x, e.y, 5, r, col || [150, 130, 100]); e._air = air; }
// 네발 달리기: one leg with a joint — the paw lifts and tucks on its forward swing, plants and pushes back on the ground
function quadLeg(P, f, sd, hipZ, g, ph, run, len, r0, r1, colFn, mode, hind) {
  const a = g + ph, sw = Math.sin(a) * run * len * .5, lift = Math.max(0, Math.cos(a)) * run * len * .32;
  const hip = P(f, sd, hipZ), foot = P(f + sw, sd * 1.06, .03 + lift);
  const knee = P(f + sw * .45 + (hind ? -.07 - lift * .35 : lift * .25), sd * 1.03, (hipZ + .03 + lift) / 2 + lift * .25);
  capsule(hip, knee, r0, (r0 + r1) / 2, colFn, mode); capsule(knee, foot, (r0 + r1) / 2, r1, colFn, 'solid');
  return foot;
}
function drawHorn(e) {
  const elite = e.type === 'elite';
  let z = 0, sq = 1, col = elite ? MOSS_ELITE : MOSS;
  if (e.state === 'spawn') z = -(e.t / .7) * 1.1;
  if (e.state === 'dead') sq = Math.min(1, e.t / .35);
  let hs0 = { z: 0, sv: 1, sw: 1 };
  if (e.state === 'chase') { hs0 = hopShape((G.time * 2.1 + e.bob) % 1); z = hs0.z * .55; }
  else hs0 = { z: 0, sv: 1 + Math.sin(G.time * 3 + e.bob) * .03, sw: 1 };   // 숨쉬듯 들썩
  if (e.state !== 'spawn') hopLand(e, !!hs0.air, .5, [110, 120, 80]);
  if (e.state === 'windup') { col = Math.floor(G.time * 14) % 2 ? MOSS_ANGRY : col; sq = 1 - (1 - e.t / .65) * .12; }
  if (e.state === 'charge') col = MOSS_ANGRY;
  if (e.state === 'groggy') { sq = .9 + Math.sin(G.time * 10) * .03; }
  if (e.slow > 0 && e.state !== 'charge') col = [col[0] * .8, col[1] * .9, Math.min(255, col[2] * 1.4 + 40)];
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;   // squashed by the blow, springs back
  const r = e.r * sq;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx, hs = elite ? 1.5 : 1;
  const top = blob(e.x, e.y, z, r, hs0.sv, hs0.sw, col, 'fur', fx, fy), cz = top - r * .02 * 0 - r * hs0.sv + r * Math.min(1, hs0.sv);
  sphere(e.x - fx * .15 * hs, e.y - fy * .15 * hs, cz + r * .55 * hs0.sv, r * .55 * hs0.sw, col, 'fur');
  if (e.state !== 'dead') {
    for (const side of [-1, 1]) {
      const base = [e.x + fx * .2 * hs + sx * side * .28 * hs, e.y + fy * .2 * hs + sy * side * .28 * hs, cz + r * .7];
      capsule(base, [base[0] + (fx * .3 + sx * side * .2) * hs, base[1] + (fy * .3 + sy * side * .2) * hs, base[2] + .55 * hs], .12 * hs, .05 * hs, () => HORN, 'shell');
      sphere(e.x + fx * r * .9 + sx * side * .18 * hs, e.y + fy * r * .9 + sy * side * .18 * hs, cz + .12, .09 * hs, EYE, 'solid');
    }
    if (elite) { const b = [e.x - fx * .1, e.y - fy * .1, cz + r * 1.05]; capsule(b, [b[0] + fx * .15, b[1] + fy * .15, b[2] + .5], .14, .05, () => HORN, 'shell'); }
  }
  castShadow(e.x, e.y, cz, r * .95, 1, 0);
  if (z > -.1) castShadow(e.x, e.y, 0, r * .7, 2, 0);
}
const ROOT_C = [104, 80, 62], CORE_C = [120, 230, 214], BOSS_MOSS = [70, 106, 62], EYE_GLOW = [255, 206, 110];
const ROOT_C0 = ROOT_C, CORE_C0 = CORE_C, EYE_GLOW0 = EYE_GLOW, MOSS0 = MOSS;
const ICE_GIANT = [150, 196, 230];   // 서리 거인 이스베른: the root giant's frame in blue ice, a white crown of icicles
function drawBoss(e) {
  const t = G.time, dead = e.state === 'dead', k = dead ? Math.max(.05, Math.min(1, e.t / .35)) : 1, Z = 1.75;   // Z: how much bigger than a person
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (a, b, c) => [e.x + (fx * a + sx * b) * Z, e.y + (fy * a + sy * b) * Z, c * k * Z];
  const ball = (c, r, col, mode = 'solid') => sphere(c[0], c[1], c[2], r * k * Z, col, mode);
  const bone = (a, b, r0, r1, col) => capsule(a, b, r0 * Z, r1 * Z, () => col, 'solid');
  const fr = e.kind === 'frost', ROOT_C = fr ? [80, 110, 150] : ROOT_C0, MOSS = fr ? [236, 244, 252] : MOSS0, CORE_C = fr ? [190, 240, 255] : CORE_C0, EYE_GLOW = fr ? [160, 230, 255] : EYE_GLOW0;
  let col = fr ? ICE_GIANT : BOSS_MOSS, stone = fr ? [208, 222, 236] : STONE_GREY;
  if (e.state === 'slamW' || e.state === 'rootW' || e.state === 'summonW') col = Math.floor(t * 12) % 2 ? MOSS_ANGRY : col;
  if (e.state === 'groggy') col = [90, 96, 80];
  if (e.flash > 0) { col = FLASH; stone = FLASH; }
  const bob = e.state === 'chase' ? Math.abs(Math.sin(t * 3.2)) * .06 : e.state === 'groggy' ? -.25 : 0;
  // legs: two thick roots
  for (const side of [-1, 1]) {
    const step = e.state === 'chase' ? Math.sin(t * 3.2 + (side > 0 ? 0 : Math.PI)) * .25 : 0;
    bone(P(-.05, side * .42, 1.1 + bob), P(step, side * .58, .08), .3, .22, ROOT_C);
  }
  // 땅을 움켜쥔 잔뿌리: thin roots fanning out over the ground from each foot
  if (!fr && k > .5) for (const side of [-1, 1]) for (let n = 0; n < 3; n++) { const a = (n - 1) * .7 + (side > 0 ? .4 : -.4), ft = P(0, side * .58, .08), ln = .75 + n * .12;
    capsule(ft, [ft[0] + (fx * Math.cos(a) + sx * side * Math.sin(Math.abs(a) + .6)) * ln * Z * .5, ft[1] + (fy * Math.cos(a) + sy * side * Math.sin(Math.abs(a) + .6)) * ln * Z * .5, .02], .08 * Z, .02 * Z, () => ROOT_C, 'solid'); }
  // body, head and the glowing core
  const body = P(-.05, 0, 1.7 + bob), head = P(.05, 0, 2.35 + bob), groggy = e.state === 'groggy';
  ball(body, .95, col);
  if (!fr && e.flash <= 0) partMarks(body, .95 * Z * k, 17, { cracks: 5, crackC: [36, 50, 30], patches: 6, patchC: [136, 168, 84] });   // 이끼 얼룩과 나무껍질 금
  ball(head, .66, col);
  if (!fr && e.flash <= 0) partMarks(head, .66 * Z * k, 29, { cracks: 3, crackC: [36, 50, 30], patches: 3, patchC: [136, 168, 84] });
  if (fr) ball(P(.74, 0, 1.8 + bob), .17 + Math.sin(t * 4) * .03, groggy ? [90, 120, 116] : CORE_C, 'gloss');
  else {   // 삼킨 등불 조각: the shard glows out through a split in the bark, gold seams spreading from it
    const sc = P(.9, 0, 1.78 + bob);
    for (const v of [-1, 1]) bone(P(.84, -.26, 1.78 + bob + v * .2), P(.86, .26, 1.78 + bob + v * .2 - v * .04), .08, .06, ROOT_C);   // 갈라진 껍질의 두 입술
    drawLampShard(sc, .2 * Z * k, [fx * .7, fy * .7, .7], groggy ? 0 : 1);
    if (e.flash <= 0 && !groggy) partMarks(body, .95 * Z * k, 5, { cracks: 7, from: true, at: sc, len: .5, glow: [240, 170, 80], crackC: [44, 34, 22], rate: 4 });
  }
  ball(P(.5, 0, 2.85 + bob), .4, stone);
  for (const side of [-1, 1]) ball(P(.86, side * .16, 2.88 + bob), .07, e.state === 'groggy' ? [80, 70, 60] : EYE_GLOW, 'gloss');
  // branches growing from the head, with leaves
  for (const side of [-1, 1]) {
    const a = P(.35, side * .22, 3.15 + bob), b = P(.05, side * .8, 3.95 + bob), c = P(-.25, side * 1.15, 4.15 + bob);
    bone(a, b, .09, .06, ROOT_C); bone(b, c, .06, .035, ROOT_C);
    ball(c, .15, MOSS); ball(P(-.05, side * .95, 3.85 + bob), .11, MOSS);
  }
  // stone shoulders and long arms ending in stone fists; raised high during the slam wind-up
  const raise = e.state === 'slamW' ? clamp(1 - e.t / .95, 0, 1) : e.state === 'summonW' ? .5 : 0;
  for (const side of [-1, 1]) {
    const sh = P(.05, side * .9, 2.35 + bob);
    ball(sh, .4, stone, 'wood');
    const fist = raise ? P(.35 + raise * .2, side * (1 - raise * .35), .45 + raise * 3.2) : P(.5 + Math.sin(t * 2 + side) * .08, side * 1.15, .42 + (e.state === 'rec' ? -.2 : 0));
    const elbow = [(sh[0] + fist[0]) / 2 + sx * side * .3, (sh[1] + fist[1]) / 2 + sy * side * .3, (sh[2] + fist[2]) / 2];
    bone(sh, elbow, .24, .2, col); bone(elbow, fist, .2, .18, ROOT_C);
    ball(fist, .36, stone, 'wood');
    if (fr) continue;
    // 늘어진 덩굴과 어깨의 버섯: vines swinging from the shoulder stone, two glowing caps on top
    for (let v = 0; v < 2; v++) { const sw = Math.sin(t * 1.6 + side + v * 2) * .08; let q = P(-.2 + v * .3, side * (1.22 + v * .04), 2.12 + bob);
      for (let n = 0; n < 4 + v; n++) { const nq = [q[0] + (fx * sw + sx * side * .03) * Z, q[1] + (fy * sw + sy * side * .03) * Z, q[2] - .2 * Z * k]; bone(q, nq, .055, .045, n % 2 ? MOSS : [58, 92, 50]); q = nq; }
      ball(q, .08, MOSS); }
    for (let m = 0; m < 3; m++) { const d = [[-.15, 0, 1], [.3, .45, .85], [-.35, .5, .8]][m], L = Math.hypot(...d), q = P(.05 + d[0] / L * .44, side * (.9 + d[1] / L * .44), 2.35 + bob + d[2] / L * .44);
      bone([q[0], q[1], q[2] - .1 * Z * k], q, .035, .03, [220, 214, 196]); ball(q, .1 - m * .015, m === 1 ? MUSH_CAP2 : MUSH_CAP, 'gloss'); }
  }
  if (!dead) { castShadow(e.x, e.y, 2.8, 1.9, 1, 0); castShadow(e.x, e.y, 0, 1.5, 2, 0); }
}
const ROBE = [56, 74, 80], ROBE_HEM = [100, 124, 122], KEEPER_EYE = [190, 255, 236];
function drawKeeper(e) {
  const t = G.time, dead = e.state === 'dead', Z = 1.6;
  let k = dead ? Math.max(.05, Math.min(1, e.t / .35)) : 1;
  if (e.state === 'blinkW') k = Math.max(.08, e.t / .55);
  if (e.state === 'novaW') k = Math.min(1, .3 + (1 - e.t / .7) * 1.4);
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const hover = .35 + Math.sin(t * 1.8) * .12 + (e.state === 'groggy' ? -.3 : 0);
  const P = (a, b, c) => [e.x + (fx * a + sx * b) * Z, e.y + (fy * a + sy * b) * Z, (c + hover) * Z * k];
  const ball = (c, r, col, mode = 'solid') => sphere(c[0], c[1], c[2], r * k * Z, col, mode);
  const bone = (a, b, r0, r1, col, m = 'solid') => capsule(a, b, r0 * Z * k, r1 * Z * k, () => col, m);
  let robe = ROBE, hem = ROBE_HEM, glow = KEEPER_EYE;
  const winding = e.state === 'sweepW' || e.state === 'drownW' || e.state === 'novaW' || e.state === 'summonW';
  if (winding && Math.floor(t * 12) % 2) robe = [92, 70, 84];
  if (e.state === 'groggy') { robe = [70, 76, 78]; glow = [90, 110, 104]; }
  if (e.flash > 0) { robe = FLASH; hem = FLASH; }
  // the robe: wide at the hem, ragged and drifting, nothing underneath
  for (let n = 0; n < 9; n++) {
    const a = n / 9 * 6.283, wv = Math.sin(t * 3 + n * 1.7) * .08;
    ball(P(Math.cos(a) * .55 + wv, Math.sin(a) * .55, .1 + Math.abs(Math.sin(t * 2 + n)) * .12), .22, n % 2 ? hem : robe);
  }
  bone(P(-.02, 0, .45), P(0, 0, 1.75), .6, .34, robe, 'cloth');   // one long fall of cloth, wide at the hem
  bone(P(0, -.38, 1.75), P(0, .38, 1.75), .2, .2, robe, 'cloth');   // the shoulders
  // a pointed hood, the dark face inside it, two cold eyes
  bone(P(.02, 0, 2.05), P(-.18, 0, 2.6), .34, .08, robe);
  ball(P(.2, 0, 2.06), .22, [18, 22, 26]);
  if (!dead) for (const side of [-1, 1]) ball(P(.38, side * .1, 2.14), .05, glow, 'gloss');
  // a lantern held out on a hooked pole; the other hand drags an anchor on a chain
  const hand = P(.55, .45, 1.45), pole = P(.85, .5, 2.4), lamp = P(1.05, .5, 2.05);
  bone(P(.05, .35, 1.75), hand, .11, .08, robe);
  bone(P(.3, .45, .6), pole, .04, .04, WOOD_DARK);
  bone(pole, P(1.05, .5, 2.3), .03, .03, [60, 58, 64]);
  const lit = e.state === 'sweepW' ? (Math.floor(t * 16) % 2 ? [255, 255, 230] : LAMP_C) : e.state === 'sweep' ? [255, 255, 240] : e.state === 'groggy' ? [120, 100, 70] : LAMP_C;
  ball(lamp, .18, lit, 'gloss');
  ball(P(1.05, .5, 2.28), .1, [60, 58, 64]);
  const lh = P(.2, -.42, 1.45);
  bone(P(.05, -.35, 1.75), lh, .1, .08, robe);
  let prev = lh;
  for (let n = 1; n <= 6; n++) { const c = P(.2 - n * .2, -.5 - n * .05, Math.max(-.32, 1.45 - n * .32)); c[2] = Math.max(.06, c[2]); ball(c, .05, [96, 96, 104]); prev = c; }
  bone(prev, [prev[0] - fx * .5, prev[1] - fy * .5, .1], .06, .06, [90, 90, 98]);
  for (const sd of [-1, 1]) bone([prev[0] - fx * .5, prev[1] - fy * .5, .1], [prev[0] - fx * .5 + sx * sd * .35, prev[1] - fy * .5 + sy * sd * .35, .3], .05, .03, [90, 90, 98]);
  if (!dead && k > .5) { castShadow(e.x, e.y, 1.6 * Z, 1.2, 1, .4); castShadow(e.x, e.y, 0, .9, 2, .4); }
}
function drawKeeperTelegraph(e) {
  const fat = pts => { const out = []; for (const [x, y] of pts) out.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); return out; };
  const tick = Math.floor(G.time * 12);
  if (e.state === 'sweepW') {
    // the fan the beam will sweep through, and an arrow of its direction
    const pts = [], k = 1 - clamp(e.t, 0, 1);
    for (let n = 0; n <= 36; n++) {
      if ((n + tick) % 4 === 0) continue;
      const a = lerp(e.a0, e.a1, n / 36), q = project(e.x + Math.cos(a) * BEAM_LEN, e.y + Math.sin(a) * BEAM_LEN, 0); pts.push([q.sx, q.sy]);
    }
    for (const a of [e.a0, e.a1]) for (let d = 1; d < BEAM_LEN; d += .4) { const q = project(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0); pts.push([q.sx, q.sy]); }
    const a = lerp(e.a0, e.a1, k * .3);
    for (let d = 1; d < BEAM_LEN; d += .3) for (const sd of [-1, 1]) { const q = project(e.x + Math.cos(a) * d - Math.sin(a) * sd * BEAM_W, e.y + Math.sin(a) * d + Math.cos(a) * sd * BEAM_W, 0); pts.push([q.sx, q.sy]); }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'sweep' && e.beam != null) {
    const a = e.beam, pts = [], core = [];
    for (let d = .8; d < BEAM_LEN; d += .22) {
      for (let w = -BEAM_W; w <= BEAM_W; w += .28) {
        const q = project(e.x + Math.cos(a) * d - Math.sin(a) * w, e.y + Math.sin(a) * d + Math.cos(a) * w, .05);
        (Math.abs(w) < .3 ? core : pts).push([q.sx, q.sy]);
      }
    }
    drawDots(fat(pts), rgb(255, 214, 120)); drawDots(fat(core), rgb(255, 252, 230));
  } else if (e.state === 'drownW' && e.pools) {
    const pts = [], k = 1 - clamp(e.t / 1.05, 0, 1);
    for (const q of e.pools) for (let n = 0; n < 28; n++) {
      if ((n + tick) % 4 === 0) continue;
      const a = n / 28 * 6.283, o = project(q.x + Math.cos(a) * DROWN_R, q.y + Math.sin(a) * DROWN_R, 0), i = project(q.x + Math.cos(a) * DROWN_R * k, q.y + Math.sin(a) * DROWN_R * k, 0);
      pts.push([o.sx, o.sy]); if (n % 2) pts.push([i.sx, i.sy]);
    }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'blinkW' && e.bx != null) {
    const pts = [];
    for (let n = 0; n < 20; n++) { const a = n / 20 * 6.283 + G.time * 3, q = project(e.bx + Math.cos(a) * 1.1, e.by + Math.sin(a) * 1.1, 0); pts.push([q.sx, q.sy]); }
    drawDots(fat(pts), rgb(170, 255, 220));
  } else if (e.state === 'novaW') {
    const pts = [], n = e.hp / e.maxHp < .5 ? NOVA_N + 4 : NOVA_N, k = 1 - clamp(e.t / .7, 0, 1);
    for (let m = 0; m < n; m++) { const a = m / n * 6.283; for (let d = 1; d < 1 + k * 3; d += .4) { const q = project(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0); pts.push([q.sx, q.sy]); } }
    drawDots(fat(pts), rgb(170, 255, 220));
  } else if (e.state === 'summonW') {
    const pts = [];
    for (let n = 0; n < 3; n++) { const a = n / 3 * 6.283 + G.time * 2; for (let m = 0; m < 10; m++) { const b = m / 10 * 6.283, q = project(e.x + Math.cos(a) * 3.2 + Math.cos(b) * .6, e.y + Math.sin(a) * 3.2 + Math.sin(b) * .6, 0); pts.push([q.sx, q.sy]); } }
    drawDots(fat(pts), rgb(170, 255, 220));
  }
}
const SLAB_C = [[70, 66, 56], [92, 86, 72], [112, 104, 86]], RIFT_SLAB = [[70, 56, 112], [100, 82, 156], [146, 126, 204]];
const tintSlabs = (n0, pal) => { for (let i = n0; i < G.spikes.length; i++) G.spikes[i].pal = pal; };   // 틈의 바위: the same slabs in night-violet stone
function drawRockSlab(s) {
  // 솟는 바위판: a broken plate of swamp-bed rock punches up leaning away from the blow, holds, then sinks back into the mud
  const up = s.t < .1 ? 1 - Math.pow(1 - s.t / .1, 3) : s.t < .55 ? 1 : 1 - (s.t - .55) / .35, sc = s.sc || 1;
  if (up <= .02) return;
  const ca = Math.cos(s.a), sa = Math.sin(s.a), L = s.lean, h = 1.15 * sc, w = .42 * sc * s.w, th = .13 * sc;
  const V = [ca * Math.sin(L) * h * .5, sa * Math.sin(L) * h * .5, Math.cos(L) * h * .5];   // up the slab, tipped forward
  const U = [-sa * Math.cos(s.roll) * w, ca * Math.cos(s.roll) * w, Math.sin(s.roll) * w];   // across the crack
  const N = [ca * Math.cos(L) * th, sa * Math.cos(L) * th, -Math.sin(L) * th];
  const sink = (1 - up) * h + .12, c = [s.x + V[0], s.y + V[1], V[2] - sink];
  const PAL = s.pal || SLAB_C, col = PAL[Math.floor(hash(s.x * 7 | 0, s.y * 7 | 0) * 3)];
  obb(c, N, U, V, col, 'rough');
  if (up > .5) obb([c[0] + V[0] * .9 + U[0] * .3 * s.side, c[1] + V[1] * .9 + U[1] * .3 * s.side, c[2] + V[2] * .9], N.map(v => v * .9), U.map(v => v * .45), V.map(v => v * .22), PAL[2], 'rough');   // 깨진 모서리
  // 흙덩이: muck and grit thrown off as it breaks the surface
  if (s.t < .25) { const pts = [], k = s.t / .25; for (let i = 0; i < 14; i++) { const a = i * 2.4 + s.a, r = .2 + k * (.5 + (i % 3) * .2), q = project(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, Math.sin(k * Math.PI) * (.4 + (i % 4) * .15)); pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, s.pal ? rgb(90, 72, 140) : rgb(78, 70, 50)); }
  // 갈라진 땅: a dark lip of torn mud round the base
  const lip = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, q = project(s.x + Math.cos(a) * (w * .9 + .1) * Math.abs(Math.cos(a - s.a + 1.57)) + Math.cos(a) * .12, s.y + Math.sin(a) * (w * .9 + .1) * Math.abs(Math.cos(a - s.a + 1.57)) + Math.sin(a) * .12, .02); if (i % 3) lip.push([q.sx | 0, q.sy | 0]); }
  drawDots(lip, s.pal ? rgb(30, 22, 52) : rgb(40, 36, 28));
}
function drawSpikes() {
  for (const s of G.spikes) {
    if (s.t < 0 || s.t > .9) continue;
    if (s.rock) { drawRockSlab(s); continue; }
    const up = s.t < .12 ? s.t / .12 : 1 - Math.max(0, s.t - .5) / .4, h = (s.small ? .7 : 1.25) * up;
    if (h <= .02) continue;
    capsule([s.x, s.y, -.1], [s.x + Math.cos(s.a) * .25, s.y + Math.sin(s.a) * .25, h], s.small ? .16 : .22, .04, () => ROOT_C, 'solid');
  }
  G.spikes = G.spikes.filter(s => s.t < .9);
}
function drawBossTelegraph(e) {
  // fat 2x2 dots: the boss's blows hurt, so their warning has to read at a glance
  const fat = pts => { const out = []; for (const [x, y] of pts) out.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); return out; };
  const tick = Math.floor(G.time * 12);
  if (e.state === 'slamW') {
    const pts = [], k = 1 - clamp(e.t / .95, 0, 1);
    for (let n = 0; n < 64; n++) { if ((n + tick) % 4 === 0) continue; const a = n / 64 * 6.283, q = project(e.x + Math.cos(a) * SLAM_R, e.y + Math.sin(a) * SLAM_R, 0); pts.push([q.sx, q.sy]); }
    for (let n = 0; n < 40; n++) { const a = n / 40 * 6.283, q = project(e.x + Math.cos(a) * SLAM_R * k, e.y + Math.sin(a) * SLAM_R * k, 0); pts.push([q.sx, q.sy]); }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'rootW') {
    const pts = [];
    for (const a of e.lines) {
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let d = 1.6, n = 0; d < ROOT_LEN; d += .32, n++) {
        if ((n + tick) % 3 === 0) continue;
        for (const side of [-1, 1]) { const q = project(e.x + ca * d - sa * side * ROOT_W, e.y + sa * d + ca * side * ROOT_W, 0); pts.push([q.sx, q.sy]); }
      }
    }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'summonW') {
    const pts = [];
    for (let n = 0; n < 3; n++) { const a = n / 3 * 6.283 + G.time * 2; for (let m = 0; m < 10; m++) { const b = m / 10 * 6.283, q = project(e.x + Math.cos(a) * 3 + Math.cos(b) * .6, e.y + Math.sin(a) * 3 + Math.sin(b) * .6, 0); pts.push([q.sx, q.sy]); } }
    drawDots(fat(pts), rgb(150, 220, 120));
  }
}
function drawSpore(e) {
  let sq = 1, col = CAP, z = 0;
  if (e.state === 'spawn') z = -(e.t / .7) * 1;
  if (e.state === 'dead') sq = Math.min(1, e.t / .35);
  if (e.state === 'puff') { const k = 1 - e.t / .6; sq = k < .65 ? 1 - k / .65 * .22 : .78 + (k - .65) / .35 * .5; }   // 움츠렸다가 펑
  if (e.slow > 0) col = [150, 90, 120];
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  // 흔들흔들: the cap sways on its stem, a little hop-shuffle when it moves
  const wob = Math.sin(G.time * 2.4 + e.bob) * .05 + Math.sin(G.time * 5.1 + e.bob * 2) * .02, ox = e.x + sx * wob, oy = e.y + sy * wob;
  capsule([e.x, e.y, z + .1], [ox, oy, z + .5 * sq], .2, .17, () => e.flash > 0 ? FLASH : STEM, 'solid');
  const capZ = z + .62 * sq, cr = .42 * Math.sqrt(sq) * (e.state === 'puff' && sq < 1 ? 1 + (1 - sq) * .6 : 1);
  sphere(ox, oy, capZ, cr, col, 'solid');
  if (e.state !== 'dead') {
    for (const [a, b, c] of [[-.15, .15, .3], [.12, -.2, .32], [-.05, -.05, .4]]) sphere(e.x + fx * a + sx * b, e.y + fy * a + sy * b, capZ + c * sq, .07, [244, 236, 220], 'solid');
    for (const side of [-1, 1]) sphere(e.x + fx * .2 + sx * side * .09, e.y + fy * .2 + sy * side * .09, z + .38, .05, EYE, 'solid');
  }
  castShadow(e.x, e.y, capZ, cr * .9, 1, 0);
}
const TOAD = [70, 112, 92], TOAD_BIG = [120, 128, 130], TOAD_SPOT = [44, 74, 64], TOAD_BELLY = [204, 190, 128], TOAD_EYE = [236, 200, 80], WISP = [150, 210, 255], TONGUE_C = [214, 96, 110];
const FROST = [[60, 120, 220], [110, 180, 255], [200, 236, 255]];
function drawTongue(e, from, len) {
  if (!e.ext) return;
  const ca = Math.cos(e.yaw), sa = Math.sin(e.yaw), L = len * e.ext;
  const tip = [from[0] + ca * L, from[1] + sa * L, .5];
  capsule(from, tip, .07, .06, () => TONGUE_C, 'solid');
  sphere(tip[0], tip[1], tip[2], .14, [230, 120, 130], 'gloss');
}
function drawToad(e) {
  const big = e.type === 'elite', S = big ? 1.65 : 1;
  let z = 0, sq = 1, col = big ? (e.frost ? [176, 204, 222] : TOAD_BIG) : TOAD;
  if (e.state === 'spawn') z = -(e.t / .7) * .9;
  if (e.state === 'dead') sq = Math.min(1, e.t / .35);
  let sv = 1, sw = 1, air = false;
  if (e.state === 'chase') { const hp = hopShape((e.hop || 0) % 1); z = hp.z * .34 * S; sv = hp.sv; sw = hp.sw; air = !!hp.air; }
  if (e.state !== 'spawn') hopLand(e, air, .6 * S, [96, 110, 80]);
  if (e.state === 'aim') { const k = 1 - e.t / e.T; sq = 1 - k * .15; if (Math.floor(G.time * 14) % 2) col = MOSS_ANGRY; }
  if (e.state === 'fogW') sq = 1 + (1 - e.t / .8) * .25;
  if (e.state === 'rest') sq = .88 + Math.sin(G.time * 6) * .03;
  if (e.state === 'groggy') sq = .85 + Math.sin(G.time * 10) * .03;
  if (e.slow > 0) col = [col[0] * .8, col[1] * .9, Math.min(255, col[2] * 1.4 + 40)];
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + fx * f * S * sw + sx * s2 * S * sw, e.y + fy * f * S * sw + sy * s2 * S * sw, z + h * S * sq * sv];
  blob(...P(-.05, 0, 0).slice(0, 2), z, .44 * S * sq * (sv < 1 ? 1 : 1), sv, sw, col, 'gloss', fx, fy);
  sphere(...P(-.05, 0, .26), .38 * S * sq * Math.min(sv, sw), e.flash > 0 ? FLASH : TOAD_BELLY, 'solid');
  sphere(...P(.32, 0, .42), .3 * S * sq, col, 'gloss');
  if (e.state !== 'dead') {
    for (const k of [[-.2, .22, .66], [.05, -.25, .7], [-.3, -.1, .72], [.1, .28, .6]]) sphere(...P(k[0], k[1], k[2]), .08 * S, e.flash > 0 ? FLASH : big ? [210, 220, 214] : TOAD_SPOT, 'rough');
    for (const side of [-1, 1]) {
      sphere(...P(.4, side * .17, .68), .1 * S, TOAD_EYE, 'gloss');
      sphere(...P(.47, side * .19, .7), .045 * S, EYE, 'solid');
      if (air) capsule(P(-.25, side * .32, .3), P(-.75, side * .42, .1), .13 * S, .07 * S, () => col, 'solid');   // 뒷다리 쭉
      else capsule(P(-.25, side * .32, .3), P(.05, side * .52, .02), .13 * S, .07 * S, () => col, 'solid');
      capsule(P(.3, side * .22, .22), P(.42, side * .3, .02), .06 * S, .05 * S, () => col, 'solid');
    }
    const throat = e.state === 'aim' ? 1.3 : e.state === 'fogW' ? 1.6 : Math.floor(G.time * 1.3 + e.bob) % 3 === 0 ? .8 : 0;
    if (throat) sphere(...P(.42, 0, .2), .16 * S * throat, TOAD_BELLY, 'solid');
    if (big) for (let k = 0; k < 3; k++) sphere(...P(-.1 + k * .12, (k - 1) * .2, .82), .07 * S, [200, 214, 210], 'solid');   // a pale crest of fog-warts
    drawTongue(e, P(.58, 0, .32), TONGUE(e));
  }
  castShadow(e.x, e.y, z + .4 * S, .45 * S, 1, 0);
  if (z > .2) castShadow(e.x, e.y, 0, .4 * S, 2, 0);
}
// 서리불 도깨비: a cold blue flame with two dark eyes; its tongues of fire flicker upward
function drawWisp(e) {
  let a = 1, z = 1.05 + Math.sin(G.time * 2.2 + e.bob) * .12;
  if (e.state === 'spawn') a = 1 - e.t / .7;
  if (e.state === 'dead') a = Math.min(1, e.t / .35);
  const cast = e.state === 'cast', k = cast ? 1 - e.t / .8 : 0;
  if (a < .1) return;
  const fl = Math.floor(G.time * 12), fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const pal = e.flash > 0 ? [FLASH, FLASH, FLASH] : FROST;
  sphere(e.x, e.y, z, .3 * a * (1 + k * .25), pal[0], 'solid');
  sphere(e.x, e.y, z + .05, .22 * a * (1 + k * .3), pal[1], 'gloss');
  for (let n = 0; n < 5; n++) {   // flame tongues
    const ang = n / 5 * 6.283 + G.time * 2, h = .25 + hash(n, fl % 5) * .35;
    sphere(e.x + Math.cos(ang) * .12, e.y + Math.sin(ang) * .12, z + .2 + h * a, .09 * a, n % 2 ? pal[1] : pal[2], 'solid');
  }
  sphere(e.x, e.y, z + .5 * a, .07 * a, pal[2], 'gloss');
  if (e.state !== 'dead') for (const side of [-1, 1]) sphere(e.x + fx * .24 + sx * side * .09, e.y + fy * .24 + sy * side * .09, z + .04, .045, [20, 30, 60], 'solid');
  castShadow(e.x, e.y, z, .25, 1, .4);
}
// 갈대 창병: an upright lizard in a reed skirt with a long spear
const LIZ = [96, 128, 70], LIZ_BELLY = [196, 186, 120], REED_SKIRT = [150, 132, 74];
function drawLancer(e) {
  let z = 0, sq = 1, col = LIZ, P;
  if (e.state === 'spawn') z = -(e.t / .7) * 1.2;
  if (e.state === 'dead') sq = Math.min(1, e.t / .35);
  if (e.state === 'windup' && Math.floor(G.time * 14) % 2) col = MOSS_ANGRY;
  if (e.slow > 0) col = [col[0] * .8, col[1] * .9, Math.min(255, col[2] * 1.4 + 40)];
  if (e.flash > 0) col = FLASH;
  if (e.squash) sq *= 1 - e.squash * .9;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  P = (f, s2, h) => [e.x + fx * f + sx * s2, e.y + fy * f + sy * s2, z + h * sq];
  // 두 발 걷기: knees bend, the lifted foot clears the ground, the body bobs and the tail swings against the stride
  const g = e.stride || 0, mv = /chase|retreat|back/.test(e.state || '') ? 1 : .1, crouchL = e.state === 'windup' ? .12 : 0, lunge = e.state === 'thrust' ? .18 : 0;
  const bobL = Math.abs(Math.cos(g)) * .05 * mv - crouchL;
  const P0 = P; P = (f, s2, h) => P0(f + (h > .4 ? lunge * (h - .4) : 0), s2, h > .3 ? h + bobL : h);
  for (const side of [-1, 1]) {
    const a = g + (side > 0 ? 0 : Math.PI), sw = Math.sin(a) * .22 * mv + (side > 0 ? lunge * .3 : -lunge * .4), up = Math.max(0, Math.cos(a)) * .16 * mv;
    const hip = P(-.05, side * .14, .55), foot = P0(sw, side * .2, .02 + up), knee = P0(sw * .5 + .12 + up * .3 + crouchL * .5, side * .18, .3 + up * .6 + bobL * .5);
    capsule(hip, knee, .09, .08, () => col, 'solid'); capsule(knee, foot, .08, .06, () => col, 'solid');
    capsule(foot, P0(sw + .12, side * .2, .02 + up * .6), .05, .03, () => col, 'solid');   // 발가락
  }
  const tw = Math.sin(g) * .18 * mv;
  capsule(P(-.15, 0, .5), P(-.5, tw * .5, .26), .13, .08, () => col, 'shell'); capsule(P(-.5, tw * .5, .26), P(-.85, tw * 1.2, .08), .08, .035, () => col, 'shell');   // tail
  for (let n = 0; n < 7; n++) { const a = n / 7 * 6.283; capsule(P(Math.cos(a) * .2, Math.sin(a) * .2, .72), P(Math.cos(a) * .3, Math.sin(a) * .3, .4), .05, .05, () => REED_SKIRT, 'solid'); }
  capsule(P(0, 0, .65), P(.05, 0, 1.25), .22, .18, () => col, 'shell');
  sphere(...P(.12, 0, .95), .14, e.flash > 0 ? FLASH : LIZ_BELLY, 'solid');
  capsule(P(.08, 0, 1.35), P(.38, 0, 1.38), .15, .08, () => col, 'shell');   // the long head
  if (e.state !== 'dead') for (const side of [-1, 1]) sphere(...P(.2, side * .1, 1.45), .045, TOAD_EYE, 'gloss');
  // the spear: pulled back in the wind-up, driven forward in the thrust
  const back = e.state === 'windup' ? -.45 * (1 - e.t / .55) : e.state === 'thrust' ? .55 : 0;
  const hand = P(.25 + back, .22, 1.0), tail = P(-.9 + back, .22, 1.08), tip = P(1.6 + back, .22, .92);
  capsule(P(.05, .2, 1.15), hand, .06, .05, () => col, 'solid');
  capsule(tail, tip, .035, .035, () => REED, 'solid');
  capsule([tip[0] - fx * .25, tip[1] - fy * .25, tip[2] + .01], tip, .06, .015, () => STEEL, 'gloss');
  castShadow(e.x, e.y, z + .9, .4, 1, 0);
}
// 검은물 두꺼비 여왕: a huge black toad half sunk in her hole, a ring of pale ice warts like a crown
const QUEEN_C = [40, 52, 66], QUEEN_BELLY = [150, 160, 150], QUEEN_SPOT = [96, 140, 170];
function drawQueen(e) {
  if (e.state === 'under') return;
  const S = 2.4, t = G.time;
  let sink = -.35, col = QUEEN_C;
  if (e.state === 'dive') sink = -.35 - (1 - e.t / .6) * 1.6;
  if (e.state === 'rise') sink = -.35 - (e.t / .45) * 1.6;
  if (e.state === 'spawn') sink = -2;
  if (e.state === 'dead') sink = -.35 - (1 - Math.min(1, e.t / .35)) * 1.2;
  if ((e.state === 'aim' || e.state === 'novaW' || e.state === 'summonW') && Math.floor(t * 12) % 2) col = [80, 60, 90];
  if (e.state === 'groggy') col = [70, 76, 84];
  if (e.flash > 0) col = FLASH;
  const swell = e.state === 'novaW' ? 1 + (1 - e.t / .9) * .15 : 1;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + (fx * f + sx * s2) * S, e.y + (fy * f + sy * s2) * S, h * S + sink];
  const ball = (c, r, cc, mode = 'solid') => sphere(c[0], c[1], c[2], r * S, cc, mode);
  ball(P(-.05, 0, .36), .44 * swell, col);
  ball(P(0, 0, .26), .38 * swell, e.flash > 0 ? FLASH : QUEEN_BELLY);
  ball(P(.32, 0, .42), .3, col);
  for (let k = 0; k < 7; k++) { const a = -1.2 + k * .4; ball(P(-.08 + Math.cos(a) * .18, Math.sin(a) * .26, .8), .05, e.flash > 0 ? FLASH : [214, 236, 250], 'gloss'); }   // crown of ice warts
  for (const k of [[-.25, .25, .6], [-.3, -.2, .64], [.0, .32, .55]]) ball(P(k[0], k[1], k[2]), .06, QUEEN_SPOT, 'rough');
  for (const side of [-1, 1]) {
    ball(P(.4, side * .17, .68), .1, e.state === 'groggy' ? [120, 110, 90] : [180, 240, 255], 'gloss');
    ball(P(.47, side * .19, .7), .04, EYE);
    capsule(P(.3, side * .3, .22), P(.5, side * .42, .02), .07 * S, .05 * S, () => col, 'solid');
  }
  if (e.state === 'aim') ball(P(.45, 0, .2), .2, QUEEN_BELLY);
  drawTongue(e, P(.6, 0, .3), QUEEN_TONGUE);
  castShadow(e.x, e.y, 1.4, 1.2, 1, 0);
}
// marks on the ground: tongue lines, the lancer's reach, frost-fire lines, the queen's cold burst and where she will rise
function lineMark(x, y, a, len, w, color, tick) {
  const pts = [], ca = Math.cos(a), sa = Math.sin(a);
  for (let d = .5, n = 0; d < len; d += .3, n++) {
    if ((n + tick) % 3 === 0) continue;
    for (const side of [-1, 1]) { const q = project(x + ca * d - sa * side * w, y + sa * d + ca * side * w, 0); pts.push([q.sx, q.sy]); }
  }
  drawDots(pts, color);
}
function drawToadMark(e) {
  const tick = Math.floor(G.time * 12);
  if (e.state === 'aim') {
    lineMark(e.x, e.y, e.yaw, TONGUE(e), TONGUE_W, HURT, tick);
    const k = 1 - e.t / e.T, pts = [];
    for (let d = .5; d < TONGUE(e) * k; d += .25) { const q = project(e.x + Math.cos(e.yaw) * d, e.y + Math.sin(e.yaw) * d, 0); pts.push([q.sx, q.sy]); }
    drawDots(pts, rgb(255, 150, 110));
  } else if (e.state === 'fogW') ring(e.x, e.y, 4.6 * (1 - e.t / .8), 30, rgb(220, 226, 220), true);
}
function drawLancerMark(e) {
  if (e.state === 'windup') lineMark(e.x, e.y, e.yaw, LANCE + .4, .45, HURT, Math.floor(G.time * 12));
}
function drawWispCast(e) {
  const pts = [], k = 1 - e.t / .8;
  for (let m = 0; m < 3; m++) {
    const a = e.yaw + (m - 1) * .3;
    for (let d = .6; d < .6 + k * 3.5; d += .35) { const q = project(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, .02); pts.push([q.sx, q.sy]); }
  }
  drawDots(pts, rgb(150, 210, 255));
}
function drawQueenMark(e) {
  const fat = pts => { const out = []; for (const [x, y] of pts) out.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]); return out; };
  const tick = Math.floor(G.time * 12);
  if (e.state === 'aim') {
    const pts = [], ca = Math.cos(e.yaw), sa = Math.sin(e.yaw);
    for (let d = 1, n = 0; d < QUEEN_TONGUE; d += .3, n++) { if ((n + tick) % 3 === 0) continue; for (const side of [-1, 1]) { const q = project(e.x + ca * d - sa * side * .8, e.y + sa * d + ca * side * .8, 0); pts.push([q.sx, q.sy]); } }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'novaW' || (e.state === 'reel' && e.grab)) {
    const pts = [], k = e.state === 'novaW' ? 1 - clamp(e.t / .9, 0, 1) : 0;
    for (let n = 0; n < 60; n++) { if ((n + tick) % 4 === 0) continue; const a = n / 60 * 6.283, q = project(e.x + Math.cos(a) * QUEEN_NOVA, e.y + Math.sin(a) * QUEEN_NOVA, 0); pts.push([q.sx, q.sy]); }
    for (let n = 0; n < 36; n++) { const a = n / 36 * 6.283, q = project(e.x + Math.cos(a) * QUEEN_NOVA * k, e.y + Math.sin(a) * QUEEN_NOVA * k, 0); pts.push([q.sx, q.sy]); }
    drawDots(fat(pts), rgb(150, 210, 255));
  } else if (e.state === 'under' && e.next && e.t < .8) {
    const pts = [];   // rings spreading on the hole she will come out of
    for (let r = 0; r < 3; r++) { const rr = .6 + ((G.time * 1.5 + r / 3) % 1) * 1.6; for (let n = 0; n < 24; n++) { const a = n / 24 * 6.283, q = project(e.next.x + Math.cos(a) * rr, e.next.y + Math.sin(a) * rr, 0); pts.push([q.sx, q.sy]); } }
    drawDots(fat(pts), HURT);
  } else if (e.state === 'summonW') {
    for (const h of MAP.holes || []) ring(h.x, h.y, 1.6, 20, rgb(150, 210, 255), true);
  }
}
// burning ash: glowing embers scattered on the ground, dimming as it burns out
function drawAshes() {
  for (const a of G.ashes) {
    const fade = Math.min(1, a.t / .8), hot = [], dim = [];
    for (let n = 0; n < 130; n++) {
      const r = Math.sqrt(hash(n, 7)) * a.r, ang = hash(n, 3) * 6.283, q = project(a.x + Math.cos(ang) * r, a.y + Math.sin(ang) * r, 0);
      if (hash(n, 11) > fade) continue;
      ((n + Math.floor(G.time * 6)) % 3 === 0 ? hot : dim).push([q.sx, q.sy], [q.sx + 1, q.sy], [q.sx, q.sy + 1]);
    }
    drawDots(dim, rgb(110, 60, 40)); drawDots(hot, rgb(255, 150, 60));
    ring(a.x, a.y, a.r, 28, rgb(200, 90, 40), true);
  }
}
// the shadow double: a checkered see-through figure in violet
function drawClones() {
  for (const c of G.clones) {
    const q0 = project(c.x, c.y, 0), q1 = project(c.x, c.y, 1.7), pts = [], fade = Math.min(1, c.life / .2);
    const h = q0.sy - q1.sy, w = h * .22;
    for (let y = Math.floor(q1.sy); y <= q0.sy; y++) {
      const f = (y - q1.sy) / h, half = f < .2 ? w * .7 * Math.sin(f / .2 * Math.PI / 2 + .3) : f < .6 ? w : w * .6;
      for (let x = Math.floor(q0.sx - half); x <= q0.sx + half; x++) if ((x + y) % 2 === 0 && hash(x, y) < fade) pts.push([x, y]);
    }
    drawDots(pts, rgb(120, 104, 170));
  }
}
// 안개 두꺼비's fog: thick, nearly opaque banks that hide what is inside them
function drawMists() {
  if (!G.mists.length) return;
  const x0 = Math.max(0, clipX0), y0 = Math.max(0, clipY0), x1 = Math.min(W - 1, clipX1), y1 = Math.min(H - 1, clipY1);
  for (const m of G.mists) {
    const fade = Math.min(1, m.t / 1.2, (m.T - m.t) / .5 + .2), c = project(m.x, m.y, 0), rx = Math.ceil(m.r * 26), ry = Math.ceil(m.r * 18);
    for (let iy = Math.max(y0, Math.floor(c.sy - ry - 30)); iy <= Math.min(y1, c.sy + ry); iy++) for (let ix = Math.max(x0, Math.floor(c.sx - rx)); ix <= Math.min(x1, c.sx + rx); ix++) {
      const g = unproject(ix + .5, iy + .5), d = Math.hypot(g.x - m.x, g.y - m.y) / m.r;
      if (d > 1) continue;
      const f = (1 - d * d) * .9 * fade + (noise(ix * .03 + G.time * .2, iy * .05) - .5) * .25;
      if (bayerAt(ix, iy) > f) continue;
      const i = iy * W + ix, px = pix[i];
      pix[i] = rgb((px & 255) * .25 + 168, (px >> 8 & 255) * .25 + 174, (px >> 16 & 255) * .25 + 170);
    }
  }
}
function drawOrbs() {
  for (const o of G.orbs) {
    const z = 1 + Math.sin(o.t * 9) * .06, pts = [];
    for (let k = 1; k <= 9; k++) { const w = Math.sin(o.t * 14 + k * .9) * .08 * k / 9, q = project(o.x - o.dx * k * .16 - o.dy * w, o.y - o.dy * k * .16 + o.dx * w, z); if (k < 4 || (k + Math.floor(G.time * 20)) % 2) pts.push([q.sx | 0, q.sy | 0], [(q.sx | 0) + (k < 4), q.sy | 0]); }   // 구슬: 흔들리는 긴 꼬리
    drawDots(pts.slice(0, 6), o.fire ? rgb(255, 230, 150) : rgb(230, 250, 255)); drawDots(pts.slice(6), o.fire ? rgb(255, 120, 50) : rgb(120, 190, 255));
    const c = project(o.x, o.y, 0);
    drawDots([[c.sx, c.sy], [c.sx + 1, c.sy], [c.sx - 1, c.sy]], rgb(90, 140, 120));   // where it is over the ground
  }
}
// 안개: slow drifting banks of fog, dithered over the whole view; anchored to the world, not the screen
const FOG_C = [206, 214, 206];
const FOG_CELL = 8;
let fogGrid = null;
function drawFog() {
  const t = STILL ? 0 : G.time, cell = FOG_CELL;
  const x0 = Math.max(0, clipX0), y0 = Math.max(0, clipY0), x1 = Math.min(W - 1, clipX1), y1 = Math.min(H - 1, clipY1);
  const gx0 = Math.floor(x0 / cell), gy0 = Math.floor(y0 / cell), gw = Math.ceil(x1 / cell) - gx0 + 2, gh = Math.ceil(y1 / cell) - gy0 + 2;
  if (!fogGrid || fogGrid.length < gw * gh) fogGrid = new Float32Array(gw * gh);
  const pr = G.player ? project(G.player.x, G.player.y, 1) : null;
  let any = false;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {   // density at the cell corners
    const cx = (gx0 + i) * cell, cy = (gy0 + j) * cell;
    let f = noise(cx * .006 + t * .035, cy * .011 + 3) * 1.25 + noise(cx * .017 - t * .05, cy * .03) * .45 - .88;
    if (pr) { const dd = Math.hypot(cx - pr.sx, (cy - pr.sy) * 1.6); if (dd < 110) f -= (110 - dd) / 110 * .45; }   // the hero clears a little room
    f = clamp(f, 0, .42); fogGrid[j * gw + i] = f; if (f > 0) any = true;
  }
  if (!any) return;
  for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
    const a = fogGrid[j * gw + i], b = fogGrid[j * gw + i + 1], c = fogGrid[(j + 1) * gw + i], d = fogGrid[(j + 1) * gw + i + 1];
    if (a + b + c + d <= 0) continue;
    const bx = (gx0 + i) * cell, by = (gy0 + j) * cell;
    for (let v = 0; v < cell; v++) {
      const iy = by + v; if (iy < y0 || iy > y1) continue;
      const l = a + (c - a) * v / cell, r = b + (d - b) * v / cell;
      for (let u = 0; u < cell; u++) {
        const ix = bx + u; if (ix < x0 || ix > x1) continue;
        const f = l + (r - l) * u / cell;
        if (bayerAt(ix, iy) > f * 1.6) continue;
        const k = iy * W + ix, px = pix[k], m = .3 + f * .5;
        pix[k] = rgb((px & 255) + (FOG_C[0] - (px & 255)) * m, (px >> 8 & 255) + (FOG_C[1] - (px >> 8 & 255)) * m, (px >> 16 & 255) + (FOG_C[2] - (px >> 16 & 255)) * m);
      }
    }
  }
}
// the drowned lighthouse still turns: a dotted beam sweeps the marsh
function drawBeacons() {
  for (const b of beacons) {
    const a = (STILL ? 1 : G.time) * .9, pts = [], q0 = project(b.x, b.y, b.z);
    for (const s2 of [0, Math.PI]) for (let d = 1; d < 14; d += .5) {
      const q = project(b.x + Math.cos(a + s2) * d, b.y + Math.sin(a + s2) * d, b.z - d * .25);
      if ((d * 2 + Math.floor(G.time * 10)) % 3 < 1.2) pts.push([q.sx, q.sy]);
    }
    drawDots(pts, rgb(255, 236, 170));
    const fl = Math.floor(G.time * 5) % 2;
    drawDots([[q0.sx - 4 - fl, q0.sy], [q0.sx + 4 + fl, q0.sy], [q0.sx, q0.sy - 4 - fl], [q0.sx, q0.sy + 4 + fl]], rgb(255, 240, 190));
  }
}
function drawTelegraph(e) {
  const tick = Math.floor(G.time * 12), pts = [];
  for (let k = 0; k < 22; k++) {
    if ((k + tick) % 3 === 0) continue;
    const d = .6 + k * .3, q = project(e.x + e.dx * d, e.y + e.dy * d, 0);
    pts.push([q.sx, q.sy]);
  }
  drawDots(pts, HURT);
}
function ring(x, y, r, n, color, gap) {
  const pts = [];
  for (let k = 0; k < n; k++) { if (gap && k % 3 === 0) continue; const a = k / n * 6.283 + G.time * .8; const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, 0); pts.push([q.sx, q.sy]); }
  drawDots(pts, color);
}
function drawBar(e) {
  if (e.type === 'boss') return;   // the boss has its own bar at the top of the screen
  const elite = e.type === 'elite';
  if ((e.hp >= e.maxHp && !elite) || e.state === 'dead' || e.state === 'spawn') return;
  const q = project(e.x, e.y, elite ? 2.5 : 1.7), w = elite ? 24 : 12, x0 = Math.round(q.sx - w / 2), y0 = Math.round(q.sy);
  const fill = Math.ceil(w * Math.max(0, e.hp) / e.maxHp), bg = [], fg = [];
  for (let x = -1; x <= w; x++) for (let y = -1; y <= (elite ? 4 : 2); y++) bg.push([x0 + x, y0 + y]);
  for (let x = 0; x < fill; x++) for (let y = 0; y < 2; y++) fg.push([x0 + x, y0 + y]);
  drawDots(bg, HP_BG); drawDots(fg, HP_RED);
  if (elite) {
    // groggy gauge: yellow, grey while locked
    const gf = e.state === 'groggy' ? w : Math.round(w * e.gauge / 100), gp = [];
    for (let x = 0; x < gf; x++) gp.push([x0 + x, y0 + 3]);
    drawDots(gp, e.lock > 0 ? rgb(120, 116, 110) : GROGGY_Y);
    if (e.state === 'groggy') {
      const st = [];
      for (let k = 0; k < 3; k++) { const a = G.time * 4 + k * 2.1; const s = project(e.x + Math.cos(a) * .6, e.y + Math.sin(a) * .6, 2.1); st.push([s.sx, s.sy], [s.sx + 1, s.sy], [s.sx, s.sy - 1]); }
      drawDots(st, GROGGY_Y);
    }
  }
}
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
  '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
function drawNumber(sx, sy, value, color, sc = 1) {
  const s = String(value), fill = [], ink = [];
  const left = Math.round(sx - (s.length * 4 * sc - sc) / 2), top = Math.round(sy - 2 * sc);
  [...s].forEach((ch, n) => {
    const g = DIGITS[+ch]; if (!g) return;
    for (let k = 0; k < 15; k++) if (g[k] === '1') for (let a = 0; a < sc; a++) for (let b = 0; b < sc; b++) fill.push([left + (n * 4 + k % 3) * sc + a, top + (k / 3 | 0) * sc + b]);
  });
  for (const [x, y] of fill) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ink.push([x + dx, y + dy]);
  drawDots(ink, INK); drawDots(fill, color);
}

/* ---------- drawing loot ---------- */
function dropPos(d) {
  const h = d.hop, x = lerp(d.fx, d.x, h), y = lerp(d.fy, d.y, h), z = Math.sin(h * Math.PI) * .9;
  return [x, y, z];
}
function drawDrop(d) {
  const [x, y, z] = dropPos(d);
  if (d.gold) {
    const n = Math.min(4, 1 + Math.floor(d.gold / 6));
    for (let k = 0; k < n; k++) sphere(x + (k % 2) * .12 - .06, y + (k >> 1) * .12 - .06, z + .07 + (k === 3 ? .08 : 0), .08, [236, 190, 60], 'gloss');
    castShadow(x, y, z, .14, 1, 0);
    return;
  }
  const b = BASES[d.item.base], tilt = (d.id.charCodeAt(0) % 7) * .9;
  const ax = Math.cos(tilt), ay = Math.sin(tilt);
  if (b.kind) {
    const len = b.kind === 'thrust' ? .9 : b.kind === 'cleave' ? .75 : b.kind === 'stab' ? .4 : .6;
    const col = b.kind === 'smash' || b.kind === 'thrust' || b.kind === 'shoot' ? b.shaft || WOOD : b.blade || STEEL;
    capsule([x - ax * len / 2, y - ay * len / 2, z + .08], [x + ax * len / 2, y + ay * len / 2, z + .08], .07, .05, () => col, col === STEEL ? 'gloss' : 'solid');
    if (b.kind === 'smash') sphere(x + ax * len / 2, y + ay * len / 2, z + .14, .14, b.head || WOOD_DARK, b.head ? 'gloss' : 'solid');
  } else if (b.slot === 'ring') {
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; sphere(x + Math.cos(a) * .1, y + Math.sin(a) * .1, z + .05, .04, BRASS, 'gloss'); }
    sphere(x, y - .1, z + .1, .05, b.region ? TOAD_EYE : b.imp && b.imp.crit ? [154, 216, 255] : MOSS, 'gloss');
  } else if (b.slot === 'neck') {
    for (let k = 0; k < 7; k++) sphere(x - .2 + k * .066, y + Math.sin(k / 6 * 3.14) * .12, z + .04, .03, [216, 200, 168], 'solid');
    sphere(x, y + .16, z + .07, .08, [216, 64, 44], 'gloss');
  } else if (b.slot === 'relic') {
    if (b.fixed === 'keeper') { box(x - .1, y - .1, z, x + .1, y + .1, z + .28, [70, 66, 70], 2); sphere(x, y, z + .14, .08, LAMP_C, 'gloss'); }
    else if (b.fixed === 'ordun') { sphere(x, y, z + .14, .16, [120, 116, 110], 'rough'); sphere(x + .05, y - .05, z + .2, .08, CORE_C, 'gloss'); }
    else if (b.imp && b.imp.light) { for (let k = 0; k < 3; k++) sphere(x + (k - 1) * .09, y + (k % 2) * .06, z + .06, .07, [170, 220, 240], 'gloss'); }
    else if (b.imp && b.imp.regen) { sphere(x, y, z + .12, .13, [154, 216, 255], 'gloss'); sphere(x, y, z + .27, .05, WOOD_DARK, 'solid'); }
    else capsule([x - ax * .25, y - ay * .25, z + .06], [x + ax * .25, y + ay * .25, z + .1], .09, .03, () => HORN, 'solid');
  } else sphere(x, y, z + .14, .16, b.color || STEEL, 'solid');
  castShadow(x, y, z, .2, 1, 0);
}
function drawBeam(d) {
  if (d.gold || d.item.rarity < 1) return;
  const [x, y, z] = dropPos(d), q = project(x, y, z + .2), c = rgb(...itemRgb(d.item));
  const pts = [], h = 10 + d.item.rarity * 5, off = Math.floor(G.time * 10);
  for (let k = 0; k < h; k++) if ((k + off) % 4 !== 0) pts.push([q.sx, q.sy - k]);
  drawDots(pts, c);
}

// the camera follows the hero, a little behind, locked to whole pixels so the dithering does not shimmer
function updateCamera() {
  const p = G.player;
  // 타이틀 카메라: on the title screen the view drifts slowly around the hero, swinging out over the forest and back
  const tt = performance.now() / 1000, ti = window.titleOpen;
  const BI = (G.bossIntro && G.bossIntro.e) || G.killCam;
  const cs = window.creatorScene, q = cs ? project(p.x, p.y, 1) : ti ? project(p.x + Math.cos(tt * .09) * 7 + 3, p.y + Math.sin(tt * .13) * 5, 1) : BI ? project(BI.x, BI.y, 1.4) : project(p.x, p.y, 1);
  const want = cs ? [q.sx - VW / 2, q.sy - VH / 2] : [q.sx - VW / 2, q.sy - VH / 2];
  if (!G.cam) G.cam = want.slice();
  const ease = cs ? .08 : ti ? .02 : BI ? .09 : G.camEaseT > 0 ? .04 : .16; if (G.camEaseT > 0) G.camEaseT -= 1 / 60;
  G.cam[0] += (want[0] - G.cam[0]) * ease; G.cam[1] += (want[1] - G.cam[1]) * ease;
  setView(G.cam[0], G.cam[1]);
}
function drawLantern(l, lit) {
  const post = () => WOOD_DARK;
  dynamicAdd([l.x, l.y, 0], [l.x, l.y, 1.5], .09, .07, post);
  dynamicAdd([l.x, l.y, 1.45], [l.x + .3, l.y - .3, 1.55], .05, .05, post);
  capsule([l.x + .3, l.y - .3, 1.5], [l.x + .3, l.y - .3, 1.15], .02, .02, () => [60, 56, 60], 'solid');
  sphere(l.x + .3, l.y - .3, 1.02, .17, lit ? [255, 206, 110] : [96, 92, 104], lit ? 'gloss' : 'solid');
  sphere(l.x + .3, l.y - .3, 1.2, .1, BRASS, 'solid');
}
function drawLanternGlow(l, k) {
  if (!G.lit[k]) return;
  const pts = [], c = project(l.x + .3, l.y - .3, 1.02), flick = Math.floor(G.time * 6) % 2;
  for (let n = 0; n < 14; n++) { const a = n / 14 * 6.283; pts.push([c.sx + Math.cos(a) * (5 + flick), c.sy + Math.sin(a) * (5 + flick)]); }
  drawDots(pts, rgb(255, 226, 150));
}
// where a trail leaves the map: a warp gate stands on the edge (blue onward, gold back, red while locked)
// and fat chevrons on the ground march towards it
function drawExits() {
  const p = G.player;
  for (const ex of MAP.exits) {
    const dir = ex.x < MAP.clearings[0].x + 1 ? -1 : 1, back = ex.to === 'town' || (typeof ex.to === 'number' && ex.to < MAP.zone);
    const locked = G.rift ? !G.rift.cleared && ex.to !== 'town' : typeof ex.to === 'number' && !!gateLock(ex.to), pal = locked ? GATE_PAL.lock : back ? GATE_PAL.back : GATE_PAL.next;
    if (p && Math.hypot(ex.x - p.x, ex.y - p.y) < 22) drawGate(ex.x, ex.y, G.time, pal, locked);
    if (locked) continue;
    const col = rgb(...pal[4]), hot = rgb(...pal[3]), step = Math.floor(G.time * 5) % 4;
    for (let k = 0; k < 4; k++) {
      const x = ex.x - dir * (4.2 - k * .9), pts = [], bright = k === step;
      for (let t = -.7; t <= .7; t += .07) for (const w of [0, .12]) { const q = project(x - dir * (Math.abs(t) * .6 + w), ex.y + t, .02); pts.push([q.sx, q.sy]); }
      drawDots(pts, bright ? hot : col);
    }
  }
}
// campfires left burning: a few flickering pixels of flame and rising embers
function drawFires() {
  const t = G.time;
  for (const f of fires) {
    const q = project(f.x, f.y, .1);
    if (q.sx < clipX0 - 10 || q.sx > clipX1 + 10 || q.sy < clipY0 - 30 || q.sy > clipY1 + 10) continue;
    const fl = Math.floor(t * 10), pts = [[], [], []];
    for (let k = 0; k < 14; k++) {
      const h = hash(k, fl % 7), dx = Math.round((hash(k, 3) - .5) * 6), dy = Math.round(h * 7 + (k % 3));
      pts[dy > 5 ? 2 : dy > 2 ? 1 : 0].push([q.sx + dx * (1 - dy / 12), q.sy - 1 - dy]);
    }
    drawDots(pts[0], rgb(255, 120, 50)); drawDots(pts[1], rgb(255, 190, 80)); drawDots(pts[2], rgb(255, 240, 170));
    if (!STILL) for (let k = 0; k < 3; k++) { const e = (t * .7 + k / 3) % 1; drawDots([[q.sx + Math.round(Math.sin(t * 2 + k * 2) * 3), q.sy - 8 - Math.round(e * 18)]], rgb(255, 170, 70)); }
  }
}
// bulbs breathe light, and glowing motes drift over the undergrowth
const GLOW_RGB = [rgb(190, 255, 244), rgb(226, 204, 255), rgb(206, 255, 170), rgb(255, 170, 90)], MOTE = [rgb(170, 250, 230), rgb(214, 190, 255), rgb(240, 246, 170)];
function drawGlow() {
  const t = G.time;
  for (const g of glowSpots) {
    const q = project(g.x, g.y, g.z);
    if (q.sx < clipX0 || q.sx > clipX1 || q.sy < clipY0 || q.sy > clipY1) continue;
    const b = Math.sin(t * 1.6 + g.ph);
    if (b < .2) continue;
    const r = b > .8 ? 3 : 2, c = GLOW_RGB[g.c];
    drawDots([[q.sx - r, q.sy], [q.sx + r, q.sy], [q.sx, q.sy - r], [q.sx, q.sy + r]], c);
  }
  if (STILL || MAP.region >= 2) return;
  const p = G.player;
  for (let k = 0; k < 46; k++) {
    const span = 26, ox = hash(k, 1) * span, oy = hash(k, 2) * span;
    const x = p.x - span / 2 + ((ox + t * (.25 + hash(k, 3) * .3) - p.x + 1000 * span) % span), y = p.y - span / 2 + ((oy + Math.sin(t * .4 + k) * 1.2 - p.y + 1000 * span) % span);
    const z = 1 + hash(k, 4) * 3 + Math.sin(t * .9 + k) * .4;
    if (mapDistFast(x, y) < -1.5 && hash(k, 5) > .3) continue;   // most motes stay over the plants
    if (Math.sin(t * 2.3 + k * 1.7) < -.3) continue;          // they blink
    const q = project(x, y, z);
    drawDots([[q.sx, q.sy]], MOTE[k % 3]);
  }
}
function draw() {
  updateCamera();
  copyClip(pix, bakedPix);
  copyClip(zb, bakedZ);
  drawLava();
  pendingShadows.length = 0;
  drawRifts();
  MAP.lanterns.forEach((l, k) => drawLantern(l, G.lit[k]));
  for (const c of G.chests) drawChest(c);
  drawEvents();
  drawPortal();
  drawNpcs(); drawBeacon();
  for (const d of G.drops) drawDrop(d);
  if (G.wakeMat && MAP.town) drawWakeMat();
  drawHero(); if (G.pro) { drawTorch(); drawDragon(); drawProBeam(); }
  for (const e of G.enemies) if (e.pads && alive(e)) for (const q of e.pads) { const pts = []; for (let a = 0; a < 6.283; a += .1) { const s2 = project(q.x + Math.cos(a) * 2.3, q.y + Math.sin(a) * 2.3, .02); pts.push([s2.sx | 0, s2.sy | 0]); } drawDots(pts, rgb(120, 140, 200)); }
  for (const e of G.enemies) if (e.alias === 'warden' && alive(e) && !(e.shieldBroken > 0)) {   // the pavise in front of a warden
    const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
    for (let u = -1; u <= 1; u += .5) for (let h = .35; h <= 1.25; h += .3) sphere(e.x + fx * .5 + sx * u * .3, e.y + fy * .5 + sy * u * .3, h, .13, Math.abs(u) > .9 ? [110, 70, 50] : [150, 150, 160], 'solid');
  }
  for (const e of G.enemies) { SHARD_E = e; const mk = mobScaleOf(e); MOBSCALE = mk === 1 ? null : { x: e.x, y: e.y, k: mk }; const nd = mobDrawer(e); if (nd) { RECOLOR = null; BODY = bodyXf(e); try { nd(e); } finally { BODY = null; } continue; } RECOLOR = e.pal ? recolorFor(e.pal) : null; e.type === 'spore' ? drawSpore(e) : isBeetle(e) ? drawBeetle(e) : e.type === 'bat' ? drawBat(e) : e.type === 'raider' ? drawRaider(e) : e.type === 'fox' ? drawFox(e) : e.type === 'boss' ? (e.kind === 'keeper' ? drawKeeper(e) : e.kind === 'queen' ? drawQueen(e) : drawBoss(e)) : isToad(e) ? drawToad(e) : e.type === 'wisp' ? drawWisp(e) : e.type === 'lancer' ? drawLancer(e) : drawHorn(e); } RECOLOR = null; SHARD_E = null;
  MOBSCALE = null;
  for (const o of G.orbs) { const z = 1 + Math.sin(o.t * 9) * .06; sphere(o.x, o.y, z, .14, o.fire ? [255, 170, 80] : [170, 220, 255], 'gloss'); castShadow(o.x, o.y, z, .12, 1, .4); }
  drawSpikes();
  for (const a of G.arrows) {   // a longer, thicker shaft with a bright steel head and pale fletching, so it reads at a glance
    if (a.spear) continue;
    if (a.bolt) {   // 원소 구슬: a bright core in a soft shell of its colour
      const c = a.col || [255, 150, 60], r = a.r || .14, wob = Math.sin(G.time * 30 + a.t * 9) * .015;
      sphere(a.x, a.y, 1.15, r + .05 + wob, c.map(v => Math.round(v * .7)), 'solid'); sphere(a.x, a.y, 1.17, r, c, 'gloss'); sphere(a.x - .02, a.y - .02, 1.2, r * .45, [255, 255, 240], 'gloss');
      if (Math.random() < .6) G.sparks.push({ x: a.x, y: a.y, z: 1.15, vx: -a.dx * 1.5 + (Math.random() - .5), vy: -a.dy * 1.5 + (Math.random() - .5), vz: (Math.random() - .5), t: 0, life: .25, color: c, small: true });
      continue;
    }
    if (a.charged) { drawEnergyArrow(a.x, a.y, a.dx, a.dy, a.charged, 1); continue; }
    if (a.tint) { drawSkillArrow(a); continue; }
    const big = a.big || (a.mult || 1) > 1.4, w = big ? .06 : .045;
    capsule([a.x - a.dx * .9, a.y - a.dy * .9, AZ], [a.x - a.dx * .12, a.y - a.dy * .12, AZ], w, w, () => [214, 176, 112], 'solid');
    capsule([a.x - a.dx * .16, a.y - a.dy * .16, AZ], [a.x + a.dx * .08, a.y + a.dy * .08, AZ], w * 1.9, .02, () => [236, 240, 250], 'gloss');
    for (const s2 of [-1, 1]) capsule([a.x - a.dx * .9, a.y - a.dy * .9, AZ], [a.x - a.dx * .72 - a.dy * .1 * s2, a.y - a.dy * .72 + a.dx * .1 * s2, AZ], .03, .02, () => [250, 246, 236], 'solid');
  }
  for (const l of G.lobs) {
    const k = l.t / l.T, x = lerp(l.x0, l.x1, k), y = lerp(l.y0, l.y1, k), z = .6 + Math.sin(k * Math.PI) * 2.2;
    sphere(x, y, z, .16, SPORE, 'solid'); castShadow(x, y, z, .16, 1, 0);
  }
  if (G.pet) { MOBSCALE = { x: G.pet.x, y: G.pet.y, k: PETS[petKind()] && PETS[petKind()].fly ? 1.4 : 1.8 }; try { drawPet(); } finally { MOBSCALE = null; } } drawDebris(); drawSparks();
  const windT = STILL ? 0 : Math.floor(G.time * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  drawGlow();
  if (MAP.region === 1) drawFog();
  if (MAP.cave) drawCaveDrips(G.paused ? 0 : G.dtLast || 1 / 60); else if (MAP.region === 2) drawEmbers(); else if (MAP.region >= 3) drawSky();
  drawAshDark(); drawEndingFx();
  drawMists();
  drawBeacons();
  drawOrbs();
  for (const c of G.clouds) { const col = c.col || SPORE_C; ring(c.x, c.y, c.r, 26, col, true); ring(c.x, c.y, c.r * .55, 14, col, true); }
  drawAshes(); drawClones(); drawFireFx(); drawRecall(); drawMotes(); drawWeather(); drawSkillFx();
  for (const l of G.lobs) ring(l.x1, l.y1, 1.1, 24, HURT, true);
  for (const e of G.enemies) {
    drawCanyonMarks(e);
    if (e.type === 'fox') drawFoxMark(e);
    else if (e.type === 'lancer') drawLancerMark(e);
    else if (e.state === 'windup') drawTelegraph(e); else if (e.type === 'boss' && e.kind !== 'redback') e.kind === 'keeper' ? drawKeeperTelegraph(e) : e.kind === 'queen' ? drawQueenMark(e) : drawBossTelegraph(e);
    else if (isToad(e)) drawToadMark(e);
    else if (e.type === 'wisp' && e.state === 'cast') drawWispCast(e);
  }
  for (const z of G.zaps) {
    const pts = [];
    for (let k = 0; k <= 10; k++) { const q = project(lerp(z.a[0], z.b[0], k / 10) + (Math.random() - .5) * .2, lerp(z.a[1], z.b[1], k / 10) + (Math.random() - .5) * .2, 1); pts.push([q.sx, q.sy], [q.sx + 1, q.sy]); }
    drawDots(pts, z.col ? rgb(...z.col) : LIGHT_C);
  }
  drawAttackFx(); drawPoofs();
  for (const a of G.arrows) {   // pixelfx tracer: white at the nock, the element's colour behind, dissolving through the dither
    const R = a.bolt ? fxRamp(a.col || [255, 150, 60]) : a.tint ? fxRamp(a.tint) : fxRamp(ST.fire > Math.max(ST.cold, ST.light) && ST.fire > 0 ? ELEM_C.fire : ST.cold > ST.light && ST.cold > 0 ? ELEM_C.cold : ST.light > 0 ? ELEM_C.light : [236, 226, 200]);
    const L = a.spear ? 15 : a.bolt ? 8 : 12, fresh = Math.min(1, a.t / .06);
    for (let k = 1; k <= L * fresh; k++) {
      const v = k / L, q = project(a.x - a.dx * (.38 + k * .14), a.y - a.dy * (.38 + k * .14), a.bolt ? 1.15 : AZ), ix = q.sx | 0, iy = q.sy | 0;
      if (v > .4 && bayerAt(ix, iy) < v - .2) continue;
      drawDots([[ix, iy]], v < .2 ? R[6] : v < .5 ? R[5] : v < .75 ? R[4] : R[2]);
      drawDots([[ix, iy - 1]], v < .3 ? R[5] : R[3]);   // two pixels tall: it reads from across the screen
      if (v < .3 && (a.mult || 1) > 1.4) drawDots([[ix, iy - 2]], R[4]);   // heavy shots: thicker still
    }
    if (a.sk && !a.spear) {   // 스킬 화살: a wind sheath, two pale strands spiralling round the flight line, and a gust ring at the head
      const wind = [], hi = [], sp = Math.hypot(a.dx, a.dy) || 1, nx = -a.dy / sp, ny = a.dx / sp;
      for (let k = 0; k <= 22 * fresh; k++) {
        const u = k * .1, ph = k * .75 - G.time * 28, rad = .1 + u * .06;
        for (const off of [0, Math.PI]) {
          const sx2 = Math.sin(ph + off) * rad, sz = Math.cos(ph + off) * rad;
          const q = project(a.x - a.dx * u + nx * sx2, a.y - a.dy * u + ny * sx2, 1.05 + sz), ix = q.sx | 0, iy = q.sy | 0;
          if (k > 8 && bayerAt(ix, iy) < k / 22 - .15) continue;
          (k < 6 ? hi : wind).push([ix, iy]);
        }
      }
      for (let k = 0; k < 10; k++) { const b = k / 10 * 6.283 + G.time * 20, q = project(a.x + nx * Math.cos(b) * .22, a.y + ny * Math.cos(b) * .22, 1.05 + Math.sin(b) * .22); hi.push([q.sx | 0, q.sy | 0]); }
      const tc = a.tint || [170, 225, 235];   // 스킬마다 제 색 바람 (ARROW_TINT)
      drawDots(wind, rgb(...tc)); drawDots(hi, rgb(...tc.map(v => v + (255 - v) * .7)));
    }
  }
  for (const d of G.drops) drawBeam(d);
  for (const c of G.chests) drawChestShine(c);
  drawFires(); if (window.drawCreatorFire) window.drawCreatorFire();
  drawExits();
  MAP.lanterns.forEach(drawLanternGlow);
  for (const e of G.enemies) drawBar(e);
  for (const f of G.floaters) { const q = project(f.x, f.y, f.z), pop = f.crit ? (f.t < .12 ? 3 : 2) : 1; if (f.t > (f.life || .8) - .2 && Math.floor(f.t * 30) % 2) continue; drawNumber(q.sx, q.sy, f.value, f.color, pop); }
  drawPfx();
  drawGoalArrow();
  if (MAP.cave) darkPass();
  present();
  drawMinimap();
  const amp = G.shake > 0 && !STILL ? Math.ceil(G.shake * 12) : 0;
  canvas.style.transform = amp ? `translate(${(Math.random() * 2 - 1) * amp | 0}px, ${(Math.random() * 2 - 1) * amp | 0}px)` : '';
  drawLabels();
}

/* ---------- labels over the canvas (item names, elite names) ---------- */
function toScreen(sx, sy) {
  const r = canvas.getBoundingClientRect(), s = Math.max(r.width / VW, r.height / VH);
  return [r.left + (r.width - VW * s) / 2 + (sx - viewX) * s, r.top + (r.height - VH * s) / 2 + (sy - viewY) * s];
}
const labelEls = new Map();
function drawBossBar() {
  const b = G.enemies.find(e => e.type === 'boss' && e.awake && e.state !== 'dead');
  const el = $('bossbar');
  if (!b || Math.hypot(b.x - G.player.x, b.y - G.player.y) > 20) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.querySelector('.nm').textContent = `${bossOf(b).name} · Lv ${b.lvl}${b.state === 'groggy' ? ' · 그로기!' : ''}`;
  el.querySelector('.hp i').style.width = Math.max(0, b.hp / b.maxHp * 100) + '%';
  el.querySelector('.gg i').style.width = (b.state === 'groggy' ? 100 : b.gauge) + '%';
  el.querySelector('.gg i').style.background = b.lock > 0 ? '#78746e' : '#ffd23c';
}
function drawLabels() {
  drawBossBar();
  const want = new Map();
  const onView = q => q.sx > viewX - 40 && q.sx < viewX + VW + 40 && q.sy > viewY - 20 && q.sy < viewY + VH + 20;
  for (const d of G.drops) {
    if (d.hop < 1) continue;
    const q = project(d.x, d.y, .5);
    if (!onView(q)) continue;
    const [x, y] = toScreen(q.sx, q.sy);
    want.set(d.id, { x, y, d, text: d.gold ? `골드 ${d.gold}` : BASES[d.item.base].name, color: d.gold ? '#ffd24a' : itemCss(d.item) });
  }
  for (const e of G.enemies) {
    if (e.type !== 'elite' || !alive(e)) continue;
    const q = project(e.x, e.y, 2.9);
    if (!onView(q)) continue;
    const [x, y] = toScreen(q.sx, q.sy);
    want.set('e' + e.uid, { x, y, elite: true, color: lvColor(e), text: `${affixName(e)}${ELITE_NAME(e)} · 정예 Lv ${e.lvl}` });
  }
  const ln = G.player && !G.over && !MAP.town ? nearLantern() : -1;
  if (MAP.town && G.player) {
    const n = nearNpc();
    for (const b of MAP.buildings) {
      const q = project(b.nx, b.ny, 2.6); if (!onView(q)) continue;
      const [x, y] = toScreen(q.sx, q.sy);
      want.set('npc' + b.type, { x, y, elite: true, text: n === b ? `F: ${b.name}` : `${b.npc} · ${b.name}` });
    }
  }
  if (ln >= 0) {
    const l = MAP.lanterns[ln], q = project(l.x + .3, l.y - .3, 2.2), [x, y] = toScreen(q.sx, q.sy);
    want.set('lantern', { x, y, elite: true, text: G.cleared ? 'F: 길 새로 내기 (몬스터 Lv +1)' : 'F: 길 새로 내기 (지형·상자·몬스터 새로)' });
  }
  if (G.player) {
    const p = G.player;
    for (const ex of MAP.exits) {
      if (Math.hypot(ex.x - p.x, ex.y - p.y) > 14) continue;
      const q = project(ex.x, ex.y, 3); if (!onView(q)) continue;
      const [x, y] = toScreen(q.sx, q.sy);
      want.set('x' + ex.to, { x, y, elite: true, text: (ex.x < p.x ? '◀ ' : '') + ex.label + (!G.rift && gateLock(ex.to) ? ' (잠김)' : G.rift && ex.to !== 'town' ? (G.rift.cleared ? ' · 아래층' : ' · 수호자를 쓰러뜨려요') : '') + (ex.x > p.x ? ' ▶' : '') });
    }
    const fy = ferrySpot();
    if (fy && Math.hypot(fy.x - p.x, fy.y - p.y) < 6) {
      const q = project(fy.x, fy.y, 1.6), [x, y] = toScreen(q.sx, q.sy), near = nearFerry();
      want.set('ferry', { x, y, elite: true, text: MAP.town ? (C.ferry ? `${near ? 'F: ' : ''}나룻배 · 안개 늪으로` : '나룻배 · 안개 늪에 가 본 뒤 탈 수 있어요') : `${near ? 'F: ' : ''}나룻배 · ${TOWN_NAME}으로` });
    }
    const w = MAP.way;
    if (w && Math.hypot(w.x - p.x, w.y - p.y) < 6) {
      const q = project(w.x, w.y, 2.2), [x, y] = toScreen(q.sx, q.sy), near = nearWay();
      const known = MAP.town || (C.ways || []).includes(MAP.zone);
      want.set('way', { x, y, elite: true, text: known ? `${near ? 'F: ' : ''}이정표 돌 · 순간이동` : '이정표 돌 · 가까이 가면 등록' });
    }
    for (const [o, txt, nr] of [[G.curse && G.curse.state === 'idle' ? G.curse : null, '저주받은 상자 · 열면 저주가 풀려나요', nearCurse], [G.merch, '떠돌이 상인 · 물건 보기', nearMerch]]) {
      if (!o || Math.hypot(o.x - p.x, o.y - p.y) > 7) continue;
      const q = project(o.x, o.y, 2.8), [x, y] = toScreen(q.sx, q.sy);
      want.set(txt, { x, y, elite: true, text: `${nr() ? 'F: ' : ''}${txt}` });
    }
    // 몬스터 이름·레벨: over every live foe near you; red when it outlevels you, green when it is well below
    for (const e of (mobLabels ? G.enemies : [])) {
      if (!alive(e) || e.type === 'boss' || e.type === 'elite' || e.ename) continue;   // elites and named foes already carry their own label
      const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > (e.awake ? 9 : 5.5)) continue;
      const q = project(e.x, e.y, (e.type === 'elite' || e.ename ? 2.6 : 1.9) * (e.r > .8 ? 1.2 : 1)); if (!onView(q)) continue;
      const [x, y] = toScreen(q.sx, q.sy), dl = (e.lvl || 1) - (C.level || 1);
      const color = lvColor(e);
      want.set('foe' + G.enemies.indexOf(e), { x, y, d2: d, elite: true, foe: true, color, text: `Lv ${e.lvl || 1} ${mobName(e)}` });
    }
    const pq = portalSpot();
    if (pq && Math.hypot(pq.x - p.x, pq.y - p.y) < 7) {
      const q = project(pq.x, pq.y, 2.5), [x, y] = toScreen(q.sx, q.sy), near = nearPortal();
      want.set('portal', { x, y, elite: true, text: `${near ? 'F: ' : ''}등불 문 · ${MAP.town ? ZONES[C.portal.zone].name + '으로' : TOWN_NAME + '으로'}` });
    }
    if (p.recall > 0) { const q = project(p.x, p.y, 2.6), [x, y] = toScreen(q.sx, q.sy); want.set('recall', { x, y, elite: true, text: `귀환 중… ${(3 - p.recall).toFixed(1)}초` }); }
    const c = nearChest(3);
    if (c) { const q = project(c.x, c.y, 1.1), [x, y] = toScreen(q.sx, q.sy); want.set('chest', { x, y, elite: true, text: `${CHEST[c.tier].name} · F 또는 가까이 가면 열기` }); }
  }
  // 몬스터 이름표: only the 6 nearest, and each one steps up out of the way of signs and other foes (signs stay put)
  { const foes = [...want.entries()].filter(([, v]) => v.foe).sort((a, b) => a[1].d2 - b[1].d2);
    for (const [k] of foes.slice(6)) want.delete(k);
    const placed = [...want.values()].filter(v => v.elite && !v.foe), wd = v => Math.max(60, v.text.length * 10);
    for (const [, v] of foes.slice(0, 6)) {
      for (let n = 0; n < 8; n++) { const hit = placed.find(o => Math.abs(o.x - v.x) < (wd(o) + wd(v)) / 2 && Math.abs(o.y - v.y) < 17); if (!hit) break; v.y = hit.y - 17; }
      placed.push(v);
    } }
  // nudge overlapping item labels apart
  const list = [...want.values()].filter(v => !v.elite).sort((a, b) => a.y - b.y);
  for (let i = 1; i < list.length; i++) for (let j = 0; j < i; j++) {
    if (Math.abs(list[i].x - list[j].x) < 90 && Math.abs(list[i].y - list[j].y) < 18) list[i].y = list[j].y + 18;
  }
  for (const [id, el] of labelEls) if (!want.has(id)) { el.remove(); labelEls.delete(id); }
  for (const [id, v] of want) {
    let el = labelEls.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'lbl' + (v.elite ? ' elite' : '') + (v.foe ? ' foe' : '');
      if (v.d) {
        const d = v.d;
        el.addEventListener('pointerdown', ev => { ev.stopPropagation(); ensureAudio(); G.player.goto = d; hideTip(); });
        if (d.item) { el.addEventListener('pointerenter', ev => showTip(d.item, ev, 'ground')); el.addEventListener('pointerleave', hideTip); }
      }
      $('labels').appendChild(el);
      labelEls.set(id, el);
    }
    el.textContent = v.text;
    if (v.color) el.style.color = v.color;
    el.style.left = Math.round(v.x) + 'px'; el.style.top = Math.round(v.y) + 'px';
  }
}

/* ---------- inventory and tooltips ---------- */
let invOpen = false, statsOpen = false;
function toggleInv(open = !invOpen) {
  invOpen = open; G.paused = open || statsOpen;
  $('inv').classList.toggle('open', open);
  hideTip();
  if (open) { G.keys.clear(); renderInv(); fitPanels('inv'); }
}
// 능력치 창: 가방과 따로 열고 닫는다. 둘 다 열면 나란히, 화면이 좁아 안 들어가면 먼저 연 창을 닫는다
function toggleStats(open = !statsOpen) {
  const el = $('stats'); if (!el) return;
  statsOpen = open; G.paused = open || invOpen;
  el.classList.toggle('open', open);
  hideTip();
  if (open) { G.keys.clear(); renderSheet(); fitPanels('stats'); }
}
function fitPanels(keep) {
  const P = $('panels'); if (!P || !(invOpen && statsOpen)) return;
  if (P.scrollWidth > P.clientWidth + 1) { if (keep === 'inv') toggleStats(false); else toggleInv(false); setStatus('화면이 좁아서 한 창씩 열어요', 1.6); }
}
function cellHTML(it) {
  if (!it) return '';
  return `<img src="${iconURL(it.base)}" alt="">`;
}
let invDrag = null;
const BAG_CELL = 36;
function bagHover(at, it, ok) {   // shade the cells a dragged item would cover: green fits, red does not
  const bag = $('bag'); if (!bag) return;
  for (const c of bag.querySelectorAll('.bcell.hv')) c.classList.remove('hv', 'ok', 'no');
  if (at < 0 || !it) return;
  const [w, h] = itemSize(it), x0 = at % BAG_W, y0 = (at / BAG_W) | 0, cells = bag.querySelectorAll('.bcell');
  for (let y = y0; y < Math.min(BAG_H, y0 + h); y++) for (let x = x0; x < Math.min(BAG_W, x0 + w); x++) cells[y * BAG_W + x].classList.add('hv', ok ? 'ok' : 'no');
}
/* 인형 장비창: the hero as drawn in the world, blown up, with each slot laid over the part it covers */
const DOLL_POS = {   // slots stand around the hero at the height of the part they dress, so the figure stays in view
  main: [8, 14, 64, 150], ring1: [20, 252, 40, 40],
  head: [80, 18, 52, 52], chest: [80, 96, 52, 72], hands: [80, 190, 52, 52],
  neck: [248, 18, 52, 52], relic: [248, 190, 52, 52], feet: [164, 262, 52, 48],
  off: [308, 14, 64, 140], ring2: [320, 252, 40, 40],
};
function dollPortrait(HR = 2, kk = 6) {
  // 고해상도 초상화: the hero is drawn twice as big (MOBSCALE about the feet), so trims and emblems get real pixels
  const W0 = 36 * HR, H0 = 52 * HR, k = kk / HR, cv = document.createElement('canvas');
  cv.width = W0 * k; cv.height = H0 * k; cv.className = 'doll';
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const p = G.player;
  if (p) {   // draw only the hero into a cleared patch of the frame, lift it out, then put the frame back
    const q = project(p.x, p.y, .82 * HR), x0 = Math.round(q.sx - W0 / 2), y0 = Math.round(q.sy - H0 / 2);
    const keepP = pix.slice(), keepZ = zb.slice(), KEY = rgb(1, 2, 3);
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + H0); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + W0); x++) { pix[y * W + x] = KEY; zb[y * W + x] = -1e9; }
    const keepMS = MOBSCALE; MOBSCALE = { x: p.x, y: p.y, k: HR };
    try { drawHero(); } catch (e) {}
    MOBSCALE = keepMS;
    const img = g.createImageData(W0, H0), d = new Uint32Array(img.data.buffer);
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const c = pix[Y * W + X]; d[y * W0 + x] = c === KEY ? 0 : c; }
    pix.set(keepP); zb.set(keepZ);
    const tmp = document.createElement('canvas'); tmp.width = W0; tmp.height = H0; tmp.getContext('2d').putImageData(img, 0, 0);
    g.drawImage(tmp, 0, 0, W0 * k, H0 * k);
  }
  return cv;
}
// 큰 미리보기: click the portrait to see the hero big; drag (or the arrows) to turn them, wheel or Esc to close
function openBigDoll() {
  let el = $('bigdoll');
  if (!el) {
    el = document.createElement('div'); el.id = 'bigdoll';
    el.innerHTML = '<div class="bdbox"><div class="bdcv"></div><div class="bdbar"><button data-r="-1">◀</button><span>끌어서 돌리기</span><button data-r="1">▶</button><button data-x>닫기</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && b.dataset.r) { G.player.yaw += +b.dataset.r * .5; return; } if ((b && b.hasAttribute('data-x')) || ev.target === el) closeBigDoll(); });
    let dx = null;
    el.addEventListener('pointerdown', ev => { if (ev.target.closest('.bdcv')) dx = ev.clientX; });
    addEventListener('pointermove', ev => { if (dx != null) { G.player.yaw += (ev.clientX - dx) * .012; dx = ev.clientX; } });
    addEventListener('pointerup', () => { dx = null; });
  }
  el.classList.add('open'); G.bigDollYaw = G.player.yaw;
  clearInterval(G.bigDollT); G.bigDollT = setInterval(() => { const box = el.querySelector('.bdcv'); const cv = dollPortrait(4, 8); box.innerHTML = ''; box.appendChild(cv); }, 80);
}
function closeBigDoll() { const el = $('bigdoll'); if (el) el.classList.remove('open'); clearInterval(G.bigDollT); if (G.bigDollYaw != null) G.player.yaw = G.bigDollYaw; G.bigDollYaw = null; }
function renderInv() {
  const eq = $('equip');
  eq.innerHTML = '';
  { const d = dollPortrait(); d.title = '눌러서 크게 보기'; d.style.cursor = 'zoom-in'; d.addEventListener('click', openBigDoll); eq.appendChild(d); }
  for (const s of SLOTS) {
    const it = C.equip[s.id], el = document.createElement('div');
    const P = DOLL_POS[s.id]; el.dataset.slot = s.id;
    el.style.cssText = `position:absolute;left:${P[0]}px;top:${P[1]}px;width:${P[2]}px;height:${P[3]}px`;
    const later = false;
    el.className = 'slot' + (later ? ' dis' : '');
    el.innerHTML = (it ? `<img src="${iconURL(it.base)}" alt="" style="width:${Math.min(P[2], P[3]) - 12}px;height:${Math.min(P[2], P[3]) - 12}px">` : '') + `<span class="nm">${later ? '2단계' : s.name}</span>`;
    if (later) el.title = `${s.name}: 2단계에서 열려요`;
    if (it) {
      el.style.borderColor = itemCss(it);
      el.addEventListener('pointerenter', ev => showTip(it, ev, 'equipped'));
      el.addEventListener('pointermove', moveTip);
      el.addEventListener('pointerleave', hideTip);
      el.addEventListener('click', () => { unequip(s.id); });
      el.draggable = true;
      el.addEventListener('dragstart', ev => { hideTip(); invDrag = { from: 'equip', slot: s.id, it }; ev.dataTransfer.setData('text/plain', 'eq'); ev.dataTransfer.effectAllowed = 'move'; });
      el.addEventListener('dragend', () => { invDrag = null; bagHover(-1); });
    }
    el.addEventListener('dragover', ev => { if (invDrag && invDrag.from === 'bag') { ev.preventDefault(); el.classList.add('over'); } });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', ev => { ev.preventDefault(); el.classList.remove('over'); if (invDrag && invDrag.from === 'bag') { equipFromBag(invDrag.i, s.id); invDrag = null; } });
    eq.appendChild(el);
  }
  const bag = $('bag');
  bag.innerHTML = '';
  const cov = bagCover();
  const cellAt = ev => { const r = bag.getBoundingClientRect(), off = invDrag ? invDrag.off : [0, 0]; const x = Math.floor((ev.clientX - r.left) / BAG_CELL) - off[0], y = Math.floor((ev.clientY - r.top) / BAG_CELL) - off[1]; return x < 0 || y < 0 || x >= BAG_W || y >= BAG_H ? -1 : y * BAG_W + x; };
  for (let i = 0; i < BAG_W * BAG_H; i++) {   // the empty grid underneath
    const el = document.createElement('div'); el.className = 'bcell' + (cov[i] >= 0 ? ' used' : '');
    el.style.gridColumn = (i % BAG_W) + 1; el.style.gridRow = ((i / BAG_W) | 0) + 1;
    bag.appendChild(el);
  }
  C.bag.forEach((it, i) => {
    if (!it) return;
    const [w, h] = itemSize(it), el = document.createElement('div');
    el.className = 'bitem';
    el.style.gridColumn = `${(i % BAG_W) + 1} / span ${w}`; el.style.gridRow = `${((i / BAG_W) | 0) + 1} / span ${h}`;
    el.innerHTML = `<img src="${iconURL(it.base)}" alt="" style="width:${Math.min(w, h) * 30}px;height:${Math.min(w, h) * 30}px">`;
    el.style.borderColor = itemCss(it);
    el.style.background = `color-mix(in srgb, ${itemCss(it)} 14%, #221a12)`;
    itemMarks(el, it, 'bag');
    el.addEventListener('pointerenter', ev => { hoverItem = it; if (it.fresh) { delete it.fresh; saveDirty = true; const n = el.querySelector('.nw'); if (n) n.remove(); } showTip(it, ev, 'bag'); wantSlot(it, true); });
    el.addEventListener('pointermove', moveTip);
    el.addEventListener('pointerleave', () => { if (hoverItem === it) hoverItem = null; hideTip(); wantSlot(null, false); });
    el.addEventListener('click', () => { wantSlot(null, false); equipFromBag(i); });
    el.addEventListener('contextmenu', ev => { ev.preventDefault(); salvage([i]); });
    el.draggable = true;
    el.addEventListener('dragstart', ev => {
      hideTip(); wantSlot(it, true); const r = el.getBoundingClientRect();
      invDrag = { from: 'bag', i, it, off: [Math.floor((ev.clientX - r.left) / BAG_CELL), Math.floor((ev.clientY - r.top) / BAG_CELL)] };
      ev.dataTransfer.setData('text/plain', 'bag'); ev.dataTransfer.effectAllowed = 'move';
      setTimeout(() => el.classList.add('lift'), 0);
    });
    el.addEventListener('dragend', () => { el.classList.remove('lift'); invDrag = null; bagHover(-1); wantSlot(null, false); });
    bag.appendChild(el);
  });
  bag.ondragover = ev => {
    if (!invDrag) return;
    ev.preventDefault();
    const at = cellAt(ev), skip = invDrag.from === 'bag' ? invDrag.i : -1;
    bagHover(at, invDrag.it, at >= 0 && bagFitsAt(invDrag.it, at, skip));
  };
  bag.ondragleave = ev => { if (!bag.contains(ev.relatedTarget)) bagHover(-1); };
  bag.ondrop = ev => {
    ev.preventDefault(); if (!invDrag) return;
    const at = cellAt(ev), D = invDrag; invDrag = null; bagHover(-1);
    if (at < 0) return;
    if (D.from === 'bag') {
      if (at === D.i) return;
      if (!bagFitsAt(D.it, at, D.i)) { setStatus('거기엔 들어가지 않아요.'); return; }
      C.bag[D.i] = null; C.bag[at] = D.it; saveDirty = true; sound('pick'); renderInv();
    } else unequip(D.slot, at);
  };
  $('bagcount').textContent = `${cov.filter(v => v >= 0).length}/${BAG_W * BAG_H}칸`;
  renderSheet();
}
// 능력치 창 도트 아이콘 (9x9, 2배로 그림): 속성 셋과 능력치 넷
const STAT_ICON_PAL = { k: '#1a0e08', r: '#d8401e', o: '#f08a24', y: '#ffd24a', w: '#fff6c8', c: '#7fd0ff', i: '#eaf6ff', s: '#e2a670', S: '#a06034', g: '#6ec85a', G: '#327832', p: '#e6465a', P: '#961e32', h: '#ffaab4', v: '#aa78f0', l: '#e6d2ff' };
const STAT_ICON_ROWS = {
  fire: ['....k....', '...krk...', '..krrk.k.', '..kroorkk', '.kroooork', '.krooyork', 'kroyyyyrk', 'kroywyyrk', '.kkkkkkk.'],
  cold: ['....c....', '.c..c..c.', '..c.c.c..', '...cic...', 'cccciiccc', '...cic...', '..c.c.c..', '.c..c..c.', '....c....'],
  light: ['....kkkk.', '...kyyyk.', '..kyyyk..', '.kyyyykkk', '.kkkwyyyk', '...kyyyk.', '..kyyk...', '..kyk....', '.kk......'],
  str: ['.kk......', 'kssk.....', 'ksSk.....', 'ksSk.kkk.', 'kssskssSk', 'ksssssssk', 'ksssssSSk', '.kssssSk.', '..kkkkk..'],
  dex: ['.......kk', '......kgk', '.....kggk', '....kgggk', '...kgGgk.', '..kgGgk..', '.kgGkk...', '.kGk.....', 'kk.......'],
  vit: ['.kk...kk.', 'kphk.kppk', 'kphppppPk', 'kppppppPk', '.kppppPk.', '..kpppk..', '...kPk...', '....k....', '.........'],
  wil: ['....k....', '...kvk...', '...kvk...', '.kkvlvkk.', 'kvvlwlvvk', '.kkvlvkk.', '...kvk...', '...kvk...', '....k....'],
};
const statIconCache = {};
function statIcon(id, title = '') {
  if (!statIconCache[id]) {
    const rows = STAT_ICON_ROWS[id], c = document.createElement('canvas'); c.width = c.height = 9;
    const x = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, X) => { if (ch !== '.') { x.fillStyle = STAT_ICON_PAL[ch]; x.fillRect(X, y, 1, 1); } }));
    statIconCache[id] = c.toDataURL();
  }
  return `<i class="si" style="background-image:url(${statIconCache[id]})"${title ? ` title="${title}"` : ''}></i>`;
}
const ELEM_NAME = { fire: '불', cold: '냉기', light: '번개' };
const STAT_KEY_OF = { 힘: 'str', 민첩: 'dex', 의지: 'wil', 활력: 'vit' };
// what one point gives with the weapon in hand: 주 능력치면 공격력이 더 오른다
function statDesc(k, main) {
  const both = main.includes('+'), per = n => main.includes(n) ? (both ? .75 : 1) : .5;
  if (k === 'str') return `공격력 +${per('힘')}% · 방어도 +1`;
  if (k === 'dex') return `공격력 +${per('민첩')}% · 공격 속도 +0.3%`;
  if (k === 'vit') return '최대 체력 +4';
  return `${main.includes('의지') ? '공격력 +1.1% · ' : ''}스킬 재사용 대기 −0.3% (최대 40%) · 모든 저항 +0.25% · 최대 마나 +2`;
}
function renderSheet() {
  const dr = Math.round(damageReduction(ST.armor, C.level) * 100);
  const main = ST.mainBase.stat || '힘', mainKeys = main.split('+').map(n => STAT_KEY_OF[n]).filter(Boolean);
  const wpn = C.equip && C.equip.main, pen = C.level > 50 ? 30 : C.level > 30 ? 15 : 0;
  const resOf = { fire: ST.resFire, cold: ST.resCold, light: ST.resLight }, dmgOf = { fire: ST.fire, cold: ST.cold, light: ST.light };
  const EL = ['fire', 'cold', 'light'];
  const resCell = e => {
    const v = Math.max(-50, Math.min(75, (resOf[e] || 0) - pen)), col = v >= 75 ? '#ffd24a' : v < 0 ? '#ff5a48' : '#f4efe4';
    return `<b style="color:${col}" title="${ELEM_NAME[e]} 저항 ${v}%: 받는 ${ELEM_NAME[e]} 피해 −${Math.max(0, v)}% (최대 75%)${pen ? ` · 레벨 ${C.level > 50 ? 51 : 31}부터 −${pen}%` : ''}">${v}%<u style="--f:${Math.max(0, v) / 75 * 100}%;--c:rgb(${ELEM_C[e].join(',')})"></u></b>`;
  };
  $('sheet').innerHTML = `<h3>${C.name || '모험가'} Lv ${C.level}</h3>
    <div class="r"><span>최대 체력</span><b>${ST.maxHp}</b></div>
    <div class="r"><span>방어도</span><b>${ST.armor} (같은 레벨 피해 −${dr}%)</b></div>
    <div class="r"><span>초당 피해</span><b>${ST.dps.toFixed(1)}</b></div>
    <div class="r"><span>공격 간격</span><b>${ST.interval.toFixed(2)}초${ST.dual ? ' (쌍수)' : ''}</b></div>
    <div class="r"><span>치명타</span><b>${ST.crit}% · ×2</b></div>
    <div class="r"><span>막기</span><b>${ST.block}%</b></div>
    <div class="r"><span>이동 속도</span><b>+${ST.move}%</b></div>
    <div class="r"><span>스킬 재사용</span><b>−${ST.cdr || 0}%</b></div>
    ${Object.entries(ST.sets || {}).map(([k, n]) => `<div class="r"><span style="color:${SET_CSS}">${SETS[k].name}</span><b style="color:${n >= 2 ? SET_CSS : 'inherit'}">${n}/4${n >= 4 ? ' · 완성' : n >= 2 ? ' · 2세트' : ''}</b></div>`).join('')}
    <div class="elem">
      <span></span>${EL.map(e => `<span class="eh">${statIcon(e, ELEM_NAME[e])}${ELEM_NAME[e]}</span>`).join('')}
      <span>속성 피해</span>${EL.map(e => `<b title="${ELEM_NAME[e]} 피해 +${dmgOf[e] || 0}%">+${dmgOf[e] || 0}%</b>`).join('')}
      <span>저항</span>${EL.map(resCell).join('')}
    </div>
    <hr style="border:0;border-top:1px dashed var(--line);margin:8px 0">
    <div class="r"><span>능력치</span><b>${C.statPoints ? `<span style="color:#ffd24a">남은 포인트 ${C.statPoints}</span>` : '남은 포인트 0'}</b></div>
    <div class="mainst">${wpn ? `<img src="${iconURL(wpn.base)}" alt="">` : ''}<span>${wpn ? `<b>${BASES[wpn.base].name}</b>` : '맨손'}의 주 능력치</span><em>${mainKeys.map(k => statIcon(k)).join('')}${main}</em></div>
    ${STAT_INFO.map(([k, name]) => `<div class="r stat${mainKeys.includes(k) ? ' main' : ''}"><span>${statIcon(k)}${name} <b>${C.stats[k] || 0}</b>${mainKeys.includes(k) ? '<em class="mt">주</em>' : ''}</span><span><button type="button" class="sp" data-k="${k}" data-n="1" ${C.statPoints ? '' : 'disabled'}>+1</button><button type="button" class="sp" data-k="${k}" data-n="5" ${C.statPoints >= 5 ? '' : 'disabled'}>+5</button></span></div><div class="hint sd">${statDesc(k, main)}</div>`).join('')}
    ${paraSheet()}
    <div class="hint">${C.level >= 60 ? `전설 경험치 ${paraState().xp} / ${paraNeed(paraState().lv)}` : `경험치 ${C.xp} / ${xpNeed(C.level)}`}<br>골드 ${C.gold} · 가루 ${C.dust}</div>
    <div class="hint">P · Esc: 닫기 · I: 가방도 같이 열기</div>`;
  for (const b of document.querySelectorAll('#sheet .sp')) b.addEventListener('click', () => spendStat(b.dataset.k, +b.dataset.n));
  for (const b of document.querySelectorAll('#sheet .pp')) b.addEventListener('click', () => spendPara(b.dataset.k, +b.dataset.n));
}
// 능력치 창 아래: 전설 레벨과 네 갈래 (60레벨 전에는 한 줄 안내만)
function paraSheet() {
  if (C.level < 60) return `<div class="r"><span style="color:#8a8070">전설 레벨</span><b style="color:#8a8070">60레벨부터</b></div>`;
  const P = paraState(), free = paraFree();
  return `<div class="r" style="margin-top:6px"><span style="color:#ffa040">✦ 전설 레벨 ${P.lv}</span><b>${free ? `<span style="color:#ffd24a">남은 포인트 ${free}</span>` : '남은 포인트 0'}</b></div>
    ${PARA.map(t => { const n = P.pts[t.k] || 0, full = n >= PARA_CAP; return `<div class="r stat"><span><b style="color:${t.c}">${t.n}</b> <b>${n}/${PARA_CAP}</b></span><span><button type="button" class="pp" data-k="${t.k}" data-n="1" ${free && !full ? '' : 'disabled'}>+1</button><button type="button" class="pp" data-k="${t.k}" data-n="5" ${free >= 1 && !full ? '' : 'disabled'}>+5</button></span></div><div class="hint sd">1점마다 ${t.d}${n ? ` · 지금 ${t.per.map(([id, v]) => fmtOption({ id, v: +(v * n).toFixed(1) })).join(' · ')}` : ''}</div>`; }).join('')}`;
}
function spendStat(k, n) {
  n = Math.min(n, C.statPoints);
  if (n <= 0) return;
  C.stats[k] = (C.stats[k] || 0) + n; C.statPoints -= n;
  sound('equip');
  equipChanged();
}
function statLines(it) {
  const b = BASES[it.base], s = itemStats(it), L = [];
  if (b.kind) {
    L.push(['피해', `${s.min} – ${s.max}`]);
    L.push(['공격 간격', `${b.interval.toFixed(2)}초`]);
    L.push(['초당 피해', ((s.min + s.max) / 2 / b.interval).toFixed(1)]);
    L.push(['사거리', `${b.range}칸`]);
    L.push(['주 능력치', b.stat]);
  }
  if (s.armor) L.push(['방어도', s.armor]);
  if (s.hp) L.push(['체력', `+${s.hp}`]);
  if (s.block) L.push(['막기', `${s.block}%`]);
  for (const [id, v] of Object.entries(b.imp || {})) L.push([OPTIONS[id].name, fmtOption({ id, v }).replace(OPTIONS[id].name + ' ', '')]);
  return L;
}
// what equipping this would change, as the few numbers that matter
function ifEquipped(it) {
  const b = BASES[it.base], eq = C.equip;
  let slot = slotFor(b);
  if (b.kind === 'stab' && eq.main && BASES[eq.main.base].kind === 'stab' && !eq.off) slot = 'off';
  const cur = eq[slot];
  const saved = eq[slot], savedOff = eq.off;
  eq[slot] = it;
  if (slot === 'main' && savedOff && (b.hands === 2 || (BASES[savedOff.base].kind === 'stab' && b.kind !== 'stab'))) eq.off = null;
  let after; try { after = computeStats(); } finally { eq[slot] = saved; eq.off = savedOff; }
  return { slot, cur, after };
}
// ▲ 더 좋은 장비: more damage without giving up much life, or more defence/life without giving up damage. -1: can't wear it yet
function upgradeOf(it) {
  const b = BASES[it.base]; if (!b || !b.slot) return 0;
  if (b.req > C.level) return -1;
  let r; try { r = ifEquipped(it); } catch (e) { return 0; }
  const A = r.after, d = (A.dps - ST.dps) / Math.max(1, ST.dps), h = (A.maxHp - ST.maxHp) / Math.max(1, ST.maxHp), a = (A.armor - ST.armor) / Math.max(20, ST.armor);
  if (!r.cur) return 1;
  if (d > .02 && h > -.06 && a > -.15) return 1;
  if (d > -.005 && (a > .04 || h > .03)) return 1;
  return 0;
}
// the little marks on an item in any grid: ▲ upgrade, ✦ newly picked up, lock, red when the level is too high
function itemMarks(el, it, where) {
  const up = where === 'bag' || where === 'buy' || where === 'stash' || where === 'stashbag' || where === 'sell' ? upgradeOf(it) : 0;
  if (up > 0) el.insertAdjacentHTML('beforeend', '<i class="ib up" title="지금 낀 것보다 좋아요"></i>');
  if (up < 0) el.classList.add('req');
  if (it.fresh) el.insertAdjacentHTML('beforeend', '<i class="ib nw"></i>');
  if (it.lock) { el.classList.add('locked'); el.insertAdjacentHTML('beforeend', '<i class="ib lk"></i>'); }
}
// which equipment slot this would go into: lit up while you hover or drag it
function wantSlot(it, on) {
  for (const e of document.querySelectorAll('#equip .slot.want')) e.classList.remove('want');
  if (!on || !it) return;
  let slot; try { slot = ifEquipped(it).slot; } catch (e) { return; }
  const el = document.querySelector(`#equip .slot[data-slot="${slot}"]`); if (el) el.classList.add('want');
}
let hoverItem = null;   // the item under the cursor in any grid, for L (lock)
function toggleLock(it) {
  if (!it) return;
  it.lock = it.lock ? 0 : 1; if (!it.lock) delete it.lock;
  saveDirty = true; sound('pick');
  setStatus(it.lock ? `잠갔어요: ${BASES[it.base].name} · 분해·팔기에서 빠져요` : `잠금을 풀었어요: ${BASES[it.base].name}`, 1.6);
  hideTip(); if (invOpen) renderInv(); else if (statsOpen) renderSheet(); if (townOpen) renderTown();
}
function compareLines(it) {
  const { cur, after } = ifEquipped(it);
  const before = ST, rows = [];
  const diff = (name, a, b2, fmt) => {
    const d = b2 - a;
    if (Math.abs(d) < .05) return;
    rows.push(`<div class="r"><span>${name}</span><b class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${fmt(d)}</b></div>`);
  };
  diff('초당 피해', before.dps, after.dps, v => v.toFixed(1));
  diff('방어도', before.armor, after.armor, v => Math.round(v));
  diff('최대 체력', before.maxHp, after.maxHp, v => Math.round(v));
  diff('막기', before.block, after.block, v => Math.round(v) + '%p');
  diff('치명타', before.crit, after.crit, v => Math.round(v) + '%p');
  diff('이동 속도', before.move, after.move, v => Math.round(v) + '%');
  const head = cur ? '바꿔 끼면 내 수치' : '빈 칸에 끼면 내 수치';
  return `<hr><div style="color:#a49c8e">${head}</div>` + (rows.length ? rows.join('') : '<div style="color:#7d7688">달라지는 주요 수치 없음</div>');
}
// 비교창: 가방·상점·창고·바닥의 장비에 마우스를 올리면, 그 자리에 낀 장비 설명을 옆에 같이 띄운다.
// 올린 장비 쪽에는 수치마다 ▲(좋아짐)·▼(나빠짐), 새로 생기는 옵션과 없어지는 옵션을 표시한다
const CMP_WHERE = new Set(['bag', 'buy', 'stash', 'stashbag', 'ground', 'sell']);
const NUM_FMT = { '피해': v => String(+v.toFixed(1)), '공격 간격': v => v.toFixed(2) + '초', '초당 피해': v => v.toFixed(1), '사거리': v => +v.toFixed(1) + '칸', '막기': v => Math.round(v) + '%' };
function statNums(it) {   // the same rows as statLines, as numbers: [value, 1 if more is better / -1 if less is, format]
  const b = BASES[it.base], s = itemStats(it), m = {}, f = k => NUM_FMT[k] || (v => String(Math.round(v)));
  if (b.kind) { const avg = (s.min + s.max) / 2; m['피해'] = [avg, 1, f('피해')]; m['공격 간격'] = [b.interval, -1, f('공격 간격')]; m['초당 피해'] = [avg / b.interval, 1, f('초당 피해')]; m['사거리'] = [b.range, 1, f('사거리')]; }
  if (s.armor) m['방어도'] = [s.armor, 1, f('방어도')];
  if (s.hp) m['체력'] = [s.hp, 1, f('체력')];
  if (s.block) m['막기'] = [s.block, 1, f('막기')];
  for (const [id, v] of Object.entries(b.imp || {})) { const d = OPTIONS[id]; m[d.name] = [v, 1, x => (d.step ? x.toFixed(1) : Math.round(x)) + d.unit]; }
  return m;
}
const optMap = it => { const m = {}; for (const o of it.opts || []) m[o.id] = (m[o.id] || 0) + o.v; return m; };
function deltaTag(d, dir, fmt) {
  if (Math.abs(d) < 1e-6) return '<em class="eq">=</em>';
  const good = d * dir > 0;
  return `<em class="${good ? 'up' : 'down'}">${good ? '▲' : '▼'}${fmt(Math.abs(d))}</em>`;
}
// one card. role 'main': the item under the mouse, marked against vs (the worn one). role 'cur': the worn one, marking what would go
function tipCard(it, where, vs, role) {
  const b = BASES[it.base], r = rarOf(it);
  const mine = statNums(it), theirs = vs && role === 'main' ? statNums(vs) : null;
  const lines = statLines(it).map(([k, v]) => {
    let tag = '';
    if (theirs && mine[k]) tag = theirs[k] ? deltaTag(mine[k][0] - theirs[k][0], mine[k][1], mine[k][2]) : '<em class="up">새로</em>';
    return `<div class="r"><span>${k}</span><b>${v}${tag}</b></div>`;
  }).join('');
  const om = vs ? optMap(vs) : null, mo = optMap(it);
  let opts = it.opts.map(o => {
    const def = OPTIONS[o.id], f = x => (def.step ? x.toFixed(1) : Math.round(x)) + def.unit;
    let tag = '', cls = 'opt';
    if (role === 'main' && om) tag = o.id in om ? deltaTag(o.v - om[o.id], 1, f) : '<em class="up">새 옵션</em>';
    if (role === 'cur' && om && !(o.id in om)) { cls += ' lost'; tag = '<em class="down">빠짐</em>'; }
    return `<div class="${cls}">${tag}${fmtOption(o)}</div>`;
  }).join('');
  if (role === 'main' && vs) opts += vs.opts.filter(o => !(o.id in mo)).map(o => `<div class="opt lost"><em class="down">없어짐</em>${fmtOption(o)}</div>`).join('');
  const fx = itemFx(it);
  const lk = it.lock ? '잠김 · L 풀기' : 'L 잠그기';
  const FOOT = { bag: it.lock ? `클릭: 장착 · ${lk}` : `클릭: 장착 · 우클릭: 분해 (가루 ${r.dust}) · ${lk}`, equipped: '클릭: 벗어서 가방으로', buy: `클릭: 사기 · ${buyPrice(it)}G`, sell: it.lock ? `잠김 · L: 풀기` : `클릭: 팔기 · ${sellPrice(it)}G · ${lk}`,
    smith: '클릭: 강화·옵션 변경할 장비로 고르기', stash: '클릭: 가방으로 꺼내기', stashbag: '클릭: 창고에 맡기기', smitheq: '클릭: 강화·옵션 변경할 장비로 고르기' };
  if (TOUCHY()) for (const k in FOOT) FOOT[k] = FOOT[k].replace('우클릭: 분해', '길게 누르기: 분해').replace(/클릭: /g, '한 번 더 누르기: ').replace(/ ?· ?L:? (풀기|잠그기)/g, '');
  const head = role === 'cur' ? '<div class="tag">착용 중</div>' : '';
  return `${head}<div class="name" style="color:${r.css}">${it.enh ? `<span style="color:${ENH_CSS(it.enh)}">+${it.enh}</span> ` : ''}${b.name}</div>
    <div class="sub">${r.name} ${b.type} · 아이템 레벨 ${it.ilvl} · ${b.req > C.level ? `<span style="color:#ff5a48">요구 레벨 ${b.req}</span>` : `요구 레벨 ${b.req}`}</div>
    ${lines}${opts ? '<hr>' + opts : ''}${fx ? `<hr><div class="opt" style="color:#ff8a5a">${UQ_FX[fx.id].name}: ${UQ_FX[fx.id].text(fx.k)}${fx.k < 1 ? ' (절반 세기)' : ''}</div>` : ''}${setLines(it)}` +
    (role === 'cur' ? '' : `${where !== 'equipped' && where !== 'smitheq' ? compareLines(it) : ''}<hr><div class="desc">${b.desc}</div><div class="foot">${FOOT[where] || '클릭: 주우러 가기'}</div>`);
}
// 세트 장비 설명: 몇 개 끼었는지, 2·4세트 보너스 (켜진 줄은 밝은 초록)
function setLines(it) {
  if (!isSet(it)) return '';
  const S = SETS[it.set], n = ((typeof ST !== "undefined" && ST && ST.sets) || {})[it.set] || 0, on = k => `color:${n >= k ? SET_CSS : '#7a8a78'}`;
  const optTxt = o => fmtOption(o);
  return `<hr><div class="opt" style="color:${SET_CSS}">${S.name} 세트 (${n}/4) · ${S.slots.map(k => SLOTS.find(x => x.id === k || x.id === k + '1').name).join('·')}</div>` +
    `<div class="opt" style="${on(2)}">(2) ${S.b2.map(optTxt).join(' · ')}</div>` +
    `<div class="opt" style="${on(4)}">(4) ${S.b4.opts.map(optTxt).join(' · ')} · ${UQ_FX[S.b4.fx].name}: ${UQ_FX[S.b4.fx].text(1)}</div>`;
}
function cmpSlot(it, where) {   // which worn slot this item would go to, when a comparison makes sense here
  const b = BASES[it.base];
  if (!CMP_WHERE.has(where) || !b || !(b.slot || b.kind)) return null;
  const eq = C.equip; let slot = slotFor(b);   // the same choice ifEquipped makes
  if (b.kind === 'stab' && eq.main && BASES[eq.main.base].kind === 'stab' && !eq.off) slot = 'off';
  return slot;
}
function tipCmpEl() {
  let c = $('tipc');
  if (!c && $('tip')) { c = document.createElement('div'); c.id = 'tipc'; $('tip').after(c); }
  return c;
}
function showTip(it, ev, where) {
  const slot = cmpSlot(it, where);
  let cur = slot ? C.equip[slot] || null : null;
  if (cur === it) cur = null;
  $('tip').innerHTML = tipCard(it, where, cur, 'main');
  $('tip').style.display = 'block';
  const c = tipCmpEl();
  if (c) {
    if (cur) { c.innerHTML = tipCard(cur, 'equipped', it, 'cur'); c.style.display = 'block'; }
    else if (slot) { const sn = (SLOTS.find(x => x.id === slot) || {}).name || slot; c.innerHTML = `<div class="tag">착용 중</div><div class="sub" style="margin:4px 0 0">${sn} 칸이 비어 있어요</div>`; c.style.display = 'block'; }
    else c.style.display = 'none';
  }
  moveTip(ev);
}
function moveTip(ev) {
  // the card under the mouse sits next to the cursor, the worn one beyond it, both on whichever side has room
  const t = $('tip'), c = $('tipc'), two = c && c.style.display === 'block', gap = 6;
  const w = t.offsetWidth, h = t.offsetHeight, wc = two ? c.offsetWidth : 0, hc = two ? c.offsetHeight : 0, W = w + (two ? gap + wc : 0);
  let right = ev.clientX + 18 + W <= innerWidth - 8;
  if (!right && ev.clientX - 18 - W < 8) right = ev.clientX < innerWidth / 2;
  const x = right ? ev.clientX + 18 : ev.clientX - 18 - w;
  const top = k => Math.max(8, Math.min(ev.clientY + 12, innerHeight - k - 8));
  t.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; t.style.top = top(h) + 'px';
  if (two) { const xc = right ? x + w + gap : x - gap - wc; c.style.left = Math.max(8, Math.min(xc, innerWidth - wc - 8)) + 'px'; c.style.top = top(hc) + 'px'; }
}
function hideTip() { $('tip').style.display = 'none'; if ($('tipc')) $('tipc').style.display = 'none'; }
function equipChanged() {
  const hpFrac = G.player.hp / ST.maxHp;
  ST = computeStats();
  G.player.hp = Math.max(1, Math.round(hpFrac * ST.maxHp));
  saveDirty = true;
  renderInv(); hud(); hideTip();
}
// which equipment slot an item goes to: rings fill the empty finger first
function slotFor(b) {
  const eq = C.equip;
  if (b.kind) return 'main';
  if (b.slot === 'ring') return !eq.ring1 ? 'ring1' : !eq.ring2 ? 'ring2' : 'ring1';
  return b.slot;
}
function equipFromBag(i, want) {
  const it = C.bag[i], b = BASES[it.base], eq = C.equip;
  if (b.req > C.level) { setStatus(`레벨 ${b.req}부터 쓸 수 있어요.`); return false; }
  let slot = slotFor(b);
  // a second short blade goes to the off hand when the main hand already holds one and it is free
  if (b.kind === 'stab' && eq.main && BASES[eq.main.base].kind === 'stab' && !eq.off) slot = 'off';
  if (want) {   // dropped on a particular slot
    const ok = want === slot || (want.startsWith('ring') && b.slot === 'ring') || (want === 'off' && b.kind === 'stab' && b.offOk && eq.main && BASES[eq.main.base].kind === 'stab');
    if (!ok) { setStatus('그 칸에는 낄 수 없어요.'); return false; }
    slot = want;
  }
  if (slot === 'off' && b.slot === 'off' && eq.main && BASES[eq.main.base].hands === 2) { setStatus('양손 무기를 들고 있어서 방패를 들 수 없어요.'); return false; }
  const snap = C.bag.slice(), eqSnap = { ...eq };
  C.bag[i] = null;
  const old = eq[slot]; eq[slot] = it;
  const back = [old];
  // two-handed weapons free the off hand; a non-dagger main hand drops an off-hand dagger
  const off = eq.off;
  if (off && slot === 'main' && (b.hands === 2 || (BASES[off.base].kind === 'stab' && b.kind !== 'stab'))) { back.push(off); eq.off = null; }
  for (const o of back) if (o && bagPut(o, o === old ? i : -1) < 0) {
    C.bag = snap; Object.assign(eq, eqSnap); setStatus('벗은 장비를 넣을 가방 자리가 없어요.'); return false;
  }
  sound('equip');
  equipChanged();
  return true;
}
function unequip(slot, at = -1) {
  const it = C.equip[slot]; if (!it) return false;
  const j = at >= 0 ? (bagFitsAt(it, at) ? at : -1) : bagFit(it);
  if (j < 0) { setStatus(at >= 0 ? '거기엔 들어가지 않아요.' : '가방에 들어갈 자리가 없어요.'); return false; }
  C.bag[j] = it; C.equip[slot] = null;
  if (slot === 'main' && C.equip.off && BASES[C.equip.off.base].kind === 'stab') { if (bagPut(C.equip.off) >= 0) C.equip.off = null; }
  sound('equip');
  equipChanged();
  return true;
}
let lastSalv = null, undoT = 0;
function salvage(indices) {
  let got = 0, kept = 0; const gone = [];
  for (const i of indices) { const it = C.bag[i]; if (!it) continue; if (it.lock) { kept++; continue; } got += RARITY[it.rarity].dust; gone.push([i, it]); C.bag[i] = null; }
  if (!got) { if (kept) { setStatus('잠긴 장비예요. 마우스를 올리고 L을 누르면 풀려요.', 2); sound('fail'); } return; }
  C.dust += got; saveDirty = true;
  lastSalv = { gone, dust: got };
  setStatus(`분해해서 가루 ${got}개를 얻었어요.${kept ? ` 잠긴 ${kept}개는 남겼어요.` : ''} 되돌리려면 Ctrl+Z`);
  sound('salvage');
  renderInv(); hud(); hideTip(); showUndo();
}
function showUndo() {
  let b = $('undoSalv');
  if (!b && $('salvR')) { b = document.createElement('button'); b.id = 'undoSalv'; b.type = 'button'; b.textContent = '↶ 되돌리기 (Ctrl+Z)'; b.addEventListener('click', undoSalvage); $('salvR').after(b); }
  if (!b) return;
  b.style.display = ''; clearTimeout(undoT); undoT = setTimeout(() => { b.style.display = 'none'; lastSalv = null; }, 12000);
}
function undoSalvage() {
  const L = lastSalv; if (!L) return;
  if (C.dust < L.dust) { setStatus('가루를 이미 써서 되돌릴 수 없어요.', 2); sound('fail'); return; }
  let back = 0, dust = 0;
  for (const [i, it] of L.gone) if (bagPut(it, i) >= 0) { back++; dust += RARITY[it.rarity].dust; }
  C.dust -= dust; lastSalv = null; saveDirty = true;
  if ($('undoSalv')) $('undoSalv').style.display = 'none';
  setStatus(back === L.gone.length ? `분해를 되돌렸어요 (${back}개).` : `자리가 모자라 ${back}개만 되돌렸어요.`, 2);
  sound('equip'); renderInv(); hud();
}
function sortGrid(list) {   // 정리: biggest first, then by slot and rarity, packed column by column
  const items = list.filter(Boolean).sort((a, b) => itemArea(b) - itemArea(a) || String(BASES[a.base].slot).localeCompare(String(BASES[b.base].slot)) || b.rarity - a.rarity);
  const keep = list.slice(); list.fill(null);
  for (const it of items) { const j = gFit(list, it); if (j < 0) { for (let i = 0; i < keep.length; i++) list[i] = keep[i]; return false; } list[j] = it; }
  saveDirty = true; sound('pick'); return true;
}
if ($('sortBag')) $('sortBag').addEventListener('click', () => { sortGrid(C.bag); renderInv(); });
$('salvC').addEventListener('click', () => salvage(C.bag.map((it, i) => it && it.rarity === 0 ? i : -1).filter(i => i >= 0)));
if ($('salvR') && !$('lootFBtn')) { const b = document.createElement('button'); b.id = 'lootFBtn'; b.type = 'button'; b.title = '고른 등급 이하 장비는 떨어지는 자리에서 가루로 (G)'; b.addEventListener('click', () => setLootF(lootF + 1)); $('salvR').after(b); }
setLootF(lootF, true);
$('salvR').addEventListener('click', () => salvage(C.bag.map((it, i) => it && it.rarity <= 1 ? i : -1).filter(i => i >= 0)));
($('panels') || $('inv')).addEventListener('pointerdown', ev => { if (ev.target === ev.currentTarget || ev.target.id === 'inv' || ev.target.id === 'stats') { toggleInv(false); toggleStats(false); } });

/* ---------- 등불 나루: the shop, the smith, the lucky box stall, the storehouse ---------- */
const rgbCss = c => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const buyPrice = it => Math.round(RARITY[it.rarity].sell * 8 * ilvlScale(it.ilvl));
const sellPrice = it => Math.max(1, Math.round(RARITY[it.rarity].sell * ilvlScale(it.ilvl)));
const potionPrice = () => 6 + 2 * C.level;
// 강화: +1 to +15. dust and gold; the odds fall as it climbs, and from +7 a failure knocks it down a level
const ENH_MAX = 15;
const enhRate = e => e < 3 ? 1 : e < 5 ? .85 : e < 7 ? .7 : e < 9 ? .55 : e < 11 ? .42 : e < 13 ? .3 : .2;
const enhCost = it => { const e = it.enh || 0; return [Math.round(30 * Math.pow(1.32, e) * Math.sqrt(ilvlScale(it.ilvl)) * (1 + it.rarity * .25)), 2 + e * 2 + it.rarity]; };
const ENH_CSS = e => e >= 13 ? '#ff7a3a' : e >= 10 ? '#ffd24a' : e >= 7 ? '#c08cff' : e >= 4 ? '#7ad0ff' : '#e8e4da';
const scrollPrice = () => Math.round(800 * Math.pow(1.06, Math.max(0, (C.level || 1) - 1)));
const optChangePrice = it => Math.round(rerollPrice(it) * .45);
function smithChanged(it) { if (SLOTS.some(sl => C.equip[sl.id] === it)) { ST = computeStats(); G.player.hp = Math.min(G.player.hp, ST.maxHp); } saveDirty = true; }
function enhance(it) {
  const e = it.enh || 0; if (e >= ENH_MAX) return;
  const [g, d] = enhCost(it);
  if ((C.dust || 0) < d) { townMsg(`가루가 모자라요 (${d}개 필요). 장비를 분해하면 얻어요.`); return; }
  if (enhBusy) return;
  if (!pay(g)) return;
  C.dust -= d;
  const useScroll = enhProtect && e >= 7 && (C.scrolls || 0) > 0;
  if (useScroll) C.scrolls--;
  const ok = Math.random() < enhRate(e), next = ok ? e + 1 : e >= 7 && !useScroll ? e - 1 : e;
  enhShow(it, e, next, ok, () => {
    anvilFx(ok, next);
    it.enh = next; C.ac = C.ac || {}; C.ac.enhMax = Math.max(C.ac.enhMax || 0, next); if (ok) C.ac.enhOk = (C.ac.enhOk || 0) + 1; else C.ac.enhFail = (C.ac.enhFail || 0) + 1;
    if (ok) townMsg(`강화 성공! +${next}${next % 3 === 1 && next > 1 ? ' · 장비 빛이 한층 밝아졌어요' : ''}`);
    else townMsg(next < e ? `강화 실패… +${e} → +${next}` : useScroll ? `강화 실패… 보호 주문서가 지켜 줬어요 (+${e} 그대로)` : `강화 실패… +${e} 그대로예요.`);
    smithChanged(it); hud(); renderTown();
  });
}
// 강화 연출: the item on an anvil in the smith window, three hammer blows with sparks, a beat of held breath, then the verdict
// 모루·망치 픽셀아트: drawn once, pixel by pixel with a top-left light, an outline and a hot rim on the face
// 마을 모루 연출: after the window closes, the real anvil by the smithy answers — a fountain of sparks and a lick of flame
// on success (bigger the higher it went), a puff of grey dust and a few dull sparks on failure
function anvilFx(ok, lv) {
  const b = MAP.town && (MAP.buildings || []).find(q => q.type === 'smith'); if (!b) return;
  G.smith = { t0: G.time };   // the smith hammers three times, then the verdict lands on the anvil
  later(1.45, () => anvilBurst(b, ok, lv));
}
function anvilBurst(b, ok, lv) {
  if (!MAP.town) return;
  const ax = b.x + 2.6, ay = b.y + 1.6, n = ok ? 14 + lv * 2 : 6;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = .8 + Math.random() * (ok ? 2.2 : 1);
    G.sparks.push({ x: ax, y: ay, z: .6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2 + Math.random() * (ok ? 4 : 2), t: 0, life: .5 + Math.random() * .5, color: ok ? (lv >= 10 ? [255, 236, 140] : [255, 170, 60]) : [130, 126, 136], small: true }); }
  if (ok) { pfx('small-explosion', ax, ay, { z: .6, r: .35 + Math.min(lv, 15) * .03, life: .5 }); G.shake = Math.max(G.shake || 0, .12); }
  else burst(ax, ay, .6, 8, [110, 106, 116]);
}
let enhArtC = null;
function enhArt() {
  if (enhArtC) return enhArtC;
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f((X, Y, W, H, col) => { x.fillStyle = col; x.fillRect(X, Y, W, H); }); return c.toDataURL(); };
  const anvil = mk(56, 32, p => {
    const O = '#141218';
    // body outline: face (with a horn on the left), waist, foot
    const face = y => y < 2 ? [8, 50] : y < 4 ? [3, 52] : y < 7 ? [1, 52] : [6, 52];
    for (let y = 0; y < 9; y++) { const [a, b] = face(y); p(a - 1, y + 2, b - a + 2, 1, O); }
    for (let y = 0; y < 9; y++) { const [a, b] = face(y); for (let x = a; x < b; x++) { const t = y / 8, lit = y === 0 ? '#b8b4c2' : x < a + 2 || y < 2 ? '#8e8a98' : t < .5 ? '#6a6674' : '#4e4a58'; p(x, y + 2, 1, 1, ((x + y) & 1) && t > .6 ? '#3e3a48' : lit); } }
    p(9, 2, 40, 1, '#dcd8e4');   // polished top edge
    p(40, 4, 3, 2, O); p(44, 4, 2, 2, O);   // hardy and pritchel holes
    for (let y = 11; y < 21; y++) { const w = 7 + Math.max(0, y - 16) * 2; p(30 - w - 1, y, w * 2 + 2, 1, O); for (let x = 30 - w; x < 30 + w; x++) p(x, y, 1, 1, x < 30 - w + 2 ? '#7a7684' : ((x + y) & 1) ? '#3a3644' : '#46424f'); }
    p(12, 21, 37, 1, O); for (let y = 22; y < 27; y++) { p(11, y, 39, 1, O); p(12, y, 37, 1, y === 22 ? '#6a6674' : '#3c3846'); }
    p(11, 27, 39, 1, O);
    // stump under it
    for (let y = 28; y < 32; y++) { p(14, y, 33, 1, O); p(15, y, 31, 1, y === 28 ? '#8a5a34' : ((y * 3) & 2) ? '#5e3a20' : '#6c4426'); }
  });
  const ham = mk(24, 40, p => {
    const O = '#141218';
    p(9, 10, 6, 30, O); for (let y = 11; y < 39; y++) p(10, y, 4, 1, y > 30 ? '#4a2e18' : (y & 3) ? '#8a5c34' : '#6e4626');   // handle, leather grip at the end
    p(11, 11, 1, 20, '#b07c4a');
    p(1, 1, 22, 11, O);
    for (let y = 2; y < 11; y++) for (let x = 2; x < 22; x++) p(x, y, 1, 1, y < 4 ? '#c4c0cc' : x < 4 ? '#9a96a4' : y > 8 ? '#44404e' : ((x + y) & 1) ? '#6c6878' : '#76727f');
    p(2, 2, 2, 9, '#d8d4e0'); p(20, 2, 2, 9, '#58545f');   // striking faces
    p(9, 5, 6, 2, O);   // wedge
  });
  return enhArtC = { anvil, ham };
}
let enhBusy = false;
let enhProtect = true;
// 강화 연출 (12/1 개편): 달군 장비가 모루 위에서 붉게 빛나고, 망치가 크게 들렸다가 세 번 내리쳐요. 맞을 때마다 쇳불꽃(pixelfx parry)과
// 불티가 튀고 모루 면이 하얗게 달아오르며, 세 번째는 더 크게 들어 올려 가장 세게. 숨 고르는 사이 목표 등급의 빛이 장비로 모이고(spell-charge),
// 성공이면 그 빛이 터지며(mana-burst, +10부터 holy-pillar) 불티 분수, 실패면 잿빛 연기(smoke-bomb)와 금 가는 소리.
// 효과와 불티는 3배 픽셀로 그린 작은 캔버스 두 장(색 · 빛) 위에서 — 빛은 screen으로 얹어 디더 점이 반짝여요. 판정 뒤 클릭하면 바로 닫혀요.
function enhPal(hex) {   // 한 가지 색으로 pixelfx 7단 팔레트: 어둠 → 그 색 → 흰빛
  const c = hexRGB(hex), mix = (a, k) => '#' + c.map(v => Math.round(a === 0 ? v * k : v + (255 - v) * k).toString(16).padStart(2, '0')).join('');
  return [mix(0, .18), mix(0, .45), mix(0, .75), hex, mix(1, .35), mix(1, .7), '#ffffff'];
}
function enhShow(it, from, to, ok, done, saved) {
  enhBusy = true;
  if (!$('enhcss')) { const st = document.createElement('style'); st.id = 'enhcss'; st.textContent = `
#enhfx{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(10,6,4,.72);pointer-events:all;image-rendering:pixelated}
#enhfx .stage{position:relative;width:260px;height:260px}
#enhfx .item{position:absolute;left:50%;top:38%;width:72px;height:72px;margin:-36px 0 0 -36px;image-rendering:pixelated;filter:drop-shadow(0 0 6px var(--g))}
#enhfx .anvil{position:absolute;left:50%;top:56%;width:168px;height:96px;margin-left:-84px;image-rendering:pixelated;background-size:100% 100%}
#enhfx .ham{position:absolute;left:184px;top:2px;width:72px;height:120px;transform-origin:50% 92%;transform:rotate(20deg);image-rendering:pixelated;background-size:100% 100%;z-index:2}
#enhfx .ham.hit{animation:enhHam .42s linear}
#enhfx .ham.big{animation:enhHamBig .56s linear}
@keyframes enhHam{0%{transform:rotate(20deg);animation-timing-function:cubic-bezier(.2,.7,.4,1)}45%{transform:rotate(48deg);animation-timing-function:cubic-bezier(.6,0,1,.6)}78%{transform:rotate(-60deg);animation-timing-function:ease-out}86%{transform:rotate(-50deg)}100%{transform:rotate(20deg)}}
@keyframes enhHamBig{0%{transform:rotate(20deg);animation-timing-function:cubic-bezier(.2,.7,.4,1)}50%{transform:rotate(78deg);animation-timing-function:cubic-bezier(.7,0,1,.5)}78%{transform:rotate(-62deg);animation-timing-function:ease-out}88%{transform:rotate(-48deg)}100%{transform:rotate(20deg)}}
#enhfx .fxc,#enhfx .fxl{position:absolute;left:-62px;top:-62px;width:384px;height:384px;image-rendering:pixelated;pointer-events:none}
#enhfx .fxl{mix-blend-mode:screen}
#enhfx .item.hot{filter:drop-shadow(0 0 5px #ff7a2a) brightness(1.15) sepia(.35) saturate(1.6)}
#enhfx .item.bump{animation:enhBump .16s ease-out}
@keyframes enhBump{30%{transform:translateY(3px) scale(1.06,.92)}100%{transform:none}}
#enhfx .item.lift{animation:enhLift .36s ease-in-out forwards}
@keyframes enhLift{0%{transform:none}100%{transform:translateY(-8px)}}
#enhfx .item.pop{animation:enhPop .45s cubic-bezier(.2,1.6,.4,1)}
@keyframes enhPop{0%{transform:translateY(-8px) scale(1.35)}100%{transform:translateY(-4px) scale(1)}}
#enhfx .item.drop{animation:enhDrop .3s ease-in forwards}
@keyframes enhDrop{0%{transform:translateY(-8px)}70%{transform:translateY(2px) rotate(-6deg)}100%{transform:translateY(0) rotate(-4deg)}}
#enhfx .stage.quake{animation:enhShake .1s linear 3}
#enhfx .spk{display:none}
#enhfx .shake{animation:enhShake .12s linear 3}
@keyframes enhShake{25%{transform:translate(-3px,1px)}75%{transform:translate(3px,-1px)}}
#enhfx .ring{position:absolute;left:50%;top:38%;width:20px;height:20px;margin:-10px 0 0 -10px;border:4px solid var(--g);border-radius:50%;animation:enhRing .7s ease-out forwards}
@keyframes enhRing{to{width:300px;height:300px;margin:-150px 0 0 -150px;opacity:0;border-width:1px}}
#enhfx .flash{position:absolute;inset:-40px;background:radial-gradient(var(--g),transparent 65%);opacity:0;animation:enhFlash .6s ease-out}
@keyframes enhFlash{0%{opacity:0}20%{opacity:1}100%{opacity:0}}
#enhfx .word{position:absolute;left:0;right:0;top:78%;text-align:center;font: 700 30px Galmuri14, Galmuri11, sans-serif;letter-spacing:2px;text-shadow:0 2px 0 #000;opacity:0;transform:scale(1.8);transition:all .25s cubic-bezier(.2,1.6,.4,1)}
#enhfx .word.on{opacity:1;transform:scale(1)}
#enhfx .word small{display:block;font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif;color:#d8d0c0;letter-spacing:0;margin-top:4px}
#enhfx.fail .item{filter:grayscale(1) brightness(.6);transition:filter .3s}
#enhfx .crack{position:absolute;left:50%;top:38%;width:60px;height:4px;margin:-2px 0 0 -30px;background:#16141a;transform:rotate(-30deg);box-shadow:8px 10px 0 -1px #16141a,-10px -8px 0 -1px #16141a}`; document.head.appendChild(st); }
  const host = $('town'), ov = document.createElement('div'); ov.id = 'enhfx';
  const g = ok ? ENH_CSS(to) : '#c04030', gPal = enhPal(ok ? ENH_CSS(to) : '#8a8690'), hi = Math.min(15, to);
  ov.style.setProperty('--g', ENH_CSS(Math.max(1, from)));
  ov.innerHTML = `<div class="stage"><div class="flash" style="display:none"></div><div class="anvil"></div><img class="item hot" src="${iconURL(it.base)}"><div class="ham"></div><canvas class="fxc" width="128" height="128"></canvas><canvas class="fxl" width="128" height="128"></canvas><div class="word"></div></div>`;
  host.appendChild(ov);
  const art = enhArt(); ov.querySelector('.anvil').style.backgroundImage = `url(${art.anvil})`; ov.querySelector('.ham').style.backgroundImage = `url(${art.ham})`;
  const stage = ov.querySelector('.stage'), ham = ov.querySelector('.ham'), item = ov.querySelector('.item');
  const replay = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
  // --- the little pixel canvas: stage px (sx, sy) → canvas px ((sx + 62) / 3, (sy + 62) / 3)
  const W = 128, cc = ov.querySelector('.fxc').getContext('2d'), cl = ov.querySelector('.fxl').getContext('2d');
  const imC = cc.createImageData(W, W), imL = cl.createImageData(W, W), pc = new Uint32Array(imC.data.buffer), pl = new Uint32Array(imL.data.buffer);
  const HIT = [67, 43], ITEM = [64, 54], FACE = [64, 71], BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const FX = [], PT = [], GLOW = [];
  const addFx = (name, x, y, k, pal, life) => { const L = window.PFXLIB; if (!L || !L.fx[name]) return; const mod = L.fx[name], meta = mod.meta || {}, [w, h] = meta.size || [128, 128], [ox, oy] = meta.origin || [w / 2, h / 2];
    FX.push({ inst: L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, angle: 0, light: .9, ...(pal ? { palette: pal } : {}) }), f: L.createFrame(w, h, 0, 0), w, h, ox, oy, x, y, k, t: 0, life: life ?? (meta.loop ? 1 : null) }); };
  const spray = (n, x, y, o) => { for (let i = 0; i < n; i++) { const a = (o.a ?? -Math.PI / 2) + (Math.random() - .5) * (o.spread ?? 3), s = o.v[0] + Math.random() * (o.v[1] - o.v[0]);
    PT.push({ x, y, px: x, py: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g ?? 150, t: 0, life: o.life[0] + Math.random() * (o.life[1] - o.life[0]), col: o.col, to: o.to }); } };
  const put = (buf, x, y, r, gg, b, add) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= W) return; const i = y * W + x;
    if (add) { const d = buf[i]; r = Math.min(255, (d & 255) + r); gg = Math.min(255, ((d >>> 8) & 255) + gg); b = Math.min(255, ((d >>> 16) & 255) + b); }
    buf[i] = (255 << 24 | b << 16 | gg << 8 | r) >>> 0; };
  const heat = u => u < .15 ? [255, 255, 230] : u < .4 ? [255, 220, 110] : u < .7 ? [255, 140, 50] : [190, 60, 30];
  // embers off the hot metal, all through the hammering
  let emb = 0, last = performance.now(), alive = true, verdictAt = 0;
  const frame = now => {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; pc.fill(0); pl.fill(0);
    if ((emb += dt * (verdictAt ? 6 : 14)) >= 1) { emb = 0; PT.push({ x: ITEM[0] + (Math.random() - .5) * 18, y: ITEM[1] + 6, px: 0, py: 0, vx: (Math.random() - .5) * 6, vy: -10 - Math.random() * 14, g: -4, t: 0, life: .8 + Math.random() * .6, col: null, ember: 1 }); }
    // 달아오른 자국: dithered hot spots on the anvil face and the struck metal
    for (const q of GLOW) { q.t += dt; const a = q.a * Math.max(0, 1 - q.t / q.T); if (a <= 0) continue;
      for (let y = Math.max(0, q.y - q.r | 0); y <= Math.min(W - 1, q.y + q.r); y++) for (let x = Math.max(0, q.x - q.r | 0); x <= Math.min(W - 1, q.x + q.r); x++) {
        const d = Math.hypot(x - q.x, (y - q.y) * q.sq) / q.r; if (d >= 1) continue; const v = (1 - d) * a; if (v * 16 <= BAY[(y & 3) * 4 + (x & 3)]) continue;
        const c = q.col || heat(d * .9); put(pl, x, y, c[0] * .8, c[1] * .8, c[2] * .8, true); } }
    for (let i = GLOW.length - 1; i >= 0; i--) if (GLOW[i].t >= GLOW[i].T) GLOW.splice(i, 1);
    // pixelfx effects: colour pixels replace, light adds — the same rule the game world uses
    const L = window.PFXLIB;
    for (const e of FX) {
      e.t += dt; e.inst.update(dt); if (e.life != null && e.t >= e.life) e.inst.stop();
      L.clearFrame(e.f); e.inst.draw(e.f);
      const k = e.k, x0 = Math.round(e.x - e.ox * k), y0 = Math.round(e.y - e.oy * k), inv = 1 / k, Cc = e.f.color, Lt = e.f.light;
      for (let y = Math.max(0, y0); y < Math.min(W, y0 + Math.ceil(e.h * k)); y++) { const row = Math.min(e.h - 1, ((y - y0) * inv) | 0) * e.w;
        for (let x = Math.max(0, x0); x < Math.min(W, x0 + Math.ceil(e.w * k)); x++) { const n = row + Math.min(e.w - 1, ((x - x0) * inv) | 0), c = Cc[n], l = Lt[n];
          if (c >>> 24) pc[y * W + x] = c; if (l & 0xf0f0f0) put(pl, x, y, l & 255, (l >>> 8) & 255, (l >>> 16) & 255, true); } }
    }
    for (let i = FX.length - 1; i >= 0; i--) if (FX[i].inst.done() || FX[i].t > 4) FX.splice(i, 1);
    // 불티: bright heads on the light layer, a cooler one-pixel trail behind
    for (const s of PT) {
      s.t += dt; s.px = s.x; s.py = s.y; s.vy += s.g * dt; s.vx *= Math.pow(.5, dt); s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.y > FACE[1] + 2 && s.vy > 0 && !s.ember) { s.y = FACE[1] + 2; s.vy *= -.35; s.vx *= .6; }   // bounce on the anvil face
      const u = s.t / s.life; if (u >= 1) continue;
      const c = s.col ? (u < .25 ? [255, 255, 240] : s.col) : s.ember ? (Math.sin(s.t * 20 + s.life * 9) > -.2 ? heat(.45 + u * .5) : null) : heat(u);
      if (!c) continue;
      put(pl, s.x, s.y, c[0], c[1], c[2], true);
      if (!s.ember && Math.hypot(s.vx, s.vy) > 25) { const tx = (s.x + s.px) / 2, ty = (s.y + s.py) / 2; put(pl, tx, ty, c[0] * .5, c[1] * .4, c[2] * .3, true); }
    }
    for (let i = PT.length - 1; i >= 0; i--) if (PT[i].t >= PT[i].life) PT.splice(i, 1);
    cc.putImageData(imC, 0, 0); cl.putImageData(imL, 0, 0);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // 망치 세 번: impact lands 78% into the swing. Each blow is harder; the third is lifted high and comes down hardest
  const FORGE = ELEM_PAL.fire;
  const strike = k => {
    sound('hit_smash', .65 + k * .17); sound('block', .35 + k * .12); if (k === 2) { sound('thud', .7); replay(stage, 'quake'); }
    addFx('parry', HIT[0], HIT[1], .2 + k * .045, FORGE, .5);
    if (k === 2) addFx('hit-flash', HIT[0], HIT[1] - 2, .32, FORGE, .3);
    spray(12 + k * 8, HIT[0], HIT[1], { v: [40, 95 + k * 20], life: [.35, .8], spread: 2.6 });
    spray(4 + k * 2, HIT[0], HIT[1], { a: 0, v: [50, 90], life: [.3, .5], spread: .6 });   // a few skitter off sideways
    GLOW.push({ x: HIT[0] - 2, y: HIT[1] + 2, r: 9 + k * 3, sq: 1.4, a: 1.2, t: 0, T: .55 });
    GLOW.push({ x: FACE[0], y: FACE[1], r: 18 + k * 4, sq: 3.2, a: .9, t: 0, T: .7 });
    replay(item, 'bump');
  };
  const T0 = 80, BLOW = [[0, 'hit', 420], [380, 'hit', 420], [760, 'big', 560]];
  BLOW.forEach(([at, cls, dur], k) => setTimeout(() => { if (!alive) return; replay(ham, cls); setTimeout(() => alive && strike(k), dur * .78); }, T0 + at));
  const tHold = T0 + 760 + 560 * .78 + 40, tVerdict = tHold + 380;
  setTimeout(() => {   // 숨 고르기: the item lifts, the grade's light gathers into it
    if (!alive) return; item.classList.remove('bump'); item.classList.add('lift');
    addFx('spell-charge', ITEM[0], ITEM[1] - 2, .3 + hi * .006, gPal, .42); sound('sk_charge', .4);
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, r = 26 + Math.random() * 16;
      PT.push({ x: ITEM[0] + Math.cos(a) * r, y: ITEM[1] + Math.sin(a) * r * .8, px: 0, py: 0, vx: -Math.cos(a) * r / .38, vy: -Math.sin(a) * r * .8 / .38, g: 0, t: 0, life: .36, col: hexRGB(ok ? g : '#9a96a2') }); }
  }, tHold);
  setTimeout(() => {   // the verdict
    if (!alive) return; verdictAt = performance.now();
    const w = ov.querySelector('.word');
    ov.style.setProperty('--g', g); item.classList.remove('lift', 'hot');
    if (ok) {
      replay(item, 'pop');
      const fl = ov.querySelector('.flash'); fl.style.display = 'block';
      for (let k = 0; k < (to >= 10 ? 3 : to >= 7 ? 2 : 1); k++) setTimeout(() => { const r = document.createElement('div'); r.className = 'ring'; stage.appendChild(r); }, k * 120);
      addFx('mana-burst', ITEM[0], ITEM[1], .3 + hi * .012, gPal, 1);
      if (to >= 10) addFx('holy-pillar', ITEM[0], FACE[1] - 2, .42 + (hi - 10) * .02, gPal, 1.1);
      spray(22 + hi * 3, ITEM[0], ITEM[1], { v: [45, 110], life: [.6, 1.1], spread: 2.2, g: 120, col: hexRGB(g) });
      GLOW.push({ x: ITEM[0], y: ITEM[1], r: 15 + hi * .7, sq: 1, a: .85, t: 0, T: .7, col: hexRGB(g) });
      sound(to >= 10 ? 'victory' : to >= 7 ? 'rare' : 'level'); sound('sk_ward', .35);
      w.innerHTML = `<span style="color:${g}">+${to} 성공!</span><small>${BASES[it.base].name}</small>`;
    } else {
      ov.classList.add('fail'); replay(item, 'drop'); const c = document.createElement('div'); c.className = 'crack'; stage.appendChild(c);
      addFx('smoke-bomb', ITEM[0], ITEM[1] + 6, .24, ['#16141a', '#2a2830', '#46434e', '#66626e', '#8a8692', '#b0acb8', '#d8d4dc'], .6);
      if (to < from) addFx('ice-shatter', ITEM[0], ITEM[1], .22, DEATH_PAL.stone, .5);
      spray(10, ITEM[0], ITEM[1], { v: [15, 45], life: [.4, .8], spread: 2.4, g: 200, col: [120, 116, 126] });
      sound('fail'); sound('shell', .6); sound('puff', .5);
      w.innerHTML = `<span style="color:#e05040">실패…</span><small>${to < from ? `+${from} → +${to}` : from >= 7 ? `📜 보호 주문서가 지켜 줬어요 · +${from} 그대로` : `+${from} 그대로`}</small>`;
    }
    requestAnimationFrame(() => w.classList.add('on'));
    setTimeout(finish, ok ? 1300 : 1150);
  }, tVerdict);
  let closed = false;
  function finish() { if (closed) return; closed = true; alive = false; ov.remove(); enhBusy = false; done(); }
  ov.addEventListener('click', () => { if (verdictAt && performance.now() - verdictAt > 250) finish(); });   // 판정이 난 뒤엔 클릭으로 바로 닫기
}
function changeOption(it, k) {
  const price = optChangePrice(it);
  if ((C.dust || 0) < 2) { townMsg('가루가 모자라요 (2개 필요).'); return; }
  if (!pay(price)) return;
  C.dust -= 2;
  const place = optionPlace(BASES[it.base]), have = new Set(it.opts.map((o, i) => i === k ? null : o.id));
  const pool = Object.keys(OPTIONS).filter(id => OPTIONS[id].where.includes(place) && !have.has(id));
  const id = pool[Math.floor(Math.random() * pool.length)], def = OPTIONS[id], raw = def.min + Math.random() * (def.max - def.min);
  const old = fmtOption(it.opts[k]);
  it.opts[k] = { id, v: def.step ? Math.round(raw / def.step) * def.step : Math.round(raw) };
  sound('rare'); townMsg(`${old} → ${fmtOption(it.opts[k])}`); smithChanged(it); hud(); renderTown();
}
// 강화 빛: from +1 a faint shimmer along the blade, brighter and warmer every few levels, sparks from +7, a flame-lick from +13
const ENH_COL = e => e >= 13 ? [[255, 120, 50], [255, 220, 120]] : e >= 10 ? [[255, 200, 70], [255, 250, 200]] : e >= 7 ? [[170, 110, 255], [235, 215, 255]] : e >= 4 ? [[90, 180, 255], [210, 240, 255]] : [[200, 200, 190], [255, 255, 245]];
function enhGlow(it, a, b) {
  const e = it && it.enh; if (!e || !a || !b) return;
  const [c0, c1] = ENH_COL(e), k = Math.min(1, e / 15), t = G.time, outer = [], inner = [];
  const n = 14, dens = .25 + k * .6;
  for (let i = 0; i <= n; i++) {
    const u = i / n, q = project(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)), x = q.sx | 0, y = q.sy | 0;
    const wave = (Math.sin(t * 5 - u * 7) + 1) / 2;   // light runs up the blade
    if (wave * dens + hash(i, Math.floor(t * 12)) * .3 < .35) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (bayerAt(x + dx, y + dy) < dens) outer.push([x + dx, y + dy]);
    if (wave > .7 && e >= 4) inner.push([x, y]);
  }
  drawDots(outer, rgb(...c0)); drawDots(inner, rgb(...c1));
  if (e >= 7 && Math.random() < .05 + k * .1) { const u = Math.random(); G.sparks.push({ x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), z: lerp(a[2], b[2], u), vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, vz: .8 + Math.random(), t: 0, life: .45, color: c1, small: true }); }
  if (e >= 13) {   // 불꽃: a small flame licking along the blade, drawn fresh each frame so it moves with the weapon and leaves nothing behind
    const fo = [], fi = [];
    for (let i = 0; i < 6; i++) { const u = .45 + i * .11, q = project(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)), x = q.sx | 0, y = q.sy | 0, h = 2 + ((Math.sin(t * 13 + i * 2.1) + 1) * 1.5 | 0) + (e >= 15 ? 1 : 0);
      for (let j = 1; j <= h; j++) { fo.push([x + (j === h ? (i % 2 ? 1 : -1) : 0), y - j]); if (j < h - 1) fi.push([x, y - j]); } }
    drawDots(fo, rgb(...c0)); drawDots(fi, rgb(...c1));
  }
}
// 방어구 강화 합: a soft ring of motes round the hero once the worn armour adds up
function enhAura(p) {
  let sum = 0; for (const sl of SLOTS) { const it = C.equip[sl.id]; if (it && sl.id !== 'main' && sl.id !== 'off') sum += it.enh || 0; }
  if (sum < 10) return;
  const [c0, c1] = ENH_COL(Math.min(15, Math.round(sum / 4))), n = Math.min(10, 2 + Math.floor(sum / 8)), pts = [], hi = [];
  for (let i = 0; i < n; i++) { const a = G.time * 1.4 + i / n * 6.283, q = project(p.x + Math.cos(a) * .7, p.y + Math.sin(a) * .7, .4 + (Math.sin(G.time * 2 + i) + 1) * .7), x = q.sx | 0, y = q.sy | 0; pts.push([x, y], [x + 1, y]); hi.push([x, y - 1]); }
  drawDots(pts, rgb(...c0)); drawDots(hi, rgb(...c1));
}
const rerollPrice = it => Math.round(60 * Math.pow(1.6, it.rarity - 1) * ilvlScale(it.ilvl));
const LUCK_PRICE = 400, LUCK_WEIGHTS = [0, 50, 30, 15, 5, 0];   // 흔함 … 고유
const LUCK_KINDS = [['weapon', '무기 상자'], ['armor', '방어구 상자'], ['acc', '장신구 상자'], ['any', '아무거나 상자']];
const isAcc = b => ['ring', 'neck', 'relic'].includes(b.slot);
function makeStock() {
  const out = [];
  for (let k = 0; k < 8; k++) {
    const it = rollDrop('normal', Math.max(1, C.level));
    if (k >= 5 && it.rarity < 1) { it.rarity = 1 + (Math.random() < .25 ? 1 : 0); it.opts = rollOptions(BASES[it.base], it.rarity); }
    if (it.rarity > 2) { it.rarity = 2; it.opts = rollOptions(BASES[it.base], 2); unSet(it); }   // the shop never sells the good stuff
    out.push(it);
  }
  return out;
}
let townOpen = null, smithSel = null, luckResult = null;
function openTown(b) {
  if (G.over) return;
  if (b.npc) b.talk = null;
  townOpen = b; G.paused = true; G.keys.clear(); smithSel = null; luckResult = null; if ($('skillbar')) $('skillbar').style.visibility = b.type === 'skills' ? '' : 'hidden';
  if (invOpen) toggleInv(false);
  if (statsOpen) toggleStats(false);
  G.paused = true;
  $('town').classList.add('open'); $('town').classList.toggle('skills', b.type === 'skills');
  sound('equip');
  renderTown();
}
function closeTown() { if (G.merchOpen) { G.stock = G.stockKeep; G.merchOpen = false; } townOpen = null; G.paused = false; if ($('skillbar')) $('skillbar').style.visibility = ''; $('town').classList.remove('open'); hideTip(); hud(); }
// a grid of item cells; each gets its tooltip and click
/* 마을 격자: the bag and the stash drawn as real grids, and dragging between them (and onto the shop counter) */
let townDrag = null;
function moveItem(from, i, to, at = -1) {
  const it = from[i]; if (!it) return;
  const skip = from === to ? i : -1;
  const j = at >= 0 ? (gFitsAt(to, it, at, skip) ? at : -1) : gFit(to, it, skip);
  if (j < 0) { townMsg(at >= 0 ? '거기엔 들어가지 않아요.' : to === C.stash ? '창고에 들어갈 자리가 없어요.' : '가방에 들어갈 자리가 없어요.'); return; }
  from[i] = null; to[j] = it; saveDirty = true; sound('pick'); renderTown();
}
function dropZone(el, fn) {
  el.addEventListener('dragover', ev => { if (townDrag) { ev.preventDefault(); el.classList.add('over'); } });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', ev => { ev.preventDefault(); el.classList.remove('over'); const D = townDrag; townDrag = null; if (D) fn(D); });
}
function spaceGrid(list, where, onClick, onDrop) {
  const [W, H] = gridDims(list), CELL = 30, g = document.createElement('div');
  g.className = 'sgrid'; g.style.gridTemplateColumns = `repeat(${W}, ${CELL}px)`; g.style.gridTemplateRows = `repeat(${H}, ${CELL}px)`;
  const cov = gCover(list), cells = [];
  for (let i = 0; i < W * H; i++) { const el = document.createElement('div'); el.className = 'bcell'; el.style.gridColumn = (i % W) + 1; el.style.gridRow = ((i / W) | 0) + 1; g.appendChild(el); cells.push(el); }
  const hover = (at, it, ok) => {
    for (const c of cells) c.classList.remove('hv', 'ok', 'no');
    if (at < 0 || !it) return;
    const [w, h] = itemSize(it), x0 = at % W, y0 = (at / W) | 0;
    for (let y = y0; y < Math.min(H, y0 + h); y++) for (let x = x0; x < Math.min(W, x0 + w); x++) cells[y * W + x].classList.add('hv', ok ? 'ok' : 'no');
  };
  const cellAt = ev => { const r = g.getBoundingClientRect(), off = townDrag && townDrag.list === list ? townDrag.off : [0, 0]; const x = Math.floor((ev.clientX - r.left) / CELL) - off[0], y = Math.floor((ev.clientY - r.top) / CELL) - off[1]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
  list.forEach((it, i) => {
    if (!it) return;
    const [w, h] = itemSize(it), el = document.createElement('div');
    el.className = 'bitem';
    el.style.gridColumn = `${(i % W) + 1} / span ${w}`; el.style.gridRow = `${((i / W) | 0) + 1} / span ${h}`;
    el.innerHTML = `<img src="${iconURL(it.base)}" alt="" style="width:${Math.min(w, h) * 26}px;height:${Math.min(w, h) * 26}px">`;
    el.style.borderColor = itemCss(it);
    el.style.background = `color-mix(in srgb, ${itemCss(it)} 14%, #221a12)`;
    itemMarks(el, it, where);
    el.addEventListener('pointerenter', ev => { hoverItem = where === 'buy' ? null : it; showTip(it, ev, where); });
    el.addEventListener('pointermove', moveTip);
    el.addEventListener('pointerleave', () => { if (hoverItem === it) hoverItem = null; hideTip(); });
    el.addEventListener('click', () => { hideTip(); onClick(it, i); });
    el.draggable = true;
    el.addEventListener('dragstart', ev => { hideTip(); const r = el.getBoundingClientRect(); townDrag = { list, i, it, off: [Math.floor((ev.clientX - r.left) / CELL), Math.floor((ev.clientY - r.top) / CELL)] }; ev.dataTransfer.setData('text/plain', where); ev.dataTransfer.effectAllowed = 'move'; setTimeout(() => el.classList.add('lift'), 0); });
    el.addEventListener('dragend', () => { el.classList.remove('lift'); townDrag = null; hover(-1); });
    g.appendChild(el);
  });
  g.addEventListener('dragover', ev => { if (!townDrag) return; ev.preventDefault(); const at = cellAt(ev); hover(at, townDrag.it, at >= 0 && gFitsAt(list, townDrag.it, at, townDrag.list === list ? townDrag.i : -1)); });
  g.addEventListener('dragleave', ev => { if (!g.contains(ev.relatedTarget)) hover(-1); });
  g.addEventListener('drop', ev => {
    ev.preventDefault(); const D = townDrag; townDrag = null; hover(-1); if (!D) return;
    const at = cellAt(ev); if (at < 0) return;
    if (D.list === list) { if (at !== D.i) moveItem(list, D.i, list, at); }
    else if (onDrop) onDrop(D, at);
  });
  return g;
}
function itemGrid(list, where, onClick, cols = 8, drag) {
  const g = document.createElement('div');
  g.className = 'grid'; g.style.gridTemplateColumns = `repeat(${cols}, 46px)`;
  list.forEach((it, i) => {
    const el = document.createElement('div');
    el.className = 'cell' + (where === 'smith' || where === 'smitheq' ? (it && it === smithSel ? ' sel' : '') : '');
    el.innerHTML = cellHTML(it);
    if (it) {
      el.style.borderColor = itemCss(it);
      el.style.background = `color-mix(in srgb, ${itemCss(it)} 12%, #221f28)`;
      el.addEventListener('pointerenter', ev => showTip(it, ev, where));
      el.addEventListener('pointermove', moveTip);
      el.addEventListener('pointerleave', hideTip);
      el.addEventListener('click', () => { hideTip(); onClick(it, i); });
      if (drag) { el.draggable = true; el.addEventListener('dragstart', ev => { hideTip(); townDrag = { list, i, it, off: [0, 0] }; ev.dataTransfer.setData('text/plain', drag); }); el.addEventListener('dragend', () => { townDrag = null; }); }
    }
    g.appendChild(el);
  });
  return g;
}
function col(title, ...kids) {
  const d = document.createElement('div');
  d.innerHTML = `<h3>${title}</h3>`;
  for (const k of kids) if (k) d.appendChild(typeof k === 'string' ? Object.assign(document.createElement('div'), { innerHTML: k }) : k);
  return d;
}
function btn(label, fn, off) {
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = label; b.disabled = !!off;
  b.addEventListener('click', fn); return b;
}
function btnRow(...bs) { const d = document.createElement('div'); d.className = 'btns'; for (const b of bs) d.appendChild(b); return d; }
/* 수련장: pay gold to unlearn. 능력치 all at once, 스킬 one weapon at a time */
const statResetCost = () => 25 * C.level;
const skillResetCost = k => 40 * masteryLv(k);
function resetStats() {
  const used = (C.stats.str || 0) + (C.stats.dex || 0) + (C.stats.vit || 0) + (C.stats.wil || 0);
  if (!used) { townMsg('찍은 능력치가 없어요.'); return; }
  if (!pay(statResetCost())) return;
  C.statPoints += used; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 }; equipChanged(); saveDirty = true; sound('level');
  townMsg(`능력치 ${used}점을 돌려받았어요.`); renderTown();
}
function resetSkills(k) {
  const st = skillState(), mine = SKILL_LIST.filter(s => s.w === k), spent = mine.reduce((a, s) => a + rankOf(s.id), 0);
  if (!spent) { townMsg('찍은 스킬이 없어요.'); return; }
  if (!pay(skillResetCost(k))) return;
  for (const s of mine) { delete st.ranks[s.id]; G.cds[s.id] = 0; const hb = hotbar(), i = hb.indexOf(s.id); if (i >= 0) hb[i] = null; }
  st.picks[k] = {}; if (k === 'shield') st.cTier = null;
  skillBarKey = ''; equipChanged(); saveDirty = true; sound('level');
  townMsg(`${MASTERY_NAME[k]} 스킬 포인트 ${spent}점을 돌려받았어요.`); renderTown();
}
function renderTrainer(body) {
  const used = (C.stats.str || 0) + (C.stats.dex || 0) + (C.stats.vit || 0) + (C.stats.wil || 0);
  body.appendChild(col('능력치 다시 찍기', `<div class="hint">찍은 능력치를 모두 돌려받아요. 값은 캐릭터 레벨 × 25G예요.</div><div class="hint" style="margin:6px 0">힘 ${C.stats.str || 0} · 민첩 ${C.stats.dex || 0} · 활력 ${C.stats.vit || 0} · 의지 ${C.stats.wil || 0} · 남은 포인트 ${C.statPoints}</div>`,
    btnRow(btn(used ? `능력치 되돌리기 · ${statResetCost()}G` : '찍은 능력치가 없어요', resetStats, !used))));
  const rows = MASTERY_KINDS.map(k => {
    const spent = SKILL_LIST.filter(s => s.w === k).reduce((t, s) => t + rankOf(s.id), 0);
    const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin:5px 0;font-size: 12px; font-family: Galmuri11, sans-serif';
    row.innerHTML = `<span><b>${MASTERY_NAME[k]}</b> 숙련도 ${masteryLv(k)} · 쓴 포인트 ${spent}</span>`;
    row.appendChild(btn(spent ? `되돌리기 · ${skillResetCost(k)}G` : '없음', () => resetSkills(k), !spent));
    return row;
  });
  body.appendChild(col('스킬 다시 찍기', '<div class="hint">무기 하나의 스킬 랭크와 고른 스킬을 모두 돌려받아요. 값은 그 숙련도 × 40G예요.<br>같은 단계 안에서 고른 스킬만 바꾸는 건 지금처럼 전투가 끝나고 5초 뒤 무료예요.</div>', ...rows));
}
function pay(n) {
  if (C.gold < n) { sound('puff'); setStatus(`골드가 ${n - C.gold} 모자라요.`); townMsg(`골드가 ${n - C.gold} 모자라요.`); return false; }
  C.gold -= n; saveDirty = true; sound('coin'); return true;
}
let townNote = '';
function townMsg(t) { townNote = t; const el = $('townnote'); if (el) el.textContent = t; }
function renderTown() {
  const b = townOpen, box = $('townbox');
  if (!b) return;
  if (b.type === 'way') return renderWays(box);
  if (b.type === 'skills') return renderSkills(box);
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'thead';
  head.innerHTML = `<b style="color:${rgbCss(HOUSE[b.type].sign)}">${b.name}</b> <span>${b.npc}</span><i class="talk">“${b.talk || (b.talk = pickOne(NPC_TALK[b.type] || ['…']))}”</i><span class="money"><img src="${iconURL('gold')}" alt=""> ${C.gold} &nbsp;<img src="${iconURL('dust')}" alt=""> ${C.dust}</span><button type="button" id="tclose">닫기 (Esc)</button>`;
  box.appendChild(head);
  const body = document.createElement('div'); body.className = 'tbody';
  box.appendChild(body);
  const note = document.createElement('div'); note.id = 'townnote'; note.className = 'hint'; note.textContent = townNote;
  const sellAll = maxR => () => {
    let got = 0;
    C.bag.forEach((it, i) => { if (it && it.rarity <= maxR && !it.lock) { got += sellPrice(it); C.bag[i] = null; } });
    if (!got) return;
    C.gold += got; saveDirty = true; sound('coin'); townMsg(`팔아서 ${got}G를 받았어요.`); renderTown();
  };
  if (b.type === 'quest') { renderQuests(body); body.appendChild(note); $('tclose').addEventListener('click', closeTown); return; }
  if (b.type === 'trainer') { renderTrainer(body); body.appendChild(note); $('tclose').addEventListener('click', closeTown); return; }
  if (b.type === 'shop') {
    const missing = Math.max(0, 3 - C.potions) + Math.max(0, 3 - (C.mpots ?? 3)) * .6, pp = Math.ceil(missing * potionPrice());
    const buy = (i, at = -1) => {
      const it = G.stock[i], j = at >= 0 ? (gFitsAt(C.bag, it, at) ? at : -1) : bagFit(it);
      if (j < 0) { townMsg(at >= 0 ? '거기엔 들어가지 않아요.' : '가방에 들어갈 자리가 없어요.'); return; }
      if (!pay(buyPrice(it))) return;
      if (G.merchOpen) { C.ac = C.ac || {}; C.ac.merch = (C.ac.merch || 0) + 1; }
      C.bag[j] = it; G.stock[i] = null; townMsg(`샀다: ${BASES[it.base].name}`); renderTown();
    };
    const sell = i => { const it = C.bag[i]; if (it.lock) { townMsg('잠긴 장비는 팔 수 없어요 · L로 풀기'); sound('fail'); return; } C.gold += sellPrice(it); C.bag[i] = null; saveDirty = true; sound('coin'); townMsg(`팔았다: ${BASES[it.base].name} +${sellPrice(it)}G`); renderTown(); };
    const stockG = itemGrid(G.stock, 'buy', (it, i) => buy(i), 4, 'stock');
    if (b.merch) { const sp = scrollPrice(); body.appendChild(col('📜 강화 보호 주문서', `<div class="hint">+7부터 강화가 실패해도 단계가 내려가지 않게 지켜 줘요.<br>지금 ${C.scrolls || 0}장 있어요.</div>`, btnRow(btn(`한 장 사기 · ${sp}G`, () => { if (!pay(sp)) return; C.scrolls = (C.scrolls || 0) + 1; C.ac = C.ac || {}; C.ac.merch = (C.ac.merch || 0) + 1; sound('coin'); townMsg('보호 주문서를 샀어요.'); renderTown(); })))); }
    dropZone(stockG, D => { if (D.list === C.bag) sell(D.i); });
    body.appendChild(col('진열품', stockG, btnRow(btn(missing > 0 ? `물약 가득 채우기 · ${pp}G` : '물약이 가득 차 있어요', () => { if (pay(pp)) { C.potions = 3; C.mpots = 3; C.mpots = 3; townMsg('물약을 채웠어요.'); renderTown(); } }, missing <= 0)),
      '<div class="hint">진열품은 마을에 올 때마다 바뀌어요.<br>흔함·레어, 가끔 유니크까지만 팔아요.</div>'));
    body.appendChild(col('가방 · 클릭하거나 진열대로 끌면 팔기', spaceGrid(C.bag, 'sell', (it, i) => sell(i), (D, at) => { if (D.list === G.stock) buy(D.i, at); }), btnRow(btn('가방 정리', () => { sortGrid(C.bag); renderTown(); })),
      btnRow(btn('흔함 모두 팔기', sellAll(0)), btn('레어 이하 모두 팔기', sellAll(1))), note));
  } else if (b.type === 'smith') {
    const eqList = SLOTS.map(sl => C.equip[sl.id]).filter(Boolean);
    const bagList = C.bag.map(it => it || null);
    const pick = it => { smithSel = it; renderTown(); };
    body.appendChild(col('끼고 있는 장비', eqList.length ? itemGrid(eqList, 'smitheq', pick, 4) : '<div class="hint">옵션이 있는 장비가 없어요.</div>',
      '<h3 style="margin-top:12px">가방</h3>', itemGrid(bagList, 'smith', pick)));
    let card = '<div class="hint">장비를 고르세요.<br>· 강화: 가루와 골드로 +1씩 올려요 (최대 +15). 높을수록 잘 실패하고, +7부터는 실패하면 한 단계 내려가요.<br>· 옵션 변경: 레어 이상 장비의 옵션 하나만 골라 새 옵션으로 바꿔요.<br>· 모두 다시 뽑기: 옵션을 전부 새로 뽑아요.</div>';
    const it = smithSel, rows = [];
    if (it) {
      const r = rarOf(it), en = it.enh || 0;
      card = `<div class="tcard"><div class="name" style="color:${r.css}">${en ? `<span style="color:${ENH_CSS(en)}">+${en}</span> ` : ''}${BASES[it.base].name}</div><div class="sub">${r.name} · 아이템 레벨 ${it.ilvl}</div>` +
        (en >= ENH_MAX ? statLines(it).map(([k, v]) => `<div class="opt">${k} ${v}</div>`).join('') : it.opts.map(o => `<div class="opt" style="color:#8cc4ff">${fmtOption(o)}</div>`).join('')) + '</div>';   /* 수치는 아래 강화 표에서 지금 ▶ 다음으로 보여 줘요 */
      // 강화 창: 재료 + 장비 → 지금과 다음 단계 수치 비교 → 안내 한 줄 → 수수료 → 큰 강화 버튼
      if (en < ENH_MAX) {
        const [g, d] = enhCost(it), nx = { ...it, enh: en + 1 }, cur = statLines(it), nxt = statLines(nx), rate = Math.round(enhRate(en) * 100);
        const slot = (src, n, tag) => `<div style="position:relative;width:52px;height:52px;background:#14111a;border:2px solid #5a4a36;display:flex;align-items:center;justify-content:center"><img src="${src}" alt="" style="width:40px;height:40px;image-rendering:pixelated">${n != null ? `<span style="position:absolute;right:3px;bottom:1px;font-size: 12px; font-family: Galmuri11, sans-serif;color:#f4efe4">${n}</span>` : ''}${tag ? `<span style="position:absolute;right:3px;top:1px;font-size: 12px; font-family: Galmuri11, sans-serif;color:${ENH_CSS(en)}">${tag}</span>` : ''}</div>`;
        const row = (k, v0, v1) => `<div style="display:grid;grid-template-columns:1fr auto 18px auto;gap:4px;align-items:center;padding:3px 6px;border-top:1px solid #2c2530"><span style="color:#c8bca8">${k}</span><span style="text-align:right">${v0}</span><span style="text-align:center;color:#8a7a62">▶</span><span style="color:#8fe07a">${v1}</span></div>`;
        const diff = cur.map(([k, v], i) => nxt[i] && nxt[i][1] !== v ? row(k, v, nxt[i][1]) : '').join('');
        const risky = en >= 7, scroll = risky && enhProtect && (C.scrolls || 0) > 0;
        const warn = !risky ? '<span style="color:#8fe07a">안전 구간이에요. 실패해도 단계가 내려가지 않아요.</span>'
          : scroll ? '<span style="color:#9ad8ff">보호 주문서를 한 장 써요. 실패해도 단계가 그대로예요.</span>' : '<span style="color:#ff8a6a">안전 구간이 아니에요. 실패하면 한 단계 내려가요.</span>';
        rows.push(`<div style="background:#1a161e;border:2px solid #4a3c2c;margin-top:8px">
          <div style="text-align:center;padding:6px;border-bottom:2px solid #4a3c2c;color:#ffd24a">+${en} ${BASES[it.base].name} 강화</div>
          <div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:12px 0">${slot(iconURL('dust'), `${C.dust || 0}/${d}`)}<span style="font-size: 24px; font-family: Galmuri11, sans-serif;color:#c8bca8">+</span>${slot(iconURL(it.base), null, en ? '+' + en : '')}</div>
          ${row('강화 단계', '+' + en, '+' + (en + 1))}${diff}<div style="display:flex;justify-content:space-between;padding:3px 6px;border-top:1px solid #2c2530"><span style="color:#c8bca8">성공 확률</span><span style="color:${rate >= 70 ? '#8fe07a' : rate >= 40 ? '#ffd24a' : '#ff8a6a'}">${rate}%</span></div>
          <div style="text-align:center;padding:8px 4px;font-size: 12px; font-family: Galmuri11, sans-serif;border-top:1px solid #2c2530">${warn}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 10px;border-top:1px solid #2c2530"><span style="color:#c8bca8">수수료</span><span><img src="${iconURL('gold')}" alt="" style="width:14px;height:14px;vertical-align:-2px;image-rendering:pixelated"> ${g.toLocaleString()}</span></div>
        </div>`);
        const go = btn('강화 시작', () => enhance(it)); go.style.cssText += ';width:100%;padding:10px;font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif;margin-top:6px';
        if (C.gold < g || (C.dust || 0) < d) { go.disabled = true; go.textContent = C.gold < g ? '골드가 모자라요' : '강화 가루가 모자라요'; }
        rows.push(btnRow(go));
      } else rows.push('<div class="hint" style="color:#ff9a5a">최대 강화 (+15)</div>');
      rows.push(btnRow(btn(`📜 보호 주문서 ${C.scrolls || 0}장 · ${enhProtect ? '쓰기 켜짐' : '쓰기 꺼짐'}`, () => { enhProtect = !enhProtect; renderTown(); })));
      rows.push('<div class="hint" style="font-size: 12px; font-family: Galmuri11, sans-serif">보호 주문서: +7부터 강화할 때 한 장 써서, 실패해도 단계가 내려가지 않아요. 보스·저주받은 상자·보물 고블린에서 얻고 떠돌이 상인이 팔아요.</div>');
      if (it.rarity >= 1 && it.opts.length) {
        const price = optChangePrice(it);
        it.opts.forEach((o, k) => rows.push(btnRow(btn(`바꾸기 · ${price}G · 가루 2 — ${fmtOption(o)}`, () => changeOption(it, k)))));
        rows.push(btnRow(btn(`모두 다시 뽑기 · ${rerollPrice(it)}G`, () => {
          if (!pay(rerollPrice(it))) return;
          it.opts = rollOptions(BASES[it.base], it.rarity);
          sound('rare'); townMsg('망치 소리와 함께 옵션이 바뀌었어요.'); smithChanged(it); renderTown();
        })));
      }
    }
    const c2 = col('강화 · 옵션 변경', card, ...rows, note);
    c2.style.minWidth = '300px';
    body.appendChild(c2);
  } else if (b.type === 'luck') {
    const odds = RARITY.map((r, i) => (LUCK_WEIGHTS[i] ? `<span style="color:${r.css}">${r.name} ${LUCK_WEIGHTS[i]}%</span>` : '')).filter(Boolean).join(' · ');
    const buttons = LUCK_KINDS.map(([kind, name]) => btn(`${name} · ${LUCK_PRICE}G`, () => {
      if (bagFit({ base: 'wpn_2h_001' }) < 0) { townMsg('가방에 큰 물건이 들어갈 자리가 없어요.'); return; }
      if (!pay(LUCK_PRICE)) return;
      const ids = dropBases(C.ferry ? 1 : 0).concat(C.ferry ? dropBases(0) : []).filter((id, i, a) => a.indexOf(id) === i).filter(id => { const b = BASES[id]; return kind === 'any' || (kind === 'weapon' ? isWeapon(b) : kind === 'acc' ? isAcc(b) : !isWeapon(b) && !isAcc(b)); });
      const it = maybeSet(makeItem(ids[Math.floor(Math.random() * ids.length)], pickWeighted(LUCK_WEIGHTS), Math.max(1, C.level + 1)));
      bagPut(it); luckResult = it; saveDirty = true;
      sound(it.rarity >= 3 ? 'level' : 'rare');
      townMsg(it.rarity >= 3 ? '와! 상자에서 빛이 터져 나왔어요.' : '가방에 넣었어요.');
      renderTown();
    }));
    let res = '<div class="hint">무엇이 나올지는 열어 봐야 알아요.<br>아이템 레벨은 내 레벨 +1.</div>';
    if (luckResult) {
      const it = luckResult, r = rarOf(it);
      res = `<div class="tcard reveal" style="border-color:${r.css}"><img src="${iconURL(it.base)}" alt="" style="width:48px;height:48px;image-rendering:pixelated;float:right">` +
        `<div class="name" style="color:${r.css}">${BASES[it.base].name}</div><div class="sub">${r.name} ${BASES[it.base].type}</div>` +
        it.opts.map(o => `<div class="opt">${fmtOption(o)}</div>`).join('') + '</div>';
    }
    const c1 = col('운수 상자', `<div class="hint">흔함은 나오지 않아요.<br>${odds}</div>`, btnRow(...buttons), note);
    const c2 = col('방금 연 상자', res);
    c2.style.minWidth = '250px';
    body.appendChild(c1); body.appendChild(c2);
  } else if (b.type === 'stash') {
    body.appendChild(col(`가방 <span class="cnt">${bagCover().filter(v => v >= 0).length}/${BAG_W * BAG_H}칸</span>`, spaceGrid(C.bag, 'stashbag', (it, i) => moveItem(C.bag, i, C.stash), (D, at) => moveItem(D.list, D.i, C.bag, at)), btnRow(btn('가방 정리', () => { sortGrid(C.bag); renderTown(); })), '<div class="hint">클릭하거나 창고로 끌면 맡겨요.</div>'));
    const tabs = btnRow(...[0, 1, 2].map(t => { const b = btn(`창고 ${t + 1}`, () => { C.stashTab = t; C.stash = C.stashTabs[t]; renderTown(); }); if ((C.stashTab || 0) === t) b.classList.add('on'); return b; }));
    body.appendChild(col(`창고 <span class="cnt">${gCover(C.stash).filter(v => v >= 0).length}/${STASH_W * STASH_H}칸</span>`, tabs, spaceGrid(C.stash, 'stash', (it, i) => moveItem(C.stash, i, C.bag), (D, at) => moveItem(D.list, D.i, C.stash, at)), btnRow(btn('창고 정리', () => { sortGrid(C.stash); renderTown(); })), '<div class="hint">창고는 숲에 나가도 그대로 남아요.</div>', note));
  }
  $('tclose').addEventListener('click', closeTown);
  hud();
}
$('town').addEventListener('pointerdown', ev => { if (ev.target === $('town')) closeTown(); });

/* ---------- input ---------- */
function toCanvas(e) {
  const r = canvas.getBoundingClientRect(), s = Math.max(r.width / VW, r.height / VH);
  return { x: (e.clientX - r.left - (r.width - VW * s) / 2) / s, y: (e.clientY - r.top - (r.height - VH * s) / 2) / s };
}
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; G.mouse = toCanvas(e); });   // 터치는 조준점이 아니다
canvas.addEventListener('pointerdown', e => {
  ensureAudio(); canvas.focus({ preventScroll: true });
  G.mouse = toCanvas(e);
  if (G.over) return;   // the death screen's buttons decide
  if (e.button === 2) { G.keys.add('rmb'); G.castKey = 'rmb'; useSlot('h0'); }
  else if (holdable() && !G.paused && G.player && !(G.player.roll > 0) && !G.player.chan) G.player.hold = { t: 0 };
  else attack();
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
/* 커서: 화살표 머리에 칼자루를 단 도트 칼 (16x16을 2배로). 끝(1,1)이 가리키는 점 */
(function makeCursor() {
  const ROWS = [
    '.kkkkkkk........',
    'kwwwwwwwk.......',
    'kwssssdk........',
    'kwsssdk.........',
    'kwssdkk.........',
    'kwsdkwdk........',
    'kwdkkswdk....k..',
    'kwk..kswdk..kGk.',
    '.k....kswdkkgGk.',
    '.......kswdgGk..',
    '........ksrgk...',
    '........kgGkk...',
    '.......kgGklLkk.',
    '......kGkk.klgGk',
    '.......k....kgGk',
    '.............kk.',
  ];
  const PAL = { k: '#120a04', w: '#fbf4e2', s: '#c8ceda', d: '#788092', g: '#e8b84a', G: '#8a5a1c', r: '#d8302a', l: '#8a5030', L: '#4a2812' };
  const art = document.createElement('canvas'); art.width = art.height = 16;
  const a = art.getContext('2d');
  ROWS.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { a.fillStyle = PAL[ch]; a.fillRect(x, y, 1, 1); } }));
  const at = k => { const c = document.createElement('canvas'); c.width = c.height = 16 * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(art, 0, 0, 16 * k, 16 * k); return c.toDataURL(); };
  const u1 = at(2), u2 = at(4), sel = 'html, body, canvas#c, #stage, button, .cell, .slot, .bitem, .sk';
  const st = document.createElement('style');
  st.textContent = `${sel} { cursor: url(${u1}) 2 2, crosshair !important; cursor: image-set(url(${u1}) 1x, url(${u2}) 2x) 2 2, crosshair !important; }`;
  document.head.appendChild(st);
})();
if ($('keybar')) for (const b of $('keybar').querySelectorAll('[data-key]')) b.addEventListener('click', () => ({ r: useUlt, c: useShieldSkill, t: useRelic, z: swapWeapons })[b.dataset.key]());
if ($('potH')) {
  $('potH').querySelector('img').src = iconURL('potion'); $('potM').querySelector('img').src = iconURL('potion');
  $('potH').addEventListener('click', () => drinkPotion()); $('potM').addEventListener('click', () => drinkMana());
}
/* 설정: 음악·효과음 크기 */
function setVolumes() {
  try { localStorage.setItem('dc_musvol', musVol); localStorage.setItem('dc_sfxvol', sfxVol); } catch (e) {}
  if (BUS) { BUS.sfx.gain.setTargetAtTime(.9 * sfxVol, audio.currentTime, .05); BUS.mus.gain.setTargetAtTime(musicOn ? volOf().mus : 0, audio.currentTime, .05); BUS.amb.gain.setTargetAtTime(musicOn ? volOf().amb : 0, audio.currentTime, .05); }
}
if ($('volmus')) {
  $('volmus').value = Math.round(musVol * 100); $('volsfx').value = Math.round(sfxVol * 100);
  $('volmus').addEventListener('input', e => { ensureAudio(); musVol = e.target.value / 100; setVolumes(); });
  $('volsfx').addEventListener('input', e => { ensureAudio(); sfxVol = e.target.value / 100; setVolumes(); });
  $('volsfx').addEventListener('change', () => sound('coin'));
}
/* 설정: 몬스터 이름표 켜기/끄기 (저장됨) */
let mobLabels = true; try { mobLabels = localStorage.getItem('dc_moblbl') !== '0'; } catch (e) {}
function setMobLabels(on) { mobLabels = on; try { localStorage.setItem('dc_moblbl', on ? '1' : '0'); } catch (e) {} setTimeout(() => { if ($('petbtn') && C) $('petbtn').textContent = petLabel(); }, 0);
if ($('lblbtn')) $('lblbtn').textContent = '몬스터 이름표: ' + (on ? '켜짐' : '꺼짐'); toast('몬스터 이름표 ' + (on ? '켜짐' : '꺼짐')); }
if ($('lblbtn')) $('lblbtn').textContent = '몬스터 이름표: ' + (mobLabels ? '켜짐' : '꺼짐');
/* 메뉴: every shortcut also as a button */
// 전체화면: the whole page goes fullscreen (the HUD with it). Inside an embedded frame that forbids it, open the game on its own page instead
const GAME_URL = 'https://nameofmin-net.github.io/dither-crawl/';
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (fsOn()) { const ex = d.exitFullscreen || d.webkitExitFullscreen; if (ex) ex.call(d); return; }
  const req = el.requestFullscreen || el.webkitRequestFullscreen, framed = window.top !== window;
  const blocked = () => {
    if (framed) { try { save(); } catch (e) {} window.open(GAME_URL, '_blank', 'noopener'); toast('이 창 안에서는 전체화면이 막혀 있어요<small>게임을 새 탭에서 열었어요 · 거기서 다시 눌러 주세요 (새 탭의 저장은 따로예요)</small>', 6); }
    else toast('이 브라우저는 전체화면을 지원하지 않아요<small>브라우저 메뉴의 전체화면(F11)을 써 주세요</small>', 4);
  };
  if (!req || (d.fullscreenEnabled === false && !d.webkitFullscreenEnabled)) return blocked();
  try { const r = req.call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(blocked); } catch (e) { blocked(); }
}
const fsLabel = () => { const b = $('fullbtn'); if (b) b.innerHTML = (fsOn() ? '전체화면 끄기' : '전체화면') + ' <kbd>Alt+Enter</kbd>'; };
document.addEventListener('fullscreenchange', fsLabel); document.addEventListener('webkitfullscreenchange', fsLabel);
function toggleMenu(open = !$('menu').classList.contains('open')) { $('menu').classList.toggle('open', open); G.paused = open || invOpen || statsOpen || !!townOpen; if (open) G.keys.clear(); }
if ($('menu')) {
  $('menubtn').addEventListener('click', () => toggleMenu());
  if ($('achclose')) { $('achclose').addEventListener('click', () => toggleAch(false)); $('achdlg').addEventListener('click', ev => { if (ev.target.id === 'achdlg') toggleAch(false); }); }
  $('menuclose').addEventListener('click', () => toggleMenu(false));
  $('menu').addEventListener('click', ev => { if (ev.target.id === 'menu') toggleMenu(false); });

  for (const b of $('menu').querySelectorAll('button[data-k],button[data-act]')) b.addEventListener('click', () => {
    toggleMenu(false);
    if (b.dataset.act === 'ach') { toggleAch(true); return; }
    if (b.dataset.act === 'labels') { setMobLabels(!mobLabels); return; }
    if (b.dataset.act === 'loot') { setLootF(lootF + 1); return; }
    if (b.dataset.act === 'pet') { cyclePet(); return; }
    if (b.dataset.act === 'full') { toggleFullscreen(); return; }
    if (b.dataset.act === 'title') { try { save(); } catch (e) {} location.reload(); return; }   // 메인 메뉴로: 저장 후 타이틀 화면
    if (b.dataset.act) { $(b.dataset.act === 'music' ? 'musicbtn' : 'mute').click(); return; }
    dispatchEvent(new KeyboardEvent('keydown', { key: b.dataset.k }));
  });
}
// 한글 입력 상태: 글자 키가 'ㅈ'이나 'Process'(IME)로 들어온다. 그럴 때는 자판 위치(e.code)로 읽는다 — 한영키를 안 눌러도 WASD·단축키가 먹게
function keyOf(e) {
  const key = e.key || '', c = e.code || '';
  if (/^[\x20-\x7e]$/.test(key)) return key.toLowerCase();
  if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
  if (/^(Digit|Numpad)[0-9]$/.test(c)) return c.slice(-1);
  return key.toLowerCase();
}
addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.altKey) { e.preventDefault(); if (!e.repeat) toggleFullscreen(); return; }
  if ($('bigdoll') && $('bigdoll').classList.contains('open')) { if (e.key === 'Escape' || keyOf(e) === 'i') closeBigDoll(); e.preventDefault(); return; }
  ensureAudio();
  if (window.titleOpen) { if (e.key === 'Enter' && $('creator').classList.contains('open')) $('cstart').click(); return; }
  if (e.target && e.target.matches && e.target.matches('input:not([type]), input[type=text], textarea')) return;   // 글자를 치는 칸에서는 게임 조작 안 함
  const k = keyOf(e);
  if (hoverSkill && townOpen && townOpen.type === 'skills' && HOT_KEYS.includes(k)) {
    e.preventDefault(); if (e.repeat) return;
    const id = hoverSkill; hotPlace(id, HOT_KEYS.indexOf(k)); skillBarKey = ''; sound('equip'); setStatus(`${SKILLS[id].name} → ${k}번`, 1.2); updateSkillBar(); renderTown(); return;
  }
  if ((e.ctrlKey || e.metaKey) && k === 'z' && lastSalv && invOpen) { e.preventDefault(); undoSalvage(); return; }
  if (k === 'l' && hoverItem && (invOpen || townOpen) && !e.repeat) { e.preventDefault(); toggleLock(hoverItem); hoverItem = null; return; }
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (G.bossIntro) { if (['escape', ' ', 'enter'].includes(k)) bossIntroEnd(); return; }
  if (G.scene) { if (k === 'escape') sceneEnd(); else if ([' ', 'enter', 'f', 'j'].includes(k)) sceneNext(); return; }
  if ($('achdlg') && $('achdlg').classList.contains('open')) { if (k === 'escape' || k === 'y') toggleAch(false); return; }
  // 스킬 창: U를 다시 누르면 닫히고, 다른 창(가방·능력치·메뉴·업적) 키를 누르면 스킬 창을 닫고 그 창을 연다
  if (townOpen && townOpen.type === 'skills' && ['u', 'i', 'tab', 'p', 'm', 'y'].includes(k)) { closeTown(); if (k === 'u') return; }
  if (k === 'y' && !townOpen && !G.over) { toggleAch(true); return; }
  if ($('menu') && $('menu').classList.contains('open')) { if (k === 'escape' || k === 'm') toggleMenu(false); return; }
  if (k === 'm' && !townOpen && !invOpen && !statsOpen) return toggleMenu(true);
  if (k === 'i' || k === 'tab') return toggleInv();
  if (k === 'p' && !townOpen) return toggleStats();
  if (townOpen) { if (k === 'escape' || k === 'f') closeTown(); return; }
  if (k === 'escape' && (invOpen || statsOpen)) { toggleInv(false); toggleStats(false); return; }
  if (k === 'u' && (invOpen || statsOpen)) { toggleInv(false); toggleStats(false); }   // 가방·능력치를 열어 둔 채 U: 그 창을 닫고 스킬 창
  if (invOpen || statsOpen) return;
  if (k === 'r' && G.over) return;
  if (k === 'u') return openTown({ type: 'skills' });
  if (k === 'j') attack();
  else if (k === ' ' || k === 'shift' || k === 'k') roll();
  else if (k === '1') drinkPotion();
  else if (k === 'q') drinkMana();
  else if (k === 'r') { G.castKey = 'r'; useUlt(); }
  else if (k === 'c') { G.castKey = 'c'; useShieldSkill(); }
  else if (k === 't') useRelic();
  else if (k === 'g') setLootF(lootF + 1);
  else if (k === 'z') swapWeapons();
  else if (k === 'f') { const n = nearNpc(), c = nearChest(); if (n) openTown(n); else if (c && !G.over) openChest(c); else if (nearCurse() && !G.over) openCurse(G.curse); else if (nearMerch() && !G.over) openMerch(G.merch); else if (nearFerry()) useFerry(); else if (nearPortal()) usePortal(); else if (nearWay()) openTown({ type: 'way' }); else if (!MAP.town && nearLantern() >= 0 && !G.drops.some(d => Math.hypot(d.x - G.player.x, d.y - G.player.y) < 2)) useLantern(); else pickNearest(); }
  else if (HOT_KEYS.includes(k)) { if (e.repeat) return; G.castKey = k; useSlot('h' + HOT_KEYS.indexOf(k)); }
  G.keys.add(k);
});
addEventListener('keyup', e => G.keys.delete(keyOf(e)));
addEventListener('pointerup', e => { if (e.button === 2) G.keys.delete('rmb'); else if (e.button === 0 && G.player && G.player.hold) holdRelease(); if (e.pointerType === 'touch') G.mouse = null; });
addEventListener('blur', () => G.keys.clear());

/* ---------- sound: CC0 samples layered over the old synth, region music, ambience ---------- */
// Samples (Kenney, OpenGameArt, sfx-kit, Beatscribe; all CC0, see audio/CREDITS.md) are fetched on the first click or key.
// Until a sample has loaded, or if it fails, the synth below plays alone, so the game never goes silent.
let audio = null, muted = false, musicOn = true, BUS = null;
try { muted = localStorage.getItem('dc_mute') === '1'; musicOn = localStorage.getItem('dc_music') !== '0'; } catch (e) {}
const AUDIO_BASE = window.AUDIO_BASE || 'audio/', MUS_BASE = .38, AMB_BASE = .35;
const volOf = () => ({ mus: MUS_BASE * musVol, amb: AMB_BASE * musVol });   // music sits under the hits: tracks are levelled to -16 LUFS, ambience to -24
function ensureAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = new AC();
  const master = audio.createGain(); master.gain.value = muted ? 0 : 1; master.connect(audio.destination);
  const comp = audio.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .15;
  const sfx = audio.createGain(); sfx.gain.value = .9 * sfxVol; sfx.connect(comp).connect(master);
  const synth = audio.createGain(); synth.gain.value = 1; synth.connect(sfx);
  const mus = audio.createGain(); mus.gain.value = musicOn ? volOf().mus : 0; mus.connect(master);
  const amb = audio.createGain(); amb.gain.value = musicOn ? volOf().amb : 0; amb.connect(master);
  BUS = { master, sfx, synth, mus, amb };
  loadSamples();
}
const SOUNDS = {
  swish: [900, 300, .09, .05, 'triangle'], bow: [520, 900, .1, .05, 'triangle'], hit: [220, 90, .08, .22, 'square'], crit: [520, 120, .14, .22, 'square'],
  pop: [180, 40, .18, .25, 'sawtooth'], hurt: [140, 60, .2, .3, 'sawtooth'], roll: [260, 140, .12, .06, 'triangle'],
  growl: [90, 130, .3, .08, 'sawtooth'], thud: [120, 50, .1, .18, 'sine'], block: [700, 500, .08, .12, 'square'],
  coin: [1200, 1800, .06, .06, 'square'], pick: [500, 700, .06, .06, 'triangle'], rare: [600, 1300, .22, .08, 'triangle'],
  drop: [900, 1400, .12, .05, 'sine'], equip: [300, 260, .08, .1, 'square'], salvage: [400, 120, .15, .1, 'sawtooth'],
  potion: [300, 600, .25, .08, 'sine'], level: [400, 1200, .5, .1, 'triangle'], puff: [200, 120, .2, .06, 'sawtooth'],
  splat: [160, 60, .15, .12, 'sawtooth'], groggy: [800, 200, .4, .12, 'square'],
  draw: [180, 260, .12, .03, 'triangle'], heavy: [500, 120, .16, .07, 'triangle'],
  croak: [110, 70, .22, .12, 'square'], hum: [300, 620, .3, .04, 'sine'], orb: [700, 380, .2, .05, 'sine'], oar: [200, 140, .3, .08, 'triangle'],
};
// a sound is one or more layers: [from Hz, to Hz, seconds, volume, wave, delay]. 'noise' layers sweep a band-pass
// filter through white noise instead (thumps, scrapes, whooshes). Every play is nudged ±5% in pitch so repeats don't drone.
const SOUNDS2 = {
  // 지형·기믹 전용 (모두 직접 합성)
  drip: [[1900, 620, .09, .11, 'sine'], [2900, 1500, .04, .04, 'sine', .008], [1700, 600, .09, .035, 'sine', .21], [1600, 560, .09, .015, 'sine', .43]],   // 똑: a plink and two echoes off the walls
  wall_slam: [[110, 34, .26, .38, 'sine'], [700, 180, .2, .26, 'noise'], [2400, 900, .08, .1, 'noise', .02], [60, 40, .3, .16, 'square', .03]],
  lava_hiss: [[5000, 2500, .35, .07, 'noise'], [180, 120, .3, .05, 'sawtooth']],
  trap_warn: [[1200, 1200, .03, .05, 'square'], [1200, 1200, .03, .05, 'square', .09], [1200, 1200, .03, .05, 'square', .18]],
  trap_spike: [[3200, 1600, .06, .16, 'noise'], [900, 1400, .07, .1, 'square'], [1900, 2600, .12, .05, 'triangle', .02]],
  rock_fall: [[90, 30, .4, .34, 'sine'], [500, 120, .35, .24, 'noise'], [1600, 500, .15, .08, 'noise', .05]],
  thunder: [[6000, 1200, .08, .26, 'noise'], [140, 40, .6, .3, 'sawtooth', .02], [800, 200, .5, .14, 'noise', .05]],
  rift_warp: [[300, 1800, .22, .1, 'sine'], [2400, 600, .22, .06, 'triangle', .05], [3000, 7000, .3, .04, 'noise', .08]],
  shard_fly: [[880, 1760, .5, .05, 'sine'], [1320, 2640, .5, .03, 'triangle', .1]],
  shard_chime: [[1568, 1568, 1.1, .045, 'sine'], [2349, 2349, .8, .025, 'sine', .07], [3136, 3136, .6, .015, 'sine', .15]],
  beacon_flare: [[90, 60, .7, .28, 'sine'], [2000, 300, .6, .14, 'noise'], [523, 523, .4, .07, 'triangle', .05], [784, 784, .4, .07, 'triangle', .12], [1047, 1047, .7, .08, 'triangle', .2]],
  sig_warn: [[220, 330, .35, .1, 'sawtooth'], [440, 660, .35, .05, 'square', .05]],
  sig_boom: [[70, 30, .5, .36, 'sine'], [1400, 200, .4, .24, 'noise'], [180, 90, .3, .12, 'square', .02]],
  squelch: [[300, 120, .1, .08, 'sine'], [900, 400, .08, .05, 'noise']],
  quest_done: [[659, 659, .1, .07, 'triangle'], [880, 880, .1, .07, 'triangle', .08], [1319, 1319, .35, .08, 'triangle', .16]],
  fling: [[600, 2200, .16, .08, 'noise'], [200, 400, .1, .06, 'triangle']],
  hit_slash: [[4200, 1400, .08, .16, 'noise'], [260, 90, .07, .13, 'square']],
  hit_smash: [[150, 42, .18, .34, 'sine'], [900, 260, .13, .2, 'noise'], [90, 60, .1, .1, 'square']],
  hit_stab: [[760, 210, .05, .12, 'square'], [5200, 2600, .045, .1, 'noise']],
  hit_shoot: [[420, 150, .06, .14, 'triangle'], [2600, 1100, .05, .12, 'noise']],
  hit_fist: [[200, 80, .07, .2, 'sine'], [1400, 500, .05, .1, 'noise']],
  crit: [[3000, 900, .1, .2, 'noise'], [520, 110, .14, .2, 'square'], [1500, 1900, .16, .05, 'triangle', .02], [2250, 2250, .28, .035, 'sine', .03]],
  shell: [[1900, 1600, .06, .08, 'square'], [2500, 2400, .12, .045, 'triangle', .015], [3000, 1800, .05, .06, 'noise']],
  kill: [[1300, 180, .24, .2, 'noise'], [320, 70, .2, .2, 'sine']],
  kill_big: [[900, 120, .4, .28, 'noise'], [200, 40, .38, .32, 'sine'], [660, 990, .2, .05, 'triangle', .08]],
  hurt: [[150, 55, .2, .28, 'sawtooth'], [1800, 400, .14, .2, 'noise']],
  roll: [[500, 1900, .16, .09, 'noise'], [200, 120, .1, .06, 'sine', .14]],
  swish: [[2400, 700, .11, .08, 'noise'], [900, 300, .09, .03, 'triangle']],
  jab: [[1800, 500, .07, .09, 'noise'], [300, 160, .06, .08, 'square']],
  coin: [[1320, 1320, .05, .05, 'square'], [1760, 1760, .09, .05, 'square', .05]],
  level: [[523, 523, .14, .09, 'triangle'], [659, 659, .14, .09, 'triangle', .09], [784, 784, .14, .09, 'triangle', .18], [1047, 1047, .45, .1, 'triangle', .27], [2093, 2093, .4, .03, 'sine', .27], [3000, 6000, .5, .05, 'noise', .27]],
  drop1: [[900, 1400, .12, .05, 'sine']],
  drop2: [[880, 880, .1, .05, 'triangle'], [1320, 1320, .18, .05, 'triangle', .07]],
  drop3: [[784, 784, .1, .06, 'triangle'], [1175, 1175, .1, .06, 'triangle', .07], [1568, 1568, .25, .06, 'triangle', .14]],
  drop4: [[659, 659, .1, .07, 'triangle'], [988, 988, .1, .07, 'triangle', .07], [1319, 1319, .1, .07, 'triangle', .14], [1976, 1976, .45, .07, 'sine', .21], [4000, 8000, .5, .04, 'noise', .21]],
  drop5: [[523, 523, .12, .08, 'square'], [784, 784, .12, .07, 'square', .08], [1047, 1047, .12, .07, 'square', .16], [1568, 1568, .12, .07, 'triangle', .24], [2093, 2093, .6, .07, 'sine', .32], [3000, 9000, .7, .05, 'noise', .32]],
};
// sample layers per sound: [file names (one is picked at random), volume, delay]. syn = how much of the old synth stays
// underneath (the synth gives the pixel-plays snap; the sample gives body). rate = random playback-rate range.
const STEPS = ['step0', 'step1', 'step2', 'step3', 'step4', 'step5', 'step6', 'step7', 'step8', 'step9'];
const SFX = {
  hit_slash: { L: [[['slash1', 'slash2'], .5], [['imp_lh', 'imp_mf'], .45]], syn: .45 },
  hit_smash: { L: [[['imp_hh', 'imp_hf'], .75], [['deep1'], .25]], syn: .5 },
  hit_stab: { L: [[['imp_lh'], .55], [['slash2'], .25]], syn: .4 },
  hit_shoot: { L: [[['imp_lf', 'imp_lh'], .5]], syn: .4 },
  hit_fist: { L: [[['imp_mf', 'imp_ms'], .6]], syn: .4 },
  crit: { L: [[['imp_hh'], .75], [['shimmer'], .3, .02]], syn: .5 },
  shell: { L: [[['clang1', 'clang2', 'clang3'], .45], [['pot'], .22]], syn: .3 },
  block: { L: [[['clang1', 'clang2', 'clang3'], .55]], syn: .25 },
  kill: { L: [[['wet1', 'wet2'], .45], [['pop1', 'pop2'], .35, .03]], syn: .35 },
  kill_big: { L: [[['deep1'], .6], [['boom'], .45], [['pop1'], .4, .04]], syn: .35 },
  hurt: { L: [[['imp_ms'], .6], [['cloth1'], .3]], syn: .5 },
  roll: { L: [[['cloth1', 'cloth2'], .45], [['whoosh_s'], .3]], syn: .2 },
  swish: { L: [[['dswing1', 'dswing2', 'dswing3'], .45]], syn: .25 },
  jab: { L: [[['swish_s', 'swish_m'], .35]], syn: .3 },
  heavy: { L: [[['aswing1', 'aswing2'], .5]], syn: .2 },
  bow: { L: [[['bow1', 'bow2'], .6]], syn: .2 },
  draw: { L: [[['draw'], .35]], syn: .1 },
  coin: { L: [[['coins1', 'coins2'], .45]], syn: .4 },
  pick: { L: [[['cloth2'], .4], [['bubble'], .3]], syn: .3 },
  drop1: { L: [[['coindrop'], .35]], syn: .6 },
  drop2: { L: [[['coindrop'], .35], [['bubble'], .3, .05]], syn: .7 },
  drop3: { L: [[['coindrop'], .35], [['sparkle'], .3, .06]], syn: .7 },
  drop4: { L: [[['sparkle'], .45], [['coindrop'], .35]], syn: .6 },
  drop5: { L: [[['treasure'], .5], [['sparkle'], .35]], syn: .2, duck: 2.4 },
  rare: { L: [[['sparkle'], .4]], syn: .4 },
  level: { L: [[['flourish'], .5], [['shimmer'], .3, .1]], syn: .5 },
  equip: { L: [[['knife1', 'belt'], .45]], syn: .2 },
  salvage: { L: [[['latch'], .45], [['pot'], .2]], syn: .3 },
  potion: { L: [[['cure'], .55]], syn: .2 },
  growl: { L: [[['growl'], .4]], syn: .3, rate: [.75, 1.25] },
  puff: { L: [[['poof'], .4]], syn: .3 },
  thud: { L: [[['imp_df', 'imp_ds'], .55]], syn: .4 },
  groggy: { L: [[['faller'], .4], [['imp_hf'], .4]], syn: .4 },
  hum: { L: [[['shim_soft'], .3]], syn: .4 },
  splat: { L: [[['slime'], .35], [['wet1'], .25]], syn: .4 },
  orb: { L: [[['shield'], .3]], syn: .5 },
  step: { L: [[STEPS, .1]], syn: 0, lp: 1500, rate: [.85, 1.1] },
  step_wet: { L: [[STEPS, .08], [['slime'], .06]], syn: 0, lp: 1100, rate: [.8, 1] },
  gate: { L: [[['door'], .35]], syn: 0 },
  boss_in: { L: [[['boss_in'], .55]], syn: 0, rate: [1, 1], duck: 4 },
  victory: { L: [[['victory'], .55]], syn: 0, rate: [1, 1], duck: 5 },
  fail: { L: [[['fail'], .5]], syn: 0, rate: [1, 1], duck: 2 },
  // 스킬 소리 (tools/sfxgen.py로 직접 합성): each skill family has its own voice
  sk_whoosh: { L: [[['sk_whoosh'], .5], [['aswing1', 'aswing2'], .25]], syn: 0 },
  sk_whirl: { L: [[['sk_whirl'], .5], [['whoosh_m'], .2]], syn: 0, rate: [.9, 1.12] },
  sk_fire: { L: [[['sk_fire'], .5]], syn: 0 },
  sk_ice: { L: [[['sk_ice'], .45]], syn: 0 },
  sk_thunder: { L: [[['sk_thunder'], .6]], syn: 0, rate: [.92, 1.05] },
  sk_zap: { L: [[['sk_zap'], .35]], syn: 0, rate: [.85, 1.2] },
  sk_dark: { L: [[['sk_dark'], .55]], syn: 0 },
  sk_holy: { L: [[['sk_holy'], .4], [['shimmer'], .2, .05]], syn: 0, rate: [.98, 1.02] },
  sk_earth: { L: [[['sk_earth'], .6], [['slam'], .3]], syn: 0 },
  sk_charge: { L: [[['sk_charge'], .35]], syn: 0, rate: [.97, 1.03] },
  sk_beam: { L: [[['sk_beam'], .25]], syn: 0, rate: [.98, 1.02] },
  sk_beam_on: { L: [[['sk_beam_on'], .4], [['riser'], .2]], syn: 0 },
  sk_blink: { L: [[['sk_blink'], .4], [['poof'], .2]], syn: 0 },
  sk_shield: { L: [[['sk_shield'], .4], [['clang_h'], .25]], syn: 0 },
  sk_volley: { L: [[['bow1', 'bow2'], .4], [['sk_volley'], .4, .03]], syn: 0 },
  sk_fall: { L: [[['sk_fall'], .45]], syn: 0, rate: [1, 1] },
  sk_ward: { L: [[['sk_ward'], .35], [['shim_soft'], .2]], syn: 0 },
  sk_curse: { L: [[['sk_curse'], .4]], syn: 0 },
  sk_throw: { L: [[['sk_throw'], .45]], syn: 0, rate: [.9, 1.15] },
  sk_cry: { L: [[['sk_cry'], .5], [['growl'], .25]], syn: 0, rate: [.92, 1.05] },
  sk_smoke: { L: [[['sk_smoke'], .45], [['poof'], .3]], syn: 0 },
  sk_tick: { L: [[['sk_tick'], .3]], syn: 0, rate: [.85, 1.25] },
  // 기본 공격과 똑같이 들리던 스킬들의 목소리 (12/1): 있는 샘플을 겹쳐 만든 소리. 크기는 SND_LUFS(ffmpeg ebur128로 잼)
  sk_swing: { L: [[['sk_whoosh'], .4], [['dswing1', 'dswing2', 'dswing3'], .3]], syn: 0, rate: [1.05, 1.15] },   // 스킬로 휘두를 때 (평타는 swish)
  sk_swing_h: { L: [[['sk_whoosh'], .45], [['aswing1', 'aswing2'], .35]], syn: 0, rate: [.8, .9] },
  sk_stab: { L: [[['swish_m'], .35], [['sk_whoosh'], .3], [['shimmer'], .12, .03]], syn: 0, rate: [1.2, 1.3] },   // 날카롭게 '쉭-챙'
  sk_sweep: { L: [[['whoosh_m'], .4], [['cloth1', 'cloth2'], .3], [['sk_whoosh'], .2, .02]], syn: 0, rate: [.85, .95] },   // 낮게 쓸기
  sk_heavy: { L: [[['whoosh_h'], .45], [['sk_whoosh'], .3], [['deep1'], .15, .04]], syn: 0, rate: [.8, .88] },   // 크게 젖혀 '후웅-쿵'
  sk_bash: { L: [[['clang_h'], .35], [['whoosh_m'], .35], [['imp_df'], .2, .03]], syn: 0 },   // 방패 '웅-쾅'
  sk_pierce: { L: [[['bow1', 'bow2'], .45], [['sk_beam'], .3, .02], [['whoosh_s'], .3, .02]], syn: 0, rate: [1.15, 1.25] },   // '팅-피융'
  sk_knock: { L: [[['bow1', 'bow2'], .45], [['whoosh_h'], .35, .02], [['imp_df'], .2]], syn: 0, rate: [.82, .9] },   // 낮고 묵직한 시위
  sk_markshot: { L: [[['bow1', 'bow2'], .4], [['sk_curse'], .3, .03]], syn: 0, rate: [1, 1.05] },
  sk_heavyshot: { L: [[['bow1', 'bow2'], .5], [['whoosh_h'], .4, .02], [['deep1'], .22, .01]], syn: 0, rate: [.8, .86] },
  sk_boomshot: { L: [[['bow1', 'bow2'], .35], [['sk_fire'], .25, .02]], syn: 0, rate: [1, 1.1] },
  sk_dodge: { L: [[['sk_whoosh'], .35], [['cloth1', 'cloth2'], .3], [['whoosh_m'], .25, .03]], syn: 0 },
  // 스킬 첫 타격의 무게 (단계 6 · 10 · 궁극기): a body blow, then a deep one, then a deep one with a boom under it
  sk_hit2: { L: [[['imp_mf', 'imp_ms'], .4]], syn: 0, rate: [.85, .95] },
  sk_hit3: { L: [[['imp_hf'], .5], [['deep1'], .28, .01]], syn: 0, rate: [.85, .95] },
  sk_hit4: { L: [[['imp_hf'], .55], [['deep1'], .45], [['boom'], .3, .02]], syn: 0, rate: [.8, .9] },
  sk_mastered: { L: [[['shim_soft'], .28], [['sparkle'], .12, .04]], syn: 0, rate: [1.05, 1.15] },
};
const SAMPLE = {}, SAMPLE_NAMES = [...new Set(Object.values(SFX).flatMap(s => s.L.flatMap(l => l[0])))];
function fetchBuffer(path) {
  return fetch(AUDIO_BASE + path).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(b => new Promise((ok, no) => audio.decodeAudioData(b, ok, no)));
}
function loadSamples() {
  for (const n of SAMPLE_NAMES) fetchBuffer(`sfx/${n}.mp3`).then(b => { SAMPLE[n] = b; }).catch(() => {});
}
let noiseBuf = null;
function noiseBuffer() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = audio.createBuffer(1, audio.sampleRate * .6, audio.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function synthSound(kind, k, jit) {
  const spec = SOUNDS2[kind] || (SOUNDS[kind] ? [SOUNDS[kind]] : null);
  if (!spec || k <= 0) return;
  const now = audio.currentTime;
  for (const [f0, f1, dur, vol, wave, delay = 0] of spec) {
    const t = now + delay, gain = audio.createGain();
    gain.gain.setValueAtTime(vol * k, t); gain.gain.exponentialRampToValueAtTime(.0005, t + dur);
    let src;
    if (wave === 'noise') {
      src = audio.createBufferSource(); src.buffer = noiseBuffer();
      const bp = audio.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(f0 * jit, t); bp.frequency.exponentialRampToValueAtTime(f1 * jit, t + dur);
      src.connect(bp).connect(gain);
    } else {
      src = audio.createOscillator(); src.type = wave;
      src.frequency.setValueAtTime(f0 * jit, t); src.frequency.exponentialRampToValueAtTime(f1 * jit, t + dur);
      src.connect(gain);
    }
    gain.connect(BUS.synth);
    src.start(t); src.stop(t + dur + .02);
  }
}
// the same sound fired many times in one moment (a whirlwind hitting six foes) is thinned so it doesn't clip
const lastPlay = {};
const HUSH = new Set(['swish', 'jab', 'heavy', 'draw', 'hum', 'orb', 'puff', 'bow', 'roll', 'growl']);
function sound(kind, vol = 1) {
  if (!audio || muted || !BUS) return;
  if (G.skHush && HUSH.has(kind)) return;
  const now = audio.currentTime, lp = lastPlay[kind];
  let n = 0;
  if (lp && now - lp.t < .05) { n = ++lp.n; if (n > 3) return; } else lastPlay[kind] = { t: now, n: 0 };
  const thin = vol / (1 + n * .8), jit = 1 + (Math.random() - .5) * .1, S = SFX[kind];
  let played = false;
  if (S) for (const [names, v, delay = 0] of S.L) {
    const buf = SAMPLE[names[Math.floor(Math.random() * names.length)]];
    if (!buf) continue;
    played = true;
    const src = audio.createBufferSource(), g = audio.createGain(), [r0, r1] = S.rate || [.94, 1.06];
    src.buffer = buf; src.playbackRate.value = r0 + Math.random() * (r1 - r0);
    g.gain.value = v * thin;
    let node = src;
    if (S.lp) { const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = S.lp; node.connect(f); node = f; }
    node.connect(g).connect(BUS.sfx);
    src.start(now + delay);
  }
  if (played && S.duck) duckMusic(S.duck);
  synthSound(kind, (played ? S.syn : 1) * thin, jit);
}
// footsteps: one per half step cycle, softer and wetter in the marsh
let lastStep = 0;
function footstep(p) {
  const s = Math.floor(p.walk / Math.PI);
  if (s === lastStep) return;
  lastStep = s;
  if (p.gaitK > .5) sound(MAP && MAP.region === 1 ? 'step_wet' : 'step', .9);
}

/* ---------- music: one loop per region, crossfaded; the boss theme while a boss is up ---------- */
// MintoDog "8bit Action Stage Select" + "8bit Action Final Boss Battle" (OpenGameArt, CC0)
const MUSIC_FOR = { town: 'town', forest: 'forest', shrine: 'shrine', marsh: 'marsh', canyon: 'canyon', frost: 'frost', spire: 'spire', rift: 'rift', boss: 'boss', boss_final: 'boss_final' };
const MUS = { buf: {}, loading: {}, cur: null, name: null, amb: null, ambName: null, duckT: 0 };
function musicWanted() {
  if (!window.MAP) return null;
  if (window.titleOpen) return 'title';
  if (MAP.cave) return G.pro && G.pro.phase !== 'walk' && G.pro.phase !== 'dark' ? 'boss' : null;   // 동굴: 물방울 소리뿐, 용이 깨어나면 보스 음악
  if (G.ending) return 'rift';
  if (MAP.region === 7 && G.enemies && G.player && G.enemies.some(e => e.type === 'boss' && e.awake && e.state !== 'dead' && Math.hypot(e.x - G.player.x, e.y - G.player.y) < 20)) return 'boss_final';
  if (G.enemies && G.player && G.enemies.some(e => e.type === 'boss' && e.awake && e.state !== 'dead' && Math.hypot(e.x - G.player.x, e.y - G.player.y) < 20)) return 'boss';
  if (MAP.town) return 'town';
  return MAP.region === 1 ? 'marsh' : MAP.region === 2 ? 'canyon' : MAP.region === 3 ? 'frost' : MAP.region === 4 ? 'shrine' : MAP.region === 5 ? 'canyon' : MAP.region === 6 ? 'spire' : MAP.region === 7 ? 'rift' : MAP.zone === 2 ? 'shrine' : 'forest';
}
function ambWanted() {
  if (!window.MAP) return null;
  return MAP.region === 1 || MAP.region === 4 || MAP.region === 6 ? 'amb_rain' : MAP.region >= 2 ? null : 'amb_forest';
}
function getTrack(name, then) {
  if (MUS.buf[name]) return then(MUS.buf[name]);
  if (MUS.loading[name]) return;
  MUS.loading[name] = true;
  fetchBuffer(`music/${name}.mp3`).then(b => { MUS.buf[name] = b; MUS.loading[name] = false; }).catch(() => { MUS.loading[name] = 'failed'; });
}
function fadeOut(slot) {
  if (!slot) return;
  const t = audio.currentTime;
  slot.g.gain.cancelScheduledValues(t); slot.g.gain.setValueAtTime(slot.g.gain.value, t); slot.g.gain.linearRampToValueAtTime(0, t + 1.4);
  slot.src.stop(t + 1.5);
}
function startLoop(buf, bus, fade) {
  const src = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime;
  src.buffer = buf; src.loop = true;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + fade);
  src.connect(g).connect(bus); src.start(t);
  return { src, g };
}
function duckMusic(sec) {
  if (!BUS) return;
  const t = audio.currentTime, g = BUS.mus.gain, base = musicOn ? volOf().mus : 0;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(base * .25, t + .15);
  g.setValueAtTime(base * .25, t + sec); g.linearRampToValueAtTime(base, t + sec + 1.2);
}
let musicCheck = 0;
function updateMusic(dt) {
  if (!audio || !BUS || (musicCheck -= dt) > 0) return;
  musicCheck = .25;
  const want = musicOn ? musicWanted() : null;
  if (want !== MUS.name) {
    if (!want) { fadeOut(MUS.cur); MUS.cur = null; MUS.name = null; }
    else getTrack(want, buf => {
      if (want === 'boss' && MUS.name !== 'boss') sound('boss_in');
      fadeOut(MUS.cur); MUS.cur = startLoop(buf, BUS.mus, want === 'boss' ? .4 : 1.6); MUS.name = want;
    });
  }
  const aw = musicOn ? ambWanted() : null;
  if (aw !== MUS.ambName) {
    if (!aw) { fadeOut(MUS.amb); MUS.amb = null; MUS.ambName = null; }
    else getTrack(aw, buf => { fadeOut(MUS.amb); MUS.amb = startLoop(buf, BUS.amb, 2.5); MUS.ambName = aw; });
  }
}
function setMuted(m) {
  muted = m; try { localStorage.setItem('dc_mute', m ? '1' : '0'); } catch (e) {}
  if (BUS) BUS.master.gain.setTargetAtTime(m ? 0 : 1, audio.currentTime, .05);
  const b = $('mute'); if (b) b.textContent = m ? '소리 꺼짐' : '소리 켜짐';
}
function setMusic(on) {
  musicOn = on; try { localStorage.setItem('dc_music', on ? '1' : '0'); } catch (e) {}
  if (BUS) { BUS.mus.gain.setTargetAtTime(on ? volOf().mus : 0, audio.currentTime, .1); BUS.amb.gain.setTargetAtTime(on ? volOf().amb : 0, audio.currentTime, .1); }
  const b = $('musicbtn'); if (b) b.textContent = on ? '음악 켜짐' : '음악 꺼짐';
}
$('mute').addEventListener('click', () => { ensureAudio(); setMuted(!muted); });
if ($('musicbtn')) $('musicbtn').addEventListener('click', () => { ensureAudio(); setMusic(!musicOn); });
setMuted(muted); setMusic(musicOn);

/* ---------- minimap: the walkable ground seen from the same angle, with dots ---------- */
const MINI = { s: 1.7, base: null, ctx: null, u0: 0, v0: 0 };
function buildMinimap() {
  const b = MAP_BOUNDS, us = [], vs = [];
  for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) { us.push((x - y) / R2); vs.push((x + y) / R2); }
  MINI.u0 = Math.min(...us); MINI.v0 = Math.min(...vs);
  // crop to the walkable part
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const pts = [];
  for (let j = 0; j < GH; j += 2) for (let i = 0; i < GW; i += 2) {
    if (walkGrid[j * GW + i] >= -.1) continue;
    const x = GB.x0 + i * GRID, y = GB.y0 + j * GRID, mx = ((x - y) / R2 - MINI.u0) * MINI.s, my = ((x + y) / R2 - MINI.v0) * MINI.s * .5;
    pts.push([mx, my]); x0 = Math.min(x0, mx); y0 = Math.min(y0, my); x1 = Math.max(x1, mx); y1 = Math.max(y1, my);
  }
  MINI.ox = x0 - 3; MINI.oy = y0 - 3;
  const c = $('mini');
  c.width = Math.ceil(x1 - x0 + 6); c.height = Math.ceil(y1 - y0 + 6);
  const zoom = c.width > 150 ? 1 : 1.5;
  c.style.width = c.width * zoom + 'px'; c.style.height = c.height * zoom + 'px';
  MINI.ctx = c.getContext('2d');
  const base = document.createElement('canvas');
  base.width = c.width; base.height = c.height;
  const bc = base.getContext('2d');
  bc.fillStyle = 'rgba(236, 230, 218, .55)';
  for (const [x, y] of pts) bc.fillRect(Math.floor(x - MINI.ox), Math.floor(y - MINI.oy), 2, 1);
  MINI.base = base;
  // what you have walked near so far: the rest of the map stays dark
  MINI.seen = document.createElement('canvas');
  MINI.seen.width = c.width; MINI.seen.height = c.height;
  if (MAP.town) MINI.seen.getContext('2d').drawImage(base, 0, 0);
  MINI.last = -1;
}
function miniPos(x, y) { return [Math.round(((x - y) / R2 - MINI.u0) * MINI.s - MINI.ox), Math.round(((x + y) / R2 - MINI.v0) * MINI.s * .5 - MINI.oy)]; }
function revealMinimap() {
  const s = MINI.seen.getContext('2d'), [px, py] = miniPos(G.player.x, G.player.y);
  s.save(); s.beginPath(); s.ellipse(px, py, 13 * MINI.s, 6.5 * MINI.s, 0, 0, 6.283); s.clip(); s.drawImage(MINI.base, 0, 0); s.restore();
}
function drawMinimap() {
  const m = MINI.ctx;
  if (!m || Math.floor(G.time * 10) === MINI.last) return;
  MINI.last = Math.floor(G.time * 10);
  revealMinimap();
  m.clearRect(0, 0, m.canvas.width, m.canvas.height);
  m.drawImage(MINI.seen, 0, 0);
  const seenAt = (x, y) => { const [a, b] = miniPos(x, y); return MINI.seen.getContext('2d').getImageData(a, b, 1, 1).data[3] > 0; };
  for (const e of G.enemies) {
    const big = e.type === 'elite' || e.type === 'boss';
    if (e.state === 'dead' || (!e.awake && !big) || (big && !seenAt(e.x, e.y))) continue;
    const [x, y] = miniPos(e.x, e.y);
    if (e.type === 'boss') { m.fillStyle = '#ff7a3a'; m.fillRect(x - 2, y - 1, 5, 4); continue; }
    m.fillStyle = e.type === 'elite' ? '#ffd24a' : e.awake ? '#ff5a40' : '#a8402e';
    m.fillRect(x - (e.type === 'elite' ? 1 : 0), y, e.type === 'elite' ? 3 : 2, 2);
  }
  for (const c of G.chests) if (c.seen || c.open) { const [x, y] = miniPos(c.x, c.y); m.fillStyle = c.open ? '#6e6a62' : ['#c89a5a', '#c8ccd6', '#ffd24a'][c.tier]; m.fillRect(x - 1, y - 1, 3, 2); }
  for (const q of MAP.pois) if (q.found) { const [x, y] = miniPos(q.x, q.y); m.fillStyle = '#b8f0e0'; m.fillRect(x, y - 1, 1, 3); m.fillRect(x - 1, y, 3, 1); }
  if (MAP.town) for (const b of MAP.buildings) { const [x, y] = miniPos(b.nx, b.ny); m.fillStyle = rgbCss(HOUSE[b.type].sign); m.fillRect(x - 1, y - 1, 3, 3); }
  for (const ex of MAP.exits) { const [x, y] = miniPos(ex.x, ex.y); m.fillStyle = ex.to === 'town' ? '#ffe28a' : '#7ad0ff'; m.fillRect(x - 1, y - 1, 3, 3); }
  MAP.lanterns.forEach((l, k) => { if (!G.lit[k] && !seenAt(l.x, l.y)) return; const [x, y] = miniPos(l.x, l.y); m.fillStyle = G.lit[k] ? '#ffe28a' : '#8b877f'; m.fillRect(x - 1, y - 1, 3, 3); });
  // 기믹: the patches you have seen, in their own colours
  if (MAP.hazards) for (const h of MAP.hazards) {
    if (h.kind === 'none' || !seenAt(h.x, h.y)) continue;
    const [x, y] = miniPos(h.x, h.y), r = Math.max(1, Math.round(h.r * .5));
    m.fillStyle = { lava: '#ff7a2a', ice: '#bfe4ff', bog: '#7a8a3a', trap: '#e8c040', rift: '#b48cff' }[h.kind] || '#fff';
    if (h.kind === 'trap') { m.fillRect(x - 1, y - 1, 3, 3); m.fillStyle = '#2a2420'; m.fillRect(x, y, 1, 1); }
    else if (h.kind === 'rift') { m.fillRect(x - 1, y, 3, 1); m.fillRect(x, y - 1, 1, 3); }
    else m.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1);
  }
  // 특수 이벤트: always shown, so they are worth hunting down — a dark frame, then a coloured mark of its own shape
  { const on = Math.floor(G.time * 4) % 2, mark = (o, fill, shape) => { const [x, y] = miniPos(o.x, o.y); m.fillStyle = '#16141a'; m.fillRect(x - 3, y - 3, 7, 7); m.fillStyle = fill;
      if (shape === 'coin') { m.fillRect(x - 1, y - 2, 3, 5); m.fillRect(x - 2, y - 1, 5, 3); m.fillStyle = '#fff6c8'; m.fillRect(x - 1, y - 1, 1, 1); }
      else if (shape === 'box') { m.fillRect(x - 2, y - 1, 5, 3); m.fillStyle = on ? '#ffffff' : '#e0b0ff'; m.fillRect(x, y, 1, 1); }
      else if (shape === 'bag') { m.fillRect(x - 2, y - 1, 5, 4); m.fillRect(x - 1, y - 2, 3, 1); m.fillStyle = '#ffe28a'; m.fillRect(x, y, 1, 1); }
      else { m.fillRect(x - 2, y, 5, 1); m.fillRect(x, y - 2, 1, 5); m.fillRect(x - 1, y - 1, 3, 3); } };
    for (const e of G.enemies) if (e.ev && e.state !== 'dead') mark(e, e.ev === 'goblin' ? (on ? '#ffd24a' : '#c08a20') : (on ? '#c08cff' : '#7a4ad0'), e.ev === 'goblin' ? 'coin' : 'star');
    if (G.curse && G.curse.state !== 'open') mark(G.curse, '#9a50d0', 'box');
    if (G.merch) mark(G.merch, '#5ab89a', 'bag'); }
  // 메인 퀘스트 목표: a blinking gold diamond on where to go next
  const goal = storyGoal();
  if (goal) { const on = Math.floor(G.time * 3) % 2; const [x, y] = miniPos(goal.x, goal.y); m.fillStyle = '#16141a'; m.fillRect(x - 3, y - 1, 7, 3); m.fillRect(x - 1, y - 3, 3, 7); m.fillStyle = on ? '#ffd24a' : '#b07a20'; m.fillRect(x - 2, y, 5, 1); m.fillRect(x, y - 2, 1, 5); m.fillRect(x - 1, y - 1, 3, 3); }
  const [px, py] = miniPos(G.player.x, G.player.y);
  m.fillStyle = '#16141a'; m.fillRect(px - 2, py - 2, 5, 5);
  m.fillStyle = '#5fd0d6'; m.fillRect(px - 1, py - 1, 3, 3);
}

/* ---------- boot (the gallery loads this file too, and skips it) ---------- */
if (!window.GALLERY) {
$('gimg').src = iconURL('gold'); $('dimg').src = iconURL('dust');
C = loadCharacter();
for (const k of MASTERY_KINDS) refreshMastery(k);
if (C.clears == null) C.clears = 0;
if (C.cp == null) C.cp = 0;
if (!C.seeds || C.seeds.length !== ZONES.length) C.seeds = newSeeds();
if (C.zone == null || C.zone >= ZONES.length) C.zone = 0;
C.opened = C.opened || []; C.found = C.found || []; questInit(); setTimeout(() => { updateQuestHud(); drawTut(); }, 0);
C.stash = C.stash || Array(STASH_W * STASH_H).fill(null);
if (!C.stashGrid) {   // the stash becomes a grid too
  const old = C.stash.filter(Boolean); C.stash = Array(STASH_W * STASH_H).fill(null); C.stashGrid = 1;
  old.sort((a, b) => itemArea(b) - itemArea(a));
  for (const it of old) { const j = gFit(C.stash, it); if (j >= 0) C.stash[j] = it; }
}
if (!C.stashTabs) { C.stashTabs = [C.stash, Array(STASH_W * STASH_H).fill(null), Array(STASH_W * STASH_H).fill(null)]; C.stashTab = 0; }   // 창고 탭 3개
C.stash = C.stashTabs[C.stashTab || 0];
if (!C.bagGrid) {   // 가방이 칸 격자로 바뀌었어요: pack the old 40-slot bag into the new grid, overflow goes to the stash
  const old = C.bag.filter(Boolean); C.bag = Array(BAG_W * BAG_H).fill(null); C.bagGrid = 1;
  old.sort((a, b) => itemArea(b) - itemArea(a));
  for (const it of old) if (bagPut(it) < 0) { const j = C.stash.indexOf(null); if (j >= 0) C.stash[j] = it; }
}
C.stats = C.stats || { str: 0, dex: 0, vit: 0 };
for (const sl of SLOTS) if (!(sl.id in C.equip)) C.equip[sl.id] = null;
window.MAP = C.zone < 0 ? generateTown() : generateZone(C.zone, C.seeds[C.zone]);
/* 오프닝 · 캐릭터 생성: the title over the dimmed world, then a creator with a turning preview */
/* 앤틱 재질: wood planks, an iron frame with a polished bevel, and copper rivets, drawn once as pixel textures for the CSS */
function makeUITextures() {
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const put = (x, y, r, gg, b, a = 255) => { const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = a; }; f(put, w, h); g.putImageData(img, 0, 0); return c.toDataURL(); };
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (B[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // dark oak: planks 16px tall, wavy grain, knots, dark seams, worn lighter edges
  const WOOD = [[34, 20, 10], [52, 32, 16], [72, 46, 24], [94, 62, 32], [120, 82, 44]];
  const wood = mk(128, 64, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const pl = y >> 4, ly = y & 15, off = hsh(pl, 7) * 80;
    const kx = (hsh(pl, 3) * w) | 0, ky = 8, kd = Math.hypot(((x - kx + w * 1.5) % w) - w / 2, (ly - ky) * 1.6);
    const warp = kd < 9 ? Math.atan2(ly - ky, x - kx) * 2.5 : 0;
    const grain = Math.sin((ly + Math.sin((x + off) * .07) * 2.2 + warp) * 1.25 + pl) * .5 + .5;
    let v = 1.4 + grain * 1.5 + (hsh(x >> 2, y) - .5) * .5 + (kd < 4 ? -1.2 : 0);
    if (ly === 0) v = 0; else if (ly === 1) v -= .6; else if (ly === 15) v -= .9;
    if ((x + pl * 37) % 64 === 0) v = .2;
    const i = Math.max(0, Math.min(4, Math.floor(v + bay(x, y) - .5)));
    put(x, y, ...WOOD[i]); } });
  // iron frame for border-image: 36px, 12px slices, drawn at 24px (exactly 2x); bevel lit from the top-left, polished line, copper rivets
  const IRON = [[18, 16, 16], [44, 40, 40], [76, 70, 66], [112, 104, 96], [158, 150, 138], [214, 206, 190]];
  const CU = [[60, 26, 10], [120, 58, 24], [178, 96, 44], [226, 150, 84], [255, 214, 160]];
  const frame = mk(36, 36, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, y, w - 1 - x, h - 1 - y); if (e >= 11) { put(x, y, 0, 0, 0, 0); continue; }
    let v;
    if (e === 0 || e === 10) v = 0; else if (e === 1) v = (x < w - 1 - e && y < h - 1 - e) ? 5 : 1; else if (e === 9) v = 1;
    else { const t = (e - 2) / 6; v = 2.6 + Math.sin(t * Math.PI) * 1.1 + (hsh(x, y * 3) - .5) * .5 + ((x + y) % 7 === 0 ? -.4 : 0); if (e === 5) v = 4.6; if (e === 6) v = 1.6; }
    let col = IRON[Math.max(0, Math.min(5, Math.floor(v + bay(x, y) - .5)))];
    for (const [cx, cy] of [[5, 5], [w - 6, 5], [5, h - 6], [w - 6, h - 6]]) {
      const r = Math.hypot(x - cx, y - cy); if (r < 3.4) { const l = 2.8 - r * .6 + ((x - cx) + (y - cy) < 0 ? 1.2 : -.6); col = CU[Math.max(0, Math.min(4, Math.floor(l + bay(x, y) - .5)))]; if (r > 2.8) col = CU[0]; }
    }
    put(x, y, ...col); } });
  // a copper band for buttons: brushed, with a lit top edge
  const cu = mk(64, 12, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = y === 0 ? 4 : y === 1 ? 3.4 : y === h - 1 ? 0 : 2 + Math.sin(y * .9) * .5 + (hsh(x >> 3, y) - .5) * .6; put(x, y, ...CU[Math.max(0, Math.min(4, Math.floor(v + bay(x, y) - .5)))]); } });
  const r = document.documentElement.style;
  r.setProperty('--wood', `url(${wood})`); r.setProperty('--ironframe', `url(${frame})`); r.setProperty('--copper', `url(${cu})`);
}
try { makeUITextures(); } catch (e) {}
window.titleOpen = false; let prevT = 0, keepC = null;
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
function openTitle() {
  let skip = false; try { skip = sessionStorage.getItem('dc_skiptitle') === '1'; sessionStorage.removeItem('dc_skiptitle'); } catch (e) {}
  if (skip || !$('opening') || (/HeadlessChrome/.test(navigator.userAgent) && !/title/.test((() => { try { return top.location.search; } catch (e) { return location.search; } })()))) { if (skip && window.TitleFx) TitleFx.veilOut(); setTimeout(() => zoneTitle(C.zone), 700); return; }
  window.titleOpen = true; G.paused = true;
  // 저장 슬롯 3개: a filled slot continues, an empty one starts a new adventurer there
  const box = $('oslots'); box.innerHTML = '';
  SAVE_KEYS.forEach((key, i) => {
    let info = null; try { const raw = localStorage.getItem(key); if (raw) { const c = JSON.parse(raw); info = c; } } catch (e) {}
    const b = document.createElement('button'); b.className = 'obtn slot' + (info ? '' : ' empty');
    b.innerHTML = info ? `슬롯 ${i + 1} · ${info.name || '모험가'}<small>Lv ${info.level} · ${info.zone < 0 ? TOWN_NAME : (ZONES[info.zone] || ZONES[0]).name}</small>` : `슬롯 ${i + 1} · 비어 있음<small>새 모험 시작</small>`;
    b.addEventListener('click', () => pickSlot(i, !!info, b));
    const row = document.createElement('div'); row.className = 'oslotrow'; row.appendChild(b);
    if (info) {   // 캐릭터 삭제: two presses, the second within 3 seconds
      const del = document.createElement('button'); del.className = 'odel'; del.type = 'button'; del.title = '캐릭터 삭제'; del.textContent = '삭제';
      let armed = 0;
      del.addEventListener('click', ev => {
        ev.stopPropagation();
        if (!armed) { armed = setTimeout(() => { armed = 0; del.textContent = '삭제'; del.classList.remove('armed'); }, 3000); del.textContent = '정말?'; del.classList.add('armed'); sound('trap_warn', .6); return; }
        clearTimeout(armed); deleteSlot(i);
      });
      row.appendChild(del);
    }
    box.appendChild(row);
  });
  const fresh = !$('opening').classList.contains('open');
  $('opening').classList.add('open');
  if (window.TitleFx) TitleFx.open(fresh);   // 도트 제목·문장, 등장 연출 (title.js)
}
function deleteSlot(i) {
  try { localStorage.removeItem(SAVE_KEYS[i]); } catch (e) {}
  sound('salvage');
  if (i === saveSlot) { noSave = true; location.reload(); return; }   // the one loaded right now: start over without writing it back
  openTitle();
}
window.pickSlotDbg = (i, f) => pickSlotNow(i, f);
// 슬롯 고르기: 고른 판자가 빛나고 디더로 어두워진 다음에 들어간다 (title.js)
function pickSlot(i, filled, btn) {
  if (!window.TitleFx) return pickSlotNow(i, filled);
  if (TitleFx.busy) return;
  sound('rare', .8);
  TitleFx.leave(btn, () => pickSlotNow(i, filled), !filled ? 'black' : i === saveSlot ? 'clear' : 'reload');
}
function pickSlotNow(i, filled) {
  const same = i === saveSlot; window.prevSlot = saveSlot;
  saveSlot = i; SAVE_KEY = SAVE_KEYS[i]; try { localStorage.setItem('dc_slot', i); } catch (e) {}
  if (!filled) { window.titleOpen = false; $('opening').classList.remove('open'); clearInterval(prevT); G.paused = false; keepC = C; C = newCharacter(); C.look = {}; C.zone = -1; return startPrologue(); }   // 새 캐릭터: 프롤로그가 먼저, 캐릭터는 마을에서 깨어나 만들어요
  if (same) return closeTitle();
  try { sessionStorage.setItem('dc_skiptitle', '1'); } catch (e) {}
  location.reload();   // a different slot: load it fresh
}
function closeTitle() {
  window.titleOpen = false; window.creatorScene = false; $('opening').classList.remove('open'); $('creator').classList.remove('open');
  clearInterval(prevT); G.paused = false; G.camEaseT = 1.2; save(); zoneTitle(C.zone); hud();
}
window.openCreator = () => openCreator();
function openCreator() {
  keepC = C; C = newCharacter(); C.look = {}; setStartWeapon(0); G.player.yaw = .6;
  $('opening').classList.remove('open'); $('creator').classList.add('open'); window.creatorScene = true;
  { const p = G.player; G.creatorFire = { x: p.x + Math.cos(p.yaw + 1.6) * 1.3, y: p.y + Math.sin(p.yaw + 1.6) * 1.3 }; fires.push(G.creatorFire); p.at = null; p.atk = 0; }
  $('cname').value = ''; if ($('cname2')) $('cname2').textContent = '모험가'; buildLookMenu();
  // 씬: the hero turns slowly in place in the world; a little flourish each time the look changes
  clearInterval(prevT); prevT = setInterval(() => { const p = G.player; if (p.at == null && !(p.walkOut > 0)) p.yaw += .025; }, 30);
}
// 생성 씬: while paused the hero still lives a little — a practice swing, and the walk out into the adventure
window.creatorTick = function (dt) {
  const p = G.player; G.time += dt;
  if (p.at != null && p.act) {
    p.at += dt; p.atk = 1; const A = p.act;
    if (!p.released && p.at >= A.wind) { p.released = true; sound(A.kind === 'shoot' ? 'twang' : A.kind === 'staff' ? 'orb' : 'swish', .7); burst(p.x + Math.cos(p.yaw) * .9, p.y + Math.sin(p.yaw) * .9, .9, 8, A.kind === 'staff' ? [255, 170, 90] : [240, 230, 210]); }
    if (p.at >= A.wind + A.dur + A.rec) { p.at = null; p.atk = 0; }
  }
  if (p.walkOut > 0) {
    p.walkOut -= dt; const sp = 2.6;
    p.x += Math.cos(p.yaw) * sp * dt; p.y += Math.sin(p.yaw) * sp * dt; gaitAdvance(p, sp * dt, sp, dt, 0); p.gaitK = lerp(p.gaitK || 0, 1, .2);
    if (p.walkOut <= 0) { p.gaitK = 0; const f = p.walkDone; p.walkDone = null; if (f) f(); }
  }
  if (Math.random() < dt * 6 && G.creatorFire) { const f = G.creatorFire; G.sparks.push({ x: f.x + (Math.random() - .5) * .3, y: f.y + (Math.random() - .5) * .3, z: .4, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, vz: 1.6, t: 0, life: .9, color: [255, 170, 70], small: true }); }
}
function creatorSwing() {
  const p = G.player, kind = KINDS[ST.mainBase.kind];
  p.act = { wind: kind.wind, dur: kind.dur, rec: kind.rec, kind: ST.mainBase.kind }; p.at = 0; p.atk = 1; p.released = false; p.hitSet = new Set(); p.atkDir = -(p.atkDir || 1);
}
// 모닥불: a ring of stones and crossed logs beside the hero, the fire itself drawn by drawFires
window.drawCreatorFire = function () {
  const f = G.creatorFire; if (!f || !window.creatorScene && !(G.player.walkOut > 0)) return;
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; sphere(f.x + Math.cos(a) * .34, f.y + Math.sin(a) * .34, .06, .09, [110, 104, 98], 'rough'); }
  for (const a of [.5, 2.1, 3.7]) capsule([f.x + Math.cos(a) * .28, f.y + Math.sin(a) * .28, .06], [f.x - Math.cos(a) * .1, f.y - Math.sin(a) * .1, .2], .05, .04, () => WOOD_DARK, 'wood');
  sphere(f.x, f.y, .14, .1, [255, 150, 60], 'gloss');
}
function drawPreview() {
  const box = $('cprev'); if (!box) return;
  G.player.yaw += .08; const cv = dollPortrait(); box.innerHTML = ''; box.appendChild(cv);
}
if ($('opening')) {
  for (const id of ['opening', 'creator']) $(id).addEventListener('pointerdown', () => ensureAudio());
  $('cback').addEventListener('click', () => { if (keepC) { C = keepC; ST = computeStats(); } keepC = null; if (window.prevSlot != null) { saveSlot = window.prevSlot; SAVE_KEY = SAVE_KEYS[saveSlot]; try { localStorage.setItem('dc_slot', saveSlot); } catch (e) {} } clearInterval(prevT); window.creatorScene = false; { const i = fires.indexOf(G.creatorFire); if (i >= 0) fires.splice(i, 1); G.creatorFire = null; } $('creator').classList.remove('open'); openTitle(); });
  $('crand').addEventListener('click', () => { C.look = { wpn: (C.look || {}).wpn || 0, hair: Math.random() * LOOK_HAIR.length | 0, style: Math.random() * LOOK_STYLE.length | 0, skin: Math.random() * LOOK_SKIN.length | 0, cape: Math.random() * LOOK_CAPE.length | 0 }; buildLookMenu(); });
  $('cname').addEventListener('input', () => { if ($('cname2')) $('cname2').textContent = ($('cname').value || '').trim() || '모험가'; });
  $('creator').addEventListener('click', ev => { const b = ev.target.closest('[data-lk]'); if (!b) return; ST = computeStats(); burst(G.player.x, G.player.y, .9, 10, [255, 220, 150]); (C.look || (C.look = {}))[b.dataset.lk] = +b.dataset.li; if (b.dataset.lk === 'wpn') { setStartWeapon(+b.dataset.li); creatorSwing(); } buildLookMenu(); });
  $('cstart').addEventListener('click', () => {
    // 걸어 나가기: the panel slides away, the camera pulls back, the hero turns and walks off along the path, then the adventure starts
    const p = G.player; if (p.walkOut > 0) return;
    $('creator').classList.remove('open'); p.at = null; p.atk = 0; p.yaw = Math.atan2(1, 1);
    sound('equip'); p.walkOut = 1.3; p.walkDone = startAdventure;
    setTimeout(() => { if (p.walkDone) { p.walkOut = 0; p.gaitK = 0; const f = p.walkDone; p.walkDone = null; f(); } }, 1800);   // a slow frame rate never leaves you stuck
  });
  function startAdventure() {
    const look = C.look || {}; C = newCharacter(); C.look = look; C.name = ($('cname').value || '').trim().slice(0, 12) || '모험가'; setStartWeapon(look.wpn || 0);
    C.storyGate = true; C.needIntro = true; C.zone = -1; C.tut = 0; G.tutT = null;   // 새 모험은 마을에서, 하엘의 이야기부터
    keepC = null; G.kills = 0; noSave = !!window.TRAIN; closeTitle(); G.wakeMat = null;
    setTimeout(() => { if (C.needIntro) { toast(`등불 나루<small>광장 서쪽 의뢰 게시판의 하엘에게 말을 걸어요 (F)</small>`, 4); updateQuestHud(); } }, 1200);
  }
}
if (!window.TRAIN) openTitle();   // 훈련장은 캐릭터 선택 없이 바로
if (MAP.town) G.stock = makeStock();
if (C.cp >= MAP.lanterns.length) C.cp = 0;
bake();
buildMinimap();
respawn(true);
let last = performance.now();
// 죽었습니다 화면: a dark red veil over the field and two ways back — the start of this dungeon, or the town
function deathUI() {
  let d = document.getElementById('deathui');
  const want = G.over && !G.changing && !window.GALLERY;
  if (!want) { if (d) d.remove(); return; }
  if (d) return;
  if (!document.getElementById('deathcss')) { const st = document.createElement('style'); st.id = 'deathcss'; st.textContent = `
#deathui{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(rgba(36,0,0,0.397) 0% 20%, rgba(30,0,0,0.491) 20% 40%, rgba(26,0,0,0.585) 40% 60%, rgba(23,0,0,0.679) 60% 80%, rgba(21,0,0,0.773) 80% 100%);animation:dIn .8s ease}
#deathui h1{margin:0;font: 700 48px Galmuri11, sans-serif;color:#d03a2a;letter-spacing:8px;text-shadow:0 3px 0 #000}
#deathui p{margin:0 0 10px;color:#d8c8b8;font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif;text-shadow:0 1px 0 #000}
#deathui .row{display:flex;gap:14px}
#deathui button{font: 700 15px Galmuri14, Galmuri11, sans-serif;padding:12px 22px;background:#2a1c18;color:#f0dcc0;border:2px solid #7a4a30;box-shadow:0 3px 0 #000;cursor:pointer;image-rendering:pixelated}
#deathui button:hover{background:#4a2a20;border-color:#e0904a}
@keyframes dIn{from{opacity:0}to{opacity:1}}`; document.head.appendChild(st); }
  d = document.createElement('div'); d.id = 'deathui';
  const rift = !!G.rift, z = C.zone;
  d.innerHTML = `<h1>죽었습니다</h1><p>${C.level < 50 ? '잃은 것은 없어요' : '경험치 일부를 잃었어요'}</p><div class="row">${rift ? '' : '<button data-k="dun">던전 초입부터</button>'}<button data-k="town">마을부터</button></div>`;
  if (!rift) d.querySelector('[data-k=dun]').onclick = () => { if (G.changing) return; d.remove(); changeZone(z, 'start'); };
  d.querySelector('[data-k=town]').onclick = () => { if (G.changing) return; d.remove(); G.rift = null; changeZone(-1, 'start'); };
  document.body.appendChild(d);
}
function frame(now) {
  try { pollPad(); } catch (e) {}
  try { touchTick(clamp((now - last) / 1000, 0, .1)); } catch (e) {}
  deathUI();
  G.dtLast = clamp((now - last) / 1000, 0, .04); update(G.dtLast);
  updateMusic(clamp((now - last) / 1000, 0, .1));
  last = now;
  draw();
  requestAnimationFrame(frame);
}
try { buildTouch(); } catch (e) { console.warn(e); }
if (!window.GALLERY) addEventListener('touchstart', () => { if (touch.el) return; document.documentElement.classList.add('touch'); try { buildTouch(); } catch (e) {} }, { once: true, passive: true });
requestAnimationFrame(frame);
addEventListener('beforeunload', save);
}
/* ---------- 새로 그린 몬스터 (성채 · 고원 · 화산 · 첨탑 · 별빛 틈): every one its own shape, not a recolour ---------- */
// a shared frame: rising out of the ground, squash on death, the white hit flash, the red warning blink on wind-ups
function mobFrame(e, S = 1) {
  const t = G.time;
  let z = 0, sq = 1;
  if (e.state === 'spawn') z = -(e.t / .7) * 1.2 * S;
  if (e.state === 'dead') sq = Math.max(.05, Math.min(1, e.t / .35));
  if (e.squash) sq *= 1 - e.squash * .9;
  const fl = e.flash > 0, warn = /W$|windup|aim|crouch|heat/.test(e.state || '') && Math.floor(t * 14) % 2 === 1;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s2, h) => [e.x + (fx * f + sx * s2) * S, e.y + (fy * f + sy * s2) * S, z + h * S * sq];
  const C = (c, body) => fl ? FLASH : body && warn ? MOSS_ANGRY : e.slow > 0 && body ? [c[0] * .8, c[1] * .9, Math.min(255, c[2] * 1.3 + 40)] : c;
  const ball = (p, r, c, m = 'solid', body = false) => sphere(p[0], p[1], p[2], r * S * sq, C(c, body), m);
  const bone = (a, b, r0, r1, c, m = 'solid') => capsule(a, b, r0 * S, r1 * S, () => C(c), m);
  const walk = Math.sin(e.stride || t * 8) * (/chase|retreat|back/.test(e.state || '') ? 1 : .15);
  // 각진 몸통: a box centred at (f, s2, h) with half sizes along forward, side, up
  const block = (f, s2, h, hf, hs, hh, c, m = 'plate', body = true) => obb(P(f, s2, h), [fx * hf * S, fy * hf * S, 0], [sx * hs * S, sy * hs * S, 0], [0, 0, hh * S * sq], C(c, body), m);
  return { t, z, sq, S, P, C, ball, bone, walk, fl, block };
}
const legs2 = (F, h, w, col, r = .09) => { for (const sd of [-1, 1]) F.bone(F.P(0, sd * w, h), F.P(F.walk * .18 * sd, sd * w * 1.1, .02), r, r * .8, col); };

// 녹슨 파수꾼: a squat soldier in rust-red plate, bucket helm with a slit, a long spear (the pavise is drawn in front by the loop)
function drawWarden(e) {
  const F = mobFrame(e, 1), RUST = [150, 84, 50], DARK = [70, 44, 34], STEEL = [170, 170, 180];
  legs2(F, .55, .16, DARK, .1);
  F.ball(F.P(0, 0, .8), .3, RUST, 'plate', true); F.ball(F.P(0, 0, 1.05), .28, RUST, 'plate', true); F.block(.2, 0, 1.0, .05, .2, .2, RUST);   // 가슴판
  F.block(.02, 0, 1.42, .17, .17, .19, [120, 70, 46]);   // bucket helm
  F.bone(F.P(.18, -.1, 1.45), F.P(.19, .1, 1.45), .03, .03, [30, 20, 18]);   // the eye slit
  const th = e.state === 'thrust' ? .9 : e.state === 'windup' ? -.35 : 0;
  F.bone(F.P(-.4 + th, .3, 1), F.P(1.7 + th, .3, 1.05), .035, .03, [96, 70, 50]);
  F.ball(F.P(1.75 + th, .3, 1.05), .07, STEEL, 'gloss');
  castShadow(e.x, e.y, F.z + 1, .4, 1, 0);
}
// 번개 맞은 갑옷: an empty suit walking, dark inside the helm, a blue-white crackle in the joints
function drawStruckArmor(e) {
  const F = mobFrame(e, 1), PL = [118, 126, 148], DK = [60, 64, 80];
  const lean = e.state === 'charge' ? .25 : 0;
  legs2(F, .6, .16, PL, .1);
  F.ball(F.P(lean * .3, 0, .9), .3, PL, 'plate', true);
  F.ball(F.P(lean * .5, 0, 1.18), .27, PL, 'plate', true); F.block(.2 + lean * .5, 0, 1.08, .05, .2, .2, PL);
  for (const sd of [-1, 1]) { F.ball(F.P(lean * .5, sd * .3, 1.25), .13, DK, 'plate'); F.bone(F.P(lean * .5, sd * .32, 1.2), F.P(.25 + lean, sd * .36, .75), .07, .06, PL); }
  F.ball(F.P(lean * .7, 0, 1.55), .19, PL, 'plate', true);
  F.ball(F.P(.15 + lean * .7, 0, 1.55), .08, [20, 20, 30]);   // nobody inside
  if (!F.fl && Math.floor(F.t * 9 + e.bob * 3) % 3 === 0) { const q = project(...F.P(.1, (Math.random() - .5) * .5, .8 + Math.random() * .8)); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, (q.sy | 0) - 1]], rgb(230, 240, 255)); }
  castShadow(e.x, e.y, F.z + 1, .38, 1, 0);
}
// 성벽 석궁병: a kettle-helmed archer behind a heavy crossbow; the stock comes up to the shoulder when it aims
function drawCrossbowman(e) {
  const F = mobFrame(e, 1), CL = [70, 76, 98], LE = [110, 84, 60], HE = [150, 150, 160];
  legs2(F, .55, .14, [60, 54, 50]);
  F.bone(F.P(0, 0, .6), F.P(0, 0, 1.15), .22, .2, CL);
  F.ball(F.P(0, 0, 1.15), .22, CL, 'mail', true);
  F.ball(F.P(.02, 0, 1.45), .15, [210, 170, 130]); F.ball(F.P(0, 0, 1.55), .2, HE, 'plate'); F.bone(F.P(-.2, 0, 1.5), F.P(.22, 0, 1.5), .05, .05, HE);
  const up = e.state === 'aim' ? 1 : 0, h = .95 + up * .3;
  F.bone(F.P(.05, .05, h), F.P(.75, .05, h), .06, .05, LE);
  F.bone(F.P(.65, -.35, h + .02), F.P(.65, .45, h + .02), .03, .03, [80, 60, 44]);
  if (up) F.bone(F.P(.1, .05, h + .05), F.P(.85, .05, h + .05), .02, .02, [230, 230, 220]);   // the bolt
  castShadow(e.x, e.y, F.z + 1, .35, 1, 0);
}
// 피뢰탑 기사 (정예): a tall knight with an iron lightning-rod lance that hums at the tip
function drawRodKnight(e) {
  const F = mobFrame(e, 1.45), PL = [96, 104, 130], TRIM = [200, 180, 90];
  legs2(F, .6, .17, PL, .11);
  F.ball(F.P(0, 0, .95), .34, PL, 'plate', true); F.ball(F.P(0, 0, 1.25), .3, PL, 'plate', true); F.block(.25, 0, 1.12, .05, .22, .24, PL);
  F.bone(F.P(-.2, -.26, 1.1), F.P(-.2, .26, 1.1), .05, .05, TRIM);
  F.ball(F.P(0, 0, 1.62), .2, PL, 'plate', true); F.bone(F.P(0, 0, 1.75), F.P(-.15, 0, 2.05), .05, .02, TRIM);
  const k = e.state === 'charge' ? .5 : 0;
  F.bone(F.P(.2 + k, .35, .2), F.P(.3 + k, .35, 2.6), .04, .03, [70, 72, 80]);
  F.ball(F.P(.3 + k, .35, 2.65), .09, [255, 240, 150], 'gloss');
  if (!F.fl && Math.floor(F.t * 6) % 2) { const q = project(...F.P(.3 + k, .35, 2.75)); drawDots([[q.sx | 0, (q.sy | 0) - 2], [(q.sx | 0) - 2, q.sy | 0], [(q.sx | 0) + 2, q.sy | 0]], rgb(255, 250, 200)); }
  castShadow(e.x, e.y, F.z + 1.4, .55, 1, 0);
}
// 빈 왕좌의 성주 (보스): a giant knight, crowned, a tower shield he swings round in front when he shuts up
function drawThroneLord(e) {
  const F = mobFrame(e, 2.3), PL = [92, 96, 118], GOLD = [214, 186, 90], CAPE = [120, 30, 40];
  const shut = e.shut || e.state === 'roll' || e.state === 'spin' || e.state === 'chargeW', dz = e.state === 'dazed' || e.state === 'groggy';
  legs2(F, .55, .2, PL, .12);
  const lit = !F.fl && e.state !== 'dead', dim = dz ? -1 : 0;
  if (lit) for (const sd of [-1, 1]) emberBall(F.P(.1 + F.walk * .09 * sd, sd * .21, .3), .055 * F.S, -1 + dim);   // 무릎 틈으로 비치는 불
  // 해진 망토: the cape falls in torn strips of different lengths, swinging as it walks
  F.bone(F.P(-.25, 0, 1.3), F.P(-.35, 0, .45), .32, .38, CAPE);
  for (let n = 0; n < 5; n++) { const s2 = (n - 2) * .15, sw = Math.sin(F.t * 2.2 + n * 1.3) * .05 + F.walk * .04, L = [.12, .02, .2, .06, .15][n];
    F.bone(F.P(-.4, s2, .5), F.P(-.47 - sw, s2 * 1.12, L), .08, .05, n % 2 ? [96, 22, 32] : CAPE); }
  F.ball(F.P(0, 0, .9), .36, PL, 'plate', true); F.ball(F.P(0, 0, 1.2), .34, PL, 'plate', true);
  if (!F.fl) { partMarks(F.P(0, 0, 1.2), .34 * F.S * F.sq, 41, { scratches: 5, hlC: [222, 224, 236], cracks: 2, crackC: [46, 48, 62] }); partMarks(F.P(0, 0, .9), .36 * F.S * F.sq, 43, { scratches: 3, hlC: [222, 224, 236], patches: 2, patchC: [70, 60, 66] }); }   // 긁힌 자국과 그을음
  F.block(.28, 0, 1.08, .05, .25, .26, PL);
  { const sc = F.P(.33, 0, 1.12);   // 가슴 구멍 속 등불 조각: the breastplate is broken open over the fire that wears it
    for (let n = 0; n < 7; n++) { const a = n / 7 * 6.283; F.ball(F.P(.33, Math.cos(a) * .12, 1.12 + Math.sin(a) * .12), .045, [44, 40, 52], 'rough'); }
    drawLampShard(sc, .1 * F.S * F.sq, [Math.cos(e.yaw) * .8, Math.sin(e.yaw) * .8, .5], dz ? .4 : 1); }
  for (const sd of [-1, 1]) {   // 견갑: shoulder plates with a gold rim
    F.ball(F.P(0, sd * .42, 1.36), .21, PL, 'plate', true);
    for (let n = 0; n < 6; n++) { const a = -1.3 + n * .52; F.ball(F.P(Math.sin(a) * .2, sd * (.44 + Math.cos(a) * .12), 1.24), .035, GOLD, 'gloss'); }
  }
  F.ball(F.P(0, 0, 1.58), .2, PL, 'plate', true);
  F.block(.13, 0, 1.56, .07, .15, .07, [40, 38, 48], 'plate', false);   // 면갑
  if (lit) glowing(() => F.bone(F.P(.2, -.1, 1.6), F.P(.2, .1, 1.6), .025, .025, SHARD_C[1]), dim);   // 눈구멍 틈의 불빛
  if (lit && Math.random() < .25) bodySpark(F.P(.1, (Math.random() - .5) * .2, 1.7), Math.random() < .5 ? [255, 200, 110] : [255, 140, 60], 1.6, .5);
  for (let k = 0; k < 5; k++) { const a = (k - 2) * .35; F.ball(F.P(Math.cos(a) * .17, Math.sin(a) * .17, 1.78 + (k % 2) * .05), .05, GOLD, 'gloss'); }
  const sa = e.state === 'spin' ? F.t * 14 : 0;
  const shf = shut ? .55 : .25, shs = shut ? 0 : -.45, sz = dz ? .2 : .95;   // the shield: in front when shut, on the arm otherwise, dropped when dazed
  { const ca = Math.cos(sa), sn = Math.sin(sa), at = (f, s2, h) => F.P(f * ca - s2 * sn, f * sn + s2 * ca, h);   // 탑 방패: one flat slab with a gold frame
    const c = at(shf, shs, sz), d = (p, q) => [(q[0] - p[0]), (q[1] - p[1]), (q[2] - p[2])];
    const A = d(c, at(shf + .07, shs, sz)), B = d(c, at(shf, shs + .36, sz)), Hh = d(c, at(shf, shs, sz + .58));
    obb(c, A, B, Hh, F.C(GOLD), 'plate');
    obb(at(shf + .02, shs, sz), A, B.map(v => v * .82), Hh.map(v => v * .86), F.C([140, 40, 50]), 'cloth');
    if (!shut && !dz) { F.bone(F.P(0, -.42, 1.2), at(shf - .04, shs, sz + .05), .07, .06, PL); F.ball(at(shf - .05, shs, sz + .05), .08, PL, 'plate'); } }   // 방패 든 팔
  F.bone(F.P(0, .4, 1.15), F.P(.6, .45, .6), .07, .06, PL); F.ball(F.P(.6, .45, .6), .08, PL, 'plate');
  if (lit) emberBall(F.P(.32, .44, .9), .045 * F.S, -1 + dim);   // 팔꿈치 F.bone(F.P(.6, .45, .6), F.P(1.3, .45, .8), .04, .03, [200, 200, 210], 'gloss');
  castShadow(e.x, e.y, F.z + 1.6, 1.2, 1, 0);
}
// 용암 슬라임: a glowing blob of molten rock with a dark crust, drips running down; small ones are half the size
function drawLavaSlime(e) {
  const F = mobFrame(e, e.child ? .6 : 1), t = F.t;
  let h = 0, hp = { sv: 1, sw: 1 }; if (e.state === 'chase') { hp = hopShape((e.hop || 0) % 1); h = hp.z * .3; }
  if (e.state !== 'spawn') hopLand(e, !!hp.air, .5 * F.S, [120, 60, 40]);
  const sw = e.state === 'aim' ? 1.15 : 1, wob = 1 + Math.sin(t * 6 + e.bob) * .05;
  { const c = F.P(0, 0, h - .13); blob(c[0], c[1], c[2], .48 * sw * wob * F.S, hp.sv, hp.sw, F.C([230, 100, 40], true), 'gloss', Math.cos(e.yaw), Math.sin(e.yaw)); }
  F.ball(F.P(-.05, 0, .55 + h), .36 * sw, [255, 170, 70], 'gloss', true);
  for (let k = 0; k < 5; k++) { const a = k * 1.3 + e.bob; F.ball(F.P(Math.cos(a) * .32, Math.sin(a) * .32, .6 + h + (k % 2) * .1), .12, [60, 40, 36], 'rough'); }   // crust
  for (const sd of [-1, 1]) F.ball(F.P(.38, sd * .12, .55 + h), .05, [40, 20, 10]);
  const dr = (t * 1.5 + e.bob) % 1; F.ball(F.P(-.1, .3, .4 - dr * .35 + h), .05, [255, 200, 90], 'gloss');
  drawTongue(e, F.P(.45, 0, .4), TONGUE(e));
  castShadow(e.x, e.y, F.z + .4, .45 * F.S, 1, 0);
}
// 재 까마귀: a black crow, ragged wings, an ember held in the beak
function drawAshCrow(e) {
  const F = mobFrame(e, 1), fl = Math.sin((e.flap || F.t * 14) * 1.1);
  const zz = BAT_Z + Math.sin((e.flap || 0) * .3 + e.bob) * .15 - (e.state === 'swoop' ? .8 : 0);
  const Q = (f, s2, h) => { const p = F.P(f, s2, 0); p[2] = zz + h; return p; };
  const BK = [34, 30, 36];
  sphere(...Q(0, 0, 0), .2, F.C(BK, true), 'fur'); sphere(...Q(.24, 0, .08), .12, F.C(BK, true), 'fur');
  capsule(Q(.32, 0, .07), Q(.5, 0, .02), .045, .01, () => F.C([90, 80, 60]), 'solid');
  sphere(...Q(.5, 0, .02), .04, [255, 160, 60], 'gloss');
  for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) capsule(Q(0, sd * .1, .02), Q(-.1 - k * .08, sd * (.45 + k * .05), .1 + fl * .35 - k * .04), .05, .02, () => F.C(k === 3 ? [70, 66, 70] : BK), 'solid');
  capsule(Q(-.15, 0, 0), Q(-.42, 0, -.06), .08, .03, () => F.C(BK), 'solid');
  castShadow(e.x, e.y, 0, .3, 2, 0);
}
// 흑요석 골렘: a hunched heap of black glass blocks, purple glints on the edges, lava in the seams
function drawObsidianGolem(e) {
  const F = mobFrame(e, 1.15), OB = [36, 30, 46], GL = [130, 100, 180], LV = [255, 120, 50];
  const lean = e.state === 'charge' ? .3 : 0;
  for (const sd of [-1, 1]) { F.ball(F.P(F.walk * .1 * sd, sd * .3, .2), .18, OB, 'gloss'); }
  F.ball(F.P(lean * .4, 0, .65), .42, OB, 'ice', true);
  F.ball(F.P(.2 + lean, 0, .9), .26, OB, 'ice', true);
  for (const sd of [-1, 1]) { F.ball(F.P(.05 + lean * .5, sd * .45, .85), .2, OB, 'gloss'); F.ball(F.P(.35 + lean, sd * .5, .35), .2, OB, 'gloss'); }
  for (let k = 0; k < 4; k++) F.ball(F.P(-.1 + k * .1, (k % 2 ? 1 : -1) * .2, .95 + k * .04), .05, GL, 'gloss');
  F.bone(F.P(-.2, -.25, .55), F.P(.2, .2, .7), .03, .03, LV);
  F.ball(F.P(.42 + lean, 0, .98), .05, LV, 'gloss');
  castShadow(e.x, e.y, F.z + .8, .55, 1, 0);
}
// 분화구 지기 (정예): a low mound of black rock with a small crater on its back that glows as it heats
function drawCraterKeeper(e) {
  const F = mobFrame(e, 1.6), heat = e.state === 'heat' ? 1 - e.t / 2.4 : e.state === 'vent' ? .3 : .1;
  const RK = [56, 48, 50], HOT = [lerp(120, 255, heat), lerp(50, 200, heat), lerp(30, 90, heat)];
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; F.ball(F.P(Math.cos(a) * .35, Math.sin(a) * .35, .25), .2, RK, 'rough'); }
  F.ball(F.P(0, 0, .4), .45, RK, 'rough', true);
  F.ball(F.P(-.05, 0, .72), .22, HOT, 'gloss');
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; F.ball(F.P(Math.cos(a) * .25, Math.sin(a) * .25, .78), .1, RK, 'rough'); }
  F.ball(F.P(.45, 0, .45), .17, RK, 'rough', true); for (const sd of [-1, 1]) F.ball(F.P(.58, sd * .08, .5), .04, HOT, 'gloss');
  if (heat > .3 && !F.fl && Math.random() < .5) G.sparks.push({ x: e.x, y: e.y, z: 1.2 * F.S, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 3, t: 0, life: .4, color: [255, 180, 70], small: true });
  castShadow(e.x, e.y, F.z + .7, .8, 1, 0);
}
// 재의 군주 (보스): a tall robed shape of ash with a molten crown, hands of slag; it raises both for the slam
function drawAshLord(e) {
  const F = mobFrame(e, 1.9), ASH = [70, 64, 66], DK = [40, 36, 40], LV = [255, 130, 50];
  const raise = e.state === 'slamW' ? clamp(1 - e.t / .95, 0, 1) : e.state === 'summonW' || e.state === 'iceW' ? .6 : 0, lit = !F.fl && e.state !== 'dead', gro = e.state === 'groggy';
  if (lit) {   // 달궈진 땅: a ring of heat on the ground round its hem
    const pts = [], hot = [], R = 1.05 * F.S, fl = .75 + .25 * Math.sin(F.t * 7);
    for (let n = 0; n < 160; n++) { const a = n * 2.399, d = R * Math.sqrt((n + .5) / 160), q = partProj([e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, .02], 0), k = d / R;
      if (hash(n, (F.t * 5) | 0) < (1 - k * k) * .6 * fl) (k < .55 && n % 3 === 0 ? hot : pts).push([q.sx | 0, q.sy | 0]); }
    drawDots(pts, rgb(150, 60, 30)); drawDots(hot, rgb(255, 140, 60));
  }
  for (let n = 0; n < 8; n++) { const a = n / 8 * 6.283; F.ball(F.P(Math.cos(a) * .45, Math.sin(a) * .45, .2 + Math.abs(Math.sin(F.t * 2 + n)) * .1), .22, n % 2 ? ASH : DK, 'rough'); }
  F.bone(F.P(0, 0, .3), F.P(0, 0, 1.7), .5, .32, ASH, 'cloth');
  if (!F.fl) { partMarks(F.P(0, 0, .7), .46 * F.S * F.sq, 71, { cracks: 4, vert: true, wig: .4, len: 1.5, glow: gro ? [120, 60, 40] : LV, crackC: [30, 24, 26], patches: 3, patchC: [40, 34, 38], rate: 2.4 });   // 용암 솔기와 그을음
    partMarks(F.P(0, 0, 1.3), .38 * F.S * F.sq, 73, { cracks: 3, vert: true, wig: .4, len: 1.4, glow: gro ? [120, 60, 40] : LV, crackC: [30, 24, 26], rate: 2.4 }); }
  for (const sd of [-1, 1]) F.ball(F.P(-.02, sd * .38, 1.6), .2, ASH, 'rough', true);   // 재 망토 어깨
  { const sc = F.P(.32, 0, 1.38);   // 녹은 심장: the shard it swallowed burns in a hole in its chest
    for (let n = 0; n < 6; n++) { const a = n / 6 * 6.283 + .5; F.ball(F.P(.3, Math.cos(a) * .14, 1.38 + Math.sin(a) * .14), .06, [90, 50, 40], 'rough'); }
    if (lit) emberBall(F.P(.27, 0, 1.38), .13 * F.S * F.sq, gro ? -1 : 0);
    drawLampShard(sc, .1 * F.S * F.sq, [Math.cos(e.yaw) * .8, Math.sin(e.yaw) * .8, .5], gro ? .3 : 1.2); }
  F.ball(F.P(0, 0, 1.9), .3, DK, 'rough', true);
  for (const sd of [-1, 1]) F.ball(F.P(.25, sd * .1, 1.92), .05, LV, 'gloss');
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, tip = F.P(Math.cos(a) * .25, Math.sin(a) * .25, 2.4 + (k % 2) * .12);
    F.bone(F.P(Math.cos(a) * .2, Math.sin(a) * .2, 2.1), tip, .05, .02, LV, 'gloss');
    if (lit) { const fl = Math.abs(Math.sin(F.t * 9 + k * 1.7)); glowing(() => F.bone(tip, F.P(Math.cos(a) * .27, Math.sin(a) * .27, 2.5 + (k % 2) * .12 + fl * .14), .035, .01, SHARD_C[1]), -1); } }   // 왕관 끝의 불꽃
  for (const sd of [-1, 1]) {
    const sh = F.P(0, sd * .45, 1.55), hand = raise ? F.P(.2, sd * .4, 1.6 + raise * 1.3) : F.P(.45, sd * .6, .8);
    F.bone(sh, hand, .14, .1, ASH); F.ball(hand, .18, [90, 50, 40], 'rough'); F.ball(hand, .1, LV, 'gloss');
    if (lit && !raise) { const dr = (F.t * .9 + (sd > 0 ? .5 : 0)) % 1; emberBall(F.P(.45, sd * .6, .62 - dr * .55), (.05 - dr * .02) * F.S, -1); }   // 손에서 떨어지는 쇳물
  }
  if (lit && Math.random() < .4) bodySpark(F.P(0, 0, 2.4), [255, 180, 80], 2);
  castShadow(e.x, e.y, F.z + 2.4, 1.4, 1, 0);
}
// 천둥 깃털 새: a big blue bird with yellow-tipped wings and a crest that sparks
function drawThunderbird(e) {
  const F = mobFrame(e, 1.2), fl = Math.sin((e.flap || F.t * 10) * 1.1);
  const zz = BAT_Z + .3 + Math.sin((e.flap || 0) * .3 + e.bob) * .15 - (e.state === 'swoop' ? 1 : 0);
  const Q = (f, s2, h) => { const p = F.P(f, s2, 0); p[2] = zz + h; return p; };
  const BL = [70, 100, 170], YL = [255, 230, 110];
  sphere(...Q(0, 0, 0), .26, F.C(BL, true), 'fur'); sphere(...Q(.3, 0, .1), .15, F.C([90, 120, 190], true), 'solid');
  capsule(Q(.42, 0, .1), Q(.62, 0, .04), .05, .01, () => F.C(YL), 'solid');
  for (let k = 0; k < 3; k++) capsule(Q(.25, 0, .22), Q(.1 - k * .08, 0, .45 + k * .05), .03, .01, () => F.C(YL), 'solid');
  for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) capsule(Q(0, sd * .12, .05), Q(-.05 - k * .09, sd * (.55 + k * .08), .12 + fl * .45 - k * .03), .06, .02, () => F.C(k > 2 ? YL : BL), 'solid');
  capsule(Q(-.2, 0, 0), Q(-.6, 0, -.05), .1, .04, () => F.C(BL), 'solid');
  castShadow(e.x, e.y, 0, .4, 2, 0);
}
// 번개돌 파수꾼: a standing slab of grey stone on stubby feet, a yellow rune glowing on its face
function drawRuneStone(e) {
  const F = mobFrame(e, 1.1), ST = [120, 126, 150], DK = [80, 84, 104], RU = [255, 236, 130];
  const lean = e.state === 'charge' ? .25 : 0;
  for (const sd of [-1, 1]) F.ball(F.P(F.walk * .12 * sd, sd * .22, .12), .14, DK, 'rough');
  F.bone(F.P(lean * .2, 0, .25), F.P(lean * .6, 0, 1.6), .32, .26, ST);
  F.ball(F.P(lean * .6, 0, 1.65), .26, DK, 'rough', true);
  const rq = [[0, 1.3], [0, 1.1], [0, .9], [-.1, 1.15], [.1, 1.15]];
  for (const [s2, h] of rq) F.ball(F.P(.3 + lean * .45, s2, h), .05, e.link ? [255, 255, 220] : RU, 'gloss');
  castShadow(e.x, e.y, F.z + 1.2, .45, 1, 0);
}
// 바람 정령: no body, just white ribbons of wind turning round a pale core
function drawWindSprite(e) {
  const t = G.time, z = 1.1 + Math.sin(t * 2 + e.bob) * .15, fl = e.flash > 0, k = e.state === 'cast' ? 1 + (1 - e.t / .8) * .6 : 1;
  sphere(e.x, e.y, z, .14, fl ? FLASH : [230, 250, 255], 'gloss');
  for (let r = 0; r < 3; r++) for (let n = 0; n < 9; n++) {
    const a = t * (3 + r) + n * .7 + r * 2, rad = (.25 + r * .12) * k;
    sphere(e.x + Math.cos(a) * rad, e.y + Math.sin(a) * rad, z - .25 + r * .22 + n * .02, .05 - n * .003, fl ? FLASH : r === 1 ? [190, 220, 230] : [240, 252, 255], 'solid');
  }
  castShadow(e.x, e.y, z, .25, 1, .4);
}
// 폭풍 부르는 사제 (정예): a hooded priest in storm-blue robes, a staff topped by a crackling orb
function drawStormPriest(e) {
  const F = mobFrame(e, 1.35), RB = [60, 70, 120], TR = [220, 210, 140];
  for (let n = 0; n < 7; n++) { const a = n / 7 * 6.283; F.ball(F.P(Math.cos(a) * .3, Math.sin(a) * .3, .15), .15, RB, 'cloth', true); }
  F.bone(F.P(0, 0, .2), F.P(0, 0, 1.3), .32, .2, RB, 'cloth');
  F.ball(F.P(0, 0, 1.45), .2, [40, 46, 80], 'solid', true); F.bone(F.P(0, 0, 1.55), F.P(-.12, 0, 1.85), .14, .02, RB);
  F.ball(F.P(.16, 0, 1.43), .06, [200, 230, 255], 'gloss');
  F.bone(F.P(-.2, -.22, 1.2), F.P(.2, .22, 1.2), .03, .03, TR);
  const lift = e.state === 'charge' ? .3 : 0;
  F.bone(F.P(.25, .32, .1), F.P(.3, .34, 1.9 + lift), .03, .03, [90, 70, 50]);
  F.ball(F.P(.3, .34, 2 + lift), .13, [255, 245, 170], 'gloss');
  castShadow(e.x, e.y, F.z + 1.2, .5, 1, 0);
}
// 번개빛 수호자 (보스): an armoured guardian hovering on four light-feather wings, a halo turning over its head
function drawStormGuardian(e) {
  const t = G.time, dead = e.state === 'dead', k = dead ? Math.max(.05, Math.min(1, e.t / .35)) : e.state === 'blinkW' ? Math.max(.1, e.t / .55) : 1, Z = 1.6, fl = e.flash > 0;
  const hover = .5 + Math.sin(t * 1.8) * .12 - (e.state === 'groggy' ? .4 : 0);
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (a, b, c) => [e.x + (fx * a + sx * b) * Z, e.y + (fy * a + sy * b) * Z, (c + hover) * Z * k];
  const C = c => fl ? FLASH : (/W$/.test(e.state) && Math.floor(t * 12) % 2) ? [255, 250, 200] : c;
  const AR = [190, 200, 230], GD = [255, 220, 110], gro = e.state === 'groggy';
  for (let n = 0; n < 4; n++) capsule(P(0, 0, .25 - n * .16), P(Math.sin(t * 3 + n) * .05, Math.cos(t * 2.4 + n) * .05, .1 - n * .16), (.2 - n * .045) * Z * k, (.16 - n * .04) * Z * k, () => C(n % 2 ? [220, 236, 255] : [170, 200, 250]), 'gloss');   // 빛으로 흩어지는 아랫몸
  capsule(P(0, 0, .2), P(0, 0, 1.2), .3 * Z * k, .26 * Z * k, () => C(AR), 'plate');
  for (let n = 0; n < 8; n++) { const a = n / 8 * 6.283; sphere(...P(Math.cos(a) * .3, Math.sin(a) * .3, .3), .09 * Z * k, C(n % 2 ? AR : [150, 160, 196]), 'plate'); }   // 허리 갑편
  for (let n = 0; n < 5; n++) sphere(...P(.29, (n - 2) * .08, .95 - Math.abs(n - 2) * .03), .03 * Z * k, C(GD), 'gloss');   // 가슴 금테
  for (const sd of [-1, 1]) {   // 견갑과 두 팔: one holds the spear, one is open toward you
    sphere(...P(0, sd * .32, 1.15), .15 * Z * k, C(AR), 'plate');
    for (let n = 0; n < 4; n++) sphere(...P(-.06 + n * .05, sd * .43, 1.08), .025 * Z * k, C(GD), 'gloss');
    const hand = sd > 0 ? P(.24, .38, 1.0) : P(.3, -.36, .78 + Math.sin(t * 2) * .05);
    capsule(P(0, sd * .34, 1.05), hand, .07 * Z * k, .06 * Z * k, () => C(AR), 'plate'); sphere(...hand, .075 * Z * k, C([150, 160, 196]), 'plate');
  }
  sphere(...P(0, 0, 1.45), .2 * Z * k, C(AR), 'plate'); sphere(...P(.15, 0, 1.45), .07 * Z * k, C([120, 220, 255]), 'gloss');
  for (const sd of [-1, 1]) capsule(P(-.02, sd * .17, 1.55), P(-.2, sd * .26, 1.78), .035 * Z * k, .01 * Z * k, () => C(GD), 'gloss');   // 투구 날개
  for (let n = 0; n < 12; n++) { const a = n / 12 * 6.283 + t; sphere(...P(Math.cos(a) * .28, Math.sin(a) * .28, 1.85), .04 * Z * k, C(GD), 'gloss'); }
  if (k > .5) drawLampShard(P(0, 0, 1.86 + Math.sin(t * 2.6) * .03), .085 * Z * k, [Math.sin(t) * .3, Math.cos(t) * .3, .9], gro ? .3 : 1);   // 후광 속에 지키는 등불 조각
  for (const sd of [-1, 1]) for (let w = 0; w < 2; w++) for (let f = 0; f < 5; f++) {
    const fl2 = Math.sin(t * 4 + w) * .15;
    capsule(P(-.1, sd * .2, 1.1 - w * .3), P(-.3 - f * .05, sd * (.6 + f * .12), 1.5 - w * .5 + fl2 - f * .06), .06 * Z * k, .02 * Z * k, () => C(f > 2 ? GD : [240, 240, 255]), 'solid');
  }
  capsule(P(.2, .35, .6), P(.35, .4, 2.2), .03 * Z, .03 * Z, () => C([255, 245, 180]), 'gloss');
  capsule(P(.32, .33, 2.12), P(.38, .47, 2.12), .025 * Z, .025 * Z, () => C(GD), 'gloss'); capsule(P(.35, .4, 2.2), P(.37, .41, 2.45), .05 * Z, .01 * Z, () => C([255, 252, 230]), 'gloss');   // 창날
  // 날개 사이 번개: arcs jump between the feather tips, a new path every few frames
  if (!dead && !fl && k > .5 && !gro) {
    const seed = Math.floor(t * 14), arcs = [], core = [];
    for (let w = 0; w < 2; w++) {
      const fl2 = Math.sin(t * 4 + w) * .15, a = partProj(P(-.5, -1.08, 1.26 - w * .5 + fl2), 0), b = partProj(P(-.5, 1.08, 1.26 - w * .5 + fl2), 0);
      if (hash(seed, w) < .35) continue;
      const n = Math.max(4, Math.hypot(b.sx - a.sx, b.sy - a.sy) / 3 | 0);
      for (let i = 0; i <= n; i++) { const u = i / n, j = (hash(seed + i, w * 7) - .5) * 10 * Math.sin(u * Math.PI), x = lerp(a.sx, b.sx, u) | 0, y = (lerp(a.sy, b.sy, u) + j) | 0; core.push([x, y]); arcs.push([x + 1, y], [x, y + 1]); }
    }
    drawDots(arcs, rgb(140, 190, 255)); drawDots(core, rgb(250, 252, 255));
  }
  if (!dead && k > .5) { castShadow(e.x, e.y, 1.6 * Z, 1.2, 1, .4); castShadow(e.x, e.y, 0, .9, 2, .4); }
}
// 떠도는 점: seven fat dither dots orbiting one another, coloured by the element it holds now
function drawMote(e) {
  const t = G.time, z = 1 + Math.sin(t * 2.5 + e.bob) * .2, fl = e.flash > 0, pal = MOTE_PAL[e.elemI || 0];
  sphere(e.x, e.y, z, .13, fl ? FLASH : pal[2], 'gloss');
  for (let n = 0; n < 7; n++) { const a = t * 2 + n * .9, b = t * 1.3 + n * 2.1, r = .32; sphere(e.x + Math.cos(a) * r * Math.cos(b), e.y + Math.sin(a) * r, z + Math.sin(b) * r * .6, .08, fl ? FLASH : pal[n % 2 ? 1 : 0], 'solid'); }
  castShadow(e.x, e.y, z, .25, 1, .4);
}
// 거울 그림자: a crouched shadow of a person, flat black, two white eyes, edges flickering
function drawMirrorShade(e) {
  const F = mobFrame(e, 1), SH = [18, 16, 30], ED = [70, 64, 110];
  const lunge = e.state === 'bite' ? .35 : e.state === 'crouch' ? -.15 : 0;
  legs2(F, .5, .13, SH, .08);
  F.bone(F.P(lunge * .3, 0, .55), F.P(.1 + lunge, 0, 1.05), .2, .17, SH);
  F.ball(F.P(.15 + lunge, 0, 1.3), .17, SH, 'solid', true);
  for (const sd of [-1, 1]) { F.ball(F.P(.3 + lunge, sd * .07, 1.33), .035, [250, 250, 255]); F.bone(F.P(.1 + lunge, sd * .22, 1), F.P(.45 + lunge * 2, sd * .25, .75), .05, .04, SH); }
  if (!F.fl) { const pts = []; for (let k = 0; k < 6; k++) { const q = project(...F.P((Math.random() - .5) * .4, (Math.random() - .5) * .5, .3 + Math.random() * 1.1)); pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, rgb(...ED)); }
  castShadow(e.x, e.y, F.z + .9, .35, 1, 0);
}
// 깨진 별 조각: a spiky crystal star tumbling end over end, pale violet with a hot white heart
function drawStarShard(e) {
  const F = mobFrame(e, 1), t = F.t, spin = t * (e.state === 'charge' ? 14 : 3) + e.bob;
  const z0 = .7 + Math.sin(t * 3 + e.bob) * .08;
  F.ball(F.P(0, 0, z0), .18, [255, 250, 230], 'gloss', true);
  for (let k = 0; k < 6; k++) { const a = spin + k / 6 * 6.283, b = k % 2 ? .5 : -.5; F.bone(F.P(0, 0, z0), F.P(Math.cos(a) * .55, Math.sin(a) * .2 * b, z0 + Math.sin(a) * .45), .12, .02, k % 2 ? [190, 160, 250] : [150, 120, 230], 'gloss'); }
  castShadow(e.x, e.y, z0, .35, 1, .2);
}
// 별자리 파수꾼 (정예): five stones floating in a ring, joined by lines of light; the shield bubble shows its element
function drawConstellation(e) {
  const t = G.time, fl = e.flash > 0, S = 1.5, heat = e.state === 'heat' ? 1 - e.t / 2.4 : 0;
  const el = ['fire', 'cold', 'light'][Math.floor(t / 3 + e.bob) % 3], ec = ELEM_C[el];
  const pts = [];
  for (let k = 0; k < 5; k++) {
    const a = t * .6 + k / 5 * 6.283, z = 1.1 + Math.sin(t * 2 + k) * .15;
    const x = e.x + Math.cos(a) * .7 * S, y = e.y + Math.sin(a) * .7 * S;
    sphere(x, y, z, .2, fl ? FLASH : [80, 70, 120], 'rough'); sphere(x, y, z + .12, .07, fl ? FLASH : [255, 250, 230], 'gloss');
    const q = project(x, y, z + .1); pts.push([q.sx, q.sy]);
  }
  const line = [];
  for (let k = 0; k < 5; k++) { const a = pts[k], b = pts[(k + 2) % 5], n = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < n; i += 2) line.push([a[0] + (b[0] - a[0]) * i / n | 0, a[1] + (b[1] - a[1]) * i / n | 0]); }
  drawDots(line, rgb(220, 210, 255));
  sphere(e.x, e.y, 1.1, .35 + heat * .2, fl ? FLASH : [lerp(ec[0], 255, heat), lerp(ec[1], 255, heat), lerp(ec[2], 255, heat)], 'gloss');
  castShadow(e.x, e.y, 1.1, .8, 1, .4);
}
// 틈을 지키는 것 (마지막 보스): one huge eye in a crack of night, rings of broken star turning round it, three arms of light
function drawRiftWarden(e) {
  const t = G.time, dead = e.state === 'dead', k = dead ? Math.max(.05, Math.min(1, e.t / .35)) : 1, fl = e.flash > 0, Z = 1.8;
  const z = (2 + Math.sin(t * 1.4) * .2) * Z * k - (e.state === 'groggy' ? 1 : 0) + (e.jz || 0);
  const C = c => fl ? FLASH : (/W$/.test(e.state) && Math.floor(t * 12) % 2) ? [255, 120, 140] : c;
  sphere(e.x, e.y, z, .85 * Z * k, C([20, 14, 40]), 'gloss');
  sphere(e.x + Math.cos(e.yaw) * .45 * Z, e.y + Math.sin(e.yaw) * .45 * Z, z + .1, .42 * Z * k, C([240, 230, 255]), 'gloss');
  sphere(e.x + Math.cos(e.yaw) * .72 * Z, e.y + Math.sin(e.yaw) * .72 * Z, z + .12, .18 * Z * k, C([30, 10, 60]), 'gloss');
  for (let r = 0; r < 2; r++) for (let n = 0; n < 14; n++) {
    const a = t * (r ? -.7 : .5) + n / 14 * 6.283, R = (1.3 + r * .45) * Z * k;
    sphere(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, z + Math.sin(a * 2 + r) * .3, .13, C(n % 3 === 0 ? ELEM_C.fire : n % 3 === 1 ? ELEM_C.cold : ELEM_C.light), 'gloss');
  }
  for (let a3 = 0; a3 < 3; a3++) { const a = a3 / 3 * 6.283 + t * .3; capsule([e.x, e.y, z - .3], [e.x + Math.cos(a) * 1.6 * Z, e.y + Math.sin(a) * 1.6 * Z, .2], .14 * Z * k, .03, () => C([170, 140, 240]), 'solid'); }
  if (e.riftShield > 0 && !dead) { const pts = []; for (let a = 0; a < 6.283; a += .06) { const q = project(e.x + Math.cos(a) * 1.9 * Z, e.y + Math.sin(a) * 1.9 * Z, z + Math.sin(a * 3 + t * 4) * .4); if (bayerAt(q.sx | 0, q.sy | 0) < .7) pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, rgb(255, 224, 130)); }
  if (!dead) { castShadow(e.x, e.y, z, 1.6, 1, .4); castShadow(e.x, e.y, 0, 1.4, 2, .4); }
}
// 서리 늑대: a lean grey-white wolf with a thick ruff, longer legs and muzzle than the fox; head up when it howls
function drawFrostWolf(e) {
  const F = mobFrame(e, 1.15), FUR = [190, 200, 214], DK = [96, 108, 128];
  const crouch = e.state === 'crouch' ? -.12 : 0, bite = e.state === 'bite' ? .2 : 0, howl = e.state === 'howl';
  const g = e.stride || F.t * 8, run = /chase|retreat|back/.test(e.state || '') ? 1 : .12, bob = Math.abs(Math.sin(g)) * .08 * run, pitch = Math.sin(g) * .08 * run;
  const FP = F.P; F.P = (f, s2, h) => FP(f, s2, h > .2 ? h + bob + f * pitch : h);
  for (const [f, sd, ph, hind] of [[.25, -1, 0, 0], [.25, 1, .55, 0], [-.3, -1, Math.PI, 1], [-.3, 1, Math.PI + .55, 1]]) quadLeg(F.P, f, sd * .13, .45 + crouch, g, ph, run, .55, .06 * F.S, .04 * F.S, () => F.C(DK), 'solid', hind);
  F.bone(F.P(-.38, 0, .55 + crouch), F.P(.3 + bite, 0, .6 + crouch), .2, .21, FUR, 'fur');
  F.ball(F.P(.32 + bite, 0, .72 + crouch), .25, [226, 232, 240], 'fur', true);   // ruff
  const hz = howl ? .45 : 0;
  F.ball(F.P(.55 + bite, 0, .82 + crouch + hz), .15, FUR, 'fur', true);
  F.bone(F.P(.6 + bite, 0, .8 + crouch + hz), F.P(.82 + bite - hz * .3, 0, .76 + crouch + hz * 1.6), .08, .05, FUR);
  for (const sd of [-1, 1]) { F.bone(F.P(.5 + bite, sd * .08, .92 + crouch + hz), F.P(.48 + bite, sd * .1, 1.1 + crouch + hz), .04, .01, DK); F.ball(F.P(.7 + bite, sd * .06, .88 + crouch + hz), .025, [40, 60, 100]); }
  F.bone(F.P(-.38, 0, .58), F.P(-.75, 0, .4 + Math.sin(F.t * 6) * .05), .08, .04, [226, 232, 240]);
  castShadow(e.x, e.y, F.z + .6, .45, 1, 0);
}
// 얼음 갑충 → 얼음 골렘 모습: a squat body of packed ice blocks, stubby legs, icicles along the back
function drawIceGolem(e) {
  const F = mobFrame(e, 1.1), IC = [150, 196, 230], WH = [230, 244, 255], DK = [80, 110, 150];
  const lean = e.state === 'charge' ? .3 : 0, stun = e.state === 'stun';
  for (const [f, sd] of [[.2, -1], [.2, 1], [-.2, -1], [-.2, 1]]) F.ball(F.P(f + F.walk * .08 * sd, sd * .3, .15), .15, DK, 'gloss');
  F.ball(F.P(lean * .3, 0, .5), .42, IC, 'ice', true);
  F.ball(F.P(.32 + lean, 0, .55), .22, IC, 'ice', true);
  for (const sd of [-1, 1]) F.ball(F.P(.48 + lean, sd * .09, .6), .04, stun ? [80, 80, 90] : [40, 80, 140], 'gloss');
  for (let k = 0; k < 5; k++) F.bone(F.P(-.25 + k * .12, (k % 2 ? .1 : -.1), .8), F.P(-.3 + k * .12, (k % 2 ? .12 : -.12), 1.15 + (k % 2) * .12), .07, .01, WH, 'gloss');
  castShadow(e.x, e.y, F.z + .7, .5, 1, 0);
}
// 서리 두꺼비 (정예): the marsh toad's frost cousin, white and blue, with a ridge of icicles down its back
function drawFrostToad(e) {
  drawToad(e);
  const S = 1.65, fx = Math.cos(e.yaw), fy = Math.sin(e.yaw);
  if (e.state === 'dead') return;
  for (let k = 0; k < 5; k++) { const f = -.3 + k * .12; capsule([e.x + fx * f * S, e.y + fy * f * S, .7 * S], [e.x + fx * (f - .05) * S, e.y + fy * (f - .05) * S, (1 + (k % 2) * .15) * S], .06 * S, .01, () => e.flash > 0 ? FLASH : [220, 240, 255], 'gloss'); }
}
// 서리 거인 이스베른 (보스): a bearded giant of blue ice in a horned helm, an icicle club in one fist
function drawFrostGiant(e) {
  const F = mobFrame(e, 1.85), IC = [150, 196, 230], DK = [70, 100, 140], WH = [236, 244, 252], HM = [110, 116, 130];
  const raise = e.state === 'slamW' ? clamp(1 - e.t / .95, 0, 1) : e.state === 'iceW' || e.state === 'summonW' ? .6 : 0, gro = e.state === 'groggy' ? -.3 : 0;
  legs2(F, 1.1 + gro, .42, DK, .26);
  F.ball(F.P(0, 0, 1.6 + gro), .85, IC, 'ice', true);
  if (!F.fl) partMarks(F.P(0, 0, 1.6 + gro), .85 * F.S * F.sq, 61, { cracks: 5, wig: .5, crackC: [96, 140, 186], scratches: 2, hlC: [244, 250, 255] });   // 얼음 금
  { const ic = [200, 232, 250], n0 = v => v < 0;   // 가슴의 얼음 결정, 그 속에 박힌 등불 조각
    for (const [s2, h, ds, dh, r] of [[-.2, 1.85, -.5, .5, .1], [.18, 1.9, .45, .6, .09], [-.16, 1.5, -.55, -.35, .08], [.2, 1.52, .5, -.4, .085], [.02, 2.02, .05, .8, .08]])   // 얼음 결정 무더기
      F.bone(F.P(.74, s2 * .8, h + gro), F.P(.98 + Math.abs(ds) * .08, s2 * .8 + ds * .36, h + gro + dh * .36), r * 1.3, .02, n0(s2) ? ic : [230, 246, 255], 'ice');
    drawLampShard(F.P(.9, 0, 1.72 + gro), .15 * F.S * F.sq, [Math.cos(e.yaw) * .8, Math.sin(e.yaw) * .8, .5], gro ? .3 : .8); }
  F.ball(F.P(.05, 0, 2.35 + gro), .55, IC, 'ice', true);
  F.ball(F.P(.35, 0, 2.75 + gro), .3, WH, 'fur');
  for (let k = 0; k < 6; k++) F.bone(F.P(.45, (k - 2.5) * .08, 2.65 + gro), F.P(.55, (k - 2.5) * .09, 2.05 + gro - (k % 2) * .15), .06, .01, WH, 'gloss');   // icicle beard
  F.ball(F.P(.2, 0, 3.0 + gro), .32, HM, 'plate');
  for (const sd of [-1, 1]) { F.bone(F.P(.2, sd * .28, 3.05 + gro), F.P(.1, sd * .65, 3.45 + gro), .07, .02, WH); F.ball(F.P(.48, sd * .1, 2.85 + gro), .05, [160, 230, 255], 'gloss'); }
  for (let n = 0; n < 7; n++) { const a = -2.4 + n * .8; F.bone(F.P(.2 + Math.cos(a) * .28, Math.sin(a) * .28, 3.16 + gro), F.P(.2 + Math.cos(a) * .3, Math.sin(a) * .3, 3.36 + gro + (n % 2) * .1), .045, .008, WH, 'gloss'); }   // 고드름 관
  for (const sd of [-1, 1]) {
    const sh = F.P(.05, sd * .85, 2.3 + gro), fist = sd > 0 && raise ? F.P(.3, sd * .8, .6 + raise * 3) : F.P(.5, sd * 1.1, .5);
    F.ball(sh, .35, WH, 'fur'); F.bone(sh, fist, .22, .18, IC); F.ball(fist, .3, DK, 'gloss');
    for (let n = 0; n < 3; n++) { const u = .25 + n * .22, q = [lerp(sh[0], fist[0], u), lerp(sh[1], fist[1], u), lerp(sh[2], fist[2], u) - .18 * F.S]; F.bone(q, [q[0], q[1], q[2] - (.3 - n * .06) * F.S], .055, .008, WH, 'gloss'); }   // 팔 밑 고드름
    if (sd > 0) F.bone(fist, [fist[0] + Math.cos(e.yaw) * 1.4 * F.S * .6, fist[1] + Math.sin(e.yaw) * 1.4 * F.S * .6, fist[2] + (raise ? .8 : -.3)], .12, .05, WH, 'gloss');
  }
  castShadow(e.x, e.y, 2.8, 1.9, 1, 0); castShadow(e.x, e.y, 0, 1.5, 2, 0);
}
// 몸 위의 점: where a ball of a creature really lands on screen (the same squash, lean and boss scale sphere() applies)
function partProj(c, r) {
  let x = c[0], y = c[1], z = c[2];
  if (BODY) { const q = BODY(x, y, z, r); x = q[0]; y = q[1]; z = q[2]; r = q[3]; }
  if (MOBSCALE) { const M = MOBSCALE; x = M.x + (x - M.x) * M.k; y = M.y + (y - M.y) * M.k; z *= M.k; r *= M.k; }
  const p = project(x, y, z); return { sx: p.sx, sy: p.sy, d: p.d, rp: r * S, w: [x, y, z] };
}
// 몸의 무늬: cracks (glowing seams if asked), patches (moss, soot, rime) and bright scratches laid over one round part
function partMarks(c, r, seed, o) {
  const q = partProj(c, r), rp = q.rp * .85, st = o.at ? partProj(o.at, 0) : q; if (rp < 2.5) return;
  let h = (seed * 9301 + 49297) % 233280; const rnd = () => (h = (h * 9301 + 49297) % 233280) / 233280;
  const dark = [], glow = [], patch = [], hl = [], pulse = o.glow ? .55 + .45 * Math.sin(G.time * (o.rate || 3) + seed) : 0;
  for (let n = 0; n < (o.cracks || 0); n++) {
    let x = st.sx + (rnd() - .5) * rp * (o.from ? .12 : 1.1), y = st.sy + (rnd() - .5) * rp * (o.from ? .12 : 1.1), a = o.from ? n / o.cracks * 6.283 + rnd() * .6 : o.vert ? (rnd() < .5 ? -1.57 : 1.57) + (rnd() - .5) * .7 : rnd() * 6.283;
    const L = rp * (o.len || 1) * (.6 + rnd() * .7);
    for (let s2 = 0; s2 < L; s2++) { a += (rnd() - .5) * (o.wig || .9); x += Math.cos(a); y += Math.sin(a) * .8; if ((x - q.sx) ** 2 + (y - q.sy) ** 2 > rp * rp) break;
      if (o.glow) { glow.push([x | 0, y | 0]); dark.push([x | 0, (y | 0) + 1]); if (s2 < L * .4 && pulse > .6) glow.push([(x | 0) + 1, y | 0]); } else dark.push([x | 0, y | 0]); }
  }
  for (let n = 0; n < (o.patches || 0); n++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * rp * .7, bx = q.sx + Math.cos(a) * d, by = q.sy + Math.sin(a) * d, br = 1.5 + rnd() * rp * .32;
    for (let k = 0; k < br * br * 2.2; k++) { const a2 = rnd() * 6.283, d2 = Math.sqrt(rnd()) * br; patch.push([(bx + Math.cos(a2) * d2) | 0, (by + Math.sin(a2) * d2 * .8) | 0]); }
  }
  for (let n = 0; n < (o.scratches || 0); n++) { const a = rnd() * 3.14, x0 = q.sx + (rnd() - .5) * rp, y0 = q.sy + (rnd() - .5) * rp, L = 2 + rnd() * rp * .45; for (let s2 = 0; s2 < L; s2++) hl.push([(x0 + Math.cos(a) * s2) | 0, (y0 + Math.sin(a) * s2) | 0]); }
  if (patch.length) dotsOn(q, patch.filter(([x, y]) => (x * 3 + y) % 4), rgb(...o.patchC));
  if (dark.length) dotsOn(q, dark, rgb(...(o.crackC || [30, 24, 20])));
  if (glow.length) { const g = o.glow; dotsOn(q, glow, rgb(g[0] * (.6 + .4 * pulse), g[1] * (.6 + .4 * pulse), g[2] * (.6 + .4 * pulse))); }
  if (hl.length) dotsOn(q, hl, rgb(...(o.hlC || [220, 220, 230])));
}
// dots that sit on a ball's front surface: hidden wherever something nearer already covers it
function dotsOn(q, pts, color) {
  const rw = q.rp / S;
  for (const [sx, sy] of pts) {
    const ix = sx | 0, iy = sy | 0; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
    const dx = (ix + .5 - q.sx) / q.rp, dy = (iy + .5 - q.sy) / q.rp, nn = dx * dx + dy * dy; if (nn > 1) continue;
    const i = iy * W + ix; if (q.d + rw * Math.sqrt(1 - nn) < zb[i] - .06) continue;
    pix[i] = color;
  }
}
// 등불 조각: the stolen piece of the town's lamp, worn where the story says each boss keeps it
const SHARD_C = [[255, 252, 226], [255, 214, 130], [236, 150, 60]];
let SHARD_E = null;   // the creature being drawn, so its shard knows whose it is
function drawLampShard(c, r, dir = [0, 0, 1], halo = 1) {
  if (SHARD_E && SHARD_E.type === 'boss' && SHARD_E.state === 'dead') return;   // 이미 빠져나간 조각
  const t = G.time, fl = .8 + .2 * Math.sin(t * 9 + c[0] * 3) * Math.sin(t * 5.3 + c[1]);
  // the glow first, straight onto whatever is behind it, then the crystal over it
  const q = partProj(c, r), ci = (q.sy | 0) * W + (q.sx | 0); if (SHARD_E) SHARD_E.shardAt = q.w;
  const seen = !(q.sx >= clipX0 && q.sy >= clipY0 && q.sx <= clipX1 && q.sy <= clipY1 && zb[ci] > q.d + q.rp / S * 1.4);   // 몸 뒤로 돌아가면 빛도 가려요
  if (halo > 0 && seen) {
    const R = q.rp * (1.9 + fl * .4) * halo, pts = [], hot = [];
    for (let dy = -Math.ceil(R); dy <= R; dy++) for (let dx = -Math.ceil(R); dx <= R; dx++) {
      const n = (dx * dx + dy * dy) / (R * R); if (n > 1) continue;
      const x = (q.sx + dx) | 0, y = (q.sy + dy) | 0, b = hash(x * 3 + ((t * 6) | 0), y * 5);
      if (b < (1 - n) * (1 - n) * .45 * fl) (n < .2 && b < .35 ? hot : pts).push([x, y]);
    }
    drawDots(pts, rgb(255, 190, 96)); drawDots(hot, rgb(255, 240, 190));
    if (!STILL && Math.random() < .1) G.sparks.push({ x: q.w[0], y: q.w[1], z: q.w[2], vx: (Math.random() - .5) * .8, vy: (Math.random() - .5) * .8, vz: 1.6, t: 0, life: .5, color: [255, 214, 130], small: true });
  }
  const tip = [c[0] + dir[0] * r * 1.6, c[1] + dir[1] * r * 1.6, c[2] + dir[2] * r * 1.6], base = [c[0] - dir[0] * r * .6, c[1] - dir[1] * r * .6, c[2] - dir[2] * r * .6];
  const side = Math.hypot(dir[0], dir[1]) > .3 ? [-dir[1], dir[0], 0] : [1, 0, 0];
  glowing(() => {
    capsule(base, tip, r * .5, r * .08, () => SHARD_C[1], 'solid');
    for (const sd of [-1, 1]) capsule(base, [c[0] + (dir[0] * .7 + side[0] * sd * .75) * r, c[1] + (dir[1] * .7 + side[1] * sd * .75) * r, c[2] + (dir[2] * .7 + .25) * r], r * .32, r * .05, () => SHARD_C[sd > 0 ? 2 : 0], 'solid');   // 깨진 결
  });
}
// 불씨 한 알: a small self-lit ball (a joint where fire shows through, a drip of slag)
function emberBall(c, r, shift = -1) { glowing(() => sphere(c[0], c[1], c[2], r, SHARD_C[1], 'solid'), shift); }
// 불티: a spark from a point of a creature's body, where it really is on screen
function bodySpark(c, col, vz = 2, sp = .8) { if (STILL) return; const w = partProj(c, 0).w; G.sparks.push({ x: w[0], y: w[1], z: w[2], vx: (Math.random() - .5) * sp, vy: (Math.random() - .5) * sp, vz, t: 0, life: .5, color: col, small: true }); }
// 스스로 빛나는 것: draw the parts as usual, then repaint every pixel that won from a bright, warm ramp so no side of it goes dark
const GLOW_RAMP = [[226, 136, 52], [255, 184, 88], [255, 216, 136], [255, 240, 196], [255, 255, 242]].map(c => rgb(...c));
function glowing(fn, shift = 0) {
  const cap = []; capture = cap;
  try { fn(); } finally { capture = null; }
  const idx = new Map(); SHARD_C.forEach((c, k) => rampOf(RECOLOR ? RECOLOR(c) : c).forEach((v, j) => idx.set(v, clamp(j + (k === 0 ? 1 : k === 2 ? -1 : 0) + shift, 0, 4))));
  for (let n = 0; n < cap.length; n += 4) {
    const i = cap[n + 1] * W + cap[n]; if (cap[n + 2] <= zb[i]) continue;
    zb[i] = cap[n + 2]; const j = idx.get(cap[n + 3]); pix[i] = GLOW_RAMP[j == null ? 2 : j];
  }
}
// 검은물 거한 두르감: a fat, heavy-shouldered brute with a gnarled club the size of a log.
// Three blows: an overhead smash that splits the ground in a line, a whirling sweep, and a leap that lands on you.
// 바위판: each slab of the split floor gets its own size, lean and twist so the line reads as broken rock, not a fence
function bruteSlab(x, y, a, t0, sc) { G.spikes.push({ x, y, a: a + (Math.random() - .5) * .5, t: t0, rock: true, sc: sc * 1.5 * (.75 + Math.random() * .5), lean: .35 + Math.random() * .45, side: Math.random() < .5 ? -1 : 1, roll: (Math.random() - .5) * .5, w: .7 + Math.random() * .6 }); }
function bruteSlabs(x, y, a, n, step) { for (let d = 1; d <= n; d++) { const j = (Math.random() - .5) * .5; bruteSlab(x + Math.cos(a) * d * step - Math.sin(a) * j, y + Math.sin(a) * d * step + Math.cos(a) * j, a, -d * .03, 1 - d * .035); } }
function bruteRing(x, y, R, n) { for (let k = 0; k < n; k++) { const a = k / n * 6.283; bruteSlab(x + Math.cos(a) * R, y + Math.sin(a) * R, a, -R * .02, .6); } }
function bruteSmashRocks(e) { const hx = e.x + Math.cos(e.yaw) * 2.6, hy = e.y + Math.sin(e.yaw) * 2.6; bruteSlabs(hx, hy, e.yaw, 9, .85); for (const o of [-.35, .35]) bruteSlabs(hx, hy, e.yaw + o, 4, .8); }
function bruteLandRocks(e) { bruteRing(e.x, e.y, 2, 12); bruteRing(e.x, e.y, 3.1, 18); }
function updateBrute(e, dt, dx, dy, dist, spd) {
  const p = G.player, frac = e.hp / e.maxHp, rage = frac < .5 ? 1.35 : 1, hurt = (m, x, y) => { if (p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * m, x, y, e.lvl, true); };
  for (const s2 of G.spikes) s2.t += dt;
  if (e.state === 'chase') {
    e.cd -= dt * rage;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2.4 * dt, 2.4 * dt);
    if (dist > 2.4) { e.x += Math.cos(e.yaw) * 1.5 * spd * dt; e.y += Math.sin(e.yaw) * 1.5 * spd * dt; e.stride = (e.stride || 0) + dt * 6; }
    if (e.cd <= 0 && !G.over) {
      const r = Math.random();
      if (dist < 4 && r < .55) { e.state = 'smashW'; e.t = .85 / rage; }
      else if (dist < 4.5) { e.state = 'spinW'; e.t = .55; }
      else if (dist < 11) { e.state = 'leapW'; e.t = .6; e.lx = p.x; e.ly = p.y; e.sx0 = e.x; e.sy0 = e.y; }
      if (e.state !== 'chase') sound('growl');
    }
  } else if (e.state === 'smashW') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -1.2 * dt, 1.2 * dt);
    if (e.t <= 0) {   // 내려찍기: the club lands and the floor splits in a line ahead
      e.state = 'rec'; e.t = .9; e.cd = 1.3 + Math.random() * .7; e.smashT = G.time;
      const hx = e.x + Math.cos(e.yaw) * 2.6, hy = e.y + Math.sin(e.yaw) * 2.6;
      G.shake = Math.max(G.shake, .5); sound('thud'); sound('kill_big', .6); burst(hx, hy, .3, 30, DIRT); dustRing(hx, hy, 14, 1.6);
      bruteSmashRocks(e);
      const ca = Math.cos(e.yaw), sa = Math.sin(e.yaw), along = (p.x - e.x) * ca + (p.y - e.y) * sa, across = Math.abs(-(p.x - e.x) * sa + (p.y - e.y) * ca);
      if (Math.hypot(p.x - hx, p.y - hy) < 1.8 || (along > 1 && along < 10.5 && across < .9)) hurt(3.4, hx, hy);
    }
  } else if (e.state === 'spinW') {
    if (e.t <= 0) { e.state = 'spin'; e.t = 1.5; e.spinHit = 0; sound('sk_whoosh', .9); }
  } else if (e.state === 'spin') {   // 회전 휘두르기: the club whirls round him as he wades after you
    e.yaw += dt * 13; e.x += dx / (dist || 1) * 1.1 * spd * dt; e.y += dy / (dist || 1) * 1.1 * spd * dt;
    e.spinHit -= dt; if (Math.random() < .5) dustRing(e.x, e.y, 2, 2.6);
    if (e.spinHit <= 0 && dist < 3.3) { e.spinHit = .45; hurt(1.4, e.x, e.y); }
    if (e.t <= 0) { e.state = 'rec'; e.t = .8; e.cd = 1.5 + Math.random() * .6; }
  } else if (e.state === 'leapW') {
    e.yaw = Math.atan2(e.ly - e.y, e.lx - e.x);
    if (e.t <= 0) { e.state = 'leap'; e.t = .75; sound('sk_whoosh', .7); }
  } else if (e.state === 'leap') {   // 도약 찍기: up and over, landing on where you stood
    const u = 1 - e.t / .75; e.x = lerp(e.sx0, e.lx, u); e.y = lerp(e.sy0, e.ly, u); e.jz = Math.sin(u * Math.PI) * 3.2;
    if (e.t <= 0) {
      e.state = 'rec'; e.t = 1; e.cd = 1.4 + Math.random() * .6; e.jz = 0; e.smashT = G.time;
      G.shake = Math.max(G.shake, .6); sound('thud'); sound('kill_big', .7); burst(e.x, e.y, .3, 36, DIRT); dustRing(e.x, e.y, 18, 2.6);
      bruteLandRocks(e);
      if (Math.hypot(p.x - e.x, p.y - e.y) < 3.2) hurt(3, e.x, e.y);
    }
  } else if (e.state === 'rec') {
    if (e.t <= 0) e.state = 'chase';
  }
}
function drawBrute(e) {
  const jz = e.jz || 0, F0 = mobFrame(e, 1.75), S = F0.S, t = G.time;
  const P = (f, s2, h) => { const q = F0.P(f, s2, h); q[2] += jz * S * .5; return q; }, F = { ...F0, P };
  const SKIN = [150, 112, 92], SKD = [104, 74, 62], CLOTH = [70, 58, 46], BAND = [60, 80, 96], WOOD = [126, 92, 58], WD = [86, 60, 40], KNOB = [168, 132, 86], IRON = [120, 120, 126];
  const st = e.state, wind = st === 'smashW' ? clamp(1 - e.t / .85, 0, 1) : st === 'leapW' || st === 'leap' ? 1 : 0, after = e.smashT && G.time - e.smashT < .6 && st === 'rec';
  const crouch = st === 'smashW' ? wind * .2 : after ? .3 : st === 'leapW' ? .35 : 0, br = Math.sin(t * 2) * .03;
  // 다리: short pillars, wide apart
  for (const sd of [-1, 1]) { const k = P(.05, sd * .42, .55 - crouch * .5), foot = P(F.walk * .25 * sd, sd * .48, .02); F.bone(P(0, sd * .38, .95 - crouch), k, .28, .25, SKD); F.bone(k, foot, .25, .2, SKD); F.ball(foot, .22, [60, 48, 40], 'rough'); F.bone(P(0, sd * .4, .5 - crouch * .5), P(0, sd * .42, .38 - crouch * .5), .27, .27, BAND, 'cloth'); }
  F.ball(P(0, 0, 1.0 - crouch), .48, CLOTH, 'cloth');   // 허리천
  F.ball(P(.32, 0, 1.35 - crouch + br), .74, SKIN, 'solid', true); F.ball(P(.05, 0, 1.4 - crouch), .62, SKIN, 'solid', true);   // 배: the great belly
  F.ball(P(-.05, 0, 2.05 - crouch), .7, SKIN, 'solid', true);   // 가슴
  // 근육: heavy pecs over the barrel chest, traps humped up to the ears
  const pecs = [-1, 1].map(sd => P(.36, sd * .27, 2.2 - crouch));
  for (const q of pecs) F.ball(q, .34, SKIN, 'solid', true);
  for (const sd of [-1, 1]) F.ball(P(-.12, sd * .34, 2.46 - crouch), .3, SKIN, 'solid', true);
  F.bone(P(.3, -.55, 2.3 - crouch), P(.32, .55, 1.3 - crouch), .07, .07, BAND, 'cloth');   // 가죽 멜빵
  F.ball(P(.15, 0, 2.62 - crouch), .27, SKIN, 'solid', true);   // 작은 머리
  F.ball(P(.05, 0, 2.72 - crouch), .22, [50, 36, 30], 'fur');   // 뒤통수 머리채
  for (const sd of [-1, 1]) F.bone(P(.32, sd * .14, .95 - crouch), P(.4, sd * .16, .5 - crouch), .14, .1, CLOTH, 'cloth');   // 허리천 자락
  F.ball(P(.3, 0, 2.52 - crouch), .17, SKD, 'solid');   // 턱
  for (const sd of [-1, 1]) F.ball(P(.37, sd * .09, 2.68 - crouch), .035, [255, 200, 90], 'gloss');
  // 팔: the left hangs heavy, the right carries the club
  let club0, clubDir;
  const shL = P(0, -.68, 2.25 - crouch), shR = P(0, .68, 2.25 - crouch);
  for (const sh of [shL, shR]) F.ball(sh, .38, SKIN, 'solid', true);
  const handL = st === 'smashW' || st === 'leap' || st === 'leapW' ? P(.2, -.15, 2.6 + wind * .9 - crouch) : P(.35 + F.walk * .1, -.85, 1.1 - crouch);
  const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const arm = (sh, hd) => { F.bone(sh, hd, .24, .2, SKIN); F.ball(lerp3(sh, hd, .3), .29, SKIN, 'solid', true); F.ball(lerp3(sh, hd, .68), .25, SKIN, 'solid', true); F.ball(lerp3(sh, hd, .5), .2, SKD, 'solid'); };   // 이두와 팔뚝 사이 오목한 팔꿈치
  arm(shL, handL); F.ball(handL, .2, SKD, 'solid');
  let handR;
  if (st === 'spin' || st === 'spinW') { handR = P(.6, .9, 1.7); clubDir = [0, 1, .05]; }
  else if (wind > 0) { handR = P(.2 - wind * .4, .2, 2.7 + wind * .9 - crouch); clubDir = [-.3 - wind * .5, -.05, .9]; }
  else if (after) { handR = P(1.1, .15, 1.0); clubDir = [1, 0, -.35]; }
  else { handR = P(.3, .85, 1.6 - crouch); clubDir = [-.55, .25, .8]; }   // 걷기: club over the shoulder
  arm(shR, handR); F.ball(handR, .21, SKD, 'solid');
  // 몽둥이: a log thickening to a knotted head studded with iron
  const L = 2.3, fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), W = (v) => [fx * v[0] - fy * v[1], fy * v[0] + fx * v[1], v[2]];
  const d = W(clubDir), dn = Math.hypot(...d), u = d.map(v => v / dn), at = k => [handR[0] + u[0] * L * S * k, handR[1] + u[1] * L * S * k, handR[2] + u[2] * L * S * k];
  F.bone(at(-.12), at(.55), .08, .13, WOOD, 'wood');
  F.bone(at(.5), at(1), .18, .24, WD, 'wood');
  for (let k = 0; k < 6; k++) { const a = k * 1.9, q = at(.62 + (k % 3) * .14); F.ball([q[0] + Math.cos(a) * .2 * S, q[1] + Math.sin(a) * .2 * S, q[2] + Math.sin(a * 1.3) * .12 * S], .1, k % 2 ? KNOB : IRON, k % 2 ? 'rough' : 'gloss'); }
  if (!F.fl) { const q = at(.84), side = [-u[1], u[0], 0]; drawLampShard([q[0] + side[0] * .2 * S, q[1] + side[1] * .2 * S, q[2] + .12 * S], .13 * S, [side[0] * .6 + u[0] * .4, side[1] * .6 + u[1] * .4, .7]); }   // 몽둥이에 박힌 등불 조각
  // 몸의 흔적: scars, stitches, moles and swamp muck, laid over each round part in screen space so they ride the body
  if (!F.fl) {
    const mark = (c, R, seed, kind) => { const q = partProj(c, R * S), rp = q.rp * .82, out = [[], [], [], []];
      let h = seed * 9301 + 49297; const rnd = () => (h = (h * 9301 + 49297) % 233280) / 233280;
      if (kind.mud) for (let b = 0; b < 6; b++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * rp * .75, bx = q.sx + Math.cos(a) * d, by = q.sy + Math.abs(Math.sin(a)) * d * .9, br2 = 2 + rnd() * rp * .3;   /* 진흙 얼룩: clots of swamp muck, a drip running down from each */
        for (let k = 0; k < 30; k++) { const a2 = rnd() * 6.283, d2 = Math.sqrt(rnd()) * br2; out[0].push([(bx + Math.cos(a2) * d2) | 0, (by + Math.sin(a2) * d2 * .8) | 0]); }
        for (let k = 0; k < br2 * 1.5; k++) out[0].push([bx | 0, (by + br2 * .6 + k) | 0]); }
      if (kind.moles) for (let k = 0; k < kind.moles; k++) { const a = rnd() * 6.283, d = rnd() * rp * .8, x = q.sx + Math.cos(a) * d | 0, y = q.sy + Math.sin(a) * d | 0; out[1].push([x, y], [x + 1, y]); }
      if (kind.scar) { const a0 = rnd() * 3.14, len = rp * (.9 + rnd() * .6), cx = q.sx + (rnd() - .5) * rp * .6, cy = q.sy + (rnd() - .5) * rp * .6;
        for (let u = -.5; u <= .5; u += 1 / len) { const x = cx + Math.cos(a0) * u * len + Math.sin(u * 6) * 1.2, y = cy + Math.sin(a0) * u * len; out[2].push([x | 0, y | 0]); out[3].push([x | 0, (y | 0) + 1]);
          if (kind.stitch && Math.round(u * len) % 3 === 0) out[1].push([(x - Math.sin(a0) * 2) | 0, (y + Math.cos(a0) * 2) | 0], [(x + Math.sin(a0) * 2) | 0, (y - Math.cos(a0) * 2) | 0]); } }
      drawDots(out[0].filter(([x, y]) => (x + y) % 3), rgb(62, 72, 38)); drawDots(out[0].filter(([x, y]) => !((x + y) % 3)), rgb(98, 104, 56)); drawDots(out[3], rgb(170, 120, 104)); drawDots(out[2], rgb(110, 40, 36)); drawDots(out[1], rgb(48, 30, 26)); };
    // 근육 골: a dark crease under each pec and down the breastbone, lit edges on top, only while he faces us
    const chestC = partProj(P(-.05, 0, 2.05 - crouch), .7 * S);
    if (partProj(pecs[0], .34 * S).d > chestC.d) { const crease = [], lit = [];
      for (const q0 of pecs) { const q = partProj(q0, .34 * S), rp = q.rp;
        for (let a = .25; a < 2.9; a += .9 / rp) { crease.push([q.sx + Math.cos(a) * rp * .95 | 0, q.sy + Math.sin(a) * rp * .7 + rp * .2 | 0]); }
        for (let a = 3.6; a < 5.8; a += 1.1 / rp) lit.push([q.sx + Math.cos(a) * rp * .7 | 0, q.sy + Math.sin(a) * rp * .7 | 0]); }
      const a0 = partProj(pecs[0], .34 * S), a1 = partProj(pecs[1], .34 * S), mx = (a0.sx + a1.sx) / 2, my = (a0.sy + a1.sy) / 2;
      for (let k = -4; k < 6; k++) crease.push([mx | 0, my + k | 0]);
      drawDots(crease, rgb(98, 66, 54)); drawDots(lit.filter(([x, y]) => (x + y) & 1), rgb(196, 156, 128)); }
    mark(P(.32, 0, 1.35 - crouch + br), .74, 3, { mud: 1, moles: 4, scar: 1, stitch: 1 });
    mark(P(-.05, 0, 2.05 - crouch), .7, 7, { moles: 5, scar: 1 });
    mark(shL, .38, 11, { scar: 1, moles: 2 }); mark(shR, .38, 13, { moles: 3, scar: 1, stitch: 1 });
    for (const sd of [-1, 1]) mark(P(.05, sd * .42, .55 - crouch * .5), .26, 17 + sd, { mud: 1, moles: 1 });
  }
  castShadow(e.x, e.y, 0, 1.4 * Math.max(.5, 1 - jz * .12), 1.2, 0);
  // 예고: where the smash line or the landing will hit
  if (st === 'smashW') { const pts = []; for (let k = 0; k < 40; k++) { const dd = 1.5 + k * .24, q = project(e.x + fx * dd, e.y + fy * dd, .05); if ((k + Math.floor(t * 20)) % 3) pts.push([q.sx | 0, q.sy | 0]); } drawDots(pts, rgb(255, 120, 80)); }
  if (st === 'leapW' || st === 'leap') ring(e.lx, e.ly, 3.1, 36, [255, 120, 80], true);
  if (st === 'spinW') ring(e.x, e.y, 3.2, 30, [255, 170, 90], true);
}
// which drawing each later monster wears
// 허수아비: a post, a crossbar for arms, a straw-stuffed sack body and a burlap head; it rocks back when hit
function drawDummy(e) {
  const F = mobFrame(e, 1), t = G.time, hit = e.flash > 0 ? 1 : 0;
  e.rock = (e.rock || 0) * .9 + hit * .35; const lean = Math.sin(t * 22) * e.rock * .25 + e.rock * .3;
  const WOOD = [120, 86, 54], STRAW = [214, 184, 104], SACK = [176, 150, 108], ROPE = [96, 70, 44];
  const top = F.P(-lean * .6, 0, 1.9), mid = F.P(-lean * .3, 0, 1.1);
  F.bone(F.P(0, 0, 0), top, .07, .06, WOOD);
  F.bone(F.P(-lean * .45, -.65, 1.45), F.P(-lean * .45, .65, 1.45), .05, .05, WOOD);
  for (const sd of [-1, 1]) F.bone(F.P(-lean * .45, sd * .6, 1.45), F.P(-lean * .45, sd * .78, 1.25), .06, .02, STRAW);
  F.ball(mid, .3, SACK, 'rough', true); F.ball(F.P(-lean * .4, 0, 1.35), .27, SACK, 'rough', true);
  F.bone(F.P(-lean * .35, -.25, 1.18), F.P(-lean * .35, .25, 1.18), .04, .04, ROPE);
  F.ball(F.P(-lean * .6, 0, 1.95), .22, [196, 170, 120], 'rough', true);
  F.bone(F.P(-lean * .6 + .19, -.08, 1.97), F.P(-lean * .6 + .19, .08, 1.97), .025, .025, [70, 50, 36]);   // a stitched face
  F.ball(F.P(-lean * .6, 0, 2.12), .12, STRAW, 'rough');
  castShadow(e.x, e.y, 0, .4, 1, .2);
}
function mobDrawer(e) {
  if (e.dummy) return drawDummy;
  const A = { warden: drawWarden, armor: drawStruckArmor, xbow: drawCrossbowman, slime: drawLavaSlime, crow: drawAshCrow, obsidian: drawObsidianGolem,
    thunderbird: drawThunderbird, stoneguard: drawRuneStone, windsprite: drawWindSprite, mote: drawMote, mirror: drawMirrorShade, shard: drawStarShard };
  if (e.ev === 'rival') return drawRival;
  if (e.ev === 'goblin') return drawGoblin;
  if (e.alias && A[e.alias]) return A[e.alias];
  const B = { lord: drawThroneLord, ashlord: drawAshLord, stormward: drawStormGuardian, rift: drawRiftWarden };
  if (e.bossId && B[e.bossId]) return B[e.bossId];
  if (e.kind === 'frost' && e.type === 'boss') return drawFrostGiant;
  if (e.kind === 'brute') return drawBrute;
  const N = { '피뢰탑 기사': drawRodKnight, '분화구 지기': drawCraterKeeper, '폭풍 부르는 사제': drawStormPriest, '별자리 파수꾼': drawConstellation };
  if (e.ename && N[e.ename]) return N[e.ename];
  if (e.frost && e.type === 'fox') return drawFrostWolf;
  if (e.frost && e.type === 'beetle') return drawIceGolem;
  if (e.frost && e.type === 'elite' && e.kind === 'toad') return drawFrostToad;
  return null;
}

window.__game = { G, get C() { return C; }, get ST() { return ST; }, step(dt) { update(dt); draw(); }, changeZone, useFerry, nearFerry, spawnEnemy, killEnemy, openChest, openTown, closeTown, makeItem, equipFromBag, toggleInv, renderInv, computeStats, respawn, save, showTip, dropAt,
  setC(c) { C = c; respawn(true); }, updateBoss, drawBoss };

// every creature drawer bends with its body springs
for (const n of ['drawHorn', 'drawBoss', 'drawKeeper', 'drawSpore', 'drawToad', 'drawWisp', 'drawLancer', 'drawQueen', 'drawFox', 'drawBeetle', 'drawBat', 'drawRaider']) if (typeof window[n] === 'function') window[n] = withBody(window[n]);
