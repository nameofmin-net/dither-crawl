# Dither Crawl 사운드 출처

모든 샘플과 음악은 CC0 1.0 (퍼블릭 도메인)입니다. 출처 표시 의무는 없지만 감사의 뜻으로 적어 둡니다.
게임에 들어가기 전에 잘라내고(한 번 치는 소리만), 페이드, -16 LUFS 맞춤, 모노 96 kbps MP3로 바꿨어요.

## 배경음악 (audio/music)
| 파일 | 원곡 | 만든 사람 | 출처 |
| --- | --- | --- | --- |
| town.mp3 | 8bit Action Stage Select · Plains | MintoDog | opengameart.org/content/8bit-action-stage-select |
| forest.mp3 | 8bit Action Stage Select · Forest | MintoDog | 〃 |
| shrine.mp3 | 8bit Action Stage Select · Castle | MintoDog | 〃 |
| marsh.mp3 | 8bit Action Stage Select · Underground | MintoDog | 〃 |
| canyon.mp3 | 8bit Action Stage Select · Mountain | MintoDog | 〃 |
| frost.mp3 | 8bit Action Stage Select · Snow | MintoDog | 〃 |
| spire.mp3 | 8bit Action Stage Select · Amusement Park | MintoDog | 〃 |
| rift.mp3 | 8bit Action Ending | MintoDog | opengameart.org/content/8bit-action-ending |
| boss_final.mp3 | 8bit Action Final Boss Battle · Climax (200 BPM) | MintoDog | opengameart.org/content/8bit-action-final-boss-battle |
| boss.mp3 | 8bit Action Final Boss Battle (185 BPM) | MintoDog | opengameart.org/content/8bit-action-final-boss-battle |
| amb_forest.mp3 | Amb Outside 1 (loop) | OpenGameArt | opengameart.org/content/amb-outside-1 |
| amb_rain.mp3 | Amb Rain Loop 1 | OpenGameArt | opengameart.org/content/amb-rain-loop-1 |

(사본: github.com/zuujis-cc0/opengameart-music, opengameart-sound-effect-8)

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
- **직접 합성 (Dither Crawl, CC0)**: sk_* 22종 (스킬 소리: 바람·회전·불·얼음·번개·전기·어둠·빛·대지·모으기·광선·순간이동·방패·화살 연사·낙하·보호막·저주·던지기·함성·연기·다단 타격). tools/sfxgen.py로 다시 만들 수 있어요.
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
