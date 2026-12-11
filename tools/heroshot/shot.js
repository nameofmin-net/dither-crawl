#!/usr/bin/env node
// 주인공 사진 (게임 크기, 헤드리스): 훈련장(train.html)에서 무기를 들려 서기·걷기·평타·모아쏘기 순간을 찍어 한 장에 (무기마다 한 줄).
// 무기 그림(손에 든 모습)을 고칠 때 전후 비교용.
//
// 사용 (저장소 맨 위에서):
//   node tools/heroshot/shot.js out.png wpn_bw_001 wpn_bw_n02 wpn_bw_n01      무기 id마다 한 줄
//   ROOT=/tmp/old node tools/heroshot/shot.js before.png wpn_bw_001          다른 폴더(예: git worktree로 꺼낸 예전 판)로 같은 사진
//   GIF=1 node tools/heroshot/shot.js out.gif wpn_bw_001                      한 무기의 서기 → 걷기 → 평타 둘 → 모아쏘기 움직임 (25fps)
// 바꿀 수 있는 값: K=4(배율) · YAW=-0.785,0.785 (보는 방향들: −.785 화면 오른쪽, .785 화면 아래) · ZONE=forest1
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawn } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const K = +(process.env.K || 4), RX = +(process.env.RX || 2.2), YAWS = (process.env.YAW || '-0.785,0.785').split(',').map(Number), ZONE = process.env.ZONE || 'forest1';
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
// 주인공 둘레(가로 ±RX칸, 땅 아래 .3칸 ~ 위 ZT칸)를 잘라 PNG data URL로
const GRAB = `window.__grab = (RX, ZT) => {
  const p = G.player; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [dx, dy] of [[-RX, -RX], [RX, RX], [-RX, RX], [RX, -RX]]) for (const z of [-.3, ZT]) { const q = project(p.x + dx * .7, p.y + dy * .7, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
  const w = 2 * Math.round((x1 - x0) / 2), h = 2 * Math.round((y1 - y0) / 2), cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2);
  x0 = cx - w / 2; y0 = cy - h / 2;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
  c2.putImageData(im, 0, 0); return cv.toDataURL('image/png');
};`;
(async () => {
  const [out, ...ids] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  await page.evaluate(GRAB);
  await page.evaluate(zone => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; window.__home = [c.x, c.y]; G.player.x = c.x; G.player.y = c.y; G.cam = null;
    window.__equip = id => { C.equip.main = makeItem(id, 0, 1); C.equip.off = null; ST = computeStats(); const p = G.player; p.hold = null; p.volley = null; p.atk = 0; p.atkCd = 0; p.act = null; };
    window.__reset = yaw => { const p = G.player; G.keys.clear(); G.mouse = null; p.x = __home[0]; p.y = __home[1]; p.vx = p.vy = 0; p.yaw = yaw; p.gaitK = 0; p.hold = null; p.volley = null; p.atk = 0; p.atkCd = 0; G.arrows = []; G.fx = []; G.sparks = []; G.enemies = []; for (let k = 0; k < 40; k++) { p.hp = ST.maxHp; __tick(1000 / 30); } };
    for (let k = 0; k < 30; k++) __tick(1000 / 60);
  }, ZONE);
  const dt = 1000 / 30;
  // 한 무기·한 방향의 순간들: 서기, 걷기 둘, 평타(당기는 중·놓은 뒤), 모아쏘기(다 당김)
  const SHOTS = [['idle'], ['walk', .45], ['walk', .62], ['atk', .12], ['atk', .26], ['hold', .9]];
  if (process.env.GIF === '1') {
    const id = ids[0], yaw = YAWS[0], frames = [];
    const r = await page.evaluate(([id, yaw]) => { __equip(id); __reset(yaw); return true; }, [id, yaw]);
    const FPS = 25, step = 1000 / FPS;
    const snap = async n => { for (let i = 0; i < n; i++) frames.push(await page.evaluate(([step, yaw, RX]) => { __tick(step); G.player.yaw = G.keys.size ? G.player.yaw : yaw; return __grab(RX, 3.8); }, [step, yaw, RX])); };
    await snap(12);
    await page.evaluate(yaw => { G.keys.add(yaw < 0 ? 'd' : 's'); }, yaw); await snap(30);
    await page.evaluate(() => G.keys.clear()); await snap(10);
    for (let n = 0; n < 2; n++) { await page.evaluate(yaw => { G.player.yaw = yaw; G.player.atkCd = 0; attack(); G.player.yaw = yaw; }, yaw); await snap(14); }
    await page.evaluate(() => { G.player.hold = { t: 0 }; }); await snap(30);
    await page.evaluate(() => holdRelease()); await snap(22);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'heroshot-'));
    frames.forEach((u, i) => fs.writeFileSync(path.join(tmp, `f${String(i).padStart(3, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%03d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0[p];[b][p]paletteuse=dither=none`, '-loop', '0', out]);
    console.log('gif', out, frames.length, 'frames');
    await browser.close(); srv.close(); return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'heroshot-')), rows = [];
  for (const id of ids) for (const yaw of YAWS) {
    const files = await page.evaluate(([id, yaw, SHOTS, dt, RX]) => {
      __equip(id); const outs = [], p = G.player;
      for (const [kind, T] of SHOTS) {
        __reset(yaw);
        if (kind === 'walk') { G.keys.add(yaw < 0 ? 'd' : 's'); let t = 0; while (t < T) { __tick(dt); t += dt / 1000; } p.x = __home[0]; p.y = __home[1]; __tick(1); }
        if (kind === 'atk') { p.atkCd = 0; attack(); p.yaw = yaw; let t = 0; while (t < T) { __tick(dt); p.yaw = yaw; t += dt / 1000; } }
        if (kind === 'hold') { p.hold = { t: 0 }; let t = 0; while (t < T) { __tick(dt); t += dt / 1000; } }
        outs.push(__grab(RX, 3.8));
      }
      return outs;
    }, [id, yaw, SHOTS, dt, RX]);
    rows.push(files.map((u, i) => { const f = path.join(tmp, `${id}-${yaw}-${i}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; }));
  }
  const py = `import sys, json
from PIL import Image
rows = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [[Image.open(f).convert('RGB') for f in r] for r in rows]
w = max(i.size[0] for r in ims for i in r); h = max(i.size[1] for r in ims for i in r)
sheet = Image.new('RGB', (w * K * len(ims[0]), h * K * len(ims)), (20, 20, 24))
for j, r in enumerate(ims):
  for i, im in enumerate(r): sheet.paste(im.resize((im.size[0] * K, im.size[1] * K), Image.NEAREST), (i * w * K, j * h * K))
sheet.save(out)`;
  execFileSync('python3', ['-c', py, JSON.stringify(rows), String(K), out]);
  console.log('sheet', out);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
