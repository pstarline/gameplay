// Status overlays: Art.drawStatus(ctx, id, x, y, t, h?) — x,y = the entity's feet, h = body height (default 16).
import { px, line, disc, ring, arc, zig, star, spr, alpha, rect, fill, rnd, TAU } from './vfx-kit.js';
import { RAMPS, OUT } from './palette.js';

const F = RAMPS.fire.r, I = RAMPS.ice.r, W = RAMPS.water.r, L = RAMPS.lightning.r, N = RAMPS.nature.r, S = RAMPS.shadow.r;

function skull(g, x, y, c, d) {
  rect(g, x - 2, y - 2, 5, 4, c); rect(g, x - 1, y + 2, 3, 1, c);
  px(g, x - 1, y - 1, d); px(g, x + 1, y - 1, d); px(g, x, y + 1, d);
}

const DRAW = {
  burn(g, x, y, t, h) {
    for (let i = 0; i < 3; i++) {
      const fx = x - 4 + i * 4, fy = y - 2 - ((i * 5) % 7) - (i === 1 ? h * 0.4 : 0), k = Math.floor(t * 12 + i) % 3, hh = 3 + k;
      line(g, fx, fy, fx, fy - hh, F[2], 3); line(g, fx, fy - 1, fx, fy - hh + 1, F[4], 1); px(g, fx + (k - 1), fy - hh - 1, F[3]);
    }
    spr(g, 'fire', 'ember', x + Math.sin(t * 7) * 4, y - h - ((t * 14) % 6));
  },
  chill(g, x, y, t, h) {
    for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; alpha(g, 0.85, () => star(g, x + Math.cos(a) * 7, y - h * 0.5 + Math.sin(a) * 4, 1, I[3])); }
    alpha(g, 0.5, () => rect(g, x - 5, y - 1, 10, 1, I[4]));
  },
  freeze(g, x, y, t, h) {
    const w = 16, top = y - h - 3;
    alpha(g, 0.4, () => rect(g, x - w / 2, top, w, h + 3, I[3]));
    alpha(g, 0.9, () => {
      rect(g, x - w / 2, top, w, 1, I[5]); rect(g, x - w / 2, top, 1, h + 3, I[4]); rect(g, x + w / 2 - 1, top, 1, h + 3, I[1]); rect(g, x - w / 2, y - 1, w, 1, I[1]);
      line(g, x - 4, top + 3, x - 1, top + 6, '#ffffff', 1); line(g, x + 3, top + h * 0.6, x + 5, top + h * 0.6 - 2, '#ffffff', 1);
    });
    if (Math.floor(t * 3) % 4 === 0) star(g, x + 5, top + 2, 1, '#ffffff');
  },
  wet(g, x, y, t, h) {
    for (let i = 0; i < 3; i++) { const ph = (t * 1.5 + i / 3) % 1; const dx = x - 5 + i * 5; px(g, dx, y - h + ph * h, W[4]); px(g, dx, y - h + ph * h + 1, W[3]); }
    alpha(g, 0.6, () => { rect(g, x - 6, y, 12, 1, W[3]); px(g, x - 3, y, W[5]); });
  },
  shock(g, x, y, t, h) {
    const s = Math.floor(t * 15);
    for (let i = 0; i < 2; i++) { const a = rnd(s, i) * TAU; zig(g, x + Math.cos(a) * 3, y - h * 0.5 + Math.sin(a) * 3, x + Math.cos(a) * 9, y - h * 0.5 + Math.sin(a) * 7, s + i, 2, [null, L[4]], 3); }
    if (s % 2) star(g, x + (rnd(s, 5) - 0.5) * 12, y - h * rnd(s, 6), 1, L[5]);
  },
  stun(g, x, y, t, h) {
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3, sx = x + Math.cos(a) * 7, sy = y - h - 3 + Math.sin(a) * 2; star(g, sx, sy, 1, Math.sin(a) > 0 ? '#ffe060' : '#ffb020', '#ffffff'); }
  },
  poison(g, x, y, t, h) {
    for (let i = 0; i < 4; i++) { const ph = (t * 0.9 + i / 4) % 1, bx = x - 5 + (i * 7) % 11 + Math.sin(ph * 8 + i) * 1.5, by = y - 2 - ph * (h + 6); alpha(g, 1 - ph * 0.6, () => ring(g, bx, by, i % 2 ? 2 : 1, i % 2 ? '#9aff4a' : '#5ad02a', 1)); }
  },
  root(g, x, y, t) {
    const R = ['#3a2412', '#6a4422', '#8a6030'];
    for (let i = -1; i <= 1; i++) { arc(g, x + i * 4, y - 1, 3, Math.PI, TAU, R[1], 2); px(g, x + i * 4 - 3, y - 2, R[2]); }
    line(g, x - 6, y, x + 6, y - 4, R[0], 1); line(g, x - 6, y - 4, x + 6, y, R[1], 1);
    px(g, x - 5, y - 5, N[3]); px(g, x + 6, y - 5, N[3]); px(g, x + 5, y - 6, N[4]);
  },
  blind(g, x, y, t, h) {
    const ey = y - h - 5;
    arc(g, x, ey + 2, 4, Math.PI * 1.1, Math.PI * 1.9, '#e8e0f0', 1); arc(g, x, ey - 2, 4, Math.PI * 0.1, Math.PI * 0.9, '#e8e0f0', 1);
    px(g, x, ey, '#3a2a50', 2); line(g, x - 4, ey + 3, x + 4, ey - 3, '#ff4a5a', 1);
  },
  curse(g, x, y, t, h) {
    const sy = y - h - 6 + Math.round(Math.sin(t * 4));
    fill(g, x, sy, 5, S[4], 0.3);
    skull(g, x, sy, S[4], S[0]);
    if (Math.floor(t * 4) % 2) px(g, x + 4, sy - 3, S[5]);
  },
  oil(g, x, y, t) {
    alpha(g, 0.85, () => { rect(g, x - 7, y - 1, 15, 3, '#1a1420'); rect(g, x - 5, y - 2, 11, 5, '#1a1420'); });
    const k = Math.floor(t * 4) % 3;
    px(g, x - 3 + k, y - 1, '#ff6ad8'); px(g, x - 2 + k, y - 1, '#6af0ff'); px(g, x - 1 + k, y - 1, '#ffe060'); px(g, x + 3, y + 1, '#4a3a5a');
  },
  push(g, x, y, t, h) {
    for (let k = 0; k < 3; k++) { const o = (t * 40 + k * 6) % 14; alpha(g, 1 - o / 14, () => line(g, x - 8 - o, y - h * 0.3 - k * 4, x - 4 - o, y - h * 0.3 - k * 4, '#ffffff', 1)); }
  },
};

export function drawStatus(g, id, x, y, t, h = 16) {
  const fn = DRAW[id];
  if (!fn || !g) return;
  g.save();
  try { fn(g, Math.round(x), Math.round(y), t || 0, h); } catch (e) { /* never throw */ }
  g.restore();
}
export const STATUS_IDS = Object.keys(DRAW);
void OUT;
