// 밸런스 시험 3: 보스방 싸움 돌려 보기 — 보스 레벨−1 표준 캐릭터(에픽 무기 +레벨/4, 나머지 레어, 능력치는 주 능력치)가 보스 곁에 붙어 서서(안 피함)
// 평타를 반쯤(uptime) 넣을 때 잡는 시간(t, 단계별 phases)과 받은 피해(takenX: 최대 체력의 몇 배, perMin: 분당). 마지막 보스는 용·참모습까지 (12/3)
// `node tools/balance/boss.js [무기 종류 cleave] [구역,번호] [uptime .5] [씨앗]` (전부 약 10분, 씨앗을 바꿔 여러 번 돌려 평균)
// 보스 싸움 돌려 보기: 같은 레벨(보스 −1) 표준 캐릭터가 보스 곁에 붙어 서서(안 피함) 평타를 반쯤(uptime) 넣을 때
// 잡는 시간과 그동안 받은 피해(최대 체력의 몇 배)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await pg.goto('http://localhost:8765/train.html', { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  const kind = process.argv[2] || 'cleave', only = process.argv[3] ? process.argv[3].split(',').map(Number) : null, up = +(process.argv[4] || .5), seed = +(process.argv[5] || 7);
  const zs = await pg.evaluate(() => ZONES.map((Z, i) => Z.boss || i === 2 ? i : -1).filter(i => i >= 0));
  for (const z of zs) {
    if (only && !only.includes(z)) continue;
    const r = await pg.evaluate(([z, kind, up, seed]) => {
      G.changing = true; noSave = true;
      C.zone = z; C.seeds[z] = seed; C.clears = 0; C.bossGone = []; C.opened = []; C.found = []; C.bossSeen = { ordun: 1, brood: 1, queen: 1, gobking: 1, redback: 1, sandwhale: 1, lord: 1, frost: 1, ogrechief: 1, ashlord: 1, stormward: 1, rift: 1, dragon: 1, rift_true: 1 };
      window.MAP = generateZone(z, seed); bake(); respawn(true);
      const boss = G.enemies.find(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId));
      if (!boss) return { z, err: 'no boss' };
      // 표준 캐릭터
      const PL = boss.lvl - 1;
      const oldNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
      const cumOld = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += oldNeed(l); return s + (L - f) * oldNeed(f); };
      let tot = 0; for (let l = 1; l < PL; l++) tot += xpNeed(l); let M = 1; while (M < 20 && tot >= cumOld(1.6 * (M + 1))) M++;
      const wbases = Object.keys(BASES).filter(id => BASES[id].kind === kind && BASES[id].slot === 'main' && !BASES[id].fixed);
      const slotBases = s => Object.keys(BASES).filter(id => BASES[id].slot === (s === 'ring2' ? 'ring1' : s) && !BASES[id].fixed && !BASES[id].kind);
      C.level = PL; C.stats = { str: (PL - 1) * 5, dex: 0, vit: 0, wil: 0 };
      for (const s of SLOTS) C.equip[s.id] = null;
      const w = makeItem(wbases[3 % wbases.length], 3, PL); w.enh = Math.floor(PL / 4); C.equip.main = w;
      for (const s of SLOTS) { if (s.id === 'main' || s.id === 'off') continue; const pool = slotBases(s.id); if (pool.length) C.equip[s.id] = makeItem(pool[(s.id.length * 5) % pool.length], 2, PL); }
      C.mastery = { [kind]: { xp: 0, lv: M } }; C.skills = { picks: {}, ranks: {} };
      ST = computeStats(); const p = G.player; p.hp = ST.maxHp;
      if (G.door) { G.door.state = 'open'; DOOR_SHUT = false; }
      const room = (MAP.bossGate && MAP.bossGate.room) || { x: boss.x, y: boss.y, r: 10 };
      const place = (d) => { for (let k = 0; k < 60; k++) { const a = Math.atan2(room.y - boss.y, room.x - boss.x) + k * .7, x = boss.x + Math.cos(a) * d, y = boss.y + Math.sin(a) * d; if (canStand(x, y, .5)) { p.x = x; p.y = y; return true; } } return false; };
      place(4); boss.awake = true; G.bossCall = boss;
      const dt = 1 / 60; let t = 0, taken = 0, swingT = 0, phases = [], kills = 0, maxT = 400, hitN = 0, bigHit = 0;
      const hp0 = ST.maxHp, track = new Set([boss]);
      let cur = boss, lastId = boss.bossId || boss.kind; const stT = {}; let stuck = 0;
      while (t < maxT) {
        if (G.bossIntro) bossIntroEnd();
        G.paused = false; G.over = false;
        update(dt); t += dt; if (cur) stT[(cur.trueForm ? 'T:' : '') + cur.state] = (stT[(cur.trueForm ? 'T:' : '') + cur.state] || 0) + dt;
        if (p.hp < ST.maxHp) { const d = ST.maxHp - p.hp; taken += d; hitN++; bigHit = Math.max(bigHit, d / ST.maxHp); p.hp = ST.maxHp; }
        // 지금 싸우는 보스 (용·참모습으로 바뀌면 따라감)
        const bs = G.enemies.filter(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId) && e.state !== 'dead');
        const live = bs.find(e => alive(e)) || null;
        if (live && live !== cur) { phases.push({ id: lastId, t: +t.toFixed(1) }); cur = live; lastId = live.trueForm ? 'rift_true' : live.bossId || live.kind; }
        if (!bs.length) { phases.push({ id: lastId, t: +t.toFixed(1) }); break; }
        if (live) {
          const d = Math.hypot(live.x - p.x, live.y - p.y);
          if (d > 3.2) { const a = Math.atan2(live.y - p.y, live.x - p.x), nx = p.x + Math.cos(a) * Math.min(d - 2.6, 8 * dt * 1.2), ny = p.y + Math.sin(a) * Math.min(d - 2.6, 8 * dt * 1.2); if (canStand(nx, ny, .4)) { p.x = nx; p.y = ny; } else if (d > 5) { for (let k = 0; k < 24; k++) { const b2 = a + Math.PI + k * .5, qx = live.x + Math.cos(b2) * 2.8, qy = live.y + Math.sin(b2) * 2.8; if (canStand(qx, qy, .4)) { p.x = qx; p.y = qy; stuck++; break; } } } }
          p.yaw = Math.atan2(live.y - p.y, live.x - p.x);
          if ((swingT -= dt) <= 0 && d < 5.5 && (live.jz || 0) < 3) { swingT = ST.interval / up; dealDamage(live, C.equip.main, 1); if (live.hp <= 0) killEnemy(live); }
        }
      }
      return { z, name: ZONES[z].name, boss: boss.bossId || boss.kind, lvl: boss.lvl, PL, M, maxHp: boss.maxHp, t: +t.toFixed(1), phases, takenX: +(taken / hp0).toFixed(1), perMin: +(taken / hp0 / (t / 60)).toFixed(2), hits: hitN, bigHit: +bigHit.toFixed(2), php: hp0, stuck, st: Object.entries(stT).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ':' + v.toFixed(0)).join(' ') };
    }, [z, kind, up, seed]);
    console.log(JSON.stringify(r));
  }
  console.log('errors', JSON.stringify(errs.slice(0, 6)));
  await b.close();
})();
