#!/usr/bin/env node
// 정예 오라 시험 (헤드리스 훈련장): 정예 하나와 둘레·먼 몹을 세우고 버프가 나눠지는지·효과(이동·공격 속도·피해 감소·보호막·금강신·호흡)를 재고 사진을 찍어요.
//   node tools/elite-aura/test.js [사진 폴더]      ZONE=forest2 · AURA=dash,haste (사진 속 정예 오라)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(path.join(__dirname, '..', '..')), OUT = process.argv[2], ZONE = process.env.ZONE || 'forest2', AURA = (process.env.AURA || 'dash,haste').split(',');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
const serve = () => new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const CLOCK = `(() => { let now = 0, q = []; performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {}; window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
(async () => {
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  const r = await page.evaluate(([zone]) => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = [];
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; G.player.x = c.x; G.player.y = c.y; G.cam = null;
    for (let k = 0; k < 20; k++) __tick(1000 / 60);
    const p = G.player, L = areaLevel(z) + 1, out = {};
    const mk = (t, x, y) => { spawnEnemy(t, x, y, L); return G.enemies[G.enemies.length - 1]; };
    const setup = aura => {
      G.enemies = [];
      const el = mk('elite', p.x + 3, p.y); el.aura = aura; el.affix = [];
      const near = mk('horn', p.x + 5, p.y + 2), far = mk('horn', p.x + 3, p.y + 12);
      return { el, near, far };
    };
    // 1) 나눠 주기
    { const { el, near, far } = setup(['dash']); __tick(1000 / 60); out.share = { elite: el.bfm, near: near.bfm, far: far.bfm }; }
    // 2) 질주: 같은 몹 둘을 깨워 1초 쫓게 해서 걸은 거리
    const walk = aura => { const { near, far } = setup(aura); for (const e of [near, far]) { e.awake = true; e.state = 'chase'; e.cd = 99; } const el = G.enemies[0]; el.x = p.x + 14; el.y = p.y; el.cd = 99; near.x = p.x + 13; near.y = p.y + 1.5; far.x = p.x - 1.5; far.y = p.y + 13.5; const a0 = [near.x, near.y, far.x, far.y]; for (let k = 0; k < 15; k++) { p.hp = ST.maxHp; p.iframe = 1; __tick(1000 / 30); } return [Math.hypot(near.x - a0[0], near.y - a0[1]), Math.hypot(far.x - a0[2], far.y - a0[3])].map(v => +v.toFixed(2)); };
    out.dashWalk = [walk(['dash'])[0], walk([])[0]];   // 같은 자리에서 오라 있을 때·없을 때
    // 3) 피해 감소·보호막: 같은 무기로 열 번
    const hitAvg = aura => { const { near } = setup(aura); near.awake = true; __tick(1000 / 60); near.bfBar = 0; let s = 0; for (let k = 0; k < 300; k++) { near.hp = near.maxHp = 1e9; const h0 = near.hp; dealDamageNow(near, C.equip.main, 1); s += h0 - near.hp; } return Math.round(s / 300); };
    out.hitPlain = hitAvg([]); out.hitDr = hitAvg(['dr']);
    { const { near } = setup(['barrier']); near.awake = true; for (let k = 0; k < 3; k++) __tick(1000 / 60); out.barrier = [near.bfBar, Math.round(near.maxHp * .12)]; }
    // 4) 금강신: 밀침
    const push = aura => { const { near } = setup(aura); __tick(1000 / 60); near.vx = near.vy = 0; dealDamageNow(near, C.equip.main, 1); return +Math.hypot(near.vx, near.vy).toFixed(2); };
    out.kbPlain = push([]); out.kbIron = push(['iron']);
    // 5) 호흡
    { const { near } = setup(['breath']); near.awake = true; near.cd = 99; near.hp = near.maxHp * .5; for (let k = 0; k < 60; k++) { p.iframe = 1; __tick(1000 / 60); } out.breath = +(near.hp / near.maxHp).toFixed(3); }
    // 6) 정예가 죽으면 꺼짐
    { const { el, near } = setup(['dash']); __tick(1000 / 60); const before = near.bfm; el.hp = 0; killEnemy(el); __tick(1000 / 60); __tick(1000 / 60); out.afterDeath = [before, near.bfm]; }
    // 7) 굴림: 정예 200마리
    { const cnt = {}; let two = 0; for (let k = 0; k < 200; k++) { G.enemies = []; const e = mk('elite', p.x + 3, p.y); e.lvl = k < 100 ? 10 : 30; rollAura(e); if (e.aura.length === 2) two++; for (const a of e.aura) cnt[a] = (cnt[a] || 0) + 1; } out.roll = cnt; out.two = two; }
    G.enemies = [];
    return out;
  }, [ZONE]);
  console.log(JSON.stringify(r));
  const ok = r.share.elite === 1 && r.share.near === 1 && r.share.far === 0 && r.dashWalk[0] > r.dashWalk[1] * 1.2 && r.hitDr < r.hitPlain * .85 && r.barrier[0] === r.barrier[1] && r.kbIron < r.kbPlain * .3 && r.breath > .5 && r.afterDeath[1] === 0 && !errs.length;
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true });
    const shots = await page.evaluate(([aura]) => {
      const p = G.player, L = areaLevel(C.zone) + 1, outs = [];
      G.enemies = [];
      spawnEnemy('elite', p.x + 3, p.y - 1, L); const el = G.enemies[G.enemies.length - 1]; el.aura = aura; el.affix = ['tough'];
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; spawnEnemy(k % 2 ? 'fox' : 'horn', el.x + Math.cos(a) * (2 + k % 3 * 1.3), el.y + Math.sin(a) * (2 + k % 3 * 1.3), L); }
      spawnEnemy('horn', el.x - 9, el.y + 4, L);
      for (const e of G.enemies) { e.state = restState(e.type); e.t = 0; }   // 잠든 채로 (자리를 지켜야 고리가 다 보여요)
      for (const T of [8, 20]) { for (let k = 0; k < T; k++) { p.hp = ST.maxHp; p.iframe = 1; for (const e of G.enemies) e.cd = 99; __tick(1000 / 30); } outs.push(document.getElementById('c').toDataURL('image/png')); }
      return outs;
    }, [AURA]);
    shots.forEach((u, i) => fs.writeFileSync(path.join(OUT, `aura-${AURA.join('-')}-${i}.png`), Buffer.from(u.split(',')[1], 'base64')));
    console.log('shots', OUT);
  }
  console.log(ok ? 'PASS' : 'FAIL');
  await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
