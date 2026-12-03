#!/usr/bin/env node
// 검은 돛 해적선 사진 (헤드리스): 구역을 만들어 굽고, 세상 픽셀을 통째로 그려 전경 sea-all.png + 자리마다 게임 화면.
// 훈련장(train.html)을 열어 바다 구역을 만들고 가짜 시계로 몇 프레임 돌린 뒤 찍는다.
//
// 사용 (저장소 맨 위에서):
//   node tools/seashot/shot.js 폴더             전경 sea-all.png(반으로 줄임) + 자리 사진 sea-{이름}.png
//   SEED=7 …                                    다른 씨앗
//   MOBS=1 …                                    몹·보스도 깨워 둔 채 찍음 (기본은 몹 없음)
//   GAL=1 node tools/seashot/shot.js gallery-shots   도감 맵 탭 사진 pirate1.png (960x500, 갑판 가운데)
//   TOWN=1 …                                    마을 나루터의 해적 사냥선 town-hunter.png
// 필요한 것: Playwright(크로미움), python3 PIL
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');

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
const half = f => execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(${JSON.stringify(f)})\nim.resize((im.width//2,im.height//2),Image.LANCZOS).save(${JSON.stringify(f)})`]);
const dbl = f => execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(${JSON.stringify(f)})\nim.resize((im.width*2,im.height*2),Image.NEAREST).save(${JSON.stringify(f)})`]);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  await page.addStyleTag({ content: 'body > *:not(#stage):not(#labels) { visibility: hidden !important; } #stage, #stage *, #labels, #labels * { visibility: visible !important; }' });
  if (process.env.TOWN === '1') {
    await page.evaluate(() => { TRAINING.n = 0; G.enemies = []; C.zone = -1; window.MAP = generateTown(); G.stock = makeStock(); bake(); respawn(true); G.enemies = []; const h = MAP.hunter, p = G.player; p.x = h.spot.x + 1; p.y = h.spot.y + 3; p.yaw = 3.4; G.cam = null; for (let k = 0; k < 90; k++) __tick(1000 / 60); });
    const f = path.join(OUT, 'town-hunter.png');
    await page.locator('#c').screenshot({ path: f });
    console.log('town-hunter.png');
    await browser.close(); srv.close(); return;
  }
  const t0 = Date.now();
  const info = await page.evaluate(([seed, mobs]) => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.sea); C.zone = z;
    window.MAP = generateZone(z, seed); bake(); try { buildMinimap(); } catch (e) {}
    respawn(true);
    if (!mobs) G.enemies = [];
    const s = MAP.ship, g = MAP.bossGate;
    return { z, ship: { x: s.x, y: s.y, hl: s.hl, hb: s.hb }, gate: { x: g.x, y: g.y }, room: g.room, hunter: { x: MAP.hunter.x, y: MAP.hunter.y }, lant: MAP.lanterns[0], hulls: MAP.hulls.map(h => ({ k: h.kind, x: h.x, y: h.y })), pois: MAP.pois.map(p => ({ t: p.type, x: p.x, y: p.y })), masts: MAP.seaPlan.masts.map(m => ({ x: m.x, y: m.y })), W, H };
  }, [+(process.env.SEED || 3), process.env.MOBS === '1']);
  console.log('bake', Date.now() - t0, 'ms', JSON.stringify(info));
  await page.evaluate(() => { for (let k = 0; k < 60; k++) __tick(1000 / 60); });

  const world = async (pts, name, pad = 60) => {
    const url = await page.evaluate(([pts, pad]) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of pts) for (const z of [-2, 17]) { const q = project(x, y, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
      x0 = Math.max(0, (x0 - pad) | 0); y0 = Math.max(0, (y0 - pad) | 0); x1 = Math.min(W - 1, (x1 + pad) | 0); y1 = Math.min(H - 1, (y1 + pad) | 0);
      const uc = window.updateCamera; window.updateCamera = () => setClip(x0, y0, x1, y1);
      const px = G.player.x; try { G.player.x = -300; draw(); } finally { window.updateCamera = uc; G.player.x = px; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
      for (let y = 0; y < h; y++) u.set(pix.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
      c2.putImageData(im, 0, 0);
      return cv.toDataURL('image/png');
    }, [pts, pad]);
    const f = path.join(OUT, name);
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    return f;
  };
  const S = info.ship;
  if (process.env.GAL !== '1') {
    const f = await world([[S.x - S.hl - 9, S.y], [S.x + S.hl, S.y], [S.x, S.y - S.hb - 3], [S.x, S.y + S.hb + 9]], 'sea-all.png');
    half(f); console.log('sea-all.png');
    // 반쪽씩 크게
    await world([[S.x - S.hl - 9, S.y - S.hb], [S.x, S.y + S.hb + 8]], 'sea-bow.png', 30); console.log('sea-bow.png');
    await world([[S.x, S.y - S.hb], [S.x + S.hl, S.y + S.hb + 8]], 'sea-stern.png', 30); console.log('sea-stern.png');
  }
  const spots = process.env.GAL === '1' ? [['pirate1', info.masts[1].x + 4, S.y + 3]] : [
    ['start', info.lant.x + 1.2, info.lant.y + 1], ['plank', info.hunter.x, info.hunter.y - 3.2], ['main', info.masts[1].x + 3, S.y + 2],
    ['fore', info.masts[0].x + 3, S.y + 2], ['gate', info.gate.x - 2.5, info.gate.y + 1], ['room', info.room.x, info.room.y + 2], ['stern', S.x + S.hl - 4, S.y + 6],
  ];
  for (const [id, x, y] of spots) {
    await page.evaluate(([x, y]) => { const p = G.player; p.x = x; p.y = y; p.yaw = .8; G.cam = null; for (let k = 0; k < 60; k++) __tick(1000 / 60); }, [x, y]);
    const f = path.join(OUT, `${id}.png`);
    if (process.env.GAL === '1') {
      const vp = page.viewportSize();
      await page.screenshot({ path: f, clip: { x: (vp.width - 960) / 2, y: (vp.height - 500) / 2, width: 960, height: 500 } });
    } else await page.locator('#c').screenshot({ path: f });
    console.log(`${id}.png`);
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
