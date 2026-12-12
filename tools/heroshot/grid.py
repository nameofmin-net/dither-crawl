# grid.py out.gif K fps rowdir1 [rowdir2 ...] — 줄마다 폴더(turn.js FRAMES의 d0..d7 프레임), 칸 = 방향 0..7 (DIRS=0,2,… 로 고르기)
import sys, os, glob, subprocess, tempfile
from PIL import Image, ImageDraw
out, K, fps = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); rows = sys.argv[4:]
dirs = [0, 1, 2, 3, 4, 5, 6, 7] if not os.environ.get('DIRS') else [int(x) for x in os.environ['DIRS'].split(',')]
seq = {}
for r in rows:
  for d in dirs: seq[(r, d)] = sorted(glob.glob(os.path.join(r, f'd{d}_*.png')))
n = min(len(v) for v in seq.values())
im0 = Image.open(seq[(rows[0], dirs[0])][0]); w, h = im0.size
tmp = tempfile.mkdtemp()
for i in range(n):
  sheet = Image.new('RGB', (w * K * len(dirs), h * K * len(rows)), (16, 16, 20))
  for j, r in enumerate(rows):
    for c, d in enumerate(dirs):
      im = Image.open(seq[(r, d)][i]).convert('RGB').resize((w * K, h * K), Image.NEAREST)
      sheet.paste(im, (c * w * K, j * h * K))
  sheet.save(os.path.join(tmp, f'f{i:04d}.png'))
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(tmp, 'f%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=none', '-loop', '0', out], check=True)
print(out, n, 'frames')
