'use strict';
/* ================= Dither Crawl: item data (stage 1, Moss Forest) =================
   Mirrors the "게임 데이터" sheet: 무기, 방어구, 등급, 옵션 tabs. Change both together. */

const RARITY = [
  { id: 'common',    name: '흔함',     css: '#ece6da', rgb: [236, 230, 218], opts: [0, 0], mult: 1.00, dust: 1,  sell: 2 },
  { id: 'rare',      name: '레어',     css: '#7ab8ff', rgb: [122, 184, 255], opts: [1, 2], mult: 1.08, dust: 2,  sell: 5 },
  { id: 'unique',    name: '유니크',   css: '#b884ee', rgb: [168, 96, 220],  opts: [1, 3], mult: 1.16, dust: 4,  sell: 10 },
  { id: 'epic',      name: '에픽',     css: '#f286bb', rgb: [236, 110, 170], opts: [1, 4], mult: 1.24, dust: 8,  sell: 20 },
  { id: 'legendary', name: '레전더리', css: '#ffa040', rgb: [255, 150, 40],  opts: [1, 5], mult: 1.32, dust: 16, sell: 40 },
  { id: 'fixed',     name: '고유',     css: '#e8504a', rgb: [214, 52, 44],   opts: [0, 0], mult: 1.40, dust: 30, sell: 80 },
];
// drop weights per rarity (흔함 … 고유), from the 아이템 시스템 기획 drop table
// 12/10(사용자): 고유는 보스에서만(일반 0.1·정예 1 → 0, 보스 5 → 2), 레전더리는 정예 이상부터(일반 0.5 → 0). 보스 고유 몫 3은 유니크로
const DROP_WEIGHTS = {
  normal: [62, 26, 9, 2.4, 0, 0],
  elite:  [0, 45, 35, 15, 4, 0],
  boss:   [0, 0, 43, 40, 15, 2],
};
// 레전더리 and 고유 grow by 0.05%p per area level, up to double
function dropWeights(src, lvl) {
  const w = DROP_WEIGHTS[src].slice(), up = .05 * Math.max(0, (lvl || 1) - 1);
  w[4] += Math.min(w[4], up); w[5] += Math.min(w[5], up);
  return w;
}
const DROP_CHANCE = { normal: .15, elite: 1 };   // chance of an item; elites also roll a second at 50%
const GOLD_CHANCE = { normal: .4, elite: 1 };

const SLOTS = [
  { id: 'main', name: '주무기' }, { id: 'off', name: '보조 손' },
  { id: 'head', name: '투구' }, { id: 'chest', name: '상의' }, { id: 'hands', name: '장갑' }, { id: 'feet', name: '장화' }, { id: 'cloak', name: '망토' },
  { id: 'ring1', name: '반지' }, { id: 'ring2', name: '반지' }, { id: 'neck', name: '목걸이' }, { id: 'relic', name: '유물' },
];

// kind: how the weapon attacks. reach = 사거리 + .6 (from the shoulder to the tip)
const BASES = {
  // ── 새 장비 150종 (종류별 10개, 지역 0~7에 고루) ──
  wpn_dg_n01: {"name": "이끼 송곳", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "min": 5, "max": 8, "interval": 0.19, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "stiletto", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_dg_001", "desc": "가늘고 긴 송곳날이에요. 갑옷 틈을 잘 찔러요."},
  wpn_dg_n02: {"name": "물결 단검", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "min": 5, "max": 8, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kris", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_dg_001", "desc": "날이 뱀처럼 굽이쳐요. 상처가 잘 아물지 않아요."},
  wpn_dg_n03: {"name": "갈대 낫칼", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 1, "min": 6, "max": 10, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kukri", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_dg_001", "desc": "앞으로 휜 날로 덤불을 베던 칼이에요."},
  wpn_dg_n04: {"name": "물안개 송곳", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 1, "min": 6, "max": 10, "interval": 0.19, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "stiletto", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_dg_001", "desc": "늪 안개처럼 희뿌연 날이에요."},
  wpn_dg_n05: {"name": "약탈자 굽은칼", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 2, "min": 7, "max": 11, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kris", "blade": [200, 150, 120], "grip": [96, 62, 44], "guard": [180, 110, 60], "icon": "wpn_dg_001", "desc": "약탈자가 허리춤에 차던 굽은 칼이에요."},
  wpn_dg_n06: {"name": "얼음 가시", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 3, "min": 8, "max": 14, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kukri", "blade": [200, 232, 250], "grip": [120, 130, 150], "guard": [150, 190, 220], "icon": "wpn_dg_001", "desc": "얼음을 갈아 만든 가시예요. 찔린 자리가 얼얼해요."},
  wpn_dg_n07: {"name": "기사 비수", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 4, "min": 9, "max": 14, "interval": 0.19, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "stiletto", "blade": [214, 222, 240], "grip": [70, 70, 82], "guard": [200, 180, 110], "icon": "wpn_dg_001", "desc": "기사가 마지막 일격에 쓰던 비수예요."},
  wpn_dg_n08: {"name": "흑요석 물결칼", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 5, "min": 10, "max": 17, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kris", "blade": [90, 70, 110], "grip": [50, 40, 36], "guard": [200, 90, 50], "icon": "wpn_dg_001", "desc": "흑요석을 쪼개 물결 모양으로 세웠어요."},
  wpn_dg_n09: {"name": "번개 송곳", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 6, "min": 11, "max": 18, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kukri", "blade": [170, 200, 250], "grip": [60, 66, 90], "guard": [220, 200, 120], "icon": "wpn_dg_001", "desc": "끝에 늘 정전기가 튀어요."},
  wpn_dg_n10: {"name": "별가루 단검", "type": "짧은검", "slot": "main", "hands": 1, "req": 1, "offOk": true, "region": 7, "min": 13, "max": 21, "interval": 0.2, "range": 1.1, "stat": "민첩", "kb": 0.2, "hs": 0.04, "groggy": 2, "kind": "stab", "form": "kris", "blade": [200, 170, 255], "grip": [60, 46, 90], "guard": [210, 180, 255], "icon": "wpn_dg_001", "desc": "깨진 별 조각을 박은 단검이에요."},
  wpn_1h_n01: {"name": "나루 곡도", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "min": 10, "max": 14, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "saber", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_1h_001", "desc": "살짝 휜 날의 뱃사람 칼이에요."},
  wpn_1h_n02: {"name": "숲지기 넓은검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "min": 11, "max": 15, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "broad", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_1h_001", "desc": "폭이 넓어 막기에도 좋아요."},
  wpn_1h_n03: {"name": "반딧불 세검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 1, "min": 12, "max": 17, "interval": 0.28, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "rapier", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_1h_001", "desc": "가늘고 가벼워 빠르게 찔러요."},
  wpn_1h_n04: {"name": "늪 사공 곡도", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 1, "min": 13, "max": 18, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "saber", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_1h_001", "desc": "노 대신 휘두르던 굽은 칼이에요."},
  wpn_1h_n05: {"name": "협곡 넓은검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 2, "min": 14, "max": 20, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "broad", "blade": [200, 150, 120], "grip": [96, 62, 44], "guard": [180, 110, 60], "icon": "wpn_1h_001", "desc": "붉은 모래에 갈아 낸 두꺼운 날이에요."},
  wpn_1h_n06: {"name": "서리 세검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 3, "min": 17, "max": 24, "interval": 0.28, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "rapier", "blade": [200, 232, 250], "grip": [120, 130, 150], "guard": [150, 190, 220], "icon": "wpn_1h_001", "desc": "바늘처럼 가는 얼음빛 칼이에요."},
  wpn_1h_n07: {"name": "성채 곡도", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 4, "min": 18, "max": 24, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "saber", "blade": [214, 222, 240], "grip": [70, 70, 82], "guard": [200, 180, 110], "icon": "wpn_1h_001", "desc": "성채 기병이 말 위에서 쓰던 칼이에요."},
  wpn_1h_n08: {"name": "잿빛 넓은검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 5, "min": 21, "max": 29, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "broad", "blade": [90, 70, 110], "grip": [50, 40, 36], "guard": [200, 90, 50], "icon": "wpn_1h_001", "desc": "화산재 속에서 벼린 검이에요."},
  wpn_1h_n09: {"name": "폭풍 세검", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 6, "min": 22, "max": 31, "interval": 0.28, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "rapier", "blade": [170, 200, 250], "grip": [60, 66, 90], "guard": [220, 200, 120], "icon": "wpn_1h_001", "desc": "휘두를 때 바람 소리가 나요."},
  wpn_1h_n10: {"name": "별빛 곡도", "type": "한손검", "slot": "main", "hands": 1, "req": 1, "region": 7, "min": 27, "max": 37, "interval": 0.3, "range": 1.4, "stat": "힘+민첩", "kb": 0.4, "hs": 0.06, "groggy": 4, "kind": "slash", "form": "saber", "blade": [200, 170, 255], "grip": [60, 46, 90], "guard": [210, 180, 255], "icon": "wpn_1h_001", "desc": "날을 따라 별빛이 흘러요."},
  wpn_2h_n01: {"name": "나무꾼 큰칼", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "min": 20, "max": 28, "interval": 0.55, "range": 1.7, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "falchion", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_2h_001", "desc": "끝이 넓어지는 무거운 칼이에요."},
  wpn_2h_n02: {"name": "숲 수호 대검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "min": 21, "max": 30, "interval": 0.59, "range": 2.0, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "zwei", "blade": [176, 180, 188], "grip": [110, 80, 52], "guard": [150, 120, 70], "icon": "wpn_2h_001", "desc": "긴 가드가 달린 의식용 대검이에요."},
  wpn_2h_n03: {"name": "늪 백정칼", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 24, "max": 34, "interval": 0.55, "range": 1.7, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "falchion", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_2h_001", "desc": "갈대를 한 번에 쳐내던 큰 칼이에요."},
  wpn_2h_n04: {"name": "안개 장검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 25, "max": 36, "interval": 0.59, "range": 2.0, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "zwei", "blade": [168, 214, 204], "grip": [96, 104, 80], "guard": [120, 140, 136], "icon": "wpn_2h_001", "desc": "안개를 가르는 긴 양손검이에요."},
  wpn_2h_n05: {"name": "약탈 대도", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 28, "max": 39, "interval": 0.55, "range": 1.7, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "falchion", "blade": [200, 150, 120], "grip": [96, 62, 44], "guard": [180, 110, 60], "icon": "wpn_2h_001", "desc": "약탈자 두목의 커다란 칼이에요."},
  wpn_2h_n06: {"name": "눈사태 대검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 34, "max": 47, "interval": 0.59, "range": 2.0, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "zwei", "blade": [200, 232, 250], "grip": [120, 130, 150], "guard": [150, 190, 220], "icon": "wpn_2h_001", "desc": "한 번 휘두르면 눈이 쏟아지는 듯해요."},
  wpn_2h_n07: {"name": "성주 근위 대검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 35, "max": 49, "interval": 0.55, "range": 1.7, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "falchion", "blade": [214, 222, 240], "grip": [70, 70, 82], "guard": [200, 180, 110], "icon": "wpn_2h_001", "desc": "빈 왕좌를 지키던 근위병의 검이에요."},
  wpn_2h_n08: {"name": "용암 큰칼", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 41, "max": 58, "interval": 0.59, "range": 2.0, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "zwei", "blade": [90, 70, 110], "grip": [50, 40, 36], "guard": [200, 90, 50], "icon": "wpn_2h_001", "desc": "날 끝이 아직도 붉게 달아 있어요."},
  wpn_2h_n09: {"name": "천둥 대검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 44, "max": 62, "interval": 0.55, "range": 1.7, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "falchion", "blade": [170, 200, 250], "grip": [60, 66, 90], "guard": [220, 200, 120], "icon": "wpn_2h_001", "desc": "부딪칠 때마다 우르릉 울려요."},
  wpn_2h_n10: {"name": "틈새 대검", "type": "양손검", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 53, "max": 74, "interval": 0.59, "range": 2.0, "stat": "힘", "kb": 0.7, "hs": 0.09, "groggy": 8, "kind": "cleave", "form": "zwei", "blade": [200, 170, 255], "grip": [60, 46, 90], "guard": [210, 180, 255], "icon": "wpn_2h_001", "desc": "별 사이 틈을 벤다는 검이에요."},
  wpn_mc_n01: {"name": "가시 몽둥이", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "min": 20, "max": 28, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "morning", "shaft": [110, 80, 52], "head": [176, 180, 188], "icon": "wpn_mc_001", "desc": "쇠못을 잔뜩 박은 몽둥이예요."},
  wpn_mc_n02: {"name": "목수 쇠망치", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "min": 21, "max": 29, "interval": 0.6, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "hammer", "shaft": [110, 80, 52], "head": [176, 180, 188], "icon": "wpn_mc_002", "desc": "집 짓던 망치를 무기로 바꿨어요."},
  wpn_mc_n03: {"name": "나루 양날도끼", "type": "도끼", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 24, "max": 34, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "double", "shaft": [96, 104, 80], "head": [168, 214, 204], "axe": true, "icon": "wpn_ax_001", "desc": "양쪽에 날이 선 도끼예요."},
  wpn_mc_n04: {"name": "늪지 가시철퇴", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 25, "max": 35, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "morning", "shaft": [96, 104, 80], "head": [168, 214, 204], "icon": "wpn_mc_001", "desc": "이끼 낀 가시 공이 달렸어요."},
  wpn_mc_n05: {"name": "갑충 전쟁망치", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 28, "max": 39, "interval": 0.6, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "hammer", "shaft": [96, 62, 44], "head": [200, 150, 120], "icon": "wpn_mc_002", "desc": "갑충 등딱지를 깨려고 만든 망치예요."},
  wpn_mc_n06: {"name": "서리 양날도끼", "type": "도끼", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 34, "max": 48, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "double", "shaft": [120, 130, 150], "head": [200, 232, 250], "axe": true, "icon": "wpn_ax_001", "desc": "양날에 서리가 맺혀 있어요."},
  wpn_mc_n07: {"name": "성채 가시철퇴", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 34, "max": 49, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "morning", "shaft": [70, 70, 82], "head": [214, 222, 240], "icon": "wpn_mc_001", "desc": "성문을 부수던 철퇴예요."},
  wpn_mc_n08: {"name": "흑요석 망치", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 41, "max": 57, "interval": 0.6, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "hammer", "shaft": [50, 40, 36], "head": [90, 70, 110], "icon": "wpn_mc_002", "desc": "검은 유리 덩어리를 자루에 박았어요."},
  wpn_mc_n09: {"name": "폭풍 양날도끼", "type": "도끼", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 43, "max": 62, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "double", "shaft": [60, 66, 90], "head": [170, 200, 250], "axe": true, "icon": "wpn_ax_001", "desc": "휘두를 때 번개가 튀어요."},
  wpn_mc_n10: {"name": "별똥 철퇴", "type": "둔기", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 52, "max": 74, "interval": 0.56, "range": 2.6, "stat": "힘", "kb": 1.0, "hs": 0.1, "groggy": 12, "kind": "smash", "form": "morning", "shaft": [60, 46, 90], "head": [200, 170, 255], "icon": "wpn_mc_001", "desc": "떨어진 별똥을 깎아 만든 철퇴예요."},
  wpn_sp_n01: {"name": "갈대 언월도", "type": "창", "slot": "main", "hands": 2, "req": 1, "min": 12, "max": 17, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "glaive", "blade": [176, 180, 188], "shaft": [110, 80, 52], "icon": "wpn_sp_001", "desc": "넓게 휜 날을 긴 자루에 달았어요."},
  wpn_sp_n02: {"name": "개울 삼지창", "type": "창", "slot": "main", "hands": 2, "req": 1, "min": 13, "max": 18, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "trident", "blade": [176, 180, 188], "shaft": [110, 80, 52], "icon": "wpn_sp_001", "desc": "물고기 잡던 세 갈래 창이에요."},
  wpn_sp_n03: {"name": "숲지기 미늘창", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 14, "max": 20, "interval": 0.41, "range": 3.4, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "halberd", "blade": [168, 214, 204], "shaft": [96, 104, 80], "icon": "wpn_sp_001", "desc": "도끼날과 창끝이 함께 달렸어요."},
  wpn_sp_n04: {"name": "늪 언월도", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 15, "max": 22, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "glaive", "blade": [168, 214, 204], "shaft": [96, 104, 80], "icon": "wpn_sp_001", "desc": "안개 속에서 크게 휘두르는 창이에요."},
  wpn_sp_n05: {"name": "협곡 삼지창", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 17, "max": 24, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "trident", "blade": [200, 150, 120], "shaft": [96, 62, 44], "icon": "wpn_sp_001", "desc": "붉은 쇠로 벼린 삼지창이에요."},
  wpn_sp_n06: {"name": "빙벽 미늘창", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 20, "max": 29, "interval": 0.41, "range": 3.4, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "halberd", "blade": [200, 232, 250], "shaft": [120, 130, 150], "icon": "wpn_sp_001", "desc": "얼음벽을 찍어 오르던 미늘창이에요."},
  wpn_sp_n07: {"name": "성채 언월도", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 21, "max": 30, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "glaive", "blade": [214, 222, 240], "shaft": [70, 70, 82], "icon": "wpn_sp_001", "desc": "성벽 위 파수꾼의 무기예요."},
  wpn_sp_n08: {"name": "용암 삼지창", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 25, "max": 35, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "trident", "blade": [90, 70, 110], "shaft": [50, 40, 36], "icon": "wpn_sp_001", "desc": "끝이 붉게 달아 있어요."},
  wpn_sp_n09: {"name": "피뢰 미늘창", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 26, "max": 37, "interval": 0.41, "range": 3.4, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "halberd", "blade": [170, 200, 250], "shaft": [60, 66, 90], "icon": "wpn_sp_001", "desc": "번개를 끌어들이는 쇠창이에요."},
  wpn_sp_n10: {"name": "별자리 언월도", "type": "창", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 32, "max": 45, "interval": 0.38, "range": 3.1, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "thrust", "form": "glaive", "blade": [200, 170, 255], "shaft": [60, 46, 90], "icon": "wpn_sp_001", "desc": "날에 별자리가 새겨져 있어요."},
  wpn_st_n01: {"name": "반딧불 수정 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "min": 10, "max": 15, "interval": 0.46, "range": 7.0, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crystal", "shaft": [110, 80, 52], "orb": [255, 170, 90], "icon": "wpn_st_001", "desc": "끝에 길쭉한 수정이 솟아 있어요."},
  wpn_st_n02: {"name": "양치기 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "min": 11, "max": 16, "interval": 0.46, "range": 7.0, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crook", "shaft": [110, 80, 52], "orb": [255, 170, 90], "icon": "wpn_st_001", "desc": "끝이 둥글게 말린 지팡이예요."},
  wpn_st_n03: {"name": "등불 고리 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 12, "max": 18, "interval": 0.46, "range": 7.05, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "ring", "shaft": [96, 104, 80], "orb": [150, 220, 255], "icon": "wpn_st_001", "desc": "구슬 둘레를 쇠고리가 감싸요."},
  wpn_st_n04: {"name": "안개 수정 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 13, "max": 19, "interval": 0.46, "range": 7.05, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crystal", "shaft": [96, 104, 80], "orb": [150, 220, 255], "icon": "wpn_st_001", "desc": "물빛 수정이 얹혀 있어요."},
  wpn_st_n05: {"name": "협곡 굽은 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 14, "max": 21, "interval": 0.46, "range": 7.1, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crook", "shaft": [96, 62, 44], "orb": [255, 110, 60], "icon": "wpn_st_001", "desc": "붉은 나무를 구부려 만들었어요."},
  wpn_st_n06: {"name": "서리 고리 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 17, "max": 25, "interval": 0.46, "range": 7.15, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "ring", "shaft": [120, 130, 150], "orb": [210, 240, 255], "icon": "wpn_st_001", "desc": "얼음 고리가 천천히 돌아요."},
  wpn_st_n07: {"name": "성채 수정 홀", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 18, "max": 26, "interval": 0.46, "range": 7.2, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crystal", "shaft": [70, 70, 82], "orb": [255, 230, 140], "icon": "wpn_st_001", "desc": "기사단 마법사의 홀이에요."},
  wpn_st_n08: {"name": "재의 굽은 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 21, "max": 31, "interval": 0.46, "range": 7.25, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crook", "shaft": [50, 40, 36], "orb": [255, 80, 40], "icon": "wpn_st_001", "desc": "불에 그을린 끝이 말려 있어요."},
  wpn_st_n09: {"name": "폭풍 고리 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 22, "max": 33, "interval": 0.46, "range": 7.3, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "ring", "shaft": [60, 66, 90], "orb": [160, 200, 255], "icon": "wpn_st_001", "desc": "고리 사이로 번개가 오가요."},
  wpn_st_n10: {"name": "별 수정 지팡이", "type": "지팡이", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 27, "max": 40, "interval": 0.46, "range": 7.35, "stat": "의지", "kb": 0.3, "hs": 0.04, "groggy": 4, "kind": "staff", "form": "crystal", "shaft": [60, 46, 90], "orb": [220, 160, 255], "icon": "wpn_st_001", "desc": "별 조각이 꼭대기에 떠 있어요."},
  wpn_bw_n01: {"name": "이끼 굽은활", "type": "활", "slot": "main", "hands": 2, "req": 1, "min": 11, "max": 16, "interval": 0.4, "range": 9.0, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "recurve", "limb": [150, 120, 70], "string": [230, 220, 196], "icon": "wpn_bw_002", "desc": "양끝이 바깥으로 휜 짧은 활이에요."},
  wpn_bw_n02: {"name": "숲 사냥 장궁", "type": "활", "slot": "main", "hands": 2, "req": 1, "min": 12, "max": 17, "interval": 0.43, "range": 9.3, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "long", "limb": [110, 80, 52], "string": [230, 220, 196], "icon": "wpn_bw_001", "desc": "키만 한 긴 활이에요."},
  wpn_bw_n03: {"name": "갈대 굽은활", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 13, "max": 19, "interval": 0.4, "range": 9.05, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "recurve", "limb": [96, 104, 80], "string": [230, 220, 196], "icon": "wpn_bw_002", "desc": "갈대를 묶어 만든 가벼운 활이에요."},
  wpn_bw_n04: {"name": "늪지 장궁", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 14, "max": 20, "interval": 0.43, "range": 9.35, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "long", "limb": [120, 140, 136], "string": [230, 220, 196], "icon": "wpn_bw_001", "desc": "젖어도 휘지 않는 긴 활이에요."},
  wpn_bw_n05: {"name": "약탈자 굽은활", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 15, "max": 22, "interval": 0.4, "range": 9.1, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "recurve", "limb": [96, 62, 44], "string": [230, 220, 196], "icon": "wpn_bw_002", "desc": "말 위에서 쏘던 짧은 활이에요."},
  wpn_bw_n06: {"name": "설원 장궁", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 19, "max": 27, "interval": 0.43, "range": 9.45, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "long", "limb": [120, 130, 150], "string": [230, 220, 196], "icon": "wpn_bw_001", "desc": "눈잣나무로 만든 긴 활이에요."},
  wpn_bw_n07: {"name": "성채 굽은활", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 19, "max": 28, "interval": 0.4, "range": 9.2, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "recurve", "limb": [200, 180, 110], "string": [230, 220, 196], "icon": "wpn_bw_002", "desc": "성벽 궁수의 활이에요."},
  wpn_bw_n08: {"name": "재나무 장궁", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 23, "max": 33, "interval": 0.43, "range": 9.55, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "long", "limb": [50, 40, 36], "string": [255, 80, 40], "icon": "wpn_bw_001", "desc": "타다 남은 나무로 만든 활이에요."},
  wpn_bw_n09: {"name": "폭풍 굽은활", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 24, "max": 35, "interval": 0.4, "range": 9.3, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "recurve", "limb": [60, 66, 90], "string": [160, 200, 255], "icon": "wpn_bw_002", "desc": "시위를 당기면 바람이 일어요."},
  wpn_bw_n10: {"name": "별빛 장궁", "type": "활", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 29, "max": 42, "interval": 0.43, "range": 9.65, "stat": "민첩", "kb": 0.2, "hs": 0.03, "groggy": 3, "kind": "shoot", "form": "long", "limb": [210, 180, 255], "string": [220, 160, 255], "icon": "wpn_bw_001", "desc": "시위가 희미하게 빛나요."},
  // ── 권갑 (12/1, 격투): 두 손에 끼는 한 쌍. 맨손과 같은 격투 숙련도·스킬, 주먹 3연타·모아 치면 돌려차기 ──
  wpn_fs_n01: {"name": "참나무 너클", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "min": 8, "max": 12, "interval": 0.27, "range": 0.9, "stat": "힘+민첩", "kb": 0.35, "hs": 0.05, "groggy": 3, "kind": "fist", "form": "knuckle", "blade": [176, 180, 188], "grip": [110, 80, 52], "icon": "wpn_1h_001", "desc": "손가락 넷에 끼우는 쇠고리예요. 주먹이 단단해져요."},
  wpn_fs_n02: {"name": "늪 갈퀴손", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 10, "max": 14, "interval": 0.26, "range": 1.0, "stat": "힘+민첩", "kb": 0.25, "hs": 0.04, "groggy": 2, "kind": "fist", "form": "claw", "blade": [168, 214, 204], "grip": [96, 104, 80], "icon": "wpn_1h_001", "desc": "세 갈래 갈고리 날이 손등에서 뻗어 나와요. 조금 더 멀리 닿아요."},
  wpn_fs_n03: {"name": "물안개 손싸개", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 1, "min": 11, "max": 15, "interval": 0.26, "range": 0.9, "stat": "힘+민첩", "kb": 0.35, "hs": 0.05, "groggy": 3, "kind": "fist", "form": "cestus", "blade": [168, 214, 204], "grip": [96, 104, 80], "icon": "wpn_1h_001", "desc": "늪 안개에 바랜 천을 감고 쇠 징을 박았어요."},
  wpn_fs_n04: {"name": "협곡 쇠주먹", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 2, "min": 13, "max": 19, "interval": 0.29, "range": 0.9, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "fist", "form": "gauntlet", "blade": [200, 150, 120], "grip": [96, 62, 44], "icon": "wpn_1h_001", "desc": "주먹 전체를 감싼 무거운 쇠 장갑이에요. 느리지만 묵직해요."},
  wpn_fs_n05: {"name": "서리 너클", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 3, "min": 15, "max": 21, "interval": 0.27, "range": 0.9, "stat": "힘+민첩", "kb": 0.35, "hs": 0.05, "groggy": 3, "kind": "fist", "form": "knuckle", "blade": [200, 232, 250], "grip": [120, 130, 150], "icon": "wpn_1h_001", "imp": {"cold": 5}, "desc": "고원의 얼음을 깎아 만든 듯 차가운 쇠고리예요."},
  wpn_fs_n06: {"name": "성채 철권", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 4, "min": 17, "max": 24, "interval": 0.29, "range": 0.9, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "fist", "form": "gauntlet", "blade": [214, 222, 240], "grip": [70, 70, 82], "icon": "wpn_1h_001", "desc": "성채 수비대 맨손 격투 교관의 쇠 장갑이에요."},
  wpn_fs_n07: {"name": "잿불 갈퀴손", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 5, "min": 19, "max": 26, "interval": 0.26, "range": 1.0, "stat": "힘+민첩", "kb": 0.25, "hs": 0.04, "groggy": 2, "kind": "fist", "form": "claw", "blade": [220, 110, 60], "grip": [50, 40, 36], "icon": "wpn_1h_001", "imp": {"fire": 6}, "desc": "날 끝이 늘 벌겋게 달아 있어요."},
  wpn_fs_n08: {"name": "폭풍 손싸개", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 6, "min": 21, "max": 29, "interval": 0.26, "range": 0.9, "stat": "힘+민첩", "kb": 0.35, "hs": 0.05, "groggy": 3, "kind": "fist", "form": "cestus", "blade": [170, 200, 250], "grip": [60, 66, 90], "icon": "wpn_1h_001", "imp": {"light": 6}, "desc": "감은 천 사이로 번개가 튀어요."},
  wpn_fs_n09: {"name": "별빛 철권", "type": "권갑", "slot": "main", "hands": 2, "req": 1, "region": 7, "min": 25, "max": 35, "interval": 0.29, "range": 0.9, "stat": "힘+민첩", "kb": 0.5, "hs": 0.06, "groggy": 5, "kind": "fist", "form": "gauntlet", "blade": [200, 170, 255], "grip": [60, 46, 90], "icon": "wpn_1h_001", "desc": "별빛 틈에서 떨어진 쇠로 두드린 장갑이에요."},
  arm_hd_n01: { mat: 'cloth', name: '사냥꾼 모자', type: '투구', slot: 'head', req: 1, armor: 5, hp: 10, color: [80, 106, 54], color2: [124, 86, 54], capFeather: [190, 84, 50], icon: 'arm_hd_001',
    desc: '이끼빛 펠트로 지은 뾰족한 사냥꾼 모자예요. 가죽 띠에 꿩 꼬리깃을 길게 꽂아, 걸을 때마다 깃 끝이 까딱거려요.' },
  arm_hd_n02: { mat: 'cloth', name: '숲 두건', type: '투구', slot: 'head', req: 1, armor: 5, hp: 10, color: [84, 98, 56], color2: [56, 66, 38], leafy: [104, 150, 60], imp: { crit: 1 }, icon: 'arm_hd_001',
    desc: '이끼 빛 천 두건에 생잎과 잔가지를 촘촘히 꽂아 꿰맸어요. 덤불 속에 웅크리면 사냥감이 숲인 줄 알아요.' },
  arm_hd_n03: { mat: 'leather', name: '늪지 챙모자', type: '투구', slot: 'head', req: 1, region: 1, armor: 6, hp: 12, color: [76, 92, 70], color2: [168, 140, 76], wideBrim: [112, 128, 88], gnatNet: [74, 82, 74], dragonfly: [70, 190, 180], icon: 'arm_hd_001',
    desc: '챙이 넓게 처진 늪빛 가죽 모자예요. 챙 끝에 모기 그물을 늘어뜨렸고, 갈대 띠엔 청둥오리 깃을 꽂았어요. 챙에 앉아 쉬던 잠자리가 가끔 머리 둘레를 한 바퀴 돌아요.' },
  arm_hd_n04: {"mat": "mail", "name": "사슬 두건", "type": "투구", "slot": "head", "req": 1, "region": 1, "armor": 7, "hp": 13, "color": [140, 144, 150], "color2": [100, 104, 110], "icon": "arm_hd_001", "desc": "쇠고리를 촘촘히 엮어 머리부터 어깨까지 덮는 두건이에요. 얼굴 둘레엔 가죽 테를 댔어요."},
  arm_hd_n05: {"mat": "plate", "name": "협곡 반투구", "type": "투구", "slot": "head", "req": 1, "region": 2, "armor": 8, "hp": 16, "color": [170, 90, 60], "color2": [130, 50, 20], "tails": [222, 62, 44], "icon": "arm_hd_001", "desc": "붉은 쇠로 두드린 반투구예요. 협곡 약탈자처럼 이마에 붉은 천을 둘렀어요."},
  arm_hd_n06: { mat: 'fur', name: '곰털 모자', type: '투구', slot: 'head', req: 1, region: 3, armor: 12, hp: 23, color: [120, 88, 60], color2: [84, 58, 40], bearHead: [176, 138, 100], imp: { crit: 2 }, icon: 'arm_hd_001',
    desc: '서리 고원 갈색곰의 머리 가죽을 통째로 지은 털모자예요. 이마 위로 곰 주둥이와 까만 코, 정수리엔 둥근 귀 둘이 솟았고, 양옆 귀덮개는 끈으로 턱 밑에 묶었어요.' },
  arm_hd_n07: {"mat": "plate", "name": "성채 기사 투구", "type": "투구", "slot": "head", "req": 1, "region": 4, "armor": 13, "hp": 26, "color": [180, 186, 200], "color2": [214, 176, 92], "horns": [214, 186, 132], "icon": "arm_hd_001", "desc": "금 테를 두른 성채 기사의 통투구예요. 양옆으로 큰 뿔이 휘어 있어요."},
  arm_hd_n08: {"mat": "plate", "name": "흑요석 가면투구", "type": "투구", "slot": "head", "req": 1, "region": 5, "armor": 16, "hp": 33, "color": [60, 50, 70], "color2": [20, 10, 30], "shards": [84, 64, 112], "icon": "arm_hd_001", "desc": "흑요석을 깎아 얼굴까지 덮은 투구예요. 눈 틈과 금 간 자리로 용암 빛이 새고, 머리 위엔 검은 유리 조각이 왕관처럼 솟았어요."},
  arm_hd_n09: {"mat": "mail", "name": "폭풍 사슬관", "type": "투구", "slot": "head", "req": 1, "region": 6, "armor": 18, "hp": 36, "color": [120, 140, 180], "color2": [80, 100, 140], "wings": [226, 232, 244], "icon": "arm_hd_001", "desc": "사슬 두건 위에 번개 끝 테를 얹고 양옆에 폭풍새 날개를 단 투구예요. 바람이 불면 날개깃이 떨려요."},
  arm_hd_n10: { mat: 'cloth', name: '별빛 두건', type: '투구', slot: 'head', req: 1, region: 7, armor: 22, hp: 44, color: [56, 44, 108], color2: [200, 204, 226], peak: 1, hoodStars: [214, 220, 246], imp: { crit: 3 }, icon: 'arm_hd_001',
    desc: '밤하늘 빛 두건에 은실로 별을 수놓았어요. 별이 하나씩 반짝이고, 뒤로 뾰족하게 늘어진 끝엔 작은 금별이 달랑거려요. 그늘진 얼굴 속에서 눈빛만 푸르게 비쳐요.' },   // 마법사 틈 (12/12)
  arm_ch_n01: { mat: 'cloth', name: '나그네 웃옷', type: '상의', slot: 'chest', req: 1, armor: 9, hp: 20, color: [86, 110, 56], color2: [62, 80, 42], stripe: [76, 98, 50], tabard: false, cowl: [72, 86, 48], quiver: [156, 104, 62], fletch: [206, 60, 48], icon: 'arm_ch_001',
    desc: '먼 길을 걷는 사냥꾼의 이끼빛 웃옷이에요. 어깨엔 접어 내린 두건, 등엔 붉은 깃 화살이 가득 꽂힌 가죽 화살통을 비스듬히 멨어요.' },
  arm_ch_n02: {"mat": "leather", "name": "덧댄 가죽옷", "type": "상의", "slot": "chest", "req": 1, "armor": 9, "hp": 21, "color": [96, 66, 48], "color2": [58, 40, 32], "stripe": [78, 54, 40], "tabard": false, "knives": [206, 212, 224], "icon": "arm_ch_001", "desc": "몸에 꼭 맞게 지은 짙은 가죽옷이에요. 해진 자리마다 가죽을 덧대 꿰맸고, 가슴을 비스듬히 가로지른 띠에 던지는 칼 넷을 꽂았어요."},
  arm_ch_n03: {"mat": "cloth", "name": "갈대 도롱이", "type": "상의", "slot": "chest", "req": 1, "region": 1, "armor": 11, "hp": 25, "color": [160, 150, 90], "color2": [120, 110, 50], "icon": "arm_ch_001", "desc": "마른 갈대를 겹겹이 엮어 어깨부터 늘어뜨린 도롱이예요. 안개비가 갈대를 타고 흘러내려요."},
  arm_ch_n04: { mat: 'leather', name: '늪 사공 조끼', type: '상의', slot: 'chest', req: 1, region: 1, armor: 12, hp: 26, color: [116, 78, 50], color2: [58, 40, 30], stripe: [96, 64, 42], tabard: false, scarf: [150, 72, 46], rope: [196, 164, 100], imp: { regen: 1 }, icon: 'arm_ch_001',
    desc: '소매 없는 가죽 조끼를 앞섶 끈으로 성글게 엮어 입었어요. 목엔 녹빛 수건, 어깨엔 배를 매는 밧줄 타래와 쇠갈고리를 걸쳤어요.' },
  arm_ch_n05: {"mat": "mail", "name": "협곡 비늘갑옷", "type": "상의", "slot": "chest", "req": 1, "region": 2, "armor": 14, "hp": 32, "color": [170, 100, 70], "color2": [130, 60, 30], "stripe": [146, 84, 56], "tabard": false, "sash": [222, 62, 44], "icon": "arm_ch_001", "desc": "붉은 쇠 비늘을 겹겹이 단 갑옷이에요. 허리엔 붉은 천을 매요."},
  arm_ch_n06: { mat: 'fur', name: '설원 털조끼', type: '상의', slot: 'chest', req: 1, region: 3, armor: 21, hp: 46, color: [150, 108, 72], color2: [110, 76, 50], stripe: [138, 98, 64], tabard: false, knitSleeve: [62, 82, 120], furTrim: [244, 240, 230], antler: [206, 186, 150], icon: 'arm_ch_001',
    desc: '설원 양의 털가죽을 뒤집어 지은 조끼예요. 겉은 무두질한 갈색 가죽이고, 진동·앞섶·단마다 흰 양털이 북슬북슬 비어져 나와요. 사슴뿔 단추로 여몄고, 안에는 흰 눈꽃 띠를 두른 쪽빛 털실 셔츠를 받쳐 입었어요.' },
  arm_ch_n07: {"mat": "plate", "name": "성채 판금 흉갑", "type": "상의", "slot": "chest", "req": 1, "region": 4, "armor": 23, "hp": 52, "color": [190, 196, 210], "color2": [150, 156, 170], "stripe": [158, 164, 178], "tabard": false, "emblem": [240, 200, 92], "spikes": [206, 212, 226], "icon": "arm_ch_001", "desc": "가운데 능선이 선 은빛 판금 흉갑이에요. 가슴엔 금 왕관 문장, 어깨받이엔 뿔 가시가 솟아 있어요."},
  arm_ch_n08: {"mat": "plate", "name": "용암 판금갑", "type": "상의", "slot": "chest", "req": 1, "region": 5, "armor": 29, "hp": 65, "color": [80, 56, 56], "color2": [46, 30, 34], "stripe": [64, 44, 46], "tabard": false, "lava": [255, 124, 40], "spikes": [84, 64, 112], "imp": {"regen": 2}, "icon": "arm_ch_001", "desc": "용암에 담금질한 검붉은 판금갑이에요. 갈라진 틈으로 아직 용암 빛이 일렁이고, 어깨엔 흑요석 가시가 박혀 있어요."},
  arm_ch_n09: {"mat": "mail", "name": "피뢰 사슬옷", "type": "상의", "slot": "chest", "req": 1, "region": 6, "armor": 32, "hp": 72, "color": [110, 130, 170], "color2": [70, 90, 130], "stripe": [96, 114, 150], "tabard": false, "emblem": [240, 200, 92], "spire": [176, 186, 206], "icon": "arm_ch_001", "desc": "등에 높은 피뢰침을 세운 사슬옷이에요. 첨탑에 떨어지던 번개가 피뢰침 끝에서 늘 탁탁 튀어요."},
  arm_ch_n10: { mat: 'cloth', name: '별무늬 법복', type: '상의', slot: 'chest', req: 1, region: 7, armor: 40, hp: 88, color: [58, 44, 110], color2: [36, 28, 74], stripe: [50, 38, 96], tabard: false, robeTrim: [196, 200, 222], bell: 1, beltC: [180, 184, 206], legsC: [40, 32, 72], robeStars: [214, 220, 246], icon: 'arm_ch_001',
    desc: '깊은 보랏빛 법복에 은실로 네 갈래 별을 수놓았어요. 앞섶과 단엔 은 테를 둘렀고, 수놓은 별이 하나씩 차례로 반짝여요.' },   // 마법사 틈 (12/12)
  arm_gl_n01: { mat: 'leather', name: '사냥꾼 손싸개', type: '장갑', slot: 'hands', req: 1, armor: 3, hp: 5, color: [116, 80, 52], color2: [70, 46, 32], armGuard: [164, 120, 74], icon: 'arm_gl_001',
    desc: '시위 당기는 손가락엔 세 손가락 깍지를 덧대고, 활 쥐는 왼팔엔 끈으로 엇갈려 엮은 두꺼운 가죽 팔보호대를 찼어요. 보호대엔 잎 무늬를 새겼어요.' },
  arm_gl_n02: {"mat": "cloth", "name": "천 손목띠", "type": "장갑", "slot": "hands", "req": 1, "armor": 3, "hp": 5, "color": [204, 190, 156], "color2": [120, 100, 66], "icon": "arm_gl_001", "desc": "손바닥과 손목에 무명천을 친친 감은 손목띠예요. 주먹을 쥐어도 손가락이 자유로워요."},
  arm_gl_n03: { mat: 'leather', name: '늪지 장갑', type: '장갑', slot: 'hands', req: 1, region: 1, armor: 4, hp: 6, color: [58, 86, 74], color2: [36, 56, 48], reedWrap: [196, 168, 96], handLeech: [52, 34, 36], gloveDrip: [176, 220, 220], imp: { atk: 3 }, icon: 'arm_gl_001',
    desc: '기름을 먹여 물이 스미지 않는 늪빛 장갑이에요. 손목은 갈대 띠로 감았고, 손등엔 떼어 내도 또 붙는 통통한 거머리가 한 마리. 손끝에선 늘 물방울이 떨어져요.' },
  arm_gl_n04: {"mat": "mail", "name": "사슬 장갑", "type": "장갑", "slot": "hands", "req": 1, "region": 1, "armor": 4, "hp": 7, "color": [140, 144, 150], "color2": [100, 104, 110], "icon": "arm_gl_001", "desc": "손등과 손목은 사슬, 손가락은 가죽인 장갑이에요. 늪 순찰대가 흔히 껴요."},
  arm_gl_n05: { mat: 'leather', name: '약탈자 장갑', type: '장갑', slot: 'hands', req: 1, region: 2, armor: 5, hp: 8, color: [92, 46, 40], color2: [58, 30, 28], studs: [206, 122, 66], rag: [138, 40, 36], imp: { crit: 2 }, icon: 'arm_gl_001',
    desc: '붉은 협곡 약탈자들이 끼던 두툼한 검붉은 가죽 장갑이에요. 손가락 마디마다 구리 징을 박았고, 해진 손목엔 빼앗은 붉은 천을 질끈 묶었어요.' },
  arm_gl_n06: { mat: 'fur', name: '털 벙어리장갑', type: '장갑', slot: 'hands', req: 1, region: 3, armor: 7, hp: 12, color: [172, 52, 48], color2: [118, 34, 34], mittFlap: [236, 228, 214], furCuff: [232, 226, 212], imp: { atk: 5 }, icon: 'arm_gl_001',
    desc: '붉은 털실에 흰 눈꽃을 떠 넣은 벙어리장갑이에요. 손목엔 털 토시, 시위 당기는 오른손은 덮개를 뒤로 젖혀 손가락만 내놓았어요.' },
  arm_gl_n07: {"mat": "plate", "name": "기사 건틀릿", "type": "장갑", "slot": "hands", "req": 1, "region": 4, "armor": 8, "hp": 13, "color": [190, 196, 210], "color2": [150, 156, 170], "icon": "arm_gl_001", "desc": "마디마다 가시가 솟은 기사 건틀릿이에요. 손목 덮개에 금 왕관을 새겼어요."},
  arm_gl_n08: {"mat": "plate", "name": "흑요석 건틀릿", "type": "장갑", "slot": "hands", "req": 1, "region": 5, "armor": 10, "hp": 16, "color": [60, 50, 70], "color2": [20, 10, 30], "icon": "arm_gl_001", "desc": "흑요석 판을 마디마다 댄 건틀릿이에요. 주먹엔 깨진 유리 가시가 서 있고, 판 사이로 용암 빛이 비쳐요."},
  arm_gl_n09: {"mat": "mail", "name": "폭풍 장갑", "type": "장갑", "slot": "hands", "req": 1, "region": 6, "armor": 11, "hp": 18, "color": [120, 140, 180], "color2": [80, 100, 140], "sparks": [200, 236, 255], "imp": {"atk": 8}, "icon": "arm_gl_001", "desc": "사슬 손등에 쇠 손목을 댄 장갑이에요. 주먹을 쥐면 손가락 사이로 번개가 튀어요."},
  arm_gl_n10: { mat: 'cloth', name: '별실 장갑', type: '장갑', slot: 'hands', req: 1, region: 7, armor: 13, hp: 22, color: [140, 110, 200], color2: [44, 36, 90], silkCuff: [200, 204, 226], starThread: [214, 220, 246], icon: 'arm_gl_001',
    desc: '보랏빛 비단 장갑의 손등에 은실로 별자리를 놓았어요. 왼손 검지 끝에서 별실이 길게 풀려나와 바람에 나부끼고, 실 끝엔 작은 금별이 반짝여요.' },   // 마법사 틈 (12/12)
  arm_bt_n01: { mat: 'leather', name: '길잡이 장화', type: '장화', slot: 'feet', req: 1, armor: 3, hp: 5, color: [124, 86, 54], color2: [80, 56, 36], bootCuff: [168, 140, 100], bootLace: [214, 198, 156], steps: 'sprig', imp: { move: 2 }, icon: 'arm_bt_001',
    desc: '무릎까지 오는 부드러운 사슴 가죽 장화예요. 양털 접단에 풀싹을 꽂았고, 이 장화로 걸은 자리마다 풀싹이 돋아나 돌아오는 길을 알려 줘요.' },
  arm_bt_n02: {"mat": "cloth", "name": "짚신", "type": "장화", "slot": "feet", "req": 1, "armor": 3, "hp": 5, "color": [180, 160, 110], "color2": [140, 120, 70], "icon": "arm_bt_001", "desc": "볏짚을 꼬아 삼은 짚신이에요. 발목에 끈을 감아 매요."},
  arm_bt_n03: { mat: 'leather', name: '늪 걷개 장화', type: '장화', slot: 'feet', req: 1, region: 1, armor: 4, hp: 6, color: [62, 80, 66], color2: [36, 50, 40], snowshoe: [176, 150, 86], steps: 'wade', icon: 'arm_bt_001',
    desc: '무릎까지 오는 번들거리는 늪 장화 밑에 갈대를 엮은 넓은 덧신을 묶었어요. 물웅덩이도 빠지지 않고 걸어, 밟는 자리마다 물결이 둥글게 퍼져요.' },
  arm_bt_n04: { mat: 'leather', name: '갈대 장화', type: '장화', slot: 'feet', req: 1, region: 1, armor: 4, hp: 7, color: [168, 146, 84], color2: [120, 100, 54], wraps: [176, 152, 88], wrapTie: [110, 76, 48], reedTips: [176, 184, 88], steps: 'wet', imp: { move: 2 }, icon: 'arm_bt_001',
    desc: '마른 갈대 줄기를 장화 둘레에 세워 노끈으로 칭칭 감았어요. 무릎 위로 삐죽 솟은 갈대 끝과 부들 이삭이 걸음마다 흔들리고, 젖은 발자국이 남아요.' },
  arm_bt_n05: { mat: 'leather', name: '모래 장화', type: '장화', slot: 'feet', req: 1, region: 2, armor: 5, hp: 8, color: [150, 114, 76], color2: [98, 70, 46], wraps: [196, 166, 116], sandfall: [222, 188, 128], steps: 'dust', imp: { move: 3 }, icon: 'arm_bt_001',
    desc: '부드러운 모래빛 가죽 장화예요. 정강이를 천으로 감고 끈을 엇갈려 맸지만, 걸을 때마다 장화 목에서 모래가 조금씩 흘러내려요.' },
  arm_bt_n06: { mat: 'fur', name: '눈길 장화', type: '장화', slot: 'feet', req: 1, region: 3, armor: 7, hp: 12, color: [146, 112, 82], color2: [100, 74, 52], mukluk: [238, 234, 224], beadBand: [[184, 52, 46], [70, 176, 166]], steps: 'deep', icon: 'arm_bt_001',
    desc: '순록 가죽에 흰 털을 덧댄 무릎까지 오는 눈길 장화예요. 발목엔 붉은·청록 구슬띠를 두르고 끈 끝 털방울이 걸을 때마다 달랑거려요. 깊은 눈길에 발자국이 푹푹 남아요.' },
  arm_bt_n07: {"mat": "plate", "name": "기사 철장화", "type": "장화", "slot": "feet", "req": 1, "region": 4, "armor": 8, "hp": 13, "color": [180, 186, 200], "color2": [140, 146, 160], "imp": {"move": 4}, "icon": "arm_bt_001", "desc": "골 진 날개를 단 무릎 덮개와 바깥으로 뾰족한 발끝의 기사 철장화예요."},
  arm_bt_n08: {"mat": "plate", "name": "재 밟는 장화", "type": "장화", "slot": "feet", "steps": "ember", "light": {"c": [255, 120, 40], "r": 1.8, "k": 0.45}, "req": 1, "region": 5, "armor": 10, "hp": 16, "color": [70, 56, 56], "color2": [255, 120, 40], "icon": "arm_bt_001", "desc": "뜨거운 재를 밟아도 끄떡없는 두꺼운 현무암 장화예요. 밑창 틈마다 불씨가 남아 걸을 때마다 빛나요."},
  arm_bt_n09: {"mat": "mail", "name": "폭풍 장화", "type": "장화", "slot": "feet", "steps": "spark", "req": 1, "region": 6, "armor": 11, "hp": 18, "color": [110, 130, 170], "color2": [70, 90, 130], "wings": [226, 232, 244], "icon": "arm_bt_001", "desc": "정강이를 쇠로 덮고 발목에 작은 폭풍새 날개를 단 장화예요. 발걸음이 바람처럼 가벼워요."},
  arm_bt_n10: { mat: 'cloth', name: '별걸음 신', type: '장화', slot: 'feet', req: 1, region: 7, armor: 13, hp: 22, color: [56, 44, 108], color2: [200, 204, 226], slipper: 1, curlToe: [255, 214, 110], toeStar: [255, 226, 130], steps: 'starstep', imp: { move: 5 }, icon: 'arm_bt_001',
    desc: '깊은 보랏빛 천 신이에요. 말려 올라간 코끝엔 금빛 별이 반짝이고, 디딘 자리마다 별이 떠서 앞 발자국 별과 은실로 이어져 별자리가 돼요.' },   // 마법사 틈 (12/12)
  // ── 망토 (12/4): 장비 칸 '망토'. 갑옷과 달리 끼면 등 뒤에 그대로 보여요 (cloak: 모양·무늬, game.js CLOAK_STYLE). 등급이 오르면 테두리·수·문장·빛이 붙어요 ──
  arm_ck_n01: {"mat": "cloth", "name": "나그네 망토", "type": "망토", "slot": "cloak", "cloak": "cape", "req": 1, "armor": 3, "hp": 6, "color": [128, 92, 60], "color2": [86, 58, 36], "imp": {"move": 2}, "icon": "arm_ck_001", "desc": "먼 길을 걷던 나그네의 갈색 망토예요. 비바람을 막아 주고 걸음이 조금 가벼워져요."},
  arm_ck_n02: {"mat": "cloth", "name": "어깨 망토", "type": "망토", "slot": "cloak", "cloak": "mantle", "req": 1, "armor": 3, "hp": 5, "color": [150, 64, 52], "color2": [196, 160, 96], "imp": {"gold": 6}, "icon": "arm_ck_001", "desc": "어깨만 덮는 짧은 망토예요. 등불 나루 상인들이 즐겨 걸쳐요."},
  arm_ck_n03: {"mat": "cloth", "name": "이끼잎 망토", "type": "망토", "slot": "cloak", "cloak": "leaf", "req": 1, "armor": 4, "hp": 6, "color": [70, 104, 52], "color2": [44, 66, 34], "imp": {"regen": 1}, "icon": "arm_ck_001", "desc": "이끼 낀 잎을 비늘처럼 겹쳐 엮은 망토예요. 숲에 서 있으면 잘 보이지 않고, 걸을 때마다 묵은 잎이 한 장씩 떨어져 흩날려요."},
  arm_ck_n04: { mat: 'leather', name: '늪 사공 비옷', type: '망토', slot: 'cloak', cloak: 'rain', req: 1, region: 1, armor: 4, hp: 7, color: [44, 74, 64], color2: [176, 136, 84], imp: { res_cold: 8 }, icon: 'arm_ck_001',
    desc: '기름을 먹여 번들거리는 종 모양 비옷이에요. 투구를 안 쓰면 깊은 두건을 머리에 덮어쓰고, 걸을 때마다 단에서 빗물이 똑똑 떨어져요.' },
  arm_ck_n05: { mat: 'cloth', name: '안개 넝마 망토', type: '망토', slot: 'cloak', cloak: 'tattered', req: 1, region: 1, armor: 4, hp: 6, color: [104, 122, 108], color2: [74, 86, 80], imp: { move: 3 }, icon: 'arm_ck_001',
    desc: '늪 안개에 삭아 끝이 갈가리 찢어진 망토예요. 구멍 숭숭 난 자락 끝이 안개로 풀려, 걸으면 옅은 안개가 뒤로 흩어져요.' },
  arm_ck_n06: { mat: 'cloth', name: '모래바람 두건 망토', type: '망토', slot: 'cloak', cloak: 'sandhood', req: 1, region: 2, armor: 5, hp: 8, color: [176, 142, 96], color2: [132, 46, 38], imp: { res_fire: 8 }, icon: 'arm_ck_001',
    desc: '두건이 달린 모래빛 망토예요. 두건을 쓰면 얼굴 가리개가 코와 입을 덮고, 걸을 때마다 단에서 모래바람이 뒤로 흩날려요.' },
  arm_ck_n07: { mat: 'leather', name: '약탈자 붉은 망토', type: '망토', slot: 'cloak', cloak: 'raider', req: 1, region: 2, armor: 5, hp: 8, color: [124, 34, 32], color2: [58, 22, 22], imp: { crit: 2 }, icon: 'arm_ck_001',
    desc: '협곡 약탈자 두목이 걸치던 검붉은 망토예요. 어깨엔 검은 늑대 털을 두르고 등에는 세 줄 발톱 자국을 칠했어요. 끝자락은 칼에 베여 너덜너덜해요.' },
  arm_ck_n08: { mat: 'fur', name: '설원 털망토', type: '망토', slot: 'cloak', cloak: 'snowpelt', req: 1, region: 3, armor: 7, hp: 12, color: [228, 230, 236], color2: [128, 136, 152], imp: { res_cold: 14 }, icon: 'arm_ck_001',
    desc: '서리 늑대의 흰 털가죽을 통째로 두른 긴 망토예요. 등줄기엔 잿빛 털이 짙게 흐르고 목둘레엔 두툼한 털깃을 둘렀어요. 걸으면 털에 앉은 눈이 포슬포슬 떨어져요.' },
  arm_ck_n09: {"mat": "cloth", "name": "기사단 망토", "type": "망토", "slot": "cloak", "cloak": "royal", "req": 1, "region": 4, "armor": 8, "hp": 13, "color": [44, 62, 134], "color2": [214, 180, 92], "imp": {"res_light": 12}, "icon": "arm_ck_001", "desc": "성채 기사단의 문장이 수놓인 남색 망토예요. 금실 테두리가 아직도 빛나요."},
  arm_ck_n10: { mat: 'cloth', name: '잿불 망토', type: '망토', slot: 'cloak', cloak: 'ember', req: 1, region: 5, armor: 10, hp: 16, color: [58, 48, 50], color2: [255, 120, 40], imp: { res_fire: 18 }, icon: 'arm_ck_001',
    desc: '화산재에 그을린 검은 망토에 검붉은 깃을 달았어요. 타다 만 들쭉날쭉한 단을 따라 잿불이 꺼지지 않고, 걸으면 단에서 불티가 튀어 올라요.' },   // 마법사 화산 (12/12)
  arm_ck_n11: {"mat": "cloth", "name": "폭풍깃 망토", "type": "망토", "slot": "cloak", "cloak": "stormfeather", "req": 1, "region": 6, "armor": 11, "hp": 18, "color": [66, 82, 118], "color2": [206, 236, 255], "imp": {"move": 6}, "icon": "arm_ck_001", "desc": "폭풍 첨탑 천둥새들의 깃을 겹겹이 엮은 망토예요. 목둘레엔 끝이 금빛인 긴 깃을 세웠고, 바람을 받으면 깃이 일어서며 깃 사이로 번개가 번쩍 지나가요."},
  arm_ck_n12: { mat: 'cloth', name: '별밤 망토', type: '망토', slot: 'cloak', cloak: 'starnight', req: 1, region: 7, armor: 13, hp: 22, color: [40, 30, 76], color2: [170, 128, 250], imp: { res_fire: 8, res_cold: 8, res_light: 8 }, icon: 'arm_ck_001',
    desc: '밤하늘을 오려 낸 듯한 망토예요. 천 속으로 은하수와 별이 천천히 흘러가고, 가장자리는 보랏빛으로 타요. 걸으면 단에서 별가루가 떨어져요.' },   // 마법사 틈 (12/12)
  shd_n01: {"name": "둥근 판자 방패", "type": "방패", "slot": "off", "req": 1, "armor": 5, "block": 15, "color": [140, 108, 70], "color2": [90, 58, 20], "form": "round", "icon": "shd_001", "desc": "둥근 판자 방패. 가볍고 빨리 들어요."},
  shd_n02: {"name": "연 방패", "type": "방패", "slot": "off", "req": 1, "armor": 5, "block": 15, "color": [150, 60, 50], "color2": [100, 10, 0], "form": "kite", "icon": "shd_001", "desc": "연 방패. 아래가 뾰족해 다리까지 가려요."},
  shd_n03: {"name": "늪 거북 방패", "type": "방패", "slot": "off", "req": 1, "region": 1, "armor": 6, "block": 17, "color": [80, 100, 70], "color2": [30, 50, 20], "form": "round", "icon": "shd_001", "desc": "늪 거북 방패. 가볍고 빨리 들어요."},
  shd_n04: {"name": "갈대 엮은 방패", "type": "방패", "slot": "off", "req": 1, "region": 1, "armor": 6, "block": 20, "color": [170, 150, 90], "color2": [120, 100, 40], "form": "tower", "icon": "shd_001", "desc": "갈대 엮은 방패. 크고 무거워 잘 막아요."},
  shd_n05: {"name": "협곡 연 방패", "type": "방패", "slot": "off", "req": 1, "region": 2, "armor": 8, "block": 19, "color": [170, 90, 60], "color2": [120, 40, 10], "form": "kite", "icon": "shd_001", "desc": "협곡 연 방패. 아래가 뾰족해 다리까지 가려요."},
  shd_n06: {"name": "빙판 큰방패", "type": "방패", "slot": "off", "req": 1, "region": 3, "armor": 11, "block": 24, "color": [170, 210, 240], "color2": [120, 160, 190], "form": "tower", "icon": "shd_001", "desc": "빙판 큰방패. 크고 무거워 잘 막아요."},
  shd_n07: {"name": "성채 문장 방패", "type": "방패", "slot": "off", "req": 1, "region": 4, "armor": 13, "block": 23, "color": [120, 120, 170], "color2": [70, 70, 120], "form": "kite", "icon": "shd_001", "desc": "성채 문장 방패. 아래가 뾰족해 다리까지 가려요."},
  shd_n08: {"name": "흑요석 방패", "type": "방패", "slot": "off", "req": 1, "region": 5, "armor": 16, "block": 25, "color": [60, 50, 70], "color2": [10, 0, 20], "form": "round", "icon": "shd_001", "desc": "흑요석 방패. 가볍고 빨리 들어요."},
  shd_n09: {"name": "폭풍 큰방패", "type": "방패", "slot": "off", "req": 1, "region": 6, "armor": 18, "block": 30, "color": [100, 120, 170], "color2": [50, 70, 120], "form": "tower", "icon": "shd_001", "desc": "폭풍 큰방패. 크고 무거워 잘 막아요."},
  shd_n10: {"name": "별자리 방패", "type": "방패", "slot": "off", "req": 1, "region": 7, "armor": 21, "block": 29, "color": [90, 70, 150], "color2": [40, 20, 100], "form": "kite", "icon": "shd_001", "desc": "별자리 방패. 아래가 뾰족해 다리까지 가려요."},
  acc_rg_n01: {"name": "은 고리", "type": "반지", "slot": "ring", "req": 1, "accent": [222, 226, 236], "imp": {"hp": 10}, "icon": "acc_rg_001", "desc": "이끼 숲에서 주운 반지이에요."},
  acc_rg_n02: { name: '송진 반지', type: '반지', slot: 'ring', req: 1, accent: [224, 154, 52], resin: [255, 170, 60], imp: { crit: 2 }, icon: 'acc_rg_001',
    desc: '나무 가락지에 소나무 송진 덩어리를 물렸어요. 호박빛 송진 속엔 작은 날벌레가 갇혀 있고, 손이 따뜻해지면 송진이 한 방울씩 맺혀 떨어져요.' },
  acc_rg_n03: { name: '물방울 반지', type: '반지', slot: 'ring', req: 1, region: 1, accent: [120, 200, 230], dropRing: [120, 200, 236], imp: { res_cold: 10 }, icon: 'acc_rg_001',
    desc: '은 가락지에 맑은 물방울 보석을 세웠어요. 끼고 있으면 손 위에 물방울 하나가 떠서 흔들리고, 가끔 똑 떨어져 발밑에 물결이 번져요.' },   // 마법사 늪 (12/12)
  acc_rg_n04: {"name": "갈대 매듭 반지", "type": "반지", "slot": "ring", "req": 1, "region": 1, "imp": {"onkill": 1}, "accent": [196, 178, 112], "icon": "acc_rg_001", "desc": "마른 갈대 줄기를 꼬아 매듭지은 반지예요. 매듭 사이에 작은 물빛 구슬을 끼웠어요."},
  acc_rg_n05: { name: '모래알 반지', type: '반지', slot: 'ring', req: 1, region: 2, accent: [230, 170, 84], sandGrain: [230, 192, 126], imp: { fire: 8 }, icon: 'acc_rg_001',
    desc: '구리 가락지에 붉은 협곡 모래를 가둔 호박 구슬을 물렸어요. 손을 움직이면 구슬 틈으로 모래알이 졸졸 흘러내려요.' },
  acc_rg_n06: { name: '얼음 눈 반지', type: '반지', slot: 'ring', req: 1, region: 3, accent: [150, 214, 255], iceEye: [120, 200, 255], imp: { cold: 11 }, icon: 'acc_rg_001',
    desc: '은 가락지에 얼음 속에 잠든 눈동자를 박았어요. 끼고 있으면 손 위에 얼음 눈이 떠서 두리번거리다 가끔 깜빡여요.' },   // 마법사 서리 (12/12)
  acc_rg_n07: {"name": "기사의 인장", "type": "반지", "slot": "ring", "req": 1, "region": 4, "imp": {"atk": 14}, "accent": [222, 180, 84], "icon": "acc_rg_001", "desc": "남색 칠보 방패에 금 왕관을 얹은 성채 기사의 인장 반지예요."},
  acc_rg_n08: { name: '불씨 고리', type: '반지', slot: 'ring', req: 1, region: 5, accent: [255, 120, 40], fireHoop: [255, 120, 40], imp: { fire: 20 }, icon: 'acc_rg_001',
    desc: '검게 그을린 쇠 가락지예요. 끼고 있으면 손 위에 불꽃 고리가 떠서 맴돌고, 고리를 타고 불씨 셋이 빙글빙글 돌아요.' },   // 마법사 화산 (12/12)
  acc_rg_n09: { name: '천둥 고리', type: '반지', slot: 'ring', req: 1, region: 6, accent: [130, 200, 255], boltRing: [130, 200, 255], imp: { light: 22 }, icon: 'acc_rg_001',
    desc: '번개 무늬를 새긴 구리 가락지에 푸른 번개 돌을 박았어요. 끼고 있으면 손에서 푸른 불꽃이 튀고, 가끔 손 위로 갈래 번개가 번쩍 솟아요.' },   // 마법사 폭풍 (12/12)
  acc_rg_n10: { name: '별 고리', type: '반지', slot: 'ring', req: 1, region: 7, accent: [255, 220, 120], starRing: [255, 220, 120], imp: { crit: 10, hp: 50 }, icon: 'acc_rg_001',
    desc: '은 가락지 위에 별 모양으로 깎은 금빛 보석을 세웠어요. 왼손 위에 다섯 갈래 별이 떠서 천천히 돌고, 작은 별 둘이 둘레를 맴돌아요.' },   // 마법사 틈 (12/12)
  acc_nk_n01: {"name": "도토리 목걸이", "type": "목걸이", "slot": "neck", "req": 1, "imp": {"hp": 12}, "accent": [150, 100, 54], "beads": [[150, 100, 54], [96, 70, 44]], "icon": "acc_nk_001", "desc": "굵은 도토리를 삼끈에 꿰어 염주처럼 두른 목걸이예요. 가운데엔 가장 큰 도토리를 달았어요."},
  acc_nk_n02: { name: '송곳니 목걸이', type: '목걸이', slot: 'neck', req: 1, accent: [232, 222, 192], chain: [104, 70, 44], fangs: [236, 228, 200], imp: { atk: 5 }, icon: 'acc_nk_001',
    desc: '가죽끈에 늑대 송곳니 다섯을 크기대로 꿰어 가슴에 늘어뜨렸어요. 사이사이 나무 구슬, 가운데는 무리 우두머리의 가장 큰 송곳니예요.' },
  acc_nk_n03: { name: '조개 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 1, accent: [234, 180, 140], shellNeck: [234, 180, 140], imp: { res_cold: 12 }, icon: 'acc_nk_001',
    desc: '갈대 노끈에 작은 소라를 꿰고, 가운데 큰 가리비 조개와 흰 진주를 매달았어요. 진주가 가끔 물빛으로 반짝여요.' },   // 마법사 늪 (12/12)
  acc_nk_n04: {"name": "안개 구슬 목걸이", "type": "목걸이", "slot": "neck", "req": 1, "region": 1, "imp": {"regen": 1}, "accent": [176, 214, 206], "beads": [[176, 214, 206], [118, 150, 146]], "icon": "acc_nk_001", "desc": "안개처럼 뿌연 물빛 구슬을 꿴 염주 목걸이예요. 가운데 구슬 속에서 안개가 천천히 돌아요."},
  acc_nk_n05: { name: '모래시계 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 2, accent: [214, 170, 90], chain: [96, 66, 44], hourglass: [236, 196, 120], imp: { move: 4 }, icon: 'acc_nk_001',
    desc: '놋쇠 틀에 끼운 작은 모래시계 목걸이예요. 모래가 다 떨어지면 저절로 휙 뒤집혀요.' },
  acc_nk_n06: { name: '서리 이빨 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 3, accent: [170, 220, 250], frostFang: [190, 230, 255], imp: { res_cold: 22 }, icon: 'acc_nk_001',
    desc: '가죽끈에 서리 늑대의 송곳니를 꿰고, 가운데 얼음처럼 비치는 큰 송곳니를 매달았어요. 송곳니 끝에 서리가 반짝여요.' },   // 마법사 서리 (12/12)
  acc_nk_n07: {"name": "성채 훈장", "type": "목걸이", "slot": "neck", "req": 1, "region": 4, "imp": {"res_light": 22}, "accent": [200, 206, 220], "chain": [44, 62, 134], "icon": "acc_nk_001", "desc": "은 십자 가운데 금 번개를 새긴 성채 훈장이에요. 번개 맞은 탑을 지킨 기사에게 줬어요."},
  acc_nk_n08: {"name": "흑요석 목걸이", "type": "목걸이", "slot": "neck", "req": 1, "region": 5, "imp": {"res_fire": 32}, "accent": [255, 128, 48], "chain": [56, 46, 64], "icon": "acc_nk_001", "desc": "쇠줄로 감은 뾰족한 흑요석 조각이에요. 가운데 금 간 자리에서 용암 빛이 새어 나와요."},
  acc_nk_n09: { name: '피뢰 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 6, accent: [204, 116, 56], chain: [176, 104, 56], rodNeck: [204, 116, 56], imp: { res_light: 35 }, icon: 'acc_nk_001',
    desc: '구리 사슬에 끝이 뾰족한 구리 피뢰침을 매달고 몸통엔 구리 줄을 감았어요. 폭풍 속에선 번개가 끝에 내려앉아 번쩍여요.' },   // 마법사 폭풍 (12/12)
  acc_nk_n10: { name: '별무리 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 7, accent: [255, 220, 120], chain: [200, 204, 222], starCluster: [255, 220, 120], imp: { res_fire: 20, res_cold: 20, res_light: 20 }, icon: 'acc_nk_001',
    desc: '가는 은사슬에 별 보석 다섯을 줄지어 매달았어요. 가운데 금별이 가장 크고, 별들이 하나씩 차례로 반짝여요.' },   // 마법사 틈 (12/12)
  acc_rl_n01: {"name": "이끼 낀 조약돌", "type": "유물", "slot": "relic", "req": 1, "imp": {"regen": 1}, "accent": [110, 140, 70], "pebble": [132, 136, 128], "icon": "acc_rl_001", "desc": "물가에서 주운 둥근 조약돌이에요. 반쯤 이끼에 덮였고, 쥐고 있으면 마음이 가라앉아요."},
  acc_rl_n02: { name: '여우 꼬리', type: '유물', slot: 'relic', req: 1, accent: [224, 120, 48], foxTail: [214, 108, 44], imp: { move: 3 }, icon: 'acc_rl_001',
    desc: '붉은 여우의 탐스러운 꼬리예요. 왼허리에 매달면 끝의 흰 털이 걸음마다 살랑살랑 흔들려요.' },
  acc_rl_n03: { name: '개구리 피리', type: '유물', slot: 'relic', req: 1, region: 1, accent: [140, 146, 66], frogFlute: [124, 170, 62], imp: { onkill: 1 }, icon: 'acc_rl_001',
    desc: '늪 진흙을 구워 개구리 모양으로 빚은 오카리나예요. 허리에 매달면 가끔 저절로 개굴 하고 울려 음표가 떠올라요.' },   // 마법사 늪 (12/12)
  acc_rl_n04: { name: '젖은 지도 조각', type: '유물', slot: 'relic', req: 1, region: 1, accent: [190, 172, 128], map: [168, 150, 108], imp: { crit: 2 }, icon: 'acc_rl_001',
    desc: '늪에서 건진 찢어진 지도 쪽지예요. 번진 잉크 사이로 점선 길과 붉은 X가 아직 보여요. 둘둘 말아 허리에 꽂고 다녀요.' },
  acc_rl_n05: { name: '녹슨 나침반', type: '유물', slot: 'relic', req: 1, region: 2, accent: [176, 100, 60], compass: [176, 100, 60], imp: { move: 6 }, icon: 'acc_rl_001',
    desc: '녹이 슨 구리 나침반이에요. 뚜껑을 열어 허리에 매달면, 발밑에 붉은 바늘이 떠서 다음 길 쪽을 가리켜요.' },
  acc_rl_n06: { name: '얼어붙은 깃털', type: '유물', slot: 'relic', req: 1, region: 3, accent: [170, 220, 250], frozenFeather: [170, 220, 250], imp: { cold: 13 }, icon: 'acc_rl_001',
    desc: '서리 고원 눈보라에 꽁꽁 얼어붙은 흰 올빼미 깃털이에요. 얼음 속에 갇힌 깃이 비쳐 보이고, 허리에 매달면 서늘한 김이 아래로 흘러내려요.' },
  acc_rl_n07: {"name": "깨진 왕관 조각", "type": "유물", "slot": "relic", "req": 1, "region": 4, "imp": {"atk": 18}, "accent": [230, 190, 90], "icon": "acc_rl_001", "desc": "빈 왕좌의 방에서 나온 금 왕관의 깨진 테예요. 보석 셋이 아직 박혀 있어요."},
  acc_rl_n08: { name: '식지 않는 숯', type: '유물', slot: 'relic', req: 1, region: 5, accent: [255, 110, 36], coalCage: [255, 110, 36], imp: { fire: 24 }, icon: 'acc_rl_001',
    desc: '검은 쇠 우리 속에 가둔 숯덩이예요. 몇 해가 지나도 식지 않고 숨 쉬듯 빨갛게 달아올라요. 허리에 매달면 우리 틈으로 불빛이 새고 불티가 튀어요.' },   // 마법사 화산 (12/12)
  acc_rl_n09: { name: '병 속의 번개', type: '유물', slot: 'relic', req: 1, region: 6, accent: [130, 200, 255], boltBottle: [130, 200, 255], imp: { light: 26 }, icon: 'acc_rl_001',
    desc: '폭풍 첨탑 꼭대기에서 번개를 붙잡아 코르크로 막은 둥근 유리병이에요. 왼허리에 매달면 병 속에서 갈래 번개가 쉴 새 없이 번쩍여요.' },   // 마법사 폭풍 (12/12)
  acc_rl_n10: { name: '떨어진 별 부스러기', type: '유물', slot: 'relic', req: 1, region: 7, accent: [255, 220, 120], starShards: [255, 214, 110], imp: { atk: 20, crit: 8 }, icon: 'acc_rl_001',
    desc: '하늘에서 떨어져 부서진 별의 금빛 조각 셋이에요. 왼어깨 곁에 떠서 천천히 맴돌며 저마다 빙글 돌고, 별가루를 흘려요.' },   // 마법사 틈 (12/12)
  wpn_dg_001: { name: '갈대 단검', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, min: 5, max: 8, interval: .20, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 2, kind: 'stab',
    desc: '갈대 끈을 감은 사냥꾼의 단검이에요. 보조 손에 하나 더 들면 한 번에 두 손으로 찔러요.' },
  wpn_1h_001: { name: '나루 순찰검', type: '한손검', slot: 'main', hands: 1, req: 1, min: 10, max: 14, interval: .30, range: 1.4, stat: '힘+민첩', kb: .4, hs: .06, groggy: 4, kind: 'slash',
    desc: '등불 나루 경비대가 쓰는 검이에요. 방패와 함께 들 수 있어요.' },
  wpn_2h_001: { name: '나무꾼 대검', type: '양손검', slot: 'main', hands: 2, req: 1, min: 20, max: 28, interval: .55, range: 1.7, stat: '힘', kb: .7, hs: .09, groggy: 8, kind: 'cleave',
    desc: '도끼 대신 쓰던 넓은 칼이에요. 크게 휘둘러 여럿을 베어요.' },
  wpn_mc_001: { name: '참나무 몽둥이', type: '둔기', slot: 'main', hands: 2, req: 1, min: 20, max: 28, interval: .56, range: 2.6, stat: '힘', kb: 1.0, hs: .10, groggy: 12, kind: 'smash',
    desc: '옹이가 박힌 참나무 몽둥이예요. 맞은 적이 멀리 날아가요.' },
  wpn_sp_001: { name: '갈대밭 창', type: '창', slot: 'main', hands: 2, req: 1, min: 12, max: 17, interval: .38, range: 3.1, stat: '힘+민첩', kb: .5, hs: .06, groggy: 5, kind: 'thrust',
    desc: '끝에 쇠촉을 단 긴 장대예요. 멀리서 먼저 찔러요.' },
  wpn_st_001: { name: '견습 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, min: 10, max: 15, interval: .46, range: 7, stat: '의지', kb: .3, hs: .04, groggy: 4, kind: 'staff', orb: [255, 150, 60],
    desc: '끝에 불씨 돌을 박은 참나무 지팡이예요. 원소 구슬을 쏘고, 법사 스킬을 써요.' },
  wpn_st_002: { name: '안개 버들 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, region: 1, min: 13, max: 19, interval: .46, range: 7.5, stat: '의지', kb: .3, hs: .04, groggy: 4, kind: 'staff', orb: [150, 220, 255], shaft: [96, 110, 84],
    desc: '늪의 버들가지를 꼬아 만든 지팡이. 끝의 물방울 돌이 차갑게 빛나요.' },
  wpn_st_003: { name: '흑요석 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, region: 2, min: 18, max: 26, interval: .5, range: 7.5, stat: '의지', kb: .35, hs: .05, groggy: 5, kind: 'staff', orb: [255, 110, 60], shaft: [70, 56, 60],
    desc: '협곡의 검은 유리를 깎아 올린 지팡이. 구슬이 더 크고 뜨거워요.' },
  wpn_st_004: { name: '서리 수정 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, region: 3, min: 24, max: 34, interval: .48, range: 8, stat: '의지', kb: .35, hs: .05, groggy: 5, kind: 'staff', orb: [200, 240, 255], shaft: [170, 200, 220],
    desc: '빙하 속에서 캔 수정을 얹은 지팡이. 번개도 얼음도 잘 받아요.' },
  wpn_fs_001: { name: '가죽 손싸개', type: '권갑', slot: 'main', hands: 2, req: 1, min: 8, max: 11, interval: .26, range: .9, stat: '힘+민첩', kb: .35, hs: .05, groggy: 3, kind: 'fist', form: 'cestus', blade: [150, 140, 120], grip: [120, 84, 52], icon: 'wpn_1h_001',
    desc: '손등에 쇠 징을 박은 가죽 손싸개예요. 두 손에 하나씩 껴요.' },
  wpn_bw_001: { name: '버들 활', type: '활', slot: 'main', hands: 2, req: 1, min: 11, max: 16, interval: .40, range: 9, stat: '민첩', kb: .2, hs: .03, groggy: 3, kind: 'shoot',
    desc: '버들가지로 만든 가벼운 활이에요. 4칸보다 멀면 약해져요.' },
  arm_hd_001: { mat: 'cloth', name: '천 두건', type: '투구', slot: 'head', req: 1, armor: 5, hp: 10, color: [96, 112, 80], color2: [62, 72, 52], mask: [44, 40, 50], peak: 1,
    desc: '이끼 빛 천 두건을 깊이 눌러쓰고, 코 밑까지 검은 복면을 올렸어요. 뾰족한 두건 끝이 등 뒤로 늘어져 걸음마다 흔들려요.' },
  arm_ch_001: { mat: 'leather', name: '누빈 조끼', type: '상의', slot: 'chest', req: 1, armor: 9, hp: 20, color: [130, 96, 60], color2: [150, 112, 74],
    desc: '천을 여러 겹 누빈 조끼예요.' },
  arm_gl_001: { mat: 'leather', name: '가죽 장갑', type: '장갑', slot: 'hands', req: 1, armor: 3, hp: 5, color: [76, 58, 48], color2: [128, 96, 66], bracer: [206, 212, 224],
    desc: '손가락 마디를 잘라 낸 짙은 가죽 장갑이에요. 손목엔 끈 두 줄을 감고, 팔뚝 바깥 칼집에 짧은 칼 하나를 숨겼어요.' },
  arm_bt_001: { mat: 'leather', name: '가죽 장화', type: '장화', slot: 'feet', req: 1, armor: 3, hp: 5, color: [80, 60, 46], color2: [124, 94, 66], bootKnife: [206, 212, 224],
    desc: '바닥을 부드러운 가죽으로 대어 발소리가 나지 않는 장화예요. 무릎 아래를 접어 내리고, 오른쪽 목에 칼 한 자루를 꽂았어요.' },
  shd_001: { name: '나무 방패', type: '방패', slot: 'off', req: 1, armor: 5, block: 15, color: [138, 106, 68], color2: [90, 90, 98],
    desc: '판자를 쇠테로 묶은 둥근 방패예요. 한손 무기와 함께 들어요.' },
  // accessories: no armour, a fixed bonus (imp) plus rolled options
  acc_rg_001: { name: '이끼 고리', type: '반지', slot: 'ring', req: 1, imp: { hp: 8 },
    desc: '마른 이끼를 꼬아 만든 고리예요. 손가락이 따뜻해져요.' },
  acc_rg_002: { name: '반딧불 반지', type: '반지', slot: 'ring', req: 1, imp: { crit: 2 }, accent: [206, 250, 110], fireflies: [206, 250, 110],
    desc: '반딧불 한 마리가 갇힌 유리알을 가는 은 가락지에 물렸어요. 밤이면 손가락 둘레로 반딧불 몇이 따라 날아요.' },
  acc_nk_001: { name: '나루 부적', type: '목걸이', slot: 'neck', req: 1, imp: { res_fire: 5, res_cold: 5, res_light: 5 }, accent: [255, 196, 96], ferryCharm: [226, 186, 84],
    desc: '등불 나루 뱃사람들이 걸고 다니는 부적이에요. 삼끈에 붉은·푸른·노란 구슬을 꿰고 가운데 작은 놋쇠 등불을 매달았어요. 등불 속 불씨가 불, 냉기, 번개를 조금씩 막아 줘요.' },
  acc_rl_001: { name: '등불 유리병', type: '유물', slot: 'relic', req: 1, imp: { regen: 1 }, accent: [255, 200, 96], bottle: [255, 200, 96],
    desc: '등불 기름이 반쯤 찬 유리병이에요. 허리에 매달면 상처가 조금씩 아물어요.' },
  acc_rl_002: { name: '큰뿔 조각', type: '유물', slot: 'relic', req: 1, accent: [228, 214, 180], imp: { atk: 6 },
    desc: '큰뿔 이끼뿔의 부러진 뿔이에요. 쥐고 있으면 힘이 솟아요.' },
  // 전사 장비 · 어디서나 (12/10): 판금·사슬, 아이콘은 32x32로 따로 그림 (AA_DRAW)
  arm_hd_w01: { mat: 'plate', name: '쇠 투구', type: '투구', slot: 'head', req: 1, armor: 6, hp: 10, color: [138, 144, 156], color2: [92, 96, 108], plume: [178, 46, 44], icon: 'arm_hd_001',
    desc: '쇠띠로 이어 붙인 둥근 투구예요. 코와 볼을 가려 주는 첫 전사의 투구예요.' },
  arm_ch_w01: { mat: 'mail', name: '사슬 셔츠', type: '상의', slot: 'chest', req: 1, armor: 10, hp: 19, color: [140, 148, 162], color2: [110, 78, 50], stripe: [112, 118, 132], tabard: false, icon: 'arm_ch_001',
    desc: '쇠고리를 하나하나 엮은 짧은 소매 사슬옷이에요. 누빈 옷 위에 껴입어요.' },
  arm_gl_w01: { mat: 'plate', name: '쇠 장갑', type: '장갑', slot: 'hands', req: 1, armor: 4, hp: 4, color: [140, 148, 162], color2: [200, 160, 80], icon: 'arm_gl_001',
    desc: '손가락 마디마다 쇠판을 댄 장갑이에요. 주먹을 쥐면 쇳소리가 나요.' },
  arm_bt_w01: { mat: 'plate', name: '쇠 정강이받이', type: '장화', slot: 'feet', req: 1, armor: 4, hp: 4, color: [140, 148, 162], color2: [110, 78, 50], icon: 'arm_bt_001',
    desc: '정강이와 무릎을 덮는 쇠판에 발등판을 겹쳐 단 장화예요.' },
  arm_ck_w01: { mat: 'cloth', name: '문장 망토', type: '망토', slot: 'cloak', cloak: 'cape', crest: 'shield', req: 1, armor: 3, hp: 6, color: [140, 38, 44], color2: [214, 172, 90], imp: { armor: 4 }, icon: 'arm_ck_001',
    desc: '등에 방패와 망치를 수놓은 붉은 모직 망토예요. 놋쇠 걸쇠로 어깨에 채워요.' },
  acc_nk_w01: { name: '쇠 인식표', type: '목걸이', slot: 'neck', req: 1, accent: [196, 202, 214], chain: [128, 134, 148], imp: { hp: 14 }, icon: 'acc_nk_001',
    desc: '구슬 사슬에 꿴 쇠패 두 장이에요. 이름과 소속이 찍혀 있어요.' },
  // 전사 장비 · 늪 구간 (12/10): 고블린 소굴(region 9)에서 고철 셋, 안개 늪(region 1)에서 순찰대 셋. 사슬 두건·사슬 장갑(arm_hd_n04·arm_gl_n04)은 아이콘만
  arm_ch_w02: { mat: 'plate', name: '고철 판금 흉갑', type: '상의', slot: 'chest', req: 1, region: 9, armor: 13, hp: 28, color: [138, 128, 118], color2: [150, 84, 44], stripe: [108, 100, 94], tabard: false, potlid: [178, 98, 50], icon: 'arm_ch_001',
    desc: '고블린들이 주워 모은 쇳조각을 대못으로 박아 이은 흉갑이에요. 한쪽 어깨엔 냄비 뚜껑을 댔어요.' },
  arm_bt_w02: { mat: 'plate', name: '고철 정강이받이', type: '장화', slot: 'feet', req: 1, region: 9, armor: 5, hp: 8, color: [128, 120, 112], color2: [150, 84, 44], icon: 'arm_bt_001',
    desc: '짝이 안 맞는 쇳조각을 밧줄로 정강이에 묶었어요. 발은 헝겊을 감은 가죽이에요.' },
  acc_rg_w02: { name: '고철 인장 반지', type: '반지', slot: 'ring', req: 1, region: 9, accent: [160, 100, 56], imp: { atk: 4 }, icon: 'acc_rg_001',
    desc: '녹슨 쇠고리에 너트를 붙여 고블린 얼굴을 찍은 인장이에요. 고블린 대장들이 서로 자랑하던 물건이에요.' },
  arm_ck_w02: { mat: 'leather', name: '늪 순찰대 망토', type: '망토', slot: 'cloak', cloak: 'oiled', crest: 'lantern', lantern: [255, 190, 84], req: 1, region: 1, armor: 4, hp: 7, color: [58, 80, 66], color2: [190, 150, 70], imp: { res_cold: 10 }, icon: 'arm_ck_001',
    desc: '두건 달린 기름천 망토예요. 목에 늪 순찰대의 등불 걸쇠를 채워요. 자락엔 늘 진흙이 묻어 있어요.' },
  acc_nk_w02: { name: '늪 순찰대 훈장', type: '목걸이', slot: 'neck', req: 1, region: 1, accent: [222, 180, 84], chain: [52, 120, 108], imp: { hp: 20 }, icon: 'acc_nk_001',
    desc: '청록 띠에 갈대 셋을 새긴 놋쇠 메달이에요. 늪 순찰을 오래 버틴 사람에게 줘요.' },
  acc_rl_w02: { name: '늪 괴물 엄니', type: '유물', slot: 'relic', req: 1, region: 1, accent: [222, 210, 170], tusk: [222, 210, 170], imp: { atk: 8 }, icon: 'acc_rl_001',
    desc: '검은물 웅덩이 괴물의 휜 엄니예요. 밑동엔 물때가 끼었고, 가죽 끈에 청록 구슬을 달았어요.' },
  // 전사 장비 · 협곡 구간 (12/10): 붉은 협곡(region 2) 넷, 검은 돛 바다(region 12) 둘. 협곡 반투구·갑충 투구·협곡 비늘갑옷(arm_hd_n05·arm_hd_003·arm_ch_n05)은 아이콘만
  arm_gl_w03: { mat: 'plate', name: '갑충 껍질 건틀릿', type: '장갑', slot: 'hands', req: 1, region: 2, armor: 6, hp: 10, color: [110, 44, 34], color2: [70, 30, 24], icon: 'arm_gl_001',
    desc: '바위 갑충의 반들한 껍질을 손가락 마디와 손등에 댄 건틀릿이에요. 손목은 껍질 마디가 겹쳐 있어요.' },
  arm_bt_w03: { mat: 'plate', name: '비늘 철장화', type: '장화', slot: 'feet', steps: 'dust', stepC: [214, 132, 96], req: 1, region: 2, armor: 6, hp: 10, color: [176, 104, 66], color2: [120, 124, 136], icon: 'arm_bt_001',
    desc: '정강이에 붉은 쇠 비늘을 겹쳐 달고 무릎과 발끝은 쇠로 덮은 장화예요.' },
  acc_rg_w03: { name: '갑충 껍질 반지', type: '반지', slot: 'ring', req: 1, region: 2, accent: [214, 74, 38], imp: { armor: 6 }, icon: 'acc_rg_001',
    desc: '갑충 껍질을 깎은 고리에 붉은 날개덮개 조각을 얹은 반지예요.' },
  acc_rl_w03: { name: '붉은등 껍질 조각', type: '유물', slot: 'relic', req: 1, region: 2, accent: [214, 74, 38], imp: { atk: 10 }, icon: 'acc_rl_001',
    desc: '붉은등의 등껍질이 깨진 조각이에요. 금 사이로 아직 불씨가 비쳐요.' },
  arm_ck_w03: { mat: 'cloth', name: '사냥선 문장 망토', type: '망토', slot: 'cloak', cloak: 'cape', crest: 'anchor', req: 1, region: 12, armor: 6, hp: 12, color: [40, 60, 104], color2: [214, 200, 160], imp: { armor: 6 }, icon: 'arm_ck_001',
    desc: '해적 사냥선 선원들이 두르는 남색 망토예요. 크림빛 네모 깃에, 등에는 닻을 수놓았어요.' },
  acc_nk_w03: { name: '사냥선 선원 훈장', type: '목걸이', slot: 'neck', req: 1, region: 12, accent: [222, 180, 84], chain: [44, 66, 120], imp: { hp: 30 }, icon: 'acc_nk_001',
    desc: '남색 띠에 놋쇠 키 바퀴를 단 훈장이에요. 검은 돛 해적선을 함께 오른 선원에게 줘요.' },
  // 전사 장비 · 오우거·화산 구간 (12/10): 잿빛 화산(region 5) 둘, 오우거 굴(region 11) 하나. 흑요석 가면투구·분화구 투구·용암 판금갑·흑요석 건틀릿·재 밟는 장화·흑요석 목걸이는 아이콘만
  arm_ck_w05: { mat: 'cloth', name: '흑요석 기사 망토', type: '망토', slot: 'cloak', cloak: 'obsidian', crest: 'volcano', req: 1, region: 5, armor: 11, hp: 18, color: [34, 28, 40], color2: [255, 120, 40], imp: { armor: 8 }, icon: 'arm_ck_001',
    desc: '화산 기사단이 두르던 검은 망토예요. 단은 불에 그을려 타들어 갔고, 등에는 불을 뿜는 화산을 수놓았어요.' },
  acc_rg_w05: { name: '흑요석 인장', type: '반지', slot: 'ring', req: 1, region: 5, accent: [255, 120, 40], imp: { atk: 18 }, icon: 'acc_rg_001',
    desc: '현무암 가락지에 흑요석 인장을 박은 반지예요. 인장에 새긴 화산 무늬로 용암 빛이 스며요.' },
  acc_rl_w05: { name: '오우거 어금니', type: '유물', slot: 'relic', req: 1, region: 11, accent: [226, 204, 146], tusk: [226, 204, 146], imp: { atk: 22 }, icon: 'acc_rl_001',
    desc: '오우거 아래턱에서 뽑은 누런 어금니예요. 주술 무늬를 새기고 굵은 밧줄과 뼈 구슬로 감았어요.' },
  // 전사 장비 · 폭풍·틈 구간 (12/10): 폭풍 첨탑(region 6) 넷. 폭풍 사슬관·피뢰 사슬옷·폭풍 장갑·폭풍 장화는 아이콘만
  arm_ck_w06: { mat: 'cloth', name: '번개 문장 망토', type: '망토', slot: 'cloak', cloak: 'storm', crest: 'bolt', req: 1, region: 6, armor: 12, hp: 20, color: [46, 58, 96], color2: [236, 204, 96], imp: { armor: 10 }, icon: 'arm_ck_001',
    desc: '폭풍 첨탑 기사단의 남빛 망토예요. 바람에 끝이 찢겨 나부끼고, 등에는 금실로 번개를 수놓았어요.' },
  acc_rg_w06: { name: '폭풍 기사 인장', type: '반지', slot: 'ring', req: 1, region: 6, accent: [236, 204, 96], imp: { atk: 22 }, icon: 'acc_rg_001',
    desc: '은가락지 양옆에 작은 날개를 달고, 남색 방패에 금 번개를 새긴 인장 반지예요.' },
  acc_nk_w06: { name: '천둥 훈장', type: '목걸이', slot: 'neck', req: 1, region: 6, accent: [236, 204, 96], chain: [58, 76, 130], imp: { hp: 40 }, icon: 'acc_nk_001',
    desc: '먹구름 빛 띠에 번개 모양 금 훈장을 단 훈장이에요. 첨탑에서 폭풍을 버틴 기사에게 줘요.' },
  acc_rl_w06: { name: '부서진 첨탑 문장', type: '유물', slot: 'relic', req: 1, region: 6, accent: [150, 200, 255], imp: { atk: 26 }, icon: 'acc_rl_001',
    desc: '무너진 폭풍 첨탑 꼭대기에 붙어 있던 쇠 문장의 조각이에요. 깨진 자리에서 아직 푸른 번개가 튀어요.' },
  // 수도사 장비 · 숲 구간 (12/10): 수행 머리띠(어디서나) 하나. 누빈 조끼·천 손목띠·짚신·나그네 망토·어깨 망토·이끼 고리·도토리 목걸이·이끼 낀 조약돌·등불 유리병은 아이콘만
  arm_hd_m01: { mat: 'cloth', name: '수행 머리띠', type: '투구', slot: 'head', req: 1, armor: 4, hp: 8, color: [196, 74, 52], color2: [236, 220, 180], tails: [196, 74, 52], leaf: [96, 150, 64], imp: { aspd: 3 }, icon: 'arm_hd_001',
    desc: '수행자들이 이마에 질끈 동여매는 붉은 무명 띠예요. 뒤로 늘어진 끝자락이 바람에 날리고, 매듭에 잎사귀 하나를 꽂았어요.' },
  // 수도사 장비 · 늪 구간 (12/10): 안개 늪(region 1) 넷. 갈대 삿갓·갈대 도롱이·갈대 매듭 반지·안개 구슬 목걸이는 아이콘만
  arm_gl_m02: { mat: 'cloth', name: '갈대 염주 손목띠', type: '장갑', slot: 'hands', req: 1, region: 1, armor: 4, hp: 7, color: [204, 190, 150], color2: [120, 104, 60], wbeads: [[190, 172, 104], [96, 136, 120]], imp: { aspd: 4 }, icon: 'arm_gl_001',
    desc: '무명 손목띠 위에 갈대 마디를 잘라 만든 염주를 감았어요. 주먹을 휘두르면 염주알이 달그락거려요.' },
  arm_bt_m02: { mat: 'cloth', name: '갈대 각반', type: '장화', slot: 'feet', steps: 'wet', req: 1, region: 1, armor: 4, hp: 7, color: [176, 164, 116], color2: [104, 90, 52], wraps: [104, 90, 52], imp: { move: 3 }, icon: 'arm_bt_001',
    desc: '정강이에 갈대 껍질을 대고 끈으로 엇갈려 감은 각반이에요. 짚신 위로 무릎 아래까지 덮어 진흙이 튀지 않아요.' },
  arm_ck_m02: { mat: 'cloth', name: '늪 순례 어깨천', type: '망토', slot: 'cloak', cloak: 'pilgrim', req: 1, region: 1, armor: 4, hp: 7, color: [106, 128, 112], color2: [196, 178, 112], imp: { regen: 1 }, icon: 'arm_ck_001',
    desc: '늪을 건너는 순례자들이 어깨에 두르는 짧은 천이에요. 단에는 갈대 술을 달고 목에는 삼끈을 감았어요.' },
  acc_rl_m02: { name: '늪 연꽃 씨앗', type: '유물', slot: 'relic', req: 1, region: 1, accent: [232, 150, 170], lotus: [118, 150, 78], imp: { regen: 2 }, icon: 'acc_rl_001',
    desc: '안개 늪 한가운데 핀 연꽃의 씨앗 송이예요. 분홍 꽃잎 몇 장이 아직 붙어 있고, 씨앗 구멍마다 물방울이 맺혀요.' },
  // 수도사 장비 · 협곡·모래 구간 (12/10): 여덟 다 새로. 붉은 협곡(region 2) 둘, 모래 바다(region 10) 여섯
  arm_hd_m03: { mat: 'leather', name: '사막 순례 삿갓', type: '투구', slot: 'head', req: 1, region: 10, armor: 7, hp: 13, color: [214, 186, 128], color2: [176, 70, 48], veil: [238, 226, 196], imp: { res_fire: 8 }, icon: 'arm_hd_001',
    desc: '모래 빛 갈대로 넓게 엮은 삿갓이에요. 붉은 끈 테를 두르고, 뒤로는 햇볕 가리개 천을 어깨까지 늘어뜨렸어요.' },
  arm_ch_m03: { mat: 'cloth', name: '사막 순례 도복', type: '상의', slot: 'chest', style: 'robe', req: 1, region: 10, armor: 13, hp: 30, color: [216, 192, 142], color2: [186, 158, 108], sash: [182, 70, 48], scarf: [240, 232, 210], imp: { res_fire: 10 }, icon: 'arm_ch_001',
    desc: '모래 바다를 건너는 순례자의 헐렁한 도복이에요. 붉은 허리 천을 넓게 두르고, 목에는 모래바람을 막는 흰 목도리를 감았어요.' },
  arm_gl_m03: { mat: 'cloth', name: '붉은 염주 손목띠', type: '장갑', slot: 'hands', req: 1, region: 2, armor: 5, hp: 8, color: [206, 170, 136], color2: [140, 84, 60], wbeads: [[196, 64, 44], [236, 164, 84]], imp: { aspd: 5 }, icon: 'arm_gl_001',
    desc: '흙빛 무명천을 감은 손목에 협곡의 붉은 돌을 깎은 염주를 두 바퀴 둘렀어요. 가운데 호박빛 구슬에 붉은 술을 달았어요.' },
  arm_bt_m03: { mat: 'cloth', name: '모래 짚신', type: '장화', slot: 'feet', steps: 'dust', req: 1, region: 10, armor: 5, hp: 8, color: [214, 190, 140], color2: [150, 110, 70], wraps: [182, 70, 48], wrapLo: 1, imp: { move: 4 }, icon: 'arm_bt_001',
    desc: '뜨거운 모래에 발이 데지 않게 바닥을 두 겹으로 삼은 짚신이에요. 발목까지 천을 감고 붉은 끈으로 묶었어요.' },
  arm_ck_m03: { mat: 'cloth', name: '사막 순례 어깨천', type: '망토', slot: 'cloak', cloak: 'dune', req: 1, region: 10, armor: 6, hp: 10, color: [222, 198, 150], color2: [182, 70, 48], imp: { res_fire: 6 }, icon: 'arm_ck_001',
    desc: '어깨와 등을 덮는 모래 빛 천이에요. 단에는 붉은 줄 두 개를 짜 넣고 술을 달았고, 목덜미엔 두건을 내려 두었어요.' },
  acc_rg_m03: { name: '모래 매듭 반지', type: '반지', slot: 'ring', req: 1, region: 10, accent: [72, 170, 160], imp: { aspd: 4 }, icon: 'acc_rg_001',
    desc: '모래 빛 끈을 세 가닥으로 땋아 매듭지은 반지예요. 매듭 사이에 오아시스 물빛 돌을 끼웠어요.' },
  acc_nk_m03: { name: '붉은 돌 염주', type: '목걸이', slot: 'neck', req: 1, region: 2, accent: [236, 164, 84], beads: [[190, 58, 40], [128, 38, 30]], imp: { atk: 8 }, icon: 'acc_nk_001',
    desc: '협곡 바닥에서 주운 붉은 돌을 둥글게 갈아 꿴 염주예요. 가운데 호박빛 큰 구슬 밑으로 붉은 술이 늘어져요.' },
  acc_rl_m03: { name: '순례자의 조롱박', type: '유물', slot: 'relic', req: 1, region: 10, accent: [214, 150, 70], gourd: [214, 150, 70], imp: { regen: 3 }, icon: 'acc_rl_001',
    desc: '물을 담아 허리에 차는 잘록한 조롱박이에요. 나무 마개를 끼우고 붉은 끈으로 묶었어요. 사막에선 이 한 모금이 목숨이에요.' },
  // 수도사 장비 · 성채·서리 구간 (12/10): 여덟 다 새로, 서리 고원(region 3). 흰 털·쪽빛 무명·얼음 구슬
  arm_hd_m04: { mat: 'fur', name: '설산 수행 머리띠', type: '투구', slot: 'head', req: 1, region: 3, armor: 9, hp: 16, color: [232, 236, 242], color2: [64, 96, 146], tails: [64, 96, 146], muffs: [232, 236, 242], flake: [196, 236, 255], imp: { res_cold: 8 }, icon: 'arm_hd_001',
    desc: '흰 털을 두툼하게 덧댄 머리띠예요. 귀까지 털로 덮고, 이마엔 녹지 않는 얼음 결정을 달았어요. 쪽빛 끝자락이 눈보라에 길게 날려요.' },
  arm_ch_m04: { mat: 'cloth', name: '털 덧댄 도복', type: '상의', slot: 'chest', style: 'coat', req: 1, region: 3, armor: 15, hp: 36, color: [70, 98, 140], color2: [52, 72, 106], stripe: [52, 72, 106], fur: [236, 238, 242], sash: [168, 52, 46], tabard: false, imp: { res_cold: 10 }, icon: 'arm_ch_001',
    desc: '쪽빛 무명을 두 겹으로 누빈 도복이에요. 깃과 소맷부리에 흰 털을 두툼하게 덧대고, 붉은 허리 천을 질끈 맸어요.' },
  arm_gl_m04: { mat: 'cloth', name: '털 손목 붕대', type: '장갑', slot: 'hands', req: 1, region: 3, armor: 6, hp: 10, color: [218, 214, 204], color2: [64, 96, 146], wfur: [236, 238, 242], imp: { aspd: 5 }, icon: 'arm_gl_001',
    desc: '언 손이 갈라지지 않게 무명 붕대를 감고, 손목엔 흰 털 토시를 끼웠어요. 쪽빛 끈으로 묶었어요.' },
  arm_bt_m04: { mat: 'cloth', name: '눈길 각반', type: '장화', slot: 'feet', steps: 'snow', req: 1, region: 3, armor: 6, hp: 10, color: [226, 230, 236], color2: [64, 96, 146], wraps: [64, 96, 146], snowshoe: [150, 108, 64], imp: { move: 5 }, icon: 'arm_bt_001',
    desc: '털 버선 위로 정강이를 쪽빛 끈으로 감은 각반이에요. 발밑엔 나뭇가지를 휘어 엮은 설피를 매달아 깊은 눈에도 빠지지 않아요.' },
  arm_ck_m04: { mat: 'fur', name: '설산 어깨 털', type: '망토', slot: 'cloak', cloak: 'pelt', req: 1, region: 3, armor: 7, hp: 12, color: [230, 234, 240], color2: [150, 160, 178], imp: { res_cold: 6 }, icon: 'arm_ck_001',
    desc: '설산 흰 표범의 털가죽을 통째로 어깨에 걸쳤어요. 앞발 두 짝이 가슴 위로 늘어지고, 등에는 잿빛 얼룩이 남아 있어요.' },
  acc_rg_m04: { name: '털실 매듭 반지', type: '반지', slot: 'ring', req: 1, region: 3, accent: [150, 214, 244], imp: { aspd: 5 }, icon: 'acc_rg_001',
    desc: '흰 털실과 쪽빛 털실을 꼬아 매듭지은 반지예요. 매듭 가운데 작은 얼음 구슬을 끼웠어요.' },
  acc_nk_m04: { name: '얼음 구슬 염주', type: '목걸이', slot: 'neck', req: 1, region: 3, accent: [214, 244, 255], beads: [[168, 220, 246], [92, 146, 200]], icy: 1, imp: { atk: 11 }, icon: 'acc_nk_001',
    desc: '설산 얼음 동굴에서 캔 얼음 구슬을 꿴 염주예요. 가운데 길쭉한 얼음 결정은 손에 쥐어도 녹지 않고 차갑게 빛나요.' },
  acc_rl_m04: { name: '얼음 속 꽃', type: '유물', slot: 'relic', req: 1, region: 3, accent: [214, 56, 72], iceflower: [178, 226, 250], imp: { regen: 4 }, icon: 'acc_rl_001',
    desc: '눈 속에 피었다가 그대로 얼어붙은 붉은 꽃이에요. 얼음 덩이를 끈에 묶어 차고 다니면 꽃잎이 아직 살아 있는 듯 붉어요.' },
  // 수도사 장비 · 오우거·화산 구간 (12/10): 여덟 다 새로. 오우거 동굴(region 11) 여섯: 뼈 구슬·온천, 잿빛 화산(region 5) 둘: 잿불
  arm_hd_m05: { mat: 'leather', name: '뼈 구슬 머리띠', type: '투구', slot: 'head', req: 1, region: 11, armor: 11, hp: 20, color: [116, 80, 52], color2: [226, 210, 170], tusks: [232, 218, 180], hbeads: [[226, 210, 170], [150, 112, 72]], tails: [116, 80, 52], imp: { atk: 10 }, icon: 'arm_hd_001',
    desc: '거수 가죽을 꼬아 만든 머리띠에 오우거 뼈를 깎은 구슬을 줄줄이 꿰었어요. 양옆에는 오우거 엄니 두 개를 뿔처럼 세워 묶었어요.' },
  arm_ch_m05: { mat: 'cloth', name: '온천 수행 도복', type: '상의', slot: 'chest', style: 'vest', req: 1, region: 11, armor: 18, hp: 44, color: [184, 168, 138], color2: [150, 132, 102], stripe: [150, 132, 102], sash: [58, 128, 124], towel: [238, 234, 222], steam: 1, tabard: false, imp: { regen: 4 }, icon: 'arm_ch_001',
    desc: '오우거 동굴 깊은 곳 온천에서 수행하는 이들의 소매 없는 삼베 도복이에요. 어깨에 흰 수건을 걸치고, 몸에서는 아직 김이 피어올라요.' },
  arm_gl_m05: { mat: 'cloth', name: '뼈 염주 손목띠', type: '장갑', slot: 'hands', req: 1, region: 11, armor: 7, hp: 12, color: [150, 112, 80], color2: [100, 70, 46], wbeads: [[226, 210, 170], [176, 140, 96]], wfang: [236, 224, 190], imp: { aspd: 6 }, icon: 'arm_gl_001',
    desc: '가죽 끈을 감은 손목에 뼈 구슬을 두 바퀴 둘렀어요. 매듭에는 오우거 송곳니 하나를 매달아, 주먹을 뻗을 때마다 흔들려요.' },
  arm_bt_m05: { mat: 'cloth', name: '잿불 각반', type: '장화', slot: 'feet', steps: 'ember', req: 1, region: 5, armor: 7, hp: 12, color: [58, 52, 54], color2: [36, 32, 34], wraps: [86, 74, 70], embers: [255, 138, 46], imp: { move: 5 }, icon: 'arm_bt_001',
    desc: '화산 재에 그을린 검은 천을 정강이에 감은 각반이에요. 감은 틈마다 잿불이 박혀 걸을 때마다 붉게 숨 쉬고, 불티가 발목에서 튀어 올라요.' },
  arm_ck_m05: { mat: 'cloth', name: '잿빛 수행 어깨천', type: '망토', slot: 'cloak', cloak: 'cinder', req: 1, region: 5, armor: 9, hp: 15, color: [104, 98, 98], color2: [255, 132, 44], imp: { res_fire: 10 }, icon: 'arm_ck_001',
    desc: '화산 둘레를 도는 수행자의 잿빛 어깨천이에요. 단이 타들어 가며 아직 잿불이 남아 있고, 불티가 흩날려요.' },
  acc_rg_m05: { name: '뼈 매듭 반지', type: '반지', slot: 'ring', req: 1, region: 11, accent: [226, 210, 170], imp: { aspd: 6 }, icon: 'acc_rg_001',
    desc: '가죽 끈 세 가닥을 땋아 고리를 만들고, 매듭에 뼈 구슬 하나를 꿰었어요.' },
  acc_nk_m05: { name: '뼈 염주', type: '목걸이', slot: 'neck', req: 1, region: 11, accent: [236, 224, 190], beads: [[226, 210, 170], [150, 112, 72]], fang: 1, imp: { atk: 14 }, icon: 'acc_nk_001',
    desc: '오우거 뼈를 깎은 구슬과 가죽 구슬을 번갈아 꿴 염주예요. 가운데에는 휘어진 오우거 엄니를 매달았어요.' },
  acc_rl_m05: { name: '온천 조약돌', type: '유물', slot: 'relic', req: 1, region: 11, accent: [226, 140, 70], hotstone: [74, 70, 76], imp: { regen: 5 }, icon: 'acc_rl_001',
    desc: '오우거 동굴 온천 바닥에서 건진 매끈한 검은 돌이에요. 주황빛 물때 줄이 감겨 있고, 꺼낸 지 오래인데도 따뜻한 김이 나요.' },
  // 수도사 장비 · 폭풍·틈 구간 (12/10): 여덟 다 새로. 폭풍 첨탑(region 6) 다섯: 천둥·구름, 별빛 틈(region 7) 셋: 별빛
  arm_hd_m06: { mat: 'cloth', name: '천둥 수행 머리띠', type: '투구', slot: 'head', req: 1, region: 6, armor: 13, hp: 24, color: [46, 60, 104], color2: [236, 204, 96], tails: [46, 60, 104], bolt: [246, 214, 100], zap: [200, 236, 255], imp: { res_light: 10 }, icon: 'arm_hd_001',
    desc: '먹구름 빛 무명 띠 이마에 금 번개 장식을 세워 달았어요. 바람에 날리는 긴 끝자락을 따라 푸른 번개가 튀어요.' },
  arm_ch_m06: { mat: 'cloth', name: '별빛 도복', type: '상의', slot: 'chest', style: 'robe', req: 1, region: 7, armor: 24, hp: 56, color: [44, 34, 86], color2: [34, 26, 66], stripe: [34, 26, 66], sash: [176, 148, 236], stars: [255, 244, 206], tabard: false, imp: { res_fire: 6, res_cold: 6, res_light: 6 }, icon: 'arm_ch_001',
    desc: '별빛 틈 너머 밤하늘을 떠다 지은 도복이에요. 천 속에서 별이 반짝이고, 허리 둘레로는 작은 별 셋이 천천히 맴돌아요.' },
  arm_gl_m06: { mat: 'cloth', name: '천둥 염주 손목띠', type: '장갑', slot: 'hands', req: 1, region: 6, armor: 8, hp: 14, color: [70, 86, 130], color2: [46, 60, 104], wbeads: [[58, 76, 130], [236, 204, 96]], sparks: [200, 236, 255], imp: { aspd: 7 }, icon: 'arm_gl_001',
    desc: '먹구름 빛 천을 감은 손목에 놋쇠 구슬 염주를 둘렀어요. 주먹을 쥐면 구슬 사이로 번개가 튀어 손을 감싸요.' },
  arm_bt_m06: { mat: 'cloth', name: '구름 짚신', type: '장화', slot: 'feet', steps: 'cloud', req: 1, region: 6, armor: 8, hp: 14, color: [214, 196, 140], color2: [150, 122, 70], wraps: [46, 60, 104], wrapLo: 1, clouds: [232, 236, 246], imp: { move: 6 }, icon: 'arm_bt_001',
    desc: '폭풍 첨탑 꼭대기 구름을 엮어 넣었다는 짚신이에요. 발밑에 작은 구름이 따라다녀 걸음이 가벼워요.' },
  arm_ck_m06: { mat: 'cloth', name: '별빛 어깨천', type: '망토', slot: 'cloak', cloak: 'starlet', req: 1, region: 7, armor: 11, hp: 18, color: [40, 30, 82], color2: [176, 148, 236], imp: { res_light: 8 }, icon: 'arm_ck_001',
    desc: '밤하늘 한 자락을 잘라 어깨에 두른 천이에요. 천 속으로 별이 비치고, 단에는 보랏빛 술을 달았어요. 목에는 놋쇠 초승달 걸쇠.' },
  acc_rg_m06: { name: '구름 매듭 반지', type: '반지', slot: 'ring', req: 1, region: 6, accent: [236, 204, 96], imp: { aspd: 7 }, icon: 'acc_rg_001',
    desc: '흰 실과 먹구름 빛 실을 꼬아 구름 모양으로 매듭지었어요. 매듭에 작은 금 번개를 꽂았어요.' },
  acc_nk_m06: { name: '별 구슬 염주', type: '목걸이', slot: 'neck', req: 1, region: 7, accent: [255, 236, 170], beads: [[70, 54, 130], [176, 148, 236]], star: 1, imp: { atk: 17 }, icon: 'acc_nk_001',
    desc: '밤하늘 빛 구슬과 보랏빛 구슬을 꿴 염주예요. 가운데에는 떨어진 별 조각을 깎은 구슬이 숨 쉬듯 빛나요.' },
  acc_rl_m06: { name: '구름 향로', type: '유물', slot: 'relic', req: 1, region: 6, accent: [214, 176, 92], censer: [214, 176, 92], imp: { regen: 6 }, icon: 'acc_rl_001',
    desc: '폭풍 첨탑 수도승들이 들고 다니던 놋쇠 향로예요. 구멍마다 구름 같은 향 연기가 피어오르고, 연기 속에서 가끔 작은 번개가 튀어요.' },
  // 도적 장비 · 숲 구간 (12/10): 그림자 두건 망토·초승달 펜던트·자물쇠 따개(어디서나) 셋. 천 두건·덧댄 가죽옷·가죽 장갑·가죽 장화·반딧불 반지는 아이콘·모습·설명만
  arm_ck_r01: { mat: 'cloth', name: '그림자 두건 망토', type: '망토', slot: 'cloak', cloak: 'shade', crest: 'moon', req: 1, armor: 3, hp: 5, color: [48, 44, 60], color2: [150, 138, 196], imp: { move: 3 }, icon: 'arm_ck_001',
    desc: '밤빛 천으로 지은 긴 두건 망토예요. 두건을 쓰면 얼굴이 그늘에 묻히고, 걸을 때마다 단에서 그림자가 연기처럼 풀려 나와요. 등에는 은실 초승달.' },
  acc_nk_r01: { name: '초승달 펜던트', type: '목걸이', slot: 'neck', req: 1, accent: [226, 230, 244], chain: [44, 38, 50], moon: [226, 230, 244], imp: { crit: 3 }, icon: 'acc_nk_001',
    desc: '검은 가죽끈에 매단 은 초승달이에요. 달 안쪽에 박힌 보랏빛 돌이 어둠 속에서 희미하게 빛나요.' },
  acc_rl_r01: { name: '자물쇠 따개', type: '유물', slot: 'relic', req: 1, accent: [200, 206, 220], picks: [176, 182, 198], imp: { crit: 2, gold: 6 }, icon: 'acc_rl_001',
    desc: '쇠고리에 갈고리·톱니·가는 바늘 따개와 작은 열쇠를 꿴 도둑의 꾸러미예요. 허리 가죽 고리에 매달아 다녀요.' },
  // 도적 장비 · 거미·늪·고블린 구간 (12/11): 거미줄 복면(거미 동굴)·소매치기 장갑·녹인 금화 반지·도둑 열쇠 목걸이(고블린 소굴) 넷. 기름 먹인 외투·늪 사공 조끼·늪 장화·늪 사공 비옷·안개 넝마 망토·젖은 지도 조각은 아이콘·모습·설명만
  arm_hd_r02: { mat: 'cloth', name: '거미줄 복면', type: '투구', slot: 'head', req: 1, region: 8, armor: 6, hp: 12, color: [78, 76, 84], color2: [52, 50, 58], mask: [208, 212, 222], web: [222, 226, 236], imp: { crit: 2 }, icon: 'arm_hd_001',
    desc: '거미 굴에서 걷은 끈끈한 실로 얼굴을 칭칭 감은 복면이에요. 눈 틈만 남았고, 두건 끝에 매달린 작은 거미가 실을 타고 흔들려요.' },
  arm_gl_r02: { mat: 'leather', name: '소매치기 장갑', type: '장갑', slot: 'hands', req: 1, region: 9, armor: 4, hp: 7, color: [46, 42, 50], color2: [30, 28, 34], purse: [132, 92, 56], hook: [214, 176, 92], imp: { gold: 8 }, icon: 'arm_gl_001',
    desc: '손가락이 길고 얇은 검은 장갑이에요. 집게손가락 끝 놋쇠 갈고리로 주머니를 따고, 손목엔 훔친 동전 주머니를 매달았어요.' },
  acc_rg_r02: { name: '녹인 금화 반지', type: '반지', slot: 'ring', req: 1, region: 9, accent: [240, 198, 74], coinGold: [240, 198, 74], imp: { crit: 2, gold: 5 }, icon: 'acc_rg_001',
    desc: '고블린 소굴에서 훔친 금화를 녹여 두드린 굵은 가락지예요. 반쯤 남은 금화 얼굴이 그대로 박혀 있고, 흘러내리다 굳은 금 방울이 매달렸어요.' },
  acc_nk_r02: { name: '도둑 열쇠 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 9, accent: [214, 176, 92], chain: [116, 80, 52], keys: [214, 176, 92], imp: { crit: 2, gold: 6 }, icon: 'acc_nk_001',
    desc: '해진 가죽끈 끝 쇠고리에 크고 작은 열쇠 넷을 꿰었어요. 고블린 보물 창고의 열쇠도 그중 하나래요. 걸을 때마다 짤랑거려요.' },
  // 도적 장비 · 협곡·모래·해적 구간 (12/11): 해적 복면 두건·갑판 가죽 조끼(검은 돛 바다) 둘. 약탈자 장갑·모래 장화·약탈자 붉은 망토·모래바람 두건 망토·모래알 반지·모래시계 목걸이·녹슨 나침반은 그림과 착용 꾸밈을 새로
  arm_hd_r03: { mat: 'cloth', name: '해적 복면 두건', type: '투구', slot: 'head', helm: 'bandana', req: 1, region: 12, armor: 7, hp: 13, color: [104, 30, 40], color2: [66, 20, 28], spots: [222, 208, 178], mask: [34, 30, 38], tails: [104, 30, 40], earring: [232, 188, 84], imp: { crit: 3 }, icon: 'arm_hd_001',
    desc: '검붉은 바탕에 흰 물방울이 박힌 해적 두건이에요. 코 밑을 검은 천으로 가리고, 뒤통수 매듭 끝이 바닷바람에 날려요. 귀에는 금 고리를 달았어요.' },
  arm_ch_r03: { mat: 'leather', name: '갑판 가죽 조끼', type: '상의', slot: 'chest', req: 1, region: 12, armor: 13, hp: 28, color: [70, 46, 36], color2: [44, 30, 26], stripe: [60, 40, 32], tabard: false, sailor: [[222, 214, 192], [40, 52, 92]], sash: [124, 32, 40], vbtn: [214, 176, 92], imp: { crit: 2, move: 4 }, icon: 'arm_ch_001',
    desc: '흰·남색 줄무늬 선원 셔츠 위에 입은 짙은 가죽 조끼예요. 놋쇠 단추 두 줄, 허리엔 검붉은 천을 둘러 매듭 끝을 늘어뜨렸어요. 흔들리는 갑판에서도 발이 가벼워요.' },
  // 도적 장비 · 성채 구간 (12/11): 무너진 성채에 숨어든 밀정 차림 여덟 (모두 새로)
  arm_hd_r04: { mat: 'cloth', name: '밀정 두건', type: '투구', slot: 'head', req: 1, region: 4, armor: 9, hp: 17, color: [40, 40, 54], color2: [26, 26, 36], mask: [30, 28, 38], monocle: [214, 176, 92], imp: { crit: 3 }, icon: 'arm_hd_001',
    desc: '성채에 숨어든 밀정의 검은 두건이에요. 코까지 복면을 올리고, 오른눈에 낀 놋쇠 외알 안경이 가끔 번뜩여요.' },
  arm_ch_r04: { mat: 'leather', name: '밀정의 검은 가죽옷', type: '상의', slot: 'chest', req: 1, region: 4, armor: 16, hp: 38, color: [36, 36, 46], color2: [24, 24, 32], stripe: [30, 30, 40], tabard: false, collarUp: [30, 30, 40], buckles: [196, 202, 218], vials: [[96, 200, 80], [168, 120, 220], [236, 170, 70]], imp: { crit: 2, aspd: 4 }, icon: 'arm_ch_001',
    desc: '몸에 꼭 붙는 반들한 검은 가죽옷이에요. 턱까지 깃을 세우고 가슴엔 은 버클 띠 셋을 둘렀어요. 허리띠엔 작은 약병 셋을 꽂았어요.' },
  arm_gl_r04: { mat: 'leather', name: '밀정 장갑', type: '장갑', slot: 'hands', req: 1, region: 4, armor: 6, hp: 10, color: [34, 34, 44], color2: [22, 22, 30], hblade: [204, 210, 226], imp: { aspd: 5 }, icon: 'arm_gl_001',
    desc: '얇은 검은 가죽 장갑이에요. 오른 팔뚝 아래 은 장치에 칼날을 숨겨, 손목을 튕기면 손끝 너머로 철컥 튀어나와요.' },
  arm_bt_r04: { mat: 'leather', name: '소리 없는 장화', type: '장화', slot: 'feet', req: 1, region: 4, armor: 6, hp: 10, color: [38, 36, 48], color2: [26, 26, 34], wraps: [92, 88, 104], wrapTie: [60, 56, 72], steps: 'hush', imp: { move: 6 }, icon: 'arm_bt_001',
    desc: '바닥에 털을 댄 부드러운 검은 장화예요. 털실을 굵게 감아 발소리가 나지 않고, 밟은 자리엔 자국 대신 옅은 그림자만 피었다 사라져요.' },
  arm_ck_r04: { mat: 'cloth', name: '밀정의 검은 망토', type: '망토', slot: 'cloak', cloak: 'spy', req: 1, region: 4, armor: 7, hp: 12, color: [32, 32, 44], color2: [44, 58, 112], imp: { crit: 3 }, icon: 'arm_ck_001',
    desc: '깃을 높이 세운 매끈한 검은 망토예요. 안감은 성채 기사단의 남색이고, 가만히 서 있으면 자락이 어둠에 녹아 비쳐요.' },
  acc_rg_r04: { name: '밀정의 독 반지', type: '반지', slot: 'ring', req: 1, region: 4, accent: [120, 214, 90], poison: [120, 214, 90], imp: { crit: 3, atk: 8 }, icon: 'acc_rg_001',
    desc: '경첩 뚜껑 아래 홈에 초록 독을 숨긴 은 반지예요. 뚜껑이 조금 열려 있어 손끝에서 독방울이 뚝뚝 떨어져요.' },
  acc_nk_r04: { name: '밀정의 인식 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 4, accent: [176, 140, 236], chain: [34, 32, 42], eye: [176, 140, 236], imp: { crit: 2, move: 4 }, icon: 'acc_nk_001',
    desc: '밀정끼리 알아보는 검은 쇠 인식표예요. 은으로 새긴 눈의 보랏빛 눈동자가 이리저리 굴러가며 둘레를 살펴요.' },
  acc_rl_r04: { name: '훔친 성채 열쇠', type: '유물', slot: 'relic', req: 1, region: 4, accent: [232, 192, 90], bigKey: [232, 192, 90], imp: { gold: 10, crit: 2 }, icon: 'acc_rl_001',
    desc: '성주의 보물 창고를 여는 커다란 금 열쇠예요. 탑 모양 머리에 남색 끈과 성채 문장 꼬리표가 달려 있어요. 허리에 차면 걸음마다 흔들려요.' },
  // 도적 장비 · 화산 구간 (12/11): 잿불 땅을 누비는 숯검정 도적 차림 여덟 (모두 새로)
  arm_hd_r05: { mat: 'cloth', name: '재 가림 복면', type: '투구', slot: 'head', req: 1, region: 5, armor: 11, hp: 21, color: [66, 62, 66], color2: [44, 40, 44], mask: [92, 88, 90], goggles: [255, 150, 60], imp: { crit: 3, res_fire: 8 }, icon: 'arm_hd_001',
    desc: '날리는 재를 막는 잿빛 두건과 복면이에요. 눈엔 그을린 호박빛 유리를 낀 둥근 보안경을 써서, 불빛이 비칠 때마다 알이 붉게 번들거려요.' },
  arm_ch_r05: { mat: 'leather', name: '흑요석 비늘 가죽옷', type: '상의', slot: 'chest', style: 'tunic', req: 1, region: 5, armor: 20, hp: 46, color: [46, 36, 40], color2: [30, 24, 28], stripe: [36, 28, 32], tabard: false, scales: [44, 32, 62], seams: [255, 120, 40], imp: { crit: 3, res_fire: 10 }, icon: 'arm_ch_001',
    desc: '그을린 가죽 위에 흑요석 조각을 비늘처럼 겹쳐 꿰맨 가죽옷이에요. 비늘 틈마다 용암 빛이 숨 쉬듯 붉게 비쳐요.' },
  arm_gl_r05: { mat: 'leather', name: '숯검정 장갑', type: '장갑', slot: 'hands', req: 1, region: 5, armor: 8, hp: 13, color: [38, 32, 32], color2: [24, 20, 20], cinderTip: [255, 140, 50], imp: { aspd: 5, fire: 8 }, icon: 'arm_gl_001',
    desc: '숯을 쥐고 다녀 새까맣게 그을린 가죽 장갑이에요. 손끝엔 아직 불씨가 남아 붉게 타고, 손을 놀릴 때마다 가는 연기가 피어올라요.' },
  arm_bt_r05: { mat: 'leather', name: '숯검정 장화', type: '장화', slot: 'feet', req: 1, region: 5, armor: 8, hp: 13, color: [36, 32, 32], color2: [24, 20, 22], bootCrack: [255, 120, 40], steps: 'soot', imp: { move: 6, res_fire: 6 }, icon: 'arm_bt_001',
    desc: '잿불 땅을 건너다 숯처럼 그을린 장화예요. 갈라진 가죽 틈으로 열기가 붉게 비치고, 밟은 자리엔 검은 그을음 발자국과 꺼져 가는 불씨가 남아요.' },
  arm_ck_r05: { mat: 'cloth', name: '재 넝마 망토', type: '망토', slot: 'cloak', cloak: 'ashrag', req: 1, region: 5, armor: 9, hp: 15, color: [74, 70, 72], color2: [255, 120, 40], imp: { crit: 3, res_fire: 6 }, icon: 'arm_ck_001',
    desc: '불길을 뚫고 나온 잿빛 넝마 망토예요. 갈가리 찢긴 자락과 구멍 둘레가 아직 타고 있어, 걸으면 불티와 재가 흩날려요.' },
  acc_rg_r05: { name: '그을린 해골 반지', type: '반지', slot: 'ring', req: 1, region: 5, accent: [255, 110, 40], skullRing: [64, 56, 58], imp: { crit: 3, fire: 10 }, icon: 'acc_rg_001',
    desc: '불에 그을려 까맣게 탄 작은 해골을 얹은 반지예요. 빈 눈구멍 속에서 불씨가 깜빡이고 가는 연기가 새어 나와요.' },
  acc_nk_r05: { name: '재 해골 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 5, accent: [222, 212, 196], chain: [44, 40, 42], ashSkull: [222, 212, 196], imp: { crit: 2, res_fire: 10 }, icon: 'acc_nk_001',
    desc: '재로 하얗게 바랜 해골 목걸이예요. 갈라진 금 사이로 용암 빛이 비치고, 가끔 턱이 덜컥 벌어지며 불티를 뱉어요.' },
  acc_rl_r05: { name: '흑요석 단검 조각', type: '유물', slot: 'relic', req: 1, region: 5, accent: [255, 120, 40], shard: [44, 32, 62], imp: { crit: 3, atk: 10 }, icon: 'acc_rl_001',
    desc: '화산 제단에서 부러진 흑요석 단검의 날 조각이에요. 아직 열기가 남아 날 끝이 붉게 달아 있고, 차고 다니면 허리 곁에 떠서 천천히 돌아요.' },
  // 도적 장비 · 폭풍·틈 구간 (12/11): 별빛 틈을 드나드는 그믐밤 도적 차림 여덟 (모두 새로, 장화만 폭풍)
  arm_hd_r06: { mat: 'cloth', name: '그믐 두건', type: '투구', slot: 'head', req: 1, region: 7, armor: 13, hp: 25, color: [34, 30, 52], color2: [22, 20, 36], mask: [28, 24, 42], moonPin: [220, 224, 246], glowEyes: [196, 160, 255], imp: { crit: 4 }, icon: 'arm_hd_001',
    desc: '달이 다 진 그믐밤처럼 검은 두건과 복면이에요. 이마엔 은빛 그믐달 핀을 꽂았고, 그늘진 얼굴 속에서 두 눈만 보랏빛으로 빛나요.' },
  arm_ch_r06: { mat: 'leather', name: '그림자 가죽 코트', type: '상의', slot: 'chest', style: 'coat', req: 1, region: 7, armor: 22, hp: 52, color: [34, 30, 46], color2: [22, 20, 30], stripe: [28, 24, 38], tabard: false, collarUp: [28, 24, 38], riftStitch: [176, 130, 255], coatWisp: [56, 46, 80], imp: { crit: 3, aspd: 5 }, icon: 'arm_ch_001',
    desc: '그림자를 무두질해 지은 긴 가죽 코트예요. 솔기마다 별빛 틈의 보랏빛 실이 비치고, 자락 끝에서 그림자가 연기처럼 풀려 올라요.' },
  arm_gl_r06: { mat: 'leather', name: '그림자 실 장갑', type: '장갑', slot: 'hands', req: 1, region: 7, armor: 9, hp: 15, color: [30, 28, 40], color2: [20, 18, 28], shadowThread: [150, 110, 230], imp: { aspd: 6, crit: 2 }, icon: 'arm_gl_001',
    desc: '그림자 실로 뜬 얇은 검은 장갑이에요. 손끝마다 풀린 보랏빛 실이 늘어져, 손을 놀리면 허공에 가는 자국을 남겨요.' },
  arm_bt_r06: { mat: 'leather', name: '바람 발자국 장화', type: '장화', slot: 'feet', req: 1, region: 6, armor: 9, hp: 15, color: [70, 84, 116], color2: [46, 56, 82], windTail: [206, 228, 255], steps: 'gale', imp: { move: 8 }, icon: 'arm_bt_001',
    desc: '폭풍 봉우리의 바람을 신발끈에 묶은 가벼운 장화예요. 발목의 흰 끈 자락이 늘 바람에 날리고, 밟은 자리엔 작은 회오리가 일었다 흩어져요.' },
  arm_ck_r06: { mat: 'cloth', name: '그믐 두건 망토', type: '망토', slot: 'cloak', cloak: 'gloam', req: 1, region: 7, armor: 11, hp: 18, color: [30, 26, 46], color2: [176, 130, 255], imp: { crit: 4 }, icon: 'arm_ck_001',
    desc: '두건을 깊이 눌러쓰는 그믐밤 빛 망토예요. 아랫자락이 찢겨 별빛 틈이 열려 있어, 그 사이로 밤하늘이 흐르고 별이 반짝여요.' },
  acc_rg_r06: { name: '그믐달 반지', type: '반지', slot: 'ring', req: 1, region: 7, accent: [214, 206, 255], crescentRing: [214, 206, 255], imp: { crit: 4, atk: 12 }, icon: 'acc_rg_001',
    desc: '가느다란 그믐달을 깎아 얹은 은 반지예요. 끼고 있으면 작은 그믐달이 손 위에 떠올라 천천히 돌고, 곁을 작은 별 하나가 맴돌아요.' },
  acc_nk_r06: { name: '그림자 사슬 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 7, accent: [150, 110, 230], chain: [52, 46, 72], shadowChain: [150, 110, 230], imp: { crit: 3, move: 5 }, icon: 'acc_nk_001',
    desc: '무게가 없는 그림자 쇠사슬에 검은 구슬을 꿴 목걸이예요. 사슬 고리가 물속처럼 떠서 일렁이고, 구슬 둘레로 보랏빛이 번져요.' },
  acc_rl_r06: { name: '별을 훔친 주머니', type: '유물', slot: 'relic', req: 1, region: 7, accent: [255, 236, 170], starPouch: [52, 40, 96], imp: { crit: 3, gold: 12 }, icon: 'acc_rl_001',
    desc: '밤하늘에서 훔친 별을 담아 금실로 묶은 벨벳 주머니예요. 주둥이 틈으로 별빛이 새고, 가끔 별 하나가 빠져나와 반짝이며 떠올라요.' },
  arm_ck_h01: { mat: 'cloth', name: '깃털 망토', type: '망토', slot: 'cloak', cloak: 'kestrel', req: 1, armor: 4, hp: 6, color: [146, 102, 62], color2: [238, 228, 200], imp: { crit: 1 }, icon: 'arm_ck_001',
    desc: '매 깃털을 비늘처럼 겹겹이 꿰어 단 망토예요. 갈색 깃마다 짙은 띠무늬, 끝은 흰빛이에요. 걸으면 깃이 바람에 일어서고, 가끔 한 깃이 빠져 팔랑팔랑 떨어져요.' },   // 사냥꾼 숲 (12/11)
  // 사냥꾼 장비 · 거미·늪·고블린 구간 (12/11): 독거미 가죽 외투·거미 송곳니 목걸이(거미 동굴), 갈대깃 망토·두꺼비 가죽 미끼(늪) 넷. 늪지 챙모자·늪지 장갑·늪 걷개 장화·갈대 장화·두꺼비 눈 반지는 아이콘·설명·모습만 새로
  arm_ch_h02: { mat: 'leather', name: '독거미 가죽 외투', type: '상의', slot: 'chest', req: 1, region: 8, armor: 12, hp: 26, color: [44, 40, 52], color2: [28, 26, 34], stripe: [52, 46, 60], tabard: false, spiderLegs: [36, 32, 42], widowMark: [214, 40, 44], toggles: [206, 210, 222], imp: { crit: 2 }, icon: 'arm_ch_001',
    desc: '거미 굴 독거미의 검은 가죽으로 지은 외투예요. 가슴엔 둥근 껍질 판, 등엔 붉은 모래시계 무늬, 어깨 위로는 거미 다리 넷씩이 굽어 솟아 가끔 꿈틀거려요.' },
  arm_ck_h02: { mat: 'cloth', name: '갈대깃 망토', type: '망토', slot: 'cloak', cloak: 'reedcloak', req: 1, region: 1, armor: 4, hp: 7, color: [178, 152, 88], color2: [150, 160, 178], imp: { move: 3 }, icon: 'arm_ck_001',
    desc: '마른 갈대 줄기를 촘촘히 엮어 늘어뜨리고, 어깨엔 잿빛 왜가리 깃을 두 겹 덮은 늪 사냥꾼의 망토예요. 걸으면 갈대가 사각거리고 깃이 하나씩 빠져 날려요.' },
  acc_nk_h02: { name: '거미 송곳니 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 8, accent: [60, 56, 72], chain: [214, 218, 230], spiderFang: [86, 80, 116], imp: { atk: 6 }, icon: 'acc_nk_001',
    desc: '은빛 거미줄을 꼬은 끈에 큰 독거미의 검은 송곳니 한 쌍을 매달았어요. 송곳니 끝에 초록 독이 맺혔다가 똑 떨어져요.' },
  acc_rl_h02: { name: '두꺼비 가죽 미끼', type: '유물', slot: 'relic', req: 1, region: 1, accent: [140, 146, 66], toadLure: [118, 124, 56], imp: { crit: 2 }, icon: 'acc_rl_001',
    desc: '늪 두꺼비 가죽에 솜을 채워 꿰맨 미끼예요. 허리에 매달면 턱 주머니가 꾸르륵 부풀었다 줄고, 아래 낚싯바늘엔 깃털 털뭉치를 달았어요.' },
  // 사냥꾼 장비 · 협곡·모래·해적 구간 (12/11): 독수리깃 챙모자·협곡 활 깍지·독수리깃 망토·화살촉 반지·독수리 깃털(붉은 협곡), 낙타털 사냥 외투·낙타털 장화·전갈 꼬리 목걸이(모래 바다) 여덟 (모두 새로)
  arm_hd_h03: { mat: 'leather', name: '독수리깃 챙모자', type: '투구', slot: 'head', req: 1, region: 2, armor: 7, hp: 13, color: [150, 86, 54], color2: [98, 56, 36], eagleBrim: [150, 86, 54], eagleFeather: [92, 64, 42], imp: { crit: 3 }, icon: 'arm_hd_001',
    desc: '붉은 협곡 햇볕에 바랜 가죽 챙모자예요. 땋은 가죽 띠에 놋쇠 단추를 달고 검독수리 깃 두 개를 뒤로 높이 꽂았어요. 바람이 불면 깃 끝이 파르르 떨려요.' },
  arm_ch_h03: { mat: 'cloth', name: '낙타털 사냥 외투', type: '상의', slot: 'chest', req: 1, region: 10, armor: 13, hp: 30, color: [196, 158, 108], color2: [148, 112, 72], stripe: [182, 144, 96], tabard: false, fringe: [128, 88, 56], shemagh: [[230, 218, 192], [168, 56, 46]], imp: { crit: 2, res_fire: 6 }, icon: 'arm_ch_001',
    desc: '사막 낙타털을 두툼하게 짠 사냥 외투예요. 소매와 단에 단 가죽 술이 걸을 때마다 찰랑이고, 목엔 붉은 줄무늬 머릿수건을 감아 한 자락을 등 뒤로 날려요.' },
  arm_gl_h03: { mat: 'leather', name: '협곡 활 깍지', type: '장갑', slot: 'hands', req: 1, region: 2, armor: 5, hp: 8, color: [128, 78, 52], color2: [84, 50, 34], fingerTab: [210, 120, 66], redBracer: [168, 66, 46], imp: { aspd: 4 }, icon: 'arm_gl_001',
    desc: '시위 당기는 세 손가락을 구리판 덧댄 깍지로 감싼 협곡 사냥꾼의 장갑이에요. 활 쥐는 팔엔 붉게 물들인 가죽 팔찌를 차고 구리 징을 줄줄이 박았어요.' },
  arm_bt_h03: { mat: 'leather', name: '낙타털 장화', type: '장화', slot: 'feet', req: 1, region: 10, armor: 5, hp: 8, color: [190, 152, 104], color2: [132, 98, 62], camelFur: [226, 196, 146], thong: [112, 74, 48], steps: 'dune', imp: { move: 5 }, icon: 'arm_bt_001',
    desc: '낙타털을 덧대 푹신한 사막 장화예요. 장화 목엔 북슬북슬한 털이 삐죽 나오고 가죽끈으로 친친 감았어요. 밟은 자리엔 모래 물결이 일었다가 바람에 흩어져요.' },
  arm_ck_h03: { mat: 'cloth', name: '독수리깃 망토', type: '망토', slot: 'cloak', cloak: 'eagle', req: 1, region: 2, armor: 6, hp: 11, color: [84, 58, 40], color2: [214, 168, 92], imp: { crit: 3 }, icon: 'arm_ck_001',
    desc: '검독수리의 긴 날개깃을 세로로 겹겹이 꿰매 단 망토예요. 목둘레엔 금빛 목깃, 어깨엔 접은 날개처럼 깃 끝이 위로 솟았어요. 달리면 날개를 펴듯 깃이 일어서요.' },
  acc_rg_h03: { name: '화살촉 반지', type: '반지', slot: 'ring', req: 1, region: 2, accent: [206, 84, 58], arrowRing: [206, 84, 58], imp: { crit: 3, atk: 6 }, icon: 'acc_rg_001',
    desc: '구리 가락지 위에 붉은 벽옥을 떼어 만든 작은 화살촉을 힘줄로 묶었어요. 촉 끝이 늘 위를 향하고, 햇빛을 받으면 반짝 빛나요.' },
  acc_nk_h03: { name: '전갈 꼬리 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 10, accent: [190, 120, 52], chain: [112, 78, 50], scorpTail: [190, 120, 52], imp: { crit: 2, atk: 6 }, icon: 'acc_nk_001',
    desc: '모래 전갈의 꼬리 마디를 통째로 말려 가죽끈에 꿴 목걸이예요. 갈고리처럼 말린 독침이 가슴 위에서 가끔 까딱 움직여요.' },
  acc_rl_h03: { name: '독수리 깃털', type: '유물', slot: 'relic', req: 1, region: 2, accent: [96, 66, 44], eagleRelic: [96, 66, 44], imp: { crit: 2, move: 4 }, icon: 'acc_rl_001',
    desc: '협곡 꼭대기 둥지에서 주운 검독수리 꽁지깃이에요. 깃대 밑동을 붉은 가죽과 청록 구슬로 감아 허리에 매달면, 바람 따라 깃이 살랑여요.' },
  // 사냥꾼 장비 · 성채·서리 구간 (12/11): 얼음 깃 반지·설원 늑대 이빨 목걸이(서리 고원) 둘. 곰털 모자·털가죽 두건·설원 털조끼·눈보라 털외투·털 벙어리장갑·눈길 장화·얼음 발톱 장화·설원 털망토·얼어붙은 깃털은 아이콘·설명·모습을 새로
  acc_rg_h04: { name: '얼음 깃 반지', type: '반지', slot: 'ring', req: 1, region: 3, accent: [176, 224, 252], iceFeather: [176, 224, 252], imp: { cold: 10, crit: 2 }, icon: 'acc_rg_001',
    desc: '은가락지 위에 녹지 않는 얼음으로 깎은 작은 깃털이 서 있어요. 깃 끝에서 이따금 눈송이가 피어올라 흩날려요.' },
  acc_nk_h04: { name: '설원 늑대 이빨 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 3, accent: [240, 240, 236], chain: [96, 70, 52], wolfTooth: [240, 240, 234], imp: { atk: 8, crit: 2 }, icon: 'acc_nk_001',
    desc: '서리 늑대 우두머리의 커다란 송곳니 두 개를 흰 털 뭉치와 함께 가죽끈에 꿴 목걸이예요. 사이사이 얼음빛 구슬을 꿰었고, 이빨 끝엔 늘 서리가 앉아 있어요.' },
  // 사냥꾼 오우거·화산 구간 (12/11): 오우거 골짜기 짐승 뼈와 털가죽, 화산 재 까마귀 깃
  arm_hd_h05: { mat: 'leather', name: '뼈깃 사냥 모자', type: '투구', slot: 'head', req: 1, region: 11, armor: 11, hp: 21, color: [74, 56, 44], color2: [48, 36, 30], boneSkull: [232, 222, 196], darkFeather: [40, 36, 48], imp: { crit: 3, atk: 6 }, icon: 'arm_hd_001',
    desc: '그을린 가죽 모자 앞에 큰 까마귀 머리뼈를 얹고, 뒤로 검은 깃을 부채처럼 꽂았어요. 옆 띠에 꿴 뼈 구슬이 걸을 때마다 달그락거려요.' },
  arm_ch_h05: { mat: 'leather', name: '오우거 가죽 외투', type: '상의', slot: 'chest', req: 1, region: 11, armor: 20, hp: 46, color: [118, 112, 74], color2: [84, 80, 52], stripe: [104, 98, 64], tabard: false, ogreTusk: [236, 226, 196], hideStitch: [214, 196, 150], hidePatch: [150, 110, 76], imp: { crit: 3, atk: 8 }, icon: 'arm_ch_001',
    desc: '쓰러뜨린 오우거의 두꺼운 가죽을 굵은 힘줄로 얼기설기 기워 지은 외투예요. 두 어깨엔 휘어 솟은 오우거 엄니를 박고, 뼈 단추로 여몄어요.' },
  arm_gl_h05: { mat: 'leather', name: '뼈 활 깍지', type: '장갑', slot: 'hands', req: 1, region: 11, armor: 8, hp: 13, color: [92, 66, 46], color2: [62, 44, 30], boneRing: [234, 224, 198], boneBracer: [214, 202, 172], imp: { aspd: 5, crit: 2 }, icon: 'arm_gl_001',
    desc: '엄지에 깎은 뼈 깍지를 끼고, 활 쥐는 팔뚝엔 짐승 뼈 판 세 장을 힘줄로 동여맸어요. 시위가 뼈에 스칠 때마다 마른 소리가 나요.' },
  arm_bt_h05: { mat: 'leather', name: '털가죽 사냥 장화', type: '장화', slot: 'feet', req: 1, region: 11, armor: 8, hp: 13, color: [86, 62, 44], color2: [58, 42, 30], shaggy: [104, 76, 54], shagTie: [196, 176, 136], steps: 'paw', imp: { move: 6 }, icon: 'arm_bt_001',
    desc: '털이 긴 짐승 가죽을 털째 감아 지은 장화예요. 발바닥에 짐승 발 모양 가죽을 덧대서, 지나간 자리엔 사람 대신 짐승 발자국이 남아요.' },
  arm_ck_h05: { mat: 'cloth', name: '까마귀깃 망토', type: '망토', slot: 'cloak', cloak: 'raven', req: 1, region: 5, armor: 9, hp: 15, color: [34, 30, 40], color2: [255, 128, 52], imp: { crit: 3, res_fire: 6 }, icon: 'arm_ck_001',
    desc: '화산 재 까마귀의 검은 깃을 빽빽이 엮은 망토예요. 깃마다 보랏빛 윤이 돌고, 불길을 스친 단 끝은 아직 불씨가 남아 붉게 일렁여요.' },
  acc_rg_h05: { name: '까마귀 발톱 반지', type: '반지', slot: 'ring', req: 1, region: 5, accent: [255, 128, 52], ravenClaw: [44, 40, 48], imp: { crit: 3, fire: 10 }, icon: 'acc_rg_001',
    desc: '재 까마귀의 검은 발톱이 꺼지지 않는 불씨 한 알을 움켜쥔 반지예요. 손을 쥐면 불씨가 숨 쉬듯 밝아지고 불티가 튀어요.' },
  acc_nk_h05: { name: '큰 짐승 이빨 줄', type: '목걸이', slot: 'neck', req: 1, region: 11, accent: [236, 226, 200], chain: [150, 120, 80], bigTeeth: [236, 226, 200], imp: { atk: 10, crit: 2 }, icon: 'acc_nk_001',
    desc: '오우거 골짜기에서 잡은 큰 짐승들의 이빨을 굵은 삼끈에 줄줄이 꿰었어요. 가운데 엄니가 가장 크고, 사이사이 뼈 구슬을 끼웠어요.' },
  acc_rl_h05: { name: '재 까마귀 깃', type: '유물', slot: 'relic', req: 1, region: 5, accent: [255, 128, 52], ashFeather: [44, 40, 48], imp: { crit: 3, fire: 8 }, icon: 'acc_rl_001',
    desc: '화산 둘레를 나는 재 까마귀의 꽁지깃이에요. 검은 깃 가장자리가 숯불처럼 타들어 가며 빛나고, 흔들면 불티가 흩날려요.' },
  // 사냥꾼 폭풍 구간 (12/11): 폭풍 첨탑의 천둥새 깃 — 먹구름 빛 깃에 번개 띠, 끝마다 금빛, 가끔 깃 사이로 번개가 튐
  arm_hd_h06: { mat: 'cloth', name: '천둥새깃 모자', type: '투구', slot: 'head', req: 1, region: 6, armor: 13, hp: 25, color: [62, 70, 92], color2: [40, 46, 62], thunderCrest: [76, 100, 146], boltPin: [240, 206, 92], imp: { crit: 3, res_light: 8 }, icon: 'arm_hd_001',
    desc: '먹구름 빛 펠트 모자에 천둥새 깃을 볏처럼 높이 세웠어요. 깃마다 번개 띠가 그어져 있고, 놋쇠 번개 핀이 깃을 붙들어요. 폭풍이 다가오면 깃 끝 사이로 작은 번개가 튀어요.' },
  arm_ch_h06: { mat: 'cloth', name: '천둥새깃 외투', type: '상의', slot: 'chest', req: 1, region: 6, armor: 22, hp: 52, color: [66, 78, 104], color2: [44, 52, 72], stripe: [58, 68, 92], tabard: false, featherCape: [84, 110, 156], boltTrim: [248, 222, 118], imp: { crit: 3, res_light: 10 }, icon: 'arm_ch_001',
    desc: '어깨에 천둥새 깃을 겹겹이 단 짧은 깃 덧옷을 걸친 외투예요. 앞섶을 따라 금실로 번개 무늬를 수놓았고, 바람이 불면 어깨 깃이 일제히 일어서요.' },
  arm_gl_h06: { mat: 'leather', name: '깃털 활 깍지', type: '장갑', slot: 'hands', req: 1, region: 6, armor: 9, hp: 15, color: [58, 64, 84], color2: [38, 42, 56], cuffFeather: [84, 110, 156], fingerSpark: [200, 236, 255], imp: { aspd: 6, light: 6 }, icon: 'arm_gl_001',
    desc: '손목에 천둥새 솜깃을 두른 먹빛 활 장갑이에요. 시위를 놓을 때마다 손가락 끝에서 파란 불꽃이 탁 튀어요.' },
  arm_bt_h06: { mat: 'leather', name: '천둥새깃 장화', type: '장화', slot: 'feet', req: 1, region: 6, armor: 9, hp: 15, color: [56, 62, 82], color2: [36, 40, 54], ankleWing: [84, 110, 156], steps: 'bolt', imp: { move: 7 }, icon: 'arm_bt_001',
    desc: '발목 양옆에 천둥새 날개깃을 단 가벼운 장화예요. 내디딜 때마다 발밑에 작은 번개 자국이 그어졌다 사라져요.' },
  acc_rg_h06: { name: '천둥새 깃 반지', type: '반지', slot: 'ring', req: 1, region: 6, accent: [150, 210, 255], thunderRing: [84, 110, 156], imp: { light: 12, crit: 2 }, icon: 'acc_rg_001',
    desc: '은가락지 위에 천둥새 깃 한 가닥을 세운 반지예요. 깃 둘레를 작은 번개가 맴돌아요.' },
  acc_nk_h06: { name: '천둥새 깃 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 6, accent: [240, 206, 92], chain: [190, 150, 70], thunderNeck: [84, 110, 156], imp: { res_light: 12, crit: 2 }, icon: 'acc_nk_001',
    desc: '번개를 새긴 놋쇠 원판 밑에 천둥새 깃 세 가닥을 매단 목걸이예요. 원판이 번쩍일 때마다 깃이 살짝 일어서요.' },
  acc_rl_h06: { name: '번개 맞은 화살촉', type: '유물', slot: 'relic', req: 1, region: 6, accent: [190, 230, 255], boltHead: [190, 230, 255], imp: { light: 14, crit: 2 }, icon: 'acc_rl_001',
    desc: '폭풍 첨탑에서 번개를 맞고 유리처럼 녹아 굳은 화살촉이에요. 아직 번개가 안에 갇혀 있어서 가끔 파직 소리를 내며 튀어요.' },
  // 마법사 장비 · 숲 구간 (12/12): 뾰족 모자·수습생 법의·비단 장갑·천 신·수습생 망토·수습생 반지·낡은 주문서 (어디서나) 일곱. 나루 부적은 아이콘·모습·설명만
  arm_hd_z01: { mat: 'cloth', name: '뾰족 모자', type: '투구', slot: 'head', helm: 'wizard', req: 1, armor: 3, hp: 8, color: [64, 56, 132], color2: [214, 178, 92], hatPatch: [128, 70, 150], hatStar: [232, 196, 96], imp: { mp: 8 }, icon: 'arm_hd_001',
    desc: '쪽빛 펠트로 높이 지은 수습생의 뾰족 모자예요. 끝이 꺾여 늘어져 걸음마다 까딱이고, 끝에 매단 작은 별이 흔들려요. 금빛 띠엔 놋쇠 별 핀, 옆구리엔 자줏빛 천을 덧대 기웠어요.' },
  arm_ch_z01: { mat: 'cloth', name: '수습생 법의', type: '상의', slot: 'chest', style: 'robe', req: 1, armor: 6, hp: 17, color: [62, 56, 128], color2: [48, 42, 104], stripe: [48, 42, 104], tabard: false, robeTrim: [214, 178, 92], bell: 1, beltC: [200, 180, 132], tassel: [214, 178, 92], backSigil: [214, 178, 92], imp: { mp: 10 }, icon: 'arm_ch_001',
    desc: '발목까지 오는 쪽빛 법의예요. 앞섶·단·넓은 소맷부리에 금 테를 두르고, 등에는 금실로 마법진을 수놓았어요. 노끈 허리띠 끝의 금빛 술이 걸음마다 찰랑여요.' },
  arm_gl_z01: { mat: 'cloth', name: '비단 장갑', type: '장갑', slot: 'hands', req: 1, armor: 2, hp: 4, color: [226, 228, 240], color2: [150, 120, 196], silkCuff: [150, 120, 196], handRune: [120, 200, 255], imp: { mregen: .5 }, icon: 'arm_gl_001',
    desc: '팔꿈치까지 오는 하얀 비단 장갑이에요. 소맷부리엔 자줏빛 주름을 잡았고, 손등에 수놓은 룬이 숨 쉬듯 푸르게 빛나요. 가끔 손끝에서 마나 불티가 피어올라요.' },
  arm_bt_z01: { mat: 'cloth', name: '천 신', type: '장화', slot: 'feet', req: 1, armor: 2, hp: 4, color: [64, 56, 132], color2: [214, 178, 92], curlToe: [214, 178, 92], slipper: 1, steps: 'twinkle', imp: { move: 2 }, icon: 'arm_bt_001',
    desc: '쪽빛 천으로 지은 가볍고 부드러운 신이에요. 끝이 위로 둥글게 말려 올라가 금빛 방울을 달았어요. 디딘 자리에 작은 별빛이 반짝였다 사라져요.' },
  arm_ck_z01: { mat: 'cloth', name: '수습생 망토', type: '망토', slot: 'cloak', cloak: 'apprentice', req: 1, armor: 3, hp: 5, color: [104, 48, 124], color2: [222, 186, 96], imp: { mp: 6 }, icon: 'arm_ck_001',
    desc: '어깨에 두르는 자줏빛 수습생 망토예요. 목덜미에 두건을 내려 두었고, 금실로 작은 별을 군데군데 수놓았어요. 등에는 금실 초승달을 크게 놓았어요. 걸으면 단에서 별 부스러기가 떨어져요.' },
  acc_rg_z01: { name: '수습생 반지', type: '반지', slot: 'ring', req: 1, accent: [110, 186, 255], manaMote: [120, 196, 255], imp: { mregen: .5 }, icon: 'acc_rg_001',
    desc: '수습생이 처음 받는 은반지예요. 작고 둥근 마나 구슬이 박혀 있고, 끼고 있으면 손 둘레로 마나 불티 하나가 천천히 맴돌아요.' },
  acc_rl_z01: { name: '낡은 주문서', type: '유물', slot: 'relic', req: 1, accent: [214, 196, 150], oldScroll: [214, 196, 150], imp: { mp: 10 }, icon: 'acc_rl_001',
    desc: '귀퉁이가 닳은 양피지 두루마리예요. 붉은 끈으로 허리에 매달면, 가끔 빛나는 룬 글자가 하나씩 풀려나와 떠올랐다 흩어져요.' },
  // 마법사 장비 · 거미·늪·고블린 구간 (12/12): 안개 뾰족 모자·안개 법의·안개 천 신·안개 법사 망토(늪)·거미 비단 장갑(거미 동굴) 다섯. 물방울 반지·조개 목걸이·개구리 피리·등대 렌즈 조각은 아이콘·설명·모습만 새로
  arm_hd_z02: { mat: 'cloth', name: '안개 뾰족 모자', type: '투구', slot: 'head', req: 1, region: 1, helm: 'wizard', armor: 4, hp: 10, color: [96, 116, 104], color2: [168, 140, 80], hatDroop: 1.9, hatWisp: [190, 255, 150], hatMist: [206, 222, 214], hatCattail: [104, 70, 42], imp: { mp: 10 }, icon: 'arm_hd_001',
    desc: '늪 안개에 눅눅히 젖은 잿빛 풀색 뾰족 모자예요. 끝이 축 늘어져 매단 도깨비불이 흔들리고, 갈대 노끈 띠엔 부들을 꽂았어요. 챙 둘레로 안개가 감겨 흘러요.' },
  arm_ch_z02: { mat: 'cloth', name: '안개 법의', type: '상의', slot: 'chest', style: 'robe', req: 1, region: 1, armor: 8, hp: 21, color: [88, 108, 98], color2: [66, 82, 76], stripe: [66, 82, 76], tabard: false, robeTrim: [170, 196, 186], bell: 1, beltC: [168, 140, 80], legsC: [56, 66, 62], wispJar: [190, 255, 150], mistHem: [206, 222, 214], imp: { mp: 12 }, icon: 'arm_ch_001',
    desc: '안개 늪 마법사의 잿빛 풀색 법의예요. 앞섶·단·소맷부리에 안개 빛 테를 두르고, 갈대 노끈 허리띠에 도깨비불을 가둔 유리병을 매달았어요. 발치엔 늘 안개가 감겨 돌아요.' },
  arm_gl_z02: { mat: 'cloth', name: '거미 비단 장갑', type: '장갑', slot: 'hands', req: 1, region: 8, armor: 3, hp: 5, color: [196, 200, 214], color2: [150, 154, 172], silkCuff: [216, 220, 232], webGlove: [236, 240, 250], silkSpider: [62, 52, 84], imp: { mregen: .7 }, icon: 'arm_gl_001',
    desc: '거미 굴 거미줄을 자아 짠 은빛 비단 장갑이에요. 손등엔 거미줄 무늬, 소맷부리엔 레이스를 달았어요. 검지 끝에서 실을 타고 작은 거미가 내려와 대롱대롱 흔들려요.' },
  arm_bt_z02: { mat: 'cloth', name: '안개 천 신', type: '장화', slot: 'feet', req: 1, region: 1, armor: 3, hp: 6, color: [88, 108, 98], color2: [168, 140, 80], curlToe: [170, 214, 206], slipper: 1, steps: 'mist', imp: { move: 3 }, icon: 'arm_bt_001',
    desc: '잿빛 풀색 천으로 지은 늪 마법사의 신이에요. 끝이 살짝 말려 안개 유리 구슬을 달았어요. 디딘 자리에 옅은 안개가 피어올랐다 천천히 흩어져요.' },
  arm_ck_z02: { mat: 'cloth', name: '안개 법사 망토', type: '망토', slot: 'cloak', cloak: 'mistcloak', req: 1, region: 1, armor: 3, hp: 6, color: [92, 112, 104], color2: [190, 210, 202], imp: { res_cold: 8 }, icon: 'arm_ck_001',
    desc: '안개를 엮어 지었다는 잿빛 풀색 망토예요. 굽이치는 안개 무늬가 천천히 흐르고, 아랫자락은 안개로 풀려 흩어져요. 걸으면 단에서 안개가 뒤로 길게 끌려요.' },
  // 마법사 장비 · 협곡·모래·해적 구간 (12/12): 별점술사 모자·모래 비단 장갑·모래 천 신·별점술사 망토·모래 별점판(모래 바다) 다섯. 붉은 천 두루마기·불씨 반지·재 막이 목걸이는 아이콘·설명·모습만 새로
  arm_hd_z03: { mat: 'cloth', name: '별점술사 모자', type: '투구', slot: 'head', req: 1, region: 10, helm: 'wizard', armor: 5, hp: 11, color: [44, 40, 98], color2: [214, 176, 90], hatH: .95, hatDroop: .45, astroRing: [214, 176, 96], hatStars: [255, 226, 130], imp: { mp: 12, res_fire: 6 }, icon: 'arm_hd_001',
    desc: '모래 바다 별점술사의 밤하늘 빛 뾰족 모자예요. 금빛 띠엔 해와 달을 새겼고, 원뿔을 비스듬히 두른 놋쇠 궤도 고리 위로 작은 별 하나가 돌아요. 원뿔에 박힌 별들이 차례로 반짝여요.' },
  arm_gl_z03: { mat: 'cloth', name: '모래 비단 장갑', type: '장갑', slot: 'hands', req: 1, region: 10, armor: 3, hp: 7, color: [214, 186, 136], color2: [226, 186, 90], bangles: [232, 192, 96], sandTrickle: [230, 204, 150], imp: { fire: 4 }, icon: 'arm_gl_001',
    desc: '모래빛 얇은 비단으로 지은 장갑이에요. 손목엔 금 팔찌를 셋씩 겹쳐 끼었고, 왼손 끝에선 고운 모래가 늘 조금씩 흘러내려요.' },
  arm_bt_z03: { mat: 'cloth', name: '모래 천 신', type: '장화', slot: 'feet', req: 1, region: 10, armor: 3, hp: 7, color: [160, 78, 50], color2: [226, 186, 90], curlToe: [232, 192, 96], slipper: 1, anklet: [232, 192, 96], steps: 'swirl', imp: { move: 4 }, icon: 'arm_bt_001',
    desc: '붉은 구릿빛 천으로 지은 모래 바다의 신이에요. 끝이 높이 말려 금빛 코를 달았고, 발목엔 작은 방울 달린 금 발찌를 찼어요. 디딘 자리에 작은 모래 회오리가 일었다 가라앉아요.' },
  arm_ck_z03: { mat: 'cloth', name: '별점술사 망토', type: '망토', slot: 'cloak', cloak: 'astro', req: 1, region: 10, armor: 4, hp: 7, color: [40, 38, 92], color2: [226, 190, 100], imp: { mp: 10 }, icon: 'arm_ck_001',
    desc: '밤하늘 빛 별점술사의 망토예요. 금실로 별을 수놓아 별자리를 이었고, 깃은 빳빳이 세웠어요. 수놓은 별이 하나씩 반짝이고, 걸으면 단에서 별 부스러기가 떨어져요.' },
  acc_rl_z03: { name: '모래 별점판', type: '유물', slot: 'relic', req: 1, region: 10, accent: [226, 190, 100], astrolabe: [210, 170, 90], imp: { mregen: 1 }, icon: 'acc_rl_001',
    desc: '별을 읽는 놋쇠 별점판이에요. 밤하늘 판에 별을 새기고 눈금 테를 둘렀어요. 허리 곁에 떠서 천천히 돌고, 가리키는 바늘이 늘 어딘가의 별을 따라 움직여요.' },
  // 마법사 장비 · 성채·서리 구간 (12/12): 서리 뾰족 모자·서리 법의·서리 비단 장갑·서리 천 신·서리 법사 망토(서리)·성채 마법서 조각(성채) 여섯. 얼음 눈 반지·서리 결정 반지·서리 이빨 목걸이는 아이콘·설명·모습만 새로
  arm_hd_z04: { mat: 'cloth', name: '서리 뾰족 모자', type: '투구', slot: 'head', req: 1, region: 3, helm: 'wizard', armor: 6, hp: 14, color: [92, 132, 182], color2: [232, 238, 246], hatH: .85, hatDroop: .8, hatFur: [236, 240, 248], hatIcicles: [196, 232, 255], hatCrystal: [170, 226, 255], imp: { mp: 14, res_cold: 6 }, icon: 'arm_hd_001',
    desc: '서릿빛 푸른 펠트로 지은 뾰족 모자예요. 흰 털을 두툼하게 두른 챙엔 고드름이 매달렸고, 끝에 맺힌 얼음 결정이 차갑게 빛나요.' },
  arm_ch_z04: { mat: 'cloth', name: '서리 법의', type: '상의', slot: 'chest', style: 'robe', req: 1, region: 3, armor: 11, hp: 27, color: [92, 130, 178], color2: [70, 100, 146], stripe: [76, 110, 158], tabard: false, robeTrim: [232, 238, 246], bell: 1, beltC: [196, 204, 220], legsC: [60, 80, 116], furCollar: [236, 240, 248], frostHem: [214, 238, 255], imp: { mp: 16 }, icon: 'arm_ch_001',
    desc: '서리 고원 마법사의 서릿빛 푸른 법의예요. 목엔 흰 털깃, 단엔 서리 결정이 맺혔어요. 둘레로 늘 눈송이가 천천히 흩날려요.' },
  arm_gl_z04: { mat: 'cloth', name: '서리 비단 장갑', type: '장갑', slot: 'hands', req: 1, region: 3, armor: 4, hp: 8, color: [222, 232, 246], color2: [236, 240, 248], furCuff: [236, 240, 248], frostHand: [170, 226, 255], imp: { mregen: .9 }, icon: 'arm_gl_001',
    desc: '하얀 비단에 흰 털 소맷부리를 단 장갑이에요. 손등엔 얼음 결정이 박혀 빛나고, 손끝에선 찬 김이 하얗게 피어올라요.' },
  arm_bt_z04: { mat: 'cloth', name: '서리 천 신', type: '장화', slot: 'feet', req: 1, region: 3, armor: 4, hp: 8, color: [92, 130, 178], color2: [236, 240, 248], curlToe: [190, 230, 255], slipper: 1, slipFur: [236, 240, 248], steps: 'rime', imp: { move: 4 }, icon: 'arm_bt_001',
    desc: '서릿빛 푸른 천에 흰 털 발목을 댄 신이에요. 끝엔 얼음 결정이 달렸고, 디딘 자리엔 서리꽃이 번졌다가 녹아 사라져요.' },
  arm_ck_z04: { mat: 'cloth', name: '서리 법사 망토', type: '망토', slot: 'cloak', cloak: 'frostcloak', req: 1, region: 3, armor: 5, hp: 9, color: [88, 126, 176], color2: [236, 242, 250], imp: { res_cold: 12 }, icon: 'arm_ck_001',
    desc: '서릿빛 푸른 망토에 흰 털깃을 두툼하게 둘렀어요. 눈송이를 수놓았고 단은 고드름처럼 뾰족해요. 걸으면 털깃에서 눈송이가 흩날려요.' },
  acc_rl_z04: { name: '성채 마법서 조각', type: '유물', slot: 'relic', req: 1, region: 4, accent: [120, 190, 255], grimoire: [64, 88, 148], imp: { mp: 16, mregen: 1 }, icon: 'acc_rl_001',
    desc: '성채 서고에서 찢겨 나간 두꺼운 마법서의 반쪽이에요. 쇠 모서리를 댄 쪽빛 표지에 푸른 마법진이 아직 빛나고, 왼어깨 곁에 떠서 쪽이 저절로 넘어가요.' },
  // 마법사 장비 · 오우거·화산 구간 (12/12): 주술사 뾰족 모자·주술 뼈 목걸이(오우거)·잿불 법의·잿불 비단 장갑·잿불 천 신(화산) 다섯. 잿불 망토·불씨 고리·용암 방울 반지·식지 않는 숯은 아이콘·설명·모습만 새로
  arm_hd_z05: { mat: 'cloth', name: '주술사 뾰족 모자', type: '투구', slot: 'head', req: 1, region: 11, helm: 'wizard', armor: 11, hp: 20, color: [126, 86, 56], color2: [78, 56, 42], hatH: .8, hatDroop: 1.6, hatHorns: [226, 210, 170], hatSkull: [232, 220, 186], hatFeathers: [190, 52, 40], imp: { mp: 20, wil: 3 }, icon: 'arm_hd_001',
    desc: '오우거 골짜기 주술사가 짐승 가죽을 기워 지은 뾰족 모자예요. 띠 양옆으로 뿔이 휘어 솟았고, 앞엔 작은 짐승 머리뼈, 뒤엔 붉은 깃을 꽂았어요. 축 늘어진 끝엔 뼈 구슬이 달랑거려요.' },
  arm_ch_z05: { mat: 'cloth', name: '잿불 법의', type: '상의', slot: 'chest', style: 'robe', req: 1, region: 5, armor: 18, hp: 44, color: [50, 44, 48], color2: [34, 30, 34], stripe: [42, 38, 42], tabard: false, robeTrim: [150, 58, 34], bell: 1, beltC: [120, 50, 32], legsC: [40, 34, 36], scorchHem: 1, emberCrack: [255, 120, 40], imp: { mp: 22, res_fire: 10 }, icon: 'arm_ch_001',
    desc: '화산재에 그을린 숯빛 법의예요. 앞섶과 단엔 잿불 빛 테를 둘렀고, 단 위로 용암 빛 금이 번져 숨 쉬듯 달아올라요. 걸을 때마다 불티가 피어올라요.' },
  arm_gl_z05: { mat: 'cloth', name: '잿불 비단 장갑', type: '장갑', slot: 'hands', req: 1, region: 5, armor: 7, hp: 12, color: [52, 46, 50], color2: [36, 32, 36], emberHand: [255, 110, 36], imp: { mregen: 1.2 }, icon: 'arm_gl_001',
    desc: '숯빛 비단으로 지은 장갑이에요. 손등엔 불꽃 무늬를 놓았고, 손끝은 잿불처럼 빨갛게 달아 있어요. 손끝에서 잿빛 연기가 가늘게 피어올라요.' },
  arm_bt_z05: { mat: 'cloth', name: '잿불 천 신', type: '장화', slot: 'feet', req: 1, region: 5, armor: 7, hp: 12, color: [50, 44, 48], color2: [96, 90, 94], curlToe: [255, 120, 40], slipper: 1, steps: 'ember', light: { c: [255, 120, 40], r: 1.4, k: .3 }, imp: { move: 5 }, icon: 'arm_bt_001',
    desc: '숯빛 천으로 지은 신이에요. 말려 올라간 코끝엔 잿불 방울이 달렸고, 옆으로 용암 빛 금이 번졌어요. 디딘 자리엔 불씨 발자국이 남았다가 천천히 식어요.' },
  acc_nk_z05: { name: '주술 뼈 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 11, accent: [226, 210, 170], chain: [78, 56, 42], boneNeck: [232, 220, 186], imp: { mp: 18, wil: 4 }, icon: 'acc_nk_001',
    desc: '질긴 가죽끈에 뼈 구슬과 작은 이빨을 꿰고, 가운데 이마에 붉은 칠을 한 작은 짐승 머리뼈를 매달았어요. 눈구멍 속에서 불빛이 깜빡이고, 아래로 깃 둘이 늘어져요.' },
  // 안개 늪에서만 나오는 것들 (region 1): a little stronger than the forest's, with their own look
  wpn_1h_002: { name: '안개 칼', type: '한손검', slot: 'main', hands: 1, req: 1, region: 1, min: 12, max: 17, interval: .30, range: 1.5, stat: '힘+민첩', kb: .4, hs: .06, groggy: 4, kind: 'slash',
    blade: [168, 214, 204], grip: [52, 70, 74], guard: [120, 140, 136], desc: '늪 안개를 머금은 듯 푸르스름한 칼날이에요. 방패와 함께 들 수 있어요.' },
  wpn_sp_002: { name: '늪 작살', type: '창', slot: 'main', hands: 2, req: 1, region: 1, min: 15, max: 21, interval: .38, range: 3.3, stat: '힘+민첩', kb: .5, hs: .06, groggy: 6, kind: 'thrust',
    blade: [150, 156, 160], shaft: [96, 84, 60], barbs: true, desc: '미늘이 달린 고기잡이 작살이에요. 창보다 조금 더 길어요.' },
  wpn_mc_002: { name: '닻 망치', type: '둔기', slot: 'main', hands: 2, req: 1, region: 1, min: 24, max: 35, interval: .59, range: 2.6, stat: '힘', kb: 1.2, hs: .11, groggy: 15, kind: 'smash',
    head: [104, 106, 112], shaft: [70, 60, 50], desc: '부서진 닻을 자루에 박은 망치예요. 그로기를 빨리 채워요.' },
  arm_hd_002: { mat: 'leather', name: '갈대 삿갓', type: '투구', slot: 'head', req: 1, region: 1, armor: 6, hp: 14, color: [176, 160, 96], color2: [110, 96, 56], cattail: [118, 70, 40],
    desc: '갈대를 엮은 넓은 삿갓이에요. 안개비를 막아 주고, 끈에는 부들 이삭 두 대를 꽂았어요.' },
  arm_ch_002: { mat: 'cloth', name: '기름 먹인 외투', type: '상의', slot: 'chest', req: 1, region: 1, armor: 11, hp: 26, color: [50, 82, 72], color2: [34, 54, 48], stripe: [44, 72, 64], tabard: false, collarUp: [44, 74, 64], toggles: [176, 136, 84], gloss: true,
    desc: '기름을 먹여 빗물이 구슬처럼 굴러떨어지는 늪빛 긴 외투예요. 깃을 높이 세워 턱까지 가리고, 나무 단추를 끈 고리에 끼워 여며요.' },
  arm_bt_002: { mat: 'leather', name: '늪 장화', type: '장화', slot: 'feet', req: 1, region: 1, armor: 4, hp: 6, imp: { move: 3 }, color: [44, 74, 64], color2: [30, 26, 22], waders: [44, 74, 64], mud: [98, 76, 50], steps: 'wet',
    desc: '허벅지까지 올라오는 기름 먹인 늪 장화예요. 아래쪽엔 늘 진흙이 말라붙어 있고, 걸으면 젖은 발자국이 남아요.' },
  acc_rg_003: { name: '두꺼비 눈 반지', type: '반지', slot: 'ring', req: 1, region: 1, accent: [236, 196, 60], toadEye: [240, 200, 60], imp: { onkill: 1, crit: 1 },
    desc: '오톨도톨한 두꺼비 가죽 가락지에 큰 노란 두꺼비 눈을 박았어요. 가로로 긴 눈동자가 가끔 끔뻑 감겼다 떠요. 사냥할수록 기운이 나요.' },
  acc_rl_003: { name: '등대 렌즈 조각', type: '유물', slot: 'relic', req: 1, region: 1, accent: [210, 240, 255], lensShard: [200, 232, 250], imp: { light: 8 },
    desc: '가라앉은 등대의 두꺼운 렌즈가 깨진 조각이에요. 어깨 곁에 떠서 천천히 돌고, 등대처럼 빛살이 한 바퀴씩 둘레를 쓸고 지나가요.' },   // 마법사 늪 (12/12)
  // 붉은 협곡에서만 나오는 것들 (region 2): heavier things for shells and fire
  wpn_ax_001: { name: '협곡 큰도끼', type: '도끼', slot: 'main', hands: 2, req: 1, region: 2, min: 28, max: 39, interval: .59, range: 2.6, stat: '힘', kb: .9, hs: .1, groggy: 12, kind: 'smash',
    head: [150, 150, 156], shaft: [96, 64, 44], axe: true, desc: '약탈자들이 쓰는 짧은 도끼예요. 내려찍는 무기라 갑충 등딱지를 잘 깨요.' },
  wpn_mc_003: { name: '등딱지 망치', type: '둔기', slot: 'main', hands: 2, req: 1, region: 2, min: 30, max: 42, interval: .62, range: 2.7, stat: '힘', kb: 1.4, hs: .13, groggy: 14, kind: 'smash',
    head: [150, 70, 50], shaft: [80, 56, 44], desc: '바위 갑충의 등딱지를 통째로 자루에 박았어요. 무겁지만 그로기를 가장 빨리 채워요.' },
  wpn_bw_002: { name: '약탈자 각궁', type: '활', slot: 'main', hands: 2, req: 1, region: 2, min: 12, max: 18, interval: .42, range: 9.5, stat: '민첩', kb: .25, hs: .03, groggy: 3, kind: 'shoot',
    desc: '뿔과 나무를 덧대 만든 짧고 센 활이에요. 버들 활보다 조금 더 멀리 날아가요.' },
  shd_002: { name: '등딱지 방패', type: '방패', slot: 'off', req: 1, region: 2, armor: 8, block: 18, color: [140, 66, 48], color2: [90, 44, 36],
    desc: '갑충 등딱지를 펴서 만든 방패예요. 가볍고 단단해요.' },
  arm_hd_003: { mat: 'plate', name: '갑충 투구', type: '투구', slot: 'head', req: 1, region: 2, armor: 9, hp: 16, color: [130, 60, 44],
    desc: '작은 갑충의 머리 껍질을 다듬은 투구예요.' },
  arm_ch_003: { mat: 'cloth', name: '붉은 천 두루마기', type: '상의', slot: 'chest', req: 1, region: 2, armor: 10, hp: 28, imp: { res_fire: 8 }, color: [170, 60, 44], color2: [128, 44, 34], stripe: [150, 50, 38], tabard: false, robeTrim: [214, 182, 124], beltC: [214, 182, 124], legsC: [72, 40, 36], scarf: [222, 196, 140], scorchHem: [255, 140, 50],
    desc: '모래바람과 불똥을 막는 붉은 두루마기예요. 목엔 모래빛 목도리를 감아 한 자락을 늘어뜨렸고, 단은 불똥에 그을려 검게 탔는데 군데군데 아직 잿불이 깜빡여요.' },   // 마법사 협곡 (12/12)
  acc_rg_004: { name: '불씨 반지', type: '반지', slot: 'ring', req: 1, region: 2, accent: [255, 150, 60], emberRing: [255, 150, 60], imp: { fire: 6 },
    desc: '구릿빛 가락지에 꺼지지 않는 잿불 보석을 물렸어요. 끼고 있으면 손 위에 작은 불꽃이 일렁이고, 때릴 때마다 불이 옮겨 붙어요.' },   // 마법사 협곡 (12/12)
  acc_nk_002: { name: '재 막이 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 2, accent: [255, 130, 50], ashBeads: [200, 194, 188], ashCore: [255, 130, 50], imp: { res_fire: 12 },
    desc: '하얗게 식은 재를 굳힌 구슬을 검은 끈에 꿰고, 가운데 금이 간 검은 돌을 매달았어요. 돌 틈에서 잿불이 숨 쉬듯 밝아졌다 어두워져요. 불을 잘 막아요.' },   // 마법사 협곡 (12/12)
  // 서리 고원에서만 나오는 것들 (region 3): ice-forged gear for the snow, strong against packs and giants
  wpn_2h_002: { name: '빙하 대검', type: '양손검', slot: 'main', hands: 2, req: 1, region: 3, min: 32, max: 44, interval: .52, range: 1.9, stat: '힘', kb: 1, hs: .1, groggy: 10, kind: 'cleave', imp: { cold: 6 },
    blade: [190, 226, 250], desc: '빙하를 깎아 벼린 커다란 칼이에요. 베인 자리에 서리가 앉아 적이 느려져요.' },
  wpn_sp_003: { name: '고드름 창', type: '창', slot: 'main', hands: 2, req: 1, region: 3, min: 22, max: 30, interval: .38, range: 3.4, stat: '힘+민첩', kb: .5, hs: .06, groggy: 6, kind: 'thrust',
    blade: [214, 238, 255], shaft: [90, 110, 140], desc: '처마에서 떨어진 고드름처럼 길고 뾰족해요. 늑대 무리를 멀리서 찔러 막기 좋아요.' },
  wpn_bw_003: { name: '서리뿔 장궁', type: '활', slot: 'main', hands: 2, req: 1, region: 3, min: 17, max: 24, interval: .44, range: 10.5, stat: '민첩', kb: .25, hs: .03, groggy: 3, kind: 'shoot',
    desc: '서리 늑대의 뿔과 눈잣나무로 만든 긴 활이에요. 지금까지 활 중 가장 멀리 날아가요.' },
  shd_003: { name: '얼음 성벽 방패', type: '방패', slot: 'off', req: 1, region: 3, armor: 13, block: 22, imp: { res_cold: 8 }, color: [150, 196, 230], color2: [80, 110, 150],
    desc: '두꺼운 얼음판을 쇠테로 묶었어요. 무겁지만 거인의 주먹도 막아요.' },
  arm_hd_004: { mat: 'fur', name: '털가죽 두건', type: '투구', slot: 'head', req: 1, region: 3, armor: 12, hp: 24, imp: { res_cold: 6 }, color: [206, 210, 218], color2: [126, 134, 150], wolfHead: [206, 210, 218],
    desc: '서리 늑대 머리 가죽을 통째로 뒤집어쓴 두건이에요. 이마 위로 늑대 주둥이와 뾰족한 귀가 솟고, 등으로는 잿빛 털가죽이 길게 늘어져요. 눈보라 속에서도 귀가 시리지 않아요.' },
  arm_ch_004: { mat: 'fur', name: '눈보라 털외투', type: '상의', slot: 'chest', req: 1, region: 3, armor: 16, hp: 40, imp: { res_cold: 10 }, color: [104, 112, 134], color2: [70, 76, 96], stripe: [92, 100, 122], tabard: false, snowRuff: [238, 240, 246], icicles: [196, 232, 252],
    desc: '두꺼운 털을 겹겹이 기운 긴 외투예요. 목둘레엔 얼굴까지 덮는 커다란 흰 털깃, 어깨엔 눈이 소복이 쌓였고 단 끝엔 고드름이 달렸어요. 냉기 저항이 붙어 있어요.' },
  arm_bt_003: { mat: 'fur', name: '얼음 발톱 장화', type: '장화', slot: 'feet', req: 1, region: 3, armor: 7, hp: 10, imp: { move: 5 }, color: [90, 104, 126], color2: [58, 68, 86], crampon: [184, 192, 206], frostCrust: [218, 238, 252], steps: 'claw',
    desc: '바닥에 쇠 발톱을 박은 장화예요. 가죽끈으로 동여맨 발톱이 빙판을 긁고 장화 목엔 서리가 하얗게 앉았어요. 밟은 자리엔 발톱 자국과 얼음 부스러기가 남아요.' },
  acc_rg_005: { name: '서리 결정 반지', type: '반지', slot: 'ring', req: 1, region: 3, accent: [170, 226, 255], snowRing: [200, 236, 255], imp: { cold: 8 },
    desc: '녹지 않는 큰 눈 결정을 세운 은반지예요. 손 위에 눈 결정이 떠서 천천히 돌고, 때릴 때마다 냉기가 옮겨 붙어요.' },   // 마법사 서리 (12/12)
  // 무너진 성채 (region 4): 번개를 막는 쇠붙이
  wpn_1h_003: { name: '성채 기사검', type: '한손검', slot: 'main', hands: 1, req: 1, region: 4, min: 17, max: 22, interval: .30, range: 1.5, stat: '힘+민첩', kb: .4, hs: .06, groggy: 5, kind: 'slash', icon: 'wpn_1h_001',
    blade: [214, 222, 240], desc: '성채 기사들이 차던 곧은 검이에요. 가볍고 빨라요.' },
  wpn_mc_004: { name: '피뢰침 철퇴', type: '둔기', slot: 'main', hands: 2, req: 1, region: 4, min: 28, max: 39, interval: .59, range: 2.6, stat: '힘', kb: 1.2, hs: .11, groggy: 16, kind: 'smash', imp: { light: 6 }, icon: 'wpn_mc_002',
    head: [200, 200, 140], shaft: [70, 70, 80], desc: '탑 꼭대기 피뢰침을 뽑아 만든 철퇴예요. 방패 든 적을 깨기 좋아요.' },
  shd_004: { name: '성벽 큰방패', type: '방패', slot: 'off', req: 1, region: 4, armor: 18, block: 24, imp: { res_light: 8 }, color: [110, 118, 140], color2: [60, 64, 80], icon: 'shd_001',
    desc: '성벽 조각처럼 크고 무거운 방패예요. 번개 저항이 붙어 있어요.' },
  arm_ch_005: { mat: 'mail', name: '번개 막이 사슬갑옷', type: '상의', slot: 'chest', req: 1, region: 4, armor: 22, hp: 50, imp: { res_light: 10 }, color: [130, 136, 150], color2: [80, 84, 100], stripe: [112, 118, 132], tabard: false, emblem: [240, 200, 92], rods: [204, 116, 56], icon: 'arm_ch_001',
    desc: '고리 사이에 구리선을 엮은 사슬갑옷이에요. 번개를 땅으로 흘려 보내요.' },
  // 잿빛 화산 (region 5)
  wpn_ax_002: { name: '흑요석 도끼', type: '도끼', slot: 'main', hands: 2, req: 1, region: 5, min: 42, max: 57, interval: .59, range: 2.6, stat: '힘', kb: .9, hs: .1, groggy: 14, kind: 'smash', imp: { fire: 8 }, icon: 'wpn_ax_001',
    head: [60, 50, 80], shaft: [50, 40, 36], axe: true, desc: '흑요석을 쪼개 날을 세운 도끼예요. 베인 자리가 달아올라요.' },
  wpn_bw_004: { name: '재 까마귀 활', type: '활', slot: 'main', hands: 2, req: 1, region: 5, min: 20, max: 28, interval: .42, range: 10.5, stat: '민첩', kb: .25, hs: .03, groggy: 3, kind: 'shoot', icon: 'wpn_bw_002',
    desc: '까마귀 깃을 단 검은 활이에요. 화살이 재를 끌고 날아가요.' },
  arm_hd_005: { mat: 'plate', name: '분화구 투구', type: '투구', slot: 'head', req: 1, region: 5, armor: 18, hp: 36, imp: { res_fire: 10 }, color: [70, 58, 58], color2: [44, 34, 36], helm: 'helm', crater: [255, 124, 40], icon: 'arm_hd_003',
    desc: '용암에 담금질한 무거운 투구예요. 불을 잘 막아요.' },
  acc_rg_006: { name: '용암 방울 반지', type: '반지', slot: 'ring', req: 1, region: 5, accent: [255, 120, 40], lavaDrop: [255, 120, 40], imp: { fire: 12 }, icon: 'acc_rg_004',
    desc: '흑요석 받침에 녹은 용암 방울을 맺은 금반지예요. 끼고 있으면 왼손 끝에 용암이 방울져 부풀었다가 똑 떨어져 바닥에서 지글거려요.' },   // 마법사 화산 (12/12)
  // 폭풍 첨탑 (region 6)
  wpn_sp_004: { name: '폭풍 작살', type: '창', slot: 'main', hands: 2, req: 1, region: 6, min: 29, max: 40, interval: .38, range: 3.5, stat: '힘+민첩', kb: .5, hs: .06, groggy: 7, kind: 'thrust', imp: { light: 10 }, icon: 'wpn_sp_003',
    blade: [255, 240, 160], shaft: [80, 90, 130], desc: '찌를 때마다 끝에서 번개가 튀는 창이에요.' },
  wpn_dg_002: { name: '깃털 단검', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, region: 6, min: 13, max: 18, interval: .2, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 2, kind: 'stab', icon: 'wpn_dg_001',
    desc: '천둥 깃털 새의 깃처럼 가벼운 단검이에요.' },
  arm_bt_004: { mat: 'cloth', name: '구름 걷는 장화', type: '장화', slot: 'feet', req: 1, region: 6, armor: 12, hp: 18, imp: { move: 8 }, color: [206, 214, 232], color2: [124, 170, 214], bootTrim: [124, 170, 214], clouds: [236, 240, 250], windCurl: [220, 236, 248], steps: 'gale', icon: 'arm_bt_001',
    desc: '하늘빛 테를 두른 흰 가죽 장화예요. 발목엔 바람 자락이 감아 돌고, 발밑엔 뭉게구름이 받쳐 줘요. 걸음마다 작은 바람 회오리가 일어요.' },   // 마법사 폭풍 (12/12)
  acc_nk_003: { name: '피뢰 목걸이', type: '목걸이', slot: 'neck', req: 1, region: 6, accent: [130, 200, 255], chain: [30, 28, 36], boltStone: [130, 200, 255], imp: { res_light: 15 }, icon: 'acc_nk_002',
    desc: '번개를 삼키는 매끈한 검은 돌을 검은 끈에 꿰었어요. 돌 속에서 푸른 번개 결이 기어다니고, 둘레로 정전기가 탁탁 튀어요.' },   // 마법사 폭풍 (12/12)
  // 별빛 틈 (region 7)
  wpn_2h_003: { name: '별빛 대검', type: '양손검', slot: 'main', hands: 2, req: 1, region: 7, min: 43, max: 60, interval: .52, range: 1.9, stat: '힘', kb: 1, hs: .1, groggy: 12, kind: 'cleave', imp: { fire: 5, cold: 5, light: 5 }, icon: 'wpn_2h_002',
    blade: [230, 210, 255], desc: '깨진 밤하늘 조각을 벼린 대검이에요. 세 속성이 고루 실려요.' },
  wpn_bw_005: { name: '별자리 활', type: '활', slot: 'main', hands: 2, req: 1, region: 7, min: 27, max: 37, interval: .42, range: 11, stat: '민첩', kb: .25, hs: .03, groggy: 4, kind: 'shoot', icon: 'wpn_bw_003',
    desc: '활대에 별자리가 새겨져 있어요. 가장 멀리 날아가는 활이에요.' },
  arm_ch_006: { mat: 'cloth', name: '밤하늘 망토', type: '상의', slot: 'chest', req: 1, region: 7, armor: 30, hp: 70, imp: { res_fire: 8, res_cold: 8, res_light: 8 }, color: [38, 32, 66], color2: [28, 24, 50], stripe: [34, 28, 58], tabard: false, robeTrim: [150, 120, 230], bell: 1, beltC: [150, 120, 230], legsC: [30, 26, 50], robeSky: [170, 140, 240], starMantle: [80, 64, 146], icon: 'arm_ch_002',
    desc: '밤하늘을 그대로 지어 입은 듯한 겉옷이에요. 디더 점 같은 별이 박혀 반짝이고, 은하수가 옷자락을 휘감아 천천히 흘러요. 어깨엔 짧은 별밤 자락을 덮었어요. 세 속성을 고루 막아요.' },   // 마법사 틈 (12/12)
  acc_rl_004: { name: '떠도는 점 결정', type: '유물', slot: 'relic', req: 1, region: 7, accent: [190, 160, 255], dotCrystal: [176, 146, 240], imp: { crit: 5, light: 6 }, icon: 'acc_rl_003',
    desc: '떠도는 점이 흩어지며 남긴 보랏빛 팔면체 결정이에요. 허리 곁에 떠서 돌다가, 가끔 점으로 흩어졌다 다시 모여요.' },   // 마법사 틈 (12/12)
  // 고유: only bosses drop these, always with the same powers
  uq_ordun: { name: '오르둔의 심장돌', type: '유물', slot: 'relic', req: 1, fixed: 'ordun', imp: { hp: 30, armor: 12, regen: 1.5 },
    desc: '뿌리 거인의 가슴에서 빛나던 돌이에요. 쥐고 있으면 몸이 바위처럼 단단해져요. 뿌리 거인 오르둔에게서만 나와요.' },
  uq_keeper: { name: '등대지기의 등불', type: '유물', slot: 'relic', req: 1, fixed: 'keeper', imp: { light: 15, crit: 4, move: 5 },
    desc: '하르벤이 놓지 않던 작은 등불이에요. 불빛이 번개처럼 적 사이를 튀어요. 등대지기 망령 하르벤에게서만 나와요.' },
  uq_frost: { name: '이스베른의 얼음 왕관', type: '유물', slot: 'relic', req: 1, fixed: 'frost', imp: { cold: 15, hp: 40, res_cold: 20 },
    desc: '서리 거인의 머리에서 떨어진 고드름 왕관이에요. 쥐면 손끝에서 냉기가 흘러나와요. 서리 거인 이스베른에게서만 나와요.' },
  uq_lord: { mat: 'plate', name: '성주의 빈 왕관', type: '투구', slot: 'head', req: 1, fixed: 'lord', armor: 26, hp: 60, imp: { res_light: 20, block: 8 }, color: [214, 200, 120], icon: 'arm_hd_003',
    desc: '주인 없는 왕좌 위에 놓여 있던 왕관이에요. 빈 왕좌의 성주에게서만 나와요.' },
  uq_ash2: { name: '재의 군주의 홀', type: '둔기', slot: 'main', hands: 2, req: 1, fixed: 'ashlord', min: 52, max: 72, interval: .62, range: 2.7, stat: '힘', kb: 1.4, hs: .13, groggy: 16, kind: 'smash', imp: { fire: 20 }, icon: 'wpn_mc_003',
    head: [255, 120, 50], shaft: [40, 36, 40], desc: '끝에서 늘 불이 타는 홀이에요. 재의 군주에게서만 나와요.' },
  uq_storm: { name: '번개빛 날개', type: '유물', slot: 'relic', req: 1, fixed: 'stormward', imp: { light: 20, move: 8, crit: 4 }, icon: 'acc_rl_002',
    desc: '수호자의 등에서 떨어진 빛 깃털이에요. 번개빛 수호자에게서만 나와요.' },
  uq_rift: { name: '틈의 조각', type: '유물', slot: 'relic', req: 1, fixed: 'rift', imp: { fire: 15, cold: 15, light: 15, hp: 60 }, icon: 'acc_rl_003',
    desc: '닫힌 별빛 틈에서 남은 마지막 조각이에요. 틈을 지키는 것에게서만 나와요.' },
  // 보스마다 고유 셋: 11 more so every boss has its own three (with the plan's 6 they make 24)
  uq_ordun2: { mat: 'leather', name: '뿌리왕의 손아귀', type: '장갑', slot: 'hands', req: 1, fixed: 'ordun', armor: 8, hp: 20, imp: { atk: 8, regen: 1 }, color: [96, 120, 70], icon: 'arm_gl_001',
    desc: '오르둔의 손가락뿌리를 엮어 만든 장갑이에요. 움켜쥘수록 힘이 차올라요. 뿌리 거인 오르둔에게서만 나와요.' },
  uq_queen: { name: '두르감의 늪쇠 칼', type: '한손검', slot: 'main', hands: 1, req: 1, fixed: 'queen', min: 16, max: 22, interval: .28, range: 1.7, stat: '힘+민첩', kb: .5, hs: .06, groggy: 5, kind: 'slash', imp: { onkill: 3, cold: 8 }, icon: 'wpn_1h_002',
    blade: [120, 170, 110], desc: '두르감이 몽둥이에 박아 두던 녹슨 쇠날을 떼어 갈아 낸 칼이에요. 쓰러뜨릴 때마다 생기가 돌아와요. 검은물 거한 두르감에게서만 나와요.' },
  uq_queen2: { name: '거한의 코뚜레 반지', type: '반지', slot: 'ring', req: 1, fixed: 'queen', imp: { res_cold: 20, mp: 25, mregen: 1.5 }, icon: 'acc_rg_003',
    desc: '두르감이 코에 꿰고 다니던 쇠고리에 늪바닥 검은 진주를 박은 반지예요. 마나가 늪물처럼 고여요. 검은물 거한 두르감에게서만 나와요.' },
  uq_redback: { name: '붉은등 껍질 방패', type: '방패', slot: 'off', req: 1, fixed: 'redback', armor: 16, block: 26, imp: { res_fire: 20, hp: 30 }, color: [180, 60, 40], color2: [80, 30, 24], icon: 'shd_002',
    desc: '우두머리의 붉은 등딱지를 통째로 떼어 낸 방패예요. 불길을 튕겨 내요. 붉은등 우두머리에게서만 나와요.' },
  uq_redback2: { name: '집게발 쌍단검', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, fixed: 'redback', min: 11, max: 15, interval: .18, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 3, kind: 'stab', imp: { crit: 8, fire: 8 }, icon: 'wpn_dg_001',
    blade: [220, 90, 60], desc: '집게발 끝을 갈아 만든 단검이에요. 찌른 자리가 불에 덴 듯 화끈거려요. 붉은등 우두머리에게서만 나와요.' },
  uq_brood: { name: '여왕의 독니', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, fixed: 'brood', min: 8, max: 12, interval: .18, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 3, kind: 'stab', imp: { crit: 7, aspd: 6 }, icon: 'wpn_dg_001',
    blade: [232, 222, 206], desc: '아르케나의 휘어진 독니를 뽑아 자루를 감은 단검이에요. 빠르게 찌를수록 급소가 잘 보여요. 거미 여왕 아르케나에게서만 나와요.' },
  uq_brood2: { mat: 'cloth', name: '은실 잣는 장갑', type: '장갑', slot: 'hands', req: 1, fixed: 'brood', armor: 6, hp: 16, imp: { aspd: 7, move: 6 }, color: [206, 196, 222], color2: [150, 40, 60], icon: 'arm_gl_001',
    desc: '여왕의 방에 걸린 은빛 실로 짠 장갑이에요. 가볍고 질겨서 손이 저절로 빨라져요. 거미 여왕 아르케나에게서만 나와요.' },
  uq_gobking: { name: '짤그락의 방울 홀', type: '둔기', slot: 'main', hands: 2, req: 1, fixed: 'gobking', min: 25, max: 35, interval: .59, range: 2.6, stat: '힘', kb: 1.2, hs: .11, groggy: 16, kind: 'smash', imp: { gold: 30, crit: 4 }, icon: 'wpn_mc_001',
    head: [240, 196, 76], shaft: [196, 148, 56], desc: '짤그락이 흔들며 부하를 부르던 금 방울 홀이에요. 때릴 때마다 짤랑, 금화가 더 잘 떨어져요. 고블린 왕 짤그락에게서만 나와요.' },
  uq_gobking2: { mat: 'plate', name: '짤그락의 냄비 왕관', type: '투구', slot: 'head', req: 1, fixed: 'gobking', armor: 12, hp: 24, imp: { gold: 25, hp: 20, res_fire: 10 }, color: [176, 112, 66], icon: 'arm_hd_001',
    desc: '찌그러진 구리 냄비에 숟가락·포크·금 가시를 꽂아 만든 왕관이에요. 우스꽝스럽지만 단단하고, 쓰면 반짝이는 게 눈에 잘 띄어요. 고블린 왕 짤그락에게서만 나와요.' },
  uq_whale: { name: '우르사크의 뼈작살', type: '창', slot: 'main', hands: 2, req: 1, fixed: 'sandwhale', min: 26, max: 36, interval: .38, range: 3.4, stat: '힘+민첩', kb: .7, hs: .07, groggy: 7, kind: 'thrust', imp: { atk: 10, res_fire: 12 }, icon: 'wpn_sp_002',
    blade: [236, 222, 190], shaft: [138, 100, 66], orb: [255, 184, 60], desc: '우르사크의 등에 박혀 있던 옛 작살을 고래뼈로 다시 깎은 거예요. 미늘이 셋이라 한 번 물면 놓지 않아요. 모래고래 우르사크에게서만 나와요.' },
  uq_whale2: { name: '모래 노래 고둥', type: '목걸이', slot: 'neck', req: 1, fixed: 'sandwhale', imp: { res_fire: 18, mp: 30, move: 6 }, icon: 'acc_nk_002',
    desc: '우르사크의 숨구멍 곁에 박혀 있던 소라 고둥에 실을 꿴 목걸이예요. 귀에 대면 모래 바다 밑 노래가 들리고, 발걸음이 모래 위를 미끄러지듯 가벼워져요. 모래고래 우르사크에게서만 나와요.' },
  uq_corsair: { name: '모르그의 해적검', type: '한손검', slot: 'main', hands: 1, req: 1, fixed: 'corsair', form: 'saber', min: 17, max: 24, interval: .27, range: 1.7, stat: '힘+민첩', kb: .5, hs: .06, groggy: 5, kind: 'slash', imp: { crit: 6, gold: 20 }, icon: 'wpn_1h_002',
    blade: [226, 230, 238], guard: [226, 186, 90], desc: '모르그가 허리띠에 차고 다니던 굽은 해적검이에요. 닻을 휘두르느라 뽑을 일이 거의 없었지만, 금 손잡이 고리 끝의 작은 해골만은 늘 반짝반짝 닦아 뒀대요. 붉은수염 선장 모르그에게서만 나와요.' },
  uq_corsair2: { mat: 'leather', name: '모르그의 해골 모자', type: '투구', slot: 'head', req: 1, fixed: 'corsair', armor: 12, hp: 24, imp: { gold: 20, crit: 5, move: 5 }, color: [74, 48, 32], color2: [236, 230, 214], icon: 'arm_hd_001',
    desc: '앞에 흰 해골 문장을 박은 작은 갈색 해적 모자예요. 모르그의 큰 머리엔 늘 작아 보였지만 한 번도 벗은 적이 없대요. 바닷바람에 절어 뻣뻣하지만, 쓰면 발걸음이 가볍고 눈이 매서워져요. 붉은수염 선장 모르그에게서만 나와요.' },
  uq_ogre: { name: '바르곤의 선돌 몽둥이', type: '둔기', slot: 'main', hands: 2, req: 1, fixed: 'ogrechief', min: 44, max: 62, interval: .66, range: 2.8, stat: '힘', kb: 1.7, hs: .14, groggy: 18, kind: 'smash', imp: { hp: 50, atk: 10 }, icon: 'wpn_mc_003',
    head: [158, 150, 136], shaft: [118, 84, 54], orb: [255, 170, 70], desc: '바르곤이 굴 입구의 선돌을 뽑아 가죽끈으로 통나무에 묶은 몽둥이예요. 새겨진 옛 그림이 맞힐 때마다 붉게 달아올라요. 오우거 대족장 바르곤에게서만 나와요.' },
  uq_ogre2: { mat: 'leather', name: '대주술사의 해골 가면', type: '투구', slot: 'head', req: 1, fixed: 'ogrechief', armor: 14, hp: 28, imp: { mp: 30, mregen: 2, res_cold: 15 }, color: [226, 212, 180], color2: [96, 200, 140], icon: 'arm_hd_001',
    desc: '바르곤이 성나면 뒤집어쓰던 늙은 주술사들의 가면이에요. 눈구멍 속에서 초록 불이 흔들리고, 쓰면 마나가 차오르는 소리가 들려요. 오우거 대족장 바르곤에게서만 나와요.' },
  uq_lord2: { name: '왕좌 수호 대검', type: '양손검', slot: 'main', hands: 2, req: 1, fixed: 'lord', min: 40, max: 54, interval: .52, range: 1.9, stat: '힘', kb: 1.1, hs: .1, groggy: 12, kind: 'cleave', imp: { light: 12, armor: 10 }, icon: 'wpn_2h_002',
    blade: [200, 206, 220], desc: '빈 왕좌 옆에 꽂혀 있던 의장 대검이에요. 휘두르면 번개가 칼등을 타고 흘러요. 빈 왕좌의 성주에게서만 나와요.' },
  uq_frost2: { name: '눈보라 장궁', type: '활', slot: 'main', hands: 2, req: 1, fixed: 'frost', min: 24, max: 33, interval: .42, range: 11, stat: '민첩', kb: .3, hs: .03, groggy: 4, kind: 'shoot', imp: { cold: 18, crit: 4 }, icon: 'wpn_bw_003',
    desc: '이스베른의 갈비뼈를 휘어 만든 장궁이에요. 화살마다 눈보라가 따라붙어요. 서리 거인 이스베른에게서만 나와요.' },
  uq_ash3: { mat: 'plate', name: '용암 걸음 장화', type: '장화', slot: 'feet', req: 1, fixed: 'ashlord', armor: 12, hp: 24, imp: { move: 10, res_fire: 25 }, color: [70, 40, 30], icon: 'arm_bt_003',
    desc: '식은 용암을 깎아 만든 장화예요. 뜨거운 땅도 가볍게 건너요. 재의 군주에게서만 나와요.' },
  uq_storm2: { name: '천둥 부르는 창', type: '창', slot: 'main', hands: 2, req: 1, fixed: 'stormward', min: 34, max: 46, interval: .36, range: 3.6, stat: '힘+민첩', kb: .6, hs: .07, groggy: 8, kind: 'thrust', imp: { light: 22, aspd: 6 }, icon: 'wpn_sp_003',
    blade: [220, 230, 255], desc: '첨탑 꼭대기 피뢰침을 뽑아 만든 창이에요. 찌를 때마다 하늘이 응답해요. 번개빛 수호자에게서만 나와요.' },
  uq_rift2: { name: '별을 꿴 목걸이', type: '목걸이', slot: 'neck', req: 1, fixed: 'rift', imp: { res_fire: 15, res_cold: 15, res_light: 15, crit: 6, mp: 30 }, icon: 'acc_nk_002',
    desc: '틈 너머 별 셋을 실에 꿰어 만든 목걸이예요. 세 속성이 모두 비켜 가요. 틈을 지키는 것에게서만 나와요.' },
  uq_keeper2: { name: '가라앉은 등대 렌즈', type: '목걸이', slot: 'neck', req: 1, fixed: 'keeper', imp: { light: 10, gold: 25, mregen: 2 }, icon: 'acc_nk_002',
    desc: '물에 잠긴 등대의 렌즈 조각이에요. 어둠 속 금빛을 먼저 찾아내요. 등대지기 망령 하르벤에게서만 나와요.' },
  // 지팡이 고유: 보스마다 하나씩
  uq_keeper3: { name: '하르벤의 등불 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'keeper', min: 16, max: 23, interval: .44, range: 8, stat: '의지', kb: .3, hs: .04, groggy: 4, kind: 'staff', imp: { light: 12, mregen: 1.5 }, icon: 'wpn_st_002',
    orb: [255, 230, 140], shaft: [70, 80, 96], desc: '등대지기가 짚고 다니던 지팡이예요. 끝의 등불에서 번개가 튀어요. 등대지기 망령 하르벤에게서만 나와요.' },
  uq_queen3: { name: '늪바닥 뿌리 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'queen', min: 20, max: 28, interval: .46, range: 8, stat: '의지', kb: .3, hs: .04, groggy: 5, kind: 'staff', imp: { cold: 12, mp: 30 }, icon: 'wpn_st_002',
    orb: [120, 220, 170], shaft: [60, 80, 60], desc: '두르감의 몽둥이에서 쪼개 낸 늪나무 뿌리예요. 끝에 박힌 늪돌에서 안개처럼 차가운 기운이 흘러요. 검은물 거한 두르감에게서만 나와요.' },
  uq_ash4: { name: '꺼지지 않는 잿불 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'ashlord', min: 34, max: 48, interval: .5, range: 8.5, stat: '의지', kb: .4, hs: .05, groggy: 6, kind: 'staff', imp: { fire: 22, crit: 4 }, icon: 'wpn_st_003',
    orb: [255, 90, 30], shaft: [40, 34, 36], desc: '재의 군주의 왕좌 아래 묻혀 있던 지팡이예요. 끝의 불씨가 절대 꺼지지 않아요. 재의 군주에게서만 나와요.' },
  uq_storm3: { name: '폭풍눈 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'stormward', min: 40, max: 56, interval: .46, range: 9, stat: '의지', kb: .4, hs: .05, groggy: 7, kind: 'staff', imp: { light: 24, aspd: 6 }, icon: 'wpn_st_004',
    orb: [200, 220, 255], shaft: [150, 160, 200], desc: '폭풍의 눈을 수정에 가둔 지팡이예요. 들고 있으면 머리칼이 곤두서요. 번개빛 수호자에게서만 나와요.' },
  uq_rift3: { name: '세 별의 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'rift', min: 46, max: 64, interval: .46, range: 9, stat: '의지', kb: .4, hs: .05, groggy: 7, kind: 'staff', imp: { fire: 14, cold: 14, light: 14 }, icon: 'wpn_st_004',
    orb: [230, 180, 255], shaft: [60, 50, 90], desc: '틈 너머 별 셋을 끝에 얹은 지팡이예요. 불과 얼음과 번개가 번갈아 빛나요. 틈을 지키는 것에게서만 나와요.' },
  // 보스 망토 (12/4): 보스마다 제 모습의 망토 (crest: 등 문장)
  uq_ordun3: { mat: 'fur', name: '뿌리왕의 이끼 망토', type: '망토', slot: 'cloak', cloak: 'moss', req: 1, fixed: 'ordun', armor: 6, hp: 18, imp: { hp: 25, regen: 1.5 }, color: [72, 104, 56], color2: [98, 74, 52], icon: 'arm_ck_001',
    desc: '오르둔이 어깨에 지고 다니던 이끼 덩이를 떼어 낸 망토예요. 뿌리가 얽힌 자락에 작은 버섯이 빛나요. 뿌리 거인 오르둔에게서만 나와요.' },
  uq_brood3: { mat: 'cloth', name: '아르케나의 은실 망토', type: '망토', slot: 'cloak', cloak: 'web', req: 1, fixed: 'brood', armor: 6, hp: 14, imp: { aspd: 6, res_cold: 10 }, color: [214, 208, 226], color2: [150, 40, 60], icon: 'arm_ck_001',
    desc: '여왕이 고치를 잣던 은실로 짠 망토예요. 등에 거미줄 무늬가 이슬처럼 반짝이고, 핏빛 모래시계가 하나 수놓여 있어요. 거미 여왕 아르케나에게서만 나와요.' },
  uq_corsair3: { mat: 'cloth', name: '모르그의 검은 돛', type: '망토', slot: 'cloak', cloak: 'sail', req: 1, fixed: 'corsair', armor: 10, hp: 22, imp: { gold: 25, move: 5 }, color: [40, 38, 44], color2: [236, 230, 214], icon: 'arm_ck_001',
    desc: '해적선 맨 위 돛을 찢어 두른 망토예요. 해골 문장 아래로 포탄 구멍이 뚫려 있어요. 붉은수염 선장 모르그에게서만 나와요.' },
  uq_frost3: { mat: 'fur', name: '이스베른의 설인 털가죽', type: '망토', slot: 'cloak', cloak: 'fur', req: 1, fixed: 'frost', armor: 12, hp: 30, imp: { res_cold: 25, hp: 30 }, color: [196, 190, 220], color2: [244, 242, 250], crest: 'horn', icon: 'arm_ck_001',
    desc: '보랏빛 설인 털가죽을 통째로 두른 망토예요. 숫양 뿔 고리로 여미고, 털끝에 늘 서리가 맺혀요. 서리 거인 이스베른에게서만 나와요.' },
  uq_lord3: { mat: 'cloth', name: '빈 왕좌의 진홍 망토', type: '망토', slot: 'cloak', cloak: 'royal', req: 1, fixed: 'lord', armor: 14, hp: 30, imp: { res_light: 15, armor: 8 }, color: [150, 28, 40], color2: [226, 196, 110], crest: 'crown', icon: 'arm_ck_001',
    desc: '성주의 속 빈 갑옷이 끌고 다니던 진홍 망토예요. 금실 왕관 문장이 등에 수놓여 있어요. 빈 왕좌의 성주에게서만 나와요.' },
  uq_storm4: { mat: 'cloth', name: '번개빛 깃 망토', type: '망토', slot: 'cloak', cloak: 'feather', req: 1, fixed: 'stormward', armor: 14, hp: 28, imp: { move: 8, light: 12 }, color: [222, 228, 244], color2: [255, 222, 120], crest: 'bolt', icon: 'arm_ck_001',
    desc: '수호자의 빛 날개에서 떨어진 깃을 엮은 망토예요. 깃 사이로 번개가 흘러요. 번개빛 수호자에게서만 나와요.' },
  uq_rift4: { mat: 'cloth', name: '틈지기의 별밤 넝마', type: '망토', slot: 'cloak', cloak: 'star', req: 1, fixed: 'rift', armor: 18, hp: 36, imp: { crit: 6, res_fire: 12, res_cold: 12, res_light: 12 }, color: [26, 18, 50], color2: [196, 146, 255], crest: 'eclipse', tatter: .5, icon: 'arm_ck_001',
    desc: '틈을 지키는 것이 끌던 넝마 치마 한 자락이에요. 찢긴 천 안으로 별이 흐르고, 등에 검은 해가 떠 있어요. 틈을 지키는 것에게서만 나와요.' },
  // 악몽의 둥지 (12/13, 사용자: "직업별 고유 무기포함 고유장비, 확률은 1%대로"): 잠들지 않는 눈 눅타르 — 직업(지금 든 무기)마다 고유 무기 하나 + 고유 장비 넷, 처치마다 1.5% (nightmare.js)
  uq_nm_1h: { name: '눈꺼풀 가르는 칼', type: '한손검', slot: 'main', hands: 1, req: 1, fixed: 'nightmare', form: 'saber', min: 34, max: 46, interval: .29, range: 1.5, stat: '힘+민첩', kb: .5, hs: .06, groggy: 5, kind: 'slash', icon: 'wpn_1h_002',
    blade: [236, 206, 214], guard: [226, 96, 255], grip: [90, 30, 60], desc: '눅타르의 감기지 않는 눈꺼풀을 벼려 낸 굽은 칼이에요. 날 위에 가는 핏줄이 흘러서, 베면 상처가 잠들지 못해요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_2h: { name: '눅타르의 갈비 대검', type: '양손검', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'zwei', min: 66, max: 92, interval: .58, range: 2.0, stat: '힘', kb: 1.2, hs: .11, groggy: 13, kind: 'cleave', icon: 'wpn_2h_002',
    blade: [226, 214, 196], desc: '눅타르의 등에서 솟은 뼈 가시 하나를 통째로 뽑아 만든 대검이에요. 휘두를 때마다 어디선가 숨소리가 들려요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_mc: { name: '잠든 심장 망치', type: '둔기', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'morning', min: 65, max: 92, interval: .56, range: 2.6, stat: '힘', kb: 1.3, hs: .12, groggy: 18, kind: 'smash', icon: 'wpn_mc_003',
    head: [150, 70, 96], shaft: [70, 30, 56], orb: [226, 96, 255], desc: '눅타르 몸속에서 아직 뛰던 혹 하나를 쇠테로 묶은 망치예요. 내리칠 때마다 쿵, 하고 한 번 더 뛰어요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_sp: { name: '눈알 꿴 촉수 창', type: '창', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'glaive', min: 40, max: 56, interval: .37, range: 3.3, stat: '힘+민첩', kb: .6, hs: .07, groggy: 6, kind: 'thrust', icon: 'wpn_sp_003',
    blade: [236, 206, 214], shaft: [110, 54, 78], desc: '굳은 촉수를 자루로, 뼈 갈고리를 날로 쓴 창이에요. 날 밑에 박힌 작은 눈이 찌를 곳을 먼저 봐요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_dg: { name: '꿈 먹는 이빨', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, fixed: 'nightmare', form: 'kris', min: 16, max: 26, interval: .19, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 2, kind: 'stab', icon: 'wpn_dg_001',
    blade: [240, 230, 208], grip: [90, 30, 60], guard: [226, 96, 255], desc: '눅타르의 아가리에서 빠진 송곳니예요. 찌르면 상대의 꿈을 한 입씩 갉아 먹어요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_bw: { name: '핏줄 시위 장궁', type: '활', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'long', min: 36, max: 52, interval: .42, range: 10, stat: '민첩', kb: .3, hs: .03, groggy: 4, kind: 'shoot', icon: 'wpn_bw_003',
    limb: [204, 132, 136], string: [226, 96, 255], desc: '촉수 두 가닥을 휘어 묶고 보랏빛 핏줄을 시위로 건 장궁이에요. 당기면 시위가 맥박처럼 뛰어요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_st: { name: '감기지 않는 눈 지팡이', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'crystal', min: 34, max: 50, interval: .45, range: 8.5, stat: '의지', kb: .4, hs: .05, groggy: 6, kind: 'staff', icon: 'wpn_st_004',
    orb: [255, 186, 66], shaft: [70, 30, 56], desc: '끝에 눅타르의 작은 눈 하나가 박힌 지팡이예요. 호박빛 눈동자가 늘 다음 적을 보고 있어요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_fs: { name: '악몽 손아귀', type: '권갑', slot: 'main', hands: 2, req: 1, fixed: 'nightmare', form: 'gauntlet', min: 31, max: 44, interval: .28, range: .9, stat: '힘+민첩', kb: .55, hs: .07, groggy: 6, kind: 'fist', icon: 'wpn_1h_001',
    blade: [158, 86, 102], grip: [66, 28, 52], desc: '빨판이 줄지어 난 촉수 끝을 주먹에 감은 권갑이에요. 한 번 움켜쥔 것은 놓아주지 않아요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_eye: { name: '눅타르의 눈', type: '유물', slot: 'relic', req: 1, fixed: 'nightmare', icon: 'acc_rl_003',
    desc: '꿈이 고여 썩은 곳에서 자란 눈알이에요. 손바닥 위에서도 눈을 감지 않고, 들고 있으면 적의 빈틈이 보여요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_ring: { name: '이빨 고리 반지', type: '반지', slot: 'ring', req: 1, fixed: 'nightmare', icon: 'acc_rg_003',
    desc: '눅타르의 작은 입 하나에서 뽑은 이빨을 고리로 둥글게 이은 반지예요. 끼면 손끝이 배고파져요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_neck: { name: '악몽 핏줄 목걸이', type: '목걸이', slot: 'neck', req: 1, fixed: 'nightmare', icon: 'acc_nk_002',
    desc: '보랏빛으로 깜빡이는 핏줄 한 가닥을 말려 목걸이로 엮었어요. 차면 내 심장도 같은 박자로 뛰어요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  uq_nm_cloak: { mat: 'cloth', name: '눈꺼풀 살 망토', type: '망토', slot: 'cloak', cloak: 'royal', req: 1, fixed: 'nightmare', armor: 20, hp: 40, color: [96, 30, 62], color2: [226, 96, 255], crest: 'eclipse', icon: 'arm_ck_001',
    desc: '눅타르의 혹을 덮던 살가죽을 벗겨 두른 망토예요. 등에 감긴 눈 하나가 그려져 있는데, 가끔 뜨는 것 같아요. 잠들지 않는 눈 눅타르에게서만 나와요.' },
  // 고유 6종 from the plan: each changes how you play. They drop anywhere when a roll lands on 고유.
  uq_horn: { name: '이끼여왕의 뿔', type: '창', slot: 'main', hands: 2, req: 1, fixed: 'plan', fx: 'dash', min: 15, max: 22, interval: .40, range: 3.1, stat: '힘+민첩', kb: .6, hs: .07, groggy: 6, kind: 'thrust',
    blade: [214, 226, 196], shaft: [96, 120, 70], desc: '이끼 덮인 숲 여왕의 뿔을 깎은 창이에요. 찌르면 몸이 창과 함께 일직선으로 내달려요.' },
  uq_ash: { name: '잿빛 도끼', type: '도끼', slot: 'main', hands: 2, req: 1, fixed: 'plan', fx: 'ash', min: 24, max: 34, interval: .58, range: 2.8, stat: '힘', kb: 1.1, hs: .11, groggy: 10, kind: 'smash',
    head: [92, 88, 86], shaft: [58, 46, 40], axe: true, desc: '타다 남은 재가 날에 엉겨 붙은 도끼예요. 내려찍은 자리에 불타는 재가 깔려요.' },
  uq_twin: { name: '쌍둔 그림자', type: '짧은검', slot: 'main', hands: 1, offOk: true, req: 1, fixed: 'plan', fx: 'clone', min: 7, max: 10, interval: .20, range: 1.1, stat: '민첩', kb: .2, hs: .04, groggy: 2, kind: 'stab',
    blade: [120, 110, 150], grip: [40, 36, 52], guard: [90, 80, 120], desc: '칼날에 그림자가 둘 비치는 단검이에요. 휘두르면 반투명한 분신이 한 박자 늦게 따라 베요.' },
  uq_wind: { mat: 'leather', name: '바람길 장화', type: '장화', slot: 'feet', req: 1, fixed: 'plan', fx: 'roll2', armor: 5, hp: 8, imp: { move: 6 }, color: [150, 170, 160],
    desc: '바람이 지나는 길을 밟는 장화예요. 구르기를 두 번 이어 쓸 수 있고, 구른 직후 첫 타격은 반드시 치명타예요.' },
  uq_thorn: { mat: 'plate', name: '가시 돌비늘', type: '상의', slot: 'chest', req: 1, fixed: 'plan', fx: 'thorns', armor: 14, hp: 30, color: [104, 100, 96], color2: [140, 132, 120],
    desc: '돌비늘마다 가시가 돋은 갑옷이에요. 맞은 피해의 절반을 근처 적에게 되돌려요.' },
  uq_sixth: { name: '여섯 번째 반지', type: '반지', slot: 'ring', req: 1, fixed: 'plan', fx: 'stack', imp: { atk: 4 },
    desc: '다섯 개 한 벌에서 하나 남은 반지래요. 같은 적을 연속으로 때릴수록 피해가 10%씩, 최대 다섯 번 쌓여요.' },
  // 빌드 핵심: these change how skills behave (drop as 고유, or bought with rift shards)
  uq_split: { name: '세 갈래 홀', type: '지팡이', slot: 'main', hands: 2, req: 1, fixed: 'plan', fx: 'split', min: 18, max: 26, interval: .46, range: 8, stat: '의지', kb: .3, hs: .04, groggy: 5, kind: 'staff', imp: { fire: 10 }, icon: 'wpn_st_003',
    orb: [255, 120, 40], shaft: [60, 40, 36], desc: '끝이 셋으로 갈라진 홀이에요. 화염구가 세 갈래로 퍼져 나가요.' },
  uq_echo: { name: '메아리 목걸이', type: '목걸이', slot: 'neck', req: 1, fixed: 'plan', fx: 'echo', imp: { mp: 20 }, icon: 'acc_nk_002',
    desc: '소리를 한 번 더 들려주는 조개 목걸이예요. 스킬이 가끔 한 번 더 저절로 쓰여요.' },
  uq_sky: { name: '번개 부르는 장갑', type: '장갑', slot: 'hands', req: 1, fixed: 'plan', fx: 'skyfall', armor: 6, hp: 12, imp: { light: 8 }, color: [90, 110, 160], icon: 'arm_gl_001',
    desc: '손등에 피뢰침을 박은 장갑이에요. 공격 스킬을 쓸 때마다 조준한 적에게 벼락이 떨어져요.' },
  uq_gale: { name: '회오리 장화', type: '장화', slot: 'feet', req: 1, fixed: 'plan', fx: 'rollnova', armor: 6, hp: 10, imp: { move: 5 }, color: [140, 170, 160], icon: 'arm_bt_001',
    desc: '밑창에 바람이 고여 있는 장화예요. 구르기가 끝나는 자리에 회오리가 터져 주변을 쳐요.' },
  uq_spring: { name: '마나 샘 반지', type: '반지', slot: 'ring', req: 1, fixed: 'plan', fx: 'refund', imp: { mregen: 1 }, icon: 'acc_rg_002',
    desc: '안쪽에서 물이 솟는 반지예요. 스킬에 쓴 마나 일부가 돌아와요.' },
};
// 고유 effects. Full strength on the 고유 itself; a 레전더리 gets one at half strength (k .5).
const UQ_FX = {
  dash:   { name: '뿔 돌진', on: b => b.kind === 'thrust', text: k => `찌르기가 ${(3.6 * k).toFixed(1)}칸 일직선 돌진으로 바뀌고, 지나는 길의 적을 모두 때려요` },
  ash:    { name: '불타는 재', on: b => b.kind === 'smash' || b.kind === 'cleave', text: k => `내려찍은 자리에 불타는 재 장판 ${(3 * k).toFixed(1)}초` },
  clone:  { name: '그림자 분신', on: b => !!b.kind && b.kind !== 'shoot', text: k => `공격할 때 분신이 따라 베요 (피해 ${Math.round(60 * k)}%)` },
  roll2:  { name: '바람길', on: b => b.slot === 'feet' || b.slot === 'hands' || b.slot === 'cloak', text: k => (k >= 1 ? '구르기 2회 충전 · ' : '') + '구른 직후 첫 타격 치명타 확정' },
  thorns: { name: '가시 반사', on: b => b.slot === 'chest' || b.slot === 'head' || b.slot === 'off', text: k => `맞은 피해의 ${Math.round(50 * k)}%를 근처 적에게 반사` },
  split:  { name: '세 갈래', on: b => b.kind === 'staff', text: k => `화염구가 세 갈래로 나가요 (옆 갈래 피해 ${Math.round(70 * k)}%)` },
  echo:   { name: '메아리', on: b => b.slot === 'neck' || b.slot === 'ring' || b.slot === 'relic', text: k => `스킬을 쓰면 ${Math.round(30 * k)}% 확률로 0.5초 뒤 한 번 더 (마나·재사용 없음)` },
  skyfall:{ name: '벼락 부름', on: b => b.slot === 'hands' || b.slot === 'main', text: k => `공격(딜) 스킬을 쓸 때 조준한 적에게 벼락 (${Math.round(90 * k)}%)` },
  rollnova:{ name: '회오리', on: b => b.slot === 'feet' || b.slot === 'chest' || b.slot === 'cloak', text: k => `구르기가 끝나면 주변에 회오리 (${Math.round(120 * k)}%)` },
  refund: { name: '마나 샘', on: b => b.slot === 'ring' || b.slot === 'neck', text: k => `스킬에 쓴 마나의 ${Math.round(30 * k)}%를 돌려받아요` },
  stack:  { name: '연속 타격', on: b => b.slot === 'ring' || b.slot === 'neck' || b.slot === 'relic', text: k => `같은 적을 연속으로 때릴수록 피해 +${Math.round(10 * k)}%, 최대 5중첩` },
};
const PLAN_UQ = ['uq_horn', 'uq_ash', 'uq_twin', 'uq_wind', 'uq_thorn', 'uq_sixth', 'uq_split', 'uq_echo', 'uq_sky', 'uq_gale', 'uq_spring'];
const itemFx = it => (BASES[it.base].fx ? { id: BASES[it.base].fx, k: 1 } : it.fx || null);
// which bases can drop where: 고유 never drops at random; marsh bases only in the marsh
// 던전은 같은 구간 들판 지역 장비도 같이 떨어져요(12/12, 거미 동굴·고블린 소굴 → 안개 늪, 검은 돛 바다 → 붉은 협곡: 제 장비가 적어서)
const DROP_ALSO = { 8: [1], 9: [1], 12: [2] };
const dropBases = region => Object.keys(BASES).filter(id => !BASES[id].fixed && (!BASES[id].region || BASES[id].region === region || (DROP_ALSO[region] || []).includes(BASES[id].region)));
const WEAPON_KINDS = ['wpn_dg_001', 'wpn_1h_001', 'wpn_2h_001', 'wpn_mc_001', 'wpn_sp_001', 'wpn_bw_001', 'wpn_st_001', 'wpn_fs_001'];
const isWeapon = b => !!b.kind;

// option pool. where: weapon, shield, head, chest, hands, feet, cloak, ring, neck, relic
/* 12/10 무기 능력치·옵션 개편(사용자 참고: 핵앤슬래시 툴팁) — 무기에 새로 붙는 옵션은 '이 무기'(loc) 옵션과 새 전체 옵션으로 바뀌었어요.
   예전 무기 옵션(공격력·치명·공속·원소 %)은 장갑·반지·목걸이·유물에만 새로 붙고, 예전에 주운 무기에 붙은 것은 그대로 작동해요.
   pre: 레어 이상 이름 앞말(가장 높은 단계 옵션), notier: 단계 없음(늘 같은 값), loc: 이 무기 숫자에 녹음(툴팁 파란 숫자) */
const OPTIONS = {
  atk:       { name: '공격력',          min: 4,  max: 10,  unit: '%',  where: ['hands', 'ring', 'relic'], pre: '강력한' },
  crit:      { name: '치명타 확률',     min: 1,  max: 4,   unit: '%p', where: ['hands', 'head', 'ring', 'neck', 'relic'], step: .1, pre: '날카로운' },
  aspd:      { name: '공격 속도',       min: 3,  max: 8,   unit: '%',  where: ['hands', 'ring'], pre: '재빠른' },
  fire:      { name: '불 피해',         min: 5,  max: 15,  unit: '%',  where: ['ring', 'neck'], pre: '불붙은' },
  cold:      { name: '냉기 피해',       min: 5,  max: 15,  unit: '%',  where: ['ring', 'neck'], pre: '차가운' },
  light:     { name: '번개 피해',       min: 5,  max: 15,  unit: '%',  where: ['ring', 'neck'], pre: '찌릿한' },
  onkill:    { name: '처치 시 체력 회복', min: 1, max: 3,  unit: '',   where: ['weapon', 'hands', 'relic'], pre: '되살리는' },
  hp:        { name: '최대 체력',       min: 8,  max: 20,  unit: '',   where: ['head', 'chest', 'hands', 'feet', 'cloak', 'shield', 'neck', 'relic'], pre: '튼튼한' },
  armor:     { name: '방어도',          min: 5,  max: 15,  unit: '%',  where: ['head', 'chest', 'hands', 'feet', 'cloak', 'shield'], pre: '단단한' },
  block:     { name: '막기 확률',       min: 2,  max: 5,   unit: '%p', where: ['shield'], pre: '막아서는' },
  move:      { name: '이동 속도',       min: 3,  max: 6,   unit: '%',  where: ['feet', 'cloak', 'relic'], pre: '가벼운' },
  mp:        { name: '최대 마나',       min: 6,  max: 16,  unit: '',   where: ['head', 'ring', 'neck', 'relic'], pre: '현명한' },
  mregen:    { name: '초당 마나 회복',  min: .5, max: 2,   unit: '',   where: ['weapon', 'ring', 'neck', 'relic'], step: .1, pre: '샘솟는' },
  regen:     { name: '초당 체력 재생',  min: .5, max: 1.5, unit: '',   where: ['chest', 'head', 'cloak', 'relic'], step: .1, pre: '되살아나는' },
  res_fire:  { name: '불 저항',         min: 5,  max: 12,  unit: '%',  where: ['chest', 'head', 'feet', 'cloak', 'shield', 'ring', 'neck'], pre: '불막이' },
  res_cold:  { name: '냉기 저항',       min: 5,  max: 12,  unit: '%',  where: ['chest', 'head', 'feet', 'cloak', 'shield', 'ring', 'neck'], pre: '눈막이' },
  res_light: { name: '번개 저항',       min: 5,  max: 12,  unit: '%',  where: ['chest', 'head', 'feet', 'cloak', 'shield', 'ring', 'neck'], pre: '벼락막이' },
  res_all:   { name: '모든 저항',       min: 4,  max: 8,   unit: '%',  where: [], d: '불·냉기·번개 저항 모두' },   // 의지 계열 장신구의 고정 옵션(12/12)으로만
  gold:      { name: '골드 획득',       min: 5,  max: 15,  unit: '%',  where: ['head', 'hands', 'feet', 'cloak', 'ring', 'neck', 'relic'], pre: '황금빛' },
  /* 이 무기 옵션(12/10): 그 무기의 피해·치명타·공격 속도 숫자에 바로 녹아요(쌍단검은 그 손만). 추가 피해 v는 '그 무기 기본 피해의 v%'로 두고 범위로 보여 줘요 */
  wphys:     { name: '물리 피해',       min: 6,  max: 14,  unit: '%',  where: ['weapon'], loc: true, pre: '날 선', d: '이 무기' },
  wflat:     { name: '물리 피해',       min: 6,  max: 14,  unit: '%',  where: ['weapon'], loc: true, flat: [.6, 1.4], pre: '무거운' },
  wfire:     { name: '불 피해',         min: 8,  max: 18,  unit: '%',  where: ['weapon'], loc: true, flat: [.5, 1.5], el: 'fire', pre: '타오르는' },
  wcold:     { name: '냉기 피해',       min: 8,  max: 18,  unit: '%',  where: ['weapon'], loc: true, flat: [.7, 1.3], el: 'cold', pre: '서리 낀' },
  wlight:    { name: '번개 피해',       min: 8,  max: 18,  unit: '%',  where: ['weapon'], loc: true, flat: [.15, 1.85], el: 'light', pre: '번개 치는' },
  wcrit:     { name: '치명타 확률',     min: 1,  max: 3,   unit: '%p', where: ['weapon'], loc: true, step: .1, pre: '예리한', d: '이 무기' },
  waspd:     { name: '공격 속도',       min: 3,  max: 8,   unit: '%',  where: ['weapon'], loc: true, pre: '날랜', d: '이 무기' },
  /* 새 전체 옵션(12/10) */
  cdmg:      { name: '치명타 피해',     min: 10, max: 25,  unit: '%',  where: ['weapon', 'hands', 'ring', 'neck'], pre: '잔혹한' },
  elite:     { name: '정예·보스 피해',  min: 5,  max: 12,  unit: '%',  where: ['weapon', 'ring', 'relic'], pre: '사냥꾼의' },
  leech:     { name: '적중 시 생명력 흡수', min: .3, max: .8, unit: '%', where: ['weapon', 'hands', 'ring'], step: .1, pre: '피에 굶주린', d: '준 피해의 그만큼 체력 회복 (한 대에 최대 체력 2%까지)' },
  mkill:     { name: '처치 시 마나 회복', min: 2, max: 5,  unit: '',   where: ['weapon', 'ring', 'neck', 'relic'], pre: '마력 먹는' },
  grog:      { name: '그로기',          min: 10, max: 25,  unit: '%',  where: ['weapon', 'hands'], pre: '부수는', d: '정예·보스 그로기 게이지가 더 빨리 차고, 일반 몹은 더 자주 휘청여요' },
  bleedc:    { name: '출혈 확률',       min: 5,  max: 15,  unit: '%',  where: ['weapon'], kinds: ['stab', 'slash', 'cleave', 'smash', 'thrust', 'shoot', 'fist'], pre: '찢어발기는', d: '맞히면 3초 출혈 (그 피해의 45%)' },
  burnc:     { name: '화상 확률',       min: 5,  max: 15,  unit: '%',  where: ['weapon'], pre: '불씨 품은', d: '맞히면 3초 화상 (그 피해의 45%)' },
  chillc:    { name: '둔화 확률',       min: 5,  max: 15,  unit: '%',  where: ['weapon'], pre: '얼어붙은', d: '맞히면 2초 동안 30% 느려져요' },
  str:       { name: '힘',              min: 3,  max: 8,   unit: '',   where: ['weapon', 'hands', 'ring', 'neck', 'relic'], pre: '힘센' },
  dex:       { name: '민첩',            min: 3,  max: 8,   unit: '',   where: ['weapon', 'hands', 'feet', 'ring', 'neck', 'relic'], pre: '민첩한' },
  wil:       { name: '의지',            min: 3,  max: 8,   unit: '',   where: ['weapon', 'head', 'ring', 'neck', 'relic'], pre: '굳센' },
  vit:       { name: '활력',            min: 3,  max: 8,   unit: '',   where: ['head', 'chest', 'feet', 'cloak', 'shield', 'ring', 'neck', 'relic'], pre: '건강한' },
  skrank:    { name: '무기 스킬 랭크',  min: 1,  max: 1,   unit: '',   where: ['weapon'], minR: 3, w: .3, notier: true, pre: '달인의', d: '이 무기 종류 스킬(배운 것)의 랭크 효과 +1' },
  /* 스킬 변화 옵션(12/4): 무기에만 붙고 스킬이 닿는 모양을 바꿔요. sk: 툴팁에서 청록 ✦, kinds: 이 무기 종류에만, minR: 이 등급부터, w: 뽑힐 무게(기본 1) */
  sarea:     { name: '스킬 효과 범위',  min: 6,  max: 15,  unit: '%',  where: ['weapon'], sk: true, w: .55, pre: '넓게 퍼지는', d: '스킬이 닿는 반경·폭·장판이 넓어져요' },
  sdur:      { name: '스킬 지속 시간',  min: 8,  max: 20,  unit: '%',  where: ['weapon'], sk: true, w: .45, pre: '오래가는', d: '스킬로 건 버프와 바닥 장판이 오래가요' },
  prange:    { name: '투사체 사거리',   min: 10, max: 25,  unit: '%',  where: ['weapon'], kinds: ['shoot', 'staff'], sk: true, w: .6, pre: '멀리 나는', d: '화살·마력탄이 더 멀리 날아가고, 멀리서도 덜 약해져요' },
  proj:      { name: '투사체',          min: 1,  max: 1,   unit: '개', where: ['weapon'], kinds: ['shoot', 'staff'], minR: 3, sk: true, w: .35, notier: true, pre: '갈라지는', d: '평타·스킬 화살과 마력탄이 옆으로 하나 더 나가요 (쏠 때마다 왼쪽·오른쪽 번갈아, 더 나간 것은 피해 60%)' },
  pierce:    { name: '화살 관통',       min: 1,  max: 2,   unit: '마리', where: ['weapon'], kinds: ['shoot'], sk: true, w: .45, notier: true, pre: '꿰뚫는', d: '화살이 그만큼 적을 더 꿰뚫고 날아가요 (터지는 화살은 빼고)' },
};
/* 옵션 단계 Ⅰ~Ⅴ(12/10): 아이템 레벨이 TIER_LV에 닿을 때마다 한 단계 높은 범위가 열려요. 옵션 하나의 전체 폭은 [min×.55, max×1.5]를 다섯으로 나눈 것
   (예전 범위 min~max는 Ⅲ~Ⅳ 언저리). 뽑을 땐 열린 가장 높은 단계 .6 · 그 아래 1 · .8 · .5 · .3 무게라, 새로 열린 단계는 귀하고 평균은 레벨 따라 올라요:
   예전 값 대비 평균 Lv1 ×.5 · Lv12 ×.63 · Lv24 ×.83 · Lv36 ×1.08 · Lv48 ×1.35 */
const TIER_LV = [1, 12, 24, 36, 48], TIER_W = [.6, 1, .8, .5, .3], TIER_NUM = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'];
const tierMax = ilvl => TIER_LV.filter(l => (ilvl || 1) >= l).length;
// 캐릭터 만렙·악몽 고유 아이템 레벨(12/13, 사용자: "악몽 고유 장비가 최고로 쎄게… 아이템 레벨 80레벨 수치로")
const LV_MAX = 60, NM_UQ_LV = 80;
function tierBand(def, t) {   // 단계 t(1~5)의 [아래, 위]
  if (def.notier || !t) return [def.min, def.max];
  const lo = def.min * .55, hi = def.max * 1.5, w = (hi - lo) / 5, q = x => (def.step ? +(Math.round(x / def.step) * def.step).toFixed(2) : Math.round(x));
  return [Math.max(def.step || 1, q(lo + w * (t - 1))), q(lo + w * t)];
}
const optRange = o => tierBand(o.fam && typeof FAM_LINE !== 'undefined' && FAM_LINE[o.fam] ? FAM_LINE[o.fam] : OPTIONS[o.id], o.t);   // 계열 능력치 줄(o.fam)은 그 부위 묶음 범위로
// 이 장비에 붙을 수 있는 옵션들 (skip: 이미 붙은 것)
function optionPool(base, rarity, skip) {
  const place = optionPlace(base);
  return Object.keys(OPTIONS).filter(k => { const d = OPTIONS[k]; return d.where.includes(place) && (!d.kinds || d.kinds.includes(base.kind)) && (rarity == null || rarity >= (d.minR || 0)) && !(skip && skip.has(k)); });
}
const optPick = pool => pool.splice(pickWeighted(pool.map(k => OPTIONS[k].w || 1)), 1)[0];   // 무게대로 하나 뽑아 pool에서 뺌
// 옵션 하나 뽑기: ilvl이 있으면 단계부터(열린 단계 중 TIER_W 무게), 없으면 예전처럼 min~max
const optRoll = (id, ilvl) => {
  const def = OPTIONS[id];
  let t = 0;
  if (ilvl != null && !def.notier) { const M = tierMax(ilvl); t = M - pickWeighted(TIER_W.slice(0, M)); }
  const [lo, hi] = tierBand(def, t), raw = lo + Math.random() * (hi - lo);
  const o = { id, v: def.step ? Math.round(raw / def.step) * def.step : Math.round(raw) };
  if (def.step) o.v = +o.v.toFixed(2);
  if (t) o.t = t;
  return o;
};
function optionPlace(base) {
  if (isWeapon(base)) return 'weapon';
  if (base.slot === 'off') return 'shield';
  return base.slot;
}
const fmtNum = (def, v) => (def.step ? String(+(+v).toFixed(1)) : String(Math.round(v)));
// it: 그 장비(추가 피해를 범위로 보여 주려고). 없으면 '무기 기본 피해의 v%'
function fmtOption(o, it) {
  const def = OPTIONS[o.id]; if (!def) return '';
  if (def.flat) {
    const s = it && it.base && BASES[it.base] && BASES[it.base].kind ? itemStats(it) : null, r = s && s.flat && s.flat[o.id];
    return r ? `${def.name} +${r[0]}–${r[1]} 추가` : `${def.name} 추가 (무기 기본 피해의 ${o.v}%)`;
  }
  return `${def.name} +${fmtNum(def, o.v)}${def.unit}${def.d === '이 무기' ? ' (이 무기)' : ''}`;
}
/* 기본 옵션(고정, 12/10): 무기 모양마다 한 줄. 바탕에 붙으니 예전에 주운 무기도 같이 받아요. 고유(fixed)는 원래 imp 그대로 */
const IMPLICIT = {
  stab:   { stiletto: { cdmg: 15 }, kris: { bleedc: 10 }, kukri: { aspd: 5 }, _: { cdmg: 12 } },
  slash:  { saber: { onkill: 2 }, broad: { armor: 8 }, rapier: { crit: 1.5 }, _: { aspd: 4 } },
  cleave: { falchion: { bleedc: 8 }, zwei: { grog: 15 }, _: { onkill: 2 } },
  smash:  { morning: { grog: 20 }, hammer: { grog: 25 }, double: { bleedc: 10 }, _: { grog: 20 } },
  thrust: { glaive: { elite: 8 }, trident: { mkill: 3 }, halberd: { grog: 15 }, _: { elite: 6 } },
  staff:  { crystal: { sarea: 6 }, crook: { mregen: 1 }, ring: { sdur: 10 }, _: { mp: 12 } },
  shoot:  { recurve: { aspd: 5 }, long: { prange: 12 }, _: { prange: 8 } },
  fist:   { knuckle: { grog: 15 }, cestus: { armor: 8 }, claw: { bleedc: 10 }, gauntlet: { onkill: 2 }, _: { aspd: 4 } },
};
// 무기 종류마다 기본 치명타 확률(%) — 예전엔 모두 5%
const KIND_CRIT = { stab: 7, slash: 5.5, cleave: 5, smash: 4.5, thrust: 5.5, shoot: 6, staff: 6, fist: 6 };
const baseCrit = b => (b && b.crit != null ? b.crit : (b && KIND_CRIT[b.kind]) || 5);
function applyImplicits() {   // BASES가 다 차린 뒤(아래 makeItem 앞에서) 한 번, 다른 파일이 바탕을 더하면 다시 불러도 돼요
  for (const id in BASES) {
    const b = BASES[id];
    if (b.fixed && b.imp) { b.imp0 = b.imp; delete b.imp; }   // 고유의 예전 고정 수치는 imp0으로 (고유 옵션 줄 UQ_MODS가 대신해요. 바닥 그림·옛 저장 옮기기에만 씀)
    if (!b.kind || b.fixed || b.imp) continue; const T = IMPLICIT[b.kind]; if (T) b.imp = { ...(T[b.form] || T._) };
  }
}
/* 고유 옵션(12/10 둘째, 사용자: 고유가 매력 없음 → 줄 수를 늘리고, 줄 종류는 고정, 수치만 다른 아이템처럼 랜덤).
   고유마다 늘 같은 옵션 줄(UQ_MODS, 'id*k' · k 없으면 1)이 붙고, 수치는 줍는 그때 범위 안에서 굴려요(o.u = 1, it.uq = UQ_V).
   범위: 그 아이템 레벨에서 보통 장비가 뽑을 수 있는 가장 높은 단계보다 한 단계 위(Ⅴ 너머는 같은 폭으로 늘림) × k.
   k는 그 고유의 대표 줄(예전 고정 수치가 있던 줄)이 1.2~2.2라 같은 레벨 보통 옵션의 최고치보다 높고, 피해 줄이 여럿인 무기는 몇 줄을 1 아래로
   (같은 레벨 레전더리 평균 대비 초당 피해: 예전 고유 1.02~1.45배 → 1.26~1.82배, 헤드리스로 무기마다 40개·레전더리 200개 평균).
   단계 없는 옵션(notier: 무기 스킬 랭크·투사체·관통)은 그 옵션 범위 그대로. 대장간에선 줄은 그대로 두고 수치만 다시 굴려요 */
const UQ_V = 1;
const UQ_MODS = {
  // 뿌리 거인 오르둔 (이끼 숲)
  uq_ordun: 'hp*2 armor*1.3 regen*1.4 vit onkill',
  uq_ordun2: 'atk*1.3 regen*1.2 str grog hp',
  uq_ordun3: 'hp*1.8 regen*1.4 armor vit move',
  // 등대지기 망령 하르벤 (가라앉은 등대, 숨은 보스)
  uq_keeper: 'light*1.3 crit*1.3 move*1.2 mp wil',
  uq_keeper2: 'light*1.2 gold*1.9 mregen*1.4 res_light crit',
  uq_keeper3: 'wlight*1.2 mregen*1.3 wil mkill sarea mp',
  // 검은물 거한 두르감 (안개 늪)
  uq_queen: 'wcold onkill*1.4 chillc str leech cold*.8',
  uq_queen2: 'res_cold*1.8 mp*1.6 mregen*1.3 vit cold',
  uq_queen3: 'wcold*1.2 mp*1.8 chillc wil sdur mregen',
  // 거미 여왕 아르케나 (거미 동굴)
  uq_brood: 'wcrit*1.8 waspd*1.3 bleedc*1.4 cdmg dex leech',
  uq_brood2: 'aspd*1.4 move*1.3 dex crit leech',
  uq_brood3: 'aspd*1.3 res_cold*1.2 move dex hp',
  // 고블린 왕 짤그락 (고블린 소굴)
  uq_gobking: 'gold*2.2 wphys*1.2 grog*1.2 crit*1.2 str mkill',
  uq_gobking2: 'gold*2 hp*1.3 res_fire*1.2 armor vit',
  // 붉은등 우두머리 (붉은 협곡)
  uq_redback: 'res_fire*1.5 hp*1.4 armor*1.2 block vit',
  uq_redback2: 'wcrit*1.5 wfire*.8 cdmg bleedc dex leech',
  // 모래고래 우르사크 (모래 바다)
  uq_whale: 'wphys*1.3 elite*1.4 res_fire*1.2 str bleedc grog',
  uq_whale2: 'res_fire*1.4 mp*1.4 move*1.3 wil mregen',
  // 붉은수염 선장 모르그 (검은 돛 바다)
  uq_corsair: 'wcrit*1.6 gold*1.6 wphys cdmg bleedc onkill',
  uq_corsair2: 'gold*1.6 crit*1.3 move*1.2 hp vit',
  uq_corsair3: 'gold*1.6 move*1.3 hp res_cold armor',
  // 빈 왕좌의 성주 (무너진 성채)
  uq_lord: 'res_light*1.5 block*1.4 armor*1.2 hp wil',
  uq_lord2: 'wlight*.8 armor*1.3 wphys*.8 str cdmg elite',
  uq_lord3: 'res_light*1.3 armor*1.3 hp*1.2 vit regen',
  // 서리 거인 이스베른 (서리 고원)
  uq_frost: 'cold*1.3 hp*1.4 res_cold*1.4 vit elite',
  uq_frost2: 'wcold wcrit chillc*1.2 dex prange pierce',
  uq_frost3: 'res_cold*1.5 hp*1.4 armor vit regen',
  // 오우거 대족장 바르곤 (오우거 동굴)
  uq_ogre: 'wphys*1.4 hp*1.8 grog*1.3 str leech elite',
  uq_ogre2: 'mp*1.4 mregen*1.4 res_cold*1.2 wil sdur',
  // 재의 군주 (잿빛 화산)
  uq_ash2: 'wfire burnc*1.3 str grog elite res_fire',
  uq_ash3: 'move*1.3 res_fire*1.5 fire armor vit',
  uq_ash4: 'wfire burnc*1.2 wil sarea mkill res_fire',
  // 번개빛 수호자 (폭풍 첨탑)
  uq_storm: 'light*1.4 move*1.3 crit*1.3 dex mkill',
  uq_storm2: 'wlight waspd*.8 dex elite mkill res_light',
  uq_storm3: 'wlight light*.8 wil mkill proj sarea',
  uq_storm4: 'move*1.4 light*1.3 res_light*1.2 armor dex',
  // 틈을 지키는 것 (별빛 틈, 마지막 보스): 한 줄 더
  uq_rift: 'fire*1.2 cold*1.2 light*1.2 hp*1.8 atk crit',
  uq_rift2: 'res_fire*1.2 res_cold*1.2 res_light*1.2 crit*1.4 mp*1.3 cdmg',
  uq_rift3: 'wfire*.55 wcold*.55 wlight*.55 wil*1.3 sarea skrank',
  uq_rift4: 'crit*1.4 res_fire*1.1 res_cold*1.1 res_light*1.1 hp*1.3 move',
  // 잠들지 않는 눈 눅타르 (악몽의 둥지, 종결 보스): 여섯 줄, 대표 줄이 더 높게
  uq_nm_1h: 'wphys*1.2 wcrit*1.2 cdmg*1.3 str dex leech',
  uq_nm_2h: 'wphys*1.3 cdmg*1.2 str*1.2 elite grog skrank',
  uq_nm_mc: 'wphys*1.3 grog*1.4 str*1.2 hp*1.3 elite armor',
  uq_nm_sp: 'wphys*1.2 waspd dex*1.2 elite*1.3 mkill pierce',
  uq_nm_dg: 'wcrit*1.3 waspd*1.2 cdmg*1.3 dex*1.2 bleedc leech',
  uq_nm_bw: 'wphys*1.2 wcrit dex*1.2 prange proj elite',
  uq_nm_st: 'wfire*.6 wcold*.6 wlight*.6 wil*1.4 sarea*1.2 skrank',
  uq_nm_fs: 'wphys*1.2 waspd*1.2 cdmg*1.2 str dex grog',
  uq_nm_eye: 'crit*1.5 cdmg*1.4 elite*1.3 hp*1.5 res_all',
  uq_nm_ring: 'atk*1.4 leech*1.5 crit*1.2 aspd mkill',
  uq_nm_neck: 'hp*1.8 regen*1.5 mp*1.3 res_all cdmg',
  uq_nm_cloak: 'armor*1.4 hp*1.6 move*1.3 res_all vit',
  // 계획 고유 (어디서나, 고유 효과가 온전한 세기라 네 줄)
  uq_horn: 'wphys dex elite waspd',
  uq_ash: 'wfire wphys str burnc',
  uq_twin: 'wcrit waspd dex cdmg',
  uq_wind: 'move*1.3 dex armor res_light',
  uq_thorn: 'armor*1.3 hp*1.2 vit regen',
  uq_sixth: 'atk*1.2 crit aspd cdmg',
  uq_split: 'wfire*1.2 wil mregen sarea',
  uq_echo: 'mp*1.3 mregen wil crit',
  uq_sky: 'light*1.3 aspd crit dex',
  uq_gale: 'move*1.3 res_cold dex hp',
  uq_spring: 'mregen*1.3 mp wil res_fire',
};
const UQ_SPEC = new Map();
// 그 고유의 옵션 줄 [[id, k], …]. 표에 없는 고유(나중에 더한 것)는 예전 고정 수치 줄(k 1.3) + 그 부위에 붙는 옵션으로 넷까지 (바탕 id로 늘 같은 줄)
function uqSpec(baseId) {
  if (UQ_SPEC.has(baseId)) return UQ_SPEC.get(baseId);
  const b = BASES[baseId], s = UQ_MODS[baseId];
  let out = [];
  if (s) out = s.trim().split(/\s+/).map(w => { const [id, k] = w.split('*'); return [id, k ? +k : 1]; }).filter(([id]) => OPTIONS[id]);
  else if (b && b.fixed) {
    out = Object.keys(b.imp0 || {}).filter(id => OPTIONS[id]).map(id => [id, 1.3]);
    const pool = optionPool(b, 5).filter(id => !OPTIONS[id].notier && !out.some(l => l[0] === id));
    let h = 7; for (const ch of baseId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    while (out.length < 4 && pool.length) { out.push([pool.splice(h % pool.length, 1)[0], 1]); h = (h * 1103515245 + 12345) >>> 0; }
  }
  UQ_SPEC.set(baseId, out);
  return out;
}
// 고유 줄 하나의 [아래, 위]: 아이템 레벨에서 열린 가장 높은 단계 + 1 (6 = Ⅴ 너머 같은 폭) × k
// 보통 드롭 상한(ILVL_TOP 63)을 넘는 고유(악몽 고유 80)는 단계 사다리를 12레벨마다 한 칸씩 더 이어요: 80이면 Ⅴ 너머 두 칸 더(t 8)
const uqOver = ilvl => ((ilvl || 1) > ILVL_TOP ? Math.floor(((ilvl || 1) - TIER_LV[TIER_LV.length - 1]) / 12) : 0);
function uqBand(def, ilvl, k = 1) {
  if (def.notier) return [def.min, def.max];
  const t = tierMax(ilvl) + 1 + uqOver(ilvl), lo = def.min * .55, w = (def.max * 1.5 - lo) / 5;
  const q = x => (def.step ? +(Math.round(x / def.step) * def.step).toFixed(2) : Math.round(x));
  const a = Math.max(def.step || 1, q((lo + w * (t - 1)) * k));
  return [a, Math.max(a, q((lo + w * t) * k))];
}
const uqK = (baseId, id) => { const l = uqSpec(baseId).find(x => x[0] === id); return l ? l[1] : 1; };
const uqRange = (it, o) => uqBand(OPTIONS[o.id], it.ilvl || 1, uqK(it.base, o.id));
function uqRollLine(id, ilvl, k) {
  const def = OPTIONS[id], [a, b] = uqBand(def, ilvl, k), raw = a + Math.random() * (b - a);
  return { id, v: def.step ? +(Math.round(raw / def.step) * def.step).toFixed(2) : Math.round(raw), u: 1 };
}
// old: 예전 고정 수치(옛 저장의 고유를 옮길 때) — 그 줄은 예전 값 아래로 내려가지 않게(범위 위끝까지만)
function rollUq(baseId, ilvl, old) {
  return uqSpec(baseId).map(([id, k]) => {
    const o = uqRollLine(id, ilvl, k);
    if (old && old[id] != null) o.v = Math.max(o.v, Math.min(old[id], uqBand(OPTIONS[id], ilvl, k)[1]));
    return o;
  });
}
const isUq = it => !!(it && BASES[it.base] && BASES[it.base].fixed);
// 고유를 다른 아이템 레벨로 옮기기: 줄마다 굴린 자리(범위 안 몇 %)는 그대로, 범위만 새 레벨 것으로
function uqLevelTo(it, L) {
  const old = it.ilvl || 1; if (old === L) return it;
  for (const o of it.opts || []) {
    const def = OPTIONS[o.id]; if (!def || !o.u) continue;
    const k = uqK(it.base, o.id), [a, b] = uqBand(def, old, k), [a2, b2] = uqBand(def, L, k), f = b > a ? Math.max(0, Math.min(1, (o.v - a) / (b - a))) : 1, raw = a2 + f * (b2 - a2);
    o.v = def.step ? +(Math.round(raw / def.step) * def.step).toFixed(2) : Math.round(raw);
  }
  it.ilvl = L; return it;
}
// 아이템 레벨 고치기(12/13): 악몽 고유는 NM_UQ_LV로(예전 61짜리), 그 밖에 보통 드롭 상한(ILVL_TOP)을 넘은 것(예전 균열 깊은 층 75 등)은 상한으로.
// 착용 레벨이 만렙에서 멈추면서 상한 위는 제 힘을 다 내게 돼서, 예전 것도 그때 내던 힘(캐릭터 레벨 + 3 = 63) 그대로. 보상 상자 속(it.got)도
function ilvlFix(it) {
  const b = it && BASES[it.base]; if (!b) return it;
  if (b.fixed === 'nightmare') { if (it.uq && (it.ilvl || 1) < NM_UQ_LV) uqLevelTo(it, NM_UQ_LV); else if (!it.uq) it.ilvl = Math.max(it.ilvl || 1, NM_UQ_LV); }
  else if (!it.box && (it.ilvl || 1) > ILVL_TOP) { if (it.uq) uqLevelTo(it, ILVL_TOP); else it.ilvl = ILVL_TOP; }
  if (it.got) for (const x of it.got) ilvlFix(x);
  return it;
}
// 예전에 주운 고유(옵션 없이 바탕 고정 수치만)를 새 줄로. 불러올 때 한 번(game.js loadCharacter), 혹시 빠진 것은 계산·툴팁에서
function uqEnsure(it) {
  ilvlFix(it);
  famEnsure(it);   // 직업 계열 장비(12/12): 예전 장비에 계열 능력치 줄 한 번
  if (!isUq(it) || it.uq) return it;
  it.opts = rollUq(it.base, it.ilvl || 1, BASES[it.base].imp0); it.uq = UQ_V;
  return it;
}
// 대장간: 줄은 그대로, 수치만 다시 (k: 그 줄 번호, 없으면 모두)
function uqReroll(it, k) {
  if (!isUq(it)) return;
  uqEnsure(it);
  it.opts.forEach((o, i) => { if (k == null || i === k) { const n = uqRollLine(o.id, it.ilvl || 1, uqK(it.base, o.id)); o.v = n.v; o.u = 1; } });
}
// 도감: 고유를 떨구는 보스의 아이템 레벨(구역 기본 레벨 + 보스 2 + 1, 등대지기는 + 1 더). 계획 고유는 어디서나라 null
function uqHomeLvl(b) {
  if (!b || !b.fixed || b.fixed === 'plan' || typeof ZONES === 'undefined') return null;
  if (b.fixed === 'ordun') return 8;   // 무너진 사당(구역 기본 5)의 오르둔은 Lv 7
  if (b.fixed === 'nightmare') return NM_UQ_LV;   // 악몽의 둥지: 고유는 아이템 레벨 80(12/13)
  const z = ZONES.find(q => (b.fixed === 'keeper' ? q.lighthouse : q.boss === b.fixed));
  return z ? Math.min(61, z.base + (b.fixed === 'keeper' ? 4 : 3)) : null;
}
// 레어 이상 이름: 가장 높은 단계(같으면 먼저 붙은) 옵션의 앞말 + 바탕 이름. 세트·고유·미확인은 바탕 이름 그대로
function itemName(it) {
  const b = it && BASES[it.base]; if (!b) return '';
  if (b.fixed || it.unid || isSet(it) || !it.opts || !it.opts.length || it.rarity < 1) return b.name;
  let best = null; for (const o of it.opts) { const d = OPTIONS[o.id]; if (d && d.pre && !o.fam && (!best || (o.t || 0) > (best.t || 0))) best = o; }   // 계열 능력치 줄은 이름에 안 씀
  return best ? `${OPTIONS[best.id].pre} ${b.name}` : b.name;
}

/* ---------- making items ---------- */
let itemUid = 1;
const pickWeighted = w => {
  const total = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; }
  return 0;
};
function rollOptions(base, rarity, ilvl) {
  const [lo, hi] = RARITY[rarity].opts;
  if (!hi) return [];
  const fam = base.fam && rarity >= 1 && rarity <= 4;   // 직업 계열 장비(12/12): 첫 칸은 늘 그 계열 능력치 줄
  const pool = optionPool(base, rarity, fam ? new Set([base.fam]) : null);
  const n = Math.min(pool.length + (fam ? 1 : 0), lo + Math.floor(Math.random() * (hi - lo + 1)));
  const out = fam ? [famRoll(base, ilvl || 1)] : [];
  while (out.length < n) out.push(optRoll(optPick(pool), ilvl || 1));
  return out;
}
// 밸런스 점검(11/28): 양손 베기는 여러 마리를 한 번에 베니 한 대 피해를 15% 낮춤
for (const k in BASES) if (BASES[k].kind === 'cleave' && !BASES[k].balanced) { BASES[k].min = Math.round(BASES[k].min * .85); BASES[k].max = Math.round(BASES[k].max * .85); BASES[k].balanced = 1; }
applyImplicits();   // 무기 모양마다 기본 옵션 한 줄(12/10)
function makeItem(baseId, rarity, ilvl) {
  // a roll that lands on 고유 for an ordinary base becomes one of the plan's 고유 instead
  if (rarity === 5 && !BASES[baseId].fixed) baseId = PLAN_UQ[Math.floor(Math.random() * PLAN_UQ.length)];
  const fixed = BASES[baseId].fixed;   // 고유: 정해진 줄, 수치만 굴려요(12/10)
  if (fixed === 'nightmare') ilvl = Math.max(ilvl || 1, NM_UQ_LV);   // 악몽 고유는 어디서 나오든 아이템 레벨 80(12/13)
  const it = { uid: itemUid++, base: baseId, rarity, ilvl, opts: fixed ? rollUq(baseId, ilvl || 1) : rollOptions(BASES[baseId], rarity, ilvl) };
  if (fixed) it.uq = UQ_V;
  if (rarity === 4) {
    const fits = Object.keys(UQ_FX).filter(id => UQ_FX[id].on(BASES[baseId]));
    if (fits.length) it.fx = { id: fits[Math.floor(Math.random() * fits.length)], k: .5 };
  }
  return it;
}
function rollDrop(source, monsterLevel) {
  const ids = dropBases((window.MAP && MAP.region) || 0);
  const baseId = famPick(ids);   // 든 무기 계열이 절반(12/12)
  return maybeSet(makeItem(baseId, pickWeighted(dropWeights(source, monsterLevel)), monsterLevel));
}

/* ---------- 세트 장비: 밝은 초록으로 빛나요. 같은 세트를 2·4개 끼면 보너스, 4개면 전설 효과가 온전한 세기로 ---------- */
const SET_CSS = '#5cff6a', SET_RGB = [92, 255, 106];
const SETS = {
  moss:   { name: '이끼 수호자', slots: ['head', 'chest', 'hands', 'feet'],
            b2: [{ id: 'hp', v: 30 }, { id: 'armor', v: 15 }], b4: { fx: 'thorns', opts: [{ id: 'regen', v: 2 }] } },
  storm:  { name: '폭풍 순례자', slots: ['hands', 'feet', 'ring', 'neck'],
            b2: [{ id: 'aspd', v: 8 }, { id: 'move', v: 5 }], b4: { fx: 'rollnova', opts: [{ id: 'light', v: 20 }] } },
  ember:  { name: '잿불 현자', slots: ['head', 'ring', 'neck', 'relic'],
            b2: [{ id: 'fire', v: 20 }, { id: 'mp', v: 20 }], b4: { fx: 'echo', opts: [{ id: 'mregen', v: 2 }] } },
  hunter: { name: '사냥꾼의 맹세', slots: ['chest', 'hands', 'ring', 'relic'],
            b2: [{ id: 'crit', v: 5 }, { id: 'atk', v: 10 }], b4: { fx: 'stack', opts: [{ id: 'onkill', v: 4 }] } },
};
const slotKind = b => b.slot === 'ring1' || b.slot === 'ring2' ? 'ring' : b.slot;
// 에픽·레전더리 방어구·장신구의 1/4이 세트로: 등급은 레전더리 값, 무작위 전설 효과 대신 세트 보너스
// force: 무조건 세트로 (훈련장), want: 이 세트로 (부위가 안 맞으면 그대로 둠)
function maybeSet(it, force, want) {
  const b = it && BASES[it.base]; if (!b || b.fixed || isWeapon(b) || it.rarity < 3 || it.rarity > 4) return it;
  const fits = Object.keys(SETS).filter(k => SETS[k].slots.includes(slotKind(b)) && (!want || k === want));
  if (!fits.length || (!force && Math.random() > .25)) return it;
  it.set = fits[Math.floor(Math.random() * fits.length)]; it.rarity = 4; it.opts = rollOptions(b, 4, it.ilvl); delete it.fx;
  return it;
}
const isSet = it => !!(it && it.set && SETS[it.set]);
const unSet = it => { if (it) delete it.set; return it; };   // 등급을 낮출 때는 세트도 벗겨요
/* 미확인 장비는 등급도 몰라요(12/12, 사용자: "미확인템은 회색으로"): 칸 테두리·툴팁·바닥 이름표·빛줄기는 무채색 회색(UNID_COL),
   등급이 새어 나가는 빛줄기 높이·떨어지는 소리·판매가·정리 순서는 숨을 수 있는 가장 낮은 등급(UNID_RAR 유니크)으로 (shownRar) */
const UNID_COL = '#a6a29c', UNID_RGB = [166, 162, 156], UNID_RAR = 2;
const shownRar = it => (it.unid ? UNID_RAR : it.rarity);
const itemCss = it => it.unid ? UNID_COL : isSet(it) ? SET_CSS : RARITY[it.rarity].css;
const itemRgb = it => it.unid ? UNID_RGB : isSet(it) ? SET_RGB : RARITY[it.rarity].rgb;
// 끼고 있는 세트 개수 → 보너스 옵션(가짜 아이템)과 효과
function setBonuses(items) {
  const n = {}, seen = new Set();   // 부위마다 한 번만: 같은 세트 반지 두 개는 1개로 셈
  for (const it of items) { if (!isSet(it)) continue; const key = it.set + ':' + slotKind(BASES[it.base]); if (seen.has(key)) continue; seen.add(key); n[it.set] = (n[it.set] || 0) + 1; }
  const opts = [], fx = [];
  for (const k in n) { const S = SETS[k]; if (n[k] >= 2) opts.push(...S.b2); if (n[k] >= 4) { opts.push(...S.b4.opts); fx.push(S.b4.fx); } }
  return { n, pseudo: opts.length ? [{ base: null, opts }] : [], fx };
}

/* ---------- 미확인 장비 (12/4) ----------
   유니크 이상으로 떨어진 장비는 옵션·전설 효과·세트를 숨긴 채(it.unid) 떨어질 수 있어요: 유니크 50% · 에픽 75% · 레전더리(세트) 늘.
   숨긴 동안은 옵션이 없는 장비와 똑같이 다뤄져서(낄 수는 없음) 다른 코드가 몰라도 안전해요. 식별 스크롤로 감정하면 그대로 드러나고,
   ID_GLOW 확률로 '빛나는 감정': 가장 낮게 나온 옵션 하나가 최대치로 올라요. 고유(보스 고정 장비)·상점·행운 상자 장비는 늘 식별된 채 */
const UNID_CHANCE = [0, 0, .5, .75, 1, 0];   // 흔함 … 고유
const ID_GLOW = .2;
function hideItem(it, force) {   // force: 늘 숨김 (훈련장 시험)
  if (!it || it.unid || !(it.rarity >= 2 && it.rarity <= 4)) return it;
  if (!force && Math.random() >= (isSet(it) ? 1 : UNID_CHANCE[it.rarity])) return it;
  it.unid = { opts: it.opts || [] };
  if (it.fx) it.unid.fx = it.fx;
  if (it.set) it.unid.set = it.set;
  it.opts = []; delete it.fx; delete it.set;
  return it;
}
// 감정: 숨긴 것을 돌려놓고, 빛나는 감정이면 그 옵션 id를 돌려줘요
function revealItem(it, glowChance = ID_GLOW) {
  const U = it && it.unid; if (!U) return null;
  it.opts = U.opts || []; if (U.fx) it.fx = U.fx; if (U.set) it.set = U.set; delete it.unid;
  let glow = null;
  if (it.opts.length && Math.random() < glowChance) {
    const room = o => { const d = OPTIONS[o.id], [lo, hi] = d ? optRange(o) : [0, 0]; return hi > lo ? (hi - o.v) / (hi - lo) : 0; };   // 그 단계 안에서
    const o = it.opts.slice().sort((a, b) => room(b) - room(a))[0];
    if (o && room(o) > .01) { o.v = optRange(o)[1]; glow = o.id; }
  }
  return { glow };
}
const unidCount = it => (it && it.unid && it.unid.opts ? it.unid.opts.length : 0);

/* ---------- numbers an item gives ---------- */
const ilvlScale = l => Math.pow(1.075, l - 1);
const hpScale = l => Math.pow(1.065, l - 1);
/* 밸런스 점검(12/2): 무기 위력은 아이템 레벨 하나로 정해요.
   예전엔 지역 바탕 수치(뒤 지역일수록 최대 2.6배)에 아이템 레벨 곡선(×1.075/레벨)이 또 곱해졌고, 첫 지역 바탕은 어디서나 떨어져서
   같은 구역·같은 레벨 양손검이 2.6배까지 차이 났어요. 이제는 종류마다 첫 지역 평균(WPN_MEAN[종류:0]) × 레벨 단계 wpnTier(종류, ilvl)이고,
   바탕마다 개성은 그 지역 평균 대비 ±12%까지만(긴 칼·느린 칼이 조금 더 세게). 지역에 맞는 무기의 곡선은 예전과 ±10% 안 */
const WPN_VAR = [.88, 1.12];
let WPN_MEAN = null; const WPN_K = new Map();
const wpnAvg = b => (b.min + b.max) / 2;
const wpnRegion = b => (b.fixed ? WA_FIXED[b.fixed] || 0 : b.region || 0);   // 고유는 떨구는 보스의 지역(계획 고유는 숲)
function wpnMeans() {   // 종류·지역별 평균 (양손 베기 ×.85를 적용한 뒤 값)
  if (WPN_MEAN) return WPN_MEAN;
  const acc = {};
  for (const id in BASES) { const q = BASES[id]; if (!q.kind || q.fixed || q.slot !== 'main') continue; const k = q.kind + ':' + (q.region || 0); (acc[k] = acc[k] || []).push(wpnAvg(q)); }
  WPN_MEAN = {}; for (const k in acc) WPN_MEAN[k] = acc[k].reduce((a, v) => a + v, 0) / acc[k].length;
  return WPN_MEAN;
}
// 레벨 단계: 예전 지역 바탕의 오름(숲 1 → 별빛 틈 2.3~3.1, 종류마다 다름)을 레벨에 고르게 편 것. 별빛 틈 첫 구역이 Lv55
function wpnTier(kind, l) {
  const M = wpnMeans(), r0 = M[kind + ':0'], r7 = M[kind + ':7'];
  return 1 + (r0 && r7 ? (r7 / r0 - 1) / 54 : .025) * (l - 1);
}
function wpnScale(b) {
  if (WPN_K.has(b)) return WPN_K.get(b);
  const WPN_MEAN = wpnMeans(), ref = WPN_MEAN[b.kind + ':0'], reg = WPN_MEAN[b.kind + ':' + wpnRegion(b)] || ref;
  const k = ref ? ref * Math.max(WPN_VAR[0], Math.min(WPN_VAR[1], wpnAvg(b) / reg)) / wpnAvg(b) : 1;
  WPN_K.set(b, k); return k;
}
/* 아이템 레벨과 착용 레벨(12/13, 사용자: "착용가능레벨이랑 아이템 레벨을 분리. 아이템레벨은 … 데미지가 쎄냐로 비례"):
   아이템 레벨 = 얼마나 센가, 착용 레벨 = 언제 낄 수 있나(아이템 레벨 − ILVL_OVER, 만렙 LV_MAX에서 멈춤, game.js equipFromBag이 막음).
   착용 레벨이 만렙에서 멈추니까 만렙은 아이템 레벨 그대로의 힘을 내요. 보통 드롭은 ILVL_TOP(63)에서 멈추고(균열 깊은 층), 그 위는 악몽 고유(NM_UQ_LV)뿐.
   effIlvl: 예전처럼 착용 레벨이 안 되는데 이미 끼고 있던 것만 (캐릭터 레벨 + ILVL_OVER)만큼 — 그 규칙은 game.js가 itemLvCap을 바꿔 끼움 */
const ILVL_OVER = 3, ILVL_TOP = LV_MAX + ILVL_OVER;
const itemReq = it => { const b = it && BASES[it.base]; return Math.max((b && b.req) || 1, Math.min(LV_MAX, (it && it.ilvl || 1) - ILVL_OVER)); };
let itemLvCap = () => Infinity;
const effIlvl = it => Math.max(1, Math.min(it.ilvl, itemLvCap()));
/* ---------- 직업 계열 장비 (12/12, 기획 문서 「능력치 계열 장비 기획」 1·3·4단계, 각인은 아직) ----------
   방어구·장신구 264종은 모두 다섯 직업 스타일 중 하나예요: 전사·수도사 = 힘, 도적·사냥꾼 = 민첩, 마법사 = 의지 (「표와 정할 것」의 스타일별 칸 표 그대로).
   ① 방어도·체력: 무기(12/2)처럼 아이템 레벨 하나로 정해요. 부위 몫(ARM_SHARE·HP_SHARE) × 레벨 기준선(ARM_LINE·HP_LINE) × 계열 배율(FAM_MUL)
      × 바탕 개성(같은 스타일·부위·구간 바탕끼리 견준 ±12%) × 아이템 레벨 곡선. 기준선은 12/12 지역 바탕 평균(다섯 부위 합)을 그 구간 레벨에 이은 선이라
      제 지역에서 주운 바탕은 예전 수치 언저리고, 숲 바탕도 뒤 지역에서 같은 힘을 내요(예전엔 같은 레벨에서 3~4배 차이). 방패는 계열 배율 없이 기준선만.
   ② 기본 옵션(고정, b.imp): 바탕이 나오는 지역 레벨에서의 값이 기준이고, 아이템 레벨을 따라 옵션 단계 평균처럼 커져요(IMP_CURVE, 이동 속도는 그대로).
      계열 성향(FAM_TRAIT, 아이템 레벨로): 민첩 장갑·장화·망토 이동 속도 +2~4% · 의지 투구·상의 최대 마나 +4~12 · 의지 장신구 모든 저항 +3~8% (이미 그만큼 있으면 그대로)
   ③ 계열 능력치 줄: 레어부터 옵션 한 칸이 그 계열 능력치(o.fam = 부위 묶음). 상의 6~12 · 투구·장갑·장화·망토 4~8 · 반지·목걸이·유물 3~7을 다른 옵션처럼
      단계 Ⅰ~Ⅴ로(Lv1 평균은 그 절반쯤, Lv48부터 1.35배). 칸 수는 등급표 그대로라 흔함엔 없고, 예전 장비는 불러올 때 한 줄 덤(famEnsure)
   ④ 드롭: 든 무기의 주 능력치 계열이 절반, 나머지 두 계열이 4분의 1씩(힘+민첩 무기는 힘·민첩 40%씩, 의지 20%). 같은 부위 안에서만 바꿔 뽑아(famPick)
      부위·무기·방패 비율은 그대로. 던전은 같은 구간 들판 지역 장비도 같이(거미·고블린 → 늪, 해적 → 협곡, DROP_ALSO) */
const STYLE_IDS = {
  warrior: 'arm_hd_n04 arm_hd_n05 arm_hd_n07 arm_hd_n08 arm_hd_n09 arm_ch_n05 arm_ch_n07 arm_ch_n08 arm_ch_n09 arm_gl_n04 arm_gl_n07 arm_gl_n08 arm_gl_n09 arm_bt_n07 arm_bt_n08 arm_bt_n09 arm_ck_n09 acc_rg_n01 acc_rg_n07 acc_nk_n07 acc_nk_n08 acc_rl_n07 acc_rl_002 arm_hd_w01 arm_ch_w01 arm_gl_w01 arm_bt_w01 arm_ck_w01 acc_nk_w01 arm_ch_w02 arm_bt_w02 acc_rg_w02 arm_ck_w02 acc_nk_w02 acc_rl_w02 arm_gl_w03 arm_bt_w03 acc_rg_w03 acc_rl_w03 arm_ck_w03 acc_nk_w03 arm_ck_w05 acc_rg_w05 acc_rl_w05 arm_ck_w06 acc_rg_w06 acc_nk_w06 acc_rl_w06 arm_hd_003 arm_ch_005 arm_hd_005',
  monk: 'arm_ch_n03 arm_gl_n02 arm_bt_n02 arm_ck_n01 arm_ck_n02 acc_rg_n04 acc_nk_n01 acc_nk_n04 acc_rl_n01 arm_ch_001 acc_rg_001 acc_rl_001 arm_hd_m01 arm_gl_m02 arm_bt_m02 arm_ck_m02 acc_rl_m02 arm_hd_m03 arm_ch_m03 arm_gl_m03 arm_bt_m03 arm_ck_m03 acc_rg_m03 acc_nk_m03 acc_rl_m03 arm_hd_m04 arm_ch_m04 arm_gl_m04 arm_bt_m04 arm_ck_m04 acc_rg_m04 acc_nk_m04 acc_rl_m04 arm_hd_m05 arm_ch_m05 arm_gl_m05 arm_bt_m05 arm_ck_m05 acc_rg_m05 acc_nk_m05 acc_rl_m05 arm_hd_m06 arm_ch_m06 arm_gl_m06 arm_bt_m06 arm_ck_m06 acc_rg_m06 acc_nk_m06 acc_rl_m06 arm_hd_002',
  rogue: 'arm_ch_n02 arm_ch_n04 arm_gl_n05 arm_bt_n05 arm_ck_n04 arm_ck_n05 arm_ck_n06 arm_ck_n07 acc_rg_n05 acc_nk_n05 acc_rl_n04 acc_rl_n05 arm_hd_001 arm_gl_001 arm_bt_001 acc_rg_002 arm_ck_r01 acc_nk_r01 acc_rl_r01 arm_hd_r02 arm_gl_r02 acc_rg_r02 acc_nk_r02 arm_hd_r03 arm_ch_r03 arm_hd_r04 arm_ch_r04 arm_gl_r04 arm_bt_r04 arm_ck_r04 acc_rg_r04 acc_nk_r04 acc_rl_r04 arm_hd_r05 arm_ch_r05 arm_gl_r05 arm_bt_r05 arm_ck_r05 acc_rg_r05 acc_nk_r05 acc_rl_r05 arm_hd_r06 arm_ch_r06 arm_gl_r06 arm_bt_r06 arm_ck_r06 acc_rg_r06 acc_nk_r06 acc_rl_r06 arm_ch_002 arm_bt_002',
  hunter: 'arm_hd_n01 arm_hd_n02 arm_hd_n03 arm_hd_n06 arm_ch_n01 arm_ch_n06 arm_gl_n01 arm_gl_n03 arm_gl_n06 arm_bt_n01 arm_bt_n03 arm_bt_n04 arm_bt_n06 arm_ck_n03 arm_ck_n08 arm_ck_n11 acc_rg_n02 acc_nk_n02 acc_rl_n02 acc_rl_n06 arm_ck_h01 arm_ch_h02 arm_ck_h02 acc_nk_h02 acc_rl_h02 arm_hd_h03 arm_ch_h03 arm_gl_h03 arm_bt_h03 arm_ck_h03 acc_rg_h03 acc_nk_h03 acc_rl_h03 acc_rg_h04 acc_nk_h04 arm_hd_h05 arm_ch_h05 arm_gl_h05 arm_bt_h05 arm_ck_h05 acc_rg_h05 acc_nk_h05 acc_rl_h05 arm_hd_h06 arm_ch_h06 arm_gl_h06 arm_bt_h06 acc_rg_h06 acc_nk_h06 acc_rl_h06 acc_rg_003 arm_hd_004 arm_ch_004 arm_bt_003',
  mage: 'arm_hd_n10 arm_ch_n10 arm_gl_n10 arm_bt_n10 arm_ck_n10 arm_ck_n12 acc_rg_n03 acc_rg_n06 acc_rg_n08 acc_rg_n09 acc_rg_n10 acc_nk_n03 acc_nk_n06 acc_nk_n09 acc_nk_n10 acc_rl_n03 acc_rl_n08 acc_rl_n09 acc_rl_n10 acc_nk_001 arm_hd_z01 arm_ch_z01 arm_gl_z01 arm_bt_z01 arm_ck_z01 acc_rg_z01 acc_rl_z01 arm_hd_z02 arm_ch_z02 arm_gl_z02 arm_bt_z02 arm_ck_z02 arm_hd_z03 arm_gl_z03 arm_bt_z03 arm_ck_z03 acc_rl_z03 arm_hd_z04 arm_ch_z04 arm_gl_z04 arm_bt_z04 arm_ck_z04 acc_rl_z04 arm_hd_z05 arm_ch_z05 arm_gl_z05 arm_bt_z05 acc_nk_z05 acc_rl_003 arm_ch_003 acc_rg_004 acc_nk_002 acc_rg_005 acc_rg_006 arm_bt_004 acc_nk_003 arm_ch_006 acc_rl_004',
};
const STYLE_FAM = { warrior: 'str', monk: 'str', rogue: 'dex', hunter: 'dex', mage: 'wil' };
const STYLE_NAME = { warrior: '전사', monk: '수도사', rogue: '도적', hunter: '사냥꾼', mage: '마법사' };
const FAM_NAME = { str: '힘', dex: '민첩', wil: '의지' };
const FAM_MUL = { str: [1.3, 1.2], dex: [.9, .9], wil: [.65, .85] };   // [방어도, 체력] 배율: 힘은 단단하고, 민첩은 가볍고, 의지는 얇은 대신 마나·저항
// 지역 → 구간(1 숲 … 6 폭풍·틈)과 그 지역 구역 레벨(map.js ZONES 기본 레벨 평균, 없으면 아래 표)
const REGION_BAND = { 0: 1, 8: 2, 1: 2, 9: 2, 2: 3, 10: 3, 12: 3, 4: 4, 3: 4, 11: 5, 5: 5, 6: 6, 7: 6 };
const REGION_LV0 = { 0: 3, 8: 8, 1: 12, 9: 16, 2: 20, 10: 25, 12: 27, 4: 30, 3: 35, 11: 40, 5: 45, 6: 51, 7: 56 };
let REGION_LV = null;
function regionLv(r) {
  if (!REGION_LV) {
    REGION_LV = { ...REGION_LV0 };
    const Z = typeof window !== 'undefined' && window.ZONES, acc = {};
    if (Z) for (const z of Z) { const k = z.region || 0; (acc[k] = acc[k] || []).push(z.base); }
    for (const k in acc) REGION_LV[k] = acc[k].reduce((a, v) => a + v, 0) / acc[k].length;
  }
  return REGION_LV[r || 0] || REGION_LV0[0];
}
// 레벨 기준선: 다섯 부위(투구·상의·장갑·장화·망토) 바탕 수치 합의 구간 평균 [구간 레벨, 합] (12/12 BASES에서 잼). 사이는 곧게 잇고 양끝은 끝 기울기로 늘려요
const ARM_LINE = [[3, 22.6], [12, 28.6], [23, 34.7], [33, 47.2], [43.5, 59.6], [53, 76.1]];
const HP_LINE = [[3, 43.5], [12, 57.3], [23, 69], [33, 94], [43.5, 116.4], [53, 148.8]];
const ARM_SHARE = { head: .211, chest: .37, hands: .133, feet: .136, cloak: .151, off: .254 };
const HP_SHARE = { head: .21, chest: .434, hands: .113, feet: .114, cloak: .129 };
function lineAt(P, L) { let i = 1; while (i < P.length - 1 && L > P[i][0]) i++; const [a, x] = P[i - 1], [b, y] = P[i]; return x + (y - x) * (L - a) / (b - a); }
const ARM_VAR = [.88, 1.12];
const famOf = b => (b && b.fam) || null;
// 바탕마다 [방어도 배율, 체력 배율] = 계열 배율 × 개성(같은 스타일·부위·구간 바탕 평균에 견줘 ±12%). 고유는 예전대로(null)
const ARM_K = new Map();
function armK(b) {
  if (ARM_K.has(b)) return ARM_K.get(b);
  let k = null;
  if (b && !b.kind && !b.fixed && ARM_SHARE[b.slot]) {
    const band = REGION_BAND[b.region || 0] || 1, peers = Object.values(BASES).filter(q => !q.kind && !q.fixed && q.slot === b.slot && (q.style || '') === (b.style || '') && (REGION_BAND[q.region || 0] || 1) === band);
    const mean = key => peers.reduce((a, q) => a + (q[key] || 0), 0) / Math.max(1, peers.length);
    const ind = key => (b[key] && mean(key) ? Math.max(ARM_VAR[0], Math.min(ARM_VAR[1], b[key] / mean(key))) : 1);
    const M = FAM_MUL[b.fam] || [1, 1];
    k = [M[0] * ind('armor'), M[1] * ind('hp')];
  }
  ARM_K.set(b, k); return k;
}
// 기본 옵션이 레벨 따라 커지는 곡선: 옵션 단계 평균(예전 범위 가운데 대비 Lv1 ×.5 · Lv12 ×.63 · Lv24 ×.83 · Lv36 ×1.08 · Lv48부터 ×1.35)
const IMP_CURVE = [[1, .5], [12, .63], [24, .83], [36, 1.08], [48, 1.35]];
const impCurve = L => (L >= 48 ? 1.35 : L <= 1 ? .5 : lineAt(IMP_CURVE, L));
const IMP_FLAT = new Set(['move', 'block']);   // 레벨 따라 커지지 않는 줄
// 이 장비의 기본 옵션 {id: 값} (아이템 레벨에 맞춘 것). 무기·고유는 바탕 그대로
function impOf(it) {
  const b = it && BASES[it.base]; if (!b || (!b.imp && !b.fam)) return {};
  if (b.kind || b.fixed) return b.imp || {};
  const L = effIlvl(it), k = impCurve(L) / impCurve(regionLv(b.region)), out = {};
  for (const id in b.imp) {
    const v = b.imp[id], d = OPTIONS[id];
    if (IMP_FLAT.has(id) || !d) { out[id] = v; continue; }
    const x = v * k; out[id] = d.step ? Math.max(d.step, +(Math.round(x / d.step) * d.step).toFixed(2)) : Math.max(1, Math.round(x));
  }
  const T = b.fam && (FAM_TRAIT[b.fam] || {})[b.slot];   // 계열 성향: 아이템 레벨만 보고 정해요. 바탕에 이미 그 이상 있으면 그대로
  if (T) for (const id in T) out[id] = Math.max(out[id] || 0, traitAt(id, T[id], L));
  return out;
}
// 계열 성향(고정 옵션): 부위마다 Lv48부터의 값. 그 아래는 이동 속도는 절반부터 곧게, 나머지는 기본 옵션 곡선대로(Lv1 약 37%)
//   이동 속도 +2 → +4% · 최대 마나 +4 → +12 · 모든 저항 +3 → +8%
const FAM_TRAIT = {
  dex: { hands: { move: 4 }, feet: { move: 4 }, cloak: { move: 4 } },
  wil: { head: { mp: 12 }, chest: { mp: 12 }, ring: { res_all: 8 }, neck: { res_all: 8 }, relic: { res_all: 8 } },
};
const traitAt = (id, top, L) => Math.round(id === 'move' ? top / 2 + top / 2 * Math.min(1, (L - 1) / 47) : top * impCurve(L) / 1.35);
// 계열 능력치 줄 크기: 부위 묶음마다 [아래, 위] (단계 Ⅰ~Ⅴ는 다른 옵션처럼 tierBand로)
const FAM_LINE = { chest: { min: 6, max: 12 }, armor: { min: 4, max: 8 }, acc: { min: 3, max: 7 } };
const famGroup = b => (b.slot === 'chest' ? 'chest' : ['ring', 'neck', 'relic'].includes(b.slot) ? 'acc' : 'armor');
function famRoll(b, ilvl) {   // 그 바탕의 계열 능력치 줄 하나 { id, v, t, fam }
  const g = famGroup(b), def = FAM_LINE[g], M = tierMax(ilvl || 1), t = M - pickWeighted(TIER_W.slice(0, M));
  const [lo, hi] = tierBand(def, t);
  return { id: b.fam, v: Math.round(lo + Math.random() * (hi - lo)), t, fam: g };
}
// 예전 장비(레어 이상)에 계열 능력치 줄을 한 번 덤으로. 같은 능력치 옵션이 이미 있으면 그 줄을 계열 줄로 삼아요
function famEnsure(it) {
  const b = it && BASES[it.base];
  if (!b || !b.fam || it.fl || !(it.rarity >= 1 && it.rarity <= 4)) return it;
  const list = it.unid ? (it.unid.opts = it.unid.opts || []) : (it.opts = it.opts || []);
  if (!list.some(o => o.fam)) {
    const same = list.find(o => o.id === b.fam);
    if (same) same.fam = famGroup(b); else list.unshift(famRoll(b, it.ilvl));
  }
  it.fl = 1;
  return it;
}
// 든 무기의 주 능력치 → 계열별 드롭 무게
const FAM_DROP = { '힘': { str: 2, dex: 1, wil: 1 }, '민첩': { str: 1, dex: 2, wil: 1 }, '의지': { str: 1, dex: 1, wil: 2 }, '힘+민첩': { str: 2, dex: 2, wil: 1 } };
function famWeights() {
  try {
    if (typeof C === 'undefined' || !C || !C.equip) return null;
    const m = C.equip.main && BASES[C.equip.main.base];
    return FAM_DROP[(m && m.stat) || '힘'] || null;
  } catch (e) { return null; }
}
// 바탕 목록에서 하나: 고르게 뽑고, 계열 장비면 같은 부위 안에서 계열을 무게대로 다시 골라요
function famPick(ids) {
  const id = ids[Math.floor(Math.random() * ids.length)], b = BASES[id], W = famWeights();
  if (!b || !b.fam || !W) return id;
  const sk = slotKind(b), by = {};
  for (const q of ids) { const c = BASES[q]; if (c.fam && slotKind(c) === sk) (by[c.fam] = by[c.fam] || []).push(q); }
  const fams = Object.keys(by), f = fams[pickWeighted(fams.map(k => W[k] || 1))], list = by[f];
  return list[Math.floor(Math.random() * list.length)];
}
function applyFamily() {
  for (const st in STYLE_IDS) for (const id of STYLE_IDS[st].split(' ')) {
    const b = BASES[id]; if (!b) continue;
    b.style = st; b.fam = STYLE_FAM[st];
  }
}
applyFamily();

function itemStats(it) {
  const b = BASES[it.base], r = RARITY[it.rarity], L = effIlvl(it), s = ilvlScale(L);
  const out = { armor: 0, hp: 0, block: 0 };
  const en = it.enh || 0, ek = 1 + en * .05;   // 강화: +5% damage / +6% armour and health per level
  if (isWeapon(b)) {
    const w = s * wpnScale(b) * wpnTier(b.kind, L) * r.mult;
    let lo = b.min * w, hi = b.max * w;
    /* 이 무기 옵션(12/10): 기본 피해 → +추가 물리 → ×물리 피해 % → ×강화. 원소 추가 피해는 기본 피해 평균의 v%를 원소마다 다른 폭으로.
       mod: 옵션으로 바뀐 숫자(툴팁에서 파랗게) */
    const avg0 = (lo + hi) / 2, loc = {}, mod = {}, flat = {};
    for (const o of it.opts || []) { const d = OPTIONS[o.id]; if (d && d.loc) loc[o.id] = (loc[o.id] || 0) + o.v; }
    for (const id of ['wflat', 'wfire', 'wcold', 'wlight']) if (loc[id]) { const f = OPTIONS[id].flat, a = avg0 * loc[id] / 100; flat[id] = [Math.max(1, Math.round(a * f[0] * ek)), Math.max(1, Math.round(a * f[1] * ek))]; }
    if (flat.wflat) { lo += flat.wflat[0] / ek; hi += flat.wflat[1] / ek; mod.phys = 1; }
    if (loc.wphys) { lo *= 1 + loc.wphys / 100; hi *= 1 + loc.wphys / 100; mod.phys = 1; }
    out.min = Math.max(1, Math.round(lo * ek));
    out.max = Math.max(out.min, Math.round(hi * ek));
    for (const el of ['fire', 'cold', 'light']) if (flat['w' + el]) { out[el] = flat['w' + el]; mod[el] = 1; }
    out.crit = +(baseCrit(b) + (loc.wcrit || 0)).toFixed(1); if (loc.wcrit) mod.crit = 1;
    out.interval = b.interval / (1 + (loc.waspd || 0) / 100); if (loc.waspd) mod.aps = 1;
    out.flat = flat; out.mod = mod;
  }
  const ak = armK(b);   // 직업 계열 장비·방패(12/12): 부위 몫 × 레벨 기준선 × 계열 배율 × 개성. 고유는 예전대로 바탕 수치 × 레벨
  if (b.armor) out.armor = Math.round(ak ? ARM_SHARE[b.slot] * lineAt(ARM_LINE, L) * ak[0] * s : b.armor * s);
  if (b.hp) out.hp = Math.round(ak && HP_SHARE[b.slot] ? HP_SHARE[b.slot] * lineAt(HP_LINE, L) * ak[1] * hpScale(L) : b.hp * hpScale(L));
  if (en) { out.armor = Math.round(out.armor * (1 + en * .06)); out.hp = Math.round(out.hp * (1 + en * .06)); }
  if (b.block) out.block = b.block;
  return out;
}
// 무기 하나의 평균 피해(물리 + 원소 추가)와 초당 피해 (치명·옵션 빼고, 툴팁 비교용)
const elemAvg = s => ['fire', 'cold', 'light'].reduce((a, el) => a + (s[el] ? (s[el][0] + s[el][1]) / 2 : 0), 0);
const wpnDps = s => ((s.min + s.max) / 2 + elemAvg(s)) / s.interval;
const optSum = (items, id) => items.reduce((a, it) => a + it.opts.reduce((s, o) => s + (o.id === id ? o.v : 0), 0) + (it.base ? impOf(it)[id] || 0 : 0), 0);   // 기본 옵션은 아이템 레벨에 맞춘 값(impOf, 12/12)

/* ---------- pixel icons (16x16, drawn by code so every base has one) ---------- */
const ICON_COLORS = {
  k: '#1c1b19', s: '#e4e8ee', S: '#b4bac6', d: '#7c8190', b: '#d8a24a', B: '#9a6a2c', t: '#2c7074', T: '#1e5056',
  w: '#b48a58', W: '#7a5634', g: '#7a8a50', G: '#55663c', l: '#8a6240', L: '#5e4028', y: '#ffd24a', Y: '#c8961e',
  r: '#d8402c', R: '#8c2418', c: '#9ad8ff', C: '#4a8ac8', x: '#ffffff', h: '#d8c8a8', i: '#5a5a62',
};
// 이름대로 생긴 장비: the name decides the shape (삿갓 → wide cone, 두건 → hood, 가면투구 → face plate …)
function helmStyle(id) {
  const b = typeof BASES !== 'undefined' && BASES[id]; if (!b) return 'hood'; if (b.helm) return b.helm;
  const n = b.name;
  if (/사슬관/.test(n)) return 'circlet';
  if (/머리띠/.test(n)) return 'band';
  if (/왕관/.test(n)) return 'crown';
  if (/삿갓/.test(n)) return 'brim';
  if (/털.*모자|곰털/.test(n)) return 'furcap';
  if (/모자/.test(n)) return 'cap';
  if (/사슬/.test(n)) return 'coif';
  if (/가면/.test(n)) return 'mask';
  if (/반투구/.test(n)) return 'half';
  if (/기사/.test(n)) return 'knight';
  if (/갑충/.test(n)) return 'beetle';
  if (/분화구|뿔/.test(n)) return 'horn';
  if (/두건|후드/.test(n)) return b.mat === 'fur' ? 'furhood' : 'hood';
  return b.mat === 'plate' ? 'helm' : 'hood';
}
function chestStyle(id) {
  const b = typeof BASES !== 'undefined' && BASES[id]; if (!b) return 'tunic'; if (b.style) return b.style;
  const n = b.name;
  if (/도롱이/.test(n)) return 'straw';
  if (/조끼/.test(n)) return 'vest';
  if (/법복|두루마기|로브|망토/.test(n)) return 'robe';
  if (/외투/.test(n)) return 'coat';
  if (/흉갑|판금|돌비늘/.test(n) || b.mat === 'plate') return 'plate';
  if (/사슬|비늘/.test(n) || b.mat === 'mail') return 'mail';
  return 'tunic';
}
function handStyle(id) { const b = typeof BASES !== 'undefined' && BASES[id]; if (!b) return 'glove'; const n = b.name;
  return /손목띠|붕대/.test(n) ? 'wrap' : /벙어리/.test(n) ? 'mitten' : /건틀릿|손아귀/.test(n) || b.mat === 'plate' ? 'gauntlet' : 'glove'; }
// 망토 모양 (12/4): 바탕의 cloak 값 (game.js CLOAK_STYLE)
function cloakStyle(id) { const b = typeof BASES !== 'undefined' && BASES[id]; return (b && b.cloak) || 'cape'; }
function footStyle(id) { const b = typeof BASES !== 'undefined' && BASES[id]; if (!b) return 'boot'; const n = b.name;
  return /짚신|신$|각반/.test(n) ? 'sandal' : /철장화/.test(n) || b.mat === 'plate' ? 'greave' : 'boot'; }
const ICON_SHAPES = new Set(['f_stiletto', 'f_kris', 'f_kukri', 'f_saber', 'f_broad', 'f_rapier', 'f_falchion', 'f_zwei', 'f_morning', 'f_hammer', 'f_double', 'f_glaive', 'f_trident', 'f_halberd', 'f_crystal', 'f_crook', 'f_ring', 'f_recurve', 'f_long', 'f_round', 'f_kite', 'f_tower', 'f_knuckle', 'f_cestus', 'f_claw', 'f_gauntlet', 'h_brim', 'h_cap', 'h_furcap', 'h_hood', 'h_furhood', 'h_coif', 'h_circlet', 'h_crown', 'h_helm', 'h_half', 'h_knight', 'h_mask', 'h_beetle', 'h_horn', 'c_vest', 'c_straw', 'c_robe', 'c_coat', 'c_plate', 'c_mail', 'g_wrap', 'g_mitten', 'g_gauntlet', 'g_glove', 'b_sandal', 'b_greave', 'b_boot', 'k_cape', 'k_mantle', 'k_leaf', 'k_oiled', 'k_tattered', 'k_hood', 'k_ragged', 'k_fur', 'k_royal', 'k_ember', 'k_feather', 'k_star', 'k_moss', 'k_sail', 'k_web']);
function iconShapeKey(baseId) {   // new items with a form or a named shape get their own picture instead of an old one
  const B0 = typeof BASES !== 'undefined' && BASES[baseId]; if (!B0 || !B0.icon) return null;
  const f = B0.form ? 'f_' + B0.form : B0.slot === 'head' ? 'h_' + helmStyle(baseId) : B0.slot === 'chest' ? 'c_' + chestStyle(baseId)
    : B0.slot === 'hands' ? 'g_' + handStyle(baseId) : B0.slot === 'feet' ? 'b_' + footStyle(baseId) : B0.slot === 'cloak' ? 'k_' + cloakStyle(baseId) : null;
  return f && ICON_SHAPES.has(f) ? f : null;
}
function iconGrid(baseId) {
  const g = Array.from({ length: 16 }, () => Array(16).fill('.'));
  const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) g[y][x] = c; };
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let k = 0; k <= n; k++) px(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, c); };
  const disc = (cx, cy, r, c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) px(x, y, c); };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, c); };
  // blade along the diagonal: bright edge above, darker below
  const blade = (x0, y0, x1, y1, wide) => { line(x0, y0, x1, y1, 's'); line(x0 + 1, y0, x1, y1 + 1, 'S'); if (wide) line(x0 + 1, y0 + 1, x1 - 1, y1 + 1, 'd'); };
  const crest = typeof BASES !== 'undefined' && BASES[baseId] ? BASES[baseId].crest : null;   // 망토 등 문장 (왕관·뿔·번개·검은 해)
  { const f = iconShapeKey(baseId); if (f) baseId = f; }   // 모양마다 제 그림
  if (typeof BASES !== 'undefined' && BASES[baseId] && BASES[baseId].icon) baseId = BASES[baseId].icon;   // later items borrow an older picture
  const arc = (cx, cy, rx, ry, a0, a1, c, n = 24) => { for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; px(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, c); } };
  const tri = (x0, y0, x1, y1, x2, y2, c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const e = (ax, ay, bx, by) => (bx - ax) * (y - ay) - (by - ay) * (x - ax); const d0 = e(x0, y0, x1, y1), d1 = e(x1, y1, x2, y2), d2 = e(x2, y2, x0, y0); if ((d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0)) px(x, y, c); } };
  switch (baseId) {
    // ── 무기 모양별 ──
    case 'f_stiletto': line(6, 9, 13, 2, 's'); line(7, 9, 13, 3, 'S'); line(4, 7, 8, 11, 'i'); line(3, 12, 5, 10, 'l'); px(2, 13, 'i'); break;
    case 'f_kris': for (let k = 0; k <= 7; k++) { const x = 6 + k, y = 9 - k + (k % 2 ? 0 : 1) * (k < 7 ? 1 : 0); px(x, y - 1, 's'); px(x, y, 'S'); } line(4, 8, 7, 11, 'b'); line(3, 12, 5, 10, 'l'); px(2, 13, 'b'); break;
    case 'f_kukri': arc(9, 10, 5, 6, -1.9, -.4, 's'); arc(9, 10, 4, 5, -1.9, -.4, 'S'); arc(9, 10.6, 4, 4.2, -1.6, -.5, 'd'); line(3, 12, 6, 10, 'l'); line(3, 13, 6, 11, 'L'); px(2, 13, 'i'); break;
    case 'f_saber': arc(1, 14, 12, 11, -1.35, -.25, 's'); arc(1, 15, 12, 11, -1.3, -.25, 'S'); arc(4.5, 11, 2.2, 2.2, 1.2, 4.2, 'b', 10); line(2, 13, 4, 11, 'l'); break;
    case 'f_broad': blade(6, 9, 13, 2, true); line(7, 10, 14, 3, 'd'); line(3, 8, 8, 13, 'i'); line(3, 12, 5, 10, 'l'); disc(2, 13, 1, 'i'); break;
    case 'f_rapier': line(5, 10, 14, 1, 's'); line(6, 10, 14, 2, 'S'); arc(5, 10, 2.6, 2.6, 0, 6.28, 'b', 16); line(3, 12, 5, 10, 'l'); px(2, 13, 'b'); break;
    case 'f_falchion': blade(5, 9, 13, 1, true); tri(9, 5, 14, 0, 14, 4, 's'); line(8, 8, 14, 3, 'S'); line(3, 8, 7, 12, 'i'); line(1, 13, 4, 10, 'l'); px(0, 14, 'i'); break;
    case 'f_zwei': blade(5, 9, 15, -1, true); line(6, 10, 15, 1, 'd'); line(2, 7, 7, 12, 'i'); px(2, 6, 'i'); px(8, 13, 'i'); line(1, 13, 4, 10, 'l'); line(0, 14, 2, 12, 'L'); px(7, 7, 'b'); break;
    case 'f_morning': line(2, 14, 8, 8, 'w'); line(3, 14, 8, 9, 'W'); disc(10.5, 5.5, 3, 'i'); disc(10, 5, 2, 'S'); for (const [x, y] of [[10, 1], [14, 5], [11, 9], [7, 5], [13, 2], [13, 8], [8, 2]]) px(x, y, 's'); break;
    case 'f_hammer': line(2, 14, 9, 7, 'w'); line(3, 14, 9, 8, 'W'); for (let k = -3; k <= 3; k++) { px(9 + k, 3 + k, 'S'); px(10 + k, 3 + k, 'i'); px(10 + k, 4 + k, 'i'); } rect(5, 0, 7, 1, 's'); rect(12, 7, 14, 8, 's'); break;
    case 'f_double': line(2, 14, 11, 5, 'w'); line(3, 14, 11, 6, 'W'); tri(8, 3, 12, 1, 11, 6, 'S'); tri(11, 6, 15, 4, 13, 9, 'S'); tri(9, 2, 6, 1, 8, 5, 'S'); line(5, 1, 8, 4, 's'); line(14, 3, 13, 10, 's'); px(11, 5, 'i'); break;
    case 'f_glaive': line(1, 15, 10, 6, 'w'); line(2, 15, 10, 7, 'W'); tri(10, 6, 15, 0, 12, 7, 's'); line(10, 6, 15, 1, 'S'); px(10, 7, 'b'); px(9, 7, 'b'); break;
    case 'f_trident': line(1, 15, 10, 6, 'w'); line(2, 15, 10, 7, 'W'); line(8, 6, 11, 9, 'i'); line(10, 5, 14, 1, 's'); line(8, 6, 11, 2, 'S'); line(11, 9, 14, 6, 'S'); px(11, 1, 's'); px(15, 5, 's'); px(14, 0, 'x'); break;
    case 'f_halberd': line(1, 15, 11, 5, 'w'); line(2, 15, 11, 6, 'W'); line(11, 5, 14, 2, 's'); tri(9, 4, 12, 2, 12, 7, 'S'); tri(9, 4, 12, 7, 7, 8, 'S'); line(13, 6, 15, 8, 'd'); px(7, 3, 'd'); break;
    case 'f_crystal': line(2, 14, 10, 6, 'w'); line(3, 14, 10, 7, 'W'); line(9, 5, 11, 7, 'b'); tri(10, 6, 14, 0, 15, 4, 'c'); tri(10, 6, 14, 0, 11, 3, 'C'); px(13, 2, 'x'); break;
    case 'f_crook': line(2, 14, 11, 5, 'w'); line(3, 14, 11, 6, 'W'); arc(11.5, 3.5, 2.8, 2.8, -3.6, .9, 'w', 14); arc(11.5, 3.5, 1.8, 1.8, -3.6, .9, 'W', 10); px(9, 5, 'g'); px(14, 6, 'g'); break;
    case 'f_ring': line(2, 14, 9, 7, 'w'); line(3, 14, 9, 8, 'W'); arc(11, 5, 3.6, 3.6, 0, 6.28, 'b', 28); arc(11, 5, 2.6, 2.6, 0, 6.28, 'B', 20); disc(11, 5, 1.2, 'c'); px(13, 8, 'b'); px(8, 2, 'Y'); break;
    case 'f_recurve': for (let k = 0; k <= 30; k++) { const v = -1 + k / 15, x = 5 + Math.cos(v * 1.25) * 5.2 - Math.abs(v) ** 6 * 3.4; px(x, 7.5 + v * 7, k % 8 === 0 ? 'W' : 'w'); } line(4, 0, 4, 15, 'h'); px(3, 0, 'w'); px(3, 15, 'w'); rect(9, 6, 10, 9, 'L'); line(4, 7, 14, 7, 'S'); px(15, 7, 's'); break;
    case 'f_long': for (let k = 0; k <= 30; k++) { const v = -1 + k / 15; px(6 + Math.cos(v * 1.1) * 4, 7.5 + v * 7.8, k % 7 === 0 ? 'W' : 'w'); } line(6, 0, 6, 15, 'h'); rect(9, 6, 10, 9, 'L'); line(6, 7, 15, 7, 'S'); px(14, 6, 'd'); px(14, 8, 'd'); break;
    // 권갑: 쇠고리 너클 · 징 박은 손싸개 · 세 갈래 갈퀴손 · 쇠 장갑
    case 'f_knuckle': for (let i = 0; i < 4; i++) { arc(3.5 + i * 3, 5.5, 1.7, 1.9, 0, 6.28, 's', 12); px(3 + i * 3, 4, 'x'); } rect(2, 8, 14, 9, 'S'); line(2, 8, 14, 8, 's'); arc(8, 9.5, 5.2, 4.5, .15, 2.99, 'd', 20); arc(8, 9.5, 4.2, 3.5, .3, 2.84, 'S', 16); break;
    case 'f_cestus': rect(3, 3, 12, 8, 'l'); for (const x of [5, 8, 11]) line(x, 3, x, 5, 'L'); line(3, 8, 12, 8, 'L'); for (const x of [4, 7, 10]) { px(x, 4, 's'); px(x + 1, 4, 'S'); } rect(5, 9, 10, 15, 'l'); for (let y = 9; y <= 14; y += 2) line(5, y, 10, y + 1, 'L'); px(12, 5, 'L'); break;
    case 'f_claw': rect(2, 9, 8, 14, 'l'); line(2, 9, 8, 9, 'L'); line(3, 10, 3, 13, 'L'); line(7, 8, 14, 1, 's'); line(8, 8, 14, 2, 'S'); line(8, 10, 15, 4, 's'); line(8, 11, 15, 5, 'S'); line(5, 8, 11, 1, 's'); line(6, 8, 11, 2, 'S'); rect(5, 8, 9, 10, 'd'); px(6, 9, 'x'); break;
    case 'f_gauntlet': rect(4, 2, 12, 9, 'S'); disc(8, 6, 4.2, 'S'); line(4, 2, 12, 2, 's'); for (const x of [6, 8, 10]) line(x, 2, x, 5, 'd'); line(4, 6, 12, 6, 'd'); rect(5, 10, 11, 15, 'd'); line(4, 10, 12, 10, 's'); px(5, 4, 'x'); px(6, 12, 's'); px(10, 12, 's'); break;
    case 'f_round': disc(8, 8, 6.5, 'W'); disc(8, 8, 5.5, 'w'); for (let y = 3; y <= 13; y += 3) line(3, y, 13, y, 'W'); disc(8, 8, 1.7, 'i'); px(7, 7, 's'); break;
    case 'f_kite': tri(2, 2, 14, 2, 8, 15, 'W'); tri(3, 3, 13, 3, 8, 13, 'w'); rect(3, 2, 13, 4, 'W'); line(8, 3, 8, 12, 'b'); line(4, 6, 12, 6, 'b'); px(8, 6, 'y'); break;
    case 'f_tower': rect(3, 1, 12, 14, 'W'); rect(4, 2, 11, 13, 'w'); line(4, 5, 11, 5, 'W'); line(4, 10, 11, 10, 'W'); for (const y of [3, 8, 12]) { px(5, y, 'i'); px(10, y, 'i'); } line(7, 6, 8, 9, 'b'); break;
    // ── 투구 모양별 ──
    case 'h_brim': tri(8, 2, 0, 11, 15, 11, 'l'); for (let y = 4; y <= 10; y += 2) line(8 - (y - 2), y, 8 + (y - 2), y, 'L'); rect(5, 11, 10, 12, 'L'); line(7, 12, 6, 15, 'L'); px(8, 2, 'L'); break;
    case 'h_cap': disc(8, 8, 4.8, 'l'); rect(1, 9, 14, 10, 'L'); rect(3, 8, 12, 8, 'L'); line(10, 5, 14, 1, 'h'); line(11, 5, 14, 2, 'h'); break;
    case 'h_furcap': disc(8, 7, 5.5, 'l'); for (let x = 3; x <= 13; x += 2) px(x, 2 + Math.abs(x - 8) * .6, 'l'); rect(3, 9, 5, 14, 'l'); rect(11, 9, 13, 14, 'l'); rect(3, 9, 13, 10, 'L'); px(6, 5, 'L'); px(10, 4, 'L'); break;
    case 'h_hood': disc(8, 8, 6, 'l'); disc(8, 7, 5, 'L'); disc(8, 10, 3, 'h'); rect(5, 12, 11, 13, 'l'); px(8, 1, 'l'); px(7, 10, 'k'); px(9, 10, 'k'); break;
    case 'h_furhood': disc(8, 8, 6.2, 'l'); disc(8, 10, 3.6, 'L'); disc(8, 10, 2.6, 'h'); rect(4, 12, 12, 14, 'l'); for (let k = 0; k < 8; k++) px(2 + k * 1.8, 13 + (k % 2), 'L'); px(7, 10, 'k'); px(9, 10, 'k'); break;
    case 'h_coif': disc(8, 8, 6, 'l'); for (let y = 3; y <= 14; y += 2) for (let x = 2; x <= 14; x += 2) if (g[y][x] === 'l') px(x + (y % 4 ? 1 : 0), y, 'L'); rect(3, 12, 13, 14, 'l'); disc(8, 9, 2.8, 'h'); px(7, 9, 'k'); px(9, 9, 'k'); break;
    case 'h_circlet': disc(8, 9, 5.6, 'L'); disc(8, 10, 2.6, 'h'); rect(3, 6, 13, 7, 'l'); for (const x of [4, 6, 8, 10, 12]) line(x, 5, x, x === 8 ? 1 : 3, 'l'); px(8, 6, 'c'); px(7, 10, 'k'); px(9, 10, 'k'); break;
    case 'h_crown': rect(3, 8, 13, 12, 'l'); for (const x of [3, 6, 8, 10, 13]) tri(x - 1, 8, x + 1, 8, x, x === 8 ? 2 : 4, 'l'); line(3, 11, 13, 11, 'L'); px(5, 10, 'r'); px(8, 10, 'c'); px(11, 10, 'r'); px(8, 2, 'x'); break;
    case 'h_helm': disc(8, 8, 6, 'l'); rect(2, 9, 14, 10, 'L'); rect(7, 9, 9, 14, 'l'); px(5, 12, 'k'); px(11, 12, 'k'); line(5, 3, 8, 2, 'x'); break;
    case 'h_half': disc(8, 9, 6, 'l'); rect(1, 9, 15, 15, '.'); rect(2, 9, 14, 10, 'L'); disc(8, 12, 2.5, 'h'); px(6, 4, 'x'); break;
    case 'h_knight': disc(8, 7, 5.6, 'l'); rect(3, 7, 13, 13, 'l'); rect(4, 8, 12, 8, 'k'); for (let x = 5; x <= 11; x += 2) px(x, 11, 'k'); line(8, 1, 13, 1, 'L'); line(8, 1, 14, 3, 'L'); line(7, 2, 7, 12, 'L'); break;
    case 'h_mask': disc(8, 7, 6, 'l'); rect(4, 6, 12, 13, 'L'); px(6, 8, 'r'); px(10, 8, 'r'); px(5, 8, 'y'); px(11, 8, 'y'); line(6, 11, 10, 11, 'k'); line(8, 9, 8, 10, 'l'); break;
    case 'h_beetle': disc(8, 9, 5.6, 'l'); line(8, 1, 8, 6, 'L'); line(7, 2, 7, 6, 'L'); px(9, 1, 'L'); rect(4, 11, 12, 12, 'L'); line(5, 13, 6, 15, 'L'); line(11, 13, 10, 15, 'L'); px(6, 9, 'k'); px(10, 9, 'k'); break;
    case 'h_horn': disc(8, 9, 5.6, 'l'); rect(3, 10, 13, 11, 'L'); for (const sd of [-1, 1]) { line(8 + sd * 4, 6, 8 + sd * 6, 3, 'h'); line(8 + sd * 6, 3, 8 + sd * 6, 0, 'h'); } px(6, 9, 'k'); px(10, 9, 'k'); break;
    // ── 상의·장갑·장화 모양별 ──
    case 'c_vest': rect(4, 3, 11, 13, 'l'); rect(6, 2, 9, 5, '.'); line(7, 5, 7, 13, 'L'); line(8, 5, 8, 13, 'L'); px(6, 7, 'b'); px(9, 7, 'b'); px(6, 10, 'b'); px(9, 10, 'b'); line(4, 3, 4, 13, 'L'); line(11, 3, 11, 13, 'L'); break;
    case 'c_straw': tri(8, 1, 1, 15, 15, 15, 'l'); for (let x = 2; x <= 14; x += 2) line(8, 3, x, 15, 'L'); rect(6, 1, 10, 3, 'L'); break;
    case 'c_robe': tri(8, 2, 3, 15, 13, 15, 'l'); rect(5, 2, 10, 8, 'l'); tri(5, 3, 0, 10, 4, 11, 'l'); tri(10, 3, 15, 10, 11, 11, 'l'); rect(6, 1, 9, 2, '.'); line(8, 3, 8, 15, 'L'); line(4, 9, 12, 9, 'L'); px(8, 6, 'y'); break;
    case 'c_coat': rect(4, 3, 11, 15, 'l'); rect(1, 3, 4, 10, 'l'); rect(11, 3, 14, 10, 'l'); rect(6, 2, 9, 4, '.'); line(8, 4, 8, 15, 'L'); rect(4, 3, 11, 4, 'L'); px(7, 7, 'b'); px(7, 10, 'b'); rect(1, 10, 3, 10, 'L'); rect(12, 10, 14, 10, 'L'); break;
    case 'c_plate': rect(4, 4, 11, 13, 'l'); disc(3, 5, 2.4, 'L'); disc(12, 5, 2.4, 'L'); rect(6, 2, 9, 4, '.'); line(8, 5, 8, 12, 'x'); line(5, 9, 10, 9, 'L'); line(5, 12, 10, 12, 'L'); break;
    case 'c_mail': rect(4, 3, 11, 13, 'l'); rect(2, 3, 4, 9, 'l'); rect(11, 3, 13, 9, 'l'); rect(6, 2, 9, 4, '.'); for (let y = 5; y <= 13; y++) for (let x = 2; x <= 13; x++) if (g[y][x] === 'l' && (x + y) % 2) px(x, y, 'L'); break;
    case 'g_wrap': rect(5, 5, 10, 13, 'h'); for (let y = 8; y <= 13; y += 2) line(5, y, 10, y + 1, 'l'); line(5, 9, 10, 10, 'L'); rect(5, 2, 6, 5, 'h'); rect(7, 1, 8, 5, 'h'); rect(9, 2, 10, 5, 'h'); break;
    case 'g_mitten': disc(8, 7, 4.6, 'l'); disc(12, 8, 1.8, 'l'); rect(4, 10, 11, 14, 'L'); for (let x = 4; x <= 11; x += 2) px(x, 10, 'l'); break;
    case 'g_gauntlet': rect(4, 7, 10, 13, 'l'); for (let i = 0; i < 4; i++) rect(4 + i * 2, 2 + (i % 3 ? 0 : 1), 5 + i * 2, 7, i % 2 ? 'L' : 'l'); rect(3, 11, 11, 14, 'L'); line(4, 9, 10, 9, 'L'); px(7, 12, 'x'); break;
    case 'g_glove': rect(4, 7, 10, 13, 'l'); rect(4, 3, 5, 7, 'l'); rect(6, 2, 7, 7, 'l'); rect(8, 3, 9, 7, 'l'); rect(10, 5, 11, 8, 'l'); rect(4, 12, 10, 13, 'L'); break;
    case 'b_sandal': rect(3, 12, 13, 13, 'l'); line(3, 14, 13, 14, 'L'); rect(5, 5, 8, 11, 'h'); rect(8, 9, 12, 11, 'h'); line(5, 9, 12, 11, 'l'); line(5, 7, 8, 7, 'l'); break;
    case 'b_greave': rect(5, 1, 9, 11, 'l'); rect(5, 10, 13, 13, 'l'); rect(4, 5, 10, 6, 'L'); line(7, 1, 7, 9, 'x'); rect(5, 13, 13, 13, 'L'); px(12, 11, 'L'); break;
    case 'b_boot': rect(5, 2, 9, 11, 'l'); rect(5, 10, 13, 13, 'l'); rect(5, 13, 13, 13, 'L'); rect(5, 2, 9, 3, 'L'); px(7, 7, 'L'); break;
    // ── 망토 모양별 (12/4): 등 뒤에서 본 망토. l 겉감(바탕 색) · L 테·무늬(둘째 색) ──
    case 'arm_ck_001': case 'k_cape': case 'k_mantle': case 'k_leaf': case 'k_oiled': case 'k_tattered': case 'k_hood': case 'k_ragged':
    case 'k_fur': case 'k_royal': case 'k_ember': case 'k_feather': case 'k_star': case 'k_moss': case 'k_sail': case 'k_web': {
      const K = baseId === 'arm_ck_001' ? 'k_cape' : baseId;
      const fill = (top, bot, c, w0 = 2.4, w1 = 6.6) => { for (let y = top; y <= bot; y++) { const hw = w0 + (w1 - w0) * (y - top) / Math.max(1, bot - top); for (let x = Math.round(7.5 - hw); x <= Math.round(7.5 + hw); x++) px(x, y, c); } };
      const row = (y, c, every = 1, off = 0) => { for (let x = 0; x < 16; x++) if (g[y][x] !== '.' && (x + off) % every === 0) g[y][x] = c; };
      const sides = c => { for (let y = 0; y < 16; y++) { const r = g[y], a = r.findIndex(q => q !== '.'), b = 15 - [...r].reverse().findIndex(q => q !== '.'); if (a >= 0) { r[a] = c; r[b] = c; } } };
      const cut = hs => { for (let x = 0; x < 16; x++) for (let k = 0; k < (hs[x] || 0); k++) if (g[14 - k]) g[14 - k][x] = '.'; };
      const crestAt = (cx, cy) => {
        if (crest === 'crown') { rect(cx - 2, cy, cx + 2, cy + 1, 'y'); for (const dx of [-2, 0, 2]) px(cx + dx, cy - 1, 'y'); px(cx, cy - 2, 'y'); px(cx, cy, 'r'); }
        else if (crest === 'horn') { arc(cx - 1.5, cy, 1.6, 1.6, 1.2, 4.6, 'h', 8); arc(cx + 1.5, cy, 1.6, 1.6, -1.5, 1.9, 'h', 8); px(cx, cy, 'c'); }
        else if (crest === 'bolt') { line(cx + 1, cy - 2, cx - 1, cy, 'y'); line(cx - 1, cy, cx + 1, cy + 1, 'y'); line(cx + 1, cy + 1, cx - 1, cy + 3, 'y'); }
        else if (crest === 'eclipse') { disc(cx, cy, 2.1, 'y'); disc(cx, cy, 1.3, 'i'); }
        else { rect(cx - 1, cy - 1, cx + 2, cy + 1, 'b'); tri(cx - 1, cy + 2, cx + 2, cy + 2, cx + .5, cy + 4, 'b'); px(cx, cy, 'y'); px(cx + 1, cy, 'y'); }
      };
      if (K === 'k_mantle') { fill(2, 9, 'l', 3, 6.6); line(7, 4, 7, 8, 'L'); row(9, 'L'); for (let x = 2; x <= 13; x += 2) px(x, 10, 'L'); rect(5, 1, 10, 2, 'L'); px(7, 2, 'y'); px(8, 2, 'y'); break; }
      if (K === 'k_hood' || K === 'k_oiled') {
        fill(4, 14, 'l'); disc(7.5, 3.4, 3.2, 'L'); disc(7.5, 3.6, 2.3, 'l'); px(7, 0, 'l'); px(8, 0, 'l');
        if (K === 'k_hood') { row(9, 'L'); row(11, 'L'); } else { line(5, 7, 4, 13, 'c'); line(10, 8, 11, 12, 'c'); row(14, 'L'); }
        break;
      }
      if (K === 'k_fur') { fill(3, 14, 'l'); rect(3, 1, 12, 3, 'h'); for (let x = 3; x <= 12; x++) px(x, x % 2 ? 0 : 4, 'h'); row(14, 'h'); for (let x = 1; x <= 14; x += 2) px(x, 15, 'h'); line(6, 6, 5, 12, 'L'); if (crest) crestAt(7.5, 7); break; }
      fill(1, 14, 'l'); line(5, 1, 10, 1, 'L');
      if (K === 'k_cape') { line(6, 4, 5, 13, 'L'); line(9, 4, 10, 13, 'L'); row(14, 'L'); px(5, 2, 'y'); px(10, 2, 'y'); }
      if (K === 'k_leaf') { for (const [y, o] of [[4, 0], [7, 1], [10, 0], [13, 1]]) for (let x = 2 + o * 2; x <= 13; x += 4) { px(x, y, 'L'); px(x - 1, y - 1, 'L'); px(x + 1, y - 1, 'L'); px(x, y - 2, 'g'); } cut([0, 1, 0, 2, 0, 1, 0, 0, 2, 0, 1, 0, 2, 0, 1, 0]); }
      if (K === 'k_tattered') { line(6, 3, 5, 10, 'L'); line(10, 3, 11, 11, 'L'); cut([0, 2, 0, 3, 1, 0, 2, 4, 1, 0, 3, 1, 2, 0, 3, 0]); px(7, 8, '.'); px(10, 6, '.'); px(4, 11, '.'); }
      if (K === 'k_ragged') { disc(7.5, 6, 1.9, 'h'); px(7, 6, 'i'); px(8, 6, 'i'); px(7, 8, 'h'); px(8, 8, 'h'); cut([0, 1, 3, 0, 2, 0, 1, 3, 0, 2, 0, 3, 1, 0, 2, 0]); row(11, 'L', 2); }
      if (K === 'k_royal') { sides('b'); row(14, 'b'); row(13, 'y', 2); crestAt(7.5, 5); px(5, 2, 'y'); px(10, 2, 'y'); }
      if (K === 'k_ember') { row(12, 'R', 2, 1); row(13, 'r'); row(14, 'y', 2); row(14, 'r', 2, 1); cut([0, 0, 2, 0, 1, 0, 0, 3, 0, 0, 1, 0, 2, 0, 0, 0]); px(5, 9, '.'); px(4, 10, 'r'); px(11, 8, 'y'); px(9, 11, 'y'); px(6, 6, 'r'); }
      if (K === 'k_feather') { for (const [y, o] of [[4, 0], [7, 1], [10, 0], [13, 1]]) for (let x = 1 + o; x <= 14; x += 3) { px(x, y - 1, 'L'); px(x + 1, y, 'L'); px(x + 2, y - 1, 'L'); px(x + 1, y - 1, 'x'); } for (let x = 2; x <= 13; x += 3) px(x, 15, 'l'); if (crest) crestAt(7.5, 6); }
      if (K === 'k_star') { sides('L'); row(14, 'L'); for (const [x, y, c] of [[5, 4, 'x'], [10, 3, 'c'], [8, 9, 'x'], [4, 11, 'c'], [11, 12, 'x'], [7, 6, 'C'], [12, 8, 'c']]) px(x, y, c); if (crest) { crestAt(7.5, 6); cut([0, 2, 0, 1, 3, 0, 2, 0, 1, 3, 0, 2, 0, 1, 2, 0]); } }
      if (K === 'k_moss') { for (const [x, y] of [[4, 3], [9, 4], [6, 7], [11, 9], [3, 10], [8, 12]]) { px(x, y, 'g'); px(x + 1, y, 'G'); px(x, y + 1, 'G'); } px(5, 12, 'r'); px(6, 12, 'r'); px(5, 11, 'x'); px(10, 13, 'c'); px(11, 6, 'c'); line(4, 14, 4, 15, 'L'); line(9, 14, 10, 15, 'L'); line(12, 14, 12, 15, 'L'); cut([0, 1, 0, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0]); }
      if (K === 'k_sail') { row(5, 'i'); row(10, 'i'); disc(7.5, 6.5, 1.9, 'h'); px(7, 6, 'i'); px(8, 6, 'i'); px(7, 8, 'h'); px(8, 8, 'h'); line(5, 9, 10, 12, 'h'); line(10, 9, 5, 12, 'h'); cut([0, 2, 0, 1, 3, 0, 0, 2, 0, 1, 0, 3, 0, 2, 0, 0]); px(11, 4, '.'); px(4, 8, '.'); }
      if (K === 'k_web') { for (const xe of [1, 4, 7.5, 11, 14]) line(7.5, 1, xe, 14, 'S'); for (const r of [4, 8, 12]) arc(7.5, 1, r * .55 + 1, r, .55, 2.6, 'S', 18); rect(7, 8, 8, 8, 'L'); rect(7, 10, 8, 10, 'L'); px(7, 9, 'L'); px(8, 9, 'L'); px(5, 6, 'x'); px(10, 11, 'x'); }
      break;
    }
    case 'wpn_dg_001': blade(6, 9, 11, 4, false); line(5, 9, 7, 11, 'b'); line(3, 12, 5, 10, 'g'); px(2, 13, 'G'); break;
    case 'wpn_1h_001': blade(6, 9, 13, 2, false); line(4, 9, 7, 12, 'b'); line(3, 12, 5, 10, 't'); px(4, 12, 'T'); disc(2, 13, 1, 'b'); break;
    case 'wpn_2h_001': blade(5, 9, 14, 0, true); line(3, 8, 7, 12, 'b'); line(1, 13, 4, 10, 'W'); px(0, 14, 'b'); px(1, 14, 'b'); break;
    case 'wpn_st_001': case 'wpn_st_002': case 'wpn_st_003': case 'wpn_st_004': line(2, 14, 11, 5, 'w'); line(3, 14, 11, 6, 'W'); line(10, 3, 13, 4, 'W'); line(13, 4, 12, 7, 'W'); disc(11.5, 4.5, 1.6, baseId === 'wpn_st_002' || baseId === 'wpn_st_004' ? 'c' : 'r'); px(11, 4, baseId === 'wpn_st_002' || baseId === 'wpn_st_004' ? 'x' : 'y'); break;
    case 'wpn_mc_001': line(2, 13, 8, 7, 'w'); line(3, 13, 8, 8, 'W'); disc(10.5, 5, 3.2, 'W'); disc(10, 4.5, 2.2, 'w'); px(9, 3, 'h'); px(12, 6, 'L'); px(8, 6, 'L'); break;
    case 'wpn_sp_001': line(1, 14, 10, 5, 'w'); line(2, 14, 10, 6, 'W'); line(10, 4, 14, 1, 's'); line(11, 5, 14, 2, 'S'); px(10, 5, 'd'); px(11, 3, 's'); px(12, 4, 'S'); break;
    case 'wpn_bw_001': for (let k = 0; k <= 26; k++) { const a = -1.25 + k * 2.5 / 26; px(4 + Math.cos(a) * 7, 7.5 + Math.sin(a) * 7, k % 6 === 0 ? 'W' : 'w'); } line(5, 1, 5, 14, 'h'); line(5, 7, 13, 7, 'h'); px(14, 7, 'S'); px(13, 6, 'S'); px(13, 8, 'S'); break;
    case 'shd_001': disc(8, 8, 6.5, 'i'); disc(8, 8, 5.4, 'w'); for (let y = 3; y <= 13; y++) px(8, y, 'W'); line(4, 5, 4, 11, 'W'); line(12, 5, 12, 11, 'W'); disc(8, 8, 1.6, 'i'); px(7, 7, 'S'); break;
    case 'arm_hd_001': disc(8, 8, 6, 'G'); disc(8, 7, 5, 'g'); disc(8, 10, 3, 'h'); rect(5, 12, 11, 13, 'G'); px(7, 10, 'k'); px(9, 10, 'k'); break;
    case 'arm_ch_001': rect(4, 3, 11, 13, 'l'); rect(2, 3, 4, 6, 'l'); rect(11, 3, 13, 6, 'l'); rect(6, 2, 9, 4, '.'); for (let y = 5; y <= 13; y += 2) line(4, y, 11, y, 'L'); line(7, 4, 7, 13, 'L'); px(8, 6, 'b'); px(8, 9, 'b'); break;
    case 'arm_gl_001': rect(4, 7, 10, 13, 'l'); rect(4, 3, 5, 7, 'l'); rect(6, 2, 7, 7, 'l'); rect(8, 3, 9, 7, 'l'); rect(10, 5, 11, 8, 'l'); rect(4, 12, 10, 13, 'L'); line(4, 10, 10, 10, 'L'); break;
    case 'arm_bt_001': rect(5, 2, 9, 11, 'l'); rect(5, 10, 13, 13, 'l'); rect(5, 13, 13, 13, 'L'); line(5, 4, 9, 4, 'L'); px(12, 11, 'L'); px(7, 7, 'b'); break;
    case 'acc_rg_001': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 9 + Math.sin(a) * 3.5, k % 3 ? 'g' : 'G'); } px(6, 5, 'g'); px(10, 5, 'G'); break;
    case 'acc_rg_002': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 10 + Math.sin(a) * 3.2, k % 4 ? 'b' : 'B'); } disc(8, 5, 2.4, 'C'); disc(8, 4.6, 1.6, 'c'); px(7, 4, 'x'); px(13, 2, 'y'); px(3, 3, 'y'); break;
    case 'acc_nk_001': for (let k = 0; k <= 16; k++) { const a = .3 + k / 16 * 2.54; px(8 + Math.cos(a) * 6, 2 + Math.sin(a) * 7, k % 2 ? 'h' : 'd'); } rect(6, 9, 10, 14, 'W'); rect(7, 10, 9, 13, 'w'); px(8, 11, 'r'); px(8, 12, 'r'); break;
    case 'acc_rl_001': rect(6, 2, 10, 3, 'W'); rect(7, 4, 9, 5, 'c'); disc(8, 10, 4.3, 'C'); disc(8, 10.5, 3.4, 'c'); disc(8, 11.5, 2.3, 'y'); px(6, 8, 'x'); px(9, 12, 'x'); break;
    case 'wpn_ax_001': line(2, 14, 10, 6, 'l'); line(3, 14, 10, 7, 'L'); for (let y = 2; y <= 8; y++) for (let x = 10; x <= 10 + Math.round(3 - Math.abs(y - 5) * .7); x++) px(x, y, y === 2 || y === 8 ? 'd' : 'S'); px(13, 5, 's'); break;
    case 'wpn_mc_003': line(2, 14, 8, 8, 'L'); line(3, 14, 8, 9, 'l'); disc(10.5, 5, 4, 'R'); disc(10, 4.5, 3, 'r'); line(8, 3, 13, 7, 'R'); px(9, 3, 'y'); break;
    case 'wpn_bw_002': for (let k = 0; k <= 26; k++) { const a = -1.25 + k * 2.5 / 26; px(4 + Math.cos(a) * 7 - Math.abs(Math.sin(a * 2)) * 1.2, 7.5 + Math.sin(a) * 7, k % 4 === 0 ? 'h' : 'L'); } line(5, 1, 5, 14, 'h'); line(5, 7, 13, 7, 'h'); px(14, 7, 'r'); px(13, 6, 'r'); px(13, 8, 'r'); break;
    case 'shd_002': disc(8, 8, 6.5, 'R'); disc(8, 7.5, 5.2, 'r'); line(8, 2, 8, 14, 'R'); for (let k = 0; k < 4; k++) px(5 + k * 2, 5 + (k % 2), 'y'); break;
    case 'arm_hd_003': disc(8, 8, 6, 'R'); disc(8, 7, 5, 'r'); line(8, 1, 8, 6, 'R'); rect(5, 11, 11, 12, 'k'); px(6, 9, 'y'); px(10, 9, 'y'); break;
    case 'arm_ch_003': rect(4, 3, 11, 14, 'r'); rect(2, 3, 4, 8, 'r'); rect(11, 3, 13, 8, 'r'); rect(6, 2, 9, 4, '.'); line(5, 9, 10, 9, 'h'); line(5, 10, 10, 10, 'R'); px(7, 6, 'b'); px(8, 12, 'b'); break;
    case 'acc_rg_004': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 10 + Math.sin(a) * 3.2, k % 4 ? 'i' : 'd'); } disc(8, 5, 2.4, 'r'); disc(8, 4.6, 1.6, 'y'); px(8, 4, 'x'); px(8, 1, 'r'); break;
    case 'acc_nk_002': for (let k = 0; k <= 16; k++) { const a = .3 + k / 16 * 2.54; px(8 + Math.cos(a) * 6, 2 + Math.sin(a) * 7, k % 2 ? 'h' : 'S'); } disc(8, 11, 2.6, 's'); disc(8, 11, 1.6, 'S'); px(7, 10, 'x'); break;
    case 'uq_horn': line(1, 14, 9, 6, 'g'); line(2, 14, 9, 7, 'G'); for (let k = 0; k <= 6; k++) px(9 + k * .8, 6 - k * .9 + Math.sin(k * .9) * .8, k % 2 ? 'h' : 'x'); line(10, 7, 14, 1, 'h'); px(7, 8, 'r'); px(5, 10, 'g'); px(3, 11, 'G'); break;
    case 'uq_ash': line(2, 14, 10, 6, 'l'); line(3, 14, 10, 7, 'L'); rect(9, 2, 10, 8, 'i'); for (let y = 1; y <= 9; y++) for (let x = 11; x <= 11 + Math.round(3 - Math.abs(y - 5) * .6); x++) px(x, y, y % 3 ? 'd' : 'S'); px(13, 3, 'r'); px(14, 6, 'y'); px(12, 8, 'r'); px(5, 13, 'r'); px(7, 14, 'y'); break;
    case 'uq_twin': line(4, 11, 9, 6, 'C'); line(5, 11, 9, 7, 'T'); blade(7, 9, 12, 4, false); line(6, 9, 8, 11, 'i'); line(4, 12, 6, 10, 'k'); px(3, 13, 'C'); break;
    case 'uq_wind': rect(5, 2, 9, 11, 'c'); rect(5, 10, 13, 13, 'c'); rect(5, 13, 13, 13, 'C'); line(5, 4, 9, 4, 'x'); line(1, 6, 4, 6, 'x'); line(0, 9, 3, 9, 'c'); line(2, 12, 4, 12, 'x'); break;
    case 'uq_thorn': rect(4, 3, 11, 14, 'i'); rect(2, 3, 4, 8, 'i'); rect(11, 3, 13, 8, 'i'); rect(6, 2, 9, 4, '.'); for (let y = 5; y <= 13; y += 3) for (let x = 5; x <= 10; x += 2) px(x + (y % 2), y, 'S'); px(1, 4, 'h'); px(14, 4, 'h'); px(3, 10, 'h'); px(12, 10, 'h'); px(7, 7, 'r'); break;
    case 'uq_sixth': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 10 + Math.sin(a) * 3.2, k % 4 ? 'b' : 'B'); } for (let k = 0; k < 6; k++) { const a = -2.6 + k * .55; px(8 + Math.cos(a) * 3.5, 5 + Math.sin(a) * 2.5, k === 5 ? 'r' : 'y'); } px(8, 5, 'x'); break;
    case 'wpn_1h_002': blade(6, 9, 13, 2, false); line(7, 8, 13, 2, 'c'); line(4, 9, 7, 12, 'i'); line(3, 12, 5, 10, 'T'); disc(2, 13, 1, 'c'); break;
    case 'wpn_sp_002': line(1, 14, 10, 5, 'l'); line(2, 14, 10, 6, 'L'); line(10, 4, 14, 1, 's'); line(11, 5, 14, 2, 'S'); px(9, 3, 's'); px(8, 4, 'S'); px(12, 6, 's'); px(13, 5, 'S'); line(4, 11, 6, 13, 'h'); break;
    case 'wpn_mc_002': line(2, 13, 8, 7, 'l'); line(3, 13, 8, 8, 'L'); line(8, 7, 12, 3, 'i'); for (let k = 0; k <= 8; k++) { const a = .2 + k / 8 * 2.7; px(10 + Math.cos(a) * 3.5, 5 + Math.sin(a) * 3.5 - 2, 'S'); } rect(9, 2, 13, 3, 'S'); px(12, 2, 'x'); break;
    case 'arm_hd_002': for (let y = 4; y <= 11; y++) line(8 - (y - 3), y, 8 + (y - 3), y, y % 2 ? 'b' : 'Y'); rect(5, 11, 11, 12, 'B'); line(8, 3, 8, 4, 'B'); break;
    case 'arm_ch_002': rect(4, 3, 11, 14, 'T'); rect(2, 3, 4, 8, 'T'); rect(11, 3, 13, 8, 'T'); rect(6, 2, 9, 4, '.'); line(7, 4, 7, 14, 't'); line(8, 4, 8, 14, 'k'); px(9, 6, 'h'); px(9, 9, 'h'); px(9, 12, 'h'); break;
    case 'arm_bt_002': rect(5, 1, 9, 11, 'i'); rect(5, 10, 13, 13, 'i'); rect(5, 13, 13, 13, 'k'); rect(5, 1, 9, 2, 'd'); px(12, 11, 'd'); break;
    case 'acc_rg_003': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 10 + Math.sin(a) * 3.2, k % 4 ? 'S' : 'd'); } disc(8, 5, 2.5, 'Y'); disc(8, 5, 1.7, 'y'); line(8, 3, 8, 7, 'k'); break;
    case 'acc_rl_003': for (let k = 0; k <= 4; k++) line(3 + k, 12 - k * 2, 12, 3 + k, k % 2 ? 'c' : 'C'); line(3, 12, 12, 3, 'x'); px(12, 12, 'y'); px(13, 11, 'y'); break;
    case 'uq_ordun': disc(8, 9, 5.5, 'i'); disc(8, 9, 4.5, 'd'); disc(8, 9, 2.6, 't'); disc(8, 8.5, 1.6, 'c'); px(7, 8, 'x'); line(3, 4, 6, 6, 'L'); line(13, 4, 10, 6, 'L'); line(8, 1, 8, 4, 'L'); px(4, 13, 'g'); px(12, 13, 'g'); break;
    case 'uq_keeper': line(8, 1, 8, 3, 'i'); rect(5, 3, 11, 4, 'R'); rect(6, 5, 10, 11, 'i'); rect(7, 6, 9, 10, 'y'); px(8, 7, 'x'); rect(5, 12, 11, 13, 'R'); px(3, 7, 'y'); px(13, 9, 'y'); px(2, 10, 'Y'); px(14, 5, 'Y'); break;
    case 'acc_rl_002': line(4, 13, 11, 3, 'h'); line(5, 13, 12, 4, 'h'); line(6, 13, 12, 5, 'd'); line(3, 12, 5, 14, 'g'); line(4, 11, 7, 13, 'G'); px(11, 2, 'x'); break;
    case 'wpn_2h_002': blade(5, 9, 14, 0, true); line(6, 8, 13, 1, 'c'); line(3, 8, 7, 12, 'C'); line(1, 13, 4, 10, 'd'); px(0, 14, 'C'); px(12, 3, 'x'); break;
    case 'wpn_sp_003': line(1, 14, 10, 5, 'd'); line(2, 14, 10, 6, 'C'); line(10, 4, 14, 1, 'c'); line(11, 5, 14, 2, 'x'); px(10, 5, 'C'); px(9, 3, 'c'); px(12, 6, 'c'); break;
    case 'wpn_bw_003': for (let k = 0; k <= 26; k++) { const a = -1.25 + k * 2.5 / 26; px(4 + Math.cos(a) * 7, 7.5 + Math.sin(a) * 7, k % 5 === 0 ? 'x' : 'C'); } line(5, 1, 5, 14, 's'); line(5, 7, 13, 7, 'd'); px(13, 7, 'c'); break;
    case 'shd_003': disc(8, 8, 6.5, 'C'); disc(8, 8, 5.4, 'c'); line(8, 2, 8, 14, 'd'); line(2, 8, 14, 8, 'd'); px(5, 5, 'x'); px(10, 4, 'x'); break;
    case 'arm_hd_004': disc(8, 8, 6, 'S'); disc(8, 7, 5, 's'); disc(8, 10, 3, 'h'); rect(4, 12, 12, 13, 'x'); px(7, 10, 'k'); px(9, 10, 'k'); break;
    case 'arm_ch_004': rect(4, 3, 11, 14, 's'); rect(2, 3, 4, 8, 's'); rect(11, 3, 13, 8, 's'); rect(6, 2, 9, 4, '.'); rect(4, 12, 11, 14, 'x'); line(7, 4, 7, 12, 'S'); px(5, 6, 'x'); px(10, 9, 'x'); break;
    case 'arm_bt_003': rect(5, 2, 9, 11, 'd'); rect(5, 10, 13, 13, 'd'); rect(5, 13, 13, 13, 'S'); rect(5, 2, 9, 3, 'x'); px(6, 14, 's'); px(9, 14, 's'); px(12, 14, 's'); break;
    case 'acc_rg_005': for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283; px(8 + Math.cos(a) * 4.5, 10 + Math.sin(a) * 3.2, k % 4 ? 'S' : 's'); } line(8, 2, 8, 7, 'c'); line(6, 3, 10, 6, 'c'); line(10, 3, 6, 6, 'c'); px(8, 4, 'x'); break;
    case 'uq_frost': for (let k = 0; k < 5; k++) { const x = 3 + k * 2.5, h = k % 2 ? 5 : 2; line(x, 10, x, h, k % 2 ? 'C' : 'c'); px(x, h, 'x'); } rect(2, 10, 14, 12, 'C'); line(2, 11, 14, 11, 'c'); px(8, 11, 'x'); break;
    case 'gold': disc(6, 10, 3.5, 'Y'); disc(6, 9.5, 2.8, 'y'); disc(10, 8, 3.5, 'Y'); disc(10, 7.5, 2.8, 'y'); px(9, 6, 'x'); px(5, 8, 'x'); break;
    case 'dust': disc(8, 11, 4, 'C'); disc(8, 10, 3, 'c'); px(4, 4, 'x'); px(11, 3, 'c'); px(12, 6, 'x'); px(6, 6, 'c'); px(8, 9, 'x'); break;
    case 'potion': rect(7, 2, 9, 4, 'h'); disc(8, 10, 4.5, 'R'); disc(8, 10, 3.6, 'r'); rect(5, 7, 11, 7, 'R'); px(6, 8, 'x'); px(6, 9, 'x'); break;
    case 'mpotion': rect(7, 2, 9, 4, 'h'); disc(8, 10, 4.5, 'C'); disc(8, 10, 3.6, 'c'); rect(5, 7, 11, 7, 'C'); px(6, 8, 'x'); px(6, 9, 'x'); break;
    // 상인 가방의 두루마리(12/4): 식별 스크롤은 하늘빛 봉인, 강화 보호 주문서는 붉은 봉인·금빛 방패 무늬
    case 'idscroll': case 'wardscroll': {
      const ward = baseId === 'wardscroll', s1 = ward ? 'r' : 'c', s2 = ward ? 'R' : 'C';
      rect(4, 4, 11, 11, 'h'); line(4, 4, 11, 4, 'w'); line(4, 11, 11, 11, 'w');
      rect(2, 3, 3, 12, 'W'); rect(12, 3, 13, 12, 'W'); line(2, 3, 2, 12, 'w'); line(12, 3, 12, 12, 'w'); px(3, 2, 'W'); px(13, 13, 'W');
      if (ward) { rect(6, 5, 9, 7, 'y'); rect(7, 8, 8, 8, 'y'); px(6, 5, 'Y'); px(9, 5, 'Y'); } else { line(5, 6, 10, 6, 'd'); line(5, 8, 9, 8, 'd'); }
      disc(8, 10.5, 1.7, s2); px(8, 10, s1); px(7, 12, s2); px(9, 12, s2); px(7, 13, s1); px(9, 13, s1);
      px(14, 1, 'x'); px(13, 2, s1); px(15, 2, s1); break;
    }
  }
  // dark outline around everything, the same ink the game uses for its numbers
  const out = g.map(r => r.slice());
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (g[y][x] !== '.') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.')) out[y][x] = 'k';
  }
  return out;
}
const iconCache = new Map();
/* 아이콘 고도화: the 16px design is smoothed to 32px (Scale2x), then lit like the world is — light from the upper left,
   a rounded bevel from each pixel's depth inside the shape, a glint on metal, hue-shifted shadows, Bayer-dithered steps,
   and a coloured outline instead of a flat black one. */
const icHex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ICON_RGB = Object.fromEntries(Object.entries(ICON_COLORS).map(([k, v]) => [k, icHex(v)]));
const ICON_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16 - .5);
function iconMainColor(baseId) {   // the colour an item mostly is: used to dress the hero in accessories
  const g = iconGrid(baseId), n = {};
  for (const r of g) for (const c of r) if (c !== '.' && c !== 'k') n[c] = (n[c] || 0) + 1;
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best ? ICON_RGB[best[0]] : [200, 200, 200];
}
function iconAccent(baseId) {   // the brightest non-white colour: gems, glints
  { const b = typeof BASES !== 'undefined' && BASES[baseId]; if (b && b.accent) return b.accent; }   // 따로 그린 아이콘(AA_DRAW)은 아이템이 정함
  const g = iconGrid(baseId); let best = null, bl = -1;
  for (const r of g) for (const c of r) { if (c === '.' || c === 'k' || c === 'x') continue; const q = ICON_RGB[c], l = Math.max(...q) - Math.min(...q); if (l > bl) { bl = l; best = q; } }
  return best || [255, 230, 160];
}
// 아이템마다 제 색: items that share a picture take their own blade/shaft/armour colours and a region tint for metal
const REG_METAL = { 1: [150, 182, 166], 2: [222, 150, 116], 3: [176, 218, 248], 4: [226, 228, 240], 5: [104, 92, 112], 6: [196, 186, 255], 7: [255, 228, 168] };
function iconPal(baseId) {
  const b = typeof BASES !== 'undefined' ? BASES[baseId] : null; if (!b) return {};
  const lumC = q => q[0] * .3 + q[1] * .55 + q[2] * .15;
  const tint = (src, to, k = .75) => { const L = lumC(src) / Math.max(1, lumC(to)); return src.map((v, i) => Math.max(0, Math.min(255, Math.round(v * (1 - k) + to[i] * L * k)))); };
  const P = {}, metal = b.blade || REG_METAL[b.region || 0];
  if (metal) for (const c of 'sSd') P[c] = tint(ICON_RGB[c], metal);
  const wood = b.shaft || b.grip; if (wood) for (const c of 'wWlL') P[c] = tint(ICON_RGB[c], wood);
  if (b.head) for (const c of 'iSd') P[c] = tint(ICON_RGB[c], b.head);
  if (b.color && !b.kind && iconShapeKey(baseId)) {   // own-shape pictures: l is the piece, L its trim (w/W for shields)
    for (const c of 'lw') P[c] = tint(ICON_RGB[c], b.color, .85);
    for (const c of 'LW') P[c] = tint(ICON_RGB[c], b.color2 || b.color.map(v => v * .7), .8);
  } else if (b.color && !b.kind) {   // armour, shields: the two most used colours become the piece's own
    const g = iconGrid(baseId), n = {}; for (const r of g) for (const c of r) if (c !== '.' && c !== 'k') n[c] = (n[c] || 0) + 1;
    const top = Object.entries(n).sort((x, y) => y[1] - x[1]).map(e => e[0]);
    if (top[0]) P[top[0]] = tint(ICON_RGB[top[0]], b.color, .85);
    if (top[1] && b.color2) P[top[1]] = tint(ICON_RGB[top[1]], b.color2, .7);
  }
  return P;
}
/* ---------- 무기 그림 32x32 (12/1): 종류·모양이 실루엣을, 지역(티어)이 장식과 색을 정한다 ----------
   좌표: s = 손잡이 끝(왼쪽 아래)에서 칼끝(오른쪽 위)으로, r = 가로질러(음수가 빛 받는 왼쪽 위). 한 칸 = 0.7픽셀이고
   s와 r의 홀짝이 같은 점에만 픽셀이 있다(대각선 계단). 글자는 재질: E 날 빛·s/S 날·d 날 그늘·f 홈, b/B 날밑·쇠 장식,
   w/W 손잡이, l/L 나무, a/A 지역 장식, g/G 보석, o/O/x 스스로 빛남(그늘 없음), q 시위·끈, h/H 뼈·뿔, k 흑요석 */
const WA_TIER = { 0: 0, 1: 1, 2: 2, 4: 3, 3: 4, 5: 5, 6: 6, 7: 7 };   // 지역 → 나오는 차례(레벨 순)
const WA_THEME = {
  0: { acc: [112, 168, 74], acc2: [56, 96, 40], glow: [196, 240, 140], metal: [176, 180, 188], wood: [132, 92, 56], grip: [110, 80, 52], guard: [150, 120, 70] },   // 이끼 숲: 덩굴·잎
  1: { acc: [100, 186, 166], acc2: [46, 98, 92], glow: [170, 240, 226], metal: [168, 214, 204], wood: [110, 110, 80], grip: [96, 104, 80], guard: [120, 140, 136] },   // 안개 늪: 갈대 묶음·푸른 녹
  2: { acc: [214, 76, 50], acc2: [118, 36, 26], glow: [255, 176, 96], metal: [204, 150, 118], wood: [116, 72, 46], grip: [96, 62, 44], guard: [186, 112, 60] },   // 붉은 협곡: 톱니·붉은 천·뼈
  3: { acc: [196, 238, 255], acc2: [100, 160, 216], glow: [214, 246, 255], metal: [200, 232, 250], wood: [124, 134, 156], grip: [120, 130, 150], guard: [150, 190, 220] },   // 서리 고원: 얼음 가시
  4: { acc: [244, 202, 96], acc2: [150, 104, 40], glow: [255, 238, 164], metal: [214, 222, 240], wood: [84, 78, 90], grip: [70, 70, 82], guard: [214, 182, 96] },   // 무너진 성채: 금 테·보석
  5: { acc: [255, 126, 40], acc2: [140, 44, 20], glow: [255, 170, 70], metal: [92, 72, 112], wood: [58, 44, 40], grip: [50, 40, 36], guard: [200, 90, 50] },   // 잿빛 화산: 흑요석·용암 금
  6: { acc: [255, 232, 120], acc2: [80, 110, 200], glow: [204, 230, 255], metal: [170, 200, 250], wood: [68, 74, 100], grip: [60, 66, 90], guard: [226, 204, 120] },   // 폭풍 첨탑: 번개 무늬
  7: { acc: [218, 168, 255], acc2: [100, 64, 168], glow: [248, 216, 255], metal: [200, 170, 255], wood: [70, 52, 100], grip: [60, 46, 90], guard: [214, 184, 255] },   // 별빛 틈: 별·떠 있는 조각
};
const WA_FIXED = { brood: 1, gobking: 1, sandwhale: 2, corsair: 2, ogrechief: 3, queen: 1, keeper: 1, redback: 2, lord: 4, frost: 3, ashlord: 5, stormward: 6, rift: 7, nightmare: 7, ordun: 0 };
const WA_PLAN = { uq_horn: 0, uq_ash: 5, uq_twin: 7, uq_split: 5 };
const waRegion = (b, id) => (b.fixed ? (WA_PLAN[id] != null ? WA_PLAN[id] : WA_FIXED[b.fixed] || 0) : b.region || 0);
const waTier = b => (b.fixed ? 8 : WA_TIER[b.region || 0]);
const waMix = (a, c, k) => a.map((v, i) => Math.round(v + (c[i] - v) * k));
const waMul = (a, k) => a.map(v => Math.max(0, Math.min(255, Math.round(v * k))));
function waPal(b, id) {
  const th = WA_THEME[waRegion(b, id)], t = waTier(b);
  const blade = b.kind === 'staff' ? [78, 66, 92] : b.blade || (b.kind === 'smash' && b.head) || th.metal, guard = b.guard || (t >= 3 ? th.acc : th.guard);
  const grip = b.grip || th.grip, wood = b.shaft || b.limb || th.wood, glow = b.kind === 'staff' && b.orb ? b.orb : th.glow;
  return {
    E: waMix(blade, [255, 255, 248], .6), s: blade, S: waMul(blade, .8), d: waMul(blade, .56), f: waMix(waMul(blade, .58), [60, 70, 110], .25),
    b: guard, B: waMul(guard, .6), w: grip, W: waMul(grip, .58), l: wood, L: waMul(wood, .64),
    a: th.acc, A: th.acc2, g: b.orb || th.glow, G: waMul(b.orb || th.glow, .5), o: glow, O: waMix(glow, [255, 255, 250], .65), x: [255, 255, 240],
    q: b.string || [232, 224, 200], h: [232, 220, 190], H: [168, 150, 118], k: [34, 28, 40],
  };
}
const WA_GLOW = new Set(['o', 'O', 'x']);   // 스스로 빛나는 글자: 그늘을 안 받는다
const WA_MAT = { E: 1, s: 1, S: 1, d: 1, f: 1, b: 2, B: 2, w: 3, W: 3, l: 4, L: 4, a: 5, A: 5, g: 6, G: 6, q: 7, h: 8, H: 8, k: 9 };
function waCanvas() {
  const g = Array.from({ length: 32 }, () => Array(32).fill('.'));
  const xy = (s, r) => [(s + r) / 2 + 2, (r - s) / 2 + 29];
  const K = {
    g,
    pxy(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 1 && y >= 1 && x <= 30 && y <= 30) g[y][x] = c; },
    px(s, r, c) { const [x, y] = xy(s, r); this.pxy(x, y, c); },
    // 모양 하나: inside(s, r)인 픽셀을 칠한다. shade(s, r, top, bot): top = 빛 받는 쪽 끝, bot = 그늘 쪽 끝
    part(inside, shade) {
      const M = new Uint8Array(32 * 32), hit = [];   // 안쪽 표: 이웃 (s±1, r±1)은 픽셀로 왼쪽·위·아래·오른쪽
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (inside(x - y + 27, x + y - 31)) { M[y * 32 + x] = 1; if (x >= 1 && y >= 1 && x <= 30 && y <= 30) hit.push([x, y]); }
      for (const [x, y] of hit) {
        const s = x - y + 27, r = x + y - 31;
        const top = !M[y * 32 + x - 1] || !M[(y - 1) * 32 + x], bot = !M[(y + 1) * 32 + x] || !M[y * 32 + x + 1];
        const c = typeof shade === 'string' ? shade : shade(s, r, top, bot); if (c) g[y][x] = c;
      }
    },
    disc(s0, r0, R, shade) { this.part((s, r) => (s - s0) ** 2 + (r - r0) ** 2 <= R * R, shade); },
    ring(s0, r0, R0, R1, shade) { this.part((s, r) => { const d = Math.hypot(s - s0, r - r0); return d >= R0 && d <= R1; }, shade); },
    band(s0, s1, lo, hi, shade) { this.part((s, r) => s >= s0 && s <= s1 && r >= lo && r <= hi, shade); },
    profile(s0, s1, lo, hi, shade) { this.part((s, r) => s >= s0 && s <= s1 && r >= lo(s) && r <= hi(s), shade); },
    // 굵은 선: 점들 [s, r]을 잇고 반폭 h(점마다 또는 하나)
    stroke(pts, h, shade) {
      const H = i => (Array.isArray(h) ? h[i] : h), m = Math.max(...pts.map((p, i) => H(i))) + 1;
      const s0 = Math.min(...pts.map(p => p[0])) - m, s1 = Math.max(...pts.map(p => p[0])) + m, r0 = Math.min(...pts.map(p => p[1])) - m, r1 = Math.max(...pts.map(p => p[1])) + m;
      this.part((s, r) => {
        if (s < s0 || s > s1 || r < r0 || r > r1) return false;
        for (let i = 0; i + 1 < pts.length; i++) {
          const [a0, b0] = pts[i], [a1, b1] = pts[i + 1], ds = a1 - a0, dr = b1 - b0, L2 = ds * ds + dr * dr || 1;
          const u = Math.max(0, Math.min(1, ((s - a0) * ds + (r - b0) * dr) / L2));
          if (Math.hypot(s - a0 - ds * u, r - b0 - dr * u) <= H(i) + (H(i + 1) - H(i)) * u + 1e-6) return true;
        }
        return false;
      }, shade);
    },
    line(s0, r0, s1, r1, c) {   // 1픽셀 선(브레젠햄)
      let [x0, y0] = xy(s0, r0).map(Math.round); const [x1, y1] = xy(s1, r1).map(Math.round);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (let n = 0; n < 99; n++) { this.pxy(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    },
    star(s, r, big) { const [x, y] = xy(s, r).map(Math.round); this.pxy(x, y, 'x'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.pxy(x + dx, y + dy, big ? 'O' : 'o'); if (big) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) this.pxy(x + dx, y + dy, 'o'); },
    mirror() { for (const row of g) row.reverse(); },
  };
  return K;
}
// 날: s0~s1, 반폭 h(u), 가운데 c(u) (u = 0 날 뿌리 … 1 끝). o.fuller [u0, u1]: 가운데 홈
function waBlade(K, s0, s1, h, c, o = {}) {
  const H = typeof h === 'function' ? h : () => h, Cc = typeof c === 'function' ? c : () => c || 0;
  K.part((s, r) => s >= s0 && s <= s1 && Math.abs(r - Cc((s - s0) / (s1 - s0))) <= H((s - s0) / (s1 - s0)) + 1e-6, (s, r, top, bot) => {
    const u = (s - s0) / (s1 - s0), d = r - Cc(u);
    if (top && bot) return 'E';
    if (top) return o.topC || 'E';
    if (bot) return o.botC || 'd';
    if (o.fuller && u >= o.fuller[0] && u <= o.fuller[1] && Math.abs(d - (o.fc || 0)) < (o.fw || .9)) return o.fullerC || 'f';
    return d < 0 ? 's' : 'S';
  });
}
const waTaper = (w, at = .84, tip = .25) => u => (u < at ? w : tip + (w - tip) * (1 - u) / (1 - at));
function waGrip(K, s0, s1, lo, hi, plain) {   // 감은 끈이 비스듬한 줄무늬로
  K.band(s0, s1, lo, hi, (s, r, top, bot) => (plain ? (bot ? 'W' : 'w') : ((s - r + 64) & 3) === 0 || bot ? 'W' : 'w'));
}
// 날밑: s0에서 두께 thick, r는 -half~half(lo·hi로 바꿀 수 있음), 끝이 칼날 쪽(+)이나 손 쪽(-)으로 휨, 끝 혹(knob)
function waGuard(K, s0, half, thick, o = {}) {
  const curl = o.curl || 0, lo = o.lo != null ? o.lo : -half, hi = o.hi != null ? o.hi : half, mid = o.mid || 0;
  const sc = r => s0 + curl * Math.pow(Math.min(1, Math.abs(r - mid) / half), 3);
  K.part((s, r) => r >= lo && r <= hi && s >= sc(r) && s <= sc(r) + thick, (s, r, top, bot) => (bot ? 'B' : 'b'));
  if (o.knob) for (const r of [lo, hi]) K.disc(sc(r) + thick / 2, r, o.knob, (s, q, top, bot) => (bot ? 'B' : 'b'));
  if (o.gem) K.disc(s0 + thick / 2, mid, 1.5, (s, r, top, bot) => (top && !bot ? 'x' : bot ? 'G' : 'g'));
}
function waPommel(K, s0, r0, R, gem) {
  K.disc(s0, r0, R, (s, r, top, bot) => (bot ? 'B' : 'b'));
  if (gem) K.disc(s0, r0, R * .5, (s, r, top) => (top ? 'x' : 'g'));
}
// 지역 장식 (날 위): span [s0, s1, 가운데 r, 반폭]
function waBladeDecor(K, reg, t, s0, s1, c, hw, o = {}) {
  const at = u => s0 + (s1 - s0) * u;
  if (reg === 0 && !o.noVine) {   // 덩굴: 날 뿌리를 감고 잎 둘
    for (let k = 0; k <= 12; k++) { const s = at(.01 + k * .02); K.px(s, c + Math.sin(k * 1.2) * (hw + .5), k % 3 === 2 ? 'A' : 'a'); }
    for (const [u, sd] of [[.27, -1], [.12, 1]]) { K.px(at(u), c + sd * (hw + 1.4), 'a'); K.px(at(u) + 1, c + sd * (hw + 2.4), 'a'); K.px(at(u) + 2, c + sd * (hw + 1.4), 'A'); }
  }
  if (reg === 1) {   // 갈대 묶음과 푸른 녹 얼룩
    for (const u of [.02, .07]) K.band(at(u), at(u) + 1, c - hw - .5, c + hw + .5, (s, r, top, bot) => (bot ? 'A' : 'a'));
    for (const [u, d] of [[.32, 1], [.45, -1], [.6, 1], [.7, 0]]) K.px(at(u), c + d, 'A');
  }
  if (reg === 2 && o.teeth) {   // 톱니 등
    for (let s = Math.ceil(at(.15)); s < at(.7); s += 4) { K.px(s, c + o.teeth * (hw + 1), o.teeth < 0 ? 'E' : 'd'); K.px(s + 1, c + o.teeth * (hw + 2), o.teeth < 0 ? 'E' : 'd'); }
  }
  if (reg === 3 || o.ice) {   // 얼음 가시: 날 가장자리에서 비스듬히 자란 결정
    for (const [u, sd] of [[.24, -1], [.5, 1], [.72, -1]]) { const s = at(u), r = c + sd * hw; K.stroke([[s - 1, r - sd * .6], [s + 2.4, r + sd * 2.8]], [1.1, .3], (q, p, top) => (top ? 'O' : 'o')); }
  }
  if (reg === 5) {   // 용암 금: 가운데로 갈라진 빛
    let r = c; for (let s = Math.round(at(.06)); s <= at(.8); s++) { if (s % 3 === 0) r = c + ((s * 7) % 3) - 1; K.px(s, Math.max(c - hw + 1, Math.min(c + hw - 1, r)), s % 5 ? 'o' : 'O'); }
  }
  if (reg === 6) {   // 번개 무늬: 지그재그
    const amp = Math.max(1, hw - 1.2); let prev = [at(.06), c];
    for (let k = 1; k <= 7; k++) { const q = [at(.06 + k * .1), c + (k % 2 ? amp : -amp)]; K.line(prev[0], prev[1], q[0], q[1], k % 3 ? 'o' : 'O'); prev = q; }
  }
  if (reg === 7) {   // 별: 빛나는 홈과 둘레의 반짝임
    for (let s = Math.round(at(.05)); s <= at(.82); s++) K.px(s, c, s % 5 ? 'o' : 'O');
    (o.stars || [[.38, -hw - 4], [.72, hw + 4]]).forEach(([u, r], i) => K.star(at(u), c + r, i === 0 && t >= 7));
  }
  if (reg === 4 && t >= 3) for (let s = Math.round(at(.04)); s <= at(.12); s++) K.px(s, c, 'b');   // 금 상감
}
// 지역 장식 (자루 위): s0~s1, 자루 가운데 c
function waShaftDecor(K, reg, t, s0, s1, c) {
  const at = u => s0 + (s1 - s0) * u;
  if (reg === 0) { for (let k = 0; k < 9; k++) K.px(at(.35 + k * .05), c + Math.sin(k * 1.5) * 1.6, k % 3 ? 'a' : 'A'); K.px(at(.55), c - 2.6, 'a'); K.px(at(.57), c - 3.6, 'A'); }
  if (reg === 1) for (const u of [.42, .5]) K.band(at(u), at(u) + 1, c - 1.5, c + 1.5, (s, r, top, bot) => (bot ? 'A' : 'a'));
  if (reg === 2) for (const u of [.42, .5]) K.band(at(u), at(u) + 1, c - 1.5, c + 1.5, (s, r, top, bot) => (bot ? 'H' : 'h'));   // 뼈 고리 (붉은 천은 지역 표식에)
  if (reg === 4) for (const u of [.4, .7]) K.band(at(u), at(u) + 1, c - 1.5, c + 1.5, (s, r, top, bot) => (bot ? 'B' : 'b'));
  if (reg === 5) for (let s = Math.round(at(.2)); s < at(.9); s += 4) K.px(s, c + (s % 8 ? 0 : 1), 'o');
}
/* 지역 표식 (12/12): 같은 모양의 무기라도 지역마다 실루엣이 달라 보이게, 날밑·목·손잡이에 붙는 큰 장식.
   숲 잎 · 늪 매단 술 · 협곡 뼈 갈고리와 붉은 천 · 서리 얼음 결정 · 성채 금 날개와 보석 · 화산 흑요석 가시와 불씨 · 폭풍 번개 날개 · 별빛 초승달.
   (s0, r0) = 축 위 한 점, w = 그 자리 반폭, o.dir = 앞(+1, 칼끝 쪽)·뒤(-1), o.k = 크기, o.sides = 붙는 쪽 */
function waSig(K, reg, t, s0, r0, w, o = {}) {
  const k = o.k || 1, dir = o.dir || 1, sides = o.sides || [-1, 1];
  const L = (sd, pts) => pts.map(([u, v]) => [s0 + dir * u * k, r0 + sd * (w + v * k)]);
  const H = a => a.map(v => Math.max(.25, v * Math.min(1.15, k)));
  const AA = (s, r, top, bot) => (bot ? 'A' : 'a');
  if (reg === 0) for (const [i, sd] of sides.entries()) {   // 잎: 앞으로 큰 잎, 한쪽은 뒤로 작은 잎
    K.stroke(L(sd, [[-.6, -.4], [1.8, 1.7], [4.4, 2.5], [6.8, 1.8]]), H([.5, 1.5, 1.25, .3]), AA);
    if (i === 0) K.stroke(L(sd, [[-.4, -.2], [-2.4, 1.6], [-4.2, 1.4]]), H([.5, 1.05, .3]), AA);
    const [vs, vr] = L(sd, [[3, 2]])[0]; K.px(vs, vr, 'A');
  }
  if (reg === 1) {   // 감은 띠, 끈이 아래로 늘어지고 구슬과 술
    const sd = o.hang || 1, [a0, b0] = L(sd, [[-.6, -.6]])[0], q = o.len || 5;
    K.band(s0 - 1.2, s0 + 1.2, r0 - w - .4, r0 + w + .4, AA);
    K.stroke([[a0, b0], [a0 - q * .6, b0 + q * .6]], .55, () => 'q');
    const bs = a0 - q * .6 - 1, br = b0 + q * .6 + 1;
    K.stroke([[bs - .4, br + .4], [bs - 3.4, br + 3.4]], [1.5, .8], (s, r, top, bot) => (bot ? 'A' : 'a'));   // 술
    K.disc(bs, br, 1.7, (s, r, top, bot) => (top && !bot ? 'x' : bot ? 'G' : 'g'));   // 구슬
  }
  if (reg === 2) {   // 뼈 갈고리와 붉은 천
    K.band(s0 - 1.2, s0 + 1.2, r0 - w - .4, r0 + w + .4, AA);
    for (const sd of sides) K.stroke(L(sd, [[-.6, -.4], [1.3, 2], [3.8, 3], [6, 2]]), H([1.3, 1.05, .7, .25]), (s, r, top, bot) => (bot ? 'H' : 'h'));
    if (o.cloth !== false) K.stroke(L(1, [[-.8, .2], [-2.8, 2.4], [-3.8, 5], [-5.8, 6.2]]), H([1, 1, .9, .5]), AA);   // 늘어진 천
  }
  if (reg === 3) for (const sd of sides) {   // 얼음 결정: 큰 것 하나 작은 것 하나
    K.stroke(L(sd, [[-.4, -.4], [4.6, 3.8]]), H([1.8, .35]), (s, r, top, bot) => (top && !bot ? 'O' : bot ? 'A' : 'a'));
    K.stroke(L(sd, [[0, 0], [6.6, 1.2]]), H([1.25, .3]), (s, r, top, bot) => (top && !bot ? 'O' : bot ? 'A' : 'a'));
  }
  if (reg === 4) {   // 금 날개 셋 깃과 가운데 보석
    for (const sd of sides) for (const [u, v, h] of [[6.6, 2.4, 1.25], [5.2, 4.6, 1.15], [2.6, 6.2, 1.05]]) K.stroke(L(sd, [[-.6, -.2], [u, v]]), H([h, .35]), (s, r, top, bot) => (bot ? 'B' : 'b'));
    K.disc(s0, r0, 1.7 * Math.min(1, k + .2), (s, r, top, bot) => (top && !bot ? 'x' : bot ? 'G' : 'g'));
  }
  if (reg === 5) for (const sd of sides) {   // 흑요석 불꽃 가시: 검은 몸, 붉게 단 가장자리
    K.stroke(L(sd, [[-.4, -.4], [2, 2.2], [3, 4.6]]), H([1.4, 1, .3]), (s, r, top, bot) => (top ? 'a' : bot ? 'k' : 'A'));
    K.stroke(L(sd, [[0, 0], [5.6, 2.4]]), H([1.1, .3]), (s, r, top, bot) => (top ? 'a' : bot ? 'k' : 'A'));
    const [es, er] = L(sd, [[.8, .6]])[0]; K.px(es, er, 'O');
  }
  if (reg === 6) for (const sd of sides) {   // 번개 날개: 꺾인 굵은 줄기
    K.stroke(L(sd, [[-.4, -.4], [3, 2.4], [1.6, 3.8], [5.8, 6.6]]), H([1.45, 1.25, 1.15, .35]), (s, r, top, bot) => (top && !bot ? 'O' : bot ? 'A' : 'a'));
  }
  if (reg === 7) {   // 초승달과 별
    const R = 4.8 * k, cs = s0 + dir * (o.moon != null ? o.moon : .6) * k, cr = r0;
    K.part((s, r) => { const d = Math.hypot(s - cs, r - cr); return d <= R && d >= w * .6 && Math.hypot(s - cs - dir * R * .7, r - cr) > R * .78; }, (s, r, top, bot) => (top ? 'O' : bot ? 'A' : 'a'));
    const [ss, sr] = L(sides[0], [[4, 3.4]])[0]; K.star(ss, sr, t >= 7);
  }
}

/* ── 단검: 짧은 날, 굵은 손잡이 ── */
function waDagger(K, b, id, reg, t) {
  const F = b.form;
  if (b.fixed === 'redback' || id === 'uq_twin') {   // 쌍단검: 두 자루가 엇갈려
    const twin = id === 'uq_twin';
    const one = () => {
      waGrip(K, 10, 20, -1, 1);
      waPommel(K, 8.5, 0, 2.2, true);
      waGuard(K, 20, 3.5, 2, { curl: twin ? 1.5 : -1.5, knob: 1 });
      if (twin) waBlade(K, 23, 47, u => 2.2 * (1 - u * .85) + .2, 0, { fuller: [.05, .75], fullerC: 'o', fw: .5 });
      else waBlade(K, 23, 47, u => 2 * (1 - u * .8) + .3, u => -Math.sin(u * Math.PI * .8) * 3, {});
    };
    one(); K.mirror(); one();
    if (twin) { K.star(8, -16, true); K.star(42, 13, false); } else { K.px(34, -5, 'o'); K.px(41, 3, 'o'); }
    return;
  }
  if (b.fixed === 'brood') {   // 여왕의 독니: 안으로 휜 뼈빛 송곳니, 붉은 띠 셋, 실 감은 자루
    waGrip(K, 11, 21, -1, 1);
    waPommel(K, 9, 0, 2.4, true);
    waGuard(K, 21, 3.2, 1.6, { curl: -1.5 });
    const cv = u => Math.sin(u * Math.PI * .75) * 4.2 - u * u * 1.5;
    waBlade(K, 23, 51, u => 3 * (1 - u * .82) + .25, cv, {});
    for (const u of [.18, .38, .58]) { const sx = 23 + u * 28, c = Math.round(cv(u)); for (let r = -2; r <= 2; r++) K.px(sx, c + r, 'h'); K.px(sx + 1, c - 1, 'h'); }
    K.px(50, Math.round(cv(.97)), 'o'); K.px(51, Math.round(cv(.99)) + 1, 'O');   // 끝에 맺힌 독
    return;
  }
  let s0 = 25, s1 = 48, hw = 2;
  if (F === 'stiletto') {   // 송곳: 세모난 바늘 날, 고리 날밑, 공 머리
    waGrip(K, 12, 21, -1, 1);
    waPommel(K, 10, 0, 2.6, t >= 3);
    K.ring(23, 0, 1.8, 4, (s, r, top, bot) => (bot ? 'B' : 'b'));
    waBlade(K, 25, 53, u => (u < .3 ? 2.7 : 2.7 * (1 - u) / .7 + .3), 0, { fuller: [.03, .55], fullerC: t >= 4 ? 'o' : 'f', fw: .5 });
    s1 = 53; hw = 1.5;
  } else if (F === 'kris') {   // 물결 단검: 굽이치는 넓은 날, 한쪽이 넓은 날밑, 휜 손잡이
    K.stroke([[10, -2.5], [15, -.5], [21, 0]], [1.4, 1.3, 1.2], (s, r, top, bot) => (((s - r + 64) & 3) === 0 || bot ? 'W' : 'w'));
    K.disc(9.5, -3, 2, (s, r, top, bot) => (bot ? 'B' : 'b'));
    waGuard(K, 21, 4, 2.5, { lo: -2.5, hi: 6, curl: -1.5, knob: 1 });
    waBlade(K, 24, 50, u => 2.9 * (1 - u * .8) + .3, u => Math.sin(u * Math.PI * 3.5) * 1.1, { fuller: [.04, .55], fullerC: t >= 4 ? 'o' : 'f', fw: .5 });
    s1 = 50; hw = 2.2;
  } else if (F === 'kukri') {   // 낫칼: 앞으로 휜 두툼한 날, 벌어진 손잡이 끝
    waGrip(K, 11, 21, -1, 1);
    K.disc(10, 0, 2.6, (s, r, top, bot) => (bot ? 'B' : 'b'));
    waGuard(K, 21, 2.8, 1.5);
    waBlade(K, 23, 50, u => (u < .1 ? 1.6 : 1.5 + Math.sin(u * Math.PI) * 1.7) * (u > .82 ? (1 - u) / .18 * .85 + .15 : 1), u => Math.sin(u * Math.PI * .9) * 3.6 - u * 1.5, {});
    K.px(25, 2, '.'); K.px(26, 3, 'd');   // 날 뿌리 홈
    s0 = 23; s1 = 50; hw = 2.6;
  } else if (id === 'wpn_dg_002') {   // 깃털 단검: 깃털 모양 날, 깃대가 빛남
    waGrip(K, 11, 21, -1, 1);
    waPommel(K, 9.5, 0, 2);
    waGuard(K, 21, 3.5, 1.5, { curl: -1.5 });
    const cv = u => -Math.sin(u * Math.PI) * 1.2;
    waBlade(K, 23, 51, u => 3.3 * Math.sin(Math.min(1, u * 1.1 + .08) * Math.PI) + .2, cv, {});
    for (let s = 24; s <= 50; s++) K.px(s, Math.round(cv((s - 23) / 28)), s % 4 ? 'o' : 'O');
    for (let s = 27; s < 48; s += 3) { K.px(s, cv((s - 23) / 28) - 2, 'S'); K.px(s + 1, cv((s - 23) / 28) + 2, 'd'); }
    s1 = 51;
  } else {   // 갈대 단검: 잎 모양 짧은 날, 갈대 감은 손잡이
    waGrip(K, 12, 21, -1, 1);
    for (let s = 13; s <= 20; s += 3) K.band(s, s, -1, 1, () => 'a');
    waPommel(K, 10, 0, 2.2);
    waGuard(K, 21, 3.8, 2, { knob: .9 });
    waBlade(K, 24, 48, u => 2.6 * Math.sin(Math.min(1, u * .95 + .18) * Math.PI) + .3, 0, { fuller: [.05, .45], fw: .5 });
    s0 = 24; hw = 2.4;
  }
  if (!b.fixed) waSig(K, reg, t, 22, 0, 2.6, { k: 1 });
  waBladeDecor(K, reg, t, s0, s1, 0, hw, { teeth: 1, noVine: !!b.form && reg === 0 && F !== 'kukri' });
  if (t >= 6) K.star(s1 - 6, -7, t >= 7);
}
/* ── 한손검 ── */
function waSword(K, b, id, reg, t) {
  const F = b.form;
  let s0 = 15, s1 = 53, hw = 2, c = 0;
  if (b.fixed === 'corsair') {   // 모르그의 해적검: 넓게 휜 날, 금 D자 고리, 해골 자루끝, 붉은 술
    waGrip(K, 4, 12, -1, 1);
    K.ring(2.4, 0, 0, 2.6, (s, r, top, bot) => (bot ? 'H' : 'h'));   // 해골 자루끝
    K.px(2, -1, 'k'); K.px(2, 1, 'k');
    K.stroke([[13, 1], [12.4, 5.4], [7.5, 6], [3.5, 4], [2.6, 2]], .9, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 금 고리
    waGuard(K, 12, 4.4, 2.2, { lo: -4.4, hi: 3, curl: -1.4, knob: 1 });
    waBlade(K, 15, 54, waTaper(2.6, .78, .25), u => -Math.sin(u * Math.PI * .74) * 4.6, { fuller: [.03, .55], fc: 1.1, fw: .5 });
    for (const [s, r] of [[3, -4], [2, -5], [3, -6]]) K.px(s, r, 'a');   // 붉은 술
    s1 = 54; c = -3;
  } else if (F === 'saber') {   // 곡도: 휜 날, 손등을 감싸는 D자 고리
    waGrip(K, 4, 12, -1, 1);
    waPommel(K, 3, 0, 2);
    K.stroke([[13, 1], [12.5, 4.6], [8, 5.2], [4, 3.6], [3, 1.5]], .8, (s, r, top, bot) => (bot ? 'B' : 'b'));   // D자 고리
    waGuard(K, 12, 4, 2, { lo: -4, hi: 3, curl: -1.2, knob: .9 });
    waBlade(K, 15, 54, waTaper(2.5, .82, .2), u => -Math.sin(u * Math.PI * .72) * 3.6, { fuller: [.04, .6], fc: .9, fw: .5 });
    s1 = 54; c = -2.4;
  } else if (F === 'broad') {   // 넓은검: 넓고 곧은 날, 굵은 십자 날밑
    waGrip(K, 4, 12, -1, 1);
    waPommel(K, 2.4, 0, 2.7, t >= 3);
    waGuard(K, 12, 6.5, 2.5, { knob: 1.2, gem: t >= 4 });
    waBlade(K, 16, 52, waTaper(3, .78, .3), 0, { fuller: [.02, .68], fullerC: t >= 5 ? 'o' : 'f', fw: 1 });
    s0 = 16; s1 = 52; hw = 3;
  } else if (F === 'rapier') {   // 세검: 아주 가는 긴 날, 휘감은 손잡이
    waGrip(K, 5, 12, -1, 1);
    waPommel(K, 3.4, 0, 2);
    K.ring(13, 0, 2.6, 3.8, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 잔 모양 손보호
    waGuard(K, 13, 6, 1, { curl: -1.6, knob: .8 });
    K.stroke([[13, 3.8], [9, 4.4], [5, 2.6]], .7, (s, r, top, bot) => (bot ? 'B' : 'b'));
    K.stroke([[13, -3.8], [10, -5.6], [6.5, -4.4], [5, -2]], .7, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 휘감은 두 번째 고리
    waBlade(K, 15, 57, u => 1.5 * (1 - u) + .55, 0, { fuller: [.02, .5], fw: .5 });
    s1 = 57; hw = 1;
  } else if (id === 'wpn_1h_002' || b.fixed === 'queen') {   // 안개 칼·늪쇠 칼: 물결 무늬 날, 뒤로 휜 날밑
    waGrip(K, 4, 12, -1, 1);
    waPommel(K, 2.6, 0, 2.2, !!b.fixed);
    waGuard(K, 12, 5, 2, { curl: -2, knob: 1 });
    waBlade(K, 15, 53, waTaper(2.5, .8, .2), 0, { fuller: [.04, .75], fullerC: b.fixed ? 'o' : 'f', fw: .5 });
    for (let s = 18; s < 46; s += 4) K.px(s, s % 8 ? -1 : 1, 'a');
    if (b.fixed) { K.star(31, -6, false); K.px(40, 5, 'o'); for (const [s, r] of [[10, 3], [9, -3]]) K.px(s, r, 'a'); }
  } else if (id === 'wpn_1h_003') {   // 성채 기사검: 곧은 날, 금 날밑 끝이 칼날 쪽으로, 보석
    waGrip(K, 4, 12, -1, 1);
    waPommel(K, 2.4, 0, 2.6, true);
    waGuard(K, 12, 6.5, 2, { curl: 2, knob: 1, gem: true });
    waBlade(K, 15, 54, waTaper(2.6, .82, .2), 0, { fuller: [.02, .7], fw: .6 });
    s1 = 54;
  } else {   // 나루 순찰검: 수수한 곧은 칼
    waGrip(K, 4, 12, -1, 1);
    waPommel(K, 2.6, 0, 2.2);
    waGuard(K, 12, 4.5, 2);
    waBlade(K, 15, 52, waTaper(2.4, .82, .2), 0, { fuller: [.04, .62], fw: .6 });
    s1 = 52;
  }
  if (!b.fixed) waSig(K, reg, t, 13, 0, F === 'broad' ? 5 : F === 'rapier' ? 4.6 : 3.8, { k: 1.35 });
  waBladeDecor(K, reg, t, s0, s1, c, hw, { teeth: b.fixed === 'corsair' ? 0 : 1, noVine: !F });
  if (t >= 6 && b.fixed !== 'corsair') K.star(s1 - 8, -8, t >= 7);
}
/* ── 양손검(대검): 긴 손잡이, 아주 넓은 날, 큰 날밑 ── */
function waGreat(K, b, id, reg, t) {
  const F = b.form;
  if (F === 'zwei') {   // 츠바이핸더: 끝이 칼날 쪽으로 휜 긴 날밑, 가죽 감은 날 뿌리와 걸쇠 둘, 곧고 넓은 날
    waGrip(K, 1, 11, -1, 2);
    waPommel(K, -.6, .5, 3, t >= 3);
    waGuard(K, 11, 9, 2.5, { lo: -8.5, hi: 9.5, mid: .5, curl: 3, knob: 1.3, gem: t >= 5 });
    waGrip(K, 15, 21, -1, 2);   // 리카소 가죽
    waGuard(K, 21, 5, 1.5, { lo: -4.5, hi: 5.5, mid: .5, curl: -1.5 });   // 걸쇠
    waBlade(K, 23, 57, waTaper(3.6, .84, .4), .5, { fuller: [0, .72], fullerC: t >= 5 ? 'o' : 'f', fc: .5, fw: 1.1 });
    waBladeDecor(K, reg, t, 23, 57, .5, 3.6, { teeth: -1, stars: [[.3, -8], [.7, 8]] });
  } else if (F === 'falchion') {   // 큰칼: 등은 곧고 날은 끝으로 갈수록 부풀며 끝이 비스듬히 잘린 식칼 모양
    waGrip(K, 1, 11, -1, 2);
    K.band(-1.5, 1, -2, 3, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 납작한 머리
    waGuard(K, 11, 5.5, 2.5, { lo: -5, hi: 6, mid: .5, curl: -1.5, knob: 1.2 });
    const lo = s => (s <= 47 ? -3 - 4 * Math.pow((s - 14) / 33, 1.4) : -7 + (s - 47) / 9 * 10), hi = s => (s <= 51 ? 4 : 4 - (s - 51) / 5 * 2.5);
    K.profile(14, 56, lo, hi, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : r >= 2 && r <= 3 && s < 46 ? (t >= 5 ? 'o' : 'f') : r < -1 ? 's' : 'S'));
    if (t >= 2) K.ring(46, -1.5, 0, 1.3, () => '.');   // 끝 가까이 구멍
    waBladeDecor(K, reg, t, 14, 52, -.5, 3.8, { teeth: 1, noVine: false, stars: [[.3, -9], [.7, 8]] });
  } else if (id === 'wpn_2h_002') {   // 빙하 대검: 얼음 결정 날, 양쪽으로 삐죽한 결정, 빛나는 홈
    waGrip(K, 1, 11, -1, 2);
    waPommel(K, -.6, .5, 2.6, true);
    waGuard(K, 11, 7.5, 2.5, { lo: -7, hi: 8, mid: .5, curl: -2.5, knob: 1.2 });
    waBlade(K, 14, 57, u => (u < .82 ? 3.4 + (Math.floor(u * 14) % 2) * .9 : 4 * (1 - u) / .18 + .4), .5, { fuller: [0, .76], fullerC: 'o', fc: .5, fw: 1.1, topC: 'O' });
    waBladeDecor(K, 3, 4, 14, 57, .5, 4, { ice: true });
  } else if (id === 'wpn_2h_003' || b.fixed === 'lord') {   // 별빛 대검·왕좌 수호 대검: 날개 날밑, 빛나는 홈, 큰 보석
    const lord = b.fixed === 'lord';
    waGrip(K, 1, 11, -1, 2);
    waPommel(K, -.6, .5, 3, true);
    K.part((s, r) => { const a = Math.abs(r - .5); if (a > 9.5) return false; const s0 = 11 + (a > 2.5 ? (a - 2.5) * (lord ? .75 : -.55) : 0); return s >= s0 && s <= s0 + 3 - a * .14; }, (s, r, top, bot) => (bot ? 'B' : 'b'));
    if (lord) for (const r of [-6.5, .5, 7.5]) K.px(17.5, r, 'b');
    K.disc(13, .5, 1.9, (s, r, top, bot) => (top && !bot ? 'x' : bot ? 'G' : 'g'));
    waBlade(K, 15, 57, waTaper(3.6, .84, .4), .5, { fuller: [0, .78], fullerC: 'O', fc: .5, fw: 1.1 });
    waBladeDecor(K, lord ? 4 : 7, 8, 15, 57, .5, 3.6, { stars: [[.3, -8], [.62, 8], [.92, -7]] });
    if (lord) for (const [s, r] of [[24, -6], [40, 7], [50, -6]]) K.px(s, r, 'O');
  } else {   // 나무꾼 대검: 넓고 수수한 대검, 나무 손잡이, 곧은 날밑
    waGrip(K, 1, 11, -1, 2, true);
    for (let s = 3; s <= 9; s += 3) K.band(s, s, -1, 2, () => 'W');
    waPommel(K, -.6, .5, 2.5);
    waGuard(K, 11, 7.5, 2.5, { lo: -7, hi: 8, mid: .5 });
    waBlade(K, 14, 56, waTaper(3.2, .86, .5), .5, { fuller: [0, .6], fc: .5, fw: .9 });
    for (const [s, r] of [[30, -3], [38, 3]]) K.px(s, r, 'd');   // 이 빠진 자국
  }
  if (!b.fixed) waSig(K, reg, t, 12.5, .5, F === 'zwei' ? 5.2 : 4.8, { k: 1.45 });
  if (t >= 6) K.star(48, -10, t >= 7);
}
/* ── 지팡이: 가는 자루와 큰 머리, 빛나는 돌 ── */
function waStaff(K, b, id, reg, t) {
  const F = b.form;
  const shaft = (s1, gnarl) => {
    K.part((s, r) => s >= 1 && s <= s1 && Math.abs(r - .5 - (gnarl ? Math.sin(s * .45) * .6 : 0)) <= 1.05, (s, r, top, bot) => (bot ? 'L' : (s * 5 + r) % 11 === 0 ? 'L' : 'l'));
    K.disc(0, .5, 1.8, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 물미
    waGrip(K, 15, 20, -.5, 1.5);   // 쥐는 곳
    if (t >= 3) K.band(s1 - 2, s1, -1.5, 2.5, (s, r, top, bot) => (bot ? 'B' : 'b'));
  };
  const orb = (s0, r0, R) => {
    K.disc(s0, r0, R + 1, () => 'G');
    K.disc(s0, r0, R, (s, r) => (Math.hypot(s - s0 + R * .35, r - r0 + R * .35) < R * .5 ? 'O' : 'o'));
    K.px(s0 - R * .4, r0 - R * .4, 'x');
  };
  if (F === 'crystal') {   // 수정 지팡이: 길쭉한 육각 결정을 발톱 둘이 쥐고, 작은 결정이 곁에
    shaft(37);
    for (const sd of [-1, 1]) K.stroke([[35, .5 + sd * 2], [39, .5 + sd * 4.2], [43, .5 + sd * 3]], [1, .9, .6], (s, r, top, bot) => (bot ? 'L' : 'l'));
    K.part((s, r) => s >= 37 && s <= 57 && Math.abs(r - .5) <= Math.min(4.6, (s - 37) * .9, (57 - s) * .5) + .1, (s, r, top, bot) => (top ? 'O' : bot ? 'G' : r < .5 ? 'o' : 'g'));
    K.line(40, .5, 55, .5, 'O');
    if (t >= 3) for (const [s, sd] of [[42, 1], [44, -1]]) K.part((q, r) => q >= s && q <= s + 7 && Math.abs(r - .5 - sd * (4.5 + (q - s) * .6)) <= .9, (q, r, top) => (top ? 'O' : 'o'));
  } else if (F === 'crook') {   // 굽은 지팡이: 끝이 갈고리로 말리고 등불 구슬이 매달림
    shaft(43, true);
    const cs = 43, cr = -4.6, R = 5.1, pts = [];   // 자루 끝(+r 쪽)에서 위로 돌아 넘어가 아래로 늘어진다
    for (let k = 0; k <= 16; k++) { const a = 1.5 - k / 16 * 4.3; pts.push([cs + Math.cos(a) * R, cr + Math.sin(a) * R]); }
    K.stroke(pts, 1.15, (s, r, top, bot) => (bot ? 'L' : 'l'));
    const [es, er] = pts[pts.length - 1];
    K.line(es - .5, er + .5, es - 2.5, er + 1.5, 'q');
    orb(es - 4.6, er + 2.4, 2.3);
  } else if (F === 'ring') {   // 고리 지팡이: 큰 쇠고리 가운데 구슬, 매달린 작은 고리 둘
    shaft(40);
    K.ring(47.5, .5, 5.4, 7.6, (s, r, top, bot) => (top ? 'b' : bot ? 'B' : 'b'));
    orb(47.5, .5, 3);
    for (const sd of [-1, 1]) K.ring(41, .5 + sd * 8, .9, 2.1, (s, r, top, bot) => (bot ? 'B' : 'b'));
    K.px(55.5, .5, 'b');
  } else if (id === 'wpn_st_002' || b.fixed === 'queen') {   // 버들·뿌리 지팡이: 뿌리가 감싼 구슬, 늘어진 잎
    shaft(42, true);
    for (const sd of [-1, 1]) K.stroke([[40, .5 + sd * 1], [44, .5 + sd * 4.2], [49, .5 + sd * 4], [53, .5 + sd * 1.5]], [1, .9, .8, .6], (s, r, top, bot) => (bot ? 'L' : 'l'));
    orb(47, .5, 3);
    for (const [s, r] of [[38, -4], [35, -6.5], [39, 5], [36, 7.5], [33, -3.5]]) { K.px(s, r, 'a'); K.px(s - 1, r + (r < 0 ? -1 : 1), 'A'); }
  } else if (id === 'wpn_st_003' || b.fixed === 'ashlord' || id === 'uq_split') {   // 흑요석·잿불·세 갈래: 검은 조각이 불씨를 감쌈
    shaft(40);
    const forks = id === 'uq_split' ? [-1, 0, 1] : [-1, 1];
    for (const sd of forks) K.stroke(sd ? [[39, .5 + sd * 1.5], [45, .5 + sd * 5.2], [52, .5 + sd * 3], [56, .5 + sd * .8]] : [[40, .5], [57, .5]], sd ? [1.2, 1.2, .8, .3] : [1, .3], (s, r, top, bot) => (top ? 'S' : bot ? 'k' : (s + r) % 5 ? 'k' : 'd'));
    orb(id === 'uq_split' ? 48.5 : 47, .5, id === 'uq_split' ? 2.2 : 3);
    if (b.fixed) for (const [s, r] of [[54, -4], [57, 3], [51, 7]]) K.px(s, r, 'o');
  } else if (id === 'wpn_st_004' || b.fixed === 'frost' || b.fixed === 'stormward' || b.fixed === 'rift') {   // 서리·폭풍눈·세 별: 결정 다발
    shaft(40);
    for (const [s1, r1] of [[57, .5], [52, -5.5], [52, 6.5]]) K.stroke([[40, .5], [s1, r1]], [1.8, .3], (s, r, top, bot) => (top ? 'O' : bot ? 'G' : 'o'));
    if (b.fixed === 'rift') { orb(54, .5, 1.7); orb(49, -6, 1.5); orb(49, 7, 1.5); }
    else orb(46, .5, 2.6);
    if (b.fixed === 'stormward') { K.line(47, -9, 51, -6, 'x'); K.line(51, -6, 49, -4, 'x'); K.line(49, -4, 53, -1, 'O'); }
  } else if (b.fixed === 'keeper') {   // 하르벤의 등불: 등불 집
    shaft(39);
    K.band(39, 41, -4, 5, (s, r, top, bot) => (bot ? 'B' : 'b'));
    K.band(53, 54.5, -3, 4, (s, r, top, bot) => (bot ? 'B' : 'b'));
    orb(47, .5, 3.4);
    for (const r of [-4, 5]) K.band(41, 53, r, r, () => 'B');
    K.px(56, .5, 'b');
  } else {   // 견습 지팡이: 나무 발톱이 구슬을 쥠
    shaft(40, true);
    for (const sd of [-1, 1]) K.stroke([[38, .5 + sd * 1], [42, .5 + sd * 4.4], [48, .5 + sd * 4.4], [52, .5 + sd * 1.4]], [1.1, 1, .8, .5], (s, r, top, bot) => (bot ? 'L' : 'l'));
    orb(46.5, .5, 2.8);
  }
  if (!b.fixed) waShaftDecor(K, reg, t, 2, 36, .5);
  if (!b.fixed) waSig(K, reg, t, F === 'crystal' ? 35 : F === 'crook' ? 38 : 37, .5, 1.4, { k: 1.3, dir: -1 });
  if (reg === 7 || t >= 8) { K.star(53, -10, true); K.star(39, 10, false); }
  else if (t >= 4) K.star(54, -9, false);
}
/* ── 활: 활대의 굽은 모양이 종류를 말한다 ── */
function waBow(K, b, id, reg, t) {
  const F = b.form;
  // 위쪽 활대의 모양을 점으로: [u(손잡이 0 → 끝 1), r]. 아래쪽은 거울
  let s0 = 3, s1 = 53, prof = [[0, -10], [.3, -9.2], [.6, -6.6], [.85, -3.2], [1, -.6]], h0 = 1.9, h1 = 1.1, tips = 'h', ears = 0;
  if (F === 'long' || id === 'wpn_bw_003' || id === 'wpn_bw_005' || b.fixed === 'frost') {   // 장궁: 길고 완만, 가늘다
    const horn = id === 'wpn_bw_003' || b.fixed === 'frost';
    s0 = horn ? 7 : 0; s1 = horn ? 49 : 57; prof = horn ? [[0, -8.5], [.4, -7.6], [.75, -4.2], [1, -.6]] : [[0, -7.5], [.4, -6.6], [.75, -3.8], [1, -.4]]; h0 = 1.75; h1 = .95;
  } else if (F === 'recurve') {   // 굽은활: 끝이 바깥으로 다시 휜다
    s0 = 6; s1 = 50; prof = [[0, -10], [.35, -9], [.68, -5], [.86, -.6], [.94, .2], [1, -2.6]]; h0 = 2.15; h1 = 1.2; tips = 'b'; ears = 1;
  } else if (id === 'wpn_bw_002' || id === 'wpn_bw_004') {   // 각궁: 손잡이가 들어간 M자와 꺾인 귀
    s0 = 5; s1 = 51; prof = [[0, -6], [.25, -9.6], [.5, -9.2], [.72, -5], [.86, -1.2], [1, -3.8]]; h0 = 2; h1 = 1.1; ears = 1;
  }
  const mid = (s0 + s1) / 2, half = (s1 - s0) / 2;
  const rAt = u => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < u) i++; const [u0, r0] = prof[i], [u1, r1] = prof[i + 1], k = (u - u0) / (u1 - u0), e = k * k * (3 - 2 * k); return r0 + (r1 - r0) * e; };
  const pts = [], hs = [];
  for (let k = -24; k <= 24; k += 2) { const u = Math.abs(k) / 24; pts.push([mid + Math.sign(k) * u * half, rAt(u)]); hs.push(h0 + (h1 - h0) * u); }
  const rt = rAt(1) + (ears ? -.6 : .2);   // 시위가 걸리는 줄
  K.line(s0 + 1, rt, s1 - 1, rt, 'q');
  K.stroke(pts, hs, (s, r, top, bot) => (top ? 'l' : bot ? 'L' : (s * 3 + r) % 7 === 0 ? 'L' : 'l'));
  K.part((s, r) => Math.abs(s - mid) <= 3.3 && Math.abs(r - rAt(Math.abs(s - mid) / half)) <= h0 + .9, (s, r, top, bot) => (((s - r + 64) & 3) === 0 || bot ? 'W' : 'w'));   // 손잡이
  for (const sd of [-1, 1]) {   // 끝 마디(뿔·쇠)
    const se = mid + sd * half;
    K.part((s, r) => (se - s) * sd >= 0 && (se - s) * sd <= 3 && Math.abs(r - rAt(Math.abs(s - mid) / half)) <= h1 + .4, (s, r, top, bot) => (bot ? (tips === 'h' ? 'H' : 'B') : tips));
  }
  if (id === 'wpn_bw_002' || id === 'wpn_bw_004') {   // 각궁: 뿔 줄무늬 배와 붉은(검은) 감개
    for (let k = -20; k <= 20; k++) { const u = Math.abs(k) / 24; if (u > .12) K.px(mid + Math.sign(k) * u * half, rAt(u) + h0 * .7, 'h'); }
    for (const u of [.42, .72]) for (const sd of [-1, 1]) K.band(mid + sd * u * half - .5, mid + sd * u * half + .5, rAt(u) - 2, rAt(u) + 2, (s, r, top, bot) => (id === 'wpn_bw_004' ? 'k' : bot ? 'A' : 'a'));
    if (id === 'wpn_bw_004') {   // 까마귀 깃털 다발과 잿불 시위
      for (const [ds, dr] of [[-2, 0], [1, 1]]) K.stroke([[mid + ds, rAt(0) + 1], [mid + ds - 1.5, rAt(0) + 5], [mid + ds - 1, rAt(0) + 8]], [.9, .8, .2], (s, r, top) => (top ? 'A' : 'k'));
      K.line(s0 + 2, rt, s1 - 2, rt, 'o');
    }
  }
  if (id === 'wpn_bw_003' || b.fixed === 'frost' || reg === 3) {   // 서리뿔: 끝에 뒤로 뻗은 뿔, 활대에 얼음 결 (설원 장궁은 털 감개)
    if (id !== 'wpn_bw_003' && !b.fixed) K.part((s, r) => Math.abs(s - mid) <= 4.5 && Math.abs(r - rAt(Math.abs(s - mid) / half)) <= h0 + 1.3, (s, r, top, bot) => (bot ? 'H' : (s + r) % 3 ? 'h' : 'x'));
    else for (const sd of [-1, 1]) {
      const se = mid + sd * half, r0 = rAt(1);
      K.stroke([[se - sd * 1, r0 - .5], [se + sd * 1.5, r0 - 3], [se + sd * 1.5, r0 - 5.5]], [1, .7, .2], (s, r, top) => (top ? 'h' : 'H'));
      K.px(se + sd * 1.5, r0 - 6, 'O');
    }
    for (let k = -18; k <= 18; k += 4) { const u = Math.abs(k) / 24; K.px(mid + Math.sign(k) * u * half, rAt(u) - h0 * .6, 'O'); }
    if (b.fixed === 'frost') { K.line(s0 + 2, rt, s1 - 2, rt, 'o'); K.star(mid + 9, -12, true); K.star(mid - 11, -11, false); }
  }
  if (!b.fixed && !F && id !== 'wpn_bw_001') {}
  else if (!b.fixed) {
    if (reg === 0) for (let k = 0; k < 10; k++) { const u = .2 + k * .07, sd = k % 2 ? 1 : -1; K.px(mid + sd * u * half, rAt(u) + Math.sin(k * 1.7) * h0, k % 3 ? 'a' : 'A'); }   // 덩굴
    if (reg === 1) for (const u of [.5, .78]) for (const sd of [-1, 1]) K.band(mid + sd * u * half - .5, mid + sd * u * half + .5, rAt(u) - 2.2, rAt(u) + 2.2, (s, r, top, bot) => (bot ? 'A' : 'a'));
    if (reg === 2) { K.stroke([[mid + 1, rAt(0) + 2], [mid + 3, rAt(0) + 7], [mid + 2, rAt(0) + 10]], [1, .8, .5], (s, r, top, bot) => (bot ? 'A' : 'a')); K.px(mid + 1, rAt(0) + 11.5, 'h'); }   // 붉은 술
    if (reg === 4) { for (const sd of [-1, 1]) K.band(mid + sd * half * .78 - .5, mid + sd * half * .78 + .5, -6, 1, (s, r) => (Math.abs(r - rAt(.78)) <= h0 + .6 ? 'b' : null)); K.disc(mid, rAt(0), 1.5, (s, r, top) => (top ? 'x' : 'g')); }
    if (reg === 5) { for (let k = -20; k <= 20; k += 3) { const u = Math.abs(k) / 24; K.px(mid + Math.sign(k) * u * half, rAt(u), 'o'); } K.line(s0 + 2, rt, s1 - 2, rt, 'o'); }   // 용암 금과 불 시위
    if (reg === 6) K.line(s0 + 2, rt, s1 - 2, rt, 'o');   // 번개 시위
  }
  if (reg === 7 || id === 'wpn_bw_005') {   // 별자리: 활대를 따라 별, 빛 시위
    for (const u of [.2, .5, .8]) for (const sd of [-1, 1]) K.px(mid + sd * u * half, rAt(u) - h0 - 1.6, 'x');
    K.star(mid + 10, -13, true); K.star(mid - 12, rt + 4, false);
    K.line(s0 + 2, rt, s1 - 2, rt, 'o');
  }
  if (t >= 4 && reg !== 4 && reg !== 7 && !b.fixed) K.disc(mid, rAt(0), 1.2, (s, r, top) => (top ? 'x' : 'g'));
  if (!b.fixed) {
    for (const d of reg === 1 || reg === 7 ? [1] : [-1, 1]) waSig(K, reg, t, mid, rAt(0), h0 + .4, { k: 1.25, dir: d, sides: [-1], hang: 1, moon: 0 });
    if (reg !== 1 && reg !== 7) for (const sd of [-1, 1]) waSig(K, reg, t, mid + sd * (half - 2.5), rAt(1 - 2.5 / half), h1 + .2, { k: .75, dir: -sd, sides: [-1], cloth: false });   // 활 끝에도 작게
  }
}
/* ── 둔기·도끼 ── */
function waMace(K, b, id, reg, t) {
  const F = b.form;
  const shaft = s1 => {
    K.band(2, s1, -1, 1, (s, r, top, bot) => (bot ? 'L' : (s * 5 + r) % 13 === 0 ? 'L' : 'l'));
    waGrip(K, 2, 13, -1, 1);
    K.disc(1, 0, 2.2, (s, r, top, bot) => (bot ? 'B' : 'b'));
  };
  if (id === 'wpn_mc_001') {   // 참나무 몽둥이: 끝으로 굵어지는 통나무, 옹이
    shaft(30);
    K.part((s, r) => s >= 26 && s <= 56 && Math.abs(r) <= 1.4 + (s - 26) * .17 && Math.hypot(s - 51, r) <= 6.6 + (s < 51 ? 12 : 0), (s, r, top, bot) => (bot ? 'L' : top ? 'l' : (s + r * 2) % 9 === 0 ? 'L' : 'l'));
    for (const [s, r] of [[42, -3], [48, 2], [52, -3], [37, 1]]) { K.px(s, r, 'L'); K.px(s + 1, r + 1, 'W'); }
  } else if (b.fixed === 'ogrechief') {   // 바르곤의 선돌 몽둥이: 굵은 통나무 자루 끝에 가죽끈으로 묶은 길쭉한 선돌, 붉게 빛나는 옛 그림
    K.band(2, 26, -1.6, 1.6, (s, r, top, bot) => (bot ? 'L' : (s * 5 + r) % 11 === 0 ? 'L' : 'l'));
    waGrip(K, 2, 12, -1.6, 1.6);
    K.disc(1, 0, 2.4, (s, r, top, bot) => (bot ? 'B' : 'b'));
    const wid = s => 2.6 + Math.min(1, (s - 22) / 12) * 4.4 - Math.max(0, (s - 52) / 6) * 2.2 + Math.sin(s * 1.9) * .45;
    K.part((s, r) => s >= 22 && s <= 58 && r >= -wid(s) - .3 && r <= wid(s) * .92, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : (s * 3 + r * 5) % 17 === 0 ? 'd' : r < -1.5 ? 'S' : 's'));
    for (const [s0, s1] of [[23, 25], [27.5, 29]]) K.band(s0, s1, -4.2, 4.2, (s, r, top, bot) => (Math.abs(r) <= wid(s) + .6 ? (bot ? 'B' : 'b') : null));   // 가죽끈
    for (const [s, r] of [[36, -1], [37, 1], [38, 0], [42, -2], [43, -1], [44, 0], [45, -1], [48, 1], [49, 0], [50, 1]]) K.px(s, r, 'o');   // 옛 그림
    K.px(40, 0, 'O'); K.px(47, -1, 'O');
    K.star(55, -11, true);
  } else if (b.fixed === 'gobking') {   // 짤그락의 방울 홀: 금 자루 끝에 입이 벌어진 큰 방울, 양옆 작은 방울 둘, 보석
    shaft(41);
    K.part((s, r) => s >= 41 && s <= 54 && Math.abs(r) <= 2 + Math.pow((s - 41) / 13, 2.2) * 5.4, (s, r, top, bot) => (s >= 53 || top ? 'E' : bot ? 'd' : Math.abs(r) < 1 && s > 45 && s < 49 ? 'd' : 's'));
    K.disc(56, 0, 1.5, (s, r, top, bot) => (bot ? 'd' : 'S'));   // 방울 추
    for (const sd of [-1, 1]) { K.line(42, sd * 2, 44, sd * 6, 'd'); K.disc(45, sd * 7.4, 1.8, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's')); }
    K.disc(38.5, 0, 1.8, (s, r, top) => (top ? 'O' : 'o'));
    K.star(52, -11, true);
  } else if (F === 'morning') {   // 가시 철퇴(숲은 나무 몽둥이에 쇠못)
    const wood = (b.region || 0) === 0;
    shaft(38);
    const cs = 45, R = 6.4;
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + .39; K.stroke([[cs + Math.cos(a) * R, Math.sin(a) * R], [cs + Math.cos(a) * (R + 3.4), Math.sin(a) * (R + 3.4)]], [1.2, .2], (s, r, top) => (top ? 'E' : 'S')); }
    K.disc(cs, 0, R, (s, r, top, bot) => (wood ? (bot ? 'L' : 'l') : top ? 'E' : bot ? 'd' : Math.hypot(s - cs + 2.5, r + 2.5) < 2 ? 'E' : 's'));
    K.band(36, 39, -2, 2, (s, r, top, bot) => (bot ? 'B' : 'b'));
    if (t >= 3) K.disc(cs, 0, 1.4, (s, r, top) => (top ? 'x' : 'g'));
  } else if (F === 'hammer' || id === 'wpn_mc_004') {   // 망치: 네모난 머리, 뒤 송곳
    shaft(46);
    K.band(39, 50, -5.6, 4.4, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : r < -1 ? 's' : 'S'));   // 망치 머리: 자루를 가로지르는 네모
    K.band(38, 51, -8.8, -5.8, (s, r, top, bot) => (top ? 'E' : bot ? 'S' : 's'));   // 넓은 때리는 면
    K.part((s, r) => r >= 4.4 && r <= 11 && Math.abs(s - 44.5) <= 3.8 - (r - 4.4) * .55, (s, r, top, bot) => (top ? 'E' : 'd'));   // 뒤 송곳
    for (const r of [-2.2, 1.6]) K.band(39, 50, r, r, () => 'd');
    K.band(50, 53, -1.2, 1.2, (s, r, top) => (top ? 'E' : 'S'));
    if (id === 'wpn_mc_004') { K.line(53, 0, 57, -2, 'O'); for (const s of [20, 26, 32]) K.band(s, s + 1, -2, 2, (q, r, top, bot) => (bot ? 'B' : 'b')); K.star(41, -13, false); K.px(50, -4, 'o'); }
    if (t >= 3) K.disc(44.5, -.6, 1.4, (s, r, top) => (top ? 'x' : 'g'));
  } else if (id === 'wpn_mc_002') {   // 닻 망치: 닻 모양 머리와 감은 밧줄
    shaft(52);
    K.disc(50.5, 0, 3, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));   // 닻 머리
    for (const sd of [-1, 1]) {   // 닻 팔: 머리에서 손잡이 쪽으로 휘어 내려오고 끝은 미늘
      K.stroke([[50, 0], [48, sd * 4.5], [44, sd * 7.5], [40, sd * 7.8]], [2.5, 2.3, 2.1, 1.7], (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));
      K.part((s, r) => { const a = s - 39, b = (r - sd * 7.8) * sd; return a >= -1.5 && b >= -1 && a + b * .2 <= 5.5 && b <= 4.6 - a * .3; }, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));   // 미늘(삽날)
    }
    K.band(35, 37.6, -6.6, 6.6, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));   // 가로대
    for (const sd of [-1, 1]) K.disc(36.3, sd * 7, 1.3, (s, r, top, bot) => (top ? 'E' : 'd'));
    K.ring(34, 0, .8, 2.1, (s, r, top, bot) => (bot ? 'd' : 's'));
    for (let s = 18; s <= 30; s += 2) K.px(s, s % 4 ? -2 : 2, 'q');
  } else if (F === 'double') {   // 양날도끼: 자루 양쪽으로 큰 반달 날, 끝이 밝은 날, 위로 창끝
    shaft(50);
    const C = 41, R = 10.2;
    for (const sd of [-1, 1]) K.part((s, r) => r * sd > .8 && Math.hypot(s - C, r - sd) <= R && Math.abs(s - C) <= 2.2 + (Math.abs(r) - 1) * .66,
      (s, r, top, bot) => (Math.hypot(s - C, r - sd) > R - 1.8 ? 'E' : top ? 's' : bot ? 'd' : Math.abs(r) < 2.4 ? 'd' : 'S'));
    K.band(C - 2.6, C + 2.6, -1.6, 1.6, (s, r, top, bot) => (top ? 's' : bot ? 'd' : 'S'));   // 가운데 쇠
    K.stroke([[50, 0], [55, 0]], [1.3, .25], (s, r, top) => (top ? 'E' : 'S'));
  } else if (b.axe) {   // 큰도끼: 손잡이 쪽으로 늘어진 수염 도끼날, 뒤에 망치 머리, 위로 창끝
    shaft(50);
    const C = 42, R = 12;
    K.part((s, r) => r <= -.8 && r >= -12.6 && Math.hypot(s - C + 1.5, r + 1) <= R && s <= C + 2.6 + (-r - 1) * .32 && s >= C - 2.2 - (-r - 1) * 1.05,
      (s, r, top, bot) => (Math.hypot(s - C + 1.5, r + 1) > R - 2 ? 'E' : top ? 's' : bot ? 'd' : r > -3 ? 'd' : 'S'));
    K.band(C - 2.4, C + 2.4, -1.4, 4.4, (s, r, top, bot) => (top ? 's' : bot ? 'd' : 'S'));   // 뒤 망치 머리
    K.band(C - 2.8, C + 2.8, 4.4, 5.6, (s, r, top, bot) => (top ? 'E' : 'd'));
    K.stroke([[50, 0], [55, 0]], [1.3, .25], (s, r, top) => (top ? 'E' : 'S'));
    if (id === 'wpn_ax_002' || id === 'uq_ash') for (const [s, r] of [[40, -5], [43, -7], [45, -4], [38, -9], [35, -7]]) K.px(s, r, 'o');
    if (id === 'uq_ash') { K.star(52, -11, true); K.px(34, -12, 'o'); K.px(37, -13, 'O'); }
  } else if (id === 'wpn_mc_003' || b.fixed === 'ashlord') {   // 등딱지 망치 / 재의 군주의 홀: 둥근 갑각 머리
    shaft(38);
    K.disc(45.5, 0, 7.4, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : Math.abs(r) < .6 || Math.abs(Math.hypot(s - 45.5, r) - 4.4) < .5 ? 'd' : 's'));   // 갑각: 가운데 줄과 둥근 마디
    for (const [s, r] of [[42, -4], [48, 3], [44, 4], [49, -4]]) K.px(s, r, 'E');
    if (b.fixed) { for (const [s, r] of [[53.5, -2], [52, 3], [54, 1], [51, -5]]) K.px(s, r, 'O'); K.disc(45.5, 0, 2, (s, r, top) => (top ? 'O' : 'o')); K.star(50, -11, true); }
  } else shaft(40);
  if (!b.fixed) waShaftDecor(K, reg, t, 2, 38, 0);
  if (!b.fixed) waSig(K, reg, t, F === 'morning' ? 36 : id === 'wpn_mc_001' ? 25 : id === 'wpn_mc_002' ? 32 : id === 'wpn_mc_003' ? 37 : 36.5, 0, 1.4, { k: 1.25, dir: -1 });
  if (reg === 7 && !b.fixed) { K.star(54, -10, true); K.star(40, 10, false); }
}
/* ── 창 ── */
function waSpear(K, b, id, reg, t) {
  const F = b.form;
  K.band(0, 40, 0, 1, (s, r, top, bot) => (bot ? 'L' : (s * 5 + r) % 13 === 0 ? 'L' : 'l'));   // 자루
  K.disc(-.5, .5, 1.6, (s, r, top, bot) => (bot ? 'B' : 'b'));
  K.band(37, 40, -1, 2, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 물림쇠
  if (F === 'glaive') {   // 언월도: 길게 휜 외날, 등에 가시
    K.profile(38, 58, s => { const u = (s - 38) / 20; return -1 - Math.sin(u * Math.PI * .85) * 6 + u * u * 3.4; }, s => 2 - (s - 38) / 20 * 2.6, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : r < -1.5 ? 's' : 'S'));
    K.stroke([[41, 2], [43, 4.5], [46, 5.6]], [1.2, .8, .25], (s, r, top, bot) => (top ? 's' : 'd'));   // 등 가시
  } else if (F === 'trident') {   // 삼지창: 가로대와 세 갈래
    K.stroke([[42.5, -6.6], [40.6, .5], [42.5, 7.6]], 1.25, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));   // 휜 가로대
    for (const r0 of [-6, .5, 7]) K.stroke([[42, r0], [r0 === .5 ? 58 : 53, r0 === .5 ? r0 : r0 + (r0 < 0 ? -.6 : .6)]], [1.35, .25], (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));
    for (const r0 of [-6, 7]) { const sd = r0 < 0 ? 1 : -1; K.stroke([[51, r0], [48.6, r0 + sd * 2.2]], [.7, .25], (s, r, top) => (top ? 'E' : 'd')); }   // 미늘
    K.stroke([[54, .5], [51.4, -1.6]], [.7, .25], (s, r, top) => (top ? 'E' : 'd')); K.stroke([[54, .5], [51.4, 2.6]], [.7, .25], (s, r, top) => (top ? 'E' : 'd'));
  } else if (F === 'halberd') {   // 미늘창: 창끝 + 도끼날 + 뒤 갈고리
    K.stroke([[39, .5], [58, .5]], [1.7, .25], (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));
    K.profile(38.5, 50, s => -9.4 - Math.sin((s - 38.5) / 11.5 * Math.PI) * 1.4 + (s > 48 ? (s - 48) * 3 : 0), () => -.5, (s, r, top, bot) => (r <= -8.6 - Math.sin((s - 38.5) / 11.5 * Math.PI) * 1.4 ? 'E' : top ? 's' : bot ? 'd' : r > -3 ? 'd' : 'S'));   // 도끼날
    K.ring(43.6, -4.6, 0, 1, () => '.');   // 날의 구멍
    K.stroke([[41, 2], [44, 5.4], [48.4, 7.4]], [1.4, 1, .3], (s, r, top, bot) => (top ? 's' : 'd'));   // 뒤 갈고리
  } else if (id === 'wpn_sp_002' || id === 'wpn_sp_004') {   // 작살: 미늘 둘, 감은 밧줄
    K.stroke([[39, .5], [57, .5]], [2.2, .3], (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));
    for (const sd of [-1, 1]) for (const [a, c] of [[48, 42.5], [53, 49.5]]) K.stroke([[a, .5 + sd * 1.4], [c, .5 + sd * (a > 50 ? 3.8 : 5.4)]], [1.1, .3], (s, r, top, bot) => (id === 'wpn_sp_004' ? (top ? 'O' : 'o') : top ? 'E' : 'S'));
    for (let s = 22; s <= 34; s += 2) K.px(s, s % 4 ? -1.5 : 2.5, 'q');
    if (id === 'wpn_sp_004') { K.line(30, -7, 34, -4, 'x'); K.line(34, -4, 33, -2, 'O'); K.line(33, -2, 37, 1, 'o'); }
  } else if (id === 'wpn_sp_003' || b.fixed === 'stormward') {   // 고드름 창·천둥 창: 길게 빛나는 결정 끝
    K.part((s, r) => s >= 39 && s <= 58 && Math.abs(r - .5) <= Math.min(2.8, (58 - s) * .2 + .2, (s - 38) * .6), (s, r, top, bot) => (top ? 'O' : bot ? 'G' : 'o'));
    if (b.fixed) { K.line(44, -6, 48, -3, 'x'); K.line(48, -3, 47, -1, 'x'); K.line(50, 6, 54, 3, 'O'); K.star(55, -9, true); }
  } else if (b.fixed === 'sandwhale') {   // 우르사크의 뼈작살: 고래뼈를 깎은 넓은 작살촉, 미늘 넷, 감은 밧줄, 호박빛 조각
    K.part((s, r) => s >= 40 && s <= 58 && Math.abs(r - .5) <= Math.min(3.2, (58 - s) * .3 + .3, (s - 39) * .9), (s, r, top, bot) => (top ? 'E' : bot ? 'd' : (s + r) % 7 === 0 ? 'S' : 's'));
    for (const [s0, sd] of [[45, -1], [45, 1], [50, -1], [50, 1]]) K.stroke([[s0 + 2, .5 + sd * 2.2], [s0 - 2.5, .5 + sd * 5.2]], [1, .3], (s, r, top) => (top ? 'E' : 'S'));
    for (let s = 20; s <= 36; s += 2) K.px(s, s % 4 ? -1.5 : 2.5, 'q');
    K.line(26, -2, 29, -7, 'q'); K.line(29, -7, 33, -8, 'q');
    K.disc(39.5, .5, 1.7, (s, r, top) => (top ? 'O' : 'o'));
  } else if (id === 'uq_horn') {   // 이끼여왕의 뿔: 꼬인 뿔 창끝, 이끼
    K.part((s, r) => s >= 35 && s <= 58 && Math.abs(r - .5 - Math.sin(s * .7) * .5) <= (58 - s) * .16 + .4, (s, r, top, bot) => ((s + r) % 4 === 0 ? 'H' : top ? 'h' : bot ? 'H' : 'h'));
    for (const [s, r] of [[36, -3], [38, 4], [34, 5], [40, -3], [33, -2]]) K.px(s, r, 'a');
  } else {   // 갈대밭 창: 잎 모양 창끝
    K.part((s, r) => s >= 39 && s <= 58 && Math.abs(r - .5) <= Math.sin(Math.min(1, (s - 38) / 20) * Math.PI) * 4.2 * (s > 51 ? (58 - s) / 7 : 1) + .3, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : Math.abs(r - .5) < .6 && s < 54 ? 'd' : r < .5 ? 's' : 'S'));
  }
  if (!b.fixed) waShaftDecor(K, reg, t, 0, 36, .5);
  if (!b.fixed) waSig(K, reg, t, 37.5, .5, 1.6, { k: 1.25, dir: -1 });
  if (reg === 7 && !b.fixed) { K.star(52, -10, true); K.star(42, 9, false); }
}
/* ── 권갑 (12/12): 16x16을 키워 쓰던 것을 32x32로. 비스듬히 기운 주먹 무기, 손목 쪽에 지역 표식 ──
   u·v = 기운 판 좌표(u 오른쪽 위로, v 아래로), 가운데 (16, 16.5) */
function waFist(K, b, id, reg, t) {
  const F = b.form, A = F === 'knuckle' ? -.5 : -.12, ca = Math.cos(A), sa = Math.sin(A), CX = 16, CY = 16;
  const UV = (s, r) => { const x = (s + r) / 2 + 2 - CX, y = (r - s) / 2 + 29 - CY; return [x * ca + y * sa, -x * sa + y * ca]; };
  const SR = (u, v) => { const x = u * ca - v * sa + CX, y = u * sa + v * ca + CY; return [x - y + 27, x + y - 31]; };
  const P = (inside, shade) => K.part((s, r) => inside(...UV(s, r)), typeof shade === 'string' ? shade : (s, r, top, bot) => shade(...UV(s, r), top, bot));
  const metal = (u, v, top, bot) => (top ? 'E' : bot ? 'd' : 's');
  const stud = (u0, v0, R, c) => P((u, v) => Math.hypot(u - u0, v - v0) <= R, (u, v, top, bot) => (c === 'g' ? (top && !bot ? 'x' : bot ? 'G' : 'g') : top ? 'E' : bot ? 'd' : 'S'));
  const spike = (u0, v0, du, dv, h) => { const [a0, b0] = SR(u0, v0), [a1, b1] = SR(u0 + du, v0 + dv); K.stroke([[a0, b0], [a1, b1]], [h, .3], (s, r, top) => (top ? 'E' : 'S')); };
  if (F === 'knuckle') {   // 너클: 손가락 고리 넷, 아래로 손바닥 받침
    P((u, v) => { const e = Math.hypot(u / 10.6, (v - 3) / 6.4); return v >= 2.6 && e <= 1 && e >= .5; }, (u, v, top, bot) => (top ? 's' : bot ? 'd' : 'S'));   // 손바닥 받침
    P((u, v) => v >= -.4 && v <= 3.2 && Math.abs(u) <= 12.2, metal);   // 고리를 잇는 판
    for (let i = 0; i < 4; i++) { const u0 = -9 + i * 6; P((u, v) => { const d = Math.hypot(u - u0, v + .6); return d <= 3.6 && d >= 1.7; }, metal); }
    if (t >= 2) for (let i = 0; i < 4; i++) spike(-9 + i * 6, -3.6, 0, -2.8, 1.3);   // 고리 위 가시
    if (t >= 3) stud(0, 6.2, 1.6, 'g');
    if (!b.fixed) waSig(K, reg, t, ...SR(12.6, 1.4), 0, { k: .9, dir: -1, sides: [1], hang: 1, moon: 0 });
    return;
  }
  if (F === 'claw') {   // 갈퀴손: 팔목 덮개에서 세 갈래 휜 날이 뻗음 (칼처럼 왼쪽 아래 → 오른쪽 위)
    K.band(3, 17, -4.4, 4.4, (s, r, top, bot) => (bot ? 'W' : 'w'));   // 가죽 팔목
    for (const s0 of [5, 12]) K.band(s0, s0 + 1.4, -4.8, 4.8, (s, r, top, bot) => (bot ? 'B' : 'b'));   // 쇠 띠
    K.part((s, r) => s >= 16.5 && s <= 23 && Math.abs(r) <= 5.4 - Math.max(0, s - 21) * .8, (s, r, top, bot) => (top ? 'E' : bot ? 'd' : 's'));   // 손등 판
    for (const r0 of [-3.6, 0, 3.6]) waBlade(K, 22, r0 === 0 ? 55 : 51, u => 1.35 * (1 - u * .78) + .2, u => r0 - Math.sin(u * Math.PI * .7) * 2.6 - u * 1.2, {});
    K.disc(19.6, 0, 1.4, (s, r, top, bot) => (top && !bot ? 'x' : bot ? 'G' : 'g'));
    if (!b.fixed) waSig(K, reg, t, 9, 0, 4, { k: .9, dir: -1 });
    return;
  }
  if (F === 'cestus') {   // 손싸개: 가죽 끈을 감은 주먹(손등이 보임), 마디에 쇠 징, 손목엔 지역 빛 천 띠
    P((u, v) => v >= 4.6 && v <= 13.4 && Math.abs(u - .4) <= 6.2 + (v - 4.6) * .12, (u, v, top, bot) => (Math.abs(v - 7) < 1.1 ? (bot ? 'A' : 'a') : bot ? 'W' : Math.round(v) % 3 === 0 ? 'W' : 'w'));   // 손목: 가죽과 천 띠
    P((u, v) => (v >= -6.4 && v <= 5 && Math.abs(u) <= 8.4) || (v < -5 && [-6.3, -2.1, 2.1, 6.3].some(c => Math.hypot(u - c, v + 6.4) <= 2.2)) || Math.hypot((u + 9) / 2.5, (v - .6) / 4) <= 1,
      (u, v, top, bot) => (bot ? 'W' : Math.abs(((u * .7 + v + 60) % 4.6) - 2.3) < .5 ? 'W' : 'w'));   // 감은 끈
    for (const c of [-4.2, 0, 4.2]) P((u, v) => v >= -8 && v <= -5 && Math.abs(u - c) <= .45, () => 'W');   // 손가락 사이
    for (const [u0, v0] of [[-6.3, -6.6], [-2.1, -6.8], [2.1, -6.8], [6.3, -6.6]]) stud(u0, v0, 1.55);
    if (t >= 3) stud(0, -.4, 1.7, 'g');
  } else {   // 철권: 접은 손가락 판, 큰 마디 판, 손등 판, 벌어진 손목 덮개
    P((u, v) => v >= 5 && v <= 13.4 && Math.abs(u - .3) <= 6.4 + (v - 5) * .36, (u, v, top, bot) => (Math.abs(v - 6.6) < .9 ? (bot ? 'A' : 'a') : v >= 12.2 ? (bot ? 'B' : 'b') : top ? 's' : bot ? 'd' : 'S'));   // 손목 덮개: 지역 빛 띠, 끝은 날밑 빛
    P((u, v) => v >= -2.6 && v <= 5.2 && Math.abs(u) <= 8.4 - Math.max(0, v - 2) * .45, (u, v, top, bot) => (top ? 's' : bot ? 'd' : Math.abs(u) < .6 ? 's' : 'S'));   // 손등
    P((u, v) => v >= -12 && v <= -4 && Math.abs(u) <= 8.4 && Math.hypot(Math.max(0, Math.abs(u) - 6.3), Math.max(0, -9.8 - v)) <= 2.1,
      (u, v, top, bot) => (top ? 's' : bot ? 'd' : [-4.2, 0, 4.2].some(c => Math.abs(u - c) < .5) || Math.abs(v + 8) < .5 ? 'd' : 'S'));   // 접은 손가락 판
    P((u, v) => Math.hypot(u / 9.6, (v + 3.6) / 2.2) <= 1, metal);   // 마디 판
    P((u, v) => Math.hypot((u + 9.4) / 2.2, (v - .6) / 3.8) <= 1, (u, v, top, bot) => (top ? 's' : bot ? 'd' : 'S'));   // 엄지
    if (t >= 2) for (const u0 of [-5, 0, 5]) spike(u0, -5.4, 0, -2.6, 1.2);
    stud(0, 1.6, t >= 3 ? 2 : 1.4, t >= 3 ? 'g' : 'S');
  }
}
const WA_CACHE = new Map();
function weaponArt(baseId) {
  if (WA_CACHE.has(baseId)) return WA_CACHE.get(baseId);
  const b = typeof BASES !== 'undefined' && BASES[baseId];
  let out = null;
  const draw = b && b.kind && b.slot === 'main' && ({ stab: waDagger, slash: waSword, cleave: waGreat, staff: waStaff, shoot: waBow, smash: waMace, thrust: waSpear, fist: waFist })[b.kind];
  if (draw) {
    const K = waCanvas(), reg = waRegion(b, baseId), t = waTier(b);
    draw(K, b, baseId, reg, t);
    out = { grid: K.g, pal: waPal(b, baseId) };
  }
  WA_CACHE.set(baseId, out);
  return out;
}
/* ---------- 방어구·장신구 그림 32x32 (12/10): 무기처럼 장비마다 따로 그린다 ----------
   부위(part)마다 모양(안쪽 판정)과 겉면 방향(normal)을 정하면 왼쪽 위 빛으로 재질 띠(6단)에서 색을 고르고,
   쇠는 반짝임, 앞 부위가 뒤 부위에 짙은 이음선, 바깥은 짙은 테두리. 그림 함수는 AA_DRAW[id] (지금은 전사·수도사 전 구간) */
const AA_RAMP = {   // 짙음 → 밝음 (그늘은 푸르게·보라로, 빛은 따뜻하게)
  iron:   ['#1a1b24', '#30343f', '#4c5260', '#717886', '#9ea5b0', '#d4d9de'],
  steel:  ['#181a26', '#2c3346', '#475268', '#6c7a92', '#9eabbe', '#dbe3ec'],
  silver: ['#22222e', '#43465a', '#6c7086', '#9ca0b2', '#c9ccd8', '#f4f6fb'],
  brass:  ['#2a160c', '#55300f', '#875419', '#bd8a2c', '#e6bb4e', '#fff0a4'],
  leather:['#1e120e', '#3a2218', '#5a3624', '#7c5032', '#a16e46', '#c89464'],
  dark:   ['#120e14', '#1c1820', '#26212b', '#302a36', '#3a3442', '#48414f'],   // 안쪽 그늘 (얼굴 구멍·고리 안)
  linen:  ['#2a2218', '#4a3e2c', '#6e6046', '#958560', '#bba980', '#dccca0'],
  crimson:['#1c0810', '#3a0e18', '#621822', '#8c262a', '#b43c34', '#d6664a'],
  bone:   ['#2a2016', '#54412c', '#83704e', '#ae9b72', '#d4c49a', '#f2e8cc'],
  horn:   ['#1c1410', '#3c2a1c', '#5e442c', '#806040', '#a48058', '#c4a074'],
  moss:   ['#121c0c', '#203216', '#324e20', '#4a6c2a', '#6a8e36', '#94b450'],
  scrap:  ['#1c1716', '#352d2c', '#524644', '#74665e', '#9a8c80', '#c6b9aa'],   // 고철: 누런 기 도는 쇠
  rust:   ['#1e0e0a', '#3e1c10', '#683018', '#924e1e', '#b8702e', '#d89850'],
  swamp:  ['#0c1210', '#16201c', '#24342c', '#364a3c', '#4c6450', '#6c8268'],   // 늪 기름천
  teal:   ['#0a1618', '#102c30', '#184a4a', '#246a64', '#3c8c7c', '#6cb4a0'],
  ember:  ['#2a1006', '#5a2208', '#9a4a0c', '#d88a1c', '#f6c24a', '#fff2a0'],   // 등불 빛
  copper: ['#1e0c08', '#42190e', '#6e2e16', '#a04a22', '#cc7438', '#f0a866'],   // 협곡 붉은 쇠
  chitin: ['#120708', '#280c0e', '#441614', '#66241c', '#8c3c28', '#bc6a44'],   // 갑충 껍질 (반들반들)
  redshell:['#1c0606', '#440c0c', '#781414', '#aa2418', '#d64a26', '#f68a4a'],  // 붉은등 등껍질
  navy:   ['#0a0e1c', '#121a32', '#1c2a4e', '#283e6e', '#3a5690', '#5a78b0'],   // 사냥선 남색
  snow:   ['#1e2230', '#3a4256', '#646e86', '#9aa4ba', '#cdd4e2', '#f4f6fb'],   // 흰 털·눈
  sky:    ['#0c1a30', '#163c6a', '#2464a8', '#3c96d8', '#7cc4f4', '#d4f0ff'],   // 번개 빛
  obsidian:['#07050b', '#140e1c', '#23182f', '#362745', '#56416c', '#9a86ba'],  // 흑요석 (반들한 검은 유리)
  lava:   ['#5a1004', '#9a2606', '#d44a0c', '#f47c1c', '#ffb444', '#ffeaa0'],   // 용암 빛
  basalt: ['#0e0a0c', '#1e1618', '#31252a', '#48383c', '#665452', '#907a6e'],   // 현무암·검붉은 쇠
  ash:    ['#141216', '#28252c', '#3e3a42', '#58545a', '#7a7678', '#a8a4a0'],   // 재·연기
  storm:  ['#0e1220', '#1c2436', '#2c3a52', '#42546e', '#62768e', '#94a6b8'],   // 먹구름
  reed:   ['#20160a', '#463212', '#72561e', '#a0802e', '#c8a84a', '#ecd682'],   // 마른 갈대·볏짚
  wool:   ['#1a120c', '#362616', '#563e24', '#765832', '#98784a', '#bc9e6a'],   // 나그네 모직
  skin:   ['#26140e', '#4e2c1c', '#7e4e34', '#a87452', '#cc9a72', '#ecc49a'],   // 맨손
  stone:  ['#141618', '#2a2e30', '#444a4a', '#626866', '#868c86', '#b2b6ac'],   // 물가 조약돌
  sage:   ['#101814', '#22302a', '#384c40', '#52685a', '#74907a', '#a2b89e'],   // 순례자 천 (잿빛 풀색)
  mist:   ['#0e1c1c', '#20393a', '#3a6060', '#5c8a86', '#8cb8b0', '#d2ece4'],   // 안개 구슬·유리
  lotus:  ['#280c18', '#501a30', '#82304c', '#b04c6a', '#d87c94', '#f6b6c6'],   // 연꽃잎
  sand:   ['#2c1e12', '#5a3e22', '#8a6438', '#b48c52', '#d8b474', '#f2d8a2'],   // 모래 빛 천·갈대
  gourd:  ['#2a1408', '#562a10', '#88481c', '#b8702e', '#dc9c4c', '#f6c87c'],   // 조롱박
  night:  ['#0a0816', '#161230', '#241c4c', '#36296a', '#4e3c8e', '#7462b8'],   // 밤하늘 천
  lilac:  ['#1c1230', '#3a2660', '#5c4094', '#8466c0', '#b094e2', '#e0d0fa'],   // 보랏빛 별 구슬·술
  ice:    ['#0e1a2c', '#1c3a5a', '#2f6690', '#5598c4', '#94cdea', '#e8fbff'],   // 얼음 결정·얼음 구슬
  slate:  ['#0e121c', '#1c2638', '#2c3d58', '#41587c', '#5f7aa0', '#8aa4c4'],   // 쪽빛 무명
  olive:  ['#12140c', '#242816', '#3a4024', '#545c34', '#727a48', '#989e64'],   // 이끼 빛 천 두건
  shadow: ['#0c0a10', '#18151e', '#26222e', '#363140', '#4a4456', '#625b70'],   // 도적 검은 천·복면
  dleather:['#140e0e', '#261b18', '#3a2a24', '#503b30', '#6a503e', '#8a6a50'],   // 짙은 가죽 (도적)
  firefly:['#16200a', '#2e4410', '#507618', '#86b026', '#c2e65a', '#f2ffb4'],   // 반딧불 빛
  night2: ['#0c0a14', '#17142a', '#252040', '#352e58', '#4a4274', '#6a6096'],   // 그림자 망토 (밤빛)
  gold:   ['#2e1a06', '#5e3a0a', '#94621a', '#c8922a', '#f0c64a', '#fff4b0'],   // 녹인 금화
  oil:    ['#081210', '#10221e', '#1c3a32', '#2c5448', '#447060', '#86ac98'],   // 기름 먹인 천 (번들번들한 늪빛)
  mud:    ['#140e08', '#2a1e12', '#46321e', '#62482c', '#7e603c', '#9c7a52'],   // 늪 진흙
  parch:  ['#1e1c1c', '#3e3830', '#6a5e4a', '#968466', '#bcaa84', '#e0d2aa'],
  jet:    ['#08080e', '#12121a', '#1c1c28', '#2a2a3a', '#40405a', '#686888'],   // 반들한 검은 가죽 (밀정)
  venom:  ['#081a08', '#10360e', '#1a5a16', '#2a8a20', '#58c23c', '#b2f27c'],   // 초록 독
  fox:    ['#1e0a08', '#4a180c', '#7e2e10', '#b6501a', '#e0802c', '#f6b25c'],   // 붉은 여우 털 (사냥꾼, 12/11)
  amber:  ['#1e0c04', '#4a2006', '#7c3c0a', '#b26414', '#e09a2a', '#fcd473'],   // 호박빛 송진
  toad:   ['#141808', '#2a3210', '#46521c', '#66702c', '#8c9040', '#b8b462'],   // 오톨도톨한 두꺼비 가죽   // 젖은 양피지
  plum:   ['#14081a', '#2a1236', '#46205a', '#622e7c', '#8446a0', '#aa70c4'],   // 수습생 망토 자줏빛 (마법사, 12/12)
  conch:  ['#2a1410', '#5a2e22', '#94543c', '#c8805c', '#eab48c', '#fce2c8'],   // 가리비·소라 껍데기 (마법사 늪, 12/12)
  frost:  ['#141c2c', '#24365a', '#3a5888', '#5c84b6', '#8ab4de', '#cce4f8'],   // 서릿빛 푸른 펠트 (마법사 서리, 12/12)
};
const AA_METAL = new Set(['iron', 'steel', 'silver', 'brass', 'scrap', 'copper', 'basalt', 'gold']);
const AA_RGB = Object.fromEntries(Object.entries(AA_RAMP).map(([k, v]) => [k, v.map(icHex)]));
const AA_L = (() => { const v = [-.52, -.66, .54], n = Math.hypot(...v); return v.map(c => c / n); })();
function aaCanvas() {
  const N = 32, M = new Array(N * N).fill(null), V = new Float32Array(N * N), S = new Float32Array(N * N);
  const F = new Int8Array(N * N).fill(-1), P = new Int16Array(N * N).fill(-1);
  let parts = 0;
  const norm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
  const K = {
    N, M, V, S, F, P,
    // 모양 하나. inside(x, y)는 픽셀 가운데 좌표로 참/거짓. o.n: 'dome'·'cylx'(가로로 둥긂)·'cyly'·'flat'·함수(x, y) → [nx, ny, nz]
    // o.bevel: 가장자리 둥글림 폭(픽셀), o.lift: 밝기 더하기, o.tex(x, y): 밝기 더하기, o.edge: 앞 부위 이음선(기본 참), o.shine: 반짝임 세기
    shape(inside, mat, o = {}) {
      const id = parts++, m = new Uint8Array(N * N); let x0 = N, x1 = -1, y0 = N, y1 = -1;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x + .5, y + .5)) { m[y * N + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0) return K;
      const at = (x, y) => x >= 0 && y >= 0 && x < N && y < N && m[y * N + x];
      // 가장자리까지 거리 (둥글림)
      const B = o.bevel == null ? 2 : o.bevel, BI = Math.ceil(B) + 1, D = new Float32Array(N * N);
      if (B > 0) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (at(x, y)) {
        let d = B + 1;
        for (let dy = -BI; dy <= BI; dy++) for (let dx = -BI; dx <= BI; dx++) if (!at(x + dx, y + dy)) d = Math.min(d, Math.hypot(dx, dy) - .5);
        D[y * N + x] = Math.min(1, d / (B + .5));
      }
      const h = (x, y) => (at(x, y) ? D[y * N + x] : 0);
      const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2, rx = (x1 - x0 + 1) / 2, ry = (y1 - y0 + 1) / 2;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!at(x, y)) continue;
        let n;
        if (typeof o.n === 'function') n = o.n(x + .5, y + .5);
        else if (o.n === 'dome') { const u = (x + .5 - cx) / rx, v = (y + .5 - cy) / ry; n = [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }
        else if (o.n === 'cylx') { let a = x, b = x; while (at(a - 1, y)) a--; while (at(b + 1, y)) b++; const u = (x - (a + b) / 2) / ((b - a) / 2 + 1); n = [u, o.ty || 0, Math.sqrt(Math.max(.05, 1 - u * u))]; }
        else if (o.n === 'cyly') { let a = y, b = y; while (at(x, a - 1)) a--; while (at(x, b + 1)) b++; const v = (y - (a + b) / 2) / ((b - a) / 2 + 1); n = [o.tx || 0, v, Math.sqrt(Math.max(.05, 1 - v * v))]; }
        else n = [o.tx || 0, o.ty || 0, 1];
        if (B > 0) { const gx = h(x + 1, y) - h(x - 1, y), gy = h(x, y + 1) - h(x, y - 1); n = [n[0] - gx * .9, n[1] - gy * .9, n[2]]; }
        n = norm(n);
        const i = y * N + x, dl = n[0] * AA_L[0] + n[1] * AA_L[1] + n[2] * AA_L[2];
        const rz = 2 * dl * n[2] - AA_L[2];   // 반사광이 눈으로
        M[i] = mat; P[i] = id; F[i] = -1;
        V[i] = dl + (o.lift || 0) + (o.tex ? o.tex(x, y, n) : 0);
        S[i] = AA_METAL.has(mat) || o.shine ? Math.pow(Math.max(0, rz), o.sharp || 14) * (o.shine == null ? 1 : o.shine) : 0;
      }
      if (o.edge !== false) for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {   // 이 부위가 덮은 앞쪽 테: 뒤 부위에 짙은 선
        if (x < 0 || y < 0 || x >= N || y >= N || at(x, y)) continue;
        const i = y * N + x; if (!M[i] || P[i] === id) continue;
        if (at(x - 1, y) || at(x, y - 1) || at(x + 1, y) || at(x, y + 1)) F[i] = at(x - 1, y) || at(x, y - 1) ? 0 : 1;
      }
      return K;
    },
    px(x, y, mat, k) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= N || y >= N) return K; const i = y * N + x; M[i] = mat; F[i] = k; if (P[i] < 0) P[i] = parts++; return K; },
    line(x0, y0, x1, y1, mat, k) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let s = 0; s <= n; s++) K.px(x0 + (x1 - x0) * s / n, y0 + (y1 - y0) * s / n, mat, k); return K; },
    dark(x, y, k = 0) { x = Math.round(x); y = Math.round(y); const i = y * N + x; if (M[i]) F[i] = k; return K; },   // 그 자리 재질 그대로 단계만
    rivet(x, y, mat = 'iron') { K.px(x, y, mat, 5); K.dark(x + 1, y, 1); K.dark(x, y + 1, 1); return K; },
    has: (x, y) => x >= 0 && y >= 0 && x < N && y < N && !!M[y * N + x],
    // 굵은 선(관): 점들을 Catmull-Rom으로 잇고 반지름 r(t). o.ring(t): 마디 밝기
    tube(pts, r, mat, o = {}) {
      const P2 = []; const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      for (let i = 0; i + 1 < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
        for (let s = 0; s < 10; s++) { const t = s / 10; P2.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]); } }
      P2.push(pts[pts.length - 1]);
      const L = [0]; for (let i = 1; i < P2.length; i++) L.push(L[i - 1] + Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1]));
      const tot = L[L.length - 1] || 1, R = t => (typeof r === 'function' ? r(t) : Array.isArray(r) ? r[0] + (r[1] - r[0]) * t : r);
      let rm = 0; for (let k = 0; k <= 20; k++) rm = Math.max(rm, R(k / 20));
      const bx0 = Math.min(...P2.map(q => q[0])) - rm - 1, bx1 = Math.max(...P2.map(q => q[0])) + rm + 1, by0 = Math.min(...P2.map(q => q[1])) - rm - 1, by1 = Math.max(...P2.map(q => q[1])) + rm + 1;
      const FAR = { d: 1e9, t: 0, nx: 0, ny: 0, side: 1 };
      const near = (x, y) => { if (x < bx0 || x > bx1 || y < by0 || y > by1) return FAR;   // 멀리 있는 픽셀은 바로 넘김
        let bd = Infinity, bi = 0, bu = 0;
        for (let i = 0; i + 1 < P2.length; i++) { const ax = P2[i][0], ay = P2[i][1], dx = P2[i + 1][0] - ax, dy = P2[i + 1][1] - ay, l2 = dx * dx + dy * dy || 1;
          const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ex = x - ax - dx * u, ey = y - ay - dy * u, d2 = ex * ex + ey * ey;
          if (d2 < bd) { bd = d2; bi = i; bu = u; } }
        const ax = P2[bi][0], ay = P2[bi][1], dx = P2[bi + 1][0] - ax, dy = P2[bi + 1][1] - ay, ll = Math.sqrt(dx * dx + dy * dy) || 1;
        return { d: Math.sqrt(bd), t: (L[bi] + (L[bi + 1] - L[bi]) * bu) / tot, nx: -dy / ll, ny: dx / ll, side: Math.sign((x - ax - dx * bu) * -dy + (y - ay - dy * bu) * dx) || 1 }; };
      const memo = new Map(), get = (x, y) => { const k = (x * 64 + y) | 0; if (!memo.has(k)) memo.set(k, near(x, y)); return memo.get(k); };
      return K.shape((x, y) => { const q = get(x, y); return q.d <= R(q.t) && (o.t0 == null || q.t >= o.t0) && (o.t1 == null || q.t <= o.t1) && (!o.cut || o.cut(x, y)); }, mat, Object.assign({ bevel: 0, n: (x, y) => { const q = get(x, y), u = Math.min(1, q.d / Math.max(.5, R(q.t))) * q.side; return [q.nx * u, q.ny * u, Math.sqrt(Math.max(.05, 1 - u * u))]; },
        tex: o.ring ? (x, y) => o.ring(get(x + .5, y + .5).t) : null }, o));
    },
    // 다 그린 뒤: 색 고르기와 바깥 테두리
    done(o = {}) {
      const out = Array.from({ length: N }, () => Array(N).fill(null));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, mat = M[i]; if (!mat) continue;
        const R = AA_RGB[mat]; let k = F[i];
        if (k < 0) { k = Math.round(1.2 + (V[i] + .45) * 2.3); k = Math.max(1, Math.min(4, k)); if (S[i] > .5) k = 5; else if (S[i] > .2) k = Math.min(5, k + 1); if (!AA_METAL.has(mat) && V[i] > .95) k = 5; }
        out[y][x] = R[k].slice();
      }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {   // 바깥 테두리: 옆 재질의 가장 짙은 색을 더 어둡게
        if (M[y * N + x]) continue; let src = null;
        for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && M[Y * N + X]) { src = M[Y * N + X]; break; } }
        if (src) { const c = AA_RGB[src][0]; out[y][x] = [Math.round(c[0] * .55 + 6), Math.round(c[1] * .55 + 4), Math.round(c[2] * .55 + 10)]; }
      }
      return out;
    },
  };
  return K;
}
// 모양 도우미
const aaEll = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const aaRect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const aaPoly = pts => (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const aaAnd = (...f) => (x, y) => f.every(g => g(x, y));
const aaOr = (...f) => (x, y) => f.some(g => g(x, y));
const aaNot = f => (x, y) => !f(x, y);
const aaRRect = (cx, cy, w, h, r, ang = 0) => (x, y) => { const c = Math.cos(ang), s = Math.sin(ang), u = Math.abs((x - cx) * c + (y - cy) * s) - w / 2 + r, v = Math.abs(-(x - cx) * s + (y - cy) * c) - h / 2 + r;
  return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) <= r; };   // 돌린 둥근 네모
const AA_DRAW = {};
const AA_CACHE = new Map();
function armorArt(baseId) {
  if (AA_CACHE.has(baseId)) return AA_CACHE.get(baseId);
  const fn = AA_DRAW[baseId]; let out = null;
  if (fn) { const K = aaCanvas(); fn(K); out = K.done(); }
  AA_CACHE.set(baseId, out);
  return out;
}
// ── 전사 · 숲 구간 (판금·사슬) ──
AA_DRAW.arm_hd_w01 = K => {   // 쇠 투구: 쇠띠로 이은 둥근 투구, 코 가리개·볼 가리개, 이마 띠에 징, 꼭대기에 붉은 말총 깃(12/10)
  const hair = (x, y) => ((x * 2 + (y >> 2)) % 3 === 0 ? -.32 : .06) + (aaHash(x, y) > .85 ? -.15 : 0);
  K.tube([[19.6, 3.4], [24.4, 6.4], [26.8, 11], [27.2, 16.6]], [2.2, .7], 'crimson', { tex: hair, lift: -.15 });   // 등으로 늘어진 말총 자락 (투구 뒤)
  K.shape(aaRect(12, 17, 20, 26), 'dark', { n: 'flat', bevel: 0, edge: false });   // 얼굴 구멍
  for (const s of [-1, 1]) {   // 볼 가리개
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(4), 16], [X(10.5), 16], [X(11), 23], [X(9.8), 26.6], [X(8), 27.8], [X(5.6), 27.4], [X(4.2), 24]]), 'iron', { n: 'cylx', bevel: 1.5, lift: s > 0 ? -.12 : 0 });
  }
  K.shape(aaAnd(aaEll(16, 16.5, 11, 13.5), aaRect(0, 0, 32, 16.5)), 'iron', { n: 'dome', bevel: 1.5 });   // 머리 덮개
  for (const s of [-1, 1]) K.tube([[16, 3.2], [16 + s * 5.6, 6], [16 + s * 9.6, 12], [16 + s * 10.6, 16]], .9, 'iron', { lift: .22, edge: true });   // 옆 쇠띠
  K.shape(aaRect(14.6, 2.5, 17.4, 16), 'iron', { n: 'cylx', bevel: 0, lift: .25 });   // 가운데 등줄
  K.shape(aaAnd(aaEll(16, 16.5, 11.8, 13.5), aaRect(0, 14.6, 32, 18.4)), 'iron', { n: 'cyly', bevel: 0, lift: .08 });   // 이마 띠
  K.shape(aaPoly([[14.6, 17], [17.4, 17], [17.6, 25], [16, 26.6], [14.4, 25]]), 'iron', { n: 'cylx', bevel: 0, lift: .15 });   // 코 가리개
  K.shape(aaPoly([[14.2, 11.4], [12.4, 7], [12.8, 3], [14.6, .6], [17.4, 0], [20.2, 1], [22.2, 3.6], [22, 7], [19.6, 9.4], [17.8, 11.4]]), 'crimson', { n: 'cylx', bevel: 1, tex: hair, lift: .1 });   // 붉은 말총 깃
  K.shape(aaRect(14, 10.4, 18, 12.8), 'brass', { n: 'cylx', bevel: 0, lift: .1 });   // 깃 꽂개
  for (const x of [7, 10, 13, 19, 22, 25]) K.rivet(x, 16);
  for (const [x, y] of [[16, 14.4], [8, 21], [23, 21]]) K.rivet(x, y);
};
AA_DRAW.arm_ch_w01 = K => {   // 사슬 셔츠: 짧은 소매 사슬옷, 누빈 깃, 가죽 허리띠와 놋쇠 버클
  const mail = (x, y) => (((x + (y >> 1)) & 1) ? -.42 : .12) + ((y & 1) ? -.12 : 0);
  K.shape(aaRect(6.6, 26, 25.4, 29.4), 'linen', { n: 'cylx', bevel: 0, lift: -.3 });   // 밑에 받쳐 입은 누빈 옷
  for (const s of [-1, 1]) {   // 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(7), 6], [X(11), 6.5], [X(14.6), 12.5], [X(13.6), 17.6], [X(9.5), 17.6], [X(7), 13]]), 'steel', { n: 'cylx', bevel: 1, tex: mail, lift: s > 0 ? -.1 : 0 });
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24.6, 7], [24.6, 26], [25.6, 28.4], [6.4, 28.4], [7.4, 26], [7.4, 7]]), 'steel', { n: 'cylx', bevel: 1, tex: mail });   // 몸통
  for (let x = 7; x <= 25; x += 2) K.dark(x, 28, 0);   // 사슬 끝 들쭉날쭉
  K.shape(aaAnd(aaEll(16, 5.4, 6.2, 2.8), aaNot(aaEll(16, 5, 3.6, 1.5))), 'leather', { n: 'cyly', bevel: 0, lift: .1 });   // 누빈 가죽 깃
  K.shape(aaEll(16, 5, 3.6, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaRect(7.4, 18.6, 24.6, 21.4), 'leather', { n: 'cyly', bevel: 0 });   // 허리띠
  K.shape(aaRect(18, 21, 19.6, 25.4), 'leather', { n: 'cylx', bevel: 0, lift: -.1 });   // 띠 끝
  K.shape(aaAnd(aaRect(13.6, 17.6, 18.4, 22.4), aaNot(aaRect(15, 19, 17, 21))), 'brass', { n: 'flat', bevel: 1 });   // 버클
  K.line(15, 20, 17, 20, 'brass', 4);
};
AA_DRAW.arm_gl_w01 = K => {   // 쇠 장갑: 마디마다 판을 댄 손가락, 손등판·마디 둔덕, 넓게 벌어진 손목 덮개
  const seg = t => (Math.abs(t - .36) < .045 || Math.abs(t - .68) < .045 ? -.75 : t > .9 ? .1 : 0);
  K.tube([[10.4, 12], [10, 7.5], [10.2, 4.6]], 1.35, 'steel', { ring: seg, lift: -.06 });
  K.tube([[13.4, 11], [13.4, 5.5], [13.5, 2.6]], 1.4, 'steel', { ring: seg });
  K.tube([[16.6, 11], [16.8, 5.5], [17, 3]], 1.4, 'steel', { ring: seg });
  K.tube([[19.6, 12], [20, 8], [20.4, 5.6]], 1.3, 'steel', { ring: seg, lift: -.08 });
  K.tube([[9.6, 17.6], [6.6, 14.6], [5, 11]], [1.7, 1.3], 'steel', { ring: t => (Math.abs(t - .5) < .06 ? -.75 : 0) });   // 엄지
  K.shape(aaPoly([[8.6, 11.6], [21.6, 11.6], [21.4, 18.6], [16, 20], [9.2, 18.6]]), 'steel', { n: 'dome', bevel: 1.5 });   // 손등판
  K.shape(aaAnd(aaRect(8.6, 10.4, 21.4, 13), (x, y) => Math.abs(((x - 8.6) % 3) - 1.5) + (y - 10.4) * .55 < 2), 'steel', { n: 'dome', bevel: 0, lift: .18 });   // 마디 둔덕
  K.shape(aaPoly([[10, 18.6], [21, 18.6], [21.4, 21.4], [9.6, 21.4]]), 'steel', { n: 'cylx', bevel: 0, lift: -.12 });   // 손목
  K.shape(aaPoly([[9.6, 21], [21.4, 21], [25.4, 28.6], [5.6, 28.6]]), 'steel', { n: 'cylx', bevel: 1 });   // 손목 덮개
  K.shape(aaPoly([[5.8, 27], [25.2, 27], [25.6, 29.4], [5.4, 29.4]]), 'brass', { n: 'cyly', bevel: 0 });   // 끝 테
  for (const [x, y] of [[10, 23], [21, 23], [15.5, 15]]) K.rivet(x, y);
};
AA_DRAW.arm_bt_w01 = K => {   // 쇠 정강이받이 (두 짝, 앞에서): 무릎 덮개와 날개, 등줄 선 정강이판·가죽 끈, 겹친 발등판
  const one = (cx, s, lift) => {
    K.shape(aaEll(cx + s * 4.2, 7.4, 2, 2.8), 'steel', { n: 'dome', bevel: 0, lift: lift - .2 });   // 무릎 날개 (바깥쪽)
    K.shape(aaPoly([[cx - 4, 8], [cx + 4, 8], [cx + 3.2, 22.4], [cx - 3.2, 22.4]]), 'steel', { n: 'cylx', bevel: 0, lift });   // 정강이
    K.line(cx - .6, 10, cx - .4, 21, 'steel', 5).line(cx + .4, 10, cx + .5, 21, 'steel', 2);   // 등줄
    K.shape(aaAnd(aaRect(cx - 5, 14, cx + 5, 15.6), aaPoly([[cx - 4, 8], [cx + 4, 8], [cx + 3.2, 22.4], [cx - 3.2, 22.4]])), 'leather', { n: 'cylx', bevel: 0, lift });   // 끈
    K.px(cx + s * 2.6, 14.4, 'brass', 4).px(cx + s * 2.6, 15.4, 'brass', 2);
    K.shape(aaRect(cx - 3.4, 21.6, cx + 3.4, 23.4), 'steel', { n: 'cylx', bevel: 0, lift: lift - .1 });   // 발목
    K.shape(aaPoly([[cx - 4.6, 26.6], [cx + 4.6, 26.6], [cx + 4.8, 29], [cx - 4.8, 29]]), 'steel', { n: 'cylx', bevel: 0, lift: lift - .04 });   // 발끝
    K.shape(aaPoly([[cx - 3.8, 23.2], [cx + 3.8, 23.2], [cx + 4.4, 26.8], [cx - 4.4, 26.8]]), 'steel', { n: 'cylx', bevel: 0, lift: lift + .06 });   // 발등
    K.shape(aaRect(cx - 4.8, 29, cx + 4.8, 30.2), 'leather', { n: 'flat', bevel: 0, lift: lift - .3 });   // 바닥
    K.shape(aaEll(cx, 5.6, 4.6, 3.8), 'steel', { n: 'dome', bevel: 1, lift: lift + .04 });   // 무릎 덮개
    K.line(cx - 1, 3, cx - 1, 7.4, 'steel', 5);
    K.rivet(cx - 2, 10).rivet(cx - 2, 19.6);
  };
  one(9.6, -1, -.08);
  one(22.4, 1, 0);
};
AA_DRAW.arm_ck_w01 = K => {   // 문장 망토: 붉은 모직, 깃·놋쇠 걸쇠와 사슬, 등에 방패와 망치 문장
  const fold = (x, y) => [Math.sin((x - 3) * .62 + y * .05) * .62, -.1, .8];
  K.shape(aaPoly([[9.4, 4], [22.6, 4], [25.6, 8], [28.4, 26.6], [26, 28.8], [21.6, 27.4], [16, 29.6], [10.4, 27.4], [6, 28.8], [3.6, 26.6], [6.4, 8]]), 'crimson', { n: fold, bevel: 1,
    tex: (x, y) => (y > 25 && ((x + y) & 1) ? -.1 : 0) });
  K.shape(aaAnd(aaEll(16, 4.8, 9.4, 3.4), aaRect(0, 0, 32, 7.4)), 'crimson', { n: 'cyly', bevel: 0, lift: -.22 });   // 깃
  for (let x = 11; x <= 21; x += 2) K.px(x, 6.4 + Math.abs(x - 16) * -.1 + (Math.abs(x - 16) < 3 ? .6 : 0), 'brass', x % 4 === 1 ? 4 : 3);   // 사슬
  for (const x of [9, 23]) K.shape(aaEll(x, 6, 2, 2), 'brass', { n: 'dome', bevel: 0 });   // 걸쇠
  K.shape(aaPoly([[11.6, 11], [20.4, 11], [20.4, 15.6], [16, 20.2], [11.6, 15.6]]), 'brass', { n: 'flat', bevel: 1 });   // 문장 방패
  K.shape(aaPoly([[12.8, 12.2], [19.2, 12.2], [19.2, 15.2], [16, 18.6], [12.8, 15.2]]), 'crimson', { n: 'flat', bevel: 0, lift: -.55, edge: false });
  K.line(14, 13.4, 18, 13.4, 'brass', 4).line(14, 14.2, 18, 14.2, 'brass', 3).line(16, 15, 16, 17.4, 'brass', 3);   // 망치
};
AA_DRAW.acc_nk_w01 = K => {   // 쇠 인식표: 구슬 사슬에 꿴 쇠패 두 장, 찍힌 글자 줄
  for (let a = 0; a <= 40; a++) {   // 구슬 사슬 고리
    const t = Math.PI * (.68 + a / 40 * 1.64), x = 16 + Math.cos(t) * 7.4, y = 10 + Math.sin(t) * 7.8;
    if (y > 14.6) continue;
    K.px(x, y, 'steel', a % 2 ? 1 : y < 5 ? 5 : 3);
  }
  K.shape(aaRRect(12, 20.4, 8.4, 12.4, 2.4, -.34), 'iron', { n: 'flat', tx: -.25, bevel: 1.2, lift: -.18 });   // 뒤 패
  K.shape(aaRRect(18.6, 22.2, 8.8, 12.8, 2.4, .12), 'steel', { n: 'flat', tx: .05, bevel: 1.4 });   // 앞 패
  K.px(10.6, 16.4, 'dark', 1).px(18, 17.4, 'dark', 1);   // 구멍
  for (const [y, a, b] of [[20.6, 15.6, 20.6], [23, 15.4, 19.4], [25.4, 15.2, 20.2]]) for (let x = a; x <= b; x++) { K.px(x + (23 - y) * .12, y, 'steel', 1); K.px(x + (23 - y) * .12, y + 1, 'steel', 4); }
};
AA_DRAW.acc_rg_n01 = K => {   // 은 고리: 비스듬히 누운 은반지, 겉면에 꼰 무늬
  const cx = 16, cy = 14, H = 3.6, o = [10.6, 6.2], i = [8.6, 4.6];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'silver', { bevel: 0, sharp: 10, n: (x, y) => {
    const s = top(x, y), u = (x - cx) / o[0];
    if (s < .6) return [u * .3, -.85, .5];   // 윗 테
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2;
    return a > .82 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6];   // 겉면 / 안쪽 면
  }, tex: (x, y) => { const s = top(x, y); const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return s > .9 && s < H - .6 && a > .78 && ((x + Math.round(s * 1.3)) % 3 === 0) ? -.55 : 0; } });
};
AA_DRAW.acc_rl_002 = K => {   // 큰뿔 조각: 마디진 상아빛 뿔, 끝으로 갈수록 짙고, 부러진 밑동, 이끼 한 줌
  const path = [[7.4, 29], [9, 20.4], [12.8, 12.6], [19.4, 6.4], [27.6, 3.4]], r = t => 5 * Math.pow(1 - t, .85) + .5;
  const along = (x, y) => (x - 7.4) * .19 - (y - 29) * .98, across = (x, y) => (x - 7.4) * .98 + (y - 29) * .19;
  const jag = (x, y) => 2.6 + [0, .9, .3, 1.3, .5, 1.1, 0, .8][Math.floor(across(x, y) + 6) & 7];   // 들쭉날쭉 부러진 자리
  K.tube(path, r, 'bone', { cut: (x, y) => along(x, y) > jag(x, y), ring: t => (t > .16 && t < .7 && Math.sin(t * 34) > .6 ? -.45 : 0) + (t > .7 ? -.2 : 0), lift: .05,
    tex: null });
  K.tube(path.slice(2), t => r(.5 + t * .5) + .05, 'horn', { edge: false, ring: t => (t > .6 ? -.15 : .05) + (t < .12 ? .12 : 0) });
  for (let y = 18; y < 31; y++) for (let x = 0; x < 16; x++) { const d = along(x + .5, y + .5) - jag(x + .5, y + .5); if (K.has(x, y) && d < 1.1) K.px(x, y, 'bone', d < .55 ? 4 : 3); }   // 갓 부러진 속
  K.shape(aaOr(aaEll(4.8, 21.8, 1.6, 1), aaEll(4, 23, 1, .9)), 'moss', { n: 'dome', bevel: 0, lift: -.05 });
  K.px(6, 20.6, 'moss', 4).px(3, 22, 'moss', 3).px(5, 20.8, 'moss', 2);   // 이끼
};

// ── 전사 · 늪 구간 (거미·늪·고블린) ──
const aaMail = (x, y) => (((x + (y >> 1)) & 1) ? -.42 : .12) + ((y & 1) ? -.12 : 0);
const aaHash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
AA_DRAW.arm_hd_n04 = K => {   // 사슬 두건: 머리부터 어깨까지 덮는 사슬, 얼굴 둘레 가죽 테
  K.shape(aaPoly([[8, 18], [24, 18], [27.4, 24], [28.6, 28.2], [24, 29.6], [16, 30], [8, 29.6], [3.4, 28.2], [4.6, 24]]), 'steel', { n: 'cylx', bevel: 1, tex: aaMail, lift: -.06 });   // 어깨 덮개
  for (let x = 4; x <= 28; x += 2) K.dark(x, 29 + (x % 4 ? 0 : 1), 0);
  K.shape(aaOr(aaAnd(aaEll(16, 13.2, 9.6, 11.2), aaRect(0, 0, 32, 14)), aaPoly([[6.4, 13], [25.6, 13], [25, 21], [7, 21]])), 'steel', { n: (x, y) => { const u = (x - 16) / 10.4, v = Math.min(0, (y - 14) / 11.6); return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.2, tex: aaMail });   // 머리
  K.shape(aaAnd(aaEll(16, 15.6, 6.4, 7.4), aaNot(aaEll(16, 15.8, 4.6, 5.6))), 'leather', { n: 'dome', bevel: 0, lift: .12 });   // 얼굴 테
  K.shape(aaEll(16, 15.8, 4.6, 5.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const [x, y] of [[13, 21], [19, 21], [11, 14], [21, 14]]) K.px(x, y, 'leather', 4);   // 꿰맨 자리
};
AA_DRAW.arm_gl_n04 = K => {   // 사슬 장갑: 가죽 손가락, 손등과 긴 손목에 사슬, 끝에 가죽 테
  const kn = t => (Math.abs(t - .4) < .05 ? -.6 : 0);
  K.tube([[10.6, 12], [10.2, 7.6], [10.4, 4.8]], 1.35, 'leather', { ring: kn, lift: -.06 });
  K.tube([[13.5, 11], [13.5, 5.6], [13.6, 2.8]], 1.4, 'leather', { ring: kn });
  K.tube([[16.6, 11], [16.8, 5.6], [17, 3.2]], 1.4, 'leather', { ring: kn });
  K.tube([[19.6, 12], [20, 8.2], [20.3, 5.8]], 1.3, 'leather', { ring: kn, lift: -.08 });
  K.tube([[9.6, 17.6], [6.6, 14.6], [5.2, 11.2]], [1.7, 1.3], 'leather', { ring: t => (Math.abs(t - .55) < .07 ? -.6 : 0) });   // 엄지
  K.shape(aaPoly([[8.6, 10.6], [21.6, 10.6], [21.6, 19], [16, 20.4], [9.2, 19]]), 'steel', { n: 'dome', bevel: 1.5, tex: aaMail });   // 손등 사슬
  K.shape(aaPoly([[9.4, 19], [21.6, 19], [24.6, 27.4], [6.4, 27.4]]), 'steel', { n: 'cylx', bevel: 1, tex: aaMail });   // 손목 사슬
  K.shape(aaPoly([[6.4, 26.6], [24.6, 26.6], [25, 29.6], [6, 29.6]]), 'leather', { n: 'cyly', bevel: 0 });   // 끝 테
  for (let x = 8; x <= 23; x += 3) K.px(x, 28, 'leather', 5);   // 바늘땀
  K.shape(aaRect(8.6, 10, 21.6, 11.4), 'leather', { n: 'cyly', bevel: 0, lift: .05 });   // 손가락 밑 가죽 띠
};
AA_DRAW.arm_ch_w02 = K => {   // 고철 판금 흉갑: 주워 모은 쇳조각을 대충 이어 박은 흉갑, 녹, 냄비 뚜껑 어깨받이, 밧줄 끈
  const rustT = (x, y) => (aaHash(x >> 1, y >> 1) > .78 ? -.35 : 0) + (aaHash(x, y) > .9 ? -.2 : 0);
  const body = aaPoly([[10, 3.6], [22, 3.6], [24.4, 5.6], [26, 9], [25, 16], [23.6, 22.6], [21, 26.4], [11, 26.4], [8.4, 22.6], [7, 16], [6, 9], [7.6, 5.6]]), neck = aaEll(16, 3.4, 5, 3.2);
  K.shape(aaAnd(body, aaNot(neck)), 'scrap', { n: 'cylx', bevel: 1.2, tex: rustT });   // 몸판
  K.line(16, 7, 16, 25, 'scrap', 4).line(16.8, 7, 16.8, 25, 'scrap', 2);   // 가운데 능선
  K.shape(aaAnd(body, aaPoly([[6, 8], [14.6, 7.2], [15.2, 15.2], [7, 16]])), 'rust', { n: 'flat', tx: -.3, ty: -.1, bevel: 1, tex: rustT });   // 덧댄 녹슨 판
  K.shape(aaAnd(body, aaPoly([[17.6, 15.2], [25.6, 14.6], [24, 23.4], [18.2, 24.4]])), 'iron', { n: 'flat', tx: .25, bevel: 1, lift: .05 });   // 덧댄 쇠판
  K.shape(aaPoly([[10.2, 18.6], [14.2, 18.2], [14.6, 22.2], [10.8, 22.6]]), 'brass', { n: 'flat', tx: -.1, bevel: .8, tex: rustT, lift: -.1 });   // 놋쇠 조각
  for (const [x, y] of [[8, 9.2], [13.6, 8.6], [14, 14], [8.6, 14.8], [18.8, 16.2], [24.4, 15.8], [23.2, 22], [19.4, 23.2], [11, 19.4], [13.4, 21.6]]) K.rivet(x, y);
  K.shape(aaPoly([[10.6, 25.8], [21.4, 25.8], [22, 29.4], [10, 29.4]]), 'leather', { n: 'cyly', bevel: 0, lift: -.1 });   // 아래 가죽 자락
  for (const x of [13.6, 18.4]) K.line(x, 26.2, x, 29.2, 'leather', 1);
  K.tube([[10.4, 3.8], [8.6, 6.2], [7.4, 9.2]], .9, 'linen', { ring: t => ((t * 6 | 0) % 2 ? -.4 : .1) });   // 밧줄 어깨끈
  K.shape(aaEll(24.4, 6.6, 5.2, 3.4), 'rust', { n: 'dome', bevel: 1, tex: rustT, lift: -.15 });   // 냄비 뚜껑 어깨받이: 테
  K.shape(aaEll(24.2, 6.2, 3.8, 2.3), 'rust', { n: 'dome', bevel: 0, tex: rustT, lift: .12 });   //   볼록한 가운데
  K.shape(aaEll(24.2, 5.6, 1.3, .9), 'scrap', { n: 'dome', bevel: 0, lift: .25 });   //   손잡이
  K.shape(aaAnd(neck, aaRect(0, 3.6, 32, 32)), 'dark', { n: 'flat', bevel: 0, edge: false });   // 목 구멍
};
AA_DRAW.arm_bt_w02 = K => {   // 고철 정강이받이: 짝이 안 맞는 쇳조각 정강이판을 밧줄로 묶고, 발은 헝겊 감은 가죽
  const rustT = (x, y) => (aaHash(x >> 1, y >> 1) > .76 ? -.35 : 0);
  const one = (cx, s, mat, lift, knee) => {
    K.shape(aaPoly([[cx - 2.8, 22], [cx + 2.8, 22], [cx + 3.6, 26], [cx + 5, 27.4], [cx + 5, 29.8], [cx - 4.6, 29.8], [cx - 4, 26]]), 'leather', { n: 'cylx', bevel: 0, lift: lift - .1,
      tex: (x, y) => ((y + (x >> 1)) % 3 === 0 ? -.4 : 0) });   // 헝겊 감은 발
    K.shape(aaPoly([[cx - 3.8, 8.6], [cx + 4, 8], [cx + 3.4, 22.6], [cx - 3, 23]]), mat, { n: 'cylx', bevel: 0, lift, tex: rustT });   // 정강이판 (조금 비뚤게)
    K.line(cx + s * .6, 9.4, cx + s * .2, 22, mat, 1);   // 이은 자리
    for (const y of [12.6, 18.6]) K.tube([[cx - 4.4, y + .6], [cx, y + .2], [cx + 4.4, y - .4]], .75, 'linen', { ring: t => ((t * 8 | 0) % 2 ? -.4 : .1), lift });   // 밧줄
    knee(cx);
    K.rivet(cx + s * 1.8, 10.4).rivet(cx - s * 1.6, 21);
  };
  one(9.6, -1, 'rust', -.08, cx => { K.shape(aaEll(cx, 5.8, 4.6, 3.8), 'scrap', { n: 'dome', bevel: 1, lift: -.2 }); K.shape(aaEll(cx - .2, 5.4, 3.2, 2.6), 'scrap', { n: 'dome', bevel: 0, lift: .1 }); K.line(cx - 2, 5, cx + .6, 6.6, 'scrap', 1); });   // 찌그러진 냄비 무릎
  one(22.4, 1, 'scrap', 0, cx => { K.shape(aaPoly([[cx - 4.6, 3], [cx + 4.2, 2.4], [cx + 4.8, 8.2], [cx - 4, 9]]), 'iron', { n: 'flat', tx: .15, ty: -.25, bevel: 1, lift: .02 }); K.rivet(cx - 2.6, 4.4).rivet(cx + 2.4, 4); });   // 네모 쇳조각 무릎
};
AA_DRAW.arm_ck_w02 = K => {   // 늪 순찰대 망토: 두건 달린 기름천 망토, 진흙 묻은 너덜한 자락, 목에 등불 걸쇠
  const fold = (x, y) => [Math.sin((x - 2) * .7 + y * .06) * .6, -.12, .8];
  const hem = x => 27.2 + [0, 1.8, .4, 2.2, .8, 1.6, 0, 2][(x >> 1) & 7];
  K.shape((x, y) => aaPoly([[10, 10], [22, 10], [25.6, 15], [28.4, 24], [28, 30], [4, 30], [3.6, 24], [6.4, 15]])(x, y) && y < hem(x), 'swamp', { n: fold, bevel: 1,
    tex: (x, y) => (y > 23 ? -.12 - (y - 23) * .07 : 0) + ((x * 7 + y * 3) % 23 === 0 ? .3 : 0) });   // 망토 (아래로 진흙, 기름 번들)
  for (let x = 4; x < 29; x++) for (let y = 22; y < 31; y++) if (K.has(x, y) && aaHash(x * 3, y) > .84) K.px(x, y, 'leather', y > 26 ? 1 : 2);   // 진흙 튄 자국
  K.shape(aaOr(aaAnd(aaEll(16, 10, 8.6, 8.2), aaRect(0, 0, 32, 12)), aaPoly([[7.4, 10], [24.6, 10], [23.2, 16.4], [16, 18.4], [8.8, 16.4]])), 'swamp', { n: (x, y) => { const u = (x - 16) / 9, v = (y - 10) / 9; return [u, v * .8, Math.sqrt(Math.max(.05, 1 - u * u - v * v * .6))]; }, bevel: 1.2, lift: .06 });   // 두건
  K.line(16, 2.4, 16, 5.6, 'swamp', 1);   // 두건 솔기
  K.shape(aaAnd(aaEll(16, 11.2, 4.8, 5.4), aaRect(0, 0, 32, 15.4)), 'dark', { n: 'flat', bevel: 0, edge: false });   // 두건 안
  K.line(9.8, 16.2, 13.6, 17.6, 'brass', 2).line(18.4, 17.6, 22.2, 16.2, 'brass', 2);   // 걸쇠 줄
  K.shape(aaPoly([[14.2, 16.2], [17.8, 16.2], [16, 14.6]]), 'brass', { n: 'flat', ty: -.4, bevel: 0 });   // 등불 지붕
  K.shape(aaRect(14.2, 16.4, 17.8, 21.4), 'brass', { n: 'flat', bevel: 0, lift: -.1 });   // 틀
  K.shape(aaRect(14.8, 17, 17.2, 20.6), 'ember', { n: 'dome', bevel: 0, lift: .15, edge: false });   // 불빛
  K.line(16, 17, 16, 20.6, 'brass', 2).px(16, 18.6, 'ember', 5);
  K.shape(aaRect(13.8, 21, 18.2, 22.2), 'brass', { n: 'cyly', bevel: 0 });   // 받침
};
AA_DRAW.acc_rg_w02 = K => {   // 고철 인장 반지: 녹슨 쇠고리에 육각 너트를 붙여 고블린 얼굴을 찍은 인장
  const cx = 16, cy = 19.4, H = 2.6, o = [8.2, 5], i = [6.2, 3.4];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'rust', { bevel: 0, lift: -.1, n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5];
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return a > .8 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; } });   // 고리
  for (let y = 12; y < 28; y++) for (let x = 6; x < 27; x++) if (K.has(x, y) && aaHash(x >> 1, y) > .7) K.px(x, y, 'scrap', aaHash(x, y) > .5 ? 3 : 2);   // 녹 사이로 보이는 쇠
  const hex = (r, yc) => aaPoly([0, 1, 2, 3, 4, 5].map(k => [16 + Math.cos(k * Math.PI / 3) * r, yc + Math.sin(k * Math.PI / 3) * r * .74]));
  K.shape(aaAnd(hex(8, 12.8), aaRect(0, 10, 32, 32)), 'iron', { n: (x, y) => [x < 12 ? -.7 : x > 20 ? .7 : 0, .35, .6], bevel: 0, lift: -.05 });   // 너트 옆면 (모서리마다 다른 면)
  K.line(11.8, 13.4, 11.8, 17.2, 'iron', 1).line(20.2, 13.4, 20.2, 17.2, 'iron', 1);
  K.shape(hex(8, 10.4), 'iron', { n: 'flat', ty: -.3, bevel: 1.2, lift: .22 });   // 너트 윗면
  K.shape(aaEll(16, 10.4, 4.6, 3.4), 'iron', { n: 'flat', ty: .3, bevel: 0, lift: .02 });   // 찍힌 면
  for (const [x, y, k] of [[14, 9, 0], [18, 9, 0], [13, 11, 1], [14, 11.8, 0], [15, 11, 1], [16, 11.8, 0], [17, 11, 1], [18, 11.8, 0], [19, 11, 1], [12, 8, 1], [20, 8, 1]]) K.px(x, y, 'iron', k);   // 고블린 얼굴 (눈·이빨·귀)
  for (const [x, y] of [[14, 10], [18, 10]]) K.px(x, y, 'iron', 5);
  K.px(10, 8, 'iron', 5).px(11, 7.4, 'iron', 5);
};
AA_DRAW.acc_nk_w02 = K => {   // 늪 순찰대 훈장: 청록 띠 가운데 놋쇠 줄, 둥근 놋쇠 메달에 갈대 셋
  K.shape(aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 10], [16, 14.2], [10.4, 10]]), 'teal', { n: (x, y) => [x < 16 ? -.25 : .25, 0, 1], bevel: 0, tex: (x, y) => (x === 11 || x === 20 ? -.3 : 0) });   // 띠
  K.shape(aaAnd(aaRect(14.6, 1.6, 17.4, 14), aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 10], [16, 14.2], [10.4, 10]])), 'brass', { n: 'cylx', bevel: 0, lift: -.1, edge: false });   // 가운데 줄
  K.shape(aaAnd(aaEll(16, 15.2, 2, 1.7), aaNot(aaEll(16, 15.2, .9, .7))), 'brass', { n: 'dome', bevel: 0 });   // 고리
  K.shape(aaEll(16, 22.6, 6.8, 6.8), 'brass', { n: 'dome', bevel: 1.6 });   // 메달
  K.shape(aaEll(16, 22.6, 4.6, 4.6), 'brass', { n: 'dome', bevel: 0, lift: -.32 });   // 오목한 안쪽
  for (const [x, top, lean] of [[14, 19, -.3], [16, 18, 0], [18, 19.4, .3]]) { K.line(x, 26.4, x + lean * 2, top + 2, 'brass', 4); K.px(x + lean * 2, top + 1, 'brass', 1); K.px(x + lean * 2, top, 'brass', 1); K.px(x + lean * 2 + 1, top + 1, 'brass', 5); }   // 갈대
  K.line(13, 26.6, 19, 26.6, 'brass', 1);
};
AA_DRAW.acc_rl_w02 = K => {   // 늪 괴물 엄니: 초승달처럼 휜 굵은 엄니, 밑동은 물때·이끼, 가죽 끈 감고 청록 구슬
  const path = [[3.6, 22], [11, 27], [19, 25.4], [24.8, 18.6], [27, 9.4], [26, 3.6]], r = t => 4.8 * Math.pow(1 - t, .8) + .45;
  const along = (x, y) => (x - 3.6) * .83 + (y - 22) * .56, across = (x, y) => -(x - 3.6) * .56 + (y - 22) * .83;
  const jag = (x, y) => 2.4 + [0, .8, .2, 1.1, .4, .9, 0, .6][Math.floor(across(x, y) + 8) & 7];
  K.tube(path, r, 'bone', { cut: (x, y) => along(x, y) > jag(x, y), ring: t => (t < .32 ? -.2 : 0) + (t > .85 ? .1 : 0), lift: .06 });
  for (let y = 14; y < 32; y++) for (let x = 0; x < 20; x++) { const d = along(x + .5, y + .5) - jag(x + .5, y + .5); if (K.has(x, y) && d < 1) K.px(x, y, 'horn', d < .5 ? 2 : 3); }   // 뿌리 쪽 끊긴 자리
  for (let y = 16; y < 32; y++) for (let x = 0; x < 20; x++) if (K.has(x, y) && (x < 10 || y > 27) && along(x + .5, y + .5) - jag(x + .5, y + .5) > 1 && aaHash(x, y) > .55) K.px(x, y, 'moss', aaHash(y, x) > .5 ? 2 : 3);   // 물때
  for (const t of [9.4, 11.2]) K.tube([[t, 22.4], [t + .6, 25.4], [t + 1, 28.6]], .8, 'leather', { lift: .05 });   // 감은 가죽 끈
  K.tube([[11.4, 28.4], [11, 30.2]], .5, 'leather', {});
  K.shape(aaEll(10.6, 30.6, 1.4, 1.2), 'teal', { n: 'dome', bevel: 0, shine: .8 });   // 구슬
};

// ── 전사 · 협곡 구간 (협곡·모래·해적) ──
const aaScale = (x, y) => { const r = Math.floor(y / 3), u = (x + (r & 1 ? 2 : 0)) & 3, v = y - r * 3;   // 비늘: 아래가 둥근 비늘이 엇갈려 겹침
  return v === 0 ? (u === 0 ? -.55 : u === 3 ? .05 : .25) : v === 1 ? (u === 0 ? -.4 : 0) : (u === 0 || u === 3 ? -.6 : -.28); };
const aaShell = { shine: 1, sharp: 7 };   // 껍질 반짝임
AA_DRAW.arm_hd_n05 = K => {   // 협곡 반투구: 붉은 쇠 머리덮개, 이마 테와 볏, 붉은 천을 둘러 한쪽으로 늘어뜨림, 가죽 턱끈
  K.tube([[7.4, 16.6], [8.6, 22], [12, 25.4], [16, 26.2], [20, 25.4], [23.4, 22], [24.6, 16.6]], .6, 'leather', { lift: -.1 });   // 턱끈
  K.shape(aaRect(21.6, 21.4, 24, 23.4), 'brass', { n: 'flat', bevel: 0 }).px(22.8, 22.4, 'brass', 1);
  K.shape(aaAnd(aaEll(16, 16.6, 9.8, 3.2), aaRect(0, 16, 32, 32)), 'dark', { n: 'flat', bevel: 0, edge: false });   // 안쪽
  K.shape(aaAnd(aaEll(16, 15.4, 10, 11.4), aaRect(0, 0, 32, 15.6)), 'copper', { n: 'dome', bevel: 1.5 });   // 머리 덮개
  K.shape(aaAnd(aaEll(16, 15.4, 10.6, 11.4), aaRect(0, 12.6, 32, 16.8)), 'copper', { n: 'cyly', bevel: 0, lift: .06 });   // 이마 테
  K.shape(aaAnd(aaRect(14.8, 3, 17.2, 12.6), aaEll(16, 15.4, 10, 11.6)), 'copper', { n: 'cylx', bevel: 0, lift: .3 });   // 볏
  for (const x of [8, 12, 20, 24]) K.rivet(x, 14.6, 'copper');
  K.tube([[4.8, 14.6], [9, 16.8], [16, 17.6], [23, 16.8], [27.2, 14.6]], 1.3, 'crimson', { ring: t => ((t * 14 | 0) % 2 ? -.2 : .05), t1: .82 });   // 두른 천
  K.tube([[25.6, 15.8], [27.6, 19.6], [26.6, 24], [27.8, 28.4]], [1.8, 1.1], 'crimson', { ring: t => (t > .88 ? -.3 : (t * 9 | 0) % 2 ? -.12 : 0) });   // 늘어진 끝
  for (const x of [26.6, 27.8, 29]) K.px(x, 29.6, 'crimson', 2);
};
AA_DRAW.arm_hd_003 = K => {   // 갑충 투구: 바위 갑충 머리 껍질, 가운데 뿔, 눈 틈, 큰턱처럼 굽은 볼 가리개
  for (const s of [-1, 1]) {   // 큰턱 볼 가리개
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(5), 17], [X(10.6), 16], [X(11.4), 21], [X(9.6), 26], [X(6.4), 28.6], [X(4.2), 28], [X(6.6), 25], [X(6.4), 21]]), 'chitin', Object.assign({ n: 'cylx', bevel: 1, lift: s > 0 ? -.1 : 0 }, aaShell));
  }
  K.shape(aaAnd(aaEll(16, 17.4, 11, 12.6), aaRect(0, 0, 32, 21)), 'chitin', Object.assign({ n: 'dome', bevel: 1.5, tex: (x, y) => (y === 9 || y === 13 ? -.35 : 0) }, aaShell));   // 머리 껍질
  K.line(16, 6, 16, 20, 'chitin', 0).line(17, 6, 17, 20, 'chitin', 3);   // 가운데 이음
  K.tube([[16.2, 12], [15, 6.6], [15.8, 2.4], [19, .4], [22.6, 1.2]], [3, .6], 'chitin', Object.assign({ ring: t => (t < .15 ? -.1 : t > .8 ? -.2 : .05) + (t > .2 && t < .6 && Math.sin(t * 46) > .7 ? -.25 : 0), lift: .7, edge: true }, aaShell));   // 큰 장수풍뎅이 뿔 (12/10 더 크게)
  K.tube([[15.4, 6.8], [12.4, 5.6], [11.2, 3.4]], [1.2, .4], 'chitin', Object.assign({ lift: .5 }, aaShell));   // 뿔 곁가지
  for (const s of [-1, 1]) { K.shape(aaPoly([[16 + s * 3.6, 17.4], [16 + s * 9.4, 16.6], [16 + s * 9, 18.6], [16 + s * 4, 19]]), 'dark', { n: 'flat', bevel: 0, edge: false }); }   // 눈 틈
  K.px(10, 7, 'chitin', 5).px(11, 6, 'chitin', 5);
};
AA_DRAW.arm_ch_n05 = K => {   // 협곡 비늘갑옷: 붉은 쇠 비늘을 겹쳐 단 갑옷, 가죽 깃·어깨, 붉은 허리 천
  K.shape(aaRect(7, 25.4, 25, 29.6), 'leather', { n: 'cylx', bevel: 0, lift: -.25 });   // 아래 가죽 자락
  for (const x of [11, 16, 21]) K.line(x, 26, x, 29.4, 'leather', 1);
  for (const s of [-1, 1]) {   // 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(7), 6], [X(11), 6.4], [X(14.6), 12.6], [X(13.4), 17.2], [X(9.4), 17.2], [X(7), 13]]), 'copper', { n: 'cylx', bevel: 1, tex: aaScale, lift: s > 0 ? -.2 : -.08, shine: .3 });
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24.4, 7], [24.4, 25.6], [7.6, 25.6], [7.6, 7]]), 'copper', { n: 'cylx', bevel: 1, tex: aaScale, lift: -.08, shine: .3 });   // 몸통
  for (const s of [-1, 1]) K.shape(aaEll(16 + s * 9.4, 6.8, 3.8, 2.6), 'leather', { n: 'dome', bevel: 0, lift: .05 });   // 가죽 어깨
  K.shape(aaAnd(aaEll(16, 5.2, 6, 2.8), aaNot(aaEll(16, 4.8, 3.6, 1.5))), 'leather', { n: 'cyly', bevel: 0, lift: .1 });   // 깃
  K.shape(aaEll(16, 4.8, 3.6, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaRect(7.6, 18.6, 24.4, 21.8), 'crimson', { n: 'cyly', bevel: 0, tex: (x, y) => ((x + y) % 4 === 0 ? -.25 : 0) });   // 허리 천
  K.tube([[19.6, 21], [20.6, 24.4], [19.8, 27.6]], [1.2, .9], 'crimson', { lift: -.05 });   // 매듭 끝
  K.shape(aaEll(19.4, 20.2, 1.6, 1.4), 'crimson', { n: 'dome', bevel: 0, lift: .1 });
};
AA_DRAW.arm_gl_w03 = K => {   // 갑충 껍질 건틀릿: 가죽 손가락에 껍질 마디, 반들한 껍질 손등, 마디진 껍질 손목
  const seg = t => (Math.abs(t - .38) < .06 || Math.abs(t - .7) < .06 ? -.7 : 0);
  K.tube([[10.4, 12], [10, 7.5], [10.2, 4.6]], 1.35, 'chitin', Object.assign({ ring: seg, lift: -.06 }, aaShell));
  K.tube([[13.4, 11], [13.4, 5.5], [13.5, 2.6]], 1.4, 'chitin', Object.assign({ ring: seg }, aaShell));
  K.tube([[16.6, 11], [16.8, 5.5], [17, 3]], 1.4, 'chitin', Object.assign({ ring: seg }, aaShell));
  K.tube([[19.6, 12], [20, 8], [20.4, 5.6]], 1.3, 'chitin', Object.assign({ ring: seg, lift: -.08 }, aaShell));
  K.tube([[9.6, 17.6], [6.6, 14.6], [5, 11]], [1.7, 1.3], 'chitin', Object.assign({ ring: t => (Math.abs(t - .5) < .07 ? -.7 : 0) }, aaShell));   // 엄지
  K.shape(aaPoly([[8.4, 11], [21.8, 11], [21.6, 18.8], [16, 20.4], [9, 18.8]]), 'chitin', Object.assign({ n: 'dome', bevel: 1.5 }, aaShell));   // 손등 껍질
  K.line(16, 11.6, 16, 19.6, 'chitin', 0).line(15, 12, 15, 18, 'chitin', 4);   // 가운데 이음
  K.shape(aaRect(9.6, 18.6, 21.2, 20.8), 'leather', { n: 'cylx', bevel: 0, lift: -.15 });   // 손목 가죽
  const cuff = aaPoly([[9.4, 20.4], [21.6, 20.4], [25.4, 29], [5.6, 29]]);
  K.shape(cuff, 'chitin', Object.assign({ n: 'cylx', bevel: 1, tex: (x, y) => ((y - 20) % 3 === 2 ? -.55 : (y - 20) % 3 === 0 ? .15 : 0) }, aaShell));   // 마디진 손목
};
AA_DRAW.arm_bt_w03 = K => {   // 비늘 철장화 (두 짝): 붉은 쇠 비늘 정강이, 쇠 무릎 덮개, 쇠 발끝, 가죽 끈
  const one = (cx, s, lift) => {
    K.shape(aaPoly([[cx - 4, 7.6], [cx + 4, 7.6], [cx + 3.4, 22.4], [cx - 3.4, 22.4]]), 'copper', { n: 'cylx', bevel: 0, lift: lift - .08, tex: aaScale, shine: .3 });   // 비늘 정강이
    for (const y of [11.6, 19]) K.shape(aaAnd(aaRect(cx - 5, y, cx + 5, y + 1.4), aaPoly([[cx - 4, 7.6], [cx + 4, 7.6], [cx + 3.4, 22.4], [cx - 3.4, 22.4]])), 'leather', { n: 'cylx', bevel: 0, lift });   // 끈
    K.shape(aaPoly([[cx - 3.6, 21.8], [cx + 3.6, 21.8], [cx + 4.2, 25], [cx + 5.2, 26.4], [cx + 5.2, 29], [cx - 5.2, 29], [cx - 4.8, 25.6]]), 'leather', { n: 'cylx', bevel: 0, lift: lift - .1 });   // 발
    K.shape(aaPoly([[cx - 4.8, 25.2], [cx + 4.6, 25.2], [cx + 5.4, 27], [cx + 5.4, 29], [cx - 5.4, 29], [cx - 5.4, 27]]), 'iron', { n: 'dome', bevel: 1, lift });   // 쇠 발끝
    K.shape(aaRect(cx - 5.6, 29, cx + 5.6, 30.2), 'leather', { n: 'flat', bevel: 0, lift: lift - .35 });   // 바닥
    K.shape(aaEll(cx, 5.8, 4.4, 3.6), 'iron', { n: 'dome', bevel: 1, lift: lift + .04 });   // 무릎 덮개
    K.rivet(cx - 2, 5.4).rivet(cx + 2, 5.4);
  };
  one(9.6, -1, -.08);
  one(22.4, 1, 0);
};
AA_DRAW.arm_ck_w03 = K => {   // 사냥선 문장 망토: 남색 망토, 크림빛 네모 깃에 남색 줄, 등에 닻 문장
  const fold = (x, y) => [Math.sin((x - 3) * .62 + y * .05) * .6, -.1, .8];
  K.shape(aaPoly([[8.4, 4.6], [23.6, 4.6], [26, 9], [28.4, 27], [24, 29.4], [16, 28.4], [8, 29.4], [3.6, 27], [6, 9]]), 'navy', { n: fold, bevel: 1, tex: (x, y) => (y > 26 && ((x + y) & 1) ? -.1 : 0) });   // 망토
  const col = aaPoly([[7.6, 3.6], [24.4, 3.6], [25.2, 10.8], [6.8, 10.8]]);
  K.shape(col, 'linen', { n: 'flat', ty: -.15, bevel: .8, lift: .1 });   // 네모 깃
  K.shape(aaAnd(col, aaNot(aaPoly([[9, 3.6], [23, 3.6], [23.6, 9.4], [8.4, 9.4]]))), 'navy', { n: 'flat', bevel: 0, lift: .25, edge: false });   // 깃 줄
  K.shape(aaPoly([[10.2, 3.6], [21.8, 3.6], [22.3, 8.4], [9.7, 8.4]]), 'linen', { n: 'flat', ty: -.15, bevel: 0, lift: .1, edge: false });
  const A = 'linen';   // 닻
  K.line(16, 14.4, 16, 25, A, 4).line(17, 14.4, 17, 25, A, 2);
  K.line(13.4, 16.6, 19.6, 16.6, A, 4);
  K.shape(aaAnd(aaEll(16.5, 13.4, 1.6, 1.4), aaNot(aaEll(16.5, 13.4, .6, .5))), A, { n: 'flat', bevel: 0, lift: .3, edge: false });
  K.line(11.6, 21.6, 13, 24.4, A, 3).line(13, 24.4, 16, 25.6, A, 4).line(17, 25.6, 20, 24.4, A, 4).line(20, 24.4, 21.4, 21.6, A, 3);
  K.px(11.2, 20.8, A, 4).px(21.8, 20.8, A, 4);
};
AA_DRAW.acc_rg_w03 = K => {   // 갑충 껍질 반지: 반들한 껍질 고리, 날개덮개처럼 갈라진 껍질 알
  const cx = 16, cy = 19.4, H = 2.4, o = [8, 4.8], i = [6.2, 3.4];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'chitin', Object.assign({ bevel: 0, n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5];
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return a > .8 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; } }, aaShell));   // 고리
  K.shape(aaEll(16, 14.4, 6, 2.6), 'chitin', { n: 'flat', bevel: 0, lift: -.4 });   // 받침
  K.shape(aaEll(16, 10.8, 5.8, 5.2), 'redshell', Object.assign({ n: 'dome', bevel: 1.2 }, aaShell));   // 껍질 알
  K.line(16, 6, 16, 15.6, 'redshell', 0).line(17, 6.4, 17, 15, 'redshell', 4);   // 날개덮개 갈라짐
  for (const [x, y] of [[13, 12], [19, 9], [20, 13]]) K.px(x, y, 'redshell', 1);   // 점
};
AA_DRAW.acc_nk_w03 = K => {   // 사냥선 선원 훈장: 남색 띠에 크림 줄 둘, 놋쇠 키 바퀴
  K.shape(aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 9.6], [16, 13.6], [10.4, 9.6]]), 'navy', { n: (x, y) => [x < 16 ? -.25 : .25, 0, 1], bevel: 0, lift: .1 });   // 띠
  for (const x of [12.6, 18.4]) K.shape(aaAnd(aaRect(x, 1.6, x + 1, 13), aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 9.6], [16, 13.6], [10.4, 9.6]])), 'linen', { n: 'flat', bevel: 0, lift: .2, edge: false });
  K.shape(aaAnd(aaEll(16, 14.6, 1.8, 1.6), aaNot(aaEll(16, 14.6, .8, .6))), 'brass', { n: 'dome', bevel: 0 });   // 고리
  const C = [16, 22.6];
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, c = Math.cos(a), s = Math.sin(a);   // 살과 손잡이
    K.line(C[0] + c * 1.6, C[1] + s * 1.6, C[0] + c * 7, C[1] + s * 7, 'brass', k < 4 ? 2 : 3);
    K.shape(aaEll(C[0] + c * 7.8, C[1] + s * 7.8, .9, .9), 'brass', { n: 'dome', bevel: 0, lift: -.1 }); }
  K.shape(aaAnd(aaEll(C[0], C[1], 5.8, 5.8), aaNot(aaEll(C[0], C[1], 3.8, 3.8))), 'brass', { n: 'dome', bevel: .8, lift: .1 });   // 테
  K.shape(aaEll(C[0], C[1], 1.8, 1.8), 'brass', { n: 'dome', bevel: 0, lift: .1 });   // 가운데
};
AA_DRAW.acc_rl_w03 = K => {   // 붉은등 껍질 조각: 반들한 붉은 등껍질이 깨진 조각(밑으로 두께가 보임), 마디 줄, 틈에 불씨
  const pts = [[4.6, 10.4], [11.4, 5], [21.6, 4.4], [27.6, 9.6], [27.2, 15.4], [24, 17.6], [25, 21.2], [20, 24.6], [16.4, 22.6], [11, 25.4], [6.8, 21], [7.6, 16.6], [4.2, 14.6]];
  const top = aaPoly(pts), side = aaPoly(pts.map(([x, y]) => [x, y + 3.2]));
  K.shape(aaAnd(side, aaNot(top)), 'horn', { n: 'flat', ty: .4, bevel: 0, lift: .05, tex: (x, y) => (y & 1 ? -.3 : .1) });   // 깨진 두께 (겹진 속)
  K.shape(top, 'redshell', Object.assign({ n: (x, y) => { const u = (x - 16) / 13, v = (y - 13) / 13; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.2,
    tex: (x, y) => { const d = Math.hypot(x - 16, (y - 30) * 1.1); return Math.abs(d - 19) < .6 || Math.abs(d - 24) < .6 ? -.45 : 0; } }, aaShell));   // 등껍질 · 마디 줄
  for (const [x, y] of [[11, 9], [12, 9], [20, 8], [21, 8], [9, 15], [22, 13]]) K.px(x, y, 'redshell', 1);   // 검붉은 점
  K.line(14, 5.4, 15.4, 9.6, 'redshell', 0).line(15.4, 9.6, 13.6, 14, 'redshell', 0).line(13.6, 14, 14.6, 17.4, 'redshell', 0);   // 금
  K.px(15, 8.6, 'ember', 4).px(14.2, 12.6, 'ember', 3).px(14, 15.6, 'ember', 2);
};

// ── 전사 · 성채 구간 (성채·서리): 은빛 판금에 금 테, 뿔·왕관·번개 장식 ──
AA_DRAW.arm_hd_n07 = K => {   // 성채 기사 투구: 금 테 두른 통투구, 십자 눈 틈과 숨구멍, 양옆으로 휜 큰 뿔
  for (const s of [-1, 1]) {   // 뿔
    const X = x => 16 + s * x;
    K.tube([[X(7.6), 11.6], [X(11.8), 9.6], [X(14), 5.6], [X(13.4), 1.8]], t => 2.4 * (1 - t) + .45, 'bone', { ring: t => (t < .55 && Math.sin(t * 40) > .55 ? -.4 : 0) + (t > .72 ? -.25 : 0), lift: s > 0 ? -.08 : .04 });
    K.tube([[X(14), 5.6], [X(13.4), 1.8]], t => .9 * (1 - t) + .4, 'horn', { edge: false, lift: s > 0 ? -.1 : 0 });   // 뿔 끝
  }
  K.shape(aaPoly([[8, 7], [24, 7], [25, 9.4], [25, 26], [23.4, 28.4], [8.6, 28.4], [7, 26], [7, 9.4]]), 'steel', { n: 'cylx', bevel: 1.4 });   // 통
  K.shape(aaAnd(aaEll(16, 7.6, 8.8, 3.4), aaRect(0, 0, 32, 8.4)), 'steel', { n: 'dome', bevel: 0, lift: .15 });   // 윗판
  K.shape(aaRect(14.8, 4.6, 17.2, 28), 'brass', { n: 'cylx', bevel: 0 });   // 가운데 금 테
  K.shape(aaRect(7.2, 13, 24.8, 14.6), 'brass', { n: 'cyly', bevel: 0 });   // 이마 금 테
  K.shape(aaRect(7.2, 26.4, 24.8, 28.2), 'brass', { n: 'cyly', bevel: 0, lift: -.1 });   // 아래 금 테
  K.shape(aaRect(8.6, 15.6, 14.4, 17.2), 'dark', { n: 'flat', bevel: 0, edge: false }).shape(aaRect(17.6, 15.6, 23.4, 17.2), 'dark', { n: 'flat', bevel: 0, edge: false });   // 눈 틈
  for (let y = 20; y <= 24; y += 2) for (let x = 19; x <= 23; x += 2) K.px(x + (y % 4 ? 1 : 0), y, 'dark', 1);   // 숨구멍
  for (const x of [9, 12, 20, 23]) K.rivet(x, 27.4, 'brass');
  K.px(16, 13.8, 'crimson', 4).px(16, 14.4, 'crimson', 2);   // 이마 보석
};
AA_DRAW.arm_ch_n07 = K => {   // 성채 판금 흉갑: 가운데 능선, 금 테 목둘레, 겹친 어깨받이에 뿔 가시, 금 왕관 문장, 겹친 허리판
  for (let k = 0; k < 3; k++) K.shape(aaPoly([[10.6 - k * .6, 23 + k * 2.2], [21.4 + k * .6, 23 + k * 2.2], [21.8 + k * .6, 25.4 + k * 2.2], [10.2 - k * .6, 25.4 + k * 2.2]]), 'steel', { n: 'cyly', bevel: 0, lift: -.06 * k });   // 허리판
  K.shape(aaPoly([[10, 5], [22, 5], [24, 8], [24.6, 15], [23, 22], [20, 24.6], [12, 24.6], [9, 22], [7.4, 15], [8, 8]]), 'steel', { n: (x, y) => { const u = (x - 16) / 9.6, v = (y - 13) / 16; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.5 });   // 가슴판
  K.line(16, 8.4, 16, 23.4, 'steel', 5).line(17, 8.4, 17, 23.4, 'steel', 2);   // 능선
  K.tube([[9.6, 5.2], [12.6, 7.4], [16, 8], [19.4, 7.4], [22.4, 5.2]], .8, 'brass', {});   // 목둘레 금 테
  for (const s of [-1, 1]) {
    K.tube([[16 + s * 9.8, 7], [16 + s * 11.4, 3.4], [16 + s * 14.2, .8]], [2.1, .3], 'steel', { lift: .18, ring: t => (t > .7 ? .1 : 0) });   // 뿔 가시 (크게)
    for (let k = 1; k >= 0; k--) {   // 어깨받이 두 겹
      const e = aaEll(16 + s * (10.2 + k * .6), 8 + k * 2.6, 4.6 - k * .6, 3.2);
      K.shape(e, 'steel', { n: 'dome', bevel: 1, lift: -.06 * k + (s > 0 ? -.1 : 0) });
      K.shape(aaAnd(e, aaNot(aaEll(16 + s * (10.2 + k * .6), 7.4 + k * 2.6, 4.6 - k * .6, 3.2))), 'brass', { n: 'dome', bevel: 0, lift: -.1, edge: false });   // 아래 금 테
    }
  }
  K.shape(aaPoly([[12.8, 17], [19.2, 17], [19.6, 12], [18, 13.8], [16, 11.2], [14, 13.8], [12.4, 12]]), 'brass', { n: 'flat', bevel: .6 });   // 왕관 문장
  K.px(16, 15, 'crimson', 4).px(13.6, 15, 'navy', 4).px(18.4, 15, 'navy', 4);
};
AA_DRAW.arm_ch_005 = K => {   // 번개 막이 사슬갑옷: 긴 사슬옷, 판금 목가리개, 어깨에 번개 받는 구리 막대와 불꽃, 가슴에 금 번개 원판
  K.shape(aaRect(7.4, 25, 24.6, 29.6), 'iron', { n: 'cylx', bevel: 0, tex: aaMail, lift: -.15 });   // 아랫자락
  for (let x = 8; x <= 24; x += 2) K.dark(x, 29, 0);
  for (const s of [-1, 1]) {
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(7), 6], [X(11), 6.5], [X(14.8), 13], [X(14), 21.6], [X(10.6), 21.6], [X(10), 14], [X(7), 12]]), 'iron', { n: 'cylx', bevel: 1, tex: aaMail, lift: s > 0 ? -.12 : 0 });   // 긴 소매
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24.6, 7], [24.6, 25.6], [7.4, 25.6], [7.4, 7]]), 'iron', { n: 'cylx', bevel: 1, tex: aaMail });   // 몸통
  K.shape(aaAnd(aaEll(16, 5.4, 7.4, 4), aaNot(aaEll(16, 4.4, 3.6, 1.8))), 'steel', { n: 'dome', bevel: 1 });   // 목가리개
  K.shape(aaEll(16, 4.4, 3.6, 1.8), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const s of [-1, 1]) {   // 구리 막대
    K.tube([[16 + s * 8.6, 6.6], [16 + s * 10.6, 2.2]], .7, 'copper', {});
    K.shape(aaEll(16 + s * 10.8, 1.8, 1.1, 1.1), 'copper', { n: 'dome', bevel: 0, lift: .2 });
    K.line(16 + s * 12, 1.2, 16 + s * 13.4, 2.6, 'sky', 5).line(16 + s * 13.4, 2.6, 16 + s * 12.6, 3.4, 'sky', 4).line(16 + s * 12.6, 3.4, 16 + s * 14.4, 5.4, 'sky', 5);   // 튀는 번개
    K.px(16 + s * 9.4, .8, 'sky', 4).px(16 + s * 9, 2.6, 'sky', 3);
  }
  K.shape(aaEll(16, 15, 4.4, 4.4), 'navy', { n: 'dome', bevel: 1, lift: .1 });   // 가슴 원판
  K.shape(aaAnd(aaEll(16, 15, 4.4, 4.4), aaNot(aaEll(16, 15, 3.4, 3.4))), 'brass', { n: 'dome', bevel: 0 });
  K.line(17, 11.8, 15, 15, 'brass', 5).line(15, 15, 17.4, 15, 'brass', 5).line(17.4, 15, 15.2, 18.4, 'brass', 4);   // 번개
};
AA_DRAW.arm_gl_n07 = K => {   // 기사 건틀릿: 마디 판 손가락, 마디마다 가시, 금 테 손목 덮개에 왕관
  const seg = t => (Math.abs(t - .36) < .045 || Math.abs(t - .68) < .045 ? -.75 : t > .9 ? .1 : 0);
  K.tube([[10.4, 12], [10, 7.5], [10.2, 4.6]], 1.35, 'steel', { ring: seg, lift: -.06 });
  K.tube([[13.4, 11], [13.4, 5.5], [13.5, 2.6]], 1.4, 'steel', { ring: seg });
  K.tube([[16.6, 11], [16.8, 5.5], [17, 3]], 1.4, 'steel', { ring: seg });
  K.tube([[19.6, 12], [20, 8], [20.4, 5.6]], 1.3, 'steel', { ring: seg, lift: -.08 });
  K.tube([[9.6, 17.6], [6.6, 14.6], [5, 11]], [1.7, 1.3], 'steel', { ring: t => (Math.abs(t - .5) < .06 ? -.75 : 0) });
  K.shape(aaPoly([[8.6, 11.6], [21.6, 11.6], [21.4, 18.6], [16, 20], [9.2, 18.6]]), 'steel', { n: 'dome', bevel: 1.5 });   // 손등판
  for (const x of [10.4, 13.4, 16.6, 19.6]) K.shape(aaPoly([[x - 1.2, 12.6], [x + 1.2, 12.6], [x, 9.6]]), 'steel', { n: 'flat', ty: -.5, bevel: 0, lift: .25 });   // 마디 가시
  K.shape(aaPoly([[10, 18.6], [21, 18.6], [21.4, 21.4], [9.6, 21.4]]), 'steel', { n: 'cylx', bevel: 0, lift: -.12 });
  K.shape(aaPoly([[9.6, 21], [21.4, 21], [26, 28.6], [5, 28.6]]), 'steel', { n: 'cylx', bevel: 1 });   // 손목 덮개
  K.shape(aaPoly([[5.2, 27], [25.8, 27], [26.4, 29.6], [4.6, 29.6]]), 'brass', { n: 'cyly', bevel: 0 });
  K.shape(aaPoly([[12.8, 25.4], [19.2, 25.4], [19.4, 22.2], [17.8, 23.6], [16, 21.6], [14.2, 23.6], [12.6, 22.2]]), 'brass', { n: 'flat', bevel: 0, lift: .05 });   // 왕관
  K.rivet(15.5, 15).rivet(10, 23).rivet(22, 23);
};
AA_DRAW.arm_bt_n07 = K => {   // 기사 철장화 (두 짝): 골 진 날개 무릎 덮개, 금 테, 겹판 발등과 바깥으로 뾰족한 발끝
  const one = (cx, s, lift) => {
    K.shape(aaPoly([[cx + s * 1.6, 3], [cx + s * 6.8, 1.8], [cx + s * 7.4, 5.4], [cx + s * 5.8, 9.4], [cx + s * 1.6, 9]]), 'steel', { n: 'flat', tx: s * .45, bevel: 0, lift: lift - .12 });   // 무릎 날개
    for (const k of [0, 1, 2]) K.line(cx + s * 2.4, 3.6 + k * 2, cx + s * 6.2, 2.8 + k * 2.2, 'steel', 1);   // 날개 골
    K.shape(aaPoly([[cx - 3.6, 8], [cx + 3.6, 8], [cx + 3.1, 21.4], [cx - 3.1, 21.4]]), 'steel', { n: 'cylx', bevel: 0, lift });   // 정강이
    K.line(cx - .6, 10, cx - .4, 20.4, 'steel', 5).line(cx + .4, 10, cx + .5, 20.4, 'steel', 2);
    K.shape(aaRect(cx - 3.4, 20.6, cx + 3.4, 22.2), 'brass', { n: 'cyly', bevel: 0, lift });   // 발목 금 테
    K.shape(aaPoly([[cx - 3.4, 22], [cx + 3.4, 22], [cx + 4, 26.6], [cx + s * 10.4, 28.8], [cx + s * 10.4 - s * .4, 29.6], [cx - s * 4.4, 29.6], [cx - s * 4.2, 26.6]].map(p => p)), 'steel', { n: 'cylx', bevel: 0, lift: lift - .04,
      tex: (x, y) => (y === 24 || y === 26 ? -.5 : 0) });   // 겹판 발등과 뾰족한 발끝
    K.shape(aaRect(cx - 4.6, 29.4, cx + 4.6, 30.4), 'leather', { n: 'flat', bevel: 0, lift: lift - .35 });
    K.shape(aaEll(cx, 5.6, 4.2, 3.8), 'steel', { n: 'dome', bevel: 1, lift: lift + .04 });   // 무릎 덮개
    K.shape(aaAnd(aaEll(cx, 5.6, 4.2, 3.8), aaRect(0, 7.6, 32, 32)), 'brass', { n: 'dome', bevel: 0, lift: lift - .05 });   // 아래 금 테
    K.line(cx - 1.2, 3.2, cx - 1.2, 6, 'steel', 5);
  };
  one(9.4, -1, -.08);
  one(22.6, 1, 0);
};
AA_DRAW.arm_ck_n09 = K => {   // 기사단 망토: 금 테 두른 남색 망토, 흰 담비털 깃, 등에 왕관 얹은 금 방패
  const fold = (x, y) => [Math.sin((x - 3) * .62 + y * .05) * .6, -.1, .8];
  const cape = aaPoly([[8.4, 5], [23.6, 5], [26.4, 9], [29, 28.4], [16, 30], [3, 28.4], [5.6, 9]]);
  K.shape(cape, 'navy', { n: fold, bevel: 1 });
  K.shape(aaAnd(cape, aaNot(aaPoly([[8.4, 3], [23.6, 3], [25.6, 9], [27.6, 27.4], [16, 28.8], [4.4, 27.4], [6.4, 9]]))), 'brass', { n: fold, bevel: 0, lift: .05, edge: false });   // 금 테
  K.shape(aaAnd(aaEll(16, 5.6, 10.6, 4), aaRect(0, 0, 32, 8.6)), 'snow', { n: 'cyly', bevel: 0, lift: .1 });   // 담비털 깃
  for (const [x, y] of [[9, 5], [13, 7], [16, 4], [20, 6], [23, 4], [11, 3]]) K.px(x, y, 'dark', 2);   // 담비털 점
  K.shape(aaPoly([[11.4, 12.6], [20.6, 12.6], [20.6, 18], [16, 23], [11.4, 18]]), 'brass', { n: 'flat', bevel: 1 });   // 방패
  K.shape(aaPoly([[12.6, 13.8], [19.4, 13.8], [19.4, 17.6], [16, 21.4], [12.6, 17.6]]), 'navy', { n: 'flat', bevel: 0, lift: -.2, edge: false });
  K.line(16, 14.6, 16, 19.6, 'brass', 4).line(13.8, 16.4, 18.2, 16.4, 'brass', 3);   // 십자
  K.shape(aaPoly([[13, 12.2], [19, 12.2], [19.4, 9], [17.8, 10.4], [16, 8.6], [14.2, 10.4], [12.6, 9]]), 'brass', { n: 'flat', bevel: 0, lift: .15 });   // 왕관
};
AA_DRAW.acc_rg_n07 = K => {   // 기사의 인장: 금가락지에 남색 칠보 방패, 그 위에 금 왕관
  const cx = 16, cy = 19.6, H = 2.4, o = [8, 4.8], i = [6.2, 3.4];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'brass', { bevel: 0, sharp: 10, n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5];
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return a > .8 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; } });
  K.shape(aaPoly([[9.6, 5], [22.4, 5], [22.4, 11], [16, 17.4], [9.6, 11]]), 'brass', { n: 'flat', ty: -.1, bevel: 1.2 });   // 방패 판
  K.shape(aaPoly([[11, 6.4], [21, 6.4], [21, 10.6], [16, 15.6], [11, 10.6]]), 'navy', { n: 'flat', bevel: 0, lift: .05, edge: false });   // 칠보
  K.shape(aaPoly([[13, 11.4], [19, 11.4], [19.4, 8], [17.8, 9.4], [16, 7.4], [14.2, 9.4], [12.6, 8]]), 'brass', { n: 'flat', bevel: 0, lift: .2 });   // 왕관
  K.px(16, 10.4, 'crimson', 4);
};
AA_DRAW.acc_nk_n07 = K => {   // 성채 훈장: 남색·금 띠, 은 십자 훈장 가운데 남색 칠보에 금 번개
  K.shape(aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 9.4], [16, 13.2], [10.4, 9.4]]), 'navy', { n: (x, y) => [x < 16 ? -.25 : .25, 0, 1], bevel: 0, lift: .1 });   // 띠
  for (const x of [10.6, 20.4]) K.shape(aaAnd(aaRect(x, 1.6, x + 1, 13), aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 9.4], [16, 13.2], [10.4, 9.4]])), 'brass', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaAnd(aaRect(15.2, 1.6, 16.8, 13), aaPoly([[10.4, 1.6], [21.6, 1.6], [21.6, 9.4], [16, 13.2], [10.4, 9.4]])), 'sky', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaAnd(aaEll(16, 14, 1.8, 1.6), aaNot(aaEll(16, 14, .8, .6))), 'brass', { n: 'dome', bevel: 0 });
  const C = [16, 22.4], arm = a => aaPoly([[0, 1.6], [0, -1.6], [7.4, -3.6], [6.4, 0], [7.4, 3.6]].map(([u, v]) => [C[0] + Math.cos(a) * u - Math.sin(a) * v, C[1] + Math.sin(a) * u + Math.cos(a) * v]));
  K.shape(aaOr(arm(0), arm(Math.PI / 2), arm(Math.PI), arm(-Math.PI / 2)), 'silver', { n: (x, y) => { const u = (x - C[0]) / 9, v = (y - C[1]) / 9; return [u, v, .9]; }, bevel: 1, sharp: 10 });   // 은 십자
  K.shape(aaEll(C[0], C[1], 3.4, 3.4), 'brass', { n: 'dome', bevel: 0 });
  K.shape(aaEll(C[0], C[1], 2.5, 2.5), 'navy', { n: 'dome', bevel: 0, lift: .1, edge: false });
  K.line(16.8, 20.4, 15.4, 22.4, 'brass', 5).line(15.4, 22.4, 16.8, 22.4, 'brass', 5).line(16.8, 22.4, 15.4, 24.4, 'brass', 4);   // 번개
};
AA_DRAW.acc_rl_n07 = K => {   // 깨진 왕관 조각: 비스듬한 금 왕관 테가 반쯤 깨진 것, 끝 셋, 붉은·푸른 보석, 금 간 자리
  const band = (x, y) => { const u = (x - 13) / 11, a = Math.sqrt(Math.max(0, 1 - u * u)); const yc = 21 + a * 3.4 - (x - 13) * .22; return Math.abs(u) <= 1 && y >= yc - 4.6 && y <= yc + .6 && x < 24 - Math.max(0, (yc - 4.6 - y)) * 0 && !(x > 21.6 && y < 22.6 - (x - 21.6) * 1.6 + ((x * 3) % 2)); };
  K.shape(band, 'brass', { n: (x, y) => { const u = (x - 13) / 11; return [u * .9, .1, Math.sqrt(Math.max(.05, 1 - u * u * .81))]; }, bevel: 0, tex: (x, y) => (Math.abs(y - (21 + Math.sqrt(Math.max(0, 1 - ((x - 13) / 11) ** 2)) * 3.4 - (x - 13) * .22) + 2.4) < .5 ? -.35 : 0) });   // 테
  for (const [px, h] of [[6.2, 7.6], [13, 10], [19.6, 8.2]]) {   // 왕관 끝
    const by = 21 + Math.sqrt(Math.max(0, 1 - ((px - 13) / 11) ** 2)) * 3.4 - (px - 13) * .22 - 4.4;
    K.shape(aaPoly([[px - 2.6, by + .4], [px + 2.6, by + .4], [px + .9, by - h * .55], [px, by - h], [px - .9, by - h * .55]]), 'brass', { n: 'flat', tx: (px - 13) / 14, bevel: .8 });
    K.shape(aaEll(px, by - h - .6, 1.2, 1.2), 'brass', { n: 'dome', bevel: 0, lift: .1 });
  }
  K.shape(aaEll(13, 21.8, 1.8, 1.6), 'crimson', { n: 'dome', bevel: 0, shine: 1, sharp: 8 });   // 루비
  K.shape(aaEll(6.4, 20, 1.3, 1.3), 'sky', { n: 'dome', bevel: 0, lift: -.1, shine: 1, sharp: 8 });   // 사파이어
  K.shape(aaEll(19.4, 20.4, 1.3, 1.3), 'sky', { n: 'dome', bevel: 0, lift: -.1, shine: 1, sharp: 8 });
  K.line(17, 18.4, 18, 22, 'brass', 0).line(18, 22, 17.2, 24.4, 'brass', 0);   // 금
};
// ── 전사 · 오우거·화산 구간: 흑요석(검은 유리)과 현무암에 용암 빛이 새는 금, 유리 가시 ──
const aaGlass = { shine: 1, sharp: 9 };   // 흑요석 반짝임
const aaGlow = { n: 'flat', bevel: 0, edge: false };   // 용암 빛: 그늘 없이
const aaCrack = (K, pts, w) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]]; K.line(a[0], a[1], b[0], b[1], 'lava', w == null ? 4 : w); } };   // 용암 금
AA_DRAW.arm_hd_n08 = K => {   // 흑요석 가면투구: 머리 위로 솟은 흑요석 조각 왕관, 통가면, 용암 빛 눈 틈과 뺨의 금
  const shard = (x, y, a, len, w, mat) => { const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    K.shape(aaPoly([[x - px * w, y - py * w], [x + ca * len * .55 - px * w * 1.1, y + sa * len * .55 - py * w * 1.1], [x + ca * len, y + sa * len], [x + ca * len * .6 + px * w * .7, y + sa * len * .6 + py * w * .7], [x + px * w, y + py * w]]), mat || 'obsidian', Object.assign({ n: 'flat', tx: ca * .3 - .2, ty: -.4, bevel: 0, lift: -.1 }, aaGlass));
    K.line(x - px * w * .4 + ca * 1.5, y - py * w * .4 + sa * 1.5, x + ca * len * .9, y + sa * len * .9, 'obsidian', 5); };
  shard(16, 8, -Math.PI / 2, 8.2, 2.6); shard(11.4, 9, -Math.PI / 2 - .45, 8, 2.2); shard(20.6, 9, -Math.PI / 2 + .45, 8, 2.2); shard(8, 11.8, -Math.PI / 2 - .95, 7.2, 1.9); shard(24, 11.8, -Math.PI / 2 + .95, 7.2, 1.9);   // 유리 조각 왕관
  K.shape(aaAnd(aaEll(16, 17.6, 10.6, 12), aaRect(0, 0, 32, 20)), 'obsidian', Object.assign({ n: 'dome', bevel: 1.5 }, aaGlass));   // 머리 덮개
  K.shape(aaAnd(aaEll(16, 17.6, 11, 12), aaRect(0, 9.2, 32, 11.2)), 'basalt', { n: 'cyly', bevel: 0, lift: .1 });   // 조각 박은 테
  const mask = aaPoly([[7.6, 12.4], [24.4, 12.4], [24, 21], [21.6, 26], [16, 29.6], [10.4, 26], [8, 21]]);
  K.shape(mask, 'obsidian', Object.assign({ n: (x, y) => { const u = (x - 16) / 9, v = (y - 20) / 12; return [u * .9, v * .5 - .1, Math.sqrt(Math.max(.1, 1 - u * u * .8))]; }, bevel: 1.2 }, aaGlass));   // 통가면
  K.line(16, 13, 16, 28.4, 'obsidian', 5);   // 콧날
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 2, 16.6], [16 + s * 7.8, 14.8], [16 + s * 7.4, 17], [16 + s * 2.2, 18.4]]), 'lava', aaGlow);   // 눈 틈
  aaCrack(K, [[10.6, 18.6], [11.4, 21], [10.4, 23.2], [11.2, 25]], 3); aaCrack(K, [[21.2, 18.4], [20.2, 20.6], [21, 22.4]], 3);   // 뺨의 금
  for (const [x, y] of [[13, 23.6], [19, 23.6], [16, 26.4]]) K.px(x, y, 'dark', 2);   // 숨구멍
  for (const [x, y] of [[16, 1.2], [11.4, 2.6], [20.6, 2.6]]) K.px(x, y, 'lava', 4);   // 조각 끝 불빛
};
AA_DRAW.arm_hd_005 = K => {   // 분화구 투구: 화산처럼 비탈진 현무암 투구, 꼭대기 분화구에 고인 용암과 피어오르는 김, 비탈로 흘러내린 용암, T자 눈 틈, 볼 가리개
  const rough = (x, y) => (aaHash(x >> 1, y >> 1) > .7 ? -.25 : 0) + (aaHash(x, y) > .88 ? .2 : 0);
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 5, 22], [16 + s * 11.4, 21], [16 + s * 11.8, 26.4], [16 + s * 9.6, 30], [16 + s * 6.6, 30], [16 + s * 6, 26]]), 'basalt', { n: 'cylx', bevel: 1, tex: rough, lift: s > 0 ? -.1 : 0 });   // 볼 가리개
  K.shape(aaPoly([[10.6, 7.4], [21.4, 7.4], [25.4, 14], [27.6, 21.6], [26.6, 24], [5.4, 24], [4.4, 21.6], [6.6, 14]]), 'basalt', { n: (x, y) => { const u = (x - 16) / 12; return [u * 1.1, -.25, Math.sqrt(Math.max(.1, 1 - u * u * .9))]; }, bevel: 1.5, tex: rough });   // 비탈진 몸
  K.shape(aaEll(16, 8, 6.8, 2.8), 'basalt', { n: 'dome', bevel: 1, tex: rough, lift: .2 });   // 분화구 테
  K.shape(aaEll(16, 7.7, 4.8, 1.7), 'lava', { n: 'dome', bevel: 0, edge: false, lift: .25 });   // 고인 용암
  K.shape(aaEll(15.2, 7.4, 2, .6), 'lava', { n: 'flat', bevel: 0, edge: false, lift: .6 });
  for (const [x, y, r] of [[15, 4.2, 2.2], [17.8, 2.6, 2], [20.4, 1.2, 1.5], [13, 2.6, 1.2]]) K.shape(aaEll(x, y, r, r * .8), 'ash', { n: 'dome', bevel: 0, lift: .5, edge: false, tex: () => .9 });   // 김
  aaCrack(K, [[11.2, 9.4], [10, 12.4], [10.6, 14.6], [9.4, 17]], 4); aaCrack(K, [[21, 9.6], [22.2, 12], [21.4, 13.8], [22.4, 16]], 4); aaCrack(K, [[17.6, 10.2], [18, 12.6], [17.4, 14]], 3);   // 흘러내린 용암
  K.shape(aaRect(7.2, 17, 24.8, 19.2), 'dark', { n: 'flat', bevel: 0, edge: false }); K.shape(aaRect(14.8, 17, 17.2, 26.6), 'dark', { n: 'flat', bevel: 0, edge: false });   // T자 틈
  for (const s of [-1, 1]) K.line(16 + s * 2.4, 18.6, 16 + s * 7.8, 18.4, 'lava', 2);   // 틈 안의 빛
  K.shape(aaRect(4.8, 22.2, 27.2, 24.2), 'basalt', { n: 'cyly', bevel: 0, lift: .05, tex: rough });   // 아래 테
  for (const x of [7, 11, 21, 25]) K.rivet(x, 23.2, 'basalt');
};
AA_DRAW.arm_ch_n08 = K => {   // 용암 판금갑: 검붉은 판금 몸판에 용암 빛 금, 가슴 가운데 용암 핵, 흑요석 가시 박힌 바위 어깨, 겹친 허리판
  for (let k = 0; k < 3; k++) K.shape(aaPoly([[10.4 - k * .6, 22.6 + k * 2.2], [21.6 + k * .6, 22.6 + k * 2.2], [22 + k * .6, 25 + k * 2.2], [10 - k * .6, 25 + k * 2.2]]), 'basalt', { n: 'cyly', bevel: 0, lift: -.06 * k });   // 허리판
  for (let k = 0; k < 3; k++) K.line(11 - k * .6, 24.8 + k * 2.2, 21 + k * .6, 24.8 + k * 2.2, 'lava', 2);   // 판 사이 빛
  K.shape(aaPoly([[10, 5], [22, 5], [24, 8], [24.6, 15], [23, 21.6], [20, 24], [12, 24], [9, 21.6], [7.4, 15], [8, 8]]), 'basalt', { n: (x, y) => { const u = (x - 16) / 9.6, v = (y - 13) / 16; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.5 });   // 몸판
  K.line(16, 8.4, 16, 12.6, 'basalt', 5).line(16, 18.4, 16, 23, 'basalt', 5);   // 능선
  aaCrack(K, [[9.6, 10.6], [11.6, 12.6], [11, 15], [13.4, 15.6]], 4); aaCrack(K, [[22.4, 11], [20.6, 13], [21.4, 15.6], [18.6, 16.2]], 4); aaCrack(K, [[10.2, 19.8], [12.4, 18.8], [13.8, 20.8]], 3); aaCrack(K, [[21.8, 19.4], [19.8, 19.8], [18.8, 22.4]], 3);   // 용암 금
  K.shape(aaPoly([[16, 12.4], [18.8, 15.4], [16, 18.6], [13.2, 15.4]]), 'obsidian', Object.assign({ n: 'flat', tx: -.2, ty: -.3, bevel: .8 }, aaGlass));   // 핵 테
  K.shape(aaPoly([[16, 13.6], [17.6, 15.4], [16, 17.2], [14.4, 15.4]]), 'lava', { n: 'dome', bevel: 0, edge: false, lift: .3 });   // 용암 핵
  K.tube([[9.8, 5.2], [12.8, 7.2], [16, 7.8], [19.2, 7.2], [22.2, 5.2]], .8, 'obsidian', aaGlass);   // 목둘레
  for (const s of [-1, 1]) {
    const e = aaEll(16 + s * 10.4, 9, 5, 3.8);
    K.shape(e, 'basalt', { n: 'dome', bevel: 1, lift: s > 0 ? -.1 : 0, tex: (x, y) => (aaHash(x >> 1, y) > .75 ? -.3 : 0) });   // 바위 어깨
    aaCrack(K, [[16 + s * 7.6, 9.8], [16 + s * 9.6, 9], [16 + s * 10.6, 10.8], [16 + s * 13, 10]], 3);
    for (const [dx, dy, a, len] of [[8.4, 7, -2.0, 4.6], [10.8, 5.8, -1.65, 5.6], [13.2, 6.8, -1.15, 4.8]]) {   // 흑요석 가시 셋 (어깨 위)
      const x = 16 + s * dx, y = dy, aa = s > 0 ? Math.PI - a - Math.PI : a, ca = s > 0 ? -Math.cos(a) : Math.cos(a), sa = Math.sin(a);
      K.shape(aaPoly([[x - sa * 1.3, y + ca * 1.3], [x + ca * len, y + sa * len], [x + sa * 1.3, y - ca * 1.3]]), 'obsidian', Object.assign({ n: 'flat', tx: s * .3, ty: -.4, bevel: 0, lift: .35 }, aaGlass));
      K.line(x + ca * 1, y + sa * 1, x + ca * len * .85, y + sa * len * .85, 'obsidian', 5);
    }
  }
};
AA_DRAW.arm_gl_n08 = K => {   // 흑요석 건틀릿: 흑요석 마디 판 손가락, 주먹에 유리 가시, 판 사이 용암 빛, 손목에 큰 유리 날
  const seg = t => (Math.abs(t - .36) < .05 || Math.abs(t - .68) < .05 ? -.8 : t > .9 ? .15 : 0);
  K.tube([[10.4, 12], [10, 7.5], [10.2, 4.6]], 1.35, 'obsidian', Object.assign({ ring: seg, lift: -.06 }, aaGlass));
  K.tube([[13.4, 11], [13.4, 5.5], [13.5, 2.6]], 1.4, 'obsidian', Object.assign({ ring: seg }, aaGlass));
  K.tube([[16.6, 11], [16.8, 5.5], [17, 3]], 1.4, 'obsidian', Object.assign({ ring: seg }, aaGlass));
  K.tube([[19.6, 12], [20, 8], [20.4, 5.6]], 1.3, 'obsidian', Object.assign({ ring: seg, lift: -.08 }, aaGlass));
  K.tube([[9.6, 17.6], [6.6, 14.6], [5, 11]], [1.7, 1.3], 'obsidian', Object.assign({ ring: t => (Math.abs(t - .5) < .06 ? -.8 : 0) }, aaGlass));
  K.shape(aaPoly([[8.6, 11.6], [21.6, 11.6], [21.4, 18.6], [16, 20], [9.2, 18.6]]), 'obsidian', Object.assign({ n: 'dome', bevel: 1.5 }, aaGlass));   // 손등판
  for (const x of [10.4, 13.4, 16.6, 19.6]) { K.shape(aaPoly([[x - 1.5, 14.2], [x + 1.5, 14.2], [x + .6, 7.4]]), 'obsidian', Object.assign({ n: 'flat', tx: .3, ty: -.6, bevel: 0, lift: .5 }, aaGlass)); K.line(x - .5, 13, x + .3, 9.4, 'obsidian', 4); }   // 주먹 유리 가시
  aaCrack(K, [[11, 15.6], [13.6, 16.4], [15.4, 15], [18.4, 16.6], [20.4, 15.4]], 3);
  K.shape(aaPoly([[10, 18.6], [21, 18.6], [21.4, 21.4], [9.6, 21.4]]), 'basalt', { n: 'cylx', bevel: 0, lift: -.12 });
  K.line(10, 21.2, 21.4, 21.2, 'lava', 3);
  K.shape(aaPoly([[9.6, 21.4], [21.4, 21.4], [26, 28.6], [5, 28.6]]), 'obsidian', Object.assign({ n: 'cylx', bevel: 1 }, aaGlass));   // 손목 덮개
  aaCrack(K, [[8.6, 26], [11.6, 24.4], [13, 26.4], [16.4, 24.6]], 3);
  K.shape(aaPoly([[5.2, 27.2], [25.8, 27.2], [26.4, 29.6], [4.6, 29.6]]), 'basalt', { n: 'cyly', bevel: 0 });
};
AA_DRAW.arm_bt_n08 = K => {   // 재 밟는 장화 (두 짝): 두꺼운 현무암 정강이와 무릎에 흑요석 조각, 두툼한 밑창의 불씨 금, 발치에 재
  const one = (cx, s, lift) => {
    K.shape(aaPoly([[cx - 4, 3.6], [cx + 4, 3.6], [cx + 3.6, 21], [cx - 3.6, 21]]), 'basalt', { n: 'cylx', bevel: 0, lift, tex: (x, y) => (aaHash(x, y >> 1) > .8 ? -.25 : 0) });   // 정강이
    aaCrack(K, [[cx - 1.6, 11], [cx + .4, 13.4], [cx - .6, 16], [cx + 1.4, 18.4]], 3);
    K.shape(aaPoly([[cx - 4.2, 20.6], [cx + 4.2, 20.6], [cx + 4.8, 25], [cx + s * 9.6, 26.4], [cx + s * 10, 28.4], [cx - s * 5, 28.4], [cx - s * 4.8, 25]]), 'basalt', { n: 'cylx', bevel: 0, lift: lift - .04 });   // 발등
    K.shape(aaRect(cx - 5.4 + (s > 0 ? 0 : -4.6), 28, cx + 5.4 + (s > 0 ? 4.6 : 0), 30.8), 'basalt', { n: 'cyly', bevel: 0, lift: lift - .3 });   // 두툼한 밑창
    for (let x = cx - 5 + (s > 0 ? 0 : -4.4); x < cx + 5 + (s > 0 ? 4.4 : 0); x += 2.4) K.line(x, 29.4, x + 1, 29.4, 'lava', 4);   // 밑창 불씨
    K.shape(aaEll(cx, 6, 4.4, 3.8), 'basalt', { n: 'dome', bevel: 1, lift: lift + .04 });   // 무릎
    K.shape(aaPoly([[cx - 2.2, 6.6], [cx + s * 1.2, -.6], [cx + 2.4, 6.2]]), 'obsidian', Object.assign({ n: 'flat', tx: s * .3, ty: -.5, bevel: 0, lift: lift + .3 }, aaGlass));   // 무릎 유리 조각
  };
  one(9.4, -1, -.08);
  one(22.6, 1, 0);
  for (let x = 1; x < 31; x++) if (aaHash(x, 7) > .45) K.px(x, 31, 'ash', aaHash(x, 3) > .5 ? 2 : 3);   // 발치 재
};
AA_DRAW.arm_ck_w05 = K => {   // 흑요석 기사 망토: 검은 망토, 용암 빛 테, 타들어 간 단, 등에 불 뿜는 화산, 어깨 걸쇠 흑요석
  const fold = (x, y) => [Math.sin((x - 3) * .62 + y * .05) * .6, -.1, .8];
  const burn = x => 28.4 + Math.sin(x * 1.7) * .9 + (aaHash(x | 0, 9) > .6 ? -1.2 : 0);
  const cape = (x, y) => aaPoly([[8.4, 5], [23.6, 5], [26.4, 9], [29, 29], [3, 29], [5.6, 9]])(x, y) && y < burn(x);
  K.shape(cape, 'basalt', { n: fold, bevel: 1, tex: (x, y) => (y > burn(x) - 3 ? -.3 : 0) });
  for (let x = 3; x < 29; x++) { const y = Math.floor(burn(x + .5) - .5); if (K.has(x, y)) K.px(x, y, 'lava', aaHash(x, 1) > .4 ? 4 : 3); if (K.has(x, y - 1) && aaHash(x, 2) > .55) K.px(x, y - 1, 'lava', 2); }   // 타들어 간 단
  for (const s of [-1, 1]) K.line(16 + s * 7.6, 6, 16 + s * 12.2, 27, 'lava', 3);   // 옆 테
  K.shape(aaAnd(aaEll(16, 5.4, 10.4, 3.6), aaRect(0, 0, 32, 8)), 'obsidian', Object.assign({ n: 'cyly', bevel: 0, lift: .1 }, aaGlass));   // 깃
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 6.4, 6.6], [16 + s * 8.4, 2.4], [16 + s * 9.8, 7]]), 'obsidian', Object.assign({ n: 'flat', tx: s * .3, ty: -.5, bevel: 0, lift: .3 }, aaGlass));   // 걸쇠 조각
  K.shape(aaPoly([[16, 12.6], [21.6, 22.6], [10.4, 22.6]]), 'obsidian', Object.assign({ n: 'flat', tx: .2, ty: -.2, bevel: .8, lift: .1 }, aaGlass));   // 화산
  K.shape(aaPoly([[14.6, 15.4], [17.4, 15.4], [18.6, 17.8], [13.4, 17.8]]), 'lava', aaGlow);
  aaCrack(K, [[15, 17.8], [14.2, 20], [14.8, 22]], 3); aaCrack(K, [[17.2, 17.8], [18.2, 20.6]], 3);   // 흘러내림
  for (const [x, y] of [[16, 11], [14, 9.6], [18.4, 9.4], [16.4, 8], [12.6, 11.6], [19.6, 11.8]]) K.px(x, y, 'lava', 4);   // 뿜는 불
};
AA_DRAW.acc_rg_w05 = K => {   // 흑요석 인장: 현무암 가락지, 여섯모 흑요석 인장에 용암 빛 화산 무늬
  const cx = 16, cy = 19.6, H = 2.4, o = [8, 4.8], i = [6.2, 3.4];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'brass', { bevel: 0, sharp: 10, n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5];
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return a > .8 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; } });
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 5, 12.6], [16 + s * 8.6, 8.4], [16 + s * 7.4, 14.4]]), 'obsidian', Object.assign({ n: 'flat', tx: s * .3, ty: -.4, bevel: 0, lift: .1 }, aaGlass));   // 옆 조각
  K.shape(aaPoly([[16, 2.4], [22.4, 6], [22.4, 12.6], [16, 16.4], [9.6, 12.6], [9.6, 6]]), 'obsidian', Object.assign({ n: (x, y) => [(x - 16) / 14, (y - 9.4) / 14 - .2, .9], bevel: 1.2 }, aaGlass));   // 인장
  K.shape(aaPoly([[16, 6.2], [19.4, 12.6], [12.6, 12.6]]), 'lava', aaGlow);   // 화산
  K.shape(aaPoly([[16, 7.8], [18, 11.6], [14, 11.6]]), 'obsidian', { n: 'flat', bevel: 0, edge: false, lift: -.2 });
  for (const [x, y] of [[16, 4.6], [14.6, 5], [17.6, 4.8]]) K.px(x, y, 'lava', 4);
};
AA_DRAW.acc_nk_n08 = K => {   // 흑요석 목걸이: 검은 쇠줄, 쇠줄로 감은 길쭉한 흑요석 조각, 가운데 금에서 새는 용암 빛
  for (const s of [-1, 1]) K.tube([[16 + s * 11, .6], [16 + s * 8.4, 6], [16 + s * 3.6, 10.6], [16 + s * 1.2, 12]], .75, 'iron', { ring: t => ((t * 14 | 0) % 2 ? -.5 : .15) });   // 쇠줄
  K.shape(aaEll(16, 12.6, 1.8, 1.4), 'iron', { n: 'dome', bevel: 0 });
  K.shape(aaPoly([[16, 13], [21, 18.6], [18.4, 27.6], [16, 31.4], [13.4, 27], [11.2, 18.6]]), 'obsidian', Object.assign({ n: (x, y) => [x < 16 ? -.55 : .4, y < 20 ? -.35 : .2, .8], bevel: 1, sharp: 9 }, aaGlass));   // 흑요석 조각
  aaCrack(K, [[16.4, 16], [15.2, 19.6], [16.8, 22.4], [15.6, 26.4]], 4);   // 가운데 금
  K.px(15, 20, 'lava', 2).px(17, 22, 'lava', 2);
  for (const y of [15.6, 17.4, 28]) K.tube([[11.6 + (y > 20 ? 2 : 0), y], [16, y + 1], [20.6 - (y > 20 ? 2 : 0), y]], .5, 'iron', { lift: .3 });   // 감은 쇠줄
};
AA_DRAW.acc_rl_w05 = K => {   // 오우거 어금니: 크고 누런 어금니, 새긴 주술 무늬, 굵은 밧줄과 뼈 구슬, 붉은 천 조각
  const path = [[4.4, 26.4], [10.6, 27.6], [17.4, 24.4], [22.6, 17.6], [25.6, 9.4], [25, 2.4]], r = t => 5.8 * Math.pow(1 - t, .7) + .6;
  K.tube(path, r, 'bone', { ring: t => (t < .3 ? -.3 : 0) + (t > .88 ? .15 : 0) + (t > .35 && t < .7 && Math.sin(t * 60) > .82 ? -.35 : 0), lift: .06 });
  for (let y = 18; y < 32; y++) for (let x = 0; x < 14; x++) if (K.has(x, y) && x < 6) K.px(x, y, 'horn', 2);   // 뿌리
  for (const [x, y] of [[18.6, 20.6], [20.4, 18.6], [21.6, 15.6], [19.6, 17], [22.8, 12.6], [23.8, 10.6]]) K.px(x, y, 'crimson', 3);   // 새긴 무늬 (붉은 칠)
  for (const t of [8.4, 10.4, 12.4]) K.tube([[t, 21.6], [t + .8, 25.6], [t + 1.2, 30]], .95, 'linen', { lift: .1, ring: u => ((u * 8 | 0) % 2 ? -.4 : .1) });   // 굵은 밧줄
  K.tube([[13.2, 29.2], [14.4, 31.4]], .6, 'linen', {});
  for (const [x, y] of [[6.6, 30.6], [9.6, 31], [15.4, 30.6]]) K.shape(aaEll(x, y, 1.3, 1.1), 'bone', { n: 'dome', bevel: 0, lift: .2 });   // 뼈 구슬
  K.shape(aaPoly([[2.6, 22], [6.6, 21.2], [5.6, 25.8], [3.4, 27.4], [1.6, 25.4]]), 'crimson', { n: 'flat', tx: -.2, bevel: .6, lift: .15 });   // 붉은 천
};
// ── 전사 · 폭풍·틈 구간: 푸른 강철 사슬, 금 번개, 폭풍새 날개, 튀는 번개 빛 ──
const aaBolt = (K, pts, lv) => { for (let i = 0; i + 1 < pts.length; i++) K.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'sky', lv == null ? 5 : lv); };   // 튀는 번개
const aaWing = (K, x, y, s, k, lift) => {   // 폭풍새 날개: 밑동 (x, y)에서 바깥 위로 펼친 날개 (s 방향, k 크기), 깃 끝이 톱니처럼
  const P = [[0, 1.2], [-.6, -2.4], [.6, -6.4], [3, -9.6], [6.4, -11.2], [8.2, -11], [6.6, -8.8], [8.4, -8], [6.8, -5.8], [8.4, -5], [6.6, -3], [7.6, -2], [5, -.2], [2.4, 1.6]];
  const pt = ([u, v]) => [x + s * u * k, y + v * k];
  K.shape(aaPoly(P.map(pt)), 'snow', { n: 'flat', tx: s * .25, ty: -.35, bevel: .8, lift: lift || 0 });
  for (const [a, b] of [[[1.2, -1.4], [6.4, -8.6]], [[1.6, -.6], [6.6, -5.4]], [[1.8, .2], [6.2, -2.6]]]) { const [x0, y0] = pt(a), [x1, y1] = pt(b); K.line(x0, y0, x1, y1, 'snow', 2); }   // 깃 사이
  for (const q of [[7.4, -10.6], [7.6, -7.8], [7.6, -4.8], [6.8, -2]]) { const [px, py] = pt(q); K.px(Math.floor(px), Math.floor(py), 'sky', 3); }   // 깃 끝 푸른 빛
};
AA_DRAW.arm_hd_n09 = K => {   // 폭풍 사슬관: 쇠 머리덮개에 금 테와 금 번개 볏, 양옆으로 솟은 폭풍새 날개, 얼굴만 좁게 드러난 푸른 사슬 두건
  for (const s of [-1, 1]) aaWing(K, 16 + s * 7.6, 10.6, s, 1.12, s > 0 ? -.1 : 0);
  K.shape(aaPoly([[7.4, 13], [24.6, 13], [25.4, 21.4], [28.2, 27.4], [24.6, 30.2], [16, 30.6], [7.4, 30.2], [3.8, 27.4], [6.6, 21.4]]), 'steel', { n: (x, y) => { const u = (x - 16) / 11; return [u, y > 25 ? .25 : 0, Math.sqrt(Math.max(.05, 1 - u * u))]; }, bevel: 1.2, tex: aaMail });   // 사슬 두건
  for (let x = 5; x <= 27; x += 2) K.dark(x, 29 + (x % 4 === 1 ? 1 : 0), 0);
  K.shape(aaAnd(aaEll(16, 14, 8.8, 10.4), aaRect(0, 0, 32, 14)), 'steel', { n: 'dome', bevel: 1.4 });   // 쇠 머리덮개
  K.shape(aaAnd(aaEll(16, 14, 9.2, 10.4), aaRect(0, 11.8, 32, 14)), 'brass', { n: 'cyly', bevel: 0, lift: .1 });   // 금 테
  K.shape(aaPoly([[16.8, 3.4], [14.8, 7.4], [16.4, 7.4], [15, 11.6], [17.8, 6.4], [16.2, 6.4], [17.6, 3.4]]), 'brass', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .3 });   // 금 번개 볏
  K.shape(aaEll(16, 19.6, 4.4, 5.6), 'navy', { n: 'dome', bevel: 0, lift: .15 });   // 얼굴 테
  K.shape(aaEll(16, 19.8, 3.2, 4.4), 'dark', { n: 'flat', bevel: 0, edge: false, lift: -.6 });
  K.shape(aaRect(15.2, 13.6, 16.8, 18.6), 'steel', { n: 'cylx', bevel: 0, lift: .35 });   // 코가리개
  K.shape(aaEll(16, 12.9, 1.2, 1), 'sky', { n: 'dome', bevel: 0, lift: .45 });   // 보석
  aaBolt(K, [[6.2, 1.6], [7.6, 3], [6.8, 3.8], [8.4, 5.6]], 4); aaBolt(K, [[25.8, 1.6], [24.4, 3], [25.2, 3.8], [23.6, 5.6]], 4);   // 날개 끝 번개
};
AA_DRAW.arm_ch_n09 = K => {   // 피뢰 사슬옷: 푸른 사슬옷, 오른 어깨 뒤로 솟은 피뢰침(놋쇠 감개, 끝에 튀는 번개), 쇠 어깨받이, 가슴에 금 번개, 단에 번개 빛
  K.tube([[18.6, 10], [21.6, 4.6], [24, .8]], .95, 'steel', { ring: t => (t > .42 && t < .56 ? .25 : 0) });   // 피뢰침 (몸 뒤)
  for (const t of [.44, .5, .56]) K.shape(aaEll(18.6 + (24 - 18.6) * t, 10 - 9.2 * t, 1.5, .7), 'brass', { n: 'cyly', bevel: 0, lift: .15 });   // 감개
  K.shape(aaEll(24.2, .9, 1.3, 1.1), 'sky', { n: 'dome', bevel: 0, lift: .4 });
  aaBolt(K, [[25.6, .6], [27.4, 2], [26.4, 2.8], [28.6, 5.2]]); aaBolt(K, [[22.6, .4], [20.8, 1.6], [21.6, 2.4], [19.8, 3.6]], 4);   // 튀는 번개
  K.shape(aaRect(7.6, 24.6, 24.4, 28.8), 'steel', { n: 'cylx', bevel: 0, tex: aaMail, lift: -.15 });   // 아랫자락
  for (let x = 8; x <= 24; x += 2) K.px(x, 28, aaHash(x, 4) > .5 ? 'sky' : 'steel', aaHash(x, 4) > .5 ? 4 : 1);   // 단의 번개 빛
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 7, 6], [16 + s * 11, 6.5], [16 + s * 14.6, 13], [16 + s * 13.8, 20.6], [16 + s * 10.6, 20.6], [16 + s * 10, 14], [16 + s * 7, 12]]), 'steel', { n: 'cylx', bevel: 1, tex: aaMail, lift: s > 0 ? -.12 : 0 });   // 소매
  K.shape(aaPoly([[10, 4], [22, 4], [24.4, 7], [24.4, 25], [7.6, 25], [7.6, 7]]), 'steel', { n: 'cylx', bevel: 1, tex: aaMail });   // 몸통
  K.shape(aaAnd(aaEll(16, 5.2, 6.8, 3.6), aaNot(aaEll(16, 4.2, 3.4, 1.7))), 'steel', { n: 'dome', bevel: 1, lift: .1 });   // 목가리개
  K.shape(aaEll(16, 4.2, 3.4, 1.7), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const s of [-1, 1]) { const e = aaEll(16 + s * 10, 7.4, 4.6, 3.2); K.shape(e, 'steel', { n: 'dome', bevel: 1, lift: s > 0 ? -.1 : .05 }); K.shape(aaAnd(e, aaNot(aaEll(16 + s * 10, 6.8, 4.6, 3.2))), 'brass', { n: 'dome', bevel: 0, lift: -.05, edge: false }); }   // 어깨받이
  K.shape(aaPoly([[16, 9.4], [21, 15.4], [16, 21.4], [11, 15.4]]), 'navy', { n: 'flat', tx: -.1, ty: -.2, bevel: 1, lift: .1 });   // 가슴판
  K.shape(aaPoly([[17.8, 10.6], [13.6, 16], [16.4, 16], [14.2, 20.6], [18.8, 14.6], [16, 14.6], [18.4, 10.6]]), 'brass', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .3 });   // 금 번개
};
AA_DRAW.arm_gl_n09 = K => {   // 폭풍 장갑: 쇠 마디 손가락, 사슬 손등, 쇠 손목에 금 번개, 손가락 사이로 튀는 번개
  const seg = t => (Math.abs(t - .4) < .05 || Math.abs(t - .72) < .05 ? -.7 : 0);
  K.tube([[10.6, 12], [10.2, 7.6], [10.4, 4.8]], 1.35, 'steel', { ring: seg, lift: -.06 });
  K.tube([[13.5, 11], [13.5, 5.6], [13.6, 2.8]], 1.4, 'steel', { ring: seg });
  K.tube([[16.6, 11], [16.8, 5.6], [17, 3.2]], 1.4, 'steel', { ring: seg });
  K.tube([[19.6, 12], [20, 8.2], [20.3, 5.8]], 1.3, 'steel', { ring: seg, lift: -.08 });
  K.tube([[9.6, 17.6], [6.6, 14.6], [5.2, 11.2]], [1.7, 1.3], 'steel', { ring: t => (Math.abs(t - .55) < .07 ? -.7 : 0) });   // 엄지
  K.shape(aaPoly([[8.6, 11.6], [21.6, 11.6], [21.4, 19], [16, 20.4], [9.2, 19]]), 'steel', { n: 'dome', bevel: 1.4, tex: aaMail });   // 사슬 손등
  K.shape(aaPoly([[9.4, 19.4], [21.6, 19.4], [25.6, 28.6], [5.4, 28.6]]), 'steel', { n: 'cylx', bevel: 1 });   // 쇠 손목
  K.shape(aaPoly([[5.6, 27], [25.4, 27], [26, 29.6], [5, 29.6]]), 'brass', { n: 'cyly', bevel: 0 });
  K.shape(aaPoly([[16.8, 20.4], [13.8, 24.4], [16, 24.4], [14.4, 27.4], [18.2, 23], [16.2, 23], [17.8, 20.4]]), 'brass', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .3 });   // 금 번개
  aaBolt(K, [[10.4, 3.6], [11.6, 2], [12.2, 3.2], [13.6, 1.4]]); aaBolt(K, [[17, 1.8], [18.2, 3], [18.8, 2.2], [20.2, 4.4]]); aaBolt(K, [[21.6, 6], [23.4, 4.4], [23.2, 6.6], [25.6, 5.6]], 4); aaBolt(K, [[4.4, 9.8], [3.2, 7.6], [4.6, 7], [3.4, 4.8]], 4);   // 튀는 번개
};
AA_DRAW.arm_bt_n09 = K => {   // 폭풍 장화 (두 짝): 사슬 정강이에 쇠 덧판, 무릎에 금 번개, 발목 바깥에 작은 폭풍새 날개
  const one = (cx, s, lift) => {
    K.shape(aaPoly([[cx - 3.8, 4], [cx + 3.8, 4], [cx + 3.4, 21], [cx - 3.4, 21]]), 'steel', { n: 'cylx', bevel: 0, lift, tex: aaMail });   // 사슬 정강이
    K.shape(aaPoly([[cx - 2.2, 7.4], [cx + 2.2, 7.4], [cx + 1.8, 19.6], [cx, 20.6], [cx - 1.8, 19.6]]), 'steel', { n: 'cylx', bevel: 0, lift: lift + .15 });   // 쇠 덧판
    K.shape(aaPoly([[cx - 3.8, 20.6], [cx + 3.8, 20.6], [cx + 4.2, 25.2], [cx + s * 9.6, 27], [cx + s * 9.8, 29.6], [cx - s * 4.6, 29.6], [cx - s * 4.4, 25.2]]), 'steel', { n: 'cylx', bevel: 0, lift: lift - .04, tex: (x, y) => (y === 24 ? -.5 : 0) });   // 발
    K.shape(aaRect(cx - 4.8 + (s > 0 ? 0 : -4.6), 29.2, cx + 4.8 + (s > 0 ? 4.6 : 0), 30.6), 'leather', { n: 'flat', bevel: 0, lift: lift - .35 });
    K.shape(aaEll(cx, 5.4, 4.2, 3.6), 'steel', { n: 'dome', bevel: 1, lift: lift + .04 });   // 무릎
    K.line(cx + .8, 3.2, cx - .6, 5.4, 'brass', 5).line(cx - .6, 5.4, cx + .8, 5.4, 'brass', 5).line(cx + .8, 5.4, cx - .6, 7.6, 'brass', 4);   // 금 번개
    aaWing(K, cx + s * 3.6, 20.4, s, .7, lift + .3);   // 발목 날개
  };
  one(10.4, -1, -.08);
  one(21.6, 1, 0);
};
AA_DRAW.arm_ck_w06 = K => {   // 번개 문장 망토: 바람에 끝이 찢긴 남빛 망토, 금 테, 먹구름 깃, 등에 큰 금 번개
  const fold = (x, y) => [Math.sin((x - 3) * .62 + y * .05) * .6, -.1, .8];
  const tear = x => 29 - Math.abs(((x * .42) % 2) - 1) * 4.4 - (aaHash(x | 0, 5) > .7 ? 1 : 0);
  const cape = (x, y) => aaPoly([[8.4, 5], [23.6, 5], [26.6, 9], [29.4, 30], [2.6, 30], [5.4, 9]])(x, y) && y < tear(x);
  K.shape(cape, 'navy', { n: fold, bevel: 1 });
  for (const s of [-1, 1]) K.line(16 + s * 7.6, 6, 16 + s * 12.4, 24.6, 'brass', 4);   // 옆 금 테
  for (const [x, y, r] of [[9.4, 5.4, 2.6], [13.4, 4.2, 2.8], [18.4, 4.2, 2.8], [22.6, 5.4, 2.6], [16, 6, 2.4]]) K.shape(aaEll(x, y, r, r * .8), 'storm', { n: 'dome', bevel: 0, lift: .15 });   // 먹구름 깃
  K.shape(aaPoly([[18.6, 9.4], [11.6, 18.4], [16, 18.4], [12.4, 26], [21, 15.4], [16.6, 15.4], [20.6, 9.4]]), 'brass', { n: 'flat', tx: .2, ty: -.3, bevel: 1, lift: .2 });   // 큰 금 번개
  aaBolt(K, [[22.6, 12], [24.4, 13.4], [23.4, 14.4], [25.4, 16.4]], 4); aaBolt(K, [[8.6, 20], [7.2, 21.6], [8.4, 22.4], [6.8, 24.2]], 4);
};
AA_DRAW.acc_rg_w06 = K => {   // 폭풍 기사 인장: 은가락지, 양옆에 작은 날개, 남색 방패에 금 번개
  const cx = 16, cy = 20, H = 2.4, o = [8, 4.8], i = [6.2, 3.4];
  const inA = (x, y, s) => { const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2, b = ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2; return a <= 1 && b > 1; };
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  K.shape((x, y) => top(x, y) >= 0, 'silver', { bevel: 0, sharp: 10, n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5];
    const a = ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2; return a > .8 ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; } });
  for (const s of [-1, 1]) aaWing(K, 16 + s * 5.4, 11.4, s, .78, -.1);   // 작은 날개
  K.shape(aaPoly([[10, 4], [22, 4], [22, 10.4], [16, 16.6], [10, 10.4]]), 'silver', { n: 'flat', ty: -.1, bevel: 1.2 });   // 방패 판
  K.shape(aaPoly([[11.4, 5.4], [20.6, 5.4], [20.6, 10], [16, 15], [11.4, 10]]), 'navy', { n: 'flat', bevel: 0, lift: .05, edge: false });
  K.shape(aaPoly([[17.4, 6], [14, 10.4], [16.2, 10.4], [14.6, 14], [18.4, 9.2], [16.2, 9.2], [18.2, 6]]), 'brass', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .25 });   // 금 번개
};
AA_DRAW.acc_nk_w06 = K => {   // 천둥 훈장: 먹구름 빛 띠에 번개 빛 줄, 금 테 둥근 훈장 밖으로 튀어나온 큰 금 번개
  const band = aaPoly([[10.4, 1.4], [21.6, 1.4], [21.6, 9.4], [16, 13], [10.4, 9.4]]);
  K.shape(band, 'storm', { n: (x, y) => [x < 16 ? -.25 : .25, 0, 1], bevel: 0, lift: .1 });   // 띠
  K.shape(aaAnd(aaRect(14.6, 1.4, 17.4, 13), band), 'sky', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaAnd(aaEll(16, 13.8, 1.8, 1.6), aaNot(aaEll(16, 13.8, .8, .6))), 'brass', { n: 'dome', bevel: 0 });
  K.shape(aaEll(16, 22.4, 7.2, 7.2), 'brass', { n: 'dome', bevel: 1, shine: .8 });   // 훈장
  K.shape(aaEll(16, 22.4, 5.6, 5.6), 'storm', { n: 'dome', bevel: 0, lift: -.1, edge: false });
  for (const [x, y, r] of [[13.4, 20.4, 2], [16.4, 19.2, 2.4], [19, 20.6, 1.8]]) K.shape(aaEll(x, y, r, r * .8), 'storm', { n: 'dome', bevel: 0, lift: .2, tex: () => .35 });   // 먹구름
  K.shape(aaPoly([[17.6, 19.6], [12.2, 25.6], [15.6, 25.6], [11.4, 31.4], [20.6, 23.4], [17.2, 23.4], [20.4, 19.6]]), 'brass', { n: 'flat', tx: .25, ty: -.3, bevel: 0, lift: .35 });   // 금 번개 (밖으로)
};
AA_DRAW.acc_rl_w06 = K => {   // 부서진 첨탑 문장: 뾰족한 첨탑 모양 쇠 문장판 조각, 금 테와 금 번개 맞은 탑, 깨진 자리에 푸른 번개 빛
  const brk = (x, y) => y - (21 + Math.sin(x * 1.3) * 1.6 + (aaHash(x | 0, 3) > .6 ? 1.4 : 0) - (x - 16) * .55);   // 깨진 선 (>0이면 떨어져 나감)
  const plate = aaPoly([[16, 1], [24.6, 9.6], [24.6, 28], [7.4, 28], [7.4, 9.6]]);
  K.shape((x, y) => plate(x, y) && brk(x, y) < 0, 'brass', { n: 'flat', ty: -.1, bevel: 1.2 });   // 금 테 판
  const inner = aaPoly([[16, 3.4], [22.8, 10.4], [22.8, 27], [9.2, 27], [9.2, 10.4]]);
  K.shape((x, y) => inner(x, y) && brk(x, y) < -1, 'steel', { n: 'flat', tx: -.1, ty: -.2, bevel: 0, lift: .05, edge: false });
  K.shape((x, y) => aaPoly([[16, 7.4], [18.6, 11.6], [18.6, 22], [13.4, 22], [13.4, 11.6]])(x, y) && brk(x, y) < -1, 'navy', { n: 'flat', bevel: 0, lift: .15 });   // 탑
  K.shape(aaPoly([[19.8, 5.2], [16.6, 9.6], [18.6, 9.6], [16.2, 13.4]]), 'brass', { n: 'flat', bevel: 0, lift: .35 }); K.line(19.8, 5.2, 16.2, 13.4, 'brass', 5);   // 탑 끝에 꽂히는 번개
  for (let x = 6; x < 26; x++) for (let y = 10; y < 32; y++) if (K.has(x, y) && !K.has(x, y + 1) && brk(x, y) > -2.2) K.px(x, y, 'sky', 4);   // 깨진 자리 빛
  aaBolt(K, [[10.4, 24.6], [8.6, 27], [10, 27.8], [8.2, 30.4]]); aaBolt(K, [[18.6, 19.6], [20.2, 22.4], [19, 23], [21.6, 26.4]], 4);
};

// ── 수도사 · 숲 구간 (천·짚·나무 구슬) ──
const aaRing = (K, cx, cy, H, o, i, mat, opt = {}) => {   // 비스듬히 누운 고리 (두께 H): 윗 테·겉면·고리 안으로 보이는 안쪽 면
  const inA = (x, y, s) => ((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2 <= 1 && ((x - cx) / i[0]) ** 2 + ((y - s - cy) / i[1]) ** 2 > 1;
  const top = (x, y) => { for (let s = 0; s <= H; s += .25) if (inA(x, y, s)) return s; return -1; };
  const face = (x, y, s) => (((x - cx) / o[0]) ** 2 + ((y - s - cy) / o[1]) ** 2 > .8 ? 1 : 0);   // 1 겉면 · 0 안쪽 면
  K.shape((x, y) => top(x, y) >= 0 && (!opt.cut || opt.cut(x, y)), mat, { bevel: 0, lift: opt.lift || 0, shine: opt.shine, sharp: opt.sharp, edge: opt.edge,
    n: (x, y) => { const s = top(x, y), u = (x - cx) / o[0]; if (s < .5) return [u * .3, -.85, .5]; return face(x, y, s) ? [u * .9, .2, Math.sqrt(Math.max(.05, 1 - u * u * .81))] : [-u * .8, -.3, .6]; },
    tex: opt.tex ? (x, y) => { const s = top(x, y); return opt.tex(x, y, s, face(x, y, s)); } : null });
  return top;
};
const aaAcorn = (K, x, y, k, lift = 0) => {   // 도토리 하나 (k 크기)
  K.shape(aaPoly([[x - 2.2 * k, y], [x + 2.2 * k, y], [x + 1.9 * k, y + 2.4 * k], [x, y + 4.2 * k], [x - 1.9 * k, y + 2.4 * k]]), 'rust', { n: 'dome', bevel: 1.2 * k, lift: lift + .05 });   // 알
  K.shape(aaEll(x, y, 2.6 * k, 1.7 * k), 'horn', { n: 'dome', bevel: 0, lift, tex: (X, Y) => ((X + Y) % 2 ? -.3 : .08) });   // 깍지
  K.line(x + .2, y - 1.6 * k, x + .7 * k, y - 2.4 * k, 'horn', 2);   // 꼭지
};
AA_DRAW.arm_hd_m01 = K => {   // 수행 머리띠: 붉은 무명 띠 고리, 앞 오른쪽 매듭에서 바람에 날리는 두 끝자락, 매듭에 꽂은 잎사귀
  const cx = 14.6, cy = 9.6, top = aaRing(K, cx, cy, 4.6, [11, 6], [10, 5.2], 'crimson', { tex: (x, y, s, f) => (f && (s > 1.8 && s < 2.4) ? .1 : 0) + (!f ? -.18 : 0) });
  for (let x = 5; x <= 25; x += 2) { const u = (x - cx) / 11; if (Math.abs(u) > .9) continue; K.px(x, cy + 6 * Math.sqrt(1 - u * u) + 2.4, 'linen', 5); }   // 크림 바느질
  for (const [pts, r, lift] of [[[[23.6, 17], [22.6, 22], [24, 26], [22.4, 30.4]], [1.7, 1.1], -.12], [[[25, 16.6], [27.6, 20.6], [27, 25], [29.4, 29.6]], [1.8, 1.2], 0]])
    K.tube(pts, r, 'crimson', { lift, ring: t => (Math.sin(t * 15) > .55 ? -.4 : 0) });   // 끝자락
  K.px(22, 30, 'crimson', 1).px(29, 29, 'crimson', 1);   // 끝 올
  K.shape(aaEll(24.2, 16, 2.6, 2.3), 'crimson', { n: 'dome', bevel: .8, lift: .05 });   // 매듭
  K.line(23.2, 15.4, 25.2, 16.6, 'crimson', 1);
  K.shape(aaPoly([[25.2, 14.6], [27, 11.4], [30.2, 8.4], [29.6, 11.6], [26.8, 15]]), 'moss', { n: 'flat', tx: .2, ty: -.4, bevel: .6, lift: .05 });   // 잎사귀
  K.line(26, 14.4, 29.6, 9, 'moss', 2);
};
AA_DRAW.arm_ch_001 = K => {   // 누빈 조끼: 마름모로 누빈 소매 없는 가죽 조끼, 크림 테, 나무 단추와 고리, 삼끈 허리띠
  const quilt = (x, y) => (((x + y) % 4 === 0 || (x - y + 64) % 4 === 0) ? -.38 : .06);
  K.shape(aaPoly([[12, 2.4], [20, 2.4], [16.4, 13.6]]), 'linen', { n: 'cylx', bevel: 0, lift: .08 });   // 받쳐 입은 무명 옷
  K.line(13.6, 2.6, 17.6, 8.6, 'linen', 2).line(18.4, 2.6, 17.6, 4.6, 'linen', 2);   // 여민 깃
  K.shape(aaPoly([[8.4, 3], [13, 3], [16, 12.6], [19, 3], [23.6, 3], [24.6, 6], [26.6, 9.6], [26.8, 27.4], [27.4, 29], [4.6, 29], [5.2, 27.4], [5.4, 9.6], [7.4, 6]]), 'leather', { n: 'cylx', bevel: 1.2, tex: quilt });   // 몸판
  K.line(13, 3, 16.2, 12.6, 'linen', 4).line(16.4, 13, 16.4, 28, 'linen', 4).line(19, 3, 16.8, 11.6, 'linen', 3);   // 앞섶 테
  K.line(8.4, 3, 7.2, 6.4, 'linen', 4).line(7.2, 6.4, 5.4, 9.6, 'linen', 3).line(23.6, 3, 24.8, 6.4, 'linen', 3).line(24.8, 6.4, 26.6, 9.6, 'linen', 2);   // 진동 테
  for (let x = 5; x <= 27; x++) K.px(x, 28.6, 'linen', x % 2 ? 3 : 2);   // 단
  for (const y of [15.4, 19]) { K.shape(aaEll(18.4, y, 1.3, 1.1), 'horn', { n: 'dome', bevel: 0, lift: .1 }); K.line(16.6, y, 17.2, y, 'linen', 4); }   // 단추·고리
  K.tube([[5.2, 22.2], [11, 23], [16, 23.2], [21, 23], [26.8, 22.2]], .95, 'linen', { ring: t => ((t * 22 | 0) % 2 ? -.35 : .1) });   // 삼끈 허리띠
  K.shape(aaEll(12.4, 23.2, 1.6, 1.4), 'linen', { n: 'dome', bevel: 0, lift: .1 });   // 매듭
  K.tube([[12, 24.2], [11.2, 26.6], [11.8, 29.6]], .6, 'linen', { lift: -.05 }).tube([[13, 24.2], [14, 26.8], [13.6, 29]], .6, 'linen', { lift: -.15 });
};
const aaWrap = (k, ph = 0) => (x, y) => ((Math.floor(y - x * k + ph) % 3 + 3) % 3 === 0 ? -.5 : .05);   // 비스듬히 감은 천 결
AA_DRAW.arm_gl_n02 = K => {   // 천 손목띠: 손가락 끝만 내놓고 손등·손목을 비스듬히 친친 감은 무명천, 풀린 끝자락
  const fing = [[[10.6, 13], [10.2, 8], [10.4, 5]], [[13.6, 12], [13.6, 6], [13.7, 3]], [[16.8, 12], [17, 6], [17.2, 3.4]], [[19.8, 13], [20.2, 8.6], [20.6, 6]]];
  fing.forEach((p, i) => { K.tube(p, 1.35, 'skin', { lift: i === 0 || i === 3 ? -.06 : 0, ring: t => (t > .88 ? .08 : 0) }); K.tube(p, 1.55, 'linen', { t1: .52, lift: -.02, tex: aaWrap(.3, i) }); });   // 손가락 (밑동은 천)
  K.tube([[9.6, 18], [6.8, 15], [5.4, 11.4]], [1.7, 1.3], 'skin', {});   // 엄지
  K.tube([[9.6, 18], [6.8, 15], [5.4, 11.4]], [1.9, 1.5], 'linen', { t1: .55, tex: aaWrap(.5) });
  K.shape(aaPoly([[8.6, 11.8], [21.6, 11.8], [21.4, 19], [16, 20.4], [9.2, 19]]), 'linen', { n: 'dome', bevel: 1.4, tex: aaWrap(.42) });   // 손등
  K.shape(aaPoly([[9.6, 18.8], [21, 18.8], [21.6, 29.4], [9, 29.4]]), 'linen', { n: 'cylx', bevel: .6, tex: aaWrap(.22, 1) });   // 손목
  K.tube([[21, 25.6], [24.4, 26.6], [26.4, 29.4], [29.4, 30.4]], [1.3, .9], 'linen', { lift: -.05, ring: t => (t > .5 && t < .6 ? -.4 : 0) });   // 풀린 끝자락
};
AA_DRAW.arm_bt_n02 = K => {   // 짚신 (두 짝, 옆에서): 볏짚을 엮은 두툼한 바닥, 뒤꿈치 울, 옆으로 솟은 신총 고리와 그 위를 꿴 끈
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.4), Y(24.6)], [X(24), Y(24.6)], [X(27.4), Y(23)], [X(29), Y(24.4)], [X(28), Y(27.6)], [X(25.6), Y(28.8)], [X(5), Y(28.8)], [X(3), Y(27.4)]]), 'reed', { n: 'cyly', bevel: 0, lift: lift - .15,
      tex: (x, y) => ((x - dx) % 2 ? -.3 : .06) + (y === Math.round(Y(26.6)) ? -.2 : 0) });   // 바닥 (옆으로 보이는 볏짚 결)
    K.shape(aaEll(X(15.8), Y(24.2), 12, 1.6), 'reed', { n: 'flat', bevel: 0, lift: lift - .5, edge: false, tex: (x, y) => (x % 3 === 0 ? -.2 : 0) });   // 발 닿는 자리
    K.shape(aaPoly([[X(3.2), Y(25)], [X(3.4), Y(17.2)], [X(6.2), Y(16.4)], [X(8.8), Y(19.4)], [X(9), Y(25)]]), 'reed', { n: 'cylx', bevel: .6, lift: lift + .05, tex: (x, y) => (y % 2 ? -.3 : .08) });   // 뒤꿈치 울
    for (const x of [11.4, 15.6, 19.8]) K.tube([[X(x - 1.3), Y(24.4)], [X(x), Y(19.4)], [X(x + 1.3), Y(24.4)]], .75, 'linen', { lift: lift + .05, ring: t => ((t * 7 | 0) % 2 ? -.28 : .1) });   // 신총 고리
    K.tube([[X(7.6), Y(18.6)], [X(11.4), Y(19.6)], [X(15.6), Y(19.8)], [X(19.8), Y(20.2)], [X(24), Y(21.2)], [X(27.4), Y(23.2)]], .75, 'linen', { lift: lift + .15, ring: t => ((t * 26 | 0) % 2 ? -.3 : .12) });   // 꿴 끈
    K.shape(aaEll(X(27.4), Y(23.2), 1.3, 1.2), 'linen', { n: 'dome', bevel: 0, lift: lift + .2 });   // 코 매듭
  };
  one(-1.8, -11.4, -.2);
  one(1.2, .6, 0);
};
AA_DRAW.arm_ck_n01 = K => {   // 나그네 망토: 낡은 갈색 모직, 등 뒤로 넘긴 두건, 삼끈과 나무 고리 걸쇠, 기운 헝겊, 해진 단
  const fold = (x, y) => [Math.sin((x - 3) * .66 + y * .05) * .58, -.1, .8];
  const hem = x => 28.4 + [0, 1.4, .2, 1.8, .6, 1.2][(x >> 1) % 6];
  K.shape((x, y) => aaPoly([[9.6, 5], [22.4, 5], [25.6, 9], [28.6, 27], [27.4, 31], [4.6, 31], [3.4, 27], [6.4, 9]])(x, y) && y < hem(x), 'wool', { n: fold, bevel: 1, tex: (x, y) => (y > 25 && aaHash(x, y) > .7 ? -.3 : 0) });
  K.shape(aaAnd(aaEll(16, 6.4, 9.2, 5.4), aaRect(0, 0, 32, 10.6)), 'wool', { n: 'dome', bevel: 1.2, lift: -.08 });   // 넘긴 두건
  K.line(16, 1.6, 16, 4.6, 'wool', 1);
  K.shape(aaAnd(aaEll(16, 8.4, 7.2, 2.6), aaRect(0, 7, 32, 12)), 'wool', { n: 'cyly', bevel: 0, lift: .12 });   // 깃
  K.shape(aaEll(16, 7.6, 4.2, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[10.4, 10], [13, 11.8], [16, 12.2]], .7, 'linen', { ring: t => ((t * 10 | 0) % 2 ? -.3 : .1) }).tube([[21.6, 10], [19, 11.8], [16, 12.2]], .7, 'linen', { ring: t => ((t * 10 | 0) % 2 ? -.3 : .1) });   // 삼끈
  K.shape(aaRRect(16, 13, 1.8, 4.6, .9, .5), 'horn', { n: 'cylx', bevel: 0, lift: .2 });   // 나무 토글
  K.shape(aaRRect(21.6, 21.4, 5.4, 5, .8, .12), 'linen', { n: 'flat', tx: .1, bevel: 0, lift: -.25, tex: (x, y) => ((x + y) % 3 === 0 ? -.2 : 0) });   // 기운 헝겊
  for (const [x, y] of [[19.2, 19.4], [19, 21.4], [18.8, 23.4], [21, 23.6], [23, 23.8], [24.2, 21.8], [24.4, 19.6], [22.4, 18.8]]) K.px(x, y, 'linen', 5);   // 바늘땀
};
AA_DRAW.arm_ck_n02 = K => {   // 어깨 망토: 어깨만 덮는 짧은 붉은 망토, 세운 깃, 누런 수 놓은 단, 나무 단추 셋
  const fold = (x, y) => [Math.sin((x - 2) * .55) * .5 + (x - 16) / 30, -.25 + (y - 6) * .02, .8];
  K.shape(aaOr(aaPoly([[11, 5], [21, 5], [25, 9], [29.4, 20.6], [26, 24], [16, 25.6], [6, 24], [2.6, 20.6], [7, 9]]), aaEll(16, 22.6, 12.6, 3.4)), 'crimson', { n: fold, bevel: 1.2 });
  K.shape((x, y) => aaEll(16, 22.6, 12.8, 3.6)(x, y) && !aaEll(16, 20.4, 12.8, 3.6)(x, y) && aaOr(aaPoly([[11, 5], [21, 5], [25, 9], [29.4, 20.6], [26, 24], [16, 25.6], [6, 24], [2.6, 20.6], [7, 9]]), aaEll(16, 22.6, 12.6, 3.4))(x, y), 'bone', { n: 'cyly', bevel: 0, lift: -.1, tex: (x, y) => ((x + (y & 1)) % 3 === 0 ? -.4 : 0) });   // 수 놓은 단
  for (let x = 4; x <= 28; x += 3) K.px(x, 22.6 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 12.8) ** 2)) + .4, 'bone', 2);   // 단 술
  K.shape(aaAnd(aaEll(16, 5.6, 6.4, 3.6), aaNot(aaEll(16, 5, 4, 2))), 'crimson', { n: 'cyly', bevel: 0, lift: .08 });   // 세운 깃
  K.shape(aaEll(16, 5, 4, 2), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.line(11, 7.4, 21, 7.4, 'bone', 3);
  K.line(16, 9, 16, 23, 'crimson', 1);   // 여밈
  for (const y of [11, 15.4, 19.8]) K.shape(aaEll(17.4, y, 1.2, 1.1), 'horn', { n: 'dome', bevel: 0, lift: .15 });
};
AA_DRAW.acc_rg_001 = K => {   // 이끼 고리: 나뭇가지를 꼬아 만든 고리를 이끼가 덮고, 새순 두 잎
  const cx = 16, cy = 15.4;
  const top = aaRing(K, cx, cy, 3.2, [9.6, 6], [7.4, 4.2], 'horn', { tex: (x, y, s, f) => (((x * 2 + Math.round(s * 2) + y) % 5) < 1 ? -.45 : .05) + (f ? 0 : -.12) });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {   // 이끼 덮인 곳
    const s = top(x + .5, y + .5); if (s < 0) continue;
    const a = Math.atan2(y + .5 - cy, x + .5 - cx), m = Math.sin(a * 3 + .9) + (aaHash(x >> 1, y >> 1) - .5) * .9;
    if (m > .35) K.px(x, y, 'moss', s < .6 ? 4 : m > 1 ? 3 : 2);
  }
  for (const [x, y] of [[9, 11], [23, 19], [12, 22], [20, 10]]) K.px(x, y, 'moss', 5);
  K.line(19, 9.6, 20, 6.4, 'moss', 2);   // 새순
  K.shape(aaPoly([[20, 6.6], [17, 4.2], [15.6, 4.8], [17.6, 6.4]]), 'moss', { n: 'flat', ty: -.5, bevel: 0, lift: .25 });
  K.shape(aaPoly([[20.2, 6.2], [22.6, 2.6], [24.4, 2.6], [22.4, 5.6]]), 'moss', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .05 });
};
AA_DRAW.acc_nk_n01 = K => {   // 도토리 목걸이: 삼끈에 염주처럼 꿴 도토리, 가운데 가장 큰 도토리
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1.6 + Math.sin(a) * 13.6]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .6, 'linen', { ring: t => ((t * 40 | 0) % 2 ? -.3 : .1), lift: -.05 });
  for (const t of [.13, .3, .7, .87]) { const [x, y] = cord(t); aaAcorn(K, x, y - 1, .82, t < .5 ? -.06 : 0); }
  K.line(16, 15.4, 16, 17.4, 'linen', 3);
  aaAcorn(K, 16, 19.4, 1.5, .05);   // 가운데 큰 도토리
};
AA_DRAW.acc_rl_n01 = K => {   // 이끼 낀 조약돌: 둥글게 닳은 물가 돌, 위쪽 반을 덮은 이끼와 새순, 물방울
  K.shape(aaEll(16, 19.4, 12, 8.8), 'stone', { n: 'dome', bevel: 1.6, tex: (x, y) => (aaHash(x, y) > .86 ? -.25 : 0) });
  const moss = (x, y) => aaEll(16, 19.4, 12.4, 9.2)(x, y) && y < 16.4 + Math.sin(x * .9) * 1.4 + Math.sin(x * .37 + 1) * 1.8;
  K.shape(moss, 'moss', { n: (x, y) => { const u = (x - 16) / 12, v = (y - 19.4) / 8.8; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: .8, lift: .05, tex: (x, y) => (aaHash(x, y) > .7 ? .22 : aaHash(y, x) > .75 ? -.3 : 0) });
  for (let x = 5; x < 28; x++) for (let y = 14; y < 22; y++) if (K.has(x, y) && !moss(x + .5, y + .5) && moss(x + .5, y - .5) && aaHash(x, 3) > .5) K.px(x, y, 'moss', 2);   // 늘어진 이끼
  K.line(13, 11.6, 12.4, 7.6, 'moss', 2);   // 새순
  K.shape(aaPoly([[12.4, 8], [9, 5.6], [8, 6.6], [10.6, 8.4]]), 'moss', { n: 'flat', ty: -.5, bevel: 0, lift: .3 });
  K.shape(aaPoly([[12.6, 7.8], [15, 4.4], [16.6, 4.8], [14, 8]]), 'moss', { n: 'flat', tx: .2, ty: -.3, bevel: 0, lift: .1 });
  K.shape(aaEll(23.4, 23.4, 1.3, 1.6), 'mist', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 6 });   // 물방울
};
AA_DRAW.acc_rl_001 = K => {   // 등불 유리병: 코르크 마개, 들 고리와 목에 감은 삼끈, 둥근 유리병 속에 떠 있는 따뜻한 불빛
  K.shape(aaRect(12.6, 8.2, 19.4, 13.6), 'mist', { n: 'cylx', bevel: 0, lift: -.15, shine: 1, sharp: 8 });   // 목
  K.shape(aaEll(16, 21, 9.4, 9.2), 'mist', { n: 'dome', bevel: 1.2, lift: -.25, shine: 1, sharp: 8 });   // 몸통
  K.shape(aaEll(16, 21.6, 6.8, 6.6), 'ember', { n: 'flat', bevel: 0, edge: false, tex: (x, y) => .45 - Math.hypot(x - 16, y - 21.4) * .12 });   // 불빛
  K.shape(aaPoly([[16, 15.4], [18.6, 20], [18.4, 23.4], [16, 25], [13.6, 23.4], [13.4, 20]]), 'ember', { n: 'flat', bevel: 0, edge: false, lift: .55 });   // 불꽃
  K.shape(aaPoly([[16, 18.2], [17.2, 21.4], [16, 23.6], [14.8, 21.4]]), 'ember', { n: 'flat', bevel: 0, edge: false, lift: 1.2 });
  for (const [x, y] of [[11, 18], [21, 25], [20, 16], [12, 26]]) K.px(x, y, 'ember', 4);   // 반딧불
  K.line(9.6, 18.4, 10.6, 15.4, 'mist', 5).line(10.6, 15.4, 12.4, 13.6, 'mist', 5);   // 유리 빛
  K.shape(aaRRect(16, 5.6, 6.4, 5, 1.2), 'horn', { n: 'cylx', bevel: 0, lift: .05, tex: (x, y) => (aaHash(x, y) > .8 ? -.3 : 0) });   // 코르크
  K.tube([[11.8, 10.4], [16, 11.4], [20.2, 10.4]], .9, 'linen', { ring: t => ((t * 10 | 0) % 2 ? -.3 : .1) });   // 감은 끈
  K.tube([[20, 10.8], [22.2, 12.6], [21.8, 15.8]], .55, 'linen', { lift: -.05 }).tube([[19.6, 11.4], [20.4, 14.6]], .5, 'linen', { lift: -.2 });   // 늘어진 끈
};
// ── 수도사 · 늪 구간 (갈대·연꽃·안개) ──
AA_DRAW.arm_hd_002 = K => {   // 갈대 삿갓: 갈대를 결 따라 엮은 넓은 삿갓, 갈색 끈 테, 끈에 꽂은 부들 두 대, 늘어진 턱끈
  K.tube([[8.6, 21], [10.4, 26.4], [13.6, 30]], .55, 'linen', { lift: -.2 }).tube([[23.4, 21], [21.6, 26.4], [18.4, 30]], .55, 'linen', { lift: -.2 });   // 턱끈
  const AY = 3.6, BY = 18.4, cone = aaOr(aaPoly([[16, AY], [31.2, BY], [.8, BY]]), aaEll(16, BY, 15.2, 4));
  K.shape(cone, 'reed', { bevel: .8, n: (x, y) => { const u = Math.max(-1, Math.min(1, (x - 16) / Math.max(1, (y - AY) * 1.1))); return [u * .8, -.5 + (y > BY ? .45 : 0), .45]; },
    tex: (x, y) => { const a = Math.atan2(x - 16, y - AY + 1); return ((Math.floor(a * 13 + 40) & 1) ? -.12 : .05) + ((Math.floor(Math.hypot(x - 16, (y - AY) * 1.4) * .45) % 3 === 0) ? -.22 : 0); } });
  for (let x = 1; x <= 31; x++) { const u = (x - 16) / 15.2; K.px(x, BY + 4 * Math.sqrt(Math.max(0, 1 - u * u)) - .2, 'reed', 1); }   // 테 아랫단
  K.shape(aaEll(16, AY + .6, 1.6, 1.2), 'reed', { n: 'dome', bevel: 0, lift: .2 });   // 꼭지
  const band = (x, y) => cone(x, y) && Math.abs(y - (11.4 + 1.8 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 7.6) ** 2)))) < 1.05 && Math.abs(x - 16) < 8;
  K.shape(band, 'leather', { n: 'cylx', bevel: 0, lift: .1 });   // 끈 테
  K.tube([[20.4, 13.2], [23.6, 7], [26.4, 1.4]], .5, 'moss', { lift: .05 }).tube([[22, 12.8], [26.4, 8.4], [30, 4.6]], .5, 'moss', { lift: -.05 });   // 부들 줄기
  K.tube([[22.8, 8.8], [24.8, 4.8]], 1.5, 'leather', { lift: .15 }).tube([[25.6, 9.4], [28.4, 6.6]], 1.4, 'leather', { lift: .05 });   // 부들 이삭
  K.tube([[19.4, 13.6], [17.6, 8.4], [18.4, 3.6]], [.8, .3], 'moss', { lift: .15 });   // 갈대 잎
};
AA_DRAW.arm_ch_n03 = K => {   // 갈대 도롱이: 마른 갈대를 세 겹으로 엮어 어깨부터 늘어뜨린 도롱이, 겹마다 늘어진 갈대 끝, 목에 삼끈 매듭
  const tier = (y0, y1, w0, w1, lift, ph) => {
    const hem = x => y1 + [0, 2, .6, 2.6, 1, 1.8, .2, 2.4][((x + ph) >> 0) & 7];
    const inT = (x, y) => aaPoly([[16 - w0, y0], [16 + w0, y0], [16 + w1, y1], [16 - w1, y1]])(x, y) || (y >= y1 - .5 && y < hem(x) && Math.abs(x - 16) < w1 - .6);
    K.shape((x, y) => inT(x, y) && y < hem(x), 'reed', { n: (x, y) => [(x - 16) / (w1 * 1.4), -.1 + (y - y0) / (y1 - y0) * .4, .8], bevel: .5, lift,
      tex: (x, y) => ((x + ph) % 2 ? -.26 : .1) + (aaHash(x, y >> 2) > .82 ? -.22 : 0) });
  };
  tier(17, 28, 12, 15, -.5, 1);
  tier(10.6, 20.6, 9.4, 13, -.28, 4);
  tier(4, 13.4, 6.2, 10.6, -.02, 2);
  K.shape(aaEll(16, 4.4, 4.4, 1.9), 'dark', { n: 'flat', bevel: 0, edge: false });   // 목 구멍
  K.tube([[10.6, 6.4], [16, 8.2], [21.4, 6.4]], .8, 'linen', { ring: t => ((t * 12 | 0) % 2 ? -.3 : .1) });   // 삼끈
  K.shape(aaEll(16, 8.4, 1.5, 1.3), 'linen', { n: 'dome', bevel: 0, lift: .1 });
  K.tube([[15.4, 9.4], [14.4, 13]], .5, 'linen', {}).tube([[16.6, 9.4], [17.8, 12.4]], .5, 'linen', { lift: -.1 });
};
const aaBeads = (K, pts, mats) => pts.forEach(([x, y], i) => K.shape(aaEll(x, y, 1.25, 1.2), mats[i % mats.length], { n: 'dome', bevel: 0, lift: .08, shine: .7, sharp: 6 }));
AA_DRAW.arm_gl_m02 = K => {   // 갈대 염주 손목띠: 무명천으로 마디를 감고 꽉 쥔 주먹 (앞에서), 손목에 두 바퀴 감은 갈대 마디 염주와 청록 구슬, 술
  K.shape(aaPoly([[8.2, 13], [23.4, 12], [23, 20.4], [9.2, 20.6]]), 'linen', { n: 'cylx', bevel: .8, lift: -.15, tex: aaWrap(.4, 2) });   // 손 밑
  for (const [x, y, lift] of [[10.4, 7.4, -.1], [14, 6.4, 0], [17.6, 6.4, .02], [21, 7.4, -.08]]) {   // 말아 쥔 손가락
    K.shape(aaRRect(x, y + 5.2, 3.6, 6.4, 1.6), 'skin', { n: 'cylx', bevel: .6, lift: lift - .05 });   // 접힌 가운데 마디
    K.shape(aaRRect(x, y + 1.2, 3.8, 4.4, 1.7), 'linen', { n: 'dome', bevel: .8, lift: lift + .1, tex: aaWrap(.5, x) });   // 감은 주먹 마디
  }
  K.shape(aaRRect(13.4, 16.4, 11.6, 4, 1.9, -.08), 'skin', { n: 'cyly', bevel: .8, lift: .1 });   // 엄지
  K.shape(aaRRect(10, 16.6, 5.4, 4.6, 1.8, -.08), 'linen', { n: 'cyly', bevel: .8, lift: .02, tex: aaWrap(.7) });
  K.shape(aaRRect(18.2, 15.6, 2.2, 2.4, .9), 'skin', { n: 'dome', bevel: 0, lift: .35 });   // 손톱
  K.shape(aaPoly([[9.6, 20], [22.6, 20], [22.8, 30.4], [9.2, 30.4]]), 'linen', { n: 'cylx', bevel: .6, tex: aaWrap(.25) });   // 손목
  for (const [yc, ph] of [[22.8, 0], [26.6, 1]]) {   // 염주 두 바퀴
    const pts = []; for (let x = 9.8 + ph; x <= 22.6; x += 2.6) pts.push([x, yc + Math.sin((x - 9) / 13.6 * Math.PI) * 1.4]);
    pts.forEach(([x, y], i) => (i + ph) % 3 === 1 ? K.shape(aaEll(x, y, 1.4, 1.3), 'teal', { n: 'dome', bevel: 0, lift: .1, shine: .9, sharp: 6 }) : K.shape(aaRRect(x, y, 2.2, 2.8, .8), 'reed', { n: 'cylx', bevel: 0, lift: .12, tex: (X, Y) => (Y === Math.floor(y) ? .25 : 0) }));
  }
  K.shape(aaEll(23.6, 25, 1.8, 1.8), 'teal', { n: 'dome', bevel: 0, lift: .15, shine: 1, sharp: 6 });   // 큰 구슬
  for (const [x, l] of [[23, -.05], [24, .1], [25, -.1]]) K.line(x, 26.8, x + (x - 24) * .8 + .6, 31, 'reed', l > 0 ? 4 : 2);   // 술
};
AA_DRAW.arm_bt_m02 = K => {   // 갈대 각반 (두 짝): 정강이에 댄 갈대 껍질을 끈으로 엇갈려 감고, 무릎 아래 천 매듭, 발엔 짚신
  const one = (cx, s, lift) => {
    K.shape(aaPoly([[cx - 4.2, 25.4], [cx + 4.2, 25.4], [cx + 5, 28.4], [cx - 5, 28.4]]), 'linen', { n: 'cylx', bevel: 0, lift: lift - .05 });   // 버선발
    K.shape(aaRRect(cx, 29.2, 11, 2.2, 1), 'reed', { n: 'flat', ty: -.4, bevel: 0, lift: lift - .15, tex: (x) => (x % 2 ? -.2 : .05) });   // 짚신 바닥
    K.tube([[cx, 25.6], [cx - 2.6, 27.6], [cx - 4.6, 28.4]], .55, 'reed', { lift: lift + .2 }).tube([[cx, 25.6], [cx + 2.6, 27.6], [cx + 4.6, 28.4]], .55, 'reed', { lift: lift + .1 });   // 신총
    K.shape(aaPoly([[cx - 4.6, 7.6], [cx + 4.6, 7.6], [cx + 3.6, 25.8], [cx - 3.6, 25.8]]), 'reed', { n: 'cylx', bevel: 0, lift, tex: (x, y) => ((x - Math.round(cx) + 9) % 3 === 0 ? -.4 : .04) + (aaHash(x, y >> 1) > .85 ? -.2 : 0) });   // 갈대 껍질
    for (let y = 11; y <= 23; y += 3.4) { K.line(cx - 3.8, y, cx + 3.8, y + 2.6, 'linen', 4); K.line(cx + 3.8, y, cx - 3.8, y + 2.6, 'linen', 3); }   // 엇갈린 끈
    K.shape(aaRect(cx - 4.8, 5.2, cx + 4.8, 8.8), 'linen', { n: 'cylx', bevel: 0, lift: lift + .02, tex: (x, y) => (y === 7 ? -.3 : 0) });   // 무릎 아래 천
    K.shape(aaEll(cx + s * 4.6, 7.4, 1.5, 1.4), 'linen', { n: 'dome', bevel: 0, lift: lift + .1 });   // 매듭
    K.tube([[cx + s * 5, 8.6], [cx + s * 6.4, 11.6], [cx + s * 6, 14.6]], .55, 'linen', { lift: lift - .05 }).tube([[cx + s * 4.4, 8.8], [cx + s * 4.6, 12.4]], .5, 'linen', { lift: lift - .15 });
  };
  one(9.4, -1, -.08);
  one(22.6, 1, 0);
};
AA_DRAW.arm_ck_m02 = K => {   // 늪 순례 어깨천: 어깨에 두르는 짧은 잿빛 풀색 천, 단에 매단 갈대 술, 목에 감은 삼끈과 매듭, 갈대 수
  const fold = (x, y) => [Math.sin((x - 2) * .6) * .5 + (x - 16) / 34, -.2, .8];
  const body = aaOr(aaPoly([[10.6, 5.4], [21.4, 5.4], [25.6, 10], [29.4, 19], [16, 21.6], [2.6, 19], [6.4, 10]]), aaEll(16, 18.4, 13.2, 3.6));
  for (let x = 3; x <= 29; x++) {   // 갈대 술
    const yb = 18.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 13.2) ** 2)), len = 4 + [0, 2, 1, 3, .5, 2.5][x % 6];
    K.line(x, yb, x + (x < 16 ? -.4 : .4), yb + len, 'reed', x % 2 ? 4 : 2);
  }
  K.shape(body, 'sage', { n: fold, bevel: 1.1, tex: (x, y) => (y > 18 && ((x + y) & 1) ? -.08 : 0) });
  for (let x = 3; x <= 29; x++) { const yb = 18.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 13.2) ** 2)); K.px(x, yb - .6, 'reed', x % 2 ? 3 : 4); }   // 단 테
  for (const [x, lean] of [[13.4, -.4], [16, 0], [18.6, .4]]) { K.line(x, 18.2, x + lean * 3, 12.6, 'reed', 4); K.px(x + lean * 3, 12, 'leather', 3); K.px(x + lean * 3, 11.2, 'leather', 2); }   // 갈대 수
  K.tube([[9.6, 6.4], [12.6, 8.4], [16, 8.8], [19.4, 8.4], [22.4, 6.4]], .95, 'linen', { ring: t => ((t * 26 | 0) % 2 ? -.35 : .12) });   // 삼끈
  K.shape(aaEll(16, 5, 4.8, 2), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaEll(20.4, 9, 1.5, 1.4), 'linen', { n: 'dome', bevel: 0, lift: .1 });   // 매듭
  K.tube([[20.6, 10.2], [21.8, 13.2], [21.2, 15.6]], .55, 'linen', { lift: -.05 }).tube([[21.4, 10], [23.4, 12.2]], .5, 'linen', { lift: -.15 });
};
AA_DRAW.acc_rg_n04 = K => {   // 갈대 매듭 반지: 마른 갈대 줄기를 꼰 고리, 위에 맺은 매듭과 그 사이에 낀 물빛 구슬
  aaRing(K, 16, 16.4, 3, [9.4, 5.8], [7.4, 4.2], 'reed', { tex: (x, y, s, f) => (((x + Math.round(s * 1.6) * 2 + y * 2) % 4) < 1 ? -.45 : .06) + (f ? 0 : -.15) });   // 꼰 고리
  K.shape(aaEll(12.6, 10.6, 3, 2.4), 'reed', { n: 'dome', bevel: .6, lift: .05, tex: (x, y) => ((x + y) % 3 === 0 ? -.35 : 0) });   // 매듭
  K.shape(aaEll(19.4, 10.6, 3, 2.4), 'reed', { n: 'dome', bevel: .6, lift: -.02, tex: (x, y) => ((x - y + 30) % 3 === 0 ? -.35 : 0) });
  K.tube([[10.4, 12.4], [8.6, 7.8], [9.4, 4.4]], [.7, .4], 'reed', { lift: .15 }).tube([[21.6, 12.4], [23.4, 8.4], [22.8, 5.4]], [.7, .4], 'reed', { lift: .05 });   // 매듭 끝
  K.shape(aaEll(16, 9.6, 2.8, 2.6), 'mist', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 6 });   // 물빛 구슬
};
AA_DRAW.acc_nk_n04 = K => {   // 안개 구슬 목걸이: 뿌연 물빛 구슬을 꿴 염주, 사이사이 삼끈 매듭, 가운데 큰 구슬 속에 도는 안개
  const arc = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); arc.push([16 + Math.cos(a) * 11.8, 2 + Math.sin(a) * 13]); }
  aaBeads(K, arc.filter((_, i) => i !== 7), ['mist', 'mist', 'linen']);
  K.line(16, 16.4, 16, 18, 'linen', 3);
  K.shape(aaEll(16, 22.6, 5.6, 5.6), 'mist', { n: 'dome', bevel: 1, shine: 1, sharp: 7, lift: -.05 });   // 큰 구슬
  for (let k = 0; k < 22; k++) { const a = k * .5, r = 1 + k * .16; K.px(16 + Math.cos(a) * r, 22.8 + Math.sin(a) * r * .8, 'mist', k % 3 ? 4 : 5); }   // 도는 안개
  K.shape(aaRRect(16, 16.8, 3.2, 1.8, .6), 'brass', { n: 'cyly', bevel: 0 });   // 구슬 머리
};
AA_DRAW.acc_rl_m02 = K => {   // 늪 연꽃 씨앗: 씨앗 구멍 난 연밥, 아직 붙은 분홍 꽃잎, 휘어 내려간 줄기, 물방울
  const petal = (a, b, w, lift) => K.tube([a, [(a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3 + 1], b], t => w * Math.sin(Math.PI * (.22 + .78 * t)) + .3, 'lotus', { lift, ring: t => t * .55 - .2 });
  K.tube([[16, 21], [15.8, 25], [13, 28.6], [9.4, 30.4]], [1.3, 1], 'moss', { lift: -.25 });   // 줄기
  petal([12, 16], [3.6, 19.4], 3.4, -.15);   // 뒤 꽃잎
  petal([20, 16], [28.6, 18.4], 3.2, -.22);
  K.shape(aaPoly([[7, 11], [25, 11], [19, 22], [13, 22]]), 'moss', { n: 'cylx', bevel: .6, tex: (x, y) => ((Math.round((x - 16) * 9 / (y + 4)) & 1) ? -.25 : .05) });   // 연밥 몸 (골)
  K.shape(aaEll(16, 11, 9, 3.9), 'moss', { n: 'flat', ty: -.7, bevel: 1, lift: .3 });   // 윗면
  for (const [x, y] of [[11, 10], [14.6, 9], [18.4, 9], [21.4, 10], [12.6, 12.2], [16.4, 11.4], [20, 12.2]]) { K.px(x, y, 'moss', 0); K.px(x + 1, y, 'moss', 1); K.px(x + 1, y + 1, 'horn', 4); }   // 씨앗 구멍
  petal([14.2, 19.6], [9.4, 25.6], 3, .1);   // 앞 꽃잎
  K.shape(aaEll(23.6, 25, 1.2, 1.5), 'mist', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 6 });   // 물방울
  K.px(18, 8.2, 'mist', 5);
};

// ── 수도사 · 협곡·모래 구간 (모래 빛 천·붉은 돌·조롱박) ──
AA_DRAW.arm_hd_m03 = K => {   // 사막 순례 삿갓: 모래 빛 갈대 삿갓, 붉은 끈 테, 뒤로 어깨까지 늘어진 햇볕 가리개 천 (단에 붉은 줄)
  const hem = x => 27.4 + Math.sin(x * .55) * 1.3 + (Math.abs(x - 16) > 11 ? -(Math.abs(x - 16) - 11) * .8 : 0);
  const veil = (x, y) => aaPoly([[9.6, 16], [22.4, 16], [30.4, 27], [1.6, 27]])(x, y) && y < hem(x) + 1.6;
  K.shape(veil, 'bone', { n: (x, y) => [Math.sin((x - 2) * .7) * .8 + (x - 16) / 24, -.1, .6], bevel: .9, lift: -.16 });   // 가리개 천 (세로 주름, 바람에 끝이 들림)
  for (let x = 1; x <= 31; x++) for (let y = 20; y < 32; y++) if (veil(x + .5, y + .5) && Math.abs(y + .5 - (hem(x + .5) - .4)) < 1) K.px(x, y, 'crimson', y < hem(x + .5) - .4 ? 3 : 2);   // 단의 붉은 줄
  K.shape(aaAnd(aaEll(16, 17.6, 8.6, 3.4), aaRect(0, 17.6, 32, 32)), 'dark', { n: 'flat', bevel: 0, edge: false, lift: -.3 });   // 삿갓 밑 그늘
  const AY = 3.6, BY = 17.6, cone = aaOr(aaPoly([[16, AY], [31.2, BY], [.8, BY]]), aaEll(16, BY, 15.2, 3.8));
  K.shape(cone, 'sand', { bevel: .8, n: (x, y) => { const u = Math.max(-1, Math.min(1, (x - 16) / Math.max(1, (y - AY) * 1.1))); return [u * .8, -.5 + (y > BY ? .45 : 0), .45]; },
    tex: (x, y) => { const a = Math.atan2(x - 16, y - AY + 1); return ((Math.floor(a * 13 + 40) & 1) ? -.12 : .05) + ((Math.floor(Math.hypot(x - 16, (y - AY) * 1.4) * .45) % 3 === 0) ? -.22 : 0); } });
  for (let x = 1; x <= 31; x++) { const u = (x - 16) / 15.2; K.px(x, BY + 3.8 * Math.sqrt(Math.max(0, 1 - u * u)) - .2, 'sand', 1); }   // 테 아랫단
  K.shape(aaEll(16, AY + .6, 1.6, 1.2), 'sand', { n: 'dome', bevel: 0, lift: .2 });   // 꼭지
  const band = (x, y) => cone(x, y) && Math.abs(y - (10.8 + 1.8 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 7.6) ** 2)))) < 1.15 && Math.abs(x - 16) < 8;
  K.shape(band, 'crimson', { n: 'cylx', bevel: 0, lift: .15 });   // 붉은 끈 테
  K.shape(aaEll(22.6, 12.6, 1.5, 1.3), 'crimson', { n: 'dome', bevel: 0, lift: .2 });   // 매듭
  K.tube([[23.4, 13.4], [25, 16], [24.4, 19.6]], .55, 'crimson', { lift: .05 });
};
AA_DRAW.arm_ch_m03 = K => {   // 사막 순례 도복: 헐렁한 모래 빛 도복, 넓은 소매, 엇갈려 여민 깃, 흰 목도리, 붉은 허리 천과 늘어진 두 자락, 단에 붉은 줄
  for (const s of [-1, 1]) {   // 넓은 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(6.6), 5.4], [X(10.4), 6], [X(15.4), 19], [X(15.6), 23], [X(10), 23.4], [X(8.4), 14]]), 'sand', { n: (x, y) => [s * .5, .05, .85], bevel: 1, lift: s > 0 ? -.12 : 0, tex: (x, y) => (Math.abs(x - X(12)) < .6 && y > 12 ? -.3 : 0) });
    K.shape(aaPoly([[X(10.4), 21.6], [X(15.4), 21.2], [X(15.4), 23], [X(10.4), 23.4]]), 'crimson', { n: 'flat', bevel: 0, lift: -.05 });   // 소매 끝 붉은 줄
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24, 8], [24.6, 28.4], [25.6, 30.6], [6.4, 30.6], [7.4, 28.4], [8, 8]]), 'sand', { n: 'cylx', bevel: 1.1, tex: (x, y) => (Math.sin(x * 1.3) > .82 && y > 21 ? -.25 : 0) });   // 몸판
  K.shape(aaRect(6.6, 27.4, 25.4, 28.6), 'crimson', { n: 'cylx', bevel: 0, lift: -.05, edge: false });   // 단 줄
  K.line(12, 5.4, 19.6, 17.4, 'sand', 1).line(12.6, 5, 20, 17, 'sand', 4);   // 엇갈린 깃 (왼섶이 위로)
  K.line(20.2, 5.6, 17.2, 10.4, 'sand', 1);
  K.shape(aaRect(7.6, 17.4, 24.4, 21.2), 'crimson', { n: 'cyly', bevel: 0, lift: .05, tex: (x, y) => (y === 19 ? -.25 : 0) });   // 붉은 허리 천
  K.shape(aaEll(11.6, 19.4, 2.2, 1.9), 'crimson', { n: 'dome', bevel: 0, lift: .2 });   // 매듭
  K.tube([[11, 21], [10.2, 24.6], [11, 28.4]], [1.2, .9], 'crimson', { lift: .05, ring: t => (t > .45 && t < .55 ? -.4 : 0) }).tube([[12.4, 21], [13.6, 24], [13.2, 26.8]], [1.1, .8], 'crimson', { lift: -.12 });
  K.shape(aaAnd(aaEll(16, 5.6, 7.6, 3.4), aaNot(aaEll(16, 4.6, 4, 1.6))), 'bone', { n: 'cyly', bevel: .8, lift: .08, tex: (x, y) => ((x * 2 + y) % 5 === 0 ? -.35 : 0) });   // 흰 목도리
  K.shape(aaEll(16, 4.6, 4, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[20.6, 7.4], [22, 11], [21.4, 15.4]], [1.7, 1.2], 'bone', { lift: -.02, ring: t => ((t * 6 | 0) % 2 ? -.25 : .05) });   // 목도리 끝자락
};
const aaWrapHand = (K, mirror, cloth) => {   // 손가락 끝만 내놓고 천을 감은 손 (mirror: 엄지가 오른쪽)
  const X = x => (mirror ? 32 - x : x);
  const fing = [[[10.6, 13], [10.2, 8], [10.4, 5]], [[13.6, 12], [13.6, 6], [13.7, 3]], [[16.8, 12], [17, 6], [17.2, 3.4]], [[19.8, 13], [20.2, 8.6], [20.6, 6]]];
  fing.forEach((p, i) => { const q = p.map(([x, y]) => [X(x), y]); K.tube(q, 1.35, 'skin', { lift: (i === 0 || i === 3 ? -.06 : 0) - (mirror ? .04 : 0) }); K.tube(q, 1.55, cloth, { t1: .52, lift: -.02, tex: aaWrap(mirror ? -.3 : .3, i) }); });
  const th = [[9.6, 18], [6.8, 15], [5.4, 11.4]].map(([x, y]) => [X(x), y]);
  K.tube(th, [1.7, 1.3], 'skin', { lift: mirror ? -.12 : 0 }); K.tube(th, [1.9, 1.5], cloth, { t1: .55, tex: aaWrap(mirror ? -.5 : .5), lift: mirror ? -.1 : 0 });
  K.shape(aaPoly([[8.6, 11.8], [21.6, 11.8], [21.4, 19], [16, 20.4], [9.2, 19]].map(([x, y]) => [X(x), y])), cloth, { n: 'dome', bevel: 1.4, tex: aaWrap(mirror ? -.42 : .42) });   // 손등
  K.shape(aaPoly([[9.6, 18.8], [21, 18.8], [21.6, 29.4], [9, 29.4]].map(([x, y]) => [X(x), y])), cloth, { n: 'cylx', bevel: .6, tex: aaWrap(mirror ? -.22 : .22, 1) });   // 손목
};
AA_DRAW.arm_gl_m03 = K => {   // 붉은 염주 손목띠: 흙빛 무명천을 감은 손, 손목에 두 바퀴 감은 붉은 돌 염주, 호박빛 큰 구슬과 붉은 술
  aaWrapHand(K, true, 'sand');
  for (const [yc, ph] of [[22.4, 0], [26.2, 1]]) {
    for (let k = 0, x = 11 + ph; x <= 23; x += 2.4, k++) { const y = yc + Math.sin((x - 10.4) / 13 * Math.PI) * 1.4;
      K.shape(aaEll(x, y, 1.3, 1.25), (k + ph) % 2 ? 'redshell' : 'crimson', { n: 'dome', bevel: 0, lift: .1, shine: .9, sharp: 6 }); }
  }
  K.shape(aaEll(9.4, 24.4, 2, 2), 'gourd', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 6 });   // 호박빛 큰 구슬
  for (const [x, l] of [[8.4, 2], [9.4, 4], [10.4, 2]]) K.line(x, 26.4, x + (x - 9.4) * .9 - .6, 31, 'crimson', l);   // 붉은 술
};
AA_DRAW.arm_bt_m03 = K => {   // 모래 짚신 (두 짝, 옆에서): 두 겹으로 삼은 두툼한 바닥, 붉은 신총 끈, 뒤꿈치에 감은 모래 빛 천과 늘어진 붉은 끈
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.4), Y(26.6)], [X(26), Y(26.6)], [X(28.6), Y(25.6)], [X(29), Y(27.6)], [X(27.4), Y(29.8)], [X(5), Y(29.8)], [X(3), Y(28.6)]]), 'gourd', { n: 'cyly', bevel: 0, lift: lift - .35, tex: (x) => ((x - dx) % 2 ? -.2 : .05) });   // 아래 겹 바닥
    K.shape(aaPoly([[X(3.4), Y(24)], [X(24), Y(24)], [X(27.4), Y(22.6)], [X(29), Y(24)], [X(28.2), Y(26.8)], [X(5), Y(26.8)], [X(3), Y(25.8)]]), 'sand', { n: 'cyly', bevel: 0, lift: lift - .05,
      tex: (x, y) => ((x - dx) % 2 ? -.3 : .06) });   // 위 겹 (볏짚 결)
    K.shape(aaEll(X(15.8), Y(23.8), 12, 1.5), 'sand', { n: 'flat', bevel: 0, lift: lift - .5, edge: false, tex: (x) => (x % 3 === 0 ? -.2 : 0) });   // 발 닿는 자리
    K.shape(aaPoly([[X(3.2), Y(24.4)], [X(3.4), Y(17.6)], [X(6.2), Y(16.8)], [X(8.8), Y(19.4)], [X(9.2), Y(24.4)]]), 'sand', { n: 'cylx', bevel: .6, lift: lift + .05, tex: (x, y) => (y % 2 ? -.3 : .08) });   // 뒤꿈치 울
    for (const x of [12, 16.4, 20.8]) K.tube([[X(x - 1.3), Y(24)], [X(x), Y(19.4)], [X(x + 1.3), Y(24)]], .75, 'crimson', { lift: lift + .1, ring: t => ((t * 7 | 0) % 2 ? -.28 : .1) });   // 신총 고리
    K.tube([[X(7.8), Y(18.4)], [X(12), Y(19.6)], [X(16.4), Y(19.8)], [X(20.8), Y(20.2)], [X(24.6), Y(21.2)], [X(27.6), Y(22.8)]], .75, 'crimson', { lift: lift + .2, ring: t => ((t * 26 | 0) % 2 ? -.3 : .12) });   // 꿴 끈
    K.shape(aaEll(X(7.6), Y(18.2), 1.4, 1.3), 'crimson', { n: 'dome', bevel: 0, lift: lift + .25 });   // 매듭
    K.tube([[X(7), Y(19.2)], [X(4.4), Y(21)], [X(2.4), Y(23.4)]], .55, 'crimson', { lift: lift }).tube([[X(7.2), Y(19.4)], [X(5.6), Y(22.8)]], .5, 'crimson', { lift: lift - .15 });   // 늘어진 끈
  };
  one(-1.6, -11.6, -.2);
  one(1, .4, 0);
};
AA_DRAW.arm_ck_m03 = K => {   // 사막 순례 어깨천: 어깨·등을 덮는 모래 빛 천, 목덜미에 내린 두건, 단에 짜 넣은 붉은 줄 둘과 술
  const fold = (x, y) => [Math.sin((x - 2) * .6) * .5 + (x - 16) / 34, -.2, .8];
  const body = aaOr(aaPoly([[10.6, 6], [21.4, 6], [25.6, 10.4], [29.4, 20], [16, 22.6], [2.6, 20], [6.4, 10.4]]), aaEll(16, 19.4, 13.2, 3.6));
  for (let x = 3; x <= 29; x++) {   // 술
    const yb = 19.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 13.2) ** 2)), len = 3 + [0, 2, 1, 2.6, .5, 1.6][x % 6];
    K.line(x, yb, x + (x < 16 ? -.3 : .3), yb + len, 'sand', x % 2 ? 4 : 2);
  }
  K.shape(body, 'sand', { n: fold, bevel: 1.1 });
  for (const off of [2.2, 4.2]) for (let x = 3; x <= 29; x++) { const yb = 19.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 13.2) ** 2)) - off; if (K.has(x, Math.round(yb))) K.px(x, yb, 'crimson', off < 3 ? 3 : 2); }   // 붉은 줄 둘
  K.shape(aaAnd(aaEll(16, 6.6, 8.8, 5.4), aaRect(0, 0, 32, 10.4)), 'sand', { n: 'dome', bevel: 1.2, lift: -.1 });   // 내린 두건
  K.line(16, 1.6, 16, 4.4, 'sand', 1);
  K.shape(aaAnd(aaEll(16, 8.6, 6.8, 2.4), aaRect(0, 7.4, 32, 12)), 'sand', { n: 'cyly', bevel: 0, lift: .15 });   // 깃
  K.shape(aaEll(16, 7.8, 4, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const x of [12.6, 19.4]) K.shape(aaEll(x, 11.4, 1.1, 1), 'crimson', { n: 'dome', bevel: 0, lift: .15 });   // 붉은 단추
  K.line(13.6, 11.4, 18.4, 11.4, 'crimson', 2);
};
AA_DRAW.acc_rg_m03 = K => {   // 모래 매듭 반지: 모래 빛 끈을 세 가닥으로 땋은 고리, 위 매듭 사이에 낀 오아시스 물빛 돌
  aaRing(K, 16, 16.4, 3.2, [9.6, 6], [7.4, 4.2], 'sand', { tex: (x, y, s, f) => ((((x + y * 2 + Math.round(s * 2)) % 6) + 6) % 6 < 2 ? -.42 : (x + y) % 3 === 0 ? .15 : 0) + (f ? 0 : -.15) });   // 땋은 고리
  for (const [x, l] of [[12.2, .08], [19.8, -.02]]) K.shape(aaEll(x, 10.8, 2.6, 2.2), 'sand', { n: 'dome', bevel: .6, lift: l, tex: (X, Y) => ((X + Y * 2) % 3 === 0 ? -.35 : 0) });   // 매듭
  K.shape(aaEll(16, 9.8, 3.4, 2.8), 'gourd', { n: 'dome', bevel: 0, lift: -.3 });   // 물림
  K.shape(aaEll(16, 9.4, 2.6, 2.2), 'teal', { n: 'dome', bevel: 0, lift: .25, shine: 1, sharp: 6 });   // 물빛 돌
};
AA_DRAW.acc_nk_m03 = K => {   // 붉은 돌 염주: 반들한 붉은 돌을 꿴 염주, 가운데 호박빛 큰 구슬과 붉은 술
  const arc = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); arc.push([16 + Math.cos(a) * 11.8, 1.8 + Math.sin(a) * 12.4]); }
  arc.forEach(([x, y], i) => { if (i === 7) return; K.shape(aaEll(x, y, 1.35, 1.3), i % 2 ? 'crimson' : 'redshell', { n: 'dome', bevel: 0, lift: .08, shine: .9, sharp: 6 }); });
  K.shape(aaEll(16, 18.4, 3.4, 3.2), 'gourd', { n: 'dome', bevel: .6, lift: .15, shine: 1, sharp: 6 });   // 호박빛 큰 구슬
  K.shape(aaRRect(16, 22.6, 2.6, 1.8, .6), 'crimson', { n: 'cyly', bevel: 0, lift: .1 });   // 술 머리
  for (let x = 13.6; x <= 18.4; x += 1) K.line(x, 23.4, x + (x - 16) * .5, 30.6 - Math.abs(x - 16) * .3, 'crimson', Math.round(x) % 2 ? 3 : 2);   // 붉은 술
  K.line(16, 23.6, 16, 30.4, 'crimson', 4);
};
AA_DRAW.acc_rl_m03 = K => {   // 순례자의 조롱박: 잘록한 조롱박, 나무 마개, 허리에 감은 붉은 끈과 어깨 끈 고리
  K.tube([[13.4, 14.6], [8.4, 11], [8, 5.4], [11.6, 2.6], [15, 4.4]], .6, 'crimson', { lift: -.15, ring: t => ((t * 20 | 0) % 2 ? -.3 : .08) });   // 어깨 끈 고리
  K.shape(aaEll(16, 22.4, 8.6, 8), 'gourd', { n: 'dome', bevel: 1.4, shine: .6, sharp: 10 });   // 아래 배
  K.shape(aaEll(16, 11.6, 5.4, 5), 'gourd', { n: 'dome', bevel: 1.2, lift: .05, shine: .6, sharp: 10 });   // 위 배
  K.shape(aaRect(13.6, 4.4, 18.4, 7.4), 'gourd', { n: 'cylx', bevel: 0, lift: -.05 });   // 목
  K.shape(aaRRect(16, 3.4, 4.6, 3, 1), 'horn', { n: 'cylx', bevel: 0, lift: .1, tex: (x, y) => (aaHash(x, y) > .75 ? -.3 : 0) });   // 나무 마개
  K.tube([[10.8, 15.6], [16, 16.6], [21.2, 15.6]], .95, 'crimson', { ring: t => ((t * 12 | 0) % 2 ? -.3 : .1) });   // 허리 끈
  K.shape(aaEll(19.6, 16.6, 1.6, 1.4), 'crimson', { n: 'dome', bevel: 0, lift: .2 });
  K.tube([[20, 17.8], [21.4, 21], [20.6, 23.4]], .55, 'crimson', { lift: -.05 });
  K.line(10.4, 19, 9.6, 24.6, 'gourd', 5).line(9.6, 24.6, 10.6, 27, 'gourd', 4);   // 빛
};

// ── 수도사 · 성채·서리 구간 (흰 털·쪽빛 무명·얼음 구슬) ──
const aaFur = (x, y) => (aaHash(x, y) > .86 ? -.26 : aaHash(y, x) > .8 ? .12 : 0) + (((x + y * 2) % 5) === 0 ? -.14 : 0) + .06;   // 흰 털결
const aaFluff = (K, cx, cy, rx, ry, lift = 0, n = 'dome') => {   // 둥근 털 뭉치 (가장자리가 보송보송)
  const fz = (x, y) => { const a = Math.atan2(y - cy, x - cx), w = 1 + Math.sin(a * 7 + cx) * .1 + Math.sin(a * 13 + cy) * .06; return ((x - cx) / (rx * w)) ** 2 + ((y - cy) / (ry * w)) ** 2 <= 1; };
  K.shape(fz, 'snow', { n, bevel: Math.min(rx, ry) * .45, lift, tex: aaFur });
};
AA_DRAW.arm_hd_m04 = K => {   // 설산 수행 머리띠: 흰 털을 두툼하게 덧댄 고리, 귀를 덮는 털 뭉치 둘, 이마의 얼음 결정, 뒤에서 날리는 쪽빛 끝자락
  for (const [pts, r, lift] of [[[[23.4, 9], [26.4, 13], [26, 19], [28.6, 24.4], [27.6, 30.4]], [1.6, 1.1], -.2], [[[24.6, 8.6], [28.8, 11.6], [29.6, 17], [31, 22]], [1.6, 1.1], -.08]])
    K.tube(pts, r, 'slate', { lift, ring: t => (Math.sin(t * 15) > .55 ? -.4 : 0) });   // 쪽빛 끝자락 (뒤로)
  const cx = 15, cy = 9.4;
  aaRing(K, cx, cy, 4.4, [11.4, 6.2], [9.2, 4.6], 'snow', { tex: (x, y, s, f) => aaFur(x, y) + (!f ? -.25 : 0) });   // 털 고리
  for (let a = 0; a < 6.283; a += .42) { const x = cx + Math.cos(a) * 11.4, y = cy + Math.sin(a) * 6.2 + (Math.sin(a) > 0 ? 4.4 : 0); if (Math.sin(a) < -.2) continue; K.shape(aaEll(x, y, 1.4, 1.2), 'snow', { n: 'dome', bevel: 0, lift: -.05, tex: aaFur }); }   // 보송한 가장자리
  aaFluff(K, 4.8, 15.6, 4.4, 5.4, -.04);   // 왼 귀 털
  aaFluff(K, 25.4, 15.4, 4.4, 5.4, .1);   // 오른 귀 털
  K.shape(aaEll(23.6, 8.2, 2.2, 2), 'slate', { n: 'dome', bevel: .6, lift: -.05 });   // 뒤 매듭
  const cr = aaPoly([[15, 11.6], [18, 16.6], [15, 22.2], [12, 16.6]]);   // 이마 얼음 결정
  K.shape(cr, 'ice', { n: (x, y) => [x < 15 ? -.6 : .5, y < 16.6 ? -.6 : .35, .6], bevel: 0, lift: .2, shine: 1, sharp: 5 });
  K.line(10.4, 16.6, 12, 16.6, 'ice', 4).line(18, 16.6, 19.6, 16.6, 'ice', 3);   // 곁가지
  K.line(11.6, 13.6, 12.8, 14.6, 'ice', 4).line(18.4, 13.6, 17.2, 14.6, 'ice', 4);
  K.px(14, 14, 'ice', 5).px(15, 12, 'ice', 5);
};
AA_DRAW.arm_ch_m04 = K => {   // 털 덧댄 도복: 쪽빛 무명을 가로로 누빈 긴 도복, 넓은 소매 끝 흰 털, 깃을 따라 두툼한 흰 털, 붉은 허리 천
  const quilt = (x, y) => (y % 4 === 0 ? -.32 : 0) + (Math.sin(x * 1.3) > .86 && y > 21 ? -.2 : 0);
  for (const s of [-1, 1]) {   // 넓은 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(6.6), 5.4], [X(10.4), 6], [X(15.2), 18.6], [X(15.4), 21], [X(10.2), 21.6], [X(8.4), 14]]), 'slate', { n: (x, y) => [s * .5, .05, .85], bevel: 1, lift: s > 0 ? -.12 : 0, tex: quilt });
    aaFluff(K, X(12.8), 22.2, 3.4, 2.3, s > 0 ? -.05 : .05, 'cylx');   // 소맷부리 털
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24, 8], [24.4, 27], [25.4, 30.6], [6.6, 30.6], [7.6, 27], [8, 8]]), 'slate', { n: 'cylx', bevel: 1.1, tex: quilt });   // 몸판
  K.shape(aaRect(6.8, 28.6, 25.2, 30.6), 'slate', { n: 'cylx', bevel: 0, lift: -.3, edge: false });   // 단
  K.shape(aaRect(7.6, 17.4, 24.4, 21), 'crimson', { n: 'cyly', bevel: 0, lift: .05, tex: (x, y) => (y === 19 ? -.25 : 0) });   // 붉은 허리 천
  K.shape(aaEll(20.6, 19.2, 2.1, 1.8), 'crimson', { n: 'dome', bevel: 0, lift: .2 });   // 매듭
  K.tube([[21, 21], [21.8, 24.6], [21, 28]], [1.2, .9], 'crimson', { lift: .05 }).tube([[19.8, 21], [19, 24], [19.4, 26.6]], [1.1, .8], 'crimson', { lift: -.12 });
  for (let i = 0; i <= 7; i++) { const t = i / 7, x = 10.6 + t * 8.6, y = 4.4 + t * 12.4; K.shape(aaEll(x, y, 2.3, 1.9), 'snow', { n: 'dome', bevel: .5, lift: .05 - t * .08, tex: aaFur }); }   // 엇갈린 깃 털 (왼섶 위로)
  for (let i = 0; i <= 3; i++) { const t = i / 3, x = 21.2 - t * 3.6, y = 4.6 + t * 5; K.shape(aaEll(x, y, 2, 1.7), 'snow', { n: 'dome', bevel: .4, lift: -.06, tex: aaFur }); }
  K.shape(aaAnd(aaEll(16, 4.2, 6.4, 2.6), aaNot(aaEll(16, 3.6, 3.6, 1.4))), 'snow', { n: 'cyly', bevel: .6, lift: .1, tex: aaFur });   // 목 둘레 털
  K.shape(aaEll(16, 3.6, 3.6, 1.4), 'dark', { n: 'flat', bevel: 0, edge: false });
};
AA_DRAW.arm_gl_m04 = K => {   // 털 손목 붕대: 무명 붕대를 감은 손, 손목에 끼운 흰 털 토시, 쪽빛 끈 매듭과 늘어진 끈
  aaWrapHand(K, false, 'linen');
  aaFluff(K, 15.4, 24.8, 8.6, 5.4, .08, 'cylx');   // 털 토시
  K.tube([[8.2, 23.6], [12, 25.4], [16, 25.8], [20, 25.4], [23.4, 23.8]], .75, 'slate', { lift: .2, ring: t => ((t * 18 | 0) % 2 ? -.3 : .1) });   // 쪽빛 끈
  K.shape(aaEll(21.6, 25, 1.6, 1.4), 'slate', { n: 'dome', bevel: 0, lift: .25 });   // 매듭
  K.tube([[22, 26.4], [23.6, 28.6], [23, 31]], .55, 'slate', { lift: .05 }).tube([[22.8, 26], [25.4, 27.6], [26.6, 30.4]], .55, 'slate', { lift: -.05 });
};
AA_DRAW.arm_bt_m04 = K => {   // 눈길 각반 (두 짝): 흰 털 버선에 쪽빛 끈을 엇갈려 감은 정강이, 발밑에 나뭇가지를 휘어 엮은 둥근 설피
  const shoe = (cx, cy, lift) => {   // 설피: 비스듬히 누운 둥근 나무 테, 안은 엮은 끈 (사이로 비침)
    const o = aaEll(cx, cy, 7.4, 4.8), i = aaEll(cx, cy, 5.8, 3.4);
    K.shape(aaAnd(o, aaNot(i)), 'horn', { n: (x, y) => [(x - cx) / 9, (y - cy) / 5, .7], bevel: 0, lift: lift + .15, tex: (x, y) => ((x * 2 + y) % 5 === 0 ? -.3 : .05) });   // 휜 나무 테
    for (let x = Math.floor(cx - 6); x <= cx + 6; x++) for (let y = Math.floor(cy - 4); y <= cy + 4; y++) if (i(x + .5, y + .5) && ((((x - y) % 3) + 3) % 3 === 0 || (((x + y) % 3) + 3) % 3 === 0)) K.px(x, y, 'linen', y > cy ? 4 : 2);   // 엮은 끈
  };
  const one = (cx, cy, top, lift) => {
    shoe(cx, cy, lift - .1);
    K.shape(aaPoly([[cx - 3, cy - 3], [cx + 3, cy - 3], [cx + 3.4, cy + .4], [cx - 3.4, cy + .4]]), 'snow', { n: 'cylx', bevel: 0, lift: lift - .05, tex: aaFur });   // 털 버선발
    K.shape(aaPoly([[cx - 3.4, top], [cx + 3.4, top], [cx + 3, cy - 2.6], [cx - 3, cy - 2.6]]), 'snow', { n: 'cylx', bevel: 0, lift: lift + .1, tex: (x, y) => (aaHash(x, y) > .8 ? -.2 : 0) });   // 털 버선 정강이
    for (let y = top + 4.2; y <= cy - 7; y += 5.2) { K.line(cx - 3.2, y, cx + 3.2, y + 2.8, 'slate', 3); K.line(cx + 3.2, y, cx - 3.2, y + 2.8, 'slate', 2); }   // 엇갈린 쪽빛 끈
    K.tube([[cx - 3.4, cy - .8], [cx, cy + .2], [cx + 3.4, cy - .8]], .7, 'slate', { lift: lift + .2 });   // 설피 묶은 끈
    aaFluff(K, cx, top + .8, 4.8, 2.6, lift + .1, 'dome');   // 무릎 아래 털 단
  };
  one(9, 22.6, 1.6, -.2);
  one(22.6, 26.4, 5.4, 0);
};
AA_DRAW.arm_ck_m04 = K => {   // 설산 어깨 털: 흰 표범 털가죽을 통째로 걸친 어깨 털, 위에 머리 가죽(둥근 귀·옅은 눈), 양옆으로 늘어진 앞발, 잿빛 고리 얼룩
  const body = aaOr(aaPoly([[8.4, 9], [23.6, 9], [27.4, 12.4], [30.2, 21.6], [16, 24.6], [1.8, 21.6], [4.6, 12.4]]), aaEll(16, 21.2, 14.2, 3.6));
  K.shape(body, 'snow', { n: (x, y) => [Math.sin((x - 2) * .55) * .35 + (x - 16) / 30, -.2, .8], bevel: 1.2, lift: -.06, tex: aaFur });
  for (let x = 3; x <= 29; x += 2) { const yb = 21.2 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 14.2) ** 2)); K.shape(aaEll(x, yb + .4, 1.2, 1.5), 'snow', { n: 'dome', bevel: 0, lift: -.12, tex: aaFur }); }   // 털 단
  const ros = (x, y) => { for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1]]) if (K.has(x + dx, y + dy)) K.px(x + dx, y + dy, 'stone', (dx + dy) & 1 ? 3 : 4); };
  for (const [x, y] of [[11, 14.6], [21, 14.6], [16, 19], [9, 21], [23, 21], [16, 13.4]]) ros(x, y);   // 표범 고리 얼룩
  for (const s of [-1, 1]) {   // 양옆으로 늘어진 앞발
    const X = x => 16 + s * x, lift = s > 0 ? -.02 : .1;
    K.tube([[X(10.6), 10], [X(11.6), 17], [X(11.4), 24.4]], [2.4, 2], 'snow', { lift, tex: aaFur });
    K.shape(aaEll(X(11.4), 26.2, 2.8, 2.3), 'snow', { n: 'dome', bevel: .6, lift: lift + .05, tex: aaFur });   // 발
    for (const d of [-1.5, 0, 1.5]) K.px(Math.round(X(11.4) + d), 28.4, 'bone', 4).px(Math.round(X(11.4) + d), 29, 'dark', 2);   // 발톱
    ros(Math.round(X(11.4)), 18);
  }
  for (const s of [-1, 1]) aaFluff(K, 16 + s * 4.4, 2.8, 2, 1.8, .05);   // 둥근 귀
  for (const s of [-1, 1]) K.px(Math.round(16 + s * 4.4 - (s > 0 ? 1 : 0)), 3, 'stone', 2);   // 귀 안
  K.shape(aaEll(16, 7, 6.2, 4.6), 'snow', { n: 'dome', bevel: 1.2, lift: .1, tex: aaFur });   // 머리
  K.shape(aaEll(16, 9.4, 3.2, 2.2), 'snow', { n: 'dome', bevel: .6, lift: .25 });   // 주둥이
  K.shape(aaEll(16, 8.4, 1.2, .9), 'lotus', { n: 'dome', bevel: 0, lift: -.1 });   // 코
  for (const s of [-1, 1]) { const x = Math.round(16 + s * 2.8 - (s > 0 ? 1 : 0)); K.px(x, 6, 'dark', 1).px(x + s, 6, 'ice', 4).px(x - s, 6, 'dark', 2); }   // 옅은 눈
  for (const [x, y] of [[14, 4], [16, 3.6], [18, 4], [12, 7.4], [20, 7.4]]) K.px(x, Math.round(y), 'stone', 3);   // 이마 점
};
AA_DRAW.acc_rg_m04 = K => {   // 털실 매듭 반지: 흰 털실과 쪽빛 털실을 꼬아 만든 고리, 위 매듭에 낀 작은 얼음 구슬
  const ring = { tex: (x, y, s, f) => (((x + y) % 3 === 0) ? -.25 : 0) + (f ? 0 : -.2) };
  aaRing(K, 16, 16.4, 3.4, [9.8, 6.2], [7.2, 4], 'slate', ring);
  aaRing(K, 16, 16.4, 3.4, [9.8, 6.2], [7.2, 4], 'snow', { ...ring, lift: .05, cut: (x, y) => ((((x + y * 2) % 6) + 6) % 6) < 3 });   // 꼰 흰 실
  for (const [x, l] of [[12.4, .08], [19.6, -.02]]) aaFluff(K, x, 10.6, 2.8, 2.4, l);   // 매듭
  K.tube([[19.6, 12.6], [21.4, 15.4], [20.6, 18]], .6, 'slate', { lift: .1 }).tube([[20.4, 12.4], [23, 14.6], [23.4, 17.4]], .6, 'snow', { lift: .05 });   // 늘어진 실
  K.shape(aaEll(16, 9.8, 3, 2.6), 'ice', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 6 });   // 얼음 구슬
  K.px(15, 8.6, 'ice', 5);
};
AA_DRAW.acc_nk_m04 = K => {   // 얼음 구슬 염주: 맑은 얼음 구슬과 쪽빛 구슬을 꿴 염주, 가운데 길쭉한 얼음 결정과 흰 털 술
  const arc = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); arc.push([16 + Math.cos(a) * 11.8, 1.8 + Math.sin(a) * 12.4]); }
  arc.forEach(([x, y], i) => { if (i === 7) return; K.shape(aaEll(x, y, 1.4, 1.35), i % 2 ? 'slate' : 'ice', { n: 'dome', bevel: 0, lift: i % 2 ? .15 : .05, shine: 1, sharp: 6 }); });
  const cr = aaPoly([[16, 12.6], [19, 15.6], [19, 22.6], [16, 27.6], [13, 22.6], [13, 15.6]]);   // 얼음 결정 (육각 기둥)
  K.shape(cr, 'ice', { n: (x, y) => [x < 14.6 ? -.7 : x > 17.4 ? .7 : 0, y < 15.6 ? -.7 : y > 22.6 ? .5 : 0, .55], bevel: 0, lift: .15, shine: 1, sharp: 5 });
  K.line(14.6, 14.2, 14.6, 24, 'ice', 5).line(17.4, 16, 17.4, 25, 'ice', 2);   // 모서리
  K.shape(aaRRect(16, 12, 3, 1.6, .6), 'slate', { n: 'cyly', bevel: 0, lift: .1 });   // 고리
};
AA_DRAW.acc_rl_m04 = K => {   // 얼음 속 꽃: 모난 얼음 덩이 속에 얼어붙은 붉은 꽃, 덩이를 묶은 삼끈과 고리
  K.tube([[13, 7], [10.6, 3.6], [13.6, 1.4], [16.4, 3.4], [15.6, 6.6]], .6, 'linen', { lift: -.1, ring: t => ((t * 16 | 0) % 2 ? -.3 : .08) });   // 고리
  const blk = aaPoly([[9, 7.4], [21.6, 6], [27.4, 13], [26.4, 25.4], [18, 30.6], [6.4, 27.2], [4.4, 14.4]]);
  const fc = (x, y) => (y < 10.6 + (x - 9) * .1 ? 0 : x > 21.4 - (y - 10) * .2 ? 1 : 2);   // 면: 0 윗면 · 1 오른 옆면 · 2 앞면
  K.shape(blk, 'ice', { n: (x, y) => [[0, -.8, .5], [.75, -.1, .6], [-.15, 0, .95]][fc(x, y)], bevel: 0, lift: -.18 });   // 얼음 덩이
  for (let a = 0; a < 5; a++) { const g = a / 5 * 6.283 - 1.2; K.shape(aaEll(14 + Math.cos(g) * 3.4, 19 + Math.sin(g) * 3.2, 2.6, 2.2), 'crimson', { n: 'dome', bevel: 0, lift: -.02 }); }   // 꽃잎
  K.shape(aaEll(14, 19, 1.6, 1.5), 'gourd', { n: 'dome', bevel: 0, lift: .1 });   // 꽃술
  K.tube([[14.6, 23.4], [15.6, 27.6]], .55, 'moss', { lift: -.15 });   // 줄기
  for (let x = 4; x <= 28; x++) for (let y = 6; y <= 31; y++) if (blk(x + .5, y + .5) && fc(x + .5, y + .5) === 2 && (x * 2 + y * 3) % 5 === 0 && aaHash(x, y) > .4) K.px(x, y, 'ice', 3);   // 얼음 결 (꽃 위로도)
  K.line(9.4, 10.4, 21.4, 9.6, 'ice', 5).line(21.4, 9.6, 26.2, 24.6, 'ice', 2).line(21.4, 9.6, 18, 29.4, 'ice', 4);   // 모서리
  K.line(7.4, 13, 8.4, 20, 'ice', 5).line(23.6, 13, 24.4, 17, 'ice', 5).px(11, 11.6, 'ice', 5).px(25, 21, 'ice', 4);   // 빛
  K.tube([[8.4, 8.4], [15, 8], [21.6, 7.4]], .8, 'linen', { lift: .15, ring: t => ((t * 14 | 0) % 2 ? -.3 : .1) });   // 묶은 끈
  K.shape(aaEll(14.4, 8, 1.5, 1.3), 'linen', { n: 'dome', bevel: 0, lift: .2 });
};

// ── 수도사 · 오우거·화산 구간 (뼈 구슬·거수 가죽·온천 김·잿불) ──
AA_DRAW.arm_hd_m05 = K => {   // 뼈 구슬 머리띠: 거수 가죽을 꼰 고리, 앞에 꿴 뼈 구슬, 양옆에 뿔처럼 세운 오우거 엄니 둘, 왼쪽으로 늘어진 가죽 끈과 구슬
  for (const [pts, lift] of [[[[5.4, 16.4], [4.4, 21], [5.4, 25.4], [4.2, 30]], -.12], [[[6.6, 16.8], [7.6, 21.4], [6.8, 26.4]], -.02]]) K.tube(pts, [1.1, .8], 'leather', { lift, ring: t => ((t * 10 | 0) % 2 ? -.3 : .05) });   // 늘어진 가죽 끈
  aaBeads(K, [[4.6, 23.4], [5.2, 28.2], [7.2, 24]], ['bone', 'horn', 'bone']);
  const tusk = (s, lift) => { const X = x => 16 + s * x; K.tube([[X(9.4), 13.6], [X(12.4), 9.6], [X(12.6), 5], [X(10.6), 1.2]], t => 2.4 * Math.pow(1 - t, .75) + .4, 'bone', { lift, ring: t => (t > .82 ? .2 : 0) + (t > .25 && t < .6 && Math.sin(t * 40) > .7 ? -.3 : 0) });
    K.tube([[X(8.6), 14], [X(10.6), 13.4], [X(11.8), 12.4]], .8, 'leather', { lift: lift + .1, ring: t => ((t * 8 | 0) % 2 ? -.35 : .1) }); };   // 엄니와 묶은 끈
  tusk(-1, -.08); tusk(1, .02);
  const cx = 16, cy = 12.4;
  aaRing(K, cx, cy, 4.2, [11.2, 5.8], [9.2, 4.4], 'leather', { tex: (x, y, s, f) => ((((x + y * 2 + Math.round(s * 2)) % 5) + 5) % 5 < 2 ? -.32 : .06) + (!f ? -.2 : 0) });   // 꼰 가죽 고리
  for (let k = 0; k <= 8; k++) { const u = -.88 + k * .22, x = cx + u * 11.2, y = cy + 5.8 * Math.sqrt(1 - u * u) + 2.1; K.shape(aaEll(x, y, 1.35, 1.6), k % 3 === 1 ? 'horn' : 'bone', { n: 'dome', bevel: 0, lift: .12, shine: .5, sharp: 6 }); }   // 뼈 구슬
};
AA_DRAW.arm_ch_m05 = K => {   // 온천 수행 도복: 소매 없는 삼베 도복, 엇갈린 깃, 청록 허리 천, 왼어깨에 걸친 흰 수건 (김은 입었을 때만)
  K.shape(aaPoly([[9, 4.6], [23, 4.6], [24.8, 9.6], [25.2, 27], [26, 30.4], [6, 30.4], [6.8, 27], [7.2, 9.6]]), 'linen', { n: 'cylx', bevel: 1.1, tex: (x, y) => ((x * 3 + y) % 7 === 0 ? -.25 : 0) + (aaHash(x, y) > .9 ? -.2 : 0) });   // 몸판 (삼베 결)
  for (const s of [-1, 1]) K.shape(aaEll(16 + s * 8.6, 8.6, 1.6, 3.4), 'dark', { n: 'flat', bevel: 0, edge: false, lift: -.1 });   // 진동 (소매 없음)
  K.line(12, 4.8, 19.6, 17, 'linen', 1).line(12.6, 4.6, 20, 16.6, 'linen', 4).line(20.2, 5, 17.2, 10, 'linen', 1);   // 엇갈린 깃
  K.shape(aaEll(16, 4.6, 4, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaRect(6.8, 17.4, 25.2, 21), 'teal', { n: 'cyly', bevel: 0, lift: .05, tex: (x, y) => (y === 19 ? -.25 : 0) });   // 청록 허리 천
  K.shape(aaEll(11.4, 19.2, 2, 1.8), 'teal', { n: 'dome', bevel: 0, lift: .2 });
  K.tube([[11, 21], [10.4, 24.4], [11.2, 27.6]], [1.1, .8], 'teal', { lift: .05 }).tube([[12.4, 21], [13.4, 24], [13, 26.4]], [1, .7], 'teal', { lift: -.12 });
  K.shape(aaPoly([[19.4, 3.6], [24.6, 3.2], [24.4, 20.4], [25.2, 24.4], [19.6, 24.4], [20.2, 20.4]]), 'snow', { n: (x, y) => [(x - 22) / 8, -.1, .9], bevel: .6, lift: .12, tex: (x, y) => ((x * 2 + y * 3) % 7 === 0 ? -.15 : 0) });   // 왼어깨에 걸친 수건 (앞자락)
  for (const y of [19, 21]) K.line(19.8, y, 24.8, y, 'teal', 4);   // 수건 줄
  K.shape(aaPoly([[19.4, 3.6], [24.6, 3.2], [27.2, 4.8], [26, 7.4], [24.4, 6]]), 'snow', { n: 'flat', ty: -.6, bevel: .4, lift: .25 });   // 어깨 위로 넘어간 자락
  for (let x = 20; x <= 25; x++) K.line(x, 24.4, x + (x % 2 ? .2 : -.2), 26 + (x % 3 === 0 ? .8 : 0), 'snow', x % 2 ? 4 : 3);   // 수건 올
};
AA_DRAW.arm_gl_m05 = K => {   // 뼈 염주 손목띠: 가죽 끈을 감은 손, 손목에 두 바퀴 감은 뼈 구슬, 매듭에 매단 오우거 송곳니
  aaWrapHand(K, true, 'leather');
  for (const [yc, ph] of [[22.4, 0], [26.2, 1]]) for (let k = 0, x = 11 + ph; x <= 23; x += 2.4, k++) { const y = yc + Math.sin((x - 10.4) / 13 * Math.PI) * 1.4;
    K.shape(aaEll(x, y, 1.3, 1.3), (k + ph) % 3 === 1 ? 'horn' : 'bone', { n: 'dome', bevel: 0, lift: .12, shine: .5, sharp: 6 }); }
  K.shape(aaEll(9.4, 24.2, 1.8, 1.7), 'leather', { n: 'dome', bevel: 0, lift: .2 });   // 매듭
  K.tube([[9.2, 25.4], [8.4, 28.2], [9.2, 31.4]], t => 1.7 * (1 - t) + .35, 'bone', { lift: .15, ring: t => (t > .8 ? .2 : 0) });   // 송곳니
};
AA_DRAW.arm_bt_m05 = K => {   // 잿불 각반 (두 짝): 재에 그을린 검은 천을 정강이에 감고, 감은 틈마다 잿불이 붉게, 발목에서 튀는 불티
  const one = (cx, lift, ph) => {
    K.shape(aaRRect(cx, 29.2, 11, 2.2, 1), 'basalt', { n: 'flat', ty: -.4, bevel: 0, lift: lift - .1 });   // 바닥
    K.shape(aaPoly([[cx - 4.2, 24.6], [cx + 4.2, 24.6], [cx + 5, 28.4], [cx - 5, 28.4]]), 'ash', { n: 'cylx', bevel: 0, lift: lift - .05 });   // 감은 발
    K.shape(aaPoly([[cx - 4.4, 6.4], [cx + 4.4, 6.4], [cx + 3.6, 25], [cx - 3.6, 25]]), 'ash', { n: 'cylx', bevel: 0, lift, tex: aaWrap(.55, ph) });   // 감은 검은 천
    for (let y = 9; y <= 24; y += 2.6) { const a = (aaHash(y | 0, cx | 0) - .5) * 4, w = 1.2 + aaHash(cx | 0, y | 0) * 2.2; K.line(cx + a - w, y + 1.4 * (w / 3.4) * .6, cx + a + w, y - .4 * (w / 3.4), 'lava', aaHash(y | 0, ph) > .5 ? 3 : 2); }   // 감은 틈의 잿불 (군데군데)
    K.shape(aaRRect(cx, 6.6, 9.6, 2.4, 1), 'ash', { n: 'cyly', bevel: 0, lift: lift + .1 });   // 무릎 아래 단
    K.tube([[cx - 4.6, 7], [cx - 6.2, 10], [cx - 5.6, 13]], .55, 'ash', { lift: lift - .1 });   // 늘어진 끝
  };
  one(9.4, -.18, 0); one(22.6, 0, 1);
  for (const [x, y, l] of [[15.6, 21, 4], [16.4, 17.6, 3], [14.8, 14.4, 2], [28.4, 22.6, 4], [29.2, 18.6, 3], [3.2, 19.6, 3]]) K.px(x, y, 'ember', l);   // 불티
};
AA_DRAW.arm_ck_m05 = K => {   // 잿빛 수행 어깨천: 어깨·등을 덮는 잿빛 천, 아래로 갈수록 그을리고 단은 타들어 가며 잿불, 삼끈 깃, 날리는 불티
  const burn = x => 24.6 + Math.sin(x * 1.6) * 1 + (aaHash(x | 0, 7) > .6 ? -1.4 : 0);
  const body = (x, y) => aaPoly([[10.4, 5.4], [21.6, 5.4], [25.6, 9.8], [29.6, 26], [2.4, 26], [6.4, 9.8]])(x, y) && y < burn(x);
  K.shape(body, 'ash', { n: (x, y) => [Math.sin((x - 2) * .6) * .5 + (x - 16) / 34, -.2, .8], bevel: 1.1, tex: (x, y) => (y > burn(x) - 6 ? -.18 : 0) + (y > burn(x) - 3 ? -.3 : 0) + (aaHash(x, y) > .9 ? -.2 : 0) });
  for (let x = 2; x < 30; x++) { const y = Math.floor(burn(x + .5) - .5); if (K.has(x, y)) K.px(x, y, 'lava', aaHash(x, 1) > .4 ? 4 : 3); if (K.has(x, y - 1) && aaHash(x, 2) > .5) K.px(x, y - 1, 'lava', 2); }   // 타들어 간 단
  K.shape(aaAnd(aaEll(16, 8.4, 6.8, 2.4), aaRect(0, 7.4, 32, 12)), 'ash', { n: 'cyly', bevel: 0, lift: .15 });   // 깃
  K.shape(aaEll(16, 7.6, 4, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[9.4, 9.4], [16, 11.6], [22.6, 9.4]], .8, 'linen', { lift: .15, ring: t => ((t * 14 | 0) % 2 ? -.3 : .1) });   // 삼끈
  K.shape(aaEll(16, 11.8, 1.5, 1.3), 'linen', { n: 'dome', bevel: 0, lift: .2 });
  for (const [x, y, l] of [[6, 28.4, 4], [9.6, 30.4, 3], [14, 28.8, 4], [20.4, 30, 3], [24.6, 28.2, 4], [27.6, 30.6, 2], [17.4, 31, 2]]) K.px(x, y, 'ember', l);   // 불티
};
AA_DRAW.acc_rg_m05 = K => {   // 뼈 매듭 반지: 가죽 끈 세 가닥을 땋은 고리, 매듭에 꿴 뼈 구슬
  aaRing(K, 16, 16.4, 3.2, [9.6, 6], [7.4, 4.2], 'leather', { tex: (x, y, s, f) => ((((x + y * 2 + Math.round(s * 2)) % 6) + 6) % 6 < 2 ? -.42 : (x + y) % 3 === 0 ? .15 : 0) + (f ? 0 : -.15) });   // 땋은 고리
  for (const [x, l] of [[12.2, .08], [19.8, -.02]]) K.shape(aaEll(x, 10.8, 2.6, 2.2), 'leather', { n: 'dome', bevel: .6, lift: l, tex: (X, Y) => ((X + Y * 2) % 3 === 0 ? -.35 : 0) });   // 매듭
  K.shape(aaRRect(16, 9.6, 6.4, 5, 2.2), 'bone', { n: 'cylx', bevel: .8, lift: .2, shine: .5, sharp: 6, tex: (x, y) => (x === 16 ? -.3 : 0) });   // 뼈 구슬 (새긴 줄)
  K.px(13, 8, 'bone', 5);
};
AA_DRAW.acc_nk_m05 = K => {   // 뼈 염주: 뼈 구슬과 가죽 구슬을 번갈아 꿴 염주, 가운데 가죽으로 감은 휘어진 오우거 엄니
  const arc = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); arc.push([16 + Math.cos(a) * 11.8, 1.8 + Math.sin(a) * 12.4]); }
  arc.forEach(([x, y], i) => { if (i === 7) return; K.shape(aaEll(x, y, 1.35, 1.35), i % 2 ? 'horn' : 'bone', { n: 'dome', bevel: 0, lift: .1, shine: .5, sharp: 6 }); });
  K.tube([[16.6, 14.6], [18.4, 19.6], [18.2, 25], [15.4, 29.6], [12.4, 30.6]], t => 3 * Math.pow(1 - t, .8) + .4, 'bone', { lift: .1, ring: t => (t > .85 ? .2 : 0) + (t > .2 && t < .55 && Math.sin(t * 50) > .75 ? -.3 : 0) });   // 엄니
  K.shape(aaRRect(16.8, 15, 5.6, 3.2, 1.2), 'leather', { n: 'cylx', bevel: 0, lift: .2, tex: (x, y) => ((x + y) % 2 ? -.3 : .05) });   // 감은 가죽
  for (const [x, y] of [[17.6, 20], [18, 22.4]]) K.px(x, y, 'crimson', 3);   // 새긴 무늬
};
AA_DRAW.acc_rl_m05 = K => {   // 온천 조약돌: 매끈한 검은 돌, 주황빛 물때 줄, 젖은 광과 물방울 (김은 찼을 때만)
  K.tube([[13, 12.6], [10.4, 9.6], [12.6, 7.4], [15, 9], [14.8, 12.4]], .55, 'linen', { lift: -.1, ring: t => ((t * 14 | 0) % 2 ? -.3 : .08) });   // 고리
  const stone = aaEll(16, 21, 10.4, 8.6);
  K.shape(stone, 'basalt', { n: 'dome', bevel: 2.4, shine: 1, sharp: 12, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });
  for (const [dy, lv] of [[-2.4, 3], [1.6, 4], [4.2, 3]]) for (let x = 6; x <= 26; x++) { const y = Math.round(21 + dy + Math.sin(x * .45 + dy) * 1.2 + (x - 16) * .16); if (K.has(x, y) && aaHash(x, Math.round(dy * 3)) > .12) K.px(x, y, 'gourd', lv - (Math.abs(x - 16) > 8 ? 1 : 0)); }   // 물때 줄
  K.tube([[8.6, 14.8], [16, 13.2], [23.4, 15]], .8, 'linen', { lift: .15, ring: t => ((t * 14 | 0) % 2 ? -.3 : .1) });   // 묶은 끈
  K.line(10.6, 17, 13, 15.6, 'basalt', 5).px(11, 19, 'basalt', 5);   // 젖은 광
  for (const [x, y] of [[22.6, 25.6], [12.4, 27.4]]) { K.shape(aaEll(x, y, 1.1, 1.4), 'mist', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 6 }); }   // 물방울
};

// ── 수도사 · 폭풍·틈 구간 (먹구름 무명·금 번개·구름, 밤하늘 천·별빛) ──
const aaTwinkle = (K, x, y, big) => { K.px(x, y, 'silver', 5); if (big) { K.px(x - 1, y, 'lilac', 4).px(x + 1, y, 'lilac', 4).px(x, y - 1, 'lilac', 4).px(x, y + 1, 'lilac', 4); } };   // 반짝이는 별
AA_DRAW.arm_hd_m06 = K => {   // 천둥 수행 머리띠: 먹구름 빛 무명 띠, 이마에 세운 금 번개, 뒤로 길게 날리는 끝자락에 튀는 푸른 번개
  for (const [pts, r, lift] of [[[[22.4, 13.6], [25, 18], [24.4, 23], [27.4, 27.6], [26, 31]], [1.7, 1.1], -.14], [[[24, 13], [27.8, 16], [28.6, 21], [30.8, 25.4]], [1.7, 1.1], -.02]])
    K.tube(pts, r, 'navy', { lift, ring: t => (Math.sin(t * 15) > .55 ? -.4 : 0) });   // 끝자락
  aaBolt(K, [[27.6, 21.6], [29.4, 23.4], [28.2, 24.6], [30.4, 27.4]], 5); aaBolt(K, [[24.4, 24.6], [22.6, 26.6], [23.8, 27.4], [22.2, 30]], 4);   // 끝자락의 번개
  const cx = 14.6, cy = 13.6;
  aaRing(K, cx, cy, 4.4, [11, 5.8], [9.2, 4.6], 'navy', { tex: (x, y, s, f) => (f && (s > 1.8 && s < 2.4) ? .12 : 0) + (!f ? -.2 : 0) });   // 먹구름 빛 띠
  for (let x = 5; x <= 25; x += 2) { const u = (x - cx) / 11; if (Math.abs(u) > .9) continue; K.px(x, cy + 5.8 * Math.sqrt(1 - u * u) + 2.3, 'sky', 4); }   // 번개 빛 바느질
  K.shape(aaEll(23.4, 13.2, 2.4, 2.1), 'navy', { n: 'dome', bevel: .8, lift: .05 });   // 매듭
  const bolt = aaPoly([[16.4, 1], [11.6, 9.6], [14.6, 9.6], [12, 17.6], [19.2, 7.6], [16, 7.6], [18.6, 1]]);   // 이마에 세운 금 번개
  K.shape(bolt, 'brass', { n: (x, y) => [(x - 15) / 9, -.3, .8], bevel: .7, lift: .2, shine: 1, sharp: 8 });
  K.shape(aaRRect(14.4, 17.8, 5.2, 2.6, 1), 'brass', { n: 'cylx', bevel: 0, lift: .05 });   // 받침
  aaBolt(K, [[10.2, 3.4], [8.6, 5], [9.6, 5.6], [7.8, 7.6]], 5); aaBolt(K, [[20.4, 2.4], [22.2, 4], [21.2, 4.8], [23, 6.4]], 4);   // 튀는 번개
};
AA_DRAW.arm_ch_m06 = K => {   // 별빛 도복: 밤하늘 천으로 지은 넓은 소매 도복, 천 속에 반짝이는 별, 보랏빛 허리 천, 허리를 맴도는 별 셋
  const sky = (x, y) => (aaHash(x, y) > .93 ? .5 : 0) + ((x * 5 + y * 3) % 11 === 0 ? .25 : 0);
  for (const s of [-1, 1]) {   // 넓은 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(6.6), 5.4], [X(10.4), 6], [X(15.4), 19], [X(15.6), 23], [X(10), 23.4], [X(8.4), 14]]), 'night', { n: (x, y) => [s * .5, .05, .85], bevel: 1, lift: s > 0 ? -.08 : .04, tex: sky });
    K.shape(aaPoly([[X(10.4), 21.6], [X(15.4), 21.2], [X(15.4), 23], [X(10.4), 23.4]]), 'lilac', { n: 'flat', bevel: 0, lift: -.1 });   // 소매 끝
  }
  K.shape(aaPoly([[10, 4], [22, 4], [24, 8], [24.6, 28.4], [25.6, 30.6], [6.4, 30.6], [7.4, 28.4], [8, 8]]), 'night', { n: 'cylx', bevel: 1.1, lift: .04, tex: sky });   // 몸판
  K.shape(aaRect(6.6, 28.4, 25.4, 29.6), 'lilac', { n: 'cylx', bevel: 0, lift: -.1, edge: false });   // 단 줄
  K.line(12, 5.4, 19.6, 17.4, 'lilac', 2).line(12.6, 5, 20, 17, 'lilac', 4);   // 엇갈린 깃
  K.line(20.2, 5.6, 17.2, 10.4, 'lilac', 2);
  K.shape(aaEll(16, 4.6, 4, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaRect(7.6, 17.4, 24.4, 21), 'lilac', { n: 'cyly', bevel: 0, lift: .05, tex: (x, y) => (y === 19 ? -.25 : 0) });   // 보랏빛 허리 천
  K.shape(aaEll(20.6, 19.2, 2, 1.8), 'lilac', { n: 'dome', bevel: 0, lift: .2 });
  K.tube([[21, 21], [21.8, 24.6], [21, 28]], [1.1, .8], 'lilac', { lift: .05 });
  for (const [x, y, b] of [[11, 9, 1], [19, 24, 1], [13, 25, 0], [22, 12, 0], [10, 14, 0], [4, 19, 0], [27, 17, 0], [16, 13, 0]]) aaTwinkle(K, x, y, b);   // 천 속 별
  for (const [x, y] of [[3, 25], [29, 22], [26, 30]]) { K.shape(aaPoly([[x, y - 2.2], [x + .8, y - .6], [x + 2.2, y], [x + .8, y + .6], [x, y + 2.2], [x - .8, y + .6], [x - 2.2, y], [x - .8, y - .6]]), 'brass', { n: 'dome', bevel: 0, lift: .35, shine: 1, sharp: 6 }); }   // 맴도는 별 셋
};
AA_DRAW.arm_gl_m06 = K => {   // 천둥 염주 손목띠: 먹구름 빛 천을 감은 손, 손목에 두 바퀴 감은 먹빛·놋쇠 구슬, 주먹을 감싸고 튀는 번개
  aaWrapHand(K, true, 'navy');
  for (const [yc, ph] of [[22.4, 0], [26.2, 1]]) for (let k = 0, x = 11 + ph; x <= 23; x += 2.4, k++) { const y = yc + Math.sin((x - 10.4) / 13 * Math.PI) * 1.4;
    K.shape(aaEll(x, y, 1.3, 1.25), (k + ph) % 2 ? 'brass' : 'storm', { n: 'dome', bevel: 0, lift: .12, shine: .9, sharp: 6 }); }
  K.shape(aaEll(9.4, 24.4, 2, 2), 'sky', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 6 });   // 번개 빛 큰 구슬
  aaBolt(K, [[4.6, 4], [3, 7.4], [4.8, 8.2], [2.4, 12.6]], 5); aaBolt(K, [[26.6, 6.4], [28.6, 9], [27, 10], [29.4, 13.6]], 5); aaBolt(K, [[25.6, 17], [28.4, 18.4], [27.2, 19.6], [30, 21]], 4);   // 튀는 번개
  aaBolt(K, [[7.2, 26.6], [6, 28.4], [7.2, 29], [6.2, 31]], 4);
};
AA_DRAW.arm_bt_m06 = K => {   // 구름 짚신 (두 짝, 옆에서): 볏짚을 엮은 짚신, 먹구름 빛 끈, 발밑을 받치고 따라다니는 흰 구름
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    for (const [x, y, rx, ry] of [[5.4, 27.6, 4, 3], [11.4, 29, 4.6, 3.2], [18, 29.2, 4.8, 3.2], [24.4, 28.4, 4.4, 3], [28.4, 26.4, 2.6, 2.2]]) aaFluff(K, X(x), Y(y), rx, ry, lift + .02);   // 구름
    K.shape(aaPoly([[X(4.4), Y(24.4)], [X(23.6), Y(24.4)], [X(26.4), Y(23.2)], [X(27.6), Y(24.4)], [X(26.8), Y(26.4)], [X(5.6), Y(26.4)], [X(4), Y(25.6)]]), 'sand', { n: 'cyly', bevel: 0, lift: lift - .15, tex: (x) => ((x - dx) % 2 ? -.3 : .06) });   // 바닥
    K.shape(aaPoly([[X(4.2), Y(24.8)], [X(4.4), Y(18.4)], [X(6.8), Y(17.6)], [X(9.2), Y(19.8)], [X(9.4), Y(24.8)]]), 'sand', { n: 'cylx', bevel: .6, lift: lift - .05, tex: (x, y) => (y % 2 ? -.3 : .08) });   // 뒤꿈치 울
    for (const x of [12.4, 16.4, 20.4]) K.tube([[X(x - 1.2), Y(24.2)], [X(x), Y(20)], [X(x + 1.2), Y(24.2)]], .7, 'navy', { lift: lift + .1, ring: t => ((t * 7 | 0) % 2 ? -.28 : .1) });   // 신총 고리
    K.tube([[X(8.2), Y(19)], [X(12.4), Y(20.2)], [X(16.4), Y(20.4)], [X(20.4), Y(20.8)], [X(24), Y(21.8)], [X(26.6), Y(23.4)]], .7, 'navy', { lift: lift + .2, ring: t => ((t * 26 | 0) % 2 ? -.3 : .12) });   // 꿴 끈
    K.shape(aaEll(X(8), Y(18.8), 1.3, 1.2), 'navy', { n: 'dome', bevel: 0, lift: lift + .25 });   // 매듭
  };
  one(-1.6, -14.4, -.15);
  one(.6, -1.2, .05);
};
AA_DRAW.arm_ck_m06 = K => {   // 별빛 어깨천: 밤하늘 한 자락을 두른 어깨천, 천 속 별, 보랏빛 술, 놋쇠 초승달 걸쇠
  const body = aaOr(aaPoly([[10.6, 6], [21.4, 6], [25.6, 10.4], [29.4, 20], [16, 22.6], [2.6, 20], [6.4, 10.4]]), aaEll(16, 19.4, 13.2, 3.6));
  for (let x = 3; x <= 29; x++) { const yb = 19.4 + 3.6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 13.2) ** 2)), len = 3 + [0, 2, 1, 2.6, .5, 1.6][x % 6]; K.line(x, yb, x + (x < 16 ? -.3 : .3), yb + len, 'lilac', x % 2 ? 4 : 2); }   // 보랏빛 술
  K.shape(body, 'night', { n: (x, y) => [Math.sin((x - 2) * .6) * .5 + (x - 16) / 34, -.2, .8], bevel: 1.1, lift: .05, tex: (x, y) => (aaHash(x, y) > .93 ? .5 : 0) });
  for (const [x, y, b] of [[9, 13, 1], [22, 15, 1], [15, 18, 0], [26, 18, 0], [6, 18, 0], [18, 11, 0], [12, 20, 0]]) aaTwinkle(K, x, y, b);   // 천 속 별
  K.line(6, 18, 9, 13, 'lilac', 3); K.line(9, 13, 15, 18, 'lilac', 3);   // 별자리 줄
  K.shape(aaAnd(aaEll(16, 8.6, 6.8, 2.4), aaRect(0, 7.4, 32, 12)), 'night', { n: 'cyly', bevel: 0, lift: .2 });   // 깃
  K.shape(aaEll(16, 7.8, 4, 1.5), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[9.6, 9.4], [16, 11.4], [22.4, 9.4]], .7, 'brass', { lift: .15, ring: t => ((t * 14 | 0) % 2 ? -.3 : .1) });   // 놋쇠 끈
  K.shape(aaAnd(aaEll(16, 12.2, 2.6, 2.6), aaNot(aaEll(17.4, 11.4, 2.2, 2.2))), 'brass', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 6 });   // 초승달 걸쇠
};
AA_DRAW.acc_rg_m06 = K => {   // 구름 매듭 반지: 흰 실과 먹구름 빛 실을 꼰 고리, 위에 구름 모양 매듭과 꽂은 금 번개
  const ring = { tex: (x, y, s, f) => (((x + y) % 3 === 0) ? -.25 : 0) + (f ? 0 : -.2) };
  aaRing(K, 16, 17.4, 3.2, [9.6, 5.8], [7.2, 4], 'navy', ring);
  aaRing(K, 16, 17.4, 3.2, [9.6, 5.8], [7.2, 4], 'snow', { ...ring, lift: .05, cut: (x, y) => ((((x + y * 2) % 6) + 6) % 6) < 3 });   // 꼰 흰 실
  for (const [x, y, rx, ry] of [[11.4, 11.2, 3, 2.6], [20.6, 11.2, 3, 2.6], [16, 9.4, 3.6, 3.2]]) aaFluff(K, x, y, rx, ry, .1);   // 구름 매듭
  K.shape(aaPoly([[17, 2], [13.6, 7.6], [15.6, 7.6], [13.8, 12], [18.6, 6.4], [16.6, 6.4], [18.6, 2]]), 'brass', { n: 'flat', tx: .2, ty: -.4, bevel: .5, lift: .3, shine: 1, sharp: 6 });   // 금 번개
};
AA_DRAW.acc_nk_m06 = K => {   // 별 구슬 염주: 밤하늘 빛·보랏빛 구슬을 번갈아 꿴 염주, 가운데 떨어진 별 조각을 깎은 별 구슬 (빛살)
  const arc = []; for (let k = 0; k <= 14; k++) { const a = Math.PI * (1 - k / 14); arc.push([16 + Math.cos(a) * 11.8, 1.8 + Math.sin(a) * 12.4]); }
  arc.forEach(([x, y], i) => { if (i === 7) return; K.shape(aaEll(x, y, 1.4, 1.35), i % 2 ? 'lilac' : 'night', { n: 'dome', bevel: 0, lift: i % 2 ? .05 : .3, shine: 1, sharp: 6 }); if (i % 4 === 1) K.px(Math.round(x), Math.round(y - 1), 'silver', 5); });
  for (const [dx, dy] of [[0, -6.6], [0, 6.6], [-6.6, 0], [6.6, 0]]) K.line(16, 20.4, 16 + dx, 20.4 + dy, 'lilac', 4);   // 빛살
  const st = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 2.4 : 5.4; st.push([16 + Math.cos(a) * r, 20.6 + Math.sin(a) * r]); }
  K.shape(aaPoly(st), 'brass', { n: (x, y) => [(x - 16) / 8, (y - 20.6) / 8 - .2, .8], bevel: 1, lift: .3, shine: 1, sharp: 6 });   // 별 구슬
  K.shape(aaEll(16, 20.6, 1.3, 1.3), 'brass', { n: 'dome', bevel: 0, lift: .55 });
  K.shape(aaRRect(16, 14.4, 2.6, 1.6, .6), 'night', { n: 'cyly', bevel: 0, lift: .2 });   // 고리
};
AA_DRAW.acc_rl_m06 = K => {   // 구름 향로: 사슬에 매단 놋쇠 향로, 구멍 뚫린 둥근 몸과 뚜껑, 꼭지 위로 뭉게뭉게 피어오르는 구름 연기, 연기 속 작은 번개
  K.line(14.6, 14, 3.4, 1, 'iron', 3); K.line(15.4, 13.6, 4.2, .6, 'iron', 2);   // 사슬
  for (const [x, y, rx, ry, l] of [[17.4, 10.4, 3.6, 2.8, .05], [21.4, 8.4, 3.6, 3, .1], [18.4, 5.4, 3.8, 3.2, .18], [24.6, 4.6, 3.2, 2.8, .15], [21.6, 2.2, 3, 2.2, .25], [27.4, 8.8, 2.4, 2, .02]]) aaFluff(K, x, y, rx, ry, l);   // 구름 연기
  aaBolt(K, [[23, 5.6], [21.6, 7.4], [23.2, 8], [21.4, 10.6]], 5);   // 연기 속 번개
  K.shape(aaEll(15.4, 23, 8.6, 7), 'brass', { n: 'dome', bevel: 1.6, shine: .8, sharp: 10 });   // 몸
  for (const [x, y] of [[11, 22], [15, 23.6], [19, 22], [13, 26.4], [17, 26.4], [9, 25], [21, 25]]) { K.px(x, y, 'dark', 1).px(x + 1, y, 'dark', 2); K.px(x, y - 1, 'ember', 4); }   // 뚫린 구멍 (속 불빛)
  K.shape(aaAnd(aaEll(15.4, 18, 7.6, 3.6), aaRect(0, 0, 32, 18.8)), 'brass', { n: 'dome', bevel: .8, lift: .1, shine: .8, sharp: 10 });   // 뚜껑
  K.shape(aaRRect(15.4, 14.6, 2.6, 2.6, 1), 'brass', { n: 'dome', bevel: 0, lift: .25 });   // 꼭지
  K.shape(aaRRect(15.4, 30, 7.4, 2, .8), 'brass', { n: 'cylx', bevel: 0, lift: -.15 });   // 받침
};

// ── 도적 · 숲 구간 (두건·복면·검은 가죽·초승달) ──
const aaFold = (k, ph = 0) => (x, y) => Math.sin(x * k + ph) * .16;   // 천 세로 주름
AA_DRAW.arm_hd_001 = K => {   // 천 두건: 이끼 빛 천 두건을 깊이 눌러쓰고, 얼굴 아래를 덮은 검은 복면, 뒤로 늘어진 뾰족한 두건 끝
  K.shape(aaPoly([[6, 20], [26, 20], [29.4, 29.6], [2.6, 29.6]]), 'olive', { n: 'cylx', bevel: 1, lift: -.14, tex: aaFold(1.3) });   // 어깨 자락
  K.tube([[22.4, 3], [26.6, 4.6], [28.4, 9.6], [28, 15.6], [26.4, 20]], t => 1.9 - 1.1 * t, 'olive', { lift: -.22 });   // 등으로 늘어진 두건 끝
  const hood = aaOr(aaEll(15.6, 14.2, 10.4, 10.4), aaPoly([[10, 6], [19.6, .8], [23.4, 2.2], [24.6, 10]]));
  K.shape(hood, 'olive', { n: (x, y) => { const u = (x - 15.6) / 11, v = (y - 13) / 12; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.6, tex: (x, y) => (Math.abs((x - 16) - (y - 3) * -.55) < .6 && y < 9 ? -.3 : 0) });   // 뾰족한 두건
  K.shape(aaAnd(aaEll(15.2, 16.4, 8.2, 8.8), aaNot(aaEll(15.2, 16.8, 6.4, 7.2))), 'olive', { n: 'dome', bevel: .6, lift: .18, edge: false });   // 접힌 테
  K.shape(aaEll(15.2, 16.8, 6.4, 7.2), 'dark', { n: 'flat', bevel: 0, lift: -.7, edge: false });   // 얼굴 그늘
  const mask = (x, y) => aaEll(15.2, 16.8, 6.6, 7.4)(x, y) && y > 17 + Math.abs(x - 15.2) * .3;
  K.shape(mask, 'shadow', { n: 'dome', bevel: .8, lift: .12, tex: (x, y) => (y === 21 || y === 23 ? -.22 : 0) });   // 복면
  K.line(10.6, 19.2, 14.4, 17.4, 'shadow', 4).line(16, 17.4, 19.6, 19.4, 'shadow', 3);   // 콧마루 위 접힌 선
  K.px(12, 14, 'bone', 5).px(13, 14, 'bone', 3).px(17, 14, 'bone', 5).px(18, 14, 'bone', 3);   // 그늘 속 눈빛
};
AA_DRAW.arm_ch_n02 = K => {   // 덧댄 가죽옷: 몸에 붙는 짙은 가죽옷, 높이 선 검은 깃, 덧대 꿰맨 가죽 조각, 앞 끈, 가슴을 비스듬히 지르는 띠에 던지는 칼 넷
  K.shape(aaPoly([[9, 4], [13, 3], [16, 6], [19, 3], [23, 4], [27.6, 7.6], [28.6, 15], [25.6, 15.6], [24.8, 11.6], [24.6, 27.6], [26.4, 30], [5.6, 30], [7.4, 27.6], [7.2, 11.6], [6.4, 15.6], [3.4, 15], [4.4, 7.6]]), 'leather', { n: 'cylx', bevel: 1.2, lift: -.08, tex: (x, y) => (aaHash(x, y) > .9 ? -.18 : 0) });   // 몸판·짧은 소매
  K.line(7.2, 12, 7.4, 27, 'leather', 1).line(24.8, 12, 24.6, 27, 'leather', 1);   // 솔기
  K.shape(aaPoly([[11, 2.4], [14, 2], [16, 5.2], [18, 2], [21, 2.4], [20.4, 6.4], [16, 9], [11.6, 6.4]]), 'shadow', { n: 'cyly', bevel: 0, lift: .1 });   // 선 깃
  K.shape(aaEll(16, 3.2, 2.6, 1.2), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.line(16, 9, 16, 26.6, 'leather', 1);   // 앞섶
  for (const [x0, y0, x1, y1] of [[18.4, 19.8, 23.4, 24.8], [8.4, 8.2, 12.2, 11.8]]) {   // 덧댄 가죽 조각과 바늘땀
    K.shape(aaRect(x0, y0, x1, y1), 'wool', { n: 'flat', tx: .1, ty: -.1, bevel: 0, lift: -.05, tex: (x, y) => (aaHash(x, y) > .8 ? -.2 : 0) });
    for (let x = Math.ceil(x0); x <= x1; x += 2) { K.px(x, y0, 'linen', 4); K.px(x, y1, 'linen', 4); }
    for (let y = Math.ceil(y0) + 1; y < y1; y += 2) { K.px(x0, y, 'linen', 4); K.px(x1, y, 'linen', 4); }
  }
  K.shape(aaRect(7.4, 23.4, 24.6, 25.8), 'shadow', { n: 'cyly', bevel: 0, lift: .05 });   // 허리띠
  K.shape(aaRect(14.4, 23, 17.6, 26.2), 'iron', { n: 'flat', bevel: 0, lift: .2 }); K.shape(aaRect(15.4, 24, 16.6, 25.2), 'dark', { n: 'flat', bevel: 0, edge: false });   // 버클
  const S0 = [23.6, 5.2], S1 = [8.6, 23.4], dl = Math.hypot(S1[0] - S0[0], S1[1] - S0[1]), ux = (S1[0] - S0[0]) / dl, uy = (S1[1] - S0[1]) / dl;
  const along = (x, y) => (x - S0[0]) * ux + (y - S0[1]) * uy, across = (x, y) => -(x - S0[0]) * uy + (y - S0[1]) * ux;
  K.shape((x, y) => Math.abs(across(x, y)) < 1.7 && along(x, y) > -1 && along(x, y) < dl + 1, 'shadow', { n: (x, y) => [across(x, y) > .4 ? .4 : -.3, across(x, y) > .4 ? .3 : -.5, .8], bevel: 0, lift: .3 });   // 칼 띠 (윗날 밝게)
  for (const t of [3.6, 10, 16.4]) {   // 꽂은 던지는 칼 셋: 띠에 꽂혀 날이 위로 곧게(2칸 너비, 왼쪽 밝게), 손잡이는 띠 아래
    const x = Math.round(S0[0] + ux * t), y = Math.round(S0[1] + uy * t);
    for (let i = 0; i < 3; i++) K.px(x - 1, y + 1 + i, 'horn', i % 2 ? 2 : 4).px(x, y + 1 + i, 'horn', i % 2 ? 1 : 3);   // 감은 손잡이
    K.px(x - 1, y + 4, 'iron', 5).px(x, y + 4, 'iron', 3);   // 끝 쇠
    K.line(x - 2, y, x + 1, y, 'iron', 4);   // 날밑
    for (let i = 1; i <= 5; i++) K.px(x - 1, y - i, 'steel', 5).px(x, y - i, 'steel', i === 1 ? 2 : 3);   // 날
    K.px(x - 1, y - 6, 'steel', 4);   // 날 끝
  }
};
AA_DRAW.arm_gl_001 = K => {   // 가죽 장갑: 손가락 마디를 잘라 낸 짙은 가죽 장갑 (맨 손끝), 손등 덧댐, 손목 끈 둘, 팔뚝 바깥 칼집에 숨긴 짧은 칼
  const fing = [[[9.6, 13], [9.2, 8.6], [9.4, 6]], [[12.6, 12], [12.6, 6.4], [12.7, 3.8]], [[15.8, 12], [16, 6.4], [16.2, 4]], [[18.8, 13], [19.2, 8.6], [19.6, 6.4]]];
  fing.forEach((p, i) => { K.tube(p, 1.35, 'skin', { lift: i === 0 || i === 3 ? -.06 : 0 }); K.tube(p, 1.5, 'dleather', { t1: .5, lift: -.1 }); });   // 손가락 (잘린 끝으로 맨 손끝)
  K.tube([[8.6, 18.4], [5.8, 15.4], [4.6, 12]], [1.7, 1.3], 'skin', {});   // 엄지
  K.tube([[8.6, 18.4], [5.8, 15.4], [4.6, 12]], [1.9, 1.5], 'dleather', { t1: .5, lift: -.1 });
  K.shape(aaPoly([[7.6, 11.6], [20.6, 11.6], [20.4, 19.4], [15, 20.6], [8.2, 19.4]]), 'dleather', { n: 'dome', bevel: 1.4, lift: -.12 });   // 손등
  K.shape(aaRRect(14.2, 15.2, 7.4, 4.4, 1.2, -.08), 'shadow', { n: 'dome', bevel: .8, lift: .1 });   // 손등 덧댄 검은 가죽
  for (const x of [11.4, 14.2, 17]) K.rivet(x, 14.4 + (x - 14.2) * -.08, 'iron');   // 징
  K.shape(aaPoly([[8.6, 19.2], [20.4, 19.2], [21.8, 30.6], [8, 30.6]]), 'dleather', { n: 'cylx', bevel: .6, lift: -.05, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });   // 팔뚝 가죽
  for (const y of [21.4, 24.4]) { K.shape(aaRect(8.4, y, 21.4, y + 1.4), 'shadow', { n: 'cyly', bevel: 0, lift: .15 }); K.px(10, y + .6, 'iron', 5); }   // 손목 끈 둘과 고리
  K.shape(aaPoly([[19.6, 17.6], [24.6, 17.2], [26.4, 30.8], [21.6, 31]]), 'leather', { n: 'cylx', bevel: .5, lift: .05 });   // 칼집 (밝은 가죽)
  K.line(21, 28.4, 25.6, 28, 'steel', 4).line(21.2, 29.4, 25.8, 29, 'steel', 2);   // 칼집 쇠 끝
  K.tube([[22.2, 17.2], [21.2, 11.4]], 1.05, 'linen', { lift: .1, ring: q => ((q * 6 | 0) % 2 ? -.4 : .1) });   // 숨긴 칼 손잡이 (감은 끈)
  K.shape(aaEll(21, 10.2, 1.4, 1.3), 'silver', { n: 'dome', bevel: 0, lift: .2, shine: 1 });   // 은 끝 쇠
  K.line(19.6, 17.6, 24.8, 17.2, 'iron', 4);   // 날밑
};
AA_DRAW.arm_bt_001 = K => {   // 가죽 장화 (두 짝, 옆에서): 발소리 없는 부드러운 짙은 가죽, 무릎 아래 접어 내린 밝은 안쪽 가죽, 발목 끈, 앞 장화 목에 꽂은 칼
  const one = (dx, dy, lift, knife) => {
    const X = x => x + dx, Y = y => y + dy;
    if (knife) {   // 앞 장화 목에 꽂은 칼: 감은 손잡이와 은 끝 쇠가 접힌 목 위로 솟음
    }
    const shaft = aaPoly([[X(7.4), Y(6)], [X(15.2), Y(6)], [X(15.6), Y(17.4)], [X(19.6), Y(19.2)], [X(24.6), Y(20.6)], [X(26.6), Y(22.6)], [X(26.2), Y(24.6)], [X(6.4), Y(24.6)], [X(6.2), Y(19)]]);
    K.shape(shaft, 'dleather', { n: 'cylx', bevel: 1.4, lift: lift - .05, tex: (x, y) => (aaHash(x, y) > .9 ? -.2 : 0) });   // 목·발
    K.line(X(16.2), Y(18.4), X(24.2), Y(21.2), 'dleather', 4);   // 발등 빛
    K.shape(aaPoly([[X(5.8), Y(23.6)], [X(26.6), Y(23.6)], [X(26), Y(25.8)], [X(6.2), Y(25.8)]]), 'shadow', { n: 'flat', ty: .3, bevel: 0, lift: lift });   // 부드러운 밑창
    K.shape(aaPoly([[X(6.4), Y(3)], [X(16.4), Y(3)], [X(16.2), Y(9.2)], [X(13.6), Y(8.2)], [X(11.4), Y(10.4)], [X(9), Y(8.4)], [X(6.4), Y(9.4)]]), 'leather', { n: 'cylx', bevel: .8, lift: lift + .15 });   // 접어 내린 밝은 안쪽 가죽
    K.shape(aaEll(X(11.4), Y(3.4), 4.6, 1), 'dark', { n: 'flat', bevel: 0, edge: false });   // 장화 입구
    for (const y of [16.4, 19.4]) K.shape(aaPoly([[X(6.4), Y(y)], [X(15.6), Y(y - .2)], [X(15.8), Y(y + 1.3)], [X(6.2), Y(y + 1.5)]]), 'shadow', { n: 'cyly', bevel: 0, lift: lift + .15 });   // 발목 끈
    K.px(X(14), Y(17), 'iron', 5).px(X(14), Y(20), 'iron', 5);
    if (knife) {   // 앞 장화 목에 꽂은 칼: 감은 손잡이와 은 끝 쇠가 접힌 목 위로 높이 솟음
      K.tube([[X(13), Y(3.4)], [X(14.6), Y(-2.6)]], 1.05, 'linen', { lift: .1, ring: q => ((q * 6 | 0) % 2 ? -.4 : .1) });
      K.shape(aaEll(X(14.9), Y(-3.6), 1.4, 1.3), 'silver', { n: 'dome', bevel: 0, lift: .2, shine: 1 });
      K.line(X(11), Y(3.6), X(15.4), Y(4.2), 'iron', 4);   // 날밑 (목 위에 걸침)
    }
  };
  one(4.4, -1.2, -.25, false);
  one(-.6, 5.2, 0, true);
};
AA_DRAW.arm_ck_r01 = K => {   // 그림자 두건 망토: 밤빛 긴 망토, 깊은 두건과 그늘진 얼굴 자리, 보랏빛 테, 은 초승달 걸쇠, 단이 그림자처럼 풀려 흩어짐
  const hem = x => 26.6 + [0, 2.6, .6, 3.2, 1, 2.2, .2, 2.8][(x >> 1) & 7];
  const body = (x, y) => aaPoly([[11, 9], [21, 9], [25.6, 13], [29, 27], [3, 27], [6.4, 13]])(x, y) || (y >= 26 && y < hem(Math.floor(x)) && x > 3.4 && x < 28.6);
  K.shape(body, 'night2', { n: (x, y) => [Math.sin((x - 2) * .7) * .55 + (x - 16) / 30, -.1, .8], bevel: 1, tex: (x, y) => (y > 25 && aaHash(x, y) > .55 ? -.25 : 0) });   // 망토 자락 (세로 주름)
  for (let x = 4; x < 28; x++) { const b = hem(x); if (aaHash(x, 5) > .45) K.px(x, b + .4, 'night2', 1); if (aaHash(x, 9) > .7) K.px(x, b + 1.6, 'night2', 0); }   // 풀려 흩어지는 그림자
  for (const [x, y] of [[6, 31], [13, 31], [21, 31], [26, 30]]) K.px(x, y, 'night2', 1);
  K.shape((x, y) => body(x, y) && (Math.abs(x - 16) > 0 && (x < 6.4 + (y - 13) * -.24 + 1.8 && x > 3 || x > 25.6 + (y - 13) * .24 - 1.8 && x < 29) && y > 12), 'lilac', { n: 'flat', bevel: 0, lift: -.35 });   // 옆 테
  K.shape(aaOr(aaEll(16, 9.6, 8.6, 8.2), aaPoly([[11, 4], [16.4, -.4], [21.6, 4.4]])), 'night2', { n: (x, y) => { const u = (x - 16) / 9, v = (y - 9) / 9; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.4, lift: .1 });   // 두건
  K.shape(aaAnd(aaEll(16, 11, 6.6, 6.6), aaNot(aaEll(16, 11.6, 5, 5.4))), 'night2', { n: 'dome', bevel: .5, lift: .3, edge: false });   // 두건 테
  K.shape(aaEll(16, 11.6, 5, 5.4), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 그늘진 얼굴 자리
  K.px(14, 11, 'lilac', 5).px(18, 11, 'lilac', 5).px(14, 12, 'lilac', 2).px(18, 12, 'lilac', 2);   // 그늘 속 눈빛
  K.line(16, 17.6, 16, 26.6, 'night2', 1);   // 여밈
  K.shape(aaAnd(aaEll(16, 18.6, 2.8, 2.8), aaNot(aaEll(17.4, 17.8, 2.3, 2.3))), 'silver', { n: 'dome', bevel: 0, lift: .25, shine: 1, sharp: 6 });   // 은 초승달 걸쇠
};
const FF_RAMP = 'firefly';
AA_DRAW.acc_rg_002 = K => {   // 반딧불 반지: 가는 은 가락지, 네 발톱으로 물린 유리알 속 반딧불 (가운데가 빛남), 둘레를 나는 반딧불 셋
  aaRing(K, 16, 20.4, 2.4, [9.2, 5.4], [7.6, 4], 'silver', { shine: 1, sharp: 8 });
  for (const [x, y] of [[11.6, 14.6], [20.4, 14.6], [13.4, 18.6], [18.6, 18.6]]) K.shape(aaEll(x, y, 1, 1.4), 'silver', { n: 'dome', bevel: 0, lift: .2 });   // 발톱
  K.shape(aaEll(16, 13.2, 5.4, 5.2), 'mist', { n: 'dome', bevel: 1, lift: -.3, shine: 1, sharp: 8 });   // 유리알
  K.shape(aaEll(16, 13.6, 3.6, 3.4), FF_RAMP, { n: 'flat', bevel: 0, edge: false, tex: (x, y) => .6 - Math.hypot(x - 16, y - 13.6) * .3 });   // 반딧불 빛
  K.px(16, 14, FF_RAMP, 5).px(15, 13, FF_RAMP, 5).px(16, 13, FF_RAMP, 5);
  K.px(13, 10, 'mist', 5).px(14, 9, 'mist', 5);   // 유리 빛
  for (const [x, y, b] of [[5, 8, 1], [26, 6, 1], [27, 13, 0], [7, 4, 0]]) { K.px(x, y, FF_RAMP, 5); if (b) K.px(x + 1, y, FF_RAMP, 3).px(x - 1, y, FF_RAMP, 3).px(x, y + 1, FF_RAMP, 3).px(x, y - 1, FF_RAMP, 3); }   // 나는 반딧불
};
AA_DRAW.acc_nk_r01 = K => {   // 초승달 펜던트: 검은 가죽끈, 은 고리, 큰 은 초승달 안쪽에 박힌 보랏빛 돌
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.2, 1.4 + Math.sin(a) * 10.8]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'shadow', { lift: .1, ring: t => ((t * 30 | 0) % 2 ? -.25 : .1) });   // 가죽끈
  aaRing(K, 16, 12.6, 1, [1.8, 1.8], [.9, .9], 'silver', { shine: 1 });   // 고리
  const moon = aaAnd(aaEll(15, 22, 8.4, 8.4), aaNot(aaEll(19.4, 19.6, 6.8, 6.8)));
  K.shape(moon, 'silver', { n: 'dome', bevel: 1.4, shine: 1, sharp: 6 });   // 초승달
  K.shape(aaAnd(aaEll(15, 22, 6.4, 6.4), aaNot(aaEll(19, 19.8, 6.6, 6.6))), 'silver', { n: 'flat', bevel: 0, lift: -.15, edge: false, tex: (x, y) => ((x + y) % 4 === 0 ? -.3 : 0) });   // 새긴 안쪽 줄
  K.shape(aaEll(10.6, 24, 1.8, 1.8), 'lilac', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 6 });   // 보랏빛 돌
  K.px(10, 23, 'lilac', 5);
  K.px(24, 13, 'silver', 5).px(23, 13, 'silver', 3).px(25, 13, 'silver', 3).px(24, 12, 'silver', 3).px(24, 14, 'silver', 3);   // 반짝
};
AA_DRAW.acc_rl_r01 = K => {   // 자물쇠 따개: 큰 쇠고리에 꿴 갈고리·톱니 따개·L자 쐐기와 작은 놋쇠 열쇠, 고리 위를 감은 가죽 고리
  K.tube([[15.4, 2.2], [21.2, 3.6], [22.8, 8.4], [19.8, 12.4], [13.2, 12.6], [9.4, 9.2], [10.2, 4.4], [15.4, 2.2]], .95, 'iron', { lift: .1 });   // 쇠고리
  K.shape(aaRRect(15.4, 2.6, 4.4, 3.4, 1, .12), 'leather', { n: 'cylx', bevel: .6, lift: .1, tex: (x, y) => (x === 15 ? -.35 : 0) });   // 감은 가죽 고리
  K.tube([[15.4, .6], [15.8, -1.4]], .8, 'leather', { lift: -.05 });
  // 갈고리 따개 (왼쪽): 가는 자루 끝이 위로 굽음
  K.tube([[11.6, 11], [9, 19], [7, 26.4]], .72, 'steel', { lift: .2 });
  K.tube([[7, 26.4], [5.6, 28.2], [4.4, 27]], .72, 'steel', { lift: .15 });
  K.shape(aaRRect(10.4, 15, 2.4, 3.6, .8, .3), 'shadow', { n: 'cylx', bevel: 0, lift: .2 });   // 손잡이 감개
  // 톱니 따개 (가운데): 끝이 물결
  K.tube([[15.4, 12.6], [14.8, 19], [14.4, 23]], .72, 'steel', { lift: .1 });
  [[14.4, 23], [15.6, 24.4], [14, 25.8], [15.4, 27.2], [14.2, 28.6]].reduce((a, b) => { K.tube([a, b], .7, 'steel', { lift: .15 }); return b; });
  K.shape(aaRRect(15.1, 15.8, 2.4, 3.6, .8, .05), 'shadow', { n: 'cylx', bevel: 0, lift: .2 });
  // L자 쐐기 (오른쪽 위)
  K.tube([[20.6, 11.2], [25.4, 14.4]], .8, 'iron', { lift: .25 }); K.tube([[25.4, 14.4], [26, 19.6]], .8, 'iron', { lift: .1 });
  // 작은 놋쇠 열쇠 (오른쪽 아래)
  K.tube([[18.4, 12.8], [20.4, 17.4]], .5, 'iron', { lift: .1 });   // 작은 고리
  aaRing(K, 21, 19.8, 1, [2.9, 2.7], [1.3, 1.2], 'brass', { shine: 1, sharp: 8 });
  K.shape(aaRect(20.2, 22.2, 21.8, 29.6), 'brass', { n: 'cylx', bevel: 0, lift: .15 });
  K.shape(aaRect(21.8, 26.6, 24, 27.6), 'brass', { n: 'flat', bevel: 0, lift: .05 }); K.shape(aaRect(21.8, 28.6, 23.4, 29.6), 'brass', { n: 'flat', bevel: 0, lift: -.05 });   // 이
};
// ── 도적 · 거미·늪·고블린 구간 (거미줄 복면·소매치기·녹인 금화·도둑 열쇠, 기름 먹인 늪 옷) ──
AA_DRAW.arm_hd_r02 = K => {   // 거미줄 복면: 잿빛 두건 속 얼굴을 거미줄로 칭칭 감은 복면 (방사 실·둥근 실), 눈 틈의 옅은 빛, 두건 밑으로 늘어진 실에 매달린 작은 거미
  K.shape(aaPoly([[6.4, 20], [25.6, 20], [28.8, 29.6], [3.2, 29.6]]), 'ash', { n: 'cylx', bevel: 1, lift: -.14, tex: aaFold(1.2) });   // 어깨 자락
  K.shape(aaOr(aaEll(16, 14, 10.6, 10.8), aaPoly([[9, 7], [16, 1.6], [23, 7]])), 'ash', { n: (x, y) => { const u = (x - 16) / 11, v = (y - 13) / 12; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.6, tex: (x, y) => (aaHash(x, y) > .9 ? -.2 : 0) });   // 두건
  K.shape(aaAnd(aaEll(16, 16.2, 8.2, 8.8), aaNot(aaEll(16, 16.6, 6.6, 7.4))), 'ash', { n: 'dome', bevel: .6, lift: .2, edge: false });   // 접힌 테
  K.shape(aaEll(16, 16.6, 6.6, 7.4), 'snow', { n: 'dome', bevel: .6, lift: -.55, tex: (x, y) => (aaHash(x, y) > .8 ? -.15 : 0) });   // 감은 실 바탕 (그늘진 잿빛)
  const C0 = [16, 18];
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + .2; K.line(C0[0] + Math.cos(a) * 1.2, C0[1] + Math.sin(a) * 1.2, C0[0] + Math.cos(a) * 7, C0[1] + Math.sin(a) * 7.6, 'snow', 5); }   // 방사 실
  for (const r of [2.6, 4.8]) for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; K.px(C0[0] + Math.cos(a) * r, C0[1] + Math.sin(a) * r * 1.05, 'snow', 4); }   // 둥근 실
  K.shape(aaRRect(16, 14.2, 11, 2.4, .8), 'dark', { n: 'flat', bevel: 0, lift: -.7, edge: false });   // 눈 틈
  K.px(13, 14, 'mist', 5).px(12, 14, 'mist', 3).px(19, 14, 'mist', 5).px(20, 14, 'mist', 3);   // 눈빛
  K.line(9.4, 19.4, 6.4, 25, 'snow', 4).line(10.4, 21.6, 9, 26, 'snow', 3).line(22.4, 19.6, 24.6, 24, 'snow', 3);   // 흘러내린 실
  K.line(25.8, 21.4, 26.2, 25.6, 'snow', 4);   // 거미가 매달린 실
  K.shape(aaEll(26.4, 27.4, 1.7, 1.5), 'shadow', { n: 'dome', bevel: 0, lift: .25, shine: 1 }); K.px(26, 27, 'shadow', 5);   // 작은 거미
  for (const [x, y] of [[24, 26], [24, 28], [29, 26], [29, 28], [23, 29], [30, 29]]) K.px(x, y, 'shadow', 2);   // 거미 다리
  K.px(26, 28, 'crimson', 5).px(27, 28, 'crimson', 4);
};
AA_DRAW.arm_gl_r02 = K => {   // 소매치기 장갑: 손가락이 긴 얇은 검은 장갑, 집게손가락 끝 놋쇠 갈고리 골무, 손가락 사이에 끼운 금화, 손목에 매단 동전 주머니
  const fing = [[[9, 14], [7.8, 8.6], [7.4, 5]], [[12.4, 13], [11.8, 6.4], [11.6, 2.4]], [[15.8, 13], [16.2, 6.4], [16.6, 2.6]], [[19, 14], [20.2, 9.4], [21.2, 6.4]]];
  fing.forEach((p, i) => K.tube(p, 1.2, 'shadow', { lift: i === 0 || i === 3 ? -.1 : .04 }));   // 길고 가는 손가락
  K.shape(aaEll(11.6, 2.2, 1.3, 1.4), 'brass', { n: 'dome', bevel: 0, lift: .25, shine: 1 }); K.px(11, 0, 'brass', 4).px(10, 1, 'brass', 3);   // 집게손가락 끝 갈고리 골무
  K.shape(aaEll(19, 4.4, 2.2, 2.3), 'gold', { n: (x, y) => [(x - 19) / 9, (y - 4.4) / 9, .95], bevel: .5, lift: .3, shine: 1, sharp: 6 });   // 손가락 사이에 끼운 금화
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; K.px(19 + Math.cos(a) * 1.6, 4.4 + Math.sin(a) * 1.6, 'gold', 2); }
  K.px(18, 3, 'gold', 5);
  K.tube([[8.6, 19], [5.6, 16], [4.4, 12.4]], [1.8, 1.4], 'shadow', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.6, 12.6], [20.6, 12.6], [20.4, 20], [15, 21], [8.2, 20]]), 'shadow', { n: 'dome', bevel: 1.4, lift: -.06 });   // 손등
  K.line(10, 16.6, 18.6, 16.2, 'shadow', 1);   // 손등 솔기
  K.shape(aaPoly([[8.6, 19.6], [20.4, 19.6], [21.4, 30.6], [7.8, 30.6]]), 'shadow', { n: 'cylx', bevel: .6, lift: -.08 });   // 긴 손목
  K.shape(aaRect(8.2, 22.4, 21, 23.8), 'leather', { n: 'cyly', bevel: 0, lift: .15 });   // 주머니 끈
  K.tube([[19.4, 23.4], [22.6, 25]], .5, 'leather', { lift: .1 });
  K.shape(aaOr(aaEll(25, 28.6, 4.4, 3.4), aaPoly([[22.6, 25.6], [27.4, 25.6], [28.4, 27.6], [21.6, 27.6]])), 'leather', { n: 'dome', bevel: 1, lift: .05, tex: (x, y) => (aaHash(x, y) > .86 ? -.2 : 0) });   // 동전 주머니
  K.line(22.4, 26, 27.6, 26, 'dleather', 1);   // 졸라맨 주둥이
  K.px(24, 24, 'gold', 5).px(25, 24, 'gold', 4).px(26, 25, 'gold', 3);   // 삐져나온 금화
};
AA_DRAW.acc_rg_r02 = K => {   // 녹인 금화 반지: 금화를 녹여 두드린 울퉁불퉁한 굵은 가락지, 윗머리에 반쯤 박힌 금화 (테두리·얼굴 자국), 흘러내리다 굳은 금 방울
  aaRing(K, 16, 21.4, 3, [9.6, 6], [6.6, 3.6], 'gold', { shine: 1, sharp: 7 });
  K.shape(aaOr(aaEll(16, 15.4, 6.6, 3.6), aaEll(11, 16.6, 3, 2.4), aaEll(21, 16.4, 3, 2.4)), 'gold', { n: 'dome', bevel: 1, lift: .05, shine: 1, sharp: 6, tex: (x, y) => (aaHash(x, y) > .8 ? -.22 : 0) });   // 녹아 엉긴 금 덩이
  K.shape(aaEll(16, 9.6, 5.4, 5.6), 'gold', { n: (x, y) => [(x - 16) / 14, (y - 9.6) / 14, .9], bevel: .8, lift: .3, shine: 1, sharp: 8 });   // 반쯤 박힌 금화 (세워진 원판)
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; K.px(16 + Math.cos(a) * 4, 9.6 + Math.sin(a) * 4.2, 'gold', Math.sin(a - 2.4) > .3 ? 4 : 2); }   // 금화 테 (돋을새김)
  for (const [x, y] of [[16, 7], [17, 7], [15, 8], [16, 8], [17, 8], [16, 9], [17, 9], [18, 9], [16, 10], [15, 11], [16, 11], [17, 11], [18, 11]]) K.px(x, y, 'gold', 2);   // 옆얼굴 자국
  K.px(15, 7, 'gold', 5).px(17, 10, 'gold', 4);
  for (const [x, y, h] of [[8.6, 24, 3], [13, 26.8, 2], [22.6, 25.6, 3.4]]) { K.tube([[x, y], [x + .2, y + h]], [.9, .7], 'gold', { lift: .2 }); K.shape(aaEll(x + .2, y + h + .6, 1.2, 1.2), 'gold', { n: 'dome', bevel: 0, lift: .3, shine: 1 }); }   // 굳은 금 방울
  K.px(13, 6, 'gold', 5).px(12, 6, 'gold', 4).px(13, 5, 'gold', 4);   // 반짝
  K.px(25, 6, 'gold', 5).px(24, 6, 'gold', 3).px(26, 6, 'gold', 3).px(25, 5, 'gold', 3).px(25, 7, 'gold', 3);
};
AA_DRAW.acc_nk_r02 = K => {   // 도둑 열쇠 목걸이: 해진 가죽끈 끝 큰 쇠고리에 꿴 열쇠 넷이 부채처럼 늘어짐 (놋쇠 큰 열쇠·쇠 열쇠·은 열쇠·녹슨 열쇠)
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 11.6, .6 + Math.sin(a) * 6.4]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05, ring: t => ((t * 26 | 0) % 2 ? -.3 : .1) });   // 가죽끈
  const key = (ang, mat, len, bowR, teeth) => {   // 열쇠: 쇠고리 아래로 늘어짐 (머리 고리·자루·이)
    const ux = Math.sin(ang), uy = Math.cos(ang), bx = 16 + ux * 2.4, by = 10.6 + uy * 2.4;
    const ex = bx + ux * (bowR * 2 + len), ey = by + uy * (bowR * 2 + len);
    K.tube([[bx + ux * bowR * 1.7, by + uy * bowR * 1.7], [ex, ey]], .85, mat, { lift: .15 });   // 자루
    for (let i = 0; i < teeth; i++) { const t = bowR * 2 + len - .6 - i * 1.8, px = bx + ux * t, py = by + uy * t; K.tube([[px, py], [px + uy * 2.4, py - ux * 2.4]], .65, mat, { lift: .05 }); }   // 이
    aaRing(K, bx + ux * bowR, by + uy * bowR, .9, [bowR, bowR], [bowR * .42, bowR * .42], mat, { shine: 1, sharp: 7 });   // 머리 고리
  };
  key(.95, 'rust', 6.4, 1.8, 1);
  key(-.95, 'silver', 6.6, 1.9, 2);
  key(.34, 'iron', 9, 2.1, 2);
  key(-.3, 'brass', 10, 2.6, 3);   // 큰 놋쇠 열쇠 (맨 앞)
  aaRing(K, 16, 9.4, 1, [2.8, 2.4], [1.6, 1.2], 'iron', { shine: 1 });   // 쇠고리
  K.px(13, 8, 'iron', 5).px(14, 7, 'iron', 4);
};
AA_DRAW.arm_ch_002 = K => {   // 기름 먹인 외투: 무릎 아래까지 오는 늪빛 외투 (기름 먹인 천이 번들거림), 높이 세운 깃, 나무 단추 고리 셋, 갈라진 자락
  const gloss = (x, y) => (Math.abs((x - 9) - (y - 6) * .32) < .8 || Math.abs((x - 21) - (y - 6) * -.22) < .6 ? .38 : 0) + (aaHash(x, y) > .92 ? -.18 : 0);
  K.shape(aaPoly([[9, 5], [13.4, 4], [16, 7], [18.6, 4], [23, 5], [27.8, 8.4], [29.4, 21], [26, 21.6], [25, 13.4], [25.6, 30.6], [17, 30.6], [16, 26], [15, 30.6], [6.4, 30.6], [7, 13.4], [6, 21.6], [2.6, 21], [4.2, 8.4]]), 'oil', { n: 'cylx', bevel: 1.2, lift: -.04, tex: gloss, shine: 1 });   // 외투 몸·긴 소매
  K.line(7, 14, 6.6, 30, 'oil', 1).line(25, 14, 25.4, 30, 'oil', 1).line(16, 9, 16, 26, 'oil', 1);   // 솔기·앞섶
  K.shape(aaPoly([[9.6, 1.2], [13.6, 1.8], [16, 6.6], [18.4, 1.8], [22.4, 1.2], [22, 7.2], [16, 10.4], [10, 7.2]]), 'oil', { n: 'cyly', bevel: .8, lift: .15, shine: 1 });   // 세운 깃
  K.shape(aaEll(16, 2.6, 3, 1.4), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const y of [12.4, 16.8, 21.2]) { K.line(13.4, y, 18.6, y, 'linen', 3); K.shape(aaRRect(15, y, 2.6, 1.3, .6), 'horn', { n: 'cylx', bevel: 0, lift: .3 }); }   // 나무 단추와 끈 고리
  K.shape(aaRect(6.2, 21.4, 9.6, 22.6), 'linen', { n: 'cyly', bevel: 0, lift: .1 }).shape(aaRect(22.4, 21.4, 25.8, 22.6), 'linen', { n: 'cyly', bevel: 0, lift: .1 });   // 소매 끝 동여맨 끈
  for (const [x, y] of [[10, 25], [21, 27], [24, 18]]) K.px(x, y, 'mist', 4).px(x, y + 1, 'mist', 2);   // 맺힌 물방울
};
AA_DRAW.arm_ch_n04 = K => {   // 늪 사공 조끼: 소매 없는 가죽 조끼 (앞을 끈으로 성글게 엮음), 목에 두른 녹빛 수건, 어깨에 걸쳐 허리까지 늘어진 삼 밧줄 타래와 쇠갈고리
  K.shape(aaPoly([[10, 4], [13.4, 3.6], [16, 8], [18.6, 3.6], [22, 4], [25, 6], [24.4, 10.4], [25.4, 13], [25.4, 28], [26.6, 30.4], [5.4, 30.4], [6.6, 28], [6.6, 13], [7.6, 10.4], [7, 6]]), 'leather', { n: 'cylx', bevel: 1.2, lift: -.06, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });   // 조끼 (팔 구멍이 파임)
  K.shape(aaPoly([[14, 8], [18, 8], [17.6, 27], [14.4, 27]]), 'linen', { n: 'flat', bevel: 0, lift: -.45, edge: false });   // 앞 틈 (삼베 속옷)
  for (let y = 11; y <= 24; y += 3.2) K.line(13.4, y, 18.6, y + 1.4, 'dleather', 4).line(13.4, y + 1.4, 18.6, y, 'dleather', 3);   // 엮은 가죽 끈
  K.shape(aaPoly([[10.4, 2.6], [21.6, 2.6], [20.4, 7.4], [16, 10.4], [11.6, 7.4]]), 'rust', { n: 'cyly', bevel: .6, lift: .2, tex: (x, y) => ((x + y) % 3 === 0 ? -.2 : 0) });   // 목 수건
  K.shape(aaPoly([[14.4, 9], [17.6, 9], [16.8, 13.4], [15.2, 13.4]]), 'rust', { n: 'cyly', bevel: 0, lift: .1 });   // 수건 매듭 끝
  K.shape(aaRect(6.6, 23.8, 25.4, 25.8), 'dleather', { n: 'cyly', bevel: 0, lift: .05 });   // 허리띠
  const coil = (cx, cy, rx, ry) => { const p = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * Math.PI * 2; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; };
  const twist = t => ((t * 40 | 0) % 2 ? -.35 : .1);
  K.tube([[22.6, 3], [24.4, 9], [22.6, 15.4], [19, 19.6]], 1.1, 'wool', { lift: .15, ring: twist });   // 어깨에 건 밧줄
  for (const k of [0, 1, 2]) K.tube(coil(12 + k * .5, 22.4 + k * .9, 6 - k * .4, 4.4 - k * .2), 1.05, 'wool', { lift: .08 + k * .06, ring: twist });   // 밧줄 타래 (세 바퀴)
  K.tube([[19, 19.6], [20.6, 24.4], [20, 27.6], [18.2, 27.4]], .8, 'iron', { lift: .25 });   // 쇠갈고리
};
AA_DRAW.arm_bt_002 = K => {   // 늪 장화 (두 짝, 옆에서): 허벅지까지 올라오는 번들번들한 늪빛 장화, 맨 위 끈과 고리, 아래로 갈수록 묻은 진흙, 흘러내리는 물방울
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    const shaft = aaPoly([[X(7), Y(-1)], [X(15.4), Y(-1.6)], [X(15.4), Y(17.6)], [X(19.6), Y(19.4)], [X(24.4), Y(20.8)], [X(26.4), Y(22.8)], [X(26), Y(24.6)], [X(6.4), Y(24.6)], [X(6.6), Y(18)]]);
    K.shape(shaft, 'oil', { n: 'cylx', bevel: 1.4, lift: lift, shine: 1, tex: (x, y) => (Math.abs(x - X(9.6)) < .7 && y < Y(16) ? .4 : 0) });   // 목 (긴 빛줄)
    K.shape((x, y) => shaft(x, y) && y > Y(15) + Math.sin(x * 1.3) * 1.4, 'mud', { n: 'cylx', bevel: .4, lift: lift + .05, tex: (x, y) => (aaHash(x, y) > .7 ? -.25 : .05) });   // 묻은 진흙
    for (const [x, y] of [[X(9), Y(12)], [X(13), Y(10)], [X(11), Y(13.6)]]) K.px(x, y, 'mud', 3);   // 튄 진흙
    K.shape(aaPoly([[X(5.8), Y(23.6)], [X(26.6), Y(23.6)], [X(26), Y(25.8)], [X(6.2), Y(25.8)]]), 'dark', { n: 'flat', ty: .3, bevel: 0, lift: lift });   // 밑창
    K.shape(aaRect(X(6.6), Y(1.4), X(15.6), Y(3)), 'dleather', { n: 'cyly', bevel: 0, lift: lift + .15 });   // 맨 위 끈
    K.shape(aaRect(X(13.4), Y(1), X(15.8), Y(3.4)), 'iron', { n: 'flat', bevel: 0, lift: lift + .25 });
    K.shape(aaEll(X(11.2), Y(-1.2), 4.2, .9), 'dark', { n: 'flat', bevel: 0, edge: false });   // 장화 입구
    K.px(X(16), Y(8), 'mist', 5).px(X(16), Y(9), 'mist', 3).px(X(16), Y(11), 'mist', 2);   // 흘러내리는 물방울
  };
  one(4.6, -.6, -.25);
  one(-.8, 5.6, 0);
};
AA_DRAW.arm_ck_n04 = K => {   // 늪 사공 비옷: 깊은 두건을 쓴 종 모양 기름 비옷 (번들번들), 가슴 나무 단추 둘, 단에서 떨어지는 빗물
  const body = aaPoly([[11, 8], [21, 8], [25.4, 12], [29.4, 27.4], [2.6, 27.4], [6.6, 12]]);
  K.shape(body, 'oil', { n: (x, y) => [Math.sin((x - 2) * .55) * .4 + (x - 16) / 26, -.1, .85], bevel: 1, shine: 1, tex: (x, y) => (Math.abs((x - 9) - (y - 12) * -.3) < .6 ? .4 : 0) });   // 비옷 자락 (빛줄)
  K.line(3, 27.6, 29, 27.6, 'oil', 1);   // 단
  K.shape(aaOr(aaEll(16, 9.4, 8.4, 8.2), aaPoly([[10.4, 4.4], [16, 0], [21.6, 4.4]])), 'oil', { n: (x, y) => { const u = (x - 16) / 9, v = (y - 9) / 9; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.4, lift: .1, shine: 1 });   // 두건
  K.shape(aaAnd(aaEll(16, 10.8, 6.4, 6.4), aaNot(aaEll(16, 11.4, 4.8, 5.2))), 'oil', { n: 'dome', bevel: .5, lift: .3, edge: false });   // 두건 테
  K.shape(aaEll(16, 11.4, 4.8, 5.2), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 얼굴 그늘
  K.px(14, 12, 'skin', 3).px(18, 12, 'skin', 3);
  K.line(16, 17, 16, 27.4, 'oil', 1);   // 여밈
  for (const y of [19, 23]) K.shape(aaRRect(16, y, 2.6, 1.3, .6), 'horn', { n: 'cylx', bevel: 0, lift: .3 });   // 나무 단추
  for (const [x, y, n] of [[5, 29, 2], [11, 30, 1], [19, 29, 2], [26, 30, 1], [23, 31, 0]]) { K.px(x, y, 'mist', 5); if (n) K.px(x, y - 1, 'mist', 2); if (n > 1) K.px(x, y + 1.6, 'mist', 3); }   // 떨어지는 빗물
};
AA_DRAW.arm_ck_n05 = K => {   // 안개 넝마 망토: 늪 안개에 삭아 갈가리 찢어진 잿빛 풀색 망토, 구멍, 단 끝이 안개로 풀려 흩어짐
  const strip = x => 22 + [7, 3, 8.6, 1.6, 6, 9, 2.4, 7.6, 4][Math.floor((x - 3) / 3) % 9] || 22;
  const body = (x, y) => aaPoly([[10, 5], [22, 5], [26, 10], [29, 22], [3, 22], [6, 10]])(x, y) || (y >= 21 && y < strip(x) && x > 3.4 && x < 28.6 && ((Math.floor(x) - 3) % 3) !== 2);
  const holes = (x, y) => Math.hypot(x - 10, y - 15) < 1.4 || Math.hypot(x - 21, y - 12) < 1.1 || Math.hypot(x - 18, y - 19) < 1.2;
  K.shape((x, y) => body(x, y) && !holes(x, y), 'sage', { n: (x, y) => [Math.sin((x - 2) * .6) * .5 + (x - 16) / 30, -.1, .8], bevel: 1, tex: (x, y) => (y > 18 ? -(y - 18) * .03 : 0) + (aaHash(x, y) > .8 ? -.2 : 0) });   // 넝마 자락
  for (let x = 4; x < 28; x++) { const b = strip(x); if (aaHash(x, 7) > .5) K.px(x, b + .5, 'mist', 3); if (aaHash(x, 3) > .75) K.px(x, b + 1.8, 'mist', 4); }   // 안개로 풀리는 끝
  K.shape(aaPoly([[9.4, 1.6], [22.6, 1.6], [24, 7], [16, 9.6], [8, 7]]), 'sage', { n: 'cyly', bevel: .8, lift: .2, tex: (x, y) => (aaHash(x, y) > .82 ? -.2 : 0) });   // 내려 둔 두건 (어깨 덮개)
  K.shape(aaEll(16, 3.4, 4.6, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[13.6, 7.6], [16, 9.2], [18.4, 7.6]], .6, 'reed', { lift: .2 });   // 삼끈 여밈
  for (const [x, y, k] of [[2, 12, 4], [29, 16, 3], [1, 19, 3], [30, 9, 4], [27, 4, 3]]) K.px(x, y, 'mist', k).px(x + 1, y, 'mist', k - 2);   // 둘레 안개
};
AA_DRAW.acc_rl_n04 = K => {   // 젖은 지도 조각: 찢어진 양피지 쪽지 (끝이 말림), 잉크 물길·점선 길·붉은 X, 젖어 번진 잉크, 맺힌 물방울
  const edge = (x, y) => aaPoly([[5, 6], [12, 4.4], [19, 5.4], [27.4, 4], [26.6, 12], [28, 19], [25.4, 27.6], [16, 26.4], [9, 28.2], [4.6, 22], [6, 14]])(x, y) && !(x > 21 && y < 9 && x - 21 > (9 - y) * 1.2);
  K.shape(edge, 'parch', { n: (x, y) => [Math.sin(x * .4) * .25, Math.sin(y * .35) * .2, .9], bevel: 1, tex: (x, y) => (aaHash(x, y) > .8 ? -.12 : 0) + (y > 18 ? -.12 : 0) });   // 양피지
  K.shape(aaPoly([[21.4, 4.6], [27, 4.2], [25.6, 9.4]]), 'parch', { n: 'dome', bevel: .4, lift: .25 });   // 말려 올라간 귀퉁이
  K.tube([[7, 9], [10.6, 12], [9, 16.4], [12.4, 21], [11, 25.6]], .55, 'teal', { lift: -.1 });   // 물길 (잉크)
  for (const [x, y] of [[14, 10], [16, 12], [18, 13], [20, 15], [21, 17], [22, 19]]) K.px(x, y, 'dark', 4);   // 점선 길
  K.line(21, 19, 24, 22, 'crimson', 5).line(24, 19, 21, 22, 'crimson', 4);   // 붉은 X
  for (const [x, y, h] of [[15, 22, 4], [18, 23, 3], [8, 18, 3]]) for (let i = 0; i < h; i++) K.px(x, y + i, 'teal', 2 - (i > 1 ? 1 : 0));   // 번져 흘러내린 잉크
  for (const [x, y] of [[13, 7], [24, 25]]) K.px(x, y, 'mist', 5).px(x + 1, y, 'mist', 3).px(x, y + 1, 'mist', 3);   // 물방울
  K.px(16, 29, 'mist', 4).px(16, 30, 'mist', 2);
};
// ── 도적 · 협곡·모래·해적 구간 (해적 복면 두건·갑판 가죽 조끼, 약탈자 장갑·붉은 망토, 모래 장화·모래바람 두건 망토·모래알 반지·모래시계 목걸이, 녹슨 나침반) ──
AA_DRAW.arm_hd_r03 = K => {   // 해적 복면 두건: 검붉은 바탕에 흰 물방울 무늬 두건 (뒤통수 매듭에서 두 자락이 날림), 코 밑을 가린 검은 복면 천, 그늘 속 눈빛, 귀의 금 고리
  K.tube([[24.6, 10.4], [28, 13.6], [30.4, 18.8]], [1.7, .9], 'crimson', { lift: -.15, ring: t => ((t * 8 | 0) % 2 ? -.2 : .05) });   // 날리는 매듭 자락
  K.tube([[24, 11.4], [26.4, 17], [26.2, 22.6]], [1.5, .8], 'crimson', { lift: -.32 });
  K.shape(aaEll(16, 16.4, 9.2, 10.4), 'dark', { n: 'dome', bevel: .6, lift: -.5 });   // 그늘진 얼굴
  K.shape(aaPoly([[7.2, 19.6], [24.8, 19.6], [24, 24], [20.4, 27.4], [16, 30.6], [11.6, 27.4], [8, 24]]), 'shadow', { n: (x, y) => [(x - 16) / 12, (y - 22) / 14, .85], bevel: 1.2, lift: -.08, tex: aaFold(1.4) });   // 복면 천 (코 밑에서 턱 아래로 뾰족하게)
  K.line(16, 20.2, 16, 23.4, 'shadow', 4);   // 콧마루
  K.shape(aaAnd(aaEll(16, 14.2, 10.6, 10.6), aaRect(0, 0, 32, 15.2)), 'crimson', { n: (x, y) => { const u = (x - 16) / 11, v = (y - 13) / 11; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.5, lift: -.05, tex: aaFold(1.1) });   // 두건
  K.tube([[5.6, 14.6], [10.6, 15.6], [16, 15.9], [21.4, 15.6], [26.4, 14.6]], 1.05, 'crimson', { lift: .15 });   // 접은 단
  K.shape(aaEll(25.4, 10.6, 2.4, 2.2), 'crimson', { n: 'dome', bevel: .5, lift: .1 });   // 뒤통수 매듭
  for (const [x, y] of [[11, 6], [16, 4], [21, 6], [8, 10.6], [13.4, 10], [18.6, 9.6], [23, 12.2], [6, 14], [16, 13.4]]) K.px(x, y, 'bone', 5).px(x + 1, y, 'bone', 4).px(x, y + 1, 'bone', 3);   // 흰 물방울 무늬
  K.px(12, 18, 'bone', 5).px(13, 18, 'bone', 4).px(19, 18, 'bone', 5).px(20, 18, 'bone', 4).px(12, 17, 'dark', 0).px(20, 17, 'dark', 0);   // 그늘 속 눈빛
  aaRing(K, 6.4, 21.6, .8, [2, 2.6], [1, 1.5], 'gold', { shine: 1, sharp: 7 });   // 금 귀고리
  K.px(5, 19, 'gold', 5);
};
AA_DRAW.arm_ch_r03 = K => {   // 갑판 가죽 조끼: 흰·남색 줄무늬 선원 셔츠 (소매·앞 틈·젖힌 깃), 그 위 짙은 가죽 조끼와 놋쇠 단추 두 줄, 허리에 두른 검붉은 천과 늘어진 매듭 자락
  const stripe = (x, y) => ((y + .4) % 3.2) < 1.5;
  const sleeves = aaOr(aaPoly([[8.6, 4.4], [4.2, 7], [1.6, 20.4], [5.8, 21.4], [7.6, 12]]), aaPoly([[23.4, 4.4], [27.8, 7], [30.4, 20.4], [26.2, 21.4], [24.4, 12]]));
  K.shape(sleeves, 'linen', { n: 'cylx', bevel: 1, lift: .08, tex: (x, y) => (aaHash(x, y) > .9 ? -.15 : 0) });   // 줄무늬 셔츠 소매
  K.shape(aaAnd(sleeves, stripe), 'navy', { n: 'cylx', bevel: 0, lift: .2, edge: false });
  const gap = aaPoly([[11.6, 2.8], [20.4, 2.8], [18.6, 29], [13.4, 29]]);
  K.shape(gap, 'linen', { n: 'flat', bevel: 0, lift: -.05 });   // 앞 틈의 셔츠
  K.shape(aaAnd(gap, stripe), 'navy', { n: 'flat', bevel: 0, lift: .1, edge: false });
  const panel = sd => aaPoly([[16 + sd * 4.6, 2.6], [16 + sd * 7.8, 3.2], [16 + sd * 9.6, 6.4], [16 + sd * 8.6, 10.6], [16 + sd * 9.9, 13.6], [16 + sd * 10.2, 29.8], [16 + sd * 2.2, 29.8], [16 + sd * 2.2, 12.6]]);
  for (const sd of [-1, 1]) K.shape(panel(sd), 'dleather', { n: 'cylx', bevel: 1.2, lift: -.02, tex: (x, y) => (aaHash(x, y) > .87 ? -.2 : 0) });   // 가죽 조끼 앞판
  K.line(9.4, 14, 9.6, 29, 'dleather', 1).line(22.6, 14, 22.4, 29, 'dleather', 1);   // 솔기
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 2.4, 1.8], [16 + sd * 5.2, 2.2], [16 + sd * 3.6, 6.8]]), 'linen', { n: 'dome', bevel: .3, lift: .25 });   // 젖힌 셔츠 깃
  for (const y of [11.4, 14.8, 18.2]) for (const x of [12.4, 19.6]) K.shape(aaEll(x, y, 1.15, 1.15), 'brass', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 6 });   // 놋쇠 단추 두 줄
  K.shape(aaPoly([[5.6, 21.2], [26.4, 21.2], [26.8, 25.2], [5.2, 25.2]]), 'crimson', { n: 'cyly', bevel: .6, lift: .1, tex: aaFold(1) });   // 허리 천
  K.tube([[21.4, 24.8], [20.4, 28], [21, 31]], [1.5, 1.1], 'crimson', { lift: .05 });   // 늘어진 매듭 자락
  K.tube([[22.8, 24.8], [24.4, 27.8], [24.8, 30.6]], [1.3, 1], 'crimson', { lift: -.12 });
  K.shape(aaEll(21.8, 23.2, 2.3, 2.1), 'crimson', { n: 'dome', bevel: .3, lift: .3 });   // 매듭
};
AA_DRAW.arm_gl_n05 = K => {   // 약탈자 장갑: 두툼한 검붉은 가죽 장갑, 손가락 마디에 박은 구리 징 넷, 해진 손목에 질끈 묶은 붉은 천 (매듭 자락이 날림)
  const fing = [[[9.4, 13], [8.8, 8.8], [8.8, 6.2]], [[12.6, 12], [12.4, 6.8], [12.4, 4.2]], [[15.8, 12], [16, 6.8], [16.2, 4.4]], [[18.8, 13], [19.4, 9], [19.8, 6.8]]];
  fing.forEach((p, i) => K.tube(p, 1.42, 'chitin', { lift: i === 0 || i === 3 ? -.12 : .04, ring: t => (t > .45 && t < .56 ? -.35 : 0) }));   // 두툼한 손가락 (마디 주름)
  K.tube([[8.4, 18.6], [5.6, 15.4], [4.4, 11.8]], [2, 1.5], 'chitin', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.4, 11.4], [20.8, 11.4], [20.6, 19.6], [15, 20.8], [8, 19.6]]), 'chitin', { n: 'dome', bevel: 1.4, lift: -.08, tex: (x, y) => (aaHash(x, y) > .86 ? -.2 : 0) });   // 손등
  K.line(9, 16.4, 19.6, 16, 'chitin', 1);   // 솔기
  for (const [x, y] of [[9.4, 12.4], [12.6, 11.6], [15.8, 11.6], [18.8, 12.4]]) { K.shape(aaEll(x, y + .3, 1.6, 1.3), 'dark', { n: 'flat', bevel: 0, edge: false }); K.shape(aaEll(x, y, 1.35, 1.25), 'copper', { n: 'dome', bevel: 0, lift: .5, shine: 1, sharp: 7 }); K.px(x - .5, y - .5, 'copper', 5); }   // 구리 징
  K.shape(aaPoly([[8.4, 19.4], [20.6, 19.4], [22, 30.2], [7.8, 30.2]]), 'chitin', { n: 'cylx', bevel: .6, lift: -.06 });   // 팔뚝
  for (let x = 8; x < 22; x += 2) K.px(x + (aaHash(x, 3) > .5 ? 1 : 0), 30.6 + (aaHash(x, 4) > .5 ? 0 : .8), 'chitin', 1);   // 해진 끝
  K.shape(aaPoly([[7.6, 22.2], [21.6, 21.6], [22, 25.2], [7.8, 25.8]]), 'crimson', { n: 'cyly', bevel: .6, lift: .15, tex: aaFold(.9) });   // 묶은 붉은 천
  K.tube([[22.6, 22.8], [26.2, 20.8], [29.6, 21.8]], [1.3, .7], 'crimson', { lift: .05 });   // 날리는 자락
  K.tube([[22.8, 24.6], [26.4, 26.4], [28.8, 29.4]], [1.2, .6], 'crimson', { lift: -.15 });
  K.shape(aaEll(21.8, 23.6, 1.9, 2), 'crimson', { n: 'dome', bevel: .3, lift: .3 });   // 매듭
};
AA_DRAW.arm_bt_n05 = K => {   // 모래 장화 (두 짝): 부드러운 모래빛 가죽 장화, 정강이를 감은 천과 엇갈린 끈, 살짝 들린 코, 장화 목에서 흘러내리는 모래와 쌓인 모래
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    const shaft = aaPoly([[X(7.4), Y(1)], [X(15), Y(.6)], [X(15.2), Y(16.8)], [X(19.6), Y(18.6)], [X(24.6), Y(19.2)], [X(27.2), Y(17.8)], [X(26.8), Y(21.4)], [X(25.2), Y(23.8)], [X(6.4), Y(23.8)], [X(6.8), Y(16)]]);
    K.shape(shaft, 'sand', { n: 'cylx', bevel: 1.4, lift, tex: (x, y) => (aaHash(x, y) > .85 ? -.15 : 0) });   // 부드러운 가죽
    K.shape((x, y) => shaft(x, y) && y > Y(3.6) && y < Y(13.6), 'linen', { n: 'cylx', bevel: .6, lift: lift + .08, tex: aaFold(.9) });   // 정강이를 감은 천
    for (const k of [0, 1, 2]) { K.line(X(7.4), Y(4.6 + k * 3), X(14.8), Y(6.6 + k * 3), 'dleather', 2); K.line(X(14.8), Y(4.6 + k * 3), X(7.4), Y(6.6 + k * 3), 'dleather', 3); }   // 엇갈린 끈
    K.shape(aaPoly([[X(6), Y(22.8)], [X(25.6), Y(22.8)], [X(25), Y(25)], [X(6.4), Y(25)]]), 'leather', { n: 'flat', ty: .3, bevel: 0, lift });   // 밑창
    K.shape(aaRRect(X(11.2), Y(1.8), 8.8, 1.8, .7), 'sand', { n: 'cyly', bevel: 0, lift: lift + .2 });   // 접힌 장화 목
    K.shape(aaEll(X(11.2), Y(.9), 3.8, .9), 'dark', { n: 'flat', bevel: 0, edge: false });   // 장화 입구
  };
  one(4.6, -.6, -.25);
  one(-.8, 5.6, 0);
  for (const [x, y, k] of [[6, 7, 5], [5, 9, 4], [5, 11, 4], [4, 13, 3], [4, 16, 3], [4, 19, 2], [4, 23, 2]]) K.px(x, y, 'sand', k);   // 흘러내리는 모래
  K.shape(aaEll(4.4, 31, 3.4, 1.4), 'sand', { n: 'dome', bevel: 0, lift: .1, tex: (x, y) => (aaHash(x, y) > .6 ? -.2 : .1) });   // 쌓인 모래
};
AA_DRAW.arm_ck_n07 = K => {   // 약탈자 붉은 망토 (뒤에서): 검붉은 망토, 어깨를 두른 검은 늑대 털, 등에 칠한 세 줄 발톱 자국, 칼에 베여 너덜너덜한 단과 구멍
  const hem = x => 25 + [3.6, .4, 5.2, 1.4, 4.4, 0, 2.6, 5.6, .8, 3.6][Math.floor(x / 2.8) % 10];
  const body = (x, y) => (aaPoly([[9, 6], [23, 6], [27, 12], [29.4, 25.4], [2.6, 25.4], [5, 12]])(x, y) || (y >= 25 && y < hem(x) && x > 3 && x < 29)) && !(y > 25.6 && Math.floor(x) % 5 === 2);
  const holes = (x, y) => Math.hypot(x - 8.6, y - 19.4) < 1.2 || Math.hypot(x - 23.4, y - 21.6) < 1;
  K.shape((x, y) => body(x, y) && !holes(x, y), 'crimson', { n: (x, y) => [Math.sin((x - 2) * .7) * .5 + (x - 16) / 30, -.1, .8], bevel: 1, tex: (x, y) => (aaHash(x, y) > .85 ? -.2 : 0) + (y > 24 ? -.1 : 0) });   // 망토 자락
  for (const o of [-4.2, 0, 4.2]) K.tube([[12.4 + o, 11.6], [15 + o, 16.4], [17.4 + o, 22.6]], [1.05, .35], 'bone', { lift: -.15 });   // 세 줄 발톱 자국
  const tuft = (x, w) => Math.abs((x / w) % 1 - .5) * 2;   // 0 at a tip, 1 between
  const fur = (x, y) => { const d = Math.abs(x - 16); if (d > 13.4) return false;
    const top = 2.6 + d * d * .028 + tuft(x + .7, 2.3) * 1.6, bot = 10.4 + (d > 10 ? (d - 10) * 1.5 : 0) + (1 - tuft(x, 2.6)) * 3.2; return y > top && y < bot; };
  K.shape(fur, 'shadow', { n: (x, y) => [(x - 16) / 15, (y - 7) / 7, .85], bevel: .8, lift: .05, tex: (x, y) => (((x * .8 + y * .35) | 0) % 2 ? -.25 : .1) + (aaHash(x, y) > .84 ? .3 : 0) });   // 검은 늑대 털 깃 (결·삐친 털끝)
  for (const [x, y] of [[8, 6], [12, 4], [17, 4], [22, 5], [10, 9], [15, 8], [20, 9], [25, 8]]) K.px(x, y, 'ash', 5).px(x + 1, y + 1, 'ash', 3);   // 털끝 빛
};
AA_DRAW.arm_ck_n06 = K => {   // 모래바람 두건 망토: 모래빛 두건 망토 (쓴 두건, 코·입을 덮은 얼굴 가리개), 단 가까이 붉은 줄 둘, 술 단, 뒤로 흩날리는 모래
  const hem = x => 27.4 + (Math.floor(x) % 2 ? 1.8 : 0);
  const body = (x, y) => aaPoly([[11, 8], [21, 8], [25.6, 12.4], [28.4, 27.6], [3.6, 27.6], [6.4, 12.4]])(x, y) || (y >= 27 && y < hem(x) && x > 4 && x < 28);
  K.shape(body, 'sand', { n: (x, y) => [Math.sin((x - 2) * .6) * .45 + (x - 16) / 30, -.1, .8], bevel: 1, tex: (x, y) => (aaHash(x, y) > .86 ? -.15 : 0) });   // 망토 자락
  K.shape((x, y) => body(x, y) && ((y > 21.2 && y < 22.8) || (y > 24.2 && y < 25.4)), 'crimson', { n: 'flat', bevel: 0, lift: -.05, edge: false });   // 붉은 줄 둘
  K.line(16, 18.6, 16, 27, 'sand', 1);   // 여밈
  K.shape(aaOr(aaEll(16, 9.6, 8.6, 8.2), aaPoly([[11, 4], [16.4, -.2], [21.6, 4.4]])), 'sand', { n: (x, y) => { const u = (x - 16) / 9, v = (y - 9) / 9; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.4, lift: .05 });   // 쓴 두건
  K.shape(aaAnd(aaEll(16, 11, 6.6, 6.6), aaNot(aaEll(16, 11.6, 5, 5.4))), 'sand', { n: 'dome', bevel: .5, lift: .25, edge: false });   // 두건 테
  K.shape(aaEll(16, 11.6, 5, 5.4), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 얼굴 그늘
  K.px(14, 10, 'bone', 5).px(18, 10, 'bone', 5);   // 눈빛
  K.shape(aaOr(aaAnd(aaEll(16, 11.6, 5.4, 5.8), aaRect(0, 11.6, 32, 32)), aaPoly([[11, 12], [21, 12], [20, 17.4], [16, 19], [12, 17.4]])), 'linen', { n: (x, y) => [(x - 16) / 9, (y - 14) / 9, .85], bevel: .8, lift: .15, tex: aaFold(1.2) });   // 얼굴 가리개
  for (const [x, y, k] of [[27, 5, 4], [29, 8, 3], [30, 12, 4], [28, 2, 3], [31, 10, 2], [26, 2, 2], [29, 15, 3], [31, 17, 2]]) K.px(x, y, 'sand', k);   // 흩날리는 모래
  K.line(24.6, 6.6, 28.6, 5.4, 'sand', 2).line(25.4, 10, 30, 9.4, 'sand', 2);
};
AA_DRAW.acc_rg_n05 = K => {   // 모래알 반지: 구리 가락지, 받침 발톱에 물린 호박 구슬 (속에 붉은 협곡 모래가 반쯤 고임), 구슬 밑에서 졸졸 흘러내리는 모래알
  aaRing(K, 16, 21.4, 3, [9.4, 6], [6.6, 3.8], 'copper', { shine: 1, sharp: 7 });
  K.shape(aaPoly([[10.4, 17.8], [21.6, 17.8], [19.8, 13.6], [12.2, 13.6]]), 'copper', { n: 'cylx', bevel: .6, lift: .1, shine: 1 });   // 받침
  K.shape(aaEll(16, 9.4, 6, 6), 'ember', { n: 'dome', bevel: .6, lift: .1, shine: 1, sharp: 8 });   // 호박 구슬
  K.shape((x, y) => aaEll(16, 9.4, 5.2, 5.2)(x, y) && y > 10.2 + Math.sin(x * .9) * .5, 'sand', { n: 'flat', bevel: 0, lift: -.1, edge: false, tex: (x, y) => (aaHash(x, y) > .6 ? -.2 : .1) });   // 고인 모래
  for (const sd of [-1, 1]) K.tube([[16 + sd * 5.4, 14.6], [16 + sd * 6.4, 10.4]], [.8, .5], 'copper', { lift: .3 });   // 받침 발톱
  K.px(13, 6, 'ember', 5).px(14, 5, 'ember', 5).px(13, 5, 'ember', 4).px(12, 7, 'ember', 4);   // 빛
  for (const [x, y, k] of [[16, 20, 5], [16, 22, 4], [16, 24, 4], [17, 27, 3], [16, 30, 3]]) K.px(x, y, 'sand', k);   // 흘러내리는 모래알
};
AA_DRAW.acc_nk_n05 = K => {   // 모래시계 목걸이: 가죽끈, 놋쇠 틀(위아래 둥근 판·기둥 둘)에 끼운 유리 모래시계, 위 모래가 가는 줄로 흘러 아래에 쌓임
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 11.6, .4 + Math.sin(a) * 7]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05 });   // 가죽끈
  aaRing(K, 16, 8.6, .8, [1.7, 1.5], [.7, .6], 'brass', { shine: 1 });   // 고리
  const glass = aaOr(aaEll(16, 15.6, 4.6, 3.9), aaEll(16, 23.2, 4.6, 3.9), aaRect(15, 18.6, 17, 20.2));
  K.shape(glass, 'mist', { n: 'dome', bevel: .4, lift: -.15, shine: 1 });   // 유리
  K.shape((x, y) => glass(x, y) && y > 16.8 && y < 19.6, 'sand', { n: 'flat', bevel: 0, lift: .05, edge: false });   // 위에 남은 모래
  K.shape((x, y) => glass(x, y) && y > 23.2 + Math.abs(x - 16) * .45, 'sand', { n: 'dome', bevel: 0, lift: .1, edge: false, tex: (x, y) => (aaHash(x, y) > .7 ? -.15 : .05) });   // 아래 쌓인 모래
  K.line(16, 19.4, 16, 23.6, 'sand', 5);   // 흐르는 모래 줄
  for (const x of [10.8, 21.2]) K.tube([[x, 12.4], [x, 26.4]], .75, 'brass', { lift: .25 });   // 기둥
  K.shape(aaRRect(16, 11.4, 13, 2.2, .8), 'brass', { n: 'cyly', bevel: .4, lift: .2, shine: 1 });   // 위 판
  K.shape(aaRRect(16, 27.4, 13, 2.2, .8), 'brass', { n: 'cyly', bevel: .4, lift: .2, shine: 1 });   // 아래 판
  K.px(13, 14, 'mist', 5).px(13, 15, 'mist', 4).px(13, 22, 'mist', 4);   // 유리 빛
};
AA_DRAW.acc_rl_n05 = K => {   // 녹슨 나침반: 뚜껑을 젖혀 연 구리 나침반 (녹과 푸른 녹 얼룩), 누런 판에 붉은 N, 비스듬히 떨리는 바늘 (붉은 끝·쇠 끝), 옆 고리와 짧은 사슬
  const rust = (x, y) => (aaHash(x, y) > .8 ? -.3 : 0) + (aaHash(x + 7, y) > .9 ? .2 : 0);
  K.shape(aaEll(16, 6, 9.6, 3.8), 'rust', { n: 'cyly', bevel: .6, lift: -.05, tex: rust });   // 젖힌 뚜껑 (테)
  K.shape(aaEll(16, 6.2, 8, 2.8), 'copper', { n: (x, y) => [(x - 16) / 14, -.4, .9], bevel: 0, lift: .1, shine: 1, edge: false });   // 뚜껑 안쪽 (반들한 구리)
  K.px(12, 5, 'copper', 5).px(13, 5, 'copper', 4);
  K.shape(aaRect(13.4, 9.6, 18.6, 11.6), 'copper', { n: 'cyly', bevel: 0, lift: .1 });   // 경첩
  K.shape(aaEll(16, 20.4, 10.6, 10), 'rust', { n: 'dome', bevel: 1.2, lift: .05, shine: 1, tex: rust });   // 구리 몸통
  K.shape(aaEll(16, 20.4, 8, 7.6), 'parch', { n: 'flat', bevel: 0, lift: .05, edge: false, tex: (x, y) => (aaHash(x, y) > .85 ? -.15 : 0) });   // 누런 판
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; K.px(16 + Math.cos(a) * 6.4, 20.4 + Math.sin(a) * 6.1, 'dark', k % 2 ? 2 : 4); }   // 눈금
  for (const [x, y] of [[15, 14], [15, 15], [15, 16], [16, 15], [17, 14], [17, 15], [17, 16]]) K.px(x, y, 'crimson', 4);   // N
  K.tube([[16, 20.4], [20.8, 15.6]], [1.2, .3], 'crimson', { lift: .3 });   // 바늘 붉은 끝
  K.tube([[16, 20.4], [11.2, 25.2]], [1.2, .3], 'iron', { lift: .2 });   // 바늘 쇠 끝
  K.shape(aaEll(16, 20.4, 1, 1), 'brass', { n: 'dome', bevel: 0, lift: .4, shine: 1 });   // 바늘 축
  for (const [x, y] of [[8, 16], [24, 26], [21, 29], [7, 23]]) K.px(x, y, 'teal', 3).px(x + 1, y, 'teal', 2);   // 푸른 녹
  aaRing(K, 27.6, 13.6, .8, [1.8, 1.8], [.8, .8], 'rust', { shine: 1 });   // 옆 고리
  K.px(29, 11, 'iron', 4).px(30, 10, 'iron', 3).px(31, 8, 'iron', 4);   // 짧은 사슬
};
// ── 도적 · 성채 구간 (밀정 차림: 외알 안경 두건·버클 가죽옷·숨긴 칼날 장갑·소리 없는 장화·어둠에 녹는 망토·독 반지·눈 인식표·훔친 성채 열쇠) ──
AA_DRAW.arm_hd_r04 = K => {   // 밀정 두건: 검은 두건 속 그늘진 얼굴, 코까지 올린 검은 복면, 오른눈에 낀 놋쇠 외알 안경(푸른 알이 번뜩)과 늘어진 사슬
  K.shape(aaPoly([[6.4, 20], [25.6, 20], [28.8, 29.6], [3.2, 29.6]]), 'jet', { n: 'cylx', bevel: 1, lift: -.12, tex: aaFold(1.2) });   // 어깨 자락
  K.shape(aaOr(aaEll(16, 14, 10.6, 10.8), aaPoly([[9, 7], [16, 1.4], [23, 7]])), 'jet', { n: (x, y) => { const u = (x - 16) / 11, v = (y - 13) / 12; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.6, shine: 1, tex: (x, y) => (aaHash(x, y) > .9 ? -.2 : 0) });   // 두건
  K.shape(aaAnd(aaEll(16, 16.2, 8.2, 8.8), aaNot(aaEll(16, 16.6, 6.6, 7.4))), 'jet', { n: 'dome', bevel: .6, lift: .25, edge: false });   // 접힌 테
  K.shape(aaEll(16, 16.6, 6.6, 7.4), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 그늘진 얼굴
  K.shape(aaAnd(aaEll(16, 16.8, 6.8, 7.6), aaRect(0, 16.4, 32, 32)), 'shadow', { n: (x, y) => [(x - 16) / 9, (y - 20) / 9, .85], bevel: .8, lift: .05, tex: aaFold(1.3) });   // 코까지 올린 복면
  K.line(16, 17, 16, 21, 'shadow', 4);
  K.px(12, 14, 'lilac', 4).px(13, 14, 'lilac', 2);   // 왼눈 빛
  aaRing(K, 19.6, 13.8, .9, [2.9, 2.9], [1.8, 1.8], 'brass', { shine: 1, sharp: 7 });   // 외알 안경 테
  K.shape(aaEll(19.6, 13.8, 1.9, 1.9), 'ice', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 8 });   // 푸른 알
  K.px(19, 13, 'ice', 5).px(18, 13, 'ice', 5).px(19, 12, 'ice', 4);
  for (const [x, y] of [[22, 16], [23, 18], [23, 20], [24, 22], [24, 24]]) K.px(x, y, 'brass', 4);   // 늘어진 사슬
  K.px(23, 17, 'brass', 2).px(24, 21, 'brass', 2);
};
AA_DRAW.arm_ch_r04 = K => {   // 밀정의 검은 가죽옷: 몸에 붙는 반들한 검은 가죽옷, 턱까지 세운 깃, 옆으로 여민 은 단추, 가슴을 두른 은 버클 띠 셋, 허리띠에 꽂은 작은 약병 셋(초록·보라·호박)
  K.shape(aaPoly([[9, 4.4], [13.4, 3.6], [16, 6.6], [18.6, 3.6], [23, 4.4], [27.6, 8], [29.6, 21.6], [26, 22.2], [24.8, 13.6], [25, 30.4], [7, 30.4], [7.2, 13.6], [6, 22.2], [2.4, 21.6], [4.4, 8]]), 'jet', { n: 'cylx', bevel: 1.2, lift: -.02, shine: 1, tex: (x, y) => (aaHash(x, y) > .9 ? -.18 : 0) });   // 몸·긴 소매
  K.shape(aaPoly([[10.4, 1], [14, 1.6], [16, 5.6], [18, 1.6], [21.6, 1], [21.2, 6.6], [16, 9], [10.8, 6.6]]), 'jet', { n: 'cyly', bevel: .8, lift: .15, shine: 1 });   // 세운 깃
  K.shape(aaEll(16, 2.4, 2.8, 1.2), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.line(19, 8, 18.6, 29, 'jet', 0);   // 옆 여밈
  for (const y of [10, 14, 26]) K.px(19.6, y, 'silver', 5).px(20.4, y, 'silver', 3);   // 은 단추
  for (const y of [11.6, 15.6, 19.6]) {   // 은 버클 띠
    K.shape(aaPoly([[7.4, y - .9], [24.6, y - .9], [24.6, y + .9], [7.4, y + .9]]), 'ash', { n: 'cyly', bevel: 0, lift: -.1 });
    K.shape(aaAnd(aaRRect(21.4, y, 3.2, 2.6, .6), aaNot(aaRect(20.9, y - .5, 22.1, y + .5))), 'silver', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 7 });
  }
  K.shape(aaRect(7, 22.4, 25, 24.4), 'dleather', { n: 'cyly', bevel: 0, lift: .15 });   // 허리띠
  [[10.6, 'venom'], [13.4, 'lilac'], [16.2, 'ember']].forEach(([x, m]) => { K.shape(aaRRect(x, 25.4, 1.9, 4, .8), m, { n: 'cylx', bevel: 0, lift: .3, shine: 1 }); K.px(x - 1, 23, 'horn', 4).px(x, 23, 'horn', 3); });   // 약병 셋 (코르크 마개)
};
AA_DRAW.arm_gl_r04 = K => {   // 밀정 장갑: 얇은 검은 가죽 장갑, 팔뚝 아래 은 장치 덮개, 손목 밑에서 손끝 너머로 튀어나온 가느다란 숨긴 칼날
  K.tube([[22.4, 22], [23, 12], [23.4, 1.2]], [1.1, .3], 'steel', { lift: .35 });   // 숨긴 칼날
  K.line(23.6, 3, 23.8, 14, 'steel', 5);
  const fing = [[[9.4, 14], [8.8, 8.6], [8.6, 5]], [[12.6, 13], [12.4, 6.4], [12.4, 2.8]], [[15.8, 13], [16, 6.4], [16.2, 3]], [[18.8, 14], [19.4, 9], [19.8, 6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'jet', { lift: i === 0 || i === 3 ? -.08 : .04, ring: t => (t > .5 && t < .58 ? -.3 : 0) }));   // 가는 손가락
  K.tube([[8.4, 19], [5.6, 15.8], [4.4, 12.4]], [1.7, 1.3], 'jet', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.6, 12.6], [20.4, 12.6], [20.2, 20], [15, 21], [8.2, 20]]), 'jet', { n: 'dome', bevel: 1.4, lift: -.06, shine: 1 });   // 손등
  K.line(10, 16.6, 18.6, 16.2, 'jet', 0);
  K.shape(aaPoly([[8.6, 19.6], [20.4, 19.6], [21.4, 30.6], [7.8, 30.6]]), 'jet', { n: 'cylx', bevel: .6, lift: -.08 });   // 팔뚝
  K.shape(aaPoly([[17.4, 19.4], [24.6, 19], [25.6, 29.4], [18.6, 29.8]]), 'steel', { n: 'cylx', bevel: .5, lift: .1, shine: 1 });   // 은 장치 덮개
  for (const y of [21.6, 27.4]) K.rivet(21.6, y, 'silver');
  K.line(18.6, 24.6, 25, 24.2, 'steel', 1);
};
AA_DRAW.arm_bt_r04 = K => {   // 소리 없는 장화 (두 짝): 털 바닥을 댄 부드러운 검은 장화, 굵게 감은 잿빛 털실 띠, 발목의 털, 발밑에서 피었다 사라지는 그림자
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    const shaft = aaPoly([[X(7.4), Y(1)], [X(15), Y(.6)], [X(15.2), Y(16.6)], [X(20), Y(18.4)], [X(24.6), Y(19.6)], [X(26.2), Y(21.6)], [X(25.4), Y(23.8)], [X(6.4), Y(23.8)], [X(6.8), Y(16)]]);
    K.shape(shaft, 'jet', { n: 'cylx', bevel: 1.4, lift, tex: (x, y) => (aaHash(x, y) > .88 ? -.15 : 0) });   // 부드러운 검은 가죽
    for (const k of [0, 1, 2, 3]) K.shape((x, y) => shaft(x, y) && y > Y(3.2 + k * 3.1) && y < Y(5 + k * 3.1), 'ash', { n: 'cylx', bevel: 0, lift: lift + .12, tex: (x, y) => ((x + y) % 2 < 1 ? -.15 : .1) });   // 감은 털실 띠
    K.shape(aaPoly([[X(5.8), Y(22.8)], [X(26), Y(22.8)], [X(25.4), Y(25.2)], [X(6.2), Y(25.2)]]), 'ash', { n: 'flat', ty: .3, bevel: 0, lift, tex: (x, y) => (aaHash(x, y) > .5 ? -.2 : .1) });   // 털 바닥
    K.shape(aaRRect(X(11.2), Y(1.6), 9.2, 2.6, 1), 'ash', { n: 'cyly', bevel: .4, lift: lift + .2, tex: (x, y) => (aaHash(x, y) > .55 ? -.25 : .1) });   // 발목 털
  };
  one(4.6, -.6, -.25);
  one(-.8, 5.6, 0);
  for (const [x, y, k] of [[3, 29, 3], [2, 27, 2], [28, 30, 3], [30, 28, 2], [26, 31, 2], [5, 31, 2]]) K.px(x, y, 'night2', k);   // 피었다 사라지는 그림자
};
AA_DRAW.arm_ck_r04 = K => {   // 밀정의 검은 망토: 높이 세운 깃의 매끈한 검은 망토, 안쪽 남색 안감, 가슴의 은 사슬 걸쇠, 아래로 갈수록 어둠에 녹아 비치는 자락
  const body = aaPoly([[10.4, 6], [21.6, 6], [26, 11], [29, 30.6], [3, 30.6], [6, 11]]);
  K.shape((x, y) => body(x, y) && !(y > 22 && ((x + y) % 2 < 1) && aaHash(x, y) < (y - 22) / 9), 'jet', { n: (x, y) => [Math.sin((x - 2) * .7) * .5 + (x - 16) / 30, -.1, .8], bevel: 1, shine: 1 });   // 망토 자락 (아래는 성글게 비침)
  K.shape((x, y) => body(x, y) && Math.abs(x - 16) < 2.4 + (y - 9) * .18 && y > 9 && !(y > 22 && ((x + y) % 2 < 1)), 'navy', { n: 'flat', bevel: 0, lift: -.25, edge: false });   // 앞 틈의 남색 안감
  K.shape(aaPoly([[8.4, 1.4], [12.6, 2], [16, 8.4], [19.4, 2], [23.6, 1.4], [24.4, 8.4], [20.4, 11], [16, 12], [11.6, 11], [7.6, 8.4]]), 'jet', { n: 'cyly', bevel: .8, lift: .2, shine: 1 });   // 높이 세운 깃
  K.shape(aaPoly([[12.4, 3.4], [16, 9.6], [19.6, 3.4], [19, 8.8], [16, 10.6], [13, 8.8]]), 'navy', { n: 'flat', bevel: 0, lift: -.3, edge: false });   // 깃 안감
  K.tube([[11.6, 11.4], [14, 12.6], [16, 12.8], [18, 12.6], [20.4, 11.4]], .6, 'silver', { lift: .3, ring: t => ((t * 10 | 0) % 2 ? -.3 : .2) });   // 은 사슬
  for (const x of [11.4, 20.6]) K.shape(aaEll(x, 11.2, 1.4, 1.4), 'silver', { n: 'dome', bevel: 0, lift: .35, shine: 1 });   // 걸쇠
};
AA_DRAW.acc_rg_r04 = K => {   // 밀정의 독 반지: 강철빛 은 가락지, 뒤로 젖힌 둥근 경첩 뚜껑(해골 새김), 잔에 고인 초록 독, 가장자리로 흘러 뚝 떨어지는 독방울
  aaRing(K, 16, 22.4, 3, [9, 5.6], [6.4, 3.6], 'steel', { shine: 1, sharp: 7 });
  K.shape(aaEll(16, 9.4, 5.6, 4.6), 'steel', { n: (x, y) => [(x - 16) / 9, (y - 9.4) / 9 + .3, .85], bevel: .6, lift: -.05, shine: 1 });   // 젖힌 뚜껑
  K.shape(aaEll(16, 9.4, 3.6, 2.8), 'steel', { n: 'flat', bevel: 0, lift: -.3, edge: false });
  for (const [x, y] of [[15, 8], [16, 8], [17, 8], [14, 9], [18, 9], [15, 10], [17, 10], [16, 11]]) K.px(x, y, 'silver', 4);   // 해골 새김
  K.px(15, 9, 'dark', 0).px(17, 9, 'dark', 0);
  K.shape(aaRect(15, 12.4, 17, 14), 'steel', { n: 'cylx', bevel: 0, lift: .2 });   // 경첩
  K.shape(aaEll(16, 16, 6, 3.4), 'steel', { n: 'dome', bevel: .6, lift: .1, shine: 1 });   // 독 잔
  K.shape(aaEll(16, 15.4, 4.4, 2), 'venom', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 7 });   // 고인 독
  K.px(14, 15, 'venom', 5).px(15, 14, 'venom', 5);
  K.tube([[21.4, 16.4], [22.4, 19.4]], [.7, .9], 'venom', { lift: .2 });   // 흘러내림
  K.shape(aaEll(22.6, 21.4, 1.3, 1.6), 'venom', { n: 'dome', bevel: 0, lift: .3, shine: 1 }); K.px(22, 21, 'venom', 5);   // 독방울
  K.px(23, 27, 'venom', 4).px(23, 28, 'venom', 3).px(23, 30, 'venom', 2);
};
AA_DRAW.acc_nk_r04 = K => {   // 밀정의 인식 목걸이: 검은 끈, 은 테 두른 검은 쇠 마름모 인식표, 가운데 은으로 새긴 눈 (보랏빛 눈동자), 아래 작은 고리
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 11.6, .4 + Math.sin(a) * 7.4]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .65, 'shadow', { lift: .05 });   // 검은 끈
  aaRing(K, 16, 8.6, .8, [1.6, 1.5], [.7, .6], 'silver', { shine: 1 });
  K.shape(aaPoly([[16, 9.6], [25.4, 19], [16, 28.4], [6.6, 19]]), 'silver', { n: 'dome', bevel: .5, lift: .15, shine: 1 });   // 은 테
  K.shape(aaPoly([[16, 11.4], [23.6, 19], [16, 26.6], [8.4, 19]]), 'basalt', { n: 'dome', bevel: .8, lift: -.1, tex: (x, y) => (aaHash(x, y) > .85 ? -.2 : 0) });   // 검은 쇠
  K.shape(aaAnd(aaEll(16, 21.6, 6, 4.2), aaEll(16, 16.4, 6, 4.2)), 'silver', { n: 'flat', bevel: 0, lift: .2, shine: 1 });   // 눈 흰자 (은)
  K.shape(aaEll(16.6, 19, 1.9, 1.9), 'lilac', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 7 });   // 보랏빛 눈동자
  K.px(16, 19, 'dark', 0).px(17, 19, 'dark', 0).px(15, 18, 'lilac', 5);
  aaRing(K, 16, 29.8, .6, [1.2, 1.2], [.5, .5], 'silver', { shine: 1 });
};
AA_DRAW.acc_rl_r04 = K => {   // 훔친 성채 열쇠: 비스듬히 놓인 커다란 금 열쇠 (성 탑 모양 머리 고리·긴 자루·두 갈래 이), 머리에 묶은 남색 끈과 성채 문장 꼬리표
  K.tube([[11.6, 11.6], [26.8, 26.8]], 1.35, 'gold', { lift: .2, ring: t => (Math.abs(t - .5) < .03 ? .35 : 0) });   // 자루
  K.shape(aaPoly([[22, 27.6], [25.4, 24.2], [28.6, 27.4], [27.4, 28.6], [26, 27.2], [24.6, 28.6], [26, 30], [24.6, 31.4]]), 'gold', { n: 'dome', bevel: .3, lift: .25, shine: 1 });   // 이
  const bow = aaAnd(aaOr(aaEll(8.6, 8.6, 5.8, 5.8), aaPoly([[2.4, 6], [4.4, 1.4], [6.6, 4.4], [8.6, 1], [10.6, 4.4], [12.8, 1.4], [14.8, 6]])), aaNot(aaEll(8.6, 8.8, 2.6, 2.6)));
  K.shape(bow, 'gold', { n: 'dome', bevel: .8, lift: .1, shine: 1, sharp: 7 });   // 탑 모양 머리 고리
  K.px(8, 4, 'gold', 5).px(5, 7, 'gold', 5).px(4, 8, 'gold', 4);
  K.shape(aaEll(8.6, 8.8, 2.6, 2.6), 'navy', { n: 'flat', bevel: 0, lift: -.2, edge: false });   // 고리 안 (남색 끈이 비침)
  K.tube([[11.2, 12.6], [13.4, 17.6], [11.6, 22.4]], .7, 'navy', { lift: .1 });   // 남색 끈
  K.shape(aaRRect(9.6, 25.2, 5.6, 4.4, .8, .35), 'parch', { n: 'flat', bevel: .3, lift: .1 });   // 꼬리표
  K.px(9, 24, 'navy', 4).px(10, 25, 'gold', 4).px(9, 26, 'navy', 4);   // 성채 문장 자국
};
// ── 도적 · 화산 구간 (숯검정 차림: 재 가림 보안경 복면·흑요석 비늘 가죽옷·불씨 손끝 장갑·갈라진 숯검정 장화·타는 재 넝마 망토·그을린 해골 반지·재 해골 목걸이·흑요석 단검 조각) ──
AA_DRAW.arm_hd_r05 = K => {   // 재 가림 복면: 재 묻은 잿빛 두건, 코까지 감은 옅은 잿빛 복면(가로 주름), 그을린 호박빛 알을 낀 둥근 보안경과 가죽 끈, 둘레에 날리는 재와 불티
  const soot = (x, y) => (aaHash(x, y) > .86 ? -.22 : 0) + (aaHash(x >> 1, y >> 1) > .8 ? .12 : 0);
  K.shape(aaPoly([[6.4, 20], [25.6, 20], [28.8, 29.6], [3.2, 29.6]]), 'ash', { n: 'cylx', bevel: 1, lift: -.2, tex: (x, y) => aaFold(1.2)(x, y) + soot(x, y) });   // 어깨 자락
  K.shape(aaOr(aaEll(16, 14, 10.6, 10.8), aaPoly([[8.6, 8], [16, 2.2], [23.4, 8]])), 'ash', { n: (x, y) => { const u = (x - 16) / 11, v = (y - 13) / 12; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.6, tex: soot });   // 두건
  K.shape(aaAnd(aaEll(16, 16.2, 8.2, 8.8), aaNot(aaEll(16, 16.6, 6.6, 7.4))), 'ash', { n: 'dome', bevel: .6, lift: .15, edge: false });   // 접힌 테
  K.shape(aaEll(16, 16.6, 6.6, 7.4), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 그늘진 얼굴
  K.shape(aaAnd(aaEll(16, 16.8, 6.8, 7.6), aaRect(0, 16.6, 32, 32)), 'ash', { n: (x, y) => [(x - 16) / 9, (y - 20) / 9, .85], bevel: .8, lift: .45, tex: (x, y) => ((y | 0) % 2 ? -.14 : .1) });   // 감은 복면 (가로 주름)
  K.shape(aaAnd(aaOr(aaEll(16, 14, 10.6, 10.8), aaRect(5.4, 12.8, 26.6, 15)), aaRect(5, 12.8, 27, 15)), 'dleather', { n: 'cyly', bevel: 0, lift: .1 });   // 보안경 끈
  for (const cx of [12.2, 19.8]) {
    aaRing(K, cx, 13.9, .9, [3.3, 3.3], [2.1, 2.1], 'basalt', { shine: 1, sharp: 7 });   // 쇠 테
    K.shape(aaEll(cx, 13.9, 2.2, 2.2), 'ember', { n: (x, y) => [(x - cx) / 3, (y - 13.9) / 3 - .3, .8], bevel: 0, lift: -.15, shine: 1, sharp: 8 });   // 그을린 호박빛 알
    K.px(cx - 1, 13, 'ember', 5).px(cx, 13, 'ember', 5).px(cx - 1, 12, 'ember', 4).px(cx + 1, 15, 'ember', 1);
  }
  K.line(15.2, 13.6, 16.8, 13.6, 'basalt', 3);   // 코 다리
  for (const [x, y, m, k] of [[4, 6, 'ash', 5], [27, 4, 'ash', 4], [29, 11, 'ash', 5], [3, 12, 'ash', 3], [28, 7, 'lava', 4], [5, 9, 'lava', 3], [26, 1, 'lava', 3]]) K.px(x, y, m, k);   // 날리는 재·불티
};
AA_DRAW.arm_ch_r05 = K => {   // 흑요석 비늘 가죽옷: 그을린 검붉은 가죽옷, 가슴과 어깨에 겹쳐 꿰맨 흑요석 비늘(반들한 보랏빛 검은 유리), 비늘 틈마다 비치는 용암 빛, 구리 버클 허리띠
  const body = aaPoly([[9, 4.4], [13.4, 3.6], [16, 6.6], [18.6, 3.6], [23, 4.4], [27.6, 8], [29.6, 21.6], [26, 22.2], [24.8, 13.6], [25, 30.4], [7, 30.4], [7.2, 13.6], [6, 22.2], [2.4, 21.6], [4.4, 8]]);
  K.shape(body, 'basalt', { n: 'cylx', bevel: 1.2, lift: -.02, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });   // 몸·소매
  K.shape(aaEll(16, 4.6, 3, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });   // 목
  const plate = aaPoly([[8, 6.4], [13.4, 5], [16, 8], [18.6, 5], [24, 6.4], [24.4, 21], [7.6, 21]]);
  K.shape(plate, 'lava', aaGlow);   // 비늘 밑 용암 빛
  for (let r = 0; r < 6; r++) for (let c = -3; c <= 3; c++) {
    const cx = 16 + c * 3.3 + (r % 2 ? 1.65 : 0), cy = 7.6 + r * 2.7;
    if (!plate(cx, cy + .6)) continue;
    K.shape(aaAnd(aaEll(cx, cy, 1.4, 1.5), plate), 'obsidian', Object.assign({ n: (x, y) => [(x - cx) / 3, (y - cy) / 3 - .1, .8], bevel: .3, lift: -.35 }, aaGlass));
  }
  for (const s of [-1, 1]) K.shape(aaPoly([[16 + s * 7.4, 6.2], [16 + s * 11.6, 7.6], [16 + s * 12.8, 12], [16 + s * 9.4, 12.6], [16 + s * 7, 9.6]]), 'obsidian', Object.assign({ n: 'flat', tx: s * .35, ty: -.45, bevel: .8, lift: -.15 }, aaGlass));   // 어깨 큰 비늘
  K.shape(aaRect(7, 21.6, 25, 23.8), 'dleather', { n: 'cyly', bevel: 0, lift: .15 });   // 허리띠
  aaRing(K, 16, 22.7, .5, [1.9, 1.5], [.9, .5], 'copper', { shine: 1, sharp: 7 });   // 구리 버클
  aaCrack(K, [[10, 25], [11, 27.4], [10.4, 29.4]], 2); aaCrack(K, [[22, 25.4], [21.2, 28]], 2);   // 아랫단 그을린 틈
};
AA_DRAW.arm_gl_r05 = K => {   // 숯검정 장갑: 새까맣게 그을린 가죽 장갑, 손끝마다 남은 불씨, 손등의 그을린 금, 손끝에서 피어오르는 가는 연기
  const fing = [[[9.4, 15], [8.8, 9.6], [8.6, 6.4]], [[12.6, 14], [12.4, 7.4], [12.4, 4.2]], [[15.8, 14], [16, 7.4], [16.2, 4.4]], [[18.8, 15], [19.4, 10], [19.8, 7.4]]];
  fing.forEach((p, i) => K.tube(p, 1.4, 'basalt', { lift: i === 0 || i === 3 ? -.08 : .04, ring: t => (t > .5 && t < .58 ? -.3 : 0) }));   // 손가락
  fing.forEach(p => { const [x, y] = p[2]; K.shape(aaEll(x, y - .2, 1.3, 1.2), 'lava', aaGlow); K.px(x, y - 1, 'lava', 5); });   // 손끝 불씨
  K.tube([[8.4, 20], [5.6, 16.8], [4.4, 13.4]], [1.8, 1.4], 'basalt', { lift: -.1 });   // 엄지
  K.shape(aaEll(4.3, 13.2, 1.2, 1.1), 'lava', aaGlow); K.px(4, 12, 'lava', 5);
  K.shape(aaPoly([[7.6, 13.6], [20.6, 13.6], [20.4, 21], [15, 22], [8.2, 21]]), 'basalt', { n: 'dome', bevel: 1.4, lift: -.06, tex: (x, y) => (aaHash(x, y) > .84 ? -.25 : 0) });   // 손등
  aaCrack(K, [[11, 15.6], [12.6, 17.4], [12, 19.2]], 2); aaCrack(K, [[17.6, 16], [16.4, 18]], 2);   // 그을린 금
  K.shape(aaPoly([[8.6, 20.6], [20.4, 20.6], [21.8, 30.6], [7.4, 30.6]]), 'basalt', { n: 'cylx', bevel: .6, lift: -.12 });   // 팔뚝
  K.shape(aaRect(8.2, 21.6, 21, 23.6), 'ash', { n: 'cyly', bevel: 0, lift: .1, tex: (x, y) => ((x + y) % 2 < 1 ? -.15 : .1) });   // 손목 감은 천
  for (const [x, y, k] of [[12, 2, 4], [13, 1, 3], [12, 0, 2], [16.6, 2, 4], [17.4, 1, 3], [20.6, 5, 4], [21.4, 4, 3], [21, 3, 2]]) K.px(x, y, 'ash', k);   // 손끝 연기
};
AA_DRAW.arm_bt_r05 = K => {   // 숯검정 장화 (두 짝): 숯처럼 그을린 검은 가죽 장화, 갈라진 틈마다 비치는 열기, 앞코의 붉은 테, 발밑 그을음 자국과 꺼져 가는 불씨
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    const shaft = aaPoly([[X(7.4), Y(1)], [X(15), Y(.6)], [X(15.2), Y(16.6)], [X(20), Y(18.4)], [X(24.6), Y(19.6)], [X(26.2), Y(21.6)], [X(25.4), Y(23.8)], [X(6.4), Y(23.8)], [X(6.8), Y(16)]]);
    K.shape(shaft, 'basalt', { n: 'cylx', bevel: 1.4, lift, tex: (x, y) => (aaHash(x, y) > .85 ? -.22 : 0) + (aaHash(x >> 1, y >> 1) > .82 ? .14 : 0) });   // 그을린 가죽
    aaCrack(K, [[X(9), Y(4)], [X(10.4), Y(7)], [X(9.4), Y(9.6)], [X(11), Y(12)]], 3); aaCrack(K, [[X(13), Y(10)], [X(12), Y(13.4)]], 2); aaCrack(K, [[X(18), Y(19.6)], [X(20.6), Y(21)]], 3);   // 갈라진 틈의 열기
    K.shape(aaRRect(X(11.2), Y(1.6), 9.2, 2.4, 1), 'dleather', { n: 'cyly', bevel: .4, lift: lift + .2 });   // 목 단
    K.shape(aaPoly([[X(5.8), Y(22.8)], [X(26), Y(22.8)], [X(25.4), Y(25)], [X(6.2), Y(25)]]), 'basalt', { n: 'flat', ty: .3, bevel: 0, lift: lift - .1 });   // 바닥
    K.line(X(20), Y(22.6), X(25.6), Y(22.8), 'lava', 3);   // 앞코 붉은 테
  };
  one(4.6, -.6, -.25);
  one(-.8, 5.6, 0);
  for (const [x, y, m, k] of [[3, 29, 'basalt', 1], [4, 30, 'basalt', 1], [2, 30, 'lava', 3], [28, 30, 'basalt', 1], [29, 29, 'lava', 4], [27, 31, 'ember', 3], [30, 27, 'ash', 4], [31, 25, 'ash', 3]]) K.px(x, y, m, k);   // 그을음·불씨·연기
};
AA_DRAW.arm_ck_r05 = K => {   // 재 넝마 망토: 잿빛 넝마, 갈가리 찢긴 아랫자락 끝과 구멍 둘레가 아직 타고(용암 빛), 그을린 얼룩, 흩날리는 불티
  const holes = [[11.2, 16.4, 1.7], [20.6, 20.4, 1.4], [14.6, 24.6, 1.2], [21.4, 12.6, 1]];
  const rag = (x, y) => { const c = Math.floor(x / 2.6), L = 23.4 + aaHash(c, 7) * 7; return y < L - Math.abs((x / 2.6) % 1 - .5) * 3; };
  const inHole = (x, y, g) => holes.some(([hx, hy, r]) => ((x - hx) / (r + g)) ** 2 + ((y - hy) / ((r + g) * 1.2)) ** 2 < 1);
  const body = aaPoly([[10.4, 5], [21.6, 5], [26, 10], [29.6, 31], [2.4, 31], [6, 10]]);
  const cloth = (x, y) => body(x, y) && rag(x, y) && !inHole(x, y, 0);
  K.shape(cloth, 'ash', { n: (x, y) => [Math.sin((x - 2) * .7) * .5 + (x - 16) / 30, -.1, .8], bevel: 1, tex: (x, y) => (aaHash(x >> 1, y >> 1) > .74 ? -.25 : 0) + (y > 22 ? -.15 : 0) });   // 넝마 자락 (아래는 그을림)
  K.shape((x, y) => cloth(x, y) && (inHole(x, y, .9) || !rag(x, y + 1.3)), 'lava', aaGlow);   // 타는 구멍 둘레·찢긴 끝
  K.shape((x, y) => cloth(x, y) && (inHole(x, y, .45) || !rag(x, y + .6)), 'ember', aaGlow);
  K.shape(aaPoly([[8.4, 1.6], [12.6, 2.2], [16, 7.4], [19.4, 2.2], [23.6, 1.6], [25.4, 8], [21, 10.6], [16, 11.4], [11, 10.6], [6.6, 8]]), 'ash', { n: 'cyly', bevel: .8, lift: .2, tex: (x, y) => (aaHash(x, y) > .8 ? -.2 : 0) });   // 둘러 감은 깃
  K.shape(aaPoly([[12.4, 3.6], [16, 8.6], [19.6, 3.6], [19, 8], [16, 9.8], [13, 8]]), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[13, 10.6], [16, 11.6], [19, 10.6]], .7, 'dleather', { lift: .2 });   // 매듭 끈
  for (const [x, y, m, k] of [[4, 4, 'lava', 4], [27, 3, 'ember', 4], [29, 8, 'lava', 3], [2, 14, 'ash', 5], [30, 17, 'ash', 4], [6, 1, 'ash', 4]]) K.px(x, y, m, k);   // 불티·재
};
AA_DRAW.acc_rg_r05 = K => {   // 그을린 해골 반지: 검은 쇠 가락지 위 까맣게 탄 작은 해골, 빈 눈구멍 속 깜빡이는 불씨, 눈에서 새어 나오는 가는 연기
  aaRing(K, 16, 22.4, 3, [9.4, 5.6], [6.6, 3.6], 'basalt', { shine: 1, sharp: 7 });   // 가락지
  K.shape(aaRRect(16, 16.8, 9.6, 3, 1), 'basalt', { n: 'cyly', bevel: .4, lift: .1 });   // 받침
  K.shape(aaEll(16, 10.6, 7.4, 6.6), 'ash', { n: 'dome', bevel: 1.2, lift: .25, shine: 1, tex: (x, y) => (aaHash(x, y) > .82 ? -.3 : 0) + (y < 8 ? .2 : 0) });   // 탄 머리뼈
  K.shape(aaRRect(16, 16.4, 7.6, 3.2, 1), 'ash', { n: 'cylx', bevel: .5, lift: .1 });   // 턱
  for (const x of [13.6, 15.4, 17.2, 19]) K.line(x, 15.4, x, 17.6, 'basalt', 0);   // 이빨 틈
  for (const cx of [12.8, 19.2]) { K.shape(aaEll(cx, 11.4, 2.2, 2), 'dark', { n: 'flat', bevel: 0, edge: false }); K.shape(aaEll(cx, 11.6, 1.1, 1), 'lava', aaGlow); K.px(cx, 11, 'lava', 5); }   // 눈구멍 불씨
  K.shape(aaPoly([[16, 13.2], [17.2, 14.8], [14.8, 14.8]]), 'dark', { n: 'flat', bevel: 0, edge: false });   // 코
  K.px(12, 6, 'bone', 4).px(13, 5, 'bone', 4).px(14, 5, 'bone', 3).px(20, 6, 'bone', 3);   // 덜 탄 자리
  aaCrack(K, [[17, 4.6], [17.8, 6.6], [17, 8]], 2);   // 금
  for (const [x, y, k] of [[11.6, 8.4, 4], [11, 6.4, 4], [11.4, 4.4, 3], [10.4, 2.6, 3], [11, 1, 2]]) K.px(x, y, 'ash', k);   // 새어 나오는 연기
};
AA_DRAW.acc_nk_r05 = K => {   // 재 해골 목걸이: 검은 끈에 꿴 잿빛 뼈 구슬, 가운데 재로 하얗게 바랜 해골, 갈라진 금마다 용암 빛, 살짝 벌린 턱에서 튀는 불티
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 11.6, .4 + Math.sin(a) * 8.4]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .65, 'basalt', { lift: .05 });   // 검은 끈
  for (const t of [.2, .32, .68, .8]) { const [x, y] = cord(t); K.shape(aaEll(x, y, 1.5, 1.3), 'bone', { n: 'dome', bevel: .3, lift: .2 }); }   // 뼈 구슬
  K.shape(aaEll(16, 16.4, 6.6, 6), 'bone', { n: 'dome', bevel: 1.2, lift: .1, shine: 1, tex: (x, y) => (aaHash(x, y) > .86 ? -.25 : 0) });   // 바랜 머리뼈
  K.shape(aaRRect(16, 23, 7, 3.4, 1.2), 'bone', { n: 'cylx', bevel: .5, lift: -.05 });   // 턱 (살짝 벌어짐)
  K.shape(aaRect(12.8, 21.2, 19.2, 22.2), 'dark', { n: 'flat', bevel: 0, edge: false });   // 벌린 입
  for (const x of [14, 16, 18]) K.line(x, 22.4, x, 24, 'bone', 1);   // 이빨
  for (const cx of [13.4, 18.6]) { K.shape(aaEll(cx, 17, 2, 1.8), 'dark', { n: 'flat', bevel: 0, edge: false }); K.px(cx, 17, 'lava', 5).px(cx + .8, 17, 'lava', 3); }   // 눈구멍 불빛
  K.shape(aaPoly([[16, 18.6], [17.1, 20.2], [14.9, 20.2]]), 'dark', { n: 'flat', bevel: 0, edge: false });
  aaCrack(K, [[16, 10.6], [15.2, 12.6], [16.4, 14.2]], 4); aaCrack(K, [[11, 14.6], [12.4, 15.4]], 3); aaCrack(K, [[21, 13.6], [19.8, 14.8]], 3);   // 갈라진 금의 용암 빛
  for (const [x, y, m, k] of [[16, 27, 'lava', 5], [14, 28, 'ember', 4], [18, 29, 'lava', 3], [16, 30, 'ash', 4], [24, 24, 'ash', 3]]) K.px(x, y, m, k);   // 튀는 불티·재
};
AA_DRAW.acc_rl_r05 = K => {   // 흑요석 단검 조각: 비스듬히 뜬 부러진 흑요석 날 (반들한 보랏빛 검은 유리, 깨진 뒤끝), 붉게 단 날 끝, 둘레를 도는 작은 파편과 열기
  const A = [6.4, 26.6], B = [26.6, 4.8], ux = (B[0] - A[0]) / 29.6, uy = (B[1] - A[1]) / 29.6, px = -uy, py = ux;
  const P = (t, w) => [A[0] + (B[0] - A[0]) * t + px * w, A[1] + (B[1] - A[1]) * t + py * w];
  const blade = aaPoly([P(0, -3), P(.07, -1.4), P(.02, .2), P(.09, 1.6), P(.05, 3.4), P(.6, 3.4), P(1, 0), P(.6, -3.4), P(.16, -3.6)]);
  K.shape(blade, 'obsidian', Object.assign({ n: (x, y) => { const s = (x - A[0]) * px + (y - A[1]) * py; return [px * (s > 0 ? .5 : -.45), py * (s > 0 ? .5 : -.45) - .15, .8]; }, bevel: 1, lift: -.3 }, aaGlass));   // 날 (가운데 능선 양쪽 면, 깨진 뒤끝)
  { const [a0, a1] = P(.1, 3), [b0, b1] = P(.58, 3); K.line(a0, a1, b0, b1, 'obsidian', 4); }   // 날 가장자리 빛
  K.shape((x, y) => blade(x, y) && ((x - A[0]) * ux + (y - A[1]) * uy) / 29.6 > .7, 'lava', aaGlow);   // 붉게 단 날 끝
  K.shape((x, y) => blade(x, y) && ((x - A[0]) * ux + (y - A[1]) * uy) / 29.6 > .86, 'ember', aaGlow);
  { const [a0, a1] = P(.12, .1), [b0, b1] = P(.72, .1); K.line(a0, a1, b0, b1, 'obsidian', 5); }   // 능선 빛
  for (const [x, y, r, a] of [[24.6, 20.6, 1.6, .6], [4.6, 12.4, 1.2, -.4], [12.8, 3.6, 1, .3]]) K.shape(aaRRect(x, y, r * 2, r * 1.2, .3, a), 'obsidian', Object.assign({ n: 'flat', tx: .3, ty: -.5, bevel: 0, lift: .2 }, aaGlass));   // 둘레를 도는 파편
  for (const [x, y, m, k] of [[29, 3, 'lava', 4], [28, 8, 'ember', 3], [30, 6, 'lava', 3], [22, 2, 'ember', 3], [3, 30, 'ash', 3], [8, 30, 'ash', 2]]) K.px(x, y, m, k);   // 열기 불티
};
// ── 도적 · 폭풍·틈 구간 (그믐밤 차림: 그믐달 핀 두건·보랏빛 솔기 그림자 코트·그림자 실 장갑·바람 끈 장화·별빛 틈 망토·그믐달 반지·떠 있는 그림자 사슬·별을 훔친 주머니) ──
const aaStar = (K, x, y, m, big) => { K.px(x, y, m, 5); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.px(x + dx, y + dy, m, big ? 4 : 3); if (big) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) K.px(x + dx, y + dy, m, 2); };   // 반짝이는 별 (십자)
AA_DRAW.arm_hd_r06 = K => {   // 그믐 두건: 밤빛 검은 두건, 이마의 은빛 그믐달 핀, 코까지 올린 검은 복면, 그늘 속 보랏빛으로 빛나는 두 눈, 두건 위 작은 별
  K.shape(aaPoly([[6.4, 20], [25.6, 20], [28.8, 29.6], [3.2, 29.6]]), 'night2', { n: 'cylx', bevel: 1, lift: -.15, tex: aaFold(1.2) });   // 어깨 자락
  K.shape(aaOr(aaEll(16, 14, 10.6, 10.8), aaPoly([[9, 7], [16, 1.2], [23, 7]])), 'night2', { n: (x, y) => { const u = (x - 16) / 11, v = (y - 13) / 12; return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.6, shine: 1 });   // 두건
  K.shape(aaAnd(aaEll(16, 16.4, 8.2, 8.8), aaNot(aaEll(16, 16.8, 6.6, 7.4))), 'night2', { n: 'dome', bevel: .6, lift: .2, edge: false });   // 접힌 테
  K.shape(aaEll(16, 16.8, 6.6, 7.4), 'dark', { n: 'flat', bevel: 0, lift: -.9, edge: false });   // 그늘진 얼굴
  K.shape(aaAnd(aaEll(16, 17, 6.8, 7.6), aaRect(0, 17.4, 32, 32)), 'shadow', { n: (x, y) => [(x - 16) / 9, (y - 20) / 9, .85], bevel: .8, lift: .05, tex: aaFold(1.3) });   // 복면
  for (const cx of [13, 19]) { K.shape(aaEll(cx, 14.8, 1.6, 1), 'lilac', aaGlow); K.px(cx, 14.8, 'lilac', 5).px(cx - 1, 14.8, 'lilac', 4); }   // 빛나는 두 눈
  K.shape(aaAnd(aaEll(16, 7.6, 2.8, 2.8), aaNot(aaEll(17.6, 6.8, 2.4, 2.4))), 'silver', { n: 'dome', bevel: 0, lift: .35, shine: 1, sharp: 8 });   // 그믐달 핀
  K.px(14, 9, 'silver', 5);
  for (const [x, y, m, k] of [[10, 5, 'lilac', 4], [22, 9, 'silver', 4], [7, 12, 'lilac', 3], [25, 14, 'lilac', 3], [12, 3, 'silver', 3]]) K.px(x, y, m, k);   // 두건의 작은 별
  aaStar(K, 27, 4, 'lilac', 0);
};
AA_DRAW.arm_ch_r06 = K => {   // 그림자 가죽 코트: 무릎까지 오는 검은 가죽 코트, 높이 세운 깃, 솔기마다 비치는 보랏빛 틈 실, 갈라진 자락 끝에서 풀려 오르는 그림자
  const body = aaPoly([[9, 4.4], [13.4, 3.6], [16, 6.6], [18.6, 3.6], [23, 4.4], [27.6, 8], [29.6, 20.6], [26, 21.2], [25, 13.6], [27.6, 29.6], [17.4, 30.6], [16, 25], [14.6, 30.6], [4.4, 29.6], [7, 13.6], [6, 21.2], [2.4, 20.6], [4.4, 8]]);
  K.shape(body, 'jet', { n: 'cylx', bevel: 1.2, lift: -.02, shine: 1, tex: (x, y) => (aaHash(x, y) > .9 ? -.18 : 0) });   // 코트·소매
  K.shape(aaPoly([[10.4, 1], [14, 1.6], [16, 5.6], [18, 1.6], [21.6, 1], [21.2, 7], [16, 9.4], [10.8, 7]]), 'jet', { n: 'cyly', bevel: .8, lift: .15, shine: 1 });   // 세운 깃
  K.shape(aaEll(16, 2.4, 2.8, 1.2), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const [x0, y0, x1, y1] of [[16, 9.6, 16, 24.4], [9.4, 8.6, 8.4, 28.6], [22.6, 8.6, 23.6, 28.6], [5, 9, 3.6, 20], [27, 9, 28.4, 20]]) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) if (i % 3 !== 2) K.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 'lilac', i % 3 ? 3 : 4); }   // 보랏빛 틈 실 솔기
  K.shape(aaRect(7, 17.6, 25, 19.4), 'shadow', { n: 'cyly', bevel: 0, lift: .2 });   // 허리띠
  aaRing(K, 16, 18.5, .5, [1.8, 1.4], [.8, .4], 'silver', { shine: 1, sharp: 7 });
  for (const [x, y, k] of [[5, 31, 3], [7, 30, 4], [12, 31, 3], [20, 31, 3], [25, 30, 4], [28, 31, 3], [9, 31, 2], [23, 31, 2]]) K.px(x, y, 'night2', k);   // 풀려 오르는 그림자
};
AA_DRAW.arm_gl_r06 = K => {   // 그림자 실 장갑: 얇은 검은 장갑, 손끝마다 풀려 허공으로 늘어진 보랏빛 그림자 실, 손목의 실 감개
  const fing = [[[9.4, 15], [8.8, 9.6], [8.6, 6.4]], [[12.6, 14], [12.4, 7.4], [12.4, 4.2]], [[15.8, 14], [16, 7.4], [16.2, 4.4]], [[18.8, 15], [19.4, 10], [19.8, 7.4]]];
  fing.forEach(([, , [x, y]], i) => { for (let k = 0; k < 18; k++) { const t = k / 17, px = x + t * (8 + i * 1.6) + Math.sin(t * 6 + i) * 1.4, py = y - t * (5 + i) + t * t * 6; if (px < 31.5 && py > .5) K.px(px, py, 'lilac', k < 6 ? 4 : k < 12 ? 3 : 2); } });   // 풀린 그림자 실
  fing.forEach((p, i) => K.tube(p, 1.25, 'night2', { lift: i === 0 || i === 3 ? -.08 : .04, ring: t => (t > .5 && t < .58 ? -.3 : 0) }));   // 손가락
  fing.forEach(([, , [x, y]]) => K.px(x, y - 1, 'lilac', 5));   // 손끝 실매듭
  K.tube([[8.4, 20], [5.6, 16.8], [4.4, 13.4]], [1.7, 1.3], 'night2', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.6, 13.6], [20.6, 13.6], [20.4, 21], [15, 22], [8.2, 21]]), 'night2', { n: 'dome', bevel: 1.4, lift: -.06, shine: 1 });   // 손등
  for (const [x, y] of [[11, 16], [13, 18], [15, 16], [17, 18], [19, 16]]) K.px(x, y, 'lilac', 3);   // 손등의 실 땀
  K.shape(aaPoly([[8.6, 20.6], [20.4, 20.6], [21.4, 30.6], [7.8, 30.6]]), 'night2', { n: 'cylx', bevel: .6, lift: -.12 });   // 팔뚝
  K.shape(aaRect(8.2, 22, 21, 25), 'lilac', { n: 'cyly', bevel: 0, lift: -.35, tex: (x, y) => ((y | 0) % 2 ? -.2 : .1) });   // 손목 실 감개
};
AA_DRAW.arm_bt_r06 = K => {   // 바람 발자국 장화 (두 짝): 가벼운 먹구름빛 가죽 장화, 발목에 묶어 늘 바람에 날리는 흰 끈 자락, 발밑에 이는 작은 회오리
  const one = (dx, dy, lift, ph) => {
    const X = x => x + dx, Y = y => y + dy;
    const shaft = aaPoly([[X(7.4), Y(3)], [X(15), Y(2.6)], [X(15.2), Y(16.6)], [X(20), Y(18.4)], [X(24.6), Y(19.6)], [X(26.2), Y(21.6)], [X(25.4), Y(23.8)], [X(6.4), Y(23.8)], [X(6.8), Y(16)]]);
    K.shape(shaft, 'storm', { n: 'cylx', bevel: 1.4, lift, shine: 1 });   // 가벼운 가죽
    K.shape(aaPoly([[X(5.8), Y(22.8)], [X(26), Y(22.8)], [X(25.4), Y(25)], [X(6.2), Y(25)]]), 'navy', { n: 'flat', ty: .3, bevel: 0, lift });   // 바닥
    K.shape(aaRRect(X(11.2), Y(11.6), 9.6, 2.2, .8), 'silver', { n: 'cyly', bevel: .3, lift: lift + .15 });   // 발목 끈
    K.tube([[X(6.6), Y(11.6)], [X(3.6), Y(9.6 + ph)], [X(1.4), Y(11.4 - ph)], [X(.2), Y(9 + ph)]], [.9, .4], 'silver', { lift: lift + .1 });   // 날리는 끈 자락
    K.shape(aaRRect(X(11.2), Y(3.6), 9.2, 2.2, 1), 'navy', { n: 'cyly', bevel: .4, lift: lift + .15 });   // 목 단
  };
  one(4.6, -1.6, -.25, 1); one(-.8, 4.6, 0, -1);
  for (const [cx, cy, r] of [[8, 29.6, 3.2], [24, 29.2, 2.6]]) for (let k = 0; k < 14; k++) { const a = k / 14 * 5.4, rr = r * (1 - k / 22); K.px(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .45, 'sky', k < 5 ? 5 : k < 10 ? 4 : 3); }   // 발밑 회오리
};
AA_DRAW.arm_ck_r06 = K => {   // 그믐 두건 망토: 깊이 눌러쓴 두건의 밤빛 망토, 아랫자락이 찢겨 열린 별빛 틈(밤하늘·별), 찢긴 가장자리는 보랏빛으로 타요
  const body = aaPoly([[10, 7], [22, 7], [26.4, 12], [29.4, 31], [2.6, 31], [5.6, 12]]);
  const edge = x => 19.6 + Math.sin(x * .9) * 1.6 + Math.sin(x * 2.3 + 1) * 1 + (Math.abs(x - 16) < 3 ? 2 : 0);   // 틈이 열린 높이
  K.shape((x, y) => body(x, y) && y < edge(x), 'night2', { n: (x, y) => [Math.sin((x - 2) * .7) * .5 + (x - 16) / 30, -.1, .8], bevel: 1, shine: 1 });   // 망토 천
  K.shape((x, y) => body(x, y) && y >= edge(x), 'night', { n: 'flat', bevel: 0, lift: -.5, edge: false, tex: (x, y) => (aaHash(x >> 1, y >> 1) > .7 ? .25 : 0) });   // 별빛 틈 (밤하늘)
  K.shape((x, y) => body(x, y) && y >= edge(x) - 1.2 && y < edge(x) + .6, 'lilac', aaGlow);   // 찢긴 가장자리 빛
  for (const [x, y, big] of [[9, 26, 1], [20, 28, 0], [14, 29, 0], [24, 25, 0], [6, 29, 0], [17, 24.6, 0]]) aaStar(K, x, y, big ? 'gold' : 'silver', big);   // 틈의 별
  K.shape(aaOr(aaEll(16, 8.4, 7.4, 7), aaPoly([[10, 4], [16, .4], [22, 4]])), 'night2', { n: 'dome', bevel: 1.2, lift: .15, shine: 1 });   // 쓴 두건
  K.shape(aaEll(16, 10.2, 4.4, 4.4), 'dark', { n: 'flat', bevel: 0, edge: false });   // 두건 속 어둠
  for (const cx of [14.2, 17.8]) K.px(cx, 10.4, 'lilac', 5);   // 어둠 속 눈빛
};
AA_DRAW.acc_rg_r06 = K => {   // 그믐달 반지: 은 가락지, 받침 위에 떠오른 가느다란 은빛 그믐달, 둘레를 맴도는 작은 별과 옅은 달무리
  aaRing(K, 16, 23.6, 2.6, [9, 5.2], [6.4, 3.2], 'silver', { shine: 1, sharp: 7 });   // 가락지
  K.shape(aaEll(16, 18.6, 3, 1.2), 'silver', { n: 'dome', bevel: 0, lift: .2, shine: 1 });   // 받침
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; if (k % 2) K.px(16 + Math.cos(a) * 8.4, 9.6 + Math.sin(a) * 7.4, 'lilac', 2); }   // 달무리
  K.shape(aaAnd(aaEll(16, 9.6, 6, 6), aaNot(aaEll(19.4, 8, 5.2, 5.2))), 'silver', { n: (x, y) => [(x - 16) / 8, (y - 9.6) / 8 - .2, .8], bevel: .6, lift: .2, shine: 1, sharp: 9 });   // 그믐달
  K.shape(aaAnd(aaEll(16, 9.6, 6, 6), aaNot(aaEll(19.4, 8, 5.2, 5.2)), aaRect(0, 0, 13.4, 32)), 'lilac', { n: 'flat', bevel: 0, lift: .4, edge: false });   // 달 바깥 보랏빛
  K.px(12, 6, 'silver', 5).px(11, 8, 'silver', 5);
  aaStar(K, 24, 5, 'gold', 1); aaStar(K, 7, 15, 'lilac', 0);   // 맴도는 별
};
AA_DRAW.acc_nk_r06 = K => {   // 그림자 사슬 목걸이: 물속처럼 떠서 일렁이는 검보랏빛 쇠사슬 고리, 가운데 검은 구슬과 번지는 보랏빛 테
  const chain = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 11.4, 1.4 + Math.sin(a) * 9.6 + Math.sin(t * 18) * 1.1]; };
  for (let k = 0; k <= 12; k++) { if (k === 6) continue; const [x, y] = chain(k / 12), o = k % 2; aaRing(K, x, y, .5, o ? [1.1, 1.7] : [1.7, 1.1], o ? [.3, .8] : [.8, .3], 'night2', { shine: 1, sharp: 6 }); if (k % 3 === 0) K.px(x, y - 1, 'lilac', 4); }   // 떠 있는 사슬 고리
  K.shape(aaEll(16, 20.4, 6.6, 6.6), 'lilac', aaGlow);   // 번지는 보랏빛
  K.shape(aaEll(16, 20.4, 5.4, 5.4), 'night', { n: 'flat', bevel: 0, edge: false, lift: .2 });
  K.shape(aaEll(16, 20.4, 4.6, 4.6), 'jet', { n: 'dome', bevel: .6, lift: -.2, shine: 1, sharp: 9 });   // 검은 구슬
  K.px(14, 18, 'lilac', 5).px(15, 18, 'lilac', 4).px(14, 19, 'lilac', 3);
  aaRing(K, 16, 13.4, .6, [1.6, 1.4], [.6, .5], 'night2', { shine: 1 });
  for (const [x, y, k] of [[6, 22, 3], [26, 24, 3], [9, 28, 2], [23, 29, 2]]) K.px(x, y, 'lilac', k);
};
AA_DRAW.acc_rl_r06 = K => {   // 별을 훔친 주머니: 금실로 묶은 밤빛 벨벳 주머니, 주둥이 틈으로 새는 별빛, 빠져나와 반짝이며 떠오르는 별
  K.shape(aaEll(15.6, 21.6, 9, 8), 'night', { n: 'dome', bevel: 1.4, lift: -.05, shine: 1, tex: (x, y) => (aaHash(x, y) > .9 ? .3 : 0) });   // 불룩한 벨벳 주머니
  K.shape(aaPoly([[11.4, 11], [20.2, 11], [19, 14.6], [12.6, 14.6]]), 'night', { n: 'cyly', bevel: .4, lift: .1, tex: (x) => ((x | 0) % 2 ? -.2 : .1) });   // 오므린 주둥이 (주름)
  K.shape(aaEll(15.8, 10.6, 4.6, 1.6), 'gold', aaGlow);   // 주둥이로 새는 별빛
  K.shape(aaEll(15.8, 10.6, 2.6, .8), 'gold', { n: 'flat', bevel: 0, edge: false, lift: .8 });
  K.tube([[11.4, 15.2], [15.8, 16], [20.2, 15.2]], .7, 'gold', { lift: .3 });   // 금실 매듭
  K.tube([[20, 15.4], [22.6, 18.6], [21.8, 21.4]], .5, 'gold', { lift: .2 }); K.tube([[19.6, 15.6], [21, 19.6]], .45, 'gold', { lift: .1 });   // 늘어진 끈
  for (const [x, y] of [[10, 22], [19, 25], [13, 27], [21, 20], [9, 18]]) K.px(x, y, 'lilac', 3);   // 벨벳에 비친 별
  aaStar(K, 15, 6, 'gold', 1); aaStar(K, 22, 3, 'gold', 0); aaStar(K, 9, 4, 'silver', 0);   // 빠져나온 별
  K.px(26, 7, 'gold', 4).px(5, 9, 'gold', 3).px(19, 1, 'silver', 4);
};
// ── 사냥꾼 · 숲 구간 (이끼빛 펠트 모자와 꿩 깃·잎 꽂은 두건·화살통 멘 웃옷·가죽 팔보호대·털 접단 장화·매 깃털 망토·이끼잎 망토·송진 반지·늑대 송곳니·여우 꼬리) ──
const aaFelt = (x, y) => (aaHash(x, y) > .86 ? -.16 : aaHash(x + 7, y + 3) > .93 ? .12 : 0);   // 펠트 결
const aaLeaf = (cx, cy, L, W, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return (x, y) => { const u = ((x - cx) * c + (y - cy) * s) / (L / 2), v = (-(x - cx) * s + (y - cy) * c) / (W / 2); return Math.abs(u) <= 1 && Math.abs(v) <= 1 - u * u; }; };   // 양끝이 뾰족한 잎
const aaLeafAt = (K, x, y, L, W, ang, m, lift, rib = 4) => { K.shape(aaLeaf(x, y, L, W, ang), m, { n: (px, py) => [-Math.sin(ang) * ((py - y) * Math.cos(ang) - (px - x) * Math.sin(ang)) * .6, Math.cos(ang) * ((py - y) * Math.cos(ang) - (px - x) * Math.sin(ang)) * .6, .8], bevel: 0, lift: lift || 0 }); K.line(x - Math.cos(ang) * L * .32, y - Math.sin(ang) * L * .32, x + Math.cos(ang) * L * .22, y + Math.sin(ang) * L * .22, m, rib); };   // 잎 하나 (가운데 잎맥 밝게)
AA_DRAW.arm_hd_n01 = K => {   // 사냥꾼 모자: 이끼빛 펠트로 지은 뾰족한 모자 (앞챙은 아래로 뾰족, 뒤챙은 위로 접힘), 가죽 띠와 놋쇠 고리, 띠에 꽂아 뒤로 길게 휜 꿩 꼬리깃
  K.shape(aaPoly([[7.6, 19], [9, 12.6], [12.6, 8], [17.6, 5], [24.6, 2.4], [25.4, 6.6], [24.6, 12.4], [24, 18.6]]), 'moss', { n: (x, y) => { const u = (x - 16.4) / 9.6, v = (y - 12) / 10; return [u, v * .8 - .2, Math.sqrt(Math.max(.08, 1 - u * u))]; }, bevel: 1.4, lift: -.04, tex: (x, y) => aaFelt(x, y) + (Math.abs((x - 9) * .62 - (y - 19) * -.9) < .5 && y < 17 ? -.28 : 0) });   // 뾰족한 머리 (가운데 접힌 골)
  K.shape(aaPoly([[1.6, 25.4], [5.4, 21.2], [10, 18.8], [23.4, 17.2], [26.2, 13.2], [28.6, 11.8], [29.4, 15.8], [27.4, 20.4], [22.6, 23], [12.4, 24.4]]), 'moss', { n: (x, y) => [x > 24 ? .5 : -.1, x > 24 ? -.2 : -.45, .8], bevel: 1, lift: .05, tex: aaFelt });   // 챙 (앞은 뾰족, 뒤는 접어 올림)
  K.line(2.6, 24.8, 12.6, 23.6, 'moss', 1).line(12.6, 23.6, 22.4, 22.6, 'moss', 1);   // 챙 아래 그늘 선
  K.shape(aaPoly([[8.2, 16.4], [23.8, 15], [23.9, 17.8], [8, 19.2]]), 'leather', { n: 'cyly', bevel: 0, lift: .1, tex: (x, y) => (aaHash(x, y) > .85 ? -.2 : 0) });   // 가죽 띠
  aaRing(K, 11.6, 17.6, .4, [1.5, 1.5], [.7, .7], 'brass', { shine: 1, sharp: 7 });   // 놋쇠 고리
  const fp = [[20.4, 17.4], [22.6, 12.6], [25.6, 7.4], [28.2, 3.4], [30.4, .6]];
  K.tube(fp, t => (t < .12 ? 1.4 + t * 10 : 2.6 - 1.7 * (t - .12) / .88), 'gourd', { lift: -.08, ring: t => (t > .86 ? .4 : 0) });   // 꿩 꼬리깃
  for (let i = 0; i + 1 < fp.length; i++) { const [ax, ay] = fp[i], [bx, by] = fp[i + 1], l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l;   // 검은 가로 띠 (깃마다 비스듬히)
    for (let d = 1.2; d < l; d += 2.3) { const x = ax + (bx - ax) * d / l, y = ay + (by - ay) * d / l, r = 2.5 - 1.6 * (i + d / l) / 4; K.line(x - nx * r + (bx - ax) / l * .8, y - ny * r + (by - ay) / l * .8, x + nx * r + (bx - ax) / l * .8, y + ny * r + (by - ay) / l * .8, 'dleather', 1); } }
  for (let i = 0; i + 1 < fp.length; i++) K.line(fp[i][0], fp[i][1], fp[i + 1][0], fp[i + 1][1], 'bone', i < 2 ? 3 : 4);   // 깃대
  K.px(30, 1, 'bone', 5).px(29, 2, 'bone', 4).px(31, 0, 'bone', 4);   // 깃 끝 흰빛
  K.px(19.6, 18.2, 'leather', 1).px(20.6, 18.6, 'bone', 3);   // 띠에 꽂힌 깃 밑동
};
AA_DRAW.arm_hd_n02 = K => {   // 숲 두건: 이끼 빛 천 두건에 생잎·잔가지를 꽂아 꿰맨 위장 두건, 그늘 속 눈, 어깨 자락 끝도 잎처럼 뾰족
  const hem = x => 29.2 + [0, 1.6, .4, 1.8, .2, 1.4][(x >> 1) % 6];
  K.shape((x, y) => aaPoly([[6.4, 19.6], [25.6, 19.6], [28.8, 28.6], [3.2, 28.6]])(x, y) || (y >= 28 && y < hem(Math.floor(x)) && x > 3.6 && x < 28.4), 'olive', { n: 'cylx', bevel: 1, lift: -.12, tex: aaFold(1.2) });   // 어깨 자락
  K.shape(aaEll(16, 14.2, 10.4, 10.6), 'olive', { n: 'dome', bevel: 1.6, tex: aaFelt });   // 두건
  K.shape(aaAnd(aaEll(16, 16.4, 8, 8.6), aaNot(aaEll(16, 16.8, 6.4, 7.2))), 'olive', { n: 'dome', bevel: .6, lift: .2, edge: false });   // 접힌 테
  K.shape(aaEll(16, 16.8, 6.4, 7.2), 'dark', { n: 'flat', bevel: 0, lift: -.8, edge: false });   // 그늘진 얼굴
  K.shape(aaAnd(aaEll(16, 17.6, 4.6, 5.2), aaRect(0, 16, 32, 32)), 'skin', { n: 'dome', bevel: .5, lift: -.55, edge: false });   // 그늘 속 얼굴
  K.px(13, 16, 'bone', 5).px(19, 16, 'bone', 5).px(14, 16, 'dark', 0).px(18, 16, 'dark', 0);   // 눈빛
  K.line(9, 23.4, 23, 23.4, 'olive', 1);   // 목 끈 자리
  const L = [[7.2, 6.6, 6, 2.6, -2.3, 'moss'], [11.6, 3.2, 6.4, 2.8, -1.9, 'firefly'], [17.4, 2.4, 6.6, 2.8, -1.35, 'moss'], [22.6, 4.4, 6, 2.6, -.95, 'olive'], [26, 9, 6, 2.6, -.55, 'moss'], [5, 12, 5.6, 2.4, -2.8, 'olive'], [27.2, 15.4, 5.4, 2.4, -.2, 'firefly'], [4.6, 18.4, 5, 2.2, 2.8, 'moss'], [13.4, 7.4, 5, 2.2, -2.5, 'moss'], [20.6, 7.8, 5, 2.2, -.6, 'firefly']];
  for (const [x, y, l, w, a, m] of L) aaLeafAt(K, x, y, l, w, a, m, m === 'firefly' ? -.35 : .05);   // 꽂은 잎
  K.tube([[15, 5], [14.2, 1.6], [12.8, .4]], .55, 'leather', { lift: .1 }); K.tube([[14.4, 2.6], [16.8, .8]], .45, 'leather', {});   // 잔가지
  for (const [x, y] of [[9, 11], [22, 12], [12, 20.6], [20, 21]]) K.px(x, y, 'moss', 4);   // 꿰맨 실땀
};
AA_DRAW.arm_ch_n01 = K => {   // 나그네 웃옷: 허벅지까지 오는 이끼빛 웃옷, 어깨에 접어 내린 두건, 끈으로 여민 V 앞섶, 오른어깨에서 왼허리로 지른 띠, 등 뒤 화살통의 붉은 깃 화살
  // 등 뒤 화살통 (어깨 위로 비죽): 가죽 통 입구와 화살 다섯
  for (const [x, y, m] of [[3.2, 1.4, 'crimson'], [5.6, .4, 'bone'], [8, 1, 'crimson'], [4.4, 3.2, 'crimson'], [7, 2.8, 'bone']]) {
    K.line(x + 1.6, y + 5, x + 3.2, y + 9, 'horn', 3);   // 화살대
    K.shape(aaPoly([[x - .6, y - .8], [x + 1.4, y + .2], [x + 2.6, y + 4.6], [x + .4, y + 3.2]]), m, { n: (px, py) => [px - x - 1 > 0 ? .4 : -.4, -.3, .8], bevel: 0, lift: .1 });   // 깃
  }
  K.shape(aaRRect(8.6, 7.6, 6.6, 3.4, 1.2, .9), 'leather', { n: 'cyly', bevel: .6, lift: .05 });   // 화살통 입구
  K.line(6.6, 5.4, 10.6, 9.8, 'brass', 4);   // 놋쇠 테
  const body = aaPoly([[8.6, 6], [12.6, 5], [16, 8.4], [19.4, 5], [23.4, 6], [27.8, 9.4], [29, 17], [25.8, 17.6], [24.8, 13], [25.4, 25.4], [27, 30.6], [17.2, 30.6], [16, 27.6], [14.8, 30.6], [5, 30.6], [6.6, 25.4], [7.2, 13], [6.2, 17.6], [3, 17], [4.2, 9.4]]);
  K.shape(body, 'moss', { n: 'cylx', bevel: 1.2, lift: -.1, tex: (x, y) => aaFelt(x, y) + (y > 24 ? Math.sin(x * 1.3) * .14 : 0) });   // 웃옷
  K.line(7.2, 13.4, 7.6, 25, 'moss', 1).line(24.8, 13.4, 24.4, 25, 'moss', 1);   // 옆 솔기
  K.shape(aaAnd(aaOr(aaEll(16, 6.6, 9.4, 4.8), aaEll(16, 4.6, 7, 3.2)), aaNot(aaEll(16, 4.6, 4, 2.4))), 'olive', { n: 'dome', bevel: 1, lift: .05, tex: aaFold(1.6) });   // 접어 내린 두건
  K.shape(aaEll(16, 4.4, 4, 2.4), 'dark', { n: 'flat', bevel: 0, edge: false });   // 목
  K.shape(aaPoly([[14, 10], [18, 10], [16, 16.6]]), 'linen', { n: 'flat', ty: -.2, bevel: 0, lift: -.25 });   // 앞섶 속 셔츠
  for (let y = 10.6; y < 16; y += 1.8) { K.line(14.4 + (y - 10) * .3, y, 17.6 - (y - 10) * .3, y + 1, 'linen', 4); }   // 엇갈린 끈
  const S0 = [9, 7.6], S1 = [23.2, 22.6], dl = Math.hypot(S1[0] - S0[0], S1[1] - S0[1]), ux = (S1[0] - S0[0]) / dl, uy = (S1[1] - S0[1]) / dl;
  const along = (x, y) => (x - S0[0]) * ux + (y - S0[1]) * uy, across = (x, y) => -(x - S0[0]) * uy + (y - S0[1]) * ux;
  K.shape((x, y) => Math.abs(across(x, y)) < 1.3 && along(x, y) > -.5 && along(x, y) < dl + .5, 'dleather', { n: (x, y) => [across(x, y) > .3 ? .4 : -.3, across(x, y) > .3 ? .3 : -.5, .8], bevel: 0, lift: .3 });   // 화살통 멜빵
  for (let s = 2; s < dl; s += 3) K.px(S0[0] + ux * s, S0[1] + uy * s, 'leather', 4);   // 멜빵 바늘땀
  K.shape(aaRect(7.2, 21.6, 24.8, 23.8), 'leather', { n: 'cyly', bevel: 0, lift: .05 });   // 허리띠
  aaRing(K, 13.6, 22.7, .4, [1.5, 1.3], [.7, .5], 'brass', { shine: 1, sharp: 7 });   // 버클
  K.shape(aaRRect(21, 25.8, 4.2, 3.8, 1, 0), 'leather', { n: 'dome', bevel: .8, lift: .05 }); K.line(19, 24.6, 23, 24.6, 'dleather', 2); K.px(21, 25.6, 'brass', 5);   // 허리 주머니
};
AA_DRAW.arm_gl_n01 = K => {   // 사냥꾼 손싸개: 손가락까지 감싼 가죽 장갑에 세 손가락 깍지(짙은 덧가죽), 팔뚝엔 끈으로 엇갈려 엮은 두꺼운 가죽 팔보호대와 새긴 잎 무늬
  const fing = [[[9.6, 13], [9.2, 8.6], [9.4, 5.6]], [[12.6, 12], [12.6, 6.4], [12.7, 3.4]], [[15.8, 12], [16, 6.4], [16.2, 3.6]], [[18.8, 13], [19.2, 8.6], [19.6, 6]]];
  fing.forEach((p, i) => K.tube(p, 1.45, 'leather', { lift: i === 0 || i === 3 ? -.12 : -.02, ring: t => (t > .45 && t < .53 ? -.35 : 0) }));   // 손가락
  fing.slice(0, 3).forEach(p => K.tube(p, 1.5, 'dleather', { t0: .55, lift: .05 }));   // 세 손가락 깍지
  K.tube([[8.6, 18.4], [5.8, 15.4], [4.6, 12]], [1.8, 1.4], 'leather', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.6, 11.6], [20.6, 11.6], [20.4, 19.4], [15, 20.6], [8.2, 19.4]]), 'leather', { n: 'dome', bevel: 1.4, lift: -.06, tex: (x, y) => (aaHash(x, y) > .9 ? -.18 : 0) });   // 손등
  K.line(9, 12.4, 19.6, 12.4, 'leather', 1);   // 손가락 밑 솔기
  K.shape(aaPoly([[8, 19], [21, 18.6], [22.6, 31], [6.6, 31.2]]), 'horn', { n: 'cylx', bevel: 1, lift: .02, tex: (x, y) => (aaHash(x, y) > .88 ? -.18 : 0) });   // 팔보호대
  for (const y of [19.4, 30.2]) K.line(7.4 + (y - 19) * -.1, y, 21.6 + (y - 19) * .12, y - .2, 'leather', 1);   // 위아래 테
  for (let y = 21; y < 29.6; y += 2) { K.px(12.6, y, 'dark', 0).px(16.6, y, 'dark', 0); K.line(12.6, y, 16.6, y + 2, 'linen', 4); K.line(16.6, y, 12.6, y + 2, 'linen', 3); }   // 엇갈려 엮은 끈
  aaLeafAt(K, 9.6, 25, 5.2, 2.4, -1.25, 'moss', -.2); aaLeafAt(K, 19.6, 25, 5.2, 2.4, -1.9, 'moss', -.2);   // 새긴 잎 무늬
  K.tube([[14.6, 31], [13.4, 31.6]], .6, 'linen', {});   // 끈 끝
};
AA_DRAW.arm_bt_n01 = K => {   // 길잡이 장화 (두 짝, 옆에서): 무릎까지 오는 부드러운 사슴 가죽, 뒤집어 접은 양털 접단, 앞섶을 엇갈려 맨 끈, 앞 장화 접단에 꽂은 풀싹 한 줄기
  const one = (dx, dy, lift, front) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(7.2), Y(5)], [X(15.2), Y(5)], [X(15.6), Y(17.4)], [X(19.6), Y(19.2)], [X(24.6), Y(20.6)], [X(26.6), Y(22.6)], [X(26.2), Y(24.6)], [X(6.4), Y(24.6)], [X(6.2), Y(19)]]), 'leather', { n: 'cylx', bevel: 1.4, lift: lift - .05, tex: (x, y) => (aaHash(x, y) > .9 ? -.2 : 0) });   // 목·발
    K.line(X(16.2), Y(18.4), X(24.2), Y(21.2), 'leather', 5);   // 발등 빛
    K.shape(aaPoly([[X(5.8), Y(23.6)], [X(26.8), Y(23.6)], [X(26.2), Y(26)], [X(6.2), Y(26)]]), 'dleather', { n: 'flat', ty: .3, bevel: 0, lift });   // 밑창
    for (let y = 8.6; y < 17; y += 2.2) { K.px(X(13.8), Y(y), 'dark', 0); K.line(X(12.6), Y(y), X(15), Y(y + 2.2), 'linen', 4); K.line(X(15), Y(y), X(12.6), Y(y + 2.2), 'linen', 3); }   // 엇갈린 앞 끈
    K.shape(aaPoly([[X(5.6), Y(1.6)], [X(16.8), Y(1.6)], [X(16.6), Y(8.2)], [X(5.8), Y(8.4)]]), 'wool', { n: 'cylx', bevel: 1.2, lift: lift + .25, tex: (x, y) => (aaHash(x, y) > .6 ? -.25 : aaHash(x, y + 5) > .8 ? .2 : 0) });   // 양털 접단
    for (let x = 6; x <= 16; x += 2) K.px(X(x), Y(8.8 + (aaHash(x, 3) > .5 ? .6 : 0)), 'wool', 2);   // 털끝
    K.shape(aaEll(X(11.2), Y(1.8), 5, 1), 'dark', { n: 'flat', bevel: 0, edge: false });   // 장화 입구
    if (front) { K.tube([[X(14.6), Y(3)], [X(16.4), Y(-1.6)], [X(18.6), Y(-3.6)]], .5, 'moss', { lift: .1 }); aaLeafAt(K, X(18.4), Y(-2.6), 4.4, 2, -.4, 'firefly', -.2); aaLeafAt(K, X(15), Y(-1.8), 3.8, 1.8, -2.1, 'moss', 0); }   // 접단에 꽂은 풀싹
  };
  one(4.4, -.8, -.25, false);
  one(-.6, 5.4, 0, true);
};
AA_DRAW.arm_ck_h01 = K => {   // 깃털 망토: 매 깃털을 비늘처럼 겹겹이 단 망토 (갈색 깃마다 짙은 가로 띠, 끝은 흰빛), 어깨엔 아래로 늘어진 깃 깃, 놋쇠 걸쇠, 빠져 떨어지는 깃 하나
  K.shape(aaPoly([[11, 7], [21, 7], [25.6, 11], [27.6, 25], [4.4, 25], [6.4, 11]]), 'dleather', { n: 'flat', bevel: 0, lift: -.3 });   // 깃 사이 그늘
  const feather = (x, y, L, W, m) => {   // 아래로 뾰족한 깃 하나: 깃대 밝게, 짙은 가로 띠 둘, 흰 끝
    const msk = (px, py) => { const v = (py - (y - L / 2)) / L, u = Math.abs(px - x) / (W / 2); return v >= 0 && v <= 1 && u <= (v < .55 ? 1 : 1 - ((v - .55) / .45) ** 1.6); };
    K.shape(msk, m, { n: (px, py) => [(px - x) / W * 1.2, -.25, .8], bevel: .6, tex: (px, py) => { const v = (py - (y - L / 2)) / L; return Math.abs(px - x) < .6 ? .3 : (v > .44 && v < .56) ? -.6 : 0; } });
    K.shape((px, py) => msk(px, py) && (py - (y - L / 2)) / L > .8, 'bone', { n: 'flat', bevel: 0, lift: -.1, edge: false });
  };
  for (let row = 3; row >= 0; row--) { const y = 12.4 + row * 5.2, hw = 7.6 + row * 2, n = Math.round(hw * 2 / 5.2); for (let i = 0; i < n; i++) { const x = 16 - hw + (i + .5) * (hw * 2 / n); feather(x, y + (aaHash(i, row) - .5) * 1.2, 10, 6, aaHash(i + 3, row) > .75 ? 'wool' : 'leather'); } }   // 아래 줄부터 깃 비늘
  for (const [x, y, a] of [[7.6, 9.6, 2.5], [9.8, 8, 2.2], [22.2, 8, .95], [24.4, 9.6, .65]]) { const ex = x + Math.cos(a) * 2.4, ey = y + Math.sin(a) * 2.4; K.shape(aaLeaf(ex, ey, 6.4, 3, a), 'leather', { n: 'flat', ty: -.4, bevel: 0, lift: .3 }); K.shape(aaLeaf(ex + Math.cos(a) * 2.4, ey + Math.sin(a) * 2.4, 1.8, 1.6, a), 'bone', { n: 'flat', bevel: 0, edge: false }); K.line(x, y, ex + Math.cos(a) * 1.2, ey + Math.sin(a) * 1.2, 'leather', 5); }   // 어깨 깃
  K.shape(aaEll(16, 8.4, 5.8, 2.6), 'leather', { n: 'dome', bevel: .6, lift: .2, tex: (x, y) => (x % 2 ? -.2 : .1) });   // 목 둘레 깃
  aaRing(K, 16, 9.2, .6, [2, 1.8], [.9, .8], 'brass', { shine: 1, sharp: 7 });   // 놋쇠 걸쇠
  K.shape(aaLeaf(29.2, 29.4, 5, 2.4, 1.1), 'leather', { n: 'flat', ty: -.3, bevel: 0, lift: .25 }); K.px(30, 31, 'bone', 4); K.line(28.2, 27.4, 30.2, 31, 'bone', 3);   // 빠져 떨어지는 깃
};
AA_DRAW.arm_ck_n03 = K => {   // 이끼잎 망토: 이끼 낀 잎을 비늘처럼 겹쳐 엮은 망토 (잎마다 빛깔이 조금씩, 가운데 잎맥), 어깨의 둥근 이끼 덩이, 떨어지는 잎
  K.shape(aaPoly([[11, 7], [21, 7], [25.4, 11], [27.4, 25], [4.6, 25], [6.6, 11]]), 'olive', { n: 'flat', bevel: 0, lift: -.45 });   // 잎 사이 그늘
  for (let row = 3; row >= 0; row--) { const y = 12 + row * 5.4, hw = 7.4 + row * 2, n = Math.round(hw * 2 / 5); for (let i = 0; i < n; i++) {   // 아래 줄부터 잎 비늘 (아래로 뾰족)
    const x = 16 - hw + (i + .5) * (hw * 2 / n) + (row & 1 ? .6 : -.6), h = aaHash(i + 7, row + 2), a = Math.PI / 2 + (h - .5) * .5, m = h < .3 ? 'olive' : h > .8 ? 'firefly' : 'moss';
    aaLeafAt(K, x, y + (aaHash(i, row) - .5), 10, 6, a, m, m === 'firefly' ? -.45 : m === 'olive' ? .15 : 0, m === 'firefly' ? 3 : 5); } }
  for (const [x, y, r] of [[7.4, 10.4, 2.8], [11.6, 7.8, 2.6], [16, 7, 2.8], [20.4, 7.8, 2.6], [24.6, 10.4, 2.8]]) K.shape(aaEll(x, y, r, r * .8), 'moss', { n: 'dome', bevel: .6, lift: .2, tex: (px, py) => (aaHash(px, py) > .7 ? -.3 : aaHash(px + 3, py) > .85 ? .3 : 0) });   // 어깨 이끼 덩이
  K.px(10, 7, 'firefly', 5).px(17, 6, 'firefly', 5).px(23, 9, 'firefly', 4);   // 이끼 빛
  aaLeafAt(K, 28.6, 29.4, 4.4, 2.2, .7, 'olive', .1); aaLeafAt(K, 3.2, 30.2, 4, 2, 2.5, 'moss', 0);   // 떨어지는 잎
};
AA_DRAW.acc_rg_n02 = K => {   // 송진 반지: 나뭇결 나무 가락지에 물린 큰 호박빛 송진 덩어리, 속에 갇힌 날벌레, 아래로 맺혀 늘어진 송진 방울
  aaRing(K, 16, 21.6, 2.6, [9.4, 5.4], [7.6, 3.8], 'horn', { tex: (x, y) => (Math.sin(x * 1.7 + y * .4) > .6 ? -.25 : 0) });   // 나무 가락지
  K.shape(aaOr(aaEll(16, 12.4, 6.6, 6), aaEll(13.4, 15.4, 3.6, 2.8), aaEll(19.4, 15.6, 3.4, 2.4)), 'amber', { n: 'dome', bevel: 1.2, lift: -.15, shine: 1, sharp: 9, tex: (x, y) => .25 - Math.hypot(x - 15, y - 11) * .06 });   // 송진 덩어리
  K.px(15, 12, 'dleather', 0).px(16, 12, 'dleather', 1).px(16, 13, 'dleather', 0).px(14, 11, 'amber', 5).px(17, 11, 'amber', 5).px(17, 14, 'dleather', 1);   // 갇힌 날벌레 (몸·날개)
  K.shape(aaOr(aaEll(20.4, 18.8, 1.3, 2.2), aaEll(20.6, 21.6, 1.1, 1.3)), 'amber', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 8 });   // 늘어진 방울
  K.px(20, 25, 'amber', 4).px(20, 26, 'amber', 3);   // 떨어지는 방울
  K.px(12, 9, 'amber', 5).px(13, 8, 'amber', 5).px(12, 10, 'amber', 4);   // 빛
};
AA_DRAW.acc_nk_n02 = K => {   // 송곳니 목걸이: 가죽끈에 늑대 송곳니 다섯을 크기대로 (가운데가 가장 큼), 밑동마다 감은 가죽, 사이사이 나무 구슬
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05, ring: t => ((t * 30 | 0) % 2 ? -.25 : .1) });   // 가죽끈
  for (const t of [.35, .45, .55, .65]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .4, 1.4, 1.3), 'horn', { n: 'dome', bevel: 0, lift: .2, shine: .6, sharp: 6 }); }   // 나무 구슬
  for (const [t, L] of [[.27, 8], [.4, 10.4], [.5, 13], [.6, 10.4], [.73, 8]]) {   // 송곳니 (끝이 안으로 휨)
    const [x, y] = cord(t), s = t < .5 ? 1 : t > .5 ? -1 : 0, w = L > 11 ? 1.9 : 1.6;
    K.tube([[x, y + 1.2], [x - s * .4, y + 1.2 + L * .5], [x + s * .8, y + 1.2 + L]], t => w * (1 - t * .85), 'bone', { lift: .1, shine: .5, sharp: 6, ring: t => (t < .12 ? -.35 : 0) });
    K.shape(aaRRect(x, y + 1.6, w * 2 + .6, 2.2, .6, 0), 'dleather', { n: 'cyly', bevel: 0, lift: .2 });   // 감은 가죽
  }
};
AA_DRAW.acc_rl_n02 = K => {   // 여우 꼬리: 탐스러운 붉은 여우 꼬리 (밑동은 짙고 끝은 흰 털), 털결, 밑동을 감은 가죽 끈과 놋쇠 고리
  const fp = [[7, 6.6], [10.4, 12.6], [16.4, 17.4], [22.4, 22.6], [26.4, 28.4]];
  const R = t => 2 + 4.4 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .62) * (t > .82 ? 1 - (t - .82) * 3 : 1);
  K.tube(fp, R, 'fox', { lift: .05, t1: .78, tex: (x, y) => (aaHash(x, y) > .82 ? -.3 : aaHash(x + 5, y) > .9 ? .25 : 0) + (Math.sin((x + y) * 1.4) > .7 ? -.15 : 0) });   // 꼬리 (털결)
  K.tube(fp, R, 'bone', { t0: .78, lift: .2, tex: (x, y) => (aaHash(x, y) > .8 ? -.3 : 0) });   // 흰 꼬리 끝
  K.tube(fp, t => R(t) * .55, 'fox', { t1: .3, lift: -.45, edge: false });   // 밑동 짙은 털
  for (const [x, y, dx, dy] of [[14.4, 12, 1.4, -1.6], [19.6, 17.4, 1.6, -1.4], [10, 15.4, -1.4, 1.2], [15.6, 21.4, -1.2, 1.4], [21.4, 25.6, -1.2, 1.6]]) K.line(x, y, x + dx, y + dy, 'fox', 3);   // 삐친 털
  K.shape(aaRRect(7.4, 7.2, 4.6, 3, .8, 1.05), 'leather', { n: 'cylx', bevel: .5, lift: .1 });   // 감은 가죽 끈
  aaRing(K, 5.2, 3.2, .6, [2.2, 2.2], [1.1, 1.1], 'brass', { shine: 1, sharp: 7 });   // 놋쇠 고리
};
// ── 사냥꾼 · 거미·늪·고블린 구간 (늪지 챙모자와 모기 그물·잠자리, 독거미 가죽 외투, 거머리 붙은 늪지 장갑, 갈대 덧신 장화, 갈대 장화, 갈대깃 망토, 두꺼비 눈 반지, 거미 송곳니 목걸이, 두꺼비 가죽 미끼) ──
const aaWart = (x, y) => (aaHash(x, y) > .84 ? .35 : aaHash(x + 9, y) > .9 ? -.3 : 0);   // 두꺼비 가죽 혹
const aaStalk = (x, y, w = 2) => { const c = Math.floor(x / w), f = (x - c * w) / w; return (f < .3 ? -.3 : f > .7 ? .2 : 0) + ((y + c * 3) % 7 === 0 ? -.45 : 0); };   // 갈대 줄기 (마디)
AA_DRAW.arm_hd_n03 = K => {   // 늪지 챙모자: 낮은 머리에 넓게 처진 늪빛 가죽 챙, 갈대 엮은 띠와 청둥오리 깃, 챙 끝에 늘어뜨린 모기 그물, 챙에 앉은 잠자리
  for (let y = 20; y < 27; y++) for (let x = 3; x < 30; x++) { const e = Math.abs(x - 16) / (13.4 - (y - 20) * .3); if (e > 1) continue; K.px(x, y, 'ash', (x + y) % 3 === 0 || (x - y + 33) % 3 === 0 ? (y === 26 ? 4 : 3) : 0); }   // 모기 그물 (잿빛 그물눈)
  K.shape(aaAnd(aaEll(16, 13, 8.6, 7.4), aaRect(0, 0, 32, 15.6)), 'swamp', { n: 'dome', bevel: 1.2, lift: .05, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });   // 낮은 머리
  K.shape(aaRect(7.6, 13, 24.4, 15.6), 'reed', { n: 'cyly', bevel: 0, lift: -.05, tex: (x, y) => ((x + (y & 1)) % 2 ? -.3 : .1) });   // 갈대 엮은 띠
  K.shape((x, y) => aaEll(16, 16.8, 15.4, 4.6)(x, y) && !(y < 15.6 && aaEll(16, 13, 8.6, 7.4)(x, y)), 'swamp', { n: (x, y) => [(x - 16) / 30, y < 16.4 ? -.6 : .5, .75], bevel: 1, lift: .1, tex: (x, y) => (Math.abs(x - 16) > 12 ? -.15 : 0) + (aaHash(x, y) > .9 ? -.2 : 0) });   // 넓게 처진 챙
  K.line(1.6, 17.6, 4, 19.6, 'swamp', 2).line(30.4, 17.6, 28, 19.6, 'swamp', 2);   // 처진 챙 끝
  K.tube([[21.6, 14], [24, 8.6], [27.6, 3.6]], t => 1.6 - 1.1 * t, 'teal', { lift: .1, ring: t => (t > .55 && t < .7 ? .5 : 0) }); K.line(21.6, 14, 27.4, 4, 'bone', 3);   // 청둥오리 깃
  K.tube([[4.4, 15.2], [9.4, 14.2]], [.8, .5], 'teal', { lift: .2, ring: t => ((t * 6 | 0) % 2 ? -.3 : .2) }); K.px(4, 15, 'teal', 5);   // 잠자리 몸
  for (const [x0, y0, x1, y1] of [[6, 14, 3.6, 10.6], [6.6, 14, 9.6, 10.8], [7, 14.4, 4, 12.8], [7.4, 14.4, 10.6, 12.6]]) K.line(x0, y0, x1, y1, 'mist', 5);   // 잠자리 날개
};
AA_DRAW.arm_ch_h02 = K => {   // 독거미 가죽 외투: 검은 거미 가죽 외투, 가슴을 덮은 둥근 껍질 판, 어깨 위로 굽어 솟은 거미 다리 넷씩, 배에 새긴 붉은 모래시계 무늬, 은빛 거미줄 끈
  const body = aaPoly([[9, 5], [13, 4.4], [16, 7.6], [19, 4.4], [23, 5], [27.4, 9], [28.6, 20], [25.6, 20.6], [24.8, 13.6], [26.2, 29.8], [16.8, 30.6], [16, 27.6], [15.2, 30.6], [5.8, 29.8], [7.2, 13.6], [6.4, 20.6], [3.4, 20], [4.6, 9]]);
  K.shape(body, 'jet', { n: 'cylx', bevel: 1.2, lift: .05, shine: .7, sharp: 10, tex: (x, y) => (aaHash(x, y) > .92 ? .2 : 0) });   // 외투
  for (const [cx, cy, r] of [[12.4, 11.6, 3.6], [19.6, 11.6, 3.6], [12.8, 17.4, 3.4], [19.2, 17.4, 3.4]]) K.shape(aaEll(cx, cy, r, r * .82), 'jet', { n: 'dome', bevel: .8, lift: .15, shine: 1, sharp: 8 });   // 둥근 껍질 판
  K.line(16, 8, 16, 26, 'silver', 3);   // 앞섶 거미줄 끈
  for (let y = 9; y < 25; y += 3) K.line(13.8, y, 18.2, y + 1.4, 'silver', 4).line(18.2, y, 13.8, y + 1.4, 'silver', 2);
  K.shape(aaOr(aaPoly([[13, 20.4], [19, 20.4], [16, 23.4]]), aaPoly([[16, 23.2], [19, 26.4], [13, 26.4]])), 'crimson', { n: 'flat', bevel: 0, lift: .45 });   // 붉은 모래시계 무늬
  K.shape(aaRect(7.6, 26.6, 24.6, 28), 'dark', { n: 'cyly', bevel: 0, lift: .1 });   // 허리띠
  for (const sd of [1, -1]) for (let i = 2; i >= 0; i--) {   // 어깨에서 굽어 솟은 거미 다리 셋씩 (붉은 마디)
    const b = [16 + sd * (7.6 + i * .8), 6.6 + i * 1.6], k = [16 + sd * (10.6 + i * 1.6), .8 + i * 2.4], t = [16 + sd * (14.2 + i * .6), 7.4 + i * 4.6];
    K.tube([b, k], [1.5, 1.1], 'jet', { lift: .3, shine: 1, sharp: 7 }); K.tube([k, t], [1.1, .45], 'jet', { lift: .2, shine: 1, sharp: 7 }); K.px(k[0], k[1], 'crimson', 4).px(k[0], k[1] + 1, 'crimson', 3);
  }
};
AA_DRAW.arm_gl_n03 = K => {   // 늪지 장갑: 기름 먹여 번들거리는 늪빛 장갑, 손목을 감은 갈대 띠, 손등에 들러붙은 통통한 거머리, 손끝에서 떨어지는 물방울
  const fing = [[[9.6, 13], [9.2, 8.6], [9.4, 5.6]], [[12.6, 12], [12.6, 6.4], [12.7, 3.4]], [[15.8, 12], [16, 6.4], [16.2, 3.6]], [[18.8, 13], [19.2, 8.6], [19.6, 6]]];
  fing.forEach((p, i) => K.tube(p, 1.45, 'oil', { lift: i === 0 || i === 3 ? -.1 : 0, shine: .8, sharp: 9, ring: t => (t > .45 && t < .53 ? -.35 : 0) }));   // 손가락
  K.tube([[8.6, 18.4], [5.8, 15.4], [4.6, 12]], [1.8, 1.4], 'oil', { lift: -.1, shine: .8, sharp: 9 });   // 엄지
  K.shape(aaPoly([[7.6, 11.6], [20.6, 11.6], [20.4, 19.4], [15, 20.6], [8.2, 19.4]]), 'oil', { n: 'dome', bevel: 1.4, lift: 0, shine: 1, sharp: 10 });   // 손등
  K.shape(aaPoly([[8.2, 19], [20.6, 18.6], [21.8, 30.8], [7.2, 31]]), 'oil', { n: 'cylx', bevel: .8, lift: -.1, shine: .6, sharp: 9 });   // 팔뚝
  for (const y of [20.6, 23.6, 26.6]) K.shape(aaPoly([[7.6, y], [21.2, y - .3], [21.4, y + 2], [7.4, y + 2.2]]), 'reed', { n: 'cyly', bevel: 0, lift: .05, tex: (x, yy) => ((x + yy) % 3 === 0 ? -.35 : .05) });   // 갈대 띠
  K.tube([[11, 16.6], [14, 14.6], [17.6, 15.6], [19.2, 17.6]], t => 1.3 + Math.sin(t * Math.PI) * .9, 'dleather', { lift: .15, ring: t => ((t * 8 | 0) % 2 ? -.25 : .1), shine: .6, sharp: 8 }); K.px(10.6, 16.8, 'crimson', 3);   // 거머리
  for (const [x, y, k] of [[9.4, 3, 5], [9.4, 1, 3], [16.2, .8, 5], [19.8, 3.4, 4]]) K.px(x, y, 'mist', k);   // 떨어지는 물방울
};
AA_DRAW.arm_bt_n03 = K => {   // 늪 걷개 장화 (두 짝, 옆에서): 무릎까지 오는 번들거리는 늪빛 장화, 발밑에 묶은 갈대 엮은 덧신, 발밑에 퍼지는 물결
  for (const [cx, cy, rx] of [[16, 29.6, 14.6], [16, 29.6, 11]]) for (let a = 0; a < 6.28; a += .09) { const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * rx * .17; if (Math.sin(a) > -.2) K.px(x, y, 'mist', rx > 12 ? 2 : 4); }   // 물결
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(7.2), Y(2)], [X(15.4), Y(1.6)], [X(15.6), Y(16.6)], [X(19.6), Y(18.6)], [X(24.6), Y(19.8)], [X(26.6), Y(22)], [X(26.2), Y(23.6)], [X(6.4), Y(23.6)], [X(6.4), Y(17)]]), 'swamp', { n: 'cylx', bevel: 1.4, lift: lift + .1, shine: .8, sharp: 10, tex: (x, y) => (Math.abs(x - X(9.4)) < .7 && y < Y(15) ? .35 : 0) });   // 장화
    K.shape(aaEll(X(11.2), Y(1.8), 4.2, .9), 'dark', { n: 'flat', bevel: 0, edge: false });
    K.shape(aaRect(X(6.8), Y(4), X(15.4), Y(5.4)), 'dleather', { n: 'cyly', bevel: 0, lift: lift + .1 });
    K.shape(aaEll(X(16.4), Y(24.6), 11.6, 2.4), 'reed', { n: 'flat', ty: -.5, bevel: 0, lift: lift + .1, tex: (x, y) => ((x + y * 2) % 3 === 0 ? -.4 : (x - y) % 4 === 0 ? .15 : 0) });   // 갈대 덧신
    for (const x of [10, 21]) K.line(X(x), Y(21), X(x + 1), Y(24.6), 'linen', 4);   // 덧신 끈
  };
  one(4.4, -1, -.25);
  one(-.6, 4.4, 0);
};
AA_DRAW.arm_bt_n04 = K => {   // 갈대 장화 (두 짝, 옆에서): 갈대 줄기를 세로로 둘러 노끈으로 감아 묶은 장화, 무릎 위로 삐죽 솟은 갈대 끝과 부들 이삭
  const one = (dx, dy, lift, tall) => {
    const X = x => x + dx, Y = y => y + dy;
    for (const [x, h, c] of [[7.6, 5.4, 0], [9.6, 7.4, 0], [11.8, 4.6, 0], [13.8, 8, tall]]) { K.tube([[X(x), Y(4)], [X(x + .6), Y(4 - h)]], [.8, .4], 'reed', { lift: lift + .15 }); if (c) K.shape(aaEll(X(x + .8), Y(4 - h - 1.6), 1.1, 2.4), 'mud', { n: 'cylx', bevel: 0, lift: .2 }); }   // 솟은 갈대 끝·부들
    K.shape(aaPoly([[X(6.8), Y(3)], [X(15.8), Y(3)], [X(15.8), Y(16.8)], [X(19.6), Y(18.6)], [X(24.6), Y(19.8)], [X(26.6), Y(22)], [X(26.2), Y(23.6)], [X(6.2), Y(23.6)], [X(6.2), Y(17)]]), 'reed', { n: 'cylx', bevel: 1.2, lift: lift - .05, tex: (x, y) => (y < Y(18) ? aaStalk(x - X(0), y) : (aaHash(x, y) > .85 ? -.2 : 0)) });   // 갈대 장화
    for (const y of [6, 10, 14]) K.line(X(6.4), Y(y + 1), X(15.8), Y(y), 'leather', 2);   // 노끈
    K.shape(aaPoly([[X(5.8), Y(22.6)], [X(26.8), Y(22.6)], [X(26.2), Y(25)], [X(6.2), Y(25)]]), 'mud', { n: 'flat', ty: .3, bevel: 0, lift });   // 밑창
  };
  one(4.4, -.2, -.25, false);
  one(-.6, 5.6, 0, true);
};
AA_DRAW.arm_ck_h02 = K => {   // 갈대깃 망토: 마른 갈대 줄기를 촘촘히 엮어 늘어뜨린 망토, 어깨엔 잿빛 왜가리 깃을 두 겹 덮고, 단은 갈대 끝이 들쭉날쭉, 옆에 꽂은 부들
  const hem = x => 26.6 + [0, 2.4, 1.2, 3, .4, 2.6, 1.6, 2.8][Math.floor(x) & 7];
  const body = (x, y) => aaPoly([[11, 7], [21, 7], [25.6, 11.4], [28.4, 26.6], [3.6, 26.6], [6.4, 11.4]])(x, y) || (y >= 26 && y < hem(x) && x > 3.8 && x < 28.2);
  K.shape(body, 'reed', { n: (x, y) => [Math.sin(x * 1.57) * .45, -.05, .85], bevel: .8, tex: (x, y) => aaStalk(x, y) * .9 });   // 갈대 줄기
  for (const y of [17, 23]) K.line(5, y, 27, y + .4, 'leather', 2);   // 엮은 노끈
  const feather = (x, y, a, L, W) => { const cx = x + Math.cos(a) * L / 2, cy = y + Math.sin(a) * L / 2; K.shape(aaLeaf(cx, cy, L, W, a), 'storm', { n: (px, py) => [(px - cx) * .25, -.2, .8], bevel: .4, lift: .45 }); K.shape(aaLeaf(cx + Math.cos(a) * L * .36, cy + Math.sin(a) * L * .36, L * .3, W * .5, a), 'snow', { n: 'flat', bevel: 0, lift: -.1, edge: false }); K.line(x, y, x + Math.cos(a) * L * .6, y + Math.sin(a) * L * .6, 'storm', 5); };
  for (const [x, y, a] of [[7.4, 11, 1.95], [10.4, 11.6, 1.75], [13.4, 12, 1.62], [16.4, 12, 1.55], [19.4, 11.8, 1.48], [22.4, 11.4, 1.36], [25, 10.8, 1.2]]) feather(x, y, a, 8.6, 4.2);   // 아래 겹 왜가리 깃
  for (const [x, y, a] of [[9.2, 8, 2.05], [12.6, 8.4, 1.78], [16, 8.6, 1.57], [19.4, 8.4, 1.36], [22.8, 8, 1.1]]) feather(x, y, a, 7.2, 4);   // 위 겹
  K.shape(aaEll(16, 7.8, 5.4, 2.2), 'storm', { n: 'dome', bevel: .5, lift: .2 }); aaRing(K, 16, 8.6, .5, [1.8, 1.6], [.8, .7], 'iron', { shine: 1 });   // 목 둘레·걸쇠
  K.tube([[27.4, 12], [28.6, 22]], .5, 'reed', { lift: .1 }); K.shape(aaEll(28.8, 9.6, 1.3, 2.8), 'mud', { n: 'cylx', bevel: 0, lift: .25 });   // 꽂은 부들
};
AA_DRAW.acc_rg_003 = K => {   // 두꺼비 눈 반지: 오톨도톨한 두꺼비 가죽을 감은 가락지, 위에 박힌 큰 노란 두꺼비 눈 (가로로 긴 검은 눈동자), 반쯤 덮은 눈꺼풀
  aaRing(K, 16, 21.6, 2.6, [9.4, 5.4], [7.6, 3.8], 'toad', { tex: (x, y) => aaWart(x, y) });   // 두꺼비 가죽 가락지
  K.shape(aaEll(16, 13, 7, 6.2), 'toad', { n: 'dome', bevel: 1.2, lift: .1, tex: aaWart });   // 눈두덩
  K.shape(aaEll(16, 13.6, 5.2, 4.6), 'gold', { n: 'dome', bevel: .6, lift: .05, shine: 1, sharp: 9 });   // 노란 눈
  K.shape(aaEll(16, 14.2, 2.8, 1.3), 'dark', { n: 'flat', bevel: 0, edge: false }); K.px(13, 14, 'gold', 2).px(19, 14, 'gold', 2);   // 가로 눈동자
  K.shape(aaAnd(aaEll(16, 13.6, 5.6, 5), aaRect(0, 0, 32, 9.6)), 'toad', { n: 'flat', ty: -.6, bevel: 0, lift: .2 });   // 눈꺼풀
  K.px(13, 12, 'gold', 5).px(14, 12, 'gold', 5);   // 눈빛
};
AA_DRAW.acc_nk_h02 = K => {   // 거미 송곳니 목걸이: 은빛 거미줄을 꼬아 만든 끈, 붉은 거미 눈 구슬, 아래로 마주 휜 커다란 검은 거미 송곳니 둘, 끝에 맺힌 초록 독
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 10.4]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .6, 'silver', { lift: .15, ring: t => ((t * 34 | 0) % 2 ? -.3 : .15) });   // 거미줄 끈
  for (const t of [.36, .64]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.3, 1.3), 'crimson', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 7 }); }   // 거미 눈 구슬
  for (const sd of [-1, 1]) {   // 송곳니: 밑동 굵게, 끝이 안으로 휨
    K.tube([[16 + sd * 3.4, 11.6], [16 + sd * 5, 17], [16 + sd * 3.4, 23], [16 + sd * .8, 26.4]], t => 2.6 * (1 - t * .85), 'jet', { lift: .2, shine: 1, sharp: 8, ring: t => (t < .14 ? -.4 : 0) });
    K.shape(aaRRect(16 + sd * 3.4, 11.4, 4.8, 2.2, .6, 0), 'crimson', { n: 'cyly', bevel: 0, lift: .1 });   // 붉은 밑동 테
  }
  K.shape(aaEll(16, 28.2, 1.3, 1.6), 'venom', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 7 }); K.px(16, 30.6, 'venom', 4);   // 초록 독 방울
};
AA_DRAW.acc_rl_h02 = K => {   // 두꺼비 가죽 미끼: 늪 두꺼비 가죽을 채워 꿰맨 미끼 (오톨도톨한 등, 노란 눈, 부푼 턱 주머니), 노끈 고리, 아래 놋쇠 낚싯바늘과 깃털 털뭉치
  K.tube([[16, 1], [15, 4], [16, 6.6]], .5, 'linen', {}); aaRing(K, 16, 2.4, .4, [2, 1.6], [1, .8], 'linen', {});   // 노끈 고리
  K.shape(aaOr(aaEll(16, 14.6, 10.4, 7.6), aaEll(8.6, 19.6, 3.4, 2.4), aaEll(23.4, 19.6, 3.4, 2.4)), 'toad', { n: 'dome', bevel: 1.4, lift: .05, tex: aaWart });   // 몸·뒷다리
  K.shape(aaEll(16, 19.8, 5.4, 3.6), 'linen', { n: 'dome', bevel: .6, lift: .25 });   // 부푼 턱 주머니
  for (const sd of [-1, 1]) { K.shape(aaEll(16 + sd * 5, 9.4, 2.6, 2.4), 'toad', { n: 'dome', bevel: .5, lift: .2 }); K.shape(aaEll(16 + sd * 5, 9.2, 1.7, 1.5), 'gold', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 8 }); K.line(16 + sd * 5 - 1, 9.4, 16 + sd * 5 + 1, 9.4, 'dark', 0); }   // 노란 눈
  for (let x = 9; x <= 23; x += 2) K.px(x, 15.6 + (x % 4 ? .6 : 0), 'linen', 2);   // 꿰맨 실땀
  K.tube([[16, 23.4], [16, 27.6], [17.6, 29.6], [19.4, 28.4], [19, 26.6]], .55, 'brass', { lift: .2, shine: 1 });   // 놋쇠 낚싯바늘
  for (const [a, m] of [[2.4, 'crimson'], [2.9, 'teal'], [2.1, 'bone']]) K.line(16, 24.6, 16 + Math.cos(a) * 4.4, 24.6 + Math.sin(a) * 4.4, m, 4);   // 깃털 털뭉치
};
// ── 사냥꾼 · 협곡·모래·해적 구간 (독수리깃 챙모자·낙타털 사냥 외투와 붉은 머릿수건·구리판 깍지와 붉은 팔찌·낙타털 장화·독수리깃 망토·붉은 벽옥 화살촉 반지·전갈 꼬리 목걸이·검독수리 꽁지깃) ──
const aaQuill = (K, pts, w, mat, o = {}) => {   // 긴 깃 하나: 점을 따라 깃판(밑동은 가는 깃대, 가운데 넓고 끝은 둥글게 좁아짐), 짙은 가로 띠, 끝 색, 밝은 깃대
  const R = t => (t < .1 ? w * .3 : t < .7 ? w : w * (1 - (t - .7) / .3 * .75));
  K.tube(pts, R, mat, { lift: o.lift || 0, ring: t => (o.band && t > .2 && t < .9 && ((t * o.band) % 1) < .16 ? -.5 : 0) + (o.base && t < o.base ? .1 : 0) });
  if (o.baseMat) K.tube(pts, R, o.baseMat, { t1: o.base, lift: (o.lift || 0) + .15 });
  if (o.tipMat) K.tube(pts, R, o.tipMat, { t0: 1 - o.tip, lift: o.lift || 0 });
  for (let i = 0; i + 1 < pts.length; i++) K.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o.shaft || 'bone', o.shaftK != null ? o.shaftK : i ? 4 : 3);
};
const aaWingM = (K, x, y, s, k, lift, mat, tip) => {   // aaWing을 재질을 골라서: 밑동 (x, y)에서 바깥 위로 펼친 날개, 깃 사이 그늘, 깃 끝 색
  const P = [[0, 1.2], [-.6, -2.4], [.6, -6.4], [3, -9.6], [6.4, -11.2], [8.2, -11], [6.6, -8.8], [8.4, -8], [6.8, -5.8], [8.4, -5], [6.6, -3], [7.6, -2], [5, -.2], [2.4, 1.6]];
  const pt = ([u, v]) => [x + s * u * k, y + v * k];
  K.shape(aaPoly(P.map(pt)), mat, { n: 'flat', tx: s * .25, ty: -.35, bevel: .8, lift: lift || 0, tex: (px, py) => (aaHash(px, py) > .9 ? -.15 : 0) });
  for (const [a, b] of [[[1.2, -1.4], [6.4, -8.6]], [[1.6, -.6], [6.6, -5.4]], [[1.8, .2], [6.2, -2.6]]]) { const [x0, y0] = pt(a), [x1, y1] = pt(b); K.line(x0, y0, x1, y1, mat, 1); }   // 깃 사이
  if (tip) for (const q of [[7.4, -10.6], [7.6, -7.8], [7.6, -4.8], [6.8, -2]]) { const [px, py] = pt(q); K.px(Math.floor(px), Math.floor(py), tip, 3); K.px(Math.floor(px) - s, Math.floor(py), tip, 2); }   // 깃 끝
};
const aaFluffM = (K, cx, cy, rx, ry, mat, lift = 0) => {   // 털 뭉치 (재질을 골라서)
  const fz = (x, y) => { const a = Math.atan2(y - cy, x - cx), w = 1 + Math.sin(a * 7 + cx) * .12 + Math.sin(a * 13 + cy) * .07; return ((x - cx) / (rx * w)) ** 2 + ((y - cy) / (ry * w)) ** 2 <= 1; };
  K.shape(fz, mat, { n: 'dome', bevel: Math.min(rx, ry) * .45, lift, tex: aaFur });
};
AA_DRAW.arm_hd_h03 = K => {   // 독수리깃 챙모자: 햇볕에 바랜 붉은 가죽 챙모자 (정수리 골), 땋은 가죽 띠와 놋쇠 단추, 띠에 꽂아 뒤로 높이 솟은 검독수리 깃 둘 (밑동 흰빛, 짙은 띠)
  const fq = (pts, w, m, lift) => { aaQuill(K, pts, w, m, { base: .26, baseMat: 'bone', lift, shaft: 'horn', shaftK: 3 });
    for (const k of [.42, .58, .74]) { const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))), f = k * (pts.length - 1) - i, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy); K.line(x - dy / l * w * .9, y + dx / l * w * .9, x + dy / l * w * .9 + dx / l * .6, y - dx / l * w * .9 + dy / l * .6, 'dark', 1); } };   // 짙은 띠
  fq([[13, 20.6], [12, 14], [9.8, 7.6], [6.6, 1.2]], 2.4, 'dleather', .2);
  fq([[12, 21], [9.4, 16.2], [6, 11.8], [2, 9]], 2.1, 'leather', -.05);
  K.shape(aaEll(16.6, 24, 14.4, 5), 'rust', { n: (x, y) => [(x - 16.6) / 40, y < 24 ? -.6 : .5, .75], bevel: 1, lift: .02, tex: (x, y) => aaFelt(x, y) + (y > 26.8 ? -.2 : 0) });   // 챙
  K.line(5, 26.6, 16, 28.8, 'rust', 1).line(16, 28.8, 28, 26.8, 'rust', 1);   // 챙 아래 그늘
  K.shape(aaPoly([[8.8, 23.2], [9.4, 16.6], [11.4, 13], [15.4, 11.2], [20, 11.2], [23.4, 13], [24.8, 16.8], [25, 23]]), 'rust', { n: (x, y) => { const u = (x - 17) / 8.2; return [u, (y - 17) / 14, Math.sqrt(Math.max(.08, 1 - u * u))]; }, bevel: 1.4, lift: .05, tex: (x, y) => aaFelt(x, y) + (Math.abs(x - 17.6 - (y - 11.6) * .12) < .6 && y < 16.4 ? -.4 : 0) });   // 머리 (정수리 골)
  K.shape(aaPoly([[9, 19.8], [24.9, 19.6], [25, 22.2], [8.9, 22.4]]), 'leather', { n: 'cyly', bevel: 0, lift: .1, tex: (x, y) => (((x >> 1) + y) % 2 ? -.28 : .12) });   // 땋은 가죽 띠
  K.px(12, 20, 'dleather', 1).px(13, 20, 'bone', 3);   // 띠에 꽂힌 깃 밑동
  K.shape(aaEll(15.4, 21, 1.7, 1.6), 'brass', { n: 'dome', bevel: 0, lift: .1, shine: 1, sharp: 7 }); K.px(15, 20, 'brass', 5); K.px(16, 21, 'brass', 2);   // 놋쇠 단추
};
AA_DRAW.arm_ch_h03 = K => {   // 낙타털 사냥 외투: 무릎까지 오는 낙타털 외투, 트인 앞섶과 나무 단추, 소매 밑과 단에 단 가죽 술, 목에 감아 한 자락 늘어뜨린 붉은 줄무늬 머릿수건
  const body = aaPoly([[8.6, 6], [12.6, 5], [16, 8.4], [19.4, 5], [23.4, 6], [27.6, 9], [29.6, 20.4], [26, 21], [24.8, 13.4], [25.6, 25], [26.6, 28.6], [5.4, 28.6], [6.4, 25], [7.2, 13.4], [6, 21], [2.4, 20.4], [4.4, 9]]);
  for (let x = 6; x <= 26; x++) K.line(x, 28.4, x + (x < 16 ? -.4 : .4), 30.4 + (x % 3 === 0 ? .8 : x % 2 ? 0 : .4), 'leather', x % 2 ? 2 : 3);   // 단 가죽 술
  for (const sd of [-1, 1]) for (let y = 11; y <= 19.6; y += 1.2) { const x = sd < 0 ? 4.4 - (y - 9) * .17 : 27.6 + (y - 9) * .17; K.line(x, y, x + sd * 1.8, y + 1.6, 'leather', (y * 5 | 0) % 2 ? 2 : 3); }   // 소매 밑 술
  K.shape(body, 'sand', { n: 'cylx', bevel: 1.2, lift: -.1, tex: (x, y) => aaFelt(x, y) * 1.4 + ((x + y * 2) % 4 === 0 ? -.08 : 0) });   // 낙타털 외투
  K.line(7.2, 13.6, 7.4, 25, 'sand', 1).line(24.8, 13.6, 24.6, 25, 'sand', 1);   // 옆 솔기
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 7.6, 19.8], [16 + sd * 10.4, 19.6], [16 + sd * 10.6, 21], [16 + sd * 7.4, 21.2]]), 'leather', { n: 'cyly', bevel: 0, lift: .1 });   // 소맷부리
  K.shape(aaPoly([[14.6, 9], [17.4, 9], [16.6, 28.6], [15.4, 28.6]]), 'wool', { n: 'flat', bevel: 0, lift: -.35 });   // 트인 앞섶
  for (const y of [13, 17, 24.6]) { K.shape(aaRRect(14.2, y, 2.4, 1, .4, 0), 'horn', { n: 'cyly', bevel: 0, lift: .2 }); K.line(14.8, y, 17.6, y, 'linen', 3); }   // 나무 단추와 끈 고리
  K.shape(aaRect(7.2, 21.4, 24.8, 23.4), 'leather', { n: 'cyly', bevel: 0, lift: .05 }); aaRing(K, 19.4, 22.4, .4, [1.5, 1.3], [.7, .5], 'brass', { shine: 1, sharp: 7 });   // 허리띠·버클
  const sc = (x, y) => (((x + y) >> 1) % 3 === 0 || ((x - y + 40) >> 1) % 3 === 0);   // 붉은 줄무늬 격자
  K.shape(aaAnd(aaOr(aaEll(16, 7, 8.8, 4.4), aaEll(16, 5.2, 6.6, 3)), aaNot(aaEll(16, 4.6, 3.6, 2.2))), 'linen', { n: 'dome', bevel: 1, lift: .25, tex: (x, y) => Math.sin(x * 1.4 + y) * .14 });   // 감은 머릿수건
  K.shape(aaEll(16, 4.6, 3.6, 2.2), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.shape(aaPoly([[18.6, 8.6], [22.4, 8], [23.4, 16.8], [21.4, 18.2], [19.4, 16.4]]), 'linen', { n: 'cylx', bevel: .6, lift: .1, tex: (x, y) => Math.sin(y * 1.6) * .12 });   // 늘어뜨린 자락
  for (let y = 2; y < 18; y++) for (let x = 6; x < 26; x++) if (K.has(x, y) && K.M[y * 32 + x] === 'linen' && sc(x, y)) K.px(x, y, 'crimson', (x + y) % 4 ? 3 : 2);
  for (let x = 19.4; x <= 23; x += 1) K.line(x, 17.4 + (x - 19.4) * -.3, x + .2, 19.6 + (x - 19.4) * -.3, 'crimson', 3);   // 자락 끝 술
};
AA_DRAW.arm_gl_h03 = K => {   // 협곡 활 깍지: 붉은 갈색 가죽 장갑, 시위 당기는 세 손가락을 덮은 구리판 깍지(마디마다 판), 붉게 물들인 가죽 팔찌에 구리 징 두 줄과 해 무늬
  const fing = [[[9.6, 13], [9.2, 8.6], [9.4, 5.6]], [[12.6, 12], [12.6, 6.4], [12.7, 3.4]], [[15.8, 12], [16, 6.4], [16.2, 3.6]], [[18.8, 13], [19.2, 8.6], [19.6, 6]]];
  fing.forEach((p, i) => K.tube(p, 1.45, 'leather', { lift: i === 3 ? -.12 : -.02, ring: t => (t > .45 && t < .53 ? -.35 : 0) }));   // 손가락
  fing.slice(0, 3).forEach(p => { K.tube(p, 1.6, 'copper', { t0: .3, t1: .62, lift: .05, shine: 1, sharp: 8 }); K.tube(p, 1.55, 'copper', { t0: .68, lift: .1, shine: 1, sharp: 8 }); });   // 구리판 깍지 (마디마다)
  K.tube([[8.6, 18.4], [5.8, 15.4], [4.6, 12]], [1.8, 1.4], 'leather', { lift: -.1 });   // 엄지
  K.shape(aaPoly([[7.6, 11.6], [20.6, 11.6], [20.4, 19.4], [15, 20.6], [8.2, 19.4]]), 'leather', { n: 'dome', bevel: 1.4, lift: -.06, tex: (x, y) => (aaHash(x, y) > .9 ? -.18 : 0) });   // 손등
  K.shape(aaRRect(12.6, 13.4, 9.4, 2.4, .8, 0), 'copper', { n: 'cyly', bevel: 0, lift: .1, shine: 1, sharp: 8 }); for (const x of [9, 12.6, 16.2]) K.rivet(x, 13.2, 'brass');   // 손가락 밑 구리 띠
  K.shape(aaPoly([[8, 19], [21, 18.6], [22.6, 31], [6.6, 31.2]]), 'crimson', { n: 'cylx', bevel: 1, lift: .08, tex: (x, y) => (aaHash(x, y) > .88 ? -.2 : 0) });   // 붉은 팔찌
  for (const y of [19.6, 30.2]) K.line(7.6, y, 21.8, y - .2, 'leather', 1);
  for (let y = 21.4; y < 29.6; y += 2.1) { K.rivet(9.4 + (y - 19) * -.1, y, 'copper'); K.rivet(19.4 + (y - 19) * .1, y, 'copper'); }   // 구리 징 두 줄
  K.shape(aaEll(14.6, 25.2, 2.4, 2.4), 'copper', { n: 'dome', bevel: .5, lift: .2, shine: 1, sharp: 7 });   // 해 무늬
  for (let a = 0; a < 6.28; a += .785) K.px(14.6 + Math.cos(a) * 3.8, 25.2 + Math.sin(a) * 3.8, 'copper', 4);
};
AA_DRAW.arm_bt_h03 = K => {   // 낙타털 장화 (두 짝, 옆에서): 낙타털 빛 부드러운 장화, 장화 목에 북슬북슬 삐져나온 털, 정강이를 친친 감은 가죽끈, 넓고 푹신한 밑창
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(7.2), Y(5)], [X(15.4), Y(5)], [X(15.8), Y(17)], [X(20), Y(18.8)], [X(25), Y(20.2)], [X(27), Y(22.4)], [X(26.6), Y(24.4)], [X(6.2), Y(24.4)], [X(6.2), Y(19)]]), 'sand', { n: 'cylx', bevel: 1.4, lift: lift - .25, tex: (x, y) => aaFelt(x, y) * 1.3 });   // 장화
    K.shape(aaPoly([[X(5.6), Y(23.4)], [X(27.2), Y(23.4)], [X(26.6), Y(26.2)], [X(6), Y(26.2)]]), 'leather', { n: 'flat', ty: .3, bevel: 0, lift: lift + .05, tex: (x, y) => (x % 3 === 0 ? -.2 : 0) });   // 넓은 밑창
    for (let y = 7.6; y < 17; y += 2.4) { K.line(X(6.6), Y(y), X(15.6), Y(y + 1.6), 'leather', 2); K.line(X(6.6), Y(y + 1.6), X(15.6), Y(y), 'leather', 3); }   // 엇갈려 감은 가죽끈
    aaFluffM(K, X(11.2), Y(3.6), 5.8, 2.6, 'bone', lift + .1);   // 삐져나온 털
    for (const [x, y] of [[5.4, 5], [7, 6.4], [16, 5.4], [14.6, 6.6], [9, 1.4], [13, 1.2]]) K.px(X(x), Y(y), 'bone', 3);   // 털끝
  };
  one(4.4, -.8, -.25);
  one(-.6, 5.2, 0);
  K.line(9.4, 21.4, 15.4, 22.6, 'leather', 1);
};
AA_DRAW.arm_ck_h03 = K => {   // 독수리깃 망토: 검독수리 긴 날개깃을 세로로 겹겹이 단 망토 (밑동 쪽 옅고 끝 짙게), 금빛 목깃, 두 어깨 위로 접은 날개처럼 솟은 깃 끝
  K.shape(aaPoly([[11, 7], [21, 7], [25.6, 11], [27.6, 27], [4.4, 27], [6.4, 11]]), 'dleather', { n: 'flat', bevel: 0, lift: -.4 });   // 깃 사이 그늘
  const fea = (x, y, L, W, m, lift) => {   // 아래로 늘어진 깃 하나: 밑동 옅고 끝 짙게, 가운데 깃대, 깃 사이 그늘
    const msk = (px, py) => { const v = (py - (y - L / 2)) / L, u = Math.abs(px - x) / (W / 2); return v >= 0 && v <= 1 && u <= (v < .5 ? 1 : 1 - ((v - .5) / .5) ** 1.1); };
    K.shape(msk, m, { n: (px) => [(px - x) / W * 1.3, -.2, .8], bevel: .6, lift, tex: (px, py) => { const v = (py - (y - L / 2)) / L; return (Math.abs(px - x) < .55 && v < .8 ? .4 : 0) + (v < .3 ? .25 : v > .7 ? -.4 : 0); } }); };
  for (let row = 2; row >= 0; row--) { const y = 15.4 + row * 5.4, hw = 8.2 + row * 2.4, n = 4 + row; for (let i = 0; i < n; i++) { const x = 16 - hw + (i + .5) * (hw * 2 / n) + (row & 1 ? .5 : -.5); fea(x, y + (aaHash(i, row) - .5), 12.4, hw * 2 / n + .5, (i + row) % 3 === 1 ? 'dleather' : 'leather', row * .08 - .05); } }   // 아래 줄부터 긴 깃
  for (const sd of [-1, 1]) aaWingM(K, 16 + sd * 6.4, 11.4, sd, .92, sd > 0 ? -.05 : .1, 'dleather', 'bone');   // 어깨 위로 솟은 접은 날개
  for (let i = 0; i < 7; i++) { const x = 10 + i * 2, a = Math.PI / 2 + (i - 3) * .18; aaLeafAt(K, x, 10.4 - Math.abs(i - 3) * .5, 5, 2.4, a, 'gourd', .2, 5); }   // 금빛 목깃 (짧은 깃)
  aaRing(K, 16, 10.4, .6, [2, 1.8], [.9, .8], 'brass', { shine: 1, sharp: 7 });   // 걸쇠
  K.shape(aaLeaf(29, 29.6, 5, 2.2, 1.2), 'leather', { n: 'flat', ty: -.3, bevel: 0, lift: .2 }); K.line(28.2, 27.6, 29.8, 31.4, 'bone', 3);   // 떨어지는 깃
};
AA_DRAW.acc_rg_h03 = K => {   // 화살촉 반지: 구리 가락지 위에 힘줄로 묶은 붉은 벽옥 화살촉 (떼어 낸 자국이 비늘처럼, 끝이 위로)
  aaRing(K, 16, 22, 2.6, [9.4, 5.4], [7.6, 3.8], 'copper', { shine: 1, sharp: 8 });   // 구리 가락지
  K.shape(aaPoly([[16, 1.6], [21.6, 13.6], [19.8, 15.4], [16, 13.8], [12.2, 15.4], [10.4, 13.6]]), 'redshell', { n: (x, y) => [(x - 16) * .14, -.3 + (y - 8) * .02, .8], bevel: 1, lift: .05, shine: .8, sharp: 9, tex: (x, y) => (((x * 3 + y * 2) % 5) < 2 ? -.22 : .08) + (aaHash(x, y) > .85 ? .2 : 0) });   // 벽옥 화살촉 (떼어 낸 자국)
  K.line(16, 2.6, 16, 12, 'redshell', 5);   // 등줄 빛
  K.shape(aaRRect(16, 17, 4.6, 4.4, 1, 0), 'redshell', { n: 'cylx', bevel: .5, lift: -.2 });   // 슴베
  for (let y = 15; y <= 19; y += 1.3) { K.line(13.4, y, 18.6, y + 1, 'linen', 4); }   // 감은 힘줄
  K.px(15, 4, 'redshell', 5).px(14, 7, 'redshell', 5);   // 빛
};
AA_DRAW.acc_nk_h03 = K => {   // 전갈 꼬리 목걸이: 가죽끈에 꿴 모래 전갈 꼬리 (호박빛 껍질 마디가 아래로 늘어졌다 갈고리처럼 말려 올라감), 끝의 볼록한 독주머니와 검은 독침, 청록 구슬
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 10]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05, ring: t => ((t * 30 | 0) % 2 ? -.25 : .1) });   // 가죽끈
  for (const t of [.36, .64]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.4, 1.3), 'teal', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 7 }); }   // 청록 구슬
  const seg = [[16, 12.4, 2.4], [15.8, 15.6, 2.3], [16.4, 18.8, 2.2], [17.8, 21.8, 2.1], [20.2, 24, 2], [23.2, 24.8, 1.9]];
  seg.forEach(([x, y, r], i) => K.shape(aaEll(x, y, r, r * .9), 'gourd', { n: 'dome', bevel: .6, lift: .05 - i * .02, shine: .9, sharp: 8, tex: (px, py) => (Math.abs(py - y) > r * .7 ? -.3 : 0) }));   // 껍질 마디
  K.shape(aaEll(25.8, 21.6, 2.6, 3), 'amber', { n: 'dome', bevel: .6, lift: .15, shine: 1, sharp: 8 });   // 독주머니
  K.tube([[26.6, 19], [26.2, 16.2], [24.2, 14.6], [22.4, 15.2]], t => 1.1 * (1 - t * .8), 'jet', { lift: .2, shine: 1, sharp: 8 });   // 갈고리 독침
  K.shape(aaRRect(16, 10.8, 4.6, 2, .6, 0), 'leather', { n: 'cyly', bevel: 0, lift: .15 });   // 감은 가죽
  K.px(22, 16, 'amber', 5).px(22, 17, 'amber', 3);   // 독 방울
};
AA_DRAW.acc_rl_h03 = K => {   // 독수리 깃털: 비스듬한 검독수리 꽁지깃 (밑동은 흰빛, 끝으로 짙은 갈색, 깃판이 갈라진 자리), 깃대 밑동에 감은 붉은 가죽과 청록 구슬, 늘어진 구슬 끈
  const fp = [[7, 27], [11.6, 20.6], [17.6, 12.4], [23.6, 5.4], [27, 2]];
  aaQuill(K, fp, 3.6, 'dleather', { base: .36, baseMat: 'bone', band: 0, lift: .05, shaft: 'bone' });
  for (const [k, dx, dy] of [[.55, 2, 1.6], [.72, -2.2, -1.2]]) { const i = Math.floor(k * 4), f = k * 4 - i, x = fp[i][0] + (fp[i + 1][0] - fp[i][0]) * f, y = fp[i][1] + (fp[i + 1][1] - fp[i][1]) * f; K.line(x + dx * .3, y + dy * .3, x + dx, y + dy, 'dark', 0); }   // 갈라진 깃판
  K.shape(aaRRect(6.6, 27.6, 5.4, 2.8, .8, -.95), 'crimson', { n: 'cylx', bevel: .5, lift: .15, tex: (x, y) => ((x + y) % 2 ? -.2 : .1) });   // 감은 붉은 가죽
  for (const [x, y] of [[8.4, 25.4], [4.8, 29.8]]) K.shape(aaEll(x, y, 1.3, 1.2), 'teal', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 7 });   // 청록 구슬
  K.tube([[5.4, 29], [4.6, 31.4]], .45, 'leather', {}); K.line(9.6, 28.4, 11.6, 31.2, 'leather', 2); K.px(11.6, 31, 'teal', 4);   // 늘어진 끈과 구슬
};
// ── 사냥꾼 · 성채·서리 구간 (곰 머리 털모자·늑대 머리 두건·양털 조끼와 털실 소매·흰 털깃 눈보라 외투와 고드름·덮개 젖힌 벙어리장갑·구슬띠 눈길 장화·쇠 발톱 장화·흰 늑대 털망토·얼음 속 깃털·얼음 깃 반지·늑대 이빨 목걸이) ──
const aaKnit = (x, y) => (((x + (y >> 1)) & 1) ? -.18 : .06) + ((y % 3) === 0 ? -.1 : 0);   // 털실 뜨개 결
AA_DRAW.arm_hd_n06 = K => {   // 곰털 모자: 갈색곰 머리 가죽 털모자 (정수리 둥근 귀 둘, 이마 위 옅은 주둥이와 까만 코·작은 눈), 양옆 귀덮개와 턱 밑에 묶은 끈
  for (const sd of [-1, 1]) { K.shape(aaPoly([[16 + sd * 7.6, 16], [16 + sd * 10.6, 17], [16 + sd * 10.4, 26.4], [16 + sd * 8.4, 28.6], [16 + sd * 6.6, 26.6]]), 'wool', { n: 'cylx', bevel: 1, lift: -.15, tex: aaFur }); K.tube([[16 + sd * 8.4, 28], [16 + sd * 4, 30], [16, 30.6]], .55, 'linen', { lift: .1 }); }   // 귀덮개·끈
  K.shape(aaAnd(aaEll(16, 22.4, 7.4, 3.4), aaRect(0, 22, 32, 32)), 'dark', { n: 'flat', bevel: 0 });   // 안쪽 그늘
  for (const sd of [-1, 1]) { aaFluffM(K, 16 + sd * 8, 6.2, 3.4, 3.2, 'wool', .1); K.shape(aaEll(16 + sd * 8, 6.6, 1.6, 1.5), 'leather', { n: 'flat', bevel: 0, lift: -.3 }); }   // 둥근 귀
  K.shape((x, y) => aaEll(16, 14.4, 10.6, 9.4)(x, y) && y < 22.6, 'wool', { n: 'dome', bevel: 2, lift: .05, tex: (x, y) => aaFur(x, y) * 1.4 });   // 털 머리
  K.shape(aaEll(16, 19, 4.8, 3.4), 'sand', { n: 'dome', bevel: 1, lift: .1, tex: aaFur });   // 주둥이
  K.shape(aaEll(16, 17.6, 2, 1.3), 'jet', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 7 }); K.line(16, 19, 16, 20.4, 'leather', 1).line(14.4, 21, 16, 20.4, 'leather', 1).line(17.6, 21, 16, 20.4, 'leather', 1);   // 까만 코·입
  for (const sd of [-1, 1]) { K.px(16 + sd * 4.6, 13.6, 'jet', 1).px(16 + sd * 4.6 - 1, 13.6, 'jet', 0).px(16 + sd * 4.6 - (sd > 0 ? 1 : 0), 13, 'bone', 5); }   // 작은 눈
};
AA_DRAW.arm_hd_004 = K => {   // 털가죽 두건: 흰 서리 늑대 머리 가죽을 뒤집어쓴 두건 (뾰족한 귀, 이마 위로 내민 주둥이와 까만 코, 윗니), 얼굴은 그늘, 어깨로 늘어진 털가죽
  K.shape(aaPoly([[5, 19], [27, 19], [30.4, 29.6], [1.6, 29.6]]), 'snow', { n: 'cylx', bevel: 1, lift: -.25, tex: (x, y) => aaFur(x, y) + (y > 27 && (x & 1) ? -.25 : 0) });   // 어깨 털가죽
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 4.4, 8], [16 + sd * 9.6, .8], [16 + sd * 10.4, 9.8]]), 'snow', { n: (x) => [sd * .4, -.5, .8], bevel: .8, lift: sd > 0 ? -.1 : .1, tex: aaFur });   // 뾰족한 귀
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 6.6, 7], [16 + sd * 9.2, 3.2], [16 + sd * 9.2, 8.6]]), 'ash', { n: 'flat', bevel: 0, lift: -.2 });   // 귀 안
  K.shape(aaEll(16, 13.2, 10, 9.4), 'snow', { n: 'dome', bevel: 1.8, tex: aaFur });   // 머리
  K.shape(aaEll(16, 20.4, 6.8, 5.6), 'dark', { n: 'flat', bevel: 0, edge: false }); K.shape(aaAnd(aaEll(16, 21.8, 4.6, 4.4), aaRect(0, 20.6, 32, 32)), 'skin', { n: 'dome', bevel: .5, lift: -.6, edge: false });   // 그늘진 얼굴
  K.shape(aaPoly([[11.4, 12.6], [20.6, 12.6], [19.4, 18.4], [16, 19.6], [12.6, 18.4]]), 'snow', { n: (x, y) => [(x - 16) * .1, -.2, .9], bevel: 1, lift: .15, tex: aaFur });   // 내민 주둥이
  K.shape(aaPoly([[13.2, 12.8], [18.8, 12.8], [17.8, 15.6], [14.2, 15.6]]), 'ash', { n: 'flat', bevel: 0, lift: .2 });   // 콧등 잿빛 털
  K.shape(aaEll(16, 18, 1.8, 1.2), 'jet', { n: 'dome', bevel: 0, lift: .3, shine: 1, sharp: 7 });   // 까만 코
  for (const x of [13.6, 18.4]) K.px(x, 19.2, 'bone', 5).px(x, 20.2, 'bone', 3);   // 송곳니
  for (const sd of [-1, 1]) { K.line(16 + sd * 3.2, 11.6, 16 + sd * 5.4, 11, 'jet', 0); K.px(16 + sd * 4.4, 11.4, 'ice', 4); }   // 가는 눈
};
AA_DRAW.arm_ch_n06 = K => {   // 설원 털조끼: 흰 양털 가죽을 뒤집어 지은 조끼 (테두리마다 비어져 나온 털), 사슴뿔 단추와 가죽 고리, 안에 받쳐 입은 쪽빛 털실 셔츠 소매
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 7.4, 6.6], [16 + sd * 11.8, 9.4], [16 + sd * 13.4, 21.4], [16 + sd * 10.4, 22], [16 + sd * 8.6, 13.4]]), 'slate', { n: 'cylx', bevel: 1, lift: -.15, tex: aaKnit });   // 털실 소매
  for (const sd of [-1, 1]) K.shape(aaPoly([[16 + sd * 10.2, 20.6], [16 + sd * 13.6, 20], [16 + sd * 13.8, 22.6], [16 + sd * 10.4, 23.2]]), 'slate', { n: 'cyly', bevel: 0, lift: .15, tex: (x) => (x & 1 ? -.3 : .1) });   // 소맷부리 고무뜨개
  K.shape(aaPoly([[16, 5.6], [10.2, 4.6], [7.4, 7.4], [7.8, 14], [6.6, 28.6], [16, 29.4], [25.4, 28.6], [24.2, 14], [24.6, 7.4], [21.8, 4.6]]), 'leather', { n: 'cylx', bevel: 1.2, lift: .1, tex: (x, y) => aaFelt(x, y) * .8 });   // 뒤집어 지은 양털 가죽 조끼 (겉은 무두질한 갈색 가죽)
  K.shape(aaPoly([[14, 5.6], [18, 5.6], [17.4, 12], [16, 13.4], [14.6, 12]]), 'slate', { n: 'flat', ty: -.2, bevel: 0, lift: -.1, tex: aaKnit });   // 앞섶 속 셔츠
  const trim = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.6); for (let j = 0; j <= n; j++) { const x = ax + (bx - ax) * j / n, y = ay + (by - ay) * j / n; aaFluffM(K, x, y, 1.5, 1.4, 'snow', .15); } } };   // 비어져 나온 털 테두리
  trim([[10.2, 4.6], [14, 5.6], [16, 12.6]]); trim([[21.8, 4.6], [18, 5.6], [16, 12.6]]); trim([[16, 12.6], [16, 28.4]]);
  for (const sd of [-1, 1]) trim([[16 + sd * 8.2, 7.4], [16 + sd * 8.4, 13.4]]);
  trim([[7, 28.6], [25, 28.6]]);
  for (const y of [16, 20.4, 24.8]) { K.tube([[13.2, y - .4], [15.4, y + .6]], .65, 'horn', { lift: .2, ring: t => (t > .6 ? .3 : 0) }); K.line(16.4, y, 18.6, y + .2, 'leather', 2); }   // 사슴뿔 단추·가죽 고리
};
AA_DRAW.arm_ch_004 = K => {   // 눈보라 털외투: 무릎까지 오는 잿빛 쪽빛 털외투, 목·어깨를 덮은 커다란 흰 털깃, 어깨에 소복이 쌓인 눈, 단 끝에 달린 고드름, 털 단과 가죽 허리띠
  for (let x = 6; x <= 26; x += 2.4) { const L = 2 + aaHash(x | 0, 3) * 3; K.tube([[x, 27.6], [x + .1, 27.6 + L]], [.8, .2], 'ice', { lift: .2, shine: 1, sharp: 8 }); }   // 고드름
  const body = aaPoly([[8.6, 6], [12.6, 5], [16, 8.4], [19.4, 5], [23.4, 6], [27.6, 9], [29.6, 21], [26, 21.6], [24.8, 13.4], [25.8, 26], [26.4, 28.4], [5.6, 28.4], [6.2, 26], [7.2, 13.4], [6, 21.6], [2.4, 21], [4.4, 9]]);
  K.shape(body, 'slate', { n: 'cylx', bevel: 1.2, lift: -.05, tex: (x, y) => aaFelt(x, y) + (y > 20 ? Math.sin(x * 1.2) * .12 : 0) });   // 외투
  K.line(16, 10, 16, 28, 'slate', 1); for (const y of [15, 19, 24]) K.rivet(17.4, y, 'horn');   // 여밈·단추
  aaFluffM(K, 16, 25.4 + 1.8, 10.6, 1.8, 'snow', -.1);   // 털 단
  for (const sd of [-1, 1]) aaFluffM(K, 16 + sd * 11.6, 21, 2.4, 1.6, 'snow', 0);   // 소맷부리 털
  K.shape(aaRect(7.2, 19.4, 24.8, 21.4), 'leather', { n: 'cyly', bevel: 0, lift: .05 }); aaRing(K, 16, 20.4, .4, [1.5, 1.3], [.7, .5], 'iron', { shine: 1 });   // 허리띠
  aaFluffM(K, 16, 8.4, 11.4, 5.6, 'snow', .1);   // 큰 흰 털깃
  K.shape(aaEll(16, 6.8, 4, 2.4), 'dark', { n: 'flat', bevel: 0, edge: false });   // 목
  for (const [x, y, r] of [[7.4, 5.6, 2.6], [24.8, 5.6, 2.6], [10.6, 4.4, 1.8]]) K.shape(aaAnd(aaEll(x, y, r, r * .7), aaRect(0, 0, 32, y + .4)), 'snow', { n: 'dome', bevel: .6, lift: .45 });   // 어깨에 쌓인 눈
  for (const [x, y] of [[4, 14], [28, 13], [11, 24], [21, 17], [3, 26], [29, 25]]) K.px(x, y, 'snow', 5);   // 눈송이
};
AA_DRAW.arm_gl_n06 = K => {   // 털 벙어리장갑: 붉은 털실 벙어리장갑에 흰 눈꽃 뜨개, 덮개를 뒤로 젖혀 내놓은 네 손가락 (털실 장갑), 흰 털 토시, 고무뜨개 손목
  K.shape(aaPoly([[7.4, 13], [21.4, 12.4], [22, 21], [16, 22.4], [8.2, 21]]), 'crimson', { n: 'dome', bevel: 1.6, lift: .05, tex: aaKnit });   // 손바닥·손등
  K.tube([[8.4, 19], [5.4, 15.4], [4.6, 11.6]], [2, 1.6], 'crimson', { lift: -.05, tex: aaKnit });   // 엄지
  const fing = [[[9.8, 13.6], [9.6, 9.6], [9.8, 7]], [[12.8, 13], [12.8, 8.2], [13, 5.4]], [[15.9, 13], [16, 8.2], [16.2, 5.6]], [[18.9, 13.4], [19.2, 9.6], [19.4, 7.4]]];
  fing.forEach((p, i) => K.tube(p, 1.4, 'slate', { lift: i === 3 ? -.12 : 0, tex: aaKnit, ring: t => (t > .82 ? -.25 : 0) }));   // 내놓은 손가락 (쪽빛 털실)
  K.shape(aaPoly([[8, 15.6], [21, 15], [22.4, 12.2], [20.4, 10.4], [9, 11], [7, 12.8]]), 'crimson', { n: (x, y) => [0, -.7, .6], bevel: 1, lift: .3, tex: aaKnit });   // 뒤로 젖힌 덮개
  for (const [x, y] of [[11, 18], [15, 19], [19, 18], [13, 13], [17, 12.6]]) { K.px(x, y, 'bone', 5); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) K.px(x + dx, y + dy, 'bone', 3); }   // 흰 눈꽃
  K.shape(aaPoly([[8.2, 21.4], [21.8, 21], [22.4, 25], [7.6, 25.4]]), 'crimson', { n: 'cylx', bevel: .6, lift: -.1, tex: (x) => (x & 1 ? -.35 : .05) });   // 고무뜨개 손목
  aaFluffM(K, 15, 27.4, 9, 3.6, 'snow', .1);   // 흰 털 토시
};
AA_DRAW.arm_bt_n06 = K => {   // 눈길 장화 (두 짝, 옆에서): 무릎까지 오는 순록 가죽 장화, 둥근 코, 위에 덧댄 흰 털, 발목의 붉은·청록 구슬띠, 끈 끝에 달랑거리는 털방울
  const one = (dx, dy, lift, front) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(7), Y(5.4)], [X(15.6), Y(5.4)], [X(16.2), Y(17)], [X(21), Y(18.6)], [X(25.6), Y(20.4)], [X(26.8), Y(23)], [X(25.8), Y(25)], [X(6.4), Y(25)], [X(6), Y(19)]]), 'leather', { n: 'cylx', bevel: 1.6, lift: lift + .05, tex: (x, y) => (aaHash(x, y) > .9 ? -.2 : 0) });   // 순록 가죽
    K.shape(aaRect(X(6.2), Y(14.6), X(16.2), Y(16.6)), 'crimson', { n: 'cyly', bevel: 0, lift: lift + .1, tex: (x) => ((x | 0) % 3 === 0 ? .4 : 0) });   // 구슬띠
    for (let x = 7; x <= 15; x += 3) K.px(X(x), Y(15.4), 'teal', 4).px(X(x + 1), Y(15.4), 'teal', 3);
    K.line(X(16.6), Y(18.2), X(24.6), Y(21), 'leather', 5);   // 발등 빛
    aaFluffM(K, X(11.2), Y(4.4), 5.8, 3, 'snow', lift + .1);   // 흰 털
    if (front) { K.tube([[X(15.4), Y(8)], [X(18), Y(11.6)]], .45, 'linen', {}); K.tube([[X(15.4), Y(8)], [X(17), Y(13.4)]], .45, 'linen', {}); aaFluffM(K, X(18.4), Y(12.4), 1.7, 1.6, 'snow', .2); aaFluffM(K, X(17.2), Y(14.4), 1.5, 1.4, 'snow', 0); }   // 털방울 끈
  };
  one(4.4, -1.2, -.25, false);
  one(-.6, 4.8, 0, true);
};
AA_DRAW.arm_bt_003 = K => {   // 얼음 발톱 장화 (두 짝, 옆에서): 잿빛 털가죽 장화, 장화 목에 하얗게 앉은 서리, 발밑에 가죽끈으로 동여맨 쇠 발톱 (앞으로 삐죽한 앞발톱), 튄 얼음 부스러기
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    for (const x of [8, 12, 16, 20, 24]) K.shape(aaPoly([[X(x - 1.2), Y(23.6)], [X(x + 1.2), Y(23.6)], [X(x - .2), Y(27.4)]]), 'iron', { n: 'flat', tx: -.3, bevel: 0, lift: lift + .2 });   // 쇠 발톱
    K.shape(aaPoly([[X(25), Y(22)], [X(28.6), Y(23.4)], [X(29.8), Y(25.6)], [X(26), Y(24.6)]]), 'iron', { n: 'flat', ty: -.4, bevel: 0, lift: lift + .3, shine: 1 });   // 앞발톱
    K.shape(aaPoly([[X(7.2), Y(3.6)], [X(15.4), Y(3.6)], [X(15.6), Y(16.6)], [X(19.6), Y(18.6)], [X(24.6), Y(19.8)], [X(26.6), Y(22)], [X(26.2), Y(23.6)], [X(6.4), Y(23.6)], [X(6.4), Y(17)]]), 'storm', { n: 'cylx', bevel: 1.4, lift: lift - .05, tex: aaFur });   // 털가죽 장화
    K.shape(aaRect(X(5.8), Y(22.6), X(26.8), Y(24.4)), 'iron', { n: 'cyly', bevel: 0, lift: lift + .1, shine: .6 });   // 쇠 테
    for (const x of [10, 19]) K.line(X(x - 1.6), Y(17.4), X(x + 2.6), Y(23), 'leather', 2);   // 동여맨 끈
    K.shape((x, y) => aaRect(X(6.6), Y(3), X(15.8), Y(8.6))(x, y) && aaHash(x, y) > .25, 'snow', { n: 'flat', ty: -.4, bevel: 0, lift: lift + .2, edge: false });   // 하얀 서리
    K.shape(aaEll(X(11.2), Y(3.4), 4.4, .9), 'dark', { n: 'flat', bevel: 0, edge: false });
  };
  one(4.4, -1.6, -.25);
  one(-.6, 3.8, 0);
  for (const [x, y] of [[29, 29], [27, 30], [3, 30], [30, 27]]) K.px(x, y, 'ice', 5);   // 얼음 부스러기
};
AA_DRAW.arm_ck_n08 = K => {   // 설원 털망토: 흰 서리 늑대 털가죽 망토 (등줄기 잿빛 털, 털결), 목둘레 두툼한 털깃과 뼈 걸쇠, 들쭉날쭉한 털 단, 떨어지는 눈
  const hem = x => 27.4 + [0, 1.6, .6, 2, .4, 1.8, .8, 1.4][Math.floor(x) & 7];
  K.shape((x, y) => aaPoly([[11, 7], [21, 7], [25.8, 11], [28.2, 27.6], [3.8, 27.6], [6.2, 11]])(x, y) || (y >= 27 && y < hem(x) && x > 4 && x < 28), 'snow', { n: 'cylx', bevel: 1.2, lift: -.05, tex: (x, y) => aaFur(x, y) * 1.3 + Math.sin(x * 1.3) * .08 });   // 흰 털가죽
  K.shape((x, y) => Math.abs(x - 16 - Math.sin(y * .5) * .5) < 4.6 - (y - 10) * .1 + (aaHash(x, y) > .7 ? .9 : 0) && y > 9 && y < 27.6, 'slate', { n: 'cylx', bevel: .6, lift: .1, tex: aaFur, edge: false });   // 등줄기 잿빛 털
  aaFluffM(K, 16, 8.6, 10.6, 4, 'snow', .2);   // 털깃
  K.shape(aaEll(16, 7.4, 3.6, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  K.tube([[13.8, 10.8], [18.2, 10.8]], .8, 'bone', { lift: .2, ring: t => (t > .4 && t < .6 ? -.3 : 0) });   // 뼈 걸쇠
  for (const [x, y] of [[2, 30], [30, 29], [6, 31], [27, 31.4], [1, 22], [31, 18]]) K.px(x, y, 'snow', 5);   // 떨어지는 눈
};
AA_DRAW.acc_rl_n06 = K => {   // 얼어붙은 깃털: 모난 얼음 덩이 속에 갇힌 흰 올빼미 깃털 (잿빛 가로 무늬), 서리 앉은 가장자리, 아래로 흘러내리는 서늘한 김
  K.shape(aaPoly([[11, 2.6], [21.6, 4], [26.4, 12], [24.6, 25], [17.4, 29.4], [8.4, 26.4], [5.6, 14], [7.6, 6]]), 'ice', { n: (x, y) => (x - 16) + (y - 15) * .6 < -3 ? [-.5, -.45, .75] : (x - 16) - (y - 15) * .8 > 2 ? [.45, -.1, .88] : y > 21 ? [.05, .55, .8] : [0, 0, 1], bevel: .8, lift: -.25, shine: 1, sharp: 9 });   // 모난 얼음 덩이
  const fp = [[10.4, 24.4], [13.4, 18], [17, 11.4], [20.6, 6.4]];
  K.tube(fp, t => (t < .1 ? .6 : 3.2 * (1 - Math.max(0, t - .65) * 1.8)), 'snow', { lift: .15, ring: t => (t > .2 && ((t * 5) % 1) < .22 ? -.55 : 0) });   // 얼음 속 올빼미 깃 (잿빛 띠)
  for (let i = 0; i + 1 < fp.length; i++) K.line(fp[i][0], fp[i][1], fp[i + 1][0], fp[i + 1][1], 'bone', 4);
  for (const [x, y] of [[12, 3], [21, 5], [25, 11], [8, 7], [6, 15]]) K.px(x, y, 'snow', 5);   // 서리
  K.line(9, 8, 13, 4, 'ice', 5).line(22, 20, 24, 15, 'ice', 5);   // 모서리 빛
  for (const [x, y, k] of [[12, 30], [16, 31], [20, 30.4], [14, 31.6]]) K.px(x, y, 'mist', 3);   // 흘러내리는 김
};
AA_DRAW.acc_rg_h04 = K => {   // 얼음 깃 반지: 은가락지 위에 선 얼음 깃털 (투명한 깃판·밝은 깃대·서리 결), 깃 끝에서 피어오르는 눈송이
  aaRing(K, 16, 22.4, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 9 });   // 은가락지
  K.shape(aaEll(16, 17.8, 2.4, 1.6), 'silver', { n: 'dome', bevel: 0, lift: .2, shine: 1 });   // 받침
  K.shape(aaLeaf(17.4, 9.6, 15, 6.2, -1.32), 'ice', { n: (x, y) => [(x - 17.4) * .18, -.3, .8], bevel: .8, lift: .05, shine: 1, sharp: 9, tex: (x, y) => (((x - y) & 1) && aaHash(x, y) > .5 ? -.25 : .05) });   // 얼음 깃판
  K.line(16, 17.4, 19.2, 3, 'ice', 5);   // 깃대
  for (const [x, y] of [[14, 10], [20, 13], [13, 14], [21, 7]]) K.px(x, y, 'mist', 5);   // 서리 결
  aaStar(K, 22, 2, 'snow', 0); aaStar(K, 26, 6, 'snow', 0); K.px(11, 3, 'snow', 4);   // 피어오르는 눈송이
};
AA_DRAW.acc_nk_h04 = K => {   // 설원 늑대 이빨 목걸이: 가죽끈에 꿴 서리 늑대 우두머리의 큰 송곳니 둘 (끝에 서리), 가운데 흰 털 뭉치, 얼음빛 구슬
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 10.6]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05, ring: t => ((t * 30 | 0) % 2 ? -.25 : .1) });   // 가죽끈
  for (const t of [.3, .4, .6, .7]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.4, 1.3), 'ice', { n: 'dome', bevel: 0, lift: .2, shine: 1, sharp: 8 }); }   // 얼음빛 구슬
  for (const sd of [-1, 1]) {   // 큰 송곳니 (끝이 안으로 휨)
    const [x, y] = cord(.5 + sd * .07);
    K.tube([[x, y + 1], [x + sd * .6, y + 7], [x - sd * 1.8, y + 15]], t => 2.4 * (1 - t * .82), 'bone', { lift: .15, shine: .6, sharp: 7, ring: t => (t < .12 ? -.4 : 0) });
    K.shape(aaRRect(x, y + 1.4, 5.4, 2.2, .6, 0), 'leather', { n: 'cyly', bevel: 0, lift: .2 });   // 감은 가죽
    K.px(x - sd * 1.6, y + 14.6, 'snow', 5).px(x - sd * 1.2, y + 13.6, 'ice', 5);   // 끝에 앉은 서리
  }
  aaFluffM(K, 16, 14.2, 3.4, 4.2, 'snow', .2);   // 흰 털 뭉치
};
// ── 사냥꾼 · 오우거·화산 구간 (까마귀 머리뼈와 검은 깃 모자·엄니 박은 오우거 가죽 외투·뼈 깍지와 뼈 팔찌·털가죽 장화·불씨 남은 까마귀깃 망토·불씨 움켜쥔 까마귀 발톱 반지·큰 짐승 이빨 줄·타들어 가는 재 까마귀 깃) ──
AA_DRAW.arm_hd_h05 = K => {   // 뼈깃 사냥 모자: 그을린 가죽 모자, 앞에 얹은 큰 까마귀 머리뼈 (긴 부리가 앞으로, 퀭한 눈구멍), 뒤로 부채처럼 꽂은 검은 깃 다섯 (보랏빛 윤), 옆 띠에 꿴 뼈 구슬
  const fe = [[[12.4, 13], [8.8, 7.6], [6.6, 3]], [[13.8, 12], [12.2, 6.4], [11.8, 2.2]], [[15.6, 12], [16.4, 6.4], [17.4, 2.6]], [[17.4, 12.6], [20.4, 7.6], [23, 4.4]], [[11.4, 14], [6.6, 10.6], [3.2, 8.4]]];
  fe.forEach((p, i) => aaQuill(K, p, i === 4 ? 1.8 : 2.1, 'jet', { lift: i & 1 ? -.1 : .05, band: 0, shaft: 'night', shaftK: 4, tipMat: 'night', tip: .2 }));   // 검은 깃 (끝 보랏빛)
  K.shape(aaEll(16, 20.4, 14.4, 4.4), 'dleather', { n: 'dome', bevel: 1.2, lift: -.15, tex: aaFelt });   // 챙
  K.shape((x, y) => aaEll(16, 17.4, 9, 8.4)(x, y) && y < 20.4, 'dleather', { n: 'dome', bevel: 1.6, tex: aaFelt });   // 머리
  K.shape(aaRect(7, 17.6, 25, 19.8), 'leather', { n: 'cyly', bevel: 0, lift: .1, tex: (x) => ((x | 0) % 3 === 0 ? -.3 : 0) });   // 띠
  for (const [x, y] of [[8.4, 21], [7.6, 23.4], [7.2, 25.8]]) K.shape(aaEll(x, y, 1.2, 1.1), 'bone', { n: 'dome', bevel: 0, lift: .2 });   // 뼈 구슬
  K.line(8.4, 19.6, 7.2, 26.4, 'leather', 2);
  K.shape(aaEll(18.6, 13.6, 4.4, 3.8), 'bone', { n: 'dome', bevel: 1, lift: .3, shine: .5 });   // 머리뼈
  K.shape(aaPoly([[20.6, 12.4], [29.4, 17.6], [28.6, 18.6], [20.8, 16.2]]), 'bone', { n: (x, y) => [.2, -.6, .7], bevel: .6, lift: .35 });   // 긴 부리
  K.line(21.4, 14.4, 28.8, 18.2, 'bone', 1);
  K.shape(aaEll(19.6, 13.4, 1.4, 1.3), 'jet', { n: 'flat', bevel: 0, lift: .4 }); K.px(19.6, 13, 'ember', 4);   // 퀭한 눈구멍 (안에 불씨 한 점)
};
AA_DRAW.arm_ch_h05 = K => {   // 오우거 가죽 외투: 누르스름한 잿빛 초록 오우거 가죽을 굵은 힘줄로 얼기설기 기운 외투 (덧댄 가죽 조각·엇갈린 바늘땀), 두 어깨에 휘어 솟은 엄니, 뼈 단추, 털 깃
  const body = aaPoly([[8.6, 7], [12.6, 6], [16, 9], [19.4, 6], [23.4, 7], [27.4, 10], [29.4, 22], [25.8, 22.6], [24.8, 14], [25.6, 27], [26.4, 29.4], [5.6, 29.4], [6.4, 27], [7.2, 14], [6.2, 22.6], [2.6, 22], [4.6, 10]]);
  K.shape(body, 'olive', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFelt(x, y) + (aaHash(x >> 1, y >> 1) > .85 ? -.2 : 0) });   // 오우거 가죽
  for (const [x0, y0, x1, y1] of [[8.6, 16, 13.4, 22], [19, 22, 24.6, 27.6], [4, 12, 6.8, 17]]) K.shape(aaRect(x0, y0, x1, y1), 'leather', { n: 'flat', bevel: .6, lift: .1, tex: aaFelt });   // 덧댄 가죽 조각
  const st = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; K.px(x - .8, y - .8, 'linen', 4).px(x + .8, y + .8, 'linen', 4).px(x + .8, y - .8, 'linen', 3).px(x - .8, y + .8, 'linen', 3); } };   // 엇갈린 바늘땀
  st(8.6, 16, 13.4, 16); st(13.4, 16, 13.4, 22); st(19, 22, 24.6, 22); st(19, 22, 19, 27.6); st(16, 10, 16, 28);
  for (const y of [13, 18.6, 24.2]) K.tube([[14.2, y], [17.8, y + .4]], .75, 'bone', { lift: .3, ring: t => (t < .15 || t > .85 ? .3 : 0) });   // 뼈 단추
  aaFluffM(K, 16, 7.6, 7.4, 2.6, 'mud', .05);   // 털 깃
  for (const sd of [-1, 1]) { K.shape(aaEll(16 + sd * 10.2, 8.6, 2.2, 1.6), 'dleather', { n: 'dome', bevel: .5, lift: .2 }); K.tube([[16 + sd * 10.2, 8.4], [16 + sd * 12.4, 5.4], [16 + sd * 12, 2.6], [16 + sd * 10.6, 1.6]], t => 1.5 * (1 - t * .75), 'bone', { lift: .3, shine: .6, ring: t => (t < .15 ? -.4 : 0) }); }   // 어깨 엄니 (가죽 받침에 박음)
};
AA_DRAW.arm_gl_h05 = K => {   // 뼈 활 깍지: 짙은 가죽 장갑, 엄지에 낀 굵은 뼈 깍지(깎은 홈), 팔뚝을 덮은 짐승 뼈 판 세 장과 엇갈려 동여맨 힘줄
  K.shape(aaPoly([[8, 13.6], [21, 13], [21.8, 22.4], [16, 23.6], [8.6, 22.2]]), 'dleather', { n: 'dome', bevel: 1.6, tex: aaFelt });   // 손등
  [[[10, 14], [9.6, 9.4], [9.8, 6.6]], [[13, 13.4], [12.8, 8], [13, 5]], [[16, 13.4], [16, 8], [16.2, 5.2]], [[19, 13.8], [19.4, 9.4], [19.6, 7]]].forEach((p, i) => K.tube(p, 1.4, 'dleather', { lift: i === 3 ? -.1 : 0, ring: t => (t > .45 && t < .52 ? -.3 : 0) }));
  K.tube([[8.6, 20], [5.6, 16.4], [4.6, 12.4]], [2, 1.6], 'dleather', {});   // 엄지
  aaRing(K, 5.4, 15.4, .5, [2.6, 2.2], [1.1, .8], 'bone', { shine: 1 }); K.px(4, 15, 'bone', 1).px(6.8, 16, 'bone', 1);   // 뼈 깍지
  for (const [y0, y1] of [[23.4, 26.6], [26.8, 29.8]]) K.shape(aaPoly([[7, y0], [23, y0 - .4], [23.6, y1], [6.6, y1 + .2]]), 'bone', { n: 'cylx', bevel: .8, lift: .15, tex: (x, y) => (aaHash(x, y) > .88 ? -.3 : 0) });   // 뼈 판
  for (const x of [9, 14, 19]) { K.line(x - 1.4, 23, x + 1.4, 30, 'leather', 2); K.line(x + 1.4, 23, x - 1.4, 30, 'leather', 1); }   // 엇갈린 힘줄
};
AA_DRAW.arm_bt_h05 = K => {   // 털가죽 사냥 장화 (두 짝, 옆에서): 털이 긴 짙은 짐승 가죽을 털째 감은 장화 (아래로 늘어진 들쭉날쭉한 털 끝), 두 번 동여맨 옅은 끈, 발바닥의 짐승 발 모양 덧댄 가죽
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(14), Y(15)], [X(20.6), Y(18.2)], [X(25), Y(20.2)], [X(26), Y(23.4)], [X(8), Y(23.4)]]), 'leather', { n: 'cylx', bevel: 1.4, lift: lift - .05 });   // 발등 가죽
    const fur = (x, y) => x > X(6) && x < X(16.6) && y > Y(3.6) && y < Y(19.2 + Math.floor(aaHash(Math.floor(x), 9) * 4));
    K.shape(fur, 'mud', { n: 'cylx', bevel: 1.2, lift, tex: (x, y) => ((Math.floor(x) + Math.floor(y / 3)) % 3 === 0 ? -.35 : .05) + (aaHash(x, y) > .85 ? .2 : 0) });   // 털째 감은 짐승 가죽 (세로 털결)
    for (let x = 6.6; x < 16.4; x += 1.6) K.px(X(x), Y(3.4), 'mud', 4).px(X(x + .8), Y(2.6), 'mud', 3);   // 위로 삐친 털
    for (const y of [8.8, 14.6]) K.shape(aaRect(X(5.6), Y(y), X(17), Y(y + 1.2)), 'linen', { n: 'cyly', bevel: 0, lift: lift + .2 });   // 동여맨 끈
    for (const [x, r] of [[13, 1.6], [17.4, 1], [20.4, 1], [23.4, 1]]) K.shape(aaEll(X(x), Y(24.2), r + .4, .8), 'dleather', { n: 'flat', bevel: 0, lift: lift + .1 });   // 짐승 발 모양 밑창
  };
  one(4.4, -1.2, -.25);
  one(-.6, 4.6, 0);
};
AA_DRAW.arm_ck_h05 = K => {   // 까마귀깃 망토: 화산 재 까마귀의 검은 깃을 빽빽이 엮은 망토 (깃마다 보랏빛 윤·밝은 깃대), 어깨를 두른 뾰족한 깃 목깃, 불길을 스친 단 끝은 불씨가 남아 붉게 일렁임
  K.shape(aaPoly([[10.6, 7], [21.4, 7], [26.6, 13], [29, 27], [3, 27], [5.4, 13]]), 'jet', { n: 'cylx', bevel: 1, lift: -.2 });   // 바탕
  const fea = (x, y, w, h, lift, i) => { K.shape(aaPoly([[x - w, y], [x + w, y], [x + w * .7, y + h * .75], [x, y + h], [x - w * .7, y + h * .75]]), i % 3 === 1 ? 'night' : 'jet', { n: (px) => [(px - x) * .18, -.25, .9], bevel: .7, lift }); K.line(x, y + .6, x, y + h - 1.2, 'night', 5); };
  const rows = [[21, 8, 1.9, 8.4, 3.4, 25.2], [16, 7, 2, 7.6, 4.8, 23.8], [11, 6, 2, 7, 6.4, 22.4]];
  rows.forEach(([y, n, w, h, xa, xb], r) => { for (let i = 0; i < n; i++) fea(xa + (xb - xa) * i / (n - 1) + (r & 1) * .4, y, w, h, -.1 + r * .08, i + r); });   // 깃 줄 (아래 줄부터)
  for (const [x, y] of [[4, 28.6], [7.4, 29.2], [10.6, 29.6], [14, 29.6], [17.4, 29.6], [20.8, 29.4], [24.2, 29.2], [27.6, 28.6]]) { K.px(x, y, 'lava', 4).px(x, y - 1, 'ember', 3).px(x + 1, y - 1, 'lava', 3); }   // 단 끝 불씨
  for (let i = 0; i < 11; i++) { const a = Math.PI * (1.08 - i / 10 * 1.16), x0 = 16 + Math.cos(a) * 5.4, y0 = 9.4 - Math.sin(a) * 1.6, x1 = 16 + Math.cos(a) * 10.4, y1 = 9.4 - Math.sin(a) * 5.4 - 1.4; K.tube([[x0, y0], [x1, y1]], t => 1.3 * (1 - t * .8), i & 1 ? 'night' : 'jet', { lift: .3, ring: t => (t > .7 ? .3 : 0) }); }   // 뾰족한 깃 목깃
  K.shape(aaEll(16, 9, 3.6, 1.4), 'dark', { n: 'flat', bevel: 0, edge: false });
  for (const [x, y] of [[3, 3], [28, 5], [26, 1]]) K.px(x, y, 'ember', 5);   // 불티
};
AA_DRAW.acc_rg_h05 = K => {   // 까마귀 발톱 반지: 무쇠 가락지 위에서 검은 까마귀 발톱 넷이 움켜쥔 꺼지지 않는 불씨 한 알, 튀는 불티
  aaRing(K, 16, 23, 2.4, [9, 5], [7.2, 3.4], 'iron', { shine: 1 });
  K.shape(aaEll(16, 12.4, 5.4, 5.4), 'lava', { n: 'dome', bevel: 1, lift: .4, shine: 1, sharp: 6 }); K.shape(aaEll(15, 11.2, 2.2, 2), 'ember', { n: 'flat', bevel: 0, lift: .6 });   // 불씨
  for (const [x0, x1, y1] of [[11.2, 9.4, 8], [13.6, 12.6, 5.4], [18.4, 19.4, 5.4], [20.8, 22.6, 8]]) K.tube([[16 + (x0 - 16) * .4, 19], [x0, 15.4], [x1, y1]], t => 1.1 * (1 - t * .75), 'jet', { lift: .5, shine: .6, sharp: 8, ring: t => (t > .35 && t < .45 ? -.3 : 0) });   // 발톱
  K.shape(aaEll(16, 18.6, 3.6, 1.8), 'jet', { n: 'dome', bevel: .5, lift: .3, tex: (x) => ((x | 0) & 1 ? -.2 : .05) });   // 비늘 발목
  for (const [x, y, k] of [[10, 4, 5], [22, 2, 4], [25, 6, 3], [7, 8, 3]]) K.px(x, y, 'ember', k);
};
AA_DRAW.acc_nk_h05 = K => {   // 큰 짐승 이빨 줄: 굵은 삼끈에 줄줄이 꿴 큰 짐승 이빨 다섯 (가운데 엄니가 가장 큼, 밑동은 누렇게), 사이사이 뼈 구슬
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.6, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .85, 'linen', { lift: .05, ring: t => ((t * 26 | 0) % 2 ? -.3 : .1) });   // 삼끈
  const teeth = [[.3, 5.6, 1.5], [.4, 7.4, 1.8], [.5, 11, 2.4], [.6, 7.4, 1.8], [.7, 5.6, 1.5]];
  for (const [t, L, w] of teeth) { const [x, y] = cord(t), lean = (t - .5) * 6; K.tube([[x, y], [x + lean * .3, y + L * .6], [x + lean * .7 - (t === .5 ? 1.4 : 0), y + L]], u => w * (1 - u * .82), 'bone', { lift: t === .5 ? .2 : .05, shine: .6, sharp: 7, ring: u => (u < .22 ? -.35 : 0) }); }   // 이빨 (밑동 누렇게)
  for (const t of [.25, .35, .45, .55, .65, .75]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .2, 1.3, 1.2), 'bone', { n: 'dome', bevel: 0, lift: .25 }); K.px(x, y + .2, 'bone', 1); }   // 뼈 구슬
};
AA_DRAW.acc_rl_h05 = K => {   // 재 까마귀 깃: 비스듬한 검은 꽁지깃 (보랏빛 윤), 가장자리가 숯불처럼 타들어 가며 빛남, 흩날리는 불티
  const fp = [[7.4, 28], [11.8, 20], [17.6, 11], [24.6, 3.6]];
  K.tube(fp, t => (t < .08 ? .6 : 4.2 * (1 - Math.max(0, t - .7) * 2)), 'lava', { lift: -.1, edge: true });   // 타들어 가는 가장자리
  K.tube(fp, t => (t < .08 ? .5 : 3.2 * (1 - Math.max(0, t - .7) * 2.2)), 'jet', { lift: .05, edge: false, ring: t => (t > .25 && t < .3 ? -.3 : 0) });   // 검은 깃판
  for (let i = 0; i + 1 < fp.length; i++) K.line(fp[i][0], fp[i][1], fp[i + 1][0], fp[i + 1][1], 'night', 5);   // 깃대 (보랏빛 윤)
  for (const [x, y] of [[14.4, 12.6], [20.6, 9.4], [11, 18.4], [18.4, 6.6]]) K.px(x, y, 'ember', 5).px(x + 1, y, 'lava', 4);   // 타들어 간 자국
  for (const [x, y, k] of [[26, 9, 5], [28, 13, 4], [23, 15, 3], [5, 20, 4], [27, 2, 3]]) K.px(x, y, 'ember', k);   // 불티
};
// ── 사냥꾼 · 폭풍 구간 (천둥새 깃 볏 모자·깃 덧옷과 금실 번개 외투·솜깃 토시와 손끝 불꽃·발목 날개깃 장화·번개가 스치는 폭풍깃 망토·깃 반지·깃 세 가닥 목걸이·녹아 굳은 화살촉) ──
const aaZig = (K, x0, y0, x1, y1, n, amp, mat, k) => { let px = x0, py = y0; for (let i = 1; i <= n; i++) { const t = i / n, o = i === n ? 0 : (i & 1 ? amp : -amp), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, x = x0 + dx * t - dy / L * o, y = y0 + dy * t + dx / L * o; K.line(px, py, x, y, mat, k); px = x; py = y; } };   // 번개 지그재그 줄
const aaTFeather = (K, pts, w, lift) => {   // 천둥새 깃 하나: 먹구름 빛 깃판, 가운데를 가로지르는 번개 띠(하늘빛), 끝은 금빛, 밝은 깃대
  aaQuill(K, pts, w, 'storm', { lift, band: 0, shaft: 'slate', shaftK: 5, tipMat: 'gold', tip: .16 });
  const [a, b] = [pts[Math.floor(pts.length / 2) - 1] || pts[0], pts[Math.floor(pts.length / 2)]]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * w * .9, ny = dx / L * w * .9;
  aaZig(K, b[0] - nx, b[1] - ny, b[0] + nx, b[1] + ny, 3, .8, 'sky', 5);
};
AA_DRAW.arm_hd_h06 = K => {   // 천둥새깃 모자: 먹구름 빛 펠트 모자, 볏처럼 높이 세운 천둥새 깃 다섯 (번개 띠·금빛 끝), 놋쇠 번개 핀, 깃 끝 사이로 튀는 번개
  for (const [p, w, l] of [[[[13, 13], [9.6, 7.4], [6.6, 2.4]], 2, -.1], [[[14.4, 12.4], [13, 6], [12.2, 1]], 2.1, 0], [[[16.2, 12.4], [17, 6], [18.2, 1.2]], 2.1, .05], [[[17.6, 13], [20.8, 7.6], [24, 3.6]], 2, -.05]]) aaTFeather(K, p, w, l);
  aaZig(K, 8, 2, 12, 1.4, 3, .7, 'sky', 5); aaZig(K, 18.6, 1.4, 23.4, 3.2, 3, .7, 'sky', 5);   // 깃 끝 사이 번개
  K.shape(aaEll(16, 21, 13.6, 4), 'slate', { n: 'dome', bevel: 1.2, lift: -.15, tex: aaFelt });   // 챙
  K.shape((x, y) => aaEll(16, 18, 8.4, 7.6)(x, y) && y < 21, 'slate', { n: 'dome', bevel: 1.6, tex: aaFelt });   // 머리
  K.shape(aaRect(7.6, 17.8, 24.4, 19.8), 'storm', { n: 'cyly', bevel: 0, lift: .1 });   // 띠
  K.shape(aaPoly([[17.4, 13.4], [20.6, 13.4], [18.8, 16.6], [21, 16.6], [16.8, 22], [17.8, 18], [15.8, 18]]), 'brass', { n: 'flat', tx: -.3, ty: -.4, bevel: .5, lift: .4, shine: 1 });   // 놋쇠 번개 핀
};
AA_DRAW.arm_ch_h06 = K => {   // 천둥새깃 외투: 먹구름 빛 외투, 어깨에 걸친 천둥새 깃 덧옷 (깃이 두 줄로 겹치고 끝 금빛·번개 띠), 앞섶을 따라 금실 번개 무늬
  const body = aaPoly([[8.6, 7], [12.6, 6], [16, 9], [19.4, 6], [23.4, 7], [27.4, 10], [29.4, 22], [25.8, 22.6], [24.8, 14], [25.6, 27], [26.4, 29.4], [5.6, 29.4], [6.4, 27], [7.2, 14], [6.2, 22.6], [2.6, 22], [4.6, 10]]);
  K.shape(body, 'slate', { n: 'cylx', bevel: 1.2, tex: aaFelt });
  K.line(16, 9, 16, 29, 'storm', 1);
  for (const sd of [-1, 1]) aaZig(K, 16 + sd * 1.6, 13, 16 + sd * 1.6, 29, 6, .9, 'gold', 5);   // 금실 번개 무늬
  const fea = (x, y, w, h, lift, mat) => { K.shape(aaPoly([[x - w, y], [x + w, y], [x + w * .7, y + h * .75], [x, y + h], [x - w * .7, y + h * .75]]), mat, { n: (px) => [(px - x) * .2, -.25, .9], bevel: .6, lift }); K.line(x, y + .4, x, y + h - 1, 'slate', 5); K.px(x, y + h - .6, 'gold', 4); };
  for (let i = 0; i < 8; i++) fea(4.6 + i * 3.25, 10.6, 1.9, 6.4, .1, i & 1 ? 'storm' : 'slate');   // 깃 덧옷 아래 줄
  for (let i = 0; i < 7; i++) fea(6.2 + i * 3.25, 6.6, 2, 6, .2, i & 1 ? 'slate' : 'storm');   // 위 줄
  K.shape(aaEll(16, 7, 3.4, 1.6), 'dark', { n: 'flat', bevel: 0, edge: false });
  aaZig(K, 4, 17, 8, 15, 2, .8, 'sky', 5);
};
AA_DRAW.arm_gl_h06 = K => {   // 깃털 활 깍지: 먹빛 가죽 활 장갑, 손목에 두른 천둥새 솜깃 (끝 금빛), 손가락 끝에서 탁 튀는 파란 불꽃
  K.shape(aaPoly([[8, 13.6], [21, 13], [21.8, 22.4], [16, 23.6], [8.6, 22.2]]), 'jet', { n: 'dome', bevel: 1.6, tex: aaFelt });
  [[[10, 14], [9.6, 9.4], [9.8, 6.6]], [[13, 13.4], [12.8, 8], [13, 5]], [[16, 13.4], [16, 8], [16.2, 5.2]], [[19, 13.8], [19.4, 9.4], [19.6, 7]]].forEach((p, i) => K.tube(p, 1.4, 'jet', { lift: i === 3 ? -.1 : 0, ring: t => (t > .45 && t < .52 ? -.3 : 0) }));
  K.tube([[8.6, 20], [5.6, 16.4], [4.6, 12.4]], [2, 1.6], 'jet', {});
  for (let i = 0; i < 8; i++) { const x = 6.6 + i * 2.2, p = [[x, 22.4], [x + (i - 3.5) * .5, 26.6], [x + (i - 3.5) * .9, 30.4]]; aaQuill(K, p, 1.5, i & 1 ? 'storm' : 'slate', { lift: .1, band: 0, shaft: 'slate', shaftK: 5, tipMat: 'gold', tip: .2 }); }   // 손목 솜깃
  aaZig(K, 13, 4.4, 9.4, 1, 3, .8, 'sky', 5); aaZig(K, 16.4, 4.4, 20.4, .8, 3, .8, 'sky', 5); K.px(9.8, 1, 'sky', 5).px(20.6, .8, 'sky', 5);   // 손끝 불꽃
};
AA_DRAW.arm_bt_h06 = K => {   // 천둥새깃 장화 (두 짝, 옆에서): 먹빛 가벼운 가죽 장화, 발목 바깥에 뒤로 뻗은 천둥새 날개깃 셋 (번개 띠·금빛 끝), 밑창의 번개 자국
  const one = (dx, dy, lift, wing) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(7.4), Y(4.4)], [X(15.4), Y(4.4)], [X(15.8), Y(17)], [X(20.6), Y(18.6)], [X(25), Y(20.4)], [X(26), Y(23.4)], [X(6.4), Y(23.4)], [X(6.4), Y(17)]]), 'jet', { n: 'cylx', bevel: 1.4, lift: lift - .05, tex: aaFelt });
    K.shape(aaRect(X(6.2), Y(4), X(16), Y(6)), 'storm', { n: 'cyly', bevel: 0, lift: lift + .1 });
    aaZig(K, X(7), Y(23), X(25), Y(23), 6, .6, 'sky', 4);   // 밑창 번개 자국
    if (wing) for (const [y, L, a] of [[12, 9, -.5], [14, 10, -.25], [16, 8.6, 0]]) aaTFeather(K, [[X(10), Y(y)], [X(10 - L * .55), Y(y - L * .4 + a * 4)], [X(10 - L), Y(y - L * .7 + a * 6)]], 1.6, lift + .3);   // 발목 날개깃
  };
  one(6.4, -1.4, -.25, false);
  one(1, 4.6, 0, true);
};
AA_DRAW.arm_ck_n11 = K => {   // 폭풍깃 망토: 천둥새 깃을 겹겹이 엮은 먹구름 빛 망토 (깃대 하늘빛), 비스듬히 가로지르는 번개, 목둘레에 세운 끝이 금빛인 긴 깃
  K.shape(aaPoly([[10.6, 7], [21.4, 7], [26.6, 13], [29, 27], [3, 27], [5.4, 13]]), 'storm', { n: 'cylx', bevel: 1, lift: -.2 });
  const fea = (x, y, w, h, lift, i) => { K.shape(aaPoly([[x - w, y], [x + w, y], [x + w * .7, y + h * .75], [x, y + h], [x - w * .7, y + h * .75]]), i % 3 === 1 ? 'slate' : 'storm', { n: (px) => [(px - x) * .18, -.25, .9], bevel: .7, lift }); K.line(x, y + .6, x, y + h - 1.2, 'slate', 5); K.px(x, y + h - .8, 'gold', 4); };
  [[21, 8, 1.9, 8.4, 3.4, 25.2], [16, 7, 2, 7.6, 4.8, 23.8], [11, 6, 2, 7, 6.4, 22.4]].forEach(([y, n, w, h, xa, xb], r) => { for (let i = 0; i < n; i++) fea(xa + (xb - xa) * i / (n - 1) + (r & 1) * .4, y, w, h, -.1 + r * .08, i + r); });
  aaZig(K, 6, 13, 25, 23, 7, 1.6, 'sky', 3); aaZig(K, 6, 15, 25, 25, 7, 1.6, 'sky', 3); aaZig(K, 6, 14, 25, 24, 7, 1.6, 'sky', 5);   // 가로지르는 번개 (둘레 빛)
  for (let i = 0; i < 9; i++) { const a = Math.PI * (1.06 - i / 8 * 1.12), x0 = 16 + Math.cos(a) * 5, y0 = 9 - Math.sin(a) * 1.4; aaQuill(K, [[x0, y0], [16 + Math.cos(a) * 8.6, 9 - Math.sin(a) * 4.4 - 1], [16 + Math.cos(a) * 10.6, 9 - Math.sin(a) * 6.6 - 2.2]], 1.3, i & 1 ? 'slate' : 'storm', { lift: .3, band: 0, shaft: 'slate', shaftK: 5, tipMat: 'gold', tip: .22 }); }   // 금빛 끝 긴 깃
  K.shape(aaEll(16, 9, 3.6, 1.4), 'dark', { n: 'flat', bevel: 0, edge: false });
};
AA_DRAW.acc_rg_h06 = K => {   // 천둥새 깃 반지: 은가락지 위에 선 천둥새 깃 한 가닥 (번개 띠·금빛 끝), 깃 둘레를 맴도는 작은 번개
  aaRing(K, 16, 23, 2.4, [9, 5], [7.2, 3.4], 'silver', { shine: 1, sharp: 9 });
  K.shape(aaEll(16, 18.4, 2.6, 1.6), 'brass', { n: 'dome', bevel: 0, lift: .2, shine: 1 });
  aaTFeather(K, [[16, 18], [17.4, 11], [19.2, 3.4]], 2.6, .2);
  aaZig(K, 9.6, 14, 12.6, 6, 3, .9, 'sky', 5); aaZig(K, 22.6, 16, 24.2, 9, 3, .9, 'sky', 5); K.px(12.6, 5.6, 'mist', 5).px(24.4, 8.6, 'mist', 5);   // 맴도는 번개
};
AA_DRAW.acc_nk_h06 = K => {   // 천둥새 깃 목걸이: 놋쇠 줄, 번개를 새긴 놋쇠 원판, 그 밑에 매단 천둥새 깃 세 가닥 (번개 띠·금빛 끝)
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12, 1 + Math.sin(a) * 8.6]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .6, 'brass', { lift: .1, ring: t => ((t * 34 | 0) % 2 ? -.35 : .2), shine: .6 });
  for (const [p, w] of [[[[13.6, 13], [11.6, 20], [10, 26.4]], 2], [[[16, 14], [16.2, 21.6], [16.4, 29]], 2.3], [[[18.4, 13], [20.4, 20], [22, 26.4]], 2]]) aaTFeather(K, p, w, .05);
  K.shape(aaEll(16, 11, 4.4, 4.2), 'brass', { n: 'dome', bevel: 1, lift: .3, shine: 1, sharp: 8 });   // 놋쇠 원판
  K.shape(aaPoly([[16.6, 7.8], [14.4, 11.4], [16.2, 11.4], [15, 14.4], [17.8, 10.4], [16, 10.4], [17.4, 7.8]]), 'brass', { n: 'flat', bevel: 0, lift: -.6 });   // 새긴 번개
  K.px(14, 9, 'brass', 5);
};
AA_DRAW.acc_rl_h06 = K => {   // 번개 맞은 화살촉: 번개에 녹아 유리처럼 굳은 하늘빛 화살촉 (금이 간 결, 그을린 화살대 토막), 안에 갇혀 튀는 번개
  K.tube([[5, 29], [11, 21]], 1.2, 'dark', { lift: -.1, ring: t => (t > .7 ? -.4 : 0) });   // 그을린 화살대 토막
  K.shape(aaPoly([[10, 22.6], [12.4, 15], [20.6, 4], [17, 17.6], [13.6, 23.4]]), 'ice', { n: (x, y) => (x + y > 30 ? [.4, -.3, .85] : [-.4, -.45, .8]), bevel: .8, lift: .2, shine: 1, sharp: 9 });   // 유리처럼 녹아 굳은 촉
  K.shape(aaPoly([[11.6, 20.6], [13, 17], [8, 16.4], [9.4, 19.6]]), 'ice', { n: 'flat', tx: -.4, bevel: .5, lift: .1 }); K.shape(aaPoly([[14.6, 21.6], [15.6, 18], [19, 21.6], [16.4, 23]]), 'ice', { n: 'flat', ty: .3, bevel: .5, lift: .1 });   // 녹아 흘러내린 미늘
  aaZig(K, 12.6, 20, 19, 7.4, 5, .9, 'sky', 5);   // 안에 갇힌 번개
  aaZig(K, 20.6, 4, 26, 2, 3, .8, 'sky', 5); aaZig(K, 18.4, 12, 25.6, 14, 3, .8, 'sky', 4); aaZig(K, 9, 17, 4, 12, 3, .8, 'sky', 4);   // 튀는 번개
  K.px(26.2, 2, 'mist', 5).px(4, 11.6, 'mist', 5);
};
// ── 마법사 · 숲 구간 (쪽빛 펠트 뾰족 모자·금 테 수습생 법의·룬 새긴 비단 장갑·끝이 말린 천 신·별 수놓은 자줏빛 망토·마나 구슬 반지·나루 부적·낡은 주문서) ──
const aaCone = (K, pts, r0, mat, o = {}) => K.tube(pts, t => Math.max(.7, r0 * (1 - t) ** (o.pow || 1.15) + (o.tipR || .6)), mat, Object.assign({ lift: 0, tex: aaFelt }, o));   // 뾰족 모자 원뿔: 밑동 r0에서 끝으로 가늘어지는 관
AA_DRAW.arm_hd_z01 = K => {   // 뾰족 모자: 쪽빛 펠트로 높이 지은 원뿔 모자 (끝은 오른쪽으로 꺾여 늘어짐), 넓은 챙, 금빛 띠와 놋쇠 별 핀, 기운 자줏빛 덧댄 조각, 끝에 매단 작은 별
  K.shape(aaEll(16, 25, 14.6, 4.6), 'night', { n: 'dome', bevel: 1.2, lift: .1, tex: aaFelt });   // 챙
  K.shape(aaAnd(aaEll(16, 25, 14.6, 4.6), aaNot(aaEll(16, 24.2, 13, 3.4))), 'night', { n: 'dome', bevel: 0, lift: -.12, edge: false });   // 챙 테 그늘
  aaCone(K, [[16, 24.6], [15.4, 17], [15.6, 10.4], [17.6, 5.4], [21.6, 2.6], [25.6, 3.4], [27.4, 6.6]], 8.2, 'night', { cut: (x, y) => y < 23.6, pow: 1.05, tipR: .3 });   // 원뿔 (끝이 꺾여 늘어짐)
  K.line(15.2, 21, 15, 12, 'night', 1).line(15, 12, 16.6, 6.6, 'night', 1);   // 접힌 골 그늘
  K.shape(aaAnd(aaRect(0, 19.6, 32, 23.4), aaEll(16, 22, 8.6, 9)), 'gold', { n: 'cylx', bevel: 0, lift: .05 });   // 금빛 띠
  K.line(8.2, 23.3, 23.8, 23.3, 'gold', 1);
  K.shape(aaRRect(19.4, 13.4, 4.2, 4, .6, -.2), 'plum', { n: 'flat', tx: .3, ty: -.2, bevel: 0, lift: .1 });   // 덧댄 조각
  for (const [x, y] of [[17.6, 11.6], [18, 15.4], [21.2, 11.4], [21.4, 15.2], [19.4, 11], [19.6, 15.8]]) K.px(x, y, 'linen', 4);   // 꿰맨 땀
  K.shape(aaPoly([[11.6, 18.6], [12.4, 20.8], [14.6, 21.2], [12.9, 22.4], [13.4, 24.6], [11.6, 23.2], [9.8, 24.6], [10.3, 22.4], [8.6, 21.2], [10.8, 20.8]]), 'brass', { n: 'dome', bevel: .5, lift: .4, shine: 1, sharp: 7 });   // 놋쇠 별 핀
  K.line(27.4, 6.6, 27.6, 9.4, 'linen', 3); aaStar(K, 27.6, 11, 'gold', false);   // 끝에 매단 작은 별
};
AA_DRAW.arm_ch_z01 = K => {   // 수습생 법의: 발목까지 오는 쪽빛 법의, 넓게 늘어진 종 모양 소매, 앞섶·단·소맷부리의 금 테, 가슴의 금실 별, 술 달린 노끈 허리띠
  const body = aaPoly([[10, 3.6], [13.2, 3], [16, 6], [18.8, 3], [22, 3.6], [24.4, 8], [25.4, 18], [26.8, 29.6], [27.6, 31.4], [4.4, 31.4], [5.2, 29.6], [6.6, 18], [7.6, 8]]);
  K.shape(body, 'night', { n: 'cylx', bevel: 1.2, lift: .05, tex: (x, y) => aaFelt(x, y) + (y > 20 ? Math.sin(x * 1.25) * .16 : 0) });   // 법의
  for (const s of [-1, 1]) {   // 종 모양 소매
    const X = x => 16 + s * x;
    K.shape(aaPoly([[X(7.6), 4.6], [X(10.6), 5], [X(13.6), 11], [X(15.6), 19.4], [X(14.6), 21.4], [X(10.4), 21], [X(8.4), 18.6], [X(8), 11]]), 'night', { n: 'cylx', bevel: 1.2, lift: s > 0 ? -.14 : .04, tex: aaFold(1.4, s) });
    K.shape(aaPoly([[X(9.4), 19.4], [X(15.2), 19.6], [X(14.6), 21.4], [X(10.4), 21]]), 'gold', { n: 'flat', ty: .2, bevel: 0, lift: .05 });   // 소맷부리 금 테
    K.shape(aaPoly([[X(10.6), 18], [X(14.2), 18.2], [X(13.8), 19.4], [X(10.6), 19.2]]), 'dark', { n: 'flat', bevel: 0, edge: false });   // 소매 안
  }
  K.shape(aaPoly([[13.2, 3], [16, 6], [18.8, 3], [19.6, 4.2], [16, 9.6], [12.4, 4.2]]), 'gold', { n: 'flat', ty: -.3, bevel: 0, lift: .1 });   // 깃 금 테
  K.shape(aaPoly([[14.4, 4.4], [17.6, 4.4], [16, 7.6]]), 'linen', { n: 'flat', bevel: 0, lift: -.2 });   // 속옷
  K.shape(aaRect(15.2, 9, 16.8, 31.2), 'gold', { n: 'cylx', bevel: 0, lift: -.05 });   // 앞섶 금 테
  K.shape(aaAnd(body, aaRect(0, 29.4, 32, 32)), 'gold', { n: 'flat', ty: .2, bevel: 0, lift: .05 });   // 단 금 테
  K.shape(aaRect(7, 17.2, 25, 18.8), 'linen', { n: 'cyly', bevel: 0, lift: .1, tex: (x, y) => ((x + y) % 2 ? -.18 : .06) });   // 노끈 허리띠
  for (const [x, l] of [[13, 6], [18.6, 4.6]]) { K.tube([[x, 18.4], [x - .4, 18.4 + l]], .55, 'linen', { lift: .05 }); K.shape(aaPoly([[x - 1.4, 18.4 + l], [x + .8, 18.4 + l], [x + 1.2, 21.6 + l], [x - 1.6, 21.6 + l]]), 'gold', { n: 'cylx', bevel: 0, lift: .1, tex: (X) => (X % 2 ? -.2 : .1) }); }   // 술
  aaStar(K, 11, 11.4, 'gold', true); K.px(21.4, 13, 'gold', 4).px(9.4, 24.6, 'gold', 4).px(22.6, 25.6, 'gold', 3);   // 금실 별
};
AA_DRAW.arm_gl_z01 = K => {   // 비단 장갑: 팔꿈치까지 오는 가늘고 하얀 비단 장갑, 자줏빛 주름 소맷부리, 손등에 새긴 푸른 룬 (빛남), 손끝의 마나 불티
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'snow', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));   // 가는 손가락
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'snow', { lift: -.08 });   // 엄지
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'snow', { n: 'dome', bevel: 1.4, lift: -.02 });   // 손등
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 27.4], [8, 27.6]]), 'snow', { n: 'cylx', bevel: 1, lift: -.08, tex: (x, y) => (y % 3 === 0 ? -.12 : 0) });   // 긴 목
  K.shape(aaPoly([[6.4, 26.4], [22.4, 26.2], [24, 31.4], [4.8, 31.6]]), 'lilac', { n: 'cylx', bevel: .8, lift: .02, tex: (x, y) => (x % 2 ? -.22 : .1) });   // 주름 소맷부리
  K.line(7, 26.6, 22, 26.4, 'lilac', 1);
  for (const [x0, y0, x1, y1] of [[14, 13.6, 14, 19], [11.6, 15, 16.4, 15], [12, 17.6, 14, 19], [16, 17.6, 14, 19], [11.6, 15, 12, 17.6], [16.4, 15, 16, 17.6]]) K.line(x0, y0, x1, y1, 'sky', 5);   // 손등 룬
  K.px(14, 13.6, 'mist', 5).px(14, 16.2, 'mist', 5);
  for (const [x, y, k] of [[12.4, .8, 5], [16.4, 1, 4], [20.4, 3.6, 4], [9, 3.4, 3]]) K.px(x, y, 'sky', k);   // 손끝 마나 불티
};
AA_DRAW.arm_bt_z01 = K => {   // 천 신 (두 짝, 옆에서): 쪽빛 천으로 지은 부드러운 신, 끝이 위로 둥글게 말려 올라가 금빛 방울을 달았고, 발등을 따라 금실 수, 발목엔 접은 천
  const one = (dx, dy, lift) => {
    const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'night', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });   // 신 몸
    K.tube([[X(22), Y(14.6)], [X(24.2), Y(12.2)], [X(24), Y(9.4)], [X(22), Y(8.4)], [X(20.8), Y(9.8)]], t => 1.3 - t * .7, 'night', { lift: lift + .05 });   // 말려 올라간 끝
    K.shape(aaEll(X(20.8), Y(10.8), 1.5, 1.5), 'gold', { n: 'dome', bevel: .4, lift: lift + .3, shine: 1, sharp: 8 });   // 금빛 방울
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'dleather', { n: 'flat', ty: .3, bevel: 0, lift });   // 얇은 밑창
    K.shape(aaPoly([[X(2.8), Y(8)], [X(11.2), Y(7.6)], [X(11), Y(11.2)], [X(3.2), Y(11.6)]]), 'night', { n: 'cylx', bevel: 1, lift: lift + .2, tex: aaFold(1.6) });   // 접은 발목 천
    K.line(X(3.2), Y(11.4), X(11), Y(11), 'gold', 4);   // 금 테
    for (let x = 12.4; x < 21; x += 2) K.px(X(x), Y(14.3 + (x - 12) * .05 + ((x | 0) % 4 ? 0 : .6)), 'gold', 4);   // 발등 금실 수
  };
  one(6.4, -2.6, -.22);
  one(-.6, 9.6, 0);
};
AA_DRAW.arm_ck_z01 = K => {   // 수습생 망토: 어깨에 두르는 자줏빛 망토 (등 뒤에서), 목덜미에 내린 두건, 금실로 수놓은 작은 별들, 단의 금 테, 가슴 앞 초승달 걸쇠
  const cape = aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 30.4], [3.4, 30.4], [4, 27], [6.2, 12]]);
  K.shape(cape, 'plum', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.4 : .5) + aaFelt(x, y) * .6 });   // 망토
  K.shape(aaAnd(cape, aaRect(0, 28.2, 32, 32)), 'gold', { n: 'flat', ty: .2, bevel: 0, lift: .05 });   // 단 금 테
  for (const [x, y, big] of [[9, 17, 1], [21.4, 15, 0], [15.6, 21.6, 1], [24, 24, 0], [8.4, 25.4, 0], [19.4, 26.2, 0], [12.4, 13.4, 0]]) aaStar(K, x, y, 'gold', !!big);   // 수놓은 별
  K.shape(aaOr(aaEll(16, 9.6, 7.6, 5.2), aaEll(16, 13.4, 4.4, 4.2)), 'plum', { n: 'dome', bevel: 1.2, lift: .12, tex: aaFelt });   // 내린 두건
  K.shape(aaEll(16, 10.6, 4.6, 3), 'plum', { n: 'flat', bevel: 0, lift: -.7, edge: false });   // 두건 안
  K.line(9, 8.6, 12.6, 6.4, 'gold', 4).line(23, 8.6, 19.4, 6.4, 'gold', 4);   // 두건 테
  K.shape(aaAnd(aaEll(16, 4.4, 3.4, 3.4), aaNot(aaEll(17.6, 3.6, 2.6, 2.8))), 'gold', { n: 'dome', bevel: .5, lift: .3, shine: 1, sharp: 8 });   // 초승달 걸쇠
  K.line(12.4, 5.6, 6.6, 9.6, 'gold', 3).line(19.4, 5.6, 25.4, 9.6, 'gold', 3);   // 걸쇠 끈
};
AA_DRAW.acc_rg_z01 = K => {   // 수습생 반지: 매끈한 은 가락지에 물린 작고 둥근 푸른 마나 구슬, 구슬 위로 떠오른 마나 불티
  aaRing(K, 16, 21, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 7 });   // 은 가락지
  K.shape(aaRRect(16, 15.8, 7.6, 3, 1, 0), 'silver', { n: 'cyly', bevel: .5, lift: .1 });   // 받침
  for (const x of [12.8, 19.2]) K.shape(aaPoly([[x - .8, 15.4], [x + .8, 15.4], [x + (x < 16 ? 1.8 : -1.8), 11.6]]), 'silver', { n: 'flat', tx: x < 16 ? -.4 : .4, bevel: 0, lift: .2 });   // 물림 발톱
  K.shape(aaEll(16, 11.8, 4.2, 4.2), 'sky', { n: 'dome', bevel: 1.2, lift: -.05, shine: 1, sharp: 9, tex: (x, y) => .25 - Math.hypot(x - 15, y - 10.8) * .1 });   // 마나 구슬
  K.px(14, 10, 'mist', 5).px(15, 10, 'mist', 5).px(14, 11, 'mist', 4);
  aaStar(K, 22.6, 4.8, 'sky', false); K.px(18.4, 4.6, 'sky', 4).px(12, 3.6, 'sky', 3).px(20, 1.6, 'mist', 5);   // 떠오르는 불티
};
AA_DRAW.acc_nk_001 = K => {   // 나루 부적: 삼끈에 꿴 붉은·푸른·노란 구슬 셋 (불·냉기·번개), 가운데 매단 작은 놋쇠 등불 (창 속 따뜻한 불빛)
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .65, 'linen', { lift: .05, ring: t => ((t * 34 | 0) % 2 ? -.25 : .1) });   // 삼끈
  for (const [t, m] of [[.3, 'crimson'], [.38, 'ice'], [.62, 'ice'], [.7, 'gold']]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.7, 1.7), m, { n: 'dome', bevel: .5, lift: .1, shine: .8, sharp: 7 }); }   // 구슬
  { const [x, y] = cord(.22); K.shape(aaEll(x, y + .3, 1.5, 1.5), 'crimson', { n: 'dome', bevel: .5, lift: .1, shine: .8, sharp: 7 }); const [x2, y2] = cord(.78); K.shape(aaEll(x2, y2 + .3, 1.5, 1.5), 'gold', { n: 'dome', bevel: .5, lift: .1, shine: .8, sharp: 7 }); }
  K.line(16, 12, 16, 14.6, 'brass', 3); aaRing(K, 16, 13.2, .4, [1.4, 1], [.6, .4], 'brass', { shine: 1 });   // 고리
  K.shape(aaPoly([[12, 17.4], [20, 17.4], [18.4, 14.8], [13.6, 14.8]]), 'brass', { n: 'cyly', bevel: .4, lift: .2, shine: 1, sharp: 7 });   // 등불 지붕
  K.shape(aaRRect(16, 22.4, 7.4, 9.4, 1.6, 0), 'ember', { n: 'dome', bevel: 1.2, lift: .15, tex: (x, y) => .5 - Math.hypot(x - 16, y - 22.6) * .14 });   // 불빛 창
  for (const x of [12.6, 19.4]) K.shape(aaRect(x - .7, 17.6, x + .7, 27), 'brass', { n: 'cylx', bevel: 0, lift: .1, shine: 1, sharp: 7 });   // 테두리 기둥
  K.line(16, 18, 16, 26.6, 'brass', 2);   // 가운데 살
  K.shape(aaPoly([[12, 26.6], [20, 26.6], [19, 28.8], [13, 28.8]]), 'brass', { n: 'cyly', bevel: .4, lift: 0, shine: 1, sharp: 7 });   // 받침
  K.px(15, 21, 'ember', 5).px(17, 22, 'ember', 5).px(15, 22, 'ember', 5);
};
AA_DRAW.acc_rl_z01 = K => {   // 낡은 주문서: 반쯤 펼친 누런 양피지 두루마리 (위아래 말린 끝), 빛바랜 글줄 사이에 푸르게 빛나는 룬 하나, 붉은 밀랍 봉인과 끈
  K.tube([[5.4, 9.6], [21.6, 3.4]], 2.4, 'parch', { lift: .05, ring: t => (t < .06 || t > .94 ? -.3 : 0) });   // 위 말린 끝
  K.shape(aaPoly([[6.6, 11.4], [21.8, 5.4], [26.4, 21.4], [11.2, 27.4]]), 'parch', { n: (x, y) => [-.15, -.35, .9], bevel: .6, lift: .1, tex: (x, y) => (aaHash(x, y) > .9 ? -.22 : aaHash(x + 3, y) > .94 ? .15 : 0) + (x + y > 46 ? -.12 : 0) });   // 펼친 종이
  K.tube([[10.2, 28.6], [26.6, 22.6]], 2.6, 'parch', { lift: -.05, ring: t => (t < .06 || t > .94 ? -.3 : 0) });   // 아래 말린 끝
  for (let i = 0; i < 6; i++) { const a = i * 2.6; if (i === 2) continue; K.line(9.4 + a * .38, 12.4 + a, 20.6 + a * .38, 8 + a, 'parch', 1); }   // 글줄 (빛바램)
  for (const [x, y] of [[14, 13.6], [15.6, 13]]) K.px(x, y, 'parch', 3);
  for (const [x0, y0, x1, y1] of [[13, 18, 15.6, 16.6], [15.6, 16.6, 17.6, 18.6], [17.6, 18.6, 14.6, 19.8], [15.6, 16.6, 15.8, 14.4]]) K.line(x0, y0, x1, y1, 'sky', 5);   // 빛나는 룬
  K.px(15.4, 17.8, 'mist', 5).px(18.6, 13.6, 'sky', 3).px(11.4, 15.6, 'sky', 3);
  K.tube([[24.2, 24], [26.6, 29], [25.4, 31]], .6, 'crimson', { lift: .1 }); K.tube([[24.2, 24], [21.4, 29.4], [22.6, 31.2]], .6, 'crimson', { lift: -.05 });   // 봉인 끈
  K.shape(aaEll(24.2, 23.4, 2.8, 2.6), 'crimson', { n: 'dome', bevel: .8, lift: .2, shine: .6, sharp: 6, tex: (x, y) => (Math.hypot(x - 24.2, y - 23.4) < 1.4 ? -.25 : 0) });   // 붉은 밀랍
};
// ── 마법사 · 거미·늪·고블린 구간 (늘어진 안개 뾰족 모자·안개 법의·거미 비단 장갑·안개 천 신·안개 법사 망토·물방울 반지·조개 목걸이·개구리 피리·등대 렌즈 조각) ──
const aaMistPuff = (K, pts, o = {}) => K.shape(aaOr(...pts.map(([x, y, rx, ry]) => aaEll(x, y, rx, ry))), o.mat || 'mist', { n: 'dome', bevel: .8, lift: o.lift ?? .2, edge: false, tex: (x, y) => (aaHash(x, y) > .7 ? -.25 : 0) - .1 });   // 안개 뭉치
AA_DRAW.arm_hd_z02 = K => {   // 안개 뾰족 모자: 늪 안개에 눅눅히 젖은 잿빛 풀색 펠트, 끝이 축 늘어져 아래로 처지고 거기 매단 도깨비불, 너덜한 챙, 갈대 노끈 띠, 챙 둘레로 감기는 안개
  K.shape(aaEll(15, 25, 14.4, 4.6), 'sage', { n: 'dome', bevel: 1.2, lift: .1, tex: (x, y) => aaFelt(x, y) + (y > 28 && aaHash(x | 0, 3) > .72 ? -.35 : 0) });   // 챙
  K.shape(aaAnd(aaEll(15, 25, 14.4, 4.6), aaNot(aaEll(15, 24.2, 12.8, 3.4))), 'sage', { n: 'dome', bevel: 0, lift: -.12, edge: false });
  aaCone(K, [[15, 24.6], [14.4, 17.4], [15, 11.6], [17.6, 7.4], [21.6, 6.2], [24.8, 8.4], [26.2, 12.6]], 8.2, 'sage', { cut: (x, y) => y < 23.6, pow: 1.05, tipR: .3 });   // 원뿔 (끝이 축 처짐)
  K.line(14.6, 21, 14.6, 13, 'sage', 1).line(16.6, 10, 20, 8.2, 'sage', 1);   // 처진 골
  K.shape(aaAnd(aaRect(0, 19.8, 32, 23.4), aaEll(15, 22, 8.4, 9)), 'reed', { n: 'cylx', bevel: 0, lift: .05, tex: (x, y) => ((x + y * 2) % 3 ? -.12 : .12) });   // 갈대 노끈 띠
  K.tube([[9.4, 21.6], [7.6, 16.4], [8.6, 12.6]], [.7, .4], 'reed', { lift: .3 }); K.shape(aaEll(8.4, 12, 1.1, 2), 'mud', { n: 'cyly', bevel: .3, lift: .35 });   // 꽂은 부들
  K.line(26.2, 12.6, 26.4, 15.6, 'linen', 3);   // 끈
  K.shape(aaEll(26.6, 18.6, 2.8, 2.8), 'firefly', { n: 'dome', bevel: .6, lift: .35, shine: 1, sharp: 8, tex: (x, y) => .55 - Math.hypot(x - 26, y - 18) * .2 });   // 도깨비불
  for (const [x, y, k] of [[29.6, 16.6, 4], [23.4, 21.4, 3], [29, 21.6, 3], [24.4, 15.4, 4]]) K.px(x, y, 'firefly', k);
  aaMistPuff(K, [[3.4, 27.6, 3.4, 1.6], [7.4, 28.8, 3, 1.3], [24.6, 29.2, 3.6, 1.4], [28.4, 27.6, 2.6, 1.4]]);   // 챙 둘레 안개
};
const aaRobeZ = (K, mat, trim, o = {}) => {   // 마법사 법의 (아이콘 공통): 몸·종 소매·깃·앞섶·단 테, 허리 끈
  const body = aaPoly([[10, 3.6], [13.2, 3], [16, 6], [18.8, 3], [22, 3.6], [24.4, 8], [25.4, 18], [26.8, 29.6], [27.6, 31.4], [4.4, 31.4], [5.2, 29.6], [6.6, 18], [7.6, 8]]);
  K.shape(body, mat, { n: 'cylx', bevel: 1.2, lift: .05, tex: (x, y) => aaFelt(x, y) + (y > 20 ? Math.sin(x * 1.25) * .16 : 0) });
  for (const s of [-1, 1]) { const X = x => 16 + s * x;
    K.shape(aaPoly([[X(7.6), 4.6], [X(10.6), 5], [X(13.6), 11], [X(15.6), 19.4], [X(14.6), 21.4], [X(10.4), 21], [X(8.4), 18.6], [X(8), 11]]), mat, { n: 'cylx', bevel: 1.2, lift: s > 0 ? -.14 : .04, tex: aaFold(1.4, s) });
    K.shape(aaPoly([[X(9.4), 19.4], [X(15.2), 19.6], [X(14.6), 21.4], [X(10.4), 21]]), trim, { n: 'flat', ty: .2, bevel: 0, lift: .05 });
    K.shape(aaPoly([[X(10.6), 18], [X(14.2), 18.2], [X(13.8), 19.4], [X(10.6), 19.2]]), 'dark', { n: 'flat', bevel: 0, edge: false }); }
  K.shape(aaPoly([[13.2, 3], [16, 6], [18.8, 3], [19.6, 4.2], [16, 9.6], [12.4, 4.2]]), trim, { n: 'flat', ty: -.3, bevel: 0, lift: .1 });
  K.shape(aaPoly([[14.4, 4.4], [17.6, 4.4], [16, 7.6]]), o.under || 'linen', { n: 'flat', bevel: 0, lift: -.2 });
  K.shape(aaRect(15.2, 9, 16.8, 31.2), trim, { n: 'cylx', bevel: 0, lift: -.05 });
  K.shape(aaAnd(body, aaRect(0, 29.4, 32, 32)), trim, { n: 'flat', ty: .2, bevel: 0, lift: .05 });
  K.shape(aaRect(7, 17.2, 25, 18.8), o.belt || 'linen', { n: 'cyly', bevel: 0, lift: .1, tex: (x, y) => ((x + y) % 2 ? -.18 : .06) });
  return body;
};
AA_DRAW.arm_ch_z02 = K => {   // 안개 법의: 잿빛 풀색 법의, 은빛 띤 안개 빛 테, 갈대 노끈 허리띠에 매단 도깨비불 유리병, 발치에 감겨 도는 안개
  aaRobeZ(K, 'sage', 'mist', { belt: 'reed' });
  K.line(11.6, 18.8, 11, 21.4, 'linen', 3); K.shape(aaRRect(11, 23.6, 3.6, 4.4, 1.2, 0), 'mist', { n: 'dome', bevel: .8, lift: .2, shine: 1, sharp: 8 }); K.shape(aaRect(10, 20.8, 12, 21.8), 'wool', { n: 'cyly', bevel: 0, lift: .3 });   // 유리병
  K.shape(aaEll(11, 24.2, 1.2, 1.2), 'firefly', { n: 'dome', bevel: 0, lift: .5, shine: 1, sharp: 6 });
  for (const [x, y] of [[20.4, 10.6], [9.4, 12.6], [21.6, 24.4]]) { K.px(x, y, 'mist', 3).px(x + 1, y, 'mist', 4).px(x + 2, y + 1, 'mist', 3); }   // 안개 무늬
  aaMistPuff(K, [[4.4, 29.4, 4, 2], [11, 30.6, 4.6, 1.6], [19.4, 30.4, 4, 1.8], [26.6, 29, 4, 2.2], [29.4, 26.4, 2.2, 1.4]]);   // 발치 안개
};
AA_DRAW.arm_gl_z02 = K => {   // 거미 비단 장갑: 거미줄 비단을 짜 지은 은빛 장갑, 손등에 거미줄 무늬, 레이스 소맷부리, 검지 끝에서 실을 타고 내려온 작은 거미
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'silver', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'silver', { lift: -.08 });
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'silver', { n: 'dome', bevel: 1.4, lift: -.02 });
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 27.4], [8, 27.6]]), 'silver', { n: 'cylx', bevel: 1, lift: -.08 });
  const cx = 14.2, cy = 16.4;   // 손등 거미줄
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .3; K.line(cx, cy, cx + Math.cos(a) * 5.2, cy + Math.sin(a) * 4, 'jet', 4); }
  for (const r of [1.8, 3.4]) for (let i = 0; i < 6; i++) { const a0 = i / 6 * 6.283 + .3, a1 = a0 + 1.047; K.line(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r * .76, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * .76, 'jet', 4); }
  K.px(cx, cy, 'snow', 5);
  K.shape(aaPoly([[6.4, 26.4], [22.4, 26.2], [24, 31.4], [4.8, 31.6]]), 'silver', { n: 'cylx', bevel: .8, lift: .1, tex: (x, y) => ((x + y) % 3 === 0 ? -.4 : (x - y) % 3 === 0 ? -.25 : .1) });   // 레이스 소맷부리
  for (let x = 5.6; x < 24; x += 2.4) K.shape(aaEll(x, 31.4, 1.2, .9), 'silver', { n: 'dome', bevel: 0, lift: .2 });   // 물결 테
  K.line(12.4, 2.6, 24.4, 3, 'snow', 3).line(24.4, 3, 25.6, 10.8, 'snow', 4);   // 거미줄 실
  K.shape(aaEll(25.6, 13.2, 2, 2.4), 'jet', { n: 'dome', bevel: .6, lift: .3, shine: 1, sharp: 7 }); K.shape(aaEll(25.6, 11, 1.3, 1.1), 'jet', { n: 'dome', bevel: .4, lift: .3 });   // 거미 몸·머리
  for (const s of [-1, 1]) for (const [a, b] of [[[1.4, -.6], [3, -2]], [[1.6, .4], [3.4, .2]], [[1.6, 1.2], [3.2, 3]], [[1.2, 2], [2.4, 4.4]]]) K.line(25.6 + s * a[0], 12.6 + a[1], 25.6 + s * b[0], 12.6 + b[1], 'silver', 2);   // 다리
  K.px(25.6, 13.6, 'crimson', 4).px(25.6, 14.4, 'crimson', 3);   // 붉은 점
};
AA_DRAW.arm_bt_z02 = K => {   // 안개 천 신 (두 짝): 잿빛 풀색 천 신, 끝이 살짝 말리고 안개 유리 구슬, 발목을 감은 갈대 노끈, 밑창 둘레로 피어오르는 안개
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'sage', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });
    K.tube([[X(22), Y(14.6)], [X(23.8), Y(12.6)], [X(23.4), Y(10.6)], [X(21.8), Y(10.4)]], t => 1.3 - t * .6, 'sage', { lift: lift + .05 });
    K.shape(aaEll(X(21.4), Y(11.2), 1.4, 1.4), 'mist', { n: 'dome', bevel: .4, lift: lift + .3, shine: 1, sharp: 8 });
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'mud', { n: 'flat', ty: .3, bevel: 0, lift });
    K.shape(aaPoly([[X(2.8), Y(8)], [X(11.2), Y(7.6)], [X(11), Y(11.2)], [X(3.2), Y(11.6)]]), 'sage', { n: 'cylx', bevel: 1, lift: lift + .2, tex: aaFold(1.6) });
    for (const k of [0, 1.6]) K.line(X(3), Y(9 + k), X(11.2), Y(8.4 + k), 'reed', 4);   // 갈대 노끈
  };
  one(6.4, -2.6, -.22); one(-.6, 9.6, 0);
  aaMistPuff(K, [[3.4, 29.6, 3.4, 1.8], [9.6, 30.4, 3.6, 1.4], [17.4, 30, 3.4, 1.6], [24.6, 22.2, 3.4, 1.5], [29.2, 19.8, 2.4, 1.4]]);
};
AA_DRAW.arm_ck_z02 = K => {   // 안개 법사 망토: 잿빛 풀색 망토 (등 뒤에서), 아래로 갈수록 안개로 풀려 흩어지는 단, 굽이치는 안개 무늬, 내린 두건, 안개 유리 걸쇠
  const cape = aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 30.4], [3.4, 30.4], [4, 27], [6.2, 12]]);
  K.shape(aaAnd(cape, (x, y) => y < 24 || aaHash(x | 0, y | 0) > (y - 24) / 7), 'sage', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.4 : .5) + aaFelt(x, y) * .6 });   // 망토 (아래가 흩어짐)
  for (const [x0, y0, a] of [[8, 16, 1], [17, 19, -1], [11, 23.4, 1], [20.4, 12.6, 1]]) for (let i = 0; i < 6; i++) K.px(x0 + i, y0 + Math.sin(i * .9) * 1.2 * a, 'mist', i % 3 ? 3 : 4);   // 안개 무늬
  aaMistPuff(K, [[5, 28.4, 3.4, 2], [12.4, 30, 4, 1.8], [20, 29.6, 4.2, 2], [26.6, 28, 3.4, 2.2]], { lift: .1 });
  K.shape(aaOr(aaEll(16, 9.6, 7.6, 5.2), aaEll(16, 13.4, 4.4, 4.2)), 'sage', { n: 'dome', bevel: 1.2, lift: .12, tex: aaFelt });   // 내린 두건
  K.shape(aaEll(16, 10.6, 4.6, 3), 'sage', { n: 'flat', bevel: 0, lift: -.7, edge: false });
  K.shape(aaEll(16, 4.6, 2.4, 2.4), 'mist', { n: 'dome', bevel: .5, lift: .3, shine: 1, sharp: 8 });   // 안개 유리 걸쇠
  K.line(13.6, 5.4, 7, 9.4, 'reed', 3).line(18.4, 5.4, 25, 9.4, 'reed', 3);
};
AA_DRAW.acc_rg_n03 = K => {   // 물방울 반지: 은 가락지에 위로 솟은 맑은 물방울 보석, 보석 끝에서 맺혀 떨어지는 작은 물방울과 물결
  aaRing(K, 16, 22, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 17, 6.4, 2.6, 1, 0), 'silver', { n: 'cyly', bevel: .5, lift: .1 });
  K.shape(aaOr(aaEll(16, 12.6, 4, 4), aaPoly([[12.6, 11], [19.4, 11], [16, 2.8]])), 'ice', { n: 'dome', bevel: 1.2, lift: -.05, shine: 1, sharp: 9, tex: (x, y) => .3 - Math.hypot(x - 15, y - 11) * .08 });   // 물방울 보석
  K.px(14.4, 10, 'snow', 5).px(14.4, 11, 'snow', 4).px(15.2, 8.4, 'snow', 4);
  K.shape(aaEll(24.6, 6.4, 1.3, 1.6), 'ice', { n: 'dome', bevel: .3, lift: .2, shine: 1, sharp: 7 }); K.px(24.6, 4.4, 'ice', 3);   // 떨어지는 물방울
  K.line(20.4, 30.4, 27.6, 30.4, 'ice', 3).line(22, 29.4, 26, 29.4, 'ice', 4);   // 물결
};
AA_DRAW.acc_nk_n03 = K => {   // 조개 목걸이: 갈대 노끈에 꿴 작은 소라·조개 구슬, 가운데 큰 가리비 조개와 그 위 흰 진주
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .6, 'reed', { lift: .05, ring: t => ((t * 34 | 0) % 2 ? -.25 : .1) });
  for (const t of [.24, .34, .66, .76]) { const [x, y] = cord(t); K.shape(aaPoly([[x - 1.3, y - .6], [x + 1.3, y - .6], [x, y + 2.6]]), 'conch', { n: 'dome', bevel: .4, lift: .1, shine: .6, sharp: 6 }); }   // 작은 소라
  const hx = 16, hy = 28, rim = a => 12.4 + Math.cos(a * 22) * .7;   // 가리비 (돌쩌귀가 아래, 부챗살이 위로)
  const fan = (x, y) => { const a = Math.atan2(x - hx, hy - y); return Math.abs(a) < 1.05 && Math.hypot(x - hx, y - hy) < rim(a) && y < hy; };
  K.line(16, 12, 16, 16, 'reed', 4); K.shape(aaEll(16, 15.8, 1.2, 1.2), 'reed', { n: 'dome', bevel: .3, lift: .2 });   // 고리
  K.shape(fan, 'conch', { n: 'dome', bevel: 1, lift: .1, tex: (x, y) => (Math.cos(Math.atan2(x - hx, hy - y) * 9.5) > .35 ? .3 : -.25) });   // 부챗살 골
  for (let i = -4; i <= 4; i++) { const a = i / 4.5 * .98; K.line(hx + Math.sin(a) * 2.4, hy - Math.cos(a) * 2.4, hx + Math.sin(a) * 11.4, hy - Math.cos(a) * 11.4, 'conch', 1); }   // 골 사이 그늘
  K.shape(aaPoly([[hx - 4.6, hy + 1.4], [hx + 4.6, hy + 1.4], [hx + 3, hy - 2.2], [hx - 3, hy - 2.2]]), 'conch', { n: 'cyly', bevel: .4, lift: .2 });   // 돌쩌귀 귀
  K.shape(aaEll(hx, hy - 6.4, 2.4, 2.4), 'snow', { n: 'dome', bevel: .8, lift: .5, shine: 1, sharp: 9 });   // 진주
  K.px(hx - .8, hy - 7.2, 'snow', 5).px(hx + 1.4, hy - 5, 'ice', 3);
};
AA_DRAW.acc_rl_n03 = K => {   // 개구리 피리: 늪 진흙을 구워 만든 개구리 모양 오카리나 (불룩한 눈·넓은 입·등의 구멍), 노끈 고리, 위로 떠오르는 음표
  K.shape(aaOr(aaEll(15, 19.4, 10.4, 8), aaEll(9.4, 13.4, 2.8, 2.8), aaEll(18, 12.6, 2.8, 2.8)), 'toad', { n: 'dome', bevel: 1.6, lift: .05, tex: (x, y) => (aaHash(x | 0, y | 0) > .86 ? -.3 : 0) });   // 몸·눈두덩
  for (const [x, y] of [[9.4, 13.2], [18, 12.4]]) { K.shape(aaEll(x, y, 1.5, 1.5), 'amber', { n: 'dome', bevel: .3, lift: .5, shine: 1, sharp: 8 }); K.px(x, y, 'dark', 1); }   // 눈
  K.line(6.6, 18.6, 13, 20.4, 'mud', 1).line(13, 20.4, 18.4, 19.4, 'mud', 1);   // 넓은 입
  K.shape(aaRRect(26.4, 20.6, 4.4, 3.4, 1, 0), 'toad', { n: 'cylx', bevel: .6, lift: -.05 }); K.px(28.2, 20.6, 'dark', 1);   // 부는 구멍
  for (const [x, y] of [[13, 23.4], [16.4, 24], [19.8, 23.2], [16.6, 20.6]]) { K.shape(aaEll(x, y, .9, .9), 'dark', { n: 'flat', bevel: 0, edge: false }); }   // 손가락 구멍
  for (const [x, y] of [[8, 25], [22.6, 16], [11.6, 17.4]]) K.px(x, y, 'toad', 5);   // 반점
  K.tube([[9.4, 11], [11.6, 5.6], [14.4, 9.6]], .55, 'reed', { lift: .1 });   // 노끈
  for (const [x, y, h] of [[21.4, 10.4, 6.4], [27, 8.6, 6.4]]) { K.shape(aaRRect(x, y, 3, 2.2, 1, -.4), 'firefly', { n: 'dome', bevel: 0, lift: .4 }); K.line(x + 1.2, y - .4, x + 1.2, y - h, 'firefly', 4); }
  K.line(22.6, 4, 28.2, 2.2, 'firefly', 4).line(22.6, 5, 28.2, 3.2, 'firefly', 4);   // 음표 (♫)
};
AA_DRAW.acc_rl_003 = K => {   // 등대 렌즈 조각: 가라앉은 등대의 두꺼운 렌즈가 깨진 조각 (동심 홈이 파인 유리), 한쪽에 남은 녹슨 놋쇠 테, 안에서 새어 나와 뻗는 빛살
  for (const [x1, y1] of [[2, 4], [9, 1], [1, 13]]) K.line(13, 14, x1, y1, 'snow', 3);   // 빛살
  const shard = aaPoly([[8.6, 8.4], [20.4, 5.4], [27.4, 14.4], [24.4, 27.4], [11.6, 28.6], [6.4, 19]]);
  K.shape(shard, 'ice', { n: 'dome', bevel: 1.4, lift: .05, shine: 1, sharp: 9, tex: (x, y) => { const d = Math.hypot(x - 29, y - 30) % 4.2; return (d < 1.1 ? -.55 : d > 3.3 ? .4 : 0) + .1; } });   // 동심 홈 렌즈
  K.shape(aaAnd(shard, aaNot(aaEll(29, 30, 21.6, 21.6))), 'brass', { n: 'cylx', bevel: .6, lift: .2, shine: 1, sharp: 7, tex: (x, y) => (aaHash(x | 0, y | 0) > .8 ? -.35 : 0) });   // 놋쇠 테
  K.line(8.6, 8.4, 20.4, 5.4, 'snow', 5);   // 깨진 모서리 빛
  K.shape(aaEll(15, 15.6, 2.4, 2.4), 'snow', { n: 'dome', bevel: 0, lift: .6 }); aaStar(K, 15, 15.6, 'snow', true);   // 속 빛
};
// ── 마법사 · 협곡·모래·해적 구간 (별점술사 모자·붉은 천 두루마기·모래 비단 장갑·모래 천 신·별점술사 망토·불씨 반지·재 막이 목걸이·모래 별점판) ──
AA_DRAW.arm_hd_z03 = K => {   // 별점술사 모자: 밤하늘 빛 높은 원뿔 (끝이 살짝 굽음), 금빛 띠에 해·달 표식, 원뿔을 비스듬히 두른 놋쇠 궤도 고리와 그 위 작은 별, 원뿔에 박힌 금빛 별들
  K.shape(aaEll(16, 25.4, 14.6, 4.4), 'night', { n: 'dome', bevel: 1.2, lift: .1, tex: aaFelt });
  K.shape(aaAnd(aaEll(16, 25.4, 14.6, 4.4), aaNot(aaEll(16, 24.6, 13, 3.2))), 'night', { n: 'dome', bevel: 0, lift: -.12, edge: false });
  K.line(2.4, 26.4, 29.6, 26.4, 'gold', 3);   // 챙 테
  const ring = (x, y) => { const d = ((x - 16) / 11.4) ** 2 + ((y - 14.6 + (x - 16) * .22) / 3.4) ** 2; return d < 1 && d > .62; };
  K.shape(aaAnd(ring, (x, y) => y + (x - 16) * .22 > 14.6), 'brass', { n: 'cyly', bevel: 0, lift: .1, shine: 1, sharp: 7 });   // 고리 뒤쪽 (원뿔 뒤로 감)
  aaCone(K, [[16, 24.8], [15.8, 16], [16.6, 8.4], [18.6, 3.4], [21.4, 1.6]], 8.2, 'night', { cut: (x, y) => y < 23.8, pow: 1.1, tipR: .3 });
  for (const [x, y, big] of [[14, 18.6, 0], [17.6, 12.4, 1], [15.4, 8.6, 0], [18.8, 5, 0]]) aaStar(K, x, y, 'gold', !!big);   // 원뿔 별
  K.shape(aaAnd(aaRect(0, 20.4, 32, 23.8), aaEll(16, 22.4, 8.6, 9)), 'gold', { n: 'cylx', bevel: 0, lift: .05 });   // 금빛 띠
  K.shape(aaEll(16, 22.2, 1.8, 1.8), 'ember', { n: 'dome', bevel: .3, lift: .4, shine: 1, sharp: 7 }); K.shape(aaAnd(aaEll(11.4, 22.2, 1.6, 1.6), aaNot(aaEll(12.2, 21.6, 1.3, 1.3))), 'snow', { n: 'flat', bevel: 0, lift: .3 });   // 해·달 표식
  K.shape(aaAnd(ring, (x, y) => y + (x - 16) * .22 <= 14.6), 'brass', { n: 'cyly', bevel: 0, lift: .25, shine: 1, sharp: 7 });   // 고리 앞쪽
  K.shape(aaEll(26.4, 13.6, 1.7, 1.7), 'sky', { n: 'dome', bevel: .3, lift: .5, shine: 1, sharp: 8 });   // 고리 위 작은 별(행성)
};
AA_DRAW.arm_ch_003 = K => {   // 붉은 천 두루마기: 붉은 두루마기 (모래빛 앞섶·단 테), 목에 감아 한 자락 늘어뜨린 모래빛 목도리, 불똥에 그을려 검게 탄 단과 그 위 잿불
  const body = aaRobeZ(K, 'crimson', 'sand', { belt: 'sand', under: 'sand' });
  K.shape(aaAnd(body, (x, y) => y > 27.4 + Math.sin(x * 1.7) * 1.2 + (aaHash(x | 0, 9) - .5) * 1.4), 'ash', { n: 'flat', ty: .2, bevel: 0, lift: -.1, tex: (x, y) => (aaHash(x | 0, y | 0) > .7 ? -.3 : 0) });   // 그을린 단
  for (const [x, y, k] of [[7.6, 29.4, 4], [12, 30.6, 5], [19.4, 29.2, 4], [24.6, 30.4, 5], [22, 31, 3], [9.4, 28.2, 3]]) K.px(x, y, 'lava', k);   // 잿불
  K.px(14, 26, 'lava', 4).px(21, 24.6, 'lava', 3);   // 튀어 오른 불티
  K.tube([[9.6, 4.6], [13, 7.4], [16, 8], [19, 7.4], [22.4, 4.6]], 1.9, 'sand', { lift: .3, ring: t => ((t * 16 | 0) % 2 ? -.15 : .05) });   // 목도리
  K.tube([[20.4, 7.2], [22.4, 11.4], [21.6, 16], [23, 19.6]], [1.7, 1.3], 'sand', { lift: .35, tex: aaFold(1.6) }); K.line(21.4, 19.8, 24.4, 20.8, 'sand', 2);   // 늘어진 자락 (술)
};
AA_DRAW.arm_gl_z03 = K => {   // 모래 비단 장갑: 모래빛 얇은 비단 장갑, 손목에 겹겹이 낀 금 팔찌 셋, 손끝에서 흘러내리는 고운 모래
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'sand', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'sand', { lift: -.08 });
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'sand', { n: 'dome', bevel: 1.4, lift: -.02, tex: (x, y) => (y % 4 === 0 ? -.1 : 0) });
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 31.4], [8, 31.6]]), 'sand', { n: 'cylx', bevel: 1, lift: -.08, tex: aaFold(1.2) });
  for (const y of [22.4, 25.4, 28.4]) K.shape(aaRRect(14.6, y, 14.4 + (y - 22) * .2, 2.2, 1, -.03), 'gold', { n: 'cyly', bevel: .3, lift: .2, shine: 1, sharp: 8 });   // 금 팔찌
  K.px(14.6, 25.4, 'crimson', 5).px(14.6, 22.4, 'sky', 4);   // 박힌 알
  for (const [x, y, k] of [[20.4, 6.4, 5], [21, 8.6, 4], [20.6, 10.6, 4], [21.4, 12.8, 3], [20.8, 15, 3], [21.6, 17.4, 2], [22.4, 9.6, 3]]) K.px(x, y, 'sand', k);   // 흘러내리는 모래
};
AA_DRAW.arm_bt_z03 = K => {   // 모래 천 신 (두 짝): 붉은 구릿빛 천 신, 끝이 높이 말려 올라간 금빛 코, 발목의 금 발찌와 작은 방울, 밑에 이는 모래 회오리
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'copper', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });
    K.tube([[X(22), Y(14.6)], [X(24.4), Y(12.4)], [X(24.4), Y(10)], [X(22.6), Y(9.2)], [X(21.6), Y(10.4)]], t => 1.4 - t * .6, 'gold', { lift: lift + .1 }); K.shape(aaEll(X(21.8), Y(11.2), 1.2, 1.2), 'gold', { n: 'dome', bevel: .3, lift: lift + .4, shine: 1, sharp: 8 });   // 금빛 말린 코
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'dleather', { n: 'flat', ty: .3, bevel: 0, lift });
    K.shape(aaPoly([[X(2.8), Y(8)], [X(11.2), Y(7.6)], [X(11), Y(11.2)], [X(3.2), Y(11.6)]]), 'copper', { n: 'cylx', bevel: 1, lift: lift + .2, tex: aaFold(1.6) });
    K.line(X(2.8), Y(10.6), X(11.2), Y(10.2), 'gold', 4).line(X(2.8), Y(11.4), X(11.2), Y(11), 'gold', 2);   // 금 발찌
    K.shape(aaEll(X(7), Y(13), 1.2, 1.2), 'gold', { n: 'dome', bevel: .3, lift: lift + .4, shine: 1, sharp: 8 });   // 방울
    for (let x = 13; x < 21; x += 2.6) K.px(X(x), Y(15.2), 'gold', 4);
  };
  one(6.4, -2.6, -.22); one(-.6, 9.6, 0);
  for (let i = 0; i < 9; i++) { const a = i * .9, r = 1 + i * .5; K.px(26 + Math.cos(a) * r, 30 - i * 1.1 + Math.sin(a) * r * .3, 'sand', i % 2 ? 3 : 5); }   // 모래 회오리
};
AA_DRAW.arm_ck_z03 = K => {   // 별점술사 망토: 밤하늘 빛 망토 (등 뒤에서), 금실로 수놓아 이은 별자리, 빳빳이 세운 깃, 금 테
  const cape = aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 30.4], [3.4, 30.4], [4, 27], [6.2, 12]]);
  K.shape(cape, 'night', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.4 : .5) + aaFelt(x, y) * .5 });
  K.shape(aaAnd(cape, aaRect(0, 28.6, 32, 32)), 'gold', { n: 'flat', ty: .2, bevel: 0, lift: .05 });
  const S1 = [[8, 14], [11.4, 16.6], [14.6, 15.4], [17, 18.6], [16, 22.6], [20.4, 24], [22.4, 20.6]], S2 = [[20.6, 11.6], [23.6, 14.4], [22, 16.6]], S3 = [[7.4, 22.6], [10, 25.6], [7.6, 27.4]];
  for (const S of [S1, S2, S3]) { for (let i = 0; i < S.length - 1; i++) K.line(S[i][0], S[i][1], S[i + 1][0], S[i + 1][1], 'gold', 1); S.forEach(([x, y], i) => aaStar(K, x, y, i % 3 ? 'gold' : 'snow', i === 0)); }   // 별자리
  K.shape(aaPoly([[8.6, 8.4], [23.4, 8.4], [24.6, 2.6], [16, 4.6], [7.4, 2.6]]), 'night', { n: 'cyly', bevel: 1, lift: .2, tex: aaFelt });   // 세운 깃
  K.line(7.4, 2.6, 16, 4.6, 'gold', 4).line(16, 4.6, 24.6, 2.6, 'gold', 4);
  K.shape(aaPoly([[10, 6.4], [22, 6.4], [22.4, 8.2], [9.6, 8.2]]), 'night', { n: 'flat', bevel: 0, lift: -.6, edge: false });   // 깃 안
};
AA_DRAW.acc_rg_004 = K => {   // 불씨 반지: 구릿빛 가락지에 물린 잿불 보석, 보석 위로 꺼지지 않고 일렁이는 작은 불꽃
  aaRing(K, 16, 22.4, 2.4, [9, 5.2], [7.2, 3.6], 'copper', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 17.4, 7, 2.8, 1, 0), 'copper', { n: 'cyly', bevel: .5, lift: .1 });
  K.shape(aaEll(16, 14.6, 3.6, 3), 'lava', { n: 'dome', bevel: 1, lift: .1, shine: 1, sharp: 8, tex: (x, y) => .3 - Math.hypot(x - 15.4, y - 14) * .12 });   // 잿불 보석
  K.shape(aaPoly([[12.6, 12.4], [19.4, 12.4], [18.4, 7], [16.6, 9], [16, 2.6], [14.8, 8.4], [13.2, 6.8]]), 'lava', { n: 'flat', bevel: 0, lift: .2, tex: (x, y) => (y < 7 ? .5 : y < 10 ? .25 : 0) });   // 불꽃
  K.shape(aaPoly([[14.6, 12.4], [17.4, 12.4], [16.6, 9.4], [16, 7.4], [15.4, 9.4]]), 'ember', { n: 'flat', bevel: 0, lift: .5 });
  K.px(21, 4.6, 'lava', 4).px(11, 6, 'lava', 3);
};
AA_DRAW.acc_nk_002 = K => {   // 재 막이 목걸이: 검은 끈에 하얗게 식은 재 구슬을 꿰고, 가운데 금이 간 검은 돌 속에 아직 잿불이 숨 쉬는 펜던트
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .55, 'jet', { lift: .05 });
  for (const t of [.2, .28, .36, .44, .56, .64, .72, .8]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.5, 1.5), 'ash', { n: 'dome', bevel: .5, lift: .15, tex: (X, Y) => (aaHash(X | 0, Y | 0) > .7 ? .3 : 0) + .2 }); }   // 재 구슬
  K.line(16, 12, 16, 14.4, 'jet', 4);
  K.shape(aaPoly([[16, 14], [21.4, 17.6], [21, 24.4], [16, 28.4], [11, 24.4], [10.6, 17.6]]), 'basalt', { n: 'dome', bevel: 1.2, lift: .1, shine: .5, sharp: 6 });   // 검은 돌
  for (const [x0, y0, x1, y1] of [[16, 15.6, 14.6, 19.6], [14.6, 19.6, 17, 22.4], [17, 22.4, 15.6, 26.4], [14.6, 19.6, 12.4, 21], [17, 22.4, 19.6, 21.4]]) K.line(x0, y0, x1, y1, 'lava', 4);   // 잿불 금
  K.px(15.8, 21, 'ember', 5);
};
AA_DRAW.acc_rl_z03 = K => {   // 모래 별점판: 놋쇠 별점판 (둥근 판·눈금 테·밤하늘 판에 새긴 별, 가리키는 바늘·위 고리), 판 위로 떠오른 별빛
  K.shape(aaEll(16, 18, 12, 12), 'brass', { n: 'dome', bevel: 1.2, lift: .05, shine: 1, sharp: 7 });   // 테
  K.shape(aaEll(16, 18, 9.6, 9.6), 'night', { n: 'dome', bevel: .8, lift: -.1, tex: (x, y) => (aaHash(x | 0, y | 0) > .93 ? .6 : 0) });   // 밤하늘 판
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; K.px(16 + Math.cos(a) * 10.8, 18 + Math.sin(a) * 10.8, 'brass', i % 6 ? 1 : 5); }   // 눈금
  K.shape(aaAnd(aaEll(16, 18, 7.4, 7.4), aaNot(aaEll(16, 18, 6.4, 6.4))), 'gold', { n: 'flat', bevel: 0, lift: .2 });   // 안쪽 고리
  K.shape(aaAnd(aaEll(18.4, 15.6, 5.2, 5.2), aaNot(aaEll(18.4, 15.6, 4.4, 4.4))), 'gold', { n: 'flat', bevel: 0, lift: .25 });   // 엇갈린 고리
  K.line(9, 24.6, 23.6, 11.6, 'gold', 4); K.shape(aaPoly([[23.6, 11.6], [21, 12], [22.8, 13.8]]), 'gold', { n: 'flat', bevel: 0, lift: .4 });   // 바늘
  K.shape(aaEll(16, 18, 1.4, 1.4), 'brass', { n: 'dome', bevel: .3, lift: .5, shine: 1, sharp: 8 });
  aaRing(K, 16, 4.6, .6, [2.4, 1.6], [1.2, .8], 'brass', { shine: 1 });   // 위 고리
  for (const [x, y, k] of [[12.4, 14.4, 5], [20, 21.6, 5], [13.4, 22, 4], [19, 13.6, 4]]) K.px(x, y, 'snow', k);   // 판의 별
  aaStar(K, 26.6, 5.4, 'gold', true); K.px(5, 6.4, 'gold', 4).px(28.4, 26, 'gold', 3);   // 떠오른 별빛
};
// ── 마법사 · 성채·서리 구간 (서리 뾰족 모자·서리 법의·서리 비단 장갑·서리 천 신·서리 법사 망토·얼음 눈 반지·서리 결정 반지·서리 이빨 목걸이·성채 마법서 조각) ──
const aaFlake = (K, x, y, r, m, k = 5) => { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a) * r, s = Math.sin(a) * r; K.line(x - c, y - s, x + c, y + s, m, k); } K.px(x, y, m, 5); };   // 눈송이 (여섯 갈래)
const aaIcicle = (K, x, y, len, w = 1) => K.shape(aaPoly([[x - w, y], [x + w, y], [x + .2, y + len]]), 'ice', { n: 'dome', bevel: .3, lift: .25, shine: 1, sharp: 8 });   // 고드름
AA_DRAW.arm_hd_z04 = K => {   // 서리 뾰족 모자: 서릿빛 푸른 펠트 원뿔 (끝이 옆으로 굽음), 흰 털 띠, 챙에 매달린 고드름, 띠의 눈송이 핀, 끝에 맺힌 얼음 결정
  K.shape(aaEll(16, 25.4, 14.6, 4.4), 'frost', { n: 'dome', bevel: 1.2, lift: .1, tex: aaFelt });
  K.shape(aaAnd(aaEll(16, 25.4, 14.6, 4.4), aaNot(aaEll(16, 24.6, 13, 3.2))), 'frost', { n: 'dome', bevel: 0, lift: -.12, edge: false });
  aaCone(K, [[16, 24.6], [15.6, 16.6], [16.4, 10], [18.6, 5.4], [22, 3.6], [24.6, 5]], 8.2, 'frost', { cut: (x, y) => y < 23.6, pow: 1.05, tipR: .3 });
  K.px(15, 12, 'snow', 4).px(17.4, 8, 'snow', 4).px(13.4, 17, 'snow', 3);   // 서리 앉은 결
  K.shape(aaAnd(aaRect(0, 19.2, 32, 24.2), aaEll(16, 22, 9.2, 9.6)), 'snow', { n: 'cylx', bevel: .8, lift: .15, tex: (x, y) => (aaHash(x | 0, y | 0) > .6 ? .22 : -.12) });   // 흰 털 띠
  aaFlake(K, 12.2, 21.8, 2, 'ice', 5);
  for (const [x, l] of [[4.2, 3.4], [7.4, 4.6], [10.4, 2.8], [21.6, 3.2], [24.8, 4.8], [27.8, 3]]) aaIcicle(K, x, 27.4, l, .9);   // 고드름
  K.shape(aaPoly([[24.6, 4], [26.4, 6.4], [24.6, 9.4], [22.8, 6.4]]), 'ice', { n: 'dome', bevel: .4, lift: .45, shine: 1, sharp: 9 });   // 얼음 결정
  K.px(24.2, 5.6, 'snow', 5).px(28.4, 4.4, 'ice', 4).px(21, 9.4, 'ice', 3);
};
AA_DRAW.arm_ch_z04 = K => {   // 서리 법의: 서릿빛 푸른 법의, 흰 털 목도리깃, 흰 테, 수놓은 눈송이, 단에 맺힌 고드름
  aaRobeZ(K, 'frost', 'snow', { belt: 'silver', under: 'snow' });
  for (const [x, y] of [[10.6, 12], [21.4, 13.4], [9.4, 24], [22.6, 24.6]]) aaFlake(K, x, y, 1.6, 'snow', 4);
  K.tube([[8, 5], [12, 8.6], [16, 9.6], [20, 8.6], [24, 5]], 2.4, 'snow', { lift: .3, tex: (x, y) => (aaHash(x | 0, y | 0) > .55 ? .2 : -.15) });   // 털 목도리깃
  for (const [x, l] of [[6.6, 2.4], [9.6, 1.6], [12.6, 2.2], [19.6, 1.8], [22.6, 2.4], [25.4, 1.6]]) aaIcicle(K, x, 30.6, l, .8);
};
AA_DRAW.arm_gl_z04 = K => {   // 서리 비단 장갑: 하얀 비단 장갑, 흰 털 소맷부리, 손등에 박힌 얼음 결정, 손끝에서 피어오르는 찬 김
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'snow', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'snow', { lift: -.08 });
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'snow', { n: 'dome', bevel: 1.4, lift: -.02 });
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 27.4], [8, 27.6]]), 'snow', { n: 'cylx', bevel: 1, lift: -.08 });
  K.shape(aaOr(aaEll(15, 29, 9.6, 3.2), aaEll(10, 28, 3, 2.4), aaEll(20, 28, 3, 2.4)), 'snow', { n: 'dome', bevel: .8, lift: .15, tex: (x, y) => (aaHash(x | 0, y | 0) > .55 ? .25 : -.15) });   // 털 소맷부리
  K.shape(aaPoly([[14.2, 13.2], [16.6, 15.6], [14.2, 19.6], [11.8, 15.6]]), 'ice', { n: 'dome', bevel: .5, lift: .4, shine: 1, sharp: 9 });   // 얼음 결정
  K.px(13.6, 15, 'snow', 5);
  for (const [x, y, k] of [[12.4, 1, 4], [11.6, .2, 3], [16.2, 1.2, 4], [17, .2, 3], [20.6, 3.6, 3], [21.4, 2.6, 2], [8.6, 3.4, 3]]) K.px(x, y, k > 3 ? 'snow' : 'ice', k);   // 찬 김
  for (const [x, y] of [[13.4, 23.4], [16.4, 25]]) aaFlake(K, x, y, 1.2, 'ice', 3);   // 수놓은 눈송이
};
AA_DRAW.arm_bt_z04 = K => {   // 서리 천 신 (두 짝): 서릿빛 푸른 천 신, 흰 털 발목, 위로 말린 코끝에 매단 얼음 결정, 옆에 수놓은 눈송이, 밑창에 맺힌 서리
  const fur = (x, y) => (aaHash(x | 0, y | 0) > .55 ? .25 : -.15);
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'frost', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });
    K.tube([[X(22), Y(14.6)], [X(24.2), Y(12.6)], [X(24.2), Y(10.4)], [X(22.6), Y(9.6)], [X(21.6), Y(10.6)]], t => 1.4 - t * .6, 'frost', { lift: lift + .1 });   // 말린 코
    K.shape(aaPoly([[X(21.6), Y(10.6)], [X(22.8), Y(12.2)], [X(21.6), Y(14.4)], [X(20.4), Y(12.2)]]), 'ice', { n: 'dome', bevel: .3, lift: lift + .4, shine: 1, sharp: 9 });   // 얼음 결정
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'slate', { n: 'flat', ty: .3, bevel: 0, lift });
    K.shape(aaPoly([[X(3.4), Y(7.6)], [X(10.8), Y(7.2)], [X(11.2), Y(13.4)], [X(3.4), Y(13.8)]]), 'frost', { n: 'cylx', bevel: 1, lift: lift - .01, tex: aaFelt });   // 목
    K.shape(aaOr(aaRRect(X(7), Y(7.6), 11, 4, 2, 0), aaEll(X(2.6), Y(8.2), 1.8, 2.2), aaEll(X(11.6), Y(7.8), 1.8, 2.2)), 'snow', { n: 'dome', bevel: .8, lift: lift + .2, tex: fur });   // 털 발목
    aaFlake(K, X(15.4), Y(16.2), 1.8, 'snow', 5);   // 눈송이
    for (let x = 5; x < 21; x += 3.2) K.px(X(x), Y(19.8), 'ice', 4);   // 서리
  };
  one(6.4, -2.6, -.22); one(-.6, 9.6, 0);
  for (const [x, y, k] of [[27.6, 27.4, 4], [29, 24.6, 3], [26.4, 23.4, 3]]) K.px(x, y, 'ice', k);
};
AA_DRAW.arm_ck_z04 = K => {   // 서리 법사 망토: 서릿빛 푸른 망토 (등 뒤에서), 어깨를 두른 두툼한 흰 털깃, 수놓은 눈송이, 고드름처럼 뾰족한 단
  const cape = aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 29], [3.4, 29], [4, 27], [6.2, 12]]);
  K.shape(cape, 'frost', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.4 : .5) + aaFelt(x, y) * .5 });
  for (let x = 4; x < 28.5; x += 3) K.shape(aaPoly([[x, 28.6], [x + 3, 28.6], [x + 1.5, 31.6]]), 'frost', { n: 'flat', bevel: 0, lift: -.1 });   // 뾰족한 단
  K.line(4, 28.4, 28.4, 28.4, 'snow', 4);
  for (const [x, y, r] of [[9.4, 17.6, 2], [20.6, 15.4, 1.6], [15.4, 22.6, 2.2], [24, 24, 1.4], [8.4, 25, 1.4]]) aaFlake(K, x, y, r, 'snow', 4);
  K.shape(aaOr(aaEll(16, 8.4, 10.6, 4.4), aaEll(7, 10, 3.6, 3), aaEll(25, 10, 3.6, 3)), 'snow', { n: 'dome', bevel: 1, lift: .2, tex: (x, y) => (aaHash(x | 0, y | 0) > .55 ? .25 : -.15) });   // 흰 털깃
  K.shape(aaEll(16, 4.4, 2.2, 2.2), 'ice', { n: 'dome', bevel: .4, lift: .4, shine: 1, sharp: 9 });
};
AA_DRAW.acc_rg_n06 = K => {   // 얼음 눈 반지: 은 가락지 위 은 받침에 물린 얼음 구슬, 그 속에 잠든 눈동자 (흰자·푸른 홍채·검은 동공), 둘레의 서리 가시
  aaRing(K, 16, 23, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 17.6, 8, 2.6, 1, 0), 'silver', { n: 'cyly', bevel: .5, lift: .1 });   // 받침
  for (const a of [-2.7, -2.15, -1.57, -.99, -.44]) { const c = Math.cos(a), s2 = Math.sin(a); K.line(16 + c * 7, 11.4 + s2 * 6.6, 16 + c * 10.4, 11.4 + s2 * 9.6, 'ice', 4); }   // 서리 가시
  K.shape(aaEll(16, 11.4, 6.6, 6.2), 'ice', { n: 'dome', bevel: 1.2, lift: .1, shine: 1, sharp: 8, tex: (x, y) => .1 - Math.hypot(x - 14, y - 9.4) * .05 });   // 얼음 구슬
  K.shape(aaAnd(aaEll(16, 15, 6.2, 6.2), aaEll(16, 7.8, 6.2, 6.2)), 'snow', { n: 'flat', ty: .3, bevel: 0, lift: .3 });   // 흰자
  K.shape(aaEll(16, 11.4, 2.5, 2.5), 'sky', { n: 'dome', bevel: .4, lift: .4 });   // 홍채
  K.shape(aaEll(16, 11.4, 1, 1.6), 'jet', { n: 'flat', bevel: 0, lift: .5 }); K.px(15, 10.4, 'snow', 5);   // 동공·빛
  K.px(12.6, 7.4, 'snow', 5).px(13.4, 6.8, 'snow', 4);
};
AA_DRAW.acc_rg_005 = K => {   // 서리 결정 반지: 은 가락지 위에 세운 큰 눈 결정 (여섯 갈래 가지마다 잔가지), 둘레의 반짝임
  aaRing(K, 16, 23, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 18, 5, 2.4, 1, 0), 'silver', { n: 'cyly', bevel: .4, lift: .1 });
  const cx = 16, cy = 10.4;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); K.tube([[cx, cy], [cx + c * 7.4, cy + s * 7.4]], [1.1, .6], 'ice', { lift: .3 });
    for (const t of [.45, .72]) { const bx = cx + c * 7.4 * t, by = cy + s * 7.4 * t; for (const d of [-1, 1]) { const a2 = a + d * .9; K.line(bx, by, bx + Math.cos(a2) * 2.2, by + Math.sin(a2) * 2.2, 'ice', 4); } } }
  K.shape(aaEll(cx, cy, 2, 2), 'snow', { n: 'dome', bevel: .3, lift: .5, shine: 1, sharp: 9 });
  K.px(26.6, 3, 'snow', 5).px(5.4, 4.4, 'ice', 4).px(27, 17.6, 'ice', 3);
};
AA_DRAW.acc_nk_n06 = K => {   // 서리 이빨 목걸이: 질긴 가죽끈에 꿴 서리 늑대 송곳니 넷, 가운데 얼음처럼 비치는 큰 송곳니 (서리가 앉음)
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .7, 'leather', { lift: .05, ring: t => ((t * 30 | 0) % 2 ? -.2 : .05) });
  for (const t of [.26, .36, .64, .74]) { const [x, y] = cord(t), d = (t - .5) * .8; K.tube([[x, y], [x + d * 3, y + 3.4], [x + d * 5, y + 5.6]], t2 => 1.2 - t2 * 1, 'bone', { lift: .2 }); }   // 송곳니
  K.tube([[16, 11.6], [15.4, 18], [17, 25], [19.6, 28.6]], t => 2.4 - t * 2.1, 'ice', { lift: .3, tex: (x, y) => (aaHash(x | 0, y | 0) > .8 ? .4 : 0) });   // 큰 얼음 송곳니
  K.shape(aaRRect(16, 11.4, 4.4, 2, .8, 0), 'leather', { n: 'cyly', bevel: .3, lift: .4 });   // 감은 끈
  K.px(15.4, 16, 'snow', 5).px(16.4, 21, 'snow', 5).px(21.4, 25.6, 'ice', 4).px(12, 22, 'snow', 3);
};
AA_DRAW.acc_rl_z04 = K => {   // 성채 마법서 조각: 찢겨 나간 두꺼운 마법서 반쪽 (쪽빛 가죽 표지·쇠 모서리·자물쇠 걸쇠), 찢긴 쪽들, 표지에 빛나는 푸른 마법진, 떨어져 나와 팔랑이는 한 장
  K.shape(aaPoly([[5, 9], [22.6, 6], [26.4, 24.4], [8.4, 28]]), 'parch', { n: 'flat', tx: .2, ty: .2, bevel: .4, lift: -.2, tex: (x, y) => ((x * 2 + y) % 3 < 1 ? -.2 : 0) });   // 쪽 묶음
  K.shape(aaPoly([[4, 8], [20.4, 4.6], [22.8, 9], [21.4, 12.6], [23.6, 16], [21.6, 19.6], [24.4, 23.4], [7.4, 27]]), 'slate', { n: (x, y) => [-.2, -.35, .9], bevel: 1, lift: .1, tex: (x, y) => (aaHash(x | 0, y | 0) > .9 ? -.25 : 0) });   // 표지 (오른쪽이 찢김)
  for (const [x, y] of [[5.4, 9.4], [7.4, 25.6]]) K.shape(aaPoly([[x - 1.6, y - 1.6], [x + 3, y - 2.4], [x + .6, y + 2]]), 'iron', { n: 'dome', bevel: .4, lift: .35, shine: 1, sharp: 7 });   // 쇠 모서리
  K.shape(aaRRect(4.6, 17, 3, 5, .6, -.2), 'iron', { n: 'cylx', bevel: .4, lift: .35, shine: 1, sharp: 7 });   // 걸쇠
  K.shape(aaAnd(aaEll(13.6, 16.2, 5.4, 5.4), aaNot(aaEll(13.6, 16.2, 4.4, 4.4))), 'sky', { n: 'flat', bevel: 0, lift: .4 });   // 마법진
  for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.57, b = a + 2.094; K.line(13.6 + Math.cos(a) * 4.2, 16.2 + Math.sin(a) * 4.2, 13.6 + Math.cos(b) * 4.2, 16.2 + Math.sin(b) * 4.2, 'sky', 5); }
  K.px(13.6, 16.2, 'snow', 5);
  K.shape(aaPoly([[22.4, 2.4], [29.4, 1.4], [30.4, 7.6], [24, 9]]), 'parch', { n: (x, y) => [.3, -.3, .9], bevel: .3, lift: .3 }); K.line(24.4, 4, 28.4, 3.4, 'parch', 2).line(24.8, 6, 28.8, 5.4, 'parch', 2);   // 팔랑이는 한 장
};
// ── 마법사 · 오우거·화산 구간 (주술사 뾰족 모자·잿불 법의·잿불 비단 장갑·잿불 천 신·잿불 망토·불씨 고리·용암 방울 반지·주술 뼈 목걸이·식지 않는 숯) ──
const aaFeather = (K, x0, y0, x1, y1, w, mat, lift = 0) => { K.tube([[x0, y0], [(x0 + x1) / 2 + (y1 - y0) * .08, (y0 + y1) / 2], [x1, y1]], t => .4 + w * Math.sin(Math.PI * Math.min(1, t * 1.15)), mat, { lift, tex: (x, y) => ((x + y) % 2 ? -.12 : .05) }); K.line(x0, y0, x1, y1, 'bone', 2); };   // 깃털 (가운데 깃대)
AA_DRAW.arm_hd_z05 = K => {   // 주술사 뾰족 모자: 짐승 가죽을 기워 지은 원뿔 (끝이 옆으로 축 늘어져 뼈 구슬을 매닮), 띠 양옆으로 휘어 솟은 뿔 둘, 앞 띠에 작은 짐승 머리뼈, 뒤에 꽂은 붉은 깃 둘
  aaFeather(K, 21, 21, 28.4, 5.4, 1.7, 'crimson', -.1); aaFeather(K, 19.4, 21, 24, 3.6, 1.4, 'ash', -.12);   // 꽂은 깃
  K.shape(aaEll(16, 25.6, 14.4, 4.2), 'leather', { n: 'dome', bevel: 1.2, lift: .1, tex: aaFelt });
  K.shape(aaAnd(aaEll(16, 25.6, 14.4, 4.2), aaNot(aaEll(16, 24.8, 12.8, 3))), 'leather', { n: 'dome', bevel: 0, lift: -.12, edge: false });
  for (let x = 4; x < 29; x += 2.4) K.px(x, 26.8 + Math.sin(x) * .4, 'dleather', 1);   // 챙 바늘땀
  aaCone(K, [[16, 25], [15.6, 16.6], [14, 10], [10.6, 6.4], [6.6, 6.2]], 8, 'leather', { cut: (x, y) => y < 24, pow: 1.1, tipR: .4 });
  K.line(17.4, 22.6, 15.8, 12.6, 'dleather', 1).line(15.8, 12.6, 12.6, 8.2, 'dleather', 1);   // 기운 솔기
  for (const [x, y] of [[17.2, 20.4], [16.8, 17.4], [16.2, 14.6], [14.8, 11.4]]) K.px(x - .9, y, 'bone', 3).px(x + .9, y + .3, 'bone', 3);
  K.line(6.6, 6.6, 6.2, 10.4, 'horn', 3); K.shape(aaEll(6.2, 11.6, 1.4, 1.4), 'bone', { n: 'dome', bevel: .3, lift: .3, shine: .6 });   // 끝에 매단 뼈 구슬
  K.shape(aaAnd(aaRect(0, 20.6, 32, 23.8), aaEll(16, 22.4, 8.4, 9)), 'dleather', { n: 'cylx', bevel: 0, lift: .05 });   // 가죽 띠
  for (const sd of [-1, 1]) K.tube([[16 + sd * 7, 22.2], [16 + sd * 11, 20.6], [16 + sd * 12.8, 16.4], [16 + sd * 11.6, 11.6]], t => 2.1 - t * 1.7, 'bone', { lift: .15, ring: t => ((t * 5) % 1 < .22 ? -.22 : 0) });   // 휘어 솟은 뿔
  K.shape(aaOr(aaEll(16, 21.6, 3.2, 2.8), aaRRect(16, 24.2, 3.6, 2.2, .8, 0)), 'bone', { n: 'dome', bevel: .6, lift: .45 });   // 짐승 머리뼈
  for (const x of [14.7, 17.3]) K.shape(aaEll(x, 21.9, 1, 1), 'jet', { n: 'flat', bevel: 0, lift: .5 });
  K.px(16, 23.4, 'jet', 0).line(14.8, 25.2, 17.2, 25.2, 'bone', 1);
};
AA_DRAW.arm_ch_z05 = K => {   // 잿불 법의: 숯빛 법의 (잿불 빛 앞섶·단 테), 단 위로 번진 용암 빛 금과 그 사이 잿불, 피어오르는 불티
  const body = aaRobeZ(K, 'basalt', 'lava', { belt: 'lava', under: 'ash' });
  K.shape(aaAnd(body, (x, y) => y > 26.6 + Math.sin(x * 1.3) * 1.4), 'ash', { n: 'flat', ty: .2, bevel: 0, lift: -.1, tex: (x, y) => (aaHash(x | 0, y | 0) > .7 ? -.3 : 0) });   // 탄 단
  for (const pts of [[[6.4, 30], [7.4, 26.4], [6, 23], [7.6, 19.6]], [[12.4, 30.6], [11.6, 27.6], [13, 25]], [[20.4, 30.4], [21.4, 27], [20, 24.6], [21.2, 21.6]], [[25.6, 29.6], [24.6, 26.6], [25.8, 24]]]) for (let i = 1; i < pts.length; i++) K.line(...pts[i - 1], ...pts[i], 'lava', i === 1 ? 5 : 4);   // 용암 빛 금
  for (const [x, y, k] of [[9.4, 29.6, 5], [17, 30.6, 5], [23, 29, 4], [15, 28.4, 3]]) K.px(x, y, 'ember', k);   // 잿불
  for (const [x, y, k] of [[4.4, 17, 4], [27.4, 14.6, 4], [28.4, 21, 3], [3.6, 23.6, 3]]) K.px(x, y, 'lava', k);   // 불티
};
AA_DRAW.arm_gl_z05 = K => {   // 잿불 비단 장갑: 숯빛 비단 장갑, 손끝이 잿불처럼 빨갛게 달아 빛나고, 손끝에서 피어오르는 잿빛 연기, 손등의 불꽃 무늬
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'basalt', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));
  fing.forEach(p => { const e = p[2], d = p[1]; K.tube([[d[0] + (e[0] - d[0]) * .55, d[1] + (e[1] - d[1]) * .55], e], 1.25, 'lava', { lift: .2 }); });   // 달아오른 손끝
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'basalt', { lift: -.08 }); K.shape(aaEll(4.8, 13, 1.2, 1.2), 'lava', { n: 'dome', bevel: .3, lift: .1 });
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'basalt', { n: 'dome', bevel: 1.4, lift: -.02 });
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 27.4], [8, 27.6]]), 'basalt', { n: 'cylx', bevel: 1, lift: -.08, tex: (x, y) => (y % 3 === 0 ? -.12 : 0) });
  K.shape(aaPoly([[6.4, 26.4], [22.4, 26.2], [24, 31.4], [4.8, 31.6]]), 'ash', { n: 'cylx', bevel: .8, lift: .02, tex: (x, y) => (x % 2 ? -.22 : .1) }); K.line(6.4, 31, 24, 30.8, 'lava', 3);   // 그을린 소맷부리
  K.shape(aaPoly([[14, 19.4], [11.8, 16.6], [12.8, 14.6], [13.6, 16], [14.2, 13.2], [15.4, 15.8], [16.4, 14.6], [16.6, 17.2]]), 'lava', { n: 'flat', bevel: 0, lift: .3, tex: (x, y) => (y < 16 ? .35 : 0) });   // 손등 불꽃 무늬
  for (const [x, y, k] of [[12.6, .8, 3], [11.8, -.4, 2], [16.4, 1, 3], [17.2, -.2, 2], [20.4, 3.6, 3], [9, 3.4, 3]]) K.px(x, y + .4, 'ash', k + 1);   // 연기
  K.px(13.6, 1.6, 'ember', 5).px(20, 5, 'ember', 4);
};
AA_DRAW.arm_bt_z05 = K => {   // 잿불 천 신 (두 짝): 숯빛 천 신, 말려 올라간 코끝에 매단 잿불 방울, 옆으로 번진 용암 빛 금, 밑창 둘레 불씨
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'basalt', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });
    K.tube([[X(22), Y(14.6)], [X(24.4), Y(12.4)], [X(24.4), Y(10)], [X(22.6), Y(9.2)], [X(21.6), Y(10.4)]], t => 1.4 - t * .6, 'basalt', { lift: lift + .1 });   // 말린 코
    K.shape(aaEll(X(21.8), Y(11.2), 1.3, 1.3), 'lava', { n: 'dome', bevel: .3, lift: lift + .4, shine: 1, sharp: 8 });   // 잿불 방울
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'jet', { n: 'flat', ty: .3, bevel: 0, lift });
    K.shape(aaPoly([[X(2.8), Y(8)], [X(11.2), Y(7.6)], [X(11), Y(11.2)], [X(3.2), Y(11.6)]]), 'ash', { n: 'cylx', bevel: 1, lift: lift + .2, tex: aaFold(1.6) });   // 접은 발목
    K.line(X(2.8), Y(11.2), X(11.2), Y(10.8), 'lava', 4);
    for (const [a, b, c, d] of [[13, 15.4, 15, 17.4], [15, 17.4, 17.6, 16.4], [8, 13, 9.4, 16.6]]) K.line(X(a), Y(b), X(c), Y(d), 'lava', 4);   // 용암 빛 금
    for (let x = 5; x < 21; x += 3.4) K.px(X(x), Y(19.8), 'ember', 4);
  };
  one(6.4, -2.6, -.22); one(-.6, 9.6, 0);
  for (const [x, y, k] of [[27.6, 27.4, 4], [29, 24.4, 3], [26.4, 22.4, 3], [28.4, 20, 2]]) K.px(x, y, 'lava', k);   // 피어오르는 불티
};
AA_DRAW.arm_ck_n10 = K => {   // 잿불 망토: 화산재에 그을린 검은 망토 (등 뒤에서), 타다 만 들쭉날쭉한 단을 따라 빨갛게 남은 잿불, 위로 튀는 불씨, 검붉은 깃
  const edge = x => 25.4 + Math.sin(x * 1.9) * 1.6 + (aaHash(x | 0, 3) - .5) * 2.6;
  const cape = aaAnd(aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 31], [3.4, 31], [4, 27], [6.2, 12]]), (x, y) => y < edge(x));
  K.shape(cape, 'basalt', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.4 : .5) + aaFelt(x, y) * .5 + (y > edge(x) - 3 ? -.35 : 0) });
  K.shape(aaAnd(aaPoly([[3, 12], [29, 12], [29, 32], [3, 32]]), (x, y) => y >= edge(x) - 1.4 && y < edge(x) + .4 && x > 3.6 && x < 28.6), 'lava', { n: 'flat', bevel: 0, lift: .1, edge: false, tex: (x, y) => (aaHash(x | 0, y | 0) > .5 ? .35 : -.1) });   // 단의 잿불
  for (const [x, y] of [[9, 19.4], [20.6, 16.4], [14.4, 22.6]]) K.px(x, y, 'lava', 3);   // 군데군데 탄 자국
  K.shape(aaOr(aaEll(16, 9, 8.6, 3.2), aaEll(16, 7, 5, 2.6)), 'crimson', { n: 'dome', bevel: .8, lift: .2, tex: aaFelt });   // 검붉은 깃
  K.shape(aaEll(16, 5.4, 2, 2), 'lava', { n: 'dome', bevel: .4, lift: .4, shine: 1, sharp: 8 });
  for (const [x, y, k] of [[7, 26.6, 5], [12.6, 24, 4], [24.4, 24.2, 5], [19.4, 22, 3], [27, 20.6, 3], [4.4, 21.6, 3]]) K.px(x, y, k > 4 ? 'ember' : 'lava', k);   // 튀는 불씨
};
AA_DRAW.acc_rg_n08 = K => {   // 불씨 고리: 검게 그을린 쇠 가락지, 그 위에 떠서 맴도는 불꽃 고리와 고리를 타고 도는 불씨들
  aaRing(K, 16, 23.4, 2.4, [9, 5.2], [7.2, 3.6], 'basalt', { shine: 1, sharp: 6 });
  K.line(10, 22, 13, 19.8, 'lava', 3).line(22, 22, 19, 19.8, 'lava', 3);   // 달아오른 결
  const hoop = (x, y) => { const d = ((x - 16) / 9) ** 2 + ((y - 9.6) / 4.6) ** 2; return d < 1 && d > .5; };
  K.shape(aaAnd(hoop, (x, y) => y < 9.6), 'lava', { n: 'flat', bevel: 0, lift: -.05, tex: (x, y) => (aaHash(x | 0, y | 0) > .6 ? .2 : -.1) });   // 불꽃 고리 (뒤)
  for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, x = 16 + Math.cos(a) * 7.6, y = 9.6 + Math.sin(a) * 3.8; K.shape(aaPoly([[x - 1.2, y], [x + 1.2, y], [x + .2, y - 2.6 - (i % 3)]]), 'lava', { n: 'flat', bevel: 0, lift: -.05, tex: () => .4 }); }   // 위로 날름거리는 불꽃
  K.shape(aaAnd(hoop, (x, y) => y >= 9.6), 'lava', { n: 'flat', bevel: 0, lift: .2, tex: (x, y) => (aaHash(x | 0, y | 0) > .6 ? .3 : 0) });   // 불꽃 고리 (앞)
  for (const [x, y] of [[8.6, 11.6], [22.4, 12.6], [16, 14]]) K.shape(aaEll(x, y, 1.3, 1.3), 'ember', { n: 'dome', bevel: .2, lift: .5, shine: 1, sharp: 9 });   // 도는 불씨
  K.px(25.6, 4.4, 'lava', 4).px(6, 5, 'lava', 3).px(18, 1.6, 'ember', 4);
};
AA_DRAW.acc_rg_006 = K => {   // 용암 방울 반지: 흑요석 받침의 금 가락지, 받침 위에 맺힌 녹은 용암 방울 (식은 껍질 사이로 빛), 아래로 똑 떨어지는 한 방울
  aaRing(K, 16, 21.6, 2.4, [9, 5.2], [7.2, 3.6], 'gold', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 16.4, 8.6, 3, 1, 0), 'obsidian', { n: 'cyly', bevel: .5, lift: .1, shine: 1, sharp: 7 });   // 흑요석 받침
  K.shape(aaOr(aaEll(16, 10.6, 5.2, 4.8), aaPoly([[13.4, 7], [18.6, 7], [16, 1.8]])), 'lava', { n: 'dome', bevel: 1, lift: .2, shine: 1, sharp: 8, tex: (x, y) => .3 - Math.hypot(x - 14.6, y - 9) * .1 });   // 용암 방울
  for (const [x0, y0, x1, y1] of [[12.4, 12.4, 15, 13.6], [17, 13.8, 19.6, 11.6], [13.6, 9, 15.2, 10.4]]) K.line(x0, y0, x1, y1, 'basalt', 3);   // 식은 껍질
  K.px(14.4, 8.4, 'ember', 5).px(15.2, 7.6, 'ember', 5);
  K.shape(aaOr(aaEll(22.6, 23.6, 1.3, 1.5), aaPoly([[21.6, 23.2], [23.6, 23.2], [22.6, 21.2]])), 'lava', { n: 'dome', bevel: .3, lift: .5, shine: 1, sharp: 8 });   // 떨어지는 방울
  K.line(20.4, 17.6, 22.2, 20.4, 'lava', 3);
};
AA_DRAW.acc_nk_z05 = K => {   // 주술 뼈 목걸이: 질긴 가죽끈에 꿴 뼈 구슬·작은 이빨, 가운데 매단 작은 짐승 머리뼈 (이마에 붉은 칠, 눈구멍 속 불빛), 그 아래 늘어진 깃 둘
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .6, 'dleather', { lift: .05 });
  for (const t of [.2, .3, .7, .8]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.5, 1.3), 'bone', { n: 'dome', bevel: .5, lift: .15 }); }   // 뼈 구슬
  for (const t of [.25, .35, .65, .75]) { const [x, y] = cord(t); K.shape(aaPoly([[x - .9, y], [x + .9, y], [x, y + 3.2]]), 'bone', { n: 'flat', bevel: 0, lift: .2 }); }   // 작은 이빨
  aaFeather(K, 13.6, 22.4, 10.4, 30.4, 1.3, 'crimson', -.05); aaFeather(K, 18.4, 22.4, 21.4, 30.6, 1.3, 'ash', -.05);   // 늘어진 깃
  K.line(16, 11.4, 16, 13.4, 'dleather', 4);
  K.shape(aaOr(aaEll(16, 17.4, 5, 4.4), aaRRect(16, 21.6, 5.4, 3, 1, 0)), 'bone', { n: 'dome', bevel: .8, lift: .3 });   // 머리뼈
  K.shape(aaPoly([[14.4, 13.8], [17.6, 13.8], [17, 16.2], [15, 16.2]]), 'crimson', { n: 'flat', bevel: 0, lift: .35 });   // 이마의 붉은 칠
  for (const x of [13.8, 18.2]) { K.shape(aaEll(x, 18, 1.5, 1.4), 'jet', { n: 'flat', bevel: 0, lift: .4 }); K.px(x, 18, 'lava', 5); }   // 눈구멍 불빛
  K.px(16, 20.2, 'jet', 0); for (const x of [14.4, 15.6, 16.8, 18]) K.px(x, 22.4, 'jet', 1);
};
AA_DRAW.acc_rl_n08 = K => {   // 식지 않는 숯: 검은 쇠 우리 (위 고리·세로 살) 속에 갇혀 숨 쉬듯 빨갛게 달아오른 숯덩이, 우리 틈으로 새는 불빛과 위로 튀는 불티
  aaRing(K, 16, 4, .6, [2.6, 1.8], [1.4, 1], 'iron', { shine: 1 });
  K.shape(aaEll(16, 8, 6.4, 2.2), 'iron', { n: 'dome', bevel: .6, lift: .1, shine: .6, sharp: 6 });   // 뚜껑
  for (const x of [10.6, 21.4]) K.tube([[x, 8.4], [x - (x < 16 ? 1.6 : -1.6), 18], [x, 27]], .8, 'iron', { lift: -.1 });   // 뒤 살
  const coal = aaOr(aaEll(16, 19.4, 6.4, 5.8), aaEll(13.6, 17, 3.4, 3), aaEll(18.8, 21.6, 3.6, 3));
  K.shape(coal, 'lava', { n: 'dome', bevel: 1, lift: 0, tex: (x, y) => .35 - Math.hypot(x - 16, y - 19.4) * .12 });   // 달아오른 숯덩이
  K.shape(aaAnd(coal, (x, y) => aaHash((x / 2.4) | 0, (y / 2.2) | 0) > .55 && aaHash(x | 0, y | 0) > .2), 'basalt', { n: 'dome', bevel: .6, lift: .1, tex: () => .15 });   // 식은 껍질 조각
  K.px(15.4, 19.4, 'ember', 5).px(16.4, 20, 'ember', 5).px(15.6, 20.6, 'ember', 4);
  for (const x of [12.4, 19.6]) K.tube([[x, 9.6], [x + (x - 16) * .25, 18], [x, 27.4]], .6, 'iron', { lift: .3 });   // 앞 살
  K.shape(aaEll(16, 27.6, 6.6, 2), 'iron', { n: 'dome', bevel: .6, lift: .2, shine: .6, sharp: 6 });   // 바닥
  for (const [x, y, k] of [[24.4, 12, 4], [8, 14, 3], [25.6, 6.6, 3], [6.6, 8, 2]]) K.px(x, y, 'lava', k);
};
// ── 마법사 · 폭풍·틈 구간 (별빛 두건·별무늬 법복·밤하늘 망토·별실 장갑·구름 걷는 장화·별걸음 신·별밤 망토·천둥 고리·별 고리·피뢰 목걸이 둘·별무리 목걸이·병 속의 번개·떨어진 별 부스러기·떠도는 점 결정) ──
const aaStar4 = (K, x, y, r, m, k = 5) => { K.line(x - r, y, x + r, y, m, k - 1).line(x, y - r, x, y + r, m, k - 1); K.px(x, y, m, k); };   // 네 갈래 별 (가는 빛살)
const aaBoltM = (K, pts, m = 'sky', k = 5) => { for (let i = 1; i < pts.length; i++) K.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], m, k); };   // 번개 줄기
AA_DRAW.arm_hd_n10 = K => {   // 별빛 두건: 깊은 밤빛 두건 (뒤로 뾰족하게 늘어진 끝에 매단 작은 별), 은실로 수놓은 별, 얼굴 둘레 은 테, 초승달 걸쇠
  K.tube([[22, 8], [26.4, 11], [28.4, 16], [28, 21]], t => 3.4 - t * 2.6, 'night', { lift: -.1, tex: aaFelt });   // 늘어진 두건 끝
  K.line(28, 21, 28.2, 23.6, 'silver', 3); aaStar(K, 28.2, 25.4, 'gold', false);
  K.shape(aaPoly([[7, 20], [25, 20], [28, 25], [29, 29], [24, 30.6], [16, 31], [8, 30.6], [3, 29], [4, 25]]), 'night', { n: 'cylx', bevel: 1, tex: aaFelt, lift: -.06 });   // 어깨 자락
  K.shape(aaOr(aaAnd(aaEll(16, 13.6, 10, 11.4), aaRect(0, 0, 32, 14)), aaPoly([[6, 13.4], [26, 13.4], [25.4, 22], [6.6, 22]])), 'night', { n: (x, y) => { const u = (x - 16) / 10.8, v = Math.min(0, (y - 14) / 11.8); return [u, v, Math.sqrt(Math.max(.05, 1 - u * u - v * v))]; }, bevel: 1.2, tex: aaFelt });   // 머리
  K.shape(aaAnd(aaEll(16, 16, 6.8, 7.6), aaNot(aaEll(16, 16.2, 5, 5.8))), 'silver', { n: 'dome', bevel: 0, lift: .12, shine: .6 });   // 얼굴 둘레 은 테
  K.shape(aaEll(16, 16.2, 5, 5.8), 'shadow', { n: 'flat', bevel: 0, edge: false, tex: (x, y) => (y > 19 ? -.2 : 0) });   // 그늘진 얼굴
  for (const x of [13.8, 18.2]) K.px(x, 16.4, 'sky', 5);   // 그늘 속 눈빛
  for (const [x, y, r] of [[9, 9, 1.6], [21.6, 6.6, 2], [24.4, 14.6, 1.4], [7.6, 17.4, 1.2], [12.4, 4.4, 1.2], [22.6, 26, 1.4], [9.6, 27, 1.2]]) aaStar4(K, x, y, r, 'silver', 5);   // 은실 별
  K.shape(aaAnd(aaEll(16, 24.4, 2.4, 2.4), aaNot(aaEll(17.2, 23.6, 2, 2))), 'gold', { n: 'flat', bevel: 0, lift: .3 });   // 초승달 걸쇠
};
AA_DRAW.arm_ch_n10 = K => {   // 별무늬 법복: 깊은 보랏빛 법복 (은빛 앞섶·단 테), 은실로 수놓은 네 갈래 별 여럿, 허리의 은 끈
  aaRobeZ(K, 'night', 'silver', { belt: 'silver', under: 'night2' });
  for (const [x, y, r] of [[8, 14.6, 1.4], [22.6, 13.4, 1.6], [10.4, 22.6, 1.6], [21, 25.4, 1.4], [6.6, 27.4, 1.2], [25.6, 20, 1.2], [13, 28.4, 1], [18.6, 18.4, 1]]) aaStar4(K, x, y, r, 'silver', 5);
  for (const [x, y] of [[5, 19], [27, 27.4], [11.6, 17.4], [24, 29.4]]) K.px(x, y, 'lilac', 4);
};
AA_DRAW.arm_ch_006 = K => {   // 밤하늘 망토: 밤하늘을 그대로 지은 듯한 검푸른 겉옷 (디더 점처럼 박힌 별), 가로지르는 은하수 띠, 어깨를 덮은 짧은 망토 자락과 보랏빛 테
  const body = aaRobeZ(K, 'night2', 'lilac', { belt: 'lilac', under: 'night2' });
  K.shape(aaAnd(body, (x, y) => Math.abs(y - 21 + (x - 16) * .55) < 2.6 + Math.sin(x * .9) * .8), 'lilac', { n: 'flat', bevel: 0, lift: .02, edge: false, tex: (x, y) => (aaHash(x | 0, y | 0) > .5 ? -.25 : -.45) });   // 은하수 띠
  K.shape(aaAnd(body, (x, y) => aaHash(x | 0, y | 0) > .9), 'snow', { n: 'flat', bevel: 0, lift: .05, edge: false, tex: (x, y) => (aaHash(y | 0, x | 0) > .5 ? .2 : -.2) });   // 디더 별
  K.shape(aaPoly([[7, 6.4], [25, 6.4], [28.4, 13.4], [24.4, 15.4], [16, 16], [7.6, 15.4], [3.6, 13.4]]), 'night2', { n: 'cylx', bevel: 1, lift: .2, tex: aaFelt });   // 어깨 망토 자락
  K.line(3.8, 13.6, 7.6, 15.6, 'lilac', 4).line(7.6, 15.6, 16, 16.2, 'lilac', 4).line(16, 16.2, 24.4, 15.6, 'lilac', 4).line(24.4, 15.6, 28.2, 13.6, 'lilac', 4);
  for (const [x, y, r] of [[9.4, 10.4, 1.4], [21.4, 11.6, 1.2]]) aaStar4(K, x, y, r, 'snow', 5);
  K.shape(aaEll(16, 7.6, 1.8, 1.8), 'lilac', { n: 'dome', bevel: .3, lift: .45, shine: 1, sharp: 8 });   // 별 구슬 걸쇠
};
AA_DRAW.arm_gl_n10 = K => {   // 별실 장갑: 보랏빛 비단 장갑 (손등에 은실 별자리), 은 테 소맷부리, 검지 끝에서 길게 풀려나온 별실과 그 끝의 작은 별
  const fing = [[[9.8, 14], [9.2, 9], [9.2, 5.4]], [[12.6, 12.8], [12.4, 6.6], [12.4, 2.6]], [[15.6, 12.8], [15.8, 6.6], [16, 2.8]], [[18.4, 13.6], [19.2, 9], [19.8, 5.6]]];
  fing.forEach((p, i) => K.tube(p, 1.25, 'lilac', { lift: i === 0 || i === 3 ? -.1 : 0, ring: t => (t > .5 && t < .56 ? -.3 : 0) }));
  K.tube([[8.8, 19], [6, 16.4], [4.8, 13]], [1.6, 1.2], 'lilac', { lift: -.08 });
  K.shape(aaPoly([[8.2, 12.4], [20, 12.4], [19.8, 19.8], [14.6, 21], [8.8, 19.8]]), 'lilac', { n: 'dome', bevel: 1.4, lift: -.02 });
  K.shape(aaPoly([[9.4, 20.4], [19.6, 20], [21, 27.4], [8, 27.6]]), 'lilac', { n: 'cylx', bevel: 1, lift: -.08, tex: (x, y) => (y % 3 === 0 ? -.12 : 0) });
  K.shape(aaPoly([[6.6, 26.4], [22.2, 26.2], [23.4, 30.6], [5.4, 30.8]]), 'night', { n: 'cylx', bevel: .8, lift: .02 }); K.line(6.6, 26.6, 22.2, 26.4, 'silver', 4).line(5.6, 30.6, 23.2, 30.4, 'silver', 3);   // 은 테 소맷부리
  const C = [[11.4, 14.6], [14, 16.4], [16.6, 14.4], [17.6, 18.4]]; aaBoltM(K, C, 'silver', 3); for (const [x, y] of C) K.px(x, y, 'snow', 5);   // 손등 별자리
  for (let i = 0; i < 9; i++) { const t = i / 8; K.px(12.4 + t * 13 + Math.sin(t * 6) * 1.4, 2.2 - t * .6 + t * t * 8, 'silver', i % 2 ? 3 : 4); }   // 풀려나온 별실
  aaStar(K, 26.4, 9.6, 'gold', true);
};
AA_DRAW.arm_bt_004 = K => {   // 구름 걷는 장화 (두 짝): 하늘빛 도는 흰 가죽 장화, 발목을 감아 도는 바람 자락, 발밑을 받친 뭉게구름
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(4), Y(2.6)], [X(11.4), Y(2.6)], [X(11.8), Y(11.4)], [X(17.4), Y(13.4)], [X(21.4), Y(14.6)], [X(21.6), Y(17.4)], [X(3.6), Y(17.4)], [X(3.4), Y(9)]]), 'snow', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: (x, y) => (y % 4 === 0 ? -.08 : 0) });
    K.shape(aaPoly([[X(3.2), Y(1.4)], [X(12), Y(1.4)], [X(12.2), Y(4.2)], [X(3), Y(4.2)]]), 'sky', { n: 'cylx', bevel: .6, lift: lift + .1 });   // 하늘빛 목 테
    K.tube([[X(2.6), Y(8.6)], [X(7.6), Y(6.6)], [X(12.6), Y(8)], [X(15.4), Y(6.2)]], .55, 'ice', { lift: lift + .3 });   // 감아 도는 바람 자락
    aaMistPuff(K, [[X(5.4), Y(18), 3.4, 2], [X(11), Y(18.6), 3.6, 1.8], [X(17), Y(18.2), 3.4, 2], [X(21.4), Y(17.4), 2.4, 1.6]], { mat: 'snow', lift: lift + .2 });   // 발밑 구름
  };
  one(8, -.4, -.22); one(1.4, 10.4, 0);
  for (const [x0, y0, x1, y1] of [[24, 4, 29.6, 2.6], [25.6, 7.2, 30.4, 6.6]]) K.line(x0, y0, x1, y1, 'ice', 4);   // 바람 줄
};
AA_DRAW.arm_bt_n10 = K => {   // 별걸음 신 (두 짝): 깊은 보랏빛 천 신, 말려 올라간 코끝에 매단 금빛 별, 발등에 은실 별, 밑창 둘레에 떨어지는 별가루
  const one = (dx, dy, lift) => { const X = x => x + dx, Y = y => y + dy;
    K.shape(aaPoly([[X(3.6), Y(10.6)], [X(10.6), Y(10.2)], [X(12), Y(13.2)], [X(16.6), Y(14.8)], [X(20.6), Y(15)], [X(22.8), Y(13.6)], [X(23.4), Y(16.2)], [X(21.4), Y(18.6)], [X(4), Y(18.6)], [X(3), Y(15)]]), 'night', { n: 'cylx', bevel: 1.4, lift: lift - .02, tex: aaFelt });
    K.tube([[X(22), Y(14.6)], [X(24.4), Y(12.4)], [X(24.4), Y(10)], [X(22.6), Y(9.2)]], t => 1.4 - t * .7, 'night', { lift: lift + .1 });   // 말린 코
    aaStar(K, X(22.2), Y(8.6), 'gold', true);   // 코끝의 금빛 별
    K.shape(aaPoly([[X(3.4), Y(17.6)], [X(22), Y(17.6)], [X(21.2), Y(19.6)], [X(3.8), Y(19.6)]]), 'silver', { n: 'flat', ty: .3, bevel: 0, lift });
    K.shape(aaPoly([[X(2.8), Y(8)], [X(11.2), Y(7.6)], [X(11), Y(11.2)], [X(3.2), Y(11.6)]]), 'night', { n: 'cylx', bevel: 1, lift: lift + .2, tex: aaFold(1.6) }); K.line(X(2.8), Y(8.2), X(11.2), Y(7.8), 'silver', 4);
    aaStar4(K, X(15.4), Y(16.4), 1.4, 'silver', 5);
  };
  one(6.4, -2.6, -.22); one(-.6, 9.6, 0);
  for (const [x, y, k] of [[26.6, 27.4, 5], [28.6, 24.6, 4], [25.2, 23, 3], [29.4, 29.4, 3]]) K.px(x, y, k > 4 ? 'gold' : 'lilac', k);   // 별가루
};
AA_DRAW.arm_ck_n12 = K => {   // 별밤 망토: 밤하늘을 오려 낸 망토 (등 뒤에서), 천 속에 흐르는 은하수와 반짝이는 별, 보랏빛으로 타는 가장자리, 세운 깃과 별 구슬 걸쇠
  const cape = aaPoly([[10.4, 7.4], [21.6, 7.4], [25.8, 12], [28, 27], [28.6, 30.4], [3.4, 30.4], [4, 27], [6.2, 12]]);
  K.shape(cape, 'night2', { n: 'cylx', bevel: 1.2, tex: (x, y) => aaFold(1.1)(x, y) * (y > 14 ? 1.2 : .4) });
  K.shape(aaAnd(cape, (x, y) => Math.abs(y - 19 - (x - 16) * .7) < 2.4 + Math.sin(y * .8) * .9), 'lilac', { n: 'flat', bevel: 0, lift: .02, edge: false, tex: (x, y) => (aaHash(x | 0, y | 0) > .55 ? -.2 : -.45) });   // 은하수
  K.shape(aaAnd(cape, (x, y) => aaHash(x | 0, y | 0) > .92 && y > 11), 'snow', { n: 'flat', bevel: 0, lift: .05, edge: false });   // 별
  for (const [x, y, r] of [[9, 16, 1.6], [21.4, 23.6, 1.8], [13.6, 26, 1.2], [23.4, 14, 1.2]]) aaStar4(K, x, y, r, 'snow', 5);
  K.shape(aaAnd(cape, (x, y) => y > 28.6 || x < 4.8 + (y - 12) * .02 || x > 27.2 - (12 - y) * .02 + (y > 12 ? (y - 12) * .07 : 0)), 'lilac', { n: 'flat', bevel: 0, lift: .08, edge: false, tex: (x, y) => (aaHash(x | 0, y | 0) > .5 ? .2 : -.1) });   // 보랏빛 가장자리
  K.shape(aaPoly([[9.6, 4.4], [22.4, 4.4], [23.4, 9.4], [16, 10.4], [8.6, 9.4]]), 'night', { n: 'cylx', bevel: .8, lift: .2 });   // 세운 깃
  K.shape(aaEll(16, 9.4, 2, 2), 'lilac', { n: 'dome', bevel: .4, lift: .45, shine: 1, sharp: 8 });
};
AA_DRAW.acc_rg_n09 = K => {   // 천둥 고리: 번개 무늬를 새긴 구리 가락지, 가운데 박힌 푸른 번개 돌, 돌에서 튀는 갈래 번개
  aaRing(K, 16, 21, 2.4, [9, 5.2], [7.2, 3.6], 'copper', { shine: 1, sharp: 7 });
  aaBoltM(K, [[9.4, 19.4], [11, 21.4], [12.4, 19.8], [14, 22.2]], 'sky', 4); aaBoltM(K, [[18, 22.2], [19.6, 19.8], [21, 21.4], [22.6, 19.4]], 'sky', 4);   // 새긴 번개 무늬
  K.shape(aaRRect(16, 15.6, 7.4, 3, 1, 0), 'copper', { n: 'cyly', bevel: .5, lift: .1 });
  K.shape(aaPoly([[16, 6.6], [20.4, 11.4], [16, 16.2], [11.6, 11.4]]), 'sky', { n: 'dome', bevel: .8, lift: .2, shine: 1, sharp: 9 });   // 번개 돌
  aaBoltM(K, [[15, 9.4], [17, 11], [15.4, 12], [17, 14]], 'snow', 5);
  aaBoltM(K, [[20.4, 9], [23, 6.4], [22, 5], [25.4, 2]], 'sky', 5); aaBoltM(K, [[11.6, 9], [9.4, 7], [10.2, 5.4], [6.6, 3.2]], 'sky', 4); aaBoltM(K, [[22, 12.6], [25.6, 13], [27.4, 11]], 'sky', 4);   // 튀는 번개
  K.px(25.4, 2, 'snow', 5).px(6.6, 3.2, 'snow', 4);
};
AA_DRAW.acc_rg_n10 = K => {   // 별 고리: 은 가락지 위에 별 모양으로 깎은 별빛 보석, 보석 둘레를 도는 작은 별 둘
  aaRing(K, 16, 22, 2.4, [9, 5.2], [7.2, 3.6], 'silver', { shine: 1, sharp: 7 });
  K.shape(aaRRect(16, 16.8, 7, 2.8, 1, 0), 'silver', { n: 'cyly', bevel: .5, lift: .1 });
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6.2; pts.push([16 + Math.cos(a) * r, 10.4 + Math.sin(a) * r]); }
  K.shape(aaPoly(pts), 'gold', { n: 'dome', bevel: 1, lift: .25, shine: 1, sharp: 9, tex: (x, y) => .25 - Math.hypot(x - 15, y - 9) * .06 });   // 별 보석
  K.px(14.6, 8.6, 'snow', 5);
  for (const [x, y] of [[25.4, 6.4], [6.2, 14.6]]) aaStar4(K, x, y, 1.4, 'lilac', 5);
  for (let i = 0; i < 7; i++) { const a = -.6 + i * .32; K.px(16 + Math.cos(a) * 10.6, 10.4 + Math.sin(a) * 4.6 - 1, 'lilac', 2); }   // 도는 자취
};
AA_DRAW.acc_nk_n09 = K => {   // 피뢰 목걸이 (구리 막대): 구리 사슬에 매단 끝이 뾰족한 구리 피뢰침, 몸통을 감은 구리 줄, 끝에 내려앉은 작은 번개
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  for (let k = 0; k < 18; k++) { const [x, y] = cord(k / 17); K.shape(aaEll(x, y, .9, .9), 'copper', { n: 'dome', bevel: .3, lift: .05, shine: .6 }); }   // 구리 사슬
  K.shape(aaEll(16, 13.6, 2.2, 1.6), 'copper', { n: 'dome', bevel: .5, lift: .2, shine: 1, sharp: 7 });   // 고리
  K.shape(aaPoly([[14.6, 15], [17.4, 15], [17, 26], [16, 30.4], [15, 26]]), 'copper', { n: 'cylx', bevel: .6, lift: .2, shine: 1, sharp: 8 });   // 피뢰침
  for (let y = 16.4; y < 25; y += 1.6) K.line(14.6, y, 17.4, y + .8, 'brass', 4);   // 감은 구리 줄
  K.shape(aaEll(16, 15.6, 2.4, 1.2), 'brass', { n: 'cyly', bevel: .3, lift: .3, shine: 1 });
  aaBoltM(K, [[22.4, 22], [20, 25.4], [21.4, 26.4], [17.2, 30]], 'sky', 5); aaBoltM(K, [[10, 24], [12.6, 26.6], [11.2, 27.6], [15, 30]], 'sky', 4);   // 내려앉은 번개
  K.px(16, 30.6, 'snow', 5);
};
AA_DRAW.acc_nk_003 = K => {   // 피뢰 목걸이 (검은 돌): 검은 끈에 꿴 매끈한 검은 돌, 돌 속을 기어다니는 푸른 번개 결, 둘레에 이는 작은 정전기
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 11]; };
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(cord(k / 12));
  K.tube(pts, .55, 'jet', { lift: .05 });
  for (const t of [.3, .7]) { const [x, y] = cord(t); K.shape(aaEll(x, y + .3, 1.3, 1.3), 'sky', { n: 'dome', bevel: .4, lift: .15, shine: 1 }); }
  K.line(16, 12, 16, 14.6, 'jet', 4);
  K.shape(aaEll(16, 21, 6.4, 7), 'obsidian', { n: 'dome', bevel: 1.4, lift: .1, shine: 1, sharp: 7 });   // 검은 돌
  aaBoltM(K, [[13, 17], [15.6, 19.6], [14.4, 21.4], [17.4, 23.4], [16.4, 25.6]], 'sky', 5); aaBoltM(K, [[15.6, 19.6], [19, 18.4]], 'sky', 4); aaBoltM(K, [[17.4, 23.4], [19.6, 24.4]], 'sky', 3);   // 기어다니는 번개 결
  for (const [x, y, k] of [[8.4, 18, 4], [23.6, 16.4, 4], [9.4, 26, 3], [22.6, 27.4, 3]]) K.px(x, y, 'sky', k);   // 정전기
  K.px(13.6, 17.6, 'snow', 5);
};
AA_DRAW.acc_nk_n10 = K => {   // 별무리 목걸이: 가는 은사슬에 줄지어 매단 별 보석 다섯 (가운데가 가장 크고, 하나씩 반짝)
  const cord = t => { const a = Math.PI * (1 - t); return [16 + Math.cos(a) * 12.4, 1 + Math.sin(a) * 12]; };
  const pts = []; for (let k = 0; k <= 14; k++) pts.push(cord(k / 14));
  K.tube(pts, .45, 'silver', { lift: .05, shine: 1 });
  const star = (x, y, R, m) => { const P = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .44 : R; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } K.shape(aaPoly(P), m, { n: 'dome', bevel: .6, lift: .3, shine: 1, sharp: 9 }); };
  for (const [t, R, m] of [[.3, 2.6, 'lilac'], [.4, 3, 'sky'], [.6, 3, 'sky'], [.7, 2.6, 'lilac']]) { const [x, y] = cord(t); K.line(x, y, x, y + 2, 'silver', 3); star(x, y + 3.6, R, m); }
  K.line(16, 13, 16, 15.4, 'silver', 4); star(16, 20.4, 5.4, 'gold'); K.px(14.8, 19, 'snow', 5);
  aaStar4(K, 25.6, 24.6, 1.4, 'snow', 5); aaStar4(K, 6.4, 22.4, 1.2, 'snow', 4);
};
AA_DRAW.acc_rl_n09 = K => {   // 병 속의 번개: 코르크로 막은 둥근 유리병 속에 갇혀 갈래갈래 번쩍이는 번개, 병목에 감은 구리 줄, 병 밖으로 새는 작은 불꽃
  K.shape(aaRRect(16, 5.2, 5.4, 3.6, 1, 0), 'wool', { n: 'cyly', bevel: .6, lift: .2 });   // 코르크
  K.shape(aaRRect(16, 8.6, 4.4, 3.6, .6, 0), 'ice', { n: 'cyly', bevel: .4, lift: .1, shine: 1 });   // 병목
  K.line(13.6, 8, 18.4, 8.8, 'copper', 4).line(13.6, 9.6, 18.4, 10.4, 'copper', 4);   // 구리 줄
  K.shape(aaEll(16, 19.6, 9.4, 9.4), 'storm', { n: 'dome', bevel: 1.2, lift: 0, tex: (x, y) => .1 - Math.hypot(x - 16, y - 19.6) * .04 });   // 병 속 먹구름
  aaBoltM(K, [[15, 11.6], [17.6, 15.4], [14.6, 18], [18.4, 21.6], [15.6, 25], [17.6, 28]], 'snow', 5); aaBoltM(K, [[17.6, 15.4], [21.6, 16.6], [23.4, 20]], 'sky', 5); aaBoltM(K, [[14.6, 18], [10.6, 20.4], [9.6, 24]], 'sky', 4); aaBoltM(K, [[18.4, 21.6], [21, 25.6]], 'sky', 4);   // 번개
  K.shape(aaAnd(aaEll(16, 19.6, 9.4, 9.4), aaNot(aaEll(16.6, 20.2, 8.4, 8.4))), 'ice', { n: 'flat', bevel: 0, lift: .2, edge: false, tex: (x, y) => (x < 16 ? .2 : -.2) });   // 유리 테
  K.px(11, 14, 'snow', 5).px(10.2, 15.4, 'snow', 4).px(12, 13, 'snow', 4);   // 유리 빛
  aaBoltM(K, [[24.6, 12], [27, 9.6], [26.4, 8], [28.6, 5.6]], 'sky', 4);   // 새는 불꽃
};
AA_DRAW.acc_rl_n10 = K => {   // 떨어진 별 부스러기: 하늘에서 떨어져 부서진 별 조각 셋 (금빛으로 빛나는 날카로운 결정), 조각 둘레의 반짝이는 별가루
  for (const [cx, cy, s, a] of [[13, 19, 7.4, -.3], [22.4, 12.4, 5, .5], [21.6, 25, 4.4, -.9]]) {
    const pts = [[0, -1], [.5, -.2], [.32, .8], [-.36, .7], [-.5, -.1]].map(([x, y]) => [cx + (x * Math.cos(a) - y * Math.sin(a)) * s, cy + (x * Math.sin(a) + y * Math.cos(a)) * s]);
    K.shape(aaPoly(pts), 'gold', { n: 'dome', bevel: .8, lift: .2, shine: 1, sharp: 9, tex: (x, y) => (Math.hypot(x - cx, y - cy) < s * .3 ? .3 : 0) });   // 별 조각
    K.line(pts[0][0], pts[0][1], (pts[2][0] + pts[3][0]) / 2, (pts[2][1] + pts[3][1]) / 2, 'gold', 5);
  }
  for (const [x, y, k] of [[6, 9, 5], [27.4, 21, 4], [8.6, 28.4, 4], [27, 5, 3], [17, 7, 3], [4.6, 20.4, 3]]) K.px(x, y, k > 4 ? 'snow' : 'gold', k);
  aaStar4(K, 6, 9, 1.4, 'gold', 5); aaStar4(K, 27.4, 21, 1.2, 'gold', 4);
};
AA_DRAW.acc_rl_004 = K => {   // 떠도는 점 결정: 공중에 뜬 보랏빛 팔면체 결정 (면마다 디더 무늬), 아래 끝이 점으로 흩어지며 떨어지고 다시 모여드는 빛 알갱이
  const top = [[16, 2.6], [24.4, 13.6], [16, 16.4], [7.6, 13.6]], bot = [[7.6, 13.6], [16, 16.4], [24.4, 13.6], [16, 25]];
  K.shape(aaPoly(top), 'lilac', { n: (x, y) => [x < 16 ? -.5 : .4, -.6, .7], bevel: .6, lift: .1, shine: 1, sharp: 8, tex: (x, y) => ((x + y) % 2 && x > 16 ? -.25 : 0) });   // 위 면
  K.shape(aaPoly(bot), 'night', { n: (x, y) => [x < 16 ? -.5 : .4, .5, .7], bevel: .6, lift: .1, tex: (x, y) => ((x + y) % 2 ? .3 : 0) - (aaHash(x | 0, y | 0) < (y - 16) / 12 ? .4 : 0) });   // 아래 면 (디더로 흩어짐)
  K.line(16, 2.6, 16, 16.4, 'lilac', 5);
  for (const [x, y, k] of [[14.4, 26.6, 4], [17.6, 27.4, 3], [15.4, 28.8, 4], [12.6, 28, 2], [19.4, 29.6, 3], [16.6, 30.6, 2], [11.4, 30.4, 2]]) K.px(x, y, 'lilac', k);   // 흩어지는 점
  for (const [x, y, k] of [[5, 6, 4], [27, 5.4, 3], [26.6, 22, 3], [5.6, 21, 3]]) K.px(x, y, 'lilac', k);   // 모여드는 점
};
function iconPixels(baseId) {
  { const aa = armorArt(baseId); if (aa) return aa; }   // 방어구·장신구 중 따로 그린 것 (12/10)
  const art = weaponArt(baseId);   // 무기는 32x32로 바로 그린 그림, 나머지는 16x16을 Scale2x로 키운다
  const PAL = art ? art.pal : iconPal(baseId), col = c => PAL[c] || ICON_RGB[c];
  const g = art ? null : iconGrid(baseId).map(r => r.map(c => c === 'k' ? '.' : c));   // the old black outline is redrawn below
  const N = 32, up = art ? art.grid : Array.from({ length: N }, () => Array(N).fill('.'));
  const at = (x, y) => (x < 0 || y < 0 || x > 15 || y > 15 ? '.' : g[y][x]);
  if (!art) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {   // Scale2x
    const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), Cc = at(x - 1, y), D = at(x, y + 1);
    let e0 = P, e1 = P, e2 = P, e3 = P;
    if (Cc === A && Cc !== D && A !== B) e0 = A;
    if (A === B && A !== Cc && B !== D) e1 = B;
    if (D === Cc && D !== B && Cc !== A) e2 = Cc;
    if (B === D && B !== A && D !== Cc) e3 = D;
    up[y * 2][x * 2] = e0; up[y * 2][x * 2 + 1] = e1; up[y * 2 + 1][x * 2] = e2; up[y * 2 + 1][x * 2 + 1] = e3;
  }
  // depth: steps to the nearest empty pixel (capped), for a rounded bevel
  const depth = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (up[y][x] === '.') continue;
    let d = 4;
    for (let r = 1; r <= 4 && d === 4; r++) for (let dy = -r; dy <= r && d === 4; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= N || Y >= N || up[Y][X] === '.') { d = r; break; } }
    depth[y][x] = d;
  }
  const empty = (x, y) => x < 0 || y < 0 || x >= N || y >= N || up[y][x] === '.';
  const metal = c => !art && 'sSdxcCi'.includes(c);
  const out = Array.from({ length: N }, () => Array(N).fill(null));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = up[y][x]; if (c === '.') continue;
    const base = col(c);
    if (art && WA_GLOW.has(c)) { out[y][x] = base.slice(); continue; }   // 빛나는 부분은 그늘 없이
    // facing the light (upper left) vs away (lower right), and the bevel
    let l = 0;
    if (empty(x - 1, y) || empty(x, y - 1) || empty(x - 1, y - 1)) l += .32;
    if (empty(x + 1, y) || empty(x, y + 1) || empty(x + 1, y + 1)) l -= .34;
    l += (Math.min(depth[y][x], 3) - 1.5) * .06;
    l += ((N - x) + (N - y)) / (2 * N) * .22 - .11;   // a soft gradient across the whole item
    if (metal(c) && (x + y) % 9 === 0 && depth[y][x] >= 2) l += .35;   // glints along metal
    l += ICON_BAYER[(y & 3) * 4 + (x & 3)] * .16;
    const k = Math.round(l * 4) / 4;   // stepped, the way pixel art is shaded
    const warm = [255, 236, 190], cool = [60, 46, 96];
    const tgt = k >= 0 ? warm : cool, m = Math.min(.55, Math.abs(k) * .75);
    out[y][x] = base.map((v, i) => Math.round(v * (1 + k * .55) * (1 - m * .35) + tgt[i] * m * .35)).map(v => Math.max(0, Math.min(255, v)));
  }
  // coloured outline: the neighbour's colour, much darker; darkest on the shadow side
  const ring = Array.from({ length: N }, () => Array(N).fill(null));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (out[y][x]) continue;
    let src = null, shade = .28;
    for (const [dx, dy, sh] of [[1, 0, .34], [0, 1, .34], [-1, 0, .2], [0, -1, .2]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && out[Y][X]) { src = out[Y][X]; shade = sh; break; } }
    if (src) ring[y][x] = src.map((v, i) => Math.round(v * shade + [28, 18, 34][i] * .5));
  }
  // 고도화(11/28): punchier colour, inner lines between parts, a crisp near-black outer edge, a gem on boss and late items
  const lum = q => q[0] * .3 + q[1] * .55 + q[2] * .15;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = out[y][x]; if (!q) continue; const L = lum(q); out[y][x] = q.map(v => Math.max(0, Math.min(255, Math.round(L + (v - L) * 1.3 + (v - 128) * .12)))); }
  // selout: where two different materials meet, the lower/right one gets a dark seam, so blade, guard and grip read apart
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    if (!out[y][x] || ring[y][x]) continue;
    const c = up[y][x];
    for (const [dx, dy] of [[-1, 0], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0) continue; const o = up[Y][X]; if (o === '.' || o === c || ring[Y][X]) continue;
      if (art && (WA_GLOW.has(c) || WA_GLOW.has(o) || WA_MAT[c] === WA_MAT[o])) continue;   // 같은 재질 안(날 빛·그늘)은 이음매 없이
      if (Math.abs(lum(col(o)) - lum(col(c))) > 28) { out[y][x] = out[y][x].map(v => Math.round(v * .62)); break; } }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ring[y][x]) { const q = ring[y][x]; out[y][x] = [Math.round(q[0] * .45 + 10), Math.round(q[1] * .45 + 6), Math.round(q[2] * .45 + 16)]; }
  const b = typeof BASES !== 'undefined' ? BASES[baseId] : null;
  if (b && !art && (b.fixed || (b.region || 0) >= 3)) {   // a cut gem where the item is thickest: dark rim, bright core, a white glint
    let gx = -1, gy = -1, best = -1;
    for (let y = 4; y < N - 4; y++) for (let x = 4; x < N - 4; x++) if (out[y][x] && !ring[y][x] && depth[y][x] > best) { best = depth[y][x]; gx = x; gy = y; }
    if (gx >= 0 && best >= 2) {
      const gc = typeof iconAccent === 'function' ? iconAccent(baseId) : [220, 60, 80];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) out[gy + dy][gx + dx] = gc.map(v => Math.min(255, Math.round(v * 1.15 + 20)));
      for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [1, -1], [-1, 1], [2, 1], [0, 2], [1, 2]]) if (out[gy + dy] && out[gy + dy][gx + dx]) out[gy + dy][gx + dx] = gc.map(v => Math.round(v * .35));
      out[gy][gx] = [255, 255, 240];
    }
  }
  return out;
}
function iconURL(baseId) {
  if (iconCache.has(baseId)) return iconCache.get(baseId);
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const cx = c.getContext('2d'), img = cx.createImageData(32, 32), P = iconPixels(baseId);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const q = P[y][x]; if (!q) continue; const i = (y * 32 + x) * 4; img.data[i] = q[0]; img.data[i + 1] = q[1]; img.data[i + 2] = q[2]; img.data[i + 3] = 255; }
  cx.putImageData(img, 0, 0);
  const url = c.toDataURL();
  iconCache.set(baseId, url);
  return url;
}
const rarOf = it => it.unid ? { ...RARITY[UNID_RAR], css: UNID_COL, rgb: UNID_RGB, name: '미확인' } : isSet(it) ? { ...RARITY[it.rarity], css: SET_CSS, rgb: SET_RGB, name: SETS[it.set].name + ' 세트' } : RARITY[it.rarity];
