'use strict';
/* LoL식 스킬 조준 (12/12, 사용자: "멀리 쏘거나 하는 것들, 롤처럼 스킬 쏠 곳 지정할 수 있는 논타겟 시스템. 피씨는 스킬 누르고 마우스로 범위 클릭하면 쏴지고, 모바일은 스킬을 드래그하는 방식으로")
   index·train만(game.js 뒤, window.Aim). 도감엔 없음 — 없으면 game.js는 예전처럼 바로 쏴요.
   - 스킬마다 조준 모양(SHAPE): T 대상(사거리 안 적 하나, b면 그 둘레 범위) · L 직선(길이·반폭) · C 부채꼴(사거리·반각) · P 땅(사거리 안, 반경) ·
     D 도약(사거리 안 내려앉을 곳, 반경) · S 앞 땅(정해진 거리, 반경). 모양이 없는 스킬(제 몸·둘레·버프·누르고 있는 채널·모으기)은 예전처럼 바로.
     길이·반경은 게임이 쓰는 값 그대로(무기 옵션 '스킬 효과 범위'·'투사체 사거리'·확산 룬까지).
   - PC: 스킬 키(2~9·R·C)를 누르면 땅에 사거리 고리·범위가 보이고 왼쪽 클릭으로 그곳에 쏨. 우클릭·Esc 취소, 같은 키를 한 번 더 누르면 커서 자리로 바로.
     우클릭 스킬(2번 칸)은 누르고 있는 동안 보이고 떼면 쏨. 구르기·다른 동작 중에 누르면 0.5초까지 기다렸다가 쏨.
     메뉴 「게임 설정 → 스킬 조준」: 클릭해서(기본) · 떼면(키를 누르는 동안 보이고 떼면) · 바로(누르는 순간 커서 자리로) — dc_aim.
   - 폰: 스킬 버튼을 누르면 가까운 적 쪽으로 범위가 보이고, 끌면 끈 쪽·거리만큼 조준, 떼면 쏨. 위에 뜨는 ✕에서 떼면 취소. 끌지 않고 떼면 예전처럼 가까운 적에게.
   - 쏘는 순간(과 그 뒤 HOLD초)은 고른 땅이 조준점: game.js aimYaw·aimFoe·aimSpot·aimPt·aimReach·leapAim이 Aim.point()를 봐요(협동이면 친구 화면에도 COOP_GH.at).
   - 게임패드(오른쪽 스틱)·폰 버튼이 보내는 가짜 키·메뉴 버튼은 그대로 바로 쏴요.
   그리기: 땅 픽셀에만(주인공·몹·소품 위엔 안 칠함, 패턴 경고 바탕 warnArea와 같은 방식), 흰 하늘빛 — 몹 예고(빨강·보라)와 헷갈리지 않게. 한 프레임 약 0.1~0.3ms */
(() => {
const HOLD = .8;   // 쏜 뒤 이만큼은 고른 땅이 조준 (늦게 방향·거리를 정하는 스킬: 모았다가 뛰는 거신의 일격 .6초 등)
const SHAPE = {
  // 짧은검
  st_shadow: ['T', 7], st_expose: ['T', 4], st_bleed: ['C', 2.1, .95], st_vital: ['T', 2.8], st_frenzy: ['T', 5], st_u_mark: ['T', 8], st_u_para: ['T', 4.5],
  // 한손검
  sl_dash: ['L', 3.6, .7, 'dash'], sl_disarm: ['C', 2.2, .9], sl_upper: ['C', 2.2, .9], sl_gale: ['L', 7.2, .8, 'dash'], sl_gap: ['T', 2.8], sl_pommel: ['C', 2.2, .9],
  sl_cross: ['C', 3.1, .9], sl_judge: ['P', 9, .9], sl_u_storm: ['C', 10, .35, 'proj'], sl_u_flurry: ['C', 5.5, .75],
  // 양손검
  cl_break: ['C', 2.4, .8], cl_shoulder: ['L', 2.6, .8, 'dash'], cl_leap: ['D', 5, 2.4], cl_giant: ['L', 7.5, 1.15, 'proj'], cl_u_exec: ['P', 8, 2.4],
  cl_u_rift: ['L', 7.5, 1, 'line'], cl_u_titan: ['D', 5, 3.2],
  // 둔기
  sm_leap: ['T', 6, 2.8], sm_bone: ['C', 2.8, .8], sm_quake: ['C', 6.4, .8], sm_dent: ['C', 2.8, .85], sm_stun: ['T', 3.2], sm_hammer: ['L', 7.5, .85],
  sm_quakezone: ['S', 3, 3.2], sm_u_meteor: ['P', 9, 4.2], sm_u_collapse: ['P', 8, 4.2], sm_u_aval: ['L', 6, 1.5],
  // 창
  th_leap: ['L', 4.2, .7, 'dash'], th_pull: ['T', 5.5], th_shaft: ['L', 4.3, .9], th_flurry: ['L', 3.9, .7, 'line'], th_leg: ['T', 7], th_vault: ['L', 4, .85, 'dash'],
  th_skewer: ['L', 5.3, .7, 'line'], th_stake: ['T', 3.7], th_u_dragon: ['L', 10, 1.4], th_u_rain: ['P', 8, 3], th_u_thunder: ['D', 7, 2.6],
  // 활
  bw_multi: ['C', 9, .4, 'proj'], bw_back: ['L', 9, .35, 'proj'], bw_trap: ['P', 3.2, .9], bw_kb: ['L', 11, .45, 'proj'], bw_pierce: ['L', 12, .4, 'proj'],
  bw_smoke: ['P', 7.5, 2.4], bw_mark: ['T', 10], bw_heavy: ['L', 11, .45, 'proj'], bw_rain: ['P', 8, 2.4], bw_seek: ['T', 9], bw_u_sky: ['P', 9, 4],
  // 방패
  sh_throw: ['T', 7], sh_bash: ['L', 4, 1.5, 'dash'], sh_blind: ['C', 3.8, 1], sh_smite: ['T', 3.2], sh_u_giant: ['P', 7, 3],
  // 지팡이
  sf_fire: ['L', 9, .35, 'proj'], sf_gust: ['C', 3.8, .55], sf_chain: ['T', 7], sf_blink: ['D', 5, .45, 'blink'], sf_burn: ['P', 6, 2], sf_spike: ['L', 6.7, 1.05],
  sf_twister: ['P', 6, 2.4], sf_bolt: ['P', 8, 1.5], sf_u_meteor: ['P', 8, 4], sf_u_blizzard: ['P', 8, 4],
  // 격투
  fs_flurry: ['T', 5.5], fs_point: ['T', 5.2], fs_upper: ['T', 5.2], fs_dash: ['L', 9.5, .55], fs_head: ['T', 5], fs_tornado: ['L', 3.2, 1, 'dash'], fs_axe: ['T', 5.3],
  fs_u_hundred: ['C', 2.6, .85], fs_u_seal: ['T', 5, 3.2],
};
const MODES = ['click', 'release', 'quick'];
let mode = 'click'; try { const m = localStorage.getItem('dc_aim'); if (MODES.includes(m)) mode = m; } catch (e) {}
// cur: PC 조준 {id, src, key, rel('rmb'|'key'|null), q(기다리는 끝 시각)} · tc: 폰 끌기 · at/until: 쏜 조준점
const A = { cur: null, tc: null, at: null, until: -9, firing: false, kev: null, rmbNow: false, xe: null, hints: 0 };

/* ---------- 모양: 게임이 쓰는 값 그대로 ---------- */
function scaled(id) {
  const sh = SHAPE[id]; if (!sh) return null;
  const [k, a, b, f] = sh, reach = runeOf(id) === 'reach' ? 1.3 : 1, area = AOE * gearAoe() * reach, p = G.player;
  if (k === 'T') return { k, r: a, rr: b ? b * area : 0 };
  if (k === 'L') return { k, r: f === 'proj' ? a * projRangeK() : f === 'line' ? a * 1.25 * reach : a, w: f === 'line' ? b * area : b, dash: f === 'dash' };   // foesLine: 길이 ×1.25(확산 룬), 폭 ×범위
  if (k === 'C') return { k, r: a * AOE * gearAoe() * (p.giantT > 0 ? 1.5 : 1), a: Math.min(1.6, b * 1.2) };   // foesCone과 같게
  if (k === 'D') return { k, r: f === 'blink' ? 4 + potency(id) : a, rr: f === 'blink' ? b : b * area, blink: f === 'blink' };
  if (k === 'P') return { k, r: a, rr: b * area };
  return { k, d: a, rr: b * area };   // S
}
// 조준점 가까이 적이 없을 때 게임(aimFoe)이 고를 적: 그 방향에서 크게 벗어나지 않은 가까운 적 — 표시도 똑같이
function coneFoe(range, yaw) {
  const p = G.player; let best = null, bs = 1e9;
  for (const e of G.enemies) {
    if (!alive(e)) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > range + e.r) continue;
    const a = Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), yaw)), s = a * 3 + d * .3;
    if (a < 1.3 && s < bs) { bs = s; best = e; }
  }
  return best;
}
// 원하는 땅(raw) → 쏠 방향·조준점·대상·그릴 곳. hov: 커서가 가리키는 적(PC)
function solve(id, raw, hov) {
  const p = G.player, g = scaled(id); if (!g || !raw) return null;
  const dx = raw.x - p.x, dy = raw.y - p.y, L = Math.hypot(dx, dy);
  let yaw = L > .25 ? Math.atan2(dy, dx) : p.yaw, pt, tgt = null, soft = false, land = null;
  const at = d => ({ x: p.x + Math.cos(yaw) * d, y: p.y + Math.sin(yaw) * d });
  if (g.k === 'T') {
    tgt = hov || aimSnap(g.r, raw);
    if (!tgt) { tgt = coneFoe(g.r, yaw); soft = !!tgt; }   // 커서 가까이 없으면 그 방향의 적 (게임이 그렇게 골라요)
    pt = tgt && !soft ? { x: tgt.x, y: tgt.y } : at(clamp(L, .6, g.r));
  } else if (g.k === 'D') {
    const e = g.blink ? null : aimSnap(g.r, raw);
    if (e) { yaw = Math.atan2(e.y - p.y, e.x - p.x); pt = { x: e.x, y: e.y }; land = at(clamp(Math.hypot(e.x - p.x, e.y - p.y) - e.r - .7, 0, g.r)); }
    else { const [x, y] = aimClamp(raw, g.r, g.blink ? 1 : 0); pt = { x, y }; land = pt; }
  } else if (g.k === 'P') { const [x, y] = aimClamp(raw, g.r); pt = { x, y }; }
  else if (g.k === 'S') pt = at(g.d);
  else pt = at(Math.max(L, 2));   // L·C: 방향만
  return { id, g, yaw, pt, tgt, soft, land: land || pt };
}
// PC: 커서 아래 땅. 대상 스킬은 몸(가슴 높이)을 가리켜도 그 적
function fromCursor(id) {
  if (!G.mouse || !G.player) return null;
  const mx = G.mouse.x + viewX, my = G.mouse.y + viewY, gp = unproject(mx, my), g = scaled(id); if (!g) return null;
  let hov = null;
  if (g.k === 'T') {
    const cp = unproject(mx, my + 1.2 * COS * S), a = aimSnap(g.r, cp), b = aimSnap(g.r, gp);
    hov = a && b ? (Math.hypot(a.x - cp.x, a.y - cp.y) - a.r < Math.hypot(b.x - gp.x, b.y - gp.y) - b.r ? a : b) : a || b;
  }
  return solve(id, gp, hov);
}
// 폰: 끌지 않았으면 가까운 적 쪽(예전 자동 조준), 끌었으면 끈 쪽·거리 (화면 방향 → 땅 방향은 투영을 거꾸로: 오른쪽 위로 끌면 화면 오른쪽 위로)
function fromTouch(t) {
  const p = G.player, g = scaled(t.id); if (!g || !p) return null;
  const far = g.k === 'S' ? g.d : g.r;
  if (!t.moved) {
    const e = touchTarget(Math.max(4, far + 1));
    if (e) return solve(t.id, { x: e.x, y: e.y }, g.k === 'T' ? e : null);
    return solve(t.id, { x: p.x + Math.cos(p.yaw) * far * .6, y: p.y + Math.sin(p.yaw) * far * .6 });
  }
  const wx = t.dx + 2 * t.dy, wy = 2 * t.dy - t.dx, l = Math.hypot(wx, wy) || 1, RD = 84 * (touch.k || 1);
  const f = Math.min(1, Math.hypot(t.dx, t.dy) / RD), d = g.k === 'L' || g.k === 'C' ? 3 : Math.max(.9, f * far);
  return solve(t.id, { x: p.x + wx / l * d, y: p.y + wy / l * d });
}

/* ---------- 쏘기 ---------- */
const again = src => src[0] === 'h' ? () => useSlot(src) : src === 'ult' ? useUlt : useShieldSkill;
const nowId = src => { try { return src[0] === 'h' ? slotSkill(src) : src === 'ult' ? ultId() : hasShield() ? shieldId() : null; } catch (e) { return null; } };
const busy = () => { const p = G.player; return !p || p.roll > 0 || p.pull > 0 || p.chan || p.lockT > 0 || (p.leap && (p.leap.phase !== 'land' || p.leap.lt < .12)); };
function shoot(s, run, key) {   // 조준점을 세우고 게임의 원래 길(useSlot 등)로: 막는 조건·대기·마나는 거기서 다시 봐요
  const ck = G.castKey; if (key) G.castKey = key;
  A.at = { x: s.pt.x, y: s.pt.y }; A.firing = true;
  try { run(); } finally { A.firing = false; A.until = G.time + HOLD; if (!key) G.castKey = ck; }
}
function confirm() {
  const c = A.cur; if (!c) return;
  if (busy()) { c.q = G.time + .5; return; }   // 구르는 중·다른 동작 중: 풀리면 쏴요(0.5초까지)
  const s = fromCursor(c.id); A.cur = null;
  if (s) shoot(s, again(c.src), c.key);
}
function cancel(msg) { const had = !!(A.cur || A.tc); A.cur = null; if (A.tc) { A.tc = null; xShow(false); } if (had && msg) setStatus(msg, .7); return had; }
function tick() {
  const off = !G.player || G.over || G.paused || MAP.town || window.titleOpen || padWin() || COOP_GH;
  if (A.cur) {
    if (off || nowId(A.cur.src) !== A.cur.id) cancel();   // 창이 열리거나 무기를 바꿔 그 칸의 스킬이 바뀌면
    else if (A.cur.q) { if (!busy()) confirm(); else if (G.time > A.cur.q) A.cur = null; }
  }
  if (A.tc && off) cancel();
}

/* ---------- 땅에 칠하기 (warnArea처럼: 땅 픽셀만, 테두리는 진하게) ---------- */
const COL = [170, 222, 255], EDGE = [236, 248, 255], GOLD = [255, 222, 120], NO = [255, 120, 110];
const SQ = Math.SQRT1_2;
let MASK = new Uint8Array(0), SPL = new Int32Array(0), SPH = new Int32Array(0);
// g.shape: line(끝이 뾰족하면 tip) · circle(r0~r1) · cone · fn(m(dx, dy)로 고른 모양, R 반경 안)
// o.sh(dx, dy, a, b): 안쪽 픽셀의 진하기(1 넘으면 테두리 색으로 -1만큼), o.soft: 테두리 안쪽 한 겹 더 옅게(빛 번짐), o.dash: 끊긴 고리
function paint(g, col, fa, ea, o) {
  const sh = g.shape, gx = g.x, gy = g.y;
  if (!(gx === gx && gy === gy)) return;
  let bx0, by0, bx1, by1, ca = 0, sa = 0, cosH = -2, r0 = g.r0 || 0, r1 = g.r1 || 0, k = 0, fn = null;
  if (sh === 'line') {
    if (!(g.len > 0 && g.w > 0)) return;
    ca = Math.cos(g.a); sa = Math.sin(g.a); k = g.tip || 0;
    const ex = gx + ca * g.len, ey = gy + sa * g.len;
    bx0 = Math.min(gx, ex) - g.w; bx1 = Math.max(gx, ex) + g.w; by0 = Math.min(gy, ey) - g.w; by1 = Math.max(gy, ey) + g.w;
  } else if (sh === 'fn') {
    fn = g.m; r1 = g.R; if (!(r1 > 0)) return;
    bx0 = gx - r1; bx1 = gx + r1; by0 = gy - r1; by1 = gy + r1;
  } else {
    if (sh === 'cone') { r1 = g.len; r0 = g.r0 == null ? .3 : g.r0; ca = Math.cos(g.a); sa = Math.sin(g.a); cosH = Math.cos(g.arc); }
    if (!(r1 > 0)) return;
    bx0 = gx - r1; bx1 = gx + r1; by0 = gy - r1; by1 = gy + r1;
  }
  const c0 = project(bx0, by0, 0), c1 = project(bx1, by0, 0), c2 = project(bx0, by1, 0), c3 = project(bx1, by1, 0);
  const sx0 = Math.max(clipX0, Math.floor(Math.min(c0.sx, c1.sx, c2.sx, c3.sx))), sx1 = Math.min(clipX1, Math.ceil(Math.max(c0.sx, c1.sx, c2.sx, c3.sx)));
  const sy0 = Math.max(clipY0, Math.floor(Math.min(c0.sy, c1.sy, c2.sy, c3.sy))), sy1 = Math.min(clipY1, Math.ceil(Math.max(c0.sy, c1.sy, c2.sy, c3.sy)));
  const bw = sx1 - sx0 + 1, bh = sy1 - sy0 + 1;
  if (bw <= 0 || bh <= 0 || bw * bh > 6e5) return;
  if (MASK.length < bw * bh) MASK = new Uint8Array(bw * bh * 1.5 | 0);
  const M = MASK, r02 = r0 * r0, r12 = r1 * r1, len = g.len, w = g.w;
  if (SPL.length < bh) { SPL = new Int32Array(bh * 2); SPH = new Int32Array(bh * 2); }
  let ul = 0, uh = 0;
  const lin = (p, q, a, b) => {   // a < p·u + q < b 인 u 구간으로 좁힘
    if (p > -1e-9 && p < 1e-9) { if (q <= a || q >= b) { ul = 1; uh = 0; } return; }
    let u1 = (a - q) / p, u2 = (b - q) / p; if (u1 > u2) { const k = u1; u1 = u2; u2 = k; }
    if (u1 > ul) ul = u1; if (u2 < uh) uh = u2;
  };
  for (let iy = sy0; iy <= sy1; iy++) {
    const v = (iy + .5 - OY) / (S * SIN), cy = iy - sy0, row = cy * bw, A = v / R2 - gx, B = v / R2 - gy;
    M.fill(0, row, row + bw);
    // 이 줄에서 모양이 걸치는 가로 구간만(화면 u에 대해 선은 일차식, 원은 이차식)
    ul = -1e9; uh = 1e9;
    if (sh === 'line') { lin((ca - sa) / R2, A * ca + B * sa, 0, len); lin((-ca - sa) / R2, B * ca - A * sa, -w, w); }
    else { const p = R2 * (A - B), q = A * A + B * B - r12, dc = p * p - 4 * q; if (dc < 0) { ul = 1; uh = 0; } else { const sq = Math.sqrt(dc); ul = (-p - sq) / 2; uh = (-p + sq) / 2; } }
    const lo = ul > uh ? 1 : Math.max(sx0, Math.floor(ul * S + OX - .5) - 1), hi = ul > uh ? 0 : Math.min(sx1, Math.ceil(uh * S + OX - .5) + 1);
    SPL[cy] = lo; SPH[cy] = hi;
    for (let ix = lo; ix <= hi; ix++) {
      const u = (ix + .5 - OX) / S, dx = (u + v) / R2 - gx, dy = (v - u) / R2 - gy;
      let m = 0;
      if (sh === 'line') { const a = dx * ca + dy * sa, b = dy * ca - dx * sa; if (a > 0 && b < w && b > -w && a + k * (b < 0 ? -b : b) < len) m = 1; }
      else if (fn) m = fn(dx, dy) ? 1 : 0;
      else { const d2 = dx * dx + dy * dy; if (d2 < r12 && d2 >= r02 && (cosH < -1 || dx * ca + dy * sa >= cosH * Math.sqrt(d2))) m = 1; }
      M[row + ix - sx0] = m;
    }
  }
  const E = o && o.edge || EDGE, cr = col[0], cg = col[1], cb = col[2], er = E[0], eg = E[1], eb = E[2];
  const t = STILL ? 0 : G.time, dash = o && o.dash, shd = o && o.sh, soft = o && o.soft;
  const eL = sx0 > clipX0, eR = sx1 < clipX1, eT = sy0 > clipY0, eB = sy1 < clipY1;
  for (let iy = sy0; iy <= sy1; iy++) {
    const row = (iy - sy0) * bw, wrow = iy * W, v = (iy + .5 - OY) / (S * SIN), cy = iy - sy0, hi = SPH[cy];
    for (let ix = SPL[cy]; ix <= hi; ix++) {
      const cx = ix - sx0, m = row + cx; if (!M[m]) continue;
      const i = wrow + ix; if (!ground[i] || zb[i] !== groundZ[i]) continue;
      const edge = (ix === sx0 ? eL : !M[m - 1]) || (ix === sx1 ? eR : !M[m + 1]) || (iy === sy0 ? eT : !M[m - bw]) || (iy === sy1 ? eB : !M[m + bw]);
      let a = 0, r = cr, gg = cg, b = cb;
      if (dash || (shd && !edge)) {
        const u = (ix + .5 - OX) / S, dx = (u + v) / R2 - gx, dy = (v - u) / R2 - gy;
        if (dash) { const ang = Math.atan2(dy, dx) * r1; if ((((ang - t * 1.6) % .9) + .9) % .9 > .55) continue; }   // 끊긴 고리: 천천히 돎
        if (shd && !edge) { const s = shd(dx, dy, dx * ca + dy * sa, dy * ca - dx * sa); if (s > 1) { a = s - 1; r = er; gg = eg; b = eb; } else a = s; }
      } else if (!edge) a = fa;
      if (edge) { a = ea; r = er; gg = eg; b = eb; }
      else {
        if (soft && (cx < 2 ? eL : !M[m - 2]) | (cx > bw - 3 ? eR : !M[m + 2]) | (cy < 2 ? eT : !M[m - 2 * bw]) | (cy > bh - 3 ? eB : !M[m + 2 * bw]) && a < ea * .42) { a = ea * .42; r = er; gg = eg; b = eb; }   // 테두리 안쪽 한 겹: 빛 번짐
        if (a <= 0) continue;
        a += (BAYER[(iy & 3) * 4 + (ix & 3)] - .5) * .08;
      }
      const px = pix[i];
      pix[i] = rgb((px & 255) + (r - (px & 255)) * a, (px >> 8 & 255) + (gg - (px >> 8 & 255)) * a, (px >> 16 & 255) + (b - (px >> 16 & 255)) * a);
    }
  }
}
const disc = (x, y, r, col, fa, ea, o) => paint({ shape: 'circle', x, y, r1: r }, col, fa, ea, o);
const ring = (x, y, r, th, col, a, o) => paint({ shape: 'circle', x, y, r1: r, r0: Math.max(0, r - th) }, col, a, a, o);
const now = () => STILL ? 0 : G.time;

/* ---------- 조준 그림 (LoL 느낌 + 옛 문양: 뾰족한 화살·구슬 사슬·눈금·팔각 별·나침반 별) ---------- */
// 선 문양은 화면 픽셀 거리로 재서 어느 방향이든 1px로(등각 투영이라 땅 칸 그대로 재면 위아래가 끊겨요)
const scrX = (dx, dy) => (dx - dy) / R2 * S, scrY = (dx, dy) => (dx + dy) / R2 * S * SIN;
const dirK = (c, s) => Math.sqrt(((c - s) * (c - s) + (c + s) * (c + s) * SIN * SIN) / 2);   // 땅 방향 (c, s)로 1칸 = 화면 S·dirK px
function segD(X, Y, g) {   // 화면 점에서 선분 g = [x0, y0, x1, y1]까지
  const vx = g[2] - g[0], vy = g[3] - g[1], l2 = vx * vx + vy * vy || 1;
  let k = ((X - g[0]) * vx + (Y - g[1]) * vy) / l2; k = k < 0 ? 0 : k > 1 ? 1 : k;
  const ex = X - g[0] - vx * k, ey = Y - g[1] - vy * k; return Math.sqrt(ex * ex + ey * ey);
}
const TAU = Math.PI * 2;
// 둘레 문양(고리·부채꼴 공통): 반경 rA~rB 띠의 두 줄 + 그 사이 구슬 사슬(마름모가 번갈아 밝고 옅음, rot만큼 돎). 픽셀이 띠에 있으면 값, 아니면 -1
function beadBand(d, th, kR, rA, rB, n, rot, inner) {   // inner: 안쪽 줄만(바깥은 테두리가 대신)
  if ((!inner && Math.abs(d - rA) * kR < .6) || Math.abs(d - rB) * kR < .6) return 1.62;
  if (d >= rA || d <= rB) return -1;
  const rM = (rA + rB) / 2, u = ((th - rot) / TAU) * n, k = Math.floor(u), fu = u - k - .5;
  const au = Math.abs(fu) * TAU / n * rM, av = Math.abs(d - rM), hw = (rA - rB) * .38;
  if (au / Math.min(.22, TAU / n * rM * .3) + av / hw < 1) return k & 1 ? .6 : 1.78;
  if (av * kR < .55) return .42;   // 구슬을 꿴 실
  return .1;
}
// 눈금: 둘레를 n칸(4의 배수)으로, 4칸마다 길게. 바깥 r에서 안쪽으로
function ticks(d, th, kT, r, n, s1, s2, rot) {
  if (d > r || d < r - s2) return -1;
  const u = ((th - (rot || 0)) / TAU) * n, k = Math.round(u);
  if (Math.abs(u - k) * TAU / n * d * kT >= .6) return -1;
  return (((k % 4) + 4) % 4 === 0 || d > r - s1) ? (((k % 4) + 4) % 4 === 0 ? 1.72 : 1.5) : -1;
}

// 화살: 가는 테두리 두 줄이 끝에서 뾰족하게 만나고, 안쪽 둘째 테두리·가운데 심지 위로 앞으로 흐르는 구슬 사슬, 손 쪽에 깃 꺾쇠 둘,
// 끝에 몸통보다 넓은 꺾쇠 셋(앞이 가장 밝음)과 그 앞 작은 보석. 꺾쇠의 두께·사이는 꺾쇠 변에 수직으로 잰 값(땅 칸)
const KC = 1.15, PK = Math.sqrt(1 + KC * KC);
function chevron(x, y, ca, sa, hw, th, col, fa, ea, E) {   // 꼭지 (x, y), 두 팔이 뒤로
  const m = (dx, dy) => { const a = dx * ca + dy * sa, b = dy * ca - dx * sa, ab = b < 0 ? -b : b, q = a + KC * ab; return ab < hw && q < 0 && q > -th; };
  paint({ shape: 'fn', x, y, R: hw * PK + th, m }, col, fa, ea, { edge: E });
}
function gem(x, y, ca, sa, hl, hw, col, fa, ea, E) {   // 마름모 보석: 길이 방향 반 hl, 폭 반 hw
  const m = (dx, dy) => { const a = dx * ca + dy * sa, b = dy * ca - dx * sa; return Math.abs(a) / hl + Math.abs(b) / hw < 1; };
  paint({ shape: 'fn', x, y, R: Math.max(hl, hw) + .05, m }, col, fa, ea, { edge: E });
}
function arrow(x, y, yaw, len, w, col, no, thin) {
  if (!(len > .1)) return;
  const t = now(), cw = Math.max(.07, w * .24), E = no ? NO : EDGE, ca = Math.cos(yaw), sa = Math.sin(yaw);
  const Kb = S * SIN / dirK(ca, sa);   // 가로지르는 1칸 = 화면 Kb px
  const th = (thin ? .15 : .17) * PK, gap = .34 * PK, hw = thin ? w * 2.4 : Math.max(w * 1.5, w + .28);
  const head = thin ? 1 : Math.max(1, Math.min(3, Math.floor((len - .4) / gap)));
  const tail = len - (head - 1) * gap - KC * hw - .2;   // 흐르는 무늬는 끝 꺾쇠 뒤에서 멈춤
  const bi = w * .64, cell = 1.05, gl = .4, gw = Math.max(cw * 1.2, 1.3 / Kb);
  const sh = (dx, dy, a, b) => {
    const ab = b < 0 ? -b : b, f = a / len, fin = a < .7 ? a / .7 : 1;
    if (thin) return a < tail && ((((a + KC * ab) - t * 5) % 1.5) + 1.5) % 1.5 < .19 * PK ? 1 + .6 * fin : 0;   // 가는 선: 앞으로 흐르는 꺾쇠
    if (a > .3 && a + KC * ab < len - .15 && Math.abs(ab - bi) * Kb < .55) return 1 + .36 * fin;   // 안쪽 둘째 테두리
    if (a < tail && a > .9) { const u = a - t * 1.6, fu = u - Math.floor(u / cell) * cell - cell / 2; if (Math.abs(fu) / gl + ab / gw < 1) return 1 + .9 * fin; }   // 구슬 사슬
    if (ab < cw * .55 || ab * Kb < .7) return (.74 - .28 * f) * fin;   // 가운데 심지
    const e = ab / w; return (.05 + e * e * .1) * fin;   // 몸통
  };
  paint({ shape: 'line', x, y, a: yaw, len, w, tip: KC }, col, 0, thin ? .7 : .8, { sh, edge: E });
  for (let n = 0; n < head; n++) chevron(x + ca * (len - n * gap), y + sa * (len - n * gap), ca, sa, hw, th, n ? col : E, .9 - n * .22, .98 - n * .24, E);
  if (thin) return;
  gem(x + ca * (len + .36), y + sa * (len + .36), ca, sa, .3, Math.max(.16, 2.4 / Kb), E, .9, .95, E);   // 끝 보석
  for (let n = 0; n < 2; n++) chevron(x + ca * (.62 + n * .3), y + sa * (.62 + n * .3), ca, sa, w * .95, .13 * PK, col, .5, .6 - n * .14, E);   // 깃
}
// 네 방향 장식(화면 위·아래·왼·오른쪽, 땅에선 45° 돌린 축): 가운데를 가리키는 세모 + 고리 밖 작은 보석. rot만큼 돎
function notches(x, y, r, h, col, ea, no, rot, E) {
  const hw = h * .75, out = Math.max(.14, h * .3), base = r - h, L = h + out, a0 = Math.PI / 4 + (rot || 0), dl = h * .32, dw = h * .26, pc = r + out + .06 + dl;
  for (let j = 0; j < 4; j++) {   // 하나씩 제 둘레만 칠함(큰 고리 전체를 훑지 않게)
    const nx = Math.cos(a0 + j * Math.PI / 2), ny = Math.sin(a0 + j * Math.PI / 2), mid = base + (L + dl * 2 + .06) / 2;
    const m = (dx, dy) => {
      const p = dx * nx + dy * ny + mid, q = dy * nx - dx * ny, aq = q < 0 ? -q : q;
      if (p > base && p < r + out) return aq < (p - base) / L * hw;
      return Math.abs(p - pc) / dl + aq / dw < 1;
    };
    paint({ shape: 'fn', x: x + nx * mid, y: y + ny * mid, R: (L + dl * 2) / 2 + hw + .15, m }, col, .62, ea, { edge: no ? NO : E || EDGE });
  }
}
// 가운데 나침반 별: 화면 축 네 꼭지(크게) + 땅 축 네 꼭지(작게, 옅게), 금빛 테두리 + 가운데 마름모
function star(x, y, R, no) {
  const c = no ? NO : GOLD, o = { edge: c }, r2 = R * .58;
  paint({ shape: 'fn', x, y, R: r2 * 1.05, m: (dx, dy) => Math.sqrt(Math.abs(dx) / r2) + Math.sqrt(Math.abs(dy) / r2) < 1 }, c, .16, .62, o);
  const m = (dx, dy) => { const u = Math.abs(dx - dy) * SQ / R, v = Math.abs(dx + dy) * SQ / R; return Math.sqrt(u) + Math.sqrt(v) < 1; };
  paint({ shape: 'fn', x, y, R: R * 1.05, m }, c, .28, .95, { ...o, sh: (dx, dy) => { const u = Math.abs(dx - dy) * SQ / R, v = Math.abs(dx + dy) * SQ / R; return u + v < .3 ? 1.9 : u + v < .44 ? .1 : .28; } });
}
// 땅 범위: 테두리 쪽으로 차오르는 빛 + 눈금 + 구슬 사슬 띠(천천히 돎) + 거꾸로 도는 팔각 별(두 네모) + 안쪽 작은 고리 + 네 방향 장식 + 나침반 별
function zone(x, y, r, col, no, mark) {
  const t = now(), E = no ? NO : EDGE, full = r >= 1.9, mid = r >= 1.05, big = r >= 3.2;
  const rA = r - .2, rB = rA - Math.min(.52, r * .2), nB = Math.max(8, Math.round(TAU * (rA + rB) / 2 / .8));   // 구슬 띠: 바깥 테두리 바로 안
  const nT = big ? Math.max(16, Math.round(TAU * rB / .5 / 4) * 4) : 0;   // 큰 범위만 띠 안쪽에 눈금
  const rS = full ? rB - (big ? .4 : .12) : r * .66, rot1 = t * .12, rot2 = -t * .09, segs = [];
  if (mid) for (let k = 0; k < 8; k++) {
    const a0 = rot2 + (k >> 2) * Math.PI / 4 + (k & 3) * Math.PI / 2, a1 = a0 + Math.PI / 2, x0 = Math.cos(a0) * rS, y0 = Math.sin(a0) * rS, x1 = Math.cos(a1) * rS, y1 = Math.sin(a1) * rS;
    segs.push([scrX(x0, y0), scrY(x0, y0), scrX(x1, y1), scrY(x1, y1)]);
  }
  const sh = (dx, dy) => {
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6, c = dx / d, s = dy / d, dk = dirK(-s, c), kR = S * SIN / dk, f = d / r;
    if (full && d > rB - .1) { const v = beadBand(d, Math.atan2(dy, dx), kR, rA, rB, nB, rot1, true); if (v >= 0) return v; }
    if (nT) { const v = ticks(d, Math.atan2(dy, dx), S * dk, rB - .06, nT, .14, .28); if (v >= 0) return 1 + (v - 1) * .7; }
    if (mid && d < rS + .4) { const X = scrX(dx, dy), Y = scrY(dx, dy); for (const g of segs) if (segD(X, Y, g) < .6) return .48; }   // 거꾸로 도는 팔각 별
    return .04 + (f > .62 ? ((f - .62) / .38) ** 2 * .3 : 0);
  };
  paint({ shape: 'circle', x, y, r1: r }, col, 0, .95, { soft: true, edge: E, sh });
  notches(x, y, r, Math.min(.9, Math.max(.3, r * .2)), E, .95, no, 0);
  if (mark) star(x, y, Math.min(1.5, Math.max(.45, full ? rS * .62 : r * .34)) * (1 + Math.sin(t * 4) * .05), no);
}
// 사거리(내 둘레): 가는 실선 + 안쪽 눈금(4칸마다 길게) + 옅은 번짐
function range(x, y, r, no) {
  const g = Math.min(.55, r * .1), n = Math.max(16, Math.round(TAU * r / .7 / 4) * 4);
  paint({ shape: 'circle', x, y, r1: r, r0: r - g }, COL, 0, .55, { edge: no ? NO : EDGE, sh: (dx, dy) => {
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6, dk = dirK(-dy / d, dx / d), v = ticks(d, Math.atan2(dy, dx), S * dk, r, n, g * .4, g * .85);
    if (v >= 0) return 1 + (v - 1) * .62;
    const f = (r - d) / g; return f < .5 ? (.5 - f) * .2 : 0;
  } });
}
// 고른 적: 금빛 고리 두 줄 + 천천히 도는 금빛 장식
function lockOn(e, soft, no) {
  const c = no ? NO : GOLD, r = (e.r || .5) + .5, o = { edge: c };
  if (soft) { ring(e.x, e.y, r, 1.8 / S, c, .5, { dash: true, edge: c }); return; }
  ring(e.x, e.y, r, 2.2 / S, c, .92, o);
  ring(e.x, e.y, r - .24, 1.4 / S, c, .5, { dash: true, edge: c });
  notches(e.x, e.y, r + .5, .36, c, .95, no, now() * .9, c);
}
// 부채꼴: 바깥 호에 눈금·구슬 사슬 띠, 가운데·양 갈래 살(가는 선), 밖으로 번지는 물결
function cone(px, py, yaw, arc, R, col, no) {
  const t = now(), E = no ? NO : EDGE, full = R >= 2.1, rA = R - .3, rB = rA - Math.min(.5, R * .2), nB = Math.max(6, Math.round(TAU * (rA + rB) / 2 / .72));
  const ribs = full ? [0, -arc * .55, arc * .55].map(o => { const c = Math.cos(yaw + o), s = Math.sin(yaw + o), x0 = c * .7, y0 = s * .7, x1 = c * (rB - .08), y1 = s * (rB - .08); return [scrX(x0, y0), scrY(x0, y0), scrX(x1, y1), scrY(x1, y1)]; }) : [];
  const nT = Math.max(8, Math.round(TAU * R / .42 / 4) * 4);
  paint({ shape: 'cone', x: px, y: py, a: yaw, arc, len: R, r0: .3 }, col, 0, .9, { soft: true, edge: E, sh: (dx, dy) => {
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-6, c = dx / d, s = dy / d, dk = dirK(-s, c), th = Math.atan2(dy, dx);
    let v = ticks(d, th, S * dk, R - .04, nT, .16, .16, yaw); if (v >= 0) return v;
    if (full) { v = beadBand(d, th, S * SIN / dk, rA - .16, rB, nB, yaw); if (v >= 0) return v; const X = scrX(dx, dy), Y = scrY(dx, dy); for (const g of ribs) if (segD(X, Y, g) < .6) return .5; }
    if (d > .7 && d < (full ? rB : R - .4) && (((d - t * 3.2) % 1.05) + 1.05) % 1.05 < .1) return 1.3;   // 밖으로 번지는 물결
    return .05 + (d / R) ** 2 * .28;
  } });
}
function render(s, no) {
  const p = G.player, g = s.g, c = no ? NO : COL, px = p.x, py = p.y, cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
  if (g.k === 'T') {
    range(px, py, g.r, no);
    if (s.tgt) {
      const e = s.tgt;
      if (g.rr && !s.soft) zone(e.x, e.y, g.rr, c, no, false);
      lockOn(e, s.soft, no);
      arrow(px + cy * .4, py + sy * .4, s.yaw, Math.max(.2, Math.hypot(e.x - px, e.y - py) - e.r - 1.05), .16, c, no, true);
    } else ring(s.pt.x, s.pt.y, .55, 1.6 / S, no ? NO : EDGE, .55, { dash: true, edge: no ? NO : EDGE });   // 대상 없음: 빈 고리
  } else if (g.k === 'L') {
    const d0 = .35;
    arrow(px + cy * d0, py + sy * d0, s.yaw, Math.max(.3, g.r - d0), Math.max(.42, g.w), c, no);   // 가는 화살도 눈에 띄게 반폭 .42까지
  } else if (g.k === 'C') {
    cone(px, py, s.yaw, g.a, g.r, c, no);
  } else if (g.k === 'P') {
    range(px, py, g.r, no);
    zone(s.pt.x, s.pt.y, g.rr, c, no, true);
  } else if (g.k === 'D') {
    range(px, py, g.r, no);
    const d = Math.hypot(s.land.x - px, s.land.y - py);
    if (d > g.rr + .6) arrow(px + cy * .35, py + sy * .35, s.yaw, d - g.rr - .35, .2, c, no, true);
    zone(s.land.x, s.land.y, g.rr, c, no, g.rr > .8);
    if (s.tgt) lockOn(s.tgt, false, no);
  } else {   // S: 정해진 거리 앞
    if (g.d - g.rr > .6) arrow(px + cy * .35, py + sy * .35, s.yaw, g.d - g.rr - .35, .2, c, no, true);
    zone(s.pt.x, s.pt.y, g.rr, c, no, true);
  }
}

/* ---------- 폰: 취소 ✕ ---------- */
function xEl() {
  if (A.xe) return A.xe;
  const rb = document.querySelector('#touchui .rb'); if (!rb) return null;
  if (!document.getElementById('aimcss')) {
    const st = document.createElement('style'); st.id = 'aimcss';
    st.textContent = `#aimx { position: absolute; right: 119px; bottom: 274px; width: 62px; height: 62px; border-radius: 50%; box-sizing: border-box; display: none; align-items: center; justify-content: center; flex-direction: column;
  border: 2px solid rgba(255, 150, 130, .85); background: rgba(40, 12, 10, .6); color: #ffd8cc; box-shadow: 0 0 0 2px rgba(0, 0, 0, .45); pointer-events: none; }
#aimx.on { display: flex; }
#aimx.hot { background: rgba(196, 42, 30, .85); border-color: #fff4e8; color: #fff; transform: scale(1.14); }
#aimx b { font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: normal; line-height: 1; }
#aimx small { font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; line-height: 1; margin-top: 2px; }`;
    document.head.appendChild(st);
  }
  const d = document.createElement('div'); d.id = 'aimx'; d.innerHTML = '<b>✕</b><small>취소</small>'; rb.appendChild(d); A.xe = d; return d;
}
function xShow(on, hot) { const x = A.xe; if (!x) return; x.classList.toggle('on', !!on); x.classList.toggle('hot', !!hot); }
function xHit(ev) { const x = A.xe; if (!x || !x.classList.contains('on')) return false; const r = x.getBoundingClientRect(), m = 12; return ev.clientX > r.left - m && ev.clientX < r.right + m && ev.clientY > r.top - m && ev.clientY < r.bottom + m; }
const keyId = key => HOT_KEYS.includes(key) ? nowId('h' + HOT_KEYS.indexOf(key)) : key === 'r' ? nowId('ult') : key === 'c' ? nowId('c') : null;

/* ---------- 키·마우스 ---------- */
// 이 키가 진짜 키보드에서 왔는지: game.js 키 손잡이 앞(창 단계 capture)에서 적고 뒤에서 지움. 게임패드·폰 버튼·메뉴가 보내는 가짜 키(padKey)는
// window에 바로 쏘아서 등록 순서대로(game.js가 먼저) 불리니 want()가 볼 땐 비어 있어요 → 예전처럼 바로
addEventListener('keydown', e => { A.kev = { k: keyOf(e), trusted: e.isTrusted }; }, true);
addEventListener('keydown', () => { A.kev = null; });
addEventListener('keyup', e => { const c = A.cur; if (c && c.rel === 'key' && e.isTrusted && keyOf(e) === c.key) confirm(); });
addEventListener('blur', () => { if (A.cur && A.cur.rel) cancel(); });

window.Aim = {
  SHAPE,
  get mode() { return mode; },
  setMode(v) { if (!MODES.includes(v)) return; mode = v; cancel(); try { localStorage.setItem('dc_aim', v); } catch (e) {} },
  // 쏘는 순간·그 뒤 HOLD초의 조준점 (game.js aimPoint)
  point() { return A.firing || G.time < A.until ? A.at : null; },
  clear() { A.at = null; A.until = -9; },
  // game.js useSlot·useUlt·useShieldSkill: 막는 조건을 지난 뒤 castSkill 바로 앞. true면 여기서 맡아요(조준 시작·쏨)
  want(id, src) {
    if (A.firing) return false;   // 여기서 부른 것: 그대로 쏨
    const kev = A.kev && A.kev.trusted ? A.kev : null, rmb = A.rmbNow; A.rmbNow = false;
    if (COOP_GH || !G.player || !(kev || rmb) || !SHAPE[id] || !G.mouse || TOUCHY()) { cancel(); A.at = null; return false; }   // 패드·폰 버튼(가짜 키)·HUD 단추·조준 없는 스킬: 예전처럼 바로
    if ((G.player.mp ?? ST.maxMp) < manaCost(id)) { cancel(); return false; }   // castSkill이 '마나가 모자라요'
    const key = kev ? kev.k : rmb ? 'rmb' : '';
    if (mode === 'quick') { cancel(); const s = fromCursor(id); if (!s) return false; shoot(s, again(src), key); return true; }
    const c = A.cur;
    if (c && c.id === id && c.src === src) { confirm(); return true; }   // 같은 키를 한 번 더: 커서 자리로 바로
    A.cur = { id, src, key, rel: rmb ? 'rmb' : mode === 'release' && kev ? 'key' : null, q: 0 };
    if (A.hints < 3 || !c) { A.hints++; setStatus(`${SKILLS[id].name} 조준 · ${A.cur.rel ? '떼면 쏘기' : '클릭해서 쏘기'} · 우클릭·Esc 취소`, 1.4); }
    try { sound('pick', .35); } catch (e) {}
    return true;
  },
  // game.js mousePress: true면 평타·우클릭 스킬 대신 여기서 (왼쪽 = 쏘기, 오른쪽 = 취소)
  press(btn) {
    A.rmbNow = btn === 2;
    if (!A.cur) { if (btn === 0) Aim.clear(); return false; }
    if (btn === 0) { confirm(); return true; }
    if (btn === 2) { A.rmbNow = false; cancel('스킬 조준 취소'); return true; }
    return false;
  },
  release(btn) { if (btn === 2 && A.cur && A.cur.rel === 'rmb') { confirm(); return true; } return false; },
  esc() { return cancel('스킬 조준 취소'); },
  cancel() { return cancel(); },
  get aiming() { return !!(A.cur || A.tc); },
  // 폰 스킬 버튼 (game.js buildTouch): 누르면 true(끌기 시작) · false면 예전 길(누르는 순간 가까운 적에게)
  touchDown(ev, key) {
    const id = keyId(key), p = G.player;
    if (!id || !SHAPE[id] || !p || G.over || G.paused || MAP.town || COOP_GH) return false;
    if ((G.cds[id] || 0) > 0 || (p.mp ?? ST.maxMp) < manaCost(id)) return false;   // 대기 중·마나 부족: 예전 길이 알려 줘요
    A.cur = null; A.tc = { id, key, x0: ev.clientX, y0: ev.clientY, dx: 0, dy: 0, moved: false, over: false }; xEl(); xShow(false);
    return true;
  },
  touchMove(ev) {
    const t = A.tc; if (!t) return;
    t.dx = ev.clientX - t.x0; t.dy = ev.clientY - t.y0;
    if (!t.moved && Math.hypot(t.dx, t.dy) > 14 * (touch.k || 1)) t.moved = true;
    if (t.moved) { xShow(true); t.over = xHit(ev); xShow(true, t.over); }
  },
  touchUp(ev) {
    const t = A.tc; if (!t) return; A.tc = null; xShow(false);
    if (ev.type === 'pointercancel' || t.over) { if (t.over) setStatus('스킬 취소', .7); return; }
    if (keyId(t.key) !== t.id) return;
    if (!t.moved) { touchAim(); padKey('keydown', t.key); padKey('keyup', t.key); return; }   // 톡: 예전처럼 가까운 적에게
    const s = fromTouch(t); if (!s) return;
    touch.aim = s.yaw; touch.aimT = G.time;   // 쏜 뒤 잠깐 그쪽을 봐요
    shoot(s, () => { padKey('keydown', t.key); padKey('keyup', t.key); });
  },
  // game.js draw(): 몹 예고 뒤, 땅 픽셀만
  draw() {
    tick();
    try {
      if (A.cur) { const s = fromCursor(A.cur.id); if (s) render(s); }
      else if (A.tc) { const s = fromTouch(A.tc); if (s) render(s, A.tc.over); }
    } catch (e) { console.warn('aim', e); A.cur = null; A.tc = null; }
  },
};
})();
