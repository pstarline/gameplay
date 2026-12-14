// STUB — stands in for src/js/input/trail.js only when the real module fails to import.
// drawTrail(ctx, input, palette, t, opts) / drawStick(ctx, input, t): ctx is already in logical pixels.

export function drawTrail(ctx, input, palette = {}, t = 0, opts = {}) {
  const pts = input && input.stroke;
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,12,28,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
  ctx.strokeStyle = palette.light || '#f6c84c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

export function drawStick(ctx, input) {
  const s = input && input.stick;
  if (!s || !s.active) return;
  ctx.save();
  ctx.globalAlpha = 0.5; ctx.strokeStyle = '#f4eee0'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(s.ox, s.oy, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.8; ctx.fillStyle = '#f4eee0';
  ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
