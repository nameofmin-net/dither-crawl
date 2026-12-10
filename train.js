/* 훈련장: a sandbox that never saves. Pick any gear and skill, hit dummies that never fall, read the numbers. */
(function () {
  noSave = true;
  const T = { god: true, mana: true, cd: false, rar: 4, enh: 0, dps: [], tab: 'wpn', n: 3 };
  window.TRAINING = T;
  C = newCharacter(); C.name = '훈련생'; C.level = 50; C.storyGate = false; C.needIntro = false; C.zone = 0; C.potions = 99;
  for (const k of MASTERY_KINDS) { const m = masteryOf(k); m.xp = 1e12; refreshMastery(k); }
  ST = computeStats();
  window.titleOpen = false;
  zoneTitle = () => {};   // no forest banner here
  try { closeTitle(); } catch (e) {}
  G.paused = false;
  // 훈련장은 따로 떨어진 곳: its own round yard, not a forest zone
  window.MAP = generateArena(); bake(); try { buildMinimap(); } catch (e) {}
  respawn(true, [MAP.plaza.x - 3, MAP.plaza.y]); G.player.yaw = 0;
  try { $('info').textContent = '훈련장 · 저장되지 않아요'; } catch (e) {}

  function dummies() {
    const p = G.player;
    G.enemies = G.enemies.filter(e => e.dummy);
    G.curse = null; G.merch = null;
    const SPOTS = [[2, 0], [3.5, -2.6], [3.5, 2.6], [6, -1.2], [6, 1.4]];
    for (let i = G.enemies.length; i < T.n; i++) {
      const x = MAP.plaza.x + SPOTS[i][0], y = MAP.plaza.y + SPOTS[i][1];
      spawnEnemy('horn', x, y, C.level);
      const e = G.enemies[G.enemies.length - 1];
      Object.assign(e, { dummy: true, name: '허수아비', awake: true, maxHp: 1e9, hp: 1e9, hx: x, hy: y });
    }
  }
  let lastT = 0, acc = 0;
  setInterval(() => {
    if (G.changing || !G.player) return;
    const p = G.player;
    if (T.god) { p.hp = ST.maxHp; p.iframe = Math.max(p.iframe || 0, .3); if (G.over) { G.over = false; try { setStatus('', .01); } catch (e) {} } }
    if (T.mana) p.mp = ST.maxMp;
    if (T.cd) G.cds = {};
    dummies();
    let dealt = 0;
    for (const e of G.enemies) {
      dealt += e.maxHp - e.hp; e.hp = e.maxHp; e.dead = false;
      e.state = 'stun'; e.t = 9; e.vx = e.vy = 0; e.x = e.hx; e.y = e.hy; e.atkT = 9;
    }
    const now = performance.now(); T.dps.push([now, dealt]); while (T.dps.length && now - T.dps[0][0] > 5000) T.dps.shift();
    const sum = T.dps.reduce((a, d) => a + d[1], 0); acc += dealt;
    const el = document.getElementById('trdps'); if (el) el.textContent = `초당 피해 ${Math.round(sum / 5).toLocaleString()} · 누적 ${Math.round(acc).toLocaleString()}`;
  }, 100);

  // the panel
  const css = document.createElement('style');
  css.textContent = `#train{position:fixed;left:8px;top:8px;width:300px;max-height:calc(100vh - 16px);overflow:auto;background:#0e0c14ee;border:1px solid #3a3450;color:#ece6da;font: 12px/1.4 Galmuri11, sans-serif;z-index:50;padding:8px;border-radius:6px}
#train.min .body{display:none}#train h3{margin:0 0 6px;font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif;display:flex;justify-content:space-between}#train button{background:#221e30;color:inherit;border:1px solid #3a3450;border-radius:4px;padding:3px 6px;margin:2px;cursor:pointer;font:inherit}
#train button.on{background:#4a3c78;border-color:#8a74d8}#train .grid{display:flex;flex-wrap:wrap}#train .sec{margin:6px 0 2px;color:#a89cc8}#trdps{color:#ffd27a;margin:4px 0}`;
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'train'; document.body.appendChild(box);
  if (document.documentElement.classList.contains('touch')) box.classList.add('min');   // 폰: 접어 두고 시작(조이스틱 자리를 가리지 않게)
  ['pointerdown', 'mousedown', 'click', 'contextmenu'].forEach(t => box.addEventListener(t, e => e.stopPropagation()));
  const TABS = [['wpn', '무기'], ['off', '보조'], ['armor', '방어구'], ['acc', '장신구·유물'], ['sk', '스킬']];
  const btn = (label, on, fn) => `<button class="${on ? 'on' : ''}" data-f="${fn}">${label}</button>`;
  const acts = {};
  let fid = 0; const F = fn => { const id = 'f' + fid++; acts[id] = fn; return id; };
  function equip(id) {
    const b = BASES[id], it = makeItem(id, b.fixed ? 5 : typeof T.rar === 'string' ? 4 : T.rar, C.level); it.enh = T.enh;
    if (typeof T.rar === 'string') maybeSet(it, true, T.rar);   // 세트 버튼: 맞는 부위면 그 세트로
    if (b.slot === 'main') { C.equip.main = it; if (b.hands === 2) C.equip.off = null; }
    else if (b.slot === 'off' || (T.tab === 'off' && b.offOk)) { C.equip.off = it; const m = C.equip.main && BASES[C.equip.main.base]; if (m && m.hands === 2) C.equip.main = null; }
    else if (b.slot === 'ring') { if (C.equip.ring1 && !C.equip.ring2) C.equip.ring2 = it; else C.equip.ring1 = it; }
    else C.equip[b.slot] = it;
    ST = computeStats(); try { hud(); } catch (e) {}
  }
  function list() {
    const ids = Object.keys(BASES).filter(id => {
      const b = BASES[id];
      if (T.tab === 'wpn') return b.slot === 'main';
      if (T.tab === 'off') return b.slot === 'off' || b.offOk;
      if (T.tab === 'armor') return ['head', 'chest', 'hands', 'feet', 'cloak'].includes(b.slot);
      return ['ring', 'neck', 'relic'].includes(b.slot);
    });
    return ids.map(id => { const b = BASES[id], eq = Object.values(C.equip).some(it => it && it.base === id);
      return `<button class="${eq ? 'on' : ''}" data-f="${F(() => equip(id))}" style="color:${b.fixed ? RARITY[5].css : '#ece6da'}">${b.name}<small style="opacity:.6"> ${b.type || ''}</small></button>`; }).join('');
  }
  function skills() {
    const kinds = [weaponKind()]; if (hasShield()) kinds.push('shield');
    let h = '';
    for (const k of kinds) {
      h += `<div class="sec">${MASTERY_NAME[k]}</div>`;
      for (const tier of SKILL_TIERS) {
        const ss = SKILL_LIST.filter(s => s.w === k && s.tier === tier); if (!ss.length) continue;
        h += `<div style="opacity:.7">숙련 ${tier}${SLOT_OF_TIER[tier] ? ' · ' + SLOT_KEYS[k === 'shield' ? 'c' : SLOT_OF_TIER[tier]] : ' · 패시브'}</div><div class="grid">`;
        for (const s of ss) h += btn(s.name, pickOf(k, tier) === s.id, F(() => {
          const st = skillState(); for (const o of ss) delete st.ranks[o.id];
          (st.picks[k] = st.picks[k] || {})[tier] = s.id; st.ranks[s.id] = 5; if (k === 'shield') st.cTier = tier;
          const hb = hotbar(); for (const o of ss) { const j = hb.indexOf(o.id); if (j >= 0) hb[j] = null; } if (!s.passive) hotPlace(s.id);   // 핫바에 올려야 키로 써져요
          ST = computeStats(); try { hud(); } catch (e) {}
        }));
        h += `</div>`;
      }
    }
    return h + `<div style="opacity:.6;margin-top:4px">고른 스킬은 5랭크로 배우고 빈 핫바 칸에 올라가요 (아래 숫자 키·우클릭).</div>`;
  }
  function render() {
    fid = 0; for (const k in acts) delete acts[k];
    let h = `<h3>훈련장 <span>${btn(box.classList.contains('min') ? '열기' : '접기', false, F(() => box.classList.toggle('min')))}${btn('나가기', false, F(() => { location.href = 'index.html'; }))}</span></h3><div class="body">`;
    h += `<div id="trdps">초당 피해 0</div>`;
    h += `<div class="grid">${btn('무적', T.god, F(() => T.god = !T.god))}${btn('마나 무한', T.mana, F(() => T.mana = !T.mana))}${btn('쿨타임 없음', T.cd, F(() => T.cd = !T.cd))}${btn('허수아비 ' + T.n, false, F(() => { T.n = T.n % 5 + 1; G.enemies = []; }))}${btn('모으기', false, F(() => G.enemies = []))}</div>`;
    h += `<div class="sec">등급</div><div class="grid">${RARITY.slice(0, 5).map((r, i) => `<button class="${T.rar === i ? 'on' : ''}" data-f="${F(() => T.rar = i)}" style="color:${r.css}">${r.name}</button>`).join('')}${Object.keys(SETS).map(k => `<button class="${T.rar === k ? 'on' : ''}" data-f="${F(() => T.rar = k)}" style="color:${SET_CSS}">${SETS[k].name}</button>`).join('')}</div>`;
    h += `<div class="sec">강화 +${T.enh}</div><div class="grid">${[0, 3, 5, 7, 10, 12, 15].map(n => btn('+' + n, T.enh === n, F(() => { T.enh = n; for (const it of Object.values(C.equip)) if (it) it.enh = n; ST = computeStats(); }))).join('')}</div>`;
    { const m = C.equip.main, mk = m && BASES[m.base].kind;   // 스킬 변화 옵션(12/4): 지금 주무기에 최대치로 붙였다 뗐다
      h += `<div class="sec">스킬 변화 옵션 · 주무기</div><div class="grid">${Object.keys(OPTIONS).filter(k => OPTIONS[k].sk).map(k => { const d = OPTIONS[k], ok = !!m && (!d.kinds || d.kinds.includes(mk)), on = ok && m.opts.some(o => o.id === k);
        return `<button class="${on ? 'on' : ''}" data-f="${F(() => { if (!ok) { try { toast(`${d.name}<small>${m ? '이 무기 종류엔 안 붙어요' : '주무기를 먼저 고르세요'}${d.kinds ? ' · ' + d.kinds.map(x => ({ shoot: '활', staff: '지팡이' })[x] || x).join('·') + ' 전용' : ''}</small>`, 2.4); } catch (e) {} return; }
          if (on) m.opts = m.opts.filter(o => o.id !== k); else m.opts.push({ id: k, v: d.max }); ST = computeStats(); try { hud(); } catch (e) {} })}" style="${ok ? 'color:#6fe3cf' : 'opacity:.4'}">${d.name} +${d.max}${d.unit}</button>`; }).join('')}</div>`; }
    { const m = C.equip.main, mk = m && BASES[m.base].kind;   // 무기 옵션(12/10): 이 무기·새 전체 옵션을 Ⅴ단계 최대치로 붙였다 뗐다
      h += `<div class="sec">무기 옵션 Ⅴ단계 · 주무기</div><div class="grid">${Object.keys(OPTIONS).filter(k => !OPTIONS[k].sk && OPTIONS[k].where.includes('weapon')).map(k => { const d = OPTIONS[k], ok = !!m && (!d.kinds || d.kinds.includes(mk)), on = ok && m.opts.some(o => o.id === k), v = d.notier ? d.max : tierBand(d, 5)[1];
        return `<button class="${on ? 'on' : ''}" data-f="${F(() => { if (!ok) return; if (on) m.opts = m.opts.filter(o => o.id !== k); else m.opts.push(d.notier ? { id: k, v } : { id: k, v, t: 5 }); ST = computeStats(); try { hud(); } catch (e) {} })}" style="${ok ? (d.loc ? 'color:#9c9cff' : 'color:#8cc4ff') : 'opacity:.4'}">${d.name}${d.d === '이 무기' ? '(무기)' : d.flat ? ' 추가' : ''} +${fmtNum(d, v)}${d.unit}</button>`; }).join('')}</div>`; }
    h += `<div class="grid">${btn('미확인 장비 3개 + 식별 스크롤 3장', false, F(() => {   // 미확인 장비(12/4) 시험: 유니크·에픽·레전더리 하나씩 가방에
      let n = 0; for (const r of [2, 3, 4]) { const ids = dropBases((window.MAP && MAP.region) || 0), it = hideItem(maybeSet(makeItem(ids[Math.random() * ids.length | 0], r, C.level)), true), j = bagFit(it); if (j >= 0) { C.bag[j] = it; it.fresh = 1; n++; } }
      C.idsc = (C.idsc || 0) + 3; try { if (invOpen) renderInv(); toast(`미확인 장비 ${n}개 · 식별 스크롤 3장<small>I로 가방을 열고 미확인 장비를 누르면 감정해요</small>`, 3); } catch (e) {}
    }))}</div>`;
    h += `<div class="sec">장비</div><div class="grid">${TABS.map(([id, n]) => btn(n, T.tab === id, F(() => T.tab = id))).join('')}</div>`;
    h += `<div class="grid">${T.tab === 'wpn' ? btn('맨손<small style="opacity:.6"> 격투</small>', !C.equip.main, F(() => { C.equip.main = null; ST = computeStats(); try { hud(); } catch (e) {} })) : ''}${T.tab === 'sk' ? skills() : list()}</div>`;
    h += `<div class="grid" style="margin-top:6px">${btn('장비 모두 벗기', false, F(() => { for (const s of SLOTS) C.equip[s.id] = null; ST = computeStats(); }))}</div></div>`;
    box.innerHTML = h;
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = acts[b.dataset.f]; if (f) { f(); render(); } if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });   // 키가 버튼에 붙잡히지 않게
  render();
  setTimeout(() => { try { toast('훈련장<small>왼쪽 판에서 장비와 스킬을 골라 허수아비를 쳐 보세요. 저장되지 않아요.</small>', 4); } catch (e) {} }, 1500);
})();
