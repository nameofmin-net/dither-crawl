'use strict';
/* ---------- 클라우드 저장: 구글 로그인(Firebase Auth) + Firestore REST ----------
   index.html만 읽는다(도감·훈련장은 안 읽음). game.js의 C·save·autoSaveOk·SAVE_KEY·saveSlot·saveMode·noSave를 그대로 쓴다.
   슬롯: 게스트 3개(이 기기에만, game.js GUEST_KEYS)와 구글 계정 3개. 구글 슬롯은 이 기기 사본 dc-g-{uid}-{i}(gKeys)를
         클라우드 saves/{uid}/slots/{i}와 맞춘다 (data = 저장 JSON 그대로). 타이틀의 고르기 화면은 game.js renderTitleSlots.
   언제 올리나: 구글 슬롯으로 하는 중일 때만 — 구역·마을 이동, 레벨업, 에픽 이상·세트 템, 5분마다 (30초 간격으로 묶음), 화면이 가려질 때는 바로.
   두 기기가 엇갈리지 않게: 올릴 때 마지막으로 맞춘 updateTime을 조건으로 건다. 어긋나면 어느 쪽을 쓸지 묻는다.
   기기마다 dc_cloud = { uid, name, out, at, slots: { i: { ut: 클라우드 updateTime, h: 그때 내용의 해시(playT 뺌), del } } } */
(() => {
  if (window.GALLERY || window.TRAIN) return;
  const CFG = { apiKey: 'AIzaSyCr5IoT4xZyDn7Afgz__SekS48zeS4SpQ8', authDomain: 'dither-66e05.firebaseapp.com', projectId: 'dither-66e05', storageBucket: 'dither-66e05.firebasestorage.app', messagingSenderId: '1081100484653', appId: '1:1081100484653:web:80cdd6a768981adaa778a4' };
  const DOCS = `https://firestore.googleapis.com/v1/projects/${CFG.projectId}/databases/(default)/documents`;
  const HOST_OK = ['nameofmin-net.github.io', 'localhost', '127.0.0.1'].includes(location.hostname) || !!window.CLOUD_TEST;
  const GAP = (window.CLOUD_TEST && window.CLOUD_TEST.gap) || 30000, TICK = 300000, META = 'dc_cloud';   // CLOUD_TEST: 시험용 가짜 로그인(시험 스크립트만 씀)
  const $ = id => document.getElementById(id);

  let meta = {}; try { meta = JSON.parse(localStorage.getItem(META) || '{}') || {}; } catch (e) { meta = {}; }
  if (!meta.slots) meta.slots = {};
  const putMeta = () => { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* ignore */ } };

  let fbP = null, auth = null, FA = null, user = null, token = '';
  let state = 'off', note = '', busyMsg = '', lastUp = 0, upTimer = 0, leaving = false, asking = false, synced = false, reloadLater = false, syncP = null;

  // ---- 작은 도구들 ----
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length; };
  const sig = raw => hash(String(raw).replace(/"playT":[-0-9.e+]+/, ''));   // 플레이 시간은 가만히 있어도 늘어서 '바뀜'으로 안 침
  const gk = i => gKeys(user.uid)[i];
  const local = i => { try { return localStorage.getItem(gk(i)); } catch (e) { return null; } };
  const mark = (i, ut, raw) => { meta.slots[i] = { ut, h: sig(raw) }; putMeta(); };
  const stale = raw => oldSave(raw, true) || blankSave(raw);   // 초기화 전 캐릭터(game.js SAVE_EPOCH·EPOCH_MIN)·모험을 시작 안 한 빈 캐릭터: 받지 않고 지우거나 덮어씀
  const inGame = () => !window.titleOpen && !window.creatorScene && !G.pro;
  const onGoogle = () => !!user && saveMode === 'g:' + user.uid;   // 지금 구글 슬롯으로 하는 중
  const devName = () => document.documentElement.classList.contains('touch') ? (Math.min(screen.width, screen.height) < 600 ? '폰' : '태블릿') : 'PC';
  const ago = ts => { const s = Math.max(0, (Date.now() - Date.parse(ts)) / 1000); return s < 60 ? '방금' : s < 3600 ? `${Math.floor(s / 60)}분 전` : s < 86400 ? `${Math.floor(s / 3600)}시간 전` : `${Math.floor(s / 86400)}일 전`; };
  const zoneName = z => z == null ? '' : z < 0 ? (typeof TOWN_NAME !== 'undefined' ? TOWN_NAME : '마을') : ((ZONES[z] || ZONES[0]).name);
  const sumOf = raw => { try { const c = JSON.parse(raw); return { name: c.name || '모험가', lv: c.level | 0, para: (c.para && c.para.lv) | 0, zone: window.zoneNow ? zoneNow(c, c.zone) : c.zone }; } catch (e) { return { name: '?', lv: 0, para: 0 }; } };
  const sumText = s => `${s.name} · Lv ${s.lv}${s.para ? ' ✦' + s.para : ''}${s.zone != null ? ' · ' + zoneName(s.zone) : ''}`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function say(msg, hold = 2.6) { note = msg; render(); if (inGame() && typeof toast === 'function') toast(msg, hold); }
  const setBusy = m => { busyMsg = m; render(); };

  // ---- Firebase 로그인 (vendor/firebase, 필요할 때만 읽음) ----
  function loadFb() {
    if (fbP) return fbP;
    fbP = (async () => {
      if (window.CLOUD_TEST) { auth = window.CLOUD_TEST.auth; FA = window.CLOUD_TEST.FA; }
      else {
        const A = await import('./vendor/firebase/firebase-app.js'); FA = await import('./vendor/firebase/firebase-auth.js');
        auth = FA.getAuth(A.initializeApp(CFG)); auth.languageCode = 'ko';
      }
      await new Promise(res => {
        let first = true;
        FA.onIdTokenChanged(auth, async u => {
          user = u;
          if (u) {
            try { token = await u.getIdToken(); } catch (e) { /* offline: try again on the next request */ }
            if (meta.uid !== u.uid) meta = { uid: u.uid, slots: {} };   // 다른 계정: 맞춘 기록은 처음부터
            meta.name = u.displayName || u.email || '구글 계정'; meta.out = false; putMeta();
            state = 'in';
          } else { token = ''; state = 'out'; }
          render();
          if (first) { first = false; res(); }
          if (u && !synced) { synced = true; sync(); }
        });
      });
    })();
    fbP.catch(e => { fbP = null; state = 'err'; note = '로그인 도구를 못 불러왔어요 · 인터넷 연결을 확인해 주세요'; render(); console.warn(e); });
    return fbP;
  }
  // 안드로이드 앱(android/, window.DCApp): 구글이 웹뷰 안 로그인을 막아서, 앱이 브라우저로 app-login.html을 열어
  // 거기서 팝업 로그인 → 구글 ID 토큰을 들고 앱으로 돌아오면 앱이 DCAppAuth({ id, at })를 부른다 → signInWithCredential
  const APP = window.DCApp && typeof window.DCApp.signIn === 'function' ? window.DCApp : null;
  let appWait = null;
  const appSignIn = () => new Promise(res => {
    if (appWait) appWait(null);
    appWait = res;
    try { APP.signIn(); } catch (e) { appWait = null; res({ err: 'app/nobrowser' }); }
  });
  // r: { id: 구글 ID 토큰, at: 접근 토큰 } · null이면 토큰 없이 돌아옴(why 'nobrowser': 브라우저를 못 엶). 기다림이 끝난 뒤에 와도 로그인은 함
  window.DCAppAuth = async (r, why) => {
    const w = appWait; appWait = null;
    if (!r || !r.id) { if (w) w(why === 'nobrowser' ? { err: 'app/nobrowser' } : null); return; }
    try {
      await loadFb();
      await FA.signInWithCredential(auth, FA.GoogleAuthProvider.credential(r.id, r.at || null));
      if (w) w({ ok: true }); else say('구글 계정으로 로그인했어요');
    } catch (e) { if (w) w({ err: e && e.code || 'fail' }); else { note = '로그인하지 못했어요 · 다시 눌러 주세요'; render(); } }
  };
  async function signIn() {
    if (!HOST_OK) return false;
    note = ''; setBusy(APP ? (APP.pc ? '브라우저에서 구글 로그인을 마치면 게임으로 돌아와요' : '브라우저에서 구글 로그인을 마치고 「앱으로 돌아가기」를 눌러 주세요') : '구글 로그인 창을 여는 중…');
    try {
      await loadFb();
      if (!user && APP) {
        const r = await appSignIn();
        if (!r) throw { code: 'auth/popup-closed-by-user' };
        if (r.err) throw { code: r.err };
      } else if (!user) { const r = await FA.signInWithPopup(auth, new FA.GoogleAuthProvider()); if (!user && r && r.user) user = r.user; }
      setBusy(''); return !!user;
    } catch (e) {
      const c = e && e.code || '';
      note = c === 'auth/popup-blocked' ? '로그인 창이 막혔어요 · 한 번 더 눌러 주세요'
        : c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request' ? '로그인을 취소했어요'
        : c === 'auth/network-request-failed' ? '인터넷 연결을 확인해 주세요'
        : c === 'auth/unauthorized-domain' ? '이 주소에서는 로그인할 수 없어요'
        : c === 'app/nobrowser' ? '브라우저를 열 수 없어요'
        : c === 'auth/invalid-credential' || c === 'auth/invalid-idp-response' ? '로그인 정보가 맞지 않아요 · 다시 눌러 주세요'
        : '로그인하지 못했어요' + (c ? ` (${String(c).replace('auth/', '')})` : '');
      setBusy(''); return false;
    }
  }
  async function signOut() {
    clearTimeout(upTimer);
    if (onGoogle() && inGame()) await push(false).catch(() => {});   // 나가기 전에 마지막으로 한 번
    meta.out = true; putMeta();
    try { if (FA) await FA.signOut(auth); } catch (e) { /* ignore */ }
    user = null; token = ''; synced = false; state = 'out'; note = '로그아웃했어요 · 이 기기 사본은 그대로예요'; render();
  }
  // 타이틀 '구글 계정으로': 로그인하고 클라우드와 맞춘 뒤 uid
  async function enter() {
    if (!HOST_OK) return null;
    if (!user && !(await signIn())) return null;
    for (let k = 0; k < 40 && !user; k++) await new Promise(r => setTimeout(r, 50));
    if (!user) return null;
    await sync();
    return user ? user.uid : null;
  }
  // 게스트 캐릭터를 빈 구글 슬롯에 복사 (게스트 쪽은 그대로)
  async function copyIn(raw) {
    const uid = await enter(); if (!uid) return -1;
    let j = -1; for (let i = 0; i < 3 && j < 0; i++) if (local(i) == null) j = i;
    if (j < 0) { note = '구글 슬롯 3개가 다 차 있어요 · 하나를 지우고 다시 해 주세요'; render(); return -2; }
    try { const c = JSON.parse(raw); if ((c.ep | 0) < SAVE_EPOCH) { c.ep = SAVE_EPOCH; raw = JSON.stringify(c); } } catch (e) { return -1; }   // 게스트(ep 1)도 구글 슬롯 기준(game.js EPOCH_MIN.google)에 맞게
    try { localStorage.setItem(gk(j), raw); } catch (e) { return -1; }
    if (gk(j) === SAVE_KEY) { window.loadedStale = true; noSave = true; }   // 메모리의 캐릭터(빈 슬롯이던 자리의 새 캐릭터)는 옛것: 이 슬롯을 고르면 새로 읽음(pickSlotNow)
    delete meta.slots[j]; putMeta();
    try { await upload(j); note = `구글 슬롯 ${j + 1}에 복사했어요`; } catch (e) { note = failMsg(e); }
    render(); return j;
  }

  // ---- Firestore REST ----
  async function api(method, path, body, keepalive) {
    let tk = token;
    if (!keepalive && user) { try { tk = await user.getIdToken(); token = tk; } catch (e) { /* use the cached one */ } }
    const r = await fetch(DOCS + path, { method, keepalive: !!keepalive, headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || 'HTTP ' + r.status); e.status = r.status; e.code = j.error && j.error.status; throw e; }
    return j;
  }
  const slotPath = i => `/saves/${user.uid}/slots/${i}`;
  const isClash = e => e && (e.code === 'FAILED_PRECONDITION' || e.code === 'ALREADY_EXISTS' || e.code === 'NOT_FOUND' || e.status === 409);
  function failMsg(e) {
    if (e && e.status === 403) return '클라우드 저장 권한이 없어요 · Firestore 규칙을 확인해 주세요';
    if (e && e.status === 401) return '로그인이 풀렸어요 · 다시 로그인해 주세요';
    return '클라우드에 닿지 못했어요 · 이 기기에는 그대로 저장돼요';
  }
  async function upload(i, o = {}) {
    const raw = local(i); if (raw == null) return false;
    const m = meta.slots[i];
    if (!o.force && m && m.h === sig(raw) && m.ut) return false;   // 맞춘 뒤로 바뀐 게 없음
    const base = o.over || (m && m.ut);
    const pre = base ? '?currentDocument.updateTime=' + encodeURIComponent(base) : '?currentDocument.exists=false';
    const s = sumOf(raw);
    let d;
    try { d = await api('PATCH', slotPath(i) + pre, { fields: { data: { stringValue: raw }, name: { stringValue: s.name }, lv: { integerValue: String(s.lv) }, para: { integerValue: String(s.para) }, zone: { integerValue: String(s.zone | 0) }, dev: { stringValue: devName() } } }, o.keepalive); }
    catch (e) {   // 그 자리에 초기화 전 캐릭터가 남아 있으면(못 지웠거나 옛 코드 기기가 다시 올림) 묻지 않고 그 위로 덮어씀
      if (o.over || !isClash(e)) throw e;
      const cur = await api('GET', slotPath(i)).catch(() => null);
      if (!(cur && cur.fields && cur.fields.data && stale(cur.fields.data.stringValue))) throw e;
      return upload(i, Object.assign({}, o, { force: true, over: cur.updateTime }));
    }
    mark(i, d.updateTime, raw); lastUp = Date.now(); meta.at = d.updateTime; putMeta();
    return true;
  }
  // 클라우드 것을 이 기기 사본에. 지금 메모리에 올라와 있는 캐릭터(SAVE_KEY)의 것이면 다시 읽어야 한다
  function takeCloud(i, d, later) {
    const raw = d.fields.data.stringValue, key = gk(i);
    if (stale(raw)) return false;   // 12/3 저장 초기화 전 캐릭터·빈 캐릭터는 받지 않음
    if (key === SAVE_KEY) {
      if (inGame()) {
        leaving = true; clearTimeout(upTimer); noSave = true;   // 새로고침하면서 지금 들고 있는 캐릭터를 다시 쓰지 않게
        try { localStorage.setItem(key, raw); } catch (e) { /* ignore */ }
        mark(i, d.updateTime, raw);
        try { sessionStorage.setItem('dc_cloudmsg', sumText(sumOf(raw))); sessionStorage.setItem('dc_skiptitle', '1'); } catch (e) { /* ignore */ }
        if (later) reloadLater = true; else setTimeout(() => location.reload(), 600);
        return true;
      }
      if (!window.titleOpen) return false;   // 캐릭터를 만드는 중인 슬롯: 다 만든 뒤 올릴 때 묻는다
      window.loadedStale = true; noSave = true;   // 타이틀: 메모리의 캐릭터는 옛것. 이 슬롯을 고르면 새로 읽음(pickSlotNow)
    }
    try { localStorage.setItem(key, raw); } catch (e) { return false; }
    mark(i, d.updateTime, raw);
    return true;
  }

  // 초기화 전(ep가 낮은) 클라우드 캐릭터를 지움 (game.js SAVE_EPOCH·EPOCH_MIN). 지웠으면 true.
  // 못 지웠어도(권한·연결) 옛것은 어느 기기도 받지 않고(takeCloud), 이 슬롯에 새로 올릴 때 upload가 그 위로 덮어씀
  async function wipeOld(i, r) {
    delete meta.slots[i]; putMeta();
    try { await api('DELETE', slotPath(i) + '?currentDocument.updateTime=' + encodeURIComponent(r.updateTime)); return true; }
    catch (e) { console.warn('cloud wipe', i, e); return isClash(e); }   // 맞지 않음 = 그사이 다른 기기가 지웠거나 바꿈: 다음 맞추기에서 다시 봄
  }

  // ---- 맞추기: 로그인했을 때·페이지를 열었을 때·가렸다 돌아왔을 때·타이틀에서 '구글 계정으로' ----
  function sync() { if (!syncP) syncP = doSync().finally(() => { syncP = null; }); return syncP; }
  async function doSync() {
    if (!user) return;
    setBusy('클라우드와 맞추는 중…');
    const asks = []; let got = 0, sent = 0, wiped = 0;
    try {
      if (onGoogle() && inGame() && autoSaveOk()) save();
      const j = await api('GET', `/saves/${user.uid}/slots?pageSize=10`);
      const R = {}; for (const d of j.documents || []) R[d.name.split('/').pop()] = d;
      for (let i = 0; i < 3; i++) {
        const L = local(i), m = meta.slots[i]; let r = R[i];
        const rd0 = r && r.fields && r.fields.data && r.fields.data.stringValue;
        if (rd0 != null && stale(rd0)) {   // 12/3 저장 초기화 전 캐릭터: 클라우드에서도 지우고 빈 슬롯으로
          if (await wipeOld(i, r)) wiped++;
          r = null;
        }
        if (!r) { if (L != null && !(gk(i) === SAVE_KEY && (window.creatorScene || G.pro))) { if (m) delete meta.slots[i]; if (await upload(i)) sent++; } continue; }
        const rd = r.fields && r.fields.data && r.fields.data.stringValue;
        if (rd == null) continue;
        if (L == null) {
          if (m && m.del && m.ut === r.updateTime) { await api('DELETE', slotPath(i) + '?currentDocument.updateTime=' + encodeURIComponent(r.updateTime)).catch(() => {}); delete meta.slots[i]; putMeta(); continue; }
          if (takeCloud(i, r, true)) got++;
          continue;
        }
        if (sig(rd) === sig(L)) { mark(i, r.updateTime, L); continue; }
        const lc = !m || sig(L) !== m.h, rc = !m || r.updateTime !== m.ut;
        if (lc && rc) asks.push([i, r]);
        else if (lc) { if (await upload(i)) sent++; }
        else if (takeCloud(i, r, true)) got++;
      }
      note = got ? `클라우드에서 ${got}개 슬롯을 받았어요` : sent ? `클라우드에 ${sent}개 슬롯을 올렸어요` : wiped ? `저장 초기화로 클라우드의 예전 캐릭터 ${wiped}개를 지웠어요` : '';
    } catch (e) { note = failMsg(e); console.warn('cloud sync', e); }
    setBusy('');
    if (reloadLater) { setTimeout(() => location.reload(), 600); return; }   // 지금 하던 구글 슬롯을 클라우드 것으로: 새로고침해서 불러옴
    for (const [i, r] of asks) { if (leaving) break; await ask(i, r); }
  }

  // ---- 올리기: game.js의 cloudPoke(why) ----
  async function push(hide) {
    if (!onGoogle() || leaving || asking || !inGame() || !autoSaveOk()) return 'skip';
    if (syncP && !hide) { kick(5000); return 'skip'; }
    clearTimeout(upTimer); upTimer = 0;
    const raw = local(saveSlot);
    if (hide && raw && raw.length > 60000) return 'skip';   // keepalive는 64KB까지: 큰 저장은 다음에 (기기에는 이미 저장됨)
    try { if (!hide) save(); const up = await upload(saveSlot, { keepalive: hide }); if (note && !busyMsg) { note = ''; render(); } return up ? 'up' : 'same'; }
    catch (e) {
      if (isClash(e)) { const d = await api('GET', slotPath(saveSlot)).catch(() => null);   // (초기화 전 캐릭터 자리는 upload가 이미 덮어씀)
        if (d) await ask(saveSlot, d); else { delete meta.slots[saveSlot]; await upload(saveSlot).catch(() => {}); } return 'ask'; }
      note = failMsg(e); render(); return 'err';
    }
  }
  function kick(ms) { clearTimeout(upTimer); upTimer = setTimeout(() => push(false), ms); }
  function poke(why) {
    if (!onGoogle() || leaving) return;
    if (why === 'hide') return push(true);
    kick(Math.max(1500, lastUp + GAP - Date.now()));   // 30초 안에 몰리면 한 번으로
  }
  // 타이틀에서 구글 슬롯을 지움 (game.js deleteSlot)
  function deleted(i) {
    const m = meta.slots[i];
    if (user && m && m.ut) { api('DELETE', slotPath(i) + '?currentDocument.updateTime=' + encodeURIComponent(m.ut), null, true).catch(() => {}); delete meta.slots[i]; }
    else if (m) m.del = true;   // 로그인이 풀린 동안 지움: 다음에 맞출 때 클라우드 것도 지움(그 사이 다른 기기가 안 바꿨을 때만)
    putMeta();
  }

  // ---- 어느 쪽을 쓸까요 ----
  function ask(i, d) {
    if (asking || leaving) return Promise.resolve();
    asking = true;
    const L = local(i), ls = sumOf(L || '{}'), f = d.fields || {}, rs = sumOf(f.data ? f.data.stringValue : '{}');
    const wasPaused = G.paused; if (inGame()) G.paused = true;
    const box = document.createElement('div'); box.id = 'cloudask';
    box.innerHTML = `<div class="cbox"><h3>☁ 구글 슬롯 ${i + 1} · 어느 쪽을 쓸까요?</h3><p>이 기기와 클라우드의 저장이 서로 달라요. 고르지 않은 쪽은 사라져요.</p>
      <div class="two"><button data-w="here"><b>이 기기</b><span>${esc(sumText(ls))}</span><small>지금 이 기기에 있는 저장</small></button>
      <button data-w="cloud"><b>클라우드</b><span>${esc(sumText(rs))}</span><small>${esc((f.dev && f.dev.stringValue) || '다른 기기')}에서 · ${ago(d.updateTime)} 올림</small></button></div></div>`;
    document.body.appendChild(box);
    return new Promise(res => box.addEventListener('click', async ev => {
      const b = ev.target.closest('button[data-w]'); if (!b) return;
      box.remove(); asking = false; if (inGame()) G.paused = wasPaused;
      try {
        if (b.dataset.w === 'cloud') { if (takeCloud(i, d)) say('클라우드 저장을 불러왔어요'); }
        else { await upload(i, { force: true, over: d.updateTime }); say('이 기기 저장을 클라우드에 올렸어요'); }
      } catch (e) { say(failMsg(e)); }
      render(); res();
    }));
  }

  // ---- 화면: 메뉴 '클라우드 저장' 칸. 타이틀은 game.js renderTitleSlots가 status()를 읽어 그림 ----
  const CSS = `
  #cloudbox { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
  #cloudbox .who { flex: 1 1 200px; font: 12px/1.5 Galmuri11, sans-serif; color: #d8b878; }
  #cloudbox .who small { display: block; font: 12px/1.5 Galmuri11, sans-serif; color: #a89060; }
  #cloudbox button { padding: 7px 12px; cursor: pointer; }
  #cloudask { position: fixed; inset: 0; z-index: 400; display: flex; align-items: center; justify-content: center; background: rgba(8,6,4,.7); }
  #cloudask .cbox { width: min(560px, calc(100vw - 32px)); padding: 16px 18px; background: #201610; border: 2px solid #8a6a40; box-shadow: 0 0 0 1px #000, 0 10px 30px rgba(0,0,0,.6); color: #ecdcbc; }
  #cloudask h3 { margin: 0 0 6px; font: 700 15px Galmuri14, Galmuri11, sans-serif; color: #f6e2b0; }
  #cloudask p { margin: 0 0 12px; font: 12px/1.5 Galmuri11, sans-serif; color: #c8a868; }
  #cloudask .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  #cloudask .two button { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left; padding: 12px; cursor: pointer; color: #ecdcbc; background: #2c1f12; border: 1px solid #8a6a40; }
  #cloudask .two button:hover { border-color: #e8c870; background: #3a2816; }
  #cloudask b { font: 700 15px Galmuri14, Galmuri11, sans-serif; color: #ffd27a; }
  #cloudask span { font: 12px/1.5 Galmuri11, sans-serif; color: #f2dcae; }
  #cloudask small { font: 12px/1.5 Galmuri11, sans-serif; color: #a89060; }`;
  function ensureUI() {
    if (!$('cloudcss')) { const st = document.createElement('style'); st.id = 'cloudcss'; st.textContent = CSS; document.head.appendChild(st); }
    if (!$('cloudbox') && $('menu')) {
      const vol = $('menu').querySelector('.vol'), slot = $('menucloud'); const h = document.createElement('h3'); h.style.marginTop = '12px'; h.textContent = '클라우드 저장';
      const box = document.createElement('div'); box.id = 'cloudbox';
      const at = vol && vol.previousElementSibling && vol.previousElementSibling.tagName === 'H3' ? vol.previousElementSibling : vol;   // '설정' 제목 앞에
      if (slot) { slot.appendChild(h); slot.appendChild(box); }   // 12/5 메뉴(menu.js): 「게임」 칸 아래
      else if (at) { at.parentNode.insertBefore(h, at); at.parentNode.insertBefore(box, at); }
      box.addEventListener('click', ev => { const b = ev.target.closest('button[data-c]'); if (!b) return; ev.stopPropagation(); act(b.dataset.c); });
    }
  }
  function act(c) {
    if (c === 'in') signIn();
    else if (c === 'now') { if (!inGame()) return; note = '올리는 중…'; render(); push(false).then(r => { if (r === 'up' || r === 'same') { note = r === 'up' ? '클라우드에 올렸어요' : '이미 클라우드와 같아요'; render(); } else if (r === 'skip' && note === '올리는 중…') { note = ''; render(); } }); }
  }
  function render() {
    ensureUI();
    const box = $('cloudbox');
    let menu = '';
    const g = saveMode.startsWith('g:');
    if (!HOST_OK) menu = `<div class="who">게스트로 하고 있어요<small>구글 계정 저장은 nameofmin-net.github.io/dither-crawl 에서 열었을 때만 돼요</small></div>`;
    else if (!g) menu = `<div class="who">게스트로 하고 있어요 · 이 기기에만 저장돼요<small>구글 계정으로 하려면 '메인 메뉴로' 나가서 '구글 계정으로'를 고르세요. 게스트 캐릭터는 슬롯 옆 ☁ 복사로 옮길 수 있어요</small></div>`;
    else if (onGoogle()) {
      const last = meta.at ? `마지막으로 올림 ${ago(meta.at)}` : '아직 올린 적 없음';
      menu = `<div class="who">☁ ${esc(meta.name || '구글 계정')} · 구글 슬롯 ${saveSlot + 1}<small>${esc(busyMsg || note || last)}</small></div><button data-c="now">지금 올리기</button>`;
    } else menu = `<div class="who">구글 로그인이 풀렸어요<small>${esc(busyMsg || note || '이 기기에는 계속 저장돼요 · 다시 로그인하면 클라우드와 맞춰요')}</small></div><button data-c="in">다시 로그인</button>`;
    if (box && box.innerHTML !== menu) box.innerHTML = menu;
    if (window.titleOpen && window.refreshTitle) window.refreshTitle();
  }

  // ---- 시작 ----
  window.Cloud = {
    poke, deleted, sync, signIn, signOut, enter, copyIn,
    available: () => HOST_OK,
    status: () => ({ user: !!user, uid: user ? user.uid : (meta.out ? '' : meta.uid || ''), name: (user && (user.displayName || user.email)) || meta.name || '', busy: busyMsg, note, loading: !!fbP && state === 'off' }),
    state: () => state, meta: () => meta,
    // 협동(coop.js): 구글로 로그인해 둔 계정의 ID 토큰 (익명 로그인이 막혀 있을 때 방 문서를 쓰는 데 씀)
    idToken: async () => { if (!user) return null; try { token = await user.getIdToken(); } catch (e) { /* offline */ } return token ? { uid: user.uid, token, name: user.displayName || user.email || '' } : null; },
  };
  ensureUI(); render();
  try { const m = sessionStorage.getItem('dc_cloudmsg'); if (m) { sessionStorage.removeItem('dc_cloudmsg'); setTimeout(() => { note = '클라우드에서 불러왔어요 · ' + m; render(); if (inGame()) toast(`☁ 클라우드에서 불러왔어요<small>${esc(m)}</small>`, 3); }, 900); } } catch (e) { /* ignore */ }
  if (HOST_OK) {
    if (meta.uid && !meta.out) loadFb();   // 로그인해 둔 기기: 바로 이어서 맞춤
    // 로그인 창은 누른 순간 열려야 막히지 않는다: 타이틀·메뉴가 보이면 미리 읽어 둠
    const warm = () => { if (!fbP) loadFb(); };
    if ($('menu')) new MutationObserver(() => { if ($('menu').classList.contains('open')) { warm(); render(); } }).observe($('menu'), { attributes: true, attributeFilter: ['class'] });
    if (window.titleOpen) setTimeout(warm, 1200);
  }
  // 다른 기기에서 하다가 돌아오면(15초 넘게 가려져 있었으면) 클라우드를 다시 봄: 여기서 안 바뀌었으면 최신 것을 바로 불러옴
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); poke('hide'); }
    else if (user && hiddenAt && Date.now() - hiddenAt > 15000 && !leaving && !asking) sync();
  });
  addEventListener('pagehide', () => poke('hide'));
  setInterval(() => poke('tick'), TICK);
})();
