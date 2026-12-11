#!/usr/bin/env node
// 도감 '스킬 GIF' 탭의 움짤을 찍는다 (gallery-skills/{스킬 id}.gif).
// 도감 공격 모션 탭이 스킬을 트는 그대로를 헤드리스 크로미움에서 가짜 시계로 한 칸씩 넘기며 캔버스를 받아 ffmpeg로 GIF를 만든다.
// 한 스킬 = 시전 0.12초 전부터 도감이 다시 시전하기 0.12초 전까지 한 바퀴 (그래서 GIF가 돌면 바로 다시 시작).
//
// 사용 (저장소 맨 위에서):
//   node tools/skillgif/record.js               스킬 전부 (144개, 약 3분)
//   node tools/skillgif/record.js fs_ sl_dash   id가 이 글자로 시작하는 스킬만 (격투만 다시: fs_)
// 바꿀 수 있는 값: FPS=25, CROP=x,y,w,h (도감 캔버스 320x260 안에서 잘라 낼 칸), WIND=1 (풀잎 흔들림 켜기: 용량 커짐)
// 필요한 것: Playwright(크로미움), ffmpeg
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'gallery-skills');
const FPS = +(process.env.FPS || 25);
// 주인공(가운데)·가까운 허수아비·먼 허수아비(4.5칸)와 대부분의 이펙트가 들어오는 칸
const CROP = (([x, y, w, h]) => ({ x, y, w, h }))((process.env.CROP || '56,44,240,180').split(',').map(Number));
// 둔기 스킬은 등 뒤 붉은 거신(game.js smGiantDraw)의 머리·치켜든 메까지 들어오게 칸을 28픽셀 위로 (CROP을 주면 그대로)
const cropOf = id => !process.env.CROP && id.startsWith('sm_') && id !== 'sm_whirl' ? { ...CROP, y: CROP.y - 28 } : CROP;
const LEAD = .12, TAIL = .12;   // 시전 전 가만히 선 모습 · 다음 시전 직전에 끊는 시간 (초)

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

// 가짜 시계: 도감의 frame()은 requestAnimationFrame과 performance.now로 도니, 둘을 손으로 넘긴다
// (느린 컴퓨터에서도 프레임이 고르고, 이펙트 그리기 예산 PFX_BUDGET도 넘지 않아 전부 그려짐)
const CLOCK = `(() => {
  let now = 0, q = [];
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
  // 풀잎·나뭇잎 바람을 멈춤: 배경이 프레임마다 안 바뀌어야 GIF가 바뀐 칸만 담아 작아진다
  window.__still = () => { const t = window.drawTufts, l = window.drawLeaves; window.drawTufts = () => t(0); window.drawLeaves = () => l(0); };
})();`;

function encode(frames, file) {
  return new Promise((res, rej) => {
    // 팔레트 256색(이펙트가 겹치면 수천 색이 되니 줄임), 디더 없음(도트 그대로), 바뀐 네모만 다시 씀.
    // 투명색은 안 씀(reserve_transparent=0): 켜면 ffmpeg가 몇 프레임을 통째로 다시 써서 GIF가 5배까지 커짐
    const vf = 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${CROP.w}x${CROP.h}`, '-r', String(FPS), '-i', 'pipe:0',
      '-vf', vf, '-loop', '0', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    ff.on('exit', c => c ? rej(new Error('ffmpeg ' + c)) : res());
    for (const f of frames) ff.stdin.write(f);
    ff.stdin.end();
  });
}

(async () => {
  const only = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/gallery.html`);
  await page.waitForFunction(() => window.__gal);
  if (process.env.WIND !== '1') await page.evaluate(() => __still());
  const skills = await page.evaluate(() => { __gal.tab('motion'); return MOTIONS.filter(m => m.skill).map(m => m.skill); });
  const todo = only.length ? skills.filter(id => only.some(o => id.startsWith(o))) : skills;
  console.log(`${todo.length}개 스킬 녹화 (${FPS}fps, ${CROP.w}x${CROP.h})`);
  const dt = 1000 / FPS;
  let n = 0, bytes = 0;
  for (const id of todo) {
    const t0 = Date.now();
    // 고른 뒤 0.4초에 첫 시전: 그 조금 전까지 돌리고, 마나를 채워 둠
    await page.evaluate(([id, dt, lead]) => {
      __gal.pick('k_' + id);
      let g = 0; while (loopT < .4 - lead && g++ < 400) __tick(dt);
      G.player.mp = ST.maxMp;
    }, [id, dt, LEAD]);
    const frames = [];
    let end = null;
    for (let k = 0; k < FPS * 8; k++) {
      const r = await page.evaluate(([dt, C]) => {
        __tick(dt);
        const d = document.getElementById('c').getContext('2d').getImageData(C.x, C.y, C.w, C.h).data;
        let s = ''; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
        return { b: btoa(s), loopT, nextAct };
      }, [dt, cropOf(id)]);
      frames.push(Buffer.from(r.b, 'base64'));
      if (end == null && r.loopT >= .4) end = r.nextAct - TAIL;   // 시전하며 도감이 정한 다음 시전 시각
      if (end != null && r.loopT >= end) break;
    }
    const file = path.join(OUT, id + '.gif');
    await encode(frames, file);
    const kb = fs.statSync(file).size / 1024; bytes += kb;
    console.log(`${++n}/${todo.length} ${id} ${(frames.length / FPS).toFixed(2)}초 ${kb.toFixed(0)}KB (${Date.now() - t0}ms)`);
  }
  console.log(`끝: ${n}개 · ${(bytes / 1024).toFixed(1)}MB`);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
