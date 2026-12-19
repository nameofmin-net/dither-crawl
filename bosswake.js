'use strict';
// ════════════════════════════════════════════════════════════════════════════
// 보스 깨우기 (12/18~19, 사용자: "보스를 깨우는 상황극 만들어줘. 숲 첫 보스는 이끼에 가득 낀 바위틈에 검이 보이고, 검을 뽑으면
//   상황극. 땅이 울리면서 보스가 깨어남" → "이런 트리거에 대사들도 넣어주고, 다른 보스들도 넣어주면 좋을듯? 퍼즐을 맞춘다거나 그런것들.
//   지형에 알맞는") — game.js 뒤(index·train만, window.BossWake, 도감엔 없음). 기획: claude.ai 문서 「보스 깨우기 기획안」.
//
// 보스방의 주인은 들어가도 바로 안 깨요(e.bwHold: 스스로 안 깸, e.offstage: 못 때림·막대 없음). 방 안의 장치(그 땅에 맞는 것)를 풀면
//   짧은 장면(띠 #fincut.bw·카메라 G.finCam·독백)이 돌고 보스가 나타나 소개(G.bossCall → game.js bossIntro)로 이어져요.
//   숨기는 법(CFG.hide): 'buried' 오르둔만(game.js drawBoss가 몸을 땅 밑으로) · 'z' 몸 전체를 e.bwZ만큼 위아래로(game.js bwBody: 물·땅·더미 밑,
//   음수면 바닥 깊이에 가려짐) · e.bwHide면 아예 안 그림(고치 속).
//   CFG[보스 키(bossId || kind || 'ordun')] = { who(장소), hide, init(W, e), near(W, p) → {i, x, y, lb, text}, act(W, i, X), idle(W, dt, p, X),
//     scene(W, T, dt, X) → 끝나면 true, draw(W), sync(W)/apply(W, s)(협동 장치 상태), lines{enter, near} }
//   지금: 오르둔(바위틈의 검), 두르감(검은물 장대 등불 넷·도깨비불 차례), 아르케나(고치를 붙든 거미줄 넷·떨림 차례),
//   짤그락(북 셋·벽 낙서 차례·「절대 당기지 마시오」 지렛대).
// 대사 세 겹: 방에 들어설 때 독백(#bwsay, HUD 그대로)·장치마다 한 줄·장면 안(finSay)·보스 한 줄. 다시 볼 땐(C.bwSeen[키]) 장치 아무거나 F → 짧은 장면.
// 틀리면 장치가 처음으로 돌아가고 그 땅 잔몹 2~3마리(방장만 부름, 협동은 거울로).
// 죽고 돌아오면(respawn → setupBossDoor → setup) 보스는 다시 잠들고 장치도 처음으로.
// 협동: 방장이 판정·장면을 돌리고 문 신호(coop.js doorPkt bw: 장면 시작·장치 상태)로 친구 화면에도, 친구가 장치를 건드리면 'bwpull' {i}로 방장에게.
// game.js 갈고리: setupBossDoor 끝(setup)·update 적 루프(bwHold면 안 깸)·update(tick)·draw(draw, Doom.drawProps 뒤)·drawBoss(e.buried)·
//   적 그리기 루프(e.bwHide 건너뜀·wakeBody(e.bwZ))·interactAt(near·use, 이름 lb)·이름표(label)
// 시험·사진: node tools/bosswake/shot.js 폴더 [보스…] (GIF=1 움짤, SHORT=1 다시 볼 때)
// ════════════════════════════════════════════════════════════════════════════
const BW_PIXW = W;   // 그림판 한 줄 픽셀 수 (engine.js W: 아래 IIFE 안에선 W가 깨우기 상태라 미리 받아 둠)
(() => {
  const AX = [Math.SQRT1_2, -Math.SQRT1_2], FW = [Math.SQRT1_2, Math.SQRT1_2];   // 화면 가로(across)·카메라 쪽(forward)
  const L2W = (W, a, f) => [W.x + AX[0] * a + FW[0] * f, W.y + AX[1] * a + FW[1] * f];
  const rngOf = seed => { let h = (Math.abs(seed | 0) % 2147483646) + 1; return () => (h = (h * 16807) % 2147483647) / 2147483647; };
  const clamp01 = t => Math.max(0, Math.min(1, t));
  const outBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };   // 살짝 넘쳤다가 제자리
  const P3 = (x, y, z) => project(x, y, z);
  // 땅에 깐 둥근 판 (높이 z, 반지름 r): 투영한 타원 안 픽셀마다 깊이를 셈 — col은 색 하나 또는 (ix, iy, 가운데에서 0..1) → 색|null
  function disk(x, y, z, r, col, dz = .002) {
    const c = P3(x, y, z), rx = r * S, ry = r * S * SIN, fn = typeof col === 'function';
    const y0 = Math.max(clipY0, Math.floor(c.sy - ry)), y1 = Math.min(clipY1, Math.ceil(c.sy + ry));
    for (let iy = y0; iy <= y1; iy++) {
      const dy = (iy + .5 - c.sy) / ry; if (dy * dy > 1) continue;
      const sp = Math.sqrt(1 - dy * dy) * rx, x0 = Math.max(clipX0, Math.floor(c.sx - sp)), x1 = Math.min(clipX1, Math.ceil(c.sx + sp));
      const v = ((iy + .5 - OY) / S + z * COS) / SIN, d = v * COS + z * SIN + dz, row = iy * BW_PIXW;
      for (let ix = x0; ix <= x1; ix++) {
        const i = row + ix; if (d <= zb[i]) continue;
        const dx = (ix + .5 - c.sx) / rx, k = Math.sqrt(dx * dx + dy * dy); if (k > 1) continue;
        const cc = fn ? col(ix, iy, k) : col; if (cc == null) continue;
        zb[i] = d; pix[i] = cc;
      }
    }
  }
  // 곧게 선 원통 옆면 (z0~z1): 열마다 카메라 쪽 앞면 한 점 — col(ix, iy, 왼쪽 -1..오른쪽 1, 높이 0..1) → 색|null. 뚜껑은 disk로
  function cyl(x, y, r, z0, z1, col) {
    const c = P3(x, y, 0), u0 = (c.sx - OX) / S, v0 = (x + y) / R2;
    const xa = Math.max(clipX0, Math.floor(c.sx - r * S)), xb = Math.min(clipX1, Math.ceil(c.sx + r * S));
    for (let ix = xa; ix <= xb; ix++) {
      const a = (ix + .5 - OX) / S - u0; if (a * a >= r * r) continue;
      const f = Math.sqrt(r * r - a * a), v = v0 + f, base = OY + v * SIN * S;
      const ya = Math.max(clipY0, Math.floor(base - z1 * COS * S)), yb = Math.min(clipY1, Math.ceil(base - z0 * COS * S));
      for (let iy = ya; iy <= yb; iy++) {
        const z = (base - (iy + .5)) / (COS * S); if (z < z0 || z > z1) continue;
        const i = iy * BW_PIXW + ix, d = v * COS + z * SIN; if (d <= zb[i]) continue;
        const cc = col(ix, iy, a / r, (z - z0) / (z1 - z0)); if (cc == null) continue;
        zb[i] = d; pix[i] = cc;
      }
    }
  }
  const heroName = () => (typeof C !== 'undefined' && C && C.name) || '모험가';
  const CFG = {};
  let W = null;

  // ── 독백 한 줄 (#bwsay): 띠 없이 HUD 위로, 방에 들어설 때·장치를 건드릴 때 ──
  function line(text, hold = 3, who) {
    let el = document.getElementById('bwsay');
    if (!el) {
      if (!document.getElementById('bwsaycss')) { const s = document.createElement('style'); s.id = 'bwsaycss';
        s.textContent = `#bwsay { position: fixed; left: 0; right: 0; bottom: 25vh; z-index: 55; pointer-events: none; text-align: center; color: #f2ead8; font: italic 20px Galmuri9, Galmuri11, sans-serif; opacity: 0; transition: opacity .35s; text-shadow: 0 1px 0 #000, 1px 0 0 #000, -1px 0 0 #000, 0 -1px 0 #000, 0 2px 0 #000; }
#bwsay.on { opacity: 1; }
#bwsay small { display: block; color: #b9cca6; font: 12px Galmuri11, sans-serif; font-style: normal; letter-spacing: 2px; margin-bottom: 4px; }
body:has(#fincut.open) #bwsay { display: none; }
#fincut.bw .cap { color: #e4f4dc; } #fincut.bw .cap small { color: #8cc6a0; }`;
        document.head.appendChild(s); }
      el = document.createElement('div'); el.id = 'bwsay'; document.body.appendChild(el);
    }
    el.innerHTML = `<small>${who || heroName()}</small>“${text}”`; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), hold * 1000);
  }
  // 방 둘레에 장치 n개: 문 쪽은 비우고 고르게, 설 수 있는 자리로 조금씩 비켜요
  function ring(W, n, r, gap = 1) {
    const D = G.door, ga = D ? Math.atan2(D.g.y - W.y, D.g.x - W.x) : -2.36, out = [];
    for (let k = 0; k < n; k++) {
      const a0 = ga + (k + gap) / (n - 1 + 2 * gap) * 6.283;
      let best = null;
      for (let t = 0; t < 24 && !best; t++) { const a = a0 + ((t % 5) - 2) * .09, rr = r + (Math.floor(t / 5) - 2) * .7, x = W.x + Math.cos(a) * rr, y = W.y + Math.sin(a) * rr; if (canStand(x, y, .9)) best = { x, y, a }; }
      out.push(best || { x: W.x + Math.cos(a0) * r, y: W.y + Math.sin(a0) * r, a: a0 });
    }
    return out;
  }
  const shuffle = (R, n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 붙박이 장치: 주인공이 못 지나가게 (둥근 막힘)
  function block(p, x, y, r) { const d = Math.hypot(p.x - x, p.y - y); if (d < r) { const a = d > 1e-4 ? Math.atan2(p.y - y, p.x - x) : .8; p.x = x + Math.cos(a) * r; p.y = y + Math.sin(a) * r; } }
  const inRoom = (W, p) => { const D = G.door; return Math.hypot(p.x - W.x, p.y - W.y) < (D && D.g.room ? D.g.room.r - 2.5 : 12); };
  const mid = (W, p, f) => [W.x + (p.x - W.x) * f, W.y + (p.y - W.y) * f];   // 보스 자리에서 주인공 쪽으로 f만큼 (카메라 컷)
  const near1 = (W, p, list, R = 1.9) => { let b = null, bd = R; list.forEach((d, i) => { const q = Math.hypot(p.x - d.x, p.y - d.y); if (q < bd) { bd = q; b = i; } }); return b; };

  // ════════════ 1. 무너진 사당 · 뿌리 거인 오르둔: 이끼 낀 바위틈의 검 ════════════
  {
    const STONE = [128, 126, 116], STONE_D = [100, 102, 94], STONE_L = [158, 154, 140];
    const MOSS = [[54, 86, 48], [76, 116, 58], [110, 148, 70], [150, 180, 92]];
    const STEEL = [168, 174, 178], RUST = [140, 108, 82], BRONZE = [164, 128, 70], GRIP = [86, 58, 40];
    const RUNE = [120, 230, 214], RUNE_HOT = [210, 255, 240], EMBER = [255, 196, 110];
    const TEAL_PAL = ['#0f2a2a', '#1d5a55', '#2f9488', '#5fd0bf', '#a6f2e2', '#e2fff8', '#ffffff'];
    const RK = 2.2, SW = 1.7, TIPZ = .76 * RK;   // 바위 크기(주인공보다 큼)·검 크기
    // 바위 (across a, forward f, 높이 z, 반지름 r, 색): 왼쪽·오른쪽 바위가 서로 기대고, 그 사이 좁은 틈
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
    // 검: tip(칼끝)에서 dir 쪽으로 칼날 1.0 → 코등이 → 손잡이 → 머리
    function swordDraw(tip, dir, glowK) {
      const dx = dir[0] * SW, dy = dir[1] * SW, dz = dir[2] * SW, g = [tip[0] + dx, tip[1] + dy, tip[2] + dz];
      let cx = dy, cy = -dx, cm = Math.hypot(cx, cy); if (cm < .2 * SW) { cx = AX[0]; cy = AX[1]; cm = 1; } cx /= cm; cy /= cm;   // 코등이: 칼날에 수직인 가로
      taper(tip, [tip[0] + dx * .2, tip[1] + dy * .2, tip[2] + dz * .2], .02, .075, STEEL, 'blade');
      taper([tip[0] + dx * .2, tip[1] + dy * .2, tip[2] + dz * .2], g, .075, .085, STEEL, 'blade');
      for (const u of [.35, .62]) sphere(tip[0] + dx * u + cx * .03, tip[1] + dy * u + cy * .03, tip[2] + dz * u, .04, RUST, 'rough');   // 녹 얼룩
      capsule([g[0] - cx * .4, g[1] - cy * .4, g[2]], [g[0] + cx * .4, g[1] + cy * .4, g[2]], .075, .075, () => BRONZE, 'gloss');
      capsule(g, [g[0] + dx * .3, g[1] + dy * .3, g[2] + dz * .3], .065, .06, () => GRIP, 'leather');
      sphere(g[0] + dx * .36, g[1] + dy * .36, g[2] + dz * .36, .1, BRONZE, 'gloss');
      if (glowK > 0) { const q = [tip[0] + dx * .6, tip[1] + dy * .6, tip[2] + dz * .6]; sphere(q[0], q[1], q[2], .045 + glowK * .025, RUNE_HOT, 'glow'); }
    }
    CFG.ordun = {
      who: '무너진 사당', hide: 'buried',
      lines: { enter: ['사당 한가운데 바위… 이끼 사이로 칼자루가 보인다.', 3.2], near: ['누가 일부러 꽂아 둔 거야. 무언가를 눌러 두려고.', 3.2] },
      init(W) { if (!MAP.ruins && !W.rift) return false; Object.assign(W, { cracks: makeCracks(W.x, W.y), crackR: 0, hot: 0, lift: 0, shake: 0, broken: false, sword: null }); },
      reset(W) { Object.assign(W, { crackR: 0, hot: 0, lift: 0, broken: false, sword: null }); },
      near(W, p) { return Math.hypot(p.x - W.x, p.y - W.y) < RK + .8 ? { i: 0, x: W.x, y: W.y, lb: '검 뽑기', text: '검 뽑기 · 이끼 낀 바위틈' } : null; },
      act(W, i, X) { X.solve(); },
      labelAt: W => [W.x, W.y, 2.2 * RK],
      idle(W, dt, p) {
        if (!W.broken) block(p, W.x, W.y, RK);   // 바위는 못 지나가요
        if (!STILL && (W.gl = (W.gl || 0) - dt) <= 0) { W.gl = 1.6 + Math.random() * 1.4; glint(W.x + AX[0] * .03, W.y + AX[1] * .03, TIPZ + SW * (.75 + Math.random() * .5), [220, 255, 246], false); }   // 칼자루에 이따금 반짝
        if (!STILL && Math.random() < dt * 3) G.sparks.push({ x: W.x + (Math.random() - .5) * .3, y: W.y + (Math.random() - .5) * .3, z: 1.1 * RK, vx: 0, vy: 0, vz: .4 + Math.random() * .4, t: 0, life: .9, color: RUNE, small: true, float: true });   // 틈에서 새는 빛
      },
      // 장면: 쥐고 버팀 → 뽑힘 → 땅 울림 → 밀려남(검이 날아가 꽂힘) → 금 끝에서 뿌리 → 바위가 터지며 거인이 일어섬
      scene(W, T, dt, X) {
        const { p, e, host, once } = X, S = X.S, say = X.say;
        const tGrip = .35 * S, tStrain = tGrip + 1.6 * S, tYank = tGrip + 2.6 * S, tRum = tYank + .8 * S, tKnock = tRum + .7 * S, tRoots = tKnock + .5 * S, tBreak = tRoots + .7 * S, RISE = X.short ? 1.3 : 2, tUp = tBreak + RISE, tEnd = tUp + .35;
        // 주인공: 이 화면의 사람이 뽑으면 그 자리에서 바위를 보고, 땅이 울리면 뒤로 밀려나요
        if (W.me) {
          const stand = W.p0;
          if (T < tKnock) { p.x = stand[0]; p.y = stand[1]; p.yaw = W.a + Math.PI; p.walk = 0; }
          else { const u = EASE.outCubic(clamp01((T - tKnock) / .55)), to = [W.x + Math.cos(W.a) * 7, W.y + Math.sin(W.a) * 7]; if (u < 1) { p.x = stand[0] + (to[0] - stand[0]) * u; p.y = stand[1] + (to[1] - stand[1]) * u; } p.yaw = W.a + Math.PI; }
          if (T >= tYank && T < tKnock) { const k = 1 - clamp01((T - tYank) / .3); p.x += (Math.random() - .5) * .02 * k; }
        }
        const camB = clamp01((T - tBreak) / .8);
        // 카메라: 검을 쥔 손에 바짝 → 땅이 울리면 천천히 물러나 금이 번지는 걸 넓게 → 바위가 터지면 거인 쪽으로 확 올려다봄
        X.shot([[0, ...mid(W, p, .3), 1.25, .05], [tYank, ...mid(W, p, .3), 1.6, .16], [tRum, ...mid(W, p, .5), 1.8, .03],
          [tBreak, W.x + (p.x - W.x) * .3 * (1 - camB), W.y + (p.y - W.y) * .3 * (1 - camB), 1.6 + camB * 2.8, .16], [tUp, ...mid(W, p, .2), 3.6, .05]]);
        once('grip', tGrip, () => { say('바위틈에 꽂힌 낡은 검… 손잡이를 쥐자 이끼 아래에서 푸른 빛이 번진다.', 1.5 * S + .1); sound('grind', .55); pfx('rune-circle', W.x, W.y, { r: 1.45 * RK, palette: TEAL_PAL, life: tYank - tGrip, light: .6 }); });
        once('strain', tStrain, () => say('꿈쩍도… 안 하잖아…!', 1, heroName()));
        // 버팀: 검이 덜컥덜컥 조금씩 올라오고, 바위가 떨리고, 틈에서 돌가루
        if (T >= tGrip && T < tYank) {
          const u = (T - tGrip) / (tYank - tGrip), stp = Math.floor(u * 6) / 6;
          W.lift = stp * .45 + Math.sin(T * 40) * .01; W.shake = .012 + u * .02; W.hot = .4 + u * .6;
          if (Math.floor((T - dt) * 6 / S) !== Math.floor(T * 6 / S)) { sound('grind', .35 + u * .3); grit(W.x, W.y, 3, STONE, 1); G.shake = Math.max(G.shake, .05 + u * .08); padRumble(.2 + u * .3, .3, 90); }
          if (Math.random() < dt * 14) G.sparks.push({ x: W.x + (Math.random() - .5) * .4, y: W.y + (Math.random() - .5) * .4, z: 1.15 * RK + Math.random() * .4, vx: (Math.random() - .5) * .8, vy: (Math.random() - .5) * .8, vz: 1 + Math.random(), t: 0, life: .6, color: Math.random() < .3 ? RUNE_HOT : RUNE, small: true, float: true });
        }
        once('yank', tYank, () => {   // 뽑힘: 검을 머리 위로, 봉인이 깨져요
          W.shake = 0; W.lift = 0; W.hot = 0; W.sword = { mode: 'yank', t0: T }; X.hit(W.x, W.y, 1.5, .6);
          sound('katana_draw', 1); sound('blade_ring', .8); G.flash = Math.max(G.flash || 0, .3); G.hitstop = Math.max(G.hitstop || 0, .1);
          pfx('mana-burst', W.x, W.y, { z: .2, r: 1.6 * RK, palette: TEAL_PAL }); pfx('halo', W.me ? p.x : W.x, W.me ? p.y : W.y, { z: 3.3, r: 1.1, palette: TEAL_PAL, life: 1, delay: .2 }); later(.28, () => glint(W.me ? p.x : W.x, W.me ? p.y : W.y, 3.9 + SW * .5, [230, 255, 250], true));
          say('검이 뽑혀 나오자, 땅 밑 깊은 곳에서 무언가 숨을 들이켰다.', 1.6);
          for (let k = 0; k < 18; k++) { const a = k / 18 * 6.283; G.sparks.push({ x: W.x + Math.cos(a) * 1.4 * RK, y: W.y + Math.sin(a) * 1.4 * RK, z: .1, vx: Math.cos(a) * .6, vy: Math.sin(a) * .6, vz: 1.5 + Math.random() * 1.5, t: 0, life: .7, color: RUNE_HOT, small: true, float: true }); }   // 깨진 룬 조각
        });
        // 땅이 울림: 낮게 우르릉, 흔들림이 점점 커지고, 기둥에서 먼지, 금이 사방으로 번져요
        once('rumble', tRum, () => { sound('rumble', 1); sound('ground_crack', .8); fsQuake('v', 3, 1.6 * S + .6, 9); padRumble(.6, .5, 700); say('…뽑으면 안 되는 거였나.', 1.5, heroName()); });
        if (T >= tRum && T < tUp) {
          const u = clamp01((T - tRum) / (tBreak - tRum));
          G.shake = Math.max(G.shake, .1 + u * .25);
          W.crackR = Math.max(W.crackR, EASE.outQuad(clamp01((T - tRum) / (1.8 * S + .4))) * 10); W.hot = 1;
          if (!STILL && Math.random() < dt * 10) {   // 무너진 기둥 위에서 돌가루·흙이 떨어져요
            const a = Math.random() * 6.283, d = 4 + Math.random() * 6;
            G.sparks.push({ x: W.x + Math.cos(a) * d, y: W.y + Math.sin(a) * d, z: 2.5 + Math.random() * 2, vx: 0, vy: 0, vz: -1, t: 0, life: 1, color: [150, 140, 120], small: true });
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
        once('roots', tRoots, () => {   // 뿌리: 금 끝에서 차례로 솟아요
          sound('sk_earth', .8);
          W.cracks.filter(c => c.w === 2).forEach((c, i) => { const q = c.L[Math.min(c.L.length - 1, 4 + (i % 3) * 2)]; later(i * .07 * S, () => { pfx(i % 2 ? 'earth-spike' : 'thorns', q[0], q[1], { r: .9 }); if (i % 3 === 0) grit(q[0], q[1], 4, [110, 90, 66], .8); }); });
        });
        once('break', tBreak, () => {   // 바위가 터지고, 그 밑에서 거인이 일어서요
          W.broken = true; X.hit(W.x, W.y, 3, 1.6);
          bossImpact(W.x, W.y, 1.7, { cracks: false }); sound('rubble', 1); sound('boss_lift', .9);
          pfx('dirt-explosion', W.x, W.y, { z: .5, r: 3 }); rocks(W.x, W.y, 14, { v: 3.5, vz: 6, r: .3, col: [STONE, STONE_D, STONE_L] }); grit(W.x, W.y, 14, [110, 92, 70], 2.6);
          for (let k = 0; k < 10; k++) { const a = Math.random() * 6.283; G.sparks.push({ x: W.x, y: W.y, z: 2, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: 4 + Math.random() * 3, t: 0, life: .9, color: MOSS[1 + (k % 3)], small: false }); }
          if (e && host) e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
        });
        if (T >= tBreak && e) {
          const u = clamp01((T - tBreak) / RISE), k = 1 - EASE.outCubic(u);
          if (host) { e.buried = k; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
          if (u < 1) {
            X.rumble(.22 * (1 - u) + .08);
            if (Math.random() < dt * 22) { const a = Math.random() * 6.283, r = .8 + Math.random() * 1.3, z = (1 - k) * 5.5 * Math.random() + .3;   // 몸에서 흙·이끼가 쏟아져요
              (G.bits = G.bits || []).push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2, vz: 1 + Math.random() * 2, t: 0, life: .9, big: Math.random() < .4, c: Math.random() < .5 ? MOSS[Math.floor(Math.random() * 3)] : [104, 86, 64] }); }
            if (Math.random() < dt * 5) dustRing(W.x, W.y, 6, 1.6, [130, 116, 94]);
          }
        }
        once('roar', tBreak + RISE * .55, () => X.boss(X.short ? '또 너로구나. 이번엔 뿌리째 묻어 주마.' : '……뿌리 깊은 곳의 잠을 깨운 것이 누구냐.', 1.8));
        once('up', tUp, () => { bossImpact(W.x, W.y, 1.2, { rocks: false }); dustRing(W.x, W.y, 14, 2.2, [130, 116, 94]); });
        return T >= tEnd;
      },
      draw(W) {
        crackDraw(W);
        if (!W.broken) { runeDraw(W); rockDraw(W); }
        else for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + .4, d = 1.25 * RK + (k % 3) * .5, x = W.x + Math.cos(a) * d, y = W.y + Math.sin(a) * d; sphere(x, y, .12, .22 + (k % 2) * .12, k % 3 ? STONE : STONE_D, 'rock'); if (k % 2) sphere(x + .06, y, .3, .12, MOSS[1], 'moss'); }   // 부서진 바위 조각
        const T = W.t, sw = W.sword, p = G.player;
        if (!W.broken && (W.ph === 'idle' || (W.ph === 'pull' && !sw))) {   // 바위틈에 꽂힌 검 (살짝 기움)
          const [x, y] = L2W(W, .02, .02);
          swordDraw([x, y, TIPZ + W.lift], [AX[0] * .1, AX[1] * .1, .995], W.hot);
          if (W.ph === 'idle') { const [mx, my] = L2W(W, .06, .06); sphere(mx, my, TIPZ + SW + .08, .1, MOSS[2], 'moss'); sphere(mx - .06, my + .06, TIPZ + SW - .02, .085, MOSS[1], 'moss'); }   // 코등이에 걸린 이끼
        } else if (sw && sw.mode === 'yank') {   // 뽑아서 머리 위로: 칼끝이 위로 가며 한 바퀴 뒤집혀요
          const u = clamp01((T - sw.t0) / .28), e2 = EASE.outCubic(u), [x0, y0] = L2W(W, .02, .02);
          const hx = W.me ? p.x : W.x, hy = W.me ? p.y : W.y, x = x0 + (hx - x0) * e2, y = y0 + (hy - y0) * e2, z = TIPZ + (3.9 - TIPZ) * e2 + Math.sin(u * Math.PI) * .6;
          const ang = e2 * Math.PI;
          swordDraw([x, y, z], [Math.sin(ang) * AX[0] * .9, Math.sin(ang) * AX[1] * .9, Math.cos(ang)], 1);
          if (u >= 1 && Math.random() < .3) G.sparks.push({ x: hx, y: hy, z: 3.9, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: .5, t: 0, life: .4, color: RUNE_HOT, small: true, float: true });
        } else if (sw && sw.mode === 'fly') {
          const u = clamp01((T - sw.t0) / sw.T), x = sw.from[0] + (sw.to[0] - sw.from[0]) * u, y = sw.from[1] + (sw.to[1] - sw.from[1]) * u;
          const z = 3.9 * (1 - u) + Math.sin(u * Math.PI) * 2.4 - .5 * u, ang = Math.PI + u * Math.PI * 3, hx = sw.to[0] - sw.from[0], hy = sw.to[1] - sw.from[1], hm = Math.hypot(hx, hy) || 1;
          swordDraw([x, y, z], [Math.sin(ang) * hx / hm, Math.sin(ang) * hy / hm, Math.cos(ang)], 0);
        } else if (sw && sw.mode === 'plant') {   // 땅에 꽂힌 검: 꽂힌 뒤 잠깐 부르르
          const wob = Math.max(0, 1 - (T - sw.t0) / .5) * Math.sin((T - sw.t0) * 50) * .12;
          swordDraw([sw.x, sw.y, -.5], [AX[0] * (.18 + wob), AX[1] * (.18 + wob), .98], 0);
        }
      },
    };
    function crackDraw(W) {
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
    function rockDraw(W) {
      const t = G.time, sh = W.shake, jx = sh ? (Math.random() - .5) * sh : 0, jy = sh ? (Math.random() - .5) * sh : 0;
      for (const [a, f, z, r, c] of ROCK) { const [x, y] = L2W(W, a, f); sphere(x + jx, y + jy, z, r, c, 'rock'); }
      for (const [a, f, z, r, k] of MOSSB) { const [x, y] = L2W(W, a, f); sphere(x + jx, y + jy, z, r, MOSS[k], 'moss'); }
      for (const [a, f, z, l] of VINE) { const [x, y] = L2W(W, a, f), sw = Math.sin(t * 1.3 + a * 5) * .03; capsule([x + jx, y + jy, z], [x + sw, y + sw, z - l], .03, .018, () => MOSS[0], 'moss'); }
      for (const [a, f] of FERN) { const [x, y] = L2W(W, a, f); for (let k = 0; k < 4; k++) { const b = k / 4 * 6.283 + a, sw = Math.sin(t * 1.6 + k + a) * .04; capsule([x, y, .02], [x + Math.cos(b) * .28 + sw, y + Math.sin(b) * .28, .3 + (k & 1) * .1], .03, .02, () => MOSS[2 + (k & 1)], 'moss'); } }
      const [cx, cy] = L2W(W, 0, .02), pulse = .5 + .5 * Math.sin(t * 2.2);
      sphere(cx, cy, 1.02 * RK, .12 + (W.hot || pulse * .3) * .08, W.hot ? RUNE_HOT : RUNE, 'glow');   // 틈 속 빛
      castShadow(W.x, W.y, 1.2 * RK, 1.2 * RK, 1, .3);
    }
    function runeDraw(W) {   // 봉인 룬: 바위 둘레 원에 작은 글자 열여섯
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
  }

  // ════════════ 2. 검은물 웅덩이 · 검은물 거한 두르감: 장대 등불 넷, 도깨비불이 보여 주는 차례 ════════════
  {
    const WOOD = [92, 70, 48], WOOD_D = [66, 50, 36], IRON = [58, 60, 62], FLAME = [255, 206, 120], GLASS = [70, 78, 70], WISP = [150, 255, 222];
    const WATER_PAL = ['#071412', '#0f2a28', '#1d4a46', '#3a7c74', '#86c8bc', '#d6fff6', '#ffffff'];
    const LZ = 2.15, POOL = 4.2, HOP = .55, DWELL = .65;   // 등불 높이·검은 물 반지름·도깨비불 한 번 옮겨 가기·머무르기
    const lampAt = d => [d.x + Math.cos(d.a + Math.PI) * .55, d.y + Math.sin(d.a + Math.PI) * .55];   // 장대 팔 끝(웅덩이 쪽)에 매단 등불
    // 도깨비불이 지금 어디에: 차례대로 등불을 하나씩 들렀다가 웅덩이로 돌아가요 (cycle 초)
    function wispAt(W, t) {
      const n = W.seq.length, step = HOP + DWELL, cyc = n * step + HOP + 2.6, q = ((t % cyc) + cyc) % cyc, k = Math.floor(q / step);
      const pos = j => { if (j < 0 || j >= n) return [W.x, W.y, 1.2]; const [x, y] = lampAt(W.dev[W.seq[j]]); return [x, y, LZ + .55]; };
      if (k >= n) { const a = pos(n - 1), b = pos(n), u = clamp01((q - n * step) / HOP), e2 = EASE.inOutQuad(u); return { p: [a[0] + (b[0] - a[0]) * e2, a[1] + (b[1] - a[1]) * e2, a[2] + (b[2] - a[2]) * e2 + Math.sin(u * Math.PI) * .6], at: -1 }; }
      const u = clamp01((q - k * step) / HOP), a = pos(k - 1), b = pos(k), e2 = EASE.inOutQuad(u);
      return { p: [a[0] + (b[0] - a[0]) * e2, a[1] + (b[1] - a[1]) * e2, a[2] + (b[2] - a[2]) * e2 + Math.sin(u * Math.PI) * .7], at: u >= 1 ? W.seq[k] : -1 };
    }
    CFG.queen = {
      who: '검은물 웅덩이', hide: 'z', z0: -7,
      lines: { enter: ['물 위의 장대 넷… 등불이 다 꺼져 있다.', 3], near: ['도깨비불이 등불 사이를 맴돈다. 순서가 있는 것 같아.', 3.4] },
      init(W) { const R = rngOf(W.x * 97 + W.y * 31); W.dev = ring(W, 4, 7.2, .7); W.seq = shuffle(R, 4); W.prog = 0; W.lit = [0, 0, 0, 0]; W.wisp = null; W.dark = 0; },
      reset(W) { W.prog = 0; W.lit = [0, 0, 0, 0]; W.dark = 0; },
      near(W, p) { const i = near1(W, p, W.dev); if (i == null || W.lit[i]) return W.seen && i != null ? { i, x: W.dev[i].x, y: W.dev[i].y, lb: '불 켜기', text: '등불 켜기' } : null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '불 켜기', text: `등불 켜기 · ${W.prog}/4` }; },
      labels(W) { return W.dev.map((d, i) => W.lit[i] ? null : [d.x, d.y, LZ + 1.2, `등불 켜기 · ${W.prog}/4`]); },
      act(W, i, X) {
        if (W.seen) return X.solve();
        if (W.lit[i]) return;
        const [lx, ly] = lampAt(W.dev[i]);
        if (W.seq[W.prog] === i) {
          W.lit[i] = 1; W.prog++; sound('brazier', .7); pfx('spirit-flame', lx, ly, { z: LZ - .2, r: .5, palette: ELEM_PAL.fire, life: .8 }); glint(lx, ly, LZ, [255, 230, 170], true);
          if (W.prog >= 4) X.solve(); else X.line(['하나. 도깨비불이 등불 곁에서 깜빡인다.', '둘. 검은 물이 조금 떨린다.', '셋… 하나 남았다.'][W.prog - 1], 2.2);
        } else {
          sound('puff', .9); sound('fail', .5);
          W.dev.forEach((d, j) => { if (W.lit[j]) { const [x, y] = lampAt(d); pfx('smoke-bomb', x, y, { z: LZ, r: .5, life: .6 }); } });
          W.lit = [0, 0, 0, 0]; W.prog = 0;
          X.line('등불이 한꺼번에 꺼졌다! 물 밑에서 뭔가 기어 나온다…', 2.6);
          X.fail(2, 'water');
        }
      },
      sync: W => ({ l: W.lit.join(''), p: W.prog }),
      apply(W, s) { const l = (s.l || '').split('').map(Number); if (l.length === 4) { l.forEach((v, j) => { if (v && !W.lit[j]) sound('brazier', .5); }); W.lit = l; } W.prog = s.p | 0; },
      idle(W, dt, p, X) {
        block(p, W.x, W.y, POOL - .6);   // 검은 물엔 못 들어가요 (발이 안 닿아요)
        W.dev.forEach(d => block(p, d.x, d.y, .5));
        const w = wispAt(W, G.time);
        if (w.at >= 0 && w.at !== W._wa && X.inRoom) sound('sk_tick', .25);
        W._wa = w.at; W.wisp = w.p;
        if (!STILL && Math.random() < dt * 2.5) G.sparks.push({ x: W.x + (Math.random() - .5) * POOL * 1.4, y: W.y + (Math.random() - .5) * POOL * 1.4, z: .05, vx: 0, vy: 0, vz: .5, t: 0, life: .6, color: [40, 70, 66], small: true });   // 검은 물 거품
      },
      // 장면: 마지막 등불 → 독백 → 도깨비불이 물로 뛰어듦 → 물이 끓음 → 물기둥과 함께 거한이 솟음 → 등불이 꺼짐
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tDive = .4 * S, tBoil = 1.2 * S, tCol = 2.6 * S, RISE = X.short ? 1.1 : 1.8, tUp = tCol + RISE, tOut = tCol + RISE * .7, tEnd = tUp + .5;
        // 카메라: 도깨비불을 따라 물로 → 끓는 물에 바짝 → 물기둥과 함께 확 올려다봄 → 등불이 꺼질 때 넓게
        const wv = W.wisp;
        X.shot([[0, ...mid(W, p, .3), 1.6], wv && T >= tDive && [tDive, wv[0], wv[1], Math.max(.8, wv[2]), .1], [tBoil, ...mid(W, p, .12), 1, .05], [tCol, ...mid(W, p, .15), 4.2, .2], [tOut, ...mid(W, p, .35), 3, .04]]);
        if (W.seen) for (let j = 0; j < 4; j++) W.lit[j] = 1;
        once('say', 0, () => X.say('불빛이 물에 비치지 않아. 이 물… 바닥이 없어.', 1.8, heroName()));
        if (T >= tDive && T < tBoil) { const u = EASE.inQuad(clamp01((T - tDive) / (tBoil - tDive))), a = W.wisp || [W.x, W.y, 2]; W.wisp = [a[0] + (W.x - a[0]) * u, a[1] + (W.y - a[1]) * u, a[2] * (1 - u)]; }
        once('dive', tBoil, () => { W.wisp = null; sound('splash', .9); pfx('acid-splash', W.x, W.y, { r: 1, palette: WATER_PAL }); });
        if (T >= tBoil && T < tUp) {
          const u = clamp01((T - tBoil) / (tCol - tBoil)); W.boil = u;
          X.rumble(.06 + u * .26);
          if (Math.random() < dt * (10 + u * 30)) { const a = Math.random() * 6.283, r = Math.random() * POOL * .8; G.sparks.push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z: .05, vx: 0, vy: 0, vz: 1 + Math.random() * 2 * u, t: 0, life: .5, color: Math.random() < .5 ? [30, 54, 50] : [90, 140, 130], small: Math.random() < .7 }); }
        }
        once('rum', tBoil + .1, () => { sound('rumble', .9); sound('bubble', .8); fsQuake('v', 2, 1.4 * S + .4, 8); padRumble(.5, .4, 500); X.say('검은 물이 끓어오른다…', 1.3); });
        once('col', tCol, () => {
          sound('drown_rise', 1); sound('boss_lift', .8); bossImpact(W.x, W.y, 1.4, { rocks: false, cracks: false }); X.hit(W.x, W.y, 3, 1.3);
          pfx('acid-splash', W.x, W.y, { r: 3.2, palette: WATER_PAL }); pfx('acid-splash', W.x, W.y, { r: 2, palette: WATER_PAL, delay: .25 });
          for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3; G.sparks.push({ x: W.x + Math.cos(a) * .8, y: W.y + Math.sin(a) * .8, z: .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 5 + Math.random() * 5, t: 0, life: 1, color: k % 3 ? [70, 120, 112] : [190, 240, 230], small: k % 2 === 0 }); }
        });
        if (T >= tCol && e) {
          const u = clamp01((T - tCol) / RISE);
          if (host) { e.bwZ = W.z0 * (1 - EASE.outCubic(u)); if (e.bwZ > -.01) e.bwZ = 0; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
          if (u < 1 && Math.random() < dt * 20) { const a = Math.random() * 6.283, r = .6 + Math.random(); (G.bits = G.bits || []).push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z: 1 + Math.random() * 3.5, vx: Math.cos(a) * .6, vy: Math.sin(a) * .6, vz: -1, t: 0, life: .7, big: false, c: [70, 120, 112] }); }   // 몸에서 흘러내리는 물
        }
        once('roar', tCol + RISE * .6, () => X.boss(X.short ? '또 빛을 들고 왔구나.' : '빛은 물을 흐리게 한다. 꺼라.', 1.8));
        once('out', tOut, () => W.dev.forEach((d, j) => later(j * .12, () => { W.lit[j] = 0; const [x, y] = lampAt(d); pfx('smoke-bomb', x, y, { z: LZ, r: .4, life: .5 }); sound('puff', .5); })));
        once('up', tUp, () => { bossImpact(W.x, W.y, 1, { rocks: false, cracks: false }); });
        if (T >= tEnd) { W.boil = 0; return true; }
      },
      draw(W) {
        const t = G.time, b = W.boil || 0;
        // 검은 물: 진흙 가장자리(디더) → 검은 물, 물 위로 흐르는 옅은 윤슬 띠
        const DEEP = rgb(10, 20, 20), MID = rgb(18, 34, 33), MUD = rgb(52, 44, 32), WET = rgb(34, 30, 24), SHEEN = rgb(58, 96, 90), SHEEN2 = rgb(96, 150, 140);
        disk(W.x, W.y, .03, POOL + .35, (ix, iy, k) => {
          const bay = bayerAt(ix, iy), r = k * (POOL + .35);
          if (r > POOL + .05) return bay < (POOL + .35 - r) / .3 ? MUD : null;
          if (r > POOL - .25) return bay < .5 ? WET : MID;
          const sh = Math.sin(ix * .11 + iy * .23 - t * (1.3 + b * 4)) + Math.sin(ix * .05 - iy * .17 + t * .7);
          return sh > 1.75 - b * .5 ? (sh > 1.9 ? SHEEN2 : SHEEN) : r < POOL * .55 ? DEEP : bay < .35 ? DEEP : MID;
        });
        for (let k = 0; k < 3; k++) {   // 물결: 가운데에서 퍼지는 고리 (끓으면 빠르고 많게)
          const u = ((t * (.25 + b * .9) + k / 3) % 1), r = .4 + u * (POOL - .5), c = rgb(...(u < .5 ? [74, 118, 110] : [44, 74, 70]));
          let q0 = null; for (let s = 0; s <= 28; s++) { const a = s / 28 * 6.283, q = P3(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, .04); if (q0 && (s + k) % 3) zLine(q0, q, c, 1, .002); q0 = q; }
        }
        for (let k = 0; k < 14; k++) {   // 가장자리 갈대
          const a = k / 14 * 6.283 + (k % 3) * .2, r = POOL + .1 + (k % 2) * .25, x = W.x + Math.cos(a) * r, y = W.y + Math.sin(a) * r, sw = Math.sin(t * 1.4 + k) * .06;
          for (let j = 0; j < 3; j++) capsule([x + j * .07, y - j * .05, 0], [x + j * .07 + sw, y - j * .05, .55 + ((k + j) % 3) * .2], .025, .015, () => j === 1 ? [92, 110, 58] : [62, 80, 44], 'moss');
        }
        W.dev.forEach((d, i) => {   // 장대 등불: 물에 박힌 장대·팔·매단 등불
          const [lx, ly] = lampAt(d), on = W.lit[i];
          taper([d.x, d.y, -.2], [d.x, d.y, LZ + .7], .13, .1, WOOD, 'wood');
          capsule([d.x, d.y, LZ + .6], [lx, ly, LZ + .55], .05, .05, () => WOOD_D, 'wood');
          for (const sd of [-1, 1]) capsule([d.x + sd * .12, d.y - sd * .12, .1], [d.x + sd * .2, d.y - sd * .2, -.1], .06, .05, () => WOOD_D, 'wood');   // 밑동 버팀목
          capsule([lx, ly, LZ + .55], [lx, ly, LZ + .25], .015, .015, () => IRON, 'solid');
          sphere(lx, ly, LZ + .24, .09, IRON, 'gloss'); sphere(lx, ly, LZ - .22, .07, IRON, 'gloss');
          const fl = on ? .85 + .15 * Math.sin(t * 13 + i * 2) : 0;
          sphere(lx, ly, LZ, .24, on ? FLAME : GLASS, on ? 'glow' : 'gloss');
          if (on) { sphere(lx, ly, LZ + .02, .1 * fl, [255, 250, 220], 'glow'); castShadow(lx, ly, 0, .6, .4, .5); }
          for (const sd of [-1, 1]) capsule([lx + sd * .14, ly - sd * .14, LZ + .2], [lx + sd * .14, ly - sd * .14, LZ - .2], .018, .018, () => IRON, 'solid');
        });
        if (W.wisp) {   // 도깨비불
          const [x, y, z] = W.wisp, fl = .5 + .5 * Math.sin(t * 17);
          sphere(x, y, z, .24 + fl * .04, WISP, 'glow'); sphere(x, y, z + .02, .12, [235, 255, 248], 'glow'); castShadow(x, y, 0, .4, .3, .6);
          if (!STILL && Math.random() < .35) G.sparks.push({ x, y, z, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, vz: .3, t: 0, life: .5, color: WISP, small: true, float: true });
        }
      },
    };
  }

  // ════════════ 3. 여왕의 고치 방 · 거미 여왕 아르케나: 고치를 붙든 거미줄 넷, 떨림이 내려오는 차례 ════════════
  {
    const SILK = [222, 218, 206], SILK_D = [176, 172, 162], SILK_L = [244, 242, 234], ROCKC = [86, 84, 92], PULSE = [190, 255, 200];
    const HC = 5, PER = .85;   // 고치 가운데 높이·떨림 한 칸
    const BODY = [[-1.15, .45], [-.75, .8], [-.3, 1.0], [.15, 1.05], [.6, .9], [1.0, .62], [1.35, .3]].map(([h, r]) => [h * 1.4, r * 1.45]);   // 고치 몸: (가운데에서 높이, 반지름)
    const cocoon = W => { const sw = W.ph === 'idle' ? Math.sin(G.time * .9) * .12 : 0, cut = W.cut.reduce((s, c, i) => c ? [s[0] - Math.cos(W.dev[i].a) * .25, s[1] - Math.sin(W.dev[i].a) * .25] : s, [0, 0]); return [W.x + cut[0] + sw * AX[0], W.y + cut[1] + sw * AX[1], W.cz]; };
    const anchorTop = (W, i) => { const c = cocoon(W), a = W.dev[i].a; return [c[0] + Math.cos(a) * 1.25, c[1] + Math.sin(a) * 1.25, c[2] + .1]; };
    CFG.brood = {
      who: '여왕의 고치 방', hide: 'gone',
      lines: { enter: ['천장에서 커다란 고치가 내려와 있다… 굵은 줄 네 가닥이 붙잡고 있다.', 3.4], near: ['줄마다 떨림이 다르다… 고치에서 떨림이 내려오는 차례가 있어.', 3.4] },
      init(W) { const R = rngOf(W.x * 53 + W.y * 89); W.dev = ring(W, 4, 6.8, .6); W.seq = shuffle(R, 4); W.prog = 0; W.cut = [0, 0, 0, 0]; W.cz = HC; W.open = 0; W.fallen = false; W.squash = 0; },
      reset(W) { W.prog = 0; W.cut = [0, 0, 0, 0]; W.cz = HC; W.open = 0; W.fallen = false; W.squash = 0; W.line = 0; },
      near(W, p) { const i = near1(W, p, W.dev); if (i == null || (W.cut[i] && !W.seen)) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '줄 끊기', text: `거미줄 끊기 · ${W.prog}/4` }; },
      labels(W) { return W.dev.map((d, i) => W.cut[i] ? null : [d.x, d.y, 1.6, `거미줄 끊기 · ${W.prog}/4`]); },
      act(W, i, X) {
        if (W.seen) return X.solve();
        if (W.cut[i]) return;
        const d = W.dev[i];
        if (W.seq[W.prog] === i) {
          W.cut[i] = 1; W.prog++; sound('web_tear', .9); grit(d.x, d.y, 5, SILK, .8); glint(d.x, d.y, 1, [240, 255, 240], false);
          if (W.prog >= 4) X.solve(); else X.line(['끊었다… 고치가 기운다.', '고치가 반대쪽으로 흔들린다.', '하나 남았다. 위에서 뭔가 움찔했어.'][W.prog - 1], 2.2);
        } else {
          sound('web_shoot', .8); sound('sp_hiss', .7);
          W.dev.forEach((q, j) => { if (W.cut[j]) pfx('root-snare', q.x, q.y, { r: .6, palette: ['#3a3a3a', '#6a6a66', '#a8a8a0', '#d8d8d0', '#f0f0ea', '#fff', '#fff'], life: .6 }); });
          W.cut = [0, 0, 0, 0]; W.prog = 0;
          X.line('줄이 다시 감겨 붙는다…! 새끼들이 내려온다!', 2.6);
          X.fail(3, 'drop');
        }
      },
      sync: W => ({ c: W.cut.join(''), p: W.prog }),
      apply(W, s) { const c = (s.c || '').split('').map(Number); if (c.length === 4) { c.forEach((v, j) => { if (v && !W.cut[j]) sound('web_tear', .6); }); W.cut = c; } W.prog = s.p | 0; },
      idle(W, dt, p, X) {
        W.dev.forEach(d => block(p, d.x, d.y, .7));
        const n = 4, cyc = n * PER + 3.2, q = G.time % cyc, k = q < n * PER ? Math.floor(q / PER) : -1;
        if (k !== W._pk) { W._pk = k; if (k >= 0 && X.inRoom) sound('sk_tick', .22 + k * .04); }
        W.pulse = k >= 0 ? { i: W.seq[k], u: (q - k * PER) / PER } : null;
      },
      // 장면: 마지막 줄 → 고치를 붙든 윗줄이 툭 → 떨어져 쿵 → 고치가 세 번 꿈틀 → 터지며 새끼 떼가 흩어짐 → 어미(여왕)가 천장 어둠에서 실을 타고 내려옴
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tSnap = .3 * S, tFall = .9 * S, FALL = .42, tLand = tFall + FALL, tBurst = tLand + (X.short ? .6 : 1.7), tDesc = tBurst + (X.short ? .5 : 1.3), DESC = X.short ? 1 : 1.6, tEnd = tDesc + DESC + (X.short ? 1 : 1.6);
        const ez = e && e.bwZ > 0 ? e.bwZ : 0;
        // 카메라: 끊긴 줄을 따라 고치를 올려다봄 → 떨어지는 고치를 따라 내려옴 → 꿈틀대는 고치에 바짝 → 천장 어둠을 올려다보다 내려오는 여왕을 따라 내려옴
        X.shot([[0, ...mid(W, p, .3), 1.8], [tSnap, ...mid(W, p, .12), HC + 1.2, .1], [tFall, ...mid(W, p, .15), (W.cz || 1.7) + .5, .25], [tLand, ...mid(W, p, .18), 1.3, .12],
          [tDesc - .35, ...mid(W, p, .1), 7.5, .06], [tDesc, ...mid(W, p, .1), Math.max(1.8, ez + 1.6), .12], [tDesc + DESC, ...mid(W, p, .22), 2.2, .08]]);
        W.pulse = null; if (W.seen) W.cut = [1, 1, 1, 1];
        once('n', 0, () => X.say('고치를 붙들던 마지막 줄이 끊어졌다.', 1.4));
        once('snap', tSnap, () => { sound('web_tear', 1); sound('creak', .6); G.shake = Math.max(G.shake, .15); });
        if (T >= tFall && T < tLand) W.cz = HC + (1.7 - HC) * EASE.inQuad(clamp01((T - tFall) / FALL));
        once('land', tLand, () => {
          W.cz = 1.7; W.fallen = true; W.squash = 1; X.hit(W.x, W.y, 1.5, .8);
          bossImpact(W.x, W.y, 1.3, { rocks: false }); sound('brood_drop', 1); dustRing(W.x, W.y, 12, 1.6, [120, 116, 112]); grit(W.x, W.y, 10, SILK_D, 1.6);
          if (!X.short) later(.5, () => X.say('…안에서 뭔가 움직인다.', 1.2, heroName()));
        });
        if (W.fallen && T < tBurst) { const u = clamp01((T - tLand) / (tBurst - tLand)), beat = Math.max(0, Math.sin(u * Math.PI * 3.5)) ** 3; W.squash = Math.max(0, W.squash - dt * 4); W.beat = beat * (.4 + u * .8);
          if (Math.floor((T - dt - tLand) * 3.5 / (tBurst - tLand)) !== Math.floor((T - tLand) * 3.5 / (tBurst - tLand))) { sound('egg_wobble', .8); G.shake = Math.max(G.shake, .16); fsQuake('v', 3, .3, 12); buzz(60, .4); } }
        once('burst', tBurst, () => {
          W.open = 1; W.beat = 0; X.hit(W.x, W.y, 1.5, .7);
          sound('egg_pop', 1); sound('splat', .9); G.flash = Math.max(G.flash || 0, .15);
          pfx('acid-splash', W.x, W.y, { r: 2.2, palette: ['#2a3a1a', '#4a6a24', '#7aa236', '#b4d860', '#e4f4b0', '#fff', '#fff'] });
          for (let k = 0; k < 26; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 3.5; (G.bits = G.bits || []).push({ x: W.x, y: W.y, z: 1.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 4, t: 0, life: 1, big: Math.random() < .5, c: k % 3 ? SILK : SILK_D }); }
          sound('sp_hiss', .8);
          if (!X.short) later(.7, () => X.say('…비었어? 그럼 저것들의 어미는—', 1.3, heroName()));
        });
        if (T >= tBurst && T < tDesc + .4 && Math.random() < dt * 60) {   // 새끼 거미 떼: 터진 고치에서 사방으로 바닥을 타고 흩어짐
          const a = Math.random() * 6.283, v = 2.5 + Math.random() * 3;
          G.sparks.push({ x: W.x + Math.cos(a) * .8, y: W.y + Math.sin(a) * .8, z: .15, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 0, t: 0, life: .7 + Math.random() * .4, color: Math.random() < .5 ? [40, 36, 34] : [86, 70, 58], small: Math.random() < .5 });
        }
        once('desc', tDesc, () => {   // 천장 어둠에서 실 한 가닥이 내려오고, 그 끝에 여왕
          sound('web_shoot', 1); sound('sp_hiss', .6); W.line = 1;
          if (e && host) { e.bwHide = false; e.bwZ = 13; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        });
        if (T >= tDesc && e && host) { const u = clamp01((T - tDesc) / DESC); e.bwZ = 13 * (1 - (u < .7 ? EASE.inQuad(u / .7) * .92 : .92 + EASE.outQuad((u - .7) / .3) * .08)); if (u >= 1) e.bwZ = 0; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        once('land2', tDesc + DESC, () => { bossImpact(W.x, W.y, 1.1, { rocks: false, cracks: false }); X.hit(W.x, W.y, 2, 1.1); sound('brood_drop', .9); dustRing(W.x, W.y, 12, 1.8, [120, 116, 112]); bossVoice(e, 'roar', 1); W.line = 2; W.lineT = G.time; });
        once('line', tDesc + DESC + .2, () => X.boss(X.short ? '또 왔구나, 실을 끊는 손가락.' : '내 새끼들의 요람을 찢은 손가락… 하나씩 거둬 주마.', 1.9));
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, c = cocoon(W);
        // 줄: 고치 → 바닥 말뚝, 끊긴 줄은 양끝에 늘어진 토막
        W.dev.forEach((d, i) => {
          const top = anchorTop(W, i), lo = [d.x, d.y, .55];
          // 말뚝: 거미줄로 친친 감은 바위 덩이
          sphere(d.x, d.y, .3, .42, ROCKC, 'rock'); sphere(d.x + .15, d.y - .1, .5, .28, SILK_D, 'cloth'); sphere(d.x - .12, d.y + .1, .55, .24, SILK, 'cloth');
          for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, q0 = P3(d.x + Math.cos(a) * .4, d.y + Math.sin(a) * .4, .2), q1 = P3(d.x + Math.cos(a + 1.4) * .35, d.y + Math.sin(a + 1.4) * .35, .65); zLine(q0, q1, rgb(...SILK_L), 1, .2); }
          if (W.fallen) return;
          const silk = rgb(...SILK), hi = rgb(...SILK_L);
          if (!W.cut[i]) {
            const a = P3(...top), b = P3(...lo); zLine(a, b, silk, 2, .01);
            if (W.pulse && W.pulse.i === i) { const u = W.pulse.u, x = top[0] + (lo[0] - top[0]) * u, y = top[1] + (lo[1] - top[1]) * u, z = top[2] + (lo[2] - top[2]) * u; sphere(x, y, z, .11, PULSE, 'glow'); if (u > .85) glint(d.x, d.y, .9, PULSE, false); }
            else if (Math.random() < .02) { const u = Math.random(); zLine(P3(top[0] + (lo[0] - top[0]) * u, top[1] + (lo[1] - top[1]) * u, top[2] + (lo[2] - top[2]) * u), P3(top[0] + (lo[0] - top[0]) * (u + .05), top[1] + (lo[1] - top[1]) * (u + .05), top[2] + (lo[2] - top[2]) * (u + .05)), hi, 2, .02); }
          } else {
            const sw = Math.sin(t * 2 + i) * .1;
            zLine(P3(...top), P3(top[0] + sw, top[1] - sw, top[2] - 1.3), silk, 1, .01);
            zLine(P3(...lo), P3(lo[0] + (top[0] - lo[0]) * .15, lo[1] + (top[1] - lo[1]) * .15, lo[2] + .5), silk, 1, .01);
          }
        });
        if (!W.fallen || W.ph === 'pull') {   // 위로 올라가는 굵은 줄 (떨어지면 끊겨 너풀)
          const top = [c[0], c[1], c[2] + 2];
          if (!W.fallen && !(W.ph === 'pull' && W.did.snap)) zLine(P3(...top), P3(c[0], c[1], 14), rgb(...SILK), 2, .01);
          else if (!W.fallen) zLine(P3(...top), P3(c[0], c[1], top[2] + 1.2 + Math.sin(t * 9) * .2), rgb(...SILK), 1, .01);
        }
        if (W.line && W.e) {   // 여왕이 타고 내려오는 실 (내려앉으면 끊겨 말려 올라감)
          const e = W.e, zt = W.line === 1 ? (e.bwZ || 0) + 2.4 : 2.4 + (G.time - W.lineT) * 9;
          if (W.line === 1 || zt < 20) zLine(P3(e.x, e.y, zt), P3(e.x, e.y, 22), rgb(...SILK_L), 2, .01);
        }
        if (W.open) {   // 터진 고치: 갈라진 껍질 두 쪽·늘어진 실
          for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const a = sd * 1.1 + (k - 1.5) * .35, x = W.x + Math.cos(a + .8) * 1.4 * sd, y = W.y + Math.sin(a + .8) * 1.4 * sd; sphere(x, y, .25 + (k & 1) * .15, .45 - k * .05, k & 1 ? SILK_D : SILK, 'cloth'); }
          return;
        }
        // 고치 몸: 아래위가 뾰족한 실 덩이, 감긴 실 띠, 숨 쉬듯 부풂·꿈틀
        const br = 1 + .03 * Math.sin(t * 1.6) + (W.beat || 0) * .14, sq = W.squash || 0, lie = W.fallen ? 1 : 0;
        BODY.forEach(([h, r], k) => {
          const hh = lie ? h * .55 * (1 - sq * .3) : h, rr = r * br * (lie ? 1.15 + sq * .2 : 1);
          const x = c[0] + (lie ? AX[0] * h * .7 : 0), y = c[1] + (lie ? AX[1] * h * .7 : 0);
          sphere(x, y, c[2] + (lie ? hh * .3 : hh), rr, k % 2 ? SILK : SILK_D, 'cloth');
        });
        for (let k = 0; k < 5; k++) {   // 감긴 실 띠
          const h = (-.9 + k * .45) * 1.4, r = 1.48 * br; let q0 = null;
          if (lie) continue;
          for (let s = 0; s <= 10; s++) { const a = .785 - 1.3 + s / 10 * 2.6, z = c[2] + h + (s / 10 - .5) * .35 + Math.sin(k * 2.3) * .08, rr = r * Math.cos(Math.asin(Math.min(.95, Math.abs(h) / 2.1))), q = P3(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr, z); if (q0) zLine(q0, q, rgb(...SILK_L), 1, .05); q0 = q; }
        }
        if (W.beat > .3) glint(c[0], c[1], c[2] + .4, [200, 255, 210], false);
        castShadow(c[0], c[1], 0, 1.8 - (c[2] - 1.7) * .1, .7, .4);
      },
    };
  }

  // ════════════ 4. 짤그락의 보물굴 · 고블린 왕 짤그락: 북 셋·벽 낙서의 차례, 「절대 당기지 마시오」 지렛대 ════════════
  {
    const GOLD = [[238, 198, 86], [212, 168, 58], [176, 132, 40], [255, 230, 140]], WOOD = [116, 78, 48], WOOD_D = [84, 56, 36], HIDE = [214, 190, 146], IRON = [70, 68, 66], PAINT = [196, 46, 34];
    const SIZES = [.42, .58, .78], NAMES = ['작은 북', '중간 북', '큰 북'];
    const WD = [[58, 38, 24], [88, 58, 36], [118, 80, 50], [150, 106, 68]].map(c => rgb(...c)), IRON_D = rgb(44, 42, 40), IRON_L = rgb(110, 106, 100);
    CFG.gobking = {
      who: '짤그락의 보물굴', hide: 'z', z0: -3.4,
      lines: { enter: ['굴 한가운데 금화 더미… 꼭대기에 뭔가 뾰족한 게 삐져나와 있다.', 3.4], near: ['북 셋, 그리고 벽에 칠한 동그라미… 북 크기 순서 같은데.', 3.4] },
      init(W) {
        const R = rngOf(W.x * 71 + W.y * 13), pos = ring(W, 5, 6.2, .55);
        W.dev = [pos[0], pos[2], pos[4]].map((d, k) => ({ ...d, s: k }));   // 북 셋 (작은·중간·큰)
        W.sign = pos[1]; W.lever = pos[3];
        W.seq = [0, 1, 2, 3].map(() => Math.floor(R() * 3)); if (new Set(W.seq).size < 2) W.seq[1] = (W.seq[0] + 1) % 3;
        W.prog = 0; W.pulled = 0; W.hit = [0, 0, 0]; W.mound = 1; W.crown = 0;
      },
      reset(W) { W.prog = 0; W.pulled = 0; W.mound = 1; W.crown = 0; },
      near(W, p) {
        const list = [...W.dev, W.lever, W.sign], i = near1(W, p, list, 1.9); if (i == null) return null;
        if (i < 3) return { i, x: list[i].x, y: list[i].y, lb: '북 치기', text: `${NAMES[i]} 치기 · ${W.prog}/4` };
        if (i === 3) return W.pulled ? null : { i: 3, x: W.lever.x, y: W.lever.y, lb: '당기기', text: '지렛대 · 「절대 당기지 마시오」' };
        return { i: 4, x: W.sign.x, y: W.sign.y, lb: '살피기', text: '벽 낙서 살피기' };
      },
      labels(W) { return [...W.dev.map((d, i) => [d.x, d.y, 1.4 + SIZES[i], `${NAMES[i]} · ${W.prog}/4`]), W.pulled ? null : [W.lever.x, W.lever.y, 1.8, '「절대 당기지 마시오」'], [W.sign.x, W.sign.y, 2.2, '벽 낙서']]; },
      act(W, i, X) {
        if (i === 4) { X.line(`동그라미가 ${W.seq.map(s => ['작고', '보통이고', '크고'][s]).join(', ')}… 북을 이 차례로?`, 3.2); return; }
        if (i === 3) {
          if (W.pulled) return;
          W.pulled = 1; sound('latch', .9); sound('gob_laugh', 1);
          X.line('…당기지 말라고 써 놨다는 건, 당겨 보라는 거지? …역시.', 3);
          X.fail(3, 'smoke'); return;
        }
        if (W.seen) return X.solve();
        const d = W.dev[i]; W.hit[i] = G.time;
        sound('war_drum', .6 + i * .2); dustRing(d.x, d.y, 5, SIZES[i] * .9, [120, 100, 70]); G.shake = Math.max(G.shake, .05 + i * .04);
        if (W.seq[W.prog] === i) {
          W.prog++; sound('gold_shake', .5 + W.prog * .1); W.mound = 1 + W.prog * .04;
          glint(W.x, W.y, 1.6, [255, 240, 180], true);
          if (W.prog >= 4) X.solve(); else X.line(['둥. 금화 더미가 짤랑거린다.', '둥. 더미 속에서 뭔가 뒤척였다.', '둥… 한 번만 더.'][W.prog - 1], 2);
        } else {
          sound('fail', .5); W.prog = 0; W.mound = 1;
          X.line('틀렸다! 더미에서 고블린들이 튀어나온다!', 2.4);
          X.fail(2, 'smoke');
        }
      },
      sync: W => ({ p: W.prog, l: W.pulled }),
      apply(W, s) { if ((s.p | 0) > W.prog) sound('war_drum', .7); W.prog = s.p | 0; W.pulled = s.l | 0; },
      idle(W, dt, p) {
        block(p, W.x, W.y, 2.3); W.dev.forEach((d, i) => block(p, d.x, d.y, SIZES[i] + .3)); block(p, W.lever.x, W.lever.y, .45); block(p, W.sign.x, W.sign.y, .45);
        if (!STILL && (W.gl = (W.gl || 0) - dt) <= 0) { W.gl = .5 + Math.random() * .8; const a = Math.random() * 6.283, r = Math.random() * 1.8; glint(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, .3 + (1.8 - r) * .6, [255, 240, 190], false); }
      },
      // 장면: 마지막 북 → 더미가 들썩 → 왕관이 솟아오름 → 금화가 터지며 왕이 튀어나옴
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tShake = .3 * S, tCrown = 1.5 * S, tPop = 2.5 * S, RISE = .7, tEnd = tPop + RISE + (X.short ? .9 : 1.6);
        // 카메라: 들썩이는 금화 더미에 천천히 다가감 → 솟는 왕관을 올려다봄 → 터지면 확 물러났다가 왕에게
        X.shot([[0, ...mid(W, p, .3), 1.4, .05], [tShake, ...mid(W, p, .14), 1.2, .03], [tCrown, ...mid(W, p, .1), 1.4 + (W.crown || 0) * 2.4, .1], [tPop, ...mid(W, p, .4), 2.4, .2], [tPop + .35, ...mid(W, p, .22), 2.2, .07]]);
        once('n', 0, () => X.say('마지막 북소리가 굴을 울리자, 금화 더미가 들썩였다.', 1.6));
        if (T >= tShake && T < tPop) { const u = clamp01((T - tShake) / (tPop - tShake)); W.quake = .03 + u * .1; X.rumble(.05 + u * .2);
          if (Math.random() < dt * (6 + u * 20)) { const a = Math.random() * 6.283, r = Math.random() * 1.8; (G.bits = G.bits || []).push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z: .4 + (1.8 - r) * .6, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, vz: 2 + Math.random() * 2, t: 0, life: .8, big: false, c: GOLD[Math.floor(Math.random() * 4)] }); }
          if (Math.floor((T - dt) * 3) !== Math.floor(T * 3)) sound('gold_shake', .5 + u * .4); }
        if (T >= tCrown && T < tPop) W.crown = EASE.outQuad(clamp01((T - tCrown) / (tPop - tCrown)));
        once('cr', tCrown, () => { if (!X.short) X.say('…왕관?', 1, heroName()); });
        once('pop', tPop, () => {
          W.quake = 0; W.mound = .45; W.crown = 0;
          sound('gob_coins', 1); sound('king_dive', .9); bossImpact(W.x, W.y, 1, { rocks: false, cracks: false }); X.hit(W.x, W.y, 1.5, 1.1);
          for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 4; (G.bits = G.bits || []).push({ x: W.x, y: W.y, z: 1.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 5, t: 0, life: 1.1, big: Math.random() < .4, c: GOLD[k % 4] }); }
          pfx('star-fall', W.x, W.y, { r: 1.8, palette: ELEM_PAL.light, life: .8 });
          if (e && host) { e.bwZ = W.z0 * .6; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        });
        if (T >= tPop && e && host) { const u = clamp01((T - tPop) / RISE); e.bwZ = W.z0 * .6 * (1 - outBack(u)); if (u >= 1) e.bwZ = 0; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        once('line', tPop + .45, () => X.boss(X.short ? '또 너냐! 이번엔 동전 한 닢도 안 줘!' : '내 금화 세던 중이었는데! 다시 처음부터잖아!', 1.9));
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, q = W.quake || 0, jx = q ? (Math.random() - .5) * q : 0, jy = q ? (Math.random() - .5) * q : 0, m = W.mound;
        // 금화 더미: 바닥에 흩어진 금화 판 + 덩이를 쌓은 봉우리 + 겉에 금화 알갱이, 상자·잔 (터진 뒤엔 낮게 흩어짐)
        const R = rngOf(77), hi = m > .6, HR = hi ? 2.1 : 2.6, HH = hi ? 1.45 * m : .35;
        const G0 = rgb(...GOLD[1]), G1 = rgb(...GOLD[0]), G2 = rgb(...GOLD[2]), G3 = rgb(...GOLD[3]);
        disk(W.x, W.y, .03, HR + .6, (ix, iy, k) => { const bay = bayerAt(ix, iy), h = hash(ix >> 1, iy >> 1); if (k > .8 && bay > (1 - k) * 5) return null; return h > .93 ? G3 : h > .6 ? G1 : h > .25 ? G0 : G2; });
        for (let k = 0; k < (hi ? 34 : 14); k++) { const a = R() * 6.283, r = Math.sqrt(R()) * HR * .85, h = Math.max(0, 1 - r / HR) * HH; sphere(W.x + Math.cos(a) * r + jx, W.y + Math.sin(a) * r + jy, h * .8, .32 + R() * .3 * (hi ? 1 : .5), GOLD[k % 3], 'gloss'); }
        for (let k = 0; k < (hi ? 60 : 30); k++) { const a = R() * 6.283, r = Math.sqrt(R()) * HR, h = Math.max(0, 1 - r / HR) * HH; sphere(W.x + Math.cos(a) * r + jx, W.y + Math.sin(a) * r + jy, h + .1, .1 + R() * .07, GOLD[k % 4], 'gloss'); }
        if (hi) { const [x, y] = L2W(W, -1.3, .5); obb([x, y, .35], [AX[0] * .4, AX[1] * .4, 0], [FW[0] * .28, FW[1] * .28, 0], [0, 0, .28], WOOD, 'wood'); obb([x, y, .65], [AX[0] * .42, AX[1] * .42, 0], [FW[0] * .3, FW[1] * .3, 0], [0, 0, .04], IRON, 'gloss'); for (let k = 0; k < 5; k++) sphere(x + AX[0] * (k - 2) * .14, y + AX[1] * (k - 2) * .14, .74, .09, GOLD[k % 4], 'gloss'); }
        if (hi) { const [x, y] = L2W(W, 1.1, -.6); capsule([x, y, .7], [x, y, 1.05], .08, .14, () => GOLD[3], 'gloss'); sphere(x, y, .6, .1, GOLD[2], 'gloss'); }
        // 왕관 끝: 더미 꼭대기에 삐죽 (장면에선 솟아올라요)
        if (hi) { const cz = HH * .95 + W.crown * 1.1; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; capsule([W.x + Math.cos(a) * .2 + jx, W.y + Math.sin(a) * .2 + jy, cz], [W.x + Math.cos(a) * .22, W.y + Math.sin(a) * .22, cz + .3], .055, .025, () => GOLD[0], 'gloss'); } sphere(W.x + FW[0] * .2, W.y + FW[1] * .2, cz + .1, .07, [220, 40, 50], 'glow'); }
        castShadow(W.x, W.y, 0, 2.4, .6, .4);
        // 북: 나무 몸통·쇠 띠·가죽 북면, 맞으면 북면이 출렁
        W.dev.forEach((d, i) => {
          const s = SIZES[i], h = s * 1.5, bump = Math.max(0, 1 - (G.time - (W.hit[i] || -9)) / .3);
          cyl(d.x, d.y, s, 0, h + s, (ix, iy, a, z) => { const band = Math.abs(z - .12) < .045 || Math.abs(z - .88) < .045, l = .62 - a * .32 + (bayerAt(ix, iy) - .5) * .18 + (hash(ix, iy >> 2) - .5) * .1; return band ? (l > .6 ? IRON_L : IRON_D) : l > .78 ? WD[3] : l > .58 ? WD[2] : l > .38 ? WD[1] : WD[0]; });
          { const top = h + s - .02, H0 = rgb(...HIDE), H1 = rgb(196, 170, 126), H2 = rgb(236, 216, 176); disk(d.x, d.y, top, s * .98, (ix, iy, k) => k > .86 ? H1 : (bump > .3 && k < .5 ? H2 : (k < .35 && bayerAt(ix, iy) < .3 ? H2 : H0)), .01); }
          for (let k = 0; k < 3; k++) { const a = k * 2.1, x = d.x + Math.cos(a) * s * .9, y = d.y + Math.sin(a) * s * .9; capsule([x, y, s * .4], [x, y, .02], .05, .06, () => WOOD_D, 'wood'); }
          const [px, py] = [d.x + FW[0] * s * .98, d.y + FW[1] * s * .98]; for (let k = 0; k <= i; k++) sphere(px + AX[0] * (k - i / 2) * .16, py + AX[1] * (k - i / 2) * .16, h * .82, .06, PAINT, 'solid');   // 몸통에 칠한 점 (크기 표시)
        });
        // 벽 낙서 판: 막대에 박은 나무판, 붉은 동그라미 넷 (크기 = 북)
        { const s = W.sign; capsule([s.x, s.y, 0], [s.x, s.y, 1.4], .07, .06, () => WOOD_D, 'wood');
          obb([s.x, s.y, 1.55], [AX[0] * .8, AX[1] * .8, 0], [FW[0] * .05, FW[1] * .05, 0], [0, 0, .38], WOOD, 'wood');
          W.seq.forEach((k, j) => { const r = [.07, .11, .16][k], x = s.x + AX[0] * (-.55 + j * .37) + FW[0] * .08, y = s.y + AX[1] * (-.55 + j * .37) + FW[1] * .08; sphere(x, y, 1.55, r, PAINT, 'solid'); if (j < 3) zLine(P3(x + AX[0] * (r + .03), y + AX[1] * (r + .03), 1.55), P3(x + AX[0] * .3, y + AX[1] * .3, 1.55), rgb(...PAINT), 1, .1); }); }
        // 지렛대: 돌 받침·쇠 막대 (당기면 반대로 넘어감)
        { const l = W.lever, ang = W.pulled ? -.7 : .7, top = [l.x + AX[0] * Math.sin(ang) * .9, l.y + AX[1] * Math.sin(ang) * .9, .45 + Math.cos(ang) * .9];
          obb([l.x, l.y, .2], [AX[0] * .32, AX[1] * .32, 0], [FW[0] * .24, FW[1] * .24, 0], [0, 0, .2], [96, 92, 88], 'rock');
          capsule([l.x, l.y, .45], top, .05, .045, () => IRON, 'gloss'); sphere(...top, .1, [200, 40, 30], 'gloss');
          obb([l.x + FW[0] * .3, l.y + FW[1] * .3, .25], [AX[0] * .26, AX[1] * .26, 0], [FW[0] * .02, FW[1] * .02, 0], [0, 0, .12], [220, 200, 150], 'cloth'); }
      },
    };
  }

  // ════════════ 5. 빈 왕좌의 방 · 빈 왕좌의 성주: 기사 석상 넷을 모두 왕좌 쪽으로 (하나를 돌리면 옆 석상도 같이 돌아요) ════════════
  {
    const ST_C = [150, 148, 140], ST_D = [112, 110, 106], ST_L = [184, 182, 172], GOLD = [222, 182, 82], STEEL = [92, 94, 108], STEEL_L = [140, 142, 156], RED = [128, 28, 36];
    const STEP = Math.PI / 2;
    const throneAt = W => L2W(W, 0, -2.4);
    // 석상이 지금 보는 쪽: 왕좌 쪽(k 0)에서 k칸 × 90도 (돌아가는 동안은 사이각)
    const faceOf = (W, i) => { const d = W.dev[i], [tx, ty] = throneAt(W); return Math.atan2(ty - d.y, tx - d.x) + W.yawV[i] * STEP; };
    function knight(x, y, yaw, kneel, eye) {   // 돌 기사 석상: 받침 위에 칼을 짚고 선 갑옷
      const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, P = (f, s, z) => [x + fx * f + sx * s, y + fy * f + sy * s, z];
      obb([x, y, .22], [AX[0] * .62, AX[1] * .62, 0], [FW[0] * .62, FW[1] * .62, 0], [0, 0, .22], ST_D, 'rock');
      obb([x, y, .47], [AX[0] * .5, AX[1] * .5, 0], [FW[0] * .5, FW[1] * .5, 0], [0, 0, .04], ST_L, 'rock');
      const k = kneel * .38, b = .55;
      for (const sd of [-1, 1]) { capsule(P(-.02 + (sd > 0 ? kneel * .25 : 0), sd * .17, b + .05), P(0, sd * .16, b + .72 - k), .12, .14, () => ST_C, 'rock'); }
      const hip = P(kneel * .08, 0, b + .82 - k), chest = P(kneel * .18, 0, b + 1.28 - k), head = P(kneel * .26, 0, b + 1.72 - k);
      sphere(...hip, .26, ST_D, 'rock'); sphere(...chest, .34, ST_C, 'rock'); sphere(...P(kneel * .18 + .06, 0, b + 1.3 - k), .26, ST_L, 'rock');
      for (const sd of [-1, 1]) { sphere(...P(kneel * .16, sd * .36, b + 1.48 - k), .17, ST_L, 'rock'); capsule(P(kneel * .16, sd * .36, b + 1.45 - k), P(.3 + kneel * .1, sd * .12, b + 1.0 - k), .09, .08, () => ST_C, 'rock'); }
      sphere(...head, .22, ST_C, 'rock'); capsule(P(kneel * .24 - .08, 0, b + 1.92 - k), P(kneel * .24 - .3, 0, b + 2.02 - k), .06, .03, () => ST_D, 'rock');   // 투구·깃
      capsule(P(.36 + kneel * .1, 0, b + 1.02 - k), P(.42, 0, b + .08), .045, .03, () => ST_L, 'rock');   // 짚은 칼
      capsule(P(.36 + kneel * .1, -.16, b + 1.0 - k), P(.36 + kneel * .1, .16, b + 1.0 - k), .04, .04, () => ST_D, 'rock');
      const e = P(kneel * .26 + .18, 0, b + 1.75 - k); sphere(e[0] + sx * .07, e[1] + sy * .07, e[2], .04, eye ? [255, 226, 130] : [60, 58, 56], eye ? 'glow' : 'solid'); sphere(e[0] - sx * .07, e[1] - sy * .07, e[2], .04, eye ? [255, 226, 130] : [60, 58, 56], eye ? 'glow' : 'solid');
      castShadow(x, y, 1, .7, .6, .3);
    }
    function throne(W) {
      const [x, y] = throneAt(W), D = [78, 72, 84], D2 = [104, 98, 110];
      obb([x, y, .3], [AX[0] * .95, AX[1] * .95, 0], [FW[0] * .8, FW[1] * .8, 0], [0, 0, .3], D, 'rock');   // 단
      obb([x, y, .82], [AX[0] * .7, AX[1] * .7, 0], [FW[0] * .55, FW[1] * .55, 0], [0, 0, .22], D2, 'rock');   // 앉는 판
      obb([x, y, .98], [AX[0] * .56, AX[1] * .56, 0], [FW[0] * .44, FW[1] * .44, 0], [0, 0, .06], RED, 'cloth');   // 붉은 방석
      obb([x - FW[0] * .5, y - FW[1] * .5, 1.85], [AX[0] * .7, AX[1] * .7, 0], [FW[0] * .14, FW[1] * .14, 0], [0, 0, 1.1], D2, 'rock');   // 등받이
      obb([x - FW[0] * .4, y - FW[1] * .4, 1.75], [AX[0] * .46, AX[1] * .46, 0], [FW[0] * .06, FW[1] * .06, 0], [0, 0, .82], RED, 'cloth');
      for (const sd of [-1, 1]) { obb([x + AX[0] * sd * .76, y + AX[1] * sd * .76, 1.2], [AX[0] * .12, AX[1] * .12, 0], [FW[0] * .5, FW[1] * .5, 0], [0, 0, .12], D, 'rock'); sphere(x + AX[0] * sd * .76 + FW[0] * .45, y + AX[1] * sd * .76 + FW[1] * .45, 1.36, .13, GOLD, 'gloss'); sphere(x - FW[0] * .5 + AX[0] * sd * .62, y - FW[1] * .5 + AX[1] * sd * .62, 3.05, .14, GOLD, 'gloss'); }
      sphere(x - FW[0] * .5, y - FW[1] * .5, 3.12, .2, GOLD, 'gloss');
      castShadow(x, y, 1.2, 1.2, .8, .3);
    }
    const PIECES = [[0, 0, 3.6, .3, 'helm'], [0, .06, 2.7, .42, 'chest'], [-.55, 0, 3.0, .26, 'pl'], [.55, 0, 3.0, .26, 'pl'], [-.6, .2, 2.2, .18, 'hand'], [.6, .2, 2.2, .18, 'hand'], [-.25, .05, 1.0, .22, 'leg'], [.25, .05, 1.0, .22, 'leg']];
    CFG.lord = {
      who: '빈 왕좌의 방', hide: 'gone',
      lines: { enter: ['석상들이 다 문 쪽을 본다. 왕을 기다리는 게 아니라… 나가지 못하게 지키는 거야.', 3.6], near: ['돌리면 옆 석상도 같이 돈다… 넷 다 왕좌를 보게 해야 해.', 3.4] },
      init(W) {
        const R = rngOf(W.x * 41 + W.y * 67); W.dev = ring(W, 4, 6.6, .7); W.k = [0, 0, 0, 0];
        for (let n = 0, last = -1; n < 3; n++) { let i = Math.floor(R() * 4); if (i === last) i = (i + 1) % 4; last = i; W.k[i] = (W.k[i] + 3) % 4; W.k[(i + 1) % 4] = (W.k[(i + 1) % 4] + 3) % 4; }
        if (W.k.every(v => !v)) { W.k[0] = 1; W.k[1] = 1; }
        W.k0 = W.k.slice(); W.yawV = W.k.slice(); W.kneel = 0; W.asm = 0;
      },
      reset(W) { W.k = W.k0.slice(); W.yawV = W.k.slice(); W.kneel = 0; W.asm = 0; },
      near(W, p) { const i = near1(W, p, W.dev, 1.8); if (i == null) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '돌리기', text: `석상 돌리기 · ${W.k.filter(v => !v).length}/4` }; },
      labels(W) { return W.dev.map((d, i) => [d.x, d.y, 4, W.k[i] ? '기사 석상' : '기사 석상 · 왕좌를 봄']); },
      act(W, i, X) {
        if (W.seen) return X.solve();
        W.k[i] = (W.k[i] + 1) % 4; W.k[(i + 1) % 4] = (W.k[(i + 1) % 4] + 1) % 4;
        sound('grind', .7); grit(W.dev[i].x, W.dev[i].y, 3, ST_C, .6); grit(W.dev[(i + 1) % 4].x, W.dev[(i + 1) % 4].y, 3, ST_C, .6);
        const n = W.k.filter(v => !v).length;
        if (n === 4) X.solve();
        else if (!W.saidK) { W.saidK = 1; X.line('옆 석상까지 같이 돌았다… 차례를 잘 짜야겠어.', 2.6); }
        else if (n === 3 && !W.said3) { W.said3 = 1; X.line('셋이 왕좌를 본다. 하나만 더.', 2); }
      },
      sync: W => ({ k: W.k.join('') }),
      apply(W, s) { const k = (s.k || '').split('').map(Number); if (k.length === 4) { if (k.join('') !== W.k.join('')) sound('grind', .5); W.k = k; } },
      idle(W, dt, p) {
        W.dev.forEach((d, i) => { block(p, d.x, d.y, 1); let dv = W.k[i] - W.yawV[i]; if (dv > 2) dv -= 4; if (dv < -2) dv += 4; W.yawV[i] += Math.sign(dv) * Math.min(Math.abs(dv), dt * 2.5); if (W.yawV[i] < -.5) W.yawV[i] += 4; if (W.yawV[i] > 3.5) W.yawV[i] -= 4; });
        const [tx, ty] = throneAt(W); block(p, tx, ty, 1.1);
      },
      // 장면: 넷이 왕좌를 보면 → 석상이 무릎을 꿇음 → 눈빛이 왕좌로 → 빈 왕좌 앞에 갑옷 조각이 하나씩 모여 → 빛기둥 → 성주
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tKneel = .3 * S, tBeam = 1.2 * S, tAsm = 1.8 * S, ASM = X.short ? .9 : 1.8, tFlash = tAsm + ASM + .2, tEnd = tFlash + (X.short ? 1.2 : 1.9);
        // 카메라: 무릎 꿇는 석상 하나에 바짝 → 빛줄기가 이어질 때 넓게 → 갑옷이 모이는 빈 왕좌로 천천히 다가감 → 번쩍이면 성주를 올려다봄
        const d0 = W.dev[0];
        X.shot([[0, ...mid(W, p, .25), 1.8], [tKneel, d0.x + (W.x - d0.x) * .2, d0.y + (W.y - d0.y) * .2, 1.6, .07], [tBeam, ...mid(W, p, .4), 2.6, .05], [tAsm, ...mid(W, p, .08), 2.2, .03], [tFlash, ...mid(W, p, .18), 3.2, .2]]);
        W.k = [0, 0, 0, 0]; W.dev.forEach((d, i) => { W.yawV[i] += -W.yawV[i] * Math.min(1, dt * 6); });
        once('n', 0, () => X.say('석상들이 왕좌를 향해 무릎을 꿇는다.', 1.4));
        if (T >= tKneel) W.kneel = EASE.outCubic(clamp01((T - tKneel) / .5));
        once('kn', tKneel + .35, () => { sound('metal_thud', .8); sound('rubble', .5); G.shake = Math.max(G.shake, .25); fsQuake('v', 5, .5, 11); buzz(120, .6); W.dev.forEach(d => dustRing(d.x, d.y, 6, .6, [150, 146, 136])); });
        once('beam', tBeam, () => { sound('holy_bell', .7); W.beam = T; });
        once('asm0', tAsm, () => { if (!X.short) X.say('빈 왕좌에 갑옷이 하나씩 모여든다.', 1.6); sound('chain_rattle', .7); });
        if (T >= tAsm && T < tFlash) { W.asm = clamp01((T - tAsm) / ASM); const n = Math.floor(W.asm * PIECES.length); if (n !== W._an) { W._an = n; sound('metal_step', .6); fsQuake('v', 2, .2, 14); } X.rumble(.04 + W.asm * .12); }
        once('flash', tFlash, () => {
          W.asm = 0; W.done = 1; G.flash = Math.max(G.flash || 0, .35); sound('holy_descend', .9); sound('boss_in', .6); X.hit(W.x, W.y, 3, 1.3);
          pfx('holy-pillar', W.x, W.y, { r: 2.2, palette: ELEM_PAL.light, life: 1 }); pfx('halo', W.x, W.y, { z: 3.4, r: 1.3, palette: ELEM_PAL.light, life: 1 });
          if (e && host) { e.bwHide = false; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        });
        once('line', tFlash + .35, () => X.boss(X.short ? '또 맹세를 어기러 왔느냐.' : '맹세는 아직 끝나지 않았다. 무릎 꿇어라.', 1.9));
        if (T >= tEnd) { W.kneel = 0; W.beam = 0; return true; }
      },
      draw(W) {
        throne(W);
        const t = G.time, [tx, ty] = throneAt(W);
        W.dev.forEach((d, i) => {
          MOBSCALE = { x: d.x, y: d.y, k: 1.4 }; try { knight(d.x, d.y, faceOf(W, i), W.kneel || 0, !W.k[i]); } finally { MOBSCALE = null; }   // 사람보다 큰 석상
          if (W.beam && W.ph === 'pull') { const a = P3(d.x, d.y, 2.2), b = P3(W.x, W.y, 2.2); if (Math.floor(t * 20 + i) % 3) zLine(a, b, rgb(255, 226, 140), 1, .05); }
        });
        if (W.ph === 'pull' && W.asm > 0) PIECES.forEach(([s, f, z, r, kind], j) => {   // 갑옷 조각: 바닥 그림자에서 솟아 제자리로
          const u = clamp01(W.asm * PIECES.length * .55 - j * .45); if (u <= 0) return;
          const a = j * 2.4 + 1, sx = W.x + Math.cos(a) * 4.5, sy = W.y + Math.sin(a) * 4.5, [ex, ey] = L2W(W, s * .9, f), e2 = EASE.inOutQuad(u);
          const x = sx + (ex - sx) * e2, y = sy + (ey - sy) * e2, zz = z * e2 + Math.sin(u * Math.PI) * 1.4;
          sphere(x, y, zz, r, kind === 'helm' || kind === 'pl' ? STEEL_L : STEEL, 'plate'); if (kind !== 'leg') sphere(x, y, zz + r * .7, r * .3, GOLD, 'gloss');
          if (u < 1 && Math.random() < .3) G.sparks.push({ x, y, z: zz, vx: 0, vy: 0, vz: .3, t: 0, life: .4, color: [70, 40, 90], small: true, float: true });
        });
      },
    };
  }

  // ════════════ 6. 첨탑 꼭대기 · 번개빛 수호자: 룬 기둥 넷의 팔을 돌려 번개를 기둥에서 기둥으로, 마지막엔 수호자에게 ════════════
  {
    const PIL = [170, 174, 190], PIL_D = [128, 132, 150], PIL_L = [206, 210, 222], BRZ = [176, 132, 70], RUNE_C = [140, 210, 255], GOLDV = [255, 220, 120];
    const TOPZ = 2.9, CYC = 3.8, HOP = .2;
    // 기둥 i의 팔이 가리키는 곳: 0 수호자, 1 시계 방향 이웃, 2 바깥, 3 반대 이웃
    const armDir = (W, i, v) => { const d = W.dev[i], toC = Math.atan2(W.y - d.y, W.x - d.x), nb = j => Math.atan2(W.dev[j].y - d.y, W.dev[j].x - d.x), n = W.dev.length;
      const A = [toC, nb((i + 1) % n), toC + Math.PI, nb((i + n - 1) % n)], k = Math.floor(v) % 4, u = v - Math.floor(v); let a0 = A[k], a1 = A[(k + 1) % 4]; let da = a1 - a0; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; return a0 + da * u; };
    function path(W) {   // 번개 길: 0번 기둥에서 팔을 따라
      const n = W.dev.length, seen = [0], P = [0];
      let cur = 0;
      for (let g = 0; g < 8; g++) {
        const s = W.k[cur];
        if (s === 0) { P.push('c'); return { P, ok: seen.length === n }; }
        if (s === 2) { P.push('o'); return { P, ok: false }; }
        const nx = s === 1 ? (cur + 1) % n : (cur + n - 1) % n;
        if (seen.includes(nx)) { P.push(nx); return { P, ok: false, loop: true }; }
        seen.push(nx); P.push(nx); cur = nx;
      }
      return { P, ok: false };
    }
    const ptOf = (W, q, from) => q === 'c' ? [W.x, W.y, 2.4] : q === 'o' ? (() => { const d = W.dev[from], a = armDir(W, from, W.k[from]); return [d.x + Math.cos(a) * 2.6, d.y + Math.sin(a) * 2.6, 0]; })() : [W.dev[q].x, W.dev[q].y, TOPZ + .25];
    function bolt(a, b, w, seed) {   // 지그재그 번개 한 줄
      const R = rngOf(seed), n = 7; let q0 = P3(...a);
      for (let k = 1; k <= n; k++) { const u = k / n, j = k < n ? .35 : 0, q = P3(a[0] + (b[0] - a[0]) * u + (R() - .5) * j, a[1] + (b[1] - a[1]) * u + (R() - .5) * j, a[2] + (b[2] - a[2]) * u + (R() - .5) * j); zLine(q0, q, rgb(150, 190, 255), w + 1, .05); zLine(q0, q, rgb(250, 252, 255), 1, .06); q0 = q; }
    }
    CFG.stormward = {
      who: '첨탑 꼭대기', hide: 'stone',
      lines: { enter: ['하늘이 우는 소리… 번개가 한 기둥에만 떨어진다.', 3.2], near: ['번개가 길을 찾고 있어. 기둥을 모두 거쳐 수호자에게 닿게 길을 놓아 주자.', 3.6] },
      init(W) { const R = rngOf(W.x * 29 + W.y * 113); W.dev = ring(W, 4, 6.4, .7); W.k = [0, 1, 2, 3].map(() => Math.floor(R() * 4)); if (path(W).ok) W.k[0] = 2; W.k0 = W.k.slice(); W.kv = W.k.slice(); W.bolt = null; W.next = 1.5; },
      reset(W) { W.k = W.k0.slice(); W.kv = W.k.slice(); W.bolt = null; W.next = 1.5; },
      near(W, p) { const i = near1(W, p, W.dev, 1.8); if (i == null) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '돌리기', text: i === 0 ? '피뢰 기둥 · 팔 돌리기' : '룬 기둥 · 팔 돌리기' }; },
      labels(W) { return W.dev.map((d, i) => [d.x, d.y, TOPZ + (i ? 1 : 1.8), i ? '룬 기둥' : '피뢰 기둥']); },
      act(W, i, X) { if (W.seen) return X.solve(); W.k[i] = (W.k[i] + 1) % 4; sound('grind', .6); sound('zap_crack', .25); },
      sync: W => ({ k: W.k.join('') }),
      apply(W, s) { const k = (s.k || '').split('').map(Number); if (k.length === 4) { if (k.join('') !== W.k.join('')) sound('grind', .4); W.k = k; } },
      idle(W, dt, p, X) {
        W.dev.forEach((d, i) => { block(p, d.x, d.y, .65); let dv = W.k[i] - W.kv[i]; if (dv < 0) dv += 4; W.kv[i] = dv < .02 ? W.k[i] : W.kv[i] + Math.min(dv, dt * 3); if (W.kv[i] >= 4) W.kv[i] -= 4; });
        if (!X.inRoom) return;
        if ((W.next -= dt) <= 0) {   // 하늘에서 피뢰 기둥으로 → 팔을 따라 기둥에서 기둥으로
          W.next = CYC; const pt = path(W); W.bolt = { ...pt, t0: G.time, seed: Math.floor(G.time * 100) };
          const d0 = W.dev[0]; pfx('lightning-strike', d0.x, d0.y, { r: .9, palette: ['#1a2a55', '#2a4a9a', '#4a7ad8', '#8ab8ff', '#cfe4ff', '#fff', '#fff'] }); sound('thunder_crack', .55); G.flash = Math.max(G.flash || 0, .08);
          pt.P.slice(1).forEach((q, j) => later((j + 1) * HOP, () => {
            if (!W || W.ph !== 'idle') return;
            const from = pt.P[j], at = ptOf(W, q, from);
            sound('zap_crack', .4);
            if (q === 'o') { pfx('zap-hit', at[0], at[1], { r: .7 }); if (j === 0 && !W.saidO) { W.saidO = 1; X.line('밖으로 새 버렸다. 팔을 이웃 기둥 쪽으로…', 2.4); } }
            else if (q === 'c' && !pt.ok) { pfx('zap-hit', W.x, W.y, { z: 2, r: .8 }); if (!W.saidC) { W.saidC = 1; X.line('닿았지만 힘이 모자라… 기둥을 모두 거쳐야 해.', 2.6); } }
            else if (q === 'c' && pt.ok && X.host) X.solve();
          }));
        }
      },
      // 장면: 넷을 다 거친 번개가 수호자에게 → 하늘이 하얘지고 → 돌빛이 금빛 핏줄로 걷히며 깨어남
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tHit = .1, tVein = .9 * S, VEIN = X.short ? 1 : 1.8, tEnd = tVein + VEIN + (X.short ? 1 : 1.6);
        // 카메라: 번개가 내리꽂히면 확 다가갔다가 → 금빛 핏줄이 도는 동안 수호자를 천천히 올려다봄 → 깨어나면 물러남
        X.shot([[0, ...mid(W, p, .1), 2.4, .25], [tHit + .5, ...mid(W, p, .2), 2, .05], [tVein, ...mid(W, p, .12), 2.4 + clamp01((T - tVein) / VEIN) * 1.4, .04], [tVein + VEIN, ...mid(W, p, .3), 3, .08]]);
        if (T >= tVein && T < tVein + VEIN) X.rumble(.04 + clamp01((T - tVein) / VEIN) * .2);
        once('hit', tHit, () => { X.hit(W.x, W.y, 2.5, 1.4);
          W.bolt = { P: [0, 1, 2, 3, 'c'], ok: true, t0: G.time - 1, seed: 7, hold: true };
          if (W.seen) W.bolt.P = [0, 'c'];
          sound('thunder', 1); sound('thunder_crack', .9); G.flash = Math.max(G.flash || 0, .5); fsQuake('v', 4, .6, 14);
          pfx('lightning-strike', W.x, W.y, { r: 1.6, palette: ['#1a2a55', '#2a4a9a', '#4a7ad8', '#8ab8ff', '#cfe4ff', '#fff', '#fff'] }); pfx('electrified', W.x, W.y, { z: 1.5, r: 1.4, life: VEIN + 1 });
          X.say('번개가 받침에 닿자, 돌 몸에 금빛 핏줄이 돈다.', 1.8);
        });
        if (T >= tVein && e && host) { e.bwStone = 1 - clamp01((T - tVein) / VEIN); }
        once('v', tVein, () => { sound('charge', .7); sound('sk_charge', .7); pfx('charge-up', W.x, W.y, { z: 1.4, r: 1.4, palette: ELEM_PAL.light, life: VEIN }); });
        once('line', tVein + VEIN * .75, () => X.boss(X.short ? '다시 하늘의 문을 두드리는가.' : '하늘의 문을 연 자, 하늘의 무게를 지어라.', 1.9));
        once('up', tVein + VEIN, () => { bossImpact(W.x, W.y, 1, { rocks: false }); X.hit(W.x, W.y, 2.5, 1); pfx('thunderclap', W.x, W.y, { r: 1.8 }); W.bolt = null; });
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, B = W.bolt, lit = new Set();
        if (B) { const el = t - B.t0; B.P.forEach((q, j) => { if (j === 0 || el >= j * HOP) { if (typeof q === 'number') lit.add(q); } }); if (el > B.P.length * HOP + .6 && !B.hold) W.bolt = null; }
        W.dev.forEach((d, i) => {
          const on = lit.has(i), a = armDir(W, i, W.kv[i]);
          obb([d.x, d.y, .16], [AX[0] * .55, AX[1] * .55, 0], [FW[0] * .55, FW[1] * .55, 0], [0, 0, .16], PIL_D, 'rock');
          obb([d.x, d.y, 1.5], [AX[0] * .3, AX[1] * .3, 0], [FW[0] * .3, FW[1] * .3, 0], [0, 0, 1.2], PIL, 'rock');
          obb([d.x, d.y, TOPZ - .1], [AX[0] * .4, AX[1] * .4, 0], [FW[0] * .4, FW[1] * .4, 0], [0, 0, .12], PIL_L, 'rock');
          for (let k = 0; k < 4; k++) sphere(d.x + FW[0] * .31, d.y + FW[1] * .31, .8 + k * .45, .07, on ? GOLDV : RUNE_C, on ? 'glow' : (Math.sin(t * 2 + k + i) > .3 ? 'glow' : 'solid'));   // 앞면 룬
          sphere(d.x, d.y, TOPZ + .1, .2, BRZ, 'gloss');
          capsule([d.x, d.y, TOPZ + .12], [d.x + Math.cos(a) * .95, d.y + Math.sin(a) * .95, TOPZ + .22], .07, .05, () => BRZ, 'gloss');   // 팔
          sphere(d.x + Math.cos(a) * 1, d.y + Math.sin(a) * 1, TOPZ + .24, .1, on ? GOLDV : [210, 170, 100], on ? 'glow' : 'gloss');
          if (i === 0) { capsule([d.x, d.y, TOPZ + .2], [d.x, d.y, TOPZ + 1.4], .06, .02, () => [196, 120, 70], 'gloss'); }   // 피뢰침
          castShadow(d.x, d.y, 1.5, .5, .6, .3);
        });
        if (B) {   // 번개: 하늘 → 피뢰 기둥 → 길을 따라
          const el = t - B.t0, d0 = W.dev[0];
          if (el < .25 && !B.hold) bolt([d0.x - AX[0] * 2, d0.y - AX[1] * 2, 14], [d0.x, d0.y, TOPZ + 1.4], 2, B.seed + Math.floor(el * 30));
          for (let j = 1; j < B.P.length; j++) {
            const s0 = j * HOP; if (el < s0 || (!B.hold && el > s0 + .45)) continue;
            const a = ptOf(W, B.P[j - 1], B.P[j - 2]), b = ptOf(W, B.P[j], B.P[j - 1]);
            bolt(a, b, B.hold ? 2 : 1, B.seed * 13 + j * 7 + Math.floor(t * 24));
          }
        }
      },
    };
  }

  // ════════════ 7. 붉은등 둥지 · 붉은등 우두머리: 봉화 거울로 햇빛을 모아 큰 알 셋을 한꺼번에 데워요 (늦으면 식어요) ════════════
  {
    const SAND = [196, 150, 96], SAND_D = [160, 116, 70], EGG = [146, 72, 52], EGG_D = [104, 48, 36], HOT = [255, 170, 90], WOOD = [110, 76, 48], BRZ = [190, 146, 80];
    const NEED = .75, UP = 1 / 2.3, DOWN = 1 / 18;   // 셋을 차례로 데우고 첫 알을 한 번 더 데우면 닿는 빠르기
    const eggAt = (W, j) => { const a = -.6 + j * 2.094; return [W.x + Math.cos(a) * 2.5, W.y + Math.sin(a) * 2.5]; };
    const sunFrom = m => [m[0] - AX[0] * 7, m[1] - AX[1] * 7, 12];
    CFG.redback = {
      who: '붉은등 둥지', hide: 'gone',
      lines: { enter: ['모래 둥지에 커다란 알 셋… 아직 따뜻해. 어미가 멀리 있지 않아.', 3.4], near: ['봉화 거울이야. 햇빛을 알에 비추면… 셋을 한꺼번에 데워야 할 것 같아.', 3.6] },
      init(W) { const pos = ring(W, 3, 7, .5); W.mir = pos[1]; W.dev = [W.mir]; W.heat = [0, 0, 0]; W.aim = -1; W.av = -1; W.crack = 0; },
      reset(W) { W.heat = [0, 0, 0]; W.aim = -1; W.crack = 0; },
      near(W, p) { if (Math.hypot(p.x - W.mir.x, p.y - W.mir.y) > 1.9) return null; return { i: 0, x: W.mir.x, y: W.mir.y, lb: '돌리기', text: W.aim < 0 ? '봉화 거울 돌리기' : `봉화 거울 돌리기 · 알 ${W.aim + 1}` }; },
      labels(W) { return [[W.mir.x, W.mir.y, 3.4, '봉화 거울'], ...[0, 1, 2].map(j => { const [x, y] = eggAt(W, j); return [x, y, 2.1, W.heat[j] >= NEED ? '알 · 뜨거움' : `알 · ${Math.round(W.heat[j] * 100)}%`]; })]; },
      act(W, i, X) { if (W.seen) return X.solve(); W.aim = (W.aim + 1) % 3; sound('grind', .5); sound('shimmer', .4); if (!W.said0) { W.said0 = 1; X.line('빛이 모였다. 알이 달아오른다…!', 2); } },
      sync: W => ({ h: W.heat.map(v => Math.round(v * 100)).join(','), a: W.aim }),
      apply(W, s) { const h = String(s.h || '').split(',').map(Number); if (h.length === 3) W.heat = h.map(v => v / 100); if (s.a !== W.aim) { W.aim = s.a; sound('shimmer', .3); } },
      idle(W, dt, p, X) {
        block(p, W.mir.x, W.mir.y, .55); for (let j = 0; j < 3; j++) { const [x, y] = eggAt(W, j); block(p, x, y, .85); }
        block(p, W.x, W.y, 1.2);
        W.av = W.aim < 0 ? -1 : W.av < 0 ? W.aim : W.av + (((W.aim - W.av) % 3 + 4.5) % 3 - 1.5) * Math.min(1, dt * 8);
        if (!X.host) return;
        for (let j = 0; j < 3; j++) { const was = W.heat[j]; W.heat[j] = clamp01(W.heat[j] + (j === W.aim ? UP : -DOWN) * dt);
          if (was < NEED && W.heat[j] >= NEED) { sound('egg_wobble', .6); if (!W.saidH) { W.saidH = 1; X.line('하나가 달아올랐다. 식기 전에 다른 알도!', 2.4); } } }
        if (W.heat.every(v => v >= NEED)) X.solve();
      },
      // 장면: 셋이 다 달아오르면 → 알이 갈라지며 붉은 딱정벌레 떼 → 모래가 꺼지고 → 우두머리가 등껍질을 열며 솟음
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tCrack = .3 * S, tSwarm = 1.1 * S, tShade = 1.9 * S, DIVE = .95, tDive = tShade + (X.short ? .5 : 1.2), tBurst = tDive + DIVE, RISE = X.short ? .6 : .9, tEnd = tBurst + RISE + (X.short ? 1 : 1.5);
        const ez = e && e.bwZ > 0 ? e.bwZ : 0;
        // 카메라: 금 가는 알에 바짝 → 둥지 위를 도는 그림자를 따라감 → 하늘을 올려다봤다가 내리꽂는 어미를 따라 내려옴 → 쿵
        const su = W.shade ? G.time - W.shade : 0, sr = Math.max(0, 7 - su * 3.2), sa = su * 2.6;
        X.shot([[0, ...mid(W, p, .3), 1.6], [tCrack, ...mid(W, p, .15), 1, .06], [tShade, W.x + Math.cos(sa) * sr * .6, W.y + Math.sin(sa) * sr * .6, 1.4, .07], [tDive - .45, ...mid(W, p, .2), 6.5, .08], [tDive, ...mid(W, p, .2), 1.6 + Math.min(6, ez * .65), .14], [tBurst, ...mid(W, p, .25), 2, .1]]);
        if (W.seen) W.heat = [1, 1, 1];
        once('n', 0, () => X.say('알이 아직 따뜻해. 어미가 멀리 있지 않아.', 1.5, heroName()));
        if (T >= tCrack) W.crack = clamp01((T - tCrack) / .6);
        once('cr', tCrack, () => { sound('egg_pop', .8); for (let j = 0; j < 3; j++) { const [x, y] = eggAt(W, j); later(j * .15, () => { grit(x, y, 6, EGG_D, .8); sound('shell', .5); }); } });
        if (T >= tSwarm && T < tBurst + .5 && Math.random() < dt * 40) {   // 붉은 딱정벌레 떼가 알에서 둥지 가운데로
          const j = Math.floor(Math.random() * 3), [x, y] = eggAt(W, j), a = Math.atan2(W.y - y, W.x - x) + (Math.random() - .5);
          G.sparks.push({ x, y, z: .6, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, vz: 1.5, t: 0, life: .6, color: Math.random() < .5 ? [200, 40, 30] : [120, 20, 20], small: false });
        }
        once('sw', tSwarm, () => { sound('insect_hiss', .8); X.say('새끼들이 하늘을 향해 운다…', 1.3); });
        if (W.shade && T < tBurst) X.rumble(.05 + (T - tShade) * .05);   // 날갯바람
        once('sh', tShade, () => { sound('whoosh_m', 1); W.shade = G.time; if (!X.short) X.say('하늘에서 날갯소리가—!', 1.1, heroName()); });   // 큰 그림자가 둥지 위를 한 바퀴
        if (T >= tDive && e && host) { const u = clamp01((T - tDive) / DIVE); if (e.bwHide) { e.bwHide = false; e.bwFly = true; sound('insect_hiss', 1); } e.bwZ = 10 * (1 - EASE.inQuad(u)); e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        once('b', tBurst, () => { W.shade = 0; X.hit(W.x, W.y, 1.5, 1.5);
          bossImpact(W.x, W.y, 1.5, { cracks: false }); sound('boss_lift', 1); sound('rubble', .7);
          pfx('dirt-explosion', W.x, W.y, { z: .3, r: 2.6, palette: ['#3a2414', '#6a4424', '#a06a3a', '#c89660', '#e8c48e', '#fff0d0', '#fff'] });
          for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 3; (G.bits = G.bits || []).push({ x: W.x, y: W.y, z: .5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 4, t: 0, life: 1, big: Math.random() < .4, c: k % 2 ? SAND : SAND_D }); }
        });
        if (T >= tBurst && e && host) { e.bwZ = 0; e.squash = Math.max(0, .35 * (1 - (T - tBurst) / .3)); if (T >= tBurst + RISE) e.bwFly = false; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }   // 내려앉아 눌렸다 펴고, 날개를 접음
        once('line', tDive + DIVE * .3, () => X.boss('키이이이이—!', 1.6));
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, m = W.mir, SA = rgb(...SAND), SD = rgb(...SAND_D);
        disk(W.x, W.y, .03, 4, (ix, iy, k) => k > .82 ? (bayerAt(ix, iy) < (1 - k) * 5 ? SD : null) : (hash(ix >> 1, iy >> 1) > .7 ? SD : SA));   // 모래 둥지
        if (W.shade) {   // 하늘을 도는 어미의 그림자: 둥지 둘레를 돌다 가운데로 좁혀 들고, 내려꽂을 땐 커짐
          const u = G.time - W.shade, r = Math.max(0, 7 - u * 3.2), a = u * 2.6, z = W.e && W.e.bwZ > 0 ? W.e.bwZ : 10, sz = 2 + (1 - Math.min(1, z / 10)) * 1.2, SH = rgb(46, 26, 18);
          disk(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, .05, sz * (1 + .12 * Math.sin(u * 40)), (ix, iy, k) => bayerAt(ix, iy) < .85 - k * .45 ? SH : null, .01);   // 날갯짓에 따라 가장자리가 떨림
        }
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, x = W.x + Math.cos(a) * 3.7, y = W.y + Math.sin(a) * 3.7; sphere(x, y, .1, .28 + (k % 3) * .06, k % 2 ? SAND_D : SAND, 'rough'); }   // 둥지 테두리 흙더미
        for (let j = 0; j < 3; j++) {   // 큰 알: 반쯤 묻힘, 데워지면 달아오르고 금이 감
          const [x, y] = eggAt(W, j), h = W.heat[j], c = W.crack || 0, col = [EGG[0] + (HOT[0] - EGG[0]) * h * .7, EGG[1] + (HOT[1] - EGG[1]) * h * .5, EGG[2] + (HOT[2] - EGG[2]) * h * .4];
          if (c >= 1) { for (let k = 0; k < 5; k++) { const a = k * 1.26 + j; sphere(x + Math.cos(a) * .45, y + Math.sin(a) * .45, .2, .22, k % 2 ? EGG : EGG_D, 'shell'); } continue; }
          sphere(x, y, .35, .62, col, 'shell'); sphere(x, y, .85, .56, col, 'shell'); sphere(x, y, 1.25, .38, col, 'shell');
          for (let k = 0; k < 3; k++) sphere(x + FW[0] * .45 + AX[0] * (k - 1) * .25, y + FW[1] * .45 + AX[1] * (k - 1) * .25, .7 + k * .22, .07, EGG_D, 'solid');
          if (h >= NEED || c > 0) { const hc = rgb(255, 230, 150); for (let k = 0; k < 3; k++) { const a = P3(x + FW[0] * .5, y + FW[1] * .5, .5 + k * .3), b = P3(x + FW[0] * .48 + AX[0] * .2, y + FW[1] * .48 + AX[1] * .2, .7 + k * .3); zLine(a, b, hc, 1, .3); } if (Math.random() < .08) glint(x, y, 1.3, [255, 220, 150], false); }
          castShadow(x, y, .8, .7, .6, .3);
        }
        // 봉화 거울: 나무 망대·청동 거울
        taper([m.x, m.y, 0], [m.x, m.y, 2.5], .14, .11, WOOD, 'wood');
        for (const sd of [-1, 1]) capsule([m.x + AX[0] * sd * .5, m.y + AX[1] * sd * .5, 0], [m.x, m.y, 1.4], .06, .05, () => WOOD, 'wood');
        const ta = W.av < 0 ? Math.atan2(W.y - m.y, W.x - m.x) + 1.2 : (() => { const j = Math.round(W.av) % 3, [x, y] = eggAt(W, j); return Math.atan2(y - m.y, x - m.x); })();
        const mx = m.x + Math.cos(ta) * .15, my = m.y + Math.sin(ta) * .15;
        sphere(mx, my, 2.75, .42, BRZ, 'gloss'); sphere(mx + Math.cos(ta) * .05, my + Math.sin(ta) * .05, 2.75, .32, [255, 240, 200], 'glow');
        if (W.aim >= 0 && W.ph === 'idle') {   // 햇빛 줄기: 하늘 → 거울 → 알
          const [ex, ey] = eggAt(W, W.aim), s = sunFrom([mx, my]), fl = Math.floor(t * 20) % 4;
          zLine(P3(...s), P3(mx, my, 2.75), rgb(255, 236, 170), 1, .02);
          const a = P3(mx, my, 2.75), b = P3(ex, ey, 1); zLine(a, b, rgb(255, 230, 150), fl ? 2 : 3, .03); zLine(a, b, rgb(255, 255, 230), 1, .04);
          if (Math.random() < .3) glint(ex, ey, 1, [255, 240, 190], false);
        }
        castShadow(m.x, m.y, 1.3, .5, .6, .3);
      },
    };
  }

  // ════════════ 8. 거인의 옥좌 · 서리 거인 이스베른: 얼음에 갇힌 거인, 화로 셋을 한꺼번에 피워 둔 채 얼음이 녹을 때까지 ════════════
  {
    const ICE = [176, 214, 240], ICE_D = [120, 164, 206], ICE_L = [226, 244, 255], STONE = [104, 108, 118], STONE_D = [74, 78, 88], COAL = [40, 34, 32];
    const BURN = 13, MELT = 6;
    const SHARDS = [[-1.5, .3, 2.6, .5], [-1, -.9, 3.2, .55], [.2, -1.4, 3.6, .6], [1.3, -.7, 3, .5], [1.6, .5, 2.4, .45], [-.6, 1.3, 1.8, .4], [.8, 1.3, 2, .42], [-1.9, -.4, 1.6, .38], [2, -.2, 1.5, .36]];
    CFG.frost = {
      who: '거인의 옥좌', hide: 'stone',
      lines: { enter: ['얼음 속에 거인이 갇혀 있다… 둘레엔 식은 화로 셋.', 3.2], near: ['불 셋이면 얼음도 운다. 한꺼번에 피워 두고 버티자.', 3.2] },
      init(W, e) { e.bwIce = true; W.dev = ring(W, 3, 6.6, .5); W.burn = [0, 0, 0]; W.melt = 0; W.wolf = 0; },
      reset(W) { W.burn = [0, 0, 0]; W.melt = 0; W.wolf = 0; },
      near(W, p) { const i = near1(W, p, W.dev, 1.9); if (i == null) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '불 피우기', text: W.burn[i] > 0 ? `화로에 장작 더 넣기 · ${Math.ceil(W.burn[i])}초` : '화로 피우기' }; },
      labels(W) { return [...W.dev.map((d, i) => [d.x, d.y, 2, W.burn[i] > 0 ? `화로 · ${Math.ceil(W.burn[i])}초` : '식은 화로']), W.melt > 0 ? [W.x, W.y, 5, `얼음 녹는 중 · ${Math.round(W.melt * 100)}%`] : null]; },
      act(W, i, X) {
        if (W.seen) return X.solve();
        const d = W.dev[i], was = W.burn[i] > 0; W.burn[i] = BURN; sound('brazier', .8); if (!was) { pfx('spirit-flame', d.x, d.y, { z: 1, r: .6, palette: ELEM_PAL.fire, life: .7 }); sound('flame_roar', .4); }
        if (!was && W.burn.every(v => v > 0)) X.line('셋 다 탄다. 얼음이 운다… 꺼지지 않게 지키자!', 2.6);
      },
      sync: W => ({ b: W.burn.map(v => Math.ceil(v * 4)).join(','), m: Math.round(W.melt * 100) }),
      apply(W, s) { const b = String(s.b || '').split(',').map(Number); if (b.length === 3) b.forEach((v, j) => { if (v > 0 && W.burn[j] <= 0) sound('brazier', .5); W.burn[j] = v / 4; }); W.melt = (s.m | 0) / 100; },
      idle(W, dt, p, X) {
        block(p, W.x, W.y, 2.4); W.dev.forEach(d => block(p, d.x, d.y, .7));
        if (!STILL && W.melt > 0 && Math.random() < dt * 10 * W.melt) { const a = Math.random() * 6.283; G.sparks.push({ x: W.x + Math.cos(a) * 1.6, y: W.y + Math.sin(a) * 1.6, z: 2 + Math.random() * 1.5, vx: 0, vy: 0, vz: -2, t: 0, life: .6, color: ICE_L, small: true }); }   // 녹아 떨어지는 물방울
        if (!X.host) { W.burn = W.burn.map(v => Math.max(0, v - dt)); return; }
        W.burn = W.burn.map(v => Math.max(0, v - dt));
        // 화로 곁에 온 몹은 화로를 걷어차 꺼뜨려요
        W.dev.forEach((d, i) => { if (W.burn[i] > 0 && G.enemies.some(m => m.type !== 'boss' && alive(m) && Math.hypot(m.x - d.x, m.y - d.y) < 1.4)) { W.burn[i] = 0; sound('puff', .8); pfx('smoke-bomb', d.x, d.y, { z: 1, r: .6, life: .6 }); if (!W.kick) { W.kick = 1; X.line('늑대가 화로를 걷어찼다! 다시 피워야 해!', 2.4); } } });
        if (W.burn.every(v => v > 0)) { W.melt = Math.min(1, W.melt + dt / MELT); if (!W.wolf) { W.wolf = 1; later(1.2, () => { if (W && W.ph === 'idle') { X.line('불냄새를 맡고 늑대들이 온다!', 2.4); X.fail(2, 'smoke'); } }); } }
        else W.melt = Math.max(0, W.melt - dt / 24);
        if (W.melt >= 1) X.solve();
      },
      // 장면: 얼음에 금 → 무너짐 → 거인이 눈을 뜨고(돌빛이 걷힘) → 숨결에 화로가 꺼짐
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tCrack = .2, tShatter = 1.3 * S, THAW = X.short ? .8 : 1.4, tLine = tShatter + THAW * .7, tBreath = tShatter + THAW + .3, tEnd = tBreath + (X.short ? .9 : 1.4);
        // 카메라: 금 가는 얼음에 천천히 다가감 → 깨지면 확 물러남 → 거인을 올려다봄 → 숨결에 화로가 꺼질 때 넓게
        X.shot([[0, ...mid(W, p, .3), 2.2, .05], [tCrack, ...mid(W, p, .1), 2.4, .03], [tShatter, ...mid(W, p, .45), 2.6, .22], [tShatter + .4, ...mid(W, p, .18), 3.6, .06], [tBreath, ...mid(W, p, .4), 2.4, .06]]);
        if (T >= tCrack && T < tShatter) X.rumble(.03 + (T - tCrack) / (tShatter - tCrack) * .18);
        once('n', tCrack, () => { X.say('얼음에 금이 번진다…', 1.2); sound('sk_ice', 1); W.crk = 1; });
        if (T < tShatter) { G.shake = Math.max(G.shake, .05 + T * .08); if (Math.random() < dt * 8) sound('sk_ice', .5); }
        once('sh', tShatter, () => {
          W.melt = 1; W.gone = 1; sound('frost_burst', 1); sound('rubble', .6); bossImpact(W.x, W.y, 1.2, { rocks: false }); X.hit(W.x, W.y, 2.5, 1.4);
          pfx('ice-shatter', W.x, W.y, { z: 1.5, r: 2.6 }); pfx('snowflake-burst', W.x, W.y, { z: 2, r: 2 });
          for (let k = 0; k < 30; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 4; (G.bits = G.bits || []).push({ x: W.x + Math.cos(a), y: W.y + Math.sin(a), z: 1 + Math.random() * 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 3 + Math.random() * 4, t: 0, life: 1, big: Math.random() < .5, c: k % 2 ? ICE : ICE_L }); }
        });
        if (T >= tShatter && e && host) e.bwStone = 1 - clamp01((T - tShatter) / THAW);
        once('line', tLine, () => X.boss(X.short ? '또 불을 들고 왔느냐.' : '따뜻한 것들은 금방 식는다. 너도.', 1.9));
        once('br', tBreath, () => { sound('frost_burst', .7); fsKick(Math.atan2(p.y - W.y, p.x - W.x), 6); G.shake = Math.max(G.shake, .2); buzz(150, .6); W.dev.forEach((d, i) => later(i * .1, () => { W.burn[i] = 0; pfx('frost-nova', d.x, d.y, { r: 1.2 }); })); });
        if (T >= tEnd) { W.gone = 1; return true; }
      },
      draw(W) {
        const t = G.time;
        W.dev.forEach((d, i) => {   // 돌 화로: 원통 받침·숯·불
          const on = W.burn[i] > 0, ST = rgb(...STONE), SD = rgb(...STONE_D);
          cyl(d.x, d.y, .5, 0, .9, (ix, iy, a) => (a < -.2 || bayerAt(ix, iy) < .3) ? ST : SD);
          disk(d.x, d.y, .9, .5, (ix, iy, k) => k > .8 ? ST : on && hash(ix, iy) > .55 ? rgb(255, 150, 60) : rgb(...COAL), .01);
          if (on) { const fl = .8 + .2 * Math.sin(t * 15 + i * 3); sphere(d.x, d.y, 1.15, .32 * fl, [255, 150, 60], 'glow'); sphere(d.x, d.y, 1.3, .18 * fl, [255, 230, 150], 'glow'); if (!STILL && Math.random() < .5) G.sparks.push({ x: d.x, y: d.y, z: 1.3, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, vz: 1.5, t: 0, life: .5, color: [255, 190, 90], small: true }); castShadow(d.x, d.y, 0, 1.2, -.2, .6); }
        });
        if (W.gone && W.ph !== 'idle') return;
        if (W.gone) return;
        const m = W.melt || 0;
        SHARDS.forEach(([a, f, h, r], k) => {   // 거인을 가둔 얼음 기둥들 (녹으면 낮아지고 가늘어짐)
          const [x, y] = L2W(W, a, f), hh = h * (1 - m * .45), rr = r * (1 - m * .3);
          taper([x, y, 0], [x + (a > 0 ? .2 : -.2), y, hh], rr, rr * .25, k % 3 ? ICE : ICE_D, 'ice');
          if (W.crk && k % 2) { const q0 = P3(x, y, hh * .3), q1 = P3(x + .1, y, hh * .7); zLine(q0, q1, rgb(...ICE_L), 1, .4); }
        });
        if (Math.random() < .05) glint(W.x, W.y, 3, ICE_L, false);
      },
    };
  }

  // ════════════ 9. 검은 돛 해적선 · 붉은수염 선장 모르그: 캡스턴을 돌려 닻을 올려요 (해적이 몰려오고, 손을 놓으면 풀림) ════════════
  {
    const WOOD = [120, 82, 50], WOOD_D = [80, 54, 34], WOOD_L = [156, 112, 72], IRON = [64, 64, 68], BRASS = [196, 160, 80];
    const NEED = 8, SLIP = 5;
    CFG.corsair = {
      who: '검은 돛 해적선', hide: 'gone',
      lines: { enter: ['돛대 꼭대기 망루에서 코 고는 소리… 저 캡스턴이 닻을 감는 거야.', 3.4], near: ['닻만 올리면 이 배는 아무 데도 못 숨어.', 2.8] },
      init(W) { W.cap = ring(W, 3, 5.4, .5)[1]; W.dev = [W.cap]; W.prog = 0; W.slip = 0; W.turn = 0; W.tv = 0; W.rope = 0; },
      reset(W) { W.prog = 0; W.slip = 0; W.rope = 0; W.sw = null; },
      near(W, p) { if (Math.hypot(p.x - W.cap.x, p.y - W.cap.y) > 2) return null; return { i: 0, x: W.cap.x, y: W.cap.y, lb: '감기', text: `캡스턴 돌리기 · 닻 ${W.prog}/${NEED}` }; },
      labels(W) { return [[W.cap.x, W.cap.y, 2.2, `캡스턴 · 닻 ${W.prog}/${NEED}`]]; },
      act(W, i, X) {
        if (W.seen) return X.solve();
        W.prog = Math.min(NEED, W.prog + 1); W.turn++; W.slip = 0; sound('creak', .8); sound('chain_rattle', .5);
        if (W.prog >= NEED) return X.solve();
        if (W.prog === 3 || W.prog === 6) { sound('pir_yell', .9); X.line(W.prog === 3 ? '해적들이 뱃전을 기어오른다! 그래도 감아야 해!' : '또 온다…! 조금만 더!', 2.4); X.fail(2, 'water'); }
      },
      sync: W => ({ p: W.prog, n: W.turn }),
      apply(W, s) { if ((s.n | 0) !== W.turn) sound('creak', .5); W.prog = s.p | 0; W.turn = s.n | 0; },
      idle(W, dt, p, X) {
        block(p, W.cap.x, W.cap.y, .75);
        W.tv += (W.turn - W.tv) * Math.min(1, dt * 6);
        if (!X.host || W.prog <= 0 || W.prog >= NEED) return;
        if ((W.slip += dt) > SLIP) { W.slip = 0; W.prog--; W.turn--; sound('chain_rattle', .7); if (!W.saidS) { W.saidS = 1; X.line('손을 놓으니 닻줄이 풀린다!', 2); } }
      },
      // 장면: 닻이 올라옴 → 배가 기움 → 망루에서 고함 → 선장이 밧줄을 타고 돛대에서 갑판으로 휙 내려와 쿵
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tLurch = .5 * S, tYell = 1.4 * S, tSwing = tYell + (X.short ? .5 : 1.1), SWING = 1.1, tLand = tSwing + SWING, tEnd = tLand + (X.short ? 1.1 : 1.8);
        if (!W.sw) { const d = Math.hypot(W.x - p.x, W.y - p.y) || 1, ux = (W.x - p.x) / d, uy = (W.y - p.y) / d; W.sw = { sx: W.x + ux * 6.5 - uy * 2, sy: W.y + uy * 6.5 + ux * 2 }; W.sw.px = (W.sw.sx + W.x) / 2; W.sw.py = (W.sw.sy + W.y) / 2; }
        const sw = W.sw, ez = e && e.bwZ > 0 ? e.bwZ : 0;
        // 카메라: 감기는 캡스턴 → 배가 기울면 흔들림 → 고함에 돛대 위 망루를 올려다봄 → 밧줄을 탄 선장을 따라 내려옴 → 쿵
        const fx = e && !e.bwHide ? e.x : sw.sx, fy = e && !e.bwHide ? e.y : sw.sy;
        X.shot([[0, W.cap.x + (W.x - W.cap.x) * .3, W.cap.y + (W.y - W.cap.y) * .3, 1.4, .06], [tLurch, ...mid(W, p, .35), 1.6, .1], [tYell - .2, sw.px + (W.x - sw.px) * .2, sw.py + (W.y - sw.py) * .2, 7, .06],
          [tSwing, fx + (p.x - fx) * .15, fy + (p.y - fy) * .15, 1.2 + ez * .8, .16], [tLand, ...mid(W, p, .25), 1.8, .12]]);
        if (T < tSwing) W.tv += dt * 3;
        once('n', 0, () => { X.say('닻이 올라오자 배가 크게 기운다.', 1.5); sound('chain_rattle', 1); });
        once('l', tLurch, () => { sound('creak', 1); fsQuake('v', 5, 1, 5); fsKick(Math.atan2(W.y - p.y, W.x - p.x) + 1.57, 8); G.shake = Math.max(G.shake, .3); buzz(300, .7); });
        if (T >= tLurch && T < tSwing) X.rumble(.05 + .05 * Math.sin(T * 3));   // 기운 배가 출렁
        once('y', tYell, () => { sound('pir_yell', 1); X.boss(X.short ? '또 내 닻이냐!' : '누가 내 닻을 건드려!', 1.4); });   // 망루에서 고함
        once('s', tSwing, () => { W.rope = 1; sound('whoosh_m', 1); if (e && host) { e.bwHide = false; e.x = sw.sx; e.y = sw.sy; e.bwZ = 6; } });
        if (T >= tSwing && T < tLand && e && host) {   // 밧줄 그네: 돛대 쪽 높은 곳에서 갑판 가운데로 (가운데쯤 가장 낮게)
          const u = EASE.inOutQuad(clamp01((T - tSwing) / SWING));
          e.x = sw.sx + (W.x - sw.sx) * u; e.y = sw.sy + (W.y - sw.sy) * u; e.bwZ = 6 * (1 - u) ** 2 + 1.6 * Math.sin(u * Math.PI) * (1 - u * .6); e.yaw = Math.atan2(W.y - sw.sy, W.x - sw.sx);
        }
        once('land', tLand, () => {
          W.rope = 2; W.ropeT = G.time; X.hit(W.x, W.y, 1.5, 1.2); sound('heavy', 1); sound('metal_thud', .7); bossImpact(W.x, W.y, 1.2, { rocks: false, cracks: false }); dustRing(W.x, W.y, 12, 1.6, [150, 120, 90]);
          if (e && host) { e.x = W.x; e.y = W.y; e.bwZ = 0; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        });
        if (T >= tLand && e && host) e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
        once('line', tLand + .35, () => { sound('pir_laugh', .8); X.boss(X.short ? '이번엔 돛대에 매달아 주마!' : '갑판을 네 피로 닦아 주마!', 2); });
        return T >= tEnd;
      },
      draw(W) {
        const c = W.cap, a0 = W.tv * Math.PI / 4;
        // 캡스턴: 나무 드럼·쇠 띠·지레 넷(돌아감)·닻줄
        const WD = [WOOD_D, WOOD, WOOD_L].map(v => rgb(...v)), IR = rgb(...IRON);
        cyl(c.x, c.y, .42, 0, 1.05, (ix, iy, a, z) => (Math.abs(z - .2) < .06 || Math.abs(z - .82) < .06) ? IR : a < -.3 ? WD[2] : a < .35 ? WD[1] : WD[0]);
        disk(c.x, c.y, 1.05, .5, (ix, iy, k) => k > .75 ? rgb(...BRASS) : WD[1], .01);
        for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; capsule([c.x + Math.cos(a) * .3, c.y + Math.sin(a) * .3, .95], [c.x + Math.cos(a) * 1.25, c.y + Math.sin(a) * 1.25, .95], .06, .05, () => WOOD_L, 'wood'); }
        { const dir = Math.atan2(c.y - W.y, c.x - W.x); let q0 = P3(c.x, c.y, .3); for (let k = 1; k <= 8; k++) { const q = P3(c.x + Math.cos(dir) * k * .45, c.y + Math.sin(dir) * k * .45, .06); zLine(q0, q, k % 2 ? IR : rgb(100, 100, 106), 2, .02); q0 = q; } }
        castShadow(c.x, c.y, .5, .6, .6, .3);
        // 선장이 타고 내려오는 밧줄 (돛대 쪽 높은 곳에 매여 있고, 내려앉으면 손을 놓아 되돌아감)
        if (W.rope && W.e && W.sw) {
          const e = W.e, sw = W.sw, top = P3(sw.px, sw.py, 20), rc = rgb(150, 116, 70);
          if (W.rope === 1) zLine(P3(e.x, e.y, (e.bwZ || 0) + 2.6), top, rc, 2, .01);
          else { const u = Math.min(1, (G.time - W.ropeT) / 1.2); if (u < 1) zLine(P3(W.x + (sw.sx - W.x) * u * .6, W.y + (sw.sy - W.y) * u * .6, 2.6 + u * 6), top, rc, 2, .01); }
        }
      },
    };
  }

  // ════════════ 10. 대족장의 연회 동굴 · 오우거 대족장 바르곤: 고기 셋을 날라 빈 잔칫상에 올리고 불을 피워요 ════════════
  {
    const MEAT = [150, 62, 44], MEAT_L = [190, 96, 66], FAT = [230, 214, 180], BONE = [226, 216, 194], BONE_D = [176, 166, 144], STONE = [110, 100, 92], WOOD = [100, 66, 40];
    function haunch(x, y, z, a) { const c = Math.cos(a), s = Math.sin(a); capsule([x - c * .5, y - s * .5, z], [x + c * .45, y + s * .45, z + .05], .08, .07, () => BONE, 'solid'); sphere(x + c * .55, y + s * .55, z + .05, .11, BONE, 'solid'); sphere(x - c * .15, y - s * .15, z + .05, .38, MEAT, 'rough'); sphere(x - c * .05, y - s * .05, z + .2, .24, MEAT_L, 'rough'); sphere(x - c * .35, y - s * .35, z + .15, .16, FAT, 'rough'); }
    CFG.ogrechief = {
      who: '대족장의 연회 동굴', hide: 'gone',
      lines: { enter: ['잔칫상은 텅 비었고… 굴 안쪽 어둠에서 코 고는 소리가 울린다.', 3.2], near: ['고기를 날라 상을 차려 주면… 냄새에 깨겠지. 맞으면 떨어뜨리겠어.', 3.4] },
      init(W) { const pos = ring(W, 5, 6.4, .5); W.mp = [pos[0], pos[2], pos[4]].map(q => [q.x, q.y]); W.altar = pos[1]; W.pit = pos[3]; W.meat = [0, 0, 0]; W.carry = -1; W.cby = 'h'; W.fire = 0; W.dev = [...W.mp.map(([x, y]) => ({ x, y })), W.altar, W.pit]; },
      reset(W) { const pos = ring(W, 5, 6.4, .5); W.mp = [pos[0], pos[2], pos[4]].map(q => [q.x, q.y]); W.meat = [0, 0, 0]; W.carry = -1; W.fire = 0; W.lp = null; W.pile = 0; W.eyes = 0; },
      near(W, p) {
        let best = null, bd = 1.9;
        const put = (i, x, y, lb, text) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = { i, x, y, lb, text }; } };
        if (W.carry < 0) W.meat.forEach((m, j) => { if (!m) put(j, W.mp[j][0], W.mp[j][1], '들기', '고기 덩이 들기'); });
        put(3, W.altar.x, W.altar.y, '올리기', W.carry >= 0 ? '잔칫상에 고기 올리기' : `빈 잔칫상 · ${W.meat.filter(v => v === 2).length}/3`);
        put(4, W.pit.x, W.pit.y, '불 피우기', '모닥불 피우기');
        if (W.seen && best) best.text = '잔칫상 · 바로 차리기';
        return best;
      },
      labels(W) { return [...W.meat.map((m, j) => m ? null : [W.mp[j][0], W.mp[j][1], 1, '고기 덩이']), [W.altar.x, W.altar.y, 1.8, `빈 잔칫상 · ${W.meat.filter(v => v === 2).length}/3`], [W.pit.x, W.pit.y, 1.4, '모닥불 자리']]; },
      act(W, i, X) {
        if (W.seen) return X.solve();
        if (i < 3) { if (W.carry >= 0 || W.meat[i]) return; W.carry = i; W.meat[i] = 1; W.cby = X.by; W._hp = null; sound('og_lift', .6); if (!W.said1) { W.said1 = 1; X.line('무겁다… 맞으면 떨어뜨리겠어.', 2.2); } return; }
        if (i === 3) {
          if (W.carry < 0) return X.line('상에 올릴 고기가 없어.', 1.6);
          W.meat[W.carry] = 2; W.carry = -1; sound('thud', .8); const n = W.meat.filter(v => v === 2).length;
          if (n === 2) { X.line('냄새에 졸개들이 깼다!', 2); X.fail(2, 'smoke'); } else if (n === 3) X.line('상이 찼다. 이제 불만 피우면…', 2.2); else X.line('하나. 뼈 무더기가 킁킁거린다.', 2);
          return;
        }
        if (i === 4) { if (W.meat.every(v => v === 2)) X.solve(); else X.line('고기부터 상에 올려야지.', 1.8); }
      },
      sync: W => ({ m: W.meat.join(''), c: W.carry, b: W.cby, mp: W.mp.map(q => q.map(v => Math.round(v * 10))).join(';') }),
      apply(W, s) { const m = String(s.m || '').split('').map(Number); if (m.length === 3) W.meat = m; W.carry = s.c ?? -1; W.cby = s.b || 'h'; const mp = String(s.mp || '').split(';').map(q => q.split(',').map(v => v / 10)); if (mp.length === 3 && mp.every(q => q.length === 2)) W.mp = mp; },
      idle(W, dt, p, X) {
        block(p, W.x, W.y, 2.3); block(p, W.altar.x, W.altar.y, 1); block(p, W.pit.x, W.pit.y, .6);
        if (W.carry >= 0 && X.host && W.cby === 'h') {   // 고기를 든 채 맞으면 떨어뜨려요
          if (W._hp != null && p.hp < W._hp - .5) { const j = W.carry; W.meat[j] = 0; W.carry = -1; W.mp[j] = [p.x + .6, p.y + .3]; sound('thud', .7); X.line('떨어뜨렸다!', 1.4); }
          W._hp = p.hp;
        }
      },
      // 장면: 불이 붙고 냄새가 굴 안쪽 어둠으로 → 킁킁·두 눈이 뜨임 → 쿵 쿵 쿵 발소리가 다가옴 → 어둠에서 뛰어올라 뼈 무더기 위로 쿵 → 고기를 집어삼킴
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tFire = .2, tSniff = 1.3 * S, tStep = 2.1 * S, STEP = X.short ? .3 : .45, tLeap = tStep + STEP * 3, LEAP = .85, tLand = tLeap + LEAP, tEnd = tLand + (X.short ? 1.1 : 1.8);
        if (!W.lp) { const d = Math.hypot(W.x - p.x, W.y - p.y) || 1, ux = (W.x - p.x) / d, uy = (W.y - p.y) / d; W.lp = { ux, uy, far: [W.x + ux * 10, W.y + uy * 10], from: [W.x + ux * 5, W.y + uy * 5] }; }
        const L = W.lp, ez = e && e.bwZ > 0 ? e.bwZ : 0;
        // 카메라: 피어오르는 모닥불 → 냄새를 따라 어둠 쪽으로 → 두 눈이 뜨이면 그대로 어둠을 응시(발소리마다 쿵) → 뛰어오른 대족장을 따라 → 쿵
        const fx = e && !e.bwHide ? e.x : L.from[0], fy = e && !e.bwHide ? e.y : L.from[1];
        X.shot([[0, W.pit.x + (W.x - W.pit.x) * .2, W.pit.y + (W.y - W.pit.y) * .2, 1.3, .06], [tFire + .9, W.x + L.ux * 2.5, W.y + L.uy * 2.5, 1.6, .035], [tSniff, W.x + L.ux * 4.5, W.y + L.uy * 4.5, 2, .05],
          [tLeap, fx + (p.x - fx) * .15, fy + (p.y - fy) * .15, 1.5 + ez * .7, .14], [tLand, ...mid(W, p, .22), 2.2, .12]]);
        if (W.seen) W.meat = [2, 2, 2];
        once('f', tFire, () => { W.fire = 1; sound('flame_roar', .7); sound('brazier', .8); pfx('fire-ring', W.pit.x, W.pit.y, { r: .8 }); X.say('고기 굽는 냄새가 굴 안쪽 어둠으로 흘러간다.', 1.5); });
        if (T >= tFire && T < tLeap && Math.random() < dt * 14) { const u = Math.random(), [fx, fy] = L.far; G.sparks.push({ x: W.pit.x + (fx - W.pit.x) * u, y: W.pit.y + (fy - W.pit.y) * u, z: 1 + Math.sin(u * 3) * .4, vx: (fx - W.pit.x) * .15, vy: (fy - W.pit.y) * .15, vz: .2, t: 0, life: .8, color: [150, 140, 120], small: true, float: true }); }   // 냄새 줄기
        once('s', tSniff, () => { sound('og_huff', 1); W.eyes = 1; if (!X.short) later(.5, () => sound('og_huff', .9)); });
        for (let k = 0; k < 3; k++) once('st' + k, tStep + k * STEP, () => {   // 쿵, 쿵, 쿵: 어둠에서 다가오는 발소리·흙먼지
          const f = 9 - k * 1.6, x = W.x + L.ux * f, y = W.y + L.uy * f; sound('heavy', .6 + k * .2); G.shake = Math.max(G.shake, .14 + k * .1); fsQuake('v', 4 + k * 2.5, .45, 8); buzz(80 + k * 50, .4 + k * .2); dustRing(x, y, 8, 1, [110, 96, 80]);
          if (k === 0 && !X.short) X.say('…온다.', .9, heroName());
        });
        once('lp', tLeap, () => { W.eyes = 0; sound('og_roar', .9); sound('whoosh_m', .8); if (e && host) { e.bwHide = false; e.x = L.from[0]; e.y = L.from[1]; e.bwZ = 0; e.yaw = Math.atan2(W.y - e.y, W.x - e.x); } });
        if (T >= tLeap && T < tLand && e && host) { const u = clamp01((T - tLeap) / LEAP), v = EASE.inOutQuad(u); e.x = L.from[0] + (W.x - L.from[0]) * v; e.y = L.from[1] + (W.y - L.from[1]) * v; e.bwZ = Math.sin(u * Math.PI) * 4.5; }   // 어둠에서 뛰어올라 뼈 무더기로
        once('b', tLand, () => {
          W.pile = 1; sound('sh_rattle', 1); sound('heavy', 1); bossImpact(W.x, W.y, 1.6, { cracks: true }); X.hit(W.x, W.y, 1.5, 1.6); pfx('heavy-landing', W.x, W.y, { r: 2.2 }); fsQuake('v', 3, .7, 8);
          for (let k = 0; k < 26; k++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 4; (G.bits = G.bits || []).push({ x: W.x, y: W.y, z: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 4 + Math.random() * 4, t: 0, life: 1, big: Math.random() < .6, c: k % 2 ? BONE : BONE_D }); }
          if (e && host) { e.x = W.x; e.y = W.y; e.bwZ = 0; e.yaw = Math.atan2(W.altar.y - e.y, W.altar.x - e.x); }
        });
        if (T >= tLand && e && host) e.yaw = T < tLand + .7 ? Math.atan2(W.altar.y - e.y, W.altar.x - e.x) : Math.atan2(p.y - e.y, p.x - e.x);
        once('eat', tLand + .5, () => { W.meat = [3, 3, 3]; sound('squelch', .9); });
        once('line', tLand + .8, () => X.boss(X.short ? '또 고기 가져왔냐! …후식도!' : '고기! …그리고 후식!', 1.8));
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, j = W.shk ? (Math.random() - .5) * W.shk : 0;
        // 뼈 무더기 (대족장의 잠자리·의자: 뛰어내려 앉으면 부서짐)
        if (W.eyes && W.lp) { const [x, y] = W.lp.far, gl = .7 + .3 * Math.sin(t * 9); for (const sd of [-1, 1]) sphere(x + AX[0] * sd * .32, y + AX[1] * sd * .32, 3.4, .1 * gl, [255, 170, 60], 'glow'); }   // 어둠 속에서 뜨이는 두 눈
        if (!W.pile) { const R = rngOf(31); for (let k = 0; k < 30; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * 2, h = (1 - r / 2.1) * 1.2, b = R() * 6.283, l = .4 + R() * .4; capsule([W.x + Math.cos(a) * r + j, W.y + Math.sin(a) * r, h], [W.x + Math.cos(a) * r + Math.cos(b) * l, W.y + Math.sin(a) * r + Math.sin(b) * l, h + (R() - .5) * .4], .07, .06, () => k % 3 ? BONE : BONE_D, 'solid'); if (k % 5 === 0) sphere(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, h + .12, .2, BONE, 'solid'); }
          for (let k = 0; k < 4; k++) { const a = k * 1.7, x = W.x + Math.cos(a) * .9, y = W.y + Math.sin(a) * .9; sphere(x + j, y, .9 - k * .1, .28, BONE, 'solid'); sphere(x + FW[0] * .2, y + FW[1] * .2, .86 - k * .1, .07, [30, 26, 22], 'solid'); }   // 해골
          if (!STILL && Math.random() < .02) G.sparks.push({ x: W.x, y: W.y, z: 1.5, vx: 0, vy: 0, vz: .5, t: 0, life: 1.2, color: [150, 150, 150], small: true, float: true }); }
        else for (let k = 0; k < 10; k++) { const a = k * .63, r = 2.4 + (k % 3) * .4; capsule([W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, .08], [W.x + Math.cos(a + .3) * (r + .4), W.y + Math.sin(a + .3) * (r + .4), .08], .07, .06, () => BONE_D, 'solid'); }
        // 잔칫상: 큰 돌판·나무 접시, 올린 고기
        const A = W.altar; obb([A.x, A.y, .4], [AX[0] * 1.1, AX[1] * 1.1, 0], [FW[0] * .65, FW[1] * .65, 0], [0, 0, .4], STONE, 'rock');
        for (const sd of [-1, 0, 1]) { const x = A.x + AX[0] * sd * .7, y = A.y + AX[1] * sd * .7; disk(x, y, .81, .36, rgb(...WOOD), .01); if (W.meat[sd + 1] === 2) haunch(x, y, .95, -.785); }
        // 고기 덩이: 바닥에 놓였거나, 든 사람 머리 위에
        W.meat.forEach((m, k) => { if (!m) haunch(W.mp[k][0], W.mp[k][1], .25, k * 1.3); });
        if (W.carry >= 0 && (W.cby === 'h') === !guest()) { const p = G.player; haunch(p.x + Math.cos(p.yaw) * .2, p.y + Math.sin(p.yaw) * .2, 2.35, p.yaw + 1.57); }
        // 모닥불 자리: 돌 둘레·장작 (불이 붙으면 불꽃)
        const F = W.pit; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; sphere(F.x + Math.cos(a) * .55, F.y + Math.sin(a) * .55, .12, .17, k % 2 ? STONE : [86, 78, 72], 'rock'); }
        for (let k = 0; k < 3; k++) { const a = k * 2.1; capsule([F.x + Math.cos(a) * .4, F.y + Math.sin(a) * .4, .1], [F.x - Math.cos(a) * .1, F.y - Math.sin(a) * .1, .4], .07, .06, () => WOOD, 'wood'); }
        if (W.fire) { const fl = .8 + .2 * Math.sin(t * 13); sphere(F.x, F.y, .55, .35 * fl, [255, 150, 60], 'glow'); sphere(F.x, F.y, .8, .18 * fl, [255, 230, 150], 'glow'); if (!STILL && Math.random() < .6) G.sparks.push({ x: F.x, y: F.y, z: .8, vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, vz: 1.8, t: 0, life: .5, color: [255, 190, 90], small: true }); }
      },
    };
  }

  // ════════════ 11. 분화구 · 재의 군주: 숨 쉬는 용암 구멍 셋, 숨을 내쉴 때 수문을 열어 가운데 재 웅덩이로 ════════════
  {
    const ROCK = [70, 60, 58], ROCK_D = [46, 40, 40], ASH = [96, 90, 88], LAVA = [[255, 220, 120], [255, 150, 50], [214, 70, 30], [120, 30, 20]];
    const PER = [3.3, 4.1, 3.7], OPEN = 1.1, BASIN = 2.2;
    const breath = (W, i, t) => { const q = ((t + i * 1.3) % PER[i]) / PER[i]; return q > 1 - OPEN / PER[i] ? 1 - (1 - q) * PER[i] / OPEN : 0; };   // 0 숨 참음, 0~1 내쉬는 중
    const ventAt = (W, i) => { const d = W.dev[i], a = Math.atan2(d.y - W.y, d.x - W.x); return [d.x + Math.cos(a) * 2.4, d.y + Math.sin(a) * 2.4]; };
    CFG.ashlord = {
      breath,   // 시험 도구가 씀
      who: '분화구', hide: 'gone',
      lines: { enter: ['분화구 가장자리에서 용암이 숨을 쉰다… 가운데엔 식은 재 웅덩이.', 3.4], near: ['불이 한곳으로 모이고 싶어 해. 구멍이 숨을 내쉴 때 수문을 열자.', 3.4] },
      init(W) { W.dev = ring(W, 3, 6.2, .5); W.fill = [0, 0, 0]; W.flow = [0, 0, 0]; W.form = 0; },
      reset(W) { W.fill = [0, 0, 0]; W.flow = [0, 0, 0]; W.form = 0; },
      near(W, p) { const i = near1(W, p, W.dev, 1.9); if (i == null || (W.fill[i] && !W.seen)) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '수문 열기', text: `돌 수문 열기 · ${W.fill.filter(Boolean).length}/3` }; },
      labels(W) { return W.dev.map((d, i) => W.fill[i] ? null : [d.x, d.y, 2, `돌 수문 · ${W.fill.filter(Boolean).length}/3`]); },
      act(W, i, X) {
        if (W.seen) return X.solve();
        if (W.fill[i]) return;
        const d = W.dev[i];
        if (breath(W, i, G.time) > 0) { W.fill[i] = 1; sound('flame_roar', .8); sound('rubble', .4); pfx('flame-pillar', d.x, d.y, { r: .7, palette: ELEM_PAL.fire, life: .7 }); const n = W.fill.filter(Boolean).length; if (n >= 3) X.solve(); else X.line(n === 1 ? '용암이 물길을 따라 흐른다!' : '둘. 재 웅덩이가 달아오른다.', 2); }
        else {
          sound('fireball_boom', .6); pfx('fire-ring', d.x, d.y, { r: 1.2 }); const p = G.player, a = Math.atan2(p.y - d.y, p.x - d.x); if (Math.hypot(p.x - d.x, p.y - d.y) < 2.2) { p.x += Math.cos(a) * 1.4; p.y += Math.sin(a) * 1.4; }
          if (!W.saidF) { W.saidF = 1; X.line('너무 일렀어! 구멍이 숨을 내쉴 때 열어야 해.', 2.6); }
        }
      },
      sync: W => ({ f: W.fill.join('') }),
      apply(W, s) { const f = String(s.f || '').split('').map(Number); if (f.length === 3) { f.forEach((v, j) => { if (v && !W.fill[j]) sound('flame_roar', .5); }); W.fill = f; } },
      idle(W, dt, p) {
        W.dev.forEach((d, i) => { block(p, d.x, d.y, .7); W.flow[i] = W.fill[i] ? Math.min(1, W.flow[i] + dt / 1.2) : 0; const [vx, vy] = ventAt(W, i); block(p, vx, vy, .8);
          if (!STILL && breath(W, i, G.time) > 0 && Math.random() < dt * 20) G.sparks.push({ x: vx, y: vy, z: 1, vx: (Math.random() - .5), vy: (Math.random() - .5), vz: 2 + Math.random() * 2, t: 0, life: .6, color: LAVA[Math.floor(Math.random() * 3)], small: Math.random() < .6 }); });
        block(p, W.x, W.y, BASIN - .3);
      },
      // 장면: 웅덩이가 끓고 → 재가 소용돌이치며 사람 꼴로 쌓이고 → 불꽃 왕관이 붙으며 군주
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tSwirl = .4 * S, FORM = X.short ? 1 : 2, tCrown = tSwirl + FORM, tEnd = tCrown + (X.short ? 1.1 : 1.8);
        // 카메라: 용암이 모이는 웅덩이 → 재가 쌓이는 만큼 천천히 올려다봄 → 불기둥에 확 물러났다가 군주에게
        X.shot([[0, ...mid(W, p, .25), 1.2, .05], [tSwirl, ...mid(W, p, .12), 1 + (W.form || 0) * 2.8, .05], [tCrown, ...mid(W, p, .45), 3.2, .2], [tCrown + .35, ...mid(W, p, .2), 3, .07]]);
        if (T >= tSwirl && T < tCrown) X.rumble(.04 + (W.form || 0) * .2);
        if (W.seen) W.fill = [1, 1, 1], W.flow = [1, 1, 1];
        once('n', 0, () => { X.say('용암이 한곳에 모이자, 재가 일어선다.', 1.6); sound('rumble', .8); fsQuake('v', 2, 1.4, 9); });
        if (T >= tSwirl && T < tCrown) {
          W.form = clamp01((T - tSwirl) / FORM);
          for (let k = 0; k < 3; k++) if (Math.random() < dt * 30) { const a = Math.random() * 6.283, r = 3.5 - W.form * 2; G.sparks.push({ x: W.x + Math.cos(a) * r, y: W.y + Math.sin(a) * r, z: .3 + Math.random() * 3 * W.form, vx: -Math.sin(a) * 3 - Math.cos(a) * 1.2, vy: Math.cos(a) * 3 - Math.sin(a) * 1.2, vz: .8, t: 0, life: .7, color: Math.random() < .7 ? [110, 104, 100] : [255, 150, 60], small: true, float: true }); }
          if (Math.floor((T - dt) * 3) !== Math.floor(T * 3)) sound('sk_whoosh', .4);
        }
        once('c', tCrown, () => {
          W.form = 0; G.flash = Math.max(G.flash || 0, .35); sound('flame_roar', 1); sound('fireball_boom', .7); bossImpact(W.x, W.y, 1.2, { rocks: false }); X.hit(W.x, W.y, 2.5, 1.4);
          pfx('flame-pillar', W.x, W.y, { r: 1.6, palette: ELEM_PAL.fire, life: 1 }); pfx('fire-ring', W.x, W.y, { r: 2.6 });
          if (e && host) { e.bwHide = false; e.yaw = Math.atan2(p.y - e.y, p.x - e.x); }
        });
        once('line', tCrown + .4, () => X.boss(X.short ? '또 내 불을 깨웠구나.' : '나를 다시 태운 대가를 치르게 될 것이다.', 1.9));
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, n = W.fill.filter(Boolean).length;
        const lava = (ix, iy) => { const h = Math.sin(ix * .21 + iy * .37 + t * 3) + Math.sin(ix * .09 - iy * .13 - t * 2); return rgb(...LAVA[h > 1.2 ? 0 : h > .2 ? 1 : h > -.8 ? 2 : 3]); };
        // 재 웅덩이: 잿빛 판, 채운 만큼 가운데에 용암
        const AS = rgb(...ASH), AD = rgb(70, 66, 64), lr = BASIN * Math.max(W.flow[0], W.flow[1], W.flow[2], 0) * Math.sqrt(n / 3);
        disk(W.x, W.y, .03, BASIN, (ix, iy, k) => k * BASIN < lr ? lava(ix, iy) : k > .88 ? AD : bayerAt(ix, iy) < .25 ? AD : AS);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; sphere(W.x + Math.cos(a) * (BASIN + .15), W.y + Math.sin(a) * (BASIN + .15), .1, .26, k % 2 ? ROCK : ROCK_D, 'rock'); }
        W.dev.forEach((d, i) => {
          const [vx, vy] = ventAt(W, i), b = breath(W, i, t), a = Math.atan2(W.y - d.y, W.x - d.x);
          // 물길: 구멍 → 수문 → 웅덩이 (채우면 용암이 흐름)
          const L = Math.hypot(vx - W.x, vy - W.y) - BASIN, steps = Math.ceil(L / .45);
          for (let s = 0; s <= steps; s++) { const u = s / steps, x = vx + (W.x - vx) * (u * L / (L + BASIN)), y = vy + (W.y - vy) * (u * L / (L + BASIN)), fl = W.flow[i] >= u || (u < .35 && b > 0); disk(x, y, .025, .36, fl ? lava : (ix, iy, k) => k > .7 ? rgb(...ROCK_D) : rgb(38, 32, 32), .002); }
          // 숨 쉬는 구멍: 바위 무더기·빛나는 입
          for (let k = 0; k < 6; k++) { const q = k / 6 * 6.283; sphere(vx + Math.cos(q) * .6, vy + Math.sin(q) * .6, .25, .32, k % 2 ? ROCK : ROCK_D, 'rock'); }
          sphere(vx, vy, .4, .32 + b * .15, b > 0 ? LAVA[0] : LAVA[3], b > 0 ? 'glow' : 'rough');
          // 돌 수문: 기둥 둘·판 (열리면 올라감)
          const sx = -Math.sin(a), sy = Math.cos(a), up = W.fill[i] ? 1.1 : 0;
          for (const sd of [-1, 1]) obb([d.x + sx * sd * .55, d.y + sy * sd * .55, .75], [sx * .15, sy * .15, 0], [Math.cos(a) * .15, Math.sin(a) * .15, 0], [0, 0, .75], ROCK, 'rock');
          obb([d.x, d.y, .45 + up], [sx * .42, sy * .42, 0], [Math.cos(a) * .1, Math.sin(a) * .1, 0], [0, 0, .42], ROCK_D, 'rock');
          if (!W.fill[i] && b > 0) sphere(d.x, d.y, 1.7, .1, LAVA[1], 'glow');
        });
        if (W.ph === 'pull' && W.form > 0) {   // 재가 쌓여 사람 꼴로
          const f = W.form, R = rngOf(5);
          for (let k = 0; k < 26; k++) { const h = R() * 3.6 * f, w = .55 * (1 - Math.abs(h / 3.6 - .45)), a = R() * 6.283 + t * 2; if (R() > f + .2) continue; sphere(W.x + Math.cos(a) * w, W.y + Math.sin(a) * w, h + .3, .2 + R() * .15, k % 4 ? [70, 64, 62] : [255, 140, 60], k % 4 ? 'rough' : 'glow'); }
        }
      },
    };
  }

  // ════════════ 12. 고래뼈 분지 · 모래고래 우르사크: 갈비뼈 기둥 다섯이 제 빛으로 차례대로 빛나면 그 차례대로 두드려요 (셋 → 다섯) ════════════
  // 소리 없이도 풀려야 해요(폰을 소리 끄고 하는 사람): 뼈마다 제 색, 빛날 땐 끝이 타오르고 밑동에 같은 색 고리, 가운데서 그 뼈로 모래빛 줄기
  {
    const BONE = [230, 218, 192], BONE_D = [184, 170, 142];
    const COL = [[110, 210, 255], [255, 206, 80], [255, 120, 170], [130, 235, 140], [190, 140, 255]];   // 뼈마다 제 빛
    const NOTE = ['fs_ding', 'fs_bell', 'holy_bell', 'sh_rattle', 'pit_thud'], STEP = .75;
    const RND = [3, 5];
    CFG.sandwhale = {
      who: '고래뼈 분지', hide: 'z', z0: -6,
      lines: { enter: ['뼈들이 차례로 빛난다… 누군가 대답하길 기다리는 것처럼.', 3.2], near: ['빛나는 차례 그대로 뼈를 두드려 보자.', 2.8] },
      init(W) { const R = rngOf(W.x * 17 + W.y * 61); W.dev = ring(W, 5, 6.6, .6); W.song = Array.from({ length: 5 }, (_, k) => k ? Math.floor(R() * 5) : Math.floor(R() * 5)); for (let k = 1; k < 5; k++) if (W.song[k] === W.song[k - 1]) W.song[k] = (W.song[k] + 2) % 5; W.rnd = 0; W.prog = 0; W.lit = [0, 0, 0, 0, 0]; W.t0 = G.time; },
      reset(W) { W.rnd = 0; W.prog = 0; W.lit = [0, 0, 0, 0, 0]; W.t0 = G.time; },
      near(W, p) { const i = near1(W, p, W.dev, 1.9); if (i == null) return null; return { i, x: W.dev[i].x, y: W.dev[i].y, lb: '두드리기', text: `고래뼈 두드리기 · ${W.prog}/${RND[W.rnd]}` }; },
      labels(W) { return W.dev.map((d, i) => [d.x, d.y, 3.8, `고래뼈 · ${W.prog}/${RND[W.rnd]}`]); },
      act(W, i, X) {
        if (W.seen) return X.solve();
        W.lit[i] = .5; sound(NOTE[i], .8); const d = W.dev[i]; dustRing(d.x, d.y, 4, .5, [200, 170, 120]);
        if (W.song[W.prog] === i) {
          W.prog++;
          if (W.prog >= RND[W.rnd]) { if (W.rnd === RND.length - 1) return X.solve(); W.rnd++; W.prog = 0; W.t0 = G.time + 1.2; X.line('뼈가 대답한다… 더 긴 노래가 온다.', 2.4); }
        } else {
          W.prog = 0; W.t0 = G.time + 1; sound('sand_pour', .9); sound('fail', .4);
          const p = G.player, a = Math.atan2(p.y - W.y, p.x - W.x); p.x += Math.cos(a) * 1.4; p.y += Math.sin(a) * 1.4; dustRing(p.x, p.y, 8, .8, [210, 180, 130]);
          X.line('틀렸다… 모래가 흘러내려 밀려난다.', 2.2);
        }
      },
      sync: W => ({ r: W.rnd, p: W.prog }),
      apply(W, s) { if ((s.r | 0) !== W.rnd) W.t0 = G.time + 1; W.rnd = s.r | 0; W.prog = s.p | 0; },
      idle(W, dt, p, X) {
        W.dev.forEach((d, i) => { block(p, d.x, d.y, .55); W.lit[i] = Math.max(0, W.lit[i] - dt); });
        block(p, W.x, W.y, 1.6);
        if (!X.inRoom || W.prog > 0) return;   // 바람의 노래: 지금 단의 음을 하나씩 (두드리기 시작하면 멈춤)
        const n = RND[W.rnd], cyc = n * STEP + 3.5, q = G.time - W.t0; if (q < 0) return;
        const k = Math.floor((q % cyc) / STEP);
        if (k < n && k !== W._nk) { const i = W.song[k]; W.lit[i] = .6; W.ray = { i, t: G.time }; sound(NOTE[i], .45); const d = W.dev[i]; if (!STILL) for (let s = 0; s < 6; s++) G.sparks.push({ x: d.x, y: d.y, z: 2 + Math.random() * 1.5, vx: (Math.random() - .5) * 2, vy: (Math.random() - .5) * 2, vz: -.5, t: 0, life: .7, color: [220, 190, 140], small: true }); }
        W._nk = k < n ? k : -1;
      },
      // 장면: 모래가 소용돌이 → 고래가 모래 위로 솟구쳤다 잠김
      scene(W, T, dt, X) {
        const { e, host, once, p } = X, S = X.S;
        const tSw = .3 * S, tBreach = 2 * S, AIR = 1.4, tEnd = tBreach + AIR + (X.short ? .9 : 1.5);
        // 카메라: 빛나는 뼈들을 넓게 → 소용돌이 한가운데로 천천히 다가감 → 고래가 솟구치면 확 물러나 올려다보고 따라 내려옴 → 쿵
        const ez = e && e.bwZ > 0 ? e.bwZ : 0;
        X.shot([[0, ...mid(W, p, .35), 2.2, .05], [tSw, ...mid(W, p, .1), 1, .03], [tBreach, ...mid(W, p, .4), 2.4 + ez * .8, .18], [tBreach + AIR, ...mid(W, p, .25), 2.4, .08]]);
        once('n', 0, () => { X.say('뼈의 노래에 모래가 대답한다.', 1.5); W.dev.forEach((d, i) => later(i * .1, () => { W.lit[i] = 1; sound(NOTE[i], .4); })); });
        if (T >= tSw && T < tBreach + .3) { W.swirl = clamp01((T - tSw) / (tBreach - tSw)); G.shake = Math.max(G.shake, .05 + W.swirl * .2); if (Math.floor((T - dt) * 2) !== Math.floor(T * 2)) sound('sand_pour', .6); }
        once('rum', tSw, () => { sound('rumble', .9); fsQuake('v', 2, 1.5, 7); sound('whale_swim', .6); });
        once('b', tBreach, () => {
          W.swirl = 0; sound('whale_blow', 1); sound('sand_burst', 1); bossImpact(W.x, W.y, 1.4, { rocks: false }); X.hit(W.x, W.y, 3, 1.5);
          pfx('dirt-explosion', W.x, W.y, { z: .3, r: 3.2, palette: ['#3a2a14', '#7a5a2a', '#b08848', '#d8b478', '#f0dcae', '#fff6e0', '#fff'] });
          if (e && host) e.yaw = Math.atan2(p.y - e.y, p.x - e.x);
        });
        if (T >= tBreach && e && host) { const u = clamp01((T - tBreach) / AIR); e.bwZ = u < .45 ? W.z0 + (2.4 - W.z0) * EASE.outCubic(u / .45) : 2.4 * (1 - EASE.inQuad((u - .45) / .55)); if (u >= 1) e.bwZ = 0; }
        once('l', tBreach + AIR * .45, () => X.boss(X.short ? '또 뼈를 두드리는구나.' : '……돌아왔구나, 뼈를 두드리는 자.', 1.9));
        once('land', tBreach + AIR, () => { sound('whale_dive', .8); bossImpact(W.x, W.y, 1.8, { rocks: false }); X.hit(W.x, W.y, 1, 1.2); dustRing(W.x, W.y, 16, 2.6, [210, 180, 130]); });
        return T >= tEnd;
      },
      draw(W) {
        const t = G.time, sw = W.swirl || 0;
        W.dev.forEach((d, i) => {   // 갈비뼈 기둥: 밖에서 솟아 가운데 쪽으로 휘어 굽음, 두드리면 제 색으로 빛
          const a = Math.atan2(W.y - d.y, W.x - d.x), l = W.lit[i];
          let prev = null; for (let k = 0; k <= 12; k++) { const u = k / 12, r = .46 - u * .26, h = -.6 + u * 2.6, x = d.x + Math.cos(a) * h, y = d.y + Math.sin(a) * h, z = Math.sin(u * 2.2) * 3.4 + .1; const l2 = Math.min(1, l * 2), c = l > 0 && u > .3 ? [lerp(BONE[0], COL[i][0], l2), lerp(BONE[1], COL[i][1], l2), lerp(BONE[2], COL[i][2], l2)] : k % 3 ? BONE : BONE_D; if (prev) capsule(prev, [x, y, z], r + .02, r, () => c, 'solid'); prev = [x, y, z]; }
          sphere(prev[0], prev[1], prev[2], .22, COL[i], l > 0 ? 'glow' : 'solid');   // 끝마다 제 빛 구슬(늘 보임: 어느 뼈가 어느 색인지)
          if (l > 0) { const l2 = Math.min(1, l * 2); sphere(prev[0], prev[1], prev[2], .25 + l2 * .35, COL[i], 'glow'); const cc = rgb(...COL[i]); disk(d.x, d.y, .02, .7 + l2 * .5, (ix, iy, k) => k > .72 ? cc : null, .002); }
          castShadow(d.x, d.y, 1.5, .6, .5, .3);
        });
        if (W.ray && t - W.ray.t < .55) {   // 가운데서 지금 빛나는 뼈로 뻗는 빛줄기
          const d = W.dev[W.ray.i], u = (t - W.ray.t) / .55, cc = rgb(...COL[W.ray.i]); let q0 = P3(W.x, W.y, .05);
          for (let s = 1; s <= 12; s++) { const v = s / 12; if (v > u * 1.6) break; const q = P3(W.x + (d.x - W.x) * v, W.y + (d.y - W.y) * v, .05); zLine(q0, q, cc, 2, .003); q0 = q; }
        }
        if (sw > 0) {   // 모래 소용돌이
          const c1 = rgb(170, 130, 80), c2 = rgb(226, 196, 140);
          for (let k = 0; k < 3; k++) { let q0 = null; for (let s = 0; s <= 40; s++) { const u = s / 40, a = u * 9 + k * 2.1 - t * (3 + sw * 6), r = .3 + u * (1.5 + sw * 3); const q = P3(W.x + Math.cos(a) * r, W.y + Math.sin(a) * r, .03); if (q0) zLine(q0, q, s % 4 < 2 ? c1 : c2, 2, .003); q0 = q; } }
        }
      },
    };
  }

  // ════════════ 공통 틀 ════════════
  const bossKey = e => e.bossId || e.kind || 'ordun';
  const bossOfRoom = () => W && W.e && G.enemies.includes(W.e) && W.e.state !== 'dead' ? W.e : null;
  const guest = () => !!(window.Coop && Coop.on && Coop.guest);
  // 지역이 깔릴 때·다시 시작할 때 (game.js setupBossDoor 끝): 보스방 주인이 장치가 있는 보스면 재우고 장치를 놓아요
  function setup() {
    if (W && W.ph === 'pull') { G.finCam = null; finCut(false); const fc = document.getElementById('fincut'); if (fc) fc.classList.remove('bw'); }   // 장면 도중에 지역이 바뀌면 띠·카메라를 걷어요
    W = null;
    if (!(window.GALLERY || !window.MAP || MAP.town)) {
      if (G.rift) riftSetup();
      else { const D = G.door, e = D && D.boss; if (e && !e.riftWard && e.state !== 'dead') hold(e, bossKey(e), e.hx ?? e.x, e.hy ?? e.y, false); }
    }
    hud();
  }
  // 보스를 재우고 장치를 놓아요 (x, y: 보스 자리 = 장치 둘레의 가운데)
  function hold(e, key, x, y, rift) {
    const cfg = CFG[key]; if (!cfg) return false;
    const w = { key, cfg, e, x, y, rift, ph: 'idle', t: 0, did: {}, by: 'h', short: false, told: 0, seen: !rift && !!(C.bwSeen && C.bwSeen[key]), z0: cfg.z0 || 0 };
    if (cfg.init(w, e) === false) return false;
    W = w;
    Object.assign(e, { x, y, bwHold: true, offstage: true, awake: false });
    if (cfg.hide === 'buried') e.buried = 1;
    else if (cfg.hide === 'z') e.bwZ = cfg.z0;
    else if (cfg.hide === 'stone') e.bwStone = 1;
    else e.bwHide = true;
    return true;
  }
  // 균열 (12/19 사용자: "이 패턴 트리거들 균열에도 적용"): 5층마다 문지기(그 지역 보스)·10층마다 군주(붉은등·재의 군주·서리 거인 몸)도
  // 같은 장치로 깨워요. 보스방·문이 없어서 riftPopulate가 세운 빈터 자리 둘레에 장치를 놓고(game.js riftPopulate 끝에서 다시 setup),
  // 한 번 깨운 적이 있어도 균열에선 장치를 늘 풀어야 해요(장면만 짧게). 협동 친구는 방장이 보내는 자리(pkt at)로 같은 장치를 놓아요
  const riftKey = e => e.bossId === 'riftlord' ? e.kind : bossKey(e);
  function riftSetup() {
    if (guest()) return;
    const e = G.enemies.find(o => o.type === 'boss' && o.riftBoss && o.state !== 'dead'); if (!e) return;
    const r2 = v => Math.round(v * 100) / 100, x = r2(e.hx ?? e.x), y = r2(e.hy ?? e.y);   // 친구 거울과 같은 자리(소수 둘째 자리)로 장치 배치가 같게
    e.hx = x; e.hy = y; hold(e, riftKey(e), x, y, true);
  }
  function hud() { if (typeof updateQuestHud === 'function' && typeof C !== 'undefined' && C) try { updateQuestHud(); } catch (er) {} }
  const near = () => {
    const p = G.player; if (!W || W.ph !== 'idle' || !p || G.over) return null;
    const n = W.cfg.near(W, p); return n ? { ...n, kind: 'bwake' } : null;
  };
  // F: 장치를 건드려요 (협동 친구는 방장에게 부탁, 판정은 방장)
  function use() {
    const n = near(); if (!n) return;
    if (guest()) { if (Coop.bwPull && Coop.bwPull(n.i)) setStatus(W.key === 'ordun' ? '검을 쥐었어요…' : '…', 1); return; }
    act(n.i, 'h');
  }
  function X0(by) {   // 장치 판정에 넘기는 도구
    return {
      by,
      solve: () => start(by),
      line: (s, h) => line(s, h),
      fail(n, how) {   // 틀림: 그 땅 잔몹 n마리 (방장만)
        if (guest()) return;
        const Z = ZONES[C.zone], kinds = Z && (Z.kinds || (Z.spores ? ['horn', 'spore'] : ['horn', 'fox'])); if (!kinds) return;   // 숲은 kinds가 없어요 (game.js populate와 같은 기본)
        const p = G.player, L = G.rift ? G.rift.L : Math.min(LV_CAP, areaLevel(C.zone));
        for (let k = 0; k < n; k++) for (let t = 0; t < 24; t++) {
          const a = Math.random() * 6.283, r = 3 + Math.random() * 2.5, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
          if (!canStand(x, y, .8) || Math.hypot(x - W.x, y - W.y) < 2.5) continue;
          later(k * .25, () => {
            spawnEnemy(kinds[(k + 1) % kinds.length], x, y, L); const m = G.enemies[G.enemies.length - 1]; if (m) m.awake = true;
            if (how === 'drop') { pfx('heavy-landing', x, y, { r: .8 }); dustRing(x, y, 5, .5, [120, 116, 112]); }
            else if (how === 'water') { pfx('acid-splash', x, y, { r: .9, palette: ['#071412', '#0f2a28', '#1d4a46', '#3a7c74', '#86c8bc', '#d6fff6', '#fff'] }); sound('splash', .6); }
            else { pfx('smoke-bomb', x, y, { r: .9, life: .7 }); sound('puff', .5); }
          });
          break;
        }
      },
    };
  }
  function act(i, by) { if (!W || W.ph !== 'idle') return; W.cfg.act(W, i, X0(by)); }
  // 협동 방장: 친구가 장치를 건드렸어요
  function req(i) { act(i | 0, 'g'); }
  function start(by) {
    if (!W || W.ph !== 'idle') return;
    C.bwSeen = C.bwSeen || {};
    W.short = !!C.bwSeen[W.key]; C.bwSeen[W.key] = 1; saveDirty = true;
    Object.assign(W, { ph: 'pull', t: 0, did: {}, by, punch: null });
    if (W.cfg.reset && W.key === 'ordun') W.cfg.reset(W);
    const p = G.player, me = by === 'h' ? !guest() : guest();   // 이 화면의 주인공이 건드린 사람인가
    W.me = me;
    if (p) { const a = Math.atan2(p.y - W.y, p.x - W.x); W.a = isFinite(a) ? a : .8; W.p0 = [p.x, p.y]; }   // 누른 자리 그대로 (12/19 사용자: "뽑으면 왜 앞으로 가는거임")
    { const el = document.getElementById('bwsay'); if (el) el.classList.remove('on'); }   // 독백은 걷고 장면 띠로
    finCut(true); const fc = document.getElementById('fincut'); if (fc) fc.classList.add('bw');   // 깨우기 장면: 독백 글은 이끼빛
    hud();
  }
  // 협동 문 신호 (coop.js doorPkt): 방장은 보내고, 친구는 받아서 장치 상태·장면을 제 화면에서
  const pkt = () => W ? { ph: W.ph === 'idle' ? 0 : 1, by: W.by, s: W.cfg.sync && W.ph === 'idle' ? W.cfg.sync(W) : null, ...(W.rift ? { k: W.key, at: [W.x, W.y] } : {}) } : null;
  function net(H) {
    if (!H) return;
    if (!W && H.at && G.rift && guest() && !H.ph) {   // 균열: 방장의 문지기 거울이 오면 같은 자리에 장치를 놓아요
      const e = G.enemies.find(o => o.type === 'boss' && o.state !== 'dead' && Math.hypot(o.x - H.at[0], o.y - H.at[1]) < 3);
      if (e && hold(e, H.k, H.at[0], H.at[1], true)) hud();
    }
    if (!W) return;
    if (H.s && W.ph === 'idle' && W.cfg.apply) W.cfg.apply(W, H.s);
    if (H.ph && W.ph === 'idle') start(H.by || 'h');
  }

  // 한 틱 (game.js update)
  function tick(dt) {
    if (G.rift && guest() && window.Coop && Coop.bwDoor) { const H = Coop.bwDoor(); if (H && H.rift && H.bw) net(H.bw); }   // 협동 친구·균열: 방장 장치 상태 (coop.js doorPkt)
    if (!W) return;
    const p = G.player; if (!p) return;
    const cfg = W.cfg, room = inRoom(W, p);
    if (W.ph === 'idle') {
      const X = { ...X0('h'), inRoom: room, host: !guest() };
      cfg.idle(W, dt, p, X);
      if (!W.told && room && !G.over) { W.told = 1; later(.9, () => { if (W && W.ph === 'idle') { const [s, h] = W.rift ? [`균열이 「${cfg.who}」을 통째로 끌어왔다… 주인은 아직 잠들어 있어.`, 3.4] : cfg.lines.enter; line(s, h); } }); }
      if (W.told === 1 && near() && !G.over) { W.told = 2; const [s, h] = cfg.lines.near; if (!W.seen) line(s, h); }
      if (W.seen && W.told === 2) { W.told = 3; setStatus('한 번 깨운 적 있는 보스예요 · 장치에서 F면 바로 깨워요', 3); }
      return;
    }
    if (W.ph !== 'pull') return;
    const T = (W.t += dt), e = bossOfRoom(), host = !guest(), S = W.short ? .5 : 1;
    if (W.me || Math.hypot(p.x - W.x, p.y - W.y) < 7) { p.lockT = Math.max(p.lockT || 0, .15); p.iframe = Math.max(p.iframe || 0, .3); p.vx = p.vy = 0; if (p.chan) p.chan = null; }
    const once = (k, at, fn) => { if (T >= at && !W.did[k]) { W.did[k] = 1; fn(); } };
    const X = { p, e, host, once, S, short: W.short,
      say: W.short ? () => {} : (s, h, who) => finSay(s, h, who || cfg.who),
      boss: (s, h) => { finSay(s, h, e ? bossOf(e).name : cfg.who); if (e) { bossVoice(e, 'roar', 1); roar(W, e, T, h); } },
      cam: (x, y, z, ease) => { G.finCam = { x, y, camZ: z, ease }; },
      // 컷: 장면 시각 T에 맞는 마지막 컷 [시작, x, y, 높이, 따라가는 빠르기]으로 카메라를 보내요
      shot: cuts => { let c = cuts[0]; for (const q of cuts) if (q && T >= q[0]) c = q; G.finCam = { x: c[1], y: c[2], camZ: c[3], ease: c[4] }; },
      // 쾅: 보스가 나타나는 한 방 — 위아래 큰 떨림·화면 흔들림·집중선·잠깐 멈춤·폰 진동
      hit: (x, y, z, k = 1) => { fsQuake('v', 5 + 5 * k, .55 + .35 * k, 9); G.shake = Math.max(G.shake, .25 + .2 * k); fsFocus(x, y, z, { life: .3 + .15 * k, al: .6 }); G.hitstop = Math.max(G.hitstop || 0, .05 * k); buzz(90 + 110 * k, .5 + .4 * k); },
      rumble: k => { G.shake = Math.max(G.shake, k); if (Math.random() < .08) buzz(40, k); } };
    if (W.key !== 'ordun' && W.me) { p.x = W.p0[0]; p.y = W.p0[1]; p.yaw = Math.atan2(W.y - p.y, W.x - p.x); p.walk = 0; }
    const sh0 = G.shake, q0 = G.camQuake, k0 = G.camKick;
    const fin = cfg.scene(W, T, dt, X);
    // 장면의 흔들림을 1.5배로(메뉴 「화면 흔들림」 세기는 그대로 따름)
    if (G.shake > sh0) G.shake = sh0 + (G.shake - sh0) * 1.5;
    if (G.camQuake && G.camQuake !== q0) G.camQuake.amp *= 1.5;
    if (G.camKick && G.camKick !== k0) G.camKick.a *= 1.5;
    camRig(W, T, p, e);
    if (fin) {
      W.ph = 'done'; G.finCam = null; finCut(false); const fc = document.getElementById('fincut'); if (fc) fc.classList.remove('bw');
      if (e && host) { Object.assign(e, { buried: 0, bwZ: 0, bwHide: false, bwStone: 0, bwFly: false, offstage: false, bwHold: false, yaw: Math.atan2(p.y - e.y, p.x - e.x) }); G.bossCall = e; }
    }
  }

  // ── 카메라·울림 (장면 공통) ──
  // 폰 진동·게임패드 떨림 (메뉴 「화면 흔들림」을 0으로 두면 폰 진동도 꺼요)
  function buzz(ms, k) { padRumble(Math.min(1, k), Math.min(1, k * .6), ms * 2); if (typeof TOUCHY === 'function' && TOUCHY() && navigator.vibrate && (!window.DISP || DISP.shake > 0)) try { navigator.vibrate(ms); } catch (er) {} }
  // 보스 한마디: 으르렁 떨림·집중선, 카메라가 보스 쪽으로 다가감(camRig)
  function roar(W, e, T, h) {
    fsQuake('v', 4, .7, 14); G.shake = Math.max(G.shake, .18); buzz(120, .6);
    if (!e.bwHide) { const z = (e.bwZ > 0 ? e.bwZ : 0) + 2.4; fsFocus(e.x, e.y, z, { life: .4, al: .5 }); W.punch = { t0: T, T: Math.min(1.8, (h || 1.8) * .9) }; }
  }
  // 장면 카메라 다듬기: 처음엔 누른 사람에게 머물렀다 천천히 장면으로 옮겨 가고(다시 볼 땐 바로), 보스가 말할 땐 보스 쪽으로 다가가요
  function camRig(W, T, p, e) {
    const fc = G.finCam; if (!fc) return;
    if (!W.short && T < .55 && W.me && !(fc.ease >= .1)) { fc.x = p.x; fc.y = p.y; fc.camZ = 1.3; fc.ease = .07; return; }
    if (!W.short && T < 1.7 && !fc.ease) fc.ease = .045;
    const P = W.punch;
    if (P && e && !e.bwHide && T - P.t0 < P.T) { const k = .62; fc.x = e.x + (fc.x - e.x) * (1 - k); fc.y = e.y + (fc.y - e.y) * (1 - k); fc.camZ = fc.camZ * (1 - k) + ((e.bwZ > 0 ? e.bwZ : 0) + 2.2) * k; fc.ease = .12; }
    else if (P && T - P.t0 < P.T + .8) fc.ease = Math.min(fc.ease || .09, .05);   // 다가갔다가 천천히 물러나요
  }

  // ── 그리기 (game.js draw, 몹 뒤) ──
  function draw() {
    if (!W) return;
    const q = P3(W.x, W.y, 1); if (q.sx < clipX0 - 600 || q.sx > clipX1 + 600 || q.sy < clipY0 - 500 || q.sy > clipY1 + 500) return;
    W.cfg.draw(W);
  }
  // 이름표 (game.js 이름표 그리기): 가까이 가면 「F: …」
  function label(want, p) {
    if (!W || W.ph !== 'idle' || !p || Math.hypot(W.x - p.x, W.y - p.y) > 13) return;
    const n = near(), cfg = W.cfg;
    const list = cfg.labels ? cfg.labels(W) : [[...cfg.labelAt(W), n ? n.text : cfg.near(W, { x: W.x, y: W.y }).text]];
    list.forEach((L, k) => {
      if (!L || Math.hypot(L[0] - p.x, L[1] - p.y) > 9) return;
      const hot = n && Math.hypot(n.x - L[0], n.y - L[1]) < .05, qq = P3(L[0], L[1], L[2]), [x, y] = toScreen(qq.sx, qq.sy);
      want.set('bwake' + k, { x, y, elite: true, text: `${hot ? 'F: ' : ''}${hot ? n.text : L[3]}` });
    });
  }
  window.BossWake = { setup, tick, draw, near, use, req, pkt, net, label, line, CFG, get on() { return !!(W && W.ph === 'pull'); }, get W() { return W; } };
})();
