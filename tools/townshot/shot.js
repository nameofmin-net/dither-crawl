#!/usr/bin/env node
// 마을(등불 나루) 사진: 전경 한 장(세상 픽셀을 통째로 그려 잘라 냄) + 구역마다 게임 화면 한 장씩.
// 훈련장(train.html)을 헤드리스로 열어 마을을 만들고, 가짜 시계로 몇 프레임 돌린 뒤 찍는다.
//
// 사용 (저장소 맨 위에서):
//   node tools/townshot/shot.js 폴더            전경 town-all.png + 구역 사진 town-{이름}.png
//   SPOTS=0 node tools/townshot/shot.js 폴더    전경만
//   TOUCH=1 …                                   폰(아이폰 13 가로)으로 열어 게임 화면을 찍음
//   GAL=1 node tools/townshot/shot.js gallery-shots   도감 맵 탭 사진: town0(전경 960x500)·town1(광장)·town2(나루터)·town3(이정표 돌과 등불 문)·
//                                                    town4(장터 거리)·town5(대장간 골목)·town6(점술 숲)·town7(수련장·텃밭), HUD 없이 이름표만
// 필요한 것: Playwright(크로미움)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');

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

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch();
  const ctxOpt = process.env.TOUCH === '1' ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 } };
  const page = await (await browser.newContext(ctxOpt)).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== "undefined" && G.player && window.TRAINING);
  const t0 = Date.now();
  const info = await page.evaluate(() => {
    TRAINING.n = 0; G.enemies = [];
    C.zone = -1; window.MAP = generateTown(); G.stock = makeStock(); bake(); try { buildMinimap(); } catch (e) {}
    respawn(true); G.enemies = G.enemies.filter(e => e.yard);
    try { document.querySelectorAll('#trainui, #train, .trainpanel').forEach(el => el.style.display = 'none'); } catch (e) {}
    const B = MAP.buildings.map(b => ({ type: b.type, name: b.name, x: b.x, y: b.y, nx: b.nx, ny: b.ny }));
    return { B, plaza: MAP.plaza, way: MAP.way, rift: MAP.rift, pier: MAP.pier, portal: MAP.portal, quarters: MAP.quarters || [], exit: MAP.exits[0], spots: MAP.shots || null };
  });
  console.log('bake', Date.now() - t0, 'ms');
  // 몇 초 돌려서 불·연기·사람이 움직이게
  await page.evaluate(() => { for (let k = 0; k < 90; k++) __tick(1000 / 60); });

  // 전경: 세상 픽셀을 넓게 한 번 그려 그 칸을 PNG로
  const all = await page.evaluate(() => {
    const pts = [...MAP.buildings.flatMap(b => [[b.x, b.y]]), [MAP.pier.x0 - 4, MAP.pier.y1], [MAP.exits[0].x, MAP.exits[0].y], ...(MAP.shots || []).map(s => [s.x, s.y]),
      ...MAP.clearings.flatMap(c => [[c.x - c.r, c.y], [c.x + c.r, c.y], [c.x, c.y - c.r], [c.x, c.y + c.r]])];   // 12/7: 공터 끝까지 (남쪽 개울가 풀밭)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) for (const z of [0, 6]) { const q = project(x, y, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
    x0 = Math.max(0, (x0 - 70) | 0); y0 = Math.max(0, (y0 - 70) | 0); x1 = Math.min(W - 1, (x1 + 70) | 0); y1 = Math.min(H - 1, (y1 + 50) | 0);
    const uc = window.updateCamera; window.updateCamera = () => setClip(x0, y0, x1, y1);
    try { G.player.x = -300; draw(); } finally { window.updateCamera = uc; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
    for (let y = 0; y < h; y++) u.set(pix.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
    c2.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  });
  fs.writeFileSync(path.join(OUT, 'town-all.png'), Buffer.from(all.split(',')[1], 'base64'));
  console.log('town-all.png');

  if (process.env.GAL === '1') {
    const { execFileSync } = require('child_process');
    const all = path.join(OUT, 'town-all.png');
    // 전경은 960x500으로 가운데를 잘라요 (도감 판 크기)
    execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(${JSON.stringify(all)})\nw,h=im.size\nx=max(0,(w-960)//2);y=max(0,(h-500)//2)\nim.crop((x,y,x+960,y+500)).save(${JSON.stringify(path.join(OUT, 'town0.png'))})`]);
    fs.unlinkSync(all);
    await page.addStyleTag({ content: 'body > *:not(#stage):not(#labels) { visibility: hidden !important; } #stage, #stage *, #labels, #labels * { visibility: visible !important; }' });
    await page.evaluate(() => { C.portal = { zone: 1, seed: C.seeds && C.seeds[1] || 1, x: 0, y: 0 }; });
    const P = info.plaza, W0 = info.way;
    const Q = id => info.quarters.find(q => q.id === id);
    const SH = [[1, P.x - 1, P.y + 6], [2, info.pier.x1 + 3.5, info.pier.y0 - 7], [3, (W0.x + info.portal.x) / 2, W0.y - 1],
      [4, Q('market').x + 1, Q('market').y + 3], [5, Q('smith').x - 1, Q('smith').y + 2.5], [6, Q('luck').x + 1, Q('luck').y - 2], [7, Q('yard').x + 8, Q('yard').y - 1]];
    for (const [n, x, y] of SH) {
      await page.evaluate(([x, y]) => { const p = G.player; p.x = x; p.y = y; p.yaw = .8; G.cam = null; for (let k = 0; k < 150; k++) __tick(1000 / 60); }, [x, y]);
      // 게임 화면 가운데(주인공 둘레)를 반만 잘라 두 배로: 구역 하나가 크게 보이게
      const vp = page.viewportSize(), f = path.join(OUT, `town${n}.png`);
      await page.screenshot({ path: f, clip: { x: vp.width / 4, y: vp.height / 4, width: vp.width / 2, height: vp.height / 2 } });
      execFileSync('python3', ['-c', `from PIL import Image\nim=Image.open(${JSON.stringify(f)})\nim.resize((im.width*2,im.height*2),Image.NEAREST).save(${JSON.stringify(f)})`]);
      console.log(`town${n}.png`);
    }
  } else if (process.env.SPOTS !== '0') {
    const spots = info.spots || [
      ...info.B.map(b => ({ id: b.type, x: b.nx, y: b.ny })),
      { id: 'way', x: info.way.x - 1.5, y: info.way.y + 1.5 },
      { id: 'rift', x: info.rift.x - 1, y: info.rift.y + 2.5 },
      { id: 'pier', x: info.pier.x1 + 1, y: (info.pier.y0 + info.pier.y1) / 2 },
    ];
    for (const s of spots) {
      await page.evaluate(([x, y]) => { const p = G.player; p.x = x; p.y = y; G.cam = null; for (let k = 0; k < 30; k++) __tick(1000 / 60); }, [s.x, s.y]);
      await page.locator('#c').screenshot({ path: path.join(OUT, `town-${s.id}.png`) });
      console.log(`town-${s.id}.png`);
    }
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
