// Impact frames: the 2–3 frame "hit stop" punctuation for perfect hits, parries and guard breaks.
// Frame A (first ~45 ms): the arena drops to near-black with white speed lines converging on the hit and a
// white core. Frame B (~45–110 ms): an element-tinted flash. Then the normal effect plays on.
import { rnd, TAU, line, disc, glow, alpha, additive, star, ring } from './vfx-kit.js';

const AREA = { x: 0, y: 20, w: 216, h: 212 };

/** age in seconds since the impact; col = [mid, bright] tint. */
export function impactFrame(g, x, y, age, col, rect, seed = 1, power = 1) {
  const A = rect || AREA;
  if (age < 0 || age > 0.11) return;
  g.save(); g.beginPath(); g.rect(A.x, A.y, A.w, A.h); g.clip();
  if (age < 0.045) {
    alpha(g, 0.72 * power, () => { g.fillStyle = '#06030c'; g.fillRect(A.x, A.y, A.w, A.h); });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + rnd(seed, i) * 0.2, r0 = 14 + rnd(seed, i + 9) * 20, r1 = 160;
      line(g, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, i % 3 ? '#ffffff' : col[1], i % 4 === 0 ? 3 : 1);
    }
    disc(g, x, y, 12 * power, '#ffffff'); ring(g, x, y, Math.round(18 * power), col[1], 2);
  } else {
    const k = (age - 0.045) / 0.065;
    alpha(g, (1 - k) * 0.55 * power, () => additive(g, () => { g.fillStyle = col[0]; g.fillRect(A.x, A.y, A.w, A.h); }));
    additive(g, () => glow(g, x, y, 40 * power, col[1], 0.9 * (1 - k)));
    star(g, x, y, Math.round(14 * power * (1 - k)) + 2, '#ffffff');
  }
  g.restore();
}
