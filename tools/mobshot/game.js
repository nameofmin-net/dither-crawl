#!/usr/bin/env node
// 몹 사진·속도 (게임 크기, 헤드리스): 훈련장(train.html)에서 그 구역을 만들고 몹을 주인공 앞에 세워 실제 AI대로 몇 초 돌린 뒤
// 몹마다 둘레를 잘라 늘어놓는다 (몹마다 한 줄, TIMES 순간마다 한 칸, K배).
//
// 사용 (저장소 맨 위에서):
//   node tools/mobshot/game.js out.png marsh1 toad etoad lancer wisp      구역 id 다음에 적 id(도감 ENEMIES 키)
//   PERF=1 node tools/mobshot/game.js - marsh1 toad lancer                몹마다 30마리를 깨워 draw() 한 번 평균(ms)을 몹 없을 때와 비교
// 바꿀 수 있는 값: TIMES=1,1.6,2.2,2.8,3.4 · K=4 · RAD=1.6 (잘라 낼 반경, 칸) · ZT=2.6 (위로 잘라 낼 높이, 칸)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const TIMES = (process.env.TIMES || '1,1.6,2.2,2.8,3.4').split(',').map(Number), K = +(process.env.K || 4), RAD = +(process.env.RAD || 1.6), ZT = +(process.env.ZT || 2.6);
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
  window.__real = real;
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
// 도감 id → 게임에서 낳는 법 (populate와 같게)
const SPAWN = `window.__spawn = (id, x, y) => {
  const L = Math.min(LV_CAP, areaLevel(C.zone) + 1), el = { etoad: { kind: 'toad', r: .95 }, efrost: { kind: 'toad', r: 1 }, efurnace: { kind: 'furnace', r: .95 } }[id];
  const late = { e4: 4, e5: 5, e6: 6, e7: 7 }[id];
  if (el || late) { spawnEnemy('elite', x, y, L); const e = G.enemies[G.enemies.length - 1]; if (el) Object.assign(e, el); if (late) { const d = ELITE_OF[late]; Object.assign(e, { kind: d.kind, r: d.r, ename: d.name }); } return e; }
  spawnEnemy(id, x, y, L); return G.enemies[G.enemies.length - 1];
};`;
(async () => {
  const [out, zone, ...ids] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  await page.evaluate(SPAWN);
  await page.evaluate(zone => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; G.player.x = c.x; G.player.y = c.y; G.cam = null;
    for (let k = 0; k < 30; k++) __tick(1000 / 60);
  }, zone);
  if (process.env.PERF === '1') {
    const res = {};
    const run = async (id, n) => page.evaluate(([id, n]) => {
      G.enemies = []; const p = G.player;
      for (let k = 0; k < n; k++) { const a = k / n * 6.283, r = 2 + (k % 3) * 1.2; const e = __spawn(id, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .6); e.awake = true; e.state = 'chase'; }
      for (let k = 0; k < 60; k++) __tick(1000 / 60);
      let t = 0; const N = 120;
      for (let k = 0; k < N; k++) { for (const e of G.enemies) { e.hp = e.maxHp; } __tick(1000 / 60); const t0 = __real(); draw(); t += __real() - t0; }
      return t / N;
    }, [id, n]);
    res.none = await run(ids[0], 0);
    for (const id of ids) res[id] = await run(id, 30);
    console.log(JSON.stringify(Object.fromEntries(Object.entries(res).map(([k, v]) => [k, +v.toFixed(2)]))));
    await browser.close(); srv.close(); return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mobgame-')), rows = [];
  for (const id of ids) {
    const files = await page.evaluate(([id, TIMES, RAD, ZT]) => {
      G.enemies = []; G.foeArrows = []; G.bombs = []; G.orbs = []; G.flames = []; G.mists = [];
      const p = G.player; p.yaw = .785; const e = __spawn(id, p.x + 2.6, p.y + 2.6); e.awake = true; e.state = 'chase'; e.cd = .3;
      let t = 0; const outs = [];
      for (const T of TIMES) {
        while (t < T) { p.hp = ST.maxHp; p.iframe = 1; e.hp = e.maxHp; __tick(1000 / 30); t += 1 / 30; }
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [dx, dy] of [[-RAD, -RAD], [RAD, RAD], [-RAD, RAD], [RAD, -RAD]]) for (const z of [0, ZT]) { const q = project(e.x + dx, e.y + dy, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
        const w = 2 * Math.round((x1 - x0) / 2), h = 2 * Math.round((y1 - y0) / 2), cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2);
        x0 = cx - w / 2; y0 = cy - h / 2;
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
        c2.putImageData(im, 0, 0); outs.push(cv.toDataURL('image/png'));
      }
      return outs;
    }, [id, TIMES, RAD, ZT]);
    rows.push([id, files.map((u, i) => { const f = path.join(tmp, `${id}-${i}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; })]);
  }
  const py = `import sys, json
from PIL import Image
rows = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [[Image.open(f).convert('RGB') for f in r] for _, r in rows]
w = max(i.size[0] for r in ims for i in r); h = max(i.size[1] for r in ims for i in r)
sheet = Image.new('RGB', (w * K * len(ims[0]), h * K * len(ims)), (20, 20, 24))
for j, r in enumerate(ims):
  for i, im in enumerate(r): sheet.paste(im.resize((im.size[0] * K, im.size[1] * K), Image.NEAREST), (i * w * K, j * h * K))
sheet.save(out)`;
  execFileSync('python3', ['-c', py, JSON.stringify(rows), String(K), out]);
  console.log('sheet', out);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
