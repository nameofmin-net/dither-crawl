// 밸런스 시험 4: 구역 레벨+lvOff 표준 캐릭터의 평타 한 방 기대 피해 → 일반 몹·정예·보스 평타 몇 대, 일반 몹 한 대에 몇 번 맞으면 쓰러지나 (12/3)
// `node tools/balance/power.js zones.json [무기 종류] [lvOff] [무기 등급 3] [강화 = 레벨/이 값 4] [나머지 등급 2]`
// 같은 레벨 표준 캐릭터의 평타 한 방 기대 피해와 구역 몹·보스 체력, 몹 한 대 피해 대 내 체력
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await pg.goto('http://localhost:8765/train.html', { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  const zones = JSON.parse(require('fs').readFileSync(process.argv[2] || 'zones.json'));
  const bossHp = {}; for (const r of zones) for (const e of r.en) if (e.boss && e.boss !== 'keeper') bossHp[r.z] = { id: e.boss, lvl: e.lvl, hp: e.hp };
  const kind = process.argv[3] || 'cleave', lvOff = +(process.argv[4] || 1), wr = +(process.argv[5] || 3), ed = +(process.argv[6] || 4), orr = +(process.argv[7] || 2);
  const res = await pg.evaluate(([bossHp, kind, lvOff, wr, ed, orr]) => {
    G.changing = true;
    const oldNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
    const cumOld = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += oldNeed(l); return s + (L - f) * oldNeed(f); };
    const cumNow = L => { let s = 0; for (let l = 1; l < L; l++) s += xpNeed(l); return s; };
    const wbases = Object.keys(BASES).filter(id => BASES[id].kind === kind && BASES[id].slot === 'main' && !BASES[id].fixed);
    const slotBases = s => Object.keys(BASES).filter(id => BASES[id].slot === (s === 'ring2' ? 'ring1' : s) && !BASES[id].fixed && !BASES[id].kind);
    const out = [];
    for (let z = 0; z < ZONES.length; z++) {
      const base = ZONES[z].base, PL = Math.min(60, base + lvOff), N = 40;
      let per = 0, dps = 0, hp = 0, armor = 0;
      const tot = cumNow(PL); let M = 1; while (M < 20 && tot >= cumOld(1.6 * (M + 1))) M++;
      for (let n = 0; n < N; n++) {
        C.level = PL; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 };
        const wb = BASES[wbases[n % wbases.length]], st = wb.stat || '힘';
        if (st.includes('민첩')) C.stats.dex = (PL - 1) * 5; else if (st.includes('의지')) C.stats.wil = (PL - 1) * 5; else C.stats.str = (PL - 1) * 5;
        for (const s of SLOTS) C.equip[s.id] = null;
        const w = makeItem(wbases[n % wbases.length], wr, PL); w.enh = Math.floor(PL / ed); C.equip.main = w;
        for (const s of SLOTS) { if (s.id === 'main' || (s.id === 'off' && wb.hands === 2)) continue; const pool = slotBases(s.id); if (!pool.length) continue; C.equip[s.id] = makeItem(pool[(n * 7 + s.id.length) % pool.length], orr, PL); }
        C.mastery = {}; C.mastery[kind] = { xp: 0, lv: M };
        const S = computeStats(); ST = S;
        const it = itemStats(w), avg = (it.min + it.max) / 2;
        const elem = (S.fire + S.cold + S.light) / 100;
        const h = (avg * (1 + S.atk / 100) * (1 + Math.min(60, S.crit) / 100) + avg * elem * .8) * (1 + M / 100);
        per += h; dps += h / S.interval; hp += S.maxHp; armor += S.armor;
      }
      per /= N; dps /= N; hp /= N; armor /= N;
      const L = base, mobHp = Math.round(30 * Math.pow(1.09, L - 1) * Math.pow(1.1 / 1.09, Math.max(0, L - 24)) * 1.6 * (typeof mobHpGrow === 'function' ? mobHpGrow(L) : 1));
      const hit = hitDamage(L + .4), dr = damageReduction(armor, L + .4);
      const B = bossHp[z];
      out.push({ z, name: ZONES[z].name, base, PL, M, per: Math.round(per), dps: Math.round(dps), mobHits: +(mobHp / per).toFixed(1), eliteHits: +(mobHp * 5 * (typeof mobHpGrow !== 'function' && typeof eliteHpGrow === 'function' ? eliteHpGrow(L) : 1) / per).toFixed(1),
        boss: B ? B.id : '', bossHits: B ? Math.round(B.hp / per) : '', bossSec: B ? Math.round(B.hp / dps) : '', hp: Math.round(hp), armor: Math.round(armor), hitsToDie: +(hp / (hit * (1 - dr))).toFixed(1) });
    }
    return out;
  }, [bossHp, kind, lvOff, wr, ed, orr]);
  console.log('z\tname\tbase\tPL\tM\tper\tdps\tmobHits\teliteHits\tboss\tbossHits\tbossSec\thp\tarmor\thitsToDie');
  for (const r of res) console.log([r.z, r.name, r.base, r.PL, r.M, r.per, r.dps, r.mobHits, r.eliteHits, r.boss, r.bossHits, r.bossSec, r.hp, r.armor, r.hitsToDie].join('\t'));
  await b.close();
})();
