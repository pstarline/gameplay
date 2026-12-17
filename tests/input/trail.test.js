// Trail renderer smoke tests with a recording 2D-context stub.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawTrail, drawInk, drawGhost, rasterize, resolvePalette } from '../../src/js/input/trail.js';

function fakeCtx() {
  const c = { rects: [], fills: [], saved: 0, globalAlpha: 1, fillStyle: '' };
  c.save = () => { c.saved++; };
  c.restore = () => { c.saved--; };
  c.beginPath = () => {};
  c.rect = (x, y, w, h) => c.rects.push([x, y, w, h]);
  c.fill = () => c.fills.push([c.fillStyle, c.globalAlpha]);
  return c;
}

test('rasterize gives connected integer pixels with stroke position', () => {
  const px = rasterize([{ x: 0, y: 0 }, { x: 10.4, y: 3.2 }]);
  assert.equal(px[0].x, 0);
  assert.deepEqual([px[px.length - 1].x, px[px.length - 1].y], [10, 3]);
  for (let i = 1; i < px.length; i++) assert.ok(Math.abs(px[i].x - px[i - 1].x) <= 1 && Math.abs(px[i].y - px[i - 1].y) <= 1);
});

test('drawTrail draws crisp pixels (integer rects), ghost and layers; restores state', () => {
  const ctx = fakeCtx();
  const input = {
    drawing: true,
    stroke: [{ x: 100, y: 100 }, { x: 140, y: 120 }, { x: 160, y: 90 }],
    preview: { shape: 'vee', score: 0.8, ghost: [{ x: 100, y: 100 }, { x: 140, y: 125 }, { x: 165, y: 90 }] },
  };
  drawTrail(ctx, input, { main: '#ff5522', light: '#ffccaa', glow: '#ff2200' }, 1.25);
  assert.ok(ctx.rects.length > 100);
  assert.ok(ctx.rects.every(([x, y, w, h]) => Number.isInteger(x) && Number.isInteger(y) && w === h));
  const colours = ctx.fills.map((f) => f[0]);
  for (const c of ['#ff5522', '#ffccaa', '#ff2200', '#ffffff']) assert.ok(colours.includes(c), c);
  assert.equal(ctx.saved, 0);
  const ctx2 = fakeCtx();
  drawTrail(ctx2, input, { color: '#3388ff', t: 2, showPreview: false });
  assert.ok(ctx2.fills.length >= 3);
  assert.ok(ctx2.fills.length < ctx.fills.length, 'no ghost layer');
  const ctx3 = fakeCtx();
  drawTrail(ctx3, { drawing: false, stroke: null }, '#3388ff', 0);
  assert.equal(ctx3.rects.length, 0);
});

test('palette forms', () => {
  assert.equal(resolvePalette('#000000').light, '#999999');
  assert.equal(resolvePalette({ palette: { main: '#111111', light: '#222222', glow: '#333333' } }).glow, '#333333');
});

test('drawInk / drawGhost draw integer pixels; released stroke fades via input.last', () => {
  const ctx = fakeCtx();
  drawInk(ctx, [{ x: 10, y: 10 }, { x: 40, y: 30 }], '#223344', 0, 0.5);
  drawGhost(ctx, [{ x: 10, y: 10 }, { x: 40, y: 30 }], '#223344', 0.4);
  assert.ok(ctx.rects.length > 30);
  assert.ok(ctx.rects.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y)));
  const ctx2 = fakeCtx();
  drawTrail(ctx2, { drawing: false, last: { t: performance.now(), g: { quality: 'good' }, points: [{ x: 1, y: 1 }, { x: 30, y: 5 }] } }, '#3388ff', 0);
  assert.ok(ctx2.rects.length > 10);
  const ctx3 = fakeCtx();
  drawTrail(ctx3, { drawing: false, last: { t: performance.now() - 5000, points: [{ x: 1, y: 1 }, { x: 30, y: 5 }] } }, '#3388ff', 0);
  assert.equal(ctx3.rects.length, 0);
});
