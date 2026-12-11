/* 로딩 화면(12/4에 game.js에서 떼어 냄): 모닥불 띠·글·막대·%·팁. index·train·gallery가 <head>에서 game.js보다 먼저 읽음 → window.LoadFire.
   game.js loadShow(지역을 옮길 때)와 index.html 첫 로딩(boot: 스크립트 약 5MB를 읽고 첫 지도를 굽는 동안 같은 화면)이 같이 씀.
   불꽃(12/11부터): pixelfx 'Campfire'를 세기 다섯 단계로 미리 구운 그림 loadfire.png(tools/loadfire/bake.mjs: 세기마다 한 바퀴 3초 60장을
   10x6 칸 판에, 세기 판을 위에서 아래로 쌓음)을 세기마다 캔버스 하나(.lfl)에 옮겨 두고, CSS 애니메이션이 판을 한 칸씩 넘김(transform).
   transform 애니메이션은 브라우저 합성 스레드가 돌리니까 generateZone·bake가 메인 스레드를 몇 초씩 붙잡아도 불은 계속 일렁임
   (예전엔 rAF로 매 프레임 그려서 로딩이 멈추면 불도 같이 멈췄음). 불이 커지면 위 세기 캔버스가 위에 겹쳐 나타나고(opacity) 아래 것이 사라짐.
   steps()는 브라우저에 따라 합성 스레드에서 안 돌 수 있어서, 칸마다 같은 값 두 키프레임(선형)으로 한 칸씩 끊어 넘김
   (넘기는 틈을 화면 프레임 시각에서 비껴 둠: css() 주석, 12/11 불 깜빡임).
   첫 로딩은 막대도 합성 스레드가 채움(.bootrun: scaleX 애니메이션), %·불 세기·불빛도 같은 시간표,
   game.js가 다 되면 bootFinish가 지금 막대 자리에서 이어받아 100%까지 채우고 닫음 */
(function () {
  // 구운 불 그림: 한 칸 W x H, 한 바퀴 N칸(T초), 세기 판 하나가 COLS x ROWS 칸, 세기 LEVELS개(tools/loadfire/bake.mjs가 찍을 때 알려 주는 값)
  const FIRE = { W: 88, H: 104, N: 60, COLS: 10, ROWS: 6, T: 3, LEVELS: 5 };
  const { W, H, N, COLS, ROWS, T } = FIRE, NL = FIRE.LEVELS, SW = W * COLS, SH = H * ROWS;
  // 화면에 그림 한 픽셀 = CSS 몇 px인가(PX): 보통 3, 낮은 화면(폰 가로 등)은 2, 큰 화면은 4. 키프레임이 px라 배율마다 따로(lffr2~4)
  const SCALES = [[3, ''], [2, '(max-height:639px),(max-width:419px)'], [4, '(min-height:1100px) and (min-width:1600px)']];
  // 불 세기: 이 몫(막대 0~1)부터 그 세기 판. 첫 로딩·지역 이동 로딩 둘 다
  const LV_AT = [0, .28, .46, .64, .8], levelOf = k => { let i = 0; while (i + 1 < NL && k >= LV_AT[i + 1]) i++; return i; };
  const CF = .35;   // 세기가 바뀔 때 위 판이 나타나는 시간(초). 다 나타난 뒤 아래 판이 같은 시간 동안 사라짐(통나무가 흐려지지 않게)
  // 그림 주소: loadfire.js의 ?v=를 그대로 붙여 Pages에서 예전 그림이 캐시로 남지 않게
  const SRC = 'loadfire.png' + ((((document.currentScript || {}).src || '').match(/\?v=[^&#]*/) || [''])[0]);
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
  // 키프레임 자리는 소수 여섯째 자리까지: 셋째 자리로 반올림하면 넘기는 틈(같은 값 두 키프레임 사이)이 정확한 자리에서 비껴서
  // 화면 프레임이 그 틈에 걸리면 두 값의 중간(반쯤 넘어간 장·숫자)이 보였음(12/11 불 깜빡임)
  const pc = u => (Math.min(1, Math.max(0, u)) * 100).toFixed(6) + '%';
  // 값이 뚝뚝 바뀌는 키프레임(steps 대신 같은 값 두 키프레임): vals = [[u, css], …], 첫 u는 0. 넘기는 틈은 4µs(시간표 BOOT_D초 기준)
  const holds = (name, vals) => '@keyframes ' + name + '{' + vals.map(([u, v], i) => { const u2 = i + 1 < vals.length ? vals[i + 1][0] - 4e-6 / BOOT_D : 1; return pc(u) + '{' + v + '}' + pc(u2) + '{' + v + '}'; }).join('') + '}';
  // 부드럽게 바뀌는 키프레임: 시간표를 40칸으로 찍음
  const smooth = (name, fn) => { let kf = ''; for (let i = 0; i <= 40; i++) kf += pc(i / 40) + '{' + fn(bootF(i / 40)) + '}'; return '@keyframes ' + name + '{' + kf + '}'; };
  // 불빛(12/11): 로딩 화면은 캄캄하게(#000) 시작해서 불이 커질수록 둘레가 밝아짐. 모닥불 둘레에 빛 웅덩이(#lflight 캔버스: 타원 띠 LIGHT_C,
  // 띠 끝은 4x4 바이어 디더로 다음 띠와 섞이고 바깥은 투명, 화면 4px = 1칸 도트)를 깔고 세기 k에 따라 크기(scale)·밝기(opacity)만 바꿈
  // → 첫 로딩도 CSS 애니메이션(합성 스레드)으로 같은 값. 빛은 10%부터 켜져(LIGHT_K0) 100%에서 다 밝음: 처음은 작은 불씨만 보이는 어둠
  const LIGHT_C = [[128, 86, 42], [108, 71, 35], [88, 57, 28], [68, 44, 22], [48, 31, 15], [30, 19, 10], [15, 10, 5]], LIGHT_K0 = .1;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function paintLight(c, LW, LH) {
    c.width = LW; c.height = LH;
    const x = c.getContext('2d'), img = x.createImageData(LW, LH), D = img.data, NB = LIGHT_C.length;
    for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) {
      const b = Math.hypot((i + .5) / LW * 2 - 1, (j + .5) / LH * 2 - 1) * NB; let n = b | 0;
      if ((b - n - .55) / .45 > (BAYER[(j & 3) * 4 + (i & 3)] + .5) / 16) n++;   // 띠의 바깥 45%만 디더
      if (n >= NB) continue;
      const o = (j * LW + i) * 4, cc = LIGHT_C[n]; D[o] = cc[0]; D[o + 1] = cc[1]; D[o + 2] = cc[2]; D[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }
  const lightE = k => Math.min(1, Math.max(0, (k - LIGHT_K0) / (1 - LIGHT_K0)));
  const lightS = e => .22 + .78 * e, lightO = e => e * e * (3 - 2 * e);   // 크기는 고르게, 밝기는 처음·끝을 천천히(smoothstep)
  const lightCss = k => { const e = lightE(k); return `transform:scale(${lightS(e).toFixed(4)});opacity:${lightO(e).toFixed(4)}`; };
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
      `#loading.bootrun #lflight{animation:lflight ${run}}` +
      smooth('lflight', lightCss) +
      `#loading.bootrun #loadbar{width:100%!important;transform-origin:0 50%;will-change:transform;animation:lfbar ${run}}` +
      smooth('lfbar', k => `transform:scaleX(${k.toFixed(4)})`) +
      `#loadpct .lfdg{display:inline-block;height:${LH}px;line-height:${LH}px;overflow:hidden;vertical-align:top}` +
      `#loadpct .lfdg i{display:block;font-style:normal;will-change:transform}` +
      `#loading.bootrun .lfd10 i{animation:lfd10 ${run}}#loading.bootrun .lfd1 i{animation:lfd1 ${run}}` +
      holds('lfd10', tens) + holds('lfd1', ones);
    // 불 세기 판마다 보이는 때: 이 세기가 될 때(u0) CF초 동안 나타나고, 다음 세기가 다 나타난 뒤(u1 + CF) CF초 동안 사라짐
    const cf = CF / BOOT_D, at = i => i === 0 || LV_AT[i] <= BOOT_A ? 0 : bootU(LV_AT[i]);
    for (let i = 0; i < NL; i++) {
      const u0 = at(i), u1 = i + 1 < NL && LV_AT[i + 1] < BOOT_B ? at(i + 1) : 2;
      const pts = u0 > 0 ? [[0, 0], [u0, 0], [u0 + cf, 1]] : [[0, 1]];
      if (u1 < 2) pts.push([u1 + cf, 1], [u1 + 2 * cf, 0]);
      const last = pts[pts.length - 1]; if (last[0] < 1) pts.push([1, last[1]]);   // 끝(100%)도 적어 둠: 빠지면 바탕값(opacity 0)으로 가 버림
      out += '@keyframes lfv' + i + '{' + pts.map(([u, v]) => pc(u) + '{opacity:' + v + '}').join('') + '}';
      for (const [S, mq] of SCALES) out += (mq ? '@media ' + mq + '{' : '') + `#loading.bootrun #lfl${i}{animation:lffr${S} ${T}s linear infinite,lfv${i} ${run}}` + (mq ? '}' : '');
    }
    return out;
  }
  function css() {
    // 칸 넘기기(12/11 고침): 예전엔 장 i를 i/N에서 (i+1)/N - 0.001%까지 두고 셋째 자리로 반올림해서, 넘기는 틈(12.5µs)이 장 경계를 덮었음.
    // 합성 스레드는 애니메이션 시작 + n·화면 간격에 값을 재는데 한 장(예전 41.67ms, 지금 50ms)이 화면 프레임 몇 개로 딱 나뉘어서
    // 화면 프레임이 장 경계에 딱 맞아떨어지고, 그때 띠가 두 장 사이에 걸려 잘린 장(불이 옆으로 튐)이 초당 4~8번 보였음.
    // → 넘김을 장 경계보다 FD(2ms) 뒤로 옮기고(30~240Hz 어느 화면이든 프레임 시각에서 0.4ms 넘게 떨어짐) 틈은 FE(4µs: 크롬은 µs로 반올림)만
    const FD = 2e-3 / T, FE = 4e-6 / T, at = u => (u * 100).toFixed(6) + '%';
    let out = `#loadfirebox{position:relative;overflow:hidden;flex:none}` +
      `#lflight{position:absolute;left:0;top:0;pointer-events:none;image-rendering:pixelated;opacity:0;transform-origin:50% 50%;will-change:transform,opacity}` +
      `#loadfirebox .lfl{position:absolute;left:0;top:0;display:block;image-rendering:pixelated;opacity:0;will-change:transform,opacity}`;
    for (const [S, mq] of SCALES) {
      const tx = i => `{transform:translate(${-(i % COLS) * W * S}px,${-((i / COLS) | 0) * H * S}px)}`;
      let kf = '0%' + tx(N - 1);
      for (let i = 0; i < N; i++) kf += at(i / N + FD - FE) + tx(i ? i - 1 : N - 1) + at(i / N + FD) + tx(i);
      kf += '100%' + tx(N - 1);
      out += `@keyframes lffr${S}{${kf}}` + (mq ? '@media ' + mq + '{' : '') +
        `#loadfirebox{width:${W * S}px;height:${H * S}px}#loadfirebox .lfl{width:${SW * S}px;height:${SH * S}px;animation:lffr${S} ${T}s linear infinite}` + (mq ? '}' : '');
    }
    return out + bootCss();
  }
  // 로딩 화면의 속(불 띠·글·막대·%·팁)을 한 번 만들어 둠
  function ensure() {
    if (!$('loadfirecss')) { const st = document.createElement('style'); st.id = 'loadfirecss'; st.textContent = css(); document.head.appendChild(st); }
    const el = $('loading');
    if (el && !$('loadfirebox')) {
      el.style.background = '#000'; el.style.overflow = 'hidden';
      el.innerHTML = `<canvas id="lflight" width="1" height="1"></canvas><div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:10px"><div id="loadfirebox">${Array.from({ length: NL }, (_, i) => `<canvas class="lfl" id="lfl${i}" width="${SW}" height="${SH}"></canvas>`).join('')}</div><div id="loadtxt"></div><div style="width:220px;height:8px;background:#1c140c;border:2px solid #4a3220;box-shadow:0 2px 0 #000"><div id="loadbar" style="height:100%;width:0;background:linear-gradient(#ffd27a,#d07a2a)"></div></div><div id="loadpct" style="font-size: 12px; font-family: Galmuri11, sans-serif;color:#c8a878"></div><div id="loadtip" style="max-width:420px;margin-top:8px;font-size: 12px; font-family: Galmuri11, sans-serif;color:#a89070;text-align:center;line-height:1.6"></div></div>`;
      // 불 그림은 로딩 화면을 처음 띄울 때 받음(도감처럼 안 띄우는 곳은 안 받음). 다 받기 전엔 불 상자가 비어 있음(캄캄한 화면이라 티 안 남)
      const img = new Image(); img.fetchPriority = 'high';
      img.onload = () => { for (let i = 0; i < NL; i++) $('lfl' + i).getContext('2d').drawImage(img, 0, i * SH, SW, SH, 0, 0, SW, SH); };
      img.src = SRC;
    }
    return el;
  }
  // 글·팁을 바꾸고 보이게
  function show(text) {
    const el = ensure();
    $('loadtxt').textContent = text; $('loadtip').textContent = TIPS[Math.random() * TIPS.length | 0]; el.style.display = 'flex';
    place();
    return el;
  }
  // 빛 웅덩이를 불 상자의 모닥불 자리(상자 가로 가운데·세로 85%: 숯불)에 맞춤: 다 밝을 때 가로 반지름이 화면 긴 변의 .62, 납작하게 .7.
  // 칸은 불 그림 픽셀과 같은 크기(너무 많으면 900칸까지). 보일 때마다·창 크기가 바뀔 때, 칸 수가 바뀌었을 때만 다시 그림
  function place() {
    const el = $('loading'), lt = $('lflight'), b = $('loadfirebox');
    if (!lt || !b || el.style.display === 'none') return;
    const q = el.getBoundingClientRect(), r = b.getBoundingClientRect(), x = r.left - q.left + r.width / 2, y = r.top - q.top + r.height * .85;
    const S = Math.max(1, Math.round(r.width / W)), RX = Math.max(q.width, q.height) * .62;
    const LW = Math.max(2, Math.min(900, Math.round(2 * RX / S))), LH = Math.max(2, Math.round(LW * .7)), cw = Math.max(S, Math.round(2 * RX / LW));
    if (lt.width !== LW || lt.height !== LH) paintLight(lt, LW, LH);
    Object.assign(lt.style, { left: Math.round(x - LW * cw / 2) + 'px', top: Math.round(y - LH * cw / 2) + 'px', width: LW * cw + 'px', height: LH * cw + 'px' });
  }
  addEventListener('resize', place);
  // 불 세기를 k(0~1)에 맞춤: 그 세기 판만 보이게. 세기가 오르면 위 판이 CF초 동안 나타난 뒤 아래 판이 사라지고, 내려가면(새 로딩) 바로.
  // store.fk에 지금 k(game.js LOAD가 언제 다시 부를지 셈)
  let shownLv = -1;
  function strip(k, store) {
    const lv = levelOf(k); if (store) store.fk = k;
    if (lv === shownLv) return;
    const up = lv > shownLv && shownLv >= 0; shownLv = lv;
    for (let i = 0; i < NL; i++) { const c = $('lfl' + i); if (!c) continue;
      c.style.transition = !up ? 'none' : i === lv ? `opacity ${CF}s linear` : `opacity ${CF}s linear ${CF}s`; c.style.opacity = i === lv ? 1 : 0; }
  }
  // 막대·%·불빛(불이 클수록 둘레가 넓고 밝게)
  function bar(k, noWidth) {
    if (!noWidth) $('loadbar').style.width = (k * 100).toFixed(0) + '%';
    $('loadpct').textContent = (k * 100 | 0) + '%';
    const lt = $('lflight'), e = lightE(k);
    if (lt) { lt.style.transform = `scale(${lightS(e).toFixed(4)})`; lt.style.opacity = lightO(e).toFixed(4); }
  }
  // 합성 스레드가 채우고 있는 첫 로딩 막대가 지금 몇인지(0~1).
  // (12/11) 메인 스레드가 내내 스크립트를 읽느라 바쁘면 크롬은 애니메이션 시작 시각을 늦게(끝나기 직전에) 정해서, 계산된 값(getComputedStyle)이
  // 화면은 92%인데 11%쯤으로 나왔음 → 끝날 때 막대가 10%대로 떨어지고 불·불빛이 한 번 꺼졌다 다시 커졌음(헤드리스 재현).
  // 그래서 boot()부터 흐른 시간으로 시간표 값을 셈(bootT0, 첫 화면이 늦게 그려졌어도 몇 % 앞설 뿐), 계산된 값이 더 크면 그것
  let bootT0 = 0;
  function barNow() {
    let k = bootT0 ? bootF(Math.min(1, (performance.now() - bootT0) / 1000 / BOOT_D)) : 0;
    try { const m = /matrix\(([-\d.e]+)/.exec(getComputedStyle($('loadbar')).transform); if (m) k = Math.max(k, +m[1]); } catch (e) {}
    return Math.max(0, Math.min(1, k || .5));
  }
  // index.html 첫 로딩: <body> 맨 앞의 #loading을 띄움. 불 세기 판(#lfl0~4)은 시간표대로 하나씩 보임(lfv 애니메이션).
  // 끝내는 건 game.js bootFinish(→ bootEnd)
  function boot(text) {
    const el = show(text), B = window.BOOT = { t0: bootT0 = performance.now(), fk: -1 };
    el.classList.add('boot', 'bootrun');
    strip(BOOT_A, B); bar(BOOT_A, true);
    const dg = (cls, n) => `<span class="lfdg ${cls}"><i>${Array.from({ length: n }, (_, d) => d).join('<br>')}</i></span>`;
    $('loadpct').innerHTML = dg('lfd10', 10) + dg('lfd1', 10) + '%';
    // game.js가 도중에 오류로 멈추면 bootFinish가 안 오니, 페이지를 다 읽은 뒤에도 남아 있으면 그냥 닫음(로딩 화면에 갇히지 않게)
    addEventListener('load', () => { if (window.BOOT === B) { window.BOOT = null; bootEnd(); el.classList.remove('boot'); el.style.display = 'none'; } });
  }
  // 첫 로딩 애니메이션을 멈추고 지금 막대 자리(0~1)를 돌려줌: 불 세기·막대를 그 자리에 두고 보통 로딩 화면으로
  function bootEnd() {
    const el = $('loading'), k = barNow();
    shownLv = -1; strip(k);
    el.classList.remove('bootrun');
    bar(k);
    return k;
  }
  window.LoadFire = { FIRE, TIPS, ensure, show, strip, bar, barNow, boot, bootEnd };
})();
