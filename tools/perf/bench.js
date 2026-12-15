#!/usr/bin/env node
// 프레임 시간 재기 (헤드리스): 훈련장(train.html)에서 구역을 만들고 주인공이 몹 무리와 싸우는(평타·스킬) 장면을 가짜 시계로
// 프레임마다 돌리며 frame() 한 번(update + draw + 화면 내기)에 든 진짜 시간을 잰다. Math.random은 씨앗으로 고정이라
// 같은 판이면 같은 장면 → 고치기 전후 화면 지문(hash)이 같아야 한다(그림이 그대로인지 확인).
//
// 사용 (저장소 맨 위에서):
//   node tools/perf/bench.js                          장면 전부, PC 화면(1280x720 → 장면 960x600)
//   node tools/perf/bench.js forest1 town             고른 장면만 (이름은 아래 SCENES)
//   VIEW=phone node tools/perf/bench.js               아이폰 13 가로(장면 633x293), VIEW=galaxy 갤럭시 S9+ 가로, VIEW=pc1080
//   CPU=4 …                                           CPU를 4배 느리게(폰 흉내)
//   PROF=1 …                                          CPU 프로파일: 함수마다 자기 시간 상위 40개
//   FRAMES=600 WARM=120 …                             잴 프레임 수·먼저 돌릴 프레임 수
//   ROOT=/tmp/old …                                   다른 폴더(예: git worktree로 꺼낸 예전 판)로 같은 측정 → 지문 비교
//   JSON=out.json …                                   결과를 파일로
//   DOF=1|2 …                                         아웃포커싱(dof.js) 켜고 재기 (헤드리스는 기본 끔 → 지문은 예전 그대로)
//   PROF=1 LINES=draw …                               그 함수 안 줄마다 자기 시간 몫 · PARENT=함수 부른 곳마다 · CHILD=함수 부른 것마다
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const FRAMES = +(process.env.FRAMES || 600), WARM = +(process.env.WARM || 120), CPU = +(process.env.CPU || 1), VIEW = process.env.VIEW || 'pc';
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
// 가짜 시계·씨앗 난수: 같은 판이면 같은 장면. 훈련장의 허수아비 되살리기(setInterval)는 끔(구역 몹을 지워 버려서)
const INIT = `(() => {
  let s = 0x9e3779b9; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__seed = v => { s = v | 0; };
  let now = 0, q = []; const real = performance.now.bind(performance);
  window.__real = real;
  performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  // 타이머도 가짜 시계로(재는 동안 진짜 시간에 끼어들지 않게): 때가 된 것부터 차례로
  let tid = 1; const tm = new Map();
  window.setTimeout = (f, ms = 0, ...a) => { const id = tid++; tm.set(id, { at: now + Math.max(0, +ms || 0), f, a }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { const id = tid++; if (typeof f === 'function' && /dummies\\(\\)/.test(String(f))) return id; tm.set(id, { at: now + Math.max(1, +ms || 0), f, a, every: Math.max(1, +ms || 0) }); return id; };
  window.clearTimeout = window.clearInterval = id => { tm.delete(id); };
  const runTimers = () => { for (let g = 0; g < 1000; g++) { let best = null; for (const [id, t] of tm) if (t.at <= now && (!best || t.at < best[1].at || (t.at === best[1].at && id < best[0]))) best = [id, t]; if (!best) return; const [id, t] = best; if (t.every) t.at += t.every; else tm.delete(id); try { typeof t.f === 'function' ? t.f(...t.a) : 0; } catch (e) { console.error(e); } } };
  window.__tick = ms => { now += ms; runTimers(); const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
// 장면: 구역(또는 마을)·무기·깨울 몹 수. boss면 보스방 앞에서 보스와 싸움
const SCENES = {
  town:     { zone: 'town', walk: true },
  forest1:  { zone: 'forest1', wpn: 'wpn_1h_n01', wake: 14 },          // 해질녘 조명·나무 많음
  forest2:  { zone: 'forest2', wpn: 'wpn_bw_n01', wake: 14 },          // 잎 그림자를 프레임마다
  forest3b: { zone: 'forest3', wpn: 'wpn_2h_n01', boss: true },
  spider1:  { zone: 'spider1', wpn: 'wpn_dg_n01', wake: 14 },          // 미로 굴·어둠 (cavedark.js)
  goblin1:  { zone: 'goblin1', wpn: 'wpn_1h_n01', wake: 14 },          // 미로 굴·어둠 + 횃불 굴방
  ogre1:    { zone: 'ogre1', wpn: 'wpn_2h_n01', wake: 14 },
  marsh2:   { zone: 'marsh2', wpn: 'wpn_st_n01', wake: 14 },            // 안개
  canyon1:  { zone: 'canyon1', wpn: 'wpn_bw_n01', wake: 14 },
  desert1:  { zone: 'desert1', wpn: 'wpn_fs_n01', wake: 14 },
  pirate1:  { zone: 'pirate1', wpn: 'wpn_1h_n01', wake: 14 },
  castle2:  { zone: 'castle2', wpn: 'wpn_mc_n01', wake: 14 },
  frost1:   { zone: 'frost1', wpn: 'wpn_sp_n01', wake: 14 },
  volcano2: { zone: 'volcano2', wpn: 'wpn_2h_n01', wake: 14 },
  storm1:   { zone: 'storm1', wpn: 'wpn_st_n01', wake: 14 },
  rift2:    { zone: 'rift2', wpn: 'wpn_dg_n01', wake: 14 },
};
const VIEWS = {
  pc: { viewport: { width: 1280, height: 720 } },
  pc1080: { viewport: { width: 1920, height: 1080 } },
  phone: { ...devices['iPhone 13 landscape'] },
  galaxy: { ...devices['Galaxy S9+ landscape'] },
};
(async () => {
  const names = process.argv.slice(2).filter(a => !a.startsWith('-'));
  const list = names.length ? names : Object.keys(SCENES);
  const srv = await serve(), browser = await chromium.launch(process.env.JSFLAGS ? { args: ['--js-flags=' + process.env.JSFLAGS] } : {});
  const out = { view: VIEW, cpu: CPU, frames: FRAMES, scenes: {} };
  for (const name of list) {
    const sc = SCENES[name]; if (!sc) { console.error('없는 장면:', name); continue; }
    const ctx = await browser.newContext({ ...VIEWS[VIEW] });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(INIT);
    if (process.env.DOF) await page.addInitScript(n => { try { const d = JSON.parse(localStorage.getItem('dc_disp') || '{}'); d.dof = n; localStorage.setItem('dc_disp', JSON.stringify(d)); } catch (e) {} }, +process.env.DOF);   // 아웃포커싱 세기 (헤드리스는 기본 끔)
    await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING, null, { polling: 100 });
    const cdp = await ctx.newCDPSession(page);
    const setup = await page.evaluate(([sc, name]) => {
      __seed(12345);
      TRAINING.n = 0; TRAINING.god = false; G.enemies = [];
      if (sc.wpn && BASES[sc.wpn]) { const it = makeItem(sc.wpn, 4, C.level); C.equip.main = it; if (BASES[sc.wpn].hands === 2) C.equip.off = null; }
      // 무기 스킬을 다 배움(랭크 5), 패시브 빼고 차례로 씀
      const k = weaponKind(), st = skillState();
      const sks = SKILL_LIST.filter(s => s.w === k && !s.passive);
      for (const s of sks) st.ranks[s.id] = 5;
      ST = computeStats();
      if (sc.zone === 'town') { C.zone = -1; window.MAP = generateTown(); G.stock = makeStock(); }
      else { const z = ZONES.findIndex(Z => Z.id === sc.zone); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7); }
      bake(); try { buildMinimap(); } catch (e) {}
      respawn(true);
      G.curse = null; G.merch = null; G.gob = null;
      const p = G.player; let at;
      if (sc.boss) {
        const b = G.enemies.find(e => e.type === 'boss');
        if (b) { G.enemies = G.enemies.filter(e => e === b); at = [b.x - 4, b.y]; b.awake = true; if (G.door) G.door = null; }
      }
      if (!at && !MAP.town) {   // 몹이 가장 많은 자리
        let best = null, bn = -1;
        for (const c of MAP.clearings) { const n = G.enemies.filter(e => Math.hypot(e.x - c.x, e.y - c.y) < 9).length; if (n > bn) { bn = n; best = c; } }
        at = [best.x, best.y];
      }
      if (MAP.town) at = [MAP.plaza.x, MAP.plaza.y];
      for (let k = 0; k < 60 && !canStand(at[0], at[1], .5); k++) { at[0] += Math.cos(k) * .3 * k; at[1] += Math.sin(k) * .3 * k; }
      p.x = at[0]; p.y = at[1]; G.cam = null;
      if (!sc.boss && sc.wake) {
        const near = G.enemies.filter(e => e.type !== 'boss').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, sc.wake);
        const keep = new Set(near); G.enemies = G.enemies.filter(e => keep.has(e) || Math.hypot(e.x - p.x, e.y - p.y) > 30);
        near.forEach((e, i) => { const a = i / near.length * 6.283; e.x = p.x + Math.cos(a) * (3 + (i % 3)); e.y = p.y + Math.sin(a) * (3 + (i % 3)); if (!canStand(e.x, e.y, .4)) { e.x = p.x + Math.cos(a); e.y = p.y + Math.sin(a); } e.hx = e.x; e.hy = e.y; e.awake = true; e.maxHp *= 40; e.hp = e.maxHp; });
      }
      // 주인공 조종: 가까운 적에게 다가가 평타, 1.5초마다 스킬 하나씩. 체력·마나는 가득. 마을이면 광장을 빙 돎
      let f = 0, si = 0;
      window.__drive = () => {
        f++;
        const p = G.player; if (!p) return;
        p.hp = ST.maxHp; p.mp = ST.maxMp; G.over = false;
        G.keys.clear(); G.mouse = null;
        const press = (wx, wy) => { const sx = wx - wy, sy = wx + wy; if (sx > .35) G.keys.add('d'); if (sx < -.35) G.keys.add('a'); if (sy > .35) G.keys.add('s'); if (sy < -.35) G.keys.add('w'); };
        if (sc.walk) { const a = f / 240 * 6.283; press(Math.cos(a), Math.sin(a)); return; }
        let tg = null, td = 1e9;
        for (const e of G.enemies) { if (!alive(e) || e.dummy) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < td) { td = d; tg = e; } }
        if (!tg) { const a = f / 240 * 6.283; press(Math.cos(a), Math.sin(a)); return; }
        const ax = tg.x - p.x, ay = tg.y - p.y;
        if (td > 2.4) press(ax / td, ay / td);
        if (p.atk <= 0 && !p.mv && !p.leap) p.yaw = Math.atan2(ay, ax);
        if (f % 90 === 45 && sks.length) { p.yaw = Math.atan2(ay, ax); try { castSkill(sks[si++ % sks.length].id); } catch (e) { console.warn(e); } }
        else if (td < 3.5 && !(p.atk > 0) && !p.chan && !p.mv) { try { attack(); } catch (e) {} }
      };
      // update·draw를 따로 재기
      window.__T = { u: 0, d: 0 };
      const U = window.update, D = window.draw;
      window.update = dt => { const t = __real(); U(dt); __T.u += __real() - t; };
      window.draw = () => { const t = __real(); D(); __T.d += __real() - t; };
      return { VW, VH, W, H, enemies: G.enemies.length, awake: G.enemies.filter(e => e.awake).length, skills: sks.length, kind: k };
    }, [sc, name]);
    if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    // 프레임 사이 레이아웃: 진짜 브라우저는 rAF 사이에 화면을 그리며 레이아웃을 끝내 둠 → 재기 전에 한 번(시간 밖에서) 해 둠
    // 화면 지문: 잰 프레임마다 화면 픽셀 전부를 FNV 해시로 이어 붙임(시간 재기 밖에서) — 한 프레임만 달라도 바뀜
    const run = (n, fold) => page.evaluate(([n, fold]) => { const ts = []; for (let i = 0; i < n; i++) { __drive(); void document.documentElement.offsetWidth; const t = __real(); __tick(1000 / 60); ts.push(__real() - t);
      if (fold) { let h = window.__fh; const sp = screenPix; for (let j = 0; j < sp.length; j++) { h ^= sp[j]; h = Math.imul(h, 16777619); } window.__fh = h; } } return ts; }, [n, fold]);
    await run(WARM, false);
    if (process.env.MUT === '1') {   // 프레임마다 DOM 바뀜 세기(어느 요소의 무엇이)
      const m = await page.evaluate(() => { const cnt = new Map(); const eat = list => { for (const r of list) { const el = r.target.nodeType === 1 ? r.target : r.target.parentElement; const k = `${r.type}:${r.attributeName || ''} ${el ? (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '')) : '?'}`; cnt.set(k, (cnt.get(k) || 0) + 1); } }, ob = new MutationObserver(eat);
        ob.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
        for (let i = 0; i < 60; i++) { __drive(); __tick(1000 / 60); }
        eat(ob.takeRecords()); ob.disconnect(); return [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30); });
      for (const [k, n] of m) console.log(`   ${(n / 60).toFixed(2).padStart(6)}/프레임  ${k}`);
    }
    await page.evaluate(() => { __T.u = 0; __T.d = 0; window.__fh = 2166136261; });
    if (process.env.PROF === '1') { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
    const ts = await run(FRAMES, true);
    let prof = null;
    if (process.env.PROF === '1') prof = (await cdp.send('Profiler.stop')).profile;
    const T = await page.evaluate(() => __T);
    const hash = await page.evaluate(() => (window.__fh >>> 0).toString(16));
    const s = [...ts].sort((a, b) => a - b), avg = ts.reduce((a, b) => a + b, 0) / ts.length;
    const r = { ...setup, avg: +avg.toFixed(2), p50: +s[s.length >> 1].toFixed(2), p95: +s[Math.floor(s.length * .95)].toFixed(2), max: +s[s.length - 1].toFixed(2), upd: +(T.u / FRAMES).toFixed(2), drw: +(T.d / FRAMES).toFixed(2), hash, errs: errs.slice(0, 3) };
    out.scenes[name] = r;
    console.log(`${name.padEnd(9)} ${String(r.VW + 'x' + r.VH).padEnd(8)} 몹 ${String(r.awake).padStart(2)}  평균 ${r.avg.toFixed(2).padStart(6)}ms  중간 ${r.p50.toFixed(2).padStart(6)}  95% ${r.p95.toFixed(2).padStart(6)}  최대 ${r.max.toFixed(1).padStart(6)}  update ${r.upd.toFixed(2).padStart(5)}  draw ${r.drw.toFixed(2).padStart(5)}  지문 ${hash}${errs.length ? '  오류 ' + errs.length + ': ' + errs[0] : ''}`);
    if (prof) {
      const byId = new Map(prof.nodes.map(n => [n.id, n])), self = new Map(), dt = prof.timeDeltas;
      const counts = new Map(); prof.samples.forEach((id, i) => counts.set(id, (counts.get(id) || 0) + (dt[i] || 0)));
      for (const [id, us] of counts) { const n = byId.get(id), cf = n.callFrame, key = `${cf.functionName || '(anon)'} ${path.basename(cf.url || '')}:${cf.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + us); }
      if (process.env.PARENT) {   // 이 함수를 부른 곳마다 자기 시간
        const parent = new Map(); for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n);
        const by = new Map();
        for (const [id, us] of counts) { const n = byId.get(id); if (n.callFrame.functionName !== process.env.PARENT) continue; let q = parent.get(id), chain = []; for (let d = 0; d < 3 && q; d++, q = parent.get(q.id)) chain.push(`${q.callFrame.functionName || '(anon)'}:${q.callFrame.lineNumber + 1}`); const k = chain.join(' < '); by.set(k, (by.get(k) || 0) + us); }
        [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, us]) => console.log(`   ${process.env.PARENT} ${(us / 1000 / FRAMES).toFixed(3)}ms ← ${k}`));
      }
      if (process.env.CHILD) {   // 이 함수가 부른 것마다 그 아래 전체 시간(안에서 부른 것까지)
        const incl = new Map(); const tot = id => { const n = byId.get(id); if (incl.has(id)) return incl.get(id); let v = counts.get(id) || 0; for (const c of n.children || []) v += tot(c); incl.set(id, v); return v; };
        const by = new Map(); let selfUs = 0;
        for (const n of prof.nodes) if (n.callFrame.functionName === process.env.CHILD) { selfUs += counts.get(n.id) || 0; for (const c of n.children || []) { const cf = byId.get(c).callFrame, k = `${cf.functionName || '(anon)'}:${cf.lineNumber + 1}`; by.set(k, (by.get(k) || 0) + tot(c)); } }
        console.log(`   ${process.env.CHILD} 자기 시간 ${(selfUs / 1000 / FRAMES).toFixed(3)}ms`);
        [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOPC || 40)).forEach(([k, us]) => console.log(`   ${(us / 1000 / FRAMES).toFixed(3).padStart(7)}ms  ${process.env.CHILD} → ${k}`));
      }
      if (process.env.LINES) {   // 이 함수 안 줄마다 표본 수(자기 시간이 어느 줄에서)
        const L = new Map(); let all = 0;
        for (const n of prof.nodes) if (n.callFrame.functionName === process.env.LINES) for (const t of n.positionTicks || []) { L.set(t.line, (L.get(t.line) || 0) + t.ticks); all += t.ticks; }
        [...L.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([ln, n]) => console.log(`   ${process.env.LINES}:${ln}  ${(n / all * 100).toFixed(1)}%`));
      }
      const tot = [...self.values()].reduce((a, b) => a + b, 0);
      [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 40)).forEach(([k, us]) => console.log(`   ${(us / 1000 / FRAMES).toFixed(3).padStart(7)}ms/프레임 ${(us / tot * 100).toFixed(1).padStart(5)}%  ${k}`));
    }
    await ctx.close();
  }
  if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
