# Dither Crawl 사운드 출처

효과음과 환경음은 CC0 1.0 (퍼블릭 도메인)입니다. 출처 표시 의무는 없지만 감사의 뜻으로 적어 둡니다.
게임에 들어가기 전에 잘라내고(한 번 치는 소리만), 페이드, -16 LUFS 맞춤, 모노 96 kbps MP3로 바꿨어요.
배경음악(환경음 빼고)은 CC0가 아니에요: 아래처럼 Suno로 만든 곡이라 이 게임용이에요.

## 배경음악 (audio/music)
2026-12-03에 **Suno**(suno.com, 모델 v6, 연주곡)로 새로 만들었어요. Pro 요금제를 구독하는 동안 만들고 Suno의 다운로드로 받은 곡이라 Suno 약관상 곡의 권리는 만든 사람(저장소 주인)에게 있고 상업 이용도 돼요. CC0가 아니니 다른 곳에 가져다 쓰려면 저장소 주인에게 물어봐 주세요.
곡마다 2버전을 만들어 Suno의 듣기 분석(목소리 유무·분위기·루프)으로 하나를 고르고, `tools/bgm/loop.py`로 맨 앞 무음·끝 페이드를 자르고 인트로는 남긴 채 본문 끝을 본문 시작 바로 앞 소리로 2초 겹쳐(루프 시작 초는 game.js `MUSIC_LOOP`), −16 LUFS·112 kbps 스테레오 MP3로 바꿨어요.

| 파일 | 쓰는 곳 | Suno 곡 제목 · 스타일 요약 |
| --- | --- | --- |
| title.mp3 | 타이틀 화면 · 엔딩 | Dither Crawl - Title · 첼로·하프·종, 느리게 커지는 어두운 오케스트라 |
| town.mp3 | 마을 '등불 나루' | Dither Crawl - Lantern Ferry · 나무 피리·류트·피치카토, 해 질 녘 강가 마을 |
| forest.mp3 | 이끼 숲 | Dither Crawl - Mossy Forest · 하프·목관·현, 신비로운 숲 |
| castle.mp3 | 무너진 사당(구역 3) · 무너진 성채 | Dither Crawl - Fallen Citadel · 파이프 오르간·종·합창 |
| spider.mp3 | 거미 동굴 | Dither Crawl - Spider Cave · 피치카토·오르골·저음 울림 |
| marsh.mp3 | 안개 늪 | Dither Crawl - Misty Marsh · 플루트·활 현·안개 패드 |
| goblin.mp3 | 고블린 소굴 | Dither Crawl - Goblin Warren · 바순·피치카토·마림바 |
| canyon.mp3 | 붉은 협곡 | Dither Crawl - Red Canyon · 샤쿠하치·현·타이코 |
| desert.mp3 | 모래 바다 | Dither Crawl - Sea of Sand · 네이 피리·우드·다르부카 |
| sea.mp3 | 검은 돛 바다 | Dither Crawl - Black Sail Sea · 금관·현·북, 어두운 해적풍 |
| frost.mp3 | 서리 고원 | Dither Crawl - Frost Highland · 종·저음 현·행진 북 |
| ogre.mp3 | 오우거 동굴 | Dither Crawl - Ogre Cave · 전쟁 북·금관·저음 현 |
| volcano.mp3 | 잿빛 화산 | Dither Crawl - Ash Volcano · 북·신스 베이스·금관 |
| spire.mp3 | 폭풍 첨탑 | Dither Crawl - Storm Spire · 현·금관·팀파니 |
| rift.mp3 | 별빛 틈 | Dither Crawl - Starlit Rift · 첼레스타·현·합창 |
| boss.mp3 | 보스전 (모든 보스, 프롤로그 용) | Dither Crawl - Boss Battle · 빠른 현·금관·북·합창 |
| boss_final.mp3 | 틈을 지키는 것 · 용 아그나르 | Dither Crawl - Final Battle · 오르간·합창·팀파니 |

환경음 (CC0):

| 파일 | 원곡 | 만든 사람 | 출처 |
| --- | --- | --- | --- |
| amb_forest.mp3 | Amb Outside 1 (loop) | OpenGameArt | opengameart.org/content/amb-outside-1 |
| amb_rain.mp3 | Amb Rain Loop 1 | OpenGameArt | opengameart.org/content/amb-rain-loop-1 |

예전 배경음악(12/3까지, MintoDog '8bit Action' 시리즈, OpenGameArt CC0)은 git 기록에 남아 있어요.

## 효과음 (audio/sfx)
- **Kenney · RPG Audio** (kenney.nl, CC0): slash1·2, cloth1·2, coins1·2, knife1, belt, latch, pot, step0~9
- **sfx-kit** (github.com/wyzowl/sfx-kit, CC0, 직접 만든 효과음): imp_* (충격 9종), slam, boom, shimmer, sparkle, shim_soft, whoosh_*, swish_*, coindrop, bubble, popout, flourish, poof, faller, riser
- **Medieval Sound Effects · Weapon Impacts / Weapon Textures** (OpenGameArt, CC0): clang1~3, clang_h, dswing1~3, aswing1·2, bow1·2, draw
- **Wet / Deep Bone Break SFX** (OpenGameArt, CC0): wet1·2, deep1
- **Pop Effect Sounds** (OpenGameArt, CC0): pop1·2
- **Cure Magic** (OpenGameArt, CC0): cure
- **Monster SFX** (OpenGameArt, CC0): growl
- **Slime Jump Effect** (OpenGameArt, CC0): slime
- **Electricity Game Sound Pack · shieldhit** (OpenGameArt, CC0): shield
- **Stone Door** (OpenGameArt, CC0): door
- **Beatscribe · Homebrew Free Jingle and Fanfare** (github.com/Beatscribe/homebrew_vgm, CC0, SNES 버전): treasure, boss_in, victory, fail

pixel-plays의 mp3 음악은 쓰지 않았어요. 신스 효과음(SOUNDS2)은 게임 자체 코드이고, 샘플 밑에 얇게 깔려요.
- **직접 합성 (Dither Crawl, CC0)**: sk_* 21종 (스킬 소리: 바람·회전·불·번개·전기·어둠·빛·대지·모으기·광선·순간이동·방패·화살 연사·낙하·보호막·저주·던지기·함성·연기·다단 타격). 얼음(sk_ice)은 12/3에 아래 '두툼한 얼음 깨짐'으로 바꿈. tools/sfxgen.py로 다시 만들 수 있어요.
- **점프·양손검·스타일 스킬 효과음 (12/1, 모두 CC0, OpenGameArt · 사본 github.com/zuujis-cc0)**
  - Medieval Sound Effects · Weapon Textures/Impacts: whoosh_big·whoosh_big2(Axe Swing), blade_ring(Sabre Draw Fast), clang_big, katana_draw, katana_sheath
  - Various Sound Effects (0·8): jump_whump, land_heavy, rubble(break_stone), crush, boom_dull, grind_stone, grind_metal
  - Dog-O SFX: land_thud · Low Rumbling: rumble · Metal Footsteps on Concrete: metal_step
  - Electricity Game Sound Pack: thunder_crack(groundhit·hit 겹침), flash_step(teleport_1)
  - 4 Demon voice(DL DEMON GROWL) + deathboom: dragon_roar · 8-bit platformer sfx(dashwoosh): wave_whoosh · gold-coin-6: coin_ring
  - basic-sound-effects(bell3)·Chimey UI(Chime_LevelUp) + 직접 합성한 합창: holy_descend, holy_bell
- **강화 망치질 효과음 (12/1, 모두 CC0, OpenGameArt · 사본 github.com/zuujis-cc0/opengameart-sound-effect-9)**
  - Hammer on Anvil (themightyglider): anvil_ting1·2·3 (세 번 친 녹음을 한 번씩 잘라 씀)
  - Blacksmith's Hammer (VishwaJai): smith_hammer
  - Metal Impact Sounds (BMacZero): anvil_tink1·2·3 (clink1~3, 튕겨 다시 닿는 소리), metal_thud (thud3)
- **격투 타격음 (12/1 밤, 직접 합성 · CC0)**: `tools/punchgen.py`(numpy로 합성 → ffmpeg로 −16 LUFS·mp3)
  - fpunch1·2·3 (가벼운 주먹 '팍'), fpunch_h1·2 (묵직한 '퍽'), fsmash (마무리 한 방 '콰앙'), fkick (발차기 적중), fdash (파고드는 '슉')
- **천수 종소리 (12/2, 직접 합성 · CC0)**: `tools/bellgen.py`(numpy로 합성 → punchgen.write로 −16 LUFS·mp3) — `fbell`(큰 범종: 당목 쿵 + 맥놀이 울림 + 배음) → `fs_bell`, `fbell_s`(작은 싱잉볼) → `fs_ding`
- **보스 목소리 (12/2, 모두 CC0, OpenGameArt · 사본 github.com/zuujis-cc0/opengameart-sound-effect-3·4·8·9)**: `tools/bossvox.py`가 녹음을 내려받아 늦추기(낮고 느리게)·겹치기·메아리·투구 울림·전기 떨림을 더하고 −16 LUFS mp3로 → `bv_{보스}_{roar·grunt·die}` 30개 (오르둔·하르벤·두르감·붉은등·성주·이스베른·재의 군주·번개빛 수호자·틈을 지키는 것, 12/2 용 아그나르 `bv_dragon_*`: 깊은 포효·악마 으르렁·늑대 괴물·howl을 늦춰 겹침)
  - CC0 Deep Monster Roar (trazzz123), Bear Growls (AntumDeluge), Wolf Monster Sound, Monster Spawn / Rune Summon Sound
  - Insect Sounds (붉은등: 아주 늦춘 벌레 울음), 25 sounds from Avalanche minigame (big_monster_death·wraith_death·howl)
  - Demon Voice (Demon Lord: growl·snarl·fight grunt·dies), Ghost Voice Pack (Sorth, 말이 없는 망령 신음)
- **보물 고블린 목소리 (12/2, CC0, 위 Demon Voice)**: `tools/gobvox.py`가 bossvox와 반대로 빠르고 높게 돌려 → `gob_laugh`(짧은 기합을 잘게 잘라 음을 올리며 되풀이한 낄낄 웃음)·`gob_squeak1·2`(맞을 때 깩)·`gob_shriek`(깜짝)·`gob_die`(쓰러짐). 나머지(gob_burst·gob_coins·gob_portal)는 기존 샘플을 겹쳐 게임 안에서 만듦
- **보스 타격음 (12/2)**: boss_slam·boss_slam_big·boss_fall·boss_lift·boss_whirl·boss_roll·boss_splash·boss_nova·boss_drop(_ice·_fire)·sig_boom_s·sig_boom_b·hurt_boss — 위 샘플(land_heavy·boom·boom_dull·deep1·crush·rubble·rumble·grind_stone·whoosh_big·wet·slime·bubble·sk_*)을 겹쳐 게임 안에서 만듦(새 파일 없음)
- **거미 동굴 (12/2, 모두 CC0)**: `tools/dnsfx.py`가 bossvox와 같은 OpenGameArt CC0 벌레 녹음(Insect Sounds)을 잘라 −20 LUFS mp3로 → `insect_tick`(다리 딸깍)·`insect_hiss`(쉭)·`insect_die`(죽음). 거미 여왕 목소리 `bv_brood_{roar·grunt·die}`는 `tools/bossvox.py`(brood). 나머지 거미 소리(sp_*·web_*·egg_*·poison_*·brood_*)는 기존 샘플을 겹쳐 게임 안에서 만듦(dungeon.js DN.SFX)
- **고블린 소굴 (12/2, CC0 · 직접 합성)**: `tools/dnsfx.py`가 위 보스 목소리와 같은 Demon Voice(grunt·snarl·dies)·Avalanche wraith_death를 빠르고 높게 잘라 −20 LUFS mp3로 → `gd_yap1·2`(깩깩)·`gd_cackle`(낄낄)·`gd_yelp`(꽥)·`gd_die`, 늦추고 낮춰 `boar_snort`·`boar_squeal`(멧돼지). `fuse`(심지)·`war_drum`(가죽 북)·`war_horn`(뿔나팔)은 numpy로 직접 합성(CC0). 고블린 왕 목소리 `bv_gobking_{roar·grunt·die}`는 `tools/bossvox.py`(gobking). 나머지(bomb_*·shield_*·cart_*·coin_*·king_*…)는 기존 샘플을 겹쳐 게임 안에서 만듦(dungeon.js DN.SFX)
- **모래 바다 (12/2, CC0 · 직접 합성)**: `tools/dnsfx.py`가 `sand_shh`(모래 쏴)·`sand_slide`(흘러내림)·`snake_hiss`(뱀)·`whale_moan`(고래 노래)·`whale_spout`(숨구멍 분수)·`whale_suck`(들이쉼)은 numpy로 직접 합성, `camel_bawl`(낙타: Bear Growls 곰을 높이고 떨림)·`bandit_hyah`(도적 기합: Demon Voice grunt)는 위 CC0 녹음을 잘라 −20 LUFS mp3로. 모래고래 목소리 `bv_sandwhale_{roar·grunt·die}`는 `tools/bossvox.py`(sandwhale: whale_moan + Deep Monster Roar·Ghost Voice·big_monster_death). 나머지 사막 소리(sand_*·scorp_*·viper_*·antlion_*·hoof_trot·camel_*·whale_*)는 기존 샘플을 겹쳐
- **오우거 동굴 (12/2, CC0 · 직접 합성)**: `tools/dnsfx.py`가 위 CC0 녹음(Bear Growls·Demon Voice grunt·snarl·dies·Deep Monster Roar·Ghost Voice)을 늦추고 겹쳐 −20 LUFS mp3로 → `og_grunt1·2`(오우거 끙)·`og_roar`(포효)·`og_huff`(콧김)·`og_die`(쓰러짐)·`og_choke`(고기에 목 멤)·`sh_cackle`(주술사 낄낄)·`sh_whisper`(주문 속삭임), `sh_chant`(주문 읊기)·`bone_rattle`(뼈 딸랑이)·`chain_rattle`(사슬 철렁)은 numpy로 직접 합성. 대족장 목소리 `bv_ogrechief_{roar·grunt·die}`는 `tools/bossvox.py`(ogrechief: og_roar·og_grunt1·og_die·og_choke를 재료로). 나머지 오우거 소리(og_*·rock_*·bind_*·hex_*·blood_*·totem_*·chain_*·feast_*·rune_flare)는 기존 샘플을 겹쳐
- **검은 돛 바다 (12/3, CC0 · 직접 합성)**: `tools/dnsfx.py`가 `pistol`(수발총 탕)·`cannon`(대포 쾅)·`cball_whistle`(포탄 휘파람)·`wood_creak`(나무 삐걱)·`parrot`(앵무새)·`splash`(물 첨벙)은 numpy로 직접 합성, `pir_yell`·`pir_laugh`·`pir_die`(뱃사람: Demon Voice grunt·growl·dies를 조금 높임)·`drown_groan`(물에 빠진 선원: Ghost Voice를 늦추고 메아리)은 위 CC0 녹음을 잘라 −20 LUFS mp3로. 선장 모르그 목소리 `bv_corsair_{roar·grunt·die}`는 `tools/bossvox.py`(corsair: Demon Voice + 위 pir_laugh·pir_die·splash). 나머지(cutlass·harpoon_*·anchor_*·hook_throw·ball_*·pistol_cock·ramrod·cball_hit·drown_rise)는 기존 샘플을 겹쳐 게임 안에서 만듦
- **두툼한 얼음 깨짐 (12/3, CC0 녹음 겹침 · 직접 합성)**: 예전 얼음 소리(sk_ice, frost_burst의 칼 울림·반짝임 겹)가 유리잔처럼 들려서 `tools/icegen.py`로 새로 만듦 → `ice_crack1·2·3`(얼음 맞음·시전, SFX sk_ice), `ice_shatter`(큰 얼음 터짐, SFX frost_burst). 위와 같은 OpenGameArt CC0 녹음(사본 github.com/zuujis-cc0/opengameart-sound-effect-6·8·9)을 늦추고 겹친 뒤 −16 LUFS mp3로
  - Deep Bone Crack/Break SFX (Zane Little Music): 굵게 갈라지는 첫 '쩍'(Deep Break 2·7·8, 늦춤)
  - Crunch sounds (cucumber) (cogitollc): 한 옥타브 가까이 늦춘 '와작' 세 겹 — 얼음덩이가 씹히듯 부서지는 결 (오이·셀러리를 늦추는 건 얼음 폴리의 오랜 방법)
  - Crunch sounds (burnt toast) (cogitollc): 잘게 잘라 늦춘 뒤이어 떨어지는 얼음 조각
  - Breaking Rock (themightyglider) · Various Sound Effects (0) break_stone: 늦춰서 아래쪽 무게·땅울림
  - 직접 합성(numpy): 아래로 떨어지는 낮은 '쿵', 처음 0.3초에 몰린 짧은 잔금(울리지 않아 유리처럼 남지 않음)
- **정령 매 울음 (12/4, 직접 합성 · CC0)**: `tools/dnsfx.py`의 `hawk_cry`(키-이이야 매 울음: 높게 터졌다 쉰 소리로 내려앉는 FM 음 + 숨소리 잡음 + 짧은 메아리)를 numpy로 합성해 −20 LUFS mp3로
- **일레븐랩스 스킬 효과음 (12/11, ElevenLabs Sound Effects v3 · CC0 아님)**: 일레븐랩스 커넥터(MCP)의 효과음 노드(`eleven_text_to_sound_v3`)로 소리마다 후보 넷을 만들어 저장소 주인이 미리듣기에서 고른 것. Starter 요금제를 구독하는 동안 만들어 일레븐랩스 약관상 상업 이용이 돼요(다른 곳에 가져다 쓰려면 저장소 주인에게 물어봐 주세요). `tools/elevensfx.py`가 앞뒤 무음을 자르고 끝 페이드, −16 LUFS·모노 96 kbps mp3로 바꿔요. 보낸 글(영어)은 그 파일의 LIST에
  - `el_giant_rise`(거신 강림: 불기둥·땅울림·포효), `el_giant_slam`(달군 쇠메가 땅을 찍는 '쾅-치익'), `el_orb_gather`(쇳물 구슬로 바위가 빨려 드는 소용돌이), `el_orb_boom`(불붙은 바위가 떨어져 터짐)
  - `el_whoosh`(묵직한 휘두르기: SFX sk_whoosh·sk_swing·sk_swing_h), `el_shadow_step`(그림자 순간이동: dg_shadow), `el_dagger_slice`(날 선 '쉭-챙': sk_stab), `el_bow_heavy`(굵은 시위·화살 바람: bw_heavy_shot·bw_kb_shot), `el_holy_pillar`(성가가 내리꽂혀 쿵·종: bw_judg)
  - 2차: `el_boss_in`(보스 등장 짧은 곡)·`el_victory`(보스 처치 팡파르)는 일레븐랩스 **음악** 모델(`eleven_music_v2_5`, 연주곡)로, 운수 상자 미미 뽑기 `el_ga_open`(천막 들어감)·`el_ga_spin`(구슬 돌리기)·`el_ga_step`(등급 한 칸 오를 때, 칸마다 음을 높여 씀)·`el_ga_suck`(빛이 구슬로 빨려 듦)·`el_ga_epic`(에픽)·`el_ga_legend`(전설)·`el_ga_fail`(골드 모자람)·`el_ga_close`(천막 나감)는 효과음 v3로
  - 3차(전투 기본·평타, 같은 날): 효과음 v3로 다시 뽑아 같은 이름 SFX를 바꾼 것 31개(파일 이름 `el_` + SFX 이름). 타격 `el_hit_slash`·`el_hit_smash`·`el_hit_stab`·`el_hit_shoot`·`el_hit_fist`·`el_hit_fist_h`·`el_hit_fist_fin`·`el_splat`, 막기·처치·피격 `el_shell`·`el_block`·`el_kill`·`el_kill_big`·`el_hurt`·`el_groggy`·`el_fling`·`el_wall_slam`·`el_thud`·`el_puff`, 휘두르기·평타 `el_swish`·`el_heavy`·`el_jab`·`el_punch_h`·`el_kick`·`el_kick_spin`·`el_bow`·`el_hum`, 움직임 `el_roll`·`el_step_wet`·`el_squelch`·`el_leap_land`·`el_slam_big`
  - 4차(스킬 시전 공용, 같은 날): 효과음 v3로 다시 뽑아 같은 이름 SFX를 바꾼 것 22개. `el_sk_zap`·`el_sk_heavy`·`el_sk_bash`·`el_sk_throw`·`el_sk_fire`·`el_sk_thunder`·`el_sk_dark`·`el_sk_holy`·`el_sk_charge`·`el_sk_cry`·`el_sk_smoke`·`el_sk_fall`·`el_sk_tick`·`el_sk_markshot`·`el_sk_hit2`·`el_sk_whirl`·`el_sk_mastered`·`el_sk_beam`·`el_sk_blink`·`el_sk_shield`·`el_sk_ward`·`el_sk_curse`. `el_roll`은 같은 날 더 부드러운 재질(풀밭 위 천)로 다시 뽑아 바꿈
  - 5차(종소리 바꾸기, 같은 날): 불상 궁극기 말고 싱잉볼·종이 울리던 자리를 효과음 v3로. 격투가 `el_fs_palm_boom`(장풍 꽉 채워 쏨)·`el_fs_dash_hit`(정권 돌진 끝)·`el_fs_breath_on`(호흡 가다듬기)·`el_fs_guard_on`(철벽 막기)·`el_fs_iron_on`(금강신), 귀환 `el_recall_go`(빛기둥이 솟음)·`el_recall_land`(마을 도착), 활 `el_snipe_full`(모아쏘기 꽉 참: 날개 퍼덕)
  - 6차(스킬 연출 효과, 12/12): `el_flame_roar`(화염 방사)·`el_gust_blast`(돌풍)·`el_zap_crack`(전기 튐)·`el_thunder_crack`(벼락 갈라짐)·`el_thunder`(천둥)·`el_cleave_big`(크게 베기)·`el_blade_ring`(칼날 울림)·`el_sword_plant`(검 꽂기)·`el_katana_draw`(발도)·`el_katana_sheath`(납도)·`el_rubble`(돌 무너짐)·`el_rumble`(땅 울림)·`el_ground_crack`(땅 갈라짐)·`el_grind`(갈림)·`el_dragon_roar`(용 포효)·`el_coin_ring`(금화 울림)·`el_bw_halo`(활 날개·후광)
  - 7차(12/12): `el_fireball_boom`(화염구 폭발)·`el_wave_whoosh`(검기·장풍 큰 바람)·`el_growl`(으르렁)·`el_bw_wing`(날갯짓 한 번)·`el_bw_halo_wing`(활 궁극기 날개 퍼덕, el_bw_halo와 겹침)
  - 8차(활·격투·방패 스킬 전용, 12/12): 효과음 v3로 다시 뽑아 같은 이름 SFX를 바꾼 것 22개. 활 `el_bw_chain`(덫 사슬)·`el_bw_trap_slide`(덫이 미끄러져 감)·`el_bw_trap_set`(덫 설치)·`el_bw_trap_snap`(덫이 물음)·`el_bw_creak`(활이 휘는 삐걱)·`el_bw_kb_hit`(넉백 화살 맞음)·`el_bw_bowl`(날아간 몹끼리 부딪힘)·`el_bw_pierce`(관통 화살)·`el_bw_shim`(관통 화살 반짝)·`el_bw_lob`(연막 화살 곡사)·`el_bw_smoke_pop`(연막 터짐)·`el_bw_pin`(무거운 화살이 땅에 박힘)·`el_bw_sky_up`(하늘로 쏘아 올림)·`el_bw_seek_launch`(유도 화살)·`el_bw_holy_boom`(빛 화살 터짐)·`el_snipe_wing`(저격 날개 펼침)·`el_hawk_cry`(정령 매 울음, 12/4 직접 합성한 hawk_cry 대신), 격투 `el_fs_rush`(정권 돌진)·`el_fs_ki`(장풍 모으기)·`el_fs_crush`(여래신장 짓누름), 방패 `el_sh_ghost`(빛의 방패가 맺힘)·`el_sh_ghost_hit`(빛의 방패가 부딪힘)
  - 9차(사용자 피드백, 12/12): `el_hit_staff`(지팡이 마력탄이 맞음, 예전엔 칼 소리)·`el_st_cshot`(지팡이 모아쏘기 큰 불덩이가 날아감)·`el_st_cboom`(그 불덩이가 터짐)
  - 10차(사용자 피드백, 12/12): `el_hit_slash`(한손검 타격, 같은 이름을 다시 뽑아 바꿈)·`el_hit_cleave`(양손검 타격, 새것)·`el_bow`(활 평타, 얇은 시위 소리로 바꿈)·`el_bw_hold`(활 모으기 시위 당김, 새것)
  - 11차(사용자 피드백, 12/12): `el_snipe_shot`(덜 모은 저격 발사: 길게 뻗는 마법 화살, 예전 bow+wave_whoosh+cloth 겹 대신)
