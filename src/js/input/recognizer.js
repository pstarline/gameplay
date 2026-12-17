// Rune recogniser: rotation-invariant template matching (Protractor-style closed-form optimal
// rotation, many templates per shape covering start point, direction and proportions) combined
// with structural features (straightness, closure, signed turning, corners, arm ratio, radial
// trend) that gate each shape. Lines are classified by straightness before template matching.
//
// recognize(points, allowedShapes?) → {shape, score, quality, reason, tip, scores}
//   shape   best shape or null; still set when the shape is not allowed (reason explains)
//   score   0..1 confidence of the best shape
//   quality 'perfect'|'good'|'faint'|'fail'
//   tip     arrow only: logical point of the arrow tip (end of the shaft)
import { SHAPES } from '../legacy-contract.js';
import { simplify, resample, smooth, bbox, centroid, pathLength, dist, heading, wrap, clamp, smoothstep } from './geom.js';
import { shapePath, templateVariants } from './templates.js';
import { QUALITY_T, PARAMS } from './tuning.js';

const N = 64;
export const REASONS = Object.freeze({
  vague: '모양이 애매해요',
  small: '너무 작아요',
  locked: '아직 배우지 않은 룬이에요',
  blocked: '그림판이 가려졌어요',
});

function vectorize(pts) {
  const c = centroid(pts);
  const v = new Float64Array(pts.length * 2);
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i].x - c.x, y = pts[i].y - c.y;
    v[2 * i] = x; v[2 * i + 1] = y; s += x * x + y * y;
  }
  const m = Math.sqrt(s) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= m;
  return { v, mag: m, c };
}

/** Templates: {shape, v (unit vector), tip (index of the arrow tip)} */
const TEMPLATES = [];
for (const shape of SHAPES) {
  if (shape === 'line') continue;
  for (const variant of templateVariants(shape)) {
    const pts = resample(shapePath(shape, variant), N);
    const t = { shape, v: vectorize(pts).v, tip: -1 };
    if (shape === 'arrow') {
      let bi = 0, bd = Infinity;
      pts.forEach((p, i) => { const d = Math.hypot(p.x - 1, p.y); if (d < bd) { bd = d; bi = i; } });
      t.tip = bi;
    }
    TEMPLATES.push(t);
  }
}

/** Optimal-rotation cosine similarity between two unit vectors (Protractor). */
function match(a, b) {
  let p = 0, q = 0;
  for (let i = 0; i < a.length; i += 2) {
    p += a[i] * b[i] + a[i + 1] * b[i + 1];
    q += a[i] * b[i + 1] - a[i + 1] * b[i];
  }
  return { cos: Math.min(1, Math.hypot(p, q)), angle: Math.atan2(q, p) };
}

/** Structural features of a stroke (already resampled + smoothed). */
export function features(P, S, bb) {
  const maxDim = Math.max(bb.w, bb.h, 1e-6);
  const chord = dist(S[0], S[S.length - 1]);
  // straightness on a coarse, end-trimmed resample (robust to jitter and release flicks)
  const R = resample(S.slice(PARAMS.trim, S.length - PARAMS.trim), 16);
  const straight = dist(R[0], R[15]) / (pathLength(R) || 1e-6);
  // signed turning; a single-step hairpin (|turn| > ~143°, e.g. a cusp at an acute corner) is
  // ambiguous, so it takes the orientation of the rest of the stroke
  const e = PARAMS.trim, turns = [], U = smooth(S, PARAMS.turnSmooth);
  let h0 = heading(U[e], U[e + 1]), rest = 0;
  for (let i = e + 1; i < U.length - 1 - e; i++) {
    const h1 = heading(U[i], U[i + 1]);
    const d = wrap(h1 - h0);
    turns.push(d); h0 = h1;
    if (Math.abs(d) <= 2.5) rest += d;
  }
  let total = 0, abs = 0;
  for (let d of turns) {
    if (Math.abs(d) > 2.5 && Math.abs(rest) > 3 && Math.sign(d) !== Math.sign(rest)) d += Math.sign(rest) * 2 * Math.PI;
    total += d; abs += Math.abs(d);
  }
  // windowed corners
  const k = PARAMS.cornerWin, win = [];
  for (let i = k; i < S.length - k; i++) {
    win.push({ i, a: wrap(heading(S[i], S[i + k]) - heading(S[i - k], S[i])) });
  }
  const corners = [];
  const minA = PARAMS.cornerMin;
  for (let j = 0; j < win.length; j++) {
    const w = win[j], m = Math.abs(w.a);
    if (m < minA) continue;
    let isMax = true;
    for (let o = Math.max(0, j - 4); o <= Math.min(win.length - 1, j + 4); o++) {
      if (o !== j && (Math.abs(win[o].a) > m || (Math.abs(win[o].a) === m && o < j))) { isMax = false; break; }
    }
    if (isMax) corners.push(w);
  }
  // strongest wide-window corner → sharpness and arm ratio (vee / arrow)
  const kw = PARAMS.cornerWide;
  let best = null;
  for (let i = kw; i < S.length - kw; i++) {
    const a = wrap(heading(S[i], S[i + kw]) - heading(S[i - kw], S[i]));
    if (!best || Math.abs(a) > Math.abs(best.a)) best = { i, a };
  }
  const ci = best ? best.i : (S.length >> 1);
  const ratio = (S.length - 1 - ci) / Math.max(1, ci);
  // radial trend (spiral)
  const c = centroid(S);
  const q = Math.max(3, Math.round(S.length * 0.2));
  let rIn = 0, rOut = 0, rMax = 1e-6;
  for (let i = 0; i < S.length; i++) {
    const r = dist(S[i], c);
    if (r > rMax) rMax = r;
    if (i < q) rIn += r;
    if (i >= S.length - q) rOut += r;
  }
  const radial = Math.abs(rOut - rIn) / q / rMax;
  // corner sharpness measured with a wider window (smoothing blunts the narrow one)
  const k2 = PARAMS.cornerWide;
  let cornerMean = 0;
  for (const w of corners) {
    const i0 = Math.max(0, w.i - k2), i1 = Math.min(S.length - 1, w.i + k2);
    cornerMean += Math.abs(wrap(heading(S[w.i], S[i1]) - heading(S[i0], S[w.i])));
  }
  if (corners.length) cornerMean /= corners.length;
  // polygon fit: segment count (a closed stroke's start/end joint merges when it is not a corner)
  const idx = simplify(S, PARAMS.polyTol * maxDim);
  let nSeg = idx.length - 1;
  if (chord / maxDim < 0.3 && nSeg >= 3) {
    const a = S[idx[idx.length - 2]], b = S[idx[1]];
    const joint = Math.abs(wrap(heading(S[0], b) - heading(a, S[S.length - 1])));
    if (joint < 0.6) nSeg--;
  }
  let alternating = 0;
  for (let j = 1; j < corners.length; j++) if (Math.sign(corners[j].a) !== Math.sign(corners[j - 1].a)) alternating++;
  return {
    straight, peak: best ? Math.abs(best.a) : 0, gap: chord / maxDim, turn: Math.abs(total), absTurn: abs,
    corners: corners.length, cornerMean, nSeg, alternating, ratio, cornerIdx: ci, radial,
  };
}

/** Soft structural plausibility of each shape given the features. */
function gates(f) {
  const closed = smoothstep(PARAMS.closedHi, PARAMS.closedLo, f.gap);
  const open = smoothstep(0.1, 0.22, f.gap);
  const T = f.turn, nC = f.corners, deg = f.cornerMean * 180 / Math.PI;
  const sharp = smoothstep(0.75, 1.05, f.peak);
  const notSpiral = 1 - smoothstep(0.22, 0.38, f.radial) * smoothstep(7, 8.5, T);
  return {
    tri: closed * smoothstep(2.9, 3.7, T) * smoothstep(8.2, 7.2, T) * smoothstep(1.0, 1.3, f.peak)
      * smoothstep(4.6, 3.6, nC) * (f.nSeg === 3 ? 1 : f.nSeg === 4 ? 0.4 : 0),
    circle: Math.max(closed, smoothstep(5.3, 5.9, T) * smoothstep(0.6, 0.45, f.gap)) * smoothstep(4.0, 5.0, T) * smoothstep(9.2, 8.2, T) * smoothstep(2.6, 1.6, nC) * notSpiral
      * smoothstep(1.55, 1.25, f.peak),
    star: closed * smoothstep(7.8, 9.2, T) * smoothstep(15, 13.5, T) * smoothstep(2, 3.2, nC) * (f.nSeg >= 5 && f.nSeg <= 7 ? 1 : 0.3),
    spiral: smoothstep(7.4, 8.6, T) * smoothstep(0.2, 0.34, f.radial) * smoothstep(0.1, 0.2, f.gap),
    zig: open * smoothstep(2.2, 1.4, T) * smoothstep(0.5, 1.5, nC) * (f.alternating >= 1 ? 1 : 0.35),
    vee: open * smoothstep(0.6, 0.9, f.peak) * smoothstep(0.45, 0.8, T) * smoothstep(4.0, 3.5, T) * smoothstep(0.5, 0.58, f.ratio)
      * smoothstep(2.8, 2.2, f.ratio) * smoothstep(2.6, 1.6, nC),
    arrow: open * sharp * smoothstep(1.2, 1.7, T) * smoothstep(4.2, 3.6, T) * smoothstep(0.6, 0.52, f.ratio)
      * smoothstep(0.08, 0.14, f.ratio) * smoothstep(2.6, 1.6, nC),
  };
}

function lineScore(st) {
  return 0.45 + 0.55 * clamp((st - PARAMS.lineMin) / (1 - PARAMS.lineMin), 0, 1);
}

function grade(shape, score) {
  const t = QUALITY_T[shape] || QUALITY_T.default;
  return score >= t[0] ? 'perfect' : score >= t[1] ? 'good' : 'faint';
}

/**
 * @param {{x:number,y:number}[]} points stroke in logical px
 * @param {string[]} [allowed] shapes the player knows (default: all)
 * @param {{detail?:boolean}} [opts] detail → include match data for the ghost preview
 */
export function recognize(points, allowed = SHAPES, opts = {}) {
  const fail = (reason, shape = null, score = 0) => ({ shape, score, quality: 'fail', reason, tip: null, scores: null });
  if (!points || points.length < 2) return fail(REASONS.small);
  const bb = bbox(points);
  if (Math.hypot(bb.w, bb.h) < PARAMS.minSize || pathLength(points) < PARAMS.minSize) return fail(REASONS.small);
  const P = resample(points, N);
  const S = smooth(P, 2);
  const f = features(P, S, bb);
  const scores = {};
  const out0 = {};
  let m = null;
  if (f.straight > PARAMS.lineMin) {
    for (const s of SHAPES) scores[s] = 0;
    scores.line = lineScore(f.straight);
  } else {
    const cand = vectorize(smooth(P, 1));
    const bestBy = {};
    for (const t of TEMPLATES) {
      const r = match(t.v, cand.v);
      if (!bestBy[t.shape] || r.cos > bestBy[t.shape].cos) bestBy[t.shape] = { cos: r.cos, angle: r.angle, t };
    }
    const g = gates(f);
    for (const s of SHAPES) {
      if (s === 'line') { scores.line = 0; continue; }
      const d = Math.acos(bestBy[s].cos);
      scores[s] = clamp(1 - d / (PARAMS.angleScaleBy[s] || PARAMS.angleScale), 0, 1) * g[s];
      if (opts.debug) (out0.dists ||= {})[s] = d;
    }
    m = { bestBy, cand };
  }
  let best = null, second = 0;
  for (const s of SHAPES) {
    if (!best || scores[s] > scores[best]) { second = best ? scores[best] : 0; best = s; } else if (scores[s] > second) second = scores[s];
  }
  const score = scores[best];
  const out = { shape: best, score, quality: 'fail', reason: undefined, tip: null, scores, features: f, ...out0 };
  if (m && best !== 'line') {
    const bm = m.bestBy[best];
    if (best === 'arrow') out.tip = { ...P[bm.t.tip] };
    if (opts.detail) out.match = { v: bm.t.v, angle: bm.angle, mag: m.cand.mag, c: m.cand.c };
  }
  if (score < PARAMS.minScore || second > score * PARAMS.margin) {
    out.shape = null; out.guess = best; out.reason = REASONS.vague;
    return out;
  }
  if (allowed && !allowed.includes(best)) { out.reason = REASONS.locked; return out; }
  out.quality = grade(best, score);
  return out;
}

/** Ghost path (logical px) of the matched template, fitted onto the stroke. */
export function ghostPath(points, res) {
  if (!res || (!res.shape && !res.guess)) return null;
  if ((res.shape || res.guess) === 'line') {
    return [{ x: points[0].x, y: points[0].y }, { x: points[points.length - 1].x, y: points[points.length - 1].y }];
  }
  const m = res.match;
  if (!m) return null;
  const cs = Math.cos(m.angle), sn = Math.sin(m.angle), out = [];
  for (let i = 0; i < m.v.length; i += 2) {
    const x = m.v[i], y = m.v[i + 1];
    out.push({ x: m.c.x + m.mag * (x * cs - y * sn), y: m.c.y + m.mag * (x * sn + y * cs) });
  }
  return out;
}
