// 밸런스 시험 7: 전투력(combatPower)과 균열 권장 전투력(riftNeed) (12/12)
// 갓 만든 Lv1 캐릭터(직업 여덟, 시작 무기만)와 레벨마다 표준 캐릭터(직업 다섯 × 장비 단계 넷)의 전투력·공격·생존,
// 그리고 그 캐릭터가 권장 전투력을 넘는 가장 깊은 균열 층(권장 ≤ 내 전투력). 장비 단계:
//   보통  — 무기·방어구 다 매직(1), 강화 없음
//   표준  — 무기 에픽 +레벨/4, 나머지 레어 (power.js·family.js의 '같은 레벨 표준 캐릭터')
//   좋음  — 무기 레전더리 +레벨/3, 나머지 에픽
//   최고  — 다 레전더리, 무기 +레벨/2·방어구 +레벨/4
// 능력치는 주 능력치에 다(레벨−1)×5, 숙련도는 레벨에 맞춰(family.js mastery). 옵션은 씨앗 SEEDS개 평균.
// `node tools/balance/cp.js` (약 1분)  ·  `LV=1,10,30,60`  ·  `ROOT=예전 판 폴더`
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../..')), PORT = 8700 + Math.floor(Math.random() * 90);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.gif': 'image/gif', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(PORT);
const { chromium } = require('playwright');
const LVS = (process.env.LV || '1,5,10,15,20,25,30,35,40,45,50,55,60').split(',').map(Number), SEEDS = +(process.env.SEEDS || 6);
const CLASSES = [['전사', 'cleave'], ['수도사', 'smash'], ['도적', 'stab'], ['사냥꾼', 'shoot'], ['마법사', 'staff']];
const TIERS = [['보통', 1, 0, 1, 0], ['표준', 3, 4, 2, 0], ['좋음', 4, 3, 3, 0], ['최고', 4, 2, 4, 4]];   // [이름, 무기 등급, 강화 = 레벨/이 값(0 없음), 나머지 등급, 나머지 강화]
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await pg.goto(`http://localhost:${PORT}/train.html`, { waitUntil: 'load' });
  await pg.waitForTimeout(2500);
  const out = await pg.evaluate(([LVS, SEEDS, CLASSES, TIERS]) => {
    G.changing = true; noSave = true;
    const mastery = PL => {
      const oldNeed = l => Math.round(80 * Math.pow(l, 2.25) + 120);
      const cumOld = L => { let s = 0; const f = Math.floor(L); for (let l = 1; l < f; l++) s += oldNeed(l); return s + (L - f) * oldNeed(f); };
      let tot = 0; for (let l = 1; l < PL; l++) tot += xpNeed(l); let M = 1; while (M < 20 && tot >= cumOld(1.6 * (M + 1))) M++;
      return M;
    };
    const maxFloor = cp => { let d = 0; while (d < 150 && riftNeed(d + 1) <= cp) d++; return d; };
    // 갓 만든 캐릭터
    const fresh = START_WPN.map((w, i) => {
      C = newCharacter(); C.look = { cls: i }; C.equip.main = makeItem(w.id, 0, 1); ST = computeStats();
      const P = combatPower(); return { n: w.n, cp: P.cp, atk: +P.atk.toFixed(1), ehp: Math.round(P.ehp), f1: riftNeed(1) };
    });
    const rows = [];
    for (const PL of LVS) for (const [tn, wr, wd, orr, od] of TIERS) {
      const agg = { cp: [], atk: [], ehp: [], floor: [], need1: 0, need10: 0, need20: 0 };
      for (const [cn, kind] of CLASSES) for (let sd = 0; sd < SEEDS; sd++) {
        C = newCharacter(); C.level = PL; C.stats = { str: 0, dex: 0, vit: 0, wil: 0 };
        const wbases = Object.keys(BASES).filter(id => BASES[id].kind === kind && BASES[id].slot === 'main' && !BASES[id].fixed && (BASES[id].req || 1) <= PL);
        const wb = wbases.sort((a, c) => (BASES[c].req || 1) - (BASES[a].req || 1))[sd % Math.min(3, wbases.length)];
        const st = BASES[wb].stat || '힘';
        if (st.includes('민첩')) C.stats.dex = (PL - 1) * 5; else if (st.includes('의지')) C.stats.wil = (PL - 1) * 5; else C.stats.str = (PL - 1) * 5;
        for (const s of SLOTS) C.equip[s.id] = null;
        const w = makeItem(wb, wr, PL); if (wd) w.enh = Math.floor(PL / wd); C.equip.main = w;
        const slotBases = s => Object.keys(BASES).filter(id => BASES[id].slot === (s === 'ring2' ? 'ring1' : s) && !BASES[id].fixed && !BASES[id].kind && (BASES[id].req || 1) <= PL);
        for (const s of SLOTS) {
          if (s.id === 'main' || s.id === 'off') continue;
          const pool = slotBases(s.id).sort((a, c) => (BASES[c].req || 1) - (BASES[a].req || 1)); if (!pool.length) continue;
          const it = makeItem(pool[(sd * 3 + s.id.length) % Math.min(4, pool.length)], orr, PL); if (od) it.enh = Math.floor(PL / od); C.equip[s.id] = it;
        }
        C.mastery = {}; C.mastery[kind] = { xp: 0, lv: mastery(PL) };
        ST = computeStats();
        const P = combatPower();
        agg.cp.push(P.cp); agg.atk.push(P.atk); agg.ehp.push(P.ehp); agg.floor.push(maxFloor(P.cp));
        agg.need1 += riftNeed(1); agg.need10 += riftNeed(10); agg.need20 += riftNeed(20);
      }
      const n = agg.cp.length, avg = a => a.reduce((x, y) => x + y, 0) / a.length, med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
      rows.push({ PL, tn, cp: Math.round(avg(agg.cp)), lo: Math.min(...agg.cp), hi: Math.max(...agg.cp), atk: Math.round(avg(agg.atk)), ehp: Math.round(avg(agg.ehp)),
        floor: med(agg.floor), fLo: Math.min(...agg.floor), fHi: Math.max(...agg.floor), need1: Math.round(agg.need1 / n), need10: Math.round(agg.need10 / n), need20: Math.round(agg.need20 / n) });
    }
    return { fresh, rows };
  }, [LVS, SEEDS, CLASSES, TIERS]);
  console.log('갓 만든 Lv1 캐릭터 (시작 무기만)');
  for (const f of out.fresh) console.log(`  ${f.n.padEnd(6)} 전투력 ${String(f.cp).padStart(4)}  공격 ${f.atk}  생존 ${f.ehp}  · 균열 1층 권장 ${f.f1}`);
  console.log('\nLv\t장비\t전투력(평균 · 최저~최고)\t공격\t생존\t권장 1층·10층·20층\t닿는 층(가운데 · 최저~최고)');
  for (const r of out.rows) console.log(`${r.PL}\t${r.tn}\t${r.cp.toLocaleString()} (${r.lo.toLocaleString()}~${r.hi.toLocaleString()})\t${r.atk.toLocaleString()}\t${r.ehp.toLocaleString()}\t${r.need1.toLocaleString()} · ${r.need10.toLocaleString()} · ${r.need20.toLocaleString()}\t${r.floor} (${r.fLo}~${r.fHi})`);
  if (errs.length) console.log('\n오류:', errs.slice(0, 5));
  await b.close(); srv.close();
})();
