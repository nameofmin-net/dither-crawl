'use strict';
/* 하늘을 가른 용 아그나르 (12/2, 사용자가 보여 준 그림의 분위기만 참고한 새 디자인)
   프롤로그 동굴에서 횃불 든 주인공을 태운 그 용이, 마지막 보스 '틈을 지키는 것'이 처음 쓰러질 때 틈에서 불려 내려와요.
   검은 숯빛 초록 비늘 갑옷을 두른 긴 뱀 같은 몸(마디마다 등판·배판), 등줄기를 따라 뼈빛 가시, 뿔이 왕관처럼 둘러선 머리,
   보랏빛 눈, 틈의 어둠이 뚝뚝 떨어지는 보라 입, 찢긴 막 날개 둘, 긴 발톱 앞발, 끝이 말린 긴 꼬리.
   이 파일: drawVoidDragon(용 그림 · 프롤로그와 보스전이 같이 씀), 프롤로그 용(drawProDragon), 보스전 용(updateDragon·drawDragonBoss),
   마지막 보스의 흐름(finaleFold → 용 → finaleMerge → 참모습)과 참모습의 흔적(rwTrueMarks).
   game.js 뒤에 읽혀요(index·gallery·train). game.js는 window.* 가 있을 때만 불러요. */

// ── 색 ──────────────────────────────────────────────────────────────
const DR_C = {
  sc: [44, 56, 49], scD: [30, 38, 34], plate: [64, 78, 67], plateL: [84, 98, 84], belly: [96, 106, 92],
  horn: [118, 120, 108], hornL: [168, 168, 152], claw: [26, 26, 30], tooth: [226, 220, 200],
  memb: [40, 47, 44], membD: [27, 32, 31], membL: [58, 66, 60],
  vio: [176, 78, 255], vioH: [238, 198, 255], vioD: [84, 30, 140],
};
const DR_VPAL = ['#12061f', '#341059', '#5a1d96', '#8a3ce0', '#b86cff', '#e4c4ff', '#ffffff'];   // 틈의 보라 (pixelfx 팔레트)
const drAdd = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const drMix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const drNorm = a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
const drCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ── 자세 기본값 (몸 좌표: f 앞 · s 옆 · h 높이, 단위는 칸 × K) ─────────────────────
// hov 몸 높이 · rear 목을 세운 높이 · headF 머리가 가슴에서 앞으로 · pitch 고개(+ 아래) · jaw 입 · ch 숨 모으기 · amp 몸 물결 ·
// wing 날개 펼침 · beat 날갯짓 박자(라디안) · flap 날갯짓 크기 · curl 꼬리 말림 · reach 앞발 뻗기 · slump 땅에 엎드림 · spin 꼬리 휘두르기(몸 돌림)
const DR_WSPAN = 1.6, DR_WCHORD = 1.3, DR_WTH = 1.3;   // 날개 크기: 폭(바깥으로) · 너비(뒤로) · 뼈 굵기 배율
const DR_POSE = { hov: 1.7, rear: 2.5, headF: 2, pitch: .3, jaw: .25, ch: 0, amp: .55, wing: .75, flap: .6, curl: 1, reach: 0, slump: 0, lean: 0, eye: 1 };

// 용 한 마리 그리기. D: { x, y, z0, yaw(몸), look(머리가 보는 쪽, 세상 각도), K, t, P(자세), ph(몸 물결 위상), beat, fl(맞은 번쩍임), warn, k(쓰러져 줄어듦 1→0), ghost }
// 돌려줌: { mouth, head, chest, fwd } (세상 좌표) — 숨결 광선·불빛이 쓰는 곳
function drawVoidDragon(D) {
  const P = D.P, K = D.K, t = D.t, fl = !!D.fl, k = D.k == null ? 1 : D.k, warn = !!D.warn;
  const cy = Math.cos(D.yaw), sy = Math.sin(D.yaw), z0 = D.z0 || 0;
  const W = (f, s, h) => [D.x + (cy * f - sy * s) * K, D.y + (sy * f + cy * s) * K, z0 + h * K * k];
  const Wv = v => W(v[0], v[1], v[2]);
  const col = c => fl ? FLASH : c, M = m => fl ? 'solid' : m;
  const ball = (v, r, c, m = 'lacq') => { const w = Wv(v); sphere(w[0], w[1], w[2], r * K * k, col(c), M(m)); };
  const tube = (a, b, r0, r1, c, m = 'lacq') => taper(Wv(a), Wv(b), r0 * K * k, r1 * K * k, col(c), M(m));
  const pp = v => partProj(Wv(v), 0);
  const vioC = warn ? [255, 110, 170] : DR_C.vio, vioH = warn ? [255, 210, 230] : DR_C.vioH;
  // 머리: 몸이 향한 쪽에서 look까지 (목이 돌 수 있는 만큼만)
  const la = clamp(angDiff(D.look == null ? D.yaw : D.look, D.yaw), -1.35, 1.35), ca = Math.cos(la), sa = Math.sin(la);
  const pit = P.pitch, cp = Math.cos(pit), sp = Math.sin(pit);
  const hov = P.hov, slump = P.slump || 0;
  const chest = [0, 0, Math.max(.62, hov + .2 - slump * (hov - .55))];
  const fwd = [ca * cp, sa * cp, -sp], side = [-sa, ca, 0], up = [ca * sp, sa * sp, cp];
  const HD = [P.headF * ca, P.headF * sa, Math.max(.55, chest[2] + P.rear * (1 - slump * .78))];
  const HS = D.HS || 1.3;   // 머리 크기
  const Hp = (f, s, h) => { f *= HS; s *= HS; h *= HS; return [HD[0] + fwd[0] * f + side[0] * s + up[0] * h, HD[1] + fwd[1] * f + side[1] * s + up[1] * h, HD[2] + fwd[2] * f + side[2] * s + up[2] * h]; };
  // ── 등뼈: 목(베지어) + 몸·꼬리(물결치며 뒤로, 끝은 말림) ──
  const sp0 = [];
  { const P0 = Hp(-.42, 0, -.02), fh = [ca, sa, 0], P1 = [P0[0] - fh[0] * 1.05, P0[1] - fh[1] * 1.05, P0[2] - .5], P3 = chest, P2 = [chest[0] + 1.3, 0, chest[2] + Math.max(.3, P.rear * .28)];
    for (let i = 0; i <= 8; i++) { const u = i / 8, a = 1 - u; sp0.push({ p: [a * a * a * P0[0] + 3 * a * a * u * P1[0] + 3 * a * u * u * P2[0] + u * u * u * P3[0], a * a * a * P0[1] + 3 * a * a * u * P1[1] + 3 * a * u * u * P2[1] + u * u * u * P3[1], a * a * a * P0[2] + 3 * a * a * u * P1[2] + 3 * a * u * u * P2[2] + u * u * u * P3[2]], r: lerp(.32, .62, u * u), neck: true, u }); } }
  { const N = 34, ds = .31, ph = D.ph || 0; let x = chest[0], y = chest[1];
    const spin = P.spin || 0;   // 꼬리 휘두르기: 꼬리 쪽일수록 더 많이 돌아 몸이 둥글게 감겨요
    for (let i = 1; i <= N; i++) {
      const v = i / N, cur = v > .74 ? ((v - .74) / .26) ** 2 * 2.9 * P.curl : 0;
      const a = Math.PI + P.amp * Math.sin(v * 6.6 - ph) * Math.min(1, v * 2.2) + cur + spin * v * v;
      x += Math.cos(a) * ds; y += Math.sin(a) * ds;
      const r = (.7 + .12 * Math.sin(Math.min(1, v / .28) * Math.PI)) * Math.pow(1 - v, .8) + .05;
      let h = lerp(chest[2], Math.max(.3, hov * .62), Math.min(1, v * 1.5)) + .32 * Math.sin(v * 5.2 - ph * .8 + 1) * Math.min(1, v * 3) * (1 - slump);
      h = Math.max(h, r * .9);
      sp0.push({ p: [x, y, h], r, v });
    }
  }
  const pts = sp0, NB = pts.length;
  // 그림자: 몸 아래 땅에 길게
  if (k > .2 && !D.noShadow) for (let i = 9; i < NB; i += 3) { const q = Wv(pts[i].p); castShadow(q[0], q[1], q[2], pts[i].r * K * 1.1, 1, .4); }
  if (k > .2 && !D.noShadow) { const q = Wv(HD); castShadow(q[0], q[1], q[2], .5 * K, 1, .4); }
  // ── 몸: 관(어두운 비늘) 위에 마디마다 등판·배판, 등줄기 가시 ──
  const dirAt = i => { const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(NB - 1, i + 1)].p; return drNorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
  for (let i = 0; i < NB - 1; i++) { const A = pts[i], B = pts[i + 1]; tube(A.p, B.p, A.r * .94, B.r * .94, i % 2 ? DR_C.scD : DR_C.sc, 'lacq'); }
  const spikeTips = [];
  for (let i = 1; i < NB; i++) {
    const A = pts[i], d = dirAt(i), sd = drNorm(drCross([0, 0, 1], d)), upv = drNorm(drCross(d, sd)), r = A.r;   // upv: 등 쪽(몸을 따라 돈 위)
    ball(drAdd(A.p, upv, r * .36), r * .74, i % 2 ? DR_C.plate : DR_C.plateL, 'lacq');   // 등판
    if (A.neck || i < 16) ball(drAdd(A.p, upv, -r * .4), r * .7, DR_C.belly, 'shell');   // 배판 (목을 세우면 보여요)
    if (i % 2 === 0 && A.v != null && A.v < .86 || A.neck && i % 2 === 1 && i > 1) {   // 등 가시: 어깨가 가장 크고 꼬리로 갈수록 작게
      const v = A.v == null ? .05 : A.v, L = (A.neck ? .32 : .62 * (1 - v) ** 1.2 + .08), root = drAdd(A.p, upv, r * .9), back = d.map(x => -x);
      const tip = drAdd(drAdd(root, upv, L), back, L * .75);
      tube(root, tip, Math.max(.04, r * .22), .012, i % 4 === 0 ? DR_C.hornL : DR_C.horn, 'lacq'); spikeTips.push(tip);
      if (!A.neck && v < .5) for (const s2 of [-1, 1]) tube(drAdd(A.p, sd, s2 * r * .78), drAdd(drAdd(drAdd(A.p, sd, s2 * (r * .78 + L * .35)), back, L * .5), upv, L * .12), r * .12, .01, DR_C.horn, 'lacq');   // 옆 가시
    }
    if (!fl && i % 2 === 0 && A.r * K * S > 4) {   // 비늘 줄: 마디 사이 어두운 금
      const q = partProj(Wv(drAdd(A.p, upv, r * .55)), r * .7 * K * k); if (q.rp > 3) { const o = q.rp * .55 | 0, row = []; for (let x2 = -o; x2 <= o; x2++) row.push([q.sx + x2, q.sy + Math.round(Math.abs(x2) * .35)]); dotsOn(q, row, rgb(20, 26, 24)); }
    }
  }
  // 꼬리 끝: 뾰족한 뼈 날 셋
  { const A = pts[NB - 1], d = dirAt(NB - 1); for (const [o, L] of [[0, .55], [.6, .38], [-.6, .38]]) { const dd = drNorm([d[0] + side[0] * o * .3 - d[1] * o, d[1] + d[0] * o, d[2] + .15]); tube(A.p, drAdd(A.p, dd, L), .07, .01, DR_C.hornL); } }
  // ── 앞발: 가슴 아래 둘, 길고 휜 발톱 넷 ──
  const reach = P.reach || 0;
  for (const s2 of [-1, 1]) {
    const sh = [chest[0] + .12, s2 * .4, chest[2] - .14], tgt = slump > .5 ? [chest[0] + .9, s2 * .7, .12] : [chest[0] + .62 + reach * 1.05, s2 * (.5 - reach * .1), chest[2] - .82 + reach * .55 + Math.sin(t * 1.6 + s2) * .05];
    const ik = rwIK(sh, tgt, .7, .64, [-.5, s2 * .5, -.25]);
    tube(sh, ik.el, .26, .19, DR_C.sc, 'lacq'); ball(ik.el, .19, DR_C.plate, 'lacq'); tube(ik.el, ik.wr, .18, .13, DR_C.scD, 'lacq');
    tube(ik.el, drAdd(ik.el, [-.32, s2 * .12, .14]), .06, .01, DR_C.horn);   // 팔꿈치 가시
    const hd = ik.wr; ball(hd, .16, DR_C.sc, 'lacq');
    const fdir = drNorm([ik.u[0] + .3, ik.u[1], ik.u[2] - .2]), curl = slump > .5 ? .2 : .55 - reach * .35;
    for (let c = 0; c < 4; c++) { const o = (c - 1.5) * .28, d1 = drNorm([fdir[0] - s2 * o * .15, fdir[1] + o, fdir[2]]), j1 = drAdd(hd, d1, .2), d2 = drNorm([d1[0], d1[1], d1[2] - curl]);
      tube(hd, j1, .075, .055, DR_C.scD); tube(j1, drAdd(j1, d2, .34), .06, .006, DR_C.claw, 'lacq'); }
  }
  // ── 날개: 어깨 뒤에서 팔뼈·손목·손가락뼈 넷, 그 사이 찢긴 막 (fillTriZ로 깊이 비교) ──
  const wingTips = [];
  { const wsp = P.wing, beat = D.beat || 0, sb = Math.sin(beat), root = [chest[0] - .3, 0, chest[2] + .32];
    const fa = P.flap * (sb > 0 ? sb : sb * .6);   // 날개가 커서 내려치기는 덜 깊게
    const SPN = DR_WSPAN, CHD = DR_WCHORD, TH = DR_WTH;   // 12/3 날개를 몸에 맞게 크게: 펼친 폭이 몸·꼬리 길이보다 길게
    const flo = .3 - z0 / (K * k || 1), FM = .7;   // 바닥: 날개 끝이 땅 밑으로 들어가지 않고 땅 위에 눕듯 휘어요
    for (const s2 of [-1, 1]) {
      const fold = .3 + .7 * wsp, R0 = [root[0], s2 * .36, root[2] + .05];
      const wp = (a, b, bend = 0) => { const al = .25 + fa + bend * Math.sin(beat - .7) * P.flap - (1 - wsp) * .55, ca2 = Math.cos(al), sa2 = Math.sin(al);   // 날개 판 위 (a 바깥, b 뒤) → 몸 좌표
        let z = R0[2] + a * fold * sa2 + (1 - wsp) * b * .25; if (z < flo + FM) z = flo + FM * Math.exp((z - flo - FM) / FM);
        return [R0[0] - b, R0[1] + s2 * a * fold * ca2, z]; };
      const el = wp(1.05 * SPN, -.25 * CHD, .1), wr = wp(2.25 * SPN, .25 * CHD, .25);
      const F = [[4.7, 1.0], [4.0, 2.3], [3.05, 3.15], [1.95, 3.45]].map(([a, b], n) => { a *= SPN; b *= CHD; return [wp(a * .55 + SPN, b * .5 + .2, .45 + n * .1), wp(a, b, .9 + n * .15)]; });   // 손가락: 가운데 마디 · 끝
      const ti = Math.min(NB - 1, 19), tail = drAdd(pts[ti].p, [0, 0, pts[ti].r * .6]);   // 막의 안쪽 끝은 몸통 뒤쪽(꼬리 시작)
      tube(R0, el, .13 * TH, .1 * TH, DR_C.scD); tube(el, wr, .1 * TH, .075 * TH, DR_C.scD); ball(el, .1 * TH, DR_C.plate, 'plate');
      tube(wr, drAdd(wr, [.05, s2 * .05, .32 * TH]), .06 * TH, .01, DR_C.hornL);   // 엄지 발톱
      for (const [m, e] of F) { tube(wr, m, .06 * TH, .045 * TH, DR_C.scD); tube(m, e, .045 * TH, .015 * TH, DR_C.scD); }
      // 막
      const PR = v => { let w = Wv(v); if (BODY) w = BODY(w[0], w[1], w[2], 1); if (MOBSCALE) { const M = MOBSCALE; w = [M.x + (w[0] - M.x) * M.k, M.y + (w[1] - M.y) * M.k, w[2] * M.k]; } const q = project(w[0], w[1], w[2]); return [q.sx, q.sy, q.d]; };   // 몸과 같이 휘고 커지게
      const tri = (A, B, Cc, edge) => {   // edge: B–C 사이가 바깥 가장자리 (가운데가 처지고 찢겨요)
        const a = PR(A), b = PR(B), c = PR(Cc);
        fillTriZ([a[0], a[1], 0, 0, a[2] - .05], [b[0], b[1], 1, 0, b[2] - .05], [c[0], c[1], 0, 1, c[2] - .05], (u, v, ix, iy) => {
          const s3 = u + v, e3 = s3 > 1e-3 ? u / s3 : .5;
          if (edge) { const sag = .2 * Math.sin(Math.PI * e3) + .05 * Math.sin(e3 * 23 + s2) + (hash(ix >> 1, iy >> 2) < .5 ? .02 : 0); if (s3 > 1 - sag) return 0;
            if (s3 > .55 && hash((ix >> 1) + s2 * 7, iy >> 1) < .03) return 0; }
          if (fl) return rgb(...FLASH);
          const bd = BAYER[(iy & 3) * 4 + (ix & 3)], lit = s3 * .8 + (edge ? .2 : 0);
          if (edge && s3 > .88 - .2 * Math.sin(Math.PI * e3)) return rgb(...(bd < .3 ? DR_C.vioD : DR_C.membL));   // 가장자리: 보랏빛이 비쳐요
          return rgb(...(bd < lit * .55 ? DR_C.membL : bd < lit + .25 ? DR_C.memb : DR_C.membD));
        });
      };
      for (let n = 0; n < F.length - 1; n++) { tri(wr, F[n][0], F[n + 1][0], false); tri(F[n][0], F[n][1], F[n + 1][1], true); tri(F[n][0], F[n + 1][1], F[n + 1][0], false); }
      tri(R0, el, wr, false); tri(R0, wr, F[3][0], false); tri(F[3][0], F[3][1], tail, true); tri(R0, F[3][0], tail, false);
      wingTips.push(Wv(F[0][1]));
    }
  }
  // ── 머리 ──
  const hball = (v, r, c, m) => ball(v, r * HS, c, m), htube = (a, b, r0, r1, c, m) => tube(a, b, r0 * HS, r1 * HS, c, m);
  const jaw = clamp(P.jaw, 0, 1.2), ja = jaw * .62;
  hball(Hp(-.12, 0, .04), .38, DR_C.sc); hball(Hp(.18, 0, .14), .3, DR_C.plate);   // 뒤통수 · 이마 판
  htube(Hp(.12, 0, .02), Hp(1.0, 0, -.04), .27, .13, DR_C.sc); hball(Hp(1.02, 0, -.03), .13, DR_C.scD);   // 윗주둥이
  htube(Hp(.3, 0, .2), Hp(.95, 0, .06), .12, .05, DR_C.plateL);   // 콧등 판
  for (const s2 of [-1, 1]) { hball(Hp(.42, s2 * .19, .17), .11, DR_C.plate);   // 눈두덩
    htube(Hp(.4, s2 * .2, .24), Hp(-.05, s2 * .3, .42), .07, .012, DR_C.hornL); }   // 눈썹 가시
  // 아래턱: 머리 뒤쪽 경첩에서 ja만큼 벌어져요
  const jw = (f, s2, h) => { const f0 = f - .02, h0 = h + .18; return Hp(.02 + f0 * Math.cos(ja) + h0 * Math.sin(ja), s2, -.18 - f0 * Math.sin(ja) + h0 * Math.cos(ja)); };
  htube(jw(0, 0, -.06), jw(.9, 0, -.1), .2, .09, DR_C.scD); htube(jw(.15, 0, -.15), jw(.75, 0, -.17), .13, .06, DR_C.belly, 'shell');
  // 이빨
  for (const s2 of [-1, 1]) for (let n = 0; n < 4; n++) { const f = .45 + n * .16;
    htube(Hp(f, s2 * (.13 - n * .015), -.1), Hp(f + .01, s2 * (.12 - n * .015), -.24 - (n === 0 ? .06 : 0)), .03, .006, DR_C.tooth, 'solid');
    htube(jw(f - .05, s2 * (.1 - n * .012), -.04), jw(f - .04, s2 * (.1 - n * .012), .08 + (n === 0 ? .05 : 0)), .026, .005, DR_C.tooth, 'solid'); }
  // 입 속: 틈의 어둠이 차올라 빛나요 (숨을 모으면 더 크게)
  const mouth = Hp(.72, 0, -.16 - jaw * .1), chg = P.ch || 0;
  if (jaw > .12 || chg > 0) { const w = Wv(mouth), r = (.1 + jaw * .1 + chg * .22) * K * k * HS; sphere(w[0], w[1], w[2], r, fl ? FLASH : chg > .5 ? vioH : vioC, fl ? 'solid' : 'glow'); }
  // 뿔 왕관: 뒤로 휜 큰 뿔 둘 + 옆으로 펼친 뿔 다섯씩 + 턱 가시
  const crown = [];
  for (const s2 of [-1, 1]) {
    const r0 = Hp(-.2, s2 * .17, .3), m = Hp(-.75, s2 * .3, .62), tp = Hp(-1.3, s2 * .36, .66);
    htube(r0, m, .11, .07, DR_C.horn); htube(m, tp, .07, .012, DR_C.hornL); crown.push(tp);
    for (let n = 0; n < 5; n++) { const a = -.2 + n * .34, L = .62 - n * .07, root = Hp(-.3 + n * .06, s2 * (.26 + n * .03), .2 - n * .1), tip = Hp(-.3 - Math.cos(a) * L, s2 * (.3 + Math.sin(.4 + n * .25) * L * .9), .2 - n * .1 + Math.sin(-a) * L * .5);
      htube(root, tip, .055, .008, n % 2 ? DR_C.horn : DR_C.hornL); }
    for (let n = 0; n < 3; n++) htube(jw(.15 + n * .2, s2 * .16, -.12), jw(-.05 + n * .2, s2 * .34, -.3), .04, .006, DR_C.horn);   // 턱 가시
  }
  for (let n = 0; n < 3; n++) htube(Hp(.0 - n * .2, 0, .36 - n * .03), Hp(-.25 - n * .22, 0, .62 - n * .05), .05, .008, DR_C.hornL);   // 정수리 가시
  // 눈: 보랏빛 (번쩍임·지침에 따라)
  const eyeOn = P.eye == null ? 1 : P.eye, eyes = [];
  for (const s2 of [-1, 1]) { const e3 = Hp(.5, s2 * .2, .11); eyes.push(e3); const w = Wv(e3); if (eyeOn > .05) sphere(w[0], w[1], w[2], .065 * HS * K * k * (.6 + .4 * eyeOn), fl ? FLASH : eyeOn < .5 ? DR_C.vioD : vioC, fl ? 'solid' : 'glow'); }
  if (!fl && eyeOn > .5) for (const e3 of eyes) { const q = pp(e3), back = pp(drAdd(e3, fwd, -.35)); zLine(q, { sx: lerp(q.sx, back.sx, 1), sy: lerp(q.sy, back.sy, 1) - 1, d: q.d + .2 }, rgb(...(warn ? [255, 150, 200] : [196, 120, 255])), 1, .3); }   // 눈빛 꼬리
  if (!fl) for (const s2 of [-1, 1]) { const q = pp(Hp(1.05, s2 * .07, .04)); zLine(q, q, rgb(...vioC), 1, .3); }   // 콧구멍
  // 떨어지는 보라: 아래턱 끝·입가에서 늘어지는 줄과 방울
  if (!fl && k > .5) {
    const drips = [[.85, 0], [.62, .11], [.62, -.11], [.4, .14]];
    drips.forEach(([f, s2], n) => { const a = jw(f, s2, -.08), L = (.18 + .22 * ((Math.sin(t * 1.7 + n * 2.1) + 1) / 2)) * (.6 + jaw * .7 + chg);
      let p0 = pp(a); const segs = 4; for (let j = 1; j <= segs; j++) { const q = pp(drAdd(a, [0, 0, -L * j / segs]));
        zLine(p0, q, rgb(...(j === segs ? vioH : j > 2 ? vioC : DR_C.vioD)), j < 3 ? 2 : 1, .2); p0 = q; }
      if (D.drip && Math.random() < .05 + chg * .2) { const w = Wv(drAdd(a, [0, 0, -L])); D.drip(w, n); } });
  }
  const res = { mouth: Wv(mouth), head: Wv(HD), chest: Wv(chest), fwd: [cy * fwd[0] - sy * fwd[1], sy * fwd[0] + cy * fwd[1], fwd[2]], wingTips, eyes: eyes.map(Wv), crown: crown.map(Wv), tail: Wv(pts[NB - 1].p), spine: pts.map(q => Wv(q.p)), spikes: spikeTips.map(Wv) };
  return res;
}
window.drawVoidDragon = drawVoidDragon;

// 방울: 떨어지는 보라 한 방울 (땅에 닿으면 작게 튀어요)
function drDrop(w) { G.sparks.push({ x: w[0], y: w[1], z: w[2], vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, vz: -2.6, t: 0, life: Math.max(.25, w[2] / 7), color: Math.random() < .3 ? DR_C.vioH : DR_C.vio, small: true }); }

// ── 프롤로그: 동굴 안쪽 벽 아래 똬리를 틀고 잠든 용이 깨어 목을 세우고, 날개를 펴고, 보라 숨을 모았다 내뿜어요 ──
function drawProDragon() {
  const P = G.pro, D = P && P.dragon, p = G.player; if (!D || !p) return;
  const r = P.rise, t = G.time, ch = P.ch || 0;
  if (D.f == null) D.f = Math.atan2(p.y - D.y, p.x - D.x);
  const K = P.K || (P.S ? P.S / 3.2 * 1.75 : 1.75);
  const roar = P.phase === 'fight' ? Math.max(0, Math.sin(t * 1.1)) ** 6 : 0; P.roar = roar;
  const breath = P.phase === 'breath', charge = P.phase === 'charge';
  const pose = { ...DR_POSE,
    hov: .5 + r * 1.35 + Math.sin(t * 1.3) * .1 * r, rear: .5 + r * 2.4 + ch * .5 + roar * .3, headF: 1.3 + r * .7 - ch * .45 + (breath ? .35 : 0) + roar * .25,
    pitch: lerp(.75, .35, r) - ch * .55 + (breath ? .25 : 0) - roar * .35, jaw: breath ? 1.15 : charge ? .35 + ch * .6 : .14 + roar * .9,
    ch, amp: .75 - r * .2, wing: r * (charge ? 1 : .9), flap: r * (charge ? .75 : .5), curl: 1.2, reach: roar * .6, eye: r > .15 ? 1 : 0 };
  const beatHz = charge ? 6 : breath ? 3.2 : 2.4;
  P.beat = (P.beat || 0) + beatHz * (G.paused ? 0 : 1 / 60);
  const out = drawVoidDragon({ x: D.x, y: D.y, z0: 0, yaw: D.f, look: Math.atan2(p.y - D.y, p.x - D.x), K, t, P: pose, ph: t * .7, beat: P.beat, drip: drDrop });
  P.mouth = out.mouth; P.chestZ = out.chest;
  if (G.pro === P && !window.GALLERY) {
    if (roar > .9 && !P.roared) { P.roared = true; sound('dragon_roar', .7); sound('growl', .6); G.shake = Math.max(G.shake, .35); fsQuake('v', 3, .5, 10); } if (roar < .2) P.roared = false;
    const beat = Math.sin(P.beat); if (beat < -.95 && !P.gust && r > .5) { P.gust = true; G.shake = Math.max(G.shake, .16);   /* 날갯바람: each downbeat throws a ring of grit off the floor */
      for (let k2 = 0; k2 < 26; k2++) { const a = k2 / 26 * 6.283, d = 2 + Math.random() * 3; G.sparks.push({ x: D.x + Math.cos(a) * d, y: D.y + Math.sin(a) * d, z: .1, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, vz: .8, t: 0, life: .5, color: [110, 118, 104], small: true }); } }
    if (beat > 0) P.gust = false;
  }
}
window.drawProDragon = drawProDragon;

// ════════════════════════════════════════════════════════════════════════════
// 보스전 · 하늘을 가른 용 아그나르 — 틈을 지키는 것이 처음 쓰러지면 틈에서 불려 내려와요
// 기술: 할퀴기(앞 부채꼴) · 꼬리 휘감기(몸 둘레 고리, 몸에 바짝 붙으면 안전) · 보라 숨결(입에서 땅까지 휩쓰는 줄기, 지나간 자리에 어둠 웅덩이)
//       · 어둠 침 뱉기(떨어지는 자리마다 웅덩이) · 내리꽂기(날아올라 그림자를 쫓다가 몸으로 쾅) · 대표기 하늘 가르기(평행한 보라 줄)
// ════════════════════════════════════════════════════════════════════════════
const DRB_K = 1.35, DRB_ROOM = 10.5;   // 보스전 용 크기(프롤로그 1.75보다 작게, 방 안에서 한눈에) · 방 가운데에서 움직이는 반경
const DR_HP = 34, RIFT_HP_TRUE = 36;   // 체력(지역 보스 30 기준 배율): 틈을 지키는 것 첫 모습 36(game.js populate) → 용 34 → 참모습 36
const DR_BEAM_LEN = 9.5, DR_BEAM_W = .95, DR_BEAM_ARC = 1.9, DR_DIVE_R = 3.3, DR_COL = [196, 120, 255];
const drTempo = e => e.raged ? BOSS_RAGE : BOSS_TEMPO;
const drMouth = e => (e.dr && e.dr.mouth) || e.heartW || [e.x + Math.cos(e.yaw) * 2.6, e.y + Math.sin(e.yaw) * 2.6, 5];
function drRoom(e) { const g = G.door && G.door.g, R0 = g && g.room; return R0 ? { x: R0.x, y: R0.y, r: Math.min(DRB_ROOM, R0.r - 3) } : { x: e.hx ?? e.x, y: e.hy ?? e.y, r: DRB_ROOM }; }
function spawnDragon(x, y, z, lvl, rm) {
  spawnEnemy('boss', x, y, lvl);
  const e = G.enemies[G.enemies.length - 1];
  e.hp = e.maxHp = Math.round(e.maxHp * DR_HP / 30);
  Object.assign(e, { kind: 'dragon', bossId: 'dragon', r: 1.7, noclip: true, state: 'descend', awake: true, wokeAt: G.time, hx: rm.x, hy: rm.y, cd: 1.4, jz: z, camZ: 3, skyCd: 8, phase: 2, dr: { beat: 0, ph: 0 } });
  return e;
}
function drRec(e, T) { e.state = 'rec'; e.t = T; e.cd = (e.raged ? .8 : 1.2) + Math.random() * .7; }
// 다음 기술 고르기: 가까우면 할퀴기·꼬리, 중간이면 숨결·침·내리꽂기, 멀면 내리꽂기. 같은 기술을 두 번 잇지 않아요
function drPick(e, dist, a) {
  const tp = drTempo(e), p = G.player;
  let pool = e.skyCd <= 0 ? ['sky'] : dist < 4.6 ? ['claw', 'claw', 'tail', 'spit'] : dist < 9.5 ? ['breath', 'breath', 'spit', 'dive'] : ['dive', 'dive', 'spit', 'breath'];
  if (pool.length > 1) pool = pool.filter(m => m !== e.lastMv);
  const mv = pool[Math.floor(Math.random() * pool.length)]; e.lastMv = mv; e.atkA = a;
  if (mv === 'claw') {
    e.state = 'clawW'; e.t = .8; e.yaw = a;
    sigAdd(e, { shape: 'cone', x: e.x, y: e.y, a, arc: 1.9, len: 5.4, T: .8 / tp, col: DR_COL, mul: 2.6, fx: { warn: 'shadow-tendrils', boom: ['claw-swipe', 'dark-explosion'] } });
    bossVoice(e, 'grunt'); sound('boss_lift', .6);
  } else if (mv === 'tail') {
    e.state = 'tailW'; e.t = .95;
    sigAdd(e, { shape: 'donut', x: e.x, y: e.y, r0: 1.8, r1: 5.6, T: .95 / tp, col: DR_COL, mul: 2.4, fx: { warn: 'curse', boom: ['smoke-bomb', 'dark-explosion'] } });
    bossVoice(e, 'grunt'); sound('boss_lift', .5); setStatus('꼬리가 휘감는다 · 몸에 바짝 붙어요!', 1.6);
  } else if (mv === 'breath') {
    const dir = Math.random() < .5 ? -1 : 1;
    Object.assign(e, { state: 'breathW', t: 1.1, a0: a - dir * DR_BEAM_ARC / 2, a1: a + dir * DR_BEAM_ARC / 2, sweeps: e.raged ? 2 : 1, bState: 'w' });
    bossVoice(e, 'grunt'); sound('sk_charge', .9); sound('growl', .6); setStatus('보라 숨결 · 휩쓰는 반대쪽으로!', 1.8);
  } else if (mv === 'spit') {
    e.state = 'spitW'; e.t = .5; sound('sk_dark', .5); bossVoice(e, 'grunt');
  } else if (mv === 'dive') {
    e.state = 'diveW'; e.t = .55; bossVoice(e, 'roar', .9); sound('boss_lift', .7); setStatus('용이 날아오른다 · 빨간 고리 밖으로!', 1.8);
  } else if (mv === 'sky') drSky(e, Math.atan2(p.y - e.y, p.x - e.x));
}
// 대표기 하늘 가르기: 날아올라 포효하면 방을 가로지르는 보라 줄 다섯이 두 번에 나눠 떨어져요 (줄 사이가 안전)
function drSky(e, a) {
  const p = G.player, tp = drTempo(e), n = 5, gap = 2.4, ca = Math.cos(a), sa = Math.sin(a), off = (Math.random() - .5) * gap;
  for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * gap + off;
    sigAdd(e, { shape: 'line', x: p.x - ca * 11 - sa * o, y: p.y - sa * 11 + ca * o, a, len: 22, w: .8, T: (1.45 + (k & 1) * .65) / tp * 1.2, col: DR_COL, mul: 2.6, fx: { warn: 'curse', boom: ['dark-explosion', 'implosion'] } }); }
  e.state = 'skyW'; e.t = 2.3; e.skyCd = e.raged ? 9 : 12; e.yaw = a;
  toast(`${bossOf(e).name}<small>하늘 가르기 · 보라 줄 사이로!</small>`, 1.8); sound('sig_warn'); e._voxR = -9; bossVoice(e, 'roar', 1.05); sound('dragon_roar', .6);
  fsQuake('v', 3, .5, 10); fsFocus(e.x, e.y, 4, { life: .35, n: 26, al: .45 }); e.flash = Math.max(e.flash || 0, .12);
}
// 숨 모으기: 둘레의 보라 불티가 입으로 빨려 들어요
function drCharge(e, dt) {
  const M = drMouth(e);
  if (Math.random() < dt * 34) { const a = Math.random() * 6.283, b = (Math.random() - .5) * 2, d = 1.8 + Math.random() * 1.6, L = .36;
    G.sparks.push({ x: M[0] + Math.cos(a) * d, y: M[1] + Math.sin(a) * d, z: Math.max(.2, M[2] + b * d * .5), vx: -Math.cos(a) * d / L, vy: -Math.sin(a) * d / L, vz: -b * d * .5 / L, t: 0, life: L, color: Math.random() < .3 ? DR_C.vioH : DR_C.vio, small: true, float: true }); }
  G.shake = Math.max(G.shake, .05);
}
function drBreathOn(e) {
  const M = drMouth(e); e.bAnc = { x: M[0], y: M[1] }; e.bTick = 0; e.pTick = .1; e.bState = 'on'; e.bOnT = G.time;
  e.bpf = pfx('fire-breath', M[0], M[1], { z: M[2], r: 2, angle: .001, follow: e.bAnc, life: e.T * (e.sweeps || 1) + .3, light: 1, palette: DR_VPAL });
  sound('sk_beam_on', .8); sound('flame_roar', .8); e._voxR = -9; bossVoice(e, 'roar', .9); fsQuake('v', 2.4, .4, 16); padRumble(.5, .4, 300);
}
function drBreathOff(e) { if (e.bpf) { e.bpf.life = Math.min(e.bpf.life ?? e.bpf.t, e.bpf.t); e.bpf = null; } e.beam = null; e.bState = null; }
// 숨결 한 틱: 줄기 안이면 아프고 느려져요, 지나간 자리에 어둠 웅덩이, 불티·그을음, pixelfx 숨결은 입에서 땅 끝으로 겨눠요
function drBreathTick(e, dt, a) {
  const p = G.player, M = drMouth(e), ca = Math.cos(a), sa = Math.sin(a), ox = M[0], oy = M[1];
  e.bTick -= dt; e.pTick -= dt; e.beam = a;
  const along = (p.x - ox) * ca + (p.y - oy) * sa, across = Math.abs(-(p.x - ox) * sa + (p.y - oy) * ca);
  if (e.bTick <= 0 && along > -.6 && along < DR_BEAM_LEN && across < DR_BEAM_W && p.roll <= 0 && !G.over) { e.bTick = .22; hurtPlayer(hitDamage(e.lvl) * .8, ox, oy, e.lvl, false, 'boss'); p.chill = Math.max(p.chill || 0, .6); }
  if (e.pTick <= 0) { e.pTick = .17; const d = 2.6 + Math.random() * (DR_BEAM_LEN - 3), x = ox + ca * d + (Math.random() - .5) * .6, y = oy + sa * d + (Math.random() - .5) * .6; if (canStand(x, y, .3)) drPool(x, y, 1 + Math.random() * .25, e.lvl, e.raged ? 6 : 4.5); }
  for (let n = 0; n < 2; n++) if (Math.random() < dt * 26) { const d = Math.random() * DR_BEAM_LEN, w = (Math.random() - .5) * DR_BEAM_W * 1.6;
    G.sparks.push({ x: ox + ca * d - sa * w, y: oy + sa * d + ca * w, z: .15, vx: ca * 2.2 + (Math.random() - .5) * 2, vy: sa * 2.2 + (Math.random() - .5) * 2, vz: 1.4 + Math.random() * 2.6, t: 0, life: .4 + Math.random() * .35, color: [DR_C.vioH, DR_C.vio, DR_C.vioD][n + (Math.random() < .5 ? 1 : 0)], small: true, float: n === 1 }); }
  if (Math.random() < dt * 5 && G.dusts) { const d = 1 + Math.random() * DR_BEAM_LEN; G.dusts.push({ x: ox + ca * d, y: oy + sa * d, z: .05, vx: ca * .5, vy: sa * .5, t: 0, life: .8, r0: .14, r1: .34, c: [40, 26, 58] }); }
  if ((e.bSnd = (e.bSnd || 0) - dt) <= 0) { e.bSnd = .42; sound('flame_roar', .55); }
  G.shake = Math.max(G.shake, .09);
  const pf = e.bpf; if (pf && PFX.includes(pf)) {   // 입(공중) → 땅 끝: 화면에서 그 각도·길이로
    e.bAnc.x = ox; e.bAnc.y = oy; pf.z = M[2];
    const q0 = project(ox, oy, M[2]), q1 = project(ox + ca * DR_BEAM_LEN * .85, oy + sa * DR_BEAM_LEN * .85, 0), s2 = Math.atan2(q1.sy - q0.sy, q1.sx - q0.sx), o = pf.src.inst.options;
    o.flip = Math.cos(s2) < 0; o.angle = o.flip ? s2 + Math.PI : s2; pf.k = clamp(Math.hypot(q1.sx - q0.sx, q1.sy - q0.sy) / 105, .3, 1.8);
  }
}
// 어둠 웅덩이: 밟으면 느려지고 조금씩 아파요
function drPool(x, y, r, lvl, T) { const L = G.drVoids || (G.drVoids = []); L.push({ x, y, r, t: 0, T, lvl, tick: .3, ph: Math.random() * 6 }); if (L.length > 28) L.shift(); }
function drSpit(e, aim) {
  const p = G.player, M = drMouth(e);
  let tx = p.x + (p.vx || 0) * .25, ty = p.y + (p.vy || 0) * .25;
  if (!aim) { const a = Math.random() * 6.283, d = 1.4 + Math.random() * 2.6; tx = p.x + Math.cos(a) * d; ty = p.y + Math.sin(a) * d; }
  if (!canStand(tx, ty, .3)) { tx = p.x; ty = p.y; }
  (G.drOrbs || (G.drOrbs = [])).push({ x0: M[0], y0: M[1], z0: M[2], x1: tx, y1: ty, t: 0, T: .85, lvl: e.lvl, r: 1.45, arc: 2.4 });
  sound('sk_dark', .6); sound('sk_throw', .45);
}
function drOrbLand(o) {
  const p = G.player;
  pfx('dark-explosion', o.x1, o.y1, { r: 1.2, palette: DR_VPAL, light: .8 });
  sound('sig_boom_s', .55); bossImpact(o.x1, o.y1, .55, { snd: false, rocks: false, pfx: false });
  drPool(o.x1, o.y1, 1.15, o.lvl, 4.5);
  if (p.roll <= 0 && Math.hypot(p.x - o.x1, p.y - o.y1) < o.r && !G.over) hurtPlayer(hitDamage(o.lvl) * 1.8, o.x1, o.y1, o.lvl, true, 'boss');
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; G.sparks.push({ x: o.x1, y: o.y1, z: .3, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: 2 + Math.random() * 2, t: 0, life: .45, color: k & 1 ? DR_C.vioH : DR_C.vio, small: true }); }
}
function drDiveLand(e) {
  const p = G.player, x = e.tx, y = e.ty;
  bossImpact(x, y, 2.3, { pal: DR_VPAL }); shock(x, y, { r: DR_DIVE_R, col: DR_COL, n: 10, slam: true });
  pfx('dark-explosion', x, y, { r: 2.2, palette: DR_VPAL, light: .7 }); fsFocus(x, y, 1.5, { life: .3, n: 28, al: .5 }); G.flash = Math.max(G.flash || 0, .12);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + Math.random() * .4, d = 2.2 + Math.random() * .8, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (canStand(px, py, .3)) drPool(px, py, 1.05, e.lvl, e.raged ? 6 : 4.5); }
  if (p.roll <= 0 && Math.hypot(p.x - x, p.y - y) < DR_DIVE_R && !G.over) hurtPlayer(hitDamage(e.lvl) * 3, x, y, e.lvl, true, 'boss');
}
function updateDragon(e, dt, dx, dy, dist, spd) {
  const p = G.player, R = e.dr || (e.dr = { beat: 0, ph: 0 }), toP = Math.atan2(dy, dx), rm = drRoom(e);
  R.mv = 0;
  if (e.state === 'descend' || e.state === 'roar' || e.state === 'dead') return;   // 내려오는 동안·포효는 마지막 장면이 움직여요
  e.look = toP;
  const turn = (a, rate) => { e.yaw += clamp(angDiff(a, e.yaw), -rate * dt, rate * dt); };
  const keepIn = () => { const d = Math.hypot(e.x - rm.x, e.y - rm.y); if (d > rm.r) { e.x = rm.x + (e.x - rm.x) / d * rm.r; e.y = rm.y + (e.y - rm.y) / d * rm.r; } };
  const zTo = (z, k = 4) => { e.jz = lerp(e.jz || 0, z, 1 - Math.exp(-dt * k)); };
  e.skyCd = (e.skyCd ?? 8) - dt;
  if (e.state === 'chase') {   // 거리 5쯤을 두고 맴돌아요: 멀면 다가가고, 가까우면 옆으로 비켜 돌아요
    e.cd -= dt; zTo(0);
    const side = e.side || (e.side = Math.random() < .5 ? -1 : 1);
    let want = toP, sp = 0;
    if (dist > 6.8) sp = 2.6; else if (dist < 3.4) { want = toP + side * 2; sp = 2; } else { want = toP + side * 1.25; sp = 1; }
    if (Math.random() < dt * .2) e.side = -side;
    turn(want, 1.7);
    e.x += Math.cos(e.yaw) * sp * spd * dt; e.y += Math.sin(e.yaw) * sp * spd * dt; keepIn(); R.mv = sp * spd;
    if (e.cd <= 0 && !G.over) drPick(e, dist, toP);
    return;
  }
  if (e.state === 'clawW') { turn(e.atkA, 5); if (e.t <= 0) { e.state = 'claw'; e.t = .4; sound('sk_heavy', .8); sound('boss_whirl', .5); const a = e.atkA; bossImpact(e.x + Math.cos(a) * 3.2, e.y + Math.sin(a) * 3.2, 1, { pal: DR_VPAL, pfx: false }); } return; }
  if (e.state === 'claw') { if (e.t <= 0) drRec(e, .7); return; }
  if (e.state === 'tailW') { if (e.t <= 0) { e.state = 'tail'; e.t = .6; sound('boss_whirl', .9); sound('sk_whirl', .7); fsQuake('v', 2.6, .4, 14); } return; }
  if (e.state === 'tail') {   // 몸째 한 바퀴: 꼬리가 둘레를 쓸어요
    e.yaw += 6.283 / .6 * dt;
    if (Math.random() < dt * 30) { const a = e.yaw + Math.PI + (Math.random() - .5) * .6, d = 3 + Math.random() * 2.4; dustRing(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 2, .3, [110, 96, 140]); }
    if (e.t <= 0) drRec(e, .8); return;
  }
  if (e.state === 'breathW') { turn(e.atkA, 3.5); e.look = e.atkA; drCharge(e, dt); if (e.t <= 0) { e.state = 'breath'; e.T = 1.6; e.t = e.T; drBreathOn(e); } return; }
  if (e.state === 'breath') {
    const k = 1 - clamp(e.t / e.T, 0, 1), a = lerp(e.a0, e.a1, k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
    e.look = a; turn(a, 3); drBreathTick(e, dt, a);
    if (e.t <= 0) { if (e.sweeps > 1) { e.sweeps--; const a0 = e.a0; e.a0 = e.a1; e.a1 = a0; e.t = e.T; } else { drBreathOff(e); drRec(e, .8); } }
    return;
  }
  if (e.state === 'spitW') { turn(toP, 3); if (e.t <= 0) { e.state = 'spit'; e.n = e.raged ? 5 : 3; e.first = true; e.t = 0; } return; }
  if (e.state === 'spit') { turn(toP, 3); if (e.t <= 0) { if (e.n-- > 0) { drSpit(e, e.first); e.first = false; e.t = .22; e.jerk = G.time; } else drRec(e, .6); } return; }
  if (e.state === 'diveW') { zTo(0); turn(toP, 3); if (e.t <= 0) { e.state = 'diveUp'; e.t = .7; sound('leap_up', 1); sound('gust_blast', .6); dustRing(e.x, e.y, 16, 2.2, [120, 100, 160]); fsQuake('v', 2.5, .3, 14); } return; }
  if (e.state === 'diveUp') { zTo(7.5, 4.5); const k = 1 - Math.exp(-dt * 1.6); e.x = lerp(e.x, p.x, k); e.y = lerp(e.y, p.y, k); keepIn(); turn(toP, 3);
    if (e.t <= 0) { e.state = 'diveAim'; e.t = e.raged ? .85 : 1.05; e.tx = p.x; e.ty = p.y; sound('sig_warn', .7); } return; }
  if (e.state === 'diveAim') {   // 높이 떠서 그림자(빨간 고리)가 너를 쫓아요
    zTo(7.5, 4.5);
    const v = 6.2 * dt, d = Math.hypot(p.x - e.tx, p.y - e.ty); if (d > .01) { const m = Math.min(d, v); e.tx += (p.x - e.tx) / d * m; e.ty += (p.y - e.ty) / d * m; }
    { const d2 = Math.hypot(e.tx - rm.x, e.ty - rm.y); if (d2 > rm.r + 2) { e.tx = rm.x + (e.tx - rm.x) / d2 * (rm.r + 2); e.ty = rm.y + (e.ty - rm.y) / d2 * (rm.r + 2); } }
    const k = 1 - Math.exp(-dt * 3); e.x = lerp(e.x, e.tx, k); e.y = lerp(e.y, e.ty, k); turn(toP, 3);
    if (e.t <= 0) { e.state = 'diveDown'; e.t = .28; e.sx = e.x; e.sy = e.y; e.sz = e.jz; sound('leap_fall', 1); sound('sk_whoosh', .8); }
    return;
  }
  if (e.state === 'diveDown') { const u = clamp(1 - e.t / .28, 0, 1); e.x = lerp(e.sx, e.tx, u); e.y = lerp(e.sy, e.ty, u); e.jz = e.sz * (1 - u * u);
    if (e.t <= 0) { e.jz = 0; drDiveLand(e); drRec(e, 1.2); } return; }
  if (e.state === 'skyW') { zTo(3.2, 3); turn(toP, 2); if (e.t <= 0) drRec(e, .6); return; }
  if (e.state === 'rec') { zTo(0, 5); if (e.t <= 0) e.state = 'chase'; return; }
  e.state = 'chase';
}
window.updateDragon = updateDragon;

// 자세 목표 (상태마다). 그리기가 부드럽게 따라가요(snap이 크면 빠르게)
function drPose(e) {
  const st = e.state, t = G.time, R = e.dr, u = s => clamp(1 - e.t / s, 0, 1);
  const P = { ...DR_POSE, hov: 1.7 + Math.sin(t * 1.4) * .1, rear: 2.4, headF: 2, pitch: .3, jaw: .18 + Math.max(0, Math.sin(t * .9)) ** 8 * .5, ch: 0, amp: .5 + Math.min(.3, (R.mv || 0) * .08), wing: .8, flap: .5, curl: 1, reach: 0, slump: 0, spin: 0, eye: 1, beatHz: 2.4, snap: 6 };
  if (st === 'descend') Object.assign(P, { wing: 1, flap: .95, beatHz: 7, pitch: .55, rear: 1.9, amp: .9, jaw: .5 });
  else if (st === 'roar') Object.assign(P, { rear: 3.2, headF: 1.5, pitch: -.5, jaw: 1.2, wing: 1, flap: .8, beatHz: 5, reach: .5, ch: .3 });
  else if (st === 'clawW') Object.assign(P, { rear: 2, headF: 1.3, pitch: 0, reach: -.4, jaw: .55, wing: 1, flap: .3 });
  else if (st === 'claw') Object.assign(P, { rear: 1.7, headF: 2.6, pitch: .65, reach: 1.25, jaw: 1, snap: 16 });
  else if (st === 'tailW') Object.assign(P, { hov: 1.3, rear: 1.9, curl: 1.7, spin: .9 * u(.95), jaw: .4 });
  else if (st === 'tail') Object.assign(P, { hov: 1.25, rear: 1.8, curl: .6, spin: 1.4, jaw: .6, snap: 12 });
  else if (st === 'breathW') { const c = u(1.1); Object.assign(P, { rear: 3 + c * .3, headF: 1.25, pitch: -.25 - c * .2, jaw: .35 + c * .5, ch: c, wing: 1, flap: .75, beatHz: 4.5 }); }
  else if (st === 'breath') Object.assign(P, { rear: 2.5, headF: 2.5, pitch: .6, jaw: 1.15, ch: .35, wing: 1, flap: .6, beatHz: 3.4, snap: 12 });
  else if (st === 'spitW') Object.assign(P, { rear: 2.9, headF: 1.5, pitch: -.15, jaw: .6, ch: .5 });
  else if (st === 'spit') { const j = clamp(1 - (t - (e.jerk || 0)) / .18, 0, 1); Object.assign(P, { rear: 2.6, headF: 1.9 + j * .5, pitch: .15 + j * .35, jaw: .7 + j * .45, ch: .3, snap: 18 }); }
  else if (st === 'diveW') Object.assign(P, { hov: 1.1, rear: 1.5, headF: 1.7, pitch: .45, wing: 1, flap: .25, beatHz: 2, jaw: .4 });
  else if (st === 'diveUp' || st === 'diveAim') Object.assign(P, { hov: 1.6, rear: 1.9, headF: 2.1, pitch: .95, wing: 1, flap: 1, beatHz: 7.5, amp: .8, jaw: .45 });
  else if (st === 'diveDown') Object.assign(P, { rear: 1.6, headF: 2.4, pitch: 1.1, wing: .35, flap: .1, jaw: 1, snap: 16 });
  else if (st === 'skyW') Object.assign(P, { rear: 3.3, headF: 1.6, pitch: -.45, jaw: 1.15, wing: 1, flap: .9, beatHz: 6, ch: .5 });
  else if (st === 'rec' && e.lastMv === 'dive') Object.assign(P, { hov: .85, rear: 1.2, headF: 2.2, pitch: .7, slump: .35, wing: .5, jaw: .5 });
  else if (st === 'groggy') Object.assign(P, { hov: .7, slump: 1, rear: 1, pitch: .9, jaw: .35, wing: .3, flap: .05, eye: .3, amp: .25, beatHz: .8 });
  else if (st === 'dead') Object.assign(P, { hov: .55, slump: 1, rear: .8, pitch: 1, jaw: .5, wing: .15, flap: 0, eye: 0, amp: .15, beatHz: 0, snap: 3 });
  return P;
}
function drawDragonBoss(e) {
  const t = G.time, R = e.dr || (e.dr = { beat: 0, ph: 0 }), dt = clamp(t - (R.tt ?? t), 0, .1); R.tt = t;
  const tg = drPose(e), P = R.P || (R.P = { ...tg }), a = 1 - Math.exp(-dt * tg.snap);
  for (const key in tg) if (key !== 'snap' && key !== 'beatHz') P[key] = lerp(P[key] ?? tg[key], tg[key], a);
  R.beat += dt * tg.beatHz; R.ph += dt * (.7 + Math.min(1.5, (R.mv || 0) * .4));
  const dead = e.state === 'dead';
  if (dead || e.state === 'groggy') e.jz = lerp(e.jz || 0, 0, 1 - Math.exp(-dt * 5));
  const k = dead ? clamp(e.t / 1.6, 0, 1) : 1; if (k <= .02) return;
  const warn = /W$/.test(e.state || '') && Math.floor(t * 12) % 2 === 1;
  const out = drawVoidDragon({ x: e.x, y: e.y, z0: e.jz || 0, yaw: e.yaw, look: e.look ?? e.yaw, K: window.GALLERY ? .88 : DRB_K, t, P, ph: R.ph, beat: R.beat, fl: e.flash > 0, warn, k, drip: dead ? null : drDrop });
  R.mouth = out.mouth; R.out = out; e.heartW = out.chest;
  if (!window.GALLERY && !dead && P.flap > .6 && P.wing > .8) {   // 날갯짓: 내려치는 박자마다 바람 소리와 땅의 먼지 고리
    const b = Math.sin(R.beat); if (b < -.95 && !R.gust) { R.gust = true; sound('gust_blast', .25); dustRing(e.x, e.y, 10, 1.8 + (e.jz || 0) * .2, [120, 104, 150]); } if (b > 0) R.gust = false;
  }
}
window.drawDragonBoss = drawDragonBoss;

// ── 그리기: 웅덩이·침·숨결·내리꽂기 예고·하늘의 틈 (깊이를 보고 찍어서 앞에 선 몸은 안 덮어요) ──
function drInk(pts, col, dz = .15) {
  for (const q of pts) { const ix = q[0] | 0, iy = q[1] | 0; if (ix < clipX0 || iy < clipY0 || ix > clipX1 || iy > clipY1) continue; const i = iy * W + ix; if (q[2] + dz >= zb[i]) pix[i] = col; }
}
function drRing(x, y, r, n, pts, z = .04, skip) { for (let j = 0; j < n; j++) { if (skip && skip(j)) continue; const a = j / n * 6.283, q = project(x + Math.cos(a) * r, y + Math.sin(a) * r, z); pts.push([q.sx, q.sy, q.d], [q.sx + 1, q.sy, q.d]); } }
const DR_WARN = { vio: true };
function drawDragonFx() {
  const t = G.time, tick = Math.floor(t * 12);
  if (G.drVoids && G.drVoids.length) for (const v of G.drVoids) {   // 어둠 웅덩이: 가운데는 별 없는 밤, 가장자리는 보라로 일렁여요
    const fin = Math.min(1, v.t / .3), al = Math.min(fin, (v.T - v.t) / .7), R0 = v.r * (.55 + .45 * fin), core = [], mid = [], rim = [], star = [];
    for (let x = -R0; x <= R0; x += .13) for (let y = -R0; y <= R0; y += .13) {
      const d0 = Math.hypot(x, y) / R0; if (d0 > 1) continue;
      const wob = .07 * Math.sin(Math.atan2(y, x) * 5 + t * 3 + v.ph), q = project(v.x + x, v.y + y, .03), b = bayerAt(q.sx | 0, q.sy | 0);
      if (b > al * (1.2 - d0 * .35)) continue;
      const e3 = [q.sx, q.sy, q.d];
      if (d0 > .84 + wob) rim.push(e3); else if (d0 < .55) (hash((q.sx | 0) + (t * 3 | 0), q.sy | 0) < .03 ? star : core).push(e3); else mid.push(e3);
    }
    drInk(core, rgb(16, 6, 30)); drInk(mid, rgb(54, 20, 98)); drInk(rim, rgb(170, 92, 250)); drInk(star, rgb(236, 214, 255));
  }
  if (G.drOrbs) for (const o of G.drOrbs) {   // 떨어질 자리 고리(줄어드는 안쪽 고리) + 날아가는 어둠 덩이와 꼬리
    const u = clamp(o.t / o.T, 0, 1), pts = [], inner = [];
    warnDisc(o.x1, o.y1, o.r, u, DR_WARN);   // 12/4: 용의 예고는 모두 깜빡이는 보라 바탕 (game.js warnArea)
    drRing(o.x1, o.y1, o.r, 30, pts, .04, j => (j + tick) % 5 === 0); drRing(o.x1, o.y1, o.r * (1 - u), 18, inner);
    drInk(pts, HURT); drInk(inner, rgb(...DR_COL));
    const at = s => [lerp(o.x0, o.x1, s), lerp(o.y0, o.y1, s), lerp(o.z0, .3, s) + Math.sin(s * Math.PI) * o.arc];
    const tr = []; for (let j = 1; j <= 6; j++) { const s = Math.max(0, u - j * .03), w = at(s), q = project(w[0], w[1], w[2]); tr.push([q.sx, q.sy, q.d + 5]); }
    drInk(tr, rgb(...DR_C.vio), 0);
    const w = at(u); sphere(w[0], w[1], w[2], .3, DR_C.vioD, 'glow'); sphere(w[0], w[1], w[2] + .05, .17, DR_C.vioH, 'glow');
  }
  for (const e of G.enemies) {
    if (e.state === 'dead' || !(e.kind === 'dragon' || e.trueForm)) continue;
    if (e.bState === 'w') {   // 숨결이 휩쓸 부채꼴과 시작 쪽 줄
      const pts = [], M = drMouth(e), ox = M[0], oy = M[1];
      warnCone(ox, oy, (e.a0 + e.a1) / 2, Math.abs(angDiff(e.a1, e.a0)) + DR_BEAM_W * 2 / DR_BEAM_LEN * 1.6, DR_BEAM_LEN, null, DR_WARN, .5);
      for (let n = 0; n <= 40; n++) { if ((n + tick) % 4 === 0) continue; const a = lerp(e.a0, e.a1, n / 40), q = project(ox + Math.cos(a) * DR_BEAM_LEN, oy + Math.sin(a) * DR_BEAM_LEN, .04); pts.push([q.sx, q.sy, q.d], [q.sx + 1, q.sy, q.d]); }
      for (const a of [e.a0, e.a1]) for (let d = .5; d < DR_BEAM_LEN; d += .35) { const q = project(ox + Math.cos(a) * d, oy + Math.sin(a) * d, .04); pts.push([q.sx, q.sy, q.d]); }
      const a = e.a0; for (let d = .5; d < DR_BEAM_LEN; d += .28) for (const sd of [-1, 1]) { const q = project(ox + Math.cos(a) * d - Math.sin(a) * sd * DR_BEAM_W, oy + Math.sin(a) * d + Math.cos(a) * sd * DR_BEAM_W, .04); pts.push([q.sx, q.sy, q.d], [q.sx + 1, q.sy, q.d]); }
      drInk(pts, HURT);
    } else if (e.bState === 'on' && e.beam != null) {   // 숨결 줄기: 땅을 태우는 띠(흰 심·보라 띠·일렁이는 가장자리) + 입에서 띠까지 내려 덮는 보라 막
      const M = drMouth(e), a = e.beam, ca = Math.cos(a), sa = Math.sin(a), ox = M[0], oy = M[1], edge = [], mid = [], core = [], sheet = [], sheet2 = [], fl = (t * 30) | 0;
      const s0 = clamp((t - (e.bOnT ?? -9)) / .18, 0, 1);   // 켜질 때 입에서 땅 끝으로 뻗어 나감
      const L = DR_BEAM_LEN * s0;
      for (let d = .2; d < L; d += .07) { const wd = DR_BEAM_W * (.5 + .5 * Math.min(1, d / 2.2)) * (1 + .08 * Math.sin(d * 3 - t * 14));
        for (let w = -wd; w <= wd; w += .07) { const q = project(ox + ca * d - sa * w, oy + sa * d + ca * w, .05), aw = Math.abs(w) / wd, ix = q.sx | 0, iy = q.sy | 0;
          if (aw > .72) { if (hash(ix + fl, iy) < .45) continue; edge.push([q.sx, q.sy, q.d]); }
          else if (aw < .3) core.push([q.sx, q.sy, q.d]);
          else (bayerAt(ix, iy + fl) < .55 ? mid : edge).push([q.sx, q.sy, q.d]); } }
      for (let j = 0; j <= 22; j++) { const d = .6 + j / 22 * (L - .6), g = [ox + ca * d, oy + sa * d, .1];
        for (let s = 0; s <= 1; s += .02) { const q = project(lerp(M[0], g[0], s), lerp(M[1], g[1], s), lerp(M[2], g[2], s)), b = bayerAt(q.sx | 0, (q.sy | 0) + fl);
          if (b < .22) sheet2.push([q.sx, q.sy, q.d]); else if (b < .5 - s * .15) sheet.push([q.sx, q.sy, q.d]); } }
      drInk(sheet, rgb(120, 50, 210), .3); drInk(sheet2, rgb(206, 150, 255), .3);
      drInk(edge, rgb(96, 34, 180)); drInk(mid, rgb(186, 110, 255)); drInk(core, fl & 1 ? rgb(250, 232, 255) : rgb(232, 200, 255));
    }
    if (e.state === 'diveAim' || e.state === 'diveDown') {   // 내리꽂을 자리: 그림자를 쫓는 빨간 고리, 안쪽이 점점 차올라요
      const u = e.state === 'diveDown' ? 1 : clamp(1 - e.t / 1.05, 0, 1), pts = [], fill = [];
      warnDisc(e.tx, e.ty, DR_DIVE_R, u, DR_WARN);
      drRing(e.tx, e.ty, DR_DIVE_R, 44, pts, .04, j => (j + tick) % 4 === 0);
      for (let x = -DR_DIVE_R; x <= DR_DIVE_R; x += .22) for (let y = -DR_DIVE_R; y <= DR_DIVE_R; y += .22) { if (Math.hypot(x, y) > DR_DIVE_R * u) continue; const q = project(e.tx + x, e.ty + y, .04); if (bayerAt(q.sx | 0, q.sy | 0) < .18 + u * .3) fill.push([q.sx, q.sy, q.d]); }
      drInk(fill, rgb(120, 40, 90)); drInk(pts, Math.floor(t * 18) % 2 && u > .7 ? rgb(255, 255, 255) : HURT);
    }
  }
  if (G.fin && G.fin.crack && G.fin.crack.o > .01) drawSkyCrack(G.fin.crack);
}
window.drawDragonFx = drawDragonFx;
// 하늘의 틈: 별빛 틈 위 높이 걸린 찢어진 자리 — 속은 별 박힌 어둠, 가장자리는 하얗게 타는 보라, 디더로 번지는 빛, 옆으로 뻗은 잔금
function drawSkyCrack(c) {   // 번개처럼 가늘지 않게: 위아래로 긴 찢긴 틈(가장자리가 들쭉날쭉), 속은 별 박힌 어둠과 성운, 테두리는 하얗게 타는 보라
  const q = project(c.x, c.y, c.z), o = c.o, L = 140 * o, t = G.time, glow = [], rim = [], hot = [], dark = [], neb = [], star = [];
  const jag = (j, s) => { const k = Math.floor(j / 3), f = j / 3 - k; return lerp(hash(k, s), hash(k + 1, s), f); };
  for (let j = -L / 2; j <= L / 2; j++) {
    const v = j / (L / 2 || 1), y = (q.sy + j) | 0, cx = q.sx + Math.sin(v * 2.4 + .6) * 7 * o + (jag(j + 99, 5) - .5) * 3;
    const w0 = Math.pow(Math.max(0, 1 - v * v), .65) * (2 + o * 17) * (.94 + .06 * Math.sin(t * 3 + j * .17));
    const hl = w0 * (.72 + .45 * jag(j + 40, 7)), hr = w0 * (.72 + .45 * jag(j + 40, 8));
    for (let x = Math.floor(cx - hl - 14); x <= cx + hr + 14; x++) {
      const dx = x + .5 - cx, hw = dx < 0 ? hl : hr, d = Math.abs(dx);
      if (d < hw - 2.2) { const nb = d > hw * .55 && bayerAt(x, y + (t * 6 | 0)) < (d / hw - .55) * 1.6; (hash(x + (t * 2 | 0), y) < .05 ? star : nb ? neb : dark).push([x, y]); }
      else if (d < hw - 1) hot.push([x, y]);
      else if (d < hw + .7) rim.push([x, y]);
      else if (bayerAt(x, y) < (1 - (d - hw) / 14) * .6 * o) glow.push([x, y]);
    }
  }
  for (let n = 0; n < 6; n++) {   // 잔금: 틈 가장자리에서 옆으로 갈라져 나간 가는 금
    const j0 = (hash(n, 9) - .5) * L * .75, v0 = j0 / (L / 2 || 1), sd = n & 1 ? 1 : -1, w0 = Math.pow(Math.max(0, 1 - v0 * v0), .65) * (2 + o * 17) * .9, len = (10 + hash(n, 4) * 16) * o;
    let x = q.sx + Math.sin(v0 * 2.4 + .6) * 7 * o + sd * w0, y = q.sy + j0;
    for (let m = 0; m < len; m++) { x += sd * (1 + (hash(n, m >> 2) < .5 ? .5 : 0)); y += hash(n * 7 + (m >> 2), 1) < .5 ? -1 : .5; (m < len * .35 ? hot : rim).push([x | 0, y | 0]); }
  }
  drawDots(glow, rgb(84, 34, 150)); drawDots(rim, rgb(184, 112, 255)); drawDots(hot, rgb(248, 236, 255)); drawDots(dark, rgb(12, 4, 26)); drawDots(neb, rgb(58, 22, 104)); drawDots(star, rgb(255, 255, 255));
}

// ════════════════════════════════════════════════════════════════════════════
// 마지막 보스의 흐름: 틈을 지키는 것(첫 모습)이 쓰러지면 → 껍데기만 남았다며 아그나르를 불러내고 틈으로 물러나요
//   → 용 전투 → 용이 쓰러지면 틈에서 다시 내려와 용의 남은 불을 삼키고 참모습으로(체력 새로, 4단계 '참모습') → 쓰러지면 엔딩
// 죽으면: 용 전투 중이었으면 다시 들어갈 때 곧바로 용을 불러요(첫 모습 건너뜀), 참모습 중이었으면 참모습으로 깨어나요(G.finCk, 이번 판 동안만)
// ════════════════════════════════════════════════════════════════════════════
const FIN_CSS = `#fincut { position: fixed; inset: 0; z-index: 60; pointer-events: none; display: none; }
#fincut.open { display: block; }
#fincut .lb { position: absolute; left: 0; right: 0; height: 0; background: #000; transition: height .5s ease-out; }
#fincut.bars .lb { height: 11vh; } #fincut .top { top: 0; } #fincut .bot { bottom: 0; }
#fincut .cap { position: absolute; left: 0; right: 0; bottom: 15vh; text-align: center; color: #e8d8ff; font: italic 20px Galmuri9, Galmuri11, sans-serif; letter-spacing: .5px; opacity: 0; transition: opacity .45s; text-shadow: none; }
#fincut .cap.on { opacity: 1; }
#fincut .cap small { display: block; color: #a888dc; font: 12px Galmuri11, sans-serif; letter-spacing: 3px; margin-bottom: 6px; font-style: normal; }
body:has(#fincut.open) :is(#top, .orb, #mbars, #bossbar, #zonetitle, #skillbar, #keybar, #xpbig, #bottom, #tut, #questhud, #toast, #buffbar, .potslot, #menubtn, #musicbtn, #mute, #touchui, #status) { visibility: hidden !important; }`;
function finEl() {
  let el = document.getElementById('fincut'); if (el) return el;
  if (!document.getElementById('fincss')) { const s = document.createElement('style'); s.id = 'fincss'; s.textContent = FIN_CSS; document.head.appendChild(s); }
  el = document.createElement('div'); el.id = 'fincut'; el.innerHTML = '<div class="lb top"></div><div class="lb bot"></div><div class="cap"></div>'; document.body.appendChild(el); return el;
}
function finCut(on) { const el = on ? finEl() : document.getElementById('fincut'); if (!el) return; if (on) { el.classList.add('open'); void el.offsetWidth; el.classList.add('bars'); } else { el.classList.remove('bars', 'open'); el.querySelector('.cap').classList.remove('on'); } }
function finSay(text, hold = 2.4, who = '틈을 지키는 것') {
  const el = finEl(), c = el.querySelector('.cap'); c.innerHTML = `<small>${who}</small>“${text}”`; c.classList.add('on');
  clearTimeout(c._t); c._t = setTimeout(() => c.classList.remove('on'), hold * 1000);
}
// 이 흐름(쓰러지는 척 → 용 → 참모습 → 엔딩)을 돌릴까 (12/13 사용자: "스토리 마지막 보스 엔딩연출은 퀘스트가 있을때만", "균열던전에서 연출 안뜨게"):
//   이야기 마지막 장을 맡아 하는 사람이 있을 때만 — 나(game.js finalQuestOn), 협동 방장이면 같이 있는 친구도(Coop.peerFinal). 아니면 첫 모습이 보통 보스처럼 쓰러지고 보상만
//   균열 층·도감에선 늘 꺼짐. 끝의 엔딩(마을로·엔딩 창)은 저마다 제 퀘스트로(game.js bossDown), 연출 띠·대사·카메라도 제 퀘스트가 있을 때만(F.see)
function finaleOn() {
  if (G.rift || window.GALLERY) return false;
  return finalQuestOn() || !!(window.Coop && Coop.on && Coop.peerFinal && Coop.peerFinal());
}
// killEnemy 맨 앞에서 불려요: true면 여기서 다 처리했으니 보통 죽음은 건너뛰어요
function finaleKill(e) {
  if (window.GALLERY) return false;
  if (e.offstage) { e.hp = Math.max(1, e.hp); return true; }
  if (e.kind === 'dragon') { dragonDown(e); return true; }
  if (e.bossId === 'rift' && !e.trueForm && !e.net && finaleOn()) { finaleFold(e); return true; }   // 협동 친구 쪽 거울(e.net)은 방장이 고른 대로: 'die'가 왔으면 보통 죽음
  if (e.bossId === 'rift' && e.trueForm) G.finCk = null;   // 끝: 다음에 다시 깨우면 처음부터
  return false;
}
window.finaleKill = finaleKill;
// bossIntro 맨 앞: 용을 부르던 중에 죽고 다시 들어왔으면 소개 없이 곧바로 용을 불러요
function finaleIntro(e) {
  if (e.bossId !== 'rift' || e.trueForm || e.offstage || !finaleOn()) return false;
  const ck = e.finCk || G.finCk;
  if (ck === 'dragon') { finaleFold(e, true); return true; }
  if (ck === 'true') { e.hp1 = e.hp1 || e.maxHp; trueSet(e); }   // 참모습 소개로 이어져요
  return false;
}
window.finaleIntro = finaleIntro;
const FIN_SLUMP = { L: [.32, -.55, .5], R: [.38, .5, .55], lean: .32, head: .5, open: .65, slump: 1, snap: 6 };
const FIN_CALL = { L: [-.05, -1.42, 1.9], R: [-.05, 1.42, 1.9], lean: -.15, head: -.45, open: 1.9, slump: 0 };
function finaleFold(e, short) {
  const see = finalQuestOn();   // 협동 방장인데 이 장은 친구만 하고 있으면: 흐름은 돌리되 띠·대사·카메라 없이 짧게 (친구 화면처럼 세상 안에서만)
  short = !!(short || !see || (C.bossSeen && C.bossSeen.dragon));
  e.hp1 = e.hp1 || e.maxHp;
  Object.assign(e, { hp: Math.max(1, e.hp), offstage: true, state: 'fold', rs: null, riftShield: 0, burn: 0, slowT: 0, stun: 0, gauge: 0, jz: 0, fade: 1, finCk: 'dragon', beam: null, bState: null, finPose: FIN_SLUMP }); G.finCk = 'dragon';
  G.sigs = []; G.icicles = []; G.bombs = (G.bombs || []).filter(b => b.src !== 'boss'); G.drOrbs = [];
  for (const m of G.enemies) if (m !== e && m.type !== 'boss' && alive(m) && Math.hypot(m.x - e.x, m.y - e.y) < 24) killEnemy(m);   // 부른 것들도 함께 스러져요
  const rm = drRoom(e);
  G.fin = { ph: 'fold', t: 0, w: e, short, see, rm, did: {}, crack: { x: rm.x + .5, y: rm.y - 1, z: 12, o: 0 } };
  if (see) finCut(true);
  if (!short) {   // 마지막 한 방: 멈칫·느려짐·번쩍, 쓰러지는 줄 알았던 비명
    G.hitstop = .3; G.slowT = 1.1; G.flash = Math.max(G.flash || 0, .5); e.flash = .3; e._voxR = -9; bossVoice(e, 'die', .9);
    fsQuake('v', 6, .8, 9); padRumble(1, .7, 500); fsFocus(e.x, e.y, 2, { life: .5, n: 30, al: .5 }); bossImpact(e.x, e.y, 1.4, { pal: VOID_PAL, rocks: false });
  }
}
// 용이 쓰러짐: 보상은 조금(물약 가득·경험치·골드), 쓰러지는 소리·흔들림은 보스처럼, 그리고 틈을 지키는 것이 돌아와요
function dragonDown(d) {
  const F = G.fin, w = (F && F.w) || G.enemies.find(e => e.bossId === 'rift' && e.offstage);
  Object.assign(d, { state: 'dead', t: 4.6, dieA: null, fall: null }); drBreathOff(d);
  G.sigs = []; G.drOrbs = [];
  bossDeathFx(d, [70, 40, 110]); burst(d.x, d.y, 1.4, 40, DR_C.sc); burst(d.x, d.y, 2, 24, DR_C.vio); bossFallFx(d);
  xpMotes(d.x, d.y, 24); gainXp(Math.round(mobXp(d.lvl) * 12));
  C.potions = 3; C.mpots = 3; C.bossKillsBy = C.bossKillsBy || {}; C.bossKillsBy.dragon = (C.bossKillsBy.dragon || 0) + 1;
  const g = Math.round(3 * Math.pow(1.07, d.lvl - 1) * 12 * (1 + ST.gold / 100)); for (let k = 0; k < 2; k++) dropAt(d.x, d.y, { gold: Math.ceil(g / 2) });
  toast(`${bossOf(d).name} 쓰러뜨림!<small>…틈은 아직 닫히지 않았어요</small>`, 3.2); saveDirty = true; hud();
  G.slowT = 1.4; G.killCam = { x: d.x, y: d.y };
  if (!w) return;
  const see = finalQuestOn();
  G.fin = { ph: 'merge', t: 0, w, d, see, rm: F ? F.rm : drRoom(w), did: {}, crack: F && F.crack ? F.crack : { x: w.x, y: w.y, z: 12, o: 1 } };
  if (see) finCut(true);
}
// 참모습으로: 체력 새로, 4단계, 소개
function trueSet(w) {
  const hp = Math.round((w.hp1 || w.maxHp) * RIFT_HP_TRUE / 36);
  Object.assign(w, { trueForm: true, offstage: false, fade: null, jz: 0, finPose: null, state: 'chase', stage: 4, stageAt: G.time, raged: false, rs: null, riftCd: 2.6, sigCd: 7, finCk: 'true', hp, maxHp: hp, gauge: 0, cd: 1.2 });
  G.finCk = 'true';
}
function finaleTrue(w) {
  trueSet(w);
  const h = w.heartW || [w.x, w.y, 6];
  pfx('implosion', h[0], h[1], { z: h[2], r: 3, palette: VOID_PAL }); pfx('dark-explosion', w.x, w.y, { r: 3, palette: DR_VPAL, delay: .3 }); pfx('star-fall', w.x, w.y, { r: 3.6, palette: VOID_PAL, delay: .4 });
  G.flash = Math.max(G.flash || 0, .7); G.hitstop = .25; w._voxR = -9; bossVoice(w, 'roar', 1.2); sound('dragon_roar', .9); sound('boss_in');
  bossImpact(w.x, w.y, 2.4, { pal: VOID_PAL }); fsFocus(w.x, w.y, 3, { life: .5, n: 34, al: .55 });
  for (let k = 0; k < 3; k++) later(k * .13, () => G.fx.push({ type: 'ring', x: w.x, y: w.y, t0: G.time, r: 4 + k * 2.2, col: k === 1 ? DR_COL : [236, 214, 255], T: .55 }));
}
function finEnd() { finCut(false); G.finCam = null; if (G.fin) { const F = G.fin; if (F.w) F.w.finPose = null; F.ph = F.ph === 'merge' ? 'done' : 'dragon'; if (F.ph === 'done') G.fin = null; } }
function finaleTick(dt) {
  const F = G.fin, p = G.player; if (!F || !p || G.over) return;
  F.t += dt; const T = F.t, w = F.w, c = F.crack;
  const once = (k, at, fn) => { if (T >= at && !F.did[k]) { F.did[k] = 1; fn(); } };
  const cut = F.see && (F.ph === 'fold' || F.ph === 'merge'), say = F.see ? finSay : () => {};   // 퀘스트가 없는 쪽: 띠·대사·멈춤·카메라 없이
  if (cut) { p.lockT = Math.max(p.lockT || 0, .15); p.iframe = Math.max(p.iframe || 0, .3); if (p.chan) p.chan = null; }
  if (F.ph === 'fold') {
    const S = F.short ? .5 : 1, t0 = F.short ? .2 : 1.4;   // 다시 부를 때는 비틀거림·첫 대사 없이 짧게
    once('say1', .7, () => { if (!F.short) say('…이 몸은 껍데기에 불과하다.', 2.1); });
    if (T < t0) { w.finPose = { ...FIN_SLUMP, open: .65 + Math.abs(Math.sin(T * 14)) * .5 }; if (Math.random() < .5) bodySpark(w.heartW || [w.x, w.y, 3], [200, 160, 255], 2.4, .6); }
    else w.finPose = FIN_CALL;
    once('rise', t0, () => { w.stageAt = G.time; w._voxR = -9; bossVoice(w, 'roar', 1.1); fsQuake('v', 3, .5, 10); sound('boss_lift', .7); });
    const tc = t0 + .5 * S;
    once('call', tc, () => { say('오너라, 아그나르. 하늘을 가른 나의 짐승아.', 2.6); sound('rift_warp', 1); sound('thunder', .7); fsQuake('v', 4, .6, 9); padRumble(.7, .6, 500);
      pfx('implosion', c.x, c.y, { z: c.z, r: 2.4, palette: VOID_PAL }); G.flash = Math.max(G.flash || 0, .25); });
    c.o = clamp((T - tc) / .8, 0, 1);
    const tw = t0 + 1.4 * S;   // 물러남: 심장 속으로 오그라들며 틈으로 떠올라요
    if (T >= tw) { const u = clamp((T - tw) / 1.3, 0, 1); w.fade = 1 - u; w.jz = u * u * (c.z - 3); w.x = lerp(w.x, c.x, u * .08); w.y = lerp(w.y, c.y, u * .08); }
    once('away', tw, () => { sound('sk_blink', .7); pfx('blink-out', w.x, w.y, { z: 2.5, r: 2, palette: VOID_PAL }); });
    const td = tw + .7 * S, TD = F.short ? 1.5 : 2.2;   // 용: 틈에서 나와 나선을 그리며 내려와요
    once('dragon', td, () => {
      const a = Math.atan2(p.y - F.rm.y, p.x - F.rm.x), lx = F.rm.x - Math.cos(a) * 1.5, ly = F.rm.y - Math.sin(a) * 1.5;
      F.land = [lx, ly]; F.a0 = a + Math.PI * .8;
      F.d = spawnDragon(c.x, c.y, c.z, w.lvl, F.rm); F.d.yaw = F.a0 + 1.57;
      sound('dragon_roar', 1); sound('rift_warp', .8); G.flash = Math.max(G.flash || 0, .35); fsQuake('v', 4, .7, 9);
      pfx('dark-explosion', c.x, c.y, { z: c.z - 1, r: 2.4, palette: DR_VPAL });
    });
    const d = F.d;
    if (d && d.state === 'descend') {
      const u = clamp((T - td) / TD, 0, 1), e2 = 1 - (1 - u) * (1 - u), ang = F.a0 + u * 2.6, rad = 7 * (1 - e2);
      const nx = F.land[0] + Math.cos(ang) * rad, ny = F.land[1] + Math.sin(ang) * rad;
      if (u < 1) d.yaw = Math.atan2(ny - d.y, nx - d.x) || d.yaw;
      d.x = nx; d.y = ny; d.jz = c.z * (1 - u) ** 1.6; d.look = Math.atan2(p.y - d.y, p.x - d.x);
      if (u >= 1) { d.state = 'roar'; d.jz = 0; F.landT = T; d.yaw = Math.atan2(p.y - d.y, p.x - d.x);
        bossImpact(d.x, d.y, 2.5, { pal: DR_VPAL }); shock(d.x, d.y, { r: 4.5, col: DR_COL, n: 12, slam: true }); dustRing(d.x, d.y, 26, 3.4, [120, 100, 160]);
        fsFocus(d.x, d.y, 2, { life: .45, n: 32, al: .55 }); G.flash = Math.max(G.flash || 0, .3); padRumble(1, .8, 700); }
    }
    if (F.landT != null) {
      once('roar', F.landT + .35, () => { sound('dragon_roar', 1); d._voxR = -9; bossVoice(d, 'roar', 1.2); fsQuake('v', 6, 1, 9); G.shake = Math.max(G.shake, .5); for (let k = 0; k < 3; k++) later(k * .12, () => G.fx.push({ type: 'ring', x: d.x, y: d.y, t0: G.time, r: 2.5 + k * 1.8, col: DR_COL, T: .5 })); });
      once('intro', F.landT + 1.2, () => { w.state = 'away'; w.fade = 0; d.state = 'rec'; d.t = .5; d.cd = 1.2; finEnd(); c.o = .55; bossIntro(d); });
    }
    if (F.see) G.finCam = d ? { x: lerp(d.x, p.x, .15), y: lerp(d.y, p.y, .15), camZ: 2.5 + (d.jz || 0) * .55 } : { x: lerp(w.x, c.x, clamp((T - tw) / 1.3, 0, 1) * .5), y: lerp(w.y, c.y, clamp((T - tw) / 1.3, 0, 1) * .5), camZ: 2 + (w.jz || 0) * .55 };
  } else if (F.ph === 'merge') {
    const d = F.d, h = w.heartW || [w.x, w.y, 4];
    if (d && d.dr && d.dr.out && T > .4 && T < 4.4) {   // 용의 몸이 보라 불티로 풀려요: 처음엔 위로, 틈을 지키는 것이 돌아오면 그 심장으로
      const sp = d.dr.out.spine, n = T > 2.8 ? 3 : 1;
      for (let k = 0; k < n; k++) { const q = sp[(Math.random() * sp.length) | 0]; if (!q) continue;
        if (T < 2.8) G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, vz: 1.5 + Math.random() * 2, t: 0, life: .8 + Math.random() * .5, color: Math.random() < .3 ? DR_C.vioH : DR_C.vio, small: true, float: true });
        else { const L = .55 + Math.random() * .25; G.sparks.push({ x: q[0], y: q[1], z: q[2], vx: (h[0] - q[0]) / L, vy: (h[1] - q[1]) / L, vz: (h[2] - q[2]) / L, t: 0, life: L, color: Math.random() < .4 ? DR_C.vioH : DR_C.vio, small: Math.random() < .7, float: true }); } }
    }
    once('say1', 1.1, () => say('…아그나르.', 1.8));
    const tr = 1.4;   // 틈에서 다시 내려와요
    if (T >= tr && T < 4.6) { const u = clamp((T - tr) / 1.5, 0, 1), e2 = 1 - (1 - u) ** 2; w.fade = Math.max(.05, e2); w.jz = (1 - e2) * (c.z - 3); w.x = lerp(c.x, F.rm.x, e2); w.y = lerp(c.y, F.rm.y, e2); w.yaw = Math.atan2(p.y - w.y, p.x - w.x); w.finPose = FIN_CALL; }
    once('back', tr, () => { sound('rift_warp', .9); pfx('blink-in', c.x, c.y, { z: c.z - 2, r: 2.2, palette: VOID_PAL }); c.o = 1; });
    once('say2', 2.9, () => say('네 남은 불을… 나에게.', 2.1));
    once('suck', 2.9, () => { sound('sk_dark', .9); sound('rumble', .6); fsQuake('v', 2.5, 1.2, 14); });
    if (T > 2.9 && T < 4.5) G.shake = Math.max(G.shake, .12);
    once('merge', 4.5, () => { finaleTrue(w); c.o = .35; });
    once('intro', 5.2, () => { finEnd(); bossIntro(w); });
    if (F.see) G.finCam = { x: lerp(d ? d.x : w.x, w.x, clamp((T - 1.6) / 1.8, 0, 1)), y: lerp(d ? d.y : w.y, w.y, clamp((T - 1.6) / 1.8, 0, 1)), camZ: 2.4 + (w.jz || 0) * .4 };
  }
}
// 죽고 돌아올 때(respawn): 장면·웅덩이를 치우고, 용은 없애고, 틈을 지키는 것은 제자리로 (어디까지 왔는지는 e.finCk에 남아요)
function finaleRespawn(fresh) {
  const F = G.fin; G.drVoids = []; G.drOrbs = []; G.finCam = null; finCut(false); G.fin = null;
  if (!F || fresh) return;
  if (F.d) G.enemies = G.enemies.filter(e => e !== F.d);
  if (F.w && !F.w.trueForm) Object.assign(F.w, { offstage: false, fade: null, jz: 0, finPose: null, state: 'chase', hp: F.w.maxHp });
}
window.finaleRespawn = finaleRespawn;
// 업데이트 한 틱 (game.js update에서): 웅덩이·침·마지막 장면
function dragonFxTick(dt) {
  const p = G.player; if (!p) return;
  if (G.drVoids && G.drVoids.length) {
    for (const v of G.drVoids) { v.t += dt; v.tick -= dt;
      if (v.t > .3 && v.t < v.T - .3 && Math.hypot(p.x - v.x, p.y - v.y) < v.r && !G.over) { p.chill = Math.max(p.chill || 0, .3); if (!(G.drPoolT > G.time) && p.roll <= 0) { G.drPoolT = G.time + .5; hurtPlayer(hitDamage(v.lvl) * .35, v.x, v.y, v.lvl, false, 'boss'); } }   // 겹친 웅덩이도 0.5초에 한 번만
      if (Math.random() < dt * 2.5) { const a = Math.random() * 6.283, d = Math.random() * v.r * .8; G.sparks.push({ x: v.x + Math.cos(a) * d, y: v.y + Math.sin(a) * d, z: .05, vx: 0, vy: 0, vz: .7 + Math.random() * .6, t: 0, life: .7, color: Math.random() < .3 ? DR_C.vioH : DR_C.vio, small: true, float: true }); } }
    G.drVoids = G.drVoids.filter(v => v.t < v.T);
  }
  if (G.drOrbs && G.drOrbs.length) { for (const o of G.drOrbs) { if (o.delay > 0) { o.delay -= dt; continue; } o.t += dt; if (!o.done && o.t >= o.T) { o.done = true; drOrbLand(o); } } G.drOrbs = G.drOrbs.filter(o => !o.done); }
  finaleTick(dt);
}
window.dragonFxTick = dragonFxTick;

// ── 참모습의 기술 (riftSpecial이 불러요): 가슴의 일식에서 내뿜는 틈의 숨결, 하늘에서 떨어지는 어둠 ──
function rwTrueSpecial(e, k, dx, dy) {
  const a = Math.atan2(dy, dx), p = G.player;
  if (k === 'breath') {
    const dir = Math.random() < .5 ? -1 : 1;
    Object.assign(e, { a0: a - dir * DR_BEAM_ARC / 2, a1: a + dir * DR_BEAM_ARC / 2, bState: 'w', sweeps: 1, yaw: a, finPose: FIN_CALL, rs: { k: 'tbreath', t: 1.1, ph: 0 } });
    bossVoice(e, 'grunt'); sound('sk_charge', .9); setStatus('틈의 숨결 · 휩쓰는 반대쪽으로!', 1.8); return true;
  }
  if (k === 'rain') {
    G.drOrbs = G.drOrbs || [];
    for (let n = 0; n < 7; n++) { const b = Math.random() * 6.283, d = n === 0 ? 0 : 1.6 + Math.random() * 3.4, tx = p.x + Math.cos(b) * d, ty = p.y + Math.sin(b) * d; if (!canStand(tx, ty, .3)) continue;
      G.drOrbs.push({ x0: tx + 2, y0: ty - 2, z0: 14, x1: tx, y1: ty, t: 0, T: 1.1, delay: n * .14, lvl: e.lvl, r: 1.45, arc: 0 }); }
    e._voxR = -9; bossVoice(e, 'roar', .85); sound('rift_warp', .6); setStatus('하늘에서 어둠이 떨어진다 · 고리 밖으로!', 1.8); return false;
  }
  return false;
}
window.rwTrueSpecial = rwTrueSpecial;
function rwTrueTick(e, r, dt) {
  if (r.ph === 0) { drCharge(e, dt); if (r.t <= 0) { r.ph = 1; e.T = 1.5; r.t = e.T; drBreathOn(e); } return true; }
  const k = 1 - clamp(r.t / e.T, 0, 1), a = lerp(e.a0, e.a1, k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
  e.yaw = a; drBreathTick(e, dt, a);
  if (r.t <= 0) { drBreathOff(e); e.rs = null; e.finPose = null; }
  return true;
}
window.rwTrueTick = rwTrueTick;

// ── 참모습의 흔적: 삼킨 용의 뿔 왕관·찢긴 막 날개·등 뒤로 늘어진 비늘 꼬리·얼굴에서 떨어지는 보라 (drawRiftWarden이 불러요) ──
function drProj(w) { if (BODY) w = BODY(w[0], w[1], w[2], 1); if (MOBSCALE) { const M = MOBSCALE; w = [M.x + (w[0] - M.x) * M.k, M.y + (w[1] - M.y) * M.k, w[2] * M.k]; } const q = project(w[0], w[1], w[2]); return [q.sx, q.sy, q.d]; }
function rwTrueMarks(e, o) {
  const { L3, ball, tube, pp, k, fl, t, hc, nu, dead } = o, H = c => nu(4, c), add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
  // 뿔 왕관: 뒤로 휘어 올라간 큰 뿔 둘, 옆으로 부채처럼 펼친 작은 뿔 넷씩, 턱 아래 가시
  for (const sd of [-1, 1]) {
    const r0 = [hc[0] - .02, sd * .1, hc[2] + .08], m = [hc[0] - .26, sd * .22, hc[2] + .3], tp = [hc[0] - .56, sd * .27, hc[2] + .34], cu = [hc[0] - .7, sd * .2, hc[2] + .47];
    tube(L3(...r0), L3(...m), .05, .036, H(DR_C.horn), 'lacq'); tube(L3(...m), L3(...tp), .036, .018, H(DR_C.hornL), 'lacq'); tube(L3(...tp), L3(...cu), .018, .004, H(DR_C.hornL), 'lacq');
    for (let n = 0; n < 4; n++) { const b = [hc[0] - .04 - n * .05, sd * (.12 + n * .025), hc[2] + .04 - n * .06];
      tube(L3(...b), L3(b[0] - .24 - n * .02, sd * (.26 + n * .05), b[2] + .06 - n * .07), .024, .004, H(n % 2 ? DR_C.horn : DR_C.hornL), 'lacq'); }
    tube(L3(hc[0] + .02, sd * .06, hc[2] - .17), L3(hc[0] - .08, sd * .14, hc[2] - .34), .022, .004, H(DR_C.horn), 'lacq');
  }
  // 눈: 보랏빛 둘이 얼굴 빛 위에
  for (const sd of [-1, 1]) { const w = L3(hc[0] + .135, sd * .045, hc[2] + .005); sphere(w[0], w[1], w[2], .024 * 1.95 * k, fl ? FLASH : DR_C.vio, fl ? 'solid' : 'glow'); }
  // 날개: 어깨 뒤에서 팔뼈·손목·손가락뼈 넷, 그 사이 찢긴 막 (가장자리는 보라로 비쳐요)
  const lift = .32 + Math.sin(t * 2.2) * .26;
  for (const sd of [-1, 1]) {
    const R0 = [-.16, sd * .19, 1.8], u = drNorm([-.22, sd * Math.cos(lift), Math.sin(lift)]), v = drNorm([-1, 0, -.38]);
    const P = (a, b) => add(add(R0, u, a), v, b), el = P(.45, 0), wr = P(.92, .12);
    const F = [[1.6, .18], [1.45, .55], [1.15, .86], [.78, 1.02]].map(([a, b]) => [add(add(wr, [(P(a, b)[0] - wr[0]) * .5, (P(a, b)[1] - wr[1]) * .5, (P(a, b)[2] - wr[2]) * .5]), [0, 0, .05]), P(a, b)]);
    const tl = P(.22, 1.05);
    tube(L3(...R0), L3(...el), .045, .035, H(DR_C.scD), 'lacq'); tube(L3(...el), L3(...wr), .035, .026, H(DR_C.scD), 'lacq');
    tube(L3(...wr), L3(...add(wr, [0, sd * .02, .14])), .02, .004, H(DR_C.hornL), 'lacq');   // 엄지 발톱
    for (const [m, e2] of F) { tube(L3(...wr), L3(...m), .022, .016, H(DR_C.scD), 'lacq'); tube(L3(...m), L3(...e2), .016, .005, H(DR_C.scD), 'lacq'); }
    if (dead) continue;
    const PR = b => drProj(L3(...b));
    const tri = (A, B, Cc, edge) => { const a = PR(A), b = PR(B), c = PR(Cc);
      fillTriZ([a[0], a[1], 0, 0, a[2] - .05], [b[0], b[1], 1, 0, b[2] - .05], [c[0], c[1], 0, 1, c[2] - .05], (uu, vv, ix, iy) => {
        const s3 = uu + vv, e3 = s3 > 1e-3 ? uu / s3 : .5;
        if (edge) { const sag = .18 * Math.sin(Math.PI * e3) + .05 * Math.sin(e3 * 21 + sd) + (hash(ix >> 1, iy >> 2) < .5 ? .02 : 0); if (s3 > 1 - sag) return 0; if (s3 > .55 && hash((ix >> 1) + sd * 5, iy >> 1) < .035) return 0; }
        if (fl || nu(4, null) === FLASH) return rgb(...FLASH);
        const bd = BAYER[(iy & 3) * 4 + (ix & 3)], lit = s3 * .8 + (edge ? .2 : 0);
        if (edge && s3 > .86 - .18 * Math.sin(Math.PI * e3)) return rgb(...(bd < .35 ? DR_C.vioD : [120, 70, 190]));
        return rgb(...(bd < lit * .5 ? DR_C.membL : bd < lit + .25 ? DR_C.memb : DR_C.membD));
      }); };
    for (let n = 0; n < F.length - 1; n++) { tri(wr, F[n][0], F[n + 1][0], false); tri(F[n][0], F[n][1], F[n + 1][1], true); tri(F[n][0], F[n + 1][1], F[n + 1][0], false); }
    tri(R0, el, wr, false); tri(R0, wr, F[3][0], false); tri(F[3][0], F[3][1], tl, true); tri(R0, F[3][0], tl, false);
  }
  // 꼬리: 허리 뒤에서 늘어져 땅 가까이 끌리는 비늘 꼬리, 등 가시, 끝에 뼈 날
  { let prev = L3(-.2, 0, 1.02), pr = .11;
    for (let i = 1; i <= 12; i++) { const u = i / 12, f = -.2 - i * .12, s = Math.sin(t * 1.4 - i * .45) * .12 * u, h = Math.max(-.22, 1.02 - i * .1 - u * u * .1), r = .11 * (1 - u * .8) + .012, q = L3(f, s, h);
      tube(prev, q, pr, r, H(i % 2 ? DR_C.scD : DR_C.sc), 'lacq');
      if (i % 2 === 0 && i < 11) tube(L3(f, s, h + r * .8), L3(f - .1, s, h + r * .8 + .16 * (1 - u * .6)), .025, .004, H(DR_C.horn), 'lacq');
      prev = q; pr = r; }
    tube(prev, L3(-1.74, Math.sin(t * 1.4 - 5.4) * .12, -.24), .02, .004, H(DR_C.hornL), 'lacq'); }
  // 얼굴에서 늘어지는 보라 줄과 방울
  if (!fl && !dead) for (const [s2, n] of [[-.035, 0], [.035, 1], [0, 2]]) {
    const a = L3(hc[0] + .13, s2, hc[2] - .1), L = (.12 + .13 * ((Math.sin(t * 1.6 + n * 2.2) + 1) / 2)) * 1.95 * k;
    let p0 = pp(a); for (let j = 1; j <= 4; j++) { const q = pp([a[0], a[1], a[2] - L * j / 4]); zLine(p0, q, rgb(...(j === 4 ? DR_C.vioH : j > 2 ? DR_C.vio : DR_C.vioD)), j < 3 ? 2 : 1, .2); p0 = q; }
    if (!STILL && Math.random() < .04) drDrop([a[0], a[1], a[2] - L]);
  }
  if (!dead && !STILL && Math.random() < .3) bodySpark(L3((Math.random() - .5) * .6, (Math.random() - .5) * .6, .8 + Math.random() * 1.2), Math.random() < .3 ? DR_C.vioH : DR_C.vio, 1.4, .5);
}
window.rwTrueMarks = rwTrueMarks;
