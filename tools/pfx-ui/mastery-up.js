// 숙련도 오름 (Dither Crawl 전용, pixelfx 방식으로 직접 만든 효과)
// 오른 숙련도의 장비 아이콘이 머리 위에서 하얗게 번쩍 튀어나와 떠오르고, 금빛 테두리·뒤로 도는 빛살·대각선 광택·반짝이로
// 빛나다가, 위로 살짝 더 떠오르며 디더로 흩어져 사라진다. 아이콘 위에는 "한손검 숙련도 5" 같은 글자 띠(게임이 넘긴 마스크).
// options: icon { w, h, data: Uint32Array 색(0 = 빈칸) }, label { w, h, data: Uint8Array 0/1 } (없어도 됨),
//          head (발에서 머리 꼭대기까지 px), palette (어두운 → 밝은 8단계)
import { Particles, Lights, P, PF, Rng, fit, sparkle, band, clamp, seg, smooth, ease, noise, mix, scale, TAU, WHITE } from "./pixelfx/src/core/index.js";
import { drawWord } from "./pixelfx/src/fx/ui/_lib.js";

export const meta = {
  name: "Mastery up",
  desc: "The gear whose mastery rose pops out above the head in a white flash, rises and glows gold with turning rays, a shine and sparkles, then lifts and dissolves.",
  size: [150, 150],
  origin: [75, 128],
  duration: 2.5,
  loop: false,
  fps: 30,
  options: { palette: ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"], head: 24, seed: 3 },
};

// 나옴 · 다 떠오름 · 광택 · 떠남 · 다 사라짐
const POP = 0.06, UP = 0.5, SHINE = 0.62, EXIT = 1.85, GONE = 2.3;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), SHADOW = scale(C[0], 0.5);
  const icon = o.icon && o.icon.w ? o.icon : { w: 1, h: 1, data: new Uint32Array(1) };
  const mask = { w: icon.w, h: icon.h, data: Uint8Array.from(icon.data, (c) => (c ? 1 : 0)) };
  // 아이콘의 실제 그림 범위(빈 테두리 빼고): 가운데 맞추기·광택 길이에 씀
  let bx0 = icon.w, by0 = icon.h, bx1 = -1, by1 = -1;
  for (let j = 0; j < icon.h; j++) for (let i = 0; i < icon.w; i++) if (mask.data[j * icon.w + i]) (bx0 = Math.min(bx0, i)), (by0 = Math.min(by0, j)), (bx1 = Math.max(bx1, i)), (by1 = Math.max(by1, j));
  if (bx1 < 0) (bx0 = by0 = 0), (bx1 = by1 = 0);
  const IW = bx1 - bx0 + 1, IH = by1 - by0 + 1, HEAD = o.head || 24;
  const CY = -HEAD - 9 - IH / 2, CY0 = -HEAD + 3 - IH / 2;   // 아이콘 가운데: 머리에 얹힌 채 나와서 → 머리 위로 9px 뜸
  const lab = o.label && o.label.w ? { w: o.label.w, rows: Array.from({ length: o.label.h }, (_, j) => Array.from({ length: o.label.w }, (_, i) => o.label.data[j * o.label.w + i])) } : null;
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
  const spawn = (k, x, y, vx, vy, life, ...rest) => ps.spawn(k, x, y, vx, vy, Math.min(life, meta.duration - 0.05 - t), ...rest);
  const sats = Array.from({ length: 7 }, (_, i) => {
    const an = (i / 7) * TAU + R.range(-0.3, 0.3), r = Math.max(IW, IH) * 0.5 + R.range(5, 11);
    return { x: Math.cos(an) * r, y: Math.sin(an) * r * 0.9, t0: 0.45 + i * 0.17 + R.range(0, 0.06), dur: R.range(0.3, 0.45), L: R.range(3, 5) };
  });
  let t = 0, popped = false, left = false;

  // 아이콘이 지금 있는 높이: 머리에서 튀어나와 살짝 지나쳤다 자리 잡고, 둥실 떠 있다가, 떠날 때 더 올라감
  const iconY = () => {   // 아이콘 그림 맨 윗줄
    const rise = ease.outBack(seg(t, POP, UP)), bob = t > UP ? Math.round(Math.sin((t - UP) * 5.5) * 1) : 0;
    return Math.round(CY0 + (CY - CY0) * rise - IH / 2 + bob - 10 * ease.inQuad(seg(t, EXIT, GONE)));
  };

  return {
    update(dt) {
      t += dt;
      if (!popped && t >= POP) {
        popped = true;
        lights.add(0, CY, 46, C[5], 0.7, 0.45);
        lights.add(0, -HEAD, 22, WHITE, 0.6, 0.12);
        for (let i = 0; i < 18; i++) {
          const an = (i / 18) * TAU + R.range(-0.15, 0.15), sp = R.range(70, 150);
          spawn(P.STAR, Math.cos(an) * 4, CY + Math.sin(an) * 4, Math.cos(an) * sp, Math.sin(an) * sp * 0.8 - 20, R.range(0.35, 0.7), R.pick([C[7], C[6], C[5]]), R.chance(0.3) ? R.range(1.4, 2.2) : R.range(0.5, 0.9), 0, R.chance(0.35) ? PF.BACK : 0);
        }
        for (let i = 0; i < 10; i++) spawn(P.SPARK, R.range(-3, 3), -HEAD, R.range(-60, 60), -R.range(60, 160), R.range(0.25, 0.5));
      }
      // 떠 있는 동안 금빛 티끌이 아이콘에서 피어오름
      if (t > UP && t < EXIT && R.chance(0.16)) spawn(P.STAR, R.range(-IW / 2, IW / 2), CY + R.range(-IH / 2, IH / 2), R.range(-6, 6), -R.range(10, 26), R.range(0.5, 0.9), R.pick([C[7], C[6], C[5]]), R.chance(0.2) ? 1.5 : 0.6, 0, R.chance(0.5) ? PF.BACK : 0);
      if (!left && t >= EXIT + 0.12) {
        left = true;
        const y = iconY() + IH / 2;
        for (let i = 0; i < 14; i++) {
          const an = R.range(0, TAU), sp = R.range(25, 70);
          spawn(P.STAR, R.range(-IW / 2, IW / 2), y + R.range(-IH / 2, IH / 2), Math.cos(an) * sp, Math.sin(an) * sp - 25, R.range(0.35, 0.6), R.pick([C[7], C[6], C[5]]), R.chance(0.3) ? R.range(1.2, 2) : 0.6);
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      if (t < POP) return;
      const y = iconY() + IH / 2, k = smooth(POP, UP, t) * (1 - smooth(EXIT - 0.1, EXIT + 0.3, t));
      // 뒤로 천천히 도는 빛살: 긴 것·짧은 것 번갈아, 반짝이며
      if (k > 0.02) {
        const r0 = Math.max(IW, IH) * 0.5 + 2;
        for (let i = 0; i < 14; i++) {
          const an = (i / 14) * TAU + t * 0.7, ca = Math.cos(an), sa = Math.sin(an), long = i % 2 === 0;
          const len = (long ? 17 : 9) * k * (0.8 + 0.2 * Math.sin(t * 6 + i * 1.9));
          if (len < 1) continue;
          const x0 = ca * r0, y0 = y + sa * r0;
          p.line(x0, y0, x0 + ca * len, y0 + sa * len, (u) => (u < 0.3 ? C[7] : u < 0.6 ? C[6] : C[5]), (u) => (u < 0.5 ? 1.2 : (1.2 * (1 - u)) / 0.5) * k);
        }
        p.glow(0, y, r0 + 24, C[5], 0.42 * k);
        p.glow(0, y, r0 + 4, C[6], 0.22 * k);
      }
      // 머리에서 아이콘까지 솟는 빛줄기 (나올 때만)
      const s = seg(t, POP, POP + 0.3);
      if (s > 0 && s < 1) {
        const top = -HEAD + (CY - IH / 2 + HEAD) * ease.outExpo(s), fade = 1 - s;
        p.glowLine(0, -HEAD, 0, top, 6, C[6], 0.5 * fade);
        for (let yy = Math.ceil(top); yy < -HEAD; yy++) p.dot(0, yy, WHITE, fade * 1.6), p.dot(-1, yy, C[6], fade * 1.1), p.dot(1, yy, C[5], fade * 0.9);
      }
      // 머리 둘레로 퍼지는 고리 (먼 쪽 반)
      const rk = seg(t, POP, POP + 0.45);
      if (rk > 0 && rk < 1) band(p, 0, -HEAD + 2, 4 + 20 * ease.outCubic(rk), 0.3, Math.max(1, 2.5 * (1 - rk)), 1.1 - rk, C, (g) => Math.sin(g) < 0, rk < 0.15);
      ps.draw(p, "back");
    },

    draw(p) {
      const rk = seg(t, POP, POP + 0.45);
      if (rk > 0 && rk < 1) band(p, 0, -HEAD + 2, 4 + 20 * ease.outCubic(rk), 0.3, Math.max(1, 2.5 * (1 - rk)), 1.1 - rk, C, (g) => Math.sin(g) >= 0, rk < 0.15);
      if (t >= POP && t < GONE) {
        const top = iconY(), x0 = -Math.floor(IW / 2) - bx0, y0 = top - by0, big = t < POP + 0.07;   // 나오는 첫 순간은 두 배 크기로 하얗게 번쩍
        // 나올 때 하얗게, 0.3초에 걸쳐 제 색으로. 떠날 때는 위에서부터 디더로 흩어짐
        const white = 1 - seg(t, POP + 0.08, POP + 0.36), out = seg(t, EXIT, GONE);
        const sh = seg(t, SHINE, SHINE + 0.32), shine = sh > 0 && sh < 1 ? -IW / 2 - 6 + (IW + IH * 0.6 + 12) * ease.inOutSine(sh) : null;
        const lit = smooth(POP, UP, t) * (1 - out);
        for (let j = by0; j <= by1; j++)
          for (let i = bx0; i <= bx1; i++) {
            const c = icon.data[j * icon.w + i];
            if (!c) continue;
            const a = out > 0 ? clamp(1.4 - out * 2.2 - (1 - (j - by0) / IH) * out * 1.2) : 1;
            if (a <= 0) continue;
            let col = white > 0 ? mix(c, WHITE, white) : c;
            if (shine !== null) {
              const d = Math.abs(i - bx0 - IW / 2 - (j - by0) * 0.6 - shine);
              if (d < 1.2) col = WHITE;
              else if (d < 2.4) col = mix(col, C[6], 0.6);
            }
            if (big) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) p.dot(x0 + bx0 + IW / 2 - IW + (i - bx0) * 2 + dx, y0 + by1 + 1 - IH * 2 + (j - by0) * 2 + dy, col, a);   // 밑줄은 그대로, 위로 커짐
            else p.dot(x0 + i, y0 + j, col, a);
            if (lit > 0.02) p.light(x0 + i, y0 + j, C[5], 0.12 * lit * (1.2 - (j - by0) / IH));
          }
        // 깜빡이는 금빛 테두리 + 그 빛
        const rim = lit * (0.75 + 0.25 * Math.sin(t * 9));
        if (!big && (rim > 0.05 || white > 0.2)) {
          p.outline(mask, x0, y0, white > 0.3 ? WHITE : C[6], (mx, my) => Math.max(white, rim * (0.7 + 0.5 * noise(my * 0.5 - t * 7, mx * 3))) * (out > 0 ? 1 - out : 1));
          for (let j = by0; j <= by1; j += 2) for (let i = bx0; i <= bx1; i += 2) if (mask.data[j * icon.w + i]) p.light(x0 + i, y0 + j, C[6], 0.08 * rim);
        }
        // 광택이 아이콘을 빠져나가는 끝에 반짝
        const g = (t - SHINE - 0.28) / 0.24;
        if (g > 0 && g < 1) sparkle(p, x0 + bx1 - 1, y0 + by0 + 1, 6 * Math.sin(g * Math.PI), C[6], C[5], 0.6);
        // 글자 띠: 아이콘 위에 톡 떨어져 앉고, 떠날 때 함께 흩어짐
        if (lab) {
          const lt = seg(t, POP + 0.18, POP + 0.42), drop = Math.round(-6 * (1 - ease.outBack(lt)));
          if (lt > 0 && out < 0.9)
            drawWord(p, [{ g: lab, x: -Math.round(lab.w / 2), y: y0 + by0 - lab.rows.length - 5 + drop, sx: 1, sy: 1, a: clamp(lt * 3) * (1 - out * 1.1), flash: 1 - seg(t, POP + 0.3, POP + 0.55) }],
              { fill: [C[3], C[4], C[5], C[6]], edge: WHITE, under: C[2], outline: C[0], shadow: SHADOW, glint: C[6] });
        }
      }
      for (const s of sats) {
        const u = (t - s.t0) / s.dur, y = iconY() + IH / 2;
        if (u > 0 && u < 1) sparkle(p, s.x, y + s.y, s.L * Math.pow(Math.sin(u * Math.PI), 0.7), C[6], C[5], 0.5);
      }
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
