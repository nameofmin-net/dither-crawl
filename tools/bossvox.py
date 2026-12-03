#!/usr/bin/env python3
"""보스 목소리 만들기 (12/2): 보스 9종 + 용 아그나르 + 던전 보스(거미 여왕·고블린 왕·모래고래·오우거 대족장·해적 선장) × 포효(roar)·으르렁(grunt)·쓰러짐(die) = audio/sfx/bv_{보스}_{종류}.mp3

재료는 OpenGameArt의 CC0 녹음(사본: github.com/zuujis-cc0/opengameart-sound-effect-*)을 내려받아
ffmpeg로 늦추고(낮고 크게)·자르고·겹치고·울림(메아리·쇠 투구 울림)을 입힌 뒤 −16 LUFS로 맞춰요.
    python3 tools/bossvox.py [재료 둘 곳, 기본 /tmp/bossvox-src]
재료 출처는 audio/CREDITS.md '보스 목소리' 줄.
"""
import os, sys, subprocess, tempfile, urllib.parse, urllib.request, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio', 'sfx')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/bossvox-src'
RAW = 'https://raw.githubusercontent.com/zuujis-cc0/opengameart-sound-effect-{}/main/{}'
DL = 'demon-voice/all_demon_lord_audio_files_0/'
GH = 'ghost-voice-pack/ghost_and_lich_voice_pack/Ghost and Lich Voice Pack/'
FILES = {   # 이름: (저장소 번호, 경로)
    'deep_roar': (9, 'cc0-deep-monster-roar/monster_roar.wav'),            # CC0 Deep Monster Roar (trazzz123)
    'bear1': (9, 'bear-growls/bear/ogg/bear_01.ogg'), 'bear2': (9, 'bear-growls/bear/ogg/bear_02.ogg'),   # Bear Growls (AntumDeluge)
    'wolfm': (9, 'wolf-monster-sound/wolf_monster_6.mp3'),                 # Wolf Monster Sound
    'insect0': (3, 'insect-sounds/insect/insect0.ogg'), 'insect1': (3, 'insect-sounds/insect/insect1.ogg'),
    'insect2': (3, 'insect-sounds/insect/insect2.ogg'), 'insect3': (3, 'insect-sounds/insect/insect3.ogg'),
    'insect4': (3, 'insect-sounds/insect/insect4.ogg'), 'insect5': (3, 'insect-sounds/insect/insect5.ogg'),   # Insect Sounds
    'growl1': (8, DL + 'DL DEMON GROWL 1.wav'), 'growl2': (8, DL + 'DL DEMON GROWL 2.wav'),
    'growl3': (8, DL + 'DL DEMON GROWL 3.wav'), 'growl4': (8, DL + 'DL DEMON GROWL 4.wav'),
    'snarl1': (8, DL + 'DL DEMON SNARL 1.wav'), 'snarl2': (8, DL + 'DL DEMON SNARL 2.wav'), 'snarl3': (8, DL + 'DL DEMON SNARL 3.wav'),
    'grunt1': (8, DL + 'DL DEMON FIGHT GRUNT 1.wav'), 'grunt2': (8, DL + 'DL DEMON FIGHT GRUNT 2.wav'),
    'dies': (8, DL + 'DL DEMON DIES.wav'),                                  # Demon Voice (Demon Lord)
    'bigdeath': (3, '25-sounds-from-avalanche-minigame/25_sounds_from_avalanche_minigame/Monsters/big_monster_death.ogg'),
    'wraith': (3, '25-sounds-from-avalanche-minigame/25_sounds_from_avalanche_minigame/Monsters/wraith_death.ogg'),
    'howl': (3, '25-sounds-from-avalanche-minigame/25_sounds_from_avalanche_minigame/Misc/howl.ogg'),   # 25 sounds from Avalanche minigame
    'ghost1': (4, GH + 'output (1).wav'), 'ghost3': (4, GH + 'output (3).wav'), 'ghost5': (4, GH + 'output (5).wav'),
    'ghost8': (4, GH + 'output (8).wav'), 'ghost11': (4, GH + 'output (11).wav'), 'ghost14': (4, GH + 'output (14).wav'),   # Ghost Voice Pack (Sorth)
    'incarnate': (9, 'monster-spawn-rune-summon-sound-obscure/incarnatewav.wav'),   # Monster Spawn / Rune Summon
}
ECHO = 'aecho=0.8:0.75:140|310:0.42|0.24'       # 넓은 메아리 (망령·마지막 보스)
HELM = 'aecho=0.9:0.8:7|13|21:0.55|0.4|0.3'     # 쇠 투구 속 울림: 아주 짧은 메아리가 쇳소리처럼 (성주)
HALL = 'aecho=0.8:0.6:90|200|420:0.35|0.25|0.15'
TREM = 'tremolo=f=17:d=0.35'                    # 전기 떨림 (번개빛 수호자)

# 한 겹: (재료, 늦추기 k(<1이면 낮고 느리게), 시작, 끝, 놓을 때(초), 크기[, 이 겹만의 필터]), 그다음 전체 필터, 길이
VOX = {
    'ordun': {   # 뿌리 거인: 깊은 바위 울림 + 낮게 늦춘 곰
        'roar': ([('deep_roar', .78, .15, 3.2, 0, 1), ('bear2', .55, 0, 1.2, .15, .55)], 'lowpass=f=2600', 3.6),
        'grunt': ([('bear1', .6, 0, 1.05, 0, 1), ('deep_roar', .7, .3, .9, 0, .35)], 'lowpass=f=2200', 1.5),
        'die': ([('bigdeath', .7, 0, 3.1, 0, 1), ('deep_roar', .6, 3.0, 5.5, .6, .5)], 'lowpass=f=2400', 4.6),
    },
    'keeper': {   # 등대지기 망령: 낮은 망령의 신음 + 메아리
        'roar': ([('ghost11', .88, 0, 2.6, 0, 1), ('ghost14', .95, .3, 2.4, .2, .4)], ECHO, 3.4),
        'grunt': ([('ghost1', .92, .4, 1.5, 0, 1)], ECHO, 1.6),
        'die': ([('ghost3', .8, 0, 3.6, 0, 1), ('wraith', .7, 0, .8, .2, .7)], ECHO + ',lowpass=f=5000', 4.8),
    },
    'queen': {   # 늪 트롤 두르감: 늦춘 곰 + 악마의 목 울림
        'roar': ([('bear2', .72, 0, 1.2, 0, 1), ('growl3', .82, 0, 1.3, .05, .7)], 'lowpass=f=3600', 2.2),
        'grunt': ([('grunt2', .8, .1, .77, 0, 1), ('bear1', .7, 0, .6, 0, .45)], 'lowpass=f=3400', 1.1),
        'die': ([('dies', .8, 0, 3.0, 0, 1), ('bear2', .5, 0, 1.2, .3, .5)], 'lowpass=f=3200', 4.2),
    },
    'redback': {   # 붉은등 갑충: 벌레 소리를 아주 늦춰 커다란 딱정벌레의 딸깍이는 울음으로
        'roar': ([('insect0', .34, 0, .77, 0, 1), ('insect2', .3, 0, .63, .25, .8), ('insect5', .42, 0, .5, .55, .7), ('bear1', .5, 0, 1.0, .05, .55, 'lowpass=f=700')], 'highpass=f=120,equalizer=f=1800:t=q:w=1:g=4', 2.6),
        'grunt': ([('insect1', .44, 0, .39, 0, 1), ('insect3', .38, 0, .44, .06, .7), ('bear1', .55, .1, .6, 0, .4, 'lowpass=f=700')], 'highpass=f=120,equalizer=f=1800:t=q:w=1:g=4', 1.2),
        'die': ([('insect0', .24, 0, .77, 0, 1), ('insect4', .2, 0, .36, .4, .8), ('insect2', .22, 0, .63, 1.0, .6), ('bear2', .45, 0, 1.2, .2, .5, 'lowpass=f=600')], 'highpass=f=60', 3.6),
    },
    'lord': {   # 빈 갑옷의 성주: 투구 속에서 울리는 악마의 목소리
        'roar': ([('growl4', .8, 0, 2.0, 0, 1), ('snarl1', .85, .5, 2.2, .1, .3)], HELM + ',' + HALL, 3.0),
        'grunt': ([('snarl3', .82, 0, .65, 0, 1)], HELM, 1.0),
        'die': ([('dies', .75, 0, 3.4, 0, 1)], HELM + ',' + HALL, 4.8),
    },
    'frost': {   # 설인 이스베른: 깊은 포효 + 늦춘 늑대 괴물
        'roar': ([('deep_roar', .95, .1, 2.9, 0, 1), ('wolfm', .7, 0, 1.5, .1, .6)], 'lowpass=f=4200', 3.2),
        'grunt': ([('wolfm', .8, .2, 1.3, 0, 1)], 'lowpass=f=4000', 1.5),
        'die': ([('bigdeath', .82, 0, 3.1, 0, 1), ('howl', .55, 0, 1.2, .5, .6)], 'lowpass=f=4000', 4.2),
    },
    'ashlord': {   # 용암 도마뱀: 낮게 늦춘 악마의 으르렁 + 쉿 하는 숨
        'roar': ([('growl1', .7, 0, 1.3, 0, 1), ('snarl2', .9, 0, 1.6, .2, .6)], 'lowpass=f=4500', 2.6),
        'grunt': ([('snarl3', .72, 0, .65, 0, 1)], 'lowpass=f=4500', 1.1),
        'die': ([('dies', .68, 0, 3.0, 0, 1), ('growl4', .6, 1.0, 2.0, .4, .4)], 'lowpass=f=4000', 4.8),
    },
    'stormward': {   # 번개빛 수호자: 높은 망령 소리를 겹쳐 천상의 울음 + 전기 떨림
        'roar': ([('ghost5', .74, 0, 2.6, 0, 1), ('ghost8', .62, .2, 2.2, .15, .6), ('ghost11', .8, 0, 2.2, 0, .45)], TREM + ',' + HALL + ',chorus=0.6:0.9:50|60:0.4|0.32:0.25|0.4:2|1.3', 3.2),
        'grunt': ([('ghost8', .8, .4, 1.2, 0, 1)], TREM + ',' + HALL, 1.2),
        'die': ([('ghost14', .7, 0, 3.6, 0, 1), ('ghost5', .6, .4, 2.2, .3, .5)], HALL + ',' + ECHO, 5.0),
    },
    'brood': {   # 거미 여왕 아르케나 (12/2): 높은 망령의 울음 위에 아주 늦춘 벌레의 딸깍임·쉿 소리
        'roar': ([('ghost5', .9, 0, 2.2, 0, .75), ('insect0', .42, 0, .77, .05, 1), ('insect2', .5, 0, .63, .55, .7), ('snarl2', 1.15, 0, 1.2, .1, .45)], HALL + ',highpass=f=140', 2.6),
        'grunt': ([('insect3', .55, 0, .44, 0, 1), ('snarl3', 1.2, 0, .6, 0, .5)], 'highpass=f=140', 1.0),
        'die': ([('ghost3', .9, 0, 3.0, 0, .75), ('insect0', .3, 0, .77, .2, 1), ('insect4', .35, 0, .36, 1.3, .7)], HALL, 3.8),
    },
    'gobking': {   # 고블린 왕 짤그락 (12/2): 살짝만 빠르게 한 악마 으르렁(배불뚝이 고블린) 끝에 높은 낄낄 웃음
        'roar': ([('snarl2', 1.22, .2, 1.3, 0, 1), ('growl1', 1.35, 0, 1.3, .05, .5), ('grunt1', 1.7, .14, .32, .95, .7), ('grunt1', 1.85, .14, .32, 1.07, .65), ('grunt1', 2.0, .14, .32, 1.19, .6), ('grunt1', 1.8, .14, .34, 1.31, .55)], HALL + ',highpass=f=160', 1.9),
        'grunt': ([('grunt1', 1.3, .1, .55, 0, 1), ('snarl3', 1.45, .1, .5, .02, .5)], 'highpass=f=150', .6),
        'die': ([('dies', 1.3, .6, 3.6, 0, 1), ('wraith', 1.05, 0, .8, .25, .55), ('grunt2', 1.6, .35, .7, 2.2, .4)], HALL + ',highpass=f=140', 3.0),
    },
    'rift': {   # 틈을 지키는 것: 아주 낮은 악마 + 망령 + 소환의 울림, 넓은 메아리
        'roar': ([('growl4', .62, 0, 2.0, 0, 1), ('ghost11', .75, 0, 2.4, .1, .5), ('incarnate', 1.0, 1.2, 4.2, 0, .5)], ECHO + ',lowpass=f=5000', 3.6),
        'grunt': ([('growl2', .66, 0, .94, 0, 1), ('ghost1', .7, .4, 1.3, 0, .35)], ECHO, 1.6),
        'die': ([('dies', .58, 0, 3.0, 0, 1), ('incarnate', .8, 1.0, 5.0, .3, .5), ('ghost3', .6, 0, 2.6, .6, .4)], ECHO, 5.2),
    },
    'dragon': {   # 하늘을 가른 용 아그나르 (12/2): 아주 늦춘 깊은 포효 + 쉿 하는 악마의 으르렁 + 목 끝의 쇳소리 같은 끝음, 넓은 울림
        'roar': ([('deep_roar', .66, .1, 3.0, 0, 1), ('growl1', .6, 0, 1.3, .05, .7), ('snarl2', .78, 0, 1.6, .55, .45), ('wolfm', .5, 0, 1.5, .2, .35, 'lowpass=f=900')], HALL + ',lowpass=f=4200', 4.0),
        'grunt': ([('snarl1', .68, 0, 1.0, 0, 1), ('deep_roar', .75, .3, 1.0, 0, .4)], 'lowpass=f=4000', 1.5),
        'die': ([('bigdeath', .58, 0, 3.1, 0, 1), ('deep_roar', .52, .1, 2.6, .4, .6), ('snarl2', .6, 0, 1.6, 1.5, .35), ('howl', .45, 0, 1.2, 2.2, .3)], HALL, 5.6),
    },
    'ogrechief': {   # 오우거 대족장 바르곤 (12/2): 아주 낮게 늦춘 깊은 울음·곰 + 오우거 울부짖음(dnsfx og_roar), 굴 메아리
        'roar': ([('deep_roar', .7, .1, 2.8, 0, 1), ('@og_roar', .78, 0, 1.9, .1, .7), ('bear2', .55, 0, 1.2, .2, .5)], HALL + ',lowpass=f=2600', 3.4),
        'grunt': ([('@og_grunt1', .82, 0, .9, 0, 1), ('bear1', .55, 0, .9, 0, .45, 'lowpass=f=1200')], 'lowpass=f=2400', 1.3),
        'die': ([('@og_die', .74, 0, 2.4, 0, 1), ('bigdeath', .58, 0, 2.6, .3, .55), ('@og_choke', .7, .8, 1.5, 2.6, .5)], HALL + ',lowpass=f=2400', 4.6),
    },
    'corsair': {   # 붉은수염 선장 모르그 (12/3): 낮춘 악마 목 울림 + 거친 웃음(dnsfx pir_laugh), 쓰러지면 물에 첨벙
        'roar': ([('growl2', .92, 0, 1.6, 0, 1), ('grunt2', .85, .2, .8, 0, .45), ('@pir_laugh', .86, 0, .9, .95, .75)], HALL, 2.4),
        'grunt': ([('grunt1', .9, .1, .55, 0, 1), ('snarl1', 1.0, 0, .5, .02, .35)], 'lowpass=f=4000', .9),
        'die': ([('dies', .95, 0, 2.8, 0, 1), ('@pir_die', .8, 0, .85, .1, .4), ('@splash', .8, 0, .9, 2.3, .7)], HALL, 3.6),
    },
    'sandwhale': {   # 모래고래 (12/2): 합성 고래 노래(dnsfx whale_moan)를 늦추고 깊은 울음·망령을 아래에 깔아 넓게 울림
        'roar': ([('@whale_moan', .82, 0, 2.6, 0, 1), ('deep_roar', .62, .15, 3.0, .25, .55), ('ghost5', .55, 0, 2.2, .1, .25)], ECHO + ',lowpass=f=2400', 3.8),
        'grunt': ([('@whale_moan', 1.05, .35, 1.7, 0, 1), ('deep_roar', .72, .2, 1.4, 0, .4)], HALL + ',lowpass=f=2400', 1.7),
        'die': ([('@whale_moan', .64, 0, 2.6, 0, 1), ('@whale_moan', .52, .5, 2.6, 1.3, .55), ('bigdeath', .6, 0, 2.0, .3, .45), ('deep_roar', .5, .2, 3.0, .7, .35)], ECHO + ',lowpass=f=2000', 5.0),
    },
}

def fetch(name):
    if name.startswith('@'): return os.path.join(OUT, name[1:] + '.mp3')   # 이미 만든 소리(tools/dnsfx.py 합성 등)
    n, path = FILES[name]; os.makedirs(SRC, exist_ok=True)
    f = os.path.join(SRC, name + os.path.splitext(path)[1])
    if not os.path.exists(f):
        urllib.request.urlretrieve(RAW.format(n, urllib.parse.quote(path)), f)
    return f

def layer(name, k, t0, t1, extra=''):
    af = f'aresample={SR},atrim={t0}:{t1},asetpts=PTS-STARTPTS,asetrate={SR * k:.0f},aresample={SR}'
    if extra: af += ',' + extra
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', fetch(name), '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    x = np.frombuffer(r.stdout, np.float32).astype(np.float64)
    f = min(len(x), int(SR * .02)); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)   # 자른 자리에 딸깍 없게
    return x

def build(id, kind):
    layers, post, dur = VOX[id][kind]
    mix = np.zeros(int(SR * (dur + 2)))
    for name, k, t0, t1, off, g, *ex in layers:
        x = layer(name, k, t0, t1, *ex); x = x / (np.max(np.abs(x)) + 1e-9) * g
        i = int(off * SR); n = min(len(x), len(mix) - i); mix[i:i + n] += x[:n]
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav'); w2 = os.path.join(d, 'b.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
            f.writeframes((np.clip(mix / (np.max(np.abs(mix)) + 1e-9) * .8, -1, 1) * 32767).astype('<i2').tobytes())
        # 덧 필터(메아리 등) → 길이 dur로 자르고 끝을 부드럽게
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-af', f'{post},atrim=0:{dur},afade=t=out:st={dur - .5:.2f}:d=0.5', w2], check=True)
        m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', w2, '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1]); g = -16 - I
        out = os.path.join(OUT, f'bv_{id}_{kind}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w2, '-af', f'volume={g}dB,alimiter=limit=0.89:attack=1:release=20', '-ac', '1', '-b:a', '80k', out], check=True)
        print(f'bv_{id}_{kind}: {I:.1f} LUFS -> -16, {os.path.getsize(out) // 1024} KB')

if __name__ == '__main__':
    only = os.environ.get('ONLY')
    for id in VOX:
        if only and id not in only.split(','): continue
        for kind in VOX[id]: build(id, kind)
