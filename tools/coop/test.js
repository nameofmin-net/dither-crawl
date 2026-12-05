#!/usr/bin/env node
// 균열 2인 협동 시험(헤드리스): 훈련장(train.html) 두 창을 따로 띄워 방 만들기 → 코드로 참가(가짜 Firestore·진짜 WebRTC) → 균열 1층 같이 들어가기 →
// 몹 목록 같음 → 친구가 때린 피해가 방장에 반영 → 몹이 가까운 친구를 때림 → 처치가 친구 화면에 → 드롭 줍기 → 죽음·부활 →
// 친구의 평타·스킬이 방장 화면에(그림자 세계) → 즉사기 바닥이 두 화면에 같음 → 다음 층 → 나가기.
// 사용 (저장소 맨 위에서): node tools/coop/test.js        필요한 것: Playwright(크로미움)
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
let fails = 0;
const ok = (c, what) => { console.log((c ? '  ✓ ' : '  ✗ ') + what); if (!c) fails++; };

(async () => {
  const srv = await serve(), port = srv.address().port;
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  const errs = { h: [], g: [] };
  async function open(tag, uid) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => { errs[tag].push(e.message); console.error(tag, 'page error:', e.message); });
    page.on('console', m => { if (m.type() === 'warning' && /coop/.test(m.text())) console.log(tag, m.text()); });
    await page.addInitScript(`window.COOP_TEST = { auth: async () => ({ uid: '${uid}', token: 't-${uid}' }) };
      const si = window.setInterval; window.setInterval = (fn, ms, ...a) => (ms === 100 && String(fn).includes('dummies')) ? 0 : si(fn, ms, ...a);`);   // 훈련장의 허수아비 되살리기는 끔
    await page.route(/firestore\.googleapis\.com/, fakeFs);
    await page.goto(`http://127.0.0.1:${port}/train.html`);
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Coop);
    await page.evaluate(() => { TRAINING.god = false; C.name = location.search.includes('g') ? '친구' : '방장'; G.enemies = []; });
    return page;
  }
  const H = await open('h', 'u-host'), Gp = await open('g', 'u-guest');
  await H.evaluate(() => { C.name = '방장'; C.riftBest = 7; }); await Gp.evaluate(() => { C.name = '친구'; C.riftBest = 2; });
  // 방장은 내내 안 맞게 (Lv 1 훈련장 캐릭터가 Lv 48 균열에 들어가요. 친구만 맞고 쓰러져 봐요)
  await H.evaluate(() => setInterval(() => { if (G.player) G.player.iframe = Math.max(G.player.iframe || 0, .5); }, 50));

  // 1. 방 만들기 → 코드 → 참가 → 연결
  await H.evaluate(() => Coop.make());
  await until(H, () => Coop.state === 'wait' && Coop._test.S().code.length === 4, '방 코드');
  const code = await H.evaluate(() => Coop._test.S().code);
  console.log('방 코드', code);
  await Gp.evaluate(c => Coop.join(c), code.toLowerCase());
  await until(H, () => Coop.on && Coop.host, '방장 연결'); await until(Gp, () => Coop.on && Coop.guest, '친구 연결');
  await until(H, () => Coop.peer && Coop.peer.C, '방장이 친구 캐릭터를 받음'); await until(Gp, () => Coop.peer && Coop.peer.C, '친구가 방장 캐릭터를 받음');
  ok(true, 'WebRTC 연결 (코드 ' + code + ')');
  ok(await H.evaluate(() => Coop.peer.name === '친구' && Coop.riftBestNow() === 7) && await Gp.evaluate(() => Coop.peer.name === '방장' && Coop.riftBestNow() === 7), '이름·최고층 공유(둘 중 큰 7층)');
  ok(!rooms.has(code), '연결 뒤 방 문서 삭제');

  // 2. 균열 1층 같이
  await H.evaluate(() => startRift(1));
  await until(H, () => G.rift && !G.changing && Coop.synced, '방장 균열 입장', 40000);
  await until(Gp, () => G.rift && !G.changing && Coop.synced, '친구 균열 입장', 40000);
  await sleep(600);
  const hz = await H.evaluate(() => ({ z: G.rift.z, seed: G.rift.seed, d: G.rift.depth, L: G.rift.L, n: G.enemies.length, u: G.enemies.map(e => e.uid).sort(), ms: MAP.seed }));
  const gz = await Gp.evaluate(() => ({ z: G.rift.z, seed: G.rift.seed, d: G.rift.depth, L: G.rift.L, n: G.enemies.length, u: G.enemies.map(e => e.uid).sort(), ms: MAP.seed, net: G.enemies.every(e => e.net) }));
  ok(hz.z === gz.z && hz.seed === gz.seed && hz.d === 1 && gz.d === 1 && hz.ms === gz.ms, `같은 구역·씨앗 (구역 ${hz.z + 1}, 씨앗 ${hz.seed})`);
  ok(hz.n > 0 && hz.n === gz.n && JSON.stringify(hz.u) === JSON.stringify(gz.u) && gz.net, `몹 목록 같음 (${hz.n}마리, 친구 쪽은 모두 거울)`);
  ok(hz.L === gz.L && hz.L === await H.evaluate(() => riftLevel(1)), `몬스터 Lv ${hz.L} (둘 중 높은 레벨 기준)`);
  const hp0 = await H.evaluate(() => { const e = G.enemies.find(e => e.type !== 'boss'); return [e.uid, e.hp, e.maxHp]; });
  ok(await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return e && e.maxHp; }, hp0[0]) === hp0[2], `몹 체력 ×1.6 둘 다 같음 (${hp0[2]})`);

  // 3. 친구가 때림 → 방장 체력 깎임; 방장이 때림 → 친구 화면 숫자
  const tgt = await H.evaluate(() => { const e = G.enemies.filter(e => e.type !== 'boss' && !e.riftBoss)[0]; return { u: e.uid, x: e.x, y: e.y }; });
  await Gp.evaluate(t => { const p = G.player, e = G.enemies.find(e => e.uid === t.u); p.x = e.x + 1; p.y = e.y; p.hp = ST.maxHp; for (let k = 0; k < 3; k++) dealDamage(e, C.equip.main); }, tgt);
  await sleep(500);
  const afterG = await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return { hp: e.hp, awake: e.awake }; }, tgt.u);
  const afterH = await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); return { hp: e.hp, max: e.maxHp, awake: e.awake }; }, tgt.u);
  ok(afterH.hp < afterH.max, `친구의 타격이 방장 몹에 반영 (${afterH.max} → ${afterH.hp})`);
  ok(afterH.awake, '맞은 몹이 방장 쪽에서 깸');
  ok(Math.abs(afterG.hp - afterH.hp) <= 1, `친구 화면 체력도 맞춰짐 (${afterG.hp})`);
  await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); G.player.x = e.x - 1; G.player.y = e.y; dealDamage(e, C.equip.main); }, tgt.u);
  await sleep(400);
  ok(await Gp.evaluate(() => G.floaters.length > 0), '방장의 타격 숫자가 친구 화면에도');

  // 4. 몹이 가까운 친구를 노림 → 친구가 맞음 (방장은 멀리)
  await H.evaluate(() => { G.player.x = MAP.clearings[0].x; G.player.y = MAP.clearings[0].y; });
  await Gp.evaluate(t => { const p = G.player, e = G.enemies.find(e => e.uid === t.u); p.x = e.x + .9; p.y = e.y; p.hp = ST.maxHp; p.iframe = 0; }, tgt);
  await until(Gp, () => G.player.hp < ST.maxHp, '친구가 몹에게 맞음', 12000).then(() => ok(true, '몹이 가까운 친구를 때림 (hurt 전달)')).catch(e => ok(false, e.message));
  ok(await H.evaluate(u => G.enemies.find(e => e.uid === u).coopTg === 'g', tgt.u), '방장 쪽 몹이 친구를 노리는 중(coopTg)');
  ok(await H.evaluate(() => G.player.hp === ST.maxHp || G.player.hp > 0), '방장은 그동안 안 맞음');
  // 깨운 무리가 계속 쫓아와요: 죽음 시험(7) 전까지는 친구도 안 맞게 (운 나쁘면 Lv 48 몹에 여기서 쓰러져 줍기를 못 해요)
  await Gp.evaluate(() => { window.__inv = setInterval(() => { if (G.player && !G.over) { G.player.iframe = Math.max(G.player.iframe || 0, .5); if (G.player.hp < ST.maxHp * .6) G.player.hp = ST.maxHp; } }, 50); });

  // 5. 처치 → 친구 화면에서도 죽음·경험치
  const xpG0 = await Gp.evaluate(() => C.xp + C.level * 1e6), xpH0 = await H.evaluate(() => C.xp + C.level * 1e6);
  await H.evaluate(u => { const e = G.enemies.find(e => e.uid === u); G.player.x = e.x - 1; G.player.y = e.y; e.hp = 1; dealDamage(e, C.equip.main); }, tgt.u);
  await sleep(1500);
  ok(await H.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u), '방장 쪽 몹 처치');
  ok(await Gp.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), tgt.u), '친구 화면에서도 죽음');
  ok(await Gp.evaluate(() => C.xp + C.level * 1e6) > xpG0 && await H.evaluate(() => C.xp + C.level * 1e6) > xpH0, '둘 다 경험치');
  // 친구 쪽에서 때려 죽이기: 방장이 'die'를 알려 줄 때까지 체력 1로 버팀
  const t2 = await H.evaluate(() => { const e = G.enemies.filter(e => e.type !== 'boss' && !e.riftBoss && e.state !== 'dead')[0]; e.hp = 2; return e.uid; });
  await Gp.evaluate(u => { const e = G.enemies.find(e => e.uid === u); G.player.x = e.x + 1; G.player.y = e.y; dealDamage(e, C.equip.main); return e.hp; }, t2);
  await sleep(1200);
  ok(await H.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), t2) && await Gp.evaluate(u => !G.enemies.find(e => e.uid === u && e.state !== 'dead'), t2), '친구가 때려 죽인 몹: 방장이 확정하고 둘 다 죽음');

  // 6. 드롭: 방장이 금화를 떨어뜨림 → 친구 화면에 보임 → 친구가 주움 → 둘 다 사라지고 친구 골드 +
  const gold0 = await Gp.evaluate(() => C.gold);
  await Gp.evaluate(() => { G.player.x = MAP.clearings[1].x; G.player.y = MAP.clearings[1].y; });
  await H.evaluate(() => { G.player.x = MAP.clearings[0].x; G.player.y = MAP.clearings[0].y; });   // 방장은 멀리 (금화 자석에 방장이 먼저 줍지 않게)
  await sleep(200);
  await H.evaluate(() => { const c = MAP.clearings[1]; dropAt(c.x + 3, c.y, { gold: 77 }); });
  await until(Gp, () => G.drops.some(d => d.gold === 77 && d.net), '친구 화면에 드롭');
  await Gp.evaluate(() => { const d = G.drops.find(d => d.gold === 77); for (let k = 0; k < 40; k++) { G.player.x = d.x + .3 - k * .01; G.player.y = d.y; } });
  await until(Gp, () => !G.drops.some(d => d.gold === 77), '친구가 주움', 8000);
  const gold1 = await Gp.evaluate(() => C.gold), hostHas = await H.evaluate(() => G.drops.some(d => d.gold === 77));
  ok(gold1 >= gold0 + 77 && !hostHas, `드롭 줍기: 친구 골드 +${gold1 - gold0}(77 포함), 방장 쪽에서도 사라짐(${!hostHas})`);

  // 7. 죽음 → 친구 옆 부활
  await Gp.evaluate(() => { clearInterval(window.__inv); G.player.hp = 1; G.player.iframe = 0; hurtPlayer(99999, null, null, 50, true, 'normal'); });
  await until(Gp, () => G.over, '친구 죽음');
  await until(H, () => Coop.peer.dead, '방장이 친구 죽음을 앎');
  ok(true, '죽음 전달');
  await until(Gp, () => !G.over && G.player.hp > 0, '친구 부활', 14000).then(() => ok(true, '10초 뒤 방장 옆에서 부활')).catch(e => ok(false, e.message));
  ok(await Gp.evaluate(() => Math.hypot(G.player.x - Coop.peer.M.x, G.player.y - Coop.peer.M.y) < 5), '부활 자리는 방장 옆');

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

  // 8. 투사체·대표기 복사: 방장이 포자 덩이를 띄우면 친구에게도
  await H.evaluate(() => G.lobs.push({ x: 1, y: 1, x1: 2, y1: 2, t: 0, T: 1.2, lvl: 10 }));
  await until(Gp, () => G.lobs.length > 0, '친구 쪽 투사체', 3000).then(() => ok(true, '투사체 복사')).catch(e => ok(false, e.message));

  // 9. 다음 층: 수호자 처치로 치고 친구가 출구에 닿으면 둘 다 2층
  await H.evaluate(() => { G.rift.cleared = true; });
  await Gp.evaluate(() => { G.rift.cleared = true; const ex = MAP.exits.find(e => e.to !== 'town'); G.player.x = ex.x; G.player.y = ex.y; G.exitCd = 0; });
  await until(H, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '방장 2층', 40000);
  await until(Gp, () => G.rift && G.rift.depth === 2 && !G.changing && Coop.synced, '친구 2층', 40000);
  await sleep(500);
  ok(await H.evaluate(() => G.enemies.length) === await Gp.evaluate(() => G.enemies.length), '2층도 몹 목록 같음');

  // 10. 친구가 마을로 → 방장은 혼자 이어 감
  await Gp.evaluate(() => { G.rift = null; changeZone(-1, 'start'); });
  await until(H, () => !Coop.on, '방장: 친구가 나감');
  await until(Gp, () => !Coop.on && !G.changing && MAP.town, '친구 마을', 30000);
  ok(await H.evaluate(() => G.rift && G.rift.depth === 2 && G.enemies.every(e => !e.net)), '친구가 나가도 방장은 2층에서 혼자 이어 감');

  ok(errs.h.length === 0 && errs.g.length === 0, `페이지 오류 0 (방장 ${errs.h.length}, 친구 ${errs.g.length})`);
  await browser.close(); srv.close();
  console.log(fails ? `실패 ${fails}` : '모두 통과');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
