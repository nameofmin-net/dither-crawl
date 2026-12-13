#!/usr/bin/env node
// 악몽 보스 체력 맞추기 (헤드리스): 만렙·레전더리 장비·숙련 20·정수 200으로 직업마다 보스를 40초 때려 초당 피해(패턴 없이)를 재요
//   node tools/nmshot/dps.js [무기 id…]   (기본: 직업 8개의 별빛 무기) · SECS=40 · RAR=4 등급(2 레어·3 에픽·4 레전더리) · IL=61 장비 레벨 · LV=60 · MAS=20 숙련 · PARA=200 정수 · BEST=1 이면 tools/balance/cp.js '최고'처럼 능력치·강화까지
//   찍는 것: 실제 초당 피해(패턴 없이)·능력치 창 초당 피해·최대 체력·방어도·전투력(combatPower)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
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
(async () => {
  const SECS = +(process.env.SECS || 40);
  const LIST = process.argv.slice(2).length ? process.argv.slice(2) : ['wpn_1h_n10', 'wpn_2h_n10', 'wpn_mc_n10', 'wpn_sp_n10', 'wpn_dg_n10', 'wpn_bw_n10', 'wpn_st_n10', 'wpn_fs_n09'];
  const srv = await serve(), browser = await chromium.launch();
  const out = {};
  for (const wid of LIST) {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    page.on('pageerror', e => console.error('page error:', e.message));
    await page.addInitScript(CLOCK);
    await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Nightmare);
    const r = await page.evaluate(([wid, SECS, RAR, IL, LV, MAS, PARA, BEST]) => {
      window.__noInt = true; TRAINING.n = 0; TRAINING.god = true;
      C.level = LV; const L = IL;
      // 장비: 레전더리(Lv 61) 한 벌 — 무기·부위마다 별빛 지역(7) 바탕
      const bases = dropBases(7), pick = slot => bases.filter(id => BASES[id].slot === slot && !BASES[id].kind)[0];
      C.equip = {}; C.equip.main = makeItem(wid, RAR, L);
      const b = BASES[wid];
      if (b.hands !== 2) C.equip.off = b.offOk ? makeItem(wid, RAR, L) : (pick('off') ? makeItem(pick('off'), RAR, L) : null);
      for (const s of ['head', 'chest', 'hands', 'feet', 'cloak', 'neck', 'relic']) { const id = pick(s); if (id) C.equip[s] = makeItem(id, RAR, L); }
      { const id = pick('ring'); if (id) { C.equip.ring1 = makeItem(id, RAR, L); C.equip.ring2 = makeItem(id, RAR, L); } }
      if (BEST) {   // tools/balance/cp.js '최고': 주 능력치에 (레벨−1)×5, 무기 +레벨/2·방어구 +레벨/4
        const stn = b.stat || '힘'; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 }; C.stats[stn.includes('민첩') ? 'dex' : stn.includes('의지') ? 'wil' : 'str'] = (LV - 1) * 5;
        for (const k in C.equip) { const it = C.equip[k]; if (it) it.enh = Math.floor(LV / (k === 'main' || (k === 'off' && BASES[it.base].kind) ? 2 : 4)); }
      }
      C.mastery = C.mastery || {}; C.mastery[b.kind] = { xp: 1e9, lv: MAS }; C.mastery.shield = { xp: 1e9, lv: MAS };
      C.para = { lv: PARA, xp: 0, pts: { might: PARA / 4, grit: PARA / 4, craft: PARA / 4, luck: PARA / 4 } };
      const st = skillState(), sks = SKILL_LIST.filter(s => s.w === b.kind && !s.passive);
      for (const s of SKILL_LIST.filter(s => s.w === b.kind)) st.ranks[s.id] = 5;
      ST = computeStats();
      const z = ZONES.findIndex(Z => Z.nm); C.zone = z; window.MAP = generateZone(z, 7); bake(); G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true); respawn(true, Nightmare.entry());
      const e = G.enemies.find(q => q.nm), A = MAP.nm;
      e.awake = true; e.state = 'idle'; e.wokeAt = -9; const F = Nightmare._t.fight(e); F.cd = 1e9; F.gate = 9;
      G.player.x = A.x - 5; G.player.y = A.y + .5;
      for (let k = 0; k < 10; k++) __tick(1000 / 60); if (G.bossIntro) bossIntroEnd();
      e.hp = e.maxHp; F.cd = 1e9; F.gate = 9;
      const reach = (b.range || 1) + .6, want = b.kind === 'shoot' || b.kind === 'staff' ? Math.min(7, e.r + reach - .5) : e.r + reach - .3;
      let f = 0, si = 0;
      for (let t = 0; t < SECS; t += 1 / 60) {
        f++;
        const p = G.player; p.hp = ST.maxHp; p.mp = ST.maxMp; G.over = false; G.keys.clear(); G.mouse = null;
        const ax = e.x - p.x, ay = e.y - p.y, td = Math.hypot(ax, ay);
        const press = (wx, wy) => { const sx = wx - wy, sy = wx + wy; if (sx > .35) G.keys.add('d'); if (sx < -.35) G.keys.add('a'); if (sy > .35) G.keys.add('s'); if (sy < -.35) G.keys.add('w'); };
        if (td > want) press(ax / td, ay / td);
        if (p.atk <= 0 && !p.mv && !p.leap) p.yaw = Math.atan2(ay, ax);
        if (f % 45 === 20 && sks.length) { p.yaw = Math.atan2(ay, ax); try { castSkill(sks[si++ % sks.length].id); } catch (err) {} }
        else if (td < want + .6 && !(p.atk > 0) && !p.chan && !p.mv) { try { attack(); } catch (err) {} }
        F.cd = 1e9; e.state = 'idle';
        __tick(1000 / 60);
      }
      return { kind: b.kind, dmg: e.maxHp - e.hp, maxHp: e.maxHp, dps: (e.maxHp - e.hp) / SECS, atk: ST.atk, crit: ST.crit, aspd: ST.aspd, skills: sks.length, sheet: Math.round(ST.dps), hp: ST.maxHp, armor: ST.armor, cp: window.combatPower ? combatPower().cp : null, cpAtk: window.cpAtk ? Math.round(cpAtk()) : null, cpEhp: window.cpEhp ? Math.round(cpEhp()) : null };
    }, [wid, SECS, +(process.env.RAR || 4), +(process.env.IL || 61), +(process.env.LV || 60), +(process.env.MAS ?? 20), +(process.env.PARA ?? 200), process.env.BEST === '1']);
    out[wid] = r;
    console.log(wid, r.kind, 'DPS', Math.round(r.dps), 'maxHp', r.maxHp, '→ 혼자', (r.maxHp / r.dps / 60).toFixed(1), '분(쉼 없이)', JSON.stringify({ sheet: r.sheet, hp: r.hp, armor: r.armor, cp: r.cp, cpAtk: r.cpAtk, cpEhp: r.cpEhp, ratio: +(r.dps / r.sheet).toFixed(2), aRatio: +(r.dps / r.cpAtk).toFixed(2) }));
    await page.context().close();
  }
  const ds = Object.values(out).map(r => r.dps).sort((a, b) => a - b), med = ds[ds.length >> 1];
  console.log('중간 DPS', Math.round(med), '평균', Math.round(ds.reduce((a, b) => a + b, 0) / ds.length));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
