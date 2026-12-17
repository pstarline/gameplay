// Balance CLI (not a test): node tests/engine/balance.mjs [skill=decent] [seeds=5] [fixtures]
// Full-run bot sims per element with the real data; prints floor-1 and full-run clear rates.
import { ELEMENTS } from '../../src/js/legacy-contract.js';
import { runSim } from './bot.mjs';
import { DATA as FIX } from './fixtures.mjs';

const [skill = 'decent', seedsArg = '5', which] = process.argv.slice(2);
const data = which === 'fixtures' ? FIX : (await import('../../src/data/index.js')).DATA;
const seeds = +seedsArg;
let f1 = 0, full = 0, n = 0;
const rows = [];
for (const el of ELEMENTS) {
  let a = 0, b = 0, t = 0, dmg = 0;
  for (let s = 1; s <= seeds; s++) {
    const r = runSim({ data, element: el, skill, seed: s * 101, maxTime: 2400 });
    if (r.floorsCleared >= 1) a++;
    if (r.result === 'victory') b++;
    t += r.time; dmg += r.stats.damageTaken;
  }
  f1 += a; full += b; n += seeds;
  rows.push(`${el.padEnd(10)} floor1 ${(a / seeds * 100).toFixed(0).padStart(3)}%  full ${(b / seeds * 100).toFixed(0).padStart(3)}%  avg time ${(t / seeds).toFixed(0)} s  avg dmg taken ${(dmg / seeds).toFixed(0)}`);
}
console.log(rows.join('\n'));
console.log(`ALL (${skill}, ${seeds} seeds): floor1 ${(f1 / n * 100).toFixed(0)}%, full run ${(full / n * 100).toFixed(0)}%`);
