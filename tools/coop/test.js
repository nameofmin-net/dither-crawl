#!/usr/bin/env node
// 2인 협동 파티 시험(헤드리스): 훈련장(train.html) 두 창을 따로 띄워 접속 목록(가짜 Firestore presence)에서 「초대」 → 거절 → 다시 초대 → 수락(진짜 WebRTC) → 친구가 방장의 구역으로 따라옴(같은 씨앗·몹 거울·체력 ×2)
// → 친구가 때린 피해가 방장에 반영 → 몹이 가까운 친구를 때림 → 처치·경험치 → 드롭 줍기 → 아이템 버리기(서로 넘겨주기) → 보스 문(친구가 열어 달라고·방장 들어가면 닫힘·보스 소개)·2페이즈 → 친구가 출구에 닿으면 같이 다음 구역
// → 친구가 제 발로 마을로(떨어짐, 방장 몹 체력 원래대로) → 방장이 옮겨도 안 따라감 → 「방장에게 가기」 → 균열(체력 ×3)·아래층 → 방장이 마을로 → 죽음·부활 → 둘 다 쓰러진 뒤 「던전 초입부터」 → 마지막 보스 장면(친구만 이야기 마지막 장: 용 → 참모습 → 친구만 엔딩, 방장은 연출 띠 없이 보상만) → 파티 나가기 → 코드로 참가(보조)·접속 목록 끄기.
// 균열에서는 친구의 평타·스킬이 방장 화면에(그림자 세계)·즉사기 바닥이 두 화면에 같음·투사체 복사(#94 단계)
// 두 화면 똑같이(12/6): 상인 물건 하나·쉼터 등불·이정표 돌·위험 지대와 그림(5-2·5-3), 떨어진 친구가 방장 구역에 와도 방장 지도·지도 틀이 어긋난 기기도 한 번만 굽기(6-1·6-2)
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

  // 2. 친구가 방장의 구역(숲 1)으로 따라옴: 같은 씨앗·몹 거울·체력 ×2·방장 옆
  await settled(Gp, '친구가 방장 구역에 닿음'); await settled(H, '방장 쪽 명단 보냄');
  await sleep(600);
  const h1 = await zoneOf(H), g1 = await zoneOf(Gp);
  ok(g1.z === 0 && g1.seed === h1.seed && h1.n > 0 && h1.n === g1.n, `친구가 방장의 숲 1로 (씨앗 ${h1.seed} 같음, 몹 ${h1.n}마리 거울)`);
  ok(await Gp.evaluate(() => G.enemies.filter(e => !e.yard).every(e => e.net) && !(document.getElementById('party') && document.getElementById('party').classList.contains('on')) && !G.paused), '친구 쪽 몹은 모두 거울 · 파티 창은 닫힘');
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
  ok(await H.evaluate(u => G.enemies.find(e => e.uid === u).coopTg === 'g', tgt.u), '방장 쪽 몹이 친구를 노리는 중(coopTg)');
  ok(await H.evaluate(() => G.player.hp === ST.maxHp || G.player.hp > 0), '방장은 그동안 안 맞음');

  // 3-1. 처치 → 친구 화면에서도 죽음·경험치
  const xpG0 = await Gp.evaluate(() => C.xp + C.level * 1e6), xpH0 = await H.evaluate(() => C.xp + C.level * 1e6);
  await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); if (!e) return; G.player.x = e.x - 1; G.player.y = e.y; e.hp = 1; dealDamage(e, C.equip.main); }, tgt.u);
  await sleep(1500);
  ok(await H.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u) && await Gp.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u), '처치가 친구 화면에도');
  ok(await Gp.evaluate(() => C.xp + C.level * 1e6) > xpG0 && await H.evaluate(() => C.xp + C.level * 1e6) > xpH0, '둘 다 경험치');
  // 드롭 줍기
  const gold0 = await Gp.evaluate(() => C.gold);
  await Gp.evaluate(() => { G.player.x = MAP.clearings[1].x; G.player.y = MAP.clearings[1].y; });
  await H.evaluate(() => { G.player.x = MAP.clearings[0].x; G.player.y = MAP.clearings[0].y; });   // 방장은 멀리 (금화 자석에 방장이 먼저 줍지 않게)
  await sleep(200);
  await H.evaluate(() => { const c = MAP.clearings[1]; dropAt(c.x + 3, c.y, { gold: 77 }); });
  await until(Gp, () => G.drops.some(d => d.gold === 77 && d.net), '친구 화면에 드롭');
  await Gp.evaluate(() => { const d = G.drops.find(d => d.gold === 77); for (let k = 0; k < 40; k++) { G.player.x = d.x + .3 - k * .01; G.player.y = d.y; } });
  await until(Gp, () => !G.drops.some(d => d.gold === 77), '친구가 주움', 8000);
  ok(await Gp.evaluate(() => C.gold) >= gold0 + 77 && !await H.evaluate(() => G.drops.some(d => d.gold === 77)), '드롭 줍기: 친구 골드 +77, 방장 쪽에서도 사라짐');
  // 3-2. 아이템 버리기(12/6): 방장이 버린 장비 → 친구 화면에 보통 드롭(걸어서 주움) · 친구가 버린 장비 → 방장 세상에(방장이 걸어서 주움), 버린 사람은 걸어 지나가도 안 주움
  const giveIt = page => page.evaluate(() => { const b = Object.keys(BASES).find(k => BASES[k].kind === 'slash' && !BASES[k].uq), it = makeItem(b, 3, 5); it._tag = C.name === '친구' ? 'fromG' : 'fromH'; const i = bagFit(it); C.bag[i] = it; return i; });
  const bagHas = (page, tag) => page.evaluate(t => C.bag.some(it => it && it._tag === t), tag);
  const walkOver = (page, tag) => page.evaluate(t => { const d = G.drops.find(d => d.item && d.item._tag === t); if (!d) return false; const p = G.player; p.x = d.x - 1.2; p.y = d.y; G.keys.add('d'); return true; }, tag);
  const stop = page => page.evaluate(() => G.keys.delete('d'));
  await H.evaluate(() => { const c = MAP.clearings[1]; G.player.x = c.x; G.player.y = c.y; G.player.yaw = 0; });
  await Gp.evaluate(() => { const c = MAP.clearings[1]; G.player.x = c.x - 3; G.player.y = c.y + 2; });
  const hi = await giveIt(H);
  ok(await H.evaluate(i => tossItem(i) && !C.bag[i] && G.drops.some(d => d.toss && d.item._tag === 'fromH'), hi), '방장이 장비를 버림 → 방장 발 앞 바닥에(toss)');
  await until(Gp, () => G.drops.some(d => d.item && d.item._tag === 'fromH' && d.net && !d.toss), '친구 화면에 방장이 버린 장비');
  ok(true, '친구 화면에 방장이 버린 장비가 보통 드롭으로');
  await walkOver(H, 'fromH'); await sleep(500); await stop(H);
  ok(!await bagHas(H, 'fromH') && await H.evaluate(() => G.drops.some(d => d.item && d.item._tag === 'fromH')), '방장은 걸어 지나가도 다시 안 주움');
  await walkOver(Gp, 'fromH'); await until(Gp, () => C.bag.some(it => it && it._tag === 'fromH'), '친구가 걸어서 주움', 6000).catch(() => {}); await stop(Gp);
  ok(await bagHas(Gp, 'fromH') && !await H.evaluate(() => G.drops.some(d => d.item && d.item._tag === 'fromH')), '친구가 걸어서 주움 · 방장 바닥에서도 사라짐');
  await H.evaluate(() => { G.player.x = MAP.clearings[0].x; G.player.y = MAP.clearings[0].y; });   // 방장은 멀리(친구 발 앞에 떨어지자마자 방장이 걸어서 줍지 않게)
  const gi = await giveIt(Gp);
  ok(await Gp.evaluate(i => tossItem(i) && !C.bag[i] && G.drops.some(d => d.toss && d.net && d.item._tag === 'fromG'), gi), '친구가 장비를 버림 → 친구 발 앞 바닥에');
  await until(H, () => G.drops.some(d => d.item && d.item._tag === 'fromG' && !d.toss), '방장 세상에 친구가 버린 장비');
  ok(true, '방장 화면(세상)에 친구가 버린 장비가 보통 드롭으로');
  await walkOver(Gp, 'fromG'); await sleep(500); await stop(Gp);
  { const r = await Gp.evaluate(() => ({ bag: C.bag.some(it => it && it._tag === 'fromG'), drop: G.drops.some(d => d.item && d.item._tag === 'fromG') })), rh = await H.evaluate(() => ({ bag: C.bag.some(it => it && it._tag === 'fromG'), drop: G.drops.some(d => d.item && d.item._tag === 'fromG') }));
    ok(!r.bag && r.drop && rh.drop && !rh.bag, `친구는 걸어 지나가도 다시 안 주움 (친구 가방 ${r.bag}·바닥 ${r.drop}, 방장 가방 ${rh.bag}·바닥 ${rh.drop})`); }
  await walkOver(H, 'fromG'); await until(H, () => C.bag.some(it => it && it._tag === 'fromG'), '방장이 걸어서 주움', 6000).catch(() => {}); await stop(H);
  await until(Gp, () => !G.drops.some(d => d.item && d.item._tag === 'fromG'), '친구 바닥에서 사라짐', 3000).catch(() => {});
  ok(await bagHas(H, 'fromG') && !await Gp.evaluate(() => G.drops.some(d => d.item && d.item._tag === 'fromG')), '방장이 걸어서 주움 · 친구 바닥에서도 사라짐');
  const gi2 = await giveIt(Gp); await Gp.evaluate(i => tossItem(i), gi2);
  await until(H, () => G.drops.some(d => d.item && d.item._tag === 'fromG'), '친구가 버린 장비 2');
  await Gp.evaluate(() => { const d = G.drops.find(d => d.item && d.item._tag === 'fromG'); G.player.x = d.x + .4; G.player.y = d.y; pickNearest(); });
  await until(Gp, () => C.bag.some(it => it && it._tag === 'fromG'), '친구가 F로 다시 주움', 4000).catch(() => {});
  ok(await bagHas(Gp, 'fromG') && !await H.evaluate(() => G.drops.some(d => d.item && d.item._tag === 'fromG')), '친구가 버린 걸 F로 다시 주움(방장에게 부탁) · 방장 바닥에서도 사라짐');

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

  // 5-1. 두 화면의 지도가 픽셀까지 같음 · 쉼터 등불로 길을 바꾸면(방장·친구 누가 켜도) 둘 다 같은 새 지도 (12/6: 방장이 등불을 켜면 옛 씨앗을 보내 친구만 옛 지도에 남았음)
  const mapSig = pg => pg.evaluate(() => { let x = 2166136261 >>> 0; for (let i = 0; i < bakedPix.length; i += 3) { x ^= bakedPix[i]; x = Math.imul(x, 16777619) >>> 0; } return { seed: MAP.seed, z: MAP.zone, px: x, ob: OBSTACLES.length }; });
  const sameMap = async what => { const a = await mapSig(H), b = await mapSig(Gp); ok(a.z === b.z && a.seed === b.seed && a.px === b.px && a.ob === b.ob, `${what} (씨앗 ${a.seed}/${b.seed}, 지도 픽셀 ${a.px === b.px ? '같음' : '다름'})`); return a; };
  const m0 = await sameMap('두 화면 지도가 픽셀까지 같음');
  await H.evaluate(() => { const l = MAP.lanterns[0]; G.lit[0] = true; G.player.x = l.x + .8; G.player.y = l.y; useLantern(); });
  await until(H, s => !G.changing && MAP.seed !== s && Coop.synced, '방장 새 길', 40000, m0.seed); await until(Gp, s => !G.changing && MAP.seed !== s && Coop.synced, '친구도 새 길', 40000, m0.seed).catch(e => ok(false, e.message));
  await sleep(400);
  const m1 = await sameMap('방장이 쉼터 등불로 길을 바꾸면 친구도 같은 새 지도');
  await Gp.evaluate(() => { const l = MAP.lanterns[0]; G.lit[0] = true; G.player.x = l.x + .8; G.player.y = l.y; useLantern(); });
  await until(H, s => !G.changing && MAP.seed !== s && Coop.synced, '방장 새 길 2', 40000, m1.seed).catch(e => ok(false, e.message));
  await until(Gp, s => !G.changing && MAP.seed !== s && Coop.synced, '친구 새 길 2', 40000, m1.seed).catch(e => ok(false, e.message));
  await sleep(400);
  await sameMap('친구가 쉼터 등불을 켜면 방장에게 부탁 → 둘 다 같은 새 지도(파티 그대로)');
  for (const pg of [H, Gp]) await pg.evaluate(() => { const c = MAP.clearings[0]; G.player.x = c.x; G.player.y = c.y; G.player.hp = ST.maxHp; for (const e of G.enemies) if (!e.yard) e.awake = false; });

  // 5-2. 떠돌이 상인·저주 상자: 방장 것이 친구 화면에도 (12/6: 방장에게만 보였음)
  await H.evaluate(() => { const c = MAP.clearings[1]; G.merch = { x: c.x + 1, y: c.y, yaw: 1, stock: merchStock() }; G.curse = { x: c.x - 3, y: c.y + 1, state: 'idle', t: 0, foes: [] }; });
  await until(Gp, () => G.merch && G.curse, '친구 쪽 상인·상자', 4000).catch(e => ok(false, e.message));
  const ev = { h: await H.evaluate(() => ({ m: [G.merch.x, G.merch.y], c: [G.curse.x, G.curse.y] })), g: await Gp.evaluate(() => G.merch && G.curse ? { m: [G.merch.x, G.merch.y], c: [G.curse.x, G.curse.y], st: !!(G.merch.stock && G.merch.stock.dims) } : null) };
  ok(ev.g && Math.hypot(ev.g.m[0] - ev.h.m[0], ev.g.m[1] - ev.h.m[1]) < .02 && Math.hypot(ev.g.c[0] - ev.h.c[0], ev.g.c[1] - ev.h.c[1]) < .02 && ev.g.st, '떠돌이 상인·저주 상자가 친구 화면에도 같은 자리 · 친구도 상인 물건');
  ok(await Gp.evaluate(() => { G.player.x = G.merch.x + 1.5; G.player.y = G.merch.y; openMerch(G.merch); const o = typeof townOpen !== 'undefined' && townOpen && townOpen.merch; closeTown(); return !!o; }), '친구도 상인 창을 열 수 있음');
  // 상인 물건은 방장 것 하나 (12/6 사용자: "모든 플레이시, 화면이 같아야해") — 누가 사면 둘 다 없어져요
  const stSig = pg => pg.evaluate(() => G.merch && G.merch.stock ? G.merch.stock.map((it, i) => it && !it.svc ? i + ':' + (it.id || it.base) : '').filter(Boolean).join(',') : null);
  await until(Gp, () => G.merch && G.merch.stock && G.merch.stock.some(it => it && !it.svc), '친구 쪽 상인 물건', 4000).catch(() => {});
  const st0 = { h: await stSig(H), g: await stSig(Gp) };
  ok(!!st0.h && st0.h === st0.g, `상인 물건이 두 화면에 같음 (${st0.h ? st0.h.split(',').length : 0}개)`);
  const buy1 = pg => pg.evaluate(() => { C.gold = 1e8; openMerch(G.merch); const el = document.querySelector('#town .sgrid .bitem:not(.svc)'); const i = el ? +el.dataset.i : -1; if (el) el.click(); closeTown(); return i; });
  const bg = await buy1(Gp); await sleep(1000);
  const st1 = { h: await stSig(H), g: await stSig(Gp) };
  ok(bg >= 0 && st1.h === st1.g && !st1.h.split(',').some(x => x.startsWith(bg + ':')), `친구가 산 물건(칸 ${bg})이 방장 쪽에서도 없어짐`);
  const bh = await buy1(H); await sleep(1000);
  const st2 = { h: await stSig(H), g: await stSig(Gp) };
  ok(bh >= 0 && st2.h === st2.g && !st2.g.split(',').some(x => x.startsWith(bh + ':')), `방장이 산 물건(칸 ${bh})이 친구 쪽에서도 없어짐`);
  const xpC0 = await Gp.evaluate(() => C.xp + C.level * 1e6);
  await Gp.evaluate(() => { G.player.x = G.curse.x + 1; G.player.y = G.curse.y; G.potions = 0; C.potions = 0; openCurse(G.curse); });
  await until(H, () => G.curse && G.curse.state === 'fight', '친구가 연 저주 상자 → 방장 싸움', 4000).then(() => ok(true, '친구가 저주 상자를 열면 방장 쪽에서 봉인이 풀림')).catch(e => ok(false, e.message));
  await until(Gp, () => G.curse && G.curse.state === 'fight', '친구 쪽 상자 싸움', 4000).catch(e => ok(false, e.message));
  await sleep(600);
  const cf = { h: await H.evaluate(() => G.enemies.filter(e => e.cursed && e.state !== 'dead').length), g: await Gp.evaluate(() => G.enemies.filter(e => e.net && e.cursed && e.state !== 'dead').length) };
  ok(cf.h > 0 && cf.h === cf.g, `저주 물결이 친구 화면에도 (방장 ${cf.h} · 친구 ${cf.g})`);
  for (let w = 0; w < 2; w++) { await H.evaluate(() => { for (const e of G.curse.foes) if (e.state !== 'dead') { e.hp = 1; killEnemy(e); } }); await sleep(800); }
  await until(H, () => G.curse && G.curse.state === 'open', '방장 상자 열림', 6000).catch(e => ok(false, e.message));
  await until(Gp, () => G.curse && G.curse.state === 'open', '친구 상자 열림', 4000).catch(e => ok(false, e.message));
  ok(await Gp.evaluate(x => G.curse.state === 'open' && C.potions === 3 && C.xp + C.level * 1e6 > x, xpC0), '저주가 걷히면 친구 쪽도 열림 · 친구도 제 몫(물약 가득·경험치)');
  await H.evaluate(() => { G.merch = null; G.curse = null; });
  await until(Gp, () => !G.merch && !G.curse, '친구 쪽 상인·상자 치움', 4000).then(() => ok(true, '방장 쪽에서 사라지면 친구 쪽도')).catch(e => ok(false, e.message));
  for (const pg of [H, Gp]) await pg.evaluate(() => { const c = MAP.clearings[0]; G.player.x = c.x; G.player.y = c.y; G.player.hp = ST.maxHp; });

  // 5-3. 두 화면 똑같이 (12/6): 쉼터 등불·이정표 돌·방장 몹 루프의 위험 지대와 그림·대표기의 작은 배열
  const lk = await H.evaluate(() => { const k = MAP.lanterns.findIndex((l, i) => !G.lit[i]); if (k >= 0) { const l = MAP.lanterns[k]; G.player.x = l.x + .5; G.player.y = l.y; } return k; });
  if (lk >= 0) await until(Gp, k => G.lit[k], '친구 쪽 등불', 3000, lk).then(() => ok(true, '방장이 밝힌 쉼터 등불이 친구 쪽에도')).catch(e => ok(false, e.message));
  for (const pg of [H, Gp]) await pg.evaluate(() => { C.ways = (C.ways || [0]).filter(z => z !== MAP.zone); });
  await Gp.evaluate(() => { G.player.x = MAP.way.x + 1.2; G.player.y = MAP.way.y; registerWay(); });
  await until(H, () => C.ways.includes(MAP.zone), '방장 이정표', 3000).then(() => ok(true, '친구가 깨운 이정표 돌이 방장에게도 등록')).catch(e => ok(false, e.message));
  await H.evaluate(() => { const c = Coop.peer.M; if (Coop.hzOpen(true)) { G.flames.push({ x: c.x + 1, y: c.y, r: 1, t: 2.6, T: 2.6, lvl: 10, tick: 0, src: 'boss', _tag: 1 }); pfx('ground-slam', c.x, c.y, { r: 1 }); sound('boss_slam', .4); Coop.hzClose(); }
    G.sigs = G.sigs || []; G.sigs.push({ shape: 'inverse', x: c.x, y: c.y, r1: 9, safe: [{ x: c.x + 3, y: c.y, r: 1.4 }], T: 2.4, t: 0, lvl: 10, mul: 1, el: null, col: [200, 160, 255], who: 'rift' }); });
  await until(Gp, () => G.flames.some(f => f.net && f.src === 'boss') && (G.sigs || []).some(g => g.shape === 'inverse' && g.safe && g.safe.length === 1), '친구 쪽 불길·대표기', 3000).then(() => ok(true, '방장 몹 루프의 불길·대표기(살 곳 배열까지)가 친구 화면에')).catch(e => ok(false, e.message));
  await sleep(2600);
  for (const pg of [H, Gp]) await pg.evaluate(() => { G.flames = []; G.sigs = []; G.player.hp = ST.maxHp; G.over = false; });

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
  // 6-1. 떨어진 친구가 방장이 있는 구역에 제 발로 와도 제 씨앗으로 따로 열지 않고 방장 지도로 붙음(12/6: 예전엔 같은 구역인데 빈터·장애물·상자가 달랐어요)
  await Gp.evaluate(() => { C.ways = ZONES.map((z, i) => i); changeZone(-1, 'start'); }); await until(Gp, () => !G.changing && MAP.town && !Coop.synced, '친구 다시 마을', 40000);
  await Gp.evaluate(() => wayGo(1));
  await until(Gp, () => !G.changing && MAP.zone === 1 && Coop.synced, '이정표 돌로 방장 구역 → 붙음', 40000).then(() => ok(true, '떨어진 친구가 이정표 돌로 방장 구역에 오면 같이')).catch(e => ok(false, e.message));
  await settled(H, '방장 명단'); await sleep(500); await sameMap('그때 두 화면 지도가 픽셀까지 같음');
  await Gp.evaluate(() => changeZone(-1, 'start')); await until(Gp, () => !G.changing && MAP.town, '친구 마을 3', 40000);
  await Gp.evaluate(() => changeZone(2, 'start')); await until(Gp, () => !G.changing && MAP.zone === 2, '친구 혼자 숲 3', 40000);
  ok(await Gp.evaluate(() => !Coop.synced && MAP.seed === C.seeds[2]), '친구 혼자 숲 3(제 씨앗)');
  await H.evaluate(() => changeZone(2, 'start'));
  await until(Gp, () => !G.changing && MAP.zone === 2 && Coop.synced, '방장이 와서 붙음', 60000).then(() => ok(true, '떨어진 친구가 있는 구역으로 방장이 오면 친구가 방장 지도로 다시 구움')).catch(e => ok(false, e.message));
  await settled(H, '방장 명단'); await sleep(500); await sameMap('그때 두 화면 지도가 픽셀까지 같음');
  // 6-2. 같이 있을 때 친구가 이정표 돌로 다른 구역 → 방장도 같이 / 친구 기기 지도 틀이 어긋나도(판·기기 차이 흉내) 방장이 이동을 알릴 때 실어 보낸 지도 틀로 처음부터 한 번만 구움(12/7: 예전엔 제 지도로 먼저 굽고 방장이 끝난 뒤 한 번 더)
  await Gp.evaluate(() => { const g = window.generateZone; window.__gz = g; window.generateZone = function (z, s) { const m = g(z, s); m.clearings = m.clearings.map(c => ({ ...c, x: c.x + .37 })); return m; };
    window.__cz = []; const cz = window.changeZone; window.__czf = cz; window.changeZone = function (z, s) { window.__cz.push(z); return cz.apply(this, arguments); }; window.__sent['lay?'] = 0; });
  await Gp.evaluate(() => wayGo(1));
  await until(H, () => !G.changing && MAP.zone === 1 && Coop.synced, '방장도 이정표 돌로', 60000).then(() => ok(true, '같이 있을 때 친구가 이정표 돌을 쓰면 방장도 같이')).catch(e => ok(false, e.message));
  await until(Gp, () => !G.changing && MAP.zone === 1 && Coop.synced, '친구 같이', 60000).catch(e => ok(false, e.message));
  await settled(H, '방장 명단'); await sleep(1500);
  { const g = await Gp.evaluate(() => ({ cz: window.__cz.slice(), lay: window.__sent['lay?'] || 0 })); ok(g.cz.length === 1 && !g.lay, `지도 틀이 어긋난 기기도 한 번만 구움 (굽기 ${g.cz.length}번, lay? ${g.lay})`); }
  await sameMap('그때 두 화면 지도가 픽셀까지 같음');
  // 지도 틀 없이 온 이동 알림(예전 판 흉내): 친구가 제 지도로 굽고 명단 지문이 다르면 방장 지도 틀을 받아 다시 구움(남겨 둔 안전장치)
  await H.evaluate(() => { window.__noL = true; });
  await H.evaluate(() => changeZone(2, 'start'));
  await until(Gp, () => !G.changing && MAP.zone === 2 && Coop.synced && Coop._test.S().layAsk === '2:' + MAP.seed, '친구 지도 틀 받음', 60000).catch(e => ok(false, e.message));
  await until(Gp, () => !G.changing && Coop.synced, '친구 다시 같이', 60000).catch(e => ok(false, e.message));
  await settled(H, '방장 명단'); await sleep(500); await sameMap('지도 틀 없이 와도 방장 지도 틀을 받아 픽셀까지 같음');
  await H.evaluate(() => { window.__noL = false; }); await Gp.evaluate(() => { window.generateZone = window.__gz; window.changeZone = window.__czf; });

  // 7. 균열: 방장이 층을 고르면 같이, 체력 ×3, 친구가 출구에 닿으면 아래층, 방장이 마을로 나가면 따라감
  await H.evaluate(() => startRift(1));
  await until(H, () => G.rift && G.rift.depth === 1 && !G.changing && Coop.synced, '방장 균열 1층', 40000);
  await until(Gp, () => G.rift && G.rift.depth === 1 && !G.changing && Coop.synced, '친구 균열 1층', 40000);
  await sleep(500);
  const r1 = await H.evaluate(() => { const e = G.enemies.find(e => !e.yard && e.type !== 'boss'); return { seed: G.rift.seed, k: e._coHp, u: e.uid, max: e.maxHp, n: G.enemies.length }; });
  ok(await Gp.evaluate(() => G.rift.seed) === r1.seed && await Gp.evaluate(() => G.enemies.length) === r1.n, `균열 1층 같이 (씨앗 ${r1.seed}, 몹 ${r1.n})`);
  ok(r1.k === 3 && await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return e && e.maxHp; }, r1.u) === r1.max, `균열 몹 체력 ×3 (${r1.max})`);

  // 7-1. 친구의 평타·스킬: 방장 쪽 그림자 세계가 다시 돌려 그려요 (그림자는 방장 몹을 안 때려요)
  await H.evaluate(() => { window.VIS = { n: 0 }; const of = Coop.drawFx; Coop.drawFx = function () { of.apply(this, arguments); const pv = Coop._test.GH().pv, M = Coop.peer.M; let n = 0; if (pv) for (const k of ['arrows', 'fx', 'xfx', 'spins', 'fields']) n += (pv[k] || []).length; if (n || M.act || M.mv || M.leap || M.dash) VIS.n++; }; });
  await Gp.evaluate(() => { G.player.x = Coop.peer.M.x + 1.5; G.player.y = Coop.peer.M.y; attack(); });
  await until(H, () => VIS.n > 3, '방장 화면에 친구 평타', 3000).then(() => ok(true, '친구 평타가 방장 화면에')).catch(e => ok(false, e.message));
  const sk = await Gp.evaluate(() => { const wk = weaponKind(), s = SKILL_LIST.find(s => s.w === wk && !s.passive && s.tier <= 6); if (!s) return null; skillState().ranks[s.id] = Math.max(1, skillState().ranks[s.id] || 0); G.player.mp = 1e9; G.player.lockT = 0; G.player.leap = null; G.player.mv = null; G.player.yaw = Math.PI; return castSkill(s.id) ? s.id : null; });
  await H.evaluate(() => { VIS.n = 0; });
  await sleep(900);
  ok(!!sk && await H.evaluate(() => VIS.n > 3 && Coop._test.GH().err === 0), `친구 스킬(${sk})이 방장 화면에, 그림자 오류 0`);

  // 7-2. 즉사기: 방장이 시작하면 친구 화면에도 같은 바닥 (같은 씨앗·같은 칸)
  const bu = await H.evaluate(() => { const c = Coop.peer.M; const n0 = G.enemies.length; spawnEnemy('boss', c.x + 4, c.y, G.rift.L); const e = G.enemies[G.enemies.length - 1]; if (G.enemies.length === n0) return null; e.awake = true; e.state = 'chase'; e.coopTg = 'g'; window.__boss = e; return e.uid; });
  if (bu != null) {
    await until(Gp, u => G.enemies.some(e => e.uid === u), '친구 쪽 보스', 4000, bu);
    await H.evaluate(() => Doom.start(window.__boss, 'stormward', G.player));
    await until(Gp, u => { const e = G.enemies.find(e => e.uid === u); return e && e.doom; }, '친구 쪽 즉사기', 4000, bu).catch(() => {});
    const grid = P => P.evaluate(u => { const e = G.enemies.find(e => e.uid === u), D = e && e.doom; if (!D) return null; let s = D.seed + ':'; for (const w of D.waves) for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) s += w.kill && w.kill(D.A.x + x, D.A.y + y) ? 1 : 0; return s; }, bu);
    const g1 = await grid(H), g2 = await grid(Gp);
    ok(!!g1 && g1 === g2, '즉사기 바닥이 두 화면에 같음 (씨앗·칸)');
    await H.evaluate(() => { const e = window.__boss; e.doom = null; e.hp = 0; killEnemy(e); });
    await sleep(600);
    ok(await Gp.evaluate(u => !G.enemies.some(e => e.uid === u && e.state !== 'dead' && e.doom), bu), '보스가 쓰러지면 친구 쪽 즉사기도 끝');
    await Gp.evaluate(() => { if (G.over) { G.over = false; G.player.hp = ST.maxHp; } });
  } else ok(false, '보스 소환');

  // 7-3. 투사체·대표기 복사: 방장이 포자 덩이를 띄우면 친구에게도
  await H.evaluate(() => G.lobs.push({ x: 1, y: 1, x1: 2, y1: 2, t: 0, T: 1.2, lvl: 10 }));
  await until(Gp, () => G.lobs.length > 0, '친구 쪽 투사체', 3000).then(() => ok(true, '투사체 복사')).catch(e => ok(false, e.message));
  await H.evaluate(() => { G.rift.cleared = true; });
  await Gp.evaluate(() => { G.rift.cleared = true; const ex = MAP.exits.find(e => e.to !== 'town'); G.player.x = ex.x; G.player.y = ex.y; G.exitCd = 0; });
  await until(H, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '방장 2층', 40000);
  await until(Gp, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '친구 2층', 40000);
  ok(await H.evaluate(() => G.enemies.length) === await Gp.evaluate(() => G.enemies.length), '2층도 같이');
  // 7-4. 층 기록(12/12): 같이 깨도 바로 앞 층을 제가 깨 둔 사람만 최고 층이 올라요 (방장 1층까지 → 2, 친구 0층 → 그대로)
  await H.evaluate(() => { C.riftBest = 1; }); await Gp.evaluate(() => { C.riftBest = 0; });
  const gu = await H.evaluate(() => { const e = G.enemies.find(e => e.riftBoss && e.state !== 'dead'); if (!e) return null; e.hp = 0; killEnemy(e); return e.uid; });
  if (gu != null) {
    await until(Gp, u => G.rift && G.rift.cleared && G.enemies.some(e => e.uid === u && e.state === 'dead'), '친구 쪽 수호자 쓰러짐', 4000, gu).catch(e => ok(false, e.message));
    const rb = [await H.evaluate(() => C.riftBest), await Gp.evaluate(() => C.riftBest)];
    ok(rb[0] === 2 && rb[1] === 0, `같이 깬 층은 바로 앞 층을 깬 사람만 기록 (방장 1→${rb[0]}, 친구 0→${rb[1]})`);
  } else ok(false, '2층 수호자');
  await H.evaluate(() => { C.riftBest = 7; }); await Gp.evaluate(() => { C.riftBest = 2; if (G.over) { G.over = false; G.player.hp = ST.maxHp; } });
  await H.evaluate(() => { G.rift = null; changeZone(-1, 'rift'); });
  await until(Gp, () => !G.changing && MAP.town && !G.rift && Coop.on && Coop.synced, '친구도 마을', 40000).then(() => ok(true, '방장이 균열에서 나가면 친구도 마을로(파티 그대로)')).catch(e => ok(false, e.message));

  // 8. 보통 구역에서 죽음 → 친구 옆 부활
  await H.evaluate(() => changeZone(0, 'start')); await settled(H, '방장 숲 1'); await settled(Gp, '친구 숲 1');
  await Gp.evaluate(() => { G.player.hp = 1; G.player.iframe = 0; hurtPlayer(99999, null, null, 50, true, 'normal'); });
  await until(Gp, () => G.over, '친구 죽음'); await until(H, () => Coop.peer.dead, '방장이 친구 죽음을 앎');
  await until(Gp, () => !G.over && G.player.hp > 0, '친구 부활', 14000).then(() => ok(true, '10초 뒤 방장 옆에서 부활')).catch(e => ok(false, e.message));

  // 8-1. 둘 다 쓰러짐 → 방장 「던전 초입부터」 → 둘 다 일어나고 서로 '쓰러짐'이 아님 · 모습·평타가 보임 (12/6: 일어남 알림이 친구 옆 부활 때만 가서 상대가 쓰러진 채 누워 있었고, 친구는 체력 0으로 같은 자리에 남았음)
  await sleep(500);
  await Gp.evaluate(() => { G.player.iframe = 0; hurtPlayer(99999, null, null, 50, true, 'normal'); });
  await until(Gp, () => G.over, '친구 죽음 2'); await until(H, () => Coop.peer.dead, '방장이 친구 죽음을 앎 2');
  await H.evaluate(() => { G.player.iframe = 0; hurtPlayer(99999, null, null, 50, true, 'normal'); });
  await until(H, () => G.over && document.querySelector('#deathui [data-k=dun]'), '방장 죽음'); await until(Gp, () => Coop.peer.dead, '친구가 방장 죽음을 앎');
  await H.evaluate(() => document.querySelector('#deathui [data-k=dun]').click());
  await until(H, () => !G.changing && MAP.zone === 0 && !G.over, '방장 던전 초입', 40000);
  await settled(Gp, '친구 다시 같이'); await settled(H, '방장 명단 다시'); await sleep(1200);
  const dz = pg => pg.evaluate(() => ({ over: G.over, hp: G.player.hp, dead: Coop.peer.dead || Coop.peer.M.dead, hud: document.getElementById('coophud').textContent, st: document.getElementById('status').textContent }));
  const dh = await dz(H), dg = await dz(Gp);
  ok(!dh.over && !dg.over && dh.hp > 0 && dg.hp > 0 && !dh.dead && !dg.dead && !/쓰러짐/.test(dh.hud + dg.hud) && !/쓰러졌다/.test(dh.st + dg.st), `둘 다 쓰러진 뒤 「던전 초입부터」: 둘 다 일어남 · 서로 '쓰러짐' 아님 · 죽음 글 지움 (친구 체력 ${Math.round(dg.hp)})`);
  for (const pg of [H, Gp]) await pg.evaluate(() => { for (const e of G.enemies) if (!e.yard) e.awake = false; G.player.vx = G.player.vy = 0; });
  await H.evaluate(() => { VIS.n = 0; }); await Gp.evaluate(() => attack()); await sleep(900);
  const ga = await Gp.evaluate(() => [G.player.x, G.player.y]), hm = await H.evaluate(() => [Coop.peer.M.x, Coop.peer.M.y]);
  ok(Math.hypot(ga[0] - hm[0], ga[1] - hm[1]) < .8 && await H.evaluate(() => VIS.n > 3), `그 뒤 방장 화면에 친구 모습(${Math.hypot(ga[0] - hm[0], ga[1] - hm[1]).toFixed(2)}칸 차이)·평타가 보임`);

  // 9. 마지막 보스 장면(12/13: 이야기 마지막 장을 맡은 사람이 있을 때만): 친구만 마지막 장 → 방장이 쓰러뜨리면 용(방장 화면엔 연출 띠 없음) → 친구 쪽도 용 거울
  //    → 참모습 → 쓰러지면 친구만 엔딩(마을로·이야기 끝), 방장은 퀘스트가 없어서 그 자리에서 보상만
  for (const pg of [H, Gp]) await pg.evaluate(() => { TRAINING.god = true; C.story = { ch: 0, on: false }; C.cleared = 0; });
  await Gp.evaluate(() => { C.story = { ch: STORY.length - 1, on: true }; });
  await H.evaluate(z => changeZone(z, 'start'), Z.last); await settled(H, '방장 틈의 중심'); await settled(Gp, '친구 틈의 중심');
  await until(H, () => Coop.peerFinal(), '방장이 친구의 마지막 장을 앎', 5000).then(() => ok(true, '친구가 마지막 장 중이라는 걸 방장이 앎(hi fq)')).catch(e => ok(false, e.message));
  await H.evaluate(() => { const w = G.enemies.find(e => e.type === 'boss'); w.awake = true; w.hp = 1; G.player.x = w.x + 2; G.player.y = w.y; killEnemy(w); });
  ok(await H.evaluate(() => !!(G.fin && G.fin.ph === 'fold' && !G.fin.see) && !(document.getElementById('fincut') || { classList: { contains: () => false } }).classList.contains('open')), '방장(퀘스트 없음): 흐름은 돌되 연출 띠·대사 없음');
  await until(H, () => G.enemies.some(e => e.kind === 'dragon'), '방장 용', 30000).then(() => ok(true, '방장: 용이 내려옴')).catch(e => ok(false, e.message));
  await until(Gp, () => G.enemies.some(e => e.kind === 'dragon' && e.net), '친구 용', 15000).then(() => ok(true, '친구 쪽에도 용 거울')).catch(e => ok(false, e.message));
  await sleep(3000);
  ok(errs.g.length === 0, `용 장면 동안 친구 오류 없음 (${errs.g.length})`);
  await H.evaluate(() => { if (G.bossIntro) bossIntroEnd(); const d = G.enemies.find(e => e.kind === 'dragon' && e.state !== 'dead'); d.hp = 0; killEnemy(d); });
  await until(H, () => { if (G.bossIntro) bossIntroEnd(); G.player.iframe = 3; const w = G.enemies.find(e => e.bossId === 'rift'); return w && w.trueForm && !G.fin; }, '방장 참모습', 15000).then(() => ok(true, '용 → 참모습')).catch(e => ok(false, e.message));
  await H.evaluate(() => { const w = G.enemies.find(e => e.bossId === 'rift'); w.hp = 0; killEnemy(w); });
  await until(Gp, () => { G.player.iframe = 3; return !!document.getElementById('ending'); }, '친구 엔딩', 30000).then(() => ok(true, '친구(마지막 장 중): 엔딩')).catch(e => ok(false, e.message));
  const eg = await Gp.evaluate(() => ({ town: !!MAP.town, ch: C.story.ch, last: STORY.length, cl: C.cleared }));
  ok(eg.town && eg.ch === eg.last && eg.cl === 1, `친구: 마을로 · 이야기 끝 (${eg.ch}/${eg.last}) · 틈 닫은 횟수 ${eg.cl}`);
  const eh = await H.evaluate(() => ({ town: !!MAP.town, end: !!(G.ending || G.endingAt || document.getElementById('ending')), ch: C.story.ch, cl: C.cleared | 0, k: (C.bossKillsBy || {}).rift | 0 }));
  ok(!eh.town && !eh.end && eh.ch === 0 && eh.cl === 0 && eh.k >= 1, `방장(퀘스트 없음): 엔딩 없이 그 자리 · 처치 보상만 (${JSON.stringify(eh)})`);
  await Gp.evaluate(() => { const b = document.getElementById('endok'); if (b) b.click(); });
  for (const pg of [H, Gp]) await pg.evaluate(() => { TRAINING.god = false; });

  // 10. 파티 나가기 (친구) → 방장은 혼자 이어 감
  await Gp.evaluate(() => { Coop.open(); [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('파티 나가기')).click(); Coop.close(); });
  await until(H, () => !Coop.on, '방장: 친구가 나감');
  await until(Gp, () => !Coop.on && !G.changing && MAP.town, '친구 마을', 40000);
  ok(await H.evaluate(() => Coop.peer === null && G.enemies.every(e => !e.net && !e._coHp)), '친구가 나가도 방장은 그 자리에서 혼자(몹 체력 원래대로)');

  // 11. 코드로 참가(보조) → 연결 → 나가기 · 「접속 목록에 나를 보이기」 끄기
  await H.evaluate(() => { Coop.open(); [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('코드 만들기')).click(); });
  await until(H, () => Coop.state === 'wait' && !Coop._test.S().inv && Coop._test.S().code.length === 4, '코드 만들기');
  const code2 = await H.evaluate(() => Coop._test.S().code);
  ok(await H.evaluate(() => document.querySelector('#party .code').textContent.length === 4 && document.getElementById('partybtn').textContent.includes(Coop._test.S().code)), `코드 ${code2} 표시 · 메뉴 버튼에도`);
  await Gp.evaluate(c => { Coop.open(); const i = document.querySelector('#party input'); i.value = c; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, code2.toLowerCase());
  await until(H, () => Coop.on && Coop.host, '방장 연결(코드)'); await until(Gp, () => Coop.on && Coop.guest, '친구 연결(코드)');
  ok(true, '코드로 참가해도 이어짐');
  await settled(Gp, '코드 참가 뒤 친구가 방장 구역에 닿음'); await settled(H, '방장 쪽 명단 2');
  await H.evaluate(() => { Coop.open(); [...document.querySelectorAll('#party .waybtn')].find(b => b.textContent.includes('파티 나가기')).click(); Coop.close(); });
  await until(Gp, () => !Coop.on, '친구: 방장이 끝냄'); await until(Gp, () => !G.changing && MAP.town, '친구 마을 2', 40000);
  await Gp.evaluate(() => { Coop.open(); const i = document.querySelector('#party .ptog input'); i.checked = false; i.dispatchEvent(new Event('change')); });
  await until(() => !presence.has('u-guest'), '보이기 끄면 presence 문서 삭제');
  ok(!presence.has('u-guest') && await Gp.evaluate(() => document.querySelector('#party .pe').textContent.includes('꺼져 있어요') && localStorage.getItem('dc_presence') === '0'), '「접속 목록에 나를 보이기」 끄기: 문서 삭제 · 안내 · 저장');
  await Gp.evaluate(() => Coop.close());
  const reads = fsLog.filter(([m, p]) => m === 'GET' && /presence/.test(p)).length, hbs = fsLog.filter(([m, p]) => m === 'PATCH' && /presence/.test(p)).length, qs = fsLog.filter(([, p]) => /runQuery/.test(p)).length;
  console.log(`  (가짜 Firestore 호출: presence 읽기 ${reads} · 올리기 ${hbs} · 목록 ${qs}, 빠른 시험 간격)`);

  ok(errs.h.length === 0 && errs.g.length === 0, `페이지 오류 0 (방장 ${errs.h.length}, 친구 ${errs.g.length})`);
  await browser.close(); srv.close();
  console.log(fails ? `실패 ${fails}` : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try { for (const [tag, pg] of Object.entries(PAGES)) console.error(tag, JSON.stringify(await pg.evaluate(() => { const S = Coop._test.S(), P = Coop.peer; return { S: { ...S, sentU: undefined }, P: P && { ready: P.ready, apart: P.apart, zone: P.zone, dead: P.dead }, z: MAP.town ? -1 : MAP.zone, seed: MAP.seed, ch: G.changing, n: G.enemies.length }; }))); } catch (e2) {}
  process.exit(1);
});
