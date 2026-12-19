// 가방·능력치 창 (12/19). 처음엔 가죽 표지 책 한 권의 두 쪽(책갈피로 넘김)이었다가, 12/19 사용자: "책컨셉은 버리는게 나을거같아. 그냥 개별로 메뉴로"
// → 가방(#inv)과 능력치(#stats)는 저마다 따로 여는 검은 창(darkui.js --dkframe 테, 마을·메뉴 창과 같은 틀). 창 안 두 칸(.pg.pl 왼쪽·.pg.pr 오른쪽)은
// 가운데 사라지는 청동 줄로만 나눔. 한 번에 한 창만(game.js toggleInv·toggleStats가 다른 창을 닫음), 전설 성좌는 legend.js가 화면 전체를 덮는 제 창으로.
// 상호작용 안내(F: 문 열기 …, game.js drawLabels가 .lbl.act + <kbd>)도 같은 결의 작은 팝업으로 — 여기 CSS.
// 버튼 판·아이콘은 켤 때 한 번 픽셀로 구워 CSS 변수로(game.js makeUITextures와 같은 방식, 2배로 늘려 씀). 탕바 글꼴도 여기.
// index·train만(game.js 뒤, window.Book). 도감엔 가방·능력치 창이 없어서 안 읽음.
(() => {
  'use strict';
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const put = (x, y, rgb, a = 255) => { const i = (y * w + x) * 4; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a; }; f(put, w, h); g.putImageData(img, 0, 0); return c.toDataURL(); };
  // 이어지는 값 노이즈(칸 s, 한 바퀴 n칸이라 무늬가 이음매 없이 되풀이)
  const vnoise = (x, y, s, n, seed) => {
    const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const g = (a, b) => hsh(((a % n) + n) % n + seed * 131, ((b % n) + n) % n + seed * 71);
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (g(ix, iy) * (1 - sx) + g(ix + 1, iy) * sx) * (1 - sy) + (g(ix, iy + 1) * (1 - sx) + g(ix + 1, iy + 1) * sx) * sy;
  };
  const pick = (P, v, x, y) => P[Math.max(0, Math.min(P.length - 1, Math.floor(v + bay(x, y) - .5)))];
  function textures() {
    const r = document.documentElement.style;
    // 버튼 판(12/19 둘째, 사용자: "밤티나는 아웃라인 버튼들 … 요즘 게임 같은 느낌"): border-image 8×16, 조각 3칸(화면 6px = 2배).
    // 검은 테(귀는 깎음) → 금속 테(위·왼쪽 밝게, 아래·오른쪽 어둡게) → 안쪽 비탈(위 밝은 줄·아래 그늘) → 가운데 면(위가 밝은 띠 5단, 늘려도 띠가 또렷)
    // 아래 두께(눌리는 턱)는 CSS box-shadow로 — 누르면 턱이 줄고 버튼이 내려앉음
    const btn = (rim, face, hi, lo) => mk(8, 16, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ex = x === 0 || x === w - 1, ey = y === 0 || y === h - 1;
      if (ex && ey) { put(x, y, [0, 0, 0], 0); continue; }
      if (ex || ey) { put(x, y, [12, 6, 3]); continue; }
      if (x === 1 || y === 1 || x === w - 2 || y === h - 2) { const top = y === 1 || (x === 1 && y < h - 2); put(x, y, top ? (y === 1 ? rim[0] : rim[1]) : rim[2]); continue; }
      if (y === 2) { put(x, y, hi); continue; }
      if (y === h - 3) { put(x, y, lo); continue; }
      if (x === 2) { put(x, y, face[Math.max(0, Math.floor((y - 3) / (h - 6) * face.length) - 1)]); continue; }
      if (x === w - 3) { put(x, y, face[Math.min(face.length - 1, Math.floor((y - 3) / (h - 6) * face.length) + 1)]); continue; }
      put(x, y, face[Math.min(face.length - 1, Math.floor((y - 3) / (h - 6) * face.length))]); } });
    const BRASS = [[200, 178, 142], [122, 104, 84], [52, 44, 38]];   // 12/19 넷째: 식은 청동 테 + 검은 면(어두운 판타지 톤, darkui.js)
    r.setProperty('--bkbtn', `url(${btn(BRASS, [[54, 48, 45], [46, 41, 39], [39, 35, 33], [33, 29, 28], [27, 24, 23]], [78, 70, 63], [12, 10, 10])})`);   // 검은 판
    r.setProperty('--bkbtnr', `url(${btn(BRASS, [[112, 38, 30], [98, 32, 26], [84, 27, 22], [70, 22, 19], [58, 18, 16]], [146, 66, 52], [22, 6, 6])})`);   // 검붉은 칠(분해·닫기)
    r.setProperty('--bkbtng', `url(${btn([[240, 226, 196], [200, 178, 142], [70, 56, 40]], [[196, 168, 112], [182, 154, 100], [166, 139, 88], [148, 122, 76], [128, 104, 64]], [226, 206, 160], [60, 46, 26])})`);   // 바랜 금(찍기 +1·+5)
    // 버튼 아이콘(8×8 → 16px): 정리(줄 셋) · 분해(망치) · 필터(깔때기) · 되돌리기(굽은 화살)
    const ic8 = rows => mk(8, 8, put => rows.forEach((r8, y) => [...r8].forEach((ch, x) => { const c = { o: [20, 10, 4], w: [255, 240, 208], m: [200, 168, 120], g: [240, 196, 90] }[ch]; c ? put(x, y, c) : put(x, y, [0, 0, 0], 0); })));
    r.setProperty('--bkic-sort', `url(${ic8(['oooooooo', 'owwwwwwo', 'oooooooo', ' owwwwo ', ' oooooo ', '  owwo  ', '  oooo  ', '        '])})`);
    r.setProperty('--bkic-salv', `url(${ic8(['ooooo   ', 'owwwwo  ', 'owwwwo  ', 'ooomoo  ', '  omo   ', '  omo   ', '  ogo   ', '  ooo   '])})`);
    r.setProperty('--bkic-x', `url(${ic8(['oo    oo', 'owo  owo', ' owooow ', '  owwo  ', '  owwo  ', ' owooow ', 'owo  owo', 'oo    oo'])})`);
    if (typeof hammerURL === 'function') try { r.setProperty('--bkic-salv', `url(${hammerURL(1)})`); } catch (e) {}   // 분해는 가방 「분해」 버튼과 같은 망치(game.js)
    r.setProperty('--bkic-filt', `url(${ic8(['oooooooo', 'owwwwwwo', 'oowwwwoo', ' oowwoo ', '  owwo  ', '  owwo  ', '  oggo  ', '  oooo  '])})`);
    r.setProperty('--bkic-undo', `url(${ic8(['  o     ', ' owo    ', 'owwwoooo', ' owowwwo', '  o   ow', '      ow', ' ooooowo', ' owwwwo '])})`);
  }

  // 계단진 그라데이션(이 게임 창들처럼 띠가 보이게)
  const steps = (dir, cols) => `linear-gradient(${dir}, ${cols.map((c, i) => `${c} ${(i / cols.length * 100).toFixed(2)}% ${((i + 1) / cols.length * 100).toFixed(2)}%`).join(', ')})`;
  const INK = '#eadcc0', INK2 = '#c4b294', INK3 = '#8c7b66';   // 12/19 넷째: 검은 쪽 위 밝은 글
  const CSS = `
/* ===== 가방·능력치 창 (book.js) ===== */
#panels { justify-content: center !important; align-items: center !important; background: rgba(4, 3, 4, .62) !important; }
html.touch #panels { background: rgba(4, 3, 4, .94) !important; }
#inv, #stats { position: relative; margin: 0 !important; }
#inv .box, #stats .box { display: flex !important; flex-direction: row !important; align-items: stretch !important; gap: 0 !important; overflow: visible !important;
  background: linear-gradient(180deg, #1c191b 0, #151315 40%, #100e10 100%) !important; color: ${INK2}; outline: 0 !important; border-radius: 0 !important;
  border: 2px solid transparent !important; border-image: var(--dkframe) 12 / 24px / 7px stretch !important; image-rendering: pixelated;
  box-shadow: inset 0 0 0 1px rgba(0,0,0,.5), inset 0 0 40px rgba(0,0,0,.45), 0 0 0 9px rgba(0,0,0,.18), 0 22px 40px rgba(0,0,0,.6) !important; }
#inv .box::before, #stats .box::before, #inv .box::after, #stats .box::after { display: none !important; }
/* 칸: 바탕 없이, 왼쪽 칸 오른쪽에 위아래로 사라지는 청동 줄 하나 */
#panels .pg { position: relative; box-sizing: border-box; min-width: 0; color: ${INK2}; background: none; }
#panels .pg.pl { background: linear-gradient(180deg, rgba(74,62,52,0) 0, #4a3e34 14%, #6e5c48 50%, #4a3e34 86%, rgba(74,62,52,0) 100%) right top / 1px 100% no-repeat; }
/* 쪽 위 글(12/19 넷째: 검은 마도서 쪽 — 밝은 잉크·식은 청동 줄) */
#panels .pg h3 { color: ${INK} !important; text-shadow: 0 1px 0 #000 !important; background: none !important; border-left: 0 !important; padding-left: 0 !important; padding-bottom: 6px !important;
  border-bottom: 1px solid transparent !important; border-image: linear-gradient(90deg, #a8916f 0%, rgba(122,104,84,.7) 40%, rgba(122,104,84,0) 100%) 1 !important; }
#panels .pg h3 #bagcount { color: ${INK3} !important; }
#panels .pg .hint { color: ${INK3}; }
#panels .pg .hint kbd { box-shadow: 0 1px 0 #000; }
#panels #invmoney, #panels #sheet .smoney { color: #e8c878 !important; text-shadow: 0 1px 0 #000; }
/* 장비 판: 검은 우물(빈 칸은 패인 홈) */
#panels #equip { background: radial-gradient(ellipse at 50% 45%, rgba(200,178,142,.07) 0% 40%, rgba(200,178,142,.03) 40% 75%, transparent 75%) !important; border: 1px solid #3a322c !important; box-shadow: inset 0 0 0 1px #050405, inset 0 0 24px rgba(0,0,0,.5); }
#panels #equip .slot { background: rgba(0,0,0,.38) !important; border-color: #3a322c !important; box-shadow: inset 0 2px 0 rgba(0,0,0,.55), inset 0 -1px 0 rgba(200,178,142,.08) !important; }
#panels #equip .slot:has(img) { background: ${steps('180deg', ['#262120', '#211d1c', '#1c1918', '#171414'])} !important; border-color: #5e4f42 !important; }
#panels #equip .slot .nm { color: ${INK3}; text-shadow: 0 1px 0 #000; opacity: .9; }
#panels #equip .slot:has(img) .nm { color: #c8b28e; text-shadow: 0 1px 0 #000; }
#panels #bag .bcell { background: rgba(0,0,0,.34) !important; border-color: rgba(94,79,66,.42) !important; box-shadow: inset 0 1px 0 rgba(0,0,0,.5) !important; }
#panels #bag .bcell.hv.ok { background: rgba(70,150,60,.45) !important; } #panels #bag .bcell.hv.no { background: rgba(190,60,40,.45) !important; }
#panels #bag .bitem { box-shadow: inset 0 0 0 4px rgba(0,0,0,.255), 0 1px 0 #000; }
/* 능력치 쪽 */
#panels #sheet .pg { color: ${INK2}; }
#panels #sheet h3 .lvl { color: #e0bc78; }
#panels #sheet .sec { color: ${INK} !important; text-shadow: 0 1px 0 #000 !important; border-left-color: #8c7454 !important; background: linear-gradient(90deg, rgba(168,145,111,.16) 0% 40%, rgba(168,145,111,.05) 40% 80%, transparent 80%) !important; }
#panels #sheet .sec .ptl { border-color: #a8916f; background: rgba(200,160,80,.18); color: #f0dca8; }
#panels #sheet .r b { color: ${INK}; }
#panels #sheet .elem { border-top-color: rgba(94,79,66,.6); }
#panels #sheet .elem .eh { color: ${INK2}; }
#panels #sheet .elem > b { color: ${INK}; } #panels #sheet .elem > b.rmax { color: #f0c860; } #panels #sheet .elem > b.rneg { color: #f07058; }
#panels #sheet .elem > b u { background: linear-gradient(90deg, var(--c) var(--f), rgba(94,79,66,.45) var(--f)); box-shadow: 0 1px 0 #000; }
#panels #sheet .mainst { border-color: #5e4f42; background: rgba(0,0,0,.28); }
#panels #sheet .mainst span { color: ${INK2}; } #panels #sheet .mainst span b { color: ${INK}; } #panels #sheet .mainst em { color: #e0bc78; }
#panels #sheet .stat.main > span:first-child { color: #e8c888; }
#panels #sheet .stat .mt { border-color: #8c7454; color: #e8c888; background: rgba(200,160,80,.14); }
#panels #sheet .stc { border-color: #3a322c; background: rgba(0,0,0,.3); box-shadow: inset 0 1px 0 rgba(200,178,142,.06), 0 1px 0 #000; }
#panels #sheet .stc.main { border-color: #5e4f42; }
#panels #sheet .stc.best { border-color: #a8916f; background: rgba(168,130,60,.14); box-shadow: inset 0 0 0 1px rgba(200,160,80,.25), 0 0 0 2px rgba(200,160,80,.14); }
#panels #sheet .stc .hint.sd { color: ${INK3}; }
#panels #sheet .cpd { color: #e0bc78; } #panels #sheet .cpd u { background: #8c6a2c; color: #fff6dc; }
#panels #sheet .setr span { color: #88c884; } #panels #sheet .setr.on b { color: #88c884; }
#panels #sheet .skm span, #panels #sheet .skm b { color: #6ccab8; }
#panels #sheet .para0 span, #panels #sheet .para0 b { color: ${INK3}; }
/* 능력치 찍기(12/19 다섯째·여섯째): 줄 하나에 아이콘·이름·값·− +, 설명은 아래 한 칸. 찍는 중인 값만 초록 */
#panels #sheet .up, #panels #sheet b.up, #panels #sheet i.up { color: #9be27a !important; }
#panels #sheet .tl b.up { color: #9be27a !important; }
/* 12/19 일곱째: 전투력·초당 피해·최대 체력·방어도 칸의 금빛 띠(갈색→검정 그라디언트·금 테)를 걷고 검은 판 + 청동 1px 줄, 위 줄은 가운데만 밝게 */
#panels #sheet .cpw, #panels #sheet .tl { position: relative; background: #131110 !important; border: 1px solid #3b322b !important; box-shadow: inset 0 0 0 1px #090706, inset 0 2px 6px rgba(0,0,0,.5) !important; }
#panels #sheet .cpw { border-color: #54473b !important; }
#panels #sheet .cpw::before, #panels #sheet .tl::before { content: ''; position: absolute; left: 8%; right: 8%; top: -1px; height: 1px; background: linear-gradient(90deg, transparent, #b8986a 50%, transparent); pointer-events: none; }
#panels #sheet .tl::before { background: linear-gradient(90deg, transparent, #7c6650 50%, transparent); }
#panels #sheet .cpw span, #panels #sheet .tl span { color: #a8977d; }
#panels #sheet .cpw b:not(.up) { color: #e6d3a8; }
#panels #sheet .cpw small { color: #8c7b66; } #panels #sheet .cpw small i { color: #c4b294; }
/* 12/19 여덟째(사용자: "여백들도 좀 잘 줘봐"): PC 능력치 쪽 숨 쉴 틈 — 쪽 안 여백·묶음 사이·칸 안쪽·줄 간격을 넓힘(폰은 그대로) */
html:not(.touch) #sheet .pg { padding: 24px 28px 20px; }
html:not(.touch) #sheet .shd { row-gap: 10px; margin-bottom: 16px; }
html:not(.touch) #sheet .xpb { height: 16px; } html:not(.touch) #sheet .xpb span { line-height: 15px; }
html:not(.touch) #panels #sheet .cpw { margin: 0 0 10px; padding: 11px 14px 10px; row-gap: 4px; }
html:not(.touch) #sheet .tiles { gap: 10px; margin: 0; }
html:not(.touch) #panels #sheet .tl { padding: 10px 6px 9px; }
html:not(.touch) #panels #sheet .tl b { margin-top: 5px; } html:not(.touch) #panels #sheet .tl small { margin-top: 4px; }
html:not(.touch) #panels #sheet .sec { margin: 22px 0 10px; }
html:not(.touch) #sheet .elem { row-gap: 7px; padding-top: 2px; }
html:not(.touch) #sheet .r2 { column-gap: 26px; row-gap: 0; }
html:not(.touch) #sheet .scol.c2 .r { padding: 3px 0; }
html:not(.touch) #panels #sheet .sphead { margin-bottom: 12px; padding-bottom: 8px; }
#panels #sheet .sphead { display: flex; align-items: flex-end; justify-content: space-between; margin: 2px 0 8px; padding-bottom: 6px; border-bottom: 1px solid transparent; border-image: linear-gradient(90deg, #a8916f, rgba(122,104,84,.5) 60%, transparent) 1; }
#panels #sheet .sphead + .slist, #panels #sheet .spmain + .slist { margin-top: 0; }
#panels #sheet .slist + .sphead { margin-top: 18px; }
#panels #sheet .sphead h4 { margin: 0; color: ${INK}; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; text-shadow: 0 1px 0 #000; }
#panels #sheet .spts { display: flex; align-items: baseline; gap: 8px; }
#panels #sheet .spts span { color: ${INK3}; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#panels #sheet .spts b { min-width: 24px; text-align: right; color: #e8c878; font-weight: normal; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 26px; text-shadow: 0 2px 0 #000; font-variant-numeric: tabular-nums; }
#panels #sheet .spts.z b { color: ${INK3}; }
#panels #sheet .spmain { margin: 0 0 6px; color: ${INK3}; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#panels #sheet .spmain b { color: #d8b878; font-weight: normal; } #panels #sheet .spmain span { margin-left: 4px; opacity: .8; }
/* 60레벨 머리 줄 두 탭(능력치 | 전설 N): 글자 탭, 고른 쪽은 밝은 잉크 + 아래 청동 줄, 다른 쪽에 찍을 점수·찍는 중이 있으면 청동 점 */
#panels #sheet .sptabs { display: flex; align-items: flex-end; gap: 4px; margin-bottom: -7px; }
#panels #sheet .sptabs .spt { position: relative; min-height: 0 !important; height: auto; margin: 0 !important; padding: 2px 10px 7px !important; border: 0 !important; border-image: none !important; background: none !important; box-shadow: none !important; transform: none !important; color: ${INK3} !important; font-size: 15px !important; font-family: Tangba15, Galmuri14, sans-serif !important; line-height: 15px; text-shadow: 0 1px 0 #000 !important; cursor: pointer; }
#panels #sheet .sptabs .spt:first-child { padding-left: 0 !important; }
#panels #sheet .sptabs .spt::before { display: none !important; }
#panels #sheet .sptabs .spt:hover { color: ${INK2} !important; }
#panels #sheet .sptabs .spt.on { color: ${INK} !important; cursor: default; }
#panels #sheet .sptabs .spt.on::after { content: ''; position: absolute; left: 0; right: 10px; bottom: -1px; height: 2px; background: #c8a868; box-shadow: 0 0 6px rgba(200,168,104,.45); }
#panels #sheet .sptabs .spt:not(:first-child).on::after { left: 10px; }
#panels #sheet .sptabs .spt.dot::after { content: ''; position: absolute; right: 2px; top: 0; width: 4px; height: 4px; background: #e8c878; box-shadow: 0 0 4px rgba(232,200,120,.8); }
/* 12/19 열한째: 탭 이름 옆 남은 점수 칸 — 남았으면 바랜 금, 0이면 흐리게, 60레벨 전 전설 탭은 잠김(Lv 60) */
#panels #sheet .sptabs .spt b { display: inline-block; min-width: 14px; margin-left: 8px; padding: 2px 5px 3px; vertical-align: 1px; text-align: center; background: rgba(0,0,0,.5); border: 1px solid #6e5c48; box-shadow: inset 0 1px 0 rgba(0,0,0,.6); color: #e8c878; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; text-shadow: 0 1px 0 #000; font-variant-numeric: tabular-nums; }
#panels #sheet .sptabs .spt b.z { color: ${INK3}; border-color: #3a322c; }
#panels #sheet .sptabs .spt.lock { opacity: .5; cursor: not-allowed; } #panels #sheet .sptabs .spt.lock b { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
#panels #sheet .sptabs .spt.dot::after { right: -3px; top: -3px; }
/* 12/19: 전설은 제 창(legend.js) — 머리 줄 오른쪽에 그 창으로 가는 글자 단추(남은 전설 점수 칸, 60레벨 전엔 잠김 Lv 60) */
#panels #sheet .sptabs > span.spt { cursor: default; }
#panels #sheet .sptabs .spt, #panels #sheet .sphead .splg { white-space: nowrap; }
html.touch #panels #sheet .sphead .lw { display: none; }   /* 폰: 「포인트」·「전설」만 */
#panels #sheet .sphead .splg { position: relative; margin: 0 0 -1px auto !important; min-height: 0 !important; height: auto; padding: 2px 0 6px 10px !important; overflow: visible;
  border: 0 !important; border-image: none !important; background: none !important; box-shadow: none !important; transform: none !important;
  color: ${INK2} !important; font-weight: normal !important; font-size: 12px !important; font-family: Tangba12, Galmuri11, sans-serif !important; line-height: 15px; }
#panels #sheet .sphead .splg::before, #panels #sheet .sphead .splg::after { display: none !important; }
#panels #sheet .sphead .splg:hover { color: #ffd890 !important; filter: none !important; }
#panels #sheet .sphead .splg b { display: inline-block; min-width: 14px; margin-left: 7px; padding: 2px 5px 3px; vertical-align: 1px; text-align: center; background: rgba(0,0,0,.5); border: 1px solid #6e5c48; box-shadow: inset 0 1px 0 rgba(0,0,0,.6); color: #ffa040; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; text-shadow: 0 1px 0 #000; }
#panels #sheet .sphead .splg b.z { color: ${INK3}; border-color: #3a322c; }
#panels #sheet .sphead .splg.lock { color: ${INK3} !important; } #panels #sheet .sphead .splg.lock b { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
/* 12/19 열째: 왼쪽(상세) 쪽 머리 — 레벨 문장(--dkcrest, darkui.js)·이름·전투력(참고 그림처럼 아이콘 + 푸른 수), 아래 경험치 막대. 큰 전투력 칸은 없앰 */
#panels #sheet .hero { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 12px; margin: 0 0 8px; }
#panels #sheet .hero .crest { grid-row: 1; width: 48px; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 6px; box-sizing: border-box; background: var(--dkcrest) 0 0 / 100% 100% no-repeat; image-rendering: pixelated; filter: drop-shadow(0 2px 0 #000); }
#panels #sheet .hero .crest small { color: #a8916f; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 11px; }
#panels #sheet .hero .crest b { color: #f0e2c0; font-weight: normal; font-size: 24px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 22px; text-shadow: 0 2px 0 #000; }
#panels #sheet .hero h3 { margin: 0 !important; }
#panels #sheet .hcp { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
#panels #sheet .hcp img { width: 24px; height: 24px; image-rendering: pixelated; }
#panels #sheet .hcp b { color: #8fe0dc; font-weight: normal; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 26px; text-shadow: 0 2px 0 #000; font-variant-numeric: tabular-nums; }
#panels #sheet .hero .smoney { grid-column: 3; grid-row: 1; align-self: start; margin-top: 4px; }
#panels #sheet .hero .xpb { grid-column: 1 / -1; margin-top: 10px; }
html.touch #panels #sheet .hero { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; margin: 0; }   /* 폰: 넓은 왼쪽 쪽 위 한 줄 */
html.touch #panels #sheet .pspend .scol.c3 > .sphead:first-child { margin-right: 96px; }   /* 폰 「✕ 닫기」 자리 비움 */
html.touch #panels #sheet .hero .crest { flex: none; width: 36px; height: 42px; padding-bottom: 4px; } html.touch #panels #sheet .hero .crest small { display: none; }
html.touch #panels #sheet .hero .crest b { font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
html.touch #panels #sheet .hero .hn { flex: none; } html.touch #panels #sheet .hcp { margin-top: 2px; } html.touch #panels #sheet .hcp img { width: 12px; height: 12px; }
html.touch #panels #sheet .hcp b { font-size: 15px; line-height: 15px; }
html.touch #panels #sheet .hero .xpb { flex: 1 1 0; min-width: 80px; margin: 0; }
html.touch #panels #sheet .hero .smoney { flex: none; margin: 0; }
/* 12/19 열두째(사용자: "스탯창 디자인 전체적으로 더 고도화해봐 스스로"):
   묶음 제목은 가운데 글 + 양쪽으로 사라지는 청동 줄 끝 마름모(툴팁 구분선과 같은 결), 큰 수치 칸은 그림 + 모서리 청동 꺾쇠 + 그 수치 색의 바닥 빛,
   공격·방어 줄은 이름과 값 사이 점선(책 목차처럼), 경험치는 띠 없는 불씨 한 빛, 찍기 쪽은 설명이 가리키는 줄에 청동 표시·설명 칸은 버튼 줄 위로 */
#panels #sheet .sec { display: flex !important; align-items: center; justify-content: center; gap: 10px; padding: 0 !important; border: 0 !important; background: none !important; color: ${INK2} !important; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; letter-spacing: 1px; }
#panels #sheet .sec::before, #panels #sheet .sec::after { content: ''; flex: 1 1 0; height: 5px; background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 5 5' shape-rendering='crispEdges'%3E%3Cpath fill='%23a8916f' d='M2 0h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h1v-1h1z'/%3E%3C/svg%3E\") right center / 5px 5px no-repeat, linear-gradient(90deg, transparent, #6e5c48) left center / calc(100% - 7px) 1px no-repeat; image-rendering: pixelated; }
#panels #sheet .sec::after { background: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 5 5' shape-rendering='crispEdges'%3E%3Cpath fill='%23a8916f' d='M2 0h1v1h1v1h1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h1v-1h1z'/%3E%3C/svg%3E\") left center / 5px 5px no-repeat, linear-gradient(270deg, transparent, #6e5c48) right center / calc(100% - 7px) 1px no-repeat; }
#panels #sheet .tl { background: radial-gradient(ellipse 80% 70% at 50% 100%, var(--tg, transparent), transparent), #131110 !important; }
#panels #sheet .tl.atk { --tg: rgba(255,140,90,.11); } #panels #sheet .tl.hp { --tg: rgba(255,96,96,.10); } #panels #sheet .tl.def { --tg: rgba(130,170,255,.10); }
#panels #sheet .tl::after, #panels #sheet .sdesc::after { content: ''; position: absolute; inset: 3px; pointer-events: none; background: linear-gradient(#7c6650, #7c6650) 0 0 / 6px 1px no-repeat, linear-gradient(#7c6650, #7c6650) 0 0 / 1px 6px no-repeat, linear-gradient(#7c6650, #7c6650) 100% 0 / 6px 1px no-repeat, linear-gradient(#7c6650, #7c6650) 100% 0 / 1px 6px no-repeat, linear-gradient(#7c6650, #7c6650) 0 100% / 6px 1px no-repeat, linear-gradient(#7c6650, #7c6650) 0 100% / 1px 6px no-repeat, linear-gradient(#7c6650, #7c6650) 100% 100% / 6px 1px no-repeat, linear-gradient(#7c6650, #7c6650) 100% 100% / 1px 6px no-repeat; opacity: .9; }
#panels #sheet .sdesc { position: relative; }
#panels #sheet .tl span { display: flex; align-items: center; justify-content: center; gap: 4px; color: #a8977d; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 18px; }
#panels #sheet .tl span .si { margin: 0; vertical-align: 0; }
#panels #sheet .tl.atk b { text-shadow: 0 2px 0 #000, 0 0 12px rgba(255,140,90,.25); } #panels #sheet .tl.hp b { text-shadow: 0 2px 0 #000, 0 0 12px rgba(255,96,96,.22); } #panels #sheet .tl.def b { text-shadow: 0 2px 0 #000, 0 0 12px rgba(130,170,255,.22); }
html.touch #panels #sheet .tl span { justify-content: flex-start; }
#panels #sheet .scol.c2 .r { display: flex; align-items: baseline; gap: 0; }
#panels #sheet .scol.c2 .r > span { order: 0; color: ${INK3}; white-space: nowrap; }
#panels #sheet .scol.c2 .r::before { content: ''; order: 1; flex: 1 1 auto; min-width: 6px; margin: 0 5px; border-bottom: 1px dotted rgba(140,123,102,.5); transform: translateY(-3px); }
#panels #sheet .scol.c2 .r > b { order: 2; white-space: nowrap; }
#panels #sheet .hero h3 { border: 0 !important; border-image: none !important; padding-bottom: 0 !important; }
#panels #sheet .xpb { background: #0a0808 !important; border: 1px solid #3a322c !important; box-shadow: 0 0 0 1px #000, inset 0 1px 0 #000 !important; }
#panels #sheet .xpb i { background: #c4742c !important; box-shadow: inset 0 1px 0 #f0b468, inset 0 -1px 0 #7a3c12, 0 0 6px rgba(230,130,50,.35); }
#panels #sheet .xpb span { color: #eadcc0 !important; }
#panels #sheet .srow.sel { background: linear-gradient(90deg, rgba(200,168,104,.12), rgba(200,168,104,0) 75%); box-shadow: inset 2px 0 0 #c8a868; }
#panels #sheet .scol.c3 { display: flex; flex-direction: column; }
#panels #sheet .scol.c3 > .sdesc { margin-top: auto !important; }
#panels #sheet .scol.c3 > .slist:has(+ .sdesc) { margin-bottom: 12px; }
html.touch #panels #sheet .scol.c3 > .slist:has(+ .sdesc) { margin-bottom: 6px; }
#panels #sheet .srow { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 4px 0 6px; border-bottom: 1px solid rgba(94,79,66,.35); }
#panels #sheet .srow:hover { background: rgba(200,178,142,.05); }
#panels #sheet .srow .si { flex: none; }
#panels #sheet .srow .nm { flex: 1 1 auto; min-width: 0; color: ${INK2}; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; white-space: nowrap; }
#panels #sheet .srow.main .nm { color: #e0c088; }
#panels #sheet .srow .val { flex: none; display: flex; align-items: baseline; gap: 6px; color: ${INK}; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; font-variant-numeric: tabular-nums; }
#panels #sheet .srow .val i { font-style: normal; color: ${INK3}; }
#panels #sheet .srow .val b { color: #9be27a; font-weight: normal; }
#panels #sheet .srow .val small { color: #8cc4ff; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#panels #sheet .srow .val small.cap { color: ${INK3}; margin-left: -4px; }
#panels #sheet .srow .ctl { flex: none; display: flex; gap: 4px; margin-left: 6px; }
#panels #sheet .srow button.sp, #panels #sheet .srow button.pp { min-width: 30px; width: 30px; min-height: 28px; height: 28px; margin: 0; padding: 0 !important; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
#panels #sheet .srow button.sm { border-image-source: var(--bkbtn) !important; color: #eadcc0 !important; text-shadow: 0 1px 0 #000; box-shadow: 0 3px 0 -1px #060505, 0 4px 0 -1px #000 !important; }
#panels #sheet .srow button.sm:disabled { visibility: hidden; }
#panels #sheet .srow button::after { display: none; }
#panels #sheet .srow button { font-size: 0 !important; }   /* + − 는 글자 대신 2px 굵기 도트 */
#panels #sheet .srow button::before { content: ''; position: relative; z-index: 1; width: 10px; height: 10px; background: linear-gradient(currentColor, currentColor) center / 10px 2px no-repeat; filter: drop-shadow(0 1px 0 rgba(0,0,0,.45)); }
#panels #sheet .srow button:not(.sm)::before { background: linear-gradient(currentColor, currentColor) center / 10px 2px no-repeat, linear-gradient(currentColor, currentColor) center / 2px 10px no-repeat; }
#panels #sheet .srow button:not(.sm):disabled { opacity: .3 !important; filter: grayscale(1) !important; }
/* 설명 칸: 올린 줄 하나 */
#panels #sheet .sdesc { margin-top: 14px; padding: 9px 11px 10px; min-height: 62px; box-sizing: border-box; background: rgba(0,0,0,.32); border: 1px solid #2e2724; box-shadow: inset 0 1px 0 rgba(200,178,142,.05); }
#panels #sheet .sdesc .dh { display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
#panels #sheet .sdesc .dh b { color: ${INK}; font-weight: normal; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#panels #sheet .sdesc .dh em { color: #c8a868; font-style: normal; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; }
#panels #sheet .sdesc p { margin: 0; color: ${INK3}; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 18px; }
#panels #sheet .sdesc p.dt { color: ${INK2}; }
/* 아래 버튼 줄 */
html:not(.touch) #panels #sheet .pg.pspend { display: flex; flex-direction: column; overflow: hidden; }   /* 찍기 쪽(오른쪽): 목록만 스크롤, 머리·버튼 줄·안내는 붙어 있음 */
html:not(.touch) #panels #sheet .pg.pspend .scol.c3 { flex: 1 1 auto; min-height: 0; overflow-y: auto; margin-right: -8px; padding-right: 8px; }
#panels #sheet .spbar { flex: none; display: flex; gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid transparent; border-image: linear-gradient(90deg, transparent, rgba(168,145,111,.6) 20% 80%, transparent) 1; }
#panels #sheet .spbar button { flex: 1 1 0; min-width: 0; min-height: 34px; padding: 0 6px !important; }
#panels #sheet .spbar #spApply { flex: 1.4 1 0; border-image-source: var(--bkbtng) !important; color: #1e1408 !important; text-shadow: 0 1px 0 rgba(240,226,196,.5); box-shadow: 0 4px 0 -1px #3a2c18, 0 5px 0 -1px #000 !important; }
#panels #sheet .spbar #spApply:disabled { border-image-source: var(--bkbtn) !important; color: #8c7b66 !important; text-shadow: 0 1px 0 #000; }
#panels #sheet .scol.flash .srow.was { animation: spflash .6s steps(4); }
@keyframes spflash { 0% { background: rgba(232,200,120,.3); } 100% { background: transparent; } }
html.touch #panels #sheet .spbar { margin-top: 6px; padding-top: 6px; gap: 5px; }
html.touch #panels #sheet .spbar button { min-height: 0; height: 30px; white-space: nowrap; }
html.touch #panels #sheet .sdesc { margin-top: 6px; min-height: 0; padding: 4px 8px 5px; }
/* 12/19 아홉째: 폰은 세로가 짧아 스크롤 없이 — 주 능력치 줄은 걷고(줄 이름 옆 '주' 표시로), 줄 높이 30, 설명은 이름·1점마다만 한 덩이(합계는 왼쪽 쪽 수치에), 탭 머리 줄은 '남은 포인트' 글을 빼고 수만 */
html.touch #panels #sheet .spmain { display: none; }
html.touch #panels #sheet .sec { margin: 6px 0 3px !important; } html.touch #panels #sheet .cpw { margin-bottom: 4px; }
html.touch #panels #sheet .srow { height: 30px; }
html.touch #panels #sheet .sdesc .dh { display: inline-flex; margin: 0 6px 0 0; vertical-align: top; }
html.touch #panels #sheet .sdesc .dh .si, html.touch #panels #sheet .sdesc .dh img { display: none; }
html.touch #panels #sheet .sdesc p { display: inline; line-height: 16px; } html.touch #panels #sheet .sdesc p.dt { display: none; }
html.touch #panels #sheet .sptabs .spt { padding-bottom: 6px !important; }
/* 12/19 열셋째(사용자: "디자인 더 고도화"): 능력치 그림은 패인 홈(소켓)에 박고 고른 줄은 홈 테가 금빛,
   전설 갈래는 홈 속 보석(game.js gemIcon), 저항은 다섯 칸 눈금 막대(한 칸 15%, 75%까지), PC 찍기 줄은 52px·값은 큰 글자 */
html.touch #panels #sheet .sdesc { text-wrap: balance; }   /* 폰: 설명 한 덩이가 두 줄로 꺾일 때 끝 한 낱말만 남지 않게 */
#panels #sheet .srow > .si { flex: none; box-sizing: content-box; width: 18px; height: 18px; margin: 0 4px 0 0; padding: 6px; vertical-align: 0; background-color: #0b0908;
  border: 1px solid #3e342c; box-shadow: inset 0 2px 4px rgba(0,0,0,.8), inset 0 0 0 1px #050404, 0 1px 0 rgba(200,178,142,.1); }
#panels #sheet .srow.main > .si { border-color: #6e5c48; }
#panels #sheet .srow:hover > .si { border-color: #8c7454; }
#panels #sheet .srow.sel > .si { border-color: #c8a868; box-shadow: inset 0 2px 4px rgba(0,0,0,.8), inset 0 0 0 1px #050404, 0 0 6px rgba(200,168,104,.4); }
html.touch #panels #sheet .srow > .si { padding: 3px; }
html:not(.touch) #panels #sheet .srow { height: 52px; }
html:not(.touch) #panels #sheet .srow .val { font-size: 24px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 24px; text-shadow: 0 2px 0 #000; }
html:not(.touch) #panels #sheet .srow .val small, html:not(.touch) #panels #sheet .srow .val i { align-self: center; }
html:not(.touch) #panels #sheet .srow .val small.cap { align-self: baseline; }
html:not(.touch) #panels #sheet .srow .val i { font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
#panels #sheet .elem > b { padding-bottom: 2px; }
#panels #sheet .elem > b:has(> u) { padding-bottom: 9px; }
#panels #sheet .elem > b u { left: 12px; right: 1px; bottom: 1px; height: 3px; background: repeating-linear-gradient(90deg, transparent 0 calc(20% - 1px), #0a0808 calc(20% - 1px) 20%), linear-gradient(90deg, var(--c) var(--f), #1e1a18 var(--f)); box-shadow: 0 0 0 1px #000, 0 0 0 2px #3a322c; }
#panels #sheet .elem > b.rmax u { box-shadow: 0 0 0 1px #000, 0 0 0 2px #a8916f, 0 0 6px rgba(240,200,96,.4); }
/* 쪽마다 따로 스크롤(얇은 청동 막대) */
#panels .pg, #panels .pg .scol { scrollbar-width: thin; scrollbar-color: #5e4f42 transparent; }

/* ===== 버튼(12/19 둘째): 구운 판(검은 테·금속 테·비탈·띠진 면) + 아래 턱(box-shadow) + 올리면 빛이 한 번 쓸고 지나감 + 누르면 내려앉음 ===== */
#panels .pg button, #panels .pg .btns button, #panels #sheet button.sp, #panels #sheet button.pp {
  position: relative; display: inline-flex !important; align-items: center; justify-content: center; gap: 5px; overflow: hidden; vertical-align: middle;
  min-height: 32px; padding: 0 10px !important; margin: 0; box-sizing: border-box; cursor: pointer;
  background: none !important; border: 6px solid transparent !important; border-image: var(--bkbtn) 3 fill stretch !important; border-radius: 0 !important; image-rendering: pixelated;
  color: #eadcc0 !important; text-shadow: 0 1px 0 #000, 1px 0 0 rgba(0,0,0,.5); font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: 700; letter-spacing: .02em; white-space: nowrap;
  box-shadow: 0 4px 0 -1px #060505, 0 5px 0 -1px #0c0603, 0 7px 0 -2px rgba(0,0,0,.35) !important;
  transform: translateY(0); transition: transform .05s steps(2), box-shadow .05s steps(2), filter .1s steps(2); }
#panels .pg button > * { position: relative; z-index: 1; }
#panels .pg button::after { content: ''; position: absolute; top: -6px; bottom: -6px; left: -60%; width: 40%; pointer-events: none; z-index: 2;   /* 쓸고 가는 빛 */
  background: linear-gradient(100deg, transparent 0 30%, rgba(255,248,220,.0) 30% 38%, rgba(255,248,220,.28) 38% 50%, rgba(255,248,220,.5) 50% 56%, rgba(255,248,220,.28) 56% 66%, transparent 66%); transform: skewX(-18deg); opacity: 0; }
#panels .pg button:hover:not(:disabled) { filter: brightness(1.14) saturate(1.08); box-shadow: 0 4px 0 -1px #060505, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(200,178,142,.22), 0 7px 0 -2px rgba(0,0,0,.35) !important; }
#panels .pg button:hover:not(:disabled)::after { animation: bksheen .5s steps(8) forwards; }
@keyframes bksheen { from { left: -60%; opacity: 1; } to { left: 120%; opacity: 1; } }
#panels .pg button:active:not(:disabled) { transform: translateY(3px); filter: brightness(.94); box-shadow: 0 1px 0 -1px #060505, 0 2px 0 -1px #0c0603 !important; }
#panels .pg button:disabled { cursor: default; filter: grayscale(.75) brightness(.78) contrast(.9); opacity: 1 !important; box-shadow: 0 2px 0 -1px #060505, 0 3px 0 -1px #0c0603 !important; color: #8c7b66 !important; }
#panels .pg button:focus-visible { outline: 2px solid #ffe08a; outline-offset: 3px; }
/* 종류별: 분해는 붉은 칠, 능력치 찍기는 금 */
#panels .pg #salvC, #panels .pg #salvR, #panels .pg #salvMode { border-image-source: var(--bkbtnr) !important; box-shadow: 0 4px 0 -1px #1c0806, 0 5px 0 -1px #0c0603, 0 7px 0 -2px rgba(0,0,0,.35) !important; }
#panels .pg #salvC:hover, #panels .pg #salvR:hover, #panels .pg #salvMode:hover { box-shadow: 0 4px 0 -1px #1c0806, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(255,140,100,.3) !important; }
html.salv #panels .pg #salvMode { border-image-source: var(--bkbtng) !important; color: #1e1408 !important; text-shadow: 0 1px 0 rgba(240,226,196,.5); animation: bkpulse .9s steps(2) infinite; }   /* 분해 모드 켜짐 */
@keyframes bkpulse { 50% { filter: brightness(1.2); } }
#panels #sheet button.sp, #panels #sheet button.pp { min-height: 28px; min-width: 40px; padding: 0 6px !important; margin-left: 5px; border-image-source: var(--bkbtng) !important; color: #1e1408 !important; text-shadow: 0 1px 0 rgba(240,226,196,.5);
  box-shadow: 0 3px 0 -1px #3a2c18, 0 4px 0 -1px #0c0603, 0 6px 0 -2px rgba(0,0,0,.3) !important; font-size: 12px; font-family: Galmuri11, sans-serif; }
#panels #sheet button.sp:active:not(:disabled), #panels #sheet button.pp:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 -1px #3a2c18, 0 2px 0 -1px #0c0603 !important; }
#panels #sheet button.sp:disabled, #panels #sheet button.pp:disabled { border-image-source: var(--bkbtn) !important; color: #c8b898 !important; text-shadow: 0 1px 0 #1a0a02; filter: grayscale(.85) brightness(.85); }
/* 아이콘 */
#panels .pg #sortBag::before, #panels .pg #salvC::before, #panels .pg #salvR::before, #panels .pg #lootFBtn::before, #panels .pg #undoSalv::before { content: ''; flex: none; width: 16px; height: 16px; background-size: 16px 16px; background-repeat: no-repeat; image-rendering: pixelated; position: relative; z-index: 1; filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }
#panels .pg #sortBag::before { background-image: var(--bkic-sort); }
#panels .pg #salvC::before, #panels .pg #salvR::before { background-image: var(--bkic-salv); }
#panels .pg #lootFBtn::before { background-image: var(--bkic-filt); }
#panels .pg #undoSalv::before { background-image: var(--bkic-undo); }
#panels .pg #salvMode img { width: 16px; height: 16px; position: relative; z-index: 1; filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }
/* 닫기 ✕: 같은 판의 붉은 버튼 */
html:not(.touch) #panels .box > .xbtn { width: 34px !important; height: 34px !important; background: none !important; border: 6px solid transparent !important; border-image: var(--bkbtnr) 3 fill stretch !important; image-rendering: pixelated;
  box-shadow: 0 4px 0 -1px #1c0806, 0 5px 0 -1px #0c0603 !important; display: flex !important; align-items: center; justify-content: center; }
html:not(.touch) #panels .box > .xbtn::before { content: ''; width: 16px; height: 16px; background: var(--bkic-x) center / 16px 16px no-repeat; image-rendering: pixelated; filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }
html:not(.touch) #panels .box > .xbtn:hover { filter: brightness(1.15); box-shadow: 0 4px 0 -1px #1c0806, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(255,140,100,.3) !important; }
html:not(.touch) #panels .box > .xbtn:active { transform: translateY(3px); box-shadow: 0 1px 0 -1px #1c0806, 0 2px 0 -1px #0c0603 !important; }
/* 폰 「✕ 닫기」(game.js #touchclose, 화면 하나에 하나): 가방·능력치 창이 열려 있을 때는 같은 붉은 판 */
html.touch body:has(#panels > .open) #touchclose.on { background: none !important; border: 6px solid transparent !important; border-image: var(--bkbtnr) 3 fill stretch !important; image-rendering: pixelated; border-radius: 0;
  padding: 0 10px; color: #fff0d2; text-shadow: 0 1px 0 #1a0a02; font-weight: 700; box-shadow: 0 4px 0 -1px #1c0806, 0 5px 0 -1px #0c0603 !important; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
html.touch body:has(#panels > .open) #touchclose.on:active { transform: translateY(3px) scale(var(--wk, 1)); box-shadow: 0 1px 0 -1px #1c0806, 0 2px 0 -1px #0c0603 !important; }
/* 버튼 안 키 칩: 작은 키캡 */
#panels .pg button kbd { display: inline-block; min-width: 14px; height: 15px; box-sizing: border-box; margin: 0 0 0 2px !important; padding: 0 3px !important; text-align: center; color: #eadcc0 !important; background: linear-gradient(#3a3230 0 50%, #2c2624 50%) !important;
  border: 1px solid #7a6854 !important; border-bottom: 2px solid #141112 !important; box-shadow: 0 0 0 1px #000 !important; text-shadow: none; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; font-weight: 400; line-height: 11px; position: relative; z-index: 1; }
#panels .pg .btns { display: flex; flex-wrap: wrap; gap: 10px 8px; margin-top: 10px; }
#panels .pg h3 + #salvMode, #panels .pg #salvMode { min-height: 30px; }
html.touch #panels .pg .btns { flex-wrap: wrap; gap: 5px 6px; }   /* 글이 세 줄로 꺾여 잘리지 않게: 한 줄 글, 넘치면 버튼이 다음 줄로 */
html.touch #panels .pg .btns button { min-height: 0; height: 30px; padding: 0 8px !important; white-space: nowrap; letter-spacing: 0; line-height: 12px; }
html.touch #panels .pg .btns button::before { display: none; }   /* 폰은 칸이 좁아 글만 */
html.touch #panels .pg .btns #salvMode img { display: none; }

/* ===== PC: 창 크기 ===== */
html:not(.touch) body:has(#panels > .open) #top #right { visibility: hidden; }   /* 오른쪽 위 지도·구역 띠·골드가 창 뒤로 비치지 않게(골드는 창 안에 있음) */
html:not(.touch) #inv .box, html:not(.touch) #stats .box { padding: 12px 14px 16px !important; height: min(620px, calc(100vh - 70px)); box-sizing: border-box; }
html:not(.touch) #panels .pg { padding: 18px 22px 18px; overflow-y: auto; }
html:not(.touch) #inv .pg.pl { width: 428px; } html:not(.touch) #inv .pg.pr { width: calc(var(--bagw, 384px) + 44px) !important; }   /* 두 창 모두 같은 크기(칸 428) */
html:not(.touch) #inv .pg.pl .hint.pc { margin-top: 12px; }
html:not(.touch) #inv .box > .xbtn, html:not(.touch) #stats .box > .xbtn { top: -17px; right: -17px; z-index: 5; }   /* 창 테 오른쪽 위 귀퉁이에 걸침 */
html:not(.touch) #sheet { width: auto !important; display: flex; align-items: stretch; height: 100%; }
html:not(.touch) #sheet .pg { width: 428px; }
html:not(.touch) #sheet .sfoot { flex: none; margin-top: 10px; }

/* ===== 폰: 화면을 다 쓰는 창 ===== */
html.touch #inv .box, html.touch #stats .box { width: 100% !important; padding: 5px 6px 7px !important; }
html.touch #panels .pg { padding: 6px 10px 6px; }
html.touch #inv .box > .pg { max-height: 100%; overflow-y: auto; overscroll-behavior: contain; }
html.touch #sheet { width: 100% !important; height: 100%; display: flex !important; align-items: stretch; gap: 0; }
html.touch #sheet .pg.pinfo { flex: 1 1 0; min-width: 0; display: grid; grid-template-columns: minmax(0, 236px) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); column-gap: 12px; row-gap: 6px; }
html.touch #sheet .pg.pspend { flex: none; width: max(40%, calc(100% - 500px)); min-width: 0; display: flex; flex-direction: column; }
html.touch #sheet .pg.pspend .scol.c3 { flex: 1 1 0; min-height: 0; }


/* ===== 상호작용 안내 팝업 (F: …): 어두운 가죽 판 + 청동 테 + 네 귀 금빛 점 + 키 칩 ===== */
#labels .lbl.act { display: flex; align-items: center; gap: 6px; padding: 3px 9px 3px 4px !important; color: #f6e8c8 !important; font-size: 12px; font-family: Galmuri11, sans-serif;
  background: ${steps('180deg', ['#3a2716', '#342213', '#2e1e10', '#281a0e', '#22160b'])} !important; border: 2px solid #8a6230 !important;
  box-shadow: 0 0 0 1px #120b06, inset 0 1px 0 rgba(246,214,150,.25), 0 3px 0 1px rgba(0,0,0,.45) !important; text-shadow: 0 1px 0 #000; animation: lblin .16s steps(3); }
#labels .lbl.act::before { content: ''; position: absolute; inset: -4px; pointer-events: none;
  background: radial-gradient(circle at 3px 3px, #f6d696 0 1.5px, transparent 2px), radial-gradient(circle at calc(100% - 3px) 3px, #f6d696 0 1.5px, transparent 2px),
    radial-gradient(circle at 3px calc(100% - 3px), #f6d696 0 1.5px, transparent 2px), radial-gradient(circle at calc(100% - 3px) calc(100% - 3px), #f6d696 0 1.5px, transparent 2px); }
#labels .lbl.act kbd { display: inline-block; min-width: 18px; height: 18px; box-sizing: border-box; padding: 0 4px; text-align: center; color: #2a1608; background: ${steps('180deg', ['#fff4da', '#f4e4c0', '#e6d2a6'])};
  border: 1px solid #fff8e8; border-bottom: 2px solid #9a7444; box-shadow: 0 0 0 1px #0c0703; font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: 700; line-height: 15px; text-shadow: none; }
#labels .lbl.act::after { content: ''; position: absolute; left: 50%; bottom: -7px; width: 10px; height: 5px; margin-left: -5px; pointer-events: none; background: #8a6230; clip-path: polygon(0 0, 100% 0, 50% 100%); }   /* 아래 꼬리: 가리키는 것 쪽 */
@keyframes lblin { from { opacity: 0; margin-top: 5px; } to { opacity: 1; margin-top: 0; } }
/* 글꼴: 가방·능력치 창·상호작용 팝업은 탕바(Monad ABXY, OFL, fonts/OFL-Tangba.txt, 갈무리와 같은 글자만 남긴 부분집합).
   탕바N은 N px 픽셀 글꼴이라 크기마다 따로: 12·24px → 탕바12, 15·30px → 탕바15, 갈무리9 10px 자리 → 탕바11 11px. 없는 글자는 갈무리로 */
@font-face { font-family: Tangba11; src: url(fonts/Tangba11.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba12; src: url(fonts/Tangba12.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba12; font-weight: 700; src: url(fonts/Tangba12-Bold.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba15; src: url(fonts/Tangba15.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba15; font-weight: 700; src: url(fonts/Tangba15-Bold.woff2) format('woff2'); font-display: swap; }
#panels .box, #panels .box *, #labels .lbl.act, #labels .lbl.act * { font-family: Tangba12, Galmuri11, sans-serif !important; }
#panels .box h3, #panels #bagcount, #panels .lvl, #panels .cpw b, html.touch body:has(#panels > .open) #touchclose.on { font-family: Tangba15, Galmuri14, sans-serif !important; }
#panels .slot .nm, #panels .box kbd, #panels .xpb span, #panels .cpw small, #panels .tl span, #panels .tl small, #panels em.mt, #panels em.cpd, #panels .hint.sd, #panels .cpd u, #panels .box i:not(:empty) {
  font-size: 11px !important; font-family: Tangba11, Galmuri9, sans-serif !important; }
`;

  try { textures(); } catch (e) {}
  const st = document.createElement('style'); st.id = 'bookcss'; st.textContent = CSS; document.head.appendChild(st);
  window.Book = {};
})();
