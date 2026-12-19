// 전설 별 싸움 시험(헤드리스 훈련장, 12/19): node tools/legend/fight.js [noDice|all] [초] — 무기 여덟 가지로 모든 별(noDice는 주사위 빼고)을 켜고 숲 몹 14마리(체력 ×25)와 싸움: 갈고리가 불린 수·본 버프·오류
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
const MODE = process.argv[2] || 'noDice', SECS = +(process.argv[3] || 7);
srv.listen(0, async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript(() => { const si = window.setInterval; window.setInterval = (f, ms, ...a) => (typeof f === 'function' && /dummies\(\)/.test(String(f))) ? 0 : si(f, ms, ...a); });
  const errs = []; page.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | '))); page.on('console', m => { if (m.type() === 'error' && /NaN/.test(m.text())) errs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`, { timeout: 120000 });
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && !G.changing, null, { timeout: 60000 }); await page.waitForTimeout(800);
  await page.addStyleTag({ content: '#train{display:none!important}' });
  const kinds = ['shoot', 'staff', 'slash', 'cleave', 'fist', 'smash', 'stab', 'thrust'];
  for (const kind of kinds) {
    const info = await page.evaluate(([kind, MODE]) => {
      const wid = Object.keys(BASES).filter(k => BASES[k].kind === kind && BASES[k].region !== 99 && !BASES[k].uq).pop();
      C.level = 60; C.equip.main = makeItem(wid, 3, 60);
      if (BASES[wid].hands === 2) C.equip.off = null;
      else if (kind === 'slash') { const sid = Object.keys(BASES).find(k => BASES[k].kind === 'shield' || (BASES[k].slot === 'off' && !BASES[k].kind)); if (sid) C.equip.off = makeItem(sid, 3, 60); }
      C.para = { lv: 100, xp: 0, v: 2, seen: 1, pts: {}, nodes: Legend.NODES.map(n => n.id).filter(id => id !== 'o' && (MODE === 'all' || id !== 'lu.hn.10')) };
      const st = skillState(); const sks = SKILL_LIST.filter(s => s.w === kind && !s.passive); for (const s of sks) st.ranks[s.id] = 5;
      ST = computeStats();
      const z = ZONES.findIndex(Z => Z.id === 'forest2'); C.zone = z; C.ways = [0, z]; window.MAP = generateZone(z, 7); bake(); respawn(true);
      G.curse = null; G.merch = null; G.gob = null;
      const p = G.player; let best = null, bn = -1;
      for (const c of MAP.clearings) { const n = G.enemies.filter(e => Math.hypot(e.x - c.x, e.y - c.y) < 9).length; if (n > bn) { bn = n; best = c; } }
      p.x = best.x; p.y = best.y; G.cam = null;
      const near = G.enemies.filter(e => e.type !== 'boss').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 14);
      const keep = new Set(near); G.enemies = G.enemies.filter(e => keep.has(e));
      near.forEach((e, i) => { const a = i / near.length * 6.283; e.x = p.x + Math.cos(a) * (2.5 + (i % 3)); e.y = p.y + Math.sin(a) * (2.5 + (i % 3)); if (!canStand(e.x, e.y, .4)) { e.x = p.x + Math.cos(a); e.y = p.y + Math.sin(a); } e.hx = e.x; e.hy = e.y; e.awake = true; e.maxHp *= 25; e.hp = e.maxHp; });
      TRAINING.n = 0; TRAINING.god = false;
      if (near[0]) { near[0].type = near[0].type; }
      window.__st = { kills: 0, f: 0, hit: 0 };
      const K0 = G.kills; let f = 0, si = 0;
      const fx = {}; const wrap = n => { const o = Legend[n]; Legend[n] = function () { fx[n] = (fx[n] || 0) + 1; return o.apply(this, arguments); }; };
      ['onHit', 'onKill', 'onBlock', 'afterHurt', 'onRoll', 'onPotion', 'onCast', 'pierced', 'arrowEnd', 'chargeHit'].forEach(wrap);
      const seen = {};
      clearInterval(window.__drv);
      window.__drv = setInterval(() => {
        f++; const p = G.player; if (!p || G.over) return;
        if (!(p.hp >= 0 || p.hp < 0) && !window.__nan) { window.__nan = 1; console.error('HP NaN at f' + f + ' barrier ' + p.barrier + ' ' + JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k, v]) => typeof v === 'number' && !isFinite(v))))); }
        if (p.hp < ST.maxHp * .22) p.hp = ST.maxHp * .5;
        p.mp = Math.max(p.mp ?? 0, ST.maxMp * (f % 200 < 100 ? .95 : .3));
        for (const k of ['lgWarT', 'lgScentT', 'lgWindT', 'lgGaleT', 'lgHoldT', 'lgThrillT', 'lgFreeT']) if (p[k] > 0) seen[k] = 1;
        if (p.barrier > 0) seen.barrier = 1; if (G.arrows.some(a => a.rico)) seen.rico = 1; if (G.fields && G.fields.length) seen.fields = 1;
        G.keys.clear(); G.mouse = null;
        let tg = null, td = 1e9; for (const e of G.enemies) { if (!alive(e)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < td) { td = d; tg = e; } }
        if (!tg) { // 새 몹
          for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283; spawnEnemy(near[0].type, p.x + Math.cos(a) * 3, p.y + Math.sin(a) * 3, near[0].lvl || 10); const e = G.enemies[G.enemies.length - 1]; e.awake = true; e.maxHp *= 25; e.hp = e.maxHp; }
          return;
        }
        const ax = tg.x - p.x, ay = tg.y - p.y;
        const press = (wx, wy) => { const sx = wx - wy, sy = wx + wy; if (sx > .35) G.keys.add('d'); if (sx < -.35) G.keys.add('a'); if (sy > .35) G.keys.add('s'); if (sy < -.35) G.keys.add('w'); };
        if (td > (kind === 'shoot' || kind === 'staff' ? 6 : 2.2)) press(ax / td, ay / td);
        if (p.atk <= 0 && !p.mv && !p.leap) p.yaw = Math.atan2(ay, ax);
        if (f % 70 === 35 && sks.length) { p.yaw = Math.atan2(ay, ax); G.cds[sks[si % sks.length].id] = 0; try { castSkill(sks[si++ % sks.length].id); } catch (e) { console.warn(e); } }
        else if (f % 97 === 50) roll();
        else if (f % 151 === 75) { p.hp = Math.min(p.hp, ST.maxHp * .6); C.potions = 3; drinkPotion(); }
        else if (td < 7 && !(p.atk > 0) && !p.chan && !p.mv) { try { attack(); } catch (e) {} }
      }, 16);
      window.__res = () => ({ kills: G.kills - K0, fx, seen, hp: Math.round(p.hp), max: ST.maxHp, block: ST.block, crit: ST.crit, mpcost: sks[0] ? manaCost(sks[0].id) : 0 });
      return { wid, sks: sks.length, en: G.enemies.length };
    }, [kind, MODE]);
    await page.waitForTimeout(SECS * 1000);
    const r = await page.evaluate(() => __res());
    console.log(kind, info.wid, JSON.stringify(r));
  }
  await page.evaluate(() => clearInterval(window.__drv));
  console.log('errors', errs.length, errs.slice(0, 6));
  await b.close(); srv.close(); });
