'use strict';
/* 모닥불 야영지 (12/2): 캐릭터 만들기 장면.
   밤의 등불 나루 광장, 모닥불 둘레에 여덟 직업(START_WPN 순서)이 저마다 다른 자세로 앉거나 서 있어요.
   고르기(pick): 마우스를 올리면 금빛 테두리와 이름표, 누르면(폰은 탭) 그 사람이 일어나 불 앞으로 걸어 나와 공격을 해 보이고(preview)
   오른쪽에 직업 설명·시작 무기·대표 스킬 셋(도감 스킬 GIF)이 떠요. '이 직업으로' → 꾸미기(custom, game.js의 #creator .cbox).
   game.js가 부르는 것: Camp.open(), Camp.close(), Camp.tick(dt), Camp.draw(), Camp.night(), Camp.camAt(), Camp.key(e), Camp.leave()
   야영지 사람들은 G.player·C·ST를 잠깐 바꿔 끼워 drawHero로 그려요. 앉은 자세는 heroFigure의 pose.hipZ·pose.legs·pose.seat
   12/7 나루터에서 깨어나기: 판은 광장이 아니라 나루터(MAP.camp). 프롤로그 뒤 해질녘, 이 불가 짚자리에서 깨어나고(open('wake'), 하엘이 곁에)
   하엘 이야기 → 디더 막 → 고르기('손이 기억하는 무기'). 무기를 고르면 모험가는 제자리로 돌아가 앉고, 나는 부두 끝에서 강물에 얼굴을 비춰 봐요
   (꾸미기, 물에 비친 모습 drawReflection). 모험 시작이면 불가로 돌아와 잠들고, 아침에 꺼진 모닥불(drawAsh) 옆에서 일어나요(morning) */
(() => {
  if (!document.getElementById('creator')) return;
  const R2 = Math.SQRT2, TAU = Math.PI * 2;
  const ez = t => t * t * (3 - 2 * t);
  // 직업 설명 (START_WPN과 같은 순서). skills: 도감 스킬 GIF가 있는 대표 스킬 셋 (숙련 3 · 6~10 · 궁극기 20)
  const CLS = [
    { kind: 'slash', tag: '한손검', role: '근접 · 균형', diff: 1, lore: '방패와 함께 드는 정석 검술. 돌진해 베고, 둘러싸이면 회전 베기로 쓸어 내요.', skills: ['sl_dash', 'sl_round', 'sl_u_flurry'] },
    { kind: 'cleave', tag: '양손검', role: '근접 · 광역', diff: 2, lore: '느리지만 한 번에 넓게 베는 큰 칼. 뛰어올라 내려찍고, 거신의 일격으로 땅을 가르기도 해요.', skills: ['cl_spin', 'cl_leap', 'cl_u_titan'] },
    { kind: 'smash', tag: '둔기', role: '근접 · 기절', diff: 1, lore: '내려찍어 적을 기절시키는 철퇴. 몸을 단련한 수도사가 땅을 울리고 하늘의 바위를 불러요.', skills: ['sm_quake', 'sm_hammer', 'sm_u_meteor'] },
    { kind: 'thrust', tag: '창', role: '근접 · 긴 사거리', diff: 2, lore: '멀리서 찌르는 긴 창. 뛰어올라 꽂고, 창을 돌려 둘레를 휩쓸어요.', skills: ['th_leap', 'th_twirl', 'th_u_dragon'] },
    { kind: 'stab', tag: '단검', role: '근접 · 빠른 연타', diff: 3, lore: '빠르게 여러 번 찌르는 단검. 그림자를 밟아 적 뒤로 돌아가고, 분신과 함께 난도질해요.', skills: ['st_shadow', 'st_frenzy', 'st_u_clones'] },
    { kind: 'shoot', tag: '활', role: '원거리 · 물리', diff: 2, lore: '멀리서 쏘는 활. 여러 발을 흩뿌리고, 화살비를 내리고, 정령 매를 부려요.', skills: ['bw_multi', 'bw_rain', 'bw_u_hawk'] },
    { kind: 'staff', tag: '지팡이', role: '원거리 · 원소', diff: 2, lore: '원소 탄환을 쏘는 지팡이. 불덩이·연쇄 번개·눈보라로 무리를 한꺼번에 태우고 얼려요.', skills: ['sf_fire', 'sf_chain', 'sf_u_blizzard'] },
    { kind: 'fist', tag: '권갑', role: '근접 · 몸놀림', diff: 3, lore: '파고드는 주먹·발 5연타. 궁극기엔 등 뒤의 금빛 천수 불상이 천 개의 팔로 주먹을 쏟아부어요.', skills: ['fs_flurry', 'fs_tornado', 'fs_u_hundred'] },
  ];
  // 자리: 불을 가운데 둔 화면 좌표 (U 오른쪽, V 화면 아래 = 카메라 쪽, 칸). face: 불(0)~카메라(1) 사이 어디를 볼지
  const SEATS = [
    // 사람 키가 화면에서 겹치지 않게: 뒷줄 넷(V -3)은 U 1.75칸 간격으로 불 양옆에, 앞 양옆 넷(V -.4~2)은 바깥쪽. 불 바로 뒤는 연기가 가려서 비워 둬요
    { U: -1.75, V: -3.0, face: .5 },     // 0 검사: 통나무에 걸터앉아 칼 갈기
    { U: -3.55, V: -3.3, face: .6 },     // 1 대검사: 꽂은 대검에 두 손
    { U: 1.75, V: -3.0, face: .5 },      // 2 수도사: 가부좌
    { U: -5.35, V: -.4, face: .75 },     // 3 창잡이: 창을 세운 파수꾼
    { U: 3.55, V: -3.35, face: .6 },     // 4 도적: 상자 위에서 단검 던지기
    { U: -3.5, V: 1.6, face: .45 },      // 5 사냥꾼: 무릎 꿇고 활시위 당겨 보기
    { U: 3.4, V: 2.0, face: .6 },        // 6 마법사: 지팡이를 짚고 서서 손 위의 원소 불꽃
    { U: 5.3, V: -.3, face: .6 },        // 7 격투가: 허공에 주먹
  ];
  const ORDER = SEATS.map((S, i) => [S.U, i]).sort((a, b) => a[0] - b[0]).map(o => o[1]);   // 화면 왼쪽부터 (←→ 고르기)
  const CAMP = { on: false, F: null, folk: [], phase: 'pick', hover: -1, sel: -1, nightK: 0, nightTo: 0, hideHero: false, leaving: false, off: null, ui: null, fire: null, gifSk: null, flies: [] };
  const W2 = (U, V) => ({ x: CAMP.F.x + (V + U) / R2, y: CAMP.F.y + (V - U) / R2 });
  const CAM_YAW = Math.PI / 4;   // 카메라 쪽(+x +y)
  // 판을 벌일 자리: 마을이면 나루터 모닥불(MAP.camp), 예전 지도(광장)면 큰 등불 남동쪽, 마을이 아니면 주인공 옆
  const campSpot = p => MAP.town && MAP.camp ? { x: MAP.camp.x, y: MAP.camp.y } : MAP.town && MAP.plaza ? { x: MAP.plaza.x + 4.6, y: MAP.plaza.y + 4.4 } : { x: p.x + 1.5, y: p.y + 1.5 };
  // 깨어나는 짚자리: 불 앞 왼쪽 바깥(사냥꾼 뒤), 몸은 화면 오른쪽(불 쪽)을 보고 누워요. 하엘은 머리맡에 무릎 꿇고 앉아 등불을 들어요
  const WAKE_UV = [-6.6, 1.6], WAKE_YAW = -Math.PI / 4 + .25;
  // 부두 끝: 강물이 화면 아래(카메라 쪽)에 오는 자리. 말뚝 사이, 남쪽 가장자리 가까이
  const pierSpot = () => { const P = MAP.pier; return P ? { x: P.x0 + 3.8, y: P.y1 - .22 } : null; };
  const angMix = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const rigOf = (x, y, yaw) => { const fx = Math.cos(yaw), fy = Math.sin(yaw); return (a, b, z) => [x + fx * a - fy * b, y + fy * a + fx * b, z]; };
  const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const ELEM = [[255, 150, 60], [150, 220, 255], [250, 236, 120]];   // 마법사 손 위: 불 → 서리 → 번개

  /* ---------- 자세: 앉은 자리에서 하는 일. pose는 heroFigure로, hold는 무기를 어디에 둘지 ---------- */
  const POSES = [
    // 0 검사: 통나무에 걸터앉아 무릎에 걸친 칼날을 숫돌로 쓸어요
    (s, t, L) => {
      const u = (Math.sin(t * 3.4) + 1) / 2, hilt = L(.3, .4, 1.0), tip = L(.62, -.82, .95), bp = lerp3(hilt, tip, .3 + u * .45);
      s.fxAt = bp; s.fxU = u;
      return { pose: { hipZ: .74, seat: 1, shift: -.06, lean: .44, look: -.25, legs: { R: { at: [.54, .27, .12], n: [1, .2, .55] }, L: { at: [.6, -.25, .12], n: [1, .2, .55] } }, ikR: hilt, ikRW: 1, ikL: [bp[0], bp[1], bp[2] + .08], ikLW: 1 },
        hold: { ref: hilt, tip }, extra: fig => { const d = sub3(tip, hilt), n = Math.hypot(...d) || 1, h = fig.handL, e = [d[0] / n * .08, d[1] / n * .08, d[2] / n * .08]; capsule(sub3(h, e), add3(h, e), .05, .05, () => [112, 114, 122], 'rough'); } };
    },
    // 1 대검사: 땅에 꽂은 대검의 자루 끝에 두 손을 얹고 숨을 골라요
    (s, t, L) => {
      const br = Math.sin(t * 1.7), grip = L(.5, .04, 1.46 + br * .012), tip = L(.6, .04, -.18);
      return { pose: { stance: .4, crouch: .04, lean: .12 + br * .015, look: Math.sin(t * .3) * .45, ikR: grip, ikRW: 1, ikL: L(.5, -.04, 1.6 + br * .012), ikLW: 1 }, hold: { ref: grip, tip } };
    },
    // 2 전투 수도사: 가부좌로 두 손을 배 앞에 모으고 숨을 골라요. 철퇴는 옆 땅에
    (s, t, L) => {
      const br = Math.sin(t * 1.2);
      return { pose: { hipZ: .36, seat: 1, lean: .03 + br * .02, legs: { R: { at: [.3, -.13, .1], n: [.3, 1.4, .25], toe: [.12, -.06, 0] }, L: { at: [.34, .15, .1], n: [.3, 1.4, .25], toe: [.12, .06, 0] } },
        ikR: L(.42, .05, .76 + br * .012), ikRW: 1, ikL: L(.42, -.05, .76 + br * .012), ikLW: 1, look: 0 }, hold: { handle: L(-.25, .75, .07), tip: L(.6, .86, .12) } };
    },
    // 3 창잡이: 창을 세워 쥐고 왼손은 허리에, 어둠 쪽을 천천히 살펴요
    (s, t, L) => {
      const hand = L(.2, .44, 1.4), tip = L(.26, .49, 3.9);   // 긴 창(12/12): 손에서 창끝까지 SP_LEN
      return { pose: { stance: .3, crouch: .03, look: Math.sin(t * .42) * .8, ikR: hand, ikRW: 1, ikL: L(-.06, -.42, 1.34), ikLW: .85 }, hold: { ref: hand, tip, ground: true } };
    },
    // 4 도적: 상자 위에 걸터앉아 단검을 던져 올렸다 받아요
    (s, t, L) => {
      const c = (t / 2.6) % 1, rest = L(.42, .3, 1.66);
      let hand = rest, free = null;
      if (c < .12) hand = L(.42, .3, 1.66 - .16 * Math.sin(c / .12 * Math.PI));
      else if (c < .52) {
        const k = (c - .12) / .4, up = 1.15 * 4 * k * (1 - k), th = k * TAU * 2, ctr = L(.48, .3, 1.72 + up);
        const dir = sub3(L(Math.sin(th) * .4, 0, Math.cos(th) * .4), L(0, 0, 0));
        free = [sub3(ctr, [dir[0] * .3, dir[1] * .3, dir[2] * .3]), add3(ctr, dir)];
        hand = L(.44, .3, 1.7 + .1 * k);
      }
      return { pose: { hipZ: 1.02, seat: 1, lean: .16, look: .1, legs: { R: { at: [.5, .25, .3], n: [1, .1, .2] }, L: { at: [.4, -.2, .48], n: [1, .1, .4] } }, ikR: hand, ikRW: 1, ikL: L(.4, -.25, 1.12), ikLW: 1 },
        hold: free ? { handle: free[0], tip: free[1], away: true } : { ref: rest, tip: L(.5, .3, 2.12) } };
    },
    // 5 사냥꾼: 한쪽 무릎을 꿇고 활을 들어 시위를 당겨 보고, 천천히 놓아요
    (s, t, L) => {
      const c = (t / 3.6) % 1, up = c < .3 ? 0 : c < .48 ? ez((c - .3) / .18) : c < .78 ? 1 : 1 - ez((c - .78) / .22);
      const draw = c < .36 ? 0 : c < .52 ? ez((c - .36) / .16) : c < .78 ? 1 : 1 - ez((c - .78) / .12);
      const bowH = lerp3(L(.4, -.26, 1.32), L(.66, -.08, 1.66), up), strH = lerp3(lerp3(L(.34, .26, 1.06), L(.56, -.02, 1.66), up), L(.08, .12, 1.78), draw);
      return { pose: { hipZ: .8, lean: .12 - up * .06, legs: { R: { at: [-.38, .22, .1], n: [1, 0, -.9], toe: [-.16, 0, -.02] }, L: { at: [.48, -.22, .12], n: [1, 0, .6] } },
        ikL: bowH, ikLW: 1, ikR: strH, ikRW: 1, twist: -.28 * up, look: -.1 * up }, hold: { bow: true, k: draw > .02 ? draw : 0 } };
    },
    // 6 마법사: 오른손엔 지팡이를 짚고, 왼손 위에 원소 불꽃을 띄워 바라봐요 (불 → 서리 → 번개)
    (s, t, L) => {
      const b = Math.sin(t * 2.1) * .03, hand = L(.24, .44, 1.34), palm = L(.48, -.12, 1.58 + b);
      s.orbAt = [palm[0], palm[1], palm[2] + .34 + b]; s.orbC = ELEM[Math.floor(t / 3.2) % 3];
      return { pose: { stance: .24, lean: .02, look: -.45, ikR: hand, ikRW: 1, ikL: palm, ikLW: 1, bendL: 1.2 }, hold: { ref: hand, tip: L(.26, .46, 2.4), ground: true } };
    },
    // 7 격투가: 제자리에서 가볍게 뛰며 잽 · 스트레이트 · 앞차기
    (s, t, L) => {
      const c = (t / 2.8) % 1, bz = Math.abs(Math.sin(t * 6.5)) * .05;
      const gR = L(.34, .2, 1.92), gL = L(.34, -.2, 1.92), pk = (a, w) => c >= a && c < a + w ? Math.sin((c - a) / w * Math.PI) : 0;
      const j = pk(.36, .08), x = pk(.5, .09), kk = pk(.66, .16);
      return { pose: { stance: .46, crouch: .22, lean: .1 - kk * .2, z: kk > 0 ? 0 : bz, twist: -.35 * j + .42 * x, ikR: lerp3(gR, L(.98, .06, 1.96), j), ikRW: 1, ikL: lerp3(gL, L(1.0, -.02, 1.92), x), ikLW: 1,
        kick: kk > 0 ? { side: 1, at: [.98, .2, 1.3], w: kk, out: .2 } : null }, hold: { fist: true } };
    },
  ];
  const STAND = { crouch: .08, lean: 0, stance: .16, shift: 0, look: 0, twist: 0, armR: .3, armL: .08, bendR: .18, bendL: .2, z: 0 };
  // 일어서기: 앉은 자세 → 선 자세 (r 0 → 1). 발 IK·손 IK가 풀리고 엉덩이가 올라와요
  function blendPose(P, r, kind) {
    if (r <= 0) return P;
    const o = { ...P }, e = ez(r);
    for (const k in STAND) o[k] = lerp(P[k] ?? STAND[k], STAND[k], e);
    if (P.hipZ != null) o.hipZ = lerp(P.hipZ, 1.28 - o.crouch * .4, e);
    if (P.legs) o.legs = { R: P.legs.R && { ...P.legs.R, w: 1 - e }, L: P.legs.L && { ...P.legs.L, w: 1 - e } };
    o.ikRW = (P.ikRW || 0) * (1 - e); o.ikLW = (P.ikLW || 0) * (1 - e); o.seat = (P.seat || 0) * (1 - e);
    if (P.kick) o.kick = { ...P.kick, w: P.kick.w * (1 - e) };
    if (kind === 'shoot') { o.ikL = lerp3(P.ikL, o._bowRest, e); o.ikLW = 1; }   // 활은 선 자세에서도 왼손이 활을 앞에 들고 있어요 (drawHero와 같게)
    if (P._hold) {   // 양손검·양손 둔기는 일어서며 두 손이 오른쪽 허리 앞 자루로 (drawHero의 쉬는 자세 HOLD2H와 같게)
      const H = P._hold, B = H.L ? HOLD2H : HOLD_SHLD; o.ikR = lerp3(P.ikR || H.R, H.R, e); o.ikRW = lerp(P.ikRW || 0, 1, e);
      if (H.L) { o.ikL = lerp3(P.ikL || H.L, H.L, e); o.ikLW = lerp(P.ikLW || 0, 1, e); }   // 양손검은 어깨에 걸치고 왼손을 놓아요 (H.L 없음)
      o.twist += B.twist * e; o.look -= B.twist * .6 * e; o.lean += B.lean * e; o.stance += .06 * e;
    }
    return o;
  }

  /* ---------- 사람 만들기 ---------- */
  function makeFolk(i) {
    const S = SEATS[i], at = W2(S.U, S.V), toF = Math.atan2(CAMP.F.y - at.y, CAMP.F.x - at.x), yaw = angMix(toF, CAM_YAW, S.face);
    const c = newCharacter(); c.look = { cls: i, wpn: i, hair: [2, 4, 1, 3, 0, 5, 6, 1][i], style: [0, 1, 3, 1, 2, 0, 2, 1][i], skin: [0, 2, 1, 0, 1, 2, 0, 3][i], cape: 0 };
    c.equip.main = makeItem(START_WPN[i].id, 0, 1);
    const s = { i, x: at.x, y: at.y, yaw, sx: at.x, sy: at.y, syaw: yaw, C: c, ST: null, look: null, rise: 0, state: 'seat', actor: null, t: 0 };
    swap(s, () => { s.ST = computeStats(); });
    swap(s, () => { s.look = heroLook({ x: s.x, y: s.y }); });
    // 나와 설 자리: 불 앞 왼쪽(오른쪽 앞은 훈련소 지붕이 가려요). 불을 돌아 나오게 들르는 곳(via)
    s.stage = W2(-1.8, 3.3);
    s.via = [[[-2.6, -.6]], [[-2.6, -.6]], [[2.7, -.6], [1.5, 2.7]], [[-3.0, 0]], [[2.7, -.6], [1.5, 2.7]], [], [], [[3.2, .2], [1.4, 2.7]]][i].map(([u, v]) => W2(u, v));
    return s;
  }
  // 그 사람의 캐릭터·능력치로 잠깐 바꿔 끼워 f를 부름 (drawHero·heroLook·drawBow가 C·ST를 읽어요)
  function swap(s, f) {
    const C0 = C, ST0 = ST; C = s.C; if (s.ST) ST = s.ST;
    try { return f(); } finally { C = C0; ST = ST0; }
  }

  /* ---------- 소품: 돌로 두른 모닥불 자리, 통나무, 상자, 천막, 깔개 ---------- */
  function drawProps() {
    const F = CAMP.F, t = G.time;
    for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .3, r = .78 + (k % 3) * .03; sphere(F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, .07, .13 + (k % 2) * .03, k % 3 ? [104, 98, 94] : [128, 120, 112], 'rough'); }
    sphere(F.x, F.y, -.02, .55, [40, 30, 26], 'rough');   // 재
    for (const f of CAMP.folk) {
      const kd = f.kind || CLS[f.i].kind, L = rigOf(f.sx, f.sy, f.syaw);
      // 검사(고르기에선 통나무에 앉는 사람 모두)의 통나무 (자리 뒤로 걸쳐 놓음)
      if (kd === 'slash' || f.log) { capsule(L(-.14, -1.05, .25), L(-.14, 1.0, .25), .25, .24, () => [112, 78, 50], 'wood'); for (const b of [-1.05, 1.0]) sphere(...L(-.14, b, .25), .2, [176, 140, 96], 'wood'); capsule(L(-.14, -.3, .44), L(-.1, -.1, .5), .03, .02, () => [86, 120, 60], 'solid'); }
      // 사냥꾼 옆: 짧은 통나무 하나와 화살통
      if (kd === 'shoot') { capsule(L(-.7, -.9, .2), L(-.95, .55, .2), .2, .2, () => [100, 70, 46], 'wood'); capsule(L(-.62, .6, .05), L(-.5, .72, .7), .1, .1, () => [120, 82, 50], 'leather'); for (let k = 0; k < 4; k++) capsule(L(-.5, .72, .7), L(-.48 + k * .03, .74 - k * .03, .92), .02, .02, () => [236, 226, 206], 'solid'); }
      // 도적의 상자 두 개
      if (kd === 'stab') { const fx = Math.cos(f.syaw), fy = Math.sin(f.syaw);
        obb(L(-.08, 0, .38), [fx * .44, fy * .44, 0], [-fy * .44, fx * .44, 0], [0, 0, .38], [132, 98, 60], 'wood');
        for (const z of [.12, .64]) obb(L(-.08, 0, z), [fx * .46, fy * .46, 0], [-fy * .46, fx * .46, 0], [0, 0, .035], [86, 62, 40], 'wood');
        obb(L(.1, -.78, .26), [fx * .27, fy * .27, 0], [-fy * .3, fx * .3, 0], [0, 0, .26], [120, 88, 54], 'wood');
        capsule(L(.15, -.8, .56), L(.15, -.8, .66), .1, .08, () => [90, 110, 120], 'gloss'); }   // 상자 위 물병
    }
    // 천막: 불 너머 오른쪽 뒤. 용마루가 카메라 쪽을 향해 열린 앞면(어두운 속)이 보여요
    { const c = W2(1.55, -5.75), a = CAM_YAW - Math.PI / 2 + .5, L = rigOf(c.x, c.y, a), fx = Math.cos(a), fy = Math.sin(a), bx = -fy, by = fx, RZ = 1.5, HW = .95, HL = 1.05;
      for (const sd of [1, -1]) obb(L(sd * HW / 2, 0, RZ / 2), [fx * HW / 2 * sd, fy * HW / 2 * sd, -RZ / 2 + .01], [bx * HL, by * HL, 0], [fx * .03 * sd, fy * .03 * sd, .02], sd > 0 ? [180, 160, 114] : [150, 130, 92], 'cloth');
      for (let k = 0; k < 6; k++) { const z = (k + .5) / 6 * RZ, hw = HW * (1 - z / RZ) + .02; obb(L(0, -HL + .05, z), [fx * hw, fy * hw, 0], [bx * .03, by * .03, 0], [0, 0, RZ / 12 + .01], [58, 46, 34], 'cloth'); }   // 뒤 박공 (속이 어두워 보이게)
      for (const sd of [1, -1]) capsule(L(0, HL, RZ - .05), L(sd * HW * .78, HL + .12, .1), .06, .1, () => [164, 144, 102], 'cloth');   // 걷어 묶은 앞 자락
      capsule(L(0, -HL, RZ), L(0, HL + .1, RZ), .05, .05, () => WOOD_DARK, 'wood');
      for (const b of [-HL, HL + .08]) capsule(L(0, b, 0), L(0, b, RZ + .15), .045, .04, () => WOOD_DARK, 'wood');
      obb(L(0, HL + .75, .03), [fx * .55, fy * .55, 0], [bx * .45, by * .45, 0], [0, 0, .03], [124, 54, 46], 'cloth'); }   // 깔개
    // 왼쪽 뒤: 말아 둔 깔개와 배낭
    { const c = W2(-5.3, -3.6), L = rigOf(c.x, c.y, CAM_YAW + .6), a = CAM_YAW + .6, fx = Math.cos(a), fy = Math.sin(a);
      capsule(L(0, -.5, .17), L(0, .5, .17), .17, .17, () => [128, 64, 52], 'cloth'); for (const b of [-.28, .28]) capsule(L(0, b, .17), L(0, b + .04, .17), .185, .185, () => [92, 64, 40], 'leather');
      obb(L(-.55, .1, .32), [fx * .2, fy * .2, 0], [-fy * .27, fx * .27, 0], [0, 0, .32], [112, 92, 60], 'leather'); obb(L(-.36, .1, .38), [fx * .05, fy * .05, 0], [-fy * .2, fx * .2, 0], [0, 0, .14], [96, 76, 48], 'leather'); }
    // 불 위 냄비 삼발이
    { const tp = [F.x, F.y, 1.5]; for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + .5; capsule([F.x + Math.cos(a) * .9, F.y + Math.sin(a) * .9, 0], tp, .035, .03, () => WOOD_DARK, 'wood'); }
      capsule(tp, [F.x, F.y, 1.0], .012, .012, () => [60, 56, 60], 'solid'); sphere(F.x, F.y, .86, .2, [58, 54, 60], 'gloss');
      if (Math.random() < .05) G.sparks.push({ x: F.x + (Math.random() - .5) * .2, y: F.y + (Math.random() - .5) * .2, z: 1.05, vx: 0, vy: 0, vz: .5, t: 0, life: 1.2, color: [200, 196, 190], small: true, float: true }); }
    void t;
  }

  /* ---------- 사람 그리기 ---------- */
  const fakeP = s => ({ x: s.x, y: s.y, yaw: s.yaw, gaitK: 0, walk: 0, atkDir: 1 });
  function drawSeated(s) {
    const L = rigOf(s.x, s.y, s.yaw), Q = (s.pf || POSES[s.i])(s, G.time + s.i * 1.7 + (s.ph || 0), L), r = s.rise, kind = s.kind || CLS[s.i].kind;
    if (kind === 'shoot') Q.pose._bowRest = L(.42, -.18, 1.55);
    if (is2hRest(kind)) { const H = hold2h(fakeP(s), Math.cos(s.yaw), Math.sin(s.yaw), kind), R = L(H.f, H.s, H.z), d = H.d, g = H.gap; Q.pose._hold = { R, L: H.one ? null : [R[0] + d[0] * g, R[1] + d[1] * g, R[2] + d[2] * g] }; }
    const pose = blendPose(Q.pose, r, kind);
    const fig = heroFigure(s.x, s.y, s.yaw, pose, s.look), e = ez(r), H = Q.hold, item = s.C.equip.main;
    if (s.shield && r < .3) drawShield(L(.12, -.66, .42), { fx: fig.fx, fy: fig.fy, sx: fig.sx, sy: fig.sy }, s.shield);   // 고르기(12/11): 방패는 통나무 옆에 세워 둬요
    if (!item) return fig;
    if (H.fist) { if (BASES[item.base].kind === 'fist') drawKnuckles(item, fig, true); return fig; }
    if (H.bow) { drawBow(fakeP(s), fig.handL, fig.handR, fig, H.k * (1 - e)); return fig; }
    const hand = fig.handR, rest = weaponTip(fakeP(s), kind, hand, .6 + BASES[item.base].range, null, fig.fx, fig.fy);
    let h0, tip0;
    if (H.handle) { h0 = H.away && r > 0 ? hand : lerp3(H.handle, hand, e); tip0 = H.away && r > 0 ? rest : H.tip; }
    else { h0 = hand; tip0 = add3(hand, sub3(H.tip, H.ref)); }
    const tip = H.handle && !H.away ? lerp3(tip0, rest, e) : r > 0 && !H.handle ? lerp3(tip0, rest, e) : tip0;
    drawHeld(item, h0, tip, fig.fx, fig.fy);
    if (H.ground && r < .5) {   // 땅에 짚은 자루: 손 아래 자루를 땅까지 늘여요 (창·지팡이)
      const d = sub3(tip, h0), n = Math.hypot(...d) || 1, back = kind === 'staff' ? .75 : kind === 'thrust' ? SP_BACK : .7, b = [h0[0] - d[0] / n * back, h0[1] - d[1] / n * back, h0[2] - d[2] / n * back];
      if (b[2] > .05) capsule(b, [b[0] - d[0] / n * (b[2] / Math.max(.2, d[2] / n)), b[1] - d[1] / n * (b[2] / Math.max(.2, d[2] / n)), 0], .045, .045, () => BASES[item.base].shaft || WOOD, 'wood');
    }
    if (Q.extra && r < .3) Q.extra(fig);
    return fig;
  }
  function drawActor(s) {
    const P0 = G.player, over = G.over; G.player = s.actor; G.over = false;
    try { swap(s, () => drawHero()); } catch (err) { /* ignore */ } finally { G.player = P0; G.over = over; }
  }
  function drawFolk(s) {
    if (s.state === 'gone') return;
    if (s.actor) drawActor(s); else swap(s, () => drawSeated(s));
  }

  // 금빛 테두리: 마우스를 올린 사람을 한 번 더 '붙잡아' 그 둘레에 한 픽셀 테
  let outline = null;
  function captureFolk(s) {
    const n0 = pendingShadows.length, cap = [], sp = G.sparks.length; capture = cap;
    try { drawFolk(s); } catch (e) { /* ignore */ } finally { capture = null; pendingShadows.length = n0; G.sparks.length = sp; }
    return cap;
  }

  /* ---------- 강물에 비친 모습 (꾸미기, 부두 끝) ----------
     주인공을 한 번 더 '붙잡아'(capture) 그 픽셀을 발끝 줄을 축으로 뒤집어 물 픽셀(땅 높이 · 강 쪽 · 부두 밖)에만 찍어요.
     물결: 줄마다 옆으로 조금 흔들리고, 아래로 갈수록 성기게(디더) · 어둡고 푸르게 */
  function drawReflection() {
    CAMP.refl = null;
    const p = G.player; if (!p || !MAP.water) return;
    const cap = [], n0 = pendingShadows.length, sp = G.sparks.length; capture = cap;
    try { drawHero(); } catch (e) { /* ignore */ } finally { capture = null; pendingShadows.length = n0; G.sparks.length = sp; }
    if (!cap.length) return;
    const best = new Map();
    for (let n = 0; n < cap.length; n += 4) { const k = cap[n + 1] * W + cap[n], b = best.get(k); if (b === undefined || cap[n + 2] > b) best.set(k, cap[n + 2]); }
    const foot = project(p.x, p.y, 0), fy = Math.round(foot.sy), t = G.time, top = project(p.x, p.y, 2.4).sy, Hh = Math.max(8, foot.sy - top);
    const o0 = project(0, 0, 0), S_ = project(1, 1, 0).sy - o0.sy, sx1 = project(1, -1, 0).sx - o0.sx;   // 땅 픽셀 → 땅 자리: (x+y)/2 · (x−y)/2
    const out = [];
    for (const k of best.keys()) {
      const ix = k % W, iy = (k / W) | 0, ry = 2 * fy - iy + 1;
      if (ry < clipY0 || ry > clipY1) continue;
      const fall = (ry - fy) / Hh;   // 0 발끝 → 1 머리
      const rx = ix + Math.round(Math.sin(ry * .9 + t * 2.6) * (.4 + fall * .8));   // 물결에 흔들림
      if (rx < clipX0 || rx > clipX1) continue;
      const i = ry * W + rx;
      if (!ground[i] || zb[i] !== groundZ[i] || kinds[i] !== KIND_NONE) continue;
      const u = (rx + .5 - o0.sx) / sx1, w = (ry + .5 - o0.sy) / S_, gx = w + u, gy = w - u;   // 강 쪽이고 부두가 아니어야 물
      if (gx > waterLine(gy) || (typeof onPier === 'function' && onPier(gx, gy))) continue;
      if (BAYER[(ry & 3) * 4 + (rx & 3)] < fall * fall * .55 + (Math.sin(ry * 1.7 - t * 3.1) > .9 ? .45 : 0)) continue;   // 물결 사이로 끊김
      out.push(k, i, fall);
    }
    CAMP.refl = out;
  }
  // 밤 패스 뒤에 칠해요: 밤빛을 받은 주인공 픽셀을 그대로 물빛에 섞어(밤 디더에 묻히지 않게)
  function paintReflection() {
    const R = CAMP.refl; if (!R || !R.length) return;
    for (let n = 0; n < R.length; n += 3) {
      const c = pix[R[n]], i = R[n + 1], fall = R[n + 2], c0 = pix[i], m = .86 - fall * .36, L = 26 - fall * 14;
      const r = ((c & 255) + L) * m + (c0 & 255) * (1 - m), g = ((c >> 8 & 255) + L) * m + (c0 >> 8 & 255) * (1 - m), b = ((c >> 16 & 255) + L) * m + (c0 >> 16 & 255) * (1 - m) + 12;
      pix[i] = 0xff000000 | Math.min(255, b) << 16 | Math.min(255, g * .97) << 8 | Math.min(255, r * .88);
    }
    CAMP.refl = null;
  }
  // 아침의 꺼진 모닥불: 돌 둘레·검은 재·타다 남은 장작 셋, 가는 연기 (마을을 떠나기 전까지, game.js draw)
  function drawAsh() {
    const A = G.campAsh; if (!A || !MAP.town) return;
    for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + .3, r = .78 + (k % 3) * .03; sphere(A.x + Math.cos(a) * r, A.y + Math.sin(a) * r, .07, .13 + (k % 2) * .03, k % 3 ? [104, 98, 94] : [128, 120, 112], 'rough'); }
    sphere(A.x, A.y, -.02, .55, [46, 40, 38], 'rough');
    for (const a of [.4, 2.2, 4.1]) capsule([A.x + Math.cos(a) * .42, A.y + Math.sin(a) * .42, .07], [A.x - Math.cos(a) * .05, A.y - Math.sin(a) * .05, .12], .06, .05, () => [58, 44, 36], 'wood');
    sphere(A.x + .05, A.y - .04, .1, .07, [200, 96, 50], 'solid');   // 아직 빨간 숯 하나
    if (Math.random() < .12) G.sparks.push({ x: A.x + (Math.random() - .5) * .3, y: A.y + (Math.random() - .5) * .3, z: .3, vx: .15, vy: -.1, vz: .55 + Math.random() * .3, t: 0, life: 2.2, color: [176, 170, 164], small: true, float: true });
  }

  /* ---------- 매 프레임 ---------- */
  function draw() {
    if (!CAMP.on) return;
    if (CAMP.pier && CAMP.phase === 'custom') drawReflection();
    drawProps();
    outline = null;
    for (const s of CAMP.folk) {
      if ((CAMP.phase === 'select' ? CAMP.folk.indexOf(s) === CAMP.hover : s.i === CAMP.hover && CAMP.phase === 'pick') && s.state !== 'gone') outline = captureFolk(s);
      drawFolk(s);
    }
  }
  function tick(dt) {
    if (!CAMP.on) return;
    CAMP.nightK += clamp(CAMP.nightTo - CAMP.nightK, -dt / 1.1, dt / 1.1);
    // 멈춘 동안(G.paused)에도 불티·이펙트가 움직이게
    for (const s of G.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z = Math.max(0, s.z + s.vz * dt); s.vz -= (s.float ? 0 : 18) * dt; }
    G.sparks = G.sparks.filter(s => s.t < s.life);
    try { updatePfx(dt); } catch (e) { /* ignore */ }
    const F = CAMP.F;
    if (Math.random() < dt * 9) G.sparks.push({ x: F.x + (Math.random() - .5) * .5, y: F.y + (Math.random() - .5) * .5, z: .6, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, vz: 1.4 + Math.random() * 1.2, t: 0, life: .9 + Math.random() * .8, color: Math.random() < .3 ? [255, 220, 140] : [255, 150, 60], small: true, float: true });
    if (!CAMP.fire || !PFX.includes(CAMP.fire)) CAMP.fire = pfx('campfire', F.x, F.y, { z: 0, k: 1.05, life: 1e9 });
    for (const s of CAMP.folk) folkTick(s, dt);
    for (const a of G.arrows) if (a.camp) {
      a.t += dt; a.x += a.dx * a.camp * dt; a.y += a.dy * a.camp * dt;
      if (a.t > .42) { a.dead = true; pfx(a.bolt ? 'mana-burst' : 'hit-spark', a.x, a.y, { z: 1.1, k: a.bolt ? .38 : .8, light: .6, ...(a.bolt ? {} : screenDir(a.x, a.y, Math.atan2(a.dy, a.dx))) }); if (a.bolt) burst(a.x, a.y, 1.1, 8, a.col); }
    }
    if (G.arrows.some(a => a.dead)) G.arrows = G.arrows.filter(a => !a.dead);
    layoutLabels();
  }
  function folkTick(s, dt) {
    s.t += dt; const kd = s.kind || CLS[s.i].kind;
    if (kd === 'slash' && s.state === 'seat' && s.fxAt && s.fxU > .97 && Math.random() < dt * 14) G.sparks.push({ x: s.fxAt[0], y: s.fxAt[1], z: s.fxAt[2] + .05, vx: (Math.random() - .5) * 1.5, vy: (Math.random() - .5) * 1.5, vz: 1 + Math.random(), t: 0, life: .25, color: [255, 236, 180], small: true });   // 숫돌 불똥
    if (kd === 'smash' && s.state === 'seat' && Math.random() < dt * 1.6) { const a = Math.random() * TAU; G.sparks.push({ x: s.x + Math.cos(a) * .5, y: s.y + Math.sin(a) * .5, z: .3, vx: 0, vy: 0, vz: .45, t: 0, life: 1.6, color: [255, 226, 140], small: true, float: true }); }   // 기 모으는 금빛
    if (kd === 'staff' && s.state === 'seat' && s.orbAt && Math.random() < dt * 10) G.sparks.push({ x: s.orbAt[0] + (Math.random() - .5) * .1, y: s.orbAt[1] + (Math.random() - .5) * .1, z: s.orbAt[2], vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, vz: .7, t: 0, life: .5, color: s.orbC, small: true, float: true });
    if (s.state === 'rising') { s.rise = Math.min(1, s.rise + dt / .45); if (s.rise >= 1) toActor(s); }
    else if (s.state === 'sitting') { s.rise = Math.max(0, s.rise - dt / .45); if (s.rise <= 0) s.state = 'seat'; }
    const a = s.actor; if (!a) return;
    if (s.state === 'out' || s.state === 'back') {
      const out = s.state === 'out', end = out ? s.stage : { x: s.sx, y: s.sy }, n = s.via.length, w = out ? s.leg : n - 1 - s.leg, to = s.leg < n ? s.via[w] : end;
      const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), sp = 3.6;
      if (d > (to === end ? .04 : .35)) { const st = Math.min(d, sp * dt); a.yaw = angMix(a.yaw, Math.atan2(dy, dx), Math.min(1, dt * 12)); a.x += dx / d * st; a.y += dy / d * st; gaitAdvance(a, st, sp, dt, 0); a.gaitK = Math.min(1, (a.gaitK || 0) + dt * 8); }
      else if (to !== end) s.leg++;
      else if (s.state === 'out') { s.state = 'demo'; s.demoT = .35; s.combo = 0; }
      else { a.gaitK = 0; a.yaw = angMix(a.yaw, s.syaw, Math.min(1, dt * 10)); if (Math.abs(Math.atan2(Math.sin(a.yaw - s.syaw), Math.cos(a.yaw - s.syaw))) < .05) { s.actor = null; s.x = s.sx; s.y = s.sy; s.yaw = s.syaw; s.state = 'sitting'; s.rise = 1; } }
    }
    if (s.state === 'demo' || s.state === 'held') {
      a.gaitK = Math.max(0, (a.gaitK || 0) - dt * 7);
      a.yaw = angMix(a.yaw, s.stageYaw, Math.min(1, dt * 6));
      if (s.state === 'demo') { s.demoT -= dt; if (s.demoT <= 0 && a.at == null) { if (s.demoLeft != null && s.demoLeft-- <= 0) s.state = 'held'; else { demoSwing(s); s.combo = (s.combo + 1) % 4; s.demoT = s.combo === 0 ? 1.5 : s.demoLeft != null ? .25 : .05; } } }   // 고르기: 두 번 휘두르고 쉬어요
    }
    if (a.at != null && a.act) {
      a.at += dt; a.atk = 1; const A = a.act;
      if (!a.released && a.at >= A.wind) { a.released = true; demoHit(s); }
      if (a.at >= A.wind + A.dur + A.rec) { a.at = null; a.atk = 0; a.act = null; }
    }
    s.x = a.x; s.y = a.y; s.yaw = a.yaw;
  }
  function toActor(s) {
    swap(s, () => { s.actor = newPlayer([s.x, s.y]); });
    Object.assign(s.actor, { yaw: s.yaw, gaitK: 0, walk: 0 });
    s.state = 'out'; s.rise = 1; s.leg = 0;
    s.stageYaw = CAMP.phase === 'select' ? CAM_YAW - .3 : CAM_YAW - .55;   // 카메라 쪽 오른 아래를 보고 휘둘러요 (3/4 모습)
  }
  // 공격 해 보이기: 셋은 평타, 넷째는 쉬어요 (주먹은 잽 · 스트레이트 · 훅)
  function demoSwing(s) {
    if (s.combo === 3) return;
    const a = s.actor, kind = s.kind || CLS[s.i].kind, K = KINDS[kind];
    a.act = { wind: K.wind * 1.25, dur: K.dur * 1.25, rec: K.rec * 1.25, kind };
    if (kind === 'fist') { a.act.hand = s.combo === 1 ? -1 : 1; if (s.combo === 2) a.act.hook = true; }
    a.at = 0; a.atk = 1; a.released = false; a.hitSet = new Set(); a.atkDir = -(a.atkDir || 1);
  }
  function demoHit(s) {
    const a = s.actor, kind = s.kind || CLS[s.i].kind, fx = Math.cos(a.yaw), fy = Math.sin(a.yaw), main = s.C.equip.main, reach = .6 + (main ? BASES[main.base].range : .4);
    sound(kind === 'shoot' ? 'bow' : kind === 'staff' ? 'orb' : kind === 'fist' ? 'punch' : kind === 'cleave' || kind === 'smash' ? 'heavy' : 'swish', .55);
    // 근접은 칼자국(drawHero)에 칼끝 불꽃만 (평타 큰 효과 heavy-cleave·blunt-hit은 이 확대에선 흰 빛 덩이로 화면을 덮어요)
    if (SWING_FX[kind] || kind === 'fist') pfx('hit-spark', a.x + fx * (kind === 'fist' ? .9 : reach * .8), a.y + fy * (kind === 'fist' ? .9 : reach * .8), { z: kind === 'fist' ? 1.3 : .9, ...screenDir(a.x, a.y, a.yaw), k: .8, light: .8 });
    else {   // 활·지팡이: 화살·원소 구슬을 쏘아 보내요 (G.arrows에 camp 표시, 움직임은 tick에서)
      if (!main) return;
      const o = { x: a.x + fx * .7, y: a.y + fy * .7, dx: fx, dy: fy, sx: a.x, sy: a.y, item: main, t: 0, camp: kind === 'staff' ? 9 : 15 };
      if (kind === 'staff') Object.assign(o, { bolt: true, col: ELEM[(s.combo - 1 + 3) % 3], r: .14 });
      G.arrows.push(o);
    }
  }

  /* ---------- 밤: 모닥불 빛 밖은 어두운 남빛, 빛 안은 따뜻하게 (4x4 디더로 단계) ---------- */
  const NL = 7, COEF = [];
  for (let k = 0; k < NL; k++) {
    const t = Math.pow(k / (NL - 1), 1.15);
    COEF.push([lerp(.15, 1.1, t), lerp(.19, .98, t), lerp(.3, .8, t), lerp(.05, 0, t), lerp(.07, 0, t), lerp(.13, 0, t), lerp(3, 12, t), lerp(5, 3, t), lerp(15, 0, t)]);
  }
  let LR = null; const act = [];
  function night() {
    if (!CAMP.on || CAMP.nightK <= .001) return;
    const k = CAMP.nightK, t = G.time, lights = [];
    const lp = (x, y, z, r, p) => { const q = project(x, y, z); lights.push([q.sx, q.sy, 1 / (r * r), p]); };
    const fl = 1 + Math.sin(t * 11) * .035 + Math.sin(t * 23.7) * .02;
    lp(CAMP.F.x, CAMP.F.y, .6, 118 * fl, 1);
    const orbs = CAMP.folk.filter(m => m.state === 'seat' && m.orbAt && (m.kind || CLS[m.i].kind) === 'staff'); for (const m of orbs) lp(m.orbAt[0], m.orbAt[1], m.orbAt[2], 26, .9);
    const sel = CAMP.folk[CAMP.sel]; if (sel && CAMP.phase !== 'pick') lp(sel.x, sel.y, 1.2, 46, .85);
    if (CAMP.phase === 'custom' && G.player) lp(G.player.x, G.player.y, 1.2, 46, .85);
    if (G.haelAt && G.haelAt.lamp) lp(...G.haelAt.lamp, 40, .9);   // 깨어날 때 머리맡 하엘의 손등불 (town.js drawNpcs)
    if (MAP.pier && (CAMP.pier || CAMP.phase === 'wake')) lp(MAP.pier.x0 + .65, MAP.pier.y0 - .1, 1.85, 44, .8);   // 부두 끝 등
    if (MAP.beacon) lp(MAP.beacon.x, MAP.beacon.y, 3, 70, .75);
    MAP.lanterns.forEach((l, i) => { if (G.lit[i]) lp(l.x + .3, l.y - .3, 1, 34, .7); });
    const x0 = Math.max(0, viewX), x1 = Math.min(W - 1, viewX + VW - 1), y0 = Math.max(0, viewY), y1 = Math.min(H - 1, viewY + VH - 1), N = NL - 1;
    // 빛 세기는 4x2 픽셀마다 한 번 (부드러워서 티 안 남), 줄마다 닿는 빛만
    const cols = ((x1 - x0) >> 2) + 2; if (!LR || LR.length < cols) LR = new Float32Array(cols + 16);
    for (let y = y0; y <= y1; y++) {
      const row = y * W, bq = (y & 3) * 4;
      if (!(y & 1) || y === y0) {
        act.length = 0;
        for (const L of lights) { const dy = (y - L[1]) * 1.55, d = dy * dy; if (d * L[2] < 1) act.push(L, d); }
        for (let c = 0; c < cols; c++) {
          const x = x0 + c * 4 + 2; let lit = 0;
          for (let n = 0; n < act.length; n += 2) { const L = act[n], dx = x - L[0], d2 = (dx * dx + act[n + 1]) * L[2]; if (d2 < 1) { const v = (1 - d2) * (1 - d2 * .35) * L[3]; if (v > lit) lit = v; } }
          LR[c] = lit;
        }
      }
      for (let x = x0; x <= x1; x++) {
        const lit = LR[(x - x0) >> 2];
        const L2 = 1 - k * (1 - lit), lv = Math.min(N, Math.floor(L2 * N + BAYER[bq + (x & 3)]));
        if (lv >= N && k >= 1 && lit >= .999) continue;
        const i = row + x, c = pix[i], r = c & 255, g = c >> 8 & 255, b = c >> 16 & 255, lum = (r + g + b) * .3333, K = COEF[lv];
        const R = r * K[0] + lum * K[3] + K[6], G2 = g * K[1] + lum * K[4] + K[7], B = b * K[2] + lum * K[5] + K[8];
        pix[i] = 0xff000000 | (B > 255 ? 255 : B) << 16 | (G2 > 255 ? 255 : G2) << 8 | (R > 255 ? 255 : R);
      }
    }
    // 밤 위에 그리는 것: 강물에 비친 모습, 마우스를 올린 사람 테두리, 마법사 손 위 불꽃, 반딧불
    paintReflection();
    if (outline && outline.length) {
      const set = new Set(); for (let n = 0; n < outline.length; n += 4) set.add(outline[n + 1] * W + outline[n]);
      const gold = rgb(255, 214, 120), pts = [];
      for (const key of set) for (const o of [1, -1, W, -W]) if (!set.has(key + o)) { const kk = key + o; pts.push([kk % W, (kk / W) | 0]); }
      drawDots(pts, gold);
    }
    for (const m of orbs) {
      const q = project(...m.orbAt), c = m.orbC, R = fxRamp(c), pts = [[], [], []];
      for (let n = 0; n < 16; n++) { const u = (t * 2.2 + n * .37) % 1, a = n * 2.4 + t * 3, rr = (1 - u) * 2.6, h = u * 7; pts[u < .3 ? 2 : u < .6 ? 1 : 0].push([Math.round(q.sx + Math.cos(a) * rr), Math.round(q.sy + Math.sin(a) * rr * .6 - h)]); }
      drawDots(pts[0], R[3]); drawDots(pts[1], R[5]); drawDots(pts[2], R[6]);
      drawDots([[q.sx | 0, q.sy | 0], [(q.sx | 0) + 1, q.sy | 0], [q.sx | 0, (q.sy | 0) - 1], [(q.sx | 0) + 1, (q.sy | 0) - 1]], rgb(255, 255, 240));
    }
    for (const f of CAMP.flies) {
      const x = CAMP.F.x + f.r * Math.cos(f.a + t * f.w), y = CAMP.F.y + f.r * Math.sin(f.a + t * f.w), z = 1.4 + Math.sin(t * f.w * 3 + f.a) * .8;
      if (Math.sin(t * 2.3 + f.a * 5) < .1) continue;
      const q = project(x, y, z); drawDots([[q.sx | 0, q.sy | 0]], rgb(255, 226, 150));
    }
  }

  /* ---------- 카메라 ----------
     화면 확대(#stage CSS scale)는 12/7에 뺐어요: 정수배가 아니라(3~4.3배) 도트가 고르지 않게 깨져서. 대신 장면 해상도를 반으로 해 정확히 2배(applyView),
     미리보기·꾸미기에서 사람을 화면 왼쪽(오른쪽은 설명 창)에 두는 건 카메라를 옮겨서 해요(CAMP.off, 장면 픽셀) */
  function focus() {
    if (CAMP.phase === 'pick') { const c = W2(0, -1.2); return [c.x, c.y, 1.15]; }
    if (CAMP.phase === 'select') { const c = W2(-.4, -1.3); return [c.x, c.y, 1.1]; }
    if (CAMP.phase === 'wake' && G.player) { const p = G.player, F = CAMP.F; return [p.x * .55 + F.x * .45, p.y * .55 + F.y * .45, .9]; }   // 깨어나기: 나와 불·모험가들이 한 화면에
    const s = CAMP.folk[CAMP.sel], p = CAMP.phase === 'custom' && G.player ? G.player : s ? (s.actor || s) : null;
    return p ? [p.x, p.y, 1.3] : [CAMP.F.x, CAMP.F.y, 1];
  }
  function camAt() {
    if (!CAMP.on) return null; const [x, y, z] = focus(), q = project(x, y, z), o = CAMP.leaving ? null : CAMP.off;
    return o ? { sx: q.sx + o[0], sy: q.sy + o[1] } : q;
  }
  // 2배 확대(12/7): 화면을 CSS로 늘리지 않고 장면 해상도를 반으로(engine setViewSize) — 장면 1픽셀 = 기기 픽셀 2k개(정수)라 도트가 안 깨져요.
  // 보이는 가운데는 그대로 두고(G.cam 보정), 닫으면(close) 게임 해상도(메뉴 DISP.scale)로 돌아가요. 창 크기가 바뀌면 menu.js applyScale도 여기로(relayout)
  const CAMP_ZOOM = 2, SEL_ZOOM = 2.5;   // 고르기(12/11)는 셋만 앉아 있어서 더 가까이
  function applyView(on) {
    if (typeof window.ppView !== 'function' || typeof setViewSize !== 'function') return;
    const base = ppView(window.DISP ? DISP.scale : undefined), v = on ? ppView(Math.round(base.k * (CAMP.phase === 'select' ? SEL_ZOOM : CAMP_ZOOM))) : base, w0 = VW, h0 = VH;
    if (setViewSize(v.w, v.h) && G.cam) { G.cam[0] += (w0 - VW) / 2; G.cam[1] += (h0 - VH) / 2; setView(G.cam[0], G.cam[1]); }
  }
  function layout() {
    const st = document.getElementById('stage'); if (!st || !CAMP.on) return;
    st.style.transform = ''; st.style.transition = ''; applyView(true);
    const vw = innerWidth, vh = innerHeight, narrow = vw < 760 || vh < 480, M = mapper();
    let tx = 0, ty = 0;   // 보일 자리를 화면 가운데에서 이만큼(화면 픽셀) 옮겨요
    if (CAMP.phase === 'pick') ty = vh * .03;
    else if (CAMP.phase === 'select') { tx = -vw * (narrow ? .17 : .14); ty = vh * .05; }
    else if (CAMP.phase !== 'wake') { tx = -vw * (narrow ? .25 : .2); ty = vh * .06; }
    CAMP.off = [-tx / M.c, -ty / M.c];
  }

  /* ---------- 화면 좌표 ↔ 장면 좌표 (#c는 object-fit: cover) ---------- */
  function mapper() {
    const cv = document.getElementById('c'), r = cv.getBoundingClientRect(), c = Math.max(r.width / VW, r.height / VH);
    return { c, ox: r.left + (r.width - VW * c) / 2, oy: r.top + (r.height - VH * c) / 2 };
  }
  const toClient = (M, sx, sy) => [M.ox + (sx - viewX) * M.c, M.oy + (sy - viewY) * M.c];
  const toScene = (M, cx, cy) => [(cx - M.ox) / M.c + viewX, (cy - M.oy) / M.c + viewY];
  const topZ = s => s.actor ? 2.75 : s.tz || [1.95, 2.7, 1.55, 4.05, 2.6, 2.05, 2.6, 2.55][s.i];   // 머리나 세운 무기 끝
  function pickAt(cx, cy) {
    const M = mapper(), [sx, sy] = toScene(M, cx, cy);
    let best = -1, bd = 1e9;
    for (const s of CAMP.folk) {
      if (s.state === 'gone') continue;
      const f = project(s.x, s.y, (s.kind || CLS[s.i].kind) === 'stab' && !s.actor ? .75 : 0), h = project(s.x, s.y, topZ(s));
      if (sx < f.sx - 11 || sx > f.sx + 11 || sy < h.sy - 4 || sy > f.sy + 4) continue;
      const d = Math.abs(sx - f.sx) + Math.abs(sy - (f.sy + h.sy) / 2) * .5 - (s.x + s.y) * .01;
      if (d < bd) { bd = d; best = CAMP.folk.indexOf(s); }
    }
    return best;
  }

  /* ---------- 화면 (이름표·직업 설명) ---------- */
  function buildUI() {
    if (CAMP.ui) return CAMP.ui;
    const root = document.getElementById('creator'), ui = document.createElement('div'); ui.id = 'campui';
    ui.innerHTML = `<div class="chead"><h2>손이 기억하는 무기</h2><p>불가의 모험가들이 저마다 무기를 손질하고 있어요 · 손에 익은 무기를 골라 보세요</p></div>
<div class="clabels"></div>
<div class="cinfo"><div class="cnav"><button type="button" class="cnb" data-nav="-1" aria-label="이전 직업">◀</button><div class="cnm"><b></b><small></small></div><button type="button" class="cnb" data-nav="1" aria-label="다음 직업">▶</button></div>
<div class="crule"><i></i><em>◆</em><i></i></div><p class="clore"></p><div class="cwpn"></div><div class="cdiff"></div>
<div class="cskh">대표 스킬</div><div class="csks"></div><div class="cgif"><img alt=""><p></p></div>
<div class="cbtns cact"><button type="button" class="cbk">◂ 다른 무기</button><button type="button" class="cgo go">이 무기로 ▸</button></div></div>
<div class="cfoot"><button type="button" class="osm ctitle">◂ 처음으로</button><span class="chint"></span></div>`;
    root.appendChild(ui);
    const lab = ui.querySelector('.clabels');
    CAMP.labels = START_WPN.map((w, i) => { const d = document.createElement('div'); d.className = 'clab'; d.innerHTML = `<b>${w.n}</b><small>${CLS[i].tag}</small>`; lab.appendChild(d); return d; });
    ui.querySelector('.cbk').addEventListener('click', ev => { ev.stopPropagation(); toPick(); });
    ui.querySelector('.cgo').addEventListener('click', ev => { ev.stopPropagation(); toCustom(); });
    ui.querySelector('.ctitle').addEventListener('click', ev => { ev.stopPropagation(); document.getElementById('cback').click(); });
    for (const b of ui.querySelectorAll('.cnb')) b.addEventListener('click', ev => { ev.stopPropagation(); select(ORDER[(ORDER.indexOf(CAMP.sel) + +b.dataset.nav + 8) % 8]); });
    ui.querySelector('.csks').addEventListener('click', ev => { const b = ev.target.closest('[data-sk]'); if (b) { ev.stopPropagation(); showGif(b.dataset.sk); } });
    // 장면 누르기: 이름표·빈 곳 어디든 (단추·창 안은 빼고)
    const scene = ev => !ev.target.closest('button, input, .cinfo, .cbox, .chead h2');
    root.addEventListener('pointermove', ev => { if (!CAMP.on || CAMP.phase !== 'pick' || ev.pointerType === 'touch') return; const i = scene(ev) ? pickAt(ev.clientX, ev.clientY) : -1; if (i !== CAMP.hover) { CAMP.hover = i; root.style.cursor = i >= 0 ? 'pointer' : ''; if (i >= 0) sound('sk_tick', .3); } });
    root.addEventListener('pointerleave', () => { CAMP.hover = -1; });
    root.addEventListener('click', ev => {
      if (!CAMP.on || CAMP.busy || !scene(ev)) return;
      const i = pickAt(ev.clientX, ev.clientY);
      if (i >= 0 && (CAMP.phase === 'pick' || CAMP.phase === 'preview')) { if (i !== CAMP.sel || CAMP.phase === 'pick') select(i); }
      else if (CAMP.phase === 'preview' && i < 0 && ev.clientX < innerWidth * .55) toPick();
    });
    addEventListener('resize', () => { if (CAMP.on) { layout(); if (window.fitSoon) fitSoon(); } });
    CAMP.ui = ui; return ui;
  }
  function layoutLabels() {
    if (!CAMP.ui && CAMP.phase !== 'select') return;
    const M = mapper(), show = CAMP.phase === 'pick' || CAMP.phase === 'select', put = [];
    for (const s of CAMP.folk) {
      const d = s.lab || (CAMP.labels && CAMP.labels[s.i]); if (!d) continue;
      if (!show || s.state === 'gone') { d.style.display = 'none'; continue; }
      const q = project(s.x, s.y, topZ(s) + .25), [cx, cy] = toClient(M, q.sx, q.sy);
      if (d.style.display) d.style.display = '';
      if (!d._w) { d._w = d.offsetWidth; d._h = d.offsetHeight; }   // 글이 안 바뀌어서 크기는 한 번만 재요
      put.push({ d, cx: cx | 0, cy: cy | 0, y: cy | 0 });
      d.classList.toggle('on', CAMP.phase === 'select' ? CAMP.folk.indexOf(s) === CAMP.hover || CAMP.folk.indexOf(s) === CAMP.sel : s.i === CAMP.hover);
    }
    // 사람들이 화면에서 가까워 이름표가 겹칠 수 있어요: 아래쪽(앞) 사람 것부터 제자리, 겹치는 건 그 위로 올려 쌓아요
    put.sort((a, b) => b.cy - a.cy);
    for (let i = 0; i < put.length; i++) {
      const a = put[i];
      for (let n = 0, moved = true; moved && n < 12; n++) {
        moved = false;
        for (let j = 0; j < i; j++) {
          const b = put[j];
          if (Math.abs(a.cx - b.cx) < (a.d._w + b.d._w) / 2 + 3 && a.y > b.y - b.d._h - 2 && a.y - a.d._h < b.y + 2) { a.y = b.y - b.d._h - 2; moved = true; }
        }
      }
    }
    for (const a of put) a.d.style.transform = `translate(${a.cx}px, ${a.y}px) translate(-50%, -100%)`;
  }
  function setPhase(ph) {
    CAMP.phase = ph; const root = document.getElementById('creator');
    root.classList.remove('cpick', 'cpreview', 'ccustom'); root.classList.add('c' + ph);
    if (ph !== 'pick') CAMP.hover = -1;
    root.style.cursor = '';
    const h2 = root.querySelector('.cbox h2'); if (h2) { if (!h2.dataset.t0) h2.dataset.t0 = h2.textContent; h2.textContent = ph === 'custom' && CAMP.pier ? '강물에 비친 얼굴' : h2.dataset.t0; }   // 나루터 끝에서 강물을 내려다보며 꾸미기
    const hint = CAMP.ui && CAMP.ui.querySelector('.chint');
    if (hint) hint.textContent = document.documentElement.classList.contains('touch') ? '모험가를 누르면 무기를 보여 줘요' : '모험가에게 마우스를 올리고 눌러 보세요 · ←→ 고르기 · Enter';
    layout(); if (window.fitSoon) fitSoon();
  }
  function fillInfo(i) {
    const ui = CAMP.ui, c = CLS[i], w = START_WPN[i], b = BASES[w.id];
    ui.querySelector('.cnm b').textContent = w.n; ui.querySelector('.cnm small').textContent = `${c.tag} · ${c.role}`;
    ui.querySelector('.clore').textContent = c.lore;
    ui.querySelector('.cwpn').innerHTML = `<img src="${iconURL(w.id)}" alt=""><span><small>시작 무기</small><b>${b.name}</b></span><span><small>주 능력치</small><b>${b.stat || '힘'}</b></span>`;
    ui.querySelector('.cdiff').innerHTML = `<small>다루기</small>${[1, 2, 3].map(n => `<i class="${n <= c.diff ? 'on' : ''}"></i>`).join('')}<em>${['', '쉬움', '보통', '어려움'][c.diff]}</em>`;
    ui.querySelector('.csks').innerHTML = c.skills.map(id => { const sk = SKILLS[id]; return `<button type="button" class="csk" data-sk="${id}" style="--rc:${ROLE_C[sk.role] || '#e8c870'}"><img src="${skillIconURL(id)}" alt=""><span><b>${sk.name}</b><small>${sk.tier >= 20 ? '궁극기' : '숙련 ' + sk.tier} · ${sk.role}</small></span></button>`; }).join('');
    showGif(c.skills[0]);
  }
  function showGif(id) {
    const ui = CAMP.ui, sk = SKILLS[id]; if (!sk) return; CAMP.gifSk = id;
    for (const b of ui.querySelectorAll('.csk')) b.classList.toggle('on', b.dataset.sk === id);
    const img = ui.querySelector('.cgif img'); img.src = `gallery-skills/${id}.gif`; img.alt = sk.name;
    let d = ''; try { d = typeof sk.d === 'function' ? sk.d(1) : sk.d || ''; } catch (e) { d = ''; }
    ui.querySelector('.cgif p').textContent = d;
  }

  /* ---------- 단계 ---------- */
  function select(i) {
    if (i < 0 || i > 7) return;
    const prev = CAMP.folk[CAMP.sel];
    if (prev && prev.i !== i) sendBack(prev);
    CAMP.sel = i; const s = CAMP.folk[i];
    if (s.state === 'seat' || s.state === 'sitting') s.state = 'rising';
    else if (s.state === 'back') { s.state = 'out'; s.leg = 0; }
    sound('equip', .6);
    fillInfo(i); setPhase('preview');
  }
  function sendBack(s) {
    if (s.actor) { s.state = 'back'; s.leg = 0; s.actor.at = null; s.actor.atk = 0; s.actor.act = null; }
    else if (s.state === 'rising') s.state = 'sitting';
  }
  function toPick() {
    const s = CAMP.folk[CAMP.sel]; if (s) sendBack(s);
    CAMP.sel = -1; setPhase('pick');
  }
  // 이 무기로: 모험가는 제자리로 돌아가 앉고, 나는 부두 끝으로(디더 막 뒤에서) — 강물에 얼굴을 비춰 보며 꾸미기
  function toCustom() {
    const s = CAMP.folk[CAMP.sel]; if (!s || CAMP.busy) return;
    const pier = MAP.town && pierSpot(), go = () => {
      CAMP.busy = false;
      if (pier) { s.actor = null; s.x = s.sx; s.y = s.sy; s.yaw = s.syaw; s.state = 'seat'; s.rise = 0; CAMP.pier = true; }
      else { if (!s.actor) { s.rise = 1; toActor(s); } const a = s.actor; if (s.state === 'out') { a.x = s.stage.x; a.y = s.stage.y; } s.state = 'gone'; }
      const at = pier || s.stage;
      if (window.creatorUse) window.creatorUse(s.i, at.x, at.y, pier ? CAM_YAW + .35 : s.stageYaw);
      CAMP.hideHero = false; setPhase('custom'); G.cam = null;
    };
    if (pier && window.TitleFx && TitleFx.veil) { CAMP.busy = true; sound('equip', .6); TitleFx.veil(go); } else go();
  }
  // 꾸미기에서 '뒤로': 내 캐릭터는 숨기고 그 직업 사람이 다시 그 자리에
  function backToPreview() {
    const s = CAMP.folk[CAMP.sel]; if (!s) return toPick();
    if (CAMP.busy) return;
    const go = () => {
      CAMP.busy = false; const was = CAMP.pier; CAMP.pier = false;
      s.state = 'held'; swap(s, () => { s.actor = newPlayer([s.stage.x, s.stage.y]); }); Object.assign(s.actor, { yaw: G.player && !was ? G.player.yaw : s.stageYaw });
      s.state = 'demo'; s.demoT = .6; s.combo = 0;
      CAMP.hideHero = true; setPhase('preview'); G.cam = null;
    };
    if (CAMP.pier && window.TitleFx && TitleFx.veil) { CAMP.busy = true; TitleFx.veil(go); } else go();
  }

  /* ---------- 열기·닫기 ---------- */
  // mode 'wake': 프롤로그 뒤 해질녘, 불가 짚자리에서 깨어나는 동안(고르기 화면 없이 사람·불·어스름만). 그 뒤 open()이면 판은 그대로 고르기로
  function open(mode) {
    const p = G.player; if (!p) return;
    const wake = mode === 'wake', fromWake = !wake && CAMP.on && CAMP.phase === 'wake';
    if (!fromWake) {
      CAMP.F = campSpot(p);
      CAMP.on = true; CAMP.folk = []; CAMP.folk = SEATS.map((_, i) => makeFolk(i));
      CAMP.flies = Array.from({ length: 14 }, (_, k) => ({ a: k * 2.4, r: 4.6 + (k % 5) * .9, w: (k % 2 ? 1 : -1) * (.05 + (k % 3) * .03) }));
    }
    CAMP.sel = -1; CAMP.hover = -1; CAMP.busy = false; CAMP.pier = false; CAMP.leaving = false;
    G.paused = true;   // 세상은 멈추고(이야기 장면 끝에 풀려 있어요) 야영지만 tick으로 움직여요. closeTitle이 풀어요
    if (wake) {   // 깨어나기: 이미 해가 진 뒤라 어스름은 처음부터, 주인공은 보이고 화면은 사람과 불을 함께 담게
      CAMP.nightTo = CAMP.nightK = .9; CAMP.hideHero = false; CAMP.phase = 'wake'; layout(); return;
    }
    CAMP.nightTo = 1; CAMP.hideHero = true; G.wakeMat = null; G.haelAt = null;
    buildUI(); setPhase('pick');
    document.getElementById('creator').classList.add('camp');
  }
  // 깨어나는 자리 (game.js endPrologue): 짚자리·몸의 방향, 머리맡의 하엘
  function wakeAt() {
    const p = G.player; if (!p || !MAP.town) return null;
    const F = campSpot(p), [U, V] = WAKE_UV, m = { x: F.x + (V + U) / R2, y: F.y + (V - U) / R2 };
    const fx = Math.cos(WAKE_YAW), fy = Math.sin(WAKE_YAW);
    return { x: m.x, y: m.y, yaw: WAKE_YAW, hael: { x: m.x - fx * 1.6 + fy * 1.2, y: m.y - fy * 1.6 - fx * 1.2 } };
  }
  // 아침 (game.js startAdventure 뒤): 꺼진 모닥불 옆에서 일어나 광장 쪽(동쪽)을 봐요
  function morning() {
    const p = G.player, F = CAMP.F || (p && campSpot(p)); if (!p || !F || !MAP.town) return;
    const at = { x: F.x + .2, y: F.y + 2.1 };
    if (typeof canStand !== 'function' || canStand(at.x, at.y, .5)) { p.x = at.x; p.y = at.y; }
    p.yaw = -.35; G.cam = null;
    G.campAsh = { x: F.x, y: F.y, t0: G.time };
  }
  // 모험 시작: 카메라가 걸어 나가는 주인공을 가운데에 둬요(CAMP.off를 안 씀). 밤은 그대로 두었다가 디더 막 뒤에서 닫혀요(close)
  function leave() { CAMP.leaving = true; }
  function close() {
    if (!CAMP.on) return;
    if (CAMP.phase === 'select') { for (const f of CAMP.folk) if (f.lab) f.lab.remove(); if (SEL) SEL.labs.style.display = 'none'; const op = document.getElementById('opening'); if (op) { op.classList.remove('osel'); op.style.cursor = ''; } CAMP.phase = 'pick'; }
    CAMP.on = false; CAMP.leaving = false; CAMP.hideHero = false; CAMP.nightK = 0; CAMP.folk = []; CAMP.busy = false; CAMP.pier = false; G.haelAt = null; document.body.classList.remove('campwake'); G.arrows = G.arrows.filter(a => !a.camp);
    if (CAMP.fire) { const k = PFX.indexOf(CAMP.fire); if (k >= 0) { pfxDrop(PFX[k]); PFX.splice(k, 1); } CAMP.fire = null; }
    const root = document.getElementById('creator'); root.classList.remove('camp', 'cpick', 'cpreview', 'ccustom'); root.style.cursor = '';
    const st = document.getElementById('stage'); if (st) { st.style.transform = ''; st.style.transition = ''; }
    applyView(false);
    if (CAMP.labels) for (const d of CAMP.labels) d.style.display = 'none';
  }
  // 키보드: 고르기 ←→ Enter, 미리보기 ←→ Enter(이 직업으로) Esc(뒤로)
  function key(e) {
    if (!CAMP.on || e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return false;
    if (CAMP.busy) return true;
    const k = e.key;
    if (CAMP.phase === 'select') {   // 고르기: ←→↑↓ 사람 바꾸기 · Enter 들어가기 · Esc 처음으로
      const n = CAMP.folk.length, cb = SEL && SEL.cb; if (!cb) return false;
      if (/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|a|d|w|s)$/.test(k) && n) { const order = CAMP.folk.map((f, j) => j).sort((a, b) => (CAMP.folk[a].sx - CAMP.folk[a].sy) - (CAMP.folk[b].sx - CAMP.folk[b].sy)), j = order.indexOf(CAMP.sel), d = /^(ArrowLeft|ArrowUp|a|w)$/.test(k) ? -1 : 1; cb.pick(CAMP.folk[order[((j < 0 ? 0 : j + d) + n) % n]].slot); return true; }
      if (k === 'Enter' || k === ' ') { const f = CAMP.folk[CAMP.sel]; if (f) cb.enter(f.slot); return true; }
      if (k === 'Escape') { cb.back(); return true; }
      return false;
    }
    if (CAMP.phase === 'pick') {
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'a' || k === 'd') { const order = ORDER, j = order.indexOf(CAMP.hover); CAMP.hover = order[(j < 0 ? 0 : j + (k === 'ArrowLeft' || k === 'a' ? 7 : 1)) % 8]; return true; }
      if (k === 'Enter' || k === ' ') { if (CAMP.hover >= 0) select(CAMP.hover); return true; }
      if (k === 'Escape') { document.getElementById('cback').click(); return true; }
    } else if (CAMP.phase === 'preview') {
      if (k === 'ArrowLeft' || k === 'ArrowRight') { select(ORDER[(ORDER.indexOf(CAMP.sel) + (k === 'ArrowLeft' ? 7 : 1)) % 8]); return true; }
      if (k === 'Enter') { toCustom(); return true; }
      if (k === 'Escape' || k === 'Backspace') { toPick(); return true; }
    }
    return false;
  }

  /* ---------- 캐릭터 고르기 (12/11) ----------
     타이틀에서 구글·게스트를 고르면, 캐릭터가 있을 때 해질녘 나루터 모닥불가에 내 캐릭터(슬롯 셋 중 있는 것)가 앉아 있어요.
     저마다 들고 있는 주무기로 앉는 자세가 정해지고(SELP), 그림은 저장된 캐릭터 그대로(C·ST를 바꿔 끼워 heroFigure·drawHero).
     고른 사람은 일어나 한 발 나와 카메라 쪽을 보고 무기를 한두 번 휘둘러 보여요(drawHero: 방패·망토·장비 그대로).
     화면(카드·버튼)은 game.js renderTitleSlots, 여기는 장면·이름표·누르기만. cb: { hover(slot), pick(slot), enter(slot), back() } */
  const SEAT = { hipZ: .74, seat: 1, legs: { R: { at: [.54, .27, .12], n: [1, .2, .55] }, L: { at: [.6, -.25, .12], n: [1, .2, .55] } } };
  const SELP = {
    slash: POSES[0],
    // 대검: 통나무에 앉아 땅에 꽂은 대검 자루 끝에 두 손을 포개고
    cleave: (s, t, L) => { const br = Math.sin(t * 1.5), grip = L(.56, .03, 1.1 + br * .01), tip = L(.7, .05, -.14);
      return { pose: { ...SEAT, shift: -.04, lean: .22 + br * .02, look: Math.sin(t * .35) * .4, ikR: grip, ikRW: 1, ikL: L(.54, -.02, 1.22 + br * .01), ikLW: 1 }, hold: { ref: grip, tip } }; },
    smash: POSES[2],
    // 창: 앉아서 창을 세워 쥐고, 왼손은 무릎에
    thrust: (s, t, L) => { const hand = L(.26, .4, 1.06), tip = L(.33, .47, 3.56);
      return { pose: { ...SEAT, lean: .14, look: Math.sin(t * .42) * .6, ikR: hand, ikRW: 1, ikL: L(.54, -.24, .84), ikLW: .8 }, hold: { ref: hand, tip, ground: true } }; },
    stab: POSES[4],
    shoot: POSES[5],
    // 지팡이: 앉아서 지팡이를 짚고 왼손 위에 원소 불꽃
    staff: (s, t, L) => { const b = Math.sin(t * 2.1) * .03, hand = L(.26, .42, 1.02), palm = L(.48, -.12, 1.14 + b);
      s.orbAt = [palm[0], palm[1], palm[2] + .3 + b]; s.orbC = ELEM[Math.floor(t / 3.2) % 3];
      return { pose: { ...SEAT, lean: .14, look: -.3, ikR: hand, ikRW: 1, ikL: palm, ikLW: 1, bendL: 1.2 }, hold: { ref: hand, tip: L(.28, .44, 2.25), ground: true } }; },
    // 권갑: 무릎에 팔을 얹고 가끔 주먹으로 손바닥을 툭
    fist: (s, t, L) => { const c = (t / 3.4) % 1, hit = c > .7 && c < .84 ? Math.sin((c - .7) / .14 * Math.PI) : 0, palm = L(.52, -.06, 1.02), fR = lerp3(L(.48, .2, .98), L(.56, -.01, 1.06), hit);
      return { pose: { ...SEAT, lean: .3, look: -.1, ikR: fR, ikRW: 1, ikL: palm, ikLW: 1 }, hold: { fist: true } }; },
  };
  const SEL_TZ = { slash: 1.95, cleave: 1.95, smash: 1.55, thrust: 3.6, stab: 2.6, shoot: 2.05, staff: 2.3, fist: 1.95 };
  // 자리 (불 기준 U 오른쪽, V 화면 아래): 사람 수마다
  const SEL_SEATS = [[[-1.6, -2.4]], [[-1.75, -2.5], [1.75, -2.5]], [[-1.75, -2.55], [1.8, -2.5], [-3.35, .15]]];   // 불 뒤 양옆 둘(불꽃에 안 가리게) + 왼쪽 앞 하나
  let SEL = null;
  function kindOf(c) { const m = c && c.equip && c.equip.main; return m && BASES[m.base] ? BASES[m.base].kind : 'fist'; }
  function makeSelFolk(e, k, n) {
    const [U, V] = SEL_SEATS[n - 1][k], at = W2(U, V), toF = Math.atan2(CAMP.F.y - at.y, CAMP.F.x - at.x), yaw = angMix(toF, CAM_YAW, .45);
    const c = e.C, kind = SELP[kindOf(c)] ? kindOf(c) : 'fist', ci = Math.max(0, START_WPN.findIndex(w => BASES[w.id].kind === kind));
    const off = c.equip.off && BASES[c.equip.off.base] && BASES[c.equip.off.base].slot === 'off' ? c.equip.off : null;
    const s = { i: ci, kind, pf: SELP[kind], log: !['smash', 'stab', 'shoot'].includes(kind), shield: kind === 'slash' || kind === 'smash' ? off : null, ph: k * 2.3, tz: SEL_TZ[kind],
      slot: e.slot, raw: e.raw, x: at.x, y: at.y, yaw, sx: at.x, sy: at.y, syaw: yaw, C: c, ST: null, look: null, rise: 0, state: 'seat', actor: null, t: 0, via: [] };
    try { swap(s, () => { s.ST = computeStats(); }); } catch (err) { /* 예전 저장: 능력치 없이도 그려요 */ }
    try { swap(s, () => { s.look = heroLook({ x: s.x, y: s.y }); }); } catch (err) { s.look = null; }
    const fw = W2(U + (CAMP.F.x - at.x) * 0, V); void fw;
    s.stage = { x: at.x + Math.cos(yaw) * .75, y: at.y + Math.sin(yaw) * .75 };   // 일어나 한 발 앞으로
    s.lab = document.createElement('div'); s.lab.className = 'clab oslab';
    s.lab.innerHTML = `<b></b><small></small>`; s.lab.querySelector('b').textContent = e.name; s.lab.querySelector('small').textContent = `Lv ${e.lvl}`;
    SEL.labs.appendChild(s.lab);
    return s;
  }
  // list: [{ slot, raw, C, name, lvl }] (있는 슬롯만, 최대 셋). 다시 부르면(클라우드 맞추기 등) 바뀐 사람만 다시 앉혀요
  function openSelect(list, cb, sel) {
    const p = G.player; if (!p) return;
    const root = document.getElementById('opening');
    if (!SEL) { SEL = { cb: null, labs: document.createElement('div') }; SEL.labs.className = 'oslabels'; root.appendChild(SEL.labs);
      const scene = ev => CAMP.on && CAMP.phase === 'select' && !ev.target.closest('button, .oscards, .osgo, .osfoot, .oshead, input');
      root.addEventListener('pointermove', ev => { if (!scene(ev) || ev.pointerType === 'touch') { if (CAMP.phase === 'select' && CAMP.hover >= 0 && !scene(ev)) { CAMP.hover = -1; root.style.cursor = ''; } return; } const i = pickAt(ev.clientX, ev.clientY); if (i !== CAMP.hover) { CAMP.hover = i; root.style.cursor = i >= 0 ? 'pointer' : ''; if (i >= 0) sound('sk_tick', .3); if (SEL.cb) SEL.cb.hover(i >= 0 ? CAMP.folk[i].slot : -1); } });
      root.addEventListener('click', ev => { if (!scene(ev) || CAMP.busy) return; const i = pickAt(ev.clientX, ev.clientY); if (i >= 0 && SEL.cb) SEL.cb.pick(CAMP.folk[i].slot); });
      root.addEventListener('dblclick', ev => { if (!scene(ev) || CAMP.busy) return; const i = pickAt(ev.clientX, ev.clientY); if (i >= 0 && SEL.cb) SEL.cb.enter(CAMP.folk[i].slot); });
    }
    SEL.cb = cb;
    const same = CAMP.on && CAMP.phase === 'select' && CAMP.folk.length === list.length && CAMP.folk.every((f, k) => f.slot === list[k].slot && f.raw === list[k].raw);
    if (!same) {
      for (const f of CAMP.folk) if (f.lab) f.lab.remove();
      if (!CAMP.on || CAMP.phase !== 'select') {
        CAMP.F = campSpot(p);
        CAMP.flies = Array.from({ length: 14 }, (_, k) => ({ a: k * 2.4, r: 4.6 + (k % 5) * .9, w: (k % 2 ? 1 : -1) * (.05 + (k % 3) * .03) }));
      }
      CAMP.on = true; CAMP.folk = [];
      CAMP.folk = list.map((e, k) => makeSelFolk(e, k, list.length));
      CAMP.sel = -1; CAMP.hover = -1;
    }
    CAMP.busy = false; CAMP.pier = false; CAMP.leaving = false; G.paused = true;
    CAMP.nightTo = .6; if (!same) CAMP.nightK = .6;   // 해질녘: 밤보다 덜 어둡게 CAMP.hideHero = true; G.wakeMat = null; G.haelAt = null;
    CAMP.phase = 'select'; root.classList.add('osel'); SEL.labs.style.display = '';
    layout();
    if (sel != null) selFocus(sel);
  }
  // 고른 슬롯의 사람: 일어나 한 발 나와 카메라 쪽을 봐요 (다른 사람은 다시 앉아요)
  function selFocus(slot) {
    if (!CAMP.on || CAMP.phase !== 'select') return;
    const k = CAMP.folk.findIndex(f => f.slot === slot); if (k === CAMP.sel) return;
    const prev = CAMP.folk[CAMP.sel]; if (prev) sendBack(prev);
    CAMP.sel = k; const s = CAMP.folk[k]; if (!s) return;
    if (s.state === 'seat' || s.state === 'sitting') s.state = 'rising';
    else if (s.state === 'back') { s.state = 'out'; s.leg = 0; }
    s.demoLeft = 2; s.stageYaw = CAM_YAW - .3;
  }
  function closeSelect() {
    for (const f of CAMP.folk) if (f.lab) f.lab.remove();
    if (SEL) SEL.labs.style.display = 'none';
    const root = document.getElementById('opening'); if (root) { root.classList.remove('osel'); root.style.cursor = ''; }
    if (CAMP.on && CAMP.phase === 'select') close();
  }
  window.Camp = { open, close, tick, draw, night, camAt, key, leave, backToPreview, wakeAt, morning, drawAsh, get on() { return CAMP.on; }, get phase() { return CAMP.phase; }, get pier() { return CAMP.on && CAMP.pier; }, get busy() { return CAMP.busy; }, get hideHero() { return CAMP.on && CAMP.hideHero; }, _: CAMP, select, toCustom, toPick, relayout: layout, openSelect, selFocus, closeSelect };
})();
