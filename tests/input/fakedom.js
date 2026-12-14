// Minimal DOM shim for pointer-model tests: a canvas and a key target that record listeners.
export class FakeTarget {
  constructor() { this.l = {}; }
  addEventListener(type, fn) { (this.l[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.l[type] = (this.l[type] || []).filter((f) => f !== fn); }
  emit(type, props = {}) {
    const e = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...props };
    for (const fn of this.l[type] || []) fn(e);
    return e;
  }
  count() { return Object.values(this.l).reduce((s, a) => s + a.length, 0); }
}

/** Canvas of CSS size w×h at (left, top). Logical 384×216 maps per input/index.js defaultView. */
export class FakeCanvas extends FakeTarget {
  constructor(w = 768, h = 432, left = 0, top = 0) {
    super();
    this.rect = { left, top, width: w, height: h };
    this.style = {};
    this.captured = new Set();
  }
  getBoundingClientRect() { return this.rect; }
  setPointerCapture(id) { this.captured.add(id); }
}

/** Test rig: fake clock + helpers that speak logical coordinates (canvas is 2× the view). */
export function rig(createInput, opts = {}) {
  const canvas = new FakeCanvas();
  const keys = new FakeTarget();
  const clock = { t: 1000 };
  const input = createInput(canvas, { keyTarget: keys, now: () => clock.t, ...opts });
  const S = 2;
  const ev = (id, x, y, type = 'touch', extra = {}) => ({ pointerId: id, pointerType: type, button: 0, clientX: x * S, clientY: y * S, ...extra });
  return {
    canvas, keys, clock, input,
    down(id, x, y, type) { return canvas.emit('pointerdown', ev(id, x, y, type)); },
    move(id, x, y, type) { return canvas.emit('pointermove', ev(id, x, y, type)); },
    up(id, x, y, type) { return canvas.emit('pointerup', ev(id, x, y, type)); },
    cancel(id, x, y, type) { return canvas.emit('pointercancel', ev(id, x, y, type)); },
    wait(ms) { clock.t += ms; },
    /** Draw a polyline with one move per point, `dt` ms apart. */
    stroke(id, pts, dt = 8, type = 'touch', release = true) {
      canvas.emit('pointerdown', ev(id, pts[0].x, pts[0].y, type));
      for (let i = 1; i < pts.length; i++) { clock.t += dt; canvas.emit('pointermove', ev(id, pts[i].x, pts[i].y, type)); }
      if (release) { clock.t += dt; canvas.emit('pointerup', ev(id, pts[pts.length - 1].x, pts[pts.length - 1].y, type)); }
    },
  };
}
