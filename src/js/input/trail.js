// Stroke trail, ghost preview and joystick rendering, in logical pixels (ctx already scaled).
//   drawTrail(ctx, input, palette, t, opts?)  palette {main, light, glow} | '#hex'; t seconds;
//       opts {showPreview = true}. Also accepts drawTrail(ctx, input, {palette|color, t, showPreview}).
//   drawStick(ctx, input, t?, palette?)
// Everything is drawn as crisp 1-px squares (batched into one path per colour layer).

const FADE_MS = 220;

function hexToRgb(h) {
  const s = h.replace('#', '');
  const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(f, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(h, to, k) {
  const a = hexToRgb(h), b = hexToRgb(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

/** Normalise the palette argument (object, hex string, or the ui's options object). */
export function resolvePalette(p) {
  if (!p) return { main: '#9fd3ff', light: '#ffffff', glow: '#4fa3ff' };
  if (typeof p === 'string') return { main: p, light: mix(p, '#ffffff', 0.6), glow: p };
  if (p.palette || p.color) return resolvePalette(p.palette || p.color);
  return { main: p.main || '#9fd3ff', light: p.light || mix(p.main || '#9fd3ff', '#ffffff', 0.6), glow: p.glow || p.main || '#4fa3ff' };
}

/** Integer pixels along a polyline (Bresenham), with a 0..1 position along the stroke. */
export function rasterize(points) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i];
    let x0 = Math.round(a.x), y0 = Math.round(a.y);
    const x1 = Math.round(b.x), y1 = Math.round(b.y);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 2000; guard++) {
      const k = x0 * 4096 + y0;
      if (!seen.has(k)) { seen.add(k); out.push({ x: x0, y: y0, f: i / Math.max(1, points.length - 1) }); }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  return out;
}

function fillPixels(ctx, px, color, alpha, sizeOf) {
  if (!px.length) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const p of px) {
    const w = sizeOf(p);
    if (w <= 0) continue;
    const h = (w - 1) >> 1;
    ctx.rect(p.x - h, p.y - h, w, w);
  }
  ctx.fill();
}

function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawGhost(ctx, ghost, pal, t, locked) {
  const px = rasterize(ghost);
  const pulse = 0.32 + 0.1 * Math.sin(t * 8);
  fillPixels(ctx, px.filter((_, i) => i % 2 === 0), locked ? '#8a8a99' : pal.light, pulse, () => 1);
}

function drawStroke(ctx, pts, pal, t, alpha) {
  const px = rasterize(pts);
  // taper: tail thin, head thick
  fillPixels(ctx, px, pal.glow, 0.35 * alpha, (p) => (p.f > 0.5 ? 5 : p.f > 0.15 ? 3 : 1));
  fillPixels(ctx, px, pal.main, 0.9 * alpha, (p) => (p.f > 0.35 ? 3 : 1));
  fillPixels(ctx, px, pal.light, alpha, (p) => (p.f > 0.1 ? 1 : 0));
  // sparkle: a few twinkling pixels along the stroke + a star at the head
  const frame = Math.floor(t * 14);
  const sp = [];
  for (let i = 0; i < px.length; i += 7) if (hash(i, frame) > 0.7) sp.push(px[i]);
  fillPixels(ctx, sp.map((p) => ({ x: p.x + Math.round(hash(p.x, frame) * 4 - 2), y: p.y + Math.round(hash(p.y, frame) * 4 - 2) })), '#ffffff', alpha, () => 1);
  const h = px[px.length - 1];
  if (h) {
    const r = frame % 2 ? 2 : 3;
    const star = [{ x: h.x, y: h.y }];
    for (let k = 1; k <= r; k++) star.push({ x: h.x + k, y: h.y }, { x: h.x - k, y: h.y }, { x: h.x, y: h.y + k }, { x: h.x, y: h.y - k });
    fillPixels(ctx, star, '#ffffff', alpha, () => 1);
  }
}

export function drawTrail(ctx, input, palette, t, opts) {
  if (palette && typeof palette === 'object' && ('t' in palette || 'showPreview' in palette || 'color' in palette || 'palette' in palette)) {
    opts = palette; t = palette.t;
  }
  t = t || 0;
  const pal = resolvePalette(palette);
  const showPreview = !opts || opts.showPreview !== false;
  ctx.save();
  if (input.drawing && input.stroke && input.stroke.length) {
    const pv = input.preview;
    if (showPreview && pv && pv.ghost && pv.ghost.length > 1) drawGhost(ctx, pv.ghost, pal, t, pv.locked);
    drawStroke(ctx, input.stroke, pal, t, 1);
  } else if (input.released) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const age = now - input.released.at;
    if (age >= 0 && age < FADE_MS) {
      const fail = input.released.quality === 'fail';
      drawStroke(ctx, input.released.points, fail ? { main: '#77727f', light: '#b8b3c2', glow: '#3d3a44' } : pal, t, 1 - age / FADE_MS);
    }
  }
  ctx.restore();
}

/** Pixel circle outline (midpoint algorithm). */
export function circlePixels(cx, cy, r) {
  const out = [];
  let x = r, y = 0, err = 1 - r;
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) out.push({ x: cx + a, y: cy + b });
    y++;
    if (err < 0) err += 2 * y + 1; else { x--; err += 2 * (y - x) + 1; }
  }
  return out;
}

function discPixels(cx, cy, r) {
  const out = [];
  for (let y = -r; y <= r; y++) {
    const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    for (let x = -w; x <= w; x++) out.push({ x: cx + x, y: cy + y });
  }
  return out;
}

export function drawStick(ctx, input, t = 0, palette) {
  const s = input.stick;
  if (!s || !s.active) return;
  const pal = resolvePalette(palette || { main: '#ffffff', light: '#ffffff', glow: '#ffffff' });
  const ox = Math.round(s.ox), oy = Math.round(s.oy), kx = Math.round(s.x), ky = Math.round(s.y);
  ctx.save();
  fillPixels(ctx, discPixels(ox, oy, 21), '#000000', 0.18, () => 1);
  fillPixels(ctx, circlePixels(ox, oy, 22), pal.light, 0.45, () => 1);
  fillPixels(ctx, circlePixels(ox, oy, 4), pal.light, 0.25, () => 1);
  fillPixels(ctx, discPixels(kx, ky + 1, 7), '#000000', 0.35, () => 1);
  fillPixels(ctx, discPixels(kx, ky, 7), pal.main, 0.75 + 0.05 * Math.sin(t * 6), () => 1);
  fillPixels(ctx, circlePixels(kx, ky, 7), pal.glow, 0.9, () => 1);
  fillPixels(ctx, [{ x: kx - 3, y: ky - 3 }, { x: kx - 2, y: ky - 3 }, { x: kx - 3, y: ky - 2 }], '#ffffff', 0.9, () => 1);
  ctx.restore();
}
