// STUB — stands in for src/js/input (input team) only when the real module fails to import.
// Implements the Input API from src/js/contract.js with a crude heuristic recogniser.
import { VIEW_W, VIEW_H, SHAPES } from '../../legacy-contract.js';

function classify(pts, allowed) {
  if (pts.length < 4) return { shape: null, score: 0, quality: 'fail', reason: '너무 짧아요' };
  let len = 0, minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, turns = 0, total = 0, prevA = null;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
    if (i) {
      const dx = p.x - pts[i - 1].x, dy = p.y - pts[i - 1].y; const d = Math.hypot(dx, dy); len += d;
      if (d > 2) { const a = Math.atan2(dy, dx); if (prevA != null) { let da = a - prevA; da = Math.atan2(Math.sin(da), Math.cos(da)); total += da; if (Math.abs(da) > 0.9) turns++; } prevA = a; }
    }
  }
  const size = Math.hypot(maxX - minX, maxY - minY);
  if (size < 10) return { shape: null, score: 0, quality: 'fail', reason: '룬이 너무 작아요' };
  const a = pts[0], b = pts[pts.length - 1]; const chord = Math.hypot(b.x - a.x, b.y - a.y);
  const closed = chord < size * 0.25;
  let shape;
  if (chord / len > 0.92) shape = 'line';
  else if (Math.abs(total) > Math.PI * 3) shape = 'spiral';
  else if (closed && turns >= 4) shape = 'star';
  else if (closed && turns >= 2) shape = 'tri';
  else if (closed) shape = 'circle';
  else if (turns >= 2) shape = 'zig';
  else if (turns === 1) shape = 'vee';
  else shape = 'arrow';
  if (allowed && !allowed.includes(shape)) return { shape, score: 0.6, quality: 'fail', reason: '아직 모르는 룬이에요' };
  const score = 0.75 + Math.random() * 0.25;
  return { shape, score, quality: score > 0.93 ? 'perfect' : score > 0.82 ? 'good' : 'faint' };
}

export function createInput(canvas, opts = {}) {
  let lefty = !!opts.lefty, enabled = true, allowed = SHAPES.slice(), mirror = false, blocked = [];
  const keys = new Set(); const events = []; const pointers = new Map();
  const api = {
    move: { x: 0, y: 0 }, drawing: false, stroke: null, preview: null,
    stick: { active: false, ox: 0, oy: 0, x: 0, y: 0 },
    poll() { return events.splice(0); },
    setLefty(v) { lefty = !!v; }, setMirror(v) { mirror = !!v; }, setBlocked(r) { blocked = r || []; },
    setAllowed(s) { allowed = s ? s.slice() : SHAPES.slice(); }, setEnabled(v) { enabled = !!v; if (!v) reset(); },
    screenToLogical(cx, cy) {
      const r = canvas.getBoundingClientRect();
      if (opts.view) { const v = opts.view(); return { x: (cx - r.left - v.ox) / v.scale, y: (cy - r.top - v.oy) / v.scale }; }
      return { x: (cx - r.left) / r.width * VIEW_W, y: (cy - r.top) / r.height * VIEW_H };
    },
    destroy() { canvas.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); },
  };
  let lastStickTap = 0;
  function reset() { pointers.clear(); api.drawing = false; api.stroke = null; api.preview = null; api.stick.active = false; }
  function isStickSide(x) { return lefty ? x > VIEW_W * 0.6 : x < VIEW_W * 0.4; }
  function down(e) {
    if (!enabled) return;
    const p = api.screenToLogical(e.clientX, e.clientY);
    if (isStickSide(p.x)) {
      const now = performance.now(); if (now - lastStickTap < 280) events.push({ type: 'dodge' }); lastStickTap = now;
      pointers.set(e.pointerId, 'stick'); Object.assign(api.stick, { active: true, ox: p.x, oy: p.y, x: p.x, y: p.y });
    } else if (!api.drawing && !blocked.some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h)) {
      pointers.set(e.pointerId, 'draw'); api.drawing = true; api.stroke = [{ x: p.x, y: p.y, t: performance.now() / 1000 }];
    }
    e.preventDefault();
  }
  function mv(e) {
    const role = pointers.get(e.pointerId); if (!role) return;
    const p = api.screenToLogical(e.clientX, e.clientY);
    if (role === 'stick') {
      const dx = p.x - api.stick.ox, dy = p.y - api.stick.oy, d = Math.hypot(dx, dy), m = Math.min(d, 24);
      api.stick.x = api.stick.ox + (d ? dx / d * m : 0); api.stick.y = api.stick.oy + (d ? dy / d * m : 0);
      api.move = d > 3 ? { x: dx / d * m / 24, y: dy / d * m / 24 } : { x: 0, y: 0 };
    } else {
      api.stroke.push({ x: p.x, y: p.y, t: performance.now() / 1000 });
      const r = classify(api.stroke, allowed); api.preview = r.shape ? { shape: r.shape, score: r.score } : null;
    }
  }
  function up(e) {
    const role = pointers.get(e.pointerId); if (!role) return; pointers.delete(e.pointerId);
    if (role === 'stick') { api.stick.active = false; api.move = { x: 0, y: 0 }; return; }
    let pts = api.stroke; api.drawing = false; api.stroke = null; api.preview = null;
    if (mirror) pts = pts.map((q) => ({ ...q, x: VIEW_W - q.x }));
    const a = pts[0], b = pts[pts.length - 1];
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (len < 4) { events.push({ type: 'tap', x: a.x, y: a.y }); return; }
    const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const r = classify(pts, allowed); const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    events.push({ type: 'cast', g: { ...r, points: pts, center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, start: a, end: b,
      dir: { x: (b.x - a.x) / d, y: (b.y - a.y) / d }, size: Math.hypot(maxX - minX, maxY - minY), length: len,
      duration: b.t - a.t, mirrored: mirror } });
  }
  const KM = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  function keyMove() { let x = 0, y = 0; for (const k of keys) if (KM[k]) { x += KM[k][0]; y += KM[k][1]; } const d = Math.hypot(x, y); if (!api.stick.active) api.move = d ? { x: x / d, y: y / d } : { x: 0, y: 0 }; }
  function kd(e) { if (!enabled) return; if (e.code === 'Space') { events.push({ type: 'dodge' }); e.preventDefault(); } keys.add(e.code); keyMove(); }
  function ku(e) { keys.delete(e.code); keyMove(); }
  canvas.addEventListener('pointerdown', down); window.addEventListener('pointermove', mv);
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  return api;
}
