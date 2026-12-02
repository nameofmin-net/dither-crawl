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
}

def build(name):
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
    for n in SFX: build(n)
