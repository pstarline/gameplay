// Corpus report: accuracy, confusion matrix, garbage rejection, quality split, timing.
//   node tests/input/report.js [--n 300] [--seed 1234] [--shapes tri,line,circle] [--calibrate]
import { SHAPES } from '../../src/js/legacy-contract.js';
import { recognize } from '../../src/js/input/recognizer.js';
import { corpus } from './corpus.js';

export function evaluate(shapes, n = 300, seed = 1234) {
  const data = corpus(shapes, n, seed);
  const labels = [...shapes, 'fail'];
  const conf = {};
  for (const s of [...shapes, 'garbage']) conf[s] = Object.fromEntries(labels.map((l) => [l, 0]));
  const scores = {};
  const qual = {};
  const t0 = process.hrtime.bigint();
  const res = data.map((d) => recognize(d.points, shapes));
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / data.length;
  data.forEach((d, i) => {
    const r = res[i];
    const row = d.shape || 'garbage';
    const got = r.quality === 'fail' ? 'fail' : r.shape;
    conf[row][labels.includes(got) ? got : 'fail']++;
    if (d.shape && got === d.shape) {
      (scores[d.shape] ||= { careful: [], all: [] }).all.push(r.score);
      if (!d.sloppy) scores[d.shape].careful.push(r.score);
      (qual[d.shape] ||= { perfect: 0, good: 0, faint: 0, n: 0 });
      if (!d.sloppy) { qual[d.shape][r.quality]++; qual[d.shape].n++; }
    }
  });
  let ok = 0, tot = 0;
  const acc = {};
  for (const s of shapes) { acc[s] = conf[s][s] / n; ok += conf[s][s]; tot += n; }
  let worst = { pair: null, v: 0 };
  for (const s of shapes) for (const l of shapes) if (s !== l && conf[s][l] / n > worst.v) worst = { pair: `${s}→${l}`, v: conf[s][l] / n };
  return { conf, labels, acc, overall: ok / tot, garbageRejected: conf.garbage.fail / n, worst, ms, scores, qual, data, res };
}

function pct(v) { return (v * 100).toFixed(1).padStart(5); }

export function printReport(r, shapes) {
  console.log('row = drawn, col = recognised (counts)');
  console.log('         ' + r.labels.map((l) => l.padStart(7)).join(''));
  for (const s of [...shapes, 'garbage']) console.log(s.padEnd(9) + r.labels.map((l) => String(r.conf[s][l]).padStart(7)).join(''));
  console.log('\naccuracy per shape: ' + shapes.map((s) => `${s} ${pct(r.acc[s])}%`).join(' | '));
  console.log(`overall ${pct(r.overall)}%   garbage rejected ${pct(r.garbageRejected)}%   worst confusion ${r.worst.pair} ${pct(r.worst.v)}%   ${(r.ms).toFixed(3)} ms/stroke`);
  console.log('quality on careful samples (perfect/good/faint %): ' + shapes.map((s) => {
    const q = r.qual[s]; if (!q) return s + ' -';
    return `${s} ${Math.round(q.perfect / q.n * 100)}/${Math.round(q.good / q.n * 100)}/${Math.round(q.faint / q.n * 100)}`;
  }).join(' | '));
}

export function calibrate(r, shapes) {
  const out = {};
  for (const s of shapes) {
    const a = (r.scores[s]?.careful || []).slice().sort((x, y) => x - y);
    if (!a.length) continue;
    const q = (f) => a[Math.min(a.length - 1, Math.floor(f * a.length))];
    out[s] = [+q(0.6).toFixed(3), +q(0.15).toFixed(3)];
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const shapes = arg('shapes', SHAPES.join(',')).split(',');
  const r = evaluate(shapes, +arg('n', 300), +arg('seed', 1234));
  printReport(r, shapes);
  if (process.argv.includes('--calibrate')) {
    const q = calibrate(r, shapes);
    console.log('\nQUALITY_T suggestion:', JSON.stringify(q));
    if (process.argv.includes('--write')) {
      const fs = await import('node:fs');
      const file = new URL('../../src/js/input/tuning.js', import.meta.url);
      const body = Object.entries(q).map(([k, [a, b]]) => `  ${k}: [${a.toFixed(2)}, ${b.toFixed(2)}],`).join('\n');
      const src = fs.readFileSync(file, 'utf8').replace(/export const QUALITY_T = Object\.freeze\(\{[\s\S]*?\}\);/,
        `export const QUALITY_T = Object.freeze({\n  default: [0.85, 0.7],\n${body}\n});`);
      fs.writeFileSync(file, src);
      console.log('written to src/js/input/tuning.js');
    }
  }
}
