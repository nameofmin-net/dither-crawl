'use strict';
/* ---------- 2인 협동 파티 (12/5) ----------
   메뉴 「파티」(어디서나) 또는 마을 균열 입구 창의 「친구와 같이」에 접속 중인 사람 목록이 떠요(presence/{uid}: 게임 중이면 HB_MS마다 이름·레벨·자리를 올리고,
   목록은 runQuery로 STALE_MS 안에 올린 사람만). 「초대」를 누르면 방을 만들고 그 사람의 presence 문서 inv 칸에 초대(이름·코드)를 적어요 → 상대는 INV_MS마다 제 문서를
   읽다가(이 읽기가 초대 알림) 초대 창(#coopinv)이 뜨고, 수락하면 그 코드로 참가(거절하면 inv를 지워 초대한 쪽이 알아요). 4글자 코드(「코드 만들기」·「코드로 참가」)는 보조.
   이어지면 파티: 친구는 방장이 있는 구역(방장의 씨앗)으로 바로 가고, 그 뒤 방장이 구역·마을·균열 층을 옮기면 따라가요(친구가 출구에 닿으면 방장에게 부탁해 같이 가고,
   귀환·이정표 돌로 제 발로 가면 파티와 '떨어짐' — 메뉴 「파티」의 「방장에게 가기」로 다시 붙어요). 둘일 때 몹 체력은 보통 구역·던전 COOP_HP(2)배, 균열 COOP_HP_RIFT(3)배.
   보스 문·2페이즈 지형은 방장 것을 친구가 따라가요(door·phase). 둘 사이는 WebRTC DataChannel로 직접 잇고(ev: 순서·도착 보장, st: 빠른 스냅샷),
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
   dropAt(친구는 안 만듦·방장은 알림), tossItem(toss: 아이템 버리기 — 친구 것은 방장 세상에 'toss'), pickUp(pick), openChest(chest), changeZone(zoneChange·zoneReady), 출구(exit), draw(draw), drawLabels(label),
   renderRift(panel·riftBestNow·riftLv0), deathUI(deathNote), frame(tick), changeZone(seedOf), doorTick(door)·openDoor(openDoor), phaseStart(phaseOn), 메뉴 「파티」 버튼(#partybtn → open),
   attack·holdRelease·castSkill(act), draw(drawFx: 그림자 세계 그림), useLantern(rest: 친구 등불은 방장에게), openCurse(curse)·updateCurse(c.net이면 방장 몫). doom.js(doomStart·doomEnd·me).
   두 화면 똑같이: update 몹 루프·환경(hzOpen·hzClose·hzHold), killEnemy(hzKill), dealDamage(noRec), later(inWin·winRun), pfx·sound·burst·grit·dustRing·cracks·rocks·addFloater(rec),
   등불 켜기(lit)·registerWay(way)·상점 사고팔기(merchSync). dungeon.js 폭발·광차는 거울 몹을 안 다치게(e.net).
   떠돌이 상인·저주 상자는 방장이 'ev'(자리·상태·상인 물건, 바뀔 때만)로 보내요: 상인 물건은 방장 것 하나(누가 사고팔면 둘 다 바뀌어요, 친구 쪽은 'mst'), 저주 상자는 방장이 돌려요.
   두 화면 똑같이(12/6): 방장 몹 루프가 만든 위험 지대(불길·낙하물·바위판·안개·던전 거미줄·폭탄·광차·용의 어둠…)는 'haz'로, 그 루프의 그림·소리(pfx·불티·흙먼지·돌·금·숫자·소리)는
   'fxr'로 친구 화면에 그대로(game.js hzOpen/hzClose·rec 갈고리), 내 둘레 지형 낙하물(보스방 낙하물·낙석·낙뢰)은 서로. 쉼터 등불('lit')·이정표 돌('way')은 한 사람이 하면 둘 다.
   게임 판(?v=)이 다르면 'hi'에서 알아채 두 화면에 알려요(verCheck).
   도감은 안 읽음. 시험: node tools/coop/test.js (window.COOP_TEST { auth } + 가짜 Firestore(page.route)). */
(() => {
  if (window.GALLERY) return;
  const CFG = { apiKey: 'AIzaSyCr5IoT4xZyDn7Afgz__SekS48zeS4SpQ8', authDomain: 'dither-66e05.firebaseapp.com', projectId: 'dither-66e05', storageBucket: 'dither-66e05.firebasestorage.app', messagingSenderId: '1081100484653', appId: '1:1081100484653:web:80cdd6a768981adaa778a4' };
  const DOCS = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents`;
  const TST = window.COOP_TEST || null;
  const HOST_OK = ['nameofmin-net.github.io', 'localhost', '127.0.0.1'].includes(location.hostname) || !!TST;
  const COOP_HP = 2;            // 둘일 때 몹 체력: 보통 구역·던전(12/5 사용자: "파티 입장하면 던전은 체력 2배")
  const COOP_HP_RIFT = 3;       // 균열(12/5 사용자: 1.6 → 3배)
  const REVIVE_T = 10;          // 죽은 뒤 친구 옆에서 일어나기까지
  const POSE_MS = 50, SNAP_MS = 100, PING_MS = 1000, DROP_MS = 6000, LINK_MS = 15000, LOAD_MS = 45000;
  const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const FAST = !!(TST && TST.fast);
  // 게임 판(12/6): index·train이 붙인 ?v=(tools/bump.py, 올릴 때마다 바뀜). 한쪽이 새로 고침 전(앱은 켜 둔 채)이면 서로 보내는 신호가 어긋나 두 화면이 따로 놀아서 알려요
  const VER = (() => { try { const m = document.currentScript && /[?&]v=(\d+)/.exec(document.currentScript.src); return m ? m[1] : ''; } catch (e) { return ''; } })();   // 시험: 접속 올리기·초대 확인을 빠르게
  const HB_MS = FAST ? 1500 : 25000, INV_MS = FAST ? 700 : 5000, LIST_MS = FAST ? 700 : 5000, STALE_MS = FAST ? 6000 : 70000, INV_TTL = FAST ? 20000 : 60000, INV_POLL_MS = FAST ? 500 : 2000;
  const $ = id => document.getElementById(id);
  const hyp = Math.hypot;
  const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185307179586; while (d < -Math.PI) d += 6.283185307179586; return d; };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const prim = o => { if (!o || typeof o !== 'object') return o; const r = {}; for (const k in o) { const v = o[k], t = typeof v; if (k[0] === '_') continue; if (t === 'number' ? isFinite(v) : t === 'string' || t === 'boolean' || v === null) r[k] = v; } return r; };

  // ---- 상태 ----
  const S = { on: false, host: false, guest: false, state: 'idle', code: '', note: '', inv: null, synced: false, hostReady: false, zone: null, hz: null, hinfo: null, follow: null, door: null, doorSent: '', evSent: '', sentU: null };
  let AUTH = null, pc = null, chEv = null, chSt = null, P = null, pollT = 0, linkT = 0, lastRx = 0, cancelled = false;
  let lastTick = 0, poseT = 0, snapT = 0, pingT = 0, hudT = 0, lastPose = {}, HITQ = [], FXQ = [], deadAt = 0, deadSent = false, exitT = 0, invT = 0, heldOn = false, sigT = 0, sigC = '';

  // ---- 로그인 토큰 ----
  async function auth() {
    if (AUTH) return AUTH;
    if (TST && TST.auth) return AUTH = await TST.auth();
    try {
      const A = await import('./vendor/firebase/firebase-app.js'), FA = await import('./vendor/firebase/firebase-auth.js');
      const app = A.getApps().find(a => a.name === 'coop') || A.initializeApp(CFG, 'coop'), au = FA.getAuth(app);
      let u = au.currentUser || await new Promise(res => { const off = FA.onAuthStateChanged(au, x => { off(); res(x); }); });
      if (!u) u = (await FA.signInAnonymously(au)).user;
      return AUTH = { uid: u.uid, token: await u.getIdToken(), anon: true, user: u };
    } catch (e) {
      const g = window.Cloud && await Cloud.idToken().catch(() => null);
      if (g) return AUTH = Object.assign({ fresh: () => Cloud.idToken() }, g);
      const c = e && e.code || '';
      throw new Error(c === 'auth/admin-restricted-operation' || c === 'auth/operation-not-allowed' ? '익명 로그인이 꺼져 있어요 · 메뉴에서 구글 로그인을 한 뒤 다시 눌러 주세요' : c === 'auth/network-request-failed' ? '인터넷 연결을 확인해 주세요' : '로그인하지 못했어요' + (c ? ` (${String(c).replace('auth/', '')})` : ''));
    }
  }
  // ---- Firestore REST: rooms/{code} ----
  async function tokenOf() {   // SDK가 만료 전에 알아서 새 토큰을 줘요(캐시)
    if (!AUTH) await auth();
    try { if (AUTH.user) AUTH.token = await AUTH.user.getIdToken(); else if (AUTH.fresh) { const g = await AUTH.fresh(); if (g && g.token) AUTH.token = g.token; } } catch (e) { /* 오프라인: 있던 토큰으로 */ }
    return AUTH.token;
  }
  async function fsReq(method, path, body, o) {
    const tk = o && o.keepalive ? (AUTH && AUTH.token) : await tokenOf();
    const r = await fetch(DOCS + path, { method, keepalive: !!(o && o.keepalive), headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || ('HTTP ' + r.status)), { status: r.status });
    return j;
  }
  const fval = v => v == null ? { nullValue: null } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'object' ? { mapValue: fields(v) } : { stringValue: String(v) };
  const fields = o => { const f = {}; for (const k in o) if (o[k] !== undefined) f[k] = fval(o[k]); return { fields: f }; };
  const unval = v => v.stringValue != null ? v.stringValue : v.integerValue != null ? +v.integerValue : v.doubleValue != null ? v.doubleValue : v.booleanValue != null ? v.booleanValue : v.mapValue ? unfield(v.mapValue) : null;
  const unfield = d => { const o = {}; for (const k in (d && d.fields) || {}) o[k] = unval(d.fields[k]); return o; };
  const roomCreate = (code, o) => fsReq('POST', `/rooms?documentId=${code}`, fields(o));
  const roomGet = async code => { const d = await fsReq('GET', `/rooms/${code}`); return d ? unfield(d) : null; };
  const roomPatch = (code, o) => fsReq('PATCH', `/rooms/${code}?currentDocument.exists=true&` + Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&'), fields(o));
  const roomDel = code => fsReq('DELETE', `/rooms/${code}`).catch(() => null);
  const failMsg = e => e && e.status === 403 ? '파이어베이스 규칙에 rooms가 없어요 · 콘솔에서 규칙을 더해 주세요' : e && e.status === 409 ? '같은 코드의 방이 있어요' : (e && e.message) || '연결하지 못했어요';


  // ---- 접속 목록·초대: presence/{uid} { name, lvl, z, r(균열 층), p(파티 중), t(ms), inv{ from, name, lvl, code, t, ok } } ----
  // 게임 중이면 HB_MS마다 내 자리를 올려요(PATCH, 돌아온 문서의 inv가 초대). 파티가 아닐 땐 INV_MS마다 제 문서를 읽어 초대를 확인하고,
  // 파티 창·균열 창이 열려 있으면 LIST_MS마다 runQuery로 STALE_MS 안에 올린 사람 목록. 규칙: presence는 로그인한 사람 모두 읽기, 제 문서만 쓰기, 남의 문서는 inv 칸만.
  const PR_KEY = 'dc_presence';
  const PR = { on: (localStorage.getItem(PR_KEY) || '1') !== '0', wrote: false, err: '', errAt: 0, errFor: 0, hbT: -1e9, pollT: -1e9, listT: -1e9, list: [], listAt: 0, busy: false, fetching: false, inv: null, invKey: '' };
  const inGame = () => { try { return typeof C !== 'undefined' && !!C && typeof G !== 'undefined' && !window.GALLERY && !window.titleOpen && !window.creatorScene && !G.pro; } catch (e) { return false; } };
  const presOk = () => HOST_OK && PR.on && inGame() && document.visibilityState !== 'hidden' && !(PR.errFor && performance.now() - PR.errAt < PR.errFor);
  const myRow = () => ({ name: String(C.name || '모험가').slice(0, 12), lvl: C.level | 0, z: zoneNow(), r: G.rift ? G.rift.depth | 0 : 0, p: S.on ? 1 : 0, t: Date.now() });
  const presPath = uid => `/presence/${encodeURIComponent(uid)}`;
  const mask = keys => keys.map(k => 'updateMask.fieldPaths=' + k).join('&');
  function presErr(e) {
    const st = e && e.status;
    if (st === 401) { AUTH = null; PR.err = ''; PR.errFor = 5000; }   // 토큰 만료: 다시 로그인
    else { PR.err = st === 403 ? '파이어베이스 규칙에 presence가 없어요 · 콘솔에서 규칙을 더해 주세요' : (e && e.message) || '접속 목록을 읽지 못했어요'; PR.errFor = st === 403 ? 600000 : 30000; }
    PR.errAt = performance.now(); fillLists();
  }
  async function heartbeat() {   // 내 자리 올리기 → 돌아온 문서에 inv가 있으면 초대
    if (PR.busy) return; PR.busy = true;
    try { const a = AUTH || await auth(), row = myRow(); const d = await fsReq('PATCH', presPath(a.uid) + '?' + mask(Object.keys(row)), fields(row)); PR.wrote = true; PR.err = ''; PR.errFor = 0; gotOwn(d); }
    catch (e) { presErr(e); } finally { PR.busy = false; }
  }
  async function pollInv() {   // 초대 확인(파티가 아닐 때)
    if (PR.busy) return; PR.busy = true;
    try { const a = AUTH || await auth(); const d = await fsReq('GET', presPath(a.uid)); PR.err = ''; PR.errFor = 0; gotOwn(d); } catch (e) { presErr(e); } finally { PR.busy = false; }
  }
  function gotOwn(d) {
    const o = d ? unfield(d) : {}, inv = o.inv && typeof o.inv === 'object' && o.inv.code && o.inv.from ? o.inv : null;
    const fresh = !!inv && Date.now() - (inv.t || 0) < INV_TTL && !(AUTH && inv.from === AUTH.uid) && !inv.ok;
    if (fresh && !S.on && S.state !== 'link' && S.state !== 'auth') { const key = inv.from + ':' + inv.code; if (PR.invKey !== key) { PR.invKey = key; PR.inv = inv; showInv(); } }
    else if (PR.inv && (!inv || !fresh)) hideInv();   // 초대한 쪽이 취소했거나 오래됐어요
  }
  const clearInv = uid => fsReq('PATCH', presPath(uid) + '?currentDocument.exists=true&updateMask.fieldPaths=inv', { fields: {} }).catch(() => null);   // inv 칸 지우기(마스크에만 있으면 지워져요)
  async function fetchList() {
    if (PR.fetching) return; PR.fetching = true;
    try {
      const a = AUTH || await auth();
      const q = { structuredQuery: { from: [{ collectionId: 'presence' }], where: { fieldFilter: { field: { fieldPath: 't' }, op: 'GREATER_THAN', value: { integerValue: String(Date.now() - STALE_MS) } } }, orderBy: [{ field: { fieldPath: 't' }, direction: 'DESCENDING' }], limit: 60 } };
      const r = await fsReq('POST', ':runQuery', q), rows = [];
      for (const it of Array.isArray(r) ? r : []) {
        if (!it.document) continue;
        const uid = String(it.document.name).split('/').pop(); if (uid === a.uid) continue;
        const o = unfield(it.document); rows.push({ uid, name: String(o.name || '모험가').slice(0, 12), lvl: o.lvl | 0, z: o.z == null ? -1 : o.z | 0, r: o.r | 0, p: !!o.p, t: +o.t || 0 });
      }
      rows.sort((x, y) => (x.p - y.p) || (y.t - x.t));
      PR.list = rows; PR.listAt = performance.now(); PR.err = ''; PR.errFor = 0;
    } catch (e) { presErr(e); }
    finally { PR.fetching = false; fillLists(); }
  }
  const whereOf = o => o.r > 0 ? `균열 ${o.r}층` : zoneName(o.z);
  function fillList(el) {
    const head = `<div class="ph"><span>접속 중 ${PR.on ? PR.list.length + '명' : ''}</span><button type="button" class="rf" title="새로 고침" aria-label="새로 고침">↻</button></div>`;
    let rows;
    if (!PR.on) rows = '<div class="pe">접속 목록에 보이기가 꺼져 있어요 · 켜면 다른 사람을 보고 초대할 수 있어요</div>';
    else if (PR.err) rows = `<div class="pe">${esc(PR.err)}</div>`;
    else if (!PR.listAt) rows = '<div class="pe">불러오는 중…</div>';
    else if (!PR.list.length) rows = '<div class="pe">지금 접속한 사람이 없어요 · 친구가 게임을 켜면 여기 보여요</div>';
    else rows = PR.list.map(o => `<div class="pr${o.p ? ' busy' : ''}" data-uid="${esc(o.uid)}"><b>${esc(o.name)}</b><small>Lv ${o.lvl} · ${esc(whereOf(o))}${o.p ? ' · 파티 중' : ''}</small><button type="button" class="iv"${o.p || S.state !== 'idle' ? ' disabled' : ''}>초대</button></div>`).join('');
    const html = head + rows;
    if (el._html === html) return; el._html = html; el.innerHTML = html;
  }
  const fillLists = () => { try { document.querySelectorAll('.coopbox .plist').forEach(fillList); } catch (e) {} };
  function listEl(L) {
    const el = document.createElement('div'); el.className = 'plist';
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation();
      if (b.classList.contains('rf')) { PR.listT = -1e9; PR.listAt = 0; fillLists(); fetchList(); }
      else if (b.classList.contains('iv')) { const o = PR.list.find(x => x.uid === b.closest('.pr').dataset.uid); if (o) invite(o); }
    });
    L.appendChild(el); fillList(el); return el;
  }
  // 「초대」: 방을 만들고 그 사람의 presence 문서 inv에 적어요. 그 뒤 INV_POLL_MS마다 그 문서를 보며 수락(inv.ok)·거절(inv 없음)·나감(오래된 t)을 알아채요
  async function invite(row) {
    if (S.state !== 'idle' || !row || !HOST_OK) return;
    S.inv = { uid: row.uid, name: row.name, lvl: row.lvl, at: Date.now(), ok: false };
    await make();
    if (S.state !== 'wait' || !S.inv) { S.inv = null; render(); return; }
    try { await fsReq('PATCH', presPath(row.uid) + '?currentDocument.exists=true&updateMask.fieldPaths=inv', fields({ inv: { from: AUTH.uid, name: String(C.name || '모험가').slice(0, 12), lvl: C.level | 0, code: S.code, t: Date.now() } })); }
    catch (e) { if (S.state === 'wait') fail(e && (e.status === 404 || e.status === 403) ? `${row.name}이(가) 나갔어요` : failMsg(e)); return; }
    render();
    clearInterval(invT);
    invT = setInterval(async () => {
      if (S.state !== 'wait' || !S.inv) { clearInterval(invT); return; }
      try {
        const d = await fsReq('GET', presPath(row.uid)), o = d ? unfield(d) : null;
        if (S.state !== 'wait' || !S.inv) return;
        if (!o || Date.now() - (+o.t || 0) > STALE_MS) { fail(`${row.name}이(가) 나갔어요`); return; }
        if (!o.inv || o.inv.code !== S.code) { fail(`${row.name}이(가) 초대를 거절했어요`); return; }
        if (o.inv.ok) { if (!S.inv.ok) { S.inv.ok = true; S.inv.okAt = Date.now(); render(); } if (Date.now() - S.inv.okAt > LINK_MS * 2) { clearInv(row.uid); fail(linkFailMsg()); } return; }
        if (Date.now() - S.inv.at > INV_TTL) { clearInv(row.uid); fail(`${row.name}이(가) 답하지 않았어요`); }
      } catch (e) { /* 다음에 */ }
    }, INV_POLL_MS);
  }
  // 초대받은 쪽: 창(#coopinv) 수락·거절
  let invEl = null, invHideT = 0;
  function showInv() {
    css();
    if (!invEl) {
      invEl = document.createElement('div'); invEl.id = 'coopinv'; document.body.appendChild(invEl);
      invEl.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation(); if (b.classList.contains('acc')) accept(); else decline(); });
    }
    const v = PR.inv;
    invEl.innerHTML = `<div class="pan"><div class="who"><b>${esc(v.name || '친구')}</b> Lv ${v.lvl | 0} 님이 파티에 초대했어요</div><small>수락하면 그 사람이 있는 곳으로 가요 · 몹 체력 ×2(균열 ×3)</small><div class="row"><button type="button" class="acc">수락</button><button type="button" class="dec">거절</button></div></div>`;
    invEl.classList.add('on'); try { sound('quest_banner'); } catch (e) {}
    clearTimeout(invHideT); invHideT = setTimeout(hideInv, Math.max(1000, INV_TTL - (Date.now() - (v.t || Date.now()))));
  }
  function hideInv() { PR.inv = null; clearTimeout(invHideT); if (invEl) invEl.classList.remove('on'); }
  async function accept() {
    const v = PR.inv; if (!v) return; hideInv();
    if (S.state === 'wait') cancel();
    if (S.state !== 'idle') return;
    try { toast('초대를 수락했어요<small>연결하는 중…</small>', 2); } catch (e) {}
    try { const a = AUTH || await auth(); await fsReq('PATCH', presPath(a.uid) + '?currentDocument.exists=true&updateMask.fieldPaths=inv.ok', fields({ inv: { ok: 1 } })); } catch (e) { /* 초대한 쪽은 연결로 알아요 */ }
    join(v.code);
  }
  function decline() { const v = PR.inv; if (!v) return; hideInv(); (async () => { try { const a = AUTH || await auth(); await clearInv(a.uid); } catch (e) {} })(); }
  function presence(on) {   // 「접속 목록에 나를 보이기」
    PR.on = !!on; try { localStorage.setItem(PR_KEY, on ? '1' : '0'); } catch (e) {}
    if (!on) { if (PR.wrote && AUTH) fsReq('DELETE', presPath(AUTH.uid)).catch(() => null); PR.wrote = false; PR.list = []; PR.listAt = 0; hideInv(); }
    else { PR.hbT = PR.listT = PR.pollT = -1e9; PR.err = ''; PR.errFor = 0; }
    fillLists();
  }
  const riftWinOpen = () => { try { return !!(townOpen && townOpen.type === 'rift' && $('townbox')); } catch (e) { return false; } };
  setInterval(() => {   // 게임 루프와 따로(창이 열려 멈춰 있어도)
    if (!presOk()) return;
    const now = performance.now();
    if (now - PR.hbT > HB_MS) { PR.hbT = now; heartbeat(); return; }
    if (!S.on && now - PR.pollT > INV_MS) { PR.pollT = now; pollInv(); }
    if ((partyOpen() || riftWinOpen()) && now - PR.listT > LIST_MS) { PR.listT = now; fetchList(); }
  }, FAST ? 150 : 500);

  // ---- WebRTC ----
  // 12/16 (사용자: 악몽 안에서 초대하면 "연결이 되지 않았어요" · 서로 다른 인터넷) — 다른 집 와이파이·모바일 데이터끼리는 공유기(대칭 NAT)·통신사가 직접 연결을 막을 때가 있어서
  // 중계 서버(TURN)를 거쳐요. TURN_URL은 중계 서버 계정을 받아 오는 주소(Metered: https://{앱}.metered.live/api/v1/turn/credentials?apiKey=…, 응답은 iceServers 배열),
  // 비어 있으면 예전처럼 STUN만(직접 연결만). 받은 계정은 TURN_TTL 동안 써요
  const TURN_URL = '';
  const TURN_TTL = 30 * 60000;
  const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const TURN = { list: null, at: 0 };
  async function iceServers() {
    const url = (TST && TST.turnUrl) || TURN_URL;
    if (!url) return STUN;
    if (!TURN.list || Date.now() - TURN.at > TURN_TTL) {
      try {
        const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000);
        const r = await fetch(url, { signal: ac.signal }).finally(() => clearTimeout(t)), j = await r.json();
        const L = Array.isArray(j) ? j : j && Array.isArray(j.iceServers) ? j.iceServers : null;
        if (r.ok && L && L.length) { TURN.list = L; TURN.at = Date.now(); }
      } catch (e) { console.warn('[coop] 중계 서버 계정을 못 받았어요', e && e.message); }
    }
    return TURN.list ? STUN.concat(TURN.list) : STUN;
  }
  async function makePc() {
    const c = new RTCPeerConnection({ iceServers: await iceServers() });
    c._ct = new Set();   // 모은 후보 종류(host·srflx·relay): 못 이었을 때 까닭을 알려 줘요
    c.addEventListener('icecandidate', ev => { const k = ev.candidate && (ev.candidate.type || (/ typ (\w+)/.exec(ev.candidate.candidate || '') || [])[1]); if (k) c._ct.add(k); });
    c.onconnectionstatechange = () => { if (c !== pc) return; if (c.connectionState === 'failed' || c.connectionState === 'closed') { if (S.on) lost('연결이 끊겼어요'); else if (S.state === 'link') fail(linkFailMsg()); } };   // 잇는 중에 실패하면 기다리지 않고 바로
    return c;
  }
  // 후보 모으기(SDP에 다 싣고 한 번에 보내요): 다 모이면 바로, 아니면 바깥 주소(srflx)나 중계(relay)를 하나라도 얻을 때까지 GATHER_MS까지 — 예전엔 2.5초에 끊어서
  // 느린 망에선 바깥 주소 없이(집 안 주소만) 보내 다른 인터넷끼리 못 이었어요
  const GATHER_MIN = 2500, GATHER_MS = 7000;
  const gather = c => new Promise(res => {
    if (c.iceGatheringState === 'complete') return res();
    const t0 = performance.now(), want = () => c._ct.has('relay') || (c._ct.has('srflx') && !(TURN.list && performance.now() - t0 < GATHER_MS - 2000));
    const done = () => { clearInterval(iv); res(); };
    const iv = setInterval(() => { const el = performance.now() - t0; if (el >= GATHER_MS || (el >= GATHER_MIN && want())) done(); }, 100);
    c.addEventListener('icegatheringstatechange', () => { if (c.iceGatheringState === 'complete') done(); });
  });
  const linkFailMsg = () => {
    const ct = pc && pc._ct;
    if (ct && !ct.has('srflx') && !ct.has('relay')) return '연결이 되지 않았어요 · 이 기기의 인터넷 주소를 못 얻었어요 (회사·학교 망이나 방화벽이 막을 수 있어요)';
    if (ct && !ct.has('relay')) return '연결이 되지 않았어요 · 서로 다른 인터넷끼리 직접 잇는 길이 막혔어요 (중계 서버가 없으면 같은 와이파이·PC에서만 될 수 있어요)';
    return '연결이 되지 않았어요 · 중계 서버로도 잇지 못했어요 · 잠시 뒤 다시 해 보세요';
  };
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
      pc = await makePc(); chEv = pc.createDataChannel('ev', { ordered: true }); chSt = pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 }); wire(chEv); wire(chSt);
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
      pc = await makePc(); pc.ondatachannel = ev => { const ch = ev.channel; if (ch.label === 'ev') chEv = ch; else if (ch.label === 'st') chSt = ch; wire(ch); };
      await pc.setRemoteDescription({ type: 'offer', sdp: r.offer });
      await pc.setLocalDescription(await pc.createAnswer()); await gather(pc);
      if (cancelled) return;
      await roomPatch(code, { guest: AUTH.uid, answer: pc.localDescription.sdp });
      S.state = 'link'; S.guest = true; render(); linkWatch();
    } catch (e) { fail(failMsg(e)); }
  }
  function linkWatch() { clearTimeout(linkT); linkT = setTimeout(() => { if (!S.on && S.state === 'link') fail(linkFailMsg()); }, TURN.list ? LINK_MS + 10000 : LINK_MS); }   // 중계를 거치면 조금 더 걸려요
  function fail(msg) { if (S.host && S.code) roomDel(S.code); if (S.inv) clearInv(S.inv.uid); teardown(); S.note = msg; render(); }   // 방장이 기다리다 실패하면 방 문서도 치워요
  function cancel() { cancelled = true; if (S.host && S.code) roomDel(S.code); if (S.inv) clearInv(S.inv.uid); teardown(); S.note = ''; render(); }
  function teardown() {
    clearInterval(pollT); clearTimeout(linkT); clearInterval(invT);
    try { if (chEv) chEv.close(); } catch (e) {} try { if (chSt) chSt.close(); } catch (e) {} try { if (pc) pc.close(); } catch (e) {}
    pc = chEv = chSt = null; ghReset(); NI.clear(); HITQ = []; FXQ = []; lastPose = {}; heldOn = false; sigC = ''; deadSent = false; deadAt = 0;
    const wasOn = S.on, host = S.host;
    Object.assign(S, { on: false, host: false, guest: false, state: 'idle', code: '', inv: null, synced: false, hostReady: false, hz: null, hinfo: null, follow: null, door: null, doorSent: '', sentU: null, gz: null, stay: false, layAsk: '', decoBad: false });
    P = null; PR.hbT = -1e9;   // 접속 목록의 '파티 중' 표시를 바로 고쳐요
    if (wasOn) { if (host) coopHpOffAll(); hud(); }
  }
  function connected() {
    clearTimeout(linkT); S.on = true; S.state = 'on'; S.note = ''; lastRx = performance.now();
    P = { name: '친구', lvl: 1, best: 0, C: null, ST: null, M: mirror(), dead: false, ready: false, apart: false, zone: null, hp: 1, mhp: 1 };
    if (S.host) { roomDel(S.code); S.hostReady = !G.changing; S.hz = zoneNow(); }   // 이미 어떤 구역에 있는 채로 이어졌어요
    clearInterval(invT); if (S.inv) { clearInv(S.inv.uid); S.inv = null; } else if (S.guest && AUTH) clearInv(AUTH.uid);   // 초대로 이어졌으면 상대 문서의 초대는 지워요
    PR.hbT = -1e9; hideInv();
    send({ t: 'hi', ...hello() }); sigC = mySig();   // 보낸 것 그대로가 기준: 이은 뒤 1초 안에 바뀐 것(마지막 장 맡기 등)도 다시 보내요
    close();   // 파티 창은 닫고(게임이 멈춰 있지 않게) 알림으로
    render(); hud(); try { sound('level'); } catch (e) {}
    try { toast(S.host ? `친구가 파티에 들어왔어요<small>내가 있는 곳으로 와요 · 구역을 옮기면 따라와요</small>` : `파티에 들어왔어요<small>방장이 있는 곳으로 가요</small>`, 3); } catch (e) {}
  }
  function lost(msg) {
    if (!S.on) return;
    const guest = S.guest, shared = (S.synced || !!S.follow) && !(typeof MAP !== 'undefined' && MAP && MAP.town);   // 친구가 방장의 세상에 있었으면 그 몹은 거울뿐이라 마을로
    teardown(); S.note = msg; render();
    try { toast(`${msg}<small>${guest && shared ? '마을로 돌아가요' : '혼자서 이어 가요'}</small>`, 3); } catch (e) {}
    if (guest && shared && !G.changing) { G.rift = null; G.over = false; changeZone(-1, 'start'); }
  }
  const mySig = () => JSON.stringify([C.level, C.equip, C.skills, C.para]);   // 이게 바뀌면 'hi'를 다시 보내요 (tick)
  // 친구에게 보내는 나: 이름·레벨·최고층·그리는 데 필요한 캐릭터(가방·창고·기록은 뺌)·지금 있는 곳
  function hello(re) {
    const c = {}; for (const k in C) if (!['bag', 'stash', 'stashTabs', 'opened', 'found', 'bagLost', 'quests', 'ach', 'seeds', 'met', 'tut', 'story'].includes(k)) c[k] = C[k];
    return { name: C.name || '모험가', lvl: C.level | 0, best: C.riftBest | 0, C: c, Z: zoneInfo(null, null, re), v: VER };
  }
  // 지금 있는 곳(방장 → 친구): 구역·씨앗·균열이면 층 정보. z·side를 주면 그리로 가는 길(changeZone 맨 앞)
  // 씨앗: 가는 길이면 changeZone이 실제로 굽는 씨앗(균열이면 층 씨앗, 아니면 C.seeds[z]) — 예전엔 같은 구역으로 가는 길(쉼터 등불로 길 바꾸기 restartRun)에
  // 지금 지도의 옛 씨앗을 보내서 친구는 옛 지도에 남고 방장만 새 지도였어요. 지금 있는 곳이면 지금 지도의 씨앗(굽는 중이면 굽고 있는 씨앗)
  const zoneNow = () => typeof MAP !== 'undefined' && MAP ? (MAP.town ? -1 : MAP.zone) : (C.zone | 0);
  // 지도 틀(12/7): 방장은 구역 정보에 그 지도 틀(map.js generateZone 결과 JSON, 약 7~9KB)을 같이 실어요 → 친구는 처음부터 방장 지도 틀로 구워요.
  // 예전엔 친구가 제 기기로 같은 씨앗의 지도를 먼저 굽고, 방장이 다 구운 뒤 명단의 지문(ms)이 다르면(기기마다 수학 함수 끝자리가 달라 조금이라도 어긋나면) 방장 지도 틀을 받아 한 번 더 구웠어요
  function zoneInfo(z, side, noL) {
    const going = z != null;
    if (!going) { z = zoneNow(); side = 'start'; }
    const R = G.rift && G.rift.z === z && z >= 0 ? { depth: G.rift.depth, z: G.rift.z, seed: G.rift.seed, L: G.rift.L, mods: G.rift.mods.slice() } : null;
    const seed = z < 0 ? 0 : R ? R.seed : (!going && typeof MAP !== 'undefined' && MAP && !MAP.town && MAP.zone === z && !G.changing ? MAP.seed : C.seeds[z]);
    return { z, side: side || 'start', seed, R, L: S.host && !noL ? layFor(z, seed) : null };
  }
  const zoneName = z => z < 0 ? (typeof TOWN_NAME !== 'undefined' ? TOWN_NAME : '마을') : ZONES[z] ? ZONES[z].name : '어딘가';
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
        P.name = m.name; P.lvl = m.lvl; P.best = m.best; P.C = m.C; if (m.Z) P.zone = m.Z.z;
        const C0 = C, ST0 = ST; C = P.C; try { P.ST = computeStats(); } catch (e) { P.ST = ST0; } finally { C = C0; ST = ST0; }
        P.M.maxHp = P.ST ? P.ST.maxHp : 1; P.M.hp = P.M.maxHp;
        if (!m.re) verCheck(m.v);
        render(); hud();
        if (S.guest && m.Z && !m.re) follow(m.Z);   // 파티에 들어오면 방장이 있는 곳으로 (re: 장비·스킬이 바뀌어 다시 보낸 것이면 안 따라감)
        return;
      }
      case 'p': {   // 자세
        const M = P.M; if (M._tx == null || hyp(m.x - M.x, m.y - M.y) > 4) { M.x = m.x; M.y = m.y; }
        M._tx = m.x; M._ty = m.y; M._tyaw = m.yaw; P.hp = m.hp; P.mhp = m.mhp; M.hp = m.hp; M.maxHp = m.mhp;
        if (m.f) for (const k in m.f) M[k] = m.f[k];
        return;
      }
      case 'dead': P.dead = true; P.M.dead = true; P.M.hp = 0; hud(); return;
      case 'alive': P.dead = false; P.M.dead = false; if (m.x != null) { P.M.x = P.M._tx = m.x; P.M.y = P.M._ty = m.y; } hud(); return;
      case 'leave': lost(`${P.name}이(가) 파티를 나갔어요`); return;
      case 'end': lost(`방장이 파티를 끝냈어요`); return;
      // ---- 어디로 (방장이 이끌고 친구가 따라가요) ----
      case 'zone': if (S.guest) { if (S.synced || S.follow || (G.changing ? S.gz : zoneNow()) === m.Z.z) follow(m.Z); else { S.hinfo = m.Z; S.hz = m.Z.z; try { toast(`방장이 ${zoneName(m.Z.z)}(으)로 갔어요<small>메뉴 「파티」의 「방장에게 가기」로 따라갈 수 있어요</small>`, 3); } catch (e) {} hud(); } } return;   // 떨어져 있어도 방장이 내가 있는(가는) 구역으로 오면 방장 지도로 붙어요
      case 'ready': if (S.host) { P.ready = true; P.apart = false; P.zone = m.z; if (!S.hostReady && !G.changing) { S.hostReady = true; S.hz = zoneNow(); }
        const same = m.z === S.hz && (m.s == null || m.z < 0 || G.changing || MAP.seed === m.s);   // 씨앗까지 같아야 같은 지도
        if (S.hostReady && same) sendRoster(); else if (S.hostReady && !G.changing) send({ t: 'zone', Z: zoneInfo() }); hud(); } return;
      case 'lay?': if (S.host && !G.changing && zoneNow() === m.z) { S.synced = false; if (P) P.ready = false; send({ t: 'lay', z: MAP.zone, s: MAP.seed, R: zoneInfo().R, L: rawLayout() }); hud(); } return;   // 친구 지도 틀이 달라요: 내 것을 통째로 (친구가 다시 굽는 동안은 같이 있지 않은 것으로: 응답 없음 판정이 길어요)
      case 'lay': if (S.guest && m.L && !G.changing && zoneNow() === m.z) { LAYS.set(`${m.z}:${m.s}`, m.L); while (LAYS.size > 6) LAYS.delete(LAYS.keys().next().value); follow({ z: m.z, seed: m.s, side: 'start', R: m.R || null }, m.L); } return;
      case 'apart': if (S.host) { P.ready = false; P.apart = true; P.zone = m.z; const was = S.synced; S.synced = false; coopHpOffAll(); hud(); render(); if (was) try { toast(`${P.name}이(가) ${zoneName(m.z)}(으)로 갔어요<small>파티는 그대로 · 구역을 옮기면 다시 따라와요</small>`, 3); } catch (e) {} } return;
      case 'go': if (S.host) hostGo(m); return;
      case 'nogo': if (S.guest) try { setStatus(m.why, 2.6); } catch (e) {} return;
      case 'roster': if (S.guest && S.follow && S.follow.z === zoneNow()) takeRoster(m); return;
      case 'spawn': if (S.guest && S.synced) for (const en of m.E) spawnFrom(en); return;
      case 'm': if (S.guest && S.synced) takeSnap(m); return;
      case 'door': if (S.guest) S.door = m.D; return;
      case 'ev': if (S.guest && S.synced) takeEv(m.V); return;
      case 'curse': if (S.host && S.synced && G.curse && G.curse.state === 'idle' && !G.changing) try { openCurse(G.curse); } catch (e) {} return;   // 친구가 저주 상자를 열었어요
      case 'rest': if (S.host) hostRest(); return;
      case 'haz': if (S.synced && !G.changing) takeHaz(m.L); return;   // 위험 지대 (두 화면 똑같이)
      case 'fxr': if (S.guest && S.synced && !G.changing) takeFx(m.F); return;   // 방장 몹 루프의 그림·소리
      case 'mst': if (S.host && S.synced && G.merch && m.L) stockPut(G.merch.stock, m.L); return;   // 친구가 떠돌이 상인과 사고팔았어요
      case 'lit': if (S.synced && !G.changing) takeLit(m.k); return;
      case 'way': if (S.synced && !G.changing) takeWay(m.z); return;
      case 'dopen': if (S.host) try { openDoor(); } catch (e) {} return;
      case 'bwpull': if (S.host && window.BossWake) try { BossWake.req(m.i); } catch (e) {} return;   // 친구가 보스 깨우기 장치를 건드렸어요 (bosswake.js: 검 뽑기·등불·거미줄·북…)
      case 'phase': if (S.guest && S.synced) { const b = m.u != null ? byUid(m.u) : null; try { phaseStart(b || null); } catch (e) {} } return;
      case 'gone': if (S.guest) { const U = new Set(m.U); G.enemies = G.enemies.filter(e => !e.net || !U.has(e.uid)); } return;
      case 'die': if (S.guest) { const e = byUid(m.u); if (e) { e.netDie = true; e.lastHit = m.lh ? { ...m.lh, t: G.time } : e.lastHit; e.hp = 0; e.x = e._tx ?? e.x; e.y = e._ty ?? e.y; killEnemy(e); } } return;
      case 'hit': if (S.host) for (const h of m.H) applyHit(h); return;
      case 'fx': if (S.guest) for (const [u, d, crit, h] of m.H) { const e = byUid(u); if (!e || !alive(e)) continue; { const pend = Math.max(0, (e._hpL ?? e.hp) - e.hp), base = h != null ? h : (e._hpL ?? e.hp) - d; e._hpL = base; e.hp = base - pend; } e.flash = .1; e.squash = .14; addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), d, crit ? SIGNAL : WHITE, crit, e); try { hitPfx(e, crit, null); } catch (err) {} } return;
      case 'hurt': if (S.guest) { const A = m.u != null ? byUid(m.u) : null; G.atkE = A && alive(A) ? A : null; try { hurtPlayer(m.raw, m.fx, m.fy, m.lvl, m.strong, m.src); } finally { G.atkE = null; } } return;
      case 'proj': if (S.guest) { for (const l of m.L || []) G.lobs.push(l); for (const o of m.O || []) G.orbs.push(o); for (const a of m.A || []) G.foeArrows.push(a); } return;
      case 'sig': if (S.guest) { G.sigs = G.sigs || []; for (const g of m.S) G.sigs.push(upk(g, 0)); } return;
      case 'doom': if (S.guest && window.Doom) Doom.netStart(byUid(m.u), m); return;   // 즉사기: 같은 바닥을 그리고 나만 판정
      case 'nmp': case 'nms': case 'nmc': case 'nmk': case 'nmw': case 'nmt': case 'nmg': if (S.guest && window.Nightmare) Nightmare.net(m); return;   // 악몽 보스: 패턴·봉인·사슬·전멸·남은 시간 (nightmare.js)
      case 'doomx': if (S.guest && window.Doom) Doom.netEnd(byUid(m.u), m.why); return;
      // ---- 드롭·상자·출구 ----
      case 'drop': if (S.guest) G.drops.push({ ...m.d, net: true }); return;
      case 'toss': if (S.host && S.synced && m.d && m.d.item && !G.drops.some(x => x.id === m.d.id)) G.drops.push({ ...m.d }); return;   // 친구가 버린 아이템: 방장 세상에 보통 드롭으로(줍기는 take/took 그대로)
      case 'take': if (S.host) { const d = G.drops.find(x => x.id === m.id); if (d) { G.drops = G.drops.filter(x => x !== d); send({ t: 'took', id: m.id, who: 'g' }); } } return;
      case 'took': if (S.guest) { const d = G.drops.find(x => x.id === m.id); if (!d) return; if (m.who === 'g') { d.mine = true; if (pickUp(d) === false && !G.drops.includes(d)) G.drops.push(d); } else G.drops = G.drops.filter(x => x !== d); } return;
      case 'chest': { const c = (G.chests || []).find(x => x.i === m.i); if (!c || c.open) return; c.net = true; openChest(c); return; }
      case 'exit': if (S.host && G.rift && G.rift.cleared && !G.changing) { try { toast(`${P.name}이(가) 아래층 길로 들어가요`, 2); } catch (e) {} startRift(G.rift.depth + 1); } return;
    }
  }
  const byUid = u => G.enemies.find(e => e.uid === u), NI = new Map();   // NI: 친구 쪽, 방장이 붙인 짧은 번호 → 몹

  // ---- 파티 이동: 방장이 이끌고 친구가 따라가요 ----
  // 방장 changeZone 맨 앞: 어디로 가는지(구역·씨앗·균열 층) 알려요. 친구 changeZone 맨 앞: 따라가는 길이면 그대로, 제 발로 가면 파티와 떨어져요(apart)
  function zoneChange(z, side) {
    if (!S.on) return;
    if (S.host) { S.synced = false; S.hostReady = false; S.hz = z; S.sentU = null; S.doorSent = ''; if (P) P.ready = false; FXQ = []; send({ t: 'zone', Z: zoneInfo(z, side) }); hud(); return; }
    if (S.follow && S.follow.z === z) { S.follow.go = true; S.gz = z; return; }   // 따라가는 길(또는 기다리던 길로 제 발로)
    S.gz = z;
    const H = S.hinfo, inR = !!(G.rift && G.rift.z === z);
    if (H && H.z === z && !!H.R === inR) {   // 방장이 있는 구역으로 제 발로(귀환 뒤 이정표 돌·마을 문·쓰러져 마을부터…): 제 씨앗으로 따로 열지 않고 방장 지도로 붙어요 (12/6, 예전엔 같은 구역인데 둘이 다른 지도였어요)
      S.follow = { z, seed: H.seed, side: side || 'start', R: H.R || null, go: true, L: H.L || null }; S.synced = false; S.door = null; HITQ = [];
      if (H.R) G.rift = { depth: H.R.depth, z: H.R.z, seed: H.R.seed, L: H.R.L, mods: H.R.mods.slice(), cleared: false };
      hud(); return;
    }
    S.follow = null; S.synced = false; S.door = null; HITQ = [];
    send({ t: 'apart', z });
    hud();
  }
  function zoneReady(z) {   // changeZone 끝
    S.zone = z; ghReset();
    if (!S.on) return;
    if (S.host) { S.hostReady = true; S.hz = z; if (P && P.ready) { if (P.zone === z) sendRoster(); else send({ t: 'zone', Z: zoneInfo() }); } hud(); return; }   // 친구가 옛 구역으로 준비됐다고 했으면(내가 굽는 동안 들어옴) 지금 자리를 한 번 더
    if (S.follow && S.follow.z === z) {
      if (z < 0 || MAP.seed === S.follow.seed) arrive(z);
      else S.follow.go = false;   // 방장을 따라가기 전부터 제 씨앗으로 같은 구역을 굽던 중이었어요: tick의 followNow가 방장의 씨앗으로 다시 구워요
    }
  }
  const seedOf = z => S.on && S.guest && S.follow && S.follow.z === z && z >= 0 ? S.follow.seed : null;   // changeZone: 따라갈 땐 방장의 씨앗
  // 지도 틀(map.js generateZone)도 방장 것 그대로 (12/6): 같은 씨앗이면 보통 같은 지도지만, 게임 판이 다르거나 기기마다 수학 함수(sin·cos·atan2)의 끝자리가 다르면
  // 빈터·길·상자 자리가 어긋날 수 있어요. 명단(roster)에 방장 지도 틀의 지문(ms)을 싣고, 친구 것과 다르면 방장 지도 틀(약 10KB, 'lay')을 받아 그대로 다시 구워요
  let rawK = '', rawS = '';
  function rawLayout() {   // 지금 지도의 틀(JSON). 제 씨앗으로 만든 지도면 같은 씨앗으로 한 번 더 만들어 봐요(같은 기기에선 늘 같음)
    if (typeof MAP === 'undefined' || !MAP || MAP.town || MAP.arena || MAP.cave || !(MAP.zone >= 0)) return '';
    const k = `${MAP.zone}:${MAP.seed}`;
    if (rawK !== k) { rawK = k; try { rawS = JSON.stringify(generateZone(MAP.zone, MAP.seed)); } catch (e) { rawS = ''; } }
    return rawS;
  }
  function layFor(z, seed) {   // 방장: 그 구역·씨앗의 지도 틀(JSON). rawLayout과 같은 자리에 기억해 두어 명단 지문(ms)도 같은 글을 봐요
    if (!(z >= 0) || seed == null) return null;
    const k = `${z}:${seed}`;
    if (rawK !== k || !rawS) { try { rawS = JSON.stringify(generateZone(z, seed)); rawK = k; } catch (e) { rawK = ''; rawS = ''; return null; } }
    return rawS;
  }
  const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  const layHash = () => { const r = rawLayout(); return r ? strHash(r) : ''; };
  const LAYS = new Map();   // 받아 둔 방장 지도 틀 (구역:씨앗 → JSON), 같은 지도로 다시 가면 또 써요
  function layoutOf(z) {   // changeZone이 지도를 만들 때: 방장 지도 틀을 받은 길이면 그것(새 사본), 아니면 null(제 씨앗으로 만들어요)
    if (S.on && S.host) {   // 방장: 친구에게 보낸 지도 틀(zoneInfo → layFor) 그대로 구워요 — 같은 씨앗을 다시 만들면 혹시라도 달라질 수 있는 일을 막아요(12/7: 예전 map.js는 무작위 비교 정렬 탓에 부를 때마다 달랐어요)
      const sd = G.rift && G.rift.z === z ? G.rift.seed : C.seeds[z];
      if (z >= 0 && rawS && rawK === `${z}:${sd}`) try { return JSON.parse(rawS); } catch (e) {}
      return null;
    }
    rawK = '';
    const F = S.on && S.guest ? S.follow : null;
    if (!F || F.z !== z || z < 0) return null;
    const J = F.L || LAYS.get(`${z}:${F.seed}`); if (!J) return null;
    try { const L = JSON.parse(J); rawK = `${z}:${L.seed}`; rawS = J; return L; } catch (e) { return null; }
  }
  // 꾸밈 지문(막는 장애물·상자·등불): 지도 틀이 같아도 다르면 두 화면이 어긋나요 — 시험·콘솔에서 보려고 남겨요
  const decoHash = () => { try { return strHash(JSON.stringify([(typeof OBSTACLES !== 'undefined' ? OBSTACLES : []).filter(o => o && o.solid).map(o => [Math.round(o.x * 10), Math.round(o.y * 10)]), (G.chests || []).map(c => [Math.round(c.x * 10), Math.round(c.y * 10), c.tier | 0]), (MAP.lanterns || []).length])); } catch (e) { return ''; } };
  // 친구: 방장이 있는 곳으로. 지도를 굽는 중이면 tick이 끝난 뒤에(S.follow.go), 같은 구역·같은 씨앗이면 다시 굽지 않고 바로
  function follow(Z, L) {
    if (!S.on || !S.guest || !Z) return;
    S.hinfo = Z; S.hz = Z.z; S.follow = { z: Z.z, seed: Z.seed, side: Z.side || 'start', R: Z.R || null, go: false, L: L || Z.L || null }; S.synced = false; S.door = null; HITQ = [];
    followNow(); hud();
  }
  function followNow() {
    const F = S.follow; if (!F || F.go || G.changing) return;
    const shop = typeof townOpen !== 'undefined' && townOpen;
    if (shop && MAP && MAP.town && F.z >= 0) { if (!F.said) { F.said = 1; try { setStatus(`방장이 ${zoneName(F.z)}(으)로 가요 · 창을 닫으면 따라가요`, 4); } catch (e) {} } return; }   // 마을 가게 창을 보는 중이면 닫을 때까지 기다려요
    F.go = true;
    close();   // 파티 창은 닫고
    const dead = G.over;
    const here = !dead && zoneNow() === F.z && !(F.L && rawLayout() !== F.L) && (F.z < 0 || MAP.seed === F.seed);   // 쓰러져 있었으면 같은 구역이어도 다시 열어요(respawn: 체력·자리·죽음 글) — 방장이 「던전 초입부터」를 고른 때 · 방장 지도 틀을 받았으면(F.L) 다시 구워요
    if (!here) try { if (shop) closeTown(); } catch (e) {}   // 마을 창은 닫고 출발
    try { const d = $('deathui'); if (d) d.remove(); } catch (e) {}
    G.over = false; deadAt = 0;   // 일어났다는 알림('alive')은 tick이 보내요
    G.rift = F.R ? { depth: F.R.depth, z: F.R.z, seed: F.R.seed, L: F.R.L, mods: F.R.mods.slice(), cleared: false } : null;
    if (here) { S.stay = !!MAP.town; arrive(F.z); return; }
    const msg = F.R ? `균열 ${F.R.depth}층 · 같이<small>몬스터 Lv ${F.R.L} · ${F.R.mods.map(id => RIFT_MODS.find(m => m.id === id)).filter(Boolean).map(m => `${m.bad ? '▼' : '▲'} ${m.n}(${m.d})`).join(' · ')}</small>` : `${P ? P.name : '방장'}을(를) 따라<small>${zoneName(F.z)}</small>`;
    changeZone(F.z, F.side, msg);
    try { sound('gate'); } catch (e) {}
  }
  function arrive(z) {   // 친구: 방장의 구역에 닿았어요 → 내 몹·드롭·행사는 치우고(방장이 보내 줘요) 명단을 부탁
    G.enemies = G.enemies.filter(e => e.yard); G.drops = []; G.merch = null; G.curse = null; G.lobs = []; G.orbs = []; G.foeArrows = []; G.sigs = [];   // 떠돌이 상인·저주 상자는 방장 것이 'ev'로 와요
    send({ t: 'ready', z, d: G.rift ? G.rift.depth : -1, s: z < 0 ? 0 : MAP.seed });
  }
  const goHost = () => { if (S.on && S.guest && !S.synced && S.hinfo) follow(S.hinfo); };   // 「방장에게 가기」
  // 이정표 돌(game.js wayGo 맨 앞): 친구가 같이 있을 때 다른 구역으로 가면 방장에게 부탁해 둘이 같이 가요(혼자 가면 둘이 다른 지도). 마을로 가는 건 제 발로(가게 볼일)
  function wayReq(z) {
    if (!S.on || !S.guest || !S.synced || z < 0 || G.changing || z === zoneNow()) return false;
    send({ t: 'go', z, side: 'way' }); try { setStatus(`방장과 함께 ${zoneName(z)}(으)로 가요`, 2); } catch (e) {}
    return true;
  }
  // 방장: 친구가 출구에 닿았어요(go) → 보스와 싸우는 중·쓰러짐·잠긴 길이 아니면 같이 가요
  function hostGo(m) {
    if (G.changing) return;
    const why = G.over ? '방장이 쓰러져 있어요' : G.enemies.some(e => e.type === 'boss' && e.awake && alive(e) && !e.yard) ? '방장이 보스와 싸우는 중이에요' : m.z >= 0 && gateLock(m.z) ? gateLock(m.z) : '';
    if (why) { send({ t: 'nogo', why }); return; }
    try { toast(`${P.name}을(를) 따라<small>${zoneName(m.z)}</small>`, 2); } catch (e) {}
    try { if (typeof townOpen !== 'undefined' && townOpen) closeTown(); } catch (e) {}
    changeZone(m.z, m.side || 'start');
  }
  // 쉼터 등불(길 바꾸기 restartRun): 친구가 같이 있을 때 켜면 방장에게 부탁해요 — 제 발로 새 길을 열면 파티와 떨어져 둘이 다른 지도였어요
  function rest() {
    if (!S.on || !S.guest || !S.synced) return false;
    if (exitT > performance.now() - 2000) return true;
    exitT = performance.now(); send({ t: 'rest' });
    try { setStatus('방장에게 새 길을 부탁했어요', 2); } catch (e) {}
    return true;
  }
  function hostRest() {
    if (G.changing || MAP.town) return;
    const why = G.over ? '방장이 쓰러져 있어요' : G.enemies.some(e => e.type === 'boss' && e.awake && alive(e) && !e.yard) ? '방장이 보스와 싸우는 중이에요' : G.paused ? '방장이 창을 보고 있어요' : '';
    if (why) { send({ t: 'nogo', why }); return; }
    try { toast(`${P.name}이(가) 쉼터 등불에서 새 길을 열어요`, 2); } catch (e) {}
    try { restartRun(); } catch (e) { console.warn(e); }
  }
  // 떠돌이 상인·저주 상자(방장의 evRoll): 자리·상태만 보내요. 상인의 물건은 친구가 제 레벨로 따로 꾸려요(사는 건 각자) · 저주 상자는 방장이 돌리고
  // (물결 몹은 몹 거울로), 친구가 열면 방장에게 부탁('curse'), 열리면 친구도 제 몫 보상(물약·경험치·보호 주문서)을 받아요(장비·골드는 방장 드롭)
  const evPkt = () => ({ m: G.merch ? [r2(G.merch.x), r2(G.merch.y), r2(G.merch.yaw || 0)] : null, s: G.merch ? stockSig(G.merch.stock) : '', c: G.curse ? { x: r2(G.curse.x), y: r2(G.curse.y), s: G.curse.state } : null });
  function takeEv(V) {
    const m = V.m, M = G.merch;
    if (!m) { if (M) G.merch = null; }
    else if (!M || !M.net || hyp(M.x - m[0], M.y - m[1]) > .05) {
      let stock = null; try { stock = stockGrid([], ['idsc', 'ward', 'pot']); if (V.st) stockPut(stock, V.st); } catch (e) {}
      G.merch = { x: m[0], y: m[1], yaw: m[2], stock, net: true };
      if (stock) try { toast('<b>떠돌이 상인 미로</b>가 어딘가에 짐을 풀었어요<small>지도의 가방 표시 · 마을보다 좋은 물건을 팔아요</small>', 3); } catch (e) {}
    }
    else if (V.st && M && M.stock) stockPut(M.stock, V.st);   // 방장 쪽 물건이 바뀌었어요(누가 사고팔았어요)
    const c = V.c, Cu = G.curse;
    if (!c) { if (Cu) G.curse = null; return; }
    if (!Cu || !Cu.net || hyp(Cu.x - c.x, Cu.y - c.y) > .05) { G.curse = { x: c.x, y: c.y, state: c.s, t: c.s === 'idle' ? 0 : 9, foes: [], net: true }; return; }
    if (Cu.state === c.s) return;
    const was = Cu.state; Cu.state = c.s; Cu.t = 0;
    try {
      if (c.s === 'fight' && was === 'idle') {
        pfx('dark-explosion', Cu.x, Cu.y, { z: .5, r: .9, life: .6, palette: VOID_PAL }); G.shake = Math.max(G.shake, .12); sound('sig_warn');
        toast('<b>저주받은 상자</b>의 봉인이 풀렸어요!<small>쏟아지는 저주를 모두 물리치면 상자가 열려요</small>', 3);
      } else if (c.s === 'open') {
        const L = Math.min(LV_CAP, areaLevel(MAP.zone) + 2);
        pfx('holy-pillar', Cu.x, Cu.y, { z: 0, r: .8, life: .8 }); pfx('mana-burst', Cu.x, Cu.y, { z: .6, r: .8, life: .6, palette: ELEM_PAL.light }); burst(Cu.x, Cu.y, 1, 14, [255, 214, 120]);
        C.ac = C.ac || {}; C.ac.curse = (C.ac.curse || 0) + 1; C.potions = 3; C.mpots = 3; gainXp(mobXp(L) * 6); C.scrolls = (C.scrolls || 0) + 2; saveDirty = true;
        sound('rare'); toast('저주가 걷히고 상자가 열렸어요!<small>📜 보호 주문서 2장 · 물약 가득 · 장비는 상자 둘레에</small>', 3); hud();
      }
    } catch (e) { console.warn(e); }
  }
  // ---- 게임 판 확인 (12/6) ----
  function verCheck(v) {
    if (!VER || !P) return;   // 아티팩트 사본처럼 ?v=가 없는 곳
    P.ver = v || '';
    P.verBad = P.ver === VER ? 0 : !P.ver || P.ver < VER ? 1 : 2;   // 1: 상대가 예전 판(예전 판은 v를 안 보내요) · 2: 내가 예전 판 (자릿수가 같은 숫자라 글자로 견줘요)
    if (!P.verBad) return;
    P.verN = 0; P.verSy = 0; verToast(); try { sound('fail'); } catch (e) {}
  }
  function verToast() { try { toast(`${esc(verNote())}<small>판이 다르면 두 화면이 어긋나요</small>`, 6); setStatus(verNote(), 8); } catch (e) {} }   // 이어진 뒤 '같이'·상인 알림이 덮으니 tick이 두 번 더 띄워요
  const verNote = () => !P || !P.verBad ? '' : P.verBad === 2 ? '내 게임이 예전 판이에요 · 새로 고침(앱은 껐다 켜기)한 뒤 다시 파티를 맺어 주세요' : `${P.name}의 게임이 예전 판이에요 · 친구에게 새로 고침(앱은 껐다 켜기)을 부탁해 주세요`;

  // ---- 두 화면 똑같이 (12/6, 사용자: "모든 플레이시, 화면이 같아야해. 방장이랑 플레이어랑") ----
  // 위험 지대: 몹·보스가 만든 것(불길·불씨·낙하물·바위판·안개·포자 구름·던전 거미줄·독 웅덩이·실 뭉치·폭탄·광차·용의 어둠·오우거 묶기·땅 울림·바닥 고리)과
  // 내 둘레에 떨어지는 지형 낙하물(보스방 낙하물·협곡 낙석·첨탑 낙뢰)을 상대 화면에도 같은 자리·같은 시각으로 보내요('haz'). 상대 쪽에서도 그대로 돌고, 맞는 건 저마다 제 캐릭터만
  // (몹 거울은 환경 피해를 안 받아요: game.js envHit·dungeon.js 폭발·광차). 방장 몹 루프(창 B)에서는 그림(pixelfx·소리·불티·흙먼지·돌·금·숫자)도 같이 적어 보내요('fxr').
  // 안 보내는 것: 죽을 때 생기는 것(상대도 그 죽음을 다시 돌려요), 다른 위험에서 생기는 것(낙하물 → 불길처럼 상대 쪽에서도 생겨요), 내 스킬이 만든 것(상대 그림자 세계가 다시 만들어요), 즉사기(따로 'doom')
  const HAZ = ['flames', 'bombs', 'icicles', 'spikes', 'mists', 'clouds', 'fx', 'dnBombs', 'dnBooms', 'dnCarts', 'dnLines', 'dnPools', 'dnShots', 'dnWebs', 'drOrbs', 'drVoids', 'ogBinds', 'ogWaves', 'nkHz'];   // nkHz: 악몽의 성 위험 지대 (nmkeep.js)
  const HZ = { d: 0, fx: false, hold: 0, mute: 0, q: [], f: [] };
  function hzMark() { for (const k of HAZ) { const L = G[k]; if (Array.isArray(L)) for (const o of L) if (o && typeof o === 'object' && !o._hz) o._hz = 1; } }   // 지금 있는 건 다 '본 것'
  function hzTake() {
    for (const k of HAZ) { const L = G[k]; if (!Array.isArray(L)) continue; for (const o of L) if (o && typeof o === 'object' && !o._hz) { o._hz = 1; const r = pk(o, 0); if (r) HZ.q.push([k, r]); } }
  }
  // 보낼 값: 숫자·글·참거짓, 작은 배열·객체(색·팔레트·점), 몹은 { '@u': uid }, 시각 t0는 지난 시간으로(두 쪽 G.time이 달라요). 함수·Set이 들면 안 보내요(null)
  const BAD = {};
  let realP = null;   // 창을 연 때의 내 주인공 (몹 루프 동안 G.player는 노리는 사람으로 바뀌어요)
  function pk(v, d) {
    const t = typeof v;
    if (t === 'number') return isFinite(v) ? Math.round(v * 1000) / 1000 : 0;
    if (t === 'string' || t === 'boolean' || v == null) return v;
    if (t !== 'object' || d > 4) return BAD;
    if (v === realP || (v === G.player && !v.net)) return { '@p': 'me' };   // 주인공: 받는 쪽에선 그 사람의 거울
    if (P && v === P.M) return { '@p': 'you' };   // 상대 거울: 받는 쪽에선 제 주인공
    if (Array.isArray(v)) { if (!d || v.length > 80) return BAD; const r = []; for (const x of v) { const y = pk(x, d + 1); if (y === BAD) return BAD; r.push(y); } return r; }
    if (v instanceof Set || v instanceof Map || v.nodeType) return BAD;
    if (typeof v.uid === 'number' && 'hp' in v) return d ? { '@u': v.uid } : BAD;
    const r = {};
    for (const k in v) { if (k[0] === '_') continue; const x = v[k]; if (typeof x === 'function') { if (!d) return null; continue; } const y = pk(x, d + 1); if (y !== BAD) r[k] = y; }   // 맨 위(위험 지대 하나)에 함수가 들면 안 보내고, 못 보내는 값은 빼요
    if (!d && typeof v.t0 === 'number') r.t0 = Math.round((G.time - v.t0) * 1000) / 1000;
    return r;
  }
  function upk(v, d) {
    if (!v || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(x => upk(x, d + 1));
    if (v['@u'] != null) return byUid(v['@u']) || { uid: v['@u'], hp: 0, maxHp: 1, state: 'dead', x: 0, y: 0, lvl: 1, type: 'net' };
    if (v['@p']) return v['@p'] === 'you' ? G.player : P ? P.M : G.player;
    for (const k in v) v[k] = upk(v[k], d + 1);
    if (!d && typeof v.t0 === 'number') v.t0 = G.time - v.t0;
    return v;
  }
  function hzOpen(fx) {   // game.js: 창을 열어요 (참이면 hzClose로 닫아요). fx: 그림도 적기(방장 몹 루프·그 루프가 미룬 일)
    if (!S.on || !S.synced || G.changing || HZ.hold) return false;
    if (HZ.d++ === 0) { hzMark(); HZ.fx = !!fx; realP = G.player; api.rec = HZ.fx ? rec : null; }
    return true;
  }
  function hzClose() { if (HZ.d <= 0) return; if (--HZ.d === 0) { hzTake(); HZ.fx = false; api.rec = null; } }
  function hzKill(start) {   // killEnemy 앞뒤: 그 죽음이 만드는 건 상대도 다시 돌려요
    if (HZ.d <= 0) return;
    if (start) { hzTake(); HZ.hold++; api.rec = null; } else { hzMark(); if (--HZ.hold <= 0) { HZ.hold = 0; api.rec = HZ.fx ? rec : null; } }
  }
  function hzHold(fn) { if (HZ.d <= 0) return fn(); hzTake(); HZ.hold++; api.rec = null; try { return fn(); } finally { hzMark(); if (--HZ.hold <= 0) { HZ.hold = 0; api.rec = HZ.fx ? rec : null; } } }   // 즉사기처럼 따로 맞추는 것
  const inWin = () => HZ.d > 0 && HZ.fx && !HZ.hold;   // game.js later(): 몹 루프가 미룬 일이면 그때도 창을 열어요
  function winRun(fn) { const o = hzOpen(true); try { fn(); } finally { if (o) hzClose(); } }
  const REC = new Set(['pfx', 'sound', 'burst', 'grit', 'dustRing', 'cracks', 'rocks', 'addFloater']);
  function rec(kind, args) {   // game.js 그림 함수 맨 앞: 방장 몹 루프 동안 부른 것을 적어요
    if (HZ.hold || HZ.mute || !REC.has(kind) || HZ.f.length > 120) return;
    const a = []; for (const x of args) { const y = pk(x, 1); a.push(y === BAD ? null : y); }
    if (kind === 'sound') { const o = G.atkE || realP; HZ.f.push([kind, a, o ? r2(o.x) : null, o ? r2(o.y) : null]); return; }   // 소리는 난 자리도 (멀면 작게)
    HZ.f.push([kind, a]);
  }
  function noRec(fn) { HZ.mute++; try { return fn(); } finally { HZ.mute--; } }   // game.js dealDamage: 그 숫자·번쩍은 'fx'로 따로 가요
  function hzFlush() {   // 매 프레임(Coop.tick): 모은 것을 바로 보내요 (낙하물 시계가 늦지 않게)
    if (!HZ.q.length && !HZ.f.length) return;
    if (S.on && S.synced) { if (HZ.q.length) send({ t: 'haz', L: HZ.q }); if (HZ.f.length) send({ t: 'fxr', F: HZ.f }); }
    HZ.q = []; HZ.f = [];
  }
  function takeHaz(L) {
    for (const [k, o0] of L) {
      if (!HAZ.includes(k)) continue;
      const o = upk(o0, 0); o._hz = 1; o.net = 1;
      (Array.isArray(G[k]) ? G[k] : (G[k] = [])).push(o);
    }
  }
  const FXF = { pfx: (...a) => pfx(...a), sound: (k, v = 1) => sound(k, v * .75), burst: (...a) => burst(...a), grit: (...a) => grit(...a), dustRing: (...a) => dustRing(...a), cracks: (...a) => cracks(...a), rocks: (...a) => rocks(...a), addFloater: (...a) => addFloater(...a) };
  function takeFx(F) {
    const p = G.player;
    for (const [k, a, x, y] of F) {
      const f = FXF[k]; if (!f) continue;
      const A = a.map(v => v == null ? undefined : upk(v, 1));
      if (k === 'sound' && x != null && p) { const d = hyp(p.x - x, p.y - y), q = d < 10 ? 1 : 1 - (d - 10) / 14; if (q <= 0) continue; A[1] = (A[1] ?? 1) * q; }   // 멀리서 난 소리는 작게(24칸 넘으면 안 들려요)
      try { f(...A); } catch (e) {}
    }
  }
  // 쉼터 등불·이정표 돌: 한 사람이 밝히거나 깨우면 둘 다 (등불은 밝힌 모습·쉬기, 이정표 돌은 등록까지)
  function lit(k) { if (S.on && S.synced) send({ t: 'lit', k }); }
  function takeLit(k) {
    if (!G.lit || G.lit[k] || !MAP.lanterns || !MAP.lanterns[k]) return;
    G.lit[k] = true; const l = MAP.lanterns[k];
    try { burst(l.x, l.y, 1.8, 16, [255, 214, 120]); sound('level', .5); setStatus(`${P ? P.name : '친구'}이(가) 등불을 밝혔어요`, 2.5); } catch (e) {}
  }
  function way(z) { if (S.on && S.synced && z === zoneNow()) send({ t: 'way', z }); }
  function takeWay(z, quiet) {
    if (MAP.town || !MAP.way || z !== MAP.zone) return;
    C.ways = C.ways || [0]; if (C.ways.includes(z)) return;
    C.ways.push(z); saveDirty = true; G.wayWake = { t: G.time, w: MAP.way };
    try { if (!quiet) { sound('rare', .6); toast(`이정표 돌 등록<small>${P ? esc(P.name) : '친구'}이(가) 깨운 돌 · ${ZONES[z].name}</small>`, 2.6); } } catch (e) {}
  }
  // 떠돌이 상인의 물건: 방장 것 그대로(사고팔면 둘 다 바뀌어요). 진열품·판 물건 칸 번호와 아이템
  const stockSig = St => St ? St.map((it, i) => it && !it.svc ? `${i}:${it.id || it.base}:${it.buyback != null ? it.buyback : ''}` : '').filter(Boolean).join(',') : '';
  const stockPkt = St => { const out = []; if (St) St.forEach((it, i) => { if (it && !it.svc) out.push([i, JSON.parse(JSON.stringify(it))]); }); return out; };
  function stockPut(St, L) {   // 받은 물건으로 바꿔요 (열린 창이 같은 배열을 보고 있어서 그 자리에서)
    for (let i = 0; i < St.length; i++) if (St[i] && !St[i].svc) St[i] = null;
    for (const [i, it] of L) if (i >= 0 && i < St.length && !St[i]) St[i] = it;
    try { if (typeof townOpen !== 'undefined' && townOpen && townOpen.merch && G.merchOpen) renderTown(); } catch (e) {}
  }
  function merchSync() {   // game.js 상점 사기·팔기 뒤(떠돌이 상인 창): 친구가 바꾸면 방장에게, 방장이 바꾸면 다음 스냅샷('ev')이 친구에게
    if (!S.on || !S.synced || !G.merch) return;
    if (S.guest) send({ t: 'mst', L: stockPkt(G.merch.stock) });
  }
  const coopK = () => G.rift ? COOP_HP_RIFT : COOP_HP;
  const coopHp = e => { if (e._coHp || e.yard || e.nm || e.nmk) return; const K = coopK(); e._coHp = K; const k = e.hp / e.maxHp; e.maxHp = Math.round(e.maxHp * K); e.hp = Math.round(e.maxHp * k); };   // 둘일 때 몹 체력(보스·수호자도)
  const coopHpOff = e => { if (!e._coHp) return; const k = e.hp / e.maxHp; e.maxHp = Math.max(1, Math.round(e.maxHp / e._coHp)); e.hp = Math.max(e.state === 'dead' ? 0 : 1, Math.round(e.maxHp * k)); e._coHp = 0; e._sent = 0; };   // 친구가 떨어지면 원래 체력으로
  const coopHpOffAll = () => { try { for (const e of G.enemies) coopHpOff(e); } catch (e) {} };
  const dropPkt = d => ({ id: d.id, x: d.x, y: d.y, fx: d.fx, fy: d.fy, hop: d.hop, gold: d.gold, idsc: d.idsc, item: d.item || null });
  const doorPkt = () => { const D = G.door; return D ? { state: D.state, t: Math.round(D.t * 100) / 100, lit: D.lit, done: !!D.done, slow: D.slow || 0, bw: window.BossWake ? BossWake.pkt() : null } : G.rift && window.BossWake && BossWake.W ? { rift: 1, bw: BossWake.pkt() } : null; };   // bw: 보스 깨우기 장치 상태·장면을 시작했는지 (bosswake.js) · 균열은 문이 없어서 bw만 (문지기·군주 깨우기)
  function sendRoster() {
    S.synced = true; P.zone = S.hz; S.sentU = new Set();
    for (const e of G.enemies) { e._sent = 1; e._last = {}; coopHp(e); if (!e.yard) S.sentU.add(e.uid); }
    const D = doorPkt(); S.doorSent = JSON.stringify(D); S.evSent = ''; S.stSent = null;   // 떠돌이 상인·저주 상자는 명단 뒤 첫 스냅샷에 ('ev')
    send({ t: 'roster', E: G.enemies.filter(e => !e.yard).map(fullOf), D: G.drops.map(dropPkt), O: (G.chests || []).filter(c => c.open).map(c => c.i), hx: G.player ? G.player.x : null, hy: G.player ? G.player.y : null, door: D,
      lit: (G.lit || []).map(v => v ? 1 : 0), w: !MAP.town && MAP.way && (C.ways || []).includes(MAP.zone) ? 1 : 0, ms: layHash(), ds: decoHash() });
    try { toast(`${P.name}와(과) 같이<small>${G.rift ? `균열 ${G.rift.depth}층` : zoneName(zoneNow())}${MAP.town ? '' : ` · 몹 체력 ×${coopK()}`}</small>`, 2.2); } catch (e) {}
    hud();
  }
  function takeRoster(m) {
    if (m.ms && !MAP.town) {   // 지도 틀 지문이 다르면 방장 지도 틀을 받아 다시 구워요(한 지도에 한 번)
      const mine = layHash(), k = `${MAP.zone}:${MAP.seed}`;
      if (mine && mine !== m.ms && !LAYS.has(k) && S.layAsk !== k) { S.layAsk = k; console.warn('[coop] 지도 틀이 방장과 달라요 → 방장 지도 틀을 받아요', k, mine, m.ms); send({ t: 'lay?', z: MAP.zone }); try { setStatus('방장 지도에 맞추는 중…', 3); } catch (e) {} }
    }
    S.decoBad = !!(m.ds && !MAP.town && decoHash() !== m.ds && layHash() === m.ms);
    if (S.decoBad) console.warn('[coop] 지도 틀은 같은데 꾸밈(장애물·상자)이 방장과 달라요', decoHash(), m.ds);
    G.enemies = G.enemies.filter(e => e.yard); G.drops = []; NI.clear();
    for (const en of m.E) spawnFrom(en);
    for (const d of m.D) G.drops.push({ ...d, net: true });
    for (const i of m.O) { const c = (G.chests || []).find(x => x.i === i); if (c && !c.open) { c.open = true; c.t = 9; } }
    S.synced = true; S.follow = null; S.door = m.door || null; P.zone = zoneNow();
    if (m.lit && G.lit) m.lit.forEach((v, k) => { if (v && k < G.lit.length) G.lit[k] = true; });   // 방장이 밝힌 쉼터 등불
    if (!MAP.town && MAP.way) { if (m.w) takeWay(MAP.zone, true); else if ((C.ways || []).includes(MAP.zone)) send({ t: 'way', z: MAP.zone }); }   // 이정표 돌: 한쪽이 깨웠으면 둘 다
    if (m.hx != null && G.player && !S.stay) besideOf(m.hx, m.hy);   // 방장 옆에서 시작 (이미 마을에 있던 채로 붙었으면 제자리)
    S.stay = false;
    try { toast(`${P.name}와(과) 같이<small>${G.rift ? `균열 ${G.rift.depth}층` : zoneName(zoneNow())}${MAP.town ? '' : ` · 몹 체력 ×${coopK()}`}</small>`, 2.2); } catch (e) {}
    hud();
  }
  function besideOf(x0, y0) {   // (x0, y0) 둘레 설 수 있는 자리로 (부활·방장 옆 도착). 출구 바로 옆은 피하고 잠깐은 출구가 안 먹어요(닿자마자 되돌아가지 않게)
    const p = G.player, exits = (MAP && MAP.exits) || [], farExit = (x, y) => exits.every(ex => Math.hypot(ex.x - x, ex.y - y) > 2.6);
    let x = x0, y = y0;
    for (let k = 0; k < 40; k++) { const a = k * 2.4, d = .8 + k * .12, tx = x0 + Math.cos(a) * d, ty = y0 + Math.sin(a) * d; if (canStand(tx, ty, .5) && farExit(tx, ty)) { x = tx; y = ty; break; } }
    p.x = x; p.y = y; p.vx = p.vy = 0; G.cam = null; G.exitCd = Math.max(G.exitCd || 0, 1.5); try { G.area = areaAt(x, y); } catch (e) {}
    return [x, y];
  }
  // ---- 보스 문·2페이즈 지형: 방장 것을 친구가 따라가요 ----
  function door(D, dt) {   // game.js doorTick 맨 앞(친구 쪽): 참이면 제 문 로직은 건너뛰어요
    if (!S.on || !S.guest || !(S.synced || S.follow)) return false;
    const H = S.door; if (!H) return true;   // 아직 못 받았으면 그대로
    if (H.state !== D.state) {
      const from = D.state; D.state = H.state; D.t = H.t; D.done = H.done; if (H.slow) D.slow = H.slow;
      try {
        if (H.state === 'opening' && (from === 'shut' || from === 'sealed')) { sound(D.st.kind === 'lift' ? 'gate_lift' : D.st.kind === 'seal' ? 'rift_warp' : D.st.kind === 'web' ? 'web_tear' : 'door_open', .7); setStatus(from === 'sealed' ? '문이 다시 열렸어요' : '방장이 문을 열어요', 2); }
        else if (H.state === 'closing' && from === 'open') sound('door_swing', .8);
        else if (H.state === 'sealed' && from === 'closing') { const g = D.g, p = G.player, out = (p.x - g.x) * g.ox + (p.y - g.y) * g.oy > .8; sound(D.st.kind === 'lift' ? 'gate_slam' : 'door_slam'); G.shake = Math.max(G.shake, .55); setStatus(out ? '문이 닫혔어요 · 방장이 안에서 보스와 싸워요' : '등 뒤로 문이 닫혔어요 · 물러설 곳이 없어요', 2.6); }
      } catch (e) {}
    } else {
      if (D.state === 'opening') D.t = Math.min(1, D.t + dt / (D.slow || 1.8)); else if (D.state === 'closing') D.t = Math.max(0, D.t - dt / .3);
      if (Math.abs(D.t - H.t) > .25) D.t = H.t;
    }
    if (H.bw && window.BossWake) try { BossWake.net(H.bw); } catch (e) {}   // 방장(또는 내 부탁으로 방장)이 검을 뽑았어요: 같은 장면을 내 화면에서
    try { while (D.lit < H.lit && D.lit < GATE_FIRES.length) { const f = GATE_FIRES[D.lit++]; burst(f.x, f.y, 1.05, 10, D.st.fire); sound('brazier', .55); } } catch (e) { D.lit = H.lit; }
    return true;
  }
  function bwPullReq(i) {   // bosswake.js use(친구 쪽): 장치는 방장이 돌려요 (장치 상태·장면은 문 신호 bw로 둘 다)
    if (!S.on || !S.guest || !(S.synced || S.follow)) return false;
    send({ t: 'bwpull', i: i | 0 }); return true;
  }
  function openDoorReq() {   // game.js openDoor 맨 앞(친구 쪽): 방장에게 부탁
    if (!S.on || !S.guest || !(S.synced || S.follow)) return false;
    send({ t: 'dopen' }); try { setStatus('방장과 함께 문을 열어요', 1.8); } catch (e) {}
    return true;
  }
  function phaseOn(boss) { if (S.on && S.host && S.synced) send({ t: 'phase', u: boss ? boss.uid : null }); }

  // ---- 몹 거울 ----
  // 숫자는 소수 둘째 자리까지. 고르게 변하는 값(타이머·걸음·자리·방향)은 기울기(초당)를 같이 보내 친구 쪽이 이어 가고, 그 예상에서 벗어날 때만 다시 보내요
  const SKIP = new Set(['x', 'y', 'uid', 'hx', 'hy', 'net', 'netDie', 'pal', 'affix', 'aura', 'bfm', 'bfBar', 'bfBarCd', 'coopTg', 'hitSet', 'yard', 'lastHit', 'flT', 'stT']);   // flT·stT: 방장 길찾기 시계
  const numArr = v => Array.isArray(v) && v.length <= 24 && v.every(x => typeof x === 'number' ? isFinite(x) : !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length <= 8 && Object.values(x).every(y => typeof y === 'number' && isFinite(y)));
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
      else if (t === 'object' && v !== null && numArr(v)) { const j = JSON.stringify(v); if (L[k] !== j) { L[k] = j; out[k] = { a: v }; n++; } }   // 작은 숫자 배열(예고 줄 e.lines 같은 것)은 { a: 배열 }로 싸서([값, 기울기] 쌍과 구분, unpack이 풂)
    }
    put('x', q2(e.x), true); put('y', q2(e.y), true);
    return n ? out : null;
  }
  const spawnKind = e => e.type === 'elite' || e.type === 'boss' ? e.type : (e.dn || e.alias || e.type);
  function fullOf(e) { e._last = {}; if (!e._ni) e._ni = S.ni = (S.ni | 0) + 1; const f = fieldsOf(e, e._last, G.time) || {}; delete f.x; delete f.y; return { u: e.uid, n: e._ni, k: spawnKind(e), x: q2(e.x), y: q2(e.y), lvl: e.lvl, pal: e.pal || null, affix: e.affix || null, aura: e.aura || null, f }; }
  function spawnFrom(en) {
    if (byUid(en.u)) return;
    const n0 = G.enemies.length;
    if (en.f && en.f.kind === 'dragon' && window.spawnDragon) { try { spawnDragon(en.x, en.y, en.f.jz || 0, en.lvl, { x: en.x, y: en.y }); } catch (e) { return; } }   // 마지막 장면의 용(dragon.js)은 제 몸틀이 있어야 그려져요
    else try { spawnEnemy(en.k, en.x, en.y, en.lvl); } catch (e) { try { spawnEnemy(en.f.type || 'horn', en.x, en.y, en.lvl); } catch (e2) { return; } }
    if (G.enemies.length === n0) return;
    const e = G.enemies[G.enemies.length - 1];
    unpack(e, en.f); Object.assign(e, en.f); e.uid = en.u; if (en.n) NI.set(en.n, e); e.x = e._tx = en.x; e.y = e._ty = en.y; e._tyaw = e.yaw; e.net = true; e.pal = en.pal; e.affix = en.affix || e.affix; e.aura = en.aura || e.aura; e._hpL = e.hp; e._gL = e.gauge || 0; if (e.awake) e._intro = 1;
    if (e.ev && S.synced) evShow(e);
  }
  function evShow(e) {   // 방장 쪽에 막 나타난 특수 몹: 친구 화면에도 같은 알림
    try { if (e.ev === 'goblin' && typeof goblinNote === 'function') goblinNote(); } catch (err) {}
  }
  function unpack(e, f) {   // [값, 기울기] → 값 (기울기는 e._rt), { a: 배열 } → 배열 (예고 줄 같은 작은 숫자 배열 거울)
    for (const k in f) { const v = f[k]; if (!v || typeof v !== 'object') continue; if (!Array.isArray(v)) { if (v.a !== undefined) f[k] = v.a; continue; } f[k] = v[0]; const R = e._rt || (e._rt = {}); if (v[1]) R[k] = v[1]; else delete R[k]; }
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
      if (f.awake === true && e.type === 'boss' && !e._intro) { e._intro = 1; try { bossIntro(e); bossVoice(e, 'roar', 1.15); } catch (err) {} }   // 방장이 보스를 깨우면 친구도 소개를 봐요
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
    addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), d, crit ? SIGNAL : WHITE, crit, e);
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
  // 아이템 버리기(game.js tossItem): 방장은 보통 드롭처럼 알리고, 친구는 방장 세상에 놓아 달라고(같이 있을 때만 — 떨어져 있으면 제 세상에만, d.net 없음)
  function toss(d) {
    if (!S.on || !S.synced) return;
    if (S.host) { drop(d); return; }
    d.net = true; send({ t: 'toss', d: dropPkt(d) });
  }
  function pick(d) {   // pickUp 맨 앞: 방장은 줍고 알림, 친구는 요청만(답이 오면 d.mine으로 다시)
    if (!S.on) return true;
    if (S.host) { send({ t: 'took', id: d.id, who: 'h' }); return true; }
    if (d.mine || !d.net) return true;   // 방장에게서 오지 않은 드롭(파티와 떨어져 있을 때 내가 버린 것)은 그냥 주워요
    if (!(d.req > G.time - 1.5)) { d.req = G.time; send({ t: 'take', id: d.id }); }
    return false;
  }
  function chest(c) { if (!(c.req > G.time - 1.5)) { c.req = G.time; send({ t: 'chest', i: c.i }); } }   // 친구: 열어 달라고
  function curse(c) { if (!(c.req > G.time - 1.5)) { c.req = G.time; send({ t: 'curse' }); } }   // 친구: 저주 상자를 열어 달라고 (방장이 열면 'ev'로 상태가 와요)
  function chestOpened(c) { if (S.on && S.host && !c.net) send({ t: 'chest', i: c.i }); }   // 방장: 열었다고
  function exit(ex) {   // 친구가 출구에 닿음(같이 있을 때): 방장에게 부탁하고 살짝 물러서요. 균열의 마을 길은 제 발로(파티와 떨어짐)
    if (!S.on || !S.guest || !S.synced) return false;
    if (G.rift && (ex.to === 'town' || !G.rift.cleared)) return false;
    const p = G.player, a = Math.atan2(p.y - ex.y, p.x - ex.x); p.x = ex.x + Math.cos(a) * 1.7; p.y = ex.y + Math.sin(a) * 1.7;
    if (exitT > performance.now() - 2000) return true;
    exitT = performance.now();
    if (G.rift) { send({ t: 'exit' }); try { setStatus('방장과 함께 다음 층으로 내려가요', 2); } catch (e) {} return true; }
    const z = ex.to === 'town' ? -1 : ex.to, side = ex.to === 'town' ? (MAP.sea ? 'ship' : 'end') : ex.to > MAP.zone ? 'start' : 'end';
    send({ t: 'go', z, side }); try { setStatus(`방장과 함께 ${zoneName(z)}(으)로 가요`, 2); } catch (e) {}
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
    COOP_GH = { yaw: M._tyaw != null ? M._tyaw : M.yaw, vol: ghVol(M), at: M._aim && G.time < M._aim.t ? M._aim : null };   // at: 친구가 LoL식 조준으로 고른 땅 (aim.js, 쏜 뒤 .8초)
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
    if (a.k === 'a' || a.k === 'r') { M._aim = null; COOP_GH.at = null; }   // 평타·모아 치기는 조준한 땅을 버려요
    if (a.k === 'a') {   // 평타: 친구 쪽에서 이미 막는 조건을 지나왔으니 그대로 시작
      M.roll = 0; M.chan = null; M.lockT = 0; M.mv = null; M.leap = null; M.atk = 0; M.atkCd = 0; M.at = null; M.hold = null; M.queued = false;
      attack();
    } else if (a.k === 'r') {   // 모아 치기
      M.roll = 0; M.chan = null; M.lockT = 0; M.mv = null; M.leap = null; M.atk = 0; M.atkCd = 0; M.at = null; M.volley = null;
      M.hold = { t: a.t2 || 0 }; holdRelease();
    } else if (a.k === 's' && a.id && typeof SKILLS !== 'undefined' && SKILLS[a.id]) {   // 스킬
      M._aim = a.ax != null ? { x: a.ax, y: a.ay, t: G.time + .8 } : null; COOP_GH.at = M._aim;   // 조준한 땅 (aim.js): 그 점으로 다시 돌려요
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
    if (now - lastRx > (S.synced ? 8000 : LOAD_MS)) { lost('연결이 끊겼어요 (응답 없음)'); return; }   // 같이 있지 않을 땐 상대가 지도를 굽는 중일 수 있어요(수 초 멈춤)
    if ((pingT += dt) > PING_MS / 1000) { pingT = 0; send({ t: 'ping' }); }
    if (P && P.verBad && P.verN < 2 && S.synced && !G.changing) { if (!P.verSy) P.verSy = now; if (now - P.verSy > (P.verN ? 7000 : 2600)) { P.verN++; P.verSy = now; verToast(); } }   // 같이 선 뒤(그때 뜨는 알림 다음에) 두 번 더
    if (S.guest) followNow();   // 방장을 따라갈 차례였는데 지도를 굽는 중이었으면 지금
    const p = G.player, M = P.M, shared = !!(S.synced && !G.changing);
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
    if (shared && !G.paused && P.C) ghostTick(dt);
    // 내 모으기 시작·그만 (모아 치기는 holdRelease가 'r'로)
    if (!!(p && p.hold) !== heldOn) { heldOn = !heldOn; act('h', { on: heldOn ? 1 : 0 }); }
    // 장비·스킬이 바뀌면 캐릭터를 다시 보내요 (친구 화면의 무기·스킬 그림이 맞게)
    if ((sigT += dt) > 1) { sigT = 0; const sg = mySig(); if (sg !== sigC) { if (sigC) send({ t: 'hi', ...hello(1), re: 1 }); sigC = sg; } }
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
    if (!G.over && deadSent) { deadSent = false; if (p) send({ t: 'alive', x: r2(p.x), y: r2(p.y) }); }   // 어떻게 일어났든(던전 초입부터·마을부터·방장을 따라가며) 친구에게 알려요 — 친구 옆 부활(revive)만 알리던 때는 둘 다 쓰러진 뒤 다시 시작하면 상대 화면에 '쓰러짐'이 남았어요
    if (G.over && shared && P && !P.dead && G.time - deadAt > REVIVE_T * (window.Nightmare ? Nightmare.reviveK() : 1)) revive();   // 악몽의 둥지는 30초
    // 방장: 몹 스냅샷·새 몹·사라진 몹·투사체·대표기·보스 문, 친구: 때린 것
    if (S.host && shared && (snapT += dt) > SNAP_MS / 1000) {
      snapT = 0;
      const dj = JSON.stringify(doorPkt()); if (dj !== S.doorSent) { S.doorSent = dj; send({ t: 'door', D: doorPkt() }); }
      const ej = JSON.stringify(evPkt()); if (ej !== S.evSent) { S.evSent = ej; const V = JSON.parse(ej); if (G.merch && V.s !== S.stSent) { S.stSent = V.s; V.st = stockPkt(G.merch.stock); } send({ t: 'ev', V }); }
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
      if (!S.sentU) S.sentU = new Set(); const gone = []; for (const u of S.sentU) if (!seen.has(u)) gone.push(u); for (const u of seen) S.sentU.add(u); for (const u of gone) S.sentU.delete(u);
      if (gone.length) send({ t: 'gone', U: gone });
      if (E.length || FXQ.length) { send({ t: 'm', E, ts: now }, true); if (FXQ.length) { for (const q of FXQ) { const e = byUid(q[0]); q.push(e ? Math.round(e.hp) : null); } send({ t: 'fx', H: FXQ }); FXQ = []; } }   // fx: 방장 쪽 남은 체력도 (스냅샷과 겹쳐 두 번 깎이지 않게)
      const L = [], O = [], A = [], SG = [];
      for (const l of G.lobs) if (!l._sent) { l._sent = 1; L.push(prim(l)); }
      for (const o of G.orbs) if (!o._sent) { o._sent = 1; O.push(prim(o)); }
      for (const a of G.foeArrows) if (!a._sent) { a._sent = 1; A.push(prim(a)); }
      for (const g of G.sigs || []) if (!g._sent) { g._sent = 1; const r = pk(g, 0); SG.push(r && r !== BAD ? r : { ...prim(g), col: g.col ? g.col.slice() : [255, 120, 90] }); }   // 작은 배열도(틈의 별 붕괴 살 곳 safe — 빠지면 친구 쪽 sigInside가 멈췄어요)
      if (L.length || O.length || A.length) send({ t: 'proj', L, O, A });
      if (SG.length) send({ t: 'sig', S: SG });
    }
    if (S.guest && HITQ.length) { send({ t: 'hit', H: HITQ }); HITQ = []; }
    hzFlush();
    if ((hudT += dt) > .1) { hudT = 0; hud(); }
  }
  // 자세: 걸음·구르기·맞음만. 휘두르기·스킬 몸짓(act·dash·leap·mv·chan·bwA…)은 'act' 신호로 그림자 세계가 돌려요
  const POSE_KEYS = ['walk', 'gaitK', 'runK', 'gaitS', 'gaitV', 'stepRel', 'roll', 'rx', 'ry', 'iframe', 'hurt', 'heldZ', 'recallOn'];
  function revive() {   // 친구 옆에서 일어나요
    const p = G.player, M = P.M;
    G.over = false; p.hp = Math.round(ST.maxHp * .5); const [x, y] = besideOf(M.x, M.y); p.iframe = 2; p.hurt = 0; p.heal = 0; deadSent = false;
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
  const deathNote = () => S.on && P && S.synced && !P.dead ? `<p>${esc(P.name)}이(가) 살아 있으면 ${REVIVE_T}초 뒤 그 옆에서 일어나요</p>` : S.on && S.synced ? '<p>둘 다 쓰러졌어요</p>' : '';

  // ---- HUD: 위쪽 가운데 작은 파티 칸 ----
  const CSS = `#coophud{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:30;display:none;align-items:center;gap:8px;padding:4px 10px;background:rgba(10,8,14,.72);border:1px solid #6a5a8a;color:#e8e0ff;font:12px Galmuri11,sans-serif;pointer-events:none;image-rendering:pixelated}
#coophud.on{display:flex}#coophud b{color:#8fc8ff}#coophud .vb{color:#ff8a6a}#coophud .bar{width:90px;height:8px;background:#2a2030;border:1px solid #574;position:relative}#coophud .bar i{position:absolute;left:0;top:0;bottom:0;background:#d04a3a}#coophud.dead .bar i{background:#555}
html.touch #coophud{top:4px;font-size:10px;padding:2px 8px}
.coopbox .code{font:700 30px Galmuri14,Galmuri11,sans-serif;letter-spacing:6px;color:#ffd24a;text-align:center;margin:4px 0}
.coopbox input{font:16px Galmuri14,Galmuri11,sans-serif;width:5.5em;text-transform:uppercase;letter-spacing:4px;text-align:center;padding:6px;background:#1a1420;color:#fff;border:2px solid #7a4a30}
.coopbox .row{display:flex;gap:6px;align-items:center;margin:6px 0}.coopbox .note{color:#f0a060;margin:4px 0}.coopbox .ok{color:#9be27a}
#party{position:fixed;inset:0;z-index:74;display:none;background:rgba(6,4,8,.55);touch-action:manipulation}#party.on{display:block}
#party .pan{position:absolute;left:50%;top:50%;width:min(440px,calc(var(--ww,100vw) - 20px));max-height:calc(var(--wh,100vh) - 16px);box-sizing:border-box;overflow:auto;padding:10px 14px 14px;transform:translate(-50%,-50%) scale(var(--wk,1));color:#ecdcbc;background:linear-gradient(#281d11,#181009);border:2px solid #6a5030;box-shadow:0 0 0 1px #000,0 6px 0 rgba(0,0,0,.45);font:12px Galmuri11,sans-serif;image-rendering:pixelated}
#party .hd{display:flex;align-items:center;gap:10px;padding-bottom:6px;margin-bottom:6px;background:linear-gradient(90deg,transparent,#6a4a22 15%,#c8963e 50%,#6a4a22 85%,transparent) bottom/100% 1px no-repeat}
#party .hd b{color:#f2d898;font-weight:normal;font-size:15px;font-family:Galmuri14,Galmuri11,sans-serif}#party .hd span{color:#b09a74}
#party .hd .x{margin-left:auto;width:32px;height:32px;padding:0;border:2px solid #b0703a;color:#ffe8c0;background:linear-gradient(#6a3a20,#3a1e10);font:15px Galmuri14,Galmuri11,sans-serif;cursor:pointer}
#party .hint{color:#b09a74;margin:4px 0 8px;line-height:1.5}#party .ok{margin:2px 0 4px}
#party .waybtn{display:block;width:100%;box-sizing:border-box;text-align:left;margin:6px 0 0;padding:8px 10px;cursor:pointer;color:#ecdcbc;background:linear-gradient(#47341e,#2d1e10);border:1px solid #8a6a40;font:12px Galmuri11,sans-serif}#party .waybtn:hover{border-color:#e8c870;color:#fff2d0}
#party .waybtn b{display:block;font-size:15px;font-family:Galmuri14,Galmuri11,sans-serif;font-weight:normal}#party .waybtn small{display:block;color:#b09a74;margin-top:2px}#party .row .waybtn{width:auto;margin:0}
html.touch body:has(#party.on) #touchui{display:none}
.coopbox .plist{border:1px solid #5a4630;background:rgba(0,0,0,.28);margin:6px 0;max-height:200px;overflow:auto}
.coopbox .ph{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 4px 8px;color:#b09a74;border-bottom:1px solid #3a2c1c}
.coopbox .ph .rf{width:30px;height:28px;padding:0;border:1px solid #8a6a40;background:#2d1e10;color:#ecdcbc;font:15px Galmuri14,Galmuri11,sans-serif;cursor:pointer}.coopbox .ph .rf:hover{border-color:#e8c870}
.coopbox .pr{display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap;padding:6px 8px;border-bottom:1px solid #3a2c1c}.coopbox .pr:last-child{border-bottom:0}
.coopbox .pr b{color:#f2d898;font:15px Galmuri14,Galmuri11,sans-serif;font-weight:normal}.coopbox .pr small{color:#b09a74;font-size:12px}.coopbox .pr.busy b{color:#8c7a5c}
.coopbox .pr .iv{margin-left:auto;min-width:64px;height:32px;padding:0 10px;border:1px solid #8a6a40;background:linear-gradient(#47341e,#2d1e10);color:#ecdcbc;font:12px Galmuri11,sans-serif;cursor:pointer}
.coopbox .pr .iv:hover:not(:disabled){border-color:#e8c870;color:#fff2d0}.coopbox .pr .iv:disabled{opacity:.45;cursor:default}
.coopbox .pe{padding:10px 8px;color:#b09a74;line-height:1.5}
.coopbox .row.codes{flex-wrap:wrap}.coopbox .row.codes .waybtn{padding:6px 10px}.coopbox .row.codes .waybtn b{font-size:12px;font-family:Galmuri11,sans-serif}
.coopbox .ptog{display:flex;align-items:center;gap:6px;margin:8px 0 0;color:#b09a74;cursor:pointer;font:12px Galmuri11,sans-serif}.coopbox .ptog input{width:16px;height:16px;padding:0;margin:0;letter-spacing:0}
.coopbox .code.small{font:12px Galmuri11,sans-serif;letter-spacing:2px;color:#b09a74;margin:2px 0 6px}
#coopinv{position:fixed;left:50%;top:44px;z-index:80;display:none;transform:translateX(-50%) scale(var(--wk,1));transform-origin:top center}#coopinv.on{display:block}
#coopinv .pan{min-width:270px;max-width:min(380px,calc(100vw - 20px));box-sizing:border-box;padding:10px 14px 12px;color:#ecdcbc;background:linear-gradient(#281d11,#181009);border:2px solid #c8963e;box-shadow:0 0 0 1px #000,0 6px 0 rgba(0,0,0,.45);font:12px Galmuri11,sans-serif;image-rendering:pixelated;animation:coopin .25s ease}
#coopinv .who b{color:#8fc8ff;font:15px Galmuri14,Galmuri11,sans-serif;font-weight:normal}#coopinv small{display:block;color:#b09a74;margin:3px 0 8px;line-height:1.5}
#coopinv .row{display:flex;gap:8px}#coopinv button{flex:1;height:36px;border:1px solid #8a6a40;color:#ecdcbc;background:linear-gradient(#47341e,#2d1e10);font:12px Galmuri11,sans-serif;cursor:pointer}
#coopinv .acc{border-color:#9be27a;color:#d8ffc0}#coopinv button:hover{border-color:#e8c870;color:#fff2d0}
@keyframes coopin{from{opacity:0;margin-top:-10px}}
html.touch #coopinv{top:50px}`;
  const css = () => { if ($('coopcss')) return; const st = document.createElement('style'); st.id = 'coopcss'; st.textContent = CSS; document.head.appendChild(st); };
  function hud() {
    let h = $('coophud');
    if (!h) { if (!document.body) return; css(); h = document.createElement('div'); h.id = 'coophud'; document.body.appendChild(h); }
    const on = S.on && !!P;
    h.classList.toggle('on', on); if (!on) return;
    h.classList.toggle('dead', !!P.dead);
    const k = P.mhp ? Math.max(0, Math.min(1, P.hp / P.mhp)) : 0;
    const where = S.synced ? (P.dead ? '쓰러짐' : '') : S.host ? (P.apart ? `${zoneName(P.zone == null ? -1 : P.zone)}에 따로` : '오는 중…') : S.follow ? '가는 중…' : `방장은 ${zoneName(S.hz == null ? -1 : S.hz)} · 메뉴 「파티」`;
    const html = `<b>${esc(P.name)}</b> Lv ${P.lvl} <span class="bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span> ${where}${S.host ? ' · 방장' : ''}${P.verBad ? ' · <span class="vb">게임 판이 달라요</span>' : ''}`;
    if (h._html !== html) { h._html = html; h.innerHTML = html; }
  }
  // ---- 파티 칸: 균열 입구 창의 「친구와 같이」와 메뉴 「파티」 창이 같은 내용을 그려요 ----
  function leave() {   // 「파티 나가기」: 친구가 방장의 세상에 있었으면 거울 몹뿐이라 마을로
    const guest = S.guest, shared = (S.synced || !!S.follow) && !(typeof MAP !== 'undefined' && MAP && MAP.town);
    send({ t: S.host ? 'end' : 'leave' }); teardown(); render();
    try { toast(`파티를 ${guest ? '나왔어요' : '끝냈어요'}<small>${guest && shared ? '마을로 돌아가요' : '혼자서 이어 가요'}</small>`, 2.5); } catch (e) {}
    if (guest && shared && !G.changing) { G.rift = null; G.over = false; changeZone(-1, 'start'); }
  }
  function body(L, hint, sbtn, rift) {
    const row = () => { const d = document.createElement('div'); d.className = 'row'; L.appendChild(d); return d; };
    const note = () => { if (S.note) { const d = document.createElement('div'); d.className = 'note'; d.textContent = S.note; L.appendChild(d); } };
    if (S.on && P) {
      const where = S.synced ? '같이 있어요' : S.host ? (P.apart ? `${zoneName(P.zone == null ? -1 : P.zone)}에 따로 있어요` : '오는 중') : S.follow ? '가는 중' : `방장은 ${zoneName(S.hz == null ? -1 : S.hz)}에 · 나는 따로`;
      const d = document.createElement('div'); d.className = 'ok'; d.innerHTML = `<b>${esc(P.name)}</b> Lv ${P.lvl} · 최고 ${P.best | 0}층 · ${where} (${S.host ? '내가 방장' : '방장이 이끌어요'})`; L.appendChild(d);
      if (P.verBad) { const v = document.createElement('div'); v.className = 'note'; v.textContent = verNote(); L.appendChild(v); }
      hint(L, rift ? (S.host ? '왼쪽에서 층을 고르면 둘 다 들어가요 · 시작할 수 있는 층은 둘 중 더 깊이 간 쪽 기준 · 최고 층 기록은 저마다 바로 앞 층을 깨야 올라요' : '방장이 층을 고르면 같이 들어가요 · 최고 층 기록은 저마다 바로 앞 층을 깨야 올라요 · 창을 닫고 기다려도 돼요')
        : (S.host ? '내가 구역·마을·균열 층을 옮기면 친구가 따라와요 · 친구가 출구에 닿으면 나도 같이 가요' : '방장이 구역을 옮기면 따라가요 · 출구에 닿으면 방장에게 같이 가자고 해요 · 귀환·이정표 돌로 가면 파티와 떨어져요'));
      if (S.guest && !S.synced && !S.follow && S.hinfo) sbtn(L, `<b>방장에게 가기</b><small>${zoneName(S.hinfo.z)}</small>`, goHost);
      sbtn(L, '<b>파티 나가기</b>', leave);
      return;
    }
    if (S.state === 'wait') {
      if (S.inv) {
        hint(L, S.inv.ok ? `${S.inv.name}이(가) 수락했어요 · 연결하는 중…` : `${S.inv.name}에게 초대를 보냈어요 · 수락을 기다리는 중…`);
        const c = document.createElement('div'); c.className = 'code small'; c.textContent = '코드 ' + S.code; L.appendChild(c);
      } else {
        hint(L, rift ? '친구에게 이 코드를 알려 주세요 · 친구가 제 마을의 균열 입구에서 넣으면 이어져요' : '친구에게 이 코드를 알려 주세요 · 친구가 제 메뉴 「파티」에서 넣으면 이어져요');
        const c = document.createElement('div'); c.className = 'code'; c.textContent = S.code; L.appendChild(c);
      }
      sbtn(L, '<b>취소</b>', cancel); return;
    }
    if (S.state === 'auth' || S.state === 'link') { hint(L, S.state === 'auth' ? '로그인하는 중…' : '연결하는 중…'); sbtn(L, '<b>취소</b>', cancel); return; }
    hint(L, rift ? '접속 중인 친구를 초대하면 같은 균열에 들어가요 · 몹은 방장 쪽에서 돌아가고 둘 다 경험치를 받아요' : '접속 중인 사람을 초대하면 바로 이어져요(초대받은 쪽엔 수락 창) · 친구는 방장이 있는 곳으로 와서 함께 다녀요 · 몹 체력은 둘이면 ×2(균열 ×3), 경험치는 둘 다');
    note();
    listEl(L);
    const r = row(); r.className = 'row codes';
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 4; inp.placeholder = '코드'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', '방 코드');
    inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') join(inp.value); });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'waybtn'; b.innerHTML = '<b>코드로 참가</b>'; b.addEventListener('click', () => join(inp.value));
    const mk = document.createElement('button'); mk.type = 'button'; mk.className = 'waybtn'; mk.innerHTML = '<b>코드 만들기</b>'; mk.title = '목록에 없는 친구에게 4글자 코드로'; mk.addEventListener('click', make);
    r.appendChild(inp); r.appendChild(b); r.appendChild(mk);
    const tg = document.createElement('label'); tg.className = 'ptog'; tg.innerHTML = `<input type="checkbox"${PR.on ? ' checked' : ''}> 접속 목록에 나를 보이기`;
    tg.querySelector('input').addEventListener('change', ev => presence(ev.target.checked)); L.appendChild(tg);
  }
  function panel(col, shead, hint, sbtn) {   // 균열 입구 창(renderRift)
    const L = col(); L.classList.add('coopbox');
    shead(L, '친구와 같이');
    if (!HOST_OK) { hint(L, '이 주소에서는 협동을 쓸 수 없어요'); return; }
    body(L, hint, sbtn, true);
  }
  // 메뉴 「파티」 창(#party): 어디서나 방 만들기·참가·방장에게 가기. 열려 있는 동안 게임은 멈춰요(메뉴처럼), Esc·✕로 닫기
  let partyEl = null;
  const partyOpen = () => !!(partyEl && partyEl.classList.contains('on'));
  function open() {
    if (!partyEl) {
      css(); partyEl = document.createElement('div'); partyEl.id = 'party'; partyEl.innerHTML = `<div class="pan coopbox"><div class="hd"><b>파티</b><span>2인 협동</span><button type="button" class="x" aria-label="닫기">✕</button></div><div class="bd"></div></div>`;
      document.body.appendChild(partyEl);
      partyEl.addEventListener('click', ev => { if (ev.target === partyEl) close(); });
      partyEl.querySelector('.x').addEventListener('click', close);
      addEventListener('keydown', ev => { if (!partyOpen()) return; const inp = ev.target && ev.target.tagName === 'INPUT'; if (ev.key === 'Escape' || (!inp && (ev.key === 'm' || ev.key === 'M'))) { ev.stopImmediatePropagation(); ev.preventDefault(); close(); } else if (!inp) ev.stopImmediatePropagation(); }, true);
    }
    partyEl.classList.add('on'); G.paused = true; G.keys.clear(); try { hideTip(); } catch (e) {}
    PR.listT = PR.pollT = -1e9;   // 목록·초대를 바로 확인
    renderParty();
  }
  function close() { if (!partyOpen()) return; partyEl.classList.remove('on'); G.paused = !!(typeof padWin === 'function' && padWin()) || !!G.scene; }
  function renderParty() {
    if (!partyOpen()) return;
    const bd = partyEl.querySelector('.bd'); bd.innerHTML = '';
    const hint = (L, t) => { const d = document.createElement('div'); d.className = 'hint'; d.textContent = t; L.appendChild(d); };
    const sbtn = (L, html, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'waybtn'; b.innerHTML = html; b.addEventListener('click', fn); L.appendChild(b); return b; };
    if (!HOST_OK) { hint(bd, '이 주소에서는 협동을 쓸 수 없어요'); return; }
    body(bd, hint, sbtn, false);
  }
  const partyLabel = () => S.on && P ? `파티 · ${P.name}` : S.state === 'wait' ? (S.inv ? '파티 · 초대 중…' : `파티 · 코드 ${S.code}`) : S.state === 'auth' || S.state === 'link' ? '파티 · 연결 중…' : '파티';
  function menuButton() {   // 메뉴 게임 탭에 「파티」 (index·train)
    const g = document.querySelector('#menu .mgrid'); if (!g || $('partybtn')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'partybtn'; b.textContent = partyLabel();
    b.addEventListener('click', ev => { ev.stopPropagation(); try { toggleMenu(false); } catch (e) {} open(); });
    const t = g.querySelector('[data-act=title]'); if (t) t.before(b); else g.appendChild(b);
  }
  function render() {
    try { if (typeof townOpen !== 'undefined' && townOpen && townOpen.type === 'rift' && $('townbox')) renderRift($('townbox')); } catch (e) {}
    try { renderParty(); const b = $('partybtn'); if (b) b.textContent = partyLabel(); } catch (e) {}
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', menuButton); else menuButton();

  addEventListener('pagehide', () => { if (S.on) send({ t: S.host ? 'end' : 'leave' }); if (PR.wrote && AUTH) { PR.wrote = false; fsReq('DELETE', presPath(AUTH.uid), null, { keepalive: true }).catch(() => null); } });
  const api = window.Coop = {
    get on() { return S.on; }, get host() { return S.host; }, get guest() { return S.guest; }, get synced() { return S.synced; }, get state() { return S.state; }, get peer() { return P; },
    make, join, cancel, invite, accept, decline, presence, refresh: fetchList, tick, draw, drawFx, act, label, panel, deathNote, hud, open, close, goHost, doomStart, doomEnd,
    nmSend: m => { if (S.on && S.host && S.synced) send(m); },   // 악몽 보스 (nightmare.js): 방장 → 친구
    target, mobTick, hitInfo, onHit, wantKill, died, hurtRemote, drop, toss, pick, chest, chestOpened, exit, curse, rest,
    zoneChange, zoneReady, seedOf, layoutOf, wayGo: wayReq, door, openDoor: openDoorReq, bwPull: bwPullReq, bwDoor: () => S.on && S.guest && (S.synced || S.follow) ? S.door : null, phaseOn, riftBestNow, peerLevel,
    rec: null, hzOpen, hzClose, hzKill, hzHold, noRec, inWin, winRun, lit, way, merchSync, evArrive: e => evShow(e),
    _test: { S: () => S, P: () => P, PR: () => PR, GH: () => GH, send },
  };
})();
