#!/usr/bin/env python3
"""새 던전 몹 소리 (dungeon.js DN.SFX가 겹쳐 쓰는 재료). bossvox.py의 CC0 벌레 소리(Insect Sounds, OpenGameArt)를
빠르게/느리게 바꾸고 겹쳐 -20 LUFS mp3로. 사용: python3 tools/dnsfx.py [내려받을 폴더]"""
import os, sys, subprocess, tempfile, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bossvox as B

# 이름: ([(재료, 빠르기 k, 시작, 끝, 놓을 때, 크기[, 필터])], 전체 필터, 길이)
SFX = {
    'insect_tick': ([('insect1', 1.5, 0, .25, 0, 1, 'highpass=f=900'), ('insect4', 1.8, 0, .2, .07, .6, 'highpass=f=900')], 'equalizer=f=4000:t=q:w=1:g=3', .4),   # 다리가 바닥을 긁는 딸깍
    'insect_hiss': ([('insect3', .82, 0, .44, 0, 1), ('insect5', 1.2, 0, .45, .05, .5, 'highpass=f=1500')], 'highpass=f=300', .65),                 # 쉿 하는 위협
    'insect_die': ([('insect0', .72, 0, .77, 0, 1), ('insect2', 1.3, 0, .5, .12, .45)], 'lowpass=f=6000', 1.1),                                         # 오그라드는 비명
    # 고블린 (12/2): 악마 목소리(Demon Voice)·망령 비명을 빠르게(높고 작게) — 깩깩, 낄낄, 꽥
    'gd_yap1': ([('grunt1', 1.75, .1, .5, 0, 1), ('snarl3', 1.95, .12, .42, .03, .45, 'highpass=f=500')], 'highpass=f=250,equalizer=f=2500:t=q:w=1:g=3', .32),
    'gd_yap2': ([('grunt2', 1.85, .35, .7, 0, 1), ('snarl3', 2.1, .14, .38, .02, .4, 'highpass=f=500')], 'highpass=f=250,equalizer=f=2500:t=q:w=1:g=3', .3),
    'gd_cackle': ([('grunt1', 2.0, .16, .3, 0, 1), ('grunt1', 2.15, .16, .3, .12, .9), ('grunt1', 2.3, .16, .3, .24, .85), ('grunt1', 2.05, .16, .32, .37, .8),
                    ('snarl3', 2.4, .15, .3, .02, .3, 'highpass=f=900'), ('snarl3', 2.6, .15, .3, .26, .25, 'highpass=f=900')], 'highpass=f=280,equalizer=f=2200:t=q:w=1:g=4', .62),
    'gd_yelp': ([('wraith', 1.55, 0, .38, 0, 1), ('snarl3', 2.3, .12, .4, .01, .5, 'highpass=f=600')], 'highpass=f=350', .34),
    'gd_die': ([('dies', 1.8, .65, 1.25, 0, 1), ('wraith', 1.3, 0, .6, .06, .6)], 'highpass=f=250,lowpass=f=7000', .62),
    'boar_snort': ([('snarl3', .78, .1, .45, 0, 1, 'lowpass=f=2200'), ('grunt2', .82, .38, .7, .05, .6, 'lowpass=f=1800')], 'highpass=f=60', .55),
    'boar_squeal': ([('wraith', 1.05, 0, .7, 0, 1), ('snarl2', 1.3, .25, .95, .04, .45)], 'highpass=f=200', .8),
}

# 합성 소리: 이름: (만드는 함수(t 배열) → 파형, 전체 필터, 길이)
def _fuse(t):   # 심지가 타는 지지직: 거친 쉬익 + 띄엄띄엄 탁탁
    r = np.random.default_rng(7); n = r.standard_normal(len(t)) * (.55 + .45 * np.sin(t * 2 * np.pi * 9) ** 2)
    c = np.zeros(len(t)); idx = r.choice(len(t), int(len(t) / B.SR * 40), replace=False); c[idx] = r.uniform(.6, 2.2, len(idx)) * r.choice([-1, 1], len(idx))
    c = np.convolve(c, np.exp(-np.arange(120) / 18), 'same'); return (n * .5 + c) * np.minimum(1, t / .05)
def _drum(t):   # 가죽 북: 내려가는 낮은 쿵 + 가죽 때리는 소리
    f = 52 + 70 * np.exp(-t / .05); ph = 2 * np.pi * np.cumsum(f) / B.SR
    r = np.random.default_rng(3); n = r.standard_normal(len(t))
    return np.sin(ph) * np.exp(-t / .2) + .35 * np.sin(ph * 2.02) * np.exp(-t / .09) + .5 * n * np.exp(-t / .025)
def _horn(t):   # 뿔나팔: 낮은 음 짧게 → 높은 음 길게, 떨림, 숨소리
    f = np.where(t < .42, 146, 196) * (1 + .012 * np.sin(2 * np.pi * 5.3 * t)) * np.where(t < .42, 1 - .06 * np.exp(-t / .05), 1 - .07 * np.exp(-(t - .42) / .06))
    ph = 2 * np.pi * np.cumsum(f) / B.SR; saw = sum(np.sin(ph * h) / h ** 1.15 for h in range(1, 14))
    env = np.minimum(1, t / .07) * np.where((t > .36) & (t < .46), .45, 1) * np.minimum(1, (1.55 - t) / .3).clip(0, 1)
    r = np.random.default_rng(5); return saw * env + r.standard_normal(len(t)) * .05 * env
SYN = {
    'fuse': (_fuse, 'highpass=f=2200,lowpass=f=9000', 1.2),
    'war_drum': (_drum, 'lowpass=f=3500', .7),
    'war_horn': (_horn, 'lowpass=f=2600,aecho=0.8:0.6:90|210:0.3|0.18', 1.9),
}

def build(name):
    if name in SYN:
        fn, post, dur = SYN[name]; mix = np.zeros(int(B.SR * (dur + 1))); t = np.arange(int(B.SR * dur)) / B.SR; mix[:len(t)] = fn(t)
    else:
        layers, post, dur = SFX[name]
        mix = np.zeros(int(B.SR * (dur + 1)))
        for src, k, t0, t1, off, g, *ex in layers:
            x = B.layer(src, k, t0, t1, *ex); x = x / (np.max(np.abs(x)) + 1e-9) * g
            i = int(off * B.SR); n = min(len(x), len(mix) - i); mix[i:i + n] += x[:n]
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav'); w2 = os.path.join(d, 'b.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(B.SR)
            f.writeframes((np.clip(mix / (np.max(np.abs(mix)) + 1e-9) * .8, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-af', f'{post},atrim=0:{dur},afade=t=out:st={max(0, dur - .12):.2f}:d=0.12', w2], check=True)
        m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', w2, '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1]); gdb = -20 - I
        out = os.path.join(B.OUT, name + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w2, '-af', f'volume={gdb}dB,alimiter=limit=0.89:attack=1:release=20', '-ac', '1', '-b:a', '64k', out], check=True)
        print(f'{name}: {I:.1f} LUFS -> -20, {os.path.getsize(out) // 1024} KB')

if __name__ == '__main__':
    only = os.environ.get('ONLY')
    for n in list(SFX) + list(SYN):
        if only and n not in only.split(','): continue
        build(n)
