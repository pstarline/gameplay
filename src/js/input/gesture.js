// CastGesture builder (contract: src/js/contract.js, typedef CastGesture).
import { bbox, pathLength, unit, dist } from './geom.js';

/** Mirror points horizontally around their bbox centre (boss mirror twist). */
export function mirrorPoints(points) {
  const b = bbox(points), cx = b.x + b.w / 2;
  return points.map((p) => ({ x: 2 * cx - p.x, y: p.y, t: p.t }));
}

/**
 * @param {{x,y,t}[]} points stroke in logical px (already mirrored when the twist is on)
 * @param {{shape, score, quality, reason, tip}} res recogniser result
 * @param {boolean} mirrored
 * @returns {import('../legacy-contract.js').CastGesture}
 */
export function buildGesture(points, res, mirrored = false) {
  const b = bbox(points);
  const first = points[0], last = points[points.length - 1];
  const start = { x: first.x, y: first.y }, end = { x: last.x, y: last.y };
  // dir: arrow → tail→tip (shaft); otherwise start→end (fallback: first tangent, then +x)
  let dir;
  if (res.shape === 'arrow' && res.tip) {
    dir = unit(res.tip.x - start.x, res.tip.y - start.y);
  } else if (dist(start, end) > 2) {
    dir = unit(end.x - start.x, end.y - start.y);
  } else {
    const k = points.find((p) => dist(p, first) > 3) || last;
    dir = unit(k.x - first.x, k.y - first.y);
  }
  const g = {
    shape: res.quality === 'fail' && !res.shape ? null : res.shape,
    quality: res.quality,
    score: Math.round(res.score * 1000) / 1000,
    points: points.map((p) => ({ x: p.x, y: p.y, t: p.t ?? 0 })),
    center: { x: b.x + b.w / 2, y: b.y + b.h / 2 },
    start,
    end,
    dir,
    size: Math.hypot(b.w, b.h),
    length: pathLength(points),
    duration: Math.max(0, (last.t ?? 0) - (first.t ?? 0)),
    mirrored: !!mirrored,
  };
  if (res.quality === 'fail') g.reason = res.reason;
  return g;
}
