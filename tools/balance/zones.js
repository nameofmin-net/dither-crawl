// 밸런스 시험 1: 구역 32개를 실제로 만들어(씨앗 셋) 몹 수·레벨·체력·경험치·상자·발견 장소를 zones.json으로 (12/3)
// 쓰는 법: 저장소 맨 위에서 `python3 -m http.server 8765` 띄우고 `node tools/balance/zones.js [구역,번호]` (전부 약 5분, Playwright)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto('http://localhost:8765/train.html', { waitUntil: 'load' });
  await pg.waitForTimeout(3000);
  const zs = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
  const seeds = [11, 22, 33];
  const out = [];
  const n = await pg.evaluate(() => ZONES.length);
  for (let z = 0; z < n; z++) {
    if (zs && !zs.includes(z)) continue;
    for (const seed of seeds) {
      const r = await pg.evaluate(([z, seed]) => {
        G.changing = true; C.zone = z; C.seeds[z] = seed; C.clears = 0; C.bossGone = []; C.opened = []; C.found = [];
        window.MAP = generateZone(z, seed); bake(); respawn(true);
        const en = G.enemies.filter(e => !e.ev).map(e => ({ t: e.dn || e.alias || e.type, type: e.type, lvl: e.lvl, hp: e.maxHp, xp: Math.round(mobXp(e.lvl) * (e.type === 'elite' ? 5 : 1) * (e.xpK ?? 1)), boss: e.type === 'boss' ? (e.bossId || e.kind || 'ordun') : null }));
        return { z, name: ZONES[z].name, base: ZONES[z].base, area: areaLevel(z), en, chests: G.chests.map(c => c.tier || 0), pois: MAP.pois.length, poiXp: mobXp(areaLevel(z)) * 3, chestXp: G.chests.reduce((a, c) => a + mobXp(Math.min(LV_CAP, areaLevel(z) + 1)) * (1 + (c.tier || 0)), 0) };
      }, [z, seed]);
      out.push(r);
      const nm = r.en.filter(e => !e.boss), xp = nm.reduce((a, e) => a + e.xp, 0), bx = r.en.filter(e => e.boss);
      console.error(z, r.name, 'base', r.base, 'mobs', nm.length, 'xp', xp, 'boss', bx.map(e => e.boss + ':' + e.lvl + ':' + e.hp).join(' '), 'chests', r.chests.length, 'pois', r.pois);
    }
  }
  require('fs').writeFileSync('zones.json', JSON.stringify(out));
  console.error('errors', errs.slice(0, 5));
  await b.close();
})();
