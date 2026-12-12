#!/usr/bin/env node
// LoL식 스킬 조준(aim.js) 시험 — 폰: 스킬 버튼 끌어서 조준 → 떼면 그쪽으로 · ✕에서 떼면 취소 · 톡은 가까운 적에게 바로 · 조준 없는 스킬은 누르는 순간
// 사용 (저장소 맨 위에서): node tools/aim/phone.js    헤드리스 train.html(가짜 시계), 약 30초. SHOTS=폴더면 조준 표시 사진, ROOT=다른 폴더면 그 사본
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..')), OUT = process.env.SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/json' };
const CLOCK = `(() => { let now = 0, q = []; performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {}; window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
srv.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Aim, null, { timeout: 60000 });
  await page.evaluate(() => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === 'forest1'); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; window.__home = [c.x, c.y];
    window.__F = []; const af = window.addField; window.addField = function (x, y) { __F.push([x - G.player.x, y - G.player.y]); return af.apply(this, arguments); };
    window.__setup = (base, ids) => {
      C.equip.main = makeItem(base, 0, 1); C.equip.off = null; ST = computeStats();
      const st = skillState(); for (const id of ids) st.ranks[id] = 1;
      const hb = hotbar(); hb.fill(null); ids.forEach((id, i) => { hb[i] = id; }); skillBarKey = '';
      const p = G.player; p.x = __home[0]; p.y = __home[1]; p.yaw = 0; p.mp = 9999; p.hp = ST.maxHp; G.cds = {}; G.fields = []; __F.length = 0; G.arrows = []; G.enemies = []; G.cam = null;
      for (let k = 0; k < 20; k++) __tick(1000 / 30);
    };
    window.__foe = (dx, dy) => { const p = G.player; spawnEnemy('slime', p.x + dx, p.y + dy); const e = G.enemies[G.enemies.length - 1]; Object.assign(e, { dummy: true, awake: true, hp: 1e9, maxHp: 1e9, hx: e.x, hy: e.y, state: 'stun', t: 9 }); return e; };
    window.__run = n => { for (let k = 0; k < n; k++) __tick(1000 / 30); };
    const tp = document.querySelector('#trpanel, .trpanel'); if (tp) tp.style.display = 'none';
  });
  const tick = n => page.evaluate(n => __run(n), n);
  const cdp = await ctx.newCDPSession(page);
  const T = async (type, x, y) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); await page.waitForTimeout(40); };   // 브라우저가 터치 움직임을 화면 프레임에 맞춰 늦게 보내요
  const btn = id => page.evaluate(id => { const r = document.querySelector(`#touchui [data-t="${id}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id);
  const shot = async name => { if (!OUT) return; await tick(3); await page.screenshot({ path: `${OUT}/${name}.png` }); };
  await page.evaluate(() => __setup('wpn_st_n01', ['sf_burn', 'sf_fire', 'sf_chain', 'sf_frost']));
  await page.evaluate(() => { __foe(4, -1); __foe(3, 3); touch.t = 0; });
  await tick(5);
  const slots = await page.evaluate(() => touch.slots);
  // 1) drag burn (h0) up-left on screen
  let [bx, by] = await btn('h0');
  await T('touchStart', bx, by); await tick(2);
  ok(await page.evaluate(() => Aim.aiming && __F.length === 0), 'press shows aim, no cast yet');
  await shot('m1-press-auto');
  for (let k = 1; k <= 6; k++) { await T('touchMove', bx - 10 * k, by - 9 * k); await tick(1); }
  await shot('m2-drag-burn');
  const want = await page.evaluate(() => { const s = { dx: -60, dy: -54 }; const wx = s.dx + 2 * s.dy, wy = 2 * s.dy - s.dx; return Math.atan2(wy, wx); });
  await T('touchEnd'); await tick(15);
  let f = await page.evaluate(() => __F[__F.length - 1]);
  ok(f && Math.abs(Math.atan2(Math.sin(Math.atan2(f[1], f[0]) - want), Math.cos(Math.atan2(f[1], f[0]) - want))) < .2, 'release casts burn zone in the dragged direction ' + JSON.stringify(f) + ' want ' + want.toFixed(2));
  ok(await page.evaluate(() => !Aim.aiming && G.cds.sf_burn > 0), 'aim ends, cooldown starts');
  // 2) drag fireball, release on ✕ cancels
  await tick(10);
  [bx, by] = await btn('h1');
  await T('touchStart', bx, by); await tick(1);
  for (let k = 1; k <= 5; k++) { await T('touchMove', bx - 12 * k, by + 2 * k); await tick(1); }
  await shot('m3-drag-fire');
  const [xx, xy] = await page.evaluate(() => { const r = document.getElementById('aimx').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await T('touchMove', xx, xy); await tick(1);
  await shot('m4-over-cancel');
  ok(await page.evaluate(() => document.getElementById('aimx').classList.contains('hot')), 'cancel ✕ lights up under the finger');
  const na = await page.evaluate(() => G.arrows.length);
  await T('touchEnd'); await tick(3);
  ok(await page.evaluate(na => !Aim.aiming && !(G.cds.sf_fire > 0) && G.arrows.length === na, na), 'release on ✕ cancels the skill');
  // 3) tap = old auto aim at nearest enemy
  [bx, by] = await btn('h2');
  await T('touchStart', bx, by); await tick(1); await T('touchEnd'); await tick(3);
  ok(await page.evaluate(() => G.cds.sf_chain > 0), 'tap casts chain lightning at once (auto target)');
  // 4) self skill (frost ring) = old path, instant on press
  [bx, by] = await btn('h3');
  await T('touchStart', bx, by); await tick(1);
  ok(await page.evaluate(() => G.cds.sf_frost > 0 && !Aim.aiming), 'frost ring (no aim shape) casts on press as before');
  await T('touchEnd'); await tick(2);
  ok(errs.length === 0, 'no page errors');
  await browser.close(); srv.close();
});
