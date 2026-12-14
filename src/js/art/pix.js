// Pixel buffer used to compose every sprite at build time (no external images).
// Colours are packed little-endian RGBA uint32 (ImageData layout); 0 = transparent.

const cache = new Map();
/** '#rrggbb' → packed uint32 (opaque). Numbers pass through. */
export function C(hex) {
  if (typeof hex === 'number') return hex;
  if (!hex) return 0;
  let v = cache.get(hex);
  if (v === undefined) {
    const n = parseInt(hex.slice(1), 16);
    v = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
    cache.set(hex, v);
  }
  return v;
}
/** packed → '#rrggbb' */
export function hexOf(c) {
  const r = c & 0xff, g = (c >> 8) & 0xff, b = (c >> 16) & 0xff;
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
/** Mix two hex colours, t in 0..1 → hex. */
export function mix(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    this.d[y * this.w + x] = typeof c === 'number' ? c : C(c);
  }
  get(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? 0 : this.d[y * this.w + x]; }
  /** Only paints where something is already drawn. */
  over(x, y, c) { if (this.get(Math.round(x), Math.round(y))) this.set(x, y, c); }
  clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = 0; }
  rect(x, y, w, h, c) { c = C(c); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  /** Filled ellipse centred at (cx,cy) (half-pixel centres allowed). */
  ell(cx, cy, rx, ry, c) {
    c = C(c);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.3), ny = (y - cy) / (ry + 0.3);
        if (nx * nx + ny * ny <= 1) this.set(x, y, c);
      }
    }
  }
  /**
   * Shaded ellipse lit from the top-left. ramp: colours dark→light (3..6 entries).
   * opts.hi: add a specular pixel; opts.flat: less roundness.
   */
  ball(cx, cy, rx, ry, ramp, opts = {}) {
    ramp = ramp.map(C);
    const n = ramp.length, lx = opts.lx ?? -0.6, ly = opts.ly ?? -0.75;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.3), ny = (y - cy) / (ry + 0.3);
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        let v = 0.55 + 0.6 * (nx * lx + ny * ly) - (opts.flat ? 0.1 : 0.3) * d * d;
        if (opts.bias) v += opts.bias;
        let i = Math.max(0, Math.min(n - 2, Math.floor(v * (n - 1))));
        this.set(x, y, ramp[i]);
      }
    }
    if (opts.hi !== false && rx >= 2 && ry >= 2) {
      this.set(cx - rx * 0.45, cy - ry * 0.5, ramp[n - 1]);
      if (rx >= 4 && ry >= 4) this.set(cx - rx * 0.45 + 1, cy - ry * 0.5, ramp[n - 1]);
    }
  }
  /** Vertically shaded box: left column light, right column dark, top row lighter. */
  box(x, y, w, h, ramp) {
    const n = ramp.length;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let k = n - 2;
      if (i === w - 1 || j === h - 1) k = Math.max(0, n - 4);
      else if (i === 0 || j === 0) k = n - 1;
      else if (i > w * 0.6) k = n - 3;
      this.set(x + i, y + j, ramp[Math.max(0, k)]);
    }
  }
  line(x0, y0, x1, y1, c) {
    c = C(c);
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /** Thick line made of discs. */
  thick(x0, y0, x1, y1, r, c) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s <= steps; s++) this.ell(x0 + (x1 - x0) * s / steps, y0 + (y1 - y0) * s / steps, r, r, c);
  }
  /** Polygon fill (even-odd scanline). pts: [[x,y],...] */
  poly(pts, c) {
    c = C(c);
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, c);
    }
  }
  /**
   * Paint a string pixel map. rows: string[]; legend: {char: colour}; '.' or ' ' = skip.
   * flip mirrors horizontally.
   */
  map(x, y, rows, legend, flip = false) {
    for (let j = 0; j < rows.length; j++) {
      const r = rows[j];
      for (let i = 0; i < r.length; i++) {
        const ch = r[i];
        if (ch === '.' || ch === ' ') continue;
        const c = legend[ch];
        if (c === undefined) continue;
        const xx = flip ? x + r.length - 1 - i : x + i;
        if (c === null) this.clear(xx, y + j); else this.set(xx, y + j, c);
      }
    }
  }
  /** Copy another Pix onto this one (optionally with its own 1px outline first, flipped). */
  stamp(src, x, y, opts = {}) {
    const flip = !!opts.flip;
    if (opts.outline) {
      const o = C(opts.outline);
      for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
        if (!src.d[j * src.w + i]) continue;
        const xx = flip ? x + src.w - 1 - i : x + i;
        this.set(xx - 1, y + j, o); this.set(xx + 1, y + j, o); this.set(xx, y + j - 1, o); this.set(xx, y + j + 1, o);
      }
    }
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const c = src.d[j * src.w + i];
      if (c) this.set(flip ? x + src.w - 1 - i : x + i, y + j, c);
    }
  }
  /** Outer 1px outline (4-neighbour) in colour c. */
  outline(c) {
    const o = C(c), w = this.w, h = this.h, d = this.d, add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (d[y * w + x]) continue;
      if ((x > 0 && d[y * w + x - 1]) || (x < w - 1 && d[y * w + x + 1]) || (y > 0 && d[(y - 1) * w + x]) || (y < h - 1 && d[(y + 1) * w + x])) add.push(y * w + x);
    }
    for (const i of add) d[i] = o;
    return this;
  }
  /** Replace every pixel of colour a with b. */
  swap(a, b) { const x = C(a), y = C(b); for (let i = 0; i < this.d.length; i++) if (this.d[i] === x) this.d[i] = y; return this; }
  /** Recolour each opaque pixel via fn(packed) → packed|0. */
  each(fn) { for (let i = 0; i < this.d.length; i++) if (this.d[i]) this.d[i] = fn(this.d[i], i % this.w, (i / this.w) | 0); return this; }
  copy() { const p = new Pix(this.w, this.h); p.d.set(this.d); return p; }
  shift(dx, dy) {
    const p = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.d[y * this.w + x]; if (c) p.set(x + dx, y + dy, c); }
    return p;
  }
}

/** Seeded PRNG (mulberry32) → function returning 0..1. */
export function rng(seed) {
  let a = (seed | 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create a canvas (DOM or OffscreenCanvas fallback). */
export function makeCanvas(w, h) {
  let c;
  if (typeof document !== 'undefined') { c = document.createElement('canvas'); c.width = w; c.height = h; }
  else if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(w, h);
  else c = { width: w, height: h, getContext: () => null };
  return c;
}
export function ctx2d(c) {
  const g = c.getContext ? c.getContext('2d') : null;
  if (g) g.imageSmoothingEnabled = false;
  return g;
}

/** Pack Pix frames horizontally into one canvas. Returns {canvas, fw, fh}. */
export function packFrames(frames) {
  const fw = frames[0].w, fh = frames[0].h, n = frames.length;
  const canvas = makeCanvas(fw * n, fh);
  const g = ctx2d(canvas);
  if (g && typeof ImageData !== 'undefined') {
    const buf = new Uint32Array(fw * n * fh);
    frames.forEach((f, k) => {
      for (let y = 0; y < fh; y++) buf.set(f.d.subarray(y * fw, y * fw + fw), y * fw * n + k * fw);
    });
    g.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), fw * n, fh), 0, 0);
  }
  return { canvas, fw, fh };
}
/** Single Pix → canvas. */
export function toCanvas(p) { return packFrames([p]).canvas; }
