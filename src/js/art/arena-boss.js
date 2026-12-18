// Boss-arena variants per floor: 'crypt_boss' (the grave spider's webbed lair), 'library_boss' (the hall of
// the great mirror) and 'tower_boss' (the eclipse at the top of the tower). Each one wraps its floor theme:
// same geometry, recoloured ramps, extra baked set dressing and its own live layer.
import { flame, motes, glow, additive, alpha, rnd, star, px, disc } from './arena.js';

const GHOST = ['#1a8a4a', '#5aff8a', '#d0ffd8', '#ffffff'];
const BLUE = ['#3a6ac0', '#9ad0ff', '#f0faff', '#ffffff'];

function web(p, cx, cy, r, spokes, rings, col, col2) {
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2 + 0.2; for (let k = 2; k < r; k++) p.set(cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.9, k % 7 ? col : col2); }
  for (let j = 1; j <= rings; j++) { const rr = (j / rings) * r; for (let i = 0; i < spokes; i++) { const a0 = (i / spokes) * Math.PI * 2 + 0.2, a1 = a0 + (Math.PI * 2) / spokes; for (let q = 0; q <= 8; q++) { const a = a0 + (a1 - a0) * q / 8, sag = Math.sin(q / 8 * Math.PI) * rr * 0.08; p.set(cx + Math.cos(a) * (rr - sag), cy + Math.sin(a) * (rr - sag) * 0.9, col); } } }
}

export function bossThemes(B) {
  const C0 = B.crypt, L0 = B.library, T0 = B.tower;
  const crypt_boss = {
    ...C0,
    ramps: { ...C0.ramps, void: ['#020604', '#061208', '#0a200e', '#123414', '#1e5020', '#3a7a2a'], moss: ['#0a160a', '#14301a', '#1e4a22', '#2e6a2c', '#4a9036'] },
    warm: '#6aff7a',
    decorate(p, S) {
      C0.decorate.call(this, p, S);
      const A = S.arch;
      web(p, Math.round(A.cx), Math.round(A.top + A.r * 0.9), Math.round(A.r * 1.15), 12, 6, '#7a7a90', '#b0b0c8');
      for (const [fx, k] of [[0.26, 1], [0.74, -1]]) { // egg sacs + skull piles in the corners
        const x = Math.round(S.w * fx), y = Math.round(S.hz + (S.h - S.hz) * 0.25);
        for (let i = 0; i < 3; i++) { p.ball(x + k * i * 6, y - i * 2, 4, 5, ['#6a6a5a', '#b0b098', '#e0e0c8', '#ffffff'], { hi: true }); }
        p.ball(x - k * 8, y + 6, 4, 3.5, this.ramps.bone.slice(1), { hi: true }); p.set(x - k * 8 - 1, y + 6, '#1a1028'); p.set(x - k * 8 + 1, y + 6, '#1a1028');
      }
      for (const s of [0, 1]) web(p, s ? S.w - 4 : 4, 4, 26, 7, 4, '#6a6a80', '#9a9ab0');
    },
    anim(g, t, S) {
      for (const [i, [x, y]] of S.torches.entries()) flame(g, x, y - 1, 10, t, i * 2.3, GHOST);
      const A = S.arch;
      additive(g, () => { glow(g, A.cx, S.hz - 10, A.r * 1.2, '#2a8a3a', 0.22 + 0.06 * Math.sin(t * 1.3)); for (let i = 0; i < 6; i++) { const e = A.cx + (rnd(91, i) - 0.5) * A.r * 1.2, ph = (t * 0.5 + rnd(92, i)) % 1; alpha(g, (1 - ph) * 0.8, () => disc(g, e, A.top + A.r * 0.5 + ph * 50, 1, '#9aff60')); } });
      for (let i = 0; i < 12; i++) { const ph = (t * 0.05 + rnd(31, i)) % 1, x = A.cx - A.r + ph * A.r * 2, y = S.hz - 3 - rnd(32, i) * 18; alpha(g, Math.sin(ph * Math.PI) * 0.25, () => additive(g, () => disc(g, x, y, 4 + rnd(33, i) * 5, '#3aaa4a'))); }
      for (let i = 0; i < 4; i++) { const ph = (t * 0.7 + i * 0.27) % 1, x = A.cx + (i - 1.5) * 14, len = Math.min(1, ph * 3) * 8, yb = A.top + A.r * 0.4; g.fillStyle = '#8aff6a'; g.fillRect(Math.round(x), Math.round(yb), 1, Math.round(len)); if (ph > 0.33) disc(g, x, yb + 8 + (ph - 0.33) ** 2 * 300, 1, '#6ad04a'); }
      motes(g, t, S, 20, '#b0ffb0', [0, S.h * 0.1, S.w, S.h * 0.85]);
    },
  };
  const library_boss = {
    ...L0,
    ramps: { ...L0.ramps, window: ['#1a1030', '#3a2a60', '#6a5aa0', '#a090d0', '#d0c8f0', '#ffffff'], carpet: ['#0e0618', '#1c0a2e', '#2e1248', '#441c66', '#5e2a88'] },
    warm: '#a0c0ff',
    decorate(p, S) {
      L0.decorate.call(this, p, S);
      const W = S.win; // the great mirror is cracked from a central impact
      for (const [a, l] of [[0.4, 1], [1.3, 0.8], [2.2, 0.9], [3.0, 0.7], [3.9, 1], [4.8, 0.85], [5.6, 0.75]]) for (let k = 2; k < W.r * l; k++) p.set(W.cx + Math.cos(a) * k + (k % 4 === 0 ? 1 : 0), W.top + W.r * 1.1 + Math.sin(a) * k, k % 3 ? '#1a1028' : '#e8e0ff');
    },
    anim(g, t, S) {
      for (const [i, [x, y]] of S.candles.entries()) { const by = y + Math.round(Math.sin(t * 1.3 + i * 1.7) * 2); g.fillStyle = '#d0d8f0'; g.fillRect(x - 1, by, 3, 6); flame(g, x, by - 1, 5, t, i * 1.9, BLUE); }
      const W = S.win;
      additive(g, () => glow(g, W.cx, W.top + W.r, W.r * 1.3, '#8a6ad0', 0.14 + 0.05 * Math.sin(t * 2)));
      for (let i = 0; i < 9; i++) { // mirror shards orbiting the hall
        const a = t * 0.25 + (i / 9) * Math.PI * 2, x = S.cx + Math.cos(a) * S.w * 0.36, y = S.h * 0.32 + Math.sin(a) * S.h * 0.1 + Math.sin(t * 2 + i) * 2, f = Math.floor(t * 3 + i) % 3;
        g.fillStyle = '#2a2050'; g.fillRect(Math.round(x) - 2, Math.round(y) - 3, 4 + f, 6 - f); g.fillStyle = '#c8d8ff'; g.fillRect(Math.round(x) - 1, Math.round(y) - 2, 2 + f, 4 - f);
        if ((t * 1.7 + i * 0.37) % 1 < 0.08) star(g, x, y - 1, 2, '#ffffff');
      }
      motes(g, t, S, 22, '#d0c8ff', [S.w * 0.2, S.h * 0.05, S.w * 0.8, S.h * 0.8]);
    },
  };
  const tower_boss = {
    ...T0,
    ramps: { ...T0.ramps, sky: ['#060208', '#12040e', '#200818', '#300c26', '#461436', '#5e1c48', '#7a2a5a'], neb: ['#1a0418', '#3a0a30', '#6a1a50', '#a03a70', '#e070a0'], rune: ['#3a0a20', '#8a1a40', '#d03a5a', '#ff8a9a', '#fff0f0'] },
    warm: '#ff8ab0',
    decorate(p, S) {
      T0.decorate.call(this, p, S);
      // the moon is swallowed: a black sun with a burning corona
      const x = Math.round(S.w * 0.5), y = Math.round(S.h * 0.17), r = Math.round(S.w * 0.09);
      for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2, l = r + 3 + (k % 4 === 0 ? 4 : k % 2 ? 1 : 2); for (let q = r; q < l; q++) p.set(x + Math.cos(a) * q, y + Math.sin(a) * q, q < r + 2 ? '#fff0c0' : '#ff8a6a'); }
      p.ell(x, y, r, r, '#05020a');
      p.ball(Math.round(S.w * 0.72), Math.round(S.h * 0.14), 10, 10, this.ramps.sky.slice(0, 4), { hi: false });
    },
    anim(g, t, S) {
      const x0 = S.w * 0.5, y0 = S.h * 0.17;
      additive(g, () => { glow(g, x0, y0, S.w * 0.2, '#ff4a6a', 0.18 + 0.06 * Math.sin(t * 1.7)); for (let i = 0; i < 30; i++) { const a = t * 0.35 + rnd(101, i) * Math.PI * 2, d = S.w * (0.12 + rnd(102, i) * 0.25) * (1 - ((t * 0.05 + rnd(103, i)) % 1) * 0.6); alpha(g, 0.6, () => px(g, x0 + Math.cos(a) * d, y0 + Math.sin(a) * d * 0.55, i % 3 ? '#ffb0c8' : '#ffffff', 1)); } });
      T0.anim.call(this, g, t, S);
      const k = t % 3.1;
      if (k < 0.1) alpha(g, 0.22, () => { g.fillStyle = '#ffc0d0'; g.fillRect(0, 0, S.w, S.hz - 14); });
    },
  };
  return { crypt_boss, library_boss, tower_boss };
}
