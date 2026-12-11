#!/usr/bin/env node
// 로딩 화면 모닥불 그림(loadfire.png) 굽기: pixelfx 'Campfire'(tools/pfx-ui/pixelfx, MIT)에 세기를 더한 campfire-grow.js를 세기별로 한 바퀴(3초) 찍어
// 세기마다 COLS x ROWS 칸 판으로 이어 붙이고, 세기 판을 위에서 아래로 쌓아 PNG 하나로. loadfire.js가 이 그림을 캔버스에 옮겨
// CSS 애니메이션(합성 스레드)으로 한 칸씩 넘김. 값(LEVELS·FPS·CROP·COLS)을 바꾸면 loadfire.js의 FIRE와 맞춰야 함(찍을 때 FIRE 줄을 알려 줌).
// 사용: node tools/loadfire/bake.mjs [나갈 파일=loadfire.png]
import { createFx, createFrame, composite } from '../pfx-ui/pixelfx/src/core/index.js';
import * as campfire from './campfire-grow.js';
import fs from 'fs'; import { spawnSync } from 'child_process'; import zlib from 'zlib'; import path from 'path'; import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'loadfire.png'));
const LEVELS = [[0, 1], [.25, 7], [.5, 13], [.75, 19], [1, 25]];   // [heat, 불길 높이 height]: 숯불 → 큰 불
const FPS = 20, D = campfire.meta.duration, F = Math.round(D * FPS);   // 한 바퀴 장 수
const CROP = [20, 22, 108, 126];        // 128x128 판에서 쓰는 자리 [x0, y0, x1, y1): 불·연기·불티가 다 들어감
const COLS = 10, ROWS = Math.ceil(F / COLS), LIGHT = .85, SEED = 3;
const FW = CROP[2] - CROP[0], FH = CROP[3] - CROP[1], SW = FW * COLS, SH = FH * ROWS;
const [w, h] = campfire.meta.size, [ox, oy] = campfire.meta.origin;
// 판 끝에서 옅어지게(빛 번짐이 판 끝에서 네모로 잘리지 않게): 옆·위 FADE칸, 아래 3칸, 맨 끝 한 줄은 완전히 투명
const GLOW_MIN = 60;
const FADE = 12, edge = (x, y) => Math.max(0, Math.min(1, (x - .5) / FADE, (FW - 1.5 - x) / FADE, (y - .5) / FADE, (FH - 1.5 - y) / 3));

const img = Buffer.alloc(SW * SH * LEVELS.length * 4);
LEVELS.forEach(([HT, HC], L) => {
  for (let i = 0; i < F; i++) {
    const fx = createFx(campfire, { seed: SEED, x: ox, y: oy, light: LIGHT, height: HC, heat: HT });
    fx.update(i * D / F);
    const f = createFrame(w, h, 0, 0); fx.draw(f);
    const o = new Uint8ClampedArray(w * h * 4); composite(f, o, null, LIGHT);
    const cx = (i % COLS) * FW, cy = L * SH + ((i / COLS) | 0) * FH;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const n = (y + CROP[1]) * w + x + CROP[0], s = n * 4, d = ((cy + y) * SW + cx + x) * 4;
      let a = o[s + 3] * edge(x, y), r = o[s], g = o[s + 1], bl = o[s + 2];
      // 빛만 있는 칸(불·연기·장작 없이 번진 빛): 둘레 빛은 로딩 화면 빛 웅덩이(#lflight)가 맡으니 GLOW_MIN보다 옅은 건 버림
      // (판 끝까지 번진 옅은 빛이 네모로 보이고 PNG도 커짐). 남는 건 불 바로 둘레·장작 밑 빛 웅덩이, 색은 16단
      if (!f.color[n]) {
        if (a < GLOW_MIN) continue;
        a = (a - GLOW_MIN) / (255 - GLOW_MIN) * 255;   // 버리는 문턱에서 0부터 이어지게
        r = Math.round(r / 17) * 17; g = Math.round(g / 17) * 17; bl = Math.round(bl / 17) * 17;
      }
      a = Math.round(a); if (a < 3) continue;
      img[d] = r; img[d + 1] = g; img[d + 2] = bl; img[d + 3] = a;
    }
  }
});
// PNG (RGBA 8비트, 줄마다 Sub 필터)
function png(W, H, px) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 1;   // Sub 필터: 투명한 곳이 많아 잘 줄어듦
    for (let x = 0; x < W * 4; x++) { const v = px[y * W * 4 + x], l = x >= 4 ? px[y * W * 4 + x - 4] : 0; raw[y * (W * 4 + 1) + 1 + x] = (v - l) & 255; }
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(t, 'ascii'), d])) >>> 0, 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(OUT, png(SW, SH * LEVELS.length, img));
// 256색 팔레트 PNG로 줄임(PIL: 빛 번짐이 16단이라 색이 적음, 약 1.1MB → 270KB). PIL이 없으면 RGBA 그대로
const q = spawnSync('python3', ['-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert("RGBA")\nim.quantize(256, method=Image.Quantize.FASTOCTREE).save(sys.argv[1], optimize=True)', OUT], { stdio: 'inherit' });
if (q.status) console.log('(PIL로 못 줄임: RGBA 그대로)');
console.log(`${OUT}: ${SW}x${SH * LEVELS.length}, ${(fs.statSync(OUT).size / 1024).toFixed(0)}KB`);
console.log(`loadfire.js: const FIRE = { W: ${FW}, H: ${FH}, N: ${F}, COLS: ${COLS}, ROWS: ${ROWS}, T: ${D}, LEVELS: ${LEVELS.length} };`);
