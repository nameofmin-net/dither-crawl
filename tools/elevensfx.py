"""일레븐랩스 효과음으로 스킬 소리 고도화 (12/11).
일레븐랩스 Sound Effects API(POST /v1/sound-generation)로 후보를 여러 개 받아, 다듬고(앞뒤 무음 자르기·페이드·
-16 LUFS·모노 96 kbps mp3), 지금 게임 소리(SFX 겹)와 나란히 들어 보는 미리듣기 페이지를 만듭니다.

  python3 tools/elevensfx.py gen [이름…]     후보마다 n개 받아 RAW에 (이미 받은 건 건너뜀). 키: ELEVENLABS_API_KEY
                                             (없으면 헤더 없이 보냄: 환경 Network secrets가 프록시에서 붙여 줄 때)
  python3 tools/elevensfx.py prep            RAW → PREV (다듬기)
  python3 tools/elevensfx.py now             지금 게임 소리를 game.js SFX 표대로 겹쳐 PREV/now_{이름}.mp3 (같은 크기)
  python3 tools/elevensfx.py page            PREV/index.html 미리듣기 (아티팩트로 올림)
  python3 tools/elevensfx.py pick 이름 번호   고른 후보를 audio/sfx/el_{이름}.mp3로
  python3 tools/elevensfx.py list            후보 표
  python3 tools/elevensfx.py lufs 종류[:크기]… game.js SFX 겹을 한꺼번에 울린 크기(LUFS): SND_LUFS·크기 맞출 때

RAW·PREV는 저장소 밖(프로젝트 파일 sfx-eleven/)이라 스레드가 바뀌어도 남아요. 바꿀 땐 ELSFX_DIR.
"""
import html, json, os, re, shutil, subprocess, sys, tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SFXDIR = os.path.join(ROOT, 'audio', 'sfx')
BASE = os.environ.get('ELSFX_DIR', '/mnt/project-files/sfx-eleven/')
RAW, PREV = os.path.join(BASE, 'raw'), os.path.join(BASE, 'prev')
API = 'https://api.elevenlabs.io/v1/sound-generation'
MODEL = os.environ.get('ELSFX_MODEL', 'eleven_text_to_sound_v3')
# 12/11 첫 후보 36개는 일레븐랩스 커넥터(MCP)의 sfx 노드(eleven_text_to_sound_v3)로 만들어 RAW에 받았어요. gen은 API 키로 같은 일을 할 때

# 후보: 이름 · 무엇 · 일레븐랩스에 보낼 글(영어가 잘 들음) · 길이(초) · 몇 개 · 글을 얼마나 따를지(0~1)
# now: 지금 게임에서 그 순간 나는 소리 [(SFX 이름, 시작 초, 크기)] — 미리듣기에서 '지금'으로 비교
# to: 고르면 바꿀 곳 (메모)
LIST = [
    dict(name='giant_rise', ko='거신 강림: 불기둥과 함께 솟는 해골 거신', dur=2.6, n=4, pi=.45,
         prompt='Pillar of fire erupting from cracked earth, deep rumbling ground, ending in a low guttural monster roar',
         now=[('sk_earth', 0, 1), ('rumble', 0, .9), ('fireball_boom', 0, .5)], to='smSumStart'),
    dict(name='giant_slam', ko='거신 메 내리치기: 달군 쇳덩이가 땅을 찍음', dur=1.2, n=4, pi=.5,
         prompt='Red-hot iron sledgehammer slamming stone ground, deep metallic boom, sizzling sparks, dry',
         now=[('heavy', 0, .85), ('rubble', 0, .65), ('ground_crack', 0, .6), ('heavy', 0, .6)], to='smGiantHit · 거신 강림 내리치기'),
    dict(name='orb_gather', ko='쇳물 구슬 모으기: 바위가 빨려 드는 소용돌이', dur=2.2, n=4, pi=.45,
         prompt='Swirling molten rock vortex sucking in boulders, rising grinding rumble and fire crackle building up',
         now=[('rumble', 0, .35), ('rubble', .4, .18), ('rubble', 1.2, .18)], to='smOrb'),
    dict(name='orb_boom', ko='쇳물 구슬 터짐: 던진 운석이 떨어짐', dur=2.0, n=4, pi=.45,
         prompt='Flaming boulder crashing into the ground, huge explosion, rocks shattering, lava hiss, rumbling aftershock',
         now=[('heavy', 0, .85), ('rubble', 0, 1), ('ground_crack', 0, .6), ('fireball_boom', 0, .9)], to='sm_u_meteor 떨어질 때'),
    dict(name='whoosh', ko='스킬 휘두르기 (sk_whoosh, 10곳)', dur=.6, n=4, pi=.5,
         prompt='Heavy weapon swing whoosh, thick and fast, close-mic, no impact',
         now=[('sk_whoosh', 0, 1)], to='SFX sk_whoosh'),
    dict(name='shadow_step', ko='단검 그림자 걸음·난도질: 그림자 순간이동', dur=.7, n=4, pi=.45,
         prompt='Dark airy teleport swoosh vanishing with a soft smoky pop, faint eerie whisper',
         now=[('sk_blink', 0, 1)], to='st_shadow · st_frenzy (sk_blink)'),
    dict(name='dagger_slice', ko='단검 스킬 베기·찌르기: 날 선 쉭-챙', dur=.5, n=4, pi=.5,
         prompt='Fast dagger slash, thin crisp blade swish with a short metallic ring',
         now=[('sk_stab', 0, 1)], to='SFX sk_stab'),
    dict(name='bow_heavy', ko='활 무거운 화살·넉백 화살: 굵은 시위', dur=1.0, n=4, pi=.5,
         prompt='Powerful longbow release, deep taut string twang with wood creak, heavy arrow whooshing away',
         now=[('bw_heavy_shot', 0, 1)], to='bw_heavy_shot · bw_kb_shot'),
    dict(name='holy_pillar', ko='활 심판의 빛기둥: 하늘에서 내리꽂히는 빛', dur=2.2, n=4, pi=.45,
         prompt='Angelic choir swell rushing downward into a deep magical boom, shimmering bell chimes fading out',
         now=[('bw_judg', 0, 1)], to='bw_judg'),
    # 2차 (12/11): 보스 등장·처치 짧은 곡(eleven_music_v2_5, m=1)과 운수 상자 미미 뽑기 소리
    dict(b=2, m=1, name='boss_in', ko='보스 등장 (소개 화면·보스 음악이 시작될 때)', dur=4.5, n=4,
         prompt='Dark orchestral boss encounter stinger: a sudden low brass blast with heavy timpani and taiko hits, tense string tremolo and a gasping choir, ending on a menacing held minor chord. Aggressive and cinematic, instrumental.',
         now=[('boss_in', 0, 1)], to='SFX boss_in'),
    dict(b=2, m=1, name='victory', ko='보스 처치 (쓰러지고 1.9초 뒤·엔딩·보물 고블린)', dur=6, n=4,
         prompt='Short triumphant orchestral victory fanfare: a bright heroic brass melody over rolling timpani and soaring strings with a cymbal swell, resolving on a warm sustained major chord. Celebratory and crisp, instrumental.',
         now=[('victory', 0, 1)], to='SFX victory'),
    dict(b=2, m=1, name='levelup', ko='레벨 업', dur=3.5, n=4,
         prompt='Very short bright fantasy level-up jingle: a quick rising harp arpeggio and glockenspiel into a sparkling brass chord with a soft choir swell. Uplifting and magical, instrumental.',
         now=[('levelup', 0, 1)], to='SFX levelup'),
    dict(b=2, name='ga_open', ko='미미 천막에 들어감', dur=1.6, n=4, pi=.45,
         prompt='Fortune teller tent curtain parting, soft wind chimes and a gentle magical shimmer',
         now=[('ga_open', 0, 1)], to='ga_open'),
    dict(b=2, name='ga_spin', ko='구슬 돌리기', dur=2.2, n=4, pi=.45,
         prompt='Crystal ball spinning up, glassy humming whirl rising in pitch with twinkling magic sparkles',
         now=[('ga_spin', 0, 1)], to='ga_spin'),
    dict(b=2, name='ga_step', ko='등급이 한 칸씩 오를 때 (게임에선 칸마다 음을 올려 씀)', dur=1.2, n=4, pi=.5,
         prompt='Single clear magical crystal chime, bright bell ding with a soft shimmering tail',
         now=[('ga_step1', 0, 1)], to='ga_step1~4'),
    dict(b=2, name='ga_suck', ko='에픽부터: 빛이 구슬로 빨려 듦', dur=1.0, n=4, pi=.45,
         prompt='Magical energy imploding inward, reversed whoosh sucked into a crystal ball, ending in a tight pop',
         now=[('ga_suck', 0, 1)], to='ga_suck'),
    dict(b=2, name='ga_small', ko='매직·레어 나옴', dur=1.0, n=4, pi=.45,
         prompt='Light magical item reveal, quick ascending sparkle chimes and a soft twinkle',
         now=[('ga_r2', 0, 1)], to='ga_r1 · ga_r2'),
    dict(b=2, name='ga_epic', ko='에픽 나옴', dur=2.0, n=4, pi=.45,
         prompt='Powerful magical item reveal, deep whoosh burst into a shimmering harp glissando and sparkling chimes',
         now=[('ga_r3', 0, 1)], to='ga_r3'),
    dict(b=2, name='ga_legend', ko='전설 나옴', dur=3.0, n=4, pi=.4,
         prompt='Legendary treasure reveal: a bright heavenly choir burst with golden bells, triumphant magical shimmer and a cascade of coins',
         now=[('ga_r4', 0, 1)], to='ga_r4'),
    dict(b=2, name='ga_fail', ko='골드 모자람·가방 꽉 참', dur=1.0, n=4, pi=.45,
         prompt='Comical magic fizzle, a sad little puff of smoke with a deflating descending whistle',
         now=[('ga_fail', 0, 1)], to='ga_fail'),
    dict(b=2, name='ga_close', ko='천막에서 나감', dur=.8, n=4, pi=.45,
         prompt='Heavy velvet curtain swishing closed with a soft fabric rustle',
         now=[('ga_close', 0, 1)], to='ga_close'),
    # 3차 (12/11): 2차에서 안 고른 다섯을 글 바꿔 다시 (후보 번호 5~8, i0)
    dict(b=3, i0=5, name='levelup', ko='레벨 업 (다시: 효과음 모델로 짧고 바로 터지게)', dur=2.8, n=4, pi=.5,
         prompt='Triumphant fantasy level up sound: a quick bright ascending harp and bell arpeggio bursting into a shimmering magical chord with sparkles, punchy start, game UI',
         now=[('levelup', 0, 1)], to='SFX levelup'),
    dict(b=3, i0=5, name='ga_spin', ko='구슬 돌리기 (다시)', dur=2.5, n=4, pi=.5,
         prompt='Mystical crystal orb spinning faster and faster, resonant singing glass hum swelling upward with a shimmering magical whirl, building anticipation',
         now=[('ga_spin', 0, 1)], to='ga_spin'),
    dict(b=3, i0=5, name='ga_suck', ko='에픽부터: 빛이 구슬로 빨려 듦 (다시)', dur=1.2, n=4, pi=.5,
         prompt='Reverse cymbal swell rushing inward into a deep magical thump, glittering energy pulled into a crystal',
         now=[('ga_suck', 0, 1)], to='ga_suck'),
    dict(b=3, i0=5, name='ga_small', ko='매직·레어 나옴 (다시)', dur=1.5, n=4, pi=.5,
         prompt='Pleasant item reveal chime: a bright glockenspiel flourish with a soft magical sparkle tail, fantasy game reward',
         now=[('ga_r2', 0, 1)], to='ga_r1 · ga_r2'),
    dict(b=3, i0=5, name='ga_fail', ko='골드 모자람·가방 꽉 참 (다시)', dur=1.2, n=4, pi=.5,
         prompt='Cute disappointed magic fail: a tiny sparkle sputters out into a soft puff of smoke with two short descending marimba notes',
         now=[('ga_fail', 0, 1)], to='ga_fail'),
    # 4차 (12/11): 레벨 업·매직/레어를 방향 둘씩 (후보 9~16)
    dict(b=4, i0=9, name='levelup', ko='레벨 업 A: 웅장하게 (금빛 터짐·합창)', dur=2.5, n=4, pi=.5,
         prompt='Epic RPG power up: a rising magical energy swell exploding into a bright golden burst with a short choir hit and sparkling bells',
         now=[('levelup', 0, 1)], to='SFX levelup'),
    dict(b=4, i0=13, name='levelup', ko='레벨 업 B: 레트로 (16비트 칩튠)', dur=2, n=4, pi=.5,
         prompt='Retro 16-bit fantasy RPG level up jingle, quick bright chiptune arpeggio fanfare ending on a sparkling high note',
         now=[('levelup', 0, 1)], to='SFX levelup'),
    dict(b=4, i0=9, name='ga_small', ko='매직·레어 A: 가볍게 퐁', dur=1, n=4, pi=.5,
         prompt='Soft magical pop reveal with a short twinkling chime and a gentle sparkle, cute and light',
         now=[('ga_r2', 0, 1)], to='ga_r1 · ga_r2'),
    dict(b=4, i0=13, name='ga_small', ko='매직·레어 B: 맑은 딩', dur=1.2, n=4, pi=.5,
         prompt='Satisfying reward ding: a bright crystal bell hit with a quick ascending sparkle shimmer, game item get',
         now=[('ga_r2', 0, 1)], to='ga_r1 · ga_r2'),
    # 5차 (12/11): 게임 효과음 전부 다시 뽑기 1차 — 전투 기본(맞히기·맞기·처치)·평타·움직임 42개, 이름 = SFX 종류
    dict(b=5, name='hit_slash', ko='한손검·양손검·도끼로 벤 타격', dur=1.0, n=4, pi=0.6,
         prompt='Short punchy sword slash hitting flesh and leather armor, sharp metallic swipe then a meaty thwack, fantasy action RPG hit sound, dry, no reverb, no music',
         now=[('hit_slash', 0, 1)], to='SFX hit_slash'),
    dict(b=5, name='hit_smash', ko='둔기 타격', dur=0.8, n=4, pi=0.55,
         prompt='Heavy mace smashing into an armored monster, dense blunt crunch with a low thump, punchy fantasy action game hit, dry',
         now=[('hit_smash', 0, 1)], to='SFX hit_smash'),
    dict(b=5, name='hit_stab', ko='짧은검·창으로 찌른 타격', dur=0.6, n=4, pi=0.55,
         prompt='Quick dagger stab piercing flesh, sharp short puncture with a tight thud, punchy fantasy action game hit, dry',
         now=[('hit_stab', 0, 1)], to='SFX hit_stab'),
    dict(b=5, name='hit_shoot', ko='화살이 맞음', dur=0.5, n=4, pi=0.55,
         prompt='Arrow striking a monster body, fast thwack of an arrowhead sinking in, short and punchy, dry',
         now=[('hit_shoot', 0, 1)], to='SFX hit_shoot'),
    dict(b=5, name='hit_fist', ko='주먹 타격', dur=0.7, n=4, pi=0.55,
         prompt='Solid punch landing on a body, tight meaty smack with a little cloth rustle, martial arts game hit, dry',
         now=[('hit_fist', 0, 1)], to='SFX hit_fist'),
    dict(b=5, name='hit_fist_h', ko='센 주먹 타격(연타·어퍼 스킬)', dur=1.0, n=4, pi=0.55,
         prompt='Powerful heavy punch landing, deep bassy body thump with a sharp crack on top, martial arts game impact, dry',
         now=[('hit_fist_h', 0, 1)], to='SFX hit_fist_h'),
    dict(b=5, name='hit_fist_fin', ko='마무리 주먹(정권 돌진·봉인)', dur=1.0, n=4, pi=0.55,
         prompt='Finishing blow punch, massive bone-rattling impact with a deep boom and a short shockwave, martial arts game, dry',
         now=[('hit_fist_fin', 0, 1)], to='SFX hit_fist_fin'),
    dict(b=5, name='hit_kick', ko='발차기 타격', dur=0.7, n=4, pi=0.55,
         prompt='Strong kick hitting a body, snappy whip-like smack with a thud and cloth flutter, martial arts game hit, dry',
         now=[('hit_kick', 0, 1)], to='SFX hit_kick'),
    dict(b=5, name='crit', ko='치명타', dur=0.7, n=4, pi=0.55,
         prompt='Critical hit, extra sharp heavy impact with a bright metallic ring sparkle on top, satisfying action RPG crit, dry',
         now=[('crit', 0, 1)], to='SFX crit'),
    dict(b=5, name='shell', ko='단단한 몹(껍질·갑옷)을 맞힘', dur=1.0, n=4, pi=0.5,
         prompt='Weapon hitting a hard beetle shell, dull clank of metal on chitin and stone, deflected blow, dry',
         now=[('shell', 0, 1)], to='SFX shell'),
    dict(b=5, name='block', ko='막힘·튕겨냄(패링)', dur=0.5, n=4, pi=0.55,
         prompt='Weapon blocked by a steel shield, short sharp metallic clang, parry, dry',
         now=[('block', 0, 1)], to='SFX block'),
    dict(b=5, name='kill', ko='몹 처치', dur=0.7, n=4, pi=0.5,
         prompt='Small monster killed, wet squelchy burst with a soft pop, fantasy game enemy death, short',
         now=[('kill', 0, 1)], to='SFX kill'),
    dict(b=5, name='kill_big', ko='큰 몹·강한 마무리 처치', dur=2.0, n=4, pi=0.6,
         prompt='Heavy monster killing blow, deep bone-crunching impact with a low boom and a wet splatter tail, fantasy action RPG, punchy, no music',
         now=[('kill_big', 0, 1)], to='SFX kill_big'),
    dict(b=5, name='hurt', ko='내가 맞음', dur=0.6, n=4, pi=0.55,
         prompt='Player character getting hit, short dull body impact with a cloth rustle, no voice, dry',
         now=[('hurt', 0, 1)], to='SFX hurt'),
    dict(b=5, name='hurt_boss', ko='보스가 큰 피해를 받음', dur=0.9, n=4, pi=0.55,
         prompt='Huge monster taking a heavy hit, deep fleshy impact with a low boom, no voice, dry',
         now=[('hurt_boss', 0, 1)], to='SFX hurt_boss'),
    dict(b=5, name='groggy', ko='몹이 그로기(기절)에 걸림', dur=1.0, n=4, pi=0.5,
         prompt='Enemy stunned and dazed, heavy hit followed by a wobbly descending dizzy whirl with little twinkles, fantasy game stun',
         now=[('groggy', 0, 1)], to='SFX groggy'),
    dict(b=5, name='fling', ko='몹이 날아감', dur=0.7, n=4, pi=0.5,
         prompt='Enemy knocked flying through the air, fast whoosh with a cloth flutter, no impact',
         now=[('fling', 0, 1)], to='SFX fling'),
    dict(b=5, name='wall_slam', ko='몹이 벽에 처박힘', dur=0.8, n=4, pi=0.55,
         prompt='Body slammed hard into a stone wall, heavy crunchy thud with crumbling pebbles, dry',
         now=[('wall_slam', 0, 1)], to='SFX wall_slam'),
    dict(b=5, name='splat', ko='피 튀는 타격(출혈·꿰뚫기)', dur=0.6, n=4, pi=0.55,
         prompt='Bloody slash wound, wet juicy splat with a short squelch, gore hit, dry',
         now=[('splat', 0, 1)], to='SFX splat'),
    dict(b=5, name='thud', ko='둔탁한 넉백 타격', dur=1.0, n=4, pi=0.55,
         prompt='Heavy blunt knockback hit, deep dull thud, punchy, dry',
         now=[('thud', 0, 1)], to='SFX thud'),
    dict(b=5, name='armor_crack', ko='보호막·갑옷이 깨짐', dur=0.8, n=4, pi=0.5,
         prompt='Magical shield or armor breaking, metallic crack and shatter with a crunchy crumble, dry',
         now=[('armor_crack', 0, 1)], to='SFX armor_crack'),
    dict(b=5, name='puff', ko='연기·먼지가 퍽', dur=0.7, n=4, pi=0.5,
         prompt='Soft puff of smoke and dust, airy poof, short',
         now=[('puff', 0, 1)], to='SFX puff'),
    dict(b=5, name='swish', ko='짧은검·한손검·창 평타 휘두름', dur=0.5, n=4, pi=0.55,
         prompt='Light sword swing whoosh, quick thin blade swish through air, no impact, close-mic',
         now=[('swish', 0, 1)], to='SFX swish'),
    dict(b=5, name='heavy', ko='양손검·둔기 평타 휘두름', dur=0.8, n=4, pi=0.55,
         prompt='Heavy two-handed weapon swing, deep thick whoosh through air, no impact, close-mic',
         now=[('heavy', 0, 1)], to='SFX heavy'),
    dict(b=5, name='jab', ko='주먹 잽', dur=0.5, n=4, pi=0.55,
         prompt='Very quick fist jab, tiny fast air swipe, no impact',
         now=[('jab', 0, 1)], to='SFX jab'),
    dict(b=5, name='punch', ko='주먹 평타', dur=0.5, n=4, pi=0.55,
         prompt='Fast punch thrown through the air, short whoosh with a sleeve rustle, no impact',
         now=[('punch', 0, 1)], to='SFX punch'),
    dict(b=5, name='punch_h', ko='센 주먹 평타', dur=0.7, n=4, pi=0.55,
         prompt='Strong hook punch thrown, thicker whoosh with a cloth snap, no impact',
         now=[('punch_h', 0, 1)], to='SFX punch_h'),
    dict(b=5, name='kick', ko='발차기', dur=0.8, n=4, pi=0.55,
         prompt='Fast kick swinging through the air, whoosh with pants cloth flap, no impact',
         now=[('kick', 0, 1)], to='SFX kick'),
    dict(b=5, name='kick_h', ko='센 발차기', dur=0.9, n=4, pi=0.55,
         prompt='Powerful high kick, heavy whoosh with a cloth snap, no impact',
         now=[('kick_h', 0, 1)], to='SFX kick_h'),
    dict(b=5, name='kick_spin', ko='돌려차기', dur=1.0, n=4, pi=0.55,
         prompt='Spinning roundhouse kick, circular rising whoosh with cloth flutter, no impact',
         now=[('kick_spin', 0, 1)], to='SFX kick_spin'),
    dict(b=5, name='bow', ko='활 평타 쏘기', dur=0.6, n=4, pi=0.55,
         prompt='Shortbow arrow release, crisp string twang and arrow whoosh, no impact',
         now=[('bow', 0, 1)], to='SFX bow'),
    dict(b=5, name='draw', ko='활시위 당기기(모아 쏘기)', dur=0.9, n=4, pi=0.5,
         prompt='Drawing a bow string back slowly, wood and string creaking with tension, no release',
         now=[('draw', 0, 1)], to='SFX draw'),
    dict(b=5, name='orb', ko='지팡이 평타 구슬', dur=0.8, n=4, pi=0.5,
         prompt='Magic staff casting a small energy orb, soft magical whoosh with a light shimmering hum, fantasy spell',
         now=[('orb', 0, 1)], to='SFX orb'),
    dict(b=5, name='hum', ko='힘 모으기 웅웅(모아 치기·장풍)', dur=0.8, n=4, pi=0.5,
         prompt='Charging up power, low magical energy hum rising slightly, fantasy game charge',
         now=[('hum', 0, 1)], to='SFX hum'),
    dict(b=5, name='roll', ko='구르기', dur=0.7, n=4, pi=0.5,
         prompt='Quick dodge roll on the ground, cloth and gear rustle with a soft body tumble on dirt',
         now=[('roll', 0, 1)], to='SFX roll'),
    dict(b=5, name='step', ko='발소리', dur=0.5, n=4, pi=0.5,
         prompt='Single footstep on a dirt path, leather boot, soft and short',
         now=[('step', 0, 1)], to='SFX step'),
    dict(b=5, name='step_wet', ko='늪 발소리', dur=0.5, n=4, pi=0.5,
         prompt='Single footstep in shallow mud, wet squish, leather boot, short',
         now=[('step_wet', 0, 1)], to='SFX step_wet'),
    dict(b=5, name='squelch', ko='늪 진창 철벅', dur=0.6, n=4, pi=0.5,
         prompt='Boot pulling out of thick swamp mud, sticky wet squelch, short',
         now=[('squelch', 0, 1)], to='SFX squelch'),
    dict(b=5, name='leap_up', ko='도약해 뛰어오름', dur=0.8, n=4, pi=0.5,
         prompt='Jumping high into the air, strong push-off whump with a cloth flutter, no voice',
         now=[('leap_up', 0, 1)], to='SFX leap_up'),
    dict(b=5, name='leap_fall', ko='도약 뒤 떨어짐', dur=0.9, n=4, pi=0.5,
         prompt='Falling down through the air after a high jump, descending whoosh',
         now=[('leap_fall', 0, 1)], to='SFX leap_fall'),
    dict(b=5, name='leap_land', ko='착지', dur=1.2, n=4, pi=0.5,
         prompt='Landing heavily on the ground after a jump, solid thud with a little dirt and pebble scatter',
         now=[('leap_land', 0, 1)], to='SFX leap_land'),
    dict(b=5, name='slam_big', ko='큰 착지·내려찍기 쿵', dur=2.0, n=4, pi=0.5,
         prompt='Massive ground slam, huge earth-shaking boom with rocks crumbling and a rumbling tail',
         now=[('slam_big', 0, 1)], to='SFX slam_big'),
    # 6차 (12/11): 1차(5)에서 안 고른 14개를 글 바꿔 다시 (후보 번호는 i0부터 이어서)
    dict(b=6, i0=4, name='hit_smash', ko='둔기 타격 (다시)', dur=0.8, n=4, pi=0.6,
         prompt='Heavy war hammer blow landing on a monster, thick wooden-metal thunk with a bone crunch and a deep bass punch, very short, video game impact, no reverb',
         now=[('hit_smash', 0, 1)], to='SFX hit_smash'),
    dict(b=6, i0=4, name='hit_kick', ko='발차기 타격 (다시)', dur=0.6, n=4, pi=0.6,
         prompt='Martial arts kick connecting with a body, crisp leather slap layered with a deep thud, kung fu movie impact, very short, dry',
         now=[('hit_kick', 0, 1)], to='SFX hit_kick'),
    dict(b=6, i0=4, name='crit', ko='치명타 (다시)', dur=0.7, n=4, pi=0.6,
         prompt='Critical strike in an action RPG, powerful blade impact with a bright high metallic shing and a quick bass punch, very short and punchy',
         now=[('crit', 0, 1)], to='SFX crit'),
    dict(b=6, i0=4, name='hurt_boss', ko='보스가 큰 피해를 받음 (다시)', dur=0.9, n=4, pi=0.6,
         prompt='Giant beast struck by a heavy blow, thick meaty thwack with a deep bass thump and rattling scales, short, no growl, no voice',
         now=[('hurt_boss', 0, 1)], to='SFX hurt_boss'),
    dict(b=6, i0=4, name='splat', ko='피 튀는 타격 (다시)', dur=0.5, n=4, pi=0.6,
         prompt='Short wet blood spray from a sword cut, quick juicy splatter, crisp and tight, video game gore hit',
         now=[('splat', 0, 1)], to='SFX splat'),
    dict(b=6, i0=5, name='armor_crack', ko='보호막·갑옷이 깨짐 (다시)', dur=0.8, n=4, pi=0.6,
         prompt='Heavy plate armor breaking apart, sharp metal snap followed by a glassy magic shield shatter, short impactful break, game sound',
         now=[('armor_crack', 0, 1)], to='SFX armor_crack'),
    dict(b=6, i0=5, name='punch', ko='주먹 평타 (다시)', dur=0.5, n=4, pi=0.6,
         prompt='Quick martial arts punch swipe, tight short air whoosh, kung fu movie swish, crisp, no impact',
         now=[('punch', 0, 1)], to='SFX punch'),
    dict(b=6, i0=5, name='kick_h', ko='센 발차기 (다시)', dur=0.8, n=4, pi=0.6,
         prompt='Heavy roundhouse kick, strong thick air whoosh, kung fu movie whoosh, punchy and short, no impact',
         now=[('kick_h', 0, 1)], to='SFX kick_h'),
    dict(b=6, i0=5, name='draw', ko='활시위 당기기 (다시)', dur=0.8, n=4, pi=0.55,
         prompt='Pulling back a wooden longbow, taut bowstring stretching with a short creak, close-up, quiet, no release',
         now=[('draw', 0, 1)], to='SFX draw'),
    dict(b=6, i0=6, name='orb', ko='지팡이 평타 구슬 (다시)', dur=0.6, n=4, pi=0.55,
         prompt='Small magic bolt fired from a wizard staff, quick bright arcane zap with a soft sparkle tail, fantasy game spell, short',
         now=[('orb', 0, 1)], to='SFX orb'),
    dict(b=6, i0=6, name='roll', ko='구르기 (다시)', dur=0.6, n=4, pi=0.55,
         prompt='Fast combat dodge roll on grass and dirt, quick body tumble with leather armor creak and cloth rustle, short',
         now=[('roll', 0, 1)], to='SFX roll'),
    dict(b=6, i0=6, name='step', ko='발소리 (다시)', dur=0.5, n=4, pi=0.55,
         prompt='One single quiet footstep on packed earth, soft leather boot heel scuff, very short, close-mic, no echo',
         now=[('step', 0, 1)], to='SFX step'),
    dict(b=6, i0=6, name='leap_up', ko='도약해 뛰어오름 (다시)', dur=0.6, n=4, pi=0.55,
         prompt='Powerful jump take-off, boot push-off scuff and a quick upward whoosh, short game jump sound, no voice',
         now=[('leap_up', 0, 1)], to='SFX leap_up'),
    dict(b=6, i0=6, name='leap_fall', ko='도약 뒤 떨어짐 (다시)', dur=0.8, n=4, pi=0.55,
         prompt='Diving down from a high leap, wind rush accelerating toward the ground, rising whoosh, no impact',
         now=[('leap_fall', 0, 1)], to='SFX leap_fall'),
    # 7차 (12/11): 스킬 시전 공용 30개 (sk_whoosh·sk_swing·sk_swing_h·sk_stab은 이미 일레븐랩스)
    dict(b=7, name='sk_heavy', ko='크게 젖혀 후웅-쿵', dur=1.0, n=4, pi=0.55,
         prompt='Heavy two-handed weapon wound back and swung hard, deep powerful whoosh ending in a low thump, fantasy action game skill, dry',
         now=[('sk_heavy', 0, 1)], to='SFX sk_heavy'),
    dict(b=7, name='sk_sweep', ko='낮게 쓸기', dur=0.8, n=4, pi=0.55,
         prompt='Low sweeping weapon swing close to the ground, wide airy whoosh with cloth flutter, fantasy action game skill, short',
         now=[('sk_sweep', 0, 1)], to='SFX sk_sweep'),
    dict(b=7, name='sk_whirl', ko='회오리 베기', dur=1.0, n=4, pi=0.55,
         prompt='Spinning whirlwind blade attack, rapid circling whooshes of a sword spinning around the body, fantasy action game skill, short',
         now=[('sk_whirl', 0, 1)], to='SFX sk_whirl'),
    dict(b=7, name='sk_bash', ko='방패로 치기', dur=0.7, n=4, pi=0.6,
         prompt='Shield bash, quick whoosh then a heavy metal shield slamming into an enemy, solid clang and thud, short',
         now=[('sk_bash', 0, 1)], to='SFX sk_bash'),
    dict(b=7, name='sk_throw', ko='던지기', dur=0.6, n=4, pi=0.55,
         prompt='Throwing a small weapon hard, quick sharp spinning whoosh flying away, short, no impact',
         now=[('sk_throw', 0, 1)], to='SFX sk_throw'),
    dict(b=7, name='sk_earth', ko='땅 기술', dur=1.2, n=4, pi=0.55,
         prompt='Earth magic, ground cracking open and rocks bursting up from the soil, deep rumble with stone crunch, short fantasy game skill',
         now=[('sk_earth', 0, 1)], to='SFX sk_earth'),
    dict(b=7, name='sk_fire', ko='불', dur=1.0, n=4, pi=0.55,
         prompt='Fire spell cast, sudden whoosh of flames igniting with a crackling burst, fantasy RPG magic, short',
         now=[('sk_fire', 0, 1)], to='SFX sk_fire'),
    dict(b=7, name='sk_ice', ko='얼음', dur=1.0, n=4, pi=0.55,
         prompt='Ice spell, thick ice crystals forming and cracking with a cold crunchy snap and a frosty shimmer, fantasy game magic, short',
         now=[('sk_ice', 0, 1)], to='SFX sk_ice'),
    dict(b=7, name='sk_thunder', ko='번개', dur=1.2, n=4, pi=0.55,
         prompt='Lightning spell, sharp electric crack of a thunderbolt strike with a short rumbling tail, fantasy game magic',
         now=[('sk_thunder', 0, 1)], to='SFX sk_thunder'),
    dict(b=7, name='sk_zap', ko='전기 찌릿', dur=0.5, n=4, pi=0.6,
         prompt='Quick electric zap, short crackling spark discharge, small lightning hit, game sound',
         now=[('sk_zap', 0, 1)], to='SFX sk_zap'),
    dict(b=7, name='sk_dark', ko='어둠', dur=1.0, n=4, pi=0.55,
         prompt='Dark shadow magic, deep ominous whoosh with a hollow void pulse and an eerie low hum, fantasy game spell, short',
         now=[('sk_dark', 0, 1)], to='SFX sk_dark'),
    dict(b=7, name='sk_holy', ko='빛·신성', dur=1.2, n=4, pi=0.55,
         prompt='Holy light spell, bright radiant shimmer with a soft angelic choir swell and a bell chime, fantasy game magic, short, no words',
         now=[('sk_holy', 0, 1)], to='SFX sk_holy'),
    dict(b=7, name='sk_charge', ko='기 모으기', dur=1.0, n=4, pi=0.55,
         prompt='Charging up power, rising energy hum building quickly with a crackle, fantasy game skill charge, short',
         now=[('sk_charge', 0, 1)], to='SFX sk_charge'),
    dict(b=7, name='sk_beam', ko='빔 유지 (지팡이 채널, 0.42초마다)', dur=0.6, n=4, pi=0.5,
         prompt='Continuous magic energy beam, steady buzzing arcane hum with a crackling edge, sustained, fantasy staff channel',
         now=[('sk_beam', 0, 1)], to='SFX sk_beam'),
    dict(b=7, name='sk_blink', ko='순간이동', dur=0.6, n=4, pi=0.55,
         prompt='Teleport blink, quick magical swoosh with a pop and a sparkle, character vanishes and reappears, short game sound',
         now=[('sk_blink', 0, 1)], to='SFX sk_blink'),
    dict(b=7, name='sk_shield', ko='방패 올리기', dur=0.9, n=4, pi=0.55,
         prompt='Raising a heavy metal shield into guard, armor clank with a firm metallic ring, short',
         now=[('sk_shield', 0, 1)], to='SFX sk_shield'),
    dict(b=7, name='sk_ward', ko='보호막', dur=1.0, n=4, pi=0.55,
         prompt='Magic protective barrier forming, shimmering energy dome hum with a soft crystalline chime, fantasy game buff, short',
         now=[('sk_ward', 0, 1)], to='SFX sk_ward'),
    dict(b=7, name='sk_curse', ko='저주·표식', dur=1.0, n=4, pi=0.55,
         prompt='Casting a curse, sinister dark swirl with an eerie hiss and a sharp cursed sting, fantasy magic, short, no voice',
         now=[('sk_curse', 0, 1)], to='SFX sk_curse'),
    dict(b=7, name='sk_cry', ko='함성·도발', dur=0.9, n=4, pi=0.55,
         prompt='Battle shout skill, powerful shockwave of a war cry, deep booming horn-like blast with rattling armor, fantasy game, no voice',
         now=[('sk_cry', 0, 1)], to='SFX sk_cry'),
    dict(b=7, name='sk_smoke', ko='연막', dur=0.9, n=4, pi=0.55,
         prompt='Smoke bomb, small pop followed by a thick puff of smoke hissing out, ninja escape, short',
         now=[('sk_smoke', 0, 1)], to='SFX sk_smoke'),
    dict(b=7, name='sk_volley', ko='연속 공격·폭풍', dur=1.0, n=4, pi=0.55,
         prompt='Rapid volley of many arrows released at once, bowstrings snapping and a rush of arrows whistling through the air, short',
         now=[('sk_volley', 0, 1)], to='SFX sk_volley'),
    dict(b=7, name='sk_fall', ko='운석이 떨어짐 (시전)', dur=1.2, n=4, pi=0.5,
         prompt='Meteor falling from the sky, fiery rock whistling down with a rising roar, no impact',
         now=[('sk_fall', 0, 1)], to='SFX sk_fall'),
    dict(b=7, name='sk_tick', ko='빠른 연타 틱', dur=0.5, n=4, pi=0.6,
         prompt='Very short quick hit tick, tiny sharp blade nick, rapid multi-hit combo click, very short',
         now=[('sk_tick', 0, 1)], to='SFX sk_tick'),
    dict(b=7, name='sk_dodge', ko='짧은검 피하며 찌르기', dur=0.6, n=4, pi=0.55,
         prompt='Quick evasive sidestep and dagger thrust, cloth rustle with a fast short whoosh, rogue game skill',
         now=[('sk_dodge', 0, 1)], to='SFX sk_dodge'),
    dict(b=7, name='sk_markshot', ko='표적 화살', dur=0.9, n=4, pi=0.55,
         prompt='Bow shot with a magic marking arrow, bowstring twang and a mystical whistling arrow with a faint eerie sting, short',
         now=[('sk_markshot', 0, 1)], to='SFX sk_markshot'),
    dict(b=7, name='sk_boomshot', ko='폭발 화살 일제 사격', dur=0.9, n=4, pi=0.55,
         prompt='Firing an explosive arrow, bowstring twang followed by a fiery fizzing arrow trail, short, no explosion',
         now=[('sk_boomshot', 0, 1)], to='SFX sk_boomshot'),
    dict(b=7, name='sk_hit2', ko='스킬 첫 타격 쿵 (2단계)', dur=0.6, n=4, pi=0.6,
         prompt='Solid skill impact hit, punchy medium thump with a crunch, action game, very short',
         now=[('sk_hit2', 0, 1)], to='SFX sk_hit2'),
    dict(b=7, name='sk_hit3', ko='스킬 첫 타격 쿵 (3단계)', dur=0.8, n=4, pi=0.6,
         prompt='Heavy skill impact, strong bass thump with a crunchy hit and a short low boom, action game, short',
         now=[('sk_hit3', 0, 1)], to='SFX sk_hit3'),
    dict(b=7, name='sk_hit4', ko='스킬 첫 타격 쿵 (4단계)', dur=1.0, n=4, pi=0.6,
         prompt='Massive ultimate skill impact, huge deep boom with a crushing hit and a short rumbling tail, epic action game',
         now=[('sk_hit4', 0, 1)], to='SFX sk_hit4'),
    dict(b=7, name='sk_mastered', ko='최대 랭크 스킬 시전 반짝', dur=1.0, n=4, pi=0.55,
         prompt='Small magical sparkle flourish, bright twinkling chime with a soft shimmer, fantasy game, short',
         now=[('sk_mastered', 0, 1)], to='SFX sk_mastered'),
    # 8차 (12/11): 2차에서 다시 뽑기로 고른 12개, 글 바꿔서
    dict(b=8, i0=5, name='sk_whirl', ko='회오리 베기 (다시)', dur=0.9, n=4, pi=0.6,
         prompt='Sword whirlwind spin attack, two fast circling blade whooshes swirling around the body with a thin metallic ring, airy whirring swish, action RPG skill, dry, short',
         now=[('sk_whirl', 0, 1)], to='SFX sk_whirl'),
    dict(b=8, i0=5, name='sk_earth', ko='땅 기술 (다시)', dur=1.0, n=4, pi=0.6,
         prompt='Earth spike spell, heavy stone slabs bursting up out of the ground with a sharp rock crack and gravel crumble, punchy low thud, action game skill, short, no long rumble',
         now=[('sk_earth', 0, 1)], to='SFX sk_earth'),
    dict(b=8, i0=5, name='sk_ice', ko='얼음 (다시)', dur=0.8, n=4, pi=0.6,
         prompt='Ice shard spell, crisp glassy crackle of ice freezing instantly with a bright crystalline tinkle, sharp and short, fantasy game magic',
         now=[('sk_ice', 0, 1)], to='SFX sk_ice'),
    dict(b=8, i0=5, name='sk_beam', ko='빔 유지 (다시, 0.42초마다)', dur=0.5, n=4, pi=0.6,
         prompt='Arcane laser beam pulse, bright electric magical hum with a fizzing crackle, steady energy zap at constant volume, fantasy game staff beam, short',
         now=[('sk_beam', 0, 1)], to='SFX sk_beam'),
    dict(b=8, i0=5, name='sk_blink', ko='순간이동 (다시)', dur=0.5, n=4, pi=0.6,
         prompt='Magic teleport, quick airy vwoop with a bright shimmering sparkle tail, fast and light, fantasy game blink, very short',
         now=[('sk_blink', 0, 1)], to='SFX sk_blink'),
    dict(b=8, i0=5, name='sk_shield', ko='방패 올리기 (다시)', dur=0.7, n=4, pi=0.6,
         prompt='Knight snapping a steel shield up into a block stance, quick metal scrape and a solid armored clank, firm and short, no ringing tail',
         now=[('sk_shield', 0, 1)], to='SFX sk_shield'),
    dict(b=8, i0=5, name='sk_ward', ko='보호막 (다시)', dur=1.0, n=4, pi=0.6,
         prompt='Magic barrier spell, glassy energy shell snapping into place around the hero with a warm resonant hum and a crystal shimmer, fantasy RPG buff, short',
         now=[('sk_ward', 0, 1)], to='SFX sk_ward'),
    dict(b=8, i0=5, name='sk_curse', ko='저주·표식 (다시)', dur=1.0, n=4, pi=0.6,
         prompt='Dark hex spell, sinister reversed whoosh swirling inward with a ghostly low drone and a sharp dark sting at the end, fantasy RPG curse, short, no voice',
         now=[('sk_curse', 0, 1)], to='SFX sk_curse'),
    dict(b=8, i0=4, name='sk_volley', ko='연속 공격·폭풍 (다시)', dur=0.9, n=4, pi=0.6,
         prompt='Archer volley skill, several bowstrings snapping in quick succession and a swarm of arrows whooshing away, fast and tight, game sound, no impact',
         now=[('sk_volley', 0, 1)], to='SFX sk_volley'),
    dict(b=8, i0=4, name='sk_hit3', ko='스킬 첫 타격 쿵 3단계 (다시)', dur=0.6, n=4, pi=0.65,
         prompt='Heavy skill impact in an action game, deep punchy bass hit with a crunching thud, dry and tight, no reverb, very short',
         now=[('sk_hit3', 0, 1)], to='SFX sk_hit3'),
    dict(b=8, i0=4, name='sk_hit4', ko='스킬 첫 타격 쿵 4단계 (다시)', dur=0.9, n=4, pi=0.65,
         prompt='Ultimate attack impact, enormous earth-shaking bass slam with a crunching hit and a brief deep explosion tail, cinematic action game, short',
         now=[('sk_hit4', 0, 1)], to='SFX sk_hit4'),
    dict(b=8, i0=4, name='sk_mastered', ko='최대 랭크 스킬 시전 반짝 (다시)', dur=0.6, n=4, pi=0.6,
         prompt='Tiny magical glint, quick bright twinkle of two high chimes with a soft sparkle, subtle, fantasy game, very short',
         now=[('sk_mastered', 0, 1)], to='SFX sk_mastered'),
    # 9차 (12/11): 8차에서도 못 고른 8개, 글 두 갈래 (앞 4개 A, 뒤 4개 B)
    dict(b=9, i0=9, name='sk_beam', ko='빔 유지 (세 번째, 0.42초마다)', dur=0.5, n=8, pi=0.6,
         prompt='A: Magic staff beam, smooth glowing energy stream, warm buzzing hum with a soft sizzle, continuous and even, fantasy game, no crackle bursts / B: Retro game laser beam, pulsing bright electric tone, clean and steady, 16-bit RPG magic ray, short',
         now=[('sk_beam', 0, 1)], to='SFX sk_beam'),
    dict(b=9, i0=9, name='sk_blink', ko='순간이동 (세 번째)', dur=0.5, n=8, pi=0.6,
         prompt='A: Quick teleport dash, sharp air displacement swoosh with a soft magical pop, fast, short game sound / B: Retro RPG teleport, quick rising magical chime arpeggio with a soft shimmer, bright and very short',
         now=[('sk_blink', 0, 1)], to='SFX sk_blink'),
    dict(b=9, i0=9, name='sk_shield', ko='방패 올리기 (세 번째)', dur=0.7, n=8, pi=0.6,
         prompt='A: Raising a wooden shield with an iron rim, quick leather strap creak and a heavy wooden thunk, short, dry / B: Defensive guard skill, shield raised with a short metallic shing and a bright protective shimmer, fantasy game buff, short',
         now=[('sk_shield', 0, 1)], to='SFX sk_shield'),
    dict(b=9, i0=9, name='sk_ward', ko='보호막 (세 번째)', dur=1.0, n=8, pi=0.6,
         prompt='A: Protective rune shield activating, deep resonant gong-like hum with a soft magical whoosh circling around, fantasy RPG buff, short / B: Retro RPG buff spell, rising shimmering magical tone with sparkly chimes, clean and bright, short',
         now=[('sk_ward', 0, 1)], to='SFX sk_ward'),
    dict(b=9, i0=9, name='sk_curse', ko='저주·표식 (세 번째)', dur=1.0, n=8, pi=0.6,
         prompt='A: Evil curse mark, low distorted magical thud with a creepy dissonant chime and a dark hiss, dark fantasy game, short, no voice / B: Poison hex debuff, bubbling sinister magic swirl with a quick descending eerie tone, fantasy RPG, short, no voice',
         now=[('sk_curse', 0, 1)], to='SFX sk_curse'),
    dict(b=9, i0=8, name='sk_volley', ko='연속 공격·폭풍 (세 번째)', dur=0.9, n=8, pi=0.6,
         prompt='A: Three arrows fired rapidly one after another, crisp bowstring twangs with quick arrow whooshes, tight rhythm, short / B: Storm of arrows launched into the sky, dense swarm of arrows whooshing away with a wind rush, short, no impact',
         now=[('sk_volley', 0, 1)], to='SFX sk_volley'),
    dict(b=9, i0=8, name='sk_hit3', ko='스킬 첫 타격 쿵 3단계 (세 번째)', dur=0.6, n=8, pi=0.65,
         prompt='A: Strong blow on an armored enemy, heavy thump with a metallic crunch and a short bass drop, fighting game hit, very short / B: Heavy magical impact hit, deep boom with a bright crackle on top, punchy and short, action RPG skill hit',
         now=[('sk_hit3', 0, 1)], to='SFX sk_hit3'),
    dict(b=9, i0=8, name='sk_hit4', ko='스킬 첫 타격 쿵 4단계 (세 번째)', dur=0.9, n=8, pi=0.65,
         prompt='A: Huge ground slam impact, massive bass boom with debris crash and a short shockwave whoosh, action game ultimate, short / B: Epic final blow, colossal cinematic hit with a deep sub boom, a metallic clang and a fading rumble, anime action game, short',
         now=[('sk_hit4', 0, 1)], to='SFX sk_hit4'),
    # 10차 (12/11): 화살비가 떨어질 때 나는 소리로 (앞 4개 A, 뒤 4개 B)
    dict(b=10, i0=16, name='sk_volley', ko='연속 공격·폭풍 (네 번째, 화살비 떨어질 때)', dur=1.0, n=8, pi=0.6,
         prompt='A: Rain of arrows falling from the sky, a dense whistling descent ending in a rapid patter of arrows thudding into the ground, short, game sound / B: Magical light arrows raining down, a shimmering whistling swarm and a sparkling cascade of quick soft impacts, fantasy RPG skill, short',
         now=[('sk_volley', 0, 1)], to='SFX sk_volley'),
    # 11차 (12/11): 구르기를 더 부드러운 재질로 (앞 4개 A, 뒤 4개 B)
    dict(b=11, i0=10, name='roll', ko='구르기 (부드럽게)', dur=0.6, n=8, pi=0.6,
         prompt='A: Soft dodge roll on grass, gentle fabric and cloth tumble with a muffled soft thump, smooth and quiet, no metal, no leather creak, short / B: Quick roll over soft earth and leaves, light padded body tumble with a soft whoosh of a cloak, muted and smooth, no clanking, short game sound',
         now=[('roll', 0, 1)], to='SFX roll'),
    # 12차 (12/11) 이어서: 귀환·도착·모아쏘기의 종소리 (앞 4개 A, 뒤 4개 B)
    dict(b=12, i0=1, name='recall_on', ko='귀환 시작 (지금: 싱잉볼 딩)', dur=1.4, n=8, pi=0.6,
         prompt='A: Magical town portal spell charging, soft rising airy shimmer and a warm swelling hum, gentle and smooth, fantasy RPG, no bell, no chime / B: Golden light gathering around a hero before teleport, soft sparkling rising whoosh with a warm magical swell, no bell, no chime, no voice',
         now=[('recall_on', 0, 1)], to='SFX recall_on'),
    dict(b=12, i0=1, name='recall_go', ko='귀환 출발 (지금: 빛의 종)', dur=1.0, n=8, pi=0.6,
         prompt='A: Teleport departure, bright magical whoosh upward and a soft airy pop as the hero vanishes in light, fantasy RPG, no bell, no chime, short / B: Hero dissolving into a column of golden light, rising shimmering rush and a soft vanishing swoosh, no bell, no chime, short',
         now=[('recall_go', 0, 1)], to='SFX recall_go'),
    dict(b=12, i0=1, name='recall_land', ko='마을 도착 (지금: 싱잉볼이 섞임)', dur=1.0, n=8, pi=0.6,
         prompt='A: Arriving by magic teleport, soft airy whoosh down and a gentle sparkling landing pop, warm and calm, fantasy RPG, no bell, no chime, short / B: Golden light settling as a hero appears, descending shimmer whoosh with a soft footstep landing, cozy fantasy town arrival, no bell, no chime, short',
         now=[('recall_land', 0, 1)], to='SFX recall_land'),
    dict(b=12, i0=1, name='snipe_full', ko='모아쏘기 꽉 참 (지금: 싱잉볼 딩)', dur=0.6, n=8, pi=0.6,
         prompt='A: Bow fully drawn with magical power charged, tight bowstring creak and a bright sparkling energy surge, fantasy archer, no bell, no chime, short / B: Archer charge shot ready, quick rising magical whine snapping to full with a crisp shimmer, game charge complete cue, no bell, no chime, short',
         now=[('snipe_full', 0, 1)], to='SFX snipe_full'),
    dict(b=12, i0=1, name='snipe_shot_full', ko='최대로 모은 모아쏘기 발사 (지금: 빛의 종이 섞임)', dur=1.0, n=8, pi=0.6,
         prompt='A: Fully charged magic arrow released, powerful bowstring snap and a huge piercing whoosh of light tearing through the air, fantasy archer, no bell, short / B: Overcharged sniper arrow shot, heavy twang with a booming wind blast and a sizzling light trail, anime fantasy game, no bell, no chime, short',
         now=[('snipe_shot_full', 0, 1)], to='SFX snipe_shot_full'),
    # 12차 (12/11): 격투가 종소리 바꾸기 — 불상(궁극기) 빼고 종·싱잉볼이 나던 자리에 새 소리 (앞 4개 A, 뒤 4개 B)
    dict(b=12, i0=1, name='fs_ki_full', ko='장풍 기가 꽉 찼을 때 (지금: 싱잉볼 딩)', dur=0.6, n=8, pi=0.6,
         prompt='A: Martial arts chi energy fully charged, deep warm whoomp of rising air pressure with a low resonant hum, no bell, no chime, short / B: Kung fu fighter focusing inner energy, quick sharp breath in followed by a heavy low energy pulse, punchy, no bell, no chime, short',
         now=[('fs_ding', 0, .7)], to='SFX fs_ki_full'),
    dict(b=12, i0=1, name='fs_palm_boom', ko='장풍 최대로 쏠 때 (지금: 딩·범종이 섞임)', dur=0.9, n=8, pi=0.6,
         prompt='A: Powerful palm strike energy blast, deep air cannon boom with a rushing wind wave, martial arts game, no bell, no chime, short / B: Huge kung fu chi wave released, thick low whoosh and a punchy concussive thump, anime fighting game, no bell, no chime, short',
         now=[('fs_dash', 0, .7), ('wave_whoosh', 0, .8), ('boom_dull', 0, .7), ('fs_ding', 0, .5), ('fs_bell', 0, .35), ('slam_big', 0, .3)], to='SFX fs_palm_boom'),
    dict(b=12, i0=1, name='fs_dash_hit', ko='정권 돌진 끝 거대한 검결 손 (지금: 싱잉볼·범종)', dur=0.8, n=8, pi=0.6,
         prompt='A: Devastating straight punch impact, deep bass thump with an air pressure shockwave burst, martial arts game, no bell, no metal, short / B: Giant energy hand strikes forward, heavy whooshing air slam and a deep punchy impact, anime martial arts game, no bell, no chime, short',
         now=[('fs_finger', 0, 1), ('fs_bell', 0, .3), ('slam_big', 0, .35)], to='SFX fs_dash_hit'),
    dict(b=12, i0=1, name='fs_guard_on', ko='철벽 막기 자세 (지금: 싱잉볼 딩)', dur=0.6, n=8, pi=0.6,
         prompt='A: Martial artist snapping into an iron defensive stance, firm cloth snap and a solid low body thump with a short energy hum, no bell, no metal, short / B: Golden chi shield forming around a fighter, dense low energy whoomp with a soft shimmering air pulse, no bell, no chime, short',
         now=[('fs_ding', 0, .7), ('thud', 0, .9), ('clang_big', 0, .35)], to='SFX fs_guard_on'),
    dict(b=12, i0=1, name='fs_breath_on', ko='호흡 가다듬기 (지금: 딩 → 0.47초 뒤 범종)', dur=1.2, n=8, pi=0.6,
         prompt='A: Calm deep meditative breath in and slow exhale, soft warm wind swirling around the body, martial arts healing focus, no bell, no music / B: Inner chi restoring, gentle rising airy whoosh with a soft warm low hum and a relaxed exhale, no bell, no chime, short',
         now=[('fs_ding', 0, .8), ('wave_whoosh', .47, .8), ('thud', .47, .7), ('fs_bell', .47, .45)], to='SFX fs_breath_on'),
    # 13차 (12/11): 12차에서 다시 고른 7개, 프롬프트 앞에 "게임 효과음"이라고 밝혀서 (앞 4개 A, 뒤 4개 B)
    dict(b=13, i0=9, name='recall_on', ko='귀환 시작 (다시)', dur=1.4, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art fantasy action RPG: town recall spell starting to channel, magical rising shimmer with soft sparkles swirling upward, clean and readable, no bell, no chime, no music / B: Game SFX, pixel art RPG: teleport charging up, smooth ascending magic whoosh with crackling light particles, arcade style, no bell, no chime, no music',
         now=[('recall_on', 0, 1)], to='SFX recall_on'),
    dict(b=13, i0=9, name='recall_go', ko='귀환 출발 (다시)', dur=1.0, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art fantasy action RPG: hero teleports away, quick magical vwoosh upward with a bright sparkly burst, punchy and clean, no bell, no chime / B: Game SFX, pixel art RPG: warp out, fast rising magical zip ending in a soft pop of light particles, arcade style, no bell, no chime',
         now=[('recall_go', 0, 1)], to='SFX recall_go'),
    dict(b=13, i0=9, name='recall_land', ko='마을 도착 (다시)', dur=1.0, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art fantasy action RPG: hero teleports in and lands, magical downward whoosh and a soft sparkly poof on arrival, clean and short, no bell, no chime / B: Game SFX, pixel art RPG: warp in, quick descending magic zip and a gentle landing thump with fading sparkles, arcade style, no bell, no chime',
         now=[('recall_land', 0, 1)], to='SFX recall_land'),
    dict(b=13, i0=9, name='snipe_full', ko='모아쏘기 꽉 참 (다시)', dur=0.6, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art fantasy action RPG: charged shot ready cue, quick bright magical energy zing up with a crisp click, clear game feedback, very short, no bell, no chime / B: Game SFX, action RPG archer: bow charge complete, fast rising energy whine snapping to full power with a tight bowstring creak, arcade style, very short, no bell, no chime',
         now=[('snipe_full', 0, 1)], to='SFX snipe_full'),
    dict(b=13, i0=9, name='snipe_shot_full', ko='최대로 모은 모아쏘기 발사 (다시)', dur=1.0, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art fantasy action RPG: fully charged power arrow shot, sharp bowstring snap and a powerful energy blast whoosh, punchy and satisfying, no bell, no chime / B: Game SFX, anime action game: max charged arrow fired, heavy bow twang with a booming magical laser whoosh, punchy and short, no bell, no chime',
         now=[('snipe_shot_full', 0, 1)], to='SFX snipe_shot_full'),
    dict(b=13, i0=9, name='fs_ki_full', ko='장풍 기가 꽉 찼을 때 (다시)', dur=0.6, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art martial arts action RPG: chi fully charged cue, quick powerful energy surge with a deep whoomp, punchy and readable, no bell, no chime / B: Game SFX, anime fighting game: ki power-up complete, short crackling aura burst with a low hum, punchy, no bell, no chime',
         now=[('fs_ding', 0, .7)], to='SFX fs_ki_full'),
    dict(b=13, i0=9, name='fs_guard_on', ko='철벽 막기 자세 (다시)', dur=0.6, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art martial arts action RPG: fighter snaps into an iron guard stance, sharp cloth snap and a solid deep thump with a brief energy aura burst, no bell, no metal / B: Game SFX, anime fighting game: block stance activated, quick dense energy barrier whoomp with a firm low thud, punchy and short, no bell, no chime',
         now=[('fs_ding', 0, .7), ('thud', 0, .9)], to='SFX fs_guard_on'),
    dict(b=13, i0=9, name='fs_iron_on', ko='금강신 (새로, 지금: 싱잉볼 딩)', dur=0.8, n=8, pi=0.6,
         prompt='A: Video game sound effect for a 2D pixel art martial arts action RPG: diamond body buff activated, fighter hardens like stone, deep dense thump with a rising heavy energy hum and a short crackle, punchy, no bell, no chime / B: Game SFX, anime fighting game: iron body power-up, heavy low stomp with a crunchy rock crack and a short golden aura whoosh, punchy and short, no bell, no chime',
         now=[('fs_ding', 0, .7)], to='SFX fs_iron_on'),
    # 14차 (12/11): 13차도 엉뚱한 소리가 나서 — 생성기 안내대로 한 문장에 소리 하나만 또렷하게, 부정어(no bell)·그림 말(pixel art) 빼고, 화면에서 그 순간 실제로 일어나는 일을 소리로.
    #   글 셋 × 4개 = 12개 뽑아 CLAP(소리-글 맞춤)으로 종·음악·목소리 같은 걸 걸러 8개만 보여 줌. nb=True면 '지금 소리에서 종만 뺀 것'도 같이(nobell)
    dict(b=14, i0=17, name='recall_on', ko='귀환 시작 (세 번째)', dur=1.4, n=12, pi=0.6, nb=True,
         prompt='A: Soft airy riser swelling upward, smooth breathy whoosh building in pitch / B: Warm magical energy charging up, low hum slowly rising and swelling / C: Gentle reverse wind swell growing louder, soft and airy',
         now=[('recall_on', 0, 1)], to='SFX recall_on'),
    dict(b=14, i0=17, name='recall_go', ko='귀환 출발 (세 번째)', dur=1.0, n=12, pi=0.6, nb=True,
         prompt='A: Fast upward whoosh, bright airy swoosh rising quickly into the distance / B: Teleport zap, quick energy burst with a rising swish / C: Magic portal vanish, short bright whoosh and a soft airy pop',
         now=[('recall_go', 0, 1)], to='SFX recall_go'),
    dict(b=14, i0=17, name='recall_land', ko='마을 도착 (세 번째)', dur=1.0, n=12, pi=0.6, nb=True,
         prompt='A: Soft downward whoosh ending in a light airy thump / B: Teleport arrival, quick reverse swoosh and a soft magical poof / C: Gentle energy landing, short descending swish with a muffled soft impact',
         now=[('recall_land', 0, 1)], to='SFX recall_land'),
    dict(b=14, i0=17, name='snipe_full', ko='모아쏘기 꽉 참 (세 번째, 날개가 금빛으로 한 번 퍼덕)', dur=0.6, n=12, pi=0.6, nb=True,
         prompt='A: Single strong bird wing flap with feathers fluttering, close-mic / B: Short bright energy charge-up zing ending in a soft wing flutter / C: Quick crisp power-up swish, bright and airy, short',
         now=[('snipe_full', 0, 1)], to='SFX snipe_full'),
    dict(b=14, i0=17, name='snipe_shot_full', ko='최대로 모은 모아쏘기 발사 (세 번째)', dur=1.0, n=12, pi=0.6, nb=True,
         prompt='A: Powerful bow shot, heavy string thwack and a fast piercing arrow whoosh / B: Magic arrow launch, sharp bowstring snap followed by a booming energy blast whoosh / C: Heavy crossbow release, deep twang and a fast loud air whoosh',
         now=[('snipe_shot_full', 0, 1)], to='SFX snipe_shot_full'),
    dict(b=14, i0=17, name='fs_ki_full', ko='장풍 기가 꽉 찼을 때 (세 번째)', dur=0.6, n=12, pi=0.6, nb=False,
         prompt='A: Short deep whoomp of air pressure, punchy sub-bass pulse / B: Quick burst of crackling energy with a low rumble, short / C: Sharp rush of air bursting outward, short and punchy',
         now=[('fs_ding', 0, .7)], to='SFX fs_ki_full'),
    dict(b=14, i0=17, name='fs_guard_on', ko='철벽 막기 (세 번째, 발 구르고 두 팔 올림)', dur=0.6, n=12, pi=0.6, nb=True,
         prompt='A: Heavy foot stomp on a stone floor, deep thud with a dusty crack / B: Two forearms snapping up into a block, quick cloth whip and a firm leather slap / C: Short low energy shield pulse, dense whoomp',
         now=[('fs_ding', 0, .7), ('thud', 0, .9)], to='SFX fs_guard_on'),
    dict(b=14, i0=17, name='fs_iron_on', ko='금강신 (두 번째, 0.22초 뒤 큰 손바닥 넷이 땅을 내리찍음)', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Deep heavy whoosh of a huge object swinging down fast / B: Low rushing air swell rising quickly, heavy and short / C: Stone body hardening, deep rocky crunch and a low rumble, short',
         now=[('fs_ding', 0, .7)], to='SFX fs_iron_on'),
    # 15차: 스킬 연출 효과(소리 목록 4번 그룹, 이미 바꾼 5개 빼고 23) + 활 종소리 둘. 14차처럼 글 세 갈래 × 넷, CLAP로 걸러 8개
    dict(b=15, i0=1, name='fireball_boom', ko='화염구 폭발 (불길·운석)', dur=1.2, n=12, pi=0.6, nb=False,
         prompt='A: Fiery explosion, deep boom with flames bursting outward / B: Big fireball impact, punchy blast and a roaring fire whoosh / C: Heavy explosion, short low boom with crackling debris',
         now=[('fireball_boom', 0, 1)], to='SFX fireball_boom'),
    dict(b=15, i0=1, name='flame_roar', ko='화염 방사 (지팡이·용 숨결)', dur=1.5, n=12, pi=0.6, nb=False,
         prompt='A: Roaring flamethrower burst, steady rushing fire / B: Dragon fire breath, loud roaring blaze / C: Intense jet of fire, crackling whoosh of flames',
         now=[('flame_roar', 0, 1)], to='SFX flame_roar'),
    dict(b=15, i0=1, name='frost_burst', ko='큰 얼음덩이 터짐 (서리 고리·얼음 갑옷·눈보라)', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Large block of ice shattering, sharp crack and scattering shards / B: Ice explosion, crunchy burst and falling ice fragments / C: Frozen boulder bursting apart, cold glassy crack',
         now=[('frost_burst', 0, 1)], to='SFX frost_burst'),
    dict(b=15, i0=1, name='gust_blast', ko='돌풍 (회오리·용 날갯짓)', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Strong gust of wind blasting past, powerful whoosh / B: Huge wing flap pushing a heavy gust of air / C: Sudden burst of swirling wind, rushing air',
         now=[('gust_blast', 0, 1)], to='SFX gust_blast'),
    dict(b=15, i0=1, name='zap_crack', ko='연쇄 번개 첫 줄기', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Sharp electric zap, crackling lightning arc / B: Electric spark discharge, buzzing snap / C: Short lightning crack, bright and sizzling',
         now=[('zap_crack', 0, 1)], to='SFX zap_crack'),
    dict(b=15, i0=1, name='thunder_crack', ko='벼락이 내리꽂힘', dur=1.5, n=12, pi=0.6, nb=False,
         prompt='A: Lightning bolt strike, loud sharp crack followed by a boom / B: Close thunderclap, violent snap and rumble / C: Electric bolt slamming into the ground, explosive crack',
         now=[('thunder_crack', 0, 1)], to='SFX thunder_crack'),
    dict(b=15, i0=1, name='thunder', ko='천둥 우르릉', dur=2.0, n=12, pi=0.6, nb=False,
         prompt='A: Rolling thunder, deep rumble across the sky / B: Distant thunder, long low rolling boom / C: Thunder growl, heavy rumble fading out',
         now=[('thunder', 0, 1)], to='SFX thunder'),
    dict(b=15, i0=1, name='holy_descend', ko='큰 버프: 하늘에서 큰 빛기둥이 내려옴', dur=2.0, n=12, pi=0.6, nb=False,
         prompt='A: Radiant magic energy descending, shimmering swell ending in a warm boom / B: Powerful beam of light slamming down, airy whoosh and deep soft impact / C: Magical power-up surge, rising sparkle swell and a bright burst',
         now=[('holy_descend', 0, 1)], to='SFX holy_descend'),
    dict(b=15, i0=1, name='holy_bell', ko='작은 버프: 빛기둥이 내려옴 (지금은 빛의 종, 버프 스킬 대부분이 이걸 냄)', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Short magical power-up, bright shimmering sparkle swell / B: Gentle beam of light descending, airy swoosh with soft sparkles / C: Quick magic buff, warm glowing whoomp with a sparkly tail',
         now=[('holy_bell', 0, 1)], to='SFX holy_bell'),
    dict(b=15, i0=1, name='wave_whoosh', ko='검기·장풍 큰 바람', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Powerful sword wave whoosh, heavy slicing air / B: Large energy wave rushing forward, deep swoosh / C: Fast heavy air slash, wide sweeping whoosh',
         now=[('wave_whoosh', 0, 1)], to='SFX wave_whoosh'),
    dict(b=15, i0=1, name='cleave_big', ko='검기 큰 베기', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Heavy greatsword swing, deep swoosh / B: Huge blade cleaving the air, powerful whoosh / C: Big slashing swing, thick fast air cut',
         now=[('cleave_big', 0, 1)], to='SFX cleave_big'),
    dict(b=15, i0=1, name='blade_ring', ko='칼날 울림 챙~', dur=0.7, n=12, pi=0.6, nb=False,
         prompt='A: Sword blade ringing, bright metallic shing / B: Steel blade scraping and resonating, sharp metallic ring / C: Blade clash with a long metallic hum',
         now=[('blade_ring', 0, 1)], to='SFX blade_ring'),
    dict(b=15, i0=1, name='sword_plant', ko='검을 땅에 꽂음', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Sword stabbed into stone ground, heavy metallic thunk and crunch / B: Blade driven into rocky earth, deep impact and gravel crunch / C: Heavy sword plunging into the ground, metal clank and thud',
         now=[('sword_plant', 0, 1)], to='SFX sword_plant'),
    dict(b=15, i0=1, name='katana_draw', ko='발도 (칼 뽑기)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Katana drawn from its sheath, quick metallic slide / B: Fast sword unsheathing, sharp shing / C: Blade pulled from a wooden scabbard, crisp swish',
         now=[('katana_draw', 0, 1)], to='SFX katana_draw'),
    dict(b=15, i0=1, name='katana_sheath', ko='납도 (칼 넣기)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Katana sliding back into its sheath, ending in a firm click / B: Sword sheathed quickly, short metal slide and clack / C: Blade snapping into a wooden scabbard, crisp click',
         now=[('katana_sheath', 0, 1)], to='SFX katana_sheath'),
    dict(b=15, i0=1, name='flash_step', ko='섬광 걸음 (순간이동 베기)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Very fast swoosh, quick blink dash / B: Instant teleport dash, sharp airy zip / C: Lightning-fast step, short whip of air',
         now=[('flash_step', 0, 1)], to='SFX flash_step'),
    dict(b=15, i0=1, name='rubble', ko='돌 부스러기 와르르', dur=1.2, n=12, pi=0.6, nb=False,
         prompt='A: Rocks and rubble crumbling and falling / B: Stone debris tumbling down, gravel clatter / C: Small rockslide, chunks of stone rattling',
         now=[('rubble', 0, 1)], to='SFX rubble'),
    dict(b=15, i0=1, name='rumble', ko='땅 울림', dur=2.0, n=12, pi=0.6, nb=False,
         prompt='A: Deep ground rumble, earth shaking / B: Low earthquake tremor, heavy rolling rumble / C: Massive impact rumble fading out, sub-bass shake',
         now=[('rumble', 0, 1)], to='SFX rumble'),
    dict(b=15, i0=1, name='ground_crack', ko='땅 갈라짐', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Ground cracking open, deep stone splitting crunch / B: Earth fissure tearing open, rocky crack and grinding / C: Stone floor breaking apart, sharp crack and crumble',
         now=[('ground_crack', 0, 1)], to='SFX ground_crack'),
    dict(b=15, i0=1, name='grind', ko='돌 갈리는 소리', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Heavy stone grinding against stone, slow scrape / B: Large rock dragged across the ground, rough grinding / C: Rough grinding scrape of heavy stone, short',
         now=[('grind', 0, 1)], to='SFX grind'),
    dict(b=15, i0=1, name='dragon_roar', ko='용의 포효 (창 용 찌르기·용 보스)', dur=1.6, n=12, pi=0.6, nb=False,
         prompt='A: Huge dragon roar, deep and fierce / B: Monstrous beast roar with a rumbling growl / C: Giant creature bellow, powerful and raspy',
         now=[('dragon_roar', 0, 1)], to='SFX dragon_roar'),
    dict(b=15, i0=1, name='growl', ko='으르렁 (프롤로그 용·도발)', dur=1.1, n=12, pi=0.6, nb=False,
         prompt='A: Low menacing creature growl / B: Deep beast snarl, short and rumbling / C: Big monster growl, throaty and threatening',
         now=[('growl', 0, 1)], to='SFX growl'),
    dict(b=15, i0=1, name='coin_ring', ko='금화 울림', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Gold coins clinking together, bright jingle / B: Single gold coin spinning and ringing on stone / C: Handful of coins scattering, bright metallic jingle',
         now=[('coin_ring', 0, 1)], to='SFX coin_ring'),
    dict(b=15, i0=1, name='bw_halo', ko='활: 날개·후광이 펼쳐질 때 (지금 싱잉볼·빛의 종)', dur=1.0, n=12, pi=0.6, nb=True,
         prompt='A: Magical wings unfolding, soft feathery whoosh with sparkles / B: Bright magical aura expanding, airy shimmering swell / C: Feathers fluttering open, gentle swoosh and glitter',
         now=[('bw_halo', 0, 1)], to='SFX bw_halo'),
    dict(b=15, i0=1, name='bw_mark_hit', ko='활: 빛의 표식이 박힘 (지금 빛의 종이 섞임)', dur=0.6, n=12, pi=0.6, nb=True,
         prompt='A: Magic arrow mark hitting a target, bright zap and soft thud / B: Glowing rune stamped onto an enemy, punchy magical impact / C: Short sparkling magic hit, crisp and bright',
         now=[('bw_mark_hit', 0, 1)], to='SFX bw_mark_hit'),
    # 16차: 15차에서 「다시」 넷(글 바꿈) + 사용자 "날개 스킬은 진짜 날개 소리" → bw_halo·bw_wing을 실제 날갯짓으로. 노드마다 넷 중 셋만 돎(동시 생성 한도) → 9개씩
    dict(b=16, i0=13, name='fireball_boom', ko='화염구 폭발 (다시: 불덩이가 터지는 쪽으로)', dur=1.2, n=9, pi=0.6, nb=False,
         prompt='A: Fireball slams into the ground and bursts into flames, deep whoomp and roaring fire / B: Magic fireball explodes on impact, heavy fiery boom and crackling embers / C: Flaming meteor crashes down, thunderous boom followed by a rush of fire',
         now=[('fireball_boom', 0, 1)], to='SFX fireball_boom'),
    dict(b=16, i0=13, name='wave_whoosh', ko='검기·장풍 큰 바람 (다시: 큰 바람 덩이가 밀려감)', dur=1.0, n=9, pi=0.6, nb=False,
         prompt='A: Massive shockwave of air rushing forward, deep roaring whoosh / B: Huge blast of wind sweeping across the ground, heavy rushing swoosh that fades away / C: Martial artist\'s palm strike pushes out a huge wave of air, deep whoomp and rushing wind',
         now=[('wave_whoosh', 0, 1)], to='SFX wave_whoosh'),
    dict(b=16, i0=13, name='flash_step', ko='섬광 걸음 (다시)', dur=0.5, n=9, pi=0.6, nb=False,
         prompt='A: Super fast dash, sharp whip of air with a crisp metallic shing / B: Ninja vanishing in an instant, quick swish and a tiny poof of air / C: Blink teleport, short bright zip and a whoosh snapping shut',
         now=[('flash_step', 0, 1)], to='SFX flash_step'),
    dict(b=16, i0=13, name='growl', ko='으르렁 (다시: 큰 용이 목으로 낮게)', dur=1.1, n=9, pi=0.6, nb=False,
         prompt='A: Huge dragon growling low in its throat, deep rumbling snarl / B: Giant reptile beast hissing and growling, menacing and throaty / C: Massive monster exhaling a slow guttural growl, deep bass rumble',
         now=[('growl', 0, 1)], to='SFX growl'),
    dict(b=16, i0=13, name='bw_halo', ko='활 궁극기: 금빛 날개를 펴고 떠오름 (진짜 날갯짓으로, 지금은 15차 6번)', dur=1.2, n=9, pi=0.6, nb=False,
         prompt='A: Large feathered wings spreading open and beating twice, heavy whoosh of feathers / B: Big swan taking off, powerful wingbeats and rustling feathers / C: Angel wings unfurling with one strong flap, feathery rustle and a soft rising gust',
         now=[('bw_halo', 0, 1)], to='SFX bw_halo'),
    dict(b=16, i0=1, name='bw_wing', ko='활: 날개 한 번 크게 내려침 (후퇴 도약·궁극기 날갯짓, 지금은 천 펄럭+바람 합성)', dur=0.7, n=9, pi=0.6, nb=False,
         prompt='A: Single powerful flap of large feathered wings, heavy whoomp of air / B: Big eagle wingbeat, one strong downstroke with rustling feathers / C: Large bird flapping its wings once close up, thick feathery whoosh',
         now=[('bw_wing', 0, 1)], to='SFX bw_wing'),
    dict(b=17, i0=1, name='bw_fan', ko='활: 다섯 발 부채꼴 파바박', dur=0.7, n=9, pi=0.6, nb=False,
         prompt='A: Five arrows released in a rapid burst from a bow, quick string twangs and whooshes / B: Volley of arrows fired at once, layered bowstring snaps and air whips / C: Archer looses a fan of arrows, sharp twang-twang-twang and swishing shafts',
         now=[('bw_fan', 0, 1)], to='SFX bw_fan'),
    dict(b=17, i0=1, name='bw_kick', ko='활: 물러서며 쏘기 발차기', dur=0.5, n=9, pi=0.6, nb=False,
         prompt='A: Quick martial arts kick landing on a body, punchy thud with a cloth swish / B: Fast front kick hitting an enemy, short meaty impact / C: Leather boot kicking hard, snappy whoosh and dull thump',
         now=[('bw_kick', 0, 1)], to='SFX bw_kick'),
    dict(b=17, i0=1, name='bw_slide', ko='활: 물러서며 미끄러짐', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Person sliding backward on dirt, quick gravel scrape and cloth rustle / B: Boots skidding across sandy ground, short scraping slide / C: Fast backward slide on rough earth, gritty scuff',
         now=[('bw_slide', 0, 1)], to='SFX bw_slide'),
    dict(b=17, i0=1, name='bw_cloth', ko='활: 옷자락 펄럭', dur=0.5, n=9, pi=0.6, nb=False,
         prompt='A: Cloak flapping once in the wind, quick fabric flutter / B: Cape swishing during a quick movement, soft cloth whip / C: Heavy cloth snapping in the air, short rustle',
         now=[('bw_cloth', 0, 1)], to='SFX bw_cloth'),
    dict(b=17, i0=1, name='bw_chain', ko='활: 덫 사슬', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Small iron chain rattling, light metallic jingle / B: Metal chain links clinking as they are dragged / C: Short chain rattle, bright clinking links',
         now=[('bw_chain', 0, 1)], to='SFX bw_chain'),
    dict(b=17, i0=1, name='bw_trap_slide', ko='활: 덫이 미끄러져 감', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Iron bear trap sliding across a stone floor, metal scrape and chain rattle / B: Heavy metal trap skidding along the ground, grinding scrape / C: Metal object tossed and sliding on gravel, rough scraping with clinks',
         now=[('bw_trap_slide', 0, 1)], to='SFX bw_trap_slide'),
    dict(b=17, i0=1, name='bw_trap_set', ko='활: 덫 설치', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Bear trap being set, spring tension creak and a sharp metal click / B: Iron trap jaws locking open, heavy mechanical clack / C: Metal trap placed on the ground, clunk followed by a latch click',
         now=[('bw_trap_set', 0, 1)], to='SFX bw_trap_set'),
    dict(b=17, i0=1, name='bw_trap_snap', ko='활: 덫이 물음', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Bear trap snapping shut, violent metal clamp / B: Steel jaws slamming closed on a leg, sharp clang and crunch / C: Spring trap triggering, loud metallic snap',
         now=[('bw_trap_snap', 0, 1)], to='SFX bw_trap_snap'),
    dict(b=17, i0=1, name='bw_creak', ko='활: 활이 휘는 삐걱', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Wooden longbow drawn hard, deep wood creak and string stretch / B: Bowstring pulled back slowly, tense creaking wood / C: Heavy bow bending under strain, low groaning creak',
         now=[('bw_creak', 0, 1)], to='SFX bw_creak'),
    dict(b=17, i0=1, name='bw_kb_hit', ko='활: 넉백 화살 맞음', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Heavy arrow slamming into an enemy, powerful thump that knocks them back / B: Blunt arrow impact on a body, deep punchy whack / C: Forceful projectile hit, heavy thud with a burst of air',
         now=[('bw_kb_hit', 0, 1)], to='SFX bw_kb_hit'),
    dict(b=17, i0=1, name='bw_bowl', ko='활: 날아간 몹끼리 부딪힘', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Two bodies colliding hard, heavy thud and tumble / B: Enemy knocked flying into another enemy, meaty collision thump / C: Armored bodies crashing together, heavy double thud',
         now=[('bw_bowl', 0, 1)], to='SFX bw_bowl'),
    dict(b=17, i0=1, name='bw_pierce', ko='활: 관통 화살', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Piercing arrow fired at high speed, sharp twang and a long zipping whoosh / B: Powerful arrow shot, string snap followed by a fast penetrating swish / C: Arrow ripping through the air, high-pitched whizz',
         now=[('bw_pierce', 0, 1)], to='SFX bw_pierce'),
    dict(b=17, i0=1, name='bw_shim', ko='활: 관통 화살 반짝', dur=0.5, n=9, pi=0.6, nb=False,
         prompt='A: Quick magical shimmer, bright sparkle / B: Light glint sound, short crystalline twinkle / C: Short airy magic sparkle',
         now=[('bw_shim', 0, 1)], to='SFX bw_shim'),
    dict(b=17, i0=1, name='bw_lob', ko='활: 연막 화살 곡사', dur=0.7, n=9, pi=0.6, nb=False,
         prompt='A: Arrow launched high into the air, soft twang and a rising whoosh / B: Lobbed arrow whistling upward, airy swoosh / C: Bow fires an arrow in a high arc, string thump and gentle whistle',
         now=[('bw_lob', 0, 1)], to='SFX bw_lob'),
    dict(b=17, i0=1, name='bw_smoke_pop', ko='활: 연막 터짐', dur=0.9, n=9, pi=0.6, nb=False,
         prompt='A: Smoke bomb bursting, soft poof and hissing smoke / B: Smoke grenade popping open, muffled pop and rushing gas / C: Cloud of smoke puffing out, airy whoomph and hiss',
         now=[('bw_smoke_pop', 0, 1)], to='SFX bw_smoke_pop'),
    dict(b=17, i0=1, name='bw_pin', ko='활: 무거운 화살이 땅에 박힘', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Heavy arrow thudding into the ground, deep thunk and dirt crumble / B: Arrow stabbing into a stone floor, solid impact and gravel / C: Thick bolt slamming into earth, heavy thud',
         now=[('bw_pin', 0, 1)], to='SFX bw_pin'),
    dict(b=17, i0=1, name='bw_sky_up', ko='활: 하늘로 쏘아 올림 (화살비)', dur=1.0, n=9, pi=0.6, nb=False,
         prompt='A: Arrow shot straight up into the sky, strong twang and a rising whoosh fading upward / B: Magic arrow launched skyward, bright rising swoosh / C: Powerful bow shot upward, whistling ascent',
         now=[('bw_sky_up', 0, 1)], to='SFX bw_sky_up'),
    dict(b=17, i0=1, name='bw_seek_launch', ko='활: 유도 화살 발사', dur=0.6, n=9, pi=0.6, nb=False,
         prompt='A: Magic homing arrow launched, bowstring twang and a fast curving whoosh / B: Enchanted arrow fired, quick zip with a soft magical hum / C: Arrow shot with a light swirling whistle',
         now=[('bw_seek_launch', 0, 1)], to='SFX bw_seek_launch'),
    dict(b=17, i0=1, name='bw_holy_boom', ko='활: 빛 화살 터짐', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Arrow of light exploding, bright magical burst / B: Holy energy bursting on impact, shimmering pop and soft boom / C: Radiant magic explosion, short sparkling blast',
         now=[('bw_holy_boom', 0, 1)], to='SFX bw_holy_boom'),
    dict(b=17, i0=1, name='snipe_wing', ko='활: 저격 날개 펼침', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Feathered wings spreading open, soft rustle and gentle whoosh / B: Bird unfolding its wings, quick feathery flutter / C: Large wings stretching out, rustling feathers',
         now=[('snipe_wing', 0, 1)], to='SFX snipe_wing'),
    dict(b=17, i0=1, name='snipe_shot', ko='활: 저격 발사', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Powerful longbow shot, deep string thwack and a fast arrow whoosh / B: Sniper arrow released, heavy twang and piercing whizz / C: Strong bowshot, sharp snap and rushing air',
         now=[('snipe_shot', 0, 1)], to='SFX snipe_shot'),
    dict(b=17, i0=1, name='hawk_cry', ko='활: 매 울음 (매 소환)', dur=1.2, n=9, pi=0.6, nb=False,
         prompt='A: Hawk screeching in the sky / B: Red-tailed hawk cry, piercing and distant / C: Eagle calling while diving, sharp screech',
         now=[('hawk_cry', 0, 1)], to='SFX hawk_cry'),
    dict(b=17, i0=1, name='fs_dash', ko='격투: 대시', dur=0.5, n=9, pi=0.6, nb=False,
         prompt='A: Martial artist dashing forward, quick cloth whoosh and a foot stomp / B: Fast forward step, sharp air swish and fabric snap / C: Kung fu dash, short burst of air',
         now=[('fs_dash', 0, 1)], to='SFX fs_dash'),
    dict(b=17, i0=1, name='fs_rush', ko='격투: 정권 돌진', dur=0.8, n=9, pi=0.6, nb=False,
         prompt='A: Martial artist charging forward with a punch, deep rushing whoosh and fabric snap / B: Powerful lunging strike, heavy body whoosh / C: Fast charging punch, low rushing air',
         now=[('fs_rush', 0, 1)], to='SFX fs_rush'),
    dict(b=17, i0=1, name='fs_ki', ko='격투: 장풍 모으기', dur=1.2, n=12, pi=0.6, nb=False,
         prompt='A: Chi energy gathering in the palms, rising airy hum / B: Martial arts energy charging up, swelling wind and soft pulsing power / C: Inner energy building, low humming rise',
         now=[('fs_ki', 0, 1)], to='SFX fs_ki'),
    dict(b=17, i0=1, name='fs_crush', ko='격투: 거대한 손바닥이 짓누름 (여래신장)', dur=1.5, n=12, pi=0.6, nb=False,
         prompt='A: Giant palm slamming down onto the ground, massive boom and crumbling rock / B: Colossal hand crushing the earth, deep thunderous impact with rubble / C: Enormous strike from above, earth-shaking slam and debris',
         now=[('fs_crush', 0, 1)], to='SFX fs_crush'),
    dict(b=17, i0=1, name='sh_ghost', ko='방패: 빛의 방패가 맺힘', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Magic shield forming, bright shimmering hum with a soft metallic resonance / B: Energy barrier materializing, warm glowing whoosh / C: Spectral shield appearing, airy shimmer and a gentle clang',
         now=[('sh_ghost', 0, 1)], to='SFX sh_ghost'),
    dict(b=17, i0=1, name='sh_ghost_hit', ko='방패: 빛의 방패가 부딪힘', dur=0.7, n=12, pi=0.6, nb=False,
         prompt='A: Magic shield bashing into an enemy, heavy metal clang and energy burst / B: Glowing shield slam, loud metallic impact with a shimmering crackle / C: Shield of light striking hard, deep clang and thud',
         now=[('sh_ghost_hit', 0, 1)], to='SFX sh_ghost_hit'),
    # 18차 (12/12): 사용자 피드백 — 화염구 모아쏘기·터짐, 지팡이·양손검·한손검 맞는 소리, 활 평타(덜 두껍게)·활 모으기, snipe_shot 다시
    dict(b=18, i0=13, name='hit_slash', ko='한손검 평타 맞음', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Sword blade slicing into a monster, quick sharp slash impact with a meaty cut / B: One-handed sword strike hitting an enemy, crisp blade swipe and short fleshy thwack / C: Steel sword cutting through leather and flesh, fast swish ending in a solid hit',
         now=[('hit_slash', 0, 1)], to='SFX hit_slash (한손검·창 등 베기 평타가 맞을 때)'),
    dict(b=18, i0=1, name='hit_cleave', ko='양손검 평타 맞음', dur=0.7, n=11, pi=0.6, nb=False,
         prompt='A: Heavy greatsword cleaving into a monster, deep chopping impact with a meaty crunch / B: Two-handed great sword hitting a body hard, weighty whoosh into a thick cut and thud / C: Massive blade hacking through armor and flesh, powerful low chop impact',
         now=[('hit_slash', 0, 1)], to='새 SFX hit_cleave (양손검이 맞을 때, 지금은 hit_slash)'),
    dict(b=18, i0=1, name='hit_staff', ko='지팡이 평타 마력탄 맞음', dur=0.6, n=12, pi=0.6, nb=False,
         prompt='A: Small fire magic bolt hitting an enemy, short fiery pop and sizzle / B: Magic energy orb impact, soft punchy burst with crackling sparks / C: Little fireball projectile striking a target, quick whump of flame and ember crackle',
         now=[('hit_slash', 0, 1)], to='새 SFX hit_staff (지팡이 마력탄이 맞을 때, 지금은 칼 소리 hit_slash)'),
    dict(b=18, i0=1, name='st_cshot', ko='지팡이 모아쏘기 화염구 발사', dur=0.9, n=12, pi=0.6, nb=False,
         prompt='A: Large fireball launched from a magic staff, roaring whoosh of flame rushing away / B: Charged magic fire orb released, deep fiery burst and swirling flame whoosh / C: Wizard hurling a big fireball, blast of fire thrown forward with a rumbling roar',
         now=[('orb', 0, 1), ('sk_whoosh', 0, .5)], to='새 SFX st_cshot (지팡이 모아쏘기 발사, 지금은 orb+sk_whoosh)'),
    dict(b=18, i0=1, name='st_cboom', ko='지팡이 모아쏘기 화염구 터짐', dur=1.6, n=12, pi=0.6, nb=False,
         prompt='A: Big fireball explosion on impact, fiery boom with roaring flames and crackling embers / B: Magic fire orb bursting wide, punchy explosion and whoosh of flames spreading out / C: Fire spell blast hitting the ground, deep thump explosion with flame burst and debris',
         now=[('kill_big', 0, .7)], to='새 SFX st_cboom (지팡이 모아쏘기 터짐, 지금은 kill_big/hit_smash)'),
    dict(b=18, i0=5, name='bow', ko='활 평타 쏘기 (가볍게)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Light bow shot, thin crisp bowstring twang and a small arrow swish / B: Short recurve bow releasing an arrow, quick tight string snap, light and airy / C: Arrow loosed from a light hunting bow, clean high twang with a fast whizz',
         now=[('bow', 0, 1)], to='SFX bow (활 평타)'),
    dict(b=18, i0=1, name='bw_hold', ko='활 모으기 (시위 당김)', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Bowstring slowly pulled back, wooden bow creaking under rising tension / B: Archer drawing a longbow to full draw, taut string stretching with soft creak and faint rising hum / C: Bow being drawn and held, tight string tension creaking, energy building up',
         now=[('draw', 0, 1)], to='새 SFX bw_hold (활 모으기, 지금은 draw)'),
    dict(b=18, i0=13, name='snipe_shot', ko='활 저격 발사 (덜 모음, 다시)', dur=0.8, n=12, pi=0.6, nb=False,
         prompt='A: Powerful longbow arrow released, crisp heavy string snap followed by the arrow zipping away fast / B: Strong bow shot, tight bowstring crack and sharp whistling arrow flight / C: Archer loosing a charged arrow, punchy twang and piercing air rush, dry and close',
         now=[('snipe_shot', 0, 1)], to='SFX snipe_shot (덜 모은 저격)'),
    # 19차 (12/12): 18차에서 「다시」 다섯 — 글을 짧고 마른 소리 쪽으로(살·피 대신 쇳소리·찰싹), 활은 얇은 시위 소리, 모으기는 커지는 기운
    dict(b=19, i0=25, name='hit_slash', ko='한손검 평타 맞음 (다시)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Quick sword slash hit, sharp swish and a crisp snappy impact, short / B: Light blade strike on an enemy, fast metallic swipe with a tight punchy thud / C: Sword hit, swift cutting whoosh ending in a clean slap, dry, no reverb',
         now=[('hit_slash', 0, 1)], to='SFX hit_slash (한손검·창 등 베기 평타가 맞을 때)'),
    dict(b=19, i0=13, name='hit_cleave', ko='양손검 평타 맞음 (다시)', dur=0.6, n=12, pi=0.6, nb=False,
         prompt='A: Heavy sword strike, deep swoosh into a hard punchy chop, short and dry / B: Greatsword hitting an armored enemy, thick metal clank with a heavy thud / C: Big blade impact, powerful low whoosh and a crunching hit',
         now=[('hit_slash', 0, 1)], to='새 SFX hit_cleave (양손검이 맞을 때, 지금은 hit_slash)'),
    dict(b=19, i0=17, name='bow', ko='활 평타 쏘기 (얇게, 다시)', dur=0.5, n=12, pi=0.6, nb=False,
         prompt='A: Bowstring twang, short bright pluck of a thin taut string / B: Small bow release, quick high thwip and a soft arrow whoosh / C: Arrow fired, crisp light snap of a bowstring, very short',
         now=[('bow', 0, 1)], to='SFX bow (활 평타)',
         alt=[('hp300', '지금 소리 저음 깎음 (300Hz)', 'highpass=f=300,highpass=f=300'),
              ('hp600', '지금 소리 저음 더 깎음 (600Hz)', 'highpass=f=600,highpass=f=600')]),
    dict(b=19, i0=13, name='bw_hold', ko='활 모으기 (다시)', dur=1.0, n=12, pi=0.6, nb=False,
         prompt='A: Bow drawn back slowly, rising tension with a swelling magical whoosh / B: Bowstring stretching tight with creaks, then a soft rising energy hum / C: Charging up a magic arrow, string tension and a building airy whoosh',
         now=[('draw', 0, 1)], to='새 SFX bw_hold (활 모으기, 지금은 draw)'),
    dict(b=19, i0=25, name='snipe_shot', ko='활 저격 발사 (덜 모음, 세 번째)', dur=0.9, n=12, pi=0.6, nb=False,
         prompt='A: Powerful arrow shot with a sharp crack and a long piercing whistle / B: Heavy longbow release, deep thrum of the string and a fast rushing arrow / C: Charged bow shot, punchy snap and a supersonic arrow whoosh, dry',
         now=[('snipe_shot', 0, 1)], to='SFX snipe_shot (덜 모은 저격)'),
    # 20차 (12/12): 사용자 "저격 발사는 마법 화살 느낌, 그냥 화살이 아님" → 빛 화살·마력 쪽 글, 글 넷 × 넷
    dict(b=20, i0=37, name='snipe_shot', ko='활 저격 발사 (마법 화살)', dur=0.9, n=16, pi=0.6, nb=False,
         prompt='A: Magic arrow fired from a bow, glowing energy bolt launched with a bright shimmering whoosh / B: Enchanted arrow shot, arcane zap and a humming energy streak flying away fast / C: Charged magical bow shot, crackling light energy release and a sparkling sci-fi whoosh / D: Fantasy magic missile shot from a bow, swirling arcane whoosh with a sharp energy crack',
         now=[('snipe_shot', 0, 1)], to='SFX snipe_shot (덜 모은 저격)'),
    # 21차 (12/12): 사용자 "촉! 이런 느낌 말고 솨아아아" → 짧은 탁 없이 길게 뻗는 마력 바람 소리, 1.4초
    dict(b=21, i0=53, name='snipe_shot', ko='활 저격 발사 (마법 화살, 길게 쏴아아)', dur=1.4, n=16, pi=0.6, nb=False,
         prompt='A: Long sweeping whoosh of a glowing magic arrow streaking far away, smooth rushing air with an energy trail, soft start, no snap / B: Magic energy arrow flying past, one continuous swelling swoosh that fades into the distance, airy and bright / C: Powerful wind rush of a spirit arrow, long whooshing streak of light energy tearing through the air, smooth and flowing / D: Arcane bolt soaring away at high speed, long resonant swoosh with a hissing energy tail, gradual fade out',
         now=[('snipe_shot', 0, 1)], to='SFX snipe_shot (덜 모은 저격)'),
]
BY = {c['name']: c for c in LIST}   # 이름이 겹치면 마지막 차례 것
BATCH = int(os.environ.get('ELSFX_B') or max(c.get('b', 1) for c in LIST))   # prep·now·page가 다루는 차례 (기본: 마지막)
CUR = [c for c in LIST if c.get('b', 1) == BATCH]
TITLES = {21: '저격 발사 다시 (길게 쏴아아)', 20: '저격 발사 다시 (마법 화살 느낌)', 19: '칼 타격·활 소리 다시 (18차 「다시」 다섯)', 18: '화염구·무기 타격·활 소리 다시 (사용자 피드백)', 1: '스킬 효과음 미리듣기', 2: '보스·뽑기 효과음 미리듣기', 3: '보스·뽑기 효과음 다시 뽑기', 4: '레벨 업·매직/레어 다시 뽑기', 5: '전투 기본·평타 효과음 다시 뽑기 (1차)', 6: '전투 기본·평타 효과음 다시 뽑기 (1차 못 고른 14개)', 7: '스킬 시전 공용 효과음 다시 뽑기 (2차)', 8: '스킬 시전 공용 효과음 다시 뽑기 (2차 못 고른 12개)', 9: '스킬 시전 공용 효과음 다시 뽑기 (2차 세 번째, 8개)', 10: '화살비 효과음 다시 뽑기 (sk_volley 네 번째)', 11: '구르기 효과음 다시 뽑기 (부드럽게)', 12: '종소리 바꾸기 (불상 궁극기 빼고)', 13: '종소리 바꾸기 다시 뽑기 (게임 효과음으로)', 14: '종소리 바꾸기 세 번째 (소리 하나씩 또렷하게)', 15: '스킬 연출 효과 다시 뽑기 (4차) + 활 종소리', 16: '스킬 연출 다시 뽑기 · 진짜 날갯짓', 17: '활·격투·방패 스킬 전용 효과음 (5번째 묶음)'}


def gen(names):
    import requests
    os.makedirs(RAW, exist_ok=True)
    key = os.environ.get('ELEVENLABS_API_KEY') or os.environ.get('XI_API_KEY')
    hdr = {'Content-Type': 'application/json', 'Accept': 'audio/mpeg'}
    if key: hdr['xi-api-key'] = key
    for c in [BY[n] for n in names] if names else CUR:
        if c.get('m'): print(c['name'], '음악 모델: 커넥터(music 노드)로'); continue
        for i in range(c.get('i0', 1), c.get('i0', 1) + c['n']):
            out = os.path.join(RAW, f"{c['name']}_{i}.mp3")
            if os.path.exists(out): continue
            body = {'text': c['prompt'], 'duration_seconds': c['dur'], 'prompt_influence': c['pi']}
            if MODEL: body['model_id'] = MODEL
            r = requests.post(API, params={'output_format': 'mp3_44100_128'}, headers=hdr, json=body, timeout=120)
            if r.status_code != 200:
                sys.exit(f"{c['name']}_{i}: HTTP {r.status_code} {r.text[:300]}")
            with open(out, 'wb') as f: f.write(r.content)
            print(c['name'], i, f'{len(r.content) // 1024} KB')


def lufs(path):
    m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'],
                       capture_output=True, text=True).stderr
    return float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1])


def norm(src, dst, pre=''):
    """앞(과 pre 필터) → -16 LUFS·봉우리 제한·모노 96 kbps mp3 (tools/punchgen.py write와 같은 방법)"""
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav')
        af = (pre + ',' if pre else '') + 'aformat=channel_layouts=mono'
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-af', af, '-ar', '44100', w], check=True)
        I = lufs(w); g = -16 - I
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', w, '-af', f'volume={g}dB,alimiter=limit=0.89:attack=1:release=20',
                        '-ac', '1', '-b:a', '96k', dst], check=True)
        return I


def dur(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                                capture_output=True, text=True).stdout.strip() or 0)


def prep():
    os.makedirs(PREV, exist_ok=True)
    # 앞 무음(-50 dB 아래) 자르기 → 뒤집어 뒤 무음 자르기 → 끝 40 ms 페이드
    trim = ('silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.005,areverse,'
            'silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.02,afade=t=in:d=0.04,areverse')
    names = {c['name'] for c in CUR}
    for f in sorted(os.listdir(RAW)):
        if not f.endswith('.mp3') or f.rsplit('_', 1)[0] not in names: continue
        I = norm(os.path.join(RAW, f), os.path.join(PREV, f), trim)
        print(f, f'{I:.1f} LUFS -> -16, {dur(os.path.join(PREV, f)):.2f}s')


def syn_table():
    """신스 겹 (SOUNDS2 + gacha.js가 더한 것, SOUNDS는 [하나]로): sound()가 S.syn 배로 같이 울림"""
    src = open(os.path.join(ROOT, 'game.js'), encoding='utf-8').read()
    a = src.index('const SOUNDS = {'); b = src.index('\n};', src.index('const SOUNDS2 = {')) + 3
    ga = open(os.path.join(ROOT, 'gacha.js'), encoding='utf-8').read()
    g0 = ga.index('Object.assign(SOUNDS2, {'); g1 = ga.index('\n  });', g0) + 6
    js = (src[a:b] + '\n' + ga[g0:g1] + '\nconst o = {}; for (const k in SOUNDS) o[k] = [SOUNDS[k]]; Object.assign(o, SOUNDS2);'
          '\nprocess.stdout.write(JSON.stringify(o));')
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def synth_wav(spec, k, path, sr=44100):
    """game.js synthSound 흉내: 소리마다 f0→f1 지수 미끄럼, 크기 vol·k에서 .0005로 지수 감쇠, noise는 띠 거르기"""
    import numpy as np, wave as wv
    end = max(l[2] + (l[5] if len(l) > 5 else 0) for l in spec) + .05
    out = np.zeros(int(end * sr) + 1)
    rng = np.random.default_rng(1)
    for l in spec:
        f0, f1, d, vol, w = l[:5]; dl = l[5] if len(l) > 5 else 0
        n = int(d * sr); t = np.arange(n) / sr
        r = f1 / f0; a0 = max(vol * k, 1e-6)
        env = a0 * (.0005 / a0) ** (t / d)
        if w == 'noise':
            x = rng.standard_normal(n); fc = (f0 * f1) ** .5
            X = np.fft.rfft(x); fr = np.fft.rfftfreq(n, 1 / sr)
            X *= 1 / (1 + (1.2 * (fr / fc - fc / np.maximum(fr, 1))) ** 2) ** .5   # Q 1.2 띠 (가운데 주파수로 어림)
            y = np.fft.irfft(X, n); y /= max(np.abs(y).max(), 1e-9); y *= .5
        else:
            ph = 2 * np.pi * (f0 * t if abs(r - 1) < 1e-6 else f0 * d / np.log(r) * (r ** (t / d) - 1))
            y = {'sine': np.sin(ph), 'square': np.sign(np.sin(ph)), 'sawtooth': 2 * ((ph / (2 * np.pi)) % 1) - 1,
                 'triangle': 2 / np.pi * np.arcsin(np.sin(ph))}[w]
        i0 = int(dl * sr); out[i0:i0 + n] += y * env
    with wv.open(path, 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(sr)
        f.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())


def sfx_table():
    src = open(os.path.join(ROOT, 'game.js'), encoding='utf-8').read()
    a = src.index('const STEPS = ['); b = src.index('\n', a)
    s = src.index('const SFX = {'); e = src.index('\n};', s) + 3
    ga = open(os.path.join(ROOT, 'gacha.js'), encoding='utf-8').read()   # 운수 상자(미미) 소리는 gacha.js가 SFX에 더함
    g0 = ga.index('Object.assign(SFX, {'); g1 = ga.index('\n  });', g0) + 6
    js = ('const window = {}, BOSS_VOX_SFX = () => ({});\n' + src[a:b] + '\n' + src[s:e] + '\n' + ga[g0:g1] +
          '\nprocess.stdout.write(JSON.stringify(SFX));')   # 보스 목소리·던전 표는 비교에 안 씀
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def mix(items, T, dst=None, Y=None):
    """SFX 겹을 sound()처럼 ffmpeg로 겹쳐 LUFS를 잼 (겹마다 첫 샘플, 빠르기는 범위 가운데).
    신스 겹은 Y(syn_table())를 줄 때만 S.syn 배로 더함 — SND_LUFS는 신스 없이 잰 값이라 lufs 명령은 안 줌.
    items = [(SFX 이름, 시작 초, 크기)]. dst를 주면 -16 LUFS mp3로도 씀"""
    ins, fl = [], []
    tmp = tempfile.mkdtemp()
    for kind, t0, vol in items:
        S = T.get(kind)
        if Y and kind in Y and (S.get('syn', 1) if S else 1) > 0:
            w = os.path.join(tmp, f'syn{len(ins)}.wav'); synth_wav(Y[kind], (S.get('syn', 1) if S else 1) * vol, w)
            k = len(ins) // 2; ins += ['-i', w]
            fl.append(f'[{k}]aformat=channel_layouts=mono,adelay={int(t0 * 1000)}:all=1[a{k}]')
        if not S: print('없는 SFX', kind) if not (Y and kind in Y) else None; continue
        r0, r1 = S.get('rate') or [.94, 1.06]
        for L in S['L']:
            names, v = L[0], L[1]; delay = L[2] if len(L) > 2 else 0; rate = L[3] if len(L) > 3 and L[3] else (r0 + r1) / 2
            p = os.path.join(SFXDIR, names[0] + '.mp3')
            if not os.path.exists(p): continue
            k = len(ins) // 2; ins += ['-i', p]
            ms = int((t0 + delay) * 1000)
            fl.append(f'[{k}]aformat=channel_layouts=mono,asetrate={44100 * rate:.0f},aresample=44100,adelay={ms}:all=1,volume={v * vol:.3f}[a{k}]')
    n = len(ins) // 2
    if not n: return None
    fl.append(''.join(f'[a{k}]' for k in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest[o]')
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'm.wav')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *ins, '-filter_complex', ';'.join(fl), '-map', '[o]', '-ar', '44100', w], check=True)
        try:
            if dst: return norm(w, dst, 'areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.02,areverse')
            return lufs(w)
        finally: shutil.rmtree(tmp, ignore_errors=True)


def now():
    """지금 소리: 그 순간 sound()가 부르는 SFX 겹 → PREV/now_{이름}.mp3"""
    os.makedirs(PREV, exist_ok=True)
    T, Y = sfx_table(), syn_table()
    for c in CUR:
        I = mix(c['now'], T, os.path.join(PREV, f"now_{c['name']}.mp3"), Y)
        if I is not None: print('now', c['name'], f'{I:.1f} LUFS -> -16')


def alt():
    """alt가 있는 것: 지금 소리(now_{이름})에 필터를 건 안 → PREV/{tag}_{이름}.mp3 (예: 활 평타 저음 깎기)"""
    for c in CUR:
        for tag, label, af in c.get('alt', []):
            src = os.path.join(PREV, f"now_{c['name']}.mp3")
            I = norm(src, os.path.join(PREV, f"{tag}_{c['name']}.mp3"), af)
            print('alt', c['name'], tag, f'{I:.1f} LUFS -> -16')


BELLS = {'fbell', 'fbell_s', 'holy_bell'}


def nobell():
    """nb=True인 것: 지금 소리에서 종 샘플(BELLS) 겹만 뺀 것 → PREV/nobell_{이름}.mp3 (게임에서 그 겹만 지우는 안)"""
    import copy
    T = copy.deepcopy(sfx_table())
    for S in T.values(): S['L'] = [L for L in S['L'] if L[0][0] not in BELLS]
    for c in CUR:
        if not c.get('nb'): continue
        I = mix(c['now'], T, os.path.join(PREV, f"nobell_{c['name']}.mp3"))
        print('nobell', c['name'], f'{I:.1f} LUFS -> -16' if I is not None else '남는 소리 없음')


def measure(args):
    """python3 tools/elevensfx.py lufs 종류[:크기] … — 한꺼번에 울린 크기(LUFS). game.js SND_LUFS를 맞출 때"""
    T = sfx_table()
    items = [(a.split(':')[0], 0, float(a.split(':')[1]) if ':' in a else 1) for a in args]
    print(' + '.join(args), f'{mix(items, T):.1f} LUFS')


PAGE = """<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>@@TITLE@@</title>
<meta name="claude:search" content="도트 액션 RPG의 스킬 효과음 후보를 지금 게임 소리와 나란히 들어 보고 고르는 미리듣기 판. 소리마다 파형 그림이 있는 버튼을 눌러 재생하고, 마음에 드는 후보를 골라 고른 목록을 복사합니다. 어두운 대장간 색의 픽셀 글꼴 화면.">
<style>
/* VOICE 대장간 작업대: 짧고 또렷하게, 소리가 주인공
   IDEA  모루 위에 늘어놓은 시험 주조품: 소리마다 한 칸, 지금 것과 새 것
   PICTURE 버튼마다 그 소리의 파형(달군 쇠 빛), 재생 중엔 지나가는 줄
   COLOUR 숯검정 바탕, 달군 쇠 주황, 고른 것은 쇳물 노랑
   TYPE 갈무리11 픽셀 글꼴(게임과 같음), LAYOUT 한 줄 카드, 좁으면 두 칸 */
@font-face{font-family:G11;src:url(Galmuri11.woff2) format("woff2")}
@font-face{font-family:G11;font-weight:700;src:url(Galmuri11-Bold.woff2) format("woff2")}
:root{color-scheme:dark;--bg:#141010;--card:#1f1816;--line:#3d2e28;--ink:#f1e6da;--dim:#b2a194;--hot:#ff8a3d;--pick:#ffd35a}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.55 G11,"Malgun Gothic",system-ui,sans-serif;overflow-x:clip}
main{max-width:1000px;margin:0 auto;padding:clamp(20px,4vw,44px) max(4vw,14px) 80px}
h1{font:700 36px/1.1 G11,sans-serif;margin:0 0 8px}
.sub{color:var(--dim);margin:0 0 6px;max-width:66ch}
.bar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 0;margin:10px 0 18px;background:var(--bg);border-bottom:1px solid var(--line)}
.bar output{flex:1 1 260px;color:var(--dim);font-size:13px}
button{font:inherit;color:inherit;cursor:pointer}
.copy{min-height:44px;padding:0 16px;border:1px solid var(--hot);background:#3a2016;border-radius:6px}
.copy:focus-visible,.cand:focus-visible,.pk:focus-visible{outline:2px solid var(--pick);outline-offset:2px}
section{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:0 0 14px}
h2{font:700 24px/1.2 G11,sans-serif;margin:0}
.hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
.what{color:var(--dim);font-size:13px;margin:2px 0 12px}
.row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
@media(max-width:720px){.row{grid-template-columns:repeat(2,minmax(0,1fr))}h1{font-size:30px}}
.c{display:flex;flex-direction:column;gap:6px}
.cand{position:relative;display:block;width:100%;min-height:76px;padding:8px 8px 6px;border:1px solid var(--line);border-radius:8px;background:#2a201c;text-align:start;overflow:hidden}
.cand.now{background:#1a1514;color:var(--dim)}
.cand b{font-weight:700;font-size:15px}.cand span{float:right;font-size:12px;color:var(--dim)}
.cand svg{display:block;width:100%;height:40px;margin-top:4px;fill:var(--hot);opacity:.85}
.cand.now svg{fill:#8a7466}
.cand i{position:absolute;top:0;bottom:0;left:0;width:2px;background:var(--pick);display:none}
.cand.on{border-color:var(--hot)}.cand.on i{display:block}
.pk{min-height:36px;border:1px solid var(--line);border-radius:6px;background:transparent;font-size:13px;color:var(--dim)}
.pk[aria-pressed=true]{border-color:var(--pick);color:#1a1206;background:var(--pick);font-weight:700}
.pk.re{padding:0 14px;min-height:40px}.pk.re[aria-pressed=true]{border-color:var(--hot);background:var(--hot)}
section:has(.re[aria-pressed=true]) .row{opacity:.55}
details{margin-top:10px;color:var(--dim);font-size:13px}details p{margin:6px 0 0}
</style></head><body><main>
<h1>@@TITLE@@</h1>
<p class="sub">일레븐랩스 효과음 v3(짧은 곡은 음악 v2.5)로 만든 후보 서너 개(몇 개는 더)와 지금 게임 소리를 같은 크기(−16 LUFS)로 맞췄어요. 카드를 눌러 듣고, 마음에 드는 걸 「이걸로」 눌러 고른 뒤 「고른 것 복사」로 채팅에 붙여 주세요. 다 별로면 그 소리 오른쪽 위 「다시 뽑기」를 눌러 두세요.</p>
<p class="sub">「지금」은 게임에서 그 순간 겹쳐 나는 샘플과 신스 겹을 그대로 섞은 소리예요.</p>
<div class="bar"><button class="copy" id="copy">고른 것 복사</button><output id="out">아직 고른 게 없어요</output></div>
@@BODY@@
</main><script>
{
const A=new Audio();let cur=null,raf=0;
const KEY='elsfx_picks_@@B@@',names=new Set([...document.querySelectorAll('.pk')].map(b=>b.dataset.n));
const picks={};try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');for(const n in o)if(names.has(n))picks[n]=o[n]}catch(e){}
const out=document.getElementById('out');
const show=()=>{const k=Object.keys(picks);out.textContent=k.length?k.map(n=>n+' '+picks[n]).join(', '):'아직 고른 게 없어요';
  document.querySelectorAll('.pk').forEach(b=>b.setAttribute('aria-pressed',String(picks[b.dataset.n]==b.dataset.i)))};
const tick=()=>{if(cur&&A.duration){cur.querySelector('i').style.left=(A.currentTime/A.duration*100)+'%';raf=requestAnimationFrame(tick)}};
const stop=()=>{if(cur)cur.classList.remove('on');cur=null;cancelAnimationFrame(raf)};
document.querySelectorAll('.cand').forEach(b=>b.addEventListener('click',()=>{stop();A.src=b.dataset.src;A.currentTime=0;
  A.play().then(()=>{cur=b;b.classList.add('on');tick()}).catch(()=>{})}));
A.addEventListener('ended',stop);
document.querySelectorAll('.pk').forEach(b=>b.addEventListener('click',()=>{const n=b.dataset.n,i=b.dataset.i;
  if(picks[n]==i)delete picks[n];else picks[n]=i;try{localStorage.setItem(KEY,JSON.stringify(picks))}catch(e){}show()}));
document.getElementById('copy').addEventListener('click',()=>{const t=out.textContent;
  navigator.clipboard.writeText(t).then(()=>{out.textContent='복사했어요: '+t;setTimeout(show,1600)}).catch(()=>{out.textContent='복사가 막혔어요. 이 목록을 직접 적어 주세요: '+t})});
show();
}
</script></body></html>
"""


def wave(path, n=60):
    """버튼에 그릴 파형: 구간마다 봉우리 (SVG 막대)"""
    import array
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], capture_output=True).stdout
    a = array.array('h'); a.frombytes(raw[:len(raw) // 2 * 2])
    if not a: return ''
    step = max(1, len(a) // n)
    pk = [max((abs(x) for x in a[i:i + step]), default=0) / 32768 for i in range(0, step * n, step)]
    w = 100 / n
    return ''.join(f'<rect x="{i * w:.2f}" y="{20 - v * 19:.1f}" width="{w * .7:.2f}" height="{max(.6, v * 38):.1f}"/>' for i, v in enumerate(pk))


def card(f, label, now=False):
    pth = os.path.join(PREV, f)
    return (f'<button class="cand{" now" if now else ""}" data-src="{f}"><b>{label}</b><span>{dur(pth):.1f}초</span>'
            f'<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">{wave(pth)}</svg><i></i></button>')


def page():
    out = []
    for c in CUR:
        cells = []
        nowf = f"now_{c['name']}.mp3"
        if os.path.exists(os.path.join(PREV, nowf)):
            cells.append(f'<div class="c">{card(nowf, "지금", True)}'
                         f'<button class="pk" data-n="{c["name"]}" data-i="지금" aria-pressed="false">지금 소리 유지</button></div>')
        nbf = f"nobell_{c['name']}.mp3"
        if c.get('nb') and os.path.exists(os.path.join(PREV, nbf)):
            cells.append(f'<div class="c">{card(nbf, "지금에서 종만 뺌", True)}'
                         f'<button class="pk" data-n="{c["name"]}" data-i="종만 빼기" aria-pressed="false">종만 빼기</button></div>')
        for tag, label, _ in c.get('alt', []):   # 지금 소리를 다듬은 안 (alt 명령으로 만듦)
            af = f"{tag}_{c['name']}.mp3"
            if os.path.exists(os.path.join(PREV, af)):
                cells.append(f'<div class="c">{card(af, label, True)}'
                             f'<button class="pk" data-n="{c["name"]}" data-i="{tag}" aria-pressed="false">이걸로</button></div>')
        for i in range(c.get('i0', 1), c.get('i0', 1) + c['n'] + 8):   # 다시 뽑아 더 생긴 후보도 (없는 번호는 건너뜀)
            f = f"{c['name']}_{i}.mp3"
            if os.path.exists(os.path.join(PREV, f)):
                cells.append(f'<div class="c">{card(f, f"후보 {i}")}'
                             f'<button class="pk" data-n="{c["name"]}" data-i="{i}" aria-pressed="false">이걸로</button></div>')
        out.append(f'<section><div class="hd"><h2>{html.escape(c["ko"])}</h2><button class="pk re" data-n="{c["name"]}" data-i="다시" aria-pressed="false">다시 뽑기</button></div><p class="what">{html.escape(c["name"])} · 바꿀 곳 {html.escape(c["to"])}</p>\n'
                   f'<div class="row">{"".join(cells)}</div>\n'
                   f'<details><summary>일레븐랩스에 보낸 글</summary><p>{html.escape(c["prompt"])} ({c["dur"]}초{", 음악 모델" if c.get("m") else ""})</p></details></section>')
    with open(os.path.join(PREV, 'index.html'), 'w', encoding='utf-8') as f: f.write(PAGE.replace('@@BODY@@', '\n'.join(out)).replace('@@TITLE@@', TITLES.get(BATCH, '효과음 미리듣기')).replace('@@B@@', str(BATCH)))
    for ff in ('Galmuri11.woff2', 'Galmuri11-Bold.woff2'):
        shutil.copy(os.path.join(ROOT, 'fonts', ff), os.path.join(PREV, ff))
    print(os.path.join(PREV, 'index.html'))


def pick(name, i):
    src = os.path.join(PREV, f'{name}_{i}.mp3')
    shutil.copy(src, os.path.join(SFXDIR, f'el_{name}.mp3')); print('audio/sfx/el_' + name + '.mp3 <-', src)


if __name__ == '__main__':
    cmd, *rest = sys.argv[1:] or ['list']
    if cmd == 'gen': gen(rest)
    elif cmd == 'prep': prep()
    elif cmd == 'now': now()
    elif cmd == 'nobell': nobell()
    elif cmd == 'alt': alt()
    elif cmd == 'lufs': measure(rest)
    elif cmd == 'page': page()
    elif cmd == 'pick': pick(rest[0], int(rest[1]))
    else:
        for c in LIST: print(f"{c['name']:13} {c['dur']:>4}s ×{c['n']}  {c['ko']}")
