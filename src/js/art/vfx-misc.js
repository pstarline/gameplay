// One-shot and utility effects: hit, death, dodge, heal, shield, fizzle, telegraph,
// enemy projectiles, combos, reactions and the generic fallback.
import { E, rnd, TAU, px, line, disc, ring, arc, star, glow, spr, alpha, env, burst, zig } from './vfx-kit.js';

const PART = { fire: 'ember', ice: 'snow', water: 'drop', wind: 'feather', earth: 'rock', lightning: 'spark', light: 'mote', shadow: 'smoke', nature: 'leaf', arcane: 'rune2' };

export function hit(el) {
  return (g, fx, t, p) => {
    const R = E(el).r, r = (fx.radius || 8);
    alpha(g, 1 - p, () => {
      if (p < 0.25) { glow(g, fx.x, fx.y, r + 4, R[3], 0.8); disc(g, fx.x, fx.y, Math.round(r * 0.6 * (1 - p * 2)), '#ffffff'); }
      ring(g, fx.x, fx.y, 2 + r * p * 1.4, R[4], p < 0.5 ? 2 : 1);
      for (let i = 0; i < 6; i++) { const a = rnd(fx.seed, i) * TAU, d0 = 2 + r * p, d1 = d0 + 4 * (1 - p); line(g, fx.x + Math.cos(a) * d0, fx.y + Math.sin(a) * d0, fx.x + Math.cos(a) * d1, fx.y + Math.sin(a) * d1, i % 2 ? R[4] : '#ffffff', 1); }
      burst(g, fx, el, p, 5, r * 1.6, PART[el], { grav: el === 'earth' || el === 'water' ? 8 : 0 });
    });
  };
}

export const MISC = {
  death(g, fx, t, p) {
    const r = fx.radius || 8;
    alpha(g, 1 - p * p, () => {
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(fx.seed, i), d = r * (0.4 + p * 1.2); disc(g, fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d * 0.6 - p * 4, Math.max(1, 4 - p * 4), i % 2 ? '#d8d0e8' : '#a098b8'); }
      ring(g, fx.x, fx.y, r * p * 1.6, '#ffffff', 1);
      const sy = fx.y - 4 - p * 22; disc(g, fx.x, sy, 2, '#e0f0ff'); px(g, fx.x, sy + 3, '#a0c8ff'); px(g, fx.x + Math.round(Math.sin(p * 12)), sy + 5, '#80a8e0');
      if (p < 0.3) star(g, fx.x, fx.y, 6 - Math.round(p * 12), '#ffffff');
    });
  },
  dodge(g, fx, t, p) {
    const a = fx.angle || 0;
    alpha(g, 1 - p, () => {
      for (let i = 0; i < 4; i++) { const d = -4 - i * 5 - p * 8; disc(g, fx.x + Math.cos(a) * d + (rnd(fx.seed, i) - 0.5) * 4, fx.y + Math.sin(a) * d + 2 - p * 3, Math.max(1, 3 - i * 0.5 - p * 2), i % 2 ? '#c8bca8' : '#e8e0d0'); }
      for (let k = -1; k <= 1; k++) line(g, fx.x - Math.cos(a) * 6 - Math.sin(a) * k * 5, fx.y - 6 - Math.sin(a) * 6 + Math.cos(a) * k * 5, fx.x - Math.cos(a) * (14 + p * 6) - Math.sin(a) * k * 5, fx.y - 6 - Math.sin(a) * (14 + p * 6) + Math.cos(a) * k * 5, '#ffffff', 1);
    });
  },
  heal(g, fx, t, p) {
    const r = fx.radius || 10;
    alpha(g, env(p, 0.05, 0.4), () => {
      glow(g, fx.x, fx.y - 6, r + 4, '#7aff9a', 0.4);
      ring(g, fx.x, fx.y, r * (0.5 + p * 0.6), '#9affb0', 1);
      for (let i = 0; i < 6; i++) { const x = fx.x + (rnd(fx.seed, i) - 0.5) * r * 2, y = fx.y - 2 - ((p * 1.3 + rnd(fx.seed, i + 4)) % 1) * 22, c = i % 2 ? '#7aff9a' : '#fff6a0'; line(g, x - 1, y, x + 1, y, c, 1); line(g, x, y - 1, x, y + 1, c, 1); }
    });
  },
  shield(g, fx, t, p) {
    const r = fx.radius || 12, c = fx.color || '#8ad8ff';
    alpha(g, env(p, 0.05, 0.35), () => {
      alpha(g, 0.2, () => disc(g, fx.x, fx.y, r, c));
      for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU + t * 0.5, a1 = (i + 1) / 6 * TAU + t * 0.5; line(g, fx.x + Math.cos(a0) * r, fx.y + Math.sin(a0) * r, fx.x + Math.cos(a1) * r, fx.y + Math.sin(a1) * r, c, 1); }
      ring(g, fx.x, fx.y, r - 2, '#ffffff', 1);
      arc(g, fx.x, fx.y, r - 3, 3.7, 4.5, '#ffffff', 2);
      if (p < 0.2) ring(g, fx.x, fx.y, r + 2 + p * 20, '#ffffff', 1);
    });
  },
  fizzle(g, fx, t, p) {
    alpha(g, 1 - p, () => {
      for (let i = 0; i < 5; i++) { const a = rnd(fx.seed, i) * TAU, d = 2 + p * 8; disc(g, fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d * 0.6 - p * 8, Math.max(1, 3.5 - p * 2), i % 2 ? '#8a8098' : '#b8b0c4'); }
      if (p < 0.5) for (let i = 0; i < 3; i++) px(g, fx.x + (rnd(fx.seed, i + 9) - 0.5) * 12, fx.y - p * 14 - i * 2, i % 2 ? '#d0c8a0' : '#ffffff');
      line(g, fx.x - 3, fx.y - 10 - p * 6, fx.x - 1, fx.y - 12 - p * 6, '#6a6078', 1); line(g, fx.x - 1, fx.y - 12 - p * 6, fx.x + 2, fx.y - 10 - p * 6, '#6a6078', 1);
    });
  },
  telegraph(g, fx, t, p) {
    const pul = 0.55 + 0.45 * Math.abs(Math.sin(t * 10));
    if (fx.x2 !== undefined && fx.y2 !== undefined && fx.width) {
      const dx = fx.x2 - fx.x, dy = fx.y2 - fx.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * fx.width / 2, ny = dx / l * fx.width / 2;
      alpha(g, 0.18 + 0.2 * p, () => { for (let s = -fx.width / 2; s <= fx.width / 2; s++) line(g, fx.x + nx * s * 2 / fx.width, fx.y + ny * s * 2 / fx.width, fx.x + dx * p + nx * s * 2 / fx.width, fx.y + dy * p + ny * s * 2 / fx.width, '#ff2448', 1); });
      alpha(g, pul, () => { line(g, fx.x + nx, fx.y + ny, fx.x2 + nx, fx.y2 + ny, '#ff4a5a', 1); line(g, fx.x - nx, fx.y - ny, fx.x2 - nx, fx.y2 - ny, '#ff4a5a', 1); });
      return;
    }
    const r = fx.radius || 16;
    alpha(g, 0.16 + 0.14 * p, () => disc(g, fx.x, fx.y, r * p, '#ff2448'));
    alpha(g, pul, () => { ring(g, fx.x, fx.y, r, '#ff4a5a', 1); ring(g, fx.x, fx.y, Math.max(1, r * p), '#ffa0a8', 1); });
    if (p > 0.75 && Math.floor(t * 16) % 2) ring(g, fx.x, fx.y, r - 1, '#ffffff', 1);
  },
};

/** Enemy projectile: element core with a hostile red/magenta rim and spikes. */
export function eproj(el) {
  return (g, fx, t) => {
    const R = E(el).r, r = Math.max(2, fx.radius || 3), rot = t * 12;
    glow(g, fx.x, fx.y, r + 4, '#ff2a6a', 0.45);
    for (let i = 0; i < 4; i++) { const a = rot + i * TAU / 4; line(g, fx.x + Math.cos(a) * (r + 1), fx.y + Math.sin(a) * (r + 1), fx.x + Math.cos(a) * (r + 3), fx.y + Math.sin(a) * (r + 3), '#ff4a8a', 1); }
    disc(g, fx.x, fx.y, r + 1, '#7a0a3a'); disc(g, fx.x, fx.y, r, '#ff3a6a'); disc(g, fx.x, fx.y, r - 1, R[3]);
    px(g, fx.x - 1, fx.y - 1, '#ffffff', r > 3 ? 2 : 1);
  };
}

// Combo id → element pair (used when fx.a / fx.b are not provided).
const COMBO_EL = {
  firestorm: ['fire', 'wind'], meteor: ['fire', 'earth'], thunderwave: ['lightning', 'water'], steamburst: ['fire', 'water'], glacier: ['ice', 'earth'],
  icetide: ['ice', 'water'], diamonddust: ['ice', 'light'], lava: ['fire', 'earth'], fortress: ['earth', 'light'], tar: ['earth', 'shadow'], sandstorm: ['earth', 'wind'],
  frostgale: ['ice', 'wind'], thundertwister: ['lightning', 'wind'], pollenstorm: ['nature', 'wind'], tempest: ['water', 'wind'], judgement: ['lightning', 'light'],
  groundcurrent: ['lightning', 'earth'], sunbeam: ['fire', 'light'], lifelight: ['nature', 'light'], prism: ['light', 'arcane'], voidrift: ['shadow', 'arcane'],
  hellfire: ['fire', 'shadow'], blacktide: ['water', 'shadow'], liferain: ['water', 'nature'], cursedthorns: ['nature', 'shadow'], rootprison: ['nature', 'earth'],
  overload: ['lightning', 'arcane'], timefreeze: ['ice', 'arcane'], phantom: ['shadow', 'wind'],
};
export function combo(id) {
  return (g, fx, t, p) => {
    const pair = COMBO_EL[id] || ['fire', 'arcane'], a = E(fx.a || pair[0]), b = E(fx.b || pair[1]), r = (fx.radius || 26);
    alpha(g, env(p, 0.05, 0.4), () => {
      glow(g, fx.x, fx.y, r * 0.8, a.r[3], 0.45);
      for (let k = 0; k < 2; k++) { const C = k ? b : a, s = k ? -1 : 1, rr = r * (0.4 + p * 0.7) - k * 4; arc(g, fx.x, fx.y, rr, s * t * 6, s * t * 6 + 2.4, C.r[3], 3); arc(g, fx.x, fx.y, rr, s * t * 6 + Math.PI, s * t * 6 + Math.PI + 2.4, C.r[4], 2); }
      for (let i = 0; i < 14; i++) { const C = i % 2 ? b : a, ang = i / 14 * TAU + p * 5, d = r * p * (0.6 + rnd(fx.seed, i) * 0.6); spr(g, fx.a || pair[i % 2], PART[i % 2 ? (fx.b || pair[1]) : (fx.a || pair[0])], fx.x + Math.cos(ang) * d, fx.y + Math.sin(ang) * d); void C; }
      if (p < 0.3) { disc(g, fx.x, fx.y, 6 * (1 - p / 0.3) + 2, '#ffffff'); star(g, fx.x, fx.y, 10, b.r[4]); }
    });
  };
}

const REACT_COL = { electrocute: '#fff36a', explosion: '#ff7a2a', shatter: '#bfeeff', firestorm: '#ff9a3a', miasma: '#9ae04a', flashfreeze: '#a8ecff', purge: '#fff4b8', superconduct: '#a890ff', wildfire: '#ff6a2a', mud: '#a07a4a', toxicgale: '#b8f06a', steam: '#e8f0f8', thermal: '#ffb060', terror: '#b46cff', bloom: '#ff8ac8', unravel: '#ff74ea', conduct: '#8af0ff' };
export function reaction(id) {
  return (g, fx, t, p) => {
    const c = fx.color || REACT_COL[id] || '#ff70e0', r = (fx.radius || 22);
    alpha(g, 1 - p * p, () => {
      if (p < 0.2) glow(g, fx.x, fx.y, r, c, 0.8);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + rnd(fx.seed, i) * 0.3, d0 = r * p * 0.6, d1 = d0 + r * 0.5 * (1 - p); line(g, fx.x + Math.cos(a) * d0, fx.y + Math.sin(a) * d0, fx.x + Math.cos(a) * d1, fx.y + Math.sin(a) * d1, i % 2 ? c : '#ffffff', i % 2 ? 2 : 1); }
      ring(g, fx.x, fx.y, r * (0.3 + p), c, 2); ring(g, fx.x, fx.y, r * (0.15 + p * 0.7), '#ffffff', 1);
      if (id === 'electrocute' || id === 'conduct' || id === 'superconduct') for (let i = 0; i < 3; i++) zig(g, fx.x, fx.y, fx.x + Math.cos(i * 2.1) * r, fx.y + Math.sin(i * 2.1) * r, Math.floor(t * 30) + i, 3, [null, c], 3);
      if (p < 0.35) star(g, fx.x, fx.y, Math.round(8 * (1 - p)), c);
    });
  };
}

/** Generic burst in the colours of element el (unknown keys). */
export function generic(el) {
  return (g, fx, t, p) => {
    const R = E(el).r, r = fx.radius || 12;
    alpha(g, env(p, 0.05, 0.5), () => { glow(g, fx.x, fx.y, r, R[3], 0.4); ring(g, fx.x, fx.y, r * (0.3 + p * 0.7), R[4], 1); burst(g, fx, el, p, 8, r * 1.4, null); disc(g, fx.x, fx.y, Math.max(1, 3 * (1 - p)), '#ffffff'); });
  };
}
export { PART };
