#!/usr/bin/env node
// 악몽 보스 사진 (헤드리스 훈련장): 보스를 세우고 자세마다 한 장씩 잘라 늘어놓기 + 게임 화면 한 장
//   node tools/nmshot/shot.js out-dir [zone]     (zone 기본 castle3)
// POSES=idle,roar,slamW,groggy · K=3 (자른 그림 배율) · GIF=1 (idle 움직임 gif, ffmpeg)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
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
  window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);   // 훈련장 허수아비 고리(train.js)가 보스를 치우지 않게
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
(async () => {
  const out = process.argv[2] || '/tmp/nmshot', zone = process.argv[3] || 'castle3', K = +(process.env.K || 3);
  const POSES = (process.env.POSES || 'idle,roar,slamW,groggy').split(',');
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  if (!(await page.evaluate(() => !!window.Nightmare))) await page.addScriptTag({ url: '/nightmare.js' });
  const info = await page.evaluate(zone => {
    window.__noInt = true; TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = window.NM_MAP ? NM_MAP() : generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0];
    spawnEnemy('boss', c.x, c.y, 60); const e = G.enemies[G.enemies.length - 1];
    Object.assign(e, { kind: 'nightmare', bossId: 'nightmare', nm: true, r: 2.4, noclip: true, state: 'idle', awake: true, wokeAt: -9 });
    G.player.x = c.x + 5.2; G.player.y = c.y + 2.2; G.player.yaw = Math.atan2(c.y - G.player.y, c.x - G.player.x);
    G.finCam = { x: c.x + 1, y: c.y + 1, camZ: 1.6 }; G.cam = null;
    for (let k = 0; k < 90; k++) __tick(1000 / 60);
    return { VW, VH, W, H };
  }, zone);
  console.log('view', info);
  const crop = async (name, setup, secs = 1.2) => {
    const url = await page.evaluate(([setup, secs]) => {
      const e = G.enemies.find(q => q.nm); (new Function('e', setup))(e);
      for (let t = 0; t < secs; t += 1 / 60) { G.player.hp = ST.maxHp; G.player.iframe = 1; e.hp = e.maxHp; __tick(1000 / 60); }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const RAD = 9.5, ZT = 5.5;
      for (const [dx, dy] of [[-RAD, -RAD], [RAD, RAD], [-RAD, RAD], [RAD, -RAD]]) for (const z of [0, ZT]) { const q = project(e.x + dx, e.y + dy, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
      const w = Math.round(x1 - x0), h = Math.round((y1 - y0) * .78); x0 = Math.round(x0); y0 = Math.round(y0 + (y1 - y0) * .1);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
      c2.putImageData(im, 0, 0); return cv.toDataURL('image/png');
    }, [setup, secs]);
    const f = path.join(out, `${name}.png`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${f}'); im.resize((im.size[0]*${K}, im.size[1]*${K}), Image.NEAREST).save('${f}')`]);
    return f;
  };
  const SET = {
    idle: "e.state='idle'; e.nmTent=null; e.nmPose=null;",
    roar: "e.state='roar'; e.nmTent=null;",
    slamW: "e.state='slamW'; e.nmTent={1:{lift:1,aim:Math.PI/4,snap:5},4:{lift:1,aim:2.2,snap:5},7:{lift:.9,snap:5}};",
    slam: "e.state='slam'; e.nmTent={1:{slam:1,aim:Math.PI/4,snap:30},4:{slam:1,aim:2.2,snap:30}};",
    groggy: "e.state='groggy'; e.nmTent=null;",
  };
  const files = [];
  for (const p of POSES) files.push(await crop(p, SET[p] || SET.idle));
  // 게임 화면 한 장 (HUD 포함)
  await page.evaluate(() => { const e = G.enemies.find(q => q.nm); e.state = 'idle'; e.nmTent = null; for (let k = 0; k < 40; k++) __tick(1000 / 60); });
  await page.screenshot({ path: path.join(out, 'screen.png') });
  if (process.env.GIF === '1') {
    const fr = path.join(out, 'fr'); fs.mkdirSync(fr, { recursive: true });
    for (let i = 0; i < 48; i++) { const f = await crop('g', SET.idle, 1 / 12); fs.renameSync(f, path.join(fr, `${String(i).padStart(3, '0')}.png`)); }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', path.join(fr, '%03d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none', path.join(out, 'idle.gif')]);
  }
  console.log(files.join('\n'));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
