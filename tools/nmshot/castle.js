#!/usr/bin/env node
// 악몽의 성 (nmkeep.js) 사진·시험 (헤드리스 훈련장)
//   node tools/nmshot/castle.js poses out.png [id…]     적마다 한 줄: 상태(자세)마다 한 칸을 잘라 K배로 (기본: 중간보스 셋 + 잔몹 넷)
//   node tools/nmshot/castle.js view 폴더 [x,y;x,y…]       성 곳곳 게임 화면 (1920×1080, 장면 배율 2) · AWAKE=1 몹을 깨워 둠 · Z=nmPit|nmBattery|nmGallery|nightmare 던전 (기본 nmPit)
//   node tools/nmshot/castle.js fight 폴더 id [초]          그 보스 던전·방에서 실제 AI대로 싸움: 0.5초마다 화면 한 장, 맞은 피해 기록 (무적)
//   node tools/nmshot/castle.js gate 폴더                   둥지 던전: 날개 셋에서 깬 봉인문(구슬 셋 꺼짐·살막 없음)과 지나가는지
// 12/13 던전 넷으로 나눔(사용자: "중간보스를 각각 던전 하나씩으로"): 중간보스는 제 날개 던전에(nkBrute nmPit · nkGunner nmBattery · nkKnight nmGallery)
// 바꿀 수 있는 값: K=4 · RAD=2.6 (잘라 낼 반경, 칸) · ZT=6 (위로 잘라 낼 높이, 칸) · BEST=1 최고 장비(피해 기록용)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const K = +(process.env.K || 4);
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
// 자세표: 적마다 [상태, 남은 시간 e.t] — 그 순간을 붙잡아 찍어요
const POSES = {
  nkBrute: [['chase', 0], ['slamW', .1], ['slam', .2], ['clawW', .1], ['claw', .1], ['breath', .9], ['chargeW', .2], ['charge', .5], ['leap', .4], ['eruptW', .2], ['stun', 1], ['groggy', 1]],
  nkGunner: [['chase', 0], ['spinW', .3], ['fire', 1], ['cool', .5], ['mortarW', .2], ['laserW', .3], ['laser', .2], ['stompW', .1], ['blastW', .1], ['blast', .1], ['barrage', 1.5], ['groggy', 1]],
  nkKnight: [['chase', 0], ['s1W', .1], ['s1', .1], ['s2', .1], ['s3W', .1], ['s3', .1], ['dashW', .2], ['dash', .2], ['waveW', .1], ['wave', .1], ['spin', 1], ['execW', 1]],
  nkImp: [['chase', 0], ['castW', .2]], nkGuard: [['chase', 0], ['thrustW', .2], ['thrust', .1], ['sweepW', .2], ['sweep', .1]],
  nkEye: [['chase', 0], ['gazeW', .3]], nkRat: [['chase', 0], ['biteW', .1], ['bite', .1]],
};
const BOSS_Z = { nkBrute: 'nmPit', nkGunner: 'nmBattery', nkKnight: 'nmGallery' };
const SETUP = ([BEST, ZID]) => {
  window.__noInt = true; TRAINING.n = 0; TRAINING.god = true; G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true);
  const tr = document.getElementById('train'); if (tr) tr.style.display = 'none';
  C.level = 60;
  if (BEST) {
    const bases = dropBases(7), pick = s => bases.filter(id => BASES[id].slot === s && !BASES[id].kind)[0];
    C.equip = {}; C.equip.main = makeItem('wpn_2h_n10', 4, 61);
    for (const s of ['head', 'chest', 'hands', 'feet', 'cloak', 'neck', 'relic']) { const id = pick(s); if (id) C.equip[s] = makeItem(id, 4, 61); }
    { const id = pick('ring'); if (id) { C.equip.ring1 = makeItem(id, 4, 61); C.equip.ring2 = makeItem(id, 4, 61); } }
    C.stats = { str: 295, dex: 0, vit: 0, wil: 0 }; for (const k in C.equip) { const it = C.equip[k]; if (it) it.enh = k === 'main' ? 30 : 15; }
  }
  ST = computeStats();
  window.__go = id => { const z = ZONES.findIndex(Z => Z.id === id); C.zone = z; C.ways = [0, z]; G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true); Nightmare._t.noRun();
    window.MAP = generateZone(z, 7); bake(); respawn(true, Nightmare.entry()); try { buildMinimap(); } catch (e) {}
    return { id, n: G.enemies.length, rooms: MAP.keep.rooms.map(r => r.id) }; };
  return __go(ZID || 'nmPit');
};
(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const big = mode === 'view' || mode === 'fight' || mode === 'gate';
  const srv = await serve(), browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: big ? { width: 1920, height: 1080 } : { width: 1280, height: 720 } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK); if (process.env.DUMP) await page.addInitScript(() => { window.__DUMP = 1; }); if (process.env.HPF) await page.addInitScript(v => { window.__HPF = +v; }, process.env.HPF);
  if (big) await page.addInitScript(() => { try { localStorage.setItem('dc_disp', JSON.stringify({ scale: 2 })); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.NmKeep);
  const Z0 = process.env.Z || (mode === 'gate' ? 'nightmare' : mode === 'fight' ? BOSS_Z[rest[0] || 'nkBrute'] : 'nmPit');
  console.log(JSON.stringify(await page.evaluate(SETUP, [!!process.env.BEST, Z0])));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nkshot-'));
  const crop = async (id, RAD, ZT) => page.evaluate(([RAD, ZT]) => {
    const e = window.__e; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [dx, dy] of [[-RAD, -RAD], [RAD, RAD], [-RAD, RAD], [RAD, -RAD]]) for (const z of [0, ZT]) { const q = project(e.x + dx, e.y + dy, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
    const w = 2 * Math.round((x1 - x0) / 2), h = 2 * Math.round((y1 - y0) / 2), cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2); x0 = cx - w / 2; y0 = cy - h / 2;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c2 = cv.getContext('2d'), im = c2.createImageData(w, h), u = new Uint32Array(im.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x0 + x, Y = y0 + y; u[y * w + x] = X >= 0 && Y >= 0 && X < W && Y < H ? pix[Y * W + X] : 0xff000000; }
    c2.putImageData(im, 0, 0); return cv.toDataURL('image/png');
  }, [RAD, ZT]);
  if (mode === 'poses') {
    const ids = rest.length ? rest : ['nkBrute', 'nkGunner', 'nkKnight', 'nkGuard', 'nkImp', 'nkEye', 'nkRat'], rows = [];
    for (const id of ids) {
      if (BOSS_Z[id]) await page.evaluate(z => { __go(z); window.__all = null; }, BOSS_Z[id]);   // 중간보스는 제 날개 던전에만 있어요
      const boss = id === 'nkBrute' || id === 'nkGunner' || id === 'nkKnight', RAD = +(process.env.RAD || (boss ? 2.6 : 1.3)), ZT = +(process.env.ZT || (boss ? 6.4 : 3));
      const files = [];
      for (const [st, tt] of POSES[id]) {
        await page.evaluate(([id, st, tt, YAW]) => {
          const A = NmKeep._t.AI; window.__ai0 = window.__ai0 || Object.assign({}, A);
          for (const k in A) A[k] = e => { e.t = e._hold; e.vx = e.vy = 0; };
          window.__all = window.__all || G.enemies.slice();
          let e = __all.find(q => q.dn === id && q.state !== 'dead');
          const p = G.player, sx = 30, sy = 3; p.x = sx; p.y = sy; p.yaw = .785; G.cam = null;
          if (!e) { e = NmKeep.spawnFoe(id, sx + 3.4, sy + 3.4, 60, 1 / 500); __all.push(e); }
          G.enemies = [e];
          e.x = sx + 1; e.y = sy - 5; e.hx = e.x; e.hy = e.y; e.awake = true; e.wokeAt = -9; e.room = null; e.yaw = YAW; e.jz = st === 'leap' ? 2.2 : 0;
          e.state = st; e.t = tt; e._hold = tt; e.la = e.yaw; e.ll = 9; e.flash = 0; window.__e = e;
          for (let k = 0; k < 24; k++) { p.hp = ST.maxHp; p.iframe = 1; e.hp = e.maxHp; e.flash = 0; __tick(1000 / 30); }
          G.nkHz = []; G.dnShots = []; for (let k = 0; k < 2; k++) { e.flash = 0; __tick(1000 / 30); }
        }, [id, st, tt, +(process.env.YAW || .45)]);
        const u = await crop(id, RAD, ZT), f = path.join(tmp, `${id}-${st}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push([f, st]);
      }
      rows.push([id, files]);
    }
    const py = `import sys, json
from PIL import Image, ImageDraw
rows = json.loads(sys.argv[1]); K = int(sys.argv[2]); out = sys.argv[3]
ims = [[(Image.open(f).convert('RGB'), s) for f, s in r] for _, r in rows]
w = max(i.size[0] for r in ims for i, _ in r); h = max(i.size[1] for r in ims for i, _ in r); n = max(len(r) for r in ims)
sheet = Image.new('RGB', (w * K * n, (h * K + 14) * len(ims)), (20, 20, 24)); d = ImageDraw.Draw(sheet)
for j, r in enumerate(ims):
  for i, (im, s) in enumerate(r):
    sheet.paste(im.resize((im.size[0] * K, im.size[1] * K), Image.NEAREST), (i * w * K, j * (h * K + 14) + 14)); d.text((i * w * K + 4, j * (h * K + 14) + 1), s, fill=(230, 230, 230))
sheet.save(out)`;
    execFileSync('python3', ['-c', py, JSON.stringify(rows), String(K), out]);
    console.log('sheet', out);
  } else if (mode === 'boss') {   // 중간보스마다 제 방째로 (예고 없이 서 있는 모습): out 폴더에 boss-{id}.png (화면 2배)
    fs.mkdirSync(out, { recursive: true });
    for (const id of rest.length ? rest : ['nkBrute', 'nkGunner', 'nkKnight']) {
      await page.evaluate(z => __go(z), BOSS_Z[id]);
      await page.evaluate(([id]) => { const e = G.enemies.find(q => q.dn === id), p = G.player, a = Math.atan2(p.y - e.y, p.x - e.x) || 0; window.__e = e;
        const R = NmKeep.roomById(e.room), d = 12.6, ax = R.id === 'gallery' ? Math.PI : R.id === 'pit' ? Math.PI / 2 : -Math.PI / 2;
        p.x = e.x + Math.cos(ax) * d; p.y = e.y + Math.sin(ax) * d; G.cam = null;
        for (let k = 0; k < 60; k++) { p.hp = ST.maxHp; for (const q of G.enemies) if (!q.nm) q.awake = false; e.yaw = +(window.__YAW || .62); __tick(1000 / 30); } }, [id]);
      const u = await crop(id, +(process.env.RAD || 6.5), 5), f = path.join(out, `boss-${id}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
      execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]); im.resize((im.size[0]*3, im.size[1]*3), Image.NEAREST).save(sys.argv[1])', f]);
    }
  } else if (mode === 'view') {
    fs.mkdirSync(out, { recursive: true });
    const spots = (rest[0] || '30,0;66,0;66,-26;66,26;96,0;112,0').split(';').filter(Boolean).map(s => s.split(',').map(Number));
    let i = 0;
    for (const [x, y] of spots) {
      await page.evaluate(([x, y, aw]) => { const p = G.player; p.x = x; p.y = y; G.cam = null; for (let k = 0; k < 40; k++) { p.hp = ST.maxHp; if (!aw) for (const e of G.enemies) if (!e.nm) { e.awake = false; } if (G.bossIntro && !aw) { bossIntroEnd(); G.cam = null; } __tick(1000 / 60); } }, [x, y, !!process.env.AWAKE]);
      if (process.env.PERF) console.log(x, y, JSON.stringify(await page.evaluate(() => { const T = window.__T = {}; const wrap = (o, k, n) => { const f = o[k]; if (!f || f.__w) return; o[k] = function () { const t0 = __real(); try { return f.apply(this, arguments); } finally { T[n] = (T[n] || 0) + __real() - t0; } }; o[k].__w = 1; };
        wrap(NmKeep, 'drawWorld', 'nk.world'); wrap(DN, 'drawWorld', 'dn.world'); wrap(Nightmare, 'paint', 'nm.paint'); wrap(Nightmare, 'drawWorld', 'nm.world'); wrap(window, 'drawEnemy', 'enemy'); wrap(window, 'drawNightmare', 'nkbody'); if (window.CaveDark) wrap(CaveDark, 'draw', 'cave'); wrap(window, 'drawGlow', 'glow'); wrap(window, 'decorateField', 'decor'); wrap(window, 'drawBg', 'bg'); wrap(window, 'drawWorld', 'world'); const ms = []; for (let k = 0; k < 60; k++) { const t0 = __real(); __tick(1000 / 60); ms.push(__real() - t0); } ms.sort((a, b) => a - b); const parts = {}; for (const k in T) parts[k] = +(T[k] / 60).toFixed(2); return { avg: +(ms.reduce((a, b) => a + b) / ms.length).toFixed(2), p50: +ms[30].toFixed(2), p95: +ms[57].toFixed(2), mobs: G.enemies.filter(e => e.awake).length, parts }; })));
      if (process.env.PROF) {   // 함수마다 자기 시간 (ms/프레임, 위 15개)
        const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); await cdp.send('Profiler.start');
        await page.evaluate(() => { for (let k = 0; k < 60; k++) __tick(1000 / 60); });
        const { profile } = await cdp.send('Profiler.stop'), self = {}, dt = profile.timeDeltas, byId = new Map(profile.nodes.map(n => [n.id, n]));
        for (let k = 0; k < profile.samples.length; k++) { const n = byId.get(profile.samples[k]), f = n.callFrame, key = `${f.functionName || '(anon)'} ${(f.url || '').split('/').pop().split('?')[0]}:${f.lineNumber + 1}`; self[key] = (self[key] || 0) + (dt[k] || 0) / 1000; }
        console.log(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => `   ${(v / 60).toFixed(2)}  ${k}`).join('\n'));
      }
      await page.screenshot({ path: path.join(out, `view-${i++}.png`) });
    }
  } else if (mode === 'fight') {
    fs.mkdirSync(out, { recursive: true });
    const id = rest[0] || 'nkBrute', secs = +(rest[1] || 20);
    const log = await page.evaluate(([id]) => {
      const e = G.enemies.find(q => q.dn === id); const R = NmKeep.roomById(e.room), p = G.player;
      for (const q of G.enemies) if (q !== e && !q.nm) q.state = 'dead', q.hp = 0;
      G.enemies = G.enemies.filter(q => q === e || q.nm);
      p.x = R.x + (R.id === 'gallery' ? -5 : 0); p.y = R.y + (R.id === 'pit' ? 5 : R.id === 'battery' ? -5 : 0); G.cam = null; window.__e = e;
      window.__hits = []; const hp0 = hurtPlayer; window.hurtPlayer = function (raw, x, y, l, s, src) { const p = G.player, b = p.hp; hp0.apply(this, arguments); if (p.hp < b) __hits.push([+(G.time.toFixed(2)), e.state, Math.round(b - p.hp), Math.round((b - p.hp) / ST.maxHp * 100)]); };
      if (window.__HPF) e.hp = e.maxHp * __HPF;   // HPF=.69: 즉사기·분노 문턱 바로 아래에서 시작
      return { maxHp: ST.maxHp, boss: e.maxHp, room: R.id };
    }, [id]);
    console.log(JSON.stringify(log));
    for (let s = 0, i = 0; s < secs; s += .5, i++) {
      const st = await page.evaluate(() => { const p = G.player; for (let k = 0; k < 15; k++) { if (p.hp < ST.maxHp * .3) p.hp = ST.maxHp; G.over = false; p.roll = 0; __tick(1000 / 30); } return `${__e.state} t=${(__e.t || 0).toFixed(2)} hp=${Math.round(__e.hp / __e.maxHp * 100)}% p=${Math.round(p.hp / ST.maxHp * 100)}%`; });
      await page.screenshot({ path: path.join(out, `f-${String(i).padStart(3, '0')}.png`) });
      if (process.env.LOG) console.log(s.toFixed(1), st);
    }
    console.log('hits', JSON.stringify(await page.evaluate(() => __hits)));
  } else if (mode === 'gate') {   // 둥지 던전: 날개 셋에서 이미 깬 봉인문 — 처음부터 열려 있고 지나가져요
    fs.mkdirSync(out, { recursive: true });
    const r = await page.evaluate(() => { const g = MAP.keep.gate, p = G.player; p.x = g.x - 5; p.y = g.y + .5; G.cam = null;
      for (let k = 0; k < 40; k++) { p.hp = ST.maxHp; for (const e of G.enemies) if (!e.nm) e.awake = false; __tick(1000 / 60); }
      return { gate: g, open: NmKeep.gateOpen(), shut: DOOR_SHUT, pass: canStand(g.x + 1, g.y, .4) && blockedBy(g.x, g.y) < 0, seal: MAP.keep.seal }; });
    await page.screenshot({ path: path.join(out, 'gate-nest.png') });
    console.log(JSON.stringify(r));
    if (!(r.open && !r.shut && r.pass)) { console.log('✗ 둥지 봉인문이 안 열려 있어요'); process.exitCode = 1; } else console.log('✓ 둥지 봉인문 열림·지나감');
  }
  if (errs.length) console.log('ERRORS', errs.length);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
