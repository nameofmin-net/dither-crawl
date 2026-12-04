'use strict';
/* portal.js — 지역이 바뀌는 출구를 '다음 지역 입구'로 꾸미기 (12/4, 사용자: "장소 분위기가 바뀌는 구간으로 넘어갈 때, 그 워프 근처를
   다음 장소를 예측하는 입구로 꾸미기").
   출구(MAP.exits)가 다른 지역(ZONES[to].region)으로 이어지면, 그 출구 둘레 몇 칸을 그 지역처럼 꾸며요:
   1. 바닥: 출구에 가까울수록 그 지역 바닥(이끼 풀·진흙·붉은 모래·눈·포석·재와 용암 금·젖은 판석·별밤·거미줄 굴·고블린 흙·사막 모래·오우거 굴).
      가장자리는 노이즈로 들쭉날쭉, 경계 한 칸은 Bayer 디더로 섞여요 (굽기 때 픽셀마다 PORTAL.ground)
   2. 문틀: 출구 양옆에 그 지역 기둥(이끼 선돌·마른 고목·후두·서리 바위·무너진 망루·흑요석 첨탑·피뢰침 첨탑·별 조각·굴 바위와 거미줄·
      말뚝 울타리와 횃불·사암 기둥과 들보·거수의 엄니 아치). 길 가운데서 2.7칸 옆이라(막히는 반경 .55) 길은 4칸 넘게 비어요.
      둘레엔 작은 소품, 벽(맵 가장자리) 쪽엔 그 지역 벽 장식. 카메라 쪽을 향한 출구는 문 너머(화면 앞)에 낮은 것만 놓아요.
      그 자리엔 그 구역 원래 장식이 안 놓여요 (decorateField의 inView → PORTAL.owns)
   3. 빛: 굴(거미·고블린·오우거)로 가는 출구는 문 너머가 어둡고, 굴에서 밖으로 나가는 출구는 바깥 빛이 들어와요(DN.lights).
      둘레는 그 지역 빛 색으로 살짝 물들어요 (굽기 끝 PORTAL.post: 픽셀의 깊이로 세상 자리를 되짚어 칠해요)
   4. 매 프레임: 그 지역 공기(반딧불·포자·흙먼지·눈·비·불티·별가루·거미줄 실·연기…)가 문 둘레에만 날리고, 땅에 그 지역 색 빛이 숨 쉬듯,
      가끔 pixelfx 한 번(눈송이·번개 줄기·별똥·불씨…). 화면 밖이면 아무것도 안 해요 (PORTAL.draw)
   game.js는 window.PORTAL이 있을 때만 불러요: bake(plan·ground·owns·build·post), draw(draw). 균열·마을·배·동굴·훈련장엔 없어요.
   전후 사진: tools/exitshot/shot.js */
(() => {
const PT = window.PORTAL = { list: [] };
const TAU = Math.PI * 2;

/* ---------- 1. 지역마다의 입구 (key = REGIONS 번호) ---------- */
// tint: 둘레가 물드는 빛 색, pool: 땅 빛(한 단계에 더하는 값), air: 매 프레임 공기, cave: 굴(문 너머가 어두움), fx: 가끔 띄우는 pixelfx
const LOOK = {
  0: { name: 'forest', tint: [150, 220, 120], tk: .2, pool: [5, 9, 3], air: 'fireflies', fx: ['leaf-storm', .35, 4.5] },
  1: { name: 'marsh', tint: [150, 180, 160], tk: .24, pool: [3, 6, 5], air: 'spores', fx: null },
  2: { name: 'canyon', tint: [240, 150, 90], tk: .22, pool: [9, 5, 1], air: 'dust', fx: null },
  3: { name: 'frost', tint: [200, 228, 255], tk: .26, pool: [4, 7, 10], air: 'snow', fx: ['snowflake-burst', .45, 4] },
  4: { name: 'castle', tint: [160, 160, 186], tk: .24, pool: [5, 5, 8], air: 'rain', fx: null },
  5: { name: 'volcano', tint: [255, 120, 60], tk: .26, pool: [12, 4, 1], air: 'embers', fx: ['spirit-flame', .35, 3.5] },
  6: { name: 'storm', tint: [150, 176, 240], tk: .18, pool: [5, 7, 12], air: 'rain', fx: ['spark-arc', .45, 2.8] },
  7: { name: 'rift', tint: [180, 140, 255], tk: .28, pool: [8, 4, 12], air: 'stars', fx: ['star-fall', .4, 3.6] },
  8: { name: 'spider', tint: [110, 100, 160], tk: .3, pool: [3, 7, 2], air: 'silk', cave: true, fx: null },
  9: { name: 'goblin', tint: [255, 170, 96], tk: .22, pool: [10, 6, 2], air: 'smoke', cave: true, fx: null },
  10: { name: 'desert', tint: [255, 214, 150], tk: .24, pool: [10, 8, 3], air: 'sand', fx: null },
  11: { name: 'ogre', tint: [255, 150, 90], tk: .24, pool: [11, 5, 2], air: 'embers', cave: true, fx: null },
};
PT.LOOK = LOOK;
// 바닥 색들 (지역 표와 같은 색, 굽는 지역과 상관없이 늘 같게 여기 따로 둬요)
const C = {
  grassF: [[34, 62, 50], [52, 88, 52], [82, 118, 54], [124, 146, 62], [168, 172, 76]], dirt: [132, 100, 72],
  grassM: [[38, 46, 44], [62, 72, 54], [98, 100, 62], [138, 130, 76], [176, 160, 98]], mud: [102, 84, 62], murk: [[22, 34, 34], [32, 50, 46], [48, 70, 60], [128, 150, 128]],
  rockC: [[96, 46, 36], [138, 70, 46], [176, 98, 58], [210, 140, 86], [232, 186, 128]], sandC: [222, 178, 120], grassC: [[72, 42, 34], [110, 62, 42], [150, 88, 54], [186, 120, 70], [214, 160, 104]],
  snow: [[150, 170, 200], [184, 202, 226], [214, 226, 240], [234, 242, 250], [250, 252, 255]], rockF: [[52, 64, 86], [84, 102, 130], [124, 146, 172], [176, 196, 216]], ice: [[120, 170, 214], [150, 196, 226], [176, 214, 238], [214, 238, 252]],
  stone: [[150, 146, 140], [160, 156, 149], [169, 165, 157], [178, 174, 165]], grout: [112, 106, 104], grassK: [[46, 50, 56], [70, 74, 80], [98, 102, 106], [128, 132, 136]],
  ash: [[30, 28, 30], [50, 46, 48], [74, 68, 66], [100, 92, 88], [130, 120, 112]],
  slate: [[56, 60, 90], [86, 92, 130], [124, 132, 170], [170, 178, 210], [220, 226, 244]], grassS: [[90, 96, 130], [120, 128, 160], [150, 160, 190], [184, 192, 220]],
  night: [[10, 8, 24], [22, 18, 46], [36, 30, 70], [56, 48, 100], [90, 80, 150]],
  cave8: [[20, 17, 26], [30, 27, 38], [42, 38, 52], [58, 53, 68], [80, 74, 90]], silk: [[96, 98, 116], [150, 154, 172], [198, 202, 218], [236, 238, 248]],
  gob: [[34, 26, 20], [52, 40, 30], [74, 58, 42], [98, 78, 56], [124, 100, 70]], straw: [[120, 96, 50], [160, 130, 66], [196, 166, 90]], gold: [[150, 100, 30], [206, 150, 44], [244, 200, 80], [255, 236, 160]],
  sand: [[120, 78, 44], [160, 110, 64], [196, 148, 90], [222, 180, 118], [240, 208, 148], [252, 234, 190]],
  ogre: [[26, 20, 17], [48, 39, 32], [74, 61, 50], [106, 89, 72], [148, 127, 104]], bone: [[230, 218, 190], [200, 184, 152], [156, 140, 112]],
};
const pick = (pal, t) => rgb(...pal[clamp(Math.floor(t), 0, pal.length - 1)]);

/* ---------- 2. 어느 출구를 꾸밀지 (굽기 맨 앞, placeObstacles 뒤) ---------- */
const regionOf = z => typeof z === 'number' && ZONES[z] ? ZONES[z].region || 0 : null;
PT.plan = () => {
  PT.list = [];
  if (!MAP.exits || MAP.town || MAP.sea || MAP.cave || MAP.arena || (typeof G !== 'undefined' && G.rift) || !ZONES[MAP.zone]) return;
  const here = MAP.region || 0, B = MAP_BOUNDS;
  MAP.exits.forEach((ex, n) => {
    const T = regionOf(ex.to);
    if (T == null || T === here || !LOOK[T] || ex.ox == null) return;
    const ox = ex.ox, oy = ex.oy, px = -oy, py = ox;
    const g = MAP.bossGate, room = g && Math.hypot(ex.x - g.room.x, ex.y - g.room.y) < g.room.r + 14 ? g.room : null;
    const P = { ex, n, T, L: LOOK[T], x: ex.x, y: ex.y, ox, oy, px, py, room, sd: (hash(ex.x * 3.1, ex.y * 7.7) * 1e4) | 0,
      face: ox + oy > 0,   // 문 너머가 카메라 쪽(화면 아래)
      AI: 8, AO: 3.2, BW: 6.2 };
    // 굽는 동안 픽셀마다 빨리 거를 상자 (세상 좌표)
    const R = 8.5;
    P.bb = [ex.x - R, ex.y - R, ex.x + R, ex.y + R];
    P.at = (a, b, z = 0) => [ex.x - ox * a + px * b, ex.y - oy * a + py * b, z];
    // 문틀 기둥 둘: 길 가운데서 2.7칸 옆, 문보다 조금 바깥. 막히는 반경 .55 (걷기 격자 전에 넣어요)
    P.posts = [-1, 1].map(s => { const [x, y] = P.at(-.1, s * 2.7); return { x, y, s }; }).filter(q => q.x > B.x0 + .4 && q.x < B.x1 - .4 && q.y > B.y0 + .4 && q.y < B.y1 - .4);
    for (const q of P.posts) OBSTACLES.push({ kind: 'none', x: q.x, y: q.y, r: .55 });
    PT.list.push(P);
  });
};
// 출구 둘레 무게: 1 문 자리 → 0 가장자리 (음수는 밖). 보스방 안으로는 안 들어가요
function wRaw(P, x, y) {
  const dx = x - P.x, dy = y - P.y, a = -(dx * P.ox + dy * P.oy), b = dx * P.px + dy * P.py;
  let w = 1 - Math.hypot(a > 0 ? a / P.AI : a / P.AO, b / P.BW);
  if (P.room) w = Math.min(w, (Math.hypot(x - P.room.x, y - P.room.y) - P.room.r - .4) * .28);
  return w;
}
const wNoise = (P, x, y) => (noise(x * .3 + P.sd % 97, y * .3) - .5) * .6 + (noise(x * .9 + 5, y * .9 + P.sd % 31) - .5) * .22 + (noise(x * 2.2, y * 2.2) - .5) * .08;
function weight(x, y) {
  let best = -9, bp = null;
  for (const P of PT.list) {
    const b = P.bb; if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue;
    const w = wRaw(P, x, y) + wNoise(P, x, y); if (w > best) { best = w; bp = P; }
  }
  return bp ? { w: best, P: bp } : null;
}
PT.weight = weight;
// 그 구역 원래 장식을 놓지 않을 자리 (decorateField의 inView)
PT.owns = (x, y) => { if (!PT.list.length) return false; const q = weight(x, y); return !!q && q.w > -.02; };

/* ---------- 3. 바닥 (굽기 때 픽셀마다, groundColor 다음) ---------- */
let GK = 0;   // 칠한 픽셀의 종류 (kinds)
function paint(P, x, y, ix, iy, fine, k) {
  const T = P.T, b = bayerAt(ix, iy), d = mapDistFast(x, y), wall = d > .35, pd = pathDistFast(x, y), onT = !wall && pd < 1.15 + noise(x * 2, y * 2) * .5;
  const n1 = noise(x * .9, y * .9), n3 = noise(x * 3, y * 3), sh = wall ? -clamp(d / 2.5, 0, 1) : 0;
  GK = wall ? KIND_NONE : KIND_DIRT;
  switch (T) {
    case 0: {   // 이끼 숲: 풀과 클로버, 흙길, 작은 꽃
      if (onT) return fine > .975 ? rgb(...C.dirt.map(v => v * 1.1)) : rampOf(C.dirt)[clamp(Math.floor(1.5 + (.25 + n3 * .6) * 2.4 + (b - .5) * .9), 1, 4)];
      if (!wall && fine > .993) return [rgb(250, 246, 220), rgb(255, 214, 110), rgb(230, 170, 220)][(fine * 1e4 | 0) % 3];
      const t = n1 * 1.15 + (fine - .5) * .55 - .1 + (noise(x * .12 + 40, y * .12) - .5) * .5 + sh * 1.3;
      if ((iy & 1) && fine > .82 && !wall) return pick(C.grassF, t * 4.2 + 1);   // 풀잎 끝
      return pick(C.grassF, t * 4.2);
    }
    case 1: {   // 안개 늪: 젖은 진흙길과 물웅덩이, 검푸른 풀, 개구리밥
      const pud = noise(x * .7 + 13, y * .7) + (n3 - .5) * .1;
      if (!wall && pud > .7 && pd > 1.6) { GK = KIND_DIRT; if (fine > .985 && pud > .74) return rgb(92, 138, 70); return pick(C.murk, (pud - .7) < .02 ? 3 : b < .5 ? 1 : 2); }
      if (onT) return rampOf(C.mud)[clamp(Math.floor(1.4 + (fine - .5) * 1.4 + (n3 - .5) + (b - .5) * .6), 0, 3)];
      const t = n1 * 1.1 + (fine - .5) * .55 + (noise(x * .12 + 40, y * .12) - .5) * .5 + sh * 1.2;
      return pick(C.grassM, t * 4.2);
    }
    case 2: {   // 붉은 협곡: 갈라진 마른 강바닥, 덤불 흙, 바위 땅
      if (wall) { if (noise(x * 2.6 + 4, y * 2.6) > .8 && fine > .35) return rgb(...C.rockC[0]); return pick(C.rockC, 1 + noise(x * .35, y * .35) * 2.2 + sh + (b - .5) * .8 + (fine - .5) * .5); }
      if (onT || noise(x * .5 + 3, y * .5) > .7) {
        const cx = x * 1.4 + noise(x * 2, y * 2) * .6, cy = y * 1.4 + noise(y * 2 + 9, x * 2) * .6, r = rampOf(C.sandC);
        if (Math.min(cx - Math.floor(cx), cy - Math.floor(cy)) < .06) return r[1];
        return fine > .985 ? r[4] : r[clamp(Math.floor(2 + (n3 - .5) * 1.6 + (b - .5) * .9), 1, 4)];
      }
      if (fine > .985) return rgb(196, 160, 96);
      return pick(C.grassC, (n1 * 1.1 + (fine - .5) * .55 + (noise(x * .12 + 40, y * .12) - .5) * .5) * 4.2);
    }
    case 3: {   // 서리 고원: 눈밭, 얼음판, 다져진 눈길, 눈 밖으로 나온 바위
      if (k < .25) { if (b < .45) return pick(C.snow, 2 + (fine - .5)); return 0; }   // 가장자리: 얇게 덮인 눈
      if (wall && noise(x * .55 + 9, y * .55) > .64) return pick(C.rockF, 1 + noise(x * 2, y * 2) * 2.4 + (b - .5) * .6);
      const ice = noise(x * .45 + 31, y * .45);
      if (!onT && ice > .7) { if (ice < .715) return rgb(232, 244, 252); return (Math.abs(((ix + iy * .5) % 23) - 11) < 1 && fine < .7) ? rgb(...C.ice[3]) : pick(C.ice, 1.4 + (b - .5) + (fine - .5) * .5); }
      if (onT) { const fp = hash(Math.floor(x * 1.5), Math.floor(y * 1.5)) < .2 && fine > .4; return fp ? pick(C.snow, 1) : pick(C.snow, 2.3 + (n3 - .5) * 1.2 + (b - .5) * .7); }
      const t = 3 + (n1 - .5) * 1.6 + sh * 1.6 + (b - .5) * .7 + (fine - .5) * .4;
      return fine > .992 ? rgb(255, 255, 255) : pick(C.snow, t);
    }
    case 4: {   // 무너진 성채: 포석 길, 돌 틈 풀, 무너진 돌 부스러기
      if (onT || (!wall && noise(x * .4 + 7, y * .4) > .38) || (wall && noise(x * .4 + 7, y * .4) > .7)) {
        GK = KIND_FLOOR;
        const tx = (x + 100) / 1.6, ty = (y + 100) / 1.6 + (Math.floor((x + 100) / 1.6) % 2) * .5, gx = tx - Math.floor(tx), gy = ty - Math.floor(ty);
        if ((gx < .05 || gy < .055) && fine > .12) return rgb(...C.grout);
        if (noise(x * 1.3, y * 1.3) > .76) return pick(C.grassK, 1 + (fine > .5 ? 1 : 0));
        if (noise(x * 3, y * 3) > .8 && fine > .5) return rgb(...C.grout);
        const v = .45 + (hash(Math.floor(tx) * 3.1, Math.floor(ty) * 7.7) - .5) * .5 + (n1 - .5) * .4;
        return pick(C.stone, v * 4 + (b - .5) * .6);
      }
      if (fine > .985) return pick(C.stone, 3);
      return pick(C.grassK, (n1 * 1.1 + (fine - .5) * .55 + (noise(x * .12 + 40, y * .12) - .5) * .5 + sh) * 4);
    }
    case 5: {   // 잿빛 화산: 재, 달아오른 금, 숯 부스러기
      const cr = Math.abs(noise(x * .55 + 21, y * .55) - .5), cr2 = Math.abs(noise(x * 1.3 + 2, y * 1.3 + 7) - .5);
      if (k > .25 && (cr < .022 || (cr2 < .016 && noise(x * .3, y * .3) > .5))) return cr < .01 || cr2 < .007 ? rgb(255, 196, 90) : b < .5 ? rgb(236, 100, 40) : rgb(170, 50, 26);
      if (k > .25 && (cr < .04 || cr2 < .03)) return b < .5 ? rgb(90, 36, 26) : rgb(60, 30, 28);   // 금 둘레의 달군 재
      if (fine > .99) return rgb(220, 90, 40);
      if (onT) return pick(C.ash, 2.2 + (n3 - .5) * 1.2 + (b - .5) * .7);
      return pick(C.ash, 1.2 + n1 * 1.6 + sh * 1.2 + (b - .5) * .8 + (fine - .5) * .5);
    }
    case 6: {   // 폭풍 첨탑: 젖은 판석, 빗물 웅덩이, 푸른 이끼
      if (wall) return pick(C.slate, .8 + noise(x * .4, y * .4) * 2 + sh + (b - .5) * .7);
      const pud = noise(x * .6 + 5, y * .6 - 3);
      if (pud > .72) { GK = KIND_FLOOR; if (pud < .735) return pick(C.slate, 1); if (noise(x * .9, y * 3.4) > .74 && fine > .5) return rgb(230, 236, 255); return pick(C.slate, b < .5 ? 2 : 3); }
      GK = KIND_FLOOR;
      const tx = (x + 100) / 1.3, ty = (y + 100) / 1.3, gx = tx - Math.floor(tx), gy = ty - Math.floor(ty);
      if (gx < .06 || gy < .06) return pick(C.slate, 0);
      if (noise(x * 1.4, y * 1.4) > .78) return pick(C.grassS, 1 + (fine > .5));
      return pick(C.slate, 1.2 + (hash(Math.floor(tx), Math.floor(ty)) - .5) * 1.4 + (b - .5) * .6 + (onT ? .4 : 0));
    }
    case 7: {   // 별빛 틈: 밤하늘 같은 땅, 별, 보랏빛 금
      const cr = Math.abs(noise(x * .5 + 5, y * .5 - 11) - .5);
      if (k > .25 && cr < .018) return cr < .008 ? rgb(236, 220, 255) : rgb(150, 100, 230);
      if (fine > .996) return fine > .9985 ? rgb(255, 255, 255) : rgb(200, 190, 255);
      if (onT) return pick(C.night, 2.4 + (n3 - .5) * 1.2 + (b - .5) * .7);
      const n = noise(x * .3 + 11, y * .3);
      return pick(C.night, 1 + n * 2 + sh + (b - .5) * .8 + (n > .66 && b < .4 ? 1 : 0));
    }
    case 8: {   // 거미 동굴: 축축한 굴 자갈, 바닥에 친 둥근 그물, 벽 밑 실 뭉치
      const G6 = 5, cx = Math.floor(x / G6), cy = Math.floor(y / G6);
      for (let jy = cy - 1; jy <= cy + 1; jy++) for (let jx = cx - 1; jx <= cx + 1; jx++) {
        const h = hash(jx * 7.1 + 3, jy * 3.3); if (h > .45) continue;
        const wx = (jx + .25 + hash(jx, jy + 9) * .5) * G6, wy = (jy + .25 + hash(jy + 4, jx) * .5) * G6, R = 1.3 + hash(jx + 2, jy) * 1.2;
        const dx = x - wx, dy = y - wy, rr = Math.hypot(dx, dy); if (rr > R || rr < .05) continue;
        const nn = 9 + Math.floor(hash(jx, jy) * 4), a = Math.atan2(dy, dx) + h * 40, sec = TAU / nn, da = a - Math.round(a / sec) * sec, fade = 1 - rr / R;
        if (Math.abs(Math.sin(da)) * rr < .055 && b < .35 + fade * .6) return rgb(...C.silk[fade > .5 ? 3 : 2]);
        const q = (rr + Math.cos(da / sec * Math.PI) * .03) / .26, f = q - Math.floor(q);
        if (rr > .25 && (f < .2 || f > .8) && b < .25 + fade * .55) return rgb(...C.silk[2]);
      }
      if (d > -1.3) { const kk = clamp((d + 1.3) / 1.3, 0, 1) * (noise(x * 1.4 + 9, y * 1.4) * 1.3 - .25); if (b < kk * .6) return rgb(...C.silk[kk > .7 ? 2 : 1]); }
      if (fine > .965) return rgb(...C.cave8[4]);
      return pick(C.cave8, (n1 * 1.3 * 1.1 + (fine - .5) * .6 + (b - .5) * .5 - clamp((d + 1.5) / 3, 0, .6)) * 3.6);
    }
    case 9: {   // 고블린 소굴: 다져진 흙, 지푸라기, 떨어진 금화, 뼈 부스러기
      if (fine > .994) return rgb(...C.gold[fine > .998 ? 3 : 2]);
      if (d > -1.7) { const n = noise(x * .9 + 11, y * .9 - 4) + (d + 1.7) * .12; if (n > .62) { const q = (x * 3.1 + y * 1.3 + noise(x * 4, y * 4) * 1.4) % 1, r = (x * 1.2 - y * 3.4 + 40) % 1;
        if (q < .16 || r < .12) return rgb(...C.straw[fine > .7 ? 2 : 1]); if (b < .3) return rgb(...C.straw[0]); } }
      if (fine > .989) return rgb(214, 200, 170);
      if (onT) return pick(C.gob, 2.4 + (n3 - .5) * 1.2 + (b - .5) * .7);
      return pick(C.gob, 1 + n1 * 2.2 + sh + (b - .5) * .8 + (fine - .5) * .5);
    }
    case 10: {   // 모래 바다: 바람 물결 진 모래, 다져진 길, 발자국
      const rip = Math.sin((x * .8 + y * .52) * 6.2 + noise(x * .45, y * .45) * 7);
      let t = 2.9 + (noise(x * .35, y * .35) - .5) * 1.1 + (wall ? (noise(x * .2 + 3, y * .2) - .5) * 1.6 + .4 : 0);
      if (onT) { t -= .45; const cx = Math.floor(x * 1.3) + .5, cy = Math.floor(y * 1.3) + .5; if (hash(cx, cy) < .18 && Math.hypot(x * 1.3 - cx, y * 1.3 - cy) < .16) return rgb(...C.sand[1]); }
      if (fine > .993) return rgb(...C.sand[1]);
      if (rip > .9) t += .9; else if (rip < -.94 && (ix & 1)) t -= .8;
      return pick(C.sand, t + (fine - .5) * .4 + (b - .5) * .7);
    }
    case 11: {   // 오우거 동굴: 따뜻한 흙바닥, 잿빛 얼룩, 뼈 부스러기, 깔짚
      if (fine > .9955) return rgb(...C.bone[fine > .9985 ? 0 : 1]);
      const ash = noise(x * .6 + 17, y * .6);
      if (ash > .7) return ash > .74 && fine > .985 ? rgb(214, 96, 40) : rgb(...(b < (ash - .7) * 4 ? [38, 34, 32] : [56, 50, 46]));
      if (d > -1 && noise(x * 1.1 + 9, y * 1.1) > .7 && fine > .55 && (iy & 1)) return rgb(92, 72, 52);
      if (onT) return pick(C.ogre, 2.4 + (n3 - .5) * 1.2 + (b - .5) * .7);
      return pick(C.ogre, 1.2 + n1 * 2 + sh + (b - .5) * .8 + (fine - .5) * .5);
    }
  }
  return 0;
}
// c: 그 구역 바닥 색. 출구 둘레면 그 지역 바닥으로 바꿔 돌려줘요 (물·낭떠러지·다리·웅덩이는 그대로)
PT.ground = (x, y, ix, iy, i, c) => {
  const q = weight(x, y); if (!q) return c;
  const thr = .06 + bayerAt(ix, iy) * .2; if (q.w < thr) return c;
  if (kinds[i] === KIND_PIT || (BRIDGES.length && bridgeAt(x, y))) return c;
  if ((MAP.pools && inPool(x, y, -1) > -.65) || (MAP.region === 1 && swampWater(x, y, MAP.open ? trailDistFast(x, y) : mapDistFast(x, y)) > -.08)) return c;
  if (MAP.hazards && MAP.hazards.length) { const z = hazardAt(x, y); if (z && z.w > -.3) return c; }
  const k = clamp((q.w - thr) / .35, 0, 1), out = paint(q.P, x, y, ix, iy, hash(ix, iy), k);
  if (!out) return c;
  kinds[i] = GK; return out;
};

/* ---------- 4. 소품 ---------- */
// 지역 모양으로 잠깐 바꿔 그 지역 그림 함수(growSpire·drawFeature·growCaveRock…)를 빌려 써요. 끝나면 되돌려요
function withLook(T, fn) {
  const m = MAP, keep = { region: m.region, zone: m.zone, den: m.den, desert: m.desert, cave: m.cave }, sw = swayOn, ls = LEAF_STILL;
  const zi = ZONES.findIndex(Z => (Z.region || 0) === T);
  try {
    m.region = T; if (zi >= 0) m.zone = zi; m.den = (REGIONS[T] && REGIONS[T].den) || null; m.desert = T === 10; m.cave = false;
    applyRegion(T); swayOn = false; LEAF_STILL = true;
    fn();
  } finally {
    Object.assign(m, keep); applyRegion(keep.cave ? 'cave' : keep.region || 0); swayOn = sw; LEAF_STILL = ls;
  }
}
const okAt = (x, y, m = .4) => offPit(x, y, m) && x > MAP_BOUNDS.x0 + .3 && x < MAP_BOUNDS.x1 - .3 && y > MAP_BOUNDS.y0 + .3 && y < MAP_BOUNDS.y1 - .3;
// 출구 문(고리)을 화면에서 가리나? 높이 h·반경 r인 것이 (x, y)에 서면 — 카메라 쪽에 있고 화면 가로가 겹치면
function hidesGate(P, x, y, h, r) {
  const u = (x - y) / R2, v = (x + y) / R2, gu = (P.x - P.y) / R2, gv = (P.x + P.y) / R2;
  if (v <= gv + .1) return false;
  if (Math.abs(u - gu) > r + .75) return false;
  return (v * SIN - h * COS) < (gv * SIN - .2 * COS);   // 꼭대기가 문 아래 끝보다 위로 올라오면
}
// 이미 놓인 것들(문틀·이정표 돌·등불·상자·표지판·나룻배)과 띄우기
function clearOf(P, x, y, m) {
  if (Math.hypot(x - P.x, y - P.y) < 1.7 + m) return false;
  for (const q of P.posts) if (Math.hypot(x - q.x, y - q.y) < 1.3 + m) return false;
  const s = signAt(P.ex); if (Math.hypot(x - s.x, y - s.y) < .9 + m) return false;
  if (MAP.way && Math.hypot(x - MAP.way.x, y - MAP.way.y) < 1.6 + m) return false;
  for (const l of MAP.lanterns) if (Math.hypot(x - l.x, y - l.y) < 1.3 + m) return false;
  for (const c of MAP.chests) if (Math.hypot(x - c.x, y - c.y) < 1.2 + m) return false;
  if (MAP.ferry && Math.hypot(x - MAP.ferry.x, y - MAP.ferry.y) < 3 + m) return false;
  if (OBSTACLES.some(o => Math.hypot(o.x - x, o.y - y) < (o.r || .4) + m + .2)) return false;
  return true;
}
// 둘레를 훑으며 자리 고르기: kind 'wall'(벽 안쪽, 걷지 않는 곳)·'floor'(걷는 땅, 길 가운데는 비움)
function spots(P, step, want, fn) {
  const R = mapRng(P.sd * 7 + step * 100 | 0);
  for (let a = -2.6; a <= P.AI; a += step) for (let b = -P.BW; b <= P.BW; b += step) {
    const [x, y] = P.at(a + (R() - .5) * step * .8, b + (R() - .5) * step * .8), q = weight(x, y);
    if (!q || q.P !== P || q.w < .12 || !okAt(x, y)) continue;
    const d = mapDistFast(x, y), pd = pathDistFast(x, y);
    if (want === 'wall' ? d < .5 : d > -.4 || pd < 1.6) continue;
    fn(x, y, q.w, d, (R() * 1e6) | 0, R());
  }
}
const flat = (x, y, r, col, h = .05) => { sphere(x, y, h * .4, r, col, 'rough'); };
// 돌무더기: 둥근 돌 여럿 (이끼·눈 모자는 cap)
function rockHeap(x, y, sc, cols, seed, cap, mode = 'rough') {
  const n = 3 + Math.floor(hash(seed, 1) * 3);
  for (let k = 0; k < n; k++) { const a = hash(seed, k + 2) * TAU, d = k ? (.25 + hash(k, seed) * .35) * sc : 0, r = (k ? .3 + hash(seed, k + 5) * .25 : .55) * sc;
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, r * .6, r, cols[k % cols.length], mode); if (cap) sphere(x + Math.cos(a) * d - .05, y + Math.sin(a) * d - .05, r * 1.15, r * .55, cap, 'fur'); }
  castShadow(x, y, .4 * sc, .7 * sc);
}

// 지역마다: posts(문틀 둘), over(문 위·너머: 카메라를 등진 출구만 크게), floor(걷는 땅 소품), wall(벽 장식)
const KIT = {};
// 이끼 숲: 이끼 낀 선돌과 고사리, 빛버섯, 문 너머 작은 나무
KIT[0] = {
  posts(P, q, H) {
    const MOSS = [86, 138, 70], ST = [[118, 124, 112], [138, 142, 128], [100, 106, 98]];
    for (let z = 0; z < H; z += .3) sphere(q.x + Math.sin(z * 3 + q.s) * .05, q.y, z + .3, .48 - z * .06, ST[(z * 3 | 0) % 3], 'rough');
    sphere(q.x, q.y, H + .25, .4, ST[1], 'rough'); sphere(q.x - .08, q.y - .08, H + .45, .32, MOSS, 'fur');
    for (let k = 0; k < 4; k++) sphere(q.x + (hash(k, q.s) - .5) * .5, q.y + .3, .4 + k * .45, .16, MOSS, 'fur');
    for (let k = 0; k < 5; k++) { const z0 = H * (.4 + hash(q.s, k) * .5), a = hash(k, q.s + 9) * TAU; for (let z = z0; z > z0 - .9; z -= .12) sphere(q.x + Math.cos(a) * .45, q.y + Math.sin(a) * .45, z, .06, [70, 120, 60], 'solid'); }   // 늘어진 담쟁이
    growFern(q.x + .5, q.y + .4, .55, q.s * 7 + 3);
    castShadow(q.x, q.y, H, .5);
  },
  over(P) { const [x, y] = P.at(-1.9, .6); if (okAt(x, y)) growTree(x, y, .75, 260, P.sd, JUNGLE); const [x2, y2] = P.at(-1.6, -1.6); if (okAt(x2, y2)) growBroadLeaf(x2, y2, .8, P.sd + 5); },
  floor(P, x, y, w, sd, r) { if (r < .3) growGlowBulbs(x, y, .8, sd); else if (r < .55) growFern(x, y, .45 + w * .2, sd); else if (r < .7) { sphere(x, y, .15, .25, [116, 124, 112], 'rough'); sphere(x + .06, y - .06, .3, .16, [80, 128, 70], 'fur'); castShadow(x, y, .2, .3); } else if (r < .8) for (let k = 0; k < 4; k++) sphere(x + Math.cos(k * 1.7) * .22, y + Math.sin(k * 1.7) * .22, .1, .08, [120, 220, 210], 'gloss'); },
  wall(P, x, y, w, d, sd, r) { if (r < .45) growFern(x, y, .7 + Math.min(.5, d * .2), sd); else if (r < .75) growBroadLeaf(x, y, .7, sd); else { sphere(x, y, .3, .45, [116, 124, 112], 'rough'); sphere(x + .1, y - .1, .55, .3, [80, 128, 70], 'fur'); castShadow(x, y, .4, .5); } },
};
// 안개 늪: 이끼 늘어진 마른 고목, 갈대, 그루터기
KIT[1] = {
  posts(P, q, H) { growDeadTree(q.x, q.y, .5 + (H - 2.4) * .1, q.s * 13 + 7); growReeds(q.x + .5, q.y + .3, .7, q.s * 3 + 1); },
  over(P) { for (const b of [-1.2, 1.4]) { const [x, y] = P.at(-1.8, b); if (okAt(x, y)) growReeds(x, y, .9, P.sd + b * 10); } },
  floor(P, x, y, w, sd, r) { if (r < .4) growReeds(x, y, .55 + w * .3, sd); else if (r < .55) { capsule([x, y, 0], [x, y, .5], .3, .25, () => [96, 90, 84], 'rough'); sphere(x, y, .5, .24, [126, 110, 88], 'solid'); castShadow(x, y, .3, .3); } else if (r < .65) for (let k = 0; k < 3; k++) sphere(x + k * .15, y - k * .1, .08, .07, [200, 220, 170], 'gloss'); },
  wall(P, x, y, w, d, sd, r) { if (r < .6) growReeds(x, y, .8 + Math.min(.4, d * .15), sd); else if (r < .8) { capsule([x, y, 0], [x + .1, y, 1.2], .22, .1, () => [70, 66, 56], 'rough'); castShadow(x, y, .6, .3); } },
};
// 붉은 협곡: 후두(띠 무늬 사암 기둥), 마른 가시덤불, 바랜 뼈, 자갈
KIT[2] = {
  posts(P, q, H) { growSpire(q.x, q.y, .62 + H * .04, q.s * 17 + 5); growThornBush(q.x + P.px * q.s * .9 - P.ox * .5, q.y + P.py * q.s * .9 - P.oy * .5, .6, q.s + 3); },
  over(P) { const [x, y] = P.at(-2.3, -.4); if (okAt(x, y)) withLook(2, () => growSpire(x, y, .6, P.sd + 9)); },
  floor(P, x, y, w, sd, r) { withLook(2, () => { if (r < .3) growThornBush(x, y, .55, sd); else if (r < .5) growBoulder(x, y, .22 + w * .15, sd); else if (r < .6 && window.DN && DN.bleachedBones) DN.bleachedBones(x, y, r * 40, .55, sd); else if (r < .75) sphere(x, y, .07, .12, ROCK_RED[2], 'rough'); }); },
  wall(P, x, y, w, d, sd, r) { withLook(2, () => { if (r < .55) growBoulder(x, y, .35 + Math.min(.4, d * .15), sd); else if (r < .75) growThornBush(x, y, .8, sd); else if (d > 1.2 && r < .9) growSpire(x, y, .45, sd); }); },
};
// 서리 고원: 눈 덮인 화강암 바위, 얼음 가시, 눈 덮인 돌탑
const SNOWC = [236, 242, 250], ICEC = [[150, 200, 236], [200, 232, 250]];
function iceSpikes(x, y, sc, seed) {
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + seed, d = k ? .3 * sc : 0, h = (k ? .7 : 1.4) * sc + hash(k, seed) * .4 * sc;
    capsule([x + Math.cos(a) * d, y + Math.sin(a) * d, 0], [x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d * 1.6, h], (k ? .14 : .22) * sc, .02, () => ICEC[k & 1], 'ice'); }
  castShadow(x, y, .6 * sc, .4 * sc);
}
function cairn(x, y, sc, seed) {
  for (let k = 0; k < 5; k++) sphere(x + (hash(seed, k) - .5) * .08, y, (.15 + k * .24) * sc, (.32 - k * .045) * sc, [[98, 108, 126], [122, 132, 150], [78, 86, 104]][k % 3], 'rough');
  sphere(x, y, 1.3 * sc, .14 * sc, SNOWC, 'fur'); castShadow(x, y, .7 * sc, .35 * sc);
}
KIT[3] = {
  posts(P, q, H) { growFrostCrag(q.x, q.y, .5 + H * .05, q.s * 11 + 4); iceSpikes(q.x + .55, q.y + .45, .55, q.s + 2); },
  over(P) { const [x, y] = P.at(-2.2, .5); if (okAt(x, y)) growFrostCrag(x, y, .7, P.sd + 3); },
  floor(P, x, y, w, sd, r) { if (r < .25) iceSpikes(x, y, .4 + w * .2, sd); else if (r < .4) cairn(x, y, .6, sd); else if (r < .7) sphere(x, y, .05, .2 + w * .15, SNOWC, 'fur'); },
  wall(P, x, y, w, d, sd, r) { if (r < .5) growFrostCrag(x, y, .4 + Math.min(.35, d * .12), sd); else if (r < .8) sphere(x, y, .1, .5, SNOWC, 'fur'); else iceSpikes(x, y, .6, sd); },
};
// 무너진 성채: 문 양옆 무너진 망루(쌓은 돌)와 깨진 아치, 찢긴 깃발, 떨어진 돌덩이
const STC = [[104, 100, 108], [124, 120, 126], [144, 140, 144]];
function block(x, y, z, a, w, h, col) { obb([x, y, z], [Math.cos(a) * w, Math.sin(a) * w, 0], [-Math.sin(a) * w * .8, Math.cos(a) * w * .8, 0], [0, 0, h], col, 'plate'); }
KIT[4] = {
  posts(P, q, H) {
    const a = Math.atan2(P.oy, P.ox), rows = Math.round(H / .42) + 1;
    for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) {
      if (r === rows - 1 && hash(k, q.s + r) < .45) continue;   // 꼭대기는 이 빠짐
      const b = k / 4 * TAU + (r & 1) * .78, rr = .5;
      block(q.x + Math.cos(b) * rr * .55, q.y + Math.sin(b) * rr * .55, .21 + r * .42, a + b, .3, .2, STC[(r + k + q.s + 3) % 3]);
    }
    for (let k = 0; k < 3; k++) sphere(q.x + (hash(k, q.s) - .5) * .6, q.y + .3, rows * .42 - .1, .13, [92, 112, 70], 'fur');   // 이끼
    for (let k = 0; k < 3; k++) { const b = hash(q.s, k + 5) * TAU; block(q.x + Math.cos(b) * 1, q.y + Math.sin(b) * 1, .12, b, .22, .12, STC[k % 3]); }   // 떨어진 돌
    if (q.s > 0) {   // 찢긴 진홍 깃발: 망루 꼭대기 장대에 늘어져요
      const top = rows * .42 + .1; capsule([q.x, q.y, top - .3], [q.x, q.y, top + 1.1], .04, .03, () => [70, 60, 56], 'solid');
      for (let z = 0; z < .9; z += .07) { const sw = Math.sin(z * 4) * .06; obb([q.x + P.ox * .22 + sw, q.y + P.oy * .22, top + .95 - z], [P.ox * .2, P.oy * .2, 0], [P.px * .03, P.py * .03, 0], [0, 0, .045], z > .75 && hash(z * 9, q.s) < .5 ? [110, 40, 40] : [150, 46, 44], 'cloth'); }
    }
    castShadow(q.x, q.y, H, .6);
  },
  over(P) {   // 깨진 아치: 양 기둥에서 몇 돌씩 휘어 나오다 끊김 (카메라를 등진 출구에선 가운데까지)
    const n = 9, R0 = 2.7, z0 = 2.2;
    for (let k = 1; k < n; k++) {
      const th = k / n * Math.PI; if (!P.face ? (k === 4 && hash(P.sd, 1) < .5) : (k > 2 && k < n - 2)) continue;
      const [x, y] = P.at(-.1, Math.cos(th) * R0); block(x, y, z0 + Math.sin(th) * 1.2, Math.atan2(P.py, P.px) + Math.PI / 2, .26, .2, STC[k % 3]);
    }
  },
  floor(P, x, y, w, sd, r) { if (r < .35) block(x, y, .14, r * 20, .22 + w * .1, .14, STC[sd % 3]); else if (r < .45) { capsule([x, y, 0], [x, y, .55], .22, .2, () => STC[1], 'plate'); castShadow(x, y, .3, .3); } else if (r < .52) { sphere(x, y, .12, .13, [110, 106, 110], 'gloss'); } },
  wall(P, x, y, w, d, sd, r) { if (r < .55 && d > .9) withLook(4, () => growRuinWall(x, y, .5, sd)); else if (r < .8) for (let k = 0; k < 3; k++) block(x + k * .3, y - k * .2, .14, sd + k, .25, .15, STC[k % 3]); },
};
// 잿빛 화산: 흑요석 첨탑과 용암 줄기, 숨 쉬는 불씨 구멍, 검은 돌
function obsidian(x, y, h, r, seed) {
  capsule([x, y, 0], [x + .08, y, h], r, .04, () => [36, 30, 40], 'gloss');
  capsule([x + r * .6, y + .15, 0], [x + r * .8, y + .25, h * .5], r * .5, .03, () => [50, 40, 48], 'gloss');
  for (let z = .1; z < h * .75; z += .12) sphere(x + r * .35, y + r * .5, z, .05, z < h * .4 ? [255, 160, 60] : [220, 80, 40], 'solid');
  sphere(x, y, .02, r * 1.3, [120, 40, 24], 'solid');
  glowSpots.push({ x: x + r * .35, y: y + r * .5, z: h * .3, c: 3, ph: hash(seed, 2) * 6.28 });
  castShadow(x, y, h * .5, r * .8);
}
KIT[5] = {
  posts(P, q, H) { obsidian(q.x, q.y, H + .6, .42, q.s); obsidian(q.x + .55, q.y + .35, H * .5, .24, q.s + 4); },
  over(P) { const [x, y] = P.at(-2.2, -.7); if (okAt(x, y)) obsidian(x, y, 2.4, .5, P.sd); },
  floor(P, x, y, w, sd, r) { if (r < .3) { sphere(x, y, .1, .2, [40, 34, 38], 'gloss'); sphere(x, y, .02, .3, [110, 40, 24], 'solid'); glowSpots.push({ x, y, z: .15, c: 3, ph: r * 40 }); } else if (r < .55) sphere(x, y, .12, .18 + w * .12, [44, 38, 42], 'rough'); else if (r < .62) obsidian(x, y, .9, .2, sd); },
  wall(P, x, y, w, d, sd, r) { if (r < .5) rockHeap(x, y, .7 + Math.min(.4, d * .15), [[40, 36, 40], [66, 58, 60], [30, 26, 30]], sd); else if (r < .7) obsidian(x, y, 1.6, .35, sd); },
};
// 폭풍 첨탑: 현무암 기둥에 피뢰침, 그을린 유리, 구리 막대
KIT[6] = {
  posts(P, q, H) { const R = window.ROD_TIPS, n0 = R ? R.length : 0; growStormSpire(q.x, q.y, .42 + H * .03, q.s * 5 + 2); if (R && R.length > n0) q.tip = R.splice(n0)[0]; },
  over(P) { const [x, y] = P.at(-2.2, .4), R = window.ROD_TIPS, n0 = R ? R.length : 0; if (okAt(x, y)) growStormSpire(x, y, .5, P.sd + 1); if (R) R.length = n0; },
  floor(P, x, y, w, sd, r) { if (r < .2) { capsule([x, y, 0], [x, y, .9], .03, .02, () => [80, 84, 92], 'plate'); sphere(x, y, .92, .045, [196, 120, 70], 'gloss'); for (let j = 0; j < 6; j++) sphere(x + Math.cos(j) * .3, y + Math.sin(j) * .3, .02, .08, [34, 32, 40], 'gloss'); } else if (r < .45) sphere(x, y, .08, .16, [74, 80, 98], 'rough'); },
  wall(P, x, y, w, d, sd, r) { if (r < .55) rockHeap(x, y, .7, [[58, 62, 78], [74, 80, 98], [92, 100, 120]], sd, null, 'rock'); else if (r < .7 && d > 1) { const R = window.ROD_TIPS, n0 = R ? R.length : 0; growStormSpire(x, y, .4, sd); if (R) R.length = n0; } },
};
// 별빛 틈: 별 조각 결정, 떠 있는 작은 결정
KIT[7] = {
  posts(P, q, H) { withLook(7, () => growStarShards(q.x, q.y, .5 + H * .05, q.s * 3 + 1)); },
  over(P) { const [x, y] = P.at(-2.2, -.3); if (okAt(x, y)) withLook(7, () => growStarShards(x, y, .65, P.sd)); },
  floor(P, x, y, w, sd, r) { if (r < .3) { const f = .35 + r; capsule([x, y, f], [x, y, f + .6], .12, .02, () => [170, 130, 240], 'gloss'); capsule([x, y, f], [x, y, f - .2], .12, .02, () => [120, 90, 200], 'gloss'); castShadow(x, y, f, .15); glowSpots.push({ x, y, z: f + .3, c: 1, ph: r * 30 }); } else if (r < .5) sphere(x, y, .1, .18, [40, 34, 58], 'rough'); },
  wall(P, x, y, w, d, sd, r) { if (r < .6) withLook(7, () => growStarShards(x, y, .4 + Math.min(.3, d * .1), sd)); },
};
// 거미 동굴: 굴 바위 무더기와 석순, 문 위로 친 둥근 그물, 매달린 고치, 빛나는 알
const SILK_RGB = () => C.silk.map(c => rgb(...c));
function cocoon(x, y, z, L, seed, top) {
  const w = .22 + hash(seed, 3) * .08;
  if (window.DN && DN.silkLine) DN.silkLine([x, y, top], [x, y, z + L * .5], rgb(...C.silk[1]));
  const a = [x, y, z + L * .5], b = [x + (hash(seed, 4) - .5) * .2, y, z - L * .5];
  capsule(a, b, w * .8, w, () => [212, 210, 220], 'cloth');
  for (let k = 0; k < 4; k++) { const u = (k + .5) / 4; sphere(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), w * (1.02 + (k & 1) * .04), k & 1 ? [178, 176, 186] : [238, 236, 244], 'cloth'); }
  castShadow(x, y, z, w, .6);
}
function eggs(x, y, k, seed) {
  for (let i = 0; i < 5; i++) { const a = hash(seed, i) * TAU, d = i ? (.15 + hash(i, seed) * .3) * k : 0, r = (.12 + hash(seed + i, 2) * .06) * k;
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, r * .8 + (i > 3 ? r * .8 : 0), r, [196, 250, 150], 'glow'); }
  glowSpots.push({ x, y, z: .3 * k, c: 2, ph: hash(seed, 9) * 6.28 });
  if (window.DN && MAP.den) DN.lights.push({ x, y, z: 0, r: 2.6 * k + 1, k: .8 });
}
KIT[8] = {
  posts(P, q, H) {
    const g = Math.atan2(-P.py * q.s, -P.px * q.s);   // 길 쪽을 봐요
    withLook(8, () => { growCaveRock(q.x + P.px * q.s * .35, q.y + P.py * q.s * .35, .85 + H * .08, q.s * 19 + 3, g); growStalagmite(q.x - P.px * q.s * .55 - P.ox * .7, q.y - P.py * q.s * .55 - P.oy * .7, 1.2, .3, q.s * 5, false); });
    q.top = [q.x, q.y, 2.3 + H * .3];
  },
  over(P) {
    const [A, B] = P.posts; if (!A || !B || !window.DN || !DN.orbWeb) return;
    const hub = P.at(-.2, 0, 3.2), anchors = [A.top, [lerp(A.x, B.x, .2), lerp(A.y, B.y, .2), 4.3], [lerp(A.x, B.x, .8), lerp(A.y, B.y, .8), 4.3], B.top, [B.x, B.y, 1.4], [A.x, A.y, 1.4]];
    DN.orbWeb(hub, anchors, rgb(...C.silk[2]), rgb(...C.silk[1]), 6);
    for (const [b, L] of [[-1.6, .9], [1.3, .7]]) { const [x, y] = P.at(.2, b); cocoon(x, y, 2.6 - L, L, P.sd + b * 7, 4.4); }
  },
  floor(P, x, y, w, sd, r) { if (r < .2) eggs(x, y, .8, sd); else if (r < .45) withLook(8, () => growStalagmite(x, y, .45 + r, .2, sd, false)); else if (r < .55) { capsule([x - .2, y, .05], [x + .2, y + .05, .05], .045, .04, () => [210, 198, 170], 'solid'); sphere(x + .22, y + .05, .07, .065, [220, 208, 180], 'solid'); } },
  wall(P, x, y, w, d, sd, r) { withLook(8, () => { if (r < .6) growCaveRock(x, y, .6 + Math.min(.4, d * .15), sd); else growStalagmite(x, y, 1 + r, .3, sd, r > .9); }); },
};
// 고블린 소굴: 바깥으로 기운 뾰족 말뚝 울타리, 해골 장대, 횃불, 깃발 줄, 고물
const WD = [[96, 68, 44], [128, 92, 58], [70, 50, 34]], IRN = [86, 82, 84];
function skullPole(x, y, seed, H = 2.4) {
  capsule([x, y, 0], [x, y, H], .055, .045, () => WD[2], 'wood');
  sphere(x, y, H + .1, .16, [226, 214, 186], 'solid'); sphere(x + .09, y + .09, H + .06, .05, [40, 30, 26], 'solid'); sphere(x + .03, y + .12, H + .06, .05, [40, 30, 26], 'solid');
  for (const sd of [-1, 1]) taper([x + sd * .09, y - sd * .09, H + .2], [x + sd * .3, y - sd * .3, H + .45], .04, .01, [210, 196, 160], 'solid');
  for (let k = 0; k < 3; k++) taper([x, y, H - .25 - k * .1], [x + (hash(seed, k) - .5) * .3, y + .12, H - .75 - k * .12], .05, .015, [[190, 50, 40], [120, 70, 140], [214, 170, 60]][k], 'cloth');
  castShadow(x, y, H * .5, .25);
}
function torch(x, y, H, seed, big) {
  capsule([x, y, 0], [x, y, H], .06, .05, () => WD[0], 'wood');
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; capsule([x, y, H - .05], [x + Math.cos(a) * .12, y + Math.sin(a) * .12, H + .18], .035, .03, () => WD[2], 'wood'); }
  sphere(x, y, H + .1, .09, [90, 50, 30], 'rough');
  fires.push({ x, y, z: H + .2, small: !big, ph: hash(seed, 9) * 7 });
  if (window.DN && MAP.den) DN.lights.push({ x, y, z: 0, r: 4.2, k: .95 });
  PT.torches.push({ x, y, z: H + .3 });
  castShadow(x, y, H * .5, .2);
}
function bunting(A, B, seed) {
  const rope = rgb(70, 54, 40), cols = [[190, 50, 40], [214, 170, 60], [70, 120, 60], [120, 70, 140]].map(c => rgb(...c));
  const N = Math.max(4, Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2.2)); let prev = project(...A);
  for (let k = 1; k <= N; k++) {
    const u = k / N, z = lerp(A[2], B[2], u) - Math.sin(u * Math.PI) * .5, x = lerp(A[0], B[0], u), y = lerp(A[1], B[1], u), q = project(x, y, z);
    zLine(prev, q, rope);
    if (k < N && (k & 1)) { const c = cols[(k + seed) & 3], b = project(x, y, z - .32); zLine(q, b, c); zLine(project(x + .1, y - .1, z - .02), b, c); zLine(project(x - .1, y + .1, z - .02), b, c); }
    prev = q;
  }
}
KIT[9] = {
  posts(P, q, H) {
    // 통나무 문기둥: 꼭대기에 횃불, 앞에 짐승 해골
    const h = 2.5 + (q.s > 0 ? .15 : 0);
    taper([q.x, q.y, 0], [q.x + .03, q.y, h], .24, .18, WD[0], 'wood');
    for (const z of [.5, 1.6]) capsule([q.x, q.y, z], [q.x, q.y, z + .12], .26, .26, () => [70, 52, 36], 'leather');   // 감은 끈
    torch(q.x, q.y, h + .05, q.s + 3, true);
    sphere(q.x - P.ox * .26, q.y - P.oy * .26, h - .55, .17, [226, 214, 186], 'solid');
    for (const sd of [-1, 1]) sphere(q.x - P.ox * .4 + P.px * sd * .07, q.y - P.oy * .4 + P.py * sd * .07, h - .53, .045, [40, 30, 26], 'solid');
    q.top = [q.x, q.y, h - .1];
    // 말뚝 울타리: 문기둥 바깥으로, 걷지 않는 땅에만 (기울기는 바깥·오는 쪽으로)
    const g = Math.atan2(P.oy, P.ox) + Math.PI;
    for (let b = 3.15; b < 6.2; b += .32) {
      const [x, y] = P.at(-.05 + Math.sin(b * 2.1) * .06, q.s * b); if (mapDistFast(x, y) < .15 || !okAt(x, y, .2)) continue;
      const hh = 1.55 + hash(b * 9, q.s) * .5 - (b - 3) * .06, lx = Math.cos(g) * .22, ly = Math.sin(g) * .22;
      taper([x, y, 0], [x + lx, y + ly, hh], .12, .02, WD[(b * 3 | 0) % 2 ? 1 : 0], 'wood');
      if (hash(b, q.s + 4) < .12) sphere(x + lx, y + ly, hh + .08, .12, [226, 214, 186], 'solid');   // 꽂힌 해골
    }
    for (const z of [.55, 1.15]) { const [x0, y0] = P.at(-.05, q.s * 3.15), [x1, y1] = P.at(-.05, q.s * 5.4); if (mapDistFast(x1, y1) > .15) capsule([x0, y0, z], [x1, y1, z - .1], .035, .035, () => [86, 70, 50], 'solid'); }
    if (q.s > 0) { const [x, y] = P.at(1.1, q.s * 3.7); if (okAt(x, y) && mapDistFast(x, y) > -.3) skullPole(x, y, q.s + 11); }
    castShadow(q.x, q.y, h * .5, .35);
  },
  over(P) {
    const [A, B] = P.posts; if (!A || !B || !A.top || !B.top) return;
    // 가로대: 두 문기둥 위를 잇는 통나무, 가운데 매달린 해골과 깃발 줄
    const z = Math.min(A.top[2], B.top[2]) - .05;
    capsule([A.x, A.y, z], [B.x, B.y, z], .13, .13, () => WD[1], 'wood');
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    capsule([mx, my, z - .1], [mx, my, z - .55], .02, .02, () => [86, 70, 50], 'solid');
    sphere(mx, my, z - .7, .2, [226, 214, 186], 'solid');
    for (const sd of [-1, 1]) { sphere(mx - P.ox * .14 + P.px * sd * .08, my - P.oy * .14 + P.py * sd * .08, z - .68, .055, [40, 30, 26], 'solid'); taper([mx + P.px * sd * .15, my + P.py * sd * .15, z - .6], [mx + P.px * sd * .45, my + P.py * sd * .45, z - .35], .05, .015, [210, 196, 160], 'solid'); }
    bunting([A.x, A.y, z - .2], [mx - P.px * .4, my - P.py * .4, z - .25], P.sd); bunting([mx + P.px * .4, my + P.py * .4, z - .25], [B.x, B.y, z - .2], P.sd + 1);
  },
  floor(P, x, y, w, sd, r) {
    if (r < .18) { const s = .2 + r * .5, a = r * 30; obb([x, y, s], [Math.cos(a) * s, Math.sin(a) * s, 0], [-Math.sin(a) * s, Math.cos(a) * s, 0], [0, 0, s], WD[1], 'wood'); castShadow(x, y, s, s * 1.3); }
    else if (r < .28) { capsule([x, y, .25], [x, y, .7], .26, .26, () => WD[1], 'wood'); for (const z of [.35, .6]) sphere(x, y, z, .27, IRN, 'solid'); castShadow(x, y, .5, .3); }
    else if (r < .42) for (let k = 0; k < 3; k++) sphere(x + k * .12, y - k * .08, .03, .08, [244, 200, 80], 'gloss');
    else if (r < .52) { capsule([x - .2, y, .05], [x + .2, y + .05, .05], .045, .04, () => [210, 198, 170], 'solid'); sphere(x + .22, y + .05, .07, .065, [220, 208, 180], 'solid'); }
  },
  wall(P, x, y, w, d, sd, r) { if (r < .35) withLook(9, () => growCaveRock(x, y, .55 + Math.min(.35, d * .12), sd)); else if (r < .6) { const s = .25 + r * .4; obb([x, y, s], [s, 0, 0], [0, s, 0], [0, 0, s], WD[r < .5 ? 1 : 2], 'wood'); castShadow(x, y, s, s); } },
};
// 모래 바다: 띠 무늬 사암 기둥 둘과 깨진 들보, 대추야자, 바랜 뼈, 반쯤 묻힌 항아리
const SST = [[150, 104, 66], [186, 138, 88], [214, 170, 112], [236, 204, 150]];
function sandPillar(x, y, H, seed) {
  for (let z = 0; z < H; z += .34) { const k = z / H; capsule([x, y, z], [x, y, z + .34], .42 - k * .06 + (hash(z * 9, seed) - .5) * .05, .4 - k * .06, () => SST[1 + ((z / .34 | 0) % 3 === 1 ? 1 : 0)], 'rough'); }
  obb([x, y, H + .1], [.5, 0, 0], [0, .5, 0], [0, 0, .1], SST[2], 'plate');
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + seed; sphere(x + Math.cos(a) * .55, y + Math.sin(a) * .55, .05, .25 + hash(seed, k) * .1, [222, 180, 118], 'solid'); }   // 발치에 쌓인 모래
  castShadow(x, y, H, .5);
}
KIT[10] = {
  posts(P, q, H) { sandPillar(q.x, q.y, H + .3, q.s * 7 + 2); q.top = [q.x, q.y, H + .3 + .2]; },
  over(P) {
    const [A, B] = P.posts; if (!A || !B) return;
    if (hash(P.sd, 3) < .65) {   // 들보: 한쪽은 기둥 위에, 한쪽은 부러져 땅에 기대요
      const z = A.top[2] + .12, m = [lerp(A.x, B.x, .62), lerp(A.y, B.y, .62)];
      obb([lerp(A.x, m[0], .5), lerp(A.y, m[1], .5), z], [(m[0] - A.x) / 2 + .2 * Math.sign(m[0] - A.x || 1) * 0, (m[1] - A.y) / 2, 0], [-P.ox * .3, -P.oy * .3, 0], [0, 0, .17], SST[2], 'plate');
      if (!P.face) { const [x, y] = P.at(-1.4, 1.2); obb([x, y, .25], [P.px * .7, P.py * .7, .15], [-P.ox * .3, -P.oy * .3, 0], [0, 0, .17], SST[1], 'plate'); }
    }
    const [x, y] = P.at(-2.2, -1.6); if (okAt(x, y) && window.DN && DN.growPalm) DN.growPalm(x, y, .7, P.sd);
  },
  floor(P, x, y, w, sd, r) { if (r < .2 && window.DN && DN.bleachedBones) DN.bleachedBones(x, y, r * 40, .6, sd); else if (r < .38) for (let k = 0; k < 7; k++) { const a = hash(sd, k) * TAU, l = .35; capsule([x, y, .02], [x + Math.cos(a) * l, y + Math.sin(a) * l, .3], .03, .01, () => k % 3 ? [196, 168, 98] : [150, 126, 70], 'solid'); } else if (r < .5) { sphere(x, y, .15, .2, [184, 110, 66], 'rough'); sphere(x, y, .33, .08, [150, 84, 52], 'rough'); } },
  wall(P, x, y, w, d, sd, r) { if (r < .5) rockHeap(x, y, .7, SST, sd); else if (r < .65 && d > 1) sandPillar(x, y, .9 + r, sd); },
};
// 오우거 동굴: 문 위로 휘어 만나는 거수의 엄니 한 쌍, 해골 무더기, 화로, 주술 토템
const BN = [[230, 218, 190], [200, 184, 152], [156, 140, 112]], OST = [[84, 74, 64], [112, 100, 86], [140, 128, 110]];
function brazier(x, y, seed) {
  const h = 1;
  capsule([x, y, 0], [x, y, h], .2, .16, () => OST[1], 'rock');
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; sphere(x + Math.cos(a) * .3, y + Math.sin(a) * .3, h + .08, .13, OST[k & 1 ? 0 : 2], 'rock'); }
  sphere(x, y, h + .06, .24, [40, 30, 24], 'solid');
  fires.push({ x, y, z: h + .22, ph: hash(seed, 3) * 7 });
  if (window.DN && MAP.den) DN.lights.push({ x, y, z: 0, r: 5, k: 1 });
  PT.torches.push({ x, y, z: h + .3 });
  castShadow(x, y, h * .6, .4);
}
function skullPile(x, y, seed, n = 5) {
  for (let i = 0; i < n; i++) { const a = hash(seed, i) * TAU, d = hash(i, seed) * .35, h = i < 3 ? .14 : .32, cx = x + Math.cos(a) * d * (i < 3 ? 1 : .5), cy = y + Math.sin(a) * d * (i < 3 ? 1 : .5);
    sphere(cx, cy, h, .15, BN[i & 1], 'solid'); const fa = hash(seed + i, 4) * TAU;
    for (const s of [-1, 1]) sphere(cx + Math.cos(fa) * .12 - Math.sin(fa) * s * .055, cy + Math.sin(fa) * .12 + Math.cos(fa) * s * .055, h + .02, .04, [36, 30, 24], 'solid'); }
}
KIT[11] = {
  posts(P, q, H) {
    // 엄니: 기둥 자리에서 솟아 문 위로 휘어 들어와요 (끝이 마주 봐요)
    let prev = [q.x, q.y, 0], r = .3;
    for (let i = 1; i <= 9; i++) {
      const u = i / 9, th = u * 2.3, b = q.s * (2.7 - (1 - Math.cos(th)) * 1.15), a = -.1 - Math.sin(th) * .35, z = Math.sin(th * .78) * (3.4 + H * .1), [x, y] = P.at(a, b), r1 = .3 * (1 - u * .82);
      taper(prev, [x, y, z], r, r1, BN[i < 2 ? 2 : i > 6 ? 0 : 1], 'solid'); prev = [x, y, z]; r = r1;
    }
    for (let k = 0; k < 3; k++) { const [x, y] = P.at(.1, q.s * (2.7 - .1 * k)); capsule([x, y, .5 + k * .35], [x + .05, y, .62 + k * .35], .33, .33, () => [120, 60, 40], 'leather'); }   // 감은 가죽끈
    skullPile(q.x + P.px * q.s * .45 - P.ox * .4, q.y + P.py * q.s * .45 - P.oy * .4, q.s * 3 + 1, 4);
    if (q.s < 0) brazier(...P.at(.9, -3.4), q.s + 5); else if (window.DN && DN.totemPole) { const [x, y] = P.at(.9, 3.5); DN.totemPole(x, y, Math.atan2(-P.oy, -P.ox), q.s + 2, 2.2, true); }
    castShadow(q.x, q.y, 1.6, .5);
  },
  over(P) {},
  floor(P, x, y, w, sd, r) {
    if (r < .2) skullPile(x, y, sd, 3);
    else if (r < .4) { const a = r * 20; capsule([x - Math.cos(a) * .35, y - Math.sin(a) * .35, .06], [x + Math.cos(a) * .35, y + Math.sin(a) * .35, .06], .06, .05, () => BN[1], 'solid'); sphere(x + Math.cos(a) * .4, y + Math.sin(a) * .4, .09, .09, BN[0], 'solid'); }
    else if (r < .5) { obb([x, y, .04], [.5, .15, 0], [-.12, .4, 0], [0, 0, .03], [150, 112, 78], 'leather'); }
  },
  wall(P, x, y, w, d, sd, r) { withLook(11, () => { if (r < .6) growCaveRock(x, y, .6 + Math.min(.4, d * .15), sd); else if (r < .75) growStalagmite(x, y, .9 + r, .28, sd, false); }); },
};

// 굴 입구 언덕: 밖에서 굴(거미·고블린·오우거)로 가는 문, 카메라를 등진 문이면 문 뒤로 바위 언덕을 쌓아 굴 어귀처럼 (post가 그 안을 어둡게)
function mound(P) {
  if (P.face || !P.L.cave || MAP.den) return;
  const g = Math.atan2(-P.oy, -P.ox), B = MAP_BOUNDS;
  for (const [a, b, s] of [[-1.3, -3.9, 1], [-1.3, 3.9, 1], [-1.8, -2.3, 1.15], [-1.8, 2.3, 1.15], [-2.4, -.8, 1.25], [-2.4, .9, 1.25], [-.7, -5.2, .75], [-.7, 5.2, .75]]) {
    const [x, y] = P.at(a, b); if (x < B.x0 - 2.5 || x > B.x1 + 2.5 || y < B.y0 - 2.5 || y > B.y1 + 2.5 || !offPit(x, y, .4)) continue;
    growCaveRock(x, y, s, (P.sd + a * 31 + b * 7) | 0, g);
  }
}
// 굽기: decorateField 뒤 (그 구역 장식은 이 자리를 비워 뒀어요)
PT.torches = [];
PT.build = () => {
  PT.torches = [];
  for (const P of PT.list) {
    const K = KIT[P.T]; if (!K) continue;
    withLook(P.T, () => {
      mound(P);
      for (const q of P.posts) K.posts(P, q, 2.4 + hash(P.sd, q.s + 3) * .6);
      K.over(P);
      spots(P, 1.5, 'wall', (x, y, w, d, sd, r) => { if (!clearOf(P, x, y, .3) || r > .62 + w * .3) return; if (P.face && hidesGate(P, x, y, 2.4, .8)) return; K.wall(P, x, y, w, d, sd, hash(sd, 7)); });
      spots(P, 1.25, 'floor', (x, y, w, d, sd, r) => { if (!clearOf(P, x, y, .2) || r > .22 + w * .25) return; K.floor(P, x, y, w, sd, hash(sd, 5)); });
    });
    // 굴에서 밖으로 나가는 문: 바깥 빛이 들어와요 (밖에서 굴로 가는 문은 post가 너머를 어둡게)
    if (MAP.den && window.DN && !P.L.cave) { DN.lights.push({ x: P.x, y: P.y, z: 0, r: 7, k: 1.05 }); const [x, y] = P.at(3, 0); DN.lights.push({ x, y, z: 0, r: 5, k: .55 }); }
  }
};

/* ---------- 5. 굽기 끝: 둘레를 그 지역 빛으로 (굴로 가는 문은 너머가 어둡게) ---------- */
PT.post = () => {
  for (const P of PT.list) {
    const L = P.L, tc = L.tint, b0 = P.bb;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of [[b0[0], b0[1]], [b0[2], b0[3]], [b0[0], b0[3]], [b0[2], b0[1]]]) for (const z of [0, 6]) { const q = project(x, y, z); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
    const dark = L.cave && !MAP.den;
    for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
      const i = iy * W + ix, d = zb[i]; if (d < -1e8) continue;
      const u = (ix + .5 - OX) / S, A = (iy + .5 - OY) / S, v = A * SIN + d * COS, z = d * SIN - A * COS, x = (u + v) / R2, y = (v - u) / R2;
      const w = wRaw(P, x, y) + wNoise(P, x, y) * .6; if (w <= 0) continue;
      const bq = bayerAt(ix, iy), c = pix[i], r = c & 255, g = c >> 8 & 255, bl = c >> 16 & 255;
      if (dark) {   // 굴 입구: 문 너머(맵 가장자리 쪽)로 갈수록 어둠, 높은 곳(굴 천장 바위)도 조금
        const a = -((x - P.x) * P.ox + (y - P.y) * P.oy), side = Math.abs((x - P.x) * P.px + (y - P.y) * P.py);
        const m = clamp((.7 - a) / 2, 0, 1) * clamp((2.9 - side) / 1.3, 0, 1) * clamp((3.6 - z) / 1.4, 0, 1);
        const lv = m > 0 ? Math.floor(m * 4 + bq * .999) / 4 : 0;
        if (lv > 0) { const f = 1 - lv * .72; pix[i] = rgb(r * f + 2 * lv, g * f + 2 * lv, bl * f + 7 * lv); continue; }
      }
      const k = Math.min(L.tk, w * .5) * (z > 2 ? .7 : 1);
      if (bq > k * 2.6) continue;
      pix[i] = rgb(r + (tc[0] - r) * k * 1.3, g + (tc[1] - g) * k * 1.3, bl + (tc[2] - bl) * k * 1.3);
    }
  }
};

/* ---------- 6. 매 프레임: 땅 빛·공기·가끔 pixelfx ---------- */
const AIR = {
  fireflies: { n: 26, c: [[255, 236, 130], [170, 220, 90]] }, spores: { n: 34, c: [[200, 220, 170], [140, 170, 120]] }, dust: { n: 30, c: [[236, 180, 120], [200, 130, 80]] },
  snow: { n: 46, c: [[250, 252, 255], [190, 210, 236]] }, rain: { n: 40, c: [[170, 200, 240], [120, 150, 200]] }, embers: { n: 34, c: [[255, 200, 90], [220, 80, 30]] },
  stars: { n: 32, c: [[255, 255, 255], [190, 150, 255]] }, silk: { n: 18, c: [[236, 238, 248], [150, 154, 172]] }, smoke: { n: 22, c: [[110, 100, 96], [80, 72, 70]] }, sand: { n: 36, c: [[240, 208, 148], [196, 148, 90]] },
};
// 그 점이 앞의 것(주인공·몹·기둥)에 가리지 않나
const seen = (sx, sy, d) => sx >= clipX0 && sy >= clipY0 && sx <= clipX1 && sy <= clipY1 && d > zb[sy * W + sx] - .05;
PT.draw = () => {
  if (!PT.list.length || !G.player) return;
  const p = G.player, t = STILL ? 0 : G.time;
  for (const P of PT.list) {
    if (Math.hypot(P.x - p.x, P.y - p.y) > 26) continue;
    const g = project(P.x, P.y, 0); if (g.sx < clipX0 - 160 || g.sx > clipX1 + 160 || g.sy < clipY0 - 160 || g.sy > clipY1 + 120) continue;
    const L = P.L, [cx, cy] = P.at(.9, 0);
    lightPool(cx, cy, 3.2, L.pool, .55 + .15 * Math.sin(t * 1.7 + P.sd));
    if (!MAP.den) for (const T0 of PT.torches) if (Math.hypot(T0.x - P.x, T0.y - P.y) < 9) lightPool(T0.x, T0.y, 2.3, [12, 6, 1], .45 + .12 * Math.sin(t * 9 + T0.x * 3) * Math.sin(t * 5.3 + T0.y));
    // 공기: 문 둘레(안쪽으로 6칸, 옆으로 4.5칸)에만, 가장자리로 갈수록 성기게
    const A = AIR[L.air]; if (!A) continue;
    const ca = rgb(...A.c[0]), cb = rgb(...A.c[1]), pa = [], pb = [];
    const put = (x, y, z, arr, big) => { const q = project(x, y, z), sx = Math.round(q.sx), sy = Math.round(q.sy); if (!seen(sx, sy, q.d)) return; arr.push([sx, sy]); if (big) arr.push([sx + 1, sy], [sx, sy + 1], [sx + 1, sy + 1]); };
    for (let i = 0; i < A.n; i++) {
      const h1 = hash(i, P.sd % 911), h2 = hash(P.sd % 577, i), h3 = hash(i + 7, 3), h4 = hash(i, 11);
      let a = -1.5 + h1 * 7.5, b = (h2 - .5) * 9, z;
      const w = 1 - Math.hypot(a > 0 ? a / 6.5 : a / 2.5, b / 4.8); if (w <= 0 || bayerAt(i * 3, i) > w * 1.8) continue;
      switch (L.air) {
        case 'fireflies': if (Math.sin(t * (1.2 + h3) + i * 3) < .2) continue; a += Math.sin(t * .3 + i) * .8; b += Math.cos(t * .25 + i * 2) * .8; z = .5 + h3 * 1.6 + Math.sin(t + i) * .2; break;
        case 'spores': z = (h3 * 3.5 + t * .25) % 3.5; b += Math.sin(t * .4 + i) * .5; break;
        case 'dust': a += ((t * (1 + h4)) % 4) - 2; z = .2 + h3 * 1.2; break;
        case 'snow': z = 5 - (h3 * 5 + t * (.9 + h4 * .7)) % 5; b += Math.sin(t * 1.3 + i) * .35; break;
        case 'rain': { z = 6 - (h3 * 6 + t * 8) % 6; const q = project(...P.at(a, b - z * .15, z)), sx = Math.round(q.sx), sy = Math.round(q.sy); if (!seen(sx, sy, q.d)) continue; for (let k = 0; k < 3; k++) (k < 1 ? pa : pb).push([sx - k, sy - k * 2]); continue; }
        case 'embers': z = (h3 * 4 + t * (.8 + h4)) % 4; b += Math.sin(t * 2 + i) * .25; break;
        case 'stars': { const tw = Math.sin(t * 3 + i * 1.7); if (tw < -.3) continue; z = .4 + h3 * 2.6 + Math.sin(t * .5 + i) * .3; const [x, y] = P.at(a, b); put(x, y, z, tw > .8 ? pa : pb, tw > .9); continue; }
        case 'silk': z = 1 + h3 * 2.5 + Math.sin(t * .6 + i) * .3; a += Math.sin(t * .2 + i) * .6; { const [x, y] = P.at(a, b), q = project(x, y, z), sx = Math.round(q.sx), sy = Math.round(q.sy); if (!seen(sx, sy, q.d)) continue; for (let k = 0; k < 3; k++) (k ? pb : pa).push([sx + k, sy + (k >> 1)]); } continue;
        case 'smoke': { const T0 = PT.torches.length ? PT.torches[i % PT.torches.length] : null; if (!T0) continue; const e = (t * .35 + h1) % 1; const x = T0.x + Math.sin(t + i) * .2 * e + e * .3, y = T0.y - e * .3; put(x, y, T0.z + e * 2.2, e < .5 ? pa : pb, e > .3); continue; }
        case 'sand': a += ((t * (2 + h4 * 2)) % 5) - 2.5; z = .15 + h3 * 1; { const [x, y] = P.at(a, b), q = project(x, y, z), sx = Math.round(q.sx), sy = Math.round(q.sy); if (!seen(sx, sy, q.d)) continue; (h4 < .5 ? pa : pb).push([sx, sy], [sx + 1, sy], [sx + 2, sy]); } continue;
        default: continue;
      }
      const [x, y] = P.at(a, b); put(x, y, z, h4 < .45 ? pa : pb, L.air === 'fireflies' || L.air === 'snow' && h4 < .3);
    }
    drawDots(pb, cb); drawDots(pa, ca);
    // 폭풍: 두 피뢰침 끝 사이로 가끔 번개 줄기
    if (P.T === 6 && P.posts.length === 2 && P.posts[0].tip && P.posts[1].tip) {
      const ph = (t * .45 + P.sd * .01) % 1;
      if (ph < .08) { const A2 = P.posts[0].tip, B2 = P.posts[1].tip, sd = Math.floor(t * 20); let prev = project(A2.x, A2.y, A2.z);
        for (let k = 1; k <= 10; k++) { const u = k / 10, j = k < 10 ? (hash(k, sd) - .5) * .7 : 0, q = project(lerp(A2.x, B2.x, u) + j * P.ox, lerp(A2.y, B2.y, u) + j * P.oy, lerp(A2.z, B2.z, u) + Math.sin(u * Math.PI) * .4 + (hash(sd, k) - .5) * .5); zLine(prev, q, rgb(220, 240, 255)); zLine({ sx: prev.sx + 1, sy: prev.sy, d: prev.d }, { sx: q.sx + 1, sy: q.sy, d: q.d }, rgb(150, 200, 255)); prev = q; } }
    }
    // 가끔 pixelfx 한 번 (가까이 있을 때만)
    if (L.fx && !STILL && !window.GALLERY && Math.hypot(P.x - p.x, P.y - p.y) < 14) {
      P.fxT = (P.fxT ?? (hash(P.sd, 2) * L.fx[2])) - (G.dtLast || 1 / 60);
      if (P.fxT <= 0) { P.fxT = L.fx[2] * (.7 + Math.random() * .6); const [fx2, fy2] = P.at(-.2 + Math.random() * 2.4, (Math.random() - .5) * 4); pfx(L.fx[0], fx2, fy2, { z: .2 + Math.random() * .8, k: L.fx[1], light: .6 }); }
    }
  }
};
})();
