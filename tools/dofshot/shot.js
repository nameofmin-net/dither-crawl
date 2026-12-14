#!/usr/bin/env node
// 아웃포커싱(dof.js) 사진 (헤드리스 훈련장 train.html, 가짜 시계·씨앗 난수라 세기마다 같은 장면):
// 장면마다 주인공이 몹과 싸우는 순간을 아웃포커싱 끄기·약하게·강하게로 찍어 `{장면}-dof{0,1,2}.png`.
//   node tools/dofshot/shot.js 폴더 [장면…]      장면: forest1 town marsh2 canyon1 castle2 spider1 … (perf/bench.js와 같은 이름)
//   VIEW=phone|pc1080 …  LV=0,2 … (찍을 세기)  FR=120 … (찍기 전에 돌릴 프레임)
//   FLOAT=1 …  찍기 직전 화면 가장자리 쪽에 데미지 숫자(보통·치명타)를 띄움 — 흐린 판이 숫자 둘레를 비우는지
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(path.join(__dirname, '..', '..'));
const OUT = path.resolve(process.argv[2] || 'dof-shots'), VIEW = process.env.VIEW || 'pc', FR = +(process.env.FR || 120);
const LVS = (process.env.LV || '0,1,2').split(',').map(Number);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/json' };
const serve = () => new Promise(res => { const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); }); srv.listen(0, '127.0.0.1', () => res(srv)); });
const INIT = `(() => {
  let s = 0x9e3779b9; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__seed = v => { s = v | 0; };
  let now = 0, q = []; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  let tid = 1; const tm = new Map();
  window.setTimeout = (f, ms = 0, ...a) => { const id = tid++; tm.set(id, { at: now + Math.max(0, +ms || 0), f, a }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { const id = tid++; if (typeof f === 'function' && /dummies\\(\\)/.test(String(f))) return id; tm.set(id, { at: now + Math.max(1, +ms || 0), f, a, every: Math.max(1, +ms || 0) }); return id; };
  window.clearTimeout = window.clearInterval = id => { tm.delete(id); };
  const runTimers = () => { for (let g = 0; g < 1000; g++) { let best = null; for (const [id, t] of tm) if (t.at <= now && (!best || t.at < best[1].at)) best = [id, t]; if (!best) return; const [id, t] = best; if (t.every) t.at += t.every; else tm.delete(id); try { typeof t.f === 'function' ? t.f(...t.a) : 0; } catch (e) { console.error(e); } } };
  window.__tick = ms => { now += ms; runTimers(); const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
const VIEWS = { pc: { viewport: { width: 1280, height: 720 } }, pc1080: { viewport: { width: 1920, height: 1080 } }, phone: { ...devices['iPhone 13 landscape'] } };
(async () => {
  const names = process.argv.slice(3); const list = names.length ? names : ['forest1', 'town', 'castle2'];
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(), browser = await chromium.launch();
  for (const zone of list) for (const lv of LVS) {
    const ctx = await browser.newContext({ ...VIEWS[VIEW] }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(INIT);
    await page.addInitScript(n => { try { const d = JSON.parse(localStorage.getItem('dc_disp') || '{}'); d.dof = n; localStorage.setItem('dc_disp', JSON.stringify(d)); } catch (e) {} }, lv);
    await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING, null, { polling: 100 });
    await page.evaluate(zone => {
      __seed(777); TRAINING.n = 0; TRAINING.god = true; G.enemies = [];
      if (zone === 'town') { C.zone = -1; window.MAP = generateTown(); G.stock = makeStock(); }
      else { const z = ZONES.findIndex(Z => Z.id === zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7); }
      bake(); try { buildMinimap(); } catch (e) {}
      respawn(true); G.curse = null; G.merch = null; G.gob = null;
      const p = G.player; let at = MAP.town ? [MAP.plaza.x, MAP.plaza.y] : null;
      if (!at) { let best = null, bn = -1; for (const c of MAP.clearings) { const n = G.enemies.filter(e => Math.hypot(e.x - c.x, e.y - c.y) < 9).length; if (n > bn) { bn = n; best = c; } } at = [best.x, best.y]; }
      for (let k = 0; k < 60 && !canStand(at[0], at[1], .5); k++) { at[0] += Math.cos(k) * .3 * k; at[1] += Math.sin(k) * .3 * k; }
      p.x = at[0]; p.y = at[1]; G.cam = null;
      let f = 0;
      window.__drive = () => {   // 가까운 적에게 평타, 없으면 천천히 돎
        f++; const p = G.player; p.hp = ST.maxHp; G.keys.clear(); G.mouse = null;
        let tg = null, td = 1e9; for (const e of G.enemies) { if (!alive(e) || e.dummy) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < td) { td = d; tg = e; } }
        if (tg && td < 3.5 && !(p.atk > 0)) { p.yaw = Math.atan2(tg.y - p.y, tg.x - p.x); try { attack(); } catch (e) {} }
      };
    }, zone);
    for (let i = 0; i < FR; i++) await page.evaluate(() => { __drive(); __tick(1000 / 60); });
    if (process.env.FLOAT) await page.evaluate(() => {   // 주인공에서 멀리 (흐린 곳) 숫자 넷
      const p = G.player;
      [[14, -14, false], [-16, 14, true], [20, 6, false], [-8, -20, true]].forEach(([dx, dy, cr], i) => addFloater(p.x + dx, p.y + dy, 1.6, 12345 * (i + 1), cr ? rgb(255, 220, 140) : rgb(255, 255, 255), cr));
      for (let i = 0; i < 8; i++) __tick(1000 / 60);
    });
    const file = path.join(OUT, `${zone}-dof${lv}.png`);
    await page.screenshot({ path: file });
    console.log(file, errs.length ? '오류: ' + errs[0] : '');
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
