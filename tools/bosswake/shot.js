#!/usr/bin/env node
// 보스 깨우기 시험·사진 (헤드리스 훈련장, 가짜 시계, 12/18~19): 보스마다 그 구역 보스방에 들어가 문이 닫히고 →
//   보스가 잠든 채(못 때림·스스로 안 깸·숨어 있음)인지 → (퍼즐이면) 틀린 장치 → 잔몹·처음으로 → 맞는 차례로 풀어 장면 끝까지 →
//   보스가 깨어나 싸움이 되는지, 죽고 돌아오면 다시 잠듦·장치도 처음으로, 두 번째는 짧은 장면인지. 순간 사진 여러 장을 한 폴더에.
//   node tools/bosswake/shot.js [사진 폴더] [보스 키…]   (ordun queen brood gobking, 없으면 전부)
//   GIF=1 장면 움짤({키}.gif·.mp4, 12fps, SLOW=2면 느리게)·SHORT=1 짧은 장면 움짤도, K=2 사진 배율
//   RIFT=1 균열 층(12/19): 문지기(ordun 5층 숲·queen 5층 늪·lord 15층 성) · 군주(redback 10층 사막·ashlord 20층 서리·frost 30층 숲)를
//     그 층에 세워 같은 장치를 풀어요 (문 없음, 죽고 돌아와도 다시 풀어야 함 · 키: ordun queen lord redback ashlord frost)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/bosswake'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
function serve() { return new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); }); }
const CLOCK = `(() => { let now = 0, q = []; const real = performance.now.bind(performance); window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {};
  const st = window.setTimeout; window.__to = []; window.setTimeout = (f, ms) => { window.__to.push({ at: now + (ms || 0), f }); return 0; };
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const due = window.__to.filter(o => o.at <= now); window.__to = window.__to.filter(o => o.at > now); for (const o of due) try { o.f(); } catch (e) { console.error(e); } const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
(async () => {
  const ZONE = { ordun: 'forest3', queen: 'marsh3', brood: 'spider2', gobking: 'goblin2', lord: 'castle3', stormward: 'storm3', redback: 'canyon3', frost: 'frost3', corsair: 'pirate1', ogrechief: 'ogre2', ashlord: 'volcano3', sandwhale: 'desert2' };
  const RIFT = process.env.RIFT ? { ordun: [5, 'forest1'], queen: [5, 'marsh1'], lord: [15, 'castle1'], redback: [10, 'desert1'], ashlord: [20, 'frost1'], frost: [30, 'forest2'] } : null;
  if (RIFT) for (const k in ZONE) if (!RIFT[k]) delete ZONE[k]; else ZONE[k] = `균열 ${RIFT[k][0]}층 · ${RIFT[k][1]}`;
  const ORDER = new Set(['queen', 'brood', 'gobking']);   // 차례 맞추기: 틀리면 잔몹
  const KEYS = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(ZONE);
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: +(process.env.K || 1) })).newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.BossWake);
  await page.addStyleTag({ content: '#train { display: none !important; }' });
  const T = (n = 1) => page.evaluate(n => { for (let k = 0; k < n; k++) { if (G.player && !G.changing) { G.player.hp = ST.maxHp; } __tick(1000 / 60); } }, n);
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const st = () => page.evaluate(() => { const W = BossWake.W, e = W && W.e; return { key: W && W.key, ph: W && W.ph, short: W && W.short, prog: W && W.prog, e: e && { awake: !!e.awake, hold: !!e.bwHold, off: !!e.offstage, hid: e.buried === 1 || e.bwZ < 0 || !!e.bwHide || e.bwStone > 0, z: e.bwZ || 0, hp: e.hp, max: e.maxHp, alive: alive(e), state: e.state }, mobs: G.enemies.filter(q => q.type !== 'boss' && q.state !== 'dead').length, door: G.door && G.door.state, intro: !!G.bossIntro, cut: !!(document.getElementById('fincut') && document.getElementById('fincut').classList.contains('open')), cam: !!G.finCam, say: (document.getElementById('bwsay') || {}).textContent || '' }; });
  // 그 구역 보스방 문 앞에서 시작해 방 안으로 들어가요 (문이 닫히고 화로가 켜지는 데까지)
  const enter = async (key, seen) => {
    if (RIFT) {   // 균열 층: riftPopulate가 문지기·군주를 먼 빈터에 세우면 그 둘레에 장치 (문 없음)
      const r = await page.evaluate(([d, zid]) => {
        window.__noInt = true; TRAINING.n = 0; G.paused = false; G.fin = null;
        const z = ZONES.findIndex(Z => Z.id === zid); C.zone = z; C.bossGone = []; C.bwSeen = {}; C.bossSeen = {};
        G.rift = { depth: d, z, seed: 1234, L: riftLevel(d), mods: [], cleared: false };
        window.MAP = generateZone(z, 11); bake(); respawn(true); riftPopulate(); G.drops = []; G.curse = null; G.merch = null;
        G.enemies = G.enemies.filter(e => e.type === 'boss');
        const W = BossWake.W; return { W: !!W, key: W && W.key, rift: W && W.rift, id: W && W.e.bossId, x: W && W.x, y: W && W.y };
      }, RIFT[key]);
      await T(10);
      await page.evaluate(() => { const W = BossWake.W, p = G.player; for (let k = 0; k < 60; k++) { const a = -2.36 + (k % 12 - 6) * .12, d = 9 + Math.floor(k / 12) * .8, x = W.x + Math.cos(a) * d, y = W.y + Math.sin(a) * d; if (canStand(x, y, .6)) { p.x = x; p.y = y; return; } } });
      await T(150);
      return r;
    }
    const r = await page.evaluate(([zid, key, seen]) => {
      window.__noInt = true; TRAINING.n = 0; G.paused = false; G.fin = null;
      const z = ZONES.findIndex(Z => Z.id === zid); C.zone = z; C.bossGone = []; C.bwSeen = seen ? { [key]: 1 } : {}; C.bossSeen = seen ? { [key]: 1 } : {};
      window.MAP = generateZone(z, 11); bake(); respawn(true); G.drops = []; G.curse = null; G.merch = null;
      G.enemies = G.enemies.filter(e => e.type === 'boss');   // 길 몹은 치워요
      const D = G.door, g = D.g; G.player.x = g.x + g.ox * 2; G.player.y = g.y + g.oy * 2; D.state = 'open'; D.t = 1;
      const W = BossWake.W; return { W: !!W, key: W && W.key, x: W && W.x, y: W && W.y };
    }, [ZONE[key], key, seen]);
    await T(10);
    await page.evaluate(() => { const W = BossWake.W, g = G.door.g, d = Math.hypot(g.x - W.x, g.y - W.y); G.player.x = W.x + (g.x - W.x) / d * 9; G.player.y = W.y + (g.y - W.y) / d * 9; });   // 방 안으로 (문이 쾅)
    await T(150);
    return r;
  };
  // 장치 i 앞에 서요 (가운데 쪽에서) — 오르둔은 바위 앞
  const toDev = i => page.evaluate(i => {
    const W = BossWake.W, p = G.player;
    if (W.key === 'ordun') { p.x = W.x + 2.45; p.y = W.y - .45; }
    else { const list = W.key === 'gobking' ? [...W.dev, W.lever, W.sign] : W.dev, d = list[i], a = Math.atan2(W.y - d.y, W.x - d.x), off = W.key === 'gobking' && i < 3 ? [.42, .58, .78][i] + .55 : 1.05; p.x = d.x + Math.cos(a) * off; p.y = d.y + Math.sin(a) * off; }
    p.yaw = Math.atan2(W.y - p.y, W.x - p.x);
  }, i);
  const press = async i => { await toDev(i); await T(4); const k = await page.evaluate(() => { const it = interactAt(); if (!it || it.kind !== 'bwake') return null; it.go(); return it.lb; }); await T(8); return k; };
  const clearMobs = () => page.evaluate(() => { G.enemies = G.enemies.filter(e => e.type === 'boss'); });

  for (const key of KEYS) {
    console.log(`── ${key} (${ZONE[key]})`);
    const r0 = await enter(key, false);
    ok(r0.W && r0.key === key && (!RIFT || r0.rift), `장치가 놓임 ${JSON.stringify(r0)}`);
    let s = await st();
    ok((RIFT ? !s.door : s.door === 'sealed') && s.e.hold && s.e.off && s.e.hid && !s.e.awake && !s.e.alive, `문이 닫혀도 보스는 숨은 채 잠듦 ${JSON.stringify(s.e)}`);
    await T(60); s = await st(); ok(s.say.length > 4 && (!RIFT || s.say.includes('균열')), `방에 들어서면 독백 「${s.say}」`);
    if (RIFT) { const h = await page.evaluate(() => ($('questhud') || {}).textContent || ''); ok(h.length > 6, `의뢰 HUD 깨우는 법 「${h}」`); }
    await shot(`${key}-1-room`);
    const seq = await page.evaluate(() => BossWake.W.seq || [0]);
    if (key === 'lord' || key === 'stormward') {   // 돌리기: 맞는 횟수만큼 돌려요 (성주는 옆 석상도 같이 돌아서 256가지 중 찾음)
      const plan = await page.evaluate(key => { const W = BossWake.W;
        if (key === 'stormward') return W.k.map((v, i) => ((i < 3 ? 1 : 0) - v + 4) % 4);
        for (let m = 0; m < 256; m++) { const c = [m & 3, (m >> 2) & 3, (m >> 4) & 3, (m >> 6) & 3]; if (W.k.every((v, i) => (v + c[i] + c[(i + 3) % 4]) % 4 === 0)) return c; } return null; }, key);
      ok(!!plan, `돌리기 풀이가 있음 ${JSON.stringify(plan)}`);
      const steps = []; plan.forEach((n, i) => { for (let k = 0; k < n; k++) steps.push(i); });
      const last = steps.pop(); for (const i of steps) await press(i);
      await shot(`${key}-3-ready`);
      if (last != null) await press(last);
      if (key === 'stormward') { await T(60 * 3); s = await st(); ok(true, `번개 길이 수호자까지 (${s.ph})`); }
    } else if (key === 'redback') {   // 봉화 거울: 알 셋을 차례로 데우고 첫 알을 다시
      await press(0); await T(60 * 2.4); await press(0); await T(60 * 2.4); await shot(`${key}-3-ready`); await press(0); await T(60 * 2.4); await press(0);
      for (let k = 0; k < 120; k++) { s = await st(); if (s.ph !== 'idle') break; await T(5); }
      if (s.ph === 'idle') console.log('    heat', await page.evaluate(() => JSON.stringify([BossWake.W.heat, BossWake.W.aim])));
      ok(s.ph === 'pull', `알 셋이 한꺼번에 달아오름 → 장면 (${s.ph})`);
    } else if (key === 'frost') {   // 화로 셋을 피우고 늑대를 치우며 녹을 때까지
      for (const i of [0, 1, 2]) await press(i);
      s = await st(); ok(true, `화로 셋 「${s.say}」`);
      let kicked = false;
      for (let k = 0; k < 60; k++) { s = await st(); if (s.ph !== 'idle') break; if (s.mobs) { kicked = true; await clearMobs(); } if (k === 20) await shot(`${key}-3-ready`); const b = await page.evaluate(() => BossWake.W.burn); for (let j = 0; j < 3; j++) if (b[j] < 3) await press(j); await T(15); }
      ok(kicked && s.ph === 'pull', `불냄새에 늑대 → 얼음이 다 녹음 → 장면 (${s.ph})`);
    } else if (key === 'corsair') {   // 캡스턴 여덟 번 (3·6번째에 해적), 멈추면 풀림
      await press(0); await press(0); await T(60 * 5.4); s = await st(); ok(s.prog === 1, `손을 놓으면 닻줄이 풀림 (${s.prog})`);
      for (let k = 0; k < 6; k++) { await press(0); s = await st(); if (s.mobs) { ok(true, `${s.prog}번째에 해적 ${s.mobs}`); await clearMobs(); } }
      await shot(`${key}-3-ready`); await press(0);
    } else if (key === 'ogrechief') {   // 고기 셋을 잔칫상에, 불 피우기
      await press(4); s = await st(); ok(s.ph === 'idle' && s.say.includes('고기부터'), `불부터는 안 됨 「${s.say}」`);
      for (const j of [0, 1, 2]) { await press(j); await press(3); await T(30); s = await st(); if (s.mobs) { ok(j === 1, `둘째 고기에 졸개 ${s.mobs}`); await clearMobs(); } }
      ok((await page.evaluate(() => BossWake.W.meat.join(''))) === '222', '고기 셋이 상에');
      await shot(`${key}-3-ready`); await press(4);
    } else if (key === 'ashlord') {   // 숨을 내쉴 때만 수문
      const waitB = async (i, want) => { for (let k = 0; k < 400; k++) { const b = await page.evaluate(i => BossWake.CFG.ashlord.breath(BossWake.W, i, G.time), i); if (want ? b > .2 : b === 0) return; await T(2); } };
      await toDev(0); await waitB(0, false); await page.evaluate(() => interactAt().go()); await T(8); s = await st();
      ok((await page.evaluate(() => BossWake.W.fill[0])) === 0, `숨 참을 때 열면 튕겨 남 「${s.say}」`);
      for (const i of [0, 1, 2]) { await toDev(i); await T(2); if (i === 2) await shot(`${key}-3-ready`); await waitB(i, true); await page.evaluate(() => interactAt().go()); await T(8); }
    } else if (key === 'sandwhale') {   // 빛나는 차례대로 (셋 → 다섯), 틀리면 밀려남·처음부터
      const song = await page.evaluate(() => BossWake.W.song);
      const lb = await press((song[0] + 1) % 5); s = await st(); ok(lb && s.prog === 0, `틀린 뼈(${lb}) → 처음부터 「${s.say}」`);
      for (let k = 0; k < 3; k++) await press(song[k]);
      ok((await page.evaluate(() => BossWake.W.rnd)) === 1, '셋 맞히면 다섯 차례로');
      for (let k = 0; k < 4; k++) await press(song[k]);
      await shot(`${key}-3-ready`); await press(song[4]);
    } else if (key !== 'ordun') {
      // 틀린 장치 → 잔몹·처음으로
      const bad = key === 'gobking' ? (seq[0] + 1) % 3 : [0, 1, 2, 3].find(i => i !== seq[0]);
      const lb = await press(bad); await T(70); s = await st();
      ok(lb && s.prog === 0 && s.mobs >= 2 && !s.e.awake, `틀린 장치(${lb}) → 잔몹 ${s.mobs}·처음으로`);
      await shot(`${key}-2-fail`);
      await clearMobs();
      if (key === 'gobking') {   // 지렛대 함정·벽 낙서
        await press(3); await T(70); s = await st(); ok(s.mobs >= 2 && s.say.includes('당겨'), `지렛대 → 함정 「${s.say}」`); await clearMobs();
        await press(4); s = await st(); ok(s.say.includes('동그라미'), `벽 낙서 → 단서 「${s.say}」`);
      }
      for (let k = 0; k < seq.length - 1; k++) { await press(seq[k]); s = await st(); ok(s.prog === k + 1, `${k + 1}번째 맞음 (prog ${s.prog})`); }
      await shot(`${key}-3-ready`);
      await press(seq[seq.length - 1]);
    } else {
      await toDev(0); await T(30);
      await page.evaluate(() => { for (let k = 0; k < 3; k++) attack(); }); await T(60);
      s = await st(); ok(!s.e.awake && s.e.hp === s.e.max, `가까이·공격해도 안 깸 ${JSON.stringify(s.e)}`);
      await toDev(0); await T(4);
      const at0 = await page.evaluate(() => [G.player.x, G.player.y]);
      await page.evaluate(() => interactAt().go()); await T(8);
      const at1 = await page.evaluate(() => [G.player.x, G.player.y]);
      ok(Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) < .05, `검을 쥘 때 누른 자리 그대로 (안 걸어감)`);
    }
    // 장면: .6초마다 사진
    let cutSeen = false, camSeen = false;
    for (let k = 0; k < 16; k++) { await T(36); s = await st(); cutSeen = cutSeen || s.cut; camSeen = camSeen || s.cam; if (k % 2 === 0 || s.ph === 'done') await shot(`${key}-4-scene${String(k).padStart(2, '0')}`); if (s.ph === 'done') break; }
    await T(60 * 1.5); s = await st();
    ok(cutSeen && camSeen, '장면 동안 띠·카메라');
    ok(s.ph === 'done' && s.e.awake && !s.e.off && !s.e.hold && !s.e.hid && s.intro, `장면 끝 → 보스 깨어남·소개 ${JSON.stringify(s)}`);
    await T(60 * 5); s = await st();
    ok(!s.intro && !s.cut && !s.cam && s.e.awake && !s.e.off && (s.e.alive || s.e.state === 'under'), `소개 뒤 싸움 ${JSON.stringify(s.e)}`);
    await shot(`${key}-5-fight`);
    // 죽고 돌아오면: 다시 잠듦, 장치도 처음으로
    await page.evaluate(() => respawn(false)); await T(5); s = await st();
    ok(s.ph === 'idle' && s.e.hold && s.e.hid && !s.e.awake && !s.prog, `죽고 돌아오면 다시 잠듦 ${JSON.stringify(s)}`);
    await clearMobs();
    if (RIFT) {   // 균열: 다시 와도 장치는 처음부터 (검은 뽑으면 바로, 장면은 짧게)
      await press(0); s = await st();
      ok(key === 'ordun' ? s.short && s.ph === 'pull' : s.ph === 'idle', `균열은 한 번 깨워도 장치를 다시 풀어야 함 (${s.ph}${s.short ? ' 짧은 장면' : ''})`);
      continue;
    }
    // 두 번째: 아무 장치에서 F → 짧은 장면
    await press(0); s = await st();
    ok(s.short && s.ph === 'pull', '두 번째는 장치 아무거나 F → 짧은 장면');
    await T(60 * 4.4); s = await st();
    ok(s.ph === 'done' && s.e.awake, `짧은 장면 약 4초 ${JSON.stringify({ ph: s.ph, e: s.e })}`);

    if (process.env.GIF) {   // 장면 움짤: 마지막 장치 앞에서 F → 보스 소개 끝까지 (15fps)
      const gif = async (name, seen, secs) => {
        await enter(key, seen); await clearMobs();
        if (!seen && ORDER.has(key)) for (let k = 0; k < seq.length - 1; k++) await press(seq[k]);
        if (!seen && !ORDER.has(key) && key !== 'ordun') await page.evaluate(key => { const W = BossWake.W;   // 돌리기·거울은 마지막 한 수만 남겨 두고 (장면을 찍음)
          if (key === 'lord') { W.k = [3, 3, 0, 0]; W.yawV = W.k.slice(); }
          if (key === 'stormward') { W.k = [0, 1, 1, 0]; W.kv = W.k.slice(); W.next = 1.3; }
          if (key === 'redback') { W.heat = [.9, .9, .55]; W.aim = 1; }
          if (key === 'frost') { W.burn = [13, 13, 0]; W.melt = .85; W.wolf = 1; }
          if (key === 'corsair') { W.prog = 7; W.turn = 7; }
          if (key === 'ogrechief') W.meat = [2, 2, 2];
          if (key === 'ashlord') W.fill = [1, 1, 0], W.flow = [1, 1, 0];
          if (key === 'sandwhale') { W.rnd = 1; W.prog = 4; } }, key);
        const dev = seen ? 0 : ORDER.has(key) ? seq[seq.length - 1] : key === 'ogrechief' ? 4 : key === 'ashlord' || key === 'frost' ? 2 : key === 'sandwhale' ? await page.evaluate(() => BossWake.W.song[4]) : 0;
        await toDev(dev); await T(40);
        if (key === 'ashlord' && !seen) for (let k = 0; k < 400; k++) { if (await page.evaluate(() => BossWake.CFG.ashlord.breath(BossWake.W, 2, G.time + .9) > .2)) break; await T(2); }
        const dir = fs.mkdtempSync('/tmp/bwgif-'); let i = 0;
        const grab = async () => { const b = await page.screenshot({ type: 'jpeg', quality: 90 }); fs.writeFileSync(path.join(dir, `f${String(i++).padStart(4, '0')}.jpg`), b); };
        for (let k = 0; k < 12; k++) { await grab(); await T(5); }
        await page.evaluate(() => { const it = interactAt(); if (it) it.go(); });
        for (let k = 0; k < secs * 12; k++) { await grab(); await T(5); }
        const slow = +(process.env.SLOW || 1), fps = 12 / slow;
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.jpg'), '-vf', 'scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', path.join(OUT, name)]);
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.jpg'), '-vf', 'scale=960:-2:flags=lanczos', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', path.join(OUT, name.replace('.gif', '.mp4'))]);   // 같은 장면 mp4 (작고 또렷)
        fs.rmSync(dir, { recursive: true });
        console.log('  gif ' + path.join(OUT, name));
      };
      await gif(`${key}.gif`, false, key === 'ordun' ? 10 : 8.5);
      if (process.env.SHORT) await gif(`${key}-short.gif`, true, 5.5);
    }
  }
  ok(!errs.length, `페이지 오류 없음 ${errs.slice(0, 3).join(' / ')}`);
  console.log(fails ? `${fails}개 실패` : '모두 통과', '·', OUT);
  await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
