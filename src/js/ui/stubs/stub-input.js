// STUB — stands in for src/js/input when the real module fails to import (or ?stub=input).
// Implements the v2 Input API from src/js/contract.js (pad-only casts, preview, last) with a crude
// heuristic recogniser (closure, turning, corners).
import { SHAPES, PAD } from '../../contract.js';

function classify(pts, allowed) {
  if (pts.length < 4) return { shape: null, score: 0, quality: 'fail', reason: '너무 작아요' };
  let len = 0, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, turns = 0, total = 0, prevA = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    if (i) {
      const dx = p.x - pts[i - 1].x, dy = p.y - pts[i - 1].y, d = Math.hypot(dx, dy); len += d;
      if (d > 2) {
        const a = Math.atan2(dy, dx);
        if (prevA != null) { let da = a - prevA; da = Math.atan2(Math.sin(da), Math.cos(da)); total += da; if (Math.abs(da) > 0.9) turns++; }
        prevA = a;
      }
    }
  }
  const size = Math.hypot(maxX - minX, maxY - minY);
  if (size < 14) return { shape: null, score: 0, quality: 'fail', reason: '너무 작아요' };
  const a = pts[0], b = pts[pts.length - 1], chord = Math.hypot(b.x - a.x, b.y - a.y);
  const closed = chord < size * 0.3;
  let shape;
  if (chord / len > 0.92) shape = (a.y - b.y) > Math.abs(b.x - a.x) * 0.84 ? 'flick' : 'line'; // up = flick
  else if (Math.abs(total) > Math.PI * 3.2) shape = 'spiral';
  else if (!closed && turns === 0 && Math.abs(total) > 3.5) shape = 'circle'; // an unfinished loop
  else if (closed && turns >= 4) shape = 'star';
  else if (closed) shape = 'circle';
  else if (turns >= 2) shape = 'zig';
  else if (turns === 1) shape = 'vee';
  else shape = 'spear';
  const score = closed || shape === 'line' ? 0.9 : 0.75;
  if (allowed && !allowed.includes(shape)) return { shape, score, quality: 'fail', reason: '아직 배우지 않은 룬이에요' };
  return { shape, score, quality: score > 0.88 ? 'perfect' : 'good', reason: undefined };
}

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export function createInput(canvas, opts = {}) {
  const pad = opts.pad || PAD;
  let enabled = true, allowed = SHAPES.slice(), mirror = false, blocked = [];
  let queue = [], draw = null, press = null;
  const now = () => performance.now();
  const api = {
    drawing: false, stroke: null, preview: null, last: null, previews: 0,
    poll() { const q = queue; queue = []; return q; },
    setMirror(v) { mirror = !!v; }, setBlocked(r) { blocked = Array.isArray(r) ? r : []; },
    setAllowed(s) { allowed = Array.isArray(s) ? s.slice() : SHAPES.slice(); }, setEnabled(v) { enabled = !!v; if (!v) reset(); },
    screenToLogical(cx, cy) {
      const r = canvas.getBoundingClientRect();
      const v = opts.view ? opts.view(r) : { scale: r.width / 216, ox: 0, oy: 0 };
      return { x: (cx - r.left - v.ox) / v.scale, y: (cy - r.top - v.oy) / v.scale };
    },
    destroy() { for (const [n, f] of L) canvas.removeEventListener(n, f); },
    get mirror() { return mirror; },
  };
  function reset() { draw = null; press = null; api.drawing = false; api.stroke = null; api.preview = null; }
  const down = (e) => {
    if (!enabled || draw || press || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const p = api.screenToLogical(e.clientX, e.clientY);
    if (!inRect(p, pad)) { press = { id: e.pointerId, ...p }; return; }
    if (blocked.some((r) => inRect(p, r))) { queue.push({ type: 'blocked', x: p.x, y: p.y, reason: '그림판이 가려졌어요' }); return; }
    draw = { id: e.pointerId, t0: now(), lp: now(), pts: [{ x: p.x, y: p.y, t: 0 }] };
    api.drawing = true; api.stroke = draw.pts;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
  };
  const move = (e) => {
    if (!draw || e.pointerId !== draw.id) return;
    const p = api.screenToLogical(e.clientX, e.clientY);
    draw.pts.push({ x: p.x, y: p.y, t: (now() - draw.t0) / 1000 });
    if (now() - draw.lp >= 50 && draw.pts.length > 4) {
      draw.lp = now(); api.previews++;
      const r = classify(draw.pts, SHAPES);
      api.preview = r.shape ? { shape: r.shape, score: r.score, ok: r.quality !== 'fail', locked: !allowed.includes(r.shape) } : null;
    }
  };
  const up = (e) => {
    if (press && e.pointerId === press.id) { if (e.type === 'pointerup') queue.push({ type: 'tap', x: press.x, y: press.y }); press = null; return; }
    if (!draw || e.pointerId !== draw.id) return;
    const pts = draw.pts; const dur = (now() - draw.t0) / 1000;
    if (e.type === 'pointerup') {
      let lo = 1e9, hi = -1e9, ylo = 1e9, yhi = -1e9;
      for (const p of pts) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y); }
      if (hi - lo + yhi - ylo < 8 && dur < 0.22) queue.push({ type: 'tap', x: pts[0].x, y: pts[0].y });
      else {
        const P = mirror ? pts.map((p) => ({ ...p, x: lo + hi - p.x })) : pts;
        const r = classify(P, allowed);
        const g = { shape: r.shape, quality: r.quality, score: r.score, reason: r.reason, points: P,
          center: { x: (lo + hi) / 2, y: (ylo + yhi) / 2 }, size: Math.hypot(hi - lo, yhi - ylo), duration: dur, mirrored: mirror };
        queue.push({ type: 'cast', g });
        api.last = { g, t: now(), points: pts, ghost: null };
      }
    }
    reset();
  };
  const L = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]];
  for (const [n, f] of L) canvas.addEventListener(n, f);
  canvas.style.touchAction = 'none';
  return api;
}
