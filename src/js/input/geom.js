// Small geometry helpers shared by the recogniser, gesture builder, trail and tests.
// Points are {x, y} (extra fields such as t are ignored). Pure functions, no allocation-heavy tricks.

export function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += dist(pts[i - 1], pts[i]);
  return d;
}

export function bbox(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function centroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

/** Resample a polyline to n points equally spaced along its length. */
export function resample(pts, n) {
  const out = [{ x: pts[0].x, y: pts[0].y }];
  if (pts.length < 2) {
    while (out.length < n) out.push({ x: pts[0].x, y: pts[0].y });
    return out;
  }
  const L = pathLength(pts);
  if (L === 0) {
    while (out.length < n) out.push({ x: pts[0].x, y: pts[0].y });
    return out;
  }
  const step = L / (n - 1);
  let acc = 0;
  let prev = { x: pts[0].x, y: pts[0].y };
  for (let i = 1; i < pts.length && out.length < n; i++) {
    const cur = pts[i];
    let d = dist(prev, cur);
    while (acc + d >= step && out.length < n) {
      const k = (step - acc) / d;
      const q = { x: prev.x + k * (cur.x - prev.x), y: prev.y + k * (cur.y - prev.y) };
      out.push(q);
      prev = q;
      d = dist(prev, cur);
      acc = 0;
    }
    acc += d;
    prev = { x: cur.x, y: cur.y };
  }
  const last = pts[pts.length - 1];
  while (out.length < n) out.push({ x: last.x, y: last.y });
  out[n - 1] = { x: last.x, y: last.y };
  return out;
}

/** Moving-average smoothing (window 3), endpoints kept. */
export function smooth(pts, passes = 1) {
  let a = pts;
  for (let p = 0; p < passes; p++) {
    const b = new Array(a.length);
    b[0] = a[0];
    b[a.length - 1] = a[a.length - 1];
    for (let i = 1; i < a.length - 1; i++) {
      b[i] = { x: (a[i - 1].x + 2 * a[i].x + a[i + 1].x) / 4, y: (a[i - 1].y + 2 * a[i].y + a[i + 1].y) / 4 };
    }
    a = b;
  }
  return a;
}

/** Wrap an angle to (-PI, PI]. */
export function wrap(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

export function heading(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function unit(dx, dy, fx = 1, fy = 0) {
  const l = Math.hypot(dx, dy);
  return l > 1e-6 ? { x: dx / l, y: dy / l } : { x: fx, y: fy };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Hermite smoothstep from e0 to e1 (e0 may be > e1 for a falling edge). */
export function smoothstep(e0, e1, v) {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Dense polyline through vertices with `per` points per unit length (unit coords). */
export function densify(verts, step = 0.02) {
  const out = [];
  for (let i = 0; i < verts.length - 1; i++) {
    const a = verts[i], b = verts[i + 1];
    const n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = 0; k < n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n });
  }
  const l = verts[verts.length - 1];
  out.push({ x: l.x, y: l.y });
  return out;
}

/** Douglas–Peucker simplification; returns kept indices (first and last always kept). */
export function simplify(pts, eps) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const A = pts[a], B = pts[b];
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy);
    let bi = -1, bd = eps;
    for (let i = a + 1; i < b; i++) {
      const P = pts[i];
      const d = L > 1e-9 ? Math.abs(dx * (A.y - P.y) - dy * (A.x - P.x)) / L : Math.hypot(P.x - A.x, P.y - A.y);
      if (d > bd) { bd = d; bi = i; }
    }
    if (bi >= 0) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(i);
  return out;
}
