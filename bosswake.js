'use strict';
// ════════════════════════════════════════════════════════════════════════════
// 보스 깨우기 연출 (12/18, 사용자: "보스를 깨우는 상황극 만들어줘. 숲 첫 보스는 이끼에 가득 낀 바위틈에 검이 보이고, 검을 뽑으면
//   상황극. 땅이 울리면서 보스가 깨어남") — 무너진 사당(오르둔)만. game.js 뒤(index·train만, window.BossWake, 도감엔 없음).
//
// 보스방 한가운데 이끼 낀 바위 둘이 기댄 틈에 낡은 검이 꽂혀 있고, 바위 둘레 땅엔 희미한 청록 봉인 룬. 보스는 그 밑 땅속에서 잠들어 있어요
//   (e.bwHold: 스스로 안 깸, e.offstage: 못 때림·막대 없음, e.buried 1: game.js drawBoss가 몸을 땅 밑으로 내려 그려서 땅 깊이에 가려짐).
// F(검 뽑기) → 띠·카메라 → 손잡이를 쥐고 버팀(검이 덜컥덜컥 올라오고 바위가 떨림) → 뽑힘(검을 머리 위로 치켜듦, 봉인 룬이 깨짐)
//   → 땅이 울림(흔들림·먼지·금이 바위에서 사방으로 번지며 속에 빛) → 주인공이 밀려나고 검은 손에서 튕겨 나가 땅에 꽂힘
//   → 금 끝에서 뿌리가 솟고 바위가 터지며 그 자리에서 뿌리 거인이 땅을 뚫고 일어섬 → 보스 소개(game.js bossIntro)·싸움.
// 처음엔 길게(약 9초, 독백 셋), 다시 볼 땐 짧게(약 4초, C.bwSeen). 죽고 돌아오면(respawn → setupBossDoor → setup) 보스는 다시 땅속, 검은 다시 바위에.
// 협동: 방장이 돌리고 문 신호(coop.js doorPkt bw)로 친구 화면에도 같은 장면, 친구가 검을 뽑으면 'bwpull'로 방장에게.
// game.js 갈고리: setupBossDoor 끝(setup)·update 적 루프(bwHold면 안 깸)·update(tick)·draw(draw, Doom.drawProps 뒤)·drawBoss(e.buried)·
//   interactAt(near·use)·이름표(label)
// 시험·사진: node tools/bosswake/shot.js 폴더 (GIF=1 움짤, SHORT=1 다시 볼 때)
// ════════════════════════════════════════════════════════════════════════════
(() => {
  const STONE = [128, 126, 116], STONE_D = [100, 102, 94], STONE_L = [158, 154, 140];
  const MOSS = [[54, 86, 48], [76, 116, 58], [110, 148, 70], [150, 180, 92]];
  const STEEL = [168, 174, 178], RUST = [140, 108, 82], BRONZE = [164, 128, 70], GRIP = [86, 58, 40];
  const RUNE = [120, 230, 214], RUNE_HOT = [210, 255, 240], EMBER = [255, 196, 110];
  const TEAL_PAL = ['#0f2a2a', '#1d5a55', '#2f9488', '#5fd0bf', '#a6f2e2', '#e2fff8', '#ffffff'];
  const AX = [Math.SQRT1_2, -Math.SQRT1_2], FW = [Math.SQRT1_2, Math.SQRT1_2];   // 바위 둘레 기준: 화면 가로(across)·카메라 쪽(forward)
  // 바위 (across a, forward f, 높이 z, 반지름 r, 색): 왼쪽·오른쪽 바위가 서로 기대고, 그 사이 좁은 틈
  const RK = 2.2, SW = 1.7, TIPZ = .76 * RK;   // 바위 크기(주인공보다 큼)·검 크기
  const ROCK = [
    [0, -.48, .5, .46, STONE_D],
    [-.52, 0, .38, .56, STONE], [-.44, -.1, .84, .43, STONE], [-.3, .04, 1.14, .27, STONE_L], [-.8, .2, .2, .3, STONE_D],
    [.52, -.05, .4, .58, STONE], [.46, -.14, .9, .44, STONE_D], [.31, -.04, 1.2, .27, STONE], [.82, .12, .22, .28, STONE_D],
    [-.16, .62, .1, .17, STONE_D], [.26, .58, .08, .13, STONE], [.05, .8, .06, .1, STONE_L], [-.98, -.3, .08, .14, STONE],
  ].map(([a, f, z, r, c]) => [a * RK, f * RK, z * RK, r * RK, c]);
  const MOSSB = [
    [-.46, -.06, 1.2, .3, 1], [-.6, .16, .98, .24, 2], [-.36, .12, 1.32, .16, 3], [.47, -.12, 1.28, .3, 1], [.62, .06, 1, .23, 0], [.34, .04, 1.38, .15, 2],
    [0, -.48, .92, .3, 0], [-.18, -.42, .96, .2, 2], [-.78, .26, .42, .2, 1], [.82, .18, .44, .19, 2], [-.6, .34, .62, .14, 3], [.7, .3, .6, .14, 0],
    [-.95, -.28, .2, .12, 2], [.15, -.6, .78, .18, 3],
  ].map(([a, f, z, r, k]) => [a * RK, f * RK, z * RK, r * RK, k]);
  const VINE = [[-.62, .3, .95, .7], [-.3, .22, 1.2, .62], [.58, .26, .98, .55], [.36, .18, 1.25, .78], [-.82, .28, .5, .4]].map(v => v.map(x => x * RK));   // 늘어진 이끼 (a, f, 위 z, 길이)
  const FERN = [[-1.05, .45], [-.7, .75], [.95, .5], [.62, .8], [-1.2, -.1], [1.2, -.05]].map(v => v.map(x => x * RK));
  const L2W = (W, a, f) => [W.x + AX[0] * a + FW[0] * f, W.y + AX[1] * a + FW[1] * f];
  const rngOf = seed => { let h = (seed | 0) || 7; return () => (h = (h * 16807) % 2147483647) / 2147483647; };
  const ease = t => t * t * (3 - 2 * t), clamp01 = t => Math.max(0, Math.min(1, t));
  let W = null;

  // 금: 바위에서 사방으로 굽이치며 뻗는 큰 금 9개 + 곁가지 (점마다 가운데에서 잰 길이 d, 번질 때 그 길이까지)
  function makeCracks(x, y) {
    const R = rngOf(Math.floor(x * 131 + y * 977)), out = [];
    for (let k = 0; k < 9; k++) {
      let a = k / 9 * 6.283 + R() * .5, d = 0, px = x + Math.cos(a) * .85 * RK, py = y + Math.sin(a) * .85 * RK;
      const L = [[px, py, 1]], len = 4 + R() * 4.5;
      while (d < len) { a += (R() - .5) * .7; const st = .35 + R() * .3; px += Math.cos(a) * st; py += Math.sin(a) * st; d += st; L.push([px, py, 1 + d]); }
      out.push({ L, w: 2 });
      for (let b = 0; b < 2; b++) {   // 곁가지
        const i = 2 + Math.floor(R() * (L.length - 3)); if (!L[i]) continue;
        let ba = a + (R() < .5 ? -1 : 1) * (.6 + R() * .5), [bx, by, bd] = L[i]; const B = [[bx, by, bd]], bl = 1.2 + R() * 1.6;
        for (let s = 0; s < bl; s += .35) { ba += (R() - .5) * .6; bx += Math.cos(ba) * .35; by += Math.sin(ba) * .35; B.push([bx, by, bd + s + .35]); }
        out.push({ L: B, w: 1 });
      }
    }
    return out;
  }
  const bossOfRoom = () => G.enemies.find(q => q.type === 'boss' && q.state !== 'dead' && !q.kind && !q.bossId && !q.riftWard && W && Math.hypot((q.hx ?? q.x) - W.x, (q.hy ?? q.y) - W.y) < 3);

  // 지역이 깔릴 때·다시 시작할 때 (game.js setupBossDoor 끝): 무너진 사당의 주인이 살아 있으면 땅속에 재우고 바위에 검을 꽂아요
  function setup() {
    if (W && W.ph === 'pull') { G.finCam = null; finCut(false); }   // 장면 도중에 지역이 바뀌면 띠·카메라를 걷어요
    W = null;
    if (window.GALLERY || G.rift || !window.MAP || MAP.town || !MAP.ruins) return;
    const e = G.enemies.find(q => q.type === 'boss' && q.state !== 'dead' && !q.kind && !q.bossId && !q.riftWard);
    if (!e) return;
    const x = e.hx ?? e.x, y = e.hy ?? e.y;
    W = { x, y, ph: 'idle', t: 0, did: {}, cracks: makeCracks(x, y), crackR: 0, hot: 0, lift: 0, shake: 0, broken: false, sword: null, told: false, by: 'h', short: false };
    Object.assign(e, { x, y, bwHold: true, offstage: true, buried: 1, awake: false });
  }
  const guest = () => !!(window.Coop && Coop.on && Coop.guest);
  const near = () => { const p = G.player; return W && W.ph === 'idle' && p && !G.over && Math.hypot(p.x - W.x, p.y - W.y) < 1.2 * RK + 1.1 ? W : null; };
  // F: 검을 뽑아요 (협동 친구는 방장에게 부탁)
  function use() {
    if (!near()) return;
    if (guest() && Coop.bwPull && Coop.bwPull()) { setStatus('검을 쥐었어요…', 1.2); return; }
    start('h');
  }
  // 협동 방장: 친구가 검을 뽑았어요
  function req() { if (W && W.ph === 'idle') start('g'); }
  function start(by) {
    if (!W || W.ph !== 'idle') return;
    C.bwSeen = C.bwSeen || {};
    W.short = !!C.bwSeen.ordun; C.bwSeen.ordun = 1; saveDirty = true;
    Object.assign(W, { ph: 'pull', t: 0, did: {}, by, crackR: 0, hot: 0, lift: 0, broken: false, sword: null });
    const p = G.player, me = by === 'h' ? !guest() : guest();   // 이 화면의 주인공이 검을 뽑는 사람인가
    W.me = me;
    if (p) {   // 설 자리: 바위의 화면 왼쪽·오른쪽 앞 중 가까운 쪽 (검이 주인공에 가리지 않게)
      const sides = [-1, 1].map(sd => Math.atan2(AX[1] * sd * .82 + FW[1] * .57, AX[0] * sd * .82 + FW[0] * .57)), a0 = Math.atan2(p.y - W.y, p.x - W.x);
      const dA = a => Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0)));
      W.a = dA(sides[0]) <= dA(sides[1]) ? sides[0] : sides[1]; W.p0 = [p.x, p.y];
      const sx = W.x + Math.cos(W.a) * 1.12 * RK, sy = W.y + Math.sin(W.a) * 1.12 * RK; W.walkT = Math.min(.9, .2 + Math.hypot(sx - p.x, sy - p.y) * .12);
    }
    if (!document.getElementById('bwcss')) { const st = document.createElement('style'); st.id = 'bwcss'; st.textContent = '#fincut.bw .cap { color: #e4f4dc; } #fincut.bw .cap small { color: #8cc6a0; }'; document.head.appendChild(st); }
    finCut(true); const fc = document.getElementById('fincut'); if (fc) fc.classList.add('bw');   // 숲 장면: 독백 글은 이끼빛
  }
  // 협동 문 신호 (coop.js doorPkt): 방장은 보내고, 친구는 받아서 같은 장면을 제 화면에서
  const pkt = () => W ? { ph: W.ph === 'idle' ? 0 : 1, by: W.by } : null;
  function net(H) { if (!W || !H || !H.ph) return; if (W.ph === 'idle') start(H.by || 'h'); }

  // 한 틱 (game.js update)
  function tick(dt) {
    if (!W) return;
    const p = G.player; if (!p) return;
    if (W.ph === 'idle') {
      if (!W.broken && Math.hypot(p.x - W.x, p.y - W.y) < RK) { const a = Math.atan2(p.y - W.y, p.x - W.x) || 0; p.x = W.x + Math.cos(a) * RK; p.y = W.y + Math.sin(a) * RK; }   // 바위는 못 지나가요
      if (!W.told && Math.hypot(p.x - W.x, p.y - W.y) < 11 && !G.over) { W.told = true; later(1.2, () => { if (W && W.ph === 'idle') setStatus('방 한가운데, 이끼 낀 바위틈에 낡은 검이 꽂혀 있어요', 3); }); }
      if (!STILL && (W.gl = (W.gl || 0) - dt) <= 0) { W.gl = 1.6 + Math.random() * 1.4; glint(W.x + AX[0] * .03, W.y + AX[1] * .03, TIPZ + SW * (.75 + Math.random() * .5), [220, 255, 246], false); }   // 칼자루에 이따금 반짝
      if (!STILL && Math.random() < dt * 3) G.sparks.push({ x: W.x + (Math.random() - .5) * .3, y: W.y + (Math.random() - .5) * .3, z: 1.1 * RK, vx: 0, vy: 0, vz: .4 + Math.random() * .4, t: 0, life: .9, color: RUNE, small: true, float: true });   // 틈에서 새는 빛
      return;
    }
    if (W.ph !== 'pull') return;
    const S = W.short ? .45 : 1, T = (W.t += dt), say = W.short ? () => {} : (s, h) => finSay(s, h, '무너진 사당');
    const once = (k, at, fn) => { if (T >= at && !W.did[k]) { W.did[k] = 1; fn(); } };
    const e = bossOfRoom(), host = !guest();
    const tGrip = Math.max(.35 * S, W.walkT || 0), tYank = tGrip + 1.85 * S, tRum = tYank + .8 * S, tKnock = tRum + .7 * S, tRoots = tKnock + .5 * S, tBreak = tRoots + .7 * S, RISE = W.short ? 1.3 : 2, tUp = tBreak + RISE, tEnd = tUp + .35;
    // 주인공: 이 화면의 사람이 뽑으면 바위 앞으로 걸어가 서고, 땅이 울리면 뒤로 밀려나요
    if (W.me || Math.hypot(p.x - W.x, p.y - W.y) < 6.5) { p.lockT = Math.max(p.lockT || 0, .15); p.iframe = Math.max(p.iframe || 0, .3); p.vx = p.vy = 0; if (p.chan) p.chan = null; }
    if (W.me) {
      const stand = [W.x + Math.cos(W.a) * 1.12 * RK, W.y + Math.sin(W.a) * 1.12 * RK];
      if (T < tKnock) { const u = ease(clamp01(T / Math.max(.01, W.walkT))); p.x = W.p0[0] + (stand[0] - W.p0[0]) * u; p.y = W.p0[1] + (stand[1] - W.p0[1]) * u; p.yaw = W.a + Math.PI; p.walk = u < 1 ? (p.walk || 0) + dt * 6 : 0; }
      else { const u = EASE.outCubic(clamp01((T - tKnock) / .55)), to = [W.x + Math.cos(W.a) * 7, W.y + Math.sin(W.a) * 7]; if (u < 1) { p.x = stand[0] + (to[0] - stand[0]) * u; p.y = stand[1] + (to[1] - stand[1]) * u; } p.yaw = W.a + Math.PI; }
      if (T >= tYank && T < tKnock) { const k = 1 - clamp01((T - tYank) / .3); p.x += (Math.random() - .5) * .02 * k; }
    }
    // 카메라: 바위와 주인공 사이 → 일어서는 거인
    const camB = clamp01((T - tBreak) / .8);
    G.finCam = { x: W.x + (p.x - W.x) * .35 * (1 - camB), y: W.y + (p.y - W.y) * .35 * (1 - camB), camZ: 1.4 + camB * 2.4 };

    once('grip', tGrip, () => { say('바위틈에 꽂힌 낡은 검… 손잡이를 쥐자 이끼 아래에서 푸른 빛이 번진다.', 2.6 * S + .4); sound('grind', .55); pfx('rune-circle', W.x, W.y, { r: 1.45 * RK, palette: TEAL_PAL, life: tYank - tGrip, light: .6 }); });
    // 버팀: 검이 덜컥덜컥 조금씩 올라오고, 바위가 떨리고, 틈에서 돌가루
    if (T >= tGrip && T < tYank) {
      const u = (T - tGrip) / (tYank - tGrip), stp = Math.floor(u * 6) / 6;
      W.lift = stp * .45 + Math.sin(T * 40) * .01; W.shake = .012 + u * .02; W.hot = .4 + u * .6;
      if (Math.floor((T - dt) * 6 / S) !== Math.floor(T * 6 / S)) { sound('grind', .35 + u * .3); grit(W.x, W.y, 3, STONE, 1); G.shake = Math.max(G.shake, .05 + u * .08); padRumble(.2 + u * .3, .3, 90); }
      if (Math.random() < dt * 14) G.sparks.push({ x: W.x + (Math.random() - .5) * .4, y: W.y + (Math.random() - .5) * .4, z: 1.15 * RK + Math.random() * .4, vx: (Math.random() - .5) * .8, vy: (Math.random() - .5) * .8, vz: 1 + Math.random(), t: 0, life: .6, color: Math.random() < .3 ? RUNE_HOT : RUNE, small: true, float: true });
    }
    once('yank', tYank, () => {   // 뽑힘: 검을 머리 위로, 봉인이 깨져요
      W.shake = 0; W.lift = 0; W.hot = 0; W.sword = { mode: 'yank', t0: T };
      sound('katana_draw', 1); sound('blade_ring', .8); G.flash = Math.max(G.flash || 0, .3); G.hitstop = Math.max(G.hitstop || 0, .1);
      pfx('mana-burst', W.x, W.y, { z: .2, r: 1.6 * RK, palette: TEAL_PAL }); pfx('halo', W.me ? p.x : W.x, W.me ? p.y : W.y, { z: 3.3, r: 1.1, palette: TEAL_PAL, life: 1, delay: .2 }); later(.28, () => glint(W.me ? p.x : W.x, W.me ? p.y : W.y, 3.9 + SW * .5, [230, 255, 250], true));
      say('검이 뽑혀 나오자, 땅 밑 깊은 곳에서 무언가 숨을 들이켰다.', 2.2);
      for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; G.sparks.push({ x: W.x + Math.cos(a) * 1.4 * RK, y: W.y + Math.sin(a) * 1.4 * RK, z: .1, vx: Math.cos(a) * .6, vy: Math.sin(a) * .6, vz: 1.5 + Math.random() * 1.5, t: 0, life: .7, color: RUNE_HOT, small: true, float: true }); }   // 깨진 룬 조각
    });
    // 땅이 울림: 낮게 우르릉, 흔들림이 점점 커지고, 기둥에서 먼지, 금이 사방으로 번져요
    once('rumble', tRum, () => { sound('rumble', 1); sound('ground_crack', .8); fsQuake('v', 3, 1.6 * S + .6, 9); padRumble(.6, .5, 700); if (W.short) return; say('땅이 울린다…', 1.6); });
    if (T >= tRum && T < tUp) {
      const u = clamp01((T - tRum) / (tBreak - tRum));
      G.shake = Math.max(G.shake, .1 + u * .25);
      W.crackR = Math.max(W.crackR, EASE.outQuad(clamp01((T - tRum) / (1.8 * S + .4))) * 10); W.hot = 1;
      if (!STILL && Math.random() < dt * 10 && MAP.ruins) {   // 무너진 기둥 위에서 돌가루·흙이 떨어져요
        const a = Math.random() * 6.283, d = 4 + Math.random() * 6, x = W.x + Math.cos(a) * d, y = W.y + Math.sin(a) * d;
        G.sparks.push({ x, y, z: 2.5 + Math.random() * 2, vx: 0, vy: 0, vz: -1, t: 0, life: 1, color: [150, 140, 120], small: true });
      }
      if (Math.random() < dt * 4) dustRing(W.x + (Math.random() - .5) * 6, W.y + (Math.random() - .5) * 6, 3, .5, [130, 118, 98]);
    }
    // 밀려남: 검이 손에서 튕겨 나가 빙글빙글 날아가 땅에 꽂혀요
    once('knock', tKnock, () => {
      const b = W.a + .85, land = [W.x + Math.cos(b) * 4.6, W.y + Math.sin(b) * 4.6];
      W.sword = { mode: 'fly', t0: T, from: W.me ? [p.x, p.y] : [W.x, W.y], to: land, T: .75 };
      sound('whoosh_m', .7); fsQuake('v', 4, .4, 12); G.shake = Math.max(G.shake, .35); padRumble(.8, .6, 250);
      dustRing(W.x, W.y, 10, RK * .9, [130, 116, 94]); if (W.me) { grit(p.x, p.y, 6, [120, 100, 80], 1); dustRing(p.x, p.y, 5, .5, [140, 124, 100]); }
    });
    if (W.sword && W.sword.mode === 'fly' && T >= W.sword.t0 + W.sword.T) {
      W.sword = { mode: 'plant', x: W.sword.to[0], y: W.sword.to[1], t0: T };
      sound('sword_plant', .9); grit(W.sword.x, W.sword.y, 5, [120, 100, 80], .8); dustRing(W.sword.x, W.sword.y, 5, .4, [140, 120, 96]);
    }
    // 뿌리: 금 끝에서 차례로 뿌리가 솟아요
    once('roots', tRoots, () => {
      sound('sk_earth', .8);
      const big = W.cracks.filter(c => c.w === 2);
      big.forEach((c, i) => { const q = c.L[Math.min(c.L.length - 1, 4 + (i % 3) * 2)]; later(i * .07 * S, () => { pfx(i % 2 ? 'earth-spike' : 'thorns', q[0], q[1], { r: .9 }); if (i % 3 === 0) grit(q[0], q[1], 4, [110, 90, 66], .8); }); });
    });
    // 바위가 터지고, 그 밑에서 거인이 일어서요
    once('break', tBreak, () => {
      W.broken = true;
      bossImpact(W.x, W.y, 1.7, { cracks: false }); sound('rubble', 1); sound('boss_lift', .9);
      pfx('dirt-explosion', W.x, W.y, { z: .5, r: 3 }); rocks(W.x, W.y, 14, { v: 3.5, vz: 6, r: .3, col: [STONE, STONE_D, STONE_L] }); grit(W.x, W.y, 14, [110, 92, 70], 2.6);
      for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283; G.sparks.push({ x: W.x, y: W.y, z: 2, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: 4 + Math.random() * 3, t: 0, life: .9, color: MOSS[1 + (k % 3)], small: false }); }
      if (e && host) e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
    });
    if (T >= tBreak && e) {
      const u = clamp01((T - tBreak) / RISE), k = 1 - EASE.outCubic(u);
      if (host) { e.buried = k; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
      if (u < 1) {
        G.shake = Math.max(G.shake, .18 * (1 - u) + .06);
        if (Math.random() < dt * 22) { const a = Math.random() * 6.283, r = .8 + Math.random() * 1.3, z = (1 - k) * 5.5 * Math.random() + .3;   // 몸에서 흙·이끼가 쏟아져요
          (G.bits = G.bits || []).push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2, vz: 1 + Math.random() * 2, t: 0, life: .9, big: Math.random() < .4, c: Math.random() < .5 ? MOSS[Math.floor(Math.random() * 3)] : [104, 86, 64] }); }
        if (Math.random() < dt * 5) dustRing(W.x, W.y, 6, 1.6, [130, 116, 94]);
      }
    }
    once('roar', tBreak + RISE * .55, () => { if (!W.short) finSay('……뿌리 깊은 곳의 잠을 깨운 것이 누구냐.', 1.8, e ? bossOf(e).name : '무너진 사당'); });
    once('up', tUp, () => {   // 다 일어섰어요: 띠를 걷고 보스 소개(game.js 깨어남)로
      bossImpact(W.x, W.y, 1.2, { rocks: false }); dustRing(W.x, W.y, 14, 2.2, [130, 116, 94]);
    });
    if (T >= tEnd) {
      W.ph = 'done'; G.finCam = null; finCut(false); const fc = document.getElementById('fincut'); if (fc) fc.classList.remove('bw');
      if (e && host) { Object.assign(e, { buried: 0, offstage: false, bwHold: false, yaw: Math.atan2(p.y - e.y, p.x - e.x) }); G.bossCall = e; }
    }
  }

  // ── 그리기 (game.js draw, 몹 뒤) ──
  const P3 = (x, y, z) => project(x, y, z);
  function crackDraw() {
    if (W.crackR <= 0) return;
    const hot = W.ph === 'pull' ? 1 : 0, t = G.time, dark = rgb(34, 28, 22), lip = rgb(70, 60, 48);
    const glow = rgb(...(W.broken ? EMBER : RUNE)), core = rgb(...(W.broken ? [255, 240, 200] : RUNE_HOT));
    for (const c of W.cracks) {
      const L = c.L;
      for (let i = 1; i < L.length; i++) {
        const A = L[i - 1], B = L[i]; if (A[2] > W.crackR) break;
        const u = Math.min(1, (W.crackR - A[2]) / Math.max(.01, B[2] - A[2])), bx = A[0] + (B[0] - A[0]) * u, by = A[1] + (B[1] - A[1]) * u;
        const a = P3(A[0], A[1], .015), b = P3(bx, by, .015);
        if (c.w === 2) { zLine({ sx: a.sx, sy: a.sy + 1, d: a.d }, { sx: b.sx, sy: b.sy + 1, d: b.d }, lip, 2); zLine(a, b, dark, 2, .001); }
        else zLine(a, b, dark, 1, .001);
        const fade = hot ? clamp01(1 - (A[2] - 1) / 9) : 0;   // 속빛: 가운데에 가까울수록, 장면 동안만
        if (fade > 0 && (c.w === 2 || fade > .5)) { const on = (Math.sin(t * 9 - A[2] * 1.3) * .5 + .5) * fade > .25; if (on) zLine(a, b, fade > .7 ? core : glow, 1, .002); }
      }
    }
  }
  // 검: tip(칼끝)에서 dir 쪽으로 칼날 1.0 → 코등이 → 손잡이 → 머리
  function swordDraw(tip, dir, glowK) {
    const dx = dir[0] * SW, dy = dir[1] * SW, dz = dir[2] * SW, g = [tip[0] + dx, tip[1] + dy, tip[2] + dz];
    let cx = dy, cy = -dx, cz = 0, cm = Math.hypot(cx, cy); if (cm < .2 * SW) { cx = AX[0]; cy = AX[1]; cm = 1; } cx /= cm; cy /= cm;   // 코등이: 칼날에 수직인 가로
    taper(tip, [tip[0] + dx * .2, tip[1] + dy * .2, tip[2] + dz * .2], .02, .075, STEEL, 'blade');
    taper([tip[0] + dx * .2, tip[1] + dy * .2, tip[2] + dz * .2], g, .075, .085, STEEL, 'blade');
    for (const u of [.35, .62]) sphere(tip[0] + dx * u + cx * .03, tip[1] + dy * u + cy * .03, tip[2] + dz * u, .04, RUST, 'rough');   // 녹 얼룩
    capsule([g[0] - cx * .4, g[1] - cy * .4, g[2] + cz], [g[0] + cx * .4, g[1] + cy * .4, g[2]], .075, .075, () => BRONZE, 'gloss');
    capsule(g, [g[0] + dx * .3, g[1] + dy * .3, g[2] + dz * .3], .065, .06, () => GRIP, 'leather');
    sphere(g[0] + dx * .36, g[1] + dy * .36, g[2] + dz * .36, .1, BRONZE, 'gloss');
    if (glowK > 0) { const q = [tip[0] + dx * .6, tip[1] + dy * .6, tip[2] + dz * .6]; sphere(q[0], q[1], q[2], .045 + glowK * .025, RUNE_HOT, 'glow'); }
  }
  function rockDraw() {
    const t = G.time, sh = W.shake, jx = sh ? (Math.random() - .5) * sh : 0, jy = sh ? (Math.random() - .5) * sh : 0;
    for (const [a, f, z, r, c] of ROCK) { const [x, y] = L2W(W, a, f); sphere(x + jx, y + jy, z, r, c, 'rock'); }
    for (const [a, f, z, r, k] of MOSSB) { const [x, y] = L2W(W, a, f); sphere(x + jx, y + jy, z, r, MOSS[k], 'moss'); }
    for (const [a, f, z, l] of VINE) { const [x, y] = L2W(W, a, f), sw = Math.sin(t * 1.3 + a * 5) * .03; capsule([x + jx, y + jy, z], [x + sw, y + sw, z - l], .03, .018, () => MOSS[0], 'moss'); }
    for (const [a, f] of FERN) { const [x, y] = L2W(W, a, f); for (let k = 0; k < 4; k++) { const b = k / 4 * 6.283 + a, sw = Math.sin(t * 1.6 + k + a) * .04; capsule([x, y, .02], [x + Math.cos(b) * .28 + sw, y + Math.sin(b) * .28, .3 + (k & 1) * .1], .03, .02, () => MOSS[2 + (k & 1)], 'moss'); } }
    const [cx, cy] = L2W(W, 0, .02), pulse = .5 + .5 * Math.sin(t * 2.2);
    sphere(cx, cy, 1.02 * RK, .12 + (W.hot || pulse * .3) * .08, W.hot ? RUNE_HOT : RUNE, 'glow');   // 틈 속 빛
    castShadow(W.x, W.y, 1.2 * RK, 1.2 * RK, 1, .3);
  }
  function runeDraw() {   // 봉인 룬: 바위 둘레 원에 작은 글자 열둘
    const t = G.time, lvl = W.ph === 'idle' ? .45 + .25 * Math.sin(t * 1.7) : W.hot;
    if (lvl <= 0) return;
    const col = rgb(...(lvl > .75 ? RUNE_HOT : RUNE)), dim = rgb(40, 98, 92);
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * 6.283 + .13, x = W.x + Math.cos(a) * 1.42 * RK, y = W.y + Math.sin(a) * 1.42 * RK, tx = -Math.sin(a) * .2, ty = Math.cos(a) * .2;
      const on = lvl > .6 || (Math.sin(t * 2 + k * 1.7) * .5 + .5) < lvl + .3, c = on ? col : dim;
      const p0 = P3(x - tx, y - ty, .02), p1 = P3(x + tx, y + ty, .02), p2 = P3(x + Math.cos(a) * .18, y + Math.sin(a) * .18, .02), p3 = P3(x - Math.cos(a) * .15 + tx * .5, y - Math.sin(a) * .15 + ty * .5, .02);
      zLine(p0, p1, c, 1, .003); zLine(k & 1 ? p0 : p1, p2, c, 1, .003); if (k % 3 === 0) zLine(p2, p3, c, 1, .003);
    }
  }
  function draw() {
    if (!W) return;
    const q = P3(W.x, W.y, 1); if (q.sx < clipX0 - 400 || q.sx > clipX1 + 400 || q.sy < clipY0 - 300 || q.sy > clipY1 + 300) return;
    crackDraw();
    if (!W.broken) { runeDraw(); rockDraw(); }
    else for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + .4, d = 1.25 * RK + (k % 3) * .5, [x, y] = [W.x + Math.cos(a) * d, W.y + Math.sin(a) * d]; sphere(x, y, .12, .22 + (k % 2) * .12, k % 3 ? STONE : STONE_D, 'rock'); if (k % 2) sphere(x + .06, y, .3, .12, MOSS[1], 'moss'); }   // 부서진 바위 조각
    const T = W.t, sw = W.sword, p = G.player;
    if (!W.broken && (W.ph === 'idle' || (W.ph === 'pull' && !sw))) {   // 바위틈에 꽂힌 검 (살짝 기움)
      const [x, y] = L2W(W, .02, .02), dir = [AX[0] * .1, AX[1] * .1, .995];
      swordDraw([x, y, TIPZ + W.lift], dir, W.hot);
      if (W.ph === 'idle' && !W.broken) { const [mx, my] = L2W(W, .06, .06); sphere(mx, my, TIPZ + SW + .08, .1, MOSS[2], 'moss'); sphere(mx - .06, my + .06, TIPZ + SW - .02, .085, MOSS[1], 'moss'); }   // 코등이에 걸린 이끼
    } else if (sw && sw.mode === 'yank') {   // 뽑아서 머리 위로: 칼끝이 위로 가며 한 바퀴 뒤집혀요
      const u = clamp01((T - sw.t0) / .28), e2 = EASE.outCubic(u), [x0, y0] = L2W(W, .02, .02);
      const hx = W.me ? p.x : W.x, hy = W.me ? p.y : W.y, x = x0 + (hx - x0) * e2, y = y0 + (hy - y0) * e2, z = TIPZ + (3.9 - TIPZ) * e2 + Math.sin(u * Math.PI) * .6;
      const ang = e2 * Math.PI, dir = [Math.sin(ang) * AX[0] * .9, Math.sin(ang) * AX[1] * .9, Math.cos(ang)];
      swordDraw([x, y, z], dir, 1);
      if (u >= 1 && Math.random() < .3) G.sparks.push({ x: hx, y: hy, z: 3.9, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: .5, t: 0, life: .4, color: RUNE_HOT, small: true, float: true });
    } else if (sw && sw.mode === 'fly') {
      const u = clamp01((T - sw.t0) / sw.T), x = sw.from[0] + (sw.to[0] - sw.from[0]) * u, y = sw.from[1] + (sw.to[1] - sw.from[1]) * u;
      const z = 3.9 * (1 - u) + Math.sin(u * Math.PI) * 2.4 - .5 * u, ang = Math.PI + u * Math.PI * 3, hx = sw.to[0] - sw.from[0], hy = sw.to[1] - sw.from[1], hm = Math.hypot(hx, hy) || 1;
      swordDraw([x, y, z], [Math.sin(ang) * hx / hm, Math.sin(ang) * hy / hm, Math.cos(ang)], 0);
    } else if (sw && sw.mode === 'plant') {   // 땅에 꽂힌 검: 꽂힌 뒤 잠깐 부르르
      const wob = Math.max(0, 1 - (T - sw.t0) / .5) * Math.sin((T - sw.t0) * 50) * .12, dir = [AX[0] * (.18 + wob), AX[1] * (.18 + wob), .98];
      swordDraw([sw.x, sw.y, -.5], dir, 0);
    }
  }
  // 이름표 (game.js 이름표 그리기): 가까이 가면 「F: 검 뽑기」
  function label(want, p) {
    if (!W || W.ph !== 'idle' || !p || Math.hypot(W.x - p.x, W.y - p.y) > 9) return;
    const q = P3(W.x, W.y, 2.2 * RK), [x, y] = toScreen(q.sx, q.sy);
    want.set('bwake', { x, y, elite: true, text: `${near() ? 'F: ' : ''}검 뽑기 · 이끼 낀 바위틈` });
  }
  window.BossWake = { setup, tick, draw, near, use, req, pkt, net, label, get on() { return !!(W && W.ph === 'pull'); }, get W() { return W; } };
})();
