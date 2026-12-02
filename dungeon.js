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
const CAVE_D = [.36, .35, .5], CAVE_DA = [5, 4, 14], CAVE_L = [1.02, 1.13, .96], CAVE_LA = [8, 16, 6];
function caveRgb(r, g, b, s) {
  const t = s * s * (3 - 2 * s), L = (r * .3 + g * .59 + b * .11) / 255, hot = clamp((L - .78) * 4, 0, 1) * (1 - t);   // 아주 밝은 것(빛나는 알·불)은 어둠에서도 빛을 지켜요
  const ch = (v, c) => Math.max(0, Math.min(255, v * lerp(lerp(CAVE_D[c], CAVE_L[c], t), 1, hot) + lerp(CAVE_DA[c], CAVE_LA[c], t)));
  return rgb(ch(r, 0), ch(g, 1), ch(b, 2));
}
const caveOf = (c, s) => caveRgb(c & 255, c >> 8 & 255, c >> 16 & 255, s);
DN.LIVE = .68;   // 매 프레임 그리는 몸이 받는 빛
let LV = null;  // 픽셀마다 빛 단계 (0..3), 2페이즈 바닥 같은 나중 픽셀도 같은 단계로 칠해요
DN.gradePx = (c, i) => LV ? caveOf(c, LV[i] / 3) : c;
DN.lightBake = () => {
  if (MAP.den !== 'spider') return;
  const lights = DN.lights.slice();
  for (const c of MAP.clearings) lights.push({ x: c.x, y: c.y, z: 0, r: c.r * 1.25, k: .42 });   // 싸우는 빈터는 희미하게 보이게
  for (const l of MAP.lanterns) lights.push({ x: l.x, y: l.y, z: 0, r: 5.5, k: 1.1, warm: true });
  for (const e of MAP.exits) lights.push({ x: e.x, y: e.y, z: 0, r: 4, k: .7 });
  if (MAP.way) lights.push({ x: MAP.way.x, y: MAP.way.y, z: 0, r: 3.5, k: .6 });
  // 천장 틈 빛줄기: 빈터 몇 곳에 위에서 흰 빛이 떨어져요
  DN.shafts = [];
  const R = mapRng(MAP.seed * 13 + 7);
  for (const c of MAP.clearings) if (!c.pocket && R() < .55) { const a = R() * TAU, d = R() * c.r * .4, s = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: 1.3 + R() * .8 }; DN.shafts.push(s); lights.push({ x: s.x, y: s.y, z: 0, r: s.r * 2.6, k: 1 }); }
  const CELL = 4, LW = Math.ceil(W / CELL) + 2, LH = Math.ceil(H / CELL) + 2, Lm = new Float32Array(LW * LH);
  for (const l of lights) {
    const q = project(l.x, l.y, 0), rx = l.r * S / CELL, ry = l.r * S * .72 / CELL, cx = q.sx / CELL, cy = (q.sy - l.r * S * .12) / CELL;   // 벽도 조금 비추게 위로 살짝
    const i0 = Math.max(0, Math.floor(cx - rx)), i1 = Math.min(LW - 1, Math.ceil(cx + rx)), j0 = Math.max(0, Math.floor(cy - ry)), j1 = Math.min(LH - 1, Math.ceil(cy + ry));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i - cx) / rx, dy = (j - cy) / ry, d2 = dx * dx + dy * dy; if (d2 < 1) { const f = 1 - d2; Lm[j * LW + i] += l.k * f * f; } }
  }
  const AMB = .22, LUT = new Uint32Array(4 << 18); LV = new Uint8Array(W * H);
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
  setShade([.55, .52, .74], [.42, .4, .62]);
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
    if (Math.random() < .5) G.sparks.push({ x: s.x, y: s.y, z: s.z, vx: -s.dx, vy: -s.dy, vz: 0, t: 0, life: .25, color: s.kind === 'poison' ? [150, 220, 90] : DN.SILK[2], small: true });
    if (p.roll <= 0 && p.iframe <= 0 && !G.over && Math.hypot(p.x - s.x, p.y - s.y) < (s.big ? .75 : .55)) {
      s.dead = true;
      hurtPlayer(hitDamage(s.lvl) * (s.mul || .55), s.x, s.y, s.lvl, false, s.src || 'normal');
      if (s.kind === 'web') DN.snare(s.big ? 1.5 : 1.1); else { DN.poison(3, s.lvl); sound('poison_spit', .6); }
      pfx('acid-splash', p.x, p.y, { r: .6, life: .45, palette: s.kind === 'web' ? WEB_PAL : POISON_PAL });
      continue;
    }
    if (s.t > s.life || airBlocked(s.x, s.y) > .4) { s.dead = true; land(s); }
  }
  G.dnShots = L.filter(s => !s.dead);
}
function land(s) {
  if (s.kind === 'web') { DN.webPatch(s.x, s.y, s.big ? 1.5 : 1.05); sound('web_hit', .35); pfx('acid-splash', s.x, s.y, { r: .5, life: .4, palette: WEB_PAL }); }
  else { DN.pool(s.x, s.y, s.big ? 1.6 : 1.1, 4.5, s.lvl); sound('poison_spit', .5); }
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
    else { sphere(s.x, s.y, s.z, s.big ? .22 : .15, [120, 200, 70], 'gloss'); sphere(s.x - .04, s.y - .04, s.z + .05, .06, [220, 255, 170], 'glow'); }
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
DN.BOSS_SCALE = { brood: 1.55 };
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
function galShots(dt) {   // 도감: 날아가다 끝에서 바닥에 그물·웅덩이 (맞히지 않아요)
  const L = G.dnShots || []; for (const s of L) {
    s.t += dt;
    if (s.arc) { const u = Math.min(1, s.t / s.life); s.x = lerp(s.sx, s.tx, u); s.y = lerp(s.sy, s.ty, u); s.z = .9 + Math.sin(u * Math.PI) * (s.hgt || 2.2) - u * .9; }
    else { s.x += s.dx * s.v * dt; s.y += s.dy * s.v * dt; }
    if (s.t >= s.life) { s.dead = true; if (s.kind === 'web') (G.dnWebs = G.dnWebs || []).push({ x: s.x, y: s.y, r: s.big ? 1.3 : .9, t: 1.6, T: 1.6, a: s.t * 9 }); else (G.dnPools = G.dnPools || []).push({ x: s.x, y: s.y, r: 1.1, t: 1.6, T: 1.6, lvl: 1, tick: 9 }); }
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
  DN.drawWorld();
};
})();
