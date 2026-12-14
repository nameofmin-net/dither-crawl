'use strict';
/* 아웃포커싱 (12/14, index·train, window.DOF): 주인공 둘레는 또렷하고 화면 가장자리로 갈수록 흐려져요.
   진짜 블러를 매 프레임 화면 전체에 거는 대신(폰에서 무거움):
   1) pass(): 세상 그림(데미지 숫자·목표 화살표를 그리기 전)을 F×F 칸마다 네 픽셀 평균으로 줄여 작은 판에 담고 한 번 더 살짝
      뭉개요(텐트 1·2·1). 네 픽셀은 가로·세로 줄이 다 다른 자리(0,0)(3,1)(1,2)(2,3)라 바이어 디더 네 갈래를 하나씩 집어서
      디더로 섞은 색이 한쪽으로 쏠리지 않아요. 세상 좌표에 붙은 자리라 가만히 있는 건 늘 같은 픽셀.
   2) place(): 그 판을 #c 위에 겹친 캔버스 #dof에 올리면 브라우저(GPU)가 부드럽게 늘려 그려요. 칸마다 알파 = 주인공에서 먼 만큼
      (타원, 세상 칸 단위 r0 → r1, smoothstep) — 가운데는 비어 #c가 그대로 보여요.
      데미지 숫자·목표 화살표는 hole()로 그 둘레 칸을 비워 어디서나 또렷해요(흐린 판에는 안 들어 있음).
   칸은 세상 좌표에 맞춰 나눠서(viewX % F) 카메라가 움직여도 흐린 그림이 출렁이지 않아요(판을 그만큼 비켜 놓음).
   #c 픽셀은 건드리지 않아서 끄면 예전 그림 그대로. 960×600 화면에서 한 프레임 약 0.4ms(폰 흉내 CPU 4배 느리게 약 0.7ms).
   game.js draw: drawPfx 뒤 DOF.pass() · drawFloater·drawGoalArrow가 DOF.hole · 흔들림을 정한 뒤 DOF.place(kx, ky).
   메뉴 화면 「아웃포커싱」 DISP.dof (0 끄기·1 약하게·2 강하게, menu.js). 시험 사진 `node tools/dofshot/shot.js 폴더 [장면…]`, 속도 `DOF=1 node tools/perf/bench.js`.
   켜지 않는 때: 도감·타이틀·나루터 모닥불(Camp)·캐릭터 만들기·프롤로그. */
window.DOF = (() => {
  // F: 줄이는 배율(장면 픽셀) · r0: 다 또렷한 반경 · r1: 가장 흐린 반경 (세상 칸, 세로는 YK배) · max: 가장 흐릴 때 흐린 판 몫
  const LV = [null, { F: 4, r0: 9, r1: 26, max: .8 }, { F: 5, r0: 7, r1: 20, max: 1 }];
  const YK = .62, Q = 4;   // 세로 반경 비율(땅이 납작하고 몸은 위로 섬) · 거리² 눈금(칸²당 4칸)
  let cv = null, g = null, img = null, sm = null, tmp = null, sw = 0, sh = 0, F = 0, lvK = null, vw = 0, vh = 0;
  let XA = null, XB = null, XC = null, XD = null, DXc = null, DYr = null, AL = null, QM = 0;
  let iw = 0, ih = 0, shown = false, live = false, ax = 0, ay = 0, vx = 0, vy = 0, fx = -1, fy = -1, css = '', cssW = '', cssF = '';
  const holes = [];
  function make() {
    const c0 = document.getElementById('c'); if (!c0 || !c0.parentNode) return false;
    cv = document.createElement('canvas'); cv.id = 'dof'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;image-rendering:auto;display:none';
    c0.after(cv);   // #c 바로 위 (#stage 안, 다른 창·글자는 #stage 밖이라 그 위)
    g = cv.getContext('2d');
    // 창 크기는 바뀔 때만 읽어요 (폰 브라우저는 innerWidth를 읽을 때마다 레이아웃을 다시 할 수 있음)
    const rs = () => { iw = innerWidth; ih = innerHeight; css = cssW = ''; };
    rs(); addEventListener('resize', rs); addEventListener('orientationchange', rs);
    return true;
  }
  function sizeFor(lv) {   // 화면 크기·세기가 바뀌면 버퍼를 새로
    if (lv === lvK && vw === VW && vh === VH) return;
    lvK = lv; vw = VW; vh = VH; F = lv.F;
    sw = ((VW + F - 1) / F | 0) + 1; sh = ((VH + F - 1) / F | 0) + 1;
    cv.width = sw; cv.height = sh; img = g.createImageData(sw, sh);
    sm = new Uint32Array(img.data.buffer); tmp = new Uint32Array(sw * sh);
    XA = new Int32Array(sw); XB = new Int32Array(sw); XC = new Int32Array(sw); XD = new Int32Array(sw);
    DXc = new Uint16Array(sw); DYr = new Uint16Array(sh);
    // 알파 표: 거리² 눈금 → 흐린 판 알파 (0 = #c 그대로 … max×255), smoothstep
    QM = Math.ceil(lv.r1 * lv.r1 * Q) + 1;
    AL = new Uint8Array(QM * 2 + 2);
    for (let i = 0; i < AL.length; i++) {
      const d = Math.sqrt(i / Q), t = Math.min(1, Math.max(0, (d - lv.r0) / (lv.r1 - lv.r0)));
      AL[i] = Math.round(255 * lv.max * t * t * (3 - 2 * t));
    }
    css = cssW = '';
  }
  function hide() { live = false; if (shown) { cv.style.display = 'none'; shown = false; } }
  function want() {
    if (window.GALLERY || window.titleOpen || window.creatorScene) return false;
    if (window.Camp && Camp.on) return false;
    if (typeof G === 'undefined' || !G.player || G.pro || MAP.cave) return false;
    return true;
  }
  // 초점: 주인공 가슴께(카메라가 따라가는 점). 보스 등장·마지막 장면처럼 카메라가 다른 곳을 보면 화면 가운데
  function focus() {
    let tx = VW / 2, ty = VH / 2;
    const BI = (G.bossIntro && G.bossIntro.e) || G.killCam || G.finCam;
    if (!BI) {
      const q = project(G.player.x, G.player.y, 1), x = q.sx - viewX, y = q.sy - viewY;
      if (x > -20 && x < VW + 20 && y > -20 && y < VH + 20) { tx = x; ty = y; }
    }
    if (fx < 0 || Math.abs(tx - fx) + Math.abs(ty - fy) < 24) { fx = tx; fy = ty; }
    else { fx += (tx - fx) * .2; fy += (ty - fy) * .2; }   // 초점이 멀리 옮겨 갈 땐 부드럽게
  }
  // 1·2·1 텐트로 한 번 더 뭉개기 (채널 둘씩 한 번에: R·B는 0xff00ff 짝, G는 따로) — 늘렸을 때 칸 무늬가 덜 보이게
  const T3 = (a, m, c) => ((a & 0xff00ff) + ((m & 0xff00ff) << 1) + (c & 0xff00ff)) >>> 2 & 0xff00ff | ((a >>> 8 & 0xff) + ((m >>> 8 & 0xff) << 1) + (c >>> 8 & 0xff)) >>> 2 << 8;
  function tent() {
    for (let r = 0; r < sh; r++) {   // 가로: sm → tmp
      const o = r * sw, e = o + sw - 1;
      tmp[o] = T3(sm[o], sm[o], sm[o + 1]); tmp[e] = T3(sm[e - 1], sm[e], sm[e]);
      for (let i = o + 1; i < e; i++) tmp[i] = T3(sm[i - 1], sm[i], sm[i + 1]);
    }
    for (let r = 0; r < sh; r++) {   // 세로: tmp → sm (줄째로)
      const o = r * sw, u = r ? o - sw : o, d = r < sh - 1 ? o + sw : o;
      for (let c = 0; c < sw; c++) sm[o + c] = T3(tmp[u + c], tmp[o + c], tmp[d + c]);
    }
  }
  function pass() {
    holes.length = 0;
    const lv = LV[(window.DISP && DISP.dof) | 0];
    if (!lv || !want()) { hide(); return; }
    if (!cv && !make()) return;
    sizeFor(lv);
    focus();
    vx = viewX; vy = viewY; ax = vx % F; ay = vy % F;
    // 칸마다 네 픽셀: 열 x0+0·3·1·2 / 줄 y0+0·1·2·3 (보이는 창 밖은 가장자리 픽셀로)
    const X1 = vx + VW - 1, Y1 = vy + VH - 1, cl = (v, a, b) => v < a ? a : v > b ? b : v;
    for (let c = 0; c < sw; c++) { const x = vx - ax + c * F; XA[c] = cl(x, vx, X1); XB[c] = cl(x + 3, vx, X1); XC[c] = cl(x + 1, vx, X1); XD[c] = cl(x + 2, vx, X1); }
    for (let r = 0; r < sh; r++) {
      const y = vy - ay + r * F, o = r * sw, ya = cl(y, vy, Y1) * W, yb = cl(y + 1, vy, Y1) * W, yc = cl(y + 2, vy, Y1) * W, yd = cl(y + 3, vy, Y1) * W;
      for (let c = 0; c < sw; c++) {
        const a = pix[ya + XA[c]], b = pix[yb + XB[c]], d = pix[yc + XC[c]], e = pix[yd + XD[c]];
        sm[o + c] = ((a & 0xff00ff) + (b & 0xff00ff) + (d & 0xff00ff) + (e & 0xff00ff)) >>> 2 & 0xff00ff | ((a >>> 8 & 0xff) + (b >>> 8 & 0xff) + (d >>> 8 & 0xff) + (e >>> 8 & 0xff)) >>> 2 << 8;
      }
    }
    tent();
    // 칸 가운데의 거리² (가로·세로 따로)
    for (let c = 0; c < sw; c++) { const d = (c * F - ax + F / 2 - fx) / S; DXc[c] = Math.min(QM, d * d * Q | 0); }
    for (let r2 = 0; r2 < sh; r2++) { const d = (r2 * F - ay + F / 2 - fy) / (S * YK); DYr[r2] = Math.min(QM, d * d * Q | 0); }
    live = true;
  }
  // 또렷하게 둘 곳 (세상 픽셀 좌표 상자): 데미지 숫자·목표 화살표. 흐린 판에서 그 자리를 비워요 (place)
  function hole(x0, y0, x1, y1) { if (live) holes.push(x0, y0, x1, y1); }
  // 칸 알파를 넣어 올리고, #c와 똑같이 놓기: #c는 100vw×100vh에 object-fit: cover(가운데). 흔들림(kx, ky)·밝기 필터도 같이
  function place(kx, ky) {
    if (!live) return;
    live = false;
    for (let r = 0; r < sh; r++) { const o = r * sw, dy = DYr[r]; for (let c = 0; c < sw; c++) sm[o + c] = sm[o + c] & 0xffffff | AL[DXc[c] + dy] << 24; }
    for (let i = 0; i < holes.length; i += 4) {   // 상자와 둘레 한 칸은 비우고, 그 밖 두 칸은 1/3·2/3로 (네모 창이 도드라지지 않게)
      const c0 = Math.floor((holes[i] - vx + ax) / F) - 1, c1 = Math.floor((holes[i + 2] - vx + ax) / F) + 1;
      const r0 = Math.floor((holes[i + 1] - vy + ay) / F) - 1, r1 = Math.floor((holes[i + 3] - vy + ay) / F) + 1;
      for (let r = Math.max(0, r0 - 2), re = Math.min(sh - 1, r1 + 2); r <= re; r++) for (let c = Math.max(0, c0 - 2), ce = Math.min(sw - 1, c1 + 2); c <= ce; c++) {
        const k = Math.max(c0 - c, c - c1, r0 - r, r - r1, 0), j = r * sw + c;
        sm[j] = sm[j] & 0xffffff | ((sm[j] >>> 24) * k / 3 | 0) << 24;
      }
    }
    g.putImageData(img, 0, 0);
    if (!shown) { cv.style.display = 'block'; shown = true; }
    const sc = Math.max(iw / VW, ih / VH);
    const w = (sw * F * sc).toFixed(2) + 'px', h = (sh * F * sc).toFixed(2) + 'px';
    if (w + h !== cssW) { cssW = w + h; cv.style.width = w; cv.style.height = h; }
    const t = `translate(${((iw - VW * sc) / 2 - ax * sc + (kx || 0)).toFixed(2)}px, ${((ih - VH * sc) / 2 - ay * sc + (ky || 0)).toFixed(2)}px)`;
    if (t !== css) { css = t; cv.style.transform = t; }
    const f = canvas.style.filter || '';
    if (f !== cssF) { cssF = f; cv.style.filter = f; }
  }
  return { pass, hole, place, hide };
})();
