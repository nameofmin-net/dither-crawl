#!/usr/bin/env node
// 몹 사진(헤드리스): 도감 적 탭의 몹을 순환 중 몇 순간씩 찍어 한 장에 늘어놓는다 (몹마다 한 줄, 4배 확대).
// 도감이 몹을 돌리는 그대로(걷기·예고·공격)를 가짜 시계로 넘기며 캔버스 가운데를 잘라 낸다.
//
// 사용 (저장소 맨 위에서):
//   node tools/mobshot/shot.js out.png toad etoad lancer wisp      적 id(도감 ENEMIES 키)마다 한 줄
// 바꿀 수 있는 값: TIMES=.3,1.1,1.9,2.6,3.3 (찍을 순간, 초) · CROP=x,y,w,h (도감 캔버스 안에서 잘라 낼 칸) · K=4 (확대)
//   GIF=1 이면 out.gif 하나에 첫 몹을 TIMES 처음~끝 동안 20fps로 (FPS=20, DUR=4)
// 필요한 것: Playwright(크로미움), python3 PIL (늘어놓기), ffmpeg (GIF)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync, spawn } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const TIMES = (process.env.TIMES || '.3,1.1,1.9,2.6,3.3').split(',').map(Number);
const CROP = (([x, y, w, h]) => ({ x, y, w, h }))((process.env.CROP || '95,84,130,136').split(',').map(Number));
const K = +(process.env.K || 4);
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
  let now = 0, q = [];
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
  window.__still = () => { const t = window.drawTufts, l = window.drawLeaves; window.drawTufts = () => t(0); window.drawLeaves = () => l(0); };
})();`;
(async () => {
  const [out, ...ids] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/gallery.html`);
  await page.waitForFunction(() => window.__gal);
  await page.evaluate(() => { __still(); __gal.tab('enemy'); });
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mobshot-'));
  const grab = async (file) => {
    const b = await page.evaluate(C => document.getElementById('c').toDataURL ? (() => { const c = document.createElement('canvas'); c.width = C.w; c.height = C.h; c.getContext('2d').drawImage(document.getElementById('c'), C.x, C.y, C.w, C.h, 0, 0, C.w, C.h); return c.toDataURL('image/png'); })() : '', CROP);
    fs.writeFileSync(file, Buffer.from(b.split(',')[1], 'base64'));
  };
  const rows = [];
  if (process.env.GIF === '1') {
    const fps = +(process.env.FPS || 20), dur = +(process.env.DUR || 4), id = ids[0];
    await page.evaluate(id => __gal.pick(id), id);
    let t = 0; const frames = [];
    for (let k = 0; t < dur; k++) { await page.evaluate(ms => __tick(ms), 1000 / fps); t += 1 / fps; const f = path.join(tmp, `g${String(k).padStart(4, '0')}.png`); await grab(f); frames.push(f); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, 'g%04d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=max_colors=256[p];[b][p]paletteuse=dither=none`, '-loop', '0', out]);
    console.log('GIF', out);
  } else {
    for (const id of ids) {
      await page.evaluate(id => __gal.pick(id), id);
      let t = 0; const row = [];
      for (const T of TIMES) { while (t < T - 1e-6) { await page.evaluate(() => __tick(1000 / 30)); t += 1 / 30; } const f = path.join(tmp, `${id}-${row.length}.png`); await grab(f); row.push(f); }
      rows.push([id, row]);
    }
    const py = `import sys, json
from PIL import Image, ImageDraw
rows = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [[Image.open(f).convert('RGB') for f in r] for _, r in rows]
w, h = ims[0][0].size
sheet = Image.new('RGB', (w * K * len(ims[0]), h * K * len(ims)), (20, 20, 24))
for j, r in enumerate(ims):
  for i, im in enumerate(r): sheet.paste(im.resize((w * K, h * K), Image.NEAREST), (i * w * K, j * h * K))
sheet.save(out)`;
    execFileSync('python3', ['-c', py, JSON.stringify(rows), String(K), out]);
    console.log('sheet', out);
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
