#!/usr/bin/env node
// 악몽 보스 패턴 움짤 (헤드리스 훈련장, 가짜 시계): 둥지에서 패턴을 하나씩 걸고 예고부터 터질 때까지 게임 화면을 찍어 GIF로.
// 주인공은 맞아도 안 죽게(Nightmare._god) 두고, 맞은 순간 화면 아래에 「즉사」 또는 「강타 −55%」를 띄워요. 사슬·봉인은 푸는 법(멀리 달아나기·둘 다 밟기)을 보여 줘요.
//   node tools/nmshot/gif.js out-dir [패턴…]   (기본: slam whip sweep devour erupt beam gaze rings chain seal combo)
//   FPS=15 · COLORS=128 · W=960 H=540 창 크기 · K=2 장면 배율(dc_disp.scale) · KEEP=1 이면 칸 PNG를 남김
// 필요한 것: Playwright(크로미움), ffmpeg
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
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
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
// 맞은 순간 띄우는 「즉사」 띠와 카메라(주인공과 보스 사이를 봄)
const SETUP = `(() => {
  const d = document.createElement('div'); d.id = 'gifkill';
  d.style.cssText = 'position:fixed;left:50%;bottom:3%;transform:translateX(-50%);z-index:60;pointer-events:none;display:none;padding:4px 22px 6px;background:rgba(120,0,24,.88);border:2px solid #ff5a6a;box-shadow:0 2px 0 #000;color:#fff;font-size:24px;font-family:Galmuri11,sans-serif;text-align:center;white-space:nowrap';
  document.body.appendChild(d);
  // 패턴이 잘 보이게 훈련장 창·단축 칸·물약·구슬은 숨겨요(보스 막대·남은 시간·패턴 이름은 그대로)
  const st = document.createElement('style'); st.textContent = '#train,#bottom,#skillbar,#keybar,#potH,#potM,#orbL,#orbR,#toast{display:none!important}';
  document.head.appendChild(st);
  window.__kill = { left: 0 };
  Nightmare._god = (n, k) => { d.textContent = k ? '강타 −' + Math.round(k * 100) + '% — ' + n : '즉사 — ' + n; d.style.background = k ? 'rgba(130,60,0,.88)' : 'rgba(120,0,24,.88)'; d.style.borderColor = k ? '#ffa040' : '#ff5a6a'; d.style.display = 'block'; window.__kill.left = 36; };
  window.__killTick = () => { if (__kill.left > 0 && --__kill.left === 0) d.style.display = 'none'; };
  const base = window.updateCamera;
  window.updateCamera = () => {
    const e = G.enemies.find(q => q.nm); if (!e || !window.__camOn) return base();
    // 가로는 주인공과 보스 사이, 세로는 보스 발밑이 화면 62%에(눈이 위쪽 패턴 이름 띠에 안 가리게)
    const p = G.player, q = project(p.x * .5 + e.x * .5, p.y * .5 + e.y * .5, 0), b = project(e.x, e.y, 0);
    const want = [q.sx - VW / 2, b.sy - VH * .62]; if (!G.cam) G.cam = want.slice();
    G.cam[0] += (want[0] - G.cam[0]) * .16; G.cam[1] += (want[1] - G.cam[1]) * .16; setView(G.cam[0], G.cam[1]);
  };
})();`;
(async () => {
  const out = process.argv[2] || '/tmp/nmgif', FPS = +(process.env.FPS || 15), VWp = +(process.env.W || 960), VHp = +(process.env.H || 540);
  const LIST = process.argv.slice(3).length ? process.argv.slice(3) : ['slam', 'whip', 'sweep', 'devour', 'erupt', 'beam', 'gaze', 'rings', 'chain', 'seal', 'combo'];
  fs.mkdirSync(out, { recursive: true });
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: VWp, height: VHp } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.addInitScript(k => localStorage.setItem('dc_disp', JSON.stringify({ scale: k })), +(process.env.K || 2));
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Nightmare);
  await page.evaluate(() => document.fonts.ready);
  const T = (n = 1) => page.evaluate(n => { for (let k = 0; k < n; k++) { __tick(1000 / 60); if (window.__killTick) __killTick(); if (window.__step) __step(); } }, n);
  await page.evaluate(() => {
    window.__noInt = true; TRAINING.n = 0;
    const z = ZONES.findIndex(Z => Z.nm); C.zone = z; window.MAP = generateZone(z, 7);
    bake(); G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true); respawn(true, Nightmare.entry()); G.drops = []; G.curse = null; G.merch = null; G.gob = null;
  });
  await page.evaluate(SETUP);
  await T(30);
  await page.evaluate(() => { const A = MAP.nm; G.player.x = A.x - 9; G.player.y = A.y + 1; });
  await T(10);
  await page.evaluate(() => { if (G.bossIntro) bossIntroEnd(); });
  await T(200);
  await page.evaluate(() => { window.__camOn = true; });
  if (process.env.DBG === '1') console.log(await page.evaluate(() => { const e = G.enemies.find(q => q.nm), P = G.player, a = project(P.x, P.y, 1), b = project(e.x, e.y, 1); return JSON.stringify({ P: [P.x, P.y, P.hp, P.dead, P.hide], e: [e.x, e.y], A: [MAP.nm.x, MAP.nm.y], bi: !!G.bossIntro, kc: !!G.killCam, cam: G.cam, ps: [a.sx, a.sy], es: [b.sx, b.sy], VW, VH }); }));
  const every = Math.round(60 / FPS);
  const tmp = path.join(out, '.frames');
  for (const id of LIST) {
    const t0 = Date.now();
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    // 판을 치우고 패턴 하나를 걸어요(보스가 스스로 고르지 않게 쿨을 길게)
    const r = await page.evaluate(id => {
      const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e), A = MAP.nm;
      for (const c of F.casts.slice()) c.dead = true; F.casts = []; F.seal = null; e.nmPose = null; e.nmTent = {}; e.nmBusy = {};
      F.cd = 999; e.state = 'idle'; e.hp = e.maxHp * .5; F.gate = 1; G.over = false; G.player.hp = ST.maxHp;
      G.player.x = A.x - 2.5; G.player.y = A.y + 10; G.player.yaw = Math.atan2(A.y - G.player.y, A.x - G.player.x);
      window.__step = null; __kill.left = 1;
      return { ok: true };
    }, id);
    await T(24);   // 카메라가 자리 잡게
    const plan = await page.evaluate(id => {
      const e = G.enemies.find(q => q.nm), F = Nightmare._t.fight(e), A = MAP.nm, P = G.player;
      const walkTo = (x, y, v) => { const dx = x - P.x, dy = y - P.y, m = Math.hypot(dx, dy); if (m < .15) return true; const s = Math.min(m, v / 60); P.yaw = P.stepDir = Math.atan2(dy, dx); P.stepIn = s; moveBy(P, dx / m * s, dy / m * s, .4); return false; };
      if (id === 'seal') {
        // 혼자: 두 봉인을 3초 안에 차례로 밟으면 깨져요(협동이면 하나씩 동시에)
        e.hp = e.maxHp * .65; F.gate = 0; Nightmare._t.startSeal(e, F, 4242); const S0 = F.seal; let k = 0, leg = 0;
        window.__step = () => { k++; if (k < 70) return; if (!F.seal) return; if (leg === 0 && walkTo(S0.pts[0][0], S0.pts[0][1], 6.2)) leg = 1; else if (leg === 1) walkTo(S0.pts[1][0], S0.pts[1][1], 9); };
        return { dur: 8.5 };
      }
      if (id === 'combo') { e.hp = e.maxHp * .3; F.gate = 2; Nightmare._t.begin(e, ['sweep', 'erupt'], 2); const end = Math.max(...F.casts.map(c => c.end)); return { dur: end + .7 }; }
      Nightmare._t.begin(e, [id], 1);
      const c = F.casts[F.casts.length - 1];
      if (id === 'chain') {
        // 혼자 사슬: 촉수 닻에서 12칸 넘게 달아나면 끊겨서 살아요
        const an = c.chain.anchor; let k = 0;
        window.__step = () => {
          if (++k < 30 || Math.hypot(P.x - an[0], P.y - an[1]) > 13.6) return;
          const a = Math.atan2(P.y - A.y, P.x - A.x) - .35; walkTo(A.x + Math.cos(a) * 12.5, A.y + Math.sin(a) * 12.5, 6);
        };
      }
      return { dur: c.end + .7 };
    }, id);
    const frames = Math.round(plan.dur * FPS);
    for (let f = 0; f < frames; f++) {
      await page.screenshot({ path: path.join(tmp, String(f).padStart(4, '0') + '.png') });
      await T(every);
    }
    await page.evaluate(() => { window.__step = null; });
    const file = path.join(out, `nm-${id}.gif`);
    const vf = 'split[a][b];[a]palettegen=max_colors=' + (process.env.COLORS || 128) + ':stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle';
    const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, '%04d.png'), '-vf', vf, '-loop', '0', file], { stdio: 'inherit' });
    if (ff.status) throw new Error('ffmpeg ' + ff.status);
    if (process.env.KEEP === '1') fs.renameSync(tmp, path.join(out, 'frames-' + id));
    console.log(`${id}: ${frames}칸 ${(fs.statSync(file).size / 1024).toFixed(0)}KB ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(errs.length ? `ERRORS ${errs.length}` : 'no page errors');
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
