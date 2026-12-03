#!/usr/bin/env python3
"""두툼한 얼음 깨지는 소리 (12/3, Dither Crawl · CC0).
예전 sk_ice(500 Hz 아래가 하나도 없이 높은 울림만 0.6초 남는 합성음)와 frost_burst(칼 울림을 1.5배로 올린 겹 + 반짝임)가
유리잔처럼 들려서, 두꺼운 얼음덩이가 '콰직' 쪼개지는 소리로 바꿨어요.

재료는 OpenGameArt의 CC0 녹음(사본: github.com/zuujis-cc0/opengameart-sound-effect-*)을 내려받아
늦추고(낮고 굵게)·자르고·겹친 뒤 직접 합성한 쿵·얼음 잔금을 더해 punchgen.write로 −16 LUFS·모노 96 kbps mp3로 씁니다.
    python3 tools/icegen.py [재료 둘 곳, 기본 /tmp/icegen-src]
겹:
  쩍     Deep Bone Crack/Break SFX(Zane Little Music)를 조금 늦춰 → 굵게 갈라지는 첫 소리
  와작   Crunch sounds (cucumber)(cogitollc)를 한 옥타브 가까이 늦춰 → 얼음덩이가 씹히듯 부서지는 결 (오이·셀러리를 늦추는 건 얼음 소리 폴리의 오랜 방법)
  무게   Breaking Rock(themightyglider)·Various Sound Effects break_stone을 늦춰 아래쪽 무게
  쿵     직접 합성: 아래로 떨어지는 낮은 사인 + 낮게 거른 잡음
  잔금   직접 합성: 처음 0.3초에 몰린 짧은 딱딱이(1.8~6.5 kHz, 수 ms) — 울리지 않고 바로 끝나서 유리처럼 남지 않음
  조각   Crunch sounds (burnt toast)를 잘게 잘라 늦춘 것 → 뒤이어 떨어지는 얼음 조각
ice_shatter   큰 얼음이 터짐 (frost_burst: 서리 고리·얼음 갑옷·눈보라): 1.15초, 쩍 두 번 + 와작 세 겹 + 깊은 쿵·땅울림 + 길게 무너지는 조각
ice_crack1~3  얼음 맞는 소리·시전 (sk_ice): ice_shatter와 같은 짜임을 재료 순서·씨앗만 바꿔 1초로(꼬리 일찍 잦아듦, 위쪽 7.2 kHz로 더 깎음)
고를 때는 Suno 듣기 분석(무료)에 예전 소리와 나란히 붙여 물어봄: 유리 같음 8~9 → 2~3, 얼음다움 2 → 7~9
"""
import os, sys, subprocess, urllib.parse, urllib.request
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from punchgen import SR, t_, env, onepole_lp, band, sweep_sine, pad, mix, write

SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/icegen-src'
RAW = 'https://raw.githubusercontent.com/zuujis-cc0/opengameart-sound-effect-{}/main/{}'
DB = 'deep-bone-crackbreak-sfx/deep_breaks/Deep Break {}.wav'
FILES = {   # 이름: (저장소 번호, 경로)
    **{f'deep{i}': (8, DB.format(i)) for i in range(1, 11)},                          # Deep Bone Crack/Break SFX (Zane Little Music)
    **{f'cuc{i}': (8, f'crunch-sounds-cucumber/crunch_{i}_0.ogg') for i in range(1, 7)},   # Crunch sounds (cucumber) (cogitollc)
    **{f'toast{i}': (8, f'crunch-sounds-burnt-toast/crunch_{i}.ogg') for i in (7, 8, 9, 10)},   # Crunch sounds (burnt toast) (cogitollc)
    'rock': (9, 'breaking-rock/rock_break_0.ogg'),                                     # Breaking Rock (themightyglider)
    'stone': (6, 'various-sound-effects-0/break_stone.wav'),                           # Various Sound Effects (0)
}

def fetch(name):
    n, p = FILES[name]
    dst = os.path.join(SRC, name + os.path.splitext(p)[1])
    if not os.path.exists(dst):
        os.makedirs(SRC, exist_ok=True)
        urllib.request.urlretrieve(RAW.format(n, urllib.parse.quote(p)), dst)
    return dst

def load(name, k=1.0, af=''):
    """재료를 k배 빠르기로(1보다 작으면 낮고 느리게) 읽고, 첫 소리 바로 앞부터 잘라요."""
    f = f'aresample={SR},asetrate={SR}*{k:.4f},aresample={SR}' + (',' + af if af else '')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', fetch(name), '-af', f, '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(np.float64)
    on = int(np.argmax(np.abs(x) > .12 * np.abs(x).max()))
    x = x[max(0, on - int(SR * .004)):]
    return x / (np.abs(x).max() + 1e-9)

def fade_out(x, dur, keep=None):   # keep초 뒤로 dur초 동안 잦아들게
    if keep is not None: x = x[:int(SR * (keep + dur))]
    n = min(len(x), int(SR * dur)); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2
    return x

def thump(f0, f1, d, k=18):   # 낮은 '쿵': 아래로 떨어지는 사인 + 낮게 거른 잡음
    t = t_(d * 6)
    body = sweep_sine(t, f0, f1, k) * env(t, .002, d)
    air = onepole_lp(rng.standard_normal(len(t)), 220) * env(t, .001, d * .5) * 3
    return body + air

def crackle(n, span, lo=1500, hi=4500):   # 얼음 잔금: 처음에 몰린 아주 짧은 딱딱이 (울리지 않음)
    out = np.zeros(int(SR * (span + .05)))
    for _ in range(n):
        at = span * rng.random() ** 2.2                        # 앞쪽에 몰리게
        d = rng.uniform(.002, .007)
        t = t_(d * 5)
        g = band(rng.standard_normal(len(t)), lo * rng.uniform(.8, 1.2), hi) * env(t, .0004, d)
        a = rng.uniform(.3, 1) * (1 - at / span) ** .7
        i = int(SR * at); out[i:i + len(g)] += a * g[:len(out) - i]
    return out

def chunks(n, start, end, k=(.55, .8), gain=(.35, .12)):   # 뒤이어 떨어지는 얼음 조각들
    out = np.zeros(int(SR * (end + .25)))
    ats = np.sort(rng.uniform(start, end, n))
    for j, at in enumerate(ats):
        src = load(f'toast{rng.choice([7, 8, 9, 10])}', rng.uniform(*k), 'highpass=f=280')
        s0 = int(rng.uniform(0, max(1, len(src) - SR * .2)))
        seg = src[s0:s0 + int(SR * rng.uniform(.05, .11))].copy()
        seg *= np.exp(-np.arange(len(seg)) / (SR * .025))
        seg /= np.abs(seg).max() + 1e-9
        a = gain[0] + (gain[1] - gain[0]) * j / max(1, n - 1)
        i = int(SR * at); out[i:i + len(seg)] += a * seg[:len(out) - i]
    return out

def finish(x, lp=8500, drive=1.35):
    x = onepole_lp(onepole_lp(x, lp), lp)                       # 위쪽 공기를 깎아 유리처럼 쨍하지 않게
    x = x / (np.abs(x).max() + 1e-9)
    return np.tanh(x * drive) / np.tanh(drive)                  # 살짝 눌러 두툼하게

def ice_break(seed, cracks=(2, 7), crunches=(4, 3, 5), dur=1.3, k=1.0):
    """얼음덩이가 깨짐: 쩍 두 번(뼈 깨짐을 늦춰 밑에 깔고) + 낮게 늦춘 와작 세 겹이 잇달아 갈라지고,
    깊은 쿵·땅울림 + 처음에 몰린 잔금 + 뒤이어 떨어지는 조각. dur이 짧으면 꼬리만 일찍 잦아들어요(앞부분은 같음)"""
    global rng
    rng = np.random.default_rng(seed)
    (d1, d2), (c1, c2, c3) = cracks, crunches
    short = dur < 1.2
    crack = fade_out(load(f'deep{d1}', .8 * k), .2, keep=.45)
    crack2 = fade_out(load(f'deep{d2}', .72 * k), .2, keep=.4)
    crunch = fade_out(load(f'cuc{c1}', .46 * k, 'highpass=f=200'), .25, keep=.5)
    crunch2 = fade_out(load(f'cuc{c2}', .52 * k, 'highpass=f=260'), .25, keep=.4)
    crunch3 = fade_out(load(f'cuc{c3}', .6 * k, 'highpass=f=400'), .2, keep=.25)
    rumble = fade_out(load('stone', .8, 'lowpass=f=1800'), .4, keep=.6)
    weight = fade_out(load('rock', .55, 'lowpass=f=2200'), .2, keep=.3)
    x = mix(1.0 * crack,
            .7 * pad(crack2, .045),
            .8 * pad(crunch, .008),
            .5 * pad(crunch2, .07),
            .38 * pad(crunch3, .16),
            .5 * rumble,
            .45 * weight,
            1.0 * thump(80 / k, 36, .16, 12),
            .3 * crackle(115, .3, 1800, 6500),
            chunks(8 if short else 10, .14, .7 if short else .9, k=(.5, .78), gain=(.4, .1)))
    x = finish(x, lp=7200 if short else 8500, drive=1.45)[:int(SR * dur)]   # 자주 나는 소리는 위쪽을 조금 더 깎아 귀가 덜 피곤하게
    if short: x = fade_out(x, .3)   # 한 번 맞는 소리는 무너지는 꼬리만 조금 일찍
    return x

rng = np.random.default_rng(1203)

if __name__ == '__main__':
    write('ice_crack1', ice_break(1311, (2, 7), (4, 3, 5), dur=1.0))
    write('ice_crack2', ice_break(1312, (2, 7), (4, 5, 3), dur=1.0, k=1.02))
    write('ice_crack3', ice_break(1313, (2, 8), (4, 6, 3), dur=1.0, k=.97))
    write('ice_shatter', ice_break(1303))
