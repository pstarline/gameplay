// Recogniser accuracy on the synthetic corpus + unit behaviour + speed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../../src/js/legacy-contract.js';
import { recognize, ghostPath } from '../../src/js/input/recognizer.js';
import { buildGesture } from '../../src/js/input/gesture.js';
import { shapePath } from '../../src/js/input/templates.js';
import { evaluate, printReport } from './report.js';

const M1 = ['tri', 'line', 'circle'];

function checkTargets(r, shapes, label) {
  if (process.env.VERBOSE) printReport(r, shapes);
  assert.ok(r.overall >= 0.95, `${label}: overall ${r.overall}`);
  for (const s of shapes) assert.ok(r.acc[s] >= 0.93, `${label}: ${s} accuracy ${r.acc[s]}`);
  assert.ok(r.worst.v <= 0.02, `${label}: worst confusion ${r.worst.pair} ${r.worst.v}`);
  assert.ok(r.garbageRejected >= 0.8, `${label}: garbage rejected ${r.garbageRejected}`);
}

test('M1 shapes (tri/line/circle) meet the corpus targets against all 8 runes', () => {
  const r = evaluate(M1, 300, 1234);
  for (const s of M1) assert.ok(r.acc[s] >= 0.95, `${s} ${r.acc[s]}`);
  assert.ok(r.worst.v <= 0.02);
});

test('all 8 runes meet the corpus targets (tuning seed and a held-out seed)', () => {
  for (const seed of [1234, 777]) {
    const r = evaluate(SHAPES, 300, seed);
    checkTargets(r, SHAPES, `seed ${seed}`);
  }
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
  const r = recognize(circ, ['tri']);
  assert.deepEqual([r.shape, r.quality, r.reason], ['circle', 'fail', '아직 배우지 않은 룬이에요']);
  assert.equal(recognize(circ).quality, 'perfect');
});

test('ideal templates are recognised perfectly in any rotation and direction', () => {
  for (const s of SHAPES) {
    for (const rot of [0, 1.1, 2.5, 4]) {
      for (const dir of [1, -1]) {
        const v = s === 'arrow' ? { side: dir } : s === 'zig' ? { mirror: dir < 0 } : { dir };
        const c = Math.cos(rot), n = Math.sin(rot);
        const pts = shapePath(s, v).map((p) => ({ x: 200 + 40 * (p.x * c - p.y * n), y: 100 + 40 * (p.x * n + p.y * c) }));
        const r = recognize(pts);
        assert.equal(r.shape, s, `${s} rot ${rot} dir ${dir}: ${JSON.stringify(r.scores)}`);
        assert.notEqual(r.quality, 'fail');
      }
    }
  }
});

test('gesture: arrow dir is the shaft direction; line dir is start→end', () => {
  const ang = 0.7;
  const pts = shapePath('arrow', { side: -1 }).map((p, i) => ({
    x: 200 + 50 * (p.x * Math.cos(ang) - p.y * Math.sin(ang)), y: 100 + 50 * (p.x * Math.sin(ang) + p.y * Math.cos(ang)), t: i * 0.004,
  }));
  const g = buildGesture(pts, recognize(pts), false);
  assert.equal(g.shape, 'arrow');
  assert.ok(Math.abs(g.dir.x - Math.cos(ang)) < 0.05 && Math.abs(g.dir.y - Math.sin(ang)) < 0.05, JSON.stringify(g.dir));
  assert.ok(g.duration > 0 && g.size > 0 && g.length > g.size);
  const line = [{ x: 300, y: 50, t: 0 }, { x: 250, y: 100, t: 0.1 }, { x: 200, y: 150, t: 0.2 }];
  const gl = buildGesture(line, recognize(line), false);
  assert.equal(gl.shape, 'line');
  assert.ok(Math.abs(gl.dir.x + Math.SQRT1_2) < 1e-9 && Math.abs(gl.dir.y - Math.SQRT1_2) < 1e-9);
});

test('ghost path is fitted onto the stroke', () => {
  const pts = shapePath('star', { start: 2, dir: -1 }).map((p) => ({ x: 250 + p.x * 30, y: 100 + p.y * 30 }));
  const r = recognize(pts, SHAPES, { detail: true });
  const g = ghostPath(pts, r);
  assert.equal(g.length, 64);
  const err = g.reduce((s, q) => s + Math.min(...pts.map((p) => Math.hypot(p.x - q.x, p.y - q.y))), 0) / g.length;
  assert.ok(err < 2, `mean ghost error ${err}`);
});

test('speed: < 0.5 ms per stroke in node', () => {
  const r = evaluate(SHAPES, 40, 99);
  assert.ok(r.ms < 0.5, `${r.ms} ms`);
});
