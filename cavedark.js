/* cavedark.js — 어두운 미로 굴 (12/12, 사용자: 거미 동굴을 미로처럼, 안 보이는 곳은 검정 그라디언트로 자연스럽게, 들어갈 때 독백 하나 +
   모은 조각의 힘으로 빛을 불러내 둘레만 밝고 나머지는 어둡게). map.js generateMaze가 짠 굴(MAP.maze)에서만 켜져요. window.CaveDark.
   game.js 갈고리(window.CaveDark가 있을 때만): bake 끝(build) · update(tick) · draw(draw: 몸·그림자를 다 그린 뒤, 빛나는 것들 앞 /
   after: 어둠 위에 내 등불·거미 눈) · drawBar·이름표(lit). 도감엔 없음(훈련장은 장면 없이 바로 빛).

   1. 빛 격자 (반 칸): 바닥(빛이 지나감)·깊은 틈(빛은 건너감)·벽(벽 깊이 wd, WALL_MAX칸 넘으면 막힘). 빛은 굴을 따라 번지고(걸어서 닿는
      거리 — 모퉁이를 돌면 어두워져요) 벽엔 WALL_K배 비싸게 조금만 스며요. 굽기 때 알 무더기·켠 쉼터 등불·출구·이정표 돌·천장 빛줄기·
      보스방을 한 번 칠해 두고(stat), 매 프레임은 주인공(협동이면 친구도) 둘레 창만 다시 재서 겹쳐요(comb).
   2. 어둠 칠하기 (draw): 보이는 창을 CS픽셀 격자로 나눠 칸 모서리마다 그 픽셀의 깊이(zb)로 세상 자리를 되짚어 빛을 읽고, 칸 안 픽셀은
      사이를 이어 바이어 디더로 단계(0 검정 … 7 그대로 … 9 따뜻하게)를 골라 색표로 칠해요. 다 어두운 칸은 통째로 검게.
   3. 처음 들어올 때 장면: 캄캄 → 독백 → 등불 조각이 손 위로 모여 → 빛이 퍼져요(C.caveLit). 다음부터는 들어오자마자 짧게 불러내요.
   4. 고블린·오우거 굴 (12/12 사용자: 같은 동굴 느낌, 그들이 세운 횃불이 있어 중간중간 밝은 곳): 굽기 때 장식이 세운 불(fires: 횃불·화로·
      솥 불·모닥불)마다 따뜻한 빛 웅덩이를 따로 굽고(fire·fireId), 매 프레임 불마다 따로 일렁여요(FL). 횃불 굴방은 map.js c.camp.
   5. 보스방 (사용자: 보스방에서는 확 밝아져도): 들어서면 방 전체가 .45초 만에 밝아져요(room·roomTick). */
(() => {
'use strict';
const CD = window.CaveDark = { on: false };
const CELL = .5, WALL_K = 2.4, WALL_MAX = 3.2, CS = 4;
const HERO_R = 15;   // 내 등불 빛이 닿는 거리 (칸)
let LX0 = 0, LY0 = 0, LW = 0, LH = 0;
let pass = null, cost = null, stat = null, comb = null;
let lights = [];   // 굽기 때 칠하는 빛 { x, y, r, k }
let room = null, roomOn = false;   // 보스방 빛 (들어서면 확 밝아져요): 굽기 때 따로 재 두고, 밝아지는 동안만 따로 겹치다가 다 밝으면 stat에 넣어요
let fire = null, fireId = null, fireN = 0;   // 고블린·오우거가 세운 횃불·화로·모닥불 빛 (fireId: 가장 밝게 비추는 불 번호+1, 매 프레임 불마다 깜빡여요)
const FL = new Float32Array(256).fill(1);
let litKey = '';   // 쉼터 등불 켠 상태 (바뀌면 stat을 다시)

/* ---------- 1. 빛 격자 ---------- */
function grid() {
  const B = MAP_BOUNDS;
  LX0 = B.x0; LY0 = B.y0; LW = Math.ceil((B.x1 - B.x0) / CELL) + 1; LH = Math.ceil((B.y1 - B.y0) / CELL) + 1;
  const N = LW * LH;
  pass = new Uint8Array(N); cost = new Float32Array(N); stat = new Float32Array(N); comb = new Float32Array(N); fire = new Float32Array(N); fireId = new Uint8Array(N);
  for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) {
    const x = LX0 + i * CELL, y = LY0 + j * CELL, k = j * LW + i, d = mapDistFast(x, y), gp = typeof gapDistFast === 'function' && GAPS.length ? gapDistFast(x, y) : -9;
    if (d < .2 || gp > -.4) { pass[k] = 1; cost[k] = CELL; }   // 바닥·다리, 깊은 틈 위(빛은 건너가요)
    else if (d < WALL_MAX) { pass[k] = 1; cost[k] = CELL * (1 + WALL_K * Math.min(1, d / 1.2)); }   // 벽: 겉만 조금
  }
}
// (cx, cy)에서 R칸 안을 굴 따라 잰 거리: 창 안 두 번씩 앞뒤로 훑어요 (모퉁이 두셋까지 돌아요)
const WIN = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) };
function spread(cx, cy, R, out) {
  const m = Math.ceil((R + 1) / CELL), ci = Math.round((cx - LX0) / CELL), cj = Math.round((cy - LY0) / CELL);
  const i0 = Math.max(0, ci - m), j0 = Math.max(0, cj - m), i1 = Math.min(LW - 1, ci + m), j1 = Math.min(LH - 1, cj + m), w = i1 - i0 + 1, h = j1 - j0 + 1;
  if (w <= 0 || h <= 0) { out.w = 0; return out; }
  if (out.d.length < w * h) out.d = new Float32Array(w * h);
  const D = out.d; D.fill(1e9, 0, w * h); out.i0 = i0; out.j0 = j0; out.w = w; out.h = h;
  for (let dj = -1; dj <= 2; dj++) for (let di = -1; di <= 2; di++) {   // 둘레 네 칸에 실제 거리부터
    const i = Math.floor((cx - LX0) / CELL) + di, j = Math.floor((cy - LY0) / CELL) + dj; if (i < i0 || j < j0 || i > i1 || j > j1) continue;
    const k = j * LW + i; if (!pass[k]) continue;
    D[(j - j0) * w + (i - i0)] = Math.hypot(LX0 + i * CELL - cx, LY0 + j * CELL - cy) * (cost[k] / CELL);
  }
  const RT2 = Math.SQRT2;
  for (let it = 0; it < 2; it++) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {   // 앞으로
      const k = (j0 + j) * LW + i0 + i; if (!pass[k]) continue;
      const q = j * w + i, c = cost[k]; let v = D[q];
      if (i > 0 && D[q - 1] + c < v) v = D[q - 1] + c;
      if (j > 0) { if (D[q - w] + c < v) v = D[q - w] + c; if (i > 0 && D[q - w - 1] + c * RT2 < v) v = D[q - w - 1] + c * RT2; if (i < w - 1 && D[q - w + 1] + c * RT2 < v) v = D[q - w + 1] + c * RT2; }
      D[q] = v;
    }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {   // 뒤로
      const k = (j0 + j) * LW + i0 + i; if (!pass[k]) continue;
      const q = j * w + i, c = cost[k]; let v = D[q];
      if (i < w - 1 && D[q + 1] + c < v) v = D[q + 1] + c;
      if (j < h - 1) { if (D[q + w] + c < v) v = D[q + w] + c; if (i < w - 1 && D[q + w + 1] + c * RT2 < v) v = D[q + w + 1] + c * RT2; if (i > 0 && D[q + w - 1] + c * RT2 < v) v = D[q + w - 1] + c * RT2; }
      D[q] = v;
    }
  }
  return out;
}
// 거리 → 빛 (0..1, 안쪽 반은 1을 넘어 따뜻하게 1.3까지)
const fall = (d, R) => { if (d >= R) return 0; const u = Math.min(1, (R - d) / (R * .58)), s = u * u * (3 - 2 * u); return s + Math.max(0, (R * .5 - d) / (R * .5)) * .3; };
function bakeStat() {
  stat.fill(0);
  const tmp = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) };
  for (const l of lights) {
    const L = spread(l.x, l.y, l.r, tmp);
    for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) { const v = Math.min(1, fall(L.d[j * L.w + i], l.r) * l.k), k = (L.j0 + j) * LW + L.i0 + i; if (v > stat[k]) stat[k] = v; }
  }
  if (roomOn) for (let k = 0; k < stat.length; k++) if (room[k] > stat[k]) stat[k] = room[k];
  comb.set(stat); dirty = null; LS.SKon = 1;
}
// 보스방: 방 안은 고르게 1(그대로 보임), 문 밖으로 3칸에 걸쳐 어두워져요 (굴 따라 잰 거리라 벽 너머로는 안 새요)
function bakeRoom() {
  room = null; roomOn = false; LS.roomK = 0;
  if (!MAP.bossGate) return;
  const R0 = MAP.bossGate.room, R = R0.r + 3.2, tmp = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) };
  room = new Float32Array(LW * LH);
  const L = spread(R0.x, R0.y, R, tmp);
  for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) { const d = L.d[j * L.w + i]; if (d < R) room[(L.j0 + j) * LW + L.i0 + i] = Math.min(1, (R - d) / 3.2); }
}
function roomTick(dt) {   // 내가(협동이면 친구도) 보스방 안에 들어서면 .45초 만에 확
  if (!room || roomOn) return;
  const R0 = MAP.bossGate.room, p = G.player, P = window.Coop && Coop.on && Coop.synced && Coop.peer && Coop.peer.M;
  const inside = q => q && Math.hypot(q.x - R0.x, q.y - R0.y) < R0.r - .6;
  if (!LS.roomK && !inside(p) && !inside(P)) return;
  if (!LS.roomK) {   // 켜지는 순간: 둘레 불이 한꺼번에 확 일어나요
    if (typeof sound === 'function') sound(MAP.den === 'spider' ? 'beacon_flare' : 'flame_roar', .55);
    G.flash = Math.max(G.flash || 0, .18);
  }
  LS.roomK = Math.min(1, LS.roomK + dt / .45);
  if (LS.roomK >= 1) { roomOn = true; for (let k = 0; k < stat.length; k++) if (room[k] > stat[k]) { stat[k] = room[k]; if (room[k] > comb[k]) comb[k] = room[k]; } }   // 다 밝았으면 놓인 빛에 넣어요 (매 프레임 따로 안 겹침)
}
// 불 (fires: 굽기 때 장식이 세운 횃불·화로·솥 불·모닥불): 가까운 불은 하나로, 벽에 붙은 횃불은 바닥 쪽으로 조금 당겨서
function fireLights() {
  const out = [];
  if (typeof fires === 'undefined') return out;
  for (const f of fires) {
    const r = f.big ? 11 : f.small ? 6.8 : 8.6;
    let x = f.x, y = f.y;
    if (mapDistFast(x, y) > -.4) { let best = mapDistFast(x, y); for (let a = 0; a < 8; a++) { const tx = f.x + Math.cos(a * .785) * .9, ty = f.y + Math.sin(a * .785) * .9, d = mapDistFast(tx, ty); if (d < best) { best = d; x = tx; y = ty; } } }
    const o = out.find(q => Math.hypot(q.x - x, q.y - y) < 1.3);
    if (o) o.r = Math.max(o.r, r + 1); else out.push({ x, y, r, k: 1.05 });
  }
  return out;
}
function bakeFire(list) {
  fire.fill(0); fireId.fill(0); fireN = list.length;
  const tmp = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) };
  list.forEach((l, n) => {
    const L = spread(l.x, l.y, l.r, tmp), id = n % 255 + 1;
    for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) { const v = Math.min(1.16, fall(L.d[j * L.w + i], l.r) * l.k), k = (L.j0 + j) * LW + L.i0 + i; if (v > fire[k]) { fire[k] = v; fireId[k] = id; } }
  });
}
function staticLights(fl) {
  const out = [];
  const near = l => fl && fl.some(f => Math.hypot(f.x - l.x, f.y - l.y) < 2.4);   // 불 곁의 빛은 불이 맡아요
  if (window.DN) for (const l of DN.lights || []) if (!near(l)) out.push(MAP.den === 'spider' ? { x: l.x, y: l.y, r: Math.min(3.2, l.r * .5 + .6), k: Math.min(.6, l.k * .5 + .1) }   // 알 무더기·고치
    : { x: l.x, y: l.y, r: Math.min(5, l.r * .7 + .5), k: Math.min(.75, l.k * .8) });   // 금화 더미·혼불 토템·제단

  if (window.DN) for (const s of DN.shafts || []) out.push({ x: s.x, y: s.y, r: s.r * 2.3, k: .7 });   // 천장 틈 빛줄기
  MAP.lanterns.forEach((l, k) => out.push(G.lit && G.lit[k] ? { x: l.x, y: l.y, r: 8.5, k: 1.05 } : { x: l.x, y: l.y, r: 2.6, k: .45 }));   // 쉼터 등불: 켜면 그 굴방이 밝아져요
  for (const e of MAP.exits) out.push({ x: e.x, y: e.y, r: 5, k: .8 });
  if (MAP.way) out.push({ x: MAP.way.x, y: MAP.way.y, r: 4, k: .7 });
  if (MAP.bossGate && MAP.den === 'spider') { const r = MAP.bossGate.room; out.push({ x: r.x, y: r.y, r: r.r * 1.15, k: .8 }); }   // 여왕의 고치 방: 빛나는 고치로 은은히 (고블린·오우거 보스방은 제 불로)
  return out;
}

/* ---------- 상태: 내 등불 ---------- */
// LS — R: 지금 빛 거리, K: 세기 (장면 동안 움직임). orb: 어깨 위에 떠 있는 등불 조각
const LS = { R: 0, K: 0, SK: 1, SKon: 1, roomK: 0, scene: null, wait: 0, orb: null, prevX: NaN, prevY: NaN, prevR: -1, peerX: NaN, peerY: NaN };   // SK: 굽기 때 빛 세기(처음 장면의 캄캄한 동안 낮춤)
let dirty = null;   // 지난 프레임에 comb을 덮어쓴 창 (다음 프레임에 stat으로 되돌림)
const HW = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) }, PW = { i0: 0, j0: 0, w: 0, h: 0, d: new Float32Array(0) };

CD.build = () => {
  if (LS.scene && LS.scene.kind === 'full' && typeof finCut === 'function') finCut(false);   // 장면 도중에 떠났어요
  LS.scene = null;
  CD.on = !!(MAP.maze && !window.GALLERY);
  if (!CD.on) { pass = cost = stat = comb = null; return; }
  grid();
  const fl = fireLights(); bakeFire(fl); bakeRoom();
  lights = staticLights(fl); litKey = String(G.lit || '');
  bakeStat();
  LS.prevX = NaN; LS.prevR = -1; LS.orb = null; LS.wait = 0;
  // 장면: 처음이면 캄캄하게 시작해서 독백, 다음부턴 들어오자마자 짧게. 훈련장은 바로 빛
  LS.SK = 1;
  if (window.TRAINING) { LS.R = HERO_R; LS.K = 1; LS.pending = null; } else { LS.R = 0; LS.K = 0; LS.pending = C && C.caveLit ? 'quick' : 'full'; }
  if (LS.pending === 'full') LS.SK = .22;   // 처음 들어올 땐 놓인 빛도 희미하게 (빛을 부른 뒤 제 세기로)
};
CD.lit = (x, y) => {
  if (!CD.on || !comb) return 1;
  const fx = (x - LX0) / CELL, fy = (y - LY0) / CELL, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= LW - 1 || j >= LH - 1) return 0;
  const u = fx - i, v = fy - j, k = j * LW + i;
  const a = (comb[k] * (1 - u) + comb[k + 1] * u) * (1 - v) + (comb[k + LW] * (1 - u) + comb[k + LW + 1] * u) * v;
  return fireN ? Math.max(a, (fire[k] * (1 - u) + fire[k + 1] * u) * (1 - v) + (fire[k + LW] * (1 - u) + fire[k + LW + 1] * u) * v) : a;
};
// 매 프레임: 주인공(과 친구) 둘레 창의 빛을 comb에 겹쳐요
function dynLight() {
  if (LS.SK !== LS.SKon) {   // 굽기 때 빛 세기가 바뀌었어요 (장면 동안만): 통째로 다시
    LS.SKon = LS.SK; dirty = null;
    if (LS.SK === 1) comb.set(stat); else for (let k = 0; k < comb.length; k++) comb[k] = stat[k] * LS.SK;
  }
  if (dirty) { for (let j = dirty.j0; j < dirty.j0 + dirty.h; j++) { const a = j * LW + dirty.i0; if (LS.SK === 1) comb.set(stat.subarray(a, a + dirty.w), a); else for (let k = a; k < a + dirty.w; k++) comb[k] = stat[k] * LS.SK; } dirty = null; }
  const p = G.player; if (!p) return;
  const t = G.time, R = LS.R * (1 + Math.sin(t * 7.1) * .018 + Math.sin(t * 12.7 + 1) * .012), K = LS.K;
  const srcs = [];
  if (R > .3 && K > .01) {
    if (Math.abs(p.x - LS.prevX) > .02 || Math.abs(p.y - LS.prevY) > .02 || Math.abs(LS.R - LS.prevR) > .01) { spread(p.x, p.y, Math.max(LS.R, 1) * 1.05, HW); LS.prevX = p.x; LS.prevY = p.y; LS.prevR = LS.R; }
    srcs.push([HW, R, K]);
  }
  const P = window.Coop && Coop.on && Coop.synced && Coop.peer && Coop.peer.M && !Coop.peer.dead ? Coop.peer.M : null;   // 협동: 친구도 제 등불을 들고 있어요
  if (P) { if (Math.abs(P.x - LS.peerX) > .05 || Math.abs(P.y - LS.peerY) > .05) { spread(P.x, P.y, HERO_R * 1.05, PW); LS.peerX = P.x; LS.peerY = P.y; } srcs.push([PW, HERO_R, 1]); }
  if (!srcs.length) return;
  let i0 = 1e9, j0 = 1e9, i1 = -1, j1 = -1;
  for (const [L] of srcs) { if (!L.w) continue; i0 = Math.min(i0, L.i0); j0 = Math.min(j0, L.j0); i1 = Math.max(i1, L.i0 + L.w - 1); j1 = Math.max(j1, L.j0 + L.h - 1); }
  if (i1 < 0) return;
  dirty = { i0, j0, w: i1 - i0 + 1, h: j1 - j0 + 1 };
  for (const [L, r, k] of srcs) for (let j = 0; j < L.h; j++) {
    const row = (L.j0 + j) * LW + L.i0, q = j * L.w;
    for (let i = 0; i < L.w; i++) { const d = L.d[q + i]; if (d >= r) continue; const v = fall(d, r) * k; if (v > comb[row + i]) comb[row + i] = v; }
  }
}

/* ---------- 2. 어둠 칠하기 ---------- */
// 단계 0..9: 0 캄캄 · 1~6 어두울수록 푸르게 식은 색 · 7 그대로 · 8·9 등불 가까이 따뜻하게. 채널마다 색표(r, g<<8, b<<16)
const NL = 10, BLACK = 0xff070203, LUT = [];
{
  const K = [0, .07, .15, .26, .4, .57, .77, 1, 1, 1];
  for (let l = 0; l < NL; l++) {
    const T = new Int32Array(768), k = K[l], cool = l < 7 ? 1 - l / 7 : 0;
    const mr = l === 8 ? 1.15 : l === 9 ? 1.3 : k * (1 - cool * .24), mg = l === 8 ? 1.07 : l === 9 ? 1.15 : k * (1 - cool * .1), mb = l === 8 ? .92 : l === 9 ? .86 : k * (1 + cool * .14);
    const ar = l === 8 ? 16 : l === 9 ? 30 : 0, ag = l === 8 ? 9 : l === 9 ? 18 : 0, ab = l === 9 ? 4 : l < 7 ? cool * 4 : 0;
    for (let v = 0; v < 256; v++) {
      T[v] = Math.max(0, Math.min(255, v * mr + ar)) | 0;
      T[256 + v] = (Math.max(0, Math.min(255, v * mg + ag)) | 0) << 8;
      T[512 + v] = (Math.max(0, Math.min(255, v * mb + ab)) | 0) << 16;
    }
    LUT.push(T);
  }
}
let cv = new Float32Array(0);
const BAY = BAYER.map(b => b);   // (engine.js 바이어 4x4, 0..1)
CD.draw = () => {
  if (!CD.on || !comb) return;
  dynLight();
  if (fireN) { const t = G.time; for (let n = 1; n <= Math.min(255, fireN); n++) FL[n] = 1 + .07 * Math.sin(t * 7.7 + n * 2.3) * Math.sin(t * 3.1 + n) + .035 * Math.sin(t * 17 + n * 5.1); }   // 불마다 따로 일렁여요
  const rk = room && !roomOn && LS.roomK > 0 ? LS.roomK * LS.roomK * (3 - 2 * LS.roomK) : 0;   // 보스방이 밝아지는 동안
  const gw = Math.ceil(VW / CS) + 1, gh = Math.ceil(VH / CS) + 1;
  if (cv.length < gw * gh) cv = new Float32Array(gw * gh);
  // 칸 모서리마다: 그 픽셀의 깊이로 세상 자리를 되짚어 빛 (×7: 단계 눈금)
  for (let gy = 0; gy < gh; gy++) {
    const py = Math.min(H - 1, viewY + gy * CS), a = (py + .5 - OY) / S, row = py * W;
    for (let gx = 0; gx < gw; gx++) {
      const px = Math.min(W - 1, viewX + gx * CS), d = zb[row + px];
      if (d < -1e8) { cv[gy * gw + gx] = 0; continue; }
      const u = (px + .5 - OX) / S, v = a * SIN + d * COS, x = (u + v) / R2, y = (v - u) / R2;
      const fx = (x - LX0) / CELL, fy = (y - LY0) / CELL, i = Math.floor(fx), j = Math.floor(fy);
      let L = 0;
      if (i >= 0 && j >= 0 && i < LW - 1 && j < LH - 1) { const uu = fx - i, vv = fy - j, k = j * LW + i; L = (comb[k] * (1 - uu) + comb[k + 1] * uu) * (1 - vv) + (comb[k + LW] * (1 - uu) + comb[k + LW + 1] * uu) * vv;
        if (fireN) { const f = (fire[k] * (1 - uu) + fire[k + 1] * uu) * (1 - vv) + (fire[k + LW] * (1 - uu) + fire[k + LW + 1] * uu) * vv; if (f > .01) { const g = f * FL[fireId[k]]; if (g > L) L = g; } }
        if (rk) { const g = ((room[k] * (1 - uu) + room[k + 1] * uu) * (1 - vv) + (room[k + LW] * (1 - uu) + room[k + LW + 1] * uu) * vv) * rk; if (g > L) L = g; } }
      cv[gy * gw + gx] = L * 7;
    }
  }
  const P = pix, xe = viewX + VW;
  for (let gy = 0; gy < gh - 1; gy++) {
    const y0 = viewY + gy * CS, yn = Math.min(CS, viewY + VH - y0); if (yn <= 0) break;
    let bs = -1;   // 캄캄한 칸이 이어지는 첫 x: 이어진 만큼 한 번에 칠해요 (칸마다 fill은 부르는 값이 더 들어요)
    for (let gx = 0; gx < gw; gx++) {
      const x0 = viewX + gx * CS, xn = Math.min(CS, xe - x0);
      const q = gy * gw + gx, a = xn > 0 ? cv[q] : 0, b = xn > 0 ? cv[q + 1] : 0, c = xn > 0 ? cv[q + gw] : 0, e = xn > 0 ? cv[q + gw + 1] : 0;
      const mx = xn > 0 ? Math.max(a, b, c, e) : 1;
      if (xn > 0 && mx < .03) { if (bs < 0) bs = x0; continue; }   // 다 캄캄
      if (bs >= 0) { const x1 = Math.min(x0, xe); for (let y = 0; y < yn; y++) { const r = (y0 + y) * W; P.fill(BLACK, r + bs, r + x1); } bs = -1; }
      if (xn <= 0) break;
      const mn = Math.min(a, b, c, e);
      if (mn >= 7 && mx < 7.03) continue;   // 다 그대로
      for (let y = 0; y < yn; y++) {
        const fy = y / CS, l0 = a + (c - a) * fy, l1 = b + (e - b) * fy, dl = (l1 - l0) / CS, bq = ((y0 + y) & 3) * 4, r = (y0 + y) * W + x0;
        let l = l0;
        for (let x = 0; x < xn; x++, l += dl) {
          let lv = (l + BAY[bq + ((x0 + x) & 3)]) | 0;
          if (lv === 7) continue;
          const i = r + x;
          if (lv <= 0) { P[i] = BLACK; continue; }
          if (lv > 9) lv = 9;
          const T = LUT[lv], cc = P[i];
          P[i] = 0xff000000 | T[cc & 255] | T[256 + (cc >> 8 & 255)] | T[512 + (cc >> 16 & 255)];
        }
      }
    }
  }
};

/* ---------- 3. 내 등불 · 거미 눈 (어둠 위에) ---------- */
// 어둠 속 눈: h 눈 높이·f 앞으로·sp 두 눈 사이(픽셀)·c 색 묶음 (0 거미 붉은 눈, 1 고블린 노란 눈, 2 오우거 주황 눈)·m 눈 더 (거미 넷)
const EYE = {
  spider: { h: .5, f: .42, sp: 2, c: 0 }, spitter: { h: .5, f: .42, sp: 2, c: 0 }, spiderling: { h: .25, f: .21, sp: 1, c: 0 },
  hairy: { h: .5, f: .42, sp: 2, c: 0, m: 1 }, brood: { h: 2.2 * 1.6, f: .42 * 1.6, sp: 3, c: 0, m: 1 },
  gobgrunt: { h: 1, f: .22, sp: 1, c: 1 },   // (gobBody 머리 hip .43 + .56)
  gobbomber: { h: 1, f: .22, sp: 1, c: 1 }, gobshield: { h: 1, f: .22, sp: 1, c: 1 }, gobdrum: { h: 1, f: .22, sp: 1, c: 1 },
  gobboar: { h: 1.75, f: .4, sp: 1, c: 1 }, gobking: { h: 1.6, f: .25, sp: 2, c: 1 },
  ogre: { h: 2.32, f: .62, sp: 1, c: 2 }, ogrethrow: { h: 2.32, f: .62, sp: 1, c: 2 }, ogreshaman: { h: 2.2, f: .66, sp: 1, c: 2 }, ogretwin: { h: 2.36, f: .62, sp: 2, c: 2 }, ogrechief: { h: 2.32, f: .62, sp: 1, c: 2 },   // (dungeon.js ogreRig 눈 H(.68, ±.085, 2.32))
};
const EYE_C = [[[200, 30, 44], [255, 120, 110]], [[214, 186, 40], [255, 240, 140]], [[206, 96, 30], [255, 176, 96]]];
CD.after = () => {
  if (!CD.on) return;
  const p = G.player, t = G.time;
  // 빛이 거의 없는 곳의 몹은 눈만 (가끔 깜빡)
  const eyes = [[], [], []], hot = [[], [], []];
  for (const e of G.enemies) {
    const E = EYE[e.dn];
    if (!E || !alive(e) || e.state === 'spawn' || e.state === 'under') continue;
    const L = CD.lit(e.x, e.y); if (L > .3) continue;
    if (hash((e.uid || 1) * 1.7, Math.floor(t * 1.3 + (e.uid || 0) * .37)) < .08) continue;   // 깜빡
    const k = typeof mobScaleOf === 'function' ? mobScaleOf(e) : 1, yaw = e.yaw || 0;
    const q = project(e.x + Math.cos(yaw) * E.f * k, e.y + Math.sin(yaw) * E.f * k, E.h * k + (e.dropZ || 0)), sx = q.sx | 0, sy = q.sy | 0;
    const sp = E.sp, side = Math.abs(Math.sin(yaw + .785)) > .5 ? 1 : 0, ey = eyes[E.c];
    ey.push([sx - sp + side, sy], [sx + sp - side, sy]);
    if (E.m) ey.push([sx - sp * 2 + side, sy - 1], [sx + sp * 2 - side, sy - 1], [sx, sy - 1]);
    if (L < .12) hot[E.c].push([sx - sp + side, sy], [sx + sp - side, sy]);
  }
  for (let c = 0; c < 3; c++) if (eyes[c].length) { drawDots(eyes[c], rgb(...EYE_C[c][0])); drawDots(hot[c], rgb(...EYE_C[c][1])); }
  // 내 등불: 어깨 위에 떠서 따라오는 등불 조각 (모은 조각만큼 작은 불씨가 돌아요)
  if (!p || LS.K < .05 || !LS.orb) return;
  const o = LS.orb, n = Math.min(6, Math.max(1, typeof beaconLevel === 'function' ? beaconLevel() : 1));
  if (typeof drawLampShard === 'function') drawLampShard([o.x, o.y, o.z], .17 * Math.min(1, LS.K * 1.2), [Math.cos(t * 1.7) * .35, Math.sin(t * 1.7) * .35, .9], .8);
  const pts = [];
  for (let k = 0; k < n; k++) { const a = t * 2.2 + k / n * 6.283, q = project(o.x + Math.cos(a) * .42, o.y + Math.sin(a) * .42, o.z + Math.sin(a * 2 + k) * .08); pts.push([q.sx | 0, q.sy | 0]); }
  drawDots(pts, rgb(255, 226, 150));
};
// 등불이 어깨 위를 늦게 따라와요 (용수철)
function orbTick(dt) {
  const p = G.player; if (!p) return;
  const t = G.time, tx = p.x - .55 + Math.cos(t * .9) * .12, ty = p.y - .4 + Math.sin(t * .9) * .12, tz = 2.35 + Math.sin(t * 2.3) * .09;
  const o = LS.orb || (LS.orb = { x: tx, y: ty, z: tz });
  const f = 1 - Math.exp(-dt * 5);
  o.x += (tx - o.x) * f; o.y += (ty - o.y) * f; o.z += (tz - o.z) * f;
}

/* ---------- 4. 빛 불러내기 장면 ---------- */
const say = (text, hold) => { if (typeof finSay === 'function') finSay(text, hold, (C && C.name) || '모험가'); };
const ease = u => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
// 처음 빛을 부르는 굴마다의 독백 (첫 마디·둘째 마디·끝 마디). 보통은 거미 굴에서 한 번 보고, 고블린·오우거 굴은 짧게 지나가요
const LINES = {
  spider: ['…아무것도 안 보여. 거미줄 냄새만 코를 찔러.', '이대로 들어가면 거미 밥이야. 불을 밝혀야 해.', '…됐다. 이 빛을 잃지 말고 더 깊이 들어가 보자.'],
  goblin: ['…캄캄해. 저 멀리 고블린 횃불만 가물거려.', '이대로 들어가면 녀석들 덫에 걸려. 불을 밝혀야 해.', '…됐다. 녀석들 횃불보다 이쪽이 더 밝아.'],
  ogre: ['…어두워. 어디선가 고기 타는 냄새가 나.', '덩치들 굴에서 눈 감고 다닐 순 없지. 불을 밝혀야 해.', '…됐다. 이 빛을 잃지 말고 더 깊이 들어가 보자.'],
};
const FULL = { s1: .6, s2: 2.9, s3: 5.1, bloom: 6.9, s4: 8.5, end: 10.3 };
const QUICK = { gather: .1, bloom: .75, end: 1.9 };
function startScene(kind) {
  LS.scene = { kind, t: 0, ev: {}, shards: [] };
  if (kind === 'full') { if (typeof finCut === 'function') finCut(true); }
}
function shardsOut(sc, n, rise) {   // 조각들이 몸 둘레에 떠올라요
  const p = G.player;
  for (let k = 0; k < n; k++) sc.shards.push({ a: k / n * 6.283 + Math.random() * .3, r: 1.3 + Math.random() * .3, z: .4, rise });
  if (typeof pfx === 'function') pfx('spell-charge', p.x, p.y, { z: 1.2, k: .9, palette: ELEM_PAL.light });
  sound('shard_fly', .7);
}
function bloom(big) {
  const p = G.player, o = LS.orb;
  if (typeof pfx === 'function') { pfx('halo', o ? o.x : p.x, o ? o.y : p.y, { z: o ? o.z : 2.2, k: big ? 1.1 : .8, palette: ELEM_PAL.light }); if (big) pfx('blessing', p.x, p.y, { z: .1, k: 1, palette: ELEM_PAL.light }); }
  sound('beacon_flare', big ? .75 : .45);
  if (big) { G.flash = Math.max(G.flash || 0, .3); G.fx.push({ type: 'ring', x: p.x, y: p.y, t0: G.time, r: 5, col: [255, 214, 140], T: .7 }); }
  if (typeof burst === 'function') burst(p.x, p.y, 2.2, big ? 26 : 12, [255, 220, 140]);
}
function sceneStep(dt) {
  const sc = LS.scene, p = G.player, t = (sc.t += dt), once = k => !sc.ev[k] && (sc.ev[k] = true);
  const n = Math.min(6, Math.max(1, typeof beaconLevel === 'function' ? beaconLevel() : 1));
  if (sc.kind === 'full') {
    const F = FULL;
    p.lockT = Math.max(p.lockT || 0, .3); p.vx = p.vy = 0; p.iframe = Math.max(p.iframe || 0, .3);
    // 캄캄한 가운데 발밑만 겨우
    if (t < F.bloom) { LS.R = 3.6 * ease(t / 1.2); LS.K = .62; LS.SK = .22; }
    const LN = LINES[MAP.den] || LINES.spider;
    if (t >= F.s1 && once('s1')) say(LN[0], 2.1);
    if (t >= F.s2 && once('s2')) say(LN[1], 2.1);
    if (t >= F.s3 && once('s3')) { say('조각을 모으며 손에 밴 등불의 힘… 이거라면 불러낼 수 있어.', 2.2); shardsOut(sc, n, F.bloom - F.s3); }
    if (t >= F.bloom - .8 && once('charge') && typeof pfx === 'function') pfx('charge-up', p.x, p.y, { z: 2.2, k: .8, palette: ELEM_PAL.light });
    if (t >= F.bloom && once('bloom')) { LS.orb = { x: p.x, y: p.y, z: 2.2 }; bloom(true); sc.shards.length = 0; }
    if (t >= F.bloom) { const u = (t - F.bloom) / 1.5; LS.R = lerp(3.6, HERO_R, ease(u)); LS.K = lerp(.62, 1, ease(u)); LS.SK = Math.round(lerp(.22, 1, ease(u)) * 20) / 20; }
    if (t >= F.s4 && once('s4')) say(LN[2], 2);
    if (t >= F.end) { if (typeof finCut === 'function') finCut(false); LS.R = HERO_R; LS.K = 1; LS.SK = 1; LS.scene = null; if (C) { C.caveLit = 1; saveDirty = true; } return; }
  } else {
    const Q = QUICK;
    if (t >= Q.gather && once('g')) shardsOut(sc, n, Q.bloom - Q.gather);
    if (t >= Q.bloom && once('b')) { LS.orb = { x: p.x, y: p.y, z: 2.2 }; bloom(false); sc.shards.length = 0; setStatus('등불 조각의 빛을 불러냈어요', 2); }
    if (t < Q.bloom) { LS.R = 1.6 * ease(t / .5); LS.K = .45; } else { const u = (t - Q.bloom) / (Q.end - Q.bloom); LS.R = lerp(1.6, HERO_R, ease(u)); LS.K = lerp(.45, 1, ease(u)); }
    if (t >= Q.end) { LS.R = HERO_R; LS.K = 1; LS.scene = null; return; }
  }
  // 떠오른 조각들: 몸 둘레를 돌며 올라가 손 위 한 점으로 모여요
  for (const s of sc.shards) { s.a += dt * (2.2 + (1 - s.r) * 2); s.rise -= dt; s.r = Math.max(.05, s.r - dt * .55); s.z = Math.min(2.2, s.z + dt * 1.1); }
}
CD.tick = dt => {
  if (!CD.on || !comb) return;
  const key = String(G.lit || '');
  if (key !== litKey) { litKey = key; lights = staticLights(fireLights()); bakeStat(); }   // 쉼터 등불을 켰어요
  if (LS.pending && !G.changing && !(window.titleOpen) && !G.over) {
    if ((LS.wait += dt) > (LS.pending === 'full' ? .5 : .3)) { startScene(LS.pending); LS.pending = null; LS.wait = 0; }
  }
  if (LS.scene) sceneStep(dt);
  roomTick(dt);
  if (LS.K > .05) orbTick(dt);
};
// 장면 동안 떠오른 조각 그리기 (어둠 위)
const afterBase = CD.after;
CD.after = () => {
  afterBase();
  const sc = LS.scene, p = G.player; if (!sc || !p || !sc.shards.length || typeof drawLampShard !== 'function') return;
  let rm = 9;
  for (const s of sc.shards) { drawLampShard([p.x + Math.cos(s.a) * s.r, p.y + Math.sin(s.a) * s.r, .9 + s.z * .7], .13, [Math.cos(s.a + 1.57) * .5, Math.sin(s.a + 1.57) * .5, .85], .7); rm = Math.min(rm, s.r); }
  if (rm < .7) { const g = (.7 - rm) / .65, z = .9 + Math.min(2.2, sc.shards[0].z) * .7; drawLampShard([p.x, p.y, z], .1 + g * .16, [0, 0, 1], .6 + g * .9); }   // 모인 조각이 한 덩이 빛으로 부풀어요
};
CD.state = () => LS;
CD.HERO_R = HERO_R;
})();
