#!/usr/bin/env node
// 이정표 돌·등불 사진(헤드리스): 지역마다 세상 픽셀을 그 자리만 잘라 4배로 키운 PNG.
// 훈련장(train.html)을 열어 구역을 만들고 가짜 시계로 돌린 뒤 찍는다.
//
// 사용 (저장소 맨 위에서):
//   node tools/propshot/shot.js 폴더             way-{구역}.png(이정표 돌)·lamp-{구역}-off/on.png(중간 쉼터 등불 꺼짐·켜짐)
//   ZONES=forest1,frost1 …                       그 구역만 (town은 마을 광장의 이정표 돌·등불)
//   GIF=1 …                                      way·lamp 움직임 GIF도(ffmpeg), SLEEP=1과 같이 쓰면 깨어나는 장면 way-{구역}-wake.gif
//   SLEEP=1 …                                    아직 안 만진(잠든) 이정표 돌 way-{구역}-sleep.png
//   K=8 RW=1.5 RL=1.3 …                          배율·잘라 낼 반경(칸): 이정표 돌 RW, 등불 RL
//   PERF=1 …                                     draw() 한 번·등불·이정표 돌 매 프레임 몫(ms) 재기
// 필요한 것: Playwright(크로미움), python3 PIL, (GIF) ffmpeg
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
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
  let now = 0, q = [];
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
const K = +(process.env.K || 4), RW = +(process.env.RW || 2.6), RL = +(process.env.RL || 2.2);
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
  const list = (process.env.ZONES || 'town,forest1,spider1,marsh1,canyon1,frost1,ogre1,volcano1,storm1,rift1').split(',');
  // 세상 픽셀에서 (x, y) 둘레를 잘라 dataURL로: 주인공은 옆에 세워 크기를 가늠
  const crop = async (o, name, frames = 1) => {
    const urls = await page.evaluate(([o, frames]) => {
      const out = [];
      for (let f = 0; f < frames; f++) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [dx, dy] of [[-o.r, -o.r], [o.r, o.r], [-o.r, o.r], [o.r, -o.r]]) for (const z of [0, o.zt]) { const q = project(o.x + dx, o.y + dy, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
        x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W - 1, x1 | 0); y1 = Math.min(H - 1, y1 | 0);
        __tick(1000 / 30);
        const uc = window.updateCamera; window.updateCamera = () => setClip(x0, y0, x1, y1);
        try { draw(); } finally { window.updateCamera = uc; }
        const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
        for (let y = 0; y < h; y++) u.set(pix.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
        c2.putImageData(im, 0, 0);
        out.push(cv.toDataURL('image/png'));
      }
      return out;
    }, [o, frames]);
    if (frames === 1) { const f = path.join(OUT, name + '.png'); fs.writeFileSync(f, Buffer.from(urls[0].split(',')[1], 'base64')); up(f); console.log(name + '.png'); return; }
    const dir = path.join(OUT, name + '_f'); fs.mkdirSync(dir, { recursive: true });
    urls.forEach((u, i) => fs.writeFileSync(path.join(dir, String(i).padStart(3, '0') + '.png'), Buffer.from(u.split(',')[1], 'base64')));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, '%03d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=none`, path.join(OUT, name + '.gif')]);
    fs.rmSync(dir, { recursive: true }); console.log(name + '.gif');
  };
  for (const id of list) {
    const info = await page.evaluate(id => {
      TRAINING.n = 0; G.enemies = [];
      if (id === 'town') { C.zone = -1; window.MAP = generateTown(); G.stock = makeStock(); }
      else { const z = ZONES.findIndex(Z => Z.id === id); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7); }
      bake(); respawn(true); G.enemies = []; G.drops = [];
      const w = MAP.way, l = MAP.lanterns[1] || MAP.lanterns[0];
      G.lit = MAP.lanterns.map(() => false);
      for (let k = 0; k < 30; k++) __tick(1000 / 60);
      return { w, l, k: MAP.lanterns.indexOf(l) };
    }, id);
    const park = async (x, y) => page.evaluate(([x, y]) => { const p = G.player; p.x = x; p.y = y; p.yaw = 2.4; G.cam = null; for (let k = 0; k < 20; k++) __tick(1000 / 60); }, [x, y]);
    if (info.w) {
      await park(info.w.x + 1.5, info.w.y - 1.5);
      await crop({ x: info.w.x, y: info.w.y, r: RW, zt: 3.4 }, `way-${id}`);
      if (process.env.SLEEP === '1' && id !== 'town') { await page.evaluate(() => { const rw = window.registerWay; window.registerWay = () => {}; C.ways = [0]; for (let k = 0; k < 90; k++) __tick(1000 / 60); window.__rw = rw; }); await crop({ x: info.w.x, y: info.w.y, r: RW, zt: 3.4 }, `way-${id}-sleep`); await page.evaluate(() => { window.registerWay = window.__rw; G.wayWake = null; });
        if (process.env.GIF === '1') await crop({ x: info.w.x, y: info.w.y, r: RW, zt: 3.4 }, `way-${id}-wake`, 75);   // 가까이 가서 깨우는 장면
        await page.evaluate(id => { C.ways = [0, ZONES.findIndex(Z => Z.id === id)]; }, id); }
      if (process.env.GIF === '1') await crop({ x: info.w.x, y: info.w.y, r: RW, zt: 3.4 }, `way-${id}`, 60);
    }
    if (info.l) {
      await park(info.l.x + 1.7, info.l.y - 1.3);
      await page.evaluate(k => { G.lit[k] = false; }, info.k);
      await crop({ x: info.l.x, y: info.l.y, r: RL, zt: 2.8 }, `lamp-${id}-off`);
      await page.evaluate(k => { G.lit[k] = true; }, info.k);
      await crop({ x: info.l.x, y: info.l.y, r: RL, zt: 2.8 }, `lamp-${id}-on`);
      if (process.env.GIF === '1') await crop({ x: info.l.x, y: info.l.y, r: RL, zt: 2.8 }, `lamp-${id}`, 60);
      if (process.env.PERF === '1') {   // 이 구역 한 화면(주인공 둘레) draw() 한 번에 걸리는 시간, 그리고 등불·이정표 돌 매 프레임 몫
        const r = await page.evaluate(k => {
          const T = (n, f) => { const t0 = Date.now(); for (let i = 0; i < n; i++) f(); return (Date.now() - t0) / n; };
          const l = MAP.lanterns[k], p = G.player; p.x = l.x + 1.5; p.y = l.y - 1.2; G.cam = null; G.lit[k] = true;
          for (let i = 0; i < 30; i++) __tick(1000 / 60);
          const full = T(200, () => { G.time += 1 / 60; draw(); });
          const lamp = T(2000, () => { G.time += 1 / 60; drawLantern(l, true); drawLanternGlow(l, k); });
          if (MAP.way) { p.x = MAP.way.x + 1.5; p.y = MAP.way.y - 1.5; G.cam = null; for (let i = 0; i < 30; i++) __tick(1000 / 60); }
          const fullW = T(200, () => { G.time += 1 / 60; draw(); });
          const way = MAP.way ? T(2000, () => { G.time += 1 / 60; if (window.drawWaystone) { drawWaystone(MAP.way, true); drawWayGlow(MAP.way, true); } }) : 0;
          return { full, lamp, way, fullW };
        }, info.k);
        console.log(`perf ${id}: draw ${r.full.toFixed(2)} ms (이정표 돌 앞 ${r.fullW.toFixed(2)} ms) · lantern ${(r.lamp * 1000).toFixed(0)} µs · waystone ${(r.way * 1000).toFixed(0)} µs`);
      }
    }
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
