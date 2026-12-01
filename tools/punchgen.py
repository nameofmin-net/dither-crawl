"""격투 타격음 합성 (12/1, Dither Crawl 자체 제작 · CC0).
numpy로 파형을 만들고 ffmpeg로 -16 LUFS·모노 96 kbps mp3로 바꿔 audio/sfx에 씁니다.
  python3 tools/punchgen.py
fpunch1~3  가벼운 주먹 '팍'   : 짧은 딱 소리 + 살 부딪는 중음 + 짧은 쿵
fpunch_h1·2 묵직한 주먹 '퍽'  : 깊은 쿵 + 거친 중음 덩어리 + 살짝 찌그러뜨림
fsmash     마무리 한 방 '콰앙' : 날카로운 깨짐 + 아주 낮은 쿵 + 터지는 바람 + 짧은 울림
fdash      파고들기 '슉'       : 위로 쓸려 올라가는 바람 + 옷자락
fkick      발차기 적중 '퍽'    : 넓고 둔한 쿵
"""
import os, subprocess, tempfile, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(1201)
OUT = os.path.join(os.path.dirname(__file__), '..', 'audio', 'sfx')

def t_(dur): return np.arange(int(SR * dur)) / SR

def env(t, a, d):   # 빠른 어택 + 지수 감쇠
    return np.clip(t / max(a, 1e-4), 0, 1) * np.exp(-np.maximum(t - a, 0) / d)

def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y

def band(x, lo, hi): return onepole_lp(x, hi) - onepole_lp(x, lo)

def sweep_sine(t, f0, f1, k=18):   # 위에서 아래로 떨어지는 쿵
    f = f1 + (f0 - f1) * np.exp(-t * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

def pad(x, pre=0.0, total=None):
    x = np.concatenate([np.zeros(int(SR * pre)), x])
    if total: x = np.concatenate([x, np.zeros(max(0, int(SR * total) - len(x)))])
    return x

def mix(*parts):
    n = max(len(p) for p in parts); out = np.zeros(n)
    for p in parts: out[:len(p)] += p
    return out

def punch_light(seed, pitch=1.0):
    r = np.random.default_rng(seed); t = t_(.22)
    click = band(r.standard_normal(len(t)), 2500, 7000) * env(t, .0005, .004) * 1.2
    body = band(r.standard_normal(len(t)), 400 * pitch, 1800 * pitch) * env(t, .001, .035) * 1.6
    thump = sweep_sine(t, 180 * pitch, 70 * pitch, 30) * env(t, .002, .05) * .9
    return mix(click, body, thump)

def punch_heavy(seed, pitch=1.0):
    r = np.random.default_rng(seed); t = t_(.42)
    click = band(r.standard_normal(len(t)), 2000, 6500) * env(t, .0005, .006) * 1.1
    crunch = band(r.standard_normal(len(t)), 250 * pitch, 1400 * pitch) * env(t, .001, .035) * 2.0
    thump = sweep_sine(t, 140 * pitch, 45 * pitch, 16) * env(t, .002, .075) * 1.3
    x = mix(click, crunch, thump)
    return np.tanh(x * 1.2) / np.tanh(1.2)

def smash():
    t = t_(.9)
    crack = band(rng.standard_normal(len(t)), 3000, 9000) * env(t, .0003, .008) * 1.4
    snap = band(rng.standard_normal(len(t)), 600, 3000) * env(t, .0008, .03) * 1.4
    thump = sweep_sine(t, 120, 32, 11) * env(t, .002, .1) * 1.5
    boom = onepole_lp(rng.standard_normal(len(t)), 380) * env(t, .004, .075) * 3.0
    tail = band(rng.standard_normal(len(t)), 200, 1200) * env(t, .02, .09) * .2
    x = mix(crack, snap, thump, boom, tail)
    return np.tanh(x * 1.4) / np.tanh(1.4)

def dash():
    t = t_(.26); u = t / t[-1]
    n = rng.standard_normal(len(t)); y = np.zeros_like(n)
    for lo, hi, w in [(500, 1400, .8), (1200, 3200, 1.0), (2600, 6000, .7)]:   # 대역 셋을 시간차로 켜서 위로 쓸려 올라가는 바람
        c = (lo + hi) / 2; k = np.exp(-((u - (c - 500) / 5500 * .7 - .1) ** 2) / .02)
        y += band(n, lo, hi) * k * w
    shape = np.sin(np.pi * np.clip(u / .85, 0, 1)) ** 1.5
    cloth = band(rng.standard_normal(len(t)), 150, 900) * env(t, .01, .05) * .5
    return mix(y * shape * 1.8, cloth)

def kick_hit():
    t = t_(.4)
    slap = band(rng.standard_normal(len(t)), 500, 2600) * env(t, .001, .025) * 1.5
    thump = sweep_sine(t, 120, 50, 12) * env(t, .002, .085) * 1.4
    boom = onepole_lp(rng.standard_normal(len(t)), 300) * env(t, .003, .05) * 1.8
    x = mix(slap, thump, boom)
    return np.tanh(x * 1.2) / np.tanh(1.2)

def write(name, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * .89
    fade = int(SR * .01); x[-fade:] *= np.linspace(1, 0, fade)
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype('<i2').tobytes())
        # 짧은 소리는 loudnorm 한 번에 맞추기 어려워서 ebur128로 재고 그만큼 올리거나 내려요 (봉우리는 -1 dBFS로 제한)
        m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', w, '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1])
        g = -16 - I
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', w, '-af', f'volume={g}dB,alimiter=limit=0.89:attack=1:release=20',
                        '-ac', '1', '-b:a', '96k', os.path.join(OUT, name + '.mp3')], check=True)
        print(name, f'{I:.1f} LUFS -> -16 ({g:+.1f} dB)')

if __name__ == '__main__':
    write('fpunch1', punch_light(11, 1.0))
    write('fpunch2', punch_light(12, 1.12))
    write('fpunch3', punch_light(13, .9))
    write('fpunch_h1', punch_heavy(21, 1.0))
    write('fpunch_h2', punch_heavy(22, .88))
    write('fsmash', smash())
    write('fdash', dash())
    write('fkick', kick_hit())
