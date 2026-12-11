/* 로딩 화면(12/4에 game.js에서 떼어 냄): 모닥불 띠·글·막대·%·팁. index·train·gallery가 <head>에서 game.js보다 먼저 읽음 → window.LoadFire.
   game.js loadShow(지역을 옮길 때)와 index.html 첫 로딩(boot: 스크립트 약 5MB를 읽고 첫 지도를 굽는 동안 같은 화면)이 같이 씀.
   불꽃은 N장을 가로로 이은 띠(#loadfire 캔버스)에 미리 그려 두고, CSS 애니메이션이 띠를 한 장씩 옆으로 넘김(transform).
   transform 애니메이션은 브라우저 합성 스레드가 돌리니까 generateZone·bake가 메인 스레드를 몇 초씩 붙잡아도 불은 계속 일렁임
   (예전엔 rAF로 매 프레임 그려서 로딩이 멈추면 불도 같이 멈췄음). 띠는 불이 커질 때만 다시 그림.
   steps()는 브라우저에 따라 합성 스레드에서 안 돌 수 있어서, 장마다 같은 값 두 키프레임(선형)으로 한 장씩 끊어 넘김
   (넘기는 틈을 화면 프레임 시각에서 비껴 둠: css() 주석, 12/11 불 깜빡임).
   첫 로딩은 막대도 합성 스레드가 채움(.bootrun: scaleX 애니메이션), 스크립트 하나가 끝날 때마다 %·불 크기·배경을 막대에 맞춤,
   game.js가 다 되면 bootFinish가 지금 막대 자리에서 이어받아 100%까지 채우고 닫음 */
(function () {
  const N = 30, T = 1.25, W = 64, H = 56, PX = 4;
  const $ = id => document.getElementById(id);
  const TIPS = [
    '팁 · 구르기를 하는 동안에는 공격을 맞지 않아요. 바닥에 경고가 보이면 굴러서 피하세요.',
    '팁 · 등불을 켜 두면 쓰러졌을 때 거기서 다시 일어날 수 있어요.',
    '팁 · B(폰은 위쪽 집 버튼)를 한 번 누르면 2초 안에 마을로 돌아가요. 떠난 자리에는 등불 문이 남아요.',
    '팁 · +7부터는 강화에 실패하면 한 단계 내려가요. 보호 주문서가 막아 줘요.',
    '팁 · 한 번 잡은 보스는 등불에서 길을 바꾸기 전까지 다시 나오지 않아요.',
    '팁 · 균열 조각을 모아 광장 균열 입구의 균열 상점에서 확실한 장비를 살 수 있어요.',
    '팁 · 사냥터의 이정표 돌을 셋 깨우면 광장의 균열 입구가 열려요. 끝없이 내려가는 균열 던전이에요.',
    '팁 · 가방의 인형을 누르면 내 캐릭터를 크게 보고 돌려 볼 수 있어요.',
    '팁 · 지역마다 강한 속성이 달라요. 맞는 저항 장비를 챙기세요.',
    '팁 · 엘리트 무리는 잡기 어렵지만 더 좋은 장비를 떨어뜨려요.',
    '이야기 · 광장의 큰 등불이 꺼져 가요. 지역마다 우두머리가 그 불씨 한 조각씩을 삼켰대요.',
    '이야기 · 나루지기 하엘은 게시판의 쪽지를 하루에도 몇 번씩 고쳐 붙여요.',
    '이야기 · 대장장이 툴크의 모루는 할아버지 때부터 쓰던 거래요.',
    '이야기 · 점술사 미미의 구슬 중 하나는 진짜 행운을 가져온다고들 해요.',
    '이야기 · 하늘이 갈라진 밤, 광장 바닥에도 금이 갔대요. 그 금은 아직 아물지 않았어요.',
  ];
  // ---- 첫 로딩(boot) ----
  // 스크립트를 읽고 첫 지도를 굽는 몇 초 동안은 메인 스레드가 멈춰 있어서 JS로는 아무것도 못 움직임.
  // 그래서 막대·%·불 크기·배경 온기를 모두 CSS 애니메이션(transform·opacity만: 합성 스레드)으로 같은 시간표에 맞춰 돌림.
  // 시간표: BOOT_D초 동안 BOOT_A → BOOT_B로 처음엔 빠르게, 갈수록 느리게(bootF). 다 되면 game.js bootFinish가 그 자리에서 이어받음
  const BOOT_D = 10, BOOT_A = .1, BOOT_B = .92, LH = 14;
  const bootF = u => BOOT_A + (BOOT_B - BOOT_A) * (1 - Math.pow(1 - u, 2.2));
  const bootU = p => 1 - Math.pow(1 - (p - BOOT_A) / (BOOT_B - BOOT_A), 1 / 2.2);   // bootF의 역함수
  const FIRES = [[.1, BOOT_A], [.35, .3], [.6, .5], [.85, .72]];   // [불 세기 k, 이 % 부터 보임]
  // 키프레임 자리는 소수 여섯째 자리까지: 셋째 자리로 반올림하면 넘기는 틈(같은 값 두 키프레임 사이)이 정확한 자리에서 비껴서
  // 화면 프레임이 그 틈에 걸리면 두 값의 중간(반쯤 넘어간 장·숫자)이 보였음(12/11 불 깜빡임)
  const pc = u => (Math.min(1, Math.max(0, u)) * 100).toFixed(6) + '%';
  // 값이 뚝뚝 바뀌는 키프레임(steps 대신 같은 값 두 키프레임): vals = [[u, css], …], 첫 u는 0. 넘기는 틈은 4µs(시간표 BOOT_D초 기준)
  const holds = (name, vals) => '@keyframes ' + name + '{' + vals.map(([u, v], i) => { const u2 = i + 1 < vals.length ? vals[i + 1][0] - 4e-6 / BOOT_D : 1; return pc(u) + '{' + v + '}' + pc(u2) + '{' + v + '}'; }).join('') + '}';
  // 부드럽게 바뀌는 키프레임: 시간표를 40칸으로 찍음
  const smooth = (name, fn) => { let kf = ''; for (let i = 0; i <= 40; i++) kf += pc(i / 40) + '{' + fn(bootF(i / 40)) + '}'; return '@keyframes ' + name + '{' + kf + '}'; };
  const bg = k => `radial-gradient(ellipse at 50% 40%, rgb(${42 + k * 40 | 0},${30 + k * 20 | 0},${18 + k * 6 | 0}), #0e0a06)`;
  function bootCss() {
    const run = `${BOOT_D}s linear both`, tens = [], ones = [];
    for (let p = Math.round(BOOT_A * 100); p <= Math.round(BOOT_B * 100); p++) {
      const u = p === Math.round(BOOT_A * 100) ? 0 : bootU(p / 100);
      if (!tens.length || p % 10 === 0) tens.push([u, `transform:translateY(${-(p / 10 | 0) * LH}px)`]);
      ones.push([u, `transform:translateY(${-(p % 10) * LH}px)`]);
    }
    let out =
      // 타이틀(z 90)·폰 버튼보다 위, title.js 디더 막(z 400)보다 아래
      `#loading.boot{z-index:399}` +
      `#loading .lfwarm{position:absolute;inset:0;pointer-events:none;background:${bg(1)};opacity:0}` +
      `#loading.bootrun .lfwarm{will-change:opacity;animation:lfwarm ${run}}` +
      smooth('lfwarm', k => `opacity:${((k - BOOT_A) / (1 - BOOT_A)).toFixed(3)}`) +
      `#loading.bootrun #loadbar{width:100%!important;transform-origin:0 50%;will-change:transform;animation:lfbar ${run}}` +
      smooth('lfbar', k => `transform:scaleX(${k.toFixed(4)})`) +
      `#loadpct .lfdg{display:inline-block;height:${LH}px;line-height:${LH}px;overflow:hidden;vertical-align:top}` +
      `#loadpct .lfdg i{display:block;font-style:normal;will-change:transform}` +
      `#loading.bootrun .lfd10 i{animation:lfd10 ${run}}#loading.bootrun .lfd1 i{animation:lfd1 ${run}}` +
      holds('lfd10', tens) + holds('lfd1', ones) +
      `#loadfirebox{position:relative}#loadfirebox .lff{position:absolute;left:0;top:0;display:block;width:${W * N * PX}px;height:${H * PX}px;image-rendering:pixelated;opacity:0}` +
      `#loading.bootrun #loadfire{opacity:0}` +
      `#loading:not(.bootrun) .lff{display:none}`;
    FIRES.forEach(([, from], i) => {
      const u0 = from <= BOOT_A ? 0 : bootU(from), u1 = i + 1 < FIRES.length ? bootU(FIRES[i + 1][1]) : 1;
      const vals = u0 > 0 ? [[0, 'opacity:0'], [u0, 'opacity:1']] : [[0, 'opacity:1']];
      if (u1 < 1) vals.push([u1, 'opacity:0']);
      out += holds('lfv' + i, vals);
      out += `#loading.bootrun #lff${i}{will-change:opacity;animation:loadfire ${T}s linear infinite,lfv${i} ${run}}`;
    });
    return out;
  }
  function css() {
    // 띠 넘기기(12/11 고침): 예전엔 장 i를 i/N에서 (i+1)/N - 0.001%까지 두고 셋째 자리로 반올림해서, 넘기는 틈(12.5µs)이 장 경계를 덮었음.
    // 합성 스레드는 애니메이션 시작 + n·화면 간격에 값을 재는데 한 장(T/N = 41.67ms)이 60Hz 2.5프레임·120Hz 5프레임·144Hz 6프레임이라
    // 화면 프레임이 장 경계에 딱 맞아떨어지고, 그때 띠가 두 장 사이에 걸려 잘린 장(불이 오른쪽으로 튐)이 초당 4~8번 보였음.
    // → 넘김을 장 경계보다 FD(2ms) 뒤로 옮기고(어느 화면 빈도든 프레임 시각에서 0.5ms 넘게 떨어짐) 틈은 FE(4µs: 크롬은 µs로 반올림)만
    const FD = 2e-3 / T, FE = 4e-6 / T, at = u => (u * 100).toFixed(6) + '%', tx = i => `{transform:translateX(${-i * W * PX}px)}`;
    let kf = '0%' + tx(N - 1);
    for (let i = 0; i < N; i++) kf += at(i / N + FD - FE) + tx(i ? i - 1 : N - 1) + at(i / N + FD) + tx(i);
    kf += '100%' + tx(N - 1);
    return `#loadfirebox{width:${W * PX}px;height:${H * PX}px;overflow:hidden;flex:none}` +
      `#loadfire{display:block;width:${W * N * PX}px;height:${H * PX}px;image-rendering:pixelated;will-change:transform;animation:loadfire ${T}s linear infinite}` +
      `@keyframes loadfire{${kf}}` +
      bootCss();
  }
  // 로딩 화면의 속(불 띠·글·막대·%·팁)을 한 번 만들어 둠
  function ensure() {
    if (!$('loadfirecss')) { const st = document.createElement('style'); st.id = 'loadfirecss'; st.textContent = css(); document.head.appendChild(st); }
    const el = $('loading');
    if (el && !$('loadfire')) el.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:10px"><div id="loadfirebox"><canvas id="loadfire" width="${W * N}" height="${H}"></canvas></div><div id="loadtxt"></div><div style="width:220px;height:8px;background:#1c140c;border:2px solid #4a3220;box-shadow:0 2px 0 #000"><div id="loadbar" style="height:100%;width:0;background:linear-gradient(#ffd27a,#d07a2a)"></div></div><div id="loadpct" style="font-size: 12px; font-family: Galmuri11, sans-serif;color:#c8a878"></div><div id="loadtip" style="max-width:420px;margin-top:8px;font-size: 12px; font-family: Galmuri11, sans-serif;color:#a89070;text-align:center;line-height:1.6"></div></div>`;
    return el;
  }
  // 글·팁을 바꾸고 보이게
  function show(text) {
    const el = ensure();
    $('loadtxt').textContent = text; $('loadtip').textContent = TIPS[Math.random() * TIPS.length | 0]; el.style.display = 'flex';
    return el;
  }
  // 모닥불 한 장(f번째, 한 바퀴 N장)을 띠의 제자리(ox)에 찍음. 세기 k(0~1)에 따라 불씨 몇 개 → 높은 불길
  function frame(D, SW, ox, k, f) {
    const a = f / N * 6.2832;
    const px = (X, Y, r, g, b, al = 255) => { X |= 0; Y |= 0; if (X < 0 || X >= W || Y < 0 || Y >= H) return; const i = (Y * SW + ox + X) * 4; D[i] = r; D[i + 1] = g; D[i + 2] = b; D[i + 3] = al; };
    const rect = (X, Y, w, h, r, g, b) => { for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) px(x, y, r, g, b); };
    // warm glow on the ground, growing with the fire
    for (let y = 36; y < 56; y++) for (let X = 0; X < 64; X++) { const d = Math.hypot((X - 32) / 1.6, y - 46) / (6 + k * 22); if (d < 1 && ((X + y) & 1 || d < .55)) px(X, y, 255, 150 + k * 60, 70, (1 - d) * (.15 + k * .5) * 255); }
    // logs and ring of stones
    for (let i = 0; i < 9; i++) { const b = i / 9 * 6.283, sx = 32 + Math.cos(b) * 14 | 0, sy = 47 + Math.sin(b) * 5 | 0; rect(sx - 2, sy - 1, 4, 3, 70 + k * 60, 64 + k * 40, 60 + k * 20); }
    rect(21, 44, 22, 3, 90, 58, 32); rect(23, 41, 18, 3, 110, 70, 38); rect(21, 46, 22, 1, 58, 36, 18);
    // flame: from a few embers to a tall tongue, flickering (한 바퀴에 일렁임 두 번·흔들림 한 번이라 끝 장이 첫 장으로 이어짐)
    const FH = 3 + k * 26, FW = 3 + k * 9;   // 불길 높이·반폭
    for (let y = 0; y < FH; y++) { const v = y / FH, w = FW * (1 - v * v) * (.8 + .2 * Math.sin(a * 2 + y * .7)), sway = Math.sin(a + y * .3) * v * 2.5;
      for (let X = -w; X <= w; X++) { const e = Math.abs(X) / (w || 1); if (!(e < 1 && (e < .8 || (X + y + f) & 1))) continue;
        if (e < .35 && v < .6) px(32 + X + sway, 42 - y, 255, 244, 200); else if (e < .7 && v < .8) px(32 + X + sway, 42 - y, 255, 194, 58); else px(32 + X + sway, 42 - y, 224, 96, 30); } }
    // sparks rise once it has caught
    for (let i = 0; i < k * 10; i++) { const u = (f / N + i * .137) % 1; if (u < .7) px(32 + Math.sin(i * 7 + a) * 6 * u, 40 - u * (14 + k * 16), 255, 210, 122); else px(32 + Math.sin(i * 7 + a) * 6 * u, 40 - u * (14 + k * 16), 192, 80, 32); }
  }
  // 띠 전체(N장)를 세기 k로 다시 그림. store.img에 ImageData를 기억해 둠
  function strip(k, store, canvas) {
    const c = canvas || $('loadfire'), x = c.getContext('2d'), SW = W * N, img = store.img || (store.img = x.createImageData(SW, H));
    img.data.fill(0);
    for (let f = 0; f < N; f++) frame(img.data, SW, f * W, k, f);
    x.putImageData(img, 0, 0); store.fk = k;
  }
  // 막대·%·배경(불이 클수록 따뜻하게)
  function bar(k, noWidth) {
    if (!noWidth) $('loadbar').style.width = (k * 100).toFixed(0) + '%';
    $('loadpct').textContent = (k * 100 | 0) + '%';
    $('loading').style.background = bg(k);
  }
  // 합성 스레드가 채우고 있는 첫 로딩 막대가 지금 몇인지(0~1)
  function barNow() {
    try { const m = /matrix\(([-\d.e]+)/.exec(getComputedStyle($('loadbar')).transform); if (m) return Math.max(0, Math.min(1, +m[1])); } catch (e) {}
    return .5;
  }
  // index.html 첫 로딩: <body> 맨 앞의 #loading을 띄움. 불은 세기 단계별 띠를 겹쳐 두고(#lff0~3) 시간표대로 하나씩 보임.
  // 끝내는 건 game.js bootFinish(→ bootEnd)
  function boot(text) {
    const el = show(text), B = window.BOOT = { t0: performance.now(), fk: -1 };
    el.classList.add('boot', 'bootrun');
    const box = $('loadfirebox'), warm = document.createElement('div'); warm.className = 'lfwarm'; el.insertBefore(warm, el.firstChild);
    el.lastChild.style.position = 'relative';
    FIRES.forEach(([k], i) => {
      const c = document.createElement('canvas'); c.id = 'lff' + i; c.className = 'lff'; c.width = W * N; c.height = H; box.appendChild(c);
      const st = {}; strip(k, st, c);
    });
    strip(.1, B); bar(BOOT_A, true);
    const dg = (cls, n) => `<span class="lfdg ${cls}"><i>${Array.from({ length: n }, (_, d) => d).join('<br>')}</i></span>`;
    $('loadpct').innerHTML = dg('lfd10', 10) + dg('lfd1', 10) + '%';
    // game.js가 도중에 오류로 멈추면 bootFinish가 안 오니, 페이지를 다 읽은 뒤에도 남아 있으면 그냥 닫음(로딩 화면에 갇히지 않게)
    addEventListener('load', () => { if (window.BOOT === B) { window.BOOT = null; bootEnd(); el.classList.remove('boot'); el.style.display = 'none'; } });
  }
  // 첫 로딩 애니메이션을 멈추고 지금 막대 자리(0~1)를 돌려줌: 덧그린 불 띠·온기 판을 치우고 보통 로딩 화면으로
  function bootEnd() {
    const el = $('loading'), k = barNow();
    el.classList.remove('bootrun');
    el.querySelectorAll('.lff, .lfwarm').forEach(n => n.remove());
    bar(k);
    return k;
  }
  window.LoadFire = { N, T, W, H, PX, TIPS, ensure, show, strip, bar, barNow, boot, bootEnd };
})();
