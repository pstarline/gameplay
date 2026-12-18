// Rune recogniser: Protractor-style template matching (closed-form optimal rotation; many templates
// per shape covering start point, direction and proportions) combined with structural features
// (straightness, closure, signed turning, corners, arm ratio, radial trend, stroke direction) that
// gate each shape. Straight strokes are classified by direction before any template matching:
// up → flick, sideways → line, down → fizzle. Zig (ϟ, top → bottom) and spear (stem up + loop) are
// oriented: their templates may only rotate a little (ORIENTED in templates.js).
//
// recognize(points, allowedShapes?, opts?) → {shape, score, quality, reason, tip, scores, features}
//   shape   best shape or null; still set when the shape is not allowed (reason explains)
//   score   0..1 confidence of the best shape
//   quality 'perfect'|'good'|'faint'|'fail'
//   tip     spear only: logical point of the spear head (top of the stem)
import { SHAPES } from '../contract.js';
import { simplify, resample, smooth, bbox, centroid, pathLength, dist, heading, wrap, clamp, smoothstep } from './geom.js';
import { shapePath, templateVariants, ORIENTED } from './templates.js';
import { QUALITY_T, PARAMS } from './tuning.js';

const N = 64;
export const REASONS = Object.freeze({
  vague: '모양이 애매해요',
  small: '너무 작아요',
  locked: '아직 배우지 않은 룬이에요',
  blocked: '그림판이 가려졌어요',
  down: '위로 튕기세요',
});
const STRAIGHT = new Set(['flick', 'line']);
const R2D = 180 / Math.PI;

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

/** Templates: {shape, v (unit vector), lim (max rotation, rad)} */
const TEMPLATES = [];
for (const shape of SHAPES) {
  if (STRAIGHT.has(shape)) continue;
  for (const variant of templateVariants(shape)) {
    const pts = resample(shapePath(shape, variant), N);
    TEMPLATES.push({ shape, v: vectorize(pts).v, lim: ORIENTED[shape] ?? Infinity });
  }
}

/** Cosine similarity between two unit vectors at the best rotation within ±lim (Protractor). */
function match(a, b, lim) {
  let p = 0, q = 0;
  for (let i = 0; i < a.length; i += 2) {
    p += a[i] * b[i] + a[i + 1] * b[i + 1];
    q += a[i] * b[i + 1] - a[i + 1] * b[i];
  }
  const angle = Math.atan2(q, p);
  if (Math.abs(angle) <= lim) return { cos: Math.min(1, Math.hypot(p, q)), angle };
  const c = clamp(angle, -lim, lim);
  return { cos: clamp(p * Math.cos(c) + q * Math.sin(c), -1, 1), angle: c };
}

/** Chord / path of a sub-stroke on a coarse resample (≥ straightStep px apart): jitter-robust straightness. */
function straightness(pts) {
  if (pts.length < 2) return 1;
  const R = resample(pts, clamp(Math.round(pathLength(pts) / PARAMS.straightStep), 3, 16));
  return dist(R[0], R[R.length - 1]) / (pathLength(R) || 1e-6);
}

/** Structural features of a stroke (already resampled + smoothed). */
export function features(P, S, bb) {
  const maxDim = Math.max(bb.w, bb.h, 1e-6);
  const chord = dist(S[0], S[S.length - 1]);
  // straightness on a coarse, end-trimmed resample (robust to jitter and release flicks); short
  // strokes get fewer points (≥ straightStep px apart) so touch jitter does not read as curvature
  const Tr = S.slice(PARAMS.trim, S.length - PARAMS.trim);
  const R = resample(Tr, clamp(Math.round(pathLength(Tr) / PARAMS.straightStep), 5, 16)), R1 = R[R.length - 1];
  const straight = dist(R[0], R1) / (pathLength(R) || 1e-6);
  // bow: max distance from the chord, and backtracking along it (both / chord length)
  const cx = R1.x - R[0].x, cy = R1.y - R[0].y, c2 = cx * cx + cy * cy || 1e-9;
  let dev = 0, back = 0;
  for (let i = 1; i < R.length; i++) {
    dev = Math.max(dev, Math.abs(cx * (R[i].y - R[0].y) - cy * (R[i].x - R[0].x)) / c2);
    back += Math.max(0, -(cx * (R[i].x - R[i - 1].x) + cy * (R[i].y - R[i - 1].y)) / c2);
  }
  // chord direction: elevation above the horizontal (deg, + = up; y is down) for straight strokes
  const elev = Math.atan2(R[0].y - R1.y, Math.abs(R1.x - R[0].x)) * R2D;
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
  // strongest wide-window corner → sharpness and arm ratio (vee)
  const kw = PARAMS.cornerWide;
  let best = null;
  for (let i = kw; i < S.length - kw; i++) {
    const a = wrap(heading(S[i], S[i + kw]) - heading(S[i - kw], S[i]));
    if (!best || Math.abs(a) > Math.abs(best.a)) best = { i, a };
  }
  const ci = best ? best.i : (S.length >> 1);
  const ratio = (S.length - 1 - ci) / Math.max(1, ci);
  // apex = farthest point from the start→end chord; arm ratio measured there (robust for blunt V's)
  const zx = S[S.length - 1].x - S[0].x, zy = S[S.length - 1].y - S[0].y;
  let ia = ci, ad = -1;
  for (let i = 1; i < S.length - 1; i++) {
    const d = Math.abs(zx * (S[i].y - S[0].y) - zy * (S[i].x - S[0].x));
    if (d > ad) { ad = d; ia = i; }
  }
  const apexRatio = (S.length - 1 - ia) / Math.max(1, ia);
  // straightness of the two arms either side of that corner (vee: both straight; arcs: both bent)
  const arms = Math.min(straightness(S.slice(0, ci + 1)), straightness(S.slice(ci)));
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
  // polygon turns (|angle| > ~50° at a simplified vertex) and how often their sign alternates (zig)
  // (tolerance from the shorter bbox side too, so a narrow zigzag keeps its turns)
  const idz = simplify(S, PARAMS.polyTol * Math.min(maxDim, 2 * Math.min(bb.w, bb.h)));
  let pTurns = 0, pAlt = 0, pSign = 0, pMax = 0;
  for (let j = 1; j < idz.length - 1; j++) {
    const a = wrap(heading(S[idz[j]], S[idz[j + 1]]) - heading(S[idz[j - 1]], S[idz[j]]));
    pMax = Math.max(pMax, Math.abs(a));
    if (Math.abs(a) < 0.87) continue;
    pTurns++;
    if (pSign && Math.sign(a) !== pSign) pAlt++;
    pSign = Math.sign(a);
  }
  if (chord / maxDim < 0.3 && nSeg >= 3) {
    const a = S[idx[idx.length - 2]], b = S[idx[1]];
    const joint = Math.abs(wrap(heading(S[0], b) - heading(a, S[S.length - 1])));
    if (joint < 0.6) nSeg--;
  }
  let alternating = 0;
  for (let j = 1; j < corners.length; j++) if (Math.sign(corners[j].a) !== Math.sign(corners[j - 1].a)) alternating++;
  const z = S[S.length - 1], h = Math.max(bb.h, 1e-6);
  return {
    elev, dev: dev, back, dy: (z.y - S[0].y) / maxDim, aspect: bb.h / Math.max(bb.w, 1e-6),
    sy: (S[0].y - bb.y) / h, ey: (z.y - bb.y) / h,
    straight, peak: best ? Math.abs(best.a) : 0, gap: chord / maxDim, turn: Math.abs(total), absTurn: abs,
    corners: corners.length, cornerMean, nSeg, alternating, pTurns, pAlt, pMax, arms, ratio, apexRatio, cornerIdx: ci, radial,
  };
}

const armsEven = (r) => smoothstep(0.5, 0.58, r) * smoothstep(2.8, 2.2, r);

/** Soft structural plausibility of each template shape given the features. */
function gates(f) {
  const closed = smoothstep(PARAMS.closedHi, PARAMS.closedLo, f.gap);
  const open = smoothstep(0.1, 0.22, f.gap);
  const T = f.turn, nC = f.corners;
  const notSpiral = 1 - smoothstep(0.22, 0.38, f.radial) * smoothstep(7, 8.5, T);
  return {
    circle: Math.max(closed, smoothstep(5.3, 5.9, T) * smoothstep(0.6, 0.45, f.gap)) * smoothstep(4.0, 5.0, T) * smoothstep(9.2, 8.2, T) * smoothstep(2.6, 1.6, nC) * notSpiral
      * smoothstep(1.9, 1.5, f.peak),
    star: closed * smoothstep(7.8, 9.2, T) * smoothstep(15, 13.5, T) * smoothstep(2, 3.2, nC) * (f.nSeg >= 5 && f.nSeg <= 7 ? 1 : 0.3),
    spiral: smoothstep(7.4, 8.6, T) * smoothstep(0.2, 0.34, f.radial) * smoothstep(0.1, 0.2, f.gap),
    // ϟ: open, drawn downward, taller than wide, 2–3 sharp alternating turns
    zig: open * smoothstep(0.2, 0.45, f.dy) * smoothstep(0.62, 0.88, f.aspect) * smoothstep(1.2, 1.8, Math.max(nC, f.pTurns))
      * smoothstep(4.6, 3.6, Math.max(nC, f.pTurns)) * smoothstep(0.9, 1.3, f.peak)
      * (f.pAlt >= 1 ? 1 : smoothstep(3.9, 3.1, T) * (f.alternating >= 1 ? 1 : 0.35)),
    // two straight arms of similar length and a clear bend: a sharp apex (arm ratio at that corner) or
    // a wide-open V's bulge off its chord (arm ratio at the farthest point)
    vee: open * Math.max(smoothstep(0.45, 0.75, f.peak) * smoothstep(0.45, 0.8, T) * armsEven(f.ratio), smoothstep(0.17, 0.24, f.dev) * armsEven(f.apexRatio))
      * smoothstep(0.84, 0.92, f.arms) * smoothstep(4.0, 3.5, T) * smoothstep(2.6, 1.6, Math.min(nC, f.pTurns)),
    // stem drawn upward from the bottom, then about one loop at the top
    spear: smoothstep(0.18, 0.3, f.gap) * smoothstep(-0.12, -0.3, f.dy) * smoothstep(0.65, 0.85, f.sy) * smoothstep(0.85, 0.65, f.ey)
      * smoothstep(2.8, 3.6, T) * smoothstep(9.0, 8.0, T),
  };
}

/** Straight-stroke scores. Flick: straight and upward (perfect when near vertical). */
function lineScore(st) {
  return 0.45 + 0.55 * clamp((st - PARAMS.lineMin) / (1 - PARAMS.lineMin), 0, 1);
}
function flickScore(st, elev) {
  return lineScore(st) * (1 - PARAMS.flickTiltCost * smoothstep(90 - PARAMS.flickTiltFree, 40, elev));
}
/** A slightly bowed stroke (below lineMin straightness, little bulge, no backtracking) is still a
 *  weaker flick (upward) or line (sideways); scores stay just above minScore. */
function bowed(f) {
  if (f.straight < PARAMS.bowMin || f.dev > PARAMS.bowDev || f.back > 0.1 || f.elev <= -PARAMS.splitElev) return null;
  const k = (f.straight - PARAMS.bowMin) / (PARAMS.lineMin - PARAMS.bowMin);
  if (f.elev < PARAMS.splitElev) return { shape: 'line', score: 0.335 + 0.11 * k };
  return { shape: 'flick', score: 0.335 + 0.11 * k - 0.03 * smoothstep(90 - PARAMS.flickTiltFree, 40, f.elev) };
}

function grade(shape, score) {
  const t = QUALITY_T[shape] || QUALITY_T.default;
  return score >= t[0] ? 'perfect' : score >= t[1] ? 'good' : 'faint';
}

/** Spear head: the first point where the stroke has turned ≥ 45° away from the stem. */
function spearTip(P) {
  const h0 = heading(P[0], P[Math.min(P.length - 1, 8)]);
  for (let i = 8; i < P.length - 1; i++) if (Math.abs(wrap(heading(P[i], P[i + 1]) - h0)) > Math.PI / 4) return { ...P[i] };
  return { ...P[P.length >> 1] };
}

/**
 * @param {{x:number,y:number}[]} points stroke in logical px
 * @param {string[]} [allowed] shapes the player knows (default: all)
 * @param {{detail?:boolean, debug?:boolean}} [opts] detail → include match data for the ghost preview
 */
export function recognize(points, allowed = SHAPES, opts = {}) {
  const fail = (reason, shape = null, score = 0) => ({ shape, score, quality: 'fail', reason, tip: null, scores: null });
  if (!points || points.length < 2) return fail(REASONS.small);
  const bb = bbox(points), diag = Math.hypot(bb.w, bb.h);
  if (diag < PARAMS.minFlick || pathLength(points) < PARAMS.minFlick) return fail(REASONS.small);
  const P = resample(points, N);
  const S = smooth(P, 2);
  const f = features(P, S, bb);
  const scores = {};
  for (const s of SHAPES) scores[s] = 0;
  const out0 = {};
  let m = null;
  if (f.straight > PARAMS.lineMin) {
    // straight: direction decides. |elev| ≤ 35° line, ≥ 40° up flick; the gap splits at splitElev.
    if (f.elev <= -PARAMS.splitElev) return { ...fail(REASONS.down), features: f, scores };
    if (f.elev >= PARAMS.splitElev) scores.flick = flickScore(f.straight, f.elev);
    else if (diag < PARAMS.minSize) return fail(REASONS.small);
    else scores.line = lineScore(f.straight);
  } else if (diag < PARAMS.minSize) {
    // too small for a sigil; only a (bowed) flick is possible
    const b = bowed(f);
    if (!b || b.shape !== 'flick') return fail(REASONS.small);
    scores.flick = b.score;
  } else {
    const cand = vectorize(smooth(P, 1));
    const bestBy = {};
    for (const t of TEMPLATES) {
      const r = match(t.v, cand.v, t.lim);
      if (!bestBy[t.shape] || r.cos > bestBy[t.shape].cos) bestBy[t.shape] = { cos: r.cos, angle: r.angle, t };
    }
    const g = gates(f);
    for (const s of SHAPES) {
      if (STRAIGHT.has(s)) continue;
      const d = Math.acos(bestBy[s].cos);
      scores[s] = clamp(1 - d / (PARAMS.angleScaleBy[s] || PARAMS.angleScale), 0, 1) * g[s];
      if (opts.debug) (out0.dists ||= {})[s] = d;
    }
    const b = bowed(f);
    if (b) scores[b.shape] = b.score;
    m = { bestBy, cand };
  }
  let best = null, second = 0;
  for (const s of SHAPES) {
    if (!best || scores[s] > scores[best]) { second = best ? scores[best] : 0; best = s; } else if (scores[s] > second) second = scores[s];
  }
  const score = scores[best];
  const out = { shape: best, score, quality: 'fail', reason: undefined, tip: null, scores, features: f, ...out0 };
  if (m && !STRAIGHT.has(best)) {
    const bm = m.bestBy[best];
    if (opts.detail) out.match = { v: bm.t.v, angle: bm.angle, mag: m.cand.mag, c: m.cand.c };
  }
  if (best === 'spear') out.tip = spearTip(P);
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
  if (STRAIGHT.has(res.shape || res.guess)) {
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
