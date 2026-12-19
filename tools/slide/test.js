#!/usr/bin/env node
// 벽 미끄러지기(game.js moveBy) 시험: 구역마다 벽에 붙은 자리를 골라 여덟 방향 키를 1초씩 누르고, 얼마나 갔는지·멈춘 횟수·벽 안에 들어갔는지 셈
// 사용 (저장소 맨 위에서): node tools/slide/test.js [구역…]   헤드리스 train.html(가짜 시계), ROOT=예전 판 폴더면 그 사본으로 같은 측정(전후 비교)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const ZS = process.argv.slice(2).length ? process.argv.slice(2) : ['forest1', 'spider1', 'goblin1', 'marsh2', 'castle2', 'frost1'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
const CLOCK = `(() => { let now = 0, q = []; performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {}; window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
srv.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING, null, { timeout: 60000 });
  let all = { n: 0, stuck: 0, far: 0, inWall: 0 };
  for (const zid of ZS) {
    const r = await page.evaluate(zid => {
      TRAINING.n = 0;
      const z = ZONES.findIndex(Z => Z.id === zid); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
      bake(); respawn(true);
      const p = G.player, KEYS = [['w'], ['w', 'd'], ['d'], ['d', 's'], ['s'], ['s', 'a'], ['a'], ['a', 'w']];
      // 벽에 붙은 자리: 걸을 수 있는데 .35칸 안에 막힌 땅, 씨앗 난수로 40곳
      let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const spots = []; const B = MAP_BOUNDS;
      for (let t = 0; t < 200000 && spots.length < 40; t++) {
        const x = B.x0 + rnd() * (B.x1 - B.x0), y = B.y0 + rnd() * (B.y1 - B.y0), b = blockedBy(x, y);
        if (b < -.3 && b > -.5 && !(PITS && gapDistFast(x, y) > -1.5)) spots.push([x, y]);
      }
      let n = 0, stuck = 0, far = 0, inWall = 0;
      for (const [x, y] of spots) for (const ks of KEYS) {
        G.enemies = []; G.drops = []; G.fields = []; G.curse = null; G.merch = null; G.gob = null;
        p.x = x; p.y = y; p.vx = p.vy = 0; p.roll = 0; p.atk = 0; p.dash = null; p.goto = null; p.hp = ST.maxHp; p.iceVx = p.iceVy = 0;
        G.keys.clear(); ks.forEach(k => G.keys.add(k));
        let bad = 0; for (let f = 0; f < 30; f++) { __tick(1000 / 30); G.enemies = []; if (blockedBy(p.x, p.y) > 0) bad = 1; }
        G.keys.clear();
        const d = Math.hypot(p.x - x, p.y - y); n++; far += d; if (d < .3) stuck++; inWall += bad;
      }
      G.keys.clear();
      return { n, stuck, far, inWall };
    }, zid);
    console.log(`${zid.padEnd(9)} 시도 ${r.n}  멈춤(.3칸 못 감) ${String(r.stuck).padStart(3)} (${(r.stuck / r.n * 100).toFixed(1)}%)  평균 이동 ${(r.far / r.n).toFixed(2)}칸/초  벽 안 ${r.inWall}`);
    for (const k in all) all[k] += r[k];
  }
  console.log(`전체      시도 ${all.n}  멈춤 ${all.stuck} (${(all.stuck / all.n * 100).toFixed(1)}%)  평균 이동 ${(all.far / all.n).toFixed(2)}칸/초  벽 안 ${all.inWall}`);
  await browser.close(); srv.close();
});
