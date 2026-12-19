/* 전설 성좌 (12/19, 사용자: "전설레벨을 제한 두고 노드설계", "노드를 스텟말고도 스킬범위나 큰노드에 발사체추가 같은 다양한 재미를 주는 노드들")
   60레벨 뒤 전설 레벨(최대 PARA_MAX 100)마다 1점 → 별자리판(노드 271개)에 찍음. 예전 네 갈래(무력·강인·재주·행운 갈래마다 50)는 판의 네 갈래가 됨.
   판: 가운데 시작 별 → 갈래마다 줄기(작은 6 + 관문) → 두 가지(작은 7 + 큰 2 + 키스톤) · 가지의 큰 노드마다 고리 송이(작은 4 + 큰 1) ·
       관문 사이 다리(작은 6 + 큰 1) · 다리 가운데에서 바깥으로 무기 별자리 아홉(작은 5 + 큰 1, 그 무기를 들었을 때만).
   저장: C.para = { lv, xp, v: 2, nodes: [노드 id…], seen: 1(안내 창을 봄) }. 찍는 중인 것(pend)은 저장 안 함 → 전설 성좌 창 「적용」(applyNow → apply).
   능력치는 옵션처럼(computeStats → paraPseudo → Legend.pseudo), 싸움 효과는 game.js 갈고리가 window.Legend가 있을 때만 부름:
     dealDamageNow(crit·dmgK·onHit) · hurtPlayer(hurtK·onBlock·afterHurt) · killEnemyNow(onKill) · roll(onRoll) · drinkPotion(onPotion) · castSkill(manaK·hpCost·onCast)
     atkIvl(aspdK) · 이동(moveAdd) · 화살(pierced·arrowEnd) · 모아 치기(chargeR·chargeHit) · updateSkills(tick) · toggleLegend(show: 화면 전체를 덮는 창) · renderTrainer(trainerCard) */
(() => {
const PI = Math.PI;
const STEP = 46, GATE_R = 320, BR_ANG = .55, RING = 62, W_STEP = 50;
const MAXLV = () => (typeof PARA_MAX !== 'undefined' ? PARA_MAX : 100);

/* ---------- 판 데이터 ---------- */
const ARMS = [
  { k: 'mi', n: '무력', c: '#ff8a5a', ang: -PI / 2, stem: [['atk', 1]],
    gate: { n: '전사의 피', f: 'warBlood', d: '적을 쓰러뜨리면 3초 동안 공격력 +10%' },
    br: [
      { k: 'ex', n: '처형 가지', side: -1, sm: [[['elite', 2]], [['grog', 2]]],
        N1: { n: '뼈 부수기', f: 'boneBreak', o: [['grog', 10]], d: '그로기가 꽉 찬 정예·보스는 2초 더 쓰러져 있어요' },
        C1: { n: '목 베기', f: 'neck', d: '체력 35% 아래인 적에게 피해 +30%' },
        N2: { n: '시체 폭발', f: 'corpse', d: '쓰러뜨린 적이 터져 2칸 안 적에게 그 적 최대 체력의 15% 피해' },
        C2: { n: '깊은 상처', f: 'deepWound', o: [['bleedc', 10]], d: '피 흘리는 적에게 피해 +10%' },
        K: { n: '처형인', f: 'executioner', d: '체력 30% 아래인 적에게 피해 +40%|체력 70% 넘는 적에게 피해 −15%' } },
      { k: 'el', n: '원소 가지', side: 1, sm: [[['fire', 3]], [['cold', 3]], [['light', 3]]],
        N1: { n: '잿불 칼날', f: 'emberBlade', d: '스킬에 맞은 적이 3초 동안 그 피해의 22%만큼 더 불타요' },
        C1: { n: '불씨', f: 'embers', d: '불타는 적이 쓰러지면 2칸 안 적에게 불이 옮겨 붙어요' },
        N2: { n: '번개 사슬', f: 'chainBolt', d: '평타가 25% 확률로 가까운 적 하나에게 튀어요 (피해 35%)' },
        C2: { n: '서리 손', f: 'frostHand', d: '스킬에 맞은 적이 2.5초 동안 22% 느려져요' },
        K: { n: '원소 순환', f: 'cycle', o: [['atk', -15]], d: '스킬을 쓸 때마다 불꽃 → 서리 → 번개 룬이 차례로 붙어요' } },
    ] },
  { k: 'cr', n: '재주', c: '#ffd24a', ang: 0, stem: [['crit', .1], ['aspd', .2]],
    gate: { n: '집중', f: 'focus', d: '같은 적을 세 번 맞히면 다음 공격은 반드시 치명타' },
    br: [
      { k: 'vt', n: '급소 가지', side: -1, sm: [[['crit', .2]], [['cdmg', 2]]],
        N1: { n: '연쇄 치명', f: 'chainCrit', d: '치명타가 터지면 25% 확률로 한 번 더 베어요 (피해 50%)' },
        C1: { n: '약점 간파', f: 'weakSpot', d: '기절·둔화·그로기인 적에게 치명타 확률 +10%p' },
        N2: { n: '피 냄새', f: 'bloodScent', d: '치명타가 터지면 2초 동안 공격 속도 +10%' },
        C2: { n: '피를 보는 눈', f: 'bloodEye', d: '치명타가 적에게 3초 출혈을 남겨요 (그 피해의 15%)' },
        K: { n: '일격필살', f: 'oneShot', o: [['cdmg', 80], ['critHalf', 1]] } },
      { k: 'wd', n: '바람 가지', side: 1, sm: [[['move', .5]], [['aspd', .5]]],
        N1: { n: '바람 걸음', f: 'windStep', d: '구르기 대기 −25%|구른 뒤 1초 동안 공격 속도 +20%' },
        C1: { n: '잔상', f: 'afterimage', d: '구른 자리에 잔상이 남았다가 1초 뒤 터져요 (공격력 60%)' },
        N2: { n: '메아리 평타', f: 'echo', d: '평타가 15% 확률로 한 번 더 들어가요' },
        C2: { n: '질풍', f: 'gale', d: '적을 쓰러뜨리면 2초 동안 이동 속도 +20%' },
        K: { n: '칼날 춤', f: 'bladeDance', o: [['aspd', 20]], d: '받는 피해 +12%' } },
    ] },
  { k: 'lu', n: '행운', c: '#9be27a', ang: PI / 2, stem: [['gold', 1], ['move', .1]],
    gate: { n: '행운의 동전', f: 'coin', o: [['gold', 10]], d: '적을 쓰러뜨리면 2% 확률로 금화 더미가 떨어져요' },
    br: [
      { k: 'hn', n: '사냥 가지', side: -1, sm: [[['prange', 3]], [['aspd', .5]]],
        N1: { n: '갈라지는 탄', f: 'split', o: [['proj', 1]], d: '활·지팡이의 평타와 스킬 투사체가 옆으로 하나 더' },
        C1: { n: '꿰뚫기', f: 'pierceUp', o: [['pierce', 1]], d: '화살이 꿰뚫을 때마다 피해 +10%' },
        N2: { n: '칼날 파동', f: 'bladeWave', d: '근접 무기 평타 세 번째마다 칼날 파동이 날아가요 (공격력 70%)' },
        C2: { n: '튕기는 탄', f: 'ricochet', d: '화살·마력탄이 맞으면 가까운 다른 적에게 한 번 튕겨요 (피해 50%)' },
        K: { n: '주사위', f: 'dice', o: [['noCrit', 1]], d: '맞힐 때마다 20% 확률로 피해 ×2.5' } },
      { k: 'sp', n: '주문 가지', side: 1, sm: [[['sarea', 2]], [['sdur', 3]], [['mregen', .1]]],
        N1: { n: '넓은 손', f: 'wideHand', o: [['sarea', 12]] },
        C1: { n: '오래 타는 불꽃', f: 'longBurn', o: [['sdur', 20]], d: '스킬 장판이 사라질 때 한 번 터져요 (공격력 80%)' },
        N2: { n: '속사', f: 'quick', o: [['cdr', 10]], d: '스킬 마나 −10%' },
        C2: { n: '숙련의 손', f: 'masteryHand', o: [['skrank', 1]] },
        K: { n: '넘치는 샘', f: 'well', o: [['hpPct', -10]], d: '마나가 90% 넘게 차 있으면 스킬 피해 +30%' } },
    ] },
  { k: 'gr', n: '강인', c: '#8fc8ff', ang: PI, stem: [['hp', 4], ['armor', .5]],
    gate: { n: '버티는 몸', f: 'hold', d: '체력이 30% 아래로 떨어지면 4초 동안 받는 피해 −30% (30초마다 한 번)' },
    br: [
      { k: 'sh', n: '방패 가지', side: -1, sm: [[['armor', 1]], [['res_all', 1]]],
        N1: { n: '되받아치기', f: 'riposte', o: [['blockAny', 3]], d: '막으면 앞쪽으로 충격파가 퍼져요 (공격력 80%, 밀쳐냄)' },
        C1: { n: '가시 갑옷', f: 'thorns', d: '가까이서 때린 적이 받은 피해의 30%와 내 평타 30%만큼 맞아요' },
        N2: { n: '어깨 밀치기', f: 'shoulder', d: '구르다 부딪힌 적을 밀쳐내고 0.5초 기절시켜요' },
        C2: { n: '단단한 등', f: 'hardBack', o: [['res_all', 8]], d: '등 뒤에서 받는 피해 −20%' },
        K: { n: '움직이는 요새', f: 'fortress', o: [['blockAny', 12], ['armor', 20], ['move', -10]] } },
      { k: 'lf', n: '생명 가지', side: 1, sm: [[['hp', 6]], [['regen', .3]]],
        N1: { n: '흡혈', f: 'leechAll', d: '스킬 피해의 3%만큼 체력을 되찾아요' },
        C1: { n: '두 번째 숨', f: 'secondWind', d: '물약을 마시면 3초 동안 최대 체력 15%의 보호막' },
        N2: { n: '넘치는 생명', f: 'overflow', d: '체력이 가득한 동안 1초마다 최대 체력 2%씩 보호막이 차올라요 (최대 20%)' },
        C2: { n: '피의 잔', f: 'bloodCup', o: [['onkill', 4]], d: '적을 잡으면 물약이 두 배로 빨리 차요' },
        K: { n: '피로 쓰는 주문', f: 'bloodMagic', o: [['hpPct', 25]], d: '스킬이 마나 대신 같은 비율의 체력을 써요' } },
    ] },
];
const BRIDGES = [
  { a: 'mi', b: 'cr', id: 'mc', N: { n: '사냥의 흥분', f: 'thrill', d: '정예·보스에게 치명타가 터지면 3초 동안 공격력 +3%, 다섯 번까지 쌓여요' }, w: ['stab', 'thrust'] },
  { a: 'cr', b: 'lu', id: 'cl', N: { n: '그림자 걸음', f: 'shadowStep', d: '구른 뒤 3초 안에 처음 쓰는 스킬은 마나가 들지 않아요' }, w: ['shoot', 'fist'] },
  { a: 'lu', b: 'gr', id: 'lg', N: { n: '수호 부적', f: 'ward', o: [['res_all', 8]], d: '내게 붙은 불길·냉기가 30% 빨리 풀려요' }, w: ['staff', 'smash'] },
  { a: 'gr', b: 'mi', id: 'gm', N: { n: '피의 갑주', f: 'bloodArmor', o: [['leech', 1]], d: '체력이 가득하면 공격력 +8%' }, w: ['slash', 'cleave', 'shield'] },
];
const WEAPON = {
  stab:   { n: '그림자 손', f: 'wStab', d: '등 뒤에서 때리면 치명타 확률 +25%p' },
  thrust: { n: '긴 자루', f: 'wThrust', o: [['sarea', 10]], d: '2칸 넘게 떨어진 적에게 피해 +20%' },
  shoot:  { n: '연사', f: 'wShoot', o: [['proj', 1], ['pierce', 1]] },
  fist:   { n: '연타 주먹', f: 'wFist', d: '평타 네 번째 적중마다 둘레에 충격파 (공격력 60%)' },
  staff:  { n: '비전 집중', f: 'wStaff', o: [['proj', 1], ['mp', 20]] },
  smash:  { n: '쪼개기', f: 'wSmash', o: [['grog', 20]], d: '기절·그로기인 적을 치면 땅이 갈라져 둘레 적도 맞아요 (공격력 50%)' },
  slash:  { n: '기사의 검술', f: 'wSlash', o: [['blockAny', 5]], d: '막은 뒤 다음 공격 피해 +50%' },
  cleave: { n: '대검의 무게', f: 'wCleave', d: '모아 치기 범위 +30%|모아 치기에 맞은 적이 0.6초 넘어져요' },
  shield: { n: '방패 벽', f: 'wShield', o: [['block', 5]], d: '막을 때마다 2초 동안 최대 체력 5%의 보호막' },
};
const W_NAME = { stab: '짧은검', thrust: '창', shoot: '활', fist: '격투', staff: '지팡이', smash: '둔기·도끼', slash: '한손검', cleave: '양손검', shield: '방패' };
const W_COL = '#d2b4ff', BR_COL = '#e6d2aa', O_COL = '#ffe6a0';
const ARM = Object.fromEntries(ARMS.map(a => [a.k, a]));

const NODES = [], BY = {}, ADJ = {}, EDGES = [];
function build() {
  const add = n => { NODES.push(n); BY[n.id] = n; ADJ[n.id] = []; return n; };
  const link = (a, b) => { EDGES.push([a, b]); ADJ[a.id].push(b.id); ADJ[b.id].push(a.id); };
  const O = add({ id: 'o', t: 'o', x: 0, y: 0, n: '시작 별', c: O_COL, area: '전설 성좌', d: '처음부터 켜져 있어요. 여기서 이어진 별부터 밝힐 수 있어요' });
  const gates = {};
  for (const A of ARMS) {
    const cx = Math.cos(A.ang), cy = Math.sin(A.ang);
    let prev = O;
    for (let i = 1; i <= 6; i++) { const n = add({ id: `${A.k}.s${i}`, t: 's', a: A.k, c: A.c, x: cx * STEP * i, y: cy * STEP * i, o: A.stem, area: `${A.n} 줄기` }); link(prev, n); prev = n; }
    const g = add({ id: `${A.k}.g`, t: 'n', gate: 1, a: A.k, c: A.c, x: cx * GATE_R, y: cy * GATE_R, ...A.gate, area: `${A.n} 관문` }); link(prev, g); gates[A.k] = g;
    for (const B of A.br) {
      const ang = A.ang + B.side * BR_ANG, dx = Math.cos(ang), dy = Math.sin(ang), ux = B.side * -dy, uy = B.side * dx;
      let p = g, si = 0;
      for (let i = 1; i <= 10; i++) {
        const x = g.x + dx * STEP * i, y = g.y + dy * STEP * i, id = `${A.k}.${B.k}.${i}`;
        const n = i === 3 || i === 6 ? add({ id, t: 'n', a: A.k, c: A.c, x, y, ...(i === 3 ? B.N1 : B.N2), area: B.n })
          : i === 10 ? add({ id, t: 'k', a: A.k, c: A.c, x, y, ...B.K, area: B.n })
          : add({ id, t: 's', a: A.k, c: A.c, x, y, o: B.sm[si++ % B.sm.length], area: B.n });
        link(p, n); p = n;
        if (i === 3 || i === 6) {   // 송이: 큰 노드 둘레 고리 (들어가 맞은편 큰 노드까지 3점, 다 돌면 5점)
          const j = i === 3 ? 1 : 2, CN = j === 1 ? B.C1 : B.C2, ccx = x + ux * RING, ccy = y + uy * RING, b0 = Math.atan2(y - ccy, x - ccx);
          let q = n, sj = j;
          for (let m = 1; m <= 5; m++) {
            const a = b0 + m * PI / 3 * B.side, rx = ccx + Math.cos(a) * RING, ry = ccy + Math.sin(a) * RING, rid = `${A.k}.${B.k}.c${j}.${m}`;
            const r = m === 3 ? add({ id: rid, t: 'n', a: A.k, c: A.c, x: rx, y: ry, ...CN, area: `${B.n} 송이` })
              : add({ id: rid, t: 's', a: A.k, c: A.c, x: rx, y: ry, o: B.sm[sj++ % B.sm.length], area: `${B.n} 송이` });
            link(q, r); q = r;
          }
          link(q, n);
        }
      }
    }
  }
  for (const Br of BRIDGES) {
    const A = ARM[Br.a], Bm = ARM[Br.b], a0 = A.ang;
    let p = gates[Br.a], mid = null;
    for (let k = 1; k <= 7; k++) {
      const a = a0 + k * (PI / 2) / 8, x = Math.cos(a) * GATE_R, y = Math.sin(a) * GATE_R, id = `b.${Br.id}.${k}`;
      const n = k === 4 ? add({ id, t: 'n', a: 'br', c: BR_COL, x, y, ...Br.N, area: `${A.n}–${Bm.n} 다리` })
        : add({ id, t: 's', a: 'br', c: k % 2 ? A.c : Bm.c, x, y, o: (k < 4 ? k % 2 : !(k % 2)) ? A.stem : Bm.stem, area: `${A.n}–${Bm.n} 다리` });
      link(p, n); p = n; if (k === 4) mid = n;
    }
    link(p, gates[Br.b]);
    const am = a0 + PI / 4, offs = Br.w.length === 2 ? [-.12, .12] : [-.2, 0, .2];
    Br.w.forEach((wk, j) => {
      let q = mid; const off = offs[j];
      for (let i = 1; i <= 6; i++) {
        const a = am + off * Math.min(1, i / 2), r = GATE_R + W_STEP * i, x = Math.cos(a) * r, y = Math.sin(a) * r, id = `w.${wk}.${i}`;
        const n = i === 6 ? add({ id, t: 'n', a: 'w', w: wk, c: W_COL, x, y, ...WEAPON[wk], area: `무기 별자리 · ${W_NAME[wk]}` })
          : add({ id, t: 's', a: 'w', w: wk, c: W_COL, x, y, o: wk === 'shield' ? [['armor', 1.5]] : [['atk', 1.5]], area: `무기 별자리 · ${W_NAME[wk]}` });
        link(q, n); q = n;
      }
    });
  }
}
build();

/* ---------- 글 ---------- */
const EXTRA = { hpPct: ['최대 체력', '%'], blockAny: ['막기 확률', '%p (방패 없이도)'], cdr: ['스킬 재사용 대기', '%'] };
function fmtO(id, v) {
  if (id === 'critHalf') return '치명타 확률은 절반';
  if (id === 'noCrit') return '치명타가 터지지 않아요';
  const o = (typeof OPTIONS !== 'undefined' && OPTIONS[id]) || null, ex = EXTRA[id];
  const name = ex ? ex[0] : o ? o.name : id, unit = ex ? ex[1] : o ? o.unit : '';
  const neg = id === 'cdr' ? true : v < 0, a = Math.abs(v);
  return `${name} ${neg ? '−' : '+'}${+a.toFixed(2)}${unit}`;
}
const linesOf = n => [...(n.o || []).map(([k, v]) => fmtO(k, v)), ...(n.d ? n.d.split('|') : [])];
const kindOf = n => n.t === 'o' ? '시작' : n.t === 'k' ? '키스톤' : n.gate ? '관문' : n.t === 'n' ? '큰 노드' : '작은 노드';
const nameOf = n => n.n || linesOf(n)[0];

/* ---------- 상태 ---------- */
const PS = () => (typeof C !== 'undefined' && C && C.para) || null;
function applied() { const P = PS(); if (!P) return []; if (!Array.isArray(P.nodes)) P.nodes = []; return P.nodes; }
// 찍는 중인 별은 캐릭터마다 따로(협동은 그림 그리는 동안 C를 친구 거울로 바꿔 끼움: 그때 지워지지 않게)
const PEND = new WeakMap();
let preview = false, sel = null, hover = null;
const pendL = () => { let a = PEND.get(C); if (!a) PEND.set(C, a = []); return a; };
const setPend = a => { PEND.set(C, a); };
const lvOf = () => { const P = PS(); return P ? Math.min(P.lv || 0, MAXLV()) : 0; };
function free() { if (typeof C === 'undefined' || !C || C.level < 60) return 0; return Math.max(0, lvOf() - applied().length); }
const left = () => free() - pendL().length;
// 싸움 효과: 찍은 노드의 효과 id → 노드 (무기 별자리는 그 무기를 들었을 때만)
const cache = { c: null, arr: null, len: -1, fx: new Map() };
function ready() {
  const P = PS(), arr = P && P.nodes;
  if (cache.c === C && cache.arr === arr && cache.len === (arr ? arr.length : -1)) return;
  cache.c = C; cache.arr = arr; cache.len = arr ? arr.length : -1; cache.fx = new Map();
  if (arr && C.level >= 60) for (const id of arr) { const n = BY[id]; if (n && n.f) cache.fx.set(n.f, n); }
}
const wOn = n => !n.w || (n.w === 'shield' ? hasShield() : weaponKind() === n.w);
function has(f) { ready(); const n = cache.fx.get(f); return !!n && wOn(n); }
function allocSet() { const s = new Set(applied()); for (const id of pendL()) s.add(id); s.add('o'); return s; }
// 이미 켜진 별(찍음·찍는 중·시작)에서 그 별까지 가장 짧은 길 (새로 켤 별만, 가까운 쪽부터)
function pathTo(id) {
  const S = allocSet(); if (S.has(id)) return [];
  const prev = new Map(), q = [...S]; for (const s of S) prev.set(s, null);
  while (q.length) { const u = q.shift(); for (const v of ADJ[u]) { if (prev.has(v)) continue; prev.set(v, u); if (v === id) { const out = []; let w = v; while (w && !S.has(w)) { out.unshift(w); w = prev.get(w); } return out; } q.push(v); } }
  return null;
}
// 찍는 중인 별 하나를 빼고, 그 때문에 끊긴 찍는 중인 별도 같이 뺌
function unpend(id) {
  const P = pendL(), rest = new Set(P.filter(x => x !== id)), keep = new Set(), base = new Set(applied()); base.add('o');
  const q = [...base]; for (const s of base) keep.add(s);
  while (q.length) { const u = q.shift(); for (const v of ADJ[u]) if (!keep.has(v) && rest.has(v)) { keep.add(v); q.push(v); } }
  setPend(P.filter(x => x !== id && keep.has(x)));
}

/* ---------- 능력치 (computeStats가 옵션처럼 더함) ---------- */
function pseudo() {
  if (typeof C === 'undefined' || !C || C.level < 60) return [];
  const ids = preview ? [...applied(), ...pendL()] : applied(), opts = [];
  for (const id of ids) { const n = BY[id]; if (!n || !n.o || !wOn(n)) continue; for (const [k, v] of n.o) opts.push({ id: k, v }); }
  return opts.length ? [{ base: null, opts }] : [];
}

/* ---------- 싸움 효과 ---------- */
const BUFF = {
  lgWarT: ['전사의 피', '공격력 +10%', 'mi'], lgScentT: ['피 냄새', '공격 속도 +10%', 'cr'], lgWindT: ['바람 걸음', '공격 속도 +20%', 'cr'], lgGaleT: ['질풍', '이동 속도 +20%', 'cr'],
  lgHoldT: ['버티는 몸', '받는 피해 −30%', 'gr'], lgThrillT: ['사냥의 흥분', () => `공격력 +${3 * (LG.thrillN || 0)}%`, 'br'], lgFreeT: ['그림자 걸음', '다음 스킬은 마나가 들지 않아요', 'br'],
};
const LG = { busy: 0, q: [], thrillN: 0, cyc: -1, fN: 0, fE: null, focus: false, holdAt: 0, ovT: 0, shove: null, swing: null, swN: 0, fistN: 0 };
function buffInit() {
  if (typeof BUFF_INFO === 'undefined' || LG.binit) return; LG.binit = 1;
  for (const k in BUFF) { const [n, d] = BUFF[k]; BUFF_INFO[k] = { n, d: typeof d === 'function' ? d : () => d }; }
}
function setBuff(k, t) { buffInit(); LG.q.push([k, t]); }   // 스킬 도중에 걸려도 그 스킬 것으로 묶이지 않게 다음 틱에
const P0 = () => G.player;
const isBoss = e => e.type === 'boss', bigFoe = e => e.type === 'elite' || e.type === 'boss';
function hitNum(o, d, col, crit) { o.hp -= d; o.flash = .08; wake(o); addFloater(o.x, o.y, 1.4, d, col || [255, 255, 255], !!crit, o, 's'); if (o.hp <= 0) killEnemy(o); }
function guard(fn) { LG.busy++; try { fn(); } finally { LG.busy--; } }
// 치명타 굴림: chance는 game.js가 센 값(일격필살 절반은 critFor에서 이미)
function crit(e, chance, behind, forced) {
  if (has('dice')) return false;
  let c = chance;
  if (has('weakSpot') && (e.stun > 0 || e.slowT > 0 || e.slow > 0 || e.state === 'groggy')) c += 10;
  if (behind && has('wStab')) c += 25;
  if (LG.focus && has('focus') && !LG.busy) { LG.focus = false; glint(e.x, e.y, 1.3, '#ffd24a', true); return true; }
  return Math.random() * 100 < c || forced;
}
function dmgK(e, rsk) {
  const p = P0(); let k = 1;
  if (p.lgWarT > 0 && has('warBlood')) k *= 1.1;
  const f = e.maxHp ? e.hp / e.maxHp : 1;
  if (f <= .35 && has('neck')) k *= 1.3;
  if (e.bleedT > 0 && has('deepWound')) k *= 1.1;
  if (has('executioner')) k *= f <= .3 ? 1.4 : f > .7 ? .85 : 1;
  if (LG.thrillN && p.lgThrillT > 0) k *= 1 + .03 * LG.thrillN;
  if (has('bloodArmor') && p.hp >= ST.maxHp - .5) k *= 1.08;
  if (rsk && has('well') && (p.mp ?? ST.maxMp) >= ST.maxMp * .9) k *= 1.3;
  if (has('wThrust') && Math.hypot(e.x - p.x, e.y - p.y) > 2 + (e.r || .5)) k *= 1.2;
  if (has('dice') && Math.random() < .2) { k *= 2.5; glint(e.x, e.y, 1.5, '#9be27a', true); }
  return k;
}
function onHit(e, dmg, isCrit, b, rsk) {
  if (LG.busy) return;
  const p = P0(), hand = C.equip.main, kind = (b && b.kind) || 'fist';
  // 집중: 같은 적을 세 번 → 다음 한 방은 치명타
  if (has('focus')) { if (isCrit) LG.fN = 0; else { if (LG.fE === e) LG.fN++; else { LG.fE = e; LG.fN = 1; } if (LG.fN >= 3) { LG.fN = 0; LG.focus = true; } } }
  if (isCrit) {
    if (has('chainCrit') && Math.random() < .25 && alive(e)) later(.09, () => { if (alive(e)) { hitNum(e, Math.max(1, Math.round(dmg * .5)), SIGNAL, true); burst(e.x, e.y, 1, 6, [255, 230, 150]); sound('swish', .5); } });
    if (has('bloodScent')) setBuff('lgScentT', 2);
    if (has('bloodEye')) bleed(e, 3, dmg * .15 / 3);
    if (has('thrill') && bigFoe(e)) { LG.thrillN = Math.min(5, (p.lgThrillT > 0 ? LG.thrillN : 0) + 1); setBuff('lgThrillT', 3); }
  }
  if (rsk) {
    if (has('emberBlade')) { e.burn = Math.max(e.burn || 0, 3); e.burnTick = e.burnTick || 0; e.burnDps = Math.max(e.burnDps || 0, dmg * .225 / 3); }
    if (has('frostHand')) { e.slowT = Math.max(e.slowT || 0, 2.5); e.slowK = Math.max(e.slowK || 0, .22); }
    if (has('leechAll') && p.hp < ST.maxHp) p.hp = Math.min(ST.maxHp, p.hp + Math.min(ST.maxHp * .03, dmg * .03));
    if (has('cycle') && LG.cyc >= 0) { const rn = ['fire', 'frost', 'storm'][LG.cyc % 3]; if (runeOf(rsk) !== rn) guard(() => runeHit(e, dmg, rn, rsk)); }
  }
  if (G.basicHit) {
    if (has('chainBolt') && Math.random() < .25) {
      let best = null, bd = 3.5; for (const o of G.enemies) if (o !== e && alive(o)) { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < bd) { bd = d; best = o; } }
      if (best) { G.zaps.push({ a: [e.x, e.y], b: [best.x, best.y], t: .16 }); const d = Math.max(1, Math.round(dmg * .35)); best.lastHit = { dmg: d, t: G.time, el: 'light' }; hitNum(best, d, LIGHT_C); sound('sk_zap', .35); }
    }
    if (has('echo') && Math.random() < .15) later(.13, () => { if (!alive(e)) return; guard(() => dealDamage(e, hand, 1)); glint(e.x, e.y, 1.1, '#c8e0ff', false); });
    if (has('bladeWave') && kind !== 'shoot' && kind !== 'staff' && p.act && p.act !== LG.swing) {
      LG.swing = p.act; if (++LG.swN % 3 === 0) { const yaw = Math.atan2(e.y - p.y, e.x - p.x); later(.02, () => guard(() => bladeWave({ yaw, R: 1.3, mult: .7, range: 7, speed: 18, push: 2, col: [255, 236, 190] }))); }
    }
    if (has('wFist') && kind === 'fist' && ++LG.fistN % 4 === 0) {
      const x = e.x, y = e.y; shock(x, y, { r: 1.6, col: [255, 220, 160], dust: 4 }); sound('heavy', .55);
      guard(() => { for (const o of foesNear(x, y, 1.6)) if (o !== e) dealDamage(o, hand, .6); });
    }
  }
  if (has('wSmash') && kind === 'smash' && (e.stun > 0 || e.state === 'groggy') && G.time - (e._lgCr || -9) > .8) {
    e._lgCr = G.time; const x = e.x, y = e.y; cracks(x, y, 1.8, 4); dustRing(x, y, 6, .8); sound('rubble', .45);
    guard(() => { for (const o of foesNear(x, y, 1.8)) if (o !== e) dealDamage(o, hand, .5); });
  }
}
function hurtK(raw, fx, fy) {
  const p = P0(); let k = 1;
  if (p.lgHoldT > 0) k *= .7;
  if (fx != null && has('hardBack') && Math.abs(angDiff(Math.atan2(fy - p.y, fx - p.x), p.yaw)) > 1.9) k *= .8;
  if (has('bladeDance')) k *= 1.12;
  return raw * k;
}
function afterHurt(dmg, A) {
  const p = P0();
  if (has('hold') && p.hp > 0 && p.hp < ST.maxHp * .3 && G.time >= LG.holdAt) {
    LG.holdAt = G.time + 30; setBuff('lgHoldT', 4); pfx('divine-shield', p.x, p.y, { r: .9, life: .7, follow: p }); setStatus('버티는 몸! 4초 동안 받는 피해 −30%', 1.6); sound('block', .7);
  }
  if (has('thorns') && A && alive(A) && Math.hypot(A.x - p.x, A.y - p.y) < 3.2) {
    const d = Math.max(1, Math.round(dmg * .3 + avgHit() * .3)); G.zaps.push({ a: [p.x, p.y], b: [A.x, A.y], t: .12, col: [214, 208, 196] }); hitNum(A, d, [200, 200, 190]);
  }
}
function onBlock(A) {
  const p = P0(), hand = C.equip.main;
  if (has('riposte')) {
    const a0 = A && alive(A) ? Math.atan2(A.y - p.y, A.x - p.x) : p.yaw;
    pfx('mana-burst', p.x + Math.cos(a0) * 1.1, p.y + Math.sin(a0) * 1.1, { r: .9, life: .4 }); shock(p.x + Math.cos(a0) * .9, p.y + Math.sin(a0) * .9, { r: 1.6, col: [230, 236, 255] }); sound('heavy', .6);
    guard(() => { for (const e of foesNear(p.x, p.y, 2.8)) if (Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), a0)) < 1.05) { dealDamage(e, hand, .8); shove(e, 5); } });
  }
  if (has('wSlash')) { p.emp = { n: 1, k: .5, g: 1 }; glint(p.x, p.y, 1.2, '#ffd27a', false); }
  if (has('wShield')) { p.barrier = Math.max(p.barrierT > 0 ? p.barrier || 0 : 0, ST.maxHp * .05); p.barrierT = Math.max(p.barrierT || 0, 2); }
}
function onKill(e) {
  const p = P0();
  if (has('warBlood')) setBuff('lgWarT', 3);
  if (has('gale')) setBuff('lgGaleT', 2);
  if (isBoss(e)) return;
  if (has('bloodCup') && e.type !== 'elite') C.potions = Math.min(3, C.potions + .12);
  if (has('coin') && !e.noLoot && Math.random() < .02) { dropAt(e.x, e.y, { gold: Math.max(5, Math.round(3 * Math.pow(1.07, (e.lvl || 1) - 1) * 8 * (1 + ST.gold / 100))) }); sound('coin', .6); }
  if (has('embers') && e.burn > 0) for (const o of foesNear(e.x, e.y, 2)) { if (o === e) continue; o.burn = Math.max(o.burn || 0, 3); o.burnTick = o.burnTick || 0; o.burnDps = Math.max(o.burnDps || 0, e.burnDps || 0); burst(o.x, o.y, .8, 5, [255, 150, 60]); }
  if (has('corpse')) {
    const x = e.x, y = e.y, d0 = Math.max(1, Math.round((e.maxHp || 1) * .15));
    later(.07, () => {
      pfx('small-explosion', x, y, { r: 1, life: .4 }); burst(x, y, .6, 10, [255, 170, 90]); G.shake = Math.max(G.shake, .12); sound('st_cboom', .35);
      for (const o of foesNear(x, y, 2)) { if (o === e) continue; const d = isBoss(o) ? Math.min(d0, Math.round(o.maxHp * .01)) : d0; o.lastHit = { dmg: d, t: G.time, el: 'fire' }; hitNum(o, Math.max(1, d), [255, 170, 90]); }
    });
  }
}
function onRoll() {
  const p = P0(), x0 = p.x, y0 = p.y;
  LG.shove = new Set();
  if (has('windStep')) { if (p.rollCd > 0) p.rollCd *= .75; setBuff('lgWindT', (typeof ROLL_T !== 'undefined' ? ROLL_T : .35) + 1); }
  if (has('shadowStep')) setBuff('lgFreeT', 3);
  if (has('afterimage')) {
    pfx('blink-out', x0, y0, { r: .7, life: .5 });
    later(1, () => { if (G.over) return; pfx('dark-explosion', x0, y0, { r: 1.1, life: .5 }); shock(x0, y0, { r: 1.6, col: [190, 170, 255] }); sound('sk_whoosh', .5);
      guard(() => { for (const e of foesNear(x0, y0, 1.6)) dealDamage(e, C.equip.main, .6); }); });
  }
}
function onPotion() { const p = P0(); if (has('secondWind')) { p.barrier = Math.max(p.barrierT > 0 ? p.barrier || 0 : 0, ST.maxHp * .15); p.barrierT = Math.max(p.barrierT || 0, 3); pfx('divine-shield', p.x, p.y, { r: .9, life: .6, follow: p }); } }
function onCast(id, cost) {
  const p = P0();
  if (has('cycle')) { LG.cyc = (LG.cyc + 1) % 3; const c = [[255, 140, 60], [150, 220, 255], [255, 236, 110]][LG.cyc]; glint(p.x, p.y, 1.4, c, false); }
  if (p.lgFreeT > 0 && has('shadowStep')) { p.lgFreeT = 0; if (!cost) glint(p.x, p.y, 1.2, '#c0a8ff', false); }
}
const manaK = () => (has('quick') ? .9 : 1) * (P0() && P0().lgFreeT > 0 && has('shadowStep') ? 0 : 1);
const hpCost = cost => has('bloodMagic') && cost > 0 ? Math.max(1, Math.round(cost / Math.max(1, ST.maxMp) * ST.maxHp)) : 0;
const aspdK = () => { const p = P0(); return 1 + (p.lgScentT > 0 ? .1 : 0) + (p.lgWindT > 0 ? .2 : 0); };
const moveAdd = () => (P0().lgGaleT > 0 ? .2 : 0);
function pierced(ar) { if (has('pierceUp')) ar.mult = (ar.mult || 1) * 1.1; }
function arrowEnd(ar, e) {
  if (ar.rico || !has('ricochet')) return;
  let best = null, bd = 6; for (const o of G.enemies) if (o !== e && alive(o) && !(ar.hit && ar.hit.has(o))) { const d = Math.hypot(o.x - ar.x, o.y - ar.y); if (d < bd) { bd = d; best = o; } }
  if (!best) return;
  const d = Math.hypot(best.x - ar.x, best.y - ar.y) || 1, dx = (best.x - ar.x) / d, dy = (best.y - ar.y) / d;
  G.arrows.push({ ...ar, x: ar.x + dx * .3, y: ar.y + dy * .3, sx: ar.x, sy: ar.y, dx, dy, t: 0, rico: 1, dead: false, mult: (ar.mult || 1) * .5, hit: new Set([e]), home: null, onHit: null, wing: null, burst: null, arcH: 0, pn: 0, pierce: false, range: 7, noFall: true });
  burst(ar.x, ar.y, 1, 4, [220, 240, 255]);
}
const chargeR = () => (has('wCleave') ? 1.3 : 1);
function chargeHit(e) { if (has('wCleave') && alive(e) && !isBoss(e)) { stunFoe(e, .6); e.squash = .3; } }
function tick(dt) {
  if (typeof COOP_GH !== 'undefined' && COOP_GH) return;
  const p = P0(); if (!p) return;
  for (const [k, t] of LG.q) { p[k] = Math.max(p[k] || 0, t); BUFF_SRC[k] = { src: 'lg_' + k, T: t }; buffPrev[k] = p[k]; if (!BUFF_ICON['lg_' + k]) BUFF_ICON['lg_' + k] = iconURL({ t: 'n', c: BUFF[k][2] === 'br' ? BR_COL : ARM[BUFF[k][2]].c }); }
  LG.q.length = 0;
  for (const k in BUFF) if (p[k] > 0) p[k] -= dt;
  if (!(p.lgThrillT > 0)) LG.thrillN = 0;
  if (p.roll > 0 && has('shoulder') && LG.shove) for (const e of G.enemies) {
    if (!alive(e) || LG.shove.has(e) || Math.hypot(e.x - p.x, e.y - p.y) > (e.r || .5) + .7) continue;
    LG.shove.add(e); shove(e, 6); stunFoe(e, .5); burst(e.x, e.y, 1, 6, [230, 220, 200]); sound('block', .45);
  }
  if (has('overflow') && !G.over && p.hp >= ST.maxHp - .5) {
    if ((LG.ovT += dt) >= 1) { LG.ovT = 0; const cap = ST.maxHp * .2, cur = p.barrierT > 0 ? p.barrier || 0 : 0; if (cur < cap) p.barrier = Math.min(cap, cur + ST.maxHp * .02); p.barrierT = Math.max(p.barrierT || 0, 4); }
  } else LG.ovT = 0;
  if (has('boneBreak')) for (const e of G.enemies) { if (e.state === 'groggy') { if (!e._lgGr) { e._lgGr = 1; e.t = (e.t || 0) + 2; } } else e._lgGr = 0; }
  if (has('longBurn')) for (const f of G.fields) {
    if (f._lgB || !(f.t > 0) || f.t > dt * 1.5 + .02 || !(f.T > .6)) continue;
    f._lgB = 1; const r = f.r || 1.5; pfx('small-explosion', f.x, f.y, { r: Math.min(2.4, r * .6), life: .45 }); sound('st_cboom', .35);
    guard(() => { for (const e of foesNear(f.x, f.y, r)) dealDamage(e, C.equip.main, .8); });
  }
  if (has('ward')) { if (p.scorch > 0) p.scorch -= dt * .43; if (p.chill > 0) p.chill -= dt * .43; }
}

/* ---------- 그림 (노드 보석) ---------- */
const SZ = { s: 9, n: 15, k: 21, o: 17 };
const rgbOf = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixC = (c, t, k) => c.map((v, i) => Math.round(v + ((Array.isArray(t) ? t[i] : t) - v) * k));
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const FRAME = { on: [[120, 86, 36], [232, 192, 112], [255, 238, 190]], pend: [[150, 130, 80], [255, 240, 184], [255, 255, 240]], av: [[60, 46, 30], [168, 132, 76], [210, 180, 120]], off: [[36, 31, 28], [92, 80, 68], [124, 108, 92]], onx: [[80, 70, 56], [150, 136, 112], [190, 176, 150]] };
const SPR = new Map();
// 상태: on 찍음 · pend 찍는 중 · av 이어진(찍을 수 있는) 별 · off 먼 별 · onx 찍었지만 지금 무기로는 꺼짐
function sprite(t, hex, st, ap) {
  const key = t + hex + st + ap; if (SPR.has(key)) return SPR.get(key);
  const N = SZ[t], c0 = rgbOf(hex), F = FRAME[st], cv = document.createElement('canvas'); cv.width = cv.height = N * ap;
  const g = cv.getContext('2d'), m = (N - 1) / 2;
  const gem = st === 'on' || st === 'pend' ? c0 : st === 'onx' ? mixC(c0, 110, .7) : st === 'av' ? mixC(c0, 0, .5) : mixC(c0, 20, .74);
  const px = (x, y, c) => { g.fillStyle = css(c); g.fillRect(x * ap, y * ap, ap, ap); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - m, dy = y - m, r = Math.hypot(dx, dy), md = Math.abs(dx) + Math.abs(dy), lit = (-dx - dy) / (N * .8);   // 왼쪽 위가 밝게
    let c = null;
    if (t === 's') {
      if (r > m + .45) continue;
      c = r > m - .55 ? F[1] : mixC(gem, lit > 0 ? 255 : 0, Math.abs(lit) * (lit > 0 ? .55 : .5));
      if (r > m - .55 && lit < -.2) c = F[0];
    } else if (t === 'n') {
      if (r > m + .45) continue;
      if (r > m - .6) c = lit < -.15 ? F[0] : lit > .25 ? F[2] : F[1];
      else if (r > m - 1.7) c = [10, 8, 8];
      else c = mixC(gem, lit > 0 ? 255 : 0, Math.abs(lit) * (lit > 0 ? .6 : .55));
      if (r <= m + .45 && r > m - .6 && (Math.abs(dx) < .6 || Math.abs(dy) < .6)) c = F[2];   // 테의 네 눈금
    } else if (t === 'k') {
      if (md > m + .4) continue;
      if (md > m - 1.2) c = lit < -.1 ? F[0] : lit > .2 ? F[2] : F[1];
      else if (md > m - 2.6) c = [10, 8, 8];
      else if (md > m - 3.6) c = mixC(F[1], 0, .35);
      else c = mixC(gem, lit > 0 ? 255 : 0, Math.abs(lit) * (lit > 0 ? .65 : .55));
    } else {   // 시작 별: 여덟 갈래 빛
      const a = Math.atan2(dy, dx), ray = Math.abs(Math.cos(a * 4)), R = 3.2 + 4.8 * Math.pow(ray, 6);
      if (r > R + .3) continue;
      c = r < 2.4 ? [255, 255, 236] : r < 3.6 ? [255, 220, 130] : mixC([255, 196, 90], [120, 70, 20], clamp((r - 3.6) / 4.5, 0, 1));
      if (st !== 'on') c = mixC(c, 0, .3);
    }
    px(x, y, c);
  }
  if ((st === 'on' || st === 'pend') && t !== 'o') { const hx = Math.round(m - (t === 's' ? 1.4 : t === 'n' ? 2.6 : 3.2)), hy = hx; px(hx, hy, [255, 255, 250]); if (t !== 's') px(hx + 1, hy, mixC(gem, 255, .7)); }
  SPR.set(key, cv); return cv;
}
const ICONS = {};
function iconURL(n, st = 'on') { const k = n.t + n.c + st; if (!ICONS[k]) ICONS[k] = sprite(n.t, n.c, st, 2).toDataURL(); return ICONS[k]; }

/* ---------- 판 화면 (능력치 책 「전설」 탭) ---------- */
const VIEW = { c: null, x: 0, y: 0, z: .5 };
const TOUCH = () => typeof TOUCHY === 'function' && TOUCHY();
let M = null;   // 열린 창의 판: { el, cv, g, side, W, H, dpr, cx, cy(투영 중심, CSS px), raf }
function stateOf(id, S) {
  if (id === 'o') return 'on';
  const A = cache.set; if (A && A.has(id)) return BY[id].w && !wOn(BY[id]) ? 'onx' : 'on';
  if (pendL().includes(id)) return 'pend';
  return ADJ[id].some(v => S.has(v)) ? 'av' : 'off';
}
function draw(now = performance.now()) {
  if (!M || !M.cv.isConnected || !M.cv.width || !(M.cx > 0)) return;
  const { cv, g, dpr } = M, W = cv.width, H = cv.height, V = viewFor(), z = V.z * dpr;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#060509'; g.fillRect(0, 0, W, H);
  const CX = M.cx * dpr, CY = M.cy * dpr, ox = CX - V.x * z, oy = CY - V.y * z, ap = Math.max(1, Math.round(V.z * 2 * dpr));
  const X = x => Math.round((ox + x * z) / ap) * ap, Y = y => Math.round((oy + y * z) / ap) * ap;
  // 별빛 하늘 (조금 느리게 따라옴)
  for (const s of STARS) {
    const sx = ((CX - V.x * z * .55 + s.x * z * .55) % W + W) % W, sy = ((CY - V.y * z * .55 + s.y * z * .55) % H + H) % H;
    const tw = s.tw ? .5 + .5 * Math.sin(now / 900 + s.ph) : 1;
    g.fillStyle = `rgba(${s.c},${(s.a * tw).toFixed(2)})`; g.fillRect(Math.round(sx / ap) * ap, Math.round(sy / ap) * ap, ap * s.s, ap * s.s);
  }
  // 갈래 이름 밑 흐린 성운 (갈래 색 디더): 한 번 구운 판(세상 8칸 = 한 점)을 늘려 그림
  { const NB = nebula(), k = z * NEB_S; g.globalAlpha = .9; g.drawImage(NB, Math.round(ox - NEB_W / 2 * k), Math.round(oy - NEB_W / 2 * k), Math.round(NB.width * k), Math.round(NB.height * k)); g.globalAlpha = 1; }
  ready(); cache.set = new Set(applied());
  const S = allocSet(), hv = hover && !S.has(hover) ? new Set(pathTo(hover) || []) : null;
  // 줄
  const LCOL = { on: '#d8b060', pend: '#fff0b8', av: '#6a5438', off: '#3a3129', hv: '#bfae86' };
  const groups = { off: [], av: [], hv: [], on: [], pend: [] };
  for (const [a, b] of EDGES) {
    const sa = S.has(a.id), sb = S.has(b.id), pa = pendL().includes(a.id), pb = pendL().includes(b.id);
    const k = sa && sb ? (pa || pb ? 'pend' : 'on') : hv && (hv.has(a.id) || sa) && (hv.has(b.id) || sb) ? 'hv' : sa || sb ? 'av' : 'off';
    groups[k].push([a, b]);
  }
  for (const k of ['off', 'av', 'hv', 'on', 'pend']) {
    g.fillStyle = LCOL[k]; const dash = k === 'pend' || k === 'hv';
    for (const [a, b] of groups[k]) {
      const x0 = ox + a.x * z, y0 = oy + a.y * z, x1 = ox + b.x * z, y1 = oy + b.y * z, n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / ap));
      if ((x0 < -50 && x1 < -50) || (x0 > W + 50 && x1 > W + 50) || (y0 < -50 && y1 < -50) || (y0 > H + 50 && y1 > H + 50)) continue;
      const sh = dash ? Math.floor(now / 90) : 0;
      for (let i = 0; i <= n; i++) { if (dash && ((i + sh) % 4) === 3) continue; g.fillRect(Math.round((x0 + (x1 - x0) * i / n) / ap) * ap, Math.round((y0 + (y1 - y0) * i / n) / ap) * ap, ap, ap); }
    }
  }
  // 별
  const pulse = (Math.sin(now / 260) + 1) / 2;
  for (const n of NODES) {
    const sx = X(n.x), sy = Y(n.y); if (sx < -60 || sy < -60 || sx > W + 60 || sy > H + 60) continue;
    let st = stateOf(n.id, S); if (hv && hv.has(n.id)) st = 'pend';
    const sp = sprite(n.t, n.c, st === 'pend' && pulse > .5 && !(hv && hv.has(n.id)) ? 'on' : st, ap), w = sp.width;
    g.drawImage(sp, sx - Math.floor(w / ap / 2) * ap, sy - Math.floor(w / ap / 2) * ap);
    if (n.id === sel || n.id === hover) { const r = (SZ[n.t] / 2 + 2.5) * ap; g.fillStyle = n.id === sel ? '#ffe6a0' : '#a8916f'; for (let k = 0; k < 24; k++) { if (k % 3 === 2) continue; const a = k / 24 * 2 * PI; g.fillRect(Math.round((sx + Math.cos(a) * r) / ap) * ap, Math.round((sy + Math.sin(a) * r) / ap) * ap, ap, ap); } }
  }
  // 방금 밝힌 별: 퍼지는 금빛 점 고리 + pixelfx(별이 켜지는 빛, 판 픽셀 ap에 1:1)
  if (LIT) { const t = (now - LIT.t0) / 900; if (t >= 1 || t < 0) LIT = null; else { g.fillStyle = `rgba(255,224,150,${(1 - t).toFixed(2)})`; for (const id of LIT.ids) { const n = BY[id]; if (!n) continue; const sx = X(n.x), sy = Y(n.y), r = (SZ[n.t] / 2 + 2 + t * 12) * ap; for (let k = 0; k < 28; k++) { if (k & 1) continue; const a = k / 28 * 2 * PI; g.fillRect(Math.round((sx + Math.cos(a) * r) / ap) * ap, Math.round((sy + Math.sin(a) * r) / ap) * ap, ap, ap); } } } }
  fxDraw(g, X, Y, ap, now);
  // 이름: 관문·키스톤·무기 큰 노드는 늘, 큰 노드는 가까이 볼 때
  const fs = 12 * Math.max(1, Math.round(dpr)), lab = (t, x, y, col) => { g.font = `${fs}px Tangba12, Galmuri11, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#000'; g.fillText(t, x + Math.round(dpr), y + Math.round(dpr)); g.fillStyle = col; g.fillText(t, x, y); };
  if (V.z >= .3) for (const n of NODES) {
    const big = n.t === 'k' || n.gate || n.t === 'o' || (n.w && n.t === 'n');
    if (!big && !(n.t === 'n' && V.z >= .7)) continue;
    const sx = X(n.x), sy = Y(n.y) + (SZ[n.t] / 2 + 2) * ap; if (sx < -80 || sy < -40 || sx > W + 80 || sy > H + 20) continue;
    const st = stateOf(n.id, S), on = st === 'on' || st === 'pend';
    lab(n.gate ? ARM[n.a].n : n.w && n.t === 'n' ? W_NAME[n.w] : n.n, sx, sy, n.gate ? css(mixC(rgbOf(n.c), 255, on ? .3 : 0)) : on ? '#eadcc0' : n.t === 'k' ? '#a8916f' : '#7a6a58');
  }
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const STARS = (() => { let s = 7331; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const out = []; for (let i = 0; i < 260; i++) { const b = r(); out.push({ x: (r() - .5) * 2400, y: (r() - .5) * 2400, s: b > .96 ? 2 : 1, a: .15 + r() * .5, c: b > .7 ? '255,236,200' : b > .4 ? '200,210,255' : '170,160,190', tw: r() < .25, ph: r() * 6 }); } return out; })();
const NEB_S = 8, NEB_W = 1500 / NEB_S * NEB_S;   // 세상 ±750을 8칸 한 점으로
let NEB = null;
function nebula() {
  if (NEB) return NEB;
  const N = Math.round(1500 / NEB_S), cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  for (const A of ARMS) {
    const c = rgbOf(A.c), gx = N / 2 + Math.cos(A.ang) * 560 / NEB_S, gy = N / 2 + Math.sin(A.ang) * 560 / NEB_S, R = 300 / NEB_S;
    for (let y = Math.floor(gy - R); y < gy + R; y++) for (let x = Math.floor(gx - R); x < gx + R; x++) {
      const d = Math.hypot(x - gx, y - gy) / R; if (d > 1) continue;
      const th = BAYER[(y & 3) * 4 + (x & 3)] / 16; if (th < d * .95) continue;
      g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(.09 * (1 - d * .6)).toFixed(3)})`; g.fillRect(x, y, 1, 1);
    }
  }
  return (NEB = cv);
}
function nodeAt(cx, cy) {
  const V = viewFor(), ap = Math.max(1, Math.round(V.z * 2 * M.dpr)) / M.dpr; let best = null, bd = 1e9;
  for (const n of NODES) { const sx = M.cx + (n.x - V.x) * V.z, sy = M.cy + (n.y - V.y) * V.z, d = Math.hypot(sx - cx, sy - cy), r = SZ[n.t] / 2 * ap + (TOUCH() ? 10 : 6); if (d < r && d < bd) { bd = d; best = n; } }
  return best;
}
function zoomAt(cx, cy, z1) {
  const V = viewFor(); z1 = clamp(z1, .2, 1.6);
  const wx = V.x + (cx - M.cx) / V.z, wy = V.y + (cy - M.cy) / V.z;
  V.z = z1; V.x = clamp(wx - (cx - M.cx) / z1, -900, 900); V.y = clamp(wy - (cy - M.cy) / z1, -900, 900);
}
function showTip(n, cx, cy) {
  const tip = M && M.el.querySelector('.lgtip'); if (!tip) return;
  if (!n || TOUCH()) { tip.hidden = true; return; }
  tip.innerHTML = tipHTML(n); tip.hidden = false;
  const tw = tip.offsetWidth, th = tip.offsetHeight, R = M.side ? M.side.offsetLeft - 8 : M.W - 4; let x = cx + 16, y = cy + 14;
  if (x + tw > R) x = cx - tw - 14; if (y + th > M.H - 4) y = Math.max(4, cy - th - 10);
  tip.style.left = Math.max(4, x) + 'px'; tip.style.top = Math.max(4, y) + 'px';
}
const locked = () => typeof C === 'undefined' || !C || C.level < 60;
function stateLine(n) {
  if (n.t === 'o') return '처음부터 켜져 있어요';
  ready(); const on = new Set(applied()).has(n.id);
  if (on) return n.w && !wOn(n) ? `찍음 · ${W_NAME[n.w]}${n.w === 'shield' ? '을' : '를'} 들면 켜져요` : '찍음';
  if (pendL().includes(n.id)) return '찍는 중 · 누르면 빼요';
  if (locked()) return '60레벨부터 찍을 수 있어요';
  const p = pathTo(n.id), L = left();
  if (!p) return '';
  return L >= p.length ? `${TOUCH() ? '' : '누르면 '}길 ${p.length}점 찍기` : `점수가 모자라요 · 길 ${p.length}점 (남은 ${Math.max(0, L)})`;
}
function tipHTML(n) {
  const col = n.t === 'k' ? '#ffb070' : n.t === 'n' ? '#ecd3a0' : '#c4b294', ls = linesOf(n);
  return `<div class="nm" style="color:${col}">${nameOf(n)}</div><div class="sb">${kindOf(n)} · ${n.area}</div>${n.t === 's' && !n.n ? '' : ls.map(l => `<div class="ln">${l}</div>`).join('')}${n.w ? `<div class="wn">${W_NAME[n.w]}${n.w === 'shield' ? '을' : '를'} 들었을 때만</div>` : ''}<div class="st">${stateLine(n)}</div>`;
}
// 누르기: 잠겼거나(60레벨 전)·찍은 별·시작 별은 고르기만, 찍는 중이면 빼기, 아니면 거기까지 가장 짧은 길을 찍는 중으로
function pick(n) {
  if (!n) { sel = null; render(); return; }
  sel = n.id;
  if (n.t === 'o' || locked() || new Set(applied()).has(n.id)) { sound('pick'); render(); return; }
  if (pendL().includes(n.id)) { unpend(n.id); sound('draw'); render(); return; }
  const p = pathTo(n.id);
  if (!p || !p.length) { render(); return; }
  if (p.length > left()) { sound('fail'); setStatus(`점수가 모자라요 · 그 별까지 ${p.length}점 (남은 ${Math.max(0, left())}점)`, 1.6); render(); return; }
  pendL().push(...p); sound('pick'); render();
}

/* ---------- 판 위 pixelfx (적용할 때 별이 켜지는 빛) ----------
   gacha.js처럼 효과를 제 판에 그대로: 프레임의 색(RGBA 그대로 ImageData)은 보통으로, 빛은 'lighter'로 얹고, 판 픽셀(ap) 배율로 늘림 */
const LFX = [], NOACT = { x: 0, y: 0, mask: { w: 1, h: 1, data: [0] } };
function lfx(name, n, o = {}) {
  const L = window.PFXLIB && PFXLIB.fx && PFXLIB.fx[name] ? PFXLIB : window.PFXUI && PFXUI.fx && PFXUI.fx[name] ? PFXUI : null; if (!L || LFX.length >= 12) return;
  const mod = L.fx[name], [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin || [w / 2, h / 2];
  let inst; try { inst = L.createFx(mod, { seed: (Math.random() * 1e6) | 0, x: ox, y: oy, light: o.light ?? .9, actor: NOACT, ...(o.palette ? { palette: o.palette } : {}) }); } catch (e) { return; }
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  LFX.push({ L, inst, f: L.createFrame(w, h, 0, 0), w, h, ox, oy, n, t: 0, k: o.k || 1, cv: mk(), lc: mk(), hard: (mod.meta.duration || 2) + 1.5, delay: o.delay || 0, last: 0 });
}
function fxDraw(g, X, Y, ap, now) {
  for (let i = LFX.length - 1; i >= 0; i--) {
    const e = LFX[i], dt = e.last ? Math.min(.1, (now - e.last) / 1000) : 0; e.last = now;
    if (e.delay > 0) { e.delay -= dt; continue; }
    e.t += dt; e.inst.update(dt);
    if (e.inst.done() || e.t > e.hard) { LFX.splice(i, 1); continue; }
    e.L.clearFrame(e.f); e.inst.draw(e.f);
    const N = e.w * e.h, col = e.f.color, lt = e.f.light;
    const ci = new ImageData(new Uint8ClampedArray(col.buffer, col.byteOffset, N * 4).slice(), e.w, e.h);
    const li = new ImageData(e.w, e.h), d = li.data; let anyL = false;
    for (let p = 0; p < N; p++) { const l = lt[p] & 0xfcfcfc; if (!l) continue; anyL = true; d[p * 4] = l & 255; d[p * 4 + 1] = (l >>> 8) & 255; d[p * 4 + 2] = (l >>> 16) & 255; d[p * 4 + 3] = 255; }
    e.cv.getContext('2d').putImageData(ci, 0, 0); if (anyL) e.lc.getContext('2d').putImageData(li, 0, 0);
    const s = ap * e.k, x0 = X(e.n.x) - Math.round(e.ox * s), y0 = Y(e.n.y) - Math.round(e.oy * s);
    g.drawImage(e.cv, x0, y0, e.w * s, e.h * s);
    if (anyL) { g.globalCompositeOperation = 'lighter'; g.drawImage(e.lc, x0, y0, e.w * s, e.h * s); g.globalCompositeOperation = 'source-over'; }
  }
}

/* ---------- 전설 성좌 창 (12/19, 사용자: "책컨셉은 버리는게 나을거같아. 그냥 개별로 메뉴로. 전설도 잠겨잇다가 열리게", "노드는 전체화면으로") ----------
   화면 전체를 덮는 창 #legend: 판 캔버스(화면 가득) 위에 머리 띠(.lgtop: 이름·전설 레벨·경험치·남은 점수·도움말·닫기), 오른쪽 칸(.lgside: 고른 별·찍는 중 합계·
   전투력 → ·되돌리기·적용), 왼쪽 아래 확대 단추(.lgz), PC 올리면 툴팁(.lgtip). 60레벨 전엔 잠김(.lock: 판은 둘러보기·고르기만, 가운데 위 「60레벨에 열려요」 띠).
   game.js toggleLegend(L·폰 위 별 단추·메뉴·능력치 창 머리 단추·수련 교관)가 show(on)을 부르고 G.paused, 키는 game.js keydown(Esc·L 닫기, Enter 적용) */
const W_SIDE = () => (TOUCH() ? 236 : 316);
function buildWin() {
  css_();
  const el = document.createElement('div'); el.id = 'legend'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '전설 성좌');
  el.innerHTML = `<canvas class="lgcv"></canvas>
    <div class="lgtop"><img class="lgic" src="${iconURL(BY.o)}" alt=""><div class="lgttl"><h3>전설 성좌</h3><div class="lglv"></div></div><div class="lgpts"></div>
      <button type="button" class="lghelp" title="도움말">?</button><button type="button" class="lgx" title="닫기 (L · Esc)" aria-label="닫기"></button></div>
    <div class="lglock" hidden></div>
    <div class="lgside"></div>
    <div class="lgz"><button type="button" data-z="1" title="가까이">+</button><button type="button" data-z="-1" title="멀리">−</button><button type="button" data-z="0" class="lgc" title="가운데로"></button></div>
    <div class="lgtip" hidden></div>`;
  document.body.appendChild(el);
  el.querySelector('.lgx').addEventListener('click', () => toggleLegend(false));
  el.querySelector('.lghelp').addEventListener('click', () => { sound('pick'); intro(); });
  for (const b of el.querySelectorAll('.lgz button')) b.addEventListener('click', () => {
    const k = +b.dataset.z; if (k) zoomAt(M.cx, M.cy, VIEW.z * (k > 0 ? 1.35 : 1 / 1.35)); else { VIEW.x = 0; VIEW.y = 0; VIEW.z = zDef(); }
    sound('pick'); draw();
  });
  el.querySelector('.lgside').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.classList.contains('lgact')) { const n = BY[sel]; if (n) pick(n); }
    else if (b.classList.contains('lgr')) clearNow();
    else if (b.classList.contains('lga')) applyNow();
  });
  bindBoard(el);
  addEventListener('resize', () => { if (M && el.classList.contains('open')) { fit(); draw(); } });
  return el;
}
// 판 가운데(투영 중심)는 오른쪽 칸·머리 띠를 뺀 자리의 가운데
function fit() {
  const el = M.el, cv = M.cv, dpr = Math.min(3, window.devicePixelRatio || 1);
  M.W = Math.max(40, el.clientWidth); M.H = Math.max(40, el.clientHeight); M.dpr = dpr;
  cv.width = Math.round(M.W * dpr); cv.height = Math.round(M.H * dpr);
  const top = M.el.querySelector('.lgtop').offsetHeight || 0, sl = M.side && M.side.offsetLeft ? M.side.offsetLeft : M.W;
  M.cx = Math.round(sl / 2); M.cy = Math.round(top + (M.H - top) / 2);
}
const zDef = () => { if (TOUCH()) return .42; const bw = M && M.cx ? M.cx * 2 : 1200, bh = M && M.H ? M.H - (M.el.querySelector('.lgtop').offsetHeight || 0) : 700; return clamp(Math.min(bw, bh) / 1500, .4, .8) || .5; };
function viewFor() {
  if (VIEW.c !== C) { VIEW.c = C; const A = applied(); let sx = 0, sy = 0; for (const id of A) { sx += BY[id].x; sy += BY[id].y; } VIEW.x = A.length ? sx / A.length * .7 : 0; VIEW.y = A.length ? sy / A.length * .7 : 0; VIEW.z = zDef(); }
  return VIEW;
}
function bindBoard(el) {
  const cv = el.querySelector('.lgcv');
  const ptr = new Map(); let drag = null, pinch = null, moved = false;
  const pos = ev => { const b = cv.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
  cv.addEventListener('pointerdown', ev => {
    if (ev.button) return; ev.preventDefault(); try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    const q = pos(ev); ptr.set(ev.pointerId, q);
    if (ptr.size === 1) { drag = { ...q, vx: VIEW.x, vy: VIEW.y }; moved = false; }
    else if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: VIEW.z }; drag = null; moved = true; }
  });
  cv.addEventListener('pointermove', ev => {
    if (!M) return; const q = pos(ev);
    if (ptr.has(ev.pointerId)) ptr.set(ev.pointerId, q);
    if (pinch && ptr.size >= 2) { const [a, b] = [...ptr.values()]; zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(10, pinch.d)); draw(); return; }
    if (drag) {
      const dx = q.x - drag.x, dy = q.y - drag.y;
      if (!moved && Math.hypot(dx, dy) > 5) { moved = true; el.classList.add('drag'); showTip(null); }
      if (moved) { VIEW.x = clamp(drag.vx - dx / VIEW.z, -900, 900); VIEW.y = clamp(drag.vy - dy / VIEW.z, -900, 900); draw(); }
      return;
    }
    if (ev.pointerType === 'mouse') { const n = nodeAt(q.x, q.y), id = n ? n.id : null; if (id !== hover) { hover = id; draw(); } showTip(n, q.x, q.y); cv.style.cursor = n ? 'pointer' : ''; }
  });
  const up = ev => {
    if (!M) return; const q = pos(ev), was = ptr.has(ev.pointerId); ptr.delete(ev.pointerId);
    if (ptr.size < 2) pinch = null;
    if (was && drag && !moved) { const n = nodeAt(q.x, q.y); if (TOUCH() && n && sel !== n.id) { sel = n.id; sound('pick'); render(); } else pick(n); }
    if (!ptr.size) { drag = null; el.classList.remove('drag'); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', ev => { ptr.delete(ev.pointerId); if (!ptr.size) { drag = null; pinch = null; el.classList.remove('drag'); } });
  cv.addEventListener('pointerleave', ev => { if (M && ev.pointerType === 'mouse' && hover) { hover = null; showTip(null); draw(); } });
  cv.addEventListener('wheel', ev => { if (!M) return; ev.preventDefault(); const q = pos(ev); zoomAt(q.x, q.y, VIEW.z * Math.exp(-ev.deltaY * .0015)); draw(); }, { passive: false });
}
let LIT = null;   // 방금 밝힌 별: 퍼지는 고리 { ids, t0 }
function show(on) {
  let el = document.getElementById('legend');
  if (on) {
    if (!el) el = buildWin();
    sel = null; hover = null;
    el.classList.add('open'); document.body.classList.add('lgon');
    M = { el, cv: el.querySelector('.lgcv'), side: el.querySelector('.lgside'), dpr: 1 }; M.g = M.cv.getContext('2d');
    fit(); VIEW.c = null; viewFor(); render();
    if (M.raf) cancelAnimationFrame(M.raf);
    // 움직이는 것(찍는 중 길의 점선·깜빡임, 올린 길, 방금 밝힌 고리)이 있으면 약 15fps, 아니면 별 반짝임만 약 4fps (그리기 한 번 약 5ms)
    const loop = t => { if (!M || !el.classList.contains('open')) return; if (!M.last || t - M.last > (LFX.length ? 32 : pendL().length || hover || LIT ? 66 : 250)) { M.last = t; draw(t); } M.raf = requestAnimationFrame(loop); };
    draw(); M.raf = requestAnimationFrame(loop);
    const P = PS(); if (P && !P.seen && !locked() && !document.querySelector('#lgintro.open')) setTimeout(() => { const Q = PS(); if (Q && !Q.seen && lgOpen && !document.querySelector('#lgintro.open')) intro(); }, 160);
  } else {
    if (!el) return;
    if (pendL().length) toast(`<span style="color:#ecd3a0">찍는 중인 별이 있어요</span><small>아직 적용 전이에요 · 다시 열어 「적용」을 누르면 밝혀져요</small>`, 2.4);
    el.classList.remove('open'); document.body.classList.remove('lgon');
    const it = document.getElementById('lgintro'); if (it && it.classList.contains('open') && it._close) it._close();
    if (M && M.raf) cancelAnimationFrame(M.raf); M = null; hover = null; LIT = null; LFX.length = 0;
  }
}
// 찍는 중인 별의 합: 같은 옵션은 더하고, 싸움 효과가 있는 별(큰 별·키스톤·관문)은 이름으로
function pendSum() {
  const opts = new Map(), fx = [];
  for (const id of pendL()) { const n = BY[id]; if (!n) continue; for (const [k, v] of n.o || []) opts.set(k, (opts.get(k) || 0) + v); if (n.f || n.t === 'k') fx.push(n); }
  return { opts, fx };
}
function render() {
  if (!M) return;
  const el = M.el, P = PS() || {}, lv = lvOf(), cap = lv >= MAXLV(), lock = locked(), A = applied().length, pn = pendL().length, L = left();
  el.classList.toggle('lock', lock);
  const xf = !lock && typeof paraFrac === 'function' && C.para ? clamp(paraFrac(paraState()), 0, 1) : 0;
  el.querySelector('.lglv').innerHTML = lock ? `레벨 ${C.level} · 60레벨부터 전설 레벨이 쌓여요` : `전설 레벨 <b>${lv}</b> / ${MAXLV()}${cap ? ' · 최대' : ` · 경험치 ${(xf * 100).toFixed(1)}%`}<i class="lgxp"><u style="width:${(cap ? 100 : xf * 100).toFixed(1)}%"></u></i>`;
  el.querySelector('.lgpts').innerHTML = lock ? '<span>잠김</span><b class="z">Lv 60</b>' : `<span>남은 점수</span><b class="${L > 0 ? '' : 'z'}">${Math.max(0, L)}</b>`;
  const lk = el.querySelector('.lglock'); lk.hidden = !lock;
  if (lock) lk.innerHTML = `<i class="lki"></i><b>60레벨에 열려요</b><small>지금 레벨 ${C.level}</small>`;
  // 오른쪽 칸
  const n = BY[sel], T = TOUCH();
  let selH;
  if (n) {
    const ls = linesOf(n), stl = stateLine(n), can = !lock && !!stl && (stl.startsWith('길') || stl.startsWith('누르면'));
    const act = T && n.t !== 'o' && !lock ? (pendL().includes(n.id) ? '<button type="button" class="lgact">빼기</button>' : can ? `<button type="button" class="lgact go">${stl}</button>` : '') : '';
    const col = n.t === 'k' ? '#ffb070' : n.t === 'n' ? '#ecd3a0' : '#eadcc0';
    selH = `<div class="lgsel"><div class="dh"><img src="${iconURL(n)}" alt=""><div><b style="color:${col}">${nameOf(n)}</b><em>${kindOf(n)} · ${n.area}</em></div></div>
      <ul>${ls.map(l => `<li>${l}</li>`).join('')}</ul>${n.w ? `<p class="lgw">${W_NAME[n.w]}${n.w === 'shield' ? '을' : '를'} 들었을 때만 켜져요</p>` : ''}${stl && !(T && can) ? `<p class="dt">${stl}</p>` : ''}${act}</div>`;
  } else selH = `<div class="lgsel none"><p>${lock ? '별을 누르면 무엇을 주는지 여기 보여요' : T ? '별을 눌러 고르고, 아래 단추로 거기까지 찍어요' : '별을 누르면 시작 별에서 거기까지 가장 짧은 길이 찍혀요'}</p></div>`;
  let sumH = '';
  if (!lock) {
    if (pn) {
      const { opts, fx } = pendSum();
      const was = combatPower(), now = withPreview(() => combatPower(computeStats()));
      sumH = `<div class="lgsec">찍는 중 <b>${pn}</b><span>남은 점수 ${Math.max(0, L)}</span></div><div class="lgchg">${fx.map(f => `<div class="fx"><img src="${iconURL(f, 'pend')}" alt="">${f.n || nameOf(f)}</div>`).join('')}${[...opts].map(([k, v]) => `<div>${fmtO(k, v)}</div>`).join('')}</div>
        <div class="lgcp"><img src="${riftIcon('cp')}" alt=""><span>전투력</span><b>${cpFmt(was.cp)}</b><i>→</i><b class="${now.cp > was.cp ? 'up' : now.cp < was.cp ? 'dn' : ''}">${cpFmt(now.cp)}</b></div>`;
    } else sumH = `<div class="lgsec">밝힌 별 <b>${A}</b><span>남은 점수 ${Math.max(0, L)}</span></div><p class="lghint">${L > 0 ? (T ? '별을 고른 뒤 「찍기」, 다 고르면 「적용」' : '별을 눌러 길을 찍고 「적용」으로 확정해요') : cap ? '전설 레벨이 끝까지 올랐어요' : '전설 레벨이 오르면 점수를 1점씩 받아요'}</p>`;
  }
  const btnH = lock ? '' : `<div class="lgbtns"><button type="button" class="lgr" ${pn ? '' : 'disabled'}>되돌리기</button><button type="button" class="lga" ${pn ? '' : 'disabled'}>적용${T ? '' : ' <kbd>Enter</kbd>'}</button></div>`;
  const lockH = lock ? `<div class="lglk"><i class="lki"></i><div><b>잠겨 있어요</b><p>60레벨부터 경험치가 전설 레벨로 쌓이고, 오를 때마다 별 하나를 밝힐 점수를 받아요. 지금은 별을 눌러 무엇이 있는지 둘러볼 수만 있어요.</p></div></div>` : '';
  M.side.innerHTML = lockH + selH + sumH + btnH;
  draw();
}
function applyNow() {
  if (locked() || !pendL().length) return;
  const was = combatPower(), ids = pendL().slice(), k = apply();
  equipChanged(); const now = combatPower();
  sound('level'); LIT = { ids: new Set(ids), t0: performance.now() };
  { const big = ids.filter(id => BY[id] && BY[id].t !== 's'), last = ids[ids.length - 1], at = [...new Set([...big, last])].slice(-5);   // 큰 별·키스톤·길 끝에 빛
    at.forEach((id, i) => lfx(BY[id].t === 'k' ? 'holy-pillar' : 'mana-burst', BY[id], { delay: i * .12, k: BY[id].t === 's' ? .6 : .8 }));
    lfx('star-fall', BY[last], { k: .7, delay: .1 }); }   // (halo·blessing은 인형 몸(actor)이 있어야 그려져서 안 씀)
  toast(`<span style="color:#ffa040">전설 별 ${k}개를 밝혔어요</span><small>전투력 ${cpFmt(was.cp)} → ${cpFmt(now.cp)}</small>`, 1.8);
  render();
}
function clearNow() { if (!pendL().length) return; setPend([]); sound('draw'); render(); }

/* ---------- 처음 여는 사람에게: 안내 창 ---------- */
function intro() {
  const P = PS(); css_();
  let el = document.getElementById('lgintro');
  if (!el) { el = document.createElement('div'); el.id = 'lgintro'; document.body.appendChild(el); }
  const ex = BY['mi.ex.3'], kk = BY['cr.vt.10'], ww = BY['w.shoot.6'], ss = BY['mi.s1'];
  const row = (n, t, d) => `<div class="li"><img src="${iconURL(n)}" alt=""><div><b>${t}</b><p>${d}</p></div></div>`;
  el.innerHTML = `<div class="lbox" role="dialog" aria-modal="true" aria-labelledby="lgih">
    <div class="lhead"><img src="${iconURL(BY.o)}" alt=""><div><h3 id="lgih">전설 성좌</h3><small>60레벨 뒤의 성장은 별자리판에서</small></div></div>
    <p class="lead">60레벨 뒤 전설 레벨이 오를 때마다 1점을 받아요. 그 점수로 시작 별에서 이어진 별을 하나씩 밝혀요. 전설 레벨은 ${MAXLV()}에서 멈추고, 별은 ${NODES.length - 1}개라 다 밝힐 수는 없어요. 어느 갈래로 갈지 고르는 게 성장이에요.</p>
    <div class="lrows">
      ${row(ss, '작은 별', '능력치 한 줄이나 스킬 범위·지속·사거리를 조금씩 올려요')}
      ${row(ex, '큰 별', '싸우는 방식이 바뀌어요. 투사체 +1, 쓰러뜨린 적이 터짐, 구른 자리의 잔상 같은 것')}
      ${row(kk, '키스톤', '가지 끝의 마름모. 하나를 크게 얻고 하나를 잃어요')}
      ${row(ww, '무기 별자리', '갈래 사이 바깥쪽 보라 별. 그 무기를 들었을 때만 켜져요')}
    </div>
    <ol class="lhow"><li>별을 누르면 거기까지 가장 짧은 길이 미리 찍혀요</li><li>오른쪽 칸에서 바뀌는 것과 전투력을 보고 「적용」을 눌러 확정해요</li><li>확정한 별은 마을 수련 교관에게서 골드를 내고 다시 찍을 수 있어요</li></ol>
    ${P && P.mig ? `<p class="lmig">예전 전설 포인트 <b>${P.mig}점</b>은 모두 돌려 드렸어요. 지금 남은 점수 <b>${free()}점</b>으로 새로 찍어 보세요.</p>` : ''}
    <div class="lbtn"><button type="button" class="lgo">별자리 보기</button></div></div>`;
  el.classList.add('open'); sound('pick');
  const close = () => { el.classList.remove('open'); el._close = null; const Q = PS(); if (Q && !locked()) { Q.seen = 1; delete Q.mig; saveDirty = true; } removeEventListener('keydown', key, true); };
  const key = ev => { if (!el.classList.contains('open')) return; ev.preventDefault(); ev.stopPropagation(); if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') close(); };
  if (el._close) el._close();
  el._close = close;
  addEventListener('keydown', key, true);
  el.querySelector('.lgo').addEventListener('click', close);
  el.onclick = ev => { if (ev.target === el) close(); };
}

/* ---------- 수련 교관: 다시 찍기 ---------- */
const resetCost = () => 50 * lvOf();
function trainerCard(flash) {
  const n = applied().length, cost = resetCost(), rich = C.gold >= cost, el = document.createElement('div');
  css_(); el.className = 'trcard lgc' + (flash === 'lg' ? ' flash' : '');
  el.innerHTML = `<h3>전설 성좌 다시 찍기</h3><div class="trsum"><span>밝힌 별 <b>${n}</b></span><span>남은 점수 <b>${free()}</b>${n ? ` <i>→ ${free() + n}</i>` : ''}</span></div><div class="hint">밝힌 별을 모두 돌려받아요 · 값은 전설 레벨 × 50G</div>`;
  el.appendChild(btnRow(n ? trConfirm(`<span>별 되돌리기</span>${trCost(cost, rich)}`, () => {
    if (!applied().length || !pay(cost)) return;
    const k = applied().length; PS().nodes = []; setPend([]); sel = null; equipChanged(); saveDirty = true; sound('level'); trFlash = 'lg';
    townMsg(`전설 별 ${k}개를 돌려받았어요.`); renderTown();
  }, rich) : btn('밝힌 별이 없어요', null, true)));
  el.lastChild.appendChild(btn(`전설 성좌 열기${TOUCH() ? '' : ' <kbd>L</kbd>'}`, () => { closeTown(); toggleLegend(true); }));
  return el;
}

/* ---------- 찍는 중 → 적용 ---------- */
function withPreview(fn) { const was = preview; preview = true; try { return fn(); } finally { preview = was; } }
function apply() { const P = PS(); if (!P) return 0; const add = pendL().filter(id => !applied().includes(id)); if (!add.length) { setPend([]); return 0; } const n = Math.min(add.length, free()); P.nodes = applied().concat(add.slice(0, n)); setPend([]); saveDirty = true; return n; }

/* ---------- CSS ---------- */
// 자물쇠(12×12 → 24px): 60레벨 전 잠긴 띠
function lockIcon() {
  const R = ['    oooo    ', '   ohhhho   ', '  oho  oho  ', '  oho  oho  ', '  oho  oho  ', ' oooooooooo ', ' obbbbbbbbo ', ' obbbookbbo ', ' obbbookbbo ', ' obbbbobbbo ', ' obbbbbbbbo ', ' oooooooooo '];
  const P = { o: '#120c08', h: '#a8916f', b: '#7a6854', k: '#ffd890' }, c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d');
  R.forEach((r, y) => [...r].forEach((ch, x) => { if (P[ch]) { g.fillStyle = P[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}
function css_() {
  if (document.getElementById('lgcss')) return;
  const st = document.createElement('style'); st.id = 'lgcss'; st.textContent = `
#legend { position: fixed; inset: 0; z-index: 58; display: none; background: #060509; user-select: none; -webkit-user-select: none; color: #c4b294; }
#legend.open { display: block; }
body.lgon #toast { z-index: 59 !important; }
#legend .lgcv { position: absolute; left: 0; top: 0; width: 100%; height: 100%; image-rendering: pixelated; touch-action: none; }
#legend.drag .lgcv { cursor: grabbing; }
#legend.lock .lgcv { filter: saturate(.55) brightness(.82); }
#legend button { font-weight: normal !important; cursor: pointer; }
/* 머리 띠 */
#legend .lgtop { position: absolute; left: 0; right: 0; top: 0; height: 66px; display: flex; align-items: center; gap: 14px; padding: 0 18px 4px 22px; box-sizing: border-box; pointer-events: none;
  background: linear-gradient(180deg, rgba(6,5,9,.97) 0, rgba(6,5,9,.9) 72%, rgba(6,5,9,0) 100%); }
#legend .lgtop > * { pointer-events: auto; }
#legend .lgtop::after { content: ''; position: absolute; left: 22px; right: 18px; bottom: 8px; height: 1px; pointer-events: none; background: linear-gradient(90deg, rgba(74,62,52,0), #4a3e34 8%, #a8916f 50%, #4a3e34 92%, rgba(74,62,52,0)); }
#legend .lgic { width: 34px; height: 34px; image-rendering: pixelated; flex: none; }
#legend .lgttl { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
#legend .lgttl h3 { margin: 0; color: #ffd890; font-weight: normal; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 30px; text-shadow: 0 2px 0 #000; white-space: nowrap; }
#legend .lglv { display: flex; align-items: center; color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 12px; white-space: nowrap; }
#legend .lglv b { margin: 0 3px; color: #ffa040; font-weight: normal; }
#legend .lgxp { display: inline-block; width: 120px; height: 3px; margin-left: 10px; background: #1e1a18; box-shadow: 0 0 0 1px #000; }
#legend .lgxp u { display: block; height: 100%; background: #ff9a3a; box-shadow: 0 0 4px rgba(255,154,58,.6); }
#legend .lgpts { margin-left: auto; display: flex; align-items: center; gap: 10px; }
#legend .lgpts span { color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#legend .lgpts b { min-width: 30px; padding: 4px 8px 5px; text-align: center; background: rgba(0,0,0,.55); border: 1px solid #6e5c48; box-shadow: inset 0 1px 0 rgba(0,0,0,.6), 0 0 0 1px #000; color: #e8c878; font-weight: normal; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 30px; text-shadow: 0 2px 0 #000; }
#legend .lgpts b.z { color: #8c7b66; border-color: #3a322c; font-size: 15px; line-height: 15px; padding: 8px 9px; }
#legend .lghelp, #legend .lgx, #legend .lgz button, #legend .lgbtns button, #legend .lgact {
  position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box; margin: 0; padding: 0 12px;
  background: none; border: 6px solid transparent; border-image: var(--bkbtn) 3 fill stretch; border-radius: 0; image-rendering: pixelated;
  color: #eadcc0; text-shadow: 0 1px 0 #000; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; white-space: nowrap;
  box-shadow: 0 4px 0 -1px #060505, 0 5px 0 -1px #0c0603; transition: transform .05s steps(2), filter .1s steps(2); }
#legend :is(.lghelp, .lgx, .lgz button, .lgbtns button, .lgact):hover:not(:disabled) { filter: brightness(1.18); }
#legend :is(.lghelp, .lgx, .lgz button, .lgbtns button, .lgact):active:not(:disabled) { transform: translateY(3px); box-shadow: 0 1px 0 -1px #060505, 0 2px 0 -1px #0c0603; }
#legend :is(.lgbtns button, .lgact):disabled { cursor: default; filter: grayscale(.8) brightness(.7); color: #8c7b66; }
#legend .lghelp, #legend .lgx { width: 38px; height: 38px; padding: 0; flex: none; }
#legend .lgx { border-image-source: var(--bkbtnr); }
#legend .lgx::before { content: ''; width: 16px; height: 16px; background: var(--bkic-x) center / 16px 16px no-repeat; image-rendering: pixelated; }
#legend .lgbtns .lga, #legend .lgact.go { border-image-source: var(--bkbtng); color: #1e1408; text-shadow: 0 1px 0 rgba(240,226,196,.5); box-shadow: 0 4px 0 -1px #3a2c18, 0 5px 0 -1px #0c0603; }
#legend .lgbtns .lga:disabled { border-image-source: var(--bkbtn); color: #8c7b66; text-shadow: 0 1px 0 #000; }
#legend kbd { display: inline-block; min-width: 14px; height: 15px; box-sizing: border-box; padding: 0 3px; text-align: center; color: #eadcc0; background: linear-gradient(#3a3230 0 50%, #2c2624 50%); border: 1px solid #7a6854; border-bottom: 2px solid #141112; text-shadow: none; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 11px; }
/* 오른쪽 칸 */
#legend .lgside { position: absolute; right: 18px; top: 80px; bottom: 18px; width: ${W_SIDE()}px; box-sizing: border-box; display: flex; flex-direction: column; gap: 12px; padding: 18px 18px 16px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #5e4f42 transparent;
  background: linear-gradient(180deg, rgba(24,21,23,.95) 0, rgba(14,12,14,.95) 100%); border: 2px solid transparent; border-image: var(--dkframe) 12 / 24px / 7px stretch; image-rendering: pixelated; box-shadow: inset 0 0 30px rgba(0,0,0,.5), 0 18px 36px rgba(0,0,0,.6); }
#legend .lgsel .dh { display: flex; align-items: center; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid transparent; border-image: linear-gradient(90deg, #a8916f, rgba(122,104,84,.4) 60%, rgba(0,0,0,0)) 1; }
#legend .lgsel .dh img { width: 30px; height: 30px; image-rendering: pixelated; flex: none; object-fit: contain; }
#legend .lgsel .dh b { display: block; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 18px; }
#legend .lgsel .dh em { display: block; margin-top: 3px; color: #8c7b66; font-style: normal; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 13px; }
#legend .lgsel ul { margin: 10px 0 0; padding: 0; list-style: none; }
#legend .lgsel li { position: relative; padding-left: 12px; color: #eadcc0; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#legend .lgsel li::before { content: ''; position: absolute; left: 1px; top: 7px; width: 4px; height: 4px; background: #a8916f; transform: rotate(45deg); }
#legend .lgsel .lgw { margin: 6px 0 0; color: #d2b4ff; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
#legend .lgsel .dt { margin: 8px 0 0; color: #c8a868; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
#legend .lgsel.none p { margin: 0; color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#legend .lgact { width: 100%; height: 38px; margin-top: 10px; }
#legend .lgsec { margin-top: auto; display: flex; align-items: baseline; gap: 6px; padding-bottom: 7px; border-bottom: 1px solid transparent; border-image: linear-gradient(90deg, #a8916f, rgba(122,104,84,.4) 60%, rgba(0,0,0,0)) 1;
  color: #eadcc0; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
#legend .lgsec b { color: #ffd890; font-weight: normal; }
#legend .lgsec span { margin-left: auto; color: #8c7b66; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; }
#legend .lgchg { max-height: 34vh; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #5e4f42 transparent; }
#legend .lgchg div { color: #9fe08f; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#legend .lgchg .fx { display: flex; align-items: center; gap: 6px; color: #ffcf8a; }
#legend .lgchg .fx img { width: 16px; height: 16px; image-rendering: pixelated; object-fit: contain; }
#legend .lgcp { display: flex; align-items: center; gap: 6px; padding: 8px 10px; background: rgba(0,0,0,.4); border: 1px solid #2e2724; }
#legend .lgcp img { width: 16px; height: 16px; image-rendering: pixelated; }
#legend .lgcp span { color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; margin-right: auto; }
#legend .lgcp b { color: #9cc8f0; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
#legend .lgcp b.up { color: #8fe07f; } #legend .lgcp b.dn { color: #f08070; }
#legend .lgcp i { color: #6e5c48; font-style: normal; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#legend .lghint { margin: 0; color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#legend .lgbtns { display: flex; gap: 8px; }
#legend .lgbtns button { flex: 1 1 0; height: 40px; }
/* 확대 단추 */
#legend .lgz { position: absolute; left: 18px; bottom: 18px; display: flex; gap: 8px; }
#legend .lgz button { width: 38px; height: 38px; padding: 0; font-size: 15px; }
#legend .lgz .lgc::before { content: ''; width: 10px; height: 10px; border: 1px solid currentColor; border-radius: 50%; box-shadow: inset 0 0 0 3px #2c2725, inset 0 0 0 5px currentColor; }
/* 잠김 띠 */
#legend .lglock { position: absolute; top: 9px; left: calc((100% - ${W_SIDE() + 18}px) / 2); transform: translateX(-50%); display: flex; align-items: center; gap: 10px; height: 46px; box-sizing: border-box; padding: 0 18px 0 14px; pointer-events: none; white-space: nowrap;
  background: rgba(8,7,9,.96); border: 2px solid transparent; border-image: var(--dkframe) 12 / 24px / 7px stretch; image-rendering: pixelated; box-shadow: 0 8px 20px rgba(0,0,0,.6); }
#legend .lglock[hidden] { display: none; }
#legend .lki { display: block; width: 24px; height: 24px; flex: none; background: url(${lockIcon()}) center / 24px 24px no-repeat; image-rendering: pixelated; }
#legend .lglock b { color: #ffd890; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; text-shadow: 0 1px 0 #000; }
#legend .lglock small { color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 12px; }
#legend .lglk { display: flex; gap: 10px; padding: 10px 12px; background: rgba(255,160,64,.06); border: 1px solid #3a2f27; border-left: 2px solid #c8a868; }
#legend .lglk b { display: block; color: #ffd890; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 15px; }
#legend .lglk p { margin: 6px 0 0; color: #a89884; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 18px; }
/* 올리면 툴팁 (PC) */
#legend .lgtip { position: absolute; z-index: 3; max-width: 260px; padding: 8px 11px 9px; background: rgba(8,7,9,.97); border: 1px solid #5a4a3a; box-shadow: 0 0 0 1px #000, 0 6px 14px rgba(0,0,0,.7); pointer-events: none; }
#legend .lgtip .nm { font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 18px; }
#legend .lgtip .sb { margin: 2px 0 6px; padding-bottom: 6px; border-bottom: 1px solid #2e2724; color: #8c7b66; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 13px; }
#legend .lgtip .ln { color: #eadcc0; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 18px; }
#legend .lgtip .wn { color: #d2b4ff; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
#legend .lgtip .st { margin-top: 6px; color: #c8a868; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 13px; }
#legend .lgtip .st:empty { display: none; }
/* 폰: 머리 띠·오른쪽 칸을 좁게 */
html.touch #legend .lgtop { height: 46px; gap: 9px; padding: 0 8px 3px 12px; }
html.touch #legend .lgtop::after { left: 12px; right: 8px; bottom: 4px; }
html.touch #legend .lgic { width: 24px; height: 24px; }
html.touch #legend .lgttl { gap: 3px; }
html.touch #legend .lgttl h3 { font-size: 15px; line-height: 15px; }
html.touch #legend .lglv { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 11px; }
html.touch #legend .lgxp { width: 60px; margin-left: 6px; }
html.touch #legend .lgpts { gap: 6px; } html.touch #legend .lgpts span { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; }
html.touch #legend .lgpts b { min-width: 22px; padding: 3px 6px 4px; font-size: 15px; line-height: 15px; }
html.touch #legend .lgpts b.z { font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 11px; padding: 5px 6px; }
html.touch #legend .lghelp, html.touch #legend .lgx { width: 36px; height: 36px; }
html.touch #legend .lgside { right: 8px; top: 52px; bottom: 8px; gap: 8px; padding: 11px 11px 10px; }
html.touch #legend .lgsel .dh { gap: 8px; padding-bottom: 7px; }
html.touch #legend .lgsel .dh img { width: 22px; height: 22px; }
html.touch #legend .lgsel ul { margin-top: 6px; }
html.touch #legend .lgsel li { line-height: 17px; }
html.touch #legend .lgsel .dt { margin-top: 4px; }
html.touch #legend .lgact { height: 36px; margin-top: 7px; }
html.touch #legend .lgsec { padding-bottom: 5px; }
html.touch #legend .lgchg { max-height: 22vh; }
html.touch #legend .lgchg div { line-height: 17px; }
html.touch #legend .lgcp { padding: 5px 8px; }
html.touch #legend .lgbtns { gap: 6px; } html.touch #legend .lgbtns button { height: 38px; padding: 0 6px; }
html.touch #legend .lgz { left: 8px; bottom: 8px; gap: 6px; } html.touch #legend .lgz button { width: 40px; height: 40px; }
html.touch #legend .lglock { top: 4px; height: 38px; left: calc((100% - ${W_SIDE() + 8}px) / 2 + 60px); gap: 8px; padding: 0 12px 0 10px; }
html.touch #legend .lglock small { display: none; }
html.touch #legend .lglk { gap: 8px; padding: 7px 9px; } html.touch #legend .lglk .lki { width: 18px; height: 18px; background-size: 18px 18px; }
html.touch #legend .lglk p { margin-top: 4px; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
html.touch #touchui .top button[data-k="l"].lock img { opacity: .45; filter: grayscale(1); }
#lgintro { position: fixed; inset: 0; z-index: 400; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,.62); }
#lgintro.open { display: flex; }
#lgintro .lbox { position: relative; width: min(520px, calc(100vw - 40px)); max-height: calc(100vh - 40px); overflow-y: auto; box-sizing: border-box; padding: 20px 24px 18px; background: #0b0a0c; border: 2px solid transparent; border-image: var(--dkframe) 12 / 24px / 7px stretch; image-rendering: pixelated; box-shadow: 0 18px 48px rgba(0,0,0,.8); color: #c4b294; animation: lgin .32s steps(6) both; }
@keyframes lgin { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
#lgintro .lhead { display: flex; align-items: center; gap: 12px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid transparent; border-image: linear-gradient(90deg, transparent, #a8916f 25% 75%, transparent) 1; }
#lgintro .lhead img { width: 34px; height: 34px; image-rendering: pixelated; }
#lgintro h3 { margin: 0; color: #ffd890; font-weight: normal; font-size: 30px; font-family: Tangba15, Galmuri14, sans-serif; line-height: 30px; text-shadow: 0 2px 0 #000; }
#lgintro .lhead small { display: block; margin-top: 4px; color: #8c7b66; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; }
#lgintro .lead { margin: 0 0 12px; color: #eadcc0; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#lgintro .lrows { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
#lgintro .li { display: flex; gap: 9px; align-items: flex-start; padding: 8px 9px; background: rgba(0,0,0,.4); border: 1px solid #2e2724; }
#lgintro .li img { flex: none; width: 24px; height: 24px; margin-top: 1px; image-rendering: pixelated; object-fit: contain; }
#lgintro .li b { display: block; color: #ecd3a0; font-weight: normal; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 15px; }
#lgintro .li p { margin: 3px 0 0; color: #8c7b66; font-size: 11px; font-family: Tangba11, Galmuri9, sans-serif; line-height: 15px; }
#lgintro .lhow { margin: 0 0 12px; padding: 0 0 0 20px; color: #c4b294; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 19px; }
#lgintro .lhow li::marker { color: #a8916f; }
#lgintro .lmig { margin: 0 0 12px; padding: 7px 10px; background: rgba(255,160,64,.08); border-left: 2px solid #ffa040; color: #eadcc0; font-size: 12px; font-family: Tangba12, Galmuri11, sans-serif; line-height: 18px; }
#lgintro .lmig b { color: #ffa040; font-weight: normal; }
#lgintro .lbtn { display: flex; justify-content: center; }
#lgintro .lgo { min-width: 160px; height: 36px; padding: 0 18px; background: #1a1512; border: 1px solid #a8916f; box-shadow: 0 3px 0 -1px #3a2c18, 0 4px 0 -1px #000; color: #ffe0a0; font-weight: normal; font-size: 15px; font-family: Tangba15, Galmuri14, sans-serif; cursor: pointer; }
#lgintro .lgo:hover { background: #241c16; color: #fff2cc; }
html.touch #town .trcard.lgc .hint { display: none; }   /* 폰: 값은 버튼에 있으니 설명 줄은 빼서 스크롤 없이 */
html.touch #lgintro .lbox { width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 16px); padding: 12px 16px 12px; }
html.touch #lgintro .lhead { padding-bottom: 8px; margin-bottom: 8px; }
html.touch #lgintro .lrows { grid-template-columns: 1fr 1fr 1fr 1fr; gap: 6px; margin-bottom: 8px; }
html.touch #lgintro .li { flex-direction: column; gap: 4px; padding: 6px 7px; }
html.touch #lgintro .lhow { margin-bottom: 8px; line-height: 17px; }
html.touch #lgintro .lead { margin-bottom: 8px; line-height: 17px; }`;
  document.head.appendChild(st);
}

window.Legend = {
  NODES, BY, ADJ, EDGES,
  get on() { ready(); return cache.fx.size > 0; },
  has, free, left, pendN: () => pendL().length, pseudo, preview: withPreview, apply, applyNow, clear: () => setPend([]), resetCost,
  show, render, intro, trainerCard, get locked() { return locked(); },
  crit, dmgK, onHit, hurtK, afterHurt, onBlock, onKill, onRoll, onPotion, onCast, manaK, hpCost, aspdK, moveAdd, pierced, arrowEnd, chargeR, chargeHit, tick,
  pathTo, pick: id => pick(BY[id]), get sel() { return sel; }, view: VIEW,
};
try { css_(); } catch (e) {}
})();
