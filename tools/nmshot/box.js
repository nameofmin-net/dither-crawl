#!/usr/bin/env node
// 악몽 보상 상자 (nmbox.js) 시험·사진 (헤드리스 훈련장, 둥지·성 맵)
//   node tools/nmshot/box.js walk              던전 넷(날개 셋·둥지)마다 입구에서 걸어서 방마다·보스방(둥지)까지 닿는지
//   node tools/nmshot/box.js panel 폴더        균열 입구 창의 던전 넷 칸 사진 (처음 · 날개 둘 · 셋 다)
//   node tools/nmshot/box.js test              한 판(회랑 → 포대 → 불구덩이 → 둥지 차례): 날개 중간보스 → 작은 상자만·다음 던전 틈 · 차례 건너뛰기 막힘 · 셋 다 → 둥지 열림 · 눅타르 → 큰 상자·판 끝 · 나가기 확인·나가면 판 끝 · 주 3번 · 열기(보상 8개) · 가방 꽉 참 · 팔기·버리기 막기 · 굴림 분포(고유 0.375%)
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
  TRAINING.n = 0; TRAINING.god = true;
  const tr = document.getElementById('train'); if (tr) tr.style.display = 'none';
  C.level = 60; C.bag = Array(BAG_W * BAG_H).fill(null); C.nmWk = null; C.nmEver = null;
  ST = computeStats();
  // 던전 하나로 (ZONES id: nmPit·nmBattery·nmGallery·nightmare) — 시계는 새로(RUN 없음 → 다음 프레임에 그 던전 도전을 써요)
  window.__go = id => {
    const z = ZONES.findIndex(Z => Z.id === id); C.zone = z; C.ways = [0, z]; G.nmGo = true; Nightmare._t.noRun();
    if (!Nightmare.run()) Nightmare._t.newRun(null, true);   // 한 판(인던)이 열려 있어야 악몽 던전에 머물러요
    window.MAP = generateZone(z, 7); bake(); respawn(true, Nightmare.entry()); try { buildMinimap(); } catch (e) {}
    return { id, nmd: MAP.nmd, n: G.enemies.length, nm: G.enemies.filter(e => e.nm).length, nkb: G.enemies.filter(e => e.nkb).map(e => e.nkb).join(',') };
  };
  return ['nmPit', 'nmBattery', 'nmGallery', 'nightmare'].map(id => __go(id));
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
  if (mode === 'walk') {   // 걸어서 닿는지: 던전마다 입구에서 .25칸 격자로 퍼져 방마다(둥지는 투기장까지) + 진짜로 걸어 보기
    const ROUTE = {
      nmPit: [['안뜰', 34, 0], ['성문', 48, 0], ['대전', 66, 0], ['북 통로', 66, -13.5], ['불구덩이', 66, -27]],
      nmBattery: [['안뜰', 34, 0], ['성문', 48, 0], ['대전', 66, 0], ['남 통로', 66, 13.5], ['포대', 66, 27]],
      nmGallery: [['안뜰', 34, 0], ['성문', 48, 0], ['대전', 66, 0], ['동 통로', 83.6, 0], ['회랑', 98.5, 0]],
      nightmare: [['봉인의 회랑', 35, 0], ['봉인문 안', 'gate+3', 0], ['둥지', 'arena', 0]],
    };
    for (const id of Object.keys(ROUTE)) {
      const r = await page.evaluate(id => {
        __go(id);
        for (let k = 0; k < 3; k++) NmKeep.gateTick(.1);
        const S = .25, X0 = -6, X1 = 154, Y0 = -46, Y1 = 46, NX = Math.round((X1 - X0) / S), NY = Math.round((Y1 - Y0) / S), seen = new Uint8Array(NX * NY), q = [];
        const C0 = MAP.clearings[0], id0 = (x, y) => Math.round((y - Y0) / S) * NX + Math.round((x - X0) / S);
        const i0 = id0(C0.x, C0.y); seen[i0] = 1; q.push(i0);
        while (q.length) { const i = q.pop(), ix = i % NX, iy = (i / NX) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const jx = ix + dx, jy = iy + dy; if (jx < 0 || jy < 0 || jx >= NX || jy >= NY) continue; const j = jy * NX + jx; if (seen[j]) continue; if (!canStand(X0 + jx * S, Y0 + jy * S, .3)) continue; seen[j] = 1; q.push(j); } }
        const ok = (x, y) => { for (let dx = -1; dx <= 1; dx += .25) for (let dy = -1; dy <= 1; dy += .25) if (seen[id0(x + dx, y + dy)]) return true; return false; };
        const out = {}; for (const rm of MAP.keep.rooms) out[rm.id] = ok(rm.x, rm.y); if (!MAP.nm.none) out.nest = ok(MAP.nm.x - 6, MAP.nm.y);
        return { out, rooms: MAP.keep.rooms.map(r => r.id).join(','), gate: !!MAP.keep.gate, open: NmKeep.gateOpen(), DOOR_SHUT };
      }, id);
      ok(Object.values(r.out).every(Boolean), `${id}: 입구에서 방마다 닿음 (${r.rooms}${r.gate ? ` · 봉인문 ${r.open ? '열림' : '닫힘'}` : ''}) ${JSON.stringify(r.out)}`);
      const legs = await page.evaluate(way => {
        for (const e of G.enemies) if (!e.nm) { e.hp = 1; e.state = 'dead'; }
        const C0 = MAP.clearings[0], g = MAP.keep.gate, A = MAP.nm, p = G.player; p.x = C0.x + 1.6; p.y = C0.y + .4; G.paused = false;
        const out = [];
        for (const [nm, tx0, ty] of way) {
          const tx = tx0 === 'gate+3' ? g.x + 3 : tx0 === 'arena' ? A.x - A.r + 3 : tx0;
          let k = 0;
          for (; k < 60 * 20; k++) { const dx = tx - p.x, dy = ty - p.y, l = Math.hypot(dx, dy); if (l < .8) break; const wx = dx / l, wy = dy / l; touch.move = [(wx - wy) / 2, (wx + wy) / 2]; __tick(1000 / 60); }
          out.push([nm, k < 60 * 20, +(k / 60).toFixed(1), +p.x.toFixed(1), +p.y.toFixed(1)]);
          if (k >= 60 * 20) break;
        }
        touch.move = [0, 0];
        return out;
      }, ROUTE[id]);
      for (const l of legs) ok(l[1], `${id}: 걸어서 ${l[0]}까지 ${l[2]}초 (${l[3]}, ${l[4]})`);
    }
    ok(errs.length === 0, `페이지 오류 0 (${errs.length})`);
    console.log(fails ? `실패 ${fails}` : '모두 통과');
  }
  if (mode === 'panel') {   // 균열 입구 창 탭 (out 폴더에 panel-*.png) — 균열 탭 · 악몽의 성 탭 · 이번 주 도전 다 씀 · 다시 3/3
    fs.mkdirSync(out, { recursive: true });
    const snap = async (name, fn) => { await page.evaluate(fn); await page.evaluate(() => { if (!townOpen) openTown({ type: 'rift', name: '균열 입구' }); else renderTown(); }); await page.waitForTimeout(250); await page.screenshot({ path: path.join(out, name) }); };
    await snap('panel-0.png', () => { C.nmWk = null; C.nmRun = null; C.nmEver = null; riftTab = 'rift'; });
    await snap('panel-1.png', () => { riftTab = 'nm'; });
    await snap('panel-2.png', () => { Nightmare._t.spend(); Nightmare._t.spend(); Nightmare._t.spend(); });
    await snap('panel-3.png', () => { C.nmWk = null; });
    const sc = await page.evaluate(() => { const b = document.querySelector('#town button.nmgo'); let el = b; while (el && el !== document.body) { const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight) break; el = el.parentElement; }
      if (el && el !== document.body) b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { scroller: el && el !== document.body ? el.className || el.id : null, vis: r.bottom <= innerHeight && r.top >= 0, top: Math.round(r.top), bottom: Math.round(r.bottom), H: innerHeight }; });
    await page.screenshot({ path: path.join(out, 'panel-btn.png') });
    if (process.env.ANC) console.log(await page.evaluate(require('fs').readFileSync(process.env.ANC, 'utf8')));
    ok(sc.vis, `입장 버튼이 화면 안에 (내려서) 보여요 ${JSON.stringify(sc)}`);
    ok(errs.length === 0, `페이지 오류 0 (${errs.length})`);
  }
  if (process.env.EVAL) { console.log(JSON.stringify(await page.evaluate(fs.readFileSync(process.env.EVAL, 'utf8')))); if (process.env.SHOT) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOT }); } }   // 시험 한 토막: EVAL=스크립트 [SHOT=사진.png]
  if (mode === 'test') {
    // 0. 던전 넷: 날개 셋엔 저마다 중간보스 하나(눅타르 없음), 둥지엔 눅타르만
    const z0 = await page.evaluate(() => ['nmPit', 'nmBattery', 'nmGallery', 'nightmare'].map(id => __go(id)));
    ok(z0[0].nkb === 'nkBrute' && z0[1].nkb === 'nkGunner' && z0[2].nkb === 'nkKnight' && z0[3].nkb === '' && z0.slice(0, 3).every(r => r.nm === 0) && z0[3].nm === 1, `던전 넷: 불구덩이 우그라스 · 포대 볼그 · 회랑 그노릭 · 둥지 눅타르 (${JSON.stringify(z0)})`);
    // 1. 판이 없으면 둥지는 잠김 · 이번 주 3번(던전 넷이 같이)
    const w0 = await page.evaluate(() => { C.nmWk = null; C.nmRun = null; const g = Nightmare.go('nest'); const a = Nightmare._t.spend(); return { open: Nightmare.nestOpen(), run: !!Nightmare.run(), g, left: Nightmare.left(), a }; });
    ok(!w0.open && !w0.run && w0.g === false && w0.left === 2 && w0.a, `판이 없으면 둥지 잠김·못 들어감 · 도전 1번 쓰면 2/3 (${JSON.stringify(w0)})`);
    // 2. 첫 날개 기사의 회랑: 작은 상자 하나만 (골드·장비·균열 조각 없음) · 깬 날개 1/3 · 보스방 가운데에 다음 날개(포대)로 가는 틈
    const a = await page.evaluate(() => {
      __go('nmGallery'); for (let k = 0; k < 3; k++) __tick(1000 / 60);
      const e = G.enemies.find(q => q.nkb === 'nkKnight'), d0 = G.drops.length, sh = C.riftShards || 0;
      e.hp = 1; killEnemy(e);
      for (let k = 0; k < 60 * 5; k++) __tick(1000 / 60);
      const R = Nightmare._t.RUN(), PT = MAP.nmPortal, room = MAP.keep.rooms.find(r => r.id === 'gallery');
      return { drops: G.drops.length - d0, sh: (C.riftShards || 0) - sh, box: C.bag.filter(it => it && it.base === 'nmbox_s').length, items: C.bag.filter(it => it && !it.box).length, wings: Nightmare.wingsDone(), open: Nightmare.nestOpen(), d: R && R.d, next: Nightmare.nextDun().id, portal: !!PT && Math.hypot(PT.x - room.x, PT.y - room.y) < 1, run: !!Nightmare.run() };
    });
    await page.waitForTimeout(300);
    ok(a.box === 1 && a.drops === 0 && a.sh === 0 && a.items === 0 && a.wings === 1 && !a.open && a.d === 'gallery' && a.next === 'battery' && a.portal && a.run, `기사의 회랑 그노릭(쥐): 작은 상자만 · 깬 날개 1/3 · 보스방 가운데 틈 → 포대 (${JSON.stringify(a)})`);
    // 2-1. 차례를 건너뛸 수 없어요 · 틈을 밟으면 다음 날개로 (도전은 안 써요)
    const skip = await page.evaluate(() => ({ pit: Nightmare.go('pit'), nest: Nightmare.go('nest'), again: Nightmare.go('gallery'), go: !!G.nmGo }));
    ok(!skip.pit && !skip.nest && !skip.again && !skip.go, `차례 건너뛰기·다시 깨기 막힘 (${JSON.stringify(skip)})`);
    const pt = await page.evaluate(() => { const cz = window.changeZone; let to = null; window.changeZone = z => { to = z; G.changing = true; }; const PT = MAP.nmPortal, p = G.player, n0 = Nightmare.left(); p.x = PT.x; p.y = PT.y; G.over = false; for (let k = 0; k < 3; k++) __tick(1000 / 60); window.changeZone = cz; G.changing = false; return { to: to != null ? ZONES[to].id : null, go: G.nmGo, left: Nightmare.left(), n0 }; });
    ok(pt.to === 'nmBattery' && pt.go && pt.left === pt.n0, `틈을 밟으면 포대로 · 도전 그대로 (${JSON.stringify(pt)})`);
    // 3. 포대(총) → 불구덩이(뿔)까지 깨면 둥지가 열려요 (작은 상자 셋) · 마지막 틈은 둥지로
    const a2 = await page.evaluate(() => {
      const r = [];
      for (const [id, b] of [['nmBattery', 'nkGunner'], ['nmPit', 'nkBrute']]) { __go(id); for (let k = 0; k < 3; k++) __tick(1000 / 60); const e = G.enemies.find(q => q.nkb === b); e.hp = 1; killEnemy(e); r.push(Nightmare.nestOpen()); }
      return { r, wings: Nightmare.wingsDone(), box: C.bag.filter(it => it && it.base === 'nmbox_s').length, k: JSON.stringify(C.nmRun.k), next: Nightmare.nextDun().id, left: Nightmare.left(), run: !!Nightmare.run() };
    });
    ok(a2.r[0] === false && a2.r[1] === true && a2.wings === 3 && a2.box === 3 && a2.next === 'nest' && a2.left === 2 && a2.run, `포대 → 불구덩이까지 깨면 둥지가 열림 · 작은 상자 셋 · 다음은 둥지 · 도전은 처음 1번만 (${JSON.stringify(a2)})`);
    // 4. 눅타르: 큰 상자 + 골드·균열 조각, 장비는 바닥에 없음
    const b = await page.evaluate(() => {
      __go('nightmare'); for (let k = 0; k < 3; k++) __tick(1000 / 60);
      const e = G.enemies.find(q => q.nm), d0 = G.drops.length, sh = C.riftShards || 0;
      e.hp = 1; killEnemy(e);
      const nd = G.drops.slice(d0);
      return { box: C.bag.filter(it => it && it.base === 'nmbox_b').length, sh: (C.riftShards || 0) - sh, gear: nd.filter(d => d.item).length, gold: nd.filter(d => d.gold).length };
    });
    ok(b.box === 1 && b.sh === 60 && b.gear === 0 && b.gold > 0, `눅타르: 큰 상자 + 골드·조각 60, 바닥 장비 없음 (${JSON.stringify(b)})`);
    // 5. 둥지를 깨면 판이 끝 — 다음 판은 다시 날개부터 (둥지 잠김)
    const ed = await page.evaluate(() => ({ run: !!Nightmare.run(), done: !!(C.nmRun && C.nmRun.done), open: Nightmare.nestOpen(), wings: Nightmare.wingsDone(), sel: Nightmare.nextDun().id }));
    ok(!ed.run && ed.done && !ed.open && ed.wings === 0, `둥지를 깨면 판 끝: 다음 판은 날개부터·둥지 잠김 (${JSON.stringify(ed)})`);
    // 6. 다음 주엔 다시 3/3 · 판 시간이 지나면 판 끝
    const nw = await page.evaluate(() => { const W = C.nmWk; W.w -= 1; const left = Nightmare.left(); const R = Nightmare._t.newRun(null, true); R.k.pit = 1; R.end = Date.now() - 1; return { left, run: !!Nightmare.run(), wings: Nightmare.wingsDone() }; });
    ok(nw.left === 3 && !nw.run && nw.wings === 0, `다음 주 3/3 · 시간이 지난 판은 끝 (${JSON.stringify(nw)})`);
    // 7. 나가기: 도개교·귀환 앞에서 「정말 나갈까요?」 · 계속/Esc면 그대로 · 나가면 이번 도전 끝(이어 하기 없음)
    const lv = await page.evaluate(() => {
      C.nmWk = null; C.nmRun = null; Nightmare._t.spend(); __go('nmGallery'); for (let k = 0; k < 3; k++) __tick(1000 / 60);
      const p = G.player, ex = MAP.exits.find(e => e.to === 'town'), r = {};
      const onExit = () => { p.x = ex.x; p.y = ex.y; G.exitCd = 0; for (let k = 0; k < 3; k++) __tick(1000 / 60); };
      onExit(); r.ask = !!document.getElementById('nmleave') && !G.changing && !!MAP.nm; r.back = Math.hypot(p.x - ex.x, p.y - ex.y) > 1.6;
      document.querySelector('#nmleave [data-k=stay]').click(); r.stay = !document.getElementById('nmleave') && !G.changing;
      onExit(); dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); r.esc = !document.getElementById('nmleave') && !document.getElementById('menu').classList.contains('open');
      p.x = ex.x + 6; p.y = ex.y; startRecall(); r.recallAsk = !!document.getElementById('nmleave') && !p.recallOn;
      document.querySelector('#nmleave [data-k=go]').click(); r.recallOn = !!p.recallOn; cancelRecall();
      r.left0 = Nightmare.left(); r.runIn = !!Nightmare.run();
      onExit(); document.querySelector('#nmleave [data-k=go]').click(); r.changing = !!G.changing;
      return r;
    });
    await page.waitForFunction(() => { __tick(1000 / 60); return MAP.town && !G.changing; }, null, { timeout: 60000, polling: 30 });
    const lv2 = await page.evaluate(() => { for (let k = 0; k < 5; k++) __tick(1000 / 60); return { town: !!MAP.town, run: !!Nightmare.run(), done: !!(C.nmRun && C.nmRun.done), left: Nightmare.left(), go: Nightmare.go('battery') }; });
    ok(lv.ask && lv.back && lv.stay && lv.esc && lv.recallAsk && lv.recallOn && lv.runIn && lv.changing, `도개교·귀환: 먼저 물어봄 · 계속/Esc면 그대로 (${JSON.stringify(lv)})`);
    ok(lv2.town && !lv2.run && lv2.done && lv2.left === lv.left0 && lv2.go === false, `나가면 이번 도전 끝 · 도전은 돌아오지 않음 · 이어 하기 없음 (${JSON.stringify(lv2)})`);
    // 3. 상자는 2×2 · 설명 카드 · 팔기/버리기/분해 막힘
    const c = await page.evaluate(() => {
      for (let k = 0; k < C.bag.length; k++) if (C.bag[k] && C.bag[k].base === 'nmbox_s' && C.bag.filter(x => x && x.base === 'nmbox_s').length > 1) C.bag[k] = null;   // 작은 상자는 하나만 남겨요(아래 '7개 늘어남' 셈)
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
