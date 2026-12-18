// Input for the 1:1 duel (contract: src/js/contract.js, section "input").
//
// createInput(canvas, opts?) → Input
//   opts.pad        rect (logical px) of the 주문서; only strokes that START inside it are casts (default PAD)
//   opts.view       () => {scale, ox, oy}: CSS px per logical px and the offset of logical (0,0) from the
//                   canvas rect's top-left. Default: see defaultView().
//   opts.keyTarget  EventTarget for keyboard (default window; null = no keyboard)
//   opts.now        clock in ms (default performance.now; tests inject a fake)
// Pointer model: one drawing pointer at a time. A press inside the pad starts a stroke; a short quick
// stroke is a 'tap' (arcane recast). A press outside the pad is a 'tap' on release, never a cast.
// Desktop: the mouse draws in the pad; Esc / P queue a 'pause'.
import { VIEW_W, VIEW_H, SHAPES, PAD } from '../contract.js';
import { recognize, ghostPath, REASONS } from './recognizer.js';
import { buildGesture, mirrorPoints } from './gesture.js';
import { pathLength, dist } from './geom.js';
import { PARAMS } from './tuning.js';

export const MIN_STEP = 1.5;
export const TAP_LEN = 6;   // contract: < 6 px path …
export const TAP_MS = 250;  // … and < 0.25 s inside PAD is a tap
export const MAX_STROKE_MS = 2500;
/** Live preview throttle: the recogniser runs on the partial stroke at most once per PREVIEW_MS. */
export const PREVIEW_MS = 50;

/** Default mapping: a canvas with the view's aspect is the view; otherwise the view is drawn inside
 *  it at an integer device-pixel scale (fractional below 1), centred (letterboxed). */
export function defaultView(rect, dpr = 1) {
  const aspect = VIEW_W / VIEW_H;
  if (Math.abs(rect.width / rect.height - aspect) / aspect < 0.01) return { scale: rect.width / VIEW_W, ox: 0, oy: 0 };
  const fit = Math.min(rect.width * dpr / VIEW_W, rect.height * dpr / VIEW_H);
  const scale = (fit >= 1 ? Math.floor(fit) : fit) / dpr;
  return { scale, ox: (rect.width - VIEW_W * scale) / 2, oy: (rect.height - VIEW_H * scale) / 2 };
}

export const inRect = (p, r) => !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export function createInput(canvas, opts = {}) {
  const now = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const keyTarget = opts.keyTarget !== undefined ? opts.keyTarget : (typeof window !== 'undefined' ? window : null);
  let pad = opts.pad || PAD;
  let mirror = false, enabled = true;
  let blocked = [], allowed = SHAPES.slice();
  let queue = [];
  let draw = null;   // {id, pts, t0, lastPreview}
  let press = null;  // {id, x, y} a press outside the pad (becomes a tap)
  const ignored = new Set();

  const input = {
    drawing: false,
    stroke: null,
    preview: null,
    last: null,
    /** number of previews computed (tests / perf HUD) */
    previews: 0,
    poll() { maybeAutoRelease(now()); const q = queue; queue = []; return q; },
    setAllowed(shapes) { allowed = Array.isArray(shapes) ? shapes.slice() : SHAPES.slice(); },
    setMirror(v) { mirror = !!v; },
    setBlocked(rects) { blocked = Array.isArray(rects) ? rects.filter(Boolean) : []; },
    setEnabled(v) { enabled = !!v; if (!enabled) reset(); },
    setPad(r) { if (r) pad = r; },
    destroy,
    screenToLogical,
    get pad() { return pad; },
    get mirror() { return mirror; },
    get enabled() { return enabled; },
  };

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const v = opts.view ? opts.view(rect) : defaultView(rect, dpr);
    return { x: (clientX - rect.left - v.ox) / v.scale, y: (clientY - rect.top - v.oy) / v.scale };
  }

  const stamp = (e) => (opts.now ? now() : (Number.isFinite(e.timeStamp) && e.timeStamp > 0 ? e.timeStamp : now()));
  const inBlocked = (p) => blocked.some((r) => inRect(p, r));

  function onDown(e) {
    if (!enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault?.();
    const p = screenToLogical(e.clientX, e.clientY);
    if (draw || press) { ignored.add(e.pointerId); return; }
    if (!inRect(p, pad)) { press = { id: e.pointerId, x: p.x, y: p.y }; return; }
    if (inBlocked(p)) {
      ignored.add(e.pointerId);
      queue.push({ type: 'blocked', x: p.x, y: p.y, reason: REASONS.blocked });
      return;
    }
    const t = stamp(e);
    draw = { id: e.pointerId, pts: [{ x: p.x, y: p.y, t: 0 }], t0: t, lastPreview: t };
    input.drawing = true;
    input.stroke = draw.pts;
    input.preview = null;
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* pointer already gone */ }
  }

  function addPoint(p, t) {
    const pts = draw.pts, l = pts[pts.length - 1];
    if (dist(l, p) >= MIN_STEP) pts.push({ x: p.x, y: p.y, t: (t - draw.t0) / 1000 });
  }

  function onMove(e) {
    if (!enabled || !draw || e.pointerId !== draw.id) return;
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
    if (press && e.pointerId === press.id) {
      if (!cancel && enabled) queue.push({ type: 'tap', x: press.x, y: press.y });
      press = null;
      return;
    }
    if (draw && e.pointerId === draw.id) {
      if (cancel || !enabled) { clearStroke(); return; }
      const t = stamp(e);
      addPoint(screenToLogical(e.clientX, e.clientY), t);
      finish(t, false);
    }
  }

  /** Cheap live guess on the partial stroke (≤ 1 per PREVIEW_MS). */
  function updatePreview() {
    const pts = draw.pts;
    if (pts.length < 4 || pathLength(pts) < 12) { input.preview = null; return; }
    const P = mirror ? mirrorPoints(pts) : pts;
    let res = recognize(P, SHAPES, { detail: true });
    let ok = res.quality !== 'fail';
    if (!res.shape && !(res.features && res.features.straight > PARAMS.lineMin)) {
      // unfinished closed rune (¾ circle, an open star): guess as if the stroke were closed
      const closed = recognize([...P, P[0]], SHAPES, { detail: true });
      if (closed.shape && closed.score >= 0.15) { res = closed; ok = false; }
    }
    input.previews++;
    const shape = res.shape || res.guess || null;
    if (!shape || res.score < 0.15) { input.preview = null; return; }
    input.preview = {
      shape, score: res.score, ok, quality: res.quality,
      locked: !allowed.includes(shape), ghost: unmirror(ghostPath(P, res), P),
    };
  }

  function unmirror(ghost, P) {
    if (!ghost || !mirror) return ghost;
    let lo = Infinity, hi = -Infinity;
    for (const p of P) { if (p.x < lo) lo = p.x; if (p.x > hi) hi = p.x; }
    return ghost.map((g) => ({ x: lo + hi - g.x, y: g.y }));
  }

  function finish(t, auto) {
    const pts = draw.pts;
    const len = pathLength(pts), dur = t - draw.t0;
    if (auto) ignored.add(draw.id);
    if (len < TAP_LEN && dur < TAP_MS) {
      queue.push({ type: 'tap', x: pts[0].x, y: pts[0].y });
    } else {
      const P = mirror ? mirrorPoints(pts) : pts;
      const res = recognize(P, allowed, { detail: true });
      const g = buildGesture(P, res, mirror);
      queue.push({ type: 'cast', g });
      input.last = { g, t: now(), points: pts.map((p) => ({ x: p.x, y: p.y })), ghost: unmirror(ghostPath(P, res), P) };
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
    if (press) ignored.add(press.id);
    press = null;
    clearStroke();
  }

  function onKeyDown(e) {
    if (!enabled || e.repeat) return;
    if (e.code === 'KeyP') queue.push({ type: 'pause' });
  }
  const noMenu = (e) => e.preventDefault?.();

  const L = [
    [canvas, 'pointerdown', onDown], [canvas, 'pointermove', onMove], [canvas, 'pointerup', onUp],
    [canvas, 'pointercancel', onUp], [canvas, 'contextmenu', noMenu],
  ];
  if (keyTarget) L.push([keyTarget, 'keydown', onKeyDown]);
  for (const [t, n, f] of L) t.addEventListener(n, f, { passive: false });
  if (canvas.style) canvas.style.touchAction = 'none';

  function destroy() {
    for (const [t, n, f] of L) t.removeEventListener(n, f, { passive: false });
    reset();
  }

  return input;
}
