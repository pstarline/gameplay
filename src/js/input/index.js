// Input: floating joystick + rune stroke capture + keyboard (contract: src/js/contract.js).
//
// createInput(canvas, opts?) → Input
//   opts.lefty      start in left-hand mode (joystick on the right)
//   opts.keyTarget  EventTarget for keyboard (default window; null = no keyboard)
//   opts.view       () => {scale, ox, oy}: CSS px per logical px and the offset of logical (0,0)
//                   from the canvas rect's top-left. Default: see defaultView().
//   opts.now        clock in ms (default performance.now; tests inject a fake)
// Pointer model: a touch starting in the stick zone (left 40%, right 40% when lefty) drives the
// joystick, any other touch (and every mouse/pen press) draws. One stick + one draw pointer at a time.
import { VIEW_W, VIEW_H, SHAPES } from '../legacy-contract.js';
import { recognize, ghostPath, REASONS } from './recognizer.js';
import { buildGesture, mirrorPoints } from './gesture.js';
import { pathLength, dist } from './geom.js';

export const STICK_RADIUS = 22;
export const DEAD_ZONE = 0.15;
export const STICK_ZONE = 0.4;
export const DOUBLE_TAP_MS = 280;
export const MIN_STEP = 1.5;
export const TAP_LEN = 8;
export const TAP_MS = 220;
export const MAX_STROKE_MS = 2500;
export const PREVIEW_MS = 60;

const KEY_DIRS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Default mapping: a canvas with the 16:9 view's aspect is the view; otherwise the view is
 *  drawn inside it at an integer device-pixel scale, centred (letterboxed). */
export function defaultView(rect, dpr = 1) {
  const aspect = VIEW_W / VIEW_H;
  if (Math.abs(rect.width / rect.height - aspect) / aspect < 0.01) return { scale: rect.width / VIEW_W, ox: 0, oy: 0 };
  const fit = Math.min(rect.width * dpr / VIEW_W, rect.height * dpr / VIEW_H);
  const scale = (fit >= 1 ? Math.floor(fit) : fit) / dpr;
  return { scale, ox: (rect.width - VIEW_W * scale) / 2, oy: (rect.height - VIEW_H * scale) / 2 };
}

export function createInput(canvas, opts = {}) {
  const now = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const keyTarget = opts.keyTarget !== undefined ? opts.keyTarget : (typeof window !== 'undefined' ? window : null);
  let lefty = !!opts.lefty, mirror = false, enabled = true;
  let blocked = [], allowed = SHAPES.slice();
  let queue = [];
  let joy = null;        // {id, ox, oy, x, y, t0}
  let draw = null;       // {id, pts, t0, lastPreview}
  const ignored = new Set();
  let lastTap = null;    // {t, x, y} last short joystick tap
  const keys = new Set();

  const input = {
    move: { x: 0, y: 0 },
    drawing: false,
    stroke: null,
    preview: null,
    stick: { active: false, ox: 0, oy: 0, x: 0, y: 0 },
    /** last finished stroke for the trail's fade-out: {points, shape, quality, at (ms)} */
    released: null,
    poll() { maybeAutoRelease(now()); const q = queue; queue = []; return q; },
    setLefty(v) { lefty = !!v; },
    setMirror(v) { mirror = !!v; },
    setBlocked(rects) { blocked = Array.isArray(rects) ? rects.filter(Boolean) : []; },
    setAllowed(shapes) { allowed = Array.isArray(shapes) ? shapes.slice() : SHAPES.slice(); },
    setEnabled(v) { enabled = !!v; if (!enabled) reset(); },
    destroy,
    screenToLogical,
    get lefty() { return lefty; },
    get mirror() { return mirror; },
  };

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const v = opts.view ? opts.view(rect) : defaultView(rect, dpr);
    return { x: (clientX - rect.left - v.ox) / v.scale, y: (clientY - rect.top - v.oy) / v.scale };
  }

  const stamp = (e) => (opts.now ? now() : (Number.isFinite(e.timeStamp) && e.timeStamp > 0 ? e.timeStamp : now()));
  const inStickZone = (p) => (lefty ? p.x > VIEW_W * (1 - STICK_ZONE) : p.x < VIEW_W * STICK_ZONE);
  const inBlocked = (p) => blocked.some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);

  function updateMove() {
    let x = 0, y = 0;
    if (joy) {
      const dx = joy.x - joy.ox, dy = joy.y - joy.oy, m = Math.hypot(dx, dy) / STICK_RADIUS;
      if (m > DEAD_ZONE) {
        const k = Math.min(1, (m - DEAD_ZONE) / (1 - DEAD_ZONE)) / m / STICK_RADIUS;
        x = dx * k; y = dy * k;
      }
    } else if (keys.size) {
      for (const c of keys) { const d = KEY_DIRS[c]; if (d) { x += d[0]; y += d[1]; } }
      const l = Math.hypot(x, y);
      if (l > 0) { x /= l; y /= l; }
    }
    input.move = { x, y };
    input.stick = joy ? { active: true, ox: joy.ox, oy: joy.oy, x: joy.x, y: joy.y } : { active: false, ox: 0, oy: 0, x: 0, y: 0 };
  }

  function setKnob(p) {
    const dx = p.x - joy.ox, dy = p.y - joy.oy, d = Math.hypot(dx, dy);
    const k = d > STICK_RADIUS ? STICK_RADIUS / d : 1;
    joy.x = joy.ox + dx * k; joy.y = joy.oy + dy * k;
    joy.moved = Math.max(joy.moved, d);
    updateMove();
  }

  function capture(e) {
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
  }

  function onDown(e) {
    if (!enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault?.();
    const p = screenToLogical(e.clientX, e.clientY);
    const t = stamp(e);
    if (e.pointerType === 'touch' && inStickZone(p)) {
      if (joy) { ignored.add(e.pointerId); return; }
      if (lastTap && t - lastTap.t <= DOUBLE_TAP_MS && dist(p, lastTap) <= 40) {
        queue.push({ type: 'dodge' });
        lastTap = null;
      }
      joy = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y, t0: t, moved: 0 };
      capture(e);
      updateMove();
      return;
    }
    if (draw) { ignored.add(e.pointerId); return; }
    if (inBlocked(p)) {
      ignored.add(e.pointerId);
      queue.push({ type: 'blocked', x: p.x, y: p.y, reason: REASONS.blocked });
      return;
    }
    draw = { id: e.pointerId, pts: [{ x: p.x, y: p.y, t: 0 }], t0: t, lastPreview: t };
    input.drawing = true;
    input.stroke = draw.pts;
    input.preview = null;
    capture(e);
  }

  function addPoint(p, t) {
    const pts = draw.pts, l = pts[pts.length - 1];
    if (dist(l, p) >= MIN_STEP) pts.push({ x: p.x, y: p.y, t: (t - draw.t0) / 1000 });
  }

  function onMove(e) {
    if (!enabled) return;
    if (joy && e.pointerId === joy.id) { setKnob(screenToLogical(e.clientX, e.clientY)); return; }
    if (!draw || e.pointerId !== draw.id) return;
    const list = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const evs = list && list.length ? list : [e];
    for (const ce of evs) addPoint(screenToLogical(ce.clientX, ce.clientY), stamp(ce));
    const t = stamp(e);
    if (t - draw.t0 >= MAX_STROKE_MS) { finish(t, true); return; }
    if (t - draw.lastPreview >= PREVIEW_MS) { draw.lastPreview = t; updatePreview(); }
  }

  function onUp(e) {
    if (ignored.delete(e.pointerId)) return;
    const cancel = e.type === 'pointercancel';
    if (joy && e.pointerId === joy.id) {
      const t = stamp(e);
      const short = t - joy.t0 < 250 && joy.moved < 6;
      lastTap = short && !cancel ? { t, x: joy.ox, y: joy.oy } : null;
      joy = null;
      updateMove();
      return;
    }
    if (draw && e.pointerId === draw.id) {
      if (cancel || !enabled) { clearStroke(); return; }
      const t = stamp(e);
      addPoint(screenToLogical(e.clientX, e.clientY), t);
      finish(t, false);
    }
  }

  function updatePreview() {
    const pts = draw.pts;
    if (pts.length < 4 || pathLength(pts) < 12) { input.preview = null; return; }
    const P = mirror ? mirrorPoints(pts) : pts;
    const res = recognize(P, SHAPES, { detail: true });
    const shape = res.shape || res.guess || null;
    if (!shape || res.score < 0.15) { input.preview = null; return; }
    let ghost = ghostPath(P, res);
    if (ghost && mirror) {
      const cx = P.reduce((a, p) => Math.min(a, p.x), Infinity) + P.reduce((a, p) => Math.max(a, p.x), -Infinity);
      ghost = ghost.map((g) => ({ x: cx - g.x, y: g.y }));
    }
    input.preview = { shape, score: res.score, ok: res.quality !== 'fail', locked: !allowed.includes(shape), ghost };
  }

  function finish(t, auto) {
    const pts = draw.pts;
    const len = pathLength(pts), dur = (t - draw.t0);
    if (auto) ignored.add(draw.id);
    if (len < TAP_LEN && dur < TAP_MS) {
      queue.push({ type: 'tap', x: pts[0].x, y: pts[0].y });
    } else {
      const P = mirror ? mirrorPoints(pts) : pts;
      const res = recognize(P, allowed);
      const g = buildGesture(P, res, mirror);
      queue.push({ type: 'cast', g });
      input.released = { points: pts, shape: g.shape, quality: g.quality, at: now() };
    }
    clearStroke();
  }

  function maybeAutoRelease(t) {
    if (draw && t - draw.t0 >= MAX_STROKE_MS) finish(t, true);
  }

  function clearStroke() {
    draw = null;
    input.drawing = false;
    input.stroke = null;
    input.preview = null;
  }

  function reset() {
    if (draw) ignored.add(draw.id);
    if (joy) ignored.add(joy.id);
    clearStroke();
    joy = null;
    keys.clear();
    lastTap = null;
    updateMove();
  }

  function onKeyDown(e) {
    if (!enabled) return;
    const c = e.code;
    if (KEY_DIRS[c]) { keys.add(c); updateMove(); e.preventDefault?.(); return; }
    if (e.repeat) return;
    if (c === 'Space') { queue.push({ type: 'dodge' }); e.preventDefault?.(); } else if (c === 'Escape' || c === 'KeyP') queue.push({ type: 'pause' });
  }
  function onKeyUp(e) { if (keys.delete(e.code)) updateMove(); }
  function onBlur() { keys.clear(); updateMove(); }
  const noMenu = (e) => e.preventDefault?.();

  const L = [
    [canvas, 'pointerdown', onDown], [canvas, 'pointermove', onMove], [canvas, 'pointerup', onUp],
    [canvas, 'pointercancel', onUp], [canvas, 'contextmenu', noMenu],
  ];
  if (keyTarget) L.push([keyTarget, 'keydown', onKeyDown], [keyTarget, 'keyup', onKeyUp], [keyTarget, 'blur', onBlur]);
  for (const [t, n, f] of L) t.addEventListener(n, f, { passive: false });
  if (canvas.style) canvas.style.touchAction = 'none';

  function destroy() {
    for (const [t, n, f] of L) t.removeEventListener(n, f, { passive: false });
    reset();
  }

  return input;
}
