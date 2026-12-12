#!/usr/bin/env node
// 주인공 8방향 사진·움짤 (train.html 훈련장, 가짜 시계·씨앗 난수): 쉬는 자세·걷기·평타를 방향마다. 무기 자세를 고칠 때 전후 비교용 (12/12 한손검·방패 자세)
//   node tools/heroshot/turn.js sheet out.png             줄: ROWS(기본 idle,walk,wind,cut — rec도), 칸: 8방향(0 화면 오른쪽부터 시계 방향)
//   node tools/heroshot/turn.js shields out.png [id,…]    줄: 방패마다(기본 15종), 칸: DIRS 방향 서기 (PER줄마다 옆으로)
//   FRAMES=폴더 node tools/heroshot/turn.js gif x 0,1,…,7  방향마다 서기 → 걷기 → 평타 셋 프레임(d{방향}_{번호}.png)
//   python3 tools/heroshot/grid.py out.gif 3 25 예전폴더 새폴더   프레임 폴더를 줄로, 방향을 칸으로 한 움짤
// 값: ROOT=예전 판 폴더(git worktree) · MAIN=wpn_1h_001 · OFF=shd_001(빈 값이면 방패 없음) · GEAR=투구,상의,…(id) · ZONE=forest1 · K=3 · RX=1.9(자를 너비)
//     SBR='{"R":[…]}'(SB_REST 덮어쓰기) · EVAL=페이지에서 돌릴 코드 · IDLE=서기 프레임 수
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const K = +(process.env.K || 3), ZONE = process.env.ZONE || 'forest1', MAIN = process.env.MAIN || 'wpn_1h_001', OFF = process.env.OFF ?? 'shd_001';
const RX = +(process.env.RX || 1.9);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
function serve() { return new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); }); }
const CLOCK = `(() => { let now = 0, q = []; performance.now = () => now; window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {}; window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); }; Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); })();`;
const GRAB = `window.__grab = (RX, ZT, cx0, cy0) => {
  const p = G.player; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const ox = cx0 ?? p.x, oy = cy0 ?? p.y;
  for (const [dx, dy] of [[-RX, -RX], [RX, RX], [-RX, RX], [RX, -RX]]) for (const z of [-.3, ZT]) { const q = project(ox + dx * .7, oy + dy * .7, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
  const w = 2 * Math.round((x1 - x0) / 2), h = 2 * Math.round((y1 - y0) / 2), cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2);
  x0 = cx - w / 2; y0 = cy - h / 2;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
  c2.putImageData(im, 0, 0); return cv.toDataURL('image/png');
};`;
const KEYS = [['d'], ['d', 's'], ['s'], ['s', 'a'], ['a'], ['a', 'w'], ['w'], ['w', 'd']];
const YAW = i => -Math.PI / 4 + i * Math.PI / 4;
(async () => {
  const [mode, out, arg] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  await page.evaluate(GRAB);
  if (process.env.GEAR) await page.evaluate(g => { window.__GEAR = g.split(','); }, process.env.GEAR);
  await page.evaluate(([zone, MAIN, OFF]) => {
    TRAINING.n = 0; G.enemies = [];
    const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7);
    bake(); respawn(true); G.enemies = []; G.drops = []; G.curse = null; G.merch = null; G.gob = null;
    const c = MAP.clearings.filter(c => !c.cut).sort((a, b) => b.r - a.r)[0]; window.__home = [c.x, c.y]; G.player.x = c.x; G.player.y = c.y; G.cam = null;
    C.equip.main = makeItem(MAIN, 0, 1); C.equip.off = OFF ? makeItem(OFF, 0, 1) : null; for (const id of (window.__GEAR || [])) { const it = makeItem(id, 0, 1); C.equip[BASES[id].slot] = it; } ST = computeStats();
    window.__reset = yaw => { const p = G.player; G.keys.clear(); G.mouse = null; p.x = __home[0]; p.y = __home[1]; p.vx = p.vy = 0; p.yaw = yaw; p.gaitK = 0; p.hold = null; p.atk = 0; p.atkCd = 0; p.act = null; G.fx = []; G.sparks = []; G.enemies = []; p.combatT = 9; for (let k = 0; k < 40; k++) { p.hp = ST.maxHp; __tick(1000 / 30); p.yaw = yaw; } };
    for (let k = 0; k < 30; k++) __tick(1000 / 60);
  }, [ZONE, MAIN, OFF]);
  if (process.env.SBR) await page.evaluate(j => Object.assign(SB_REST, JSON.parse(j)), process.env.SBR);
  if (process.env.EVAL) await page.evaluate(process.env.EVAL);
  const dt = 1000 / 30;
  if (mode === 'sheet') {
    const ROWS = (process.env.ROWS || 'idle,walk,wind,cut').split(',');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-')), rows = [];
    for (const kind of ROWS) {
      const r = [];
      for (let i = 0; i < 8; i++) {
        const u = await page.evaluate(([kind, i, yaw, keys, dt, RX]) => {
          const p = G.player; __reset(yaw);
          if (kind === 'idle') { for (let k = 0; k < 30; k++) { __tick(dt); p.yaw = yaw; } }
          if (kind === 'walk') { for (const k of keys) G.keys.add(k); for (let k = 0; k < 17; k++) __tick(dt); const gx = p.x, gy = p.y; return __grab(RX, 3.6, gx, gy); }
          if (kind === 'wind' || kind === 'cut' || kind === 'rec') { p.atkCd = 0; attack(); p.yaw = yaw; const T = { wind: .1, cut: .2, rec: .34 }[kind]; let t = 0; while (t < T) { __tick(dt); p.yaw = yaw; t += dt / 1000; } }
          return __grab(RX, 3.6);
        }, [kind, i, YAW(i), KEYS[i], dt, RX]);
        const f = path.join(tmp, `${kind}-${i}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); r.push(f);
      }
      rows.push(r);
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
  } else if (mode === 'shields') {
    // 줄: 방패마다, 칸: DIRS 방향 서기
    const ids = (arg || 'shd_001,shd_n01,shd_n02,shd_n03,shd_n04,shd_n05,shd_n06,shd_n07,shd_n08,shd_n09,shd_n10,shd_002,shd_003,shd_004,uq_redback').split(','), dirs = (process.env.DIRS || '1,2,3,6').split(',').map(Number);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ssh-')), rows = [];
    for (const id of ids) {
      const r = [];
      for (const i of dirs) {
        const u = await page.evaluate(([id, yaw, dt, RX]) => { C.equip.off = makeItem(id, 0, 1); ST = computeStats(); const p = G.player; __reset(yaw); for (let k = 0; k < 30; k++) { __tick(dt); p.yaw = yaw; } return __grab(RX, 3.6); }, [id, YAW(i), dt, RX]);
        const f = path.join(tmp, `${id}-${i}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); r.push(f);
      }
      rows.push(r);
    }
    const py = `import sys, json
from PIL import Image
rows = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [[Image.open(f).convert('RGB') for f in r] for r in rows]
w = max(i.size[0] for r in ims for i in r); h = max(i.size[1] for r in ims for i in r)
per = int(sys.argv[4])
n = len(ims); cols = (n + per - 1) // per
sheet = Image.new('RGB', (w * K * len(ims[0]) * cols, h * K * per), (20, 20, 24))
for j, r in enumerate(ims):
  cx, cy = j // per, j % per
  for i, im in enumerate(r): sheet.paste(im.resize((im.size[0] * K, im.size[1] * K), Image.NEAREST), ((cx * len(r) + i) * w * K, cy * h * K))
sheet.save(out)`;
    execFileSync('python3', ['-c', py, JSON.stringify(rows), String(K), out, process.env.PER || '5']);
    console.log('sheet', out);
  } else if (mode === 'gif') {
    // 한 칸 안에 8방향을 돌며: 서기 .8초 → 걷기 1초 → 평타 둘 (방향마다)
    const dirs = (arg || '0,1,2,3,4,5,6,7').split(',').map(Number), FPS = 25, step = 1000 / FPS, frames = [];
    const seq = process.env.SEQ || 'idle,walk,atk';
    for (const i of dirs) {
      await page.evaluate(([yaw]) => __reset(yaw), [YAW(i)]);
      const snap = async (n, keys) => { for (let k = 0; k < n; k++) frames.push(await page.evaluate(([step, yaw, RX, keys]) => { const p = G.player; if (keys) { G.keys.clear(); for (const q of keys) G.keys.add(q); } __tick(step); if (!G.keys.size) p.yaw = yaw; const u = __grab(RX, 3.6, p.x, p.y); return u; }, [step, YAW(i), RX, keys])); };
      for (const s of seq.split(',')) {
        if (s === 'idle') await snap(+(process.env.IDLE || 20));
        if (s === 'walk') { await snap(26, KEYS[i]); await page.evaluate(() => G.keys.clear()); await snap(8); await page.evaluate(() => { const p = G.player; p.x = __home[0]; p.y = __home[1]; }); }
        if (s === 'atk') for (let n = 0; n < 3; n++) { await page.evaluate(yaw => { const p = G.player; p.yaw = yaw; p.atkCd = 0; attack(); p.yaw = yaw; }, YAW(i)); await snap(11); }
        if (s === 'atkslow') for (let n = 0; n < 2; n++) { await page.evaluate(yaw => { const p = G.player; p.yaw = yaw; p.atkCd = 0; attack(); p.yaw = yaw; }, YAW(i)); await snap(14); }
      }
      await snap(8);
    }
    if (process.env.FRAMES) {   // 방향마다 따로: FRAMES 폴더에 d{방향}_{번호}.png
      const per = frames.length / dirs.length; fs.mkdirSync(process.env.FRAMES, { recursive: true });
      frames.forEach((u, i) => fs.writeFileSync(path.join(process.env.FRAMES, `d${dirs[Math.floor(i / per)]}_${String(i % per).padStart(4, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
      console.log('frames', frames.length); await browser.close(); srv.close(); return;
    }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ssg-'));
    frames.forEach((u, i) => fs.writeFileSync(path.join(tmp, `f${String(i).padStart(4, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
    const fps = +(process.env.FPS || FPS);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, 'f%04d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0[p];[b][p]paletteuse=dither=none`, '-loop', '0', out]);
    console.log('gif', out, frames.length);
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
