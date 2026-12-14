// Pointer / keyboard model of createInput, against a fake canvas + clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput, defaultView, STICK_RADIUS } from '../../src/js/input/index.js';
import { shapePath } from '../../src/js/input/templates.js';
import { rig, FakeCanvas, FakeTarget } from './fakedom.js';

/** Template path placed in logical px (unit path scaled by `r`, densified to ~3 px steps). */
function place(shape, v, cx, cy, r) {
  const p = shapePath(shape, v);
  const out = [];
  let last = null;
  for (const q of p) {
    const pt = { x: cx + q.x * r, y: cy + q.y * r };
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) { out.push(pt); last = pt; }
  }
  const e = p[p.length - 1];
  out.push({ x: cx + e.x * r, y: cy + e.y * r });
  return out;
}
const casts = (evs) => evs.filter((e) => e.type === 'cast').map((e) => e.g);

test('screenToLogical: 16:9 canvas, letterboxed canvas, custom view', () => {
  const R = rig(createInput);
  assert.deepEqual(R.input.screenToLogical(384, 216), { x: 192, y: 108 });
  const v = defaultView({ left: 0, top: 0, width: 1000, height: 432 }, 1);
  assert.deepEqual(v, { scale: 2, ox: 116, oy: 0 });
  const v2 = defaultView({ left: 0, top: 0, width: 900, height: 600 }, 2);
  assert.equal(v2.scale, 2); // floor(min(1800/384, 1200/216)) = 4 device px → 2 css px
  const c = new FakeCanvas(1000, 432, 10, 20);
  const inp = createInput(c, { keyTarget: null });
  assert.deepEqual(inp.screenToLogical(10 + 116, 20), { x: 0, y: 0 });
  assert.deepEqual(inp.screenToLogical(10 + 116 + 768, 20 + 432), { x: 384, y: 216 });
  const inp2 = createInput(new FakeCanvas(), { keyTarget: null, view: () => ({ scale: 3, ox: 6, oy: 0 }) });
  assert.deepEqual(inp2.screenToLogical(36, 30), { x: 10, y: 10 });
});

test('joystick: floating base, dead zone, clamped knob, release', () => {
  const R = rig(createInput);
  R.down(1, 60, 150);
  assert.equal(R.input.stick.active, true);
  assert.deepEqual([R.input.stick.ox, R.input.stick.oy], [60, 150]);
  assert.equal(R.input.drawing, false);
  R.move(1, 62, 150); // 2/22 < 0.15 dead zone
  assert.deepEqual(R.input.move, { x: 0, y: 0 });
  R.move(1, 60 + STICK_RADIUS, 150);
  assert.ok(Math.abs(R.input.move.x - 1) < 1e-9 && R.input.move.y === 0);
  R.move(1, 60, 150 - 200); // far: knob clamped to the radius
  assert.ok(Math.abs(R.input.stick.y - (150 - STICK_RADIUS)) < 1e-9);
  assert.ok(Math.abs(Math.hypot(R.input.move.x, R.input.move.y) - 1) < 1e-9);
  R.move(1, 60 + 11, 150);
  const half = (11 / 22 - 0.15) / 0.85;
  assert.ok(Math.abs(R.input.move.x - half) < 1e-9);
  R.up(1, 71, 150);
  assert.equal(R.input.stick.active, false);
  assert.deepEqual(R.input.move, { x: 0, y: 0 });
  assert.ok(R.canvas.style.touchAction === 'none');
});

test('draw zone: a triangle stroke casts tri with a full CastGesture', () => {
  const R = rig(createInput);
  R.stroke(2, place('tri', {}, 260, 110, 40), 10, 'touch', false);
  assert.equal(R.input.drawing, true);
  assert.ok(R.input.stroke.length > 10);
  assert.ok(R.input.preview && R.input.preview.shape, 'live preview while drawing');
  R.up(2, 260, 70);
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.stroke, null);
  const [g] = casts(R.input.poll());
  assert.equal(g.shape, 'tri');
  assert.notEqual(g.quality, 'fail');
  for (const k of ['center', 'start', 'end', 'dir']) assert.ok(Number.isFinite(g[k].x) && Number.isFinite(g[k].y), k);
  assert.ok(Math.abs(Math.hypot(g.dir.x, g.dir.y) - 1) < 1e-9);
  assert.ok(g.size > 80 && g.length > 150 && g.duration > 0.3 && g.mirrored === false);
  assert.ok(Math.abs(g.center.x - 260) < 3);
  assert.equal(R.input.poll().length, 0, 'poll drains the queue');
});

test('lefty mirrors the zones', () => {
  const R = rig(createInput, { lefty: true });
  R.down(1, 50, 100);
  assert.equal(R.input.drawing, true);
  R.up(1, 50, 100);
  R.down(2, 340, 100);
  assert.equal(R.input.stick.active, true);
  R.up(2, 340, 100);
  R.input.setLefty(false);
  R.down(3, 340, 100);
  assert.equal(R.input.drawing, true);
});

test('tap vs cast: short quick stroke is a tap; a long press fizzles as too small', () => {
  const R = rig(createInput);
  R.stroke(1, [{ x: 250, y: 100 }, { x: 253, y: 101 }], 30);
  assert.deepEqual(R.input.poll(), [{ type: 'tap', x: 250, y: 100 }]);
  R.down(2, 250, 100); R.wait(400); R.up(2, 251, 100);
  const [g] = casts(R.input.poll());
  assert.equal(g.quality, 'fail');
  assert.equal(g.reason, '너무 작아요');
  assert.equal(g.shape, null);
});

test('double-tap in the stick zone dodges (within 280 ms only)', () => {
  const R = rig(createInput);
  R.down(1, 60, 150); R.wait(80); R.up(1, 60, 150);
  R.wait(150); R.down(2, 62, 152);
  assert.deepEqual(R.input.poll(), [{ type: 'dodge' }]);
  assert.equal(R.input.stick.active, true, 'second tap still drives the stick');
  R.wait(80); R.up(2, 62, 152);
  R.input.poll();
  R.wait(400); R.down(3, 60, 150); R.wait(60); R.up(3, 60, 150);
  R.wait(300); R.down(4, 60, 150);
  assert.deepEqual(R.input.poll(), [], 'gap 300 ms > 280 ms: no dodge');
  R.up(4, 60, 150);
  R.wait(400); R.down(5, 60, 150); R.wait(400); R.up(5, 60, 150); // long hold is not a tap
  R.wait(100); R.down(6, 60, 150);
  assert.equal(R.input.poll().length, 0);
});

test('ink fog: strokes starting in a blocked rect are ignored with a blocked event', () => {
  const R = rig(createInput);
  R.input.setBlocked([{ x: 200, y: 50, w: 100, h: 100 }]);
  R.stroke(1, place('circle', {}, 250, 100, 30));
  const evs = R.input.poll();
  assert.equal(evs.length, 1);
  assert.equal(evs[0].type, 'blocked');
  assert.equal(evs[0].reason, '그림판이 가려졌어요');
  assert.equal(R.input.drawing, false);
  // starting outside and crossing the fog is fine
  R.stroke(2, place('line', {}, 250, 170, 40));
  assert.equal(casts(R.input.poll())[0].shape, 'line');
  R.input.setBlocked(null);
  R.stroke(3, place('circle', {}, 250, 100, 30));
  assert.equal(casts(R.input.poll())[0].shape, 'circle');
});

test('mirror twist flips the stroke around its centre before recognition', () => {
  const R = rig(createInput);
  R.input.setMirror(true);
  R.stroke(1, place('line', {}, 260, 100, 50));
  let [g] = casts(R.input.poll());
  assert.equal(g.shape, 'line');
  assert.equal(g.mirrored, true);
  assert.ok(g.dir.x < -0.99, 'drawn left→right, cast right→left');
  assert.ok(Math.abs(g.center.x - 260) < 1);
  // arrow drawn pointing right (+x) fires left
  R.stroke(2, place('arrow', { side: 1 }, 260, 100, 50));
  [g] = casts(R.input.poll());
  assert.equal(g.shape, 'arrow');
  assert.ok(g.dir.x < -0.95, JSON.stringify(g.dir));
  R.input.setMirror(false);
  R.stroke(3, place('arrow', { side: 1 }, 260, 100, 50));
  [g] = casts(R.input.poll());
  assert.ok(g.dir.x > 0.95 && g.mirrored === false);
});

test('two pointers: one stick + one draw at a time, extras ignored', () => {
  const R = rig(createInput);
  R.down(1, 60, 150);
  R.down(2, 210, 150);
  R.down(3, 70, 100); // second stick touch: ignored
  R.down(4, 300, 60); // second draw touch: ignored
  R.move(3, 120, 100);
  R.move(1, 82, 150);
  assert.ok(R.input.move.x > 0.99);
  assert.equal(R.input.stick.ox, 60);
  for (const p of place('line', {}, 250, 150, 40)) R.move(2, p.x, p.y);
  R.move(4, 10, 10);
  R.up(4, 10, 10); R.up(3, 0, 0);
  assert.equal(R.input.drawing, true);
  R.up(2, 290, 150);
  const evs = R.input.poll();
  assert.equal(evs.length, 1);
  assert.equal(evs[0].g.shape, 'line');
  assert.equal(R.input.stick.active, true);
});

test('mouse draws anywhere (left button only); pointercancel drops the stroke', () => {
  const R = rig(createInput);
  R.down(1, 40, 100, 'mouse');
  assert.equal(R.input.drawing, true);
  R.cancel(1, 40, 100, 'mouse');
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.poll().length, 0);
  R.canvas.emit('pointerdown', { pointerId: 2, pointerType: 'mouse', button: 2, clientX: 400, clientY: 200 });
  assert.equal(R.input.drawing, false);
});

test('coalesced events are sampled with 1.5 px minimum spacing', () => {
  const R = rig(createInput);
  R.down(1, 250, 100);
  const co = [];
  for (let i = 1; i <= 40; i++) co.push({ clientX: (250 + i * 0.5) * 2, clientY: 200 });
  R.canvas.emit('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 540, clientY: 200, getCoalescedEvents: () => co });
  const xs = R.input.stroke.map((p) => p.x);
  assert.ok(xs[xs.length - 1] >= 268.5);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 1.5 - 1e-9);
  assert.ok(xs.length >= 12);
});

test('strokes auto-release after 2.5 s', () => {
  const R = rig(createInput);
  const pts = place('circle', {}, 250, 100, 30);
  R.down(1, pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) { R.wait(2600 / pts.length); R.move(1, pts[i].x, pts[i].y); }
  assert.equal(R.input.drawing, false);
  const [g] = casts(R.input.poll());
  assert.ok(g && g.duration <= 2.6);
  R.up(1, 0, 0);
  assert.equal(R.input.poll().length, 0, 'the late pointerup is ignored');
  // a stroke held still also releases on poll()
  R.down(2, 250, 100); R.move(2, 280, 100); R.wait(2600);
  assert.equal(casts(R.input.poll()).length, 1);
});

test('allowed shapes: unknown runes fizzle with the shape still reported', () => {
  const R = rig(createInput);
  R.input.setAllowed(['tri', 'line']);
  R.stroke(1, place('circle', {}, 250, 100, 30));
  const [g] = casts(R.input.poll());
  assert.equal(g.quality, 'fail');
  assert.equal(g.shape, 'circle');
  assert.equal(g.reason, '아직 배우지 않은 룬이에요');
});

test('keyboard: normalised WASD/arrows, Space dodge, Esc/P pause', () => {
  const R = rig(createInput);
  R.keys.emit('keydown', { code: 'KeyD' });
  R.keys.emit('keydown', { code: 'ArrowUp' });
  assert.ok(Math.abs(R.input.move.x - Math.SQRT1_2) < 1e-9 && Math.abs(R.input.move.y + Math.SQRT1_2) < 1e-9);
  R.keys.emit('keyup', { code: 'KeyD' });
  assert.deepEqual(R.input.move, { x: 0, y: -1 });
  const sp = R.keys.emit('keydown', { code: 'Space' });
  assert.ok(sp.defaultPrevented);
  R.keys.emit('keydown', { code: 'Space', repeat: true });
  R.keys.emit('keydown', { code: 'Escape' });
  R.keys.emit('keydown', { code: 'KeyP' });
  assert.deepEqual(R.input.poll().map((e) => e.type), ['dodge', 'pause', 'pause']);
  R.keys.emit('blur');
  assert.deepEqual(R.input.move, { x: 0, y: 0 });
});

test('setEnabled(false) cancels everything; destroy removes listeners', () => {
  const R = rig(createInput);
  R.down(1, 60, 150); R.move(1, 80, 150);
  R.down(2, 250, 100); R.move(2, 280, 100);
  R.input.setEnabled(false);
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.stick.active, false);
  assert.deepEqual(R.input.move, { x: 0, y: 0 });
  R.up(2, 280, 100);
  R.down(3, 250, 100);
  assert.equal(R.input.drawing, false);
  R.input.setEnabled(true);
  R.down(4, 250, 100);
  assert.equal(R.input.drawing, true);
  R.input.destroy();
  assert.equal(R.canvas.count(), 0);
  assert.equal(R.keys.count(), 0);
  assert.ok(new FakeTarget());
});
