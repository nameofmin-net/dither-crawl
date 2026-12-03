#!/usr/bin/env python3
"""Suno로 만든 곡을 게임 배경음악 루프로 다듬기 (12/3): audio/music/{이름}.mp3

    python3 tools/bgm/loop.py 원곡.mp3 이름 [--beats 분석.json] [--start 초] [--end 초] [--xf 초] [--kbps 112]

- 앞 인트로·뒤 페이드아웃을 잘라 내고, 마디 첫 박(downbeat)에서 시작해 마디 첫 박에서 끝나게 자름.
  --beats: Suno audio-analysis 결과(JSON, beats[].time·bar_position). 없으면 --start·--end를 그대로 씀.
- 끝 점은 시작 점과 소리가 가장 닮은 마디 첫 박을 고름(2초 창 스펙트럼 비교), 그 뒤 --xf초를 앞머리에 겹쳐(crossfade)
  게임의 AudioBufferSourceNode.loop가 이음매 없이 돌게 함.
- −16 LUFS(지금 음악과 같음)·봉우리 −1 dBFS, 44.1 kHz 스테레오 mp3.
"""
import argparse, json, os, subprocess, tempfile
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def load(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).copy()

def spec(x, t, win=2.0):
    a = int(t * SR); seg = x[a:a + int(win * SR)].mean(1)
    if len(seg) < int(win * SR): return None
    frames = seg[:len(seg) // 2048 * 2048].reshape(-1, 2048) * np.hanning(2048)
    m = np.log1p(np.abs(np.fft.rfft(frames, axis=1))[:, 2:400])
    return (m - m.mean()) / (m.std() + 1e-9)

def rms_db(x, t, win=1.0):
    a = int(t * SR); seg = x[a:a + int(win * SR)]
    return 20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9) if len(seg) else -120

def pick(x, beats, start, end, xf, min_len):
    dur = len(x) / SR
    downs = [b['time'] for b in beats if b.get('bar_position') == 1] if beats else []
    if start is None:
        loud = max(rms_db(x, t) for t in np.arange(0, dur - 1, 1))
        # 인트로: 곡 전체 크기보다 12 dB 넘게 작은 앞부분은 건너뜀, 그 뒤 첫 마디 첫 박
        t0 = next((t for t in np.arange(0, dur, .25) if rms_db(x, t) > loud - 12), 0)
        start = next((d for d in downs if d >= t0 - .05), t0)
    if end is None:
        # 끝: 페이드아웃 전(뒤에서 크기가 6 dB 넘게 떨어지기 전)까지 + 겹칠 여유 xf
        loud = np.median([rms_db(x, t) for t in np.arange(start, dur - 1, 1)])
        tail = dur
        for t in np.arange(dur - 1, start, -.25):
            if rms_db(x, t) > loud - 6: tail = t + 1; break
        cands = [d for d in downs if start + min_len <= d <= tail - xf - .05] or [tail - xf - .05]
        s0 = spec(x, start)
        best = max(cands, key=lambda d: -1e9 if spec(x, d) is None else float((s0 * spec(x, d)).mean()) + d / 1e3)
        end = best
    return start, end

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('name')
    ap.add_argument('--beats'); ap.add_argument('--start', type=float); ap.add_argument('--end', type=float)
    ap.add_argument('--xf', type=float, default=1.5); ap.add_argument('--min', type=float, default=45)
    ap.add_argument('--kbps', type=int, default=112); ap.add_argument('--lufs', type=float, default=-16)
    a = ap.parse_args()
    x = load(a.src)
    beats = json.load(open(a.beats)).get('beats', []) if a.beats else []
    s, e = pick(x, beats, a.start, a.end, a.xf, a.min)
    S, E, X = int(s * SR), int(e * SR), int(a.xf * SR)
    body = x[S:E].copy()
    tail = x[E:E + X]
    X = min(X, len(tail))
    ramp = np.sin(np.linspace(0, np.pi / 2, X)) ** 2       # 같은 크기 겹치기(equal power에 가까운 sin²)
    body[:X] = body[:X] * ramp[:, None] + tail[:X] * (1 - ramp)[:, None]
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.f32')
        body.astype('<f4').tofile(w)
        fmt = ['-f', 'f32le', '-ar', str(SR), '-ac', '2']
        m = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *fmt, '-i', w, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in m.splitlines() if l.strip().startswith('I:')][-1].split()[1])
        g = a.lufs - I
        out = os.path.join(ROOT, 'audio', 'music', a.name + '.mp3')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *fmt, '-i', w,
                        '-af', f'volume={g}dB,alimiter=limit=0.89:attack=2:release=50:level=false',
                        '-b:a', f'{a.kbps}k', out], check=True)
    print(f'{a.name}: {s:.2f}s → {e:.2f}s (loop {e - s:.1f}s, xf {a.xf}s), {I:.1f} LUFS → {a.lufs} ({g:+.1f} dB), {os.path.getsize(out) // 1024} KB')

if __name__ == '__main__':
    main()
