// Arena themes: geometry/material functions for the baked plate + the live animation layer.
// Geometry is expressed in fractions of the arena size so any rect works (designed at 216×212).
import { flame, motes, glow, additive, alpha, rnd, star, px, disc } from './arena.js';
import { C } from './pix.js';
import { OUT } from './palette.js';

const H2 = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
const frac = (v) => v - Math.floor(v);
const FIRE = ['#c8401a', '#ff9a2a', '#ffe070', '#ffffff'];

/** Room shell shared by crypt + library: back wall, two side walls, perspective floor. */
function room(w, h, o = {}) {
  const S = { w, h, cx: w / 2, hz: Math.round(h * 0.56), yh: h * 0.4, b0: Math.round(w * 0.21), b1: Math.round(w * 0.79), lights: [] };
  S.floorAt = (x) => (x < S.b0 ? h * 0.86 + (S.hz - h * 0.86) * (x / S.b0) : x > S.b1 ? h * 0.86 + (S.hz - h * 0.86) * ((w - x) / (w - S.b1)) : S.hz);
  S.pillar = o.pillar || Math.round(w * 0.085);
  return S;
}
/** Region of a pixel: 'pillarL/R', 'back', 'sideL/R', 'floor' with local coords. */
function region(x, y, S) {
  if (x < S.pillar) return ['pillar', x / S.pillar];
  if (x >= S.w - S.pillar) return ['pillar', (S.w - 1 - x) / S.pillar];
  if (y >= S.floorAt(x)) return ['floor'];
  if (x < S.b0) return ['side', x / S.b0, y / S.floorAt(x)];
  if (x > S.b1) return ['side', (S.w - x) / (S.w - S.b1), y / S.floorAt(x)];
  return ['back'];
}
/** Perspective floor tiles: returns [isMortar, col, row, depth 0..1]. */
function floorTile(x, y, S, cols = 6, rows = 9) {
  const d = y - S.yh, d1 = d + 1, u = (x - S.cx) / d, u1 = (x + 1 - S.cx) / d;
  const r = rows * 40 / d, r1 = rows * 40 / d1;
  const c = u * cols, c1 = u1 * cols;
  const mortar = Math.floor(r) !== Math.floor(r1) || Math.floor(c) !== Math.floor(c1);
  return [mortar, Math.floor(c + (Math.floor(r) % 2) * 0.5), Math.floor(r), (y - S.hz) / (S.h - S.hz)];
}
function bricks(x, y, bw, bh, lvl, seed) {
  const row = Math.floor(y / bh), off = (row % 2) * (bw >> 1), col = Math.floor((x + off) / bw);
  if (y % bh === bh - 1 || (x + off) % bw === bw - 1) return lvl - 0.13;
  return lvl + H2(row + seed, col) * 0.1 + (y % bh === 0 ? 0.07 : 0);
}

// ─────────────────────────── crypt ───────────────────────────
const crypt = {
  ramps: {
    stone: ['#0c0a14', '#18142a', '#26203c', '#363050', '#4c4668', '#6a6488', '#9894b4'],
    void: ['#04060a', '#081016', '#0c1a20', '#12282c', '#1c3e3e', '#2e5c54'],
    moss: ['#0c140c', '#16261a', '#203a22', '#30522c', '#4a7036'],
    bone: ['#2a2224', '#4a4040', '#7a6e64', '#b0a48c', '#dcd2b8'],
  },
  warm: '#ff9a4a',
  setup(w, h) {
    const S = room(w, h);
    S.arch = { cx: w / 2, top: Math.round(h * 0.13), r: Math.round(w * 0.16) };
    S.torches = [[Math.round(S.pillar * 0.55), Math.round(h * 0.3)], [w - Math.round(S.pillar * 0.55) - 1, Math.round(h * 0.3)]];
    S.lights = [
      { x: S.torches[0][0], y: S.torches[0][1], r: w * 0.3, k: 0.42, warm: 1 }, { x: S.torches[1][0], y: S.torches[1][1], r: w * 0.3, k: 0.42, warm: 1 },
      { x: w / 2, y: S.hz - 8, r: w * 0.2, ry: 0.7, k: 0.28 },
    ];
    return S;
  },
  mat(x, y, S) {
    const [reg, a, b] = region(x, y, S), A = S.arch;
    if (reg === 'pillar') {
      const lvl = 0.18 + Math.sin(a * Math.PI) * 0.14 - (a < 0.15 ? 0.08 : 0);
      if (y > S.h * 0.86 || (y > S.h * 0.08 && y < S.h * 0.12)) return ['stone', lvl + 0.05 + (y % 6 === 0 ? 0.06 : 0)];
      return ['stone', y % 14 === 13 ? lvl - 0.12 : lvl];
    }
    if (reg === 'floor') {
      const [m, c, r, d] = floorTile(x, y, S);
      if (m) return ['stone', 0.05 + d * 0.02];
      const mossy = H2(c * 3, r) > 0.84 && (H2(x >> 2, y >> 2) > 0.4);
      return [mossy ? 'moss' : 'stone', 0.2 + H2(c, r) * 0.1 - d * 0.08 + (H2(x, y) > 0.93 ? 0.05 : 0)];
    }
    if (reg === 'side') {
      const rows = 14, bottom = S.floorAt(x), rh = bottom / rows, v = y / rh;
      const depth = 1 / (1.15 - a), cc = depth * 3 + (Math.floor(v) % 2) * 0.5;
      const xn = x < S.cx ? x + 1 : x - 1, c2 = (1 / (1.15 - (x < S.cx ? xn / S.b0 : (S.w - xn) / (S.w - S.b1)))) * 3 + (Math.floor(v) % 2) * 0.5;
      const mortar = frac(v) * rh < 1 || Math.floor(cc) !== Math.floor(c2);
      const pil = Math.abs(a - 0.55) < 0.07;
      if (pil) return ['stone', 0.2 + (a - 0.48) * 1.2];
      return ['stone', mortar ? 0.06 : 0.14 + H2(Math.floor(v), Math.floor(cc)) * 0.08 + a * 0.04];
    }
    // back wall + arch
    const dx = x - A.cx, inArch = Math.abs(dx) < A.r && y > A.top + A.r - Math.sqrt(A.r * A.r - dx * dx);
    const ring = Math.abs(dx) < A.r + 5 && y > A.top + A.r - Math.sqrt(Math.max(0, (A.r + 5) ** 2 - dx * dx));
    if (inArch) { const k = (y - A.top) / (S.hz - A.top); return ['void', 0.04 + k * k * 0.42 + (Math.abs(dx) < A.r * 0.5 ? 0.04 : 0)]; }
    if (ring) {
      const ang = Math.atan2(y - (A.top + A.r), dx), seg = Math.floor((ang + Math.PI) * 4.2);
      const ang1 = Math.atan2(y - (A.top + A.r), dx + 1), seg1 = Math.floor((ang1 + Math.PI) * 4.2);
      return ['stone', seg !== seg1 && y < A.top + A.r ? 0.08 : 0.3 + H2(seg, 1) * 0.06];
    }
    return ['stone', bricks(x, y, 14, 7, 0.17, 3)];
  },
  decorate(p, S) {
    const { w, h } = S, out = C(OUT), r = this.ramps;
    // skull niches either side of the arch
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const nx = Math.round(S.cx + s * (S.arch.r + 20 + k * 2)), ny = Math.round(h * (0.22 + k * 0.17));
      p.rect(nx - 6, ny - 5, 13, 10, r.stone[0]); p.rect(nx - 5, ny - 4, 11, 8, r.void[1]);
      p.ball(nx, ny + 1, 3.5, 3, r.bone.slice(1), { hi: true }); p.set(nx - 1, ny + 1, out); p.set(nx + 1, ny + 1, out); p.rect(nx - 1, ny + 3, 3, 1, r.bone[1]);
      p.rect(nx - 6, ny + 5, 13, 1, r.stone[4]);
    }
    // torch sconces
    for (const [x, y] of S.torches) { p.rect(x - 3, y + 1, 7, 2, '#2a2228'); p.rect(x - 2, y + 3, 5, 4, '#3a3038'); p.rect(x - 1, y + 7, 3, 5, '#2a2228'); p.rect(x - 2, y, 5, 1, '#5a4a40'); }
    // cobwebs in the upper corners of the back wall
    for (const s of [0, 1]) {
      const x0 = s ? S.b1 : S.b0, dir = s ? -1 : 1;
      for (let i = 0; i < 4; i++) { const len = 10 + i * 4; for (let k = 0; k < len; k++) { const a = (i / 4) * 1.3 + 0.1; p.set(x0 + dir * Math.cos(a) * k, Math.sin(a) * k + 1, (k % 5) ? 0 : '#8a8aa0'); } }
      for (const rr of [5, 9, 13]) for (let a = 0.1; a < 1.4; a += 0.08) if (rnd(rr, a * 10 | 0) > 0.25) p.set(x0 + dir * Math.cos(a) * rr, Math.sin(a) * rr + 1, '#6a6a80');
    }
    // hanging chains
    for (const cx of [Math.round(w * 0.32), Math.round(w * 0.7)]) for (let y = 0; y < h * 0.2 + (cx % 7); y += 3) { p.set(cx, y, '#4a4458'); p.set(cx, y + 1, '#2a2638'); p.set(cx + (y % 6 ? 1 : -1), y + 2, '#5a5468'); }
    // bones on the floor
    for (let i = 0; i < 5; i++) {
      const x = Math.round(w * (0.24 + rnd(4, i) * 0.52)), y = Math.round(S.hz + 6 + rnd(5, i) * (h - S.hz) * 0.5);
      if (Math.abs(x - S.cx) < 18) continue;
      p.rect(x - 3, y, 7, 1, r.bone[3]); p.set(x - 4, y - 1, r.bone[4]); p.set(x + 4, y - 1, r.bone[4]); p.set(x - 4, y + 1, r.bone[2]); p.set(x + 4, y + 1, r.bone[2]);
    }
  },
  anim(g, t, S) {
    for (const [i, [x, y]] of S.torches.entries()) flame(g, x, y - 1, 9, t, i * 2.3, FIRE);
    additive(g, () => { for (const [i, [x, y]] of S.torches.entries()) { const a = 0.022 + 0.008 * Math.sin(t * 11 + i * 2) + 0.005 * Math.sin(t * 23 + i); for (let k = 1; k <= 6; k++) alpha(g, a, () => disc(g, x, y + 4, S.w * 0.035 * k, '#ff8a3a')); } });
    // drifting mist in the arch
    const A = S.arch;
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.05 + rnd(31, i)) % 1, x = A.cx - A.r + ph * A.r * 2, y = S.hz - 3 - rnd(32, i) * 16;
      alpha(g, Math.sin(ph * Math.PI) * 0.18, () => additive(g, () => disc(g, x, y, 4 + rnd(33, i) * 4, '#3a7a6a')));
    }
    motes(g, t, S, 26, '#ffd8a0', [0, S.h * 0.1, S.w, S.h * 0.85]);
  },
};

// ─────────────────────────── library ───────────────────────────
const BOOKS = ['#6a1a24', '#1e3a6a', '#2a5a2a', '#7a5a1a', '#4a2a5a', '#8a3a1a', '#1a4a4a', '#5a5a6a'];
const library = {
  ramps: {
    wood: ['#100806', '#1e120c', '#2e1c12', '#422a1a', '#5a3a24', '#7a5232', '#a07040'],
    plank: ['#120a08', '#20140e', '#321f14', '#46301c', '#5e4226', '#7a5832'],
    carpet: ['#1a0610', '#2e0a1a', '#4a1226', '#6a1c34', '#8a2a44'],
    window: ['#081030', '#102050', '#1a3478', '#2a52a0', '#5a86d0', '#a8c8f0'],
    stone: ['#0e0c16', '#1a1828', '#2a263c', '#3a3652', '#4e4a6a'],
  },
  warm: '#ffb060',
  setup(w, h) {
    const S = room(w, h);
    S.win = { cx: w / 2, top: Math.round(h * 0.1), r: Math.round(w * 0.12) };
    S.candles = [[w * 0.27, h * 0.36], [w * 0.4, h * 0.2], [w * 0.62, h * 0.24], [w * 0.74, h * 0.38], [w * 0.5, h * 0.12]].map(([x, y]) => [Math.round(x), Math.round(y)]);
    S.lights = S.candles.map(([x, y]) => ({ x, y, r: w * 0.16, k: 0.2, warm: 1 })).concat([{ x: w / 2, y: h * 0.3, r: w * 0.2, k: 0.25 }]);
    return S;
  },
  mat(x, y, S) {
    const [reg, a] = region(x, y, S), W = S.win;
    if (reg === 'pillar') return ['wood', 0.2 + Math.sin(a * Math.PI) * 0.2 + ((y % 24) < 2 ? 0.1 : 0) - (a < 0.12 ? 0.1 : 0)];
    if (reg === 'floor') {
      if (Math.abs((x - S.cx) / (y - S.yh)) < 0.34) { const edge = Math.abs((x - S.cx) / (y - S.yh)) > 0.29; return ['carpet', edge ? 0.62 : 0.3 + ((y + (x >> 2)) % 9 === 0 ? 0.1 : 0)]; }
      const d = y - S.yh, u = (x - S.cx) / d * 9, u1 = (x + 1 - S.cx) / d * 9, r = 260 / d;
      const m = Math.floor(u) !== Math.floor(u1) || Math.floor(r + Math.floor(u) * 0.37) !== Math.floor(260 / (d + 1) + Math.floor(u) * 0.37);
      return ['plank', m ? 0.05 : 0.22 + H2(Math.floor(u), Math.floor(r + Math.floor(u) * 0.37)) * 0.1];
    }
    const dx = x - W.cx;
    if (reg === 'back' && Math.abs(dx) < W.r && y > W.top + W.r - Math.sqrt(W.r * W.r - dx * dx) && y < S.hz - 18) {
      const mull = Math.abs(dx) < 1 || (y - W.top) % 16 === 0;
      return mull ? ['wood', 0.12] : ['window', 0.25 + (1 - (y - W.top) / (S.hz - W.top)) * 0.35 + (H2(x, y) > 0.985 ? 0.4 : 0)];
    }
    if (reg === 'back' && Math.abs(dx) < W.r + 3 && y > W.top + W.r - Math.sqrt(Math.max(0, (W.r + 3) ** 2 - dx * dx)) && y < S.hz - 15) return ['wood', 0.42];
    // shelves: rows of book spines
    const side = reg === 'side', sh = side ? S.floorAt(x) / 9 : 13, yy = side ? y / sh : y / 13, row = Math.floor(yy), fy = frac(yy) * sh;
    if (fy < 2) return ['wood', fy < 1 ? 0.48 : 0.15];
    const bx = side ? Math.floor(1 / (1.15 - a) * 9) : Math.floor((x + row * 3) / 3), gone = H2(bx, row * 7) > 0.9;
    if (gone) return ['wood', 0.04];
    const tall = fy > 3 + H2(bx, row) * 3;
    return tall ? ['book' + (Math.floor(H2(bx * 5, row) * 8)), 0.25 + ((x % 3) === 0 ? 0.12 : 0)] : ['wood', 0.06];
  },
  decorate(p, S) {
    // floating paper motes are animated; here: two lecterns at the sides of the carpet
    const { w, h } = S;
    for (const s of [-1, 1]) {
      const x = Math.round(S.cx + s * w * 0.27), y = Math.round(S.hz + h * 0.1);
      p.rect(x - 2, y - 12, 4, 12, '#2e1c12'); p.rect(x - 1, y - 12, 1, 12, '#5a3a24');
      p.rect(x - 7, y - 16, 14, 4, '#422a1a'); p.rect(x - 6, y - 17, 12, 1, '#e8dcc0'); p.rect(x - 7, y, 14, 2, '#1e120c');
    }
  },
  anim(g, t, S) {
    for (const [i, [x, y]] of S.candles.entries()) {
      const by = y + Math.round(Math.sin(t * 1.3 + i * 1.7) * 2);
      g.fillStyle = '#e8dcc0'; g.fillRect(x - 1, by, 3, 6); g.fillStyle = '#b8a888'; g.fillRect(x + 1, by, 1, 6);
      flame(g, x, by - 1, 5, t, i * 1.9, ['#c8601a', '#ffb040', '#fff0a0', '#ffffff']);
    }
    for (let i = 0; i < 6; i++) { // drifting pages
      const ph = (t * 0.06 + rnd(41, i)) % 1, x = (rnd(42, i) * S.w + ph * 40) % S.w, y = S.h * 0.1 + ph * S.h * 0.6 + Math.sin(t * 2 + i) * 3;
      const f = Math.floor(t * 4 + i) % 2; g.fillStyle = '#d8ccb0'; g.fillRect(Math.round(x), Math.round(y), f ? 3 : 2, f ? 2 : 3); g.fillStyle = '#a89878'; g.fillRect(Math.round(x), Math.round(y) + (f ? 1 : 2), f ? 3 : 2, 1);
    }
    motes(g, t, S, 18, '#ffe8b0', [S.w * 0.25, S.h * 0.05, S.w * 0.75, S.h * 0.7]);
  },
};
for (let i = 0; i < 8; i++) { const b = BOOKS[i]; library.ramps['book' + i] = ['#0c0608', b, b.replace(/[0-9a-f]{2}/gi, (m) => Math.min(255, parseInt(m, 16) + 40).toString(16).padStart(2, '0')), '#e8d8b0']; }

// ─────────────────────────── tower ───────────────────────────
const tower = {
  ramps: {
    sky: ['#05040e', '#0a0820', '#120e34', '#1c164a', '#2a1e60', '#3a2a74', '#4e3a88'],
    stone: ['#0c0a16', '#1a1628', '#28223c', '#383052', '#4c446a', '#686088', '#9088b0'],
    rune: ['#1a1450', '#3a3aa0', '#6a7ae0', '#a8c0ff', '#e8f0ff'],
    neb: ['#120a2a', '#2a1450', '#4a2070', '#7a3a90', '#a85aa8'],
  },
  warm: '#a0b8ff',
  setup(w, h) {
    const S = { w, h, cx: w / 2, hz: Math.round(h * 0.5), yh: h * 0.36, pillar: Math.round(w * 0.08), lights: [] };
    S.braziers = [[Math.round(w * 0.2), Math.round(h * 0.52)], [Math.round(w * 0.8), Math.round(h * 0.52)]];
    S.lights = S.braziers.map(([x, y]) => ({ x, y: y - 6, r: w * 0.22, k: 0.32, warm: 1 }));
    return S;
  },
  mat(x, y, S) {
    const { w, h, hz } = S, a = x < S.pillar ? x / S.pillar : (w - 1 - x) / S.pillar;
    if ((x < S.pillar || x >= w - S.pillar) && y > h * (x < S.pillar ? 0.12 : 0.2)) return ['stone', 0.2 + Math.sin(a * Math.PI) * 0.16 + (y % 12 === 11 ? -0.1 : 0)];
    if (y < hz - 14) { // night sky: nebula bands + distant peaks
      const band = Math.exp(-(((y - h * 0.18) - (x - S.cx) * 0.3) ** 2) / 300), band2 = Math.exp(-(((y - h * 0.3) + (x - S.cx) * 0.2) ** 2) / 120);
      const peak = hz - 16 - Math.abs(Math.sin(x * 0.035 + 0.6) * 22 + Math.sin(x * 0.11 + 1) * 6);
      if (y > peak) return ['stone', 0.13 - (y - peak) * 0.003 + (y === Math.ceil(peak) ? 0.14 : 0)];
      if (band2 > 0.2) return ['neb', 0.05 + band2 * 0.45 + (H2(x >> 3, y >> 2) - 0.5) * 0.12];
      return ['sky', 0.15 + (y / hz) * 0.35 + band * 0.25 + (H2(x >> 2, y >> 2) > 0.7 ? band * 0.12 : 0)];
    }
    if (y < hz) { // battlements
      const k = Math.floor(x / 12) % 2, top = k ? hz - 14 : hz - 8;
      if (y < top) return ['sky', 0.4 + (y / hz) * 0.2];
      return ['stone', y === top ? 0.5 : bricks(x, y, 12, 5, 0.25, 9)];
    }
    // round platform with a rune ring
    const d = y - S.yh, ex = (x - S.cx) / (w * 0.5), ey = (y - (hz + (h - hz) * 0.42)) / ((h - hz) * 0.5), rr = Math.sqrt(ex * ex + ey * ey);
    if (rr > 0.97 && rr < 1.06) return ['stone', rr < 0.99 ? 0.5 : 0.32 - (rr - 0.99) * 2];
    if (Math.abs(rr - 0.78) < 0.025) return ['rune', 0.5];
    if (Math.abs(rr - 0.7) < 0.015) return ['rune', 0.35];
    if (rr > 0.71 && rr < 0.765) { const g = Math.atan2(ey, ex) * 24 / Math.PI, f = frac(g); if (Math.floor(g) % 2 === 0 && f > 0.3 && f < 0.7 && H2(Math.floor(g), 3) > 0.3) return ['rune', 0.28]; }
    if (Math.abs(rr - 0.3) < 0.012) return ['rune', 0.22];
    const ang = Math.atan2(ey, ex), seg = Math.floor(ang * 5), ring = Math.floor(rr * 5);
    const m = Math.floor((Math.atan2(ey, ex + 1 / (w * 0.5))) * 5) !== seg || Math.floor(Math.sqrt((ex) ** 2 + ((y + 1 - (hz + (h - hz) * 0.42)) / ((h - hz) * 0.5)) ** 2) * 5) !== ring;
    return ['stone', m ? 0.08 : 0.2 + H2(seg, ring) * 0.1 - (d / h) * 0.05];
  },
  decorate(p, S) {
    for (let i = 0; i < 90; i++) { const x = Math.floor(rnd(51, i) * S.w), y = Math.floor(rnd(52, i) * (S.hz - 16)); if (!p.get(x, y) || x < S.pillar || x > S.w - S.pillar) continue; p.set(x, y, rnd(53, i) > 0.8 ? '#ffffff' : '#8a88c0'); }
    // moon
    p.ball(Math.round(S.w * 0.72), Math.round(S.h * 0.14), 9, 9, ['#8a84a8', '#b8b4d0', '#dcdaf0', '#f8f8ff'], { hi: false });
    p.ell(Math.round(S.w * 0.72) + 4, Math.round(S.h * 0.14) - 3, 7.5, 7.5, '#120e34');
    for (const [x, y] of S.braziers) { p.rect(x - 5, y - 4, 11, 3, '#383052'); p.rect(x - 3, y - 1, 7, 2, '#28223c'); p.rect(x - 1, y + 1, 3, 9, '#1a1628'); p.rect(x - 4, y + 9, 9, 2, '#28223c'); }
  },
  anim(g, t, S) {
    for (let i = 0; i < 14; i++) { const x = Math.floor(rnd(61, i) * S.w), y = Math.floor(rnd(62, i) * (S.hz - 18)); if (Math.sin(t * (1 + rnd(63, i) * 2) + i * 2) > 0.6) star(g, x, y, 1, '#c8d0ff'); }
    for (const [i, [x, y]] of S.braziers.entries()) flame(g, x, y - 4, 8, t, i * 3.1, ['#3a4ac0', '#7a9aff', '#d0e0ff', '#ffffff']);
    const flash = (t % 7.3) < 0.12 || ((t % 7.3) > 0.2 && (t % 7.3) < 0.27);
    if (flash) { alpha(g, 0.18, () => { g.fillStyle = '#c8d0ff'; g.fillRect(0, 0, S.w, S.hz - 14); }); }
    for (let i = 0; i < 4; i++) { // floating rune stones
      const x = S.w * (0.3 + i * 0.14), y = S.hz - 30 - i % 2 * 12 + Math.sin(t * 1.2 + i) * 3;
      disc(g, x, y, 2, '#4c446a'); px(g, x - 1, y - 1, '#a8c0ff', 1);
      additive(g, () => glow(g, x, y, 4, '#6a7ae0', 0.3));
    }
    // the platform's rune ring breathes; a bright arc runs round it
    const cy = S.hz + (S.h - S.hz) * 0.42, rx = S.w * 0.5 * 0.78, ry = (S.h - S.hz) * 0.5 * 0.78;
    additive(g, () => { for (let i = 0; i < 40; i++) { const a = t * 0.6 + i * 0.02; alpha(g, (1 - i / 40) * 0.8, () => px(g, S.cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, '#e8f0ff', 1)); } alpha(g, 0.05 + 0.03 * Math.sin(t * 1.5), () => disc(g, S.cx, cy, ry * 0.9, '#6a7ae0')); });
    motes(g, t, S, 14, '#a8c0ff', [0, S.hz, S.w, S.h]);
  },
};

export const THEMES = { crypt, library, tower };
