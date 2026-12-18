// Animated canvas backdrop for menu screens: the first-person arena of a floor theme, dimmed,
// with floating rune motes and a vignette. Pure decoration.
import { VIEW_W, VIEW_H, ELEMENTS } from '../../contract.js';

const FULL = Object.freeze({ x: 0, y: 0, w: VIEW_W, h: VIEW_H });

const RUNE_PATHS = {
  flick: [[-0.2, 1], [0, 0], [0.3, -1]],
  spear: [[0, 1], [0, -0.3], [-0.4, -0.6], [-0.25, -1], [0.25, -1], [0.4, -0.6], [0, -0.3]],
  circle: Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2), Math.sin(i / 12 * Math.PI * 2)]),
  zig: [[0.45, -1], [-0.4, 0], [0.4, 0], [-0.45, 1]],
  vee: [[-0.9, -0.8], [0, 0.8], [0.9, -0.8]],
  star: Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; return [Math.cos(a), Math.sin(a)]; }),
};
const KEYS = Object.keys(RUNE_PATHS);

export function createBackdrop(app, { theme = 'crypt', element = null, dim = 0.45 } = {}) {
  let seed = 9;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const motes = Array.from({ length: 18 }, () => ({
    x: rnd() * VIEW_W, y: rnd() * VIEW_H, r: 4 + rnd() * 7, sp: 3 + rnd() * 6, ph: rnd() * 6.28,
    k: KEYS[Math.floor(rnd() * KEYS.length)], el: ELEMENTS[Math.floor(rnd() * 10)],
  }));
  const bd = {
    element, theme, dim,
    render(ctx, t) {
      const art = app.art;
      const e = { x0: 0, y0: 0, x1: VIEW_W, y1: VIEW_H };
      if (art && art.drawArena) { try { art.drawArena(ctx, bd.theme, t, FULL); } catch { /* art missing */ } }
      ctx.fillStyle = `rgba(20,12,28,${bd.dim})`; ctx.fillRect(e.x0, e.y0, e.x1 - e.x0, e.y1 - e.y0);
      // rune motes
      ctx.lineWidth = 1;
      for (const m of motes) {
        const H = e.y1 - e.y0 + 30;
        const y = e.y0 + ((m.y - t * m.sp) % H + H) % H - 15;
        const x = e.x0 + m.x / VIEW_W * (e.x1 - e.x0) + Math.sin(t * 0.7 + m.ph) * 6;
        const pal = app.element(bd.element || m.el);
        const a = 0.25 + 0.2 * Math.sin(t * 1.3 + m.ph);
        ctx.globalAlpha = Math.max(0, a);
        ctx.strokeStyle = pal && pal.colors ? pal.colors.light : '#f6c84c';
        ctx.beginPath();
        RUNE_PATHS[m.k].forEach(([px, py], i) => {
          const X = Math.round(x + px * m.r) + 0.5, Y = Math.round(y + py * m.r) + 0.5;
          if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
        });
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // vignette: stepped dark bands at the screen edges (pixel look)
      ctx.fillStyle = 'rgba(11,6,18,0.35)';
      const w = e.x1 - e.x0, hh = e.y1 - e.y0;
      for (const d of [6, 3]) {
        ctx.fillRect(e.x0, e.y0, w, d); ctx.fillRect(e.x0, e.y1 - d, w, d);
        ctx.fillRect(e.x0, e.y0, d, hh); ctx.fillRect(e.x1 - d, e.y0, d, hh);
      }
    },
  };
  return bd;
}
