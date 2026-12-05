// doom.js — 보스 즉사기 (12/5, game.js·dragon.js 뒤 · index·train만, window.Doom)
/* 모든 보스가 체력 70%·30%에 한 번씩 '즉사기'를 써요. 맞으면 체력·방어·보호막·무적(구르기 포함)과 상관없이 그 자리에서 쓰러져요.
   대신 아주 또렷하게 알려요: 하던 기술을 마치면 그 자리에 멈춰 기를 모으고(보스 그림이 아는 자세 pose를 잠깐 빌려 씀),
   - 화면 가운데 큰 띠(#doomban: 해골·「이름」·어떻게 피하는지), 보스 체력 막대 아래 시전 막대(#doombar: 남은 초·끊기 막대),
   - 죽는 땅은 짙은 진홍에 검은 빗금이 흐르는 바탕(보통 기술의 붉은 깜빡임과 다르게), 살 곳은 금빛, 다음 차례에 죽을 곳은 옅은 빗금,
   - 화면 가장자리 붉은 맥박(#doomv)과 심장 소리(빨라짐)·종소리·라이저.
   보스마다 피하는 법이 달라요(CFG.m): 안전 원 safe · 그림자 숨기 cover · 멀리 out · 품 안 in · 돌진 줄 charge · 등 뒤 behind ·
   쫓아오는 운석 meteors · 격자 checker · 안→밖 inout · 반쪽→반쪽 halves · 끌어당김 pull · 따라오는 그물 follow · 포격 줄 lanes.
   brk가 있는 보스(성주·대족장)는 시전 동안 최대 체력의 그만큼을 깎으면 끊겨서 그로기.
   다 버티면 보스가 잠깐 그로기(받는 피해 +50%)에 5초 동안 받는 피해 +30%. 졸개도 휘말리면 쓰러져요.
   game.js 갈고리: 적 루프(Doom.tick이 참이면 그 보스 AI는 쉼, 판정은 늘 내 캐릭터 me), draw(Doom.drawProps: 선돌·금화 더미·운석·고치), drawSkillFx(Doom.draw: 바닥),
   drawLabels(Doom.hud), respawn(e.doom·doomN 지움). 도감엔 안 읽어요.
   2인 협동(coop.js): 방장이 시작하면 'doom'(보스·씨앗·노리는 사람 tg·그때 자리)을 보내고, 친구 쪽은 거울 보스에 같은 바닥을 만들어(netStart) 제 캐릭터만 판정해요.
   무늬를 정하는 주사위는 씨앗(D.rnd)이라 둘이 같고, '나를 겨누는' 무늬는 보스가 노리던 사람(who)을 겨눠요. 끝(끊김·쓰러짐)은 방장이 'doomx'로. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const AT = [.7, .3];   // 체력이 이만큼 아래로 내려가면 한 번씩
  const CD = 10;   // 한 번 쓴 뒤 다음 즉사기까지 적어도
  const PAL = ['#1a0306', '#4a0710', '#8a0f1c', '#c81e2a', '#ff4a3a', '#ffb0a0', '#ffffff'];   // 즉사기 진홍 (pixelfx 팔레트)
  // 보스마다: n 이름 · h 피하는 법 · m 방식 · pose 기를 모으는 자세(그 보스 그림이 아는 상태)·pt 그 자세의 e.t · idle 평소 상태 · fx 터지는 그림 · pal · brk 끊기(최대 체력 몫) · r
  const CFG = {
    ordun:     { n: '뿌리 심판', h: '빛나는 원 안으로!', m: 'safe', pose: 'summonW', fx: ['earth-spike', 'thorns', 'root-snare'] },
    keeper:    { n: '등대의 눈', h: '선돌 뒤 그림자에 숨어요!', m: 'cover', prop: 'stone', pose: 'summonW', fx: ['holy-pillar', 'smite'], pal: 'light' },
    queen:     { n: '늪의 철퇴', h: '망치가 닿지 않게 멀리!', m: 'out', r: 7.4, pose: 'smashW', pt: .01, fx: ['ground-slam', 'earth-spike', 'quake'] },
    redback:   { n: '붉은 폭주', h: '돌진 줄에서 비켜요 · 두 번!', m: 'charge', pose: 'summonW', fx: ['dirt-explosion', 'heavy-landing'] },
    frost:     { n: '절대 영도', h: '거인 품 안으로!', m: 'in', r: 3.6, pose: 'summonW', fx: ['frost-nova', 'ice-spikes'], pal: 'cold' },
    lord:      { n: '왕의 처형', h: '등 뒤로 돌아가거나 때려서 끊어요!', m: 'behind', brk: .055, pose: 'summonW', fx: ['heavy-cleave', 'scythe-reap'] },
    ashlord:   { n: '화산 대분화', h: '떨어지는 바위를 피해 계속 달려요 · 세 번!', m: 'meteors', pose: 'summonW', fx: ['big-explosion', 'fire-ring', 'flame-pillar'], pal: 'fire' },
    stormward: { n: '심판의 격자', h: '번개 칸을 피해 · 두 번 건너요!', m: 'checker', pose: 'summonW', fx: ['lightning-strike', 'thunderclap'] },
    rift:      { n: '별 붕괴', h: '안으로 들어갔다가 → 다시 밖으로!', m: 'inout', pose: 'summonW', fx: ['implosion', 'star-fall', 'dark-explosion'], pal: 'void' },
    rift_true: { n: '종말의 일식', h: '빨려 들지 말고 밖으로 버텨요!', m: 'pull', r: 5.4, pose: 'summonW', fx: ['dark-explosion', 'implosion'], pal: 'void' },
    dragon:    { n: '멸망의 숨결', h: '반대쪽으로 → 다시 건너요!', m: 'halves', pose: 'skyW', fx: ['flame-pillar', 'dark-explosion'], pal: 'drag' },
    brood:     { n: '여왕의 고치', h: '그물이 멈추면 바로 빠져나와요!', m: 'follow', pose: 'climbW', pt: .25, fx: ['root-snare', 'acid-splash'], pal: 'web' },
    gobking:   { n: '황금 대폭발', h: '금화 더미 뒤에 숨어요!', m: 'cover', prop: 'gold', pose: 'laugh', pt: .75, fx: ['big-explosion', 'explosion', 'smoke-bomb'] },
    sandwhale: { n: '대지 삼킴', h: '빨려 들지 말고 밖으로!', m: 'pull', r: 4.8, pose: 'inhaleW', pt: .2, idle: 'up', fx: ['dirt-explosion', 'quake'] },
    corsair:   { n: '전 함포 사격', h: '포탄이 비켜 가는 한 줄로!', m: 'lanes', pose: 'callW', fx: ['explosion', 'big-explosion', 'smoke-bomb'] },
    ogrechief: { n: '피의 의식', h: '멀리 달아나거나 때려서 끊어요!', m: 'out', r: 7.6, brk: .05, pose: 'cslamW', pt: .1, fx: ['ground-slam', 'dark-explosion'], pal: 'blood' },
  };
  const FALLBACK = { n: '최후의 일격', h: '멀리 달아나요!', m: 'out', r: 7, pose: null, fx: ['ground-slam', 'dark-explosion'] };
  // 균열의 군주는 빌린 몸(kind)의 즉사기, 참모습은 따로
  const idOf = e => e.trueForm ? 'rift_true' : e.bossId === 'riftlord' ? e.kind : e.bossId || e.kind || 'ordun';
  const cfgOf = id => CFG[id] || FALLBACK;
  const palOf = k => k === 'light' || k === 'cold' || k === 'fire' ? ELEM_PAL[k] : k === 'void' ? VOID_PAL : k === 'drag' ? (typeof DR_VPAL !== 'undefined' ? DR_VPAL : VOID_PAL)
    : k === 'web' ? (window.DN && DN.WEB_PAL) || null : k === 'blood' ? PAL : null;

  /* ---------- 소리: 있던 샘플을 늦추고 겹침 ---------- */
  const SND = {
    doom_toll: { L: [[['fbell'], .75, 0, .5], [['rumble'], .5, .04], [['deep1'], .45, 0, .6], [['sk_dark'], .3, .08, .7]], syn: 0, rate: [1, 1], duck: 3 },   // 낮은 종 '데에엥'
    doom_tick: { L: [[['deep1'], .5, 0, .55], [['imp_df'], .22, 0, .6]], syn: 0, rate: [1, 1] },   // 심장 소리
    doom_riser: { L: [[['riser'], .55, 0, .7], [['sk_dark'], .25, .3, .6]], syn: 0, rate: [1, 1] },
    doom_blast: { L: [[['boom'], .7], [['crush'], .5, .02], [['thunder_crack'], .4, .03, .75], [['rumble'], .55, .08, .7], [['deep1'], .5, 0, .55]], syn: 0, rate: [.9, .95], duck: 2 },
    doom_kill: { L: [[['fbell'], .6, .05, .42], [['sk_dark'], .5, 0, .55], [['rumble'], .4, .1, .6]], syn: 0, rate: [1, 1], duck: 4 },
    doom_safe: { L: [[['holy_bell'], .35], [['shimmer'], .3, .08]], syn: 0, rate: [1, 1] },
    doom_break: { L: [[['crush'], .55], [['clang_h'], .45, .02, .8], [['boom_dull'], .5, .01], [['fbell'], .35, .1, .8]], syn: 0, rate: [.95, 1.05], duck: 1.5 },
  };
  if (typeof SFX !== 'undefined') {
    Object.assign(SFX, SND);
    if (typeof SAMPLE_NAMES !== 'undefined') for (const s of Object.values(SND)) for (const l of s.L) for (const n of l[0]) if (!SAMPLE_NAMES.includes(n)) SAMPLE_NAMES.push(n);
  }

  /* ---------- 싸움터 ---------- */
  function arenaOf(e) {
    const g = MAP.bossGate;
    if (g && g.room && Math.hypot(e.x - g.room.x, e.y - g.room.y) < g.room.r + 3) return { x: g.room.x, y: g.room.y, r: g.room.r };
    return { x: e.x, y: e.y, r: 12 };   // 균열의 군주: 열린 땅
  }
  const inA = (D, x, y) => { const dx = x - D.A.x, dy = y - D.A.y, r = D.A.r + 1.2; return dx * dx + dy * dy < r * r; };
  const okSpot = (D, x, y, r = .8) => canStand(x, y, r) && Math.hypot(x - D.A.x, y - D.A.y) < D.A.r - 1.2;
  const wave = (D, o) => { const w = Object.assign({ t0: 0, done: false, ready: !o.setup }, o); D.waves.push(w); return w; };
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // 무늬가 겨누는 사람: 혼자면 나, 협동이면 보스가 노리던 사람(tg 'h' 방장·'g' 친구) — 시작 순간은 방장이 보낸 자리(D.fix)
  const CO = () => window.Coop && Coop.on && Coop.peer && Coop.peer.M ? Coop : null;
  const who = D => { if (D.fix) return D.fix; const c = CO(); if (!c || !D.tg) return D.me; return (D.tg === 'g') === !!c.guest ? D.me : c.peer.M; };
  const disc = (cx, cy, r) => (x, y) => (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r;

  /* ---------- 방식마다 차례(wave) 짜기: kill(x,y) 죽는 곳 · hl 살 곳(금빛) · at 판정 시각 ---------- */
  const MECH = {
    safe(D) {   // 오르둔: 둘레가 모두 뿌리에 꿰이고, 사당 빛이 비치는 원 셋만 살아요
      const { e } = D, p = who(D), S = [];
      for (let k = 0; k < 120 && S.length < 3; k++) {
        const a = D.rnd() * TAU, d = 3 + D.rnd() * 6.5, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!okSpot(D, x, y, 1.1) || Math.hypot(x - e.x, y - e.y) < e.r + 2.6 || S.some(q => Math.hypot(q.x - x, q.y - y) < 5)) continue;
        S.push({ x, y, r: 1.7 });
      }
      if (!S.length) S.push({ x: p.x, y: p.y, r: 1.9 });
      D.safe = S;
      const inS = (x, y) => S.some(q => (x - q.x) * (x - q.x) + (y - q.y) * (y - q.y) < q.r * q.r);
      wave(D, { at: 4.2, kill: (x, y) => !inS(x, y), hl: inS });
    },
    cover(D) {   // 하르벤·짤그락: 보스에게서 쏟아지는 빛·불길을 선돌·금화 더미가 가린 그림자만 살아요
      const { e, C } = D, p = who(D), P = [], a0 = Math.atan2(p.y - e.y, p.x - e.x);
      for (let k = 0; k < 3; k++) for (let tr = 0; tr < 40; tr++) {
        const a = a0 + 1.05 + k * 2.09 + (D.rnd() - .5) * .5, d = 3.8 + D.rnd() * 2.4, x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d;
        if (!okSpot(D, x, y, 1) || P.some(q => Math.hypot(q.x - x, q.y - y) < 3)) continue;
        P.push({ x, y, r: .95, h: C.prop === 'gold' ? 1.5 : 2.9, kind: C.prop, t0: 0 }); break;
      }
      if (!P.length) return MECH.out(D);
      D.props = P;
      const sx = e.x, sy = e.y;
      const shade = (x, y) => {
        const vx = x - sx, vy = y - sy, L = Math.sqrt(vx * vx + vy * vy); if (L < .5) return false;
        for (const q of P) {
          const qx = q.x - sx, qy = q.y - sy, u = (qx * vx + qy * vy) / L;
          if (u <= 0 || L < u) continue;
          if (qx * qx + qy * qy - u * u < q.r * q.r * 1.1) return true;
        }
        return false;
      };
      wave(D, { at: 4.4, kill: (x, y) => !shade(x, y), hl: shade, src: [sx, sy] });
    },
    out(D) {   // 두르감·바르곤: 보스 둘레 큰 원 — 멀리
      const { e, C } = D, r = C.r || 7.2, cx = e.x, cy = e.y;
      wave(D, { at: 4.2, kill: disc(cx, cy, r), slam: [cx, cy] });
    },
    in(D) {   // 이스베른: 둘레가 모두 얼어붙고, 거인 품만 살아요
      const { e, C } = D, r = C.r || 3.5, cx = e.x, cy = e.y, inR = disc(cx, cy, r);
      wave(D, { at: 4.2, kill: (x, y) => !inR(x, y), hl: inR });
    },
    behind(D) {   // 성주: 앞쪽 240°를 대검이 쓸어요 — 등 뒤, 또는 끊기
      const { e } = D, p = who(D), a = Math.atan2(p.y - e.y, p.x - e.x), ca = Math.cos(a), sa = Math.sin(a), cosH = Math.cos(2.1), cx = e.x, cy = e.y;
      D.lockYaw = a; e.yaw = a;
      const kill = (x, y) => { const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy); return d < 2.3 || dx * ca + dy * sa >= cosH * d; };
      wave(D, { at: 4.4, kill, hl: (x, y) => !kill(x, y) && (x - cx) * (x - cx) + (y - cy) * (y - cy) < 81 });
    },
    charge(D) {   // 붉은등: 그때마다 나를 겨눈 굵은 돌진 줄 두 번
      const { e } = D;
      let t = 0;
      for (let k = 0; k < 2; k++) {
        const T = k ? 1.8 : 3.4;
        wave(D, {
          t0: t, at: t + T, n: k,
          setup(w) {
            const p = who(D), sx = e.x, sy = e.y, a = Math.atan2(p.y - sy, p.x - sx), ca = Math.cos(a), sa = Math.sin(a), hw = 1.7;
            let L = 4; for (let d = 1; d <= 26; d += .5) { if (!canStand(sx + ca * d, sy + sa * d, 1)) break; L = d; }
            w.ex = sx + ca * Math.max(1, L - .6); w.ey = sy + sa * Math.max(1, L - .6); w.a = a; D.lockYaw = a;
            w.kill = (x, y) => { const dx = x - sx, dy = y - sy, u = dx * ca + dy * sa, v = dy * ca - dx * sa; return u > -e.r && u < L + .8 && v < hw && v > -hw; };
            bossVoice(e, 'grunt', 1.1); sound('boss_lift', .7); fsQuake('v', 2.4, .3, 14);
          },
          fire(w) { D.mv = { sx: e.x, sy: e.y, ex: w.ex, ey: w.ey, t: 0, T: .3 }; sound('boss_roll', 1); sound('sk_charge', .8); },
        });
        t += T + .4;
      }
    },
    meteors(D) {   // 재의 군주: 내가 선 자리에 큰 바위가 차례로 셋 — 멈추면 맞아요
      let t0 = 0, at = 3.2;
      for (let k = 0; k < 3; k++) {
        wave(D, {
          t0, at, n: k, meteor: true,
          setup(w) {
            const p = who(D); let cx = p.x, cy = p.y;
            const dx = cx - D.A.x, dy = cy - D.A.y, d = Math.hypot(dx, dy), m = D.A.r - 1;
            if (d > m) { cx = D.A.x + dx / d * m; cy = D.A.y + dy / d * m; }
            w.cx = cx; w.cy = cy; w.r = 3.4; w.kill = disc(cx, cy, w.r);
            sound('sig_warn', .7);
          },
        });
        t0 = at - 1.1; at += 1.4;
      }
    },
    checker(D) {   // 번개빛 수호자: 바둑판 칸 — 내가 선 칸 쪽이 먼저, 그다음 나머지
      const p = who(D), a = D.rnd() * TAU, ca = Math.cos(a), sa = Math.sin(a), s = 3, ox = D.A.x, oy = D.A.y;
      const par = (x, y) => { const u = ((x - ox) * ca + (y - oy) * sa) / s, v = ((y - oy) * ca - (x - ox) * sa) / s; return (Math.floor(u) + Math.floor(v)) & 1; };
      const P0 = par(p.x, p.y);
      wave(D, { at: 4.2, kill: (x, y) => par(x, y) === P0, bolt: true });
      wave(D, { at: 5.8, kill: (x, y) => par(x, y) !== P0, bolt: true });
    },
    inout(D) {   // 틈을 지키는 것: 바깥이 먼저 무너지고(안으로), 곧 가운데가 무너져요(밖으로)
      const { e } = D, cx = e.x, cy = e.y, r1 = 3.9, r2 = 5.4, in1 = disc(cx, cy, r1), in2 = disc(cx, cy, r2), in3 = disc(cx, cy, r2 + 2.4);
      wave(D, { at: 4.2, kill: (x, y) => !in1(x, y), hl: in1 });
      wave(D, { at: 5.9, kill: in2, hl: (x, y) => !in2(x, y) && in3(x, y), imp: [cx, cy] });
    },
    halves(D) {   // 용: 내가 선 반쪽이 먼저 타고, 곧 나머지 반쪽
      const p = who(D), A = D.A; let nx = p.x - A.x, ny = p.y - A.y; const d = Math.hypot(nx, ny);
      if (d < 1.5) { const a = D.rnd() * TAU; nx = Math.cos(a); ny = Math.sin(a); } else { nx /= d; ny /= d; }
      const side = (x, y) => (x - A.x) * nx + (y - A.y) * ny > 0;
      wave(D, { at: 4.4, kill: side });
      wave(D, { at: 6.2, kill: (x, y) => !side(x, y) });
    },
    pull(D) {   // 모래고래·참모습: 입(가슴)으로 빨아들이고, 다 빨려 든 곳을 삼켜요
      const { e, C } = D; let c = [e.x, e.y];
      if (e.dn === 'sandwhale' && window.DN && DN.WH) c = DN.WH.mouthAt(e);
      D.lockYaw = e.yaw;
      D.pull = { x: c[0], y: c[1], v0: 1.6, v1: 3.7 };
      wave(D, { at: 4.6, kill: disc(c[0], c[1], C.r || 5), imp: c });
    },
    follow(D) {   // 거미 여왕: 머리 위 큰 고치 그물이 나를 따라오다 멈추고, 곧 떨어져요
      const p = who(D);
      D.fol = { x: p.x, y: p.y, lock: 2.8, r: 3.6 };
      wave(D, { at: 4.0, kill: (x, y) => { const F = D.fol; return (x - F.x) * (x - F.x) + (y - F.y) * (y - F.y) < F.r * F.r; } });
    },
    lanes(D) {   // 모르그: 배를 가로지르는 포격 줄 — 한 줄만 비어요
      const p = who(D), A = D.A, sh = MAP.ship, a = sh ? sh.a : 0, ca = Math.cos(a), sa = Math.sin(a), LW = 2.6;
      const lane = (x, y) => Math.floor(((x - A.x) * ca + (y - A.y) * sa) / LW + .5);
      const mine = lane(p.x, p.y), ok = [];
      for (let k = -8; k <= 8; k++) {
        if (Math.abs(k - mine) < 1) continue;
        let n = 0; for (let v = -A.r; v <= A.r; v += .8) { const x = A.x + ca * k * LW - sa * v, y = A.y + sa * k * LW + ca * v; if (okSpot(D, x, y, .6)) n++; }
        if (n >= 3) ok.push(k);
      }
      const near = ok.filter(k => Math.abs(k - mine) <= 4);
      const safeK = (near.length ? near : ok.length ? ok : [mine + 1])[Math.floor(D.rnd() * (near.length || ok.length || 1))];
      D.lanes = { ca, sa, LW, safeK };
      wave(D, { at: 4.4, kill: (x, y) => lane(x, y) !== safeK, hl: (x, y) => lane(x, y) === safeK, cannon: true });
    },
  };

  /* ---------- 시작 ---------- */
  const HUDCSS = `
  #doomban { position: fixed; left: 50%; top: 23%; transform: translateX(-50%); z-index: 44; pointer-events: none; display: none; text-align: center; padding: 8px 46px 10px;
    background: linear-gradient(90deg, rgba(30, 2, 6, 0) 0%, rgba(30, 2, 6, .9) 14% 86%, rgba(30, 2, 6, 0) 100%); border-top: 2px solid #c81e2a; border-bottom: 2px solid #c81e2a; white-space: nowrap; }
  #doomban.on { display: block; animation: doomIn .42s steps(5) both; }
  #doomban.out { display: block; animation: doomOut .4s steps(4) both; }
  #doomban .dl { font-size: 12px; font-family: Galmuri11, sans-serif; color: #ff6a5a; letter-spacing: 6px; }
  #doomban .dl img { width: 18px; height: 18px; image-rendering: pixelated; vertical-align: -4px; margin: 0 6px; }
  #doomban .dn { font-size: 30px; font-family: Galmuri14, sans-serif; color: #fff0e8; text-shadow: 2px 2px 0 #5a0610, -2px 0 0 #5a0610, 0 -2px 0 #5a0610; margin: 2px 0; }
  #doomban .dh { font-size: 15px; font-family: Galmuri14, sans-serif; color: #ffd86a; }
  @keyframes doomIn { 0% { transform: translateX(-50%) scale(1.8); opacity: 0; } 60% { transform: translateX(-50%) scale(.94); opacity: 1; } 100% { transform: translateX(-50%) scale(1); opacity: 1; } }
  @keyframes doomOut { 0% { opacity: 1; } 100% { opacity: 0; } }
  #doombar { display: none; margin-top: 4px; }
  #doombar .dt { display: inline-block; font-size: 12px; font-family: Galmuri11, sans-serif; color: #ffe2da; background: rgba(54, 4, 10, .94); border: 1px solid #ff3b3b; padding: 1px 10px; }
  #doombar .dt img { width: 12px; height: 12px; image-rendering: pixelated; vertical-align: -1px; margin-right: 5px; }
  #doombar .dt b { color: #ffd86a; font-weight: normal; margin-left: 6px; }
  #doombar .dc { position: relative; height: 8px; background: #1a0508; border: 2px solid #12030a; box-shadow: 0 0 0 1px #c81e2a; margin-top: 2px; }
  #doombar .dc i { display: block; height: 100%; width: 0; background: linear-gradient(#ff6a52 0 50%, #c81e2a 50% 100%); }
  #doombar .dc s { position: absolute; right: 4px; top: -13px; font-size: 10px; font-family: Galmuri9, sans-serif; color: #ffb0a0; text-decoration: none; }
  #doombar .bk { display: none; height: 5px; background: #241a08; border: 1px solid #120b06; box-shadow: 0 0 0 1px #c89a2a; margin-top: 3px; }
  #doombar .bk i { display: block; height: 100%; width: 0; background: #ffd23c; }
  #doombar.brk .bk { display: block; }
  #doomv { position: fixed; inset: 0; pointer-events: none; opacity: 0; z-index: 5;
    box-shadow: inset 0 0 0 38px rgba(110, 0, 12, .42), inset 0 0 0 64px rgba(110, 0, 12, .26), inset 0 0 0 92px rgba(110, 0, 12, .12); }
  body:has(#scene.open) #doomban, body:has(#bossintro.open) #doomban { display: none !important; }`;
  // 9x9 도트 해골 (글꼴에 ☠가 없어서 그림으로)
  const SKULL = ['..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'XX..X..XX', 'XX..X..XX', 'XXXXOXXXX', '.XXXXXXX.', '..X.X.X..', '..XXXXX..'];
  let skullURL = '';
  function skull() {
    if (skullURL) return skullURL;
    const c = document.createElement('canvas'); c.width = c.height = 9; const g = c.getContext('2d');
    SKULL.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') { g.fillStyle = '#ffece4'; g.fillRect(x, y, 1, 1); } else if (ch === 'O') { g.fillStyle = '#6a0a14'; g.fillRect(x, y, 1, 1); } }));
    return (skullURL = c.toDataURL());
  }
  let built = false;
  function build() {
    if (built || !document.body) return built;
    built = true;
    const st = document.createElement('style'); st.id = 'doomcss'; st.textContent = HUDCSS; document.head.appendChild(st);
    const ban = document.createElement('div'); ban.id = 'doomban'; document.body.appendChild(ban);
    const v = document.createElement('div'); v.id = 'doomv'; document.body.appendChild(v);
    const bb = $('bossbar');
    if (bb) { const d = document.createElement('div'); d.id = 'doombar'; d.innerHTML = '<div class="dt"></div><div class="dc"><i></i><s></s></div><div class="bk"><i></i></div>'; bb.appendChild(d); }
    return true;
  }
  let banUntil = 0;
  function banner(D) {
    if (!build()) return;
    const b = $('doomban'), im = `<img src="${skull()}" alt="">`;
    b.innerHTML = `<div class="dl">${im}즉 사 기${im}</div><div class="dn">「${D.C.n}」</div><div class="dh">${D.C.h}</div>`;
    b.className = ''; void b.offsetWidth; b.className = 'on';
    banUntil = G.time + 3;
  }
  // me: 판정할 내 캐릭터 · net: 협동 친구 쪽(방장이 보낸 시작 { seed, tg, ex, ey, eyaw, tx, ty })
  function start(e, id, me, net) {
    const C = cfgOf(id), p = me || G.player, A = arenaOf(e), c = CO();
    const seed = net ? net.seed : Math.random() * 4294967296 | 0, tg = net ? net.tg : c && e.coopTg === 'g' ? 'g' : 'h';
    const D = { id, C, e, A, me: p, tg, seed, rnd: rng(seed), net: !!net, t: 0, waves: [], props: [], hp0: e.hp, need: C.brk ? e.maxHp * C.brk : 0, beatAt: -9, pose: C.pose, pt: C.pt ?? .5, idle: C.idle || 'chase', lockYaw: null, mv: null, rec: null };
    const e0 = [e.x, e.y, e.yaw];
    if (net) { e.x = net.ex; e.y = net.ey; e.yaw = net.eyaw; D.A = arenaOf(e); }   // 친구 쪽 거울 보스: 방장 쪽 그 순간 자리에서 짜요
    const t0 = net ? { x: net.tx, y: net.ty } : who(D), fx = D.fix = { x: t0.x, y: t0.y };
    try { (MECH[C.m] || MECH.out)(D); } finally { D.fix = null; }
    D.end = Math.max(...D.waves.map(w => w.at));
    e.doom = D; e.doomN = (e.doomN || 0) + 1; e.vx = e.vy = 0;
    if (c && !net && c.host) c.doomStart(e, { id, seed, tg, ex: e0[0], ey: e0[1], eyaw: e0[2], tx: fx.x, ty: fx.y });
    // 못 피하게 묶어 두는 것들은 풀어 줘요 (사슬·뿌리·거미줄·손아귀·혀) — 피할 수 있어야 즉사기예요
    p.rootT = 0; p.bindT = 0; p.webT = 0; p.webRoot = 0; p.heldZ = 0; p.holdBy = null; p.pull = 0; p.puller = null;
    if (G.sigs) G.sigs = G.sigs.filter(g => g.done);   // 하던 대표기 예고는 거둬요 (바닥이 겹쳐 헷갈리지 않게)
    banner(D);
    sound('doom_toll'); bossVoice(e, 'roar', 1.25); e._voxR = G.time;
    e.flash = .25; G.shake = Math.max(G.shake, .55); fsQuake('v', 6, .8, 9); padRumble(1, .7, 600); G.hitstop = Math.max(G.hitstop || 0, .12);
    fsFocus(e.x, e.y, 2.5, { life: .55, n: 36, al: .6 });
    pfx('charge-up', e.x, e.y, { z: 1.4, r: 2.4, life: Math.min(4.5, D.waves[0].at), palette: PAL, follow: e });
    for (let k = 0; k < 3; k++) G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time + k * .12, r: 2 + k * 1.6, col: [255, 40, 50], T: .55, slam: k === 0 });
    return D;
  }

  /* ---------- 매 프레임 ---------- */
  const idleOk = (e, D0) => e.state === (D0 ? D0.idle : (cfgOf(idOf(e)).idle || 'chase')) && !e.rs && !(e.riftShield > 0) && !(e.jz > .4 && e.kind !== 'dragon');
  // me: 내 캐릭터(협동에서 몹 루프가 G.player를 친구 거울로 바꿔 끼운 동안에도), over: 내가 쓰러졌는지
  function tick(e, dt, dx, dy, dist, me, over) {
    if (window.GALLERY || e.type !== 'boss' || e.offstage) return false;
    const id = idOf(e);
    if (e.doomFor !== id) { e.doomFor = id; e.doomN = 0; e.doom = null; }
    let D = e.doom;
    me = me || G.player; if (over == null) over = G.over;
    if (!D) {   // 시작: 보스가 노리는 사람(G.player) 기준
      if (e.doomCd > 0) e.doomCd -= dt;
      const n = e.doomN || 0;
      if (n >= AT.length || G.over || G.pro || MAP.town || !e.awake || e.hp / e.maxHp > AT[n] || e.doomCd > 0 || G.bossIntro) return false;
      if (!idleOk(e) || Math.hypot(G.player.x - e.x, G.player.y - e.y) > 18) return false;
      D = start(e, id, me);
    }
    const P0 = G.player, O0 = G.over; G.player = me; G.over = over;   // 여기부터는 내 캐릭터로 (판정·끌림·글)
    try { return run(D, dt, dx, dy); }
    finally { G.player = P0; if (P0 !== me) G.over = O0; }   // 친구 차례였으면 그 값으로 (내가 쓰러진 건 me.hp로 몹 루프가 알아요)
  }
  // 협동 친구 쪽: 방장이 보낸 시작으로 거울 보스에 같은 바닥 (보스 몸·상태는 방장 스냅샷이 움직여요)
  function netStart(e, m) { if (!e || !alive(e)) return; if (e.doom) finish(e.doom, 'net'); start(e, m.id, G.player, m); }
  function netEnd(e, why) { const D = e && e.doom; if (!D) return; if (why === 'broke') { D.waves.forEach(w => { w.done = true; }); sound('doom_break'); setStatus(`즉사기 「${D.C.n}」가 끊겼어요! 그로기`, 2.6); } finish(D, why); }
  function netTick(e, dt) { const D = e.doom; if (!D || !D.net) return; if (!alive(e)) { finish(D, 'dead'); return; } run(D, dt, G.player.x - e.x, G.player.y - e.y); }
  function run(D, dt, dx, dy) {
    const e = D.e, p = G.player, c = CO();
    if (G.over && !(c && !c.peer.dead)) { finish(D, 'over'); return true; }   // 둘 다(혼자면 나) 쓰러지면 그만
    D.t += dt;
    // 끊기: 시전 동안 최대 체력의 brk만큼 깎으면
    if (!D.net && D.need && D.rec == null && D.hp0 - e.hp >= D.need) { broke(D); return true; }
    // 몸: 멈춰서 기를 모아요 (돌진 중엔 구르기, 끝나면 잠깐 그로기) — 친구 쪽 거울 보스는 방장 스냅샷이 움직여요
    if (!D.net) {
    e.vx = e.vy = 0;
    if (D.mv) {
      const M = D.mv; M.t += dt; const k = EASE.outQuad(clamp(M.t / M.T, 0, 1));
      e.x = lerp(M.sx, M.ex, k); e.y = lerp(M.sy, M.ey, k);
      if (Math.random() < .8) dustRing(e.x, e.y, 2, .4, [150, 110, 90]);
      if (M.t >= M.T) { D.mv = null; bossImpact(e.x, e.y, 1.5, { pfx: 'heavy-landing' }); }
    }
    e.state = D.mv ? 'roll' : D.rec != null ? 'groggy' : D.pose || e.state; e.t = D.rec != null ? Math.max(.05, D.rec) : D.pt;
    if (D.lockYaw != null) e.yaw += clamp(angDiff(D.lockYaw, e.yaw), -6 * dt, 6 * dt);
    else if (D.rec == null) e.yaw += clamp(angDiff(Math.atan2(dy, dx), e.yaw), -2 * dt, 2 * dt);
    if (e.kind === 'dragon') e.jz = lerp(e.jz || 0, D.rec != null ? 0 : 2.4, 1 - Math.exp(-dt * 3));
    }
    // 차례 준비·판정
    for (const w of D.waves) if (!w.ready && D.t >= w.t0) { w.ready = true; w.t0 = D.t; w.setup(w); }
    const w = D.waves.find(q => !q.done);
    if (w && w.ready) {
      const k = clamp((D.t - w.t0) / (w.at - w.t0), 0, 1), iv = lerp(.85, .2, k * k);
      if (D.t - D.beatAt >= iv) { D.beatAt = D.t; sound('doom_tick', .6 + .5 * k); }
      if (!w.rise && w.at - D.t < 1.15) { w.rise = true; sound('doom_riser', .8); if (w.meteor) pfx('meteor', w.cx, w.cy, { r: 2.6, light: .9 }); }
      if (w.cannon && !w.shot && w.at - D.t < .75) { w.shot = true; for (let k2 = 0; k2 < 4; k2++) later(k2 * .09, () => sound('cannon', .7)); sound('cball_fly', .8); }
      if (D.t >= w.at) fire(D, w);
    }
    // 끌어당김: 시간이 갈수록 세게
    if (D.pull && D.rec == null && !(p.leap)) {
      const P = D.pull, k = clamp(D.t / D.end, 0, 1), v = lerp(P.v0, P.v1, k), ddx = P.x - p.x, ddy = P.y - p.y, d = Math.hypot(ddx, ddy);
      if (d > .3 && d < D.A.r + 4) moveBy(p, ddx / d * v * dt, ddy / d * v * dt, .4);
      for (let q = 0; q < 2; q++) { const a = Math.random() * TAU, r = 3 + Math.random() * 7; G.sparks.push({ x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a) * r, z: .1 + Math.random() * .6, vx: -Math.cos(a) * (5 + 4 * k), vy: -Math.sin(a) * (5 + 4 * k), vz: 0, t: 0, life: r / (6 + 4 * k), color: e.dn ? [214, 184, 120] : [190, 150, 255], small: true, float: true }); }
    }
    // 따라오는 그물
    if (D.fol && D.t < D.fol.lock) { const F = D.fol, k = 1 - Math.exp(-dt * 3.4), tp = who(D); F.x = lerp(F.x, tp.x, k); F.y = lerp(F.y, tp.y, k); }
    else if (D.fol && !D.fol.said) { D.fol.said = true; sound('web_snare', .9); setStatus('그물이 멈췄다 · 지금 빠져나와요!', 1.4); }
    // 보스 둘레 붉은 기운
    if (D.rec == null && Math.random() < .9) { const a = Math.random() * TAU, r = Math.random() * e.r * 1.3; G.sparks.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, z: .3 + Math.random() * 2, vx: 0, vy: 0, vz: 2 + Math.random() * 2, t: 0, life: .5 + Math.random() * .4, color: Math.random() < .55 ? [255, 50, 56] : [60, 4, 14], small: true, float: true }); }
    // 다 버팀 → 잠깐 그로기
    if (!w && D.rec == null) {
      D.rec = 1.6;
      if (!G.over) {
        if (!D.net) { e.vulnT = Math.max(e.vulnT || 0, 5); e.vulnK = Math.max(e.vulnT > 0 ? e.vulnK || 0 : 0, .3); }
        sound('doom_safe'); pfx('blessing', p.x, p.y, { r: 1, light: .6 });
        setStatus(`즉사기 「${D.C.n}」를 버텼다! 빈틈 — 5초 동안 받는 피해 +30%`, 2.8); bossStagger(e);
      }
    }
    if (D.rec != null && (D.rec -= dt) <= 0) finish(D);
    return true;
  }
  function fire(D, w) {
    w.done = true;
    if (w.fire) w.fire(w);
    boom(D, w);
    const p = G.player, e = D.e;
    if (!G.over && inA(D, p.x, p.y) && w.kill(p.x, p.y)) die(D);
    else if (!G.over && D.waves.some(q => !q.done)) sound('shim_soft', .6);
    if (!D.net) for (const o of G.enemies) if (o !== e && !o.net && alive(o) && o.type !== 'boss' && inA(D, o.x, o.y) && w.kill(o.x, o.y)) envHit(o, o.type === 'elite' ? .6 : 1, [255, 60, 60], '즉사기에 졸개들이 휩쓸렸어요!');
  }
  function boom(D, w) {
    const C = D.C, A = D.A, p = G.player, pal = palOf(C.pal), fx = C.fx, pts = [];
    for (let k = 0; k < 300 && pts.length < 11; k++) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (A.r + .6), x = A.x + Math.cos(a) * d, y = A.y + Math.sin(a) * d;
      if (Math.hypot(x - p.x, y - p.y) > 12 || !w.kill(x, y) || pts.some(q => Math.hypot(q[0] - x, q[1] - y) < 2.3)) continue;
      pts.push([x, y]);
    }
    pts.forEach(([x, y], i) => {
      pfx(fx[i % fx.length], x, y, { r: 1.3 + Math.random() * .5, delay: i * .035, light: .75, ...(pal ? { palette: pal } : {}) });
      if (i < 5) shock(x, y, { r: 2, col: [255, 70, 60], n: 8, slam: i < 2 });
      if (w.bolt) G.zaps.push({ a: [x + .5, y - 7], b: [x, y], t: .22, col: [255, 255, 255] });
    });
    if (w.bolt) sound('thunder', .9);
    if (w.slam) bossImpact(w.slam[0], w.slam[1], 2.6, {});
    if (w.imp) pfx('implosion', w.imp[0], w.imp[1], { r: 3, light: .9, ...(pal ? { palette: pal } : {}) });
    if (w.src) pfx(C.fx[0], w.src[0], w.src[1], { r: 2.6, light: 1, ...(pal ? { palette: pal } : {}) });
    sound('doom_blast'); G.shake = Math.max(G.shake, .9); fsQuake('v', 9, .8, 9); padRumble(1, .8, 600); G.flash = Math.max(G.flash || 0, .45);
    fsFocus(p.x, p.y, 1, { life: .3, n: 30, al: .5 });
  }
  function die(D) {
    const p = G.player;
    p.hp = 0; p.heal = 0; p.hurt = .25; G.over = true;
    sound('doom_kill'); sound('fail');
    pfx('dark-explosion', p.x, p.y, { r: 1.5, palette: PAL, light: .8 });
    burst(p.x, p.y, 1, 26, [200, 20, 36]);
    setStatus(`즉사기 「${D.C.n}」! ${deathText()}`, 1e9);
    hud();
  }
  function broke(D) {
    const e = D.e;
    D.waves.forEach(w => { w.done = true; });
    finish(D, 'broke');
    e.state = 'groggy'; e.t = 3.4; e.gauge = 100; e.vx = e.vy = 0;
    bossStagger(e); sound('doom_break');
    pfx('ice-shatter', e.x, e.y, { z: 1.4, r: 2.2, palette: PAL, light: .8 });
    for (let k = 0; k < 2; k++) G.fx.push({ type: 'ring', x: e.x, y: e.y, t0: G.time + k * .1, r: 2.4 + k * 1.4, col: [255, 214, 90], T: .45 });
    G.flash = Math.max(G.flash || 0, .3); G.shake = Math.max(G.shake, .5);
    setStatus(`즉사기 「${D.C.n}」를 끊었다! 그로기`, 2.6);
  }
  function finish(D, why) {
    const e = D.e;
    if (e.doom === D) e.doom = null;
    e.doomCd = CD; D.ended = true;
    if (D.net) return;   // 친구 쪽 거울 보스는 방장이 움직여요
    const c = CO(); if (c && c.host && why && why !== 'net') c.doomEnd(e, why);   // 끊김·쓰러짐·둘 다 쓰러짐: 친구 쪽 바닥도 거둬요
    if (why !== 'broke' && alive(e)) {
      e.state = D.idle; e.t = 0; e.cd = 1.2; e.vx = e.vy = 0;
      if (D.idle === 'up') e.upT = Math.max(e.upT || 0, 2.5);
      if (e.kind === 'rift') e.riftCd = 2.5;
    }
  }

  /* ---------- 그리기: 바닥 ---------- */
  const FILL = [178, 8, 26], STRIPE = [22, 0, 6], EDGE = [255, 64, 56], WHITE = [255, 255, 255], GOLD = [255, 214, 110], GOLD_E = [255, 248, 214], NEXT_E = [255, 120, 140];
  const blendTo = (i, c, ai) => {   // ai 0~256
    const px = pix[i], r = px & 255, g = px >> 8 & 255, b = px >> 16 & 255;
    pix[i] = (4278190080 | (b + ((c[2] - b) * ai >> 8)) << 16 | (g + ((c[1] - g) * ai >> 8)) << 8 | (r + ((c[0] - r) * ai >> 8))) >>> 0;
  };
  const AF = new Int16Array(16), AG = new Int16Array(16);
  // 판 전체(세상 픽셀, 2x2 칸)의 표시를 차례(wave)가 바뀔 때만 다시 재요 — 투영은 고정이라 카메라가 움직여도 그대로
  function mask(D, w, nx) {
    let M = D.mk;
    const dyn = D.fol && D.t < D.fol.lock + .05;
    if (M && M.w === w && M.nx === nx && !dyn) return M;
    const A = D.A, RR = A.r + 1.2, RR2 = RR * RR;
    const c = [project(A.x - RR, A.y - RR, 0), project(A.x + RR, A.y - RR, 0), project(A.x - RR, A.y + RR, 0), project(A.x + RR, A.y + RR, 0)];
    const bx0 = Math.max(0, Math.floor(Math.min(c[0].sx, c[1].sx, c[2].sx, c[3].sx))) & ~1, bx1 = Math.min(W - 1, Math.ceil(Math.max(c[0].sx, c[1].sx, c[2].sx, c[3].sx)));
    const by0 = Math.max(0, Math.floor(Math.min(c[0].sy, c[1].sy, c[2].sy, c[3].sy))) & ~1, by1 = Math.min(H - 1, Math.ceil(Math.max(c[0].sy, c[1].sy, c[2].sy, c[3].sy)));
    const gw = ((bx1 - bx0) >> 1) + 1, gh = ((by1 - by0) >> 1) + 1, n = gw * gh;
    if (!M || M.MK.length < n) M = D.mk = { MK: new Uint8Array(n), EK: new Uint8Array(n), L: new Int32Array(gh), R: new Int32Array(gh) };
    if (M.L.length < gh) { M.L = new Int32Array(gh); M.R = new Int32Array(gh); }
    Object.assign(M, { w, nx, bx0, by0, gw, gh });
    const { MK, EK, L, R } = M, du = 2 / S / R2;   // 한 칸 오른쪽으로: x += du, y -= du
    for (let gy = 0; gy < gh; gy++) {
      const v = (by0 + gy * 2 + 1 - OY) / (S * SIN), row = gy * gw, u0 = (bx0 + 1 - OX) / S;
      let x = (u0 + v) / R2, y = (v - u0) / R2;
      for (let gx = 0; gx < gw; gx++, x += du, y -= du) {
        const ddx = x - A.x, ddy = y - A.y;
        MK[row + gx] = ddx * ddx + ddy * ddy < RR2 ? (w.kill(x, y) ? 1 : w.hl && w.hl(x, y) ? 3 : nx && nx.kill(x, y) ? 2 : 0) : 0;
      }
    }
    // 가장자리 표시 (값 | 4) · 줄마다 칠할 칸 범위
    for (let gy = 0; gy < gh; gy++) {
      const row = gy * gw; let l = gw, r = -1;
      for (let gx = 0; gx < gw; gx++) {
        const j = row + gx, m = MK[j]; if (!m) { EK[j] = 0; continue; }
        if (gx < l) l = gx; r = gx;
        EK[j] = m | ((gx > 0 && MK[j - 1] !== m) || (gx < gw - 1 && MK[j + 1] !== m) || (gy > 0 && MK[j - gw] !== m) || (gy < gh - 1 && MK[j + gw] !== m) ? 4 : 0);
      }
      L[gy] = l; R[gy] = r;
    }
    return M;
  }
  function paint(D) {
    const w = D.waves.find(q => !q.done); if (!w || !w.ready || !w.kill) return;
    const nx = D.waves.find(q => !q.done && q !== w && q.ready && q.kill) || null;
    const M = mask(D, w, nx), { EK, L, R, bx0, by0, gw, gh } = M;
    const sy0 = Math.max(clipY0, by0), sy1 = Math.min(clipY1, by0 + gh * 2 - 1);
    if (sy1 < sy0) return;
    // 땅 픽셀만 칠하기 (주인공·몹·소품은 안 물듦)
    const k = clamp((D.t - w.t0) / (w.at - w.t0), 0, 1), late = k > .72, pb = Math.exp(-(D.t - D.beatAt) * 5);
    const aF = .26 + .2 * pb + (late ? .14 : 0), edgeC = late && Math.floor(G.time * 10) % 2 ? WHITE : EDGE, scroll = Math.floor(G.time * 12);
    const aS = (.5 + .15 * pb) * 256 | 0, aG = (.2 + .12 * pb), a92 = 235, a95 = 243, a70 = 179, a32 = 82;
    for (let q = 0; q < 16; q++) { AF[q] = (aF + (BAYER[q] - .5) * .1) * 256 | 0; AG[q] = (aG + (BAYER[q] - .5) * .08) * 256 | 0; }
    for (let iy = sy0; iy <= sy1; iy++) {
      const gy = (iy - by0) >> 1, r = R[gy]; if (r < 0) continue;
      const row = gy * gw, wrow = iy * W, by = (iy & 3) * 4, sc = iy + scroll;
      const x0 = Math.max(clipX0, bx0 + L[gy] * 2), x1 = Math.min(clipX1, bx0 + r * 2 + 1);
      for (let ix = x0; ix <= x1; ix++) {
        const m = EK[row + ((ix - bx0) >> 1)];
        if (!m) { if (!((ix - bx0) & 1)) ix++; continue; }
        const i = wrow + ix; if (!ground[i] || zb[i] !== groundZ[i]) continue;
        switch (m) {
          case 1: if (((ix + sc) & 15) < 5) blendTo(i, STRIPE, aS); else blendTo(i, FILL, AF[by + (ix & 3)]); break;
          case 5: blendTo(i, edgeC, a92); break;
          case 3: blendTo(i, GOLD, AG[by + (ix & 3)]); break;
          case 7: blendTo(i, GOLD_E, a95); break;
          case 2: if (((ix + sc) & 15) < 3) blendTo(i, STRIPE, a32); break;
          case 6: if (!((ix + iy) & 2)) blendTo(i, NEXT_E, a70); break;
        }
      }
    }
  }
  function draw() {
    for (const e of G.enemies) { const D = e.doom; if (D && alive(e) && D.rec == null) paint(D); }
  }
  /* ---------- 그리기: 선돌·금화 더미·운석·고치 (깊이 있는 것) ---------- */
  const STONE = [[92, 96, 108], [118, 122, 134], [140, 144, 156]], GOLDC = [[214, 160, 52], [246, 200, 84], [255, 232, 150]];
  function drawProps() {
    for (const e of G.enemies) {
      const D = e.doom; if (!D || !alive(e)) continue;
      const out = D.rec != null ? clamp(1 - D.rec / 1.6, 0, 1) : 0;   // 끝나면 가라앉아요
      for (const q of D.props) {
        const up = EASE.outQuad(clamp((D.t - q.t0) / .55, 0, 1)) * (1 - out), h = q.h * up;
        if (h < .05) continue;
        if (q.kind === 'gold') {
          const s = up;
          for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; sphere(q.x + Math.cos(a) * .55 * s, q.y + Math.sin(a) * .55 * s, .25 * s, .5 * s, GOLDC[k % 2], 'gloss'); }
          for (let k = 0; k < 3; k++) { const a = k / 3 * TAU; sphere(q.x + Math.cos(a) * .3 * s, q.y + Math.sin(a) * .3 * s, .75 * s, .45 * s, GOLDC[1 + (k & 1)], 'gloss'); }
          sphere(q.x, q.y, 1.15 * s, .38 * s, GOLDC[2], 'gloss');
          castShadow(q.x, q.y, .6 * s, .9 * s, 1, .4);
        } else {
          capsule([q.x, q.y, -.1], [q.x, q.y, h], q.r * .95, q.r * .72, z => STONE[z > h * .66 ? 2 : z > h * .33 ? 1 : 0], 'rough');
          sphere(q.x, q.y, h, q.r * .62, STONE[2], 'rough');
          castShadow(q.x, q.y, h * .5, q.r, 1, .4);
        }
      }
      // 운석: 차례가 닥치기 직전 하늘에서 비스듬히
      for (const w of D.waves) {
        if (!w.meteor || w.done || !w.ready) continue;
        const k = clamp((D.t - w.t0) / (w.at - w.t0), 0, 1); if (k < .5) continue;
        const z = (1 - (k - .5) / .5) * 13;
        sphere(w.cx + z * .3, w.cy - z * .3, z + .5, 1, [70, 40, 30], 'rough'); sphere(w.cx + z * .3 - .25, w.cy - z * .3 + .25, z + .4, .5, [255, 150, 60], 'solid');
        if (Math.random() < .7) G.sparks.push({ x: w.cx + z * .3, y: w.cy - z * .3, z: z + .8, vx: 0, vy: 0, vz: 1.5, t: 0, life: .35, color: [255, 170, 70], small: true, float: true });
      }
      // 거미 여왕의 고치 그물: 머리 위에 매달렸다가 떨어져요
      if (D.fol && D.rec == null) {
        const w = D.waves[0], F = D.fol, k = clamp((D.t - F.lock) / (w.at - F.lock), 0, 1), z = 7 - 6.6 * k * k, cc = [226, 230, 244];
        for (let a = 0; a < TAU; a += TAU / 10) sphere(F.x + Math.cos(a) * F.r * .55, F.y + Math.sin(a) * F.r * .55, z, .32, cc, 'rough');
        sphere(F.x, F.y, z + .2, .8, cc, 'rough');
        if (window.DN && DN.silkLine) DN.silkLine([F.x, F.y, z + .8], [F.x, F.y, z + 9], rgb(...cc));
      }
    }
  }

  /* ---------- HUD: 시전 막대·가장자리 맥박·띠 ---------- */
  function hudTick() {
    if (!built) { if (!G.enemies.some(e => e.doom)) return; build(); }
    const e = G.enemies.find(q => q.doom && alive(q) && !q.offstage), D = e && e.doom;
    const bar = $('doombar'), v = $('doomv'), ban = $('doomban');
    if (ban && ban.className === 'on' && G.time > banUntil) ban.className = 'out';
    if (ban && ban.className === 'out' && G.time > banUntil + .45) ban.className = '';
    if (!D || D.rec != null) {
      if (bar && bar.style.display !== 'none') bar.style.display = 'none';
      if (v && v._o !== 0) { v.style.opacity = 0; v._o = 0; }
      return;
    }
    const w = D.waves.find(q => !q.done), left = w ? Math.max(0, w.at - D.t) : 0, nW = D.waves.length, iW = D.waves.indexOf(w) + 1;
    if (bar) {
      bar.style.display = 'block';
      const txt = `<img src="${skull()}" alt="">「${D.C.n}」${nW > 1 ? ` ${iW}/${nW}` : ''}<b>${D.C.h}</b>`;
      const dt = bar.querySelector('.dt'); if (dt._h !== txt) { dt.innerHTML = txt; dt._h = txt; }
      bar.querySelector('.dc i').style.width = (clamp(D.t / D.end, 0, 1) * 100).toFixed(1) + '%';
      bar.querySelector('.dc s').textContent = left.toFixed(1);
      bar.classList.toggle('brk', !!D.need);
      if (D.need) bar.querySelector('.bk i').style.width = (clamp((D.hp0 - e.hp) / D.need, 0, 1) * 100).toFixed(1) + '%';
    }
    if (v) { const pb = Math.exp(-(D.t - D.beatAt) * 4), o = +(.35 + .55 * pb).toFixed(2); if (v._o !== o) { v.style.opacity = o; v._o = o; } }
  }

  window.Doom = { tick, draw, drawProps, hud: hudTick, start: (e, id) => start(e, id || idOf(e)), netStart, netEnd, netTick, CFG, idOf };
})();
