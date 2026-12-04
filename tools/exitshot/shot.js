#!/usr/bin/env node
// 지역이 바뀌는 출구 사진(헤드리스): 다음(또는 앞) 지역이 다른 출구마다 그 둘레를 잘라 K배 PNG.
// 훈련장(train.html)을 열어 구역을 만들고(씨앗 SEED) 주인공을 출구 몇 칸 안쪽에 세워 가짜 시계로 돌린 뒤 찍는다.
//
// 사용 (저장소 맨 위에서):
//   node tools/exitshot/shot.js 폴더               exit-{구역}-{가는 구역}.png
//   ZONES=forest3,castle3 …                        그 구역만
//   SEED=7 K=3 R=8.5 IN=3.2 …                      씨앗·배율·잘라 낼 반경(칸)·주인공이 출구에서 들어와 선 거리(칸)
//   GIF=1 …                                        움직임 GIF도(ffmpeg, 45프레임)
//   PERF=1 …                                       출구 앞 draw() 한 번(ms)
//   ROOT=다른 폴더 …                               그 사본으로(예: git worktree로 꺼낸 예전 판)
// 필요한 것: Playwright(크로미움), python3 PIL, (GIF) ffmpeg
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const OUT = path.resolve(process.argv[2] || '.');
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
  let now = 0, q = []; window.__real = performance.now.bind(performance);
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
const K = +(process.env.K || 3), R = +(process.env.R || 8.5), IN = +(process.env.IN || 3.2), SEED = +(process.env.SEED || 7);
const up = (f, k = K) => execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(${JSON.stringify(f)})\nim.resize((im.width*${k},im.height*${k}),Image.NEAREST).save(${JSON.stringify(f)})`]);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  await page.evaluate(() => { window.gateLock = () => null; });   // 잠긴 문(붉은 고리) 대신 열린 문으로 찍어요
  // 지역이 바뀌는 출구가 있는 구역들
  const all = await page.evaluate(() => ZONES.map((Z, z) => ({ id: Z.id, z, to: [walkPrev(z), walkNext(z)].filter(t => t >= 0 && (ZONES[t].region || 0) !== (Z.region || 0)) })).filter(o => o.to.length && !ZONES[o.z].sea));
  const want = process.env.ZONES ? process.env.ZONES.split(',') : null;
  for (const o of all) {
    if (want && !want.includes(o.id)) continue;
    const exits = await page.evaluate(([z, seed]) => {
      TRAINING.n = 0; G.enemies = [];
      C.zone = z; C.ways = ZONES.map((_, k) => k); window.MAP = generateZone(z, seed);
      bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
      for (let k = 0; k < 10; k++) __tick(1000 / 60);
      return MAP.exits.map(e => ({ x: e.x, y: e.y, to: e.to, ox: e.ox, oy: e.oy }));
    }, [o.z, SEED]);
    for (const ex of exits) {
      if (typeof ex.to !== 'number' || !o.to.includes(ex.to)) continue;
      const toId = await page.evaluate(t => ZONES[t].id, ex.to);
      const name = `exit-${o.id}-${toId}`;
      const frames = process.env.GIF === '1' ? 45 : 1;
      const urls = await page.evaluate(([ex, R, IN, frames]) => {
        const p = G.player; p.x = ex.x - ex.ox * IN; p.y = ex.y - ex.oy * IN; p.yaw = Math.atan2(ex.oy, ex.ox); p.hp = ST.maxHp; G.cam = null; G.exitCd = 99;
        G.enemies = [];
        for (let k = 0; k < 40; k++) __tick(1000 / 60);
        const cx = ex.x - ex.ox * IN * .55, cy = ex.y - ex.oy * IN * .55, out = [];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [dx, dy] of [[-R, -R], [R, R], [-R, R], [R, -R]]) for (const z of [0, 4]) { const q = project(cx + dx, cy + dy, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
        x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W - 1, x1 | 0); y1 = Math.min(H - 1, y1 | 0);
        for (let f = 0; f < frames; f++) {
          G.exitCd = 99; __tick(1000 / 30);
          const uc = window.updateCamera; window.updateCamera = () => setClip(x0, y0, x1, y1);
          try { draw(); } finally { window.updateCamera = uc; }
          const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
          for (let y = 0; y < h; y++) u.set(pix.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
          c2.putImageData(im, 0, 0); out.push(cv.toDataURL('image/png'));
        }
        return out;
      }, [ex, R, IN, frames]);
      if (frames === 1) { const f = path.join(OUT, name + '.png'); fs.writeFileSync(f, Buffer.from(urls[0].split(',')[1], 'base64')); up(f); console.log(name + '.png'); }
      else {
        const dir = path.join(OUT, name + '_f'); fs.mkdirSync(dir, { recursive: true });
        urls.forEach((u, i) => fs.writeFileSync(path.join(dir, String(i).padStart(3, '0') + '.png'), Buffer.from(u.split(',')[1], 'base64')));
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, '%03d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=none`, path.join(OUT, name + '.gif')]);
        fs.rmSync(dir, { recursive: true }); console.log(name + '.gif');
      }
      if (process.env.PERF === '1') {
        const ms = await page.evaluate(() => { const T = (n, f) => { const t0 = __real(); for (let i = 0; i < n; i++) f(); return (__real() - t0) / n; }; return T(120, () => { G.time += 1 / 60; draw(); }); });
        console.log(`  perf ${name}: draw ${ms.toFixed(2)} ms`);
      }
    }
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
