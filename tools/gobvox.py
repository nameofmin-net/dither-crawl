#!/usr/bin/env python3
"""보물 고블린 목소리 (12/2): 낄낄 웃음·깩(맞음) 둘·깜짝 비명·쓰러짐 = audio/sfx/gob_{laugh,squeak1,squeak2,shriek,die}.mp3

재료·자르기·겹치기는 tools/bossvox.py와 같아요(OpenGameArt CC0 악마 목소리 사본을 내려받음).
보스와 반대로 빠르고 높게(k > 1) 돌려 작고 약삭빠른 놈의 목소리로, 웃음은 짧은 기합을 잘게 잘라 음을 올리며 되풀이해요.
    python3 tools/gobvox.py [재료 둘 곳, 기본 /tmp/bossvox-src]
"""
import os, sys, subprocess, tempfile, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bossvox as B

B.FILES['grunt3'] = (8, B.DL + 'DL DEMON FIGHT GRUNT 3.wav')
SR = B.SR

# 한 겹: (재료, 빠르기 k, 시작, 끝, 놓을 때(초), 크기[, 이 겹만의 필터])
KEK = [('grunt1', 2.2 + i * .1, .15, .34, i * .105, 1 - i * .12) for i in range(5)]   # 켁켁켁켁: 음이 조금씩 올라가요
GOB = {
    'gob_laugh': (KEK + [('snarl3', 2.0, .05, .5, .5, .4)], 'aecho=0.8:0.5:40:0.25,highpass=f=180', 1.0),
    'gob_squeak1': ([('grunt1', 2.2, .12, .5, 0, 1)], 'highpass=f=200', .4),
    'gob_squeak2': ([('grunt2', 2.1, .3, .77, 0, 1)], 'highpass=f=200', .42),
    'gob_shriek': ([('snarl3', 1.9, .02, .6, 0, 1), ('snarl2', 2.3, .12, .8, .04, .5)], 'highpass=f=220', .6),
    'gob_die': ([('snarl3', 2.0, .02, .45, 0, .7), ('dies', 1.7, 1.5, 3.3, .12, 1), ('grunt2', 1.8, .35, .77, .95, .45)], 'aecho=0.8:0.5:60:0.2,highpass=f=150', 1.6),
}

def build(name):
    layers, post, dur = GOB[name]
    mix = np.zeros(int(SR * (dur + 2)))
    for src, k, t0, t1, off, g, *ex in layers:
        x = B.layer(src, k, t0, t1, *ex); x = x / (np.max(np.abs(x)) + 1e-9) * g
        i = int(off * SR); n = min(len(x), len(mix) - i); mix[i:i + n] += x[:n]
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav'); w2 = os.path.join(d, 'b.wav')
        with wave.open(w, 'wb') as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
            f.writeframes((np.clip(mix / (np.max(np.abs(mix)) + 1e-9) * .8, -1, 1) * 32767).astype('<i2').tobytes())
        fade = min(.25, dur / 3)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-af', f'{post},atrim=0:{dur},afade=t=out:st={dur - fade:.2f}:d={fade:.2f}', w2], check=True)
        m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', w2, '-af', 'apad=pad_dur=0.5,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1]); g = -16 - I
        out = os.path.join(B.OUT, name + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w2, '-af', f'volume={g}dB,alimiter=limit=0.89:attack=1:release=20', '-ac', '1', '-b:a', '80k', out], check=True)
        print(f'{name}: {I:.1f} LUFS -> -16, {os.path.getsize(out) // 1024} KB')

if __name__ == '__main__':
    only = os.environ.get('ONLY')
    for name in GOB:
        if not only or name in only.split(','): build(name)
