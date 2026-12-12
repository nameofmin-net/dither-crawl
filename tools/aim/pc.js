#!/usr/bin/env node
// LoL식 스킬 조준(aim.js) 시험 — PC: 스킬 키 → 조준 표시 → 클릭·우클릭 떼기·같은 키 두 번·Esc/우클릭 취소·바로/떼면 모드·패드(가짜 키)는 바로·제 몸 스킬은 바로, 지팡이·활·양손검·창
// 사용 (저장소 맨 위에서): node tools/aim/pc.js    헤드리스 train.html(가짜 시계), 약 30초. SHOTS=폴더면 조준 표시 사진, ROOT=다른 폴더면 그 사본
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..')), OUT = process.env.SHOTS || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
const CLOCK = `(() => { let now = 0, q = []; performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {}; window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
srv.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: +(process.env.VWW || 1920), height: +(process.env.VWH || 1080) } })).newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Aim, null, { timeout: 60000 });
  await page.evaluate(() => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === 'forest1'); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; window.__home = [c.x, c.y];
    window.__setup = (base, ids) => {
      C.equip.main = makeItem(base, 0, 1); C.equip.off = null; ST = computeStats();
      const st = skillState(); for (const id of ids) st.ranks[id] = 1;
      const hb = hotbar(); hb.fill(null); ids.forEach((id, i) => { hb[i] = id; }); skillBarKey = '';
      const p = G.player; p.x = __home[0]; p.y = __home[1]; p.yaw = 0; p.mp = 9999; p.hp = ST.maxHp; G.cds = {}; G.fields = []; __F.length = 0; G.arrows = []; G.enemies = []; G.cam = null;
      for (let k = 0; k < 20; k++) __tick(1000 / 30);
    };
    window.__foe = (dx, dy) => { const p = G.player; spawnEnemy('slime', p.x + dx, p.y + dy); const e = G.enemies[G.enemies.length - 1]; Object.assign(e, { dummy: true, awake: true, hp: 1e9, maxHp: 1e9, hx: e.x, hy: e.y, state: 'stun', t: 9 }); return e; };
    window.__scr = (x, y, z = 0) => { const q = project(x, y, z), r = canvas.getBoundingClientRect(), s = Math.max(r.width / VW, r.height / VH); return [r.left + (r.width - VW * s) / 2 + (q.sx - viewX + .5) * s, r.top + (r.height - VH * s) / 2 + (q.sy - viewY + .5) * s]; };
    window.__run = n => { for (let k = 0; k < n; k++) __tick(1000 / 30); };
    window.__F = []; const af = window.addField; window.addField = function (x, y, r, t, o) { __F.push([x - G.player.x, y - G.player.y]); return af.apply(this, arguments); };
  });
  const tick = n => page.evaluate(n => __run(n), n);
  const shot = async name => { if (!OUT) return; await tick(1); const [cx, cy] = await page.evaluate(() => __scr(G.player.x, G.player.y, 0)); await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: Math.max(0, cx - 480), y: Math.max(0, cy - 290), width: 960, height: 540 } }); };
  const at = (dx, dy, z = 0) => page.evaluate(([dx, dy, z]) => __scr(G.player.x + dx, G.player.y + dy, z), [dx, dy, z]);
  // 1) 지팡이: 3 = 불길 지대(땅), 4 = 화염구(직선), 5 = 연쇄 번개(대상), 6 = 낙뢰, 2(우클릭) = 회오리
  await page.evaluate(() => __setup('wpn_st_n01', ['sf_twister', 'sf_burn', 'sf_fire', 'sf_chain', 'sf_bolt', 'sf_u_meteor']));
  await page.evaluate(() => { __foe(4, -1); __foe(5.5, 2); __foe(-3, 3); });
  let [mx, my] = await at(3.2, 1.6); await page.mouse.move(mx, my); await tick(2);
  await page.keyboard.press('3'); await tick(2);
  await ok(await page.evaluate(() => Aim.aiming && G.fields.length === 0), 'key 3 starts aiming (no cast yet)');
  await shot('1-burn-aim');
  await page.mouse.click(mx, my); await tick(15);
  let f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1], Aim.aiming]; });
    await ok(f && Math.hypot(f[0] - 3.2, f[1] - 1.6) < .5 && !f[2], 'click casts burn zone at the clicked ground');
  await ok(await page.evaluate(() => G.cds.sf_burn > 0), 'cooldown started');
  await tick(10);
  // out of range: clamp to 6
  [mx, my] = await at(-9, -6); await page.mouse.move(mx, my); await tick(1);
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; });
  await page.keyboard.press('3'); await tick(1); await shot('2-burn-far-aim');
  await page.mouse.click(mx, my); await tick(15);
  f = await page.evaluate(() => { const p = G.player, f = G.fields[G.fields.length - 1]; return f && [Math.hypot(f.x - p.x, f.y - p.y), Math.atan2(f.y - p.y, f.x - p.x)]; });
    await ok(f && f[0] <= 6.01 && Math.abs(f[1] - Math.atan2(-6, -9)) < .15, 'far click clamps to 6 tiles in that direction');
  // Esc cancel / right click cancel
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; });
  await page.keyboard.press('3'); await tick(1); await page.keyboard.press('Escape'); await tick(1);
  await ok(await page.evaluate(() => !Aim.aiming && !$('menu').classList.contains('open') && G.fields.length === 0), 'Esc cancels aim (menu stays closed)');
  await page.keyboard.press('3'); await tick(1); await page.mouse.click(mx, my, { button: 'right' }); await tick(1);
  await ok(await page.evaluate(() => !Aim.aiming && G.fields.length === 0 && !(G.cds.sf_twister > 0)), 'right click cancels aim without casting the RMB skill');
  // line: fireball toward cursor
  [mx, my] = await at(0, 5); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('4'); await tick(1); await shot('3-fire-aim');
  await page.mouse.click(mx, my); await tick(16);   // 화염구는 .46초 불을 모았다가 쏴요 (12/12 스킬 피드백 4묶음)
  let ar = await page.evaluate(() => { const a = G.arrows[G.arrows.length - 1]; return a && Math.atan2(a.dy, a.dx); });
  await ok(ar != null && Math.abs(ar - Math.PI / 2) < .1, 'fireball flies toward the clicked direction (' + (ar && ar.toFixed(2)) + ')');
  await tick(20);
  // target: chain lightning, hover enemy at (-3, 3)
  [mx, my] = await page.evaluate(() => { const e = G.enemies[2]; return __scr(e.x, e.y, .6); }); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('5'); await tick(1); await shot('4-chain-aim');
  await page.mouse.click(mx, my); await tick(3);
  await ok(await page.evaluate(() => G.cds.sf_chain > 0 && Math.abs(angDiff(G.player.yaw, Math.atan2(G.enemies[2].y - G.player.y, G.enemies[2].x - G.player.x))) < .3), 'chain lightning turns to the hovered enemy behind');
  await tick(20);
  // same key twice = cast at cursor
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; });
  [mx, my] = await at(2, -4); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('6'); await tick(1); await page.keyboard.press('6'); await tick(15);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] - 2, f[1] + 4) < .6, 'pressing the key again casts at the cursor ' + JSON.stringify(f));
  await tick(20);
  // RMB hold → release
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; });
  [mx, my] = await at(-2, -3); await page.mouse.move(mx, my); await tick(1);
  await page.mouse.down({ button: 'right' }); await tick(2);
  await ok(await page.evaluate(() => Aim.aiming && G.fields.length === 0), 'RMB down shows the aim');
  await shot('5-rmb-twister-aim');
  await page.mouse.up({ button: 'right' }); await tick(2);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] + 2, f[1] + 3) < .6, 'RMB release casts twister at cursor ' + JSON.stringify(f));
  await tick(30);
  // ult meteor
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; skillState().ranks.sf_u_meteor = 1; skillState().picks.staff = { 20: 'sf_u_meteor' }; });
  [mx, my] = await at(5, 3); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('r'); await tick(1); await shot('6-meteor-aim');
  await page.mouse.click(mx, my); await tick(2);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] - 5, f[1] - 3) < .6, 'R ult meteor lands at click ' + JSON.stringify(f));
  await tick(90);
  // gamepad/phone (synthetic key) = instant, old behaviour
  await page.evaluate(() => { G.cds = {}; G.fields = []; __F.length = 0; padKey('keydown', '3'); padKey('keyup', '3'); });
  await tick(15);
  await ok(await page.evaluate(() => !Aim.aiming && __F.length === 1), 'synthetic key (gamepad) still casts instantly');
  // quick mode
  await page.evaluate(() => { Aim.setMode('quick'); G.cds = {}; G.fields = []; __F.length = 0; });
  [mx, my] = await at(-4, 1); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('3'); await tick(15);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1], Aim.aiming]; });
  await ok(f && Math.hypot(f[0] + 4, f[1] - 1) < .6 && !f[2], 'quick mode casts at cursor on key press ' + JSON.stringify(f));
  // release mode
  await page.evaluate(() => { Aim.setMode('release'); G.cds = {}; G.fields = []; __F.length = 0; });
  [mx, my] = await at(1, 4); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.down('3'); await tick(2);
  await ok(await page.evaluate(() => Aim.aiming && G.fields.length === 0), 'release mode: aiming while held');
  await page.keyboard.up('3'); await tick(15);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] - 1, f[1] - 4) < .6, 'release mode: key up casts ' + JSON.stringify(f));
  await page.evaluate(() => Aim.setMode('click'));
  // self skill: instant (mana ward)
  await page.evaluate(() => __setup('wpn_st_n01', ['sf_ward', 'sf_frost']));
  await page.keyboard.press('3'); await tick(1);
  await ok(await page.evaluate(() => !Aim.aiming && G.cds.sf_frost > 0), 'self skill (frost ring) casts instantly');
  // other weapons: bow rain / leap / target
  await page.evaluate(() => __setup('wpn_bw_n01', ['bw_u_hawk', 'bw_rain', 'bw_pierce', 'bw_mark', 'bw_smoke']));
  await page.evaluate(() => { __foe(6, 0); __foe(3, 4); });
  [mx, my] = await at(-3, 5); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('3'); await tick(1); await shot('7-bow-rain-aim'); await page.mouse.click(mx, my); await tick(40);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] + 3, f[1] - 5) < .6, 'arrow rain at click ' + JSON.stringify(f));
  await tick(40);
  [mx, my] = await at(1, -6); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('4'); await tick(1); await shot('8-bow-pierce-aim'); await page.mouse.click(mx, my); await tick(12);
  ar = await page.evaluate(() => { const a = G.arrows.find(a => a.sk === 'bw_pierce'); return a && Math.atan2(a.dy, a.dx); });
  await ok(ar != null && Math.abs(Math.atan2(Math.sin(ar - Math.atan2(-6, 1)), Math.cos(ar - Math.atan2(-6, 1)))) < .12, 'pierce arrow toward click ' + (ar && ar.toFixed(2)));
  await tick(40);
  [mx, my] = await at(4, 2); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('6'); await tick(1); await shot('9-bow-smoke-aim'); await page.mouse.click(mx, my); await tick(30);
  f = await page.evaluate(() => { const f = __F[__F.length - 1]; return f && [f[0], f[1]]; });
  await ok(f && Math.hypot(f[0] - 4, f[1] - 2) < .8, 'smoke arrow lands at click ' + JSON.stringify(f));
  await tick(40);
  // cleave leap
  await page.evaluate(() => __setup('wpn_2h_n01', ['cl_spin', 'cl_leap', 'cl_giant']));
  const p0 = await page.evaluate(() => [G.player.x, G.player.y]);
  [mx, my] = await at(-2.5, -1.5); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('3'); await tick(1); await shot('10-cleave-leap-aim'); await page.mouse.click(mx, my); await tick(40);
  f = await page.evaluate(p0 => [G.player.x - p0[0], G.player.y - p0[1]], p0);
  await ok(Math.hypot(f[0] + 2.5, f[1] + 1.5) < .8, 'leap lands at the clicked spot ' + JSON.stringify(f.map(v => +v.toFixed(2))));
  [mx, my] = await at(2, 3); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('4'); await tick(1); await shot('11-cleave-wave-aim'); await page.keyboard.press('Escape'); await tick(1);
  // spear cone, dagger target
  await page.evaluate(() => __setup('wpn_sp_n01', ['th_wall', 'th_shaft', 'th_u_rain']));
  [mx, my] = await at(-1, 3); await page.mouse.move(mx, my); await tick(1);
  await page.keyboard.press('3'); await tick(1); await shot('12-spear-cone-aim'); await page.keyboard.press('Escape');
  await ok(errs.length === 0, 'no page errors');
  await browser.close(); srv.close();
});
