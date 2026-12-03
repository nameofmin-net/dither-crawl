// 밸런스 시험 2: zones.json으로 레벨 흐름 — 몹을 f만큼 잡고 상자·발견·보스·이야기 경험치를 받으며 구역에 들어설 때의 레벨 (12/3)
// `node tools/balance/sim.js a p c` → xpNeed = a·L^p + c 일 때 f .7/.85/1 줄. 지금 곡선은 game.js xpNeed
const Z = JSON.parse(require('fs').readFileSync(process.env.ZONES || 'zones.json'));
const mobXp = l => Math.round(6 * Math.pow(l, 1.4) + 6);
const STORY = { ordun: 200, brood: 380, queen: 600, gobking: 950, redback: 1400, sandwhale: 2000, lord: 2800, frost: 4600, ogrechief: 5600, ashlord: 7000, stormward: 10000, rift: 16000 };
const byZ = {}; for (const r of Z) (byZ[r.z] = byZ[r.z] || []).push(r);
const zs = Object.keys(byZ).map(Number).sort((a, b) => a - b);
const zoneXp = (z, f) => { const rs = byZ[z], avg = g => rs.reduce((a, r) => a + g(r), 0) / rs.length, r0 = rs[0];
  const mob = avg(r => r.en.filter(e => !e.boss).reduce((a, e) => a + e.xp, 0)) * f, extra = avg(r => r.poiXp * r.pois + r.chestXp);
  let bx = 0; for (const b of r0.en.filter(e => e.boss && e.boss !== 'keeper')) { bx += mobXp(b.lvl) * 25 + (STORY[b.boss] || 0); if (b.boss === 'rift') bx += mobXp(b.lvl) * 12; }
  return { mob: mob + extra, bx, base: r0.base, name: r0.name }; };
function run(need, f, story = true) {
  let lv = 1, xp = 0; const gain = n => { xp += n; while (lv < 60 && xp >= need(lv)) { xp -= need(lv); lv++; } };
  const out = [];
  for (const z of zs) { const q = zoneXp(z, f); const inL = lv + xp / need(lv); gain(q.mob); const preBoss = lv + xp / need(lv); gain(story ? q.bx : q.bx); out.push({ z, base: q.base, inL, preBoss, outL: lv + (lv < 60 ? xp / need(lv) : 0), name: q.name }); }
  return out;
}
module.exports = { run, zs, zoneXp };
if (require.main === module) {
  const [a, p, c] = process.argv.slice(2).map(Number);
  const need = l => Math.round(a * Math.pow(l, p) + c);
  for (const f of [.7, .85, 1]) { const o = run(need, f); console.log('f', f, o.map(r => `${r.z}:${r.base}/${r.inL.toFixed(1)}`).join(' '), 'END', o[o.length - 1].outL.toFixed(1)); }
  console.log([1,2,3,5,10,20,30,40,50,59].map(l => l + ':' + need(l)).join(' '));
}
