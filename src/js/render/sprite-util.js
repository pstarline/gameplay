// Low-level helpers for the procedural sprite generator: seeded RNG, value
// noise, hue-shifted colour ramps and a material grid with pixel primitives.

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  return r;
}

/** 2D value noise in [0,1], smooth, seeded. */
export function makeNoise(seed) {
  const h = (x, y) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- colour ---------- */
export function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [128, 128, 128];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hslToRgb([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(clamp(v, 0, 1) * 255));
}
/** move hue h toward target by at most deg degrees, along the shorter way */
function hueToward(h, target, deg) {
  let d = ((target - h + 540) % 360) - 180;
  return h + clamp(d, -deg, deg);
}
export const mixRgb = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
export const rgbCss = (c, a = 1) => a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/**
 * Six-entry ramp: [outline, deep shadow, shadow, base, light, highlight].
 * Shadows slide toward blue-violet, highlights toward warm yellow.
 */
export function makeRamp(hex, opt = {}) {
  const [h0, s0, l0] = rgbToHsl(hexToRgb(hex));
  const sat = Math.max(s0, 0.1);
  const L = [Math.min(0.2, l0 * 0.38), l0 - 0.2, l0 - 0.1, l0, l0 + 0.1, l0 + 0.19];
  if (L[5] > 0.95) { const k = L[5] - 0.95; for (let i = 1; i < 6; i++) L[i] -= k * (i / 5); }
  for (let i = 4; i >= 1; i--) if (L[i] > L[i + 1] - 0.05) L[i] = L[i + 1] - 0.05;
  for (let i = 1; i < 6; i++) L[i] = clamp(L[i], 0.07 + i * 0.03, 0.96);
  L[0] = Math.min(L[0], L[1] - 0.07);
  const cool = opt.cool ?? 250, warm = opt.warm ?? 52;
  const H = [hueToward(h0, cool, 28), hueToward(h0, cool, 18), hueToward(h0, cool, 9), h0,
    hueToward(h0, warm, 7), hueToward(h0, warm, 15)];
  const S = [sat * 0.85 + 0.08, sat * 1.02 + 0.05, sat + 0.03, s0, s0 * 0.95, s0 * 0.8];
  return L.map((l, i) => hslToRgb([H[i], clamp(S[i], 0, 1), clamp(l, 0.03, 0.97)]));
}
/** Glow ramp: bright, saturated, nearly white core. */
export function glowRamp(hex) {
  let [h, s, l] = rgbToHsl(hexToRgb(hex));
  if (s < 0.25 || l < 0.2) { h = 175; s = 0.85; }
  return [[h, s, 0.3], [h, s, 0.45], [h, s, 0.58], [h, s, 0.68], [h, s * 0.8, 0.82], [h, s * 0.5, 0.94]].map(hslToRgb);
}

/* ---------- material grid ---------- */
export const M = { NONE: 0, BODY: 1, FIN: 2, SKIN: 3, ACC: 4, BONE: 5, GLOW: 6, TEETH: 7, MOUTH: 8, GOLD: 9, SCAR: 10, GEM: 11 };
export const F = { NOLINE: 1, FLAT: 2, BACK: 4, RAY: 8 }; // no outline, keep tone, behind (darker), fin ray

export class Grid {
  constructor(w, h) {
    this.w = w; this.h = h;
    const n = w * h;
    this.m = new Uint8Array(n);        // material
    this.r = new Uint8Array(n).fill(255); // ramp override (255 = by material)
    this.t = new Int8Array(n);         // tone offset
    this.f = new Uint8Array(n);        // flags
    this.fin = new Uint8Array(n);      // fin record id + 1
    this.u = new Float32Array(n).fill(-1);
    this.v = new Float32Array(n);
    this.fins = [];
    this.halo = [];                    // [x,y] glow halo pixels
  }
  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.inb(x, y) ? this.m[y * this.w + x] : 0; }
  set(x, y, mat, o = {}) {
    x |= 0; y |= 0;
    if (!this.inb(x, y)) return false;
    const i = y * this.w + x;
    if (this.m[i] && !o.over) return false;
    if (o.only && !o.only.includes(this.m[i])) return false;
    this.m[i] = mat;
    this.r[i] = o.ramp ?? 255;
    this.t[i] = o.tone ?? 0;
    this.f[i] = o.flag ?? 0;
    this.fin[i] = o.fin ?? 0;
    if (o.u !== undefined) { this.u[i] = o.u; this.v[i] = o.v ?? 0; }
    return true;
  }
  mark(x, y, dt, only) {
    x = Math.round(x); y = Math.round(y);
    if (!this.inb(x, y)) return;
    const i = y * this.w + x;
    if (!this.m[i] || (only && !only.includes(this.m[i]))) return;
    this.t[i] += dt;
  }
  addFin(rec) { this.fins.push(rec); return this.fins.length; }
  /** scanline polygon fill sampled at pixel centres */
  poly(pts, mat, o = {}) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc))
          xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 <= xs[k + 1]; x++) this.set(x, y, mat, o);
    }
  }
  ellipse(cx, cy, rx, ry, mat, o = {}) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, mat, o.uv ? { ...o, u: (dx + 1) / 2, v: dy } : o);
      }
  }
  /** union of discs along a sampled path; sets u (0..1 along) and v (-1..1 across) */
  tube(S, mat, o = {}) {
    if (S.length < 2) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of S) { x0 = Math.min(x0, s.x - s.r); y0 = Math.min(y0, s.y - s.r); x1 = Math.max(x1, s.x + s.r); y1 = Math.max(y1, s.y + s.r); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const px = x + 0.5, py = y + 0.5;
        let best = 2, bi = -1, bs = 0;
        for (let i = 0; i < S.length; i++) {
          const s = S[i], dx = px - s.x, dy = py - s.y, d = Math.sqrt(dx * dx + dy * dy) / Math.max(0.5, s.r);
          if (d < best) {
            best = d; bi = i;
            const j = Math.min(S.length - 1, i + 1), k = Math.max(0, i - 1);
            const tx = S[j].x - S[k].x, ty = S[j].y - S[k].y;
            bs = Math.sign(tx * dy - ty * dx) || 1;
          }
        }
        if (bi >= 0 && best <= 1) this.set(x, y, mat, { ...o, u: bi / (S.length - 1), v: best * bs });
      }
  }
  /** filled fin with ray lines fanning from (ox,oy) to every `gap` px of its rim */
  finPoly(pts, ox, oy, o = {}, gap = 2.5) {
    const id = this.addFin({ ox, oy, over: !!o.over });
    this.poly(pts, M.FIN, { ...o, fin: id });
    let carry = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = gap - carry; d < len; d += gap) this.rayLine(ox, oy, a[0] + (b[0] - a[0]) * d / len, a[1] + (b[1] - a[1]) * d / len, id);
      carry = (carry + len) % gap;
    }
    return id;
  }
  rayLine(x0, y0, x1, y1, id) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(x0 + (x1 - x0) * k / n), y = Math.floor(y0 + (y1 - y0) * k / n);
      if (this.inb(x, y) && this.fin[y * this.w + x] === id) this.f[y * this.w + x] |= F.RAY;
    }
  }
  /** 1-px pixel-perfect curve through points (no L-shaped doubles) */
  curve(pts, mat, o = {}) {
    const px = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2));
      for (let k = 0; k <= n; k++) {
        const x = Math.floor(ax + (bx - ax) * k / n), y = Math.floor(ay + (by - ay) * k / n);
        const l = px[px.length - 1];
        if (!l || l[0] !== x || l[1] !== y) px.push([x, y]);
      }
    }
    const out = [];
    for (const p of px) {
      out.push(p);
      while (out.length >= 3) {
        const a = out[out.length - 3], b = out[out.length - 2], c = out[out.length - 1];
        if (Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1) out.splice(out.length - 2, 1);
        else break;
      }
    }
    for (const [x, y] of out) this.set(x, y, mat, o);
    return out;
  }
  /** remove 1-px spurs and fill 1-px notches in the given materials */
  clean(mats) {
    const { w, h, m } = this;
    for (let pass = 0; pass < 2; pass++) {
      const snap = m.slice(), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : snap[y * w + x]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, n = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
        const filled = n.filter(Boolean).length;
        if (snap[i] && mats.includes(snap[i]) && !(this.f[i] & F.NOLINE) && filled === 0) m[i] = 0;
        else if (snap[i] && mats.includes(snap[i]) && filled === 1 && this.r[i] === 255 && !(this.f[i] & F.NOLINE)) {
          // a lone stub sticking out sideways from a straight edge
          const diag = [at(x - 1, y - 1), at(x + 1, y - 1), at(x - 1, y + 1), at(x + 1, y + 1)].filter(Boolean).length;
          if (diag === 0) m[i] = 0;
        } else if (!snap[i] && filled >= 3) {
          const k = [i - 1, i + 1, i - w, i + w].find(j => j >= 0 && j < w * h && mats.includes(snap[j]));
          if (k !== undefined) this.copy(k, i);
        }
      }
    }
  }
  copy(j, i) {
    this.m[i] = this.m[j]; this.r[i] = this.r[j]; this.t[i] = 0; this.f[i] = this.f[j];
    this.fin[i] = this.fin[j]; this.u[i] = this.u[j]; this.v[i] = this.v[j];
  }
  /** column scan: topmost / bottommost pixel of the given materials */
  top(x, mats = [M.BODY]) { for (let y = 0; y < this.h; y++) if (mats.includes(this.get(x, y))) return y; return -1; }
  bot(x, mats = [M.BODY]) { for (let y = this.h - 1; y >= 0; y--) if (mats.includes(this.get(x, y))) return y; return -1; }
}

/** chamfer distance (in px) from each pixel of `solid` to the nearest non-solid pixel */
export function distance(g, solid) {
  const { w, h } = g, D = new Float32Array(w * h), INF = 1e6, R2 = Math.SQRT2;
  for (let i = 0; i < w * h; i++) D[i] = solid(g.m[i]) ? INF : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!D[i]) continue;
    D[i] = Math.min(D[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + R2, at(x + 1, y - 1) + R2);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!D[i]) continue;
    D[i] = Math.min(D[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + R2, at(x - 1, y + 1) + R2);
  }
  return D;
}
