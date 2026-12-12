#!/usr/bin/env node
// 데미지 숫자 사진 (게임 크기, 헤드리스): 훈련장(train.html) 허수아비 셋에 정해 둔 차례로 숫자를 띄워
// (평타·치명타·연타 합치기·불·냉기·번개·독·출혈·회복·받은 피해·큰 스킬 치명타) 순간마다 잘라 한 장, 또는 움직임 GIF.
// 숫자 그림(drawNumber·addFloater)을 고칠 때 전후 비교용.
//
// 사용 (저장소 맨 위에서):
//   node tools/dmgshot/shot.js out.png                 순간 여섯 장을 한 장에
//   GIF=1 node tools/dmgshot/shot.js out.gif           처음부터 끝까지 움직임 (30fps)
//   ROOT=/tmp/old node tools/dmgshot/shot.js before.png  다른 폴더(예: git worktree로 꺼낸 예전 판)로 같은 사진
//   FIGHT=1 GIF=1 … out.gif                            정한 차례 대신 진짜 싸움(스킬 쓰는 쌍단검, 몹 여섯)
// 바꿀 수 있는 값: K=3(배율) · VIEW=pc|phone · SLOW=2(GIF를 그만큼 느리게)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const K = +(process.env.K || 3), SLOW = +(process.env.SLOW || 1);
const VIEWS = { pc: { viewport: { width: 1280, height: 720 } }, phone: { ...devices['iPhone 13 landscape'] } };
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
// 가짜 시계·씨앗 난수 (같은 판이면 같은 장면)
const CLOCK = `(() => {
  let s = 0x9e3779b9; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let now = 0, q = [];
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
// 세상 한 점(wx, wy)을 가운데로 w×h 장면 픽셀을 잘라 PNG data URL로
const GRAB = `window.__grab = (wx, wy, w, h) => {
  const q = project(wx, wy, 1.2), x0 = Math.round(q.sx - w / 2), y0 = Math.round(q.sy - h / 2);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
  c2.putImageData(im, 0, 0); return cv.toDataURL('image/png');
};`;
// 정한 차례: [시각(초), 허수아비 번호(-1 주인공), 값, 종류]  — 종류는 아래 FL에서 색·치명·대상으로
const PLAN = [
  [0.00, 0, 87, 'hit'], [0.30, 0, 1284, 'crit'],
  ...[0, 1, 2, 3, 4, 5].map(i => [0.55 + i * .07, 1, 312 + i * 7, 'hit']),
  [1.05, 2, 2150, 'fire'], [1.20, 2, 860, 'cold'], [1.35, 1, 412, 'light'],
  [1.55, 0, 18, 'poison'], [1.70, 0, 25, 'bleed'], [1.85, -1, 128, 'hurt'], [2.05, -1, '+350', 'heal'],
  [2.35, 2, 12345, 'bigcrit'], [2.55, 1, 4820, 'skill'],
];
(async () => {
  const [out] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ ...VIEWS[process.env.VIEW || 'pc'] })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING);
  for (let i = 0; i < 100 && !(await page.evaluate(() => { __tick(1000 / 30); return G.enemies.filter(e => e.dummy).length >= 3 && !G.changing; })); i++) await page.waitForTimeout(100);
  await page.evaluate(GRAB);
  const fight = process.env.FIGHT === '1';
  const box = await page.evaluate(fight => {
    const p = G.player; G.cam = null;
    for (let k = 0; k < 40; k++) __tick(1000 / 60);
    const D = G.enemies.filter(e => e.dummy).slice(0, 3);
    for (const e of D) { e.awake = false; e.state = 'idle'; e.vx = e.vy = 0; }
    window.__D = D;
    // 종류 → addFloater 인자 (예전 판은 뒤 인자를 모르고 지나감)
    const FL = {
      hit: (e, v) => addFloater(e.x, e.y, 1.5, v, WHITE, false, e),
      crit: (e, v) => addFloater(e.x, e.y, 1.5, v, SIGNAL, true, e),
      fire: (e, v) => addFloater(e.x, e.y, 1.5, v, FIRE_C, false, e),
      cold: (e, v) => addFloater(e.x, e.y, 1.5, v, COLD_C, false, e),
      light: (e, v) => addFloater(e.x, e.y, 1.4, v, LIGHT_C, false, e, 's'),
      poison: (e, v) => addFloater(e.x, e.y, 1.3, v, rgb(140, 220, 80), false, e, 's'),
      bleed: (e, v) => addFloater(e.x, e.y, 1.3, v, rgb(220, 60, 60), false, e, 's'),
      hurt: (e, v) => addFloater(e.x, e.y, 2.2, v, HURT, false, e),
      heal: (e, v) => addFloater(e.x, e.y, 2.2, v, [120, 230, 120], false, e),
      bigcrit: (e, v) => addFloater(e.x, e.y, 3.1, v, SIGNAL, true, e),
      skill: (e, v) => addFloater(e.x, e.y, 1.5, v, COLD_C, false, e),
    };
    window.__fl = ([t, i, v, k]) => { const e = i < 0 ? G.player : __D[i]; FL[k](e, v); };
    if (fight) {   // 진짜 싸움: 쌍단검 스킬 다 배움, 몹 여섯
      const it = makeItem('wpn_dg_n01', 4, C.level); C.equip.main = it; C.equip.off = makeItem('wpn_dg_n01', 4, C.level); ST = computeStats();
      const k = weaponKind(), st = skillState(), sks = SKILL_LIST.filter(s => s.w === k && !s.passive); for (const s of sks) st.ranks[s.id] = 5;
      let f = 0, si = 0;
      window.__drive = () => {
        f++; const p = G.player; p.hp = ST.maxHp; p.mp = ST.maxMp;
        let tg = null, td = 1e9; for (const e of G.enemies) { if (!alive(e)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < td) { td = d; tg = e; } }
        if (!tg) return; p.yaw = Math.atan2(tg.y - p.y, tg.x - p.x);
        if (f % 40 === 20 && sks.length) { try { castSkill(sks[si++ % sks.length].id); } catch (e) {} } else if (!(p.atk > 0)) { try { attack(); } catch (e) {} }
      };
      p.x = D[0].x - 1.6; p.y = D[0].y;
    }
    const cx = (D[0].x + D[1].x + D[2].x) / 3 - .6, cy = (D[0].y + D[1].y + D[2].y) / 3;
    return { cx, cy };
  }, fight);
  const W0 = 200, H0 = 128, FPS = 30, step = 1000 / FPS;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dmgshot-'));
  const frames = [];
  const run = async (T, keep) => {
    const n = Math.round(T * FPS);
    const got = await page.evaluate(([n, step, PLAN, box, W0, H0, keep, fight]) => {
      const outs = []; window.__t = window.__t || 0;
      for (let i = 0; i < n; i++) {
        for (const r of PLAN) if (r[0] >= __t && r[0] < __t + step / 1000) __fl(r);
        if (fight) __drive();
        for (const e of __D) if (!fight) { e.vx = e.vy = 0; }
        __tick(step); __t += step / 1000;
        if (keep === 'all' || (keep && keep.some(k => Math.abs(k - __t) < step / 2000))) outs.push(__grab(box.cx, box.cy, W0, H0));
      }
      return outs;
    }, [n, step, fight ? [] : PLAN, box, W0, H0, keep, fight]);
    frames.push(...got);
  };
  if (process.env.GIF === '1') {
    await run(fight ? 5 : 3.8, 'all');
    frames.forEach((u, i) => fs.writeFileSync(path.join(tmp, `f${String(i).padStart(3, '0')}.png`), Buffer.from(u.split(',')[1], 'base64')));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS / SLOW), '-i', path.join(tmp, 'f%03d.png'), '-vf', `scale=iw*${K}:ih*${K}:flags=neighbor,split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0[p];[b][p]paletteuse=dither=none`, '-loop', '0', out]);
    console.log('gif', out, frames.length, 'frames');
  } else {
    const KEEP = [0.07, 0.40, 0.80, 1.45, 2.15, 2.70];
    await run(2.8, KEEP);
    const files = frames.map((u, i) => { const f = path.join(tmp, `s${i}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); return f; });
    const py = `import sys, json
from PIL import Image
files = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [Image.open(f).convert('RGB') for f in files]
w, h = ims[0].size; cols = 3; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * K * cols + (cols - 1) * 4, h * K * rows + (rows - 1) * 4), (20, 20, 24))
for i, im in enumerate(ims): sheet.paste(im.resize((w * K, h * K), Image.NEAREST), ((i % cols) * (w * K + 4), (i // cols) * (h * K + 4)))
sheet.save(out)`;
    execFileSync('python3', ['-c', py, JSON.stringify(files), String(K), out]);
    console.log('sheet', out);
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
