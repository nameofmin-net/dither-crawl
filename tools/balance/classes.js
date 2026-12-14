'use strict';
// 밸런스 시험 8: 만렙 악몽 기준 직업 밸런스 (12/13) — 직업(무기) × 장비 단계 × 씨앗으로 눅타르 허수아비(패턴 끔, 무적)를 때려
//  평타만(basic) / 딜 스킬 빌드(dps: 그 무기 '딜' 스킬 다섯을 20점, 한손검+방패면 방패 '딜' 스킬도 20점, 쿨·마나 지킴, 대기 긴 것부터) 실제 초당 피해,
//  능력치 창 초당 피해·전투력·최대 체력·방어도, 중간보스 한 방(hitDamage(60) × 1 × K_BOSS 1.55, 보스 피해 배율, 원소 무작위 40번 평균)이 최대 체력의 %.
//  장비 단계: 표준(무기 에픽 +15 · 나머지 유니크, ilvl 61) · 좋음(무기 레전더리 +20 · 나머지 에픽, 63) · 최고(다 레전더리, 무기 +30 · 나머지 +15, 63) · 최고+악몽고유(무기만 uq_nm_* 70 +30)
//  Lv60 · 숙련 20 · 정수 200 · 주 능력치 295 · 방어구는 무기 주 능력치 계열. tools/nmshot/dps.js와 달리 castSkill 쿨(G.cds)을 지켜요(dps.js는 0.75초마다 모든 스킬)
//  node tools/balance/classes.js wpn_1h_n10 wpn_2h_n10 wpn_mc_n10 wpn_sp_n10 wpn_dg_n10 wpn_bw_n10 wpn_st_n10 wpn_fs_n09
//    DRAW=1(그림까지, 기본 끔: 끄면 빠르지만 활은 수 % 달라질 수 있음) · SECS=20(이번엔 24) · SEEDS=2 · TIERS=0,1,2,3 · BUILDS=basic,dps · MOD='del:proj;add:proj=1'(무기 옵션 빼기·더하기)
//    · JSON=폴더(무기마다 out-{id}.json) · ROOT=예전 판 폴더. 무기 하나에 약 10분(DRAW=1, 4단계 × 씨앗 2 × 빌드 2) — 셋쯤 나눠 동시에 돌리면 좋아요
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
async function open(browser, srv) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(CLOCK);
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.Nightmare);
  return page;
}
(async () => {
  const SECS = +(process.env.SECS || 20), SEEDS = +(process.env.SEEDS || 2);
  const TIERS = (process.env.TIERS || '0,1,2,3').split(',').map(Number);
  const BUILDS = (process.env.BUILDS || 'basic,dps').split(',');
  const LIST = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  for (const wid of LIST) {
    const page = await open(browser, srv);
    const res = await page.evaluate(([wid, SECS, SEEDS, TIERS, BUILDS, DRAW, MOD]) => {
      window.__noInt = true; TRAINING.n = 0; TRAINING.god = true;
      if (!DRAW && window.Gacha) Gacha.cover = true;
      const LV = 60; C.level = LV;
      const T = [   // [이름, 무기 등급, 무기 강화, 나머지 등급, 나머지 강화, ilvl, 고유무기]
        ['표준', 3, 15, 2, 0, 61, 0], ['좋음', 4, 20, 3, 0, 63, 0], ['최고', 4, 30, 4, 15, 63, 0], ['최고+악몽고유', 4, 30, 4, 15, 63, 1]];
      const b = BASES[wid], kind = b.kind;
      const UQ = { slash: 'uq_nm_1h', cleave: 'uq_nm_2h', smash: 'uq_nm_mc', thrust: 'uq_nm_sp', stab: 'uq_nm_dg', shoot: 'uq_nm_bw', staff: 'uq_nm_st', fist: 'uq_nm_fs' };
      const stn = b.stat || '힘', fam = stn.includes('의지') ? 'wil' : stn === '민첩' ? 'dex' : 'str';
      const bases = dropBases(7);
      const famBases = slot => { const all = Object.keys(BASES).filter(id => BASES[id].slot === slot && !BASES[id].kind && !BASES[id].fixed); const top = all.filter(id => (BASES[id].region || 0) === 7 || (BASES[id].region || 0) === 6); const f = top.filter(id => BASES[id].fam === fam); return f.length ? f : top.length ? top : all; };
      const z = ZONES.findIndex(Z => Z.nm && Z.id === 'nightmare'); C.zone = z; window.MAP = generateZone(z, 7); bake(); G.nmGo = true; if (!Nightmare.run()) Nightmare._t.newRun(null, true);
      // 딜 빌드: 무기 종류의 '딜' 스킬(티어 3·6·10·15P·20) 20점, 한손검이면 방패 '딜' 스킬도 방패 숙련 20점
      const dealSet = w => SKILL_LIST.filter(s => s.w === w && s.role === '딜');
      const spread = (list, pts) => { const r = {}; let left = pts; const order = list.slice().sort((a, c) => (c.tier - a.tier)); for (const s of order) r[s.id] = 1, left--; let i = 0; while (left > 0) { const s = order[i % order.length]; if (r[s.id] < 5) { r[s.id]++; left--; } i++; } return r; };
      const sd0 = Math.random;
      const out = [];
      let lastHit = null;
      for (const ti of TIERS) for (let sd = 0; sd < SEEDS; sd++) {
        const [tn, wr, we, orr, oe, IL, uq] = T[ti];
        let s = 1000 + sd * 7919 + ti * 131; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        C.level = LV; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 }; C.stats[fam === 'wil' ? 'wil' : stn.includes('민첩') ? 'dex' : 'str'] = (LV - 1) * 5;
        C.equip = {};
        const wpn = uq ? makeItem(UQ[kind], 5, 70) : makeItem(wid, wr, IL); wpn.enh = we; C.equip.main = wpn;
        if (b.hands !== 2) {
          if (b.offOk) { const o2 = makeItem(wid, wr, IL); o2.enh = we; C.equip.off = o2; }
          else { const sh = famBases('off'); if (sh.length) { const it = makeItem(sh[sd % sh.length], orr, IL); it.enh = oe; C.equip.off = it; } }
        }
        for (const sl of ['head', 'chest', 'hands', 'feet', 'cloak', 'neck', 'relic', 'ring1', 'ring2']) {
          const pool = famBases(sl === 'ring2' ? 'ring1' : sl); if (!pool.length) continue;
          const it = makeItem(pool[(sd * 3 + sl.length) % pool.length], orr, IL); it.enh = oe; C.equip[sl] = it;
        }
        C.mastery = {}; C.mastery[kind] = { xp: 1e9, lv: 20 }; C.mastery.shield = { xp: 1e9, lv: 20 };
        C.para = { lv: 200, xp: 0, pts: { might: 50, grit: 50, craft: 50, luck: 50 } };
        Math.random = sd0;
        if (MOD) for (const m of MOD.split(';')) { const [op, kv] = m.split(':'), [k, v] = kv.split('='); const ops = C.equip.main.opts; if (op === 'del') C.equip.main.opts = ops.filter(o => o.id !== k); else if (op === 'add') ops.push({ id: k, v: +v }); }
        for (const build of BUILDS) {
          C.skills = { picks: {}, ranks: {} }; const st = skillState();
          let prio = [];
          if (build === 'dps') {
            const sets = [kind]; if (C.equip.off && !BASES[C.equip.off.base].kind) sets.push('shield');
            for (const w of sets) {
              const L = dealSet(w), R = spread(L, 20); Object.assign(st.ranks, R);
              st.picks[w] = {}; for (const sk of L) if (!st.picks[w][sk.tier]) st.picks[w][sk.tier] = sk.id;
              prio.push(...L.filter(sk => !sk.passive));
            }
            prio.sort((a, c) => (c.cd || 0) - (a.cd || 0)); prio = prio.map(sk => sk.id);
          }
          ST = computeStats();
          respawn(true, Nightmare.entry()); G.cds = {};
          const e = G.enemies.find(q => q.nm), A = MAP.nm;
          e.awake = true; e.state = 'idle'; e.wokeAt = -9; const F = Nightmare._t.fight(e); F.cd = 1e9; F.gate = 9;
          G.player.x = A.x - 5; G.player.y = A.y + .5;
          for (let k = 0; k < 10; k++) __tick(1000 / 60); if (G.bossIntro) bossIntroEnd();
          e.hp = e.maxHp; F.cd = 1e9; F.gate = 9; G.cds = {};
          const p0 = G.player; p0.mp = ST.maxMp;
          const reach = (b.range || 1) + .6, want = kind === 'shoot' || kind === 'staff' ? Math.min(7, e.r + reach - .5) : e.r + reach - .3;
          let f = 0, casts = 0, castN = {};
          for (let t = 0; t < SECS; t += 1 / 60) {
            f++;
            const p = G.player; p.hp = ST.maxHp; G.over = false; G.keys.clear(); G.mouse = null;
            const ax = e.x - p.x, ay = e.y - p.y, td = Math.hypot(ax, ay);
            const press = (wx, wy) => { const sx = wx - wy, sy = wx + wy; if (sx > .35) G.keys.add('d'); if (sx < -.35) G.keys.add('a'); if (sy > .35) G.keys.add('s'); if (sy < -.35) G.keys.add('w'); };
            if (td > want) press(ax / td, ay / td);
            if (p.atk <= 0 && !p.mv && !p.leap) p.yaw = Math.atan2(ay, ax);
            let did = false;
            if (prio.length && f % 3 === 0 && !p.chan && !(p.lockT > 0) && !p.leap && !p.swingSk && td < want + 3) {
              for (const id of prio) {
                if ((G.cds[id] || 0) > 0 || (p.mp ?? 0) < manaCost(id)) continue;
                p.yaw = Math.atan2(ay, ax);
                let okc = false; try { okc = castSkill(id) !== false; } catch (err) {}
                if (okc && (G.cds[id] || 0) > 0) { casts++; castN[id] = (castN[id] || 0) + 1; did = true; break; }
              }
            }
            if (!did && td < want + .6 && !(p.atk > 0) && !p.chan && !p.mv) { try { attack(); } catch (err) {} }
            F.cd = 1e9; e.state = 'idle';
            __tick(1000 / 60);
          }
          const dmg = e.maxHp - e.hp;
          // 중간보스 한 방(mul 1, 보스 강타) 크기: 30번 맞아 평균 (원소 무작위, 막기 포함)
          let hitSum = 0, N = 40; const p = G.player; TRAINING.god = false;
          for (let k = 0; k < N; k++) { p.hp = ST.maxHp; p.iframe = 0; p.drT = 0; p.guardT = 0; p.barrier = 0; p.veilT = 0; G.over = false; G.atkE = null; hurtPlayer(hitDamage(60) * 1 * 1.55, p.x + 1, p.y, 60, true, 'boss'); hitSum += (ST.maxHp - p.hp) / ST.maxHp; p.scorch = 0; }
          TRAINING.god = true; p.hp = ST.maxHp; G.over = false;
          const P = combatPower();
          out.push({ need1: Nightmare.need ? Nightmare.need(1) : null, need2: Nightmare.need ? Nightmare.need(2) : null, tier: tn, sd, build, dps: Math.round(dmg / SECS), sheet: Math.round(ST.dps), atk: ST.atk, crit: ST.crit, aspd: ST.aspd, hp: ST.maxHp, armor: ST.armor, res: [ST.resFire, ST.resCold, ST.resLight], cdr: ST.cdr, mp: ST.maxMp, cp: P.cp, cpAtk: Math.round(P.atk), cpEhp: Math.round(P.ehp), mid: +(hitSum / N * 100).toFixed(1), casts, castN, wname: itemName ? itemName(C.equip.main) : wid, maxHp: e.maxHp });
        }
      }
      return { kind, stat: stn, fam, out };
    }, [wid, SECS, SEEDS, TIERS, BUILDS, process.env.DRAW === '1', process.env.MOD || '']);
    if (process.env.JSON) { fs.mkdirSync(process.env.JSON, { recursive: true }); fs.writeFileSync(path.join(process.env.JSON, `out-${wid}${process.env.TAG || ''}.json`), JSON.stringify(res)); }
    const agg = {};
    for (const r of res.out) { const k = r.tier + '|' + r.build; (agg[k] = agg[k] || []).push(r); }
    for (const k in agg) { const a = agg[k], av = f => Math.round(a.reduce((x, r) => x + r[f], 0) / a.length); console.log(wid, res.kind, k, 'dps', av('dps'), 'sheet', av('sheet'), 'cp', av('cp'), 'hp', av('hp'), 'armor', av('armor'), 'mid%', (a.reduce((x, r) => x + r.mid, 0) / a.length).toFixed(1), 'casts', av('casts')); }
    await page.context().close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
