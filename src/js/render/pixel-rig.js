// The angler's gear in pixel art: rod (tapered, lit from the top-left, with
// guides and thread wraps), spinning reel with a rotating handle, gloves.
import { makeRamp, rgbCss } from './sprite-util.js';

const ROD = { out: [10, 13, 18], base: [34, 41, 50], mid: [52, 62, 74], hi: [118, 136, 152] };
const METAL = makeRamp('#9fb3b8'), HOUSE = makeRamp('#2f4048'), LEATHER = makeRamp('#6e4a34'), CUFF = makeRamp('#d8583e');
const LINE = [[214, 232, 228], [160, 184, 186]];
const qp = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;
let mask = null, mw = 0, mh = 0;

function px(ctx, x, y, c) { ctx.fillStyle = rgbCss(c); ctx.fillRect(x, y, 1, 1); }

/** rod as a tapered quadratic; returns helpers for attachments */
export function drawRod(ctx, L, tip, k) {
  const { W, H, U } = L, bx = W * .9, by = H + 30 * U, cx = W * .8 - k * W * .08, cy = (H + tip.y) / 2 + k * H * .08;
  if (!mask || mw !== W || mh !== H) { mw = W; mh = H; mask = new Uint8Array(W * H); } else mask.fill(0);
  const at = u => [qp(bx, cx, tip.x, u), qp(by, cy, tip.y, u)];
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const n = 220;
  for (let i = 0; i <= n; i++) {
    const u = i / n, [x, y] = at(u), r = Math.max(.5, (9 - 7 * u) * U * .7);
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      if ((xx + .5 - x) ** 2 + (yy + .5 - y) ** 2 <= r * r + .25) {
        mask[yy * W + xx] = 1 + Math.min(200, Math.round(u * 200));
        x0 = Math.min(x0, xx); y0 = Math.min(y0, yy); x1 = Math.max(x1, xx); y1 = Math.max(y1, yy);
      }
    }
  }
  const m = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : mask[y * W + x]);
  const wraps = [.36, .55, .72, .86];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = m(x, y); if (!v) continue;
    const u = (v - 1) / 200, wrap = wraps.some(w => Math.abs(u - w) < .012);
    let c;
    if (!m(x + 1, y) || !m(x, y + 1)) c = ROD.out;
    else if (!m(x - 1, y) || !m(x, y - 1)) c = wrap ? [232, 196, 96] : ROD.hi;
    else c = wrap ? [176, 128, 48] : u < .12 ? [92, 64, 44] : ROD.mid;
    if (c === ROD.mid && (!m(x + 2, y) || !m(x, y + 2))) c = ROD.base;
    px(ctx, x, y, c);
  }
  // guides: small metal loops on the upper side of the blank
  for (const w of wraps) {
    const [x, y] = at(w), [x2, y2] = at(w + .01), nx = (y2 - y), ny = -(x2 - x), nl = Math.hypot(nx, ny) || 1;
    const gx = Math.round(x + nx / nl * 2.5), gy = Math.round(y + ny / nl * 2.5);
    px(ctx, gx, gy, METAL[4]); px(ctx, gx + 1, gy, METAL[2]); px(ctx, gx, gy + 1, METAL[1]);
  }
  return { at };
}

/** filled ellipse blob with a 1-px outline, top-left light and optional decoration */
function blob(ctx, cx, cy, ra, rb, ang, ramp, decor) {
  const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.ceil(Math.max(ra, rb)) + 1;
  const loc = (x, y) => { const dx = x + .5 - cx, dy = y + .5 - cy; return [(dx * ca + dy * sa) / ra, (-dx * sa + dy * ca) / rb]; };
  const ins = (x, y) => { const [a, b] = loc(x, y); return a * a + b * b <= 1; };
  for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
    if (!ins(x, y)) continue;
    let t = 3, rp = ramp;
    if (!ins(x + 1, y) || !ins(x, y + 1)) t = 0;
    else if (!ins(x - 1, y) || !ins(x, y - 1)) t = 1;
    else if (!ins(x - 2, y - 2)) t = 4;
    else if (!ins(x + 2, y + 2)) t = 2;
    if (decor && t > 0) { const d = decor(...loc(x, y), t); if (d) { t = d[0]; rp = d[1] || ramp; } }
    px(ctx, x, y, rp[t]);
  }
}

export function drawReel(ctx, L, rod, ang, hold) {
  const { U } = L, [ox, oy] = rod.at(.2), rx = Math.round(ox - 16 * U), ry = Math.round(oy), rr = Math.max(5, Math.round(22 * U));
  // foot connecting reel to the blank
  for (let i = 0; i < 4; i++) px(ctx, rx + rr - 2 + i, ry - 1 + (i >> 1), HOUSE[1 + (i & 1)]);
  for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
    const r = Math.hypot(x + .5, y + .5);
    if (r > rr) continue;
    const lit = (-(x + .5) - (y + .5)) / (r || 1);
    let c;
    if (r > rr - 1) c = HOUSE[lit > .3 ? 2 : 0];
    else if (r > rr - 2.6) c = METAL[lit > .5 ? 5 : lit > -.2 ? 3 : 1];
    else if (r > 2.2) c = LINE[Math.floor(r) & 1 ? 0 : 1].map((v, i) => Math.round(v * (lit > 0 ? 1 : .82)));
    else c = METAL[r < 1.2 ? 5 : 2];
    px(ctx, rx + x, ry + y, c);
  }
  // spinning handle
  const hl = rr + 3, hx = rx + Math.cos(ang) * hl, hy = ry + Math.sin(ang) * hl;
  const n = Math.ceil(hl);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(rx + Math.cos(ang) * hl * i / n), y = Math.round(ry + Math.sin(ang) * hl * i / n);
    px(ctx, x, y, METAL[4]); px(ctx, x + 1, y + 1, METAL[1]);
  }
  px(ctx, rx, ry, METAL[5]);
  glove(ctx, hx, hy, 13 * U, 10 * U, ang, hold);
}

function glove(ctx, x, y, ra, rb, ang, hold) {
  blob(ctx, x, y, Math.max(3, ra), Math.max(2.5, rb), ang, LEATHER, (a, b, t) => {
    if (a > .62) return [t === 0 ? 0 : Math.min(4, t), CUFF];
    if (Math.abs(a + .1) < .09 && b < .3) return [1];
    if (hold && Math.abs(a - .3) < .08 && b < .2) return [1];
    return null;
  });
}

/** gloved hand gripping the rod near its butt */
export function drawGrip(ctx, L, rod) {
  const [gx, gy] = rod.at(.08), U = L.U;
  blob(ctx, gx, gy, 24 * U, 16 * U, -.9, LEATHER, (a, b, t) => {
    if (a > .7) return [t === 0 ? 0 : Math.min(4, t), CUFF];
    for (const k of [-.5, -.15, .2]) if (Math.abs(a - k) < .06 && b < -.05) return [1];
    if (Math.abs(b - .35) < .07 && a < .55 && a > -.7) return [2];
    return null;
  });
}
