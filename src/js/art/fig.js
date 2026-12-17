// Figure kit: composes big front-facing sprites from shaded parts at load time.
// Each part is drawn into a scratch Layer, then stamped onto the frame with a dark
// outline (so overlapping parts stay readable), and the finished frame gets a rim
// light on its right/top silhouette plus a bold outer outline.
import { Pix, C } from './pix.js';
import { OUT } from './palette.js';

const LX = -0.62, LY = -0.78; // key light from the top-left

/** Pix that remembers the bounding box of what was drawn (so stamping stays cheap). */
export class Layer extends Pix {
  constructor(w, h) { super(w, h); this.reset(); }
  reset() {
    if (this.x1 >= 0) for (let y = this.y0; y <= this.y1; y++) this.d.fill(0, y * this.w + this.x0, y * this.w + this.x1 + 1);
    this.x0 = this.w; this.y0 = this.h; this.x1 = -1; this.y1 = -1;
  }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    this.d[y * this.w + x] = typeof c === 'number' ? c : C(c);
    if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y;
  }
}

const PK = new WeakMap();
/** Ramp of '#rrggbb' → cached packed colours. */
export function pk(ramp) { let r = PK.get(ramp); if (!r) { r = ramp.map(C); PK.set(ramp, r); } return r; }
const pick = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))];

/** Tapered capsule from (x0,y0) r0 to (x1,y1) r1, shaded across its width. */
export function limb(p, x0, y0, x1, y1, r0, r1, ramp, bias = 0) {
  ramp = pk(ramp);
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, R = Math.max(r0, r1) + 1;
  const xa = Math.floor(Math.min(x0, x1) - R), xb = Math.ceil(Math.max(x0, x1) + R);
  const ya = Math.floor(Math.min(y0, y1) - R), yb = Math.ceil(Math.max(y0, y1) + R);
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const px = x + 0.5, py = y + 0.5;
    let t = ((px - x0) * dx + (py - y0) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = x0 + dx * t, qy = y0 + dy * t, r = r0 + (r1 - r0) * t;
    const ex = px - qx, ey = py - qy, d2 = ex * ex + ey * ey;
    if (d2 > r * r) continue;
    const nx = ex / (r || 1), ny = ey / (r || 1);
    const v = 0.55 + 0.55 * (nx * LX + ny * LY) - 0.2 * (d2 / (r * r || 1)) + bias;
    p.set(x, y, pick(ramp, v));
  }
}

/** Polygon filled with "pillow" shading (lit top-left). opts: {bias, flat, light:[lx,ly]} */
export function plate(p, pts, ramp, opts = {}) {
  ramp = pk(ramp);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (x1 - x0) / 2 || 1, hh = (y1 - y0) / 2 || 1;
  const lx = opts.light ? opts.light[0] : LX, ly = opts.light ? opts.light[1] : LY, k = opts.flat ? 0.3 : 0.6;
  scan(pts, (x, y) => {
    const nx = (x + 0.5 - cx) / hw, ny = (y + 0.5 - cy) / hh;
    const v = 0.55 + k * (nx * lx + ny * ly) - 0.18 * (nx * nx + ny * ny) + (opts.bias || 0);
    p.set(x, y, pick(ramp, v));
  });
}
/** Flat polygon fill. */
export function flat(p, pts, c) { const k = C(c); scan(pts, (x, y) => p.set(x, y, k)); }

function scan(pts, fn) {
  let y0 = Infinity, y1 = -Infinity;
  for (const q of pts) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) fn(x, y);
  }
}

/** Shaded ellipse (wraps Pix.ball with the kit's light). */
export function orb(p, cx, cy, rx, ry, ramp, hi = true) { p.ball(cx, cy, rx, ry, ramp, { hi, lx: LX, ly: LY }); }

/** Straight blade from hilt (x,y) along angle a: length len, half width w. ramp light→edge. */
export function blade(p, x, y, a, len, w, ramp, edge) {
  ramp = pk(ramp);
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  const tip = len, pts = [
    [x + nx * w, y + ny * w], [x + ux * (tip - w * 2.2) + nx * w, y + uy * (tip - w * 2.2) + ny * w],
    [x + ux * tip, y + uy * tip],
    [x + ux * (tip - w * 2.2) - nx * w, y + uy * (tip - w * 2.2) - ny * w], [x - nx * w, y - ny * w],
  ];
  // two-tone bevel: the half facing the light is brighter
  const lit = nx * LX + ny * LY > 0 ? 1 : -1;
  scan(pts, (px, py) => {
    const ex = px + 0.5 - x, ey = py + 0.5 - y, s = ex * nx + ey * ny;
    const along = ex * ux + ey * uy;
    let i = s * lit > 0.4 ? ramp.length - 2 : s * lit < -0.4 ? 1 : 2;
    if (Math.abs(s) > w - 1.1) i = s * lit > 0 ? ramp.length - 1 : 0;
    if (along > tip - w * 2.6 && s * lit > -0.4) i = ramp.length - 1;
    p.set(px, py, ramp[Math.max(0, Math.min(ramp.length - 1, i))]);
  });
  if (edge) for (let d = 2; d < tip - 2; d++) p.over(x + ux * d - nx * lit * (w - 0.5), y + uy * d - ny * lit * (w - 0.5), edge);
}

/** Ragged hem: clears pixels below a jagged edge around y between x0..x1 (seeded). */
export function rag(p, x0, x1, y, depth, seed) {
  const r = srand(seed);
  let run = 0, cut = 0;
  for (let x = Math.floor(x0); x <= x1; x++) {
    if (run-- <= 0) { run = 1 + Math.floor(r() * 3); cut = Math.floor(r() * (depth + 1)); }
    for (let k = y - cut; k <= y + depth + 2; k++) p.clear(x, k);
  }
}

/** Frame composer. */
export class Fig {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Pix(w, h); this.L = getLayer(w, h); this.masks = {}; }
  /** Draw a part with fn(layer); stamp it with a 1px outline (null = none). opts.mask stores a copy. */
  part(fn, outline = OUT, mask) {
    const L = this.L; L.reset(); fn(L);
    if (L.x1 < 0) return this;
    const o = outline ? C(outline) : 0, W = this.w, d = this.p.d, s = L.d;
    if (o) for (let y = L.y0; y <= L.y1; y++) for (let x = L.x0; x <= L.x1; x++) {
      if (!s[y * W + x]) continue;
      if (x > 0 && !s[y * W + x - 1]) d[y * W + x - 1] = o;
      if (x < W - 1 && !s[y * W + x + 1]) d[y * W + x + 1] = o;
      if (y > 0 && !s[(y - 1) * W + x]) d[(y - 1) * W + x] = o;
      if (y < this.h - 1 && !s[(y + 1) * W + x]) d[(y + 1) * W + x] = o;
    }
    for (let y = L.y0; y <= L.y1; y++) for (let x = L.x0; x <= L.x1; x++) { const c = s[y * W + x]; if (c) d[y * W + x] = c; }
    if (mask) {
      const m = this.masks[mask] || (this.masks[mask] = new Pix(W, this.h));
      for (let y = L.y0; y <= L.y1; y++) for (let x = L.x0; x <= L.x1; x++) if (s[y * W + x]) m.d[y * W + x] = 0xffffffff;
    }
    return this;
  }
  /** Paint directly on the frame (details over existing parts). */
  draw(fn) { fn(this.p); return this; }
  /** Rim light just inside the right-hand silhouette (upper part), and outline anything unoutlined. */
  finish(rim, rimTop = 0.7) {
    const p = this.p, W = this.w, H = this.h, d = p.d, r = rim ? C(rim) : 0, out = C(OUT);
    let top = H; for (let i = 0; i < d.length; i++) if (d[i]) { top = (i / W) | 0; break; }
    const lim = top + (H - top) * rimTop;
    const add = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, c = d[i];
      if (!c) {
        if ((x > 0 && d[i - 1] && d[i - 1] !== out) || (x < W - 1 && d[i + 1] && d[i + 1] !== out) || (y > 0 && d[i - W] && d[i - W] !== out) || (y < H - 1 && d[i + W] && d[i + W] !== out)) add.push(i);
        continue;
      }
      if (!r || c === out || y > lim || x > W - 3) continue;
      if (d[i + 1] === out && !d[i + 2]) d[i] = r;
      else if (y > 1 && d[i - W] === out && !d[i - 2 * W] && d[i + 1] === out) d[i] = r;
    }
    for (const i of add) d[i] = out;
    return this;
  }
}
const layers = new Map();
function getLayer(w, h) { const k = w + 'x' + h; let L = layers.get(k); if (!L) { L = new Layer(w, h); layers.set(k, L); } else L.reset(); return L; }

/** Seeded small PRNG (fast, deterministic). */
export function srand(seed) { let s = (seed | 0) || 7; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
