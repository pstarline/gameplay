// Synthetic, seeded stroke corpus for the recogniser: 8 rune shapes + garbage scribbles.
// Every sample mimics what input/index.js delivers: logical px, ~120 Hz samples, 1.5 px min spacing.
import { densify, bbox, pathLength } from '../../src/js/input/geom.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.gauss = () => {
    const u = Math.max(1e-9, r()), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return r;
}

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

/** Round polyline corners with quadratic Béziers (radius = frac × shorter adjacent segment). */
function roundCorners(verts, frac) {
  if (frac <= 0 || verts.length < 3) return densify(verts);
  const out = [verts[0]];
  for (let i = 1; i < verts.length - 1; i++) {
    const a = verts[i - 1], b = verts[i], c = verts[i + 1];
    const la = Math.hypot(b.x - a.x, b.y - a.y), lc = Math.hypot(c.x - b.x, c.y - b.y);
    const r = frac * Math.min(la, lc);
    const p = { x: b.x + (a.x - b.x) * r / la, y: b.y + (a.y - b.y) * r / la };
    const q = { x: b.x + (c.x - b.x) * r / lc, y: b.y + (c.y - b.y) * r / lc };
    out.push(p);
    for (let k = 1; k < 8; k++) {
      const t = k / 8, u = 1 - t;
      out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, y: u * u * p.y + 2 * u * t * b.y + t * t * q.y });
    }
    out.push(q);
  }
  out.push(verts[verts.length - 1]);
  return densify(out, 0.02);
}

/** Close a polygon (vertex list without the repeated start) with overshoot (o>0) or gap (o<0). */
function closeWith(verts, o) {
  const v = verts.slice();
  const a = v[0], b = v[1], z = v[v.length - 1];
  if (o >= 0) {
    v.push({ ...a });
    v.push({ x: a.x + (b.x - a.x) * o, y: a.y + (b.y - a.y) * o });
  } else {
    v.push({ x: a.x + (z.x - a.x) * -o * 2, y: a.y + (z.y - a.y) * -o * 2 });
  }
  return v;
}

function polygonOrder(verts, s, dir) {
  const n = verts.length, out = [];
  for (let k = 0; k < n; k++) out.push(verts[(((s + dir * k) % n) + n) % n]);
  return out;
}

/** Ideal path in unit coords for a shape, with randomised proportions. Returns {pts, rot}. */
function ideal(shape, r, sloppy) {
  const S = sloppy ? 1 : 0;
  const round = r.range(0, sloppy ? 0.3 : 0.15);
  switch (shape) {
    case 'tri': {
      const lo = sloppy ? 38 : 45, hi = sloppy ? 90 : 80;
      let a1, a2, a3;
      do { a1 = r.range(lo, hi); a2 = r.range(lo, hi); a3 = 180 - a1 - a2; } while (a3 < lo || a3 > hi);
      const A = { x: 0, y: 0 }, B = { x: 1, y: 0 };
      const C = { x: Math.cos(a1 * D2R) * Math.sin(a2 * D2R) / Math.sin(a3 * D2R), y: -Math.sin(a1 * D2R) * Math.sin(a2 * D2R) / Math.sin(a3 * D2R) };
      let verts = polygonOrder([A, B, C], Math.floor(r() * 3), r.sign());
      if (r() < 0.2) { // start mid-edge
        const u = r.range(0.25, 0.75), P = { x: verts[0].x + (verts[1].x - verts[0].x) * u, y: verts[0].y + (verts[1].y - verts[0].y) * u };
        verts = [P, verts[1], verts[2], verts[0]];
      }
      return { pts: roundCorners(closeWith(verts, r.range(sloppy ? -0.12 : -0.05, sloppy ? 0.25 : 0.12)), round), rot: r.range(-20, 20) };
    }
    case 'line': {
      const bow = r.range(-1, 1) * (sloppy ? 0.06 : 0.03), pts = [];
      for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push({ x: t * 2 - 1, y: 4 * bow * t * (1 - t) * 2 }); }
      if (sloppy && r() < 0.3) { const e = pts[40]; pts.push({ x: e.x - 0.03, y: e.y + r.sign() * 0.06 }); }
      return { pts, rot: r.range(0, 360) };
    }
    case 'circle': {
      const sweep = TAU + r.range(sloppy ? -0.7 : -0.35, sloppy ? 0.9 : 0.6), dir = r.sign(), st = r.range(0, TAU);
      const w1 = r.range(0, sloppy ? 0.12 : 0.06), ph = r.range(0, TAU), drift = r.range(-1, 1) * (sloppy ? 0.12 : 0.06);
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const k = i / 120, a = st + dir * sweep * k, rad = 1 + w1 * Math.sin(2 * a + ph) + drift * k;
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      return { pts, rot: 0 };
    }
    case 'zig': {
      const w = r.range(0.7, 1.4), h = r.range(0.7, 1.3), m = r.sign(), j = sloppy ? 0.2 : 0.1;
      let verts = [{ x: -w * m, y: -h }, { x: w * m, y: -h + r.range(-j, j) }, { x: -w * m + r.range(-j, j), y: h }, { x: w * m, y: h + r.range(-j, j) }];
      if (r() < 0.5) verts = verts.reverse();
      return { pts: roundCorners(verts, round), rot: r.range(-20, 20) + (r() < 0.25 ? 90 : 0) };
    }
    case 'vee': {
      const half = r.range(sloppy ? 12 : 16, sloppy ? 55 : 45) * D2R, ratio = sloppy ? r.range(0.62, 1.6) : r.range(0.78, 1.28);
      let verts = [{ x: -Math.sin(half), y: -Math.cos(half) }, { x: 0, y: 0 }, { x: Math.sin(half) * ratio, y: -Math.cos(half) * ratio }];
      if (r() < 0.5) verts = verts.reverse();
      return { pts: roundCorners(verts, round * 0.7), rot: r.pick([0, 90, 180, 270]) + r.range(-20, 20) };
    }
    case 'arrow': {
      const barb = r.range(sloppy ? 15 : 22, sloppy ? 55 : 45) * D2R, bl = r.range(sloppy ? 0.16 : 0.2, sloppy ? 0.45 : 0.4) * 2;
      const a = Math.PI + r.sign() * barb;
      const verts = [{ x: -1, y: 0 }, { x: 0, y: r.range(-1, 1) * 0.04 * (1 + S) }, { x: 1, y: 0 }, { x: 1 + Math.cos(a) * bl, y: Math.sin(a) * bl }];
      return { pts: roundCorners(verts, round * 0.6), rot: r.range(0, 360) };
    }
    case 'spiral': {
      const turns = r.range(sloppy ? 1.5 : 1.7, sloppy ? 3 : 2.8), r0 = r.range(0, 0.25), dir = r.sign(), pts = [];
      const n = Math.round(turns * 80);
      const w1 = r.range(0, sloppy ? 0.1 : 0.05);
      for (let i = 0; i <= n; i++) {
        const k = i / n, a = dir * turns * TAU * k, rad = (r0 + (1 - r0) * Math.pow(k, r.range(0.85, 1.15))) * (1 + w1 * Math.sin(3 * a));
        pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      if (r() < 0.5) pts.reverse();
      return { pts, rot: r.range(0, 360) };
    }
    case 'star': {
      const rj = sloppy ? 0.15 : 0.07, aj = (sloppy ? 10 : 5) * D2R, verts = [];
      for (let k = 0; k < 5; k++) {
        const a = (-90 + k * 144) * D2R + r.range(-aj, aj), rad = 1 + r.range(-rj, rj);
        verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
      }
      const ord = polygonOrder(verts, Math.floor(r() * 5), r.sign());
      return { pts: roundCorners(closeWith(ord, r.range(sloppy ? -0.12 : -0.05, sloppy ? 0.2 : 0.1)), round * 0.6), rot: r.range(-25, 25) + (sloppy ? r.range(-15, 15) : 0) };
    }
    default: throw new Error(shape);
  }
}

/** Garbage scribbles that are none of the 8 runes. */
function garbage(r) {
  const kind = r.pick(['poly', 'scribble', 'eight', 'arc', 'square', 'scurve', 'hatch']);
  let pts = [];
  if (kind === 'poly') {
    const n = 4 + Math.floor(r() * 4), v = [];
    for (let i = 0; i < n; i++) v.push({ x: r.range(-1, 1), y: r.range(-1, 1) });
    pts = densify(v);
  } else if (kind === 'scribble') {
    const f = [1, 2, 3].map(() => ({ a: r.range(0.3, 1), w: r.range(1, 5), p: r.range(0, TAU) }));
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      pts.push({ x: f.reduce((s, q) => s + q.a * Math.cos(q.w * TAU * t + q.p), 0), y: f.reduce((s, q) => s + q.a * Math.sin(q.w * 1.3 * TAU * t + q.p * 2), 0) });
    }
  } else if (kind === 'eight') {
    for (let i = 0; i <= 160; i++) { const a = TAU * i / 160; pts.push({ x: Math.sin(a), y: Math.sin(a) * Math.cos(a) * 1.5 }); }
  } else if (kind === 'arc') {
    const sw = r.range(150, 260) * D2R;
    for (let i = 0; i <= 80; i++) { const a = sw * i / 80; pts.push({ x: Math.cos(a), y: Math.sin(a) }); }
  } else if (kind === 'square') {
    const w = r.range(0.8, 1.25);
    pts = roundCorners(closeWith(polygonOrder([{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: 1 }, { x: 0, y: 1 }], Math.floor(r() * 4), r.sign()), r.range(-0.03, 0.08)), r.range(0, 0.12));
  } else if (kind === 'scurve') {
    for (let i = 0; i <= 100; i++) { const t = i / 100; pts.push({ x: 0.5 * Math.sin(TAU * t), y: 2 * t - 1 }); }
  } else {
    const n = 5 + Math.floor(r() * 4), v = [];
    for (let i = 0; i < n; i++) v.push({ x: i % 2 ? 1 : -1, y: i * 0.3 + r.range(-0.08, 0.08) });
    pts = densify(v);
  }
  return { pts, rot: r.range(0, 360), kind };
}

/** Turn a unit path into a realistic touch stroke. */
function realise(path, rot, r, sloppy) {
  const asp = sloppy ? r.range(0.75, 1.33) : r.range(0.85, 1.18);
  const cr = Math.cos(rot * D2R), sr = Math.sin(rot * D2R);
  let pts = path.map((p) => ({ x: p.x * asp, y: p.y / asp })).map((p) => ({ x: p.x * cr - p.y * sr, y: p.x * sr + p.y * cr }));
  const bb = bbox(pts), diag = Math.hypot(bb.w, bb.h) || 1;
  const size = r.range(25, 140), k = size / diag;
  const ox = r.range(170, 300), oy = r.range(40, 170);
  pts = pts.map((p) => ({ x: (p.x - bb.x - bb.w / 2) * k + ox, y: (p.y - bb.y - bb.h / 2) * k + oy }));
  // low-frequency wobble perpendicular to the path
  const amp = size * r.range(0.005, sloppy ? 0.035 : 0.018), f1 = r.range(1, 4), ph = r.range(0, TAU);
  const L = pathLength(pts);
  // hand tremor: short-period wobble (6–14 px) of up to ~1 px
  const trem = r() < 0.5 ? r.range(0, sloppy ? 1.2 : 0.7) : 0, tper = r.range(6, 14);
  let acc = 0;
  pts = pts.map((p, i) => {
    if (i) acc += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    const dl = Math.hypot(q.x - o.x, q.y - o.y) || 1, w = amp * Math.sin(TAU * f1 * acc / L + ph);
    const tr = trem * Math.sin(TAU * acc / tper + ph);
    return { x: p.x - (q.y - o.y) / dl * (w + tr), y: p.y + (q.x - o.x) / dl * (w + tr) };
  });
  // time it: variable speed, 120 Hz sampling, jitter, 1.5 px min spacing
  const speed = r.range(140, 650), vph = r.range(0, TAU), vf = r.range(0.5, 2.5);
  const sigma = sloppy ? r.range(0.3, 0.9) : r.range(0.15, 0.5);
  const out = [];
  let t = 0, s = 0, seg = 1;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = cum[cum.length - 1];
  const at = (d) => {
    while (seg < cum.length - 1 && cum[seg] < d) seg++;
    const a = pts[seg - 1], b = pts[seg], u = (d - cum[seg - 1]) / ((cum[seg] - cum[seg - 1]) || 1);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  };
  for (;;) {
    const p = at(Math.min(s, total));
    const q = { x: p.x + r.gauss() * sigma, y: p.y + r.gauss() * sigma, t };
    const l = out[out.length - 1];
    if (!l || Math.hypot(q.x - l.x, q.y - l.y) >= 1.5) out.push(q);
    if (s >= total) break;
    const v = speed * (1 + 0.45 * Math.sin(vf * TAU * s / total + vph));
    t += 1 / 120; s += v / 120;
  }
  return out;
}

/** @returns {{shape:string|null, sloppy:boolean, points:{x,y,t}[], kind?:string}} */
export function sample(shape, r, sloppy = false) {
  if (shape === null || shape === 'garbage') {
    const g = garbage(r);
    return { shape: null, sloppy, kind: g.kind, points: realise(g.pts, g.rot, r, sloppy) };
  }
  const id = ideal(shape, r, sloppy);
  return { shape, sloppy, points: realise(id.pts, id.rot, r, sloppy) };
}

/** Full corpus: per shape `n` samples (30% sloppy) + `n` garbage. */
export function corpus(shapes, n = 300, seed = 1234) {
  const r = makeRng(seed), out = [];
  for (const s of shapes) for (let i = 0; i < n; i++) out.push(sample(s, r, i % 10 < 3));
  for (let i = 0; i < n; i++) out.push(sample(null, r, i % 10 < 3));
  return out;
}
