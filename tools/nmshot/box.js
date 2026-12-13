#!/usr/bin/env node
// 악몽 보상 상자 (nmbox.js) 시험·사진 (헤드리스 훈련장, 둥지·성 맵)
//   node tools/nmshot/box.js test              중간보스 → 작은 상자만 · 눅타르 → 큰 상자 · 열기(보상 8개) · 가방 꽉 참 · 팔기·버리기 막기 · 굴림 분포(고유 0.375%)
//   node tools/nmshot/box.js shot 폴더         가방에 든 상자 + 설명 카드, 여는 순간 몇 장(작은·큰·고유)
//   node tools/nmshot/box.js gif 폴더 [s|b|u]  여는 연출 움짤(25fps, 가운데 600×540): s 작은 상자 · b 큰 상자 · u 큰 상자에 고유
// PHONE=1: 폰 화면(844×390, 손가락)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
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
const CLOCK = `(() => {   // 게임 시계를 멈춰 둠(둥지는 도전 없이 있으면 마을로 보내니까): 상자 연출은 NmBox._t.tick으로 손으로
  let now = 0, q = []; const real = performance.now.bind(performance);
  window.__real = real; performance.now = () => now;
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  const si = window.setInterval; window.setInterval = (f, ms) => si(() => { if (!window.__noInt) f(); }, ms);
  window.__tick = ms => { now += ms; const cbs = q; q = []; for (const cb of cbs) cb(now); };
})();`;
const SETUP = () => {
  window.__noInt = true;
  TRAINING.n = 0; TRAINING.god = true; G.nmGo = true;
  const tr = document.getElementById('train'); if (tr) tr.style.display = 'none';
  C.level = 60; C.bag = Array(BAG_W * BAG_H).fill(null);
  ST = computeStats();
  const z = ZONES.findIndex(Z => Z.nm); C.zone = z; C.ways = [0, z];
  window.MAP = generateZone(z, 7); bake(); respawn(true, Nightmare.entry()); try { buildMinimap(); } catch (e) {}
  return { n: G.enemies.length, nm: G.enemies.filter(e => e.nm).length, gone: (C.bossGone || []).join(',') };
};
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
(async () => {
  const [mode = 'test', out, kind = 'b'] = process.argv.slice(2);
  const srv = await serve(), browser = await chromium.launch();
  const PHONE = !!process.env.PHONE;   // PHONE=1: 폰(844×390, 손가락)
  const page = await (await browser.newContext(PHONE ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1920, height: 1080 } })).newPage();
  const errs = [];
  page.on('pageerror', e => { errs.push(e.message); console.error('page error:', e.message); });
  await page.addInitScript(CLOCK);
  await page.addInitScript(() => { try { localStorage.setItem('dc_disp', JSON.stringify({ scale: 2 })); } catch (e) {} });
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`);
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && window.TRAINING && window.NmKeep && window.NmBox);
  console.log(JSON.stringify(await page.evaluate(SETUP)));
  const cnt = k => page.evaluate(k => C.bag.filter(it => it && it.base === k).length, k);
  if (mode === 'test') {
    // 1. 중간보스: 작은 상자 하나만 (골드·장비·균열 조각 없음)
    const a = await page.evaluate(() => {
      const e = G.enemies.find(q => q.nkb === 'nkBrute' || q.dn === 'nkBrute'), d0 = G.drops.length, sh = C.riftShards || 0, g0 = C.gold;
      e.hp = 1; killEnemy(e);
      return { drops: G.drops.length - d0, sh: (C.riftShards || 0) - sh, box: C.bag.filter(it => it && it.base === 'nmbox_s').length, items: C.bag.filter(it => it && !it.box).length };
    });
    await page.waitForTimeout(300);
    ok(a.box === 1 && a.drops === 0 && a.sh === 0 && a.items === 0, `중간보스: 작은 상자만 가방에 (${JSON.stringify(a)})`);
    // 2. 눅타르: 큰 상자 + 골드·균열 조각, 장비는 바닥에 없음
    const b = await page.evaluate(() => {
      const e = G.enemies.find(q => q.nm), d0 = G.drops.length, sh = C.riftShards || 0;
      e.hp = 1; killEnemy(e);
      const nd = G.drops.slice(d0);
      return { box: C.bag.filter(it => it && it.base === 'nmbox_b').length, sh: (C.riftShards || 0) - sh, gear: nd.filter(d => d.item).length, gold: nd.filter(d => d.gold).length };
    });
    ok(b.box === 1 && b.sh === 60 && b.gear === 0 && b.gold > 0, `눅타르: 큰 상자 + 골드·조각 60, 바닥 장비 없음 (${JSON.stringify(b)})`);
    // 3. 상자는 2×2 · 설명 카드 · 팔기/버리기/분해 막힘
    const c = await page.evaluate(() => {
      const i = C.bag.findIndex(it => it && it.base === 'nmbox_s'), it = C.bag[i];
      const sz = itemSize(it), tip = tipCard(it, 'bag'), toss = tossItem(i);
      return { sz, tip: /무작위 8개/.test(tip) && /0\.375%/.test(tip), toss, still: C.bag[i] === it };
    });
    ok(c.sz.join('x') === '2x2' && c.tip && c.toss === false && c.still, `상자 2×2 · 설명 카드(보상 8개·고유 0.375%) · 버리기 막힘 (${JSON.stringify(c)})`);
    // 4. 열기: 상자가 빠지고 보상 8개가 가방에 (연출 켜짐 → 건너뛰기 → 닫기)
    const d = await page.evaluate(() => {
      const i = C.bag.findIndex(it => it && it.base === 'nmbox_s'), n0 = C.bag.filter(Boolean).length;
      const r = equipFromBag(i), on = NmBox.on, n1 = C.bag.filter(Boolean).length;
      const got = C.bag.filter(it => it && !it.box);
      return { r, on, d: n1 - n0, gone: !C.bag[i] || C.bag[i].base !== 'nmbox_s', fresh: got.every(x => x.fresh), rar: got.map(x => x.rarity).sort().join('') };
    });
    ok(d.r && d.on && d.d === 7 && d.gone && d.fresh, `작은 상자 열기 → 보상 8개 (${JSON.stringify(d)})`);
    const tk = (n, dt = .1) => page.evaluate(([n, dt]) => { for (let k = 0; k < n; k++) NmBox._t.tick(dt); }, [n, dt]);
    await tk(8);
    await page.keyboard.press('Space');   // 건너뛰기
    await tk(15);
    const e1 = await page.evaluate(() => ({ phase: NmBox._t.S() && NmBox._t.S().phase, cards: document.querySelectorAll('#nmbox .nbc').length }));
    ok(e1.phase === 'done' && e1.cards === 8, `건너뛰면 카드 8장 다 (${JSON.stringify(e1)})`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    ok(await page.evaluate(() => !NmBox.on && !document.getElementById('nmbox').classList.contains('on')), 'Esc로 닫힘');
    // 5. 가방이 꽉 차면 안 열리고 상자 그대로, 굴린 보상은 다음에도 같은 것
    const f = await page.evaluate(() => {
      const i = C.bag.findIndex(it => it && it.base === 'nmbox_b'), keep = C.bag.slice();
      for (let k = 0; k < C.bag.length; k++) if (!C.bag[k] && bagFitsAt({ base: 'wpn_1h_001' }, k)) C.bag[k] = makeItem('wpn_1h_001', 0, 1);   // 빈칸을 거의 다 채움
      const r = equipFromBag(i), same = C.bag[i] && C.bag[i].base === 'nmbox_b', got = C.bag[i] && C.bag[i].got ? C.bag[i].got.map(x => x.uid).join(',') : '';
      for (let k = 0; k < keep.length; k++) C.bag[k] = keep[k];
      const j = C.bag.findIndex(it => it && it.base === 'nmbox_b'), got2 = C.bag[j].got.map(x => x.uid).join(',');
      const r2 = equipFromBag(j);
      return { r, r2, same, had: !!got, kept: got === got2, on: NmBox.on, sets: C.bag.filter(it => it && isSet(it)).length };
    });
    await page.evaluate(() => NmBox.close());
    ok(f.r === false && f.same && f.had && f.kept && f.r2 && f.on && f.sets >= 2, `가방 꽉 참 → 안 열림·상자 그대로, 비우면 열림 (큰 상자 세트 ${f.sets}개) (${JSON.stringify(f)})`);
    // 6. 가방이 꽉 찬 채로 쓰러뜨리면 맡아 뒀다가 자리가 나면 들어옴
    const q = await page.evaluate(() => {
      const ring = Object.keys(BASES).find(id => BASES[id].slot === 'ring' && !BASES[id].fixed);
      for (let k = 0; k < C.bag.length; k++) if (!C.bag[k] && bagFitsAt({ base: ring }, k)) { C.bag[k] = makeItem(ring, 0, 1); C.bag[k].filler = 1; }
      const put = NmBox.give('s', 61);
      return { put, q: (C.nmBoxQ || []).length };
    });
    await page.evaluate(() => { for (let k = 0; k < C.bag.length; k++) if (C.bag[k] && C.bag[k].filler) C.bag[k] = null; });
    await page.evaluate(() => NmBox._t.deliver());
    const q2 = await page.evaluate(() => ({ q: (C.nmBoxQ || []).length, box: C.bag.filter(it => it && it.base === 'nmbox_s').length }));
    ok(!q.put && q.q === 1 && q2.q === 0 && q2.box === 1, `꽉 찬 가방: 맡아 뒀다가 자리가 나면 넣음 (${JSON.stringify(q)} → ${JSON.stringify(q2)})`);
    // 7. 굴림 분포: 상자 8개 · 큰 상자 세트 둘 이상 · 고유 상자마다 0.375%
    const s = await page.evaluate(() => {
      const N = 40000; let uq = 0, bad = 0, setB = 0, r = { s: [0, 0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0, 0] };
      const ITEM = makeItem; let made = 0;
      for (const k of ['s', 'b']) for (let n = 0; n < (k === 's' ? N : 4000); n++) {
        const L = NmBox._t.roll(k, 61); if (L.length !== 8) bad++;
        for (const it of L) { r[k][it.rarity]++; if (it.rarity === 5) uq++; }
        if (k === 'b' && L.filter(isSet).length < 2 && !L.some(x => x.rarity === 5)) setB++;
      }
      return { bad, setB, uq, uqP: uq / (N + 4000), r };
    });
    ok(s.bad === 0 && s.setB === 0, `늘 8개 · 큰 상자 세트 둘 이상 (8개 아님 ${s.bad} · 세트 모자람 ${s.setB} · 등급별 ${JSON.stringify(s.r)})`);
    ok(Math.abs(s.uqP - .00375) < .0012, `고유: 상자마다 ${(s.uqP * 100).toFixed(3)}% (목표 0.375%, ${s.uq}개/44000상자)`);
    ok(errs.length === 0, `페이지 오류 0 (${errs.length})`);
    console.log(fails ? `실패 ${fails}` : '모두 통과');
  } else if (mode === 'shot' || mode === 'gif') {
    fs.mkdirSync(out, { recursive: true });
    await page.evaluate(() => {
      for (const k of ['b', 's', 's', 's']) NmBox.give(k, 61);
      toggleInv(true);
    });
    await page.waitForTimeout(400);
    if (mode === 'shot') {
      await page.evaluate(() => { const el = [...document.querySelectorAll('#bag .bitem')][0]; const r = el.getBoundingClientRect(); showTip(C.bag[C.bag.findIndex(it => it && it.base === 'nmbox_b')], { target: el, clientX: r.right, clientY: r.top }, 'bag'); moveTip({ clientX: r.right + 10, clientY: r.top }); });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(out, 'box-bag.png') });
      await page.evaluate(() => hideTip());
    }
    const run = async (k, tag, times) => {
      await page.evaluate(([k]) => {
        NmBox.forceUq = k === 'u';
        NmBox._manual = true;
        const kind = k === 's' ? 's' : 'b', i = C.bag.findIndex(it => it && it.box === kind);
        if (i >= 0) { const it = C.bag[i]; delete it.got; equipFromBag(i); } else NmBox._t.start(kind);
      }, [k]);
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nmbox-'));
      let t = 0, f = 0;
      const S = () => page.evaluate(() => { const s = NmBox._t.S(); return s ? { t: s.t, phase: s.phase, tO: s.tO } : null; });
      const st = await S(), end = st.tO + 2.6;
      const shots = times ? times.map(x => x === 'open' ? st.tO + .05 : x === 'cards' ? st.tO + 2.2 : x) : null;
      let si = 0;
      while (t < end) {
        await page.evaluate(() => NmBox._t.tick(1 / 25)); t += 1 / 25;
        if (mode === 'gif') await page.screenshot({ path: path.join(tmp, String(f++).padStart(4, '0') + '.png'), clip: { x: 0, y: 0, width: PHONE ? 844 : 1920, height: PHONE ? 390 : 1080 } });
        else if (shots && si < shots.length && t >= shots[si]) { await page.screenshot({ path: path.join(out, `box-${tag}-${si}.png`) }); si++; }
      }
      if (mode === 'gif') {
        const g = path.join(out, `box-open-${tag}.gif`);
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '25', '-i', path.join(tmp, '%04d.png'), '-vf', 'crop=1200:1080:360:0,scale=600:540:flags=area,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', g]);
        console.log('gif', g, fs.statSync(g).size);
      }
      await page.evaluate(() => { NmBox._manual = false; NmBox.close(); NmBox.forceUq = false; });
    };
    if (mode === 'shot') {
      await run('s', 'small', [1.0, 'beat', 'open', 'cards'].map(x => x === 'beat' ? 2.6 : x));
      await run('b', 'big', [1.6, 3.4, 'open', 'cards']);
      await run('u', 'uq', ['open', 'cards']);
    } else await run(kind, kind === 's' ? 'small' : kind === 'u' ? 'uq' : 'big');
    ok(errs.length === 0, `페이지 오류 0 (${errs.length})`);
  }
  await browser.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
