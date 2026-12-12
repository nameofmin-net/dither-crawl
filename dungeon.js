/* dungeon.js — 새 던전들 (12/2~). game.js보다 먼저 읽혀요(game.js가 읽히자마자 첫 맵을 굽기 때문).
   읽힐 때는 표와 함수 정의만 만들고, 그리기·움직임은 game.js가 부를 때(window.DN이 있을 때만) 돌아요.
   game.js의 전역(G·MAP·C·ST·sphere·capsule·project·pfx…)은 부를 때 그대로 써요.

   1. 거미 동굴 (지역 8, 숲과 늪 사이): 어두운 굴, 바닥과 벽의 거미줄·고치·빛나는 알(빛은 굽기 때 한 번 칠함 lightBake),
      거미(덮치기·독)·거미줄 거미(거미줄 쏘기 → 발 묶임)·알주머니(새끼 거미가 깸)·정예 독털 거미, 보스 거미 여왕 아르케나. */
(() => {
'use strict';
const DN = window.DN = {};
const TAU = Math.PI * 2;

/* ---------- 1. 지역 표: game.js의 지역별 표에 끼워 넣는 값 ---------- */
// 바위·모래·가시·덤불·바닥 색 (applyRegion). 보랏빛 도는 젖은 굴 돌
DN.LOOK = {
  8: { rock: [[16, 13, 22], [32, 27, 42], [52, 45, 64], [80, 72, 94], [122, 112, 134]], sand: [74, 66, 78], thorn: [40, 36, 48], scrub: [[34, 30, 44], [52, 46, 64], [86, 78, 100]],
       grass: [[20, 17, 26], [30, 27, 38], [42, 38, 52], [58, 53, 68], [80, 74, 90]] },
};
DN.RES = { 8: { fire: -25, cold: 0, light: 0 } };   // 거미는 불에 약해요
DN.KIND_RES = { brood: { fire: -20, cold: 15 } };
DN.REGION_WORD = { 8: '거미 굴' };
DN.MUSIC = { spider: 'spider' };
// 보스방 문: 거미줄 장막 (F로 찢어 열고, 들어서면 뒤로 다시 쳐져요)
DN.GATE = { 8: { kind: 'web', stone: [64, 58, 76], door: [214, 218, 232], band: [150, 150, 170], fire: [170, 255, 140], name: '거미줄 장막', web: true } };
// 2페이즈: 여왕이 방바닥에 끈끈이 줄을 깔아요 (느려짐, 구르면 그 자리 줄이 끊겨요)
DN.PHASE = { 8: { kind: 'web', n: 6, r: [1.8, 2.5], say: '여왕이 바닥에 끈끈한 거미줄을 깔아요! 줄 위에선 느려져요 · 구르면 빠져나가요', crack: [190, 196, 214], warn: [236, 240, 255], dust: [170, 170, 190] } };
// 깊은 틈: 바닥이 안 보이는 굴 속 낭떠러지, 거미줄 다리
DN.PIT = { chasm: { depth: 6, wall: [[22, 18, 28], [38, 32, 46], [56, 50, 66], [80, 72, 92]], deep: [5, 4, 9] } };
DN.BRIDGE = { chasm: 'web' };
DN.BOSSES = { brood: { name: '거미 여왕 아르케나', home: '거미 동굴의 주인', uq: ['uq_brood', 'uq_brood2', 'uq_brood3'], uqChance: .12 } };
DN.BOSS_LINE = { brood: '쉿… 따뜻하지? 내 아이들이 이 빛을 좋아해. 너도 곱게 감싸 줄게.' };
DN.BOSS_TINT = { brood: [[58, 40, 62], [214, 40, 58]] };
DN.BOSS_VOX = { brood: 'brood' };
DN.LATE_BOSS = { brood: { kind: 'brood', r: 1.6, state: 'chase', dn: 'brood' } };
DN.SIG_INFO = { brood: '여왕의 그물 — 바큇살처럼 뻗는 줄을 피해요' };
DN.POI_NAMES = { cocoons: '매달린 고치들', eggs: '빛나는 알 무더기' };
DN.MOB_NAMES = { spider: '굴 거미', spitter: '실뽑이 거미', spiderling: '새끼 거미', eggsac: '알주머니', hairy: '독털 거미' };

// 소리 (기존 샘플 겹치기 + tools/dnsfx.py로 만든 벌레 소리)
DN.SFX = {
  sp_skitter: { L: [[['insect_tick'], .35], [['cloth1', 'cloth2'], .12, .02, 1.6]], syn: 0, rate: [.9, 1.25] },
  sp_hiss: { L: [[['insect_hiss'], .5], [['swish_s'], .14, .02, .7]], syn: 0, rate: [.92, 1.12] },
  sp_pounce: { L: [[['whoosh_s'], .4, 0, 1.2], [['insect_tick'], .3, .02]], syn: 0, rate: [.95, 1.1] },
  sp_bite: { L: [[['knife1'], .4, 0, 1.3], [['wet1', 'wet2'], .35, .01, 1.4], [['imp_lh'], .3]], syn: .2, rate: [.95, 1.1] },
  sp_die: { L: [[['insect_die'], .55], [['wet1', 'wet2'], .35, .02, .9], [['crush'], .2, .03, 1.4]], syn: 0, rate: [.92, 1.1] },
  web_shoot: { L: [[['slime'], .35, 0, 1.6], [['whoosh_s'], .35, 0, 1.3], [['insect_hiss'], .22, .01, 1.3]], syn: 0, rate: [.95, 1.1] },
  web_hit: { L: [[['wet1', 'wet2'], .5, 0, 1.15], [['cloth1', 'cloth2'], .4, .02], [['slime'], .3, .04, 1.2]], syn: 0, rate: [.9, 1.05] },
  web_snare: { L: [[['cloth1', 'cloth2'], .5], [['slime'], .35, .03, .9], [['wet1'], .3, .08, .8]], syn: 0, rate: [.85, .95] },
  web_tear: { L: [[['cloth1', 'cloth2'], .55, 0, 1.3], [['swish_m'], .3, .01, 1.2], [['cloth1'], .3, .07, 1.6]], syn: 0, rate: [.95, 1.1] },
  egg_pop: { L: [[['wet1', 'wet2'], .5, 0, 1.25], [['pop1', 'pop2'], .35, .02, .8], [['slime'], .25, .05, 1.3]], syn: 0, rate: [.9, 1.15] },
  egg_wobble: { L: [[['slime'], .3, 0, .8], [['bubble'], .25, .1]], syn: 0, rate: [.8, .95] },
  poison_tick: { L: [[['bubble'], .25, 0, 1.4]], syn: 0, rate: [.9, 1.2] },
  poison_spit: { L: [[['wet1', 'wet2'], .45, 0, .85], [['whoosh_s'], .3, 0, .9], [['bubble'], .25, .06]], syn: 0, rate: [.9, 1.05] },
  brood_drop: { L: [[['boom'], .55], [['land_heavy'], .5], [['insect_hiss'], .4, .03, .7], [['rubble'], .35, .06]], syn: 0, rate: [.85, .95], duck: .6 },
  brood_climb: { L: [[['cloth1', 'cloth2'], .45, 0, .7], [['whoosh_big'], .35, .03, 1.1], [['insect_tick'], .35, .1, .8]], syn: 0, rate: [.95, 1.05] },
  brood_stab: { L: [[['imp_lh', 'imp_mh'], .5], [['knife1'], .4, 0, .8], [['land_thud'], .35, .01]], syn: 0, rate: [.85, 1] },
};

/* ---------- 2. 바닥: 굴 바닥 위의 거미줄 (굽기 때 픽셀마다, caveFloor 안에서) ---------- */
const SILK = [[96, 98, 116], [150, 154, 172], [198, 202, 218], [236, 238, 248]];
const SILK_RGB = () => SILK.map(c => rgb(...c));
let silkC = null;
// 둥근 그물: 6칸 칸마다 38% 확률로 하나, 바큇살 9~12개와 나선 줄
function floorWeb(x, y, ix, iy, d, fine) {
  if (!silkC) silkC = SILK_RGB();
  const G6 = 6, cx = Math.floor(x / G6), cy = Math.floor(y / G6);
  for (let jy = cy - 1; jy <= cy + 1; jy++) for (let jx = cx - 1; jx <= cx + 1; jx++) {
    const h = hash(jx * 7.1, jy * 3.3); if (h > .38) continue;
    const wx = (jx + .25 + hash(jx, jy + 9) * .5) * G6, wy = (jy + .25 + hash(jy + 4, jx) * .5) * G6, R = 1.4 + hash(jx + 2, jy) * 1.4;
    const dx = x - wx, dy = y - wy, rr = Math.hypot(dx, dy); if (rr > R || rr < .05) continue;
    const n = 9 + Math.floor(hash(jx, jy) * 4), a = Math.atan2(dy, dx) + h * 40, sec = TAU / n, k = Math.round(a / sec), da = a - k * sec;
    const fade = 1 - rr / R;
    if (Math.abs(Math.sin(da)) * rr < .055) return bayerAt(ix, iy) < .35 + fade * .6 ? silkC[fade > .5 ? 3 : 2] : 0;   // 바큇살
    const ringW = .26, sag = Math.cos(da / sec * Math.PI) * .03, q = (rr + sag) / ringW, f = q - Math.floor(q);
    if (rr > .25 && (f < .2 || f > .8) && bayerAt(ix, iy) < .25 + fade * .55) return silkC[2];   // 나선 줄
  }
  // 벽 밑 구석: 솜처럼 쌓인 실 안개
  if (d > -1.3) { const k = clamp((d + 1.3) / 1.3, 0, 1) * (noise(x * 1.4 + 9, y * 1.4) * 1.3 - .25); if (bayerAt(ix, iy) < k * .6) return silkC[k > .7 ? 2 : 1]; }
  return 0;
}
DN.floor = (x, y, ix, iy, d, fine) => MAP.den === 'spider' ? floorWeb(x, y, ix, iy, d, fine) : 0;

/* ---------- 3. 장식: 벽의 그물·매달린 고치·빛나는 알·머리 위로 지나가는 실 (decorateCave 뒤에) ---------- */
DN.lights = [];
// 미로 굴(12/12)에서 그들이 횃불·화로를 세운 굴방(map.js generateMaze의 c.camp) 안인지
DN.campAt = (x, y, m = 0) => !!(MAP.maze && MAP.clearings.some(c => c.camp && Math.hypot(x - c.x, y - c.y) < c.r + m));
const EGG_C = [[150, 220, 110], [196, 250, 150], [236, 255, 200]];
const COCOON = [[178, 176, 186], [212, 210, 220], [238, 236, 244]];
function silkLine(a, b, col, sag = 0, n = 0) {   // 깊이 보는 1px 실 (늘어지면 가운데가 처져요)
  const N = n || Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 3));
  let prev = project(...a);
  for (let k = 1; k <= N; k++) { const u = k / N, z = lerp(a[2], b[2], u) - Math.sin(u * Math.PI) * sag, q = project(lerp(a[0], b[0], u), lerp(a[1], b[1], u), z); zLine(prev, q, col); prev = q; }
}
DN.silkLine = silkLine;
// 둥근 그물 한 장: 가운데 hub, 바깥 고정점들 → 바큇살과 나선
function orbWeb(hub, anchors, col, col2, rings = 6) {
  for (const p of anchors) silkLine(hub, p, col, .04);
  for (let r = 1; r <= rings; r++) {
    const u = r / (rings + .6);
    for (let k = 0; k < anchors.length; k++) {
      const A = anchors[k], B = anchors[(k + 1) % anchors.length];
      const a = [lerp(hub[0], A[0], u), lerp(hub[1], A[1], u), lerp(hub[2], A[2], u)], b = [lerp(hub[0], B[0], u), lerp(hub[1], B[1], u), lerp(hub[2], B[2], u)];
      if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 2.4) continue;
      silkLine(a, b, r & 1 ? col2 : col, .05 * u);
    }
  }
}
DN.orbWeb = orbWeb;
function hangCocoon(x, y, z, L, seed, big) {   // 천장 실에 매달린 고치: 감긴 줄무늬, 가끔 삐져나온 손·발
  const top = 5.2, w = (big ? .34 : .24) + hash(seed, 3) * .08, tilt = (hash(seed, 4) - .5) * .25;
  silkLine([x, y, top], [x, y, z + L * .5], rgb(...SILK[1]));
  const a = [x, y, z + L * .5], b = [x + tilt, y - tilt, z - L * .5];
  capsule(a, b, w * .8, w, () => COCOON[1], 'cloth');
  for (let k = 0; k < 5; k++) { const u = (k + .5) / 5, c = [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; sphere(c[0], c[1], c[2], w * (1.02 + (k & 1) * .04), COCOON[k & 1 ? 0 : 2], 'cloth'); }
  if (hash(seed, 6) < .35) { const s = hash(seed, 7) < .5 ? 1 : -1; capsule([b[0] + s * .1, b[1], b[2] + .2], [b[0] + s * .18, b[1] + .05, b[2] - .25], .05, .04, () => [150, 120, 110], 'solid'); }
  castShadow(x, y, z, w * 1.1, .6);
}
function eggClump(x, y, n, k, seed) {   // 빛나는 알 무더기: 반투명 알, 실에 반쯤 덮임
  for (let i = 0; i < n; i++) {
    const a = hash(seed, i) * TAU, d = i ? (.18 + hash(i, seed) * .35) * k : 0, r = (.13 + hash(seed + i, 2) * .07) * k;
    const ex = x + Math.cos(a) * d, ey = y + Math.sin(a) * d, ez = r * .8 + (i > n * .6 ? r * .9 : 0);
    sphere(ex, ey, ez, r, EGG_C[1], 'glow'); sphere(ex - r * .3, ey - r * .3, ez + r * .35, r * .3, EGG_C[2], 'glow');
  }
  for (let i = 0; i < 5; i++) { const a = hash(seed, i + 20) * TAU; silkLine([x, y, .55 * k], [x + Math.cos(a) * .6 * k, y + Math.sin(a) * .6 * k, .02], rgb(...SILK[2]), 0, 3); }
  glowSpots.push({ x, y, z: .4 * k, c: 2, ph: hash(seed, 9) * 6.28 });
  DN.lights.push({ x, y, z: 0, r: 3.2 * k + 1, k: .95 });
}
DN.decorate = (lo, hi, inView) => {
  if (MAP.den !== 'spider') return;
  const silk = rgb(...SILK[2]), silk2 = rgb(...SILK[1]), silk3 = rgb(...SILK[3]);
  // 1. 벽의 그물: 벽 바위에서 바닥으로 비스듬히 친 둥근 그물
  for (let gx = lo; gx <= hi; gx += 3.1) for (let gy = lo; gy <= hi; gy += 3.1) {
    const x = gx + (hash(gx, gy + 5) - .5) * 2, y = gy + (hash(gy + 5, gx) - .5) * 2;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 11 + y * 23) | 0;
    if (d < -.2 || d > 1.2 || hash(seed, 41) > .34) continue;
    const g = Math.atan2(-(mapDistFast(x, y + .6) - mapDistFast(x, y - .6)), -(mapDistFast(x + .6, y) - mapDistFast(x - .6, y))), gx2 = Math.cos(g), gy2 = Math.sin(g);
    const hub = [x + gx2 * .7, y + gy2 * .7, 1.5 + hash(seed, 2) * .6], anchors = [];
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, w = Math.cos(a), h = Math.sin(a);
      anchors.push([hub[0] - gy2 * w * 1.5 + gx2 * (h < 0 ? .9 * -h : -.3 * h), hub[1] + gx2 * w * 1.5 + gy2 * (h < 0 ? .9 * -h : -.3 * h), Math.max(0, hub[2] + h * 1.5)]); }
    if (hidesWalkable(hub[0], hub[1], 2.2, 1.2)) continue;
    orbWeb(hub, anchors, silk, silk2, 5);
  }
  // 2. 매달린 고치: 벽 가까이 천장에서 늘어진 고치들
  for (let gx = lo; gx <= hi; gx += 2.3) for (let gy = lo; gy <= hi; gy += 2.3) {
    const x = gx + (hash(gx + 3, gy) - .5) * 1.6, y = gy + (hash(gy, gx + 3) - .5) * 1.6;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 17 + y * 31) | 0;
    if (d < .5 || d > 2.6 || hash(seed, 51) > .16 || hidesWalkable(x, y, 4, 1)) continue;
    hangCocoon(x, y, 1.4 + hash(seed, 1) * 1.6, 1 + hash(seed, 2) * .5, seed);
  }
  // 3. 알 무더기: 바닥 가장자리 곳곳에서 은은히 빛나요 (굴의 빛)
  for (let gx = lo; gx <= hi; gx += 4.2) for (let gy = lo; gy <= hi; gy += 4.2) {
    const x = gx + (hash(gx, gy + 13) - .5) * 3, y = gy + (hash(gy + 13, gx) - .5) * 3;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 7 + y * 41) | 0;
    if (d < -1.6 || d > .4 || hash(seed, 61) > .2 || OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
    eggClump(x, y, 4 + Math.floor(hash(seed, 3) * 4), .8 + hash(seed, 4) * .4, seed);
    OBSTACLES.push({ kind: 'none', x, y, r: .45, pass: true });
  }
  // 4. 머리 위로 지나가는 굵은 실: 길을 가로질러 벽과 벽 사이
  for (let gx = lo; gx <= hi; gx += 7) for (let gy = lo; gy <= hi; gy += 7) {
    const x = gx + (hash(gx + 8, gy) - .5) * 4, y = gy + (hash(gy, gx + 8) - .5) * 4, seed = (x * 5 + y * 3) | 0;
    if (!inView(x, y) || mapDistFast(x, y) > -1 || hash(seed, 71) > .45) continue;
    const a = hash(seed, 1) * Math.PI;
    let A = null, B = null;
    for (let s = 1; s < 9 && !(A && B); s += .5) {
      if (!A && mapDistFast(x + Math.cos(a) * s, y + Math.sin(a) * s) > .8) A = [x + Math.cos(a) * s, y + Math.sin(a) * s, 3.6 + hash(seed, 2)];
      if (!B && mapDistFast(x - Math.cos(a) * s, y - Math.sin(a) * s) > .8) B = [x - Math.cos(a) * s, y - Math.sin(a) * s, 3.4 + hash(seed, 3)];
    }
    if (A && B) { silkLine(A, B, silk3, .5); if (hash(seed, 4) < .5) silkLine([A[0], A[1], A[2] - .2], [B[0], B[1], B[2] - .1], silk2, .7); }
  }
};
// 석순 무더기에도 실이 감겨요
DN.feature = (x, y, r, sd) => {
  if (MAP.den !== 'spider') return;
  const silk = rgb(...SILK[2]);
  for (let k = 0; k < 6; k++) { const a = hash(sd, k) * TAU, h = .4 + hash(k, sd) * .7; silkLine([x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, h], [x + Math.cos(a) * r * 2.2, y + Math.sin(a) * r * 2.2, 0], silk, 0, 4); }
};

/* ---------- 4. 볼거리 (POI): 매달린 고치들 · 빛나는 알 무더기 ---------- */
DN.poiObstacles = p => {
  if (p.type === 'cocoons') OBSTACLES.push({ kind: 'none', x: p.x - .8, y: p.y - .8, r: 1.2, pass: true });
  else if (p.type === 'eggs') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.1, pass: true });
};
DN.buildPoi = p => {
  if (p.type === 'cocoons') {   // 큰 고치 대여섯이 한데 매달린 자리, 그 아래 떨어진 짐
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4, d = .6 + hash(k, p.seed) * .7; hangCocoon(p.x - .8 + Math.cos(a) * d, p.y - .8 + Math.sin(a) * d, 1.2 + hash(p.seed, k) * 1.2, 1.2 + hash(k, 5) * .4, p.seed + k * 7, k < 2); }
    capsule([p.x + .6, p.y + .2, .1], [p.x + 1.2, p.y + .5, .12], .14, .14, () => [110, 82, 60], 'solid');   // 떨어진 가방
    sphere(p.x + .3, p.y + .8, .1, .12, [150, 140, 120], 'rough');
    capsule([p.x - .2, p.y + 1, .05], [p.x + .5, p.y + 1.3, .05], .03, .03, () => [196, 186, 160], 'solid');   // 녹슨 칼 한 자루
    DN.lights.push({ x: p.x, y: p.y, z: 0, r: 2.5, k: .35 });
  } else if (p.type === 'eggs') {   // 실로 덮인 알 언덕, 위에서 빛이 새요
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + .3; eggClump(p.x - .6 + Math.cos(a) * .9, p.y - .6 + Math.sin(a) * .9, 6, 1.2, p.seed + k * 13); }
    eggClump(p.x - .6, p.y - .6, 9, 1.6, p.seed + 99);
    DN.lights.push({ x: p.x - .6, y: p.y - .6, z: 0, r: 6.5, k: 1.2 });
  }
};

// 2페이즈 끈끈이 바닥 (hazard 'web'): 둥근 그물이 겹겹이, 가장자리는 실 뭉치
DN.hazColor = (z, ix, iy, fine) => {
  if (!silkC) silkC = SILK_RGB();
  const w = z.w, h = z.h, g = unproject(ix + .5, iy + .5), dx = g.x - h.x, dy = g.y - h.y, rr = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + h.ph, bay = bayerAt(ix, iy);
  if (w < .16) return bay < .6 ? silkC[1] : rgb(48, 44, 58);
  const n = 12, sec = TAU / n, da = a - Math.round(a / sec) * sec;
  if (Math.abs(Math.sin(da)) * rr < .06) return silkC[3];
  const q = rr / .3, f = q - Math.floor(q);
  if (f < .18) return silkC[bay < .5 ? 2 : 3];
  return bay < .3 ? silkC[1] : fine > .7 ? rgb(44, 40, 54) : rgb(34, 30, 42);
};

/* ---------- 5. 보스방 문 '거미줄 장막' · 거미줄 다리 ---------- */
// 열리면 가운데부터 실이 끊어져 벌어져요 (e: 0 닫힘 … 1 열림)
DN.drawWebGate = (g, p, HS, e) => {
  if (e >= .999) return;
  const silk = rgb(...SILK[2]), silk2 = rgb(...SILK[1]), hot = rgb(...SILK[3]), H = 3.05, cx = 0, cz = 1.6;
  const at = (w, z) => [g.x + p[0] * w, g.y + p[1] * w, z];
  const N = 14, anchors = [];
  for (let k = 0; k < N; k++) { const a = k / N * TAU, w = Math.cos(a) * HS * 1.05, z = cz + Math.sin(a) * 1.55; anchors.push([clamp(w, -HS, HS), clamp(z, .02, H)]); }
  const cut = e * 1.15;   // 가운데부터 이만큼 사라짐 (0..1 of radius)
  const P = (w, z) => project(...at(w, z));
  for (const [w, z] of anchors) {   // 바큇살: 바깥 토막만 남아요
    const u0 = clamp(cut, 0, 1); if (u0 >= 1) continue;
    let prev = P(lerp(cx, w, u0), lerp(cz, z, u0) - (u0 > 0 ? .25 * e : 0));
    for (let s = 1; s <= 6; s++) { const u = lerp(u0, 1, s / 6), q = P(lerp(cx, w, u), lerp(cz, z, u) - Math.sin(u * Math.PI) * .05); zLine(prev, q, silk); prev = q; }
  }
  for (let r = 1; r <= 7; r++) {   // 나선
    const u = r / 7.6; if (u < cut) continue;
    for (let k = 0; k < N; k++) { const A = anchors[k], B = anchors[(k + 1) % N], a = P(lerp(cx, A[0], u), lerp(cz, A[1], u)), b = P(lerp(cx, B[0], u), lerp(cz, B[1], u)); zLine(a, b, r & 1 ? silk2 : silk); }
  }
  if (e < .05) { const q = P(cx, cz); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0], [q.sx | 0, (q.sy | 0) + 1]], hot); }
};
// 거미줄 다리: 굵은 밧줄 실 두 가닥 위에 엮은 그물 (발판 사이로 아래가 보여요)
DN.deck = (br, x, y, ix, iy, u, v, b, edge, bay) => {
  if (!silkC) silkC = SILK_RGB();
  if (edge) return silkC[bay < .6 ? 3 : 2];
  const q1 = (u * 1.1 + v * 1.6) / .55, q2 = (u * 1.1 - v * 1.6) / .55, f1 = q1 - Math.floor(q1), f2 = q2 - Math.floor(q2);
  if (f1 < .14 || f2 < .14) return silkC[bay < .5 ? 2 : 1];
  if (Math.abs(v) < .08) return silkC[2];
  return bay < .18 ? silkC[1] : null;   // 그물 사이: 아래 어둠이 보여요
};
DN.buildBridge = (b, at, L, W2) => {
  const silk = rgb(...SILK[3]), silk2 = rgb(...SILK[2]);
  for (const sd of [-1, 1]) {   // 난간 실 두 가닥과 양 끝의 고정 실
    silkLine(at(-L, sd * W2, .9), at(L, sd * W2, .9), silk, .25);
    for (let t = -L; t <= L; t += .7) silkLine(at(t, sd * W2, .9 - Math.sin((t + L) / (2 * L) * Math.PI) * .25), at(t, sd * (W2 - .05), 0), silk2, 0, 2);
    for (const e of [-1, 1]) { silkLine(at(e * L, sd * W2, .9), at(e * (L + 1.4), sd * (W2 + .6), 0), silk2, 0, 4); silkLine(at(e * L, sd * W2, .9), at(e * (L + .8), sd * (W2 + 1.3), 2.4), silk2, .1, 4); }
  }
};

/* ---------- 6. 굴의 빛 (굽기 끝에 한 번): 알 무더기·천장 틈 빛줄기·등불 둘레만 밝고 나머지는 어두운 보랏빛 ----------
   화면 픽셀 4칸 격자에 빛을 모아 두고, 픽셀마다 4단계(Bayer 디더)로 나눠 단계마다의 색표로 칠해요(duskBake와 같은 방식).
   그 뒤 매 프레임 그리는 몸들(주인공·몹)은 setRampGrade로 같은 결의 색을 내요. 매 프레임 따로 도는 건 없어요. */
// 던전마다의 빛: D·DA 어둠 속 색 배율·더하기, L·LA 빛 속, amb 바탕 빛, live 매 프레임 몸이 받는 빛, clear 빈터 빛, shafts 천장 틈 빛줄기, shade 그림자 색
DN.LIGHT = {
  spider: { D: [.36, .35, .5], DA: [5, 4, 14], L: [1.02, 1.13, .96], LA: [8, 16, 6], amb: .22, live: .68, clear: .42, shafts: true, shade: [[.55, .52, .74], [.42, .4, .62]] },
  // 미로 굴 (12/12): 어둠은 매 프레임 cavedark.js가 칠하니 굽기는 '등불에 비친 모습'으로 밝게, 빛줄기는 굴방 셋에 하나꼴
  spiderMaze: { D: [.36, .35, .5], DA: [5, 4, 14], L: [1.3, 1.32, 1.22], LA: [16, 18, 14], amb: .8, live: .9, clear: .22, shafts: true, shaftP: .3, shade: [[.55, .52, .74], [.42, .4, .62]] },
};
let LC = DN.LIGHT.spider;
function caveRgb(r, g, b, s) {
  const t = s * s * (3 - 2 * s), L = (r * .3 + g * .59 + b * .11) / 255, hot = clamp((L - .78) * 4, 0, 1) * (1 - t);   // 아주 밝은 것(빛나는 알·불)은 어둠에서도 빛을 지켜요
  const ch = (v, c) => Math.max(0, Math.min(255, v * lerp(lerp(LC.D[c], LC.L[c], t), 1, hot) + lerp(LC.DA[c], LC.LA[c], t)));
  return rgb(ch(r, 0), ch(g, 1), ch(b, 2));
}
const caveOf = (c, s) => caveRgb(c & 255, c >> 8 & 255, c >> 16 & 255, s);
DN.LIVE = .68;   // 매 프레임 그리는 몸이 받는 빛 (굽기 때 그 던전 값으로)
let LV = null;  // 픽셀마다 빛 단계 (0..3), 2페이즈 바닥 같은 나중 픽셀도 같은 단계로 칠해요
DN.gradePx = (c, i) => LV ? caveOf(c, LV[i] / 3) : c;
DN.lightBake = () => {
  LC = DN.LIGHT[MAP.maze && DN.LIGHT[MAP.den + 'Maze'] ? MAP.den + 'Maze' : MAP.den]; if (!LC) return;
  DN.LIVE = LC.live;
  const lights = DN.lights.slice();
  for (const c of MAP.clearings) lights.push({ x: c.x, y: c.y, z: 0, r: c.r * 1.25, k: LC.clear });   // 싸우는 빈터는 희미하게 보이게
  for (const l of MAP.lanterns) lights.push({ x: l.x, y: l.y, z: 0, r: 5.5, k: 1.1, warm: true });
  for (const e of MAP.exits) lights.push({ x: e.x, y: e.y, z: 0, r: 4, k: .7 });
  if (MAP.way) lights.push({ x: MAP.way.x, y: MAP.way.y, z: 0, r: 3.5, k: .6 });
  // 천장 틈 빛줄기: 빈터 몇 곳에 위에서 흰 빛이 떨어져요
  DN.shafts = [];
  const R = mapRng(MAP.seed * 13 + 7);
  if (LC.shafts) for (const c of MAP.clearings) if (!c.pocket && R() < (LC.shaftP || .55)) { const a = R() * TAU, d = R() * c.r * .4, s = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: 1.3 + R() * .8 }; DN.shafts.push(s); lights.push({ x: s.x, y: s.y, z: 0, r: s.r * 2.6, k: 1 }); }
  const CELL = 4, LW = Math.ceil(W / CELL) + 2, LH = Math.ceil(H / CELL) + 2, Lm = new Float32Array(LW * LH);
  for (const l of lights) {
    const q = project(l.x, l.y, 0), rx = l.r * S / CELL, ry = l.r * S * .72 / CELL, cx = q.sx / CELL, cy = (q.sy - l.r * S * .12) / CELL;   // 벽도 조금 비추게 위로 살짝
    const i0 = Math.max(0, Math.floor(cx - rx)), i1 = Math.min(LW - 1, Math.ceil(cx + rx)), j0 = Math.max(0, Math.floor(cy - ry)), j1 = Math.min(LH - 1, Math.ceil(cy + ry));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - cx) / rx, dy = (j - cy) / ry, d2 = dx * dx + dy * dy; if (d2 < 1) { const f = 1 - d2; Lm[j * LW + i] += l.k * f * f; } }
  }
  const AMB = LC.amb, LUT = new Uint32Array(4 << 18); LV = new Uint8Array(W * H);
  for (let iy = 0; iy < H; iy++) {
    const fy = iy / CELL, j = fy | 0, ty = fy - j, bq = (iy & 3) * 4; let i = iy * W, pc = -1, po = 0;
    for (let ix = 0; ix < W; ix++, i++) {
      const fx = ix / CELL, k = fx | 0, tx = fx - k, o = j * LW + k;
      const v = AMB + (Lm[o] * (1 - tx) + Lm[o + 1] * tx) * (1 - ty) + (Lm[o + LW] * (1 - tx) + Lm[o + LW + 1] * tx) * ty;
      let lv = (Math.min(1, v) * 3 + BAYER[bq + (ix & 3)]) | 0; lv = lv > 3 ? 3 : lv; LV[i] = lv;
      const c = pix[i], key = lv << 18 | (c >> 2 & 63) << 12 | (c >> 10 & 63) << 6 | (c >> 18 & 63);
      if (key === pc) { pix[i] = po; continue; }
      let out = LUT[key]; if (!out) out = LUT[key] = caveRgb((c >> 2 & 63) * 4 + 2, (c >> 10 & 63) * 4 + 2, (c >> 18 & 63) * 4 + 2, lv / 3);
      pix[i] = po = out; pc = key;
    }
  }
  for (const s of DN.shafts) shaftBake(s);
  for (let k = 0; k < 5; k++) { tuftLit[k] = caveOf(tuftLit[k], DN.LIVE); tuftDark[k] = caveOf(tuftDark[k], DN.LIVE); }
  setShade(LC.shade[0], LC.shade[1]);
  setRampGrade(c => caveOf(c, DN.LIVE));
};
// 빛줄기: 천장에서 바닥까지 디더로 비치는 희미한 흰 기둥 (뒤에 있는 것만 밝혀요)
function shaftBake(s) {
  const top = project(s.x, s.y, 8), bot = project(s.x, s.y, 0), w0 = s.r * S * .9;
  for (let iy = Math.max(0, top.sy | 0); iy <= Math.min(H - 1, bot.sy | 0); iy++) {
    const u = (iy - top.sy) / Math.max(1, bot.sy - top.sy), w = w0 * (.55 + .45 * u), d = lerp(top.d, bot.d, u), a = .1 + .22 * u;
    for (let ix = Math.max(0, (bot.sx - w) | 0); ix <= Math.min(W - 1, (bot.sx + w) | 0); ix++) {
      const i = iy * W + ix, e = 1 - Math.abs(ix - bot.sx) / w; if (zb[i] > d + 2 || bayerAt(ix, iy) > a * e * 1.6) continue;
      const c = pix[i]; pix[i] = rgb(Math.min(255, (c & 255) + 38), Math.min(255, (c >> 8 & 255) + 44), Math.min(255, (c >> 16 & 255) + 52));
    }
  }
}
DN.resetBake = () => { DN.lights = []; DN.shafts = []; LV = null; };
DN.SILK = SILK; DN.caveOf = caveOf;
})();

/* ======================================================================================================
   거미 동굴의 몹: 굴 거미 · 실뽑이 거미 · 새끼 거미 · 알주머니 · 정예 독털 거미
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
// hp: 체력 배율(일반 몹 기준 1), xp·noLoot: 새끼·알은 경험치가 적고 떨구지 않아요
const MOBS = DN.MOBS = {
  spider:     { hp: .62, r: .6 },
  spitter:    { hp: .72, r: .6 },
  spiderling: { hp: .2, r: .35, xp: .25, noLoot: true },
  eggsac:     { hp: .5, r: .55, xp: .3, noLoot: true },
};
DN.MOB_SCALE = { spider: 1.45, spitter: 1.4, spiderling: 1.35, eggsac: 1.3, hairy: 1.2 };   // 다른 몹처럼 주인공보다 크게 (벌레는 크게 자랐어요)
DN.ELITE = { 8: { dn: 'hairy', name: '독털 거미', r: 1 } };
// spawnEnemy 끝에서: 새 종류면 표시를 달아요 (type0 = 처음 넘긴 이름)
DN.spawned = (e, type0) => {
  const M = MOBS[type0];
  if (M) { e.dn = type0; e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * M.hp)); e.r = M.r; if (M.xp != null) e.xpK = M.xp; if (M.noLoot) e.noLoot = true; e.pal = null;
    if (type0 === 'eggsac') { e.state = 'idle'; e.cd = 0; } return; }
  const reg = MAP && MAP.region;
  if (type0 === 'elite' && DN.ELITE[reg] && !window.GALLERY) { const d = DN.ELITE[reg]; Object.assign(e, { dn: d.dn, ename: d.name, r: d.r, kind: d.dn, pal: null }); }
};
DN.restState = e => e.dn === 'eggsac' ? 'idle' : null;

/* ---------- 거미 몸 (모든 거미가 같이 써요) ---------- */
const SP = {   // 색: 등딱지·배·무늬·다리·관절·눈
  spider: { col: [54, 40, 58], col2: [70, 50, 70], band: [190, 40, 58], leg: [44, 34, 48], knee: [150, 36, 52], eye: [170, 255, 120] },
  spitter: { col: [96, 90, 104], col2: [206, 202, 214], band: [60, 54, 70], leg: [76, 70, 84], knee: [170, 166, 186], eye: [255, 120, 110] },
  spiderling: { col: [86, 66, 90], col2: [110, 84, 110], band: [214, 70, 84], leg: [74, 58, 80], knee: [190, 80, 96], eye: [190, 255, 150] },
  hairy: { col: [44, 34, 32], col2: [58, 44, 40], band: [230, 110, 40], leg: [40, 30, 30], knee: [214, 72, 40], eye: [255, 90, 60] },
};
DN.SP = SP;
const FOOT_A = [.5, 1.12, 1.86, 2.52], FOOT_R = [.8, .7, .68, .82];
// o: k 크기, H 몸 높이, z 들림, run 걸음 크기, gait 걸음 박자, rear 앞다리 치켜듦, curl 죽어 오그라듦, abd 배 크기, abdUp 배 치켜듦,
//    abdF 배를 앞으로 말기, fang 송곳니 벌림, hair 털, L1·L2 다리 마디, spin 실젖 빛, shake 떨림
function spiderBody(e, o) {
  const k = o.k || 1, z0 = (o.z || 0), fl = e.flash > 0, C = o.C || SP.spider;
  const col = fl ? FLASH : C.col, col2 = fl ? FLASH : C.col2, band = fl ? FLASH : C.band, legC = fl ? FLASH : C.leg, knee = fl ? FLASH : C.knee;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx, H = o.H || .34, run = o.run || 0, g = o.gait || 0, curl = o.curl || 0;
  const sh = o.shake ? (Math.random() - .5) * o.shake : 0;
  const P = (f, s, h) => [e.x + (fx * f + sx * (s + sh)) * k, e.y + (fy * f + sy * (s + sh)) * k, z0 + h * k];
  const bob = Math.abs(Math.sin(g * 2)) * .025 * run, Hb = H + bob - curl * .12;
  const mat = o.hair ? 'fur' : 'lacq', L1 = (o.L1 || .44), L2 = (o.L2 || .52);
  // 다리 여덟
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hip = P(.2 - i * .075, sd * .1, Hb - .02), A = (i & 1) === (sd > 0 ? 0 : 1), ph = g + (A ? 0 : Math.PI);
    let ff = Math.cos(FOOT_A[i]) * FOOT_R[i] * (o.spread || 1), fs = sd * Math.sin(FOOT_A[i]) * FOOT_R[i] * (o.spread || 1), fh = 0;
    ff += Math.sin(ph) * .13 * run; fh = Math.max(0, Math.cos(ph)) * .14 * run;
    if (o.air) { ff = ff * 1.15 + (i < 2 ? .18 : -.12); fh = .1 + i * .03; }
    if (o.rear && i < 2) { const r = o.rear * (i ? .55 : 1); ff = lerp(ff, .62 - i * .1, r); fs = lerp(fs, sd * (.22 + i * .08), r); fh = lerp(fh, Hb + .55 - i * .2, r); }
    if (o.stab && i === 0) { const r = o.stab; ff = lerp(ff, 1.15, r); fs = lerp(fs, sd * .12, r); fh = lerp(fh, .02, r); }
    if (curl) { ff = lerp(ff, .1 - i * .06, curl); fs = lerp(fs, sd * .14, curl); fh = lerp(fh, Hb + .1, curl); }
    const foot = P(ff, fs, fh - (o.air ? 0 : z0 / k * (1 - curl))), pole = [sx * sd * .7, sy * sd * .7, 1.1];
    const { el } = rwIK(hip, foot, L1 * k, L2 * k, pole);
    taper(hip, el, .05 * k, .038 * k, legC, mat === 'fur' ? 'fur' : 'solid');
    taper(el, foot, .036 * k, .014 * k, legC, 'solid');
    sphere(el[0], el[1], el[2], .042 * k, knee, 'lacq');
    if (o.hair) for (let q = .25; q < 1; q += .35) { const m = [lerp(hip[0], el[0], q), lerp(hip[1], el[1], q), lerp(hip[2], el[2], q) + .03 * k]; sphere(m[0], m[1], m[2], .03 * k, C.band, 'fur'); }
  }
  // 몸통(머리가슴) · 배자루 · 배
  const abd = o.abd || 1, au = (o.abdUp || 0), af = o.abdF || 0;
  capsule(P(.06, 0, Hb), P(.24, 0, Hb + .01), .16 * k, .12 * k, () => col, mat);
  sphere(...P(-.06, 0, Hb + .02), .07 * k, col, 'solid');
  const A0 = P(-.24 - af * .1, 0, Hb + .07 + au * .3), A1 = P(-.46 + af * .5, 0, Hb + .05 + au * .7 + af * .45);
  capsule(A0, A1, .25 * k * abd, .2 * k * abd, () => col2, mat);
  // 배 무늬: 등줄기를 따라 핏빛 V자 셋, 옆구리 띠
  if (!o.noBand) for (let j = 0; j < 3; j++) {
    const u = .2 + j * .28, c = [lerp(A0[0], A1[0], u), lerp(A0[1], A1[1], u), lerp(A0[2], A1[2], u)], rr = lerp(.25, .2, u) * k * abd;
    for (const sd of [-1, 0, 1]) sphere(c[0] + (sx * sd * .09 - fx * Math.abs(sd) * .05) * k * abd, c[1] + (sy * sd * .09 - fy * Math.abs(sd) * .05) * k * abd, c[2] + rr * .82, .045 * k * abd, band, 'lacq');
  }
  // 실젖: 배 끝, 실을 쏠 때 하얗게 빛나요
  const tip = [A1[0] - fx * .17 * k * abd, A1[1] - fy * .17 * k * abd, A1[2] - .02 * k];
  sphere(tip[0], tip[1], tip[2], .05 * k, o.spin ? (Math.sin(G.time * 30) > 0 ? [255, 255, 255] : DN.SILK[2]) : col, o.spin ? 'glow' : 'solid');
  // 눈 여섯·송곳니·더듬이 다리
  const eye = fl ? FLASH : C.eye;
  if (!o.noHead) for (const sd of [-1, 1]) {
    sphere(...P(.3, sd * .045, Hb + .07), .038 * k, eye, 'glow');
    sphere(...P(.27, sd * .095, Hb + .06), .026 * k, eye, 'glow');
    sphere(...P(.22, sd * .07, Hb + .11), .022 * k, eye, 'glow');
    const fo = (o.fang || 0) * .05, f0 = P(.32, sd * (.04 + fo), Hb - .04), f1 = P(.38, sd * (.035 + fo * 1.6), Hb - .16 - (o.fang || 0) * .04);
    capsule(f0, f1, .035 * k, .016 * k, () => legC, 'lacq'); sphere(f1[0], f1[1], f1[2], .016 * k, [220, 220, 220], 'gloss');
    const pa = P(.32, sd * .09, Hb - .02), pb = P(.44, sd * .12, Hb + .02 + Math.sin(g * 2 + sd) * .02 * run), pc = P(.52, sd * .1, Hb - .1);
    capsule(pa, pb, .025 * k, .02 * k, () => legC, 'solid'); capsule(pb, pc, .02 * k, .012 * k, () => legC, 'solid');
  }
  castShadow(e.x, e.y, z0 + Hb * k, .42 * k, 1, .4);
  return { P, H: Hb, tip };
}
DN.spiderBody = spiderBody;

/* ---------- 그리기 ---------- */
function dropIn(e) { return e.state === 'spawn' && e.drop ? Math.max(0, e.t / (e.T || .7)) * 4.2 : 0; }   // 천장에서 실을 타고 내려와요
function drawSpider(e) {
  const st = e.state, dead = st === 'dead', k = e.dn === 'spiderling' ? .5 : 1, C = SP[e.dn] || SP.spider;
  let z = dropIn(e), run = st === 'chase' || st === 'back' ? (e.burstOn ? 1 : .2) : st === 'pounce' ? .4 : .1, rear = 0, air = false, fang = 0;
  if (st === 'crouch') { rear = clamp(1 - e.t / .35, 0, 1) * .9; fang = rear; }
  if (st === 'pounce') { const u = 1 - e.t / .32; z += Math.sin(clamp(u, 0, 1) * Math.PI) * .55; air = true; fang = 1; }
  if (e.dn === 'spiderling' && st === 'bite') fang = 1;
  const curl = dead ? clamp(1 - e.t / .35, 0, 1) : 0;
  if (z > .3) air = true;
  if (z > .05 && st === 'spawn') DN.silkLine([e.x, e.y, z + .5], [e.x, e.y, 6], rgb(...DN.SILK[1]));
  if (dead && e.pal) RECOLOR = recolorFor(e.pal);
  spiderBody(e, { k, z, run, gait: e.stride || 0, rear, air, curl, fang, C });
  RECOLOR = null;
}
function drawSpitter(e) {
  const st = e.state, dead = st === 'dead', aim = st === 'aim' ? clamp(1 - e.t / .6, 0, 1) : st === 'turn' ? clamp(1 - e.t / .45, 0, 1) * .4 : 0;
  spiderBody(e, { k: 1, z: dropIn(e), C: SP.spitter, run: st === 'chase' ? .7 : .1, gait: e.stride || 0, L1: .56, L2: .66, H: .48, abd: 1.35, abdUp: aim * .9, abdF: 0,
    spin: st === 'aim', curl: dead ? clamp(1 - e.t / .35, 0, 1) : 0, noBand: false, shake: st === 'aim' ? .02 : 0 });
}
function drawHairy(e) {
  const st = e.state, dead = st === 'dead';
  let z = 0, rear = 0, air = false, fang = 0, abdUp = 0;
  if (st === 'leapW') { rear = clamp(1 - e.t / .7, 0, 1); fang = rear; }
  if (st === 'leap') { const u = clamp(1 - e.t / .55, 0, 1); z = Math.sin(u * Math.PI) * 1.4; air = true; }
  if (st === 'flickW') abdUp = clamp(1 - e.t / .6, 0, 1) * .6;
  if (st === 'webW') { abdUp = .5; rear = .3; }
  const groggy = st === 'groggy';
  spiderBody(e, { k: 1.55, z, C: SP.hairy, hair: true, run: st === 'chase' ? .8 : .1, gait: e.stride || 0, rear, air, fang, abdUp, spin: st === 'webW', H: groggy ? .2 : .36,
    spread: groggy ? 1.25 : 1, curl: dead ? clamp(1 - e.t / .35, 0, 1) : 0, shake: st === 'flickW' ? .03 : 0 });
}
function drawEggsac(e) {   // 실에 싸인 알 덩어리: 깨어날 때 부르르 떨고 속이 비쳐요
  const st = e.state, fl = e.flash > 0, wob = st === 'hatch' ? Math.sin(G.time * 40) * .06 * (1.2 - e.t) : Math.sin(G.time * 2 + e.bob) * .01;
  const dead = st === 'dead', sq = dead ? clamp(e.t / .35, .05, 1) : 1, k = 1 + (st === 'hatch' ? (1.1 - e.t) * .2 : 0);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + e.bob, d = i ? .2 : 0, r = (i ? .17 : .22) * k;
    sphere(e.x + Math.cos(a) * d + wob, e.y + Math.sin(a) * d, (r * .9 + (i ? 0 : .12)) * sq, r, fl ? FLASH : DN.SILK[st === 'hatch' && (i + (G.time * 12 | 0)) % 3 === 0 ? 3 : 2], 'cloth');
  }
  sphere(e.x + wob, e.y, .3 * sq, .12 * k, fl ? FLASH : [170, 236, 120], 'glow');
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; DN.silkLine([e.x, e.y, .35 * sq], [e.x + Math.cos(a) * .6, e.y + Math.sin(a) * .6, 0], rgb(...DN.SILK[2]), 0, 3); }
  castShadow(e.x, e.y, .3, .35, 1, .4);
}
DN.drawer = e => e.dn === 'spitter' ? drawSpitter : e.dn === 'eggsac' ? drawEggsac : e.dn === 'hairy' ? drawHairy : e.dn === 'brood' ? DN.drawBrood : drawSpider;
DN.bodyC = e => e.dn === 'eggsac' ? DN.SILK[2] : e.dn === 'brood' ? [70, 50, 70] : (SP[e.dn] || SP.spider).col2;

/* ---------- 주인공에게 거는 것: 거미줄(발 묶임)·독 ---------- */
// 거미줄: 맞을 때마다 쌓여요(최대 3초). 걸린 동안 느리고(×.42), 2.6초를 넘으면 잠깐 꼼짝 못 해요. 구르면 끊어져요
DN.snare = (sec, x, y) => {
  const p = G.player; if (!p || G.over || p.roll > 0 || p.ultInv > 0) return;   // ultInv: 격투가 궁극기 동안 무적(game.js startMove inv)
  const was = p.webT || 0; p.webT = Math.min(3, was + sec);
  sound(was > 0 ? 'web_snare' : 'web_hit', .8); pfx('root-snare', p.x, p.y, { r: .7, life: .6, palette: WEB_PAL });
  if (p.webT >= 2.6 && !(p.webRoot > 0)) { p.webRoot = .9; p.rootT = Math.max(p.rootT || 0, .9); setStatus('거미줄에 칭칭 감겼어요! 구르기로 끊어요', 1.8); padRumble(.5, .3, 200); }
  else if (!was) setStatus('거미줄에 걸렸어요! 구르면 끊어져요', 1.4);
};
const WEB_PAL = DN.WEB_PAL = ['#14121c', '#34303e', '#5e5a6c', '#9a98aa', '#cfd0de', '#eef0f8', '#ffffff'];
const POISON_PAL = DN.POISON_PAL = ['#0c1608', '#1c3410', '#33601a', '#58962a', '#90cc46', '#cef08a', '#ffffff'];
DN.poison = (sec, lvl, k = 1) => {
  const p = G.player; if (!p || G.over || p.ultInv > 0) return;
  const dps = hitDamage(lvl) * .14 * k;
  p.poisonT = Math.max(p.poisonT || 0, sec); p.poisonDps = Math.max(p.poisonT > 0 && p.poisonDps || 0, dps);
};
function tearWeb(p) {
  p.webT = 0; p.webRoot = 0; if (p.rootT > 0 && p.rootT <= .95) p.rootT = 0;
  sound('web_tear', .8); pfx('feather-burst', p.x, p.y, { r: .7, life: .45, palette: WEB_PAL });
  for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; G.sparks.push({ x: p.x, y: p.y, z: .3 + Math.random() * .6, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, vz: 1 + Math.random() * 2, t: 0, life: .4, color: DN.SILK[3], small: true }); }
}

/* ---------- 실 뭉치·독 덩어리 (적이 쏘는 것)과 바닥의 끈끈이 그물·독 웅덩이 ---------- */
// shot: { x, y, z, dx, dy, v, t, life, lvl, kind: 'web'|'poison', big, arc(포물선: 목표 tx,ty) }
DN.shoot = o => { (G.dnShots || (G.dnShots = [])).push(Object.assign({ t: 0, z: .8, v: 10, life: 1.3, kind: 'web' }, o)); };
DN.webPatch = (x, y, r = 1.1, T = 6) => { if (!canStand(x, y, .2)) return; const L = G.dnWebs || (G.dnWebs = []); L.push({ x, y, r, t: T, T, a: Math.random() * TAU }); if (L.length > 24) L.shift(); };
DN.pool = (x, y, r, T, lvl) => { const L = G.dnPools || (G.dnPools = []); L.push({ x, y, r, t: T, T, lvl, tick: 0 }); pfx('acid-splash', x, y, { r: r * .8, life: .6, palette: POISON_PAL }); };
function shotsTick(dt) {
  const p = G.player, L = G.dnShots; if (!L || !L.length) return;
  for (const s of L) {
    s.t += dt;
    if (s.arc) {   // 포물선: 목표 자리로 떨어져요
      const u = Math.min(1, s.t / s.life); s.x = lerp(s.sx, s.tx, u); s.y = lerp(s.sy, s.ty, u); s.z = .9 + Math.sin(u * Math.PI) * (s.hgt || 2.2) - u * .9;
      if (u >= 1) { s.dead = true; land(s); }
      continue;
    }
    s.x += s.dx * s.v * dt; s.y += s.dy * s.v * dt;
    if (Math.random() < .5 && (s.kind === 'web' || s.kind === 'poison')) G.sparks.push({ x: s.x, y: s.y, z: s.z, vx: -s.dx, vy: -s.dy, vz: 0, t: 0, life: .25, color: s.kind === 'poison' ? [150, 220, 90] : DN.SILK[2], small: true });
    if (p.roll <= 0 && p.iframe <= 0 && !G.over && Math.hypot(p.x - s.x, p.y - s.y) < (s.big ? .75 : .55)) {
      s.dead = true;
      hurtPlayer(hitDamage(s.lvl) * (s.mul || .55), s.x, s.y, s.lvl, false, s.src || 'normal');
      if (s.kind === 'web') DN.snare(s.big ? 1.5 : 1.1); else if (s.kind === 'poison') { DN.poison(3, s.lvl); sound('poison_spit', .6); } else if (DN.shotHit) { DN.shotHit(s); continue; }
      pfx('acid-splash', p.x, p.y, { r: .6, life: .45, palette: s.kind === 'web' ? WEB_PAL : POISON_PAL });
      continue;
    }
    if (s.t > s.life || airBlocked(s.x, s.y) > .4) { s.dead = true; land(s); }
  }
  G.dnShots = L.filter(s => !s.dead);
}
function land(s) {
  if (s.kind === 'web') { DN.webPatch(s.x, s.y, s.big ? 1.5 : 1.05); sound('web_hit', .35); pfx('acid-splash', s.x, s.y, { r: .5, life: .4, palette: WEB_PAL }); }
  else if (s.kind === 'poison') { DN.pool(s.x, s.y, s.big ? 1.6 : 1.1, 4.5, s.lvl); sound('poison_spit', .5); }
  else { if (DN.shotLand) DN.shotLand(s); return; }
  if (s.arc && s.big) { const p = G.player; if (p.roll <= 0 && Math.hypot(p.x - s.x, p.y - s.y) < 1.4) { hurtPlayer(hitDamage(s.lvl) * (s.mul || 1.2), s.x, s.y, s.lvl, true, s.src || 'normal'); if (s.kind === 'web') DN.snare(1.4); else DN.poison(3.5, s.lvl, 1.3); } }
}
function floorTick(dt) {
  const p = G.player; let inWeb = false;
  if (G.dnWebs) { for (const w of G.dnWebs) { w.t -= dt; const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < w.r) { if (p.roll > 0) { w.t = Math.min(w.t, 0); sound('web_tear', .5); pfx('feather-burst', w.x, w.y, { r: .6, life: .35, palette: WEB_PAL }); } else inWeb = true; } }
    G.dnWebs = G.dnWebs.filter(w => w.t > 0); }
  if (G.dnPools) { for (const q of G.dnPools) { q.t -= dt; q.tick -= dt;
      if (q.tick <= 0 && p.roll <= 0 && !G.over && Math.hypot(p.x - q.x, p.y - q.y) < q.r) { q.tick = .5; DN.poison(2, q.lvl, .8); }
      if (Math.random() < dt * 6) { const a = Math.random() * TAU, r = Math.random() * q.r; G.sparks.push({ x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r, z: .02, vx: 0, vy: 0, vz: .6 + Math.random() * .6, t: 0, life: .5, color: [140, 210, 80], small: true }); } }
    G.dnPools = G.dnPools.filter(q => q.t > 0); }
  // 2페이즈 거미줄 바닥
  if (typeof PHASE !== 'undefined' && PHASE && PHASE.kind === 'web' && PHASE.st === 'done') { const z = hazardAt(p.x, p.y, 'web'); if (z && z.w > .1) inWeb = true; }
  return inWeb;
}
// 매 프레임 (update에서): 걸린 줄·독·쏘는 것·바닥
DN.tick = dt => {
  const p = G.player; if (!p) return;
  if (p.webRoot > 0) p.webRoot -= dt;
  if (p.webT > 0) { p.webT -= dt; if (p.roll > 0) tearWeb(p); }
  const inWeb = floorTick(dt);
  p.webK = (p.webT > 0 ? .42 : 1) * (inWeb ? .55 : 1);
  if (p.poisonT > 0 && !G.over) {
    p.poisonT -= dt; p.combatT = 0;
    p.hp = Math.max(1, p.hp - p.poisonDps * dt);   // 독으로는 죽지 않아요 (1에서 멈춤)
    if ((p.poisonFx = (p.poisonFx || 0) - dt) <= 0) { p.poisonFx = .5; addFloater(p.x, p.y, 1.6, Math.round(p.poisonDps * .5), rgb(140, 220, 80), false, p, 's'); sound('poison_tick', .35); }
    if (Math.random() < dt * 14) G.sparks.push({ x: p.x + (Math.random() - .5) * .5, y: p.y + (Math.random() - .5) * .5, z: .4 + Math.random(), vx: 0, vy: 0, vz: .8, t: 0, life: .5, color: [150, 230, 90], small: true });
  }
  shotsTick(dt);
  if (DN.bossTick) DN.bossTick(dt);
};
DN.reset = () => { G.dnShots = []; G.dnWebs = []; G.dnPools = []; G.dnLines = []; };

/* ---------- 움직임 ---------- */
// 굴 거미: 끊어 끊어 내달리며(멈칫·질주) 옆으로 돌아 들어와, 앞다리를 치켜들었다가(예고) 덮쳐 물어요(독). 문 뒤엔 물러나요
function aiSpider(e, dt, dx, dy, dist, spd) {
  const p = G.player, small = e.dn === 'spiderling';
  e.stride = (e.stride || 0) + dt * (e.burstOn ? 22 : 6);
  if (e.state === 'chase') {
    e.cd -= dt;
    if ((e.burstT = (e.burstT || 0) - dt) <= 0) { e.burstOn = !e.burstOn; e.burstT = e.burstOn ? .3 + Math.random() * .35 : .1 + Math.random() * .16; if (e.burstOn && Math.random() < .3 && dist < 10) sound('sp_skitter', .3); e.side = Math.random() < .5 ? -1 : 1; }
    if (e.ring == null) e.ring = Math.random() * TAU;
    const R = small ? .3 : 2.4, slot = e.ring + G.time * .4 * (e.side || 1), tx = p.x + Math.cos(slot) * R, ty = p.y + Math.sin(slot) * R, ddx = tx - e.x, ddy = ty - e.y, d = Math.hypot(ddx, ddy) || 1;
    const zig = Math.sin(G.time * 9 + e.bob) * .6, v = (e.burstOn ? (small ? 5.6 : 5.4) : .5) * spd * dt;
    const a = Math.atan2(ddy, ddx) + zig * (d > 1.5 ? .5 : 0);
    if (d > .3) { const m = Math.min(d, v); e.x += Math.cos(a) * m; e.y += Math.sin(a) * m; }
    e.yaw += clamp(angDiff(e.burstOn ? a : Math.atan2(dy, dx), e.yaw), -10 * dt, 10 * dt);
    if (small) { if (e.cd <= 0 && dist < e.r + .75 && !G.over) { e.state = 'bite'; e.t = .2; e.hitPlayer = false; e.yaw = Math.atan2(dy, dx); } return; }
    const busy = G.enemies.filter(o => o !== e && o.dn === 'spider' && (o.state === 'crouch' || o.state === 'pounce')).length;
    if (e.cd <= 0 && dist < 4.2 && busy < 2 && !G.over) { e.state = 'crouch'; e.t = .35; e.yaw = Math.atan2(dy, dx); sound('sp_hiss', .6); }
  } else if (e.state === 'crouch') {
    e.yaw = Math.atan2(dy, dx);
    if (e.t <= 0) { e.state = 'pounce'; e.t = .32; e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); e.hitPlayer = false; sound('sp_pounce', .7); }
  } else if (e.state === 'pounce' || e.state === 'bite') {
    const sp = e.state === 'bite' ? 5 : 10.5;
    if (e.state === 'pounce') { e.x += e.dx * sp * spd * dt; e.y += e.dy * sp * spd * dt; }
    if (!e.hitPlayer && dist < e.r + .55 && p.roll <= 0 && !G.over) {
      e.hitPlayer = true; hurtPlayer(hitDamage(e.lvl) * (small ? .45 : 1.05), e.x, e.y, e.lvl, false, 'normal'); DN.poison(small ? 1.6 : 2.6, e.lvl, small ? .5 : 1); sound('sp_bite', small ? .5 : .8);
    }
    if (e.t <= 0) { e.state = small ? 'chase' : 'back'; e.t = .45; e.cd = small ? .8 + Math.random() * .5 : 1.4 + Math.random(); }
  } else if (e.state === 'back') {   // 물고 나면 뒤로 물러나요
    const a = Math.atan2(-dy, -dx); e.x += Math.cos(a) * 3.6 * spd * dt; e.y += Math.sin(a) * 3.6 * spd * dt; e.burstOn = true;
    if (e.t <= 0) e.state = 'chase';
  }
}
// 실뽑이 거미: 5~7칸 거리에서 옆걸음, 돌아서서 배를 치켜들고(실젖이 번쩍) 실 뭉치를 쏴요 — 맞으면 발이 묶이고, 빗나가면 바닥에 끈끈이 그물
function aiSpitter(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'chase') {
    e.cd -= dt;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -5 * dt, 5 * dt);
    const want = dist > 7.5 ? 1 : dist < 5 ? -1 : 0, side = Math.sin(G.time * .8 + e.bob) * .9, c = Math.cos(e.yaw), sn = Math.sin(e.yaw);
    e.x += (c * want * 2.4 - sn * side) * spd * dt; e.y += (sn * want * 2.4 + c * side) * spd * dt;
    e.stride = (e.stride || 0) + dt * 12 * (want || Math.abs(side) > .3 ? 1 : .2);
    if (e.cd <= 0 && dist < 10.5 && !G.over) { e.state = 'turn'; e.t = .45; }
  } else if (e.state === 'turn') {   // 엉덩이를 내 쪽으로
    e.yaw += clamp(angDiff(Math.atan2(dy, dx) + Math.PI, e.yaw), -9 * dt, 9 * dt); e.stride = (e.stride || 0) + dt * 14;
    if (e.t <= 0) { e.state = 'aim'; e.t = .6; e.T = .6; sound('sp_hiss', .45); }
  } else if (e.state === 'aim') {
    e.yaw = Math.atan2(dy, dx) + Math.PI;
    if (e.t <= 0) {
      const a = Math.atan2(dy, dx), b = Math.cos(e.yaw), c = Math.sin(e.yaw);
      DN.shoot({ x: e.x + b * .8, y: e.y + c * .8, z: .9, dx: Math.cos(a), dy: Math.sin(a), v: 10, life: 1.15, lvl: e.lvl, kind: 'web' });
      sound('web_shoot', .7); e.state = 'rec'; e.t = .45;
    }
  } else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = 2.4 + Math.random(); } }
}
// 알주머니: 가까이 가면 부르르 떨다가 터져 새끼 거미 셋 (그 전에 깨부수면 안 나와요)
function aiEggsac(e, dt, dx, dy, dist) {
  if (e.state === 'idle') { if ((dist < 3.4 || e.hp < e.maxHp * .999 && dist < 8) && !G.over) { e.state = 'hatch'; e.t = 1.1; sound('egg_wobble', .7); } }
  else if (e.state === 'hatch' && e.t <= 0) {
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * TAU + Math.random(), x = e.x + Math.cos(a) * .5, y = e.y + Math.sin(a) * .5; if (!canStand(x, y, .2)) continue;
      spawnEnemy('spiderling', x, y, e.lvl); const s = G.enemies[G.enemies.length - 1]; Object.assign(s, { awake: true, state: 'spawn', t: .25, cd: .4 + Math.random() * .4 });
    }
    sound('egg_pop', .8); pfx('acid-splash', e.x, e.y, { r: .7, life: .5, palette: POISON_PAL }); burst(e.x, e.y, .3, 12, DN.SILK[2]);
    e.state = 'dead'; e.t = 0; e.hatched = true;
  }
}
// 정예 독털 거미: 크게 뛰어올라 내리찍기(착지 자리 예고) · 엉덩이 털을 털어 독 가루 부채꼴 · 실 뭉치를 둥글게
function aiHairy(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.state === 'chase') {
    e.cd -= dt; e.stride = (e.stride || 0) + dt * 9;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -4 * dt, 4 * dt);
    if (dist > 1.8) { e.x += Math.cos(e.yaw) * 2.7 * spd * dt; e.y += Math.sin(e.yaw) * 2.7 * spd * dt; }
    if (e.cd <= 0 && !G.over) {
      const m = (e.moves = (e.moves || 0) + 1) % 3;
      if (m === 1 && dist < 9) { e.state = 'leapW'; e.t = .7; e.tx = p.x; e.ty = p.y; sound('sp_hiss', .8); }
      else if (m === 2 && dist < 5) { e.state = 'flickW'; e.t = .6; e.yaw = Math.atan2(dy, dx) + Math.PI; sound('sp_skitter', .7); }
      else { e.state = 'webW'; e.t = .7; sound('sp_hiss', .7); }
    }
  } else if (e.state === 'leapW') {
    e.yaw = Math.atan2(e.ty - e.y, e.tx - e.x); if (e.t > .25) { e.tx = p.x; e.ty = p.y; }
    if (e.t <= 0) { e.state = 'leap'; e.t = .55; e.sx = e.x; e.sy = e.y; sound('sp_pounce', 1); }
  } else if (e.state === 'leap') {
    const u = clamp(1 - e.t / .55, 0, 1), nx = lerp(e.sx, e.tx, u), ny = lerp(e.sy, e.ty, u);
    if (canStand(nx, ny, .5)) { e.x = nx; e.y = ny; }
    if (e.t <= 0) {
      if (Math.hypot(p.x - e.x, p.y - e.y) < 2 && p.roll <= 0) { hurtPlayer(hitDamage(e.lvl) * 1.8, e.x, e.y, e.lvl, true, 'normal'); DN.poison(3, e.lvl); }
      G.shake = Math.max(G.shake, .3); dustRing(e.x, e.y, 10, 1.2); rocks(e.x, e.y, 3, { spread: TAU, v: 2, vz: 3 }); sound('leap_land'); pfx('heavy-landing', e.x, e.y, { r: 1.2, light: .4 });
      e.state = 'rec'; e.t = .6;
    }
  } else if (e.state === 'flickW') {
    if (e.t <= 0) {   // 독 털 가루: 뒤로(내 쪽으로) 부채꼴
      const a = e.yaw + Math.PI;
      for (let k = -1; k <= 1; k++) pfx('poison-cloud', e.x + Math.cos(a + k * .45) * 2.2, e.y + Math.sin(a + k * .45) * 2.2, { r: 1, life: 1.1, palette: POISON_PAL });
      const da = Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), a));
      if (dist < 4 && da < .7 && p.roll <= 0) { hurtPlayer(hitDamage(e.lvl) * .8, e.x, e.y, e.lvl, false, 'normal'); DN.poison(4, e.lvl, 1.3); }
      sound('poison_spit', .8); e.state = 'rec'; e.t = .5;
    }
  } else if (e.state === 'webW') {
    if (e.t <= 0) { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + e.yaw; DN.shoot({ x: e.x + Math.cos(a) * .9, y: e.y + Math.sin(a) * .9, dx: Math.cos(a), dy: Math.sin(a), v: 7.5, life: .9, lvl: e.lvl, kind: 'web' }); } sound('web_shoot', 1); e.state = 'rec'; e.t = .6; }
  } else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = 1.5 + Math.random() * .6; } }
}
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (e.dn === 'brood') return DN.aiBrood(e, dt, dx, dy, dist, spd);
  if (e.state === 'groggy' && e.dn !== 'hairy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.dn === 'spitter') aiSpitter(e, dt, dx, dy, dist, spd);
  else if (e.dn === 'eggsac') aiEggsac(e, dt, dx, dy, dist);
  else if (e.dn === 'hairy') aiHairy(e, dt, dx, dy, dist, spd);
  else aiSpider(e, dt, dx, dy, dist, spd);
};
// 죽을 때: 거미는 다리를 오그리고 독 피가 튀어요
DN.death = e => {
  if (!e.dn || e.hatched) return;
  sound('sp_die', e.dn === 'spiderling' ? .4 : e.type === 'elite' ? 1 : .7);
  if (e.dn !== 'eggsac') pfx('acid-splash', e.x, e.y, { r: e.dn === 'spiderling' ? .4 : e.type === 'elite' ? 1.1 : .7, life: .5, palette: POISON_PAL });
  else burst(e.x, e.y, .3, 10, DN.SILK[2]);
};

/* ---------- 매 프레임 그림 (적 다음에): 쏘는 것·바닥 그물·독 웅덩이·예고·발에 감긴 실 ---------- */
DN.drawWorld = () => {
  const t = G.time, tick = Math.floor(t * 12), silk = rgb(...DN.SILK[2]), silk3 = rgb(...DN.SILK[3]), silk1 = rgb(...DN.SILK[1]);
  if (G.dnWebs) for (const w of G.dnWebs) {   // 끈끈이 그물: 바큇살과 고리, 사라질 땐 성기게
    const al = Math.min(1, w.t / .8), pts = [], hot = [];
    for (let s = 0; s < 8; s++) { const a = w.a + s / 8 * TAU; for (let r = .1; r < w.r; r += .07) { const q = project(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, .02); if (bayerAt(q.sx | 0, q.sy | 0) < al) pts.push([q.sx | 0, q.sy | 0]); } }
    for (let r = .3; r < w.r; r += .26) for (let a = 0; a < TAU; a += .12 / r) { const q = project(w.x + Math.cos(a) * r, w.y + Math.sin(a) * r, .02); if (bayerAt(q.sx | 0, q.sy | 0) < al * .8) (r > w.r - .3 ? hot : pts).push([q.sx | 0, q.sy | 0]); }
    drawDots(pts, silk); drawDots(hot, silk3);
  }
  if (G.dnPools) for (const q of G.dnPools) {   // 독 웅덩이: 끓는 초록, 가장자리 밝게
    const al = Math.min(1, q.t / .6, (q.T - q.t) / .25), A = [], B = [];
    for (let r = .1; r < q.r; r += .09) for (let a = 0; a < TAU; a += .1 / r) {
      const w = q.r * (.85 + .15 * Math.sin(a * 5 + q.T)), pp = project(q.x + Math.cos(a) * r * w / q.r, q.y + Math.sin(a) * r * w / q.r, .02);
      if (bayerAt(pp.sx | 0, pp.sy | 0) < al * (r > q.r - .2 ? 1 : .55)) (r > q.r - .2 || Math.sin(r * 9 - t * 5 + a * 3) > .8 ? B : A).push([pp.sx | 0, pp.sy | 0]);
    }
    drawDots(A, rgb(70, 130, 40)); drawDots(B, rgb(170, 236, 100));
  }
  if (G.dnShots) for (const s of G.dnShots) {   // 실 뭉치(흰 공+꼬리 실) · 독 덩어리(초록 방울)
    if (s.kind === 'web') { sphere(s.x, s.y, s.z, s.big ? .2 : .14, DN.SILK[3], 'cloth'); const tl = project(s.x - (s.dx || 0) * .8, s.y - (s.dy || 0) * .8, s.z), hd = project(s.x, s.y, s.z); zLine(tl, hd, silk); }
    else if (s.kind === 'poison') { sphere(s.x, s.y, s.z, s.big ? .22 : .15, [120, 200, 70], 'gloss'); sphere(s.x - .04, s.y - .04, s.z + .05, .06, [220, 255, 170], 'glow'); }
    else { if (DN.drawShot) DN.drawShot(s); continue; }
    castShadow(s.x, s.y, s.z, .15, 1, .5);
  }
  for (const e of G.enemies) {   // 예고
    if (!e.dn || !alive(e)) continue;
    if (e.dn === 'spider' && e.state === 'crouch') lineMark(e.x, e.y, e.yaw, 4.4, .22, HURT, tick);
    else if ((e.dn === 'spitter') && e.state === 'aim') { const p = G.player, a = Math.atan2(p.y - e.y, p.x - e.x); lineMark(e.x, e.y, a, Math.min(11, Math.hypot(p.x - e.x, p.y - e.y) + 1), .12, silk3, tick); }
    else if (e.dn === 'hairy' && e.state === 'leapW') { warnDisc(e.tx, e.ty, 2); ring(e.tx, e.ty, 2, 40, HURT, true); }
    else if (e.dn === 'hairy' && e.state === 'flickW') { const a = e.yaw + Math.PI; for (const s of [-.7, 0, .7]) lineMark(e.x, e.y, a + s, 4, .1, rgb(150, 230, 90), tick); }
  }
  // 발에 감긴 실
  const p = G.player;
  if (p && p.webT > 0) {
    const k = Math.min(1, p.webT / 2.6), n = 4 + Math.round(k * 8);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + p.x * 3, r0 = .18, r1 = .5 + hash(i, 3) * .3, h = .1 + hash(i, 5) * (k * 1.1);
      DN.silkLine([p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0, h], [p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1, 0], i & 1 ? silk3 : silk, 0, 3); }
    if (k > .6) for (let h = .2; h < 1.4; h += .22) sphere(p.x, p.y, h, .3, DN.SILK[2 + ((h * 10 | 0) & 1)], 'cloth');   // 거의 고치가 됨
  }
  if (DN.drawBroodWorld) DN.drawBroodWorld();
};

/* ---------- 무리에 알주머니 섞기 (populate 끝에서) ---------- */
DN.populated = Z => {
  if (!Z || MAP.den !== 'spider') return;
  const R = Math.random, L = areaLevel(MAP.zone), room = MAP.bossGate ? MAP.bossGate.room : null;
  for (const c of MAP.clearings) {
    if (c.main === 0 || (room && Math.hypot(c.x - room.x, c.y - room.y) < room.r + 2) || R() > .55) continue;
    const n = 1 + (R() < .4 ? 1 : 0);
    for (let k = 0, made = 0; k < 30 && made < n; k++) {
      const a = R() * TAU, d = R() * (c.r - 1.2), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (!canStand(x, y, .8) || MAP.lanterns.some(l => Math.hypot(l.x - x, l.y - y) < 5)) continue;
      spawnEnemy('eggsac', x, y, Math.min(LV_CAP, L)); made++;
    }
  }
  for (const q of MAP.pois) if (q.type === 'eggs') for (let k = 0; k < 3; k++) { const a = k * 2.1 + .5, x = q.x + Math.cos(a) * 2.4, y = q.y + Math.sin(a) * 2.4; if (canStand(x, y, .6)) spawnEnemy('eggsac', x, y, Math.min(LV_CAP, L)); }
};
})();

/* ======================================================================================================
   보스: 거미 여왕 아르케나 — 거대한 거미 몸 위로 솟은 잿빛 여인의 상체. 여섯 개의 붉은 눈, 등딱지 왕관, 실로 짠 긴 머리채,
   아래 한 쌍의 가는 팔로 등불 조각을 감싼 고치를 품고 있어요.
   기술: 앞다리 찍기(두 번) · 실 뭉치 부채 · 독 덩어리 포물선 · 천장으로 올라가 떨어지기 · 알 낳기(체력 70%·40%) · 대표기 '여왕의 그물'
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
DN.BOSS_SCALE = { brood: 1.55, gobking: 1.6 };
const BK = 2.5;   // 거미 몸 크기
const BR = { col: [66, 46, 76], col2: [92, 56, 96], band: [232, 46, 70], leg: [58, 42, 68], knee: [136, 34, 56], eye: [255, 70, 80] };
const SKIN = [182, 166, 198], SKIN_D = [124, 108, 144], CHITIN = [52, 40, 64], CRIM = [200, 34, 56], HAIR = [214, 212, 226];
const AR = { stabW: .75, volleyW: .7, spitW: .6, climbW: .5, broodW: 1.1, rec: .6 };

/* ---------- 움직임 ---------- */
function stabHit(e, n) {   // 앞다리 하나가 앞 땅을 찍어요
  const p = G.player, a = e.yaw + (n ? .3 : -.3), x = e.x + Math.cos(a) * 4.2, y = e.y + Math.sin(a) * 4.2;
  bossImpact(x, y, .95, { snd: 'brood_stab', rocks: true, pfx: 'heavy-landing' });
  const d = Math.hypot(p.x - x, p.y - y), da = Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.yaw)), dd = Math.hypot(p.x - e.x, p.y - e.y);
  if (p.roll <= 0 && (d < 1.6 || (dd < 4.8 && da < .45))) { hurtPlayer(hitDamage(e.lvl) * 2 * 1.7, x, y, e.lvl, true, 'boss'); DN.poison(2.5, e.lvl, 1.2); }
}
DN.aiBrood = (e, dt, dx, dy, dist, spd) => {
  const p = G.player, half = e.raged;
  e.summoned = e.summoned || 0;
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.state === 'chase') {
    e.cd -= dt; e.stride = (e.stride || 0) + dt * 7;
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2.6 * dt, 2.6 * dt);
    if (dist > 3.6) { e.x += Math.cos(e.yaw) * 2.3 * spd * dt; e.y += Math.sin(e.yaw) * 2.3 * spd * dt; }
    const want = e.hp < e.maxHp * (e.summoned ? .4 : .7) && e.summoned < 2;
    if (want) { e.state = 'broodW'; e.t = AR.broodW; e.summoned++; bossVoice(e, 'roar'); fsQuake('v', 3, .6, 9); padRumble(.5, .4, 300); return; }
    if (e.cd <= 0 && !G.over) {
      const m = (e.moves = (e.moves || 0) + 1) % 4;
      if (m === 1 || (dist < 4.4 && m !== 3)) { e.state = 'stabW'; e.t = AR.stabW; bossVoice(e, 'grunt'); }
      else if (m === 2) { e.state = 'volleyW'; e.t = AR.volleyW; bossVoice(e, 'grunt'); sound('sp_hiss', .8); }
      else if (m === 3) { e.state = 'climbW'; e.t = AR.climbW; bossVoice(e, 'roar', .9); sound('brood_climb', .9); }
      else { e.state = 'spitW'; e.t = AR.spitW; bossVoice(e, 'grunt'); }
    }
  } else if (e.state === 'stabW') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -3 * dt, 3 * dt);
    if (e.t <= 0) { e.state = 'stab'; e.t = .5; e.n = 0; stabHit(e, 0); }
  } else if (e.state === 'stab') {
    if (e.n === 0 && e.t <= .28) { e.n = 1; stabHit(e, 1); }
    if (e.t <= 0) { e.state = 'rec'; e.t = .55; }
  } else if (e.state === 'volleyW') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -3 * dt, 3 * dt);
    if (e.t <= 0) {
      const n = half ? 7 : 5, a0 = Math.atan2(dy, dx);
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * .26; DN.shoot({ x: e.x + Math.cos(a) * 2.2, y: e.y + Math.sin(a) * 2.2, z: 1.8, dx: Math.cos(a), dy: Math.sin(a), v: 9.5, life: 1.35, lvl: e.lvl, kind: 'web', big: true, mul: 1.4, src: 'boss' }); }
      sound('web_shoot', 1.1); fsKick(a0 + Math.PI, 2); e.state = 'rec'; e.t = .55;
    }
  } else if (e.state === 'spitW') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -3 * dt, 3 * dt);
    if (e.t <= 0) {
      for (let k = 0; k < (half ? 4 : 3); k++) { const a = Math.random() * TAU, r = k ? 1.4 + Math.random() * 1.8 : 0, tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
        DN.shoot({ arc: true, sx: e.x + Math.cos(e.yaw) * 1.2, sy: e.y + Math.sin(e.yaw) * 1.2, tx, ty, x: e.x, y: e.y, life: .8 + k * .12, hgt: 2.6, lvl: e.lvl, kind: 'poison', big: true, mul: 1.6, src: 'boss' }); }
      sound('poison_spit', 1); e.state = 'rec'; e.t = .5;
    }
  } else if (e.state === 'climbW') {   // 위로 실을 쏘고
    if (e.t <= 0) { e.state = 'under'; e.sub = 'up'; e.t = .55; e.jz = 0; e.hx0 = e.x; e.hy0 = e.y; sound('boss_lift', .6); }
  } else if (e.state === 'under') {   // 천장 어둠 속: 그림자만 나를 따라와요, 멈추면 곧 떨어져요
    if (e.sub === 'up') { e.jz = 7.5 * EASE.outQuad(clamp(1 - e.t / .55, 0, 1)); if (e.t <= 0) { e.sub = 'hang'; e.t = half ? 1.1 : 1.4; e.tx = p.x; e.ty = p.y; } }
    else if (e.sub === 'hang') {
      if (e.t > .38) { const k = 1 - Math.exp(-dt * 6); e.tx = lerp(e.tx, p.x, k); e.ty = lerp(e.ty, p.y, k); }
      if (e.t <= 0) { e.sub = 'fall'; e.t = .26; e.x = e.tx; e.y = e.ty; e.jz = 7.5; sound('sk_whoosh', .7); }
      if ((e.tick = (e.tick || 0) - dt) <= 0) { e.tick = .3; sound('sp_skitter', .35); G.sparks.push({ x: e.tx + (Math.random() - .5), y: e.ty + (Math.random() - .5), z: 5, vx: 0, vy: 0, vz: -3, t: 0, life: .8, color: [120, 110, 120], small: true }); }
    } else if (e.sub === 'fall') {
      e.jz = 7.5 * (e.t / .26) ** 2;
      if (e.t <= 0) {
        e.jz = 0; e.state = 'rec'; e.t = 1.05; e.sub = null;
        if (!canStand(e.x, e.y, 1)) { e.x = e.hx0; e.y = e.hy0; }
        bossImpact(e.x, e.y, 2.2, { snd: 'brood_drop' }); fsFocus(e.x, e.y, 1.5, { life: .3, n: 24, al: .5 });
        if (Math.hypot(p.x - e.x, p.y - e.y) < 2.6 && p.roll <= 0) hurtPlayer(hitDamage(e.lvl) * 2 * 2.4, e.x, e.y, e.lvl, true, 'boss');
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, x = e.x + Math.cos(a) * 3, y = e.y + Math.sin(a) * 3; DN.webPatch(x, y, 1.1, 7); }
        pfx('root-snare', e.x, e.y, { r: 2.6, life: .9, palette: DN.WEB_PAL });
      }
    }
  } else if (e.state === 'broodW') {   // 알 낳기: 배가 불룩불룩, 둘레에 알주머니 셋과 천장에서 거미 둘
    if (e.t <= 0) {
      for (let k = 0; k < 3; k++) { const a = e.yaw + Math.PI + (k - 1) * .9, x = e.x + Math.cos(a) * 3, y = e.y + Math.sin(a) * 3;
        if (!canStand(x, y, .6)) continue; spawnEnemy('eggsac', x, y, e.lvl - 2); const s = G.enemies[G.enemies.length - 1]; Object.assign(s, { awake: true, state: 'hatch', t: 2.2 }); pfx('acid-splash', x, y, { r: .6, life: .5, palette: DN.POISON_PAL }); }
      for (let k = 0; k < 2; k++) { const a = Math.random() * TAU, x = p.x + Math.cos(a) * 3.5, y = p.y + Math.sin(a) * 3.5;
        if (!canStand(x, y, .6)) continue; spawnEnemy('spider', x, y, e.lvl - 2); const s = G.enemies[G.enemies.length - 1]; Object.assign(s, { awake: true, state: 'spawn', t: .9, T: .9, drop: true, cd: 1 }); }
      sound('egg_pop', 1); e.state = 'rec'; e.t = .7;
    }
  } else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = half ? .9 : 1.3; } }
};
// 대표기 '여왕의 그물': 여왕에게서 바큇살 여덟 줄이 차례로 뻗고, 그다음 둥근 줄 하나 — 맞으면 발이 묶여요
DN.sig = (e, id, a) => {
  if (id !== 'brood') return false;
  for (let k = 0; k < 8; k++) sigAdd(e, { shape: 'line', x: e.x, y: e.y, a: a + k / 8 * TAU, len: 12, w: .55, T: 1.05 + (k & 1) * .45, col: [226, 230, 244], mul: 2.2, web: true });
  sigAdd(e, { shape: 'donut', x: e.x, y: e.y, r0: 4.2, r1: 5.6, T: 2.2, col: [226, 230, 244], mul: 2.4, web: true });
  return true;
};

/* ---------- 그리기 ---------- */
function broodPose(e, B) {
  const s = e.state, since = B.since;
  const T = { hl: [.5, -.34, 1.25], hr: [.5, .34, 1.25], lean: 0, head: 0, rear: 0, stab: 0, abdUp: 0, H: .42, spread: 1, open: 0, snap: 9 };
  if (s === 'chase') { const w = Math.sin((e.stride || 0) * .5) * .06; T.hl = [.5 + w, -.36, 1.2]; T.hr = [.5 - w, .36, 1.2]; }
  else if (s === 'stabW') { const u = clamp(since / AR.stabW, 0, 1); T.rear = u; T.lean = -.35 * u; T.hl = [.25, -.55, 1.95]; T.hr = [.25, .55, 1.95]; T.head = -.25; T.open = u; }
  else if (s === 'stab') { T.stab = 1; T.lean = .45; T.hl = [.95, -.3, .95]; T.hr = [.95, .3, .95]; T.head = .25; T.snap = 22; }
  else if (s === 'volleyW') { const u = clamp(since / AR.volleyW, 0, 1); T.abdUp = u; T.lean = -.2; T.hl = [.3, -.85, 1.6]; T.hr = [.3, .85, 1.6]; T.head = -.15; T.open = u; }
  else if (s === 'spitW') { T.head = -.5 + clamp(since / AR.spitW, 0, 1) * .2; T.lean = -.3; T.hl = [.45, -.5, 1.45]; T.hr = [.45, .5, 1.45]; T.open = 1; }
  else if (s === 'climbW') { T.H = .3; T.hl = [.3, -.3, 2.1]; T.hr = [.3, .3, 2.1]; T.head = -.6; T.lean = -.2; }
  else if (s === 'broodW') { T.H = .34; T.hl = [.55, -.18, .95]; T.hr = [.55, .18, .95]; T.head = .3; T.lean = .15; }
  else if (s === 'groggy') { T.H = .2; T.spread = 1.25; T.lean = .55; T.head = .55; T.hl = [.8, -.45, .55]; T.hr = [.8, .45, .55]; }
  else if (s === 'dead') { T.H = .14; T.lean = -.5; T.head = -.4; T.hl = [.1, -.7, .9]; T.hr = [.1, .7, .9]; }
  else if (s === 'rec') { T.lean = .1; }
  if (s === 'under' || s === 'climbW') { T.hl = [.3, -.3, 2.2]; T.hr = [.3, .3, 2.2]; }
  return bossEase(e, T, B.dt);
}
DN.drawBrood = e => {
  const B = bossMotion(e), S = broodPose(e, B), fl = e.flash > 0, dead = e.state === 'dead';
  const z = e.state === 'under' ? (e.jz || 0) : 0;
  if (z > 5.5) return;   // 천장 어둠 속
  const pulse = e.state === 'broodW' ? 1 + Math.sin(G.time * 14) * .08 : 1;
  const run = e.state === 'chase' ? .8 : e.state === 'under' ? 0 : .15;
  const curl = dead ? clamp(1 - e.t / .35, 0, 1) * .7 : 0;
  const body = DN.spiderBody(e, { k: BK, z, C: BR, H: S.H, run, gait: e.stride || 0, rear: S.rear, stab: S.stab, abd: 1.25 * pulse, abdUp: S.abdUp, spin: e.state === 'volleyW', spread: S.spread, curl, air: z > .3, noHead: true, L1: .5, L2: .6 });
  const P = body.P, H = body.H, fx = Math.cos(e.yaw), fy = Math.sin(e.yaw);
  const col = c => fl ? FLASH : c;
  // 상체: 허리 → 가슴 → 어깨 (앞으로·뒤로 기울어요)
  const ln = S.lean, base = P(.28, 0, H + .02), chest = P(.33 + ln * .3, 0, H + .52 - Math.abs(ln) * .05), neck = P(.35 + ln * .45, 0, H + .78);
  const waist = [lerp(base[0], chest[0], .45), lerp(base[1], chest[1], .45), lerp(base[2], chest[2], .45)];
  capsule(base, waist, .085 * BK, .07 * BK, () => col(SKIN_D), 'solid');   // 가는 허리 → 넓은 가슴
  capsule(waist, chest, .07 * BK, .1 * BK, () => col(SKIN), 'solid');
  // 배 앞 등딱지 판과 핏빛 모래시계
  { const bp = [lerp(base[0], waist[0], .5) + fx * .06 * BK, lerp(base[1], waist[1], .5) + fy * .06 * BK, lerp(base[2], waist[2], .5)];
    sphere(bp[0], bp[1], bp[2], .062 * BK, col(CHITIN), 'lacq');
    for (const dz of [.028, -.028]) sphere(bp[0] + fx * .05 * BK, bp[1] + fy * .05 * BK, bp[2] + dz * BK, .022 * BK, col(CRIM), 'lacq'); }
  // 등딱지 가슴판과 핏빛 테
  for (let k = 0; k < 4; k++) { const u = .35 + k * .18, c = [lerp(base[0], chest[0], u) + fx * .1 * BK, lerp(base[1], chest[1], u) + fy * .1 * BK, lerp(base[2], chest[2], u)]; sphere(c[0], c[1], c[2], (.07 + k * .012) * BK, col(CHITIN), 'lacq'); }
  for (const sd of [-1, 1]) { const q = P(.36 + ln * .35, sd * .1, H + .62); sphere(q[0], q[1], q[2], .045 * BK, col(CRIM), 'lacq'); }
  // 어깨·팔 (위 한 쌍): 손가락 대신 긴 낫 발톱 셋
  for (const sd of [-1, 1]) {
    const sh = P(.33 + ln * .38, sd * .17, H + .66), tg = sd < 0 ? S.hl : S.hr, hd = P(tg[0], tg[1], tg[2] + H - .42);
    const { el, wr } = rwIK(sh, hd, .36 * BK, .36 * BK, [-fx * .3 + (-fy) * sd * .5, -fy * .3 + fx * sd * .5, -.4]);
    sphere(sh[0], sh[1], sh[2], .075 * BK, col(CHITIN), 'lacq');
    for (let k = 0; k < 3; k++) { const a = sd * (.5 + k * .35); sphere(sh[0] + Math.cos(e.yaw + a) * .04 * BK, sh[1] + Math.sin(e.yaw + a) * .04 * BK, sh[2] + .06 * BK - k * .02 * BK, .035 * BK, col(CRIM), 'lacq'); }   // 어깨 가시
    taper(sh, el, .05 * BK, .04 * BK, col(SKIN), 'solid');
    taper(el, wr, .05 * BK, .045 * BK, col(CHITIN), 'lacq');   // 등딱지 팔목 덮개
    for (let k = -1; k <= 1; k++) {   // 낫 발톱
      const ua = [wr[0] - el[0], wr[1] - el[1], wr[2] - el[2]], m = Math.hypot(...ua) || 1, u = ua.map(v => v / m), side = [-fy * k * .05 * BK, fx * k * .05 * BK, 0];
      const c1 = [wr[0] + u[0] * .18 * BK + side[0], wr[1] + u[1] * .18 * BK + side[1], wr[2] + u[2] * .18 * BK], c2 = [c1[0] + u[0] * .12 * BK + side[0] * 1.4, c1[1] + u[1] * .12 * BK + side[1] * 1.4, c1[2] - .08 * BK];
      capsule(wr, c1, .022 * BK, .016 * BK, () => col(SKIN_D), 'solid'); capsule(c1, c2, .016 * BK, .004 * BK, () => col([230, 226, 236]), 'gloss');
    }
  }
  // 아래 한 쌍의 가는 팔: 등불 조각을 감싼 고치를 품어요
  const coc = P(.5 + ln * .2, 0, H + .32);
  for (const sd of [-1, 1]) { const a0 = P(.36 + ln * .2, sd * .1, H + .4), m = P(.48 + ln * .2, sd * .2, H + .3); capsule(a0, m, .025 * BK, .02 * BK, () => col(CHITIN), 'lacq'); capsule(m, [coc[0] + (-fy) * sd * .08 * BK, coc[1] + fx * sd * .08 * BK, coc[2]], .02 * BK, .012 * BK, () => col(CHITIN), 'lacq'); }
  if (!dead) {   // 고치: 잿빛 실을 감은 작은 덩이, 실 틈으로 등불 빛이 새요
    const gl = .5 + .5 * Math.sin(G.time * 3);
    for (const [dz, r, c] of [[.05, .06, 1], [-.02, .07, 2], [-.08, .05, 1]]) sphere(coc[0], coc[1], coc[2] + dz * BK, r * BK, col(DN.SILK[c]), 'cloth');
    sphere(coc[0] + fx * .05 * BK, coc[1] + fy * .05 * BK, coc[2] - .01 * BK, .032 * BK, fl ? FLASH : [255, 196 + gl * 44, 100 + gl * 60], 'glow');   // 실 사이로 새는 등불 빛
    for (const dz of [.07, -.05]) { const a = [coc[0] - fy * .07 * BK, coc[1] + fx * .07 * BK, coc[2] + dz * BK], b = [coc[0] + fy * .07 * BK, coc[1] - fx * .07 * BK, coc[2] + dz * BK - .04]; zLine(project(...a), project(...b), rgb(...DN.SILK[0])); }
    e.shardAt = [coc[0], coc[1], coc[2]];
  }
  // 목·머리: 고개를 숙이고 젖혀요
  const hd = S.head, head = P(.37 + ln * .5 + hd * .1, 0, H + .95 - Math.abs(hd) * .05);
  capsule(chest, neck, .06 * BK, .045 * BK, () => col(SKIN), 'solid');
  sphere(head[0], head[1], head[2], .1 * BK, col(SKIN), 'solid');
  sphere(head[0] + fx * .02 * BK, head[1] + fy * .02 * BK, head[2] - .06 * BK, .075 * BK, col(SKIN_D), 'solid');   // 턱
  // 여섯 개의 붉은 눈 (두 줄)
  const eye = fl ? FLASH : (Math.sin(G.time * 5) > .9 ? [255, 200, 200] : BR.eye);
  for (const sd of [-1, 1]) for (let r = 0; r < 3; r++) {
    const s2 = sd * (r === 2 ? .02 : .04 + r * .015), h = (r === 2 ? .045 : r ? -.005 : .025) - hd * .03, q = P(.37 + ln * .5 + hd * .1 + .085, s2, H + .95 + h);
    sphere(q[0], q[1], q[2], (r === 0 ? .016 : .011) * BK, eye, 'glow');
  }
  // 아래턱 송곳니 (벌리면 벌어져요)
  for (const sd of [-1, 1]) { const o = S.open * .03, a = P(.42 + ln * .5 + hd * .1, sd * .025, H + .88), b = P(.47 + ln * .5 + hd * .15, sd * (.03 + o), H + .8 - o); capsule(a, b, .016 * BK, .005 * BK, () => col([60, 40, 60]), 'lacq'); }
  // 등딱지 왕관: 뒤로 뻗은 가시 다섯, 끝이 핏빛
  for (let k = 0; k < 5; k++) {
    const s2 = (k - 2) * .05, len = k === 2 ? .3 : .22 - Math.abs(k - 2) * .02, a = P(.33 + ln * .5 + hd * .05, s2, H + 1.02), b = P(.2 + ln * .45 - .06 * Math.abs(k - 2), s2 * 2.2, H + 1.02 + len);
    taper(a, b, .03 * BK, .006 * BK, col(CHITIN), 'lacq'); sphere(b[0], b[1], b[2], .012 * BK, col(CRIM), 'lacq');
  }
  // 실로 짠 머리채: 머리 뒤에서 등으로 길게 늘어져요
  for (let k = 0; k < 7; k++) {
    const s2 = (k - 3) * .03, a = P(.3 + ln * .5, s2, H + 1), sw = Math.sin(G.time * 1.6 + k) * .03, m = P(.18 + ln * .3, s2 * 2.2 + sw, H + .7), b = P(.08 + ln * .1, s2 * 2.8 + sw * 1.5, H + .35 + hash(k, 3) * .1);
    taper(a, m, .022 * BK, .016 * BK, col(HAIR), 'cloth'); taper(m, b, .016 * BK, .004 * BK, col(k & 1 ? HAIR : DN.SILK[1]), 'cloth');
  }
  if (z > .3) DN.silkLine([e.x, e.y, z + 1.6 * BK], [e.x, e.y, 8], rgb(...DN.SILK[2]));   // 올라가는 줄
};
// 떨어질 자리: 촘촘한 붉은 테두리 + 안쪽이 차오르는 디더, 떨어지기 직전엔 흰 테
function dropMark(x, y, R, k) {
  warnDisc(x, y, R, k);   // 12/4: 깜빡이는 붉은 바탕 (game.js warnArea)
  const edge = [], fill = [], hot = [], th = .12 + k * .3;
  for (let a = 0; a < TAU; a += .5 / (R * S)) { const q = project(x + Math.cos(a) * R, y + Math.sin(a) * R, .02); edge.push([q.sx | 0, q.sy | 0]); }
  const rk = R * k;
  for (let r = .15; r < R; r += .1) for (let a = 0; a < TAU; a += .1 / r) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .02), b = bayerAt(q.sx | 0, q.sy | 0); if (r < rk && b < th) fill.push([q.sx | 0, q.sy | 0]); else if (Math.abs(r - rk) < .07) hot.push([q.sx | 0, q.sy | 0]); }
  drawDots(fill, HURT); drawDots(edge, k > .92 ? rgb(255, 236, 220) : HURT); drawDots(hot, rgb(255, 150, 120));
}
// 매 프레임: 천장에 매달린 동안 땅의 그림자·떨어질 자리, 기어오를 때 위로 뻗는 실
DN.drawBroodWorld = () => {
  for (const e of G.enemies) {
    if (e.dn !== 'brood') continue;
    if (e.state === 'climbW') { const k = clamp(1 - e.t / AR.climbW, 0, 1); DN.silkLine([e.x, e.y, 2.6], [e.x, e.y, 2.6 + k * 6], rgb(...DN.SILK[3])); }
    if (e.state === 'under' && e.sub !== 'up') {
      const x = e.tx, y = e.ty, k = e.sub === 'fall' ? 1 : clamp(1 - e.t / 1.4, .3, 1), R = 2.6 * (.6 + .4 * k), pts = [];
      for (let r = .2; r < R; r += .12) for (let a = 0; a < TAU; a += .14 / r) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .02); if (bayerAt(q.sx | 0, q.sy | 0) < .35 * k) pts.push([q.sx | 0, q.sy | 0]); }
      drawDots(pts, rgb(8, 6, 12));
      dropMark(x, y, 2.6, k);
      DN.silkLine([x, y, 4], [x, y, 9], rgb(...DN.SILK[1]));
    }
    if (e.state === 'stabW') { const tick = Math.floor(G.time * 12); for (const s of [-.3, .3]) lineMark(e.x, e.y, e.yaw + s, 5.3, .5, HURT, tick); }
    if (e.state === 'volleyW') { const tick = Math.floor(G.time * 12), p = G.player, a0 = Math.atan2(p.y - e.y, p.x - e.x), n = e.raged ? 7 : 5; for (let k = 0; k < n; k++) lineMark(e.x, e.y, a0 + (k - (n - 1) / 2) * .26, 8, .08, rgb(...DN.SILK[3]), tick); }
    if (e.state === 'spitW') { const p = G.player; warnDisc(p.x, p.y, 1.4); ring(p.x, p.y, 1.4, 28, rgb(150, 230, 90), true); }
  }
};
DN.bossTick = null;

/* ---------- 도감 (gallery.html 적 탭): 게임 그대로의 몸과 예고를 순환으로 보여 줘요 ---------- */
DN.GAL = {
  spider: { reg: 8, name: '굴 거미', type: '일반 적', icon: '🕷', desc: '핏빛 띠를 두른 검보라 거미. 끊어 끊어 내달리며(멈칫·질주) 옆으로 돌아 들어와요. 앞다리를 치켜들면(붉은 점선) 곧 덮쳐 물고(독), 문 뒤엔 뒤로 물러나요. 치켜들 때 옆으로 비키세요.', rows: [['체력', '보통의 0.6배'], ['덮치기', '일반 타격 · 독 2.6초'], ['특징', '빠른 질주 · 한 번에 둘까지만 덮쳐요'], ['나오는 곳', '거미 동굴 (구역 4·5)']] },
  spitter: { reg: 8, name: '실뽑이 거미', type: '일반 적', icon: '🕸', desc: '배가 큰 잿빛 거미. 5~7칸 거리를 두고 옆걸음치다 엉덩이를 내 쪽으로 돌려 배를 치켜들면(흰 점선) 실 뭉치를 쏴요. 맞으면 발이 묶여 느려지고(겹치면 잠깐 꼼짝 못 해요), 빗나가면 바닥에 끈끈이 그물이 남아요. 구르면 실이 끊어져요.', rows: [['체력', '보통의 0.7배'], ['실 뭉치', '느려짐 ×0.42 · 2.6초 넘게 쌓이면 0.9초 묶임'], ['나오는 곳', '거미 동굴']] },
  eggsac: { reg: 8, name: '알주머니', type: '일반 적', icon: '🥚', desc: '실에 싸인 빛나는 알 덩어리. 가까이 가거나 때리면 부르르 떨다가 터져서 새끼 거미 셋이 쏟아져요. 떨 때 얼른 깨부수면 안 나와요. 새끼 거미는 약하지만 빠르게 달라붙어 물어요(약한 독).', rows: [['체력', '보통의 0.5배 · 새끼 0.2배'], ['깨어나기', '1.1초 떨고 새끼 3마리'], ['나오는 곳', '거미 동굴 빈터 · 알 무더기']] },
  hairy: { reg: 8, name: '독털 거미', type: '정예', icon: '🦂', desc: '주황 털이 덮인 큰 거미. 크게 뛰어올라 내 자리를 내리찍고(빨간 고리), 엉덩이 털을 털어 독 가루를 부채꼴로 뿌리고(초록 점선), 실 뭉치 여덟 개를 둥글게 쏴요. 그로기 게이지가 차면 다리를 벌리고 주저앉아요.', rows: [['도약 찍기', '반경 2칸 · 일반 타격의 1.8배 + 독'], ['독 가루', '앞 4칸 부채꼴 · 독 4초'], ['나오는 곳', '거미 동굴 끝 빈터']] },
  brood: { reg: 8, name: '거미 여왕 아르케나', type: '보스', icon: '👑', desc: '거미 동굴의 주인. 검붉은 거대한 거미 몸 위로 잿빛 여인의 상체가 솟아 있어요. 여섯 개의 붉은 눈, 뒤로 뻗은 등딱지 왕관, 실로 짠 긴 머리채, 위 팔엔 낫 발톱 셋, 아래 가는 팔로는 등불 조각을 감싼 고치를 품었어요. 앞다리 둘로 앞을 찍고(두 줄 예고), 실 뭉치를 부채꼴로 쏘고(흰 점선), 독 덩어리를 내 둘레에 떨어뜨리고(초록 고리), 천장으로 기어올라 그림자만 나를 따라오다 떨어져요(빨간 고리 · 떨어진 자리에 끈끈이 그물 여섯). 체력 70%·40%에 알주머니 셋과 천장에서 내려오는 거미 둘을 불러요.', rows: [['떨어지기', '반경 2.6칸 · 가장 아파요 · 그림자가 멈추면 곧'], ['여왕의 그물', '대표기 · 바큇살 여덟 줄과 둥근 줄 · 맞으면 발이 묶여요'], ['2페이즈', '바닥 곳곳에 끈끈한 거미줄 · 위에선 느려져요'], ['등불 조각', '아래 팔로 품은 고치 속'], ['나오는 곳', '거미 동굴 · 여왕의 고치 방']] },
};
DN.galSpawn = (id, at) => {
  G.enemies = []; DN.reset();
  if (id === 'brood') { spawnEnemy('boss', at, at, 9); Object.assign(G.enemies[0], DN.LATE_BOSS.brood, { bossId: 'brood' }); }
  else if (id === 'hairy') { spawnEnemy('elite', at, at, 8); Object.assign(G.enemies[0], { dn: 'hairy', ename: '독털 거미', r: 1, kind: 'hairy', pal: null }); }
  else spawnEnemy(id, at, at, 7);
  const e = G.enemies[0]; Object.assign(e, { awake: true, hx: e.x, hy: e.y, state: id === 'eggsac' ? 'idle' : 'chase', t: 0, cd: 9, yaw: .785, flash: 0 });
};
DN.GAL_SOUNDS = SRC => [['던전 · 거미 동굴', [['sp_skitter', '거미 내달림', '굴 거미 · 새끼 거미', 'OpenGameArt CC0 벌레 녹음 (tools/dnsfx.py)'], ['sp_hiss', '거미 쉭', '덮치기 · 실 쏘기 준비', 'OpenGameArt CC0 벌레 녹음 (tools/dnsfx.py)'], ['sp_bite', '거미 물기', '덮치기 적중 (독)', '기존 샘플 겹침'],
  ['sp_die', '거미 죽음', '거미들', 'OpenGameArt CC0 벌레 녹음 (tools/dnsfx.py)'], ['web_shoot', '실 뭉치 쏘기', '실뽑이 거미 · 독털 거미 · 여왕', '기존 샘플 겹침'], ['web_hit', '거미줄 맞음', '실 뭉치 · 끈끈이 그물', '기존 샘플 겹침'],
  ['web_snare', '칭칭 감김', '거미줄이 겹칠 때 · 여왕 2페이즈', '기존 샘플 겹침'], ['web_tear', '거미줄 찢기', '구르기 · 보스방 장막', '기존 샘플 겹침'], ['egg_wobble', '알 떨림', '알주머니', '기존 샘플 겹침'], ['egg_pop', '알 터짐', '알주머니 · 여왕 알 낳기', '기존 샘플 겹침'],
  ['poison_spit', '독 뿜기', '독털 거미 · 여왕 독 덩어리', '기존 샘플 겹침'], ['poison_tick', '독 틱', '중독된 동안', '기존 샘플 겹침'], ['brood_stab', '여왕 앞다리 찍기', '거미 여왕', '기존 샘플 겹침'], ['brood_climb', '여왕 기어오름', '거미 여왕 천장', '기존 샘플 겹침'],
  ['brood_drop', '여왕 떨어짐', '거미 여왕 천장에서', '기존 샘플 겹침'], ['bv_brood_roar', '여왕 포효', '거미 여왕 아르케나 · 깨어날 때 · 알 낳기 · 기어오름', SRC], ['bv_brood_grunt', '여왕 으르렁', '거미 여왕 · 기술 준비', SRC], ['bv_brood_die', '여왕 비명', '거미 여왕 · 쓰러질 때', SRC]]]];
DN.galOwnDeath = e => e.dn === 'brood' || e.dn === 'hairy' || e.dn === 'eggsac';
const galKids = [];
DN.galShots = galShots;
function galShots(dt) {   // 도감: 날아가다 끝에서 바닥에 그물·웅덩이 (맞히지 않아요)
  const L = G.dnShots || []; for (const s of L) {
    s.t += dt;
    if (s.arc) { const u = Math.min(1, s.t / s.life); s.x = lerp(s.sx, s.tx, u); s.y = lerp(s.sy, s.ty, u); s.z = .9 + Math.sin(u * Math.PI) * (s.hgt || 2.2) - u * .9; }
    else { s.x += s.dx * s.v * dt; s.y += s.dy * s.v * dt; }
    if (s.t >= s.life) { s.dead = true; if (s.kind === 'web') (G.dnWebs = G.dnWebs || []).push({ x: s.x, y: s.y, r: s.big ? 1.3 : .9, t: 1.6, T: 1.6, a: s.t * 9 }); else if (s.kind === 'poison') (G.dnPools = G.dnPools || []).push({ x: s.x, y: s.y, r: 1.1, t: 1.6, T: 1.6, lvl: 1, tick: 9 }); else if (DN.galShotLand) DN.galShotLand(s); }
  }
  G.dnShots = L.filter(s => !s.dead);
  for (const w of G.dnWebs || []) w.t -= dt; G.dnWebs = (G.dnWebs || []).filter(w => w.t > 0);
  for (const q of G.dnPools || []) q.t -= dt; G.dnPools = (G.dnPools || []).filter(q => q.t > 0);
}
DN.galFrame = (e, t, dt) => {
  const once = (key, f) => { if (e._g !== key) { e._g = key; f(); } };
  e.x = e.hx; e.y = e.hy; e.flash = 0; e.jz = 0; e.sub = null;
  const F = .785, fwd = (d) => { e.x = e.hx + Math.cos(F) * d; e.y = e.hy + Math.sin(F) * d; };
  if (e.dn === 'spider' || e.dn === 'spiderling') {   // 4초: 빙글 내달리기 → 치켜들기 → 덮치기 → 물러나기
    const bp = t % 4;
    if (bp < 1.8) { e.state = 'chase'; e.burstOn = (bp * 3 | 0) % 2 === 0; const a = bp * 2.2; e.x = e.hx + Math.cos(a) * .9 - .9; e.y = e.hy + Math.sin(a) * .9; e.yaw = a + Math.PI / 2; e.stride = t * (e.burstOn ? 22 : 6); }
    else if (bp < 2.15) { e.state = 'crouch'; e.t = .35 - (bp - 1.8); e.yaw = F; }
    else if (bp < 2.47) { e.state = 'pounce'; e.t = .32 - (bp - 2.15); e.yaw = F; fwd((bp - 2.15) / .32 * 2); }
    else if (bp < 3.2) { e.state = 'back'; e.yaw = F; fwd(2 * (1 - (bp - 2.47) / .73)); e.stride = t * 22; e.burstOn = true; }
    else { e.state = 'chase'; e.yaw = F; e.stride = t * 4; }
  } else if (e.dn === 'spitter') {   // 4초: 옆걸음 → 돌아서기 → 배 치켜들기 → 실 뭉치
    const bp = t % 4;
    if (bp < 1.4) { e.state = 'chase'; e.yaw = F; const sd = Math.sin(bp * 2.2) * .8; e.x = e.hx - Math.sin(F) * sd; e.y = e.hy + Math.cos(F) * sd; e.stride = t * 12; e._g = null; }
    else if (bp < 1.85) { e.state = 'turn'; e.t = .45 - (bp - 1.4); e.yaw = F + Math.PI * (bp - 1.4) / .45; e.stride = t * 14; }
    else if (bp < 2.45) { e.state = 'aim'; e.t = .6 - (bp - 1.85); e.yaw = F + Math.PI; }
    else { e.state = 'rec'; e.yaw = F + Math.PI; once('shot', () => { DN.shoot({ x: e.x + Math.cos(F) * .3, y: e.y + Math.sin(F) * .3, z: .9, dx: Math.cos(F), dy: Math.sin(F), v: 7, life: .55, kind: 'web' }); sound('web_shoot', .5); }); }
  } else if (e.dn === 'eggsac') {   // 4.4초: 가만히 → 떨기 → 터져 새끼 셋이 흩어짐
    const bp = t % 4.4;
    if (bp < 1.5) { e.state = 'idle'; galKids.length = 0; e._g = null; }
    else if (bp < 2.6) { e.state = 'hatch'; e.t = 1.1 - (bp - 1.5); }
    else {
      e.state = 'dead'; e.t = Math.max(0, .35 - (bp - 2.6) * 1.5);
      once('pop', () => { sound('egg_pop', .6); for (let k = 0; k < 3; k++) galKids.push({ dn: 'spiderling', type: 'spiderling', x: e.hx, y: e.hy, a: k / 3 * TAU + .4, yaw: 0, r: .3, state: 'chase', burstOn: true, stride: 0, bob: k, flash: 0, uid: 900 + k }); });
      for (const s of galKids) { const d = Math.min(1.8, (bp - 2.6) * 2.2); s.x = e.hx + Math.cos(s.a) * d; s.y = e.hy + Math.sin(s.a) * d; s.yaw = s.a; s.stride = t * 22; DN.drawer(s)(s); }
    }
  } else if (e.dn === 'hairy') {   // 8초: 걷기 → 도약 찍기 → 독 가루 → 실 뭉치 고리 → 지침
    const bp = t % 8; e.yaw = F;
    if (bp < 1.4) { e.state = 'chase'; e.stride = t * 9; e._g = null; }
    else if (bp < 2.1) { e.state = 'leapW'; e.t = .7 - (bp - 1.4); e.tx = e.hx + Math.cos(F) * 2.4; e.ty = e.hy + Math.sin(F) * 2.4; }
    else if (bp < 2.65) { e.state = 'leap'; e.t = .55 - (bp - 2.1); fwd(2.4 * (bp - 2.1) / .55); e.tx = e.hx + Math.cos(F) * 2.4; e.ty = e.hy + Math.sin(F) * 2.4; }
    else if (bp < 3.2) { e.state = 'rec'; fwd(2.4 * (1 - (bp - 2.65) / .55)); once('land', () => { sound('leap_land', .6); dustRing(e.hx + Math.cos(F) * 2.4, e.hy + Math.sin(F) * 2.4, 10, 1.2); }); }
    else if (bp < 3.8) { e.state = 'flickW'; e.t = .6 - (bp - 3.2); e.yaw = F + Math.PI; }
    else if (bp < 4.3) { e.state = 'rec'; e.yaw = F + Math.PI; }
    else if (bp < 5) { e.state = 'webW'; e.t = .7 - (bp - 4.3); }
    else if (bp < 5.6) { e.state = 'rec'; once('ring', () => { for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + F; DN.shoot({ x: e.x + Math.cos(a) * .9, y: e.y + Math.sin(a) * .9, dx: Math.cos(a), dy: Math.sin(a), v: 6, life: .5, kind: 'web' }); } sound('web_shoot', .6); }); }
    else if (bp < 7.4) { e.state = 'groggy'; }
    else e.state = 'chase';
    e.gauge = (t * 12) % 100;
  } else if (e.dn === 'brood') {   // 13초: 걷기 → 앞다리 찍기 → 실 부채 → 독 덩어리 → 알 낳기 → 기어올라 떨어지기 → 지침 → 쓰러짐
    const bp = t % 13; e.yaw = F;
    if (bp < 1.4) { e.state = 'chase'; e.stride = t * 7; e._g = null; e.raged = false; }
    else if (bp < 2.15) { e.state = 'stabW'; e.t = AR.stabW - (bp - 1.4); }
    else if (bp < 2.65) { e.state = 'stab'; e.t = .5 - (bp - 2.15); if (bp < 2.4) once('s1', () => bossImpact(e.x + Math.cos(F - .32) * 3.1, e.y + Math.sin(F - .32) * 3.1, .5, { snd: 'brood_stab' })); else once('s2', () => bossImpact(e.x + Math.cos(F + .32) * 3.1, e.y + Math.sin(F + .32) * 3.1, .5, { snd: 'brood_stab' })); }
    else if (bp < 3.1) e.state = 'rec';
    else if (bp < 3.8) { e.state = 'volleyW'; e.t = AR.volleyW - (bp - 3.1); }
    else if (bp < 4.3) { e.state = 'rec'; once('vol', () => { for (let k = 0; k < 5; k++) { const a = F + (k - 2) * .26; DN.shoot({ x: e.x + Math.cos(a) * 1.6, y: e.y + Math.sin(a) * 1.6, z: 1.6, dx: Math.cos(a), dy: Math.sin(a), v: 8, life: .55, kind: 'web', big: true }); } sound('web_shoot', .8); }); }
    else if (bp < 4.9) { e.state = 'spitW'; e.t = AR.spitW - (bp - 4.3); }
    else if (bp < 5.5) { e.state = 'rec'; once('spit', () => { for (let k = 0; k < 3; k++) { const a = k * 2.1, r = k ? 1.6 : 0; DN.shoot({ arc: true, sx: e.x + Math.cos(F) * 1.2, sy: e.y + Math.sin(F) * 1.2, tx: G.player.x + Math.cos(a) * r, ty: G.player.y + Math.sin(a) * r, x: e.x, y: e.y, life: .5 + k * .08, hgt: 2.4, kind: 'poison', big: true }); } sound('poison_spit', .7); }); }
    else if (bp < 6.6) { e.state = 'broodW'; e.t = AR.broodW - (bp - 5.5); }
    else if (bp < 7.1) { e.state = 'rec'; once('egg', () => sound('egg_pop', .7)); }
    else if (bp < 7.6) { e.state = 'climbW'; e.t = AR.climbW - (bp - 7.1); }
    else if (bp < 9.2) {   // 천장: 올라갔다 → 그림자가 내 자리로 → 떨어짐
      e.state = 'under'; const u = bp - 7.6;
      e.tx = lerp(e.hx, G.player.x, clamp((u - .55) / .7, 0, 1)); e.ty = lerp(e.hy, G.player.y, clamp((u - .55) / .7, 0, 1));
      if (u < .55) { e.sub = 'up'; e.t = .55 - u; e.jz = 7.5 * EASE.outQuad(u / .55); }
      else if (u < 1.34) { e.sub = 'hang'; e.t = 1.34 - u; e.jz = 7.5; }
      else { e.sub = 'fall'; e.t = Math.max(0, 1.6 - u); e.jz = 7.5 * (e.t / .26) ** 2; e.x = e.tx; e.y = e.ty; }
    }
    else if (bp < 10.2) { e.state = 'rec'; e.x = G.player.x; e.y = G.player.y; once('drop', () => { bossImpact(e.x, e.y, 1.2, { snd: 'brood_drop' }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; (G.dnWebs = G.dnWebs || []).push({ x: e.x + Math.cos(a) * 3, y: e.y + Math.sin(a) * 3, r: 1.1, t: 1.4, T: 1.4, a }); } }); }
    else if (bp < 11.9) { e.state = 'groggy'; e.x = G.player.x; e.y = G.player.y; }
    else { e.state = 'dead'; e.t = Math.max(.001, .35 * (1 - (bp - 11.9) / .5)); e.x = G.player.x; e.y = G.player.y; }
    e.gauge = (t * 9) % 100;
  }
  galShots(dt);
  if (!(e.dn === 'eggsac' && e.state === 'dead' && e.t <= 0)) DN.drawer(e)(e);
};
// 도감: 그림자를 입힌 뒤에 예고·고리·pixelfx (galFrame 안에서 그리면 뒤 처리에 지워져요)
DN.galOver = (e, dt) => { DN.drawWorld(); if (DN.galOver2) DN.galOver2(e, dt); updatePfx(dt); drawPfx(); drawAttackFx(); G.fx = G.fx.filter(f => G.time - f.t0 < (f.life || f.T || .6)); };
})();

/* ======================================================================================================
   2. 고블린 소굴 (지역 9, 늪과 협곡 사이): 늪 둑 너머 바위산 속 땅굴. 버팀목에 걸린 횃불만 따뜻하고 나머지는 흙빛 어둠.
      바닥엔 지푸라기·뼈·떨어진 금화, 벽 밑엔 고물·통·상자, 머리 위로 깃발 줄, 끓는 솥과 훔친 보물 더미.
      몹: 졸개(떼)·폭탄병·방패병·북잡이·화약통·정예 멧돼지 기수. 보스 고블린 왕 짤그락은 금화 더미 속에 숨어 부하를 보내요.
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
/* ---------- 1. 지역 표 ---------- */
Object.assign(DN.LOOK, { 9: { rock: [[22, 16, 12], [44, 32, 24], [70, 52, 38], [102, 78, 56], [144, 114, 82]], sand: [112, 88, 60], thorn: [58, 44, 32], scrub: [[48, 38, 26], [70, 56, 36], [100, 82, 52]],
  grass: [[30, 23, 18], [46, 35, 26], [62, 48, 35], [82, 64, 45], [108, 86, 60]] } });
DN.RES[9] = { fire: 10, cold: -15, light: 0 };   // 고블린은 추위에 약해요
Object.assign(DN.KIND_RES, { gobking: { fire: 20, cold: -10 } });
DN.REGION_WORD[9] = '고블린 굴'; DN.MUSIC.goblin = 'goblin';
DN.GATE[9] = { kind: 'lift', stone: [74, 58, 44], door: [104, 76, 46], band: [64, 52, 42], fire: [255, 150, 60], name: '고블린 나무 창살문', glow: [255, 160, 70] };
DN.PHASE[9] = { kind: 'caltrop', n: 6, r: [1.8, 2.5], say: '짤그락이 마름쇠를 쫙 뿌렸어요! 밟으면 느려지고 찔려요 · 구르면 괜찮아요', crack: [60, 44, 30], warn: [255, 210, 90], dust: [120, 96, 66] };
DN.PIT.shaft = { depth: 6, wall: [[28, 20, 14], [46, 34, 24], [64, 48, 34], [86, 66, 46]], deep: [6, 4, 3] };
DN.BRIDGE.shaft = 'wood';
Object.assign(DN.BOSSES, { gobking: { name: '고블린 왕 짤그락', home: '고블린 소굴의 왕', uq: ['uq_gobking', 'uq_gobking2'], uqChance: .12 } });
Object.assign(DN.BOSS_LINE, { gobking: '킥킥킥… 반짝이는 건 전부 내 거야! 얘들아, 저 녀석 주머니부터 털어라!' });
Object.assign(DN.BOSS_TINT, { gobking: [[84, 110, 50], [255, 204, 70]] });
Object.assign(DN.BOSS_VOX, { gobking: 'gobking' });
Object.assign(DN.LATE_BOSS, { gobking: { kind: 'gobking', r: 1.05, state: 'chase', dn: 'gobking' } });
Object.assign(DN.SIG_INFO, { gobking: '광차 돌진 — 땅굴에서 튀어나오는 광차 줄을 피해요' });
Object.assign(DN.POI_NAMES, { junk: '고블린 고물 더미', hoard: '훔친 보물 더미', stew: '끓는 고블린 솥' });
Object.assign(DN.MOB_NAMES, { gobgrunt: '고블린 졸개', gobbomber: '고블린 폭탄병', gobshield: '고블린 방패병', gobdrum: '고블린 북잡이', gobkeg: '화약통', gobboar: '멧돼지 기수' });
// 고블린 소굴 소리 (12/2, tools/dnsfx.py: 고블린 목소리·심지·북·뿔나팔 + 기존 샘플 겹침)
Object.assign(DN.SFX, {
  gd_yap: { L: [[['gd_yap1', 'gd_yap2'], .45]], syn: 0, rate: [.92, 1.16] },
  gd_cackle: { L: [[['gd_cackle'], .5]], syn: 0, rate: [.94, 1.12] },
  gd_yelp: { L: [[['gd_yelp'], .5]], syn: 0, rate: [.95, 1.12] },
  gd_die: { L: [[['gd_die'], .55], [['imp_lh'], .3], [['cloth1', 'cloth2'], .2, .05]], syn: 0, rate: [.92, 1.12] },
  gd_stab: { L: [[['knife1'], .38, 0, 1.15], [['swish_s'], .35]], syn: .2, rate: [.95, 1.1] },
  bomb_fuse: { L: [[['fuse'], .42]], syn: 0, rate: [.95, 1.08] },
  bomb_throw: { L: [[['whoosh_s', 'whoosh_m'], .4], [['fuse'], .14, 0, 1.2]], syn: 0, rate: [.95, 1.08] },
  bomb_boom: { L: [[['boom'], .55], [['boom_dull'], .4, .01], [['crush'], .22, .02], [['rubble'], .25, .04]], syn: 0, rate: [.95, 1.1], duck: .3 },
  keg_boom: { L: [[['boom'], .65], [['boom_dull'], .5], [['crush'], .45, .01], [['rubble'], .4, .05], [['land_heavy'], .3, .08], [['rumble'], .3, .1]], syn: 0, rate: [.85, .92], duck: .6 },
  shield_up: { L: [[['shield'], .3, 0, 1.2], [['cloth1', 'cloth2'], .22]], syn: 0, rate: [.95, 1.05] },
  shield_bash: { L: [[['whoosh_m'], .38], [['cloth1', 'cloth2'], .2, .05]], syn: 0, rate: [.9, 1] },
  shield_hit: { L: [[['shield'], .5], [['imp_hf', 'imp_hh'], .45], [['land_thud'], .3, .01]], syn: .2, rate: [.9, 1] },
  shield_block: { L: [[['land_thud'], .42, 0, 1.4], [['shield'], .3, 0, 1.25]], syn: 0, rate: [.95, 1.08] },
  war_drum: { L: [[['war_drum'], .62]], syn: 0, rate: [.97, 1.03] },
  horn_blow: { L: [[['war_horn'], .7]], syn: 0, rate: [.98, 1.02], duck: 1 },
  cart_roll: { L: [[['rumble'], .5, 0, 1.3], [['grind_metal'], .32, 0, 1.3], [['rubble'], .28, .1, 1.2]], syn: 0, rate: [.95, 1.05] },
  cart_crash: { L: [[['crush'], .55], [['boom_dull'], .45], [['clang_big'], .32, .01, 1.15], [['coins1', 'coins2'], .4, .05], [['rubble'], .35, .04]], syn: 0, rate: [.92, 1.02], duck: .3 },
  coin_fling: { L: [[['coins1', 'coins2'], .5], [['whoosh_m'], .35], [['coin_ring'], .2, .08]], syn: 0, rate: [.95, 1.08] },
  coin_hit: { L: [[['coin_ring'], .32, 0, 1.2], [['imp_lh'], .3]], syn: 0, rate: [.9, 1.1] },
  gold_shake: { L: [[['coins1', 'coins2'], .42]], syn: 0, rate: [.92, 1.1] },
  gold_drop: { L: [[['coindrop'], .38]], syn: 0, rate: [.9, 1.15] },
  spear_stick: { L: [[['knife1'], .35, 0, .8], [['land_thud'], .3]], syn: 0, rate: [.9, 1.05] },
  boar_snort: { L: [[['boar_snort'], .55]], syn: 0, rate: [.9, 1.1] },
  boar_charge: { L: [[['boar_squeal'], .5], [['rumble'], .35, .1, 1.4], [['step3', 'step5'], .3, .05, .8]], syn: 0, rate: [.95, 1.05] },
  boar_hit: { L: [[['imp_hf', 'imp_hh'], .55], [['boar_snort'], .3, .02], [['deep1'], .3]], syn: .2, rate: [.9, 1] },
  boar_wall: { L: [[['land_heavy'], .5], [['crush'], .4, .01], [['boar_squeal'], .35, .08, 1.1]], syn: 0, rate: [.9, 1] },
  boar_die: { L: [[['boar_squeal'], .6, 0, .9], [['land_heavy'], .35, .35]], syn: 0, rate: [.95, 1.05] },
  caltrop_scatter: { L: [[['coins1', 'coins2'], .35, 0, 1.4], [['clang1', 'clang2', 'clang3'], .3, .03, 1.4], [['rubble'], .25, .05, 1.3]], syn: 0, rate: [.95, 1.05] },
  king_dive: { L: [[['coins1', 'coins2'], .6, 0, .85], [['coins1', 'coins2'], .45, .08, 1.05], [['land_heavy'], .4], [['coindrop'], .35, .25]], syn: 0, rate: [.95, 1.02], duck: .3 },
  king_rise: { L: [[['boom_dull'], .5], [['coins1', 'coins2'], .6, 0, .8], [['coins1', 'coins2'], .45, .1, 1.1], [['land_heavy'], .45, .02], [['rubble'], .3, .05]], syn: 0, rate: [.95, 1], duck: .6 },
  king_slam: { L: [[['land_heavy'], .5], [['boom_dull'], .45], [['holy_bell'], .28, 0, 1.6], [['coins1', 'coins2'], .35, .03], [['rubble'], .3, .05]], syn: 0, rate: [.9, 1], duck: .4 },
  king_bell: { L: [[['holy_bell'], .32, 0, 1.8], [['coin_ring'], .22, .02, 1.2]], syn: 0, rate: [.97, 1.05] },
});
Object.assign(DN.SFX, {   // 사막 (12/2): 재료 sand_shh·sand_slide·snake_hiss·camel_bawl·bandit_hyah·whale_moan·whale_spout·whale_suck은 tools/dnsfx.py
  sand_dig: { L: [[['sand_shh'], .3, 0, .8], [['rubble'], .16, .05, 1.3]], syn: 0, rate: [.85, 1.1] },
  sand_rumble: { L: [[['rumble'], .42, 0, 1.2], [['sand_slide'], .3, .05, 1.1]], syn: 0, rate: [.9, 1.05] },
  sand_burst: { L: [[['sand_shh'], .5, 0, 1.05], [['boom_dull'], .32], [['rubble'], .28, .02, 1.2]], syn: 0, rate: [.9, 1.08] },
  sand_hiss: { L: [[['sand_shh'], .3, 0, 1.3], [['snake_hiss'], .22, .03]], syn: 0, rate: [.92, 1.1] },
  scorp_hiss: { L: [[['insect_hiss'], .45, 0, .8], [['insect_tick'], .25, .02, .9]], syn: 0, rate: [.9, 1.08] },
  scorp_click: { L: [[['insect_tick'], .35, 0, .85], [['insect_tick'], .25, .07, 1.1]], syn: 0, rate: [.9, 1.15] },
  scorp_snap: { L: [[['knife1'], .38, 0, 1.4], [['insect_tick'], .35, 0, .7], [['imp_lh'], .3, .01]], syn: .2, rate: [.92, 1.08] },
  scorp_sting: { L: [[['whoosh_s'], .35, 0, 1.3], [['knife1'], .38, .03, .9], [['wet1', 'wet2'], .3, .04, 1.3]], syn: .2, rate: [.92, 1.08] },
  scorp_die: { L: [[['insect_die'], .5, 0, .85], [['crush'], .28, .02, 1.2], [['sand_shh'], .22, .05]], syn: 0, rate: [.9, 1.1] },
  viper_hiss: { L: [[['snake_hiss'], .48]], syn: 0, rate: [.9, 1.12] },
  viper_spit: { L: [[['wet1', 'wet2'], .42, 0, 1.2], [['snake_hiss'], .3, 0, 1.3], [['whoosh_s'], .25]], syn: 0, rate: [.92, 1.08] },
  antlion_click: { L: [[['insect_tick'], .42, 0, .65], [['insect_tick'], .32, .09, .7], [['insect_tick'], .26, .17, .75]], syn: 0, rate: [.92, 1.05] },
  antlion_snap: { L: [[['imp_mh'], .45], [['knife1'], .38, 0, .85], [['insect_hiss'], .28, .02, .7], [['crush'], .3, .02]], syn: .2, rate: [.9, 1.02] },
  antlion_die: { L: [[['insect_die'], .55, 0, .6], [['sand_slide'], .4, .1], [['crush'], .3, .05, .9]], syn: 0, rate: [.92, 1.05] },
  sand_throw: { L: [[['whoosh_m'], .32], [['sand_shh'], .25, 0, 1.3]], syn: 0, rate: [.92, 1.1] },
  sand_thud: { L: [[['land_thud'], .42], [['sand_shh'], .35, 0, .9], [['rubble'], .18, .02, 1.2]], syn: 0, rate: [.9, 1.1] },
  sand_pour: { L: [[['sand_slide'], .4]], syn: 0, rate: [.9, 1.05] },
  hoof_trot: { L: [[['step3', 'step5'], .3, 0, 1.4], [['step2', 'step6'], .26, .11, 1.5], [['step3', 'step5'], .28, .27, 1.4], [['step2', 'step6'], .24, .38, 1.5], [['sand_shh'], .12, .05, 1.4]], syn: 0, rate: [.92, 1.08] },
  camel_grunt: { L: [[['camel_bawl'], .48]], syn: 0, rate: [.9, 1.1] },
  bandit_yell: { L: [[['bandit_hyah'], .5]], syn: 0, rate: [.92, 1.1] },
  camel_charge: { L: [[['camel_bawl'], .42, 0, 1.08], [['bandit_hyah'], .4, .05], [['rumble'], .3, .1, 1.4], [['step3', 'step5'], .28, .12, .8]], syn: 0, rate: [.95, 1.05] },
  lance_hit: { L: [[['imp_hf', 'imp_hh'], .5], [['knife1'], .35, 0, .8], [['land_thud'], .3, .01]], syn: .2, rate: [.9, 1] },
  camel_die: { L: [[['camel_bawl'], .55, 0, .78], [['land_heavy'], .4, .35], [['sand_shh'], .3, .38]], syn: 0, rate: [.95, 1.05] },
  bow_draw: { L: [[['draw'], .35]], syn: 0, rate: [.95, 1.08] },
  bow_shot: { L: [[['bow1', 'bow2'], .42]], syn: 0, rate: [.92, 1.08] },
  whale_swim: { L: [[['sand_slide'], .32, 0, .7], [['rumble'], .3, 0, .8]], syn: 0, rate: [.9, 1.05] },
  whale_breach: { L: [[['boom_dull'], .45], [['whale_spout'], .5, 0, .8], [['sand_slide'], .5, .02, .85], [['wave_whoosh'], .38, .05, .8], [['rumble'], .35]], syn: 0, rate: [.95, 1.02], duck: .5 },
  whale_land: { L: [[['land_heavy'], .6], [['boom'], .45], [['sand_slide'], .5, 0, .8], [['rubble'], .38, .04]], syn: 0, rate: [.9, 1], duck: .6 },
  whale_puff: { L: [[['whale_spout'], .42, 0, 1.25]], syn: 0, rate: [.95, 1.05] },
  whale_blow: { L: [[['whale_spout'], .6, 0, .85], [['sand_slide'], .35, .05, 1.2], [['whoosh_big'], .3, .02]], syn: 0, rate: [.95, 1.05], duck: .3 },
  whale_inhale: { L: [[['whale_suck'], .6], [['wave_whoosh'], .25, .2, .6]], syn: 0, rate: [.97, 1.03] },
  whale_chomp: { L: [[['crush'], .55], [['imp_hh'], .5], [['land_heavy'], .4], [['wet1', 'wet2'], .3, .02, .7]], syn: 0, rate: [.9, 1], duck: .4 },
  whale_tail: { L: [[['whoosh_big'], .45, 0, .8], [['slam'], .5, .1], [['sand_shh'], .4, .12, .8]], syn: 0, rate: [.92, 1.02] },
  whale_roll: { L: [[['rumble'], .5], [['sand_slide'], .45, 0, .8], [['land_heavy'], .42, .3]], syn: 0, rate: [.92, 1.02] },
  whale_dive: { L: [[['sand_slide'], .55, 0, .8], [['whale_moan'], .3, .15, 1.2], [['rumble'], .35]], syn: 0, rate: [.95, 1.02] },
  whale_wave: { L: [[['sand_slide'], .42, 0, 1.1], [['wave_whoosh'], .32], [['rumble'], .22]], syn: 0, rate: [.9, 1.08] },
});
DN.LIGHT.goblin = { D: [.34, .29, .29], DA: [7, 4, 4], L: [1.1, 1, .84], LA: [20, 10, 0], amb: .18, live: .72, clear: .3, shafts: false, shade: [[.62, .52, .5], [.46, .4, .4]] };
// 미로 굴 (12/12): 어둠은 cavedark.js가 칠하니 굽기는 '불빛에 비친 모습'으로 밝게
DN.LIGHT.goblinMaze = { D: [.34, .29, .29], DA: [7, 4, 4], L: [1.24, 1.2, 1.1], LA: [16, 12, 8], amb: .8, live: .9, clear: .22, shafts: false, shade: [[.62, .52, .5], [.46, .4, .4]] };

const GOLD = [[150, 100, 30], [206, 150, 44], [244, 200, 80], [255, 236, 160]];
const WOOD1 = [96, 68, 44], WOOD2 = [128, 92, 58], WOOD3 = [70, 50, 34], IRON = [86, 82, 84], RUST = [140, 78, 46];
DN.GOLD = GOLD;

/* ---------- 2. 보스방 계획: 가운데 금화 더미·뒤쪽 왕좌·둘레의 땅굴 구멍 넷 (굽기와 싸움이 같은 자리를 써요) ---------- */
function gobPlan() {
  if (MAP._gob !== undefined) return MAP._gob;
  const g = MAP.bossGate; if (MAP.den !== 'goblin' || !g) return (MAP._gob = null);
  const R0 = g.room, ga = Math.atan2(g.y - R0.y, g.x - R0.x), out = MAP.exits.find(e => Math.hypot(e.x - R0.x, e.y - R0.y) < R0.r + 12), xa = out ? Math.atan2(out.y - R0.y, out.x - R0.x) : 99;
  const cand = [];
  for (let k = 0; k < 10; k++) {   // 화로(문에서 π/10씩) 사이 한가운데
    const a = ga + Math.PI / 5 + k / 10 * TAU;
    if (Math.abs(angDiff(a, ga)) < 1.05 || (out && Math.abs(angDiff(a, xa)) < .8)) continue;
    cand.push(a);
  }
  const holes = [];
  for (let k = 0; k < cand.length && holes.length < 4; k += Math.max(1, Math.floor(cand.length / 4))) {
    const a = cand[k], rr = R0.r - 2.7; holes.push({ a, x: R0.x + Math.cos(a) * rr, y: R0.y + Math.sin(a) * rr });
  }
  const ta = ga + Math.PI;
  return (MAP._gob = { room: R0, ga, pile: { x: R0.x, y: R0.y, r: 2.2 }, throne: { x: R0.x + Math.cos(ta) * 4.4, y: R0.y + Math.sin(ta) * 4.4, a: ga }, holes });
}
DN.gobPlan = gobPlan;
const o0 = DN.obstacles;
DN.obstacles = () => {
  if (o0) o0();
  const P = gobPlan(); if (!P) return;
  OBSTACLES.push({ kind: 'none', x: P.pile.x, y: P.pile.y, r: P.pile.r, pass: true });
  OBSTACLES.push({ kind: 'none', x: P.throne.x, y: P.throne.y, r: 1.1 });
  for (const h of P.holes) OBSTACLES.push({ kind: 'none', x: h.x, y: h.y, r: 1.2, pass: true });
};

/* ---------- 3. 바닥: 다져진 흙 위의 지푸라기·뼈 부스러기·떨어진 금화 ---------- */
const STRAW = [[120, 96, 50], [160, 130, 66], [196, 166, 90]];
function floorGob(x, y, ix, iy, d, fine) {
  const P = MAP._gob !== undefined ? MAP._gob : gobPlan();
  if (P) {   // 보스방: 금화 더미 둘레로 흘린 금화가 촘촘해요
    const dp = Math.hypot(x - P.pile.x, y - P.pile.y);
    if (dp < 7.5 && fine > .955 - (1 - dp / 7.5) * .09) return rgb(...GOLD[fine > .985 ? 3 : 2]);
    if (dp < 7.5 && fine > .93 - (1 - dp / 7.5) * .1) return rgb(...GOLD[1]);
    for (const h of P.holes) {   // 땅굴 구멍 둘레: 파낸 흙이 부채꼴로
      const dh = Math.hypot(x - h.x, y - h.y);
      if (dh < 2.6 && noise(x * 2.2 + 5, y * 2.2) + (1 - dh / 2.6) * .5 > .78) return rgb(...(bayerAt(ix, iy) < .5 ? [86, 64, 42] : [104, 80, 52]));
    }
  }
  if (fine > .9965) return rgb(...GOLD[2]);   // 떨어진 금화 한 닢
  if (d > -1.7) {   // 벽 밑 지푸라기: 짧은 가닥이 엇갈려요
    const n = noise(x * .9 + 11, y * .9 - 4) - (d + 1.7) * -.12;
    if (n > .62) { const q = (x * 3.1 + y * 1.3 + noise(x * 4, y * 4) * 1.4) % 1, r = (x * 1.2 - y * 3.4 + 40) % 1;
      if (q < .16 || r < .12) return rgb(...STRAW[fine > .7 ? 2 : 1]); if (bayerAt(ix, iy) < .3) return rgb(...STRAW[0]); }
  }
  if (d < -1.5 && fine > .993) return rgb(214, 200, 170);   // 뼈 부스러기
  return 0;
}
const fl0 = DN.floor;
DN.floor = (x, y, ix, iy, d, fine) => MAP.den === 'goblin' ? floorGob(x, y, ix, iy, d, fine) : fl0(x, y, ix, iy, d, fine);

/* ---------- 4. 장식 ---------- */
// 버팀목: 벽에 붙은 기둥 하나와 벽 속으로 박힌 들보, 대각 버팀대 (횃불이 걸리기도)
function timber(x, y, g, seed, torch) {
  const gx = Math.cos(g), gy = Math.sin(g), H = 2.5 + hash(seed, 1) * .5, lean = (hash(seed, 2) - .5) * .12;
  const base = [x, y, 0], top = [x + lean, y - lean, H];
  capsule(base, top, .11, .09, () => WOOD1, 'wood');
  capsule([top[0] + gx * .1, top[1] + gy * .1, H - .1], [top[0] - gx * 1.1, top[1] - gy * 1.1, H + .25], .1, .1, () => WOOD3, 'wood');   // 벽 속으로 들보
  capsule([x - gx * .05, y - gy * .05, H * .45], [x - gx * .9, y - gy * .9, H - .15], .06, .06, () => WOOD2, 'wood');   // 버팀대
  for (const h of [.5, H - .4]) sphere(x + gx * .08, y + gy * .08, h, .035, IRON, 'gloss');   // 쇠못
  if (torch) {   // 횃불: 기둥 앞쪽 쇠고리에 꽂힌 나무 횃불
    const t0 = [x + gx * .22, y + gy * .22, 1.55], t1 = [x + gx * .36, y + gy * .36, 1.95];
    capsule([x + gx * .06, y + gy * .06, 1.6], t0, .03, .03, () => IRON, 'solid');
    capsule(t0, t1, .045, .055, () => WOOD3, 'wood'); sphere(t1[0], t1[1], t1[2], .07, [90, 50, 30], 'rough');
    fires.push({ x: t1[0], y: t1[1], z: t1[2] + .05, small: true, ph: hash(seed, 9) * 7 });
    DN.lights.push({ x: x + gx * 1.2, y: y + gy * 1.2, z: 0, r: 4.2, k: .95 });
  }
}
function torchPole(x, y, seed) {   // 횃불 장대: 땅에 박은 막대 끝에 기름 먹인 누더기 뭉치, 발치에 괸 돌 셋
  const lean = (hash(seed, 1) - .5) * .16, top = [x + lean, y - lean * .5, 1.85];
  capsule([x, y, 0], top, .055, .045, () => WOOD3, 'wood');
  capsule([top[0], top[1], top[2] - .14], [top[0], top[1], top[2] + .08], .075, .085, () => [90, 50, 30], 'rough');
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + seed; sphere(x + Math.cos(a) * .17, y + Math.sin(a) * .17, .06, .09, [96, 88, 80], 'rough'); }
  fires.push({ x: top[0], y: top[1], z: top[2] + .12, small: true, ph: hash(seed, 9) * 7 });
  DN.lights.push({ x, y, z: 0, r: 4, k: .9 });
}
function barrel(x, y, r, h, seed, tip) {   // 통: 나무 결 + 쇠테 둘 (눕혀 놓기도)
  if (tip) { const a = hash(seed, 3) * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
    capsule([x - ca * h / 2, y - sa * h / 2, r], [x + ca * h / 2, y + sa * h / 2, r], r, r, () => WOOD2, 'wood');
    for (const u of [-.32, .32]) capsule([x + ca * h * u - ca * .02, y + sa * h * u - sa * .02, r], [x + ca * h * u + ca * .02, y + sa * h * u + sa * .02, r], r * 1.04, r * 1.04, () => IRON, 'solid');
  } else {
    capsule([x, y, r * .6], [x, y, h], r, r, () => WOOD2, 'wood');
    for (const z of [h * .3, h * .78]) sphere(x, y, z, r * 1.04, IRON, 'solid');
    sphere(x, y, h + .01, r * .92, WOOD3, 'wood');
  }
  castShadow(x, y, h * .6, r * 1.2, 1, .4);
}
function crate(x, y, s, seed) {   // 상자: 비스듬히 놓인 나무 상자 (판자 테)
  const a = hash(seed, 5) * 1.5, ca = Math.cos(a) * s, sa = Math.sin(a) * s;
  obb([x, y, s], [ca, sa, 0], [-sa, ca, 0], [0, 0, s], WOOD2, 'wood');
  castShadow(x, y, s, s * 1.3, 1, .4);
}
function junkBits(x, y, k, seed) {   // 고물 한 무더기: 깨진 항아리·방패·바퀴·뼈·자루
  const n = 3 + Math.floor(hash(seed, 1) * 4);
  for (let i = 0; i < n; i++) {
    const a = hash(seed, i + 2) * TAU, d = hash(i, seed) * .55 * k, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, roll = hash(seed + i, 7);
    if (roll < .25) sphere(px, py, .16 * k, .2 * k, [150, 96, 66], 'rough');   // 항아리
    else if (roll < .42) { obb([px, py, .08 * k], [.24 * k, .1 * k, 0], [-.08 * k, .2 * k, 0], [0, 0, .04 * k], [118, 84, 50], 'wood', true); sphere(px, py, .12 * k, .05 * k, IRON, 'gloss'); }   // 둥근 방패
    else if (roll < .58) { for (let s2 = 0; s2 < 6; s2++) { const b = s2 / 6 * TAU; capsule([px, py, .3 * k], [px + Math.cos(b) * .26 * k, py, .3 * k + Math.sin(b) * .26 * k], .025 * k, .025 * k, () => WOOD3, 'wood'); } sphere(px, py, .3 * k, .06 * k, IRON, 'solid'); }   // 바퀴
    else if (roll < .75) { capsule([px - .2 * k, py, .05 * k], [px + .2 * k, py + .05 * k, .05 * k], .045 * k, .04 * k, () => [210, 198, 170], 'solid'); sphere(px + .22 * k, py + .05 * k, .07 * k, .065 * k, [220, 208, 180], 'solid'); }   // 뼈
    else sphere(px, py, .18 * k, .22 * k, [126, 104, 72], 'cloth');   // 자루
  }
}
function bunting(A, B, seed) {   // 깃발 줄: 늘어진 밧줄에 세모 천 조각
  const rope = rgb(70, 54, 40), cols = [[190, 50, 40], [214, 170, 60], [70, 120, 60], [120, 70, 140]].map(c => rgb(...c));
  const N = Math.max(4, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2.2)), sag = .55;
  let prev = project(...A);
  for (let k = 1; k <= N; k++) {
    const u = k / N, z = lerp(A[2], B[2], u) - Math.sin(u * Math.PI) * sag, x = lerp(A[0], B[0], u), y = lerp(A[1], B[1], u), q = project(x, y, z);
    zLine(prev, q, rope);
    if (k < N && (k & 1)) { const c = cols[(k + seed) & 3], b = project(x, y, z - .32); zLine(q, b, c); zLine(project(x + .1, y - .1, z - .02), b, c); zLine(project(x - .1, y + .1, z - .02), b, c); }
    prev = q;
  }
}
function stakes(x, y, g, seed) {   // 뾰족 말뚝 울타리: 벽 앞에 바깥으로 기운 말뚝 다섯
  const px = -Math.sin(g), py = Math.cos(g), gx = Math.cos(g), gy = Math.sin(g);
  for (let k = -2; k <= 2; k++) {
    const h = 1.1 + hash(seed, k + 5) * .4, bx = x + px * k * .32, by = y + py * k * .32;
    taper([bx, by, 0], [bx + gx * .35, by + gy * .35, h], .08, .02, WOOD2, 'wood');
  }
  capsule([x - px * .75 + gx * .12, y - py * .75 + gy * .12, .45], [x + px * .75 + gx * .12, y + py * .75 + gy * .12, .45], .03, .03, () => [86, 70, 50], 'solid');   // 묶은 줄
}
function totem(x, y, seed) {   // 해골 장대: 막대 끝에 짐승 해골, 깃털과 누더기 천
  capsule([x, y, 0], [x, y, 2.1], .05, .04, () => WOOD3, 'wood');
  sphere(x, y, 2.2, .14, [226, 214, 186], 'solid'); sphere(x + .08, y + .08, 2.16, .05, [40, 30, 26], 'solid'); sphere(x + .03, y + .11, 2.16, .05, [40, 30, 26], 'solid');
  for (const sd of [-1, 1]) taper([x + sd * .08, y - sd * .08, 2.28], [x + sd * .26, y - sd * .26, 2.5], .035, .01, [210, 196, 160], 'solid');   // 뿔
  for (let k = 0; k < 3; k++) taper([x, y, 1.8 - k * .1], [x + (hash(seed, k) - .5) * .3, y + .12, 1.35 - k * .12], .05, .015, [[190, 50, 40], [120, 70, 140], [214, 170, 60]][k], 'cloth');
  castShadow(x, y, 1.2, .25, 1, .4);
}
function decorateGob(lo, hi, inView) {
  const P = gobPlan();
  const nearRoomStuff = (x, y, m) => P && (Math.hypot(x - P.pile.x, y - P.pile.y) < P.pile.r + m || P.holes.some(h => Math.hypot(x - h.x, y - h.y) < 1.6 + m) || Math.hypot(x - P.throne.x, y - P.throne.y) < 1.5 + m);
  const wallDir = (x, y) => Math.atan2(-(mapDistFast(x, y + .6) - mapDistFast(x, y - .6)), -(mapDistFast(x + .6, y) - mapDistFast(x - .6, y)));   // 벽에서 바닥 쪽
  // 1. 버팀목과 횃불: 벽을 따라 띄엄띄엄, 화면 안쪽(뒤) 벽에만 기둥을 세워 길을 가리지 않아요
  for (let gx = lo; gx <= hi; gx += 3.3) for (let gy = lo; gy <= hi; gy += 3.3) {
    const x = gx + (hash(gx, gy + 7) - .5) * 2, y = gy + (hash(gy + 7, gx) - .5) * 2;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 13 + y * 29) | 0;
    if (d < -.15 || d > .55 || hash(seed, 3) > .5) continue;
    const g = wallDir(x, y); if (Math.cos(g) + Math.sin(g) < .35) continue;
    if (hidesWalkable(x, y, 2.9, .6) || OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + .5) || nearRoomStuff(x, y, 1)) continue;
    timber(x, y, g, seed, hash(seed, 4) < .55 && (!MAP.maze || DN.campAt(x, y, 1.5)));   // 미로 굴: 횃불은 그들이 머무는 굴방에만
    OBSTACLES.push({ kind: 'none', x, y, r: .35 });
  }
  // 1-2. 미로 굴의 횃불 굴방: 가장자리에 횃불 장대 둘셋 (굴 군데군데 밝은 곳)
  if (MAP.maze) for (const c of MAP.clearings) {
    if (!c.camp) continue;
    const n = c.r > 5.5 ? 3 : 2, a0 = hash(c.x + 11, c.y) * TAU;
    for (let q = 0; q < n; q++) {
      const a = a0 + q / n * TAU, x = c.x + Math.cos(a) * (c.r - 1), y = c.y + Math.sin(a) * (c.r - 1), seed = (x * 17 + y * 7) | 0;
      if (!inView(x, y) || mapDistFast(x, y) > -.6 || OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + .5) || nearRoomStuff(x, y, 1)) continue;
      torchPole(x, y, seed); OBSTACLES.push({ kind: 'none', x, y, r: .25 });
    }
  }
  // 2. 벽 밑의 고물: 통·상자·자루·말뚝 울타리 (낮게만)
  for (let gx = lo; gx <= hi; gx += 1.7) for (let gy = lo; gy <= hi; gy += 1.7) {
    const x = gx + (hash(gx + 2, gy) - .5) * 1.3, y = gy + (hash(gy, gx + 2) - .5) * 1.3;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 7 + y * 19) | 0, roll = hash(seed, 11);
    if (d < -.9 || d > .5 || roll > .34 || OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + .45) || nearRoomStuff(x, y, .5)) continue;
    const small = hidesWalkable(x, y, 1.2, .8);
    if (roll < .09 && !small) { barrel(x, y, .28, .78, seed, false); if (hash(seed, 2) < .5) barrel(x + .5, y + .2, .26, .72, seed + 1, false); }
    else if (roll < .15) barrel(x, y, .24, .7, seed, true);
    else if (roll < .22 && !small) { crate(x, y, .3, seed); if (hash(seed, 6) < .4) crate(x + .1, y - .05, .2, seed + 3); }
    else if (roll < .27 && !hidesWalkable(x, y, 1.6, 1)) stakes(x, y, wallDir(x, y), seed);
    else junkBits(x, y, .9, seed);
    OBSTACLES.push({ kind: 'none', x, y, r: .5, pass: true });
  }
  // 3. 깃발 줄: 길을 가로질러 벽과 벽 사이 높이
  for (let gx = lo; gx <= hi; gx += 6.5) for (let gy = lo; gy <= hi; gy += 6.5) {
    const x = gx + (hash(gx + 8, gy) - .5) * 4, y = gy + (hash(gy, gx + 8) - .5) * 4, seed = (x * 5 + y * 3) | 0;
    if (!inView(x, y) || mapDistFast(x, y) > -1 || hash(seed, 71) > .5) continue;
    const a = hash(seed, 1) * Math.PI;
    let A = null, B = null;
    for (let s = 1; s < 8 && !(A && B); s += .5) {
      if (!A && mapDistFast(x + Math.cos(a) * s, y + Math.sin(a) * s) > .6) A = [x + Math.cos(a) * s, y + Math.sin(a) * s, 3.2 + hash(seed, 2) * .5];
      if (!B && mapDistFast(x - Math.cos(a) * s, y - Math.sin(a) * s) > .6) B = [x - Math.cos(a) * s, y - Math.sin(a) * s, 3.1 + hash(seed, 3) * .5];
    }
    if (A && B) bunting(A, B, seed);
  }
  // 4. 해골 장대: 빈터 가장자리 몇 곳
  for (const c of MAP.clearings) {
    if (c.main === 0 || hash(c.x, c.y) > .45) continue;
    const a = hash(c.y, c.x) * TAU, x = c.x + Math.cos(a) * (c.r - 1.2), y = c.y + Math.sin(a) * (c.r - 1.2);
    if (!inView(x, y) || hidesWalkable(x, y, 2.4, .4) || OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + .6) || nearRoomStuff(x, y, 1)) continue;
    totem(x, y, (x * 3 + y) | 0); OBSTACLES.push({ kind: 'none', x, y, r: .3 });
  }
  if (P) buildRoom(P, inView);
}
const dc0 = DN.decorate;
DN.decorate = (lo, hi, inView) => MAP.den === 'goblin' ? decorateGob(lo, hi, inView) : dc0(lo, hi, inView);
const ft0 = DN.feature;
DN.feature = (x, y, r, sd) => { if (MAP.den !== 'goblin') return ft0(x, y, r, sd); if (hash(sd, 3) < .5) junkBits(x + r * 1.2, y + r * .4, .8, sd); };

/* ---------- 5. 보스방: 금화 더미 · 왕좌 · 땅굴 구멍 ---------- */
function coinMound(x, y, R, H, seed) {   // 반구 위에 금화(납작한 반짝이 알) 수백 닢, 사이사이 상자·잔·촛대·칼
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, rr = R * (.35 + .4 * hash(seed, i)); sphere(x + Math.cos(a) * rr, y + Math.sin(a) * rr, H * .25, R * .42, GOLD[0], 'rough'); }
  sphere(x, y, H * .3, R * .62, GOLD[0], 'rough');
  const n = Math.round(R * R * 48), CC = [[118, 74, 20], GOLD[1], GOLD[2], GOLD[2], GOLD[3]];
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i, 1) * TAU, u = Math.sqrt(hash(i, seed + 3)), rr = u * R, h = H * Math.sqrt(Math.max(0, 1 - u * u)) * (.85 + hash(i, 9) * .2);
    sphere(x + Math.cos(a) * rr, y + Math.sin(a) * rr, h, .1 + hash(i, 4) * .045, CC[Math.floor(hash(i, 5) * CC.length)], 'gloss');
  }
  // 반쯤 묻힌 보물 상자 둘, 금 잔, 촛대, 꽂힌 칼
  for (const [a, s] of [[.6, .32], [3.4, .28]]) { const cx = x + Math.cos(a) * R * .55, cy = y + Math.sin(a) * R * .55, ca = Math.cos(a + 1) * s * 1.3, sa = Math.sin(a + 1) * s * 1.3;
    obb([cx, cy, H * .55], [ca, sa, 0], [-sa * .7, ca * .7, 0], [0, 0, s * .8], [120, 70, 40], 'wood'); obb([cx, cy, H * .55 + s * .8], [ca * 1.02, sa * 1.02, 0], [-sa * .72, ca * .72, 0], [0, 0, .04], GOLD[1], 'plate'); }
  { const cx = x - R * .3, cy = y + R * .2, h = H * .95; capsule([cx, cy, h], [cx, cy, h + .22], .05, .1, () => GOLD[2], 'gloss'); sphere(cx, cy, h + .26, .11, GOLD[2], 'gloss'); }
  { const cx = x + R * .25, cy = y - R * .35, h = H * .9; capsule([cx, cy, h - .1], [cx + .05, cy - .05, h + .55], .03, .025, () => GOLD[2], 'gloss'); sphere(cx + .05, cy - .05, h + .6, .04, [255, 240, 200], 'glow'); }
  { const cx = x + R * .05, cy = y + R * .45, h = H * .7; capsule([cx, cy, h - .2], [cx + .12, cy + .1, h + .9], .035, .02, () => [200, 206, 214], 'blade'); capsule([cx + .02, cy - .18, h + .02], [cx - .02, cy + .2, h + .04], .03, .03, () => GOLD[2], 'gloss'); }
  for (let i = 0; i < 7; i++) { const a = hash(seed, i + 40) * TAU, rr = R * .8 * hash(i, 41); glowSpots.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr, z: H * .9, c: 3, ph: hash(i, 42) * 6.28 }); }
  castShadow(x, y, H * .5, R * .9, 1, .3);
}
function buildRoom(P, inView) {
  const { pile, throne, holes } = P;
  if (inView(pile.x, pile.y)) { coinMound(pile.x, pile.y, pile.r, .95, 77); DN.lights.push({ x: pile.x, y: pile.y, z: 0, r: 7, k: .7 }); }
  if (inView(throne.x, throne.y)) {   // 왕좌: 판자와 방패를 엮은 높은 의자, 붉은 깔개, 양옆 횃불
    const a = throne.a, fx = Math.cos(a), fy = Math.sin(a), sx = -fy, sy = fx, X = throne.x, Y = throne.y;
    const at = (f, s, h) => [X + fx * f + sx * s, Y + fy * f + sy * s, h];
    obb(at(0, 0, .45), [fx * .6, fy * .6, 0], [sx * .7, sy * .7, 0], [0, 0, .45], WOOD2, 'wood');   // 자리
    obb(at(-.55, 0, 1.6), [fx * .1, fy * .1, 0], [sx * .75, sy * .75, 0], [0, 0, 1.6], WOOD1, 'wood');   // 등받이
    for (const s of [-1, 1]) { capsule(at(-.55, s * .72, 0), at(-.6, s * .74, 3.5), .09, .07, () => WOOD3, 'wood'); sphere(...at(-.6, s * .74, 3.6), .12, [226, 214, 186], 'solid'); }   // 기둥 끝 해골
    for (const s of [-1, 0, 1]) { const c = at(-.45, s * .45, 2.4 - Math.abs(s) * .3); obb(c, [fx * .04, fy * .04, 0], [sx * .28, sy * .28, 0], [0, 0, .3], s ? [150, 50, 40] : [64, 96, 140], 'wood', true); sphere(c[0] + fx * .06, c[1] + fy * .06, c[2], .06, IRON, 'gloss'); }   // 등받이의 방패 셋
    obb(at(.9, 0, .02), [fx * .9, fy * .9, 0], [sx * .7, sy * .7, 0], [0, 0, .02], [150, 40, 46], 'cloth');   // 붉은 깔개
    for (const s of [-1, 1]) { const b = at(.2, s * 1.4, 0); capsule(b, [b[0], b[1], 1.9], .06, .05, () => WOOD3, 'wood'); sphere(b[0], b[1], 1.95, .12, IRON, 'solid'); fires.push({ x: b[0], y: b[1], z: 2.05, ph: s * 3 }); DN.lights.push({ x: b[0], y: b[1], z: 0, r: 5, k: 1 }); }
    castShadow(X, Y, 1.5, 1.2, 1, .3);
  }
  for (const h of holes) {   // 땅굴 구멍: 검은 입, 파낸 흙 둔덕, 낮은 나무 문틀과 횃불 하나
    if (!inView(h.x, h.y)) continue;
    const a = h.a, ox = Math.cos(a), oy = Math.sin(a), px = -oy, py = ox;
    obb([h.x, h.y, .015], [ox * .85, oy * .85, 0], [px * 1.05, py * 1.05, 0], [0, 0, .01], [10, 7, 5], 'solid', true);
    for (let k = 0; k < 9; k++) { const b = k / 9 * TAU, rr = 1.15 + hash(k, a) * .25; sphere(h.x + Math.cos(b) * rr * .9 * (Math.abs(Math.cos(b - a)) * .2 + .8), h.y + Math.sin(b) * rr, .1, .28 + hash(a, k) * .1, [92, 70, 48], 'rough'); }
    for (const s of [-1, 1]) capsule([h.x + px * s * 1.1 + ox * .5, h.y + py * s * 1.1 + oy * .5, 0], [h.x + px * s * 1.05 + ox * .5, h.y + py * s * 1.05 + oy * .5, 1.2], .07, .06, () => WOOD1, 'wood');
    capsule([h.x - px * 1.25 + ox * .5, h.y - py * 1.25 + oy * .5, 1.2], [h.x + px * 1.25 + ox * .5, h.y + py * 1.25 + oy * .5, 1.25], .07, .07, () => WOOD3, 'wood');
    const tx = h.x + px * 1.4 + ox * .3, ty = h.y + py * 1.4 + oy * .3;
    capsule([tx, ty, 0], [tx, ty, 1.5], .04, .035, () => WOOD3, 'wood'); fires.push({ x: tx, y: ty, z: 1.6, small: true, ph: a * 3 });
    DN.lights.push({ x: h.x, y: h.y, z: 0, r: 3.6, k: .8 });
  }
}

/* ---------- 6. 볼거리: 고물 더미 · 훔친 보물 더미 · 끓는 솥 ---------- */
const po0 = DN.poiObstacles;
DN.poiObstacles = p => {
  if (p.type === 'junk') OBSTACLES.push({ kind: 'none', x: p.x - .7, y: p.y - .7, r: 1.4 });
  else if (p.type === 'hoard') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.3, pass: true });
  else if (p.type === 'stew') OBSTACLES.push({ kind: 'none', x: p.x - .5, y: p.y - .5, r: 1 });
  else po0(p);
};
const bp0 = DN.buildPoi;
DN.buildPoi = p => {
  if (p.type === 'junk') {   // 고물 산: 통·상자·바퀴·방패가 쌓이고 꼭대기에 누더기 깃발
    const x = p.x - .7, y = p.y - .7;
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, d = .9 + hash(k, p.seed) * .5; junkBits(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.1, p.seed + k * 5); }
    barrel(x + .3, y - .2, .3, .8, p.seed, false); crate(x - .4, y + .3, .34, p.seed + 1); crate(x - .3, y + .2, .22, p.seed + 2); barrel(x + .5, y + .6, .26, .8, p.seed + 3, true);
    capsule([x, y, .7], [x + .1, y - .05, 2.6], .04, .035, () => WOOD3, 'wood');
    for (let k = 0; k < 5; k++) sphere(x + .14 + k * .1, y - .05, 2.45 - k * .04 - (k & 1) * .05, .09, [70, 120, 60], 'cloth');
    castShadow(x, y, 1, 1.4, 1, .3);
    DN.lights.push({ x: p.x, y: p.y, z: 0, r: 3, k: .35 });
  } else if (p.type === 'hoard') {
    coinMound(p.x - .6, p.y - .6, 1.4, .7, p.seed);
    DN.lights.push({ x: p.x - .6, y: p.y - .6, z: 0, r: 5, k: .9 });
  } else if (p.type === 'stew') {   // 끓는 솥: 세 다리 받침 위 검은 솥, 아래 장작불, 국자와 뼈, 둘러앉은 통나무
    const x = p.x - .5, y = p.y - .5;
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .3; capsule([x + Math.cos(a) * .7, y + Math.sin(a) * .7, 0], [x, y, 1.9], .05, .04, () => WOOD3, 'wood'); }
    sphere(x, y, .75, .52, [40, 36, 38], 'solid'); sphere(x, y, 1.02, .46, [96, 120, 50], 'gloss');   // 솥과 끓는 국
    sphere(x + .1, y - .12, 1.1, .08, [220, 208, 180], 'solid'); capsule([x - .1, y + .1, 1.05], [x - .45, y + .3, 1.6], .03, .03, () => WOOD2, 'wood');   // 뼈 하나, 국자
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; capsule([x + Math.cos(a) * .25, y + Math.sin(a) * .25, .05], [x + Math.cos(a) * .55, y + Math.sin(a) * .55, .08], .06, .05, () => WOOD3, 'wood'); }
    fires.push({ x, y, z: .15 });
    for (const a of [.9, 2.6, 4.3]) capsule([x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, .2], [x + Math.cos(a + .5) * 1.7, y + Math.sin(a + .5) * 1.7, .2], .2, .2, () => WOOD1, 'wood');
    glowSpots.push({ x, y, z: 1.15, c: 2, ph: 0 }); glowSpots.push({ x: x + .2, y: y + .1, z: 1.12, c: 2, ph: 2 });
    castShadow(x, y, .8, .7, 1, .3);
    DN.lights.push({ x, y, z: 0, r: 6, k: 1.15 });
  } else bp0(p);
};

/* ---------- 7. 2페이즈 마름쇠 바닥 (hazard 'caltrop'): 짓밟힌 흙 위에 네 갈래 쇠가시가 흩어져요 ---------- */
const hz0 = DN.hazColor;
DN.hazColor = (z, ix, iy, fine) => {
  if (z.h.kind !== 'caltrop') return hz0(z, ix, iy, fine);
  const w = z.w, bay = bayerAt(ix, iy);
  if (w < .14) return bay < .5 ? rgb(70, 52, 36) : rgb(56, 42, 30);
  const g = unproject(ix + .5, iy + .5), C = .55, cx = Math.floor(g.x / C), cy = Math.floor(g.y / C);
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    if (hash(i * 3.1, j * 1.7) > .62) continue;
    const ox = (i + .2 + hash(i, j) * .6) * C, oy = (j + .2 + hash(j, i) * .6) * C, a = hash(i + 7, j) * Math.PI, u = (g.x - ox) * Math.cos(a) + (g.y - oy) * Math.sin(a), v = -(g.x - ox) * Math.sin(a) + (g.y - oy) * Math.cos(a);
    if ((Math.abs(u) < .035 && Math.abs(v) < .17) || (Math.abs(v) < .035 && Math.abs(u) < .17)) return Math.abs(u) < .05 && Math.abs(v) < .05 ? rgb(196, 190, 186) : u + v < 0 ? rgb(150, 144, 142) : rgb(96, 70, 56);
  }
  if (fine > .985) return rgb(230, 226, 220);   // 쇠 반짝
  return bay < .3 ? rgb(48, 36, 26) : fine > .6 ? rgb(66, 50, 34) : rgb(58, 44, 30);
};
DN.caltropPop = (x, y, r) => {
  pfx('dirt-explosion', x, y, { r: r * .6, life: .55 });
  for (let k = 0; k < 14; k++) { const a = Math.random() * TAU; G.sparks.push({ x, y, z: .6 + Math.random() * .8, vx: Math.cos(a) * (2 + Math.random() * 2), vy: Math.sin(a) * (2 + Math.random() * 2), vz: 2 + Math.random() * 2, t: 0, life: .5, color: [170, 166, 160], small: true }); }
};
})();

/* ======================================================================================================
   고블린 소굴의 몹: 졸개 · 폭탄병 · 방패병 · 북잡이 · 화약통 · 정예 멧돼지 기수 — 그리기
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
Object.assign(DN.MOBS, {
  gobgrunt:  { hp: .5, r: .42 },
  gobbomber: { hp: .55, r: .42 },
  gobshield: { hp: 1.05, r: .5 },
  gobdrum:   { hp: .75, r: .48 },
  gobkeg:    { hp: .12, r: .45, xp: .1, noLoot: true },
});
Object.assign(DN.MOB_SCALE, { gobgrunt: 1.3, gobbomber: 1.3, gobshield: 1.32, gobdrum: 1.35, gobkeg: 1.25 });
DN.ELITE[9] = { dn: 'gobboar', name: '멧돼지 기수', r: 1.05 };
const GOLD = DN.GOLD, IRON = [86, 82, 84], WOOD1 = [96, 68, 44], WOOD2 = [128, 92, 58], WOOD3 = [70, 50, 34];
const SKINS = [[[116, 142, 66], [78, 102, 46]], [[134, 136, 72], [92, 94, 50]], [[98, 132, 88], [64, 92, 60]], [[124, 150, 82], [84, 108, 56]]];
const CLOTH = { gobgrunt: [[120, 84, 52], [96, 64, 42]], gobbomber: [[110, 70, 54], [70, 60, 56]], gobshield: [[104, 92, 70], [80, 66, 50]], gobdrum: [[150, 50, 44], [110, 40, 36]], gobboar: [[90, 100, 120], [70, 76, 92]], gobking: [[140, 36, 60], [96, 24, 44]] };
const skinOf = e => SKINS[Math.floor(hash(e.bob * 7.3, 2) * SKINS.length) % SKINS.length];
DN.gobSkin = skinOf;

/* ---------- 고블린 몸 (모두가 같이 써요, 왕도) ----------
   o: k 크기, z 들림, C {skin, skinD, cloth, cloth2}, S 자세 { lean 숙임, crouch, hR·hL 손 목표 [f, s, h], head 끄덕(+아래), look 고개 돌림,
   mouth 입 벌림, tw 허리 비틀기, legW 다리 벌림 }, run 걸음 크기, gait 걸음 박자, sq 쓰러져 눌림(1 → 0), fat 배, noLegs (탈 것 위), sit */
function gobBody(e, o) {
  const k = o.k || 1, fl = e.flash > 0, C = o.C, S = o.S, sq = o.sq == null ? 1 : o.sq;
  const col = c => fl ? FLASH : c;
  const yaw = e.yaw + (S.tw || 0) * .5, fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx;
  const z0 = o.z || 0, g = o.gait || 0, run = o.run || 0, cr = S.crouch || 0, lean = S.lean || 0, fat = o.fat || 0;
  const bx = o.x == null ? e.x : o.x, by = o.y == null ? e.y : o.y;
  const P = (f, s, h) => [bx + (fx * f + sx * s) * k, by + (fy * f + sy * s) * k, z0 + h * k * sq];
  const bob = Math.abs(Math.sin(g)) * .05 * run, hip = (o.sit ? .1 : .43 - cr * .13) + bob;
  // 다리: 짧고 굽은 다리, 넓적한 맨발
  if (!o.noLegs) for (const sd of [-1, 1]) {
    const ph = g + (sd > 0 ? 0 : Math.PI), sw = Math.sin(ph) * .22 * run, lift = Math.max(0, Math.cos(ph)) * .13 * run, wide = .11 + (S.legW || 0) + cr * .05;
    const hp = P(-.02, sd * (.09 + fat * .04), hip), ft = o.sit ? P(.32, sd * (.2 + (S.legW || 0)), .02) : P(sw + (S.footF || 0) * sd, sd * wide, lift);
    const { el } = rwIK(hp, ft, .25 * k, .25 * k, [fx * .8 + sx * sd * .4, fy * .8 + sy * sd * .4, .2]);
    taper(hp, el, (.075 + fat * .03) * k, .055 * k, col(C.skinD), 'solid'); taper(el, ft, .052 * k, .04 * k, col(C.skin), 'solid');
    capsule([ft[0] - fx * .04 * k, ft[1] - fy * .04 * k, ft[2] + .035 * k], [ft[0] + fx * .13 * k, ft[1] + fy * .13 * k, ft[2] + .025 * k], .05 * k, .035 * k, () => col(C.skinD), 'solid');
  }
  // 몸통: 엉덩이 → 가슴, 불룩한 배, 허리 누더기
  const pel = P(0, 0, hip + .05), chest = P(lean * .3, 0, hip + .32 - lean * .06), head = P(lean * .52 + .07 + (S.head || 0) * .05, 0, hip + .56 - lean * .14 - Math.max(0, S.head || 0) * .04);
  capsule(pel, chest, (.13 + fat * .1) * k, (.12 + fat * .06) * k, () => col(C.skinD), 'solid');
  sphere(...P(.07 + lean * .18 + fat * .08, 0, hip + .15), (.14 + fat * .16) * k, col(C.skin), 'solid');   // 배
  if (!o.noCloth) {   // 누더기 조끼 + 허리 천
    sphere(...P(lean * .25 - .03, 0, hip + .3 - lean * .05), (.13 + fat * .06) * k, col(C.cloth), 'cloth');
    for (const s2 of [-1, 0, 1]) { const a = P(.1 + fat * .12, s2 * .07, hip + .03), b = P(.15 + fat * .14 + (S.lean || 0) * .05, s2 * .08, hip - .17 + (s2 ? .04 : 0)); taper(a, b, .06 * k, .03 * k, col(s2 ? C.cloth2 : C.cloth), 'cloth'); }
    for (const s2 of [-1, 1]) taper(P(-.08, s2 * .06, hip + .03), P(-.13, s2 * .07, hip - .14), .055 * k, .03 * k, col(C.cloth2), 'cloth');
    sphere(...P(.02, 0, hip + .06), (.13 + fat * .1) * k, col(C.cloth2), 'leather');   // 허리띠
  }
  // 팔: 길고 마른 팔, 큰 손
  const sh = [], el = [], wr = [], hands = [S.hL, S.hR];
  for (let j = 0; j < 2; j++) {
    const sd = j ? 1 : -1, s0 = P(lean * .3 - .02, sd * (.15 + fat * .06), hip + .33 - lean * .06), tg = hands[j], hd = P(tg[0], tg[1], tg[2]);
    const r = rwIK(s0, hd, .23 * k * (o.armK || 1), .23 * k * (o.armK || 1), [-fx * .3 + sx * sd * .7, -fy * .3 + sy * sd * .7, -.5]);
    taper(s0, r.el, .05 * k, .04 * k, col(C.skin), 'solid'); taper(r.el, r.wr, .042 * k, .036 * k, col(C.skinD), 'solid');
    sphere(r.wr[0], r.wr[1], r.wr[2], .055 * k, col(C.skin), 'solid');
    for (let q = -1; q <= 1; q++) { const c = [r.wr[0] + r.u[0] * .06 * k + sx * q * .025 * k, r.wr[1] + r.u[1] * .06 * k + sy * q * .025 * k, r.wr[2] + r.u[2] * .06 * k - .02 * k]; sphere(c[0], c[1], c[2], .02 * k, col(C.skinD), 'solid'); }   // 손가락
    sh.push(s0); el.push(r.el); wr.push(r.wr);
  }
  // 머리: 큰 머리, 긴 코, 옆으로 뻗은 긴 귀, 노란 눈, 넓은 아래턱과 이빨
  const hy = yaw + (S.look || 0), hx2 = Math.cos(hy), hy2 = Math.sin(hy), hsx = -hy2, hsy = hx2;
  const H = (f, s, h) => [head[0] + (hx2 * f + hsx * s) * k, head[1] + (hy2 * f + hsy * s) * k, head[2] + h * k * sq];
  sphere(head[0], head[1], head[2], .17 * k, col(C.skin), 'solid');
  sphere(...H(.06, 0, -.07 - (S.mouth || 0) * .03), .125 * k, col(C.skinD), 'solid');   // 아래턱
  if (S.mouth > .2) sphere(...H(.12, 0, -.06), .06 * k, [40, 16, 16], 'solid');   // 벌린 입
  for (const s2 of [-1, 1]) sphere(...H(.15, s2 * .035, -.045 - (S.mouth || 0) * .02), .018 * k, [236, 226, 190], 'solid');   // 이빨
  taper(H(.15, 0, .0), H(.29, 0, -.06), .045 * k, .016 * k, col(C.skin), 'solid');   // 코
  for (const s2 of [-1, 1]) {
    taper(H(-.02, s2 * .13, .04), H(-.12, s2 * .42, .1 + (o.earUp || 0)), .062 * k, .012 * k, col(C.skin), 'solid');   // 귀
    sphere(...H(-.06, s2 * .25, .07), .03 * k, col(C.skinD), 'solid');
    sphere(...H(.135, s2 * .065, .035), .028 * k, fl ? FLASH : (o.eye || [255, 214, 70]), 'glow');   // 눈
    sphere(...H(.13, s2 * .07, .075), .03 * k, col(C.skinD), 'solid');   // 눈썹
  }
  castShadow(bx, by, z0 + .5 * k, .32 * k * (1 + fat * .5), 1, .4);
  return { P, H, head, chest, pel, sh, el, wr, fx, fy, sx, sy, hip, k };
}
DN.gobBody = gobBody;
// 손에 든 막대 (칼·창·북채): 손목에서 팔 방향(또는 dir)으로
function held(B, j, len, dir, r0, r1, colr, mode) {
  const w = B.wr[j], e = B.el[j], u = dir || (() => { const d = [w[0] - e[0], w[1] - e[1], w[2] - e[2]], m = Math.hypot(...d) || 1; return d.map(v => v / m); })();
  const a = [w[0] - u[0] * len * .15, w[1] - u[1] * len * .15, w[2] - u[2] * len * .15], b = [w[0] + u[0] * len, w[1] + u[1] * len, w[2] + u[2] * len];
  taper(a, b, r0, r1, colr, mode); return b;
}
DN.gobHeld = held;
const dirTo = (B, f, s, h) => { const d = [B.fx * f + B.sx * s, B.fy * f + B.sy * s, h], m = Math.hypot(...d) || 1; return d.map(v => v / m); };

/* ---------- 자세 (상태마다 목표, bossEase로 부드럽게) ---------- */
function gruntPose(e) {
  const s = e.state, T = { lean: .25, crouch: .2, hR: [.22, .2, .4], hL: [.18, -.22, .38], head: 0, look: 0, mouth: 0, snap: 12 };
  const sw = Math.sin((e.stride || 0)) * .08;
  if (s === 'chase' || s === 'hop' || s === 'flee') { T.hR = [.2 - sw, .22, .38]; T.hL = [.2 + sw, -.22, .36]; T.lean = s === 'flee' ? .1 : .35; T.mouth = s === 'flee' ? 1 : .2; }
  if (s === 'flee') { T.hR = [.05, .3, .75]; T.hL = [.05, -.3, .78]; T.look = Math.sin(G.time * 9) * .6; }
  if (s === 'windup') { T.hR = [-.1, .3, .78]; T.hL = [.3, -.18, .45]; T.crouch = .7; T.lean = .2; T.mouth = .8; T.snap = 18; }
  if (s === 'lunge') { T.hR = [.58, .08, .4]; T.hL = [-.1, -.3, .42]; T.lean = .55; T.crouch = .3; T.snap = 30; T.mouth = 1; }
  if (s === 'taunt') { T.hR = [.1, .3, .7 + Math.sin(G.time * 14) * .08]; T.hL = [.1, -.3, .7 - Math.sin(G.time * 14) * .08]; T.head = -.4; T.mouth = 1; T.lean = -.05; }
  if (s === 'groggy' || e.stun > 0) { T.crouch = .9; T.head = .5; T.hR = [.2, .2, .12]; T.hL = [.2, -.2, .12]; }
  if (s === 'dead') { T.crouch = 1; T.lean = -.4; T.head = -.5; T.hR = [-.2, .5, .5]; T.hL = [-.2, -.5, .5]; T.snap = 20; }
  return T;
}
function poseOf(e, T) { const t = G.time, dt = clamp(t - (e._gT == null ? t : e._gT), 0, .1); e._gT = t; return bossEase(e, T, dt); }
const sqOf = e => e.state === 'dead' ? clamp(e.t / .4, .12, 1) : e.state === 'spawn' && e.climb ? 1 : 1;
const climbZ = e => e.state === 'spawn' && e.climb ? -Math.max(0, e.t / (e.T || .8)) * 1.1 : 0;   // 땅굴에서 기어 나와요

/* ---------- 그리기 ---------- */
function drawGrunt(e) {
  const sk = skinOf(e), C = { skin: sk[0], skinD: sk[1], cloth: CLOTH.gobgrunt[0], cloth2: CLOTH.gobgrunt[1] };
  const S = poseOf(e, gruntPose(e)), run = e.state === 'chase' || e.state === 'flee' || e.state === 'hop' ? 1 : e.state === 'lunge' ? .6 : 0;
  const B = gobBody(e, { k: 1, C, S, run, gait: e.stride || 0, sq: sqOf(e), z: climbZ(e) + (e.state === 'lunge' ? Math.sin(clamp(1 - e.t / .2, 0, 1) * Math.PI) * .18 : 0) });
  const v = hash(e.bob * 3.1, 5);
  if (v < .4) { const t = B.H(-.01, 0, .09); sphere(t[0], t[1], t[2], .17 * B.k, e.flash > 0 ? FLASH : [120, 116, 112], 'plate'); }   // 냄비 투구
  else if (v < .7) { const t = B.H(-.06, 0, .16); taper(t, B.H(-.2, 0, .32), .05 * B.k, .02 * B.k, [60, 40, 30], 'fur'); capsule(B.H(-.12, -.04, .24), B.H(-.1, .06, .26), .015 * B.k, .015 * B.k, () => [226, 214, 186], 'solid'); }   // 상투에 꽂은 뼈
  else { const t = B.H(0, 0, .1); sphere(t[0], t[1], t[2], .165 * B.k, e.flash > 0 ? FLASH : [150, 50, 40], 'cloth'); }   // 두건
  const tip = held(B, 1, .34, null, .028 * B.k, .008 * B.k, e.flash > 0 ? FLASH : (v < .5 ? [176, 150, 130] : [196, 200, 206]), 'blade');   // 녹슨 칼
  capsule(B.wr[1], [lerp(B.wr[1][0], tip[0], .12), lerp(B.wr[1][1], tip[1], .12), lerp(B.wr[1][2], tip[2], .12)], .025 * B.k, .025 * B.k, () => WOOD3, 'wood');
}
function bomberPose(e) {
  const s = e.state, T = gruntPose(e);
  T.hL = [.1, -.24, .32]; T.lean = .2;
  if (s === 'light') { const u = clamp(1 - e.t / .75, 0, 1); T.hR = [.05, .28, .7 + u * .25]; T.hL = [.12, .1, .78 + u * .2]; T.lean = -.1; T.head = -.3; T.mouth = .6; T.crouch = .1; }
  if (s === 'throw') { T.hR = [.5, .1, .9]; T.hL = [-.15, -.3, .45]; T.lean = .45; T.snap = 30; }
  if (s === 'panic') { T.hR = [0, .32, .85]; T.hL = [0, -.32, .85]; T.mouth = 1; T.lean = .1; T.look = Math.sin(G.time * 12) * .8; }
  return T;
}
function drawBomber(e) {
  const sk = skinOf(e), C = { skin: sk[0], skinD: sk[1], cloth: CLOTH.gobbomber[0], cloth2: CLOTH.gobbomber[1] }, fl = e.flash > 0;
  const S = poseOf(e, bomberPose(e)), run = e.state === 'chase' || e.state === 'panic' ? .9 : 0;
  const B = gobBody(e, { k: 1, C, S, run, gait: e.stride || 0, sq: sqOf(e), z: climbZ(e) });
  for (const s2 of [-1, 1]) { const g0 = B.H(.12, s2 * .07, .1); sphere(g0[0], g0[1], g0[2], .045 * B.k, fl ? FLASH : [90, 70, 50], 'leather'); sphere(g0[0] + B.fx * .02, g0[1] + B.fy * .02, g0[2], .032 * B.k, fl ? FLASH : [255, 170, 60], 'glow'); }   // 고글
  capsule(B.H(.05, -.16, .1), B.H(.05, .16, .1), .022 * B.k, .022 * B.k, () => [70, 56, 44], 'leather');
  capsule(B.P(.0, -.14, B.hip / B.k + .34), B.P(.08, .14, B.hip / B.k + .02), .025 * B.k, .025 * B.k, () => [80, 62, 44], 'leather');   // 어깨띠
  const bag = B.P(-.04, -.2, B.hip / B.k + .02); sphere(bag[0], bag[1], bag[2], .11 * B.k, fl ? FLASH : [120, 96, 64], 'cloth');
  for (let k = 0; k < 3; k++) sphere(bag[0] + (k - 1) * .04 * B.k, bag[1], bag[2] + .09 * B.k, .045 * B.k, fl ? FLASH : [34, 32, 36], 'gloss');   // 자루 속 폭탄
  if (e.state === 'light' || e.state === 'panic' && e.t > 1) {   // 든 폭탄: 검은 공, 심지 불꽃
    const w = B.wr[1], b = [w[0], w[1], w[2] + .08 * B.k]; sphere(b[0], b[1], b[2], .08 * B.k, fl ? FLASH : [30, 28, 32], 'gloss');
    const f0 = [b[0], b[1], b[2] + .1 * B.k]; capsule([b[0], b[1], b[2] + .06 * B.k], f0, .012, .012, () => [190, 170, 120], 'solid');
    if (Math.floor(G.time * 20) & 1) sphere(f0[0], f0[1], f0[2] + .02, .035 * B.k, [255, 230, 120], 'glow');
  }
}
function shieldPose(e) {
  const s = e.state, T = gruntPose(e);
  T.hL = [.34, -.06, .5]; T.hR = [.05, .26, .55]; T.lean = .18; T.crouch = .3;
  if (s === 'bashW') { const u = clamp(1 - e.t / .55, 0, 1); T.hL = [.22 - u * .08, -.08, .52]; T.crouch = .5 + u * .3; T.lean = .3; T.mouth = .8; }
  if (s === 'bash') { T.hL = [.55, -.02, .5]; T.lean = .55; T.crouch = .2; T.snap = 30; T.mouth = 1; }
  if (s === 'pokeW') { T.hR = [-.12, .24, .62]; }
  if (s === 'poke') { T.hR = [.45, .18, .58]; T.snap = 30; }
  if (s === 'rec') { T.hL = [.15, -.35, .3]; T.lean = .05; T.crouch = .1; T.head = .2; }
  return T;
}
function drawShieldGob(e) {
  const sk = skinOf(e), C = { skin: sk[0], skinD: sk[1], cloth: CLOTH.gobshield[0], cloth2: CLOTH.gobshield[1] }, fl = e.flash > 0;
  const S = poseOf(e, shieldPose(e)), run = e.state === 'chase' ? .7 : e.state === 'bash' ? 1 : 0;
  const B = gobBody(e, { k: 1.05, C, S, run, gait: e.stride || 0, sq: sqOf(e), z: climbZ(e) });
  { const t = B.H(-.01, 0, .09); sphere(t[0], t[1], t[2], .175 * B.k, fl ? FLASH : [110, 106, 100], 'plate'); const n = B.H(.14, 0, .02); capsule(B.H(.12, 0, .14), n, .02 * B.k, .02 * B.k, () => [110, 106, 100], 'plate'); }   // 코가리개 투구
  // 창
  const sd = dirTo(B, 1, .05, e.state === 'poke' ? 0 : .5); held(B, 1, .9, sd, .022 * B.k, .02 * B.k, WOOD2, 'wood');
  { const w = B.wr[1], t0 = [w[0] + sd[0] * .9 * B.k, w[1] + sd[1] * .9 * B.k, w[2] + sd[2] * .9 * B.k]; taper(t0, [t0[0] + sd[0] * .2 * B.k, t0[1] + sd[1] * .2 * B.k, t0[2] + sd[2] * .2 * B.k], .04 * B.k, .005 * B.k, fl ? FLASH : [170, 150, 130], 'blade'); }
  // 문짝 방패: 판자 셋, 쇠띠 둘, 붉은 해골 그림 (깨지면 반쪽만)
  if (!(e.shieldBroken > 0) || Math.floor(G.time * 10) % 4 === 0 && e.shieldBroken > 5.6) {
    const w = B.wr[0], c = [w[0] + B.fx * .06 * B.k, w[1] + B.fy * .06 * B.k, w[2] + .05 * B.k], A = [B.fx * .035 * B.k, B.fy * .035 * B.k, 0], Sx = [B.sx * .34 * B.k, B.sy * .34 * B.k, 0], Hh = [0, 0, .46 * B.k];
    obb(c, A, Sx, Hh, fl ? FLASH : WOOD2, 'wood');
    for (const dz of [-.26, .26]) obb([c[0] + B.fx * .04 * B.k, c[1] + B.fy * .04 * B.k, c[2] + dz * B.k], [B.fx * .01 * B.k, B.fy * .01 * B.k, 0], [B.sx * .35 * B.k, B.sy * .35 * B.k, 0], [0, 0, .035 * B.k], fl ? FLASH : IRON, 'plate');
    const f = [c[0] + B.fx * .05 * B.k, c[1] + B.fy * .05 * B.k, c[2] + .06 * B.k]; sphere(f[0], f[1], f[2], .1 * B.k, fl ? FLASH : [176, 44, 40], 'solid');
    for (const s2 of [-1, 1]) sphere(f[0] + B.fx * .02 * B.k + B.sx * s2 * .04 * B.k, f[1] + B.fy * .02 * B.k + B.sy * s2 * .04 * B.k, f[2] + .01 * B.k, .028 * B.k, [30, 20, 20], 'solid');
    sphere(f[0] + B.fx * .03 * B.k, f[1] + B.fy * .03 * B.k, f[2] - .07 * B.k, .05 * B.k, fl ? FLASH : [176, 44, 40], 'solid');
  } else { const w = B.wr[0]; obb([w[0], w[1], w[2] - .1], [B.fx * .035, B.fy * .035, 0], [B.sx * .14, B.sy * .14, 0], [0, 0, .3], WOOD3, 'wood'); }
}
function drumPose(e) {
  const s = e.state, T = gruntPose(e);
  T.hR = [.42, .14, .52]; T.hL = [.42, -.14, .52]; T.lean = .05; T.crouch = .1;
  if (s === 'drum') { const b = Math.sin(G.time * 18); T.hR = [.5, .12, .6 + Math.max(0, b) * .25]; T.hL = [.5, -.12, .6 + Math.max(0, -b) * .25]; T.head = -.2 + Math.abs(b) * .2; T.mouth = .8; }
  if (s === 'run') { T.lean = .3; T.look = Math.sin(G.time * 8) * .5; }
  return T;
}
function drawDrummer(e) {
  const sk = skinOf(e), C = { skin: sk[0], skinD: sk[1], cloth: CLOTH.gobdrum[0], cloth2: CLOTH.gobdrum[1] }, fl = e.flash > 0;
  const S = poseOf(e, drumPose(e)), run = e.state === 'chase' || e.state === 'run' ? .8 : 0;
  const B = gobBody(e, { k: 1.05, C, S, run, gait: e.stride || 0, sq: sqOf(e), z: climbZ(e), fat: .3 });
  // 깃털 머리장식
  for (let q = -2; q <= 2; q++) taper(B.H(-.04, q * .05, .12), B.H(-.12 - Math.abs(q) * .03, q * .13, .42 - Math.abs(q) * .06), .03 * B.k, .01 * B.k, [[200, 60, 40], [230, 190, 70], [240, 236, 220]][(q + 2) % 3], 'cloth');
  // 배에 멘 북: 앞을 보는 가죽 북면, 붉은 테, 쇠 징
  const hip = B.hip / B.k, a = B.P(.18, 0, hip + .16), b = B.P(.42, 0, hip + .18);
  capsule(a, b, .21 * B.k, .21 * B.k, () => fl ? FLASH : [150, 50, 44], 'wood');
  sphere(b[0] + B.fx * .02 * B.k, b[1] + B.fy * .02 * B.k, b[2], .19 * B.k, fl ? FLASH : [214, 196, 150], 'leather');
  for (let q = 0; q < 8; q++) { const t = q / 8 * TAU; sphere(lerp(a[0], b[0], .5) + B.sx * Math.cos(t) * .215 * B.k, lerp(a[1], b[1], .5) + B.sy * Math.cos(t) * .215 * B.k, lerp(a[2], b[2], .5) + Math.sin(t) * .215 * B.k, .022 * B.k, GOLD[1], 'gloss'); }
  capsule(B.P(-.02, -.14, hip + .35), B.P(.25, .16, hip + .3), .02 * B.k, .02 * B.k, () => [80, 60, 40], 'leather');
  // 북채 둘: 끝이 뭉툭한 뼈
  for (const j of [0, 1]) { const t = held(B, j, .26, dirTo(B, .6, 0, -.6), .018 * B.k, .018 * B.k, WOOD2, 'wood'); sphere(t[0], t[1], t[2], .04 * B.k, [226, 214, 186], 'solid'); }
}
// 화약통: 붉은 줄 두른 통, 위에 심지와 해골 표시. 불붙으면 심지 불꽃이 내려가며 부풀어요
function drawKeg(e) {
  const st = e.state, fl = e.flash > 0, dead = st === 'dead';
  if (dead && e.boomed) return;
  const sw = dead ? 1 + (1 - clamp(e.t / .6, 0, 1)) * .25 : 1, sh = dead ? (Math.random() - .5) * .06 : 0, x = e.x + sh, y = e.y;
  const blink = dead && Math.floor(G.time * 16) & 1;
  capsule([x, y, .25], [x, y, .82 * sw], .3 * sw, .3 * sw, () => fl || blink ? FLASH : [120, 70, 44], 'wood');
  for (const z of [.36, .72]) sphere(x, y, z * sw, .31 * sw, fl ? FLASH : IRON, 'solid');
  sphere(x, y, .55 * sw, .315 * sw, fl || blink ? [255, 230, 200] : [190, 40, 36], 'cloth');   // 붉은 띠
  sphere(x, y, .84 * sw, .26 * sw, fl ? FLASH : WOOD3, 'wood');
  { const q = [x + .2, y + .2, .55 * sw]; sphere(q[0], q[1], q[2], .06, [240, 236, 220], 'solid'); }   // 해골 표시 (점 하나)
  const f0 = [x, y, .9 * sw], f1 = [x + .06, y - .04, 1.08 * sw];
  capsule(f0, f1, .015, .012, () => [190, 170, 120], 'solid');
  if (dead || (Math.floor(G.time * 3 + e.bob) % 7 === 0)) sphere(f1[0], f1[1], f1[2] + .02, dead ? .05 : .025, [255, 220, 110], 'glow');
  castShadow(x, y, .6, .32, 1, .4);
}
// 정예 멧돼지 기수: 엄니 달린 큰 멧돼지 위에 깃발 단 창을 든 고블린
function boarPose(e) {
  const s = e.state, T = { lean: .1, crouch: 0, hR: [.35, .2, .75], hL: [.3, -.12, .55], head: 0, look: 0, mouth: .3, snap: 12, bh: 0, bl: 0 };
  if (s === 'chargeW') { const u = clamp(1 - e.t / .85, 0, 1); T.hR = [.1, .28, 1 + u * .1]; T.lean = -.1; T.mouth = 1; T.bh = .18 * u; T.bl = -.1 * u; }
  if (s === 'charge') { T.hR = [.6, .12, .62]; T.lean = .45; T.mouth = 1; T.bh = -.12; T.bl = .15; T.snap = 20; }
  if (s === 'goreW') { T.bh = .2; T.bl = -.15; }
  if (s === 'gore') { T.bh = -.25; T.bl = .1; T.snap = 30; }
  if (s === 'throwW') { T.hR = [-.25, .3, 1.05]; T.lean = -.15; }
  if (s === 'throw') { T.hR = [.55, .2, .95]; T.lean = .35; T.snap = 30; }
  if (s === 'stun' || s === 'groggy') { T.head = .4; T.lean = .3; T.bh = .3; T.bl = 0; T.hR = [.3, .3, .5]; }
  if (s === 'dead') { T.lean = -.5; T.head = -.5; T.bh = .35; T.hR = [-.2, .5, .7]; }
  return T;
}
const BOAR = { fur: [92, 66, 50], furD: [64, 44, 34], mane: [44, 32, 26], snout: [170, 120, 100], tusk: [236, 226, 196], hoof: [40, 32, 30], eye: [255, 80, 50] };
function drawBoarRider(e) {
  const fl = e.flash > 0, col = c => fl ? FLASH : c, S = poseOf(e, boarPose(e)), st = e.state, dead = st === 'dead';
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx, sq = dead ? clamp(e.t / .5, .2, 1) : 1;
  const run = st === 'charge' ? 1.4 : st === 'chase' ? .7 : st === 'skid' ? .4 : 0, g = e.stride || 0, bob = Math.abs(Math.sin(g * 2)) * .06 * run;
  const P = (f, s, h) => [e.x + fx * f + sx * s, e.y + fy * f + sy * s, h * sq];
  const H0 = .62 + bob;
  // 다리 넷: 앞뒤 엇갈려 달려요
  for (const [f0, sd, ph] of [[.42, -1, 0], [.42, 1, Math.PI], [-.4, -1, Math.PI], [-.4, 1, 0]]) {
    const a = g * 2 + ph, sw = Math.sin(a) * .26 * run, lift = Math.max(0, Math.cos(a)) * .16 * run;
    const hp = P(f0, sd * .18, H0 - .08), kn = P(f0 + sw * .5 + (f0 > 0 ? .04 : -.06), sd * .2, .3 + lift * .6), ft = P(f0 + sw, sd * .2, lift);
    taper(hp, kn, .11, .07, col(BOAR.furD), 'fur'); taper(kn, ft, .055, .045, col(BOAR.furD), 'solid'); sphere(ft[0], ft[1], ft[2] + .03, .05, col(BOAR.hoof), 'solid');
  }
  // 몸통: 어깨가 솟은 큰 몸, 등줄기 갈기
  const hb = S.bh || 0;
  capsule(P(-.5, 0, H0 + .02), P(.32, 0, H0 + .14), .34, .4, () => col(BOAR.fur), 'fur');
  sphere(...P(.1, 0, H0 - .06), .36, col(BOAR.furD), 'fur');
  for (let q = 0; q < 7; q++) { const u = q / 6, c = P(lerp(-.45, .45, u), 0, H0 + .36 + Math.sin(u * Math.PI) * .12); taper(c, [c[0] - fx * .1, c[1] - fy * .1, c[2] + .14], .06, .015, col(BOAR.mane), 'fur'); }
  taper(P(-.66, 0, H0 + .06), P(-.82, .06, H0 + .2), .04, .02, col(BOAR.furD), 'fur');   // 꼬리
  // 머리: 낮게 내민 큰 머리, 납작한 코, 위로 휜 엄니, 작은 붉은 눈, 뾰족 귀
  const hd = P(.62 + (S.bl || 0) * .4, 0, H0 - .02 - hb), sn = P(.9 + (S.bl || 0) * .5, 0, H0 - .14 - hb * 1.3);
  capsule(P(.35, 0, H0 + .06), hd, .3, .24, () => col(BOAR.fur), 'fur');
  capsule(hd, sn, .2, .12, () => col(BOAR.furD), 'fur');
  sphere(sn[0] + fx * .05, sn[1] + fy * .05, sn[2], .1, col(BOAR.snout), 'solid');
  for (const sd of [-1, 1]) {
    sphere(sn[0] + fx * .12 + sx * sd * .04, sn[1] + fy * .12 + sy * sd * .04, sn[2], .025, [40, 24, 24], 'solid');   // 콧구멍
    const t0 = [sn[0] - fx * .02 + sx * sd * .1, sn[1] - fy * .02 + sy * sd * .1, sn[2] - .05], t1 = [t0[0] + fx * .1 + sx * sd * .08, t0[1] + fy * .1 + sy * sd * .08, t0[2] + .2];
    taper(t0, t1, .035, .008, col(BOAR.tusk), 'solid');
    sphere(hd[0] + fx * .12 + sx * sd * .14, hd[1] + fy * .12 + sy * sd * .14, hd[2] + .1, .035, fl ? FLASH : BOAR.eye, 'glow');
    taper([hd[0] - fx * .06 + sx * sd * .16, hd[1] - fy * .06 + sy * sd * .16, hd[2] + .2], [hd[0] - fx * .16 + sx * sd * .26, hd[1] - fy * .16 + sy * sd * .26, hd[2] + .38], .07, .015, col(BOAR.furD), 'fur');
  }
  // 안장·고삐
  obb(P(-.05, 0, H0 + .4), [fx * .26, fy * .26, 0], [sx * .3, sy * .3, 0], [0, 0, .05], col([120, 40, 40]), 'leather');
  // 탄 고블린
  const sk = skinOf(e), C = { skin: sk[0], skinD: sk[1], cloth: CLOTH.gobboar[0], cloth2: CLOTH.gobboar[1] };
  const B = gobBody(e, { k: 1.05, C, S, z: (H0 + .1) * sq, sit: true, noLegs: false, sq });
  { const t = B.H(-.01, 0, .09); sphere(t[0], t[1], t[2], .18 * B.k, fl ? FLASH : [120, 116, 112], 'plate'); taper(B.H(-.05, 0, .26), B.H(-.15, 0, .5), .03 * B.k, .01 * B.k, [200, 60, 40], 'cloth'); }
  for (const j of [0]) zLine(project(...B.wr[j]), project(sn[0] - fx * .1, sn[1] - fy * .1, sn[2] + .1), rgb(70, 50, 36));   // 고삐
  // 깃발 창 (던지는 동안엔 손이 비어요)
  if (st !== 'throw' || e.t > .12) {
    const d = st === 'charge' ? dirTo(B, 1, 0, -.05) : dirTo(B, .45, 0, 1), w = B.wr[1];
    const back = [w[0] - d[0] * .5, w[1] - d[1] * .5, w[2] - d[2] * .5], tip = [w[0] + d[0] * 1.3, w[1] + d[1] * 1.3, w[2] + d[2] * 1.3];
    capsule(back, tip, .025, .022, () => WOOD2, 'wood'); taper(tip, [tip[0] + d[0] * .25, tip[1] + d[1] * .25, tip[2] + d[2] * .25], .05, .005, fl ? FLASH : [200, 200, 206], 'blade');
    const fA = [lerp(w[0], tip[0], .7), lerp(w[1], tip[1], .7), lerp(w[2], tip[2], .7)], flap = Math.sin(G.time * 10) * .05;
    for (let q = 0; q < 4; q++) sphere(fA[0] - fx * (.08 + q * .07) + sx * flap, fA[1] - fy * (.08 + q * .07) + sy * flap, fA[2] - .04 - q * .03, .07 - q * .01, [190, 50, 40], 'cloth');
  }
  castShadow(e.x, e.y, .6, .75, 1, .3);
}
const dr0 = DN.drawer;
const GOB_DRAW = { gobgrunt: drawGrunt, gobbomber: drawBomber, gobshield: drawShieldGob, gobdrum: drawDrummer, gobkeg: drawKeg, gobboar: drawBoarRider };
DN.drawer = e => GOB_DRAW[e.dn] || (e.dn === 'gobking' ? DN.drawKing : dr0(e));
const bc0 = DN.bodyC;
DN.bodyC = e => e.dn === 'gobkeg' ? [120, 70, 44] : e.dn === 'gobboar' ? BOAR.fur : e.dn === 'gobking' ? [118, 140, 70] : GOB_DRAW[e.dn] ? skinOf(e)[0] : bc0(e);
DN.GOB_DRAW = GOB_DRAW;
})();

/* ======================================================================================================
   고블린 소굴의 몹: 움직임 · 폭탄 · 화약통 · 북 · 던지는 창 · 예고
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
const BOOM_PAL = ['#1a0c06', '#4a1c0c', '#8c3414', '#d0601c', '#f8a030', '#ffe08a', '#ffffff'];
const isGob = e => e && e.dn && e.dn.startsWith('gob') && e.dn !== 'gobkeg';
const face = (e, a, r, dt) => { e.yaw += clamp(angDiff(a, e.yaw), -r * dt, r * dt); };
function step(e, a, v) { e.x += Math.cos(a) * v; e.y += Math.sin(a) * v; e.stride = (e.stride || 0) + v * 7.5; }
const hasteK = e => e.hasteT > 0 ? 1.35 : 1;
function hitP(e, mul, strong, push) {
  const p = G.player; hurtPlayer(hitDamage(e.lvl) * mul, e.x, e.y, e.lvl, !!strong, e.type === 'boss' ? 'boss' : 'normal');
  if (push && !(p.steadyT > 0) && p.iframe > 0) { const a = Math.atan2(p.y - e.y, p.x - e.x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
}
DN.gobHit = hitP;
function say(e, what, v = .5) { if (G.time - (e._sayT || -9) < .6) return; e._sayT = G.time; sound(what, v); }

/* ---------- 폭발: 플레이어·고블린(제 편도!)·화약통 모두 ---------- */
// o: { r 반경, lvl, mul, src, big, by(던진 놈), quiet }
DN.explode = (x, y, o) => {
  const p = G.player, r = o.r || 1.7, big = !!o.big, near = clamp(1.3 - Math.hypot(p.x - x, p.y - y) / 14, .3, 1);
  pfx(big ? 'big-explosion' : 'explosion', x, y, { r: r * (big ? .75 : .7), life: big ? .8 : .6, light: .9 });
  pfx('dirt-explosion', x, y, { r: r * .55, life: .55, delay: .03 });
  sound(big ? 'keg_boom' : 'bomb_boom', (big ? 1 : .8) * near);
  G.shake = Math.max(G.shake, (big ? .45 : .26) * near); fsQuake('v', (big ? 5 : 3) * near, .35, 14);
  if (Math.hypot(p.x - x, p.y - y) > .5) fsKick(Math.atan2(p.y - y, p.x - x), (big ? 4 : 2.2) * near); padRumble(.6 * near, .5, 200);
  dustRing(x, y, big ? 14 : 9, r * .6); rocks(x, y, big ? 5 : 2, { spread: TAU, v: 2.5, vz: 4 });
  for (let k = 0; k < (big ? 18 : 10); k++) { const a = Math.random() * TAU, v = 2 + Math.random() * 4; G.sparks.push({ x, y, z: .3, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 4, t: 0, life: .4 + Math.random() * .4, color: Math.random() < .5 ? [255, 190, 80] : [255, 120, 40], small: Math.random() < .6 }); }
  if (big) G.flash = Math.max(G.flash || 0, .06 * near);
  if (p.roll <= 0 && !G.over && Math.hypot(p.x - x, p.y - y) < r + .2) {
    const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(o.lvl || 1) * (o.mul || 1.3), x, y, o.lvl || 1, true, o.src || 'normal'); G.atkE = was;
    if (!(p.steadyT > 0)) { const a = Math.atan2(p.y - y, p.x - x); p.vx += Math.cos(a) * 6; p.vy += Math.sin(a) * 6; }
  }
  for (const e of G.enemies) {
    if (!alive(e) || e.net || Math.hypot(e.x - x, e.y - y) > r + (e.r || .5) * .5) continue;   // 협동 친구 쪽 몹 거울: 폭발 피해는 방장 쪽에서만
    if (e.dn === 'gobkeg') { if (!e.lit) { e.lit = true; e.hp = 0; killEnemy(e); } continue; }
    envHit(e, e.type === 'boss' ? 1.2 : e.type === 'elite' ? .25 : .55, [255, 170, 80], isGob(e) ? '고블린이 폭탄에 휘말렸어요!' : '적이 폭발에 휘말렸어요!');
    if (alive(e) && e.type !== 'boss') { const a = Math.atan2(e.y - y, e.x - x); e.vx += Math.cos(a) * 7; e.vy += Math.sin(a) * 7; fling(e); }
  }
};
// 땅에 놓인 폭탄: 심지가 타는 동안 고리가 줄어들어요
DN.bomb = (x, y, o) => { (G.dnBombs || (G.dnBombs = [])).push(Object.assign({ x, y, t: o.fuse || .85, T: o.fuse || .85, r: 1.7 }, o)); sound('bomb_fuse', .55); };
function bombsTick(dt) {
  const L = G.dnBombs; if (!L || !L.length) return;
  for (const b of L) {
    b.t -= dt;
    if (Math.random() < dt * 30) G.sparks.push({ x: b.x + .05, y: b.y - .05, z: .4, vx: (Math.random() - .5) * 1.5, vy: (Math.random() - .5) * 1.5, vz: 1 + Math.random() * 1.5, t: 0, life: .25, color: [255, 220, 120], small: true });
    if (b.t <= 0) { b.dead = true; DN.explode(b.x, b.y, b); }
  }
  G.dnBooms = (G.dnBooms || []).filter(q => (q.t -= dt) > 0 || (q.keg && (q.keg.boomed = true), DN.explode(q.x, q.y, q), false));
  G.dnBombs = L.filter(b => !b.dead);
}
// 던진 것이 떨어진 자리: 폭탄은 굴러 멈춰 심지가 타요, 창은 꽂혀요
DN.shotLand = s => {
  if (s.kind === 'bomb') DN.bomb(s.x, s.y, { lvl: s.lvl, mul: s.mul || 1.3, fuse: s.fuse || .8, r: s.r || 1.7, src: s.src, big: s.big });
  else if (s.kind === 'spear') { sound('spear_stick', .4); dustRing(s.x, s.y, 4, .3); }
  else if (s.kind === 'coin') { if (Math.random() < .4) sound('gold_drop', .25); }
};
DN.shotHit = s => {
  if (s.kind === 'bomb') { s.dead = true; DN.bomb(s.x, s.y, { lvl: s.lvl, mul: s.mul || 1.3, fuse: .3, r: s.r || 1.7, src: s.src }); return; }
  pfx(s.kind === 'coin' ? 'hit-spark' : 'blunt-hit', G.player.x, G.player.y, { r: .5, life: .3 });
  if (s.kind === 'coin') sound('coin_hit', .5);
};
DN.drawShot = s => {
  if (s.kind === 'bomb') {   // 검은 폭탄: 빙글빙글, 심지 불꽃
    sphere(s.x, s.y, s.z, s.big ? .22 : .15, [32, 30, 34], 'gloss');
    const sp = G.time * 14, fz = [s.x + Math.cos(sp) * .08, s.y + Math.sin(sp) * .08, s.z + .14];
    sphere(fz[0], fz[1], fz[2], .05, [255, 220, 110], 'glow');
    if (s.arc) { warnDisc(s.tx, s.ty, s.r || 1.7); ring(s.tx, s.ty, s.r || 1.7, 30, HURT, true); }
  } else if (s.kind === 'spear') {
    const a = [s.x - s.dx * .9, s.y - s.dy * .9, s.z], b = [s.x + s.dx * .25, s.y + s.dy * .25, s.z];
    capsule(a, b, .025, .022, () => [128, 92, 58], 'wood'); taper(b, [b[0] + s.dx * .2, b[1] + s.dy * .2, b[2]], .045, .005, [200, 200, 206], 'blade');
  } else if (s.kind === 'coin') {
    const fl = Math.floor(G.time * 20 + s.t * 50) & 1;
    sphere(s.x, s.y, s.z, .07, fl ? [255, 230, 120] : [210, 160, 50], 'gloss');
  }
  castShadow(s.x, s.y, s.z, .12, 1, .5);
};
DN.galShotLand = s => { if (s.kind === 'bomb') (G.dnBombs = G.dnBombs || []).push({ x: s.x, y: s.y, t: .5, T: .5, r: 1.6, gal: true }); };

/* ---------- 움직임 ---------- */
// 졸개: 둘레를 돌며 깐족대다 칼을 치켜들고(예고) 깡충 뛰어 찌르고 물러나요. 한 번에 둘까지만. 체력이 바닥나면 한 번 도망쳐요
function aiGrunt(e, dt, dx, dy, dist, spd) {
  const p = G.player, Hk = hasteK(e), v = 3.2 * spd * Hk;
  if (e.state === 'chase') {
    e.cd -= dt * Hk;
    if (e.hp < e.maxHp * .35 && !e.fled && e.type !== 'boss') { e.fled = true; e.state = 'flee'; e.t = 1.3; say(e, 'gd_yelp', .6); return; }
    if (e.ring == null) { e.ring = Math.random() * TAU; e.side = Math.random() < .5 ? -1 : 1; }
    const R = 2.1, slot = e.ring + G.time * .45 * e.side, tx = p.x + Math.cos(slot) * R, ty = p.y + Math.sin(slot) * R, d = Math.hypot(tx - e.x, ty - e.y);
    if (d > .25) step(e, Math.atan2(ty - e.y, tx - e.x) + Math.sin(G.time * 7 + e.bob) * .4, Math.min(d, v * dt));
    face(e, Math.atan2(dy, dx), 9, dt);
    if (Math.random() < dt * .25 && dist < 9) say(e, 'gd_yap', .35);
    const busy = G.enemies.filter(o => o !== e && o.dn === 'gobgrunt' && (o.state === 'windup' || o.state === 'lunge')).length;
    if (e.cd <= 0 && dist < 2.9 && busy < 2 && !G.over) { e.state = 'windup'; e.t = .34; say(e, 'gd_yap', .55); }
  } else if (e.state === 'windup') {
    face(e, Math.atan2(dy, dx), 14, dt);
    if (e.t <= 0) { e.state = 'lunge'; e.t = .2; e.dx = Math.cos(e.yaw); e.dy = Math.sin(e.yaw); e.hitPlayer = false; sound('gd_stab', .55); }
  } else if (e.state === 'lunge') {
    step(e, e.yaw, 7.5 * spd * Hk * dt);
    if (!e.hitPlayer && dist < e.r + .7 && p.roll <= 0 && !G.over && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < 1.2) { e.hitPlayer = true; hitP(e, .9, false); sound('hit_stab', .5); }
    if (e.t <= 0) { e.state = 'hop'; e.t = .32; e.cd = 1 + Math.random() * .7; }
  } else if (e.state === 'hop') { step(e, Math.atan2(-dy, -dx), 4 * spd * dt); if (e.t <= 0) e.state = Math.random() < .25 ? 'taunt' : 'chase', e.t = .7; }
  else if (e.state === 'taunt') { face(e, Math.atan2(dy, dx), 8, dt); if (e.t > .6) say(e, 'gd_cackle', .45); if (e.t <= 0) e.state = 'chase'; }
  else if (e.state === 'flee') { step(e, Math.atan2(-dy, -dx) + Math.sin(G.time * 6) * .5, v * 1.15 * dt); face(e, Math.atan2(-dy, -dx), 12, dt); if (e.t <= 0) { e.state = 'chase'; say(e, 'gd_cackle', .5); } }
}
// 폭탄병: 6~8칸을 두고 옆걸음, 폭탄에 불을 붙여(심지 반짝) 내 자리로 던져요. 가끔 손에서 놓쳐 제 발밑에 떨어뜨리고 허둥지둥 달아나요
function aiBomber(e, dt, dx, dy, dist, spd) {
  const p = G.player, Hk = hasteK(e);
  if (e.state === 'chase') {
    e.cd -= dt * Hk; face(e, Math.atan2(dy, dx), 6, dt);
    const want = dist > 8 ? 1 : dist < 5.5 ? -1 : 0, side = Math.sin(G.time * .9 + e.bob) * .8, c = Math.cos(e.yaw), s = Math.sin(e.yaw);
    const mx = (c * want * 2.6 - s * side) * spd * Hk * dt, my = (s * want * 2.6 + c * side) * spd * Hk * dt;
    e.x += mx; e.y += my; e.stride = (e.stride || 0) + Math.hypot(mx, my) * 7.5;
    if (e.cd <= 0 && dist < 11 && !G.over) { e.state = 'light'; e.t = .75; sound('bomb_fuse', .5); say(e, 'gd_cackle', .4); }
  } else if (e.state === 'light') {
    face(e, Math.atan2(dy, dx), 8, dt);
    if (e.t <= 0) {
      if (Math.random() < .08 && e.type !== 'boss') {   // 놓쳤다!
        DN.bomb(e.x + Math.cos(e.yaw) * .4, e.y + Math.sin(e.yaw) * .4, { lvl: e.lvl, mul: 1.3, fuse: 1.1 }); e.state = 'panic'; e.t = 1.4; say(e, 'gd_yelp', .7);
        if (!G.envSaid) { G.envSaid = true; setStatus('폭탄병이 폭탄을 떨어뜨렸어요!', 1.6); } return;
      }
      const lead = .5, tx = p.x + (p.vx || 0) * .05 + (Math.random() - .5) * 1.2, ty = p.y + (p.vy || 0) * .05 + (Math.random() - .5) * 1.2;
      DN.shoot({ arc: true, kind: 'bomb', sx: e.x + Math.cos(e.yaw) * .4, sy: e.y + Math.sin(e.yaw) * .4, tx, ty, x: e.x, y: e.y, life: .55 + Math.min(1, dist / 9) * .35, hgt: 2.2, lvl: e.lvl, mul: 1.3, fuse: .75 + lead * .1, r: 1.7 });
      sound('bomb_throw', .6); e.state = 'throw'; e.t = .45;
    }
  } else if (e.state === 'throw') { if (e.t <= 0) { e.state = 'chase'; e.cd = 2.6 + Math.random() * 1.2; } }
  else if (e.state === 'panic') { const a = Math.atan2(e.y - (G.dnBombs && G.dnBombs.length ? G.dnBombs[G.dnBombs.length - 1].y : p.y), e.x - (G.dnBombs && G.dnBombs.length ? G.dnBombs[G.dnBombs.length - 1].x : p.x)); step(e, a, 4.2 * spd * dt); face(e, a, 12, dt); if (e.t <= 0) { e.state = 'chase'; e.cd = 1.5; } }
}
// 방패병: 문짝 방패로 앞을 막고(앞에서 때리면 막혀요) 천천히 밀고 들어와, 방패를 들이받아(예고 줄) 밀쳐요. 들이받은 뒤엔 방패를 내려 빈틈
function aiShield(e, dt, dx, dy, dist, spd) {
  const p = G.player, Hk = hasteK(e);
  if (e.shieldBroken > 0) e.shieldBroken -= dt;
  if (e.state === 'chase') {
    e.cd -= dt * Hk; face(e, Math.atan2(dy, dx), 2.4 * Hk, dt);
    if (dist > 1.6) step(e, e.yaw, 1.9 * spd * Hk * dt);
    if (e.cd <= 0 && !G.over) {
      if (dist < 1.9) { e.state = 'pokeW'; e.t = .38; }
      else if (dist < 3.6) { e.state = 'bashW'; e.t = .55; say(e, 'gd_yap', .6); sound('shield_up', .5); }
    }
  } else if (e.state === 'pokeW') { face(e, Math.atan2(dy, dx), 6, dt); if (e.t <= 0) { e.state = 'poke'; e.t = .2; e.hitPlayer = false; sound('gd_stab', .5); } }
  else if (e.state === 'poke') {
    if (!e.hitPlayer && dist < e.r + 1.5 && p.roll <= 0 && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < .7) { e.hitPlayer = true; hitP(e, .85, false); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.1; }
  } else if (e.state === 'bashW') { face(e, Math.atan2(dy, dx), 3, dt); if (e.t <= 0) { e.state = 'bash'; e.t = .32; e.hitPlayer = false; sound('shield_bash', .7); } }
  else if (e.state === 'bash') {
    step(e, e.yaw, 9 * spd * dt);
    if (!e.hitPlayer && dist < e.r + .8 && p.roll <= 0 && !G.over && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < 1) { e.hitPlayer = true; hitP(e, 1.2, true, 8); sound('shield_hit', .8); pfx('shield-block', p.x, p.y, { r: .6, life: .35 }); }
    if (e.t <= 0) { e.state = 'rec'; e.t = 1; }
  } else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = 1.6 + Math.random() * .6; } }
}
DN.blocked = e => { sound('shield_block', .6); for (let k = 0; k < 4; k++) G.sparks.push({ x: e.x + Math.cos(e.yaw) * .5, y: e.y + Math.sin(e.yaw) * .5, z: .7, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, vz: 2, t: 0, life: .3, color: [190, 150, 100], small: true }); if (Math.random() < .3) say(e, 'gd_cackle', .5); };
// 북잡이: 뒤에 숨어 북을 두드리면(1.4초) 둘레 고블린이 빨라져요(5초). 다가오면 달아나요 — 먼저 잡으면 좋아요
function aiDrum(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'chase') {
    e.cd -= dt;
    const pals = G.enemies.filter(o => o !== e && isGob(o) && alive(o) && o.awake);
    let tx = e.x, ty = e.y;
    if (pals.length) { tx = pals.reduce((s, o) => s + o.x, 0) / pals.length; ty = pals.reduce((s, o) => s + o.y, 0) / pals.length; const a = Math.atan2(ty - p.y, tx - p.x); tx += Math.cos(a) * 3; ty += Math.sin(a) * 3; }
    else { const a = Math.atan2(-dy, -dx); tx = p.x + Math.cos(a) * 7; ty = p.y + Math.sin(a) * 7; }
    const d = Math.hypot(tx - e.x, ty - e.y); if (d > .4) step(e, Math.atan2(ty - e.y, tx - e.x), Math.min(d, 2.4 * spd * dt));
    face(e, Math.atan2(dy, dx), 5, dt);
    if (dist < 3) { e.state = 'run'; e.t = 1.1; say(e, 'gd_yelp', .5); }
    else if (e.cd <= 0 && !G.over) { e.state = 'drum'; e.t = 1.4; e.beat = 0; }
  } else if (e.state === 'drum') {
    face(e, Math.atan2(dy, dx), 4, dt);
    const b = Math.floor((1.4 - e.t) / .35);
    if (b > (e.beat || 0) - 1 && b < 4 && b >= (e.beat || 0)) { e.beat = b + 1; sound('war_drum', .7); G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 2 + b * 1.6, col: [255, 160, 70], T: .4 }); fsQuake('v', 1.2, .15, 14); }
    if (e.t <= 0) {
      let n = 0;
      for (const o of G.enemies) if (o !== e && isGob(o) && alive(o) && Math.hypot(o.x - e.x, o.y - e.y) < 8.5) { o.hasteT = 5; o.flash = Math.max(o.flash, .08); n++; pfx('charge-up', o.x, o.y, { r: .6, life: .5, follow: o, palette: BOOM_PAL }); }
      if (n) { say(e, 'gd_cackle', .6); if (!G.drumSaid) { G.drumSaid = true; setStatus('북소리에 고블린들이 빨라졌어요! 북잡이부터 잡아요', 2.2); } }
      e.state = 'chase'; e.cd = 4.5 + Math.random();
    }
  } else if (e.state === 'run') { const a = Math.atan2(-dy, -dx) + Math.sin(G.time * 5 + e.bob) * .4; step(e, a, 3.6 * spd * dt); face(e, a, 10, dt); if (e.t <= 0) e.state = 'chase';
    if (dist < e.r + .7 && e.cd2 <= 0 && p.roll <= 0) { e.cd2 = 1.2; hitP(e, .6, false); sound('hit_smash', .4); } e.cd2 = (e.cd2 || 0) - dt; }
}
// 정예 멧돼지 기수: 땅을 긁고(줄 예고) 곧게 돌진 — 벽에 부딪히면 잠깐 어지러워요. 가까우면 엄니로 쳐올리고, 멀면 창을 던져요
function aiBoar(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.state === 'chase') {
    e.cd -= dt; face(e, Math.atan2(dy, dx), 3, dt);
    if (dist > 2.2) step(e, e.yaw, 2.6 * spd * dt); else e.stride = (e.stride || 0) + dt * 2;
    if (e.cd <= 0 && !G.over) {
      const m = (e.moves = (e.moves || 0) + 1) % 3;
      if (dist < 2.8) { e.state = 'goreW'; e.t = .45; sound('boar_snort', .7); }
      else if (m === 2 && dist > 5 && dist < 10) { e.state = 'throwW'; e.t = .6; say(e, 'gd_yap', .6); }
      else { e.state = 'chargeW'; e.t = .85; sound('boar_snort', .9); say(e, 'gd_cackle', .5); }
    }
  } else if (e.state === 'chargeW') {
    face(e, Math.atan2(dy, dx), e.t > .25 ? 6 : 0, dt); e.stride = (e.stride || 0) + dt * 5;
    if (Math.random() < dt * 12) dustRing(e.x - Math.cos(e.yaw) * .6, e.y - Math.sin(e.yaw) * .6, 2, .3);
    if (e.t <= 0) { e.state = 'charge'; e.t = 1.15; e.hitPlayer = false; e.cx0 = e.x; e.cy0 = e.y; sound('boar_charge', .9); }
  } else if (e.state === 'charge') {
    const v = 12.5 * spd * dt, x0 = e.x, y0 = e.y; step(e, e.yaw, v);
    if (Math.random() < dt * 20) dustRing(e.x - Math.cos(e.yaw) * .7, e.y - Math.sin(e.yaw) * .7, 1, .3);
    if (!e.hitPlayer && dist < e.r + .7 && p.roll <= 0 && !G.over) { e.hitPlayer = true; hitP(e, 1.7, true, 10); sound('boar_hit', .9); bossImpact(p.x, p.y, .5, { snd: false, rocks: false, pfx: 'blunt-hit' }); }
    if (blockedBy(e.x + Math.cos(e.yaw) * .9, e.y + Math.sin(e.yaw) * .9) > -.1) { e.state = 'stun'; e.t = 1.2; bossImpact(e.x + Math.cos(e.yaw) * .9, e.y + Math.sin(e.yaw) * .9, .8, { snd: 'boar_wall' }); addGroggy(e, 18); say(e, 'gd_yelp', .7); return; }
    if (e.t <= 0) { e.state = 'skid'; e.t = .45; }
  } else if (e.state === 'skid') { step(e, e.yaw, 4 * spd * dt * (e.t / .45)); if (e.t <= 0) { e.state = 'chase'; e.cd = 1.4 + Math.random() * .6; } }
  else if (e.state === 'stun') { if (Math.random() < dt * 6) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1.8, t0: G.time }); if (e.t <= 0) { e.state = 'chase'; e.cd = 1; } }
  else if (e.state === 'goreW') { face(e, Math.atan2(dy, dx), 5, dt); if (e.t <= 0) { e.state = 'gore'; e.t = .3; e.hitPlayer = false; sound('swish', .7); } }
  else if (e.state === 'gore') {
    if (!e.hitPlayer && dist < 2.4 && p.roll <= 0 && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < 1.2) { e.hitPlayer = true; hitP(e, 1.3, true, 7); sound('boar_hit', .7); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2; }
  } else if (e.state === 'throwW') { face(e, Math.atan2(dy, dx), 6, dt); if (e.t <= 0) { e.state = 'throw'; e.t = .35;
      const a = Math.atan2(dy, dx); DN.shoot({ x: e.x + Math.cos(a) * .6, y: e.y + Math.sin(a) * .6, z: 1.5, dx: Math.cos(a), dy: Math.sin(a), v: 13, life: .9, lvl: e.lvl, kind: 'spear', mul: 1.1 }); sound('sk_throw', .7); } }
  else if (e.state === 'throw') { if (e.t <= 0) { e.state = 'chase'; e.cd = 1.5; } }
}
const ai0 = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (e.dn === 'gobking') return DN.aiKing(e, dt, dx, dy, dist, spd);
  if (!e.dn.startsWith('gob')) return ai0(e, dt, dx, dy, dist, spd);
  if (e.hasteT > 0) { e.hasteT -= dt; if (Math.random() < dt * 8) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -Math.cos(e.yaw) * 2, vy: -Math.sin(e.yaw) * 2, vz: .4, t: 0, life: .3, color: [255, 170, 80], small: true }); e.t -= dt * .35; }
  if (e.dn === 'gobkeg') return;
  if (e.dn === 'gobboar') return aiBoar(e, dt, dx, dy, dist, spd);
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.dn === 'gobbomber') aiBomber(e, dt, dx, dy, dist, spd);
  else if (e.dn === 'gobshield') aiShield(e, dt, dx, dy, dist, spd);
  else if (e.dn === 'gobdrum') aiDrum(e, dt, dx, dy, dist, spd);
  else aiGrunt(e, dt, dx, dy, dist, spd);
};
// 죽을 때: 고블린은 꽥 하고 금화를 흘리기도, 화약통은 펑
const de0 = DN.death;
DN.death = e => {
  if (!e.dn || !e.dn.startsWith('gob')) return de0(e);
  if (e.dn === 'gobkeg') { e.lit = true; sound('bomb_fuse', .7); (G.dnBooms = G.dnBooms || []).push({ x: e.x, y: e.y, t: .32, r: 2.3, lvl: e.lvl, mul: 1.7, big: true, keg: e }); return; }
  sound(e.dn === 'gobboar' ? 'boar_die' : 'gd_die', e.type === 'elite' ? 1 : .65);
  if (!e.noLoot && Math.random() < .35) for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, v = 2 + Math.random() * 2; G.sparks.push({ x: e.x, y: e.y, z: .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 2, t: 0, life: .55, color: [255, 214, 80], small: true }); }
};
const tk0 = DN.tick;
DN.tick = dt => { tk0(dt); bombsTick(dt); if (DN.cartsTick) DN.cartsTick(dt); };
const rs0 = DN.reset;
DN.reset = () => { rs0(); G.dnBombs = []; G.dnBooms = []; G.dnCarts = []; if (G.enemies && !window.GALLERY) G.enemies = G.enemies.filter(e => !e.gobWave); };

/* ---------- 매 프레임 그림: 땅의 폭탄·예고 ---------- */
const dw0 = DN.drawWorld;
DN.drawWorld = () => {
  dw0();
  const tick = Math.floor(G.time * 12);
  if (G.dnBombs) for (const b of G.dnBombs) {   // 폭탄: 검은 공, 타들어가는 심지, 줄어드는 빨간 고리
    const k = 1 - b.t / b.T, sw = 1 + Math.sin(G.time * (10 + k * 30)) * .08 * k;
    sphere(b.x, b.y, .15 * sw, (b.big ? .22 : .16) * sw, k > .7 && Math.floor(G.time * 20) & 1 ? [255, 120, 90] : [32, 30, 34], 'gloss');
    sphere(b.x + .04, b.y - .04, .32 - k * .1, .05, [255, 230, 120], 'glow');
    warnDisc(b.x, b.y, b.r, k); ring(b.x, b.y, b.r, 34, k > .75 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true); ring(b.x, b.y, b.r * (1 - k * .9), 26, rgb(255, 160, 80), true);
    castShadow(b.x, b.y, .15, .18, 1, .4);
  }
  for (const e of G.enemies) {
    if (!e.dn || !e.dn.startsWith('gob')) continue;
    if (e.dn === 'gobkeg' && e.state === 'dead' && !e.boomed) { warnDisc(e.x, e.y, 2.3, .9); ring(e.x, e.y, 2.3, 34, Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true); }
    if (!alive(e)) continue;
    if (e.dn === 'gobgrunt' && e.state === 'windup') lineMark(e.x, e.y, e.yaw, 2.4, .18, HURT, tick);
    else if (e.dn === 'gobshield' && e.state === 'bashW') lineMark(e.x, e.y, e.yaw, 3.4, .55, HURT, tick);
    else if (e.dn === 'gobshield' && e.state === 'pokeW') lineMark(e.x, e.y, e.yaw, 2, .12, HURT, tick);
    else if (e.dn === 'gobboar' && e.state === 'chargeW') { lineMark(e.x, e.y, e.yaw, 13, .7, HURT, tick); }
    else if (e.dn === 'gobboar' && e.state === 'goreW') { for (const s of [-.6, 0, .6]) lineMark(e.x, e.y, e.yaw + s, 2.4, .1, HURT, tick); }
    else if (e.dn === 'gobboar' && e.state === 'throwW') { const p = G.player; lineMark(e.x, e.y, Math.atan2(p.y - e.y, p.x - e.x), Math.min(11, Math.hypot(p.x - e.x, p.y - e.y) + 1), .08, rgb(255, 200, 150), tick); }
    if (e.hasteT > 0 && Math.floor(G.time * 8 + e.bob) % 3 === 0) { const q = project(e.x, e.y, 1.6 * 1.3); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, (q.sy | 0) - 1], [(q.sx | 0) + 2, q.sy | 0]], rgb(255, 170, 70)); }
  }
  if (DN.drawKingWorld) DN.drawKingWorld();
};

/* ---------- 무리 채우기 (populate 끝에서): 졸개를 더 붙이고, 빈터 곳곳에 화약통 ---------- */
const pp0 = DN.populated;
DN.populated = Z => {
  if (!Z || MAP.den !== 'goblin') return pp0(Z);
  const R = Math.random, L = Math.min(LV_CAP, areaLevel(MAP.zone)), room = MAP.bossGate ? MAP.bossGate.room : null;
  const inRoom = (x, y) => room && Math.hypot(x - room.x, y - room.y) < room.r + 2;
  // 무리마다 졸개 하나 둘 더 (떼로 몰려다녀요)
  const leaders = G.enemies.filter(e => e.dn && e.dn !== 'gobkeg' && e.type !== 'boss' && e.type !== 'elite' && !inRoom(e.x, e.y));
  const seen = [];
  for (const e of leaders) {
    if (seen.some(s => Math.hypot(s.x - e.x, s.y - e.y) < 4)) continue; seen.push(e);
    const n = R() < .6 ? 1 : 0;
    for (let k = 0, made = 0; k < 20 && made < n; k++) { const x = e.x + (R() - .5) * 3, y = e.y + (R() - .5) * 3; if (canStand(x, y, .6)) { spawnEnemy('gobgrunt', x, y, L); made++; } }
  }
  for (const c of MAP.clearings) {
    if (c.main === 0 || inRoom(c.x, c.y) || R() > .55) continue;
    const n = 1 + (R() < .35 ? 1 : 0);
    for (let k = 0, made = 0; k < 30 && made < n; k++) {
      const a = R() * TAU, d = c.r * (.55 + R() * .35), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (!canStand(x, y, .8) || MAP.lanterns.some(l => Math.hypot(l.x - x, l.y - y) < 5) || MAP.exits.some(q => Math.hypot(q.x - x, q.y - y) < 4)) continue;
      spawnEnemy('gobkeg', x, y, L); made++;
    }
  }
};
DN.aiGrunt = aiGrunt; DN.aiBomber = aiBomber; DN.aiShield = aiShield; DN.aiDrum = aiDrum; DN.BOOM_PAL = BOOM_PAL; DN.isGob = isGob;
})();

/* ======================================================================================================
   보스 고블린 왕 짤그락: 금화 더미에 숨어 땅굴로 부하를 보내다, 가끔 튀어나와 홀을 휘둘러요
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, GOLD = DN.GOLD, gobPlan = DN.gobPlan, gobBody = DN.gobBody, held = DN.gobHeld, hitP = DN.gobHit;
const KA = { laugh: 1.5, slamW: .72, slam: .38, bombW: .6, bomb: .35, coinW: .62, coin: .3, hornW: 1.05, spinW: .55, spin: 1.8, dizzy: 1.1, dive: .75, rec: .55, riseW: .95, peek: 1.5 };
DN.KA = KA;
const face = (e, a, r, dt) => { e.yaw += clamp(angDiff(a, e.yaw), -r * dt, r * dt); };
function step(e, a, v) { e.x += Math.cos(a) * v; e.y += Math.sin(a) * v; e.stride = (e.stride || 0) + v * 6; }
function goldPop(x, y, z, n, v = 3) {
  for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = v * (.4 + Math.random() * .8); G.sparks.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 2.5 + Math.random() * 4, t: 0, life: .5 + Math.random() * .5, color: Math.random() < .4 ? [255, 240, 170] : [236, 186, 60], small: Math.random() < .5 }); }
}
DN.goldPop = goldPop;
const pileZ = e => { const P = gobPlan(); if (!P) return 0; const d = Math.hypot(e.x - P.pile.x, e.y - P.pile.y); return d < P.pile.r ? .95 * Math.sqrt(1 - (d / P.pile.r) ** 2) * .9 : 0; };
const waveLeft = () => G.enemies.filter(o => o.gobWave && o.state !== 'dead').length;

// 부하: 땅굴 구멍에서 하나씩 기어 나와요 (구멍이 없으면 왕 둘레에서)
function climbOut(e, type, at, delay) { (e.wq = e.wq || []).push({ type, x: at.x, y: at.y, t: delay }); }
function spawnQ(e, dt) {
  if (!e.wq || !e.wq.length) return;
  for (const q of e.wq) {
    q.t -= dt; if (q.t > 0) continue; q.done = true;
    let x = q.x, y = q.y; for (let k = 0; k < 8 && !canStand(x, y, .5); k++) { x = q.x + (Math.random() - .5) * 1.6; y = q.y + (Math.random() - .5) * 1.6; }
    spawnEnemy(q.type, x, y, Math.max(1, e.lvl - 1)); const s = G.enemies[G.enemies.length - 1];
    Object.assign(s, { awake: true, state: 'spawn', t: .8, T: .8, climb: true, gobWave: true, noLoot: true, xpK: .35, cd: .8 + Math.random() * .8, yaw: Math.atan2(G.player.y - y, G.player.x - x) });
    dustRing(x, y, 6, .5); rocks(x, y, 2, { spread: TAU, v: 1.5, vz: 3 }); sound(q.type === 'elite' ? 'boar_snort' : 'gd_yap', .55);
  }
  e.wq = e.wq.filter(q => !q.done);
}
function sendWave(e) {
  const n = e.waveN = (e.waveN || 0) + 1, P = gobPlan();
  const L = n === 1 ? ['gobgrunt', 'gobgrunt', 'gobgrunt', 'gobbomber'] : n % 2 === 0 ? ['gobgrunt', 'gobgrunt', 'gobgrunt', 'gobshield', 'gobdrum'] : ['gobgrunt', 'gobgrunt', 'gobshield', 'gobbomber', 'gobbomber', 'gobdrum'];
  if (e.raged) { L.push('gobgrunt', 'gobgrunt'); if (!e.boarSent) { e.boarSent = true; L.push('elite'); } }
  const H = P && P.holes.length ? P.holes.slice().sort((a, b) => Math.hypot(a.x - G.player.x, a.y - G.player.y) - Math.hypot(b.x - G.player.x, b.y - G.player.y)) : null;
  L.forEach((t, i) => {
    const at = H ? H[i % H.length] : { x: e.x + Math.cos(i * 2.1) * 3.5, y: e.y + Math.sin(i * 2.1) * 3.5 };
    climbOut(e, t, at, .5 + i * .32 + (H ? Math.floor(i / H.length) * .4 : 0));
  });
  if (n === 1 || e.raged && e.boarSent && !e.boarSaid) { if (e.raged) e.boarSaid = true; setStatus(n === 1 ? '짤그락이 금화 더미 속에 숨었어요! 땅굴에서 부하들이 기어 나와요' : '멧돼지 기수까지 나왔어요!', 2.4); }
}
function hornCall(e) {   // 뿔나팔: 졸개 셋이 곧바로
  const P = gobPlan(), H = P && P.holes.length ? P.holes : null;
  for (let i = 0; i < 3; i++) climbOut(e, 'gobgrunt', H ? H[(i + (e.waveN || 0)) % H.length] : { x: e.x + Math.cos(i * 2.1) * 3.5, y: e.y + Math.sin(i * 2.1) * 3.5 }, .35 + i * .3);
}

DN.aiKing = (e, dt, dx, dy, dist, spd) => {
  const p = G.player, P = gobPlan(), half = e.raged;
  if (e._kw !== e.wokeAt) { e._kw = e.wokeAt; e.state = 'laugh'; e.t = KA.laugh; e.waveN = 0; e.wq = []; e.cd = 1; e.hpMark = e.hp; e.boarSent = e.boarSaid = false; e.moves = 0; sound('gd_cackle', 1); }
  spawnQ(e, dt);
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .6; } return; }
  const out = () => { e.state = 'chase'; e.cd = .9; e.outT = half ? 12 : 10; e.hpMark = e.hp; };
  if (e.state === 'laugh') {   // 배를 잡고 낄낄 — 그다음 금화 더미로 풍덩
    face(e, Math.atan2(dy, dx), 3, dt);
    if (e.t <= 0) { if (P) { e.state = 'dive'; e.t = KA.dive; e.dx0 = e.x; e.dy0 = e.y; sound('swish', .6); } else out(); }
  } else if (e.state === 'chase') {
    e.cd -= dt; e.outT = (e.outT == null ? 10 : e.outT) - dt;
    face(e, Math.atan2(dy, dx), 3.2, dt);
    if (dist > 2.4) step(e, e.yaw, 2.3 * spd * dt);
    if (P && (e.hp < e.hpMark - e.maxHp * .2 || e.outT <= 0)) { e.state = 'flee'; e.t = 3.2; bossVoice(e, 'grunt'); sound('gd_yelp', 1); return; }
    if (e.cd <= 0 && !G.over) {
      const m = (e.moves = (e.moves || 0) + 1) % 5, kids = G.enemies.filter(o => DN.isGob(o) && o.type !== 'boss' && alive(o)).length;
      if (dist < 3.4 && m !== 2) { e.state = 'slamW'; e.t = KA.slamW; bossVoice(e, 'grunt'); sound('king_bell', .7); }
      else if (m === 3 && kids < 4) { e.state = 'hornW'; e.t = KA.hornW; e.blown = false; }
      else if (m === 4 && half) { e.state = 'spinW'; e.t = KA.spinW; bossVoice(e, 'roar', .9); }
      else if (m === 2 || m === 4) { e.state = 'coinW'; e.t = KA.coinW; sound('gold_shake', .6); }
      else { e.state = 'bombW'; e.t = KA.bombW; sound('bomb_fuse', .7); sound('gd_cackle', .7); }
    }
  } else if (e.state === 'slamW') {   // 방울 홀을 머리 위로 — 앞에 빨간 원
    face(e, Math.atan2(dy, dx), 2.5, dt);
    if (e.t <= 0) {
      e.state = 'slam'; e.t = KA.slam;
      const cx = e.x + Math.cos(e.yaw) * 1.7, cy = e.y + Math.sin(e.yaw) * 1.7;
      if (Math.hypot(p.x - cx, p.y - cy) < 2.4 && p.roll <= 0 && !G.over) hitP(e, 1.8, true, 8);
      bossImpact(cx, cy, 1.6, { snd: 'king_slam' }); goldPop(cx, cy, .3, 10, 3); sound('king_bell', 1);
    }
  } else if (e.state === 'slam') { if (e.t <= 0) { e.state = 'rec'; e.t = KA.rec + .1; } }
  else if (e.state === 'bombW') {   // 폭탄 셋(격노하면 다섯)에 한꺼번에 불을 붙여 휙
    face(e, Math.atan2(dy, dx), 3, dt);
    if (e.t <= 0) {
      const n = half ? 5 : 3;
      for (let k = 0; k < n; k++) { const a = Math.random() * TAU, r = k ? 1.8 + Math.random() * 1.6 : 0, tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r;
        DN.shoot({ arc: true, kind: 'bomb', sx: e.x + Math.cos(e.yaw) * .8, sy: e.y + Math.sin(e.yaw) * .8, tx, ty, x: e.x, y: e.y, life: .7 + k * .1, hgt: 3, lvl: e.lvl, mul: 1.5, fuse: .6, r: 1.8, src: 'boss', big: k === 0 }); }
      sound('bomb_throw', 1); e.state = 'bomb'; e.t = KA.bomb;
    }
  } else if (e.state === 'bomb') { if (e.t <= 0) { e.state = 'rec'; e.t = KA.rec; } }
  else if (e.state === 'coinW') {   // 자루에 손을 넣어 금화를 한 움큼 — 부채꼴로 뿌려요
    face(e, Math.atan2(dy, dx), 3, dt);
    if (e.t <= 0) {
      const n = half ? 13 : 9, a0 = Math.atan2(dy, dx);
      for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * (1.5 / (n - 1)) + (Math.random() - .5) * .05;
        DN.shoot({ x: e.x + Math.cos(a) * 1, y: e.y + Math.sin(a) * 1, z: 1.3, dx: Math.cos(a), dy: Math.sin(a), v: 10 + (k & 1) * 1.5, life: 1.2, lvl: e.lvl, kind: 'coin', mul: .5, src: 'boss' }); }
      sound('coin_fling', 1); fsKick(a0 + Math.PI, 1.5); e.state = 'coin'; e.t = KA.coin;
    }
  } else if (e.state === 'coin') { if (e.t <= 0) { e.state = 'rec'; e.t = KA.rec; } }
  else if (e.state === 'hornW') {   // 뿔나팔 — 땅굴에서 졸개 셋
    face(e, Math.atan2(dy, dx), 2, dt);
    if (!e.blown && e.t < KA.hornW - .35) { e.blown = true; sound('horn_blow', 1); fsQuake('v', 2.5, .6, 10); G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 5, col: [255, 210, 120], T: .7 }); hornCall(e); }
    if (e.t <= 0) { e.state = 'rec'; e.t = KA.rec; }
  } else if (e.state === 'spinW') { face(e, Math.atan2(dy, dx), 4, dt); if (e.t <= 0) { e.state = 'spin'; e.t = KA.spin; e.spinHit = 0; e.spinSnd = 0; } }
  else if (e.state === 'spin') {   // 홀을 쭉 뻗고 팽이처럼 — 금화가 사방으로
    e.yaw += 15 * dt; step(e, Math.atan2(dy, dx), 2.9 * spd * dt);
    e.spinHit -= dt; e.spinSnd -= dt;
    if (e.spinSnd <= 0) { e.spinSnd = .3; sound('boss_whirl', .7); sound('king_bell', .4); }
    if (Math.random() < dt * 14) goldPop(e.x, e.y, 1.2, 1, 5);
    if (e.spinHit <= 0 && dist < 2.8 && p.roll <= 0 && !G.over) { e.spinHit = .45; hitP(e, 1.1, false, 5); }
    if (e.t <= 0) { e.state = 'dizzy'; e.t = KA.dizzy; sound('gd_yelp', .8); }
  } else if (e.state === 'dizzy') { if (Math.random() < dt * 5) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 2.6, t0: G.time }); if (e.t <= 0) { e.state = 'chase'; e.cd = .8; } }
  else if (e.state === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = half ? .75 : 1.1; } }
  else if (e.state === 'flee') {   // 금화를 흘리며 더미로 뒤뚱뒤뚱
    const a = Math.atan2(P.pile.y - e.y, P.pile.x - e.x), d = Math.hypot(P.pile.x - e.x, P.pile.y - e.y);
    step(e, a, Math.min(d, 5.2 * spd * dt)); face(e, a, 10, dt);
    if (Math.random() < dt * 6) { goldPop(e.x, e.y, 1, 2, 1.5); if (Math.random() < .5) sound('gold_drop', .35); }
    if (d < .5 || e.t <= 0) { e.state = 'dive'; e.t = KA.dive; e.dx0 = e.x; e.dy0 = e.y; sound('gd_cackle', 1); }
  } else if (e.state === 'dive') {   // 폴짝 — 금화 더미로 풍덩
    const u = clamp(1 - e.t / KA.dive, 0, 1); e.x = lerp(e.dx0, P.pile.x, u); e.y = lerp(e.dy0, P.pile.y, u);
    if (e.t <= 0) {
      e.state = 'under'; e.sub = 'hide'; e.hideT = 0; e.peekCd = 2.6; e.x = P.pile.x; e.y = P.pile.y;
      sound('king_dive', 1); goldPop(e.x, e.y, .8, 26, 4.5); pfx('dirt-explosion', e.x, e.y, { r: 1.2, life: .6, palette: ['#3a2408', '#7a5214', '#c08a24', '#ecc050', '#fff0b0'] });
      bossImpact(e.x, e.y, .9, { snd: false, rocks: false, pfx: false }); sendWave(e);
    }
  } else if (e.state === 'under') {
    e.hideT += dt;
    if (e.sub === 'hide') {
      e.peekCd -= dt;
      if (e.peekCd <= 0 && e.hideT > 2) { const a = Math.atan2(p.y - P.pile.y, p.x - P.pile.x) + (Math.random() - .5) * 2; e.sub = 'peek'; e.t = KA.peek; e.thrown = false;
        e.x = P.pile.x + Math.cos(a) * 1.2; e.y = P.pile.y + Math.sin(a) * 1.2; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); sound('gold_shake', .6); goldPop(e.x, e.y, .7, 6, 2); }
      if ((waveLeft() === 0 && !(e.wq && e.wq.length) && e.hideT > 2.5) || e.hideT > 16) { e.sub = 'riseW'; e.t = KA.riseW; e.x = P.pile.x; e.y = P.pile.y; sound('gold_shake', .9); bossVoice(e, 'grunt', 1); }
    } else if (e.sub === 'peek') {   // 머리만 쏙 — 폭탄 하나(격노하면 셋) 던지고 쏙
      face(e, Math.atan2(dy, dx), 6, dt);
      if (!e.thrown && e.t < KA.peek - .6) { e.thrown = true; sound('gd_cackle', .8); sound('bomb_throw', .8);
        for (let k = 0; k < (half ? 3 : 1); k++) { const a = Math.random() * TAU, r = k ? 1.6 + Math.random() : 0;
          DN.shoot({ arc: true, kind: 'bomb', sx: e.x, sy: e.y, tx: p.x + Math.cos(a) * r, ty: p.y + Math.sin(a) * r, x: e.x, y: e.y, life: .8 + k * .12, hgt: 3, lvl: e.lvl, mul: 1.4, fuse: .6, r: 1.7, src: 'boss' }); } }
      if (e.t <= 0) { e.sub = 'hide'; e.peekCd = half ? 2.4 : 3.4; goldPop(e.x, e.y, .6, 5, 2); }
    } else if (e.sub === 'riseW') {   // 더미가 들썩들썩 — 둘레 빨간 원
      if (Math.random() < dt * 20) goldPop(e.x + (Math.random() - .5) * 2.4, e.y + (Math.random() - .5) * 2.4, .7, 1, 1.5);
      if (e.t <= 0) {
        out(); e.riseAt = G.time; face(e, Math.atan2(dy, dx), 99, 1);
        if (dist < 2.9 && p.roll <= 0 && !G.over) hitP(e, 1.6, true, 9);
        bossImpact(e.x, e.y, 1.6, { snd: 'king_rise' }); goldPop(e.x, e.y, 1, 34, 5.5); bossVoice(e, 'roar', 1);
        for (let k = 0; k < 2; k++) G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 2 + k * 1.2, col: [255, 214, 90], T: .4 + k * .15, slam: true });
      }
    }
  }
};

/* ---------- 대표기 '광차 돌진': 땅굴에서 금화 실은 광차가 방을 가로질러요 ---------- */
const sg0 = DN.sig;
DN.sig = (e, id, a) => {
  if (id !== 'gobking') return sg0(e, id, a);
  if (e.state === 'under' && !e.raged) return false;
  const P = gobPlan(), p = G.player, n = e.raged ? 5 : 3, c = P ? P.room : { x: e.x, y: e.y, r: 12 }, R = c.r - .6;
  G.dnCarts = G.dnCarts || [];
  for (let k = 0; k < n; k++) {
    const a1 = (k ? Math.random() * TAU : a + Math.PI / 2 + (Math.random() - .5)), off = k ? (Math.random() - .5) * 5 : 0;
    const qx = p.x + Math.cos(a1 + Math.PI / 2) * off - c.x, qy = p.y + Math.sin(a1 + Math.PI / 2) * off - c.y, dx = Math.cos(a1), dy = Math.sin(a1);
    const b = qx * dx + qy * dy, disc = b * b - (qx * qx + qy * qy - R * R); if (disc < 0) continue;
    const t0 = -b - Math.sqrt(disc), t1 = -b + Math.sqrt(disc);
    G.dnCarts.push({ x0: c.x + qx + dx * t0, y0: c.y + qy + dy * t0, a: a1, len: t1 - t0, s: 0, t: 0, T: 1.15 + k * .45, st: 'warn', v: 15, lvl: e.lvl, x: c.x + qx + dx * t0, y: c.y + qy + dy * t0, seed: Math.random() * 99 });
  }
  return true;
};
DN.cartsTick = dt => {
  const L = G.dnCarts; if (!L || !L.length) return;
  const p = G.player;
  for (const c of L) {
    c.t += dt;
    if (c.st === 'warn') { if (c.t >= c.T) { c.st = 'roll'; sound('cart_roll', .9); dustRing(c.x0, c.y0, 6, .6); } continue; }
    c.s += c.v * dt; c.x = c.x0 + Math.cos(c.a) * c.s; c.y = c.y0 + Math.sin(c.a) * c.s;
    if (Math.random() < dt * 30) G.sparks.push({ x: c.x - Math.cos(c.a) * .6, y: c.y - Math.sin(c.a) * .6, z: .1, vx: -Math.cos(c.a) * 2 + (Math.random() - .5) * 2, vy: -Math.sin(c.a) * 2 + (Math.random() - .5) * 2, vz: 1.5, t: 0, life: .25, color: [255, 220, 140], small: true });
    if (!c.hit && p.roll <= 0 && !G.over && Math.hypot(p.x - c.x, p.y - c.y) < 1.05) {
      c.hit = true; const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(c.lvl) * 2, c.x, c.y, c.lvl, true, 'boss'); G.atkE = was;
      if (!(p.steadyT > 0)) { const s = Math.sign((p.x - c.x) * -Math.sin(c.a) + (p.y - c.y) * Math.cos(c.a)) || 1; p.vx += (Math.cos(c.a) * 6 - Math.sin(c.a) * 7 * s); p.vy += (Math.sin(c.a) * 6 + Math.cos(c.a) * 7 * s); }
      bossImpact(p.x, p.y, .9, { snd: 'cart_crash', rocks: false, pfx: 'blunt-hit' }); goldPop(c.x, c.y, .8, 8, 3);
    }
    for (const o of G.enemies) if (alive(o) && !o.net && o.type !== 'boss' && !o._cartHit && Math.hypot(o.x - c.x, o.y - c.y) < .9 + (o.r || .5) * .5) {
      o._cartHit = c.seed; envHit(o, o.type === 'elite' ? .2 : .6, [255, 200, 100], '광차에 고블린이 치였어요!');
      if (alive(o)) { const s = Math.sign((o.x - c.x) * -Math.sin(c.a) + (o.y - c.y) * Math.cos(c.a)) || 1; o.vx += -Math.sin(c.a) * 8 * s + Math.cos(c.a) * 4; o.vy += Math.cos(c.a) * 8 * s + Math.sin(c.a) * 4; fling(o); }
    }
    if (c.s >= c.len) { c.dead = true; sound('cart_crash', .9); pfx('dirt-explosion', c.x, c.y, { r: .9, life: .5 }); rocks(c.x, c.y, 4, { spread: TAU, v: 3, vz: 4 }); goldPop(c.x, c.y, .8, 14, 3.5); G.shake = Math.max(G.shake, .15); }
  }
  G.dnCarts = L.filter(c => !c.dead);
  for (const o of G.enemies) if (o._cartHit && !L.some(c => c.seed === o._cartHit && !c.dead)) o._cartHit = 0;
};
function drawCart(c) {
  const ca = Math.cos(c.a), sa = Math.sin(c.a), x = c.x, y = c.y, jig = Math.sin(c.s * 9) * .03;
  obb([x, y, .5 + jig], [ca * .62, sa * .62, 0], [-sa * .42, ca * .42, 0], [0, 0, .26], [112, 78, 48], 'wood');
  for (const s of [-1, 1]) obb([x - sa * .42 * s, y + ca * .42 * s, .52 + jig], [ca * .64, sa * .64, 0], [-sa * .03, ca * .03, 0], [0, 0, .28], [86, 82, 84], 'plate');   // 쇠테
  for (const f of [-1, 1]) for (const s of [-1, 1]) sphere(x + ca * .4 * f - sa * .44 * s, y + sa * .4 * f + ca * .44 * s, .17, .17, [44, 40, 42], 'plate');
  sphere(x, y, .78 + jig, .36, GOLD[1], 'rough');
  for (let k = 0; k < 7; k++) { const a = hash(c.seed, k) * TAU, r = .28 * hash(k, c.seed); sphere(x + Math.cos(a) * r, y + Math.sin(a) * r, .95 + jig + hash(k, 3) * .12, .07, GOLD[k & 1 ? 2 : 3], 'gloss'); }
  castShadow(x, y, .5, .7, 1, .4);
}
const PEEK_UP = s => s === 'peek' ? 1 : 0;
DN.drawKingWorld = () => {
  const tick = Math.floor(G.time * 12);
  if (G.dnCarts) for (const c of G.dnCarts) {
    if (c.st === 'warn') { const blink = c.T - c.t < .35 && Math.floor(G.time * 18) & 1; lineMark(c.x0, c.y0, c.a, c.len, .85, blink ? rgb(255, 236, 220) : HURT, tick); }
    else drawCart(c);
  }
  for (const e of G.enemies) {
    if (e.dn !== 'gobking' || e.state === 'dead') continue;
    if (e.state === 'slamW') { warnDisc(e.x + Math.cos(e.yaw) * 1.7, e.y + Math.sin(e.yaw) * 1.7, 2.4, e.t < .25 ? 1 : .4); ring(e.x + Math.cos(e.yaw) * 1.7, e.y + Math.sin(e.yaw) * 1.7, 2.4, 36, e.t < .25 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true); }
    else if (e.state === 'spin' || e.state === 'spinW') { warnDisc(e.x, e.y, 2.8, e.state === 'spin' ? 1 : .4); ring(e.x, e.y, 2.8, 40, HURT, true); }
    else if (e.state === 'under' && e.sub === 'riseW') { warnDisc(e.x, e.y, 2.9, e.t < .3 ? 1 : .4); ring(e.x, e.y, 2.9, 40, e.t < .3 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true); }
    else if (e.state === 'under' && e.sub === 'hide' && Math.floor(G.time * 3) % 4 === 0) { const q = project(e.x, e.y, .95); drawDots([[q.sx | 0, (q.sy | 0) - 1], [(q.sx | 0) - 1, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0], [q.sx | 0, (q.sy | 0) + 1]], rgb(255, 250, 220)); }   // 더미 속 왕관 반짝
  }
};

/* ---------- 그리기 ---------- */
function kingPose(e) {
  const s = e.state, sub = e.sub, u = e.t, sw = Math.sin(e.stride || 0) * .07;
  const T = { lean: .05, crouch: .1, hR: [.25, .32, .48], hL: [.22, -.32, .45], head: 0, look: 0, mouth: .25, tw: 0, legW: .04, snap: 10 };
  if (s === 'chase') { T.hR = [.22 - sw, .34, .48]; T.hL = [.2 + sw, -.34, .44]; T.tw = Math.sin(e.stride || 0) * .18; }
  else if (s === 'laugh') { const b = Math.sin(G.time * 24) * .04; T.lean = -.28; T.hL = [.42, -.14, .4 + b]; T.hR = [.12, .4, .95 + b]; T.mouth = 1; T.head = -.45; T.snap = 14; }
  else if (s === 'slamW') { T.hR = [-.06, .12, 1.22]; T.hL = [-.03, -.06, 1.18]; T.lean = -.22; T.crouch = .15; T.mouth = .8; T.head = -.25; T.snap = 12; }
  else if (s === 'slam') { T.hR = [.66, .1, .3]; T.hL = [.6, -.05, .32]; T.lean = .55; T.crouch = .55; T.snap = 32; T.mouth = 1; }
  else if (s === 'bombW') { T.hR = [-.28, .36, .66]; T.hL = [.25, -.3, .5]; T.lean = -.12; T.head = -.15; T.mouth = .6; T.tw = .35; }
  else if (s === 'bomb') { T.hR = [.56, .14, 1]; T.hL = [-.12, -.36, .42]; T.lean = .38; T.tw = -.3; T.snap = 30; }
  else if (s === 'coinW') { T.hR = [-.18, .22, .95]; T.hL = [.28, -.3, .5]; T.lean = -.08; T.tw = .4; T.mouth = .5; }
  else if (s === 'coin') { T.hR = [.5, -.32, .62]; T.hL = [-.1, -.38, .5]; T.lean = .32; T.tw = -.55; T.snap = 26; }
  else if (s === 'hornW') { T.hL = [.3, -.04, .68]; T.hR = [.18, .38, .55]; T.lean = -.32; T.head = -.38; T.mouth = .4; }
  else if (s === 'spinW' || s === 'spin') { T.hR = [.05, .62, .62]; T.hL = [.05, -.62, .62]; T.crouch = .3; T.lean = .05; T.mouth = 1; T.snap = 18; }
  else if (s === 'dizzy') { T.crouch = .55; T.head = .35; T.look = Math.sin(G.time * 9) * .7; T.hR = [.2, .4, .3]; T.hL = [.2, -.4, .3]; T.mouth = .6; T.lean = .15 + Math.sin(G.time * 5) * .1; }
  else if (s === 'flee') { T.hR = [.05, .38, .95]; T.hL = [.05, -.38, .95]; T.mouth = 1; T.look = Math.sin(G.time * 10) * .9; T.lean = .3; }
  else if (s === 'dive') { T.hR = [.15, .3, 1.15]; T.hL = [.15, -.3, 1.15]; T.lean = .45; T.head = .25; T.snap = 18; }
  else if (s === 'under') { T.hR = sub === 'peek' && u < KA.peek - .5 && u > KA.peek - .8 ? [.5, .12, 1] : [.1, .4, .95]; T.hL = [.3, -.25, .7]; T.mouth = .8; T.look = sub === 'peek' ? Math.sin(G.time * 5) * .5 : 0; }
  else if (s === 'groggy') { T.crouch = 1; T.head = .55; T.hR = [.3, .42, .12]; T.hL = [.3, -.42, .12]; T.lean = .2; T.mouth = .7; }
  else if (s === 'dead') { T.crouch = 1; T.lean = -.55; T.head = -.55; T.hR = [-.2, .6, .55]; T.hL = [-.2, -.6, .55]; T.snap = 20; T.mouth = 1; }
  else if (s === 'rec') { T.lean = .15; T.crouch = .2; }
  return T;
}
function poseK(e, T) { const t = G.time, dt = clamp(t - (e._gT == null ? t : e._gT), 0, .1); e._gT = t; return bossEase(e, T, dt); }
const PATCH = [[140, 36, 60], [92, 48, 104], [176, 136, 50], [110, 78, 48], [66, 92, 58], [140, 36, 60]];
const FUR = [[112, 98, 86], [84, 74, 66]], SILVER = [196, 200, 210], COPPER = [176, 112, 66], SACK = [176, 150, 108], ROPE = [96, 70, 44], HORN = [232, 216, 180];
DN.drawKing = e => {
  const fl = e.flash > 0, col = c => fl ? FLASH : c, s = e.state;
  const S = poseK(e, kingPose(e));
  let z = pileZ(e);
  if (s === 'dive') { const u = clamp(1 - e.t / KA.dive, 0, 1); z += Math.sin(u * Math.PI) * 1.3 - u * u * 2; }
  else if (s === 'under') {
    if (e.sub === 'hide') return;
    if (e.sub === 'riseW') { if (Math.floor(G.time * 10) & 1) { const q = project(e.x, e.y, 1.05); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]], rgb(255, 240, 180)); } return; }
    const u = clamp((KA.peek - e.t) / .25, 0, 1) * clamp(e.t / .25, 0, 1); z += -1.75 + EASE.outQuad(u) * 1.05;
  } else if (e.riseAt != null && G.time - e.riseAt < .55) { const u = (G.time - e.riseAt) / .55; z += Math.sin(u * Math.PI) * 1.4 - (1 - u) * (1 - u) * .6; }
  const sq = s === 'laugh' ? 1 + Math.sin(G.time * 24) * .035 : s === 'dead' ? clamp(e.t / .5, .5, 1) : 1;
  const C = { skin: [118, 140, 70], skinD: [86, 104, 50], cloth: PATCH[0], cloth2: [96, 24, 44] };
  const run = s === 'chase' ? .75 : s === 'flee' ? 1 : 0;
  const B = gobBody(e, { k: 1.5, fat: 1, C, S, run, gait: e.stride || 0, sq, z, armK: 1.08, earUp: -.06, eye: [255, 196, 60] });
  const k = B.k, hip = B.hip, P = B.P, H = B.H;
  // 누더기 망토: 조각 천을 기운 자락 여섯 + 쥐 털 깃
  const fly = s === 'chase' || s === 'flee' ? Math.sin(G.time * 8) * .05 : 0, spin = s === 'spin' ? .25 : 0;
  for (let i = 0; i < 6; i++) { const sd = -.25 + i * .1; taper(P(-.14, sd, hip + .4), P(-.34 - fly * (i & 1 ? 1 : -1) - spin, sd * 1.55, .06), .085 * k, .115 * k, col(PATCH[i]), 'cloth'); }
  for (let i = 0; i < 4; i++) { const a = P(-.33 - spin, -.2 + i * .14, .2 + (i & 1) * .1); sphere(a[0], a[1], a[2], .035 * k, col([200, 170, 90]), 'solid'); }   // 기운 자국
  for (let i = 0; i < 8; i++) { const a = -2.4 + i * (4.8 / 7), r = .19; const c0 = P(Math.cos(a) * r - .02, Math.sin(a) * r, hip + .43); sphere(c0[0], c0[1], c0[2], .075 * k, col(FUR[i & 1]), 'fur'); }
  // 금화 목걸이 두 줄 + 큰 메달
  for (let j = 0; j < 2; j++) for (let i = 0; i <= 8; i++) { const t = -1.15 + i * (2.3 / 8), c0 = P(.12 + Math.cos(t) * (.17 + j * .05), Math.sin(t) * (.19 + j * .04), hip + .42 - Math.cos(t) * (.1 + j * .07)); sphere(c0[0], c0[1], c0[2], (.026 + (i & 1) * .008) * k, col(GOLD[2 + (i & 1)]), 'gloss'); }
  { const m = P(.37, 0, hip + .24); sphere(m[0], m[1], m[2], .06 * k, col(GOLD[2]), 'gloss'); sphere(m[0] + B.fx * .03, m[1] + B.fy * .03, m[2], .025 * k, col([220, 40, 60]), 'glow'); }
  // 큰 금 버클
  { const c0 = P(.33, 0, hip + .07); obb(c0, [B.fx * .02 * k, B.fy * .02 * k, 0], [B.sx * .09 * k, B.sy * .09 * k, 0], [0, 0, .07 * k], col(GOLD[2]), 'plate'); }
  // 등의 보물 자루
  { const c0 = P(-.36, -.06, hip + .5); sphere(c0[0], c0[1], c0[2], .21 * k, col(SACK), 'cloth'); const t = P(-.38, -.06, hip + .72); capsule(c0, t, .06 * k, .04 * k, () => col(ROPE), 'cloth');
    for (let i = 0; i < 3; i++) { const g = P(-.32 + i * .04, -.12 + i * .06, hip + .68 + (i & 1) * .04); sphere(g[0], g[1], g[2], .035 * k, col(GOLD[3 - (i & 1)]), 'gloss'); }
    capsule(B.sh[0], P(-.3, -.2, hip + .62), .02 * k, .02 * k, () => col(ROPE), 'leather'); }
  // 귀걸이·코걸이·금니
  for (const s2 of [-1, 1]) { const g = H(-.1, s2 * .33, .08); sphere(g[0], g[1], g[2], .028 * k, col(GOLD[3]), 'gloss'); const g2 = H(-.11, s2 * .38, .1); sphere(g2[0], g2[1], g2[2], .02 * k, col(GOLD[2]), 'gloss'); }
  { const n = H(.27, 0, -.08); sphere(n[0], n[1], n[2], .022 * k, col(GOLD[3]), 'gloss'); }
  for (const s2 of [-1, 1]) { const t = H(.155, s2 * .036, -.045 - (S.mouth || 0) * .02); sphere(t[0], t[1], t[2], .02 * k, col(GOLD[3]), 'gloss'); }
  // 냄비 왕관: 찌그러진 구리 냄비에 숟가락·포크·금 가시, 앞에 등불 조각
  const tilt = s === 'groggy' || s === 'dizzy' ? .08 : 0;
  if (s !== 'dead' || e.t > .3) {
    const c0 = H(-.04, tilt, .2), c1 = H(-.05, tilt * 1.6, .31);
    capsule(c0, c1, .13 * k, .145 * k, () => col(COPPER), 'plate');
    sphere(c1[0], c1[1], c1[2] + .005, .12 * k, col([120, 74, 44]), 'solid');   // 냄비 안 그늘
    capsule(H(-.05, -.16 + tilt, .28), H(-.05, -.24 + tilt, .28), .022 * k, .022 * k, () => col([90, 60, 40]), 'wood');   // 손잡이
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .2, b0 = H(Math.cos(a) * .12 - .05, Math.sin(a) * .12 + tilt * 1.6, .31), b1 = H(Math.cos(a) * .17 - .05, Math.sin(a) * .17 + tilt * 2.4, .47 + (i % 3 === 0 ? .08 : 0));
      if (i % 3 === 0) { taper(b0, b1, .03 * k, .006 * k, col(GOLD[2]), 'gloss'); }
      else if (i % 3 === 1) { capsule(b0, b1, .012 * k, .012 * k, () => col(SILVER), 'blade'); sphere(b1[0], b1[1], b1[2], .035 * k, col(SILVER), 'blade'); }
      else { capsule(b0, b1, .012 * k, .012 * k, () => col(SILVER), 'blade'); for (const q of [-1, 0, 1]) { const d = [Math.cos(a + 1.57) * q * .02 * k, Math.sin(a + 1.57) * q * .02 * k]; zLine(project(b1[0] + d[0], b1[1] + d[1], b1[2]), project(b1[0] + d[0], b1[1] + d[1], b1[2] + .07 * k), fl ? rgb(...FLASH) : rgb(...SILVER)); } } }
    const sh = H(.1, tilt, .24); sphere(sh[0], sh[1], sh[2], .04 * k, fl ? FLASH : [255, 246, 214], 'glow'); e.shardAt = sh;
    if (Math.floor(G.time * 4) % 5 === 0) { const q = project(sh[0], sh[1], sh[2]); drawDots([[q.sx | 0, (q.sy | 0) - 3], [q.sx | 0, (q.sy | 0) + 3], [(q.sx | 0) - 3, q.sy | 0], [(q.sx | 0) + 3, q.sy | 0]], rgb(255, 250, 220)); }
  }
  // 가락지
  for (let j = 0; j < 2; j++) { const w = B.wr[j]; sphere(w[0] + B.sx * (j ? .02 : -.02), w[1] + B.sy * (j ? .02 : -.02), w[2] + .03 * k, .022 * k, col(GOLD[3]), 'gloss'); }
  // 금 방울 홀 (오른손)
  const dir = s === 'slamW' ? [-B.fx * .35, -B.fy * .35, .94] : s === 'slam' ? [B.fx * .93, B.fy * .93, -.37] : s === 'spin' || s === 'spinW' ? [B.sx * .95, B.sy * .95, .2] : s === 'coin' || s === 'coinW' || s === 'bombW' || s === 'bomb' ? null : [B.fx * .25 + B.sx * .12, B.fy * .25 + B.sy * .12, .96];
  if (!(s === 'coinW' || s === 'coin' || s === 'bombW' || s === 'bomb' || (s === 'under' && e.sub === 'peek'))) {
    const tip = held(B, 1, .8 * k, dir ? (() => { const m = Math.hypot(...dir); return dir.map(v => v / m); })() : null, .03 * k, .024 * k, col(GOLD[2]), 'gloss');
    const w = B.wr[1], u = [tip[0] - w[0], tip[1] - w[1], tip[2] - w[2]], m = Math.hypot(...u) || 1; for (let i = 0; i < 3; i++) u[i] /= m;
    sphere(tip[0], tip[1], tip[2], .1 * k, col(GOLD[2]), 'gloss'); sphere(tip[0] - u[0] * .07 * k, tip[1] - u[1] * .07 * k, tip[2] - u[2] * .07 * k, .125 * k, col(GOLD[1]), 'gloss');
    sphere(tip[0] + u[0] * .11 * k, tip[1] + u[1] * .11 * k, tip[2] + u[2] * .11 * k, .04 * k, fl ? FLASH : [220, 40, 64], 'glow');
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + G.time * 3; sphere(tip[0] - u[0] * .16 * k + Math.cos(a) * .09 * k, tip[1] - u[1] * .16 * k + Math.sin(a) * .09 * k, tip[2] - u[2] * .16 * k, .03 * k, col(GOLD[3]), 'gloss'); }
  } else if (s === 'bombW' || (s === 'under' && e.sub === 'peek' && !e.thrown)) {   // 불붙은 폭탄 한 아름
    const w = B.wr[1]; for (let i = 0; i < (s === 'bombW' ? 3 : 1); i++) { const b = [w[0] + B.sx * (i - 1) * .09 * k, w[1] + B.sy * (i - 1) * .09 * k, w[2] + .08 * k + (i & 1) * .07 * k]; sphere(b[0], b[1], b[2], .09 * k, col([32, 30, 34]), 'gloss');
      if (Math.floor(G.time * 20 + i) & 1) sphere(b[0], b[1], b[2] + .12 * k, .035 * k, [255, 230, 120], 'glow'); }
  } else if (s === 'coinW') { const w = B.wr[1]; for (let i = 0; i < 5; i++) sphere(w[0] + (hash(i, 1) - .5) * .12 * k, w[1] + (hash(i, 2) - .5) * .12 * k, w[2] + .05 * k + hash(i, 3) * .08 * k, .035 * k, col(GOLD[2 + (i & 1)]), 'gloss'); }
  // 뿔나팔: 평소엔 허리에, 불 땐 입에
  if (s === 'hornW') { const m0 = H(.2, -.02, -.07), w = B.wr[0], d = [w[0] - m0[0], w[1] - m0[1], w[2] - m0[2]], end = [w[0] + d[0] * .9, w[1] + d[1] * .9, w[2] + d[2] * .9 + .06 * k];
    taper(m0, end, .025 * k, .1 * k, col(HORN), 'solid'); sphere(end[0], end[1], end[2], .1 * k, col([200, 180, 140]), 'solid'); sphere(m0[0], m0[1], m0[2], .02 * k, col(GOLD[2]), 'gloss'); }
  else { taper(P(.05, -.3, hip + .04), P(.15, -.35, hip - .16), .05 * k, .018 * k, col(HORN), 'solid'); }
  if (s === 'groggy' || s === 'dizzy') for (let i = 0; i < 3; i++) { const a = G.time * 4 + i * 2.1, c0 = H(Math.cos(a) * .32, Math.sin(a) * .32, .55); sphere(c0[0], c0[1], c0[2], .035 * k, [255, 240, 150], 'glow'); }
  // 죽을 때 냄비 왕관이 굴러떨어져요
  if (s === 'dead' && e.t <= .3) { const u = clamp((.3 - e.t) / .3, 0, 1), c0 = P(-.5 - u * .4, .45, Math.max(.12, .9 - u * .9)); capsule(c0, [c0[0] + B.sx * .12, c0[1] + B.sy * .12, c0[2] + .05], .16 * k, .17 * k, () => col(COPPER), 'plate'); }
};
const de0 = DN.death;
DN.death = e => {
  if (e.dn !== 'gobking') return de0(e);
  goldPop(e.x, e.y, 1.4, 40, 5); sound('gold_shake', 1); sound('coin_ring', .7);
  setTimeout(() => sound('gold_drop', .6), 500);
};
})();

/* ---------- 고블린 소굴 도감 (gallery.html 적 탭): 게임 그대로의 몸과 예고를 순환으로 ---------- */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, KA = DN.KA;
Object.assign(DN.GAL, {
  gobgrunt: { reg: 9, name: '고블린 졸개', type: '일반 적', icon: '👺', desc: '녹슨 칼을 든 작은 고블린. 떼로 몰려와 내 둘레를 빙빙 돌며 깐족대다가, 칼을 치켜들면(빨간 줄) 깡충 뛰어 찌르고 뒤로 물러나요. 한 번에 둘까지만 덤비고, 체력이 바닥나면 한 번 꽥 하고 달아나요. 냄비 투구·뼈 상투·두건 셋 중 하나를 써요.', rows: [['체력', '보통의 0.5배'], ['찌르기', '일반 타격 0.9배 · 칼을 치켜들면 곧'], ['떼', '무리마다 한둘 더 · 동시에 둘까지만'], ['도망', '체력 35% 아래에서 한 번']] },
  gobbomber: { reg: 9, name: '고블린 폭탄병', type: '일반 적', icon: '💣', desc: '고글을 쓰고 폭탄 자루를 멘 고블린. 6~8칸 떨어져 옆걸음치다 폭탄에 불을 붙여(심지 반짝) 내 자리로 던져요. 떨어진 폭탄은 빨간 고리가 줄어들다 펑. 가끔 손에서 놓쳐 제 발밑에 떨어뜨리고 허둥지둥 달아나요. 폭발은 고블린도 휘말려요.', rows: [['체력', '보통의 0.55배'], ['폭탄', '1.3배 · 반경 1.7칸 · 줄어드는 고리가 다 닫히면'], ['실수', '8%는 제 발밑에'], ['제 편도', '고블린·화약통도 휘말려요']] },
  gobshield: { reg: 9, name: '고블린 방패병', type: '일반 적', icon: '🛡', desc: '해골을 그린 문짝 방패와 창을 든 고블린. 앞을 막고 천천히 밀고 들어와요 — 앞에서 때리면 막혀요. 방패를 들이받으면(굵은 빨간 줄) 밀쳐 내고, 그 뒤엔 방패를 내려 빈틈. 가까우면 창으로 찔러요. 옆이나 뒤로 돌아가거나 그로기로 방패를 쪼개세요.', rows: [['체력', '보통의 1.05배'], ['방패', '앞에서 때리면 막힘 · 들이받은 뒤·옆·뒤는 그대로'], ['들이받기', '1.2배 · 밀쳐내요'], ['찌르기', '0.85배 · 가까울 때']] },
  gobdrum: { reg: 9, name: '고블린 북잡이', type: '일반 적', icon: '🥁', desc: '깃털 머리장식에 배에 북을 단 고블린. 무리 뒤에 숨어 북을 네 번 두드리면 둘레 고블린이 5초 동안 빨라져요(주황 불티). 다가가면 북채를 휘두르며 달아나요. 먼저 잡으면 싸움이 쉬워져요.', rows: [['체력', '보통의 0.75배'], ['북', '8.5칸 안 고블린 5초 ×1.35'], ['달아남', '3칸 안으로 오면']] },
  gobkeg: { reg: 9, name: '화약통', type: '함정', icon: '🛢', desc: '굴 곳곳에 놓인 화약통. 때리면 부풀며 깜빡이다(하얀 고리) 크게 터져요. 고블린 떼 곁에서 터뜨리면 한꺼번에 날아가요. 폭발에 닿은 다른 화약통도 연달아 터져요.', rows: [['체력', '아주 약함'], ['폭발', '반경 2.3칸 · 1.7배 · 0.3초 뒤'], ['연쇄', '폭발에 닿은 화약통도 펑'], ['고블린도', '휘말려 날아가요']] },
  gobboar: { reg: 9, name: '멧돼지 기수', type: '정예', icon: '🐗', desc: '큰 멧돼지를 탄 고블린 기수. 땅을 긁으면(긴 빨간 줄) 곧게 돌진해요 — 벽에 부딪히면 어지러워서 한참 못 움직여요. 가까우면 엄니로 쳐올리고, 멀면 깃발 창을 던져요. 그로기 게이지가 차면 멧돼지가 주저앉아요.', rows: [['돌진', '1.7배 · 13칸 줄 예고 · 벽에 박히면 1.2초 기절'], ['엄니', '1.3배 · 앞 부채꼴'], ['창 던지기', '1.1배 · 5~10칸'], ['나오는 곳', '고블린 소굴 · 짤그락의 부하로도']] },
  gobking: { reg: 9, name: '고블린 왕 짤그락', type: '보스', icon: '👑', desc: '고블린 소굴의 왕. 배불뚝이 몸에 찌그러진 구리 냄비 왕관(숟가락·포크·금 가시, 앞에 등불 조각), 쥐 털 깃을 단 누더기 망토, 금화 목걸이·금니·코걸이, 등에는 보물 자루. 금 방울 홀을 흔들며 낄낄대요. 싸움 내내 금화 더미 속에 숨어 땅굴로 부하를 보내고, 가끔 머리만 내밀어 폭탄을 던져요. 부하를 다 잡으면 금화를 튀기며 솟구쳐 나와 홀로 내려치고(빨간 원), 폭탄을 던지고, 금화를 부채꼴로 뿌리고, 뿔나팔로 졸개를 불러요. 맞을 만큼 맞으면 금화를 흘리며 다시 더미로 도망쳐요.', rows: [['숨기', '더미 속에선 못 때려요 · 부하를 다 잡거나 16초 뒤 솟구침(반경 2.9칸)'], ['내려치기', '앞 반경 2.4칸 · 1.8배'], ['폭탄·금화', '폭탄 셋 · 금화 부채꼴 9발 (격노하면 다섯·13발)'], ['팽이 돌기', '격노 뒤 · 반경 2.8칸 · 끝나면 어지러워요'], ['광차 돌진', '대표기 · 금화 실은 광차가 줄을 따라 방을 가로질러요 · 고블린도 치여요'], ['2페이즈', '바닥에 마름쇠 · 느려지고 따끔 · 구르면 안전'], ['등불 조각', '냄비 왕관 앞'], ['나오는 곳', '고블린 소굴 · 짤그락의 보물굴']] },
});
const gs0 = DN.galSpawn;
DN.galSpawn = (id, at) => {
  if (!id.startsWith('gob')) return gs0(id, at);
  G.enemies = []; DN.reset(); G.dnBombs = [];
  if (id === 'gobking') { spawnEnemy('boss', at, at, 17); Object.assign(G.enemies[0], DN.LATE_BOSS.gobking, { bossId: 'gobking' }); }
  else if (id === 'gobboar') { spawnEnemy('elite', at, at, 16); Object.assign(G.enemies[0], { dn: 'gobboar', ename: '멧돼지 기수', r: 1.05, kind: 'gobboar', pal: null }); }
  else spawnEnemy(id, at, at, 15);
  const e = G.enemies[0]; Object.assign(e, { awake: true, hx: e.x, hy: e.y, state: id === 'gobkeg' ? 'idle' : 'chase', t: 0, cd: 9, yaw: .785, flash: 0 });
};
const gsd0 = DN.GAL_SOUNDS;
DN.GAL_SOUNDS = SRC => [...gsd0(SRC), ['던전 · 고블린 소굴', [
  ['gd_yap', '고블린 깩깩', '졸개 · 방패병 · 굴에서 기어 나올 때', '악마 목소리(OpenGameArt CC0)를 빠르게 (tools/dnsfx.py)'], ['gd_cackle', '고블린 낄낄', '도발 · 폭탄 불붙이기 · 짤그락', '악마 목소리 조각 넷을 높이 (tools/dnsfx.py)'], ['gd_yelp', '고블린 꽥', '도망 · 폭탄 놓침', '망령 비명을 빠르게 (tools/dnsfx.py)'], ['gd_die', '고블린 죽음', '고블린들', '악마 목소리·망령 비명 (tools/dnsfx.py)'],
  ['gd_stab', '녹슨 칼 찌르기', '졸개 · 방패병 창', '기존 샘플 겹침'], ['bomb_fuse', '심지 지지직', '폭탄병 · 짤그락', '합성 (tools/dnsfx.py)'], ['bomb_throw', '폭탄 던지기', '폭탄병 · 짤그락', '기존 샘플 겹침'], ['bomb_boom', '폭탄 펑', '폭탄', '기존 샘플 겹침'], ['keg_boom', '화약통 쾅', '화약통', '기존 샘플 겹침'],
  ['shield_up', '방패 들기', '방패병 들이받기 준비', '기존 샘플 겹침'], ['shield_hit', '방패에 받힘', '방패병 들이받기 적중', '기존 샘플 겹침'], ['shield_block', '방패에 막힘', '앞에서 때렸을 때', '기존 샘플 겹침'], ['war_drum', '전쟁 북', '북잡이', '합성 (tools/dnsfx.py)'], ['horn_blow', '뿔나팔', '짤그락 부하 부르기', '합성 (tools/dnsfx.py)'],
  ['boar_snort', '멧돼지 콧김', '멧돼지 기수', '악마 으르렁을 늦춰 (tools/dnsfx.py)'], ['boar_charge', '멧돼지 돌진', '멧돼지 기수', '망령 비명·기존 샘플 (tools/dnsfx.py)'], ['boar_wall', '벽에 쿵', '돌진하다 벽에', '기존 샘플 겹침'],
  ['coin_fling', '금화 뿌리기', '짤그락', '기존 샘플 겹침'], ['king_bell', '방울 홀', '짤그락', '기존 샘플 겹침'], ['king_slam', '홀 내려치기', '짤그락', '기존 샘플 겹침'], ['king_dive', '금화 더미로 풍덩', '짤그락 숨기', '기존 샘플 겹침'], ['king_rise', '금화 더미에서 솟구침', '짤그락 나오기', '기존 샘플 겹침'],
  ['cart_roll', '광차 굴러옴', '광차 돌진', '기존 샘플 겹침'], ['cart_crash', '광차 부서짐', '광차 돌진 끝', '기존 샘플 겹침'], ['caltrop_scatter', '마름쇠 쫙', '짤그락 2페이즈', '기존 샘플 겹침'],
  ['bv_gobking_roar', '짤그락 포효', '깨어날 때 · 솟구칠 때 · 광차 돌진', SRC], ['bv_gobking_grunt', '짤그락 으르렁', '기술 준비 · 도망', SRC], ['bv_gobking_die', '짤그락 비명', '쓰러질 때', SRC]]]];
const go0 = DN.galOwnDeath;
DN.galOwnDeath = e => go0(e) || e.dn === 'gobking' || e.dn === 'gobboar' || e.dn === 'gobkeg';
function galBombs(dt) {   // 도감: 폭탄은 고리가 줄다 펑 (피해 없음)
  for (const b of G.dnBombs || []) { b.t -= dt; if (b.t <= 0) { b.dead = true; pfx(b.big ? 'big-explosion' : 'explosion', b.x, b.y, { r: (b.r || 1.6) * .7, life: .6 }); pfx('dirt-explosion', b.x, b.y, { r: .8, life: .5 }); sound(b.big ? 'keg_boom' : 'bomb_boom', .55); dustRing(b.x, b.y, 8, 1); } }
  G.dnBombs = (G.dnBombs || []).filter(b => !b.dead);
}
const gf0 = DN.galFrame;
DN.galFrame = (e, t, dt) => {
  if (!e.dn || !e.dn.startsWith('gob')) return gf0(e, t, dt);
  const once = (key, f) => { if (e._g !== key) { e._g = key; f(); } };
  e.x = e.hx; e.y = e.hy; e.flash = 0; e.sub = null; e.hasteT = 0;
  const F = .785, fwd = d => { e.x = e.hx + Math.cos(F) * d; e.y = e.hy + Math.sin(F) * d; }, P = G.player;
  const bombAt = (x, y, o = {}) => DN.shoot(Object.assign({ arc: true, kind: 'bomb', sx: e.x + Math.cos(e.yaw) * .4, sy: e.y + Math.sin(e.yaw) * .4, tx: x, ty: y, x: e.x, y: e.y, life: .6, hgt: 2.2 }, o));
  if (e.dn === 'gobgrunt') {   // 4초: 빙빙 돌며 깐족 → 치켜들기 → 깡충 찌르기 → 물러나기 → 도발
    const bp = t % 4;
    if (bp < 1.6) { e.state = 'chase'; const a = bp * 2.4; e.x = e.hx + Math.cos(a) * .7 - .7; e.y = e.hy + Math.sin(a) * .7; e.yaw = F; e.stride = t * 9; e._g = null; }
    else if (bp < 1.94) { e.state = 'windup'; e.t = .34 - (bp - 1.6); e.yaw = F; }
    else if (bp < 2.14) { e.state = 'lunge'; e.t = .2 - (bp - 1.94); e.yaw = F; fwd((bp - 1.94) / .2 * 1.4); once('stab', () => sound('gd_stab', .5)); }
    else if (bp < 2.46) { e.state = 'hop'; e.yaw = F; fwd(1.4 * (1 - (bp - 2.14) / .32)); e.stride = t * 12; }
    else if (bp < 3.3) { e.state = 'taunt'; e.t = .84 - (bp - 2.46); e.yaw = F; once('tt', () => sound('gd_cackle', .45)); }
    else { e.state = 'chase'; e.yaw = F; e.stride = t * 6; }
  } else if (e.dn === 'gobbomber') {   // 4.4초: 옆걸음 → 불붙이기 → 던지기 → 펑
    const bp = t % 4.4;
    if (bp < 1.4) { e.state = 'chase'; e.yaw = F; const sd = Math.sin(bp * 2.2) * .8; e.x = e.hx - Math.sin(F) * sd; e.y = e.hy + Math.cos(F) * sd; e.stride = t * 10; e._g = null; }
    else if (bp < 2.15) { e.state = 'light'; e.t = .75 - (bp - 1.4); e.yaw = F; once('fuse', () => sound('bomb_fuse', .45)); }
    else if (bp < 2.6) { e.state = 'throw'; e.yaw = F; once('throw', () => { bombAt(e.x + Math.cos(F) * 3.6, e.y + Math.sin(F) * 3.6); sound('bomb_throw', .5); }); }
    else e.state = 'chase', e.yaw = F;
  } else if (e.dn === 'gobshield') {   // 4.6초: 밀고 들어오기 → 방패 들이받기 → 빈틈 → 창 찌르기
    const bp = t % 4.6; e.yaw = F;
    if (bp < 1.2) { e.state = 'chase'; fwd(bp / 1.2 * .8 - .8); e.stride = t * 6; e._g = null; }
    else if (bp < 1.75) { e.state = 'bashW'; e.t = .55 - (bp - 1.2); once('up', () => sound('shield_up', .5)); }
    else if (bp < 2.05) { e.state = 'bash'; e.t = .32 - (bp - 1.75); fwd((bp - 1.75) / .3 * 2.2); once('bash', () => sound('shield_bash', .6)); }
    else if (bp < 3.05) { e.state = 'rec'; e.t = 1 - (bp - 2.05); fwd(2.2 * (1 - (bp - 2.05))); }
    else if (bp < 3.43) { e.state = 'pokeW'; e.t = .38 - (bp - 3.05); }
    else if (bp < 3.63) { e.state = 'poke'; e.t = .2 - (bp - 3.43); once('poke', () => sound('gd_stab', .5)); }
    else e.state = 'chase';
  } else if (e.dn === 'gobdrum') {   // 4초: 뒤로 숨기 → 북 넷 → 달아나기
    const bp = t % 4; e.yaw = F;
    if (bp < .8) { e.state = 'chase'; e.stride = t * 6; e._g = null; e.beat = 0; }
    else if (bp < 2.2) { e.state = 'drum'; e.t = 1.4 - (bp - .8); const b = Math.floor((bp - .8) / .35); if (b < 4 && b >= (e.beat || 0)) { e.beat = b + 1; sound('war_drum', .55); G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 1.5 + b * 1, col: [255, 160, 70], T: .4 }); } }
    else if (bp < 3.2) { e.state = 'run'; const a = F + Math.PI * .8; e.yaw = a; const d = (bp - 2.2) * 1.6; e.x = e.hx + Math.cos(a) * d; e.y = e.hy + Math.sin(a) * d; e.stride = t * 14; }
    else { e.state = 'chase'; e.yaw = F; e.stride = t * 6; }
  } else if (e.dn === 'gobkeg') {   // 4초: 가만히 → 부풀며 깜빡 → 쾅
    const bp = t % 4;
    if (bp < 1.6) { e.state = 'idle'; e.boomed = false; e.lit = false; e._g = null; }
    else if (bp < 2.6) { e.state = 'dead'; e.lit = true; e.t = 1; once('lit', () => sound('bomb_fuse', .5)); }
    else { e.state = 'dead'; once('boom', () => { e.boomed = true; G.dnBombs.push({ x: e.x, y: e.y, t: 0, T: 1, r: 2.3, big: true }); }); }
  } else if (e.dn === 'gobboar') {   // 7.6초: 달리기 → 땅 긁기 → 돌진 → 벽에 쿵·어지럼 → 엄니 → 창 던지기
    const bp = t % 7.6, A = F - .95, fwd = d => { e.x = e.hx + Math.cos(A) * d; e.y = e.hy + Math.sin(A) * d; }; e.yaw = A;
    if (bp < 1.2) { e.state = 'chase'; e.stride = t * 8; fwd(-1.2 + bp); e._g = null; }
    else if (bp < 2.05) { e.state = 'chargeW'; e.t = .85 - (bp - 1.2); fwd(0); e.stride = t * 5; once('sn', () => sound('boar_snort', .6)); }
    else if (bp < 2.45) { e.state = 'charge'; e.stride = t * 18; fwd((bp - 2.05) / .4 * 3.4); once('ch', () => sound('boar_charge', .6)); }
    else if (bp < 3.65) { e.state = 'stun'; fwd(3.4); once('wall', () => { bossImpact(e.x + Math.cos(A) * .9, e.y + Math.sin(A) * .9, .7, { snd: 'boar_wall' }); }); if (Math.random() < dt * 6) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 1.8, t0: G.time }); }
    else if (bp < 4.6) { e.state = 'chase'; fwd(3.4 * (1 - (bp - 3.65) / .95)); e.yaw = A; e.stride = t * 8; }
    else if (bp < 5.05) { e.state = 'goreW'; e.t = .45 - (bp - 4.6); }
    else if (bp < 5.35) { e.state = 'gore'; e.t = .3 - (bp - 5.05); once('gore', () => sound('swish', .6)); }
    else if (bp < 5.95) { e.state = 'throwW'; e.t = .6 - (bp - 5.35); }
    else if (bp < 6.3) { e.state = 'throw'; once('sp', () => { DN.shoot({ x: e.x + Math.cos(A) * .6, y: e.y + Math.sin(A) * .6, z: 1.5, dx: Math.cos(A), dy: Math.sin(A), v: 10, life: .45, kind: 'spear' }); sound('sk_throw', .6); }); }
    else { e.state = 'chase'; e.stride = t * 4; }
  } else if (e.dn === 'gobking') {   // 15초: 걷기 → 낄낄 → 내려치기 → 폭탄 → 금화 → 뿔나팔 → 팽이 → 어지럼 → 풍덩 → 엿보기 → 솟구침 → 지침 → 쓰러짐
    const bp = t % 15; e.yaw = F; e.riseAt = null; e.raged = false;
    const seg = [['chase', 1.2], ['laugh', KA.laugh], ['slamW', KA.slamW], ['slam', KA.slam], ['rec', .4], ['bombW', KA.bombW], ['bomb', KA.bomb], ['rec', .3], ['coinW', KA.coinW], ['coin', KA.coin], ['rec', .3], ['hornW', KA.hornW], ['spinW', KA.spinW], ['spin', 1.4], ['dizzy', .9], ['dive', KA.dive], ['hide', .5], ['peek', KA.peek], ['riseW', KA.riseW], ['rise', .7], ['groggy', 1.2], ['dead', .6]];
    let u = bp, i = 0; while (i < seg.length - 1 && u >= seg[i][1]) { u -= seg[i][1]; i++; }
    const [st, T] = seg[i]; e.t = Math.max(0, T - u); e.state = st;
    if (i === 0) { e._g = null; e.stride = t * 6; }
    if (st === 'slam') once('slam', () => { const cx = e.x + Math.cos(F) * 1.7, cy = e.y + Math.sin(F) * 1.7; bossImpact(cx, cy, 1.4, { snd: 'king_slam' }); DN.goldPop(cx, cy, .3, 10, 3); });
    if (st === 'bomb') once('bomb', () => { for (let k = 0; k < 3; k++) { const a = k * 2.1, r = k ? 1.6 : 0; bombAt(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r, { sx: e.x + Math.cos(F) * .8, sy: e.y + Math.sin(F) * .8, life: .6 + k * .08, hgt: 3, r: 1.8, big: k === 0 }); } sound('bomb_throw', .7); });
    if (st === 'coin') once('coin', () => { for (let k = 0; k < 9; k++) { const a = F + (k - 4) * (1.5 / 8); DN.shoot({ x: e.x + Math.cos(a), y: e.y + Math.sin(a), z: 1.3, dx: Math.cos(a), dy: Math.sin(a), v: 9, life: .5, kind: 'coin' }); } sound('coin_fling', .7); });
    if (st === 'hornW') { e.t = T - u; if (u > .35) once('horn', () => { sound('horn_blow', .7); G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time, r: 4, col: [255, 210, 120], T: .7 }); }); }
    if (st === 'spin') { e.yaw = F + u * 15; if (Math.random() < dt * 14) DN.goldPop(e.x, e.y, 1.2, 1, 5); once('whirl', () => sound('boss_whirl', .6)); }
    if (st === 'dizzy' && Math.random() < dt * 5) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 2.6, t0: G.time });
    if (st === 'dive') { e.dx0 = e.hx; e.dy0 = e.hy; once('dive', () => sound('gd_cackle', .7)); if (e.t < .05) once('splash', () => { sound('king_dive', .7); DN.goldPop(e.x, e.y, .6, 20, 4); }); }
    if (st === 'hide' || st === 'peek' || st === 'riseW') { e.state = 'under'; e.sub = st; if (st === 'peek' && e.t < KA.peek - .6) { e.thrown = true; once('peekb', () => { bombAt(P.x, P.y, { sx: e.x, sy: e.y, life: .7, hgt: 3 }); sound('bomb_throw', .6); }); } else e.thrown = false;
      if (st === 'riseW' && Math.random() < dt * 20) DN.goldPop(e.x + (Math.random() - .5) * 2, e.y + (Math.random() - .5) * 2, .4, 1, 1.5); }
    if (st === 'rise') { e.state = 'chase'; once('rise', () => { e.riseAt = G.time; bossImpact(e.x, e.y, 1.4, { snd: 'king_rise' }); DN.goldPop(e.x, e.y, 1, 28, 5); }); e.riseAt = G.time - u; }
    if (st === 'dead') e.t = Math.max(.001, .5 * (1 - u / .6));
    e.gauge = (t * 9) % 100;
  }
  DN.galShots(dt); galBombs(dt);
  if (!(e.dn === 'gobkeg' && e.boomed)) DN.drawer(e)(e);
};
DN.galOver2 = e => {
  if (e.dn === 'gobkeg' && e.state === 'dead' && !e.boomed) warnDisc(e.x, e.y, 2.3, .9);
  if (e.dn === 'gobking' && e.state === 'under' && e.sub === 'riseW') warnDisc(e.x, e.y, 2.9);
  if (e.dn === 'gobkeg' && e.state === 'dead' && !e.boomed) ring(e.x, e.y, 2.3, 34, Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true);
  if (e.dn === 'gobking' && e.state === 'under' && e.sub === 'riseW') ring(e.x, e.y, 2.9, 40, HURT, true);
};
})();

/* ======================================================================================================
   던전 셋째 · 모래 바다 (12/2): 협곡 남쪽 끝에서 성채까지 이어지는 사막. 굴이 아니라 하늘이 열린 지역 (MAP.desert).
   붉은 협곡의 모양(사암 기둥·바위·덤불)을 모래 색으로 쓰고, 바닥은 모래 언덕·바람 물결, 볼거리는 오아시스·대상 수레·묻힌 열주.
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
/* ---------- 1. 지역 표 ---------- */
const SANDR = [[120, 78, 44], [160, 110, 64], [196, 148, 90], [222, 180, 118], [240, 208, 148], [252, 234, 190]];
const STONE = [[96, 58, 34], [146, 94, 56], [188, 132, 80], [222, 172, 112], [244, 214, 160]];
DN.SANDR = SANDR;
Object.assign(DN.LOOK, { 10: { rock: STONE, sand: [236, 204, 148], thorn: [104, 78, 52], scrub: [[96, 92, 50], [132, 124, 64], [178, 162, 92]], grass: [[150, 108, 62], [182, 136, 82], [208, 164, 104], [228, 190, 128], [244, 214, 160]], sky: 'sand' } });
DN.RES[10] = { fire: 25, cold: -15, light: 0 };   // 사막 것들은 더위엔 강하고 추위에 약해요
DN.REGION_WORD[10] = '모래 바다'; DN.MUSIC_REG = Object.assign(DN.MUSIC_REG || {}, { 10: 'desert' });
DN.GATE[10] = { kind: 'lift', stone: [196, 148, 92], door: [96, 66, 40], band: [70, 56, 40], fire: [255, 170, 80], name: '사암 아치 창살문', glow: [255, 190, 110] };
DN.PIT.sink = { depth: 5.5, wall: [[96, 58, 34], [132, 86, 52], [170, 118, 74], [206, 154, 100]], deep: [30, 18, 10] };
DN.BRIDGE.sink = 'rope';
Object.assign(DN.POI_NAMES, { caravan: '버려진 대상 수레', oasis: '오아시스', pillars: '모래에 묻힌 열주' });

/* ---------- 2. 바닥: 열린 땅은 바람 물결 진 모래, 그 밖은 바람받이는 밝고 미끄럼면은 그늘진 모래 언덕 ---------- */
const sandPx = (t, ix, iy) => rgb(...SANDR[clamp(Math.floor(t + (bayerAt(ix, iy) - .5) * .9), 0, 5)]);
// 언덕 하나: 바람 쪽으로 완만히 올라가다 등성이에서 가파르게 떨어져요. f = 언덕 안 위치(0~1), 등성이는 RIDGE
const RIDGE = .74;
function duneAt(x, y) {
  const u = (x * .66 + y * .34) * .085 + noise(x * .045 + 9, y * .045 - 3) * 1.6 + noise(x * .16, y * .16) * .12;
  return u - Math.floor(u);
}
function oases() {
  if (MAP._oases !== undefined) return MAP._oases;
  return (MAP._oases = MAP.pois.filter(p => p.type === 'oasis').map(p => ({ x: p.x, y: p.y, r: Math.min(2.8, Math.max(1.9, p.r * .36)), seed: p.seed })));
}
DN.oases = oases;
DN.sand = (x, y, ix, iy, i, d, fine) => {
  for (const o of oases()) {   // 오아시스: 물·젖은 모래·풀 띠
    const dd = Math.hypot(x - o.x, y - o.y), rr = o.r * (1 + (noise(x * .9 + o.seed % 50, y * .9) - .5) * .35);
    if (dd < rr) {
      kinds[i] = KIND_NONE;
      if (dd > rr - .22) return rgb(70, 92, 84);
      if (noise(x * 1.1 + 3, y * 3.6) > .74 && fine > .55) return rgb(190, 236, 226);
      return rgb(...(bayerAt(ix, iy) < clamp((rr - dd) / 1.4, 0, 1) ? [30, 92, 104] : [52, 128, 128]));
    }
    if (dd < rr + .45) { kinds[i] = KIND_DIRT; return rgb(...(bayerAt(ix, iy) < .5 ? [130, 96, 58] : [150, 112, 68])); }
    if (dd < rr + 1.8 + noise(x * .8, y * .8) * 1.2) { kinds[i] = KIND_GRASS; const t = noise(x * 1.3, y * 1.3) + (fine - .5) * .5; return rgb(...[[70, 104, 44], [96, 132, 56], [132, 160, 70], [176, 184, 96]][clamp(Math.floor(t * 4), 0, 3)]); }
  }
  if (d >= 0) {   // 모래 언덕: 열린 땅 가장자리에서 솟아올라 멀리까지 물결쳐요
    kinds[i] = KIND_NONE;
    if (noise(x * .11 + 70, y * .11) > .74 + d * .004) {   // 바람에 깎인 사암 바닥이 드러난 곳
      const n = noise(x * .6, y * .6), crack = noise(x * 2.4 + 4, y * 2.4) > .79 && fine > .3;
      if (crack) return rgb(...STONE[0]);
      const band = Math.sin((x * .3 + y * .9) * 1.6 + noise(x * .3, y * .3) * 3);
      return rgb(...STONE[clamp(Math.floor(1.6 + n * 1.8 + band * .45 + (bayerAt(ix, iy) - .5) * .8), 0, 4)]);
    }
    const f = duneAt(x, y), rim = clamp(1 - d / 2.2, 0, 1);
    let t;
    if (f < RIDGE) t = 2.2 + f / RIDGE * 2.3;   // 바람받이: 올라갈수록 밝게
    else t = 1.1 + (1 - (f - RIDGE) / (1 - RIDGE)) * .6;   // 미끄럼면: 그늘
    if (Math.abs(f - RIDGE) < .012) return rgb(...SANDR[f < RIDGE ? 5 : 1]);   // 등성이 선
    if (f < RIDGE && Math.sin((x * .66 + y * .34) * 5.1 + noise(x * .4, y * .4) * 4) > .93 && (iy & 1)) t -= .8;   // 잔물결
    t = lerp(t, 3.4, rim * .55);
    return sandPx(t + (fine - .5) * .35, ix, iy);
  }
  kinds[i] = KIND_DIRT;
  const onPath = pathDistFast(x, y) < 1.2 + noise(x * 2, y * 2) * .6;
  if (fine > .992) return rgb(...(fine > .997 ? STONE[0] : STONE[1]));   // 자갈
  const rip = Math.sin((x * .8 + y * .52) * 6.2 + noise(x * .45, y * .45) * 7);
  let t = 2.9 + (noise(x * .35, y * .35) - .5) * 1.1 + clamp((d + 1.6) / 1.6, 0, 1) * .7;   // 가장자리는 언덕 밑자락이라 조금 밝아요
  if (onPath) {   // 다져진 길: 조금 어둡고, 낙타 발자국이 띄엄띄엄
    t -= .45;
    const g = Math.floor((x + y) * 1.3), cx = Math.floor(x * 1.3) + .5, cy = Math.floor(y * 1.3) + .5;
    if (hash(cx, cy) < .18 && Math.hypot(x * 1.3 - cx, y * 1.3 - cy) < .16) return rgb(...SANDR[1]);
    void g;
  }
  if (rip > .9) t += .9; else if (rip < -.94 && (ix & 1)) t -= .8;
  return sandPx(t + (fine - .5) * .4, ix, iy);
};

/* ---------- 3. 장식: 사암 후두·바위·마른 덤불·바랜 뼈 ---------- */
const BONE = [[188, 176, 150], [226, 216, 192], [248, 242, 226]];
// 바랜 뼈: 갈비뼈 아치 여럿과 긴 머리뼈 (짐승이 쓰러진 자리)
function bleachedBones(x, y, a, sc, seed) {
  const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
  for (let k = 0; k < 5; k++) {   // 등뼈를 따라 갈비뼈가 양쪽으로 휘어 올라요
    const t = (k - 2) * .32 * sc, bx = x + ca * t, by = y + sa * t, h = (.5 - Math.abs(k - 2) * .07) * sc;
    for (const s of [-1, 1]) {
      if (hash(seed, k * 2 + (s > 0 ? 1 : 0)) < .18) continue;   // 부러져 없는 것도
      const m = [bx + px * s * .38 * sc, by + py * s * .38 * sc, h], e = [bx + px * s * .62 * sc, by + py * s * .62 * sc, .04];
      capsule([bx, by, .08], m, .045 * sc, .04 * sc, () => BONE[1], 'solid'); capsule(m, e, .04 * sc, .025 * sc, () => BONE[k & 1 ? 0 : 1], 'solid');
    }
    sphere(bx, by, .08, .07 * sc, BONE[0], 'solid');
  }
  const hx = x + ca * 1.05 * sc, hy = y + sa * 1.05 * sc;   // 머리뼈: 긴 주둥이, 움푹한 눈구멍
  capsule([hx, hy, .16 * sc], [hx + ca * .42 * sc, hy + sa * .42 * sc, .09 * sc], .16 * sc, .08 * sc, () => BONE[1], 'solid');
  sphere(hx + px * .09 * sc, hy + py * .09 * sc, .24 * sc, .05 * sc, [60, 44, 34], 'solid'); sphere(hx - px * .09 * sc, hy - py * .09 * sc, .24 * sc, .05 * sc, [60, 44, 34], 'solid');
  castShadow(x, y, .25 * sc, .7 * sc, .6);
}
DN.bleachedBones = bleachedBones;
// 마른 풀 포기: 가는 잎이 사방으로 늘어져요
function dryTuft(x, y, sc, seed) {
  for (let k = 0; k < 9; k++) { const a = hash(seed, k) * TAU, l = (.3 + hash(k, seed) * .3) * sc;
    capsule([x, y, .02], [x + Math.cos(a) * l, y + Math.sin(a) * l, (.25 + hash(seed, k + 9) * .3) * sc], .03 * sc, .01, () => k % 3 ? [196, 168, 98] : [150, 126, 70], 'solid'); }
}
DN.decorateDesert = (lo, hi, inView) => {
  // 1. 사암 후두와 탁상 바위: 열린 땅 뒤쪽 모래 언덕 위에 드문드문
  for (let gx = lo; gx <= hi; gx += 5.6) for (let gy = lo; gy <= hi; gy += 5.6) {
    const x = gx + (hash(gx, gy + 1) - .5) * 3.6, y = gy + (hash(gy + 1, gx) - .5) * 3.6;
    if (!inView(x, y)) continue;
    const d = decoD(x, y), wild = d === WILD;   // 열린 맵(12/4)의 들판에도 드문드문, 밑동은 막혀요
    if (d < 2.4 || (d > 10 && !wild) || hash(x * 1.7, y * 2.9) > (wild ? .3 : .38)) continue;
    const sc = .9 + hash(x, y) * .7;
    if (hidesWalkable(x, y, 4.2 * sc, 2.6 * sc) || OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + 2.2 * sc)) continue;
    growSpire(x, y, sc, (x * 17 + y * 5) | 0);
    spireSolid(x, y, sc, (x * 17 + y * 5) | 0, 1.2 * sc);
  }
  // 2. 가장자리: 바위·마른 덤불·풀 포기·바랜 뼈, 열린 땅엔 아주 가끔 돌멩이
  for (let gx = lo; gx <= hi; gx += 2.1) for (let gy = lo; gy <= hi; gy += 2.1) {
    const x = gx + (hash(gx, gy) - .5) * 1.6, y = gy + (hash(gy, gx) - .5) * 1.6;
    if (!inView(x, y)) continue;
    const d0 = decoD(x, y), seed = (x * 13 + y * 7) | 0, roll = hash(x * 3.3, y * 1.7);
    if (oases().some(o => Math.hypot(x - o.x, y - o.y) < o.r + 1)) continue;
    if (d0 === WILD) {   // 열린 맵의 들판: 바위·마른 덤불·풀 포기·바랜 뼈가 드문드문
      if (OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
      swayOn = false;
      if (roll < .045) growBoulder(x, y, .3 + hash(y, x) * .3, seed);
      else if (roll < .075) growThornBush(x, y, .8, seed);
      else if (roll < .11) dryTuft(x, y, 1, seed);
      else if (roll < .122) bleachedBones(x, y, hash(seed, 3) * TAU, .8, seed);
      continue;
    }
    const d = d0;
    if (d < .7) {
      if (d < -1.2 && roll < .025) sphere(x, y, .07, .13, STONE[2], 'rough');
      else if (d < -1.2 && roll < .034) dryTuft(x, y, .8, seed);
      else if (d < -2 && roll < .038) bleachedBones(x, y, hash(seed, 3) * TAU, .7, seed);
      continue;
    }
    if (OBSTACLES.some(o => o.kind === 'none' && Math.hypot(o.x - x, o.y - y) < o.r + .6)) continue;
    if (d > 1.9) { if (roll < .03) growBoulder(x, y, .4, seed); continue; }
    swayOn = false;
    const big = !hidesWalkable(x, y, 1.6);
    if (roll < .24) growBoulder(x, y, (big ? .5 : .3) + hash(y, x) * .3, seed);
    else if (roll < .42) growThornBush(x, y, big ? 1.1 : .7, seed);
    else if (roll < .6) dryTuft(x, y, big ? 1.2 : .9, seed);
    else if (roll < .66) bleachedBones(x, y, hash(seed, 3) * TAU, big ? 1 : .75, seed);
    else if (roll < .74 && big && !hidesWalkable(x, y, 2.4)) { const sc = .5 + hash(x, y) * .2; growSpire(x, y, sc, seed); spireSolid(x, y, sc, seed, .7); }
  }
  swayOn = true;
};
// 지역 랜드마크: 모래에 반쯤 묻힌 거대한 석상 머리 (눈을 감고, 금이 가고, 코가 깨졌어요)
DN.desertFeature = (x, y, r, v, sd) => {
  const R0 = r * 1.5, a = hash(sd, 1) * .8 - .4, fx = Math.cos(a + 2.36), fy = Math.sin(a + 2.36), sx = -fy, sy = fx;   // 얼굴은 화면 쪽(남서)을 봐요
  const at = (f, s, z) => [x + fx * f * R0 + sx * s * R0, y + fy * f * R0 + sy * s * R0, z * R0];
  const S = [[150, 104, 66], [186, 138, 88], [214, 170, 112], [236, 204, 150]];
  for (let z = 0; z < 1.3; z += .14) { const c = at(-.05, 0, z + .1); sphere(c[0], c[1], c[2], R0 * (.62 - z * .12) * (1 + .04 * Math.sin(z * 11)), S[1 + ((z * 7 | 0) % 2)], 'rough'); }
  const brow = at(.42, 0, 1.0); capsule(at(.38, -.36, .98), at(.38, .36, .98), R0 * .1, R0 * .1, () => S[2], 'rough');
  for (const s of [-1, 1]) { const e = at(.5, s * .2, .86); capsule(e, at(.5, s * .32, .84), R0 * .045, R0 * .03, () => [70, 46, 30], 'solid'); }   // 감은 눈
  capsule(at(.45, 0, .9), at(.66, .02, .6), R0 * .09, R0 * .12, () => S[2], 'rough');   // 코 (끝이 깨짐)
  sphere(...at(.62, .07, .58), R0 * .05, S[0], 'rough');
  capsule(at(.52, -.14, .42), at(.52, .14, .42), R0 * .05, R0 * .05, () => S[0], 'solid');   // 입술
  capsule(at(.1, -.5, .95), at(-.05, -.6, .6), R0 * .12, R0 * .08, () => S[1], 'rough');   // 귀
  capsule(at(.1, .5, .95), at(-.05, .6, .6), R0 * .12, R0 * .08, () => S[1], 'rough');
  capsule(at(-.1, -.3, 1.35), at(.28, .25, .7), R0 * .02, R0 * .02, () => [80, 52, 34], 'solid');   // 금
  for (let k = 0; k < 7; k++) { const q = hash(sd, k + 4) * TAU, dd = R0 * (.75 + hash(k, sd) * .25); sphere(x + Math.cos(q) * dd, y + Math.sin(q) * dd, .05, R0 * (.18 + hash(sd, k + 9) * .1), SANDR[3], 'solid'); }   // 둘레에 쌓인 모래
  void brow; void v;
  for (let z = .3; z < 1.3; z += .35) castShadow(x, y, z * R0, R0 * .6);
};

/* ---------- 4. 볼거리: 버려진 대상 수레 · 오아시스 · 모래에 묻힌 열주 ---------- */
const WOOD = [[84, 58, 36], [118, 84, 52], [150, 110, 70]], CANVAS = [[168, 140, 104], [206, 182, 140], [232, 214, 178]], CLAY = [[150, 84, 52], [184, 110, 66], [212, 140, 88]];
const po0 = DN.poiObstacles, bp0 = DN.buildPoi;
DN.poiObstacles = p => {
  if (!MAP.desert) return po0(p);
  const R = mapRng(p.seed);
  if (p.type === 'caravan') { p.a = R() * TAU; OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: 1.25 }); }
  else if (p.type === 'oasis') { const o = oases().find(q => q.seed === p.seed); OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: o ? o.r - .25 : 2, pass: true });
    p.palms = []; for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + R() * .9, d = (o ? o.r : 2.2) + .6 + R() * 1.2; p.palms.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, R()]); }
    for (const q of p.palms) OBSTACLES.push({ kind: 'none', x: q[0], y: q[1], r: .35 }); }
  else if (p.type === 'pillars') { p.a = R() * Math.PI; p.cols = [];
    for (let k = 0; k < 5; k++) { const t = (k - 2) * 1.7, h = k === 1 ? -1 : R() < .3 ? .8 + R() * .8 : 2.4 + R() * .9; p.cols.push([p.x + Math.cos(p.a) * t - 1.4 * Math.sin(p.a), p.y + Math.sin(p.a) * t + 1.4 * Math.cos(p.a), h]); }
    for (const c of p.cols) if (c[2] > 0) OBSTACLES.push({ kind: 'none', x: c[0], y: c[1], r: .5 }); }
};
// 대추야자: 마디진 줄기가 휘어 올라가고, 꼭대기에서 깃털 잎이 늘어져요
function growPalm(x, y, sc, seed) {
  const lean = hash(seed, 1) * TAU, L = (2.6 + hash(seed, 2) * 1.2) * sc, lx = Math.cos(lean) * .7 * sc, ly = Math.sin(lean) * .7 * sc;
  const P = t => [x + lx * t * t, y + ly * t * t, L * t];
  for (let k = 0; k < 12; k++) { const a = P(k / 12), b = P((k + 1) / 12); capsule(a, b, (.2 - k * .006) * sc, (.19 - k * .006) * sc, () => k & 1 ? [120, 88, 56] : [146, 108, 66], 'rough'); }
  const top = P(1);
  swaying(top[0], top[1], top[2], seed * 5 + 3, .6 * sc, () => {
    for (let f = 0; f < 9; f++) {   // 잎: 위로 솟았다 늘어지는 곡선, 양옆으로 작은 잎
      const a = f / 9 * TAU + hash(seed, f + 4) * .4, reach = (1.4 + hash(f, seed) * .5) * sc, ca = Math.cos(a), sa = Math.sin(a);
      let prev = top;
      for (let k = 1; k <= 6; k++) { const t = k / 6, q = [top[0] + ca * reach * t, top[1] + sa * reach * t, top[2] + (.5 * t - 1.3 * t * t) * sc];
        capsule(prev, q, .05 * sc, .035 * sc, () => [74, 112, 52], 'solid');
        if (k > 1) for (const s of [-1, 1]) capsule(q, [q[0] - sa * s * .32 * sc + ca * .1, q[1] + ca * s * .32 * sc + sa * .1, q[2] - .22 * sc], .03 * sc, .01, () => k & 1 ? [96, 140, 60] : [124, 166, 72], 'solid');
        prev = q; }
    }
    for (let k = 0; k < 5; k++) { const a = k * 1.3; sphere(top[0] + Math.cos(a) * .18 * sc, top[1] + Math.sin(a) * .18 * sc, top[2] - .25 * sc, .1 * sc, k & 1 ? [176, 96, 44] : [140, 70, 34], 'gloss'); }   // 대추 송이
  });
  castShadow(top[0], top[1], top[2], 1.5 * sc, .7); castShadow(x, y, .5, .3 * sc);
}
DN.growPalm = growPalm;
DN.buildPoi = p => {
  if (!MAP.desert) return bp0(p);
  const R = mapRng(p.seed + 7);
  if (p.type === 'caravan') {   // 바퀴 하나 빠져 기운 수레, 찢긴 천 덮개, 쏟아진 상자·항아리, 짐 끌던 낙타의 뼈
    const a = p.a, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca, tilt = .35;
    const at = (u, v, z) => [p.x + ca * u + px * v, p.y + sa * u + py * v, z + (v < 0 ? (v + .7) * tilt * .5 : 0)];
    for (let u = -1.1; u <= 1.11; u += .22) capsule(at(u, -.6, .55), at(u, .6, .55), .09, .09, () => WOOD[(u * 9 | 0) & 1 ? 1 : 2], 'solid');   // 바닥 널
    for (const v of [-.6, .6]) capsule(at(-1.15, v, .62), at(1.15, v, .62), .07, .07, () => WOOD[0], 'solid');
    for (const [u, v] of [[-.8, .62], [.8, .62]]) {   // 남은 바퀴 둘
      const c = at(u, v + .1, .42); for (let k = 0; k < 12; k++) { const q = k / 12 * TAU, q2 = (k + 1) / 12 * TAU;
        capsule([c[0] + ca * Math.cos(q) * .42, c[1] + sa * Math.cos(q) * .42, c[2] + Math.sin(q) * .42], [c[0] + ca * Math.cos(q2) * .42, c[1] + sa * Math.cos(q2) * .42, c[2] + Math.sin(q2) * .42], .05, .05, () => WOOD[0], 'solid'); }
      sphere(c[0], c[1], c[2], .08, [60, 56, 54], 'solid'); }
    capsule(at(-.8, -.75, .05), at(-.4, -1.2, .02), .38, .38, () => WOOD[1], 'solid');   // 빠진 바퀴는 옆에 누워서
    for (let k = 0; k <= 6; k++) {   // 천 덮개: 활대 위로, 한쪽은 찢겨 늘어짐
      const u = -1 + k * .33, torn = k > 3;
      let prev = null;
      for (let j = 0; j <= 8; j++) { const q = j / 8 * Math.PI, v = -Math.cos(q) * .66, z = .62 + Math.sin(q) * .9 * (torn && j > 5 ? .55 : 1); const c = at(u, v, z);
        if (prev) capsule(prev, c, .12, .12, () => CANVAS[torn ? 0 : 1 + (j & 1)], 'solid'); prev = c; }
    }
    for (let k = 0; k < 4; k++) { const u = (R() - .3) * 2.4, v = 1 + R() * .9, c = at(u, v, 0), s = .22 + R() * .12; box(c[0] - s, c[1] - s, 0, c[0] + s, c[1] + s, s * 1.6, WOOD[1 + (k & 1)], k + 3); }   // 쏟아진 상자
    for (let k = 0; k < 4; k++) { const u = (R() - .5) * 2.6, v = -1.2 - R() * .8, c = at(u, v, 0), lying = R() < .5;   // 항아리 (넘어진 것도)
      if (lying) capsule([c[0], c[1], .2], [c[0] + .45, c[1] + .2, .16], .2, .12, () => CLAY[1], 'solid');
      else { sphere(c[0], c[1], .28, .22, CLAY[1], 'solid'); capsule([c[0], c[1], .42], [c[0], c[1], .62], .1, .08, () => CLAY[2], 'solid'); } }
    bleachedBones(p.x + ca * 2.4 - px * .2, p.y + sa * 2.4 - py * .2, a, 1.1, p.seed);
    castShadow(p.x, p.y, 1, 1.5);
  } else if (p.type === 'oasis') {   // 대추야자 넷, 물가의 갈대와 바위
    for (const q of p.palms || []) growPalm(q[0], q[1], .9 + q[2] * .3, (q[0] * 31 + q[1] * 7) | 0);
    const o = oases().find(q => q.seed === p.seed);
    if (o) for (let k = 0; k < 5; k++) { const a = k * 1.4 + R(), d = o.r + .1; if (k < 3) growReeds(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, .8, (o.seed + k) | 0); else growBoulder(o.x + Math.cos(a) * (d + .3), o.y + Math.sin(a) * (d + .3), .35, k + 9); }
  } else if (p.type === 'pillars') {   // 사암 열주: 선 기둥·부러진 기둥·쓰러진 기둥, 두 기둥을 잇는 들보
    const S = [[166, 118, 74], [198, 150, 98], [226, 186, 132]];
    for (const [cx, cy, h] of p.cols || []) {
      if (h < 0) {   // 쓰러진 기둥: 마디마디 굴러 흩어짐
        for (let k = 0; k < 3; k++) { const u = k * .95 + .4, c = [cx + Math.cos(p.a + .5) * u, cy + Math.sin(p.a + .5) * u, .34]; capsule([c[0] - Math.cos(p.a + .5) * .4, c[1] - Math.sin(p.a + .5) * .4, .34], [c[0] + Math.cos(p.a + .5) * .4, c[1] + Math.sin(p.a + .5) * .4, .34], .36, .36, () => S[1 + (k & 1)], 'rough'); }
        continue;
      }
      box(cx - .55, cy - .55, 0, cx + .55, cy + .55, .3, S[0], 5);   // 주춧돌
      for (let z = .3; z < h; z += .22) sphere(cx, cy, z, .4 - (z > h - .3 ? .05 : 0), S[((z / .22) | 0) % 2 ? 1 : 2], 'rough');   // 홈 파인 기둥
      if (h > 2) box(cx - .5, cy - .5, h, cx + .5, cy + .5, h + .28, S[2], 6);   // 머리
      else sphere(cx + .1, cy, h + .1, .3, S[1], 'rough');   // 부러진 끝
      for (let z = .4; z < h; z += .5) castShadow(cx, cy, z, .45);
    }
    const c0 = (p.cols || []).filter(c => c[2] > 2);
    if (c0.length >= 2) { const [a, b] = c0; const z = Math.min(a[2], b[2]) + .28; box(Math.min(a[0], b[0]) - .4, Math.min(a[1], b[1]) - .4, z, Math.max(a[0], b[0]) + .4, Math.max(a[1], b[1]) + .4, z + .35, S[1], 8); }
    for (let k = 0; k < 6; k++) sphere(p.x + (R() - .5) * 5, p.y + (R() - .5) * 5, .08, .12 + R() * .14, S[1], 'rough');   // 부스러기
  }
};

/* ---------- 5. 하늘: 바람에 날리는 모래 줄 ---------- */
DN.SKY = Object.assign(DN.SKY || {}, {
  sand() {
    if (STILL) return;
    const t = G.time, a = [], b = [], storm = G.sandStorm || 0;
    const n = 54 + Math.round(storm * 90);
    for (let k = 0; k < n; k++) {
      const sp = 70 + hash(k, 1) * 90 + storm * 80, len = 2 + Math.floor(hash(k, 4) * 4 + storm * 4);
      const x = ((hash(k, 2) * (W + 60) + t * sp) % (W + 60)) - 30, y = ((hash(k, 3) * H + t * sp * .22 + Math.sin(t * 1.7 + k) * 4) % H + H) % H;
      const L = hash(k, 5) < .3 ? b : a;
      for (let j = 0; j < len; j++) L.push([(x - j) | 0, (y - j * .22) | 0]);
    }
    drawDots(a, rgb(222, 186, 124)); drawDots(b, rgb(250, 228, 180));
  },
});
})();

/* ======================================================================================================
   모래 바다의 몹: 모래 전갈(파고들었다 튀어나와요) · 모래 독사(머리만 내밀고 독을 뱉어요) · 개미지옥(정예, 깔때기로 빨아들여요)
   · 낙타 도적 떼(창기병·궁기병·두목: 길을 따라 떼로 돌아다니다 달려들어요)
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, SANDR = DN.SANDR;
Object.assign(DN.MOBS, {
  scorp:       { hp: .78, r: .55 },
  viper:       { hp: .5, r: .45 },
  camellancer: { hp: 1.15, r: .72 },
  camelarcher: { hp: .9, r: .72 },
});
Object.assign(DN.MOB_SCALE, { scorp: 1.45, viper: 1.5, camellancer: 1.3, camelarcher: 1.3, antlion: 1.3 });
Object.assign(DN.MOB_NAMES, { scorp: '모래 전갈', viper: '모래 독사', camellancer: '낙타 창기병', camelarcher: '낙타 궁기병', antlion: '개미지옥' });
DN.ELITE[10] = { dn: 'antlion', name: '개미지옥', r: 1 };
const DESERT = new Set(['scorp', 'viper', 'camellancer', 'camelarcher', 'antlion']);
const isCamel = e => e.dn === 'camellancer' || e.dn === 'camelarcher';
DN.isCamel = isCamel;
const face = (e, a, r, dt) => { e.yaw += clamp(angDiff(a, e.yaw), -r * dt, r * dt); };
// 걸음: 벽이면 옆으로 미끄러져요 (땅속에서도 벽은 못 지나가요)
function step(e, a, v, r = .4) {
  for (const da of [0, .7, -.7, 1.4, -1.4]) { const nx = e.x + Math.cos(a + da) * v, ny = e.y + Math.sin(a + da) * v; if (canStand(nx, ny, r)) { e.x = nx; e.y = ny; e.stride = (e.stride || 0) + v * 6; return true; } }
  return false;
}
const hitP = (e, mul, strong, push) => DN.gobHit(e, mul, strong, push);
function say(e, what, v = .5) { if (G.time - (e._sayT || -9) < .6) return; e._sayT = G.time; sound(what, v); }
const near = (x, y, r) => clamp(1.3 - Math.hypot(G.player.x - x, G.player.y - y) / r, .2, 1);
function sandBurst(x, y, k = 1, o = {}) {   // 모래가 확 터져 올라요
  pfx('dirt-explosion', x, y, { r: .9 * k, life: .55, palette: o.pal || SAND_PAL });
  dustRing(x, y, Math.round(8 * k), .55 * k, SANDR[3]);
  for (let j = 0; j < 10 * k; j++) { const a = Math.random() * TAU, v = 1 + Math.random() * 2.5 * k; G.sparks.push({ x, y, z: .1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 3 * k, t: 0, life: .5 + Math.random() * .3, color: SANDR[2 + (j % 3)], small: j % 3 > 0 }); }
}
const SAND_PAL = ['#3c2414', '#784826', '#a8703c', '#d0a060', '#ecc888', '#fae6b8', '#ffffff'];
DN.SAND_PAL = SAND_PAL; DN.sandBurst = sandBurst;
// 땅속을 지나가는 자리: 모래가 불룩 솟고 알갱이가 튀어요
function wake(e, dt, k = 1) {
  if (Math.random() < dt * 22 * k) { const a = Math.random() * TAU; G.sparks.push({ x: e.x + Math.cos(a) * .25, y: e.y + Math.sin(a) * .25, z: .05, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2, vz: 1.2 + Math.random() * 1.5, t: 0, life: .4, color: SANDR[2 + (Math.random() * 3 | 0)], small: true }); }
  const L = e.trail || (e.trail = []); if (!L.length || Math.hypot(L[L.length - 1][0] - e.x, L[L.length - 1][1] - e.y) > .35) { L.push([e.x, e.y, G.time]); if (L.length > 14) L.shift(); }
}
const busyN = (dn, states) => G.enemies.filter(o => o.dn === dn && alive(o) && states.includes(o.state)).length;

/* ---------- 모래 전갈: 땅속을 파고 다가와 모래를 터뜨리며 솟아올라요. 위에선 집게 두 번·꼬리 독침, 한참 싸우면 다시 파고들어요 ---------- */
const SC = { riseW: .6, rise: .36, pinchW: .38, pinch: .24, stingW: .62, sting: .26, burrowW: .55 };
function aiScorp(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'under') {
    if (e.sub === 'lurk') { if (Math.random() < dt * .6) wake(e, dt, .4); if (e.awake) { e.sub = 'dig'; e.t = 3.5 + Math.random(); } return; }
    if (e.sub === 'dig') {   // 모래 속으로 다가와요 (조금 비스듬히)
      const a = Math.atan2(dy, dx) + Math.sin(G.time * 2 + e.bob) * .35; face(e, a, 6, dt);
      if (dist > 1.3) step(e, e.yaw, 5 * spd * dt, .35); wake(e, dt);
      if (Math.random() < dt * 1.2) sound('sand_dig', .25 * near(e.x, e.y, 14));
      if ((dist < 1.5 || e.t <= 0) && busyN('scorp', ['riseW']) < 2 && !G.over) { e.sub = 'riseW'; e.t = SC.riseW; sound('sand_rumble', .5 * near(e.x, e.y, 12)); }
      return;
    }
    if (e.sub === 'riseW') { wake(e, dt, 2.5); if (e.t <= 0) { e.state = 'rise'; e.sub = null; e.t = SC.rise; e.hitPlayer = false; e.trail = null; sandBurst(e.x, e.y, 1); sound('sand_burst', .7 * near(e.x, e.y, 12)); say(e, 'scorp_hiss', .5); } return; }
    return;
  }
  if (e.state === 'rise') {
    if (!e.hitPlayer && dist < 1.45 && p.roll <= 0 && !G.over) { e.hitPlayer = true; hitP(e, 1.05, true, 4); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = .5; e.upT0 = G.time; e.hpUp = e.hp; }
    return;
  }
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.state === 'chase') {
    e.cd -= dt; face(e, Math.atan2(dy, dx), 7, dt);
    if (dist > 1.4) step(e, Math.atan2(dy, dx), 2.9 * spd * dt, .45);
    if (Math.random() < dt * .3) say(e, 'scorp_click', .3);
    const up = G.time - (e.upT0 || 0);
    if ((up > 6 + (e.bob % 2) || e.hp < (e.hpUp || e.maxHp) - e.maxHp * .35) && e.cd < .3) { e.state = 'burrowW'; e.t = SC.burrowW; sound('sand_dig', .6); return; }
    if (e.cd <= 0 && dist < 2.2 && !G.over) {
      if (Math.random() < .4 && dist < 2.1) { e.state = 'stingW'; e.t = SC.stingW; say(e, 'scorp_hiss', .55); }
      else { e.state = 'pinchW'; e.t = SC.pinchW; e.snaps = 2; }
    }
  } else if (e.state === 'pinchW') { face(e, Math.atan2(dy, dx), 10, dt); if (e.t <= 0) { e.state = 'pinch'; e.t = SC.pinch; e.hitPlayer = false; sound('scorp_snap', .55); } }
  else if (e.state === 'pinch') {
    step(e, e.yaw, 3.4 * spd * dt, .45);
    if (!e.hitPlayer && dist < e.r + .95 && p.roll <= 0 && !G.over && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < 1.1) { e.hitPlayer = true; hitP(e, .62, false); }
    if (e.t <= 0) { if (--e.snaps > 0) { e.state = 'pinchW'; e.t = .14; } else { e.state = 'chase'; e.cd = 1 + Math.random() * .6; } }
  } else if (e.state === 'stingW') { face(e, Math.atan2(dy, dx), 9, dt); if (e.t <= 0) { e.state = 'sting'; e.t = SC.sting; e.hitPlayer = false; sound('scorp_sting', .6); } }
  else if (e.state === 'sting') {
    step(e, e.yaw, 4.2 * spd * dt * (e.t > .12 ? 1 : 0), .45);
    if (!e.hitPlayer && dist < e.r + 1.35 && p.roll <= 0 && !G.over && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < .8) { e.hitPlayer = true; hitP(e, .95, true); DN.poison(2.6, e.lvl, 1.1); pfx('acid-splash', p.x, p.y, { r: .5, life: .35, palette: DN.POISON_PAL }); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.3 + Math.random() * .6; }
  } else if (e.state === 'burrowW') {
    if (Math.random() < dt * 30) wake(e, dt, 3);
    if (e.t <= 0) { e.state = 'under'; e.sub = 'dig'; e.t = 2.2 + Math.random() * 1.5; sandBurst(e.x, e.y, .6); e.yaw += Math.PI * (Math.random() - .5); }
  }
}

/* ---------- 모래 독사: 늘 모래 속을 헤엄치다 5~7칸 떨어진 곳에서 머리를 쳐들고 독을 뱉어요. 다가오면 물고, 맞으면 숨기도 ---------- */
function aiViper(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  if (e.state === 'under') {
    if (e.sub === 'lurk') { if (e.awake) { e.sub = 'swim'; e.t = 1.6; } return; }
    if (e.sub === 'swim') {   // 노리는 자리로: 플레이어 둘레 5~7칸
      if (e.goal == null || e.t <= 0) { const a = Math.atan2(-dy, -dx) + (Math.random() - .5) * 2.4, d = 5 + Math.random() * 2; e.goal = [p.x + Math.cos(a) * d, p.y + Math.sin(a) * d]; e.t = 2.4; }
      const gx = e.goal[0] - e.x, gy = e.goal[1] - e.y, gd = Math.hypot(gx, gy); face(e, Math.atan2(gy, gx) + Math.sin(G.time * 9) * .5, 8, dt);
      if (gd > .4) { if (!step(e, e.yaw, 6 * spd * dt, .3)) e.goal = null; } wake(e, dt, .7);
      if ((gd < .5 || e.t <= .2) && dist > 2.5 && busyN('viper', ['up', 'spitW', 'popW']) < 3) { e.sub = 'popW'; e.t = .42; sound('sand_hiss', .4 * near(e.x, e.y, 12)); }
      return;
    }
    if (e.sub === 'popW') { wake(e, dt, 2); if (e.t <= 0) { e.state = 'up'; e.sub = null; e._popAt = G.time; e.t = 3.2; e.spits = 2; e.cd = .35; e.trail = null; sandBurst(e.x, e.y, .55); say(e, 'viper_hiss', .5); } }
    return;
  }
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'up'; e.t = 1.5; e.gauge = 0; e.lock = 10; } return; }
  if (e.hp < (e.hpSeen ?? e.hp) && (e.state === 'up' || e.state === 'spitW') && Math.random() < .35) { e.hpSeen = e.hp; e.state = 'sinkW'; e.t = .16; return; }   // 맞으면 놀라 숨기도 해요
  e.hpSeen = e.hp;
  if (e.state === 'up') {
    face(e, Math.atan2(dy, dx), 6, dt); e.cd -= dt;
    if (dist < 1.9 && e.cd <= .2 && !G.over) { e.state = 'biteW'; e.t = .3; say(e, 'viper_hiss', .6); return; }
    if (e.cd <= 0 && e.spits > 0 && dist < 10 && !G.over) { e.state = 'spitW'; e.t = .5; return; }
    if (e.t <= 0 || (e.spits <= 0 && e.cd <= 0)) { e.state = 'sinkW'; e.t = .3; }
  } else if (e.state === 'spitW') {
    face(e, Math.atan2(dy, dx), 10, dt);
    if (e.t <= 0) {
      e.state = 'up'; e.spits--; e.cd = 1.1; e.t = Math.max(e.t, 1.2);
      const a = Math.atan2(dy, dx), lead = Math.min(.5, dist / 12);
      DN.shoot({ x: e.x + Math.cos(a) * .4, y: e.y + Math.sin(a) * .4, z: 1, arc: true, sx: e.x, sy: e.y, tx: p.x + (p.vx || 0) * lead, ty: p.y + (p.vy || 0) * lead, life: .55 + dist * .045, hgt: 1.6, kind: 'poison', lvl: e.lvl, mul: .7 });
      sound('viper_spit', .6);
    }
  } else if (e.state === 'biteW') { face(e, Math.atan2(dy, dx), 12, dt); if (e.t <= 0) { e.state = 'bite'; e.t = .2; e.hitPlayer = false; sound('scorp_snap', .45); } }
  else if (e.state === 'bite') {
    if (!e.hitPlayer && dist < e.r + 1.2 && p.roll <= 0 && !G.over) { e.hitPlayer = true; hitP(e, .8, false); DN.poison(2.2, e.lvl); }
    if (e.t <= 0) { e.state = 'up'; e.cd = .9; }
  } else if (e.state === 'sinkW') { if (e.t <= 0) { e.state = 'under'; e.sub = 'swim'; e.goal = null; e.t = 1.4 + Math.random(); sandBurst(e.x, e.y, .4); sound('sand_dig', .4); } }
}

/* ---------- 개미지옥 (정예): 깔때기 모래 구덩이 가운데 숨어 들어오는 걸 빨아들이고 큰 턱으로 물어요. 멀면 모래 덩이를 던지고, 반쯤 다치면 옮겨 가요 ---------- */
const PIT_R = 3.4;
function aiAntlion(e, dt, dx, dy, dist, spd) {
  const p = G.player;
  e.pitK = clamp((e.pitK || 0) + dt * (e.state === 'under' && e.sub === 'move' ? -1.5 : .9), 0, 1);
  if (e.state === 'under') {
    if (e.sub === 'lurk') { if (e.awake) { e.state = 'pit'; e.cd = 1; } return; }
    if (e.sub === 'move') {   // 다른 자리로 파고 가요
      if (!e.goal) { for (let k = 0; k < 30; k++) { const a = Math.random() * TAU, d = 5 + Math.random() * 3, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (canStand(x, y, 1.4) && mapDist(x, y) < -1.5) { e.goal = [x, y]; break; } } e.goal = e.goal || [e.x, e.y]; }
      const gx = e.goal[0] - e.x, gy = e.goal[1] - e.y, gd = Math.hypot(gx, gy); face(e, Math.atan2(gy, gx), 6, dt);
      if (gd > .3) step(e, e.yaw, 5.5 * spd * dt, .5); wake(e, dt, 2);
      if (gd < .4 || e.t <= 0) { e.state = 'pit'; e.sub = null; e.goal = null; e.cd = 1.2; e.trail = null; sandBurst(e.x, e.y, 1.2); sound('sand_burst', .7 * near(e.x, e.y, 14)); }
    }
    return;
  }
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'pit'; e.gauge = 0; e.lock = 10; } return; }
  if (e.state === 'pit') {
    e.cd -= dt; face(e, Math.atan2(dy, dx), 4, dt);
    if (!e.moved && e.hp < e.maxHp * .5) { e.moved = true; e.state = 'under'; e.sub = 'move'; e.t = 3; sound('sand_dig', .7); setStatus('개미지옥이 모래 속으로 옮겨 가요!', 1.6); return; }
    if (dist < 1.9 && e.cd <= .4 && !G.over) { e.state = 'snapW'; e.t = .45; sound('antlion_click', .7); return; }
    if (e.cd <= 0 && dist > 3.4 && dist < 10 && !G.over) { e.state = 'tossW'; e.t = .55; return; }
  } else if (e.state === 'snapW') { face(e, Math.atan2(dy, dx), 12, dt); if (e.t <= 0) { e.state = 'snap'; e.t = .24; e.hitPlayer = false; sound('antlion_snap', .8); } }
  else if (e.state === 'snap') {
    if (!e.hitPlayer && dist < 2.1 && p.roll <= 0 && !G.over) { e.hitPlayer = true; hitP(e, 1.3, true, 3); pfx('blunt-hit', p.x, p.y, { r: .6, life: .3 }); }
    if (e.t <= 0) { e.state = 'pit'; e.cd = 1.2; }
  } else if (e.state === 'tossW') {
    face(e, Math.atan2(dy, dx), 8, dt);
    if (e.t <= 0) {
      e.state = 'pit'; e.cd = 2.6 + Math.random();
      for (let k = 0; k < 3; k++) { const a = Math.random() * TAU, r = k ? .8 + Math.random() * 1.4 : 0;
        later(k * .12, () => DN.shoot({ x: e.x, y: e.y, z: .6, arc: true, sx: e.x, sy: e.y, tx: p.x + Math.cos(a) * r, ty: p.y + Math.sin(a) * r, life: .75 + dist * .03, hgt: 2.6, kind: 'clod', lvl: e.lvl, mul: .9 })); }
      sound('sand_throw', .6); sandBurst(e.x, e.y, .5);
    }
  }
}
// 깔때기: 안에 들어오면 가운데로 끌려가요 (구르면 안 끌려요)
function pitsTick(dt) {
  const p = G.player; let inPit = false;
  for (const e of G.enemies) {
    if (e.dn !== 'antlion' || e.state === 'dead' || !(e.pitK > .3) || !e.awake) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), R = PIT_R * e.pitK;
    if (d > R || d < .6 || G.over) continue;
    inPit = true;
    if (p.roll > 0) continue;
    const pull = (1.4 + (1 - d / R) * 2.6) * dt, nx = p.x + dx / d * pull, ny = p.y + dy / d * pull;
    if (canStand(nx, ny, .3)) { p.x = nx; p.y = ny; }
    if (!G.pitSaid) { G.pitSaid = true; setStatus('개미지옥에 빨려 들어가요! 구르기로 빠져나가요', 2.2); }
  }
  if (inPit && Math.random() < dt * 3) sound('sand_pour', .3);
  return inPit;
}

/* ---------- 낙타 도적 떼: 길을 따라 떼로 돌아다니다(먼지 구름), 가까이 오면 뿔나팔을 불고 달려들어요 ---------- */
// 길 그래프: 길 조각 둘이 이어진 빈터 사이를 이어요 (map.js link가 [a, m], [m, b]로 넣어요)
function roads() {
  if (MAP._roads) return MAP._roads;
  const C = MAP.clearings, at = pt => C.findIndex(c => Math.abs(c.x - pt[0]) < .01 && Math.abs(c.y - pt[1]) < .01), N = C.map(() => []);
  const room = MAP.bossGate ? MAP.bossGate.room : null, inRoom = c => room && Math.hypot(c.x - room.x, c.y - room.y) < room.r + 1;
  for (let k = 0; k + 1 < MAP.paths.length; k++) {
    const A = MAP.paths[k], B = MAP.paths[k + 1]; if (A[1] !== B[0]) continue;
    const i = at(A[0]), j = at(B[1]); if (i < 0 || j < 0 || i === j || inRoom(C[i]) || inRoom(C[j])) continue;
    N[i].push({ to: j, via: A[1] }); N[j].push({ to: i, via: A[1] });
  }
  return (MAP._roads = { C, N });
}
const BAND_FORM = [[0, 0], [-1.8, -1.5], [-1.8, 1.5], [-3.6, -.4], [-3.6, 2.2], [-3.4, -2.6]];
function newBand(c0, L, n, R) {
  const band = { id: Math.random(), node: c0, home: c0, route: [], members: [], engaged: false, lostT: 0 };
  for (let k = 0; k < n; k++) {
    const t = k === 0 || R() < .5 ? 'camellancer' : 'camelarcher', c = roads().C[c0];
    let x = c.x, y = c.y; for (let q = 0; q < 30; q++) { const a = R() * TAU, d = R() * (c.r - 1.5); if (canStand(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, .9)) { x = c.x + Math.cos(a) * d; y = c.y + Math.sin(a) * d; break; } }
    spawnEnemy(t, x, y, L + (k === 0 ? 1 : 0)); const e = G.enemies[G.enemies.length - 1];
    e.band = band; e.slot = k; band.members.push(e);
    if (k === 0) { e.chief = true; e.ename = '도적 두목'; e.labelZ = 4.6; e.hp = e.maxHp = Math.round(e.maxHp * 1.7); e.dn = 'camellancer'; }
  }
  if (band.members.length && band.members.every(m => m.dn === 'camellancer') && n > 2) { const m = band.members[n - 1]; m.dn = 'camelarcher'; m.type = 'camelarcher'; }
  (G.dnBands || (G.dnBands = [])).push(band);
  return band;
}
function bandNext(b) {
  const { C, N } = roads(), nb = N[b.node]; if (!nb || !nb.length) return;
  const opts = nb.filter(q => q.to !== b.prev); const q = (opts.length ? opts : nb)[Math.floor(Math.random() * (opts.length || nb.length))];
  b.prev = b.node; b.node = q.to; b.route = [q.via, [C[q.to].x, C[q.to].y]];
}
function bandsTick(dt) {
  const p = G.player;
  for (const b of G.dnBands || []) {
    b.members = b.members.filter(m => m.state !== 'dead');
    if (!b.members.length) continue;
    const L = b.members.find(m => m.chief) || b.members[0];
    const awake = b.members.some(m => m.awake || (!G.over && !MAP.town && Math.hypot(p.x - m.x, p.y - m.y) < 11));
    if (awake && !b.engaged) {   // 떼가 알아챘어요: 모두 깨어 뿔나팔
      b.engaged = true; b.lostT = 0;
      for (const m of b.members) { if (!m.awake) { m.awake = true; m.cd = .6 + Math.random() * .8; } m.state = 'chase'; }
      sound('horn_blow', .8 * near(L.x, L.y, 26)); setStatus('낙타 도적 떼가 달려와요! 한 마리씩 떼어 놓고 싸워요', 2.4);
      if (b.members.length > 1) for (const m of b.members) m.hasteT = 4;
    }
    if (b.engaged) {   // 멀리 떠나면 다시 길로 돌아가요
      const d = Math.hypot(p.x - L.x, p.y - L.y);
      b.lostT = d > 26 || MAP.town ? b.lostT + dt : 0;
      if (b.lostT > 5) { b.engaged = false; for (const m of b.members) { m.awake = false; m.state = 'chase'; m.hp = m.maxHp; m.hasteT = 0; } const { C } = roads(); b.node = C.reduce((bi, c, i) => Math.hypot(c.x - L.x, c.y - L.y) < Math.hypot(C[bi].x - L.x, C[bi].y - L.y) ? i : bi, 0); b.route = [[C[b.node].x, C[b.node].y]]; }
      continue;
    }
    // 길 따라 가기: 우두머리는 다음 빈터로, 나머지는 쐐기 모양으로 뒤따라요
    if (!b.route.length) bandNext(b);
    const tg = b.route[0]; if (!tg) continue;
    const gx = tg[0] - L.x, gy = tg[1] - L.y, gd = Math.hypot(gx, gy);
    if (gd < 1.2) { b.route.shift(); continue; }
    face(L, Math.atan2(gy, gx), 2.2, dt);
    if (!step(L, L.yaw, 3.4 * dt, .6)) { L.yaw += 1.2; b.route = []; }
    for (const m of b.members) {
      if (m === L) continue;
      const o = BAND_FORM[m.slot % BAND_FORM.length], ca = Math.cos(L.yaw), sa = Math.sin(L.yaw);
      let tx = L.x + ca * o[0] - sa * o[1], ty = L.y + sa * o[0] + ca * o[1];
      if (!canStand(tx, ty, .6)) { tx = L.x - ca * (1.6 + m.slot * .9); ty = L.y - sa * (1.6 + m.slot * .9); }
      const mx = tx - m.x, my = ty - m.y, md = Math.hypot(mx, my);
      if (md > .25) { face(m, Math.atan2(my, mx), 4, dt); step(m, Math.atan2(my, mx), Math.min(md, (3.4 + Math.min(2, md) * 1.2) * dt), .6); }
      else face(m, L.yaw, 3, dt);
    }
    // 먼지 구름: 떼가 지나가는 자리마다
    for (const m of b.members) if (Math.random() < dt * 6) G.sparks.push({ x: m.x - Math.cos(m.yaw) * .8 + (Math.random() - .5) * .6, y: m.y - Math.sin(m.yaw) * .8 + (Math.random() - .5) * .6, z: .1, vx: -Math.cos(m.yaw) * .6, vy: -Math.sin(m.yaw) * .6, vz: .5 + Math.random() * .6, t: 0, life: .9, color: SANDR[3], small: false });
    if (Math.random() < dt * .8 && Math.hypot(p.x - L.x, p.y - L.y) < 22) sound('hoof_trot', .35 * near(L.x, L.y, 22));
  }
  G.dnBands = (G.dnBands || []).filter(b => b.members.length);
}
// 창기병: 멀리 돌아 자리를 잡고 → 창을 내리고(예고 줄) → 일직선으로 내달려 지나가고 → 크게 돌아 다시. 바로 옆이면 창으로 찌르기
// 궁기병: 6~9칸을 두고 둘레를 빙빙 돌며 활을 당겨(예고 줄) 쏘고, 다가오면 달아나요
const CA = { chargeW: .62, charge: 1.05, wheel: 1.1, stabW: .42, stab: .2, drawW: .6 };
function aiCamel(e, dt, dx, dy, dist, spd) {
  const p = G.player, Hk = e.hasteT > 0 ? 1.25 : 1; if (e.hasteT > 0) e.hasteT -= dt;
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.dn === 'camelarcher') {
    if (e.state === 'chase') {
      e.cd -= dt * Hk;
      if (e.side == null) e.side = Math.random() < .5 ? -1 : 1;
      const want = dist < 4 ? 1.6 : dist > 9 ? -1 : 0, a = Math.atan2(dy, dx) + Math.PI + e.side * (1.35 - want * .45);
      const tx = p.x + Math.cos(a) * 7.5, ty = p.y + Math.sin(a) * 7.5, mv = Math.atan2(ty - e.y, tx - e.x);
      face(e, mv, 3.2, dt); if (!step(e, e.yaw, (dist < 4 ? 6.2 : 4.6) * spd * Hk * dt, .6)) e.side = -e.side;
      if (e.cd <= 0 && dist < 11 && dist > 2.5 && !G.over) { e.state = 'drawW'; e.t = CA.drawW; e.aim = Math.atan2(dy, dx); sound('bow_draw', .45 * near(e.x, e.y, 14)); }
    } else if (e.state === 'drawW') {   // 서서 활을 당겨요: 화살 줄이 나를 따라와요
      e.aim = e.aim + clamp(angDiff(Math.atan2(dy, dx), e.aim), -2 * dt, 2 * dt); face(e, e.aim + .9 * (e.side || 1), 3, dt);
      if (e.t <= 0) {
        e.state = 'chase'; e.cd = 1.6 + Math.random() * .8;
        const vol = e.band && e.band.members.some(m => m.chief && m.state !== 'dead') && Math.random() < .35;
        for (const s of vol ? [-.16, 0, .16] : [0]) { const a = e.aim + s; G.foeArrows.push({ x: e.x + Math.cos(a) * .6, y: e.y + Math.sin(a) * .6, dx: Math.cos(a), dy: Math.sin(a), t: 0, lvl: e.lvl, src: 'normal' }); }
        sound('bow_shot', .55 * near(e.x, e.y, 14));
      }
    }
    return;
  }
  // 창기병 (두목도)
  if (e.state === 'chase') {
    e.cd -= dt * Hk;
    if (e.chief && !e.rallied && e.hp < e.maxHp * .6) { e.rallied = true; e.state = 'rally'; e.t = 1.1; return; }
    if (dist < 2.1 && e.cd <= .6 && !G.over) { e.state = 'stabW'; e.t = CA.stabW; return; }
    // 내달릴 자리 잡기: 나를 기준으로 7~9칸 떨어진 곳을 돌아요
    if (e.side == null) e.side = Math.random() < .5 ? -1 : 1;
    const a = Math.atan2(-dy, -dx) + e.side * .9, tx = p.x + Math.cos(a) * 8, ty = p.y + Math.sin(a) * 8, mv = Math.atan2(ty - e.y, tx - e.x);
    face(e, dist > 6 ? Math.atan2(dy, dx) : mv, 3, dt); step(e, e.yaw, 5 * spd * Hk * dt, .6);
    if (e.cd <= 0 && dist > 4.5 && dist < 12 && !G.over && Math.abs(angDiff(Math.atan2(dy, dx), e.yaw)) < .9) {
      const busy = G.enemies.filter(o => o !== e && o.dn === 'camellancer' && (o.state === 'chargeW' || o.state === 'charge')).length;
      if (busy < 1 || (e.chief && busy < 2)) { e.state = 'chargeW'; e.t = CA.chargeW; e.aim = Math.atan2(dy, dx); say(e, 'camel_grunt', .6); sound('bandit_yell', .5 * near(e.x, e.y, 16)); }
    }
  } else if (e.state === 'chargeW') { e.aim += clamp(angDiff(Math.atan2(dy, dx), e.aim), -1.5 * dt, 1.5 * dt); face(e, e.aim, 8, dt); if (e.t <= 0) { e.state = 'charge'; e.t = CA.charge; e.hitPlayer = false; e.yaw = e.aim; sound('camel_charge', .7 * near(e.x, e.y, 16)); } }
  else if (e.state === 'charge') {
    const v = 11.5 * spd * Hk * dt, nx = e.x + Math.cos(e.yaw) * v, ny = e.y + Math.sin(e.yaw) * v;
    if (canStand(nx, ny, .6)) { e.x = nx; e.y = ny; e.stride = (e.stride || 0) + v * 6; } else { e.t = 0; G.shake = Math.max(G.shake, .1); sandBurst(e.x + Math.cos(e.yaw) * .8, e.y + Math.sin(e.yaw) * .8, .6); }
    if (Math.random() < dt * 30) G.sparks.push({ x: e.x - Math.cos(e.yaw) * .8, y: e.y - Math.sin(e.yaw) * .8, z: .1, vx: -Math.cos(e.yaw) * 2 + (Math.random() - .5), vy: -Math.sin(e.yaw) * 2 + (Math.random() - .5), vz: 1 + Math.random(), t: 0, life: .6, color: SANDR[3 + (Math.random() * 2 | 0)], small: Math.random() < .5 });
    if (!e.hitPlayer && dist < e.r + .8 && p.roll <= 0 && !G.over) {
      e.hitPlayer = true; hitP(e, 1.35, true, 0);
      if (!(p.steadyT > 0)) { const s = Math.sign(angDiff(Math.atan2(dy, dx), e.yaw)) || 1, k = e.yaw + s * 1.2; p.vx += Math.cos(k) * 9; p.vy += Math.sin(k) * 9; }
      sound('lance_hit', .8); fsKick(e.yaw, 3); G.shake = Math.max(G.shake, .22);
    }
    if (e.t <= 0) { e.state = 'wheel'; e.t = CA.wheel; e.side = Math.random() < .5 ? -1 : 1; }
  } else if (e.state === 'wheel') {   // 크게 돌아 다시 자리 잡기
    e.yaw += e.side * 2.6 * dt; step(e, e.yaw, 6.5 * spd * dt * (e.t / CA.wheel + .3), .6);
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1 + Math.random() * 1.2; }
  } else if (e.state === 'stabW') { face(e, Math.atan2(dy, dx) + .5, 8, dt); if (e.t <= 0) { e.state = 'stab'; e.t = CA.stab; e.hitPlayer = false; sound('gd_stab', .55); } }
  else if (e.state === 'stab') {
    if (!e.hitPlayer && dist < e.r + 1.5 && p.roll <= 0 && !G.over) { e.hitPlayer = true; hitP(e, .9, false, 3); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = .8 + Math.random() * .6; }
  } else if (e.state === 'rally') {   // 두목: 창을 치켜들고 외치면 떼가 빨라져요
    if (e.t < .7 && !e.yelled) { e.yelled = true; sound('horn_blow', .9 * near(e.x, e.y, 20)); for (const m of (e.band ? e.band.members : [])) if (m.state !== 'dead') { m.hasteT = 6; m.flash = .12; }
      pfx('mana-burst', e.x, e.y, { r: 1.2, life: .6, palette: SAND_PAL }); setStatus('도적 두목이 외쳐요! 떼가 빨라져요', 2); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = .4; }
  }
}

/* ---------- 몹 갈래 ---------- */
const sp0 = DN.spawned;
DN.spawned = (e, type0) => {
  sp0(e, type0);
  if (e.dn === 'scorp' || e.dn === 'viper') { e.state = 'under'; e.sub = 'lurk'; }
  else if (isCamel(e)) e.labelZ = 3.9;
  else if (e.dn === 'antlion') { e.state = 'under'; e.sub = 'lurk'; e.pitK = 1; e.noclip = true; }
};
const rs1 = DN.restState;
DN.restState = e => { if (e.dn === 'scorp' || e.dn === 'viper' || e.dn === 'antlion') { e.sub = 'lurk'; e.trail = null; e.goal = null; return 'under'; } return rs1 ? rs1(e) : null; };
const ai1 = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (!DESERT.has(e.dn)) return ai1(e, dt, dx, dy, dist, spd);
  if (e.dn === 'scorp') aiScorp(e, dt, dx, dy, dist, spd);
  else if (e.dn === 'viper') aiViper(e, dt, dx, dy, dist, spd);
  else if (e.dn === 'antlion') aiAntlion(e, dt, dx, dy, dist, spd);
  else aiCamel(e, dt, dx, dy, dist, spd);
};
const de1 = DN.death;
DN.death = e => {
  if (!DESERT.has(e.dn)) return de1(e);
  if (isCamel(e)) { sound('camel_die', .8); sandBurst(e.x, e.y, .9); }
  else if (e.dn === 'antlion') { sound('antlion_die', 1); sandBurst(e.x, e.y, 1.4); }
  else { sound(e.dn === 'viper' ? 'viper_hiss' : 'scorp_die', .6); sandBurst(e.x, e.y, .5); }
};
const tk1 = DN.tick;
DN.tick = dt => {
  tk1(dt); if (!MAP.desert) return;
  bandsTick(dt);
  const inPit = pitsTick(dt), p = G.player;
  if (p && inPit) p.webK = (p.webK || 1) * .75;
  if (p && p.sandT > 0) { p.sandT -= dt; p.webK = (p.webK || 1) * .7; }   // 모래 덩이에 맞으면 잠깐 느려요
  if (DN.whaleTick) DN.whaleTick(dt);
};
const rs2 = DN.reset;
DN.reset = () => { rs2(); if (!window.GALLERY) for (const b of G.dnBands || []) { b.engaged = false; b.route = []; b.node = b.home; b.lostT = 0; } };
const pp1 = DN.populated;
DN.populated = Z => {
  if (!Z || !MAP.desert) return pp1(Z);
  G.dnBands = [];
  const R = Math.random, L = Math.min(LV_CAP, areaLevel(MAP.zone)), { C, N } = roads();
  const start = MAP.lanterns[0] || C[0], ok = C.map((c, i) => N[i].length && Math.hypot(c.x - start.x, c.y - start.y) > 22 && (!MAP.bossGate || Math.hypot(c.x - MAP.bossGate.room.x, c.y - MAP.bossGate.room.y) > MAP.bossGate.room.r + 6) ? i : -1).filter(i => i >= 0);
  const nb = MAP.bossGate ? 2 : 3;
  for (let k = 0; k < nb && ok.length; k++) { const i = ok.splice(Math.floor(R() * ok.length), 1)[0]; newBand(i, L, 4 + (R() < .5 ? 1 : 0), R); }
};
DN.roads = roads; DN.aiCamel = aiCamel; DN.PIT_R = PIT_R;
})();

/* ======================================================================================================
   모래 바다의 몹 그리기: 땅속 둔덕 · 모래 전갈 · 모래 독사 · 개미지옥(깔때기) · 낙타와 도적
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, SANDR = DN.SANDR;
const SCO = { shell: [194, 136, 66], shellD: [138, 86, 42], band: [86, 50, 26], leg: [158, 104, 52], claw: [176, 108, 50], clawD: [112, 62, 30], sting: [255, 196, 90], eye: [24, 16, 14] };
const VIP = { body: [218, 184, 124], bodyD: [164, 126, 78], dia: [106, 72, 42], belly: [238, 222, 184], eye: [255, 216, 60], horn: [126, 96, 62], mouth: [150, 44, 56], fang: [242, 238, 224] };
const ANT = { body: [126, 106, 82], bodyD: [82, 66, 52], hair: [168, 146, 112], jaw: [92, 42, 28], jawL: [196, 128, 74], eye: [20, 16, 14] };
const CAM = { fur: [206, 166, 114], furD: [162, 122, 82], furL: [228, 198, 152], hoof: [70, 56, 44], nose: [122, 92, 66], eye: [30, 22, 18] };
const RIDER = {
  camellancer: { robe: [224, 210, 172], robeD: [178, 158, 122], cape: [58, 64, 116], capeD: [38, 42, 82], wrap: [234, 226, 198], veil: [52, 46, 60], pen: [58, 64, 116] },
  camelarcher: { robe: [212, 192, 152], robeD: [160, 140, 108], cape: [130, 74, 44], capeD: [92, 50, 30], wrap: [226, 208, 172], veil: [72, 54, 44], pen: [130, 74, 44] },
  chief:       { robe: [206, 194, 172], robeD: [150, 138, 118], cape: [170, 36, 36], capeD: [112, 22, 26], wrap: [42, 38, 48], veil: [30, 26, 32], pen: [170, 36, 36], gold: [242, 198, 82] },
};
const SKIN = [178, 124, 86], WOODC = [128, 92, 58], STEEL = [206, 206, 212], STRIPES = [[164, 46, 42], [232, 216, 172], [54, 62, 124], [232, 216, 172]], TASSEL = [236, 188, 62];
const dirOf = (fx, fy, sx, sy, f, s, h) => { const d = [fx * f + sx * s, fy * f + sy * s, h], m = Math.hypot(...d) || 1; return d.map(v => v / m); };
const add = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
// 움직이는 빠르기 (그릴 때 걸음 크기에 씀)
function speedOf(e) { const t = G.time, dt = t - (e._vT ?? t); if (dt > 0 && dt < .2) { const v = Math.hypot(e.x - e._vx, e.y - e._vy) / dt; e._spd = lerp(e._spd || 0, v, Math.min(1, dt * 10)); } e._vT = t; e._vx = e.x; e._vy = e.y; return e._spd || 0; }

/* ---------- 땅속 둔덕: 모래가 불룩 솟아 지나간 자리를 따라 꺼져요 ---------- */
function mound(e, r, k = 1) {
  const sh = k > 1 ? (Math.random() - .5) * .06 * k : 0;
  if (e.trail) for (const [x, y, t0] of e.trail) { const a = 1 - (G.time - t0) / 1.1; if (a > 0) sphere(x, y, -r * .55, r * .55 * a + .02, SANDR[(x * 7 + y * 3 | 0) & 1 ? 3 : 2], 'rough'); }
  sphere(e.x + sh, e.y - sh, -r * (.62 - .12 * (k - 1)), r * k, SANDR[4], 'rough');
  castShadow(e.x + sh, e.y - sh, r * .5 * k, r * .8 * k, 1, .5);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + e.bob + G.time * (k > 1 ? 3 : .3); sphere(e.x + Math.cos(a) * r * .7 + sh, e.y + Math.sin(a) * r * .7, -r * .35, r * .35, SANDR[i & 1 ? 4 : 2], 'rough'); }
}

/* ---------- 모래 전갈 ---------- */
function drawScorp(e) {
  const st = e.state, fl = e.flash > 0, col = c => fl ? FLASH : c, dead = st === 'dead';
  if (st === 'under') {
    const k = e.sub === 'riseW' ? 1.2 + (1 - e.t / .6) * .5 : e.sub === 'lurk' ? .7 : 1;
    mound(e, .34, k);
    if (e.sub === 'lurk' || e.sub === 'riseW') {   // 꼬리 끝만 빼꼼
      const w = Math.sin(G.time * 3 + e.bob) * .04, h = e.sub === 'riseW' ? .32 : .14;
      const a = [e.x - Math.cos(e.yaw) * .1, e.y - Math.sin(e.yaw) * .1, -.05], b = [a[0] + w, a[1] - w, h];
      taper(a, b, .05, .035, SCO.shellD, 'lacq'); sphere(b[0], b[1], b[2], .045, SCO.shell, 'lacq'); taper(b, [b[0] + Math.cos(e.yaw) * .08, b[1] + Math.sin(e.yaw) * .08, b[2] - .05], .02, .004, SCO.sting, 'glow');
    }
    return;
  }
  const spd = speedOf(e), run = clamp(spd / 3, 0, 1.4), g = (e.stride || 0) * .9;
  let zo = 0;
  if (st === 'rise') { const u = clamp(1 - e.t / .36, 0, 1); zo = -.75 * (1 - u) * (1 - u); }
  if (st === 'burrowW') { const u = clamp(1 - e.t / .55, 0, 1); zo = -.8 * u * u; mound(e, .34, 1 + u * .4); }
  const curl = dead ? clamp(1 - e.t / .35, 0, 1) : 0, gro = st === 'groggy' || e.stun > 0;
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx, H = (gro ? .14 : .22) - curl * .06 + Math.abs(Math.sin(g * 2)) * .015 * run;
  const P = (f, s, h) => [e.x + fx * f + sx * s, e.y + fy * f + sy * s, zo + h];
  // 다리 여덟
  const FF = [.42, .22, 0, -.2], FS = [.42, .52, .52, .44];
  for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hip = P(.2 - i * .09, sd * .12, H - .02), A = (i & 1) === (sd > 0 ? 0 : 1), ph = g + (A ? 0 : Math.PI);
    let ff = FF[i] + Math.sin(ph) * .12 * run, fs = sd * FS[i], fh = Math.max(0, Math.cos(ph)) * .12 * run;
    if (curl) { ff = lerp(ff, .05 - i * .05, curl); fs = lerp(fs, sd * .16, curl); fh = lerp(fh, H + .08, curl); }
    const foot = P(ff, fs, fh - zo * (1 - curl)), { el } = rwIK(hip, foot, .26, .3, [sx * sd * .6, sy * sd * .6, 1.2]);
    taper(hip, el, .045, .034, col(SCO.leg), 'lacq'); taper(el, foot, .032, .012, col(SCO.leg), 'solid'); sphere(el[0], el[1], el[2], .036, col(SCO.shellD), 'lacq');
  }
  // 집게 두 개: 평소엔 앞으로 벌렸다 오므렸다, 노릴 땐 치켜들고 벌려요
  const snap = st === 'pinch' ? clamp(1 - e.t / .24, 0, 1) : 0, wide = st === 'pinchW' ? 1 : 0;
  for (const sd of [-1, 1]) {
    const sh = P(.28, sd * .1, H + .02);
    let tg = P(.62 + snap * .25 - curl * .3, sd * (.3 + wide * .1 - snap * .12 - curl * .15), H + .08 + wide * .22 - snap * .1);
    if (gro) tg = P(.5, sd * .36, .08);
    const r = rwIK(sh, tg, .22, .24, [sx * sd * .5, sy * sd * .5, 1]);
    taper(sh, r.el, .05, .045, col(SCO.claw), 'lacq'); taper(r.el, r.wr, .05, .06, col(SCO.claw), 'lacq');
    const hand = add(r.wr, r.u, .08); capsule(r.wr, hand, .075, .07, () => col(SCO.claw), 'lacq');
    const op = (st === 'pinchW' ? .55 : st === 'pinch' ? .5 * (1 - snap) : .18 + Math.max(0, Math.sin(G.time * 4 + sd + e.bob)) * .2) * (1 - curl);
    const ba = Math.atan2(r.u[1], r.u[0]);
    for (const q of [-1, 1]) {
      const a = ba + q * op * (q === sd ? 1 : .4), d = [Math.cos(a), Math.sin(a), r.u[2] * .5 - .05];
      const f0 = [hand[0] + sx * q * .025, hand[1] + sy * q * .025, hand[2]], f1 = add(f0, d, .17);
      taper(f0, f1, .035, .008, col(q === sd ? SCO.clawD : SCO.claw), 'lacq');
    }
  }
  // 머리가슴 · 등판 다섯
  capsule(P(.04, 0, H), P(.3, 0, H - .01), .15, .13, () => col(SCO.shell), 'lacq');
  for (const sd of [-1, 1]) sphere(...P(.26, sd * .035, H + .11), .025, SCO.eye, 'gloss');
  for (let i = 0; i < 5; i++) { const c = P(-.04 - i * .1, 0, H + .02 - curl * .03); sphere(c[0], c[1], c[2], .16 - i * .008, col(i & 1 ? SCO.shellD : SCO.shell), 'lacq'); sphere(c[0], c[1], c[2] + .12 - i * .006, .03, col(SCO.band), 'lacq'); }
  // 꼬리: 다섯 마디가 등 위로 둥글게 말려 있다가, 찌를 땐 머리 너머로 확 내려꽂아요
  let cA = .58, len = .13;
  if (st === 'stingW') { cA = .66; len = .12; }
  if (st === 'sting') { const u = clamp(1 - e.t / .26, 0, 1); cA = lerp(.66, .78, Math.sin(u * Math.PI)); len = lerp(.12, .17, Math.sin(u * Math.PI)); }
  if (gro) { cA = .25; }
  if (curl) cA = lerp(cA, .2, curl);
  let ph2 = st === 'stingW' ? .45 : .6, p0 = P(-.5, 0, H + .05), sw = Math.sin(G.time * 2.2 + e.bob) * .03 * (st === 'chase' ? 1 : .4);
  for (let i = 0; i < 6; i++) {
    const d = [-fx * Math.cos(ph2) + sx * sw * i, -fy * Math.cos(ph2) + sy * sw * i, Math.sin(ph2)], p1 = add(p0, d, len), r0 = .085 - i * .007;
    if (i < 5) { capsule(p0, p1, r0, r0 - .006, () => col(i & 1 ? SCO.shellD : SCO.shell), 'lacq'); p0 = p1; ph2 += cA; continue; }
    // 독침: 둥근 독주머니와 바늘, 찌르기 직전 빛나요
    const glow = st === 'stingW' || st === 'sting';
    sphere(p0[0], p0[1], p0[2], .08, col(glow && Math.floor(G.time * 16) & 1 ? SCO.sting : SCO.shell), glow ? 'glow' : 'lacq');
    taper(p0, add(p0, d, .16), .04, .004, col(glow ? [255, 236, 170] : SCO.clawD), glow ? 'glow' : 'solid');
  }
  if (zo > -.4) castShadow(e.x, e.y, zo + H, .48, 1, .4);
}

/* ---------- 모래 독사: 모래 속 똬리에서 목만 쳐들어요 ---------- */
function drawViper(e) {
  const st = e.state, fl = e.flash > 0, col = c => fl ? FLASH : c, dead = st === 'dead';
  if (st === 'under') { mound(e, .3, e.sub === 'popW' ? 1.3 + (1 - e.t / .42) * .4 : e.sub === 'lurk' ? .6 : .9); return; }
  if (st !== e._st0) { e._st0 = st; e._stAt = G.time; e._stT = e.t; }
  const since = G.time - (e._stAt || 0), u0 = e._stT ? clamp(1 - e.t / e._stT, 0, 1) : 1;
  let rise = 1, back = 0, fwd = 0, open = 0, look = .2;
  if (st === 'up') { rise = clamp((G.time - (e._popAt || 0)) / .22, 0, 1); }
  if (st === 'spitW') { back = Math.sin(u0 * Math.PI * .5) * .3; open = u0 > .7 ? 1 : 0; look = -.25; }
  if (st === 'biteW') { back = .25 * u0; open = .6; }
  if (st === 'bite') { fwd = Math.sin(u0 * Math.PI) * .75; open = 1 - u0; look = .5; }
  if (st === 'sinkW') { rise = 1 - u0; }
  if (st === 'groggy') { rise = .5; look = .8; }
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const P = (f, s, h) => [e.x + fx * f + sx * s, e.y + fy * f + sy * s, h];
  // 모래 위로 드러난 똬리와 목 둘레 모래
  for (let j = 0; j < 9; j++) { const a = e.yaw + Math.PI * .4 + j * .42, r = .42 + Math.sin(j * 1.3) * .05; sphere(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, -.06, .1 - j * .005, col(j % 3 === 1 ? VIP.dia : VIP.body), 'gloss'); }
  for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + e.bob; sphere(e.x + Math.cos(a) * .2, e.y + Math.sin(a) * .2, -.07, .1, SANDR[j & 1 ? 4 : 3], 'rough'); }
  if (dead) {   // 쓰러져 늘어짐
    const k = clamp(e.t / .35, 0, 1);
    for (let i = 0; i < 9; i++) { const c = P(i * .1 * (1.2 - k * .2), Math.sin(i * .9) * .1, .07 + k * (i / 9) * .4); sphere(c[0], c[1], c[2], .09 - i * .003, col(i % 3 === 1 ? VIP.dia : VIP.body), 'gloss'); }
    return;
  }
  // 목: S자로 굽은 줄. 뒤로 젖혔다 앞으로 쭉
  const Hh = (1.1 - (st === 'groggy' ? .45 : 0)) * rise - .25 * (1 - rise), N = 10, pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, f = -Math.sin(u * Math.PI) * .12 - back * u * u + fwd * u * u * 1.1 + Math.sin(u * Math.PI * 2 + G.time * 2) * .02;
    const s = Math.sin(u * Math.PI * 1.6 + e.bob) * .1 * (1 - u * .5);
    pts.push(P(f, s, -.25 + u * (Hh + .25 - fwd * .35 * u)));
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1], r = .15 - i * .005;
    capsule(a, b, r, r - .003, () => col(i % 3 === 1 ? VIP.bodyD : VIP.body), 'gloss');
    if (i % 3 === 1) sphere(...mix(a, b, .5).map((v, j) => v + (j === 2 ? r * .7 : 0)), r * .45, col(VIP.dia), 'gloss');   // 마름모 무늬
    sphere(...add(mix(a, b, .5), [fx, fy, 0], r * .55), r * .55, col(VIP.belly), 'gloss');   // 배 비늘
  }
  // 머리: 넓적한 삼각 머리, 눈 위 작은 뿔, 벌린 입·송곳니
  const hd = pts[N], la = look, d = [fx * Math.cos(la), fy * Math.cos(la), -Math.sin(la)];
  const tip = add(hd, d, .3);
  capsule(hd, tip, .13, .07, () => col(VIP.body), 'gloss');
  for (const sd of [-1, 1]) {
    sphere(hd[0] + sx * sd * .08 + d[0] * .06, hd[1] + sy * sd * .08 + d[1] * .06, hd[2] + .01, .095, col(VIP.bodyD), 'gloss');   // 넓적한 뺨
    const ey = [hd[0] + sx * sd * .1 + d[0] * .12, hd[1] + sy * sd * .1 + d[1] * .12, hd[2] + .07];
    sphere(ey[0], ey[1], ey[2], .038, fl ? FLASH : VIP.eye, 'glow');
    taper([ey[0], ey[1], ey[2] + .02], [ey[0] + sx * sd * .03, ey[1] + sy * sd * .03, ey[2] + .14], .032, .004, col(VIP.horn), 'solid');
  }
  sphere(...add(hd, [0, 0, 1], .09), .06, col(VIP.dia), 'gloss');   // 정수리 무늬
  if (open > .05) {
    const jd = [d[0], d[1], d[2] - open * .9], m = Math.hypot(...jd), j = jd.map(v => v / m), jt = add(hd, j, .27);
    capsule([hd[0], hd[1], hd[2] - .04], jt, .09, .05, () => col(VIP.belly), 'gloss');
    sphere(...mix(hd, mix(tip, jt, .5), .55), .05, VIP.mouth, 'solid');
    for (const sd of [-1, 1]) { const f0 = [tip[0] - d[0] * .05 + sx * sd * .045, tip[1] - d[1] * .05 + sy * sd * .045, tip[2] - .03]; taper(f0, [f0[0], f0[1], f0[2] - .11], .02, .003, VIP.fang, 'solid'); }
  }
  castShadow(hd[0], hd[1], hd[2], .14, 1, .5);
}

/* ---------- 개미지옥: 깔때기 한가운데에서 큰 턱만 내밀어요 ---------- */
function drawAntlion(e) {
  const st = e.state, fl = e.flash > 0, col = c => fl ? FLASH : c, dead = st === 'dead';
  if (st === 'under') { if (e.sub === 'move') mound(e, .5, 1.1); return; }
  MOBSCALE = { x: e.x, y: e.y, k: 1.4 };   // 정예라 몸집을 따로 키워요
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  let zo = -.06, op = .45 + Math.sin(G.time * 1.6 + e.bob) * .12, lunge = 0, pitch = 0;
  if (st === 'snapW') { const u = clamp(1 - e.t / .45, 0, 1); zo = -.06 + u * .16; op = .5 + u * .55; pitch = -.2 * u; }
  if (st === 'snap') { const u = clamp(1 - e.t / .24, 0, 1); zo = .1; op = lerp(1.05, .02, Math.min(1, u * 2.5)); lunge = Math.sin(u * Math.PI) * .55; }
  if (st === 'tossW') { const u = clamp(1 - e.t / .55, 0, 1); pitch = u < .8 ? -u * .4 : .5; op = .3; }
  if (st === 'groggy') { zo = .05; op = .9; pitch = .3; }
  if (dead) { zo = -.06 - (1 - clamp(e.t / .5, 0, 1)) * .7; op = 1.1; }
  const P = (f, s, h) => [e.x + fx * (f + lunge) + sx * s, e.y + fy * (f + lunge) + sy * s, zo + h];
  // 몸: 털 난 둥근 배(거의 묻힘) · 가슴 · 머리
  sphere(...P(-.6, 0, -.12), .5, col(ANT.bodyD), 'fur');
  sphere(...P(-.18, 0, .04), .32, col(ANT.body), 'fur');
  for (let q = 0; q < 7; q++) { const a = q / 7 * TAU; const c = P(-.45 + Math.cos(a) * .3, Math.sin(a) * .34, .22); taper(c, [c[0] + Math.cos(a) * .08, c[1] + Math.sin(a) * .08, c[2] + .18], .03, .006, col(ANT.hair), 'fur'); }
  const hd = P(.2, 0, .14 - pitch * .2); sphere(hd[0], hd[1], hd[2], .23, col(ANT.body), 'fur');
  for (const sd of [-1, 1]) { sphere(...P(.36, sd * .12, .26 - pitch * .25), .045, ANT.eye, 'gloss'); sphere(...P(.38, sd * .13, .28 - pitch * .25), .015, [240, 230, 200], 'glow'); }
  // 앞다리: 모래를 긁어요
  for (const sd of [-1, 1]) { const a = P(-.05, sd * .26, .05), sc = Math.sin(G.time * 6 + sd) * .06, b = P(.25 + sc, sd * .55, .16), c = P(.45 + sc, sd * .52, -.02); taper(a, b, .05, .035, col(ANT.bodyD), 'solid'); taper(b, c, .035, .01, col(ANT.bodyD), 'solid'); }
  // 큰 턱: 낫처럼 휜 넷 마디, 안쪽에 가시
  for (const sd of [-1, 1]) {
    let p0 = P(.36, sd * .1, .12 - pitch * .25), a = e.yaw + sd * op, z = .04 + pitch * -.2;
    for (let i = 0; i < 4; i++) {
      const d = [Math.cos(a), Math.sin(a), z], p1 = add(p0, d, .17), r = .055 - i * .011;
      taper(p0, p1, r, Math.max(.008, r - .011), col(i < 2 ? ANT.jaw : ANT.jawL), 'lacq');
      if (i > 0 && i < 3) { const ia = a - sd * Math.PI / 2; taper(p1, [p1[0] + Math.cos(ia) * .07, p1[1] + Math.sin(ia) * .07, p1[2]], .018, .003, col(ANT.jawL), 'solid'); }
      p0 = p1; a -= sd * .42; z -= .05;
    }
  }
}

/* ---------- 낙타와 도적 ---------- */
function camelPose(e) {
  const s = e.state, T = { lean: 0, bank: 0, hR: [.25, .26, .34], hL: [.32, -.12, .18], lance: [.35, 0, 1], neck: 0, look: 0, slump: 0, snap: 10 };
  const arch = e.dn === 'camelarcher';
  if (arch) { T.hL = [.22, -.3, .24]; T.hR = [.3, .1, .16]; }
  if (s === 'chase' || s === 'wheel') T.lean = .12;
  if (s === 'wheel') T.bank = (e.side || 1) * .25;
  if (s === 'chargeW') { const u = clamp(1 - e.t / .62, 0, 1); T.lance = [lerp(.35, 1, u), 0, lerp(1, -.08, u)]; T.hR = [.15, .26, .3]; T.lean = .3 * u; T.neck = .3 * u; T.snap = 14; }
  if (s === 'charge') { T.lance = [1, 0, -.06]; T.hR = [.22, .24, .26]; T.lean = .45; T.neck = .55; T.snap = 20; }
  if (s === 'stabW') { T.lance = [.75, .4, -.4]; T.hR = [-.12, .3, .36]; T.lean = -.05; T.snap = 16; }
  if (s === 'stab') { T.lance = [.75, .5, -.45]; T.hR = [.42, .42, .2]; T.lean = .25; T.snap = 40; }
  if (s === 'rally') { T.lance = [.08, 0, 1]; T.hR = [.1, .3, .78]; T.lean = -.1; T.look = 0; T.snap = 14; }
  if (arch && s === 'drawW') { const la = angDiff(e.aim ?? e.yaw, e.yaw), u = clamp(1 - e.t / .6, 0, 1); T.hL = [Math.cos(la) * .5, Math.sin(la) * .5, .46]; T.hR = [Math.cos(la) * (.25 - u * .2), Math.sin(la) * (.25 - u * .2) + .05, .46]; T.look = la; T.snap = 14; }
  if (s === 'groggy' || e.stun > 0) { T.slump = 1; T.hR = [.2, .2, .1]; T.hL = [.2, -.2, .1]; T.lance = [.6, .2, -.6]; }
  if (s === 'dead') { T.slump = 1.4; T.lean = -.3; T.snap = 20; }
  return T;
}
function drawCamel(e) {
  const fl = e.flash > 0, col = c => fl ? FLASH : c, st = e.state, dead = st === 'dead', C = e.chief ? RIDER.chief : RIDER[e.dn] || RIDER.camellancer;
  const t = G.time, dt = clamp(t - (e._gT ?? t), 0, .1); e._gT = t; const S = bossEase(e, camelPose(e), dt);
  const spd = speedOf(e), run = clamp(spd / 4.5, 0, 1.6), g = (e.stride || 0) * .5, sq = dead ? clamp(e.t / .5, .25, 1) : 1;
  const gro = st === 'groggy' || e.stun > 0, fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), sx = -fy, sy = fx;
  const bob = Math.abs(Math.sin(g * 2)) * .05 * Math.min(1, run), H0 = (gro ? .78 : 1.12) + bob, bank = S.bank;
  const P = (f, s, h) => [e.x + fx * f + sx * (s + bank * h * .2), e.y + fy * f + sy * (s + bank * h * .2), h * sq];
  // 다리 넷: 낙타는 같은 쪽 앞뒤 다리를 함께 내딛어요 (측대보)
  for (const [f0, sd] of [[.46, -1], [.46, 1], [-.5, -1], [-.5, 1]]) {
    const a = g + (sd > 0 ? Math.PI : 0), sw = Math.sin(a) * .34 * run, lift = Math.max(0, Math.cos(a)) * .22 * run;
    const hp = P(f0, sd * .16, H0 - .1), ft = P(f0 + sw, sd * .2, gro ? .0 : lift), kn = P(f0 + sw * .55 + (f0 > 0 ? .06 : -.08), sd * .19, gro ? .18 : .52 + lift * .5);
    taper(hp, kn, f0 > 0 ? .1 : .12, .05, col(CAM.furD), 'fur'); sphere(kn[0], kn[1], kn[2], .055, col(CAM.furD), 'fur');
    taper(kn, ft, .045, .04, col(CAM.fur), 'solid'); sphere(ft[0] + fx * .04, ft[1] + fy * .04, ft[2] + .03, .065, col(CAM.hoof), 'solid');
  }
  // 몸 · 혹 · 꼬리
  capsule(P(-.56, 0, H0 + .06), P(.45, 0, H0 + .1), .32, .34, () => col(CAM.fur), 'fur');
  sphere(...P(-.02, 0, H0 - .08), .3, col(CAM.furD), 'fur');
  sphere(...P(-.1, 0, H0 + .36), .3, col(CAM.furL), 'fur');
  { const a = P(-.84, 0, H0 + .16), b = P(-.98, Math.sin(t * 3 + e.bob) * .06, H0 - .25); taper(a, b, .04, .025, col(CAM.furD), 'fur'); sphere(b[0], b[1], b[2] - .04, .05, col([90, 64, 44]), 'fur'); }
  // 목: 앞으로 낮게 나갔다가 위로 굽어 머리
  const nk = S.neck || 0, N0 = P(.58, 0, H0 + .08), N1 = P(.92 + nk * .15, 0, H0 - .02 - nk * .1), N2 = P(1.06 + nk * .25, 0, H0 + .32 - nk * .25), hd = P(1.12 + nk * .32, 0, H0 + .58 - nk * .38);
  capsule(N0, N1, .17, .12, () => col(CAM.fur), 'fur'); capsule(N1, N2, .12, .1, () => col(CAM.fur), 'fur'); capsule(N2, hd, .1, .1, () => col(CAM.furL), 'fur');
  for (let q = 0; q < 4; q++) { const c = mix(N0, N2, q / 4); taper([c[0], c[1], c[2] - .1], [c[0] - fx * .04, c[1] - fy * .04, c[2] - .26], .05, .015, col(CAM.furD), 'fur'); }   // 목 아래 털
  const ln = (S.look || 0) * .3, hx = Math.cos(e.yaw + ln), hy = Math.sin(e.yaw + ln), sn = [hd[0] + hx * .3, hd[1] + hy * .3, hd[2] - .07];
  capsule(hd, sn, .12, .085, () => col(CAM.furL), 'fur');
  sphere(sn[0] + hx * .03, sn[1] + hy * .03, sn[2] - .04, .07, col(CAM.nose), 'solid');   // 늘어진 입술
  for (const sd of [-1, 1]) {
    sphere(hd[0] + hx * .08 - hy * sd * .09, hd[1] + hy * .08 + hx * sd * .09, hd[2] + .05, .028, CAM.eye, 'gloss');
    taper([hd[0] - hx * .04 - hy * sd * .08, hd[1] - hy * .04 + hx * sd * .08, hd[2] + .08], [hd[0] - hx * .1 - hy * sd * .15, hd[1] - hy * .1 + hx * sd * .15, hd[2] + .16], .035, .01, col(CAM.furD), 'fur');
  }
  // 굴레·고삐 술
  sphere(hd[0] + hx * .12, hd[1] + hy * .12, hd[2] + .02, .1, col(STRIPES[0]), 'leather');
  // 안장 깔개: 혹을 덮고 양옆으로 늘어진 줄무늬 천 + 술
  obb(P(-.1, 0, H0 + .58), [fx * .3, fy * .3, 0], [sx * .3, sy * .3, 0], [0, 0, .05], col(STRIPES[0]), 'cloth');
  for (const sd of [-1, 1]) for (let q = 0; q < 4; q++) {
    const c = P(-.32 + q * .15, sd * .36, H0 + .22);
    obb(c, [fx * .075, fy * .075, 0], [sx * .03, sy * .03, 0], [0, 0, .24], col(STRIPES[q]), 'cloth');
    const sw2 = Math.sin(t * 6 + q + sd) * .03 * (1 + run);
    sphere(c[0] - fx * sw2, c[1] - fy * sw2, (H0 - .06) * sq, .035, col(TASSEL), 'cloth');
  }
  // 탄 도적
  const sl = S.slump, lean = S.lean - sl * .2, seat = P(-.08, 0, H0 + .64);
  const R = (f, s, h) => [seat[0] + fx * f + sx * s, seat[1] + fy * f + sy * s, seat[2] + h * sq];
  for (const sd of [-1, 1]) {   // 다리: 혹 양옆으로 늘어뜨려 등자에
    const hp = R(0, sd * .12, .05), kn = R(.22, sd * .34, -.12), ft = R(.12, sd * .38, -.5);
    taper(hp, kn, .08, .065, col(C.robeD), 'cloth'); taper(kn, ft, .06, .05, col(C.robeD), 'cloth');
    capsule(ft, R(.24, sd * .38, -.52), .055, .045, () => col([70, 50, 38]), 'leather');
  }
  sphere(...R(0, 0, .1), .17, col(C.robe), 'cloth');
  const chest = R(.06 + lean * .26, 0, .46 - lean * .08 - sl * .1);
  capsule(R(0, 0, .12), chest, .17, .18, () => col(C.robe), 'cloth');
  sphere(...R(.02 + lean * .1, 0, .2), .175, col(C.cape), 'cloth');   // 허리 띠
  // 망토: 달리면 뒤로 날려요
  const fly = clamp(run, 0, 1.4);
  for (let q = 0; q < 6; q++) { const fl2 = Math.sin(t * 9 + q * .9) * .04 * (1 + fly); const c = R(-.14 - q * (.08 + fly * .07) + lean * .2, fl2, .44 - q * (.1 - fly * .055)); sphere(c[0], c[1], c[2], .17 - q * .012, col(q & 1 ? C.capeD : C.cape), 'cloth'); }
  if (e.dn === 'camelarcher') {   // 등에 화살통
    const a = R(-.16, .1, .28), b = R(-.2, .14, .66); capsule(a, b, .055, .06, () => col([110, 70, 44]), 'leather');
    for (let q = -1; q <= 1; q++) taper(b, [b[0] - fx * .03 + sx * q * .03, b[1] - fy * .03 + sy * q * .03, b[2] + .14], .02, .008, col([236, 230, 220]), 'cloth');
  }
  // 머리: 터번·얼굴 가리개·눈만 빼꼼
  const hdR = R(.08 + lean * .32, 0, .66 - lean * .12 - sl * .2), lk = e.yaw + (S.look || 0) * .6, lx = Math.cos(lk), ly = Math.sin(lk);
  sphere(hdR[0], hdR[1], hdR[2], .13, col(SKIN), 'solid');
  sphere(hdR[0] - lx * .01, hdR[1] - ly * .01, hdR[2] + .06, .145, col(C.wrap), 'cloth');
  sphere(hdR[0] + lx * .05, hdR[1] + ly * .05, hdR[2] - .05, .11, col(C.veil), 'cloth');
  for (const sd of [-1, 1]) sphere(hdR[0] + lx * .12 - ly * sd * .045, hdR[1] + ly * .12 + lx * sd * .045, hdR[2] + .015, .02, fl ? FLASH : [250, 236, 200], 'glow');
  { const a = [hdR[0] - lx * .1, hdR[1] - ly * .1, hdR[2] + .08], w = Math.sin(t * 8 + e.bob) * .05 * (1 + fly); taper(a, [a[0] - lx * (.22 + fly * .2) + ly * w, a[1] - ly * (.22 + fly * .2) - lx * w, a[2] - .2 + fly * .08], .05, .02, col(C.wrap), 'cloth'); }   // 터번 꼬리
  if (e.chief) { sphere(hdR[0], hdR[1], hdR[2] + .2, .04, col(C.gold), 'gloss'); taper([hdR[0], hdR[1], hdR[2] + .2], [hdR[0] - lx * .14, hdR[1] - ly * .14, hdR[2] + .42], .045, .01, col([236, 60, 50]), 'fur'); }
  // 팔
  const wr = [];
  for (const [j, sd] of [[0, -1], [1, 1]]) {
    const sh = R(.06 + lean * .26, sd * .18, .42 - lean * .08 - sl * .1), tg = j ? S.hR : S.hL, hp = R(tg[0], tg[1], tg[2]);
    const r = rwIK(sh, hp, .24, .24, [-fx * .3 + sx * sd * .7, -fy * .3 + sy * sd * .7, -.5]);
    taper(sh, r.el, .065, .055, col(C.robe), 'cloth'); taper(r.el, r.wr, .055, .045, col(C.robeD), 'cloth'); sphere(r.wr[0], r.wr[1], r.wr[2], .05, col(SKIN), 'solid');
    wr.push(r.wr);
  }
  zLine(project(...wr[0]), project(sn[0] - hx * .1, sn[1] - hy * .1, sn[2] + .04), rgb(80, 56, 40));   // 고삐
  if (e.dn === 'camellancer') {   // 창: 깃발 달린 긴 창
    const L = S.lance, d = dirOf(fx, fy, sx, sy, L[0], L[1], L[2]), w = wr[1], back = add(w, d, -.8), tip = add(w, d, 1.9);
    capsule(back, tip, .03, .026, () => col(WOODC), 'wood'); taper(tip, add(tip, d, .3), .06, .004, fl ? FLASH : STEEL, 'blade');
    const fA = add(w, d, 1.55), flap = Math.sin(t * 12 + e.bob) * .05 * (1 + fly);
    for (let q = 0; q < 4; q++) sphere(fA[0] - fx * (.07 + q * .07 * (1 + fly * .4)) + sx * flap * q, fA[1] - fy * (.07 + q * .07 * (1 + fly * .4)) + sy * flap * q, fA[2] - .03 - q * .035 + fly * q * .02, .07 - q * .012, col(e.chief ? (q & 1 ? C.gold : C.pen) : C.pen), 'cloth');
  } else {   // 활: 왼손에 세워 들고, 당기면 시위가 오른손까지
    const la = (S.look || 0), d = [Math.cos(e.yaw + la), Math.sin(e.yaw + la), 0], up = [0, 0, 1], w = wr[0], ends = [];
    let prev = null;
    for (let q = -3; q <= 3; q++) { const u = q / 3, p = [w[0] - d[0] * .14 * u * u, w[1] - d[1] * .14 * u * u, w[2] + up[2] * .4 * u]; if (prev) capsule(prev, p, .025, .025, () => col([110, 72, 40]), 'wood'); if (q === -3 || q === 3) ends.push(p); prev = p; }
    const drawing = st === 'drawW', mid = drawing ? wr[1] : mix(ends[0], ends[1], .5);
    zLine(project(...ends[0]), project(...mid), rgb(236, 230, 210)); zLine(project(...mid), project(...ends[1]), rgb(236, 230, 210));
    if (drawing) { const a0 = wr[1], a1 = add(w, d, .15); capsule(a0, a1, .015, .015, () => col([200, 170, 120]), 'wood'); taper(a1, add(a1, d, .1), .035, .004, STEEL, 'blade'); }
  }
  if (e.chief) {   // 두목: 등에 세운 큰 깃발
    const a = R(-.18, -.12, .2), b = R(-.24, -.14, 1.55); capsule(a, b, .03, .03, () => col(WOODC), 'wood'); sphere(b[0], b[1], b[2] + .03, .05, col(C.gold), 'gloss');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const w = Math.sin(t * 7 - i * .8) * .07 * (1 + fly) * (i / 3);
      const c = [b[0] - fx * (.12 + i * .13 * (1 + fly * .3)) + sx * w, b[1] - fy * (.12 + i * .13 * (1 + fly * .3)) + sy * w, b[2] - .1 - j * .14];
      sphere(c[0], c[1], c[2], .085, col(i === 1 && j === 1 ? C.gold : (i + j) & 1 ? C.cape : C.capeD), 'cloth');
    }
  }
  castShadow(e.x, e.y, H0 * sq, .95, 1, .3);
}

/* ---------- 그리기 갈래 ---------- */
const DRAW = { scorp: drawScorp, viper: drawViper, antlion: drawAntlion, camellancer: drawCamel, camelarcher: drawCamel };
const dr1 = DN.drawer;
DN.drawer = e => DRAW[e.dn] || dr1(e);
const bc1 = DN.bodyC;
DN.bodyC = e => e.dn === 'scorp' ? SCO.shell : e.dn === 'viper' ? VIP.body : e.dn === 'antlion' ? ANT.body : DRAW[e.dn] ? CAM.fur : bc1(e);
// 깔때기 모래 구덩이: 화면 칸마다 땅 위 자리로 되돌려 색칠 (깊이 비교라 서 있는 몸 위엔 안 칠해요)
function drawPit(e) {
  const R = DN.PIT_R * (e.pitK || 0); if (R < .3) return;
  const q0 = project(e.x, e.y, 0), x0 = Math.max(clipX0, Math.floor(q0.sx - R * S - 1)), x1 = Math.min(clipX1, Math.ceil(q0.sx + R * S + 1)), y0 = Math.max(clipY0, Math.floor(q0.sy - R * S * SIN - 1)), y1 = Math.min(clipY1, Math.ceil(q0.sy + R * S * SIN + 1));
  const t = G.time, pal = SANDR.map(c => rgb(...c)), dark = rgb(70, 46, 28), al = clamp(e.pitK * 1.3, 0, 1);
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const g = unproject(ix + .5, iy + .5), dx = g.x - e.x, dy = g.y - e.y, r = Math.hypot(dx, dy); if (r >= R) continue;
    const b = bayerAt(ix, iy); if (r > R - .5 && b > al * (R - r) / .5) continue;
    let c;
    if (r < .38) c = b < .6 ? dark : pal[0];
    else {
      const u = r / R, slope = 1 - u, lit = dx / r * slope * 1.6, flow = ((r * 2.2 + t * .8 + Math.sin(Math.atan2(dy, dx) * 5) * .15) % 1 + 1) % 1;
      let v = .6 + u * 2.6 + lit + (flow < .12 ? .7 : 0) + (u > .9 ? .8 : 0);
      v = clamp(v + b - .5, 0, 5); c = pal[v | 0];
    }
    const d = project(g.x, g.y, .03).d; fsInk(ix, iy, d, c);
  }
}
const dw2 = DN.drawWorld;
DN.drawWorld = () => {
  dw2(); if (!MAP.desert && !window.GALLERY) return;
  const tick = Math.floor(G.time * 12);
  for (const e of G.enemies) {
    if (e.dn === 'antlion' && e.state !== 'dead' && e.pitK > .05) drawPit(e);
    if (!DRAW[e.dn] || e.state === 'dead') continue;
    if (e.dn === 'scorp' && e.state === 'under' && e.sub === 'riseW') { warnDisc(e.x, e.y, 1.35); ring(e.x, e.y, 1.35, 36, HURT, true); }
    else if (e.dn === 'camellancer' && e.state === 'chargeW') lineMark(e.x, e.y, e.aim, 11, .5, HURT, tick);
    else if (e.dn === 'camelarcher' && e.state === 'drawW') lineMark(e.x, e.y, e.aim, Math.min(11, Math.hypot(G.player.x - e.x, G.player.y - e.y) + 1), .08, rgb(255, 220, 150), tick);
    else if (e.dn === 'antlion' && e.state === 'snapW') { warnDisc(e.x, e.y, 2.1); ring(e.x, e.y, 2.1, 40, HURT, true); }
  }
};
// 모래 덩이 (개미지옥이 던져요): 떨어질 자리에 고리, 닿으면 퍽
const sl1 = DN.shotLand, sh1 = DN.shotHit, ds1 = DN.drawShot;
DN.shotLand = s => {
  if (s.kind !== 'clod') return sl1 && sl1(s);
  DN.sandBurst(s.x, s.y, .55); sound('sand_thud', .45);
  const p = G.player; if (p.roll <= 0 && !G.over && Math.hypot(p.x - s.x, p.y - s.y) < .95) { hurtPlayer(hitDamage(s.lvl) * (s.mul || .9), s.x, s.y, s.lvl, false, s.src || 'normal'); p.sandT = Math.max(p.sandT || 0, .9); }
};
DN.shotHit = s => s.kind === 'clod' ? null : sh1 && sh1(s);
DN.drawShot = s => {
  if (s.kind === 'arrow') {   // 도감의 궁기병 화살 (게임에선 G.foeArrows)
    const L = .5, t = [s.x - s.dx * L, s.y - s.dy * L, s.z || 1.1], h = [s.x, s.y, s.z || 1.1];
    taper(t, h, .025, .02, [150, 110, 70], 'solid'); taper(h, [h[0] + s.dx * .14, h[1] + s.dy * .14, h[2]], .05, .005, [200, 200, 210], 'lacq');
    for (const sd of [-1, 1]) taper(t, [t[0] - s.dy * sd * .07 + s.dx * .1, t[1] + s.dx * sd * .07 + s.dy * .1, t[2] + .02], .03, .01, [220, 70, 50], 'solid');
    return;
  }
  if (s.kind !== 'clod') return ds1 && ds1(s);
  sphere(s.x, s.y, s.z, .17, SANDR[2], 'rough'); sphere(s.x + .06, s.y - .05, s.z + .07, .1, SANDR[3], 'rough');
  if (s.arc) { warnDisc(s.tx, s.ty, .95); ring(s.tx, s.ty, .95, 24, HURT, true); }
  castShadow(s.x, s.y, s.z, .14, 1, .5);
};
DN.drawCamel = drawCamel; DN.drawScorp = drawScorp; DN.mound = mound;
})();

/* ======================================================================================================
   모래 바다의 보스: 모래고래 우르사크 — 모래 속을 헤엄치는 거대한 고래. 등엔 삼킨 도시의 무너진 열주와 도적 깃발,
   그 틈에 박힌 등불 조각. 모래 밑에선 등지느러미와 폐허만 모래를 가르며 다가와요.
   헤엄 → (뛰어오르기: 줄 예고 → 포물선으로 솟았다 반대쪽에 쿵 | 솟아 물기: 발밑 고리 → 입 벌리고 솟음) → 드러난 동안(때릴 틈)
   꼬리 내려치기·몸 굴리기·숨구멍 모래 분수·빨아들였다 덥석 → 다시 잠수. 70%·35%에 전갈을 부르고, 격노(50%)하면 모래 폭풍과 모래 늪.
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, SANDR = DN.SANDR;
const WL = 10.6, RK = 1.8;   // 몸길이 · 굵기 배율
const WU = [0, .1, .24, .42, .6, .76, .88, .96, 1], WR = [.2, .4, .7, .96, 1.06, 1.02, .9, .72, .5];   // 꼬리 → 주둥이 굵기
const rAt = u => { for (let i = 1; i < WU.length; i++) if (u <= WU[i]) return lerp(WR[i - 1], WR[i], (u - WU[i - 1]) / (WU[i] - WU[i - 1])) * RK; return WR[WR.length - 1] * RK; };
const WC = { hide: [154, 128, 96], back: [118, 96, 72], belly: [226, 208, 170], plate: [132, 112, 90], plateD: [96, 80, 64], barn: [210, 196, 164], eye: [255, 184, 60], mouth: [104, 34, 34], baleen: [238, 224, 188], stone: [216, 178, 122], stoneD: [168, 128, 80], flag: [176, 46, 40], pole: [112, 82, 54], fin: [136, 112, 84] };
const SURFACED = new Set(['up', 'tailW', 'tail', 'rollW', 'roll', 'blowW', 'blow', 'inhaleW', 'inhale', 'chompW', 'chomp', 'callW']);
const WA = { breachW: 1.0, breach: 1.25, bulge: .9, surface: .55, tailW: .75, tail: .32, rollW: .7, roll: .45, blowW: .6, blow: .7, inhaleW: .45, inhale: 1.9, chompW: .22, chomp: .3, diveW: .75, callW: 1.1 };
DN.WA = WA;
Object.assign(DN.BOSSES, { sandwhale: { name: '모래고래 우르사크', home: '모래 바다의 주인', uq: ['uq_whale', 'uq_whale2'], uqChance: .12 } });
Object.assign(DN.BOSS_LINE, { sandwhale: '우우우우… (모래 밑 깊은 곳에서 노래가 울려요. 등 위의 폐허가 천천히 솟아올라요)' });
Object.assign(DN.BOSS_TINT, { sandwhale: [[150, 126, 96], [255, 184, 60]] });
Object.assign(DN.BOSS_VOX, { sandwhale: 'sandwhale' });
Object.assign(DN.LATE_BOSS, { sandwhale: { kind: 'sandwhale', r: 2.6, state: 'up', dn: 'sandwhale', noclip: true } });
Object.assign(DN.SIG_INFO, { sandwhale: '모래 해일 — 세 갈래로 밀려오는 모래 물결 줄을 피해요' });
Object.assign(DN.KIND_RES, { sandwhale: { fire: 25, cold: -15 } });
DN.BOSS_SCALE.sandwhale = 1;
DN.PHASE[10] = { kind: 'quicksand', n: 5, r: [1.9, 2.6], say: '모래가 꺼져 모래 늪이 생겼어요! 빠지면 느려지고 빨려 들어가요 · 구르면 빠져나가요', crack: [150, 108, 62], warn: [255, 226, 160], dust: [222, 180, 118] };

const room = e => MAP.bossGate && !window.GALLERY ? MAP.bossGate.room : { x: e.hx, y: e.hy, r: 12 };
function keepIn(e, x, y, m = 3) { const R = room(e), dx = x - R.x, dy = y - R.y, d = Math.hypot(dx, dy), lim = Math.max(1, R.r - m); return d > lim ? [R.x + dx / d * lim, R.y + dy / d * lim] : [x, y]; }
const near = (x, y, r = 14) => clamp(1.3 - Math.hypot(G.player.x - x, G.player.y - y) / r, .25, 1);
const hurt = (e, mul, x, y) => hurtPlayer(hitDamage(e.lvl) * 2 * mul, x, y, e.lvl, true, 'boss');
function pushP(x, y, v) { const p = G.player; if (p.steadyT > 0) return; const a = Math.atan2(p.y - y, p.x - x); p.vx += Math.cos(a) * v; p.vy += Math.sin(a) * v; }
const fwd = (e, f, s = 0) => { const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw); return [e.x + fx * f - fy * s, e.y + fy * f + fx * s]; };
const mouthAt = e => fwd(e, .5 * WL), tailAt = e => fwd(e, -.48 * WL), blowAt = e => fwd(e, .26 * WL);
const rollAt = e => fwd(e, 0, (e.side || 1) * 2.3);
const ROLL_R = 3.7, TAIL_R = 3.2, CHOMP_R = 3.6, SURF_R = 3.2;
// 모래 분수·튀는 모래
function spray(x, y, n, v, z = .2, col) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = Math.random() * v; G.sparks.push({ x: x + Math.cos(a) * .4, y: y + Math.sin(a) * .4, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 3 + Math.random() * 5, t: 0, life: .7 + Math.random() * .5, color: col || SANDR[2 + (k % 4)], small: k % 3 > 0 }); } }
// 뛰어오를 줄: 지금 자리에서 나를 지나 반대쪽까지 (방 안으로)
function breachLine(e, a) {
  const p = G.player, d = [Math.cos(a), Math.sin(a)];
  let S = keepIn(e, p.x - d[0] * 8, p.y - d[1] * 8, 1.6), E = keepIn(e, p.x + d[0] * 8, p.y + d[1] * 8, 1.6);
  if (Math.hypot(E[0] - S[0], E[1] - S[1]) < 7) { const R = room(e); S = [R.x - d[0] * (R.r - 2), R.y - d[1] * (R.r - 2)]; E = [R.x + d[0] * (R.r - 2), R.y + d[1] * (R.r - 2)]; }
  e.bS = S; e.bE = E; e.bA = Math.atan2(E[1] - S[1], E[0] - S[0]);
}
function startBreach(e, T, quiet) {
  e.state = 'breach'; e.sub = null; const len = Math.hypot(e.bE[0] - e.bS[0], e.bE[1] - e.bS[1]);
  e.t = e.bT = T * Math.sqrt(len / 16); e.hitS = e.hitE = false; e.quiet = !!quiet; e.yaw = e.bA;
  sound('whale_breach', 1.1 * near(e.bS[0], e.bS[1])); DN.sandBurst(e.bS[0], e.bS[1], 1.6); spray(e.bS[0], e.bS[1], 26, 4);
  if (!quiet) bossVoice(e, 'roar', .85);
}
// 포물선 위의 점 (뛰어오르기): s 0 = 출발점, 1 = 떨어지는 점, 밖은 모래 속으로 깊이
function arcAt(e, s) {
  const S = e.bS, E = e.bE, len = Math.hypot(E[0] - S[0], E[1] - S[1]), H = Math.min(4.2, 1.6 + len * .16);
  const z = s < 0 ? s * len * 1.1 : s > 1 ? -(s - 1) * len * 1.1 : 4 * H * s * (1 - s);
  return [lerp(S[0], E[0], s), lerp(S[1], E[1], s), z];
}
function summon(e) {
  const p = G.player, n = e.raged ? 4 : 3;
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU + Math.random(), x = p.x + Math.cos(a) * 3.6, y = p.y + Math.sin(a) * 3.6; if (!canStand(x, y, .6)) continue;
    spawnEnemy('scorp', x, y, Math.max(1, e.lvl - 2)); const s = G.enemies[G.enemies.length - 1];
    Object.assign(s, { awake: true, state: 'under', sub: 'riseW', t: .7 + k * .22, noLoot: true, xpK: .35, gobWave: true });
  }
  setStatus('우르사크의 노래에 모래 전갈들이 깨어나요!', 2); fsQuake('v', 3, .6, 9);
}

DN.aiWhale = (e, dt, dx, dy, dist, spd) => {
  const p = G.player, rg = !!e.raged;
  if (!e.started) { e.started = true; e.state = 'up'; e.upT = 2.6; e.cd = .9; e.moves = 0; }
  if (SURFACED.has(e.state)) e.upT = (e.upT || 0) - dt;
  if (rg && !e.stormed && !window.GALLERY) { e.stormed = true; G.sandStorm = 1; }
  const wantCall = (e.called || 0) < 2 && e.hp < e.maxHp * (e.called ? .35 : .7);
  const st = e.state;
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'diveW'; e.t = WA.diveW; e.gauge = 0; e.lock = 10; sound('whale_dive', .9); } return; }
  if (st === 'up') {
    e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -(rg ? 1.5 : 1.1) * dt, (rg ? 1.5 : 1.1) * dt);
    if (wantCall) { e.called = (e.called || 0) + 1; e.state = 'callW'; e.t = WA.callW; e.done = false; bossVoice(e, 'roar', 1.1); return; }
    e.cd -= dt;
    if (e.upT <= 0 && e.cd < .4) { e.state = 'diveW'; e.t = WA.diveW; sound('whale_dive', near(e.x, e.y)); bossVoice(e, 'grunt', .8); return; }
    if (e.cd <= 0 && !G.over) {
      const c = Math.cos(e.yaw), s = Math.sin(e.yaw), lf = dx * c + dy * s, ls = -dx * s + dy * c;
      e.done = false;
      if (lf < -2.4) { e.state = 'tailW'; e.t = WA.tailW; bossVoice(e, 'grunt'); }
      else if (Math.abs(ls) < 3.6 && Math.abs(lf) < 3.4 && dist < 4.4) { e.state = 'rollW'; e.t = WA.rollW; e.side = ls >= 0 ? 1 : -1; bossVoice(e, 'grunt'); }
      else if (lf > 1.5 && Math.abs(ls) < lf * 1.1 + 1 && !e.inhaled && dist < 11) { e.inhaled = true; e.state = 'inhaleW'; e.t = WA.inhaleW; bossVoice(e, 'roar', .8); }
      else { e.state = 'blowW'; e.t = WA.blowW; sound('whale_puff', .8); }
    }
  } else if (st === 'tailW') { if (e.t <= 0) { e.state = 'tail'; e.t = WA.tail; } }
  else if (st === 'tail') {
    if (!e.done && e.t <= WA.tail - .1) { e.done = true; const q = tailAt(e); bossImpact(q[0], q[1], 1.6, { snd: 'whale_tail' }); DN.sandBurst(q[0], q[1], 1.4); spray(q[0], q[1], 18, 4);
      if (p.roll <= 0 && Math.hypot(p.x - q[0], p.y - q[1]) < TAIL_R) { hurt(e, 2.1, q[0], q[1]); pushP(q[0], q[1], 9); } }
    if (e.t <= 0) { e.state = 'up'; e.cd = rg ? .55 : .9; }
  } else if (st === 'rollW') { if (e.t <= 0) { e.state = 'roll'; e.t = WA.roll; sound('whale_roll', 1); } }
  else if (st === 'roll') {
    if (!e.done && e.t <= WA.roll * .45) { e.done = true; const q = rollAt(e); bossImpact(q[0], q[1], 1.7, { snd: 'boss_slam_big' }); DN.sandBurst(q[0], q[1], 1.6); spray(q[0], q[1], 22, 4.5);
      if (p.roll <= 0 && Math.hypot(p.x - q[0], p.y - q[1]) < ROLL_R) { hurt(e, 2.2, q[0], q[1]); pushP(q[0], q[1], 10); } }
    if (e.t <= 0) { e.state = 'up'; e.cd = rg ? .6 : 1; }
  } else if (st === 'blowW') { if (e.t <= 0) { e.state = 'blow'; e.t = WA.blow; e.done = false; } }
  else if (st === 'blow') {   // 숨구멍에서 모래 분수: 하늘로 솟은 모래 덩이가 내 둘레에 떨어져요
    if (!e.done) {
      e.done = true; const b = blowAt(e), n = rg ? 9 : 7;
      sound('whale_blow', 1); pfx('dirt-explosion', b[0], b[1], { z: 1.4, r: 1.1, life: .6, palette: DN.SAND_PAL }); fsQuake('v', 2.5, .4, 12);
      for (let k = 0; k < 40; k++) G.sparks.push({ x: b[0] + (Math.random() - .5) * .5, y: b[1] + (Math.random() - .5) * .5, z: 1.4, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 7 + Math.random() * 6, t: 0, life: 1 + Math.random() * .6, color: SANDR[2 + (k % 4)], small: k % 2 > 0 });
      for (let k = 0; k < n; k++) { const a = Math.random() * TAU, r = k ? 1 + Math.random() * 3.6 : 0, tx = p.x + Math.cos(a) * r + (p.vx || 0) * .3 * !k, ty = p.y + Math.sin(a) * r + (p.vy || 0) * .3 * !k;
        DN.shoot({ arc: true, sx: b[0], sy: b[1], x: b[0], y: b[1], tx, ty, life: 1.05 + k * .09, hgt: 6.5, kind: 'clod', big: true, lvl: e.lvl, mul: 2.4, src: 'boss' }); }
    }
    if (e.t <= 0) { e.state = 'up'; e.cd = rg ? .8 : 1.3; }
  } else if (st === 'inhaleW') { if (e.t <= 0) { e.state = 'inhale'; e.t = WA.inhale; sound('whale_inhale', 1); } }
  else if (st === 'inhale') {   // 입을 크게 벌려 빨아들여요: 앞쪽이면 끌려가요 (구르면 덜)
    const m = mouthAt(e), mx = m[0] - p.x, my = m[1] - p.y, md = Math.hypot(mx, my), inCone = Math.abs(angDiff(Math.atan2(p.y - e.y, p.x - e.x), e.yaw)) < 1.05;
    if (inCone && md < 11 && md > .8 && !G.over) { const v = (2.2 + (11 - md) * .28) * (p.roll > 0 ? .35 : 1) * dt, nx = p.x + mx / md * v, ny = p.y + my / md * v; if (canStand(nx, ny, .3)) { p.x = nx; p.y = ny; } if (!e.pullSaid) { e.pullSaid = true; setStatus('우르사크가 빨아들여요! 옆으로 빠져나가요', 1.8); } }
    for (let k = 0; k < 3; k++) { const a = e.yaw + (Math.random() - .5) * 2, r = 3 + Math.random() * 7, x = m[0] + Math.cos(a) * r, y = m[1] + Math.sin(a) * r; G.sparks.push({ x, y, z: .1 + Math.random() * .6, vx: (m[0] - x) * 1.6, vy: (m[1] - y) * 1.6, vz: .5, t: 0, life: .55, color: SANDR[3 + (k % 3)], small: true }); }
    if (e.t <= 0) { e.state = 'chompW'; e.t = WA.chompW; }
  } else if (st === 'chompW') { if (e.t <= 0) { e.state = 'chomp'; e.t = WA.chomp; e.done = false; } }
  else if (st === 'chomp') {
    if (!e.done) { e.done = true; const m = mouthAt(e); bossImpact(m[0], m[1], 1.8, { snd: 'whale_chomp' }); fsFocus(m[0], m[1], 1, { life: .25, n: 22, al: .5 });
      if (p.roll <= 0 && Math.hypot(p.x - m[0], p.y - m[1]) < CHOMP_R) { hurt(e, 2.8, m[0], m[1]); pushP(m[0], m[1], 10); } }
    if (e.t <= 0) { e.state = 'up'; e.cd = rg ? .6 : 1; }
  } else if (st === 'callW') {
    if (!e.done && e.t <= .5) { e.done = true; summon(e); bossImpact(e.x, e.y, .9, { snd: 'sand_rumble', rocks: false }); }
    if (e.t <= 0) { e.state = 'up'; e.cd = .6; e.upT = Math.max(e.upT, 1.6); }
  } else if (st === 'diveW') {
    if (Math.random() < dt * 20) spray(e.x + (Math.random() - .5) * 4, e.y + (Math.random() - .5) * 4, 2, 2);
    if (e.t <= 0) { e.state = 'under'; e.sub = 'swim'; e.t = (rg ? 1.5 : 2.3) + Math.random() * .8; e.side = Math.random() < .5 ? -1 : 1; e.moves = (e.moves || 0) + 1; e.inhaled = false; DN.sandBurst(e.x, e.y, 1.4); }
  } else if (st === 'under') {
    if (e.sub === 'swim') {   // 나를 빙 돌며 헤엄쳐요: 등지느러미와 폐허가 모래를 갈라요
      if (wantCall) { e.called = (e.called || 0) + 1; bossVoice(e, 'roar', 1.1); summon(e); }
      const a = Math.atan2(e.y - p.y, e.x - p.x) + e.side * .9, g = keepIn(e, p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7, 2.6), gx = g[0] - e.x, gy = g[1] - e.y;
      e.yaw += clamp(angDiff(Math.atan2(gy, gx), e.yaw), -3 * dt, 3 * dt);
      const v = (rg ? 8.5 : 7) * dt, nx = e.x + Math.cos(e.yaw) * v, ny = e.y + Math.sin(e.yaw) * v, k = keepIn(e, nx, ny, 2.4); e.x = k[0]; e.y = k[1];
      if ((e.rumT = (e.rumT || 0) - dt) <= 0) { e.rumT = .55; sound('whale_swim', .55 * near(e.x, e.y, 16)); }
      if (Math.random() < dt * 30) { const q = fwd(e, WL * .1 + Math.random() * WL * .2, (Math.random() - .5) * 1.6); G.sparks.push({ x: q[0], y: q[1], z: .05, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 1.5 + Math.random() * 2, t: 0, life: .5, color: SANDR[2 + (Math.random() * 3 | 0)], small: true }); }
      if (e.t <= 0 && !G.over) {
        if (e.moves % 2 === 1) { e.sub = 'breachW'; e.t = rg ? .8 : WA.breachW; breachLine(e, Math.atan2(p.y - e.y, p.x - e.x)); e.x = e.bS[0]; e.y = e.bS[1]; e.yaw = e.bA; sound('sand_rumble', .9 * near(e.x, e.y, 16)); }
        else { e.sub = 'bulge'; e.t = WA.bulge; sound('sand_rumble', 1); bossVoice(e, 'grunt', .8); }
      }
    } else if (e.sub === 'breachW') {
      if (Math.random() < dt * 25) spray(e.bS[0], e.bS[1], 2, 2.5);
      if (e.t <= 0) startBreach(e, WA.breach);
    } else if (e.sub === 'bulge') {   // 발밑이 불룩: 처음엔 나를 따라오다 멈춰요
      if (e.t > .35) { const k = 1 - Math.exp(-dt * 9), q = keepIn(e, lerp(e.x, p.x, k), lerp(e.y, p.y, k), 1.5); e.x = q[0]; e.y = q[1]; }
      if (Math.random() < dt * 40) { const a = Math.random() * TAU, r = Math.random() * SURF_R; spray(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 1, 1.5, .05); }
      G.shake = Math.max(G.shake, .08);
      if (e.t <= 0) {
        e.state = 'surface'; e.sub = null; e.t = WA.surface; e.yaw = Math.atan2(dy, dx) + Math.PI * .5 * (Math.random() < .5 ? 1 : -1);
        bossImpact(e.x, e.y, 2, { snd: 'whale_breach' }); DN.sandBurst(e.x, e.y, 2.2); spray(e.x, e.y, 40, 6); bossVoice(e, 'roar', .9);
        if (p.roll <= 0 && dist < SURF_R) { hurt(e, 2.4, e.x, e.y); pushP(e.x, e.y, 11); }
      }
    } else if (e.sub === 'tsu') {   // 대표기 모래 해일: 세 번째 물결을 타고 뛰어올라요
      if (e.t <= 0 && e.tsu) { e.bS = e.tsu.S; e.bE = e.tsu.E; e.bA = e.tsu.a; e.x = e.bS[0]; e.y = e.bS[1]; startBreach(e, 1.05, true); e.tsu = null; }
    }
  } else if (st === 'surface') { if (e.t <= 0) { e.state = 'up'; e.upT = rg ? 4.6 : 5.6; e.cd = .8; } }
  else if (st === 'breach') {
    const len = Math.hypot(e.bE[0] - e.bS[0], e.bE[1] - e.bS[1]), Lf = WL / len, tau = clamp(1 - e.t / e.bT, 0, 1), sh = tau * (1 + Lf), mid = arcAt(e, sh - .45 * Lf);
    e.x = clamp(mid[0], Math.min(e.bS[0], e.bE[0]), Math.max(e.bS[0], e.bE[0])); e.y = clamp(mid[1], Math.min(e.bS[1], e.bE[1]), Math.max(e.bS[1], e.bE[1])); e.yaw = e.bA;
    if (!e.hitS && tau > .04) { e.hitS = true; if (!e.quiet) { bossImpact(e.bS[0], e.bS[1], 1.1, { snd: false }); if (p.roll <= 0 && Math.hypot(p.x - e.bS[0], p.y - e.bS[1]) < 2.2) { hurt(e, 1.6, e.bS[0], e.bS[1]); pushP(e.bS[0], e.bS[1], 7); } } }
    if (!e.hitE && sh >= 1) { e.hitE = true; const E = e.bE; bossImpact(E[0], E[1], 2.3, { snd: 'whale_land' }); DN.sandBurst(E[0], E[1], 2.2); spray(E[0], E[1], 40, 6);
      if (!e.quiet && p.roll <= 0 && Math.hypot(p.x - E[0], p.y - E[1]) < 2.9) { hurt(e, 2.6, E[0], E[1]); pushP(E[0], E[1], 9); } }
    if (tau > .1 && tau < .9 && Math.random() < dt * 40) { const q = arcAt(e, sh - Math.random() * Lf); if (q[2] > .5) G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 0, t: 0, life: .8, color: SANDR[2 + (Math.random() * 3 | 0)], small: Math.random() < .6 }); }
    if (e.t <= 0) {
      e.x = e.bE[0]; e.y = e.bE[1];
      if (rg && !e.second && !e.quiet) { e.second = true; e.state = 'under'; e.sub = 'breachW'; e.t = .6; breachLine(e, e.bA + (Math.random() < .5 ? 1 : -1) * (1.2 + Math.random() * .6)); e.x = e.bS[0]; e.y = e.bS[1]; e.yaw = e.bA; }
      else { e.second = false; e.state = 'under'; e.sub = 'swim'; e.t = 1.1 + Math.random() * .7; e.side = Math.random() < .5 ? -1 : 1; e.moves = (e.moves || 0) + 1; }
    }
  }
};
const aiW0 = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => e.dn === 'sandwhale' ? DN.aiWhale(e, dt, dx, dy, dist, spd) : aiW0(e, dt, dx, dy, dist, spd);

// 대표기 '모래 해일': 나를 지나는 세 갈래 모래 물결(줄 예고)이 차례로 밀려오고, 마지막 물결을 타고 우르사크가 솟아 지나가요
const sgW0 = DN.sig;
DN.sig = (e, id, a) => {
  if (id !== 'sandwhale') return sgW0(e, id, a);
  if (!(e.state === 'under' && e.sub === 'swim')) { e.sigCd = 1.5; return false; }   // 헤엄칠 때만 (드러난 동안은 때릴 틈)
  const p = G.player, a0 = Math.random() * TAU;
  for (let k = 0; k < 3; k++) {
    const ang = a0 + k * Math.PI / 3, off = (Math.random() - .5) * 2.4, Q = [p.x - Math.sin(ang) * off, p.y + Math.cos(ang) * off], T = 1.35 + k * .55;
    const S = keepIn(e, Q[0] - Math.cos(ang) * 9, Q[1] - Math.sin(ang) * 9, 1.5), E = keepIn(e, Q[0] + Math.cos(ang) * 9, Q[1] + Math.sin(ang) * 9, 1.5), len = Math.hypot(E[0] - S[0], E[1] - S[1]);
    sigAdd(e, { shape: 'line', x: S[0], y: S[1], a: Math.atan2(E[1] - S[1], E[0] - S[0]), len, w: 1.15, T, col: [255, 214, 150], mul: 2.3, sand: true, fx: { warn: 'quake', boom: ['dirt-explosion', 'ground-slam'] } });
    if (k === 2) e.tsu = { S, E, a: Math.atan2(E[1] - S[1], E[0] - S[0]) };
  }
  e.state = 'under'; e.sub = 'tsu'; e.t = 1.35 + 2 * .55 - .45;
  return true;
};

// 매 프레임: 모래 해일 줄이 터지면 줄을 따라 모래가 솟구쳐요 · 모래 늪(2페이즈)에 빠지면 느려지고 끌려 들어가요
DN.whaleTick = dt => {
  const p = G.player;
  if (G.sigs) for (const g of G.sigs) if (g.sand && g.done && !g.fxd) { g.fxd = true; for (let s = .5; s < g.len; s += 1.4) { const x = g.x + Math.cos(g.a) * s, y = g.y + Math.sin(g.a) * s; later(s * .02, () => { DN.sandBurst(x, y, .7); spray(x, y, 5, 2.5); }); } sound('whale_wave', 1); }
  if (typeof PHASE !== 'undefined' && PHASE && PHASE.kind === 'quicksand' && PHASE.st === 'done' && p && !G.over) {
    for (const h of PHASE.haz) if (Math.random() < dt * 6) { const a = Math.random() * TAU, r = h.r * (.6 + Math.random() * .4), x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r; G.sparks.push({ x, y, z: .02, vx: (h.x - x) * .9, vy: (h.y - y) * .9, vz: .2, t: 0, life: .9, color: SANDR[1 + (Math.random() * 2 | 0)], small: true }); }
    const z = hazardAt(p.x, p.y, 'quicksand');
    if (z && z.w > .1 && p.roll <= 0 && !(p.iframe > 0)) {
      p.webK = (p.webK || 1) * .45;
      const hx = z.h.x - p.x, hy = z.h.y - p.y, hd = Math.hypot(hx, hy); if (hd > .3) { const v = 1.15 * dt, nx = p.x + hx / hd * v, ny = p.y + hy / hd * v; if (canStand(nx, ny, .3)) { p.x = nx; p.y = ny; } }
      p.hp -= ST.maxHp * .04 * dt; p.combatT = 0; if (p.hp <= 0) { p.hp = 1; }
      if ((p.qsT = (p.qsT || 0) - dt) <= 0) { p.qsT = 2; setStatus('모래 늪! 구르기로 빠져나가요', 1.4); sound('sand_pour', .5); }
    }
  }
  if (G.sandStorm && !G.enemies.some(e => e.dn === 'sandwhale' && e.state !== 'dead')) G.sandStorm = Math.max(0, G.sandStorm - dt * .3);
};
const rsW = DN.reset;
DN.reset = () => { rsW(); G.sandStorm = 0; };
// 모래 늪 바닥 색: 축축하게 어두운 모래가 가운데로 소용돌이쳐요
const hzW = DN.hazColor;
DN.hazColor = (z, ix, iy, fine) => {
  if (z.h.kind !== 'quicksand') return hzW(z, ix, iy, fine);
  const w = z.w, b = bayerAt(ix, iy), g = unproject(ix + .5, iy + .5), dx = g.x - z.h.x, dy = g.y - z.h.y, r = Math.hypot(dx, dy);
  if (w < .16) return b < .5 ? rgb(236, 202, 140) : rgb(214, 172, 110);   // 무너지는 가장자리: 밝은 모래 테
  const sw = ((Math.atan2(dy, dx) / TAU * 3 + r * .9) % 1 + 1) % 1, deep = clamp(w / (z.h.r * .8), 0, 1);
  const v = 2.6 - deep * 1.6 + (sw < .22 ? .7 : 0) + (b - .5) * .8;
  return v > 2.2 ? rgb(176, 130, 80) : v > 1.5 ? rgb(146, 104, 62) : v > .8 ? rgb(118, 82, 48) : rgb(84, 56, 34);
};

/* ---------- 그리기 ---------- */
function whalePose(e) {
  const s = e.state, t = G.time, T = { v: [-2.1, 0, .3, 0, 0, 0], snap: 4 };   // [가운데 높이, 들림, 흔들림, 꼬리 들기, 입, 옆 굴림]
  const u = (k) => clamp(1 - e.t / k, 0, 1);
  if (s === 'under') { T.v = [e.sub === 'bulge' ? -1.6 - (1 - u(WA.bulge)) * .4 : -2.05, 0, .35, 0, 0, 0]; T.snap = e.sub === 'bulge' ? 8 : 4; }
  else if (s === 'surface') { const k = EASE.outQuad(u(WA.surface)); T.v = [lerp(-2.4, .1, k), lerp(.55, .12, k), .05, 0, lerp(1, .35, k), 0]; T.snap = 40; }
  else if (s === 'up') { T.v = [.06 + Math.sin(t * 1.4) * .04, .03, .06, 0, .06 + Math.max(0, Math.sin(t * .7)) * .08, 0]; T.snap = 6; }
  else if (s === 'tailW') { T.v = [.12, -.06, .02, u(WA.tailW) * 1.1, .1, 0]; T.snap = 8; }
  else if (s === 'tail') { T.v = [.04, .02, .02, -.18, .1, 0]; T.snap = 34; }
  else if (s === 'rollW') { T.v = [.14, .02, .02, 0, .15, -.55 * (e.side || 1)]; T.snap = 8; }
  else if (s === 'roll') { T.v = [.0, .0, .02, .2, .2, 1.1 * (e.side || 1)]; T.snap = 26; }
  else if (s === 'blowW') { T.v = [.18 + u(WA.blowW) * .1, .04, .02, 0, 0, 0]; T.snap = 8; }
  else if (s === 'blow') { T.v = [.04, .02, .02, .1, .05, 0]; T.snap = 18; }
  else if (s === 'inhaleW') { T.v = [.12, .12, .02, 0, .7, 0]; T.snap = 10; }
  else if (s === 'inhale') { T.v = [.12, .14 + Math.sin(t * 9) * .02, .03, 0, 1, 0]; T.snap = 10; }
  else if (s === 'chompW') { T.v = [.14, .16, .02, 0, 1.15, 0]; T.snap = 22; }
  else if (s === 'chomp') { T.v = [.02, -.04, .02, 0, 0, 0]; T.snap = 45; }
  else if (s === 'callW') { T.v = [.16, .4, .04, .3, .9, 0]; T.snap = 7; }
  else if (s === 'diveW') { const k = u(WA.diveW); T.v = [lerp(.05, -2.4, k * k), -.32 * Math.sin(k * Math.PI), .1, .4 * k, 0, 0]; T.snap = 30; }
  else if (s === 'groggy') { T.v = [-.12, -.06, .02, -.1, .45, .42]; T.snap = 5; }
  else if (s === 'dead') { const k = clamp(1 - e.t / 1.6, 0, 1); T.v = [-.2 - k * 2.4, -.1, 0, 0, .5, .5]; T.snap = 3; }
  return T;
}
// 등뼈 점 열셋 (꼬리 → 주둥이): 평소엔 몸 방향으로 눕고, 뛰어오를 땐 포물선을 따라 흘러요
function spine(e, V) {
  const N = 12, P = [];
  if (e.state === 'breach' && e.bS) {
    const len = Math.hypot(e.bE[0] - e.bS[0], e.bE[1] - e.bS[1]), Lf = WL / len, tau = clamp(1 - e.t / e.bT, 0, 1), sh = tau * (1 + Lf);
    for (let i = 0; i <= N; i++) { const u = i / N; P.push(arcAt(e, sh - (1 - u) * Lf)); }
  } else {
    const [zc, pitch, wig, tl] = V, fx = Math.cos(e.yaw), fy = Math.sin(e.yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), t = G.time;
    for (let i = 0; i <= N; i++) {
      const u = i / N, f = (u - .55) * WL, s = Math.sin(u * 4.2 - t * 3.2) * wig * (1 - u) * (1 - u) * 1.4;
      const z = zc + f * sp + (u < .38 ? tl * ((.38 - u) / .38) ** 2 * 2.6 : 0);
      P.push([e.x + fx * f * cp - fy * s, e.y + fy * f * cp + fx * s, z]);
    }
  }
  return P;
}
function drawWhale(e) {
  MOBSCALE = null;   // 크기는 몸길이로 직접 (뛰어오를 때 포물선이 일그러지지 않게)
  const t = G.time, dt = clamp(t - (e._gT ?? t), 0, .1); e._gT = t;
  const S = bossEase(e, whalePose(e), dt), V = S.v, jaw = Math.max(0, V[4]), roll = V[5], fl = e.flash > 0, col = c => fl ? c.map(v => Math.round(v + (255 - v) * .45)) : c;   // 몸이 커서 하얗게 다 덮지 않고 밝게만
  const P = spine(e, V), N = P.length - 1;
  // 몸의 틀: 점마다 앞(d)·옆(s)·위(up) — 굴리면 위·옆이 돌아요
  const F = P.map((q, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], d0 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d0) || 1, d = d0.map(v => v / m);
    let sd = [-d[1], d[0], 0]; const sm = Math.hypot(sd[0], sd[1]) || 1; sd = [sd[0] / sm, sd[1] / sm, 0];
    let up = [d[1] * sd[2] - d[2] * sd[1], d[2] * sd[0] - d[0] * sd[2], d[0] * sd[1] - d[1] * sd[0]]; if (up[2] < 0) up = up.map(v => -v);
    const cr = Math.cos(roll), sr = Math.sin(roll), u2 = [up[0] * cr + sd[0] * sr, up[1] * cr + sd[1] * sr, up[2] * cr + sd[2] * sr], s2 = [sd[0] * cr - up[0] * sr, sd[1] * cr - up[1] * sr, sd[2] * cr - up[2] * sr];
    return { p: q, d, s: s2, up: u2, r: rAt(i / N) };
  });
  const at = (i, f, s, h) => { const A = F[i]; return [A.p[0] + A.d[0] * f + A.s[0] * s + A.up[0] * h, A.p[1] + A.d[1] * f + A.s[1] * s + A.up[1] * h, A.p[2] + A.d[2] * f + A.s[2] * s + A.up[2] * h]; };
  const iu = u => Math.round(u * N);
  // 몸통 (가장 높은 곳이 모래 밑이면 몸은 안 그려요)
  let topZ = -9; for (const A of F) topZ = Math.max(topZ, A.p[2] + A.r);
  if (topZ > -.05) {
    for (let i = 0; i < N; i++) capsule(F[i].p, F[i + 1].p, F[i].r, F[i + 1].r, () => col(WC.hide), 'solid');
    // 등: 짙은 등줄기 띠 · 배: 밝은 띠 (턱 아래 주름 포함)
    for (let i = 0; i < N; i++) { const a = at(i, 0, 0, F[i].r * .36), b = at(i + 1, 0, 0, F[i + 1].r * .36); capsule(a, b, F[i].r * .7, F[i + 1].r * .7, () => col(WC.back), 'rough'); }
    for (let i = 3; i < N; i++) { const a = at(i, 0, 0, -F[i].r * .42), b = at(i + 1, 0, 0, -F[i + 1].r * .42); capsule(a, b, F[i].r * .66, F[i + 1].r * .66, () => col(WC.belly), 'solid'); }
    for (let i = iu(.72); i < N; i++) for (const sd of [-1, 1]) { const a = at(i, 0, sd * F[i].r * .35, -F[i].r * .82), b = at(i + 1, 0, sd * F[i + 1].r * .35, -F[i + 1].r * .82); zLine(project(...a), project(...b), rgb(170, 150, 120)); }   // 턱 아래 주름
    // 등 바위판·따개비
    for (let k = 0; k < 16; k++) {
      const u = .26 + hash(k, 3) * .56, i = iu(u), sd = (hash(k, 5) - .5) * 1.1, A = F[i], h = Math.sqrt(Math.max(0, 1 - sd * sd)) * A.r * .92, q = at(i, (hash(k, 7) - .5) * .4, sd * A.r, h);
      sphere(q[0] - A.up[0] * .12, q[1] - A.up[1] * .12, q[2] - A.up[2] * .12, (.16 + hash(k, 9) * .14) * RK, col(k & 1 ? WC.plate : WC.plateD), 'rock');
      if (k % 3 === 0) for (let j = 0; j < 3; j++) sphere(q[0] + (hash(k, j) - .5) * .4, q[1] + (hash(j, k) - .5) * .4, q[2] + .18, .07, col(WC.barn), 'rough');
    }
    // 꼬리지느러미 두 갈래
    { const A = F[0]; for (const sd of [-1, 1]) { let prev = A.p; for (let j = 1; j <= 4; j++) { const v = j / 4, q = at(0, -.25 - v * .9, sd * v * 1.45 * RK, v * .2 + (V[3] > .4 ? v * .4 : 0)); capsule(prev, q, (.3 - v * .2) * RK, (.3 - v * .22) * RK * .9, () => col(WC.fin), 'rough'); prev = q; } } }
    // 가슴지느러미: 헤엄치면 저어요
    { const i = iu(.66), A = F[i], fl2 = Math.sin(t * 3) * .25 + (e.state === 'breach' ? .5 : 0); for (const sd of [-1, 1]) { const r0 = at(i, 0, sd * A.r * .78, -A.r * .35), q1 = at(i, -.6, sd * (A.r + .9), -A.r * .5 + fl2), q2 = at(i, -1.2, sd * (A.r + 1.6), -A.r * .55 + fl2 * 1.5); capsule(r0, q1, .32 * RK, .2 * RK, () => col(WC.fin), 'rough'); capsule(q1, q2, .2 * RK, .05, () => col(WC.fin), 'rough'); } }
    // 머리: 입 선(웃는 듯한 고래수염), 벌리면 아래턱이 내려가요
    const ih = iu(.72), H = F[N];
    const jw = jaw * .55;
    if (jaw > .05) {   // 벌린 입 속: 검붉은 목구멍과 흰 고래수염 가닥
      for (let i = ih; i < N; i++) { const a = at(i, 0, 0, -F[i].r * (.15 + jw * .4)), b = at(i + 1, 0, 0, -F[i + 1].r * (.15 + jw * .4)); capsule(a, b, F[i].r * .62, F[i + 1].r * .55, () => WC.mouth, 'solid'); }
      for (let i = ih; i <= N; i++) for (const sd of [-1, 1]) { const top = at(i, 0, sd * F[i].r * .72, -F[i].r * .2), bot = at(i, jw * .3, sd * F[i].r * .7, -F[i].r * (.25 + jw * 1.1)); zLine(project(...top), project(...bot), rgb(...WC.baleen)); }
    }
    for (let i = ih; i < N; i++) { const dn = jw * ((i - ih) / (N - ih)) * 1.6; const a = at(i, 0, 0, -F[i].r * .55 - dn * F[i].r), b = at(i + 1, 0, 0, -F[i + 1].r * .55 - jw * ((i + 1 - ih) / (N - ih)) * 1.6 * F[i + 1].r); capsule(a, b, F[i].r * .55, F[i + 1].r * .5, () => col(WC.belly), 'rough'); }
    for (let i = ih; i < N; i++) for (const sd of [-1, 1]) { const a = at(i, 0, sd * F[i].r * .9, -F[i].r * .3), b = at(i + 1, 0, sd * F[i + 1].r * .9, -F[i + 1].r * .3); capsule(a, b, .09, .09, () => [62, 44, 36], 'solid'); if ((i & 1) === 0) sphere(a[0], a[1], a[2] - .1, .07, col(WC.baleen), 'solid'); }   // 입 선과 고래수염
    for (const sd of [-1, 1]) {   // 호박빛 눈
      const q = at(iu(.84), 0, sd * F[iu(.84)].r * .9, F[iu(.84)].r * .02), sh = e.state === 'groggy' || e.state === 'dead';
      sphere(q[0], q[1], q[2], .32, col([70, 52, 40]), 'solid'); sphere(q[0] + F[iu(.84)].s[0] * sd * .1, q[1] + F[iu(.84)].s[1] * sd * .1, q[2] + .04, .21, sh ? [120, 100, 80] : fl ? FLASH : WC.eye, sh ? 'solid' : 'glow');
    }
    // 숨구멍: 분수 땐 모래를 뿜어요
    { const q = at(iu(.8), 0, 0, F[iu(.8)].r * .96); sphere(q[0], q[1], q[2], .14, [70, 54, 42], 'solid'); if (e.state === 'blowW') sphere(q[0], q[1], q[2] + .15, .12 + Math.random() * .08, SANDR[4], 'rough'); }
  }
  // 모래 밑: 몸을 따라 길게 솟은 모래 둔덕이 움직여요
  if (e.state === 'under' || (e.state === 'diveW' && V[0] < -1)) for (let i = 1; i < N; i += 1) { const A = F[i], k = A.r / RK; sphere(A.p[0], A.p[1], -.62 * k, .95 * k, SANDR[i & 1 ? 3 : 4], 'rough'); }
  // 등지느러미: 모래 밑에서도 이것이 모래를 갈라요
  { const i = iu(.4), A = F[i], b0 = at(i, .4, 0, A.r * .8), b1 = at(i, -.5, 0, A.r * .8), tip = at(i, -1.4, 0, A.r + 1.5); taper(b0, tip, .34 * RK, .05, col(WC.fin), 'rough'); taper(b1, tip, .24 * RK, .05, col(WC.back), 'rough'); }
  // 등의 폐허: 무너진 열주 둘·걸친 돌·찢긴 도적 깃발·박힌 등불 조각
  { const i = iu(.54), A = F[i], base = at(i, 0, 0, A.r * .9), up = A.up;
    const col1 = at(i, .7, -.65, A.r * .88), col2 = at(i, -.5, .7, A.r * .88), top1 = add3(col1, up, 2.3), top2 = add3(col2, up, 1.5);
    for (const [a, b] of [[col1, top1], [col2, top2]]) { capsule(a, b, .32, .29, () => col(WC.stone), 'rough'); for (let k = 1; k < 4; k++) { const q = [lerp(a[0], b[0], k / 4), lerp(a[1], b[1], k / 4), lerp(a[2], b[2], k / 4)]; sphere(q[0], q[1], q[2], .33, col(WC.stoneD), 'rough'); } }   // 홈 파인 기둥
    for (const q of [top1, col1]) obb(q, A.d.map(v => v * .44), A.s.map(v => v * .44), up.map(v => v * .1), col(WC.stoneD), 'rough');
    obb(add3(top2, up, .14), A.d.map(v => v * .85), A.s.map(v => v * .3), up.map(v => v * .14), col(WC.stoneD), 'rough');   // 걸친 돌
    const pb = at(i, -1.3, .2, A.r * .85), pt = add3(add3(pb, up, 3), A.d, -.7); capsule(pb, pt, .06, .05, () => col(WC.pole), 'wood');
    for (let q = 0; q < 5; q++) for (let j = 0; j < 3; j++) { const w = Math.sin(t * 6 - q) * .1 * q; const c = add3(add3(add3(pt, A.d, -(.18 + q * .2)), up, -.14 - j * .24), A.s, w); if (!(q >= 3 && j === 2) && !(q === 4 && j === 1)) sphere(c[0], c[1], c[2], .14, col((q + j) & 1 ? WC.flag : [130, 34, 30]), 'cloth'); }
    const sh = add3(add3(base, up, .45), A.d, .15), gl = .5 + .5 * Math.sin(t * 3);
    taper(add3(sh, up, -.3), add3(sh, up, .7), .24, .03, fl ? FLASH : [255, 200 + gl * 40, 100 + gl * 60], 'glow');
    if (e.state !== 'dead') e.shardAt = [sh[0], sh[1], sh[2] + .3];
  }
  // 모래와 몸이 만나는 자리: 둘레에 밀려난 모래 둔덕
  if (e.state !== 'breach') for (let i = 0; i <= N; i += 1) { const A = F[i], h = A.p[2]; if (h + A.r < -.1 || h - A.r > .2) continue; const w = Math.sqrt(Math.max(0, A.r * A.r - h * h)) + .15; for (const sd of [-1, 1]) sphere(A.p[0] + A.s[0] * sd * w, A.p[1] + A.s[1] * sd * w, -.36, .52, SANDR[(i + (sd > 0 ? 1 : 0)) & 1 ? 2 : 3], 'rough'); }
  if (e.state === 'breach') { const m = F[iu(.5)].p; castShadow(m[0], m[1], Math.max(0, m[2]), 2.2, 1, .3); }
}
const add3 = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const drW = DN.drawer;
DN.drawer = e => e.dn === 'sandwhale' ? drawWhale : drW(e);
DN.WH = { WA, WL, arcAt, blowAt, tailAt, mouthAt, rollAt, spray };   // 도감 순환이 써요
const deWh = DN.death;
DN.death = e => {   // 쓰러지면 모래 속으로 가라앉으며 온몸에서 모래가 솟아요
  if (e.dn !== 'sandwhale') return deWh(e);
  sound('whale_dive', 1.2);
  for (let i = 0; i < 7; i++) { const q = fwd(e, (i / 6 - .5) * WL * .9); later(i * .14, () => { DN.sandBurst(q[0], q[1], 1.3); spray(q[0], q[1], 10, 3); }); }
};
const bcW = DN.bodyC;
DN.bodyC = e => e.dn === 'sandwhale' ? WC.hide : bcW(e);
// 예고: 뛰어오를 줄 · 솟을 자리 · 꼬리·굴림·덥석 범위
const dwW = DN.drawWorld;
DN.drawWorld = () => {
  dwW();
  const tick = Math.floor(G.time * 12);
  for (const e of G.enemies) {
    if (e.dn !== 'sandwhale' || e.state === 'dead') continue;
    if (e.state === 'under' && e.sub === 'breachW' && e.bS) { const len = Math.hypot(e.bE[0] - e.bS[0], e.bE[1] - e.bS[1]); lineMark(e.bS[0], e.bS[1], e.bA, len, 1.1, HURT, tick); warnDisc(e.bE[0], e.bE[1], 2.9); warnDisc(e.bS[0], e.bS[1], 2.2); ring(e.bE[0], e.bE[1], 2.9, 44, HURT, true); ring(e.bS[0], e.bS[1], 2.2, 36, HURT, true); }
    else if (e.state === 'under' && e.sub === 'bulge') { warnDisc(e.x, e.y, SURF_R); ring(e.x, e.y, SURF_R, 44, HURT, false); }
    else if (e.state === 'tailW') { const q = tailAt(e); warnDisc(q[0], q[1], TAIL_R); ring(q[0], q[1], TAIL_R, 40, HURT, true); }
    else if (e.state === 'rollW') { const q = rollAt(e); warnDisc(q[0], q[1], ROLL_R); ring(q[0], q[1], ROLL_R, 44, HURT, true); }
    else if (e.state === 'inhale' || e.state === 'chompW') { const q = mouthAt(e); warnDisc(q[0], q[1], CHOMP_R, e.state === 'chompW' ? 1 : .3); ring(q[0], q[1], CHOMP_R, 40, e.state === 'chompW' ? rgb(255, 236, 220) : HURT, true); }
  }
};

/* ---------- 고래뼈 분지: 보스방 먼 쪽을 두른 거대한 갈비뼈와 머리뼈 (굽기) ---------- */
const BONE2 = [[240, 220, 178], [222, 196, 150], [186, 158, 114], [150, 124, 88]];
function bigRib(x, y, a, h, lean, seed) {   // 땅에서 곧게 솟다 안쪽으로 둥글게 휘어 내려오는 갈비뼈 하나
  let prev = null;
  const N = 14, bend = .72 + hash(seed, 5) * .18, sx = -Math.sin(a), sy = Math.cos(a), tw = (hash(seed, 7) - .5) * .5;
  for (let k = 0; k <= N; k++) {
    const v = k / N, th = v * Math.PI * bend;   // 활 모양: 처음엔 위로, 끝은 안쪽으로 기울어 내려옴
    const out = (1 - Math.cos(th)) * h * lean, z = Math.sin(th) * h, sd = Math.sin(v * Math.PI) * tw;
    const r = (.42 - v * .26) * (.85 + h / 9) * (k === 0 ? 1.25 : 1);
    const q = [x + Math.cos(a) * out + sx * sd, y + Math.sin(a) * out + sy * sd, z - .25];
    if (prev) capsule(prev, q, prev.r, r, () => BONE2[k === 1 ? 2 : (k * 7 + seed) % 5 === 0 ? 1 : 0], 'solid');
    q.r = r; prev = q;
    if (k === N && hash(seed, 2) < .45) sphere(q[0], q[1], q[2] - .08, r * 1.35, BONE2[2], 'rough');   // 부러진 끝
  }
  sphere(x, y, -.1, .62 * (.85 + h / 9), BONE2[3], 'rough');   // 모래에 묻힌 뿌리
  castShadow(x + Math.cos(a) * h * lean * .5, y + Math.sin(a) * h * lean * .5, h * .55, 1.1, .7);
}
const ddW = DN.decorateDesert;
DN.decorateDesert = (lo, hi, inView) => {
  ddW(lo, hi, inView);
  const g = MAP.bossGate; if (!g || ZONES[MAP.zone].boss !== 'sandwhale') return;
  const R0 = g.room, ga = Math.atan2(g.y - R0.y, g.x - R0.x);
  for (let k = 0; k < 13; k++) {
    const a = -Math.PI * .75 + (k - 6) * .26, x = R0.x + Math.cos(a) * (R0.r + .8), y = R0.y + Math.sin(a) * (R0.r + .8);
    if (!inView(x, y) || Math.abs(angDiff(a, ga)) < .7) continue;
    const far = -(Math.cos(a) + Math.sin(a)) / Math.SQRT2;   // 1 = 화면 위쪽(먼 쪽)
    bigRib(x, y, a + Math.PI, far > .5 ? 4.4 + hash(k, 1) * 1.4 : 1.5 + hash(k, 1) * .6, far > .5 ? .62 : .5, k);
  }
  { const a = -Math.PI * .75, x = R0.x + Math.cos(a) * (R0.r + 3.4), y = R0.y + Math.sin(a) * (R0.r + 3.4);   // 먼 쪽에 반쯤 묻힌 머리뼈
    if (inView(x, y) && Math.abs(angDiff(a, ga)) > .7) {
      for (let k = 0; k < 6; k++) { const f = (k - 2.5) * .7; sphere(x - Math.sin(a) * f, y + Math.cos(a) * f, .5 - Math.abs(k - 2.5) * .12, 1.2 - Math.abs(k - 2.5) * .14, BONE2[k & 1], 'solid'); }
      for (const sd of [-1, 1]) sphere(x - Math.sin(a) * sd * 1.1 + Math.cos(a) * -.6, y + Math.cos(a) * sd * 1.1 + Math.sin(a) * -.6, .9, .36, [70, 54, 40], 'solid');
    } }
};
})();

/* ---------- 모래 바다 도감 (gallery.html 적 탭): 게임 그대로의 몸과 예고를 순환으로 ---------- */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, DESERT = new Set(['scorp', 'viper', 'antlion', 'camellancer', 'camelarcher', 'sandwhale']);
Object.assign(DN.GAL, {
  scorp: { reg: 10, name: '모래 전갈', type: '일반 적', icon: '🦂', desc: '모래 속을 파고 다가오는 누런 전갈. 가만히 있을 땐 모래 위로 꼬리 끝만 빼꼼 나와 있고, 깨면 모래가 불룩 솟으며 다가와요. 빨간 고리가 보이면 곧 모래를 터뜨리며 솟아올라 들이받아요. 위에선 집게로 두 번 집고, 꼬리를 치켜들면 독침(독). 한참 싸우거나 많이 맞으면 다시 모래 속으로 파고들어요.', rows: [['체력', '보통의 0.78배'], ['솟아오르기', '반경 1.35칸 · 1.05배 · 밀쳐내요'], ['집게', '0.62배 두 번'], ['독침', '0.95배 · 독 2.6초'], ['나오는 곳', '모래 바다 (구역 14·15) · 우르사크가 깨우기도']] },
  viper: { reg: 10, name: '모래 독사', type: '일반 적', icon: '🐍', desc: '뿔 달린 모래빛 독사. 늘 모래 속을 헤엄쳐 다니다 5~7칸 떨어진 곳에서 고개를 쳐들고 독을 두 번 뱉어요. 가까이 가면 물고(독), 맞으면 놀라 다시 숨기도 해요. 고개를 내민 3초가 때릴 틈이에요.', rows: [['체력', '보통의 0.5배'], ['독 뱉기', '0.7배 · 포물선 · 떨어진 자리에 독'], ['물기', '0.8배 · 독 2.2초'], ['나오는 곳', '모래 바다']] },
  antlion: { reg: 10, name: '개미지옥', type: '정예', icon: '🕳', desc: '깔때기 모래 구덩이 가운데 숨은 큰 턱 벌레. 구덩이(반경 3.4칸)에 들어서면 가운데로 끌려 들어가고 느려져요(구르면 버텨요). 가운데 가까이 가면 턱을 벌렸다(빨간 고리) 크게 물고, 멀면 모래 덩이 셋을 던져요(맞으면 잠깐 느려져요). 체력이 반쯤 깎이면 모래 속으로 파고들어 다른 자리에 새 구덩이를 파요.', rows: [['빨아들이기', '구덩이 안 · 느려짐 ×0.75'], ['물기', '반경 2.1칸 · 1.3배 · 밀쳐내요'], ['모래 덩이', '0.9배 셋 · 느려짐 0.9초'], ['옮겨 가기', '체력 50%에 한 번'], ['나오는 곳', '모래 바다']] },
  camellancer: { reg: 10, name: '낙타 창기병', type: '일반 적', icon: '🐪', desc: '터번에 얼굴 가리개를 한 도적이 낙타를 타고 긴 창을 들었어요. 네다섯이 한 떼로 길을 따라 돌아다니다(먼지·발굽 소리) 하나라도 나를 보면 뿔나팔을 불고 다 같이 달려들어요. 8칸쯤 떨어져 빙빙 돌다 창을 내리면(긴 빨간 줄) 곧게 돌진해 지나가고, 크게 돌아 다시 와요. 붙으면 창으로 찔러요. 떼마다 깃발을 단 도적 두목(체력 1.7배)이 있어요 — 두목이 다치면 떼 전체가 빨라져요.', rows: [['체력', '보통의 1.15배 · 두목은 1.7배 더'], ['돌진', '1.35배 · 11칸 줄 예고 · 한 번에 하나(두목이 있으면 둘)'], ['찌르기', '붙었을 때'], ['떼', '4~5기 · 26칸 넘게 떨어지면 돌아가요'], ['나오는 곳', '모래 바다']] },
  camelarcher: { reg: 10, name: '낙타 궁기병', type: '일반 적', icon: '🏹', desc: '활과 화살통을 멘 낙타 도적. 7~8칸 거리를 두고 나를 빙 돌며, 멈춰 활을 당기면(옅은 줄이 나를 따라와요) 화살을 쏴요. 두목이 살아 있으면 가끔 세 발을 부채꼴로. 다가가면 낙타를 몰아 달아나요 — 창기병이 돌진한 틈에 쫓아가세요.', rows: [['체력', '보통의 0.9배'], ['화살', '일반 화살 · 두목이 있으면 35%는 세 발'], ['거리', '7.5칸을 지켜요 · 4칸 안이면 달아남'], ['나오는 곳', '모래 바다']] },
  sandwhale: { reg: 10, name: '모래고래 우르사크', type: '보스', icon: '🐋', desc: '모래 바다의 주인. 등에 옛 신전의 기둥과 깃발을 얹은 채 모래 속을 헤엄치는 거대한 고래예요. 바위 비늘과 따개비, 호박빛 눈, 고래수염 입, 등의 폐허 사이에 등불 조각. 고래뼈 분지 한가운데서 드러나 있는 동안만 때릴 수 있어요 — 꼬리로 뒤를 내려치고, 옆으로 몸을 굴려 깔아뭉개고, 숨구멍으로 모래 분수를 뿜어 내 둘레에 모래 덩이를 떨어뜨리고, 입을 크게 벌려 빨아들였다 덥석 물어요(모두 빨간 원). 그다음 모래 속으로 잠수해 나를 빙빙 돌다가, 발밑이 불룩해지면 솟아오르거나 줄 예고를 따라 모래 위로 크게 뛰어올라 반대편에 떨어져요. 체력 70%·35%에 노래로 모래 전갈을 깨워요.', rows: [['드러남', '약 4~5초 · 이때만 때릴 틈'], ['꼬리·굴리기', '2.1배·2.2배 · 반경 3.2·3.7칸'], ['모래 분수', '2.4배 모래 덩이 7개 (격노 9개)'], ['빨아들이기·물기', '앞쪽이면 끌려가요 · 2.8배'], ['솟아오르기', '발밑이 불룩 → 반경 3.2칸 · 2.4배'], ['뛰어오르기', '줄 예고 · 출발 1.6배 · 떨어지는 자리 2.6배 (격노하면 두 번)'], ['모래 해일', '대표기 · 세 갈래 모래 물결 줄 · 마지막 물결을 타고 뛰어올라요'], ['2페이즈', '모래 폭풍 · 바닥 다섯 곳이 모래 늪 — 빨려 들고 느려지고 따끔 · 구르면 빠져나와요'], ['등불 조각', '등의 폐허 사이'], ['나오는 곳', '모래 바다 · 고래뼈 분지']] },
});
const gs0 = DN.galSpawn;
DN.galSpawn = (id, at) => {
  if (!DESERT.has(id)) return gs0(id, at);
  G.enemies = []; DN.reset();
  if (id === 'sandwhale') { spawnEnemy('boss', at, at, 27); Object.assign(G.enemies[0], DN.LATE_BOSS.sandwhale, { bossId: 'sandwhale' }); }
  else if (id === 'antlion') { spawnEnemy('elite', at, at, 25); Object.assign(G.enemies[0], { dn: 'antlion', ename: '개미지옥', r: 1, kind: 'antlion', pal: null }); }
  else spawnEnemy(id, at, at, 24);
  const e = G.enemies[0]; Object.assign(e, { awake: true, hx: e.x, hy: e.y, state: 'chase', sub: null, t: 0, cd: 9, yaw: .785, flash: 0, pitK: 1 });
};
const gsd0 = DN.GAL_SOUNDS, TOOL = '합성 (tools/dnsfx.py)', MIX = '기존 샘플 겹침';
DN.GAL_SOUNDS = SRC => [...gsd0(SRC), ['던전 · 모래 바다', [
  ['sand_rumble', '모래 우르릉', '전갈이 솟기 전 · 우르사크 잠수', MIX], ['sand_burst', '모래 터짐', '전갈·독사·개미지옥이 솟을 때', TOOL + ' + ' + MIX], ['sand_pour', '모래 흘러내림', '모래 늪 · 개미지옥', TOOL],
  ['scorp_snap', '집게 딱', '모래 전갈 · 독사 물기', MIX], ['scorp_sting', '독침', '모래 전갈', MIX], ['scorp_die', '전갈 죽음', '모래 전갈', 'OpenGameArt CC0 벌레 녹음 + ' + MIX],
  ['viper_hiss', '독사 쉬익', '모래 독사', TOOL], ['viper_spit', '독 뱉기', '모래 독사', TOOL + ' + ' + MIX], ['antlion_snap', '큰 턱 물기', '개미지옥', MIX], ['sand_throw', '모래 덩이 던지기', '개미지옥 · 우르사크', MIX],
  ['hoof_trot', '낙타 발굽', '돌아다니는 도적 떼', MIX], ['camel_grunt', '낙타 울음', '낙타 도적', '곰 으르렁(OpenGameArt CC0)을 높여 (tools/dnsfx.py)'], ['bandit_yell', '도적 기합', '창기병 돌진', '악마 목소리(OpenGameArt CC0) (tools/dnsfx.py)'], ['camel_charge', '낙타 돌진', '창기병', MIX], ['bow_shot', '활 쏘기', '궁기병', MIX],
  ['whale_swim', '모래 헤엄', '우르사크 잠수 중', MIX], ['whale_breach', '모래 위로 솟구침', '우르사크', TOOL + ' + ' + MIX], ['whale_land', '떨어지며 쿵', '우르사크 뛰어오르기', MIX], ['whale_blow', '숨구멍 모래 분수', '우르사크', TOOL + ' + ' + MIX],
  ['whale_inhale', '빨아들이기', '우르사크', TOOL], ['whale_chomp', '덥석 물기', '우르사크', MIX], ['whale_tail', '꼬리 내려치기', '우르사크', MIX], ['whale_dive', '잠수', '우르사크', TOOL + ' + ' + MIX], ['whale_wave', '모래 해일', '우르사크 대표기', MIX],
  ['bv_sandwhale_roar', '우르사크 노래', '깨어날 때 · 뛰어오를 때 · 전갈 깨우기', SRC], ['bv_sandwhale_grunt', '우르사크 웅웅', '기술 준비 · 잠수', SRC], ['bv_sandwhale_die', '우르사크 마지막 노래', '쓰러질 때', SRC]]]];
const go0 = DN.galOwnDeath;
DN.galOwnDeath = e => go0(e) || DESERT.has(e.dn);
const gl0 = DN.galShotLand;
DN.galShotLand = s => {
  if (s.kind === 'clod') { DN.sandBurst(s.x, s.y, s.big ? .9 : .55); sound('sand_thud', .35); return; }
  if (s.kind === 'arrow') { dustRing(s.x, s.y, 3, .2); return; }
  if (gl0) gl0(s);
};
// 순환 표: [[상태, 길이], …] → 지금 상태·남은 시간·지난 시간
function seg(L, t) { let u = t, i = 0; while (i < L.length - 1 && u >= L[i][1]) { u -= L[i][1]; i++; } return { st: L[i][0], T: L[i][1], u, rest: Math.max(0, L[i][1] - u), i }; }
const total = L => L.reduce((a, b) => a + b[1], 0);
function trail(e) { const L = e.trail || (e.trail = []); if (!L.length || Math.hypot(L[L.length - 1][0] - e.x, L[L.length - 1][1] - e.y) > .35) { L.push([e.x, e.y, G.time]); if (L.length > 14) L.shift(); } }
const SCO_L = [['dig', 1.4], ['riseW', .6], ['rise', .36], ['chase', .5], ['pinchW', .38], ['pinch', .24], ['pinchW', .14], ['pinch', .24], ['chase', .3], ['stingW', .62], ['sting', .26], ['chase', .4], ['burrowW', .55], ['lurk', .4]];
const VIP_L = [['swim', 1.4], ['popW', .42], ['up', .6], ['spitW', .5], ['up', .6], ['biteW', .3], ['bite', .2], ['up', .5], ['sinkW', .3], ['swim2', .5]];
const ANT_L = [['pit', 1.5], ['snapW', .45], ['snap', .24], ['pit', .8], ['tossW', .55], ['pit', 1.2], ['groggy', 1], ['pit', .3]];
const LAN_L = [['circle', 1.6], ['chargeW', .62], ['charge', .6], ['wheel', 1.1], ['back', 1], ['stabW', .42], ['stab', .2], ['chase', .6]];
const ARC_L = [['circle', 1.8], ['drawW', .6], ['loose', .8], ['drawW', .6], ['loose', 1.2]];
const WA_ = () => DN.WH.WA;
const WHA_L = () => { const A = WA_(); return [['up', 1.4], ['blowW', A.blowW], ['blow', A.blow], ['up', .5], ['tailW', A.tailW], ['tail', A.tail], ['up', .4], ['inhaleW', A.inhaleW], ['inhale', 1.3], ['chompW', A.chompW], ['chomp', A.chomp], ['up', .4], ['rollW', A.rollW], ['roll', A.roll], ['diveW', A.diveW], ['swim', 1.6], ['bulge', A.bulge], ['surface', A.surface], ['up', .5], ['breachW', A.breachW], ['breach', A.breach], ['groggy', 1.2], ['dead', 1.6]]; };
const gf0 = DN.galFrame;
DN.galFrame = (e, t, dt) => {
  if (!DESERT.has(e.dn)) return gf0(e, t, dt);
  const once = (key, f) => { if (e._g !== key) { e._g = key; f(); } };
  const F = .785, P = G.player, fx = Math.cos(F), fy = Math.sin(F), at = (f, s = 0) => [e.hx + fx * f - fy * s, e.hy + fy * f + fx * s];
  const put = q => { e.x = q[0]; e.y = q[1]; };
  e.flash = 0; e.sub = null; e.hasteT = 0; e.yaw = F;
  if (e.dn === 'scorp') {   // 6초: 모래 속 접근 → 고리 → 솟구침 → 집게 둘 → 독침 → 파고들기
    const S = seg(SCO_L, t % total(SCO_L));
    if (S.i === 0) { e._g = null; e.trail = null; }
    if (S.st === 'dig') { e.state = 'under'; e.sub = 'dig'; put(at(-2.6 + S.u / S.T * 2.6, Math.sin(S.u * 3) * .5)); e.yaw = F + Math.cos(S.u * 3) * .4; trail(e); }
    else if (S.st === 'riseW') { e.state = 'under'; e.sub = 'riseW'; e.t = S.rest; put(at(0)); trail(e); }
    else if (S.st === 'lurk') { e.state = 'under'; e.sub = 'lurk'; put(at(-2.6)); }
    else {
      put(at(0)); e.state = S.st; e.t = S.rest;
      if (S.st === 'rise') once('rise', () => { e.trail = null; DN.sandBurst(e.x, e.y, 1); sound('sand_burst', .5); });
      if (S.st === 'pinch') { put(at(S.u / S.T * .4)); once('p' + S.i, () => sound('scorp_snap', .45)); }
      if (S.st === 'sting') { put(at(S.u / S.T * .3)); once('st', () => sound('scorp_sting', .5)); }
      if (S.st === 'chase') e.stride = t * 6;
      if (S.st === 'burrowW' && S.rest < .05) once('bur', () => DN.sandBurst(e.x, e.y, .6));
    }
  } else if (e.dn === 'viper') {   // 5.3초: 헤엄 → 쳐들기 → 독 뱉기 → 물기 → 숨기
    const S = seg(VIP_L, t % total(VIP_L));
    if (S.i === 0) { e._g = null; e.trail = null; }
    if (S.st === 'swim' || S.st === 'swim2') { e.state = 'under'; e.sub = 'swim'; const a = (S.st === 'swim' ? S.u / S.T : 1 + S.u / S.T * .3) * 3 - 1.5; put(at(Math.sin(a) * 1.6 - 1, Math.cos(a) * 1.4)); e.yaw = F + a + Math.PI / 2 + Math.sin(t * 9) * .4; trail(e); }
    else if (S.st === 'popW') { e.state = 'under'; e.sub = 'popW'; e.t = S.rest; put(at(-1)); trail(e); }
    else {
      put(at(-1)); e.state = S.st; e.t = S.rest; e._popAt = e._popAt || G.time;
      if (S.i === 2) once('pop', () => { e.trail = null; e._popAt = G.time; DN.sandBurst(e.x, e.y, .55); sound('viper_hiss', .45); });
      if (S.i === 4) once('spit', () => { DN.shoot({ x: e.x + fx * .4, y: e.y + fy * .4, z: 1, arc: true, sx: e.x, sy: e.y, tx: P.x, ty: P.y, life: .6, hgt: 1.6, kind: 'poison', mul: .7 }); sound('viper_spit', .5); });
      if (S.st === 'bite') once('bite', () => sound('scorp_snap', .4));
      if (S.st === 'sinkW' && S.rest < .05) once('sink', () => DN.sandBurst(e.x, e.y, .4));
    }
  } else if (e.dn === 'antlion') {   // 6초: 구덩이 → 턱 벌리기 → 물기 → 모래 덩이 셋 → 지침
    const S = seg(ANT_L, t % total(ANT_L)); put(at(0)); e.pitK = 1; e.state = S.st; e.t = S.rest;
    if (S.i === 0) e._g = null;
    if (S.st === 'snapW') once('cl', () => sound('antlion_click', .55));
    if (S.st === 'snap') once('sn', () => sound('antlion_snap', .6));
    if (S.i === 5) once('toss', () => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + .3, r = k ? 1.2 : 0; DN.shoot({ x: e.x, y: e.y, z: .6, arc: true, sx: e.x, sy: e.y, tx: P.x + Math.cos(a) * r, ty: P.y + Math.sin(a) * r, life: .7 + k * .1, hgt: 2.6, kind: 'clod' }); } sound('sand_throw', .5); DN.sandBurst(e.x, e.y, .5); });
    e.gauge = (t * 12) % 100;
  } else if (e.dn === 'camellancer') {   // 6.1초: 빙빙 → 창 내림 → 돌진 → 크게 돌아 → 찌르기
    const S = seg(LAN_L, t % total(LAN_L)); e.state = S.st === 'circle' || S.st === 'back' ? 'chase' : S.st === 'wheel' ? 'wheel' : S.st; e.t = S.rest; e.aim = F; e.side = 1;
    if (S.i === 0) e._g = null;
    if (S.st === 'circle') { const a = S.u / S.T * TAU; put(at(-2.6 + Math.sin(a) * 1.2, -1.2 + Math.cos(a) * 1.2)); e.yaw = F - a + Math.PI; }
    else if (S.st === 'chargeW') { put(at(-2.6)); once('cw', () => { sound('camel_grunt', .5); sound('bandit_yell', .4); }); }
    else if (S.st === 'charge') { put(at(-2.6 + S.u / S.T * 5.2)); once('ch', () => sound('camel_charge', .55)); if (Math.random() < dt * 30) G.sparks.push({ x: e.x - fx * .8, y: e.y - fy * .8, z: .1, vx: -fx * 2 + (Math.random() - .5), vy: -fy * 2 + (Math.random() - .5), vz: 1 + Math.random(), t: 0, life: .5, color: DN.SANDR[3], small: true }); }
    else if (S.st === 'wheel') { const a = S.u / S.T * Math.PI; put(at(2.6 + Math.sin(a) * 1.3, 1.3 - Math.cos(a) * 1.3)); e.yaw = F + a; }
    else if (S.st === 'back') { const q0 = at(2.6, 2.6), q1 = at(-1.2), u = S.u / S.T; put([lerp(q0[0], q1[0], u), lerp(q0[1], q1[1], u)]); e.yaw = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]) * (1 - u) + F * u; }
    else { put(at(-1.2)); if (S.st === 'stab') once('stab', () => sound('gd_stab', .5)); }
    e.stride = (e.stride || 0) + dt * (S.st === 'charge' ? 70 : 24);
  } else if (e.dn === 'camelarcher') {   // 5초: 빙빙 → 활 당기기 → 한 발 → 세 발
    const S = seg(ARC_L, t % total(ARC_L)); e.side = 1; e.t = S.rest;
    if (S.i === 0) e._g = null;
    if (S.st === 'circle') { e.state = 'chase'; const a = S.u / S.T * TAU; put(at(-1.4 + Math.sin(a) * 1.3, Math.cos(a) * 1.3 - 1.3)); e.yaw = F - a + Math.PI; e.stride = (e.stride || 0) + dt * 24; }
    else if (S.st === 'drawW') { e.state = 'drawW'; put(at(-1.4)); e.aim = F; e.yaw = F + .9; once('dw' + S.i, () => sound('bow_draw', .4)); }
    else { e.state = 'chase'; put(at(-1.4)); e.yaw = F + .9 * (1 - Math.min(1, S.u * 3)); once('ls' + S.i, () => { for (const s of S.i === 4 ? [-.16, 0, .16] : [0]) { const a = F + s; DN.shoot({ x: e.x + Math.cos(a) * .6, y: e.y + Math.sin(a) * .6, z: 1.6, dx: Math.cos(a), dy: Math.sin(a), v: 16, life: .45, kind: 'arrow' }); } sound('bow_shot', .5); }); }
  } else if (e.dn === 'sandwhale') {   // 17.8초: 드러남 → 모래 분수 → 꼬리 → 빨아들여 물기 → 굴리기 → 잠수 → 빙빙 → 발밑 솟구침 → 뛰어오르기 → 지침 → 쓰러짐
    const W = DN.WH, L = WHA_L(), S = seg(L, t % total(L)); e.state = S.st; e.t = S.rest; e.yaw = F - Math.PI / 2; const cx = e.hx - 2.6, cy = e.hy - 2.6; put([cx, cy]); e.raged = false;
    if (S.i === 0) { e._g = null; e.side = 1; }
    const k = .6;   // 도감에선 흔들림·쿵을 줄여요
    if (S.st === 'blow') once('blow', () => { const b = W.blowAt(e); sound('whale_blow', .6); pfx('dirt-explosion', b[0], b[1], { z: 1.4, r: 1.1, life: .6, palette: DN.SAND_PAL });
      for (let q = 0; q < 40; q++) G.sparks.push({ x: b[0] + (Math.random() - .5) * .5, y: b[1] + (Math.random() - .5) * .5, z: 1.4, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 7 + Math.random() * 6, t: 0, life: 1 + Math.random() * .5, color: DN.SANDR[2 + (q % 4)], small: q % 3 > 0 });
      for (let q = 0; q < 7; q++) { const a = q * .9, r = q ? 1 + (q % 3) * 1.1 : 0; DN.shoot({ arc: true, sx: b[0], sy: b[1], x: b[0], y: b[1], tx: P.x + Math.cos(a) * r, ty: P.y + Math.sin(a) * r, life: 1.05 + q * .09, hgt: 6.5, kind: 'clod', big: true }); } });
    if (S.st === 'tail') once('tail', () => { const q = W.tailAt(e); bossImpact(q[0], q[1], 1.6 * k, { snd: 'whale_tail' }); DN.sandBurst(q[0], q[1], 1.4); W.spray(q[0], q[1], 18, 4); });
    if (S.st === 'inhale') { once('inh', () => sound('whale_inhale', .6)); const m = W.mouthAt(e); for (let q = 0; q < 3; q++) { const a = e.yaw + (Math.random() - .5) * 2, r = 3 + Math.random() * 7, x = m[0] + Math.cos(a) * r, y = m[1] + Math.sin(a) * r; G.sparks.push({ x, y, z: .1 + Math.random() * .6, vx: (m[0] - x) * 1.6, vy: (m[1] - y) * 1.6, vz: 0, t: 0, life: .55, color: DN.SANDR[3 + (q % 3)], small: true }); } }
    if (S.st === 'chomp') once('chomp', () => { const m = W.mouthAt(e); bossImpact(m[0], m[1], 1.8 * k, { snd: 'whale_chomp' }); });
    if (S.st === 'roll') { e.side = 1; once('roll', () => sound('whale_roll', .6)); if (S.u > W.WA.roll * .55) once('rl', () => { const q = W.rollAt(e); bossImpact(q[0], q[1], 1.7 * k, { snd: 'boss_slam_big' }); DN.sandBurst(q[0], q[1], 1.6); }); }
    if (S.st === 'rollW') e.side = 1;
    if (S.st === 'diveW') once('dive', () => sound('whale_dive', .6));
    if (S.st === 'swim') { e.state = 'under'; e.sub = 'swim'; const a = S.u / S.T * TAU * .8; put([cx + Math.cos(a) * 2.6, cy + Math.sin(a) * 2.6]); e.yaw = a + Math.PI / 2; if (Math.random() < dt * 4) sound('whale_swim', .3); }
    if (S.st === 'bulge') { e.state = 'under'; e.sub = 'bulge'; put([cx + 1, cy + 1]); if (Math.random() < dt * 30) { const a = Math.random() * TAU, r = Math.random() * 3; W.spray(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 1, 1.5, .05); } }
    if (S.st === 'surface') { put([cx + 1, cy + 1]); once('surf', () => { bossImpact(e.x, e.y, 2 * k, { snd: 'whale_breach' }); DN.sandBurst(e.x, e.y, 2.2); W.spray(e.x, e.y, 40, 6); }); }
    if (S.st === 'up' && S.i === 18) put([cx + 1, cy + 1]);
    if (S.st === 'breachW' || S.st === 'breach') {
      const a = -Math.PI / 4 + .25; e.bS = [cx - Math.cos(a) * 4.2, cy - Math.sin(a) * 4.2]; e.bE = [cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2]; e.bA = a; e.yaw = a;
      const len = 8.4; e.bT = S.T * Math.sqrt(len / 16);
      if (S.st === 'breachW') { e.state = 'under'; e.sub = 'breachW'; put(e.bS); if (Math.random() < dt * 25) W.spray(e.bS[0], e.bS[1], 2, 2.5); }
      else {
        e.t = Math.max(0, e.bT - S.u); const Lf = W.WL / len, tau = clamp(1 - e.t / e.bT, 0, 1), sh = tau * (1 + Lf), mid = W.arcAt(e, sh - .45 * Lf);
        e.x = clamp(mid[0], Math.min(e.bS[0], e.bE[0]), Math.max(e.bS[0], e.bE[0])); e.y = clamp(mid[1], Math.min(e.bS[1], e.bE[1]), Math.max(e.bS[1], e.bE[1]));
        once('br', () => { sound('whale_breach', .7); DN.sandBurst(e.bS[0], e.bS[1], 1.6); W.spray(e.bS[0], e.bS[1], 26, 4); });
        if (sh >= 1) once('land', () => { bossImpact(e.bE[0], e.bE[1], 2.3 * k, { snd: 'whale_land' }); DN.sandBurst(e.bE[0], e.bE[1], 2.2); W.spray(e.bE[0], e.bE[1], 40, 6); });
      }
    }
    if (S.st === 'groggy' || S.st === 'dead') { const a = -Math.PI / 4 + .25; put([cx + Math.cos(a) * (4.2 - W.WL * .4), cy + Math.sin(a) * (4.2 - W.WL * .4)]); e.yaw = a; }
    if (S.st === 'dead') once('die', () => sound('whale_dive', .6));
    e.gauge = (t * 6) % 100;
  }
  DN.galShots(dt);
  DN.drawer(e)(e);
};
})();

/* ======================================================================================================
   4. 오우거 동굴 (지역 11, 서리 고원과 화산 사이): 고원 아래 산속을 뚫고 화산 쪽으로 이어지는 따뜻한 큰 굴.
      모닥불·화로 빛만 붉고 나머지는 흙빛 어둠. 바닥엔 잿더미·큰 발자국·갉아 먹은 뼈, 벽 밑엔 화로·고기 건조대·가죽 틀·거수의 엄니,
      주술사의 초록 불 토템. 끓는 온천 골을 건너는 돌판 다리.
      몹: 몽둥이꾼·투석꾼·주술사(속박 고리·약화 저주·피의 의식·토템)·주술 토템, 정예 두머리 오우거.
      보스 오우거 대족장 바르곤: 등불 조각을 고기인 줄 알고 삼켜 배가 빛나는 먹보 족장. 선돌 몽둥이·움켜쥐기·족장의 사슬·고기 뜯기, 2페이즈 주술 가면.
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
/* ---------- 1. 지역 표 ---------- */
const OROCK = [[26, 20, 17], [48, 39, 32], [74, 61, 50], [106, 89, 72], [148, 127, 104]];
Object.assign(DN.LOOK, { 11: { rock: OROCK, sand: [118, 100, 80], thorn: [62, 50, 40], scrub: [[52, 44, 36], [74, 62, 48], [104, 88, 66]],
  grass: [[34, 28, 23], [48, 40, 33], [64, 54, 44], [84, 71, 57], [110, 95, 76]] } });
DN.RES[11] = { fire: -10, cold: 15, light: 0 };   // 오우거는 추위엔 강하고 불엔 약해요
Object.assign(DN.KIND_RES, { ogrechief: { fire: -10, cold: 20 } });
DN.REGION_WORD[11] = '오우거 굴'; DN.MUSIC.ogre = 'ogre';
DN.GATE[11] = { kind: 'swing', stone: [98, 84, 70], door: [100, 72, 48], band: [220, 206, 176], fire: [255, 150, 60], name: '엄니 박힌 통나무 문', skull: true };
DN.PHASE[11] = { kind: 'rune', n: 5, r: [1.7, 2.3], say: '바르곤이 주술 가면을 썼어요! 초록 고리 안에 오래 서 있으면 사슬에 묶여요 · 고리 밖으로', crack: [30, 80, 52], warn: [150, 255, 190], dust: [120, 110, 96] };
DN.PIT.spring = { lvl: .3, wall: [[70, 58, 46], [106, 86, 64], [156, 128, 92], [210, 188, 150]], water: [[30, 82, 92], [48, 118, 124], [82, 160, 156], [142, 204, 192], [228, 246, 238]], flow: .22 };
DN.BRIDGE.spring = 'stone';
Object.assign(DN.BOSSES, { ogrechief: { name: '오우거 대족장 바르곤', home: '오우거 동굴의 대족장', uq: ['uq_ogre', 'uq_ogre2'], uqChance: .12 } });
Object.assign(DN.BOSS_LINE, { ogrechief: '크르르… 작은 고기. 냄새 좋다. 바르곤 배고프다. 아주, 아주 많이!' });
Object.assign(DN.BOSS_TINT, { ogrechief: [[130, 110, 92], [255, 170, 70]] });
Object.assign(DN.BOSS_VOX, { ogrechief: 'ogrechief' });
Object.assign(DN.LATE_BOSS, { ogrechief: { kind: 'ogrechief', r: 1.45, state: 'chase', dn: 'ogrechief' } });
Object.assign(DN.SIG_INFO, { ogrechief: '족장의 사슬 — 날아오는 갈고리 줄을 피해요. 걸리면 끌려가요' });
Object.assign(DN.POI_NAMES, { firepit: '오우거 모닥불', bonepile: '거수의 뼈 무더기', hides: '가죽 천막', altar: '주술 제단' });
Object.assign(DN.MOB_NAMES, { ogre: '오우거 몽둥이꾼', ogrethrow: '오우거 투석꾼', ogreshaman: '오우거 주술사', ogretotem: '주술 토템', ogretwin: '두머리 오우거' });
DN.BOSS_SCALE.ogrechief = 1;
DN.LIGHT.ogre = { D: [.36, .31, .29], DA: [6, 4, 3], L: [1.12, 1.0, .84], LA: [22, 10, 0], amb: .19, live: .74, clear: .32, shafts: false, shade: [[.6, .52, .48], [.45, .4, .38]] };
DN.LIGHT.ogreMaze = { D: [.36, .31, .29], DA: [6, 4, 3], L: [1.24, 1.18, 1.1], LA: [16, 12, 8], amb: .8, live: .9, clear: .22, shafts: false, shade: [[.6, .52, .48], [.45, .4, .38]] };
const SPIRIT_PAL = DN.SPIRIT_PAL = ['#06140c', '#0e3020', '#1c5a38', '#2e9a5a', '#6ee69a', '#c8ffdc', '#ffffff'];
const HEX_PAL = DN.HEX_PAL = ['#12081a', '#2c1240', '#4c2272', '#7c3caa', '#b474e2', '#e8ccff', '#ffffff'];
const BLOOD_PAL = DN.BLOOD_PAL = ['#1a0606', '#420c0c', '#741616', '#b02a20', '#e65a3a', '#ffb090', '#ffffff'];
const BONE = DN.OBONE = [[230, 218, 190], [200, 184, 152], [156, 140, 112], [110, 96, 76]];
const ASH = [[38, 34, 32], [56, 50, 46], [80, 72, 64]];
const WOOD = [[70, 50, 34], [98, 70, 46], [128, 94, 62]], HIDE = [[150, 112, 78], [120, 88, 60], [176, 140, 100]], MEAT = [[150, 52, 44], [188, 84, 62], [226, 196, 164]];
const STONE = [[84, 74, 64], [112, 100, 86], [140, 128, 110]];

// 소리 (12/2, tools/dnsfx.py: 오우거 목소리·주술사 읊조림·뼈 딸랑이·사슬 + 기존 샘플 겹침)
Object.assign(DN.SFX, {
  og_grunt: { L: [[['og_grunt1', 'og_grunt2'], .5]], syn: 0, rate: [.9, 1.08] },
  og_roar: { L: [[['og_roar'], .6], [['rumble'], .25, .05, 1.2]], syn: 0, rate: [.94, 1.06], duck: .3 },
  og_huff: { L: [[['og_huff'], .45]], syn: 0, rate: [.9, 1.1] },
  og_die: { L: [[['og_die'], .6], [['land_heavy'], .5, .55, .8], [['rubble'], .3, .6]], syn: 0, rate: [.94, 1.04], duck: .3 },
  og_step: { L: [[['land_thud'], .28, 0, .7], [['step3', 'step5'], .2, 0, .6]], syn: 0, rate: [.9, 1.1] },
  og_lift: { L: [[['og_huff'], .4, 0, .9], [['swish_m'], .3, .1, .6], [['cloth1', 'cloth2'], .2, 0, .7]], syn: 0, rate: [.92, 1.05] },
  og_smash: { L: [[['slam'], .6], [['land_heavy'], .55], [['rubble'], .4, .02], [['boom_dull'], .35]], syn: .2, rate: [.9, 1], duck: .35 },
  og_swing: { L: [[['whoosh_big'], .5, 0, .75], [['swish_m'], .3, .03, .6]], syn: 0, rate: [.92, 1.05] },
  og_hit: { L: [[['imp_hh', 'imp_mh'], .55], [['land_thud'], .4], [['crush'], .25, .01, .8]], syn: .2, rate: [.88, 1] },
  rock_rip: { L: [[['rubble'], .5, 0, .8], [['grind_stone'], .4, 0, .7], [['og_huff'], .35, .25]], syn: 0, rate: [.92, 1.05] },
  rock_throw: { L: [[['whoosh_big'], .45, 0, .7], [['og_grunt1', 'og_grunt2'], .35]], syn: 0, rate: [.92, 1.05] },
  rock_land: { L: [[['boom_dull'], .5], [['rubble'], .5, .02], [['land_heavy'], .45], [['crush'], .3, .03, .7]], syn: .2, rate: [.9, 1.02], duck: .3 },
  sh_chant: { L: [[['sh_chant'], .5]], syn: 0, rate: [.95, 1.05] },
  sh_cackle: { L: [[['sh_cackle'], .48]], syn: 0, rate: [.94, 1.08] },
  sh_rattle: { L: [[['bone_rattle'], .45]], syn: 0, rate: [.9, 1.12] },
  bind_rise: { L: [[['chain_rattle'], .55], [['sk_dark'], .35, 0, .8], [['rubble'], .25, .02, 1.2]], syn: 0, rate: [.94, 1.06] },
  bind_snap: { L: [[['chain_rattle'], .5, 0, 1.2], [['clang1', 'clang2'], .3, .02, .7], [['sk_curse'], .3]], syn: 0, rate: [.95, 1.05] },
  hex_cast: { L: [[['sk_curse'], .5], [['sh_whisper'], .4]], syn: 0, rate: [.94, 1.06] },
  hex_hit: { L: [[['sh_whisper'], .5, 0, .85], [['sk_dark'], .4], [['wet1', 'wet2'], .25, .02, .7]], syn: 0, rate: [.92, 1.04] },
  blood_rite: { L: [[['sh_chant'], .45, 0, .8], [['war_drum'], .4, .05, .9], [['war_drum'], .35, .45, .9]], syn: 0, rate: [.96, 1.04] },
  blood_roar: { L: [[['og_roar'], .6, 0, 1.1], [['sk_cry'], .35, .05, .8]], syn: 0, rate: [.95, 1.05] },
  totem_plant: { L: [[['land_heavy'], .45, 0, 1.1], [['cloth1', 'cloth2'], .3, .02], [['bone_rattle'], .35, .05]], syn: 0, rate: [.92, 1.05] },
  totem_pulse: { L: [[['sh_whisper'], .3, 0, 1.3], [['shim_soft'], .3, 0, .7]], syn: 0, rate: [.92, 1.08] },
  totem_break: { L: [[['crush'], .5], [['bone_rattle'], .4], [['cloth1', 'cloth2'], .3]], syn: 0, rate: [.92, 1.05] },
  sh_blink: { L: [[['poof'], .45], [['sh_whisper'], .35, 0, 1.2]], syn: 0, rate: [.95, 1.08] },
  twin_bicker: { L: [[['og_grunt1'], .4, 0, 1.05], [['og_grunt2'], .38, .22, .92], [['og_grunt1'], .3, .45, 1.12]], syn: 0, rate: [.95, 1.05] },
  pound: { L: [[['slam'], .5, 0, .8], [['land_heavy'], .5], [['rumble'], .3, .02, 1.2]], syn: .2, rate: [.9, 1.02], duck: .3 },
  chain_throw: { L: [[['chain_rattle'], .55, 0, 1.1], [['whoosh_big'], .4, 0, .9]], syn: 0, rate: [.95, 1.05] },
  chain_hook: { L: [[['clang1', 'clang2'], .5, 0, .8], [['chain_rattle'], .45, .02], [['imp_mh'], .35]], syn: .2, rate: [.95, 1.05] },
  chain_reel: { L: [[['chain_rattle'], .5, 0, .8], [['grind_metal'], .25, 0, .6]], syn: 0, rate: [.95, 1.05] },
  feast_chomp: { L: [[['crush'], .45, 0, .8], [['wet1', 'wet2'], .4, .02, .7], [['og_huff'], .3, .12, .8]], syn: 0, rate: [.9, 1.06] },
  feast_choke: { L: [[['og_choke'], .6], [['land_heavy'], .35, .5, .9]], syn: 0, rate: [.95, 1.04] },
  chief_grab: { L: [[['whoosh_big'], .45, 0, .8], [['cloth1', 'cloth2'], .4, .05, .7], [['og_grunt1'], .35, .05, .8]], syn: 0, rate: [.95, 1.05] },
  chain_rattle: { L: [[['chain_rattle'], .5]], syn: 0, rate: [.92, 1.08] },
  rune_flare: { L: [[['sk_dark'], .5, 0, .85], [['chain_rattle'], .4, .05, .9], [['sh_whisper'], .35, .1]], syn: 0, rate: [.95, 1.05] },
});

/* ---------- 2. 보스방 계획: 뒤쪽에 큰 모닥불(꼬치에 꿴 거수 다리)과 거수 머리뼈 왕좌, 둘레의 조상 토템 넷, 돌 탁자 둘 ---------- */
function ogrePlan() {
  if (MAP._ogre !== undefined) return MAP._ogre;
  const g = MAP.bossGate; if (MAP.den !== 'ogre' || !g) return (MAP._ogre = null);
  const R0 = g.room, ga = Math.atan2(g.y - R0.y, g.x - R0.x), out = MAP.exits.find(e => Math.hypot(e.x - R0.x, e.y - R0.y) < R0.r + 12), xa = out ? Math.atan2(out.y - R0.y, out.x - R0.x) : 99;
  let ta = ga + Math.PI;
  if (out && Math.abs(angDiff(ta, xa)) < 1) ta = xa + (angDiff(ta, xa) >= 0 ? 1.15 : -1.15);   // 출구를 막지 않게 옆으로
  const at = (a, d) => ({ x: R0.x + Math.cos(a) * d, y: R0.y + Math.sin(a) * d });
  const totems = [], tables = [];
  for (const a of [ta + .82, ta - .82, ga + 1.4, ga - 1.4]) if (!(out && Math.abs(angDiff(a, xa)) < .5)) totems.push({ ...at(a, R0.r - 3.2), a });
  for (const a of [ta + 1.75, ta - 1.75]) if (!(out && Math.abs(angDiff(a, xa)) < .6)) tables.push({ ...at(a, R0.r - 5.2), a });
  return (MAP._ogre = { room: R0, ga, ta, fire: { ...at(ta, 7.2), r: 1.5, a: ta }, throne: { ...at(ta, R0.r - 3.4), a: ta + Math.PI }, totems, tables });
}
DN.ogrePlan = ogrePlan;
const o0 = DN.obstacles;
DN.obstacles = () => {
  if (o0) o0();
  const P = ogrePlan(); if (!P) return;
  OBSTACLES.push({ kind: 'none', x: P.fire.x, y: P.fire.y, r: 1.35 });
  OBSTACLES.push({ kind: 'none', x: P.throne.x, y: P.throne.y, r: 1.7 });
  for (const t of P.totems) OBSTACLES.push({ kind: 'none', x: t.x, y: t.y, r: .45 });
  for (const t of P.tables) OBSTACLES.push({ kind: 'none', x: t.x, y: t.y, r: 1 });
};

/* ---------- 3. 바닥: 다져진 흙 위의 잿더미·큰 발자국·갉아 먹은 뼈 ---------- */
function floorOgre(x, y, ix, iy, d, fine) {
  const P = MAP._ogre !== undefined ? MAP._ogre : ogrePlan(), b = bayerAt(ix, iy);
  if (P) {
    const df = Math.hypot(x - P.fire.x, y - P.fire.y);
    if (df < 3.6) {   // 모닥불 둘레: 재와 숯, 튄 불씨
      if (df < 2.8 && fine > .986) return rgb(255, 150, 60);
      if (noise(x * 1.6 + 3, y * 1.6) + (1 - df / 3.6) * .7 > .74) return rgb(...ASH[b < .5 ? 0 : 1]);
    }
    if (Math.hypot(x - P.room.x, y - P.room.y) < P.room.r - 1 && fine > .991) return rgb(...BONE[fine > .997 ? 0 : 1]);   // 연회 자리의 뼈 부스러기
  }
  { const C = 7.5, cx = Math.floor(x / C), cy = Math.floor(y / C);   // 꺼진 모닥불 자리: 둥근 잿빛 얼룩, 가운데 숯, 남은 불씨
    if (hash(cx * 1.3 + 2, cy * 2.1) < .2) { const ox = (cx + .3 + hash(cx, cy) * .4) * C, oy = (cy + .3 + hash(cy, cx) * .4) * C, r = Math.hypot(x - ox, y - oy) + (noise(x * 2, y * 2) - .5) * .5;
      if (r < 1.15) return r < .42 && fine > .45 ? rgb(22, 18, 16) : fine > .975 ? rgb(214, 96, 40) : rgb(...ASH[b < .3 + (1 - r / 1.15) * .45 ? 0 : 1]); } }
  if (d < -1.2) {   // 큰 발자국: 긴 발바닥 자국과 발가락 넷 (길을 따라 띄엄띄엄)
    const C = 3.1, cx = Math.floor(x / C), cy = Math.floor(y / C);
    if (hash(cx * 2.7 + 5, cy * 1.9) < .17) {
      const ox = (cx + .5) * C, oy = (cy + .5) * C, a = hash(cy, cx * 3) * TAU, ca = Math.cos(a), sa = Math.sin(a), u = (x - ox) * ca + (y - oy) * sa, v = -(x - ox) * sa + (y - oy) * ca;
      if ((u / .62) ** 2 + (v / (.28 + Math.max(0, u) * .08)) ** 2 < 1) return b < .62 ? rgb(36, 30, 25) : 0;
      for (let k = 0; k < 4; k++) { const tu = .8 - Math.abs(k - 1.5) * .07, tv = (k - 1.5) * .15; if ((u - tu) ** 2 + (v - tv) ** 2 < .013) return rgb(34, 28, 23); }
    }
  }
  if (d < -1.5 && fine > .9955) return rgb(...BONE[fine > .9985 ? 0 : 1]);   // 갉아 먹은 뼈 부스러기
  if (d > -1.3 && fine > .982) return rgb(...OROCK[2]);   // 벽 밑 자갈
  if (d > -1 && noise(x * 1.1 + 9, y * 1.1) > .7 && fine > .55 && (iy & 1)) return rgb(92, 72, 52);   // 벽 밑 깔짚·털 부스러기
  return 0;
}
const fl0 = DN.floor;
DN.floor = (x, y, ix, iy, d, fine) => MAP.den === 'ogre' ? floorOgre(x, y, ix, iy, d, fine) : fl0(x, y, ix, iy, d, fine);

/* ---------- 4. 장식 ---------- */
// 화로: 돌기둥 위 돌 사발에 장작불
function brazier(x, y, seed) {
  const h = .9 + hash(seed, 1) * .3;
  capsule([x, y, 0], [x, y, h], .2, .16, () => STONE[1], 'rock');
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; sphere(x + Math.cos(a) * .3, y + Math.sin(a) * .3, h + .08, .13, STONE[k & 1 ? 0 : 2], 'rock'); }
  sphere(x, y, h + .06, .24, [40, 30, 24], 'solid');
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + seed; capsule([x + Math.cos(a) * .18, y + Math.sin(a) * .18, h + .12], [x - Math.cos(a) * .1, y - Math.sin(a) * .1, h + .28], .045, .04, () => WOOD[0], 'wood'); }
  fires.push({ x, y, z: h + .22, ph: hash(seed, 3) * 7 });
  DN.lights.push({ x, y, z: 0, r: 5, k: 1 });
  castShadow(x, y, h * .6, .4, 1, .4);
}
// 고기 건조대: A자 나무틀 둘에 가로 막대, 늘어진 고깃덩이와 끈
function meatRack(x, y, g, seed) {
  const px = -Math.sin(g), py = Math.cos(g), gx = Math.cos(g), gy = Math.sin(g), W2 = 1.1, H2 = 1.9;
  for (const sd of [-1, 1]) for (const fb of [-1, 1]) capsule([x + px * sd * W2 + gx * fb * .45, y + py * sd * W2 + gy * fb * .45, 0], [x + px * sd * W2, y + py * sd * W2, H2], .05, .04, () => WOOD[1], 'wood');
  capsule([x - px * (W2 + .15), y - py * (W2 + .15), H2 - .05], [x + px * (W2 + .15), y + py * (W2 + .15), H2 - .05], .055, .055, () => WOOD[0], 'wood');
  for (let k = 0; k < 4; k++) {
    const u = (k + .5) / 4 * 2 - 1, cx = x + px * u * W2 * .85, cy = y + py * u * W2 * .85, L = .45 + hash(seed, k) * .35;
    zLine(project(cx, cy, H2 - .05), project(cx, cy, H2 - .25), rgb(70, 56, 40));
    capsule([cx, cy, H2 - .25], [cx, cy, H2 - .25 - L], .14, .1, () => MEAT[hash(seed + k, 2) < .5 ? 0 : 1], 'cloth');
    sphere(cx, cy, H2 - .27, .09, MEAT[2], 'solid');   // 비계
  }
  castShadow(x, y, 1, 1, 1, .4);
}
// 가죽 틀: 네 기둥에 팽팽히 당긴 털가죽 (비스듬히 세워 놓음)
function hideFrame(x, y, g, seed) {
  const px = -Math.sin(g), py = Math.cos(g), gx = Math.cos(g) * .35, gy = Math.sin(g) * .35, W2 = .85, H0 = .35, H1 = 1.85;
  const c = [[-1, H0], [1, H0], [1, H1], [-1, H1]].map(([s, h]) => [x + px * s * W2 - gx * (h - H0) / (H1 - H0), y + py * s * W2 - gy * (h - H0) / (H1 - H0), h]);
  for (let k = 0; k < 4; k++) capsule(c[k], c[(k + 1) % 4], .04, .04, () => WOOD[0], 'wood');
  for (const sd of [-1, 1]) capsule([x + px * sd * W2, y + py * sd * W2, 0], [x + px * sd * W2 - gx, y + py * sd * W2 - gy, H1 + .2], .045, .04, () => WOOD[1], 'wood');
  const mid = [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2, (H0 + H1) / 2];
  obb(mid, [px * W2 * .82, py * W2 * .82, 0], [-gx * .5, -gy * .5, (H1 - H0) * .44], [Math.cos(g) * .03, Math.sin(g) * .03, 0], HIDE[hash(seed, 1) < .5 ? 0 : 1], 'leather');
  for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1, h = H0 + (k % 3 + .5) / 3 * (H1 - H0), q = [x + px * s * W2 * .88 - gx * (h - H0) / (H1 - H0), y + py * s * W2 * .88 - gy * (h - H0) / (H1 - H0), h]; zLine(project(...q), project(q[0] - px * s * .1, q[1] - py * s * .1, h), rgb(70, 56, 40)); }   // 끈
  castShadow(x, y, 1, 1, 1, .4);
}
// 거수의 엄니 한 쌍: 벽 밑에서 활처럼 휘어 오름
function tusks(x, y, g, seed, k = 1) {
  const px = -Math.sin(g), py = Math.cos(g), gx = Math.cos(g), gy = Math.sin(g);
  for (const sd of [-1, 1]) {
    let prev = [x + px * sd * .55 * k, y + py * sd * .55 * k, 0], r = .2 * k;
    for (let i = 1; i <= 7; i++) {
      const u = i / 7, th = u * 2.2, q = [x + px * sd * (.55 + Math.sin(th) * .35) * k + gx * (1 - Math.cos(th)) * .9 * k, y + py * sd * (.55 + Math.sin(th) * .35) * k + gy * (1 - Math.cos(th)) * .9 * k, Math.sin(th * .75) * 2.3 * k], r1 = .2 * k * (1 - u * .8);
      taper(prev, q, r, r1, BONE[i < 2 ? 2 : i > 5 ? 0 : 1], 'solid'); prev = q; r = r1;
    }
  }
  castShadow(x + gx * .4, y + gy * .4, .8, .8, 1, .4);
}
// 해골 무더기
function skullPile(x, y, seed, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = hash(seed, i) * TAU, d = hash(i, seed) * .35, h = i < 3 ? .14 : .32, cx = x + Math.cos(a) * d * (i < 3 ? 1 : .5), cy = y + Math.sin(a) * d * (i < 3 ? 1 : .5);
    sphere(cx, cy, h, .15, BONE[i & 1], 'solid'); const fa = hash(seed + i, 4) * TAU;
    for (const s of [-1, 1]) sphere(cx + Math.cos(fa) * .12 - Math.sin(fa) * s * .055, cy + Math.sin(fa) * .12 + Math.cos(fa) * s * .055, h + .02, .04, [36, 30, 24], 'solid');
  }
}
// 주술 토템: 얼굴 셋을 새긴 기둥, 꼭대기에 뿔 달린 해골과 깃털, 초록 혼불
function totemPole(x, y, a, seed, H = 2.6, lit = true) {
  const fx = Math.cos(a), fy = Math.sin(a);
  capsule([x, y, 0], [x, y, H], .2, .17, () => WOOD[1], 'wood');
  const cols = [[150, 60, 46], [60, 110, 120], [196, 150, 60]];
  for (let k = 0; k < 3; k++) {
    const h = .55 + k * (H - .9) / 3, c = cols[(k + seed) % 3];
    sphere(x + fx * .14, y + fy * .14, h + .18, .14, WOOD[2], 'wood');   // 눈두덩
    for (const s of [-1, 1]) sphere(x + fx * .19 - fy * s * .08, y + fy * .19 + fx * s * .08, h + .12, .045, c, 'solid');
    sphere(x + fx * .18, y + fy * .18, h - .06, .09, [44, 30, 24], 'solid');   // 벌린 입
    capsule([x + fx * .12 - fy * .2, y + fy * .12 + fx * .2, h - .14], [x + fx * .12 + fy * .2, y + fy * .12 - fx * .2, h - .14], .035, .035, () => c, 'solid');   // 칠한 띠
  }
  sphere(x, y, H + .14, .2, BONE[0], 'solid'); for (const s of [-1, 1]) sphere(x + fx * .14 - fy * s * .07, y + fy * .14 + fx * s * .07, H + .14, .05, [30, 24, 20], 'solid');
  for (const s of [-1, 1]) { let pr = [x - fy * s * .14, y + fx * s * .14, H + .26]; for (let i = 1; i <= 4; i++) { const u = i / 4, q = [x - fy * s * (.14 + u * .38), y + fx * s * (.14 + u * .38), H + .26 + Math.sin(u * 2.4) * .32]; taper(pr, q, .06 * (1 - u * .6), .06 * (1 - u * .75), BONE[1], 'solid'); pr = q; } }
  for (let k = 0; k < 4; k++) taper([x + (hash(seed, k) - .5) * .2, y + .12, H - .2], [x + (hash(seed, k) - .5) * .5, y + .3, H - .75 - k * .06], .05, .012, [[190, 60, 44], [230, 220, 200], [60, 120, 110], [30, 30, 30]][k], 'cloth');
  if (lit) { fires.push({ x, y, z: H + .42, small: true, spirit: true, ph: seed % 7 }); DN.lights.push({ x, y, z: 0, r: 3.6, k: .7 }); }
  castShadow(x, y, H * .5, .35, 1, .4);
}
DN.totemPole = totemPole;
function decorateOgre(lo, hi, inView) {
  const P = ogrePlan();
  const nearRoomStuff = (x, y, m) => P && (Math.hypot(x - P.fire.x, y - P.fire.y) < P.fire.r + 1.5 + m || Math.hypot(x - P.throne.x, y - P.throne.y) < 2 + m || P.totems.some(t => Math.hypot(x - t.x, y - t.y) < .8 + m) || P.tables.some(t => Math.hypot(x - t.x, y - t.y) < 1.4 + m));
  const wallDir = (x, y) => Math.atan2(-(mapDistFast(x, y + .6) - mapDistFast(x, y - .6)), -(mapDistFast(x + .6, y) - mapDistFast(x - .6, y)));
  const clash = (x, y, r) => OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r) || nearRoomStuff(x, y, r);
  // 1. 벽을 따라: 화로·고기 건조대·가죽 틀·엄니 (뒤쪽 벽에만 큰 것, 길을 가리지 않게)
  for (let gx = lo; gx <= hi; gx += 3.6) for (let gy = lo; gy <= hi; gy += 3.6) {
    const x = gx + (hash(gx, gy + 3) - .5) * 2.2, y = gy + (hash(gy + 3, gx) - .5) * 2.2;
    if (!inView(x, y)) continue;
    const d = mapDistFast(x, y), seed = (x * 11 + y * 31) | 0, roll = hash(seed, 5);
    if (d < -.2 || d > .5 || roll > .62) continue;
    const g = wallDir(x, y), back = Math.cos(g) + Math.sin(g) > .35;
    if (clash(x, y, .9)) continue;
    if (roll < .2 && (!MAP.maze || DN.campAt(x, y, 1.5))) { if (hidesWalkable(x, y, 2, .5)) continue; brazier(x, y, seed); OBSTACLES.push({ kind: 'none', x, y, r: .45 }); }   // 미로 굴: 화로는 그들이 머무는 굴방에만
    else if (!back || hidesWalkable(x, y, 2.6, .6)) { if (roll < .45) { skullPile(x, y, seed, 4 + (seed & 3)); OBSTACLES.push({ kind: 'none', x, y, r: .4, pass: true }); } }
    else if (roll < .33) { meatRack(x, y, g, seed); OBSTACLES.push({ kind: 'none', x, y, r: .7 }); }
    else if (roll < .46) { hideFrame(x, y, g, seed); OBSTACLES.push({ kind: 'none', x, y, r: .6 }); }
    else { tusks(x, y, g, seed, .8 + hash(seed, 9) * .3); OBSTACLES.push({ kind: 'none', x, y, r: .6, pass: true }); }
  }
  // 1-2. 미로 굴의 화로 굴방: 가장자리에 화로 둘셋 (굴 군데군데 밝은 곳)
  if (MAP.maze) for (const c of MAP.clearings) {
    if (!c.camp) continue;
    const n = c.r > 5.5 ? 3 : 2, a0 = hash(c.x + 13, c.y) * TAU;
    for (let q = 0; q < n; q++) {
      const a = a0 + q / n * TAU, x = c.x + Math.cos(a) * (c.r - 1.2), y = c.y + Math.sin(a) * (c.r - 1.2), seed = (x * 11 + y * 31) | 0;
      if (!inView(x, y) || mapDistFast(x, y) > -.7 || clash(x, y, .6)) continue;
      brazier(x, y, seed); OBSTACLES.push({ kind: 'none', x, y, r: .45 });
    }
  }
  // 2. 주술 토템: 빈터 가장자리 몇 곳 (초록 혼불)
  for (const c of MAP.clearings) {
    if (c.main === 0 || hash(c.x + 3, c.y) > .4) continue;
    const a = hash(c.y, c.x + 3) * TAU, x = c.x + Math.cos(a) * (c.r - 1.1), y = c.y + Math.sin(a) * (c.r - 1.1);
    if (!inView(x, y) || hidesWalkable(x, y, 2.8, .4) || clash(x, y, .7)) continue;
    totemPole(x, y, a + Math.PI, (x * 3 + y) | 0, 2.2 + hash(x, y) * .6); skullPile(x + .5, y + .3, (x + y * 7) | 0, 3); OBSTACLES.push({ kind: 'none', x, y, r: .35 });
  }
  if (P) buildRoom(P, inView);
}
const dc0 = DN.decorate;
DN.decorate = (lo, hi, inView) => MAP.den === 'ogre' ? decorateOgre(lo, hi, inView) : dc0(lo, hi, inView);
const ft0 = DN.feature;
DN.feature = (x, y, r, sd) => { if (MAP.den !== 'ogre') return ft0(x, y, r, sd); if (hash(sd, 4) < .4) skullPile(x + r * 1.1, y + r * .5, sd, 3); };

/* ---------- 5. 보스방: 연회 모닥불(꼬치의 거수 다리) · 거수 머리뼈 왕좌 · 조상 토템 · 돌 탁자 ---------- */
// 꼬치구이: Y자 기둥 둘에 걸친 꼬챙이와 거수 다리 (k: 크기)
function spitRoast(x, y, a, k = 1, seed = 1) {
  const px = -Math.sin(a), py = Math.cos(a), W2 = 1.45 * k, H2 = 1.35 * k;
  for (const sd of [-1, 1]) { const b = [x + px * sd * W2, y + py * sd * W2];
    capsule([b[0], b[1], 0], [b[0], b[1], H2], .07 * k, .06 * k, () => WOOD[0], 'wood');
    for (const s2 of [-1, 1]) capsule([b[0], b[1], H2 - .05], [b[0] + Math.cos(a) * s2 * .16 * k, b[1] + Math.sin(a) * s2 * .16 * k, H2 + .25 * k], .045 * k, .035 * k, () => WOOD[0], 'wood'); }
  capsule([x - px * (W2 + .3), y - py * (W2 + .3), H2 + .05], [x + px * (W2 + .35), y + py * (W2 + .35), H2 + .05], .05 * k, .05 * k, () => [70, 64, 60], 'solid');
  sphere(x + px * (W2 + .45), y + py * (W2 + .45), H2 + .05, .08 * k, [70, 64, 60], 'solid');   // 손잡이
  // 거수 다리: 굵은 넓적다리 고기 → 가는 정강이, 끝에 뼈 마디
  capsule([x - px * .75 * k, y - py * .75 * k, H2 + .05], [x + px * .25 * k, y + py * .25 * k, H2 + .02], .48 * k, .36 * k, () => [132, 62, 38], 'rough');
  capsule([x + px * .25 * k, y + py * .25 * k, H2 + .02], [x + px * .85 * k, y + py * .85 * k, H2 + .05], .3 * k, .16 * k, () => [156, 78, 46], 'rough');
  capsule([x + px * .85 * k, y + py * .85 * k, H2 + .05], [x + px * 1.15 * k, y + py * 1.15 * k, H2 + .06], .1 * k, .1 * k, () => BONE[0], 'solid');
  sphere(x + px * 1.2 * k, y + py * 1.2 * k, H2 + .06, .15 * k, BONE[0], 'solid');
  for (let i = 0; i < 6; i++) glowSpots.push({ x: x + px * (hash(seed, i) - .6) * 1.4 * k, y: y + py * (hash(seed, i) - .6) * 1.4 * k, z: H2 + .4 * k, c: 3, ph: hash(i, seed) * 6.28 });   // 지글지글 기름
}
function bigFire(x, y, R, seed) {   // 돌 둘레의 큰 모닥불: 엇갈린 통나무, 큰 불, 불씨
  for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + hash(seed, k) * .2; sphere(x + Math.cos(a) * R, y + Math.sin(a) * R, .12, .26 + hash(k, seed) * .08, STONE[k % 3], 'rock'); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + .3; capsule([x + Math.cos(a) * R * .75, y + Math.sin(a) * R * .75, .08], [x - Math.cos(a) * .1, y - Math.sin(a) * .1, .45], .1, .08, () => WOOD[k & 1], 'wood'); }
  sphere(x, y, .05, R * .55, [44, 30, 24], 'solid');
  fires.push({ x, y, z: .4, big: true, ph: seed % 5 }); fires.push({ x: x + .3, y: y - .2, z: .3, ph: 2 }); fires.push({ x: x - .3, y: y + .25, z: .3, ph: 4 });
  DN.lights.push({ x, y, z: 0, r: 9, k: 1.35 });
}
function buildRoom(P, inView) {
  const { fire, throne, totems, tables } = P;
  if (inView(fire.x, fire.y)) { bigFire(fire.x, fire.y, 1.25, 41); spitRoast(fire.x, fire.y, fire.a, 1, 5); castShadow(fire.x, fire.y, 1, 1.4, 1, .3); }
  if (inView(throne.x, throne.y)) {   // 왕좌: 거수 머리뼈를 통째로 엎어 놓은 자리, 엄니가 양옆으로 휘어 오르고, 털가죽을 깔았어요
    const a = throne.a, fx = Math.cos(a), fy = Math.sin(a), sx = -fy, sy = fx, X = throne.x, Y = throne.y;
    const at = (f, s, h) => [X + fx * f + sx * s, Y + fy * f + sy * s, h];
    sphere(...at(-.4, 0, .9), 1.1, BONE[1], 'solid'); sphere(...at(-.2, 0, .55), 1.05, BONE[2], 'solid');   // 머리뼈 덩이
    for (const s of [-1, 1]) { sphere(...at(.2, s * .55, 1.15), .3, [40, 34, 28], 'solid'); sphere(...at(-.6, s * .7, 1.55), .4, BONE[0], 'solid'); }   // 눈구멍·이마
    obb(at(.55, 0, .62), [fx * .45, fy * .45, 0], [sx * .75, sy * .75, 0], [0, 0, .12], HIDE[0], 'leather');   // 털가죽 자리
    obb(at(-.15, 0, 1.6), [fx * .12, fy * .12, 0], [sx * .7, sy * .7, 0], [0, 0, .8], HIDE[1], 'leather');   // 등받이 가죽
    for (const s of [-1, 1]) {   // 엄니: 앞으로 나와 위로 크게 휘어요
      let prev = at(.5, s * .85, .7), r = .26;
      for (let i = 1; i <= 8; i++) { const u = i / 8, th = u * 2.5, q = at(.5 + Math.sin(th) * 1.1, s * (.85 + u * .7), .7 + (1 - Math.cos(th)) * 1.45), r1 = .26 * (1 - u * .82); taper(prev, q, r, r1, BONE[i > 6 ? 0 : 1], 'solid'); prev = q; r = r1; }
    }
    skullPile(...at(1.1, 1.2, 0).slice(0, 2), 77, 5); skullPile(...at(1, -1.3, 0).slice(0, 2), 78, 4);
    castShadow(X, Y, 1.2, 1.8, 1, .3);
    DN.lights.push({ x: X, y: Y, z: 0, r: 4, k: .45 });
  }
  for (const t of totems) if (inView(t.x, t.y)) totemPole(t.x, t.y, Math.atan2(P.room.y - t.y, P.room.x - t.x), (t.x * 7 + t.y) | 0, 3, true);
  for (const t of tables) if (inView(t.x, t.y)) {   // 돌 탁자: 넓적 돌판 위의 뼈 그릇·잔·뜯다 만 고기
    const a = t.a, fx = Math.cos(a), fy = Math.sin(a);
    for (const s of [-1, 1]) sphere(t.x - fy * s * .7, t.y + fx * s * .7, .3, .36, STONE[0], 'rock');
    obb([t.x, t.y, .72], [fx * .75, fy * .75, 0], [-fy * 1.25, fx * 1.25, 0], [0, 0, .12], STONE[1], 'rock');
    sphere(t.x + .2, t.y - .3, .92, .2, BONE[1], 'solid'); sphere(t.x + .2, t.y - .3, .98, .14, [120, 50, 36], 'solid');
    capsule([t.x - .3, t.y + .4, .9], [t.x - .1, t.y + .9, .92], .14, .1, () => [150, 72, 44], 'rough');
    capsule([t.x - .4, t.y - .5, .86], [t.x - .4, t.y - .5, 1.12], .1, .12, () => WOOD[2], 'wood');
    castShadow(t.x, t.y, .7, 1.2, 1, .3);
  }
}

/* ---------- 6. 볼거리: 오우거 모닥불 · 거수의 뼈 무더기 · 가죽 천막 · 주술 제단 ---------- */
const po0 = DN.poiObstacles;
DN.poiObstacles = p => {
  if (p.type === 'firepit') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.2 });
  else if (p.type === 'bonepile') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.6 });
  else if (p.type === 'hides') OBSTACLES.push({ kind: 'none', x: p.x - .7, y: p.y - .7, r: 1.4 });
  else if (p.type === 'altar') OBSTACLES.push({ kind: 'none', x: p.x - .6, y: p.y - .6, r: 1.2 });
  else po0(p);
};
const bp0 = DN.buildPoi;
DN.buildPoi = p => {
  const x = p.x - .6, y = p.y - .6, sd = p.seed || 1;
  if (p.type === 'firepit') {   // 모닥불: 돌 둘레·통나무 불·꼬치구이, 둘러앉은 통나무
    bigFire(x, y, 1, sd); spitRoast(x, y, hash(sd, 1) * Math.PI, .78, sd);
    for (const a of [.6, 2.4, 4.1]) capsule([x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, .28], [x + Math.cos(a + .45) * 2.5, y + Math.sin(a + .45) * 2.5, .28], .28, .26, () => WOOD[1], 'wood');
    skullPile(x + 1.6, y - 1.4, sd, 3);
    castShadow(x, y, .8, 1.2, 1, .3);
  } else if (p.type === 'bonepile') {   // 거수의 뼈 무더기: 큰 머리뼈와 엄니, 갈비뼈·다리뼈가 쌓여요
    sphere(x, y, .7, .95, BONE[1], 'solid'); sphere(x + .4, y + .3, .45, .7, BONE[2], 'solid');
    for (const s of [-1, 1]) sphere(x + .7, y + s * .45, .85, .22, [40, 34, 28], 'solid');
    tusks(x + .6, y, 0, sd, 1);
    for (let k = 0; k < 9; k++) { const a = hash(sd, k) * TAU, d = 1.1 + hash(k, sd) * .7, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, b2 = a + 1.3 + hash(sd + k, 3);
      capsule([bx, by, .12], [bx + Math.cos(b2) * .9, by + Math.sin(b2) * .9, .16 + hash(k, 2) * .3], .08, .07, () => BONE[k % 3], 'solid'); sphere(bx, by, .12, .13, BONE[0], 'solid'); }
    castShadow(x, y, .8, 1.5, 1, .3);
  } else if (p.type === 'hides') {   // 가죽 천막: 장대 다섯이 꼭대기에서 모이고, 털가죽을 덮었어요. 앞엔 털 깔개
    const H = 2.6, R = 1.15, top = [x, y, H + .35];
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + .3; capsule([x + Math.cos(a) * R, y + Math.sin(a) * R, 0], top, .05, .04, () => WOOD[1], 'wood'); }
    for (let k = 0; k < 5; k++) { if (k === 2) continue; const a = (k + .5) / 5 * TAU + .3;   // 덮개: 장대 사이마다 비스듬한 가죽 (입구 하나 열림)
      for (let h = 0; h < 4; h++) { const u = (h + .5) / 4, rr = R * (1 - u) * .92; sphere(x + Math.cos(a) * rr, y + Math.sin(a) * rr, u * H, .52 * (1 - u * .7), HIDE[(k + h) % 3], 'leather'); } }
    obb([x + 1.3, y + .9, .03], [.7, .3, 0], [-.25, .6, 0], [0, 0, .03], [176, 160, 132], 'moss');
    skullPile(x - 1.4, y + .7, sd, 2);
    castShadow(x, y, 1.2, 1.3, 1, .3);
  } else if (p.type === 'altar') {   // 주술 제단: 두 돌 위 넓적 돌판, 해골 등잔(초록 불), 빛나는 사발, 뒤에 토템 둘
    for (const s of [-1, 1]) sphere(x + s * .55, y - s * .3, .32, .38, STONE[0], 'rock');
    obb([x, y, .74], [.9, .5, 0], [-.3, .6, 0], [0, 0, .1], STONE[2], 'rock');
    for (const [dx, dy] of [[-.5, .2], [.45, -.3]]) { sphere(x + dx, y + dy, .98, .15, BONE[0], 'solid'); fires.push({ x: x + dx, y: y + dy, z: 1.18, small: true, spirit: true, ph: dx * 9 }); }
    sphere(x, y, .9, .22, [70, 56, 44], 'solid'); sphere(x, y, .98, .17, [90, 220, 140], 'glow');
    glowSpots.push({ x, y, z: 1.1, c: 2, ph: 1 });
    for (const s of [-1, 1]) totemPole(x - .9 + s * .4, y - .9 - s * .4, .785, sd + s, 2.2, s > 0);
    DN.lights.push({ x, y, z: 0, r: 4.5, k: .8 });
    castShadow(x, y, .8, 1, 1, .3);
  } else bp0(p);
};

/* ---------- 7. 끓는 온천 골의 김, 2페이즈 주술 고리 바닥 (hazard 'rune') ---------- */
DN.steam = dt => {
  if (MAP.den !== 'ogre' || !MAP.gaps || !MAP.gaps.length || STILL) return;
  const p = G.player;
  for (const g of MAP.gaps) for (let k = 1; k < g.pts.length; k++) {
    const a = g.pts[k - 1], b = g.pts[k], ax = a.x ?? a[0], ay = a.y ?? a[1], bx = b.x ?? b[0], by = b.y ?? b[1];
    if (Math.random() > dt * 9) continue;
    const u = Math.random(), o = (Math.random() - .5) * 2 * g.hw * .8, L = Math.hypot(bx - ax, by - ay) || 1, x = lerp(ax, bx, u) - (by - ay) / L * o, y = lerp(ay, by, u) + (bx - ax) / L * o;
    if (Math.hypot(x - p.x, y - p.y) > 16) continue;
    G.sparks.push({ x, y, z: -.3, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, vz: .7 + Math.random() * .5, t: 0, life: 1.4 + Math.random(), color: Math.random() < .5 ? [214, 226, 224] : [180, 196, 196], float: true, small: Math.random() < .5 });
  }
};
const hzO = DN.hazColor;
DN.hazColor = (z, ix, iy, fine) => {
  if (z.h.kind !== 'rune') return hzO(z, ix, iy, fine);
  const h = z.h, b = bayerAt(ix, iy), g = unproject(ix + .5, iy + .5), dx = g.x - h.x, dy = g.y - h.y, r = Math.hypot(dx, dy) / h.r, a = Math.atan2(dy, dx) + h.ang;
  if (Math.abs(r - .9) < .045) return rgb(150, 255, 190);   // 바깥 고리
  if (Math.abs(r - .78) < .03) return b < .6 ? rgb(80, 210, 130) : rgb(40, 130, 80);
  if (Math.abs(r - .42) < .035) return rgb(100, 236, 150);   // 안쪽 고리
  if (r > .78 && r < .9) {   // 고리 사이의 룬: 열두 칸마다 짧은 획
    const s = ((a / TAU * 12) % 1 + 1) % 1, k = Math.floor(((a / TAU * 12) % 12 + 12) % 12);
    if ((s > .3 && s < .38) || (hash(k, 3) < .5 && s > .5 && s < .7 && Math.abs(r - .84) < .02)) return rgb(120, 246, 170);
  }
  if (r < .42) { const s = ((a / TAU * 3) % 1 + 1) % 1; if (Math.abs(s - .5) < .04 / Math.max(.15, r) && r > .12) return rgb(70, 200, 120); if (r < .1) return rgb(190, 255, 214); }   // 가운데 세 갈래
  return b < .25 ? rgb(24, 46, 34) : fine > .7 ? rgb(38, 44, 36) : rgb(32, 36, 30);   // 그을린 땅에 초록 기운
};
DN.runePop = (x, y, r) => {
  pfx('rune-circle', x, y, { r: r * .8, palette: SPIRIT_PAL, life: 1.1, light: .7 });
  pfx('grasping-hands', x, y, { r: r * .6, palette: SPIRIT_PAL, life: .8, delay: .15 });
  for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; G.sparks.push({ x: x + Math.cos(a) * r * .9, y: y + Math.sin(a) * r * .9, z: .05, vx: 0, vy: 0, vz: 1.5 + Math.random() * 2, t: 0, life: .7, color: [120, 246, 170], float: true, small: true }); }
};
})();

/* ======================================================================================================
   오우거 동굴의 몹: 몽둥이꾼 · 투석꾼 · 주술사 · 주술 토템 · 정예 두머리 오우거 — 몸·자세·움직임·주술
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, BONE = DN.OBONE, SPIRIT_PAL = DN.SPIRIT_PAL, HEX_PAL = DN.HEX_PAL, BLOOD_PAL = DN.BLOOD_PAL;
Object.assign(DN.MOBS, {
  ogre:       { hp: 1.75, r: .85, xp: 1.6 },   // 덩치가 큰 만큼 무리는 성기게(populated), 경험치는 더
  ogrethrow:  { hp: 1.3, r: .8, xp: 1.3 },
  ogreshaman: { hp: .9, r: .7 },
  ogretotem:  { hp: .42, r: .42, xp: .2, noLoot: true },
});
Object.assign(DN.MOB_SCALE, { ogre: 1, ogrethrow: 1, ogreshaman: 1, ogretotem: 1, ogretwin: 1 });
DN.ELITE[11] = { dn: 'ogretwin', name: '두머리 오우거', r: 1.15 };
const OGRES = new Set(['ogre', 'ogrethrow', 'ogreshaman', 'ogretotem', 'ogretwin']);
const isOgre = e => e && OGRES.has(e.dn);
const isBrute = e => e && (e.dn === 'ogre' || e.dn === 'ogrethrow' || e.dn === 'ogretwin' || e.dn === 'ogrechief');
DN.isOgre = isOgre;
// 동작 길이 (피의 의식을 받으면 그만큼 빨라져요)
const OA = DN.OA = { smashW: .82, smash: .22, smashR: .75, sweepW: .6, sweep: .3, sweepR: .45, roar: .95, rip: .95, throwW: .5, throw: .32, shoveW: .5, shove: .26,
  bindW: 1.15, hexW: .65, bloodW: 1.5, totemW: 1.0, blinkW: .3, pokeW: .35, poke: .3, poundW: .6, pound: 1.55, castW: .9, stagger: .8 };
const OSKIN = DN.OSKIN = {
  ogre:       { skin: [128, 140, 96], skinD: [92, 102, 68], belly: [156, 160, 116], cloth: [112, 86, 58], cloth2: [84, 64, 44], eye: [255, 196, 80], hair: [48, 38, 30] },
  ogrethrow:  { skin: [116, 128, 138], skinD: [82, 92, 104], belly: [146, 154, 160], cloth: [96, 84, 70], cloth2: [70, 62, 52], eye: [255, 196, 80], hair: [60, 56, 54], fur: [180, 170, 152], furD: [130, 120, 104] },
  ogreshaman: { skin: [104, 130, 112], skinD: [72, 94, 80], belly: [132, 154, 132], cloth: [124, 94, 64], cloth2: [88, 66, 46], eye: [140, 255, 180], hair: [40, 36, 30], paint: [236, 232, 214] },
  ogretwin:   { skin: [160, 104, 82], skinD: [118, 72, 56], belly: [184, 132, 104], cloth: [90, 70, 52], cloth2: [64, 50, 38], eye: [255, 170, 70], hair: [40, 30, 24], fur: [104, 86, 66], furD: [74, 60, 46], paint: [236, 232, 214] },
};
const FLASHC = [255, 255, 255];
const face = (e, a, r, dt) => { e.yaw += clamp(angDiff(a, e.yaw), -r * dt, r * dt); };
function step(e, a, v, r = .7) {
  for (const da of [0, .6, -.6, 1.2, -1.2]) { const nx = e.x + Math.cos(a + da) * v, ny = e.y + Math.sin(a + da) * v; if (canStand(nx, ny, r)) { e.x = nx; e.y = ny; e.stride = (e.stride || 0) + v * 3.2; return true; } }
  return false;
}
const bloodK = e => e.bloodT > 0 ? 1.3 : 1;
function hitP(e, mul, strong, push) {
  const p = G.player; if (p.roll > 0 || G.over) return false;
  const was = p.iframe; hurtPlayer(hitDamage(e.lvl) * mul * (e.bloodT > 0 ? 1.25 : 1), e.x, e.y, e.lvl, !!strong, e.type === 'boss' ? 'boss' : 'normal');
  if (push && !(p.steadyT > 0) && p.iframe > was) { const a = Math.atan2(p.y - e.y, p.x - e.x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
  return true;
}
DN.ogHit = hitP;
function say(e, what, v = .5) { if (G.time - (e._sayT || -9) < .5) return; e._sayT = G.time; const p = G.player, d = Math.hypot(p.x - e.x, p.y - e.y); if (d < 20) sound(what, v * clamp(1.3 - d / 16, .3, 1)); }
// 쿵: 몽둥이·바위가 땅을 칠 때 (가까울수록 크게, 맞으면 밀려나요)
DN.ogreImpact = (x, y, r, e, mul, k = .7, o = {}) => {
  bossImpact(x, y, k, { snd: o.snd || 'og_smash', rocks: true, cracks: k >= 1, pfx: o.pfx || 'heavy-landing' });
  const p = G.player;
  if (mul && Math.hypot(p.x - x, p.y - y) < r + .3 && p.roll <= 0 && !G.over) {
    const was = G.atkE; G.atkE = e; hitP(e, mul, true, o.push || 8); G.atkE = was;
  }
};
/* ---------- 바닥 표시 ---------- */
function areaMark(x, y, R, k, col = HURT, hotC = rgb(255, 150, 120)) {   // 둥근 자리: 촘촘한 테두리 + 안쪽이 차오르는 디더
  warnDisc(x, y, R, k);   // 12/4: 깜빡이는 붉은 바탕 (game.js warnArea)
  const edge = [], fill = [], hot = [], th = .12 + k * .3, rk = R * k;
  for (let a = 0; a < TAU; a += .5 / (R * S)) { const q = project(x + Math.cos(a) * R, y + Math.sin(a) * R, .02); edge.push([q.sx | 0, q.sy | 0]); }
  for (let r = .15; r < R; r += .1) for (let a = 0; a < TAU; a += .1 / r) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .02), b = bayerAt(q.sx | 0, q.sy | 0); if (r < rk && b < th) fill.push([q.sx | 0, q.sy | 0]); else if (Math.abs(r - rk) < .07) hot.push([q.sx | 0, q.sy | 0]); }
  drawDots(fill, col); drawDots(edge, k > .92 ? rgb(255, 236, 220) : col); drawDots(hot, hotC);
}
function sectorMark(x, y, a0, arc, R, k, r0 = .4) {   // 부채꼴: 휘두를 자리
  warnCone(x, y, a0, arc, R, k, null, r0);
  const edge = [], fill = [], th = .1 + k * .28;
  for (let a = a0 - arc / 2; a <= a0 + arc / 2; a += .45 / (R * S)) { const q = project(x + Math.cos(a) * R, y + Math.sin(a) * R, .02); edge.push([q.sx | 0, q.sy | 0]); }
  for (const sd of [-1, 1]) for (let r = r0; r < R; r += .08) { const a = a0 + sd * arc / 2, q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .02); edge.push([q.sx | 0, q.sy | 0]); }
  for (let r = r0; r < R; r += .1) for (let a = a0 - arc / 2; a < a0 + arc / 2; a += .1 / r) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .02); if (bayerAt(q.sx | 0, q.sy | 0) < th) fill.push([q.sx | 0, q.sy | 0]); }
  drawDots(fill, HURT); drawDots(edge, k > .9 ? rgb(255, 236, 220) : HURT);
}
DN.areaMark = areaMark; DN.sectorMark = sectorMark;
const SPIRIT = [rgb(30, 90, 56), rgb(70, 200, 120), rgb(150, 255, 190), rgb(230, 255, 236)];
function runeMark(x, y, R, k, spin) {   // 속박 고리: 초록 룬 고리가 돌며 좁혀져요
  const A = [], B = [], Cc = [], th = .1 + k * .35;
  for (let a = 0; a < TAU; a += .45 / (R * S)) { const q = project(x + Math.cos(a) * R, y + Math.sin(a) * R, .03); A.push([q.sx | 0, q.sy | 0]); }
  const r2 = R * (.72 + .1 * Math.sin(spin * 3));
  for (let n = 0; n < 12; n++) { const a = spin + n / 12 * TAU; for (let r = r2; r < R - .08; r += .07) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .03); (n % 3 ? B : Cc).push([q.sx | 0, q.sy | 0]); } }
  for (let a = 0; a < TAU; a += .45 / (r2 * S)) { const q = project(x + Math.cos(a - spin) * r2, y + Math.sin(a - spin) * r2, .03); if (Math.floor(a * 3) % 2) B.push([q.sx | 0, q.sy | 0]); }
  for (let r = .15; r < R * k; r += .1) for (let a = 0; a < TAU; a += .12 / r) { const q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, .03); if (bayerAt(q.sx | 0, q.sy | 0) < th * .6) Cc.push([q.sx | 0, q.sy | 0]); }
  drawDots(Cc, SPIRIT[0]); drawDots(B, SPIRIT[1]); drawDots(A, k > .9 ? SPIRIT[3] : SPIRIT[2]);
}
DN.runeMark = runeMark;

/* ---------- 오우거 몸 (모두가 같이 써요, 대족장도) ----------
   frost giant처럼 지역 좌표(앞 f, 옆 s, 높이 h)에 S배. 자세 S0 { R·L 손 목표, lean, crouch, head, jaw, kneel, wide, tw, open:[왼,오른] }.
   o: { S, z, sq, fl, warn, blood, fat, moving, heads 2, hunch } → 손목·팔꿈치·팔 방향·머리 자리 */
function ogreRig(e, V, S0, B, o) {
  const t = B.t, S = o.S, fl = o.fl, sq = o.sq == null ? 1 : o.sq, z = o.z || 0, fat = o.fat || 0;
  const tint = o.blood ? c => [Math.min(255, c[0] * 1.15 + 34), c[1] * .8, c[2] * .76] : o.warn ? c => [Math.min(255, c[0] * 1.1 + 30), Math.min(255, c[1] * 1.05 + 14), c[2]] : c => c;
  const C = c => fl ? FLASHC : c, M = m => fl ? 'solid' : m;
  const skin = C(tint(V.skin)), skinD = C(tint(V.skinD)), belly = C(tint(V.belly)), cloth = C(V.cloth), cloth2 = C(V.cloth2), hairC = C(V.hair);
  const fx = Math.cos(e.yaw + (S0.tw || 0) * .3), fy = Math.sin(e.yaw + (S0.tw || 0) * .3), sx = -fy, sy = fx;
  const moving = o.moving, gg = (e.stride || 0), walk = moving ? Math.sin(gg) : 0, sway = moving ? Math.cos(gg) * .05 : 0, br = Math.sin(t * 1.6 + (e.bob || 0)) * .02;
  const W3 = (f, s2, h) => [e.x + (fx * f + sx * s2) * S, e.y + (fy * f + sy * s2) * S, z + h * S * sq];
  const HIP = 1.0, hipH = HIP - S0.crouch + Math.abs(walk) * .04, ln = S0.lean + (o.hunch || 0), cl = Math.cos(ln), sl = Math.sin(ln);
  const L = (f, s2, h) => { const dh = h - HIP; return [f * cl + dh * sl, s2 + dh * sway, hipH - f * sl + dh * cl]; };
  const Bp = (f, s2, h) => W3(...L(f, s2, h)), R3 = a => W3(a[0], a[1], a[2]);
  const ball = (c, r, cc, m = 'solid') => sphere(c[0], c[1], c[2], r * S * sq, cc, M(m));
  const tube = (a, b, r0, r1, cc, m = 'solid') => taper(a, b, r0 * S * sq, r1 * S * sq, cc, M(m));
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, u) => a.map((v, j) => lerp(v, b[j], u));
  const G3 = { S, W3, L, Bp, R3, ball, tube, add, mix, C, M, skin, skinD, belly, cloth, cloth2, hairC, fx, fy, sx, sy, walk, gg, moving, br, fl, sq, z };
  // 다리: 짧고 굵은 다리, 넓적한 맨발에 발가락 셋
  for (const sd of [-1, 1]) {
    const hip = L(0, sd * .36, HIP), kn = (S0.kneel || 0) * (sd < 0 ? 1 : 0);
    let foot = [walk * sd * .34 + (sd > 0 ? (S0.kneel || 0) * .38 : 0) + (S0.footF || 0) * sd, sd * (.46 + (S0.wide || 0)), Math.max(0, -Math.cos(gg + (sd < 0 ? Math.PI : 0))) * .17 * (moving ? 1 : 0)];
    if (kn) foot = [-.62, sd * .42, .1];
    const lift = sd > 0 ? S0.liftR || 0 : S0.liftL || 0; if (lift) { foot[0] += lift * .35; foot[2] += lift; }
    const ik = rwIK(hip, foot, .54, .52, [1, sd * .25, kn ? -.6 : .2]), knee = R3(ik.el), ankle = R3(ik.wr), a = ik.wr;
    tube(R3(hip), knee, .31 + fat * .04, .25, skinD); tube(knee, ankle, .25, .18, skin);
    ball(R3(add(ik.el, [.06, 0, .02])), .2, skin);   // 무릎
    tube(R3(mix(ik.el, ik.wr, .45)), R3(mix(ik.el, ik.wr, .7)), .22, .2, cloth2, 'leather');   // 정강이 감개
    const ff = kn ? -1 : 1, fc = [a[0] + .13 * ff, a[1] + sd * .02, .09];
    ball(R3(fc), .2, skin); ball(R3([a[0] - .07 * ff, a[1], .12]), .17, skinD);
    for (let n = 0; n < 3; n++) ball(R3([fc[0] + (.17 - Math.abs(n - 1) * .03) * ff, fc[1] + (n - 1) * .1, .055]), .07, skinD);
  }
  // 몸통: 큰 엉덩이·불룩한 배·두꺼운 가슴통, 등 위로 솟은 혹 (머리가 어깨 사이로 낮게 나와요)
  ball(Bp(-.04, 0, 1.12), .5 + fat * .04, skinD);
  ball(Bp(.28 + fat * .12, 0, 1.38), .56 + fat * .12, belly);
  ball(Bp(.05, 0, 1.84 + br), .6 + fat * .03, skin);
  for (const sd of [-1, 1]) ball(Bp(.3, sd * .28, 1.92 + br), .36, skin);
  ball(Bp(-.3, 0, 2.12), .5, skinD);
  for (const sd of [-1, 1]) ball(Bp(-.02, sd * .72, 2.1), .34, skin);
  if (!fl && S * sq > .6) { partMarks(Bp(.05, 0, 1.84 + br), .6 * S * sq, 7 + (e.bob * 10 | 0), { patches: 2, patchC: V.skinD, scratches: 1, hlC: V.belly }); partMarks(Bp(-.3, 0, 2.12), .5 * S * sq, 9, { cracks: 2, crackC: V.skinD.map(v => v * .8) }); }
  if (!fl) { const q = partProj(Bp(.28 + fat * .12 + (.56 + fat * .12) * .92, 0, 1.3), 0); drawDots([[q.sx | 0, q.sy | 0]], rgb(...V.skinD.map(v => v * .7))); }   // 배꼽
  // 허리: 가죽 띠·앞뒤 가리개·옆 털 뭉치
  for (let n = 0; n < 12; n++) { const q = n / 12 * TAU, c = Math.cos(q), s1 = Math.sin(q); ball(Bp(.08 + c * (.5 + fat * .1), s1 * .54, 1.08), .1, cloth2, 'leather'); }
  tube(Bp(.62 + fat * .1, 0, 1.05), Bp(.72 + fat * .08 + (S0.lean > .4 ? .1 : 0), 0, .52), .22, .15, cloth, 'cloth');
  tube(Bp(-.46, 0, 1.08), Bp(-.56, 0, .56), .24, .16, cloth, 'cloth');
  for (const sd of [-1, 1]) tube(Bp(.1, sd * .55, 1.05), Bp(.12, sd * .6, .68), .16, .08, cloth2, 'cloth');
  // 팔: 길고 굵은 팔, 손목 감개, 큰 주먹(또는 편 손)
  const arm = {};
  for (const sd of [-1, 1]) {
    const sh = L(-.02, sd * .82, 2.04), tg0 = sd > 0 ? S0.R : S0.L, sw = moving && !S0.still ? walk * sd * .22 : 0, tg = [tg0[0] - sw, tg0[1], tg0[2] + Math.abs(sw) * .2];
    const ik = rwIK(sh, tg, .68, .66, [-.5, sd * .75, -.35]), el = R3(ik.el), wr = R3(ik.wr);
    tube(R3(sh), el, .26, .22, skin); tube(el, wr, .24, .19, skinD);
    ball(R3(add(ik.el, ik.u, -.05)), .2, skin);
    tube(R3(mix(ik.el, ik.wr, .62)), R3(mix(ik.el, ik.wr, .92)), .21, .2, cloth2, 'leather');   // 손목 감개
    const open = o.open && o.open[sd > 0 ? 1 : 0], palm = add(ik.wr, ik.u, .1);
    let v = [ik.u[1] * 0 - ik.u[2] * sd, 0, ik.u[0] * sd]; { const m = Math.hypot(...v); v = m < .2 ? [1, 0, 0] : v.map(x => x / m); }
    ball(R3(palm), .2, skin);
    if (open) for (let k = 0; k < 4; k++) { const kb = add(add(palm, ik.u, .14), v, (k - 1.5) * .08), tip = add(kb, ik.u, .2); tube(R3(kb), R3(tip), .07, .05, skin); }
    else for (let k = 0; k < 4; k++) ball(R3(add(add(palm, ik.u, .14), v, (k - 1.5) * .08)), .075, skinD);   // 주먹 마디
    arm[sd > 0 ? 'R' : 'L'] = { sh, ik, el, wr, palm, u: ik.u, v };
  }
  // 목걸이: 뼈 조각 줄
  if (!o.noNeck) for (let n = 0; n < 7; n++) { const q = (n - 3) * .26, p = L(.38 + Math.cos(q) * .12 - Math.abs(q) * .1, Math.sin(q) * .42, 2.02 - Math.cos(q) * .06); tube(R3(p), R3([p[0] + .03, p[1], p[2] - .12 - (n === 3 ? .06 : 0)]), .045, .02, C(BONE[n % 2]), 'solid'); }
  // 머리: 어깨 사이로 낮게 내민 작은 머리 — 두꺼운 눈두덩, 작은 눈, 넓적코, 아래턱에서 솟은 엄니
  const heads = [];
  const nH = o.heads || 1;
  for (let hI = 0; hI < nH; hI++) {
    const hs = nH > 1 ? (hI ? .38 : -.38) : 0, look = (S0.look || 0) + (nH > 1 ? (hI ? .22 : -.22) + (o.bicker ? Math.sin(t * 9) * .25 * (hI ? 1 : -1) : 0) : 0);
    const hd = S0.head + (nH > 1 && o.bicker ? Math.sin(t * 7 + hI) * .1 : 0), P0 = [.34, hs, 2.16], ch = Math.cos(hd), shd = Math.sin(hd), cy2 = Math.cos(look), sy2 = Math.sin(look);
    const Hl = (f, s2, h) => { let df = f - P0[0], ds = s2; const rf = df * cy2 - ds * sy2, rs = df * sy2 + ds * cy2, dh = h - P0[2]; return L(P0[0] + rf * ch + dh * shd, P0[1] + rs, P0[2] - rf * shd + dh * ch); }, H = (f, s2, h) => R3(Hl(f, s2, h));
    const hr = nH > 1 ? .9 : 1, jw = (S0.jaw || 0) * (nH > 1 && o.bicker ? (Math.sin(t * 11 + hI * 2) > 0 ? 1 : .2) : 1);
    ball(H(.44, 0, 2.3), .27 * hr, skin);
    for (const s2 of [-1, 1]) { ball(H(.6, s2 * .1 * hr, 2.37), .1 * hr, skinD); ball(H(.68, s2 * .085 * hr, 2.32), .036, C(o.eyes ? o.eyes[hI] : V.eye), fl ? 'solid' : 'glow'); ball(H(.36, s2 * .27 * hr, 2.32), .075 * hr, skinD); }
    ball(H(.71, 0, 2.27), .08 * hr, skinD);   // 코
    if (jw > .3) ball(H(.66, 0, 2.18 - jw * .04), .09 * hr, C([46, 22, 20]));   // 벌린 입
    ball(H(.55, 0, 2.12 - jw * .07), .21 * hr, skin);   // 아래턱
    for (const s2 of [-1, 1]) tube(H(.7, s2 * .1 * hr, 2.12 - jw * .07), H(.75, s2 * .12 * hr, 2.27 - jw * .04), .036, .01, C(BONE[0]));   // 엄니
    heads.push({ H, Hl, hr, jw });
  }
  return Object.assign(G3, { arm, heads });
}
DN.ogreRig = ogreRig;
// 손에 든 것의 방향: 팔꿈치 → 손목 (몽둥이가 팔을 따라 들리고 내려와요)
const along = (A, len) => A.ik.wr.map((v, j) => v + A.u[j] * len);

/* ---------- 자세 (상태마다 목표, bossEase로 부드럽게) ---------- */
function ogrePose(e, t, B) {
  const st = e.state, u = k => clamp(1 - e.t / k, 0, 1), dn = e.dn;
  const base = { R: [.42, .95, .62], L: [.36, -.92, .78], lean: .2, crouch: .04, head: 0, jaw: .15, kneel: 0, wide: 0, tw: 0, look: 0, snap: 8 };
  if (dn === 'ogreshaman') { base.R = [.5, .72, 1.05]; base.L = [.42, -.66, 1.18]; base.lean = .12; }
  if (dn === 'ogrethrow' && e.rock) { base.R = [.62, .34, 1.62]; base.L = [.62, -.34, 1.62]; }
  if (st === 'dead') { const k = EASE.inQuad(clamp(1 - e.t / .6, 0, 1)); return { ...base, R: [1.1, .7, .2], L: [1.1, -.7, .2], lean: lerp(.3, 1.45, k), crouch: lerp(.1, .55, k), head: .3, jaw: .6, snap: 6 }; }
  if (st === 'groggy' || st === 'stagger') return { ...base, R: [.95, .8, .15], L: [.9, -.75, .18], lean: .62, crouch: .42, head: .35, jaw: .5, kneel: st === 'groggy' ? 1 : 0, snap: 6 };
  if (st === 'roar') { const k = Math.sin(u(OA.roar) * Math.PI); return { ...base, R: [.3, 1.25, 1.5 + k * .9], L: [.3, -1.25, 1.5 + k * .9], lean: -.12 * k, head: -.45 * k, jaw: 1, snap: 7 }; }
  if (st === 'smashW') { const k = EASE.outQuad(u(OA.smashW)); return { ...base, R: [lerp(.42, -.3, k), lerp(.95, .26, k), lerp(.62, 3.05, k)], L: [lerp(.36, -.24, k), lerp(-.92, -.12, k), lerp(.78, 3.0, k)], lean: lerp(.2, -.2, k), head: -.25 * k, jaw: .3 + .5 * k, snap: 9 }; }
  if (st === 'smash' || st === 'smashR') return { ...base, R: [1.3, .22, .32], L: [1.22, -.04, .42], lean: .62, crouch: .28, head: .1, jaw: .9, snap: st === 'smash' ? 40 : 8 };
  if (st === 'sweepW') { const k = EASE.outQuad(u(OA.sweepW)); return { ...base, R: [lerp(.42, -.55, k), lerp(.95, 1.25, k), lerp(.62, 1.5, k)], L: [.5, -.6, 1.3], lean: .1, tw: -.6 * k, head: -.1, jaw: .4, snap: 9 }; }
  if (st === 'sweep') { const k = EASE.inOutQuad(u(OA.sweep)), ph = lerp(1.9, -1.5, k); return { ...base, R: [Math.cos(ph) * 1.45, Math.sin(ph) * 1.45, 1.25], L: [.5, -.6, 1.3], lean: .25, tw: lerp(-.6, .8, k), jaw: .9, snap: 30 }; }
  if (st === 'sweepR') return { ...base, R: [.9, -1.1, 1.0], L: [.4, -.7, 1.1], lean: .3, tw: .7, jaw: .5, snap: 8 };
  if (st === 'rip') { const k = u(OA.rip); return k < .55 ? { ...base, R: [.95, .38, .1], L: [.95, -.38, .1], lean: .85, crouch: .42, head: .2, jaw: .6, snap: 8 } : { ...base, R: [.62, .34, lerp(.2, 1.62, (k - .55) / .45)], L: [.62, -.34, lerp(.2, 1.62, (k - .55) / .45)], lean: lerp(.85, .2, (k - .55) / .45), crouch: .3, jaw: .9, snap: 10 }; }
  if (st === 'throwW') { const k = EASE.outQuad(u(OA.throwW)); return { ...base, R: [lerp(.62, -.35, k), .34, lerp(1.62, 2.95, k)], L: [lerp(.62, -.35, k), -.34, lerp(1.62, 2.95, k)], lean: -.22 * k, head: -.3 * k, jaw: .5, snap: 10 }; }
  if (st === 'throw') return { ...base, R: [1.2, .3, 2.0], L: [1.2, -.3, 2.0], lean: .45, jaw: 1, snap: 34 };
  if (st === 'shoveW') return { ...base, R: [-.1, .7, 1.5], L: [-.1, -.7, 1.5], lean: -.05, jaw: .5, snap: 9 };
  if (st === 'shove') return { ...base, R: [1.35, .38, 1.55], L: [1.35, -.38, 1.55], lean: .45, jaw: .9, snap: 36 };
  if (st === 'poundW') { const k = u(OA.poundW); return { ...base, R: [.2, .5, 1.6 + k * 1.3], L: [.2, -.5, 1.6 + k * 1.3], lean: -.1 * k, jaw: .7, snap: 9 }; }
  if (st === 'pound') { const ph = (OA.pound - e.t) / .5 % 1, dn2 = ph < .3; return { ...base, R: dn2 ? [1.05, .35, .15] : [.2, .5, 2.4], L: dn2 ? [1.05, -.35, .15] : [.2, -.5, 2.4], lean: dn2 ? .7 : 0, crouch: dn2 ? .3 : .05, jaw: 1, snap: dn2 ? 40 : 14 }; }
  // 주술사
  if (st === 'bindW') { const sh = Math.sin(t * 30) * .08; return { ...base, R: [.75, .45, 2.45], L: [.55 + sh, -.5, 2.0 + sh], lean: -.05, head: -.3, jaw: .3 + .5 * (Math.sin(t * 8) > 0 ? 1 : 0), snap: 10 }; }
  if (st === 'hexW') { const k = u(OA.hexW); return { ...base, R: [.7, .55, 1.3], L: [lerp(.3, 1.25, k), -.3, lerp(1.6, 1.9, k)], lean: .15 * k, head: -.1, jaw: .7, snap: 12 }; }
  if (st === 'castW') { const sh = Math.sin(t * 30) * .08; return { ...base, R: [.75, .45, 2.45], L: [.9 + sh, -.4, 1.9], lean: .05, head: -.2, jaw: .8, snap: 10 }; }
  if (st === 'bloodW') { const k = Math.sin(t * 6); return { ...base, R: [.25, 1.05, 2.3 + k * .15], L: [.25, -1.05, 2.3 - k * .15], lean: -.15, head: -.5, jaw: .3 + .6 * (k > 0 ? 1 : 0), snap: 9 }; }
  if (st === 'totemW') { const k = u(OA.totemW); return k < .6 ? { ...base, R: [.6, .4, 2.3], L: [.6, -.3, 2.2], lean: -.1, head: -.2, jaw: .6, snap: 9 } : { ...base, R: [1.0, .3, .4], L: [.95, -.2, .5], lean: .55, crouch: .3, jaw: .8, snap: 30 }; }
  if (st === 'pokeW') return { ...base, R: [-.1, .6, 1.4], L: [.3, -.7, 1.1], lean: 0, jaw: .4, snap: 10 };
  if (st === 'poke') return { ...base, R: [1.4, .3, 1.3], L: [.3, -.7, 1.1], lean: .35, jaw: .8, snap: 30 };
  if (st === 'blinkW') return { ...base, R: [.4, .6, 2.2], L: [.4, -.6, 2.2], lean: -.2, head: -.4, jaw: 1, snap: 14 };
  return base;
}
DN.ogrePose = ogrePose;

/* ---------- 그리기 ---------- */
function drawStaff(G3, A, e, lit) {   // 주술사 지팡이: 옹이진 나무, 꼭대기에 뿔 달린 해골과 초록 혼불, 깃털
  const { R3, tube, ball, C, S, sq } = G3;
  const up = [A.u[0] * .25, A.u[1] * .25, 1], m = Math.hypot(...up), d = up.map(v => v / m), w = A.ik.wr;
  const bot = [w[0] - d[0] * .95, w[1] - d[1] * .95, w[2] - d[2] * .95], top = [w[0] + d[0] * 1.05, w[1] + d[1] * 1.05, w[2] + d[2] * 1.05];
  tube(R3(bot), R3(top), .055, .07, C([96, 70, 46]), 'wood');
  for (const k of [.3, .62]) ball(R3(bot.map((v, j) => lerp(v, top[j], k))), .085, C([80, 58, 38]), 'wood');   // 옹이
  const sk = [top[0], top[1], top[2] + .12]; ball(R3(sk), .14, C(BONE[0]));
  for (const s2 of [-1, 1]) { const ex = [sk[0] + G3.fx * 0 + .1, sk[1] + s2 * .05, sk[2]]; }
  const cs = Math.cos(e.yaw), sn = Math.sin(e.yaw);
  for (const s2 of [-1, 1]) { ball([...R3([sk[0], sk[1], sk[2]])].map((v, j) => v + [cs * .1 * S - sn * s2 * .05 * S, sn * .1 * S + cs * s2 * .05 * S, 0][j]), .035 * S * sq, C([20, 40, 26]), 'solid');
    let pr = [sk[0], sk[1] + s2 * .1, sk[2] + .08]; for (let i = 1; i <= 3; i++) { const q = [sk[0] - .05 * i, sk[1] + s2 * (.1 + i * .09), sk[2] + .08 + i * .1]; tube(R3(pr), R3(q), .035, .025, C(BONE[1])); pr = q; } }
  for (let k = 0; k < 3; k++) tube(R3([top[0], top[1], top[2] - .1]), R3([top[0] + (k - 1) * .08, top[1] + .05, top[2] - .5 - k * .05]), .04, .012, C([[190, 60, 44], [230, 220, 200], [60, 120, 110]][k]), 'cloth');
  const fp = R3([sk[0], sk[1], sk[2] + .22]);
  if (lit) { const f = .7 + .3 * Math.sin(G.time * 17 + e.bob * 9); sphere(fp[0], fp[1], fp[2], .1 * S * f, [120, 240, 160], 'glow'); sphere(fp[0], fp[1], fp[2] + .1 * S, .06 * S * f, [220, 255, 230], 'glow');
    if (!STILL && Math.random() < .3) G.sparks.push({ x: fp[0], y: fp[1], z: fp[2] + .1, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, vz: 1.2, t: 0, life: .5, color: [120, 246, 170], float: true, small: true }); }
  return fp;
}
function drawClub(G3, A, len, k = 1) {   // 몽둥이: 끝으로 굵어지는 통나무, 쇠테 둘, 박힌 돌 이빨
  const { R3, tube, ball, C } = G3, w = A.ik.wr, u = A.u;
  const a = w.map((v, j) => v - u[j] * .18), b = w.map((v, j) => v + u[j] * len);
  tube(R3(a), R3(w.map((v, j) => v + u[j] * len * .45)), .08 * k, .14 * k, C([104, 76, 50]), 'wood');
  tube(R3(w.map((v, j) => v + u[j] * len * .45)), R3(b), .14 * k, .26 * k, C([118, 86, 56]), 'wood');
  for (const f of [.55, .82]) ball(R3(w.map((v, j) => v + u[j] * len * f)), (.17 + f * .1) * k, C([78, 74, 74]), 'solid');
  let v = [-u[1], u[0], 0]; { const m = Math.hypot(...v) || 1; v = v.map(x => x / m); }
  for (const [f, s2, h] of [[.7, 1, .2], [.9, -1, .1], [.78, 0, 1], [.95, .6, -.6]]) { const c = w.map((x, j) => x + u[j] * len * f + v[j] * s2 * .2 * k + (j === 2 ? h * .2 * k : 0)), tip = c.map((x, j) => x + v[j] * s2 * .14 * k + (j === 2 ? h * .14 * k : 0)); tube(R3(c), R3(tip), .06 * k, .01, C([170, 160, 150]), 'rock'); }
  return b;
}
DN.drawClub = drawClub;
function drawOgre(e) {
  const B = bossMotion(e), t = B.t, dn = e.dn, V = OSKIN[dn] || OSKIN.ogre, fl = e.flash > 0 && e.state !== 'dead', twin = dn === 'ogretwin';
  const S0 = bossEase(e, ogrePose(e, t, B), B.dt), moving = e.state === 'chase' && B.mv > .08 || e.state === 'flee' || e.state === 'back';
  const warn = /W$/.test(e.state || '') && Math.floor(t * 14) % 2 === 1;
  const S = twin ? 1.42 : dn === 'ogreshaman' ? 1.02 : dn === 'ogrethrow' ? 1.1 : 1.14;
  const open = dn === 'ogrethrow' ? [e.state === 'shove' || e.state === 'shoveW' || e.rock, e.state === 'shove' || e.state === 'shoveW' || e.rock] : dn === 'ogreshaman' ? [e.state === 'hexW' || e.state === 'bloodW', false] : [false, false];
  const G3 = ogreRig(e, V, S0, B, { S, fl, warn, blood: e.bloodT > 0, moving, fat: dn === 'ogreshaman' ? -.15 : twin ? .1 : 0, hunch: dn === 'ogreshaman' ? .14 : 0, heads: twin ? 2 : 1, open, bicker: twin && e.bickerT > 0,
    eyes: twin ? [[140, 255, 180], [255, 150, 60]] : null, noNeck: false, z: e.dropZ || 0 });
  const { R3, ball, tube, C, arm, heads, Bp, L } = G3, lit = !fl && e.state !== 'dead';
  if (dn === 'ogre' || twin) {   // 몽둥이 (두머리는 더 큰 것)
    drawClub(G3, arm.R, twin ? 1.75 : 1.55, twin ? 1.2 : 1);
    if (!twin) { const hd = heads[0]; tube(hd.H(.3, 0, 2.5), hd.H(.12, 0, 2.72), .08, .03, G3.hairC, 'moss'); }   // 상투
  }
  if (dn === 'ogrethrow' || twin) {   // 털가죽 어깨걸이
    const fur = C(V.fur), furD = C(V.furD);
    for (const sd of [-1, 1]) { ball(Bp(-.12, sd * .66, 2.22), .36, fur, 'moss'); for (let n = 0; n < 4; n++) tube(Bp(-.12 + (n - 1.5) * .14, sd * (.74 + Math.abs(n - 1.5) * .04), 2.06), Bp(-.14 + (n - 1.5) * .16, sd * .86, 1.7 - (n & 1) * .1), .14, .04, n & 1 ? fur : furD, 'moss'); }
    ball(Bp(-.34, 0, 2.28), .38, furD, 'moss');
  }
  if (dn === 'ogrethrow') {
    const bag = Bp(-.1, -.62, 1.08); ball(bag, .22, C([110, 90, 66]), 'leather'); for (let k = 0; k < 3; k++) ball(Bp(-.08 + k * .07, -.6 + k * .05, 1.28 + (k & 1) * .04), .1, C([120, 112, 100]), 'rock');
    if (e.rock) { const mid = arm.R.palm.map((v, j) => (v + arm.L.palm[j]) / 2 + (j === 2 ? .3 : 0)), q = R3(mid); sphere(q[0], q[1], q[2], .46 * S, C([118, 108, 96]), 'rock'); if (lit) partMarks(q, .46 * S * S, 5, { cracks: 2, crackC: [60, 54, 48], patches: 1, patchC: [90, 110, 70] }); }
  }
  if (dn === 'ogreshaman') {
    drawStaff(G3, arm.R, e, lit);
    { const w = arm.L.palm; ball(R3([w[0], w[1], w[2] + .05]), .1, C([196, 160, 96]), 'gloss'); tube(R3(w), R3([w[0], w[1], w[2] - .18]), .03, .03, C(BONE[1])); }   // 뼈 딸랑이
    const hd = heads[0];   // 사슴 머리뼈 머리장식과 흰 칠
    ball(hd.H(.42, 0, 2.55), .16, C(BONE[0])); for (const s2 of [-1, 1]) ball(hd.H(.55, s2 * .06, 2.55), .04, C([30, 26, 22]));
    for (const s2 of [-1, 1]) { let pr = hd.H(.38, s2 * .1, 2.66); const pts = [[.34, .22, 2.82], [.3, .34, 2.98], [.36, .42, 3.12]]; for (let i = 0; i < 3; i++) { const q = hd.H(pts[i][0], s2 * pts[i][1], pts[i][2]); tube(pr, q, .035 - i * .008, .025 - i * .006, C(BONE[1])); pr = q; }
      tube(hd.H(.33, s2 * .28, 2.9), hd.H(.42, s2 * .3, 3.02), .02, .01, C(BONE[1])); }
    if (lit) for (const s2 of [-1, 1]) for (let k = 0; k < 3; k++) { const q = partProj(hd.H(.68 - k * .05, s2 * (.16 + k * .03), 2.24 - k * .03), 0); drawDots([[q.sx | 0, q.sy | 0]], rgb(...V.paint)); }
    for (let n = 0; n < 9; n++) { const q = (n - 4) * .2; tube(Bp(-.36, q * .9, 2.2), Bp(-.5 - Math.abs(q) * .1, q * 1.1, .7 + (n & 1) * .12), .2, .1, C(n & 1 ? V.cloth : V.cloth2), 'leather'); }   // 등 뒤 가죽 망토
    for (let n = 0; n < 5; n++) { const q = (n - 2) * .3; ball(Bp(.4 + Math.cos(q) * .1, Math.sin(q) * .38, 1.95 - Math.abs(q) * .1), .07, C(BONE[0])); }   // 작은 해골 목걸이
  }
  if (twin) {   // 두머리: 왼쪽 머리는 주술사(흰 칠·깃털), 오른쪽 머리는 싸움꾼(흉터·뿔 투구 대신 쇠 고리)
    const hl = heads[0], hr = heads[1];
    for (let k = 0; k < 3; k++) tube(hl.H(.3, -.05, 2.5), hl.H(.12 - k * .05, -.1 + k * .1, 2.86 - k * .06), .04, .012, C([[190, 60, 44], [230, 220, 200], [60, 120, 110]][k]), 'cloth');
    if (lit) for (const s2 of [-1, 1]) { const q = partProj(hl.H(.7, s2 * .15, 2.22), 0); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0), (q.sy | 0) + 2]], rgb(...V.paint)); }
    tube(hr.H(.36, 0, 2.5), hr.H(.22, 0, 2.68), .07, .03, G3.hairC, 'moss'); for (const s2 of [-1, 1]) ball(hr.H(.36, s2 * .27, 2.26), .04, C([150, 150, 156]), 'gloss');   // 귀고리
    if (lit) { const a = partProj(hr.H(.66, .05, 2.42), 0), b = partProj(hr.H(.62, .12, 2.2), 0); zLine(a, b, rgb(...V.skinD.map(v => v * .7)), 1, .2); }   // 흉터
    { const w = arm.L.palm; ball(R3([w[0], w[1], w[2] + .05]), .1, C([196, 160, 96]), 'gloss'); if (lit && (e.state === 'castW')) { const q = R3([w[0], w[1], w[2] + .2]); sphere(q[0], q[1], q[2], .1 * S, e.castK === 'hex' ? [200, 130, 255] : [120, 240, 160], 'glow'); } }
  }
  if (lit && e.bloodT > 0 && !STILL && Math.random() < .35) { const q = Bp((Math.random() - .5) * .8, (Math.random() - .5) * 1.4, 1.2 + Math.random() * 1.1); G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: 0, vy: 0, vz: 1.4, t: 0, life: .5, color: [255, 90, 60], float: true, small: true }); }
  castShadow(e.x, e.y, 1.6 * S, .95 * S, 1, 0);
}
function drawTotem(e) {   // 주술 토템 (몹): 땅에 박힌 기둥, 맥박마다 눈이 초록으로 번쩍
  const fl = e.flash > 0, dead = e.state === 'dead', k = dead ? Math.max(0, e.t / .6) : Math.min(1, (G.time - (e.bornT || 0)) / .35);
  if (k <= 0) return;
  const x = e.x, y = e.y, H = 2.2 * k, a = e.yaw, fx = Math.cos(a), fy = Math.sin(a), C = c => fl ? FLASHC : c;
  const pulse = Math.max(0, 1 - (G.time - (e.pulseAt || -9)) / .5);
  capsule([x, y, 0], [x, y, H], .2, .16, () => C([104, 74, 48]), fl ? 'solid' : 'wood');
  for (let j = 0; j < 2; j++) { const h = .6 + j * .8 * k;
    sphere(x + fx * .15, y + fy * .15, h + .14, .13, C([130, 96, 62]), 'wood');
    for (const s of [-1, 1]) sphere(x + fx * .2 - fy * s * .08, y + fy * .2 + fx * s * .08, h + .08, .045, C(pulse > .2 ? [190, 255, 210] : [70, 180, 110]), fl ? 'solid' : 'glow');
    sphere(x + fx * .19, y + fy * .19, h - .08, .085, C([40, 28, 20]), 'solid'); }
  sphere(x, y, H + .14, .19, C(BONE[0]), 'solid');
  for (const s of [-1, 1]) { let pr = [x - fy * s * .12, y + fx * s * .12, H + .24]; for (let i = 1; i <= 3; i++) { const u = i / 3, q = [x - fy * s * (.12 + u * .3), y + fx * s * (.12 + u * .3), H + .24 + Math.sin(u * 2.4) * .26]; taper(pr, q, .05, .035, C(BONE[1]), 'solid'); pr = q; } }
  if (!fl && !dead) { const f = .75 + .25 * Math.sin(G.time * 13 + e.bob * 7) + pulse * .5; sphere(x, y, H + .42, .1 * f, [120, 240, 160], 'glow'); sphere(x, y, H + .55, .06 * f, [220, 255, 230], 'glow'); }
  castShadow(x, y, 1.1, .35, 1, .4);
}
const OG_DRAW = { ogre: drawOgre, ogrethrow: drawOgre, ogreshaman: drawOgre, ogretwin: drawOgre, ogretotem: drawTotem };
const drO = DN.drawer;
DN.drawer = e => OG_DRAW[e.dn] || drO(e);
DN.drawOgre = drawOgre;

/* ---------- 주술: 속박 고리 · 약화 저주(해골 불꽃) · 토템 맥박 · 땅 울림 고리 ---------- */
// 속박 고리: 자리에 초록 고리가 생겨 좁혀지다 사슬이 솟아요 — 안에 있으면 묶여요 (구르기로 못 빠져나가니 미리 고리 밖으로)
DN.bindAt = (x, y, R, T, e, o = {}) => { (G.ogBinds || (G.ogBinds = [])).push({ x, y, r: R, t: 0, T, lvl: e.lvl, by: e, mul: o.mul || .55, sec: o.sec || 1.5, spin: Math.random() * TAU }); sound('sh_chant', .45); pfx('magic-circle-cast', x, y, { r: R * .7, palette: SPIRIT_PAL, life: T, light: .5 }); };
function bindPlayer(sec) {
  const p = G.player; if (!p || G.over || p.ultInv > 0) return;
  p.bindT = Math.max(p.bindT || 0, sec); p.rootT = Math.max(p.rootT || 0, sec);
  sound('bind_snap', .8); padRumble(.5, .4, 200);
  pfx('grasping-hands', p.x, p.y, { r: .9, palette: SPIRIT_PAL, life: .7 }); pfx('root-snare', p.x, p.y, { r: .8, palette: SPIRIT_PAL, life: sec });
  setStatus('영혼 사슬에 묶였어요! 움직일 수도 구를 수도 없어요 · 공격은 돼요', 1.8);
}
DN.bindPlayer = bindPlayer;
DN.hex = sec => {
  const p = G.player; if (!p || G.over || p.ultInv > 0) return;
  const was = p.hexT > 0; p.hexT = Math.max(p.hexT || 0, sec);
  sound('hex_hit', .8); pfx('curse', p.x, p.y, { r: .8, palette: HEX_PAL, life: .8 });
  if (!was) setStatus('약화 저주! 주는 피해 −25% · 받는 피해 +15%', 2);
};
// 땅 울림 고리: 가운데서 퍼지는 충격 (고리 앞머리에 닿으면 맞아요, 구르면 넘어가요)
DN.wave = (x, y, R, T, e, mul = .9, o = {}) => { (G.ogWaves || (G.ogWaves = [])).push({ x, y, r0: o.r0 || .6, r1: R, t: 0, T, lvl: e.lvl, by: e, mul, w: o.w || .5, push: o.push || 7 }); };
const SKULL_ROWS = ['..#####..', '.#######.', '#########', '##.###.##', '#..#.#..#', '#########', '.##...##.', '..#.#.#..'];
function ogTick(dt) {
  const p = G.player; if (!p) return;
  if (p.bindT > 0) { p.bindT -= dt; if (p.bindT <= 0) { p.bindT = 0; sound('chain_reel', .4); pfx('feather-burst', p.x, p.y, { r: .6, life: .35, palette: SPIRIT_PAL }); } }
  if (p.hexT > 0) { p.hexT -= dt; if (!STILL && Math.random() < dt * 5) G.sparks.push({ x: p.x + (Math.random() - .5) * .5, y: p.y + (Math.random() - .5) * .5, z: 1.4 + Math.random() * .4, vx: 0, vy: 0, vz: .6, t: 0, life: .7, color: [190, 120, 255], float: true, small: true }); }
  if (p.totemSlowT > 0) { p.totemSlowT -= dt; p.webK = (p.webK || 1) * .62; }
  if (p.heldZ > 0 && !(p.holdBy && alive(p.holdBy) && p.holdBy.state === 'hold')) { p.heldZ = 0; p.holdBy = null; }
  if (G.ogBinds && G.ogBinds.length) {
    for (const b of G.ogBinds) {
      b.t += dt; b.spin += dt * 1.6;
      if (b.t >= b.T && !b.done) { b.done = true;
        pfx('shadow-tendrils', b.x, b.y, { r: b.r * .7, palette: SPIRIT_PAL, life: .6 }); sound('bind_rise', .7);
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; G.sparks.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, z: .05, vx: -Math.cos(a) * 1.2, vy: -Math.sin(a) * 1.2, vz: 2.5, t: 0, life: .5, color: [140, 255, 190], small: true }); }
        if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + .15 && !G.over && !(p.leap && p.leap.phase === 'air')) { const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(b.lvl) * b.mul, b.x, b.y, b.lvl, false, b.by && b.by.type === 'boss' ? 'boss' : 'normal'); G.atkE = was; bindPlayer(b.sec); }
      }
    }
    G.ogBinds = G.ogBinds.filter(b => b.t < b.T + .4);
  }
  if (G.ogWaves && G.ogWaves.length) {
    for (const w of G.ogWaves) {
      w.t += dt; const R = lerp(w.r0, w.r1, Math.min(1, w.t / w.T)), d = Math.hypot(p.x - w.x, p.y - w.y);
      if (!w.hit && Math.abs(d - R) < w.w && p.roll <= 0 && !G.over && !(p.leap && p.leap.phase === 'air')) { w.hit = true; const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(w.lvl) * w.mul, w.x, w.y, w.lvl, true, w.by && w.by.type === 'boss' ? 'boss' : 'normal'); G.atkE = was; if (!(p.steadyT > 0)) { const a = Math.atan2(p.y - w.y, p.x - w.x); p.vx += Math.cos(a) * w.push; p.vy += Math.sin(a) * w.push; } }
      if (!STILL && Math.random() < dt * 40) { const a = Math.random() * TAU; G.sparks.push({ x: w.x + Math.cos(a) * R, y: w.y + Math.sin(a) * R, z: .05, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, vz: 1.5 + Math.random() * 1.5, t: 0, life: .35, color: [150, 128, 104], small: true }); }
    }
    G.ogWaves = G.ogWaves.filter(w => w.t < w.T);
  }
  // 약화 저주 해골 불꽃: 천천히 나를 따라 휘어 와요
  if (G.dnShots) for (const s of G.dnShots) if (s.kind === 'hex' && !G.over) { const a = Math.atan2(p.y - s.y, p.x - s.x), cur = Math.atan2(s.dy, s.dx), na = cur + clamp(angDiff(a, cur), -(s.turn || 1.6) * dt, (s.turn || 1.6) * dt); s.dx = Math.cos(na); s.dy = Math.sin(na); }
}
const tkO = DN.tick;
DN.tick = dt => { tkO(dt); ogTick(dt); if (DN.steam) DN.steam(dt); if (DN.chiefTick) DN.chiefTick(dt); };
const rsO = DN.reset;
DN.reset = () => { rsO(); G.ogBinds = []; G.ogWaves = []; const p = G.player; if (p) { p.bindT = 0; p.hexT = 0; p.totemSlowT = 0; p.heldZ = 0; p.holdBy = null; } };
DN.dmgOut = (e, dmg) => {
  const p = G.player;
  if (p && p.hexT > 0) dmg = Math.max(1, Math.round(dmg * .75));
  if (e.chanHp != null && (e.state === 'bloodW' || e.state === 'feast')) e.chanDmg = (e.chanDmg || 0) + dmg;
  return dmg;
};
// 맞을 것: 해골 불꽃은 저주, 바위는 쿵
const slO = DN.shotLand, shO = DN.shotHit, dsO = DN.drawShot;
DN.shotLand = s => {
  if (s.kind === 'boulder') { DN.ogreImpact(s.x, s.y, 1.55, s.by || { lvl: s.lvl, x: s.x, y: s.y, type: 'normal' }, s.mul || 1.4, .9, { snd: 'rock_land', pfx: 'ground-slam', push: 9 }); rocks(s.x, s.y, 6, { spread: TAU, v: 3, vz: 4, col: [[96, 88, 78], [124, 114, 102], [150, 140, 126]] }); pfx('dirt-explosion', s.x, s.y, { r: 1.1, life: .6 }); return; }
  if (s.kind === 'hex') { pfx('dark-explosion', s.x, s.y, { r: .6, palette: HEX_PAL, life: .45 }); sound('sk_dark', .35); return; }
  return slO && slO(s);
};
DN.shotHit = s => {
  if (s.kind === 'hex') { DN.hex(s.sec || 6); pfx('dark-explosion', s.x, s.y, { r: .7, palette: HEX_PAL, life: .5 }); return; }
  if (s.kind === 'boulder') { s.dead = true; DN.shotLand(s); return; }
  return shO && shO(s);
};
DN.drawShot = s => {
  if (s.kind === 'boulder') {   // 바위: 구르며 날아가요, 떨어질 자리에 고리
    const sp = s.t * 9; sphere(s.x, s.y, s.z, .46, [118, 108, 96], 'rock'); sphere(s.x + Math.cos(sp) * .22, s.y + Math.sin(sp) * .22, s.z + .2, .2, [92, 84, 74], 'rock'); sphere(s.x - Math.cos(sp) * .2, s.y - Math.sin(sp) * .2, s.z - .1, .16, [140, 130, 116], 'rock');
    if (s.arc) DN.areaMark(s.tx, s.ty, 1.55, Math.min(1, s.t / s.life));
    castShadow(s.x, s.y, s.z, .45, 1, .4); return;
  }
  if (s.kind === 'hex') {   // 해골 불꽃: 보라 불 속의 작은 해골, 꼬리
    const q = project(s.x, s.y, s.z), fl = Math.floor(G.time * 14) & 1, cx = q.sx | 0, cy = q.sy | 0;
    sphere(s.x, s.y, s.z, .24, fl ? [170, 100, 240] : [130, 70, 200], 'glow');
    const pts = []; SKULL_ROWS.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') pts.push([cx - 4 + i, cy - 4 + j]); });
    drawDots(pts, rgb(236, 220, 255));
    if (!STILL) G.sparks.push({ x: s.x - s.dx * .2, y: s.y - s.dy * .2, z: s.z + (Math.random() - .5) * .2, vx: -s.dx * .6, vy: -s.dy * .6, vz: .5, t: 0, life: .4, color: Math.random() < .5 ? [180, 110, 255] : [120, 240, 160], float: true, small: true });
    castShadow(s.x, s.y, s.z, .2, 1, .5); return;
  }
  return dsO && dsO(s);
};

/* ---------- 움직임 ---------- */
function footfall(e, v = .3) { const s = Math.sin(e.stride || 0), was = e._ff; e._ff = s > 0; if (was != null && was !== e._ff) say(e, 'og_step', v); }
// 몽둥이꾼: 느리게 다가와 몽둥이를 머리 위로 들었다 내리찍거나(앞 동그라미) 옆으로 크게 휘둘러요(부채꼴). 내리찍은 뒤엔 몽둥이가 박혀 빈틈
function aiOgre(e, dt, dx, dy, dist, spd) {
  const p = G.player, bk = bloodK(e), want = Math.atan2(dy, dx);
  if (e.state === 'chase') {
    e.cd -= dt * bk;
    if (!e.roared && dist < 10) { e.roared = true; e.state = 'roar'; e.t = OA.roar; say(e, 'og_roar', .7); return; }
    if (dist > 2) { step(e, want, 2.25 * spd * bk * dt); footfall(e); }
    face(e, want, 3 * bk, dt);
    if (e.cd <= 0 && !G.over && dist < 3.6) {
      if (dist < 2.4 && Math.random() < .45) { e.state = 'sweepW'; e.t = OA.sweepW / bk; say(e, 'og_grunt', .55); }
      else { e.state = 'smashW'; e.t = OA.smashW / bk; say(e, 'og_lift', .6); }
    }
  } else if (e.state === 'roar') { face(e, want, 4, dt); if (e.t > OA.roar - .1) G.shake = Math.max(G.shake, .08); if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
  else if (e.state === 'smashW') {
    if (e.t > OA.smashW * .35) face(e, want, 2.6, dt);
    const d = clamp(dist, 1.6, 2.6); e.tx = e.x + Math.cos(e.yaw) * d; e.ty = e.y + Math.sin(e.yaw) * d;
    if (e.t <= 0) { e.state = 'smash'; e.t = OA.smash; e.hitDone = false; sound('og_swing', .6); }
  } else if (e.state === 'smash') {
    if (!e.hitDone && e.t < OA.smash * .45) { e.hitDone = true; DN.ogreImpact(e.tx, e.ty, 1.45, e, 1.6, .8); cleaveLine(e.x, e.y, e.yaw, 3.2); }
    if (e.t <= 0) { e.state = 'smashR'; e.t = OA.smashR; }
  } else if (e.state === 'smashR') { if (e.t <= 0) { e.state = 'chase'; e.cd = (1.1 + Math.random() * .8) / bk; } }
  else if (e.state === 'sweepW') { face(e, want, 3.5, dt); if (e.t <= 0) { e.state = 'sweep'; e.t = OA.sweep; e.hitPlayer = false; sound('og_swing', .75); } }
  else if (e.state === 'sweep') {
    if (!e.hitPlayer && e.t < OA.sweep * .6 && dist < 3.1 && Math.abs(angDiff(want, e.yaw)) < 1.35) { e.hitPlayer = true; const was = G.atkE; G.atkE = e; if (hitP(e, 1.25, true, 11)) { sound('og_hit', .8); pfx('blunt-hit', p.x, p.y, { r: .7, life: .3 }); fsKick(Math.atan2(p.y - e.y, p.x - e.x), 3); } G.atkE = was; }
    if (e.t <= 0) { e.state = 'sweepR'; e.t = OA.sweepR; }
  } else if (e.state === 'sweepR') { if (e.t <= 0) { e.state = 'chase'; e.cd = (1 + Math.random() * .6) / bk; } }
}
// 투석꾼: 거리를 두고 땅에서 바위를 뽑아(먼지) 머리 위로 들었다 던져요(떨어질 자리 고리). 바짝 붙으면 두 손으로 밀쳐요
function aiThrow(e, dt, dx, dy, dist, spd) {
  const p = G.player, bk = bloodK(e), want = Math.atan2(dy, dx);
  if (e.state === 'chase') {
    e.cd -= dt * bk;
    const mv = dist > 9 ? 1 : dist < 4.5 ? -.6 : 0;
    if (mv) { step(e, mv > 0 ? want : want + Math.PI, Math.abs(mv) * 2.1 * spd * bk * dt); footfall(e); }
    face(e, want, 3, dt);
    if (e.cd <= 0 && !G.over) {
      if (dist < 2.5) { e.state = 'shoveW'; e.t = OA.shoveW / bk; say(e, 'og_grunt', .55); }
      else if (dist < 13) { e.state = 'rip'; e.t = OA.rip / bk; say(e, 'rock_rip', .7); }
    }
  } else if (e.state === 'rip') {
    face(e, want, 2.5, dt);
    if (!e.rock && e.t < OA.rip * .45) { e.rock = true; const q = [e.x + Math.cos(e.yaw) * 1.1, e.y + Math.sin(e.yaw) * 1.1]; dustRing(q[0], q[1], 7, .5); rocks(q[0], q[1], 3, { spread: TAU, v: 1.5, vz: 3 }); pfx('dirt-explosion', q[0], q[1], { r: .6, life: .5 }); }
    if (e.t <= 0) { e.state = 'throwW'; e.t = OA.throwW / bk; }
  } else if (e.state === 'throwW') {
    face(e, want, 3.2, dt);
    if (e.t <= 0) {
      e.state = 'throw'; e.t = OA.throw; e.rock = false;
      const lead = Math.min(1.2, dist / 12), tx = p.x + (p.vx || 0) * 0, ty = p.y, a = e.yaw, sx = e.x + Math.cos(a) * .8, sy = e.y + Math.sin(a) * .8;
      DN.shoot({ arc: true, kind: 'boulder', sx, sy, tx: tx + (Math.random() - .5) * .6 * lead, ty: ty + (Math.random() - .5) * .6 * lead, x: sx, y: sy, life: .75 + dist * .035, hgt: 2.6 + dist * .08, lvl: e.lvl, mul: 1.4, by: e });
      say(e, 'rock_throw', .7);
    }
  } else if (e.state === 'throw') { if (e.t <= 0) { e.state = 'chase'; e.cd = (2 + Math.random() * .8) / bk; } }
  else if (e.state === 'shoveW') { face(e, want, 4, dt); if (e.t <= 0) { e.state = 'shove'; e.t = OA.shove; e.hitPlayer = false; sound('og_swing', .5); } }
  else if (e.state === 'shove') {
    if (!e.hitPlayer && dist < 2.6 && Math.abs(angDiff(want, e.yaw)) < 1.1) { e.hitPlayer = true; const was = G.atkE; G.atkE = e; if (hitP(e, .9, true, 13)) { sound('og_hit', .7); dustRing(p.x, p.y, 6, .4); } G.atkE = was; }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2 / bk; }
  }
}
// 주술사: 덩치들 뒤에서 거리를 두고 — 속박 고리 · 약화 저주 해골 불꽃 · 덩치에게 피의 의식(맞으면 끊겨요) · 토템 세우기. 붙으면 연기로 사라져요
function allyFor(e) { let best = null, bd = 10; for (const o of G.enemies) if (o !== e && alive(o) && isBrute(o) && o.type !== 'boss' && !(o.bloodT > 0)) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } } return best; }
function blinkAway(e) {
  const p = G.player; let best = null;
  for (let k = 0; k < 14; k++) { const a = Math.atan2(e.y - p.y, e.x - p.x) + (Math.random() - .5) * 2.4, d = 6 + Math.random() * 2.5, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (canStand(x, y, .8) && offPit(x, y, 1) && (!MAP.bossGate || Math.hypot(x - MAP.bossGate.room.x, y - MAP.bossGate.room.y) > MAP.bossGate.room.r + 1 || Math.hypot(e.x - MAP.bossGate.room.x, e.y - MAP.bossGate.room.y) < MAP.bossGate.room.r)) { best = [x, y]; break; } }
  if (!best) return false;
  pfx('blink-out', e.x, e.y, { r: .8, palette: SPIRIT_PAL, life: .4 }); pfx('smoke-bomb', e.x, e.y, { r: .7, life: .5 });
  e.x = best[0]; e.y = best[1]; pfx('blink-in', e.x, e.y, { r: .8, palette: SPIRIT_PAL, life: .4 }); say(e, 'sh_blink', .6);
  return true;
}
function aiShaman(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  for (const k of ['cdBind', 'cdHex', 'cdBlood', 'cdTotem', 'cdBlink']) if (e[k] > 0) e[k] -= dt;
  if (e.state === 'chase') {
    e.cd -= dt;
    const mv = dist > 10 ? 1 : dist < 6 ? -1 : 0, side = Math.sin(G.time * .8 + e.bob * 5) * .9;
    const c = Math.cos(want), s = Math.sin(want), mx = (c * mv * 1.9 - s * side) * spd * dt, my = (s * mv * 1.9 + c * side) * spd * dt;
    if (canStand(e.x + mx, e.y + my, .6)) { e.x += mx; e.y += my; e.stride = (e.stride || 0) + Math.hypot(mx, my) * 3.2; }
    face(e, want, 4, dt);
    if (Math.random() < dt * .15 && dist < 12) say(e, 'sh_cackle', .4);
    if (dist < 3.2 && !(e.cdBlink > 0)) { e.state = 'blinkW'; e.t = OA.blinkW; e.cdBlink = 6; return; }
    if (dist < 2.2 && e.cd <= 0) { e.state = 'pokeW'; e.t = OA.pokeW; return; }
    if (e.cd > 0 || G.over || dist > 13) return;
    const ally = allyFor(e), tot = e.myTotem && alive(e.myTotem);
    if (ally && !(e.cdBlood > 0) && Math.random() < .6) { e.state = 'bloodW'; e.t = OA.bloodW; e.bTarget = ally; e.chanHp = e.hp; e.chanDmg = 0; e.cdBlood = 11; say(e, 'blood_rite', .7); }
    else if (!tot && !(e.cdTotem > 0) && dist > 4) { e.state = 'totemW'; e.t = OA.totemW; e.cdTotem = 14; say(e, 'sh_chant', .5); }
    else if (!(e.cdBind > 0) && dist < 11) { e.state = 'bindW'; e.t = OA.bindW; e.cdBind = 5.5; DN.bindAt(p.x, p.y, 1.6, OA.bindW, e); }
    else if (!(e.cdHex > 0)) { e.state = 'hexW'; e.t = OA.hexW; e.cdHex = 4.5; say(e, 'hex_cast', .55); }
    else e.cd = .5;
  } else if (e.state === 'bindW') { face(e, want, 4, dt); if (Math.random() < dt * 6) say(e, 'sh_rattle', .35); if (e.t <= 0) { e.state = 'chase'; e.cd = 1.1; } }
  else if (e.state === 'hexW') {
    face(e, want, 5, dt);
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2; const a = e.yaw, hx = e.x + Math.cos(a) * 1.2, hy = e.y + Math.sin(a) * 1.2;
      DN.shoot({ kind: 'hex', x: hx, y: hy, z: 1.7, dx: Math.cos(a), dy: Math.sin(a), v: 5.6, life: 3, lvl: e.lvl, mul: .5, turn: 1.5, sec: 6 }); pfx('spell-charge', hx, hy, { r: .5, palette: HEX_PAL, life: .3 }); }
  } else if (e.state === 'bloodW') {
    const tg = e.bTarget; face(e, tg ? Math.atan2(tg.y - e.y, tg.x - e.x) : want, 4, dt);
    if (!tg || !alive(tg)) { e.state = 'chase'; e.cd = .6; return; }
    if (Math.random() < dt * 10) { const u = Math.random(); G.sparks.push({ x: lerp(e.x, tg.x, u), y: lerp(e.y, tg.y, u), z: 1.6 + Math.sin(u * Math.PI) * .8, vx: 0, vy: 0, vz: .4, t: 0, life: .4, color: [255, 80, 60], float: true, small: true }); }
    if ((e.chanDmg || 0) > e.maxHp * .1) { e.state = 'stagger'; e.t = OA.stagger; e.chanHp = null; say(e, 'og_huff', .6); setStatus('주술을 끊었어요!', 1.2); pfx('dark-explosion', e.x, e.y, { r: .6, palette: BLOOD_PAL, life: .4 }); return; }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1; e.chanHp = null; tg.bloodT = 9; say(tg, 'blood_roar', .8); pfx('mana-burst', tg.x, tg.y, { r: 1.3, palette: BLOOD_PAL, life: .6, light: .6 }); pfx('blessing', tg.x, tg.y, { r: 1, palette: BLOOD_PAL, life: .7 }); }
  } else if (e.state === 'totemW') {
    face(e, want, 3, dt);
    if (!e.planted && e.t < OA.totemW * .4) { e.planted = true; const a = e.yaw + (Math.random() < .5 ? .7 : -.7), x = e.x + Math.cos(a) * 1.4, y = e.y + Math.sin(a) * 1.4;
      if (canStand(x, y, .4)) { const n0 = G.enemies.length; spawnEnemy('ogretotem', x, y, e.lvl); const tt = G.enemies[n0]; if (tt) { Object.assign(tt, { awake: true, state: 'idle', cd: 1.5, bornT: G.time, yaw: Math.atan2(p.y - y, p.x - x), noLoot: true, xpK: .1, hp: tt.hp }); e.myTotem = tt; } sound('totem_plant', .7); dustRing(x, y, 6, .4); pfx('rune-circle', x, y, { r: .8, palette: SPIRIT_PAL, life: .6 }); } }
    if (e.t <= 0) { e.state = 'chase'; e.cd = .8; e.planted = false; }
  } else if (e.state === 'blinkW') { if (e.t <= 0) { blinkAway(e); e.state = 'chase'; e.cd = Math.min(e.cd, .4); } }
  else if (e.state === 'pokeW') { face(e, want, 5, dt); if (e.t <= 0) { e.state = 'poke'; e.t = OA.poke; e.hitPlayer = false; sound('swish', .5); } }
  else if (e.state === 'poke') { if (!e.hitPlayer && dist < 2.4 && Math.abs(angDiff(want, e.yaw)) < .9) { e.hitPlayer = true; const was = G.atkE; G.atkE = e; hitP(e, .7, false, 8); G.atkE = was; } if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2; } }
  else if (e.state === 'stagger') { if (e.t <= 0) { e.state = 'chase'; e.cd = .8; } }
}
// 주술 토템: 3.2초마다 초록 맥박 — 고리 안이면 느려지고, 둘레 오우거는 조금 나아요. 약하니 먼저 부숴요
function aiTotem(e, dt) {
  e.cd -= dt; e.yaw += dt * .3;
  if (e.cd <= 0) { e.cd = 3.2; e.pulseAt = G.time; say(e, 'totem_pulse', .55);
    const p = G.player; if (Math.hypot(p.x - e.x, p.y - e.y) < 5 && !G.over) { p.totemSlowT = 1.8; if (!(p._totMsg > G.time)) { p._totMsg = G.time + 6; setStatus('주술 토템의 맥박에 느려졌어요 · 토템을 부숴요', 1.6); } }
    for (const o of G.enemies) if (o !== e && alive(o) && isOgre(o) && o.dn !== 'ogretotem' && Math.hypot(o.x - e.x, o.y - e.y) < 6 && o.hp < o.maxHp) { const h = Math.round(o.maxHp * .035); o.hp = Math.min(o.maxHp, o.hp + h); addFloater(o.x, o.y, 2.6, '+' + h, rgb(120, 240, 160), false, o); pfx('life-steal', o.x, o.y, { r: .7, palette: SPIRIT_PAL, life: .5 }); }
  }
}
// 두머리 오우거 (정예): 몽둥이꾼의 기술에 땅 울림(세 번 내리쳐 퍼지는 고리 셋), 주술사 머리가 따로 속박 고리·해골 불꽃을 걸어요. 두 머리가 가끔 서로 다퉈요(빈틈)
function aiTwin(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  if (e.bickerT > 0) e.bickerT -= dt;
  e.headCd = (e.headCd == null ? 3 : e.headCd) - dt;
  if (e.headCd <= 0 && e.state === 'chase' && dist < 12 && !G.over) {   // 주술사 머리: 몸이 쫓는 동안 따로 주문
    e.headCd = 4.5 + Math.random() * 1.5; e.castK = Math.random() < .55 ? 'bind' : 'hex';
    if (e.castK === 'bind') DN.bindAt(p.x, p.y, 1.7, 1.2, e, { sec: 1.4 });
    else { const a = want, hx = e.x + Math.cos(a) * 1.4, hy = e.y + Math.sin(a) * 1.4; DN.shoot({ kind: 'hex', x: hx, y: hy, z: 2.6, dx: Math.cos(a), dy: Math.sin(a), v: 6, life: 3, lvl: e.lvl, mul: .55, turn: 1.4, sec: 6 }); say(e, 'hex_cast', .6); }
    e.castT = .6;
  }
  if (e.castT > 0) e.castT -= dt;
  if (e.state === 'chase') {
    e.cd -= dt;
    if (dist > 2.2) { step(e, want, 2.35 * spd * dt, .9); footfall(e, .4); }
    face(e, want, 2.8, dt);
    if (Math.random() < dt * .06 && !(e.bickerT > 0)) { e.bickerT = 1.4; e.state = 'bicker'; e.t = 1.4; say(e, 'twin_bicker', .7); return; }
    if (e.cd <= 0 && !G.over) {
      if (dist < 5 && Math.random() < .35) { e.state = 'poundW'; e.t = OA.poundW; say(e, 'og_roar', .6); }
      else if (dist < 2.6 && Math.random() < .5) { e.state = 'sweepW'; e.t = OA.sweepW; say(e, 'og_grunt', .6); }
      else if (dist < 3.8) { e.state = 'smashW'; e.t = OA.smashW; say(e, 'og_lift', .6); }
    }
  } else if (e.state === 'bicker') { if (e.t <= 0) { e.state = 'chase'; e.cd = .4; } }
  else if (e.state === 'poundW') { face(e, want, 3, dt); if (e.t <= 0) { e.state = 'pound'; e.t = OA.pound; e.pn = 0; } }
  else if (e.state === 'pound') {
    const n = Math.floor((OA.pound - e.t) / .5 + .3);
    if (n > e.pn && e.pn < 3) { e.pn++; const q = [e.x + Math.cos(e.yaw) * 1.3, e.y + Math.sin(e.yaw) * 1.3]; DN.ogreImpact(q[0], q[1], 1.2, e, 1.1, .85, { snd: 'pound' }); DN.wave(q[0], q[1], 5.2, .75, e, .85); }
    if (e.t <= 0) { e.state = 'smashR'; e.t = .6; }
  } else aiOgre(e, dt, dx, dy, dist, spd);
}
const aiO = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (!isOgre(e)) return aiO(e, dt, dx, dy, dist, spd);
  if (e.bloodT > 0) e.bloodT -= dt;
  if (e.dn === 'ogretotem') return aiTotem(e, dt);
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.dn === 'ogreshaman') return aiShaman(e, dt, dx, dy, dist, spd);
  if (e.dn === 'ogrethrow') return aiThrow(e, dt, dx, dy, dist, spd);
  if (e.dn === 'ogretwin') return aiTwin(e, dt, dx, dy, dist, spd);
  aiOgre(e, dt, dx, dy, dist, spd);
};
// 죽을 때: 오우거는 앞으로 쿵 쓰러지고, 토템은 부서지며 초록 연기, 주술사의 고리는 사라져요
const deO = DN.death;
DN.death = e => {
  if (!isOgre(e)) return deO(e);
  if (e.dn === 'ogretotem') { sound('totem_break', .7); pfx('dark-explosion', e.x, e.y, { r: .7, palette: SPIRIT_PAL, life: .5 }); for (let k = 0; k < 8; k++) { const a = Math.random() * TAU; G.sparks.push({ x: e.x, y: e.y, z: .8 + Math.random(), vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, vz: 2 + Math.random() * 2, t: 0, life: .6, color: [104, 74, 48], small: false }); } return; }
  say(e, 'og_die', e.type === 'elite' ? 1 : .8);
  if (e.dn === 'ogreshaman' && G.ogBinds) G.ogBinds = G.ogBinds.filter(b => b.by !== e);
  e.rock = false;
  later(.42, () => { const q = [e.x + Math.cos(e.yaw) * 1.1, e.y + Math.sin(e.yaw) * 1.1]; bossImpact(q[0], q[1], e.type === 'elite' ? .8 : .5, { snd: 'boss_slam', rocks: false, pfx: 'heavy-landing' }); });
};
const rstO = DN.restState;
DN.restState = e => e.dn === 'ogretotem' ? 'idle' : rstO ? rstO(e) : null;
const spO = DN.spawned;
DN.spawned = (e, type0) => { spO(e, type0); if (e.dn === 'ogretotem') { e.state = 'idle'; e.cd = 2; e.bornT = G.time; } if (isOgre(e)) { e.bob = e.bob || Math.random(); e.labelZ = { ogre: 3.4, ogrethrow: 3.3, ogreshaman: 3.8, ogretwin: 4.3, ogretotem: 3 }[e.dn]; } };

/* ---------- 매 프레임 그림: 예고·고리·사슬 ---------- */
const dwO = DN.drawWorld;
DN.drawWorld = () => {
  dwO();
  const tick = Math.floor(G.time * 12), p = G.player;
  for (const b of G.ogBinds || []) { const k = Math.min(1, b.t / b.T); if (!b.done) warnDisc(b.x, b.y, b.r * (1 - k * .08), k); if (!b.done) runeMark(b.x, b.y, b.r * (1 - k * .08), k, b.spin); else { const a = 1 - (b.t - b.T) / .4; if (a > 0) ring(b.x, b.y, b.r * (1 + (1 - a) * .3), 30, SPIRIT[2], true); } }
  for (const w of G.ogWaves || []) { const R = lerp(w.r0, w.r1, Math.min(1, w.t / w.T)); warnDisc(w.x, w.y, R + w.w * .6, 1, null, Math.max(0, R - w.w * .6)); ring(w.x, w.y, R, Math.max(16, R * 14 | 0), rgb(255, 214, 170), false); if (R > .7) ring(w.x, w.y, R - .22, Math.max(14, R * 12 | 0), HURT, true); }
  if (p && p.bindT > 0) {   // 영혼 사슬: 땅 네 군데에서 허리로 초록 사슬
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .4, g0 = [p.x + Math.cos(a) * .95, p.y + Math.sin(a) * .95, 0], h = [p.x + Math.cos(a) * .12, p.y + Math.sin(a) * .12, .95];
      for (let i = 0; i < 7; i++) { const u = i / 7, c = [lerp(g0[0], h[0], u), lerp(g0[1], h[1], u), lerp(g0[2], h[2], u) + Math.sin(u * Math.PI) * .12], q = project(...c); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + (i & 1), (q.sy | 0) + 1 - (i & 1)]], i & 1 ? SPIRIT[2] : SPIRIT[1]); }
      const q0 = project(...g0); drawDots([[q0.sx | 0, q0.sy | 0], [(q0.sx | 0) + 1, q0.sy | 0]], SPIRIT[3]); }
  }
  if (p && p.hexT > 0 && Math.floor(G.time * 4) % 2 === 0) { const q = project(p.x, p.y, 2.35), cx = q.sx | 0, cy = q.sy | 0, pts = []; SKULL_ROWS.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') pts.push([cx - 4 + i, cy - 4 + j]); }); drawDots(pts, rgb(190, 130, 255)); }
  for (const e of G.enemies) {
    if (!isOgre(e) || !alive(e)) continue;
    if ((e.dn === 'ogre' || e.dn === 'ogretwin') && e.state === 'smashW' && e.tx != null) { const k = 1 - e.t / OA.smashW; DN.areaMark(e.tx, e.ty, 1.45, k); lineMark(e.x, e.y, e.yaw, 3.6, .2, HURT, tick); }
    else if ((e.dn === 'ogre' || e.dn === 'ogretwin') && e.state === 'sweepW') sectorMark(e.x, e.y, e.yaw, 2.7, 3.1, 1 - e.t / OA.sweepW, .6);
    else if (e.dn === 'ogretwin' && e.state === 'poundW') { const q = [e.x + Math.cos(e.yaw) * 1.3, e.y + Math.sin(e.yaw) * 1.3]; DN.areaMark(q[0], q[1], 1.2, 1 - e.t / OA.poundW); for (let r = 2; r <= 5; r += 1.5) ring(q[0], q[1], r, 30, HURT, true); }
    else if (e.dn === 'ogrethrow' && e.state === 'shoveW') sectorMark(e.x, e.y, e.yaw, 1.6, 2.5, 1 - e.t / OA.shoveW, .5);
    else if (e.dn === 'ogreshaman' && e.state === 'pokeW') lineMark(e.x, e.y, e.yaw, 2.3, .12, HURT, tick);
    else if (e.dn === 'ogreshaman' && e.state === 'bloodW' && e.bTarget && alive(e.bTarget)) {   // 피의 의식: 주술사에서 덩치까지 붉은 줄
      const a = project(e.x, e.y, 2.2), b = project(e.bTarget.x, e.bTarget.y, 2.2), n = Math.max(18, Math.hypot(b.sx - a.sx, b.sy - a.sy) / 1.5 | 0), pts = [];
      for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(a.sx, b.sx, u) + Math.sin(u * 9 + G.time * 14) * 2, y = lerp(a.sy, b.sy, u) - Math.sin(u * Math.PI) * 10; pts.push([x | 0, y | 0]); }
      drawDots(pts, (tick & 1) ? rgb(255, 90, 70) : rgb(200, 40, 36));
    }
    if (e.dn === 'ogretotem' && e.pulseAt != null) { const k = (G.time - e.pulseAt) / .5; if (k < 1) { ring(e.x, e.y, 5 * EASE.outQuad(k), 44, SPIRIT[2], true); ring(e.x, e.y, 5 * EASE.outQuad(k) * .92, 40, SPIRIT[1], true); } }
  }
};

/* ---------- 무리 채우기 (populate 끝에서): 주술사 곁에 토템, 덩치들은 둘씩 ---------- */
const ppO = DN.populated;
DN.populated = Z => {
  if (!Z || MAP.den !== 'ogre') return ppO(Z);
  const R = Math.random, L = Math.min(LV_CAP, areaLevel(MAP.zone)), room = MAP.bossGate ? MAP.bossGate.room : null;
  const inRoom = (x, y) => room && Math.hypot(x - room.x, y - room.y) < room.r + 2;
  // 덩치들이 겹겹이 뭉치지 않게: 무리마다 서로 1.9칸 안에 붙은 오우거는 셋에 하나꼴로 빼요
  const keep = [];
  for (const e of G.enemies) {
    if (!(e.dn === 'ogre' || e.dn === 'ogrethrow' || e.dn === 'ogreshaman') || inRoom(e.x, e.y)) { keep.push(e); continue; }
    const crowd = keep.filter(o => o.dn && o.dn !== 'ogretotem' && Math.hypot(o.x - e.x, o.y - e.y) < 1.9).length;
    if (crowd && R() < .5) continue;
    keep.push(e);
  }
  G.enemies = keep;
  for (const e of G.enemies.slice()) {
    if (e.dn !== 'ogreshaman' || inRoom(e.x, e.y) || R() > .55) continue;
    for (let k = 0; k < 16; k++) { const a = R() * TAU, x = e.x + Math.cos(a) * 1.8, y = e.y + Math.sin(a) * 1.8; if (canStand(x, y, .5)) { const n0 = G.enemies.length; spawnEnemy('ogretotem', x, y, L); const tt = G.enemies[n0]; if (tt) { tt.state = 'idle'; tt.cd = 1 + R() * 2; tt.yaw = R() * TAU; e.myTotem = tt; } break; } }
  }
};
DN.aiOgre = aiOgre; DN.aiThrow = aiThrow; DN.aiShaman = aiShaman; DN.aiTwin = aiTwin; DN.ogStep = step; DN.ogFace = face; DN.ogSay = say; DN.SKULL_ROWS = SKULL_ROWS; DN.SPIRIT_RGB = SPIRIT;
})();

/* ======================================================================================================
   보스: 오우거 대족장 바르곤 — 거수 머리뼈 투구, 선돌 몽둥이, 왼팔에 감은 족장의 사슬, 등불 조각을 삼켜 빛나는 배.
   선돌 내리찍기 · 크게 휘두르기 · 세 번 발 구르기 · 움켜쥐어 들었다 내리치기 · 뛰어 덮치기 · 고기 뜯기(세게 때리면 목이 메어요)
   · 부하 부르기 · 대표기 '족장의 사슬'(걸리면 끌려가요) · 격노하면 주술 가면(초록 고리·저주) + 2페이즈 주술 고리 바닥
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, BONE = DN.OBONE, SPIRIT_PAL = DN.SPIRIT_PAL, HEX_PAL = DN.HEX_PAL, BLOOD_PAL = DN.BLOOD_PAL;
const CS = 1.75;   // 몸 배율
const BA = DN.BA = { smashW: .9, smash: .24, smashR: .9, sweepW: .72, sweep: .4, sweepR: .5, stompW: .62, stomp: 1.35, grabW: .62, grab: .3, hold: 1.15, slam: .32, grabMiss: .8,
  chainW: 1.0, chain: .7, reel: 1.6, cslamW: .3, cslam: .3, leapW: .6, leap: .8, feastGo: 4.5, feast: 4.4, choke: 1.7, roar: 1.0, callW: 1.4, maskW: 1.0, rec: .55 };
const CV = { skin: [148, 124, 100], skinD: [108, 88, 70], belly: [170, 146, 116], cloth: [96, 66, 44], cloth2: [70, 48, 34], eye: [255, 170, 60], hair: [36, 28, 22], fur: [92, 76, 60], furD: [62, 50, 40], paint: [176, 44, 36] };
const IRON = [70, 66, 66], IRON2 = [112, 106, 102];
const isChief = e => e && e.dn === 'ogrechief';
const bm = e => e.bloodT > 0 ? 1.25 : 1;
function bhit(e, mul, x, y, push) {   // 바르곤의 한 방 (보스 피해 ×2)
  const p = G.player; if (p.roll > 0 || G.over || p.iframe > 0) return false;
  const was = G.atkE; G.atkE = e; hurtPlayer(hitDamage(e.lvl) * 2 * mul * bm(e), x, y, e.lvl, true, 'boss'); G.atkE = was;
  if (push && !(p.steadyT > 0)) { const a = Math.atan2(p.y - y, p.x - x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
  return true;
}
const fw = (e, f, s = 0) => [e.x + Math.cos(e.yaw) * f - Math.sin(e.yaw) * s, e.y + Math.sin(e.yaw) * f + Math.cos(e.yaw) * s];
function feastSpot(e) {
  const P = DN.ogrePlan && DN.ogrePlan();
  if (!P || !P.fire) return null;
  const c = P.room, a = Math.atan2(c.y - P.fire.y, c.x - P.fire.x), d = P.fire.r + e.r + .5;
  return { x: P.fire.x + Math.cos(a) * d, y: P.fire.y + Math.sin(a) * d, face: a + Math.PI, fire: P.fire };
}
function tryStand(x, y, e) { if (canStand(x, y, .9)) return [x, y]; for (let k = 1; k <= 6; k++) { const u = 1 - k / 7, qx = lerp(e.x, x, u), qy = lerp(e.y, y, u); if (canStand(qx, qy, .9)) return [qx, qy]; } return [e.x, e.y]; }

/* ---------- 움직임 ---------- */
DN.aiChief = (e, dt, dx, dy, dist, spd) => {
  const p = G.player, rg = !!e.raged, want = Math.atan2(dy, dx), st = e.state;
  if (e.bloodT > 0) e.bloodT -= dt;
  for (const k of ['grabCd', 'leapCd', 'maskCd', 'stompCd']) if (e[k] > 0) e[k] -= dt;
  const face = r => { e.yaw += clamp(angDiff(want, e.yaw), -r * dt, r * dt); };
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .5; } return; }
  if (st === 'chase') {
    e.cd -= dt;
    const hpF = e.hp / e.maxHp, fn = e.feastN || 0;
    if ((fn === 0 && hpF < .65) || (fn === 1 && hpF < .3)) { e.feastN = fn + 1; e.state = 'feastGo'; e.t = BA.feastGo; e.spot = feastSpot(e); bossVoice(e, 'grunt'); sound('og_huff', .8); setStatus('바르곤이 배고파해요! 모닥불로 가서 고기를 뜯을 거예요', 2.2); return; }
    if (!e.called && hpF < .45) { e.called = true; e.state = 'callW'; e.t = BA.callW; bossVoice(e, 'roar', 1); return; }
    if (dist > 3) { const v = (rg ? 2.6 : 2.15) * spd * bm(e) * dt; e.x += Math.cos(e.yaw) * v; e.y += Math.sin(e.yaw) * v; e.stride = (e.stride || 0) + v * 2.2;
      const s = Math.sin(e.stride || 0), was = e._ff; e._ff = s > 0; if (was != null && was !== e._ff) { sound('og_step', .45); if (dist < 9) fsQuake('v', 1.2, .18, 18); } }
    face(2.4);
    if (e.cd > 0 || G.over) return;
    const m = (e.moves = (e.moves || 0) + 1);
    if (dist > 8 && !(e.leapCd > 0)) { e.state = 'leapW'; e.t = BA.leapW; e.leapCd = 7; bossVoice(e, 'grunt'); }
    else if (rg && !(e.maskCd > 0) && m % 3 === 0) { e.state = 'maskW'; e.t = BA.maskW; e.maskCd = 6; sound('sh_chant', .8); }
    else if (dist < 3.6) {
      if (!(e.stompCd > 0) && m % 4 === 2) { e.state = 'stompW'; e.t = BA.stompW; e.stompCd = 6; bossVoice(e, 'grunt'); }
      else if (m % 2) { e.state = 'smashW'; e.t = BA.smashW; bossVoice(e, 'grunt'); sound('og_lift', .9); }
      else { e.state = 'sweepW'; e.t = BA.sweepW; bossVoice(e, 'grunt'); }
    } else if (dist < 5.8) {
      if (!(e.grabCd > 0)) { e.state = 'grabW'; e.t = BA.grabW; e.grabCd = 5; bossVoice(e, 'grunt'); }
      else if (!(e.stompCd > 0)) { e.state = 'stompW'; e.t = BA.stompW; e.stompCd = 6; bossVoice(e, 'grunt'); }
      else e.cd = .2;
    } else e.cd = .2;
  }
  // 선돌 내리찍기: 머리 위로 들었다 앞 땅을 찍어 갈라요 (몽둥이가 박혀 잠깐 빈틈)
  else if (st === 'smashW') { if (e.t > BA.smashW * .3) face(2.2); const q = fw(e, 3.5); e.tx = q[0]; e.ty = q[1]; if (e.t <= 0) { e.state = 'smash'; e.t = BA.smash; e.hitDone = false; sound('og_swing', 1); } }
  else if (st === 'smash') {
    if (!e.hitDone && e.t < BA.smash * .4) { e.hitDone = true;
      bossImpact(e.tx, e.ty, 1.7, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'ground-slam' }); cleaveLine(e.x, e.y, e.yaw, 6.5, .5);
      if (Math.hypot(p.x - e.tx, p.y - e.ty) < 2.1) bhit(e, 1.75, e.tx, e.ty, 9);
      else { const lf = (p.x - e.x) * Math.cos(e.yaw) + (p.y - e.y) * Math.sin(e.yaw), ls = -(p.x - e.x) * Math.sin(e.yaw) + (p.y - e.y) * Math.cos(e.yaw); if (lf > 3 && lf < 7 && Math.abs(ls) < .6) bhit(e, 1.1, p.x, p.y, 5); }
      if (rg) for (let k = 0; k < 3; k++) later(.12 + k * .12, () => { const q = fw(e, 4.6 + k * 1.3); pfx('earth-spike', q[0], q[1], { r: .9, life: .6 }); if (Math.hypot(p.x - q[0], p.y - q[1]) < 1 && p.roll <= 0) bhit(e, .9, q[0], q[1], 6); });
    }
    if (e.t <= 0) { e.state = 'smashR'; e.t = BA.smashR; }
  } else if (st === 'smashR') { if (e.t < BA.smashR * .3 && !e.pulled) { e.pulled = true; sound('rock_rip', .7); rocks(e.tx, e.ty, 4, { spread: TAU, v: 2, vz: 3 }); } if (e.t <= 0) { e.pulled = false; e.state = 'chase'; e.cd = rg ? .55 : .9; } }
  // 크게 휘두르기: 몸을 비틀었다 230° 쓸어요
  else if (st === 'sweepW') { face(3); if (e.t <= 0) { e.state = 'sweep'; e.t = BA.sweep; e.hitPlayer = false; sound('og_swing', 1.1); sound('boss_whirl', .5); } }
  else if (st === 'sweep') {
    const k = 1 - e.t / BA.sweep, sw = lerp(2.0, -2.0, EASE.inOutQuad(clamp(k, 0, 1))), ang = Math.abs(angDiff(want, e.yaw));
    if (!e.hitPlayer && dist < 4.5 && ang < 2.0 && Math.abs(angDiff(want, e.yaw + sw)) < .5) { e.hitPlayer = true; if (bhit(e, 1.5, e.x, e.y, 13)) { sound('og_hit', 1); fsKick(want, 4); pfx('blunt-hit', p.x, p.y, { r: .9, life: .3 }); } }
    if (Math.random() < dt * 40) { const q = fw(e, Math.cos(sw) * 4, Math.sin(sw) * 4); G.sparks.push({ x: q[0], y: q[1], z: .2, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 2, t: 0, life: .35, color: [150, 130, 104], small: true }); }
    if (e.t <= 0) { e.state = 'sweepR'; e.t = BA.sweepR; }
  } else if (st === 'sweepR') { if (e.t <= 0) { e.state = 'chase'; e.cd = rg ? .5 : .85; } }
  // 세 번 발 구르기: 땅 울림 고리가 셋 퍼져요 (구르기로 넘어요)
  else if (st === 'stompW') { face(2); if (e.t <= 0) { e.state = 'stomp'; e.t = BA.stomp; e.sn = 0; } }
  else if (st === 'stomp') {
    const n = Math.floor((BA.stomp - e.t) / .45);
    if (n >= e.sn && e.sn < 3) { e.sn++; const q = fw(e, .6, e.sn & 1 ? .7 : -.7); bossImpact(q[0], q[1], 1.3, { snd: 'pound', rocks: true, pfx: 'heavy-landing' }); DN.wave(e.x, e.y, rg ? 7.5 : 6.5, .8, e, 1.7 * bm(e), { r0: 1.4, w: .55, push: 8 }); }
    if (e.t <= 0) { e.state = 'rec'; e.t = BA.rec; }
  }
  // 움켜쥐기: 왼손을 뒤로 뺐다 덥석 — 걸리면 들어 올렸다 땅에 내리쳐요
  else if (st === 'grabW') { face(3.2); if (e.t <= 0) { e.state = 'grab'; e.t = BA.grab; e.caught = false; sound('chief_grab', 1); e.gx = e.x; e.gy = e.y; } }
  else if (st === 'grab') {
    const k = 1 - e.t / BA.grab, q = tryStand(e.gx + Math.cos(e.yaw) * 1.4 * k, e.gy + Math.sin(e.yaw) * 1.4 * k, e); e.x = q[0]; e.y = q[1];
    const h = fw(e, 2.6, -.4);
    if (!e.caught && p.roll <= 0 && !(p.iframe > 0) && !G.over && !p.leap && Math.hypot(p.x - h[0], p.y - h[1]) < 1.45) {
      e.caught = true; e.state = 'hold'; e.t = BA.hold; e.holdZ = 0; p.holdBy = e; e.px0 = p.x; e.py0 = p.y; p.recallOn && cancelRecall('붙잡혀서 귀환이 끊겼어요');
      sound('chief_grab', .8); bossVoice(e, 'roar', .9); padRumble(.7, .5, 300); setStatus('바르곤에게 붙잡혔어요!', 1.4);
      if (p.atk > 0) { p.atk = 0; } p.roll = 0;
      return;
    }
    if (e.t <= 0) { e.state = 'grabMiss'; e.t = BA.grabMiss; dustRing(h[0], h[1], 6, .5); }
  } else if (st === 'hold') {
    e.holdZ = lerp(e.holdZ || 0, 2.4, 1 - Math.exp(-dt * 7));
    if (Math.random() < dt * 3) sound('og_huff', .5);
    if (e.t <= 0) { e.state = 'slam'; e.t = BA.slam; e.hitDone = false; sound('sk_whoosh', .9); }
  } else if (st === 'slam') {
    e.holdZ = Math.max(0, 2.4 * (e.t / BA.slam) ** 2);
    if (!e.hitDone && e.t <= .02) {
      e.hitDone = true; const h = fw(e, 2.4, -.3);
      p.heldZ = 0; p.holdBy = null; p.iframe = 0; p.lockT = 0;
      if (!canStand(h[0], h[1], .3)) { const q = fw(e, e.r + .7); p.x = canStand(q[0], q[1], .3) ? q[0] : e.px0; p.y = canStand(q[0], q[1], .3) ? q[1] : e.py0; } else { p.x = h[0]; p.y = h[1]; }
      bossImpact(p.x, p.y, 2.0, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'ground-slam' });
      bhit(e, 2.3, e.x, e.y, 10); fsFocus(p.x, p.y, 1.2, { life: .3, n: 24, al: .5 });
      p.iframe = Math.max(p.iframe, .6);
    }
    if (e.t <= 0) { e.state = 'rec'; e.t = BA.rec + .3; }
  } else if (st === 'grabMiss') { if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
  // 대표기 족장의 사슬: 머리 위로 갈고리를 돌리다 던져요 — 걸리면 끌려가 내리찍혀요
  else if (st === 'chainW') {
    if (e.t > .35) { face(4); e.ca = e.yaw; } else e.yaw = e.ca;
    if ((e.rattle = (e.rattle || 0) - dt) <= 0) { e.rattle = .25; sound('chain_reel', .5); }
    if (e.t <= 0) { e.state = 'chain'; e.t = BA.chain; e.hk = { d: 1.5, out: true }; sound('chain_throw', 1); fsKick(e.ca + Math.PI, 2); }
  } else if (st === 'chain') {
    const H = e.hk; e.yaw = e.ca;
    if (H.out) { H.d += 26 * dt; const hx = e.x + Math.cos(e.ca) * H.d, hy = e.y + Math.sin(e.ca) * H.d;
      if (p.roll <= 0 && !(p.iframe > 0) && !G.over && !p.leap && Math.hypot(p.x - hx, p.y - hy) < .85) {
        bhit(e, .6, hx, hy, 0); p.iframe = 0; e.state = 'reel'; e.t = BA.reel; p.pull = .3; p.puller = e; p.goto = null; p.roll = 0;
        sound('chain_hook', 1); pfx('blunt-hit', p.x, p.y, { r: .7, life: .3 }); padRumble(.6, .5, 250); setStatus('족장의 사슬에 걸렸어요! 끌려가요', 1.4); bossVoice(e, 'roar', .8); return; }
      if (H.d > 12.5 || airBlocked(hx, hy) > .4) { H.out = false; sound('chain_hook', .5); dustRing(hx, hy, 4, .3); } }
    else { H.d -= 30 * dt; if (H.d <= 1.5) { e.state = 'rec'; e.t = BA.rec; e.hk = null; } }
  } else if (st === 'reel') {
    e.yaw = e.ca; p.pull = Math.max(p.pull || 0, .15); p.puller = e;
    if ((e.rattle = (e.rattle || 0) - dt) <= 0) { e.rattle = .22; sound('chain_reel', .7); }
    if (Math.random() < dt * 30) G.sparks.push({ x: p.x, y: p.y, z: .05, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1.5, t: 0, life: .3, color: [140, 120, 96], small: true });
    if (dist < e.r + 1.25 || e.t <= 0) { e.state = 'cslamW'; e.t = BA.cslamW; p.pull = 0; p.puller = null; e.hk = null; sound('og_lift', .9); }
  } else if (st === 'cslamW') { face(5); const q = fw(e, 2.6); e.tx = q[0]; e.ty = q[1]; if (e.t <= 0) { e.state = 'cslam'; e.t = BA.cslam; e.hitDone = false; } }
  else if (st === 'cslam') {
    if (!e.hitDone && e.t < BA.cslam * .5) { e.hitDone = true; bossImpact(e.tx, e.ty, 1.9, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'ground-slam' }); if (Math.hypot(p.x - e.tx, p.y - e.ty) < 2.2) bhit(e, 1.9, e.tx, e.ty, 10); }
    if (e.t <= 0) { e.state = 'smashR'; e.t = BA.smashR * .8; }
  }
  // 뛰어 덮치기: 웅크렸다 멀리 뛰어 내 자리로 떨어져요
  else if (st === 'leapW') { face(4); if (e.t <= 0) { const q = tryStand(p.x, p.y, e); e.state = 'leap'; e.t = BA.leap; e.l0 = [e.x, e.y]; e.l1 = q; e.jz = 0; sound('sk_whoosh', 1); dustRing(e.x, e.y, 10, 1); bossImpact(e.x, e.y, .7, { snd: 'boss_slam', rocks: false, pfx: 'dirt-explosion' }); } }
  else if (st === 'leap') {
    const u = clamp(1 - e.t / BA.leap, 0, 1); e.x = lerp(e.l0[0], e.l1[0], u); e.y = lerp(e.l0[1], e.l1[1], u); e.jz = Math.sin(u * Math.PI) * 4.2;
    if (e.t <= 0) { e.jz = 0; e.state = 'rec'; e.t = 1.0; bossImpact(e.x, e.y, 2.1, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'heavy-landing' }); DN.wave(e.x, e.y, 5, .55, e, 1.3 * bm(e), { r0: 2.2, w: .5 }); if (dist < 3) bhit(e, 1.8, e.x, e.y, 11); fsFocus(e.x, e.y, 1.6, { life: .3, n: 24, al: .5 }); }
  }
  // 고기 뜯기: 모닥불 꼬치에서 고기를 뜯어 먹으며 나아요. 이때 세게(최대 체력 7%) 때리면 목이 메어 한참 쓰러져요
  else if (st === 'feastGo') {
    const S = e.spot;
    if (!S) { e.state = 'feast'; e.t = BA.feast; e.chanDmg = 0; e.chanHp = e.hp; e.healT = 0; e.chompT = 0; setStatus('바르곤이 고기를 뜯어요! 지금 세게 때리면 목이 메어요', 2.4); return; }
    const ddx = S.x - e.x, ddy = S.y - e.y, d = Math.hypot(ddx, ddy), a = Math.atan2(ddy, ddx);
    e.yaw += clamp(angDiff(a, e.yaw), -5 * dt, 5 * dt);
    if (d > .3) { const v = Math.min(d, 3.4 * spd * dt); e.x += ddx / d * v; e.y += ddy / d * v; e.stride = (e.stride || 0) + v * 2.2; const s = Math.sin(e.stride), was = e._ff; e._ff = s > 0; if (was != null && was !== e._ff) sound('og_step', .5); }
    if (d <= .3 || e.t <= 0) { e.state = 'feast'; e.t = BA.feast; e.yaw = S.face; e.chanDmg = 0; e.chanHp = e.hp; e.healT = 0; e.chompT = 0; setStatus('바르곤이 고기를 뜯어요! 지금 세게 때리면 목이 메어요', 2.4); }
  } else if (st === 'feast') {
    if (e.spot) e.yaw = e.spot.face;
    if ((e.chompT -= dt) <= 0) { e.chompT = .55; sound('feast_chomp', .85); const m = fw(e, 1.4); for (let k = 0; k < 4; k++) G.sparks.push({ x: m[0], y: m[1], z: 3.6, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1 + Math.random() * 2, t: 0, life: .5, color: k & 1 ? [150, 60, 44] : [210, 170, 120], small: true }); }
    if ((e.healT -= dt) <= 0) { e.healT = .5; const h = Math.round(e.maxHp * .011); e.hp = Math.min(e.maxHp, e.hp + h); addFloater(e.x, e.y, 4.4, '+' + h, rgb(255, 170, 90), false, e); }
    if ((e.chanDmg || 0) > e.maxHp * .07) {
      e.state = 'choke'; e.t = BA.choke; e.chanHp = null; sound('feast_choke', 1.1); bossVoice(e, 'grunt', 1); setStatus('바르곤이 고기에 목이 메었어요! 지금이에요', 2.2);
      fsFocus(e.x, e.y, 1.4, { life: .3, n: 22, al: .45 }); e.flash = .2; return;
    }
    if (e.t <= 0) { e.state = 'roar'; e.t = BA.roar; e.chanHp = null; e.bloodT = 8; bossVoice(e, 'roar', 1.1); pfx('mana-burst', e.x, e.y, { r: 2.2, palette: BLOOD_PAL, life: .7, light: .6 }); setStatus('배부른 바르곤이 기운이 넘쳐요! (8초 동안 더 세게)', 2); fsQuake('v', 4, .5, 10); }
  } else if (st === 'choke') {
    if (Math.random() < dt * 6) { const m = fw(e, 1.2); G.sparks.push({ x: m[0], y: m[1], z: 3.5, vx: Math.cos(e.yaw) * 2, vy: Math.sin(e.yaw) * 2, vz: .5, t: 0, life: .4, color: [200, 160, 120], small: true }); }
    if (e.t <= 0) { e.state = 'groggy'; e.t = 3.6; e.gauge = 100; bossImpact(e.x, e.y, 1.3, { snd: 'boss_slam', rocks: false, pfx: 'heavy-landing' }); }
  } else if (st === 'roar') { if (e.t > BA.roar * .5) G.shake = Math.max(G.shake, .12); if (e.t <= 0) { e.state = 'chase'; e.cd = .6; } }
  // 부하 부르기: 가슴을 두드리며 울부짖으면 굴 벽 위에서 오우거 둘이 뛰어내려요
  else if (st === 'callW') {
    if ((e.beat = (e.beat || 0) - dt) <= 0) { e.beat = .28; sound('war_drum', .8); fsQuake('v', 2, .2, 14); }
    if (e.t <= 0) {
      const P = DN.ogrePlan && DN.ogrePlan(), c = P ? P.room : { x: e.x, y: e.y, r: 10 };
      for (let k = 0; k < 2; k++) {
        let q = null; for (let n = 0; n < 16 && !q; n++) { const a = Math.atan2(p.y - c.y, p.x - c.x) + (k ? 1 : -1) * (.6 + Math.random() * .8), d = c.r - 2.5 - Math.random() * 2, x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d; if (canStand(x, y, .9)) q = [x, y]; }
        if (!q) continue;
        const n0 = G.enemies.length; spawnEnemy(k ? 'ogrethrow' : 'ogre', q[0], q[1], e.lvl - 2); const s = G.enemies[n0]; if (!s) continue;
        Object.assign(s, { awake: true, state: 'roar', t: .8, roared: true, noLoot: true, xpK: .35, cd: 1, yaw: Math.atan2(p.y - q[1], p.x - q[0]) });
        later(.05 + k * .2, () => { bossImpact(q[0], q[1], .9, { snd: 'boss_slam', rocks: true, pfx: 'heavy-landing' }); });
      }
      setStatus('오우거들이 굴 벽 위에서 뛰어내려요!', 2); e.state = 'rec'; e.t = .6;
    }
  }
  // 주술 가면 (격노 뒤): 왼손에 초록 불 — 내 자리에 속박 고리 + 해골 불꽃 셋
  else if (st === 'maskW') {
    face(3); if (Math.random() < dt * 8) sound('sh_rattle', .4);
    if (e.t <= 0) { DN.bindAt(p.x, p.y, 2.1, 1.05, e, { mul: 1.4, sec: 1.4 });
      for (let k = -1; k <= 1; k++) { const a = e.yaw + k * .45, h = fw(e, 1.6, -.6); DN.shoot({ kind: 'hex', x: h[0], y: h[1], z: 3.2, dx: Math.cos(a), dy: Math.sin(a), v: 6.5, life: 3, lvl: e.lvl, mul: 1.1, turn: 1.3, sec: 6, src: 'boss' }); }
      sound('hex_cast', 1); e.state = 'rec'; e.t = .5; }
  } else if (st === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = rg ? .6 : 1; } }
};
const aiP = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => isChief(e) ? DN.aiChief(e, dt, dx, dy, dist, spd) : aiP(e, dt, dx, dy, dist, spd);
// 대표기 '족장의 사슬' (다른 동작 중이면 조금 뒤에 다시)
const sgP = DN.sig;
DN.sig = (e, id, a) => {
  if (id !== 'ogrechief') return sgP(e, id, a);
  if (!(e.state === 'chase' || e.state === 'rec')) { e.sigCd = .5; return false; }
  e.state = 'chainW'; e.t = BA.chainW; e.ca = a; e.hk = null; return true;
};
// 붙잡힌 동안: 손에 매달려 들림 · 2페이즈 주술 고리 위에 오래 서 있으면 사슬에 묶임
DN.chiefTick = dt => {
  const p = G.player; if (!p) return;
  const e = p.holdBy;
  if (e && alive(e) && (e.state === 'hold' || e.state === 'slam') && !(e.stun > 0)) {
    const h = fw(e, 2.4, -.3); p.x = h[0]; p.y = h[1]; p.heldZ = Math.max(.01, e.holdZ || 0); p.lockT = Math.max(p.lockT || 0, .08); p.iframe = Math.max(p.iframe, .08); p.vx = p.vy = 0; p.roll = 0; p.pull = 0;
  } else if (e) { p.heldZ = 0; p.holdBy = null; if (!canStand(p.x, p.y, .3)) { p.x = e.px0; p.y = e.py0; } }
  if (typeof PHASE !== 'undefined' && PHASE && PHASE.kind === 'rune' && PHASE.st === 'done' && !G.over) {
    const z = hazardAt(p.x, p.y, 'rune'), inR = z && z.w > .1 && !(p.bindT > 0);
    if (inR) { p.runeT = (p.runeT || 0) + dt; if (!(p._runeMsg > G.time)) { p._runeMsg = G.time + 8; setStatus('주술 고리 안이에요! 오래 서 있으면 묶여요', 1.6); }
      if (p.runeT > 1.2) { p.runeT = -1.2; DN.bindPlayer(1.3); const was = G.atkE; G.atkE = null; hurtPlayer(hitDamage(p.lvl || 30) * .6, p.x, p.y, p.lvl || 30, false, 'boss'); G.atkE = was; DN.runePop(p.x, p.y, 1.2); } }
    else p.runeT = Math.max(Math.min(p.runeT || 0, 0), (p.runeT || 0) - dt * 2);
  } else p.runeT = 0;
};

/* ---------- 자세 ---------- */
function chiefPose(e, t, B) {
  const st = e.state, u = k => clamp(1 - e.t / k, 0, 1);
  const base = { R: [.4, 1.05, 1.0], L: [.4, -.95, .85], cd: [.5, .28, -.6], lean: .18, crouch: .04, head: 0, jaw: .15, kneel: 0, wide: .06, tw: 0, look: 0, liftR: 0, liftL: 0, snap: 8 };
  if (st === 'dead') { const k = EASE.inQuad(clamp(1 - e.t / .35, 0, 1)); return { ...base, R: [1.1, .9, .3], L: [1.1, -.8, .3], cd: [.3, .9, -.1], lean: lerp(.3, 1.45, k), crouch: lerp(.1, .6, k), head: .35, jaw: .7, snap: 6 }; }
  if (st === 'groggy') return { ...base, R: [.95, .85, .2], L: [.9, -.8, .2], cd: [.4, .9, -.2], lean: .6, crouch: .45, head: .4, jaw: .6, kneel: 1, snap: 6 };
  if (st === 'choke') { const sh = Math.sin(t * 16) * .06; return { ...base, R: [.62 + sh, .28, 2.05], L: [.62 - sh, -.28, 2.05], cd: [.2, .9, -.6], lean: -.15 + sh, head: -.55, jaw: 1, snap: 14 }; }
  if (st === 'roar') { const k = Math.sin(u(BA.roar) * Math.PI); return { ...base, R: [.3, 1.3, 1.6 + k], L: [.3, -1.3, 1.6 + k], cd: [-.3, .3, .9], lean: -.15 * k, head: -.5 * k, jaw: 1, snap: 7 }; }
  if (st === 'callW') { const b = Math.sin(t * 22) > 0; return { ...base, R: b ? [.62, .32, 1.95] : [.4, .75, 2.2], L: b ? [.4, -.75, 2.2] : [.62, -.32, 1.95], cd: [-.4, .4, .8], lean: -.12, head: -.45, jaw: 1, snap: 22 }; }
  if (st === 'smashW') { const k = EASE.outQuad(u(BA.smashW)); return { ...base, R: [lerp(.42, -.1, k), lerp(.98, .3, k), lerp(1.55, 3.15, k)], L: [lerp(.4, -.05, k), lerp(-.95, -.15, k), lerp(.85, 3.05, k)], cd: [lerp(-.55, -.75, k), .05, lerp(.8, .6, k)], lean: lerp(.18, -.22, k), head: -.25 * k, jaw: .3 + .6 * k, snap: 9 }; }
  if (st === 'smash' || st === 'cslam') return { ...base, R: [1.3, .24, .55], L: [1.22, -.02, .62], cd: [.92, 0, -.38], lean: .66, crouch: .3, head: .1, jaw: 1, snap: 40 };
  if (st === 'smashR') return { ...base, R: [1.25, .26, .5], L: [1.15, -.05, .6], cd: [.92, 0, -.38], lean: .55, crouch: .25, head: -.05, jaw: .5, snap: 8 };
  if (st === 'cslamW') return { ...base, R: [-.1, .3, 3.1], L: [-.05, -.2, 3.0], cd: [-.75, .05, .6], lean: -.2, jaw: .8, snap: 18 };
  if (st === 'sweepW') { const k = EASE.outQuad(u(BA.sweepW)); return { ...base, R: [lerp(.42, -.5, k), lerp(.98, 1.3, k), lerp(1.55, 1.5, k)], L: [.6, -.7, 1.5], cd: [-.7, .7, .1], lean: .1, tw: -.7 * k, head: -.1, jaw: .5, snap: 9 }; }
  if (st === 'sweep') { const k = EASE.inOutQuad(u(BA.sweep)), ph = lerp(2.0, -2.0, k); return { ...base, R: [Math.cos(ph) * 1.4, Math.sin(ph) * 1.4, 1.35], L: [.6, -.7, 1.5], cd: [Math.cos(ph), Math.sin(ph), -.05], lean: .28, tw: lerp(-.7, .9, k), jaw: 1, snap: 30 }; }
  if (st === 'sweepR') return { ...base, R: [.9, -1.1, 1.1], L: [.5, -.8, 1.3], cd: [.6, -.8, -.1], lean: .3, tw: .8, jaw: .5, snap: 8 };
  if (st === 'stompW') { const k = EASE.outQuad(u(BA.stompW)); return { ...base, R: [.2, 1.3, 1.9], L: [.3, -1.3, 1.9], lean: -.12 * k, liftR: .55 * k, jaw: .7, snap: 9 }; }
  if (st === 'stomp') { const ph = ((BA.stomp - e.t) / .45) % 1, n = Math.floor((BA.stomp - e.t) / .45), up = ph > .45 ? (ph - .45) / .55 : 0, sideR = n % 2 === 1; return { ...base, R: [.2, 1.3, 1.9], L: [.3, -1.3, 1.9], lean: ph < .3 ? .2 : -.08, crouch: ph < .25 ? .18 : 0, liftR: sideR ? up * .55 : 0, liftL: sideR ? 0 : up * .55, jaw: 1, snap: ph < .25 ? 30 : 12 }; }
  if (st === 'grabW') return { ...base, L: [-.4, -1.05, 1.95], R: [.3, 1.05, 1.7], lean: -.1, tw: .5, jaw: .6, snap: 10 };
  if (st === 'grab') return { ...base, L: [1.85, -.25, 1.2], lean: .5, tw: -.4, crouch: .15, jaw: 1, snap: 34 };
  if (st === 'grabMiss') return { ...base, L: [1.6, -.3, .4], lean: .7, crouch: .3, tw: -.3, jaw: .4, snap: 8 };
  if (st === 'hold') { const hz = e.holdZ || 0; return { ...base, L: [1.3, -.18, (hz + 1.05) / CS], R: [.2, 1.1, 1.9], lean: -.12, tw: -.2, head: -.3, look: -.2, jaw: .8 + .2 * Math.sin(t * 9), snap: 12 }; }
  if (st === 'slam') { const hz = e.holdZ || 0; return { ...base, L: [1.35, -.18, Math.max(.3, (hz + 1.05) / CS)], R: [.3, 1.1, 1.6], lean: .5 * (1 - hz / 2.4), crouch: .25 * (1 - hz / 2.4), tw: -.2, jaw: 1, snap: 40 }; }
  if (st === 'chainW') { const a = t * 15; return { ...base, L: [.25 + Math.cos(a) * .35, -.45 + Math.sin(a) * .35, 3.05], lean: -.08, tw: .25, head: -.15, jaw: .5, snap: 30 }; }
  if (st === 'chain') return { ...base, L: [1.4, -.32, 2.0], lean: .35, tw: -.4, jaw: 1, snap: 30 };
  if (st === 'reel') { const k = Math.sin(t * 10) * .12; return { ...base, L: [-.25 + k, -.85, 1.6], R: [.3, 1.0, 1.7], lean: -.25, tw: .55, crouch: .12, jaw: .9, snap: 14 }; }
  if (st === 'leapW') { const k = u(BA.leapW); return { ...base, R: [-.3, .9, 1.4], L: [-.3, -.9, 1.4], lean: .5 * k, crouch: .45 * k, jaw: .6, snap: 10 }; }
  if (st === 'leap') return { ...base, R: [-.1, .3, 3.1], L: [-.05, -.25, 3.0], cd: [-.7, .05, .65], lean: -.15, crouch: -.05, liftR: .3, liftL: .3, jaw: 1, snap: 10 };
  if (st === 'feast') { const c = Math.sin(t * 11.4); return { ...base, R: [.52, .22, 2.02 + c * .05], L: [.58, -.35, 1.42], lean: .08, crouch: .1, head: .1 + c * .08, jaw: .25 + .75 * (c > 0 ? 1 : 0), wide: .2, snap: 12 }; }
  if (st === 'maskW') { const sh = Math.sin(t * 30) * .06; return { ...base, L: [.95 + sh, -.45, 2.45], lean: -.06, head: -.25, jaw: .8, snap: 10 }; }
  return base;
}

/* ---------- 그리기 ---------- */
function drawChief(e) {
  const B = bossMotion(e), t = B.t, st = e.state, fl = e.flash > 0 && st !== 'dead', rg = !!e.raged;
  const S0 = bossEase(e, chiefPose(e, t, B), B.dt), moving = (st === 'chase' || st === 'feastGo') && B.mv > .08;
  const warn = /W$/.test(st || '') && st !== 'maskW' && Math.floor(t * 14) % 2 === 1;
  const G3 = DN.ogreRig(e, CV, S0, B, { S: CS, fl, warn, blood: e.bloodT > 0, moving, fat: .3, heads: 1, z: e.jz || 0, noNeck: true, open: [st === 'grab' || st === 'grabW' || st === 'hold' || st === 'slam' || st === 'grabMiss' || st === 'maskW', st === 'callW'],
    eyes: rg ? [[150, 255, 190]] : null });
  const { R3, ball, tube, C, M, arm, heads, Bp, L, add } = G3, lit = !fl && st !== 'dead', hd = heads[0];
  // 등불 조각을 삼킨 배: 살갗 아래로 빛이 비치고 핏줄 같은 빛 줄
  { const bc = Bp(.28 + .036 + .58 * .9, 0, 1.34), q = partProj(bc, 0), pul = .7 + .3 * Math.sin(t * 3.1);
    if (lit) { sphere(bc[0], bc[1], bc[2], .2 * CS * pul, [255, 220, 140], 'glow'); sphere(bc[0], bc[1], bc[2] + .02, .1 * CS, [255, 250, 220], 'glow');
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3, r = (9 + (k & 1) * 4) * pul; zLine({ sx: q.sx, sy: q.sy, d: q.d - 2 }, { sx: q.sx + Math.cos(a) * r, sy: q.sy + Math.sin(a) * r * .8, d: q.d - 2 }, rgb(255, 200, 110), 1, 0); } } }
  // 전투 칠: 가슴과 팔에 붉은 줄
  if (lit) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const a = partProj(Bp(.6, sd * (.12 + k * .12), 2.05 - k * .02), 0), b = partProj(Bp(.55, sd * (.16 + k * .12), 1.78 - k * .03), 0); zLine({ ...a, d: a.d - 3 }, { ...b, d: b.d - 3 }, rgb(...CV.paint), 1, 0); }
  // 털가죽 망토: 어깨 위 커다란 털 뭉치와 등 뒤로 늘어진 가죽
  const fur = C(CV.fur), furD = C(CV.furD);
  for (const sd of [-1, 1]) { ball(Bp(-.1, sd * .7, 2.26), .4, fur, 'moss'); for (let n = 0; n < 4; n++) tube(Bp(-.1 + (n - 1.5) * .14, sd * (.8 + Math.abs(n - 1.5) * .04), 2.1), Bp(-.12 + (n - 1.5) * .17, sd * .92, 1.72 - (n & 1) * .1), .15, .05, n & 1 ? fur : furD, 'moss'); }
  for (let n = 0; n < 9; n++) { const q = (n - 4) * .2, w = Math.sin(t * 1.4 + n) * .03; tube(Bp(-.38, q * .9, 2.3), Bp(-.62 - Math.abs(q) * .12 + w, q * 1.15, .62 + (n & 1) * .14), .24, .12, n & 1 ? furD : fur, 'moss'); }
  ball(Bp(-.36, 0, 2.36), .44, furD, 'moss');
  // 거수 머리뼈 투구: 머리 위 뼈 투구, 앞으로 휜 엄니 둘, 눈구멍 (격노하면 초록 불)
  { const H = hd.H;
    ball(H(.3, 0, 2.56), .27, C(BONE[1])); ball(H(.46, 0, 2.56), .2, C(BONE[0])); ball(H(.18, 0, 2.5), .2, C(BONE[2]));
    for (const s2 of [-1, 1]) { ball(H(.6, s2 * .12, 2.56), .065, C([34, 28, 22])); if (lit && rg) { const q = H(.63, s2 * .12, 2.58); sphere(q[0], q[1], q[2], .045 * CS, [140, 255, 180], 'glow'); if (!STILL && Math.random() < .25) G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: 0, vy: 0, vz: 1.5, t: 0, life: .4, color: [120, 246, 170], float: true, small: true }); } }
    ball(H(.6, 0, 2.47), .085, C(BONE[1]));   // 코 구멍 뼈
    for (const s2 of [-1, 1]) { const P = [[.5, .22, 2.42], [.64, .42, 2.3], [.76, .62, 2.32], [.8, .76, 2.5], [.72, .82, 2.72]]; let pr = H(P[0][0], s2 * P[0][1], P[0][2]);
      for (let i = 1; i < P.length; i++) { const q = H(P[i][0], s2 * P[i][1], P[i][2]); tube(pr, q, .085 - i * .012, .075 - i * .014, C(i < 3 ? BONE[0] : BONE[1])); pr = q; }
      if (rg) for (let k = 0; k < 2; k++) { const q = H(.76, s2 * .62, 2.3); tube(q, H(.74 + k * .05, s2 * (.64 + k * .04), 2.06 - k * .05), .02, .01, C([[60, 160, 110], [200, 60, 50]][k]), 'cloth'); } }
    if (lit && !rg) for (const s2 of [-1, 1]) { const q = partProj(H(.6, s2 * .12, 2.56), 0); drawDots([[q.sx | 0, q.sy | 0]], rgb(255, 150, 60)); }
  }
  // 선돌 몽둥이: 손목에서 S0.cd 방향으로 — 통나무 자루 끝에 묶은 선돌, 빛나는 룬
  if (st !== 'feast') {
    const w = arm.R.ik.wr, cd = (() => { const v = S0.cd, m = Math.hypot(...v) || 1; return v.map(x => x / m); })();
    const P = k => w.map((v, j) => v + cd[j] * k), hilt = P(-.22), sb = P(.55), tip = P(1.75);
    tube(R3(hilt), R3(sb), .07, .085, C([104, 76, 50]), 'wood');
    for (const k of [.4, .52]) ball(R3(P(k)), .1, C([80, 60, 40]), 'leather');
    let v = [-cd[1], cd[0], 0]; { const m = Math.hypot(...v); v = m < .2 ? [1, 0, 0] : v.map(x => x / m); }
    const STN = C([100, 94, 86]), STN2 = C([82, 78, 72]);
    tube(R3(P(.5)), R3(P(1.05)), .24, .32, STN, 'rock'); tube(R3(P(1.05)), R3(tip), .32, .26, STN2, 'rock'); ball(R3(tip), .25, STN2, 'rock');
    for (const [k, o] of [[.8, .14], [1.2, -.16], [1.5, .12]]) ball(R3(add(P(k), v, o)), .22, k > 1 ? STN2 : STN, 'rock');
    if (lit) partMarks(R3(P(1.2)), .3 * CS, 31, { cracks: 2, crackC: [50, 46, 42], patches: 1, patchC: [84, 100, 62] });
    for (const k of [.62, .8]) ball(R3(P(k)), .2, C([96, 70, 46]), 'leather');   // 감은 가죽 끈
    if (lit) { for (let k = 0; k < 4; k++) { const q = partProj(R3(add(P(1.0 + k * .2), v, (k & 1 ? .08 : -.08))), 0); drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]], rgb(255, 170, 70)); } }
  } else {   // 고기 뜯는 동안: 몽둥이는 옆 땅에 꽂아 두고, 손엔 꼬치에서 뜯은 거수 다리
    const g0 = G3.W3(.25, 1.55, 0), g1 = G3.W3(.18, 1.6, 1.9); taper([g0[0], g0[1], 0], g1, .3 * CS, .22 * CS, C([118, 110, 100]), M('rock'));
    const w = arm.R.palm, mt = R3(add(w, arm.R.u, .2)); ball(mt, .26, C([150, 64, 44]), 'leather'); ball(R3(add(w, arm.R.u, .32)), .2, C([120, 52, 36]), 'leather');
    tube(R3(add(w, arm.R.u, -.15)), R3(add(w, arm.R.u, .5)), .05, .05, C(BONE[0])); ball(R3(add(w, arm.R.u, .58)), .08, C(BONE[0]));
  }
  // 족장의 사슬: 왼팔에 감기고, 손목에서 늘어진 갈고리 (던지면 그 자리까지 뻗어요)
  { const a = arm.L;
    for (let k = 0; k < 4; k++) ball(R3(a.ik.el.map((v, j) => lerp(v, a.ik.wr[j], .2 + k * .2))), .14, C(k & 1 ? IRON2 : IRON), 'gloss');
    const w0 = R3(a.palm); let end;
    if (e.hk && (st === 'chain')) { const d = e.hk.d; end = [e.x + Math.cos(e.ca) * d, e.y + Math.sin(e.ca) * d, 1.4]; }
    else if (st === 'reel') { const p = G.player; end = [p.x, p.y, .9]; }
    else if (st === 'chainW') { const an = t * 15; end = [w0[0] + Math.cos(an) * 1.6, w0[1] + Math.sin(an) * 1.6, w0[2] + .2]; }
    else end = [w0[0] + Math.cos(e.yaw) * .2, w0[1] + Math.sin(e.yaw) * .2, Math.max(.3, w0[2] - 1.3)];
    const n = Math.max(4, Math.min(28, Math.hypot(end[0] - w0[0], end[1] - w0[1], end[2] - w0[2]) / .32 | 0)), sag = st === 'chain' || st === 'reel' ? .3 : .1;
    for (let i = 1; i <= n; i++) { const u = i / n; sphere(lerp(w0[0], end[0], u), lerp(w0[1], end[1], u), lerp(w0[2], end[2], u) - Math.sin(u * Math.PI) * sag, i & 1 ? .12 : .09, C(i & 1 ? [150, 144, 138] : IRON), M('gloss')); }
    const ha = st === 'chain' ? e.ca : st === 'reel' ? Math.atan2(G.player.y - e.y, G.player.x - e.x) : e.yaw;
    for (let i = 0; i < 4; i++) { const a0 = ha + Math.PI / 2 + i * .55; taper([end[0] + Math.cos(a0) * .15 * i * .5, end[1] + Math.sin(a0) * .15 * i * .5, end[2] - i * .06], [end[0] + Math.cos(a0 + .55) * .18 * (i + 1) * .5, end[1] + Math.sin(a0 + .55) * .18 * (i + 1) * .5, end[2] - (i + 1) * .06], .07 - i * .012, .06 - i * .013, C(IRON2), M('gloss')); }
  }
  // 주술 가면 손: 초록 불
  if (lit && st === 'maskW') { const q = R3(add(arm.L.palm, [0, 0, 1], .25)), f = .8 + .2 * Math.sin(t * 20); sphere(q[0], q[1], q[2], .14 * CS * f, [120, 240, 160], 'glow'); sphere(q[0], q[1], q[2] + .15, .08 * CS, [220, 255, 230], 'glow'); if (!STILL) G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 2, t: 0, life: .5, color: [120, 246, 170], float: true, small: true }); }
  if (lit && e.bloodT > 0 && !STILL && Math.random() < .5) { const q = Bp((Math.random() - .5) * .8, (Math.random() - .5) * 1.4, 1.2 + Math.random() * 1.1); G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: 0, vy: 0, vz: 1.4, t: 0, life: .5, color: [255, 90, 60], float: true, small: true }); }
  castShadow(e.x, e.y, 1.6 * CS, .95 * CS, 1, 0);
}
const drP = DN.drawer;
DN.drawer = e => isChief(e) ? drawChief : drP(e);
DN.drawChief = drawChief; DN.chiefPose = chiefPose;
const bcP = DN.bodyC;
DN.bodyC = e => isChief(e) ? CV.skin : DN.isOgre(e) ? (e.dn === 'ogretotem' ? [104, 74, 48] : DN.OSKIN[e.dn].skin) : bcP(e);
// 쓰러질 때: 무릎 꿇었다 앞으로 쿵, 배에서 빛이 새어 나와요
const deP = DN.death;
DN.death = e => {
  if (!isChief(e)) return deP(e);
  e.hk = null; const p = G.player; if (p.holdBy === e) { p.heldZ = 0; p.holdBy = null; }
  later(1.25, () => { const q = fw(e, 2.2); bossImpact(q[0], q[1], 1.8, { snd: 'boss_slam', rocks: true, pfx: 'heavy-landing' }); pfx('holy-pillar', e.x, e.y, { r: 1.2, life: 1.2, light: .8 }); });
};
// 예고: 내리찍을 자리 · 휘두를 부채꼴 · 움켜쥘 손 · 사슬 줄 · 덮칠 자리 · 붙잡혔을 때 · 주술 고리 위의 충전
const dwP = DN.drawWorld;
DN.drawWorld = () => {
  dwP();
  const tick = Math.floor(G.time * 12), p = G.player;
  for (const e of G.enemies) {
    if (!isChief(e) || !alive(e)) continue;
    const st = e.state;
    if ((st === 'smashW' || st === 'cslamW') && e.tx != null) { DN.areaMark(e.tx, e.ty, st === 'smashW' ? 2.1 : 2.2, st === 'smashW' ? 1 - e.t / BA.smashW : 1 - e.t / BA.cslamW); if (st === 'smashW') lineMark(e.x, e.y, e.yaw, 7, .3, HURT, tick); }
    else if (st === 'sweepW') DN.sectorMark(e.x, e.y, e.yaw, 4.0, 4.5, 1 - e.t / BA.sweepW, 1);
    else if (st === 'grabW') DN.sectorMark(e.x, e.y, e.yaw - .12, .9, 4.1, 1 - e.t / BA.grabW, 1);
    else if (st === 'stompW') { const k = 1 - e.t / BA.stompW; warnDisc(e.x, e.y, 6.5, k, null, 1.4); for (let r = 2; r <= 6.5; r += 1.5) ring(e.x, e.y, r, 40, k > .7 && tick & 1 ? rgb(255, 236, 220) : HURT, true); }
    else if (st === 'chainW' && e.ca != null) { lineMark(e.x, e.y, e.ca, 12.5, .55, e.t < .35 ? rgb(255, 236, 220) : HURT, tick); }
    else if (st === 'leap' && e.l1) DN.areaMark(e.l1[0], e.l1[1], 2.8, 1 - e.t / BA.leap);
    else if (st === 'leapW') DN.areaMark(p.x, p.y, 2.8, .05);
    else if (st === 'feast' || st === 'choke') {   // 고기 뜯는 동안 목 메기까지 남은 피해: 머리 위 작은 막대
      const q = project(e.x, e.y, 5.4), w = 30, k = st === 'choke' ? 1 : clamp((e.chanDmg || 0) / (e.maxHp * .07), 0, 1), x0 = (q.sx | 0) - w / 2, y0 = q.sy | 0, A = [], Bk = [];
      for (let i = 0; i < w; i++) for (let j = 0; j < 3; j++) (i / w < k ? A : Bk).push([x0 + i, y0 + j]);
      drawDots(Bk, rgb(50, 36, 30)); drawDots(A, st === 'choke' && tick & 1 ? rgb(255, 255, 255) : rgb(255, 170, 70));
    }
  }
  if (p && p.runeT > 0) DN.runeMark(p.x, p.y, 1.1, clamp(p.runeT / 1.2, 0, 1), G.time * 3);
};
})();

/* ---------- 도감: 오우거 동굴의 적 (순환) ---------- */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, OGRE = new Set(['ogre', 'ogrethrow', 'ogreshaman', 'ogretotem', 'ogretwin', 'ogrechief']);
Object.assign(DN.GAL, {
  ogre: { reg: 11, name: '오우거 몽둥이꾼', type: '일반 적', icon: '👹', desc: '어깨가 산만 한 오우거. 작은 머리를 어깨 사이로 내밀고, 엄니가 아래턱에서 솟았어요. 처음 나를 보면 울부짖고, 느리게 다가와 몽둥이를 머리 위로 들었다(앞 땅에 빨간 동그라미와 줄) 쾅 내리찍거나, 몸을 비틀어(부채꼴) 옆으로 크게 휘둘러 날려 보내요. 내리찍은 뒤엔 몽둥이가 박혀 잠깐 빈틈이에요.', rows: [['체력', '보통의 1.75배'], ['내리찍기', '반경 1.45칸 · 1.6배 피해 · 땅이 갈라짐'], ['휘두르기', '부채꼴 3.1칸 · 1.25배 · 크게 밀침'], ['빈틈', '내리찍은 뒤 0.75초']] },
  ogrethrow: { reg: 11, name: '오우거 투석꾼', type: '일반 적', icon: '🪨', desc: '털가죽을 두른 잿빛 오우거. 거리를 두고 땅에서 바위를 뽑아(먼지) 두 손으로 머리 위에 들었다 던져요. 떨어질 자리에 빨간 고리가 차오르니 고리 밖으로. 바짝 붙으면 두 손으로 세게 밀쳐요.', rows: [['체력', '보통의 1.3배'], ['바위', '반경 1.55칸 · 1.4배 피해 · 밀침'], ['거리', '4.5~9칸을 지킴'], ['밀치기', '2.5칸 안 · 크게 밀침']] },
  ogreshaman: { reg: 11, name: '오우거 주술사', type: '일반 적', icon: '🦴', desc: '사슴 머리뼈를 쓰고 얼굴에 흰 칠을 한 마른 오우거. 해골 지팡이 끝에 초록 혼불이 타요. 덩치들 뒤에서 — 내 발밑에 초록 속박 고리(좁혀지다 사슬이 솟아요: 안에 있으면 1.5초 묶여 움직이지도 구르지도 못해요), 보라 해골 불꽃(천천히 따라와요: 맞으면 6초 약화 저주 — 주는 피해 −25%·받는 피해 +15%), 덩치에게 피의 의식(붉은 줄: 1.5초 안에 체력 10%만큼 때리면 끊겨요, 다 되면 덩치가 9초 빨라지고 세짐), 주술 토템 세우기. 가까이 가면 연기로 사라져요.', rows: [['체력', '보통의 0.9배'], ['속박 고리', '반경 1.6칸 · 1.15초 뒤 · 1.5초 묶임'], ['약화 저주', '6초 · 주는 피해 −25% · 받는 피해 +15%'], ['피의 의식', '덩치 9초 · 빠르기 ×1.3 · 피해 ×1.25']] },
  ogretotem: { reg: 11, name: '주술 토템', type: '소환물', icon: '🗿', desc: '주술사가 세우는 해골 토템 기둥. 3.2초마다 초록 맥박이 5칸까지 퍼져 — 안에 있으면 1.8초 느려지고, 둘레 오우거는 체력이 조금씩 차요. 약하니 보이면 먼저 부숴요.', rows: [['체력', '보통의 0.42배'], ['맥박', '3.2초마다 · 반경 5칸'], ['느려짐', '1.8초 · 이동 ×0.62'], ['치유', '둘레 오우거 최대 체력 3.5%']] },
  ogretwin: { reg: 11, name: '두머리 오우거', type: '정예', icon: '👺', desc: '머리가 둘인 커다란 붉은 오우거. 오른쪽 머리는 싸움꾼(흉터·귀고리), 왼쪽 머리는 주술사(흰 칠·깃털). 몸은 몽둥이꾼처럼 내리찍고 휘두르다 세 번 땅을 쳐 땅 울림 고리 셋을 퍼뜨리고(구르기로 넘어요), 그동안 주술사 머리가 따로 속박 고리·해골 불꽃을 걸어요. 가끔 두 머리가 서로 다투느라 멈춰요 — 빈틈.', rows: [['체력', '정예'], ['땅 울림', '고리 셋 · 5.2칸까지 · 0.85배'], ['주술 머리', '4.5~6초마다 속박 고리 또는 해골 불꽃'], ['다툼', '1.4초 멈춤']] },
  ogrechief: { reg: 11, name: '오우거 대족장 바르곤', type: '보스', icon: '🍖', desc: '오우거 동굴의 대족장. 거수 머리뼈를 투구로 쓰고, 선돌을 묶은 몽둥이를 들고, 왼팔엔 갈고리 사슬을 감았어요. 등불 조각을 고기인 줄 알고 삼켜서 배가 빛나요. 선돌 내리찍기(땅이 길게 갈라짐) · 크게 휘두르기 · 세 번 발 구르기(땅 울림 고리 셋) · 움켜쥐기(걸리면 들어 올렸다 땅에 내리쳐요) · 멀면 뛰어 덮치기 · 체력 45%에 부하 둘 부르기. 체력 65%·30%엔 모닥불로 가서 고기를 뜯으며 나아요 — 그동안 최대 체력 7%만큼 때리면 목이 메어 한참 쓰러져요. 대표기 「족장의 사슬」: 머리 위로 갈고리를 돌리다(긴 줄) 던져서, 걸리면 끌려가 내리찍혀요. 격노하면 주술 가면 — 초록 고리·해골 불꽃을 쓰고, 바닥에 주술 고리 다섯(오래 서 있으면 묶여요).', rows: [['체력', '보스'], ['약점', '불 −10% (냉기 +20%)'], ['움켜쥐기', '들었다 내리침 · 4.6배 피해'], ['고기 뜯기', '초당 2.2% 회복 · 7% 때리면 목 메어 3.6초 쓰러짐'], ['족장의 사슬', '12.5칸 · 걸리면 끌려가 내리찍힘']] },
});
const gs0 = DN.galSpawn;
DN.galSpawn = (id, at) => {
  if (!OGRE.has(id)) return gs0(id, at);
  G.enemies = []; DN.reset();
  if (id === 'ogrechief') { spawnEnemy('boss', at, at, 41); Object.assign(G.enemies[0], DN.LATE_BOSS.ogrechief, { bossId: 'ogrechief' }); }
  else if (id === 'ogretwin') { spawnEnemy('elite', at, at, 40); Object.assign(G.enemies[0], { dn: 'ogretwin', ename: '두머리 오우거', r: 1.15, kind: 'ogretwin', pal: null, labelZ: 4.3 }); }
  else spawnEnemy(id, at, at, 40);
  const e = G.enemies[0]; Object.assign(e, { awake: true, hx: e.x, hy: e.y, state: 'chase', sub: null, t: 0, cd: 9, yaw: .785, flash: 0, bornT: -9, bob: .3 });
};
const gsd0 = DN.GAL_SOUNDS, TOOL = '합성 (tools/dnsfx.py)', MIX = '기존 샘플 겹침', REC = 'OpenGameArt CC0 녹음 (tools/dnsfx.py)';
DN.GAL_SOUNDS = SRC => [...gsd0(SRC), ['던전 · 오우거 동굴', [
  ['og_roar', '오우거 울부짖음', '처음 볼 때 · 두머리 땅 울림', REC], ['og_grunt', '오우거 으르렁', '기술 준비', REC], ['og_huff', '오우거 거친 숨', '빈틈 · 붙잡았을 때', REC], ['og_die', '오우거 죽음', '오우거가 쓰러질 때', REC],
  ['og_lift', '몽둥이 들기', '내리찍기 준비', MIX], ['og_swing', '몽둥이 휘두름', '내리찍기·휘두르기', MIX], ['og_smash', '몽둥이 쿵', '내리찍기', MIX], ['og_hit', '몽둥이에 맞음', '휘두르기·밀치기', MIX],
  ['rock_rip', '바위 뽑기', '투석꾼', MIX], ['rock_throw', '바위 던지기', '투석꾼', MIX], ['rock_land', '바위 떨어짐', '투석꾼', MIX],
  ['sh_chant', '주술 읊조림', '주술사 · 토템 세우기', TOOL], ['sh_cackle', '주술사 낄낄', '주술사', REC], ['sh_rattle', '뼈 딸랑이', '속박 고리 거는 중', TOOL],
  ['bind_rise', '사슬 솟음', '속박 고리', MIX + ' + ' + TOOL], ['bind_snap', '사슬에 묶임', '속박 고리', MIX + ' + ' + TOOL], ['hex_cast', '저주 불꽃', '해골 불꽃', MIX], ['hex_hit', '약화 저주', '해골 불꽃에 맞을 때', MIX],
  ['blood_rite', '피의 의식', '주술사', MIX], ['blood_roar', '피의 포효', '의식을 받은 덩치', MIX], ['totem_plant', '토템 세우기', '주술사', MIX], ['totem_pulse', '토템 맥박', '주술 토템', MIX], ['totem_break', '토템 부서짐', '주술 토템', MIX],
  ['twin_bicker', '두 머리 다툼', '두머리 오우거', REC], ['pound', '땅 울림', '두머리 · 바르곤 발 구르기', MIX],
  ['chain_throw', '사슬 던지기', '족장의 사슬', TOOL + ' + ' + MIX], ['chain_hook', '갈고리 걸림', '족장의 사슬', TOOL + ' + ' + MIX], ['chain_reel', '사슬 당기기', '족장의 사슬', TOOL + ' + ' + MIX],
  ['chief_grab', '움켜쥐기', '바르곤', MIX], ['feast_chomp', '고기 뜯기', '바르곤 고기 뜯기', MIX], ['feast_choke', '목 메임', '바르곤', REC], ['rune_flare', '주술 고리 바닥', '2페이즈', MIX],
  ['bv_ogrechief_roar', '바르곤 포효', '깨어날 때 · 격노 · 사슬', SRC], ['bv_ogrechief_grunt', '바르곤 으르렁', '기술 준비', SRC], ['bv_ogrechief_die', '바르곤 마지막 울음', '쓰러질 때', SRC]]]];
const go0 = DN.galOwnDeath;
DN.galOwnDeath = e => go0(e) || OGRE.has(e.dn);
const gl0 = DN.galShotLand;
DN.galShotLand = s => {
  if (s.kind === 'boulder') { bossImpact(s.x, s.y, .6, { snd: 'rock_land', rocks: true, pfx: 'ground-slam' }); return; }
  if (s.kind === 'hex') { pfx('dark-explosion', s.x, s.y, { r: .6, palette: DN.HEX_PAL, life: .45 }); return; }
  if (gl0) gl0(s);
};
function seg(L, t) { let u = t, i = 0; while (i < L.length - 1 && u >= L[i][1]) { u -= L[i][1]; i++; } return { st: L[i][0], T: L[i][1], u, rest: Math.max(0, L[i][1] - u), i }; }
const total = L => L.reduce((a, b) => a + b[1], 0);
function galTick(dt) {   // 도감: 고리·땅 울림만 돌려요 (맞히지 않아요)
  for (const b of G.ogBinds || []) { b.t += dt; b.spin += dt * 1.6; if (b.t >= b.T && !b.done) { b.done = true; pfx('shadow-tendrils', b.x, b.y, { r: b.r * .7, palette: DN.SPIRIT_PAL, life: .6 }); sound('bind_rise', .4); } }
  G.ogBinds = (G.ogBinds || []).filter(b => b.t < b.T + .4);
  for (const w of G.ogWaves || []) w.t += dt; G.ogWaves = (G.ogWaves || []).filter(w => w.t < w.T);
}
const OA = () => DN.OA, BA = () => DN.BA;
const OG_L = () => { const A = OA(); return [['chase', 1.2], ['roar', A.roar], ['chase', .5], ['smashW', A.smashW], ['smash', A.smash], ['smashR', A.smashR], ['chase', .4], ['sweepW', A.sweepW], ['sweep', A.sweep], ['sweepR', A.sweepR]]; };
const TH_L = () => { const A = OA(); return [['chase', 1], ['rip', A.rip], ['throwW', A.throwW], ['throw', A.throw], ['chase', .8], ['shoveW', A.shoveW], ['shove', A.shove], ['chase', .4]]; };
const SH_L = () => { const A = OA(); return [['chase', 1], ['bindW', A.bindW], ['chase', .6], ['hexW', A.hexW], ['chase', .6], ['bloodW', A.bloodW], ['chase', .4], ['totemW', A.totemW], ['blinkW', A.blinkW], ['chase', .6]]; };
const TW_L = () => { const A = OA(); return [['chase', 1], ['castW', .7], ['smashW', A.smashW], ['smash', A.smash], ['smashR', A.smashR], ['bicker', 1.4], ['poundW', A.poundW], ['pound', A.pound], ['smashR', .5], ['castW', .7], ['chase', .4]]; };
const CH_L = () => { const A = BA(); return [['chase', 1.2], ['leapW', A.leapW], ['leap', A.leap], ['rec', .6], ['smashW', A.smashW], ['smash', A.smash], ['smashR', A.smashR], ['sweepW', A.sweepW], ['sweep', A.sweep], ['sweepR', A.sweepR], ['stompW', A.stompW], ['stomp', A.stomp], ['rec', .3],
  ['grabW', A.grabW], ['grab', A.grab], ['grabMiss', A.grabMiss], ['chainW', A.chainW], ['chain', A.chain], ['rec', .3], ['feast', 2.4], ['choke', A.choke], ['groggy', 1.4], ['maskW', A.maskW], ['rec', .4], ['dead', .6]]; };
const gf0 = DN.galFrame;
DN.galFrame = (e, t, dt) => {
  if (!OGRE.has(e.dn)) return gf0(e, t, dt);
  const once = (key, f) => { if (e._g !== key) { e._g = key; f(); } };
  const F = .785, P = G.player, fx = Math.cos(F), fy = Math.sin(F), at = (f, s = 0) => [e.hx + fx * f - fy * s, e.hy + fy * f + fx * s];
  const put = q => { e.x = q[0]; e.y = q[1]; };
  e.flash = 0; e.yaw = F; e.raged = false; e.bloodT = 0;
  if (e.dn === 'ogretotem') { put(at(0)); e.state = 'idle'; e.yaw = F; const k = Math.floor(t / 3.2); if (e._pk !== k) { e._pk = k; e.pulseAt = G.time; sound('totem_pulse', .35); } }
  else if (e.dn === 'ogre') {
    const S = seg(OG_L(), t % total(OG_L())); e.state = S.st; e.t = S.rest; put(at(-1.2));
    if (S.i === 0) { e._g = null; put(at(-2.4 + S.u / S.T * 1.2)); e.stride = (e.stride || 0) + dt * 2.6; }
    if (S.st === 'chase' && S.i) e.stride = (e.stride || 0) + dt * .5;
    if (S.st === 'roar') once('roar', () => sound('og_roar', .45));
    if (S.st === 'smashW') { const q = at(1.2); e.tx = q[0]; e.ty = q[1]; once('lift', () => sound('og_lift', .4)); }
    if (S.st === 'smash' && S.u > S.T * .55) once('sm', () => { bossImpact(e.tx, e.ty, .6, { snd: 'og_smash', rocks: true, pfx: 'heavy-landing' }); cleaveLine(e.x, e.y, F, 3.2); });
    if (S.st === 'sweep') once('sw', () => sound('og_swing', .45));
  } else if (e.dn === 'ogrethrow') {
    const S = seg(TH_L(), t % total(TH_L())); e.state = S.st; e.t = S.rest; put(at(-1.6));
    if (S.i === 0) { e._g = null; e.rock = false; }
    if (S.st === 'rip') { once('rip', () => sound('rock_rip', .45)); if (S.u > S.T * .55 && !e.rock) { e.rock = true; const q = at(-.6); dustRing(q[0], q[1], 6, .4); rocks(q[0], q[1], 3, { spread: TAU, v: 1.5, vz: 3 }); } }
    if (S.st === 'throw') once('th', () => { e.rock = false; sound('rock_throw', .45); const q = at(-1); DN.shoot({ arc: true, kind: 'boulder', sx: q[0], sy: q[1], x: q[0], y: q[1], tx: P.x, ty: P.y, life: .8, hgt: 2.6 }); });
    if (S.st === 'shove') once('sh', () => sound('og_hit', .4));
  } else if (e.dn === 'ogreshaman') {
    const S = seg(SH_L(), t % total(SH_L())); e.state = S.st === 'totemW' ? 'totemW' : S.st; e.t = S.rest; put(at(-1.8, S.st === 'chase' ? Math.sin(t * 1.3) * .5 : 0));
    if (S.i === 0) { e._g = null; e.planted = false; }
    if (S.st === 'chase') e.stride = (e.stride || 0) + dt * 2;
    if (S.st === 'bindW') once('bind', () => DN.bindAt(P.x, P.y, 1.6, S.T, { lvl: 1 }));
    if (S.st === 'hexW' && S.rest < .05) once('hex', () => { const q = at(-.6); DN.shoot({ kind: 'hex', x: q[0], y: q[1], z: 1.7, dx: fx, dy: fy, v: 5.6, life: 1.0 }); sound('hex_cast', .4); });
    if (S.st === 'bloodW') { once('bl', () => sound('blood_rite', .4)); if (Math.random() < dt * 10) { const q = at(-.6 + Math.random() * 2.2, -1.4); G.sparks.push({ x: q[0], y: q[1], z: 1.6 + Math.random(), vx: 0, vy: 0, vz: .5, t: 0, life: .4, color: [255, 80, 60], float: true, small: true }); } }
    if (S.st === 'totemW' && S.u > S.T * .6) once('tot', () => { const q = at(-1.2, 1.4); sound('totem_plant', .4); dustRing(q[0], q[1], 6, .4); pfx('rune-circle', q[0], q[1], { r: .8, palette: DN.SPIRIT_PAL, life: .6 }); });
    if (S.st === 'blinkW' && S.rest < .05) once('blink', () => { pfx('blink-out', e.x, e.y, { r: .8, palette: DN.SPIRIT_PAL, life: .4 }); pfx('smoke-bomb', e.x, e.y, { r: .7, life: .5 }); sound('sh_blink', .4); });
  } else if (e.dn === 'ogretwin') {
    const S = seg(TW_L(), t % total(TW_L())); e.state = S.st; e.t = S.rest; put(at(-1.6)); e.bickerT = S.st === 'bicker' ? S.rest : 0;
    if (S.i === 0) { e._g = null; e.stride = (e.stride || 0) + dt * 2.4; }
    if (S.st === 'castW') { e.castK = S.i === 1 ? 'bind' : 'hex'; e.castT = .6; once('c' + S.i, () => { if (S.i === 1) DN.bindAt(P.x, P.y, 1.7, 1.2, { lvl: 1 }); else { const q = at(-.6); DN.shoot({ kind: 'hex', x: q[0], y: q[1], z: 2.6, dx: fx, dy: fy, v: 6, life: 1 }); sound('hex_cast', .4); } }); }
    if (S.st === 'smashW') { const q = at(.6); e.tx = q[0]; e.ty = q[1]; }
    if (S.st === 'smash' && S.u > S.T * .55) once('sm', () => { bossImpact(e.tx, e.ty, .6, { snd: 'og_smash', rocks: true, pfx: 'heavy-landing' }); cleaveLine(e.x, e.y, F, 3.4); });
    if (S.st === 'bicker') once('bk', () => sound('twin_bicker', .45));
    if (S.st === 'pound') { const n = Math.floor(S.u / .5 + .3); if (n > (e.pn || 0) && n <= 3) { e.pn = n; const q = at(-.2); bossImpact(q[0], q[1], .5, { snd: 'pound', rocks: true, pfx: 'heavy-landing' }); DN.wave(q[0], q[1], 5.2, .75, { lvl: 1 }); } }
    else e.pn = 0;
  } else if (e.dn === 'ogrechief') {
    const A = BA(), L = CH_L(), S = seg(L, t % total(L)); e.state = S.st; e.t = S.rest; e.yaw = F;
    put(at(S.i < 13 ? -1.6 : -1));
    if (S.i === 0) { e._g = null; e.sn = 0; put(at(-4.2 + S.u / S.T * 1.2)); e.stride = (e.stride || 0) + dt * 2.4; }
    const k = .6;
    if (S.st === 'leapW') put(at(-3));
    if (S.st === 'leap') { const q0 = at(-3), q1 = at(-1.6), u = S.u / S.T; e.l0 = q0; e.l1 = q1; put([lerp(q0[0], q1[0], u), lerp(q0[1], q1[1], u)]); e.jz = Math.sin(u * Math.PI) * 4.2; once('lp', () => sound('sk_whoosh', .5)); } else e.jz = 0;
    if (S.i === 3) once('land', () => bossImpact(e.x, e.y, 2.1 * k, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'heavy-landing' }));
    if (S.st === 'smashW') { const q = at(1.9); e.tx = q[0]; e.ty = q[1]; once('lf', () => sound('og_lift', .5)); }
    if (S.st === 'smash' && S.u > S.T * .55) once('sm', () => { bossImpact(e.tx, e.ty, 1.7 * k, { snd: 'boss_slam_big', rocks: true, cracks: true, pfx: 'ground-slam' }); cleaveLine(e.x, e.y, F, 6.5, .5); });
    if (S.st === 'sweep') once('sw', () => sound('og_swing', .6));
    if (S.st === 'stomp') { const n = Math.floor(S.u / .45); if (n >= (e.sn || 0) && (e.sn || 0) < 3) { e.sn = (e.sn || 0) + 1; bossImpact(e.x, e.y, 1.2 * k, { snd: 'pound', rocks: true, pfx: 'heavy-landing' }); DN.wave(e.x, e.y, 6.5, .8, { lvl: 1 }, 0, { r0: 1.4 }); } }
    if (S.st === 'grab') { const u = S.u / S.T; put(at(-1.6 + u * .6)); once('gr', () => sound('chief_grab', .5)); }
    if (S.st === 'chainW') { e.ca = F; once('cw', () => sound('chain_reel', .4)); }
    if (S.st === 'chain') { e.ca = F; const u = S.u / S.T; e.hk = { d: 1.5 + Math.sin(u * Math.PI) * 9, out: u < .5 }; once('ct', () => sound('chain_throw', .5)); }
    else e.hk = null;
    if (S.st === 'feast') { e.chanDmg = e.maxHp * .07 * S.u / S.T; if ((e._ch = (e._ch || 0) - dt) <= 0) { e._ch = .55; sound('feast_chomp', .5); } }
    if (S.st === 'choke') { e.chanDmg = 0; once('ck', () => sound('feast_choke', .55)); }
    if (S.st === 'maskW') { e.raged = true; if (S.rest < .05) once('mask', () => { DN.bindAt(P.x, P.y, 2.1, 1.05, { lvl: 1 }); sound('hex_cast', .5); }); }
    if (S.st === 'dead') once('die', () => bossImpact(e.x, e.y, 1.2 * k, { snd: 'boss_slam', rocks: true, pfx: 'heavy-landing' }));
    e.gauge = (t * 6) % 100;
  }
  galTick(dt);
  DN.galShots(dt);
  DN.drawer(e)(e);
};
})();

/* ======================================================================================================
   던전 다섯째 · 검은 돛 바다 (12/3): 모래 바다와 성채 사이 바다에 닻을 내린 해적선 한 척 (MAP.sea, map.js generateSea).
   마을 나루터의 해적 사냥선을 타고 가서 건널판으로 건너요. 걸을 수 있는 땅은 배 모양뿐(DN.seaDist), 그 밖은 모두 바다.
   굽기: 갑판 널·건널판은 DN.deckPx, 뱃전 아래 선체 벽·물결은 DN.seaPx(화면 칸마다 마지막 갑판 줄을 기억), 2페이즈엔 갑판에 뚫린 구멍.
   돛대·대포·통 자리는 DN.seaObstacles가 MAP.seaPlan에 정하고 DN.decorateSea가 세워요. 마을 나루터에 묶인 우리 배는 DN.buildHunter
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
/* ---------- 1. 지역 표 ---------- */
const DECK = [[56, 38, 28], [82, 56, 38], [108, 76, 50], [134, 98, 64], [160, 122, 82]];
Object.assign(DN.LOOK, { 12: { rock: [[40, 36, 40], [62, 58, 62], [92, 88, 90], [128, 124, 122], [176, 172, 166]], sand: [150, 120, 84], thorn: [70, 50, 36], scrub: [[60, 46, 34], [96, 72, 50], [140, 108, 74]], grass: DECK, sky: 'sea' } });
DN.RES[12] = { fire: -10, cold: 15, light: -20 };   // 바닷사람은 추위엔 질기고, 젖은 몸에 번개가 잘 먹혀요
DN.REGION_WORD[12] = '검은 돛 바다'; DN.MUSIC_REG = Object.assign(DN.MUSIC_REG || {}, { 12: 'sea' });
DN.GATE[12] = { kind: 'swing', stone: [92, 62, 42], door: [118, 80, 52], band: [50, 46, 52], fire: [255, 176, 90], name: '선장실 칸막이 문', skull: true, rail: true };
DN.PIT.sea = { sea: true, lvl: 1.4, flow: .32 };
DN.BRIDGE.sea = 'rope';
Object.assign(DN.POI_NAMES, { cargo: '노획한 화물 더미', galley: '갑판 화덕', capstan: '닻 감는 고패' });
DN.PHASE[12] = { kind: 'hole', n: 6, r: [1.7, 2.4], say: '포탄에 갑판이 부서져요! 금 간 널에서 비켜요', crack: [36, 24, 18], warn: [255, 196, 120], dust: [150, 112, 72] };
const R5 = pal => pal.map(c => rgb(c[0], c[1], c[2]));
const LVL = 1.4;   // 물 높이 (갑판 아래)

/* ---------- 2. 배 모양: 어느 배 위인지, 배 기준 자리 (u: 뱃머리 쪽 +, v: 왼쪽 +) ---------- */
let HL = null, HL_MAP = null;
function hulls() {
  if (HL_MAP === MAP && HL) return HL;
  HL_MAP = MAP;
  return (HL = (MAP.hulls || []).map((s, i) => { const c = Math.cos(s.a), n = Math.sin(s.a); return { s, i, c, n, ex: Math.abs(c) * s.hl + Math.abs(n) * s.hb + .3, ey: Math.abs(n) * s.hl + Math.abs(c) * s.hb + .3 }; }));
}
DN.seaDist = (x, y) => {
  let d = 9;
  for (const h of hulls()) { if (Math.abs(x - h.s.x) - h.ex > d || Math.abs(y - h.s.y) - h.ey > d) continue; const q = SEA.sd(h.s, x, y); if (q < d) d = q; }
  return d + ISLE_EDGE;   // 갑판 가장자리 = 섬 끝(game.js): 그 너머는 물
};
function hullAt(x, y, m = 0) {   // 이 자리를 덮는 배(가장 안쪽)와 그 깊이 (sd < 0: 갑판 위)
  let best = null, bd = m;
  for (const h of hulls()) { if (Math.abs(x - h.s.x) - h.ex > m || Math.abs(y - h.s.y) - h.ey > m) continue; const q = SEA.sd(h.s, x, y); if (q < bd) { bd = q; best = h; } }
  return best && { h: best, sd: bd };
}
DN.hullAt = hullAt;
const loc = (h, x, y) => { const dx = x - h.s.x, dy = y - h.s.y; return [dx * h.c + dy * h.n, -dx * h.n + dy * h.c]; };
const at3 = (h, u, v, z) => [h.s.x + h.c * u - h.n * v, h.s.y + h.n * u + h.c * v, z];
DN.seaHulls = hulls; DN.seaAt = at3;

/* ---------- 3. 갑판: 널은 배 길이로, 이음매·못·얼룩. 해치는 격자, 뒷갑판(선장의 방)은 붉은 널에 나침반 장미 ---------- */
const HK = {
  galleon: { pw: .5, deck: R5(DECK), seg: [4.5, 7] },
  hunter: { pw: .38, deck: R5([[96, 76, 54], [128, 102, 72], [158, 128, 92], [186, 156, 116], [210, 184, 144]]), seg: [3, 5] },
  cog: { pw: .44, deck: R5([[84, 66, 44], [112, 90, 58], [140, 114, 74], [166, 140, 96], [190, 166, 122]]), seg: [3.5, 5.5] },
  longboat: { pw: .34, deck: R5([[58, 42, 30], [82, 60, 42], [106, 80, 56], [132, 102, 72], [156, 126, 92]]), seg: [20, 20], ribs: .6 },
};
const QDECK = R5([[62, 34, 28], [92, 50, 38], [120, 70, 50], [148, 92, 64], [174, 116, 82]]);
const GANG = R5([[70, 52, 36], [102, 78, 54], [132, 104, 72], [160, 130, 94], [188, 160, 120]]);
const TAR_C = rgb(30, 22, 18), NAIL_C = rgb(42, 36, 34), GOLD_P = rgb(204, 164, 84), GOLD_D = rgb(150, 112, 50), CREAM_P = rgb(222, 206, 168), RED_P = rgb(132, 40, 34), RED_D = rgb(96, 26, 24);
const GRATE = R5([[16, 10, 8], [60, 42, 30], [96, 70, 46], [128, 96, 64]]);
// 나침반 장미 (선장의 방 한가운데 칠한 그림): 금빛 두 고리, 여덟 갈래 별(반은 크림·반은 붉게), 닳아서 군데군데 벗겨짐
function compassPx(dx, dy, x, y) {
  const r = Math.hypot(dx, dy), R0 = 4.4;
  if (r > R0 + .12) return 0;
  if (noise(x * 1.6 + 7, y * 1.6) > .74) return 0;   // 닳은 자리
  if (Math.abs(r - R0) < .1 || Math.abs(r - (R0 - .38)) < .07) return GOLD_P;
  const k = Math.atan2(dy, dx) / (TAU / 8) + 8, n = Math.round(k), t = k - n, tip = (n & 1 ? .58 : 1) * (R0 - .55);
  if (r < lerp(tip, .42, Math.abs(t) * 2)) return r < .2 ? GOLD_P : t < 0 ? (n & 1 ? RED_D : CREAM_P) : (n & 1 ? RED_P : rgb(244, 232, 200));
  if (r > R0 - .38 && ((k * 4) % 1) < .12) return GOLD_D;   // 고리 사이 눈금
  return 0;
}
function deckOf(h, u, v, x, y, ix, iy, fine, bay, inn) {
  const s = h.s, K = HK[s.kind] || HK.galleon, P = MAP.seaPlan;
  let pal = K.deck;
  if (s.kind === 'galleon' && P) {
    for (const q of P.hatches) {   // 해치: 격자 뚜껑 (턱은 decorateSea)
      const ax = Math.abs(x - q.x), ay = Math.abs(y - q.y);
      if (ax > q.hx || ay > q.hy) continue;
      if (ax > q.hx - .22 || ay > q.hy - .22) return GRATE[2 + (bay < .5 ? 1 : 0)];
      const gx = fracP((x - q.x) / .32), gy = fracP((y - q.y) / .32);
      return gx < .3 || gy < .3 ? GRATE[gx < .3 && gy < .3 ? 3 : 2] : bay < .25 ? GRATE[1] : GRATE[0];
    }
    if (MAP.bossGate && x > MAP.bossGate.x + .3) {   // 뒷갑판: 선장의 방
      pal = QDECK;
      const c = compassPx(x - MAP.bossGate.room.x, y - MAP.bossGate.room.y, x, y); if (c) return c;
    }
  }
  const pw = K.pw, q = (v + 64) / pw, pl = Math.floor(q), fv = q - pl;
  if (fv < .1 / pw) return TAR_C;   // 널 사이 타르 틈
  const s0 = K.seg[0], sl = s0 + hash(pl, 11) * (K.seg[1] - s0), qu = (u + 300 + hash(pl, 12) * sl) / sl, sg = Math.floor(qu), fu = (qu - sg) * sl;
  if (fu < .1) return TAR_C;   // 널 끝 이음매
  if (fu > .17 && fu < .27 && (Math.abs(fv - .3) < .12 || Math.abs(fv - .72) < .12)) return NAIL_C;   // 못
  let t = 2.1 + (hash(pl, sg) - .5) * 1.5 + (noise(u * .8 + pl * 3.3, fv * 2.2) - .5) * 1 + (bay - .5) * .6;
  if (K.ribs) { const rf = fracP(u / K.ribs); if (rf < .2) t += rf < .08 ? -1.4 : 1; }   // 작은 배 바닥: 늑골
  if (inn < .45) t -= (.45 - inn) * 2.4;   // 뱃전 아래 물길: 그늘지고 젖음
  if (noise(x * .23 + 50, y * .23) > .74) t -= .9;   // 바닷물·타르 얼룩
  return pal[clamp(Math.round(t), 0, 4)];
}
// 건널판: 세 장 널을 이어 붙이고 가로대(디딤목)를 박았어요
const GANG_W = .82;
function gangPx(br, bay) {
  const av = Math.abs(br.v);
  if (av > GANG_W - .1) return GANG[0];
  const cl = fracP((br.u + 50) / .55);
  if (cl < .17) return GANG[cl < .08 ? 4 : 1];
  if (Math.abs(av - .27) < .05) return GANG[0];
  return GANG[clamp(Math.floor(2.2 + (hash(Math.floor((br.v + 5) / .27), 3) - .5) * 1.2 + (bay - .5) * .7), 1, 3)];
}
// 화면 칸마다: 마지막으로 칠한 갑판 줄과 그 배 (그 아래로 뱃전 벽 → 물)
let COL = null;
function colReset() {
  COL = { top: new Int32Array(W).fill(-1e6), h: new Int16Array(W).fill(-9), x: new Float32Array(W), y: new Float32Array(W), u: new Float32Array(W), v: new Float32Array(W), lt: new Float32Array(W), f: new Int8Array(W), k: new Int8Array(W) };
}
DN.deckPx = (x, y, ix, iy, i, d, fine) => {
  if ((ix === 0 && iy === 0) || !COL) colReset();
  const bay = bayerAt(ix, iy), hh = hullAt(x, y, .3), br = BRIDGES.length ? bridgeAt(x, y) : null;
  if (br && Math.abs(br.v) < GANG_W && (!hh || hh.sd > -1.15)) {
    kinds[i] = KIND_FLOOR; COL.top[ix] = iy;
    if (hh && hh.sd < -.05) { COL.h[ix] = hh.h.i; COL.x[ix] = x; COL.y[ix] = y; COL.k[ix] = 0; } else COL.h[ix] = -1;
    return gangPx(br, bay);
  }
  if (!hh || hh.sd > 0) { kinds[i] = KIND_PIT; return DN.seaPx(x, y, ix, iy, i, 0, fine, hh ? Math.max(0, hh.sd) : .3); }   // 건널판 옆 물
  kinds[i] = KIND_FLOOR;
  COL.top[ix] = iy; COL.h[ix] = hh.h.i; COL.x[ix] = x; COL.y[ix] = y; COL.k[ix] = 0;
  const [u, v] = loc(hh.h, x, y);
  return deckOf(hh.h, u, v, x, y, ix, iy, fine, bay, -hh.sd);
};

/* ---------- 4. 뱃전 아래 선체 벽: 큰 배는 타르 칠한 널·붉은 띠에 포문·검은 띠, 배꼬리 판엔 불 켜진 창. 물에 닿는 데는 이끼·따개비 ---------- */
const W_TAR = R5([[16, 12, 12], [28, 20, 18], [42, 30, 26], [58, 42, 34], [78, 58, 44]]);
const W_RED = R5([[62, 18, 16], [94, 28, 22], [126, 40, 28], [158, 58, 38], [190, 86, 54]]);
const W_GOLD = R5([[84, 60, 24], [130, 96, 38], [176, 138, 60], [214, 180, 92], [244, 222, 150]]);
const W_GRIME = R5([[16, 26, 24], [26, 40, 36], [40, 58, 48], [58, 82, 64], [92, 112, 88]]);
const W_WOOD = R5([[62, 44, 30], [92, 66, 44], [124, 92, 60], [154, 118, 80], [182, 146, 104]]);
const W_CREAM = R5([[120, 112, 96], [160, 152, 132], [196, 188, 164], [222, 214, 192], [240, 236, 220]]);
const W_BLUE = R5([[14, 22, 42], [22, 34, 64], [32, 50, 90], [46, 70, 120], [70, 100, 156]]);
const W_CLINK = R5([[54, 38, 26], [80, 58, 38], [108, 80, 52], [136, 104, 70], [164, 130, 92]]);
const W_GREEN = R5([[30, 50, 40], [44, 72, 56], [62, 96, 72], [86, 124, 94], [120, 156, 122]]);
const GLASS = rgb(255, 196, 104), GLASS_HI = rgb(255, 236, 170), MULL = rgb(40, 26, 18), PORT_IN = rgb(10, 8, 8), BARN = rgb(150, 148, 130);
function wallInfo(ix) {   // 이 칸 꼭대기 갑판 점: 배 기준 자리·배꼬리 판인지·빛 (처음 한 번만)
  const H = hulls()[COL.h[ix]], s = H.s, x = COL.x[ix], y = COL.y[ix], [u, v] = loc(H, x, y), e = .2;
  const gx = SEA.sd(s, x + e, y) - SEA.sd(s, x - e, y), gy = SEA.sd(s, x, y + e) - SEA.sd(s, x, y - e), l0 = Math.hypot(gx, gy) || 1, nx = gx / l0, ny = gy / l0;
  const ssx = (nx - ny) / R2, vv = (nx + ny) / R2;
  COL.lt[ix] = clamp(-.55 * ssx - .6 * vv * SIN + .58 * vv * COS + .15, 0, 1);
  COL.u[ix] = u; COL.v[ix] = v; COL.f[ix] = u < -s.hl + .35 ? 1 : 0; COL.k[ix] = 1;
}
function wallPx(ix, iy, hk, hh, fine) {
  if (hk < 0) return hh < .07 ? GANG[2] : GANG[0];   // 건널판 두께
  if (!COL.k[ix]) wallInfo(ix);
  const s = MAP.hulls[hk], lt = (COL.lt[ix] - .55) * 2.4, u = COL.u[ix], v = COL.v[ix], fb = s.fb, tr = COL.f[ix], bay = bayerAt(ix, iy);
  const T = (pal, t) => pal[clamp(Math.round(t + lt + (bay - .5) * .6), 0, 4)];
  const wl = fb - hh;   // 물까지 남은 높이
  if (s.kind === 'galleon') {
    if (hh < .12) return T(W_WOOD, 3.4 - hh * 10);
    if (wl < .3) return fine > .88 ? BARN : T(W_GRIME, .8 + wl / .3 * 2);
    if (tr) {   // 배꼬리 판: 금테, 불 켜진 창 한 줄, 붉은 판, 키
      if (hh < .26) return T(W_GOLD, 2.6 - (hh < .16 ? .8 : 0));
      if (hh < 1) {
        const wf = fracP((v + 40) / 1.8);
        if (hh > .34 && hh < .92 && wf > .2 && wf < .8) return Math.abs(wf - .5) < .05 || Math.abs(hh - .63) < .04 ? MULL : fine > .72 ? GLASS_HI : GLASS;
        return T(W_RED, wf < .12 || wf > .88 ? 3 : 2);
      }
      if (hh < 1.14) return T(W_GOLD, 2.2 + (hh < 1.04 ? .8 : 0));
      if (Math.abs(v) < .36) return T(W_TAR, 2.6 - (fracP(hh / .3) < .16 ? 1.4 : 0));
      return T(W_TAR, 1.8 - (fracP(hh / .17) < .2 ? 1 : 0));
    }
    if (hh < .6) return T(W_TAR, 2 - (fracP(hh / .16) < .2 ? 1 : 0));
    if (hh < 1.3) {   // 붉은 띠와 포문 (3.6칸마다)
      const gf = fracP((u + 300) / 3.6) * 3.6;
      if (gf > 1.25 && gf < 2.15 && hh > .7 && hh < 1.2) {
        if (gf < 1.34 || gf > 2.06 || hh < .76 || hh > 1.14) return T(W_GOLD, 1.6);
        return Math.abs(gf - 1.7) < .16 && hh > .86 && hh < 1.02 ? rgb(26, 24, 28) : PORT_IN;   // 안에 어렴풋한 포구
      }
      return T(W_RED, 2.1 - (fracP(hh / .16) < .16 ? .9 : 0));
    }
    if (hh < 1.44) return T(W_TAR, hh < 1.36 ? 3.6 : .4);   // 굵은 띠 (위는 밝게)
    return T(W_TAR, 1.7 - (fracP(hh / .17) < .2 ? 1 : 0));
  }
  if (s.kind === 'hunter') {   // 우리 배: 크림색 윗판·푸른 줄·짙은 남색 아랫배
    if (hh < .08) return T(W_WOOD, 3.4);
    if (wl < .14) return fine > .9 ? BARN : T(W_GRIME, 1.4);
    if (tr && hh > .12 && hh < .32 && Math.abs(v) < .5) return Math.abs(v) < .05 ? MULL : GLASS;
    if (hh < .36) return Math.abs(hh - .26) < .045 ? T(W_BLUE, 3.2) : T(W_CREAM, 2.6);
    return T(W_BLUE, 2.2 - (fracP(hh / .13) < .2 ? 1 : 0));
  }
  if (s.kind === 'cog') {   // 빼앗긴 상선: 겹붙인 널(널마다 아래 그늘), 맨 윗널은 초록 칠
    if (hh < .07) return T(W_WOOD, 3);
    if (wl < .18) return fine > .86 ? BARN : T(W_GRIME, 1.2 + wl * 6);
    const f = fracP(hh / .2), pal = hh < .2 ? W_GREEN : W_CLINK;
    return T(pal, f > .8 ? .6 : f < .14 ? 3.2 : 2 + (hash(Math.floor(hh / .2), Math.floor(u * 1.2)) - .5));
  }
  // 작은 보트: 갈색 겹널에 붉은 줄
  if (hh < .06) return T(W_WOOD, 3.2);
  if (wl < .1) return T(W_GRIME, 1.6);
  if (hh > .16 && hh < .23) return T(W_RED, 2.4);
  const f = fracP(hh / .14);
  return T(W_CLINK, f > .78 ? .8 : f < .16 ? 3 : 2);
}

/* ---------- 5. 바다: 큰 너울 띠(마루는 밝게, 골은 어둡게), 배 그늘·비친 그림자, 뱃전에 부딪는 거품, 움직이는 물결·반짝임 ---------- */
const SW = R5([[8, 22, 40], [12, 34, 58], [18, 50, 80], [26, 70, 104], [40, 94, 130], [70, 132, 160], [150, 200, 214], [228, 246, 248]]);
function waterPx(x, y, ix, iy, i, fine, gd, under) {
  const bay = bayerAt(ix, iy), big = noise(x * .05 + 31, y * .05 - 7);
  const sw = (x + y) * .27 + (x - y) * .07 + big * 2.4 + noise(x * .21 + 5, y * .21) * .55, f = sw - Math.floor(sw);
  let k = 2.6 + (big - .5) * 1.8 + (bay - .5) * .9;
  if (f < .09) k += 1.4; else if (f < .2) k += .6; else if (f > .52 && f < .7) k -= .7;
  if (under < .1) return bay < .5 ? SW[6] : SW[5];   // 물이 선체에 찰싹: 물선의 거품
  if (under < 1.2) { const w = 1 - under / 1.2; k -= 2.4 * w; if (w > .35 && (iy & 1) && hash(ix >> 2, iy) < .4) k -= 1; }   // 배 그늘·비친 선체
  if (gd < 1) {   // 뱃전 둘레: 부딪는 거품, 그 둘레는 밝은 물
    if (gd < .16) return fine > .3 ? SW[7] : SW[6];
    if (gd < .5 && fine > .45 + gd) return SW[6];
    k += (1 - gd) * 1.1;
  }
  const kk = clamp(Math.round(k), 0, 5);
  if (f < .09 && fine > .45 && under > .6) pushPitFx(i, 0, (x - y) * .16 + hash(ix >> 4, iy >> 2) * .3, SW[Math.min(7, kk + 2)], 0);   // 너울 마루의 물결 (drawPitFx)
  else if (fine > .9975) pushPitFx(i, 2, hash(iy, ix), SW[7], 0);   // 반짝임
  return SW[kk];
}
// 2페이즈: 갑판에 뚫린 구멍 — 쪼개진 널 끝, 갑판 밑 널벽, 캄캄한 짐칸 바닥에 고인 바닷물 번뜩
function holePx(ix, iy, h, fine) {
  const bay = bayerAt(ix, iy);
  if (h < .12) { groundDz = -2 * h; return fine > .5 ? rgb(184, 140, 92) : rgb(146, 106, 66); }
  if (h < 1.7) { groundDz = -2 * h; const pl = Math.floor(h / .3); return h - pl * .3 < .05 ? rgb(14, 9, 7) : ((pl + (bay < .5 ? 0 : 1)) & 1) ? rgb(58, 40, 28) : rgb(44, 30, 22); }
  groundDz = -6;
  if (fine > .985) return rgb(70, 112, 132);
  return bay < clamp((h - 1.7) / 2, 0, .8) ? rgb(5, 4, 4) : rgb(16, 11, 9);
}
DN.seaPx = (x, y, ix, iy, i, h, fine, gd) => {
  if ((ix === 0 && iy === 0) || !COL) colReset();
  if (pitFxL === null && gd > 0 && h > 0) { const q = hullAt(x, y); if (q && q.sd < -.05) return holePx(ix, iy, h, fine); }   // prepPhase가 갑판 위 점으로 불렀어요
  groundDz = -2 * LVL;
  const hk = COL.h[ix];
  let under = 9;
  if (hk > -9) {
    const hh = (iy - COL.top[ix]) * PX_DEPTH, fb = hk < 0 ? .14 : MAP.hulls[hk].fb;
    if (hh < fb) { groundDz = -2 * hh; return wallPx(ix, iy, hk, hh, fine); }
    under = hh - fb;
  }
  return waterPx(x, y, ix, iy, i, fine, gd, under);
};

/* ---------- 6. 자리 정하기: 돛대 셋·해치·대포·통·밧줄 사리 (굽기 전, 막힘과 함께) ---------- */
DN.seaObstacles = R => {
  const s = MAP.ship, cy = s.y, bowX = s.x - s.hl, sternX = s.x + s.hl, hw = x => SEA.hwAt(s, s.x - x), g = MAP.bossGate, xb = g.x;
  const P = MAP.seaPlan = { masts: [], hatches: [], guns: [], barrels: [], crates: [], coils: [], balls: [], lamps: [], flags: [], boatMasts: [], xb };
  const keep = [...MAP.lanterns, MAP.way, ...MAP.exits].filter(Boolean), big = [...MAP.chests, ...MAP.pois];
  const ob = (x, y, r, pass) => OBSTACLES.push({ kind: 'none', x, y, r, pass: !!pass });
  const free = (x, y, r) => keep.every(k => Math.hypot(k.x - x, k.y - y) > r + 1.6) && big.every(k => Math.hypot(k.x - x, k.y - y) > r + (k.type ? 3.4 : 1.4))
    && OBSTACLES.every(o => o.hx || Math.hypot(o.x - x, o.y - y) > (o.r || .5) + r + .25) && P.hatches.every(q => Math.abs(q.x - x) > q.hx + r + .3 || Math.abs(q.y - y) > q.hy + r + .3);
  const onDeck = (x, y, r) => SEA.sd(s, x, y) < -r - .9;
  // 돛대: 앞(뱃머리 쪽)·가운데(가장 큼, 망대)·뒤(칸막이 앞)
  for (const [f, h] of [[.18, 17.5], [.48, 21], [-1, 14]]) {
    let x = f > 0 ? bowX + (sternX - bowX) * f : xb - 7.5;
    for (let k = 0; k < 8 && !free(x, cy, .8); k++) x += (k & 1 ? -1 : 1) * (k + 1) * 1.1;
    P.masts.push({ x, y: cy, h, main: f === .48, r: f === .48 ? .5 : f > 0 ? .45 : .38 }); ob(x, cy, .7);
  }
  const [m0, m1, m2] = P.masts;
  // 해치: 돛대 사이 가운데 줄 (밟고 지나가요)
  for (const x of [m0.x + 5.5, m1.x - 6, m1.x + 5.5, m2.x - 6.5, bowX + 12]) {
    const q = { x, y: cy, hx: 1.15 + R() * .3, hy: .9 + R() * .2 };
    if (x < bowX + 9 || x > xb - 3 || !free(x, cy, 1.3)) continue;
    P.hatches.push(q);
  }
  // 갑판에 엎어 둔 보트(받침 위)와 배 종
  { const x = (m0.x + m1.x) / 2 + (R() - .5) * 4; if (free(x, cy, 3)) { P.skiff = { x, y: cy, hl: 3.3, hb: 1.35 }; OBSTACLES.push({ kind: 'none', x, y: cy, hx: 3.4, hy: 1.45 }); } }
  { const x = m0.x + 2.6, y = cy + 2.2; if (free(x, y, .5)) { P.bell = { x, y }; ob(x, y, .5); } }
  // 대포: 양쪽 뱃전을 따라 (건널판·돛대 줄·문 앞은 비워 둬요). 선장의 방에도 양쪽 둘씩
  for (const sd of [-1, 1]) for (let x = bowX + 15; x < sternX - 4; x += 4.1 + R() * .6) {
    if (Math.abs(x - xb) < 2.4 || P.masts.some(m => Math.abs(x - m.x) < 2.4)) continue;
    if ((MAP.bridges || []).some(b => Math.sign(b.y - cy) === sd && Math.abs(b.x - x) < 2.6)) continue;
    const y = cy + sd * (hw(x) - .85);
    if (!free(x, y, .6)) continue;
    P.guns.push({ x, y, sd }); ob(x, y, .55);
    if (R() < .3 && free(x + 1.1, y - sd * .5, .3)) { P.balls.push({ x: x + 1.1, y: y - sd * .5 }); ob(x + 1.1, y - sd * .5, .3); }
  }
  // 통·상자 무더기: 돛대 발치와 뱃전 사이사이
  const heap = (x, y, n) => {
    for (let k = 0; k < n; k++) {
      const a = R() * TAU, d = k ? .55 + R() * .5 : 0, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
      if (!onDeck(bx, by, .4) || !free(bx, by, .35)) continue;
      if (R() < .6) { P.barrels.push({ x: bx, y: by, r: .3 + R() * .05, h: .75 + R() * .15, lie: R() < .15 ? R() * TAU : null }); ob(bx, by, .38); }
      else { const sz = .3 + R() * .12; P.crates.push({ x: bx, y: by, s: sz, h: sz * 2, two: R() < .3 }); ob(bx, by, sz + .1); }
    }
  };
  for (const m of P.masts) { const sd = R() < .5 ? -1 : 1; heap(m.x + (R() - .5) * 1.4, cy + sd * (1.6 + R()), 2 + Math.floor(R() * 2)); }
  for (let x = bowX + 18; x < xb - 3; x += 7 + R() * 6) { const sd = R() < .5 ? -1 : 1, y = cy + sd * (hw(x) - 1.6 - R() * .8); if (R() < .55) heap(x, y, 1 + Math.floor(R() * 3)); else if (onDeck(x, y, .5) && free(x, y, .7)) P.coils.push({ x, y, r: .42 + R() * .14 }); }
  for (const q of P.hatches) if (R() < .6) P.coils.push({ x: q.x + q.hx + .7, y: q.y + (R() - .5) * 1.4, r: .4 + R() * .1 });
  // 칸막이 난간 (선장의 방 문 양옆, 뱃전까지): 네모 막힘
  for (const sd of [-1, 1]) { const w0 = GATE_HS + 4, w1 = hw(xb) + 1; OBSTACLES.push({ kind: 'none', x: xb, y: cy + sd * (w0 + w1) / 2, hx: .32, hy: (w1 - w0) / 2 }); }
  // 선장의 방: 키(조타륜)
  P.helm = { x: sternX - 3.8, y: cy }; ob(P.helm.x, P.helm.y, .65);
  // 작은 배들: 돛대·짐
  for (const b of MAP.hulls) {
    if (b === s) continue;
    if (b.kind === 'hunter' || b.kind === 'cog') { const mx = b.x + (b.kind === 'hunter' ? -.6 : .9); P.boatMasts.push({ b, x: mx, y: b.y, h: b.kind === 'hunter' ? 9 : 8 }); ob(mx, b.y, .45); }
    if (b.kind === 'cog') for (let k = 0; k < 4; k++) { const x = b.x - 3 - R() * 2.6, y = b.y + (R() - .5) * 3.2; if (!free(x, y, .35)) continue; if (k & 1) { P.barrels.push({ x, y, r: .3, h: .8, lie: null }); ob(x, y, .38); } else { P.crates.push({ x, y, s: .36, h: .72, two: k === 0 }); ob(x, y, .45); } }
    if (b.kind === 'hunter') OBSTACLES.push({ kind: 'none', x: b.x + b.hl - 1.4, y: b.y, hx: .95, hy: 1.15 });
    if (b.kind === 'hunter') { const x = b.x + b.hl * .5 - 1.6, y = b.y - b.hb + .9; if (free(x, y, .3)) { P.crates.push({ x, y, s: .3, h: .6, two: false }); ob(x, y, .4); } }
  }
  // 깃발(매 프레임): 큰 돛대 꼭대기 해골 깃발, 앞·뒤 돛대 긴 깃, 배꼬리 깃대, 우리 배 깃
  P.flags.push({ x: m1.x, y: cy, z: m1.h + .1, L: 2.6, H: 1.7, skull: true, col: [22, 20, 24] });
  P.flags.push({ x: m0.x, y: cy, z: m0.h + .1, L: 3.4, H: .5, pen: true, col: [150, 30, 30] });
  P.flags.push({ x: m2.x, y: cy, z: m2.h + .1, L: 2.8, H: .45, pen: true, col: [150, 30, 30] });
  P.flags.push({ x: sternX + .6, y: cy + .5, z: 5.5, L: 2.2, H: 1.5, skull: true, col: [22, 20, 24] });
  for (const m of P.boatMasts) if (m.b.kind === 'hunter') P.flags.push({ x: m.x, y: m.y, z: m.h + .1, L: 2.4, H: .55, pen: true, col: [40, 120, 160], stripe: [236, 226, 190] });
};

/* ---------- 7. 세우기: 뱃전·돛대·돛·밧줄·뱃머리·닻·대포·통·칸막이·키·등불·작은 배 ---------- */
const WD = [64, 44, 30], WM = [104, 74, 48], WL = [146, 108, 70], ROPE = [176, 150, 100], ROPE_D = [96, 80, 56], IRON = [52, 50, 56], BRASS = [204, 160, 76], BONE_W = [226, 216, 192];
const SAIL_K = [42, 38, 44];
const pz = (p, z) => project(p[0], p[1], z === undefined ? p[2] : z);
function rope(a, b, sag, col) {   // 늘어진 밧줄: 1px 선 여러 토막
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .6)), C = rgb(...(col || ROPE_D));
  let prev = project(a[0], a[1], a[2]);
  for (let k = 1; k <= n; k++) { const t = k / n, q = project(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * sag); zLine(prev, q, C); prev = q; }
}
DN.seaRope = rope;
// 해골과 엇갈린 뼈: 천 높이를 2.6으로 본 자리 (qx 가로, qy 아래로 +) → 0 없음, 1 뼈빛, 2 눈구멍·이 사이
function skullMark(qx, qy) {
  if (Math.hypot(qx, (qy + .1) * 1.08) < .62 && qy < .3) return Math.hypot(Math.abs(qx) - .24, qy + .08) < .14 || (Math.abs(qx) < .06 && Math.abs(qy - .16) < .08) ? 2 : 1;
  if (Math.abs(qx) < .36 && qy >= .3 && qy < .55) return Math.abs(qy - .43) < .03 || ((((qx + 1) * 12) | 0) & 1 && qy > .43) ? 2 : 1;   // 아래턱과 이
  for (const sg of [-1, 1]) {   // 뼈: (−sg·.95, .05) → (sg·.95, 1.05), 끝은 둥근 마디
    const ax = -sg * .95, ay = .05, bx = sg * .95, by = 1.05, L2 = (bx - ax) ** 2 + (by - ay) ** 2, t = clamp(((qx - ax) * (bx - ax) + (qy - ay) * (by - ay)) / L2, 0, 1);
    if (Math.hypot(qx - ax - (bx - ax) * t, qy - ay - (by - ay) * t) < .09 || Math.hypot(qx - ax, qy - ay) < .15 || Math.hypot(qx - bx, qy - by) < .15) return 1;
  }
  return 0;
}
// 돛: 위 활대(p00·p10)와 아래 활대(p01·p11) 사이 천, (bx, by) 쪽으로 불룩. 바둑 무늬로 반만 칠해 뒤가 비쳐요(뒤에 선 사람이 가려지지 않게)
function sail(p00, p10, p01, p11, bel, bx, by, col, o = {}) {
  const ramp = rampOf(col), span = Math.hypot(p10[0] - p00[0], p10[1] - p00[1], p10[2] - p00[2]), hgt = Math.hypot(p01[0] - p00[0], p01[1] - p00[1], p01[2] - p00[2]);
  const nu = Math.ceil(span * S * 1.5), nv = Math.ceil(hgt * S * 1.5), sk = o.skull;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const a = i / nu, b = j / nv;
    if (o.torn && b > .7 && noise(a * 11 + (o.seed || 0), b * 4) > 1.65 - b) continue;   // 찢긴 아랫자락
    if (o.torn && noise(a * 7 + 3, b * 7 + (o.seed || 0)) > .86) continue;   // 구멍
    const bu = Math.sin(a * Math.PI) * Math.sin(Math.min(1, b * 1.1 + .08) * Math.PI) * bel;
    const x = lerp(lerp(p00[0], p10[0], a), lerp(p01[0], p11[0], a), b) + bx * bu, y = lerp(lerp(p00[1], p10[1], a), lerp(p01[1], p11[1], a), b) + by * bu, z = lerp(lerp(p00[2], p10[2], a), lerp(p01[2], p11[2], a), b);
    const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
    if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
    const k0 = iy * W + ix, edge = a < .025 || a > .975 || b < .03 || b > .97;
    const mark = sk ? skullMark((a - .5) * span / (hgt / 2.6), (b - .42) * 2.6) : 0;
    if (!edge && !mark && ((ix + iy) & 1)) continue;
    if (p.d <= zb[k0]) continue;
    zb[k0] = p.d;
    if (mark) { pix[k0] = mark === 2 ? rgb(30, 26, 28) : rgb(222, 214, 196); continue; }
    const lt = 2.1 + Math.cos(a * Math.PI) * .9 * (bx >= 0 ? 1 : -1) - b * .5 + (fracP(a * (o.panels || 6)) < .06 ? -1 : 0) + (edge ? -.6 : 0);
    pix[k0] = ramp[clamp(Math.round(lt + (bayerAt(ix, iy) - .5) * .7), 0, 4)];
  }
}
function barrel(x, y, r, h, lie) {
  if (lie != null) {
    const ca = Math.cos(lie), sa = Math.sin(lie);
    capsule([x - ca * h / 2, y - sa * h / 2, r], [x + ca * h / 2, y + sa * h / 2, r], r, r, () => WM, 'wood');
    for (const t of [-.36, .36]) capsule([x + ca * h * t - ca * .03, y + sa * h * t - sa * .03, r], [x + ca * h * t + ca * .03, y + sa * h * t + sa * .03, r], r + .025, r + .025, () => IRON, 'solid');
    castShadow(x, y, r, r * 1.3); return;
  }
  capsule([x, y, r * .5], [x, y, h - r * .4], r, r, z => Math.abs(z - .16) < .06 || Math.abs(z - (h - .2)) < .06 ? IRON : WM, 'wood');
  obb([x, y, h - .02], [r * .9, 0, 0], [0, r * .9, 0], [0, 0, .03], WD, 'wood', true);
  castShadow(x, y, h * .6, r * 1.1);
}
function crate(c) {
  const s = c.s;
  box(c.x - s, c.y - s, 0, c.x + s, c.y + s, c.h, WL, (c.x * 7) | 0);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) capsule([c.x + dx * s, c.y + dy * s, 0], [c.x + dx * s, c.y + dy * s, c.h], .035, .035, () => WD, 'solid');
  if (c.two) { const t = s * .8; box(c.x - t + .05, c.y - t, c.h, c.x + t + .05, c.y + t, c.h + t * 2, WM, (c.y * 5) | 0); }
  castShadow(c.x, c.y, c.h * .6, s * 1.4);
}
function coil(x, y, r) {
  for (let ring = 0; ring < 3; ring++) { const rr = r - ring * .12; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; sphere(x + Math.cos(a) * rr, y + Math.sin(a) * rr, .06 + ring * .05, .07, ring & 1 ? ROPE : [156, 130, 86], 'solid'); } }
}
function balls(x, y) {
  const L = [[0, 0, 0], [.26, 0, 0], [.13, .23, 0], [.13, .08, .2]];
  for (const [dx, dy, dz] of L) sphere(x + dx - .13, y + dy - .1, .12 + dz, .12, [30, 30, 34], 'gloss');
}
// 대포: 나무 포가·바퀴 넷·검은 포신이 뱃전 밖을 겨눠요 (sd: 바깥 방향 y 부호)
function gun(g) {
  const { x, y, sd } = g, Y = v => y + sd * v;
  obb([x, Y(-.1), .3], [0, sd * .62, 0], [.38, 0, 0], [0, 0, .24], WD, 'wood');
  for (const ex of [-.38, .38]) for (const ey of [-.5, .36]) sphere(x + ex, Y(ey), .17, .17, [44, 34, 28], 'solid');
  taper([x, Y(-.72), .64], [x, Y(1.25), .7], .22, .16, [34, 34, 40], 'gloss');
  sphere(x, Y(1.25), .7, .19, [26, 26, 30], 'solid'); sphere(x, Y(-.8), .64, .11, [34, 34, 40], 'gloss');
  for (const ex of [-.36, .36]) rope([x + ex, Y(-.6), .34], [x + ex * 1.8, Y(.7), .7], .14, ROPE_D);
  castShadow(x, y, .45, .55);
}
// 건널판이 닿는 자리: 뱃전을 비워 둬요 (u, 쪽, 반폭)
function plankGaps(h) {
  const out = [];
  for (const b of MAP.bridges || []) { const [u, v] = loc(h, b.x, b.y); if (Math.abs(u) < h.s.hl && Math.abs(v) < h.s.hb + b.hl + 1) out.push({ u, sd: Math.sign(v), w: GANG_W + .15 }); }
  return out;
}
// 뱃전: 먼 쪽(v>0)과 뱃머리는 널벽, 가까운 쪽(v<0)과 배꼬리는 기둥 난간 (뒤에 선 사람이 보이게)
function bulwark(h, o) {
  const s = h.s, hw = u => SEA.hwAt(s, u), st = o.step || .7, gaps = o.gaps || [], H0 = o.H || .9, Hf = o.Hf || (() => H0);
  let H = H0;
  const open = (u, sd) => gaps.some(g => g.sd === sd && Math.abs(g.u - u) < g.w);
  const wall = (a, b) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = (b[0] - a[0]) / 2, dy = (b[1] - a[1]) / 2, l = Math.hypot(dx, dy) || 1;
    obb([mx, my, H / 2], [dx * (1 + .05 / l), dy * (1 + .05 / l), 0], [-dy / l * .1, dx / l * .1, 0], [0, 0, H / 2], o.wall || WM, 'wood');
    capsule([a[0], a[1], H + .02], [b[0], b[1], H + .02], .08, .08, () => o.cap || WL, 'solid');
  };
  const rail = (a, b, post) => {
    if (post) { capsule([a[0], a[1], 0], [a[0], a[1], H], .07, .06, () => o.post || WM, 'solid'); }
    capsule([a[0], a[1], H], [b[0], b[1], H], .06, .06, () => o.cap || WL, 'solid');
    if (o.mid !== false) capsule([a[0], a[1], H * .45], [b[0], b[1], H * .45], .04, .04, () => o.post || WM, 'solid');
  };
  for (const sd of [-1, 1]) {
    let prev = null, n = 0;
    for (let u = -s.hl + .15; u <= s.hl + .01; u += st) {
      const w = hw(Math.min(u, s.hl - .05)) - (o.inset || .12);
      if (w < .2 || open(u, sd)) { prev = null; continue; }
      const p = at3(h, u, sd * w, 0), solid = o.solid === 'all' || (o.solid === 'far' && (sd > 0 || u > s.hl - (o.bowSolid || 3)));
      H = Hf(u - st / 2, solid);
      if (prev) solid ? wall(prev, p) : rail(prev, p, n++ % (o.every || 1) === 0);
      prev = p;
    }
    if (prev && !(o.solid === 'all' || (o.solid === 'far' && sd > 0))) capsule([prev[0], prev[1], 0], [prev[0], prev[1], H], .07, .06, () => o.post || WM, 'solid');
  }
  // 배꼬리 판 위 난간
  const u0 = -s.hl + .15, w0 = hw(u0) - (o.inset || .12);
  H = Hf(u0, false);
  let prev = null, n = 0;
  for (let v = -w0; v <= w0 + .01; v += st * .8) { const p = at3(h, u0, v, 0); if (prev) (o.solid === 'all' ? wall(prev, p) : rail(prev, p, n++ % (o.every || 1) === 0)); prev = p; }
  if (o.solid !== 'all' && prev) capsule([prev[0], prev[1], 0], [prev[0], prev[1], H], .07, .06, () => o.post || WM, 'solid');
}
function mast(m, sails) {
  const { x, y, h } = m, cy = y, hwX = MAP.ship ? SEA.hwAt(MAP.ship, MAP.ship.x - x) : 3, r0 = m.r || .34;
  capsule([x, y, 0], [x, y, .26], r0 + .2, r0 + .2, () => WD, 'wood');   // 갑판 쐐기
  taper([x, y, 0], [x, y, h], r0, r0 * .5, WM, 'wood');
  for (let z = 1.6; z < h * .62; z += 2.2) { const r = r0 * (1 - z / h * .5) + .03; capsule([x, y, z - .06], [x, y, z + .06], r, r, () => IRON, 'solid'); }
  const yards = m.main ? [[.4, 10.4], [.66, 8.2], [.88, 5.4]] : h > 15 ? [[.4, 9.4], [.66, 7.2], [.88, 4.8]] : [[.42, 7], [.72, 5]];
  const yd = yards.map(([f, hs]) => ({ z: f * h, hs }));
  for (const Y of yd) {
    taper([x, cy, Y.z], [x, cy - Y.hs, Y.z + .08], .2, .09, WD, 'wood'); taper([x, cy, Y.z], [x, cy + Y.hs, Y.z + .08], .2, .09, WD, 'wood');
  }
  // 돛: 가장 아래는 접어 묶고, 그 위 하나는 펼친 검은 돛(가운데 돛대는 해골), 꼭대기는 접음
  yd.forEach((Y, k) => {
    const set = sails && k === 0 && yd[1];
    if (set) {
      const T = yd[1], top = T.hs * .98, bot = Y.hs * .95;
      sail([x + .14, cy - top, T.z - .12], [x + .14, cy + top, T.z - .12], [x + .14, cy - bot, Y.z + .16], [x + .14, cy + bot, Y.z + .16], 1.3, -1, 0, SAIL_K, { skull: m.main, torn: !m.main, seed: x });
      // 접힌 아랫돛
      capsule([x + .1, cy - Y.hs * .92, Y.z - .32], [x + .1, cy + Y.hs * .92, Y.z - .32], .27, .27, () => SAIL_K, 'cloth');
    } else if (k !== 1 || !sails) {
      capsule([x + .1, cy - Y.hs * .9, Y.z - .3], [x + .1, cy + Y.hs * .9, Y.z - .3], .25, .25, () => SAIL_K, 'cloth');
      for (let v = -Y.hs * .8; v <= Y.hs * .8; v += 1.3) sphere(x + .16, cy + v, Y.z - .28, .09, ROPE_D, 'solid');
    }
  });
  if (m.main || h > 15) {   // 망대: 둥근 판과 난간 (가운데 돛대가 크게)
    const zt = yd[0].z + .9, R0 = m.main ? 1.4 : 1;
    obb([x, y, zt], [R0, 0, 0], [0, R0, 0], [0, 0, .09], WD, 'wood', true);
    for (let k = 0; k < 18; k++) { const a = k / 18 * TAU, b = (k + 1) / 18 * TAU; capsule([x + Math.cos(a) * R0, y + Math.sin(a) * R0, zt + .7], [x + Math.cos(b) * R0, y + Math.sin(b) * R0, zt + .7], .06, .06, () => WL, 'solid'); if (!(k % 3)) capsule([x + Math.cos(a) * R0, y + Math.sin(a) * R0, zt], [x + Math.cos(a) * R0, y + Math.sin(a) * R0, zt + .7], .05, .05, () => WM, 'solid'); }
  }
  sphere(x, y, h + .12, .2, BRASS, 'gloss');   // 돛대 머리
  // 밧줄: 돛대 양옆 뱃전으로 가는 버팀줄과 줄사다리 가로줄
  const zt = yd[0].z + .3, rail = hwX - .2;
  for (const sd of [-1, 1]) {
    const tops = [], bots = [];
    for (let k = 0; k < 4; k++) { const dx = (k - 1.5) * .7; tops.push([x + dx * .15, cy + sd * .3, zt]); bots.push([x + dx, cy + sd * rail, .95]); }
    const C = rgb(...ROPE_D);
    for (let k = 0; k < 4; k++) zLine(pz(tops[k]), pz(bots[k]), C);
    for (let t = .12; t < .95; t += .085) for (let k = 0; k < 3; k++) { const a = tops[k], b = bots[k], c = tops[k + 1], d = bots[k + 1]; zLine(project(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)), project(lerp(c[0], d[0], t), lerp(c[1], d[1], t), lerp(c[2], d[2], t)), rgb(80, 66, 46)); }
    zLine(pz([x, cy + sd * .2, h - .4]), pz([x - .6, cy + sd * rail * .9, .95]), C);   // 꼭대기 버팀줄
  }
  for (let z = 1.2; z < h - .5; z += 1.6) castShadow(x, y, z, r0);
  m.yd = yd;
}
// 뱃머리: 기움 돛대, 해골 선수상, 닻
function bow(h) {
  const s = h.s, cy = s.y, bx = s.x - s.hl, m0 = MAP.seaPlan.masts[0];
  const tip = [bx - 8, cy, 4.8];
  taper([bx + 3, cy, .9], tip, .28, .1, WM, 'wood');
  capsule([bx - 3.6, cy - 2.4, 3.2], [bx - 3.6, cy + 2.4, 3.2], .07, .07, () => WD, 'solid');   // 기움 돛 활대
  capsule([bx - 3.5, cy - 2.1, 2.98], [bx - 3.5, cy + 2.1, 2.98], .13, .13, () => SAIL_K, 'cloth');
  const C = rgb(...ROPE_D);
  zLine(pz(tip), pz([m0.x, cy, m0.h - .3]), C); zLine(pz([bx - 5, cy, 3.9]), pz([m0.x, cy, m0.h * .72]), C);
  zLine(pz(tip), pz([bx - .4, cy, -.6]), C);
  for (const sd of [-1, 1]) zLine(pz([bx - 4, cy, 3.5]), pz([bx + 2.2, cy + sd * SEA.hwAt(s, s.hl - 2.2), .9]), C);
  // 선수상: 금테 두른 커다란 해골, 아래로 장식 기둥
  const fx = bx - .55, fz = .2;
  capsule([bx + .3, cy, -1.1], [fx, cy, fz], .32, .24, () => [70, 50, 34], 'wood');
  sphere(fx - .2, cy, fz + .35, .46, BONE_W, 'solid');
  for (const sd of [-1, 1]) sphere(fx - .52, cy + sd * .17, fz + .42, .12, [24, 18, 16], 'solid');
  sphere(fx - .62, cy, fz + .22, .06, [24, 18, 16], 'solid');
  capsule([fx - .45, cy - .2, fz + .02], [fx - .45, cy + .2, fz + .02], .1, .1, () => BONE_W, 'solid');
  for (const sd of [-1, 1]) taper([fx - .1, cy + sd * .38, fz + .7], [fx + .2, cy + sd * .85, fz + 1.25], .1, .02, BRASS, 'gloss');   // 금빛 뿔
  // 닻: 가까운 쪽 뱃머리, 닻걸이 나무에 매달려요
  const ax = bx + 5, ay = cy + SEA.hwAt(s, s.hl - 5) + .1, cx = ay + .9;
  capsule([ax, ay - .4, .75], [ax, cx, .8], .12, .1, () => WD, 'wood');
  const top = [ax, cx, .5], foot = [ax, cx, -1.05];
  capsule(top, foot, .07, .07, () => IRON, 'solid');
  for (const sd of [-1, 1]) { capsule(foot, [ax + sd * .42, cx, -.75], .07, .06, () => IRON, 'solid'); taper([ax + sd * .42, cx, -.75], [ax + sd * .5, cx, -.48], .12, .04, IRON, 'solid'); }
  capsule([ax - .32, cx, .32], [ax + .32, cx, .32], .05, .05, () => IRON, 'solid');
  for (let k = 0; k < 7; k++) sphere(ax - .05 - k * .03, cx - .02, .62 - k * .26, .05, [70, 68, 74], 'solid');   // 사슬
}
// 갑판에 엎어 둔 보트: 받침 둘 위에 뒤집혀 용골이 위로
function skiff(q) {
  const sh = { hl: q.hl, hb: q.hb, bow: .4, round: true, stern: .2 };
  for (const dx of [-1.8, 1.8]) obb([q.x + dx, q.y, .21], [.18, 0, 0], [0, q.hb + .25, 0], [0, 0, .21], WD, 'wood');
  for (let z = .42; z <= 1.22; z += .07) {
    const k = Math.sqrt(Math.max(0, 1 - ((z - .42) / .86) ** 2));
    for (let u = -q.hl; u <= q.hl; u += .16) { const w = SEA.hwAt(sh, u) * k; if (w < .05) continue; for (const sd of [-1, 1]) sphere(q.x - u, q.y + sd * w, z, .11, z < .5 ? [150, 110, 70] : Math.abs(z - .8) < .05 ? [120, 40, 34] : [92, 66, 44], 'solid'); }
  }
  for (let u = -q.hl + .3; u <= q.hl - .3; u += .3) { const w = SEA.hwAt(sh, u) * .5; capsule([q.x - u, q.y - w, 1.18], [q.x - u, q.y + w, 1.18], .12, .12, () => [92, 66, 44], 'solid'); }
  capsule([q.x - q.hl + .1, q.y, 1.32], [q.x + q.hl - .1, q.y, 1.32], .08, .08, () => WD, 'solid');   // 용골
  castShadow(q.x, q.y, .8, 1.5);
}
// 배 종: 두 기둥 사이 놋쇠 종과 줄
function bell(q) {
  for (const sd of [-1, 1]) capsule([q.x, q.y + sd * .45, 0], [q.x, q.y + sd * .45, 1.6], .07, .07, () => WM, 'solid');
  capsule([q.x, q.y - .56, 1.62], [q.x, q.y + .56, 1.62], .08, .08, () => WD, 'solid');
  capsule([q.x, q.y, 1.5], [q.x, q.y, .98], .2, .3, () => BRASS, 'gloss');
  sphere(q.x, q.y, .9, .07, [120, 90, 40], 'solid');
  rope([q.x, q.y, .9], [q.x + .35, q.y + .25, .45], .05, ROPE);
  castShadow(q.x, q.y, .9, .4);
}
// 칸막이 난간: 선장의 방 문(game.js 문 기둥) 양옆에서 뱃전까지. 굵은 기둥마다 등
function bulkhead(s) {
  const cy = s.y, xb = MAP.bossGate.x, w1 = SEA.hwAt(s, s.x - xb) - .15, w0 = GATE_HS + 1.3, Hr = 1.05;
  for (const sd of [-1, 1]) {
    for (let w = w0; w <= w1; w += .42) { capsule([xb, cy + sd * w, 0], [xb, cy + sd * w, Hr], .06, .06, () => WL, 'solid'); sphere(xb, cy + sd * w, Hr * .48, .1, WM, 'solid'); }
    capsule([xb, cy + sd * w0, Hr], [xb, cy + sd * w1, Hr], .09, .09, () => WM, 'wood');
    capsule([xb, cy + sd * w0, .12], [xb, cy + sd * w1, .12], .08, .08, () => WD, 'wood');
    for (let w = w0; w <= w1 + .01; w += (w1 - w0) / 3) {
      capsule([xb, cy + sd * w, 0], [xb, cy + sd * w, 1.4], .13, .12, () => WM, 'wood'); sphere(xb, cy + sd * w, 1.48, .14, BRASS, 'gloss');
      castShadow(xb, cy + sd * w, .8, .2);
    }
    const lw = w0 + (w1 - w0) / 3;   // 등 하나씩
    lantern(xb - .25, cy + sd * lw, 1.75, .9);
  }
}
function lantern(x, y, z, sc = 1) {
  obb([x, y, z], [.15 * sc, 0, 0], [0, .15 * sc, 0], [0, 0, .2 * sc], [40, 32, 28], 'solid');
  sphere(x, y, z, .13 * sc, [255, 206, 120], 'gloss');
  sphere(x, y, z + .26 * sc, .1 * sc, BRASS, 'gloss');
  glowSpots.push({ x, y, z, c: 3, ph: x * 3 + y });
  fires.push({ x, y, z: z - .08, small: true, ph: (x * 7 + y) | 0 });
}
// 키(조타륜): 받침대 위 바퀴, 손잡이 열 개
function helm(q) {
  const { x, y } = q, zc = 1.3, r = .66;
  obb([x + .05, y, .45], [.22, 0, 0], [0, .22, 0], [0, 0, .45], WM, 'wood');
  capsule([x - .2, y, zc], [x + .25, y, zc], .07, .07, () => WD, 'solid');
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, b = (k + 1) / 16 * TAU; capsule([x - .22, y + Math.cos(a) * r, zc + Math.sin(a) * r], [x - .22, y + Math.cos(b) * r, zc + Math.sin(b) * r], .055, .055, () => WM, 'solid'); }
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; capsule([x - .22, y, zc], [x - .22, y + Math.cos(a) * (r + .24), zc + Math.sin(a) * (r + .24)], .04, .05, () => WL, 'solid'); }
  sphere(x - .24, y, zc, .12, BRASS, 'gloss');
  obb([x - 1.1, y, .5], [.2, 0, 0], [0, .2, 0], [0, 0, .5], WD, 'wood'); sphere(x - 1.1, y, 1.08, .2, BRASS, 'gloss');   // 나침반 함
  castShadow(x, y, 1, .6);
}
// 작은 배: 뱃전 띠(보트는 노걸이·가로대·노), 상선은 돛대와 찢긴 돛
function boat(h, P) {
  const s = h.s;
  if (s.kind === 'longboat') {
    bulwark(h, { H: .26, step: .5, inset: .06, cap: WL, post: WM, mid: false, every: 2, gaps: plankGaps(h) });
    for (const u of [-s.hl * .45, 0, s.hl * .42]) { const w = SEA.hwAt(s, u) - .12; obb(at3(h, u, 0, .3), [h.c * .17, h.n * .17, 0], [-h.n * w, h.c * w, 0], [0, 0, .05], WL, 'wood'); }
    for (const sd of [-1, 1]) { const a = at3(h, -s.hl * .6, sd * (SEA.hwAt(s, 0) - .25), .45), b = at3(h, s.hl * .75, sd * (SEA.hwAt(s, 0) - .3), .42); capsule(a, b, .045, .045, () => WL, 'solid'); obb(at3(h, s.hl * .78, sd * (SEA.hwAt(s, 0) - .3), .42), [h.c * .3, h.n * .3, 0], [-h.n * .09, h.c * .09, 0], [0, 0, .02], WL, 'wood'); }
    return;
  }
  if (s.kind === 'hunter') {
    bulwark(h, { H: .72, step: .55, inset: .1, cap: [60, 110, 160], post: [210, 196, 160], every: 2, gaps: plankGaps(h) });
    obb(at3(h, -s.hl + 1.4, 0, .4), [h.c * .9, h.n * .9, 0], [-h.n * 1.1, h.c * 1.1, 0], [0, 0, .4], [196, 186, 160], 'wood');   // 작은 선실
    obb(at3(h, -s.hl + 1.4, 0, .84), [h.c * 1, h.n * 1, 0], [-h.n * 1.25, h.c * 1.25, 0], [0, 0, .05], [60, 100, 150], 'wood');
    lantern(...at3(h, -s.hl + .4, 0, 1.6), .9);
  } else if (s.kind === 'cog') {
    bulwark(h, { H: .7, step: .6, inset: .12, solid: 'far', bowSolid: 2, wall: [120, 94, 60], cap: [70, 110, 80], post: [120, 94, 60], gaps: plankGaps(h) });
  }
  for (const m of P.boatMasts) if (m.b === s) {
    const { x, y } = m, mh = m.h;
    taper([x, y, 0], [x, y, mh], .22, .12, WM, 'wood');
    capsule([x, y - 3.2, mh * .62], [x, y + 3.2, mh * .62], .1, .07, () => WD, 'solid');
    if (s.kind === 'hunter') {   // 앞뒤 돛: 붐에 접어 묶은 크림색 돛
      capsule([x, y, 1.4], [x + s.hl * .85, y, 1.3], .09, .08, () => WD, 'solid');
      capsule([x + .2, y, 1.62], [x + s.hl * .8, y, 1.55], .18, .16, () => [222, 210, 178], 'cloth');
      capsule([x + .1, y - 2.9, mh * .62 - .22], [x + .1, y + 2.9, mh * .62 - .22], .16, .16, () => [222, 210, 178], 'cloth');
    } else sail([x + .1, y - 3, mh * .62], [x + .1, y + 3, mh * .62], [x + .1, y - 3, 1.6], [x + .1, y + 3, 1.6], .5, -1, 0, [176, 150, 110], { torn: true, seed: 7, panels: 4 });
    const C = rgb(...ROPE_D);
    for (const sd of [-1, 1]) for (const dx of [-.5, .5]) zLine(pz([x, y + sd * .15, mh * .6]), pz([x + dx, y + sd * (SEA.hwAt(s, s.x - x) - .2), .7]), C);
    zLine(pz([x, y, mh]), pz(at3(h, s.hl, 0, .6)), C); zLine(pz([x, y, mh]), pz(at3(h, -s.hl, 0, .7)), C);
    for (let z = 1; z < mh; z += 1.5) castShadow(x, y, z, .25);
  }
}
DN.decorateSea = (lo, hi, inView) => {
  const P = MAP.seaPlan, H = hulls(), G0 = H[0], s = G0.s, cy = s.y;
  if (!P) return;
  swayOn = false;
  // 큰 배 뱃전: 건널판 자리와 먼 쪽 대포 자리는 비워 둬요
  const gaps = plankGaps(G0);
  // 앞·뒤 갑판은 뱃전이 높아요(앞 망루·뒤 선루처럼): 먼 쪽 널벽 1.6, 가까운 쪽 난간 1.15
  const castle = u => u > s.hl - 20 || s.x - u > P.xb - 1.5;
  bulwark(G0, { H: .95, step: .7, inset: .12, solid: 'far', bowSolid: 4, gaps, every: 1, Hf: (u, solid) => castle(u) ? (solid ? 1.6 : 1.15) : (solid ? .95 : .9) });
  for (let u = -s.hl + 4; u < s.hl - 3; u += 7.5) if (castle(u)) lantern(...at3(G0, u, SEA.hwAt(s, u) - .45, 1.95), 1.1);
  for (const h of H) if (h !== G0) boat(h, P);
  // 갑판 위
  for (const q of P.hatches) {   // 해치 턱
    for (const sd of [-1, 1]) { obb([q.x, q.y + sd * (q.hy - .1), .1], [q.hx, 0, 0], [0, .1, 0], [0, 0, .1], WD, 'wood'); obb([q.x + sd * (q.hx - .1), q.y, .1], [.1, 0, 0], [0, q.hy, 0], [0, 0, .1], WD, 'wood'); }
  }
  P.masts.forEach((m, k) => mast(m, k < 2));
  // 돛대 사이 버팀줄
  const C = rgb(...ROPE_D), [m0, m1, m2] = P.masts;
  zLine(pz([m1.x, cy, m1.h - .2]), pz([m0.x, cy, m0.h * .78]), C); zLine(pz([m2.x, cy, m2.h - .2]), pz([m1.x, cy, m1.h * .7]), C);
  zLine(pz([m1.x, cy, m1.h * .55]), pz([m0.x, cy, m0.h * .4]), C);
  bow(G0);
  if (P.skiff) skiff(P.skiff);
  if (P.bell) bell(P.bell);
  for (const g of P.guns) gun(g);
  for (const b of P.balls) balls(b.x, b.y);
  for (const b of P.barrels) barrel(b.x, b.y, b.r, b.h, b.lie);
  for (const c of P.crates) crate(c);
  for (const c of P.coils) coil(c.x, c.y, c.r);
  bulkhead(s);
  helm(P.helm);
  // 배꼬리: 큰 등 셋(가운데가 가장 커요), 깃대
  const sx = s.x + s.hl;
  for (const sd of [-1, 0, 1]) { const w = sd ? SEA.hwAt(s, -s.hl + .9) - .5 : 0, x = sx - (sd ? .9 : .35), y = cy + sd * w; capsule([x, y, 1.1], [x, y, sd ? 2.3 : 2.7], .08, .08, () => IRON, 'solid'); lantern(x, y, sd ? 2.6 : 3.1, sd ? 1.6 : 2.2); }
  capsule([sx - .1, cy + .5, 1.1], [sx + .6, cy + .5, 5.5], .08, .06, () => WD, 'solid');
  // 묶어 둔 배를 매는 밧줄: 뱃머리·뱃꼬리에서 큰 배 뱃전으로
  for (const h of H) if (h !== G0) {
    const b = h.s, sd = b.y > cy ? 1 : -1, ry = cy + sd * (SEA.hwAt(s, s.x - b.x) - .1);
    for (const u of [b.hl - .4, -b.hl + .5]) { const p = at3(h, u, 0, .5); rope(p, [p[0] + (u > 0 ? -1.4 : 1.4), ry, .95], .5, ROPE); }
  }
  swayOn = true;
};
// 건널판: 양끝 기둥과 늘어진 손줄, 아래 받침 (game.js buildBridges가 불러요)
DN.buildPlank = (b, at, L, W2) => {
  for (const sd of [-1, 1]) capsule(at(-L + .4, sd * (GANG_W - .14), -.1), at(L - .4, sd * (GANG_W - .14), -.1), .08, .08, () => WD, 'solid');
  for (const su of [-1, 1]) for (const sd of [-1, 1]) { const q = at(su * (L - 1.2), sd * (GANG_W - .04), 0); capsule(q, [q[0], q[1], 1], .06, .055, () => WM, 'solid'); sphere(q[0], q[1], 1.02, .07, ROPE, 'solid'); }
  for (const sd of [-1, 1]) rope(at(-(L - 1.2), sd * (GANG_W - .04), .98), at(L - 1.2, sd * (GANG_W - .04), .98), .3, ROPE);
};

/* ---------- 8. 볼거리: 노획한 화물 더미 · 갑판 화덕 · 닻 감는 고패 ---------- */
const po0 = DN.poiObstacles, bp0 = DN.buildPoi;
DN.poiObstacles = p => {
  if (!MAP.sea) return po0(p);
  const R = mapRng(p.seed);
  if (p.type === 'cargo') { p.a = R() * TAU; p.bits = []; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + R() * .5, d = .9 + R() * .9; p.bits.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, R()]); } OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: 1.5 }); }
  else if (p.type === 'galley') OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, hx: 1.05, hy: .75 });
  else if (p.type === 'capstan') OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: .7 });
};
DN.buildPoi = p => {
  if (!MAP.sea) return bp0(p);
  const R = mapRng(p.seed + 3);
  if (p.type === 'cargo') {   // 상선에서 빼앗은 짐: 상자 더미, 자루, 쏟아진 금화와 은잔, 묶인 상선 깃발
    for (const [x, y, r] of p.bits || []) {
      if (r < .45) crate({ x, y, s: .32 + r * .2, h: .64 + r * .4, two: r < .2 });
      else if (r < .75) barrel(x, y, .3, .8, r > .68 ? r * 9 : null);
      else { sphere(x, y, .3, .34, [176, 152, 110], 'cloth'); sphere(x + .1, y - .05, .62, .16, [150, 126, 90], 'cloth'); }
    }
    obb([p.x, p.y, .32], [.5, 0, 0], [0, .34, 0], [0, 0, .32], [110, 62, 40], 'wood');   // 열린 궤짝
    obb([p.x - .3, p.y - .36, .78], [.5, 0, 0], [0, .06, 0], [0, 0, .3], [110, 62, 40], 'wood');
    for (let k = 0; k < 26; k++) { const a = R() * TAU, d = R() * .9; sphere(p.x + Math.cos(a) * d * .5, p.y + Math.sin(a) * d * .36, .6 + (1 - d) * .18, .07, k % 5 ? [236, 196, 80] : [255, 236, 150], 'gloss'); }
    for (let k = 0; k < 9; k++) { const a = R() * TAU, d = .7 + R() * .8; sphere(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, .04, .07, [236, 196, 80], 'gloss'); }
    sphere(p.x + .7, p.y + .4, .2, .1, [206, 210, 220], 'gloss'); capsule([p.x + .7, p.y + .4, .1], [p.x + .7, p.y + .4, .28], .04, .03, () => [190, 196, 206], 'gloss');
    glowSpots.push({ x: p.x, y: p.y, z: .75, c: 3, ph: p.seed % 7 });
    castShadow(p.x, p.y, .5, 1.4);
  } else if (p.type === 'galley') {   // 벽돌 화덕과 쇠 굴뚝, 끓는 솥
    box(p.x - .9, p.y - .6, 0, p.x + .9, p.y + .6, .85, [150, 70, 50], 3);
    obb([p.x, p.y + .62, .35], [.4, 0, 0], [0, .03, 0], [0, 0, .2], [20, 12, 10], 'solid');
    fires.push({ x: p.x, y: p.y + .66, z: .2, small: true, ph: 3 });
    sphere(p.x - .3, p.y, 1.12, .36, [40, 38, 42], 'gloss'); capsule([p.x - .3, p.y - .36, 1.3], [p.x - .3, p.y + .36, 1.3], .04, .04, () => BRASS, 'solid');
    sphere(p.x - .3, p.y, 1.36, .28, [160, 120, 70], 'solid');   // 국
    capsule([p.x + .5, p.y - .3, .85], [p.x + .5, p.y - .3, 2.6], .12, .11, () => IRON, 'solid'); sphere(p.x + .5, p.y - .3, 2.65, .18, IRON, 'solid');
    capsule([p.x - .3, p.y + .1, 1.3], [p.x - .7, p.y + .5, 1.9], .03, .03, () => WL, 'solid');
    glowSpots.push({ x: p.x, y: p.y + .7, z: .35, c: 3, ph: 1 });
    p.smoke = [p.x + .5, p.y - .3, 2.8];
    castShadow(p.x, p.y, .8, 1.1);
  } else if (p.type === 'capstan') {   // 닻 감는 고패: 북통에 감긴 사슬, 손잡이 여섯
    capsule([p.x, p.y, 0], [p.x, p.y, .9], .46, .4, z => Math.abs(z - .45) < .1 ? IRON : WM, 'wood');
    obb([p.x, p.y, .95], [.55, 0, 0], [0, .55, 0], [0, 0, .07], WD, 'wood', true);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; capsule([p.x + Math.cos(a) * .5, p.y + Math.sin(a) * .5, .85], [p.x + Math.cos(a) * 1.7, p.y + Math.sin(a) * 1.7, .88], .05, .05, () => WL, 'solid'); }
    for (let z = .2; z < .7; z += .12) for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + z * 3; sphere(p.x + Math.cos(a) * .48, p.y + Math.sin(a) * .48, z, .06, [70, 68, 74], 'solid'); }
    for (let k = 0; k < 8; k++) sphere(p.x - .6 - k * .3, p.y + .2 + k * .05, .06, .07, [70, 68, 74], 'solid');   // 갑판으로 늘어진 사슬
    castShadow(p.x, p.y, .6, .7);
  }
};

/* ---------- 9. 하늘: 갈매기 · 매 프레임 그림: 펄럭이는 깃발, 화덕 연기 ---------- */
DN.SKY = Object.assign(DN.SKY || {}, {
  sea() {
    if (STILL) return;
    const t = G.time, a = [], b = [];
    for (let k = 0; k < 7; k++) {   // 갈매기: 크게 돌며 미끄러지다 가끔 날갯짓
      const ph = t * (.05 + hash(k, 2) * .04) + hash(k, 1) * TAU, cx = hash(k, 3) * W, cy = hash(k, 4) * H * .7;
      const x = ((cx + Math.cos(ph) * 120 + t * 8) % (W + 40) + W + 40) % (W + 40) - 20, y = cy + Math.sin(ph * 1.3) * 40, flap = Math.sin(t * 9 + k * 3) > .2 && Math.sin(t * .7 + k) > 0 ? -1 : 0;
      for (const sd of [-1, 1]) for (let j = 1; j <= 3; j++) (j === 3 ? b : a).push([(x + sd * j) | 0, (y - (j === 1 ? 0 : j === 2 ? 1 + flap : 1 + flap * 2)) | 0]);
      a.push([x | 0, (y + 1) | 0]);
    }
    drawDots(a, rgb(236, 240, 244)); drawDots(b, rgb(70, 74, 86));
  },
});
// 깃발: 깃대 꼭대기(x, y, z)에서 바람 쪽(+x)으로 펄럭여요. 해골 깃발·긴 깃
function flag(f, t) {
  const L = f.L, H0 = f.H, nu = Math.ceil(L * S * 1.3), nv = Math.max(2, Math.ceil(H0 * S * 1.4)), ramp = rampOf(f.col), st = f.stripe ? rgb(...f.stripe) : 0;
  const dx = .94, dy = .34;   // 바람
  for (let i = 0; i <= nu; i++) {
    const a = i / nu, w = Math.sin(a * 3.6 - t * 7 + f.x) * a * .3, wz = Math.cos(a * 3.6 - t * 7 + f.x) * a * .06, sl = Math.cos(a * 3.6 - t * 7 + f.x);
    const hh = f.pen ? H0 * (1 - a * .85) : H0;
    for (let j = 0; j <= nv; j++) {
      const b = j / nv; if (f.pen && b * H0 > hh) continue;
      if (f.pen && a > .9 && Math.abs(b * H0 - hh / 2) < .08) continue;   // 갈라진 끝
      const x = f.x + dx * a * L - dy * w, y = f.y + dy * a * L + dx * w, z = f.z - b * H0 + wz;
      const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
      if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
      const k0 = iy * W + ix; if (p.d <= zb[k0]) continue; zb[k0] = p.d;
      let c = ramp[clamp(Math.round(2.2 + sl * 1.1 + (bayerAt(ix, iy) - .5) * .6), 0, 4)];
      if (st && Math.abs(b * H0 - hh / 2) < hh * .18) c = st;
      if (f.skull) { const m = skullMark((a - .42) * L / (H0 / 2.6), (b - .45) * 2.6); if (m) c = m === 2 ? ramp[0] : rgb(226, 218, 200); }
      pix[k0] = c;
    }
  }
  // 깃대 끝
  sphere(f.x, f.y, f.z + .1, .08, BRASS, 'gloss');
}
const dw0 = DN.drawWorld;
DN.drawWorld = () => {
  dw0(); if (!MAP.sea || !MAP.seaPlan) return;
  const t = STILL ? 0 : G.time, P = MAP.seaPlan, cam = G.player;
  for (const f of P.flags) { if (cam && Math.abs(f.x - cam.x) + Math.abs(f.y - cam.y) > 60) continue; flag(f, t); }
  for (const p of MAP.pois) if (p.smoke && !STILL) {   // 화덕 연기
    const pts = [], pts2 = [];
    for (let k = 0; k < 10; k++) { const e = (t * .35 + k / 10) % 1, q = project(p.smoke[0] + e * 1.4 + Math.sin(t + k) * .15, p.smoke[1] + e * .5, p.smoke[2] + e * 3); (e < .5 ? pts : pts2).push([q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0]); }
    drawDots(pts, rgb(150, 146, 140)); drawDots(pts2, rgb(110, 108, 106));
  }
};

/* ---------- 10. 마을 나루터의 우리 배 (해적 사냥선): 강에 띄운 날렵한 외돛배와 부두로 걸친 건널판 ---------- */
DN.buildHunter = Hn => {
  const yaw = Hn.yaw, ca = Math.cos(yaw), sa = Math.sin(yaw), px = -sa, py = ca, hl = 6, fb = .95, shape = { hl, hb: 2.05, bow: .36, stern: .2 };
  const P = (u, v, z) => [Hn.x + ca * u + px * v, Hn.y + sa * u + py * v, z];
  swayOn = false;
  for (let z = 0; z <= fb + .001; z += .09) {   // 선체: 높이마다 둘레를 공으로 (물 닿는 데는 좁게)
    const k = .8 + .2 * Math.sqrt(z / fb), col = z < .42 ? [30, 48, 86] : Math.abs(z - .66) < .06 ? [50, 90, 150] : z > fb - .06 ? [150, 114, 76] : [214, 206, 184];
    for (let u = -hl; u <= hl; u += .18) { const w = SEA.hwAt(shape, u) * k; if (w < .04) continue; for (const sd of [-1, 1]) sphere(...P(u, sd * w, z), .12, col, 'solid'); }
    const w0 = SEA.hwAt(shape, -hl + .01) * k; for (let v = -w0; v <= w0; v += .16) sphere(...P(-hl, v, z), .12, col, 'solid');
  }
  for (let u = -hl; u < hl - .2; u += .36) { const w = SEA.hwAt(shape, u + .18) * .98; obb(P(u + .18, 0, fb), [ca * .19, sa * .19, 0], [px * w, py * w, 0], [0, 0, .04], [176, 146, 104], 'wood'); }
  for (const sd of [-1, 1]) { let prev = null; for (let u = -hl + .2; u <= hl - .3; u += .5) { const p = P(u, sd * (SEA.hwAt(shape, u) - .08), fb + .55); if (prev) capsule(prev, p, .05, .05, () => [60, 110, 160], 'solid'); capsule([p[0], p[1], fb], p, .045, .045, () => [214, 206, 184], 'solid'); prev = p; } }
  // 돛대·붐·접은 돛·기움 돛대
  const m = P(.8, 0, fb), mh = 8.4;
  taper(m, [m[0], m[1], fb + mh], .2, .1, WM, 'wood');
  capsule(P(.8, 0, fb + 1.2), P(-hl + .3, 0, fb + 1.1), .08, .07, () => WD, 'solid');
  capsule(P(.6, 0, fb + 1.42), P(-hl + .5, 0, fb + 1.34), .17, .14, () => [222, 210, 178], 'cloth');
  capsule(P(.8, -2.6, fb + mh * .64), P(.8, 2.6, fb + mh * .64), .09, .07, () => WD, 'solid');
  capsule(P(.9, -2.4, fb + mh * .64 - .2), P(.9, 2.4, fb + mh * .64 - .2), .15, .15, () => [222, 210, 178], 'cloth');
  taper(P(hl - 1, 0, fb + .3), P(hl + 2.6, 0, fb + 1.4), .12, .06, WM, 'wood');
  const C = rgb(...ROPE_D);
  zLine(pz([m[0], m[1], fb + mh]), pz(P(hl + 2.6, 0, fb + 1.4)), C); zLine(pz([m[0], m[1], fb + mh]), pz(P(-hl, 0, fb + .6)), C);
  for (const sd of [-1, 1]) for (const du of [-.5, .5]) zLine(pz([m[0], m[1], fb + mh * .6]), pz(P(.8 + du, sd * 1.9, fb + .5)), C);
  // 선실·등·깃
  obb(P(-hl + 1.6, 0, fb + .38), [ca * .9, sa * .9, 0], [px * 1, py * 1, 0], [0, 0, .38], [196, 186, 160], 'wood');
  obb(P(-hl + 1.6, 0, fb + .8), [ca * 1, sa * 1, 0], [px * 1.15, py * 1.15, 0], [0, 0, .05], [60, 100, 150], 'wood');
  lantern(...P(-hl + .3, 0, fb + 1.5), .9);
  for (let k = 0; k < 10; k++) { const a = k / 10, q = P(.8 + a * 2.2, 0, fb + mh - a * .4 - (k & 1) * .06); for (let j = 0; j < 3; j++) sphere(q[0], q[1], q[2] - j * .12 * (1 - a), .07, j === 1 ? [236, 226, 190] : [40, 120, 160], 'cloth'); }   // 긴 깃 (멈춘 채)
  // 건널판: 뱃전에서 부두로
  const a = P(0, 2.05, fb + .05), b = [Hn.gx, a[1], .08], gl = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, gx = (b[0] - a[0]) / (2 * gl), gy = (b[1] - a[1]) / (2 * gl);
  obb([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [gx * gl, gy * gl, (b[2] - a[2]) / 2], [-gy * .55, gx * .55, 0], [0, 0, .05], [150, 118, 80], 'wood');
  for (const sd of [-1, 1]) rope([a[0] - gy * sd * .55, a[1] + gx * sd * .55, a[2] + .8], [b[0] - gy * sd * .55, b[1] + gx * sd * .55, .9], .2, ROPE);
  for (let u = -hl + .5; u <= hl - .5; u += 1.6) castShadow(...P(u, 0, 0).slice(0, 2), .2, 1.6);
  swayOn = true;
};
})();

/* ======================================================================================================
   검은 돛 해적단 (지역 12): 칼잡이 · 총잡이 · 작살잡이 · 갑판 박격포 · 물에 빠진 선원 · 정예 포수장 — 표·소리·몸·무기·그리기
   사람은 주인공과 같은 키(사람 몸틀 pirBody: 두 마디 다리·팔 IK, 줄무늬 셔츠·코트 자락·띠·모자), 선장은 brute 몸으로 크게
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
const PIR = DN.PIR = new Set(['pcutlass', 'pgunner', 'pharpoon', 'pcannon', 'pdrowned', 'pmaster']);
Object.assign(DN.MOBS, {
  pcutlass: { hp: .8, r: .5 },
  pgunner: { hp: .62, r: .5 },
  pharpoon: { hp: .9, r: .52 },
  pcannon: { hp: .8, r: .72, xp: .6 },
  pdrowned: { hp: .42, r: .48, xp: .3, noLoot: true },
});
Object.assign(DN.MOB_NAMES, { pcutlass: '해적 칼잡이', pgunner: '해적 총잡이', pharpoon: '해적 작살잡이', pcannon: '갑판 박격포', pdrowned: '물에 빠진 선원', pmaster: '포수장' });
DN.ELITE[12] = { dn: 'pmaster', name: '포수장', r: .95 };
Object.assign(DN.MOB_SCALE, { pcutlass: 1.2, pgunner: 1.2, pharpoon: 1.22, pdrowned: 1.2, pcannon: 1.15 });   // 주인공보다 조금 크게 (포수장은 정예 1.25)
// 크게 그린 몸의 한 점(총구·손)을 세상 좌표로: 그림 밖에서 쓰는 자리(총알·밧줄)가 그림과 맞게
const msPt = q => { const M = typeof MOBSCALE !== 'undefined' && MOBSCALE; return M ? [M.x + (q[0] - M.x) * M.k, M.y + (q[1] - M.y) * M.k, q[2] * M.k] : q; };
// 소리 (12/3, tools/dnsfx.py: 수발총·대포·포탄 휘파람·나무 삐걱·앵무새·물 튀김 합성 + 뱃사람 기합·웃음·물에 빠진 선원 신음 녹음 + 기존 샘플 겹침)
Object.assign(DN.SFX, {
  pir_yell: { L: [[['pir_yell'], .42]], syn: 0, rate: [.9, 1.1] },
  pir_laugh: { L: [[['pir_laugh'], .42]], syn: 0, rate: [.92, 1.06] },
  pir_die: { L: [[['pir_die'], .5], [['land_thud'], .3, .35, .9]], syn: 0, rate: [.9, 1.08] },
  pistol: { L: [[['pistol'], .62], [['sk_smoke'], .14, .02, 1.2]], syn: 0, rate: [.94, 1.06] },
  pistol_cock: { L: [[['latch'], .34, 0, 1.35], [['belt'], .16, .06, 1.4]], syn: 0, rate: [.95, 1.08] },
  ramrod: { L: [[['grind_metal'], .2, 0, 1.6], [['metal_step'], .18, .22, 1.3]], syn: 0, rate: [.95, 1.05] },
  ball_hit: { L: [[['imp_lh', 'imp_mh'], .45], [['crush'], .18, .01, 1.3]], syn: 0, rate: [.95, 1.1] },
  ball_miss: { L: [[['knife1'], .25, 0, 1.4], [['rubble'], .15, .01, 1.5]], syn: 0, rate: [.9, 1.15] },
  cutlass: { L: [[['swish_s', 'swish_m'], .45, 0, 1.05], [['blade_ring'], .16, .02, 1.2]], syn: 0, rate: [.92, 1.1] },
  cutlass_hit: { L: [[['slash1', 'slash2'], .5], [['imp_ms'], .3]], syn: 0, rate: [.92, 1.08] },
  harpoon_throw: { L: [[['sk_throw'], .5], [['chain_rattle'], .26, .03, 1.2]], syn: 0, rate: [.95, 1.05] },
  harpoon_hit: { L: [[['knife1'], .5], [['imp_mh'], .35], [['chain_rattle'], .3, .05]], syn: 0, rate: [.95, 1.05] },
  cannon: { L: [[['cannon'], .72], [['boom'], .28, 0, .8]], syn: 0, rate: [.94, 1.04], duck: .35 },
  cball_fly: { L: [[['cball_whistle'], .38]], syn: 0, rate: [.95, 1.05] },
  cball_hit: { L: [[['boom'], .5], [['crush'], .4, .02], [['rubble'], .3, .03, 1.2]], syn: .2, rate: [.9, 1], duck: .3 },
  creak: { L: [[['wood_creak'], .32]], syn: 0, rate: [.85, 1.15] },
  parrot: { L: [[['parrot'], .48]], syn: 0, rate: [.94, 1.1] },
  splash: { L: [[['splash'], .5]], syn: 0, rate: [.9, 1.1] },
  drown_groan: { L: [[['drown_groan'], .45]], syn: 0, rate: [.9, 1.1] },
  drown_rise: { L: [[['splash'], .5, 0, .85], [['drown_groan'], .4, .25]], syn: 0, rate: [.92, 1.05] },
  anchor_swing: { L: [[['whoosh_big'], .5, 0, .8], [['chain_rattle'], .4, .02]], syn: 0, rate: [.92, 1.05] },
  anchor_slam: { L: [[['slam'], .55], [['clang_big'], .42, .01, .7], [['land_heavy'], .45]], syn: .2, rate: [.9, 1], duck: .3 },
  hook_throw: { L: [[['chain_rattle'], .5], [['whoosh_m'], .4, 0, .9]], syn: 0, rate: [.95, 1.05] },
});

const mul = (c, k) => [Math.min(255, c[0] * k | 0), Math.min(255, c[1] * k | 0), Math.min(255, c[2] * k | 0)];
const SKINS = [[226, 184, 146], [204, 152, 112], [170, 118, 82], [128, 88, 62]];
const IRON = [58, 56, 62], IRON2 = [96, 94, 102], BRASS = [214, 172, 84], WOOD = [116, 82, 52], WOOD2 = [84, 58, 38], ROPE = [176, 150, 106];
const SEAWEED = [[44, 82, 52], [62, 110, 66], [90, 140, 80]];
DN.PIR_C = { IRON, IRON2, BRASS, WOOD, WOOD2, ROPE };
const hv = (e, n) => hash(e.bob * 13.7 + n * 3.1, n * 7.7 + 1);

/* ---------- 사람 몸틀 (해적 모두·선장이 같이 써요) ----------
   o: k 크기, z 들림, C 색 { skin, skinD, shirt, stripe?, coat?, coatD?, trim?, pants, boot, bootT?, sash, hat, hair }, S 자세 { lean 숙임, crouch, hR·hL 손 목표 [앞, 옆, 높이],
   head 끄덕(+아래), look 고개 돌림, tw 허리 비틀기, legW 다리 벌림, footF 앞뒤로 벌린 발 }, run 걸음 크기, gait 걸음 박자, sq 눌림, peg 나무 의족(-1 왼발·1 오른발),
   bare 맨발, bareArms 걷은 팔, fat 배, hat 'bandana'|'tricorn'|'beanie'|'bald', beard, patch(-1·1 안대), earring, spin 몸 돌림 */
function pirBody(e, o) {
  const k = o.k || 1, fl = e.flash > 0, C = o.C, S = o.S, sq = o.sq == null ? 1 : o.sq, col = c => fl ? FLASH : c;
  const yaw = e.yaw + (o.spin || 0) + (S.tw || 0) * .45, fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx;
  const bx = o.x == null ? e.x : o.x, by = o.y == null ? e.y : o.y, z0 = o.z || 0, g = o.gait || 0, run = o.run || 0, cr = S.crouch || 0, lean = S.lean || 0;
  const P = (f, s, h) => [bx + (fx * f + sx * s) * k, by + (fy * f + sy * s) * k, z0 + h * k * sq];
  const BR = o.brute || 0, bob = Math.abs(Math.sin(g)) * .07 * run, hip = 1.1 - BR * .22 - cr * .4 + bob, fat = o.fat || 0;   // brute: 짧은 다리·넓은 어깨·굵은 팔 (선장)
  // 다리: 헐렁한 바지, 접어 올린 장화 (의족이면 나무 막대, 맨발이면 발가락)
  for (const sd of [-1, 1]) {
    const ph = g + (sd > 0 ? 0 : Math.PI), sw = Math.sin(ph) * .36 * run, lift = Math.max(0, Math.cos(ph)) * .24 * run, wide = .15 + (S.legW || 0) + cr * .07;
    const hp = P(-.02, sd * .13, hip), ft = P(sw + (S.footF || 0) * sd, sd * wide, .07 + lift);
    const ik = rwIK(hp, ft, (.56 - BR * .1) * k, (.55 - BR * .1) * k, [fx * .9 + sx * sd * .15, fy * .9 + sy * sd * .15, .15]), kn = ik.el;
    taper(hp, kn, (.135 + (o.baggy || 0) + BR * .05) * k, (.11 + BR * .03) * k, col(C.pants), 'cloth');
    if (o.peg === sd) {
      sphere(kn[0], kn[1], kn[2], .105 * k, col(C.pants), 'cloth');
      taper(kn, ft, .075 * k, .045 * k, col(WOOD), 'wood'); sphere(ft[0], ft[1], ft[2] - .02 * k, .05 * k, col(WOOD2), 'wood');
      continue;
    }
    if (o.bare) {
      taper(lerp3(hp, kn, .9), ft, .085 * k, .065 * k, col(C.skinD), 'solid');
      capsule([ft[0] - fx * .04 * k, ft[1] - fy * .04 * k, ft[2] - .02 * k], [ft[0] + fx * .15 * k, ft[1] + fy * .15 * k, ft[2] - .03 * k], .06 * k, .045 * k, () => col(C.skin), 'solid');
      continue;
    }
    taper(kn, ft, (.1 + BR * .03) * k, (.085 + BR * .03) * k, col(C.boot), 'leather');
    const cf = lerp3(kn, ft, .1); sphere(cf[0], cf[1], cf[2], (.125 + BR * .03) * k, col(C.bootT || mul(C.boot, 1.35)), 'leather');   // 장화 접힌 목
    capsule([ft[0] - fx * .05 * k, ft[1] - fy * .05 * k, ft[2] - .01 * k], [ft[0] + fx * .17 * k, ft[1] + fy * .17 * k, ft[2] - .025 * k], .075 * k, .06 * k, () => col(C.boot), 'leather');
  }
  // 몸통: 엉덩이 → 가슴 (줄무늬 셔츠는 높이마다 띠), 배
  const pel = P(lean * .12, 0, hip + .06), chest = P(lean * .5 + fat * .05, 0, hip + .58 + BR * .06 - lean * .08), nk = P(lean * .72, 0, hip + .86 + BR * .1 - lean * .18);
  const zk = k * sq, stripe = C.stripe ? z => col(Math.floor((z - z0) / zk * 8.5) & 1 ? C.stripe : C.shirt) : () => col(C.shirt);
  capsule(pel, chest, (.23 + fat * .08 + BR * .08) * k, (.25 + BR * .13) * k, C.bare ? () => col(C.skin) : stripe, C.bare ? 'solid' : 'cloth');
  if (BR) {   // 맨가슴: 두툼한 가슴 둘, 등 위 승모근, 문신
    for (const sd of [-1, 1]) { const q = P(lean * .5 + .2, sd * .17, hip + .74); sphere(q[0], q[1], q[2], .23 * k, col(C.skin), 'solid'); if (!fl && C.tat) partMarks(q, .23 * k, 11 + sd * 4, { cracks: 3, crackC: C.tat, wig: .6, len: 1.1 }); }
    const tr = P(lean * .45 - .12, 0, hip + .92); sphere(tr[0], tr[1], tr[2], .3 * k, col(C.skinD), 'solid');
  }
  if (fat) { const b = P(.12 + lean * .3 + fat * .06, 0, hip + .28); sphere(b[0], b[1], b[2], (.2 + fat * .1) * k, col(C.stripe ? C.shirt : C.shirt), 'cloth'); }
  if (C.vest) { capsule(P(lean * .1 - .03, 0, hip + .14), P(lean * .48 - .03, 0, hip + .6), .245 * k, .262 * k, () => col(C.vest), 'leather');
    capsule(P(lean * .14 + .2, 0, hip + .2), P(lean * .5 + .22, 0, hip + .66), .08 * k, .09 * k, stripe, 'cloth'); }
  if (C.coat) {   // 긴 코트: 몸통을 덮고, 앞섶이 열려 셔츠가 보이고, 금 테·단추, 뒷자락 둘이 무릎 아래까지
    capsule(P(lean * .1 - .03, 0, hip + .04), P(lean * .48 - .02, 0, hip + .62), .27 * k, .285 * k, () => col(C.coat), 'cloth');
    capsule(P(lean * .14 + .21, 0, hip + .16), P(lean * .5 + .23, 0, hip + .68), .085 * k, .1 * k, stripe, 'cloth');
    for (const sd of [-1, 1]) capsule(P(lean * .12 + .24, sd * .1, hip + .08), P(lean * .5 + .25, sd * .12, hip + .7), .03 * k, .03 * k, () => col(C.trim), 'gloss');
    for (let n = 0; n < 3; n++) for (const sd of [-1, 1]) { const q = P(lean * (.18 + n * .1) + .27, sd * .16, hip + .22 + n * .14); sphere(q[0], q[1], q[2], .03 * k, col(C.trim), 'gloss'); }
    const sw = Math.sin(g) * .08 * run;
    for (const sd of [-1, 1]) {
      taper(P(-.08, sd * .13, hip + .1), P(-.2 - run * .22 + sw * sd, sd * .2, Math.max(.3, hip - .7)), .17 * k, .12 * k, col(C.coat), 'cloth');
      taper(P(.12, sd * .15, hip + .06), P(.18 - run * .06 + sw * sd, sd * .21, Math.max(.4, hip - .52)), .12 * k, .085 * k, col(C.coatD || C.coat), 'cloth');
      const q = P(-.2 - run * .22 + sw * sd, sd * .2, Math.max(.3, hip - .7)); sphere(q[0], q[1], q[2] + .02 * k, .06 * k, col(C.trim), 'gloss');
    }
  }
  // 허리띠(띠 천) + 매듭에서 늘어진 두 끝, 쇠 버클 가죽띠
  for (let n = 0; n < 10; n++) { const a = n / 10 * TAU, q = P(lean * .1 + Math.cos(a) * (.24 + fat * .06), Math.sin(a) * .24, hip + .1); sphere(q[0], q[1], q[2], .085 * k, col(C.sash), 'cloth'); }
  { const sw = Math.sin(g) * .05 * run; for (const d of [0, .07]) taper(P(-.02, -.25, hip + .08), P(-.1 - run * .1 - d, -.3 + sw, hip - .38 + d * 2), .06 * k, .035 * k, col(C.sash), 'cloth'); }
  if (C.belt) { const q = P(lean * .1 + .25 + fat * .06, 0, hip + .2); capsule(P(lean * .1, .26, hip + .2), P(lean * .1, -.26, hip + .2), .045 * k, .045 * k, () => col(C.belt), 'leather'); sphere(q[0], q[1], q[2], .05 * k, col(BRASS), 'gloss'); }
  // 팔: 어깨 → 목표 손 자리 (두 마디 IK), 소매, 커프스, 손
  const sh = [], el = [], wr = [], U = [], hands = [S.hL, S.hR];
  for (let j = 0; j < 2; j++) {
    const sd = j ? 1 : -1, s0 = P(lean * .5 - .02, sd * (.3 + BR * .16), hip + .8 + BR * .1 - lean * .12), tg = hands[j], hd = P(tg[0], tg[1], tg[2]);
    const r = rwIK(s0, hd, (.4 + BR * .05) * k, (.38 + BR * .05) * k, [-fx * .3 + sx * sd * .6, -fy * .3 + sy * sd * .6, -.6]);
    const slv = C.coat || C.sleeve || C.shirt, bareA = o.bareArms;
    sphere(s0[0], s0[1], s0[2], (.115 + BR * .08) * k, col(bareA && !C.vest ? C.skin : C.vest && !C.coat ? C.vest : slv), bareA && !C.vest ? 'solid' : C.vest && !C.coat ? 'leather' : 'cloth');
    if (BR && !fl && C.tat) partMarks(s0, (.115 + BR * .08) * k, 5 + j * 7, { cracks: 2, crackC: C.tat, wig: .7, len: .9 });
    taper(s0, r.el, (.1 + BR * .06) * k, (.085 + BR * .05) * k, col(bareA ? C.skin : slv), bareA ? 'solid' : 'cloth');
    taper(r.el, r.wr, (.08 + BR * .055) * k, (.065 + BR * .04) * k, col(bareA || C.rolled ? C.skinD : slv), bareA || C.rolled ? 'solid' : 'cloth');
    if (BR) { const c = lerp3(r.el, r.wr, .72); sphere(c[0], c[1], c[2], .15 * k, col(C.cuff || [62, 44, 32]), 'leather'); }   // 가죽 손목 보호대
    if (C.coat) { const c = lerp3(r.el, r.wr, .78); sphere(c[0], c[1], c[2], .1 * k, col(C.coatD || C.coat), 'cloth'); const c2 = lerp3(r.el, r.wr, .7); sphere(c2[0], c2[1], c2[2], .095 * k, col(C.trim), 'gloss'); }
    if (!(o.hook && j === 0)) sphere(r.wr[0] + r.u[0] * .05 * k, r.wr[1] + r.u[1] * .05 * k, r.wr[2] + r.u[2] * .05 * k, (.075 + BR * .04) * k, col(C.skin), 'solid');
    sh.push(s0); el.push(r.el); wr.push(r.wr); U.push(r.u);
  }
  // 머리: 목 · 둥근 머리 · 코 · 눈 · 수염 · 안대 · 귀고리 · 모자
  const hy = yaw + (S.look || 0), hfx = Math.cos(hy), hfy = Math.sin(hy), hsx = -hfy, hsy = hfx;
  const head = P(lean * .8 + BR * .1 + (S.head || 0) * .06, 0, hip + 1.1 + BR * .1 - lean * .24 - Math.max(0, S.head || 0) * .05);
  const H = (f, s, h) => [head[0] + (hfx * f + hsx * s) * k, head[1] + (hfy * f + hsy * s) * k, head[2] + h * k * sq];
  taper(nk, head, .09 * k, .095 * k, col(C.skinD), 'solid');
  if (C.scarf) for (let n = 0; n < 8; n++) { const a = n / 8 * TAU, q = [nk[0] + (fx * Math.cos(a) + sx * Math.sin(a)) * .13 * k, nk[1] + (fy * Math.cos(a) + sy * Math.sin(a)) * .13 * k, nk[2] + .02 * k]; sphere(q[0], q[1], q[2], .075 * k, col(C.scarf), 'cloth'); }
  sphere(head[0], head[1], head[2], .2 * k, col(C.skin), o.hat === 'bald' ? 'gloss' : 'solid');
  taper(H(.16, 0, .01), H(.25, 0, -.05), .05 * k, .03 * k, col(C.skinD), 'solid');   // 코
  const eyeC = o.eye || [24, 18, 20];
  for (const sd of [-1, 1]) {
    if (o.patch === sd) continue;
    sphere(...H(.17, sd * .075, .045), .03 * k, fl ? FLASH : eyeC, o.eye ? 'glow' : 'solid');
    capsule(H(.165, sd * .04, .1), H(.155, sd * .12, .095), .022 * k, .02 * k, () => col(C.hair), 'solid');   // 눈썹
  }
  if (o.patch) {   // 안대와 끈
    sphere(...H(.17, o.patch * .075, .045), .052 * k, col([22, 18, 20]), 'leather');
    capsule(H(.14, o.patch * .12, .08), H(-.05, o.patch * .2, .13), .016 * k, .016 * k, () => col([30, 24, 26]), 'leather');
    capsule(H(.14, -o.patch * .04, .1), H(-.05, -o.patch * .2, .13), .016 * k, .016 * k, () => col([30, 24, 26]), 'leather');
  }
  if (o.beard === 3) {   // 덥수룩한 붉은 수염: 볼까지 덮고 가슴께로 부풀어 내려와요, 굵은 콧수염·짙은 눈썹
    for (const [f, s2, h, r] of [[.1, 0, -.12, .17], [.13, -.12, -.06, .1], [.13, .12, -.06, .1], [.12, 0, -.27, .15], [.1, -.1, -.22, .1], [.1, .1, -.22, .1], [.1, 0, -.4, .1]]) sphere(...H(f, s2, h), r * k, col(C.hair), 'fur');
    for (const sd of [-1, 1]) taper(H(.19, sd * .02, -.02), H(.15, sd * .2, -.1), .05 * k, .03 * k, col(C.hair), 'fur');
    for (const sd of [-1, 1]) capsule(H(.17, sd * .04, .11), H(.15, sd * .14, .12), .035 * k, .03 * k, () => col(C.hair), 'fur');
    if (!fl) partMarks(H(.1, 0, -.2), .2 * k, 17, { cracks: 3, crackC: mul(C.hair, .65), vert: true, wig: .3, len: .8 });
  } else if (o.beard) {   // 수염: 턱 밑 덩이 + 아래로 늘어진 끝 (땋은 가닥과 붉은 구슬)
    sphere(...H(.09, 0, -.13), .15 * k, col(C.hair), 'fur');
    for (const sd of [-1, 1]) sphere(...H(.12, sd * .1, -.06), .07 * k, col(C.hair), 'fur');
    capsule(H(.16, -.07, -.02), H(.17, .07, -.02), .03 * k, .03 * k, () => col(C.hair), 'fur');   // 콧수염
    if (o.beard > 1) for (const sd of [-1, 1]) { const a = H(.13, sd * .05, -.22), b = H(.15, sd * .07, -.42); taper(a, b, .045 * k, .025 * k, col(C.hair), 'fur'); sphere(...lerp3(a, b, .8), .035 * k, col([196, 50, 44]), 'gloss'); }
    else taper(H(.12, 0, -.2), H(.14, 0, -.34), .08 * k, .03 * k, col(C.hair), 'fur');
  } else if (o.stubble) sphere(...H(.07, 0, -.1), .14 * k, col(mul(C.skinD, .85)), 'solid');
  if (o.earring) sphere(...H(-.02, o.earring * .2, -.06), .028 * k, col(BRASS), 'gloss');
  if (o.hat === 'bandana') {   // 두건: 머리를 감싼 천, 뒤 매듭에서 두 끝이 펄럭여요
    sphere(...H(-.02, 0, .06), .207 * k, col(C.hat), 'cloth');
    const fl2 = Math.sin(G.time * 7 + e.bob) * .05 + run * .08;
    for (const sd of [-1, 1]) taper(H(-.19, sd * .03, .04), H(-.33 - fl2, sd * .08, -.12 + fl2 * .5), .05 * k, .025 * k, col(C.hat), 'cloth');
    if (C.hatDot) for (const [f, s2] of [[.08, -.12], [.02, .14], [-.1, .04]]) sphere(...H(f, s2, .18), .028 * k, col(C.hatDot), 'cloth');
  } else if (o.hat === 'beanie') {   // 털실 모자: 둥근 정수리, 접은 단
    sphere(...H(-.03, 0, .09), .2 * k, col(C.hat), 'cloth');
    for (let n = 0; n < 10; n++) { const a = n / 10 * TAU; sphere(...H(Math.cos(a) * .18, Math.sin(a) * .18, .03), .06 * k, col(mul(C.hat, .8)), 'cloth'); }
  } else if (o.hat === 'tricorn') tricorn(H, k, col(C.hat), col(C.trim || BRASS), o.feather && col(o.feather), o.big);
  else if (o.hat !== 'bald') sphere(...H(-.05, 0, .07), .195 * k, col(C.hair), 'fur');
  if (o.tail) taper(H(-.18, 0, .0), H(-.3 - run * .08, 0, -.3), .06 * k, .03 * k, col(C.hair), 'fur');   // 뒤로 묶은 머리
  castShadow(bx, by, z0 + .5 * k, .42 * k, 1, .4);
  return { P, H, head, k, fx, fy, sx, sy, sh, el, wr, U, hip, chest, nk, col };
}
DN.pirBody = pirBody;
// 삼각모: 정수리 + 세 귀퉁이를 올려 접은 챙(금 테), 깃털
function tricorn(H, k, c, trim, feather, big) {
  const R = big ? .4 : .34;
  sphere(...H(-.03, 0, .13), .19 * k, c, 'cloth');
  const cn = [0, 2.15, -2.15].map(a => H(Math.cos(a) * R + .02, Math.sin(a) * R, .16 + (a ? .05 : .03)));
  for (let i = 0; i < 3; i++) {
    const a = cn[i], b = cn[(i + 1) % 3], m = lerp3(a, b, .5); m[2] -= .05 * k;
    taper(a, m, .065 * k, .07 * k, c, 'cloth'); taper(m, b, .07 * k, .065 * k, c, 'cloth');
    capsule([a[0], a[1], a[2] + .045 * k], [m[0], m[1], m[2] + .05 * k], .022 * k, .022 * k, () => trim, 'gloss');
    capsule([m[0], m[1], m[2] + .05 * k], [b[0], b[1], b[2] + .045 * k], .022 * k, .022 * k, () => trim, 'gloss');
    const q = lerp3(H(-.02, 0, .12), cn[i], .55); sphere(q[0], q[1], q[2], .12 * k, c, 'cloth');
  }
  if (feather) { let p0 = H(-.08, .16, .26); for (let n = 1; n <= 4; n++) { const p1 = H(-.08 - n * .11, .18 + n * .05, .26 + n * .07 - n * n * .012); taper(p0, p1, (.06 - n * .01) * k, (.05 - n * .01) * k, feather, 'cloth'); p0 = p1; } }
}
DN.tricorn = tricorn;

/* ---------- 무기 ---------- */
const unit = v => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const add3 = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const armDir = (B, j) => unit([B.wr[j][0] - B.el[j][0], B.wr[j][1] - B.el[j][1], B.wr[j][2] - B.el[j][2]]);
const dirTo = (B, f, s, h) => unit([B.fx * f + B.sx * s, B.fy * f + B.sy * s, h]);
// 해적검: 금 손잡이 고리, 넓게 휜 날 (dir 날 방향, len 길이, bend 휘는 쪽)
function cutlass(B, j, dir, len, o = {}) {
  const k = B.k, w = B.wr[j], u = dir || armDir(B, j), side = o.flip ? -1 : 1;
  let bv = unit([u[1] * side, -u[0] * side, .35]); { const d = bv[0] * u[0] + bv[1] * u[1] + bv[2] * u[2]; bv = unit([bv[0] - u[0] * d, bv[1] - u[1] * d, bv[2] - u[2] * d]); }
  const g0 = add3(w, u, .08 * k);
  sphere(g0[0], g0[1], g0[2], .055 * k, B.col(o.guard || BRASS), 'gloss');
  capsule(add3(w, u, -.08 * k), g0, .03 * k, .03 * k, () => B.col(WOOD2), 'leather');
  capsule(g0, add3(add3(w, u, -.07 * k), bv, -.07 * k), .016 * k, .016 * k, () => B.col(o.guard || BRASS), 'gloss');   // 손등 고리
  let p0 = g0; const N = 4, L = len * k;
  for (let i = 1; i <= N; i++) {
    const t = i / N, p1 = add3(add3(g0, u, L * t), bv, -L * .16 * t * t);
    taper(p0, p1, (.05 - t * .012) * k * (o.w || 1), (.046 - t * .016) * k * (o.w || 1), B.col(o.blade || [214, 218, 226]), 'blade'); p0 = p1;
  }
  return p0;
}
// 수발총: 나무 손잡이와 검은 총신 (총구 자리를 돌려줘요)
function pistol(B, j, dir, big) {
  const k = B.k * (big ? 1.15 : 1), w = B.wr[j], u = dir || armDir(B, j);
  const a = add3(w, u, .03 * k), b = add3(w, u, .36 * k);
  capsule(add3([w[0], w[1], w[2] - .07 * k], u, -.06 * k), a, .04 * k, .035 * k, () => B.col(WOOD), 'wood');
  taper(a, b, .035 * k, .03 * k, B.col(IRON), 'gloss');
  sphere(a[0], a[1], a[2] + .02 * k, .03 * k, B.col(BRASS), 'gloss');
  return b;
}
// 작살: 긴 나무 자루, 미늘 둘 달린 쇠 촉
function harpoon(B, j, dir, back = .6, len = 1.5) {
  const k = B.k, w = B.wr[j], u = dir || armDir(B, j), a = add3(w, u, -back * k), b = add3(w, u, len * k);
  capsule(a, b, .034 * k, .03 * k, () => B.col(WOOD), 'wood');
  const t = add3(b, u, .3 * k); taper(b, t, .05 * k, .008 * k, B.col(IRON2), 'blade');
  let s = unit([u[1], -u[0], 0]);
  for (const sd of [-1, 1]) { const q = add3(b, u, .1 * k); taper(q, add3(add3(q, u, -.12 * k), s, sd * .09 * k), .025 * k, .008 * k, B.col(IRON2), 'blade'); }
  for (let n = 0; n < 3; n++) { const q = add3(b, u, -(.06 + n * .05) * k); sphere(q[0], q[1], q[2], .036 * k, B.col(ROPE), 'cloth'); }
  return t;
}
// 닻: 고리 r(위) → 자루 → 아래 갈고리 두 팔과 미늘, 위에 가로 막대
function anchor(top, up, side, k, col) {
  const bot = add3(top, up, -1.05 * k), u = unit(up), s = unit(side), w = unit([u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]);
  capsule(top, bot, .075 * k, .085 * k, () => col(IRON), 'gloss');
  capsule(add3(add3(top, u, -.14 * k), w, -.32 * k), add3(add3(top, u, -.14 * k), w, .32 * k), .055 * k, .055 * k, () => col(WOOD2), 'wood');   // 가로 막대
  for (let n = 0; n < 8; n++) { const a = n / 8 * TAU, q = add3(add3(top, u, (.08 + Math.cos(a) * .08) * k), s, Math.sin(a) * .08 * k); sphere(q[0], q[1], q[2], .03 * k, col(IRON2), 'gloss'); }   // 고리
  for (const sd of [-1, 1]) {
    let p0 = bot;
    for (let i = 1; i <= 3; i++) { const t = i / 3, a = t * 1.25, p1 = add3(add3(bot, s, sd * Math.sin(a) * .5 * k), u, (1 - Math.cos(a)) * .5 * k); taper(p0, p1, .085 * k, .07 * k, col(IRON), 'gloss'); p0 = p1; }
    taper(p0, add3(add3(p0, u, .16 * k), s, -sd * .04 * k), .12 * k, .02 * k, col(IRON2), 'blade');   // 미늘
  }
  sphere(bot[0], bot[1], bot[2], .1 * k, col(IRON), 'gloss');
  return bot;
}
DN.anchorArt = anchor;
// 쇠사슬: 두 점 사이 고리를 번갈아 (늘어짐 sag)
function chain(a, b, sag, k, col) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.min(40, L / (.14 * k) | 0));
  for (let i = 0; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * sag]; sphere(q[0], q[1], q[2], (i & 1 ? .028 : .036) * k, col(i & 1 ? IRON2 : IRON), 'gloss'); }
}
DN.chainArt = chain;
// 밧줄: 깊이 보는 선 (늘어짐 sag)
function rope(a, b, sag, c = rgb(...ROPE)) {
  const n = 10; let q0 = project(a[0], a[1], a[2]);
  for (let i = 1; i <= n; i++) { const t = i / n, q1 = project(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * sag); zLine(q0, q1, c, 1, .2); q0 = q1; }
}
DN.pirRope = rope;

/* ---------- 생김새: 몹마다 옷 색 (bob으로 골라요) ---------- */
const SHIRTS = [[[232, 224, 204], [170, 44, 40]], [[232, 224, 204], [44, 64, 112]], [[214, 200, 170], [66, 60, 58]]];
const BANDANAS = [[176, 40, 38], [40, 52, 96], [34, 30, 34], [190, 150, 60]];
const PANTS = [[74, 64, 58], [58, 66, 84], [96, 82, 64], [52, 48, 50]];
function lookOf(e) {
  if (e._look) return e._look;
  const sk = SKINS[Math.floor(hv(e, 1) * SKINS.length) % SKINS.length], skinD = mul(sk, .8), d = e.dn;
  const L = { C: { skin: sk, skinD, pants: PANTS[Math.floor(hv(e, 2) * 4) % 4], boot: [44, 34, 30], sash: [150, 36, 36], hair: [[40, 30, 24], [96, 62, 34], [30, 28, 32], [150, 120, 80]][Math.floor(hv(e, 3) * 4) % 4] }, o: {} };
  const C = L.C, o = L.o;
  if (d === 'pcutlass') {
    const s = SHIRTS[Math.floor(hv(e, 4) * 3) % 3]; Object.assign(C, { shirt: s[0], stripe: s[1], hat: BANDANAS[Math.floor(hv(e, 5) * 4) % 4], rolled: true, belt: [70, 50, 36] });
    if (hv(e, 6) < .35) C.hatDot = [236, 226, 200];
    Object.assign(o, { hat: 'bandana', peg: hv(e, 7) < .22 ? 1 : 0, patch: hv(e, 8) < .25 ? -1 : 0, earring: hv(e, 9) < .5 ? 1 : 0, beard: hv(e, 10) < .35 ? 1 : 0, stubble: true, bare: hv(e, 11) < .25, baggy: .03 });
  } else if (d === 'pgunner') {
    Object.assign(C, { shirt: [226, 218, 196], coat: [[40, 58, 92], [52, 74, 52], [92, 40, 40]][Math.floor(hv(e, 4) * 3) % 3], trim: BRASS, hat: [36, 30, 34], belt: [60, 44, 32], sash: [190, 160, 90], scarf: [226, 218, 196] });
    C.coatD = mul(C.coat, .75);
    Object.assign(o, { hat: 'tricorn', tail: true, earring: hv(e, 9) < .4 ? -1 : 0, beard: hv(e, 10) < .4 ? 1 : 0, stubble: true });
  } else if (d === 'pharpoon') {
    Object.assign(C, { shirt: [200, 186, 160], vest: [[90, 64, 44], [70, 60, 52]][Math.floor(hv(e, 4) * 2) % 2], hat: [[150, 50, 44], [80, 84, 92], [60, 90, 110]][Math.floor(hv(e, 5) * 3) % 3], belt: [60, 44, 32], sash: [60, 70, 90] });
    Object.assign(o, { hat: 'beanie', bareArms: true, beard: hv(e, 10) < .6 ? 1 : 0, stubble: true, earring: hv(e, 9) < .3 ? 1 : 0, fat: .3 });
  } else if (d === 'pdrowned') {
    const sk2 = [[132, 160, 150], [118, 146, 140], [146, 168, 154]][Math.floor(hv(e, 1) * 3) % 3];
    Object.assign(C, { skin: sk2, skinD: mul(sk2, .78), shirt: [120, 124, 110], stripe: [70, 84, 92], pants: [56, 66, 70], sash: [60, 82, 70], hair: [40, 58, 50], rolled: true });
    Object.assign(o, { bare: true, eye: [140, 255, 220], hat: hv(e, 5) < .5 ? 'bald' : null, beard: hv(e, 10) < .4 ? 1 : 0, peg: hv(e, 7) < .15 ? -1 : 0 });
  } else if (d === 'pmaster') {   // 포수장: 붉은 긴 코트·큰 삼각모(흰 깃털)·땋은 수염·안대, 가슴엔 화약 단지 띠
    Object.assign(C, { shirt: [226, 218, 196], coat: [128, 36, 34], coatD: [92, 26, 26], trim: BRASS, hat: [30, 26, 30], belt: [56, 40, 30], sash: [40, 36, 40], hair: [52, 40, 34], scarf: [226, 218, 196], skin: [204, 150, 110], skinD: [168, 118, 84] });
    Object.assign(o, { hat: 'tricorn', big: true, feather: [236, 230, 214], beard: 2, patch: 1, earring: -1, fat: .45, baggy: .03 });
  }
  return (e._look = L);
}
DN.pirLook = lookOf;

/* ---------- 자세 ---------- */
function poseOf(e, T) { const t = G.time, dt = clamp(t - (e._gT == null ? t : e._gT), 0, .1); e._gT = t; return bossEase(e, T, dt); }
const moving = e => e.state === 'chase' || e.state === 'flee' || e.state === 'back';
const sqOf = e => e.state === 'dead' ? clamp(e.t / .5, .35, 1) : 1;
function basePose(e) {
  const s = e.state, sw = Math.sin(e.stride || 0) * .12, T = { lean: .1, crouch: .08, hR: [.28 - sw, .32, .9], hL: [.12 + sw, -.34, .85], head: 0, look: 0, tw: 0, legW: 0, footF: 0, snap: 12 };
  if (s === 'groggy' || e.stun > 0) { T.crouch = .7; T.head = .6; T.lean = .3; T.hR = [.3, .3, .5]; T.hL = [.3, -.3, .5]; }
  if (s === 'dead') { T.crouch = .9; T.lean = -.5; T.head = -.6; T.hR = [-.2, .55, 1.4]; T.hL = [-.2, -.55, 1.4]; T.snap = 18; }
  return T;
}
function cutPose(e) {
  const s = e.state, T = basePose(e), side = (e.combo || 0) & 1;
  if (s === 'chase' || s === 'rec') { T.hR = [.5, .3, 1.15]; T.lean = .15; T.crouch = .14; }
  if (s === 'slashW') { T.hR = side ? [.0, -.3, 1.7] : [-.1, .55, 1.75]; T.hL = [.35, -.3, 1.1]; T.tw = side ? .5 : -.6; T.crouch = .25; T.snap = 16; }
  if (s === 'slash') { T.hR = side ? [.6, .6, .9] : [.65, -.45, .9]; T.tw = side ? -.4 : .5; T.lean = .35; T.snap = 34; }
  if (s === 'lungeW') { T.hR = [-.3, .4, 1.2]; T.hL = [.5, -.3, 1.2]; T.crouch = .45; T.lean = .25; T.footF = .25; T.tw = -.4; }
  if (s === 'lunge') { T.hR = [1.0, .12, 1.25]; T.hL = [-.3, -.4, .95]; T.crouch = .3; T.lean = .5; T.footF = .4; T.snap = 34; }
  if (s === 'taunt') { T.hR = [.25, .45, 1.85]; T.head = -.3; T.lean = -.1; }
  return T;
}
function gunPose(e) {
  const s = e.state, T = basePose(e);
  if (s === 'chase') { T.hR = [.45, .32, 1.25]; }
  if (s === 'aim' || s === 'fire') { T.hR = [.85, .05, 1.78]; T.hL = [.2, -.3, .95]; T.tw = .25; T.lean = .02; T.footF = .2; T.snap = s === 'fire' ? 30 : 12; if (s === 'fire') T.hR = [.6, .1, 2.0]; }
  if (s === 'reload') { const r = Math.sin(G.time * 16) * .1; T.hR = [.42, .06, 1.15]; T.hL = [.42, .02, 1.35 + r]; T.head = .35; T.lean = .15; }
  if (s === 'whipW') { T.hR = [-.05, .4, 1.9]; T.tw = .4; }
  if (s === 'whip') { T.hR = [.7, -.2, 1.1]; T.tw = -.3; T.lean = .35; T.snap = 34; }
  return T;
}
function harpPose(e) {
  const s = e.state, T = basePose(e);
  T.hR = [.38, .3, 1.25]; T.hL = [.42, -.1, 1.15];
  if (s === 'harpW') { const u = clamp(1 - e.t / .75, 0, 1); T.hR = [-.35 - u * .1, .35, 1.95]; T.hL = [.45, -.25, 1.4]; T.tw = .55; T.lean = -.05; T.footF = .25; }
  if (s === 'harp') { T.hR = [.9, .2, 1.6]; T.hL = [.2, -.35, 1.0]; T.tw = -.4; T.lean = .4; T.snap = 34; }
  if (s === 'reel' || s === 'recall') { const r = Math.sin(G.time * 14) * .12; T.hR = [.25 + r, .18, 1.2]; T.hL = [.45 - r, -.05, 1.25]; T.lean = -.2; T.crouch = .3; T.footF = -.2; }
  if (s === 'jabW') { T.hR = [-.1, .25, 1.35]; T.hL = [.2, -.05, 1.3]; T.crouch = .3; }
  if (s === 'jab') { T.hR = [.6, .2, 1.35]; T.hL = [.9, -.05, 1.35]; T.lean = .45; T.snap = 34; }
  return T;
}
function drownPose(e) {
  const s = e.state, T = basePose(e), sw = Math.sin(G.time * 3 + e.bob) * .1;
  T.lean = .35; T.crouch = .22; T.head = .3; T.hR = [.6 + sw, .28, 1.4]; T.hL = [.55 - sw, -.3, 1.35]; T.look = Math.sin(G.time * 1.3 + e.bob) * .25;
  if (s === 'climb') { T.hR = [.6, .3, 1.9]; T.hL = [.6, -.3, 1.9]; T.lean = .5; T.head = -.2; }
  if (s === 'grabW') { T.hR = [.2, .45, 1.8]; T.hL = [.2, -.45, 1.8]; T.head = -.3; T.lean = .1; T.snap = 14; }
  if (s === 'grab') { T.hR = [.85, .15, 1.2]; T.hL = [.85, -.15, 1.2]; T.lean = .6; T.snap = 30; }
  return T;
}
function masterPose(e) {
  const s = e.state, T = basePose(e);
  T.hR = [.42, .26, 1.18]; T.hL = [.55, -.02, 1.22]; T.lean = .08; T.legW = .04;
  if (s === 'blastW') { T.hR = [.32, .16, 1.72]; T.hL = [.72, .02, 1.74]; T.footF = .25; T.tw = .2; T.crouch = .15; T.snap = 14; }
  if (s === 'blast') { T.hR = [.1, .2, 1.92]; T.hL = [.5, .02, 2.02]; T.lean = -.28; T.footF = .3; T.snap = 34; }
  if (s === 'reload') { const r = Math.sin(G.time * 15) * .1; T.hR = [.42, .1, 1.05]; T.hL = [.48, .02, 1.42 + r]; T.head = .35; T.lean = .15; }
  if (s === 'bombW') { T.hR = [-.4, .42, 1.95]; T.hL = [.45, -.3, 1.25]; T.tw = .5; T.lean = -.05; T.footF = .2; }
  if (s === 'bomb') { const ph = (e.bn || 0) & 1; T.hR = ph ? [-.3, .4, 1.9] : [.8, .12, 1.7]; T.hL = [.35, -.3, 1.15]; T.tw = ph ? .4 : -.4; T.lean = ph ? 0 : .3; T.snap = 30; }
  if (s === 'bashW') { T.hR = [-.15, .35, 1.5]; T.hL = [.15, .1, 1.62]; T.tw = .55; T.crouch = .2; }
  if (s === 'bash') { T.hR = [.72, .1, 1.42]; T.hL = [.95, -.02, 1.48]; T.lean = .45; T.footF = .3; T.tw = -.35; T.snap = 34; }
  return T;
}

/* ---------- 그리기 ---------- */
function drawCut(e) {
  const L = lookOf(e), S = poseOf(e, cutPose(e)), run = moving(e) ? 1 : e.state === 'lunge' ? .7 : 0;
  const B = pirBody(e, Object.assign({ k: 1.02, C: L.C, S, run, gait: e.stride || 0, sq: sqOf(e) }, L.o));
  const sl = e.state === 'slash' || e.state === 'lunge';
  cutlass(B, 1, null, .78, { flip: (e.combo || 0) & 1 });
  if (sl && !STILL) { const t = add3(B.wr[1], armDir(B, 1), .8 * B.k); G.sparks.push({ x: t[0], y: t[1], z: t[2], vx: 0, vy: 0, vz: 0, t: 0, life: .12, color: [236, 240, 250], small: true }); }
  if (hv(e, 12) < .5) { const q = B.P(.18, -.22, B.hip + .15); capsule(q, [q[0], q[1], q[2] - .3 * B.k], .035 * B.k, .03 * B.k, () => B.col(WOOD2), 'leather'); }   // 허리에 단검집
}
function drawGun(e) {
  const L = lookOf(e), S = poseOf(e, gunPose(e)), run = moving(e) ? .9 : 0;
  const B = pirBody(e, Object.assign({ k: 1.02, C: L.C, S, run, gait: e.stride || 0, sq: sqOf(e) }, L.o));
  const aim = e.state === 'aim' || e.state === 'fire';
  const mz = pistol(B, 1, aim ? dirTo(B, 1, -.02, .05) : e.state === 'whip' || e.state === 'whipW' ? dirTo(B, -.3, 0, -1) : null);
  e._mz = msPt(mz);
  if (e.state === 'aim' && Math.floor(G.time * 10) & 1) sphere(mz[0], mz[1], mz[2] + .06, .03, [255, 220, 140], 'glow');   // 부싯돌 불티
  if (e.state === 'reload') { const w = B.wr[0]; capsule(w, [w[0], w[1], w[2] - .5 * B.k], .012 * B.k, .012 * B.k, () => B.col(IRON2), 'gloss'); }   // 꽂을대
  // 화약 뿔통과 어깨띠
  capsule(B.P(.1, .26, B.hip + .8), B.P(.16, -.24, B.hip + .1), .03 * B.k, .03 * B.k, () => B.col([70, 50, 36]), 'leather');
  const ph = B.P(.0, -.3, B.hip + .08); taper(ph, [ph[0] - B.fx * .2 * B.k, ph[1] - B.fy * .2 * B.k, ph[2] - .08 * B.k], .07 * B.k, .025 * B.k, B.col([226, 214, 180]), 'solid');
}
function drawHarp(e) {
  const L = lookOf(e), S = poseOf(e, harpPose(e)), run = moving(e) ? .9 : 0;
  const B = pirBody(e, Object.assign({ k: 1.04, C: L.C, S, run, gait: e.stride || 0, sq: sqOf(e) }, L.o));
  const thrown = e.hk && e.state !== 'jab' && e.state !== 'jabW';
  e._hand = msPt(B.wr[1]);
  if (!thrown) {
    const d = e.state === 'harpW' ? dirTo(B, .9, .05, .55) : e.state === 'jab' || e.state === 'jabW' ? dirTo(B, 1, -.05, .02) : dirTo(B, .55, -.1, .85);
    harpoon(B, 1, d, e.state === 'harpW' ? .4 : .6, 1.3);
  }
  // 어깨에 감은 밧줄 타래
  for (let n = 0; n < 10; n++) { const a = n / 10 * TAU, q = B.P(-.12 + Math.cos(a) * .2, -.26, B.hip + .56 + Math.sin(a) * .22); sphere(q[0], q[1], q[2], .05 * B.k, B.col(ROPE), 'cloth'); }
}
function drawDrown(e) {
  if (e.state === 'under') return;
  const L = lookOf(e), S = poseOf(e, drownPose(e)), run = moving(e) ? .55 : 0;
  const z = e.state === 'climb' ? -Math.max(0, e.t / (e.T || .9)) * 1.6 : 0;
  const B = pirBody(e, Object.assign({ k: 1.0, C: L.C, S, run, gait: e.stride || 0, sq: sqOf(e), z }, L.o));
  // 미역 가닥: 어깨·머리에 걸려 늘어져요, 몸에 붙은 따개비
  for (let n = 0; n < 5; n++) { const a = B.P(-.1 + n * .05, (n - 2) * .14, B.hip + .82), sw = Math.sin(G.time * 2 + n + e.bob) * .05; taper(a, [a[0] + sw, a[1] - sw, a[2] - (.45 + hv(e, 20 + n) * .4) * B.k], .045 * B.k, .02 * B.k, B.col(SEAWEED[n % 3]), 'cloth'); }
  { const a = B.H(-.05, .08, .17); taper(a, B.H(-.24, .2, -.22), .04 * B.k, .02 * B.k, B.col(SEAWEED[1]), 'cloth'); }
  for (let n = 0; n < 4; n++) { const q = B.P(.18 + hv(e, 30 + n) * .06, (hv(e, 34 + n) - .5) * .4, B.hip + .25 + hv(e, 38 + n) * .4); sphere(q[0], q[1], q[2], .035 * B.k, B.col([186, 184, 168]), 'rough'); }
  if (!STILL && Math.random() < .25) { const h = B.wr[Math.random() < .5 ? 0 : 1]; G.sparks.push({ x: h[0], y: h[1], z: h[2] - .05, vx: 0, vy: 0, vz: -2, t: 0, life: .35, color: [150, 210, 220], small: true }); }   // 떨어지는 물방울
}
// 나팔총: 나무 개머리판 → 놋쇠 총신 → 나팔처럼 벌어진 총구 (총구 자리를 돌려줘요)
function blunderbuss(B, u, col) {
  const k = B.k, w = B.wr[1], a = add3(w, u, -.36 * k), b = add3(w, u, .14 * k), m = add3(w, u, .82 * k), f = add3(w, u, 1.0 * k);
  taper(a, b, .085 * k, .045 * k, col(WOOD), 'wood'); sphere(a[0], a[1], a[2], .085 * k, col(WOOD2), 'wood');
  taper(b, m, .045 * k, .055 * k, col(BRASS), 'gloss');
  taper(m, f, .055 * k, .11 * k, col(BRASS), 'gloss'); sphere(f[0], f[1], f[2], .1 * k, col([60, 44, 26]), 'solid');
  for (const t of [.35, .6]) { const q = add3(w, u, t * k); sphere(q[0], q[1], q[2], .06 * k, col(mul(BRASS, .75)), 'gloss'); }
  return f;
}
function drawMaster(e) {
  const L = lookOf(e), S = poseOf(e, masterPose(e)), run = moving(e) ? .85 : 0, fl = e.flash > 0, col = c => fl ? FLASH : c, s = e.state;
  const B = pirBody(e, Object.assign({ k: 1.04, C: L.C, S, run, gait: e.stride || 0, sq: sqOf(e) }, L.o));
  const aim = s === 'blastW' || s === 'blast', u = aim ? dirTo(B, 1, -.04, s === 'blast' ? .35 : .03) : s === 'bash' || s === 'bashW' ? dirTo(B, -.9, .1, .25) : s === 'reload' ? dirTo(B, .45, -.1, .9) : dirTo(B, .8, -.25, .45);
  e._mz = msPt(blunderbuss(B, u, col));
  if (s === 'blastW' && Math.floor(G.time * 14) & 1) { const q = add3(B.wr[1], u, .1 * B.k); sphere(q[0], q[1], q[2] + .08, .035, [255, 220, 130], 'glow'); }   // 부싯돌 불티
  // 가슴을 가로지른 화약 단지 띠: 검은 단지 다섯, 하나씩 던지면 줄어요
  const nb = s === 'bomb' ? 5 - (e.bn || 0) : 5;
  capsule(B.P(.12, .28, B.hip + .82), B.P(.2, -.26, B.hip + .08), .03 * B.k, .03 * B.k, () => col([70, 50, 36]), 'leather');
  for (let n = 0; n < nb; n++) { const t = .15 + n * .17, q = lerp3(B.P(.3, .26, B.hip + .8), B.P(.36, -.24, B.hip + .12), t); sphere(q[0], q[1], q[2], .07 * B.k, col([30, 28, 32]), 'gloss'); sphere(q[0], q[1], q[2] + .07 * B.k, .022 * B.k, col(ROPE), 'cloth'); }
  if (s === 'bombW' || s === 'bomb' && (e.bn || 0) & 1) { const h = B.wr[1]; sphere(h[0], h[1], h[2] + .08, .09 * B.k, col([30, 28, 32]), 'gloss'); if (!STILL && Math.random() < .6) G.sparks.push({ x: h[0], y: h[1], z: h[2] + .2, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 1.2, t: 0, life: .25, color: [255, 210, 110], small: true }); }
}
// 갑판 박격포: 나무 포가 위 쪼그려 앉은 쇠 절구포가 나를 겨눠 고개를 들어요. 곁에 화약통과 포탄 더미
function drawMortar(e) {
  const fl = e.flash > 0, col = c => fl ? FLASH : c, a = e.yaw, fx = Math.cos(a), fy = Math.sin(a), sx = -fy, sy = fx, x = e.x, y = e.y;
  const P = (f, s, h) => [x + fx * f + sx * s, y + fy * f + sy * s, h];
  const dead = e.state === 'dead', rc = e.recoil || 0;
  obb(P(0, 0, .22), [fx * .62, fy * .62, 0], [sx * .52, sy * .52, 0], [0, 0, .2], col(WOOD2), 'wood');
  for (const f of [-.36, .36]) obb(P(f, 0, .44), [fx * .07, fy * .07, 0], [sx * .54, sy * .54, 0], [0, 0, .035], col(IRON), 'gloss');
  for (const sd of [-1, 1]) obb(P(0, sd * .38, .5), [fx * .3, fy * .3, 0], [sx * .06, sy * .06, 0], [0, 0, .14], col(WOOD), 'wood');   // 귀받침
  if (!dead) {
    const el = e.elev == null ? .9 : e.elev, d = [fx * Math.cos(el), fy * Math.cos(el), Math.sin(el)], base = P(-rc * .12, 0, .6);
    const mz = add3(base, d, .72);
    capsule(add3(base, d, -.1), mz, .34, .29, () => col(IRON), 'gloss');
    for (const t of [.12, .45]) { const q = add3(base, d, t); sphere(q[0], q[1], q[2], .33, col(IRON2), 'gloss'); }
    sphere(mz[0], mz[1], mz[2], .3, col(IRON2), 'gloss'); sphere(mz[0] + d[0] * .06, mz[1] + d[1] * .06, mz[2] + d[2] * .06, .2, col([14, 12, 14]), 'solid');
    for (const sd of [-1, 1]) sphere(...P(-rc * .12, sd * .34, .62), .1, col(IRON2), 'gloss');   // 귀
    if (e.state === 'aimC' && Math.floor(G.time * 16) & 1) { const q = add3(base, d, .05); sphere(q[0], q[1], q[2] + .3, .06, [255, 220, 120], 'glow'); }
    e._mz = msPt(mz);
  } else { const q = P(.2, .1, .35); sphere(q[0], q[1], q[2], .3, col(IRON), 'gloss'); }
  // 화약통 + 포탄 더미
  const k0 = P(-.2, -.85, .3); capsule([k0[0], k0[1], .05], k0, .24, .24, () => col([108, 72, 46]), 'wood'); sphere(k0[0], k0[1], k0[2] + .05, .2, col([90, 60, 40]), 'wood');
  for (const h of [.1, .25]) { const q = P(-.2, -.85, h); sphere(q[0], q[1], q[2], .255, col(IRON), 'gloss'); }
  for (const [f, s2, h] of [[.4, -.7, .14], [.62, -.66, .14], [.5, -.86, .14], [.52, -.74, .34]]) sphere(...P(f, s2, h), .14, col([30, 30, 34]), 'gloss');
  castShadow(x, y, .5, .8, 1, .4);
}
const DRAW = { pcutlass: drawCut, pgunner: drawGun, pharpoon: drawHarp, pdrowned: drawDrown, pmaster: drawMaster, pcannon: drawMortar };
const drP = DN.drawer;
DN.drawer = e => DRAW[e.dn] || drP(e);
DN.pirDraw = DRAW; DN.pirPose = poseOf; DN.pirBase = basePose; DN.pirCutlass = cutlass; DN.pirPistol = pistol; DN.pirMoving = moving; DN.pirSq = sqOf; DN.pirArmDir = armDir; DN.pirDirTo = dirTo; DN.pirChain = chain;
})();

/* ======================================================================================================
   검은 돛 해적단: 움직임 · 총알·포탄 · 던진 줄(작살·닻) · 물에서 기어오르기 · 무리 채우기 · 예고
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, PIR = DN.PIR, C0 = DN.PIR_C;
const isPir = e => e && e.dn && PIR.has(e.dn);
DN.isPir = isPir;
const WATER = ['#0c2430', '#16404c', '#2a6a74', '#4a9aa0', '#8cd0cc', '#d4f4ec', '#ffffff'];
const PARROT_PAL = ['#1a0a08', '#5a1410', '#b02a1c', '#e86a2c', '#58c050', '#f4e070', '#ffffff'];
const face = (e, a, r, dt) => { e.yaw += clamp(angDiff(a, e.yaw), -r * dt, r * dt); };
function step(e, a, v) {
  const r = (e.r || .5) * .8;
  for (const da of [0, .55, -.55, 1.15, -1.15]) { const nx = e.x + Math.cos(a + da) * v, ny = e.y + Math.sin(a + da) * v; if (canStand(nx, ny, r)) { e.x = nx; e.y = ny; e.stride = (e.stride || 0) + v * 3.6; return true; } }
  return false;
}
function hitP(e, mul, strong, push) {
  const p = G.player; if (p.roll > 0 || G.over) return false;
  const was = p.iframe; hurtPlayer(hitDamage(e.lvl) * mul * (e.type === 'boss' ? 2 : 1), e.x, e.y, e.lvl, !!strong, e.type === 'boss' ? 'boss' : 'normal');
  if (push && !(p.steadyT > 0) && p.iframe > was) { const a = Math.atan2(p.y - e.y, p.x - e.x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
  return p.iframe > was;
}
DN.pirHit = hitP;
function say(e, what, v = .5) { if (G.time - (e._sayT || -9) < .5) return; e._sayT = G.time; const p = G.player, d = Math.hypot(p.x - e.x, p.y - e.y); if (d < 22) sound(what, v * clamp(1.3 - d / 16, .3, 1)); }
DN.pirSay = say;
const fw = (e, f, s = 0) => [e.x + Math.cos(e.yaw) * f - Math.sin(e.yaw) * s, e.y + Math.sin(e.yaw) * f + Math.cos(e.yaw) * s];
DN.pirFw = fw;
function smoke(x, y, z, n = 6, v = 1) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU; G.sparks.push({ x, y, z, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random(), vz: .4 + Math.random() * .6, t: 0, life: .7 + Math.random() * .5, color: [[150, 146, 140], [196, 190, 180], [110, 106, 104]][k % 3], float: true, small: k & 1 }); } }
DN.pirSmoke = smoke;
// 총구 불꽃: 섬광 + 연기 + 불티
function muzzle(x, y, z, a, big) {
  pfx('hit-flash', x, y, { z, r: big ? .55 : .35, life: .16, light: .7 });
  smoke(x, y, z, big ? 10 : 5, 1.2);
  for (let k = 0; k < (big ? 8 : 4); k++) { const b = a + (Math.random() - .5) * .7, v = 3 + Math.random() * 4; G.sparks.push({ x, y, z, vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: Math.random() * 1.5, t: 0, life: .2 + Math.random() * .15, color: [255, 210, 110], small: true }); }
}
DN.pirMuzzle = muzzle;
// 총알 한 발 (곧게, 빠르게): 맞으면 탕, 빗나가면 나무에 박혀 튀어요
DN.pirShot = (e, x, y, z, a, o = {}) => {
  DN.shoot({ kind: 'ball', x, y, z, dx: Math.cos(a), dy: Math.sin(a), v: o.v || 24, life: o.life || .7, lvl: e.lvl, mul: (o.mul || .95) * (e.type === 'boss' ? 2 : 1), src: e.type === 'boss' ? 'boss' : 'normal' });
  muzzle(x, y, z, a, o.big); sound('pistol', o.vol || .7);
};
// 포탄 (포물선): 떨어질 자리에 고리가 차오르고, 닿으면 펑 (해적도 휘말려요)
DN.pirCannonball = (e, sx, sy, tx, ty, o = {}) => {
  DN.shoot({ arc: true, kind: 'cball', sx, sy, x: sx, y: sy, tx, ty, life: o.life || 1.15, hgt: o.hgt || 5, lvl: e.lvl, mul: (o.mul || 1.35) * (e.type === 'boss' ? 2 : 1), r: o.r || 1.6, src: e.type === 'boss' ? 'boss' : 'normal', z0: o.z0, small: !!o.small });
  if (!o.small) later(Math.max(0, (o.life || 1.15) - .75), () => sound('cball_fly', .5));
};
const slP = DN.shotLand, shP = DN.shotHit, dsP = DN.drawShot;
DN.shotLand = s => {
  if (s.kind === 'ball') { pfx('ricochet', s.x, s.y, { z: s.z, r: .35, life: .25 }); sound('ball_miss', .35); for (let k = 0; k < 3; k++) G.sparks.push({ x: s.x, y: s.y, z: s.z, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, vz: 1 + Math.random() * 2, t: 0, life: .35, color: [150, 112, 72], small: true }); return; }
  if (s.kind === 'cball') {
    DN.explode(s.x, s.y, { r: s.r || 1.6, lvl: s.lvl, mul: s.mul || 1.35, src: s.src });
    if (!s.small) sound('cball_hit', .6); rocks(s.x, s.y, 4, { spread: TAU, v: 3, vz: 4.5, col: [[96, 68, 44], [130, 94, 60], [70, 50, 34]] });   // 부서진 널 조각
    return;
  }
  return slP && slP(s);
};
DN.shotHit = s => {
  if (s.kind === 'ball') { const p = G.player; pfx('bullet-impact', p.x, p.y, { z: 1.2, r: .45, life: .3 }); sound('ball_hit', .6); return; }
  if (s.kind === 'cball') { s.dead = true; DN.shotLand(s); return; }
  return shP && shP(s);
};
DN.drawShot = s => {
  if (s.kind === 'ball') {   // 납 총알: 작은 검은 공 + 뒤로 흰 꼬리
    sphere(s.x, s.y, s.z, .06, [40, 38, 44], 'gloss');
    const a = project(s.x, s.y, s.z), b = project(s.x - s.dx * .9, s.y - s.dy * .9, s.z); zLine(a, b, rgb(255, 240, 200), 1, .3);
    return;
  }
  if (s.kind === 'cball') {   // 포탄: 빙글 도는 쇠공, 연기 꼬리, 떨어질 자리 고리 (small: 포수장의 화약 단지, 심지 불티)
    sphere(s.x, s.y, s.z, s.small ? .15 : .24, [34, 32, 38], 'gloss');
    if (s.small && !STILL) G.sparks.push({ x: s.x, y: s.y, z: s.z + .16, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: .8, t: 0, life: .18, color: [255, 210, 110], small: true });
    if (!STILL && Math.random() < .6) G.sparks.push({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: .2, t: 0, life: .5, color: [140, 136, 132], float: true, small: true });
    DN.areaMark(s.tx, s.ty, s.r || 1.6, Math.min(1, s.t / s.life));
    castShadow(s.x, s.y, s.z, .25, 1, .4);
    return;
  }
  return dsP && dsP(s);
};

/* ---------- 던진 줄: 작살·닻·갈고리 (e.hk = { d, a, v, max, hr, out, caught }) ---------- */
// 날아가다 나를 맞히면 'hit', 끝에 닿거나 벽이면 'miss'(되감기 시작), 다 감기면 'back'
function hookFly(e, dt) {
  const H = e.hk, p = G.player; if (!H) return 'back';
  if (H.caught) { H.d = Math.hypot(p.x - e.x, p.y - e.y); H.a = Math.atan2(p.y - e.y, p.x - e.x); return null; }
  if (H.out) {
    H.d += H.v * dt; const hx = e.x + Math.cos(H.a) * H.d, hy = e.y + Math.sin(H.a) * H.d;
    if (Math.random() < dt * 30) G.sparks.push({ x: hx, y: hy, z: .9, vx: 0, vy: 0, vz: 0, t: 0, life: .12, color: [236, 230, 210], small: true });
    if (p.roll <= 0 && !(p.iframe > 0) && !G.over && !p.leap && Math.hypot(p.x - hx, p.y - hy) < (H.hr || .7)) return 'hit';
    if (H.d > H.max || airBlocked(hx, hy) > .4) { H.out = false; dustRing(hx, hy, 4, .3); return 'miss'; }
  } else { H.d -= H.v * 1.1 * dt; if (H.d <= 1) { e.hk = null; return 'back'; } }
  return null;
}
DN.hookFly = hookFly;
// 걸렸어요: 끌려가요 (구르기·조작 없음, 짧게)
function hooked(e, mul, msg) {
  const p = G.player; hitP(e, mul, false, 0);
  e.hk.caught = true; e.hk.out = false;
  p.pull = Math.min(1.2, Math.hypot(p.x - e.x, p.y - e.y) / 15 + .2); p.puller = e; p.goto = null; p.roll = 0;
  sound('harpoon_hit', .8); pfx('blunt-hit', p.x, p.y, { r: .6, life: .3 }); padRumble(.5, .4, 200);
  if (msg) setStatus(msg, 1.3);
}
DN.pirHooked = hooked;

/* ---------- 움직임 ---------- */
// 칼잡이: 둘레를 돌며 깐족대다 칼을 치켜들고(부채꼴) 두 번까지 베고, 조금 멀면 곧게 내달려 찔러요(줄). 한 번에 둘만 덤벼요
function aiCut(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  if (e.state === 'chase') {
    e.cd -= dt; e.lungeCd = (e.lungeCd || 0) - dt;
    if (e.ring == null) { e.ring = Math.random() * TAU; e.side = Math.random() < .5 ? -1 : 1; }
    const R = 1.75, slot = e.ring + G.time * .35 * e.side, tx = p.x + Math.cos(slot) * R, ty = p.y + Math.sin(slot) * R, d = Math.hypot(tx - e.x, ty - e.y);
    if (d > .3) step(e, Math.atan2(ty - e.y, tx - e.x), Math.min(d, 3.4 * spd * dt));
    face(e, want, 8, dt);
    if (Math.random() < dt * .1 && dist < 10) say(e, Math.random() < .5 ? 'pir_yell' : 'pir_laugh', .32);
    if (G.over || e.cd > 0) return;
    const busy = G.enemies.filter(o => o !== e && o.dn === 'pcutlass' && (o.state === 'slashW' || o.state === 'slash' || o.state === 'lungeW' || o.state === 'lunge')).length;
    if (busy >= 2) return;
    if (dist > 3.2 && dist < 6.5 && e.lungeCd <= 0) { e.state = 'lungeW'; e.t = .55; e.lungeCd = 4.5; say(e, 'pir_yell', .55); }
    else if (dist < 2.7) { e.state = 'slashW'; e.t = .42; e.combo = 0; }
    else if (Math.random() < dt * .3) { e.state = 'taunt'; e.t = .9; say(e, 'pir_laugh', .5); }
  } else if (e.state === 'slashW') { face(e, want, 10, dt); if (e.t <= 0) { e.state = 'slash'; e.t = .16; e.hitPlayer = false; say(e, 'cutlass', .55); } }
  else if (e.state === 'slash') {
    step(e, e.yaw, 2.6 * spd * dt);
    if (!e.hitPlayer && dist < 2.45 && Math.abs(angDiff(want, e.yaw)) < .9 && p.roll <= 0) { e.hitPlayer = true; if (hitP(e, .85, false, 3)) sound('cutlass_hit', .5); }
    if (e.t <= 0) { e.combo = (e.combo || 0) + 1; if (e.combo < 2 && Math.random() < .55) { e.state = 'slashW'; e.t = .26; } else { e.state = 'rec'; e.t = .5; e.cd = 1 + Math.random() * .6; } }
  } else if (e.state === 'lungeW') { face(e, want, 6, dt); e.ly = e.yaw; if (e.t <= 0) { e.state = 'lunge'; e.t = .24; e.hitPlayer = false; say(e, 'cutlass', .6); } }
  else if (e.state === 'lunge') {
    e.yaw = e.ly; step(e, e.yaw, 15 * spd * dt);
    if (Math.random() < dt * 30) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -Math.cos(e.yaw) * 2, vy: -Math.sin(e.yaw) * 2, vz: .6, t: 0, life: .25, color: [150, 120, 90], small: true });
    if (!e.hitPlayer && dist < e.r + .95 && p.roll <= 0 && Math.abs(angDiff(want, e.yaw)) < 1.1) { e.hitPlayer = true; if (hitP(e, 1.05, true, 6)) sound('cutlass_hit', .6); }
    if (e.t <= 0) { e.state = 'rec'; e.t = .55; e.cd = 1; }
  } else if (e.state === 'taunt') { face(e, want, 6, dt); if (e.t <= 0) e.state = 'chase'; }
  else if (e.state === 'rec') { if (e.t <= 0) e.state = 'chase'; }
}
// 총잡이: 5~8칸을 두고 옆걸음, 총을 들어 겨누고(줄이 나를 따라오다 마지막에 멈춰요) 탕! 쏜 뒤엔 꽂을대로 다시 장전 (빈틈). 붙으면 총자루로 후려쳐요
function aiGun(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  if (e.state === 'chase') {
    e.cd -= dt; face(e, want, 6, dt);
    const go = dist > 8.5 ? 1 : dist < 4.8 ? -1 : 0, side = Math.sin(G.time * .8 + e.bob * 3);
    const a = go > 0 ? want : go < 0 ? want + Math.PI : want + Math.PI / 2 * Math.sign(side);
    if (go || Math.abs(side) > .3) step(e, a, (go ? 2.7 : Math.abs(side) * 1.5) * spd * dt);
    if (G.over || e.cd > 0) return;
    if (dist < 2.2) { e.state = 'whipW'; e.t = .36; say(e, 'pir_yell', .45); }
    else if (dist < 12.5) { e.state = 'aim'; e.t = .85; say(e, 'pistol_cock', .55); }
  } else if (e.state === 'aim') {
    if (e.t > .22) { face(e, want, 9, dt); e.ay = e.yaw; } else e.yaw = e.ay;
    if (e.t <= 0) {
      const m = e._mz || [e.x + Math.cos(e.yaw) * .8, e.y + Math.sin(e.yaw) * .8, 1.8];
      DN.pirShot(e, m[0], m[1], m[2], e.yaw);
      e.state = 'fire'; e.t = .22; e.vx -= Math.cos(e.yaw) * 1.5; e.vy -= Math.sin(e.yaw) * 1.5;
    }
  } else if (e.state === 'fire') { if (e.t <= 0) { e.state = 'reload'; e.t = 1.35; say(e, 'ramrod', .45); } }
  else if (e.state === 'reload') { if (dist < 2) { e.state = 'whipW'; e.t = .36; return; } if (e.t <= 0) { e.state = 'chase'; e.cd = .9 + Math.random() * .8; } }
  else if (e.state === 'whipW') { face(e, want, 9, dt); if (e.t <= 0) { e.state = 'whip'; e.t = .18; e.hitPlayer = false; sound('swish', .5); } }
  else if (e.state === 'whip') {
    if (!e.hitPlayer && dist < 2.1 && Math.abs(angDiff(want, e.yaw)) < 1 && p.roll <= 0) { e.hitPlayer = true; if (hitP(e, .75, false, 6)) sound('ball_hit', .5); }
    if (e.t <= 0) { e.state = 'back'; e.t = .45; }
  } else if (e.state === 'back') { step(e, want + Math.PI, 3.6 * spd * dt); if (e.t <= 0) { e.state = 'chase'; e.cd = .4; } }
}
// 작살잡이: 4~8칸에서 작살을 머리 뒤로 젖혀(긴 줄) 던져요 — 꽂히면 줄로 끌어당겨 찌르고, 빗나가면 줄을 감아요. 바짝 붙으면 작살로 찔러요
function aiHarp(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  if (e.state === 'chase') {
    e.cd -= dt; face(e, want, 6, dt);
    const go = dist > 7.5 ? 1 : dist < 3.4 ? -1 : 0;
    if (go) step(e, go > 0 ? want : want + Math.PI, 2.6 * spd * dt);
    else step(e, want + Math.PI / 2 * (Math.sin(G.time * .6 + e.bob) > 0 ? 1 : -1), 1.2 * spd * dt);
    if (G.over || e.cd > 0) return;
    if (dist < 2.4) { e.state = 'jabW'; e.t = .42; }
    else if (dist < 9.5) { e.state = 'harpW'; e.t = .75; say(e, 'pir_yell', .5); }
  } else if (e.state === 'harpW') {
    if (e.t > .3) { face(e, want, 8, dt); e.ay = e.yaw; } else e.yaw = e.ay;
    if (e.t <= 0) { e.state = 'harp'; e.t = 2; e.hk = { d: .8, a: e.yaw, v: 22, max: 10, hr: .7, out: true }; say(e, 'harpoon_throw', .7); }
  } else if (e.state === 'harp') {
    const r = hookFly(e, dt);
    if (r === 'hit') { hooked(e, .8, '작살에 걸렸어요! 끌려가요'); e.state = 'reel'; e.t = 1.1; }
    else if (r === 'miss') { e.state = 'recall'; e.t = 1.2; }
    else if (r === 'back' || e.t <= 0) { e.hk = null; e.state = 'chase'; e.cd = 1.6; }
  } else if (e.state === 'reel') {
    hookFly(e, dt); face(e, want, 8, dt);
    if (!(p.pull > 0) || dist < e.r + 1.2 || e.t <= 0) { e.hk = null; p.pull = 0; p.puller = null; e.state = 'jabW'; e.t = .25; }
  } else if (e.state === 'recall') { const r = hookFly(e, dt); if (r === 'back' || e.t <= 0) { e.hk = null; e.state = 'chase'; e.cd = 1.4; } }
  else if (e.state === 'jabW') { face(e, want, 9, dt); if (e.t <= 0) { e.state = 'jab'; e.t = .2; e.hitPlayer = false; sound('swish', .55); } }
  else if (e.state === 'jab') {
    if (!e.hitPlayer && dist < 2.5 && Math.abs(angDiff(want, e.yaw)) < .6 && p.roll <= 0) { e.hitPlayer = true; if (hitP(e, 1, false, 5)) sound('cutlass_hit', .5); }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.2; }
  }
}
// 갑판 박격포: 제자리. 나를 겨눠 고개를 들고(심지 불꽃) 쾅 — 포탄이 높이 날아 내 자리에 떨어져요(고리). 부서지면 화약통이 터져요
function aiMortar(e, dt, dx, dy, dist) {
  const p = G.player, want = Math.atan2(dy, dx);
  e.x = e.hx; e.y = e.hy; e.vx = 0; e.vy = 0; e.recoil = Math.max(0, (e.recoil || 0) - dt * 2.5);
  e.elev = lerp(e.elev == null ? .9 : e.elev, clamp(1.25 - dist * .035, .75, 1.2), 1 - Math.exp(-dt * 3));
  if (e.state === 'chase' || e.state === 'idle') {
    e.state = 'chase'; face(e, want, 2.2, dt); e.cd -= dt;
    if (!G.over && e.cd <= 0 && dist < 16 && dist > 2.4) { e.state = 'aimC'; e.t = .8; sound('fuse', .5); }
  } else if (e.state === 'aimC') {
    face(e, want, 3, dt);
    if (e.t <= 0) {
      const m = e._mz || [e.x, e.y, 1.2], lead = .35, tx = p.x + (p.vx || 0) * lead * .1 + (Math.random() - .5) * 1.4, ty = p.y + (p.vy || 0) * lead * .1 + (Math.random() - .5) * 1.4;
      DN.pirCannonball(e, m[0], m[1], tx, ty, { life: 1.05 + Math.min(1, dist / 14) * .35, hgt: 5.5, r: 1.6, mul: 1.3, z0: m[2] });
      muzzle(m[0], m[1], m[2], e.yaw, true); pfx('smoke-bomb', m[0], m[1], { z: m[2], r: .6, life: .7 }); sound('cannon', .8);
      e.recoil = 1; G.shake = Math.max(G.shake, .1 * clamp(1.4 - dist / 12, .2, 1)); fsQuake('v', 1.5 * clamp(1.4 - dist / 12, .2, 1), .2, 18);
      e.state = 'chase'; e.cd = 3 + Math.random() * 1.2;
    }
  }
}
// 물에 빠진 선원: 뱃전 밑 물속에 숨어 있다가(안 보여요) 다가오면 첨벙 기어올라와요. 느릿느릿 다가와 두 팔을 들었다 덥석
function aiDrown(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  if (e.state === 'under') {
    if (e.lurk && dist < 6.5 && !G.over) climbUp(e);
    return;
  }
  if (e.state === 'climb') {
    const u = 1 - clamp(e.t / (e.T || .9), 0, 1); e.x = lerp(e.ox, e.hx, u); e.y = lerp(e.oy, e.hy, u); e.yaw = Math.atan2(e.hy - e.oy, e.hx - e.ox);
    if (e.t <= 0) { e.state = 'chase'; e.cd = .8; dustRing(e.x, e.y, 5, .4, [150, 200, 210]); }
    return;
  }
  if (e.state === 'chase') {
    e.cd -= dt; face(e, want, 4, dt);
    if (dist > 1.4) step(e, e.yaw, 2.1 * spd * dt);
    if (Math.random() < dt * .15) say(e, 'drown_groan', .35);
    if (!G.over && e.cd <= 0 && dist < 2.1) { e.state = 'grabW'; e.t = .55; say(e, 'drown_groan', .5); }
  } else if (e.state === 'grabW') { face(e, want, 5, dt); if (e.t <= 0) { e.state = 'grab'; e.t = .22; e.hitPlayer = false; sound('wet1', .5); } }
  else if (e.state === 'grab') {
    step(e, e.yaw, 3 * spd * dt);
    if (!e.hitPlayer && dist < 1.9 && Math.abs(angDiff(want, e.yaw)) < 1 && p.roll <= 0) { e.hitPlayer = true; if (hitP(e, .8, false, 2)) { sound('wet2', .55); pfx('acid-splash', p.x, p.y, { r: .5, life: .4, palette: WATER }); } }
    if (e.t <= 0) { e.state = 'chase'; e.cd = 1.4; }
  }
}
// 뱃전 밖 물속에서 기어올라와요 (e.ox·oy 물 쪽 → e.hx·hy 갑판)
function climbUp(e, T = .9) {
  e.state = 'climb'; e.t = e.T = T; e.awake = true; e.flash = 0;
  pfx('acid-splash', e.ox, e.oy, { z: -.6, r: .8, life: .6, palette: WATER }); pfx('grasping-hands', e.ox, e.oy, { z: -.4, r: .6, life: .55, palette: WATER });
  say(e, 'drown_rise', .65);
  for (let k = 0; k < 8; k++) { const a = Math.random() * TAU, v = .6 + Math.random() * 1.4; G.sparks.push({ x: e.ox, y: e.oy, z: -.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 2, t: 0, life: .6, color: [190, 230, 236], small: true }); }
}
DN.drownClimb = climbUp;
// 뱃전 둘레의 자리: 갑판 쪽(hx, hy)과 물 쪽(ox, oy). near(x, y)에서 가까운 곳부터 (선장의 방 안만 고를 수도)
DN.railSpots = (n, near, R = 99, inRoom) => {
  const s = MAP.ship; if (!s) return [];
  const c = Math.cos(s.a), sn = Math.sin(s.a), out = [], room = MAP.bossGate && MAP.bossGate.room, U = s.hl - 3.5;
  const nu = near ? SEA.local(s, near.x, near.y)[0] : 0, u0 = near ? Math.max(-U, nu - R) : -U, u1 = near ? Math.min(U, nu + R) : U;   // 가까운 곳만 찾을 땐 그 둘레 뱃전에서
  for (let k = 0; k < 200 && out.length < n * 3; k++) {
    const u = lerp(u0, u1, Math.random()), sd = Math.random() < .5 ? -1 : 1, w = SEA.hwAt(s, u);
    if (w < 3) continue;
    const at = v => [s.x + c * u - sn * v, s.y + sn * u + c * v], [hx, hy] = at(sd * (w - 1.4)), [ox, oy] = at(sd * (w + .9));
    if (near && Math.hypot(hx - near.x, hy - near.y) > R) continue;
    const inR = room && Math.hypot(hx - room.x, hy - room.y) < room.r + 3.5;   // 선장의 방 둘레 뱃전 (방 고리 바로 바깥까지)
    if (inRoom != null && inR !== inRoom) continue;
    if (!canStand(hx, hy, .6) || out.some(q => Math.hypot(q.hx - hx, q.hy - hy) < 2.2)) continue;
    out.push({ hx, hy, ox, oy });
  }
  if (near) out.sort((a, b) => Math.hypot(a.hx - near.x, a.hy - near.y) - Math.hypot(b.hx - near.x, b.hy - near.y));
  return out.slice(0, n);
};
// 물에 빠진 선원 하나를 불러요: 물에서 바로 기어올라와요 (선장이 불러요)
DN.drownCall = (q, L, by) => {
  const n0 = G.enemies.length; spawnEnemy('pdrowned', q.hx, q.hy, L); const d = G.enemies[n0]; if (!d) return null;
  Object.assign(d, { hx: q.hx, hy: q.hy, ox: q.ox, oy: q.oy, x: q.ox, y: q.oy, noLoot: true, xpK: .3, summoned: !!by });
  climbUp(d, .8 + Math.random() * .3); return d;
};
// 정예 포수장: 나팔총을 어깨에 대고(부채꼴) 쾅 — 산탄이 넓게 퍼져요, 쏜 뒤엔 한참 다시 채워요(빈틈). 멀면 화약 단지 셋을 차례로 던지고, 붙으면 개머리판으로 후려쳐요
function aiMaster(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx);
  for (const k of ['blastCd', 'bombCd']) if (e[k] > 0) e[k] -= dt;
  if (e.state === 'chase') {
    e.cd -= dt; face(e, want, 4, dt);
    const go = dist > 6.5 ? 1 : dist < 3 ? -1 : 0;
    if (go) step(e, go > 0 ? want : want + Math.PI, (go > 0 ? 2.5 : 1.8) * spd * dt);
    if (Math.random() < dt * .12) say(e, 'pir_laugh', .5);
    if (G.over || e.cd > 0) return;
    if (dist < 2.3) { e.state = 'bashW'; e.t = .45; say(e, 'pir_yell', .6); }
    else if (dist < 6.2 && !(e.blastCd > 0)) { e.state = 'blastW'; e.t = .8; e.blastCd = 3.2; say(e, 'pistol_cock', .7); }
    else if (dist < 12 && !(e.bombCd > 0)) { e.state = 'bombW'; e.t = .55; e.bombCd = 6; say(e, 'pir_yell', .6); sound('fuse', .45); }
    else e.cd = .3;
  } else if (e.state === 'blastW') {
    if (e.t > .25) { face(e, want, 7, dt); e.ay = e.yaw; } else e.yaw = e.ay;
    if (e.t <= 0) {
      e.state = 'blast'; e.t = .3; const m = e._mz || [e.x + Math.cos(e.yaw), e.y + Math.sin(e.yaw), 1.8];
      muzzle(m[0], m[1], m[2], e.yaw, true); pfx('smoke-bomb', m[0], m[1], { z: m[2], r: .7, life: .8 }); sound('cannon', .45); sound('pistol', .8);
      for (let k = 0; k < 16; k++) { const b = e.yaw + (Math.random() - .5) * .95, v = 14 + Math.random() * 10; G.sparks.push({ x: m[0], y: m[1], z: m[2], vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: -1 + Math.random() * 1.5, t: 0, life: .2 + Math.random() * .12, color: k & 1 ? [255, 236, 190] : [90, 86, 90], small: true }); }
      if (dist < 6.2 && Math.abs(angDiff(want, e.yaw)) < .5 && p.roll <= 0) { if (hitP(e, 1.55, true, 9)) { sound('ball_hit', .8); pfx('bullet-impact', p.x, p.y, { z: 1.2, r: .6, life: .3 }); fsKick(e.yaw, 3); } }
      e.vx -= Math.cos(e.yaw) * 3; e.vy -= Math.sin(e.yaw) * 3; G.shake = Math.max(G.shake, .12); fsQuake('v', 1.6, .2, 18);
    }
  } else if (e.state === 'blast') { if (e.t <= 0) { e.state = 'reload'; e.t = 1.6; say(e, 'ramrod', .55); } }
  else if (e.state === 'reload') { if (dist < 2 && e.t < 1.2) { e.state = 'bashW'; e.t = .38; return; } if (e.t <= 0) { e.state = 'chase'; e.cd = .6 + Math.random() * .5; } }
  else if (e.state === 'bombW') { face(e, want, 8, dt); if (e.t <= 0) { e.state = 'bomb'; e.t = 1.05; e.bn = 0; e.bT = 0; } }
  else if (e.state === 'bomb') {
    face(e, want, 5, dt); e.bT -= dt;
    if (e.bT <= 0 && e.bn < 6) {
      e.bn++; e.bT = .17;
      if (e.bn & 1) {   // 던지는 박자: 하나씩, 내 자리 · 앞 · 옆으로 흩어져요
        const n = e.bn >> 1, lead = [[0, 0], [1.6, 0], [0, 1.8]][n] || [0, 0], c = Math.cos(want), sn = Math.sin(want);
        const tx = p.x + c * lead[0] - sn * lead[1] * (n === 2 && Math.random() < .5 ? -1 : 1), ty = p.y + sn * lead[0] + c * lead[1];
        const h = fw(e, .6, .3);
        DN.pirCannonball(e, h[0], h[1], tx, ty, { life: .85 + Math.min(.4, dist / 25), hgt: 3.4, r: 1.35, mul: 1.05, z0: 1.9, small: true });
        sound('sk_throw', .5);
      }
    }
    if (e.t <= 0) { e.state = 'back'; e.t = .4; e.cd = .4; }
  } else if (e.state === 'bashW') { face(e, want, 9, dt); if (e.t <= 0) { e.state = 'bash'; e.t = .2; e.hitPlayer = false; sound('swish', .6); } }
  else if (e.state === 'bash') {
    step(e, e.yaw, 3 * spd * dt);
    if (!e.hitPlayer && dist < 2.3 && Math.abs(angDiff(want, e.yaw)) < 1 && p.roll <= 0) { e.hitPlayer = true; if (hitP(e, 1.15, true, 11)) { sound('ball_hit', .7); pfx('blunt-hit', p.x, p.y, { r: .7, life: .3 }); fsKick(e.yaw, 3); } }
    if (e.t <= 0) { e.state = 'back'; e.t = .5; }
  } else if (e.state === 'back') { step(e, want + Math.PI, 2.6 * spd * dt); if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
}
const aiP = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (!isPir(e)) return aiP(e, dt, dx, dy, dist, spd);
  if (e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  if (e.dn === 'pcannon') return aiMortar(e, dt, dx, dy, dist);
  if (e.dn === 'pdrowned') return aiDrown(e, dt, dx, dy, dist, spd);
  if (e.dn === 'pmaster') return aiMaster(e, dt, dx, dy, dist, spd);
  if (e.dn === 'pgunner') return aiGun(e, dt, dx, dy, dist, spd);
  if (e.dn === 'pharpoon') return aiHarp(e, dt, dx, dy, dist, spd);
  aiCut(e, dt, dx, dy, dist, spd);
};
// 죽을 때: 사람은 으악, 물에 빠진 선원은 물이 되어 쏟아지고, 박격포는 화약통이 터져요
const deP = DN.death;
DN.death = e => {
  if (!isPir(e)) return deP(e);
  const p = G.player;
  if (e.hk && p.puller === e) { p.pull = 0; p.puller = null; }
  e.hk = null;
  if (e.dn === 'pcannon') { sound('fuse', .6); (G.dnBooms = G.dnBooms || []).push({ x: e.x, y: e.y, t: .3, r: 2.1, lvl: e.lvl, mul: 1.2, big: true }); return; }
  if (e.dn === 'pdrowned') { say(e, 'drown_groan', .5); later(.25, () => { pfx('acid-splash', e.x, e.y, { r: .8, life: .6, palette: WATER }); sound('splash', .5); }); return; }
  say(e, 'pir_die', e.type === 'elite' ? .9 : .6);
  if (e.fall) later(.35, () => sound('splash', .7));
};
const rsP = DN.restState;
DN.restState = e => e.dn === 'pcannon' ? 'chase' : e.dn === 'pdrowned' && e.lurk ? 'under' : rsP ? rsP(e) : null;
const spP = DN.spawned;
DN.spawned = (e, type0) => {
  spP(e, type0);
  if (!isPir(e)) return;
  e.bob = e.bob || Math.random() * 6;
  if (e.dn === 'pcannon') { e.state = 'chase'; e.cd = 1 + Math.random() * 2; e.labelZ = 2.2; }
  if (e.dn === 'pmaster') e.labelZ = 3.6;
};
const rsP2 = DN.reset;
DN.reset = () => { rsP2(); if (G.player && G.player.puller && isPir(G.player.puller)) { G.player.pull = 0; G.player.puller = null; } };

/* ---------- 무리 채우기 (populate 끝에서): 박격포 몇 대, 뱃전 밑에 숨은 물에 빠진 선원 ---------- */
const ppP = DN.populated;
DN.populated = Z => {
  if (!Z || !MAP.sea) return ppP(Z);
  const R = Math.random, L = Math.min(LV_CAP, areaLevel(MAP.zone)), room = MAP.bossGate ? MAP.bossGate.room : null;
  const inRoom = (x, y) => room && Math.hypot(x - room.x, y - room.y) < room.r + 1.5;
  const start = MAP.lanterns && MAP.lanterns[0], far = (x, y) => !start || Math.hypot(x - start.x, y - start.y) > 12;
  // 큰 무리는 셋에 하나를 빼요 (갑판이 좁아요)
  const keep = [];
  for (const e of G.enemies) { if (!isPir(e) || inRoom(e.x, e.y) || e.type === 'elite') { keep.push(e); continue; } if (keep.filter(o => isPir(o) && Math.hypot(o.x - e.x, o.y - e.y) < 1.8).length && R() < .4) continue; keep.push(e); }
  G.enemies = keep;
  // 박격포: 빈터 셋에 하나씩 (입구·선장의 방 밖)
  let nm = 0;
  for (const c of MAP.clearings) {
    if (nm >= 4 || c.main === 0 || inRoom(c.x, c.y) || !far(c.x, c.y) || R() > .6) continue;
    for (let k = 0; k < 24; k++) {
      const a = R() * TAU, d = c.r * (.3 + R() * .5), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (!canStand(x, y, 1.1) || G.enemies.some(o => Math.hypot(o.x - x, o.y - y) < 2.5) || MAP.exits.some(q => Math.hypot(q.x - x, q.y - y) < 5)) continue;
      spawnEnemy('pcannon', x, y, L); const m = G.enemies[G.enemies.length - 1]; m.hx = x; m.hy = y; m.yaw = R() * TAU; nm++; break;
    }
  }
  // 뱃전 밑 물속: 가까이 오면 기어올라와요
  for (const q of DN.railSpots(9)) {
    if (inRoom(q.hx, q.hy) || !far(q.hx, q.hy)) continue;
    const n0 = G.enemies.length; spawnEnemy('pdrowned', q.hx, q.hy, L); const d = G.enemies[n0]; if (!d) continue;
    Object.assign(d, { ox: q.ox, oy: q.oy, hx: q.hx, hy: q.hy, lurk: true, state: 'under' });
  }
};

/* ---------- 매 프레임 그림: 예고 · 줄 · 사슬 ---------- */
const HURT_L = () => HURT;
const dwP = DN.drawWorld;
DN.drawWorld = () => {
  dwP();
  if (!MAP.sea && !window.GALLERY) return;
  const tick = Math.floor(G.time * 12), p = G.player;
  for (const e of G.enemies) {
    if (!isPir(e) || !alive(e)) continue;
    const s = e.state;
    if (e.dn === 'pcutlass' && s === 'slashW') DN.sectorMark(e.x, e.y, e.yaw, 1.8, 2.45, 1 - e.t / .42, .4);
    else if (e.dn === 'pcutlass' && s === 'lungeW') lineMark(e.x, e.y, e.yaw, 4.6, .35, HURT, tick);
    else if (e.dn === 'pgunner' && s === 'aim') { const m = e._mz || [e.x, e.y, 1.8], len = Math.min(16, Math.hypot(p.x - e.x, p.y - e.y) + 4); aimLine(m, e.yaw, len, e.t < .22, tick); }
    else if (e.dn === 'pgunner' && s === 'whipW') DN.sectorMark(e.x, e.y, e.yaw, 1.6, 2.1, 1 - e.t / .36, .4);
    else if (e.dn === 'pharpoon' && s === 'harpW') lineMark(e.x, e.y, e.yaw, 10, .35, e.t < .3 ? rgb(255, 236, 220) : HURT, tick);
    else if (e.dn === 'pharpoon' && s === 'jabW') lineMark(e.x, e.y, e.yaw, 2.5, .15, HURT, tick);
    else if (e.dn === 'pdrowned' && s === 'grabW') DN.sectorMark(e.x, e.y, e.yaw, 1.6, 1.9, 1 - e.t / .55, .3);
    else if (e.dn === 'pmaster' && s === 'blastW') DN.sectorMark(e.x, e.y, e.yaw, 1.0, 6.2, 1 - e.t / .8, .6);
    else if (e.dn === 'pmaster' && s === 'bashW') DN.sectorMark(e.x, e.y, e.yaw, 1.8, 2.3, 1 - e.t / .45, .4);
    else if (e.dn === 'pcannon' && s === 'aimC') { const k = 1 - e.t / .8; warnDisc(p.x, p.y, 1.6 * (1.4 - k * .4), k); ring(p.x, p.y, 1.6 * (1.4 - k * .4), 30, (tick & 1) ? HURT : rgb(255, 170, 120), true); }
    // 던진 줄: 작살은 밧줄, 닻은 사슬(DN.drawer가 그려요)
    if (e.hk && e.dn === 'pharpoon') {
      const H = e.hk, h = e._hand || [e.x, e.y, 1.6], tip = [e.x + Math.cos(H.a) * H.d, e.y + Math.sin(H.a) * H.d, H.caught ? 1.1 : .95];
      DN.pirRope(h, tip, H.caught ? .05 : Math.min(.5, H.d * .04));
      const u = [Math.cos(H.a), Math.sin(H.a), 0];
      capsule([tip[0] - u[0] * 1.1, tip[1] - u[1] * 1.1, tip[2]], tip, .034, .03, () => C0.WOOD, 'wood');
      taper(tip, [tip[0] + u[0] * .3, tip[1] + u[1] * .3, tip[2]], .05, .008, C0.IRON2, 'blade');
    }
  }
};
// 겨눈 줄: 총구에서 점선, 마지막엔 흰빛으로 멈춰요
function aimLine(m, a, len, lock, tick) {
  warnLine(m[0], m[1], a, len, .3, lock ? 1 : .3, null, .3);   // 12/4: 총알이 지나갈 띠
  const pts = [], c = Math.cos(a), s = Math.sin(a);
  for (let d = .3; d < len; d += .18) { if (((d / .18) | 0) % 3 === 2 && !lock) continue; const q = project(m[0] + c * d, m[1] + s * d, Math.max(.05, m[2] - d * .04)); pts.push([q.sx | 0, q.sy | 0]); }
  drawDots(pts, lock ? ((tick & 1) ? rgb(255, 240, 220) : rgb(255, 120, 100)) : rgb(236, 70, 52));
}
DN.pirAimLine = aimLine;
DN.aiPirCut = aiCut; DN.aiPirGun = aiGun; DN.aiPirHarp = aiHarp; DN.aiPirMortar = aiMortar; DN.aiPirDrown = aiDrown; DN.aiPirMaster = aiMaster; DN.pirStep = step; DN.pirFace = face;
DN.PARROT_PAL = PARROT_PAL; DN.WATER_PAL = WATER;
})();

/* ======================================================================================================
   검은 돛 해적선의 보스 · 붉은수염 선장 모르그 (12/3, 사용자가 보여 준 그림 참고)
   웃통을 벗은 근육질 거한: 덥수룩한 붉은 수염·짙은 눈썹, 해골 문장을 박은 작은 갈색 해적 모자, 어깨·가슴·팔의 갈색 문신,
   은사슬 목걸이에 닻 모양 펜던트(등불 조각이 박혔어요), 은 버클 넓은 가죽띠, 허리에 두른 붉은 천, 검은 바지·장화.
   오른 어깨에 사슬 감은 큰 검은 닻을 메고 다니고, 사슬 끝은 갑판에 끌려요.
   닻 내리찍기(갑판이 갈라짐) · 크게 휘두르기 · 사슬째 돌리기(끝나면 어지러움) · 닻 던지기(걸리면 끌려와 내리찍힘, 빗나가면 갑판을 긁으며 되감김)
   · 어깨 돌진 · 체력 70%·40%에 물에 빠진 선원 셋 부르기 · 대표기 「일제 사격」(뱃전 대포가 갑판을 가로질러 쏴요) · 격노하면 찍을 때마다 충격 고리
   ====================================================================================================== */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2;
const isCap = e => e && e.dn === 'corsair';
DN.isCorsair = isCap;
Object.assign(DN.KIND_RES, { corsair: { fire: -10, cold: 15, light: -20 } });
Object.assign(DN.BOSSES, { corsair: { name: '붉은수염 선장 모르그', home: '검은 돛 해적선의 선장', uq: ['uq_corsair', 'uq_corsair2', 'uq_corsair3'], uqChance: .12 } });
Object.assign(DN.BOSS_LINE, { corsair: '하하하! 사냥선 따위로 내 배에 올라와? 좋아, 이 닻 맛을 보여 주마. 바다 밑까지 박아 주지!' });
Object.assign(DN.BOSS_TINT, { corsair: [[200, 120, 84], [255, 190, 90]] });
Object.assign(DN.BOSS_VOX, { corsair: 'corsair' });
Object.assign(DN.LATE_BOSS, { corsair: { kind: 'corsair', r: 1.25, state: 'chase', dn: 'corsair' } });
Object.assign(DN.SIG_INFO, { corsair: '일제 사격 — 뱃전 대포가 갑판을 가로질러 두 번 쏴요. 붉은 줄이 먼저, 노란 줄이 다음 · 첫 포탄이 지나간 줄로 옮겨요' });
DN.BOSS_SCALE.corsair = 1;

const CA = DN.CA = { slamW: .85, slam: .24, slamR: .85, sweepW: .7, sweep: .42, sweepR: .55, spinW: .8, spin: 2.3, dizzy: 1.2, throwW: .95, throw: 2, haul: 1.4,
  cslamW: .32, cslam: .26, dragW: .4, drag: .9, chargeW: .62, charge: .46, callW: 1.5, rec: .55 };
const CK = 1.72, AK = 2.35;   // 몸 배율(주인공의 약 1.6배) · 닻 배율 (길이 약 2.5칸)
const CC = { skin: [224, 160, 116], skinD: [186, 122, 86], tat: [112, 62, 38], hair: [204, 76, 34], pants: [44, 38, 46], boot: [58, 40, 30], bootT: [82, 58, 40], sash: [170, 36, 34], cuff: [72, 50, 36], bare: true };
const SASH2 = [128, 26, 26], BELT = [96, 60, 36], BELT2 = [70, 44, 28], SILVER = [200, 204, 214], SILVER2 = [150, 154, 166], HAT = [78, 50, 32], HAT2 = [104, 70, 46];
const AIRON = { IRON: [38, 38, 44], IRON2: [70, 70, 78], WOOD2: [48, 48, 54] };
const unit = v => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const add3 = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const fw = (e, f, s = 0) => [e.x + Math.cos(e.yaw) * f - Math.sin(e.yaw) * s, e.y + Math.sin(e.yaw) * f + Math.cos(e.yaw) * s];
function bhit(e, mul, x, y, push) {   // 모르그의 한 방 (보스 피해 ×2)
  const p = G.player; if (p.roll > 0 || G.over || p.iframe > 0) return false;
  const was = G.atkE; G.atkE = e; hurtPlayer(hitDamage(e.lvl) * 2 * mul, x, y, e.lvl, true, 'boss'); G.atkE = was;
  if (push && !(p.steadyT > 0)) { const a = Math.atan2(p.y - y, p.x - x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
  return true;
}
function standTo(e, x, y) { if (canStand(x, y, .9)) { e.x = x; e.y = y; return true; } return false; }
const planks = [[96, 68, 44], [130, 94, 60], [70, 50, 34]];

/* ---------- 움직임 ---------- */
DN.aiCorsair = (e, dt, dx, dy, dist, spd) => {
  const p = G.player, rg = !!e.raged, want = Math.atan2(dy, dx), st = e.state;
  for (const k of ['spinCd', 'throwCd', 'chargeCd']) if (e[k] > 0) e[k] -= dt;
  const face = r => { e.yaw += clamp(angDiff(want, e.yaw), -r * dt, r * dt); };
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .5; } return; }
  if (st === 'chase') {
    e.cd -= dt;
    const hpF = e.hp / e.maxHp, cn = e.callN || 0;
    if ((cn === 0 && hpF < .7) || (cn === 1 && hpF < .4)) { e.callN = cn + 1; e.state = 'callW'; e.t = CA.callW; e.beat = 0; bossVoice(e, 'roar', 1); setStatus('모르그가 닻을 치켜들고 바다를 불러요! 물에 빠진 선원들이 기어올라와요', 2.2); return; }
    if (dist > 2.8) {
      const v = (rg ? 2.7 : 2.25) * spd * dt, nx = e.x + Math.cos(e.yaw) * v, ny = e.y + Math.sin(e.yaw) * v;
      if (!standTo(e, nx, ny)) standTo(e, e.x + Math.cos(want) * v, e.y + Math.sin(want) * v);
      e.stride = (e.stride || 0) + v * 2.4;
      const s = Math.sin(e.stride), was = e._ff; e._ff = s > 0; if (was != null && was !== e._ff) { sound('og_step', .4); if (dist < 9) fsQuake('v', .9, .15, 18); }
      if ((e.rattle = (e.rattle || 0) - dt) <= 0) { e.rattle = .5 + Math.random() * .4; sound('chain_rattle', .18); }   // 끌리는 사슬
    }
    face(2.6);
    if (Math.random() < dt * .08) sound('pir_laugh', .35);
    if (e.cd > 0 || G.over) return;
    const m = (e.moves = (e.moves || 0) + 1);
    if (dist > 7.5 && !(e.throwCd > 0)) { e.state = 'throwW'; e.t = CA.throwW; e.throwCd = 6.5; e.ca = e.yaw; bossVoice(e, 'grunt'); sound('chain_rattle', .6); }
    else if (dist > 5 && !(e.chargeCd > 0)) { e.state = 'chargeW'; e.t = CA.chargeW; e.chargeCd = 5.5; bossVoice(e, 'grunt'); }
    else if (dist < 4.4) {
      if (!(e.spinCd > 0) && m % 3 === 0) { e.state = 'spinW'; e.t = CA.spinW; e.spinCd = 8; bossVoice(e, 'roar', .8); sound('chain_rattle', .7); }
      else if (m % 2) { e.state = 'slamW'; e.t = CA.slamW; bossVoice(e, 'grunt'); sound('og_lift', .8); }
      else { e.state = 'sweepW'; e.t = CA.sweepW; bossVoice(e, 'grunt'); }
    } else if (dist < 9 && !(e.throwCd > 0)) { e.state = 'throwW'; e.t = CA.throwW; e.throwCd = 6.5; e.ca = e.yaw; bossVoice(e, 'grunt'); sound('chain_rattle', .6); }
    else e.cd = .2;
  }
  // 닻 내리찍기: 머리 위로 들었다 앞 갑판에 꽂아요 (닻이 박혀 잠깐 빈틈) — 격노하면 충격 고리
  else if (st === 'slamW' || st === 'cslamW') {
    const T = CA[st]; if (st === 'slamW' && e.t > T * .3) face(2.2); else if (st === 'cslamW') face(5);
    const q = fw(e, 3.25); e.tx = q[0]; e.ty = q[1];
    if (e.t <= 0) { e.state = st === 'slamW' ? 'slam' : 'cslam'; e.t = CA[e.state]; e.hitDone = false; sound('anchor_swing', .9); }
  } else if (st === 'slam' || st === 'cslam') {
    if (!e.hitDone && e.t < CA[st] * .45) { e.hitDone = true;
      const big = st === 'cslam';
      bossImpact(e.tx, e.ty, big ? 2 : 1.75, { snd: 'anchor_slam', rocks: true, cracks: true, pfx: 'ground-slam' }); cleaveLine(e.x, e.y, e.yaw, 6.2, .45, [60, 40, 26]);
      rocks(e.tx, e.ty, 5, { spread: TAU, v: 3, vz: 5, col: planks });
      if (Math.hypot(p.x - e.tx, p.y - e.ty) < 2.3) bhit(e, big ? 1.9 : 1.75, e.tx, e.ty, 9);
      if (rg) DN.wave(e.tx, e.ty, 6.5, .75, e, 1.4, { r0: 1.5, w: .55, push: 8 });
    }
    if (e.t <= 0) { e.state = 'slamR'; e.t = CA.slamR; }
  } else if (st === 'slamR') { if (e.t < CA.slamR * .3 && !e.pulled) { e.pulled = true; sound('creak', .8); rocks(e.tx, e.ty, 4, { spread: TAU, v: 2, vz: 3, col: planks }); } if (e.t <= 0) { e.pulled = false; e.state = 'chase'; e.cd = rg ? .45 : .7; } }
  // 크게 휘두르기: 닻을 오른쪽 뒤로 젖혔다 240° 쓸어요
  else if (st === 'sweepW') { face(3); if (e.t <= 0) { e.state = 'sweep'; e.t = CA.sweep; e.hitPlayer = false; sound('anchor_swing', 1); sound('boss_whirl', .5); } }
  else if (st === 'sweep') {
    const k = 1 - e.t / CA.sweep, sw = lerp(2.1, -2.1, EASE.inOutQuad(clamp(k, 0, 1)));
    if (!e.hitPlayer && dist < 4.9 && Math.abs(angDiff(want, e.yaw)) < 2.1 && Math.abs(angDiff(want, e.yaw + sw)) < .5) { e.hitPlayer = true; if (bhit(e, 1.5, e.x, e.y, 13)) { sound('anchor_slam', .7); fsKick(want, 4); pfx('blunt-hit', p.x, p.y, { r: .9, life: .3 }); } }
    if (Math.random() < dt * 40) { const q = fw(e, Math.cos(sw) * 4.1, Math.sin(sw) * 4.1); G.sparks.push({ x: q[0], y: q[1], z: .3, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 2, t: 0, life: .35, color: planks[Math.random() * 3 | 0], small: true }); }
    if (e.t <= 0) { e.state = 'sweepR'; e.t = CA.sweepR; }
  } else if (st === 'sweepR') { if (e.t <= 0) { e.state = 'chase'; e.cd = rg ? .45 : .7; } }
  // 사슬째 돌리기: 닻이 둘레 3.8칸을 돌며 다가와요, 끝나면 어지러워 비틀 (빈틈)
  else if (st === 'spinW') { if (e.t <= 0) { e.state = 'spin'; e.t = CA.spin; e.spinA = 0; e.lastSw = -1; sound('anchor_swing', .9); } }
  else if (st === 'spin') {
    e.spinA = (e.spinA || 0) + dt * (rg ? 10 : 8.5);
    if (dist > 1.5) { const v = 1.5 * spd * dt; standTo(e, e.x + Math.cos(want) * v, e.y + Math.sin(want) * v); }
    const n = Math.floor(e.spinA / TAU); if (n !== e.lastSw) { e.lastSw = n; sound('anchor_swing', .75); sound('chain_rattle', .4); }
    const a = e.yaw + e.spinA, ax = e.x + Math.cos(a) * 3.8, ay = e.y + Math.sin(a) * 3.8;
    if (!(e.spinHitT > G.time) && p.roll <= 0 && Math.hypot(p.x - ax, p.y - ay) < 1.35) { e.spinHitT = G.time + .45; if (bhit(e, 1.1, e.x, e.y, 10)) { sound('anchor_slam', .55); fsKick(Math.atan2(p.y - e.y, p.x - e.x), 3); } }
    if (Math.random() < dt * 24) G.sparks.push({ x: ax, y: ay, z: .3, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1.2, t: 0, life: .3, color: planks[Math.random() * 3 | 0], small: true });
    if (e.t <= 0) { e.state = 'dizzy'; e.t = CA.dizzy; bossImpact(ax, ay, .8, { snd: 'anchor_slam', rocks: false, pfx: 'dirt-explosion' }); }
  } else if (st === 'dizzy') { if (Math.random() < dt * 5) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 4.6, t0: G.time }); if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
  // 닻 던지기: 머리 위로 돌리다 던져요 — 걸리면 끌려와 내리찍히고, 빗나가면 갑판을 긁으며 되감겨요 (그 줄 위도 아파요)
  else if (st === 'throwW') {
    if (e.t > .32) { face(4); e.ca = e.yaw; } else e.yaw = e.ca;
    if ((e.rattle = (e.rattle || 0) - dt) <= 0) { e.rattle = .24; sound('chain_rattle', .45); sound('swish', .3); }
    if (e.t <= 0) { e.state = 'throw'; e.t = CA.throw; e.hk = { d: 1.6, a: e.ca, v: 24, max: 13, hr: 1.0, out: true }; sound('hook_throw', 1); fsKick(e.ca + Math.PI, 2); }
  } else if (st === 'throw') {
    e.yaw = e.ca;
    const r = DN.hookFly(e, dt);
    if (r === 'hit') { DN.pirHooked(e, .6, '모르그의 닻 사슬에 걸렸어요! 끌려가요'); e.state = 'haul'; e.t = CA.haul; bossVoice(e, 'roar', .8); return; }
    if (r === 'miss') { const H = e.hk; H.out = true; H.v = 0; e.state = 'dragW'; e.t = CA.dragW; const q = [e.x + Math.cos(e.ca) * H.d, e.y + Math.sin(e.ca) * H.d]; bossImpact(q[0], q[1], .9, { snd: 'anchor_slam', rocks: true, pfx: 'dirt-explosion' }); return; }
    if (r === 'back' || e.t <= 0) { e.hk = null; e.state = 'rec'; e.t = CA.rec; }
  } else if (st === 'haul') {
    DN.hookFly(e, dt); face(8);
    if ((e.rattle = (e.rattle || 0) - dt) <= 0) { e.rattle = .2; sound('chain_rattle', .6); }
    if (Math.random() < dt * 30) G.sparks.push({ x: p.x, y: p.y, z: .05, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1.5, t: 0, life: .3, color: planks[1], small: true });
    if (!(p.pull > 0) || dist < e.r + 1.4 || e.t <= 0) { e.hk = null; p.pull = 0; p.puller = null; e.state = 'cslamW'; e.t = CA.cslamW; sound('og_lift', .9); }
  } else if (st === 'dragW') { e.yaw = e.ca; if (e.t <= 0) { e.state = 'drag'; e.t = CA.drag; e.hitPlayer = false; e.hk.out = false; e.hk.v = 18; sound('creak', .9); sound('chain_rattle', .8); } }
  else if (st === 'drag') {
    e.yaw = e.ca; const H = e.hk;
    if (H) { H.d = Math.max(1.4, H.d - 18 * dt); const ax = e.x + Math.cos(e.ca) * H.d, ay = e.y + Math.sin(e.ca) * H.d;
      if (!e.hitPlayer && p.roll <= 0 && Math.hypot(p.x - ax, p.y - ay) < 1.1) { e.hitPlayer = true; if (bhit(e, 1.0, ax, ay, -9)) { sound('anchor_slam', .6); setStatus('긁고 오는 닻에 걸려 넘어졌어요', 1.2); } }
      if (Math.random() < dt * 40) G.sparks.push({ x: ax, y: ay, z: .1, vx: (Math.random() - .5) * 3, vy: (Math.random() - .5) * 3, vz: 1.5 + Math.random() * 2, t: 0, life: .4, color: planks[Math.random() * 3 | 0], small: true });
      if (H.d <= 1.45 || e.t <= 0) { e.hk = null; e.state = 'rec'; e.t = CA.rec; } }
    else { e.state = 'rec'; e.t = CA.rec; }
  }
  // 어깨 돌진: 웅크렸다 앞으로 들이받아요 (벽이면 멈춤)
  else if (st === 'chargeW') { if (e.t > .2) { face(5); e.ca = e.yaw; } else e.yaw = e.ca; if (e.t <= 0) { e.state = 'charge'; e.t = CA.charge; e.hitPlayer = false; sound('sk_whoosh', 1); dustRing(e.x, e.y, 8, .9); } }
  else if (st === 'charge') {
    e.yaw = e.ca; const v = 13 * dt;
    if (!standTo(e, e.x + Math.cos(e.ca) * v, e.y + Math.sin(e.ca) * v)) { e.t = 0; bossImpact(e.x + Math.cos(e.ca) * 1.4, e.y + Math.sin(e.ca) * 1.4, 1.2, { snd: 'boss_slam', rocks: true, pfx: 'heavy-landing' }); }
    e.stride = (e.stride || 0) + v * 2;
    if (Math.random() < dt * 30) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -Math.cos(e.ca) * 2, vy: -Math.sin(e.ca) * 2, vz: .8, t: 0, life: .3, color: planks[1], small: true });
    if (!e.hitPlayer && dist < e.r + 1.2 && Math.abs(angDiff(want, e.ca)) < 1.2) { e.hitPlayer = true; if (bhit(e, 1.4, e.x, e.y, 14)) { sound('anchor_slam', .7); fsKick(e.ca, 4); pfx('blunt-hit', p.x, p.y, { r: .9, life: .3 }); } }
    if (e.t <= 0) { e.state = 'rec'; e.t = CA.rec + .2; }
  }
  // 부르기: 닻을 하늘로 치켜들고 고함 — 뱃전 밑에서 물에 빠진 선원 셋이 기어올라와요
  else if (st === 'callW') {
    if ((e.beat = (e.beat || 0) - dt) <= 0) { e.beat = .5; fsQuake('v', 1.6, .2, 14); }
    if (e.t <= 0) {
      let spots = DN.railSpots(3, p, 15, true); if (spots.length < 3) spots = spots.concat(DN.railSpots(3 - spots.length, p, 18));
      spots.forEach((q, i) => later(i * .18, () => { if (alive(e)) DN.drownCall(q, e.lvl - 2, e); }));
      e.state = 'rec'; e.t = .7;
    }
  } else if (st === 'rec') { if (e.t <= 0) { e.state = 'chase'; e.cd = rg ? .55 : .95; } }
};
const aiP = DN.ai;
DN.ai = (e, dt, dx, dy, dist, spd) => isCap(e) ? DN.aiCorsair(e, dt, dx, dy, dist, spd) : aiP(e, dt, dx, dy, dist, spd);
// 대표기 '일제 사격': 뱃전 대포가 갑판을 가로질러 두 차례 쏴요 (배의 가로 방향 줄들, 둘째 줄은 첫째 줄 사이)
const sgP = DN.sig;
DN.sig = (e, id, a) => {
  if (id !== 'corsair') return sgP(e, id, a);
  if (!(e.state === 'chase' || e.state === 'rec')) { e.sigCd = .5; return false; }
  const s = MAP.ship, p = G.player; if (!s) return false;
  const c = Math.cos(s.a), sn = Math.sin(s.a), pu = SEA.local(s, p.x, p.y)[0], bA = s.a + Math.PI / 2;
  const fx = { warn: 'charge-up', boom: ['explosion', 'dirt-explosion'] };
  const lane = (u, T) => {
    const col = T < 2 ? [255, 110, 80] : [255, 206, 110];
    const w = SEA.hwAt(s, u); if (w < 2) return;
    const x0 = s.x + c * u + sn * (w + .4), y0 = s.y + sn * u - c * (w + .4);
    sigAdd(e, { shape: 'line', x: x0, y: y0, a: bA, len: 2 * w + .8, w: .9, T, col, mul: 2.2, fx });
    later(T - .04, () => { const sd = Math.random() < .5 ? -1 : 1, mx = s.x + c * u - sn * sd * (w - .2), my = s.y + sn * u + c * sd * (w - .2); DN.pirMuzzle(mx, my, 1.4, bA + (sd > 0 ? Math.PI : 0), true); pfx('smoke-bomb', mx, my, { z: 1.3, r: .7, life: .8 }); });
  };
  for (const k of [-2, 0, 2]) lane(pu + k * 1.9, 1.3);
  for (const k of [-3, -1, 1, 3]) lane(pu + k * 1.9, 2.15);
  later(1.25, () => sound('cannon', .9)); later(2.1, () => sound('cannon', .9));
  e.state = 'rec'; e.t = 1.1;
  return true;
};

/* ---------- 자세 (몸 단위: 앞, 옆, 높이 · 몸틀 pirBody brute) ---------- */
function capPose(e) {
  const st = e.state, u = k => clamp(1 - e.t / k, 0, 1), t = G.time, sw = Math.sin(e.stride || 0) * .14;
  const T = { lean: .12, crouch: .06, hR: [.2, .44, 1.62], hL: [.12 + sw, -.58, .98], head: 0, look: 0, tw: 0, legW: .06, footF: 0, snap: 10 };
  if (st === 'dead') { const k = EASE.inQuad(clamp(1 - e.t / .5, 0, 1)); return { ...T, crouch: .9, lean: lerp(.2, -.5, k), head: -.6, hR: [-.2, .6, 1.4], hL: [-.2, -.6, 1.4], snap: 14 }; }
  if (st === 'groggy') return { ...T, crouch: .75, head: .55, lean: .35, hR: [.5, .45, .55], hL: [.4, -.45, .6], snap: 8 };
  if (st === 'dizzy') return { ...T, head: .35, look: Math.sin(t * 6) * .6, lean: .18 + Math.sin(t * 4) * .08, crouch: .15, hR: [.35, .5, .9], hL: [.3, -.5, .95], snap: 8 };
  if (st === 'slamW' || st === 'cslamW') { const k = EASE.outQuad(u(CA[st])); return { ...T, hR: [lerp(.2, -.12, k), lerp(.44, .16, k), lerp(1.62, 2.55, k)], hL: [lerp(.12, -.1, k), lerp(-.58, -.08, k), lerp(.98, 2.5, k)], lean: -.22 * k, head: -.25 * k, crouch: .05, footF: .15, snap: 11 }; }
  if (st === 'slam' || st === 'cslam') return { ...T, hR: [.85, .14, .85], hL: [.82, -.04, .9], lean: .62, crouch: .38, head: .1, footF: .3, legW: .12, snap: 40 };
  if (st === 'slamR') return { ...T, hR: [.82, .14, .8], hL: [.8, -.04, .85], lean: .55, crouch: .34, footF: .3, legW: .12, snap: 8 };
  if (st === 'sweepW') { const k = EASE.outQuad(u(CA.sweepW)); return { ...T, hR: [lerp(.2, -.35, k), lerp(.44, .7, k), lerp(1.62, 1.25, k)], hL: [lerp(.12, -.15, k), lerp(-.58, .45, k), lerp(.98, 1.3, k)], tw: .9 * k, crouch: .22, legW: .14, snap: 10 }; }
  if (st === 'sweep') { const k = EASE.inOutQuad(u(CA.sweep)), ph = lerp(2.1, -2.1, k); return { ...T, hR: [.4 + Math.cos(ph) * .45, Math.sin(ph) * .55, 1.3], hL: [.35 + Math.cos(ph) * .4, Math.sin(ph) * .45 - .05, 1.32], tw: lerp(.9, -.9, k), lean: .25, crouch: .2, legW: .14, snap: 30 }; }
  if (st === 'sweepR') return { ...T, hR: [.3, -.6, 1.15], hL: [.25, -.4, 1.2], tw: -.8, lean: .25, crouch: .15, snap: 8 };
  if (st === 'spinW') { const k = u(CA.spinW); return { ...T, hR: [.3, .55, 1.4], hL: [.3, .3, 1.42], tw: .9 * k, crouch: .3, legW: .16, snap: 10 }; }
  if (st === 'spin') return { ...T, hR: [.6, .2, 1.5], hL: [.6, .02, 1.5], lean: -.12, crouch: .26, legW: .16, snap: 30 };
  if (st === 'throwW') return { ...T, hR: [.12, .22, 2.55], hL: [.25, -.4, 1.2], lean: -.08, head: -.2, tw: .2, snap: 14 };
  if (st === 'throw' || st === 'dragW') return { ...T, hR: [.85, .1, 1.55], hL: [.3, -.42, 1.1], lean: .35, tw: -.3, footF: .3, snap: 30 };
  if (st === 'haul' || st === 'drag') { const r = Math.sin(t * 11) * .14; return { ...T, hR: [.4 + r, .18, 1.35], hL: [.55 - r, .02, 1.3], lean: -.25, crouch: .2, footF: -.25, legW: .12, snap: 14 }; }
  if (st === 'chargeW') { const k = u(CA.chargeW); return { ...T, lean: .45 * k, crouch: .3 * k, footF: .3, legW: .1, head: .1, snap: 10 }; }
  if (st === 'charge') return { ...T, lean: .6, crouch: .25, footF: .2, hL: [.55, -.35, 1.3], snap: 20 };
  if (st === 'callW') return { ...T, hR: [.12, .36, 2.75], hL: [.3, -.6, 1.5], lean: -.18, head: -.45, look: Math.sin(t * 2.2) * .2, snap: 9 };
  return T;
}

/* ---------- 그리기 ---------- */
const SKULL = ['.www.', 'wbwbw', 'wwwww', '.w.w.'];   // 모자 앞 해골 문장 (w 흰 뼈 · b 눈구멍)
function capCol(fl) { return c => fl ? FLASH : c; }
function anchorCol(fl) { return c => fl ? FLASH : c === DN.PIR_C.IRON ? AIRON.IRON : c === DN.PIR_C.IRON2 ? AIRON.IRON2 : c === DN.PIR_C.WOOD2 ? AIRON.WOOD2 : c; }
function pendantCol(fl) { return c => fl ? FLASH : c === DN.PIR_C.IRON ? SILVER : c === DN.PIR_C.IRON2 ? SILVER2 : c === DN.PIR_C.WOOD2 ? SILVER2 : c; }
function drawCorsair(e) {
  const st = e.state, fl = e.flash > 0 && st !== 'dead', col = capCol(fl), t = G.time;
  const S = DN.pirPose(e, capPose(e)), run = (st === 'chase' && DN.pirMoving(e)) || st === 'charge' ? .8 : 0;
  const spin = st === 'spin' ? (e.spinA || 0) : 0;
  const B = DN.pirBody(e, { k: CK, C: CC, S, run: st === 'chase' ? .8 : st === 'charge' ? 1 : 0, gait: e.stride || 0, sq: DN.pirSq(e), brute: 1, bareArms: true, beard: 3, hat: 'hair', spin });
  const k = B.k, hip = B.hip, P = B.P, H = B.H, lit = !fl && st !== 'dead';
  // 배·복근: 가슴 아래 두툼한 배, 갈라진 근육 그늘
  { const b = P(.2 + (S.lean || 0) * .3, 0, hip + .4); sphere(b[0], b[1], b[2], .27 * k, col(CC.skin), 'solid');
    if (lit) { const q = partProj(b, .27 * k), pts = []; for (let r = -2; r <= 2; r++) { pts.push([q.sx | 0, (q.sy + r * 2) | 0]); for (const sd of [-1, 1]) pts.push([(q.sx + sd * 3) | 0, (q.sy + r * 2.4 - 1) | 0]); } dotsOn(q, pts, rgb(...CC.skinD)); } }
  // 위팔 문신 (어깨에서 이어진 갈색 무늬)
  if (lit) for (const j of [0, 1]) { const q = lerp3(B.sh[j], B.el[j], .45); partMarks(q, .16 * k, 23 + j * 9, { cracks: 3, crackC: CC.tat, wig: .8, len: .8 }); }
  // 허리: 붉은 천을 두르고 무릎 위까지 늘어뜨려요 (앞뒤 자락이 걸음에 흔들림), 그 위 넓은 가죽띠 · 징 · 은 버클
  { const g = e.stride || 0, sw = Math.sin(g) * .06 * (st === 'chase' ? 1 : 0);
    for (let n = 0; n < 12; n++) { const a = n / 12 * TAU, ca = Math.cos(a), sa = Math.sin(a), q = P((S.lean || 0) * .1 + ca * .36, sa * .36, hip + .14);
      sphere(q[0], q[1], q[2], .12 * k, col(n & 1 ? SASH2 : CC.sash), 'cloth');
      if (Math.abs(sa) < .96) { const L = ca > 0 ? .5 : .42, b2 = P((S.lean || 0) * .05 + ca * .42 + sw * ca, sa * .44, hip + .14 - L); taper(q, b2, .1 * k, .075 * k, col(n & 1 ? CC.sash : SASH2), 'cloth'); } }
    for (const d of [0, .08]) taper(P(.3, .22, hip + .12), P(.36 + sw, .3 + d, hip - .42 + d), .07 * k, .04 * k, col(CC.sash), 'cloth');   // 매듭 끝
    for (let n = 0; n < 14; n++) { const a = n / 14 * TAU, q = P((S.lean || 0) * .12 + Math.cos(a) * .37, Math.sin(a) * .37, hip + .3); sphere(q[0], q[1], q[2], .1 * k, col(n & 1 ? BELT2 : BELT), 'leather');
      if (n & 1) { const s2 = P((S.lean || 0) * .12 + Math.cos(a) * .45, Math.sin(a) * .45, hip + .3); sphere(s2[0], s2[1], s2[2], .028 * k, col(SILVER), 'gloss'); } }
    const bk = P((S.lean || 0) * .12 + .45, 0, hip + .3); obb(bk, [B.fx * .03 * k, B.fy * .03 * k, 0], [B.sx * .13 * k, B.sy * .13 * k, 0], [0, 0, .1 * k], col(SILVER), 'gloss');
    sphere(bk[0] + B.fx * .03 * k, bk[1] + B.fy * .03 * k, bk[2], .045 * k, col(SILVER2), 'gloss'); }
  // 은사슬 목걸이 + 닻 펜던트 (등불 조각이 박혀 빛나요)
  { const ln = (S.lean || 0), pts = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12, sd = lerp(-.24, .24, u), dip = Math.sin(u * Math.PI); pts.push(P(ln * .6 + .2 + dip * .2, sd * (1 - dip * .25), hip + .98 - dip * .3)); }
    pts.forEach((q, i) => sphere(q[0], q[1], q[2], (i & 1 ? .022 : .03) * k, col(i & 1 ? SILVER2 : SILVER), 'gloss'));
    const top = P(ln * .6 + .42, 0, hip + .66);
    DN.anchorArt(top, [B.fx * .15, B.fy * .15, 1], [B.sx, B.sy, 0], .17 * k, pendantCol(fl));
    if (lit) drawLampShard(P(ln * .6 + .46, 0, hip + .56), .05 * k, [B.fx, B.fy, .2], .7); }
  // 작은 해적 모자: 짙은 갈색 삼각모, 앞에 흰 해골 문장
  { const H2 = (f, s, h) => H(f * .82, s * .82, h * .82 + .06);
    DN.tricorn(H2, k * .82, col(HAT), col(HAT2), null, false);
    const c = H(-.024, 0, .17), fr = project(...H(.27, 0, .21)), cq = project(...c);
    if (lit && fr.d > cq.d) { const ox = (fr.sx | 0) - 2, oy = (fr.sy | 0) - 2, wh = rgb(236, 232, 220), bk = rgb(26, 18, 14);
      SKULL.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; const ix = ox + x, iy = oy + y; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return; const i = iy * W + ix; if (fr.d < zb[i] - .15) return; pix[i] = ch === 'w' ? wh : bk; })); } }
  // 큰 검은 닻과 사슬
  const hand = B.wr[1], hand2 = lerp3(B.wr[0], B.wr[1], .5), acol = anchorCol(fl);
  let top, up, side, ring = null;
  const AL = 1.05 * AK;
  if (st === 'slamW' || st === 'cslamW') { const kk = EASE.outQuad(clamp(1 - e.t / CA[st], 0, 1)); top = hand2.slice(); up = unit([B.fx * lerp(.6, .85, kk), B.fy * lerp(.6, .85, kk), lerp(-.8, .2, kk)]); side = [B.sx, B.sy, 0]; }
  else if ((st === 'slam' || st === 'cslam' || st === 'slamR') && e.tx != null) { top = hand2.slice(); up = unit([top[0] - e.tx, top[1] - e.ty, top[2] - .2]); side = [B.sx, B.sy, 0]; }
  else if (st === 'sweepW' || st === 'sweep' || st === 'sweepR') { top = hand2.slice(); const sa = e.yaw + (S.tw || 0) * .45 + (st === 'sweepW' ? 2.4 : st === 'sweepR' ? -1.2 : 0), ex = [Math.cos(sa), Math.sin(sa), 0];
    if (st === 'sweep') { const kk = EASE.inOutQuad(clamp(1 - e.t / CA.sweep, 0, 1)), ph = e.yaw + lerp(2.1, -2.1, kk); ex[0] = Math.cos(ph); ex[1] = Math.sin(ph); }
    up = unit([-ex[0], -ex[1], .25]); side = [0, 0, 1]; }
  else if (st === 'spin' || st === 'spinW') { const a = e.yaw + spin + (st === 'spinW' ? 2.6 : 0), R = st === 'spin' ? 3.8 : 1.9; ring = [e.x + Math.cos(a) * (R - AL * .5), e.y + Math.sin(a) * (R - AL * .5), 1.25];
    top = ring; up = [-Math.cos(a), -Math.sin(a), .1]; side = [-Math.sin(a), Math.cos(a), 0]; }
  else if (st === 'throwW') { const a = t * 13; ring = add3(add3(hand, [Math.cos(a), Math.sin(a), 0], 1.5), [0, 0, 1], .5); top = ring; up = [-Math.cos(a), -Math.sin(a), .2]; side = [0, 0, 1]; }
  else if (e.hk && (st === 'throw' || st === 'haul' || st === 'dragW' || st === 'drag')) { const H0 = e.hk, a = st === 'haul' ? Math.atan2(G.player.y - e.y, G.player.x - e.x) : e.ca, d = st === 'haul' ? Math.hypot(G.player.x - e.x, G.player.y - e.y) : H0.d;
    ring = [e.x + Math.cos(a) * (d - AL * .45), e.y + Math.sin(a) * (d - AL * .45), st === 'throw' && H0.out ? 1.1 : .55]; top = ring; up = unit([-Math.cos(a), -Math.sin(a), st === 'throw' && H0.out ? .2 : .55]); side = [-Math.sin(a), Math.cos(a), 0]; }
  else if (st === 'callW') { top = hand.slice(); up = [0, 0, -1]; side = [B.sx, B.sy, 0]; }
  else if (st === 'groggy' || st === 'dizzy' || st === 'dead') { const g0 = P(.7, .9, .1); top = [g0[0], g0[1], 1.0]; up = unit([B.sx * .2, B.sy * .2, 1]); side = [B.fx, B.fy, 0]; ring = top; }   // 내려놓은 닻
  else {   // 어깨에 멘 닻: 고리는 오른손에, 자루는 어깨를 넘어 바깥 위로, 갈고리 두 팔은 앞에서 보이게 펼쳐요
    top = add3(hand, [B.fx, B.fy, 0], .1 * k); up = unit([B.fx * .3 - B.sx * .55, B.fy * .3 - B.sy * .55, -.78]);
    side = unit([up[1] * 0 - up[2] * B.fy, up[2] * B.fx - up[0] * 0, up[0] * B.fy - up[1] * B.fx]); }
  DN.anchorArt(top, up, side, AK, acol);
  // 사슬: 고리에서 손목에 두 번 감기고, 늘어져 갑판에 끌려요 (던지면 손에서 닻까지)
  const ch = DN.pirChain, ck = 1.35;
  for (let n = 0; n < 6; n++) { const u2 = .25 + n * .1, q = lerp3(B.el[1], B.wr[1], u2), a = n * 2.2 + t * 0, o = .09 * k; sphere(q[0] + Math.cos(a) * o * B.sx, q[1] + Math.cos(a) * o * B.sy, q[2] + Math.sin(a) * o, .05 * k, col(n & 1 ? AIRON.IRON2 : AIRON.IRON), 'gloss'); }
  if (ring) ch(B.wr[1], ring, st === 'spin' ? .1 : .35, ck, acol);
  else ch(top, B.wr[1], .12, ck, acol);
  { const g0 = ring ? ring : B.wr[1], drop = P(.15, .75, .08), back = -(1.2 + (st === 'chase' ? .4 : 0)), wig = Math.sin((e.stride || 0) * .5) * .25;
    if (!ring) ch(B.wr[1], drop, .02, ck, acol);
    ch(ring ? B.wr[1] : drop, P(back, .9 + wig, .06), ring ? .9 : 0, ck, acol);
    ch(P(back, .9 + wig, .06), P(back - 1.3, .55 - wig, .06), 0, ck, acol);
    if (ring) void g0; }
  if (lit && e.raged && !STILL && Math.random() < .3) { const q = P((Math.random() - .5) * .6, (Math.random() - .5) * 1, hip + .6 + Math.random() * .6); G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: 0, vy: 0, vz: 1.2, t: 0, life: .45, color: [255, 120, 70], float: true, small: true }); }
}
const drP = DN.drawer;
DN.drawer = e => isCap(e) ? drawCorsair : drP(e);
DN.drawCorsair = drawCorsair; DN.capPose = capPose;
const bcP = DN.bodyC;
DN.bodyC = e => isCap(e) ? CC.skin : DN.isPir && DN.isPir(e) ? (e.dn === 'pdrowned' ? [132, 160, 150] : e.dn === 'pcannon' ? [58, 56, 62] : [204, 152, 112]) : bcP ? bcP(e) : null;
// 쓰러질 때: 닻을 놓치고(쿵) 무릎 꿇었다 갑판에 엎어져요, 목걸이의 조각이 빛나요
const deP = DN.death;
DN.death = e => {
  if (!isCap(e)) return deP(e);
  const p = G.player; if (e.hk && p.puller === e) { p.pull = 0; p.puller = null; } e.hk = null;
  later(.45, () => { const q = fw(e, .9, 1.6); bossImpact(q[0], q[1], 1.2, { snd: 'anchor_slam', rocks: true, pfx: 'heavy-landing' }); });
  later(1.25, () => { const q = fw(e, 1.6); bossImpact(q[0], q[1], 1.6, { snd: 'boss_slam', rocks: true, pfx: 'heavy-landing' }); pfx('holy-pillar', e.x, e.y, { r: 1.2, life: 1.2, light: .8 }); });
};
const rsP = DN.reset;
DN.reset = () => { rsP(); const p = G.player; if (p && p.puller && isCap(p.puller)) { p.pull = 0; p.puller = null; } };
// 예고: 찍을 자리 · 휘두를 부채꼴 · 돌릴 고리 · 던질 줄 · 되감길 줄 · 돌진 줄
const dwP = DN.drawWorld;
DN.drawWorld = () => {
  dwP();
  const tick = Math.floor(G.time * 12);
  for (const e of G.enemies) {
    if (!isCap(e) || !alive(e)) continue;
    const st = e.state;
    if ((st === 'slamW' || st === 'cslamW') && e.tx != null) { DN.areaMark(e.tx, e.ty, 2.3, 1 - e.t / CA[st]); if (st === 'slamW') lineMark(e.x, e.y, e.yaw, 6.2, .3, HURT, tick); }
    else if (st === 'sweepW') DN.sectorMark(e.x, e.y, e.yaw, 4.2, 4.9, 1 - e.t / CA.sweepW, 1.2);
    else if (st === 'spinW') { const k = 1 - e.t / CA.spinW; warnDisc(e.x, e.y, 5.15, k, null, 2.45); ring(e.x, e.y, 5.1, 48, k > .7 && tick & 1 ? rgb(255, 236, 220) : HURT, true); ring(e.x, e.y, 2.5, 26, HURT, true); }
    else if (st === 'spin') { warnDisc(e.x, e.y, 5.15, 1, null, 2.45); ring(e.x, e.y, 5.1, 48, HURT, true); }   // 닻은 몸에서 3.8칸, 닿는 반경 1.35
    else if (st === 'throwW' && e.ca != null) lineMark(e.x, e.y, e.ca, 13, .7, e.t < .32 ? rgb(255, 236, 220) : HURT, tick);
    else if ((st === 'dragW' || st === 'drag') && e.hk) lineMark(e.x, e.y, e.ca, e.hk.d, .8, st === 'dragW' && tick & 1 ? rgb(255, 236, 220) : HURT, tick);
    else if (st === 'chargeW') lineMark(e.x, e.y, e.ca != null ? e.ca : e.yaw, 6.4, .9, e.t < .2 ? rgb(255, 236, 220) : HURT, tick);
  }
};
})();

/* ---------- 도감: 검은 돛 바다의 적 (순환) ---------- */
(() => {
'use strict';
const DN = window.DN, TAU = Math.PI * 2, SEA = new Set(['pcutlass', 'pgunner', 'pharpoon', 'pdrowned', 'pcannon', 'pmaster', 'corsair']);
Object.assign(DN.GAL, {
  pcutlass: { reg: 12, name: '해적 칼잡이', type: '일반 적', icon: '🗡️', desc: '줄무늬 셔츠에 두건을 두른 해적. 굽은 해적검을 들고 내 둘레를 빙빙 돌며 깐족대다가(가끔 멈춰 비웃어요) 칼을 치켜들고(부채꼴) 두 번까지 베어요. 조금 떨어져 있으면 곧게 내달려 찔러요(줄). 한 번에 둘만 덤비고 나머지는 둘레를 돌아요.', rows: [['체력', '보통의 0.8배'], ['베기', '부채꼴 2.45칸 · 0.85배 · 두 번까지'], ['내달려 찌르기', '줄 4.6칸 · 1.05배 · 4.5초마다'], ['덤비기', '한 번에 둘까지']] },
  pgunner: { reg: 12, name: '해적 총잡이', type: '일반 적', icon: '🔫', desc: '삼각모에 긴 조끼를 입은 해적. 5~8칸을 두고 옆걸음 치다가 수발총을 겨눠요 — 붉은 점선이 나를 따라오다 마지막 순간 흰빛으로 멈추면 탕! 그 줄에서 비켜요. 쏜 뒤엔 꽂을대로 다시 장전하느라 한참 빈틈. 바짝 붙으면 총자루로 후려치고 물러나요.', rows: [['체력', '보통의 0.62배'], ['총알', '겨누기 0.85초 · 0.95배 · 12.5칸'], ['장전', '1.35초 빈틈'], ['총자루', '2.1칸 · 0.75배 · 밀침']] },
  pharpoon: { reg: 12, name: '해적 작살잡이', type: '일반 적', icon: '🔱', desc: '털모자를 쓴 덩치 큰 고래잡이 해적. 4~8칸에서 작살을 머리 뒤로 젖혔다(긴 줄) 던져요 — 꽂히면 밧줄로 끌어당겨 찌르고, 빗나가면 줄을 감아 거둬들여요. 바짝 붙으면 작살로 찔러요.', rows: [['체력', '보통의 0.9배'], ['작살', '줄 10칸 · 0.8배 · 걸리면 끌려감'], ['찌르기', '2.5칸 · 1배']] },
  pdrowned: { reg: 12, name: '물에 빠진 선원', type: '일반 적', icon: '🧟', desc: '바다에 빠져 죽은 선원. 해초를 뒤집어쓰고 뱃전 밑 물속에 숨어 있다가(안 보여요) 가까이 오면 첨벙 뱃전을 기어올라와요. 느릿느릿 다가와 두 팔을 들었다 덥석 붙잡아요. 선장 모르그가 닻을 치켜들고 바다를 부르면 셋씩 올라와요.', rows: [['체력', '보통의 0.42배'], ['나타남', '6.5칸 안으로 다가오면'], ['붙잡기', '1.9칸 · 0.8배'], ['전리품', '없음']] },
  pcannon: { reg: 12, name: '갑판 박격포', type: '일반 적', icon: '💣', desc: '갑판에 박아 둔 짧고 굵은 박격포. 제자리에서 나를 겨눠 고개를 들고 심지에 불을 붙이면 쾅 — 포탄이 높이 날아 내 자리에 떨어져요(빨간 고리가 내 둘레에). 해적도 휘말려요. 부서지면 남은 화약이 터지니 곁에서 떨어져요.', rows: [['체력', '보통의 0.8배'], ['포탄', '3~4.2초마다 · 반경 1.6칸 · 1.3배'], ['거리', '2.4~16칸'], ['부서질 때', '반경 2.1칸 펑']] },
  pmaster: { reg: 12, name: '포수장', type: '정예', icon: '🎖️', desc: '붉은 긴 코트에 흰 깃털 단 큰 삼각모, 땋은 수염과 안대. 가슴엔 화약 단지 띠를 둘렀어요. 나팔총을 들어(넓은 부채꼴) 산탄을 쏘고, 화약 단지 셋을 내 자리·앞·옆으로 던져요(고리). 붙으면 개머리판으로 세게 밀쳐요. 쏜 뒤 장전하는 동안이 빈틈.', rows: [['체력', '정예'], ['산탄', '부채꼴 6.2칸 · 1.55배 · 크게 밀침 · 3.2초마다'], ['화약 단지', '셋 · 반경 1.35칸 · 1.05배 · 6초마다'], ['개머리판', '2.3칸 · 1.15배']] },
  corsair: { reg: 12, name: '붉은수염 선장 모르그', type: '보스', icon: '⚓', desc: '검은 돛 해적선의 선장. 웃통을 벗은 근육질 거한으로, 덥수룩한 붉은 수염에 해골 문장을 박은 작은 갈색 모자를 쓰고, 어깨·가슴·팔에 갈색 문신을 새겼어요. 은사슬 목걸이의 닻 펜던트에 등불 조각을 박아 넣었고, 오른 어깨에 사슬 감은 큰 검은 닻을 메고 다녀요(사슬 끝이 갑판에 끌려요). 닻 내리찍기(갑판이 길게 갈라짐) · 크게 휘두르기(넓은 부채꼴) · 사슬째 돌리기(끝나면 어지러워 비틀) · 닻 던지기(걸리면 끌려와 내리찍히고, 빗나가면 갑판을 긁으며 되감겨요 — 그 줄도 아파요) · 어깨 돌진. 체력 70%·40%엔 닻을 치켜들어 물에 빠진 선원 셋을 불러요. 대표기 「일제 사격」: 뱃전 대포가 갑판을 가로질러 두 번 쏴요. 격노하면 찍을 때마다 충격 고리.', rows: [['체력', '보스'], ['약점', '번개 −20% · 불 −10% (냉기 +15%)'], ['내리찍기', '반경 2.3칸 · 3.5배 피해'], ['닻 던지기', '13칸 · 걸리면 끌려와 3.8배'], ['일제 사격', '갑판 가로 줄 일곱 · 두 차례']] },
});
const gs0 = DN.galSpawn;
DN.galSpawn = (id, at) => {
  if (!SEA.has(id)) return gs0(id, at);
  G.enemies = []; DN.reset();
  if (id === 'corsair') { spawnEnemy('boss', at, at, 29); Object.assign(G.enemies[0], DN.LATE_BOSS.corsair, { bossId: 'corsair' }); }
  else if (id === 'pmaster') { spawnEnemy('elite', at, at, 28); Object.assign(G.enemies[0], { dn: 'pmaster', ename: '포수장', r: .95, kind: 'pmaster', pal: null, labelZ: 3.6 }); }
  else spawnEnemy(id, at, at, 27);
  const e = G.enemies[0]; Object.assign(e, { awake: true, hx: e.x, hy: e.y, state: 'chase', sub: null, t: 0, cd: 9, yaw: .785, flash: 0, bornT: -9, bob: e.bob || .3, lurk: false, hk: null });
};
const gsd0 = DN.GAL_SOUNDS, TOOL = '합성 (tools/dnsfx.py)', MIX = '기존 샘플 겹침', VOX = 'CC0 녹음을 다듬음 (tools/dnsfx.py)';
DN.GAL_SOUNDS = SRC => [...gsd0(SRC), ['던전 · 검은 돛 바다', [
  ['pir_yell', '해적 기합', '칼잡이·작살잡이 덤빌 때', VOX], ['pir_laugh', '해적 웃음', '깐족대기 · 선장', VOX], ['pir_die', '해적 쓰러짐', '해적이 죽을 때', VOX], ['parrot', '앵무새', '갑판의 앵무새', TOOL],
  ['cutlass', '해적검 휘두름', '칼잡이 베기·찌르기', MIX], ['cutlass_hit', '해적검에 베임', '칼잡이', MIX],
  ['pistol_cock', '공이 젖힘', '총잡이·포수장 겨누기', MIX], ['pistol', '수발총 탕', '총잡이 · 포수장 산탄', TOOL], ['ramrod', '꽂을대 장전', '쏜 뒤 빈틈', MIX], ['ball_hit', '총알 맞음', '총알 · 개머리판', MIX], ['ball_miss', '총알 빗나감', '나무에 박혀 튐', MIX],
  ['harpoon_throw', '작살 던지기', '작살잡이', MIX], ['harpoon_hit', '작살 꽂힘', '걸려서 끌려갈 때', MIX],
  ['fuse', '심지', '박격포 · 화약 단지', TOOL], ['cannon', '대포 쾅', '박격포 · 일제 사격', TOOL], ['cball_fly', '포탄 휘파람', '떨어지기 직전', TOOL], ['cball_hit', '포탄 터짐', '포탄·화약 단지', MIX],
  ['creak', '나무 삐걱', '배 · 닻 뽑기', TOOL], ['splash', '물 첨벙', '물에 빠짐 · 선원이 올라옴', TOOL], ['drown_groan', '선원 신음', '물에 빠진 선원', VOX], ['drown_rise', '기어올라옴', '물에 빠진 선원', MIX],
  ['anchor_swing', '닻 휘두름', '모르그 내리찍기·휘두르기·돌리기', MIX], ['anchor_slam', '닻 쾅', '내리찍기 · 닻이 떨어질 때', MIX], ['hook_throw', '닻 던지기', '모르그 닻 던지기', MIX],
  ['bv_corsair_roar', '모르그 포효', '깨어날 때 · 격노 · 선원 부르기', SRC], ['bv_corsair_grunt', '모르그 으르렁', '기술 준비', SRC], ['bv_corsair_die', '모르그 마지막 울음', '쓰러질 때', SRC]]]];
const go0 = DN.galOwnDeath;
DN.galOwnDeath = e => go0(e) || SEA.has(e.dn);
const gl0 = DN.galShotLand;
DN.galShotLand = s => {
  if (s.kind === 'ball') { pfx('ricochet', s.x, s.y, { z: s.z, r: .35, life: .25 }); sound('ball_miss', .3); return; }
  if (s.kind === 'cball') { pfx(s.small ? 'dirt-explosion' : 'explosion', s.x, s.y, { r: s.small ? .9 : 1.2, life: .55 }); sound('cball_hit', s.small ? .35 : .5); rocks(s.x, s.y, 3, { spread: TAU, v: 3, vz: 4, col: [[96, 68, 44], [130, 94, 60], [70, 50, 34]] }); return; }
  if (gl0) gl0(s);
};
function seg(L, t) { let u = t, i = 0; while (i < L.length - 1 && u >= L[i][1]) { u -= L[i][1]; i++; } return { st: L[i][0], T: L[i][1], u, rest: Math.max(0, L[i][1] - u), i }; }
const total = L => L.reduce((a, b) => a + b[1], 0);
const CUT_L = [['chase', 1.2], ['taunt', .9], ['slashW', .42], ['slash', .16], ['slashW', .26], ['slash', .16], ['rec', .5], ['back', .7], ['lungeW', .55], ['lunge', .24], ['rec', .55]];
const GUN_L = [['chase', 1.2], ['aim', .85], ['fire', .22], ['reload', 1.35], ['chase', .7], ['whipW', .36], ['whip', .18], ['back', .5]];
const HARP_L = [['chase', 1], ['harpW', .75], ['harp', .6], ['recall', .7], ['chase', .7], ['jabW', .42], ['jab', .2], ['chase', .6]];
const DRN_L = [['under', 1.2], ['climb', .9], ['chase', 1.4], ['grabW', .55], ['grab', .22], ['chase', 1]];
const CAN_L = [['chase', 1.4], ['aimC', .8], ['chase', 1.6]];
const MAS_L = [['chase', 1.2], ['blastW', .8], ['blast', .3], ['reload', 1.6], ['chase', .4], ['bombW', .55], ['bomb', 1.05], ['back', .4], ['chase', .6], ['bashW', .45], ['bash', .2], ['back', .6]];
const CAP_L = () => { const A = DN.CA; return [['chase', 1.4], ['slamW', A.slamW], ['slam', A.slam], ['slamR', A.slamR], ['rec', .3], ['sweepW', A.sweepW], ['sweep', A.sweep], ['sweepR', A.sweepR], ['chase', .4],
  ['spinW', A.spinW], ['spin', A.spin], ['dizzy', A.dizzy], ['rec', .3], ['throwW', A.throwW], ['throw', .6], ['dragW', A.dragW], ['drag', .55], ['rec', .3], ['chargeW', A.chargeW], ['charge', A.charge], ['rec', .4],
  ['callW', A.callW], ['rec', .3], ['groggy', 1.4], ['dead', .6]]; };
const gf0 = DN.galFrame;
DN.galFrame = (e, t, dt) => {
  if (!SEA.has(e.dn)) return gf0(e, t, dt);
  const once = (key, f) => { if (e._g !== key) { e._g = key; f(); } };
  const F = .785, P = G.player, fx = Math.cos(F), fy = Math.sin(F), at = (f, s = 0) => [e.hx + fx * f - fy * s, e.hy + fy * f + fx * s];
  const put = q => { e.x = q[0]; e.y = q[1]; }, mv = (a, b, u, s = 0) => put(at(lerp(a, b, u), s));
  e.flash = 0; e.yaw = F; e.raged = false; e.vx = 0; e.vy = 0;
  if (e.dn === 'pcutlass') {
    const S = seg(CUT_L, t % total(CUT_L)), u = S.u / S.T; e.state = S.st; e.t = S.rest;
    if (S.i === 0) { e._g = null; mv(.2, -1.2, u, Math.sin(u * Math.PI) * .9); e.stride = (e.stride || 0) + dt * 6; }
    else if (S.i <= 2) put(at(-1.2));
    else if (S.i <= 6) put(at(S.i === 3 ? -1.2 + u * .35 : S.i === 4 ? -.85 : S.i === 5 ? -.85 + u * .35 : -.5));
    else if (S.st === 'back') { mv(-.5, -3, u); e.stride = (e.stride || 0) + dt * 6; }
    else if (S.st === 'lungeW') put(at(-3));
    else if (S.st === 'lunge') mv(-3, .2, u);
    else put(at(.2));
    if (S.st === 'taunt') once('tn', () => sound('pir_laugh', .4));
    if (S.st === 'slash') once('s' + S.i, () => sound('cutlass', .45));
    if (S.st === 'lungeW') once('lw', () => sound('pir_yell', .4));
    if (S.st === 'lunge') { once('lg', () => sound('cutlass', .5)); if (Math.random() < dt * 30) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -fx * 2, vy: -fy * 2, vz: .6, t: 0, life: .25, color: [150, 120, 90], small: true }); }
  } else if (e.dn === 'pgunner') {
    const S = seg(GUN_L, t % total(GUN_L)), u = S.u / S.T; e.state = S.st; e.t = S.rest;
    if (S.i === 0) { e._g = null; mv(-1.8, -3.2, u, Math.sin(u * TAU) * .6); e.stride = (e.stride || 0) + dt * 5; }
    else if (S.st === 'aim') put(at(-3.2));
    else if (S.st === 'fire') { mv(-3.2, -3.5, EASE.outQuad(u)); once('fire', () => { const m = e._mz || [...at(-2.4), 1.8]; DN.pirShot(e, m[0], m[1], m[2], F, { life: .4 }); }); }
    else if (S.st === 'reload') { put(at(-3.5)); once('rl', () => sound('ramrod', .4)); }
    else if (S.i === 4) { mv(-3.5, -1.3, u); e.stride = (e.stride || 0) + dt * 5; }
    else if (S.st === 'whipW') put(at(-1.3));
    else if (S.st === 'whip') { mv(-1.3, -1, u); once('wh', () => sound('swish', .45)); }
    else { mv(-1, -1.8, u); e.stride = (e.stride || 0) + dt * 5; }
    if (S.st === 'aim') once('ck', () => sound('pistol_cock', .45));
  } else if (e.dn === 'pharpoon') {
    const S = seg(HARP_L, t % total(HARP_L)), u = S.u / S.T; e.state = S.st; e.t = S.rest; e.hk = null;
    if (S.i === 0) { e._g = null; mv(-1.1, -3, u); e.stride = (e.stride || 0) + dt * 4.5; }
    else if (S.st === 'harpW') put(at(-3));
    else if (S.st === 'harp') { put(at(-3)); e.hk = { d: .8 + EASE.outQuad(u) * 8.2, a: F, out: true, v: 22 }; once('th', () => sound('harpoon_throw', .5)); }
    else if (S.st === 'recall') { put(at(-3)); e.hk = { d: lerp(9, 1, u), a: F, out: false, v: 22 }; once('ms', () => { const q = at(6); dustRing(q[0], q[1], 4, .3); sound('ball_miss', .3); }); }
    else if (S.i === 4) { mv(-3, -1.4, u); e.stride = (e.stride || 0) + dt * 4.5; }
    else if (S.st === 'jabW') put(at(-1.4));
    else if (S.st === 'jab') { put(at(-1.4 + u * .3)); once('jb', () => sound('swish', .5)); }
    else put(at(-1.1));
  } else if (e.dn === 'pdrowned') {
    const S = seg(DRN_L, t % total(DRN_L)), u = S.u / S.T; e.state = S.st; e.t = S.rest;
    const h = at(-1.6), o = at(-3.4, -.6);
    if (S.st === 'under') { e._g = null; put(h); if (Math.random() < dt * 4) G.sparks.push({ x: o[0] + (Math.random() - .5), y: o[1] + (Math.random() - .5), z: -.2, vx: 0, vy: 0, vz: .8, t: 0, life: .4, color: [190, 230, 236], small: true }); }
    else if (S.st === 'climb') {
      once('cl', () => { e.ox = o[0]; e.oy = o[1]; DN.drownClimb(e, .9); });
      e.T = .9; e.t = S.rest; e.x = lerp(o[0], h[0], u); e.y = lerp(o[1], h[1], u); e.yaw = Math.atan2(h[1] - o[1], h[0] - o[0]);
    } else if (S.i === 2) { mv(-1.6, -.9, u); e.stride = (e.stride || 0) + dt * 3; once('gr', () => sound('drown_groan', .35)); }
    else if (S.st === 'grabW') put(at(-.9));
    else if (S.st === 'grab') { mv(-.9, -.6, u); once('gb', () => sound('splash', .3)); }
    else { mv(-.6, -1.6, u); e.stride = (e.stride || 0) + dt * 3; }
  } else if (e.dn === 'pcannon') {
    const S = seg(CAN_L, t % total(CAN_L)); e.state = S.st; e.t = S.rest; put(at(-1.4));
    e.recoil = Math.max(0, (e.recoil || 0) - dt * 2.5); e.elev = .98;
    if (S.i === 0) e._g = null;
    if (S.st === 'aimC') once('fz', () => sound('fuse', .45));
    if (S.i === 2) once('fire', () => {
      const m = e._mz || [...at(-.6), 1.2];
      DN.pirCannonball(e, m[0], m[1], P.x + .6, P.y - .4, { life: 1.2, hgt: 5.5, r: 1.6 });
      DN.pirMuzzle(m[0], m[1], m[2], F, true); pfx('smoke-bomb', m[0], m[1], { z: m[2], r: .6, life: .7 }); sound('cannon', .55); e.recoil = 1;
    });
  } else if (e.dn === 'pmaster') {
    const S = seg(MAS_L, t % total(MAS_L)), u = S.u / S.T; e.state = S.st; e.t = S.rest; e.bn = 0;
    if (S.i === 0) { e._g = null; mv(-1, -3, u); e.stride = (e.stride || 0) + dt * 4; }
    else if (S.st === 'blastW') { put(at(-3)); once('bw', () => sound('pistol_cock', .5)); }
    else if (S.st === 'blast') { mv(-3, -3.4, EASE.outQuad(u)); once('bl', () => {
      const m = e._mz || [...at(-2), 1.8]; DN.pirMuzzle(m[0], m[1], m[2], F, true); pfx('smoke-bomb', m[0], m[1], { z: m[2], r: .7, life: .8 }); sound('cannon', .35); sound('pistol', .6);
      for (let k = 0; k < 16; k++) { const b = F + (Math.random() - .5) * .95, v = 14 + Math.random() * 10; G.sparks.push({ x: m[0], y: m[1], z: m[2], vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: -1 + Math.random() * 1.5, t: 0, life: .2 + Math.random() * .12, color: k & 1 ? [255, 236, 190] : [90, 86, 90], small: true }); } }); }
    else if (S.st === 'reload') { put(at(-3.4)); once('rl', () => sound('ramrod', .45)); }
    else if (S.i === 4) put(at(-3.4));
    else if (S.st === 'bombW') { put(at(-3.4)); once('fz', () => sound('fuse', .4)); }
    else if (S.st === 'bomb') {
      put(at(-3.4)); e.bn = Math.min(6, Math.floor(S.u / .17) + 1);
      if (e.bn & 1) once('b' + e.bn, () => { const n = e.bn >> 1, lead = [[0, 0], [1.6, 0], [0, 1.8]][n] || [0, 0], h = at(-2.8, .3);
        DN.pirCannonball(e, h[0], h[1], P.x + fx * lead[0] - fy * lead[1], P.y + fy * lead[0] + fx * lead[1], { life: .9, hgt: 3.4, r: 1.35, small: true }); sound('sk_throw', .4); });
    }
    else if (S.i === 7) put(at(-3.4));
    else if (S.i === 8) { mv(-3.4, -1.4, u); e.stride = (e.stride || 0) + dt * 4; }
    else if (S.st === 'bashW') put(at(-1.4));
    else if (S.st === 'bash') { mv(-1.4, -.9, u); once('bs', () => sound('swish', .5)); }
    else { mv(-.9, -1, u); }
  } else if (e.dn === 'corsair') {
    const A = DN.CA, L = CAP_L(), S = seg(L, t % total(L)), u = S.u / S.T, k = .6; e.state = S.st; e.t = S.rest; e.hk = null; e.ca = F;
    if (S.i === 0) { e._g = null; mv(-3.4, -1.6, u); e.stride = (e.stride || 0) + dt * 3.2; if (Math.floor(S.u / .5) !== e._st) { e._st = Math.floor(S.u / .5); sound('og_step', .25); } }
    else if (S.i < 19) { put(at(-1.6)); if (S.st === 'chase') e.stride = (e.stride || 0) + dt * 3.2; }
    else if (S.st === 'charge') mv(-1.6, .6, EASE.outQuad(u));
    else put(at(.6));
    if (S.st === 'slamW') { const q = at(-1.6 + 3.25); e.tx = q[0]; e.ty = q[1]; once('lf', () => sound('og_lift', .5)); }
    if (S.st === 'slam' && S.u > S.T * .55) once('sm', () => { bossImpact(e.tx, e.ty, 1.75 * k, { snd: 'anchor_slam', rocks: true, cracks: true, pfx: 'ground-slam' }); cleaveLine(e.x, e.y, F, 6.2, .45, [60, 40, 26]); });
    if (S.st === 'slamR' && S.u > S.T * .7) once('pl', () => sound('creak', .5));
    if (S.st === 'sweep') once('sw', () => { sound('anchor_swing', .6); sound('boss_whirl', .3); });
    if (S.st === 'spinW') once('spw', () => sound('chain_rattle', .5));
    if (S.st === 'spin') { e.spinA = S.u * 8.5; const n = Math.floor(e.spinA / TAU); if (n !== e._sn) { e._sn = n; sound('anchor_swing', .45); } }
    if (S.st === 'dizzy') { once('dz', () => { const a = F + (e.spinA || 0), q = [e.x + Math.cos(a) * 3.8, e.y + Math.sin(a) * 3.8]; bossImpact(q[0], q[1], .8 * k, { snd: 'anchor_slam', rocks: false, pfx: 'dirt-explosion' }); }); if (Math.random() < dt * 5) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 4.6, t0: G.time }); }
    if (S.st === 'throwW') once('tw', () => sound('chain_rattle', .5));
    if (S.st === 'throw') { e.hk = { d: 1.6 + EASE.outQuad(u) * 7.4, a: F, out: true, v: 24 }; once('th', () => sound('hook_throw', .6)); }
    if (S.st === 'dragW') { e.hk = { d: 9, a: F, out: true, v: 0 }; once('ms', () => { const q = at(-1.6 + 9); bossImpact(q[0], q[1], .9 * k, { snd: 'anchor_slam', rocks: true, pfx: 'dirt-explosion' }); }); }
    if (S.st === 'drag') { e.hk = { d: lerp(9, 1.5, EASE.inQuad(u)), a: F, out: false, v: 18 }; once('dr', () => { sound('creak', .5); sound('chain_rattle', .5); }); if (Math.random() < dt * 30) { const q = at(-1.6 + e.hk.d); G.sparks.push({ x: q[0], y: q[1], z: .2, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: 1.5, t: 0, life: .3, color: [130, 94, 60], small: true }); } }
    if (S.st === 'chargeW') once('cw', () => sound('bv_corsair_grunt', .45));
    if (S.st === 'charge') { once('cg', () => sound('sk_whoosh', .5)); if (Math.random() < dt * 30) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -fx * 3, vy: -fy * 3, vz: .6, t: 0, life: .3, color: [150, 120, 90], small: true }); }
    if (S.st === 'callW') { once('cl', () => sound('bv_corsair_roar', .5)); if (S.u > S.T * .6) once('sp', () => { for (const sd of [-1, 1]) { const q = at(.2, sd * 3.4); pfx('acid-splash', q[0], q[1], { z: -.4, r: .8, life: .6, palette: DN.WATER_PAL }); } sound('drown_rise', .45); }); }
    if (S.st === 'groggy') once('gg', () => sound('bv_corsair_grunt', .4));
    if (S.st === 'dead') once('die', () => { const q = at(.6 + .9, 1.6); bossImpact(q[0], q[1], .9 * k, { snd: 'anchor_slam', rocks: true, pfx: 'heavy-landing' }); });
    e.gauge = (t * 6) % 100;
  }
  DN.galShots(dt);
  DN.drawer(e)(e);
};
})();
