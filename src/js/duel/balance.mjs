// Balance tool (GDD §7): node src/js/duel/balance.mjs [--runs N] [--foe id] [--mode m1|run] [--profiles a,b]
// Prints win rates per element × bot profile. Deterministic: seeds are 1..N per element/profile.
import { ELEMENTS, M1_FOE } from '../contract.js';
import { DATA } from '../../data/index.js';
import { createGame } from './index.js';
import { createBot } from './bot.js';

const DT = 1 / 30;

export function simDuel({ element, profile, seed, mode = 'm1', foe = M1_FOE, maxTime = 600, data = DATA, ascension = 0, stopFloor = 0, easy = false }) {
  if (mode === 'run' && maxTime === 600) maxTime = 2400;
  const game = createGame({ data, element, seed, ascension, easy, mode: mode === 'm1' ? 'sim' : mode, foe: mode === 'run' ? undefined : foe });
  const bot = createBot(profile, { seed: seed * 7919 + 13 });
  let t = 0;
  while (!game.state.over && t < maxTime) {
    game.update(DT, bot); t += DT;
    if (stopFloor && game.state.floor > stopFloor) break;
  }
  const s = game.stats;
  const cleared = stopFloor && game.state.floor > stopFloor;
  return { win: game.state.over === 'victory' || !!cleared, over: game.state.over, time: s.time, hp: game.state.player.hp,
    floor: game.state.floor, duel: game.state.duel, stats: s };
}

export function table({ runs = 100, mode = 'm1', foe = M1_FOE, profiles = ['novice', 'decent', 'expert'], ascension = 0, stopFloor = 0, easy = false } = {}) {
  const rows = {};
  for (const profile of profiles) {
    rows[profile] = {};
    for (const element of ELEMENTS) {
      let wins = 0, time = 0, parries = 0, reached = 0, winTime = 0;
      for (let i = 1; i <= runs; i++) {
        const r = simDuel({ element, profile, seed: i, mode, foe, ascension, stopFloor, easy });
        if (r.win) { wins++; winTime += r.time; }
        time += r.time; parries += r.stats.parries; reached += (r.floor - 1) * 4 + r.duel;
      }
      rows[profile][element] = { win: wins / runs, time: time / runs, parries: parries / runs, reached: reached / runs, winTime: wins ? winTime / wins : 0 };
    }
  }
  return rows;
}

function print(rows, mode, label = mode) {
  const pct = (v) => String(Math.round(v * 100)).padStart(4) + '%';
  console.log(`mode ${label}`);
  console.log('profile  ' + ELEMENTS.map((e) => ({ lightning: 'ltng', light: 'light' }[e] || e.slice(0, 5)).padStart(6)).join('') + '   mean  spread');
  for (const [prof, r] of Object.entries(rows)) {
    const v = ELEMENTS.map((e) => r[e].win);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const spread = Math.max(...v.map((x) => Math.abs(x - mean)));
    console.log(prof.padEnd(9) + v.map((x) => pct(x).padStart(6)).join('') + pct(mean).padStart(7) + ('±' + Math.round(spread * 100)).padStart(7));
    const tm = ELEMENTS.map((e) => r[e].time).reduce((a, b) => a + b, 0) / ELEMENTS.length;
    const wr = ELEMENTS.filter((e) => r[e].winTime > 0).map((e) => r[e].winTime);
    const wt = wr.length ? wr.reduce((a, b) => a + b, 0) / wr.length : 0;
    const extra = mode === 'run' ? ` · mean duels reached ${(ELEMENTS.map((e) => r[e].reached).reduce((a, b) => a + b, 0) / ELEMENTS.length).toFixed(1)} · winning run ${(wt / 60).toFixed(1)} min` : '';
    console.log(`         mean time ${tm.toFixed(1)} s${extra}`);
  }
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
  const runs = +arg('runs', 100);
  const foe = arg('foe', M1_FOE);
  const profiles = arg('profiles', 'novice,decent,expert').split(',');
  const modes = arg('mode', 'm1,run').split(',');
  const ascension = +arg('asc', 0), stopFloor = +arg('floor', 0), easy = process.argv.includes('--easy');
  for (const mode of modes) {
    const n = mode === 'run' ? +arg('runRuns', Math.max(10, Math.round(runs / 4))) : runs;
    const label = mode === 'm1' ? `m1 vs ${foe}` : `${mode}${stopFloor ? ' to floor ' + stopFloor : ''}${ascension ? ' asc ' + ascension : ''} (${n} per cell)`;
    print(table({ runs: n, mode, foe, profiles, ascension, stopFloor, easy }), mode, label + (easy ? ' easy' : ''));
  }
}
