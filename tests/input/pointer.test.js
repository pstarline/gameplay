// Pointer / keyboard model of createInput (v2: 주문서 pad), against a fake canvas + clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createInput, defaultView, PREVIEW_MS } from '../../src/js/input/index.js';
import { PAD } from '../../src/js/contract.js';
import * as recognizer from '../../src/js/input/recognizer.js';
import { shapePath } from '../../src/js/input/templates.js';
import { rig, FakeCanvas, FakeTarget } from './fakedom.js';

const PX = PAD.x + PAD.w / 2, PY = PAD.y + PAD.h / 2; // pad centre (108, 314)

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

test('screenToLogical: portrait canvas, letterboxed canvas, custom view', () => {
  const R = rig(createInput);
  assert.deepEqual(R.input.screenToLogical(216, 384), { x: 108, y: 192 });
  const v = defaultView({ left: 0, top: 0, width: 1000, height: 768 }, 1);
  assert.deepEqual(v, { scale: 2, ox: 284, oy: 0 });
  const v2 = defaultView({ left: 0, top: 0, width: 600, height: 900 }, 2);
  assert.equal(v2.scale, 2); // floor(min(1200/216, 1800/384)) = 4 device px → 2 css px
  const c = new FakeCanvas(1000, 768, 10, 20);
  const inp = createInput(c, { keyTarget: null });
  assert.deepEqual(inp.screenToLogical(10 + 284, 20), { x: 0, y: 0 });
  assert.deepEqual(inp.screenToLogical(10 + 284 + 432, 20 + 768), { x: 216, y: 384 });
  const inp2 = createInput(new FakeCanvas(), { keyTarget: null, view: () => ({ scale: 3, ox: 6, oy: 0 }) });
  assert.deepEqual(inp2.screenToLogical(36, 30), { x: 10, y: 10 });
});

test('pad: a spear drawn in the pad casts spear with a full CastGesture and sets last', () => {
  const R = rig(createInput);
  const pts = place('spear', {}, PX, PY, 50);
  R.stroke(2, pts, 10, 'touch', false);
  assert.equal(R.input.drawing, true);
  assert.ok(R.input.stroke.length > 10);
  assert.ok(R.input.preview && R.input.preview.shape, 'live preview while drawing');
  const e = pts[pts.length - 1];
  R.up(2, e.x, e.y);
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.stroke, null);
  assert.equal(R.input.preview, null);
  const [g] = casts(R.input.poll());
  assert.equal(g.shape, 'spear');
  assert.notEqual(g.quality, 'fail');
  for (const k of ['center', 'start', 'end', 'dir']) assert.ok(Number.isFinite(g[k].x) && Number.isFinite(g[k].y), k);
  assert.ok(g.size > 80 && g.duration > 0.3 && g.mirrored === false);
  assert.ok(g.dir.y < -0.9, 'spear aims along its stem');
  assert.equal(R.input.last.g, g);
  assert.equal(R.input.last.t, R.clock.t);
  assert.ok(R.input.last.points.length > 10 && R.input.last.ghost.length > 10, 'stroke + fitted template ghost kept for the pad');
  assert.equal(R.input.poll().length, 0, 'poll drains the queue');
});

test('pad: a quick short upward flick casts flick; a downward one fizzles with 위로 튕기세요', () => {
  const R = rig(createInput);
  // 20 px up in ~0.12 s (8 ms per sample)
  const up = Array.from({ length: 14 }, (_, i) => ({ x: PX + i * 0.4, y: PY + 10 - i * 1.55 }));
  R.stroke(1, up, 8);
  let [g] = casts(R.input.poll());
  assert.equal(g.shape, 'flick');
  assert.notEqual(g.quality, 'fail');
  assert.ok(g.duration < 0.15 && g.dir.y < -0.9);
  R.stroke(2, up.slice().reverse(), 8);
  [g] = casts(R.input.poll());
  assert.deepEqual([g.shape, g.quality, g.reason], [null, 'fail', '위로 튕기세요']);
});

test('preview: a partial upward stroke may already read as flick', () => {
  const R = rig(createInput);
  const pts = place('spear', {}, PX, PY, 50);
  R.down(1, pts[0].x, pts[0].y);
  let i = 1;
  for (; i < pts.length && pts[i].y > pts[0].y - 40; i++) { R.wait(6); R.move(1, pts[i].x, pts[i].y); }
  R.wait(PREVIEW_MS); R.move(1, pts[i].x, pts[i].y);
  assert.equal(R.input.preview.shape, 'flick');
  R.cancel(1, 0, 0);
});

test('pad rect rule: strokes that start outside the pad are taps, never casts', () => {
  const R = rig(createInput);
  // a big circle drawn in the arena: one tap at the press point, no stroke, no preview
  R.stroke(1, place('circle', {}, 108, 120, 50), 10, 'touch', false);
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.stroke, null);
  assert.equal(R.input.preview, null);
  R.up(1, 158, 120);
  assert.deepEqual(R.input.poll(), [{ type: 'tap', x: 158, y: 120 }]);
  // starting just outside the pad edge and dragging into it still does not cast
  R.stroke(2, place('line', {}, PX, PAD.y - 2, 40).map((p, i, a) => ({ x: p.x, y: PAD.y - 2 + (i / (a.length - 1)) * 40 })));
  assert.equal(casts(R.input.poll()).length, 0);
  assert.equal(R.input.last, null);
  // starting on the pad's edge counts; a stroke may leave the pad once started
  R.stroke(3, [{ x: PAD.x, y: PY }, { x: PAD.x + 60, y: PY }, { x: PAD.x + 130, y: PY - 100 }]);
  assert.equal(casts(R.input.poll()).length, 1);
  // a custom pad
  R.input.setPad({ x: 0, y: 0, w: 216, h: 100 });
  R.stroke(4, place('line', {}, 108, 50, 40));
  assert.equal(casts(R.input.poll())[0].shape, 'line');
});

test('tap vs cast inside the pad: short quick stroke is a tap; a long press fizzles as too small', () => {
  const R = rig(createInput);
  R.stroke(1, [{ x: PX, y: PY }, { x: PX + 3, y: PY + 1 }], 30);
  assert.deepEqual(R.input.poll(), [{ type: 'tap', x: PX, y: PY }]);
  R.down(2, PX, PY); R.wait(400); R.up(2, PX + 1, PY);
  const [g] = casts(R.input.poll());
  assert.equal(g.quality, 'fail');
  assert.equal(g.reason, '너무 작아요');
  assert.equal(g.shape, null);
  assert.equal(R.input.last.g, g);
});

test('preview: live best guess on the partial stroke, throttled to ≤ 1 per 50 ms', () => {
  const R = rig(createInput);
  const pts = place('circle', {}, PX, PY, 40);
  R.down(1, pts[0].x, pts[0].y);
  // 4 ms per move → many moves per 50 ms window
  for (let i = 1; i < pts.length; i++) { R.wait(4); R.move(1, pts[i].x, pts[i].y); }
  const elapsed = (pts.length - 1) * 4;
  const calls = R.input.previews;
  assert.ok(calls >= 1, 'at least one preview');
  assert.ok(calls <= Math.floor(elapsed / PREVIEW_MS) + 1, `${calls} previews in ${elapsed} ms`);
  R.wait(PREVIEW_MS); R.move(1, pts[pts.length - 1].x + 0.1, pts[pts.length - 1].y + 1.6); // closes the loop
  assert.equal(R.input.previews, calls + 1);
  const pv = R.input.preview;
  assert.equal(pv.shape, 'circle');
  assert.ok(pv.ok && pv.score > 0.5 && !pv.locked);
  assert.ok(Array.isArray(pv.ghost));
  // the preview reports runes the player has not learned yet as locked
  R.input.setAllowed(['flick']);
  R.wait(60); R.move(1, pts[pts.length - 1].x + 0.1, pts[pts.length - 1].y + 2);
  assert.equal(R.input.preview.locked, true);
  R.up(1, pts[pts.length - 1].x, pts[pts.length - 1].y);
  assert.equal(R.input.preview, null, 'preview cleared on release');
});

test('pad tap thresholds follow the contract: < 6 px path and < 0.25 s', () => {
  const R = rig(createInput);
  R.stroke(1, [{ x: PX, y: PY }, { x: PX + 5, y: PY }], 100); // 5 px in 200 ms → tap
  assert.deepEqual(R.input.poll(), [{ type: 'tap', x: PX, y: PY }]);
  R.stroke(2, [{ x: PX, y: PY }, { x: PX + 3.5, y: PY }, { x: PX + 7, y: PY }], 40); // 7 px → not a tap
  assert.equal(casts(R.input.poll()).length, 1);
  R.stroke(3, [{ x: PX, y: PY }, { x: PX + 2, y: PY }], 130); // 2 px but 260 ms → not a tap
  assert.equal(casts(R.input.poll()).length, 1);
});

test('preview predicts a closed rune before the loop is closed (dimmed: ok false)', () => {
  const R = rig(createInput);
  const pts = place('circle', {}, PX, PY, 40);
  const part = pts.slice(0, Math.round(pts.length * 0.8));
  R.down(1, part[0].x, part[0].y);
  for (let i = 1; i < part.length; i++) { R.wait(4); R.move(1, part[i].x, part[i].y); }
  R.wait(PREVIEW_MS); R.move(1, part[part.length - 1].x + 0.2, part[part.length - 1].y + 1.6);
  const pv = R.input.preview;
  assert.ok(pv, 'a preview exists');
  assert.equal(pv.shape, 'circle');
  assert.equal(pv.ok, false, 'an unfinished loop is a guess, not a sure cast');
  R.cancel(1, 0, 0);
});

test('preview is cheap: one partial recognition < 2 ms', () => {
  const pts = place('star', {}, PX, PY, 50).map((p, i) => ({ ...p, t: i * 0.01 }));
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 200; i++) recognizer.recognize(pts.slice(0, 20 + (i % 30)), undefined, { detail: true });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 200;
  assert.ok(ms < 2, `${ms} ms`);
});

test('smears: strokes starting in a blocked rect are ignored with a blocked event', () => {
  const R = rig(createInput);
  R.input.setBlocked([{ x: 80, y: 280, w: 60, h: 60 }]);
  R.stroke(1, place('circle', {}, 110, 310, 25));
  const evs = R.input.poll();
  assert.equal(evs.length, 1);
  assert.equal(evs[0].type, 'blocked');
  assert.equal(evs[0].reason, '그림판이 가려졌어요');
  assert.equal(R.input.drawing, false);
  // starting outside the smear and crossing it is fine
  R.stroke(2, place('line', {}, 110, 360, 40));
  assert.equal(casts(R.input.poll())[0].shape, 'line');
  R.input.setBlocked(null);
  R.stroke(3, place('circle', {}, 110, 310, 25));
  assert.equal(casts(R.input.poll())[0].shape, 'circle');
});

test('mirror twist flips the stroke around its centre before recognition', () => {
  const R = rig(createInput);
  R.input.setMirror(true);
  R.stroke(1, place('line', {}, PX, PY, 50));
  let [g] = casts(R.input.poll());
  assert.equal(g.shape, 'line');
  assert.equal(g.mirrored, true);
  assert.ok(g.dir.x < -0.99, 'drawn left→right, cast right→left');
  assert.ok(Math.abs(g.center.x - PX) < 1);
  assert.ok(R.input.last.points[0].x < PX, 'pad keeps the stroke as drawn');
  // a flick leaning right is cast leaning left
  R.stroke(2, place('flick', { tilt: 0.5 }, PX, PY, 30));
  [g] = casts(R.input.poll());
  assert.equal(g.shape, 'flick');
  assert.ok(g.dir.x < -0.4 && g.dir.y < -0.8, JSON.stringify(g.dir));
  R.input.setMirror(false);
  R.stroke(3, place('flick', { tilt: 0.5 }, PX, PY, 30));
  [g] = casts(R.input.poll());
  assert.ok(g.dir.x > 0.4 && g.mirrored === false);
});

test('one drawing pointer at a time; extra touches are ignored', () => {
  const R = rig(createInput);
  R.down(2, PX - 40, PY);
  R.down(3, PX, PY + 20); // second pad touch: ignored
  R.down(4, 100, 100);    // arena touch while drawing: ignored
  for (const p of place('line', {}, PX, PY, 40)) R.move(2, p.x, p.y);
  R.move(3, 10, 10);
  R.up(3, 10, 10); R.up(4, 100, 100);
  assert.equal(R.input.drawing, true);
  R.up(2, PX + 40, PY);
  const evs = R.input.poll();
  assert.equal(evs.length, 1);
  assert.equal(evs[0].g.shape, 'line');
});

test('mouse draws in the pad (left button only); pointercancel drops the stroke', () => {
  const R = rig(createInput);
  R.down(1, PX, PY, 'mouse');
  assert.equal(R.input.drawing, true);
  R.cancel(1, PX, PY, 'mouse');
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.poll().length, 0);
  R.canvas.emit('pointerdown', { pointerId: 2, pointerType: 'mouse', button: 2, clientX: PX * 2, clientY: PY * 2 });
  assert.equal(R.input.drawing, false);
  R.down(3, 50, 50, 'mouse'); R.cancel(3, 50, 50, 'mouse');
  assert.equal(R.input.poll().length, 0, 'cancelled press is not a tap');
});

test('coalesced events are sampled with 1.5 px minimum spacing', () => {
  const R = rig(createInput);
  R.down(1, 40, PY);
  const co = [];
  for (let i = 1; i <= 40; i++) co.push({ clientX: (40 + i * 0.5) * 2, clientY: PY * 2 });
  R.canvas.emit('pointermove', { pointerId: 1, pointerType: 'touch', clientX: 120, clientY: PY * 2, getCoalescedEvents: () => co });
  const xs = R.input.stroke.map((p) => p.x);
  assert.ok(xs[xs.length - 1] >= 58.5);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= 1.5 - 1e-9);
  assert.ok(xs.length >= 12);
});

test('strokes auto-release after 2.5 s', () => {
  const R = rig(createInput);
  const pts = place('circle', {}, PX, PY, 30);
  R.down(1, pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) { R.wait(2600 / pts.length); R.move(1, pts[i].x, pts[i].y); }
  assert.equal(R.input.drawing, false);
  const [g] = casts(R.input.poll());
  assert.ok(g && g.duration <= 2.6);
  R.up(1, 0, 0);
  assert.equal(R.input.poll().length, 0, 'the late pointerup is ignored');
  R.down(2, PX, PY); R.move(2, PX + 30, PY); R.wait(2600);
  assert.equal(casts(R.input.poll()).length, 1, 'a stroke held still also releases on poll()');
});

test('allowed shapes: unknown runes fizzle with the shape still reported', () => {
  const R = rig(createInput);
  R.input.setAllowed(['flick', 'line']);
  R.stroke(1, place('circle', {}, PX, PY, 30));
  const [g] = casts(R.input.poll());
  assert.equal(g.quality, 'fail');
  assert.equal(g.shape, 'circle');
  assert.equal(g.reason, '아직 배우지 않은 룬이에요');
  R.input.setAllowed(null);
  R.stroke(2, place('circle', {}, PX, PY, 30));
  assert.equal(casts(R.input.poll())[0].quality === 'fail', false);
});

test('keyboard: P pauses (Esc is the platform back button)', () => {
  const R = rig(createInput);
  R.keys.emit('keydown', { code: 'KeyP' });
  R.keys.emit('keydown', { code: 'KeyP', repeat: true });
  R.keys.emit('keydown', { code: 'KeyW' });
  assert.deepEqual(R.input.poll().map((e) => e.type), ['pause']);
});

test('setEnabled(false) cancels everything; destroy removes listeners', () => {
  const R = rig(createInput);
  R.down(2, PX, PY); R.move(2, PX + 30, PY);
  R.input.setEnabled(false);
  assert.equal(R.input.drawing, false);
  R.up(2, PX + 30, PY);
  R.down(3, PX, PY);
  assert.equal(R.input.drawing, false);
  assert.equal(R.input.poll().length, 0);
  R.input.setEnabled(true);
  R.down(4, PX, PY);
  assert.equal(R.input.drawing, true);
  R.input.destroy();
  assert.equal(R.canvas.count(), 0);
  assert.equal(R.keys.count(), 0);
  assert.ok(new FakeTarget());
});
