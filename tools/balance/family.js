// 밸런스 시험 6: 직업 계열 장비 전후 비교 (12/12) — 보스방 싸움(tank.js와 같은 표준 캐릭터·움직임, 안 피함)에서 맞은 한 방들을 적어 두고(record),
// 그 한 방들을 직업마다 제 계열 장비(같은 아이템 id, 레어, 같은 씨앗 옵션)를 입은 캐릭터로 다시 맞아 봐요(replay). ROOT를 예전 판(git worktree)으로 주면 같은 한 방·같은 장비로 예전 숫자.
//   직업: 전사(양손검)·수도사(둔기·도끼)·도적(짧은검)·사냥꾼(활)·마법사(지팡이). 무기는 에픽 +레벨/4, 능력치는 주 능력치만, 방어구·장신구는 그 직업 바탕 중 닿는 가장 뒤 지역
//   한 줄에: 최대 체력·방어 감소율·보스 한 방 평균(최대 체력의 %)·맞서서 버티면 몇 초(ttd)·평타 초당 기대 피해(dps)·주 능력치 합
// `node tools/balance/family.js record log.json [구역,번호]` (약 10분) → `ROOT=폴더 node tools/balance/family.js replay log.json out.json` (약 1분, 씨앗 SEEDS=6개 평균)
// → `node tools/balance/family.js compare old.json new.json`
const fs = require('fs'), path = require('path'), http = require('http');
const [mode, a1, a2] = process.argv.slice(2);
if (mode === 'compare') {
  const A = JSON.parse(fs.readFileSync(a1)), B = JSON.parse(fs.readFileSync(a2));
  const pct = (x, y) => (y / x - 1) * 100;
  const sign = v => (v >= 0 ? '+' : '') + v.toFixed(0) + '%';
  for (const k of Object.keys(B)) {
    const o = A[k], n = B[k]; if (!o) continue;
    console.log(`${k.padEnd(22)} 체력 ${String(o.hp).padStart(5)}→${String(n.hp).padStart(5)} ${sign(pct(o.hp, n.hp)).padStart(5)} | 방어감소 ${o.dr}→${n.dr}% | 한 방 ${o.avg}→${n.avg}% | 버팀 ${o.ttd}→${n.ttd}s ${sign(pct(o.ttd, n.ttd)).padStart(5)} | dps ${sign(pct(o.dps, n.dps)).padStart(5)} | 주능력 ${o.stat}→${n.stat}`);
  }
  process.exit(0);
}
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../..')), PORT = 8700 + Math.floor(Math.random() * 90);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.gif': 'image/gif', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(PORT);
const { chromium } = require('playwright');
const CLASSES = [['전사', 'warrior', 'cleave'], ['수도사', 'monk', 'smash'], ['도적', 'rogue', 'stab'], ['사냥꾼', 'hunter', 'shoot'], ['마법사', 'mage', 'staff']];
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await pg.goto(`http://localhost:${PORT}/train.html`, { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  // 둘이 같이 쓰는 것: 구역을 만들고 보스를 찾음, 표준 캐릭터 숙련도
  await pg.evaluate(() => {
    window.__fam = {
      open(z, seed) {
        G.changing = true; noSave = true;
        C.zone = z; C.seeds[z] = seed; C.clears = 0; C.bossGone = []; C.opened = []; C.found = []; C.bossSeen = { ordun: 1, brood: 1, queen: 1, gobking: 1, redback: 1, sandwhale: 1, corsair: 1, lord: 1, frost: 1, ogrechief: 1, ashlord: 1, stormward: 1, rift: 1, dragon: 1, rift_true: 1 };
        window.MAP = generateZone(z, seed); bake(); respawn(true);
        return G.enemies.find(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId));
      },
      mastery(PL) {
        const oldNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
        const cumOld = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += oldNeed(l); return s + (L - f) * oldNeed(f); };
        let tot = 0; for (let l = 1; l < PL; l++) tot += xpNeed(l); let M = 1; while (M < 20 && tot >= cumOld(1.6 * (M + 1))) M++;
        return M;
      },
    };
  });
  if (mode === 'record') {
    const only = a2 ? a2.split(',').map(Number) : null, seed = 7, up = .5;
    const zs = await pg.evaluate(() => ZONES.map((Z, i) => Z.boss || Z.ruins ? i : -1).filter(i => i >= 0));
    const styles = await pg.evaluate(cls => Object.fromEntries(cls.map(([, s]) => [s, Object.keys(BASES).filter(id => BASES[id].style === s)])), CLASSES);
    const out = { styles, fights: [] };
    for (const z of zs) {
      if (only && !only.includes(z)) continue;
      const r = await pg.evaluate(([z, up, seed]) => {
        const boss = __fam.open(z, seed); if (!boss) return { z, err: 'no boss' };
        const PL = boss.lvl - 1, M = __fam.mastery(PL);
        const wbases = Object.keys(BASES).filter(id => BASES[id].kind === 'cleave' && BASES[id].slot === 'main' && !BASES[id].fixed);
        const slotBases = s => Object.keys(BASES).filter(id => BASES[id].slot === (s === 'ring2' ? 'ring1' : s) && !BASES[id].fixed && !BASES[id].kind);
        C.level = PL; C.stats = { str: (PL - 1) * 5, dex: 0, vit: 0, wil: 0 };
        for (const s of SLOTS) C.equip[s.id] = null;
        const w = makeItem(wbases[3 % wbases.length], 3, PL); w.enh = Math.floor(PL / 4); C.equip.main = w;
        for (const s of SLOTS) { if (s.id === 'main' || s.id === 'off') continue; const pool = slotBases(s.id); if (pool.length) C.equip[s.id] = makeItem(pool[(s.id.length * 5) % pool.length], 2, PL); }
        C.mastery = { cleave: { xp: 0, lv: M } }; C.skills = { picks: {}, ranks: {} };
        ST = computeStats(); const p = G.player; p.hp = ST.maxHp;
        if (G.door) { G.door.state = 'open'; DOOR_SHUT = false; }
        const room = (MAP.bossGate && MAP.bossGate.room) || { x: boss.x, y: boss.y, r: 10 };
        for (let k = 0; k < 60; k++) { const a = Math.atan2(room.y - boss.y, room.x - boss.x) + k * .7, x = boss.x + Math.cos(a) * 4, y = boss.y + Math.sin(a) * 4; if (canStand(x, y, .5)) { p.x = x; p.y = y; break; } }
        boss.awake = true; G.bossCall = boss;
        const log = [], orig = window.hurtPlayer;
        const bid = e => typeof bossDmgId === 'function' ? bossDmgId(e) : e.trueForm ? 'rift_true' : e.bossId || e.kind || 'ordun';
        let cur = boss, lastId = bid(boss);
        window.hurtPlayer = function (raw, fx, fy, lvl, strong, src) {
          const A = G.atkE, h0 = p.hp; orig.apply(this, arguments);
          if (p.hp < h0) log.push({ raw, lvl, strong: !!strong, src, ab: !!(A && A.type === 'boss'), who: A && A.type === 'boss' ? bid(A) : A ? 'add' : src === 'boss' ? lastId : 'etc' });
        };
        const dt = 1 / 60; let t = 0, swingT = 0;
        while (t < 400) {
          if (G.bossIntro) bossIntroEnd();
          G.paused = false; G.over = false;
          update(dt); t += dt;
          if (p.hp < ST.maxHp) p.hp = ST.maxHp;
          const bs = G.enemies.filter(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId) && e.state !== 'dead');
          const live = bs.find(e => alive(e)) || null;
          if (live && live !== cur) { cur = live; lastId = bid(live); }
          if (!bs.length) break;
          if (live) {
            const d = Math.hypot(live.x - p.x, live.y - p.y);
            if (d > 3.2) { const a = Math.atan2(live.y - p.y, live.x - p.x), nx = p.x + Math.cos(a) * Math.min(d - 2.6, 8 * dt * 1.2), ny = p.y + Math.sin(a) * Math.min(d - 2.6, 8 * dt * 1.2); if (canStand(nx, ny, .4)) { p.x = nx; p.y = ny; } else if (d > 5) { for (let k = 0; k < 24; k++) { const b2 = a + Math.PI + k * .5, qx = live.x + Math.cos(b2) * 2.8, qy = live.y + Math.sin(b2) * 2.8; if (canStand(qx, qy, .4)) { p.x = qx; p.y = qy; break; } } } }
            p.yaw = Math.atan2(live.y - p.y, live.x - p.x);
            if ((swingT -= dt) <= 0 && d < 5.5 && (live.jz || 0) < 3) { swingT = ST.interval / up; dealDamage(live, C.equip.main, 1); if (live.hp <= 0) killEnemy(live); }
          }
        }
        window.hurtPlayer = orig;
        return { z, boss: bid(boss), lvl: boss.lvl, PL, t: +t.toFixed(1), log };
      }, [z, up, seed]);
      console.log(r.err ? JSON.stringify(r) : `${r.z} ${r.boss} Lv${r.lvl} t${r.t}s hits${r.log.length}`);
      if (!r.err) out.fights.push(r);
    }
    fs.writeFileSync(a1, JSON.stringify(out));
  } else if (mode === 'replay') {
    const L = JSON.parse(fs.readFileSync(a1)), SEEDS = +(process.env.SEEDS || 6), res = {};
    for (const f of L.fights) {
      const r = await pg.evaluate(([f, styles, CLASSES, SEEDS]) => {
        __fam.open(f.z, 7);
        const PL = f.PL, M = __fam.mastery(PL), p = G.player, orig = window.hurtPlayer;
        const regMin = {}; ZONES.forEach(q => { const rg = q.region || 0; regMin[rg] = Math.min(regMin[rg] ?? 99, q.base); });
        const slotOf = s => (s === 'ring2' ? 'ring1' : s);
        const fakeBoss = { type: 'boss', hp: 1, maxHp: 1, state: 'chase', x: p.x + 1, y: p.y, lvl: f.lvl, kind: 'fake' };
        const out = {};
        for (const [nm, style, kind] of CLASSES) {
          const wbases = Object.keys(BASES).filter(id => BASES[id].kind === kind && BASES[id].slot === 'main' && !BASES[id].fixed);
          const wb = BASES[wbases[0]], st = wb.stat || '힘', key = st.includes('민첩') ? 'dex' : st.includes('의지') ? 'wil' : 'str';
          const acc = { hp: 0, dr: 0, avg: 0, ttd: 0, dps: 0, stat: 0 };
          for (let n = 0; n < SEEDS; n++) {
            let sd = 1000 + n * 7919; const rnd = Math.random; Math.random = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
            C.level = PL; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 }; C.stats[key] = (PL - 1) * 5;
            for (const s of SLOTS) C.equip[s.id] = null;
            const w = makeItem(wbases[n % wbases.length], 3, PL); w.enh = Math.floor(PL / 4); C.equip.main = w;
            for (const s of SLOTS) {
              if (s.id === 'main' || s.id === 'off') continue;
              const pool = styles[style].filter(id => BASES[id] && BASES[id].slot === slotOf(s.id)); if (!pool.length) continue;
              const lv = i => regMin[BASES[i].region || 0] ?? 0, reach = pool.filter(i => lv(i) <= PL), top = Math.max(...reach.map(lv));   // 닿는 지역 중 레벨이 가장 높은 곳(지역 번호 순서가 아님)
              const now = reach.filter(i => lv(i) === top), use = now.length ? now : pool;
              C.equip[s.id] = makeItem(use[(n + s.id.length) % use.length], 2, PL);
            }
            C.mastery = { [kind]: { xp: 0, lv: M } }; C.skills = { picks: {}, ranks: {} };
            const S = ST = computeStats();
            Math.random = rnd;
            let sum = 0, bossSum = 0, bossN = 0;
            for (const h of f.log) {
              p.hp = ST.maxHp; p.iframe = 0; p.barrier = 0; p.veilT = 0; p.recallOn = false; G.over = false;
              fakeBoss.bossId = h.who; G.atkE = h.ab || h.src === 'boss' ? fakeBoss : null;
              orig(h.raw, p.x + 1, p.y, h.lvl, h.strong, h.src);
              const d = (ST.maxHp - p.hp) / ST.maxHp; sum += d;
              if (h.ab || h.src === 'boss') { bossSum += d; bossN++; }
            }
            G.atkE = null; G.over = false; p.hp = ST.maxHp;
            const it = itemStats(w), avg = (it.min + it.max) / 2, elem = ((S.fire || 0) + (S.cold || 0) + (S.light || 0)) / 100;
            const hit = (avg * (1 + S.atk / 100) * (1 + Math.min(60, S.crit) / 100) + avg * elem * .8) * (1 + M / 100);
            const statSum = optSum(Object.values(C.equip).filter(Boolean), key);   // 장비에서 온 주 능력치
            acc.hp += S.maxHp; acc.dr += damageReduction(S.armor, f.lvl) * 100; acc.avg += bossSum / Math.max(1, bossN) * 100; acc.ttd += f.t / Math.max(.01, sum); acc.dps += hit / S.interval; acc.stat += statSum;
          }
          for (const k in acc) acc[k] = +(acc[k] / SEEDS).toFixed(k === 'ttd' ? 1 : 0);
          out[nm] = acc;
        }
        return out;
      }, [f, L.styles, CLASSES, SEEDS]);
      for (const nm in r) res[`${f.z} ${f.boss} Lv${f.lvl} ${nm}`] = r[nm];
      console.log(f.z, f.boss, JSON.stringify(r));
    }
    fs.writeFileSync(a2, JSON.stringify(res, null, 1));
  }
  if (errs.length) console.log('errors:', errs.slice(0, 5));
  await b.close(); srv.close();
})();
