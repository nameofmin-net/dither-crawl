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
    # 사막 (12/2): 낙타 울음(곰 으르렁을 조금 높여 목 떨림), 도적 기합
    'camel_bawl': ([('bear1', 1.18, 0, .8, 0, 1), ('snarl2', 1.25, .2, .9, .05, .35)], 'highpass=f=160,tremolo=f=23:d=0.5,lowpass=f=3800', 1.0),
    'bandit_hyah': ([('grunt2', 1.22, .3, .72, 0, 1), ('grunt1', 1.3, .12, .45, .03, .4)], 'highpass=f=220,equalizer=f=1600:t=q:w=1:g=3', .5),
    # 오우거 (12/2): 곰 으르렁·악마 목소리를 늦춰 크고 무거운 목, 주술사는 덜 늦춘 낄낄·속삭임
    'og_grunt1': ([('bear1', .72, 0, .7, 0, 1, 'lowpass=f=1800'), ('grunt2', .7, .1, .6, .02, .5)], 'highpass=f=60', .9),
    'og_grunt2': ([('grunt1', .66, .1, .55, 0, 1), ('bear2', .7, .2, .8, 0, .45, 'lowpass=f=1500')], 'highpass=f=60', .85),
    'og_roar': ([('deep_roar', .92, .1, 1.9, 0, 1), ('bear2', .78, 0, 1.2, .05, .7), ('snarl2', .72, .2, 1.2, .1, .35)], 'highpass=f=50,lowpass=f=3200', 1.9),
    'og_huff': ([('snarl3', .62, .05, .55, 0, 1, 'lowpass=f=1200'), ('grunt2', .6, .35, .7, .2, .6)], 'highpass=f=80,lowpass=f=2000', .95),
    'og_die': ([('dies', .62, .3, 2.6, 0, 1), ('bear1', .55, 0, 1.0, .2, .55)], 'highpass=f=50,lowpass=f=2800', 2.4),
    'og_choke': ([('grunt1', 1.0, .12, .32, 0, 1), ('grunt1', 1.05, .12, .3, .3, .9), ('grunt2', .95, .3, .55, .55, .85), ('snarl3', .8, .1, .5, .85, .7)], 'highpass=f=120,tremolo=f=14:d=0.6', 1.5),
    'sh_cackle': ([('grunt1', 1.3, .16, .32, 0, 1), ('grunt1', 1.4, .16, .32, .14, .9), ('grunt1', 1.5, .16, .32, .28, .85), ('grunt1', 1.35, .16, .34, .43, .8),
                   ('snarl3', 1.5, .15, .3, .02, .3, 'highpass=f=700')], 'highpass=f=180,equalizer=f=1800:t=q:w=1:g=3', .8),
    'sh_whisper': ([('ghost5', 1.25, .1, 1.0, 0, 1, 'highpass=f=900'), ('ghost5', 1.6, .3, .9, .1, .5, 'highpass=f=1500')], 'highpass=f=600,lowpass=f=6500,tremolo=f=9:d=0.4', .85),
    # 해적 (12/3): 사람 목소리는 악마 목소리를 조금만 높여 거친 뱃사람 기합·웃음, 물에 빠진 선원은 늦춘 망령 신음
    'pir_yell': ([('grunt2', 1.08, .3, .75, 0, 1), ('growl1', 1.15, 0, .5, .02, .3, 'highpass=f=300')], 'highpass=f=150,equalizer=f=1400:t=q:w=1:g=2', .55),
    'pir_laugh': ([('grunt1', 1.1, .16, .34, 0, 1), ('grunt1', 1.15, .16, .34, .17, .9), ('grunt1', 1.2, .16, .34, .34, .85), ('grunt1', 1.05, .16, .36, .52, .8)], 'highpass=f=140,equalizer=f=1500:t=q:w=1:g=2', .9),
    'pir_die': ([('dies', 1.3, .5, 1.4, 0, 1), ('grunt2', 1.1, .3, .7, 0, .4)], 'highpass=f=150', .85),
    'drown_groan': ([('ghost5', .78, 0, 1.4, 0, 1), ('ghost1', .85, .4, 1.3, .2, .5)], 'lowpass=f=2600,aecho=0.7:0.5:70:0.3', 1.3),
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
def _grains(r, n, rate, sharp=60):   # 모래알: 드문드문 짧은 딸깍
    c = np.zeros(n); k = int(n / B.SR * rate); idx = r.choice(n, k, replace=False); c[idx] = r.uniform(.3, 1.6, k) * r.choice([-1, 1], k)
    return np.convolve(c, np.exp(-np.arange(sharp) / (sharp / 5)), 'same')
def _leaky(x, a):   # 한 극 저역 통과 (a 클수록 낮게)
    y = np.zeros(len(x)); v = 0.0
    for i in range(len(x)): v = a * v + (1 - a) * x[i]; y[i] = v
    return y
def _sand(t):   # 모래가 쏴: 거친 쉬익 + 모래알
    r = np.random.default_rng(11); n = r.standard_normal(len(t)); env = np.minimum(1, t / .025) * np.exp(-t / .3)
    return (n * .6 + _grains(r, len(t), 900)) * env
def _pour(t):   # 모래가 흘러내림: 부풀었다 잦아드는 쏴아 + 알갱이
    r = np.random.default_rng(12); n = r.standard_normal(len(t)); u = t / t[-1]
    env = np.sin(np.pi * np.clip(u, 0, 1)) ** .7 * (1 + .25 * np.sin(2 * np.pi * 3.1 * t))
    return (n * .5 + _grains(r, len(t), 1400)) * env
def _hiss(t):   # 뱀 쉬익: 높은 숨 + 혀 떨림
    r = np.random.default_rng(13); n = r.standard_normal(len(t)); env = np.minimum(1, t / .06) * np.clip((.85 - t) / .35, 0, 1)
    return n * env * (1 + .35 * np.sin(2 * np.pi * 31 * t))
def _moan(t):   # 고래 노래: 낮게 올라갔다 길게 내려오는 울음, 배음·숨
    u = t / t[-1]; f = 78 + 72 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) ** 1.5 - 18 * u
    f = f * (1 + .012 * np.sin(2 * np.pi * 4.2 * t)); ph = 2 * np.pi * np.cumsum(f) / B.SR
    v = sum(np.sin(ph * h + h * .7) * (.9 ** h) / h ** .6 for h in range(1, 9))
    r = np.random.default_rng(14); env = np.minimum(1, t / .35) * np.clip((t[-1] - t) / .6, 0, 1)
    return (v + _leaky(r.standard_normal(len(t)), .96) * 1.5) * env
def _blowhole(t):   # 숨구멍 분수: 쿵 + 터져 나오는 모래 바람
    r = np.random.default_rng(15); n = r.standard_normal(len(t))
    thump = np.sin(2 * np.pi * np.cumsum(48 + 40 * np.exp(-t / .06)) / B.SR) * np.exp(-t / .16)
    gush = (_leaky(n, .7) * 2.5 + n * .35) * np.minimum(1, t / .03) * np.exp(-t / .42)
    return thump * 1.2 + gush + _grains(r, len(t), 500) * np.exp(-t / .5) * .7
def _inhale(t):   # 들이쉼: 점점 세지고 밝아지는 바람
    r = np.random.default_rng(16); n = r.standard_normal(len(t)); u = np.clip(t / 1.55, 0, 1)
    low = _leaky(n, .93) * 4; env = u ** 1.6 * np.clip((1.75 - t) / .2, 0, 1)
    return (low * (1 - u * .6) + n * .25 * u) * env
def _chant(t):   # 목 울림 읊조림: 낮은 목소리(82Hz)의 모음이 아→오→아로 바뀌고, 숨 섞임
    f = 82 * (1 + .01 * np.sin(2 * np.pi * 5 * t)); ph = 2 * np.pi * np.cumsum(f) / B.SR; u = t / t[-1]
    F1 = 700 - 300 * np.sin(np.pi * u) ** 2; F2 = 1150 - 350 * np.sin(np.pi * u) ** 2
    v = sum(np.sin(ph * h) / h ** .5 * (np.exp(-((h * 82 - F1) / 140) ** 2) + .6 * np.exp(-((h * 82 - F2) / 180) ** 2) + .15) for h in range(1, 30))
    r = np.random.default_rng(21); env = np.minimum(1, t / .2) * np.clip((t[-1] - t) / .35, 0, 1) * (1 + .3 * np.sin(2 * np.pi * 2.3 * t))
    return (v + _leaky(r.standard_normal(len(t)), .8) * .4) * env
def _clicks(t, rate, freqs, dec, seed, groups=None):   # 딸깍 무리: 짧은 충격을 공명음(freqs)으로 울림
    r = np.random.default_rng(seed); n = len(t); c = np.zeros(n)
    times = r.uniform(0, t[-1] * .85, int(t[-1] * rate)) if groups is None else np.concatenate([g + r.uniform(0, .09, 4) for g in groups])
    for tt in times: i = int(tt * B.SR); c[i:i + 1] += r.uniform(.5, 1.2) * r.choice([-1, 1])
    k = np.arange(int(B.SR * dec * 5)) / B.SR; ker = sum(np.sin(2 * np.pi * f * k + r.uniform(0, 6)) for f in freqs) * np.exp(-k / dec)
    return np.convolve(c, ker)[:n]
def _bones(t): return _clicks(t, 38, [1450, 2300, 3100], .012, 22) + np.random.default_rng(23).standard_normal(len(t)) * .02
def _chain(t): return _clicks(t, 0, [2350, 3720, 5150, 6900], .045, 24, groups=[0, .12, .2, .33, .41, .5]) * np.minimum(1, (t[-1] - t) / .15).clip(0, 1)
def _pistol(t):   # 수발총: 날카로운 탕 + 짧은 쿵 + 화약 꼬리
    r = np.random.default_rng(31); n = r.standard_normal(len(t))
    boom = np.sin(2 * np.pi * np.cumsum(85 + 260 * np.exp(-t / .008)) / B.SR) * np.exp(-t / .07)
    return n * np.exp(-t / .0035) * 2.2 + boom * 1.1 + _leaky(n, .9) * 3 * np.exp(-t / .22) * np.minimum(1, t / .004)
def _cannon(t):   # 대포: 아주 낮은 쿵, 터지는 소리, 길게 울리는 우르릉
    r = np.random.default_rng(32); n = r.standard_normal(len(t))
    boom = np.sin(2 * np.pi * np.cumsum(38 + 130 * np.exp(-t / .03)) / B.SR) * np.exp(-t / .38)
    return boom * 1.6 + n * np.exp(-t / .012) * 1.2 + _leaky(n, .985) * 9 * np.exp(-t / .9) * np.minimum(1, t / .01)
def _whistle(t):   # 날아오는 포탄: 높은 휘파람이 내려앉아요
    u = t / t[-1]; f = (1900 - 1150 * u ** 1.2) * (1 + .008 * np.sin(2 * np.pi * 7 * t)); ph = 2 * np.pi * np.cumsum(f) / B.SR
    r = np.random.default_rng(33); env = np.minimum(1, t / .25) * np.clip((t[-1] - t) / .08, 0, 1) * (.4 + .6 * u)
    return (np.sin(ph) + .25 * np.sin(ph * 2.01) + r.standard_normal(len(t)) * .08) * env
def _creak(t):   # 삐걱: 나무가 비비며 끊어 끊어 미끄러져요
    u = t / t[-1]; rate = 38 + 55 * np.sin(np.pi * u); ph = np.cumsum(rate) / B.SR; c = np.zeros(len(t)); c[1:][np.diff(np.floor(ph)) > 0] = 1
    r = np.random.default_rng(34); c *= r.uniform(.5, 1.2, len(t))
    k = np.arange(int(B.SR * .05)) / B.SR; ker = sum(np.sin(2 * np.pi * f * k) * g for f, g in [(380, 1), (910, .6), (1620, .35)]) * np.exp(-k / .012)
    return np.convolve(c, ker)[:len(t)] * np.sin(np.pi * np.clip(u, 0, 1)) ** .5
def _parrot(t):   # 앵무새 꽥꽥: 거친 높은 소리 두 마디
    out = np.zeros(len(t)); r = np.random.default_rng(35)
    for t0, d, f0 in [(0, .16, 1250), (.2, .22, 1450)]:
        m = (t >= t0) & (t < t0 + d); tt = t[m] - t0; u = tt / d
        f = f0 * (1 + .35 * np.sin(np.pi * u)) ; ph = 2 * np.pi * np.cumsum(f) / B.SR
        car = np.sin(ph + 2.6 * np.sin(ph * 1.5)); env = np.sin(np.pi * u) ** .6
        out[m] += (np.tanh(car * 2.5) + r.standard_normal(m.sum()) * .25) * env
    return out
def _splash(t):   # 물 튀김: 쏴 + 뽀글
    r = np.random.default_rng(36); n = r.standard_normal(len(t)); out = (n - _leaky(n, .6)) * np.exp(-t / .14) * np.minimum(1, t / .006) * 1.4 + _leaky(n, .8) * 2 * np.exp(-t / .3)
    for k in range(9):
        t0 = r.uniform(.03, .55); d = r.uniform(.03, .07); m = (t >= t0) & (t < t0 + d); tt = t[m] - t0
        out[m] += np.sin(2 * np.pi * np.cumsum(r.uniform(380, 700) * (1 + tt / d * 1.4)) / B.SR) * np.exp(-tt / (d * .35)) * r.uniform(.2, .45)
    return out
def _hawk(t):   # 정령 매 울음 (12/4): 키-이이야 — 높게 터졌다가 쉰 소리로 길게 내려앉는 매 울음, 끝에 짧은 메아리 한 마디
    out = np.zeros(len(t)); r = np.random.default_rng(41)
    for t0, d, f0, f1, g in [(0, .78, 3350, 2050, 1), (.86, .3, 2900, 2200, .35)]:
        m = (t >= t0) & (t < t0 + d); tt = t[m] - t0; u = tt / d
        f = (f1 + (f0 - f1) * (1 - u) ** 1.6) * (1 + .012 * np.sin(2 * np.pi * 31 * tt)) * (1 + .05 * np.exp(-tt / .03))
        ph = 2 * np.pi * np.cumsum(f) / B.SR; rough = 1 + .35 * np.sin(2 * np.pi * 63 * tt + r.uniform(0, 6))
        car = np.sin(ph + 1.4 * u * np.sin(ph * .5)) * rough + .45 * np.sin(ph * 2.003) + .18 * np.sin(ph * 3.01)
        n = r.standard_normal(m.sum()); env = np.minimum(1, tt / .018) * (1 - u) ** .7 * (.75 + .25 * np.cos(np.pi * u))
        out[m] += (np.tanh(car * 1.8) + (n - _leaky(n, .5)) * (.18 + .35 * u)) * env * g
    return out
SYN = {
    'fuse': (_fuse, 'highpass=f=2200,lowpass=f=9000', 1.2),
    'war_drum': (_drum, 'lowpass=f=3500', .7),
    'war_horn': (_horn, 'lowpass=f=2600,aecho=0.8:0.6:90|210:0.3|0.18', 1.9),
    'sand_shh': (_sand, 'highpass=f=700,lowpass=f=7500', .75),
    'sand_slide': (_pour, 'highpass=f=350,lowpass=f=6000', 1.4),
    'snake_hiss': (_hiss, 'highpass=f=2800,lowpass=f=11000', .9),
    'whale_moan': (_moan, 'lowpass=f=2200,aecho=0.8:0.7:130|290:0.35|0.2', 2.6),
    'whale_spout': (_blowhole, 'lowpass=f=5200', 1.1),
    'whale_suck': (_inhale, 'highpass=f=120,lowpass=f=6500', 1.8),
    'sh_chant': (_chant, 'lowpass=f=3000,aecho=0.8:0.5:60|140:0.3|0.2', 1.6),
    'bone_rattle': (_bones, 'highpass=f=600,lowpass=f=8000', .6),
    'chain_rattle': (_chain, 'highpass=f=900', .7),
    'pistol': (_pistol, 'lowpass=f=9500,aecho=0.8:0.45:55|120:0.28|0.14', .7),
    'cannon': (_cannon, 'lowpass=f=4200,aecho=0.8:0.6:170|400:0.34|0.2', 2.1),
    'cball_whistle': (_whistle, 'highpass=f=500,lowpass=f=5000', .95),
    'wood_creak': (_creak, 'highpass=f=200,lowpass=f=3500', .9),
    'parrot': (_parrot, 'highpass=f=600,lowpass=f=7000', .5),
    'splash': (_splash, 'highpass=f=120,lowpass=f=8000', .9),
    'hawk_cry': (_hawk, 'highpass=f=900,lowpass=f=8500,aecho=0.8:0.5:140|300:0.25|0.12', 1.45),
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
