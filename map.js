'use strict';
// The Moss Forest: three areas, each its own map, laid out fresh for every run from a seed.
// A map is open clearings joined by winding paths; everything else is thick forest. The main trail runs from the
// entrance to the exit, both somewhere on the rim of the map and different every run; side trails branch off to
// dead-end hollows, some looping back.
window.ZONES = [
  { id: 'forest1', name: '이끼 숲 어귀', base: 1, spores: false, ruins: false, pois: ['camp', 'stones', 'log'], light: 'dusk' },   // light: 해질녘 (game.js duskPass)
  { id: 'forest2', name: '포자 골짜기', base: 3, spores: true, ruins: false, pois: ['mushring', 'camp', 'log'] },
  { id: 'forest3', name: '무너진 사당', base: 5, spores: true, ruins: true, pois: ['stones', 'mushring', 'camp'] },
  // 거미 동굴 (12/2 새 던전): 사당 뒤 바위틈으로 내려가면 나오는 거미 굴. Lv 7~11, 속성 없음(독), 주제 '발이 묶이지 않기'.
  // 오르둔을 쓰러뜨리면 열리고, 거미 여왕 아르케나를 쓰러뜨려야 늪으로 나가요. den: 굴처럼 그리고 굴의 몹·빛을 써요 (dungeon.js)
  // maze (12/12): 열린 굴이 아니라 굽이진 굴길·갈림 굴·막다른 굴방으로 된 미로 (generateMaze), 빛이 없으면 캄캄해요 (cavedark.js). 고블린·오우거 굴은 그들이 세운 횃불 굴방(camp)만 밝아요
  { id: 'spider1', name: '거미줄 굴 어귀', base: 7, region: 8, kinds: ['spider', 'spitter'], pois: ['cocoons', 'bones', 'eggs'], den: 'spider', maze: true },
  { id: 'spider2', name: '여왕의 고치 방', base: 9, region: 8, kinds: ['spider', 'spitter', 'spider'], pois: ['cocoons', 'eggs', 'bones'], den: 'spider', boss: 'brood', maze: true },
  // 안개 늪: behind the shrine the forest sinks into a fog-bound marsh
  // 기획: 안개 늪 Lv 8~16 (12/2 거미 동굴이 앞에 들어와 10~16), 냉기 지역, 주제 '끌려가지 않기'. 구역 1은 일반 적 2종, 구역 2부터 3종 + 정예
  { id: 'marsh1', name: '안개 늪 어귀', base: 10, region: 1, elem: 'cold', kinds: ['toad', 'lancer'], pois: ['wreck', 'stilts', 'camp'], ferry: true },
  { id: 'marsh2', name: '썩은 갈대밭', base: 12, region: 1, elem: 'cold', kinds: ['toad', 'lancer', 'wisp'], pois: ['stilts', 'wreck', 'stones'] },
  { id: 'marsh3', name: '검은물 웅덩이', base: 14, region: 1, elem: 'cold', kinds: ['toad', 'lancer', 'wisp'], pois: ['wreck', 'stilts'], lighthouse: true, boss: 'queen' },
  // 고블린 소굴 (12/2 새 던전 둘째): 늪 둑 너머 바위산 속 땅굴. Lv 15~19, 주제 '떼로 몰려오는 졸개'. 두르감을 쓰러뜨리면 열리고,
  // 고블린 왕 짤그락을 쓰러뜨려야 협곡으로 나가요. 왕은 금화 더미 속에 숨어 부하들만 내보내다 가끔 튀어나와요 (dungeon.js)
  { id: 'goblin1', name: '고블린 굴 어귀', base: 15, region: 9, kinds: ['gobgrunt', 'gobbomber', 'gobgrunt', 'gobshield'], pois: ['junk', 'stew', 'bones'], den: 'goblin', maze: true },
  { id: 'goblin2', name: '짤그락의 보물굴', base: 17, region: 9, kinds: ['gobgrunt', 'gobbomber', 'gobshield', 'gobdrum'], pois: ['junk', 'hoard', 'stew'], den: 'goblin', boss: 'gobking', maze: true },
  // 붉은 협곡: past the queen's pools the ground dries out into orange cliffs and an old riverbed
  // 기획: Lv 16~24 (12/2 고블린 소굴이 앞에 들어와 18~24), 불 지역, 주제 '단단한 적'. 고블린 왕을 쓰러뜨리면 열림
  { id: 'canyon1', name: '협곡 어귀', base: 18, region: 2, elem: 'fire', kinds: ['beetle', 'raider'], pois: ['bones', 'cart', 'tower'] },
  { id: 'canyon2', name: '마른 강바닥', base: 20, region: 2, elem: 'fire', kinds: ['beetle', 'bat', 'raider'], pois: ['cart', 'tower', 'bones'] },
  { id: 'canyon3', name: '붉은등 둥지', base: 22, region: 2, elem: 'fire', kinds: ['beetle', 'bat', 'raider'], pois: ['bones', 'tower'], boss: 'redback' },
  // 모래 바다 (12/2 새 던전 셋째): 협곡 남쪽 끝에서 이어지는 사막. Lv 24~28, 불, 주제 '땅 밑과 떼'. 붉은등을 쓰러뜨리면 열리고,
  // 모래고래 우르사크를 쓰러뜨려야 성채로 가는 길이 열려요. 땅속에서 튀어나오는 전갈·독사·개미지옥, 낙타 탄 도적 떼 (dungeon.js)
  { id: 'desert1', name: '불모래 언덕', base: 24, region: 10, elem: 'fire', kinds: ['scorp', 'viper', 'scorp'], pois: ['caravan', 'oasis', 'pillars'], desert: true },
  { id: 'desert2', name: '고래뼈 분지', base: 26, region: 10, elem: 'fire', kinds: ['scorp', 'viper', 'scorp', 'viper'], pois: ['pillars', 'caravan', 'oasis'], desert: true, boss: 'sandwhale' },
  // 검은 돛 해적선 (12/3 새 사냥터): 나루 앞바다에 닻을 내린 거대한 해적선 한 척이 구역 전체. Lv 27, 속성 없음(바닷물에 젖어 번개에 약해요),
  // 주제 '갑판 위 난전'. 걸어서는 못 가고 나루터의 해적 사냥선을 타요(우르사크를 쓰러뜨리면 떠요). 붉은수염 선장 모르그를 쓰러뜨려야
  // 성채로 가는 길이 열려요. sea: 땅은 배 모양(generateSea), 그 밖은 모두 바다 (dungeon.js)
  { id: 'pirate1', name: '검은 돛 해적선', base: 27, region: 12, kinds: ['pcutlass', 'pgunner', 'pcutlass', 'pharpoon'], pois: ['cargo', 'galley', 'capstan'], sea: true, boss: 'corsair' },
  // 무너진 성채 (기획 4): 폭풍 속 폐허 성. Lv 24~32 (12/2 사막이 앞에 들어와 28~32), 번개, 주제 '막는 적'. 우르사크를 쓰러뜨리면 열림
  { id: 'castle1', name: '무너진 성문', base: 28, region: 4, elem: 'light', kinds: ['warden', 'armor'], pois: ['stones', 'cairn', 'camp'] },
  { id: 'castle2', name: '번개 맞은 탑', base: 30, region: 4, elem: 'light', kinds: ['warden', 'armor', 'xbow'], pois: ['stones', 'bones', 'camp'] },
  { id: 'castle3', name: '빈 왕좌의 방', base: 32, region: 4, elem: 'light', kinds: ['warden', 'armor', 'xbow'], pois: ['stones', 'cairn'], boss: 'lord' },
  // 서리 고원 (기획 5): Lv 32~40 (12/2 33~37), 냉기, 주제 '움직임 제한'. 성주를 쓰러뜨리면 열림
  { id: 'frost1', name: '눈보라 고개', base: 33, region: 3, elem: 'cold', kinds: ['wolf', 'golem'], pois: ['cairn', 'mammoth', 'stones'] },
  { id: 'frost2', name: '얼어붙은 호수', base: 35, region: 3, elem: 'cold', kinds: ['wolf', 'golem', 'wisp'], pois: ['icefall', 'cairn', 'camp'], lake: true },   // lake: 큰 공터 하나가 통째로 얼음판 (game.js placeObstacles)
  { id: 'frost3', name: '거인의 옥좌', base: 37, region: 3, elem: 'cold', kinds: ['wolf', 'golem', 'wisp'], pois: ['mammoth', 'icefall'], boss: 'frost' },
  // 오우거 동굴 (12/2 새 던전 넷째): 고원 아래 산속을 뚫고 화산 쪽으로 이어지는 따뜻한 큰 굴. Lv 39~42, 속성 없음, 주제 '묶이고 약해지기'.
  // 이스베른을 쓰러뜨리면 열리고, 대족장 바르곤을 쓰러뜨려야 화산으로 나가요. 몽둥이꾼·투석꾼·주술사(속박·저주)·토템, 정예 두머리 오우거 (dungeon.js)
  { id: 'ogre1', name: '뼈 무덤 굴', base: 39, region: 11, kinds: ['ogre', 'ogreshaman', 'ogre'], pois: ['firepit', 'bonepile', 'hides'], den: 'ogre', maze: true },
  { id: 'ogre2', name: '대족장의 연회 동굴', base: 41, region: 11, kinds: ['ogre', 'ogrethrow', 'ogreshaman', 'ogre'], pois: ['firepit', 'altar', 'bonepile', 'hides'], den: 'ogre', boss: 'ogrechief', maze: true },
  // 잿빛 화산 (기획 6): Lv 40~48 (12/2 오우거 동굴이 앞에 들어와 43~47), 불, 주제 '바닥 피하기'. 바르곤을 쓰러뜨리면 열림
  { id: 'volcano1', name: '재 내리는 비탈', base: 43, region: 5, elem: 'fire', kinds: ['slime', 'crow'], pois: ['bones', 'cairn', 'camp'] },
  { id: 'volcano2', name: '용암 갈라진 틈', base: 45, region: 5, elem: 'fire', kinds: ['slime', 'crow', 'obsidian'], pois: ['bones', 'stones', 'cart'], lavaField: true },   // lavaField: 공터 하나가 용암 지대
  { id: 'volcano3', name: '분화구', base: 47, region: 5, elem: 'fire', kinds: ['slime', 'crow', 'obsidian'], pois: ['bones', 'cairn'], boss: 'ashlord' },
  // 폭풍 첨탑 (기획 7): Lv 48~55 (12/2 49~53), 번개, 주제 '높은 곳 싸움'
  { id: 'storm1', name: '구름 계단', base: 49, region: 6, elem: 'light', kinds: ['thunderbird', 'stoneguard'], pois: ['cairn', 'stones', 'camp'] },
  { id: 'storm2', name: '떠 있는 발판', base: 51, region: 6, elem: 'light', kinds: ['thunderbird', 'stoneguard', 'windsprite'], pois: ['stones', 'cairn', 'tower'], float: true },   // float: 길 밖이 숲이 아니라 하늘 (떠 있는 섬)
  { id: 'storm3', name: '첨탑 꼭대기', base: 53, region: 6, elem: 'light', kinds: ['thunderbird', 'stoneguard', 'windsprite'], pois: ['cairn', 'stones'], boss: 'stormward', float: true },
  // 별빛 틈 (기획 8): Lv 55~60, 세 속성 모두, 주제 '모두 섞기'
  { id: 'rift1', name: '깨진 밤하늘', base: 55, region: 7, elem: 'all', kinds: ['mote', 'mirror'], pois: ['stones', 'cairn', 'icefall'] },
  { id: 'rift2', name: '별 부스러기 길', base: 56, region: 7, elem: 'all', kinds: ['mote', 'mirror', 'shard'], pois: ['stones', 'mammoth', 'cairn'], float: true },
  { id: 'rift3', name: '틈의 중심', base: 58, region: 7, elem: 'all', kinds: ['mote', 'mirror', 'shard'], pois: ['stones', 'icefall'], boss: 'rift', float: true },
  // 악몽의 둥지 (12/12, 종결 보스 — nightmare.js): 길 위의 구역이 아니라 마을 균열 입구에서만 가요. 별빛 틈 아래 떠 있는 둥근 살덩이 투기장 하나
  // 12/13: 그 앞에 악마의 성(nmkeep.js) — 중간보스 셋을 쓰러뜨려야 둥지로 가는 봉인문이 열려요
  { id: 'nightmare', name: '악몽의 둥지', base: 60, region: 7, elem: 'all', kinds: [], pois: [], float: true, nm: true, nmd: 'nest' },
  // 12/13 사용자: "중간보스를 각각 던전 하나씩으로 하자" — 악몽의 성 날개 셋이 저마다 던전 하나(중간보스 하나씩), 셋을 다 깨면 둥지가 열려요 (nightmare.js DUNS)
  { id: 'nmPit', name: '악몽의 성 · 불구덩이', base: 60, region: 7, elem: 'all', kinds: [], pois: [], float: true, nm: true, nmd: 'pit' },
  { id: 'nmBattery', name: '악몽의 성 · 포대', base: 60, region: 7, elem: 'all', kinds: [], pois: [], float: true, nm: true, nmd: 'battery' },
  { id: 'nmGallery', name: '악몽의 성 · 기사의 회랑', base: 60, region: 7, elem: 'all', kinds: [], pois: [], float: true, nm: true, nmd: 'gallery' },
];
window.REGIONS = [{ name: '이끼 숲', verb: '숲을 그리는 중…' }, { name: '안개 늪', verb: '늪을 그리는 중…' }, { name: '붉은 협곡', verb: '협곡을 깎는 중…' }, { name: '서리 고원', verb: '눈을 뿌리는 중…' }, { name: '무너진 성채', verb: '성벽을 쌓는 중…' }, { name: '잿빛 화산', verb: '용암을 붓는 중…' }, { name: '폭풍 첨탑', verb: '구름을 모으는 중…' }, { name: '별빛 틈', verb: '별을 흩뿌리는 중…' },
  { name: '거미 동굴', verb: '거미줄을 치는 중…', den: 'spider' }, { name: '고블린 소굴', verb: '땅굴을 파는 중…', den: 'goblin' },
  { name: '모래 바다', verb: '모래를 쌓는 중…' }, { name: '오우거 동굴', verb: '모닥불을 피우는 중…', den: 'ogre' },
  { name: '검은 돛 바다', verb: '돛을 올리는 중…' }];
// 맵 넓이 2배 (면적): every length below is stretched by MAP_K = √2
window.MAP_K = 1.42;
// 길 짜는 법의 판 번호: 바뀌면 예전 저장의 구역 씨앗을 새로 뽑는다 (2 = 12/1 시작·출구 랜덤, 3 = 12/2 지형 장치·보스방 길목)
window.MAP_V = 3;
// 마을과 보스방은 한 번 더 넓게 (12/1): 면적 2배 = 길이 ×√2
window.ROOM_K = Math.SQRT2;
window.BOSS_ROOM_R = 12 * ROOM_K;
window.MAP_BOUNDS = { x0: -6, x1: Math.round(108 * MAP_K), y0: -Math.round(32 * MAP_K), y1: Math.round(32 * MAP_K) };
window.POI_NAMES = { camp: '버려진 야영지', stones: '선돌 고리', log: '쓰러진 거목', mushring: '빛버섯 고리', ruins: '무너진 사당', holes: '검은물 둥지',
  wreck: '부서진 나룻배', stilts: '버려진 장대집', lighthouse: '가라앉은 등대', bones: '거인의 뼈', cart: '버려진 광차', tower: '약탈자 망루', icefall: '얼어붙은 폭포', mammoth: '얼음 속 거수', cairn: '눈 덮인 돌탑',
  cocoons: '매달린 고치들', eggs: '빛나는 알 무더기', junk: '고블린 고물 더미', hoard: '훔친 보물 더미', stew: '끓는 고블린 솥',
  firepit: '오우거 모닥불', bonepile: '거수의 뼈 무더기', hides: '가죽 천막', altar: '주술 제단' };

// 지형 장치 (12/2): 지역마다 큰 길을 한 번 가로지르는 띠 하나 — 숲 개울, 늪 물길, 협곡 낭떠러지, 고원 얼음 틈, 성채 해자, 화산 용암 강,
// 첨탑 구름 낭떠러지, 별빛 틈. 다리 하나로만 건너요: 옆길·옆 공터·고리 길은 이 띠를 피해서 깔아서 다리가 길목이 돼요.
// hw: 띠 반폭(칸), bw: 다리 반폭. 그림·막힘·떨어뜨리기는 game.js (gapEdge·pitColor·buildBridges·pitFall)
window.GAP_OF = {
  0: { kind: 'stream', hw: 1.6, bw: 1.35, name: '개울', bridge: '나무다리' }, 1: { kind: 'channel', hw: 2.1, bw: 1.3, name: '검은 물길', bridge: '널다리' },
  2: { kind: 'gorge', hw: 2.5, bw: 1.25, name: '협곡 낭떠러지', bridge: '밧줄 다리' }, 3: { kind: 'crevasse', hw: 2.1, bw: 1.4, name: '얼음 틈', bridge: '얼음 다리' },
  4: { kind: 'moat', hw: 2.0, bw: 1.6, name: '해자', bridge: '돌다리' }, 5: { kind: 'lava', hw: 2.2, bw: 1.5, name: '용암 강', bridge: '현무암 다리' },
  6: { kind: 'sky', hw: 2.7, bw: 1.3, name: '구름 낭떠러지', bridge: '밧줄 다리' }, 7: { kind: 'void', hw: 2.5, bw: 1.3, name: '별빛 틈', bridge: '빛의 다리' },
  8: { kind: 'chasm', hw: 2.3, bw: 1.25, name: '깊은 틈', bridge: '거미줄 다리' },
  9: { kind: 'shaft', hw: 2.2, bw: 1.3, name: '갱도 구덩이', bridge: '널빤지 다리' },
  10: { kind: 'sink', hw: 2.4, bw: 1.3, name: '모래 구렁', bridge: '밧줄 다리' },
  11: { kind: 'spring', hw: 2.2, bw: 1.45, name: '끓는 온천 골', bridge: '돌판 다리' },
  12: { kind: 'sea', hw: 0, bw: 1.05, name: '바다', bridge: '건널판' },   // 띠는 없고, 배 밖이 모두 바다 (generateSea)
};
// 선분·꺾은선 계산 (map.js와 game.js가 같이 써요). 점은 [x, y]나 {x, y}
window.GEO = (() => {
  const X = p => p.x ?? p[0], Y = p => p.y ?? p[1];
  const segD = (x, y, a, b) => { const ax = X(a), ay = Y(a), dx = X(b) - ax, dy = Y(b) - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  const side = (a, b, c) => (X(b) - X(a)) * (Y(c) - Y(a)) - (Y(b) - Y(a)) * (X(c) - X(a));
  const cross = (a, b, c, d) => side(c, d, a) * side(c, d, b) < 0 && side(a, b, c) * side(a, b, d) < 0;   // ab와 cd가 서로 가로지름
  const pd = (pts, x, y) => { let m = 1e9; for (let k = 1; k < pts.length; k++) m = Math.min(m, segD(x, y, pts[k - 1], pts[k])); return m; };
  const hits = (pts, a, b) => { let n = 0; for (let k = 1; k < pts.length; k++) if (cross(a, b, pts[k - 1], pts[k])) n++; return n; };
  const ssd = (a, b, c, d) => cross(a, b, c, d) ? 0 : Math.min(segD(X(a), Y(a), c, d), segD(X(b), Y(b), c, d), segD(X(c), Y(c), a, b), segD(X(d), Y(d), a, b));
  const psd = (pts, a, b) => { let m = 1e9; for (let k = 1; k < pts.length; k++) m = Math.min(m, ssd(a, b, pts[k - 1], pts[k])); return m; };
  return { segD, cross, pd, hits, psd };
})();

// 구역 이름표 (12/2 새 던전): 구역은 차례(번호)로 저장돼요. 사이에 새 구역이 끼면 번호가 밀리니, 저장할 때 그때의 이름표 줄(zids)을
// 같이 적어 두고 불러올 때 지금 줄에 맞춰 옮겨요. zids가 없는 예전 저장은 처음 24구역 줄(LEGACY_ZONE_IDS)로 봐요.
window.LEGACY_ZONE_IDS = ['forest1', 'forest2', 'forest3', 'marsh1', 'marsh2', 'marsh3', 'canyon1', 'canyon2', 'canyon3', 'castle1', 'castle2', 'castle3',
  'frost1', 'frost2', 'frost3', 'volcano1', 'volcano2', 'volcano3', 'storm1', 'storm2', 'storm3', 'rift1', 'rift2', 'rift3'];
window.zoneIds = () => ZONES.map(Z => Z.id);
// 저장의 구역 번호 z를 지금 번호로 (마을 -1 등 음수·없는 값은 그대로, 없어진 구역은 0)
window.zoneNow = (c, z) => { if (typeof z !== 'number' || z < 0) return z; const old = (c && c.zids) || LEGACY_ZONE_IDS, j = ZONES.findIndex(Z => Z.id === old[z]); return j >= 0 ? j : 0; };
window.migrateZones = c => {
  const old = c.zids || LEGACY_ZONE_IDS, now = zoneIds();
  if (old.join() !== now.join()) {
    const mz = z => zoneNow(c, z);
    c.zone = mz(c.zone);
    c.ways = [...new Set((c.ways || [0]).map(mz))];
    if (c.seeds) { const s = now.map(() => 1 + Math.floor(Math.random() * 1e6)); old.forEach((id, i) => { const j = now.indexOf(id); if (j >= 0 && c.seeds[i] != null) s[j] = c.seeds[i]; }); c.seeds = s; }
    const rk = k => typeof k === 'string' ? k.replace(/^(\D*)(\d+):/, (m, p, z) => p + mz(+z) + ':') : k;   // 'c3:seed:i' (상자·발견), '3:seed:x,y' (잡은 보스)
    for (const f of ['opened', 'found', 'bossGone']) if (Array.isArray(c[f])) c[f] = c[f].map(rk);
    if (c.portal && typeof c.portal.zone === 'number') c.portal.zone = mz(c.portal.zone);
  }
  c.zids = now;
  return c;
};

// 씨앗 난수로 섞기(피셔-예이츠). 12/7: 예전엔 sort(() => R() - .5)로 섞었는데, 무작위 비교 정렬은 엔진마다(같은 크롬도 처음 몇 번과 그 뒤가) 비교 횟수·순서가 달라
// 같은 씨앗인데 곁길·공터·상자 자리가 기기마다·부를 때마다 달랐어요(파티 두 화면 지도가 어긋난 큰 원인)
function mapShuffle(a, R) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function mapRng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 걸어서 잇는 구역 줄: 앞·뒤 구역 (바다 구역은 빼고, 없으면 -1)
window.walkPrev = z => { for (let k = z - 1; k >= 0; k--) if (!ZONES[k].sea) return k; return -1; };
window.walkNext = z => { for (let k = z + 1; k < ZONES.length; k++) if (!ZONES[k].sea && !ZONES[k].nm) return k; return -1; };
window.generateZone = function (z, seed) {
  if (ZONES[z] && ZONES[z].nm) return generateNightmare(z, seed);
  if (ZONES[z] && ZONES[z].sea) return generateSea(z, seed);
  if (ZONES[z] && ZONES[z].maze) return generateMaze(z, seed);
  const R = mapRng(seed * 7919 + z * 104729 + 17), Z = ZONES[z], B = MAP_BOUNDS;
  const K = MAP_K;
  const clearings = [], paths = [], links = [];
  const fits = (x, y, r) => x - r > B.x0 + 2 && x + r < B.x1 - 2 && y - r > B.y0 + 2 && y + r < B.y1 - 2;
  const clear = (x, y, r, skip) => clearings.every(c => c === skip || Math.hypot(c.x - x, c.y - y) > c.r + r + 3);
  // a path that bends: two straight runs through an offset midpoint
  const bendAt = (a, b, bend) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, o = (R() - .5) * bend;
    return [mx - dy / l * o, my + dx / l * o];
  };
  const link = (a, b, bend = 6, m = bendAt(a, b, bend)) => {
    paths.push([[a.x, a.y], m], [m, [b.x, b.y]]);
    links.push([a, b]);
  };
  const segD = (x, y, a, b) => {   // a, b: [x, y] or {x, y}
    const ax = a.x ?? a[0], ay = a.y ?? a[1], dx = (b.x ?? b[0]) - ax, dy = (b.y ?? b[1]) - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  };
  // 1. the main trail (12/1: 시작·출구 자리가 매번 달라요). The entrance clearing sits somewhere on the rim of the map, the
  //    exit clearing somewhere else on the rim, and the trail winds between them: straight across, round a bend, or out and
  //    back in a wide V. It is always about as long (예전 왼쪽→오른쪽 길과 같은 길이), so every layout takes as long to cross.
  const n = 8, bossEnd = !!(Z.ruins || Z.boss), LEN = 150;
  const radii = [7]; for (let i = 1; i < n - 1; i++) radii.push(7.5 + R() * 4);
  radii.push(bossEnd ? BOSS_ROOM_R : 9);   // 보스방: 반지름 ×√2 = 면적 2배
  // a spot on the rim for a clearing of radius r, and the side of the map it faces (o: outwards)
  const rim = r => {
    const m = r + 3.5 + R() * 4, x0 = B.x0 + m, x1 = B.x1 - m, y0 = B.y0 + m, y1 = B.y1 - m, w = x1 - x0, h = y1 - y0;
    let t = R() * 2 * (w + h);
    if (t < w) return { x: x0 + t, y: y0, o: [0, -1] }; t -= w;
    if (t < h) return { x: x1, y: y0 + t, o: [1, 0] }; t -= h;
    if (t < w) return { x: x1 - t, y: y1, o: [0, 1] }; t -= w;
    return { x: x0, y: y1 - t, o: [-1, 0] };
  };
  // eight clearings evenly along S → (bend) → E, nudged off the line; null if they crowd each other or leave the map
  const lay = (S, E, strict) => {
    const d = Math.hypot(E.x - S.x, E.y - S.y);
    let pts = [S, E];
    if (strict && d < LEN * .9) {   // too close for a straight run: bend through a far point W with |SW| + |WE| = LEN (an ellipse round S and E)
      const a = LEN / 2, b = Math.sqrt(a * a - d * d / 4), ux = (E.x - S.x) / d, uy = (E.y - S.y) / d;
      const th = (R() < .5 ? 1 : -1) * (Math.PI / 6 + R() * Math.PI * 2 / 3), ca = a * Math.cos(th), sb = b * Math.sin(th);
      const W = { x: (S.x + E.x) / 2 + ca * ux - sb * uy, y: (S.y + E.y) / 2 + ca * uy + sb * ux };
      if (!fits(W.x, W.y, 12)) return null;
      pts = [S, W, E];
    }
    const segs = []; let total = 0;
    for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); segs.push([pts[k - 1], pts[k], l]); total += l; }
    const cs = [];
    // 보스방 앞 길목 (12/2): 보스방은 앞 공터와 겹치지 않게 떼어 놓아서 그 사이 짧은 길에 문을 세워요 (Lb만큼 비움)
    const Lb = bossEnd ? radii[n - 2] + radii[n - 1] + 8 : 0;
    for (let i = 0; i < n; i++) {
      let s = Lb && i < n - 1 ? (total - Lb) * i / (n - 2) : total * i / (n - 1), k = 0;
      while (k < segs.length - 1 && s > segs[k][2]) s -= segs[k++][2];
      const [a, b, l] = segs[k], t = Math.min(1, s / l), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
      const j = !strict || i === 0 || i === n - 1 ? 0 : (R() - .5) * 14;   // sideways wobble, as the old trail's ups and downs
      cs.push({ x: a.x + (b.x - a.x) * t - uy * j, y: a.y + (b.y - a.y) * t + ux * j, r: radii[i], main: i });
    }
    if (strict) for (let i = 0; i < n; i++) {
      const c = cs[i];
      if (!fits(c.x, c.y, c.r)) return null;
      for (let k = i + 1; k < n; k++) if (Math.hypot(cs[k].x - c.x, cs[k].y - c.y) < (k === i + 1 ? 15 : c.r + cs[k].r + 3)) return null;
      if (i > 0) for (let k = 0; k < n; k++) if (k !== i && k !== i - 1 && segD(cs[k].x, cs[k].y, cs[i - 1], c) < cs[k].r + 3) return null;   // the trail keeps off the other clearings
    }
    return cs;
  };
  let S = null, E = null, main = null;
  for (let t = 0; t < 400 && !main; t++) {
    S = rim(radii[0]); E = rim(radii[n - 1]);
    if (Math.hypot(E.x - S.x, E.y - S.y) > 70) main = lay(S, E, true);
  }
  if (!main) { S = { x: B.x0 + 10.5, y: 0, o: [-1, 0] }; E = { x: B.x1 - radii[n - 1] - 3.5, y: 0, o: [1, 0] }; main = lay(S, E, false); }   // never seen, but a straight run west → east always fits
  for (const c of main) { clearings.push(c); if (c.main > 0) link(clearings[c.main - 1], c, bossEnd && c.main === n - 1 ? 3 : 9 * K); }   // 보스방 길목은 곧게
  const first = clearings[0], last = clearings[n - 1];
  // the ways out, at both ends: a short trail from the end clearing to the edge of the map it faces
  const exits = [];
  const exitTo = (c, o, to, label) => {
    const d = o[0] < 0 ? c.x - B.x0 : o[0] > 0 ? B.x1 - c.x : o[1] < 0 ? c.y - B.y0 : B.y1 - c.y, j = (R() - .5) * 2;
    const ex = { x: c.x + o[0] * (d - 1.5) - o[1] * j, y: c.y + o[1] * (d - 1.5) + o[0] * j, to, label, ox: o[0], oy: o[1] };   // ox, oy: the way the gate faces (out of the map)
    paths.push([[c.x, c.y], [ex.x, ex.y]]);
    exits.push(ex);
  };
  const zp = walkPrev(z), zn = walkNext(z);   // 바다 구역(배로만 가요)은 걸어서 잇는 줄에서 건너뛰어요
  exitTo(first, S.o, zp < 0 ? 'town' : zp, zp < 0 ? '등불 나루 (마을)' : `구역 ${zp + 1} ${ZONES[zp].name}`);
  if (zn >= 0) exitTo(last, E.o, zn, `구역 ${zn + 1} ${ZONES[zn].name}`);
  // 1b. 지형 장치 (12/2, GAP_OF): a long band across the whole map that cuts the main trail once, beside or through one of
  //     the clearings along it, and keeps off every other clearing, trail and way out. Its bridge sits where it cuts the trail.
  const gaps = [], bridges = [], G0 = GAP_OF[Z.region || 0], mid0 = clearings[n >> 1];
  const lanternMid = { x: mid0.x - 1.5, y: mid0.y - mid0.r * .5 };
  if (G0) for (let t = 0; t < 400 && !gaps.length; t++) {
    const k = 1 + Math.floor(R() * (n - 2)), inc = k === n - 2 || R() < .5;   // a clearing (not the entrance, not the end) and the stretch of trail coming in or going out
    const pi = inc ? 2 * (k - 1) + 1 : 2 * k, sg = paths[pi], c = clearings[k], far = inc ? sg[0] : sg[1];
    const L = Math.hypot(far[0] - c.x, far[1] - c.y), hw = G0.hw * (.9 + R() * .2), dd = hw + 2.6 + R() * 7;
    if (dd > L - 1.5) continue;
    const th = Math.atan2(far[1] - c.y, far[0] - c.x), dl = (R() - .5) * .7, h0 = th + Math.PI / 2 + dl, P = [c.x + Math.cos(th) * dd, c.y + Math.sin(th) * dd];
    const run = back => {   // out from the crossing in gentle bends until well off the map
      const out = [], hb = h0 + (back ? Math.PI : 0); let x = P[0], y = P[1], h = hb;
      for (let q = 0; q < 90; q++) {
        h = hb + Math.max(-.75, Math.min(.75, h - hb + (R() - .5) * .5)); x += Math.cos(h) * 2.5; y += Math.sin(h) * 2.5; out.push([x, y]);
        if (x < B.x0 - 8 || x > B.x1 + 8 || y < B.y0 - 8 || y > B.y1 + 8) break;
      }
      return out;
    };
    const pts = [...run(true).reverse(), P, ...run(false)];
    if (clearings.some(q => q !== c && GEO.pd(pts, q.x, q.y) < q.r + hw + 2.2) || exits.some(e => GEO.pd(pts, e.x, e.y) < hw + 5)
      || GEO.pd(pts, lanternMid.x, lanternMid.y) < hw + 2.2) continue;
    if (paths.some((sq, q) => q === pi ? GEO.hits(pts, sq[0], sq[1]) !== 1 : GEO.psd(pts, sq[0], sq[1]) < hw + 1.4)) continue;
    gaps.push({ kind: G0.kind, pts, hw });
    bridges.push({ x: P[0], y: P[1], ang: th, hl: (hw + 1.7) / Math.cos(dl), bw: G0.bw, kind: G0.kind });
    for (const q of clearings) if (GEO.pd(pts, q.x, q.y) < q.r + hw + 1) q.cut = true;   // 띠가 지나가는 공터: 발견 장소·상자는 두지 않아요
  }
  // side trails and loops keep off the band (one crossing only) and well off the boss room (its one way in is the trail with the door)
  const linkOk = (a, b, m) => [[a, m], [m, b]].every(([p, q]) => gaps.every(g => GEO.psd(g.pts, p, q) > g.hw + 1.4)
    && (!bossEnd || GEO.segD(last.x, last.y, p, q) > last.r + 6));
  // 2. side trails to hollows, sometimes two deep, off to either side of the way the trail runs there
  const heading = i => { const a = clearings[Math.max(0, i - 1)], b = clearings[Math.min(n - 1, i + 1)]; return Math.atan2(b.y - a.y, b.x - a.x); };
  const offTrail = (x, y, r) => paths.every(([a, b]) => segD(x, y, a, b) > r + 2);
  const order = mapShuffle([1, 2, 3, 4, 5, 6, 1, 3, 5], R);
  let made = 0;
  for (const i of order) {
    if (made >= 9) break;
    let parent = clearings[i];
    const hd = heading(i);
    for (let depth = 0; depth < 2; depth++) {
      let ok = false;
      for (let t = 0; t < 12 && !ok; t++) {
        const side = R() < .5 ? -1 : 1, ang = hd + side * Math.PI / 2 + (R() - .5) * 1.3, len = (13 + R() * 6) * K, r = 5.5 + R() * 2.8;
        const x = parent.x + Math.cos(ang) * len, yy = parent.y + Math.sin(ang) * len;
        if (!fits(x, yy, r) || !clear(x, yy, r) || !offTrail(x, yy, r) || gaps.some(g => GEO.pd(g.pts, x, yy) < r + g.hw + 2.6)) continue;
        const pocket = { x, y: yy, r, pocket: true }, m = bendAt(parent, pocket, 7);
        if (!linkOk(parent, pocket, m)) continue;
        clearings.push(pocket); link(parent, pocket, 7, m); parent = pocket; ok = true; made++;
      }
      if (!ok || R() < .5) break;
    }
  }
  // 3. a couple of loops: hollows that also join a neighbour, so not every side trail is a dead end
  const linked = (a, b) => links.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  for (const a of clearings) for (const b of clearings) {
    if (a === b || !a.pocket || linked(a, b) || R() > .25 || (bossEnd && b === last)) continue;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 15 * K && d > a.r + b.r + 2) { const m = bendAt(a, b, 5); if (linkOk(a, b, m)) link(a, b, 5, m); }
  }
  const degree = c => links.filter(([p, q]) => p === c || q === c).length;
  const deadEnds = clearings.filter(c => c.pocket && degree(c) === 1);
  // 4. places worth finding: one of each of this area's kinds, in hollows first
  const spots = [...deadEnds, ...clearings.filter(c => c.pocket && degree(c) > 1), ...clearings.filter(c => c.main > 0 && c.main < n - 1)];
  const pois = [];
  for (const type of Z.pois) {
    const c = spots.find(s => !s.used && !s.cut && s.r >= (type === 'log' || type === 'stilts' || type === 'bones' || type === 'icefall' || type === 'mammoth' ? 4 : 3.5));
    if (!c) continue;
    c.used = true;
    pois.push({ type, x: c.x + (R() - .5), y: c.y + (R() - .5), r: c.r, seed: Math.floor(R() * 1e6) });
  }
  // 5. treasure: rare, mostly at the end of side trails
  const chests = [];
  const tier = () => { const t = R(); return t < .01 ? 4 : t < .04 ? 3 : t < .11 ? 2 : t < .27 ? 1 : 0; };   // 0 나무 73%, 1 쇠 16%, 2 은 7%, 3 자수정 3%, 4 황금 1% (game.js CHEST)
  const putChest = c => {
    const a = R() * 6.283, d = c.r * .45;
    chests.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, tier: tier(), yaw: R() * 6.283 });
  };
  for (const c of deadEnds) if (R() < .3) putChest(c);
  for (const c of clearings) if (c.main > 0 && c.main < n - 1 && !c.cut && R() < .06) putChest(c);
  if (!chests.length && deadEnds.length) putChest(deadEnds[Math.floor(R() * deadEnds.length)]);
  // 6. lanterns at the entrance and halfway (the ways out were laid with the main trail)
  const mid = clearings[Math.floor(n / 2)];
  const lanterns = [{ x: first.x - 2, y: first.y - 2.4 }, { x: mid.x - 1.5, y: mid.y - mid.r * .5 }];
  const ruins = Z.ruins ? { x: last.x, y: last.y, r: 9 * ROOM_K } : null;
  if (ruins) pois.push({ type: 'ruins', x: last.x, y: last.y, r: last.r, seed: 1 });
  let hideout = null;
  if (Z.lighthouse) {
    const cands = deadEnds.filter(c => !c.used && c.r >= 4.5).sort((a, b) => b.r - a.r);
    hideout = cands[0] || clearings.filter(c => c.pocket && !c.used).sort((a, b) => b.r - a.r)[0] || clearings[4];
    hideout.used = true;
    if (fits(hideout.x, hideout.y, hideout.r * ROOM_K)) hideout.r *= ROOM_K;   // 숨은 보스(등대지기)의 방도 면적 2배, 들어갈 자리가 있으면
    pois.push({ type: 'lighthouse', x: hideout.x - .4, y: hideout.y - Math.min(2.2, hideout.r * .4), r: hideout.r, seed: 2 });
  }
  // 7. the marsh: black pools in the open ground, kept off the trails and away from everything worth reaching
  const pools = [];
  let ferry = null, holes = null;
  if (false && Z.boss === 'queen') {   // the queen's nest (두르감이 들어오면서 구멍은 없앴어요): four black holes round the end clearing, one in the middle
    holes = [{ x: last.x, y: last.y }];
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + .4; holes.push({ x: last.x + Math.cos(a) * 4.6, y: last.y + Math.sin(a) * 4.6 }); }
    for (const h of holes) pools.push({ x: h.x, y: h.y, r: 1.15, hole: true });
  }
  if (Z.region === 1) {
    const pd = (x, y) => { let d = 1e9; for (const [a, b] of paths) { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return d; };
    const free = (x, y, r, gap = 1.6) => pd(x, y) > r + gap && gaps.every(g => GEO.pd(g.pts, x, y) > g.hw + r + 1.4) && pois.every(q => Math.hypot(q.x - x, q.y - y) > r + (q.type === 'lighthouse' ? 5 : 3.6))
      && chests.every(q => Math.hypot(q.x - x, q.y - y) > r + 1.8) && lanterns.every(q => Math.hypot(q.x - x, q.y - y) > r + 2.6)
      && pools.every(q => Math.hypot(q.x - x, q.y - y) > q.r + r + (q.hole ? 2.6 : 1.2));
    // the ferry: a punt tied up in a pool beside the entrance, back to town
    if (Z.ferry) for (let t = 0; t < 24 && !ferry; t++) {
      const a = t / 24 * 6.283 + R() * .2, r = 1.9, d = first.r + .2, x = first.x + Math.cos(a) * d, y = first.y + Math.sin(a) * d;
      if (!free(x, y, r, 1.2)) continue;
      pools.push({ x, y, r, ferry: true });
      ferry = { x, y, yaw: a + Math.PI / 2, sx: first.x + Math.cos(a) * (d - r - .8), sy: first.y + Math.sin(a) * (d - r - .8) };
    }
    for (const c of clearings) {
      if (c.main === 0 || c.r < 4.3 || (Z.boss && c === last) || c === hideout || R() < .15) continue;
      const want = c.r > 6.5 ? 2 : 1;
      for (let k = 0, made = 0; k < 30 && made < want; k++) {
        const a = R() * 6.283, r = 1.3 + R() * (c.r > 6 ? 1.2 : .7), d = c.r * (.3 + R() * .35);
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (!free(x, y, r)) continue;
        pools.push({ x, y, r }); made++;
      }
    }
  }
  const way = { x: first.x + 1.2, y: first.y + 2.4 };   // 이정표 돌 at every entrance (12/3 돌이 커져서 입구 등불 기둥과 화면에서 겹치지 않게 왼쪽 아래로)
  // 8. 보스방 문 (12/2): on the short trail into the boss room, just outside its edge; o points out of the room
  let bossGate = null;
  if (bossEnd) {
    const route = [[last.x, last.y], paths[2 * (n - 2) + 1][0], [clearings[n - 2].x, clearings[n - 2].y]], D = last.r + 1.3;
    for (let k = 1; k < route.length && !bossGate; k++) {
      const [ax, ay] = route[k - 1], [bx, by] = route[k], l = Math.hypot(bx - ax, by - ay) || 1;
      for (let t = 0; t <= l; t += .05) { const x = ax + (bx - ax) * t / l, y = ay + (by - ay) * t / l;
        if (Math.hypot(x - last.x, y - last.y) >= D) { bossGate = { x, y, ox: (bx - ax) / l, oy: (by - ay) / l, room: { x: last.x, y: last.y, r: last.r } }; break; } }
    }
  }
  return { zone: z, seed, name: REGIONS[Z.region || 0].name, region: Z.region || 0, clearings, paths, pois, chests, lanterns, exits, ruins, pools, ferry, holes, hideout, way, bounds: B,
    gaps, bridges, bossGate, float: !!Z.float, den: Z.den || null, desert: !!Z.desert,
    open: !Z.float,   // 열린 맵 (12/4): 맵 가장자리·보스방 둘레 벽 안쪽은 어디든 걸어요, 길은 바닥 그림 (game.js wallDist). 하늘 섬은 섬 가장자리가 곧 맵 끝이라 그대로
    elites: [last, ...(z > 0 && deadEnds.length ? [deadEnds[Math.floor(R() * deadEnds.length)]] : [])] };
};

// 미로 굴 (12/12, 거미 동굴 — 사용자: "동굴처럼, 미로처럼"): 열린 굴 대신 굽이진 굴길로 된 미로. 13.5칸 격자에 마디를 흩뿌리고,
// 되돌아가며 파는 미로(긴 굴길·막다른 굴)를 판 뒤 몇 군데를 더 뚫어 고리를 내요. 입구는 맵 가장자리 마디, 끝(다음 구역 출구·보스방)은
// 미로 길로 12~17마디 떨어진 가장자리 마디. 그 길(큰 길)을 따라 굴방 여덟(0 입구 … 7 끝), 막다른 굴 끝엔 작은 굴방(pocket)이나 상자.
// 굴과 굴 사이엔 바위가 두껍게 남아서 빛이 벽 너머 굴로 새지 않아요 (cavedark.js). 길 토막마다 셋째 값이 반폭 (game.js trailDist).
// 깊은 틈(지형 장치)은 큰 길을 한 번 가로지르는 짧은 틈이고 양 끝은 바위 속에서 끝나요. 돌려주는 모양은 generateZone과 같아요
window.generateMaze = function (z, seed) {
  const R = mapRng(seed * 7919 + z * 104729 + 17), Z = ZONES[z], B = MAP_BOUNDS;
  const CS = 15, M0 = 8, WM = 3.5, WS = 3.1, WW = 3.9;   // 격자 칸 · 가장자리 여백 · 반폭(큰 길 · 갈림 굴 · 출구·보스방 길) — 12/18 넓힘 (예전 13.5 · 2.6 · 2.15 · 3.1)
  const cols = Math.floor((B.x1 - B.x0 - 2 * M0) / CS) + 1, rows = Math.floor((B.y1 - B.y0 - 2 * M0) / CS) + 1, N = cols * rows;
  const ox = B.x0 + (B.x1 - B.x0 - (cols - 1) * CS) / 2, oy = B.y0 + (B.y1 - B.y0 - (rows - 1) * CS) / 2;
  const nodes = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) nodes.push({ i, j, k: j * cols + i, x: ox + i * CS + (R() - .5) * 3.2, y: oy + j * CS + (R() - .5) * 3.2, adj: [] });
  const at = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows ? nodes[j * cols + i] : null;
  const nb = v => [at(v.i - 1, v.j), at(v.i + 1, v.j), at(v.i, v.j - 1), at(v.i, v.j + 1)].filter(Boolean);
  const ek = (a, b) => a.k < b.k ? a.k * N + b.k : b.k * N + a.k, edges = new Set();
  const join = (a, b) => { edges.add(ek(a, b)); a.adj.push(b); b.adj.push(a); };
  const cutE = (a, b) => { edges.delete(ek(a, b)); a.adj = a.adj.filter(w => w !== b); b.adj = b.adj.filter(w => w !== a); };
  { const seen = new Uint8Array(N), st = [nodes[Math.floor(R() * N)]]; seen[st[0].k] = 1;   // 되돌아가며 파기
    while (st.length) { const v = st[st.length - 1], c = nb(v).filter(w => !seen[w.k]); if (!c.length) { st.pop(); continue; } const w = c[Math.floor(R() * c.length)]; seen[w.k] = 1; join(v, w); st.push(w); } }
  for (const v of nodes) for (const w of nb(v)) if (v.k < w.k && !edges.has(ek(v, w)) && R() < .13) join(v, w);   // 고리
  // 막다른 굴 없애기 (12/18, 사용자: "모든 길은 연결되어있게, 막다른길 없이"): 길이 하나뿐인 마디는 이웃 마디와 하나 더 이어요.
  // ok(v, w): 그 굴길을 내도 되는지, end(v): 출구·보스방 길이 붙어 있어 하나뿐이어도 막히지 않는 마디. 이을 데가 없으면 메워요
  const unDead = (ok, end) => { for (let go = true; go;) { go = false;
    for (const v of nodes) { if (v.dead || v.adj.length + (end(v) ? 1 : 0) >= 2) continue;
      const c = nb(v).filter(w => !w.dead && !v.adj.includes(w) && ok(v, w));
      if (c.length) { const lone = c.filter(w => w.adj.length < 2); join(v, (lone.length ? lone : c)[Math.floor(R() * (lone.length ? lone : c).length)]); }
      else { v.dead = true; for (const w of [...v.adj]) cutE(v, w); }
      go = true; } } };
  unDead(() => true, () => false);
  const rimO = v => [v.i === 0 && [-1, 0], v.i === cols - 1 && [1, 0], v.j === 0 && [0, -1], v.j === rows - 1 && [0, 1]].filter(Boolean);
  const bfs = s => { const d = new Int32Array(N).fill(-1), pr = new Int32Array(N).fill(-1), q = [s]; d[s.k] = 0;
    for (let h = 0; h < q.length; h++) for (const w of q[h].adj) if (d[w.k] < 0 && !w.dead) { d[w.k] = d[q[h].k] + 1; pr[w.k] = q[h].k; q.push(w); } return { d, pr }; };
  const pathTo = (pr, v) => { const P = []; for (let k = v.k; k >= 0; k = pr[k]) P.unshift(nodes[k]); return P; };
  const rim = nodes.filter(v => rimO(v).length);
  let S = null, E = null, P = null;
  for (let t = 0; t < 40 && !P; t++) {
    S = rim[Math.floor(R() * rim.length)];
    const { d, pr } = bfs(S), far = rim.filter(v => d[v.k] >= 12 && d[v.k] <= 17 && Math.hypot(v.x - S.x, v.y - S.y) > 55);
    if (!far.length && t < 39) continue;
    E = far.length ? far[Math.floor(R() * far.length)] : rim.reduce((a, v) => d[v.k] > d[a.k] ? v : a, S);
    P = pathTo(pr, E);
  }
  const So = rimO(S)[Math.floor(R() * rimO(S).length)];
  // 보스방: 끝 마디에서 맵 안쪽으로 들여 앉히고, 그 둘레 마디·굴은 지워요 (보스방으로 드는 길은 문 있는 길 하나)
  const bossEnd = !!Z.boss, n = 8;
  let room = null;
  if (bossEnd) {
    const BR = BOSS_ROOM_R, cx = Math.max(B.x0 + BR + 4, Math.min(B.x1 - BR - 4, E.x)), cy = Math.max(B.y0 + BR + 4, Math.min(B.y1 - BR - 4, E.y));
    room = { x: cx, y: cy, r: BR };
    for (const v of nodes) if (Math.hypot(v.x - cx, v.y - cy) < BR + 12) { v.dead = true; for (const w of [...v.adj]) cutE(v, w); }
    for (const v of nodes) for (const w of [...v.adj]) if (v.k < w.k && GEO.segD(cx, cy, v, w) < BR + WS + 4) cutE(v, w);
    // 지운 자리 때문에 떨어져 나간 굴은 이웃 마디끼리 다시 이어요 (보스방 둘레는 빼고)
    const grp = new Int32Array(N).map((_, k) => k), root = k => { while (grp[k] !== k) k = grp[k] = grp[grp[k]]; return k; };
    for (const v of nodes) for (const w of v.adj) grp[root(v.k)] = root(w.k);
    const pairs = mapShuffle(nodes.flatMap(v => nb(v).filter(w => v.k < w.k && !v.dead && !w.dead && GEO.segD(cx, cy, v, w) >= BR + WS + 4).map(w => [v, w])), R);
    for (const [v, w] of pairs) if (root(v.k) !== root(w.k)) { grp[root(v.k)] = root(w.k); join(v, w); }
    let door = null;
    for (let k = P.length - 1; k >= 0 && !door; k--) if (!P[k].dead) door = P[k];
    const { d, pr } = bfs(S);
    if (!door || d[door.k] < 0) door = nodes.filter(v => d[v.k] >= 0).reduce((a, v) => Math.hypot(v.x - cx, v.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? v : a, S);
    P = pathTo(pr, door);
  }
  { const { d } = bfs(S); for (const v of nodes) if (d[v.k] < 0) { v.dead = true; for (const w of [...v.adj]) cutE(v, w); } }   // 닿지 않는 굴은 메워요
  { const pEnd = P[P.length - 1], keep = v => v === S || v === pEnd;   // 보스방 둘레를 지우며 새로 생긴 막다른 굴도 (들어온 곳·끝 마디는 출구·보스방 길이 있어요)
    unDead(room ? (v, w) => GEO.segD(room.x, room.y, v, w) >= BOSS_ROOM_R + WS + 4 : () => true, keep); }
  const onP = new Set(), onPv = new Set(P); for (let k = 1; k < P.length; k++) onP.add(ek(P[k - 1], P[k]));
  // 굴방: 큰 길을 고르게 나눠 여덟 (보스면 일곱 + 보스방), 막다른 굴 끝·갈림목 몇 곳엔 작은 굴방
  const clearings = [], mainOn = bossEnd ? n - 1 : n;
  const kg = P.length >= 9 ? 3 + Math.floor(R() * (P.length - 8)) : -1;   // 깊은 틈이 지나갈 굴길(P[kg] → P[kg+1]): 그 두 마디엔 굴방을 두지 않아요
  for (let m = 0; m < mainOn; m++) {
    let at0 = Math.round(m * (P.length - 1) / (mainOn - 1));
    if (m > 0 && m < mainOn - 1) for (let d = 0; d < P.length; d++) { const k1 = at0 + (d & 1 ? -1 : 1) * ((d + 1) >> 1); if (k1 > 0 && k1 < P.length - 1 && k1 !== kg && k1 !== kg + 1 && !P[k1].cl) { at0 = k1; break; } }
    const v = P[at0];
    if (v.cl) continue;
    const r = m === 0 ? 6.6 : bossEnd && m === n - 2 ? 5.2 : m === n - 1 ? 6.6 : 5.6 + R() * 1.8;   // (12/18 넓힌 굴길에 맞춰 조금 키움)
    v.cl = { x: v.x, y: v.y, r, main: clearings.length }; clearings.push(v.cl);
  }
  while (clearings.length < mainOn) { const c = clearings[clearings.length - 1]; clearings.push({ x: c.x, y: c.y, r: c.r, main: clearings.length }); }   // (마디가 모자라 겹치면, 쓰이진 않음)
  if (bossEnd) clearings.push({ x: room.x, y: room.y, r: room.r, main: n - 1 });
  const first = clearings[0], last = clearings[n - 1];
  const deadEnds = [];
  for (const v of nodes) {
    if (v.dead || v.cl || v === S || v === E || onPv.has(v)) continue;
    // 막다른 굴이 없어서 (12/18) 상자·볼거리·숨은 정예를 두던 끝 굴방은 큰 길 밖 굽이 굴방(길 둘)으로: 지나가는 길 옆 넓은 굴방
    if (v.adj.length === 2 && R() < .3) { v.cl = { x: v.x, y: v.y, r: 4.6 + R() * 1.3, pocket: true }; clearings.push(v.cl); deadEnds.push(v.cl); }
    else if (v.adj.length >= 3 && R() < .18) { v.cl = { x: v.x, y: v.y, r: 5 + R() * 1.2, pocket: true }; clearings.push(v.cl); }
  }
  // 굴길: 마디 사이를 세 토막으로 살짝 굽혀요
  const paths = [], edgeSegs = new Map();
  for (const v of nodes) for (const w of v.adj) {
    if (v.k > w.k) continue;
    const wd = onP.has(ek(v, w)) ? WM : WS, dx = w.x - v.x, dy = w.y - v.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const p1 = [v.x + dx / 3 + nx * (R() - .5) * 2.2, v.y + dy / 3 + ny * (R() - .5) * 2.2], p2 = [v.x + dx * 2 / 3 + nx * (R() - .5) * 2.2, v.y + dy * 2 / 3 + ny * (R() - .5) * 2.2];
    edgeSegs.set(ek(v, w), [[[v.x, v.y], p1, wd], [p1, p2, wd], [p2, [w.x, w.y], wd]]);
    paths.push(...edgeSegs.get(ek(v, w)));
  }
  const lastNode = P[P.length - 1];
  let bossBend = null;
  if (bossEnd) {   // 문 앞 굴방 → 보스방: 곧은 길 하나 (문은 아래 bossGate)
    bossBend = [(lastNode.x + room.x) / 2 + (R() - .5) * 2, (lastNode.y + room.y) / 2 + (R() - .5) * 2];
    paths.push([[lastNode.x, lastNode.y], bossBend, WW], [bossBend, [room.x, room.y], WW]);
  }
  const exits = [];
  const exitTo = (c, o, to, label) => {
    const d = o[0] < 0 ? c.x - B.x0 : o[0] > 0 ? B.x1 - c.x : o[1] < 0 ? c.y - B.y0 : B.y1 - c.y, j = (R() - .5) * 2;
    const ex = { x: c.x + o[0] * (d - 1.5) - o[1] * j, y: c.y + o[1] * (d - 1.5) + o[0] * j, to, label, ox: o[0], oy: o[1] };
    paths.push([[c.x, c.y], [ex.x, ex.y], WW]);
    exits.push(ex);
  };
  const zp = walkPrev(z), zn = walkNext(z);
  exitTo(first, So, zp < 0 ? 'town' : zp, zp < 0 ? '등불 나루 (마을)' : `구역 ${zp + 1} ${ZONES[zp].name}`);
  if (zn >= 0) {
    const Eo = bossEnd ? [[-1, 0, last.x - B.x0], [1, 0, B.x1 - last.x], [0, -1, last.y - B.y0], [0, 1, B.y1 - last.y]].reduce((a, o) => o[2] < a[2] ? o : a) : rimO(E)[Math.floor(R() * rimO(E).length)];
    exitTo(last, [Eo[0], Eo[1]], zn, `구역 ${zn + 1} ${ZONES[zn].name}`);
  }
  // 깊은 틈: 큰 길 가운데쯤 한 굴길을 가로지르는 틈. 양쪽으로 다른 굴·굴방에 닿기 전까지 바위 속으로 뻗어요 (거미줄 다리 하나)
  const gaps = [], bridges = [], G0 = GAP_OF[Z.region || 0];
  const mid = clearings[n >> 1], lanternMid = { x: mid.x - 1.5, y: mid.y - mid.r * .5 };
  if (G0) for (let t = 0; t < 120 && !gaps.length; t++) {
    const k = t === 0 && kg > 0 ? kg : 2 + Math.floor(R() * Math.max(1, P.length - 5)), a = P[k], b = P[k + 1]; if (!a || !b || a.cl || b.cl) continue;
    const mine = edgeSegs.get(ek(a, b)), sg = mine[1];   // 이 굴길의 세 토막, 가운데 토막을 건너요
    const hw = G0.hw * (.9 + R() * .2), u = .3 + R() * .4, Pc = [sg[0][0] + (sg[1][0] - sg[0][0]) * u, sg[0][1] + (sg[1][1] - sg[0][1]) * u];
    const th = Math.atan2(sg[1][1] - sg[0][1], sg[1][0] - sg[0][0]), dl = (R() - .5) * .5, h0 = th + Math.PI / 2 + dl;
    const blocked = (x, y) => clearings.some(c => Math.hypot(c.x - x, c.y - y) < c.r + hw + 1.2) || paths.some(q => !mine.includes(q) && GEO.segD(x, y, q[0], q[1]) < q[2] + hw + 1)
      || exits.some(e => Math.hypot(e.x - x, e.y - y) < hw + 5) || Math.hypot(lanternMid.x - x, lanternMid.y - y) < hw + 2.2 || x < B.x0 + 2 || x > B.x1 - 2 || y < B.y0 + 2 || y > B.y1 - 2;
    const run = back => { const out = [], hb = h0 + (back ? Math.PI : 0); let x = Pc[0], y = Pc[1], h = hb;
      for (let q = 0; q < 14; q++) { h = hb + Math.max(-.6, Math.min(.6, h - hb + (R() - .5) * .5)); const nx = x + Math.cos(h) * 1.25, ny = y + Math.sin(h) * 1.25; if (blocked(nx, ny)) break; x = nx; y = ny; out.push([x, y]); }
      return out; };
    const A1 = run(true), A2 = run(false), need = Math.ceil((WM + 2.4) / 1.25);
    if (A1.length < need || A2.length < need) continue;
    const pts = [...A1.reverse(), Pc, ...A2];
    if (mine.reduce((s0, q) => s0 + GEO.hits(pts, q[0], q[1]), 0) !== 1) continue;
    gaps.push({ kind: G0.kind, pts, hw });
    bridges.push({ x: Pc[0], y: Pc[1], ang: th, hl: (hw + 1.7) / Math.cos(dl), bw: G0.bw, kind: G0.kind });
    for (const q of clearings) if (GEO.pd(pts, q.x, q.y) < q.r + hw + 1) q.cut = true;
  }
  // 볼거리·상자·등불·이정표 돌 (generateZone과 같은 규칙)
  const spots = [...deadEnds, ...clearings.filter(c => c.pocket && !deadEnds.includes(c)), ...clearings.filter(c => c.main > 0 && c.main < n - 1)];
  const pois = [];
  for (const type of Z.pois) {
    const c = spots.find(s => !s.used && !s.cut && s.r >= (type === 'bones' ? 4 : 3.5));
    if (!c) continue;
    c.used = true;
    pois.push({ type, x: c.x + (R() - .5), y: c.y + (R() - .5), r: c.r, seed: Math.floor(R() * 1e6) });
  }
  const chests = [];
  const tier = () => { const t = R(); return t < .01 ? 4 : t < .04 ? 3 : t < .11 ? 2 : t < .27 ? 1 : 0; };
  const putChest = c => { const a = R() * 6.283, d = c.r * .45; chests.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, tier: tier(), yaw: R() * 6.283 }); };
  for (const c of deadEnds) if (R() < .2) putChest(c);
  for (const c of clearings) if (c.main > 0 && c.main < n - 1 && !c.cut && R() < .06) putChest(c);
  if (!chests.length && deadEnds.length) putChest(deadEnds[Math.floor(R() * deadEnds.length)]);
  const lanterns = [{ x: first.x - 2, y: first.y - 2.4 }, lanternMid];
  const way = { x: first.x + 1.2, y: first.y + 2.4 };
  // 굴길에 숨은 거미 떼: 큰 길 밖 갈림목 몇 곳 (입구에서 멀리)
  const lurks = [];
  for (const v of nodes) if (!v.dead && !v.cl && v.adj.length >= 2 && Math.hypot(v.x - first.x, v.y - first.y) > 24 && R() < .3 && lurks.length < 5) lurks.push({ x: v.x, y: v.y });
  let bossGate = null;
  if (bossEnd) {
    const route = [[last.x, last.y], bossBend, [clearings[n - 2].x, clearings[n - 2].y]], D = last.r + 1.3;
    for (let k = 1; k < route.length && !bossGate; k++) {
      const [ax, ay] = route[k - 1], [bx, by] = route[k], l = Math.hypot(bx - ax, by - ay) || 1;
      for (let t = 0; t <= l; t += .05) { const x = ax + (bx - ax) * t / l, y = ay + (by - ay) * t / l;
        if (Math.hypot(x - last.x, y - last.y) >= D) { bossGate = { x, y, ox: (bx - ax) / l, oy: (by - ay) / l, room: { x: last.x, y: last.y, r: last.r } }; break; } }
    }
  }
  // 고블린·오우거 굴 (12/12): 그들이 횃불·화로를 세워 둔 굴방(camp) — 굴 군데군데 밝은 곳. 따로 굴린 씨앗이라 다른 자리는 그대로
  if (Z.den === 'goblin' || Z.den === 'ogre') {
    const RC = mapRng(seed * 31 + 5), FIRE = { stew: 1, firepit: 1, hoard: 1 };
    for (const c of clearings) {
      if (c.main === 0 || c.main === n - 1 && bossEnd) continue;
      const hasFire = pois.some(p => FIRE[p.type] && Math.hypot(p.x - c.x, p.y - c.y) < 1.2);
      if (hasFire || RC() < (c.main > 0 ? .5 : .22)) c.camp = 1;
    }
  }
  return { zone: z, seed, name: REGIONS[Z.region || 0].name, region: Z.region || 0, clearings, paths, pois, chests, lanterns, exits, ruins: null, pools: [], ferry: null, holes: null, hideout: null, way, bounds: B,
    gaps, bridges, bossGate, float: false, den: Z.den || null, desert: false, open: false, maze: true, lurks,
    elites: [last, ...(z > 0 && deadEnds.length ? [deadEnds[Math.floor(R() * deadEnds.length)]] : [])] };
};

// 배 모양 (12/3 검은 돛 해적선): 배 하나 = { x, y 가운데, a 뱃머리 쪽 방향, hl 반길이, hb 반폭, bow 뾰족한 앞 몫, stern 꼬리 좁아짐,
// round 둥근 꼬리(작은 배), fb 뱃전 높이(물까지, 그림), kind }. sd(s, x, y): 배 가장자리까지의 거리 (안 −, 밖 +)
window.SEA = (() => {
  const hwAt = (s, u) => {   // u: −hl 꼬리 … +hl 뱃머리
    const t = (u + s.hl) / (2 * s.hl);
    if (t < 0 || t > 1) return 0;
    let w = 1;
    if (t > 1 - s.bow) w = Math.pow(Math.sin((1 - t) / s.bow * Math.PI / 2), .75);
    else if (t < .16) { const k = t / .16; w = s.round ? Math.pow(Math.sin(k * Math.PI / 2), .6) : 1 - s.stern * (1 - k) * (1 - k); }
    return s.hb * w;
  };
  const local = (s, x, y) => { const dx = x - s.x, dy = y - s.y, c = Math.cos(s.a), n = Math.sin(s.a); return [dx * c + dy * n, -dx * n + dy * c]; };
  const sd = (s, x, y) => {
    const [u, v] = local(s, x, y), uc = Math.max(-s.hl, Math.min(s.hl, u)), w = hwAt(s, uc), dw = (hwAt(s, Math.min(s.hl, uc + .4)) - hwAt(s, Math.max(-s.hl, uc - .4))) / .8;
    return Math.max((Math.abs(v) - w) / Math.sqrt(1 + dw * dw), u - s.hl, -s.hl - u);
  };
  const at = (s, u, v) => { const c = Math.cos(s.a), n = Math.sin(s.a); return [s.x + c * u - n * v, s.y + n * u + c * v]; };
  return { hwAt, local, sd, at };
})();
// 검은 돛 해적선: 바다 한가운데 닻을 내린 큰 배 한 척이 구역 전체. 뱃머리는 −x(화면 왼쪽 위), 배꼬리는 +x. 갑판을 따라 빈터 여덟
// (0 들어오는 곳 · 1 앞갑판 · 2~6 가운데 갑판 · 7 뒷갑판 = 선장의 방, 칸막이 문 안), 갑판 양옆 구석(옆 공터), 둘레에 묶어 둔 작은 배들
// (우리 해적 사냥선 = 나가는 곳, 보트 둘, 빼앗긴 상선 하나: 건널판으로만 가요). 걸을 수 있는 땅은 배 모양(game.js mapDist), 그 밖은 바다
window.generateSea = function (z, seed) {
  const R = mapRng(seed * 7919 + z * 104729 + 17), Z = ZONES[z], B = MAP_BOUNDS;
  const cy = (R() - .5) * 8, XB = 4 + R() * 3, XS = 137 + R() * 3, HB = 15.4;
  const ship = { x: (XB + XS) / 2, y: cy, a: Math.PI, hl: (XS - XB) / 2, hb: HB, bow: .2, stern: .14, fb: 2.4, kind: 'galleon' };
  const hw = x => SEA.hwAt(ship, ship.x - x);   // 큰 배의 x 자리 반폭
  const hulls = [ship], bridges = [], clearings = [], paths = [], links = [];
  const link = (a, b) => { paths.push([[a.x, a.y], [b.x, b.y]]); links.push([a, b]); };
  // 옆에 묶어 둔 배: 큰 배 뱃전에서 gap만큼 떨어져 나란히, 건널판 하나로 이어져요
  const moor = (x, side, o, gap) => {
    const b = { a: Math.PI, bow: .3, stern: .2, fb: 1, ...o }, edge = hw(x);
    b.x = x; b.y = cy + side * (edge + gap + b.hb);
    hulls.push(b);
    const y0 = cy + side * (edge - .2), y1 = b.y - side * (b.hb - .2), bx = x + (o.gx || 0);
    const br = { x: bx, y: (y0 + y1) / 2, ang: Math.PI / 2, hl: Math.abs(y1 - y0) / 2 + .9, bw: 1.05, kind: 'sea', plank: true };
    bridges.push(br); b.br = br;
    return b;
  };
  // 우리 해적 사냥선 (들어오고 나가는 곳): 앞쪽 오른편(+y, 화면 왼쪽 아래)
  const hunter = moor(XB + 21 + R() * 3, 1, { kind: 'hunter', hl: 7.2, hb: 2.8, bow: .34, stern: .22, fb: 1.05 }, 2.4);
  // 빈터: 들어오는 곳 → 앞갑판 → 가운데 갑판 다섯 → 칸막이 문 → 선장의 방
  const RR = 13, rx = XS - 16.2, xb = rx - RR - 1.3, n = 8;
  clearings.push({ x: hunter.x, y: cy + hw(hunter.x) - 5.2, r: 5.4, main: 0 });
  clearings.push({ x: XB + 12.5, y: cy + (R() - .5) * 2, r: 6.2, main: 1 });
  const flip = R() < .5 ? 1 : -1;
  for (let k = 2; k <= 6; k++) clearings.push({ x: XB + 35 + (xb - 9.5 - XB - 35) * (k - 2) / 4, y: cy + flip * (k & 1 ? 1 : -1) * (3.5 + R() * 2), r: 7.6 + R() * 1.6, main: k });
  clearings.push({ x: rx, y: cy, r: RR, main: n - 1 });
  for (let k = 1; k < n; k++) link(clearings[k - 1], clearings[k]);
  const first = clearings[0], last = clearings[n - 1];
  // 갑판 구석(옆 공터): 뱃전 가까이, 빈터 사이사이
  const pockets = [];
  for (let x = XB + 24; x < xb - 4; x += 9 + R() * 4) for (const side of [-1, 1]) {
    if (R() < .35) continue;
    const r = 3.8 + R() * 1.2, y = cy + side * (hw(x) - r - 1.6);
    if (clearings.some(c => Math.hypot(c.x - x, c.y - y) < c.r + r - 1.5) || pockets.some(c => Math.hypot(c.x - x, c.y - y) < c.r + r + 2)) continue;
    if (side > 0 && Math.abs(x - hunter.x) < 9) continue;   // 건널판 앞은 비워 둬요
    const c = { x, y, r, pocket: true, deck: true }; pockets.push(c);
  }
  // 둘레의 작은 배: 보트 둘(먼 쪽 −y), 빼앗긴 상선 하나(+y). 큰 배 가운데쯤
  const boats = [];
  const bx0 = XB + 40 + R() * 12, bx1 = bx0 + 26 + R() * 12, cx = XB + 58 + R() * 16;
  boats.push(moor(bx0, -1, { kind: 'longboat', hl: 4.4, hb: 1.9, bow: .4, round: true, fb: .7 }, 1.9));
  if (bx1 < xb - 8) boats.push(moor(bx1, -1, { kind: 'longboat', hl: 4.2, hb: 1.8, bow: .4, round: true, fb: .7 }, 1.9));
  boats.push(moor(cx, 1, { kind: 'cog', hl: 7.4, hb: 3.4, bow: .3, stern: .25, fb: 1.25, gx: (R() - .5) * 3 }, 2.6));
  for (const b of boats) { const c = { x: b.x, y: b.y, r: Math.min(b.hl * .62, b.hb * 1.05), pocket: true, boat: b.kind }; b.c = c; pockets.push(c); }
  for (const c of pockets) {   // 가장 가까운 갑판 빈터와 이어요 (배는 건널판을 지나)
    const m = clearings.filter(q => q.main > 0 && q.main < n - 1).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    const br = c.boat && boats.find(b => b.c === c).br;
    if (br) { paths.push([[m.x, m.y], [br.x, cy]], [[br.x, cy], [c.x, c.y]]); links.push([m, c]); } else link(m, c);
    clearings.push(c);
  }
  { const br = hunter.br; paths.push([[first.x, first.y], [br.x, br.y]], [[br.x, br.y], [hunter.x, hunter.y]]); }
  const degree = c => links.filter(([p, q]) => p === c || q === c).length;
  const deadEnds = clearings.filter(c => c.pocket && degree(c) === 1);
  // 볼거리: 갑판 구석 먼저
  const pois = [];
  const spots = [...pockets.filter(c => c.deck), ...clearings.filter(c => c.main > 1 && c.main < n - 1)];
  for (const type of Z.pois) {
    const c = spots.find(s => !s.used && s.r >= 3.6); if (!c) continue;
    c.used = true;
    pois.push({ type, x: c.x + (R() - .5), y: c.y + (R() - .5) * .6, r: c.r, seed: Math.floor(R() * 1e6) });
  }
  // 보물 상자: 작은 배에 많이, 갑판 구석에 가끔
  const chests = [];
  const tier = () => { const t = R(); return t < .01 ? 4 : t < .04 ? 3 : t < .11 ? 2 : t < .27 ? 1 : 0; };
  for (const b of boats) if (b.kind === 'cog' || R() < .6) { const c = b.c; chests.push({ x: c.x + (b.kind === 'cog' ? 2 : .8), y: c.y, tier: tier(), yaw: Math.PI / 2 }); }
  for (const c of pockets) if (c.deck && !c.used && R() < .22) chests.push({ x: c.x + (R() - .5) * 1.4, y: c.y + (R() - .5) * 1.4, tier: tier(), yaw: R() * 6.283 });
  // 등불: 들어오는 곳과 가운데
  const mid = clearings[4];
  const lanterns = [{ x: first.x - 2.4, y: first.y - 1.4 }, { x: mid.x - 1.5, y: mid.y - mid.r * .5 }];
  // 나가는 곳: 우리 배 뒤쪽 갑판 (마을 나루터로)
  const exits = [{ x: hunter.x + hunter.hl * .5, y: hunter.y + .2, to: 'town', label: '등불 나루 (마을)', ox: 0, oy: 1 }];
  const way = { x: first.x + 2.6, y: first.y - 2.2 };
  // 선장의 방 문: 뒷갑판을 가로지르는 칸막이 한가운데 (o: 방 밖 = 뱃머리 쪽)
  const bossGate = { x: xb, y: cy, ox: -1, oy: 0, room: { x: rx, y: cy, r: RR }, bulk: { x: xb, hw: hw(xb) } };
  const elite = deadEnds.filter(c => c.boat === 'cog')[0] || deadEnds[Math.floor(R() * deadEnds.length)];
  return { zone: z, seed, name: REGIONS[Z.region].name, region: Z.region, clearings, paths, pois, chests, lanterns, exits, ruins: null, pools: [], ferry: null, holes: null, hideout: null, way, bounds: B,
    gaps: [], bridges, bossGate, float: true, sea: true, ship, hulls, hunter, den: null, desert: false,
    elites: [last, ...(elite ? [elite] : [])] };
};
window.MAP = generateZone(0, 1);

// 등불 나루 (12/3 넓힘): the riverside town west of the forest, about twice as big as before and split into quarters,
// each round its own shop. The stone plaza with the big lantern stays in the middle (같은 자리에 이정표 돌·등불 문·우물·균열 입구),
// and streets run out from it:
//   서쪽 나루터 — the river quay (널빤지), the pier and boat, 나루 창고 (a big barn) with a crane and nets
//   북서 장터 거리 — a brick square of stalls and bunting in front of 나루 잡화점 (two storeys, striped awning)
//   북 뒷골목 — two homes · 북동 대장간 골목 — a cinder yard, the stone smithy with its forge, chimney and anvil
//   동쪽 큰길 — homes, a vegetable patch, and the town gate out to the forest
//   남동 수련장 — a fenced sand yard with dummies, racks and butts · 남서 점술 숲 — 미미's tent under an old tree
//   남쪽 개울가 (12/7 넓힘) — a brook out of the east woods into the river: 물레방앗간 (thatched mill, its wheel turning in the brook)
//     on the north bank, a riverside lane, two footbridges, and the meadow over the water (빨래터 · 건초 · 벌통). gaps/bridges as in a zone
// Tall things sit on the far (north·west, top of the screen) side of the ground they face, so they never hide you.
// houses[]: kind (barn·shop·smithy·home·tent·shed·board), centre x·y, ha (half length along the ridge), hb (half depth),
// front '+y' (door faces south) or '+x' (east). buildings[]: the six keepers (type·name·npc·nx·ny·face, x·y = their house).
window.TOWN_NAME = '등불 나루';
window.generateTown = function () {
  const C0 = { x: 56, y: 0 };
  const plaza = { ...C0, r: 13.5 };
  const pierY = 7.5, pier = { x0: 20, x1: 30.5, y0: pierY - 1, y1: pierY + 1 };
  // 땅: the plaza and every quarter is a clearing, the streets join them (the forest grows only round the outside)
  const clearings = [plaza,
    { x: 35, y: 0, r: 9.5 }, { x: 31, y: -13, r: 6.5 }, { x: 33, y: 12.5, r: 5 },   // 나루터 (강가 따라)
    { x: 45, y: -19, r: 9.5 }, { x: 58, y: -21.5, r: 7.5 },                       // 장터 거리 · 뒷골목 집들
    { x: 71, y: -18.5, r: 9.5 },                                                   // 대장간 골목
    { x: 81, y: -4.5, r: 7.5 }, { x: 87.5, y: 2.5, r: 5.5 }, { x: 85.5, y: 21.5, r: 6.8 },   // 큰길 집·마을 문·텃밭(12/7: 남동쪽 개울가로 옮겨 수련장 자리를 냄)
    { x: 70.5, y: 17.5, r: 11.6 }, { x: 42, y: 15, r: 8.5 },                       // 수련장(12/7: 울타리 반지름 7.35 → 9.6) · 점술 숲
    { x: 40.2, y: 25.4, r: 4.8 }, { x: 35.6, y: 33.5, r: 3.3 },                    // 물레방앗간 마당 · 건너편 물가(물레방아가 잘 보이는 자리) (12/7)
    { x: 46.2, y: 37.6, r: 5.8 }, { x: 56.8, y: 39.4, r: 5.2 }, { x: 67.4, y: 37.8, r: 5.6 }];   // 개울 건너 풀밭
  const paths = [[[C0.x, C0.y], [42, 1.5]], [[42, 1.5], [33, 4]], [[33, 4], [21, pierY]],   // 큰길 서쪽 → 나루터 (the last run is the pier)
    [[C0.x, C0.y], [47, -12]], [[47, -12], [45, -18]],                          // 장터 거리로
    [[45, -18], [58, -19]], [[58, -19], [70, -17]],                             // 뒷골목: 장터 ↔ 대장간
    [[C0.x, C0.y], [66, -10]], [[66, -10], [70, -16]],                          // 대장간 골목으로
    [[C0.x, C0.y], [74, 1.5]], [[74, 1.5], [92, 2.5]],                          // 동쪽 큰길 → 마을 문 → 숲
    [[C0.x, C0.y], [64.4, 10.1]], [[49, 5], [43, 12]],                          // 수련장(문까지) · 점술 숲으로
    [[31, -18], [31, 13]],                                                       // 강가 널빤지 길
    [[40.2, 25.6], [52, 26.5]], [[52, 26.5], [63, 26.9]], [[63, 26.9], [66.2, 27.7]], [[66.2, 27.7], [74, 28.4]], [[74, 28.4], [80.5, 27.6]], [[80.5, 27.6], [85.5, 26.9]],   // 개울 북쪽 기슭 길 (12/7): 수련장 울타리 밑을 지나 텃밭까지
    [[45.4, 33], [46.2, 37.6]], [[46.2, 37.6], [56.8, 39.4]], [[56.8, 39.4], [67.4, 37.8]], [[67.4, 37.8], [66.4, 33.2]], [[47.6, 34.6], [64.4, 34.8]], [[35.6, 33.7], [42.4, 36.4]]];   // 다리 건너 풀밭 (개울 남쪽 기슭까지, 서쪽 끝은 물레방아 건너편 물가)
  // 개울 (12/7): 동쪽 숲에서 흘러나와 서쪽 강으로. 구역의 개울(지형 장치)과 같은 그림·막힘 — 다리 둘로만 건너요.
  // 물레방앗간 앞은 바퀴가 잠기게 넓게 판 물웅덩이(둘째 띠). 다리 가운데는 개울 가운데 줄 위 (map.js 구역 다리처럼 hl = hw + 1.7)
  const brook = [[26.2, 31.0], [31, 30.4], [38, 30.9], [44, 30.5], [47, 30.5], [55, 31.3], [64, 30.8], [68.5, 30.8], [75, 31.7], [82, 30.6], [90, 28.6], [101, 27.2]];
  const gaps = [{ kind: 'stream', pts: brook, hw: 1.45 }, { kind: 'stream', pts: [[30.2, 30.1], [34.6, 30.1]], hw: 1.9 }];
  const bridges = [{ x: 45.5, y: 30.5, ang: Math.PI / 2, hl: 3.15, bw: 1.3, kind: 'stream' }, { x: 66.2, y: 30.8, ang: Math.PI / 2, hl: 3.15, bw: 1.3, kind: 'stream' }];
  const houses = [
    { kind: 'barn', id: 'stash', x: 37.5, y: -8.6, ha: 3.7, hb: 2.7, front: '+y', h: 3.8 },
    { kind: 'shop', id: 'shop', x: 44.5, y: -27.4, ha: 3.7, hb: 2.5, front: '+y', h: 4.6 },
    { kind: 'smithy', id: 'smith', x: 71, y: -27, ha: 3.9, hb: 2.7, front: '+y', h: 3.4 },
    { kind: 'home', id: 'home1', x: 55, y: -25.6, ha: 2.6, hb: 2.1, front: '+y', h: 3.0, wall: 0, roof: 0 },
    { kind: 'home', id: 'home2', x: 61.8, y: -26.4, ha: 2.3, hb: 2, front: '+y', h: 2.9, wall: 1, roof: 1 },
    { kind: 'home', id: 'home3', x: 80, y: -7.6, ha: 2.7, hb: 2.1, front: '+y', h: 3.0, wall: 2, roof: 2 },
    { kind: 'home', id: 'home4', x: 30.6, y: -19.4, ha: 2, hb: 1.7, front: '+x', h: 2.7, wall: 3, roof: 3, hut: true },   // 어부 오두막
    { kind: 'tent', id: 'luck', x: 40.6, y: 14.4, r: 2.3, h: 4.3 },
    { kind: 'shed', id: 'trainer', x: 62.1, y: 20.85, ha: 2.2, hb: 1.4, front: '+x', h: 2.5 },
    { kind: 'board', id: 'quest', x: 45, y: 6.2 },
    // 물레방앗간 (12/7): 돌 아랫벽·판자 윗벽·초가지붕, 앞(남)벽 서쪽에 물레방아 — 굴대 높이 z, 반지름 r, 두께 th (바퀴는 town.js가 각도마다 찍어 둬요)
    { kind: 'mill', id: 'mill', x: 32.8, y: 25.8, ha: 2.6, hb: 1.9, front: '+y', h: 2.7, wheel: { x: 31.9, y: 29.3, z: 1.36, r: 1.86, th: .5 } },
  ];
  const H = id => houses.find(q => q.id === id);
  const buildings = [
    { type: 'shop', name: '나루 잡화점', npc: '잡화상 오르', nx: 45.6, ny: -22.6 },
    { type: 'luck', name: '운수 상자 노점', npc: '점술사 미미', nx: 43.9, ny: 17.2 },
    { type: 'smith', name: '대장간', npc: '대장장이 툴크', nx: 69, ny: -20.4, anvil: { x: 71.4, y: -21.1 } },
    { type: 'stash', name: '나루 창고', npc: '창고지기 베른', nx: 38.4, ny: -4.6 },
    { type: 'quest', name: '의뢰 게시판', npc: '나루지기 하엘', nx: 47.3, ny: 6.9 },
    { type: 'trainer', name: '수련장', npc: '수련 교관 도윤', nx: 65.5, ny: 11.5 },
  ];
  for (const b of buildings) {   // x·y: the house; face: towards the plaza (they turn to you when you come close)
    const h = H(b.type); b.x = h.x; b.y = h.y; b.house = h;
    b.face = Math.atan2(C0.y - b.ny, C0.x - b.nx);
  }
  // 구역 바닥과 이름 (town.js가 칠해요): brick 장터 · cinder 대장간 · sand 수련장 · moss 점술 숲 · yard 텃밭 흙
  const quarters = [
    { id: 'dock', name: '나루터', sub: '나루 창고 · 나룻배', x: 34, y: -3, r: 9 },
    { id: 'market', name: '장터 거리', sub: '나루 잡화점', x: 45, y: -18.5, r: 8, floor: 'brick', fr: 6.6 },
    { id: 'smith', name: '대장간 골목', sub: '대장장이 툴크', x: 71, y: -18.5, r: 8, floor: 'cinder', fr: 6.4 },
    { id: 'yard', name: '수련장', sub: '수련 교관 도윤', x: 70.5, y: 17.5, r: 10.2, floor: 'sand', fr: 9.25 },
    { id: 'luck', name: '점술 숲', sub: '점술사 미미', x: 42, y: 15, r: 7.5, floor: 'moss', fr: 6.6 },
    { id: 'gate', name: '마을 문', sub: '숲으로 가는 길', x: 84, y: 2, r: 7 },
    { id: 'field', name: '텃밭', sub: '', x: 85.5, y: 21.5, r: 5.5, floor: 'field', fr: 4.6 },
    { id: 'mill', name: '물레방앗간', sub: '개울가', x: 39.4, y: 25.2, r: 5, floor: 'mill', fr: 4.4 },
    { id: 'meadow', name: '개울 건너 풀밭', sub: '빨래터 · 벌통', x: 46.2, y: 37.6, r: 6, floor: 'meadow', fr: 7.2 },
    { id: 'meadow2', name: '', sub: '', x: 56.8, y: 39.6, r: 5.4, floor: 'meadow', fr: 6.6 },
    { id: 'meadow3', name: '', sub: '', x: 67.4, y: 37.8, r: 5.8, floor: 'meadow', fr: 7 },
    { id: 'meadow4', name: '', sub: '', x: 36, y: 33.9, r: 3.6, floor: 'meadow', fr: 4.4 },
  ];
  const ex = { x: 93, y: 2.6 };
  return { zone: -1, town: true, seed: 7, name: TOWN_NAME, clearings, paths, pois: [], chests: [], buildings, houses, quarters, gaps, bridges,
    way: { x: C0.x + 5.9, y: C0.y - 4.8 }, portal: { x: C0.x - 6.2, y: C0.y - 3.7 }, rift: { x: C0.x + 12.8, y: C0.y - 5.4 },   // rift: 균열 입구 (12/3, 이정표 돌 너머)
    lanterns: [{ x: C0.x + 2.3, y: C0.y - 2.3 }], exits: [{ x: ex.x, y: ex.y, to: 0, label: `구역 1 ${ZONES[0].name}`, ox: 1, oy: 0 }],
    ruins: null, plaza: { x: C0.x, y: C0.y, r: 12.2 }, water: { x: 25.6 }, pier, quay: { y0: -24, y1: 15, w: 4.2 },
    gate: { x: 86.6, y: 2.4 },
    camp: { x: 36.75, y: 3.5 },   // 나루터 모닥불 (12/7): 프롤로그 뒤 해질녘에 깨어나는 짚자리와 모험가들의 야영지 (camp.js)
    hunter: { x: 20.6, y: -4.4, yaw: -Math.PI / 2, gx: 24.6, spot: { x: 26.6, y: -4.3, r: 2.4 } },   // 해적 사냥선 (12/3): 강에 매어 둔 돛배 · 건널판 · 타는 자리
    yard: [[65.86, 20.05], [67.86, 18.39], [69.86, 16.73]],   // 수련장 허수아비 셋: 문 안쪽 마당 가운데 가로 한 줄 (12/7: 문 앞 교관과 6.7칸 넘게 떨어지게 — 붙어 있으면 폰 공격 버튼이 '대화'가 됐어요)
    // 수련생 (12/7, town.js drawTrainees): 말뚝 치기 둘(x·y 서는 자리, px·py 말뚝) · 대련 한 쌍(a·b) · 활쏘기(x·y, 과녁 둘 butts). 말은 못 걸어요(buildings에 없음)
    drills: [{ kind: 'pell', x: 75.42, y: 18.37, px: 77.25, py: 19.04, look: 0 }, { kind: 'pell', x: 74.76, y: 20.48, px: 76.14, py: 21.86, look: 1 },
      { kind: 'spar', a: [73.67, 14.97], b: [75.29, 13.35], look: [2, 3] }, { kind: 'bow', x: 73.8, y: 23.22, butts: [[65.8, 24.22], [64.83, 22.26]], look: 4 }],   // 활은 화면 왼쪽 위로 쏴요(활 든 왼쪽 몸과 과녁 앞면이 둘 다 보이게)
    walks: [[[37, -1], [44, 1.6], [52, 2.6], [60, -3.5], [66, -11], [69, -15]], [[46, -14.5], [48, -9], [54, -4], [58, 7], [63.4, 9]],
      [[66, 1.4], [74, 1.8], [83, 2.2]], [[43, 11.5], [48, 6], [53, -6], [57, -14], [60, -19]],
      [[51.6, 4.8], [48.8, 9.3], [43.8, 23], [45.4, 27.6], [45.5, 33.4], [51, 38.4], [60.5, 39.6], [66.6, 35.4]]],   // 12/7: 광장 → 점술 숲 옆 → 개울 다리 → 풀밭
    well: { x: C0.x - 4.5, y: C0.y + 4.2 }, beacon: { x: C0.x - .4, y: C0.y + .6 }, bounds: MAP_BOUNDS, elites: [] };
};
// 훈련장: a round stone yard ringed by posts, nothing else in it — a place of its own for trying gear and skills
window.generateArena = function () {
  const C0 = { x: 52, y: 0 };
  return { zone: 0, arena: true, seed: 11, name: '훈련장', region: 0, clearings: [{ x: C0.x, y: C0.y, r: 13.5, main: 0 }], paths: [], pois: [], chests: [],
    lanterns: [], exits: [{ x: -400, y: 0, to: 'town', label: '' }], ruins: null, pools: [], ferry: null, holes: null, hideout: null, way: null,
    plaza: { x: C0.x, y: C0.y, r: 12.5 }, bounds: MAP_BOUNDS, elites: [] };
};
// 악몽의 둥지 (12/12, nightmare.js): 별빛 틈 아래 떠 있는 둥근 투기장 하나(반지름 NM_ARENA_R) — 보스는 한가운데(elites[0])
// 12/13 악몽의 성 (nmkeep.js): 별빛 허공에 뜬 악마의 성. 방·통로는 모두 네모(keep.rooms: 가운데 x, y · 반너비 hx, hy), 걸을 수 있는 땅 = 네모들 ∪ 발판 ∪ 다리 ∪ 둥지 (nmkeep.js NmKeep.dist).
// 12/13 (사용자: "중간보스를 각각 던전 하나씩으로 하자 한던전에 3마리랑 최종보스있는게아니라") 던전 넷(ZONES nmd):
//   pit·battery·gallery: 서쪽 발판 → 도개교 → 무너진 안뜰(잔몹) → 성문 통로 → 핏빛 대전(잔몹) → 그 날개 하나 → 중간보스 방 (북 불구덩이 우그라스 · 남 포대 볼그 · 동 기사의 회랑 그노릭)
//   nest: 서쪽 발판 → 도개교 → 봉인의 회랑(잔몹 조금, 세 봉인이 깨진 문) → 살 다리 → 둥지(눅타르)
// 배치는 늘 같고 씨앗은 잔몹 무리·장식만 바꿔요 (협동 두 화면이 같은 틀)
window.NM_ARENA_R = 16.5;
window.generateNightmare = function (z, seed) {
  const D = (ZONES[z] && ZONES[z].nmd) || 'nest';
  const P = { x: 12, y: 0, r: 4, main: 0 };   // 12/13: 빈터가 도개교(14.8~)와 1칸 넘게 겹쳐야 길이 뚫려요(빈터 가장자리는 노이즈로 ±.8 흔들림)
  const rm = (id, x, y, hx, hy, kind, o) => Object.assign({ id, x, y, hx, hy, kind }, o || {});
  const R = mapRng(seed * 7919 + 4243 + (D === 'nest' ? 0 : D.length * 101)), pick = a => a[Math.floor(R() * a.length)];
  const pack = (x, y, n, mixes) => ({ x: x + (R() - .5) * 2, y: y + (R() - .5) * 1.6, mix: pick(mixes), n: n + (R() < .5 ? 1 : 0) });
  const out = { zone: z, seed, region: 7, nmd: D, pois: [], chests: [], lanterns: [], ruins: null, pools: [], ferry: null, holes: null, hideout: null, way: null, bounds: MAP_BOUNDS,
    gaps: [], bridges: [], bossGate: null, float: true, den: null, desert: false, open: false,
    exits: [{ x: P.x - 3.2, y: P.y, to: 'town', label: '등불 나루 (마을)', ox: -1, oy: 0 }] };
  if (D === 'nest') {
    // 봉인의 회랑(예전 기사의 회랑 자리) 동쪽 끝 봉인문 — 날개 셋의 중간보스를 쓰러뜨려 이미 깨진 문 — 너머 살 다리가 둥지까지
    const rooms = [rm('drawbridge', 19, 0, 4.2, 2.6, 'bridge', { along: 'x' }), rm('gallery', 35.1, 0, 12.2, 10, 'gallery', { name: '봉인의 회랑' })];
    const gate = { x: 47.3, y: 0, hw: 3, broken: true }, A = { x: gate.x + 23.8, y: 0, r: NM_ARENA_R, main: 1, arena: true };
    const packs = [pack(30, -4, 2, ['imp', 'eye', 'mix']), pack(40, 4, 2, ['guard', 'mix'])];
    return Object.assign(out, { name: '악몽의 둥지', nm: { x: A.x, y: A.y, r: A.r }, keep: { rooms, gate, packs, deco: Math.floor(R() * 1e6) },
      clearings: [P, A], paths: [[[gate.x - .5, gate.y], [A.x - A.r + 2, A.y], 2.8]], elites: [{ x: A.x, y: A.y, r: 5 }] });
  }
  // 날개 하나: 앞마당(안뜰·대전)은 셋이 같고, 대전에서 그 날개로만 문이 나 있어요(다른 날개 자리는 벽)
  const rooms = [
    rm('drawbridge', 19, 0, 4.2, 2.6, 'bridge', { along: 'x' }),
    rm('yard', 34, 0, 11, 9.5, 'yard', { name: '무너진 안뜰' }),
    rm('gatehouse', 48, 0, 3.4, 3.2, 'bridge', { along: 'x' }),
    rm('hall', 66, 0, 15, 10.5, 'hall', { name: '핏빛 대전' }),
  ];
  if (D === 'pit') rooms.push(rm('nhall', 66, -13.5, 3.2, 3.2, 'bridge', { along: 'y' }), rm('pit', 66, -29, 14.5, 12.5, 'pit', { name: '불구덩이', boss: 'nkBrute' }));
  if (D === 'battery') rooms.push(rm('shall', 66, 13.5, 3.2, 3.2, 'bridge', { along: 'y' }), rm('battery', 66, 29, 14.5, 12.5, 'battery', { name: '포대', boss: 'nkGunner' }));
  if (D === 'gallery') rooms.push(rm('ehall', 83.6, 0, 2.9, 3.2, 'bridge', { along: 'x' }), rm('gallery', 98.5, 0, 12.2, 10, 'gallery', { name: '기사의 회랑', boss: 'nkKnight' }));
  // 잔몹 무리: 안뜰 셋 · 대전 셋 · 날개 통로 앞 하나 — 날개마다 섞임이 달라요(불구덩이 임프·눈, 포대 수문병·눈, 회랑 수문병·쥐)
  const MIXES = { pit: ['imp', 'imp', 'eye', 'mix'], battery: ['guard', 'eye', 'eye', 'mix'], gallery: ['guard', 'guard', 'mix', 'imp'] }[D];
  const wing = { pit: [66, -8], battery: [66, 8], gallery: [82, 0] }[D];
  const packs = [[28, -4.5], [39, 4], [31, 5.5], [57, -4.6], [64, 5], [74, -4]].map(([x, y]) => pack(x, y, 3, MIXES)).concat([pack(wing[0], wing[1], 2, MIXES)]);
  const boss = rooms[rooms.length - 1];
  return Object.assign(out, { name: ZONES[z].name, nm: { x: -999, y: 0, r: 0, none: true }, keep: { rooms, gate: null, packs, deco: Math.floor(R() * 1e6) },
    clearings: [P], paths: [], elites: [{ x: boss.x, y: boss.y, r: 5 }] });
};
// 프롤로그 동굴: a narrow dark passage that opens into one vast hall, where something huge sleeps
window.generateCave = function () {
  const A = { x: 10, y: 0, r: 5, main: 0 }, B = { x: 26, y: 2.5, r: 4.2, main: 1 }, H = { x: 48, y: 0, r: 13, main: 2 };
  return { zone: 0, cave: true, seed: 13, name: '어두운 동굴', region: 2, clearings: [A, B, H],
    paths: [[[A.x, A.y], [18, 3.4]], [[18, 3.4], [B.x, B.y]], [[B.x, B.y], [33, -.6]], [[33, -.6], [H.x - 6, H.y]]],
    pois: [], chests: [], lanterns: [], exits: [{ x: -400, y: 0, to: 'town', label: '' }], ruins: null, pools: [], ferry: null, holes: null, hideout: null, way: null,
    box: { x: A.x + 1.6, y: A.y + .4 }, hall: H, bounds: MAP_BOUNDS, elites: [] };
};
window.waterLine = y => MAP.water.x + Math.sin(y * .23) * 1.4 + Math.sin(y * .61 + 2) * .5;
window.onPier = (x, y, m = 0) => { const p = MAP.pier; return p && x > p.x0 - m && x < p.x1 + m && y > p.y0 - m && y < p.y1 + m; };
