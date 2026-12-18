#!/usr/bin/env node
// 보스 깨우기 연출 시험·사진 (헤드리스 훈련장, 가짜 시계, 12/18): 무너진 사당(forest3)에서 보스방에 들어가 문이 닫히고 →
//   보스가 땅속에 잠든 채(못 때림·스스로 안 깸)인지 → 바위틈의 검을 F로 뽑아 장면 끝까지 → 보스가 깨어나 싸움이 되는지,
//   죽고 돌아오면 다시 땅속·검이 다시 바위에, 두 번째는 짧은 장면인지. 순간 사진 여러 장을 한 폴더에.
//   node tools/bosswake/shot.js [사진 폴더]      GIF=1 장면 움짤(wake.gif·wake.mp4, 12fps, SLOW=2면 느리게)·SHORT=1 짧은 장면 움짤도, K=2 사진 배율
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(process.argv[2] || '/tmp/bosswake'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
function serve() { return new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); }); }
const CLOCK = `(() => { let now = 0, q = []; const real = performance.now.bind(performance); window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {};
  const st = window.setTimeout; window.__to = []; window.setTimeout = (f, ms) => { window.__to.push({ at: now + (ms || 0), f }); return 0; };
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const due = window.__to.filter(o => o.at <= now); window.__to = window.__to.filter(o => o.at > now); for (const o of due) try { o.f(); } catch (e) { console.error(e); } const cbs = q; q = []; for (const cb of cbs) cb(now); }; })();`;
(async () => {
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: +(process.env.K || 1) })).newPage();
  const errs = []; page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.BossWake);
  await page.addStyleTag({ content: '#train { display: none !important; }' });
  const T = (n = 1) => page.evaluate(n => { for (let k = 0; k < n; k++) { if (G.player && !G.changing) { G.player.hp = ST.maxHp; } __tick(1000 / 60); } }, n);
  let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL') + ' ' + m); if (!c) fails++; };
  const shot = n => page.screenshot({ path: path.join(OUT, n + '.png') });
  const st = () => page.evaluate(() => { const W = BossWake.W, e = G.enemies.find(q => q.type === 'boss'); return { ph: W && W.ph, short: W && W.short, e: e && { awake: !!e.awake, hold: !!e.bwHold, off: !!e.offstage, buried: e.buried, hp: e.hp, max: e.maxHp, alive: alive(e), state: e.state }, door: G.door && G.door.state, intro: !!G.bossIntro, cut: !!(document.getElementById('fincut') && document.getElementById('fincut').classList.contains('open')), cam: !!G.finCam }; });
  // 무너진 사당, 보스방 문 앞에서 시작해 방 안으로 들어가요 (문이 닫히고 화로가 켜지는 데까지)
  const enter = async (seen) => {
    const r = await page.evaluate(seen => {
      window.__noInt = true; TRAINING.n = 0; G.paused = false; G.fin = null;
      const z = ZONES.findIndex(Z => Z.id === 'forest3'); C.zone = z; C.bossGone = []; C.bwSeen = seen ? { ordun: 1 } : {}; C.bossSeen = seen ? { ordun: 1 } : {};
      window.MAP = generateZone(z, 11); bake(); respawn(true); G.drops = []; G.curse = null; G.merch = null;
      for (const e of G.enemies) if (e.type !== 'boss') e.state = 'dead';   // 길 몹은 치워요
      G.enemies = G.enemies.filter(e => e.type === 'boss');
      const D = G.door, g = D.g; G.player.x = g.x + g.ox * 2; G.player.y = g.y + g.oy * 2; D.state = 'open'; D.t = 1;
      return { W: !!BossWake.W, x: BossWake.W && BossWake.W.x, y: BossWake.W && BossWake.W.y };
    }, seen);
    await T(10);
    await page.evaluate(() => { const W = BossWake.W, p = G.player; p.x = W.x + 6; p.y = W.y + 3; });   // 방 안으로 (문이 쾅)
    await T(150);
    return r;
  };
  // 바위 앞 (화면 왼쪽 아래 비스듬히)에 서요
  const toRock = () => page.evaluate(() => { const W = BossWake.W, p = G.player; p.x = W.x + 2.45; p.y = W.y - .45; p.yaw = Math.atan2(W.y - p.y, W.x - p.x); });

  const r0 = await enter(false);
  ok(r0.W, `무너진 사당에 바위·검이 놓임 ${JSON.stringify(r0)}`);
  let s = await st();
  ok(s.door === 'sealed' && s.e.hold && s.e.off && s.e.buried === 1 && !s.e.awake && !s.e.alive, `문이 닫혀도 보스는 땅속에서 잠듦 ${JSON.stringify(s)}`);
  await page.evaluate(() => { const W = BossWake.W, p = G.player; p.x = W.x + 3; p.y = W.y + 3; });
  await T(60);
  await shot('1-room');
  // 가까이 가도·때려도 안 깸
  await toRock(); await T(30);
  const lab = await page.evaluate(() => { const it = interactAt(); return { kind: it && it.kind, lab: [...document.querySelectorAll('#labels *')].map(n => n.textContent).filter(t => t.includes('검')).join('|') }; });
  ok(lab.kind === 'bwake', `바위 옆에서 F는 검 뽑기 ${JSON.stringify(lab)}`);
  await page.evaluate(() => { for (let k = 0; k < 3; k++) attack(); }); await T(60);
  s = await st(); ok(!s.e.awake && s.e.hp === s.e.max, `가까이·공격해도 안 깸 ${JSON.stringify(s.e)}`);
  await shot('2-sword');
  // 검 뽑기 → 장면
  const at0 = await page.evaluate(() => [G.player.x, G.player.y]);
  await page.evaluate(() => interactAt().go());
  await T(60); const at1 = await page.evaluate(() => [G.player.x, G.player.y]);
  ok(Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) < .05, `검을 쥘 때 누른 자리 그대로 (안 걸어감) ${JSON.stringify({ at0, at1 })}`);
  const marks = { '3-grip': 1.2, '4-yank': 2.4, '5-rumble': 3.4, '6-knock': 4.0, '7-roots': 4.6, '8-break': 5.25, '9-rise': 6.0, 'a-up': 6.95, 'b-intro': 7.9 };
  let t = 1, cutSeen = false, camSeen = false;
  for (const [n, at] of Object.entries(marks)) { const f = Math.round((at - t) * 60); await T(f); t = at; s = await st(); cutSeen = cutSeen || s.cut; camSeen = camSeen || s.cam; await shot(n); }
  ok(cutSeen && camSeen, '장면 동안 띠·카메라');
  s = await st();
  ok(s.ph === 'done' && s.e.awake && !s.e.off && !s.e.hold && s.e.buried === 0 && s.intro, `장면 끝 → 보스 깨어남·소개 ${JSON.stringify(s)}`);
  await T(60 * 5); s = await st();
  ok(!s.intro && !s.cut && !s.cam && s.e.alive, `소개 뒤 싸움 ${JSON.stringify(s)}`);
  await shot('c-fight');
  // 죽고 돌아오면: 다시 땅속, 검은 바위에
  await page.evaluate(() => respawn(false)); await T(5); s = await st();
  ok(s.ph === 'idle' && s.e.hold && s.e.buried === 1 && !s.e.awake, `죽고 돌아오면 다시 잠듦 ${JSON.stringify(s)}`);
  // 두 번째: 짧은 장면
  await page.evaluate(() => { const W = BossWake.W, p = G.player; p.x = W.x + 2.45; p.y = W.y - .45; }); await T(5);
  await page.evaluate(() => interactAt() && interactAt().go()); await T(2);
  s = await st(); ok(s.short, '두 번째는 짧은 장면');
  await T(60 * 4.2); s = await st();
  ok(s.ph === 'done' && s.e.awake, `짧은 장면 약 4초 ${JSON.stringify(s)}`);

  if (process.env.GIF) {   // 장면 움짤: 검 앞에서 F → 보스 소개 끝까지 (캔버스만, 15fps)
    const gif = async (name, seen, secs) => {
      await enter(seen); await toRock(); await T(40);
      const dir = fs.mkdtempSync('/tmp/bwgif-'); let i = 0;
      const grab = async () => { const b = await page.screenshot({ type: 'jpeg', quality: 92, clip: { x: 240, y: 150, width: 720, height: 480 } }); fs.writeFileSync(path.join(dir, `f${String(i++).padStart(4, '0')}.jpg`), b); };
      for (let k = 0; k < 12; k++) { await grab(); await T(5); }
      await page.evaluate(() => interactAt().go());
      for (let k = 0; k < secs * 12; k++) { await grab(); await T(5); }
      const slow = +(process.env.SLOW || 1), fps = 12 / slow;
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.jpg'), '-vf', 'scale=400:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', path.join(OUT, name)]);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, 'f%04d.jpg'), '-vf', 'scale=720:-2:flags=neighbor', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', path.join(OUT, name.replace('.gif', '.mp4'))]);   // 같은 장면 mp4 (작고 또렷)
      fs.rmSync(dir, { recursive: true });
      console.log('  gif ' + path.join(OUT, name));
    };
    await gif('wake.gif', false, 9.2);
    if (process.env.SHORT) await gif('wake-short.gif', true, 5.5);
  }
  ok(!errs.length, `페이지 오류 없음 ${errs.slice(0, 3).join(' / ')}`);
  console.log(fails ? `${fails}개 실패` : '모두 통과', '·', OUT);
  await browser.close(); srv.close(); process.exit(fails ? 1 : 0);
})();
