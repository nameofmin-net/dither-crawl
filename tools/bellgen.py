"""격투가(천수) 종소리 합성 (12/2, Dither Crawl 자체 제작 · CC0).
numpy로 파형을 만들고 punchgen.write로 -16 LUFS·모노 96 kbps mp3를 audio/sfx에 씁니다.
  python3 tools/bellgen.py
fbell    큰 범종 '데엥—'  : 당목이 치는 둔한 쿵 + 낮은 울림 두 줄이 어긋나 우는 맥놀이 + 위로 갈수록 빨리 사라지는 배음
fbell_s  작은 싱잉볼 '딩'  : 맑은 쇳소리 + 살짝 어긋난 두 줄의 떨림, 짧게
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from punchgen import SR, t_, env, onepole_lp, band, mix, write

rng = np.random.default_rng(1202)

def partials(t, P):
    out = np.zeros(len(t))
    for f, a, d in P: out += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / d)
    return out

def temple_bell():
    t = t_(4.2)
    f0 = 74.0
    P = [(f0, 1.0, 3.2), (f0 + .55, .85, 3.0),            # 낮은 울림 두 줄 → 맥놀이 (약 0.55번/초)
         (f0 * 2.02, .55, 2.2), (f0 * 2.02 + .9, .4, 2.0),
         (f0 * 2.41, .38, 1.5), (f0 * 3.03, .3, 1.1), (f0 * 4.07, .22, .7),
         (f0 * 5.2, .14, .45), (f0 * 6.6, .1, .3), (f0 * 8.3, .07, .2)]
    ring = partials(t, P) * np.clip(t / .006, 0, 1)
    strike = onepole_lp(rng.standard_normal(len(t)), 260) * env(t, .002, .05) * 2.6   # 나무 당목이 치는 둔한 쿵
    knock = band(rng.standard_normal(len(t)), 300, 1500) * env(t, .001, .02) * .8
    x = mix(ring * .9, strike, knock)
    return np.tanh(x * 1.1) / np.tanh(1.1)

def singing_bowl():
    t = t_(1.8)
    f0 = 540.0
    P = [(f0, 1.0, .9), (f0 + 2.2, .7, .85), (f0 * 2.76, .45, .45), (f0 * 2.76 + 3, .3, .4), (f0 * 5.3, .2, .18)]
    ring = partials(t, P) * np.clip(t / .002, 0, 1)
    tick = band(rng.standard_normal(len(t)), 2500, 8000) * env(t, .0004, .006) * .6
    return mix(ring, tick)

if __name__ == '__main__':
    write('fbell', temple_bell())
    write('fbell_s', singing_bowl())
