// 책 (12/19, 사용자: "아이템창이랑 스텟을 책처럼 해서 책갈피로 탭 구분하고 싶어" · 참고 그림: 펼친 양피지 책에 아이템 칸)
// 가방(#inv)과 능력치(#stats)를 가죽 표지 책 한 권의 두 쪽으로: 왼쪽 쪽(.pg.pl)·오른쪽 쪽(.pg.pr), 오른쪽 가장자리에 책갈피(.bkt)가 삐죽 나와
// 누르면 그 쪽으로 넘김(game.js toggleInv·toggleStats가 다른 쪽을 닫고 Book.opened를 부름, 넘길 때는 종이 한 장이 넘어가는 짧은 연출).
// 상호작용 안내(F: 문 열기 …, game.js drawLabels가 .lbl.act + <kbd>)도 같은 결의 작은 팝업으로 — 여기 CSS.
// 그림(종이·가죽·표지 테두리·책갈피 아이콘)은 켤 때 한 번 픽셀로 구워 CSS 변수로(game.js makeUITextures와 같은 방식, 2배로 늘려 씀).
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
    // 양피지: 누런 바탕에 얼룩(큰 노이즈)·섬유 결(가로로 긴 잔무늬)·드문 점, 96칸 이음매 없음
    const PAPER = [[170, 132, 84], [192, 156, 106], [212, 180, 130], [226, 198, 150], [236, 214, 172]];
    const paper = mk(96, 96, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const blot = vnoise(x, y, 24, 4, 1) * .9 + vnoise(x, y, 12, 8, 2) * .5, fib = vnoise(x * .35, y * 2.2, 3, 32, 3);
      let v = 1.85 + blot * 1.25 + (fib - .5) * .55 + (hsh(x, y) - .5) * .35;
      if (hsh(x * 7, y * 3) > .992) v -= 1.2;   // 종이 티끌
      put(x, y, pick(PAPER, v, x, y)); } });
    // 표지 가죽: 검붉은 갈색, 오톨도톨한 결과 긁힌 자국
    const LEA = [[30, 14, 10], [46, 22, 14], [64, 32, 20], [84, 44, 26], [106, 58, 34]];
    const leather = mk(64, 64, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const pore = vnoise(x, y, 3, 22, 4), wear = vnoise(x, y, 16, 4, 5);
      let v = 1.4 + wear * 1.1 + (pore - .5) * .9 + (hsh(x, y * 5) - .5) * .3;
      if (Math.abs(((x * 3 + y * 2) % 41) - 20) < .6 && hsh(x >> 3, y >> 3) > .7) v += .8;   // 긁힘
      put(x, y, pick(LEA, v, x, y)); } });
    // 표지 테두리(border-image 36px, 12px 조각, 화면엔 24px = 2배): 둥근 가죽 모서리 + 바느질 + 네 귀 청동 모서리 쇠
    const BR = [[58, 34, 12], [112, 72, 26], [168, 118, 46], [214, 168, 80], [246, 220, 150]];
    const cover = mk(36, 36, (put, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y); if (e >= 12) { put(x, y, [0, 0, 0], 0); continue; }
      let col;
      if (e === 0) col = [14, 6, 4];
      else if (e === 11) col = [20, 9, 6];   // 안쪽 쪽 가장자리 그림자
      else { const lit = (x < w / 2 && y < h / 2) ? .5 : 0; let v = 1.3 + (e < 3 ? .9 : e > 8 ? -.5 : 0) + lit + (hsh(x, y * 3) - .5) * .6;
        col = pick(LEA, v, x, y);
        if (e === 6 && (((x + y) >> 1) & 1)) col = [196, 160, 112];   // 바느질 땀
      }
      // 귀퉁이 쇠: 귀마다 삼각형(가장자리에서 11칸), 대각선 쪽으로 밝음 + 못 하나
      for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) {
        const ux = (x - cx) * sx, uy = (y - cy) * sy; if (ux + uy > 11) continue;
        let v = ux + uy >= 10 ? 0 : ux === 0 || uy === 0 ? 1 : 2.2 + (ux + uy < 5 ? 1 : 0) + (sx + sy > 0 ? .6 : -.3);
        if ((ux - 3.5) ** 2 + (uy - 3.5) ** 2 < 2.2) v = (ux + uy < 7) ? 4.4 : 1;
        col = pick(BR, v, x, y);
      }
      put(x, y, col); } });
    // 책갈피 아이콘(12×12): 가방(묶은 자루) · 능력치(엇갈린 칼 둘)
    const ico = rows => mk(12, 12, put => rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = { o: [36, 18, 8], b: [150, 96, 48], l: [206, 152, 84], h: [244, 214, 150], s: [210, 214, 224], g: [232, 184, 74] }[ch]; c ? put(x, y, c) : put(x, y, [0, 0, 0], 0); })));
    const bag = ico(['    oooo    ', '   ohhho    ', '    ogo     ', '   oooooo   ', '  obllllbo  ', ' obllhllllo ', ' oblhllllbo ', ' obllllllbo ', ' obbllllbbo ', '  obbbbbbo  ', '   oooooo   ', '            ']);
    const swd = ico(['o          o', 'so        so', 'oso      oso', ' oso    oso ', '  oso  oso  ', '   osoos    ', '    osso    ', '   ogoogo   ', '  ogo  ogo  ', ' oho    oho ', 'oho      oho', 'oo        oo']);
    const r = document.documentElement.style;
    r.setProperty('--bkpaper', `url(${paper})`); r.setProperty('--bkleather', `url(${leather})`); r.setProperty('--bkcover', `url(${cover})`);
    r.setProperty('--bkibag', `url(${bag})`); r.setProperty('--bkistat', `url(${swd})`);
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
    const BRASS = [[250, 222, 150], [206, 160, 84], [118, 78, 32]];
    r.setProperty('--bkbtn', `url(${btn(BRASS, [[132, 92, 54], [118, 80, 46], [104, 70, 40], [90, 60, 34], [78, 50, 28]], [176, 132, 84], [52, 32, 16])})`);   // 가죽·나무
    r.setProperty('--bkbtnr', `url(${btn(BRASS, [[198, 74, 52], [178, 60, 42], [156, 48, 34], [134, 38, 28], [112, 30, 22]], [236, 128, 96], [70, 16, 10])})`);   // 붉은 칠(분해)
    r.setProperty('--bkbtng', `url(${btn([[255, 246, 210], [230, 196, 110], [128, 86, 26]], [[250, 214, 112], [240, 194, 86], [226, 172, 64], [208, 150, 48], [186, 128, 36]], [255, 240, 190], [120, 76, 16])})`);   // 금(찍기 +1·+5)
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
  const INK = '#3c2412', INK2 = '#5e4024', INK3 = '#7a5c3a';
  const CSS = `
/* ===== 책 (book.js) ===== */
#panels { justify-content: center !important; align-items: center !important; background: rgba(10, 7, 4, .55) !important; }
html.touch #panels { background: rgba(8, 6, 4, .92) !important; }
#inv, #stats { position: relative; margin: 0 !important; }
#inv .box, #stats .box { display: flex !important; flex-direction: row !important; align-items: stretch !important; gap: 0 !important; overflow: visible !important;
  background: var(--bkleather) !important; background-size: 128px 128px !important; image-rendering: pixelated;
  border: 24px solid transparent !important; border-image: var(--bkcover) 12 round !important; border-radius: 0 !important;
  box-shadow: inset 0 0 0 2px rgba(0,0,0,.55), 0 14px 0 6px rgba(0,0,0,.5), 0 14px 0 14px rgba(0,0,0,.3), 0 14px 0 22px rgba(0,0,0,.15) !important; }
#inv .box::before, #stats .box::before, #inv .box::after, #stats .box::after { display: none !important; }
/* 쪽: 양피지 + 가운데(책등) 쪽으로 접힌 그림자 + 바깥 가장자리 바램 + 아래로 겹친 종이 장 */
#panels .pg { position: relative; box-sizing: border-box; min-width: 0; color: ${INK2}; image-rendering: pixelated;
  background: var(--bkpaper); background-size: 192px 192px; }
#panels .pg.pl { background: linear-gradient(90deg, rgba(110,66,26,.16) 0 4px, transparent 4px calc(100% - 30px), rgba(110,66,26,.08) calc(100% - 30px) calc(100% - 20px), rgba(100,58,22,.18) calc(100% - 20px) calc(100% - 11px), rgba(84,46,16,.32) calc(100% - 11px) calc(100% - 4px), rgba(60,30,10,.5) calc(100% - 4px)), var(--bkpaper);
  background-size: auto, 192px 192px; box-shadow: inset 0 3px 0 rgba(255,240,200,.35), inset 0 -4px 0 rgba(110,66,26,.18), -3px 3px 0 #d6c098, -6px 6px 0 #b49870, -7px 7px 0 #3a200e; }
#panels .pg.pr { background: linear-gradient(270deg, rgba(110,66,26,.16) 0 4px, transparent 4px calc(100% - 30px), rgba(110,66,26,.08) calc(100% - 30px) calc(100% - 20px), rgba(100,58,22,.18) calc(100% - 20px) calc(100% - 11px), rgba(84,46,16,.32) calc(100% - 11px) calc(100% - 4px), rgba(60,30,10,.5) calc(100% - 4px)), var(--bkpaper);
  background-size: auto, 192px 192px; background-position: 0 0, 96px 40px; box-shadow: inset 0 3px 0 rgba(255,240,200,.35), inset 0 -4px 0 rgba(110,66,26,.18), 3px 3px 0 #d6c098, 6px 6px 0 #b49870, 7px 7px 0 #3a200e; }
/* 쪽 위 글 */
#panels .pg h3 { color: ${INK} !important; text-shadow: none !important; background: linear-gradient(90deg, rgba(122,62,26,.24) 0% 30%, rgba(122,62,26,.14) 30% 60%, rgba(122,62,26,.05) 60% 90%, transparent 90%) !important; border-left: 3px solid #8e3a1c !important; }
#panels .pg h3 #bagcount { color: ${INK3} !important; }
#panels .pg .hint { color: ${INK2}; }
#panels .pg .hint kbd { box-shadow: 0 1px 0 rgba(60,30,10,.4); }
#panels #invmoney, #panels #sheet .smoney { color: #6a3c06 !important; text-shadow: none; }
/* 장비 판: 종이 위에 그린 것처럼(어두운 판 대신 옅은 잉크 테), 빈 칸은 종이에 눌린 자국 */
#panels #equip { background: radial-gradient(ellipse at 50% 45%, rgba(120,76,32,.16) 0% 25%, rgba(120,76,32,.10) 25% 50%, rgba(120,76,32,.05) 50% 75%, transparent 75%) !important; border: 1px solid rgba(110,66,26,.45) !important; box-shadow: inset 0 0 0 3px rgba(255,240,200,.18); }
#panels #equip .slot { background: rgba(104,64,28,.16) !important; border-color: rgba(96,58,24,.6) !important; box-shadow: inset 0 2px 0 rgba(80,46,16,.22), inset 0 -1px 0 rgba(255,240,200,.35) !important; }
#panels #equip .slot:has(img) { background: ${steps('180deg', ['#3a2a1a', '#33251a', '#2c2016', '#251b12'])} !important; border-color: #5a3c1c !important; }
#panels #equip .slot .nm { color: ${INK3}; text-shadow: none; opacity: .9; }
#panels #equip .slot:has(img) .nm { color: #c8b08a; text-shadow: 0 1px 0 #000; }
#panels #bag .bcell { background: rgba(104,64,28,.13) !important; border-color: rgba(96,58,24,.32) !important; box-shadow: inset 0 1px 0 rgba(80,46,16,.2) !important; }
#panels #bag .bcell.hv.ok { background: rgba(70,150,60,.45) !important; } #panels #bag .bcell.hv.no { background: rgba(190,60,40,.45) !important; }
#panels #bag .bitem { box-shadow: inset 0 0 0 4px rgba(0,0,0,.255), 0 1px 0 rgba(60,30,10,.35); }
/* 능력치 쪽 */
#panels #sheet .pg { color: ${INK2}; }
#panels #sheet h3 .lvl { color: #8a4a10; }
#panels #sheet .sec { color: ${INK} !important; text-shadow: none !important; border-left-color: #8e3a1c !important; background: linear-gradient(90deg, rgba(122,62,26,.2) 0% 40%, rgba(122,62,26,.08) 40% 80%, transparent 80%) !important; }
#panels #sheet .sec .ptl { border-color: #a8700e; background: rgba(232,170,40,.3); color: #5a3000; }
#panels #sheet .r b { color: ${INK}; }
#panels #sheet .elem { border-top-color: rgba(110,66,26,.4); }
#panels #sheet .elem .eh { color: ${INK2}; }
#panels #sheet .elem > b { color: ${INK}; } #panels #sheet .elem > b.rmax { color: #8a5a00; } #panels #sheet .elem > b.rneg { color: #a8261a; }
#panels #sheet .elem > b u { background: linear-gradient(90deg, var(--c) var(--f), rgba(110,66,26,.3) var(--f)); box-shadow: 0 1px 0 rgba(60,30,10,.35); }
#panels #sheet .mainst { border-color: #8a6230; background: rgba(150,96,30,.12); }
#panels #sheet .mainst span { color: ${INK2}; } #panels #sheet .mainst span b { color: ${INK}; } #panels #sheet .mainst em { color: #7a4a00; }
#panels #sheet .stat.main > span:first-child { color: #6e3e00; }
#panels #sheet .stat .mt { border-color: #a0680c; color: #7a4a00; background: rgba(232,170,40,.2); }
#panels #sheet .stc { border-color: rgba(110,66,26,.4); background: rgba(255,244,214,.28); box-shadow: 0 1px 0 rgba(110,66,26,.25); }
#panels #sheet .stc.main { border-color: #8a6230; }
#panels #sheet .stc.best { border-color: #c08410; background: rgba(255,222,140,.4); box-shadow: inset 0 0 0 1px rgba(192,132,16,.35), 0 0 0 2px rgba(232,180,60,.3); }
#panels #sheet .stc .hint.sd { color: ${INK3}; }
#panels #sheet .cpd { color: #6e4000; } #panels #sheet .cpd u { background: #b0780c; color: #fff6dc; }
#panels #sheet .setr span { color: #2c6a30; } #panels #sheet .setr.on b { color: #2c6a30; }
#panels #sheet .skm span, #panels #sheet .skm b { color: #17665a; }
#panels #sheet .para0 span, #panels #sheet .para0 b { color: ${INK3}; }
#panels #sheet .pg [style*="color"] { filter: brightness(.5) saturate(1.6); }   /* 그 밖에 글자에 바로 칠한 밝은 색(전설 갈래·장비 옵션 +n)은 종이에서 읽히게 어둡게 */
/* 쪽마다 따로 스크롤(얇은 잉크색 막대) */
#panels .pg, #panels .pg .scol { scrollbar-width: thin; scrollbar-color: rgba(110,66,26,.55) transparent; }
/* 책갈피: 오른쪽 쪽 가장자리에서 표지 밖으로 삐죽 나온 천 띠, 끝은 V자로 판 것 */
#panels .bkt { position: absolute; left: calc(100% - 26px); top: 64px; display: flex; flex-direction: column; gap: 6px; z-index: -1; pointer-events: none; }   /* 표지 뒤에서 나옴 */
#panels .bkt button.bk { pointer-events: auto; position: relative; display: flex !important; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 88px; height: 62px; margin: 0; padding: 0 11px 0 28px !important;
  border: 0 !important; border-radius: 0 !important; cursor: pointer; color: #f6e4c0 !important; text-shadow: 0 1px 0 rgba(0,0,0,.6);
  clip-path: polygon(0 0, 100% 0, calc(100% - 9px) 50%, 100% 100%, 0 100%); transition: width .12s steps(3);
  box-shadow: none !important; font-size: 12px; font-family: Galmuri11, sans-serif; line-height: 12px; }
#panels .bkt button.bk i { display: block; flex: none; width: 24px; height: 24px; background-position: center; background-size: 24px 24px; background-repeat: no-repeat; image-rendering: pixelated; filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }
#panels .bkt .bk-inv i { background-image: var(--bkibag); } #panels .bkt .bk-stats i { background-image: var(--bkistat); }
#panels .bkt .bk-inv { background: ${steps('180deg', ['#b2442c', '#9e3826', '#8e3020', '#7c281a', '#6a2014'])} !important; }
#panels .bkt .bk-stats { background: ${steps('180deg', ['#3e6a8a', '#365e7c', '#2e526e', '#264660', '#1e3a52'])} !important; }
#panels .bkt button.bk::before { content: ''; position: absolute; inset: 0 0 0 0; pointer-events: none;   /* 천 결: 세로 줄 둘 + 위 밝은 선 */
  background: linear-gradient(90deg, transparent 0 18%, rgba(255,255,255,.1) 18% 22%, transparent 22% 70%, rgba(0,0,0,.14) 70% 74%, transparent 74%), linear-gradient(rgba(255,240,210,.3) 0 2px, transparent 2px calc(100% - 3px), rgba(0,0,0,.3) calc(100% - 3px)); }
#panels .bkt button.bk:not(.on) { filter: brightness(.72) saturate(.8); }
#panels .bkt button.bk:not(.on):hover { width: 94px; filter: brightness(.95); }
#panels .bkt button.bk.on { width: 100px; }   /* 펼친 쪽 책갈피가 더 길게 */
/* 넘기기: 종이 한 장이 책등 쪽으로 접혀 넘어감 */
#panels .box.flip .pg.pr::after, #panels .box.flip .pg.pl::after { content: ''; position: absolute; inset: 0; z-index: 6; pointer-events: none; background: var(--bkpaper); background-size: 192px 192px; image-rendering: pixelated; }
#panels .box.flip .pg.pr::after { transform-origin: 0 50%; animation: bkflipR .26s steps(6) forwards; box-shadow: inset -12px 0 0 rgba(90,50,18,.3), inset -4px 0 0 rgba(255,240,200,.4); }   /* 오른쪽 쪽: 들린 장이 책등으로 */
#panels .box.flip .pg.pl::after { transform-origin: 0 50%; animation: bkflipL .26s steps(6) .2s backwards; box-shadow: inset -12px 0 0 rgba(90,50,18,.3), inset -4px 0 0 rgba(255,240,200,.4); transform: scaleX(0); }   /* 왼쪽 쪽: 넘어온 장이 책등에서 바깥으로 펼쳐짐 */
@keyframes bkflipR { from { transform: scaleX(1); filter: brightness(1); } to { transform: scaleX(0); filter: brightness(.8); } }
@keyframes bkflipL { from { transform: scaleX(1); filter: brightness(.92); } to { transform: scaleX(0); filter: brightness(1); } }

/* ===== 버튼(12/19 둘째): 구운 판(검은 테·금속 테·비탈·띠진 면) + 아래 턱(box-shadow) + 올리면 빛이 한 번 쓸고 지나감 + 누르면 내려앉음 ===== */
#panels .pg button, #panels .pg .btns button, #panels #sheet button.sp, #panels #sheet button.pp {
  position: relative; display: inline-flex !important; align-items: center; justify-content: center; gap: 5px; overflow: hidden; vertical-align: middle;
  min-height: 32px; padding: 0 10px !important; margin: 0; box-sizing: border-box; cursor: pointer;
  background: none !important; border: 6px solid transparent !important; border-image: var(--bkbtn) 3 fill stretch !important; border-radius: 0 !important; image-rendering: pixelated;
  color: #fff0d2 !important; text-shadow: 0 1px 0 #1a0a02, 1px 0 0 rgba(26,10,2,.5); font-size: 12px; font-family: Galmuri11, sans-serif; font-weight: 700; letter-spacing: .02em; white-space: nowrap;
  box-shadow: 0 4px 0 -1px #3a200c, 0 5px 0 -1px #0c0603, 0 7px 0 -2px rgba(40,20,6,.35) !important;
  transform: translateY(0); transition: transform .05s steps(2), box-shadow .05s steps(2), filter .1s steps(2); }
#panels .pg button > * { position: relative; z-index: 1; }
#panels .pg button::after { content: ''; position: absolute; top: -6px; bottom: -6px; left: -60%; width: 40%; pointer-events: none; z-index: 2;   /* 쓸고 가는 빛 */
  background: linear-gradient(100deg, transparent 0 30%, rgba(255,248,220,.0) 30% 38%, rgba(255,248,220,.28) 38% 50%, rgba(255,248,220,.5) 50% 56%, rgba(255,248,220,.28) 56% 66%, transparent 66%); transform: skewX(-18deg); opacity: 0; }
#panels .pg button:hover:not(:disabled) { filter: brightness(1.14) saturate(1.08); box-shadow: 0 4px 0 -1px #3a200c, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(255,214,120,.28), 0 7px 0 -2px rgba(40,20,6,.35) !important; }
#panels .pg button:hover:not(:disabled)::after { animation: bksheen .5s steps(8) forwards; }
@keyframes bksheen { from { left: -60%; opacity: 1; } to { left: 120%; opacity: 1; } }
#panels .pg button:active:not(:disabled) { transform: translateY(3px); filter: brightness(.94); box-shadow: 0 1px 0 -1px #3a200c, 0 2px 0 -1px #0c0603 !important; }
#panels .pg button:disabled { cursor: default; filter: grayscale(.75) brightness(.78) contrast(.9); opacity: 1 !important; box-shadow: 0 2px 0 -1px #2a1a0c, 0 3px 0 -1px #0c0603 !important; color: #d8c8a8 !important; }
#panels .pg button:focus-visible { outline: 2px solid #ffe08a; outline-offset: 3px; }
/* 종류별: 분해는 붉은 칠, 능력치 찍기는 금 */
#panels .pg #salvC, #panels .pg #salvR, #panels .pg #salvMode { border-image-source: var(--bkbtnr) !important; box-shadow: 0 4px 0 -1px #4a120a, 0 5px 0 -1px #0c0603, 0 7px 0 -2px rgba(40,20,6,.35) !important; }
#panels .pg #salvC:hover, #panels .pg #salvR:hover, #panels .pg #salvMode:hover { box-shadow: 0 4px 0 -1px #4a120a, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(255,140,100,.3) !important; }
html.salv #panels .pg #salvMode { border-image-source: var(--bkbtng) !important; color: #3a1c04 !important; text-shadow: 0 1px 0 rgba(255,244,210,.7); animation: bkpulse .9s steps(2) infinite; }   /* 분해 모드 켜짐 */
@keyframes bkpulse { 50% { filter: brightness(1.2); } }
#panels #sheet button.sp, #panels #sheet button.pp { min-height: 28px; min-width: 40px; padding: 0 6px !important; margin-left: 5px; border-image-source: var(--bkbtng) !important; color: #3a1c04 !important; text-shadow: 0 1px 0 rgba(255,244,210,.7);
  box-shadow: 0 3px 0 -1px #6a420c, 0 4px 0 -1px #0c0603, 0 6px 0 -2px rgba(40,20,6,.3) !important; font-size: 12px; font-family: Galmuri11, sans-serif; }
#panels #sheet button.sp:active:not(:disabled), #panels #sheet button.pp:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 -1px #6a420c, 0 2px 0 -1px #0c0603 !important; }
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
  box-shadow: 0 4px 0 -1px #4a120a, 0 5px 0 -1px #0c0603 !important; display: flex !important; align-items: center; justify-content: center; }
html:not(.touch) #panels .box > .xbtn::before { content: ''; width: 16px; height: 16px; background: var(--bkic-x) center / 16px 16px no-repeat; image-rendering: pixelated; filter: drop-shadow(0 1px 0 rgba(0,0,0,.5)); }
html:not(.touch) #panels .box > .xbtn:hover { filter: brightness(1.15); box-shadow: 0 4px 0 -1px #4a120a, 0 5px 0 -1px #0c0603, 0 0 0 3px rgba(255,140,100,.3) !important; }
html:not(.touch) #panels .box > .xbtn:active { transform: translateY(3px); box-shadow: 0 1px 0 -1px #4a120a, 0 2px 0 -1px #0c0603 !important; }
/* 폰 「✕ 닫기」(game.js #touchclose, 화면 하나에 하나): 책이 열려 있을 때는 같은 붉은 판 */
html.touch body:has(#panels > .open) #touchclose.on { background: none !important; border: 6px solid transparent !important; border-image: var(--bkbtnr) 3 fill stretch !important; image-rendering: pixelated; border-radius: 0;
  padding: 0 10px; color: #fff0d2; text-shadow: 0 1px 0 #1a0a02; font-weight: 700; box-shadow: 0 4px 0 -1px #4a120a, 0 5px 0 -1px #0c0603 !important; font-size: 15px; font-family: Galmuri14, Galmuri11, sans-serif; }
html.touch body:has(#panels > .open) #touchclose.on:active { transform: translateY(3px) scale(var(--wk, 1)); box-shadow: 0 1px 0 -1px #4a120a, 0 2px 0 -1px #0c0603 !important; }
/* 버튼 안 키 칩: 작은 키캡 */
#panels .pg button kbd { display: inline-block; min-width: 14px; height: 15px; box-sizing: border-box; margin: 0 0 0 2px !important; padding: 0 3px !important; text-align: center; color: #2a1608 !important; background: linear-gradient(#fff4da 0 50%, #e6d2a6 50%) !important;
  border: 1px solid #fff8e8 !important; border-bottom: 2px solid #9a7444 !important; box-shadow: 0 0 0 1px #0c0703 !important; text-shadow: none; font-size: 10px; font-family: Galmuri9, Galmuri11, sans-serif; font-weight: 400; line-height: 11px; position: relative; z-index: 1; }
#panels .pg .btns { display: flex; flex-wrap: wrap; gap: 10px 8px; margin-top: 10px; }
#panels .pg h3 + #salvMode, #panels .pg #salvMode { min-height: 30px; }
html.touch #panels .pg .btns { flex-wrap: wrap; gap: 5px 6px; }   /* 글이 세 줄로 꺾여 잘리지 않게: 한 줄 글, 넘치면 버튼이 다음 줄로 */
html.touch #panels .pg .btns button { min-height: 0; height: 30px; padding: 0 8px !important; white-space: nowrap; letter-spacing: 0; line-height: 12px; }
html.touch #panels .pg .btns button::before { display: none; }   /* 폰은 칸이 좁아 글만 */
html.touch #panels .pg .btns #salvMode img { display: none; }

/* ===== PC: 책 크기 ===== */
html:not(.touch) body:has(#panels > .open) #top #right { visibility: hidden; }   /* 오른쪽 위 지도·구역 띠·골드가 책갈피·닫기 뒤로 비치지 않게(골드는 책 안에 있음) */
html:not(.touch) #inv .box, html:not(.touch) #stats .box { padding: 12px 14px 16px !important; height: min(620px, calc(100vh - 70px)); box-sizing: border-box; }
html:not(.touch) #panels .pg { padding: 18px 22px 18px; overflow-y: auto; }
html:not(.touch) #inv .pg.pl { width: 428px; } html:not(.touch) #inv .pg.pr { width: calc(var(--bagw, 384px) + 44px) !important; }   /* 두 탭 모두 같은 책 크기(쪽 428) */
html:not(.touch) #inv .pg.pl .hint.pc { margin-top: 12px; }
html:not(.touch) #inv .box > .xbtn, html:not(.touch) #stats .box > .xbtn { top: -30px; right: -66px; }   /* 책 오른쪽 위 바깥(책갈피 위) */
html:not(.touch) #sheet { width: auto !important; display: flex; align-items: stretch; height: 100%; }
html:not(.touch) #sheet .pg { width: 428px; }
html:not(.touch) #sheet .pg.pr .scol.c3 > .sec:first-child { margin-top: 2px; }
html:not(.touch) #sheet .sfoot { margin-top: 14px; }

/* ===== 폰: 화면을 다 쓰는 책, 책갈피 자리만큼 오른쪽을 비움 ===== */
html.touch #inv .box, html.touch #stats .box { width: calc(100% - 54px) !important; padding: 5px 6px 7px !important; }
html.touch #panels .pg { padding: 6px 10px 6px; }
html.touch #panels .bkt { left: calc(100% - 54px - 22px); top: 78px; }   /* 닫기 버튼 아래 */
html.touch #panels .bkt button.bk { width: 70px; height: 58px; padding-left: 24px !important; padding-right: 9px !important; }
html.touch #panels .bkt button.bk.on { width: 76px; }
html.touch #inv .box > .pg { max-height: 100%; overflow-y: auto; overscroll-behavior: contain; }
html.touch #sheet { width: 100% !important; height: 100%; display: flex !important; align-items: stretch; gap: 0; }
html.touch #sheet .pg.pl { flex: none; width: min(500px, 60%); display: grid; grid-template-columns: minmax(0, 236px) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); column-gap: 12px; row-gap: 6px; }
html.touch #sheet .pg.pl .shd { grid-column: 1 / -1; display: flex; gap: 10px; min-height: 30px; margin: 0; padding-right: 0; }
html.touch #sheet .pg.pr { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; }
html.touch #sheet .pg.pr .scol.c3 { flex: 1 1 0; min-height: 0; }
html.touch #sheet .pg.pr .scol.c3 > .sec:first-child { margin-right: 96px; }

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
/* 글꼴: 책·상호작용 팝업은 탕바(Monad ABXY, OFL, fonts/OFL-Tangba.txt, 갈무리와 같은 글자만 남긴 부분집합).
   탕바N은 N px 픽셀 글꼴이라 크기마다 따로: 12·24px → 탕바12, 15·30px → 탕바15, 갈무리9 10px 자리 → 탕바11 11px. 없는 글자는 갈무리로 */
@font-face { font-family: Tangba11; src: url(fonts/Tangba11.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba12; src: url(fonts/Tangba12.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba12; font-weight: 700; src: url(fonts/Tangba12-Bold.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba15; src: url(fonts/Tangba15.woff2) format('woff2'); font-display: swap; }
@font-face { font-family: Tangba15; font-weight: 700; src: url(fonts/Tangba15-Bold.woff2) format('woff2'); font-display: swap; }
#panels .box, #panels .box *, #panels .bkt .bk, #panels .bkt .bk *, #labels .lbl.act, #labels .lbl.act * { font-family: Tangba12, Galmuri11, sans-serif !important; }
#panels .box h3, #panels #bagcount, #panels .lvl, #panels .cpw b, html.touch body:has(#panels > .open) #touchclose.on { font-family: Tangba15, Galmuri14, sans-serif !important; }
#panels .slot .nm, #panels .box kbd, #panels .xpb span, #panels .cpw small, #panels .tl span, #panels .tl small, #panels em.mt, #panels em.cpd, #panels .hint.sd, #panels .cpd u, #panels .box i:not(:empty) {
  font-size: 11px !important; font-family: Tangba11, Galmuri9, sans-serif !important; }
`;

  function addTabs(win) {
    if (!win || win.querySelector(':scope > .bkt')) return;
    const bar = document.createElement('div'); bar.className = 'bkt';
    for (const [t, name, key] of [['inv', '가방', 'I'], ['stats', '능력치', 'P']]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bk bk-' + t + (win.id === t ? ' on' : '');
      b.title = `${name} (${key})`; b.setAttribute('aria-label', name);
      b.innerHTML = `<i></i><span>${name}</span>`;
      b.addEventListener('pointerdown', ev => ev.stopPropagation());   // 책 밖 누르기(덮기)로 안 번지게
      b.addEventListener('click', ev => { ev.stopPropagation(); go(t); });
      bar.appendChild(b);
    }
    win.appendChild(bar);
    const box = win.querySelector('.box');
    if (box) box.addEventListener('animationend', ev => { if (ev.animationName === 'bkflipL') { box.classList.remove('flip'); clearTimeout(flipT); } });
  }
  function go(t) {
    if (t === 'inv' ? invOpen : statsOpen) return;
    if (t === 'inv') toggleInv(true); else toggleStats(true);
  }
  let flipT = 0;
  function opened(t, switched) {
    const win = document.getElementById(t); if (!win) return;
    addTabs(win);
    const box = win.querySelector('.box'); if (!box) return;
    box.classList.remove('flip'); clearTimeout(flipT);
    if (switched) { void box.offsetWidth; box.classList.add('flip'); flipT = setTimeout(() => box.classList.remove('flip'), 1500); }   // 보통은 아래 animationend에서 지움
  }
  try { textures(); } catch (e) {}
  const st = document.createElement('style'); st.id = 'bookcss'; st.textContent = CSS; document.head.appendChild(st);
  for (const id of ['inv', 'stats']) addTabs(document.getElementById(id));
  window.Book = { opened, go };
})();
