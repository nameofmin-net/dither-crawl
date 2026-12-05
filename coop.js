'use strict';
/* ---------- 균열 2인 협동 (12/5) ----------
   균열에서만 둘이 같이 해요. 마을 균열 입구 창의 「친구와 같이」에서 방장이 방을 만들면 4글자 코드가 나오고, 친구는 제 마을의
   균열 입구 창에서 코드로 참가해요. 둘 사이는 WebRTC DataChannel로 직접 잇고(ev: 순서·도착 보장, st: 빠른 스냅샷),
   파이어베이스(Firestore, cloud.js와 같은 프로젝트)는 방 코드와 연결 신호(SDP)를 주고받는 데만 써요: rooms/{코드} { host, offer, guest, answer, at }.
   로그인: 익명 로그인(콘솔에서 켜 둬야 함) → 안 되면 cloud.js의 구글 계정 토큰.

   세상은 방장 쪽이 돌려요(몹 AI·보스·드롭·상자·층). 친구 쪽 몹은 거울(e.net): AI 없이 방장이 보내는 자리·상태를 따라 그리고,
   친구가 때린 피해는 'hit'로 방장에게 보내 방장이 깎고(거울 체력은 미리 깎아 보이고 스냅샷이 맞춤), 죽음은 방장이 'die'로 알려 줘요.
   몹이 친구를 노릴 땐(가까운 쪽) 그 몹의 틱 동안만 G.player를 친구 거울(P.M)로 바꿔 끼워 기존 AI를 그대로 돌리고, 그 안에서 hurtPlayer가
   불리면 'hurt'로 친구에게 넘겨 친구가 제 방어도로 맞아요. 투사체(포자·구슬·화살)·보스 대표기(sigs)는 생길 때 친구에게 복사해 친구 쪽에서
   제 캐릭터와 판정해요. 둘 다 경험치는 전부(killEnemy를 양쪽이 돌림), 골드·아이템은 줍는 사람, 조각·최고층은 둘 다.

   친구가 쓴 평타·모아 치기·스킬은 'act' 신호 하나(무엇을·어느 쪽으로)만 보내고, 받는 쪽이 '그림자 세계'에서 같은 game.js 코드로 다시 돌려 그려요
   (친구 거울 = 주인공, 친구 캐릭터로 바꿔 끼움, 화살·칼자국·지대·XFX 같은 주인공 몫 목록은 따로, 몹은 그림자 사본, COOP_GH 동안 피해·죽음·드롭·글 없음).
   그래서 몸짓(휘두르기·도약·몸짓 박자·활 자세…)은 자세 신호에서 빼고 그림자 세계가 돌려요. 즉사기는 방장이 'doom'(보스·씨앗·노리는 사람)으로 알리고 둘이 같은 바닥을 그려
   저마다 제 캐릭터만 판정해요.
   game.js 갈고리(window.Coop이 있을 때만): update 몹 루프(target·mobTick), hurtPlayer(거울이면 넘김), dealDamage(hitInfo·onHit), killEnemy(거울은 방장이 알릴 때만),
   dropAt(친구는 안 만듦·방장은 알림), pickUp(pick), openChest(chest), startRift(riftStart), changeZone(zoneChange·zoneReady), 출구(exit), draw(draw), drawLabels(label),
   renderRift(panel·riftBestNow·riftLv0), deathUI(deathNote), frame(tick), attack·holdRelease·castSkill(act), draw(drawFx: 그림자 세계 그림). doom.js(doomStart·doomEnd·me).
   도감은 안 읽음. 시험: window.COOP_TEST { auth } + 가짜 Firestore(page.route), node tools/coop/test.js. */
(() => {
  if (window.GALLERY) return;
  const CFG = { apiKey: 'AIzaSyCr5IoT4xZyDn7Afgz__SekS48zeS4SpQ8', authDomain: 'dither-66e05.firebaseapp.com', projectId: 'dither-66e05', storageBucket: 'dither-66e05.firebasestorage.app', messagingSenderId: '1081100484653', appId: '1:1081100484653:web:80cdd6a768981adaa778a4' };
  const DOCS = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents`;
  const TST = window.COOP_TEST || null;
  const HOST_OK = ['nameofmin-net.github.io', 'localhost', '127.0.0.1'].includes(location.hostname) || !!TST;
  const COOP_HP = 3;            // 둘일 때 몹 체력(12/5 사용자: 1.6 → 3배)
  const REVIVE_T = 10;          // 죽은 뒤 친구 옆에서 일어나기까지
  const POSE_MS = 50, SNAP_MS = 100, PING_MS = 1000, DROP_MS = 6000, LINK_MS = 15000;
  const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const $ = id => document.getElementById(id);
  const hyp = Math.hypot;
  const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185307179586; while (d < -Math.PI) d += 6.283185307179586; return d; };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const prim = o => { if (!o || typeof o !== 'object') return o; const r = {}; for (const k in o) { const v = o[k], t = typeof v; if (k[0] === '_') continue; if (t === 'number' ? isFinite(v) : t === 'string' || t === 'boolean' || v === null) r[k] = v; } return r; };

  // ---- 상태 ----
  const S = { on: false, host: false, guest: false, state: 'idle', code: '', note: '', synced: false, hostReady: false, zone: null };
  let AUTH = null, pc = null, chEv = null, chSt = null, P = null, pollT = 0, linkT = 0, lastRx = 0, cancelled = false;
  let lastTick = 0, poseT = 0, snapT = 0, pingT = 0, hudT = 0, lastPose = {}, HITQ = [], FXQ = [], deadAt = 0, deadSent = false, exitT = 0, heldOn = false, sigT = 0, sigC = '';

  // ---- 로그인 토큰 ----
  async function auth() {
    if (AUTH) return AUTH;
    if (TST && TST.auth) return AUTH = await TST.auth();
    try {
      const A = await import('./vendor/firebase/firebase-app.js'), FA = await import('./vendor/firebase/firebase-auth.js');
      const app = A.getApps().find(a => a.name === 'coop') || A.initializeApp(CFG, 'coop'), au = FA.getAuth(app);
      let u = au.currentUser || await new Promise(res => { const off = FA.onAuthStateChanged(au, x => { off(); res(x); }); });
      if (!u) u = (await FA.signInAnonymously(au)).user;
      return AUTH = { uid: u.uid, token: await u.getIdToken(), anon: true };
    } catch (e) {
      const g = window.Cloud && await Cloud.idToken().catch(() => null);
      if (g) return AUTH = g;
      const c = e && e.code || '';
      throw new Error(c === 'auth/admin-restricted-operation' || c === 'auth/operation-not-allowed' ? '익명 로그인이 꺼져 있어요 · 메뉴에서 구글 로그인을 한 뒤 다시 눌러 주세요' : c === 'auth/network-request-failed' ? '인터넷 연결을 확인해 주세요' : '로그인하지 못했어요' + (c ? ` (${String(c).replace('auth/', '')})` : ''));
    }
  }
  // ---- Firestore REST: rooms/{code} ----
  async function fsReq(method, path, body) {
    const r = await fetch(DOCS + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + AUTH.token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || ('HTTP ' + r.status)), { status: r.status });
    return j;
  }
  const fields = o => { const f = {}; for (const k in o) f[k] = typeof o[k] === 'number' ? { integerValue: String(o[k]) } : { stringValue: String(o[k]) }; return { fields: f }; };
  const unfield = d => { const o = {}; for (const k in (d && d.fields) || {}) { const v = d.fields[k]; o[k] = v.stringValue != null ? v.stringValue : v.integerValue != null ? +v.integerValue : null; } return o; };
  const roomCreate = (code, o) => fsReq('POST', `/rooms?documentId=${code}`, fields(o));
  const roomGet = async code => { const d = await fsReq('GET', `/rooms/${code}`); return d ? unfield(d) : null; };
  const roomPatch = (code, o) => fsReq('PATCH', `/rooms/${code}?currentDocument.exists=true&` + Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&'), fields(o));
  const roomDel = code => fsReq('DELETE', `/rooms/${code}`).catch(() => null);
  const failMsg = e => e && e.status === 403 ? '파이어베이스 규칙에 rooms가 없어요 · 콘솔에서 규칙을 더해 주세요' : e && e.status === 409 ? '같은 코드의 방이 있어요' : (e && e.message) || '연결하지 못했어요';

  // ---- WebRTC ----
  function makePc() {
    const c = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] });
    c.onconnectionstatechange = () => { if (c !== pc) return; if (c.connectionState === 'failed' || c.connectionState === 'closed') lost('연결이 끊겼어요'); };
    return c;
  }
  const gather = c => new Promise(res => { if (c.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 2500); c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  function wire(ch) {
    ch.binaryType = 'arraybuffer';
    ch.onopen = () => { if (chEv && chSt && chEv.readyState === 'open' && chSt.readyState === 'open' && !S.on) connected(); };
    ch.onmessage = ev => { lastRx = performance.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; } try { onMsg(m); } catch (e) { console.warn('coop', e); } };
    ch.onclose = () => { if (S.on) lost('연결이 끊겼어요'); };
  }
  const send = (m, fast) => { const ch = fast ? chSt : chEv; if (!ch || ch.readyState !== 'open') return; try { ch.send(JSON.stringify(m)); } catch (e) { /* 꽉 참 */ } };
  const newCode = () => { let s = ''; for (let k = 0; k < 4; k++) s += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return s; };

  // 방 만들기(방장): offer를 방 문서에 쓰고 친구의 answer를 기다려요
  async function make() {
    if (S.state !== 'idle' || !HOST_OK) return;
    cancelled = false; S.note = ''; S.state = 'auth'; render();
    try {
      await auth();
      if (cancelled) return;
      pc = makePc(); chEv = pc.createDataChannel('ev', { ordered: true }); chSt = pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 }); wire(chEv); wire(chSt);
      await pc.setLocalDescription(await pc.createOffer()); await gather(pc);
      if (cancelled) return;
      let code = '';
      for (let k = 0; k < 6 && !code; k++) { const c = newCode(); try { await roomCreate(c, { host: AUTH.uid, offer: pc.localDescription.sdp, at: Date.now() }); code = c; } catch (e) { if (e.status !== 409) throw e; } }
      if (!code) throw new Error('방 코드를 만들지 못했어요');
      S.code = code; S.state = 'wait'; S.host = true; render();
      clearInterval(pollT);
      pollT = setInterval(async () => {
        if (S.state !== 'wait') { clearInterval(pollT); return; }
        try { const r = await roomGet(code); if (r && r.answer && S.state === 'wait') { clearInterval(pollT); S.state = 'link'; render(); await pc.setRemoteDescription({ type: 'answer', sdp: r.answer }); linkWatch(); } }
        catch (e) { /* 다음에 */ }
      }, 600);
    } catch (e) { fail(failMsg(e)); }
  }
  // 코드로 참가(친구)
  async function join(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/I/g, '1');
    if (S.state !== 'idle' || !HOST_OK) return;
    if (code.length !== 4) { S.note = '코드 4글자를 넣어 주세요'; render(); return; }
    cancelled = false; S.note = ''; S.state = 'auth'; S.code = code; render();
    try {
      await auth();
      if (cancelled) return;
      const r = await roomGet(code);
      if (!r || !r.offer) throw new Error('그런 방이 없어요 · 코드를 다시 확인해 주세요');
      if (r.guest && r.guest !== AUTH.uid) throw new Error('그 방은 이미 찼어요');
      if (Date.now() - (r.at || 0) > 30 * 60000) throw new Error('오래된 방이에요 · 방장이 다시 만들어 주세요');
      pc = makePc(); pc.ondatachannel = ev => { const ch = ev.channel; if (ch.label === 'ev') chEv = ch; else if (ch.label === 'st') chSt = ch; wire(ch); };
      await pc.setRemoteDescription({ type: 'offer', sdp: r.offer });
      await pc.setLocalDescription(await pc.createAnswer()); await gather(pc);
      if (cancelled) return;
      await roomPatch(code, { guest: AUTH.uid, answer: pc.localDescription.sdp });
      S.state = 'link'; S.guest = true; render(); linkWatch();
    } catch (e) { fail(failMsg(e)); }
  }
  function linkWatch() { clearTimeout(linkT); linkT = setTimeout(() => { if (!S.on && S.state === 'link') fail('연결이 되지 않았어요 · 같은 와이파이나 PC에서 다시 해 보세요 (모바일 데이터는 막힐 때가 있어요)'); }, LINK_MS); }
  function fail(msg) { teardown(); S.note = msg; render(); }
  function cancel() { cancelled = true; if (S.host && S.code) roomDel(S.code); teardown(); S.note = ''; render(); }
  function teardown() {
    clearInterval(pollT); clearTimeout(linkT);
    try { if (chEv) chEv.close(); } catch (e) {} try { if (chSt) chSt.close(); } catch (e) {} try { if (pc) pc.close(); } catch (e) {}
    pc = chEv = chSt = null; ghReset(); NI.clear(); P = null; HITQ = []; FXQ = []; lastPose = {}; heldOn = false;
    const wasOn = S.on; Object.assign(S, { on: false, host: false, guest: false, state: 'idle', code: '', synced: false, hostReady: false });
    if (wasOn) hud();
  }
  function connected() {
    clearTimeout(linkT); S.on = true; S.state = 'on'; S.note = ''; lastRx = performance.now();
    P = { name: '친구', lvl: 1, best: 0, C: null, ST: null, M: mirror(), dead: false, ready: false, floor: -1, hp: 1, mhp: 1 };
    if (S.host) roomDel(S.code);
    send({ t: 'hi', ...hello() });
    render(); hud(); try { sound('level'); } catch (e) {}
    try { toast(S.host ? `친구가 들어왔어요<small>균열 층을 고르면 같이 들어가요</small>` : `방에 들어왔어요<small>방장이 균열 층을 고르면 같이 들어가요</small>`, 3); } catch (e) {}
  }
  function lost(msg) {
    if (!S.on) return;
    const guest = S.guest, inRift = !!(G.rift && typeof MAP !== 'undefined' && MAP && !MAP.town);
    teardown(); S.note = msg; render();
    try { toast(`${msg}<small>${guest && inRift ? '마을로 돌아가요' : '혼자서 이어 가요'}</small>`, 3); } catch (e) {}
    if (guest && inRift && !G.changing) { G.rift = null; G.over = false; changeZone(-1, 'start'); }
  }
  // 친구에게 보내는 나: 이름·레벨·최고층·그리는 데 필요한 캐릭터(가방·창고·기록은 뺌)
  function hello() {
    const c = {}; for (const k in C) if (!['bag', 'stash', 'stashTabs', 'opened', 'found', 'bagLost', 'quests', 'ach', 'seeds', 'met', 'tut', 'story'].includes(k)) c[k] = C[k];
    return { name: C.name || '모험가', lvl: C.level | 0, best: C.riftBest | 0, C: c };
  }
  function mirror() {
    return { net: true, x: 0, y: 0, vx: 0, vy: 0, yaw: 0, hp: 1, maxHp: 1, walk: 0, atk: 0, at: 0, atkDir: 1, atkCd: 0, hitSet: new Set(), queued: false, offTurn: false, shot: false,
      roll: 0, rollCd: 0, rx: 0, ry: 0, iframe: 0, hurt: 0, heal: 0, goto: null, slow: 0, act: null, dash: null, hold: null, gaitK: 0, runK: 0, gaitS: 1, gaitV: 0, stepRel: 0, veilT: 0, decoyT: 0, combatT: 9, lockT: 0, _tx: null, _ty: null, _tyaw: 0 };
  }

  // ---- 메시지 ----
  function onMsg(m) {
    if (!P) return;   // 끊은 뒤에 늦게 온 꾸러미
    switch (m.t) {
      case 'ping': return;
      case 'act': if (GH.q.length < 40) GH.q.push({ ...m, _at: performance.now() }); return;   // 친구가 쓴 평타·스킬: 다음 프레임에 그림자 세계에서
      case 'hi': {   // 상대 캐릭터: 능력치는 그 캐릭터로 바꿔 끼워 계산 (camp.js swap처럼)
        P.name = m.name; P.lvl = m.lvl; P.best = m.best; P.C = m.C;
        const C0 = C, ST0 = ST; C = P.C; try { P.ST = computeStats(); } catch (e) { P.ST = ST0; } finally { C = C0; ST = ST0; }
        P.M.maxHp = P.ST ? P.ST.maxHp : 1; P.M.hp = P.M.maxHp; render(); hud(); return;
      }
      case 'p': {   // 자세
        const M = P.M; if (M._tx == null || hyp(m.x - M.x, m.y - M.y) > 4) { M.x = m.x; M.y = m.y; }
        M._tx = m.x; M._ty = m.y; M._tyaw = m.yaw; P.hp = m.hp; P.mhp = m.mhp; M.hp = m.hp; M.maxHp = m.mhp;
        if (m.f) for (const k in m.f) M[k] = m.f[k];
        return;
      }
      case 'dead': P.dead = true; P.M.dead = true; P.M.hp = 0; hud(); return;
      case 'alive': P.dead = false; P.M.dead = false; if (m.x != null) { P.M.x = P.M._tx = m.x; P.M.y = P.M._ty = m.y; } hud(); return;
      case 'leave': lost(`${P.name}이(가) 나갔어요`); return;
      case 'end': lost(`방장이 균열을 떠났어요`); return;
      // ---- 층 ----
      case 'rift': if (S.guest) guestRift(m.R); return;
      case 'ready': if (S.host) { P.ready = true; P.floor = m.depth; if (S.hostReady) sendRoster(); } return;
      case 'roster': if (S.guest) takeRoster(m); return;
      case 'spawn': if (S.guest) for (const en of m.E) spawnFrom(en); return;
      case 'm': if (S.guest) takeSnap(m); return;
      case 'gone': if (S.guest) { const U = new Set(m.U); G.enemies = G.enemies.filter(e => !e.net || !U.has(e.uid)); } return;
      case 'die': if (S.guest) { const e = byUid(m.u); if (e) { e.netDie = true; e.lastHit = m.lh ? { ...m.lh, t: G.time } : e.lastHit; e.hp = 0; e.x = e._tx ?? e.x; e.y = e._ty ?? e.y; killEnemy(e); } } return;
      case 'hit': if (S.host) for (const h of m.H) applyHit(h); return;
      case 'fx': if (S.guest) for (const [u, d, crit, h] of m.H) { const e = byUid(u); if (!e || !alive(e)) continue; { const pend = Math.max(0, (e._hpL ?? e.hp) - e.hp), base = h != null ? h : (e._hpL ?? e.hp) - d; e._hpL = base; e.hp = base - pend; } e.flash = .1; e.squash = .14; addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), d, crit ? SIGNAL : WHITE, crit); try { hitPfx(e, crit, null); } catch (err) {} } return;
      case 'hurt': if (S.guest) { const A = m.u != null ? byUid(m.u) : null; G.atkE = A && alive(A) ? A : null; try { hurtPlayer(m.raw, m.fx, m.fy, m.lvl, m.strong, m.src); } finally { G.atkE = null; } } return;
      case 'proj': if (S.guest) { for (const l of m.L || []) G.lobs.push(l); for (const o of m.O || []) G.orbs.push(o); for (const a of m.A || []) G.foeArrows.push(a); } return;
      case 'sig': if (S.guest) { G.sigs = G.sigs || []; for (const g of m.S) G.sigs.push(g); } return;
      case 'doom': if (S.guest && window.Doom) Doom.netStart(byUid(m.u), m); return;   // 즉사기: 같은 바닥을 그리고 나만 판정
      case 'doomx': if (S.guest && window.Doom) Doom.netEnd(byUid(m.u), m.why); return;
      // ---- 드롭·상자·출구 ----
      case 'drop': if (S.guest) G.drops.push({ ...m.d, net: true }); return;
      case 'take': if (S.host) { const d = G.drops.find(x => x.id === m.id); if (d) { G.drops = G.drops.filter(x => x !== d); send({ t: 'took', id: m.id, who: 'g' }); } } return;
      case 'took': if (S.guest) { const d = G.drops.find(x => x.id === m.id); if (!d) return; if (m.who === 'g') { d.mine = true; if (pickUp(d) === false) G.drops.push(d); } else G.drops = G.drops.filter(x => x !== d); } return;
      case 'chest': { const c = (G.chests || []).find(x => x.i === m.i); if (!c || c.open) return; c.net = true; openChest(c); return; }
      case 'exit': if (S.host && G.rift && G.rift.cleared && !G.changing) startRift(G.rift.depth + 1); return;
    }
  }
  const byUid = u => G.enemies.find(e => e.uid === u), NI = new Map();   // NI: 친구 쪽, 방장이 붙인 짧은 번호 → 몹

  // ---- 층: 방장이 정하고 친구가 따라 들어와요 ----
  function riftStart(R) { if (!S.on || !S.host) return; S.synced = false; S.hostReady = false; if (P) P.ready = false; send({ t: 'rift', R: { depth: R.depth, z: R.z, seed: R.seed, L: R.L, mods: R.mods.slice(), cleared: false } }); }
  function guestRift(R) {
    if (G.changing) { setTimeout(() => guestRift(R), 200); return; }
    S.synced = false;
    try { if (typeof townOpen !== 'undefined' && townOpen) closeTown(); } catch (e) {}
    try { const d = $('deathui'); if (d) d.remove(); } catch (e) {}
    G.over = false; deadSent = false; deadAt = 0;
    G.rift = { depth: R.depth, z: R.z, seed: R.seed, L: R.L, mods: R.mods.slice(), cleared: false };
    const txt = R.mods.map(id => RIFT_MODS.find(m => m.id === id)).filter(Boolean).map(m => `${m.bad ? '▼' : '▲'} ${m.n}(${m.d})`).join(' · ');
    changeZone(R.z, 'start', `균열 ${R.depth}층 · 같이<small>몬스터 Lv ${R.L} · ${txt}</small>`);
    try { sound('gate'); } catch (e) {}
  }
  function zoneChange(z) {   // changeZone 맨 앞: 균열 층 사이 이동이면 그대로, 마을·다른 곳으로 가면 방을 떠나요
    if (!S.on) return;
    if (G.rift && G.rift.z === z && z >= 0) return;
    if (S.host) { send({ t: 'end' }); try { toast('협동이 끝났어요<small>친구는 마을로 돌아가요</small>', 2.5); } catch (e) {} }
    else send({ t: 'leave' });
    teardown(); render();
  }
  function zoneReady(z) {   // changeZone 끝
    S.zone = z; ghReset();
    if (!S.on || !G.rift || G.rift.z !== z) return;
    if (S.host) { for (const e of G.enemies) coopHp(e); S.hostReady = true; if (P.ready) sendRoster(); }
    else { G.enemies = G.enemies.filter(e => e.yard); G.drops = []; G.merch = null; G.curse = null; G.lobs = []; G.orbs = []; G.foeArrows = []; G.sigs = []; send({ t: 'ready', depth: G.rift.depth }); }
  }
  const coopHp = e => { if (e._coHp || e.yard) return; e._coHp = 1; const k = e.hp / e.maxHp; e.maxHp = Math.round(e.maxHp * COOP_HP); e.hp = Math.round(e.maxHp * k); };   // 둘일 때 몹 체력(보스·수호자도)
  const dropPkt = d => ({ id: d.id, x: d.x, y: d.y, fx: d.fx, fy: d.fy, hop: d.hop, gold: d.gold, idsc: d.idsc, item: d.item || null });
  function sendRoster() {
    S.synced = true; P.floor = G.rift.depth;
    for (const e of G.enemies) { e._sent = 1; e._last = {}; }
    send({ t: 'roster', E: G.enemies.filter(e => !e.yard).map(fullOf), D: G.drops.map(dropPkt), O: (G.chests || []).filter(c => c.open).map(c => c.i) });
  }
  function takeRoster(m) {
    G.enemies = G.enemies.filter(e => e.yard); G.drops = []; NI.clear();
    for (const en of m.E) spawnFrom(en);
    for (const d of m.D) G.drops.push({ ...d, net: true });
    for (const i of m.O) { const c = (G.chests || []).find(x => x.i === i); if (c && !c.open) { c.open = true; c.t = 9; } }
    S.synced = true; P.floor = G.rift ? G.rift.depth : -1;
    try { toast(`${P.name}와(과) 같이<small>균열 ${G.rift ? G.rift.depth : '?'}층</small>`, 2.2); } catch (e) {}
  }

  // ---- 몹 거울 ----
  // 숫자는 소수 둘째 자리까지. 고르게 변하는 값(타이머·걸음·자리·방향)은 기울기(초당)를 같이 보내 친구 쪽이 이어 가고, 그 예상에서 벗어날 때만 다시 보내요
  const SKIP = new Set(['x', 'y', 'uid', 'hx', 'hy', 'net', 'netDie', 'pal', 'affix', 'coopTg', 'hitSet', 'yard', 'lastHit', 'flT', 'stT']);   // flT·stT: 방장 길찾기 시계
  const EXACT = new Set(['hp', 'maxHp', 'gauge', 'lvl', 'stage']);   // 그대로 (기울기 없음: 체력은 친구 쪽이 'hit'로 셈)
  const FIX = { flash: 1, hitFrz: 1, upT: 1 };   // 친구 쪽 mobTick이 스스로 0까지 줄이는 값 (친구가 때려도 켜져서 기울기 대신)
  const q2 = v => Math.round(v * 100) / 100, REFRESH = new Set(['x', 'y', 'yaw', 'hp', 'state']);
  const ext = (v, r, el) => { const n = v + r * el; return r && (v > 0 && n < 0 || v < 0 && n > 0) ? 0 : n; };   // 기울기로 이어 가기 (0을 지나면 0)
  const tolOf = k => k === 'x' || k === 'y' ? .12 : k === 'yaw' ? .08 : 0;   // 자리·방향은 친구 쪽이 부드럽게 따라가요
  function fieldsOf(e, L, now, force) {   // 바뀐 것만 (L: 지난번에 보낸 값·기울기·시각)
    const out = {}, R = L._r || (L._r = {}), T = L._t || (L._t = {}), PV = L._p || (L._p = {}), PT = L._q || (L._q = {}), PR = L._s || (L._s = {}); let n = 0;
    const put = (k, v, num) => {
      if (num) {
        const has = PT[k] != null && now > PT[k], pv0 = PV[k], pr0 = PR[k], dv = has ? (k === 'yaw' ? angD(v, pv0) : v - pv0) : 0, r0 = has ? dv / (now - PT[k]) : 0;
        PV[k] = v; PT[k] = now; PR[k] = has ? r0 : null;
        const ex = EXACT.has(k), fx = FIX[k], ang = k === 'yaw';
        if (typeof L[k] === 'number' && !(force && force.has(k))) {
          const el = now - T[k];
          const pr = fx ? Math.max(0, L[k] - el) : ex ? L[k] : ext(L[k], R[k] || 0, el);
          const d = ang ? Math.abs(angD(v, pr)) : Math.abs(v - pr);
          if (d <= (ex ? 0 : tolOf(k) || Math.min(.25, Math.max(.04, Math.abs(v) * .05)))) return;
        }
        L[k] = v; T[k] = now; out[k] = v; n++;
        if (ex || fx) return;
        let r = Math.abs(dv) <= .3 || pr0 != null && Math.abs(r0 - pr0) < Math.max(.5, Math.abs(r0) * .3) ? r0 : 0;   // 확 뛴 값(타이머 새로 맞춤·순간이동)은 기울기 0, 같은 빠르기로 두 번 변하면 그 기울기
        r = Math.round(r * 10) / 10; if (Math.abs(r) < .15 || Math.abs(r) > 30) r = 0;
        const r1 = R[k] || 0;
        if (force && force.has(k) || (r === 0) !== (r1 === 0) || Math.abs(r - r1) > Math.max(.3, Math.abs(r1) * .25)) { R[k] = r; out[k] = [v, r]; }   // 기울기는 꽤 바뀌었을 때만: [값, 기울기]
        return;
      }
      if (L[k] !== v) { L[k] = v; out[k] = v; n++; }
    };
    for (const k in e) {
      if (k[0] === '_' || SKIP.has(k)) continue;
      const v = e[k], t = typeof v;
      if (t === 'number') { if (isFinite(v)) put(k, q2(v), true); }
      else if (t === 'string' || t === 'boolean') put(k, v, false);
    }
    put('x', q2(e.x), true); put('y', q2(e.y), true);
    return n ? out : null;
  }
  const spawnKind = e => e.type === 'elite' || e.type === 'boss' ? e.type : (e.dn || e.alias || e.type);
  function fullOf(e) { e._last = {}; if (!e._ni) e._ni = S.ni = (S.ni | 0) + 1; const f = fieldsOf(e, e._last, G.time) || {}; delete f.x; delete f.y; return { u: e.uid, n: e._ni, k: spawnKind(e), x: q2(e.x), y: q2(e.y), lvl: e.lvl, pal: e.pal || null, affix: e.affix || null, f }; }
  function spawnFrom(en) {
    if (byUid(en.u)) return;
    const n0 = G.enemies.length;
    try { spawnEnemy(en.k, en.x, en.y, en.lvl); } catch (e) { try { spawnEnemy(en.f.type || 'horn', en.x, en.y, en.lvl); } catch (e2) { return; } }
    if (G.enemies.length === n0) return;
    const e = G.enemies[G.enemies.length - 1];
    unpack(e, en.f); Object.assign(e, en.f); e.uid = en.u; if (en.n) NI.set(en.n, e); e.x = e._tx = en.x; e.y = e._ty = en.y; e._tyaw = e.yaw; e.net = true; e.pal = en.pal; e.affix = en.affix || e.affix; e._hpL = e.hp; e._gL = e.gauge || 0;
  }
  function unpack(e, f) {   // [값, 기울기] → 값 (기울기는 e._rt)
    for (const k in f) { const v = f[k]; if (!Array.isArray(v)) continue; f[k] = v[0]; const R = e._rt || (e._rt = {}); if (v[1]) R[k] = v[1]; else delete R[k]; }
  }
  function takeSnap(m) {
    for (const [u, f] of m.E) {
      const e = u >= 1 ? NI.get(u) : byUid(u); if (!e || !e.net) continue;
      unpack(e, f);
      const pend = 'hp' in f && e._hpL != null ? Math.max(0, e._hpL - e.hp) : 0, pg = 'gauge' in f && e._gL != null ? Math.max(0, (e.gauge || 0) - e._gL) : 0;   // 내가 깎아 두고 아직 안 보낸 몫은 남겨요
      if (f.x != null) e._tx = f.x; if (f.y != null) e._ty = f.y;
      if (e._tx != null && hyp(e._tx - e.x, e._ty - e.y) > 4) { e.x = e._tx; e.y = e._ty; }
      for (const k in f) { if (k === 'x' || k === 'y') continue; if (k === 'yaw') { e._tyaw = f.yaw; continue; } e[k] = f[k]; }
      if ('hp' in f) { e._hpL = f.hp; e.hp = f.hp - pend; } if ('gauge' in f) { e._gL = f.gauge; e.gauge = f.gauge + pg; }
    }
  }
  // 친구 쪽 몹 루프: AI 대신 보간. 내가 깎아 둔 체력(dealDamage)은 'hit'로 보내고 1 아래로는 안 떨어뜨려요(죽음은 방장이 알려 줘요)
  function mobTick(e, dt) {
    if (e.doom && window.Doom) Doom.netTick(e, dt);   // 방장이 알린 즉사기
    if (e._rt && e.state !== 'dead') for (const k in e._rt) { const r = e._rt[k]; if (k === 'x') { if (e._tx != null) e._tx += r * dt; } else if (k === 'y') { if (e._ty != null) e._ty += r * dt; } else if (k === 'yaw') { if (e._tyaw != null) e._tyaw += r * dt; } else if (typeof e[k] === 'number') e[k] = ext(e[k], r, dt); }   // 방장이 보낸 기울기로 이어 가기
    if (e._tx != null) { const k = 1 - Math.pow(.0001, dt); e.x += (e._tx - e.x) * k; e.y += (e._ty - e.y) * k; }
    if (e._tyaw != null) e.yaw += angD(e._tyaw, e.yaw) * (1 - Math.pow(.001, dt));
    e.flash = Math.max(0, (e.flash || 0) - dt); if (e.hitFrz > 0) e.hitFrz -= dt; if (e.upT > 0) e.upT -= dt;
    if (e.state === 'dead') return;
    if (e._hpL == null) e._hpL = e.hp;
    const d = e._hpL - e.hp, g = (e.gauge || 0) - (e._gL || 0), hi = e._hi || null;
    if (d > 0) HITQ.push([e.uid, Math.round(d), g > 0 ? g : 0, hi ? hi.a : 0, hi ? hi.kb : 0, !!(hi && hi.crit), hi && hi.burn || 0, !!(hi && hi.cold), hi ? hi.lh : null]);
    if (e.hp < 1) e.hp = 1;
    e._hpL = e.hp; e._gL = e.gauge || 0; e._hi = null;
  }
  function hitInfo(e, o) { if (S.on && S.guest && e.net) e._hi = o; }   // dealDamage: 밀침·치명·원소·마지막 일격
  function onHit(e, dmg, crit) { if (S.on && S.host && !e.yard) FXQ.push([e.uid, dmg, crit]); }   // 방장이 때린 건 친구 화면에도 숫자·번쩍
  function applyHit([u, d, g, a, kb, crit, burn, cold, lh]) {   // 방장: 친구가 때린 피해
    const e = byUid(u); if (!e || !alive(e)) return;
    e.hp -= d; e.flash = .1; e.squash = .14;
    addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), d, crit ? SIGNAL : WHITE, crit);
    try { hitPfx(e, crit, null); } catch (err) {}
    if (kb) { e.vx += Math.cos(a) * kb; e.vy += Math.sin(a) * kb; if (kb > 13) try { fling(e); } catch (err) {} }
    if (burn) { e.burn = 3; e.burnDps = Math.max(e.burnDps || 0, burn); e.burnTick = e.burnTick || 0; }
    if (cold) e.slow = 1;
    if (g > 0 && (e.type === 'elite' || e.type === 'boss') && e.state !== 'groggy' && e.lock <= 0) { e.gauge += g; if (e.gauge >= 100) { e.gauge = 100; e.state = 'groggy'; e.t = 4; e.vx = e.vy = 0; try { sound('groggy'); if (e.type === 'boss') bossStagger(e); } catch (err) {} } }
    if (lh) e.lastHit = { ...lh, t: G.time };
    if (e.hp <= 0) killEnemy(e);
  }
  function wantKill(e) { /* 친구 쪽: 방장이 'die'로 알려 줄 때까지 살려 둠 (mobTick이 체력을 1로) */ }
  function died(e) { if (S.on && S.host && e.net !== true) send({ t: 'die', u: e.uid, lh: e.lastHit ? prim(e.lastHit) : null }); }   // 방장: killEnemy 뒤
  // 몹이 노릴 사람: 가까운 쪽 (바꿀 땐 1칸 넘게 가까워야: 왔다 갔다 안 하게)
  function target(e, p) {
    if (!S.on || !S.host || !S.synced || !P || P.dead || e.type === 'boss' && G.door && G.door.boss === e && !G.door.done) return p;
    const M = P.M, dp = G.over ? 1e9 : hyp(p.x - e.x, p.y - e.y), dm = hyp(M.x - e.x, M.y - e.y);
    const wantM = e.coopTg === 'g' ? dm < dp + 1 : dm + 1 < dp;
    e.coopTg = wantM ? 'g' : 'h';
    return wantM ? M : p;
  }
  function hurtRemote(M, raw, fx, fy, lvl, strong, src) {   // hurtPlayer가 친구 거울을 맞혔어요 → 친구가 제 방어도로 맞아요
    if (!S.on || !S.host || M !== P.M || P.dead) return;
    send({ t: 'hurt', raw, fx: fx ?? null, fy: fy ?? null, lvl: lvl ?? null, strong: !!strong, src: src || null, u: G.atkE ? G.atkE.uid : null });
  }
  // ---- 드롭·상자·출구 ----
  function drop(d) { if (S.on && S.host && S.synced) send({ t: 'drop', d: dropPkt(d) }); }
  function pick(d) {   // pickUp 맨 앞: 방장은 줍고 알림, 친구는 요청만(답이 오면 d.mine으로 다시)
    if (!S.on) return true;
    if (S.host) { send({ t: 'took', id: d.id, who: 'h' }); return true; }
    if (d.mine) return true;
    if (!(d.req > G.time - 1.5)) { d.req = G.time; send({ t: 'take', id: d.id }); }
    return false;
  }
  function chest(c) { if (!(c.req > G.time - 1.5)) { c.req = G.time; send({ t: 'chest', i: c.i }); } }   // 친구: 열어 달라고
  function chestOpened(c) { if (S.on && S.host && !c.net) send({ t: 'chest', i: c.i }); }   // 방장: 열었다고
  function exit(ex) {   // 친구가 아래층 출구에 닿음: 방장에게 부탁하고 살짝 물러서요
    if (!S.on || !S.guest) return false;
    if (ex.to === 'town' || !G.rift || !G.rift.cleared) return false;
    const p = G.player, a = Math.atan2(p.y - ex.y, p.x - ex.x); p.x = ex.x + Math.cos(a) * 1.7; p.y = ex.y + Math.sin(a) * 1.7;
    if (!(exitT > G.time - 2)) { exitT = G.time; send({ t: 'exit' }); try { setStatus('방장과 함께 다음 층으로 내려가요', 2); } catch (e) {} }
    return true;
  }
  // 즉사기(doom.js): 방장이 시작·끝을 알려요
  function doomStart(e, o) { if (S.on && S.host && S.synced && !e.net) send({ t: 'doom', u: e.uid, id: o.id, seed: o.seed, tg: o.tg, ex: r2(o.ex), ey: r2(o.ey), eyaw: r2(o.eyaw || 0), tx: r2(o.tx), ty: r2(o.ty) }); }
  function doomEnd(e, why) { if (S.on && S.host && S.synced && !e.net) send({ t: 'doomx', u: e.uid, why }); }
  const riftBestNow = () => S.on && P ? Math.max(C.riftBest || 0, P.best || 0) : (C.riftBest || 0);
  const peerLevel = () => S.on && P ? P.lvl || 1 : 0;

  // ---- 그림자 세계: 친구가 쓴 평타·모아 치기·스킬을 내 화면에서 다시 돌려요 (그림만) ----
  // 친구 거울(P.M)을 주인공으로, 친구 캐릭터(P.C·P.ST)로 바꿔 끼우고, 주인공 몫 목록(화살·칼자국 fx·지대·XFX·분신·매…)은 따로 둔 것(GH.pv)으로
  // 바꿔 끼워 game.js 코드를 그대로 돌려요. 몹은 그림자 사본(Object.create: 읽으면 진짜 몹, 써도 진짜는 그대로)으로 넘기고, GHOST가 서 있는 동안
  // 피해·죽음·드롭·그로기·상태 글·진동은 game.js가 막아요. 돌고 나서 바뀐 G 값은 그림자 세계 몫으로 챙기고 내 것은 되돌려요(SHARED는 같이 씀).
  const GH_SHARED = new Set(['floaters', 'sparks', 'drops', 'lobs', 'orbs', 'mists', 'clouds', 'zaps', 'bombs', 'flames', 'foeArrows', 'chests', 'sigs', 'icicles', 'spikes',
    'pxs', 'poofs', 'motes', 'bits', 'dusts', 'cracks', 'rocks', 'debris', 'door', 'rift', 'merch', 'curse', 'pet', 'lit', 'cam', 'time', 'paused', 'changing', 'area', 'kills',
    'cleared', 'trail', 'fin', 'finCam', 'bossCall', 'pitSaid', 'exitCd', 'dtLast', 'dnBombs', 'dnBooms', 'dnCarts', 'dnLines', 'dnPools', 'dnShots', 'dnWebs', 'drOrbs', 'drVoids', 'ogBinds', 'ogWaves']);
  const GH_SPECIAL = new Set(['player', 'over', 'enemies', 'keys', 'mouse']);
  const GH_MOTION = ['act', 'at', 'atk', 'atkCd', 'released', 'shot', 'slammed', 'dash', 'hold', 'chan', 'leap', 'bwA', 'volley', 'charge', 'mv', 'lockT', 'skAnim', 'swingSk', 'onRelease', 'queued'];
  const UNSET = {};
  const GH = { pv: null, q: [], err: 0, off: false, key: '', keyT: -9 };
  function ghSeed() {   // 처음엔 주인공 몫 목록이 모두 비어 있어요
    const pv = { xfx: [], hawk: null, knives: [], shades: [], gather: [], kickTr: [], dgTr: [], spins: [], trapsShut: [], cds: {}, cdFull: {} };
    for (const k in G) {
      if (GH_SHARED.has(k) || GH_SPECIAL.has(k) || k in pv) continue;
      const v = G[k];
      if (Array.isArray(v)) pv[k] = []; else if (v instanceof Set) pv[k] = new Set(); else if (v instanceof Map) pv[k] = new Map();
    }
    return pv;
  }
  function ghReset() {
    GH.pv = null; GH.q = [];
    if (P && P.M) for (const k of GH_MOTION) P.M[k] = k === 'atkCd' || k === 'lockT' ? 0 : null;
  }
  const ghVol = M => { const p = G.player, d = p ? hyp(M.x - p.x, M.y - p.y) : 0; return .62 * Math.max(.12, Math.min(1, 1 - (d - 5) / 16)); };
  function ghRun(fn, o = {}) {
    if (!P || !P.C || GH.off || !G.player || G.player === P.M) return;
    const M = P.M, pv = GH.pv || (GH.pv = ghSeed()), saved = {}, before = {};
    for (const k in pv) { saved[k] = k in G ? G[k] : UNSET; G[k] = pv[k]; }
    for (const k in G) if (!GH_SHARED.has(k) && !GH_SPECIAL.has(k)) before[k] = G[k];
    const P0 = G.player, O0 = G.over, E0 = G.enemies, K0 = G.keys, MS0 = G.mouse, C0 = C, ST0 = ST, R0 = typeof RECOLOR !== 'undefined' ? RECOLOR : null, mx = M.x, my = M.y;
    G.player = M; G.over = false; C = P.C; if (P.ST) ST = P.ST;
    G.enemies = o.noFoes ? [] : E0.map(e => Object.create(e));
    const ks = new Set(M.kh || []); if (GH.key && G.time < GH.keyT) ks.add(GH.key); G.keys = ks; G.mouse = null;
    COOP_GH = { yaw: M._tyaw != null ? M._tyaw : M.yaw, vol: ghVol(M) };
    try { fn(M); }
    catch (err) { GH.err++; if (GH.err <= 3) console.warn('coop ghost', err); if (GH.err > 60) { GH.off = true; console.warn('coop ghost off'); } for (const k of GH_MOTION) M[k] = k === 'atkCd' || k === 'lockT' ? 0 : null; }
    finally {
      COOP_GH = null;
      M.x = mx; M.y = my;   // 몸 자리는 자세 신호가 정해요
      G.player = P0; G.over = O0; G.enemies = E0; G.keys = K0; G.mouse = MS0; C = C0; ST = ST0; if (typeof RECOLOR !== 'undefined') RECOLOR = R0;
      for (const k in G) {
        if (GH_SHARED.has(k) || GH_SPECIAL.has(k)) continue;
        const v = G[k];
        if (k in pv) pv[k] = v;
        else if (!(k in before)) { pv[k] = v; saved[k] = UNSET; }
        else if (v !== before[k]) { pv[k] = v; saved[k] = before[k]; }
      }
      for (const k in saved) { if (saved[k] === UNSET) delete G[k]; else G[k] = saved[k]; }
    }
  }
  // 내 쪽: 평타·모아 치기·스킬을 쓰면 신호 하나 (game.js attack·holdRelease·castSkill 끝에서)
  const r2 = v => Math.round(v * 100) / 100;
  function act(k, o = {}) { if (!S.on || !S.synced || COOP_GH) return; send({ ...o, t: 'act', k, y: o.y != null ? r2(o.y) : undefined, t2: o.t != null ? r2(o.t) : undefined }); }
  // 친구 쪽 신호를 그림자 세계에서 다시 돌림 (매 프레임 ghostTick 안에서)
  function ghAct(M, a) {
    COOP_GH.yaw = a.y != null ? a.y : COOP_GH.yaw; M.yaw = COOP_GH.yaw;
    if (a.k === 'a') {   // 평타: 친구 쪽에서 이미 막는 조건을 지나왔으니 그대로 시작
      M.roll = 0; M.chan = null; M.lockT = 0; M.mv = null; M.leap = null; M.atk = 0; M.atkCd = 0; M.at = null; M.hold = null; M.queued = false;
      attack();
    } else if (a.k === 'r') {   // 모아 치기
      M.roll = 0; M.chan = null; M.lockT = 0; M.mv = null; M.leap = null; M.atk = 0; M.atkCd = 0; M.at = null; M.volley = null;
      M.hold = { t: a.t2 || 0 }; holdRelease();
    } else if (a.k === 's' && a.id && typeof SKILLS !== 'undefined' && SKILLS[a.id]) {   // 스킬
      const ck = G.castKey; G.castKey = a.k2 || ''; if (a.k2) { GH.key = a.k2; GH.keyT = G.time + .4; G.keys.add(a.k2); }
      M.hold = null; M.volley = null;
      try { castSkill(a.id, true); } finally { G.castKey = ck; }
    } else if (a.k === 'h') M.hold = a.on ? { t: 0 } : null;   // 모으기 시작·그만
  }
  const GH_BUSY = ['act', 'dash', 'hold', 'chan', 'leap', 'bwA', 'volley', 'charge', 'mv', 'skAnim'];
  function ghBusy(M) {   // 친구가 뭔가 하는 중이거나 화살·칼자국·지대가 남아 있으면 매 프레임, 아니면 버프 시간만 가끔
    if (GH.q.length || M.lockT > 0) return true;
    for (const k of GH_BUSY) if (M[k]) return true;
    const pv = GH.pv; if (!pv) return true;
    for (const k in pv) { const v = pv[k]; if (Array.isArray(v) ? v.length : v instanceof Set || v instanceof Map ? v.size : k === 'hawk' && v) return true; }
    return false;
  }
  function ghostTick(dt) {
    const M = P.M;
    if (M.dead) { if (GH.q.length) GH.q = []; GH.acc = 0; return; }
    GH.acc = (GH.acc || 0) + dt;
    if (GH.acc < .066 && !ghBusy(M)) return;
    dt = Math.min(.1, GH.acc); GH.acc = 0;
    ghRun(M => {
      const now = performance.now();
      while (GH.q.length) { const a = GH.q.shift(); if (now - a._at < 2500) ghAct(M, a); }
      COOP_GH.yaw = M._tyaw != null ? M._tyaw : M.yaw;
      if (M.atkCd > 0) M.atkCd = Math.max(0, M.atkCd - dt);
      actTick(M, dt); if (M.leap) leapTick(M, dt);
      updateXfx(dt); dashTick(M, dt); clonesTick(dt); heroHits(M); arrowsTick(dt);
      updateSkills(dt); updateGather(dt);
      G.fx = G.fx.filter(fxLive);
    });
  }
  // 그리기: 주인공 단계(몸·분신·단검)와 스킬 그림 단계(칼자국·화살·지대·XFX·불상…)
  function ghDrawHero() {
    ghRun(M => { G.over = !!M.dead; if (typeof RECOLOR !== 'undefined') RECOLOR = null; if (M.veilT > 0) drawVeiledHero(); else drawHero(); if (!M.dead) { drawShades(); drawKnives(); } }, { noFoes: true });
  }
  function drawFx() {
    if (!S.on || !P || !P.C || !S.synced || G.changing || P.M.dead) return;
    ghRun(() => { drawArrowBodies(); drawAshes(); drawClones(); drawSkillFx(); drawLeapFx(); drawXfx(); drawBuddhas(true); drawKickFx(); drawDgTrails(); drawFxList(); drawGather(); drawArrowTrails(); }, { noFoes: true });
  }

  // ---- 매 프레임 ----
  function tick(dt) {
    if (!S.on) return;
    const now = performance.now();
    if (now - lastTick > 1500) lastRx = now;   // 지도를 굽느라 멈춰 있었던 동안은 안 셈
    lastTick = now;
    if (now - lastRx > 8000) { lost('연결이 끊겼어요 (응답 없음)'); return; }
    if ((pingT += dt) > PING_MS / 1000) { pingT = 0; send({ t: 'ping' }); }
    const p = G.player, M = P.M, inRift = !!(G.rift && S.synced && !G.changing);
    // 상대 자세 따라가기(보간)·걸음
    if (M._tx != null && !M.dead) {
      const x0 = M.x, y0 = M.y, k = 1 - Math.pow(.00005, dt);
      M.x += (M._tx - M.x) * k; M.y += (M._ty - M.y) * k; M.yaw += angD(M._tyaw, M.yaw) * (1 - Math.pow(.0005, dt));
      const mv = hyp(M.x - x0, M.y - y0);
      if (mv > .0005 && dt > 0) { M.vx = (M.x - x0) / dt; M.vy = (M.y - y0) / dt; try { gaitAdvance(M, mv, hyp(M.vx, M.vy), dt, angD(Math.atan2(M.vy, M.vx), M.yaw)); } catch (e) {} }
      else { M.vx = M.vy = 0; }
      if (M.roll > 0) M.roll -= dt;
      M.iframe = Math.max(0, (M.iframe || 0) - dt); M.hurt = Math.max(0, (M.hurt || 0) - dt);
    }
    // 친구가 쓴 평타·스킬: 그림자 세계 (휘두르기·도약·몸짓·화살·칼자국·지대…)
    if (inRift && !G.paused && P.C) ghostTick(dt);
    // 내 모으기 시작·그만 (모아 치기는 holdRelease가 'r'로)
    if (!!(p && p.hold) !== heldOn) { heldOn = !heldOn; act('h', { on: heldOn ? 1 : 0 }); }
    // 장비·스킬이 바뀌면 캐릭터를 다시 보내요 (친구 화면의 무기·스킬 그림이 맞게)
    if ((sigT += dt) > 1) { sigT = 0; const sg = JSON.stringify([C.level, C.equip, C.skills, C.para]); if (sg !== sigC) { if (sigC) send({ t: 'hi', ...hello() }); sigC = sg; } }
    // 내 자세 보내기 (바뀐 값만)
    if (p && (poseT += dt) > POSE_MS / 1000) {
      poseT = 0;
      const f = {};
      for (const k of POSE_KEYS) { let v = p[k]; if (typeof v === 'number') v = Math.round(v * 1000) / 1000; const j = v == null ? null : JSON.stringify(v); if (lastPose[k] !== j) { lastPose[k] = j; f[k] = v == null ? null : v; } }
      { const kh = []; for (const o of [p.chan, p.mv, p.charge]) if (o && o.key && G.keys.has(o.key)) kh.push(o.key); const j = kh.join(); if (lastPose.kh !== j) { lastPose.kh = j; f.kh = kh; } }   // 누르고 있는 스킬 키 (채널·모으기 스킬이 친구 화면에서도 그만큼)
      const m = { t: 'p', x: r2(p.x), y: r2(p.y), yaw: r2(p.yaw), hp: Math.round(p.hp), mhp: ST.maxHp }; for (const k in f) { m.f = f; break; }
      send(m, true);
    }
    // 죽음·부활
    if (G.over && !deadSent) { deadSent = true; deadAt = G.time; send({ t: 'dead' }); }
    if (!G.over) deadSent = false;
    if (G.over && inRift && P && !P.dead && G.time - deadAt > REVIVE_T) revive();
    // 방장: 몹 스냅샷·새 몹·사라진 몹·투사체·대표기, 친구: 때린 것
    if (S.host && inRift && (snapT += dt) > SNAP_MS / 1000) {
      snapT = 0;
      const E = [], NEW = [], seen = new Set(); S.snapN = ((S.snapN | 0) + 1) % 20;
      for (const e of G.enemies) {
        if (e.yard) continue; seen.add(e.uid);
        if (!e._sent) { e._sent = 1; coopHp(e); NEW.push(fullOf(e)); continue; }
        const L = e._last || (e._last = {});
        if (!e.awake && e.state !== 'dead' && L.x === q2(e.x) && L.y === q2(e.y)) { if (e._zz) continue; e._zz = 1; } else e._zz = 0;   // 가만히 자는 몹은 한 번 보내고 쉬어요
        const fr = e.awake && e.state !== 'dead' && ((e.uid * 1e6 | 0) + S.snapN) % 20 === 0 ? REFRESH : null;   // 2초마다 한 번은 자리·방향·상태·체력을 다시 (잃어버린 꾸러미 메우기)
        const f = fieldsOf(e, L, G.time, fr); if (f) E.push([e._ni || e.uid, f]);   // 짧은 번호 (uid는 긴 소수)
      }
      if (NEW.length) send({ t: 'spawn', E: NEW });
      S.sentU = S.sentU || new Set(); const gone = []; for (const u of S.sentU) if (!seen.has(u)) gone.push(u); for (const u of seen) S.sentU.add(u); for (const u of gone) S.sentU.delete(u);
      if (gone.length) send({ t: 'gone', U: gone });
      if (E.length || FXQ.length) { send({ t: 'm', E, ts: now }, true); if (FXQ.length) { for (const q of FXQ) { const e = byUid(q[0]); q.push(e ? Math.round(e.hp) : null); } send({ t: 'fx', H: FXQ }); FXQ = []; } }   // fx: 방장 쪽 남은 체력도 (스냅샷과 겹쳐 두 번 깎이지 않게)
      const L = [], O = [], A = [], SG = [];
      for (const l of G.lobs) if (!l._sent) { l._sent = 1; L.push(prim(l)); }
      for (const o of G.orbs) if (!o._sent) { o._sent = 1; O.push(prim(o)); }
      for (const a of G.foeArrows) if (!a._sent) { a._sent = 1; A.push(prim(a)); }
      for (const g of G.sigs || []) if (!g._sent) { g._sent = 1; SG.push({ ...prim(g), col: g.col ? g.col.slice() : [255, 120, 90] }); }
      if (L.length || O.length || A.length) send({ t: 'proj', L, O, A });
      if (SG.length) send({ t: 'sig', S: SG });
    }
    if (S.guest && HITQ.length) { send({ t: 'hit', H: HITQ }); HITQ = []; }
    if ((hudT += dt) > .1) { hudT = 0; hud(); }
  }
  // 자세: 걸음·구르기·맞음만. 휘두르기·스킬 몸짓(act·dash·leap·mv·chan·bwA…)은 'act' 신호로 그림자 세계가 돌려요
  const POSE_KEYS = ['walk', 'gaitK', 'runK', 'gaitS', 'gaitV', 'stepRel', 'roll', 'rx', 'ry', 'iframe', 'hurt', 'heldZ', 'recallOn'];
  function revive() {   // 친구 옆에서 일어나요
    const p = G.player, M = P.M; let x = M.x, y = M.y;
    for (let k = 0; k < 24; k++) { const a = k * 2.4, d = .8 + k * .12, tx = M.x + Math.cos(a) * d, ty = M.y + Math.sin(a) * d; if (canStand(tx, ty, .5)) { x = tx; y = ty; break; } }
    G.over = false; p.hp = Math.round(ST.maxHp * .5); p.x = x; p.y = y; p.vx = p.vy = 0; p.iframe = 2; p.hurt = 0; p.heal = 0; deadSent = false;
    try { const d = $('deathui'); if (d) d.remove(); } catch (e) {}
    try { setStatus('친구 옆에서 일어났어요', 2); hud(); burst(x, y, 1, 16, [200, 170, 255]); sound('cure'); } catch (e) {}
    send({ t: 'alive', x, y });
  }

  // ---- 그리기: 상대 캐릭터·이름표 ----
  function draw() {
    if (!S.on || !P || !P.C || !S.synced || G.changing) return;
    ghDrawHero();
  }
  function label(want, onView) {
    if (!S.on || !P || !S.synced || G.changing) return;
    const M = P.M, q = project(M.x, M.y, 2.7); if (!onView(q)) return;
    const [x, y] = toScreen(q.sx, q.sy);
    want.set('coop', { x, y, elite: true, color: '#8fc8ff', text: `${P.name} · Lv ${P.lvl}${M.dead ? ' · 쓰러짐' : ''}` });
  }
  const deathNote = () => S.on && P && !P.dead ? `<p>${esc(P.name)}이(가) 살아 있으면 ${REVIVE_T}초 뒤 그 옆에서 일어나요</p>` : S.on ? '<p>둘 다 쓰러졌어요</p>' : '';

  // ---- HUD: 위쪽 가운데 작은 파티 칸 ----
  const CSS = `#coophud{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:30;display:none;align-items:center;gap:8px;padding:4px 10px;background:rgba(10,8,14,.72);border:1px solid #6a5a8a;color:#e8e0ff;font:12px Galmuri11,sans-serif;pointer-events:none;image-rendering:pixelated}
#coophud.on{display:flex}#coophud b{color:#8fc8ff}#coophud .bar{width:90px;height:8px;background:#2a2030;border:1px solid #574;position:relative}#coophud .bar i{position:absolute;left:0;top:0;bottom:0;background:#d04a3a}#coophud.dead .bar i{background:#555}
html.touch #coophud{top:4px;font-size:10px;padding:2px 8px}
.coopbox .code{font:700 30px Galmuri14,Galmuri11,sans-serif;letter-spacing:6px;color:#ffd24a;text-align:center;margin:4px 0}
.coopbox input{font:16px Galmuri14,Galmuri11,sans-serif;width:5.5em;text-transform:uppercase;letter-spacing:4px;text-align:center;padding:6px;background:#1a1420;color:#fff;border:2px solid #7a4a30}
.coopbox .row{display:flex;gap:6px;align-items:center;margin:6px 0}.coopbox .note{color:#f0a060;margin:4px 0}.coopbox .ok{color:#9be27a}`;
  function hud() {
    let h = $('coophud');
    if (!h) { if (!document.body) return; const st = document.createElement('style'); st.id = 'coopcss'; st.textContent = CSS; document.head.appendChild(st); h = document.createElement('div'); h.id = 'coophud'; document.body.appendChild(h); }
    const on = S.on && P && !!G.rift && !(typeof MAP !== 'undefined' && MAP && MAP.town);
    h.classList.toggle('on', on); if (!on) return;
    h.classList.toggle('dead', !!P.dead);
    const k = P.mhp ? Math.max(0, Math.min(1, P.hp / P.mhp)) : 0;
    const html = `<b>${esc(P.name)}</b> Lv ${P.lvl} <span class="bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span> ${P.dead ? '쓰러짐' : S.synced ? '' : '들어오는 중…'}${S.host ? ' · 방장' : ''}`;
    if (h._html !== html) { h._html = html; h.innerHTML = html; }
  }
  // ---- 균열 입구 창의 「친구와 같이」 칸 ----
  function panel(col, shead, hint, sbtn) {
    const L = col(); L.classList.add('coopbox');
    shead(L, '친구와 같이');
    if (!HOST_OK) { hint(L, '이 주소에서는 협동을 쓸 수 없어요'); return; }
    const row = () => { const d = document.createElement('div'); d.className = 'row'; L.appendChild(d); return d; };
    const note = () => { if (S.note) { const d = document.createElement('div'); d.className = 'note'; d.textContent = S.note; L.appendChild(d); } };
    if (S.on && P) {
      const d = document.createElement('div'); d.className = 'ok'; d.innerHTML = `<b>${esc(P.name)}</b> Lv ${P.lvl} · 최고 ${P.best | 0}층 · 연결됨 (${S.host ? '내가 방장' : '방장이 층을 골라요'})`; L.appendChild(d);
      hint(L, S.host ? '왼쪽에서 층을 고르면 둘 다 들어가요 · 시작할 수 있는 층은 둘 중 더 깊이 간 쪽 기준' : '방장이 층을 고르면 같이 들어가요 · 창을 닫고 기다려도 돼요');
      sbtn(L, '<b>연결 끊기</b>', () => { send({ t: 'leave' }); teardown(); render(); });
      return;
    }
    if (S.state === 'wait') {
      hint(L, '친구에게 이 코드를 알려 주세요 · 친구가 제 마을의 균열 입구에서 넣으면 이어져요');
      const c = document.createElement('div'); c.className = 'code'; c.textContent = S.code; L.appendChild(c);
      sbtn(L, '<b>취소</b>', cancel); return;
    }
    if (S.state === 'auth' || S.state === 'link') { hint(L, S.state === 'auth' ? '로그인하는 중…' : '연결하는 중…'); sbtn(L, '<b>취소</b>', cancel); return; }
    hint(L, '둘이 같은 균열에 들어가요 · 몹은 방장 쪽에서 돌아가고 둘 다 경험치를 받아요');
    note();
    sbtn(L, '<b>방 만들기</b><small>4글자 코드를 친구에게</small>', make);
    const r = row();
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 4; inp.placeholder = '코드'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', '방 코드');
    inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') join(inp.value); });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'waybtn'; b.innerHTML = '<b>코드로 참가</b>'; b.addEventListener('click', () => join(inp.value));
    r.appendChild(inp); r.appendChild(b);
  }
  function render() { try { if (typeof townOpen !== 'undefined' && townOpen && townOpen.type === 'rift' && $('townbox')) renderRift($('townbox')); } catch (e) {} }

  addEventListener('pagehide', () => { if (S.on) send({ t: S.host ? 'end' : 'leave' }); });
  window.Coop = {
    get on() { return S.on; }, get host() { return S.host; }, get guest() { return S.guest; }, get synced() { return S.synced; }, get state() { return S.state; }, get peer() { return P; },
    make, join, cancel, tick, draw, drawFx, act, label, panel, deathNote, hud, doomStart, doomEnd,
    target, mobTick, hitInfo, onHit, wantKill, died, hurtRemote, drop, pick, chest, chestOpened, exit,
    riftStart, zoneChange, zoneReady, riftBestNow, peerLevel,
    _test: { S: () => S, P: () => P, GH: () => GH, send },
  };
})();
