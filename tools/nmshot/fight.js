#!/usr/bin/env node
// 악몽 보스 싸움 시험 (헤드리스 훈련장, 가짜 시계): 둥지를 만들고 패턴을 하나씩 걸어 예고 순간 게임 화면을 찍고,
// 주인공이 가만히 서 있으면 죽는지(판정)·피하면 사는지·전멸하면 입구에서 다시인지·30분·이번 주 3번을 확인해요.
//   node tools/nmshot/fight.js out-dir [패턴…]     (패턴 기본: slam whip sweep devour erupt beam gaze rings chain seal)
//   SHOT=0 이면 사진 없이 판정만 · AT=0.6 예고 몇 % 순간에 찍을지 · PERF=1 바닥 칠하기 시간
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/json' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
const CLOCK = `(() => {
  let now = 0, q = []; const real = performance.now.bind(performance);
  window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
(async () => {
  const out = process.argv[2] || '/tmp/nmfight', SHOT = process.env.SHOT !== '0', AT = +(process.env.AT || .6);
  const LIST = process.argv.slice(3).length ? process.argv.slice(3) : ['slam', 'whip', 'sweep', 'devour', 'erupt', 'beam', 'gaze', 'rings', 'chain', 'seal'];
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Nightmare);
  const T = (n = 1) => page.evaluate(n => { for (let k = 0; k < n; k++) __tick(1000 / 60); }, n);
  const info = await page.evaluate(() => {
    window.__noInt = true; TRAINING.n = 0;
    const z = ZONES.findIndex(Z => Z.nm); C.zone = z; window.MAP = generateZone(z, 7);
    bake(); G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true); respawn(true, Nightmare.entry()); G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const e = G.enemies.find(q => q.nm);
    return { z, n: G.enemies.length, boss: !!e, hp: e && e.maxHp, VW, VH };
  });
  console.log('nest', info);
  await T(30);
  // 깨우기: 투기장 안으로 걸어 들어가요
  await page.evaluate(() => { const A = MAP.nm; G.player.x = A.x - 9; G.player.y = A.y + 1; });
  await T(10);
  await page.evaluate(() => { if (G.bossIntro) bossIntroEnd(); });
  await T(200);
  const st0 = await page.evaluate(() => { const e = G.enemies.find(q => q.nm); return { state: e.state, awake: e.awake, run: Nightmare._t.RUN(), left: Nightmare.left(), over: G.over }; });
  console.log('awake', JSON.stringify(st0));
  const res = {};
  for (const id of LIST) {
    // 보스가 스스로 고르지 않게 쿨을 길게, 이전 패턴은 치워요
    const r = await page.evaluate(id => {
      const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e), A = MAP.nm;
      for (const c of F.casts.slice()) c.dead = true; F.casts = []; F.seal = null; e.nmPose = null; e.nmTent = {}; e.nmBusy = {};
      F.cd = 999; e.state = 'idle'; e.hp = e.maxHp * .5; F.gate = 1; G.over = false; G.player.hp = ST.maxHp;
      G.player.x = A.x - 8.5; G.player.y = A.y + 2.5; G.player.yaw = Math.atan2(A.y - G.player.y, A.x - G.player.x);
      window.__deaths = []; Nightmare._god = (n, k) => window.__deaths.push(k ? `${n} ${Math.round(k * 100)}%` : n);
      if (id === 'seal') { Nightmare._t.startSeal(e, F, 12345); return { end: 6 }; }
      Nightmare._t.begin(e, [id], 1);
      const c = F.casts[F.casts.length - 1];
      return { end: c.end, waves: c.W.length, first: c.W.length ? Math.min(...c.W.map(w => w.at)) : c.chain ? c.chain.at : 1 };
    }, id);
    // 예고 순간 사진
    const tShot = Math.max(.25, (r.first || 1.2) * AT);
    await T(Math.round(tShot * 60));
    if (SHOT) await page.screenshot({ path: path.join(out, `${id}.png`) });
    if (process.env.PERF === '1') {
      const ms = await page.evaluate(() => { const t0 = __real(); for (let k = 0; k < 20; k++) draw(); return (__real() - t0) / 20; });
      console.log(`  ${id}: draw ${ms.toFixed(2)}ms`);
    }
    await T(Math.round(((r.end || 6) - tShot + .3) * 60));
    const d = await page.evaluate(() => window.__deaths.slice());
    res[id] = { ...r, deaths: d };
    console.log(`${id}: ${JSON.stringify(res[id])}`);
  }
  // 피하기: 혼자 사슬 — 앵커에서 멀리 달아나면 살아요
  const chainOk = await page.evaluate(() => {
    const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e), A = MAP.nm;
    for (const c of F.casts.slice()) c.dead = true; F.casts = []; F.seal = null; window.__deaths = [];
    G.player.x = A.x - 2.5; G.player.y = A.y + 10;
    Nightmare._t.begin(e, ['chain'], 1); const c = F.casts[0], an = c.chain.anchor;
    // 닻에서 멀어지게 투기장 둘레(반지름 12.5)를 따라 달려요
    for (let t = 0; t < 4.4; t += 1 / 60) {
      if (Math.hypot(G.player.x - an[0], G.player.y - an[1]) < 13.6) { const a = Math.atan2(G.player.y - A.y, G.player.x - A.x) - .35, dx = A.x + Math.cos(a) * 12.5 - G.player.x, dy = A.y + Math.sin(a) * 12.5 - G.player.y, m = Math.hypot(dx, dy); if (m > .15) { const v = Math.min(m, 6 / 60); moveBy(G.player, dx / m * v, dy / m * v, .4); } }
      __tick(1000 / 60);
    }
    for (let k = 0; k < 60; k++) __tick(1000 / 60);
    return { deaths: window.__deaths.slice(), d: Math.hypot(G.player.x - an[0], G.player.y - an[1]) };
  });
  console.log('chain dodge', JSON.stringify(chainOk));
  // 봉인: 혼자 둘을 차례로 밟으면 깨져요
  const sealOk = await page.evaluate(() => {
    const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e);
    for (const c of F.casts.slice()) c.dead = true; F.casts = []; F.seal = null; F.gate = 0; e.hp = e.maxHp * .65; e.state = 'idle';
    Nightmare._t.startSeal(e, F, 777); const S0 = F.seal;
    G.player.x = S0.pts[0][0]; G.player.y = S0.pts[0][1]; for (let k = 0; k < 6; k++) __tick(1000 / 60);
    G.player.x = S0.pts[1][0]; G.player.y = S0.pts[1][1]; for (let k = 0; k < 6; k++) __tick(1000 / 60);
    return { broke: !F.seal, state: e.state, vuln: e.vulnK, hp: e.hp / e.maxHp };
  });
  console.log('seal break', JSON.stringify(sealOk));
  // 강타는 진짜로 맞으면 최대 체력 비율만큼 깎이고(안 죽음), 구르기 무적이면 피해요
  const hitOk = await page.evaluate(() => {
    const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e), A = MAP.nm, P = G.player; Nightmare._god = null;
    const one = (id, roll) => {
      for (const c of F.casts.slice()) c.dead = true; F.casts = []; F.seal = null; F.gate = 1; G.over = false; P.hp = ST.maxHp; P.iframe = 0;
      P.x = A.x - 8.5; P.y = A.y + 2.5; Nightmare._t.begin(e, [id], 0); const c = F.casts[F.casts.length - 1], at = Math.min(...c.W.map(w => w.at));
      let fr = 0; while (c.t < at + .05 && fr++ < 600) { if (roll && at - c.t < .2) P.iframe = Math.max(P.iframe, .42); __tick(1000 / 60); }
      const r = { id, hp: +(P.hp / ST.maxHp).toFixed(2), over: G.over }; G.over = false; P.hp = ST.maxHp; return r;
    };
    return [one('slam'), one('slam', true), one('whip')];
  });
  console.log('hits', JSON.stringify(hitOk));
  // 전멸 → 입구에서 다시 (보스도 처음부터), 시계는 계속
  const wipe = await page.evaluate(() => {
    Nightmare._god = null;
    const e = G.enemies.find(q => q.nm), before = Nightmare._t.RUN().end;
    e.hp = e.maxHp * .4; G.player.hp = 0; G.over = true;
    for (let k = 0; k < 60 * 3.5; k++) __tick(1000 / 60);
    const A = Nightmare.entry();   // 둥지 던전: 깨진 봉인문 바로 안쪽 (12/13)
    return { over: G.over, atEntry: Math.hypot(G.player.x - A[0], G.player.y - A[1]) < 4.5, bossHp: e.hp / e.maxHp, state: e.state, sameEnd: Nightmare._t.RUN().end === before };
  });
  console.log('wipe', JSON.stringify(wipe));
  // 이번 주 3번
  const week = await page.evaluate(() => { C.nmWk = null; const a = Nightmare.left(); Nightmare._t.spend(); Nightmare._t.spend(); const b = Nightmare.left(); Nightmare._t.spend(); const c = Nightmare.left(), d = Nightmare._t.spend(); return { a, b, c, d }; });
  console.log('week', JSON.stringify(week));
  // 판 시간(60분)이 다 되면 마을로
  const tu = await page.evaluate(() => { Nightmare._t.RUN().end = Date.now() - 1; for (let k = 0; k < 120; k++) __tick(1000 / 60); return { changing: !!G.changing, zone: C.zone }; });
  console.log('time up', JSON.stringify(tu));
  if (SHOT) await page.screenshot({ path: path.join(out, 'timeup.png') });
  console.log(errs.length ? `ERRORS ${errs.length}` : 'no page errors');
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
