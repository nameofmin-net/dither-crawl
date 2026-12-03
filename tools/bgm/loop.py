#!/usr/bin/env python3
"""Suno로 만든 곡을 게임 배경음악 루프로 다듬기 (12/3): audio/music/{이름}.mp3 + 루프 시작 초

    pip install librosa   # 박자 찾기에만 씀
    python3 tools/bgm/loop.py 원곡.mp3 이름 [--intro 초] [--start 초] [--end 초] [--xf 2] [--min 50] [--kbps 112]

곡 하나를 '인트로 → 본문 되풀이'로 만들어요.
- 맨 앞 무음은 자르고, 인트로는 남겨 둬요(처음 한 번만 들림). 본문 시작 s는 --intro(대략 인트로 길이) 뒤 첫 박.
- 끝 e는 페이드아웃 전 박 가운데 '바로 앞 4초'가 s 바로 앞 4초와 가장 닮은 박(크로마·멜 스펙트럼 비교)을 고르고,
  파형 상호상관으로 몇 ms까지 맞춰요.
- 파일은 e에서 끝나고, 마지막 --xf초는 원곡[e−xf, e)를 줄이며 원곡[s−xf, s)를 키워 겹쳐요.
  그래서 파일 끝이 곧 s 직전 소리 → 게임이 loopStart = s로 돌아가면 이음매 없이 이어져요.
- −16 LUFS(효과음 아래 깔리는 지금 음악과 같음)·봉우리 −1 dBFS, 44.1 kHz 스테레오 mp3.
마지막 줄에 game.js MUSIC_LOOP에 넣을 `이름: 초` 를 찍어요.
"""
import argparse, os, subprocess, tempfile
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def load(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).copy()

def rms_curve(m, hop):
    n = len(m) // hop
    return 10 * np.log10((m[:n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('name')
    ap.add_argument('--intro', type=float, default=0, help='대략 인트로 길이(초): 본문 시작은 그 뒤 첫 박')
    ap.add_argument('--start', type=float); ap.add_argument('--end', type=float)
    ap.add_argument('--xf', type=float, default=2.0); ap.add_argument('--min', type=float, default=50)
    ap.add_argument('--kbps', type=int, default=112); ap.add_argument('--lufs', type=float, default=-16)
    ap.add_argument('--out', help='기본은 audio/music/{이름}.mp3')
    a = ap.parse_args()
    import librosa

    y = load(a.src); m = y.mean(1); dur = len(m) / SR
    # 맨 앞 무음(−45 dBFS 아래) 자르기
    lead = max(0, int(np.argmax(np.abs(m) > 10 ** (-45 / 20))) - int(.03 * SR))
    # 페이드아웃: 0.5초마다 크기, 본문 크기보다 6 dB 넘게 작아지기 시작하는 곳 앞까지만 씀
    hop = SR // 2; r = rms_curve(m, hop)
    body = np.median(r[int((lead / SR + 8) * 2): max(int((dur - 15) * 2), int((lead / SR + 9) * 2))])
    tail = dur
    for i in range(len(r) - 1, 0, -1):
        if r[i] > body - 6: tail = (i + 1) * .5; break

    m22 = librosa.resample(m, orig_sr=SR, target_sr=22050)
    _, bf = librosa.beat.beat_track(y=m22, sr=22050, hop_length=512)
    beats = librosa.frames_to_time(bf, sr=22050, hop_length=512)
    if a.start is not None: s = a.start
    else:
        s0 = max(lead / SR + a.intro, lead / SR + 4.5)   # 비교 창(4초)이 들어갈 만큼
        s = next((b for b in beats if b >= s0), s0)
    # 비교할 특징: 크로마(화음) + 멜 스펙트럼(악기·크기), 0.1초마다
    chroma = librosa.feature.chroma_stft(y=m22, sr=22050, hop_length=1102, n_fft=4096)
    mel = librosa.power_to_db(librosa.feature.melspectrogram(y=m22, sr=22050, hop_length=1102, n_fft=4096, n_mels=48))
    fr = lambda t: int(round(t * 22050 / 1102))
    W = fr(4.0)
    def win(t):
        i = fr(t)
        if i - W < 0: return None
        c = chroma[:, i - W:i]; e = mel[:, i - W:i]
        return np.concatenate([(c - c.mean()).ravel() / (c.std() + 1e-9), .5 * (e - e.mean()).ravel() / (e.std() + 1e-9)])
    ref = win(s)
    if a.end is not None: e = a.end
    else:
        cands = [b for b in beats if s + a.min <= b <= tail - .25]
        if not cands: cands = [b for b in beats if s + 20 <= b <= tail - .25]
        score = lambda b: float(np.dot(ref, win(b)) / len(ref))
        e = max(cands, key=score)
        print(f'  후보 {len(cands)}개, 고른 끝 {e:.2f}s 닮음 {score(e):.3f} (s+{e - s:.1f}s), 페이드 시작 ≈{tail:.1f}s')
    # 미세 조정: 겹치는 구간(s·e 앞 xf+1초)의 타격 세기 곡선(onset envelope, 약 3 ms 칸)이 가장 잘 겹치는 어긋남(±80 ms)
    S, E, X = int(s * SR), int(e * SR), int(a.xf * SR)
    oh = 128
    on = librosa.onset.onset_strength(y=m, sr=SR, hop_length=oh, n_fft=1024)
    L = int((a.xf + 1) * SR / oh); si, ei = S // oh, E // oh
    seg = on[si - L:si] - on[si - L:si].mean(); best, bo = -1e9, 0
    for o in range(-int(.08 * SR / oh), int(.08 * SR / oh) + 1):
        t = on[ei + o - L:ei + o]
        c = float(np.dot(seg, t - t.mean()) / (np.linalg.norm(t - t.mean()) + 1e-9))
        if c > best: best, bo = c, o * oh
    E += bo
    period = E - S
    out = y[lead:E].copy()
    ramp = np.sin(np.linspace(0, np.pi / 2, X)) ** 2          # 0→1: 원곡[s−xf..s)가 커짐
    out[len(out) - X:] = y[E - X:E] * (1 - ramp)[:, None] + y[E - X - period:E - period] * ramp[:, None]
    loop_start = (S - lead) / SR
    # 이음매 점검: 이음매 앞뒤 0.1초 스펙트럼 차이를 곡 안 이웃한 0.1초끼리 차이(중앙값)와 견줌 (1 언저리면 티 안 남)
    n = SR // 10
    spec = lambda seg: np.log1p(np.abs(np.fft.rfft(seg.mean(1) * np.hanning(len(seg))))[:1200])
    ds = [np.abs(spec(out[i:i + n]) - spec(out[i + n:i + 2 * n])).mean() for i in range(0, len(out) - 2 * n, n * 7)]
    LS = int(loop_start * SR)
    seam = np.abs(spec(out[-n:]) - spec(out[LS:LS + n])).mean() / np.median(ds)
    print(f'  이음매 차이 {seam:.2f} (곡 안 이웃 칸 = 1)')
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.f32'); out.astype('<f4').tofile(w)
        fmt = ['-f', 'f32le', '-ar', str(SR), '-ac', '2']
        meas = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *fmt, '-i', w, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
        I = float([l for l in meas.splitlines() if l.strip().startswith('I:')][-1].split()[1])
        g = a.lufs - I
        dst = a.out or os.path.join(ROOT, 'audio', 'music', a.name + '.mp3')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *fmt, '-i', w,
                        '-af', f'volume={g}dB,alimiter=limit=0.89:attack=2:release=50:level=false',
                        '-b:a', f'{a.kbps}k', dst], check=True)
    print(f'{a.name}: 앞 {lead / SR:.2f}s 자름, 인트로 {loop_start:.2f}s, 되풀이 {period / SR:.1f}s (원곡 {s:.2f}→{E / SR:.2f}s, 미세 {bo / SR * 1000:+.1f} ms), '
          f'{I:.1f} LUFS → {a.lufs} ({g:+.1f} dB), {os.path.getsize(dst) // 1024} KB')
    print(f'LOOP {a.name}: {loop_start:.3f}')

if __name__ == '__main__':
    main()
