#!/usr/bin/env node
// 악몽 보스 2인 협동 시험(헤드리스, tools/coop/test.js의 접속 부분을 그대로): 초대·수락으로 잇고 방장이 균열 입구에서 첫 날개 「기사의 회랑」으로(둥지는 잠김, 중간보스 → 둘 다 작은 상자·깬 날개) → 날개 셋이면 「악몽의 둥지」로 → 친구도 따라와 제 도전 1번을 씀
// → 체력은 협동 배율 없음 → 방장이 건 패턴이 친구 화면에도(같은 씨앗) · 친구는 제 캐릭터만 판정 → 핏줄 사슬(방장 판정, 가까우면 둘 다) → 꿈의 봉인(둘이 하나씩 밟으면 깨짐)
// → 둘 다 쓰러지면 3초 뒤 둘 다 입구에서 다시(보스 처음부터) · 남은 시간 맞춤. 사용: node tools/nmshot/coop.js (약 2분)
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
// 가짜 Firestore: rooms/{code}·presence/{uid} 문서(updateMask·currentDocument.exists·중첩 필드 경로 inv.ok)와 runQuery(presence, t > 값)
const rooms = new Map(), presence = new Map();
const fsLog = [];   // [method, path] (읽기 횟수 세기)
function maskPatch(doc, body, paths) {   // updateMask 의미: 마스크의 경로는 본문 값으로(없으면 지움), 나머지는 그대로
  for (const p of paths) {
    const seg = p.split('.'); let d = doc, b = body && body.fields;
    for (let i = 0; i < seg.length - 1; i++) { if (!d[seg[i]]) d[seg[i]] = { mapValue: { fields: {} } }; d = d[seg[i]].mapValue.fields; b = b && b[seg[i]] && b[seg[i]].mapValue && b[seg[i]].mapValue.fields; }
    const k = seg[seg.length - 1]; if (b && b[k] !== undefined) d[k] = b[k]; else delete d[k];
  }
}
async function fakeFs(route, req) {
  const u = new URL(req.url()), method = req.method(), body = req.postData() ? JSON.parse(req.postData()) : null;
  const json = (status, o) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
  fsLog.push([method, u.pathname.replace(/^.*\/documents/, '')]);
  if (/\/documents:runQuery$/.test(u.pathname)) {
    const q = body.structuredQuery, col = q.from[0].collectionId, min = +q.where.fieldFilter.value.integerValue;
    if (col !== 'presence') return json(200, [{ readTime: 'x' }]);
    const out = [...presence].filter(([, f]) => +(f.t && f.t.integerValue) > min).map(([uid, f]) => ({ document: { name: 'projects/p/databases/(default)/documents/presence/' + uid, fields: f } }));
    return json(200, out.length ? out : [{ readTime: 'x' }]);
  }
  const m = u.pathname.match(/\/documents\/(rooms|presence)(?:\/([A-Za-z0-9_-]+))?$/);
  if (!m) return json(404, { error: { message: 'no such path' } });
  const col = m[1] === 'rooms' ? rooms : presence, id = m[2] || u.searchParams.get('documentId');
  if (method === 'POST') { if (col.has(id)) return json(409, { error: { message: 'exists', status: 'ALREADY_EXISTS' } }); col.set(id, body.fields); return json(200, { name: id, fields: body.fields }); }
  if (method === 'GET') return col.has(id) ? json(200, { name: id, fields: col.get(id) }) : json(404, { error: { message: 'not found' } });
  if (method === 'PATCH') {
    const paths = u.searchParams.getAll('updateMask.fieldPaths');
    if (!col.has(id)) { if (u.searchParams.get('currentDocument.exists') === 'true') return json(404, { error: { message: 'No document to update' } }); col.set(id, {}); }
    if (paths.length) maskPatch(col.get(id), body, paths); else Object.assign(col.get(id), body.fields);
    return json(200, { name: id, fields: col.get(id) });
  }
  if (method === 'DELETE') { col.delete(id); return json(200, {}); }
  return json(400, {});
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(page, fn, what, ms = 15000, arg) {
  if (typeof page === 'function') { arg = ms; ms = what; what = fn; fn = page; page = null; }   // until(() => 노드 쪽 조건, what, ms)
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 15000)) { if (page ? await page.evaluate(fn, arg) : fn()) return; await sleep(100); }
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
    await page.addInitScript(`window.COOP_TEST = { auth: async () => ({ uid: '${uid}', token: 't-${uid}' }), fast: true };
      { window.__sent = {}; const sd0 = RTCDataChannel.prototype.send; RTCDataChannel.prototype.send = function (d) { const mt = typeof d === 'string' && /^\{"t":"([^"]+)"/.exec(d); if (mt) window.__sent[mt[1]] = (window.__sent[mt[1]] || 0) + 1; if (window.__noL && typeof d === 'string' && d.includes('"t":"zone"')) { try { const m = JSON.parse(d); if (m.t === 'zone' && m.Z) { m.Z.L = null; d = JSON.stringify(m); } } catch (e) {} } return sd0.call(this, d); }; }   // 보낸 메시지 수 · 지도 틀 없이 온 이동 알림 흉내(6-2)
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

  // 1. 접속 목록(presence) → 메뉴 「파티」 창에서 「초대」 → 친구 쪽 초대 창 → 거절 → 다시 초대 → 수락 → 연결
  ok(await H.evaluate(() => !!document.getElementById('partybtn') && document.getElementById('partybtn').textContent === '파티'), '메뉴에 「파티」 버튼');
  await H.evaluate(() => changeZone(0, 'start')); await until(H, () => !G.changing && MAP.zone === 0, '방장 숲 1', 40000);
  await until(H, () => Coop._test.PR().wrote, '방장 접속 올림'); await until(Gp, () => Coop._test.PR().wrote, '친구 접속 올림');
  const pf = presence.get('u-host');
  ok(pf.name.stringValue === '방장' && pf.z.integerValue === '0' && pf.p.integerValue === '0' && presence.get('u-guest').name.stringValue === '친구', `presence 문서: 이름·구역·파티 아님 (방장 z=${pf.z.integerValue})`);
  await H.evaluate(() => Coop.open());
  await until(H, () => [...document.querySelectorAll('#party .plist .pr')].some(r => r.textContent.includes('친구')), '파티 창 접속 목록에 친구');
  ok(await H.evaluate(() => { const r = [...document.querySelectorAll('#party .plist .pr')]; return r.length === 1 && r[0].textContent.includes('Lv') && !r[0].querySelector('.iv').disabled && !document.querySelector('#party .waybtn b').textContent.includes('방 만들기'); }), '목록에 친구 한 줄(나는 빠짐) · 「초대」 버튼 · 「방 만들기」 없음');
  ok(await H.evaluate(() => G.paused && document.querySelector('#party .ptog input').checked), '파티 창 열리면 게임 멈춤 · 「접속 목록에 나를 보이기」 켜짐');
  // 초대 → 거절
  await H.evaluate(() => document.querySelector('#party .plist .pr .iv').click());
  await until(H, () => Coop.state === 'wait' && Coop._test.S().inv && Coop._test.S().inv.uid === 'u-guest', '초대 보냄(방 만들고 inv 적음)');
  const code0 = await H.evaluate(() => Coop._test.S().code);
  await until(() => presence.get('u-guest').inv, '친구 presence 문서에 inv').catch(() => {});
  ok(presence.get('u-guest').inv && presence.get('u-guest').inv.mapValue.fields.code.stringValue === code0, `친구 문서 inv에 코드 ${code0}`);
  ok(await H.evaluate(() => document.querySelector('#party .hint').textContent.includes('친구에게 초대를 보냈어요') && document.getElementById('partybtn').textContent.includes('초대 중')), '방장 창: 「친구에게 초대를 보냈어요 · 기다리는 중」');
  await until(Gp, () => document.getElementById('coopinv') && document.getElementById('coopinv').classList.contains('on'), '친구 쪽 초대 창');
  ok(await Gp.evaluate(() => document.querySelector('#coopinv .who').textContent.includes('방장') && !G.paused), '초대 창에 방장 이름 · 게임은 멈추지 않음');
  await Gp.evaluate(() => document.querySelector('#coopinv .dec').click());
  await until(H, () => Coop.state === 'idle' && /거절/.test(Coop._test.S().note), '방장: 거절 알림');
  ok(await Gp.evaluate(() => !document.getElementById('coopinv').classList.contains('on')) && !rooms.has(code0) && !presence.get('u-guest').inv, '거절: 초대 창 닫힘 · 방 삭제 · inv 지워짐');
  // 다시 초대 → 수락
  await until(H, () => document.querySelector('#party .plist .pr .iv') && !document.querySelector('#party .plist .pr .iv').disabled, '초대 버튼 다시');
  await H.evaluate(() => document.querySelector('#party .plist .pr .iv').click());
  await until(H, () => Coop.state === 'wait' && Coop._test.S().inv, '두 번째 초대');
  const code = await H.evaluate(() => Coop._test.S().code);
  await until(Gp, () => document.getElementById('coopinv').classList.contains('on'), '친구 쪽 초대 창 2');
  await Gp.evaluate(() => document.querySelector('#coopinv .acc').click());
  await until(H, () => Coop.on && Coop.host, '방장 연결'); await until(Gp, () => Coop.on && Coop.guest, '친구 연결');
  ok(true, 'WebRTC 연결 (초대 수락, 코드 ' + code + ')');
  ok(!rooms.has(code), '연결 뒤 방 문서 삭제');
  await until(() => !presence.get('u-guest').inv && presence.get('u-host').p && presence.get('u-host').p.integerValue === '1', 'inv 지움·파티 중 표시').catch(() => {});
  ok(!presence.get('u-guest').inv && presence.get('u-host').p.integerValue === '1', '연결 뒤 inv 지움 · presence p=1(파티 중)');
  ok(await H.evaluate(() => !document.getElementById('party').classList.contains('on') && !G.paused), '연결되면 파티 창 닫힘');

  // 2. 방장이 균열 입구 창에서 새 도전(한 판: 회랑 → 포대 → 불구덩이 → 둥지 차례) 첫 날개 「기사의 회랑」 → 친구도 따라와요 (12/13 인던)
  await settled(Gp, '친구가 방장 구역에 닿음'); await settled(H, '방장 쪽 명단');
  await H.evaluate(() => { C.nmWk = null; C.nmRun = null; C.nmEver = null; }); await Gp.evaluate(() => { C.nmWk = null; C.nmRun = null; C.nmEver = null; });
  ok(await H.evaluate(() => Nightmare.go('nest') === false && !Nightmare.nestOpen() && !G.nmGo && !document.getElementById('nmgem')), '판이 없으면 둥지는 잠김: 날개 셋을 깨기 전엔 안 들어가져요');
  await H.evaluate(() => Nightmare.start());
  // 방장이 누르는 순간 친구 화면에도 보석 연출(친구 제 남은 횟수 3 → 2)
  await until(Gp, () => !!document.getElementById('nmgem'), '친구 화면에 보석 연출', 4000).catch(() => {});
  const g0 = await Gp.evaluate(() => { const d = document.getElementById('nmgem'); return d ? d.querySelector('.gn').textContent + '|' + d.querySelector('.gt').textContent : null; });
  await sleep(1700);
  const g1 = await Gp.evaluate(() => { const d = document.getElementById('nmgem'); return d ? d.querySelector('.gn').textContent : null; });
  ok(g0 === '3/3|악 몽 의 성' && g1 === '2/3', `방장이 새 도전을 열면 친구도 보석 연출 (${g0} → ${g1})`);
  await until(H, () => !G.changing && MAP.nm && MAP.nmd === 'gallery' && Nightmare._t.RUN(), '방장 기사의 회랑 도착', 40000);
  await until(Gp, () => !G.changing && MAP.nm && MAP.nmd === 'gallery' && Nightmare._t.RUN() && Coop.synced, '친구 기사의 회랑 도착', 40000);
  await sleep(1500);
  ok(await Gp.evaluate(() => Nightmare._t.gemN()) === 1, '친구는 던전에 닿아서 또 띄우지 않음');
  const wa0 = await H.evaluate(() => ({ left: Nightmare.left(), d: Nightmare._t.RUN().d, id: Nightmare.run().id })), wb0 = await Gp.evaluate(() => ({ left: Nightmare.left(), d: Nightmare._t.RUN().d, paid: Nightmare._t.RUN().paid, id: Nightmare.run() && Nightmare.run().id }));
  ok(wa0.left === 2 && wb0.left === 2 && wb0.paid && wa0.d === 'gallery' && wb0.d === 'gallery' && wa0.id && wa0.id === wb0.id, `둘 다 도전 1번씩 · 같은 판 번호 (방장 ${JSON.stringify(wa0)} · 친구 ${JSON.stringify(wb0)})`);
  // 2-1. 날개 중간보스는 친구 쪽에 거울 · 협동 배율 없음 · 쓰러뜨리면 둘 다 작은 상자 하나씩·깬 날개
  const ka = await H.evaluate(() => G.enemies.filter(e => e.nkb).map(e => [e.nkb, e.maxHp, !!e._coHp]));
  const kb = await Gp.evaluate(() => G.enemies.filter(e => e.nkb).map(e => [e.nkb, e.maxHp, !!e.net]));
  ok(ka.length === 1 && kb.length === 1 && ka[0][0] === 'nkKnight' && !ka[0][2] && kb[0][0] === 'nkKnight' && kb[0][1] === ka[0][1] && kb[0][2], `기사의 회랑 그노릭 거울 · 체력 같음·협동 배율 없음 (${JSON.stringify(ka)} ${JSON.stringify(kb)})`);
  const sh0 = await Gp.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_s').length), hb0 = await H.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_s').length);
  await H.evaluate(() => { for (const e of G.enemies.filter(e => e.nkb)) { e.hp = 1; killEnemy(e); } });
  await until(Gp, () => Nightmare.wingDone('gallery'), '친구 쪽도 기사의 회랑 깸', 15000);
  await sleep(1500);
  const sh1 = await Gp.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_s').length), hb1 = await H.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_s').length);
  ok(sh1 - sh0 === 1 && hb1 - hb0 === 1 && await H.evaluate(() => Nightmare.wingsDone() === 1), `중간보스: 둘 다 제 가방에 작은 상자 하나 · 깬 날개 1/3 (방장 +${hb1 - hb0} · 친구 +${sh1 - sh0})`);
  await until(H, () => !!MAP.nmPortal, '방장 쪽 보스방에 틈', 8000); await until(Gp, () => !!MAP.nmPortal, '친구 쪽 보스방에도 틈', 8000);
  // 2-2. 남은 날개 둘은 깬 걸로 두고(시험 시간) 친구가 틈을 밟으면 안내만 → 방장이 밟으면 둥지로, 친구도 따라와요(같은 판이라 도전 안 씀)
  await H.evaluate(() => { Nightmare.run().k.battery = 1; Nightmare.run().k.pit = 1; });
  await Gp.evaluate(() => { const PT = MAP.nmPortal; G.player.x = PT.x; G.player.y = PT.y; });
  await sleep(800);
  ok(await Gp.evaluate(() => MAP.nmd === 'gallery' && !G.changing), '친구가 틈을 밟아도 혼자 안 넘어감(방장이 밟으면 같이)');
  await H.evaluate(() => { const PT = MAP.nmPortal; G.player.x = PT.x; G.player.y = PT.y; });
  await until(H, () => !G.changing && MAP.nm && MAP.nmd === 'nest' && Nightmare._t.RUN() && Nightmare._t.RUN().d === 'nest', '방장 둥지 도착', 40000);
  await until(Gp, () => !G.changing && MAP.nm && MAP.nmd === 'nest' && Nightmare._t.RUN() && Nightmare._t.RUN().d === 'nest' && Coop.synced, '친구 둥지 도착 (친구 둥지는 안 열렸어도 방장을 따라)', 40000);
  await sleep(1500);
  const a = await H.evaluate(() => ({ left: Nightmare.left(), hp: G.enemies.find(e => e.nm).maxHp, co: G.enemies.find(e => e.nm)._coHp || 0, end: Nightmare._t.RUN().end }));
  const b = await Gp.evaluate(() => { const e = G.enemies.find(e => e.nm); return { left: Nightmare.left(), paid: Nightmare._t.RUN().paid, hp: e && e.maxHp, net: e && e.net, kind: e && e.kind, end: Nightmare._t.RUN().end, open: Nightmare.nestOpen() }; });
  ok(a.left === 2 && b.left === 2 && b.paid, `틈으로 둥지까지 같은 판: 도전 그대로 (방장 ${a.left}/3, 친구 ${b.left}/3 · 친구 둥지 열림 ${b.open})`);
  ok(b.net && b.kind === 'nightmare' && b.hp === a.hp && !a.co, `친구 쪽 보스는 거울 · 체력 같음·협동 배율 없음 (${a.hp})`);
  ok(await H.evaluate(() => NmKeep.gateOpen() && !DOOR_SHUT) && await Gp.evaluate(() => NmKeep.gateOpen() && !DOOR_SHUT), '둥지 던전 봉인문: 둘 다 처음부터 열림(날개에서 깬 문)');
  // 2-3. 나가기 확인: 친구가 도개교에 서면 「나 혼자 나가요」로 묻고, 계속이면 그대로 (방장은 「친구도 같이」)
  const lq = await Gp.evaluate(() => { const ex = MAP.exits.find(e => e.to === 'town'), p = G.player, x0 = p.x, y0 = p.y; p.x = ex.x; p.y = ex.y; G.exitCd = 0; return new Promise(r => setTimeout(() => { const d = document.getElementById('nmleave'), t = d ? d.textContent : ''; if (d) d.querySelector('[data-k=stay]').click(); p.x = x0; p.y = y0; r({ ask: !!d, alone: /혼자 나가요/.test(t), changing: !!G.changing, nest: MAP.nmd }); }, 400)); });
  const lh = await H.evaluate(() => { const ok = Nightmare.askLeave('recall', () => {}), t = (document.getElementById('nmleave') || {}).textContent || ''; document.querySelector('#nmleave [data-k=stay]').click(); return { ok, both: /같이 나가요/.test(t) }; });
  ok(lq.ask && lq.alone && !lq.changing && lq.nest === 'nest' && lh.ok && lh.both, `나가기 확인: 친구 「혼자 나가요」 · 방장 「친구도 같이」 · 계속이면 그대로 (${JSON.stringify(lq)} ${JSON.stringify(lh)})`);
  // 3. 깨우기 · 패턴: 방장이 건 내려찍기가 친구 화면에도, 친구는 제 자리만 판정
  await H.evaluate(() => { const A = MAP.nm; G.player.x = A.x - 9; G.player.y = A.y - 2; window.__d = []; Nightmare._god = n => __d.push(n); });
  await Gp.evaluate(() => { const A = MAP.nm; G.player.x = A.x - 9; G.player.y = A.y + 3; window.__d = []; Nightmare._god = n => __d.push(n); });
  await until(H, () => { const e = G.enemies.find(e => e.nm); if (G.bossIntro) bossIntroEnd(); return e.awake && e.state !== 'sleep' && e.state !== 'roar'; }, '보스 깨어남', 20000);
  await Gp.evaluate(() => { if (G.bossIntro) bossIntroEnd(); });
  await H.evaluate(() => { const e = G.enemies.find(e => e.nm), F = Nightmare._t.fight(e); F.cd = 1e9; for (const c of F.casts) c.dead = true; F.casts = []; Nightmare._t.begin(e, ['slam'], 0); });
  await until(Gp, () => { const e = G.enemies.find(e => e.nm); return e && e.nmF && e.nmF.casts.some(c => c.id === 'slam'); }, '친구 화면에 내려찍기', 5000);
  const sa = await H.evaluate(() => { const c = G.enemies.find(e => e.nm).nmF.casts.find(c => c.id === 'slam'); return { seed: c.seed, T: c.T }; });
  const sb = await Gp.evaluate(() => { const c = G.enemies.find(e => e.nm).nmF.casts.find(c => c.id === 'slam'); return { seed: c.seed, T: c.T, net: c.net }; });
  ok(sa.seed === sb.seed && JSON.stringify(sa.T) === JSON.stringify(sb.T) && sb.net, `같은 씨앗·같은 노림 자리 (${sa.seed})`);
  await sleep(3500);
  const da = await H.evaluate(() => __d.slice()), db = await Gp.evaluate(() => __d.slice());
  ok(da.includes('촉수 내려찍기') && db.includes('촉수 내려찍기'), `가만히 선 둘 다 맞음 (방장 ${da.length} · 친구 ${db.length})`);
  // 4. 핏줄 사슬: 붙어 있으면 둘 다 (방장 판정 → 'nmc')
  await H.evaluate(() => { __d.length = 0; const e = G.enemies.find(e => e.nm), F = e.nmF; for (const c of F.casts) c.dead = true; F.casts = []; Nightmare._t.begin(e, ['chain'], 1); });
  await Gp.evaluate(() => { __d.length = 0; });
  await until(Gp, () => G.enemies.find(e => e.nm).nmF.casts.some(c => c.chain && c.chain.b === 'g'), '친구 화면에 사슬(둘이 묶임)', 5000);
  await sleep(6000);
  const ca = await H.evaluate(() => __d.slice()), cb = await Gp.evaluate(() => __d.slice());
  ok(ca.includes('핏줄 사슬') && cb.includes('핏줄 사슬'), `사슬: 가까우면 둘 다 (방장 ${ca} · 친구 ${cb})`);
  // 떨어지면 삶
  await H.evaluate(() => { __d.length = 0; const e = G.enemies.find(e => e.nm), F = e.nmF; for (const c of F.casts) c.dead = true; F.casts = []; const A = MAP.nm; G.player.x = A.x - 10; G.player.y = A.y - 6; Nightmare._t.begin(e, ['chain'], 1); });
  await Gp.evaluate(() => { __d.length = 0; const A = MAP.nm; G.player.x = A.x - 6; G.player.y = A.y + 9; });
  await sleep(6000);
  const ca2 = await H.evaluate(() => __d.slice()), cb2 = await Gp.evaluate(() => __d.slice());
  ok(!ca2.length && !cb2.length, `사슬: 12칸 넘게 떨어지면 둘 다 삶 (방장 ${ca2} · 친구 ${cb2})`);
  // 5. 꿈의 봉인: 하나씩 밟으면 깨짐
  const sp = await H.evaluate(() => { const e = G.enemies.find(e => e.nm), F = e.nmF; for (const c of F.casts) c.dead = true; F.casts = []; F.gate = 0; e.hp = e.maxHp * .6; return true; });
  await until(H, () => !!G.enemies.find(e => e.nm).nmF.seal, '방장 봉인 시작', 5000);
  await until(Gp, () => !!G.enemies.find(e => e.nm).nmF.seal, '친구 봉인 보임', 5000);
  const pts = await H.evaluate(() => G.enemies.find(e => e.nm).nmF.seal.pts);
  ok(JSON.stringify(pts) === JSON.stringify(await Gp.evaluate(() => G.enemies.find(e => e.nm).nmF.seal.pts)), '봉인 자리 같음');
  await H.evaluate(p => { G.player.x = p[0][0]; G.player.y = p[0][1]; }, pts);
  await sleep(1200);
  ok(await H.evaluate(() => !!G.enemies.find(e => e.nm).nmF.seal), '하나만 밟으면 안 깨짐');
  await Gp.evaluate(p => { G.player.x = p[1][0]; G.player.y = p[1][1]; }, pts);
  await until(H, () => !G.enemies.find(e => e.nm).nmF.seal, '봉인 깨짐(방장)', 6000).catch(() => {});
  await until(Gp, () => !G.enemies.find(e => e.nm).nmF.seal, '봉인 깨짐(친구)', 6000).catch(() => {});
  ok(await H.evaluate(() => { const e = G.enemies.find(e => e.nm); return !e.nmF.seal && e.state === 'groggy' && e.vulnK === .5; }) && await Gp.evaluate(() => !G.enemies.find(e => e.nm).nmF.seal), '둘이 하나씩 밟으면 봉인이 깨지고 그로기');
  // 6. 전멸: 둘 다 쓰러지면 3초 뒤 둘 다 입구 · 보스 처음부터
  await H.evaluate(() => { Nightmare._god = null; const e = G.enemies.find(e => e.nm); e.nmF.cd = 1e9; G.player.hp = 0; G.over = true; });
  await Gp.evaluate(() => { Nightmare._god = null; G.player.hp = 0; G.over = true; });
  await sleep(5500);
  const wa = await H.evaluate(() => { const P = Nightmare.entry(), g = MAP.keep.gate, e = G.enemies.find(e => e.nm); return { over: G.over, at: Math.hypot(G.player.x - P[0], G.player.y - P[1]) < 5 && Math.abs(G.player.x - g.x) < 5, hp: e.hp / e.maxHp, st: e.state }; });
  const wb = await Gp.evaluate(() => { const P = Nightmare.entry(), g = MAP.keep.gate; return { over: G.over, at: Math.hypot(G.player.x - P[0], G.player.y - P[1]) < 5 && Math.abs(G.player.x - g.x) < 5 }; });
  ok(!wa.over && wa.at && !wb.over && wb.at && wa.hp === 1 && wa.st === 'sleep', `전멸 → 둘 다 봉인문 안쪽에서 다시·보스 처음부터 (${JSON.stringify(wa)} ${JSON.stringify(wb)})`);
  const ea = await H.evaluate(() => Nightmare._t.RUN().end - Date.now()), eb = await Gp.evaluate(() => Nightmare._t.RUN().end - Date.now());
  ok(Math.abs(ea - eb) < 3000, `남은 시간 맞춤 (방장 ${Math.round(ea / 1000)}초 · 친구 ${Math.round(eb / 1000)}초)`);
  // 7. 눅타르를 쓰러뜨리면 둘 다 제 가방에 큰 상자 하나씩 (nmbox.js)
  const bb0 = await H.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_b').length), gb0 = await Gp.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_b').length);
  await H.evaluate(() => { const e = G.enemies.find(e => e.nm); e.hp = 1; killEnemy(e); });
  await until(Gp, () => C.bag.some(it => it && it.base === 'nmbox_b'), '친구 가방에 큰 상자', 15000).catch(() => {});
  await sleep(1000);
  const bb1 = await H.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_b').length), gb1 = await Gp.evaluate(() => C.bag.filter(it => it && it.base === 'nmbox_b').length);
  ok(bb1 - bb0 === 1 && gb1 - gb0 === 1, `눅타르: 둘 다 큰 상자 하나씩 (방장 +${bb1 - bb0} · 친구 +${gb1 - gb0})`);
  // 친구가 제 가방에서 상자를 열면 보상 8개가 친구 가방에
  const op = await Gp.evaluate(() => { const i = C.bag.findIndex(it => it && it.base === 'nmbox_b'), n0 = C.bag.filter(Boolean).length; const r = equipFromBag(i); NmBox._t.skip(); const n1 = C.bag.filter(Boolean).length; NmBox.close(); return { r, d: n1 - n0 }; });
  ok(op.r && op.d === 7, `친구 쪽에서 큰 상자 열기: 상자 1 → 보상 8 (${JSON.stringify(op)})`);
  ok(errs.h.length === 0 && errs.g.length === 0, `페이지 오류 0 (방장 ${errs.h.length}, 친구 ${errs.g.length})`);
  await browser.close(); srv.close();
  console.log(fails ? `실패 ${fails}` : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(async e => {
  console.error(e);
  process.exit(1);
});
