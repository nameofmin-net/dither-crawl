'use strict';
/* riftcrack.js — 균열 입구 둘레가 틈 때문에 갈라진 땅 + 균열이 처음 열리는 장면 (12/5, 사용자: "균열 입구 주변에도, 균열로 갈라지는 효과 배경 꾸밈",
   "균열은 만렙 기준으로 마지막 보스 퀘스트 깨면, 연출과 함께 나오게").
   마을 광장 동쪽 끝 균열 입구(MAP.rift, game.js buildRiftGate·drawRiftGate·drawRiftTear) 둘레 약 6칸을, 하늘의 틈이 땅까지 찢어 놓은 자리로 꾸며요.
   1. 바닥(굽기, RiftCrack.build): 틈 밑동에서 사방으로 뻗는 금 아홉 줄기와 곁가지·바깥 실금. 금은 꺾이는 짧은 마디로 들쭉날쭉하고
      밑동에서 굵고 끝으로 가늘어져요. 금 안은 깊이가 보이게: 카메라 쪽을 보는 먼 벽(위 턱은 밝게, 아래로 어둡게)·가까운 턱 그늘·
      바닥의 빛 도는 틈. 가운데는 깨진 판(보로노이)마다 기울기 명암과 틈, 땅은 가운데로 갈수록 보랏빛 재로 물들고 금 둘레는 새어 나온 빛으로
      물들어요. 원래 바닥(광장 돌·풀·자갈길) 색을 바탕으로 칠해요(땅 픽셀만: zb === groundZ). 금·재 위 풀잎은 뽑고, 그 자리엔 원래 장식
      (덤불·꽃)이 안 놓여요(decorateField의 inView → RiftCrack.owns)
   2. 소품(굽기): 금 가장자리에서 들린 포석, 돌 부스러기, 금에서 솟은 보라 수정 무더기(빛남). 모두 낮고 막지 않아요(OBSTACLES 없음).
      틈 앞 다가가는 길(|u| < 1.7, 앞쪽)엔 큰 것을 안 놓아요
   3. 빛(굽기 끝, RiftCrack.post): 둘레(선돌·수정·집 벽까지)가 보랏빛으로 살짝 물들어요
   4. 매 프레임(RiftCrack.draw): 금 바닥의 빛이 틈에서 바깥으로 흐르듯 맥박치고 별이 반짝(굽는 동안 적어 둔 픽셀만 다시 칠함, 앞에 무엇이
      서 있으면 건너뜀), 금에서 뜯겨 떠오른 돌 조각이 오르내리며 돎, 금에서 피어올라 틈으로 빨려 드는 빛 알갱이, 가끔 금을 따라 튀는
      보라 번개(pixelfx spark-arc), 땅 빛 숨쉬기. 화면 밖이면 아무것도 안 해요.
   5. 열리기 전(game.js riftGateOpen 거짓): 마지막 보스(틈을 지키는 것 참모습)를 쓰러뜨리기 전엔 선돌 둘과 공중의 실금뿐, 금도 소품도 없어요.
      쓰러뜨리면(C.cleared) 다음에 마을에 있을 때 장면이 한 번(RiftCrack.tick, C.riftSeen): 마을을 다시 굽지 않으려고(약 8초) 열린 모습을
      미리 굽되 바뀐 픽셀마다 원래 색을 적어 두고(crackMask) 장면 전엔 원래 색으로 덮어 두었다가, 장면에서 금이 틈에서 바깥으로 달려
      나가는 차례(위상 = 금을 따라 잰 거리)대로 드러내요. 땅울림 → 하늘에서 보라 번개 → 금이 달리며 돌·먼지가 튐 → 틈이 벌어지며 번쩍
      (선돌 룬이 아래부터 켜짐·조각이 떠오름) → 하엘의 말 → 알림. 위아래 검은 띠와 대사는 dragon.js finCut·finSay.
   좌표: u = 틈을 따라(화면 가로), v = 카메라 쪽(화면 아래) — game.js riftAt과 같음. 도감 '균열 입구' 카드도 같은 그림(열린 모습)이에요. */
(() => {
const RC = window.RiftCrack = {};
const R_OUT = 8;      // 금이 닿는 가장 먼 곳(칸)
const R_OWN = 5.8;    // 원래 장식이 안 놓이는 반경
const S2 = Math.SQRT1_2;
const toW = (g, u, v) => [g.x + S2 * (u + v), g.y + S2 * (v - u)];
const toL = (g, x, y) => { const dx = x - g.x, dy = y - g.y; return [(dx - dy) * S2, (dx + dy) * S2]; };
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
// 색
const CW = [[18, 13, 26], [32, 25, 42], [50, 41, 62], [72, 62, 84], [98, 88, 108]];   // 금 벽: 보랏빛 도는 돌
const ASH = [54, 44, 72];   // 물든 땅
const GL = [[14, 8, 26], [34, 18, 64], [66, 36, 128], [112, 70, 210], [168, 128, 255], [226, 208, 255], [255, 250, 255]].map(c => rgb(...c));   // 금 바닥 빛
const GL_OFF = [[12, 9, 18], [22, 16, 32], [44, 32, 66], [84, 62, 130]].map(c => rgb(...c));   // 빛나기 전(장면에서 틈이 벌어지기 전)
const SLAB = [[128, 122, 120], [112, 104, 112], [140, 136, 128]], RUB = [[86, 80, 92], [118, 112, 118], [54, 46, 64]];
const CRY = [150, 104, 236], RUNE = [196, 160, 255];
// 장면 시간표(초)
const REV = { bolt: 1.3, c0: 1.4, cT: 2.9, open: 4.4, end: 8 };

/* ---------- 1. 금 그물: 굽기 전에 한 번(같은 자리면 늘 같은 모양) ---------- */
function makeNet(g, live) {
  let h = 20261205; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
  const Pu = [], Pv = [], Pw = [], Ps = [], Pf = [], Pnu = [], Pnv = [], Pd = [];
  const tips = [];
  let nf = 0;
  // 집·우물·소품 막힘에 닿거나 너무 멀면 멈춰요(도감은 장면 좌표라 막힘을 안 봐요)
  const blockers = live ? OBSTACLES.filter(o => { const d = Math.hypot(o.x - g.x, o.y - g.y); return d > 2.4 && d < R_OUT + 5; }) : [];
  const free = (u, v) => {
    if (Math.hypot(u, v * 1.1) > R_OUT) return false;
    if (!live) return true;
    const [x, y] = toW(g, u, v);
    if (MAP.water && x < waterLine(y) + 1.5) return false;
    for (const o of blockers) {
      if (o.hx ? Math.abs(x - o.x) < o.hx + .35 && Math.abs(y - o.y) < o.hy + .35 : Math.hypot(x - o.x, y - o.y) < (o.r || .5) + .3) return false;
    }
    return true;
  };
  const push = (u, v, w, s, f, a, d) => {
    let nu = -Math.sin(a), nv = Math.cos(a); if (nv < 0) { nu = -nu; nv = -nv; }   // 가로지르는 방향: 카메라 쪽으로
    Pu.push(u); Pv.push(v); Pw.push(w); Ps.push(s); Pf.push(f); Pnu.push(nu); Pnv.push(nv); Pd.push(d);
  };
  // 한 줄기: 0.18~0.4칸 마디마다 방향이 꺾이고, 줄기 방향도 천천히 휘어요. depth 0 큰 줄기 · 1·2 곁가지 · 3 실금
  const walk = (u, v, a, L, w0, s0, depth) => {
    const f = nf++, hair = depth === 3; let s = 0, lastBr = 0, w = w0, na = a;
    while (s < L) {
      const seg = (hair ? .1 : .18) + rnd() * (hair ? .14 : .22); na = a + (rnd() - .5) * (hair ? 1.3 : 1.0);
      const n = Math.max(1, Math.ceil(seg / .04)), du = Math.cos(na) * seg / n, dv = Math.sin(na) * seg / n;
      let stop = false;
      for (let k = 0; k < n; k++) {
        u += du; v += dv; s += seg / n;
        if (!free(u, v)) { stop = true; break; }
        w = hair ? w0 : .018 + (w0 - .018) * Math.pow(Math.max(0, 1 - s / L), .85);
        push(u, v, w, s0 + s, f, na, depth);
      }
      if (stop) break;
      a += (rnd() - .5) * .3;
      if (depth < 2 && s - lastBr > .55 && L - s > .7 && rnd() < (depth ? .2 : .4)) {
        lastBr = s; const sd = rnd() < .5 ? -1 : 1;
        walk(u, v, na + sd * (.55 + rnd() * .55), (L - s) * (.4 + rnd() * .3), Math.max(.035, w * .62), s0 + s, depth + 1);
      }
    }
    if (!hair) tips.push([u, v, depth, f]);
  };
  // 틈 밑동: 틈을 따라 한 줄(선돌 밑까지)
  walk(0, 0, 0, 2.3, .26, 0, 0); walk(0, 0, Math.PI, 2.3, .26, 0, 0);
  // 큰 줄기 아홉: 사방으로. 뒤쪽은 길게, 앞(다가가는 쪽)은 조금 짧게
  for (let k = 0; k < 9; k++) {
    const a = (k + .35) / 9 * Math.PI * 2 + (rnd() - .5) * .4, sa = Math.sin(a);
    const L = (4.6 + rnd() * 2.8) * (sa < -.2 ? 1.1 : sa > .5 ? .85 : 1);
    walk(Math.cos(a) * .75, sa * .12, a, L, .3 + rnd() * .13, .3, 0);
  }
  // 바깥 실금: 판 너머 돌·풀 위에
  for (let k = 0; k < 26; k++) {
    const a = rnd() * Math.PI * 2, r = 2.6 + rnd() * 4.2;
    walk(Math.cos(a) * r, Math.sin(a) * r * .9, a + (rnd() - .5) * 1.6, .5 + rnd() * 1.1, .022, r * 1.1, 3);
  }
  // 칸마다 가까운 점 목록 (0.5칸 칸, 반경 8칸)
  const CS = .5, CN = 40, C0 = -10, cells = Array.from({ length: CN * CN }, () => []);
  for (let n = 0; n < Pu.length; n++) {
    const reach = Pw[n] + .62;
    const i0 = Math.max(0, Math.floor((Pu[n] - reach - C0) / CS)), i1 = Math.min(CN - 1, Math.floor((Pu[n] + reach - C0) / CS));
    const j0 = Math.max(0, Math.floor((Pv[n] - reach - C0) / CS)), j1 = Math.min(CN - 1, Math.floor((Pv[n] + reach - C0) / CS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * CN + i].push(n);
  }
  return { Pu, Pv, Pw, Ps, Pf, Pnu, Pnv, Pd, nf, tips, rnd, cells, CS, CN, C0, free };
}
// 가장 가까운 금: 금 가장자리까지 거리(안쪽은 음수)와 그 점 번호
function nearest(N, u, v) {
  const ci = Math.floor((u - N.C0) / N.CS), cj = Math.floor((v - N.C0) / N.CS);
  if (ci < 0 || cj < 0 || ci >= N.CN || cj >= N.CN) return null;
  const L = N.cells[cj * N.CN + ci]; if (!L.length) return null;
  let best = 1e9, bn = -1;
  for (let k = 0; k < L.length; k++) { const n = L[k], du = u - N.Pu[n], dv = v - N.Pv[n], e = Math.sqrt(du * du + dv * dv) - N.Pw[n]; if (e < best) { best = e; bn = n; } }
  return [best, bn];
}
// 깨진 판(보로노이): [가장자리까지(F2−F1), 판 번호 해시]
function plate(u, v) {
  const P = .78, x = u / P, y = v / P, ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j, px = cx + .15 + hash(cx * 1.7, cy * 3.1) * .7, py = cy + .15 + hash(cx * 2.9, cy * 1.3) * .7, d = Math.hypot(x - px, (y - py) * 1.05);
    if (d < f1) { f2 = f1; f1 = d; id = hash(cx + 31, cy + 17); } else if (d < f2) f2 = d;
  }
  return [(f2 - f1) * P, id];
}
const mix = (c, t, k) => [c[0] + (t[0] - c[0]) * k, c[1] + (t[1] - c[1]) * k, c[2] + (t[2] - c[2]) * k];
const mul = (c, k, a = 0) => [c[0] * k + a, c[1] * k + a, c[2] * k + a];

/* ---------- 2. 굽기: 바닥 다시 칠하기 + 소품 (buildRiftGate 끝, 선돌 다음) ----------
   pend: 아직 열리지 않았는데 장면이 남았으면(마지막 보스를 쓰러뜨린 뒤 첫 마을) 바뀌는 픽셀의 원래 색을 적어 둬요 */
RC.build = (g, pend) => {
  const live = g === MAP.rift, N = g.crackNet || (g.crackNet = makeNet(g, live));
  const c = project(g.x, g.y, 0), R = R_OUT + .8;
  const x0 = Math.max(clipX0, Math.floor(c.sx - R * S)), x1 = Math.min(clipX1, Math.ceil(c.sx + R * S));
  const y0 = Math.max(clipY0, Math.floor(c.sy - R * S * SIN)), y1 = Math.min(clipY1, Math.ceil(c.sy + R * S * SIN));
  let M = null;
  if (pend) {   // 원래 모습: 칠하기·소품 전에 그 칸을 통째로 적어 둠
    const ry0 = Math.max(clipY0, y0 - Math.ceil(1.4 * S * COS)), RW = x1 - x0 + 1, RH = y1 - ry0 + 1;
    M = { x0, y0: ry0, RW, RH, P: new Uint32Array(RW * RH), Z: new Float32Array(RW * RH), PH: new Float32Array(RW * RH).fill(-1) };
    for (let iy = ry0; iy <= y1; iy++) { M.P.set(pix.subarray(iy * W + x0, iy * W + x1 + 1), (iy - ry0) * RW); M.Z.set(zb.subarray(iy * W + x0, iy * W + x1 + 1), (iy - ry0) * RW); }
  }
  const K = [], D = [], PH = [], F = [], CO = [], ST = [];
  const gone = new Map();   // 풀잎을 뽑을 픽셀 → 위상
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const i = iy * W + ix; if (!ground[i] || zb[i] !== groundZ[i]) continue;
    const u = (ix + .5 - c.sx) / S, v = (iy + .5 - c.sy) / (S * SIN), rr = Math.hypot(u, v * 1.12);
    if (rr > R) continue;
    const bq = BAYER[(iy & 3) * 4 + (ix & 3)], p0 = pix[i];
    let col = [p0 & 255, p0 >> 8 & 255, p0 >> 16 & 255], out = 0, ph = rr * 1.05, touched = false;
    // 물든 땅: 가운데로 갈수록 보랏빛 재(4단계, Bayer로 섞음)
    const nz = noise(u * .7 + 3.3, v * .7 + 7.1), Rc = 4.3 + nz * 2.1, kc = cl((Rc - rr) / 2.7, 0, 1);
    if (kc > 0) {
      const lv = Math.floor(kc * 4 + bq * .999) / 4;
      if (lv > 0) { const gr = (col[0] + col[1] + col[2]) / 3; col = mix(col, [gr, gr, gr], lv * .6); col = mix(col, ASH, lv * .62); touched = true; }
      if (lv >= .5) gone.set(i, ph);
      if (kc > .25 && hash(ix * 1.31, iy * 2.07) > .975) { col = [190, 164, 250]; touched = true; }   // 별가루
    }
    // 깨진 판: 반경 3칸 안, 판마다 살짝 기운 명암과 1px 틈
    const Rp = 3.4 + nz * 1.3;
    if (rr < Rp) {
      const [eg, id] = plate(u, v), kp = cl((Rp - rr) / .9, 0, 1);
      if (eg < .05 && kp > bq * .9) col = mul(col, .48);
      else { col = mul(col, 1 + (id - .5) * .34 * kp); if (eg < .1 && id > .55 && kp > .3) col = mul(col, 1.12, 6); }   // 들린 쪽 가장자리가 밝게
      gone.set(i, ph); touched = true;
    }
    // 금
    const q = nearest(N, u, v);
    if (q) {
      const [e, n] = q, w = N.Pw[n], hair = N.Pd[n] === 3, o = (u - N.Pu[n]) * N.Pnu[n] + (v - N.Pv[n]) * N.Pnv[n];
      if (e < .62) ph = N.Ps[n] + Math.max(0, e) * .6;
      if (e < 0) {
        gone.set(i, ph); touched = true;
        if (hair) col = mul(col, .42);
        else {
          const fv = N.Pnv[n], t = cl(o / w, -1, 1) + 1;   // 0 먼 쪽 가장자리 ~ 2 가까운 쪽
          const farW = Math.min(1.35, (.3 + .78 * fv) * Math.min(1, w / .1 + .25)), nearW = .2 * (1 - fv) + .1;
          if (w < .045) { rec(i, n, .35); out = GL[1]; }   // 가는 끝: 어두운 한 줄, 빛은 조금만
          else if (t < farW) {   // 먼 벽: 위 턱은 밝고 아래로 어두워져요
            const dz = t / farW;
            if (dz < .17) col = mul(col, 1.1, 14);
            else { col = CW[cl(Math.floor((1 - dz) * 3.4 + bq * .9), 0, 4)]; if (dz > .7 && bq < .5) col = mix(col, [110, 70, 200], .35); }
          } else if (t > 2 - nearW) col = CW[0];   // 가까운 턱 밑 그늘
          else {   // 바닥: 빛 도는 틈
            const mid = (farW + 2 - nearW) / 2, half = Math.max(.01, (2 - nearW - farW) / 2), core = cl(1 - Math.abs(t - mid) / half, 0, 1);
            rec(i, n, core); out = GL[cl(Math.floor(core * 2 + 1.4 + bq * .8), 0, 4)];
          }
        }
      } else if (!hair) {
        const fv = N.Pnv[n];
        if (e < .07 && o < 0) { col = mul(col, 1.08, 12); touched = true; }   // 먼 쪽 턱: 깨진 가장자리가 빛을 받아요
        else if (e < .05 && o > 0 && fv > .3) { col = mul(col, .62); touched = true; }   // 가까운 쪽 턱: 금 속으로 드리운 그늘
        else if (e < .32 && hash(ix * 1.7, iy * 2.3) > .93) { col = mul(col, .5); touched = true; }   // 부스러기
        if (e < .14) gone.set(i, ph);
        if (e < .62) {   // 새어 나온 빛
          const gk = Math.pow(1 - e / .62, 2) * cl(w / .14, .25, 1) * cl(1.2 - N.Ps[n] * .14, .35, 1), lv = Math.floor(gk * 3 + bq * .999) / 3;
          if (lv > 0) { col = mix(col, [150, 108, 236], lv * .42); touched = true; }
        }
      }
    }
    if (!out && !touched) continue;
    pix[i] = out || rgb(col[0], col[1], col[2]);
    if (M) M.PH[(iy - M.y0) * M.RW + ix - x0] = ph;
  }
  function rec(i, n, core) {
    K.push(i); D.push(zb[i]); PH.push(N.Ps[n]); F.push(N.Pf[n]); CO.push(core); ST.push(core > .45 && hash(i * .37, 5.1) > .9 ? 1 : 0);
  }
  // 금·물든 땅 위 풀잎: 지금 뽑거나(열림), 장면에서 금이 지나갈 때 뽑게 적어 둬요
  const pull = [];
  if (gone.size) {
    const keep = [];
    for (const t of tufts) { const ph = gone.get((t.iy | 0) * W + (t.ix | 0)); if (ph == null) keep.push(t); else if (pend) { keep.push(t); pull.push([t, ph]); } }
    tufts.length = 0; for (const t of keep) tufts.push(t);
  }
  g.crackArt = { K: Int32Array.from(K), D: Float32Array.from(D), PH: Float32Array.from(PH), F: Int16Array.from(F), CO: Float32Array.from(CO), ST: Uint8Array.from(ST),
    bb: [x0 - 10, y0 - 3 * S, x1 + 10, y1 + 6] };
  props(g, N, live, pend);
  g.crackMask = M ? finishMask(g, M, pull) : null;
};
// 칠하기·소품 뒤: 바뀐 픽셀(땅은 위상 적힌 것, 소품은 깊이가 바뀐 것)마다 [자리, 깊이, 원래 색, 위상]
function finishMask(g, M, pull) {
  const gu = (g.x - g.y) / R2, gv = (g.x + g.y) / R2, K = [], D = [], B = [], P = [];
  let max = 0;
  for (let ry = 0; ry < M.RH; ry++) for (let rx = 0; rx < M.RW; rx++) {
    const j = ry * M.RW + rx, i = (ry + M.y0) * W + rx + M.x0;
    let ph = M.PH[j];
    if (zb[i] !== M.Z[j]) {   // 소품: 그 픽셀이 세상 어디인지 깊이로 되짚어 틈에서 잰 거리
      const A = (ry + M.y0 + .5 - OY) / S, u = (rx + M.x0 + .5 - OX) / S - gu, v = A * SIN + zb[i] * COS - gv;
      ph = Math.hypot(u, v) * 1.05 + .15;
    } else if (ph < 0 || pix[i] === M.P[j]) continue;
    K.push(i); D.push(zb[i]); B.push(M.P[j]); P.push(ph); if (ph > max) max = ph;
  }
  return { K: Int32Array.from(K), D: Float32Array.from(D), B: Uint32Array.from(B), PH: Float32Array.from(P), max, pull };
}

// 다가가는 길(틈 앞)과 선돌·틈 자리는 비워요
const inWay = (u, v) => (Math.abs(u) < 1.7 && v > .3 && v < 4) || (Math.abs(u) < 2.1 && Math.abs(v) < .55);
function props(g, N, live, pend) {
  const rnd = N.rnd, main = [], sh = !pend;   // 장면 전엔 그림자를 안 드리워요(보이지 않는 소품의 그림자가 남지 않게)
  for (let n = 0; n < N.Pu.length; n++) if (N.Pd[n] === 0 && N.Pw[n] > .07) main.push(n);
  const at = n => [N.Pu[n], N.Pv[n]];
  // 들린 포석: 금 가장자리에서 금 쪽이 들려요(높이 .3 아래)
  let slabs = 0;
  for (let tries = 0; tries < 80 && slabs < 9; tries++) {
    const n = main[Math.floor(rnd() * main.length)]; if (n == null) break;
    const s = N.Ps[n]; if (s < .8 || s > 3.6) continue;
    const sd = rnd() < .5 ? -1 : 1, off = N.Pw[n] + .2 + rnd() * .12;
    const u = N.Pu[n] + N.Pnu[n] * off * sd, v = N.Pv[n] + N.Pnv[n] * off * sd;
    if (inWay(u, v) || !N.free(u, v)) continue;
    const [x, y] = toW(g, u, v), [xa, ya] = toW(g, u + N.Pnv[n], v - N.Pnu[n]), [xb, yb] = toW(g, u + N.Pnu[n] * sd, v + N.Pnv[n] * sd);   // a: 금을 따라, b: 금에서 멀어지는 쪽
    const ax = xa - x, ay = ya - y, bx = xb - x, by = yb - y;
    const hl = .2 + rnd() * .14, hw = .16 + rnd() * .1, th = .045 + rnd() * .025, tl = .28 + rnd() * .3, ct = Math.cos(tl), st = Math.sin(tl);
    obb([x, y, hw * st * .55 + th * .5], [ax * hl, ay * hl, 0], [bx * hw * ct, by * hw * ct, -hw * st], [bx * th * st, by * th * st, th * ct], SLAB[slabs % 3], 'rough');
    if (sh) castShadow(x, y, .12, .26, 1, .5);
    slabs++;
  }
  // 돌 부스러기
  for (let k = 0; k < 30; k++) {
    const n = main[Math.floor(rnd() * main.length)]; if (n == null) break;
    const sd = rnd() < .5 ? -1 : 1, off = N.Pw[n] + .06 + rnd() * .3, u = N.Pu[n] + N.Pnu[n] * off * sd, v = N.Pv[n] + N.Pnv[n] * off * sd;
    if (Math.abs(u) < 2.1 && Math.abs(v) < .55) continue;
    const [x, y] = toW(g, u, v), r = .03 + rnd() * .045;
    sphere(x, y, r * .6, r, RUB[k % 3], 'rough');
  }
  // 보라 수정 무더기: 곁가지 끝·큰 줄기 마디에서 비스듬히 솟음
  const spots = [];
  for (const [u, v, d] of N.tips) if (d < 2 && !inWay(u, v) && Math.hypot(u, v) > 1.8 && Math.hypot(u, v) < 4.6 && !spots.some(p => Math.hypot(p[0] - u, p[1] - v) < 1.2)) spots.push([u, v]);
  for (let tries = 0; spots.length < 6 && tries < 60; tries++) {
    const n = main[Math.floor(rnd() * main.length)]; if (n == null) break;
    const [u, v] = at(n), s = N.Ps[n]; if (s < 1.2 || s > 3.4 || inWay(u, v)) continue;
    if (spots.some(p => Math.hypot(p[0] - u, p[1] - v) < 1.2)) continue;
    spots.push([u, v]);
  }
  const glow = [];
  spots.slice(0, 7).forEach(([u, v], k) => {
    if (live && !N.free(u, v)) return;
    const [x, y] = toW(g, u, v), m = 2 + Math.floor(rnd() * 3), a0 = Math.atan2(y - g.y, x - g.x);
    for (let j = 0; j < m; j++) {
      const a = a0 + (rnd() - .5) * 2.2, tilt = .25 + rnd() * .55, L = (j ? .22 : .38) + rnd() * .22, bx = x + Math.cos(a + 1.6) * .07 * j, by = y + Math.sin(a + 1.6) * .07 * j;
      const tip = [bx + Math.cos(a) * Math.sin(tilt) * L, by + Math.sin(a) * Math.sin(tilt) * L, Math.cos(tilt) * L];
      capsule([bx, by, -.02], tip, (j ? .05 : .065), .022, () => CRY, 'ice');
      if (j === 0) glow.push({ x: tip[0], y: tip[1], z: tip[2], c: 1, ph: k * 1.9 });
    }
    if (sh) castShadow(x, y, .2, .18, 1, .5);
  });
  if (pend) g.crackGlow = glow; else for (const s of glow) glowSpots.push(s);   // 수정 끝 반짝임: 장면 전엔 틈이 벌어질 때 켜요
  // 떠오른 조각·빛 알갱이가 나올 자리(매 프레임)
  const deb = [];
  for (let tries = 0; tries < 90 && deb.length < 11; tries++) {
    const n = main[Math.floor(rnd() * main.length)]; if (n == null) break;
    const s = N.Ps[n]; if (s < .6 || s > 3.4) continue;
    const [u, v] = at(n); if (deb.some(d => Math.hypot(d.u - u, d.v - v) < .7)) continue;
    const [x, y] = toW(g, u, v);
    deb.push({ u, v, x, y, z: .22 + rnd() * .95, r: .055 + rnd() * .07, ph: rnd() * 6.28, sp: .7 + rnd() * .7, c: [[70, 62, 82], [108, 100, 114], [40, 32, 54]][Math.floor(rnd() * 3)] });
  }
  const src = []; for (let k = 0; k < 40 && main.length; k++) { const n = main[Math.floor(rnd() * main.length)]; if (N.Ps[n] < 4) src.push(toW(g, N.Pu[n], N.Pv[n])); }
  g.crackFx = { deb, src, main: main.map(n => [...toW(g, N.Pu[n], N.Pv[n]), N.Pf[n], N.Ps[n]]) };
}

/* ---------- 3. 굽기 끝 (게임만): 장면 전이면 적어 둔 원래 색에 굽기 그림자를 입히고, 열렸으면 둘레를 보랏빛으로 ---------- */
RC.post = () => {
  const g = MAP.rift; if (!g || !g.crackArt) return;
  const Mk = g.crackMask;
  if (Mk) {   // 원래 색은 그림자 전 색이라, 굽기 때 드리운 그림자(staticShadow)를 같은 식으로 입혀요. 나중에 무엇이 덮은 픽셀은 빼요
    let m = 0;
    for (let n = 0; n < Mk.K.length; n++) {
      const k = Mk.K[n]; if (zb[k] !== Mk.D[n]) continue;
      let b = Mk.B[n]; const s = staticShadow[k];
      if (s) { const T = s === 1 ? SHADE1 : SHADE2; b = rgb((b & 255) * T[0], (b >> 8 & 255) * T[1], (b >> 16 & 255) * T[2]); }
      Mk.K[m] = k; Mk.D[m] = Mk.D[n]; Mk.B[m] = b; Mk.PH[m] = Mk.PH[n]; m++;
    }
    Mk.K = Mk.K.subarray(0, m); Mk.D = Mk.D.subarray(0, m); Mk.B = Mk.B.subarray(0, m); Mk.PH = Mk.PH.subarray(0, m);
    return;
  }
  const c = project(g.x, g.y, 0), R = 6.2;
  const x0 = Math.max(0, Math.floor(c.sx - R * S)), x1 = Math.min(W - 1, Math.ceil(c.sx + R * S)), y0 = Math.max(0, Math.floor(c.sy - R * S * SIN - 5 * S * COS)), y1 = Math.min(H - 1, Math.ceil(c.sy + R * S * SIN));
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const i = iy * W + ix, d = zb[i]; if (d < -1e8) continue;
    const u = (ix + .5 - OX) / S, A = (iy + .5 - OY) / S, v = A * SIN + d * COS, z = d * SIN - A * COS, x = (u + v) / R2, y = (v - u) / R2;
    const r = Math.hypot(x - g.x, y - g.y, (z - 1) * .7); if (r > R) continue;
    const k = Math.pow(1 - r / R, 1.6) * .34; if (BAYER[(iy & 3) * 4 + (ix & 3)] > k * 2.6) continue;
    const p = pix[i], cr = p & 255, cg = p >> 8 & 255, cb = p >> 16 & 255;
    pix[i] = rgb(cr + (150 - cr) * k, cg + (104 - cg) * k, cb + (236 - cb) * k);
  }
};

/* ---------- 4. 매 프레임 ---------- */
let lastArc = -1;
// 지금 틈이 벌어져 보이나: 열렸거나, 장면에서 벌어진 뒤
RC.openNow = () => riftGateOpen() || !!(G.riftRev && G.riftRev.t >= REV.open);
// 장면에서 금이 어디까지 드러났나(위상). 장면 전이면 −1, 장면이 없으면 끝없이
const frontOf = (g, R) => !g.crackMask ? 1e9 : !R ? -1 : (1 - Math.pow(1 - cl((R.t - REV.c0) / REV.cT, 0, 1), 2.2)) * (g.crackMask.max + .3) - (R.t < REV.c0 ? 1 : 0);
RC.draw = (g, open) => {
  const A = g.crackArt; if (!A) return;
  const [bx0, by0, bx1, by1] = A.bb; if (bx1 < clipX0 || bx0 > clipX1 || by1 < clipY0 || by0 > clipY1) return;
  const t = STILL ? 1.3 : G.time, fx = g.crackFx, Rv = G.riftRev && G.riftRev.g === g ? G.riftRev : null, front = frontOf(g, Rv), rt = Rv ? Rv.t : 99;
  if (open) lightPool(g.x, g.y, 3.6, [9, 4, 18], (.5 + Math.sin(t * 1.4) * .12) * (Rv ? cl((rt - REV.open) / .8, 0, 1) * 1.6 : 1));
  // 금 바닥: 틈에서 바깥으로 흐르는 빛 (장면에선 막 갈라진 끝이 하얗게 달아올라요)
  for (let n = 0; n < A.K.length; n++) {
    const k = A.K[n]; if (zb[k] !== A.D[n]) continue;
    const ix = k % W, iy = (k / W) | 0; if (ix < clipX0 || ix > clipX1 || iy < clipY0 || iy > clipY1) continue;
    const b = BAYER[(iy & 3) * 4 + (ix & 3)], co = A.CO[n], s = A.PH[n];
    if (Rv && s <= front && s > front - .6) { pix[k] = GL[front - s < .25 ? 6 : 5]; continue; }
    if (open) {
      if (A.ST[n] && Math.sin(t * 3.1 + n * 1.7) > .82) { pix[k] = GL[6]; continue; }   // 별
      const wave = .5 + .5 * Math.sin(t * 2.3 - s * 2.1 + A.F[n] * 1.7);
      const lv = Math.floor(co * 2.3 + wave * 1.9 + b * .9 + .3 - s * .2);
      pix[k] = GL[lv < 0 ? 0 : lv > 5 ? 5 : lv];
    } else {   // 장면 중 갈라졌지만 아직 안 벌어진 틈: 어두운 보랏빛이 숨 쉬듯 일렁여요
      const lv = Math.floor(co * 1.8 + b * .9 + .2 + .6 * Math.sin(t * 5 - s * 1.6) - Math.max(0, front - s - 1.2) * .25);
      pix[k] = lv <= 0 ? GL_OFF[co > .3 ? 2 : 1] : GL[lv > 4 ? 4 : lv];
    }
  }
  // 장면 전·중: 아직 안 갈라진 곳은 원래 모습으로 덮어 둬요
  const Mk = g.crackMask;
  if (Mk) for (let n = 0; n < Mk.K.length; n++) {
    if (Mk.PH[n] <= front) continue;
    const k = Mk.K[n]; if (zb[k] !== Mk.D[n]) continue;
    pix[k] = Mk.B[n];
  }
  // 장면으로 열린 선돌 룬: 다음에 다시 구울 때까지 매 프레임 밝게(아래부터 차례로 켜짐)
  if (g.runes && open) for (const r of g.runes) {
    if (Rv && rt < REV.open + .2 + r[3] * .9) continue;
    sphere(r[0], r[1], r[2], .052, RUNE, 'gloss');
  }
  if (!open || !fx) return;
  const up = Rv ? ease(cl((rt - REV.open - .2) / 1.4, 0, 1)) : 1;   // 장면: 조각이 금에서 떠올라요
  // 떠오른 돌 조각: 금 위에서 오르내리며 천천히 돎(밑은 보랏빛)
  if (up > 0) for (const d of fx.deb) {
    const z = (d.z + Math.sin(t * d.sp + d.ph) * .1) * up + d.r * (1 - up), a = t * d.sp * .8 + d.ph, x = d.x + Math.cos(a * .5) * .06, y = d.y + Math.sin(a * .5) * .06;
    sphere(x, y, z, d.r, d.c, 'rough');
    sphere(x + Math.cos(a) * d.r * .75, y + Math.sin(a) * d.r * .75, z + d.r * .35, d.r * .55, d.c, 'rough');
    artDot(x, y, z - d.r - .03, GL[4]);
    if (Math.sin(t * 2 + d.ph) > 0) artDot(x + .02, y + .02, z - d.r - .1, GL[3]);
    castShadow(x, y, z, d.r * .9, 1, .5);
  }
  if (STILL) return;
  // 금에서 피어올라 틈으로 빨려 드는 빛 알갱이
  const src = fx.src;
  if (src.length) for (let k = 0; k < 26 * up; k++) {
    const sp = .32 + hash(k, 3) * .2, cyc = t * sp + k / 26, f = cyc - Math.floor(cyc), P = src[(k * 7 + Math.floor(cyc) * 13) % src.length];
    const pull = Math.pow(f, 1.7) * .9, x = P[0] + (g.x - P[0]) * pull, y = P[1] + (g.y - P[1]) * pull, z = f * 2.1 + Math.sin(f * 3.14) * .35;
    if (f > .93) continue;
    artDot(x, y, z, f > .6 ? GL[5] : GL[4]);
  }
  // 가끔 금을 따라 튀는 번개
  const T = 2.3, idx = Math.floor(t / T), lt = t - idx * T, Mn = fx.main;
  if (lt < .2 && Mn.length > 30 && up >= 1) {
    const p0 = Math.floor(hash(idx, 3) * (Mn.length - 26)), pts = [], hot = [], f0 = Mn[p0][2];
    for (let j = 0; j < 24; j++) {
      const P = Mn[p0 + j]; if (!P || P[2] !== f0) break;
      const jit = (hash(idx * 7 + j, Math.floor(t * 30)) - .5) * .22, q = project(P[0] + jit, P[1] - jit, .05 + Math.abs(jit) * .6);
      (j % 3 ? pts : hot).push([q.sx | 0, q.sy | 0]);
    }
    drawDots(pts, GL[4]); drawDots(hot, GL[6]);
    if (idx !== lastArc && pts.length > 4) {
      lastArc = idx; const P = Mn[p0 + 8] || Mn[p0];
      pfx('spark-arc', P[0], P[1], { z: .1, r: .45, life: .35, palette: VOID_PAL });
    }
  }
};

/* ---------- 5. 원래 장식 비우기 (decorateField의 inView) ---------- */
RC.owns = (x, y) => {
  const g = MAP.rift; if (!g) return false;
  const [u, v] = toL(g, x, y), r = Math.hypot(u, v * 1.12);
  return r < R_OWN + (noise(u * .7 + 9, v * .7) - .5) * 1.4;
};

/* ---------- 6. 균열이 처음 열리는 장면 (update에서 매 프레임, 멈춰 있지 않을 때) ---------- */
const SND = {
  rift_quake: { L: [[['rumble'], .7], [['deep1'], .5, 0, .6], [['grind_stone'], .35, .15, .6], [['rubble'], .3, .5, .8]], syn: 0, rate: [.8, .85], duck: .8 },
  rift_open: { L: [[['fbell'], .55, 0, .45], [['boom'], .6, .02], [['sk_dark'], .5, .05, .6], [['thunder_crack'], .4, .04, .7], [['rumble'], .5, .1, .6], [['shimmer'], .3, .35, .7]], syn: 0, rate: [1, 1], duck: 2.5 },
};
let sndOn = false;
function addSounds() {
  if (sndOn || typeof SFX === 'undefined') return; sndOn = true;
  Object.assign(SFX, SND);
  if (typeof SAMPLE_NAMES !== 'undefined') for (const s of Object.values(SND)) for (const l of s.L) for (const n of l[0]) if (!SAMPLE_NAMES.includes(n)) SAMPLE_NAMES.push(n);
}
RC.sounds = () => { addSounds(); return Object.keys(SND); };
let wait = 0;
const say = (text, hold, who = '하엘') => { if (typeof finSay === 'function') finSay(text, hold, who); };
RC.tick = dt => {
  addSounds();
  const g = MAP.rift, R = G.riftRev;
  if (R) { if (R.g !== g || !MAP.town) { finish(R, true); return; } step(R, dt); return; }
  if (!g || !MAP.town || !g.crackMask || G.ending || G.over || window.titleOpen || window.creatorScene || G.scene || (typeof riftPending === 'function' && !riftPending())) { wait = 0; return; }
  if ((wait += dt) > 1.4) RC.start();
};
RC.start = () => {
  const g = MAP.rift; if (!g || !g.crackMask || G.riftRev) return;
  wait = 0; G.riftRev = { t: 0, g, ev: {}, dust: 0 };
  const p = G.player; p.yaw = Math.atan2(g.y - p.y, g.x - p.x); p.vx = p.vy = 0;
  if (typeof finCut === 'function') finCut(true);
};
function step(R, dt) {
  const g = R.g, p = G.player, t = (R.t += dt), once = (k, at) => t >= at && !R.ev[k] && (R.ev[k] = true);
  p.lockT = Math.max(p.lockT || 0, .3); p.vx = p.vy = 0; p.iframe = Math.max(p.iframe || 0, .3);
  G.finCam = { x: lerp(g.x, p.x, .18), y: lerp(g.y, p.y, .18), camZ: 1.3 };
  G.shake = Math.max(G.shake || 0, t < REV.bolt ? .08 + t * .09 : t < REV.open ? .2 : t < REV.open + .5 ? .5 : .05);
  if (once('q', 0)) sound('rift_quake');
  if (once('s0', .3)) say('…광장이 흔들려요!', 1.4);
  if (once('bolt', REV.bolt)) {   // 하늘에서 내리꽂는 보라 번개: 금이 여기서 시작돼요
    const bc = [214, 176, 255];   // (pixelfx lightning-strike는 바닥 그을음이 주황이라 게임 번개를 보라로 씀)
    if (typeof xfx === 'function' && typeof boltPath === 'function') { xfx({ type: 'bolt', x: g.x, y: g.y, k: 1.5, col: bc, life: .5, path: boltPath(g.x, g.y, 1.5), re: 0 }); later(.16, () => xfx({ type: 'bolt', x: g.x + .4, y: g.y - .3, k: 1.1, col: bc, life: .4, path: boltPath(g.x + .4, g.y - .3, 1.1), re: 0 })); }
    pfx('zap-hit', g.x, g.y, { z: .3, r: 1.3, palette: VOID_PAL, life: .7, light: 1 });
    G.flash = Math.max(G.flash || 0, .45); sound('thunder_crack'); sound('phase_crumble', .8);
    shock(g.x, g.y, { r: 1.8, col: [200, 170, 255], dust: 8 }); rocks(g.x, g.y, 6, { v: 2.4, vz: 5, r: .1 });
  }
  if (t > REV.c0 && t < REV.c0 + REV.cT) {   // 금이 달려 나가는 끝에서 돌·먼지가 튀어요
    const front = frontOf(g, R), Mn = g.crackFx ? g.crackFx.main : [];
    if ((R.dust -= dt) <= 0 && Mn.length) {
      R.dust = .11;
      for (let k = 0; k < 3; k++) {
        const P = Mn[Math.floor(Math.random() * Mn.length)]; if (Math.abs(P[3] - front) > .5) continue;
        rocks(P[0], P[1], 2, { v: 1.2, vz: 3.6, r: .07 }); dustRing(P[0], P[1], 3, .3, [150, 130, 170]);
      }
    }
  }
  if (once('c1', 1.9)) sound('phase_crumble', .7);
  if (once('c2', 2.9)) sound('phase_crumble', .75);
  if (once('s1', 2.2)) say('닫힌 줄 알았던 틈이… 땅 밑에서 다시 갈라지고 있어요!', 2.1);
  if (once('c3', 3.7)) sound('phase_crumble', .8);
  if (once('open', REV.open)) {   // 틈이 벌어져요
    pfx('implosion', g.x, g.y, { z: 1.6, k: 1.2, palette: VOID_PAL }); pfx('dark-explosion', g.x, g.y, { z: 1.1, k: 1, palette: VOID_PAL, delay: .12 });
    G.flash = Math.max(G.flash || 0, .7); sound('rift_open'); sound('rift_warp', .8);
    burst(g.x, g.y, 1.6, 30, [200, 170, 255]); shock(g.x, g.y, { r: 3.4, col: [190, 150, 255], dust: 12 });
    for (const s of g.crackGlow || []) glowSpots.push(s); g.crackGlow = null;
  }
  if (once('runes', REV.open + .2)) for (const r of g.runes || []) glowSpots.push({ x: r[0], y: r[1], z: r[2], c: 1, ph: r[2] * 2.3 });
  if (once('s2', REV.open + 1)) say('끝없이 내려가는 균열이에요. 아래로 갈수록 더 센 것들이 기다려요.', 2.6);
  if (t >= REV.end) finish(R);
}
function finish(R, cut) {
  const g = R.g;
  G.riftRev = null; G.finCam = null; G.camEaseT = 1.2;
  if (typeof finCut === 'function') finCut(false);
  if (C) { C.riftSeen = 1; saveDirty = true; }
  if (g.crackMask) {   // 남은 풀잎을 뽑고 덮개를 걷어요
    const out = new Set(g.crackMask.pull.map(q => q[0]));
    if (out.size) { const keep = tufts.filter(q => !out.has(q)); tufts.length = 0; for (const q of keep) tufts.push(q); }
    g.crackMask = null;
  }
  if (g.crackGlow) { for (const s of g.crackGlow) glowSpots.push(s); g.crackGlow = null; }
  if (cut) return;
  toast(`균열 입구가 열렸어요<small>광장 동쪽 끝 · F로 균열 던전과 균열 상점 · 내려갈수록 세지고 보상도 좋아져요</small>`, 4.5);
  sound('quest_banner');
}
})();
