// Recogniser accuracy on the synthetic corpus + unit behaviour + speed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, START_SHAPES } from '../../src/js/contract.js';
import { recognize, ghostPath } from '../../src/js/input/recognizer.js';
import { buildGesture } from '../../src/js/input/gesture.js';
import { shapePath, RUNE_GUIDE } from '../../src/js/input/templates.js';
import { evaluate, printReport } from './report.js';

const CORE = START_SHAPES; // flick, circle, vee, line: one quick stroke each

function checkTargets(r, label) {
  if (process.env.VERBOSE) printReport(r, SHAPES);
  assert.ok(r.overall >= 0.97, `${label}: overall ${r.overall}`);
  for (const s of CORE) assert.ok(r.acc[s] >= 0.98, `${label}: core ${s} accuracy ${r.acc[s]}`);
  for (const s of SHAPES) assert.ok(r.acc[s] >= 0.95, `${label}: ${s} accuracy ${r.acc[s]}`);
  assert.ok(r.worst.v <= 0.015, `${label}: worst confusion ${r.worst.pair} ${r.worst.v}`);
  assert.ok(r.garbageRejected >= 0.8, `${label}: garbage rejected ${r.garbageRejected}`);
}

test('all 8 runes meet the corpus targets (tuning seed 1234, held-out seeds 777 and 4242)', () => {
  for (const seed of [1234, 777, 4242]) checkTargets(evaluate(SHAPES, 300, seed), `seed ${seed}`);
});

test('quality split on careful drawings is roughly 40% perfect / 45% good / 15% faint', () => {
  const r = evaluate(SHAPES, 300, 4242);
  let p = 0, g = 0, n = 0;
  for (const s of SHAPES) { p += r.qual[s].perfect; g += r.qual[s].good; n += r.qual[s].n; }
  assert.ok(p / n > 0.3 && p / n < 0.5, `perfect ${p / n}`);
  assert.ok(g / n > 0.35 && g / n < 0.55, `good ${g / n}`);
});

test('fails: too small, empty, locked rune keeps its shape', () => {
  const tiny = shapePath('circle').map((p) => ({ x: 100 + p.x * 5, y: 100 + p.y * 5 }));
  assert.deepEqual([recognize(tiny).quality, recognize(tiny).reason], ['fail', '너무 작아요']);
  assert.equal(recognize([]).quality, 'fail');
  assert.equal(recognize([{ x: 1, y: 1 }]).reason, '너무 작아요');
  const circ = shapePath('circle').map((p) => ({ x: 200 + p.x * 30, y: 100 + p.y * 30 }));
  const r = recognize(circ, ['flick']);
  assert.deepEqual([r.shape, r.quality, r.reason], ['circle', 'fail', '아직 배우지 않은 룬이에요']);
  assert.equal(recognize(circ).quality, 'perfect');
});

/** Straight stroke of length L px at elevation `deg` (+ up), drawn rightward (dx ≥ 0) or leftward. */
function straight(deg, L = 40, left = false, n = 12, dur = 0.15) {
  const a = deg * Math.PI / 180, dx = Math.cos(a) * L * (left ? -1 : 1), dy = -Math.sin(a) * L;
  return Array.from({ length: n }, (_, i) => ({ x: 200 + dx * i / (n - 1), y: 100 + dy * i / (n - 1), t: dur * i / (n - 1) }));
}

test('straight strokes: up → flick (±50° of vertical), sideways → line (±35°), down → 위로 튕기세요', () => {
  for (const left of [false, true]) {
    for (let deg = -90; deg <= 90; deg += 2.5) {
      if (Math.abs(deg) === 37.5) continue; // the split itself (checked below)
      const r = recognize(straight(deg, 40, left));
      const want = deg > 37.5 ? 'flick' : deg > -37.5 ? 'line' : null;
      assert.equal(r.shape, want, `elev ${deg} left ${left}: ${r.shape} ${r.reason}`);
      if (deg >= 40) assert.notEqual(r.quality, 'fail');
      if (Math.abs(deg) <= 35) assert.notEqual(r.quality, 'fail');
      if (deg <= -40) assert.deepEqual([r.quality, r.reason], ['fail', '위로 튕기세요']);
    }
  }
  // deterministic in the gap between the two ranges
  assert.equal(recognize(straight(37.4)).shape, 'line');
  assert.equal(recognize(straight(37.6)).shape, 'flick');
  assert.equal(recognize(straight(-37.4)).shape, 'line');
  assert.equal(recognize(straight(-37.6)).reason, '위로 튕기세요');
});

test('flick: short and fast strokes count; quality falls with tilt and curve', () => {
  for (const L of [14, 20, 30, 40]) {
    for (const dur of [0.1, 0.2]) {
      const n = Math.max(3, Math.round(dur * 120));
      const r = recognize(straight(90, L, false, n, dur));
      assert.equal(r.shape, 'flick', `L ${L} dur ${dur}: ${r.reason}`);
      assert.equal(r.quality, 'perfect', `L ${L}: upright and straight is perfect`);
    }
  }
  assert.notEqual(recognize(straight(45, 30)).quality, 'perfect', 'tilted 45°');
  const bowed = shapePath('flick', { bow: 0.12 }).map((p) => ({ x: 200 + p.x * 20, y: 100 + p.y * 20 }));
  const rb = recognize(bowed);
  assert.equal(rb.shape, 'flick');
  assert.notEqual(rb.quality, 'perfect');
  assert.equal(recognize(straight(90, 10)).reason, '너무 작아요');
  assert.equal(recognize(straight(0, 15)).reason, '너무 작아요', 'a line still needs 18 px');
});

test('ideal templates are recognised: free shapes in any rotation, oriented runes upright-ish', () => {
  const ROT = { flick: [-0.6, 0, 0.6], line: [-0.5, 0, 0.5, Math.PI], zig: [-0.35, 0, 0.35], spear: [-0.35, 0, 0.35] };
  for (const s of SHAPES) {
    for (const rot of ROT[s] || [0, 1.1, 2.5, 4]) {
      for (const dir of [1, -1]) {
        const v = s === 'spear' ? { side: dir } : s === 'zig' ? { mirror: dir < 0 } : s === 'flick' ? { bow: dir * 0.05 } : { dir };
        const c = Math.cos(rot), n = Math.sin(rot);
        const pts = shapePath(s, v).map((p) => ({ x: 200 + 40 * (p.x * c - p.y * n), y: 100 + 40 * (p.x * n + p.y * c) }));
        const r = recognize(pts);
        assert.equal(r.shape, s, `${s} rot ${rot} dir ${dir}: ${JSON.stringify(r.scores)}`);
        assert.notEqual(r.quality, 'fail');
      }
    }
  }
});

test('oriented sigils: ϟ must go down, the spear must go up', () => {
  const place = (s, v, k = 40) => shapePath(s, v).map((p) => ({ x: 200 + k * p.x, y: 100 + k * p.y }));
  const up = place('zig', {}).reverse();
  assert.notEqual(recognize(up).shape, 'zig', 'a bolt drawn bottom → top');
  const down = place('spear', {}).reverse();
  assert.notEqual(recognize(down).shape, 'spear', 'a spear drawn loop first, stem down');
  const flipped = place('spear', {}).map((p) => ({ x: p.x, y: 200 - p.y }));
  assert.notEqual(recognize(flipped).shape, 'spear', 'stem down, loop at the bottom');
  assert.equal(recognize(place('spear', { side: -1, ring: true })).shape, 'spear');
  assert.equal(recognize(place('zig', { turns: 3, mirror: true })).shape, 'zig');
});

test('gesture: spear dir is the stem; line / flick dir is start→end', () => {
  const pts = shapePath('spear', { side: -1 }).map((p, i) => ({ x: 200 + 40 * p.x, y: 100 + 40 * p.y, t: i * 0.004 }));
  const res = recognize(pts);
  const g = buildGesture(pts, res, false);
  assert.equal(g.shape, 'spear');
  assert.ok(res.tip && g.dir.y < -0.95, JSON.stringify(g.dir));
  assert.ok(g.duration > 0 && g.size > 0 && g.length > g.size);
  const line = [{ x: 300, y: 50, t: 0 }, { x: 250, y: 70, t: 0.1 }, { x: 200, y: 90, t: 0.2 }];
  const gl = buildGesture(line, recognize(line), false);
  assert.equal(gl.shape, 'line');
  assert.ok(gl.dir.x < -0.9 && gl.dir.y > 0.3);
  const gf = buildGesture(straight(70, 30), recognize(straight(70, 30)), false);
  assert.equal(gf.shape, 'flick');
  assert.ok(gf.dir.y < -0.9 && gf.dir.x > 0.3);
});

test('ghost path is fitted onto the stroke', () => {
  const pts = shapePath('star', { start: 2, dir: -1 }).map((p) => ({ x: 250 + p.x * 30, y: 100 + p.y * 30 }));
  const r = recognize(pts, SHAPES, { detail: true });
  const g = ghostPath(pts, r);
  assert.equal(g.length, 64);
  const err = g.reduce((s, q) => s + Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.y - q.y))), 0) / g.length;
  assert.ok(err < 2, `mean ghost error ${err}`);
  const f = straight(80, 30);
  assert.equal(ghostPath(f, recognize(f, SHAPES, { detail: true })).length, 2, 'flick ghost is its chord');
});

test('every rune has a guide text and a guide path drawn the right way', () => {
  for (const s of SHAPES) {
    assert.ok(typeof RUNE_GUIDE[s] === 'string' && RUNE_GUIDE[s].length > 10, s);
    const p = shapePath(s, {});
    assert.ok(p.length > 10, s);
    for (const q of p) assert.ok(Math.abs(q.x) <= 1.01 && Math.abs(q.y) <= 1.01, `${s} inside the unit box`);
  }
  const first = (s) => shapePath(s, {})[0], last = (s) => shapePath(s, {}).at(-1);
  assert.ok(first('flick').y > last('flick').y, 'flick goes up');
  assert.ok(first('spear').y > last('spear').y, 'spear starts at the bottom');
  assert.ok(first('zig').y < last('zig').y, 'zig goes down');
  assert.deepEqual(Object.keys(RUNE_GUIDE).sort(), SHAPES.slice().sort());
});

test('speed: < 0.5 ms per stroke in node', () => {
  const r = evaluate(SHAPES, 40, 99);
  assert.ok(r.ms < 0.5, `${r.ms} ms`);
});
