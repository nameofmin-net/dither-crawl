#!/usr/bin/env node
// 2인 협동 파티 시험(헤드리스): 훈련장(train.html) 두 창을 따로 띄워 메뉴 「파티」로 방 만들기 → 코드로 참가(가짜 Firestore·진짜 WebRTC) → 친구가 방장의 구역으로 따라옴(같은 씨앗·몹 거울·체력 ×2)
// → 친구가 때린 피해가 방장에 반영 → 몹이 가까운 친구를 때림 → 처치·경험치 → 드롭 줍기 → 보스 문(친구가 열어 달라고·방장 들어가면 닫힘·보스 소개)·2페이즈 → 친구가 출구에 닿으면 같이 다음 구역
// → 친구가 제 발로 마을로(떨어짐, 방장 몹 체력 원래대로) → 방장이 옮겨도 안 따라감 → 「방장에게 가기」 → 균열(체력 ×3)·아래층 → 방장이 마을로 → 죽음·부활 → 마지막 보스 장면(용) → 파티 나가기.
// 사용 (저장소 맨 위에서): node tools/coop/test.js        필요한 것: Playwright(크로미움), 약 4분
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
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
// 가짜 Firestore: rooms/{code} 문서만
const rooms = new Map();
async function fakeFs(route, req) {
  const u = new URL(req.url()), m = u.pathname.match(/\/documents\/rooms(?:\/([A-Z0-9]+))?$/);
  if (!m) return route.fulfill({ status: 404, body: '{}' });
  const code = m[1] || u.searchParams.get('documentId'), method = req.method();
  const body = req.postData() ? JSON.parse(req.postData()) : null;
  const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
  if (method === 'POST') { if (rooms.has(code)) return json(409, { error: { message: 'exists', status: 'ALREADY_EXISTS' } }); rooms.set(code, body.fields); return json(200, { name: code, fields: body.fields }); }
  if (method === 'GET') return rooms.has(code) ? json(200, { name: code, fields: rooms.get(code) }) : json(404, { error: { message: 'not found' } });
  if (method === 'PATCH') { if (!rooms.has(code)) return json(404, { error: { message: 'not found' } }); Object.assign(rooms.get(code), body.fields); return json(200, { name: code, fields: rooms.get(code) }); }
  if (method === 'DELETE') { rooms.delete(code); return json(200, {}); }
  return json(400, {});
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(page, fn, what, ms = 15000, arg) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return; await sleep(100); }
  throw new Error('timeout: ' + what);
}
let fails = 0; const PAGES = {};
const ok = (c, what) => { console.log((c ? '  ✓ ' : '  ✗ ') + what); if (!c) fails++; };

(async () => {
  const srv = await serve(), port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  const errs = { h: [], g: [] };
  async function open(tag, uid) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => { errs[tag].push(e.message); console.error(tag, 'page error:', e.message); });
    page.on('console', m => { if (/\[dc\]/.test(m.text()) || (m.type() === 'warning' && /coop/.test(m.text()))) console.log(tag, m.text()); });
    await page.addInitScript(`window.COOP_TEST = { auth: async () => ({ uid: '${uid}', token: 't-${uid}' }) };
      if (${!!process.env.DBG}) { const sd = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { try { const m = JSON.parse(d); if (['go','zone','apart','ready','roster','nogo','exit','leave','end','door','phase','dopen'].includes(m.t)) console.log('[dc] ' + performance.now().toFixed(0) + ' ' + d.slice(0, 120)); } catch (e) {} return sd.call(this, d); }; }   // DBG=1: 오가는 메시지 기록
      const si = window.setInterval; window.setInterval = (fn, ms, ...a) => (ms === 100 && String(fn).includes('dummies')) ? 0 : si(fn, ms, ...a);`);   // 훈련장의 허수아비 되살리기는 끔
    await page.route(/firestore\.googleapis\.com/, fakeFs);
    await page.goto(`http://127.0.0.1:${port}/train.html`);
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Coop);
    await page.evaluate(() => { TRAINING.god = false; C.name = location.search.includes('g') ? '친구' : '방장'; G.enemies = []; });
    return page;
  }
  const H = await open('h', 'u-host'), Gp = await open('g', 'u-guest'); PAGES.h = H; PAGES.g = Gp;
  await H.evaluate(() => { C.name = '방장'; C.riftBest = 7; C.storyGate = false; }); await Gp.evaluate(() => { C.name = '친구'; C.riftBest = 2; C.storyGate = false; });
  const zoneOf = page => page.evaluate(() => ({ z: MAP.town ? -1 : MAP.zone, seed: MAP.town ? 0 : MAP.seed, ch: G.changing, on: Coop.on, sy: Coop.synced, n: G.enemies.filter(e => !e.yard).length }));
  const settled = async (page, what, ms = 40000) => until(page, () => !G.changing && G.player && Coop.on && Coop.synced, what, ms);
  const Z = await H.evaluate(() => ({ boss: ZONES.findIndex(z => z.id === 'forest3'), last: ZONES.findIndex(z => z.id === 'rift3') }));

  // 1. 메뉴 「파티」 창에서 방 만들기 → 코드 → 참가 → 연결
  ok(await H.evaluate(() => !!document.getElementById('partybtn') && document.getElementById('partybtn').textContent === '파티'), '메뉴에 「파티」 버튼');
  await H.evaluate(() => changeZone(0, 'start')); await until(H, () => !G.changing && MAP.zone === 0, '방장 숲 1', 40000);
  await H.evaluate(() => { Coop.open(); [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('방 만들기')).click(); });
  await until(H, () => Coop.state === 'wait' && Coop._test.S().code.length === 4, '방 코드');
  const code = await H.evaluate(() => Coop._test.S().code);
  ok(await H.evaluate(() => document.getElementById('party').classList.contains('on') && G.paused && document.querySelector('#party .code').textContent.length === 4 && document.getElementById('partybtn').textContent.includes(Coop._test.S().code)), `파티 창에 코드 ${code} · 게임 멈춤 · 메뉴 버튼에도`);
  await H.evaluate(() => Coop.close()); ok(await H.evaluate(() => !G.paused), '파티 창 닫으면 다시 돌아감');
  await Gp.evaluate(() => { Coop.open(); const i = document.querySelector('#party input'); i.value = 'zzzz'; });
  await Gp.evaluate(c => { const i = document.querySelector('#party input'); i.value = c; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, code.toLowerCase());
  await until(H, () => Coop.on && Coop.host, '방장 연결'); await until(Gp, () => Coop.on && Coop.guest, '친구 연결');
  ok(true, 'WebRTC 연결 (코드 ' + code + ')');
  ok(!rooms.has(code), '연결 뒤 방 문서 삭제');

  // 2. 친구가 방장의 구역(숲 1)으로 따라옴: 같은 씨앗·몹 거울·체력 ×2·방장 옆
  await settled(Gp, '친구가 방장 구역에 닿음'); await settled(H, '방장 쪽 명단 보냄');
  await sleep(600);
  const h1 = await zoneOf(H), g1 = await zoneOf(Gp);
  ok(g1.z === 0 && g1.seed === h1.seed && h1.n > 0 && h1.n === g1.n, `친구가 방장의 숲 1로 (씨앗 ${h1.seed} 같음, 몹 ${h1.n}마리 거울)`);
  ok(await Gp.evaluate(() => G.enemies.filter(e => !e.yard).every(e => e.net) && !document.getElementById('party').classList.contains('on') && !G.paused), '친구 쪽 몹은 모두 거울 · 파티 창은 닫힘');
  ok(await Gp.evaluate(() => Math.hypot(G.player.x - Coop.peer.M.x, G.player.y - Coop.peer.M.y) < 5), '친구는 방장 옆에서 시작');
  const hp2 = await H.evaluate(() => { const e = G.enemies.find(e => !e.yard && e.type !== 'boss'); return { u: e.uid, k: e._coHp, max: e.maxHp }; });
  ok(hp2.k === 2 && await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return e && e.maxHp; }, hp2.u) === hp2.max, `보통 구역 몹 체력 ×2 (${hp2.max}, 둘 다 같음)`);
  ok(await H.evaluate(() => document.getElementById('coophud').classList.contains('on') && /방장/.test(document.getElementById('coophud').textContent)), '파티 HUD');

  // 3. 친구가 때림 → 방장 체력 깎임; 방장이 때림 → 친구 화면 숫자; 몹이 가까운 친구를 때림; 처치·경험치
  const tgt = await H.evaluate(() => { const e = G.enemies.filter(e => !e.yard && e.type !== 'boss').sort((a, b) => b.maxHp - a.maxHp)[0]; return { u: e.uid, x: e.x, y: e.y }; });   // 가장 튼튼한 놈(시험 도중 안 죽게)
  await Gp.evaluate(t => { const p = G.player, e = G.enemies.find(e => e.uid === t.u); p.x = e.x + 1; p.y = e.y; p.hp = ST.maxHp; dealDamage(e, C.equip.main); }, tgt);
  await sleep(500);
  const afterH = await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return { hp: e.hp, max: e.maxHp, awake: e.awake }; }, tgt.u);
  ok(afterH.hp < afterH.max && afterH.awake, `친구의 타격이 방장 몹에 반영 (${afterH.max} → ${afterH.hp}, 깸)`);
  await Gp.evaluate(() => { G.floaters = []; });
  await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); G.player.x = e.x - 1; G.player.y = e.y; e.hp = e.maxHp; dealDamage(e, C.equip.main); }, tgt.u);
  await until(Gp, () => G.floaters.length > 0, '친구 화면 숫자', 3000).then(() => ok(true, '방장의 타격 숫자가 친구 화면에도')).catch(e => ok(false, e.message));
  await H.evaluate(() => { G.player.x = MAP.clearings[0].x; G.player.y = MAP.clearings[0].y; });
  await Gp.evaluate(t => { const p = G.player, e = G.enemies.find(e => e.uid === t.u); p.x = e.x + .9; p.y = e.y; p.hp = ST.maxHp; p.iframe = 0; }, tgt);
  await until(Gp, () => G.player.hp < ST.maxHp, '친구가 몹에게 맞음', 12000).then(() => ok(true, '몹이 가까운 친구를 때림 (hurt 전달)')).catch(e => ok(false, e.message));
  const xpG0 = await Gp.evaluate(() => C.xp + C.level * 1e6), xpH0 = await H.evaluate(() => C.xp + C.level * 1e6);
  await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); if (!e) return; G.player.x = e.x - 1; G.player.y = e.y; e.hp = 1; dealDamage(e, C.equip.main); }, tgt.u);
  await sleep(1500);
  ok(await H.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u) && await Gp.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u), '처치가 친구 화면에도');
  ok(await Gp.evaluate(() => C.xp + C.level * 1e6) > xpG0 && await H.evaluate(() => C.xp + C.level * 1e6) > xpH0, '둘 다 경험치');
  // 드롭 줍기
  const gold0 = await Gp.evaluate(() => C.gold);
  await Gp.evaluate(() => { G.player.x = MAP.clearings[1].x; G.player.y = MAP.clearings[1].y; });
  await H.evaluate(() => { const c = MAP.clearings[1]; dropAt(c.x + 3, c.y, { gold: 77 }); });
  await until(Gp, () => G.drops.some(d => d.gold === 77 && d.net), '친구 화면에 드롭');
  await Gp.evaluate(() => { const d = G.drops.find(d => d.gold === 77); for (let k = 0; k < 40; k++) { G.player.x = d.x + .3 - k * .01; G.player.y = d.y; } });
  await until(Gp, () => !G.drops.some(d => d.gold === 77), '친구가 주움', 8000);
  ok(await Gp.evaluate(() => C.gold) >= gold0 + 77 && !await H.evaluate(() => G.drops.some(d => d.gold === 77)), '드롭 줍기: 친구 골드 +77, 방장 쪽에서도 사라짐');

  // 4. 보스 구역(숲 3): 방장이 옮기면 친구가 따라옴 → 보스 문은 방장 것을 따라감 → 친구가 열어 달라고 → 방장이 들어가면 닫히고 보스가 깸(친구도 소개) → 2페이즈
  await H.evaluate(z => changeZone(z, 'start'), Z.boss);
  await settled(H, '방장 숲 3'); await settled(Gp, '친구 숲 3');
  await sleep(400);
  const d0 = { h: await H.evaluate(() => G.door && G.door.state), g: await Gp.evaluate(() => G.door && G.door.state) };
  ok((await zoneOf(Gp)).z === Z.boss && d0.h === 'shut' && d0.g === 'shut', `친구가 따라옴 · 보스 문 둘 다 닫힘 (${d0.h}/${d0.g})`);
  await Gp.evaluate(() => { const g = G.door.g; G.player.x = g.x + g.ox * 2.5; G.player.y = g.y + g.oy * 2.5; openDoor(); });
  await until(H, () => G.door && (G.door.state === 'opening' || G.door.state === 'open'), '방장 문 열림', 5000).then(() => ok(true, '친구의 F로 방장이 문을 엶')).catch(e => ok(false, e.message));
  await until(Gp, () => G.door && G.door.state === 'open', '친구 문 열림', 8000).then(() => ok(true, '친구 쪽 문도 열림(거울)')).catch(e => ok(false, e.message));
  await H.evaluate(() => { const D = G.door, R0 = D.g.room; D.wasOut = true; G.player.x = R0.x; G.player.y = R0.y; });
  await until(H, () => G.door && G.door.state === 'sealed', '방장 문 닫힘', 8000);
  await until(Gp, () => G.door && G.door.state === 'sealed', '친구 문 닫힘(거울)', 8000).then(() => ok(true, '방장이 들어가자 둘 다 문이 닫힘')).catch(e => ok(false, e.message));
  await until(H, () => G.enemies.some(e => e.type === 'boss' && e.awake), '보스 깸', 8000);
  await until(Gp, () => G.enemies.some(e => e.type === 'boss' && e.net && e.awake), '친구 쪽 보스 깸', 8000).then(() => ok(true, '보스가 깨면 친구 쪽 거울도 깸')).catch(e => ok(false, e.message));
  ok(await Gp.evaluate(() => !!(G.bossIntro || (C.bossSeen && C.bossSeen.ordun))), '친구도 보스 소개를 봄');
  await Gp.evaluate(() => bossIntroEnd()); await H.evaluate(() => bossIntroEnd());
  await H.evaluate(() => { const b = G.enemies.find(e => e.type === 'boss'); phaseStart(b); });
  await until(Gp, () => PHASE && PHASE.st !== 'idle', '친구 2페이즈', 4000).then(() => ok(true, '2페이즈 지형이 친구 쪽에서도 시작')).catch(e => ok(false, e.message));
  // 보스와 싸우는 중엔 친구가 출구로 가도 안 감
  await Gp.evaluate(() => { const ex = MAP.exits.find(e => e.to !== 'town'); G.player.x = ex.x; G.player.y = ex.y; G.exitCd = 0; G.over = false; });
  await sleep(1500);
  ok((await zoneOf(H)).z === Z.boss && !(await zoneOf(H)).ch, '보스와 싸우는 중엔 친구가 출구에 닿아도 방장은 그대로');
  await H.evaluate(() => { for (const e of G.enemies) if (e.type === 'boss') { e.hp = 1; killEnemy(e); } });
  await sleep(600);

  // 5. 친구가 출구에 닿으면 방장도 같이 다음 구역
  const nextZ = await Gp.evaluate(() => { const ex = MAP.exits.find(e => e.to !== 'town'); G.player.x = ex.x; G.player.y = ex.y; G.exitCd = 0; return ex.to; });
  await until(H, z => G.changing || MAP.zone === z, '방장 출발', 6000, nextZ).then(() => ok(true, '친구가 출구에 닿자 방장이 출발')).catch(e => ok(false, e.message));
  await settled(H, '방장 다음 구역'); await settled(Gp, '친구 다음 구역');
  ok((await zoneOf(H)).z === nextZ && (await zoneOf(Gp)).z === nextZ && (await zoneOf(Gp)).seed === (await zoneOf(H)).seed, `둘 다 구역 ${nextZ + 1}(같은 씨앗)`);
  for (const pg of [H, Gp]) await pg.evaluate(() => { const c = MAP.clearings[0]; G.player.x = c.x; G.player.y = c.y; G.player.hp = ST.maxHp; });   // 출구 옆에 선 채 몹에게 밀려 되돌아가지 않게

  // 6. 친구가 제 발로 마을로 → 파티는 그대로, 떨어짐 · 방장 몹 체력 원래대로 · 방장이 옮겨도 안 따라감 · 「방장에게 가기」
  const kept = await H.evaluate(() => { const e = G.enemies.find(e => !e.yard && e._coHp); return { u: e.uid, max: e.maxHp }; });
  await Gp.evaluate(() => changeZone(-1, 'start'));
  await until(H, () => Coop.on && Coop.peer && Coop.peer.apart && !Coop.synced, '방장: 친구 떨어짐', 8000).then(() => ok(true, '친구가 마을로 가면 떨어짐(파티는 그대로)')).catch(e => ok(false, e.message));
  await until(Gp, () => !G.changing && MAP.town && Coop.on, '친구 마을', 40000);
  ok(await H.evaluate(k => { const e = G.enemies.find(e => e.uid === k.u); return e && !e._coHp && e.maxHp === Math.round(k.max / 2); }, kept), '방장 몹 체력 원래대로(÷2)');
  ok(await Gp.evaluate(() => G.enemies.every(e => !e.net)), '친구 쪽은 제 세상(거울 없음)');
  await H.evaluate(() => changeZone(1, 'start')); await until(H, () => !G.changing && MAP.zone === 1, '방장 숲 2', 40000);
  await sleep(800);
  ok(await Gp.evaluate(() => MAP.town && !Coop.synced && !G.changing), '방장이 옮겨도 떨어진 친구는 그대로 마을');
  ok(await Gp.evaluate(() => { Coop.open(); const b = [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('방장에게 가기')); if (!b) return false; b.click(); return true; }), '파티 창에 「방장에게 가기」');
  await settled(Gp, '친구가 방장에게', 40000); await settled(H, '방장 명단');
  ok((await zoneOf(Gp)).z === 1 && (await zoneOf(Gp)).seed === (await zoneOf(H)).seed, '「방장에게 가기」로 다시 같이');

  // 7. 균열: 방장이 층을 고르면 같이, 체력 ×3, 친구가 출구에 닿으면 아래층, 방장이 마을로 나가면 따라감
  await H.evaluate(() => startRift(1));
  await until(H, () => G.rift && G.rift.depth === 1 && !G.changing && Coop.synced, '방장 균열 1층', 40000);
  await until(Gp, () => G.rift && G.rift.depth === 1 && !G.changing && Coop.synced, '친구 균열 1층', 40000);
  await sleep(500);
  const r1 = await H.evaluate(() => { const e = G.enemies.find(e => !e.yard && e.type !== 'boss'); return { seed: G.rift.seed, k: e._coHp, u: e.uid, max: e.maxHp, n: G.enemies.length }; });
  ok(await Gp.evaluate(() => G.rift.seed) === r1.seed && await Gp.evaluate(() => G.enemies.length) === r1.n, `균열 1층 같이 (씨앗 ${r1.seed}, 몹 ${r1.n})`);
  ok(r1.k === 3 && await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return e && e.maxHp; }, r1.u) === r1.max, `균열 몹 체력 ×3 (${r1.max})`);
  await H.evaluate(() => { G.rift.cleared = true; });
  await Gp.evaluate(() => { G.rift.cleared = true; const ex = MAP.exits.find(e => e.to !== 'town'); G.player.x = ex.x; G.player.y = ex.y; G.exitCd = 0; });
  await until(H, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '방장 2층', 40000);
  await until(Gp, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '친구 2층', 40000);
  ok(await H.evaluate(() => G.enemies.length) === await Gp.evaluate(() => G.enemies.length), '2층도 같이');
  await H.evaluate(() => { G.rift = null; changeZone(-1, 'rift'); });
  await until(Gp, () => !G.changing && MAP.town && !G.rift && Coop.on && Coop.synced, '친구도 마을', 40000).then(() => ok(true, '방장이 균열에서 나가면 친구도 마을로(파티 그대로)')).catch(e => ok(false, e.message));

  // 8. 보통 구역에서 죽음 → 친구 옆 부활
  await H.evaluate(() => changeZone(0, 'start')); await settled(H, '방장 숲 1'); await settled(Gp, '친구 숲 1');
  await Gp.evaluate(() => { G.player.hp = 1; G.player.iframe = 0; hurtPlayer(99999, null, null, 50, true, 'normal'); });
  await until(Gp, () => G.over, '친구 죽음'); await until(H, () => Coop.peer.dead, '방장이 친구 죽음을 앎');
  await until(Gp, () => !G.over && G.player.hp > 0, '친구 부활', 14000).then(() => ok(true, '10초 뒤 방장 옆에서 부활')).catch(e => ok(false, e.message));

  // 9. 마지막 보스 장면: 방장이 틈을 지키는 것을 쓰러뜨리면 용 → 친구 쪽도 용 거울, 오류 없이
  await H.evaluate(z => changeZone(z, 'start'), Z.last); await settled(H, '방장 틈의 중심'); await settled(Gp, '친구 틈의 중심');
  await H.evaluate(() => { const w = G.enemies.find(e => e.type === 'boss'); w.awake = true; w.hp = 1; G.player.x = w.x + 2; G.player.y = w.y; killEnemy(w); });
  await until(H, () => G.enemies.some(e => e.kind === 'dragon'), '방장 용', 30000).then(() => ok(true, '방장: 용이 내려옴')).catch(e => ok(false, e.message));
  await until(Gp, () => G.enemies.some(e => e.kind === 'dragon' && e.net), '친구 용', 15000).then(() => ok(true, '친구 쪽에도 용 거울')).catch(e => ok(false, e.message));
  await sleep(3000);
  ok(errs.g.length === 0, `용 장면 동안 친구 오류 없음 (${errs.g.length})`);

  // 10. 파티 나가기 (친구) → 방장은 혼자 이어 감
  await Gp.evaluate(() => { Coop.open(); [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('파티 나가기')).click(); Coop.close(); });
  await until(H, () => !Coop.on, '방장: 친구가 나감');
  await until(Gp, () => !Coop.on && !G.changing && MAP.town, '친구 마을', 40000);
  ok(await H.evaluate(() => Coop.peer === null && G.enemies.every(e => !e.net && !e._coHp)), '친구가 나가도 방장은 그 자리에서 혼자(몹 체력 원래대로)');

  ok(errs.h.length === 0 && errs.g.length === 0, `페이지 오류 0 (방장 ${errs.h.length}, 친구 ${errs.g.length})`);
  await browser.close(); srv.close();
  console.log(fails ? `실패 ${fails}` : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try { for (const [tag, pg] of Object.entries(PAGES)) console.error(tag, JSON.stringify(await pg.evaluate(() => { const S = Coop._test.S(), P = Coop.peer; return { S: { ...S, sentU: undefined }, P: P && { ready: P.ready, apart: P.apart, zone: P.zone, dead: P.dead }, z: MAP.town ? -1 : MAP.zone, seed: MAP.seed, ch: G.changing, n: G.enemies.length }; }))); } catch (e2) {}
  process.exit(1);
});
