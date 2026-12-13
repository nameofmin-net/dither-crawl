'use strict';
/* ---------- 악몽 보상 상자 (12/13) ----------
   사용자: "악몽은 상자를 드롭해. 상자는 친구와 방장 둘다 가방에 1개씩 들어감. 중간보스는 작은상자. 최종보스는 큰상자.
   중간 보스는 상자만 드롭됨. 상자들은 인벤토리에서 상자가 두근두근 열리는 연출과 함께 열림. 보상은 랜덤 8개(고유포함)"
   고유는 상자마다 눅타르의 예전 처치당 확률(nightmare.js UQ_P 1.5%)의 1/4 = 0.375% (사용자 고름: 작은 상자·큰 상자 둘 다).
   · 상자는 가방 2×2칸 물건(BASES nmbox_s·nmbox_b, 아이템 it.box 's'|'b'). 중간보스 셋(nmkeep.js NK.down)은 작은 상자만, 눅타르(nightmare.js down)는
     큰 상자 + 골드·균열 조각·주문서. 쓰러뜨림은 두 화면 모두에서 돌아서(협동) 저마다 제 가방에 하나씩, 이번 주 도전이 있을 때만(RUN.paid).
     가방이 꽉 차면 C.nmBoxQ에 맡아 두었다가 자리가 나면 넣어요.
   · 가방에서 누르면(game.js equipFromBag → open) 그때 보상 8개를 굴려(it.got, 자리가 모자라 못 열면 다음에도 같은 것) 가방에 넣고 연출만 보여 줘요.
     작은 상자: 레전더리 25%·에픽 50%·유니크 25%(에픽·레전더리 방어구는 보통 드롭처럼 1/4이 세트), 큰 상자: 세트 둘 + 레전더리 60%·에픽 40% 여섯.
   · 연출(#nmbox, 장면 1픽셀 = 화면 K픽셀 판에 손으로 찍는 상자): 위에서 떨어져 쿵 → 심장 박동처럼 두근(쿵-쿵, 점점 빨라짐)마다 상자가 부풀고
     바닥에 박동 고리, 자물쇠 눈이 조금씩 뜨이고 틈새 빛이 유니크(보라) → 에픽(분홍) → 레전더리(주황) → 세트(초록) → 고유(빨강)로 든 것 중 가장 좋은 데까지 한 칸씩 →
     빨려 듦(pixelfx implosion)·덜컹 → 뚜껑이 튀어 열리며 빛살·pixelfx(등급별)·금화 → 보상 카드 8장이 상자에서 하나씩 날아나옴(좋은 것이 마지막).
     누르기·Enter·Space: 건너뛰기, 다 나오면 확인·Esc로 닫기. 카드에 올리면(폰은 누르면) 설명.
   game.js 갈고리: itemSize(2×2)·itemMarks·wantSlot·tipCard(tip)·equipFromBag(open)·salvClick·팔기·대장간·tossItem(막기), CMP_WHERE·FOOT 'nmbox' */
(() => {
  if (typeof BASES === 'undefined' || window.GALLERY) return;
  const NB = window.NmBox = { on: false };
  const cl01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const P = (r, g, b, a = 255) => ((a << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
  const HX = s => P(parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16));
  const R_ = c => c & 255, G_ = c => (c >>> 8) & 255, B_ = c => (c >>> 16) & 255;
  const cap = v => v < 0 ? 0 : v > 255 ? 255 : v;
  const mix = (a, b, t) => P(cap(R_(a) + (R_(b) - R_(a)) * t), cap(G_(a) + (G_(b) - G_(a)) * t), cap(B_(a) + (B_(b) - B_(a)) * t));
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const BY4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const bay = (x, y) => BY4[((y & 3) << 2) | (x & 3)];
  const ramp = (pl, f, x, y) => { const n = pl.length - 1, v = f * n; if (v <= 0) return pl[0]; if (v >= n) return pl[n]; const i = v | 0; return pl[v - i > bay(x, y) ? i + 1 : i]; };
  const pal = a => a.map(HX);

  /* ---------- 색 ---------- */
  const WOOD = pal(['#120910', '#22111a', '#371c26', '#512c36', '#6c4048', '#8a5a58']);   // 검붉은 악몽 나무
  const WOODI = pal(['#0a0508', '#150a10', '#211018', '#301822', '#40222c']);              // 뚜껑 안쪽
  const IRON = pal(['#0b0a10', '#1c1a24', '#302e3a', '#4c4a56', '#77758a', '#b8b6c6']);
  const GOLD = pal(['#3a2008', '#74440f', '#b07420', '#e0a844', '#ffdc8a', '#fff6d6']);
  const HORN = pal(['#160e0c', '#33261f', '#5e4a3c', '#8e7864', '#c6b29a', '#f0e6d4']);
  const FLESH = pal(['#2a0410', '#5e0a22', '#a0183c', '#e83a64', '#ff8aa8', '#ffd8e4']);
  const OUT = HX('#060308'), WHITE = HX('#ffffff'), SCL = HX('#ecd6da'), PUPIL = HX('#0a0206'), LASH = HX('#150409'), GEM = pal(['#3a0410', '#8a0e26', '#e02848', '#ff90a8']);
  // 등급 빛: 유니크 → 에픽 → 레전더리 → 세트 → 고유 (순위 0~4)
  const TR = [
    { name: '유니크', css: RARITY[2].css, pal: pal(['#1e0a3a', '#45208a', '#7a3ccc', '#b884ee', '#f0e0ff']), lit: [150, 80, 230], fx: ['#1e0a3a', '#3d1a70', '#6a34b4', '#9a62e0', '#c9a0ff', '#efe0ff', '#ffffff'] },
    { name: '에픽', css: RARITY[3].css, pal: pal(['#3a0a24', '#801c56', '#d0408a', '#f286bb', '#ffe0ef']), lit: [235, 90, 160], fx: ['#3a0a24', '#741a4a', '#b8307a', '#e8609e', '#ff9cc8', '#ffe0ef', '#ffffff'] },
    { name: '레전더리', css: RARITY[4].css, pal: pal(['#4a2406', '#9a5410', '#e08a20', '#ffc050', '#fff4c0']), lit: [255, 160, 50], fx: ['#3a2008', '#8a4a10', '#d07a18', '#ffa040', '#ffd070', '#fff3c0', '#ffffff'] },
    { name: '세트', css: SET_CSS, pal: pal(['#06301a', '#0e6a2c', '#22b444', '#5cff6a', '#e0ffe4']), lit: [70, 240, 90], fx: ['#06301a', '#0e5a26', '#1a9a3a', '#3cd856', '#7cff8a', '#d8ffdc', '#ffffff'] },
    { name: '고유', css: RARITY[5].css, pal: pal(['#3a0608', '#801416', '#d6342c', '#ff6a5a', '#ffe0d8']), lit: [255, 60, 50], fx: ['#2a0406', '#701012', '#b8221e', '#e8504a', '#ff8a70', '#ffe0d8', '#ffffff'] },
  ];
  const rankOf = it => it.rarity >= 5 ? 4 : isSet(it) ? 3 : it.rarity >= 4 ? 2 : it.rarity >= 3 ? 1 : 0;
  const BG0 = HX('#030106');

  /* ---------- 아이템 ---------- */
  const DESC = { s: '중간보스의 봉인 조각이 엉겨 붙은 상자. 안에서 무언가 두근거려요.', b: '눅타르의 꿈이 굳어 생긴 상자. 뚜껑의 눈이 당신을 따라 움직여요.' };
  BASES.nmbox_s = { name: '악몽의 작은 상자', type: '보물 상자', box: 's', req: 0, region: 99, desc: DESC.s };   // region 99: 어느 드롭 목록(dropBases)에도 안 들어감
  BASES.nmbox_b = { name: '악몽의 큰 상자', type: '보물 상자', box: 'b', req: 0, region: 99, desc: DESC.b };
  const UQ_K = .25;   // 상자마다 고유: 눅타르 처치당 확률(UQ_P)의 1/4
  const uqP = () => ((window.Nightmare && Nightmare.UQ_P) || .015) * UQ_K;
  const mk = (kind, lvl) => ({ uid: typeof itemUid !== 'undefined' ? itemUid++ : Date.now(), base: kind === 'b' ? 'nmbox_b' : 'nmbox_s', box: kind, rarity: kind === 'b' ? 4 : 3, ilvl: Math.max(1, lvl | 0), opts: [], fresh: true });
  const pickW = W => { let s = 0; for (const w of W) s += w[1]; let r = Math.random() * s; for (const w of W) if ((r -= w[1]) < 0) return w[0]; return W[0][0]; };
  function roll(kind, lvl) {
    const all = dropBases(7), arm = all.filter(id => !isWeapon(BASES[id]) && Object.values(SETS).some(Q => Q.slots.includes(slotKind(BASES[id])))), out = [];   // 세트가 있는 부위만
    if (kind === 'b') for (let k = 0; k < 2; k++) out.push(maybeSet(makeItem(famPick(arm), 4, lvl), true));   // 큰 상자: 세트 둘은 꼭
    const W = kind === 'b' ? [[4, 60], [3, 40]] : [[4, 25], [3, 50], [2, 25]];
    while (out.length < 8) out.push(maybeSet(makeItem(famPick(all), pickW(W), lvl)));
    if ((NB.forceUq || Math.random() < uqP()) && window.Nightmare && Nightmare.uqPick) {   // 고유 하나 (8개 안에서 세트가 아닌 자리 하나를 바꿔요)
      const id = Nightmare.uqPick();
      if (BASES[id]) { const free = out.map((x, i) => isSet(x) ? -1 : i).filter(i => i >= 0), j = free.length ? free[Math.floor(Math.random() * free.length)] : 7; out[j] = makeItem(id, 5, lvl); }
    }
    return out;
  }
  // 보스가 쓰러지면(nmkeep.js NK.down·nightmare.js down): 내 가방에 하나. 꽉 찼으면 맡아 뒀다가(C.nmBoxQ) 자리가 나면
  NB.give = (kind, lvl) => {
    const it = mk(kind, lvl), at = bagPut(it);
    if (at < 0) (C.nmBoxQ = C.nmBoxQ || []).push({ box: kind, lvl: it.ilvl });
    saveDirty = true; if (typeof invOpen !== 'undefined' && invOpen) renderInv();
    setTimeout(() => sound(kind === 'b' ? 'drop5' : 'drop4', .8), 700);
    return at >= 0;
  };
  const deliver = () => {
    if (typeof C === 'undefined' || !C || !C.nmBoxQ || !C.nmBoxQ.length || window.titleOpen) return;
    const q = C.nmBoxQ[0], it = mk(q.box, q.lvl);
    if (bagPut(it) < 0) return;
    C.nmBoxQ.shift(); if (!C.nmBoxQ.length) delete C.nmBoxQ;
    saveDirty = true; setStatus(`맡아 둔 ${BASES[it.base].name}가 가방에 들어왔어요`, 2.4); sound('pick');
    if (typeof invOpen !== 'undefined' && invOpen) renderInv();
  };
  setInterval(deliver, 1000);
  NB.name = kind => BASES[kind === 'b' ? 'nmbox_b' : 'nmbox_s'].name;

  // 설명 카드 (game.js tipCard 맨 앞에서)
  NB.tip = (it, where) => {
    const b = BASES[it.base], rc = itemCss(it), big = it.box === 'b', pc = +(uqP() * 100).toFixed(3) + '%';
    const row = (k, v, c) => `<div class="r${c ? ' ' + c : ''}"><span>${k}</span><b>${v}</b></div>`;
    const rows = [row('보상', '무작위 8개'), big ? row('든 것', '세트 2개 이상 · 레전더리 · 에픽') : row('든 것', '레전더리 · 에픽 · 유니크'), row('고유 장비', `상자마다 ${pc}`)].join('');
    const touchy = typeof TOUCHY === 'function' && TOUCHY();
    const lk = it.lock ? '잠김 · L 풀기' : 'L 잠그기';
    const foot = where === 'bag' ? `<kbd>${touchy ? '한 번 더 누르기' : '클릭'}</kbd> 열기${touchy ? '' : ` · <kbd>L</kbd> ${lk.replace('L ', '')}`}`
      : where === 'stash' ? '<kbd>클릭</kbd> 가방으로 꺼내기' : where === 'stashbag' ? '<kbd>클릭</kbd> 창고에 맡기기' : '가방에서 열 수 있어요 · 팔거나 분해할 수 없어요';
    let act = '';
    if (touchy && (where === 'bag' || where === 'stash' || where === 'stashbag')) act = `<div class="tact"><button type="button" data-ta="go" class="go">${where === 'bag' ? '열기' : where === 'stash' ? '꺼내기' : '맡기기'}</button><button type="button" data-ta="lock" class="lk${it.lock ? ' on' : ''}">${it.lock ? '잠금 풀기' : '잠그기'}</button><button type="button" data-ta="x" class="x" aria-label="닫기">✕</button></div>`;
    return `<div class="th" style="--rc:${rc}"><i class="orn l"></i><span class="tn"><div class="name" style="color:${rc}">${b.name}</div><div class="sub">악몽의 둥지 · ${b.type}</div></span><i class="orn r"></i></div>` +
      `<div class="hero"><span class="ti" style="border-color:${rc}"><img src="${iconURL(it.base)}" alt=""></span><div class="bigv"><b>8</b><span>보상</span></div></div>` +
      rows + `<div class="lv"><span>아이템 레벨 <b>${it.ilvl}</b></span><span>${big ? '눅타르' : '악몽의 성 중간보스'}</span></div>` +
      TIP_SEP + `<div class="desc fl">“${b.desc}”</div>` + (act || `<div class="foot">${foot}</div>`);
  };

  /* ---------- 상자 그림: 상자 아래 가운데가 (cx, cy), 상자 단위 u(오른쪽)·v(위) ---------- */
  const SPEC = {
    s: { w: 40, bh: 19, lh: 13, big: 0, bw: 3, bo: 4, rim: 2, cap: 3, rp: 5.2 },
    b: { w: 52, bh: 24, lh: 16, big: 1, bw: 4, bo: 5, rim: 2.5, cap: 4, rp: 6.6 },
    is: { w: 25, bh: 12, lh: 9, big: 0, bw: 2, bo: 3, rim: 1.5, cap: 2, rp: 3.6 },
    ib: { w: 20, bh: 12, lh: 8, big: 1, bw: 2, bo: 2.5, rim: 1.5, cap: 2, rp: 3.4 },
  };
  const VEIN = [[-.38, 0, .9], [.24, 1.7, .7], [.5, 3.1, .8]];   // 큰 상자 앞면 핏줄: u 자리(너비 몫)·위상·길이 몫
  let LY = new Uint32Array(0);
  function chest(T, TW, TH, cx, cy, s, o) {
    const sp = o.sp, hw = sp.w / 2, bh = sp.bh, lh = sp.lh, big = sp.big, hwL = hw + (big ? 1 : .5);
    const metal = big ? GOLD : IRON, tier = TR[o.rank || 0].pal, eye = o.eye || 0, leak = o.leak || 0, A = o.lid || 0, pulse = o.pulse || 0;
    const dI = lh * .46;
    let v0, hL, inner;
    if (A <= 0) { v0 = bh + (o.lift || 0); hL = lh; inner = false; }   // lift: 닫힌 뚜껑이 들썩(두근)
    else if (A < .5) { const k = A / .5; v0 = bh + dI * k; hL = lh * (1 - .62 * k); inner = false; }
    else { const k = (A - .5) / .5; v0 = bh + dI; hL = lh * (.38 + .92 * k); inner = true; }
    const gap = v0 - bh, vTop = v0 + hL, rr = Math.min(hL, lh) * .72;
    const topOf = au => { const ax = au - (hwL - rr); return ax > 0 ? hL - rr + Math.sqrt(Math.max(0, rr * rr - ax * ax)) : hL; };
    // 뿔(큰 상자): 뚜껑 위 모서리에서 바깥·위로 휘어요
    const HN = [];
    if (big) for (const sg of [-1, 1]) for (let i = 0; i <= 14; i++) {
      const t = i / 14, a0 = [sg * (hwL - lh * .42), vTop - lh * .2], a1 = [sg * (hwL + lh * .62), vTop + lh * .05], a2 = [sg * (hwL + lh * .3), vTop + lh * .95];
      const q = 1 - t; HN.push([q * q * a0[0] + 2 * q * t * a1[0] + t * t * a2[0], q * q * a0[1] + 2 * q * t * a1[1] + t * t * a2[1], (lh * .2) * (1 - t) + .55, t, sg]);
    }
    const ext = (hwL + (big ? lh * .75 : 0) + 2) * s;
    const x0 = Math.max(0, Math.floor(cx - ext)), x1 = Math.min(TW - 1, Math.ceil(cx + ext));
    const y0 = Math.max(0, Math.floor(cy - (vTop + (big ? lh : 0) + 2) * s)), y1 = Math.min(TH - 1, Math.ceil(cy + 1));
    const lw = x1 - x0 + 3, lhh = y1 - y0 + 3; if (x1 < x0 || y1 < y0) return;
    if (LY.length < lw * lhh) LY = new Uint32Array(lw * lhh * 2);
    LY.fill(0, 0, lw * lhh);
    const uc = hw - sp.bo - sp.bw / 2, rp = sp.rp, pvc = bh - .5;
    const metalC = (f, x, y) => ramp(metal, cl01(f), x, y);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = (x + .5 - cx) / s, v = (cy - (y + .5)) / s, au = Math.abs(u);
      let c = 0;
      const pu = u, pv = v - pvc, pd = pu * pu + pv * pv;
      if (pd < rp * rp) {   // 자물쇠: 눈
        const ex = rp * .8, eyH = rp * .55 * eye, d = Math.sqrt(pd);
        if (eye > .12 && Math.abs(pu) < ex && Math.abs(pv) < eyH * (1 - (pu / ex) * (pu / ex))) {
          const ri = rp * .4, di = Math.sqrt(pu * pu + pv * pv);
          if (Math.abs(pu) < .62 && Math.abs(pv) < ri * .92 && eye > .4) c = PUPIL;
          else if (di < ri) c = ramp(tier, cl01(.5 + .5 * (1 - di / ri) + pulse * .2), x, y);
          else c = mix(SCL, tier[3], .25 + leak * .3);
        } else if (eye <= .12 && Math.abs(pv) < .6 && Math.abs(pu) < ex) c = LASH;
        else if (eye <= .12 && pv < -.6 && pv > -1.8 && (Math.abs(pu) < .45 || Math.abs(Math.abs(pu) - ex * .5) < .45)) c = LASH;
        else if (d > rp - 1.1) c = metalC((pu < 0 && pv > 0 ? 4 : pv < 0 ? 1.2 : 2.6) / 5, x, y);
        else c = metalC((2.2 + (pv > 0 ? .6 : 0) - (pu > 0 ? .5 : 0)) / 5, x, y);
      } else if (v >= 0 && v < bh && au <= hw) {   // 몸통 앞면
        const band = au >= hw - sp.bo - sp.bw && au < hw - sp.bo, rimB = v < sp.rim, rimT = v >= bh - sp.rim;
        const corner = au >= hw - sp.cap && (v < sp.cap + 1 || v >= bh - sp.cap - 1);
        if (band || rimB || rimT || corner) {
          let f = 3;
          if (rimT && v >= bh - .9) f = 4; else if (rimB && v >= sp.rim - .9 && !band && !corner) f = 3.8; else if (rimB && v < .9) f = 1.2;
          if (band && !rimB && !rimT) { const e = u < 0 ? u + (hw - sp.bo - sp.bw) : u - (hw - sp.bo); f = u < 0 ? (e < -sp.bw + 1 ? 4 : 2.6) : (e > -1 ? 1.6 : 3); }
          if (au > hw - 1) f -= 1.2;
          if (band && Math.abs(au - uc) < .7 && ((v - 3 + 100) % 4.6) < 1 && !rimB && !rimT) f = 5;
          if ((rimB || rimT) && !band && !corner && (((u + 100) % 6.5) < 1) && Math.abs(v - (rimB ? sp.rim / 2 : bh - sp.rim / 2)) < .8) f = 5;
          c = metalC(f / 5, x, y);
        } else {
          const pl = bh / 3, pp = (v % pl);
          let f = 2;
          if (pp < .9) f = .4; else if (pp > pl - 1) f = 2.8;
          const g = hash(Math.floor(u * .6 + 80), Math.floor(v));
          if (g > .86) f -= .8; else if (g < .08) f += .7;
          if (u > hw - 1.6) f -= 1; if (u < -hw + 1.2) f += .6;
          if (A <= 0 && v > bh - sp.rim - 1.6) f -= .7;   // 뚜껑 그늘
          c = ramp(WOOD, cl01(f / 5), x, y);
          if (big) for (const [vx, ph, ln] of VEIN) {   // 핏줄: 틈에서 아래로, 두근마다 밝아짐
            const ux = vx * hw + Math.sin(v * .55 + ph) * 1.3;
            if (v > bh * (1 - ln) && Math.abs(u - ux) < .6) { c = ramp(FLESH, cl01(.3 + pulse * .45 + leak * .25 - (bh - v) / bh * .15), x, y); break; }
          }
        }
      } else if (gap > 0 && v >= bh && v < bh + gap && au <= hw - .4) {   // 열린 상자 속: 보물 빛
        const dv = v - bh, w = 1 - (au / hw) * (au / hw), pile = gap * (.42 + .5 * w);
        if (dv > pile) c = mix(WOODI[2], tier[1], .35 + .3 * w);
        else {
          const f = cl01(.45 + .55 * w * (1 - dv / gap * .5) + pulse * .15);
          c = ramp(tier, f, x, y);
          if (f > .9 && bay(x, y) < .5) c = WHITE;
          if (hash(Math.floor(u + 60), Math.floor(dv * 2 + 9)) > .9) c = GOLD[4];
        }
      } else if (au <= hwL && v >= v0 && v < v0 + topOf(au)) {   // 뚜껑
        const dv = v - v0, tt = dv / topOf(au), band = au >= hw - sp.bo - sp.bw && au < hw - sp.bo;
        if (!inner) {
          const rim = dv < sp.rim;
          if (band || rim || (big && tt > .86)) {
            let f = rim ? (dv < .9 ? 1.4 : 3.6) : tt > .86 ? (big ? 4.2 : 3) : 2 + tt * 2;
            if (u < -hw * .3) f += .4; if (au > hwL - 1) f -= 1;
            if (band && !rim && Math.abs(au - uc) < .7 && ((dv - 2.5 + 100) % 4.6) < 1) f = 5;
            c = metalC(f / 5, x, y);
          } else {
            let f = tt < .2 ? 2 : tt < .48 ? 3 : tt < .74 ? 4 : tt < .9 ? 3 : 2;
            if (u < -hw * .4) f += .5; if (u > hw - 1.5) f -= 1;
            const g = hash(Math.floor(u * .6 + 30), Math.floor(dv * .8 + 40)); if (g > .88) f -= .8;
            c = ramp(WOOD, cl01(f / 5), x, y);
            if (big && Math.abs(u) + Math.abs(dv - hL * .58) < 2.7) c = Math.abs(u) + Math.abs(dv - hL * .58) < 1.2 ? GEM[3] : u < 0 ? GEM[2] : GEM[1];   // 붉은 보석
          }
        } else {   // 뚜껑 안쪽: 아래에서 보물 빛을 받아요
          const lit = cl01(1 - tt) * (.6 + pulse * .2), pl = lh / 3, pp = dv % pl;
          if (band) c = mix(ramp(metal, cl01(.3 + (1 - tt) * .35), x, y), tier[3], lit * .45);
          else c = mix(ramp(WOOD, cl01((pp < .9 ? .1 : .3) + (1 - tt) * .3 + (u < -hw * .4 ? .08 : 0)), x, y), tier[2], lit * .5);
          if (dv < 1.2) c = mix(WOOD[1], tier[3], lit);
        }
      } else if (big) {   // 뿔
        for (const [hx, hy, hr, t, sg] of HN) {
          const dx = u - hx, dy = v - hy; if (dx * dx + dy * dy > hr * hr) continue;
          let f = 1.6 + t * 2.6 + (dx * sg < 0 ? .8 : -.4);
          if (((t * 6) % 1) < .16) f -= 1;
          c = ramp(HORN, cl01(f / 5), x, y); break;
        }
      }
      if (c) LY[(y - y0 + 1) * lw + (x - x0 + 1)] = c;
    }
    // 테두리 + 옮기기
    for (let ly = 0; ly < lhh; ly++) for (let lx = 0; lx < lw; lx++) {
      const i = ly * lw + lx; let c = LY[i];
      if (!c) { if ((lx > 0 && LY[i - 1] && LY[i - 1] !== OUT) || (lx < lw - 1 && LY[i + 1] && LY[i + 1] !== OUT) || (ly > 0 && LY[i - lw] && LY[i - lw] !== OUT) || (ly < lhh - 1 && LY[i + lw] && LY[i + lw] !== OUT)) c = OUT; else continue; }
      const tx = x0 - 1 + lx, ty = y0 - 1 + ly; if (tx < 0 || ty < 0 || tx >= TW || ty >= TH) continue;
      T[ty * TW + tx] = c;
    }
  }

  /* ---------- 가방 그림 (32×32) ---------- */
  for (const [base, sp, rank] of [['nmbox_s', SPEC.is, 1], ['nmbox_b', SPEC.ib, 2]]) {
    try {
      const N = 32, buf = new Uint32Array(N * N);
      chest(buf, N, N, 16, 29, 1, { sp, rank, eye: .7, leak: .6, lid: 0, pulse: .3 });
      // 틈새 빛 두어 점
      const cv = document.createElement('canvas'); cv.width = cv.height = N;
      const g = cv.getContext('2d'), im = g.createImageData(N, N); new Uint32Array(im.data.buffer).set(buf); g.putImageData(im, 0, 0);
      iconCache.set(base, cv.toDataURL());
    } catch (e) { console.warn('nmbox icon', e); }
  }

  /* ---------- 소리 ---------- */
  Object.assign(SOUNDS2, {
    nb_beat: [[72, 40, .16, .16, 'sine'], [150, 60, .06, .05, 'triangle'], [64, 36, .15, .11, 'sine', .17]],   // 쿵-쿵
    nb_land: [[120, 50, .25, .12, 'sine'], [800, 200, .12, .03, 'noise']],
    nb_rattle: [[300, 220, .08, .03, 'square'], [260, 200, .08, .025, 'square', .09]],
  });
  Object.assign(SFX, {
    nb_beat: { L: [[['el_thud'], .55, 0, .62], [['el_thud'], .4, .17, .7]], syn: .9, rate: [1, 1], lp: 700 },
    nb_land: { L: [[['land_heavy'], .5], [['wood_creak'], .2, .12]], syn: .5 },
    nb_rattle: { L: [[['latch'], .3], [['chain_rattle'], .18, .05]], syn: .4 },
    nb_open: { L: [[['wood_creak'], .35, 0, 1.3], [['latch'], .4]], syn: 0 },
    nb_uq: { L: [[['holy_bell'], .5], [['shimmer'], .3, .2]], syn: 0, duck: 2 },
  });
  for (const s of ['nb_beat', 'nb_land', 'nb_rattle', 'nb_open', 'nb_uq']) for (const l of SFX[s].L) for (const n of l[0]) if (typeof SAMPLE_NAMES !== 'undefined' && !SAMPLE_NAMES.includes(n)) SAMPLE_NAMES.push(n);
  const snd = (k, v) => { if (!S || !S.mute) sound(k, v); };

  /* ---------- 판 ---------- */
  let root, cv, g2, img, B, W = 0, H = 0, K = 1, CX = 0, CY = 0, DV = null, S = null, raf = 0, last = 0;
  const FX = [], PT = [];
  function css() {
    if (document.getElementById('nmboxcss')) return;
    const st = document.createElement('style'); st.id = 'nmboxcss';
    st.textContent = `
#nmbox { position: fixed; inset: 0; z-index: 66; display: none; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: manipulation; cursor: pointer; }
#nmbox.on { display: block; }
#nmbox canvas { position: absolute; left: 0; top: 0; image-rendering: pixelated; }
#nmbox .nbt { position: absolute; left: 0; right: 0; top: 6%; text-align: center; pointer-events: none; text-shadow: 0 2px 0 #000, 0 0 12px #000; }
#nmbox .nbt b { display: block; color: var(--rc, #f286bb); font-size: 24px; font-family: Galmuri11, sans-serif; font-weight: bold; letter-spacing: 1px; transition: color .25s; }
#nmbox .nbt span { display: block; margin-top: 6px; color: #c8aebd; font-size: 12px; font-family: Galmuri11, sans-serif; }
#nmbox .nbg { position: absolute; left: 50%; top: 61%; transform: translateX(-50%); display: grid; grid-template-columns: repeat(4, 200px); gap: 8px; }
#nmbox .nbc { --rc: #fff; position: relative; display: flex; align-items: center; gap: 8px; height: 56px; padding: 4px 8px 4px 4px; box-sizing: border-box; border: 2px solid var(--rc); background: color-mix(in srgb, var(--rc) 12%, #110911); box-shadow: 0 0 0 1px #000, 0 3px 0 #000; animation: nbfly .55s cubic-bezier(.2, .9, .3, 1.2) both; cursor: default; }
#nmbox .nbc img { width: 44px; height: 44px; flex: none; image-rendering: pixelated; background: #0b0610; border: 1px solid color-mix(in srgb, var(--rc) 55%, #000); }
#nmbox .nbc .tx { min-width: 0; }
#nmbox .nbc .nm { color: var(--rc); line-height: 1.25; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-size: 12px; font-family: Galmuri11, sans-serif; }
#nmbox .nbc .sb { margin-top: 2px; color: #a28ea2; white-space: nowrap; font-size: 10px; font-family: Galmuri9, sans-serif; }
#nmbox .nbc.k3, #nmbox .nbc.k4 { animation: nbfly .55s cubic-bezier(.2, .9, .3, 1.2) both, nbglow 1.4s ease-in-out .55s infinite; }
#nmbox .nbc .nw { position: absolute; right: -2px; top: -9px; padding: 1px 4px; color: #120a10; background: var(--rc); font-size: 10px; font-family: Galmuri9, sans-serif; }
@keyframes nbfly { from { transform: translate(var(--dx, 0), var(--dy, 0)) scale(.15); opacity: 0; } 35% { opacity: 1; } to { transform: none; opacity: 1; } }
@keyframes nbglow { 0%, 100% { box-shadow: 0 0 0 1px #000, 0 3px 0 #000, 0 0 6px color-mix(in srgb, var(--rc) 50%, transparent); } 50% { box-shadow: 0 0 0 1px #000, 0 3px 0 #000, 0 0 18px var(--rc); } }
#nmbox .nbf { position: absolute; left: 0; right: 0; bottom: 5%; text-align: center; pointer-events: none; }
#nmbox .nbok { pointer-events: auto; visibility: hidden; padding: 8px 30px; color: #f4e6d0; background: linear-gradient(#4a2030, #2a1018); border: 2px solid #b0506a; box-shadow: 0 0 0 1px #000, 0 3px 0 #000; cursor: pointer; font-size: 15px; font-family: Galmuri14, sans-serif; }
#nmbox .nbok:hover { background: linear-gradient(#5e2a3c, #34141e); }
#nmbox.done .nbok { visibility: visible; }
#nmbox .nbh { display: block; margin-top: 8px; color: #8a7488; font-size: 12px; font-family: Galmuri11, sans-serif; }
html.nmbox #tip, html.nmbox #tipc, html.nmbox #tipc2 { z-index: 68 !important; }
html.touch #nmbox .nbt { top: 3%; }
html.touch #nmbox .nbg { top: 55%; grid-template-columns: repeat(4, 156px); gap: 5px; }
html.touch #nmbox .nbc { height: 44px; gap: 6px; }
html.touch #nmbox .nbc img { width: 34px; height: 34px; }
html.touch #nmbox .nbc .nm { -webkit-line-clamp: 1; }
#nmbox .nbc .sb { overflow: hidden; text-overflow: ellipsis; }
html.touch #nmbox .nbf { bottom: 3%; }
`;
    document.head.appendChild(st);
  }
  function build() {
    if (root) return;
    css();
    root = document.createElement('div'); root.id = 'nmbox';
    root.innerHTML = '<canvas></canvas><div class="nbt"><b></b><span></span></div><div class="nbg"></div><div class="nbf"><button type="button" class="nbok">확인</button><span class="nbh"></span></div>';
    document.body.appendChild(root);
    cv = root.querySelector('canvas'); g2 = cv.getContext('2d');
    root.addEventListener('pointerdown', ev => {
      if (!S) return;
      if (ev.target.closest('.nbc')) return;
      if (ev.target.closest('.nbok')) { ev.preventDefault(); close(); return; }
      if (typeof hideTip === 'function') hideTip();
      if (S.phase !== 'done') skip(); else if (!TOUCHY()) close();
    });
    addEventListener('resize', () => { if (S) layout(); });
  }
  function layout() {
    const dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight;
    const kd = Math.max(1, Math.round(Math.min(vh * dpr / 230, vw * dpr / 410)));
    K = kd / dpr; W = Math.ceil(vw / K); H = Math.ceil(vh / K);
    cv.width = W; cv.height = H; cv.style.width = (W * K) + 'px'; cv.style.height = (H * K) + 'px';
    img = g2.createImageData(W, H); B = new Uint32Array(img.data.buffer);
    CX = Math.round(W / 2); CY = Math.round(H * (TOUCHY() ? .47 : .5));
    DV = new Float32Array(W * H);
    const sp = S ? S.sp : SPEC.s, cy = CY - sp.bh * .8, R = Math.max(W, H) * .62;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - CX) * .8, dy = y - cy; DV[y * W + x] = Math.sqrt(dx * dx + dy * dy); }
    DV.R = R;
    if (S) placeCards();
  }
  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) B[y * W + x] = c; };
  const add = (i, lr, lg, lb) => { const d = B[i]; B[i] = P(cap(R_(d) + lr), cap(G_(d) + lg), cap(B_(d) + lb)); };

  /* ---------- pixelfx를 판에 (gacha.js와 같은 방식) ---------- */
  const NOA = { x: 0, y: 0, mask: { w: 1, h: 1, data: [0] } };
  function fx(name, x, y, o = {}) {
    if (S && S.mute && !o.force) return null;
    const L = window.PFXLIB && PFXLIB.fx[name] ? PFXLIB : window.PFXUI && PFXUI.fx[name] ? PFXUI : null; if (!L) return null;
    const mod = L.fx[name], [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin || [w / 2, h / 2];
    let inst;
    try { inst = L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, light: o.light ?? .85, ...(name === 'halo' ? {} : { actor: NOA }), ...(o.palette ? { palette: o.palette } : {}), ...(o.opts || {}) }); } catch (e) { console.warn('nmbox fx', name, e); return null; }
    const e = { name, L, inst, f: L.createFrame(w, h, 0, 0), w, h, ox, oy, x, y, t: 0, life: o.life ?? null, hard: (o.life ?? mod.meta.duration ?? 3) + 1.5, delay: o.delay || 0, front: !!o.front, drawn: -1, k: o.k || 1 };
    FX.push(e); return e;
  }
  function fxTick(dt) {
    for (const e of FX) { if (e.delay > 0) { e.delay -= dt; continue; } e.t += dt; e.inst.update(dt); if (e.life != null && e.t >= e.life && !e.stopped) { e.inst.stop(); e.stopped = true; } }
    for (let i = FX.length - 1; i >= 0; i--) if (FX[i].inst.done() || FX[i].t > FX[i].hard) FX.splice(i, 1);
  }
  function fxDraw(front) {
    for (const e of FX) {
      if (e.delay > 0 || e.front !== front) continue;
      if (e.drawn < 0 || e.t - e.drawn >= 1 / 30 || e.t < e.drawn) { e.L.clearFrame(e.f); try { e.inst.draw(e.f); } catch (err) { if (!e.bad) console.warn('nmbox fx', e.name, err); e.bad = 1; e.t = e.hard + 1; continue; } e.drawn = e.t; }
      const Cc = e.f.color, Lt = e.f.light, w = e.w, k = e.k, inv = 1 / k, x0 = Math.round(e.x - e.ox * k), y0 = Math.round(e.y - e.oy * k);
      const xa = Math.max(0, x0), xb = Math.min(W - 1, x0 + Math.ceil(w * k) - 1), ya = Math.max(0, y0), yb = Math.min(H - 1, y0 + Math.ceil(e.h * k) - 1);
      for (let y = ya; y <= yb; y++) {
        const row = Math.min(e.h - 1, ((y - y0) * inv) | 0) * w, pr = y * W;
        for (let x = xa; x <= xb; x++) {
          const n = row + Math.min(w - 1, ((x - x0) * inv) | 0), c = Cc[n], l = Lt[n] & 0xfcfcfc; if (!c && !l) continue;
          const pi = pr + x; let d = B[pi]; const ca = c >>> 24;
          if (ca === 255) d = c; else if (ca) { const a = ca / 255, b1 = 1 - a; d = P((c & 255) * a + (d & 255) * b1, ((c >>> 8) & 255) * a + ((d >>> 8) & 255) * b1, ((c >>> 16) & 255) * a + ((d >>> 16) & 255) * b1); }
          if (l) d = P(cap((d & 255) + (l & 255)), cap(((d >>> 8) & 255) + ((l >>> 8) & 255)), cap(((d >>> 16) & 255) + ((l >>> 16) & 255)));
          B[pi] = d | 0xff000000;
        }
      }
    }
  }
  /* ---------- 알갱이: 불티·금화·먼지 ---------- */
  function burst(n, x, y, rank, sp = 70, kind = 'spark') {
    if (S && S.mute) return;
    const pl = TR[rank].pal;
    for (let i = 0; i < n; i++) {
      const a = kind === 'dust' ? (Math.random() < .5 ? Math.PI : 0) + (Math.random() - .5) * .6 : -Math.PI / 2 + (Math.random() - .5) * 2.6, v = sp * (.35 + Math.random() * .8);
      PT.push({ x: x + (Math.random() - .5) * 8, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: kind === 'dust' ? .5 + Math.random() * .4 : .7 + Math.random() * .8, c: kind === 'dust' ? WOOD[3] : pl[3 + (Math.random() < .4 ? 1 : 0)], k: kind, g: kind === 'coin' ? 150 : kind === 'dust' ? -10 : 40 });
    }
  }
  function ptDraw(dt) {
    for (const p of PT) { p.t += dt; p.vx *= Math.pow(kindDrag(p.k), dt); p.vy = p.vy * Math.pow(.4, dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = PT.length - 1; i >= 0; i--) if (PT[i].t > PT[i].life || PT[i].y > H + 4) PT.splice(i, 1);
    for (const p of PT) {
      const k = 1 - p.t / p.life;
      if (p.k === 'coin') { const s = Math.abs(Math.sin(p.t * 9 + p.life * 10)); put(p.x, p.y, GOLD[3]); if (s > .4) put(p.x + 1, p.y, GOLD[2]); put(p.x, p.y + 1, GOLD[1]); if (s > .85) put(p.x, p.y - 1, GOLD[5]); }
      else if (p.k === 'dust') { if (k > .3 || bay(p.x | 0, p.y | 0) < k * 2) put(p.x, p.y, p.c); }
      else { put(p.x, p.y, k > .6 ? WHITE : p.c); if (k > .5) { put(p.x + 1, p.y, p.c); put(p.x, p.y + 1, p.c); } }
    }
  }
  const kindDrag = k => k === 'coin' ? .5 : k === 'dust' ? .05 : .25;

  /* ---------- 차례 ---------- */
  function start(it, items) {
    build();
    const kind = it.box, sp = SPEC[kind], ranks = items.map(rankOf), best = Math.max(...ranks), st = kind === 'b' ? 1 : 0, lo = Math.min(st, best);
    const climb = best - lo, nb = Math.min(7, 4 + climb), ev = [];
    S = { it, kind, sp, items: items.slice().sort((a, b) => rankOf(a) - rankOf(b) || a.rarity - b.rarity), best, rank: lo, t: 0, phase: 'in', ev, beats: [], eye: 0, leak: .08, lid: 0, lidV: 0, shk: 0, flash: 0, drop: 1, open: 0, rays: 0, cards: 0, mute: false, chg: 0 };
    let t = .9, iv = .95, tL = t;
    for (let k = 0; k < nb; k++) {
      const rk = lo + Math.max(0, k - (nb - 1 - climb)), kk = k;
      tL = t; ev.push([t, () => beat(kk, nb, rk)]);
      t += iv; iv = Math.max(.42, iv - .1);
    }
    const tC = tL + .55, tO = tC + .8;
    ev.push([tC, () => { S.phase = 'charge'; S.chg = 1; snd('ga_suck', .9); snd('nb_rattle'); fx('implosion', CX, CY - sp.bh * .7, { palette: TR[S.rank].fx, k: kind === 'b' ? .75 : .6, front: true }); }]);
    ev.push([tO, () => openNow()]);
    S.tO = tO; S.tC = tC;
    ev.push([.42, () => { S.shk = 2.2; snd('nb_land', .9); burst(14, CX, CY, 0, 50, 'dust'); }]);
    ev.sort((a, b) => a[0] - b[0]);
    root.classList.add('on'); root.classList.remove('done');
    document.documentElement.classList.add('nmbox');
    root.querySelector('.nbg').innerHTML = '';
    const tb = root.querySelector('.nbt'); tb.style.setProperty('--rc', TR[lo].css);
    tb.querySelector('b').textContent = BASES[it.base].name; tb.querySelector('span').textContent = '두근…';
    root.querySelector('.nbh').textContent = TOUCHY() ? '누르면 건너뛰어요' : '클릭·Space: 건너뛰기';
    FX.length = 0; PT.length = 0;
    layout();
    NB.on = true; last = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function beat(k, n, rk) {
    S.beats.push(S.t); S.phase = 'beat';
    const up = rk > S.rank; S.rank = rk;
    S.eye = Math.min(1, (k + 1) / n * 1.05); S.leak = .15 + .85 * (k + 1) / n;
    S.shk = Math.max(S.shk, .6 + k / n * 1.6);
    snd('nb_beat', .65 + .5 * k / n);
    const tb = root.querySelector('.nbt'); tb.style.setProperty('--rc', TR[rk].css);
    tb.querySelector('span').textContent = ['두근…', '두근… 두근…', '두근, 두근…', '두근두근…!'][Math.min(3, Math.floor(k / n * 4))];
    if (up) { snd('ga_step' + Math.min(4, 1 + rk), .8); fx('spell-charge', CX, CY - S.sp.bh + 1, { palette: TR[rk].fx, k: .5, front: true, life: .5 }); burst(10, CX, CY - S.sp.bh, rk, 60); }
    else burst(4, CX, CY - S.sp.bh, rk, 40);
  }
  function openNow() {
    S.phase = 'open'; S.open = S.t; S.chg = 0; S.lidV = 9; S.flash = 1; S.shk = 3.4;
    const r = S.best, sp = S.sp, oy = CY - sp.bh - 3;
    S.rank = r;
    const tb = root.querySelector('.nbt'); tb.style.setProperty('--rc', TR[r].css);
    tb.querySelector('span').textContent = `보상 ${S.items.length}개를 가방에 넣었어요`;
    const was = S.mute; S.mute = false;
    sound('nb_open', .9);
    sound(r >= 2 ? 'ga_r4' : r === 1 ? 'ga_r3' : 'ga_r2');
    if (r >= 3) sound(r === 4 ? 'nb_uq' : 'drop5', .8);
    fx('mana-burst', CX, oy, { palette: TR[r].fx, k: S.kind === 'b' ? .9 : .7, force: true });
    if (r >= 2) { fx('holy-pillar', CX, CY - 2, { palette: TR[r].fx, k: .9, force: true }); fx('star-fall', CX, oy - 30, { palette: TR[r].fx, k: .8, force: true, delay: .25 }); }
    if (r >= 3) fx('halo', CX, oy - 10, { palette: TR[r].fx, k: .9, force: true, delay: .15 });
    if (r === 4) { fx('feather-burst', CX, oy - 4, { palette: TR[4].fx, k: .9, force: true, delay: .1 }); fx('blessing', CX, oy, { palette: TR[4].fx, k: 1, force: true, delay: .35 }); }
    burst(r >= 2 ? 34 : 20, CX, oy, r, 110, 'coin'); burst(30, CX, oy, r, 120);
    S.mute = was;
    const n = S.items.length;
    for (let i = 0; i < n; i++) S.ev.push([S.t + .55 + i * (S.mute ? 0 : .14), () => card(i)]);
    S.ev.push([S.t + .55 + n * (S.mute ? 0 : .14) + .3, () => { S.phase = 'done'; root.classList.add('done'); root.querySelector('.nbh').textContent = TOUCHY() ? '카드를 누르면 설명 · 확인으로 닫기' : '카드에 올리면 설명 · Enter·Esc: 닫기'; }]);
    S.ev.sort((a, b) => a[0] - b[0]);
    S.mute = false;
  }
  function card(i) {
    const it = S.items[i], b = BASES[it.base], k = rankOf(it), g = root.querySelector('.nbg');
    const el = document.createElement('div'); el.className = 'nbc k' + k;
    el.style.setProperty('--rc', TR[k].css);
    const kindTxt = (isSet(it) ? `${SETS[it.set].name} 세트` : TR[k].name) + ` · ${b.type}`;
    el.innerHTML = `<img src="${iconURL(it.base)}" alt=""><span class="tx"><div class="nm">${itemName(it)}</div><div class="sb">${kindTxt}</div></span>${k >= 3 ? `<i class="nw">${k === 4 ? '고유!' : '세트'}</i>` : ''}`;
    el.addEventListener('pointerenter', ev => { if (!TOUCHY()) { showTip(it, ev, 'nmbox'); } });
    el.addEventListener('pointermove', ev => { if (!TOUCHY()) moveTip(ev); });
    el.addEventListener('pointerleave', () => { if (!TOUCHY()) hideTip(); });
    el.addEventListener('click', ev => { if (TOUCHY()) { ev.stopPropagation(); if (tipFor && tipFor.it === it) hideTip(); else showTip(it, ev, 'nmbox'); } });
    g.appendChild(el);
    flyFrom(el);
    if (!S.mute) { sound(k >= 3 ? 'drop5' : 'drop' + (2 + k), .55); if (k >= 3) { burst(16, CX, CY - S.sp.bh - 3, k, 90); fx('hit-spark', CX, CY - S.sp.bh - 4, { palette: TR[k].fx, k: .7, front: true }); } else burst(6, CX, CY - S.sp.bh - 3, k, 70); }
    S.cards = i + 1;
  }
  function flyFrom(el) {
    const r = el.getBoundingClientRect(), sx = CX * K, sy = (CY - S.sp.bh * 1.1) * K;
    el.style.setProperty('--dx', Math.round(sx - (r.left + r.width / 2)) + 'px'); el.style.setProperty('--dy', Math.round(sy - (r.top + r.height / 2)) + 'px');
  }
  function placeCards() { /* 그리드는 CSS가 자리 잡음: 창 크기가 바뀌어도 카드는 그대로 */ }
  function skip() {
    if (!S || S.phase === 'done') return;
    S.mute = true;
    if (S.t < S.tO) { S.drop = 0; while (S.ev.length && S.ev[0][0] <= S.tO) { const e = S.ev.shift(); S.t = e[0]; e[1](); } }   // 박동은 소리 없이 넘기고, 열리는 건 보여 줘요
    S.mute = true;
    for (const e of S.ev) e[0] = Math.min(e[0], S.t + .02);
    S.ev.sort((a, b) => a[0] - b[0]);
    S.lid = Math.max(S.lid, .5);
  }
  function close() {
    if (!S) return;
    S = null; NB.on = false; FX.length = 0; PT.length = 0;
    if (typeof hideTip === 'function') hideTip();
    root.classList.remove('on', 'done'); document.documentElement.classList.remove('nmbox');
    sound('ga_close', .7);
    if (typeof invOpen !== 'undefined' && invOpen) renderInv();
  }
  NB.close = close;

  function step(dt) {
    S.t += dt;
    while (S && S.ev.length && S.ev[0][0] <= S.t) { const e = S.ev.shift(); e[1](); }
    if (!S) return;
    S.drop = Math.max(0, 1 - S.t / .42);
    S.shk = Math.max(0, S.shk - dt * 5); S.flash = Math.max(0, S.flash - dt * 2.4);
    if (S.open) {   // 뚜껑: 용수철처럼 튀어 열리고 조금 넘었다 돌아옴
      const tgt = 1; S.lidV += (tgt - S.lid) * 140 * dt; S.lidV *= Math.pow(.004, dt); S.lid = Math.max(0, Math.min(1.1, S.lid + S.lidV * dt));
      S.rays = Math.min(1, S.rays + dt * 3);
    }
    S.eye = S.open ? 1 : S.eye;
    if (S.chg && Math.random() < dt * 14) { snd('nb_rattle', .5); burst(2, CX + (Math.random() - .5) * S.sp.w, CY - S.sp.bh, S.rank, 30); }
  }
  function pulseAt(t) {
    let p = 0;
    for (const b of S.beats) { const a = t - b; if (a >= 0 && a < .6) p += Math.exp(-a * 11) + .7 * (a > .17 ? Math.exp(-(a - .17) * 12) : 0); }
    return Math.min(1.4, p);
  }
  function draw() {
    const t = S.t, sp = S.sp, tr = TR[S.rank], lit = tr.lit, pul = pulseAt(t), fade = cl01(t / .3);
    const sc = (S.kind === 'b' ? 1 : 1.12) * (1 + .075 * pul + (S.chg ? .02 * Math.sin(t * 60) : 0));
    let shx = 0, shy = 0;
    if (S.shk > 0) { shx = Math.round((Math.random() - .5) * S.shk * 2); shy = Math.round((Math.random() - .5) * S.shk); }
    if (S.chg) shx += Math.round(Math.sin(t * 47) * 1.5);
    const cx = CX + shx, cy = CY + shy - Math.round(S.drop * S.drop * 110);   // 처음엔 위에서 떨어져요
    // 바탕: 어둠 + 등급 빛 + 박동 고리
    const glow = (.22 + S.leak * .35 + pul * .25 + (S.open ? .45 * S.rays : 0) + (S.chg ? .15 : 0)) * fade, R = DV.R;
    const rings = S.beats.map(b => [(t - b) * 165 + 10, 1 - (t - b) / 1.2]).filter(r => r[1] > 0);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      if (fade < 1 && bay(x, y) > fade) { B[i] = 0; continue; }
      const d = DV[i]; let g = glow * Math.pow(Math.max(0, 1 - d / R), 2.2);
      for (const [rr, a] of rings) { const q = Math.abs(d - rr); if (q < 4) g += (1 - q / 4) * a * .5; }
      g = Math.floor(Math.min(1, g) * 7 + bay(x, y)) / 7;
      B[i] = ((244 << 24) | ((cap(4 + lit[2] * g * .55)) << 16) | ((cap(1 + lit[1] * g * .4)) << 8) | cap(5 + lit[0] * g * .55)) >>> 0;
    }
    // 바닥 그림자
    const rx = sp.w * .62 * sc, ry = 3.5 * sc;
    for (let y = Math.floor(CY - ry); y <= CY + ry; y++) for (let x = Math.floor(CX - rx); x <= CX + rx; x++) {
      const q = ((x - CX) / rx) ** 2 + ((y - CY) / ry) ** 2; if (q > 1 || x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x; if (bay(x, y) < .75 - q * .4) B[i] = P(R_(B[i]) * .3, G_(B[i]) * .3, B_(B[i]) * .3);
    }
    // 빛살(열린 뒤)
    if (S.rays > 0) {
      const sx = cx, sy = cy - (sp.bh + 3) * sc, RR = Math.min(H * .75, 170), rot = Math.sin(t * .7) * .08;
      const y0 = Math.max(0, Math.floor(sy - RR)), x0 = Math.max(0, Math.floor(sx - RR)), x1 = Math.min(W - 1, Math.ceil(sx + RR));
      for (let y = y0; y < Math.min(H, sy); y++) for (let x = x0; x <= x1; x++) {
        const dx = x - sx, dy = sy - y, dd = Math.sqrt(dx * dx + dy * dy); if (dd > RR || dd < 2) continue;
        const th = Math.atan2(dx, dy) - rot; if (Math.abs(th) > 1.25) continue;
        const ph = th / .27 + 4.5, fr = ph - Math.floor(ph), wv = Math.abs(fr - .5) * 2;   // 0이 빛살 가운데
        const wd = .32 + .12 * Math.sin(t * 3 + Math.floor(ph) * 1.7);
        if (wv > wd) continue;
        const f = (1 - wv / wd) * Math.pow(1 - dd / RR, 1.4) * S.rays * (.6 + .4 * Math.sin(t * 2.3 + Math.floor(ph)));
        const q = Math.floor(f * 4 + bay(x, y)) / 4; if (q <= 0) continue;
        add(y * W + x, lit[0] * q * .7, lit[1] * q * .7, lit[2] * q * .7);
      }
    }
    fxDraw(false);
    // 상자
    const pop = S.open ? 0 : Math.min(.13, .085 * pul + (S.chg ? .05 + .04 * Math.abs(Math.sin(t * 31)) : 0));   // 두근할 때마다 뚜껑이 들썩여 빛이 새요
    chest(B, W, H, cx, cy, sc, { sp, rank: S.rank, eye: S.eye, leak: S.leak, lid: S.open ? S.lid : 0, lift: pop * 14, pulse: pul });
    // 틈새·눈 빛 (열리기 전)
    if (!S.open || S.lid < .3) {
      const syS = cy - sp.bh * sc, hw = sp.w / 2 * sc, Lk = S.leak * (.55 + pul * .5) + (S.chg ? .5 + .3 * Math.sin(t * 40) : 0);
      const ya = Math.max(0, Math.floor(syS - 8)), yb = Math.min(H - 1, Math.ceil(syS + 8));
      for (let y = ya; y <= yb; y++) for (let x = Math.max(0, Math.floor(cx - hw - 8)); x <= Math.min(W - 1, cx + hw + 8); x++) {
        const dxs = Math.max(0, Math.abs(x - cx) - hw), d = Math.sqrt(dxs * dxs + (y - syS) ** 2), f = Lk * Math.pow(Math.max(0, 1 - d / (4.5 + S.leak * 3)), 2);
        const q = Math.floor(f * 4 + bay(x, y)) / 4; if (q <= 0) continue;
        add(y * W + x, lit[0] * q * .8, lit[1] * q * .8, lit[2] * q * .8);
      }
      if (S.chg || S.leak > .5) for (let x = Math.ceil(cx - hw + 2); x < cx + hw - 2; x++) if (bay(x, Math.round(syS)) < S.leak) put(x, Math.round(syS), tr.pal[S.chg ? 4 : 3]);   // 틈새 실선
    }
    ptDraw(S.dt || 0);
    fxDraw(true);
    if (S.flash > 0) { const R2 = DV.R * .42; for (let i = 0, n = W * H; i < n; i++) { const f = S.flash * (1 - DV[i] / R2); if (f <= 0) continue; const x = i % W, y = (i / W) | 0; if (bay(x, y) < f) { const d = B[i]; B[i] = P((R_(d) + 255) >> 1, (G_(d) + 255) >> 1, (B_(d) + 255) >> 1, 255); } } }   // 터지는 빛: 상자 둘레부터
    g2.putImageData(img, 0, 0);
  }
  function loop(now) {
    raf = 0; if (!S) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!NB._manual) { S.dt = dt; step(dt); fxTick(dt); }
    if (S && !NB._manual) draw();
    if (S) raf = requestAnimationFrame(loop);
  }

  /* ---------- 열기 (game.js equipFromBag) ---------- */
  NB.open = i => {
    const it = C.bag[i]; if (!it || !it.box || S) return false;
    if (typeof COOP_GH !== 'undefined' && COOP_GH) return false;
    if (!it.got) { it.got = roll(it.box, it.ilvl); saveDirty = true; }
    const items = it.got, tmp = C.bag.slice(); tmp[i] = null;
    const order = items.slice().sort((a, b) => itemArea(b) - itemArea(a));
    for (const x of order) { const j = gFit(tmp, x); if (j < 0) {
      const need = items.reduce((n, q) => n + itemArea(q), 0), cov = gCover(tmp).filter(v => v < 0).length;
      setStatus(`가방 자리가 모자라요 · 보상 ${items.length}개(${need}칸)가 들어갈 자리를 비워 주세요 (지금 빈 곳 ${cov}칸)`, 3.2); sound('fail'); return false;
    } tmp[j] = x; }
    for (let k = 0; k < tmp.length; k++) C.bag[k] = tmp[k];
    for (const x of items) { x.fresh = true; if (x.rarity === 5) { C.uqGot = C.uqGot || {}; C.uqGot[x.base] = true; } }
    C.nmBoxOpened = (C.nmBoxOpened || 0) + 1;
    delete it.got; saveDirty = true;
    if (typeof hideTip === 'function') hideTip();
    if (typeof wantSlot === 'function') wantSlot(null, false);
    renderInv();
    start(it, items);
    return true;
  };
  // 시험용: 시계를 손으로(움짤), 고유 억지로, 굴림만
  NB._t = { roll, deliver, start: (kind, items) => start({ box: kind, base: kind === 'b' ? 'nmbox_b' : 'nmbox_s' }, items || roll(kind, 60)), tick: dt => { if (S) { S.dt = dt; step(dt); fxTick(dt); if (S) draw(); } }, S: () => S, skip, SPEC, rankOf, mk };
  NB.key = k => {   // 창이 열려 있을 때 게임 키는 여기서 끝
    if (!S) return false;
    if (k === 'Escape' || k === 'Enter' || k === ' ' || k === 'i' || k === 'I') { if (S.phase !== 'done') skip(); else if (k !== ' ') close(); }
    return true;
  };
  addEventListener('keydown', ev => { if (!S) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) NB.key(ev.key); }, true);
})();
