// Animated canvas backdrop for menu screens: drifting dungeon floor, floating rune motes,
// an optional wizard, and a vignette. Pure decoration (cheap: ~350 tiles + 24 motes).
import { VIEW_W, VIEW_H, ELEMENTS } from '../../legacy-contract.js';

const RUNE_PATHS = {
  tri: [[0, -1], [0.87, 0.5], [-0.87, 0.5], [0, -1]],
  circle: Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2), Math.sin(i / 12 * Math.PI * 2)]),
  zig: [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]],
  vee: [[-0.9, -0.8], [0, 0.8], [0.9, -0.8]],
  star: Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; return [Math.cos(a), Math.sin(a)]; }),
};
const KEYS = Object.keys(RUNE_PATHS);

export function createBackdrop(app, { theme = 'crypt', element = null, wizard = false, dim = 0.45 } = {}) {
  let seed = 9;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const motes = Array.from({ length: 18 }, () => ({
    x: rnd() * VIEW_W, y: rnd() * VIEW_H, r: 4 + rnd() * 7, sp: 3 + rnd() * 6, ph: rnd() * 6.28,
    k: KEYS[Math.floor(rnd() * KEYS.length)], el: ELEMENTS[Math.floor(rnd() * 10)],
  }));
  const bd = {
    element, theme, wizard, dim,
    render(ctx, t) {
      const art = app.art;
      const e = app.view.ext || { x0: 0, y0: 0, x1: VIEW_W, y1: VIEW_H };
      const X0 = Math.floor(e.x0 / 16) * 16 - 16, Y0 = Math.floor(e.y0 / 16) * 16 - 16;
      const ox = Math.floor((t * 6) % 16), oy = Math.floor((t * 3) % 16);
      if (art) {
        for (let y = Y0; y < e.y1 + 16; y += 16) {
          for (let x = X0; x < e.x1 + 16; x += 16) {
            const tx = Math.floor((x + ox) / 16), ty = Math.floor((y + oy) / 16);
            const h = (tx * 73856093 ^ ty * 19349663) >>> 0;
            const id = h % 23 === 0 ? `deco${h % 6}` : `floor${h % 4}`;
            try { art.drawTile(ctx, bd.theme, id, x - ox + 16, y - oy + 16); } catch { /* tile missing */ }
          }
        }
      }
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
      if (bd.wizard && art && bd.element) {
        const bob = Math.round(Math.sin(t * 2) * 1);
        try { art.drawSprite(ctx, `wizard.${bd.element}`, 'idle', t, VIEW_W * 0.2, VIEW_H * 0.72 + bob, { scale: 2 }); } catch { /* sprite missing */ }
      }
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
