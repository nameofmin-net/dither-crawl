#!/usr/bin/env node
// 마지막 보스 연출 시험(헤드리스 훈련장, 가짜 시계, 12/13): 마지막 보스(틈을 지키는 것)의 흐름(쓰러지는 척 → 용 → 참모습)과 엔딩이
// 이야기 마지막 장을 맡아 하는 중일 때만 나오는지. 1) 마지막 장을 아직 안 맡음 → 보통 보스처럼 쓰러지고 보상만, 엔딩·조각 연출 없음, 먼저 잡아 둔 처치로 맡자마자 건네기 안 뜸
// 2) 이야기 끝난 뒤 다시 잡기 3) 균열 층(일부러 세운 마지막 보스) 4) 협동 방장 쪽: 친구만 마지막 장이면 흐름은 돌되 띠·대사·카메라 없이, 방장 엔딩 없음 5) 마지막 장 중: 전부 → 엔딩 창·마을·이야기 끝
//   node tools/finale/test.js [저장소 폴더] [사진 폴더]      (협동 두 창은 node tools/coop/test.js 9번)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..'));
const OUT = process.argv[3] || '/tmp/finale'; fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
function serve() { return new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); }); }
const CLOCK = `(() => { let now = 0, q = []; const real = performance.now.bind(performance); window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {};
  const st = window.setTimeout; window.__to = []; window.setTimeout = (f, ms) => { window.__to.push({ at: now + (ms || 0), f }); return 0; };
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const due = window.__to.filter(o => o.at <= now); window.__to = window.__to.filter(o => o.at > now); for (const o of due) try { o.f(); } catch (e) { console.error(e); } const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
(async () => {
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.finaleKill);
  const T = (n = 1) => page.evaluate(n => { for (let k = 0; k < n; k++) { if (G.player && !G.changing) { G.player.hp = ST.maxHp; G.player.iframe = Math.max(G.player.iframe || 0, .2); } __tick(1000 / 60); if (G.bossIntro) bossIntroEnd(); } }, n);
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  // 틈의 중심으로, 퀘스트 상태 st, 균열 층이면 rift
  const setup = (st, rift) => page.evaluate(([st, rift]) => {
    window.__noInt = true; TRAINING.n = 0; G.ending = null; G.endingAt = 0; G.fin = null; G.finCk = null; G.shardFx = null; G.paused = false;
    const z = ZONES.findIndex(Z => Z.boss === 'rift'); C.zone = z;
    C.story = { ch: STORY.length - 1, on: st === 'on' }; C.cleared = 0; C.bossKillsBy = {}; C.bossGone = [];
    G.rift = rift ? { depth: 7, z, seed: 5, L: 50, mods: [], cleared: false } : null;
    window.MAP = generateZone(z, 11); bake(); respawn(true);
    if (rift) { const boss = G.enemies.find(e => e.bossId === 'rift'); const at = boss ? [boss.x, boss.y] : [G.player.x + 3, G.player.y];
      riftPopulate(); spawnEnemy('boss', at[0], at[1], 50); Object.assign(G.enemies[G.enemies.length - 1], { kind: 'rift', r: 1.6, state: 'chase', bossId: 'rift' }); }   // 균열 층에 일부러 세워 봐요
    G.drops = []; G.curse = null; G.merch = null;
    const e = G.enemies.find(q => q.bossId === 'rift'); G.player.x = e.x - 3; G.player.y = e.y; e.awake = true;
    return { z, zone: ZONES[z].id, boss: !!e };
  }, [st, rift]);
  const killBoss = (pick = 'rift') => page.evaluate(pick => { const e = G.enemies.find(q => pick === 'dragon' ? q.kind === 'dragon' && q.state !== 'dead' : q.bossId === 'rift' && q.state !== 'dead'); if (!e) return null; e.hp = 0; killEnemy(e); return { state: e.state, offstage: !!e.offstage, trueForm: !!e.trueForm }; }, pick);
  const snap = () => page.evaluate(() => ({ fin: G.fin ? G.fin.ph : null, see: G.fin ? !!G.fin.see : null, cut: !!(document.getElementById('fincut') && document.getElementById('fincut').classList.contains('open')), endingAt: !!G.endingAt, ending: !!G.ending, cleared: C.cleared | 0, ch: C.story.ch, on: C.story.on, kills: JSON.stringify(C.bossKillsBy), dragon: !!G.enemies.find(e => e.kind === 'dragon' && e.state !== 'dead'), shard: !!G.shardFx, town: !!MAP.town, endEl: !!document.getElementById('ending'), ready: storyState().ready, gone: (C.bossGone || []).length, drops: G.drops.length, over: !!G.over }));
  const LAST = await page.evaluate(() => STORY.length - 1);

  console.log('1) 퀘스트 없음 (마지막 장, 아직 안 맡음)');
  console.log('  ', JSON.stringify(await setup('off')));
  let r = await killBoss(); await T(20); let s = await snap();
  ok(r.state === 'dead' && !r.offstage, `첫 모습이 그대로 쓰러짐 ${JSON.stringify(r)}`);
  ok(!s.fin && !s.cut, '쓰러지는 척·용 연출 없음');
  ok(s.kills.includes('"rift":1') && s.drops > 0, `보스 보상은 그대로 (처치 기록 ${s.kills}, 바닥 ${s.drops})`);
  await T(60 * 8); s = await snap();
  ok(!s.ending && !s.endingAt && !s.endEl && !s.town && s.cleared === 0, `엔딩 없음·마을로 안 감 ${JSON.stringify({ ending: s.ending, town: s.town, cleared: s.cleared })}`);
  ok(!s.shard, '조각 연출 없음');
  await page.evaluate(() => { C.story.on = true; }); s = await snap();
  ok(!s.ready, '먼저 잡아 둔 처치로 맡자마자 「조각 건네기」가 뜨지 않음');

  console.log('2) 다시 잡기 (이야기 끝난 뒤)');
  await setup('off'); await page.evaluate(() => { C.story = { ch: STORY.length, on: false }; });
  r = await killBoss(); await T(60 * 8); s = await snap();
  ok(r.state === 'dead' && !s.fin && !s.ending && !s.town && !s.endEl, `보통 보스처럼 ${JSON.stringify({ r, fin: s.fin, town: s.town })}`);

  console.log('3) 균열 층 (틈의 중심 층에 일부러 세운 마지막 보스, 퀘스트 있음)');
  console.log('  ', JSON.stringify(await setup('on', true)));
  r = await killBoss(); await T(60 * 8); s = await snap();
  ok(r.state === 'dead' && !s.fin && !s.cut && !s.ending && !s.endingAt && !s.town && s.cleared === 0 && s.on, `균열에선 연출·엔딩 없음 ${JSON.stringify({ r, fin: s.fin, ending: s.ending, town: s.town, on: s.on })}`);
  await page.evaluate(() => { G.rift = null; });

  console.log('4) 친구만 마지막 장 (협동 방장 쪽): 흐름은 돌되 띠·대사 없이, 엔딩은 없음');
  await setup('off');
  await page.evaluate(() => { window.__fq = finalQuestOn; window.__pf = Coop.peerFinal; Coop.peerFinal = () => true; });
  // Coop.on은 거짓이라 finaleOn의 친구 갈래를 직접: finalQuestOn은 그대로(거짓), finaleOn만 참이 되게
  await page.evaluate(() => { const on = Object.getOwnPropertyDescriptor(Coop, 'on'); window.__onD = on; Object.defineProperty(Coop, 'on', { get: () => !!window.__fakeOn, configurable: true }); });
  r = await page.evaluate(() => { const e = G.enemies.find(q => q.bossId === 'rift'); e.hp = 0; window.__fakeOn = true; const k = finaleKill(e); window.__fakeOn = false; if (!k) killEnemy(e); return { k, state: e.state, offstage: !!e.offstage }; });
  s = await snap();
  ok(r.k && r.offstage && s.fin === 'fold' && s.see === false && !s.cut, `쓰러지는 척은 돌되 띠 없음 ${JSON.stringify({ r, fin: s.fin, see: s.see, cut: s.cut })}`);
  await T(60 * 6); s = await snap();
  const lock = await page.evaluate(() => ({ lock: G.player.lockT || 0, cam: !!G.finCam, d: !!G.enemies.find(e => e.kind === 'dragon' && e.state !== 'dead') }));
  ok(lock.d && !lock.cam && !s.cut, `용이 내려옴·카메라 안 뺏김 ${JSON.stringify(lock)}`);
  r = await killBoss('dragon'); await T(60 * 7); s = await snap();
  const w = await page.evaluate(() => { const e = G.enemies.find(q => q.bossId === 'rift'); return { trueForm: !!e.trueForm, off: !!e.offstage }; });
  ok(w.trueForm && !s.cut, `참모습으로 (띠 없음) ${JSON.stringify(w)}`);
  r = await killBoss(); await T(60 * 8); s = await snap();
  ok(r.state === 'dead' && !s.ending && !s.town && !s.endEl && s.cleared === 0, `방장은 퀘스트가 없어서 엔딩 없음 ${JSON.stringify({ r, ending: s.ending, town: s.town })}`);
  await page.evaluate(() => { Coop.peerFinal = window.__pf; Object.defineProperty(Coop, 'on', window.__onD); });

  console.log('5) 퀘스트 있음: 쓰러지는 척 → 용 → 참모습 → 엔딩 → 이야기 끝');
  await setup('on');
  r = await killBoss(); await T(30); s = await snap();
  ok(r.offstage && s.fin === 'fold' && s.see && s.cut, `쓰러지는 척 + 연출 띠 ${JSON.stringify({ r, fin: s.fin, cut: s.cut })}`);
  await page.screenshot({ path: path.join(OUT, '5-fold.png') });
  await T(60 * 8); s = await snap();
  ok(s.dragon, '용이 나옴');
  r = await killBoss('dragon'); await T(60 * 7); s = await snap();
  const w2 = await page.evaluate(() => { const e = G.enemies.find(q => q.bossId === 'rift'); return { trueForm: !!e.trueForm }; });
  ok(w2.trueForm, '참모습');
  r = await killBoss(); await T(10); s = await snap();
  ok(s.endingAt && s.ready, `엔딩이 오는 중 (조각 준비 표시도) ${JSON.stringify({ endingAt: s.endingAt, ready: s.ready })}`);
  for (let k = 0; k < 40 && !(await snap()).endEl; k++) await T(30);
  s = await snap();
  await page.screenshot({ path: path.join(OUT, '5-ending.png') });
  ok(s.endEl && s.town && s.cleared === 1 && s.ch === LAST + 1 && !s.on, `엔딩 창·마을·이야기 완결 ${JSON.stringify({ endEl: s.endEl, town: s.town, cleared: s.cleared, ch: s.ch })}`);
  console.log(errs.length ? `page errors: ${errs.length}` : 'no page errors', fails ? `FAILS ${fails}` : 'ALL OK');
  await browser.close(); srv.close(); process.exit(fails || errs.length ? 1 : 0);
})();
