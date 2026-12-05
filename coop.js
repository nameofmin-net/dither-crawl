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

   game.js 갈고리(window.Coop이 있을 때만): update 몹 루프(target·mobTick), hurtPlayer(거울이면 넘김), dealDamage(hitInfo·onHit), killEnemy(거울은 방장이 알릴 때만),
   dropAt(친구는 안 만듦·방장은 알림), pickUp(pick), openChest(chest), changeZone(zoneChange·zoneReady), 출구(exit), draw(draw), drawLabels(label),
   renderRift(panel·riftBestNow·riftLv0), deathUI(deathNote), frame(tick), changeZone(seedOf), doorTick(door)·openDoor(openDoor), phaseStart(phaseOn), 메뉴 「파티」 버튼(#partybtn → open).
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
  const FAST = !!(TST && TST.fast);   // 시험: 접속 올리기·초대 확인을 빠르게
  const HB_MS = FAST ? 1500 : 25000, INV_MS = FAST ? 700 : 5000, LIST_MS = FAST ? 700 : 5000, STALE_MS = FAST ? 6000 : 70000, INV_TTL = FAST ? 20000 : 60000, INV_POLL_MS = FAST ? 500 : 2000;
  const $ = id => document.getElementById(id);
  const hyp = Math.hypot;
  const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185307179586; while (d < -Math.PI) d += 6.283185307179586; return d; };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const prim = o => { if (!o || typeof o !== 'object') return o; const r = {}; for (const k in o) { const v = o[k], t = typeof v; if (k[0] === '_') continue; if (t === 'number' ? isFinite(v) : t === 'string' || t === 'boolean' || v === null) r[k] = v; } return r; };

  // ---- 상태 ----
  const S = { on: false, host: false, guest: false, state: 'idle', code: '', note: '', inv: null, synced: false, hostReady: false, zone: null, hz: null, hinfo: null, follow: null, door: null, doorSent: '', sentU: null };
  let AUTH = null, pc = null, chEv = null, chSt = null, P = null, pollT = 0, linkT = 0, lastRx = 0, cancelled = false;
  let lastTick = 0, poseT = 0, snapT = 0, pingT = 0, hudT = 0, lastPose = {}, HITQ = [], FXQ = [], deadAt = 0, deadSent = false, exitT = 0, invT = 0;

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
        if (o.inv.ok) { if (!S.inv.ok) { S.inv.ok = true; S.inv.okAt = Date.now(); render(); } if (Date.now() - S.inv.okAt > LINK_MS * 2) { clearInv(row.uid); fail('연결이 되지 않았어요 · 같은 와이파이나 PC에서 다시 해 보세요'); } return; }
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
  function fail(msg) { if (S.host && S.code) roomDel(S.code); if (S.inv) clearInv(S.inv.uid); teardown(); S.note = msg; render(); }   // 방장이 기다리다 실패하면 방 문서도 치워요
  function cancel() { cancelled = true; if (S.host && S.code) roomDel(S.code); if (S.inv) clearInv(S.inv.uid); teardown(); S.note = ''; render(); }
  function teardown() {
    clearInterval(pollT); clearTimeout(linkT); clearInterval(invT);
    try { if (chEv) chEv.close(); } catch (e) {} try { if (chSt) chSt.close(); } catch (e) {} try { if (pc) pc.close(); } catch (e) {}
    pc = chEv = chSt = null; HITQ = []; FXQ = []; lastPose = {};
    const wasOn = S.on, host = S.host;
    Object.assign(S, { on: false, host: false, guest: false, state: 'idle', code: '', inv: null, synced: false, hostReady: false, hz: null, hinfo: null, follow: null, door: null, doorSent: '', sentU: null });
    P = null; PR.hbT = -1e9;   // 접속 목록의 '파티 중' 표시를 바로 고쳐요
    if (wasOn) { if (host) coopHpOffAll(); hud(); }
  }
  function connected() {
    clearTimeout(linkT); S.on = true; S.state = 'on'; S.note = ''; lastRx = performance.now();
    P = { name: '친구', lvl: 1, best: 0, C: null, ST: null, M: mirror(), dead: false, ready: false, apart: false, zone: null, hp: 1, mhp: 1 };
    if (S.host) { roomDel(S.code); S.hostReady = !G.changing; S.hz = zoneNow(); }   // 이미 어떤 구역에 있는 채로 이어졌어요
    clearInterval(invT); if (S.inv) { clearInv(S.inv.uid); S.inv = null; } else if (S.guest && AUTH) clearInv(AUTH.uid);   // 초대로 이어졌으면 상대 문서의 초대는 지워요
    PR.hbT = -1e9; hideInv();
    send({ t: 'hi', ...hello() });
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
  // 친구에게 보내는 나: 이름·레벨·최고층·그리는 데 필요한 캐릭터(가방·창고·기록은 뺌)·지금 있는 곳
  function hello() {
    const c = {}; for (const k in C) if (!['bag', 'stash', 'stashTabs', 'opened', 'found', 'bagLost', 'quests', 'ach', 'seeds', 'met', 'tut', 'story'].includes(k)) c[k] = C[k];
    return { name: C.name || '모험가', lvl: C.level | 0, best: C.riftBest | 0, C: c, Z: zoneInfo() };
  }
  // 지금 있는 곳(방장 → 친구): 구역·씨앗·균열이면 층 정보. z·side를 주면 그리로 가는 길(changeZone 맨 앞)
  const zoneNow = () => typeof MAP !== 'undefined' && MAP ? (MAP.town ? -1 : MAP.zone) : (C.zone | 0);
  function zoneInfo(z, side) {
    if (z == null) { z = zoneNow(); side = 'start'; }
    const R = G.rift && G.rift.z === z && z >= 0 ? { depth: G.rift.depth, z: G.rift.z, seed: G.rift.seed, L: G.rift.L, mods: G.rift.mods.slice() } : null;
    return { z, side: side || 'start', seed: z < 0 ? 0 : R ? R.seed : (typeof MAP !== 'undefined' && MAP && !MAP.town && MAP.zone === z && !G.changing ? MAP.seed : C.seeds[z]), R };
  }
  const zoneName = z => z < 0 ? (typeof TOWN_NAME !== 'undefined' ? TOWN_NAME : '마을') : ZONES[z] ? ZONES[z].name : '어딘가';
  function mirror() {
    return { net: true, x: 0, y: 0, vx: 0, vy: 0, yaw: 0, hp: 1, maxHp: 1, walk: 0, atk: 0, at: 0, atkDir: 1, atkCd: 0, hitSet: new Set(), queued: false, offTurn: false, shot: false,
      roll: 0, rollCd: 0, rx: 0, ry: 0, iframe: 0, hurt: 0, heal: 0, goto: null, slow: 0, act: null, dash: null, hold: null, gaitK: 0, runK: 0, gaitS: 1, gaitV: 0, stepRel: 0, veilT: 0, decoyT: 0, combatT: 9, lockT: 0, _tx: null, _ty: null, _tyaw: 0 };
  }

  // ---- 메시지 ----
  function onMsg(m) {
    switch (m.t) {
      case 'ping': return;
      case 'hi': {   // 상대 캐릭터: 능력치는 그 캐릭터로 바꿔 끼워 계산 (camp.js swap처럼)
        P.name = m.name; P.lvl = m.lvl; P.best = m.best; P.C = m.C; if (m.Z) P.zone = m.Z.z;
        const C0 = C, ST0 = ST; C = P.C; try { P.ST = computeStats(); } catch (e) { P.ST = ST0; } finally { C = C0; ST = ST0; }
        P.M.maxHp = P.ST ? P.ST.maxHp : 1; P.M.hp = P.M.maxHp; render(); hud();
        if (S.guest && m.Z) follow(m.Z);   // 파티에 들어오면 방장이 있는 곳으로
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
      case 'zone': if (S.guest) { if (S.synced || S.follow) follow(m.Z); else { S.hinfo = m.Z; S.hz = m.Z.z; try { toast(`방장이 ${zoneName(m.Z.z)}(으)로 갔어요<small>메뉴 「파티」의 「방장에게 가기」로 따라갈 수 있어요</small>`, 3); } catch (e) {} hud(); } } return;
      case 'ready': if (S.host) { P.ready = true; P.apart = false; P.zone = m.z; if (!S.hostReady && !G.changing) { S.hostReady = true; S.hz = zoneNow(); } if (S.hostReady && m.z === S.hz) sendRoster(); else if (S.hostReady && !G.changing) send({ t: 'zone', Z: zoneInfo() }); hud(); } return;
      case 'apart': if (S.host) { P.ready = false; P.apart = true; P.zone = m.z; const was = S.synced; S.synced = false; coopHpOffAll(); hud(); render(); if (was) try { toast(`${P.name}이(가) ${zoneName(m.z)}(으)로 갔어요<small>파티는 그대로 · 구역을 옮기면 다시 따라와요</small>`, 3); } catch (e) {} } return;
      case 'go': if (S.host) hostGo(m); return;
      case 'nogo': if (S.guest) try { setStatus(m.why, 2.6); } catch (e) {} return;
      case 'roster': if (S.guest && S.follow && S.follow.z === zoneNow()) takeRoster(m); return;
      case 'spawn': if (S.guest && S.synced) for (const en of m.E) spawnFrom(en); return;
      case 'm': if (S.guest && S.synced) takeSnap(m); return;
      case 'door': if (S.guest) S.door = m.D; return;
      case 'dopen': if (S.host) try { openDoor(); } catch (e) {} return;
      case 'phase': if (S.guest && S.synced) { const b = m.u != null ? byUid(m.u) : null; try { phaseStart(b || null); } catch (e) {} } return;
      case 'gone': if (S.guest) { const U = new Set(m.U); G.enemies = G.enemies.filter(e => !e.net || !U.has(e.uid)); } return;
      case 'die': if (S.guest) { const e = byUid(m.u); if (e) { e.netDie = true; e.lastHit = m.lh ? { ...m.lh, t: G.time } : e.lastHit; e.hp = 0; e.x = e._tx ?? e.x; e.y = e._ty ?? e.y; killEnemy(e); } } return;
      case 'hit': if (S.host) for (const h of m.H) applyHit(h); return;
      case 'fx': if (S.guest) for (const [u, d, crit] of m.H) { const e = byUid(u); if (!e || !alive(e)) continue; e.hp -= d; e._hpL = e.hp; e.flash = .1; e.squash = .14; addFloater(e.x, e.y, 1.5 + (e.type === 'boss' ? 1.6 : e.type === 'elite' ? .5 : 0), d, crit ? SIGNAL : WHITE, crit); try { hitPfx(e, crit, null); } catch (err) {} } return;
      case 'hurt': if (S.guest) { const A = m.u != null ? byUid(m.u) : null; G.atkE = A && alive(A) ? A : null; try { hurtPlayer(m.raw, m.fx, m.fy, m.lvl, m.strong, m.src); } finally { G.atkE = null; } } return;
      case 'proj': if (S.guest) { for (const l of m.L || []) G.lobs.push(l); for (const o of m.O || []) G.orbs.push(o); for (const a of m.A || []) G.foeArrows.push(a); } return;
      case 'sig': if (S.guest) { G.sigs = G.sigs || []; for (const g of m.S) G.sigs.push(g); } return;
      // ---- 드롭·상자·출구 ----
      case 'drop': if (S.guest) G.drops.push({ ...m.d, net: true }); return;
      case 'take': if (S.host) { const d = G.drops.find(x => x.id === m.id); if (d) { G.drops = G.drops.filter(x => x !== d); send({ t: 'took', id: m.id, who: 'g' }); } } return;
      case 'took': if (S.guest) { const d = G.drops.find(x => x.id === m.id); if (!d) return; if (m.who === 'g') { d.mine = true; if (pickUp(d) === false) G.drops.push(d); } else G.drops = G.drops.filter(x => x !== d); } return;
      case 'chest': { const c = (G.chests || []).find(x => x.i === m.i); if (!c || c.open) return; c.net = true; openChest(c); return; }
      case 'exit': if (S.host && G.rift && G.rift.cleared && !G.changing) { try { toast(`${P.name}이(가) 아래층 길로 들어가요`, 2); } catch (e) {} startRift(G.rift.depth + 1); } return;
    }
  }
  const byUid = u => G.enemies.find(e => e.uid === u);

  // ---- 파티 이동: 방장이 이끌고 친구가 따라가요 ----
  // 방장 changeZone 맨 앞: 어디로 가는지(구역·씨앗·균열 층) 알려요. 친구 changeZone 맨 앞: 따라가는 길이면 그대로, 제 발로 가면 파티와 떨어져요(apart)
  function zoneChange(z, side) {
    if (!S.on) return;
    if (S.host) { S.synced = false; S.hostReady = false; S.hz = z; S.sentU = null; S.doorSent = ''; if (P) P.ready = false; FXQ = []; send({ t: 'zone', Z: zoneInfo(z, side) }); hud(); return; }
    if (S.follow && S.follow.z === z) return;
    S.follow = null; S.synced = false; S.door = null; HITQ = [];
    send({ t: 'apart', z });
    hud();
  }
  function zoneReady(z) {   // changeZone 끝
    S.zone = z;
    if (!S.on) return;
    if (S.host) { S.hostReady = true; S.hz = z; if (P && P.ready) { if (P.zone === z) sendRoster(); else send({ t: 'zone', Z: zoneInfo() }); } hud(); return; }   // 친구가 옛 구역으로 준비됐다고 했으면(내가 굽는 동안 들어옴) 지금 자리를 한 번 더
    if (S.follow && S.follow.z === z) arrive(z);
  }
  const seedOf = z => S.on && S.guest && S.follow && S.follow.z === z && z >= 0 ? S.follow.seed : null;   // changeZone: 따라갈 땐 방장의 씨앗
  // 친구: 방장이 있는 곳으로. 지도를 굽는 중이면 tick이 끝난 뒤에(S.follow.go), 같은 구역·같은 씨앗이면 다시 굽지 않고 바로
  function follow(Z) {
    if (!S.on || !S.guest || !Z) return;
    S.hinfo = Z; S.hz = Z.z; S.follow = { z: Z.z, seed: Z.seed, side: Z.side || 'start', R: Z.R || null, go: false }; S.synced = false; S.door = null; HITQ = [];
    followNow(); hud();
  }
  function followNow() {
    const F = S.follow; if (!F || F.go || G.changing) return;
    F.go = true;
    close(); try { if (typeof townOpen !== 'undefined' && townOpen) closeTown(); } catch (e) {}   // 파티 창·마을 창은 닫고 출발
    try { const d = $('deathui'); if (d) d.remove(); } catch (e) {}
    G.over = false; deadSent = false; deadAt = 0;
    G.rift = F.R ? { depth: F.R.depth, z: F.R.z, seed: F.R.seed, L: F.R.L, mods: F.R.mods.slice(), cleared: false } : null;
    const here = zoneNow() === F.z && (F.z < 0 || MAP.seed === F.seed);
    if (here) { arrive(F.z); return; }
    const msg = F.R ? `균열 ${F.R.depth}층 · 같이<small>몬스터 Lv ${F.R.L} · ${F.R.mods.map(id => RIFT_MODS.find(m => m.id === id)).filter(Boolean).map(m => `${m.bad ? '▼' : '▲'} ${m.n}(${m.d})`).join(' · ')}</small>` : `${P ? P.name : '방장'}을(를) 따라<small>${zoneName(F.z)}</small>`;
    changeZone(F.z, F.side, msg);
    try { sound('gate'); } catch (e) {}
  }
  function arrive(z) {   // 친구: 방장의 구역에 닿았어요 → 내 몹·드롭·행사는 치우고(방장이 보내 줘요) 명단을 부탁
    G.enemies = G.enemies.filter(e => e.yard); G.drops = []; G.merch = null; G.curse = null; G.lobs = []; G.orbs = []; G.foeArrows = []; G.sigs = [];
    send({ t: 'ready', z, d: G.rift ? G.rift.depth : -1 });
  }
  const goHost = () => { if (S.on && S.guest && !S.synced && S.hinfo) follow(S.hinfo); };   // 「방장에게 가기」
  // 방장: 친구가 출구에 닿았어요(go) → 보스와 싸우는 중·쓰러짐·잠긴 길이 아니면 같이 가요
  function hostGo(m) {
    if (G.changing) return;
    const why = G.over ? '방장이 쓰러져 있어요' : G.enemies.some(e => e.type === 'boss' && e.awake && alive(e) && !e.yard) ? '방장이 보스와 싸우는 중이에요' : m.z >= 0 && gateLock(m.z) ? gateLock(m.z) : '';
    if (why) { send({ t: 'nogo', why }); return; }
    try { toast(`${P.name}을(를) 따라<small>${zoneName(m.z)}</small>`, 2); } catch (e) {}
    changeZone(m.z, m.side || 'start');
  }
  const coopK = () => G.rift ? COOP_HP_RIFT : COOP_HP;
  const coopHp = e => { if (e._coHp || e.yard) return; const K = coopK(); e._coHp = K; const k = e.hp / e.maxHp; e.maxHp = Math.round(e.maxHp * K); e.hp = Math.round(e.maxHp * k); };   // 둘일 때 몹 체력(보스·수호자도)
  const coopHpOff = e => { if (!e._coHp) return; const k = e.hp / e.maxHp; e.maxHp = Math.max(1, Math.round(e.maxHp / e._coHp)); e.hp = Math.max(e.state === 'dead' ? 0 : 1, Math.round(e.maxHp * k)); e._coHp = 0; e._sent = 0; };   // 친구가 떨어지면 원래 체력으로
  const coopHpOffAll = () => { try { for (const e of G.enemies) coopHpOff(e); } catch (e) {} };
  const dropPkt = d => ({ id: d.id, x: d.x, y: d.y, fx: d.fx, fy: d.fy, hop: d.hop, gold: d.gold, idsc: d.idsc, item: d.item || null });
  const doorPkt = () => { const D = G.door; return D ? { state: D.state, t: Math.round(D.t * 100) / 100, lit: D.lit, done: !!D.done, slow: D.slow || 0 } : null; };
  function sendRoster() {
    S.synced = true; P.zone = S.hz; S.sentU = new Set();
    for (const e of G.enemies) { e._sent = 1; e._last = {}; coopHp(e); if (!e.yard) S.sentU.add(e.uid); }
    const D = doorPkt(); S.doorSent = JSON.stringify(D);
    send({ t: 'roster', E: G.enemies.filter(e => !e.yard).map(fullOf), D: G.drops.map(dropPkt), O: (G.chests || []).filter(c => c.open).map(c => c.i), hx: G.player ? G.player.x : null, hy: G.player ? G.player.y : null, door: D });
    try { toast(`${P.name}와(과) 같이<small>${G.rift ? `균열 ${G.rift.depth}층` : zoneName(zoneNow())}${MAP.town ? '' : ` · 몹 체력 ×${coopK()}`}</small>`, 2.2); } catch (e) {}
    hud();
  }
  function takeRoster(m) {
    G.enemies = G.enemies.filter(e => e.yard); G.drops = [];
    for (const en of m.E) spawnFrom(en);
    for (const d of m.D) G.drops.push({ ...d, net: true });
    for (const i of m.O) { const c = (G.chests || []).find(x => x.i === i); if (c && !c.open) { c.open = true; c.t = 9; } }
    S.synced = true; S.follow = null; S.door = m.door || null; P.zone = zoneNow();
    if (m.hx != null && G.player) besideOf(m.hx, m.hy);   // 방장 옆에서 시작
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
    try { while (D.lit < H.lit && D.lit < GATE_FIRES.length) { const f = GATE_FIRES[D.lit++]; burst(f.x, f.y, 1.05, 10, D.st.fire); sound('brazier', .55); } } catch (e) { D.lit = H.lit; }
    return true;
  }
  function openDoorReq() {   // game.js openDoor 맨 앞(친구 쪽): 방장에게 부탁
    if (!S.on || !S.guest || !(S.synced || S.follow)) return false;
    send({ t: 'dopen' }); try { setStatus('방장과 함께 문을 열어요', 1.8); } catch (e) {}
    return true;
  }
  function phaseOn(boss) { if (S.on && S.host && S.synced) send({ t: 'phase', u: boss ? boss.uid : null }); }

  // ---- 몹 거울 ----
  const SKIP = new Set(['x', 'y', 'uid', 'hx', 'hy', 'net', 'netDie', 'pal', 'affix', 'coopTg', 'hitSet', 'yard', 'lastHit']);
  const numArr = v => Array.isArray(v) && v.length <= 24 && v.every(x => typeof x === 'number' ? isFinite(x) : !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length <= 8 && Object.values(x).every(y => typeof y === 'number' && isFinite(y)));
  function fieldsOf(e, L) {   // 바뀐 숫자·글자·참거짓(과 예고 줄·웅덩이 자리 같은 작은 숫자 배열)만 (L: 지난번에 보낸 값)
    const out = {}; let n = 0;
    for (const k in e) {
      if (k[0] === '_' || SKIP.has(k)) continue;
      const v = e[k], t = typeof v;
      if (t === 'object' && v !== null) { if (!numArr(v)) continue; const j = JSON.stringify(v); if (L[k] !== j) { L[k] = j; out[k] = v; n++; } continue; }
      if (t === 'number' ? !isFinite(v) : t !== 'string' && t !== 'boolean') continue;
      if (L[k] !== v) { L[k] = v; out[k] = v; n++; }
    }
    const x = Math.round(e.x * 100) / 100, y = Math.round(e.y * 100) / 100;
    if (L.x !== x || L.y !== y) { L.x = x; L.y = y; out.x = x; out.y = y; n++; }
    return n ? out : null;
  }
  const spawnKind = e => e.type === 'elite' || e.type === 'boss' ? e.type : (e.dn || e.alias || e.type);
  function fullOf(e) { e._last = {}; return { u: e.uid, k: spawnKind(e), x: e.x, y: e.y, lvl: e.lvl, pal: e.pal || null, affix: e.affix || null, f: fieldsOf(e, e._last) || {} }; }
  function spawnFrom(en) {
    if (byUid(en.u)) return;
    const n0 = G.enemies.length;
    if (en.f && en.f.kind === 'dragon' && window.spawnDragon) { try { spawnDragon(en.x, en.y, en.f.jz || 0, en.lvl, { x: en.x, y: en.y }); } catch (e) { return; } }   // 마지막 장면의 용(dragon.js)은 제 몸틀이 있어야 그려져요
    else try { spawnEnemy(en.k, en.x, en.y, en.lvl); } catch (e) { try { spawnEnemy(en.f.type || 'horn', en.x, en.y, en.lvl); } catch (e2) { return; } }
    if (G.enemies.length === n0) return;
    const e = G.enemies[G.enemies.length - 1];
    Object.assign(e, en.f); e.uid = en.u; e.x = e._tx = en.x; e.y = e._ty = en.y; e._tyaw = e.yaw; e.net = true; e.pal = en.pal; e.affix = en.affix || e.affix; e._hpL = e.hp; e._gL = e.gauge || 0; if (e.awake) e._intro = 1;
  }
  function takeSnap(m) {
    for (const [u, f] of m.E) {
      const e = byUid(u); if (!e) continue;
      if (f.x != null) { e._tx = f.x; e._ty = f.y; if (hyp(f.x - e.x, f.y - e.y) > 4) { e.x = f.x; e.y = f.y; } }
      for (const k in f) { if (k === 'x' || k === 'y') continue; if (k === 'yaw') { e._tyaw = f.yaw; continue; } e[k] = f[k]; }
      if ('hp' in f) e._hpL = f.hp; if ('gauge' in f) e._gL = f.gauge;
      if (f.awake === true && e.type === 'boss' && !e._intro) { e._intro = 1; try { bossIntro(e); bossVoice(e, 'roar', 1.15); } catch (err) {} }   // 방장이 보스를 깨우면 친구도 소개를 봐요
    }
  }
  // 친구 쪽 몹 루프: AI 대신 보간. 내가 깎아 둔 체력(dealDamage)은 'hit'로 보내고 1 아래로는 안 떨어뜨려요(죽음은 방장이 알려 줘요)
  function mobTick(e, dt) {
    if (e._tx != null) { const k = 1 - Math.pow(.0001, dt); e.x += (e._tx - e.x) * k; e.y += (e._ty - e.y) * k; }
    if (e._tyaw != null) e.yaw += angD(e._tyaw, e.yaw) * (1 - Math.pow(.001, dt));
    e.flash = Math.max(0, (e.flash || 0) - dt); e.t -= dt; if (e.hitFrz > 0) e.hitFrz -= dt; if (e.upT > 0) e.upT -= dt;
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
  const riftBestNow = () => S.on && P ? Math.max(C.riftBest || 0, P.best || 0) : (C.riftBest || 0);
  const peerLevel = () => S.on && P ? P.lvl || 1 : 0;

  // ---- 매 프레임 ----
  function tick(dt) {
    if (!S.on) return;
    const now = performance.now();
    if (now - lastTick > 1500) lastRx = now;   // 지도를 굽느라 멈춰 있었던 동안은 안 셈
    lastTick = now;
    if (now - lastRx > (S.synced ? 8000 : LOAD_MS)) { lost('연결이 끊겼어요 (응답 없음)'); return; }   // 같이 있지 않을 땐 상대가 지도를 굽는 중일 수 있어요(수 초 멈춤)
    if ((pingT += dt) > PING_MS / 1000) { pingT = 0; send({ t: 'ping' }); }
    if (S.guest) followNow();   // 방장을 따라갈 차례였는데 지도를 굽는 중이었으면 지금
    const p = G.player, M = P.M, shared = !!(S.synced && !G.changing);
    // 상대 자세 따라가기(보간)·걸음
    if (M._tx != null && !M.dead) {
      const x0 = M.x, y0 = M.y, k = 1 - Math.pow(.00005, dt);
      M.x += (M._tx - M.x) * k; M.y += (M._ty - M.y) * k; M.yaw += angD(M._tyaw, M.yaw) * (1 - Math.pow(.0005, dt));
      const mv = hyp(M.x - x0, M.y - y0);
      if (mv > .0005 && dt > 0) { M.vx = (M.x - x0) / dt; M.vy = (M.y - y0) / dt; try { gaitAdvance(M, mv, hyp(M.vx, M.vy), dt, angD(Math.atan2(M.vy, M.vx), M.yaw)); } catch (e) {} }
      else { M.vx = M.vy = 0; }
      if (M.atk) M.at += dt; if (M.roll > 0) M.roll -= dt; if (M.dash) { M.dash.t -= dt; if (M.dash.t <= 0) M.dash = null; } if (M.hold) M.hold.t += dt; if (M.chan) M.chan.t += dt;
      M.iframe = Math.max(0, (M.iframe || 0) - dt); M.hurt = Math.max(0, (M.hurt || 0) - dt);
    }
    // 내 자세 보내기 (바뀐 값만)
    if (p && (poseT += dt) > POSE_MS / 1000) {
      poseT = 0;
      const f = {};
      for (const k of POSE_KEYS) { let v = p[k]; if (v && typeof v === 'object') v = prim(v); const j = v == null ? null : JSON.stringify(v); if (lastPose[k] !== j) { lastPose[k] = j; f[k] = v == null ? null : v; } }
      send({ t: 'p', x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, yaw: Math.round(p.yaw * 100) / 100, hp: Math.round(p.hp), mhp: ST.maxHp, f }, true);
    }
    // 죽음·부활
    if (G.over && !deadSent) { deadSent = true; deadAt = G.time; send({ t: 'dead' }); }
    if (!G.over) deadSent = false;
    if (G.over && shared && P && !P.dead && G.time - deadAt > REVIVE_T) revive();
    // 방장: 몹 스냅샷·새 몹·사라진 몹·투사체·대표기·보스 문, 친구: 때린 것
    if (S.host && shared && (snapT += dt) > SNAP_MS / 1000) {
      snapT = 0;
      const dj = JSON.stringify(doorPkt()); if (dj !== S.doorSent) { S.doorSent = dj; send({ t: 'door', D: doorPkt() }); }
      const E = [], NEW = [], seen = new Set();
      for (const e of G.enemies) {
        if (e.yard) continue; seen.add(e.uid);
        if (!e._sent) { e._sent = 1; coopHp(e); NEW.push(fullOf(e)); continue; }
        const f = fieldsOf(e, e._last || (e._last = {})); if (f) E.push([e.uid, f]);
      }
      if (NEW.length) send({ t: 'spawn', E: NEW });
      if (!S.sentU) S.sentU = new Set(); const gone = []; for (const u of S.sentU) if (!seen.has(u)) gone.push(u); for (const u of seen) S.sentU.add(u); for (const u of gone) S.sentU.delete(u);
      if (gone.length) send({ t: 'gone', U: gone });
      if (E.length || FXQ.length) { send({ t: 'm', E, ts: now }, true); if (FXQ.length) { send({ t: 'fx', H: FXQ }); FXQ = []; } }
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
  const POSE_KEYS = ['walk', 'gaitK', 'runK', 'gaitS', 'gaitV', 'stepRel', 'roll', 'rx', 'ry', 'iframe', 'hurt', 'atk', 'at', 'atkDir', 'offTurn', 'heldZ', 'combatT', 'aimT', 'fistGw', 'fsGuardT', 'veilT', 'lockT', 'recallOn', 'skAnim', 'shWideT', 'guardT', 'act', 'dash', 'hold', 'chan', 'leap', 'bwA', 'volley', 'charge'];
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
    const M = P.M, P0 = G.player, over = G.over, C0 = C, ST0 = ST;
    G.player = M; G.over = !!M.dead; C = P.C; if (P.ST) ST = P.ST;
    try { if (typeof RECOLOR !== 'undefined') RECOLOR = null; drawHero(); } catch (e) {} finally { G.player = P0; G.over = over; C = C0; ST = ST0; }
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
#coophud.on{display:flex}#coophud b{color:#8fc8ff}#coophud .bar{width:90px;height:8px;background:#2a2030;border:1px solid #574;position:relative}#coophud .bar i{position:absolute;left:0;top:0;bottom:0;background:#d04a3a}#coophud.dead .bar i{background:#555}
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
    const html = `<b>${esc(P.name)}</b> Lv ${P.lvl} <span class="bar"><i style="width:${(k * 100).toFixed(0)}%"></i></span> ${where}${S.host ? ' · 방장' : ''}`;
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
      hint(L, rift ? (S.host ? '왼쪽에서 층을 고르면 둘 다 들어가요 · 시작할 수 있는 층은 둘 중 더 깊이 간 쪽 기준' : '방장이 층을 고르면 같이 들어가요 · 창을 닫고 기다려도 돼요')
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
  window.Coop = {
    get on() { return S.on; }, get host() { return S.host; }, get guest() { return S.guest; }, get synced() { return S.synced; }, get state() { return S.state; }, get peer() { return P; },
    make, join, cancel, invite, accept, decline, presence, refresh: fetchList, tick, draw, label, panel, deathNote, hud, open, close, goHost,
    target, mobTick, hitInfo, onHit, wantKill, died, hurtRemote, drop, pick, chest, chestOpened, exit,
    zoneChange, zoneReady, seedOf, door, openDoor: openDoorReq, phaseOn, riftBestNow, peerLevel,
    _test: { S: () => S, P: () => P, PR: () => PR, send },
  };
})();
