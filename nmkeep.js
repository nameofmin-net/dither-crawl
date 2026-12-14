'use strict';
/* nmkeep.js — 악몽의 성 (12/13): 악몽의 둥지 앞, 별빛 허공에 떠 있는 악마의 성 · 잔몹 · 중간보스 셋 · 봉인문
   사용자: "악몽 중간보스 3마리 만들어서, 얘네 세마리 잡으면 최종 보스 열리게. 악마의 성같은 맵을 구성해봐. 잔몹들도 같이 있으면 재밌을듯"
   (보여 준 그림 셋 — 붉은 뿔 악마·외눈 포수·불꽃검 쥐 기사 — 의 분위기만 참고한 새 디자인)
   12/13 사용자: "중간보스를 각각 던전 하나씩으로 하자 한던전에 3마리랑 최종보스있는게아니라" — 던전 넷(map.js ZONES nmd):
   날개 던전 셋(불구덩이·포대·기사의 회랑: 안뜰·대전 + 그 날개 하나, 봉인문 없음 K.gate null)과 둥지 던전(봉인의 회랑 → 이미 깬 봉인문 gate.broken → 둥지).
   "매번 시도(입장)할때마다 최종보스가 열리게. 인던 같은느낌" — 입장 한 번(이번 주 도전 1번)이 한 판: 날개 중간보스를 쓰러뜨리면 그 판에 깬 날개로 적고
   보스방 가운데에 다음 던전으로 가는 틈(nightmare.js wingDown·openPortal), 셋 다면 둥지가 열려요(nestOpen) — 다음 판은 다시 날개부터
   배치는 map.js generateNightmare(MAP.keep: 네모 방·통로, 봉인문, 잔몹 무리). 여기서 하는 것:
   ① 땅 모양(NmKeep.dist → game.js mapDist) · 바닥(ground, nightmare.js groundAt이 먼저 물어요) · 벽·탑·기둥·화로·소품(decorate) · 막힘(obstacles)
   ② 매 프레임: 화로 불·봉인문(drawWorld) · 봉인문 막힘(DOOR_SHUT)
   ③ 잔몹·중간보스(dungeon.js DN 갈고리에 이어 붙여요: e.dn = 'nk*')
   nightmare.js 뒤에서 읽어요(index·train). game.js 전역(G·MAP·sphere·taper·cube·pane…)은 부를 때만 써요. */
(() => {
const NK = window.NmKeep = window.NmKeep || {};
const TAU = Math.PI * 2;
const rngOf = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const on = () => typeof MAP !== 'undefined' && MAP && MAP.keep;

/* ---------- 땅 모양 ---------- */
const boxD = (x, y, r) => { const qx = Math.abs(x - r.x) - r.hx, qy = Math.abs(y - r.y) - r.hy; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0); };
const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
// 성(네모)은 반듯하게, 발판·살 다리·둥지는 예전처럼 울퉁불퉁하게
// 다리·통로(kind bridge)는 걷기 거리에서만 양끝을 이웃 방 안으로 EXT칸 늘려요: 방끼리 겹친 폭이 .2~.4칸뿐이라 이음매의 거리가 -.1~-.2로
// 주인공(반경 .4, canStand는 -.24 아래)이 문턱마다 걸렸어요(12/13 사용자: "길이 안뚫려서 걸린다"). 늘린 끝은 이웃 방 안이라 열린 땅 모양은 그대로
const EXT = 1.2, EXT_OF = new WeakMap();
const extOf = r => { let q = EXT_OF.get(r); if (!q) { const ax = (r.along || (r.hx > r.hy ? 'x' : 'y')) === 'x'; q = { x: r.x, y: r.y, hx: r.hx + (ax ? EXT : 0), hy: r.hy + (ax ? 0 : EXT) }; EXT_OF.set(r, q); } return q; };
function castleD(x, y) { let d = 1e9; for (const r of MAP.keep.rooms) d = Math.min(d, boxD(x, y, r.kind === 'bridge' ? extOf(r) : r)); return d; }
function organicD(x, y) {
  let d = 1e9;
  for (const c of MAP.clearings) d = Math.min(d, Math.hypot(x - c.x, y - c.y) - c.r);
  for (const s of MAP.paths) d = Math.min(d, segD(x, y, s[0], s[1]) - (s[2] || 3.1));
  return d + (noise(x * .35 + 9, y * .35) - .5) * 1.6;
}
function dist(x, y) { return Math.min(castleD(x, y), organicD(x, y)); }
// 이 자리의 방 (가장 안쪽인 것)
function roomAt(x, y, m = 0) { let best = null, bd = m; for (const r of MAP.keep.rooms) { const d = boxD(x, y, r); if (d < bd) { bd = d; best = r; } } return best; }
const roomById = id => MAP.keep.rooms.find(r => r.id === id);

/* ---------- 계획: 벽·탑·화로·기둥·소품 자리 (지도마다 한 번, 바닥 칠보다 먼저 — 화로 빛이 바닥에 들어가요) ---------- */
const WALL_H = 3.1, WALL_T = .5, PARA_H = .75, PARA_T = .42;
let PLAN = null;
function plan() {
  if (PLAN && PLAN.of === MAP) return PLAN;
  const K = MAP.keep, R = rngOf(K.deco || 7), rooms = K.rooms;
  const P = { of: MAP, walls: [], towers: [], braziers: [], pillars: [], props: [], banners: [], lights: [], rails: [] };
  // 벽 뒤(카메라에서 먼 쪽, 세상 -x-y)에 걸을 땅이 있으면 그만큼 낮게: 높이 h인 벽은 뒤로 1.22h칸까지 가려요
  const behind = (x, y) => { for (let t = .7; t <= 9; t += .3) if (dist(x - t, y - t) < .3) return t; return 99; };
  const capH = (x, y, hmax) => clamp((behind(x, y) - .9) / 1.22, PARA_H, hmax);
  const touches = (r, side) => {   // 이 변에 붙은 다른 네모들의 구간 (문틈)
    const out = [];
    for (const q of rooms) { if (q === r) continue;
      if (side === 'n' || side === 's') { const ey = side === 'n' ? r.y - r.hy : r.y + r.hy; if (Math.abs((side === 'n' ? q.y + q.hy : q.y - q.hy) - ey) < 1.2 || (q.y - q.hy < ey && q.y + q.hy > ey)) { const a = Math.max(r.x - r.hx, q.x - q.hx), b = Math.min(r.x + r.hx, q.x + q.hx); if (b > a && (q.hx < r.hx || q.kind === 'bridge')) out.push([a, b]); } }
      else { const ex = side === 'w' ? r.x - r.hx : r.x + r.hx; if (Math.abs((side === 'w' ? q.x + q.hx : q.x - q.hx) - ex) < 1.2 || (q.x - q.hx < ex && q.x + q.hx > ex)) { const a = Math.max(r.y - r.hy, q.y - q.hy), b = Math.min(r.y + r.hy, q.y + q.hy); if (b > a && (q.hy < r.hy || q.kind === 'bridge')) out.push([a, b]); } } }
    if (side === 'e' && r.id === 'gallery' && K.gate) out.push([K.gate.y - K.gate.hw - .6, K.gate.y + K.gate.hw + .6]);   // 봉인문 자리 (둥지 던전만, 12/13)
    return out;
  };
  const runs = (a0, a1, gaps) => { const L = []; let a = a0; for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g0 - a > .3) L.push([a, g0]); a = Math.max(a, g1); } if (a1 - a > .3) L.push([a, a1]); return L; };
  for (const r of rooms) {
    const x0 = r.x - r.hx, x1 = r.x + r.hx, y0 = r.y - r.hy, y1 = r.y + r.hy;
    if (r.kind === 'bridge') {   // 허공을 건너는 다리·통로: 양옆 난간만
      const along = r.along || (r.hx > r.hy ? 'x' : 'y');
      if (along === 'x') { P.rails.push({ x0, x1, y0: y0 - PARA_T, y1: y0, h: .62, far: true }, { x0, x1, y0: y1, y1: y1 + PARA_T, h: .62 }); }
      else { P.rails.push({ x0: x0 - PARA_T, x1: x0, y0, y1, h: .62, far: true }, { x0: x1, x1: x1 + PARA_T, y0, y1, h: .62 }); }
      continue;
    }
    // 먼 쪽 벽(북·서): 높게, 뒤에 땅이 있으면 낮게 · 가까운 쪽(남·동): 낮은 흉벽
    for (const [a, b] of runs(x0, x1, touches(r, 'n'))) for (let x = a; x < b - 1e-6; x += 1) { const xb = Math.min(b, x + 1); P.walls.push({ x0: x, x1: xb, y0: y0 - WALL_T, y1: y0, h: capH((x + xb) / 2, y0 - WALL_T, WALL_H), side: 'n', room: r }); }
    for (const [a, b] of runs(y0, y1, touches(r, 'w'))) for (let y = a; y < b - 1e-6; y += 1) { const yb = Math.min(b, y + 1); P.walls.push({ x0: x0 - WALL_T, x1: x0, y0: y, y1: yb, h: capH(x0 - WALL_T, (y + yb) / 2, WALL_H), side: 'w', room: r }); }
    for (const [a, b] of runs(x0, x1, touches(r, 's'))) P.walls.push({ x0: a, x1: b, y0: y1, y1: y1 + PARA_T, h: PARA_H, side: 's', room: r, low: true });
    for (const [a, b] of runs(y0, y1, touches(r, 'e'))) P.walls.push({ x0: x1, x1: x1 + PARA_T, y0: a, y1: b, h: PARA_H, side: 'e', room: r, low: true });
    // 탑: 먼 모서리(북서)는 높게, 옆 모서리 둘은 뒤를 봐서, 가까운 모서리는 낮은 망루
    const tw = (x, y, hmax, s) => P.towers.push({ x, y, s, h: Math.max(1.1, Math.min(hmax, capH(x - s, y - s, hmax))) });
    tw(x0 - .1, y0 - .1, 7.5, 1.25); tw(x1 + .1, y0 - .1, 6, 1.1); tw(x0 - .1, y1 + .1, 6, 1.1); P.towers.push({ x: x1 + .1, y: y1 + .1, s: 1, h: 1.25, low: true });
    // 화로: 문틈 양옆 + 방 모서리 안쪽
    for (const side of ['n', 's', 'w', 'e']) for (const [g0, g1] of touches(r, side)) {
      for (const g of [g0 - .9, g1 + .9]) {
        const p = side === 'n' ? [g, y0 + .9] : side === 's' ? [g, y1 - .9] : side === 'w' ? [x0 + .9, g] : [x1 - .9, g];
        if (boxD(p[0], p[1], r) < -.5) P.braziers.push({ x: p[0], y: p[1], room: r.id });
      }
    }
    for (const [cx, cy] of [[x0 + 1.4, y0 + 1.4], [x1 - 1.4, y0 + 1.4], [x0 + 1.4, y1 - 1.4], [x1 - 1.4, y1 - 1.4]]) P.braziers.push({ x: cx, y: cy, room: r.id, big: true });
    // 깃발: 북쪽 벽에 일정하게
    if (r.kind !== 'yard') for (let x = x0 + 2.5; x < x1 - 1.5; x += 4.2) { const w = P.walls.find(w => w.side === 'n' && w.room === r && x >= w.x0 && x < w.x1); if (w && w.h > 2.2) P.banners.push({ x, y: y0, h: w.h, room: r.kind }); }
  }
  // 대전: 두 줄 기둥 (가운데 붉은 길은 비워요)
  // 12/13 던전 넷으로 나눠서 방마다 있을 때만 (날개 던전은 안뜰·대전·그 날개 하나, 둥지 던전은 봉인의 회랑 하나)
  { const r = roomById('hall'); if (r) for (let x = r.x - r.hx + 4; x <= r.x + r.hx - 3.5; x += 4) for (const sd of [-1, 1]) P.pillars.push({ x, y: r.y + sd * r.hy * .58, r: .62, h: 3.4 }); }
  // 회랑: 양옆 기사 조각상 줄 (가운데 길로 봉인문까지)
  { const r = roomById('gallery'); if (r) for (let x = r.x - r.hx + 3; x <= r.x + r.hx - 3; x += 3.6) for (const sd of [-1, 1]) P.props.push({ kind: 'statue', x, y: r.y + sd * r.hy * .7, yaw: -sd * Math.PI / 2, solid: .55 }); }
  // 포대: 가장자리 대포·화약통·포탄 더미 · 가운데 쇠 엄폐 기둥 넷
  { const r = roomById('battery'); if (r) { const sx = r.hx / 10.6, sy = r.hy / 10.6;   // 12/13 넓힌 방: 자리는 방 크기에 맞춰 늘려요 (예전 10.6칸 기준)
    for (const [dx, dy] of [[-4.2, -3.8], [4.2, -3.8], [-4.2, 3.6], [4.2, 3.6], [-8, -.4], [8, .4]]) P.pillars.push({ x: r.x + dx * sx, y: r.y + dy * sy, r: .75, h: 2.3, iron: true });
    for (let x = r.x - r.hx + 2.5; x < r.x + r.hx - 1.5; x += 5.2) P.props.push({ kind: 'cannon', x, y: r.y + r.hy - 1.3, yaw: Math.PI / 2, solid: .7 });
    for (const [dx, dy] of [[-8.6, -6], [8.6, -6.8], [-8.4, 1], [8.8, 2.6]]) P.props.push({ kind: R() < .5 ? 'kegs' : 'balls', x: r.x + dx * sx, y: r.y + dy * sy, solid: .7 }); } }
  // 불구덩이: 가운데 쇠창살 구덩이(밟을 수 있음)·벽 쪽 사슬 기둥·뼈 무더기
  { const r = roomById('pit'); if (r) { for (const [dx, dy] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5]]) P.props.push({ kind: 'chainpost', x: r.x + dx * r.hx / 10.6, y: r.y + dy * r.hy / 10.6, solid: .5 });
    for (let k = 0; k < 4; k++) P.props.push({ kind: 'bones', x: r.x + (R() - .5) * r.hx * 1.5, y: r.y + (R() - .5) * r.hy * 1.5, seed: R() * 99 }); } }
  // 안뜰: 부서진 석상·가시 울타리·매달린 새장 나무·피 웅덩이
  { const r = roomById('yard'); if (r) { const sx = r.hx / 9, sy = r.hy / 8; P.props.push({ kind: 'gargoyle', x: r.x + r.hx - 1.4, y: r.y - 3.4 * sy, yaw: 0, solid: .6 }, { kind: 'gargoyle', x: r.x + r.hx - 1.4, y: r.y + 3.4 * sy, yaw: 0, solid: .6 },
      { kind: 'deadtree', x: r.x - 4.5 * sx, y: r.y - 5.2 * sy, solid: .45 }, { kind: 'deadtree', x: r.x + 1.5 * sx, y: r.y + 5.8 * sy, solid: .45 }, { kind: 'spikes', x: r.x - 6.8 * sx, y: r.y + 4.2 * sy }, { kind: 'spikes', x: r.x - 1 * sx, y: r.y - 6.4 * sy });
    for (let k = 0; k < 5; k++) P.props.push({ kind: 'bones', x: r.x + (R() - .5) * r.hx * 1.6, y: r.y + (R() - .5) * r.hy * 1.6, seed: R() * 99 }); } }
  // 화로 빛 (바닥에 굽는 따뜻한 웅덩이) · 봉인문 빛
  for (const b of P.braziers) P.lights.push({ x: b.x, y: b.y, r: b.big ? 4.2 : 3.4, c: [255, 96, 150], k: b.big ? .55 : .45 });
  if (K.gate) P.lights.push({ x: K.gate.x - .6, y: K.gate.y, r: 5, c: [200, 120, 255], k: .6 });
  // 둥지 쪽 살이 성을 먹어 들어와요: 회랑 동쪽 끝·봉인문 둘레 (봉인문이 있는 둥지 던전만)
  P.flesh = K.gate ? [{ x: K.gate.x + .5, y: K.gate.y, r: 6.5 }] : [];
  PLAN = P; return P;
}
NK.plan = plan;

/* ---------- 바닥 ---------- */
// 색: 보라빛 도는 검은 현무암 · 줄눈 · 붉은 융단(금 테) · 쇠판 · 용암 금 · 핏자국
const ST_C = [[34, 28, 44], [48, 40, 60], [64, 54, 78], [84, 72, 98], [108, 94, 122]];
const HALL_C = [[44, 16, 30], [62, 24, 40], [84, 34, 52], [104, 46, 64]];
const RUG_C = [[70, 10, 24], [100, 18, 36], [134, 30, 48], [170, 46, 62]], GOLD_C = [[120, 84, 30], [176, 130, 48], [226, 184, 92]];
const IRON_C = [[34, 34, 42], [50, 50, 60], [68, 68, 80], [92, 92, 106]];
const MORTAR = [22, 16, 28], LAVA_C = [[120, 30, 14], [200, 70, 22], [255, 140, 50], [255, 220, 140]], ICHOR = [[30, 8, 20], [50, 12, 32], [72, 20, 46]];
let RGB = null;
const pal = () => RGB || (RGB = { st: ST_C.map(c => rgb(...c)), hall: HALL_C.map(c => rgb(...c)), rug: RUG_C.map(c => rgb(...c)), gold: GOLD_C.map(c => rgb(...c)), iron: IRON_C.map(c => rgb(...c)), mortar: rgb(...MORTAR), lava: LAVA_C.map(c => rgb(...c)), ichor: ICHOR.map(c => rgb(...c)) });
const pick = (A, v) => A[clamp(Math.floor(v), 0, A.length - 1)];
// 네모 판석: 판 크기 T, 줄마다 반 칸 어긋나게. 돌려줌: [판 밝기 v, 줄눈이면 true, 판 번호 u, w]
function flag(x, y, T, off = .5) {
  const ry = Math.floor((y + 200) / T), ox = (ry & 1) * off * T, rx = Math.floor((x + 200 + ox) / T);
  const fx = (x + 200 + ox) / T - rx, fy = (y + 200) / T - ry, g = .06 / T * 1.25;
  return [hash(rx * 1.7, ry * 3.1), fx < g || fy < g, rx, ry, fx, fy];
}
function ground(x, y, ix, iy, i, d, fine) {
  if (!on()) return null;
  const cd = castleD(x, y); if (cd > ISLE_EDGE + .05) return null;
  const P = plan(), C = pal(), r = roomAt(x, y, .6);
  if (!r) return null;
  kinds[i] = KIND_FLOOR;
  const by = (bayerAt(ix, iy) - .5) * .7;
  let c, lv = 0;
  const k = r.kind, edge = -boxD(x, y, r);   // 가장자리까지 (안쪽 +)
  if (cd > -.05) { c = pick(C.st, 1 + by + (fine - .5) * .6); }   // 벼랑 위 테두리 돌
  else if (k === 'bridge') {   // 다리·통로: 길쭉한 판석
    const along = (r.along || (r.hx > r.hy ? 'x' : 'y')) === 'x', [v, g] = along ? flag(x, y * 1.6, 1.1) : flag(y, x * 1.6, 1.1);
    c = g ? C.mortar : pick(C.st, 1.6 + (v - .5) * 1.2 + by + (edge < .5 ? -.6 : 0));
  } else if (k === 'hall') {   // 대전: 붉고 검은 바둑판 + 가운데 융단(금 테)
    const rug = Math.abs(y - r.y), rw = 2.6;
    if (rug < rw) {
      if (rug > rw - .22) c = pick(C.gold, 1 + by + (fine > .7 ? .8 : 0));
      else if (rug > rw - .38) c = C.rug[0];
      else { const m = Math.abs(((x - r.x) / 1.6 % 1 + 1) % 1 - .5), dia = Math.abs(rug - m * 2.6) < .1; c = dia ? C.rug[3] : pick(C.rug, 1.6 + (noise(x * 2.2, y * 2.2) - .5) * 1.2 + by); }
    } else { const [v, g, u, w] = flag(x, y, 1.5, 0); c = g ? C.mortar : (u + w) & 1 ? pick(C.hall, 1.4 + (v - .5) + by) : pick(C.st, 1.6 + (v - .5) + by); }
  } else if (k === 'battery') {   // 포대: 쇠판(리벳) + 가운데 판석
    const [v, g, , , fx, fy] = flag(x, y, 2, 0);
    if (g) c = C.mortar; else if ((fx < .12 || fx > .88) && (fy < .12 || fy > .88) && fine > .3) c = C.iron[3];
    else c = pick(C.iron, 1.5 + (v - .5) * .9 + by + (noise(x * 3, y * 3) > .78 ? -.8 : 0));
  } else if (k === 'pit') {   // 불구덩이: 깨진 현무암, 용암이 비치는 금
    const n = noise(x * .9 + 31, y * .9), crack = Math.abs(noise(x * .55 - 7, y * .55 + 3) - .5);
    const dc = Math.hypot(x - r.x, y - r.y);
    if (dc < 4.2) {   // 가운데 쇠창살
      const gx = ((x - r.x) / .6 % 1 + 1) % 1, gy = ((y - r.y) / .6 % 1 + 1) % 1;
      if (dc > 3.95) c = C.iron[3]; else if (gx < .28 || gy < .28) c = pick(C.iron, 1.5 + by); else c = pick(C.lava, .6 + (1 - dc / 4.2) * 1.8 + by + (noise(x * 4 + G.time, y * 4) - .5));
    } else if (crack < .035) c = pick(C.lava, 1.6 + (.035 - crack) * 40 + by);
    else if (crack < .06) c = pick(C.lava, .2 + by);
    else { const [v, g] = flag(x + n * .4, y, 1.7, .35); c = g ? C.mortar : pick(C.st, 1.2 + (v - .5) * 1.2 + by + (n - .5) * .6 - (crack < .1 ? .5 : 0)); lv = crack < .12 ? (.12 - crack) * 6 : 0; }
  } else if (k === 'gallery') {   // 회랑: 판석 + 봉인문까지 가는 융단
    const rug = Math.abs(y - r.y), rw = 2.2;
    if (rug < rw && x < (MAP.keep.gate ? MAP.keep.gate.x + .2 : r.x + r.hx - 1.5)) { if (rug > rw - .2) c = pick(C.gold, 1 + by); else c = pick(C.rug, 1.5 + (noise(x * 2, y * 2) - .5) * 1.2 + by - (hash(Math.floor(x * 3), Math.floor(y * 3)) < .05 ? 1.2 : 0)); }
    else { const [v, g] = flag(x, y, 1.3); c = g ? C.mortar : pick(C.st, 1.5 + (v - .5) * 1.1 + by); }
  } else {   // 안뜰: 거친 돌 + 검은 고름 웅덩이
    const pud = noise(x * .4 + 50, y * .4);
    if (pud > .7) c = pick(C.ichor, (pud - .7) * 12 + by + (fine > .97 ? 2 : 0));
    else { const [v, g] = flag(x + (noise(x * 1.3, y * 1.3) - .5) * .3, y, 1.05, .5); c = g ? C.mortar : pick(C.st, 1.3 + (v - .5) * 1.4 + by + (noise(x * 2.4, y * 2.4) - .5) * .6); }
  }
  // 살이 먹어 들어온 자리(봉인문 둘레)
  for (const f of P.flesh) { const q = f.r - Math.hypot(x - f.x, y - f.y) + (noise(x * .8, y * .8) - .5) * 2.4; if (q > 0) { const vv = Math.abs(Math.sin(Math.atan2(y - f.y, x - f.x) * 7 + Math.hypot(x - f.x, y - f.y) * .7)); c = vv < .1 && fine > .3 ? rgb(132, 58, 152) : rgb(...[[50, 22, 40], [68, 32, 52], [92, 46, 66]][clamp(Math.floor(q * .5 + 1 + by), 0, 2)]); } }
  return lightAt(x, y, c, lv, ix, iy);
}
// 화로 빛: 굽힌 바닥에 웅덩이로 (디더 섞어 4단)
function lightAt(x, y, c, lv, ix, iy) {
  const P = plan(); let k = lv, R = 0, Gg = 0, B = 0;
  for (const L of P.lights) { const dd = Math.hypot(x - L.x, y - L.y); if (dd > L.r) continue; const f = (1 - dd / L.r) ** 1.6 * L.k; k += f; R += L.c[0] * f; Gg += L.c[1] * f; B += L.c[2] * f; }
  if (k <= .02) return c;
  const q = Math.floor(Math.min(1, k) * 4 + bayerAt(ix, iy) * .99) / 4; if (q <= 0) return c;
  const s = q / Math.max(k, 1e-3), r0 = c & 255, g0 = c >> 8 & 255, b0 = c >> 16 & 255;
  return rgb(r0 * (1 + q * .55) + R * s * .22, g0 * (1 + q * .35) + Gg * s * .12, b0 * (1 + q * .45) + B * s * .16);
}

/* ---------- 굽는 그림: 벽·탑·기둥·화로·깃발·소품 ---------- */
const WALL_C = [70, 60, 86], WALL_D = [54, 46, 68], TOP_C = [92, 80, 108], ROOF_C = [44, 34, 60], ROOF_E = [130, 40, 70], WIN_C = [255, 80, 70], IRON = [58, 56, 66];
function stoneFn(c, m, ch = .42) {
  const Rr = rampOf(c), M = rampOf(m);
  return (a, z, base, ix, iy) => {
    const row = Math.floor(z / ch), fz = z / ch - row, bl = .62 + hash(row, 3.1) * .4, ua = (a + hash(row, 7.3) * 2) / bl, col = Math.floor(ua), fa = ua - col;
    if (fz < .12 || fa < .07) return twTone(M, base - .6, ix, iy);
    return twTone(Rr, base - .3 + (hash(col, row) - .5) * .9 + (fz > .8 ? .35 : 0) + (hash(ix, iy) - .5) * .3, ix, iy);
  };
}
const WALL_FN = () => stoneFn(WALL_C, [26, 20, 34]);
// 상자 하나 (보이는 세 면): 옆면은 돌 쌓기, 위는 평평한 갓돌. win: 붉게 빛나는 좁은 창(옆면 a·z 자리 목록)
function block(x0, y0, z0, x1, y1, z1, o = {}) {
  const side = o.fn || WALL_FN(), top = rampOf(o.top || TOP_C);
  cube(x0, y0, z0, x1, y1, z1, (f, a, b, base, ix, iy) => {
    if (f === 0) return twTone(top, base - .2 + (hash(ix, iy) - .5) * .4, ix, iy);
    if (o.win) for (const w of o.win) if (w.f === f && Math.abs(a - w.a) < .09 && b > w.z && b < w.z + .55) return twTone(rampOf(WIN_C), 3.2 + (b - w.z > .4 ? .6 : 0), ix, iy);
    return side(a, b - z0, base, ix, iy);
  });
}
// 흉벽 위 톱니(총안)
function merlons(x0, y0, x1, y1, z, along) {
  const L = along === 'x' ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(L / .62));
  for (let k = 0; k < n; k += 2) {
    const a = k / n * L, b = Math.min(L, (k + 1) / n * L);
    if (along === 'x') block(x0 + a, y0, z, x0 + b, y1, z + .34); else block(x0, y0 + a, z, x1, y0 + b, z + .34);
  }
}
function drawWall(w) {
  const along = w.side === 'n' || w.side === 's' ? 'x' : 'y';
  const win = [];
  if (!w.low && w.h > 2.4) { const L = along === 'x' ? w.x1 - w.x0 : w.y1 - w.y0; if (hash(w.x0 * 3.1, w.y0 * 1.7) < .35) win.push({ f: along === 'x' ? 1 : 2, a: L / 2, z: w.h - 1.25 }); }
  block(w.x0, w.y0, 0, w.x1, w.y1, w.h, { win });
  merlons(w.x0, w.y0, w.x1, w.y1, w.h, along);
  if (!w.low) castShadow((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, w.h * .6, .55, .8, .4);
}
function drawTower(t) {
  const s = t.s, x0 = t.x - s, y0 = t.y - s, x1 = t.x + s, y1 = t.y + s, h = t.h;
  const win = [];
  if (h > 3) for (let z = 1.6; z < h - 1; z += 1.9) win.push({ f: 1, a: s, z }, { f: 2, a: s, z: z + .5 });
  block(x0, y0, 0, x1, y1, h, { win });
  block(x0 - .14, y0 - .14, h, x1 + .14, y1 + .14, h + .22, { top: [100, 86, 116] });   // 처마 띠
  if (t.low || h < 2.6) { merlons(x0 - .14, y1 - .05, x1 + .14, y1 + .14, h + .22, 'x'); merlons(x1 - .05, y0 - .14, x1 + .14, y1 + .14, h + .22, 'y'); return; }
  // 뾰족 지붕: 검보라 비늘, 끝에 붉은 창끝 · 네 귀에 작은 가시
  const top = [t.x, t.y, h + .22 + s * 2.6];
  taper([t.x, t.y, h + .22], top, s * 1.18, .04, ROOF_C, 'lacq');
  for (let k = 0; k < 3; k++) { const z = h + .5 + k * s * .7, rr = s * 1.18 * (1 - (k + .5) / 3.6); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + k * .4; sphere(t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr, z, .07, ROOF_E, 'solid'); } }
  taper(top, [top[0], top[1], top[2] + .7], .08, .01, [200, 60, 80], 'blade');
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) taper([t.x + dx * s, t.y + dy * s, h + .22], [t.x + dx * (s + .35), t.y + dy * (s + .35), h + .95], .1, .01, [96, 84, 110], 'lacq');
  castShadow(t.x, t.y, h * .7, s, 1, .3);
}
function drawRail(r) {   // 다리 난간: 낮은 돌 띠 + 짧은 기둥
  const along = r.x1 - r.x0 > r.y1 - r.y0 ? 'x' : 'y';
  block(r.x0, r.y0, 0, r.x1, r.y1, r.h * .55);
  const L = along === 'x' ? r.x1 - r.x0 : r.y1 - r.y0, n = Math.max(2, Math.round(L / 1.6));
  for (let k = 0; k <= n; k++) { const u = k / n * L, cx = along === 'x' ? r.x0 + u : (r.x0 + r.x1) / 2, cy = along === 'y' ? r.y0 + u : (r.y0 + r.y1) / 2;
    block(cx - .17, cy - .17, r.h * .55, cx + .17, cy + .17, r.h, { top: [110, 96, 126] }); }
}
function drawPillar(p) {   // 대전 기둥: 네모 받침·둥근 몸(검은 돌)·붉은 띠·네모 머리 · 포대는 쇠 기둥
  const s = p.r * .95;
  if (p.iron) {
    block(p.x - s, p.y - s, 0, p.x + s, p.y + s, p.h, { fn: (a, z, base, ix, iy) => { const R2c = rampOf(IRON_C[1]); return twTone(R2c, base + (Math.abs(z % .7 - .35) < .04 ? .9 : 0) + (hash(ix >> 1, iy) - .5) * .3, ix, iy); }, top: IRON_C[2] });
    for (const dz of [.4, p.h - .3]) block(p.x - s - .08, p.y - s - .08, dz - .1, p.x + s + .08, p.y + s + .08, dz + .1, { fn: (a, z, base, ix, iy) => twTone(rampOf([110, 104, 96]), base + .2, ix, iy), top: [130, 124, 116] });
    castShadow(p.x, p.y, p.h * .6, s * 1.1, 1, .3); return;
  }
  block(p.x - s - .12, p.y - s - .12, 0, p.x + s + .12, p.y + s + .12, .42);
  capsule([p.x, p.y, .42], [p.x, p.y, p.h - .45], s * .78, s * .7, z => (Math.abs(z - 1.6) < .1 || Math.abs(z - 2.5) < .1 ? [150, 40, 60] : [62, 54, 76]), 'rock');
  block(p.x - s - .1, p.y - s - .1, p.h - .45, p.x + s + .1, p.y + s + .1, p.h);
  // 머리 위 작은 뿔 둘
  for (const sd of [-1, 1]) taper([p.x + sd * s * .6, p.y + sd * s * .6, p.h], [p.x + sd * s * .9, p.y + sd * s * .9, p.h + .55], .09, .01, [180, 160, 140], 'lacq');
  castShadow(p.x, p.y, p.h * .6, s, 1, .3);
}
function drawBrazierBase(b) {   // 쇠 다리 셋에 얹은 사발 (불은 매 프레임)
  const h = b.big ? 1.15 : .95, r = b.big ? .42 : .34;
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; taper([b.x + Math.cos(a) * r * 1.1, b.y + Math.sin(a) * r * 1.1, 0], [b.x + Math.cos(a) * r * .5, b.y + Math.sin(a) * r * .5, h - .2], .05, .04, IRON, 'plate'); }
  capsule([b.x, b.y, h - .25], [b.x, b.y, h], r * .65, r, () => IRON, 'plate');
  sphere(b.x, b.y, h + .02, r * .82, [90, 30, 40], 'solid');
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; taper([b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, h], [b.x + Math.cos(a) * (r + .14), b.y + Math.sin(a) * (r + .14), h + .28], .05, .01, [120, 110, 130], 'lacq'); }
  castShadow(b.x, b.y, h * .5, r, 1, .3);
  b.fz = h + .1;
}
const BANNER_C = { hall: [[120, 18, 34], [70, 8, 20]], pit: [[150, 50, 20], [90, 24, 12]], battery: [[60, 64, 80], [34, 36, 48]], gallery: [[96, 30, 90], [56, 14, 52]] };
function drawBanner(b) {   // 북쪽 벽에 늘어진 깃발: 검은 눈 문장
  const [c, d] = BANNER_C[b.room] || BANNER_C.hall, Rc = rampOf(c), Rd = rampOf(d), top = b.h - .35, len = Math.min(2.2, b.h - .5), w = .8;
  pane([b.x - w / 2, b.y + .05, top - len], [w, 0, 0], [0, 0, len], [0, 1, 0], (a, z, base, ix, iy) => {
    const u = a / w - .5, v = 1 - z / len;   // v: 위 0 → 아래 1
    if (v > .86 && Math.abs(u) > (1 - v) * 3.5 + .02 && Math.abs(Math.abs(u) - .25) < .25) return 0;   // 끝이 갈라진 꼬리
    if (Math.abs(u) > .42) return twTone(Rd, base + .4, ix, iy);   // 테두리
    const ex = u, ey = (v - .42) * 1.4, er = Math.hypot(ex * 1.3, ey);
    if (er < .2 && Math.abs(ey) < .12) return er < .07 ? twTone(rampOf([255, 200, 90]), 3.4, ix, iy) : twTone(rampOf([22, 10, 20]), 1.2, ix, iy);   // 눈
    return twTone(Rc, base + Math.sin(u * 14) * .4, ix, iy);
  }, false, .02);
  capsule([b.x - .5, b.y + .1, top + .05], [b.x + .5, b.y + .1, top + .05], .05, .05, () => [150, 120, 70], 'plate');
}
function drawProp(p) {
  const x = p.x, y = p.y;
  if (p.kind === 'statue') {   // 무릎 꿇은 기사 석상: 받침·투구·칼을 짚은 두 손
    block(x - .55, y - .55, 0, x + .55, y + .55, .5);
    const fx = Math.cos(p.yaw), fy = Math.sin(p.yaw), S = [92, 86, 104];
    sphere(x, y, 1.05, .42, S, 'rock'); sphere(x - fx * .1, y - fy * .1, 1.55, .38, S, 'rock');
    for (const sd of [-1, 1]) sphere(x - fy * sd * .36, y + fx * sd * .36, 1.68, .2, [104, 98, 116], 'rock');
    sphere(x + fx * .05, y + fy * .05, 2.05, .25, [104, 98, 116], 'rock'); taper([x, y, 2.25], [x - fx * .1, y - fy * .1, 2.62], .12, .02, [150, 40, 60], 'lacq');
    const sx = x + fx * .45, sy = y + fy * .45; taper([sx, sy, .5], [sx, sy, 1.55], .07, .04, [120, 116, 128], 'blade'); capsule([sx - fy * .2, sy + fx * .2, 1.5], [sx + fy * .2, sy - fx * .2, 1.5], .05, .05, () => [120, 116, 128], 'plate');
    sphere(sx, sy, 1.62, .1, [104, 98, 116], 'rock');
    castShadow(x, y, 1.2, .55, 1, .3);
  } else if (p.kind === 'gargoyle') {   // 날개 접은 가고일: 웅크린 몸·뿔·쭉 내민 턱
    block(x - .6, y - .6, 0, x + .6, y + .6, .9);
    const S = [84, 78, 98];
    sphere(x, y, 1.35, .5, S, 'rock'); sphere(x + .3, y + .25, 1.85, .32, S, 'rock');
    for (const sd of [-1, 1]) { taper([x + .25 + sd * .12, y + .25 - sd * .12, 2.05], [x + .1 + sd * .4, y + .1 - sd * .4, 2.55], .08, .01, [170, 160, 150], 'lacq'); taper([x - .2 + sd * .3, y - .2 - sd * .3, 1.5], [x - .45 + sd * .65, y - .45 - sd * .65, 2.3], .22, .04, [70, 64, 84], 'rock'); }
    sphere(x + .52, y + .45, 1.85, .08, [255, 90, 70], 'glow');
    castShadow(x, y, 1.4, .6, 1, .3);
  } else if (p.kind === 'deadtree') {   // 죽은 나무에 매달린 쇠 새장
    let a = [x, y, 0]; const R = rngOf(Math.floor(x * 91 + y * 7));
    for (let k = 1; k <= 4; k++) { const b = [x + (R() - .5) * .4 * k, y + (R() - .5) * .4 * k, k * .9]; taper(a, b, .3 - k * .05, .25 - k * .05, [52, 40, 46], 'rough'); a = b; }
    for (let j = 0; j < 4; j++) { const ang = j * 1.7 + R(), e = [a[0] + Math.cos(ang) * 1.3, a[1] + Math.sin(ang) * 1.3, a[2] + .3 + R() * .6]; taper(a, e, .1, .02, [52, 40, 46], 'rough');
      if (j === 1) { const cx = e[0], cy = e[1], cz = e[2] - 1.1; capsule([cx, cy, e[2]], [cx, cy, cz + .5], .015, .015, () => IRON, 'solid'); for (let q = 0; q < 6; q++) { const aa = q / 6 * TAU; capsule([cx + Math.cos(aa) * .22, cy + Math.sin(aa) * .22, cz - .3], [cx + Math.cos(aa) * .22, cy + Math.sin(aa) * .22, cz + .4], .02, .02, () => IRON, 'plate'); } sphere(cx, cy, cz - .15, .12, [200, 190, 170], 'rough'); } }
    castShadow(x, y, 2, .5, 1, .3);
  } else if (p.kind === 'spikes') {   // 쇠 가시 울타리
    for (let k = 0; k < 5; k++) { const sx = x + (k - 2) * .45, sy = y + (k & 1) * .2; taper([sx, sy, 0], [sx + .1, sy + .1, .9 + (k & 1) * .3], .07, .01, [96, 92, 104], 'lacq'); }
    capsule([x - 1, y, .35], [x + 1, y + .2, .35], .04, .04, () => IRON, 'plate');
  } else if (p.kind === 'bones') {   // 뼈 몇 조각·해골
    const R = rngOf(Math.floor(p.seed * 1000) + 3);
    for (let k = 0; k < 4; k++) { const a = R() * TAU, cx = x + (R() - .5) * .9, cy = y + (R() - .5) * .9; taper([cx, cy, .06], [cx + Math.cos(a) * .45, cy + Math.sin(a) * .45, .06], .05, .04, [214, 204, 182], 'solid'); }
    if (R() < .7) { sphere(x, y, .16, .17, [224, 214, 192], 'rough'); sphere(x + .1, y + .08, .15, .05, [30, 20, 24], 'solid'); }
  } else if (p.kind === 'chainpost') {   // 사슬 기둥: 쇠 기둥 끝에 늘어진 사슬과 갈고리
    capsule([x, y, 0], [x, y, 2.4], .2, .16, () => IRON, 'plate'); sphere(x, y, 2.45, .22, [80, 76, 88], 'plate');
    for (let k = 0; k < 9; k++) sphere(x + .25, y + .25, 2.3 - k * .17, .07, k & 1 ? [120, 116, 128] : IRON, 'gloss');
    taper([x + .25, y + .25, .8], [x + .45, y + .45, .6], .06, .02, [160, 150, 150], 'blade');
    castShadow(x, y, 1.2, .25, 1, .3);
  } else if (p.kind === 'cannon') {   // 흉벽을 향한 대포: 바퀴 달린 받침·쇠 포신
    const fx = Math.cos(p.yaw), fy = Math.sin(p.yaw);
    for (const sd of [-1, 1]) obb([x - fy * sd * .45, y + fx * sd * .45, .35], [fx * .35, fy * .35, 0], [-fy * .05, fx * .05, 0], [0, 0, .35], [70, 50, 40], 'wood', true);
    obb([x, y, .45], [fx * .45, fy * .45, 0], [-fy * .35, fx * .35, 0], [0, 0, .12], [80, 60, 46], 'wood');
    taper([x - fx * .45, y - fy * .45, .7], [x + fx * .95, y + fy * .95, .78], .3, .22, [50, 50, 58], 'plate'); sphere(x - fx * .55, y - fy * .55, .7, .2, [50, 50, 58], 'plate');
    castShadow(x, y, .6, .6, 1, .3);
  } else if (p.kind === 'kegs') {   // 화약통 더미
    for (const [dx, dy, z] of [[0, 0, 0], [.6, .1, 0], [.25, .5, 0], [.3, .2, .7]]) { capsule([x + dx, y + dy, z], [x + dx, y + dy, z + .65], .28, .28, zz => (Math.abs(zz - z - .15) < .05 || Math.abs(zz - z - .5) < .05 ? [60, 56, 64] : [110, 74, 46]), 'wood'); }
    castShadow(x + .3, y + .2, .7, .7, 1, .3);
  } else if (p.kind === 'balls') {   // 포탄 피라미드
    for (let k = 0; k < 3; k++) for (let j = 0; j < 3 - k; j++) for (let i = 0; i < 3 - k - j; i++) sphere(x + (i + k * .5 + j * .5) * .3 - .3, y + (j * .87 + k * .29) * .3 - .2, .15 + k * .25, .15, [44, 44, 52], 'gloss');
    castShadow(x, y, .3, .5, 1, .3);
  }
}
// 봉인문 (굽는 몸): 큰 기둥 둘 · 위를 잇는 상인방 · 가시 · 봉인 셋 자리 (빛·막은 매 프레임)
function drawGateFrame() {
  const g = MAP.keep.gate; if (!g) return;
  const x = g.x, w = g.hw + .7, H = 3.9;
  for (const sd of [-1, 1]) { const y = g.y + sd * w; block(x - .55, y - .55, 0, x + .55, y + .55, H); block(x - .68, y - .68, H, x + .68, y + .68, H + .3, { top: [120, 104, 136] }); taper([x, y, H + .3], [x, y, H + 1.4], .32, .02, ROOF_C, 'lacq'); }
  block(x - .45, g.y - w - .55, H - .7, x + .45, g.y + w + .55, H, { top: [120, 104, 136] });
  for (let k = -2; k <= 2; k++) taper([x, g.y + k * .9, H], [x + .05, g.y + k * .9, H + .5 + (k === 0 ? .4 : 0)], .1, .01, [180, 160, 150], 'lacq');
  for (let k = -1; k <= 1; k++) sphere(x + .5, g.y + k * 1.15, H - .35, .26, [40, 30, 48], 'plate');   // 봉인 구슬 자리
  castShadow(x, g.y, H * .6, w, 1, .3);
}
function decorate(lo, hi, inView) {
  if (!on()) return;
  const P = plan();
  for (const w of P.walls) drawWall(w);
  for (const r of P.rails) drawRail(r);
  for (const t of P.towers) drawTower(t);
  for (const b of P.banners) drawBanner(b);
  for (const p of P.pillars) drawPillar(p);
  for (const b of P.braziers) drawBrazierBase(b);
  for (const p of P.props) drawProp(p);
  drawGateFrame();
}
// 막힘: 기둥·조각상·대포·화약통 (벽은 땅 끝이라 따로 안 막아요)
function obstacles() {
  if (!on()) return;
  const P = plan();
  for (const p of P.pillars) OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: p.r + .1 });
  for (const b of P.braziers) OBSTACLES.push({ kind: 'none', x: b.x, y: b.y, r: b.big ? .45 : .38 });
  for (const p of P.props) if (p.solid) OBSTACLES.push({ kind: 'none', x: p.x, y: p.y, r: p.solid });
  if (MAP.keep.gate) for (const sd of [-1, 1]) OBSTACLES.push({ kind: 'none', x: MAP.keep.gate.x, y: MAP.keep.gate.y + sd * (MAP.keep.gate.hw + .7), r: .7 });
}

/* ---------- 매 프레임: 화로 불 ---------- */
const FIRE_NM = [rgb(150, 20, 60), rgb(230, 50, 110), rgb(255, 140, 190), rgb(255, 230, 240)];
function dot3(x, y, z, col, sx = 0, sy = 0) {   // 깊이를 보는 점 하나
  const q = project(x, y, z), ix = (q.sx + sx) | 0, iy = (q.sy + sy) | 0;
  if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return;
  const i = iy * W + ix; if (q.d + .3 <= zb[i]) return; pix[i] = col;
}
function drawFlames() {
  const P = plan(), t = G.time, p = G.player;
  for (const b of P.braziers) {
    if (Math.abs(b.x - p.x) + Math.abs(b.y - p.y) > 34 || b.fz == null) continue;
    const q = project(b.x, b.y, b.fz); if (q.sx < clipX0 - 12 || q.sx > clipX1 + 12 || q.sy < clipY0 - 30 || q.sy > clipY1 + 10) continue;
    const fl = Math.floor(t * 12 + b.x * 3), sm = b.big ? 1.25 : 1;
    for (let k = 0, n = b.big ? 22 : 16; k < n; k++) {
      const h = hash(k, fl % 9), dx = Math.round((hash(k, 3) - .5) * 7 * sm), dy = Math.round((h * 8 + (k % 3)) * sm);
      const col = dy > 6 * sm ? FIRE_NM[0] : dy > 3 * sm ? FIRE_NM[1] : dy > 1 ? FIRE_NM[2] : FIRE_NM[3];
      dot3(b.x, b.y, b.fz, col, dx * (1 - dy / (13 * sm)), -1 - dy);
    }
    if (!STILL) for (let k = 0; k < 2; k++) { const e = (t * .8 + k / 2 + b.x * .1) % 1; dot3(b.x, b.y, b.fz, FIRE_NM[2], Math.round(Math.sin(t * 2 + k * 2) * 3 * sm), -9 * sm - Math.round(e * 16 * sm)); }
  }
}
/* ---------- 봉인문: 12/13부터 둥지 던전에만, 날개 셋에서 이미 깬 문(gate.broken — 늘 열림·구슬 셋 꺼짐). 아래 닫힘·하나씩 깨짐은 예전 한 던전 판(gate.broken 없음) 그대로 ---------- */
const SEAL_C = [[40, 6, 22], [92, 16, 46], [150, 30, 76], [214, 60, 120], [255, 130, 190]];
function gateTick(dt) {
  const K = MAP.keep, g = K.gate, p = G.player;
  if (!g) { DOOR_SHUT = false; return; }   // 날개 던전: 봉인문 없음
  if (g.broken) { K._shut = false; K._left = 0; K.openK = 1; K.seal = [false, false, false]; DOOR_SHUT = false; return; }   // 둥지 던전: 날개 셋에서 이미 깬 봉인문
  const bosses = G.enemies.filter(e => e.nkb && e.state !== 'dead'), ready = G.enemies.some(e => e.nm);
  const left = ready ? bosses.length : 3, shut = left > 0;
  K.seal = [0, 1, 2].map(i => !!bosses.find(e => e.nkb === NK.BOSS_IDS[i]) || !ready);
  if (K._left != null && left < K._left && ready) {
    const n = 3 - left; sound('ice_shatter', .8); sound('rift_warp', .5); G.shake = Math.max(G.shake, .3);
    if (left > 0) toast(`봉인 하나가 깨졌어요 (${n}/3)<small>동쪽 기사의 회랑 끝 봉인문 · 남은 중간보스 ${left}</small>`, 4);
  }
  if (K._shut === true && !shut) {
    toast('봉인문이 열렸어요!<small>살덩이 다리 너머 악몽의 둥지 — 잠들지 않는 눈이 기다려요</small>', 5);
    sound('gate', 1); sound('boss_in', .7); G.shake = Math.max(G.shake, .6); G.flash = Math.max(G.flash || 0, .35);
    pfx('implosion', g.x, g.y, { z: 1.6, r: 3, light: 1 }); later(.5, () => pfx('halo', g.x, g.y, { z: 2, r: 3, light: 1 }));
  }
  if (K._shut == null) K.openK = shut ? 0 : 1;
  K._left = left; K._shut = shut;
  K.openK = clamp((K.openK || 0) + (shut ? -dt : dt / 1.6), 0, 1);
  if (shut || K.openK < .55) { DOOR_SHUT = true; DOOR_A = [g.x, g.y - g.hw - .7]; DOOR_B = [g.x, g.y + g.hw + .7]; } else DOOR_SHUT = false;
  if (shut && p && !G.over && Math.abs(p.x - g.x) < 3.2 && Math.abs(p.y - g.y) < g.hw + 1 && !(K._msgT > G.time)) {
    K._msgT = G.time + 4; setStatus(`봉인문 — 성의 중간보스 셋을 쓰러뜨려야 열려요 (${3 - left}/3)`, 3); sound('block', .5);
  }
}
function drawSeal() {
  const K = MAP.keep, g = K.gate; if (!g) return;
  const ok = K.openK || 0, p = G.player, t = STILL ? 0 : G.time;
  if (!p || Math.abs(p.x - g.x) > 34) return;
  // 구슬 셋: 그 보스가 살아 있으면 붉게 맥박, 쓰러지면 깨진 잿빛
  for (let k = -1; k <= 1; k++) { const on = K.seal ? K.seal[k + 1] : true, c = [g.x + .58, g.y + k * 1.15, 3.55];
    if (on) { const pl = .6 + .4 * Math.sin(t * 3 + k); sphere(c[0], c[1], c[2], .2, [255 * pl, 60 + 40 * pl, 120], 'glow'); glowDot3(c, rgb(255, 230, 240)); }
    else sphere(c[0], c[1], c[2] - .04, .17, [70, 64, 72], 'rock'); }
  if (ok >= 1) return;
  // 살막: 기둥 사이를 막은 맥박치는 살덩이 막 (가운데부터 찢어지며 열려요)
  const hw = g.hw + .18, H = 3.2, st = .75 / S, x = g.x, rad = ok * 1.4;
  for (let y = -hw; y <= hw; y += st) for (let z = 0; z <= H; z += st) {
    const yy = y / hw, zz = (z - H * .45) / (H * .55), rr = Math.hypot(yy, zz * .9), wob = noise(y * 2.2 + 30, z * 2.2 + t * .4) * .25;
    if (rr < rad + wob) continue;
    if (z > H - (yy * yy) * .35) continue;   // 위는 살짝 둥글게
    const n = noise(y * 1.7 + t * .25, z * 1.7 - t * .15), vein = Math.abs(Math.sin(y * 3.1 + n * 5 + z * .8)) < .1, pulse = .5 + .5 * Math.sin(t * 2.4 - rr * 3);
    let lv = 1 + n * 1.4 + pulse * .9 + (rr < rad + wob + .12 ? 1.4 : 0); if (vein) lv += 1.5;
    const wy = g.y + y, pu = (x - wy) / R2, pv = (x + wy) / R2, ix = (OX + pu * S) | 0, iy = (OY + (pv * SIN - z * COS) * S) | 0;
    if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue;
    const d = pv * COS + z * SIN, i = iy * W + ix; if (d <= zb[i]) continue;
    const c = SEAL_C[clamp(Math.floor(lv + (bayerAt(ix, iy) - .5) * .8), 0, 4)]; zb[i] = d; pix[i] = rgb(c[0], c[1], c[2]);
  }
  // 가운데 감은 눈 (금이 가며 뜨려는 듯): 맥박마다 빛나는 실금
  if (ok < .2) { const pts = [], pl = .5 + .5 * Math.sin(t * 2.4); for (let a = -1; a <= 1; a += .04) { const yy = a * 1.1, zz = 1.5 + Math.cos(a * 1.57) * .32 * (a < 9 ? 1 : 0); pts.push([x + .02, g.y + yy, zz], [x + .02, g.y + yy, 3 - zz]); }
    for (const q of pts) glowDot3(q, pl > .6 ? rgb(255, 200, 230) : rgb(255, 90, 160)); }
}
const glowDot3 = (c, col) => { const q = project(c[0], c[1], c[2]), ix = q.sx | 0, iy = q.sy | 0; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return; const i = iy * W + ix; if (q.d + .3 <= zb[i]) return; pix[i] = col; };
NK.gateTick = dt => { if (on()) gateTick(dt); };
NK.gateOpen = () => !!(on() && MAP.keep._shut === false);   // 셋을 다 쓰러뜨려 봉인문이 열렸나 (둥지에서 쓰러지면 문 앞에서 다시: nightmare.js entry)
NK.drawWorld = () => { if (!on()) return; drawFlames(); drawSeal(); };

Object.assign(NK, { dist, ground, decorate, obstacles, roomAt, roomById, boxD });
})();

/* ======================================================================
   3. 성의 적 (12/13): 잔몹 넷 · 중간보스 셋 — dungeon.js DN 갈고리(ai·drawer·death·drawWorld·shot*)에 이어 붙여요
   잔몹: 불씨 임프(날며 불덩이) · 지옥 수문병(미늘창 찌르기·휩쓸기) · 떠도는 눈(보라 구슬 셋) · 성 시궁쥐(떼로 물기)
   중간보스(12/13부터 날개 던전마다 하나, 한 판에서 셋 다 쓰러뜨리면 둥지가 열려요):
     불구덩이 마수 우그라스(북쪽 불구덩이) · 외눈 포병 볼그(남쪽 포대) · 갉는 기사 그노릭(동쪽 기사의 회랑)
   공격은 거의 다 '위험 지대' G.nkHz로 만들어요: 예고(땅에 붉은 모양) → 때(t)가 되면 저마다 제 캐릭터만 판정.
   협동: 방장 몹 루프에서 만든 G.nkHz·G.dnShots는 coop.js HAZ로 친구 화면에 한 번 가고, 두 화면이 따로 셈해요(판정은 제 캐릭터).
   ====================================================================== */
(() => {
if (!window.DN) return;
const NK = window.NmKeep, TAU = Math.PI * 2;
const BOSS_IDS = ['nkBrute', 'nkGunner', 'nkKnight'];
const FOES = new Set(['nkImp', 'nkGuard', 'nkEye', 'nkRat', ...BOSS_IDS]);
const isNK = e => !!(e && e.dn && FOES.has(e.dn));
const WHITE = [255, 255, 255];
const NAMES = { nkBrute: '불구덩이 마수 우그라스', nkGunner: '외눈 포병 볼그', nkKnight: '갉는 기사 그노릭' };

/* ---------- 표 (game.js 표에 바로: 이 파일은 game.js 뒤에 읽어요) ---------- */
Object.assign(DN.MOBS, { nkImp: { hp: 1, r: .4 }, nkGuard: { hp: 1, r: .62 }, nkEye: { hp: 1, r: .5 }, nkRat: { hp: 1, r: .4 } });
if (typeof MOB_NAMES !== 'undefined') Object.assign(MOB_NAMES, { nkImp: '불씨 임프', nkGuard: '지옥 수문병', nkEye: '떠도는 눈', nkRat: '성 시궁쥐' });
if (typeof BOSSES !== 'undefined') {
  BOSSES.nkBrute = { name: NAMES.nkBrute, home: '악몽의 성 · 불구덩이', uq: [], uqChance: 0 };
  BOSSES.nkGunner = { name: NAMES.nkGunner, home: '악몽의 성 · 포대', uq: [], uqChance: 0 };
  BOSSES.nkKnight = { name: NAMES.nkKnight, home: '악몽의 성 · 기사의 회랑', uq: [], uqChance: 0 };
}
if (typeof BOSS_LINE !== 'undefined') Object.assign(BOSS_LINE, {
  nkBrute: '쿠르르… 사슬이… 끊어졌다. 이제 너를 불구덩이에 던져 주마!',
  nkGunner: '하나뿐인 눈으로도… 너 같은 건 다 보여. 총열이 식기 전에 끝내 주지.',
  nkKnight: '찍찍… 주인님의 꿈에 발을 들였구나. 이 불꽃검이 네 그림자까지 갉아 먹을 거다.',
});
if (typeof BOSS_TINT !== 'undefined') Object.assign(BOSS_TINT, { nkBrute: [[150, 30, 28], [255, 160, 60]], nkGunner: [[84, 98, 122], [150, 255, 110]], nkKnight: [[40, 40, 52], [255, 90, 180]] });
if (typeof BOSS_VOX !== 'undefined') Object.assign(BOSS_VOX, { nkBrute: 'ogrechief', nkGunner: 'frost', nkKnight: 'brood' });
if (typeof BOSS_SCALE !== 'undefined') Object.assign(BOSS_SCALE, { nkBrute: 1, nkGunner: 1, nkKnight: 1 });
if (typeof SIG_INFO !== 'undefined') Object.assign(SIG_INFO, { nkBrute: '', nkGunner: '', nkKnight: '' });
if (typeof KIND_RES !== 'undefined') Object.assign(KIND_RES, { nkBrute: { fire: 40, cold: -15 }, nkGunner: { light: -15 }, nkKnight: { fire: 30 }, nkImp: { fire: 50 }, nkEye: { light: -10 } });
// 즉사기 (doom.js): 체력 70%·30%에 한 번씩 — 마수는 돌진, 포병은 기둥 뒤 숨기, 기사는 등 뒤로(때려서 끊기)
if (window.Doom && Doom.CFG) Object.assign(Doom.CFG, {
  nkBrute: { n: '지옥불 돌진', h: '돌진 줄에서 비켜요 · 두 번!', m: 'charge', pose: 'roarW', fx: ['dirt-explosion', 'heavy-landing'], pal: 'fire' },
  nkGunner: { n: '전탄 일제사격', h: '선돌 뒤 그림자에 숨어요!', m: 'cover', prop: 'stone', pose: 'spinW', fx: ['big-explosion', 'explosion', 'smoke-bomb'] },
  nkKnight: { n: '잿불 처형', h: '등 뒤로 돌아가거나 때려서 끊어요!', m: 'behind', brk: .05, pose: 'execW', fx: ['heavy-cleave', 'flame-pillar'], pal: 'fire' },
});

/* ---------- 몸 공통 ---------- */
const rot2 = (f, s, a) => [f * Math.cos(a) - s * Math.sin(a), f * Math.sin(a) + s * Math.cos(a)];
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const unit3 = v => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const shade = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
// 몸 틀: f 앞 · s 옆(+ 오른쪽) · h 높이 (S배). 다리는 바닥 틀(Lw), 허리 위는 숙임(lean)·비틀기(tw)를 받은 틀(Bp)
function frameOf(e, S, P, hip) {
  const z = e.jz || 0, yaw = e.yaw + (P.tw || 0) * .25, fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx;
  const W3 = (f, s, h) => [e.x + (fx * f + sx * s) * S, e.y + (fy * f + sy * s) * S, z + h * S];
  const hipH = hip - (P.crouch || 0), ln = P.lean || 0, cl = Math.cos(ln), sl = Math.sin(ln), tw = (P.tw || 0) * .75;
  const L = (f, s, h) => { const dh = h - hip, F = f * cl + dh * sl, H = hipH - f * sl + dh * cl, k = clamp(dh / .5, 0, 1) * tw; const q = rot2(F, s, k); return [q[0], q[1], H]; };
  const R3 = a => W3(a[0], a[1], a[2]), Bp = (f, s, h) => R3(L(f, s, h));
  return { W3, L, R3, Bp, fx, fy, sx, sy, S, hipH, z, dir: (f, s, h) => [(fx * f + sx * s), (fy * f + sy * s), h] };
}
function paint(fl) {
  const C = c => fl ? WHITE : c, M = m => fl ? 'solid' : m;
  return { C, M };
}
function bodyKit(F, fl) {
  const { C, M } = paint(fl), S = F.S;
  const ball = (c, r, col, m = 'solid') => sphere(c[0], c[1], c[2], r * S, C(col), M(m));
  const tube = (a, b, r0, r1, col, m = 'solid') => taper(a, b, r0 * S, r1 * S, C(col), M(m));
  return { ball, tube, C, M };
}
function claws(K, F, base, u, v, n, len, r, col, curl = .1) {   // 손·발끝의 발톱 n개
  for (let k = 0; k < n; k++) { const b = add3(base, v, (k - (n - 1) / 2) * .09), tip = add3(add3(b, u, len), [0, 0, -curl], 1); K.tube(F.R3(b), F.R3(tip), r, .005, col); }
}
// 다리 둘: 사람 다리(plant) 또는 짐승 다리(digi: 무릎 앞·뒤꿈치 위)
function legs(e, F, K, P, o) {
  const mv = P.walk || 0, g = e.stride || 0;
  const out = [];
  for (const sd of [-1, 1]) {
    const ph = g + (sd < 0 ? Math.PI : 0), sw = Math.sin(ph) * o.step * mv, up = Math.max(0, -Math.cos(ph)) * o.lift * mv;
    const lift = sd > 0 ? P.liftR || 0 : P.liftL || 0, ff = (P.footF || 0) * sd;
    const hip = [o.hipF || 0, sd * o.hipW, o.hip - (P.crouch || 0)];
    if (o.digi) {
      const hock = [sw + ff - o.hockB + lift * .3, sd * (o.footW + (P.legW || 0)), o.hockH + up + lift];
      const ik = rwIK(hip, hock, o.L1, o.L2, [1, sd * .15, .1]), kn = F.R3(ik.el), hk = F.R3(ik.wr);
      const toe = [ik.wr[0] + o.toeL, ik.wr[1] + sd * .02, .05 + up * .5 + lift];
      K.tube(F.R3(hip), kn, o.r1, o.r2, o.colT, o.mT); K.ball(kn, o.r2 * 1.02, o.colK || o.colT, o.mK || o.mT);
      K.tube(kn, hk, o.r2 * .85, o.r3, o.colS, o.mS); K.tube(hk, F.R3(toe), o.r3, o.r3 * .8, o.colF, o.mF);
      out.push({ sd, hip, knee: ik.el, hock: ik.wr, toe });
    } else {
      const foot = [sw + ff + lift * .3, sd * (o.footW + (P.legW || 0)), .08 + up + lift];
      const ik = rwIK(hip, foot, o.L1, o.L2, [1, sd * .2, .2]), kn = F.R3(ik.el), an = F.R3(ik.wr);
      K.tube(F.R3(hip), kn, o.r1, o.r2, o.colT, o.mT); K.ball(kn, o.r2 * 1.05, o.colK || o.colT, o.mK || o.mT);
      K.tube(kn, an, o.r2 * .9, o.r3, o.colS, o.mS);
      out.push({ sd, hip, knee: ik.el, ankle: ik.wr, foot });
    }
  }
  return out;
}
// 팔 둘: 어깨(숙인 틀) → 손 목표(바닥 틀)
function arms(F, K, P, o) {
  const out = {};
  for (const sd of [-1, 1]) {
    const sh = F.L(o.shF || 0, sd * o.shW, o.shH), tg = sd > 0 ? P.R : P.L;
    const ik = rwIK(sh, tg, o.L1, o.L2, [-.5, sd * .7, -.3]), el = F.R3(ik.el), wr = F.R3(ik.wr);
    K.tube(F.R3(sh), el, o.r1, o.r2, o.colU, o.mU); K.ball(el, o.r2 * 1.05, o.colE || o.colU, o.mE || o.mU);
    K.tube(el, wr, o.r2 * .95, o.r3, o.colF, o.mF);
    let v = [-ik.u[1], ik.u[0], 0]; { const m = Math.hypot(v[0], v[1]); v = m < .2 ? [0, 1, 0] : [v[0] / m, v[1] / m, 0]; }
    out[sd > 0 ? 'R' : 'L'] = { sd, sh, el: ik.el, wr: ik.wr, u: ik.u, v };
  }
  return out;
}
function tail(F, K, base, P, t, o) {   // 꼬리: 뒤로 흔들리며 늘어진 마디들
  const n = o.n, pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n, w = Math.sin(t * o.rate + u * 3.2 + (o.ph || 0)) * o.wag * u + (P.tailS || 0) * u * u;
    pts.push(F.L(base[0] - u * o.len, base[1] + w, base[2] - u * o.drop + Math.sin(u * Math.PI) * (o.arch || 0) + (P.tailH || 0) * u)); }
  for (let i = 0; i < n; i++) K.tube(F.R3(pts[i]), F.R3(pts[i + 1]), lerp(o.r0, o.r1, i / n), lerp(o.r0, o.r1, (i + 1) / n), i >= n - 1 && o.tipC ? o.tipC : o.col, o.m || 'solid');
  return pts;
}
const glowDot = (c, col) => { const q = project(c[0], c[1], c[2]), ix = q.sx | 0, iy = q.sy | 0; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) return; const i = iy * W + ix; if (q.d + .3 <= zb[i]) return; pix[i] = col; };
// 불꽃 점들 (분홍 악몽 불 · 붉은 지옥불): 한 자리에서 위로 일렁여요
const PINK = [rgb(150, 20, 70), rgb(236, 60, 150), rgb(255, 150, 210), rgb(255, 236, 246)];
const HELL = [rgb(140, 20, 10), rgb(230, 80, 20), rgb(255, 170, 60), rgb(255, 240, 190)];
function flameAt(c, k, pal, seed = 0, n = 12) {
  const t = G.time, fl = Math.floor(t * 14 + seed);
  for (let j = 0; j < n; j++) {
    const h = hash(j + seed * 7, fl % 11), dx = (hash(j, 3 + seed) - .5) * 6 * k, dy = (h * 7 + (j % 3)) * k;
    const col = dy > 5.5 * k ? pal[0] : dy > 3 * k ? pal[1] : dy > 1 ? pal[2] : pal[3];
    const q = project(c[0], c[1], c[2]), ix = (q.sx + dx * (1 - dy / (11 * k))) | 0, iy = (q.sy - 1 - dy) | 0;
    if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue; const i = iy * W + ix; if (q.d + .4 <= zb[i]) continue; pix[i] = col;
  }
}

/* ======================================================================
   불구덩이 마수 우그라스: 붉은 가죽의 굽은 거구, 앞으로 휜 큰 뿔 둘, 노란 눈, 송곳니 아가리(속이 달아올라요),
   땅에 닿을 듯 긴 팔 끝 검은 발톱, 손목엔 끊어진 쇠고랑, 가슴·등엔 용암 금, 짐승 다리, 끝이 가시인 꼬리
   ====================================================================== */
const BR = { skin: [150, 32, 28], skinD: [98, 18, 22], skinL: [206, 66, 44], belly: [124, 42, 34], horn: [228, 210, 178], horn2: [140, 112, 92], horn3: [44, 32, 34],
  claw: [26, 22, 28], eye: [255, 228, 70], maw: [255, 156, 50], crack: [255, 150, 60], iron: [60, 58, 68], iron2: [110, 108, 120], loin: [60, 36, 30], tooth: [240, 232, 210] };
const BT = { slamW: .9, slam: .3, slamR: .7, clawW: .5, claw: .24, claw2W: .32, claw2: .24, clawR: .55, breathW: .85, breath: 1.7, breathR: .6, chargeW: .95, charge: 1.2, stun: 1.9, chargeR: .5,
  leapW: .65, leap: .85, leapR: .65, eruptW: 1.3, erupt: 1.4, rec: .5 };
function brutePose(e, B) {
  const st = e.state, t = B.t, u = T => clamp(1 - e.t / T, 0, 1), sw = Math.sin(e.stride || 0);
  const walk = st === 'chase' || st === 'home' ? clamp(B.mv * 1.5, 0, 1) : st === 'charge' || st === 'roll' ? 1.2 : 0;
  const T0 = { L: [.42 - sw * .3 * walk, -1.02, .95], R: [.42 + sw * .3 * walk, 1.02, .95], lean: .2 + walk * .08, crouch: .05, jaw: .1 + .06 * Math.sin(t * 2.2), head: 0, tw: 0, walk, legW: .04, footF: 0, tailS: 0, snap: 9 };
  if (st === 'dead' || st === 'groggy' || st === 'stun') { const sh = st === 'stun' ? Math.sin(t * 9) * .2 : 0;
    return st === 'stun' ? { ...T0, L: [.65, -.35, 2.35], R: [.65, .35, 2.4], lean: -.15, crouch: .25, head: sh, jaw: .4, walk: 0, snap: 7 }
      : { ...T0, L: [.9, -.7, .15], R: [.9, .7, .15], lean: .7, crouch: .55, head: .45, jaw: .3, walk: 0, snap: 6 }; }
  if (st === 'slamW') { const k = EASE.outQuad(u(BT.slamW)); return { ...T0, L: [lerp(.42, -.15, k), lerp(-1, -.42, k), lerp(.95, 3.15, k)], R: [lerp(.42, -.15, k), lerp(1, .42, k), lerp(.95, 3.15, k)], lean: lerp(.3, -.18, k), jaw: .2 + .6 * k, head: -.2 * k, walk: 0 }; }
  if (st === 'slam' || st === 'slamR') return { ...T0, L: [1.35, -.32, .28], R: [1.35, .32, .28], lean: .78, crouch: .36, head: .15, jaw: .7, footF: .25, legW: .12, walk: 0, snap: st === 'slam' ? 40 : 8 };
  if (st === 'clawW') { const k = EASE.outQuad(u(BT.clawW)); return { ...T0, R: [lerp(.4, -.45, k), lerp(1, 1.25, k), lerp(.95, 2.1, k)], L: [.6, -.85, 1.1], tw: .9 * k, lean: .2, jaw: .4, walk: 0 }; }
  if (st === 'claw') return { ...T0, R: [1.3, -.5, 1.0], L: [.4, -.95, 1.2], tw: -.85, lean: .5, jaw: .7, walk: 0, snap: 40 };
  if (st === 'claw2W') { const k = EASE.outQuad(u(BT.claw2W)); return { ...T0, R: [1.1, -.4, 1.1], L: [lerp(.5, -.4, k), lerp(-.9, -1.25, k), lerp(1.2, 2.1, k)], tw: lerp(-.85, -.95, k), lean: .3, jaw: .5, walk: 0 }; }
  if (st === 'claw2' || st === 'clawR') return { ...T0, L: [1.3, .5, 1.0], R: [.5, .9, 1.1], tw: .85, lean: .5, jaw: .6, walk: 0, snap: st === 'claw2' ? 40 : 8 };
  if (st === 'breathW') { const k = EASE.outQuad(u(BT.breathW)); return { ...T0, L: [.2, -1.25, 1.5], R: [.2, 1.25, 1.5], lean: lerp(.3, -.25, k), head: -.4 * k, jaw: .3 + .3 * k, walk: 0 }; }
  if (st === 'breath' || st === 'breathR') return { ...T0, L: [.35, -1.2, 1.2], R: [.35, 1.2, 1.2], lean: .42, head: .1, jaw: st === 'breath' ? 1 : .5, walk: 0, snap: 12 };
  if (st === 'chargeW') { const k = EASE.outQuad(u(BT.chargeW)); return { ...T0, L: [-.35, -.95, .8], R: [-.35, .95, .8], lean: .5 + .35 * k, crouch: .3 * k, head: .25, jaw: .5, footF: .3, walk: 0 }; }
  if (st === 'charge' || st === 'roll') return { ...T0, L: [.1 - sw * .4, -.95, .8], R: [.1 + sw * .4, .95, .8], lean: .95, crouch: .2, head: .35, jaw: .6, walk: 1.3, snap: 12 };
  if (st === 'chargeR') return { ...T0, lean: .5, crouch: .15, jaw: .3, walk: 0 };
  if (st === 'leapW') { const k = EASE.outQuad(u(BT.leapW)); return { ...T0, L: [-.3, -1, .7], R: [-.3, 1, .7], lean: .55, crouch: .55 * k, head: -.1, jaw: .4, walk: 0 }; }
  if (st === 'leap') return { ...T0, L: [.1, -.7, 3.0], R: [.1, .7, 3.0], lean: -.05, crouch: 0, head: -.2, jaw: .9, liftL: .35, liftR: .35, walk: 0, snap: 10 };
  if (st === 'leapR') return { ...T0, L: [1.25, -.5, .25], R: [1.25, .5, .25], lean: .75, crouch: .45, jaw: .5, walk: 0, snap: 30 };
  if (st === 'eruptW' || st === 'roarW') { const k = st === 'roarW' ? 1 : EASE.outQuad(u(BT.eruptW)); return { ...T0, L: [.3, -1.45, lerp(1, 2.7, k)], R: [.3, 1.45, lerp(1, 2.7, k)], lean: lerp(.3, -.35, k), head: -.45 * k, jaw: 1, walk: 0, snap: 8 }; }
  if (st === 'erupt') return { ...T0, L: [1.2, -.55, .3], R: [1.2, .55, .3], lean: .7, crouch: .35, jaw: .8, walk: 0, snap: 30 };
  return T0;
}
function drawBrute(e) {
  const B = bossMotion(e), st = e.state, fl = e.flash > 0 && st !== 'dead', t = B.t, lit = !fl && st !== 'dead';
  const P = bossEase(e, brutePose(e, B), B.dt), F = frameOf(e, 2.0, P, 1.0), K = bodyKit(F, fl), { ball, tube } = K;
  castShadow(e.x, e.y, 0, 1.7, 1, .35);
  // 다리: 짐승 다리, 발굽 대신 검은 발톱 셋
  const lg = legs(e, F, K, P, { digi: true, hip: 1.02, hipW: .38, footW: .46, hockB: .28, hockH: .3, toeL: .36, L1: .58, L2: .5, step: .42, lift: .24,
    r1: .34, r2: .26, r3: .15, colT: BR.skinD, colK: BR.skin, colS: BR.skin, colF: BR.skinD });
  for (const q of lg) claws(K, F, add3(q.toe, [.06, 0, 0]), [1, 0, -.15], [0, 1, 0], 3, .2, .06, BR.claw, .05);
  // 꼬리 (먼저: 몸 뒤)
  tail(F, K, [-.5, 0, 1.0], P, t, { n: 7, len: 1.6, drop: .8, arch: .25, wag: .45, rate: 1.8, r0: .17, r1: .06, col: BR.skinD, tipC: BR.claw });
  // 몸통: 엉덩이·배·큰 가슴통·굽은 등 혹·승모·어깨
  ball(F.Bp(-.05, 0, 1.1), .45, BR.skinD);
  ball(F.Bp(.18, 0, 1.42), .48, BR.belly);
  ball(F.Bp(.1, 0, 1.88), .66, BR.skin);
  for (const sd of [-1, 1]) ball(F.Bp(.42, sd * .3, 1.94), .36, BR.skin);
  ball(F.Bp(-.34, 0, 2.22), .6, BR.skinD);
  for (const sd of [-1, 1]) { ball(F.Bp(-.06, sd * .48, 2.36), .34, BR.skin); ball(F.Bp(-.02, sd * .88, 2.16), .4, BR.skinL); }
  if (lit) { partMarks(F.Bp(.1, 0, 1.88), .66 * F.S, 11, { cracks: 7, glow: BR.crack, crackC: [70, 10, 12], rate: 2.4, wig: 1.1, len: .7 }); partMarks(F.Bp(.18, 0, 1.42), .48 * F.S, 4, { cracks: 3, glow: BR.crack, crackC: [70, 10, 12], rate: 2.4, wig: 1.2, len: .6 }); }
  // 허리: 쇠 띠 + 가죽 앞뒤 가리개
  for (let n = 0; n < 12; n++) { const a = n / 12 * TAU; ball(F.Bp(.06 + Math.cos(a) * .48, Math.sin(a) * .5, 1.18), .1, n & 1 ? BR.iron : BR.iron2, 'plate'); }
  tube(F.Bp(.5, 0, 1.12), F.Bp(.6, 0, .58), .22, .15, BR.loin, 'leather'); tube(F.Bp(-.48, 0, 1.12), F.Bp(-.58, 0, .62), .24, .16, BR.loin, 'leather');
  // 어깨 가시·등 가시
  for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) { const b = F.Bp(-.12 + j * .14, sd * (.9 + j * .05), 2.4 - j * .05); tube(b, add3(b, F.dir(-.12, sd * .26, .5 - j * .1), F.S), .1, .005, BR.claw); }
  for (let j = 0; j < 4; j++) { const b = F.Bp(-.5 - j * .05, 0, 2.6 - j * .26); tube(b, add3(b, F.dir(-.34, 0, .2), F.S), .09 - j * .01, .005, BR.claw); }
  // 팔: 길고 굵은 팔, 쇠고랑, 검은 발톱 셋
  const A = arms(F, K, P, { shF: -.02, shW: .92, shH: 2.1, L1: .82, L2: .8, r1: .3, r2: .26, r3: .22, colU: BR.skin, colE: BR.skinL, colF: BR.skinD });
  for (const k of ['L', 'R']) { const a = A[k], fore = mix3(a.el, a.wr, .45);
    ball(F.R3(fore), .28, BR.skinD);
    for (let n = 0; n < 8; n++) { const q = n / 8 * TAU, o = add3(add3(a.wr, a.v, Math.cos(q) * .2), [0, 0, 1], Math.sin(q) * .2); ball(F.R3(add3(o, a.u, -.1)), .07, n & 1 ? BR.iron : BR.iron2, 'plate'); }
    for (let n = 1; n <= 3; n++) { const sw = Math.sin(t * 3 + n + a.sd) * .05 * n; ball(F.R3(add3(add3(a.wr, a.u, -.1), [sw, sw * .5, -.14 * n])), .055, n & 1 ? BR.iron2 : BR.iron, 'plate'); }   // 끊어진 사슬
    const hand = add3(a.wr, a.u, .14); ball(F.R3(hand), .27, BR.skin);
    claws(K, F, add3(hand, a.u, .16), a.u, a.v, 3, .36, .065, BR.claw, .12); }
  // 머리: 어깨 사이로 낮게 내민 머리 — 두꺼운 눈두덩, 노란 눈, 아래턱이 벌어지면 속이 달아올라요
  const hd = P.head || 0, jaw = clamp(P.jaw || 0, 0, 1), H = (f, s, h) => F.Bp(.72 + f + hd * .15, s, 2.5 + h - hd * .2);
  ball(F.Bp(.46, 0, 2.34), .34, BR.skinD);
  ball(H(0, 0, 0), .38, BR.skin);
  ball(H(.24, 0, -.06), .22, BR.skin);   // 주둥이
  for (const sd of [-1, 1]) ball(H(.2, sd * .13, .1), .13, BR.skinD);   // 눈두덩
  ball(H(.2, 0, -.24 - jaw * .13), .24, BR.skinD);   // 아래턱
  if (jaw > .2) ball(H(.3, 0, -.12 - jaw * .05), .09 + .06 * jaw, lit ? BR.maw : BR.skinD, lit ? 'glow' : 'solid');
  for (const sd of [-1, 1]) { for (const s of [.07, .16]) { const b = H(.38, sd * s, -.1); tube(b, add3(b, [0, 0, -1], (.14 - s * .3) * F.S), .035, .004, BR.tooth); }
    const b = H(.36, sd * .19, -.3 - jaw * .13); tube(b, add3(b, F.dir(.04, sd * .03, 1), .2 * F.S), .045, .006, BR.tooth); }   // 엄니
  if (lit) for (const sd of [-1, 1]) { const c = H(.33, sd * .13, .07); sphere(c[0], c[1], c[2], .065 * F.S, BR.eye, 'glow'); glowDot(add3(c, F.dir(.02, 0, 0), F.S), rgb(255, 255, 220)); }
  // 뿔: 머리 옆에서 뒤로 돌았다 앞으로 치솟는 큰 뿔 (상아 → 검은 끝)
  for (const sd of [-1, 1]) { const pts = [[-.02, .28, .2], [-.16, .6, .42], [-.14, .84, .8], [.04, .82, 1.16], [.26, .64, 1.4], [.42, .5, 1.5]].map(q => H(q[0], sd * q[1], q[2])), rr = [.17, .15, .12, .09, .055, .02, .005];
    for (let i = 0; i < 5; i++) tube(pts[i], pts[i + 1], rr[i], rr[i + 1], i < 2 ? BR.horn : i < 4 ? BR.horn2 : BR.horn3, 'gloss'); }
  // 입김·숨결 불씨: 아가리가 열려 있으면 입가에 불이 일렁여요
  if (lit && jaw > .45) flameAt(H(.42, 0, -.12), .8, HELL, e.uid * 100 | 0, 8);
  e.labelZ = 4 * F.S;
}

/* ======================================================================
   외눈 포병 볼그: 푸른 잿빛 판금을 껴입은 땅딸막한 외눈 거인. 놋쇠 테 안의 커다란 초록 눈, 노란 이가 솟은 주걱턱,
   두 손으로 허리에 받친 여섯 총열 회전포(탄띠가 등짐 탄통으로), 등엔 박격포 통과 연기 굴뚝
   ====================================================================== */
const GU = { arm: [84, 98, 124], armD: [52, 60, 82], armL: [150, 166, 194], skin: [118, 126, 100], skinD: [86, 92, 72], eye: [150, 255, 110], eyeW: [232, 238, 214], teeth: [238, 214, 120],
  brass: [200, 152, 72], brassD: [132, 92, 40], gun: [56, 56, 64], gunD: [32, 32, 38], hot: [255, 120, 60], belt: [176, 132, 60], leather: [76, 56, 40] };
const GT = { spinW: 1.0, fire: 2.4, cool: .9, mortarW: 1.0, mortar: .9, laserW: 1.5, laser: .4, laserR: .6, stompW: .6, stomp: .3, blastW: .55, blast: .25, blastR: .5, barrageW: 1.2, barrage: 3.2, rec: .5 };
function gunPose(e, B) {
  const st = e.state, t = B.t, u = T => clamp(1 - e.t / T, 0, 1), sw = Math.sin(e.stride || 0);
  const walk = st === 'chase' || st === 'home' ? clamp(B.mv * 1.6, 0, 1) : 0;
  const T0 = { R: [.05, .5, 1.22], L: [.75, .22, 1.42], lean: .1, crouch: .04, head: 0, tw: 0, walk, legW: .06, aim: 0, gunH: 0, snap: 9 };
  if (st === 'dead' || st === 'groggy') return { ...T0, R: [.3, .6, .5], L: [.8, .2, .55], lean: .45, crouch: .5, head: .45, aim: -.5, gunH: -.6, walk: 0, snap: 6 };
  if (st === 'spinW' || st === 'fire') { const j = st === 'fire' ? Math.sin(t * 60) * .025 : 0; return { ...T0, R: [.05 - j, .5, 1.24], L: [.78 - j, .22, 1.44], lean: .16, crouch: .14, legW: .18, head: .05, walk: 0, snap: 14 }; }
  if (st === 'cool') return { ...T0, R: [.1, .55, 1.1], L: [.7, .3, 1.22], lean: .05, crouch: .1, aim: -.25, head: -.1, walk: 0 };
  if (st === 'mortarW' || st === 'mortar') { const k = st === 'mortar' ? 1 : EASE.outQuad(u(GT.mortarW)); return { ...T0, lean: .1 + .42 * k, crouch: .18 * k, head: .2 * k, legW: .14, walk: 0, aim: -.3 * k }; }
  if (st === 'laserW' || st === 'laser' || st === 'laserR') return { ...T0, lean: -.05, head: st === 'laser' ? -.12 : .08, crouch: .08, legW: .12, R: [.05, .55, 1.1], L: [.6, .35, 1.15], aim: -.3, walk: 0, snap: 12 };
  if (st === 'stompW') { const k = EASE.outQuad(u(GT.stompW)); return { ...T0, liftR: .5 * k, lean: -.08, walk: 0 }; }
  if (st === 'stomp') return { ...T0, liftR: 0, crouch: .22, lean: .2, walk: 0, snap: 40 };
  if (st === 'blastW') { const k = EASE.outQuad(u(GT.blastW)); return { ...T0, R: [-.05, .45, lerp(1.22, 1.55, k)], L: [.72, .2, lerp(1.42, 1.7, k)], lean: .02, gunH: .3 * k, legW: .14, walk: 0 }; }
  if (st === 'blast' || st === 'blastR') return { ...T0, R: [-.2, .45, 1.6], L: [.55, .2, 1.78], lean: -.18, gunH: .4, aim: .15, legW: .14, walk: 0, snap: st === 'blast' ? 30 : 6 };
  if (st === 'barrageW' || st === 'barrage') return { ...T0, R: [-.05, .45, 1.5], L: [.6, .2, 1.85], lean: -.12, aim: .55, gunH: .2, crouch: .12, legW: .2, walk: 0, snap: 10 };
  return T0;
}
function drawGunner(e) {
  const B = bossMotion(e), st = e.state, fl = e.flash > 0 && st !== 'dead', t = B.t, lit = !fl && st !== 'dead';
  const P = bossEase(e, gunPose(e, B), B.dt), F = frameOf(e, 1.9, P, .95), K = bodyKit(F, fl), { ball, tube, C, M } = K;
  castShadow(e.x, e.y, 0, 1.5, 1, .35);
  const lg = legs(e, F, K, P, { hip: .95, hipW: .38, footW: .44, L1: .5, L2: .48, step: .3, lift: .16, r1: .32, r2: .25, r3: .25, colT: GU.armD, colK: GU.armL, mK: 'solid', colS: GU.arm, mS: 'solid', mT: 'mail' });
  for (const q of lg) { const a = q.ankle; ball(F.R3([a[0] + .12, a[1], .14]), .27, GU.armD, 'solid'); ball(F.R3([a[0] + .3, a[1], .1]), .17, GU.arm, 'solid'); }
  // 허리 판금 치마 + 배(사슬 갑옷) + 큰 가슴판
  for (let n = 0; n < 10; n++) { const a = n / 10 * TAU; if (Math.cos(a) < -.6) continue; const c = F.Bp(.04 + Math.cos(a) * .5, Math.sin(a) * .52, 1.0); obb(c, F.dir(Math.cos(a) * .04, Math.sin(a) * .04, 0).map(v => v * F.S), F.dir(-Math.sin(a) * .16, Math.cos(a) * .16, 0).map(v => v * F.S), [0, 0, .2 * F.S], C(n & 1 ? GU.arm : GU.armD), M('plate')); }
  ball(F.Bp(.1, 0, 1.25), .5, GU.armD, 'mail');
  ball(F.Bp(.08, 0, 1.68), .64, GU.arm, 'solid');
  ball(F.Bp(-.3, 0, 1.78), .52, GU.armD, 'solid');
  for (let n = 0; n < 5; n++) { const c = F.Bp(.6, (n - 2) * .2, 1.92 - Math.abs(n - 2) * .04); ball(c, .05, GU.brass, 'gloss'); }   // 가슴판 리벳
  // 등짐: 탄통 + 박격포 통(왼 어깨 뒤) + 굴뚝(오른 어깨 뒤)
  ball(F.Bp(-.78, 0, 1.75), .42, GU.gun, 'solid'); for (const sd of [-1, 1]) ball(F.Bp(-.78, sd * .4, 1.75), .3, GU.brassD, 'gloss');
  { const m0 = F.Bp(-.7, -.42, 2.0), m1 = F.Bp(-.98, -.62, 2.9 + (st === 'mortar' ? -.12 : 0)); tube(m0, m1, .2, .22, GU.gunD, 'solid'); ball(m1, .23, GU.gun, 'solid'); ball(add3(m0, [0, 0, .25 * F.S]), .22, GU.brass, 'gloss');
    if (lit && (st === 'mortarW' || st === 'mortar')) glowDot(m1, rgb(255, 200, 120)); }
  { const c0 = F.Bp(-.7, .42, 2.1), c1 = F.Bp(-.82, .5, 2.75); tube(c0, c1, .08, .08, GU.gunD, 'solid'); ball(c1, .1, GU.gun, 'solid'); }
  // 어깨 큰 견갑 (놋쇠 테)
  for (const sd of [-1, 1]) { const c = F.Bp(-.08, sd * .84, 2.0), c2 = F.Bp(.02, sd * .96, 1.84); ball(c, .37, GU.arm, 'solid'); ball(c2, .26, GU.armL, 'solid'); ball(F.Bp(-.06, sd * .86, 2.35), .09, GU.brass, 'gloss'); }
  // 머리: 어깨 사이에 박힌 둥근 외눈 머리, 투구 반구, 놋쇠 눈테, 초록 눈, 노란 이빨 주걱턱
  const hd = P.head || 0, H = (f, s, h) => F.Bp(.3 + f + hd * .1, s, 2.52 + h - hd * .1);
  ball(F.Bp(-.02, 0, 2.2), .34, GU.armD, 'solid');   // 목가리개
  ball(H(0, 0, 0), .46, GU.skin);
  ball(H(.2, 0, -.3), .32, GU.skinD);   // 주걱턱
  ball(H(-.14, 0, .18), .44, GU.armD, 'solid');   // 투구 (뒤·위)
  ball(H(-.1, 0, .38), .3, GU.arm, 'solid'); ball(H(-.06, 0, .66), .07, GU.brass, 'gloss');
  for (let n = 0; n < 12; n++) { const a = n / 12 * TAU; ball(H(.42, Math.cos(a) * .23, .04 + Math.sin(a) * .23), .06, n & 1 ? GU.brass : GU.brassD, 'gloss'); }   // 눈테
  if (lit) { const lv = st === 'laserW' ? clamp(1 - e.t / GT.laserW, 0, 1) : st === 'laser' ? 1 : 0, ec = H(.44, 0, .04);
    sphere(ec[0], ec[1], ec[2], .2 * F.S, GU.eyeW, 'gloss');
    const ic = H(.55, (e._look || 0) * .04, .04); sphere(ic[0], ic[1], ic[2], (.12 + lv * .03) * F.S, lv > .1 ? [255, 120 - lv * 60, 80] : GU.eye, 'glow');
    glowDot(add3(ic, F.dir(.04, 0, 0), F.S), rgb(20, 40, 16)); glowDot(add3(ic, F.dir(.04, 0, .03), F.S), rgb(20, 40, 16)); }
  for (let n = -2; n <= 2; n++) { const b = H(.44, n * .085, -.24); tube(b, add3(b, [0, 0, 1], (.14 - Math.abs(n) * .02) * F.S), .045, .01, GU.teeth); }
  for (const sd of [-1, 1]) { const b = H(.38, sd * .26, -.26); tube(b, add3(b, F.dir(.04, sd * .03, 1), .28 * F.S), .06, .01, GU.teeth); }   // 엄니
  // 팔 (판금 팔뚝)
  const A = arms(F, K, P, { shF: -.02, shW: .8, shH: 1.98, L1: .55, L2: .52, r1: .25, r2: .22, r3: .2, colU: GU.armD, mU: 'solid', colE: GU.armL, mE: 'solid', colF: GU.arm, mF: 'solid' });
  for (const k of ['L', 'R']) ball(F.R3(add3(A[k].wr, A[k].u, .1)), .19, GU.armD, 'solid');
  // 회전포: 오른손 손잡이에서 왼손 받침 쪽으로, 여섯 총열이 돌아요
  const gp = gunAxis(e, F, P), spin = e.spinA || 0, hot = st === 'cool' ? clamp(e.t / GT.cool, 0, 1) : st === 'fire' || st === 'barrage' ? .6 : 0;
  { const back = add3(gp.o, gp.u, -.35 * F.S), mid = add3(gp.o, gp.u, .25 * F.S);
    obb(mid, gp.u.map(v => v * .32 * F.S), gp.v.map(v => v * .2 * F.S), gp.w.map(v => v * .22 * F.S), C(GU.gun), M('plate'));
    sphere(back[0], back[1], back[2], .26 * F.S, C(GU.gunD), M('plate'));
    const drum = add3(add3(gp.o, gp.w, -.24 * F.S), gp.u, -.05 * F.S); sphere(drum[0], drum[1], drum[2], .2 * F.S, C(GU.brassD), M('gloss'));
    for (let n = 0; n < 6; n++) { const a = spin + n / 6 * TAU, off = add3(gp.v.map(v => v * Math.cos(a) * .14 * F.S), gp.w, Math.sin(a) * .14 * F.S), b0 = add3(add3(gp.o, gp.u, .45 * F.S), off), b1 = add3(add3(gp.o, gp.u, 1.75 * F.S), off);
      taper(b0, b1, .065 * F.S, .06 * F.S, C(hot > .3 ? mixC(GU.gun, GU.hot, hot) : GU.gun), M('rough')); }
    for (const d of [.9, 1.7]) { const c = add3(gp.o, gp.u, d * F.S); obb(c, gp.u.map(v => v * .04 * F.S), gp.v.map(v => v * .2 * F.S), gp.w.map(v => v * .2 * F.S), C(GU.brass), M('gloss'), true); }
    // 탄띠: 등짐 탄통 → 총
    const bs = F.Bp(-.7, .3, 1.55); for (let n = 0; n <= 9; n++) { const u = n / 9, q = mix3(bs, drum, u); q[2] -= Math.sin(u * Math.PI) * .25 * F.S; sphere(q[0], q[1], q[2], .06 * F.S, C(n & 1 ? GU.belt : GU.brassD), M('gloss')); }
    if (lit && (st === 'fire' || st === 'barrage' || st === 'blast') && (Math.floor(t * 24) & 1)) { const mz = add3(gp.o, gp.u, 1.95 * F.S); flameAt(mz, .6, HELL, 3, 7); glowDot(mz, rgb(255, 250, 200)); }
    if (lit && hot > .2 && Math.random() < .3) G.sparks.push({ x: gp.o[0] + gp.u[0] * 1.6 * F.S, y: gp.o[1] + gp.u[1] * 1.6 * F.S, z: gp.o[2] + .1, vx: 0, vy: 0, vz: 1.4, t: 0, life: .6, color: [150, 150, 160], small: true, float: true }); }
  e.labelZ = 3.4 * F.S;
}
const mixC = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// 총의 자리와 방향 (그림과 탄이 같은 곳에서 나가게): o 몸쪽 끝, u 총열 방향(위아래 aim)
function gunAxis(e, F, P) {
  const a = P.aim || 0, o = F.W3(.2, .42, 1.3 + (P.gunH || 0)), u = unit3(F.dir(Math.cos(a), 0, Math.sin(a))), v = unit3(F.dir(0, 1, 0)), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return { o, u, v, w };
}
const muzzleOf = e => fwd(e, 3.6, .8);

/* ======================================================================
   갉는 기사 그노릭: 검은 쇠 갑옷의 호리호리한 쥐 기사. 크림빛 큰 귀(분홍 속), 긴 주둥이·수염, 붉은 눈,
   분홍 불꽃이 타오르는 긴 칼, 어깨 견갑에서도 분홍 불, 진홍 겉옷, 짐승 다리·푸른 잿빛 발톱, 긴 분홍 꼬리
   ====================================================================== */
const KN = { armor: [40, 40, 54], armorL: [98, 100, 124], edge: [156, 156, 184], fur: [92, 82, 88], furD: [62, 54, 60], ear: [236, 216, 192], earIn: [228, 142, 162], nose: [224, 124, 146],
  eye: [255, 60, 64], tail: [214, 132, 144], tailD: [170, 98, 110], claw: [124, 142, 172], tabard: [124, 20, 42], tabardD: [80, 12, 28], blade: [210, 200, 224], hilt: [150, 110, 60] };
const KT = { s1W: .45, s1: .2, s2W: .32, s2: .2, s3W: .5, s3: .24, comboR: .6, dashW: .6, dash: .5, dashR: .45, waveW: .7, wave: .3, waveR: .5, tailW: .45, tail: .26, tailR: .4,
  callW: 1.0, spinW: .8, spin: 2.4, ringW: .9, rec: .45 };
function knightPose(e, B) {
  const st = e.state, t = B.t, u = T => clamp(1 - e.t / T, 0, 1), sw = Math.sin(e.stride || 0);
  const walk = st === 'chase' || st === 'home' ? clamp(B.mv * 1.3, 0, 1) : st === 'dash' ? 1.4 : 0;
  // 칼: sw 손잡이 쪽 → 칼끝 방향 (바닥 틀 f, s, h) — 기본은 오른손에 비스듬히 아래로
  const T0 = { R: [.2, .62, 1.05], L: [.35 - sw * .2 * walk, -.5, 1.0], lean: .28, crouch: .08, head: 0, tw: 0, walk, legW: .03, blade: [-.45, .62, -.3], tailS: 0, ears: 0, snap: 10 };
  if (st === 'dead' || st === 'groggy') return { ...T0, R: [.6, .35, .55], L: [.5, -.4, .6], blade: [.2, 0, -1], lean: .6, crouch: .55, head: .45, walk: 0, snap: 6 };
  if (st === 's1W') { const k = EASE.outQuad(u(KT.s1W)); return { ...T0, R: [lerp(.35, -.05, k), lerp(.55, .85, k), lerp(1, 1.75, k)], blade: [-.5, .8, .3], tw: .9 * k, lean: .25, crouch: .14, walk: 0 }; }
  if (st === 's1') return { ...T0, R: [.85, -.55, 1.15], blade: [.6, -.9, -.1], tw: -.9, lean: .55, crouch: .15, footF: .3, walk: 0, snap: 40 };
  if (st === 's2W') return { ...T0, R: [.6, -.7, 1.4], blade: [-.2, -.9, .4], tw: -1, lean: .35, walk: 0 };
  if (st === 's2') return { ...T0, R: [.85, .55, 1.1], blade: [.6, .9, -.1], tw: .9, lean: .55, footF: -.3, walk: 0, snap: 40 };
  if (st === 's3W') { const k = EASE.outQuad(u(KT.s3W)); return { ...T0, R: [lerp(.6, -.25, k), .4, 1.35], L: [.4, -.3, 1.3], blade: [1, -.05, .05], tw: .5 * k, lean: .2, crouch: .25 * k, walk: 0 }; }
  if (st === 's3' || st === 'comboR') return { ...T0, R: [1.25, .15, 1.3], L: [.2, -.6, 1.1], blade: [1, 0, -.05], tw: -.3, lean: .75, crouch: .3, footF: .5, walk: 0, snap: st === 's3' ? 40 : 8 };
  if (st === 'dashW') { const k = EASE.outQuad(u(KT.dashW)); return { ...T0, R: [-.3, .6, 1.1], L: [.5, -.5, 1.1], blade: [-.8, .3, -.2], lean: .5 + .3 * k, crouch: .4 * k, tw: .4, walk: 0 }; }
  if (st === 'dash') return { ...T0, R: [1.2, .2, 1.25], L: [-.2, -.6, 1.0], blade: [1, 0, -.05], lean: .9, crouch: .2, walk: 1.4, snap: 14 };
  if (st === 'dashR') return { ...T0, R: [.9, .3, 1.0], blade: [.8, .1, -.5], lean: .5, crouch: .25, walk: 0 };
  if (st === 'waveW') { const k = EASE.outQuad(u(KT.waveW)); return { ...T0, R: [lerp(.35, -.05, k), .28, lerp(1, 2.55, k)], L: [-.05, -.2, lerp(1, 2.45, k)], blade: [-.6, 0, .75], lean: lerp(.3, -.2, k), head: -.15, walk: 0 }; }
  if (st === 'wave' || st === 'waveR') return { ...T0, R: [1.05, .12, .55], L: [.9, -.05, .6], blade: [.8, 0, -.6], lean: .8, crouch: .35, footF: .4, walk: 0, snap: st === 'wave' ? 40 : 8 };
  if (st === 'tailW') return { ...T0, tw: -1.1, lean: .45, crouch: .2, tailS: 1.2, walk: 0 };
  if (st === 'tail' || st === 'tailR') return { ...T0, tw: 1.1, lean: .45, crouch: .2, tailS: -1.4, walk: 0, snap: 30 };
  if (st === 'callW') return { ...T0, R: [.2, .4, 2.7], blade: [0, 0, 1], lean: -.2, head: -.35, ears: 1, walk: 0 };
  if (st === 'spinW' || st === 'spin') return { ...T0, R: [.35, 1.0, 1.35], L: [.3, -1.0, 1.35], blade: [.2, 1, 0], lean: .15, crouch: .2, legW: .12, walk: st === 'spin' ? .8 : 0, snap: 12 };
  if (st === 'ringW') return { ...T0, R: [.6, .2, 2.6], L: [.5, -.1, 2.5], blade: [0, 0, 1], lean: -.1, head: -.2, walk: 0 };
  if (st === 'execW') return { ...T0, R: [.05, .22, 2.65], L: [.0, -.15, 2.6], blade: [-.25, 0, .97], lean: -.22, head: -.3, crouch: .1, ears: 1, walk: 0, snap: 8 };
  return T0;
}
function drawKnight(e) {
  const B = bossMotion(e), st = e.state, fl = e.flash > 0 && st !== 'dead', t = B.t, lit = !fl && st !== 'dead';
  const P0 = knightPose(e, B), P = bossEase(e, P0, B.dt), F = frameOf(e, 1.8, P, 1.0), K = bodyKit(F, fl), { ball, tube, C, M } = K;
  if (st === 'spin') e.yaw0 = e.yaw;
  castShadow(e.x, e.y, 0, 1.1, 1, .35);
  const lg = legs(e, F, K, P, { digi: true, hip: 1.02, hipW: .26, footW: .3, hockB: .2, hockH: .26, toeL: .3, L1: .55, L2: .48, step: .45, lift: .26,
    r1: .2, r2: .15, r3: .09, colT: KN.fur, colK: KN.armorL, mK: 'plate', colS: KN.armor, mS: 'plate', colF: KN.furD });
  for (const q of lg) claws(K, F, add3(q.toe, [.04, 0, 0]), [1, 0, -.1], [0, 1, 0], 3, .13, .035, KN.claw, .03);
  // 꼬리: 길고 가는 분홍 꼬리 (마디 띠)
  tail(F, K, [-.3, 0, 1.0], P, t, { n: 12, len: 2.4, drop: .85, arch: .2, wag: .55, rate: 2.4, r0: .09, r1: .02, col: KN.tail });
  // 몸: 허리 갑옷·진홍 겉옷 자락·가슴판·등판
  ball(F.Bp(-.02, 0, 1.06), .3, KN.armor, 'plate');
  { const sw = Math.sin(e.stride || 0) * .08 * (P.walk || 0); tube(F.Bp(.24, 0, 1.2), F.Bp(.32 + sw, 0, .52), .17, .14, KN.tabard, 'cloth'); tube(F.Bp(-.24, 0, 1.2), F.Bp(-.34 - sw, 0, .58), .17, .14, KN.tabardD, 'cloth'); }
  ball(F.Bp(.1, 0, 1.52), .36, KN.armor, 'plate'); ball(F.Bp(-.08, 0, 1.6), .34, KN.armor, 'plate');
  ball(F.Bp(.24, 0, 1.5), .2, KN.tabard, 'cloth');   // 가슴의 진홍 천
  if (lit) { const c = F.Bp(.42, 0, 1.52), q = project(c[0], c[1], c[2]); glowDot(c, rgb(255, 120, 190)); glowDot([c[0], c[1], c[2] + .06], rgb(255, 200, 230)); }
  for (const sd of [-1, 1]) { const c = F.Bp(-.02, sd * .4, 1.8); ball(c, .24, KN.armor, 'plate'); ball(F.Bp(.06, sd * .5, 1.7), .15, KN.armorL, 'plate'); const b = F.Bp(-.06, sd * .44, 1.98); tube(b, add3(b, F.dir(-.05, sd * .12, .3), F.S), .05, .004, KN.edge); }
  // 머리: 쇠 투구 + 긴 주둥이 + 큰 귀 + 붉은 눈 + 수염
  const hd = P.head || 0, H = (f, s, h) => F.Bp(.36 + f + hd * .12, s, 2.0 + h - hd * .15);
  ball(F.Bp(.22, 0, 1.86), .15, KN.fur);
  ball(H(0, 0, 0), .26, KN.fur);
  tube(H(.12, 0, -.04), H(.6, 0, -.14), .17, .05, KN.fur); ball(H(.62, 0, -.14), .055, KN.nose, 'gloss');
  for (const sd of [-1, 1]) { const b = H(.5, sd * .04, -.2); tube(b, add3(b, [0, 0, -1], .08 * F.S), .025, .005, [240, 236, 220]); }   // 앞니
  ball(H(-.04, 0, .1), .25, KN.armor, 'plate'); tube(H(.05, 0, .26), H(.3, 0, .05), .05, .03, KN.armorL, 'plate');   // 투구와 코가리개
  if (lit) for (const sd of [-1, 1]) { const c = H(.19, sd * .14, .04); sphere(c[0], c[1], c[2], .055 * F.S, KN.eye, 'glow'); glowDot(c, rgb(255, 200, 200)); }
  for (const sd of [-1, 1]) { const eu = (P.ears || 0) * .15, c = H(-.1, sd * .3, .32 + eu), n = F.dir(.35, sd * .9, 0), up = [0, 0, 1], a = unit3(n), b = unit3([a[1] * up[2] - a[2] * up[1], a[2] * up[0] - a[0] * up[2], 0]);
    obb(c, a.map(v => v * .02 * F.S), b.map(v => v * .26 * F.S), [0, 0, .27 * F.S], C(KN.ear), M('solid'), true);
    obb(add3(c, a, .03 * F.S), a.map(v => v * .01 * F.S), b.map(v => v * .17 * F.S), [0, 0, .18 * F.S], C(KN.earIn), M('solid'), true); }
  if (lit) for (const sd of [-1, 1]) for (const dz of [-.03, .02]) { const a = project(...H(.4, sd * .06, -.1 + dz)), b = project(...H(.48, sd * .32, -.06 + dz * 2.5)); zLine(a, b, rgb(200, 190, 200)); }
  // 팔 (가는 팔·쇠 팔뚝·발톱 손)
  const A = arms(F, K, P, { shF: -.02, shW: .44, shH: 1.8, L1: .48, L2: .46, r1: .13, r2: .11, r3: .1, colU: KN.fur, colE: KN.armorL, mE: 'plate', colF: KN.armor, mF: 'plate' });
  for (const k of ['L', 'R']) { const h = add3(A[k].wr, A[k].u, .08); ball(F.R3(h), .11, KN.armorL, 'plate'); if (k === 'L') claws(K, F, add3(h, A[k].u, .08), A[k].u, A[k].v, 3, .12, .03, KN.claw, .04); }
  // 칼: 오른손에서 P.blade 방향으로 1.55, 분홍 불이 칼날을 따라 타요
  const hR = F.R3(add3(A.R.wr, A.R.u, .1)), bd = unit3(F.dir(P.blade[0], P.blade[1], P.blade[2])), side = unit3([-bd[1], bd[0], 0.0001]);
  { const g0 = add3(hR, bd, -.2 * F.S); taper(g0, hR, .045 * F.S, .045 * F.S, C(KN.hilt), M('leather')); sphere(g0[0], g0[1], g0[2], .06 * F.S, C(KN.edge), M('gloss'));
    const gc = add3(hR, bd, .06 * F.S); taper(add3(gc, side, -.22 * F.S), add3(gc, side, .22 * F.S), .05 * F.S, .05 * F.S, C(KN.armorL), M('plate'));
    const L = 1.55 * F.S, tip = add3(gc, bd, L);
    obb(add3(gc, bd, L * .5), bd.map(v => v * L * .5), side.map(v => v * .07 * F.S), [0, 0, .015 * F.S], C(KN.blade), M('blade'));
    e._tip = tip; e._hilt = gc;
    if (lit) { const pts = [], ptsH = [];
      for (let n = 0; n <= 14; n++) { const q = add3(gc, bd, L * n / 14), s = project(q[0], q[1], q[2]); pts.push([s.sx | 0, (s.sy | 0) - 1]); if (n % 2 === 0) ptsH.push([s.sx | 0, (s.sy | 0) - 2]); }
      drawDots(pts, rgb(255, 120, 200)); drawDots(ptsH, rgb(255, 230, 245));
      for (let n = 1; n <= 5; n++) flameAt(add3(gc, bd, L * n / 5.4), .55 + n * .05, PINK, n * 3 + (e.uid * 50 | 0), 6); } }
  // 어깨의 분홍 불
  if (lit) for (const sd of [-1, 1]) flameAt(F.Bp(-.04, sd * .42, 2.02), .75, PINK, sd + 5, 9);
  e.labelZ = 2.7 * F.S;
}

/* ======================================================================
   잔몹
   ====================================================================== */
const IM = { skin: [176, 44, 40], skinD: [110, 22, 26], belly: [214, 110, 70], horn: [236, 220, 190], wing: [60, 16, 24], wingB: [34, 10, 16], eye: [255, 210, 80] };
function drawImp(e) {
  const st = e.state, fl = e.flash > 0 && st !== 'dead', t = G.time + (e.bob || 0), lit = !fl && st !== 'dead';
  const z = st === 'dead' ? .3 : 1.25 + Math.sin(t * 3.6) * .14, S = 1.45;
  const P = { lean: st === 'castW' ? -.25 : .15, tw: 0 }, F = frameOf({ x: e.x, y: e.y, yaw: e.yaw, jz: z }, S, P, 0), K = bodyKit(F, fl), { ball, tube } = K;
  castShadow(e.x, e.y, 0, .35, .8, .5);
  // 날개: 박쥐 날개 (뼈 셋 + 막) — 빠르게 퍼덕여요
  const fp = Math.sin(t * 16) * .7;
  for (const sd of [-1, 1]) { const root = F.L(-.08, sd * .1, .16); const tips = [0, 1, 2].map(k => F.L(-.28 - k * .06, sd * (.34 + k * .08) * Math.cos(fp * .6), .2 + (.36 - k * .2) + Math.sin(fp) * (.25 + k * .05)));
    for (const tp of tips) tube(F.R3(root), F.R3(tp), .035, .012, IM.wingB);
    for (let k = 0; k < 2; k++) for (let j = 1; j <= 4; j++) { const q = mix3(root, mix3(tips[k], tips[k + 1], .5), j / 5); ball(F.R3(q), .07 - j * .008, IM.wing, 'cloth'); } }
  // 꼬리
  tail(F, K, [-.08, 0, -.12], { tailS: 0 }, t, { n: 5, len: .55, drop: .25, arch: .1, wag: .25, rate: 4, r0: .045, r1: .02, col: IM.skinD, tipC: IM.skinD });
  ball(F.L(-.08 - .55, 0, -.38), .05, IM.skinD);
  // 다리·몸·머리
  for (const sd of [-1, 1]) { tube(F.Bp(0, sd * .08, -.12), F.Bp(.02, sd * .1, -.4), .06, .04, IM.skinD); ball(F.Bp(.05, sd * .1, -.42), .045, IM.skinD); }
  ball(F.Bp(0, 0, .02), .2, IM.skin); ball(F.Bp(.08, 0, -.02), .13, IM.belly);
  const ar = st === 'castW' ? 1 : 0;
  for (const sd of [-1, 1]) { const sh = F.L(0, sd * .17, .1), hd = ar ? [.2, sd * .12, .5] : [.14, sd * .24, -.08]; tube(F.R3(sh), F.R3(hd), .05, .035, IM.skin); }
  ball(F.Bp(.08, 0, .3), .17, IM.skin);
  for (const sd of [-1, 1]) { const b = F.Bp(.05, sd * .1, .42); tube(b, add3(b, F.dir(-.1, sd * .08, .2), S), .045, .004, IM.horn); const er = F.Bp(.02, sd * .17, .32); tube(er, add3(er, F.dir(-.08, sd * .12, .05), S), .04, .004, IM.skinD); }
  if (lit) { for (const sd of [-1, 1]) { const c = F.Bp(.22, sd * .07, .33); glowDot(c, rgb(...IM.eye)); }
    const m = F.Bp(.23, 0, .24), q = project(m[0], m[1], m[2]); drawDots([[(q.sx | 0) - 1, q.sy | 0], [q.sx | 0, (q.sy | 0) + 1], [(q.sx | 0) + 1, q.sy | 0]], rgb(255, 220, 150)); }
  if (lit && ar) { const c = F.Bp(.24, 0, .62), k = clamp(1 - e.t / .6, 0, 1); sphere(c[0], c[1], c[2], (.06 + .08 * k), [255, 140, 200], 'glow'); flameAt(c, .5 + k * .3, PINK, 2, 6); }
  e.labelZ = z + 1.1;
}
const GD = { iron: [54, 50, 60], ironD: [32, 30, 38], ironL: [112, 106, 120], skin: [120, 30, 34], glow: [255, 70, 60], pole: [60, 40, 30], blade: [176, 172, 184], horn: [30, 26, 30], cloth: [96, 18, 30] };
function guardPose(e) {
  const st = e.state, u = T => clamp(1 - e.t / T, 0, 1), sw = Math.sin(e.stride || 0), walk = st === 'chase' ? 1 : 0;
  const T0 = { R: [.3, .4, 1.15], L: [.55 - sw * .1, -.25, 1.2], lean: .12, crouch: .04, tw: 0, walk, pol: [.6, .05, .8], snap: 10 };
  if (st === 'thrustW') { const k = EASE.outQuad(u(.75)); return { ...T0, R: [lerp(.3, -.25, k), .35, 1.15], L: [lerp(.55, .1, k), -.2, 1.15], pol: [1, 0, .05], lean: .05, crouch: .15 * k }; }
  if (st === 'thrust' || st === 'thrustR') return { ...T0, R: [.55, .3, 1.15], L: [1.0, -.1, 1.18], pol: [1, 0, .02], lean: .45, crouch: .22, footF: .35, snap: st === 'thrust' ? 40 : 8 };
  if (st === 'sweepW') { const k = EASE.outQuad(u(.85)); return { ...T0, R: [.1, .6, 1.5], L: [.2, .2, 1.6], pol: [-.3, 1, .4], tw: .9 * k, lean: .1 }; }
  if (st === 'sweep' || st === 'sweepR') return { ...T0, R: [.6, -.3, 1.1], L: [.7, -.6, 1.05], pol: [.3, -1, -.1], tw: -.9, lean: .35, snap: st === 'sweep' ? 40 : 8 };
  if (st === 'dead') return { ...T0, lean: .5, crouch: .4, walk: 0 };
  return T0;
}
function drawGuard(e) {
  const B = bossMotion(e), st = e.state, fl = e.flash > 0 && st !== 'dead', lit = !fl && st !== 'dead';
  const P = bossEase(e, guardPose(e), B.dt); P.walk = st === 'chase' ? clamp(B.mv * 1.6, 0, 1) : 0;
  const F = frameOf(e, 1.12, P, .95), K = bodyKit(F, fl), { ball, tube, C, M } = K;
  castShadow(e.x, e.y, 0, .6, .9, .4);
  const lg = legs(e, F, K, P, { hip: .95, hipW: .2, footW: .24, L1: .5, L2: .47, step: .32, lift: .16, r1: .16, r2: .13, r3: .12, colT: GD.ironD, mT: 'mail', colK: GD.ironL, mK: 'solid', colS: GD.iron, mS: 'solid' });
  for (const q of lg) ball(F.R3([q.ankle[0] + .1, q.ankle[1], .1]), .14, GD.ironD, 'solid');
  ball(F.Bp(0, 0, 1.0), .24, GD.ironD, 'mail'); tube(F.Bp(.2, 0, 1.05), F.Bp(.26, 0, .55), .14, .11, GD.cloth, 'cloth');
  ball(F.Bp(.04, 0, 1.4), .34, GD.iron, 'solid'); ball(F.Bp(-.12, 0, 1.46), .3, GD.ironD, 'solid');
  if (lit) partMarks(F.Bp(.04, 0, 1.4), .34 * F.S, 3, { cracks: 3, glow: GD.glow, crackC: [40, 8, 10], rate: 3 });
  for (const sd of [-1, 1]) { ball(F.Bp(-.02, sd * .34, 1.68), .2, GD.iron, 'solid'); const b = F.Bp(-.06, sd * .38, 1.84); tube(b, add3(b, F.dir(-.04, sd * .1, .26), F.S), .05, .004, GD.horn); }
  // 머리: 뿔 투구, 눈 틈에서 붉은 빛
  const H = (f, s, h) => F.Bp(.1 + f, s, 1.95 + h);
  ball(H(0, 0, 0), .21, GD.iron, 'solid'); ball(H(.1, 0, -.08), .14, GD.ironD, 'solid');
  for (const sd of [-1, 1]) { const pts = [[-.02, .16, .1], [-.08, .3, .22], [-.04, .36, .42], [.08, .3, .55]].map(q => H(q[0], sd * q[1], q[2])); for (let i = 0; i < 3; i++) tube(pts[i], pts[i + 1], .06 - i * .015, .045 - i * .015, GD.horn, 'gloss'); }
  if (lit) for (let n = -2; n <= 2; n++) glowDot(H(.21, n * .035, .02), rgb(...GD.glow));
  const A = arms(F, K, P, { shF: -.02, shW: .36, shH: 1.62, L1: .4, L2: .38, r1: .12, r2: .1, r3: .1, colU: GD.ironD, mU: 'mail', colE: GD.ironL, mE: 'solid', colF: GD.iron, mF: 'solid' });
  // 미늘창: 두 손 사이를 지나는 긴 자루, 끝에 도끼날과 창끝
  const hR = F.R3(add3(A.R.wr, A.R.u, .06)), pd = unit3(F.dir(P.pol[0], P.pol[1], P.pol[2])), Lp = 2.2 * F.S, b0 = add3(hR, pd, -.55 * F.S), b1 = add3(hR, pd, Lp);
  taper(b0, b1, .035 * F.S, .03 * F.S, C(GD.pole), M('wood'));
  { const sd = unit3([-pd[1], pd[0], .0001]), up = [0, 0, 1], bc = add3(add3(b1, pd, -.25 * F.S), sd, .14 * F.S);
    obb(bc, pd.map(v => v * .16 * F.S), sd.map(v => v * .15 * F.S), up.map(v => v * .015 * F.S), C(GD.blade), M('blade'));
    taper(b1, add3(b1, pd, .4 * F.S), .05 * F.S, .004, C(GD.blade), M('blade')); }
  for (const k of ['L', 'R']) ball(F.R3(add3(A[k].wr, A[k].u, .06)), .1, GD.ironD, 'solid');
  e.labelZ = 2.4 * F.S;
}
const EY = { flesh: [214, 172, 168], fleshD: [160, 104, 112], vein: [170, 30, 50], iris: [160, 60, 220], irisL: [236, 160, 255], tent: [130, 60, 90], tentD: [84, 30, 60] };
function drawEye(e) {
  const st = e.state, fl = e.flash > 0 && st !== 'dead', t = G.time + (e.bob || 0), lit = !fl && st !== 'dead';
  const z = st === 'dead' ? .4 : 1.45 + Math.sin(t * 2.3) * .16, c = [e.x, e.y, z], r = .55, { C, M } = paint(fl);
  castShadow(e.x, e.y, 0, .4, .7, .5);
  const fx = Math.cos(e.yaw), fy = Math.sin(e.yaw);
  // 촉수 넷: 아래 뒤로 늘어져 흔들려요
  for (let k = 0; k < 4; k++) { const a = e.yaw + Math.PI + (k - 1.5) * .55; let q = [e.x + Math.cos(a) * .2, e.y + Math.sin(a) * .2, z - .2];
    for (let i = 1; i <= 5; i++) { const w = Math.sin(t * 3 + k * 1.7 + i * .8) * .12, nq = [q[0] + Math.cos(a) * .14 + Math.cos(a + 1.57) * w, q[1] + Math.sin(a) * .14 + Math.sin(a + 1.57) * w, q[2] - .14]; taper(q, nq, (.09 - i * .012), (.078 - i * .012), C(i & 1 ? EY.tent : EY.tentD), M('gloss')); q = nq; } }
  sphere(c[0], c[1], c[2], r, C(EY.flesh), M('gloss'));
  if (lit) partMarks(c, r, 9 + (e.uid * 30 | 0), { cracks: 4, crackC: EY.vein, wig: 1.1, len: .7 });
  // 눈동자: 앞쪽 원판 (보라), 노려보면 커져요
  const gz = st === 'gazeW' ? clamp(1 - e.t / 1, 0, 1) : 0, ic = [e.x + fx * r * .86, e.y + fy * r * .86, z + .02];
  if (lit) { obb(ic, [fx * .02, fy * .02, 0], [-fy * (.2 + gz * .05), fx * (.2 + gz * .05), 0], [0, 0, .2 + gz * .05], gz > .5 ? [255, 120, 255] : EY.iris, 'glow', true);
    obb([ic[0] + fx * .025, ic[1] + fy * .025, ic[2]], [fx * .01, fy * .01, 0], [-fy * .05, fx * .05, 0], [0, 0, .13], [16, 6, 20], 'solid', true); }
  // 눈꺼풀: 위 살 (가끔 깜빡)
  const bl = (Math.floor(t * .7 + e.uid * 9) % 5 === 0 && (t * .7 % 1) < .12) ? 1 : 0;
  sphere(e.x - fx * .05, e.y - fy * .05, z + .16 + (bl ? -.12 : 0), r * .82, C(EY.fleshD), M('gloss'));
  e.labelZ = z + .7;
}
const RT = { fur: [104, 92, 96], furD: [70, 60, 66], ear: [228, 204, 182], earIn: [222, 140, 156], cap: [86, 60, 44], tunic: [70, 52, 40], eye: [255, 50, 50], tail: [206, 130, 140], blade: [190, 190, 200] };
function drawRat(e) {
  const B = bossMotion(e), st = e.state, fl = e.flash > 0 && st !== 'dead', t = B.t, lit = !fl && st !== 'dead', sw = Math.sin(e.stride || 0);
  const u = clamp(1 - e.t / .32, 0, 1);
  const tg = st === 'biteW' ? { R: [-.05, .3, .75], L: [.2, -.25, .6], lean: .4 + .2 * u, crouch: .2 * u, snap: 12 } : st === 'bite' || st === 'biteR' ? { R: [.7, .1, .55], L: [.45, -.2, .55], lean: .9, crouch: .2, footF: .3, snap: 40 }
    : { R: [.25 + sw * .15, .3, .55], L: [.25 - sw * .15, -.3, .55], lean: .55, crouch: .05, snap: 10 };
  const P = bossEase(e, tg, B.dt); P.walk = st === 'chase' ? clamp(B.mv * 1.5, 0, 1) : 0;
  const F = frameOf(e, 1.15, P, .62), K = bodyKit(F, fl), { ball, tube, C, M } = K;
  castShadow(e.x, e.y, 0, .5, .8, .45);
  legs(e, F, K, P, { digi: true, hip: .62, hipW: .14, footW: .16, hockB: .14, hockH: .16, toeL: .2, L1: .32, L2: .28, step: .3, lift: .14, r1: .12, r2: .09, r3: .06, colT: RT.fur, colS: RT.furD, colF: RT.furD });
  tail(F, K, [-.22, 0, .6], P, t, { n: 8, len: 1.3, drop: .5, arch: .15, wag: .4, rate: 3, r0: .055, r1: .015, col: RT.tail });
  ball(F.Bp(-.04, 0, .7), .24, RT.fur); ball(F.Bp(.06, 0, .95), .24, RT.tunic, 'cloth'); ball(F.Bp(.14, 0, 1.12), .17, RT.fur);
  const H = (f, s, h) => F.Bp(.26 + f, s, 1.2 + h);
  ball(H(0, 0, 0), .17, RT.fur); tube(H(.08, 0, -.02), H(.34, 0, -.08), .11, .04, RT.fur); ball(H(.35, 0, -.08), .035, RT.earIn, 'gloss');
  ball(H(-.03, 0, .09), .15, RT.cap, 'leather');
  if (lit) for (const sd of [-1, 1]) glowDot(H(.13, sd * .09, .02), rgb(...RT.eye));
  for (const sd of [-1, 1]) { const c = H(-.05, sd * .18, .16), a = unit3(F.dir(.3, sd * .9, 0)), b = unit3([a[1], -a[0], 0]); obb(c, a.map(v => v * .015 * F.S), b.map(v => v * .13 * F.S), [0, 0, .13 * F.S], C(RT.ear), M('solid'), true); obb(add3(c, a, .02 * F.S), a.map(v => v * .01 * F.S), b.map(v => v * .08 * F.S), [0, 0, .08 * F.S], C(RT.earIn), M('solid'), true); }
  const A = arms(F, K, P, { shW: .2, shH: 1.05, L1: .26, L2: .25, r1: .07, r2: .06, r3: .05, colU: RT.fur, colF: RT.furD });
  const h = F.R3(add3(A.R.wr, A.R.u, .05)), d = unit3(add3(F.dir(A.R.u[0], A.R.u[1], A.R.u[2]), [0, 0, .3]));
  taper(h, add3(h, d, .42 * F.S), .03 * F.S, .004, C(RT.blade), M('blade'));
  e.labelZ = 1.6 * F.S;
}

/* ---------- 위험 지대 (예고 → 판정): 두 화면이 따로 셈하고 제 캐릭터만 맞아요 ---------- */
const HZC = { fire: [255, 110, 40], pink: [255, 70, 170], red: null, eye: [190, 90, 255] };
function hz(e, o) {   // 몹 하나가 만드는 위험 지대: t초 뒤에 터져요 (d가 있으면 그동안 계속)
  const h = Object.assign({ u: e.uid, lvl: e.lvl, boss: e.type === 'boss', k: 'circle', x: e.x, y: e.y, a: e.yaw, r: 1.5, t: .8, mul: 1, d: 0, tk: 0 }, o);
  if (h.T == null) h.T = h.t;
  (G.nkHz || (G.nkHz = [])).push(h); return h;
}
function inHz(h, x, y, pr, a) {
  const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy);
  if (h.k === 'circle') return d < h.r + pr && d > (h.r0 || 0) - pr;
  if (h.k === 'cone') return d < h.len + pr && d > (h.r0 || 0) && Math.abs(angDiff(Math.atan2(dy, dx), a)) < h.arc / 2 + pr / Math.max(d, .6);
  if (h.k === 'line' || h.k === 'move') { const ca = Math.cos(a), sa = Math.sin(a), f = dx * ca + dy * sa, s = -dx * sa + dy * ca; return f > -pr && f < h.len + pr && Math.abs(s) < h.w + pr; }
  return false;
}
const K_BOSS = 1.55, K_MOB = 2;   // 피해 배율 (hitDamage × mul × 이것, 보스는 BOSS_DMG·장비 배율을 hurtPlayer가 더 곱해요)
NK.K_BOSS = K_BOSS;   // nightmare.js 권장 전투력(nmEhp)이 씀
function hzHurt(h, mul, x, y, strong, push) {
  const p = G.player; if (G.over || !p || p.roll > 0 || p.iframe > 0) return false;
  const own = G.enemies.find(q => q.uid === h.u), was = G.atkE; G.atkE = own && alive(own) ? own : null;
  try { hurtPlayer(hitDamage(h.lvl) * mul * (h.boss ? K_BOSS : K_MOB), x, y, h.lvl, strong, h.boss ? 'boss' : 'normal'); } finally { G.atkE = was; }
  if (push && !(p.steadyT > 0)) { const a = Math.atan2(p.y - y, p.x - x); p.vx += Math.cos(a) * push; p.vy += Math.sin(a) * push; }
  return true;
}
function hzFire(h) {   // 터질 때: 그림·소리 + 내 캐릭터 판정
  const p = G.player, a = h.a + (h.sw ? -h.sw : 0);
  if (h.fx === 'slam') bossImpact(h.x, h.y, 1.5, { rocks: true, cracks: true, pfx: 'ground-slam', pal: h.pal ? FIRE_PAL() : undefined });
  else if (h.fx === 'land') bossImpact(h.x, h.y, 2, { rocks: true, cracks: true, pfx: 'heavy-landing' });
  else if (h.fx === 'erupt') { pfx('flame-pillar', h.x, h.y, { r: h.r * .9, light: 1 }); bossImpact(h.x, h.y, .7, { snd: 'fireball_boom', rocks: false, pfx: false }); }
  else if (h.fx === 'claw') { pfx('claw-swipe', h.x + Math.cos(h.a) * 2, h.y + Math.sin(h.a) * 2, { z: 1.2, r: 2, angle: h.a, light: .6 }); sound('og_swing', .8); }
  else if (h.fx === 'slash') { pfx('sword-slash', h.x + Math.cos(h.a) * 1.6, h.y + Math.sin(h.a) * 1.6, { z: 1.1, r: 1.8, angle: h.a, palette: PINK_PAL, light: .7 }); sound('cutlass', .8); }
  else if (h.fx === 'thrust') { pfx('thrust', h.x + Math.cos(h.a) * 2, h.y + Math.sin(h.a) * 2, { z: 1.1, r: 2, angle: h.a, palette: PINK_PAL, light: .7 }); sound('sk_stab', .8); }
  else if (h.fx === 'stomp') bossImpact(h.x, h.y, 1.2, { rocks: true, pfx: 'quake' });
  else if (h.fx === 'blast') { pfx('big-explosion', h.x + Math.cos(h.a) * 2.6, h.y + Math.sin(h.a) * 2.6, { r: 2.4, light: .9 }); sound('cannon', .9); }
  else if (h.fx === 'ring') { pfx('fire-ring', h.x, h.y, { r: h.r, palette: PINK_PAL, light: 1 }); sound('fireball_boom', .8); }
  else if (h.fx === 'beam') { sound('sk_beam', .9); }
  else if (h.fx === 'halb') { sound('sk_swing_h', .5); }
  else if (h.fx === 'bite') { sound('sp_bite', .5); }
  if (G.over || !p) return;
  if (inHz(h, p.x, p.y, .35, a)) hzHurt(h, h.mul, h.k === 'cone' || h.k === 'line' ? h.x : h.x, h.y, h.mul >= 1, h.push || 0);
}
const PINK_PAL = ['#2a0418', '#6a0a3a', '#b0186a', '#ff3aa0', '#ff8ac8', '#ffd0ea', '#ffffff'];
const FIRE_PAL = () => (typeof ELEM_PAL !== 'undefined' ? ELEM_PAL.fire : null);
function hzTick(dt) {
  const L = G.nkHz; if (!L || !L.length) return;
  const p = G.player;
  for (const h of L) {
    if (h.t > 0) { h.t -= dt; if (h.t <= 0) { if (h.d > 0) { h._on = 0; sound(h.snd || 'flame_roar', .7); } else { hzFire(h); h.dead = true; } } continue; }
    if (!(h.d > 0)) { h.dead = true; continue; }
    // 계속하는 것: 불길(부채꼴이 쓸고 지나감) · 돌진(원이 줄을 따라 달림)
    h._on += dt; const u = clamp(h._on / h.d, 0, 1);
    if (h.k === 'cone') {
      const a = h.a + (h.sw ? lerp(-h.sw, h.sw, u) : 0);
      for (let n = 0; n < 4; n++) { const d = .6 + Math.random() * h.len, b = a + (Math.random() - .5) * h.arc; G.sparks.push({ x: h.x + Math.cos(b) * d, y: h.y + Math.sin(b) * d, z: .4 + Math.random() * .8, vx: Math.cos(b) * 4, vy: Math.sin(b) * 4, vz: 1 + Math.random() * 2, t: 0, life: .35 + Math.random() * .25, color: Math.random() < .5 ? [255, 120, 40] : [255, 210, 90], small: n > 1, float: true }); }
      if ((h._fx = (h._fx || 0) - dt) <= 0) { h._fx = .28; pfx('fire-breath', h.x + Math.cos(a) * 1.4, h.y + Math.sin(a) * 1.4, { z: 1.6, r: h.len * .55, angle: a, light: 1 }); }
      if (p && !G.over && (h._hit = (h._hit || 0) - dt) <= 0 && inHz(h, p.x, p.y, .3, a)) { h._hit = .32; hzHurt(h, h.mul, h.x, h.y, false, 2); }
    } else if (h.k === 'move') {
      const d = h.len * u, cx = h.x + Math.cos(h.a) * d, cy = h.y + Math.sin(h.a) * d;
      if (p && !G.over && !h._hit && Math.hypot(p.x - cx, p.y - cy) < h.w + .45) { h._hit = 1; if (hzHurt(h, h.mul, cx, cy, true, h.push || 12)) { sound('boss_slam', .7); pfx('blunt-hit', p.x, p.y, { z: 1, r: .9, life: .3 }); } }
    }
    if (h._on >= h.d) h.dead = true;
  }
  G.nkHz = L.filter(h => !h.dead);
}
function hzDraw() {
  const L = G.nkHz; if (!L || !L.length) return;
  for (const h of L) {
    const o = HZC[h.col] ? { col: HZC[h.col] } : undefined;
    if (h.t > 0) { const k = clamp(1 - h.t / h.T, 0, 1);
      if (h.k === 'circle') warnDisc(h.x, h.y, h.r, k, o, h.r0);
      else if (h.k === 'cone') warnCone(h.x, h.y, h.a, h.arc + 2 * (h.sw || 0), h.len, k, o, h.r0);
      else warnLine(h.x, h.y, h.a, h.len, h.w, k, o);
      if (h.k === 'circle' && h.T > .6) ring(h.x, h.y, h.r * k, 28, rgb(255, 230, 200), true);
    } else if (h.k === 'cone' && h.d > 0) { const u = clamp(h._on / h.d, 0, 1); warnCone(h.x, h.y, h.a + (h.sw ? lerp(-h.sw, h.sw, u) : 0), h.arc, h.len, 1, { col: [255, 150, 40], al: .6 }); }
  }
}

/* ---------- 움직임 공통 ---------- */
function stepTo(e, a, v) {
  const r = (e.r || .5) * .7;
  for (const da of [0, .5, -.5, 1.1, -1.1]) { const nx = e.x + Math.cos(a + da) * v, ny = e.y + Math.sin(a + da) * v; if (canStand(nx, ny, r)) { e.x = nx; e.y = ny; e.stride = (e.stride || 0) + v * (e.type === 'boss' ? 2.2 : 4); return true; } }
  return false;
}
const fwd = (e, f, s = 0, a = e.yaw) => [e.x + Math.cos(a) * f - Math.sin(a) * s, e.y + Math.sin(a) * f + Math.cos(a) * s];
function freeLen(x, y, a, max, r = .6) { let d = 0; while (d < max) { const nd = d + .3; if (!canStand(x + Math.cos(a) * nd, y + Math.sin(a) * nd, r)) break; d = nd; } return d; }
function faceTo(e, want, rate, dt) { e.yaw += clamp(angDiff(want, e.yaw), -rate * dt, rate * dt); }
const cdDown = (e, dt, ks) => { for (const k of ks) if (e[k] > 0) e[k] -= dt; };
function sayN(e, what, v = .5) { if (G.time - (e._sayT || -9) < .5) return; e._sayT = G.time; const p = G.player, d = p ? Math.hypot(p.x - e.x, p.y - e.y) : 0; if (d < 22) sound(what, v * clamp(1.3 - d / 16, .3, 1)); }
// 제 방을 벗어난 사람은 오래 쫓지 않아요: 방에서 4칸 넘게 8초 넘게 벗어나면 집으로 돌아가 다 나아요
function leash(e, dt, p) {
  if (e.state === 'home') {
    const a = Math.atan2(e.hy - e.y, e.hx - e.x), d = Math.hypot(e.hx - e.x, e.hy - e.y);
    if (d > .4) { e.yaw = a; stepTo(e, a, Math.min(d, 5 * dt)); return true; }
    e.hp = e.maxHp; e.state = 'chase'; e.awake = false; e.leashT = 0; e.doomN = 0; e.doom = null; e.raged = false; e.calls = 0; G.nkHz = (G.nkHz || []).filter(h => h.u !== e.uid);
    return true;
  }
  const R = e.room && NK.roomById(e.room); if (!R || !p) return false;
  const out = NK.boxD(p.x, p.y, R) > 4;   // 문간·통로(4칸)까지는 제 방으로 쳐요: 밀려나도 바로 돌아가지 않게
  e.leashT = out ? (e.leashT || 0) + dt : 0;
  if (e.leashT > 8 && e.state === 'chase') { e.state = 'home'; e.leashT = 0; setStatus(`${NAMES[e.dn] || '보스'}이(가) 제 자리로 돌아가요`, 2); return true; }
  return false;
}

/* ---------- 우그라스 ---------- */
function aiBrute(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx), st = e.state, rg = e.hp / e.maxHp < .5;
  cdDown(e, dt, ['breathCd', 'chargeCd', 'leapCd', 'eruptCd']);
  if (leash(e, dt, p)) return;
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .5; } return; }
  if (Math.random() < dt * 3) { const q = fwd(e, -.6, (Math.random() - .5) * 2); G.sparks.push({ x: q[0], y: q[1], z: 3 + Math.random() * 2, vx: 0, vy: 0, vz: 1 + Math.random(), t: 0, life: .8, color: [255, 140, 50], small: true, float: true }); }
  if (st === 'chase') {
    e.cd -= dt;
    if (rg && !e.raged) { e.raged = true; bossRage(e); e.eruptCd = 0; }
    if (dist > 2.6) { const v = (rg ? 2.9 : 2.4) * spd * dt; stepTo(e, want, v);
      const s = Math.sin(e.stride || 0), was = e._ff; e._ff = s > 0; if (was != null && was !== e._ff) { sayN(e, 'og_step', .5); if (dist < 10) fsQuake('v', 1, .15, 16); } }
    faceTo(e, want, 2.6, dt);
    if (e.cd > 0 || G.over) return;
    const m = (e.moves = (e.moves || 0) + 1);
    if (rg && !(e.eruptCd > 0)) { e.state = 'eruptW'; e.t = BT.eruptW; e.eruptCd = 16; bossVoice(e, 'roar', 1.1); setStatus('우그라스가 포효해요 — 바닥 틈에서 지옥불이 솟아요!', 2); return; }
    if (dist > 9 && !(e.leapCd > 0)) { const a = want, d = Math.min(dist, 14); e.tx = e.x + Math.cos(a) * d; e.ty = e.y + Math.sin(a) * d; if (!canStand(e.tx, e.ty, 1.2)) { e.tx = p.x; e.ty = p.y; }
      e.state = 'leapW'; e.t = BT.leapW; e.leapCd = 9; bossVoice(e, 'grunt'); hz(e, { k: 'circle', x: e.tx, y: e.ty, r: 3.2, t: BT.leapW + BT.leap, mul: 1.8, fx: 'land', push: 12 }); return; }
    if (dist > 5.5 && !(e.chargeCd > 0)) { e.ca = want; e.state = 'chargeW'; e.t = BT.chargeW; e.chargeCd = 8; e.cl = freeLen(e.x, e.y, e.ca, 15, 1.1); bossVoice(e, 'roar', .8);
      hz(e, { k: 'move', a: e.ca, len: e.cl, w: 1.25, t: BT.chargeW, d: e.cl / 15, mul: 1.6, push: 14 }); return; }
    if (dist < 9 && dist > 3 && !(e.breathCd > 0) && m % 3 === 0) { e.state = 'breathW'; e.t = BT.breathW; e.breathCd = 10; e.ba = want; bossVoice(e, 'grunt');
      hz(e, { k: 'cone', x: e.x + Math.cos(want) * 1.3, y: e.y + Math.sin(want) * 1.3, a: want, arc: .75, sw: .55, len: 8.5, t: BT.breathW, d: BT.breath, mul: .45, col: 'fire', snd: 'flame_roar' }); return; }
    if (dist < 4.4) {
      if (m % 2) { e.state = 'slamW'; e.t = BT.slamW; bossVoice(e, 'grunt'); const q = fwd(e, 2.5); hz(e, { k: 'circle', x: q[0], y: q[1], r: 2.6, t: BT.slamW + .1, mul: 1.7, fx: 'slam', push: 10 }); }
      else { e.state = 'clawW'; e.t = BT.clawW; hz(e, { k: 'cone', a: e.yaw, arc: 2.3, len: 4.3, t: BT.clawW + .08, mul: 1.1, fx: 'claw', push: 6 }); }
      return;
    }
    e.cd = .2;
  }
  else if (st === 'slamW') { if (e.t <= 0) { e.state = 'slam'; e.t = BT.slam; } }
  else if (st === 'slam') { if (e.t <= 0) { e.state = 'slamR'; e.t = BT.slamR; } }
  else if (st === 'clawW') { if (e.t <= 0) { e.state = 'claw'; e.t = BT.claw; } }
  else if (st === 'claw') { if (e.t <= 0) { e.state = 'claw2W'; e.t = BT.claw2W; faceTo(e, want, 30, 1 / 30); hz(e, { k: 'cone', a: e.yaw, arc: 2.3, len: 4.3, t: BT.claw2W + .08, mul: 1.2, fx: 'claw', push: 8 }); } }
  else if (st === 'claw2W') { if (e.t <= 0) { e.state = 'claw2'; e.t = BT.claw2; } }
  else if (st === 'claw2') { if (e.t <= 0) { e.state = 'clawR'; e.t = BT.clawR; } }
  else if (st === 'breathW') { e.yaw = e.ba; if (e.t <= 0) { e.state = 'breath'; e.t = BT.breath; } }
  else if (st === 'breath') { const u = 1 - e.t / BT.breath; e.yaw = e.ba + lerp(-.55, .55, clamp(u, 0, 1)); if (e.t <= 0) { e.state = 'breathR'; e.t = BT.breathR; } }
  else if (st === 'chargeW') { e.yaw = e.ca; if (e.t <= 0) { e.state = 'charge'; e.t = e.cl / 15 + .02; e.cgo = 0; sound('sk_whoosh', 1); dustRing(e.x, e.y, 8, 1); } }
  else if (st === 'charge') {
    e.yaw = e.ca; const v = Math.min(15 * dt, e.cl - (e.cgo || 0)); if (v > 0) { e.x += Math.cos(e.ca) * v; e.y += Math.sin(e.ca) * v; e.cgo = (e.cgo || 0) + v; e.stride = (e.stride || 0) + v * 1.6; }
    if (Math.random() < dt * 30) G.sparks.push({ x: e.x, y: e.y, z: .1, vx: -Math.cos(e.ca) * 3, vy: -Math.sin(e.ca) * 3, vz: 1, t: 0, life: .35, color: [255, 120, 50], small: true });
    if (e.t <= 0) { if (e.cl < 14.5) { e.state = 'stun'; e.t = BT.stun; bossImpact(e.x + Math.cos(e.ca) * 1.6, e.y + Math.sin(e.ca) * 1.6, 1.6, { snd: 'boss_slam_big', rocks: true, pfx: 'heavy-landing' }); setStatus('우그라스가 벽에 부딪혀 비틀거려요 — 지금!', 1.6); e.vulnT = Math.max(e.vulnT || 0, BT.stun); e.vulnK = Math.max(e.vulnK || 0, .25); }
      else { e.state = 'chargeR'; e.t = BT.chargeR; } }
  }
  else if (st === 'stun') { if (Math.random() < dt * 5) G.fx.push({ type: 'star', x: e.x, y: e.y, z: 6.2, t0: G.time }); if (e.t <= 0) { e.state = 'chase'; e.cd = .4; } }
  else if (st === 'chargeR') { if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
  else if (st === 'leapW') { faceTo(e, Math.atan2(e.ty - e.y, e.tx - e.x), 8, dt); if (e.t <= 0) { e.state = 'leap'; e.t = BT.leap; e.lx = e.x; e.ly = e.y; sound('leap_up', .9); } }
  else if (st === 'leap') { const u = clamp(1 - e.t / BT.leap, 0, 1); e.x = lerp(e.lx, e.tx, u); e.y = lerp(e.ly, e.ty, u); e.jz = Math.sin(u * Math.PI) * 3.4;
    if (e.t <= 0) { e.jz = 0; e.state = 'leapR'; e.t = BT.leapR; } }
  else if (st === 'leapR' || st === 'slamR' || st === 'clawR' || st === 'breathR') { e.jz = 0; if (e.t <= 0) { e.state = 'chase'; e.cd = rg ? .35 : .6; } }
  else if (st === 'eruptW') { if ((e.beat = (e.beat || 0) - dt) <= 0) { e.beat = .4; fsQuake('v', 2, .2, 12); }
    if (e.t <= 0) { e.state = 'erupt'; e.t = BT.erupt; bossImpact(e.x, e.y, 1.4, { snd: 'boss_slam_big', pfx: 'ground-slam' });
      const R = NK.roomById(e.room) || { x: e.x, y: e.y, hx: 8, hy: 8 };
      const spots = [[p.x, p.y]]; for (let k = 0; k < 7; k++) spots.push([R.x + (Math.random() - .5) * R.hx * 1.7, R.y + (Math.random() - .5) * R.hy * 1.7]);
      for (let k = 0; k < 4; k++) { const a = Math.random() * TAU, d = 2 + Math.random() * 3; spots.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d]); }
      spots.forEach((q, i) => hz(e, { k: 'circle', x: q[0], y: q[1], r: 1.75, t: 1 + i * .12, mul: 1.3, fx: 'erupt', col: 'fire' })); } }
  else if (st === 'erupt') { if (e.t <= 0) { e.state = 'chase'; e.cd = .5; } }
  else if (st === 'home') {}
  else if (e.t <= 0) { e.state = 'chase'; e.cd = .5; }
}

/* ---------- 볼그 ---------- */
function aiGunner(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx), st = e.state, rg = e.hp / e.maxHp < .5;
  cdDown(e, dt, ['fireCd', 'mortarCd', 'laserCd', 'stompCd', 'blastCd', 'barrageCd']);
  e.spinA = (e.spinA || 0) + dt * (st === 'fire' || st === 'barrage' ? 30 : st === 'spinW' ? 8 + 22 * clamp(1 - e.t / GT.spinW, 0, 1) : st === 'cool' ? 6 * clamp(e.t / GT.cool, 0, 1) : 0);
  if (leash(e, dt, p)) return;
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .5; } return; }
  if (st === 'chase') {
    e.cd -= dt;
    if (rg && !e.raged) { e.raged = true; bossRage(e); e.barrageCd = 0; }
    const v = 1.7 * spd * dt;
    if (dist > 8) stepTo(e, want, v); else if (dist < 3.2) stepTo(e, want + Math.PI, v * .6);
    if (Math.sin(e.stride || 0) > 0 !== !!e._ff) { e._ff = !e._ff; sayN(e, 'og_step', .4); }
    faceTo(e, want, 2.2, dt);
    if (e.cd > 0 || G.over) return;
    const m = (e.moves = (e.moves || 0) + 1);
    if (rg && !(e.barrageCd > 0)) { e.state = 'barrageW'; e.t = GT.barrageW; e.barrageCd = 17; bossVoice(e, 'roar', 1); setStatus('볼그가 회전포를 하늘로 들어요 — 탄막이 쏟아져요! 쇠 기둥 뒤로', 2.2); return; }
    if (dist < 3.6 && !(e.stompCd > 0)) { e.state = 'stompW'; e.t = GT.stompW; e.stompCd = 5; hz(e, { k: 'circle', r: 3.1, t: GT.stompW + .05, mul: 1.2, fx: 'stomp', push: 13 }); return; }
    if (dist < 5.5 && !(e.blastCd > 0)) { e.state = 'blastW'; e.t = GT.blastW; e.blastCd = 6; bossVoice(e, 'grunt'); sound('pistol_cock', .9);
      hz(e, { k: 'cone', a: want, arc: 1.3, len: 6.5, t: GT.blastW + .05, mul: 1.6, fx: 'blast', push: 10, r0: .8 }); e.yaw = want; return; }
    if (!(e.mortarCd > 0) && (m % 3 === 1 || dist > 9)) { e.state = 'mortarW'; e.t = GT.mortarW; e.mortarCd = 9; bossVoice(e, 'grunt'); return; }
    if (!(e.laserCd > 0) && m % 3 === 2) { e.state = 'laserW'; e.t = GT.laserW; e.laserCd = 8; e.la = want; sound('sk_beam_on', .9); return; }
    if (!(e.fireCd > 0)) { e.state = 'spinW'; e.t = GT.spinW; e.fireCd = 4; e.aim = want; sound('grind', .9); return; }
    e.cd = .25;
  }
  else if (st === 'spinW') { faceTo(e, want, 3, dt); e.aim = e.yaw; if (Math.random() < dt * 8) sound('chain_rattle', .3); if (e.t <= 0) { e.state = 'fire'; e.t = GT.fire; e.shot = 0; } }
  else if (st === 'fire') {
    e.aim += clamp(angDiff(want, e.aim), -1.05 * dt, 1.05 * dt); e.yaw = e.aim;
    if ((e.shot -= dt) <= 0) { e.shot = .075; const mz = muzzleOf(e), a = e.aim + (Math.random() - .5) * .12;
      DN.shoot({ kind: 'nkb', x: mz[0], y: mz[1], z: 1.25, dx: Math.cos(a), dy: Math.sin(a), v: 17, life: 1.05, lvl: e.lvl, mul: .15 * K_BOSS, src: 'boss' }); sayN(e, 'pistol', .35); }
    if (e.t <= 0) { e.state = 'cool'; e.t = GT.cool; sound('creak', .6); e.vulnT = Math.max(e.vulnT || 0, GT.cool); e.vulnK = Math.max(e.vulnK || 0, .2); }
  }
  else if (st === 'cool') { if (e.t <= 0) { e.state = 'chase'; e.cd = .4; } }
  else if (st === 'mortarW') { if (e.t <= 0) { e.state = 'mortar'; e.t = GT.mortar;
      const spots = [[p.x + (p.vx || 0) * .4, p.y + (p.vy || 0) * .4]]; for (let k = 0; k < 6; k++) { const a = Math.random() * TAU, d = 2.2 + Math.random() * 4; spots.push([p.x + Math.cos(a) * d, p.y + Math.sin(a) * d]); }
      const top = fwd(e, -.9, -.6); spots.forEach((q, i) => later(i * .1, () => { if (!alive(e)) return; sound('cannon', .55);
        DN.shoot({ kind: 'nkm', arc: true, x: top[0], y: top[1], sx: top[0], sy: top[1], tx: q[0], ty: q[1], life: 1.35 + i * .05, hgt: 5, lvl: e.lvl, mul: 1 * K_BOSS, src: 'boss', r: 1.8 }); })); } }
  else if (st === 'mortar') { if (e.t <= 0) { e.state = 'chase'; e.cd = .4; } }
  else if (st === 'laserW') {
    if (e.t > .38) { e.la += clamp(angDiff(want, e.la), -1.5 * dt, 1.5 * dt); e.yaw = e.la; }
    e.ll = freeLen(e.x + Math.cos(e.la) * 1.2, e.y + Math.sin(e.la) * 1.2, e.la, 18, .25) + 1.2;
    if (e.t <= 0) { e.state = 'laser'; e.t = GT.laser; hz(e, { k: 'line', a: e.la, len: e.ll, w: .6, t: .01, mul: 1.6, fx: 'beam' }); fsKick(e.la + Math.PI, 3); }
  }
  else if (st === 'laser') { if (e.t <= 0) { e.state = 'laserR'; e.t = GT.laserR; } }
  else if (st === 'stompW') { if (e.t <= 0) { e.state = 'stomp'; e.t = GT.stomp; } }
  else if (st === 'blastW') { if (e.t <= 0) { e.state = 'blast'; e.t = GT.blast; fsKick(e.yaw + Math.PI, 4); } }
  else if (st === 'barrageW') { faceTo(e, want, 2, dt); if (e.t <= 0) { e.state = 'barrage'; e.t = GT.barrage; e.ba = e.yaw; e.shot = 0; } }
  else if (st === 'barrage') {
    const half = e.t > GT.barrage / 2 ? 1 : -1;
    if ((e.shot -= dt) <= 0) { e.shot = .16; e.ba += .21 * half; sayN(e, 'pistol', .4);
      for (let k = 0; k < 6; k++) { const a = e.ba + k / 6 * TAU; DN.shoot({ kind: 'nkb', x: e.x + Math.cos(a) * 1.4, y: e.y + Math.sin(a) * 1.4, z: 1.8, dx: Math.cos(a), dy: Math.sin(a), v: 8.5, life: 2.3, lvl: e.lvl, mul: .3 * K_BOSS, src: 'boss', big: true }); } }
    e.yaw += dt * 2.6 * half;
    if (e.t <= 0) { e.state = 'cool'; e.t = GT.cool + .4; e.vulnT = Math.max(e.vulnT || 0, 1.2); e.vulnK = Math.max(e.vulnK || 0, .25); }
  }
  else if (st === 'stomp' || st === 'blast' || st === 'blastR' || st === 'laserR') { if (e.t <= 0) { if (st === 'blast') { e.state = 'blastR'; e.t = GT.blastR; } else { e.state = 'chase'; e.cd = rg ? .3 : .55; } } }
  else if (st === 'home') {}
  else if (e.t <= 0) { e.state = 'chase'; e.cd = .5; }
}

/* ---------- 그노릭 ---------- */
function aiKnight(e, dt, dx, dy, dist, spd) {
  const p = G.player, want = Math.atan2(dy, dx), st = e.state, rg = e.hp / e.maxHp < .5;
  cdDown(e, dt, ['dashCd', 'waveCd', 'tailCd', 'spinCd']);
  if (leash(e, dt, p)) return;
  if (st === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; e.cd = .4; } return; }
  if (st === 'chase') {
    e.cd -= dt;
    if (rg && !e.raged) { e.raged = true; bossRage(e); e.spinCd = 0; }
    const hpF = e.hp / e.maxHp, cn = e.calls || 0;
    if ((cn === 0 && hpF < .75) || (cn === 1 && hpF < .35)) { e.calls = cn + 1; e.state = 'callW'; e.t = KT.callW; bossVoice(e, 'roar', 1); setStatus('그노릭이 칼을 치켜들고 찍찍 — 성 시궁쥐 떼가 몰려와요!', 2.2); return; }
    if (dist > 2.4) { stepTo(e, want, (rg ? 3.8 : 3.3) * spd * dt); if (Math.sin(e.stride || 0) > 0 !== !!e._ff) { e._ff = !e._ff; sayN(e, 'metal_step', .3); } }
    faceTo(e, want, 4, dt);
    if (e.cd > 0 || G.over) return;
    const m = (e.moves = (e.moves || 0) + 1), back = Math.abs(angDiff(want, e.yaw)) > 2.1;
    if (rg && !(e.spinCd > 0)) { e.state = 'spinW'; e.t = KT.spinW; e.spinCd = 15; bossVoice(e, 'roar', .9); return; }
    if (back && dist < 3.8 && !(e.tailCd > 0)) { e.state = 'tailW'; e.t = KT.tailW; e.tailCd = 4; hz(e, { k: 'cone', a: e.yaw + Math.PI, arc: 2.3, len: 3.8, t: KT.tailW + .05, mul: .9, push: 9, fx: 'halb' }); return; }
    if (dist > 4.5 && dist < 12 && !(e.dashCd > 0)) { e.ca = want; e.state = 'dashW'; e.t = KT.dashW; e.dashCd = 6; e.cl = freeLen(e.x, e.y, e.ca, 11, .8); sound('katana_draw', .7);
      hz(e, { k: 'move', a: e.ca, len: e.cl, w: 1, t: KT.dashW, d: e.cl / 20, mul: 1.4, push: 10, col: 'pink' }); return; }
    if (dist > 4 && !(e.waveCd > 0) && m % 2) { e.state = 'waveW'; e.t = KT.waveW; e.waveCd = 7; e.wa = want; bossVoice(e, 'grunt'); return; }
    if (dist < 4) { e.state = 's1W'; e.t = KT.s1W; hz(e, { k: 'cone', a: e.yaw, arc: 2.1, len: 3.9, t: KT.s1W + .05, mul: .9, fx: 'slash', col: 'pink', push: 5 }); return; }
    e.cd = .15;
  }
  else if (st === 's1W') { if (e.t <= 0) { e.state = 's1'; e.t = KT.s1; stepTo(e, e.yaw, .6); } }
  else if (st === 's1') { if (e.t <= 0) { faceTo(e, want, 30, 1 / 30); e.state = 's2W'; e.t = KT.s2W; hz(e, { k: 'cone', a: e.yaw, arc: 2.1, len: 3.9, t: KT.s2W + .05, mul: .9, fx: 'slash', col: 'pink', push: 5 }); } }
  else if (st === 's2W') { if (e.t <= 0) { e.state = 's2'; e.t = KT.s2; stepTo(e, e.yaw, .5); } }
  else if (st === 's2') { if (e.t <= 0) { faceTo(e, want, 30, 1 / 30); e.state = 's3W'; e.t = KT.s3W; hz(e, { k: 'line', a: e.yaw, len: 5.4, w: .85, t: KT.s3W + .05, mul: 1.5, fx: 'thrust', col: 'pink', push: 12 }); } }
  else if (st === 's3W') { if (e.t <= 0) { e.state = 's3'; e.t = KT.s3; stepTo(e, e.yaw, 1.1); } }
  else if (st === 's3') { if (e.t <= 0) { e.state = 'comboR'; e.t = KT.comboR; } }
  else if (st === 'dashW') { e.yaw = e.ca; if (e.t <= 0) { e.state = 'dash'; e.t = e.cl / 20 + .02; e.cgo = 0; sound('sk_whoosh', 1); } }
  else if (st === 'dash') { e.yaw = e.ca; const v = Math.min(20 * dt, e.cl - (e.cgo || 0)); if (v > 0) { e.x += Math.cos(e.ca) * v; e.y += Math.sin(e.ca) * v; e.cgo = (e.cgo || 0) + v; e.stride = (e.stride || 0) + v * 2; }
    if (Math.random() < dt * 40) G.sparks.push({ x: e.x, y: e.y, z: .8 + Math.random(), vx: 0, vy: 0, vz: .5, t: 0, life: .4, color: [255, 120, 200], small: true, float: true });
    if (e.t <= 0) { e.state = 'dashR'; e.t = KT.dashR; } }
  else if (st === 'waveW') { e.yaw = e.wa; if (e.t <= 0) { e.state = 'wave'; e.t = KT.wave; sound('flame_roar', .7); bossImpact(fwd(e, 1.6)[0], fwd(e, 1.6)[1], .6, { snd: 'sword_plant', rocks: false, pfx: false });
      for (const s of [-1.1, 0, 1.1]) { const q = fwd(e, 1.4, s); DN.shoot({ kind: 'nkw', x: q[0], y: q[1], z: .5, dx: Math.cos(e.wa), dy: Math.sin(e.wa), v: 10.5, life: 1.5, lvl: e.lvl, mul: 1.1 * K_BOSS, src: 'boss', big: true }); } } }
  else if (st === 'tailW') { if (e.t <= 0) { e.state = 'tail'; e.t = KT.tail; sound('swish', .8); } }
  else if (st === 'tail') { if (e.t <= 0) { e.state = 'tailR'; e.t = KT.tailR; } }
  else if (st === 'callW') { if (e.t <= 0) { e.state = 'chase'; e.cd = .5; const R = NK.roomById(e.room);
      for (let k = 0; k < 4; k++) later(k * .15, () => { if (!alive(e) || !R) return; for (let n = 0; n < 12; n++) { const a = Math.random() * TAU, d = 3 + Math.random() * 3, x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d; if (!canStand(x, y, .6)) continue;
        const m = spawnFoe('nkRat', x, y, e.lvl - 1, NK_HP.nkRat); if (m) { m.awake = true; m.cd = .5; m.room = e.room; m.summoned = true; pfx('dark-explosion', x, y, { r: .7, life: .5, palette: PINK_PAL }); sound('gob_squeak', .5); } break; } }); } }
  else if (st === 'spinW') { if (e.t <= 0) { e.state = 'spin'; e.t = KT.spin; e.tick = 0; sound('sk_whirl', .9); } }
  else if (st === 'spin') {
    e.yaw += dt * 14; stepTo(e, want, 2.2 * spd * dt);
    if ((e.tick -= dt) <= 0) { e.tick = .35; hz(e, { k: 'circle', r: 2.5, t: .01, mul: .5, col: 'pink' }); sayN(e, 'sk_swing', .5); }
    if (Math.random() < dt * 30) { const a = Math.random() * TAU; G.sparks.push({ x: e.x + Math.cos(a) * 2.2, y: e.y + Math.sin(a) * 2.2, z: 1, vx: -Math.sin(a) * 4, vy: Math.cos(a) * 4, vz: .5, t: 0, life: .3, color: [255, 120, 200], small: true }); }
    if (e.t <= 0) { e.state = 'ringW'; e.t = KT.ringW; hz(e, { k: 'circle', r0: 2.3, r: 5.6, t: KT.ringW + .05, mul: 1.5, fx: 'ring', col: 'pink', push: 9 }); }
  }
  else if (st === 'comboR' || st === 'dashR' || st === 'tailR' || st === 'waveR' || st === 'wave' || st === 'ringW') { if (e.t <= 0) { if (st === 'wave') { e.state = 'waveR'; e.t = KT.waveR; } else { e.state = 'chase'; e.cd = rg ? .25 : .45; } } }
  else if (st === 'home') {}
  else if (e.t <= 0) { e.state = 'chase'; e.cd = .5; }
}

/* ---------- 잔몹 ---------- */
function aiImp(e, dt, dx, dy, dist, spd) {
  const want = Math.atan2(dy, dx), st = e.state;
  if (st === 'chase') {
    e.cd -= dt; e.side = e.side || (Math.random() < .5 ? 1 : -1); if (Math.random() < dt * .4) e.side = -e.side;
    const v = 3 * spd * dt, a = dist > 7 ? want : dist < 4.5 ? want + Math.PI : want + e.side * 1.4;
    stepTo(e, a, v); faceTo(e, want, 6, dt);
    if (Math.random() < dt * .25) sayN(e, 'gd_cackle', .25);
    if (e.cd <= 0 && dist < 11 && !G.over) { e.state = 'castW'; e.t = .6; }
  } else if (st === 'castW') { faceTo(e, want, 8, dt); if (e.t <= 0) { const a = want + (Math.random() - .5) * .1; DN.shoot({ kind: 'nkf', x: e.x + Math.cos(a) * .4, y: e.y + Math.sin(a) * .4, z: 1.5, dx: Math.cos(a), dy: Math.sin(a), v: 8.5, life: 1.7, lvl: e.lvl, mul: .9 * K_MOB });
      sayN(e, 'sk_fire', .35); e.state = 'chase'; e.cd = 2.2 + Math.random(); } }
  else if (e.t <= 0) e.state = 'chase';
}
function aiGuard(e, dt, dx, dy, dist, spd) {
  const want = Math.atan2(dy, dx), st = e.state;
  if (st === 'chase') {
    e.cd -= dt;
    if (dist > 2.2) stepTo(e, want, 1.9 * spd * dt);
    if (Math.sin(e.stride || 0) > 0 !== !!e._ff) { e._ff = !e._ff; sayN(e, 'metal_step', .25); }
    faceTo(e, want, 3.5, dt);
    if (e.cd <= 0 && dist < 3.4 && !G.over) {
      if (Math.random() < .55) { e.state = 'thrustW'; e.t = .75; hz(e, { k: 'line', a: want, len: 4, w: .5, t: .8, mul: 1.3, fx: 'halb', push: 6 }); e.yaw = want; }
      else { e.state = 'sweepW'; e.t = .85; hz(e, { k: 'cone', a: want, arc: 2.6, len: 3.3, t: .9, mul: 1.1, fx: 'halb', push: 6 }); e.yaw = want; }
    }
  } else if (st === 'thrustW') { if (e.t <= 0) { e.state = 'thrust'; e.t = .25; } }
  else if (st === 'sweepW') { if (e.t <= 0) { e.state = 'sweep'; e.t = .25; } }
  else if (st === 'thrust' || st === 'sweep') { if (e.t <= 0) { e.state = st + 'R'; e.t = .6; } }
  else if (e.t <= 0) { e.state = 'chase'; e.cd = 1 + Math.random() * .6; }
}
function aiEye(e, dt, dx, dy, dist, spd) {
  const want = Math.atan2(dy, dx), st = e.state;
  if (st === 'chase') {
    e.cd -= dt; e.side = e.side || 1; if (Math.random() < dt * .3) e.side = -e.side;
    const a = dist > 8 ? want : dist < 5 ? want + Math.PI : want + e.side * 1.5;
    stepTo(e, a, 1.5 * spd * dt); faceTo(e, want, 3, dt);
    if (e.cd <= 0 && dist < 11 && !G.over) { e.state = 'gazeW'; e.t = 1; sayN(e, 'sk_dark', .35); }
  } else if (st === 'gazeW') { faceTo(e, want, 4, dt); if (e.t <= 0) {
      for (const s of [-.28, 0, .28]) { const a = e.yaw + s; DN.shoot({ kind: 'nke', x: e.x + Math.cos(a) * .5, y: e.y + Math.sin(a) * .5, z: 1.3, dx: Math.cos(a), dy: Math.sin(a), v: 7.5, life: 1.9, lvl: e.lvl, mul: .7 * K_MOB }); }
      sayN(e, 'sk_zap', .4); e.state = 'chase'; e.cd = 2.6 + Math.random(); } }
  else if (e.t <= 0) e.state = 'chase';
}
function aiRat(e, dt, dx, dy, dist, spd) {
  const want = Math.atan2(dy, dx), st = e.state;
  if (st === 'chase') {
    e.cd -= dt;
    if (dist > 1.2) stepTo(e, want + Math.sin(G.time * 3 + e.uid * 20) * .3, 3.7 * spd * dt);
    faceTo(e, want, 7, dt);
    if (Math.random() < dt * .3) sayN(e, 'gob_squeak', .2);
    if (e.cd <= 0 && dist < 1.8 && !G.over) { e.state = 'biteW'; e.t = .32; hz(e, { k: 'cone', a: want, arc: 1.7, len: 1.9, t: .34, mul: .6, fx: 'bite', push: 2 }); e.yaw = want; }
  } else if (st === 'biteW') { if (e.t <= 0) { e.state = 'bite'; e.t = .2; stepTo(e, e.yaw, .4); } }
  else if (st === 'bite') { if (e.t <= 0) { e.state = 'biteR'; e.t = .35; } }
  else if (e.t <= 0) { e.state = 'chase'; e.cd = .7 + Math.random() * .5; }
}

/* ---------- 쏘는 것 그림·맞음 (DN.drawShot·shotHit·shotLand에 이어 붙임) ---------- */
const MYSHOT = new Set(['nkf', 'nke', 'nkb', 'nkm', 'nkw']);
const ds0 = DN.drawShot, sh0 = DN.shotHit, sl0 = DN.shotLand;
DN.drawShot = s => {
  if (!MYSHOT.has(s.kind)) return ds0 && ds0(s);
  if (s.kind === 'nkf') { sphere(s.x, s.y, s.z, .16, [255, 120, 190], 'glow'); flameAt([s.x, s.y, s.z], .55, PINK, s.x * 9 | 0, 6); castShadow(s.x, s.y, 0, .15, 1, .5); }
  else if (s.kind === 'nke') { sphere(s.x, s.y, s.z, .14, [200, 110, 255], 'glow'); sphere(s.x, s.y, s.z + .04, .06, [255, 230, 255], 'glow'); const tl = project(s.x - s.dx * .6, s.y - s.dy * .6, s.z), hd = project(s.x, s.y, s.z); zLine(tl, hd, rgb(170, 90, 240)); }
  else if (s.kind === 'nkb') { const tl = project(s.x - s.dx * .55, s.y - s.dy * .55, s.z), hd = project(s.x, s.y, s.z); zLine(tl, hd, rgb(255, 210, 120), s.big ? 2 : 1); sphere(s.x, s.y, s.z, s.big ? .1 : .06, [255, 240, 190], 'glow'); }
  else if (s.kind === 'nkm') { sphere(s.x, s.y, s.z, .2, [40, 38, 44], 'plate'); if (Math.floor(G.time * 16) & 1) sphere(s.x, s.y, s.z + .16, .06, [255, 200, 90], 'glow');
    const k = clamp(s.t / s.life, 0, 1); warnDisc(s.tx, s.ty, s.r || 1.8, k); ring(s.tx, s.ty, (s.r || 1.8) * k, 28, rgb(255, 230, 200), true); castShadow(s.x, s.y, 0, .2, .6, .5); }
  else if (s.kind === 'nkw') { const a = Math.atan2(s.dy, s.dx); for (let n = -3; n <= 3; n++) { const b = a + 1.57, w = n * .22, q = [s.x + Math.cos(b) * w - s.dx * Math.abs(n) * .12, s.y + Math.sin(b) * w - s.dy * Math.abs(n) * .12, .25];
      flameAt(q, .85 - Math.abs(n) * .08, PINK, n + 9, 8); } }
};
DN.shotHit = s => {
  if (!MYSHOT.has(s.kind)) return sh0 && sh0(s);
  const p = G.player;
  if (s.kind === 'nkf' || s.kind === 'nkw') { pfx('fire-ring', p.x, p.y, { r: .7, life: .4, palette: PINK_PAL }); sound('fireball_boom', .5); }
  else if (s.kind === 'nke') { pfx('hex-sigil', p.x, p.y, { r: .6, life: .4 }); sound('sk_curse', .4); }
  else if (s.kind === 'nkb') { pfx('bullet-impact', p.x, p.y, { z: 1, r: .4, life: .25 }); sound('ball_hit', .35); }
};
DN.shotLand = s => {
  if (!MYSHOT.has(s.kind)) return sl0 && sl0(s);
  if (s.kind === 'nkm') {
    pfx('explosion', s.tx, s.ty, { r: (s.r || 1.8) * .9, light: .9 }); sound('cball_hit', .7); dustRing(s.tx, s.ty, 8, 1);
    const p = G.player; if (p && !G.over && p.roll <= 0 && p.iframe <= 0 && Math.hypot(p.x - s.tx, p.y - s.ty) < (s.r || 1.8) + .3) hurtPlayer(hitDamage(s.lvl) * (s.mul || 1), s.tx, s.ty, s.lvl, true, s.src || 'boss');
  } else if (s.kind === 'nkb') { if (Math.random() < .35) pfx('ricochet', s.x, s.y, { z: s.z, r: .35, life: .2 }); }
  else if (s.kind === 'nkf' || s.kind === 'nkw') pfx('fire-ring', s.x, s.y, { r: .5, life: .35, palette: PINK_PAL });
};

/* ---------- 몹 갈고리 ---------- */
const ai0 = DN.ai, dr0 = DN.drawer, de0 = DN.death, sg0 = DN.sig, dw0 = DN.drawWorld, bc0 = DN.bodyC, rs0 = DN.reset, tk0 = DN.tick;
const AI = { nkBrute: aiBrute, nkGunner: aiGunner, nkKnight: aiKnight, nkImp: aiImp, nkGuard: aiGuard, nkEye: aiEye, nkRat: aiRat };
const DRAW = { nkBrute: drawBrute, nkGunner: drawGunner, nkKnight: drawKnight, nkImp: drawImp, nkGuard: drawGuard, nkEye: drawEye, nkRat: drawRat };
DN.ai = (e, dt, dx, dy, dist, spd) => {
  if (!isNK(e)) return ai0(e, dt, dx, dy, dist, spd);
  if (e.type !== 'boss' && e.state === 'groggy') { if (e.t <= 0) { e.state = 'chase'; e.gauge = 0; e.lock = 10; } return; }
  AI[e.dn](e, dt, dx, dy, dist, spd);
};
DN.drawer = e => isNK(e) ? DRAW[e.dn] : dr0(e);
DN.death = e => {
  if (!isNK(e)) return de0(e);
  G.nkHz = (G.nkHz || []).filter(h => h.u !== e.uid || h.t <= 0);
  if (e.dn === 'nkImp') { pfx('fire-ring', e.x, e.y, { z: 1, r: .7, life: .5, palette: PINK_PAL }); sound('gd_die', .5); }
  else if (e.dn === 'nkEye') { pfx('dark-explosion', e.x, e.y, { z: 1.2, r: .8, life: .6 }); sound('squelch', .6); }
  else if (e.dn === 'nkRat') sound('gob_squeak', .5);
  else if (e.dn === 'nkGuard') sound('clang_h', .5);
  else if (e.type === 'boss') { e.jz = 0; }
};
DN.sig = (e, id, a) => (BOSS_IDS.includes(id) ? false : sg0(e, id, a));
DN.bodyC = e => isNK(e) ? (e.dn === 'nkBrute' ? BR.skin : e.dn === 'nkGunner' ? GU.arm : e.dn === 'nkKnight' ? KN.armor : e.dn === 'nkImp' ? IM.skin : e.dn === 'nkEye' ? EY.flesh : e.dn === 'nkGuard' ? GD.iron : RT.fur) : bc0 ? bc0(e) : null;
DN.reset = () => { rs0(); G.nkHz = []; };
const rt0 = DN.restState;
DN.restState = e => {   // 다시 시작(전멸·쉼터): 살아 있던 성의 적은 처음 상태로
  if (!isNK(e)) return rt0 ? rt0(e) : null;
  e.jz = 0; e.raged = false; e.calls = 0; e.leashT = 0; e.moves = 0; e.cd = 1; e.vulnT = 0;
  for (const k of ['breathCd', 'chargeCd', 'leapCd', 'eruptCd', 'fireCd', 'mortarCd', 'laserCd', 'stompCd', 'blastCd', 'barrageCd', 'dashCd', 'waveCd', 'tailCd', 'spinCd']) e[k] = 0;
  if (e.dn === 'nkBrute') e.yaw = Math.PI / 2; else if (e.dn === 'nkGunner') e.yaw = -Math.PI / 2; else if (e.dn === 'nkKnight') e.yaw = Math.PI;
  return 'chase';
};
DN.tick = dt => { tk0(dt); if (MAP && MAP.keep) hzTick(dt); };
DN.drawWorld = () => {
  dw0();
  if (!MAP || !MAP.keep) return;
  hzDraw();
  const tick = Math.floor(G.time * 12);
  for (const e of G.enemies) {   // 볼그의 눈빛 조준·광선
    if (e.dn !== 'nkGunner' || !alive(e)) continue;
    if (e.state === 'laserW' && e.la != null) { const k = clamp(1 - e.t / GT.laserW, 0, 1); if (k > .74 || (tick & 1)) lineMark(e.x + Math.cos(e.la) * 1.2, e.y + Math.sin(e.la) * 1.2, e.la, e.ll || 10, .12, rgb(255, 80, 60), tick, k); }
    if (e.state === 'laser' && e.la != null) { const z = 2.3 * 1.9, a = project(e.x + Math.cos(e.la) * 1.1, e.y + Math.sin(e.la) * 1.1, z * .92), b = project(e.x + Math.cos(e.la) * (e.ll || 10), e.y + Math.sin(e.la) * (e.ll || 10), .9);
      zLine(a, b, rgb(255, 250, 220), 3, 2); zLine({ sx: a.sx, sy: a.sy - 2, d: a.d }, { sx: b.sx, sy: b.sy - 2, d: b.d }, rgb(255, 90, 60), 2, 2); zLine({ sx: a.sx, sy: a.sy + 2, d: a.d }, { sx: b.sx, sy: b.sy + 2, d: b.d }, rgb(255, 90, 60), 1, 2);
      if (Math.random() < .5) pfx('hit-spark', e.x + Math.cos(e.la) * (e.ll || 10), e.y + Math.sin(e.la) * (e.ll || 10), { z: .5, r: .5, life: .2 }); }
  }
};

/* ---------- 성에 채우기: 무리(MAP.keep.packs)와 방마다 중간보스 ---------- */
const NK_HP = { nkImp: 1 / 900, nkGuard: 1 / 300, nkEye: 1 / 800, nkRat: 1 / 1300, boss: 1 / 8 };
let HP0 = 0;   // 눅타르 체력 (populate 때)
function spawnFoe(type, x, y, L, frac) {
  const n = G.enemies.length; spawnEnemy(type, x, y, L); const e = G.enemies[n]; if (!e) return null;
  e.hp = e.maxHp = Math.max(1, Math.round((HP0 || mobHpAt(LV_CAP, 11000, true)) * frac)); e.nmk = true; return e;
}
const MIX = { imp: ['nkImp', 'nkImp', 'nkEye'], guard: ['nkGuard', 'nkRat', 'nkRat'], eye: ['nkEye', 'nkImp', 'nkGuard'], mix: ['nkGuard', 'nkImp', 'nkEye', 'nkRat'] };
function populate(nk) {
  const K = MAP.keep; if (!K) return;
  HP0 = nk ? nk.maxHp : mobHpAt(LV_CAP, 11000, true);   // 날개 던전(눅타르 없음)은 눅타르가 있었으면 가졌을 체력으로
  const L = LV_CAP;
  for (const pk of K.packs) {
    const kinds = MIX[pk.mix] || MIX.mix;
    for (let i = 0; i < pk.n; i++) { const t = kinds[i % kinds.length];
      for (let tr = 0; tr < 20; tr++) { const a = Math.random() * TAU, d = Math.random() * 1.8, x = pk.x + Math.cos(a) * d, y = pk.y + Math.sin(a) * d;
        if (!canStand(x, y, .7)) continue; const e = spawnFoe(t, x, y, L, NK_HP[t]); if (e) { const R = NK.roomAt(x, y, .5); e.room = R ? R.id : null; e.yaw = Math.PI + (Math.random() - .5); } break; }
      if (t === 'nkRat') { const e = spawnFoe('nkRat', pk.x + (Math.random() - .5) * 2, pk.y + (Math.random() - .5) * 2, L, NK_HP.nkRat); if (e && !canStand(e.x, e.y, .5)) G.enemies.pop(); }
    }
  }
  for (const R of K.rooms) {
    if (!R.boss) continue;
    const n = G.enemies.length; spawnEnemy('boss', R.x, R.y, L); const e = G.enemies[n]; if (!e) continue;
    const r = R.boss === 'nkBrute' ? 1.5 : R.boss === 'nkGunner' ? 1.35 : 1.0;
    e.hp = e.maxHp = Math.round(HP0 * NK_HP.boss);
    Object.assign(e, { kind: R.boss, dn: R.boss, bossId: R.boss, nkb: R.boss, nmk: true, r, state: 'chase', hx: R.x, hy: R.y, room: R.id, pal: null, yaw: R.boss === 'nkGunner' ? -Math.PI / 2 : R.boss === 'nkBrute' ? Math.PI / 2 : Math.PI });
  }
}
NK.populate = populate;
NK.hz = hz; NK.isNK = isNK; NK.BOSS_IDS = BOSS_IDS; NK.NAMES = NAMES; NK.spawnFoe = spawnFoe;
NK._t = { BT, GT, KT, DRAW, AI, hzTick, hzDraw, NK_HP };
})();

/* ---------- nightmare.js 갈고리에 이어 붙이기 (game.js는 Nightmare.*를 부를 때마다 찾아요) ---------- */
(() => {
const NK = window.NmKeep, NM = window.Nightmare; if (!NM) return;
const g0 = NM.ground, d0 = NM.decorate, o0 = NM.obstacles, w0 = NM.drawWorld;
NM.ground = (x, y, ix, iy, i, d, fine) => (MAP.keep && NK.ground(x, y, ix, iy, i, d, fine)) || g0(x, y, ix, iy, i, d, fine);
NM.decorate = (lo, hi, inView) => { d0(lo, hi, inView); NK.decorate(lo, hi, inView); };
NM.obstacles = () => { o0(); NK.obstacles(); };
NM.drawWorld = () => { w0(); NK.drawWorld(); };
const p0 = NM.populate, t0 = NM.tick;
NM.populate = () => { const e = p0(); if (MAP.keep && NK.populate) NK.populate(e); return e; };   // 둥지 보스 + 성의 잔몹·중간보스
NM.tick = dt => { t0(dt); if (MAP.nm && MAP.keep) NK.gateTick(dt); };
// 중간보스 보상 (game.js bossDown 갈고리): 다음 주에도 다시 있게 bossGone에서 빼고, 이번 주 도전이 있으면 악몽의 작은 상자 하나만(12/13 사용자: "중간 보스는 상자만 드롭됨", nmbox.js)
NK.down = (e, nth) => {
  try { const k = bossKey(e); C.bossGone = (C.bossGone || []).filter(q => q !== k); } catch (err) {}
  // 12/13 던전 넷(한 판 = 날개 셋 → 둥지): 날개 던전의 중간보스 — 이 판에 깬 날개로 적고 보스방에 다음 던전으로 가는 틈(NM.wingDown). 셋 다면 둥지가 열려요
  const W = NM.wingDown ? NM.wingDown(e) : { n: 0, pay: true }, pay = W.pay;
  gainXp(mobXp(e.lvl) * 25);
  const box = pay && window.NmBox ? NmBox.give('s', e.lvl + 1) : null;
  const name = (NK.NAMES && NK.NAMES[e.dn]) || '중간보스';
  const nest = W.opened ? ' · 날개 셋을 다 깨서 악몽의 둥지가 열렸어요!' : ` · 이번 도전 깬 날개 ${W.n}/3`;
  toast(`${name} 쓰러뜨림!<small>${!pay ? '이번 주 도전이 없어 보상은 없어요' : box === false ? '악몽의 작은 상자 · 가방이 꽉 차서 맡아 뒀어요 (자리가 나면 들어와요)' : '악몽의 작은 상자가 가방에 들어왔어요 · 가방(I)에서 눌러 열어요'}${nest}</small>`, 6);
  G.slowT = 1.2; G.killCam = { x: e.x, y: e.y };
  saveDirty = true; hud();
};
})();
