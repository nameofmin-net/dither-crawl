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
DN.MUSIC = { spider: 'shrine' };
// 보스방 문: 거미줄 장막 (F로 찢어 열고, 들어서면 뒤로 다시 쳐져요)
DN.GATE = { 8: { kind: 'web', stone: [64, 58, 76], door: [214, 218, 232], band: [150, 150, 170], fire: [170, 255, 140], name: '거미줄 장막', web: true } };
// 2페이즈: 여왕이 방바닥에 끈끈이 줄을 깔아요 (느려짐, 구르면 그 자리 줄이 끊겨요)
DN.PHASE = { 8: { kind: 'web', n: 6, r: [1.8, 2.5], say: '여왕이 바닥에 끈끈한 거미줄을 깔아요! 줄 위에선 느려져요 · 구르면 빠져나가요', crack: [190, 196, 214], warn: [236, 240, 255], dust: [170, 170, 190] } };
// 깊은 틈: 바닥이 안 보이는 굴 속 낭떠러지, 거미줄 다리
DN.PIT = { chasm: { depth: 6, wall: [[22, 18, 28], [38, 32, 46], [56, 50, 66], [80, 72, 92]], deep: [5, 4, 9] } };
DN.BRIDGE = { chasm: 'web' };
DN.BOSSES = { brood: { name: '거미 여왕 아르케나', home: '거미 동굴의 주인', uq: ['uq_brood', 'uq_brood2'], uqChance: .2 } };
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
  LC = DN.LIGHT[MAP.den]; if (!LC) return;
  DN.LIVE = LC.live;
  const lights = DN.lights.slice();
  for (const c of MAP.clearings) lights.push({ x: c.x, y: c.y, z: 0, r: c.r * 1.25, k: LC.clear });   // 싸우는 빈터는 희미하게 보이게
  for (const l of MAP.lanterns) lights.push({ x: l.x, y: l.y, z: 0, r: 5.5, k: 1.1, warm: true });
  for (const e of MAP.exits) lights.push({ x: e.x, y: e.y, z: 0, r: 4, k: .7 });
  if (MAP.way) lights.push({ x: MAP.way.x, y: MAP.way.y, z: 0, r: 3.5, k: .6 });
  // 천장 틈 빛줄기: 빈터 몇 곳에 위에서 흰 빛이 떨어져요
  DN.shafts = [];
  const R = mapRng(MAP.seed * 13 + 7);
  if (LC.shafts) for (const c of MAP.clearings) if (!c.pocket && R() < .55) { const a = R() * TAU, d = R() * c.r * .4, s = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: 1.3 + R() * .8 }; DN.shafts.push(s); lights.push({ x: s.x, y: s.y, z: 0, r: s.r * 2.6, k: 1 }); }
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
  const p = G.player; if (!p || G.over || p.roll > 0) return;
  const was = p.webT || 0; p.webT = Math.min(3, was + sec);
  sound(was > 0 ? 'web_snare' : 'web_hit', .8); pfx('root-snare', p.x, p.y, { r: .7, life: .6, palette: WEB_PAL });
  if (p.webT >= 2.6 && !(p.webRoot > 0)) { p.webRoot = .9; p.rootT = Math.max(p.rootT || 0, .9); setStatus('거미줄에 칭칭 감겼어요! 구르기로 끊어요', 1.8); padRumble(.5, .3, 200); }
  else if (!was) setStatus('거미줄에 걸렸어요! 구르면 끊어져요', 1.4);
};
const WEB_PAL = DN.WEB_PAL = ['#14121c', '#34303e', '#5e5a6c', '#9a98aa', '#cfd0de', '#eef0f8', '#ffffff'];
const POISON_PAL = DN.POISON_PAL = ['#0c1608', '#1c3410', '#33601a', '#58962a', '#90cc46', '#cef08a', '#ffffff'];
DN.poison = (sec, lvl, k = 1) => {
  const p = G.player; if (!p || G.over) return;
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
    if ((p.poisonFx = (p.poisonFx || 0) - dt) <= 0) { p.poisonFx = .5; addFloater(p.x, p.y, 1.6, Math.round(p.poisonDps * .5), rgb(140, 220, 80)); sound('poison_tick', .35); }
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
    else if (e.dn === 'hairy' && e.state === 'leapW') ring(e.tx, e.ty, 2, 40, HURT, true);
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
    if (e.state === 'spitW') { const p = G.player; ring(p.x, p.y, 1.4, 28, rgb(150, 230, 90), true); }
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
DN.REGION_WORD[9] = '고블린 굴'; DN.MUSIC.goblin = 'canyon';
DN.GATE[9] = { kind: 'lift', stone: [74, 58, 44], door: [104, 76, 46], band: [64, 52, 42], fire: [255, 150, 60], name: '고블린 나무 창살문', glow: [255, 160, 70] };
DN.PHASE[9] = { kind: 'caltrop', n: 6, r: [1.8, 2.5], say: '짤그락이 마름쇠를 쫙 뿌렸어요! 밟으면 느려지고 찔려요 · 구르면 괜찮아요', crack: [60, 44, 30], warn: [255, 210, 90], dust: [120, 96, 66] };
DN.PIT.shaft = { depth: 6, wall: [[28, 20, 14], [46, 34, 24], [64, 48, 34], [86, 66, 46]], deep: [6, 4, 3] };
DN.BRIDGE.shaft = 'wood';
Object.assign(DN.BOSSES, { gobking: { name: '고블린 왕 짤그락', home: '고블린 소굴의 왕', uq: ['uq_gobking', 'uq_gobking2'], uqChance: .2 } });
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
DN.LIGHT.goblin = { D: [.34, .29, .29], DA: [7, 4, 4], L: [1.1, 1, .84], LA: [20, 10, 0], amb: .18, live: .72, clear: .3, shafts: false, shade: [[.62, .52, .5], [.46, .4, .4]] };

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
    timber(x, y, g, seed, hash(seed, 4) < .55);
    OBSTACLES.push({ kind: 'none', x, y, r: .35 });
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
    if (!alive(e) || Math.hypot(e.x - x, e.y - y) > r + (e.r || .5) * .5) continue;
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
    if (s.arc) ring(s.tx, s.ty, s.r || 1.7, 30, HURT, true);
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
    ring(b.x, b.y, b.r, 34, k > .75 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true); ring(b.x, b.y, b.r * (1 - k * .9), 26, rgb(255, 160, 80), true);
    castShadow(b.x, b.y, .15, .18, 1, .4);
  }
  for (const e of G.enemies) {
    if (!e.dn || !e.dn.startsWith('gob')) continue;
    if (e.dn === 'gobkeg' && e.state === 'dead' && !e.boomed) ring(e.x, e.y, 2.3, 34, Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true);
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
    for (const o of G.enemies) if (alive(o) && o.type !== 'boss' && !o._cartHit && Math.hypot(o.x - c.x, o.y - c.y) < .9 + (o.r || .5) * .5) {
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
    if (e.state === 'slamW') ring(e.x + Math.cos(e.yaw) * 1.7, e.y + Math.sin(e.yaw) * 1.7, 2.4, 36, e.t < .25 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true);
    else if (e.state === 'spin' || e.state === 'spinW') ring(e.x, e.y, 2.8, 40, HURT, true);
    else if (e.state === 'under' && e.sub === 'riseW') ring(e.x, e.y, 2.9, 40, e.t < .3 && Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true);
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
  if (e.dn === 'gobkeg' && e.state === 'dead' && !e.boomed) ring(e.x, e.y, 2.3, 34, Math.floor(G.time * 18) & 1 ? rgb(255, 236, 220) : HURT, true);
  if (e.dn === 'gobking' && e.state === 'under' && e.sub === 'riseW') ring(e.x, e.y, 2.9, 40, HURT, true);
};
})();
