// 전설 별 갈고리 하나씩(헤드리스 훈련장, 12/19): node tools/legend/unit.js — 능력치 옵션·막기·버티는 몸·가시·피로 쓰는 주문·주사위·일격필살·대검·그림자 걸음·오래 타는 불꽃·뼈 부수기·처형인·무기 별자리·예전 점수 돌려주기
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const srv = http.createServer((req, rsp) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; } rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp); });
srv.listen(0, async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript(() => { const si = window.setInterval; window.setInterval = (f, ms, ...a) => (typeof f === 'function' && /dummies\(\)/.test(String(f))) ? 0 : si(f, ms, ...a); });
  const errs = []; page.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await page.goto(`http://127.0.0.1:${srv.address().port}/train.html`, { timeout: 120000 });
  await page.waitForFunction(() => typeof G !== 'undefined' && G.player && !G.changing, null, { timeout: 60000 }); await page.waitForTimeout(800);
  const r = await page.evaluate(async () => {
    const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    TRAINING.god = false; TRAINING.n = 0; G.enemies = [];
    const set = (nodes, wpn, off) => { C.level = 60; C.para = { lv: 100, xp: 0, v: 2, seen: 1, pts: {}, nodes }; if (wpn) { C.equip.main = makeItem(wpn, 3, 60); C.equip.off = off ? makeItem(off, 3, 60) : null; } ST = computeStats(); };
    const W = k => Object.keys(BASES).filter(x => BASES[x].kind === k && BASES[x].region !== 99 && !BASES[x].uq).pop();
    const SH = Object.keys(BASES).find(k => BASES[k].slot === 'off' && !BASES[k].kind && BASES[k].region !== 99);
    const p = G.player, spawn = (dx, dy) => { spawnEnemy('wolf', p.x + dx, p.y + dy, 30); const e = G.enemies[G.enemies.length - 1]; e.awake = true; e.maxHp = e.hp = 1e6; return e; };
    // 0 능력치: 피로 쓰는 주문 체력 +25%, 원소 순환 공격력 −15, 넓은 손 sarea +12
    set([], W('slash')); const hp0 = ST.maxHp, atk0 = ST.atk, blk0 = ST.block;
    set(['gr.lf.10', 'mi.el.10', 'lu.sp.3', 'gr.sh.10', 'cr.vt.10'], W('slash')); out.stats = { hp: [hp0, ST.maxHp], atk: [atk0, ST.atk], block: [blk0, ST.block], sarea: ST.sarea, crit: ST.crit, critMul: ST.critMul, move: ST.move };
    // 1 막기: 되받아치기·방패 벽·기사의 검술
    set(['gr.sh.3', 'w.shield.6', 'w.slash.6'], W('slash'), SH); const A = spawn(1.2, 0); G.atkE = A; const sv = ST.block; ST.block = 100; p.iframe = 0; p.barrier = 0; p.barrierT = 0;
    const ahp = A.hp; hurtPlayer(50, A.x, A.y, 30, false); ST.block = sv; G.atkE = null;
    out.block = { barrier: Math.round(p.barrier), emp: p.emp && p.emp.k, riposteDmg: ahp - A.hp };
    // 2 버티는 몸·가시 갑옷
    set(['gr.g', 'gr.sh.c1.3'], W('slash')); G.over = false; p.hp = ST.maxHp * .2; const a2 = A.hp; Legend.afterHurt(100, A); G.atkE = null; await wait(80);
    out.hold = { hp: Math.round(p.hp), holdT: +(p.lgHoldT || 0).toFixed(2), thorns: a2 - A.hp, info: !!BUFF_INFO.lgHoldT };
    p.hp = ST.maxHp;
    // 3 피로 쓰는 주문: 체력으로
    set(['gr.lf.10'], W('staff')); const sk = SKILL_LIST.find(s => s.w === 'staff' && !s.passive); skillState().ranks[sk.id] = 5; G.cds = {}; p.mp = ST.maxMp; p.hp = ST.maxHp; const mp1 = p.mp, hp1 = p.hp; p.lockT = 0;
    const ok = castSkill(sk.id); out.blood = { ok: ok !== false, mp: [mp1, p.mp], hp: [Math.round(hp1), Math.round(p.hp)] };
    // 4 주사위·일격필살
    set(['lu.hn.10'], W('slash')); let c = 0, big = 0; for (let i = 0; i < 400; i++) { if (Legend.crit(A, 50, false, false)) c++; if (Legend.dmgK(A, null) > 2) big++; } out.dice = { crits: c, big, crit: ST.crit };
    set(['cr.vt.10'], W('slash')); out.oneShot = { crit: ST.crit, mul: ST.critMul };
    // 5 대검: 모아 치기 범위
    set(['w.cleave.6'], W('cleave')); out.cleave = { R: Legend.chargeR() }; const e5 = spawn(1, 1); Legend.chargeHit(e5); out.cleave.stun = +(e5.stun || 0).toFixed(2);
    set(['w.cleave.6'], W('slash')); out.cleave.otherWeapon = Legend.chargeR();
    // 6 그림자 걸음: 구르면 다음 스킬 마나 0
    set(['b.cl.4'], W('staff')); p.rollCd = 0; p.roll = 0; Legend.onRoll(); await wait(100); out.shadow = { freeT: +(p.lgFreeT || 0).toFixed(2), cost: manaCost(sk.id) };
    // 7 오래 타는 불꽃: 장판이 끝날 때 터짐
    set(['lu.sp.c1.3'], W('staff')); const e7 = spawn(.5, .5); const h7 = e7.hp; G.fields = G.fields || []; G.fields.push({ x: e7.x, y: e7.y, r: 2, t: .02, T: 3, col: [255, 160, 80] }); await wait(200); out.longBurn = { dmg: h7 - e7.hp };
    // 8 뼈 부수기: 그로기 +2초
    set(['mi.ex.3'], W('slash')); const e8 = spawn(2, 0); e8.type = 'elite'; e8.state = 'groggy'; e8.t = 4; await wait(60); out.bone = { t: +e8.t.toFixed(2) };
    // 9 처형인 배율
    set(['mi.ex.10'], W('slash')); const e9 = spawn(3, 0); e9.hp = e9.maxHp * .2; out.exec = { low: Legend.dmgK(e9, null) }; e9.hp = e9.maxHp; out.exec.high = Legend.dmgK(e9, null);
    // 10 무기 별자리: 다른 무기면 꺼짐
    set(['w.shoot.6'], W('slash')); out.wOff = { proj: ST.proj, has: Legend.has('wShoot') }; set(['w.shoot.6'], W('shoot')); out.wOn = { proj: ST.proj, pierce: ST.pierce, has: Legend.has('wShoot') };
    // 11 이전: 예전 점수 돌려주기
    const cc = { level: 60, para: { lv: 140, xp: 5, pts: { might: 50, grit: 40, craft: 20, luck: 10 } } }; migrateLegend(cc); out.mig = { lv: cc.para.lv, mig: cc.para.mig, v: cc.para.v, lgMig: cc.lgMig };
    G.enemies = [];
    return out;
  });
  console.log(JSON.stringify(r, null, 1)); console.log('errors', errs);
  await b.close(); srv.close(); });
