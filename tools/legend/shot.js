// 전설 성좌 사진(헤드리스 훈련장, 12/19): node tools/legend/shot.js 폴더 [pc,iphone,se,pixel,galaxy,pc1366,pc720]
//   화면 전체를 덮는 전설 성좌 창(L): 55레벨(잠김) → 60레벨·전설 40·예전 점수 37 돌려받음 → 안내 창 → 판 → 두 별까지 길 찍기 → (PC) 올린 툴팁·(폰) 고른 별 → 적용 → 가방·능력치 창
//   창 안 넘침(over: 화면 밖으로 나간 요소)·오른쪽 칸 크기·판 투영 중심을 찍음
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const VIEWS = { pc: { viewport: { width: 1920, height: 1080 } }, pc720: { viewport: { width: 1280, height: 720 } }, pc1366: { viewport: { width: 1366, height: 768 } },
  iphone: devices['iPhone 13 landscape'], se: devices['iPhone SE landscape'], pixel: devices['Pixel 7 landscape'], galaxy: { viewport: { width: 915, height: 412 }, deviceScaleFactor: 3.5, isMobile: true, hasTouch: true } };
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
const over = sel => { const bx = document.querySelector(sel); if (!bx) return -1; let n = 0; for (const el of bx.querySelectorAll('*')) { const q = el.getBoundingClientRect(); if (q.width && (q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.left < -1 || q.top < -1)) n++; } return n; };
srv.listen(0, async () => {
  const out = process.argv[2], vs = (process.argv[3] || 'pc,iphone').split(','); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const v of vs) {
    const ctx = await b.newContext({ ...VIEWS[v], deviceScaleFactor: VIEWS[v].deviceScaleFactor || 1 });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' | '))); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`, { timeout: 120000 });
    await page.waitForFunction(() => typeof G !== 'undefined' && G.player && !G.changing, null, { timeout: 60000 });
    await page.waitForTimeout(1200); await page.addStyleTag({ content: '#train{display:none!important}' }); await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.display = 'none'; });
    const ov = String(over);
    // 잠김(55레벨): 판은 둘러보기·고르기만
    await page.evaluate(() => { C.level = 55; C.para = { lv: 0, xp: 0, v: 2, nodes: [], pts: {} }; ST = computeStats(); toggleLegend(true); Legend.pick('mi.ex.3'); });
    await page.waitForTimeout(500);
    console.log(v, 'locked', JSON.stringify(await page.evaluate(o => ({ lock: Legend.locked, pend: Legend.pendN(), over: eval(o)('#legend') }), ov)));
    await page.screenshot({ path: `${out}/${v}-0locked.png` });
    await page.evaluate(() => toggleLegend(false));
    // 60레벨: 처음 열면 안내 창
    await page.evaluate(() => { C.level = 60; C.para = { lv: 40, xp: 1234, v: 2, nodes: [], pts: {}, mig: 37 }; ST = computeStats(); Legend.view.c = null; toggleLegend(true); });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${v}-1intro.png` });
    await page.evaluate(() => { document.querySelector('#lgintro .lgo').click(); });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/${v}-2board.png` });
    await page.evaluate(() => { Legend.pick('mi.ex.3'); Legend.pick('cr.vt.c1.3'); });
    await page.waitForTimeout(300);
    const m = await page.evaluate(o => { const sd = document.querySelector('#legend .lgside').getBoundingClientRect();
      return { side: [Math.round(sd.width), Math.round(sd.height)], over: eval(o)('#legend'), pend: Legend.pendN(), left: Legend.left(), cp: combatPower().cp, paused: G.paused }; }, ov);
    console.log(v, JSON.stringify(m));
    await page.screenshot({ path: `${out}/${v}-3pend.png` });
    if (!VIEWS[v].isMobile) { // 올리면 툴팁
      const at = await page.evaluate(() => { const n = Legend.BY['mi.s4'], cv = document.querySelector('#legend .lgcv').getBoundingClientRect(), V = Legend.view, side = document.querySelector('#legend .lgside'), top = document.querySelector('#legend .lgtop').offsetHeight;
        const cx = Math.round(side.offsetLeft / 2), cy = Math.round(top + (cv.height - top) / 2); return { x: cv.left + cx + (n.x - V.x) * V.z, y: cv.top + cy + (n.y - V.y) * V.z }; });
      await page.mouse.move(at.x, at.y); await page.waitForTimeout(250);
      await page.screenshot({ path: `${out}/${v}-4tip.png` });
    } else {
      await page.evaluate(() => { Legend.pick('lu.hn.3'); }); await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}/${v}-4sel.png` });
    }
    await page.evaluate(() => Legend.applyNow()); await page.waitForTimeout(450);
    const m2 = await page.evaluate(() => ({ nodes: C.para.nodes.length, left: Legend.left(), on: Legend.on, crit: ST.crit, cp: combatPower().cp }));
    console.log(v, 'applied', JSON.stringify(m2));
    await page.screenshot({ path: `${out}/${v}-5applied.png` });
    // 가방·능력치 창 (따로 여는 창)
    await page.evaluate(() => toggleStats(true)); await page.waitForTimeout(400);
    console.log(v, 'stats', JSON.stringify(await page.evaluate(o => ({ lg: !!document.querySelector('#legend.open'), over: eval(o)('#stats') }), ov)));
    await page.screenshot({ path: `${out}/${v}-6stats.png` });
    await page.evaluate(() => toggleInv(true)); await page.waitForTimeout(400);
    console.log(v, 'inv', JSON.stringify(await page.evaluate(o => ({ stats: statsOpen, over: eval(o)('#inv') }), ov)), errs.slice(0, 4));
    await page.screenshot({ path: `${out}/${v}-7inv.png` });
    await page.close(); await ctx.close();
  }
  await b.close(); srv.close(); });
