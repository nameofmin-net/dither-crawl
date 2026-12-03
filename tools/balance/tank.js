// 밸런스 시험 5: 보스 패턴 피해와 방어 — 보스방 싸움(boss.js와 같은 표준 캐릭터·같은 움직임, 안 피함)에서 맞은 한 방 한 방을 적어 두고,
// 그 한 방들을 세 캐릭터(유리·보통·탱)로 다시 맞아 봐요. 싸움 한 번으로 세 벌을 비교하고, 잡는 시간(t)은 boss.js와 같아요 (12/3)
//   유리: 지금 지역 바탕 레어, 옵션은 공격만, 능력치는 주 능력치만
//   보통: 지금 지역 바탕 레어, 무작위 옵션(씨앗 고정), 능력치는 주 능력치만
//   탱:   닿는 지역 중 방어도 가장 높은 바탕 에픽(강화 레벨/4), 방어도·체력·저항·재생 옵션 최대, 능력치 힘 반·활력 반
// 한 줄에: 잡는 시간 t, 벌마다 최대 체력·방어 감소율, 센 한 방(max)·보스 한 방 평균(avg)이 최대 체력의 몇 %, 맞서서 버티면 몇 초에 쓰러지나(ttd, 물약 없이)
// `node tools/balance/tank.js [구역,번호] [씨앗 7]` (전부 약 10분, python3 -m http.server 8765를 저장소에서 켜 두고)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await pg.goto('http://localhost:8765/train.html', { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null, seed = +(process.argv[3] || 7), kind = 'cleave', up = .5;
  const zs = await pg.evaluate(() => ZONES.map((Z, i) => Z.boss || Z.ruins ? i : -1).filter(i => i >= 0));
  for (const z of zs) {
    if (only && !only.includes(z)) continue;
    const r = await pg.evaluate(([z, kind, up, seed]) => {
      G.changing = true; noSave = true;
      C.zone = z; C.seeds[z] = seed; C.clears = 0; C.bossGone = []; C.opened = []; C.found = []; C.bossSeen = { ordun: 1, brood: 1, queen: 1, gobking: 1, redback: 1, sandwhale: 1, corsair: 1, lord: 1, frost: 1, ogrechief: 1, ashlord: 1, stormward: 1, rift: 1, dragon: 1, rift_true: 1 };
      window.MAP = generateZone(z, seed); bake(); respawn(true);
      const boss = G.enemies.find(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId));
      if (!boss) return { z, err: 'no boss' };
      const PL = boss.lvl - 1, Z = ZONES[z], elem = Z.elem === 'all' ? null : Z.elem;
      const oldNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
      const cumOld = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += oldNeed(l); return s + (L - f) * oldNeed(f); };
      let tot = 0; for (let l = 1; l < PL; l++) tot += xpNeed(l); let M = 1; while (M < 20 && tot >= cumOld(1.6 * (M + 1))) M++;
      const wbases = Object.keys(BASES).filter(id => BASES[id].kind === kind && BASES[id].slot === 'main' && !BASES[id].fixed);
      const slotBases = s => Object.keys(BASES).filter(id => BASES[id].slot === (s === 'ring2' ? 'ring1' : s) && !BASES[id].fixed && !BASES[id].kind);
      const regMin = {}; ZONES.forEach(q => { const rg = q.region || 0; regMin[rg] = Math.min(regMin[rg] ?? 99, q.base); });
      const w = makeItem(wbases[3 % wbases.length], 3, PL); w.enh = Math.floor(PL / 4);
      // build: 'fight'(boss.js 표준 — 잡는 시간 맞추기용), 'glass', 'mid', 'tank'
      const dress = build => {
        let sd = 12345; const rnd = Math.random; Math.random = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
        C.level = PL; C.stats = { str: (PL - 1) * 5, dex: 0, vit: 0, wil: 0 };
        for (const s of SLOTS) C.equip[s.id] = null;
        C.equip.main = w;
        for (const s of SLOTS) {
          if (s.id === 'main' || s.id === 'off') continue;
          const pool = slotBases(s.id); if (!pool.length) continue;
          const reach = pool.filter(i => (regMin[BASES[i].region || 0] ?? 0) <= PL), top = Math.max(...reach.map(i => BASES[i].region || 0)), now = reach.filter(i => (BASES[i].region || 0) === top);
          let id, it;
          if (build === 'fight') { id = pool[(s.id.length * 5) % pool.length]; it = makeItem(id, 2, PL); }
          else if (build === 'mid') { id = now[(s.id.length * 5) % now.length]; it = makeItem(id, 2, PL); }
          else if (build === 'glass') {
            id = now[(s.id.length * 5) % now.length]; it = makeItem(id, 2, PL);
            const off = ['atk', 'crit', 'aspd', 'fire', 'gold', 'move', 'mp', 'mregen', 'onkill'].filter(o => OPTIONS[o].where.includes(optionPlace(BASES[id])));
            it.opts = off.slice(0, 2).map(o => ({ id: o, v: Math.round((OPTIONS[o].min + OPTIONS[o].max) / 2) }));
          } else {
            id = reach.slice().sort((a, b) => (BASES[b].armor || 0) - (BASES[a].armor || 0))[0];
            it = makeItem(id, 3, PL); it.enh = BASES[id].armor ? Math.floor(PL / 4) : 0;
            const rk = elem ? 'res_' + elem : 'res_fire';
            const want = { head: ['armor', 'hp', rk, 'regen'], chest: ['armor', 'hp', rk, 'regen'], hands: ['armor', 'hp', 'atk', 'crit'], feet: ['armor', 'hp', rk, 'move'], ring1: [rk, 'res_cold', 'res_light', 'atk'], ring2: [rk, 'res_cold', 'res_light', 'atk'], neck: ['hp', rk, 'res_cold', 'res_light'], relic: ['hp', 'regen', 'atk', 'crit'] }[s.id] || [];
            it.opts = want.filter(o => OPTIONS[o].where.includes(optionPlace(BASES[id]))).map(o => ({ id: o, v: OPTIONS[o].max }));
          }
          C.equip[s.id] = it;
        }
        if (build === 'tank') C.stats = { str: Math.round((PL - 1) * 2.5), dex: 0, vit: Math.round((PL - 1) * 2.5), wil: 0 };
        Math.random = rnd;
        ST = computeStats();
      };
      dress('fight');
      C.mastery = { [kind]: { xp: 0, lv: M } }; C.skills = { picks: {}, ranks: {} };
      ST = computeStats(); const p = G.player; p.hp = ST.maxHp;
      if (G.door) { G.door.state = 'open'; DOOR_SHUT = false; }
      const room = (MAP.bossGate && MAP.bossGate.room) || { x: boss.x, y: boss.y, r: 10 };
      const place = (d) => { for (let k = 0; k < 60; k++) { const a = Math.atan2(room.y - boss.y, room.x - boss.x) + k * .7, x = boss.x + Math.cos(a) * d, y = boss.y + Math.sin(a) * d; if (canStand(x, y, .5)) { p.x = x; p.y = y; return true; } } return false; };
      place(4); boss.awake = true; G.bossCall = boss;
      // 맞은 한 방을 적어 둠 (피해 계산 전 raw 그대로 → 다시 맞을 때 지금 공식을 그대로 탐)
      const log = [], orig = window.hurtPlayer;
      const bid = e => typeof bossDmgId === 'function' ? bossDmgId(e) : e.trueForm ? 'rift_true' : e.bossId || e.kind || 'ordun';
      let cur = boss, lastId = bid(boss);
      window.hurtPlayer = function (raw, fx, fy, lvl, strong, src) {
        const A = G.atkE, h0 = p.hp; orig.apply(this, arguments);
        if (p.hp < h0) log.push({ raw, lvl, strong: !!strong, src, ab: !!(A && A.type === 'boss'), who: A && A.type === 'boss' ? bid(A) : A ? 'add' : src === 'boss' ? lastId : 'etc', st: cur ? cur.state : '' });
      };
      const dt = 1 / 60; let t = 0, swingT = 0, phases = [], maxT = 400;
      while (t < maxT) {
        if (G.bossIntro) bossIntroEnd();
        G.paused = false; G.over = false;
        update(dt); t += dt;
        if (p.hp < ST.maxHp) p.hp = ST.maxHp;
        const bs = G.enemies.filter(e => e.type === 'boss' && (e.kind !== 'keeper' || e.bossId) && e.state !== 'dead');
        const live = bs.find(e => alive(e)) || null;
        if (live && live !== cur) { phases.push({ id: lastId, t: +t.toFixed(1) }); cur = live; lastId = bid(live); }
        if (!bs.length) { phases.push({ id: lastId, t: +t.toFixed(1) }); break; }
        if (live) {
          const d = Math.hypot(live.x - p.x, live.y - p.y);
          if (d > 3.2) { const a = Math.atan2(live.y - p.y, live.x - p.x), nx = p.x + Math.cos(a) * Math.min(d - 2.6, 8 * dt * 1.2), ny = p.y + Math.sin(a) * Math.min(d - 2.6, 8 * dt * 1.2); if (canStand(nx, ny, .4)) { p.x = nx; p.y = ny; } else if (d > 5) { for (let k = 0; k < 24; k++) { const b2 = a + Math.PI + k * .5, qx = live.x + Math.cos(b2) * 2.8, qy = live.y + Math.sin(b2) * 2.8; if (canStand(qx, qy, .4)) { p.x = qx; p.y = qy; break; } } } }
          p.yaw = Math.atan2(live.y - p.y, live.x - p.x);
          if ((swingT -= dt) <= 0 && d < 5.5 && (live.jz || 0) < 3) { swingT = ST.interval / up; dealDamage(live, C.equip.main, 1); if (live.hp <= 0) killEnemy(live); }
        }
      }
      window.hurtPlayer = orig;
      // 다시 맞아 보기: 보스가 휘두르거나 던진 건 그 보스 이름표를 단 가짜 보스를 G.atkE로 (살아 있고 실명·빗나감 없음 → 보스마다 BOSS_DMG)
      const fakeBoss = { type: 'boss', hp: 1, maxHp: 1, state: 'chase', x: p.x + 1, y: p.y, lvl: boss.lvl, kind: 'fake' };
      const out = { z, name: Z.name, boss: bid(boss), lvl: boss.lvl, PL, t: +t.toFixed(1), phases: phases.map(q => q.id + '@' + q.t).join(' '), hits: log.length, bossHits: log.filter(h => h.ab || h.src === 'boss').length };
      for (const build of ['glass', 'mid', 'tank']) {
        dress(build);
        let sum = 0, bossSum = 0, bossN = 0, max = 0; const byWho = {};
        for (const h of log) {
          p.hp = ST.maxHp; p.iframe = 0; p.barrier = 0; p.veilT = 0; p.recallOn = false; G.over = false;
          fakeBoss.bossId = h.who; G.atkE = h.ab || h.src === 'boss' ? fakeBoss : null;
          orig(h.raw, p.x + 1, p.y, h.lvl, h.strong, h.src);
          const d = (ST.maxHp - p.hp) / ST.maxHp; sum += d; max = Math.max(max, d);
          if (h.ab || h.src === 'boss') { bossSum += d; bossN++; }
          byWho[h.who] = (byWho[h.who] || 0) + d;
        }
        G.atkE = null; G.over = false; p.hp = ST.maxHp;
        out[build] = { hp: ST.maxHp, dr: Math.round(damageReduction(ST.armor, boss.lvl) * 100), max: Math.round(max * 100), avg: Math.round(bossSum / Math.max(1, bossN) * 100), ttd: +(t / Math.max(.01, sum)).toFixed(1), who: Object.fromEntries(Object.entries(byWho).map(([k, v]) => [k, +(v).toFixed(1)])) };
      }
      return out;
    }, [z, kind, up, seed]);
    const f = q => q ? `hp${q.hp} dr${q.dr}% max${q.max}% avg${q.avg}% ttd${q.ttd}s` : '';
    if (r.err) { console.log(JSON.stringify(r)); continue; }
    console.log(`${r.z} ${r.boss} Lv${r.lvl} t${r.t}s hits${r.hits}(boss ${r.bossHits}) | 유리 ${f(r.glass)} | 보통 ${f(r.mid)} | 탱 ${f(r.tank)} | 보통 몫 ${JSON.stringify(r.mid.who)} ${r.phases}`);
  }
  console.log('errors', JSON.stringify(errs.slice(0, 6)));
  await b.close();
})();
