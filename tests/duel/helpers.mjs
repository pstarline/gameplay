// Shared helpers for duel tests: scripted input, stepping, event capture, quiet AI, stub canvas.
import { createGame } from '../../src/js/duel/index.js';
import { DATA } from '../../src/data/index.js';
import { EVENTS } from '../../src/js/contract.js';

export { DATA };
export const DT = 0.01;

/** Scripted input: push gestures with cast(); set drawing manually. */
export function scripted() {
  const q = [];
  return {
    drawing: false,
    poll() { const out = q.slice(); q.length = 0; return out; },
    push(ev) { q.push(ev); },
  };
}

export function gesture(shape, quality = 'good', extra = {}) {
  return { shape, quality, score: 0.8, reason: null, points: [], center: { x: 108, y: 314 }, size: 90, duration: 0.5, mirrored: false, ...extra };
}

/** Game in single-duel mode with the foe AI frozen (tests start moves by hand). */
export function duel(element = 'ice', opts = {}) {
  const game = createGame({ data: DATA, element, mode: 'm1', seed: 1, ...opts });
  const inp = scripted();
  const G = game._G;
  const unknown = [];
  const emit = G.emit;
  G.emit = (ev, a, b, c) => { if (!EVENTS.includes(ev)) unknown.push(ev); emit(ev, a, b, c); };
  quiet(game);
  game.update(DT, inp); // duelStart
  return { game, G, inp, st: game.state, unknown };
}

export function quiet(game) { game._G.ai.phase = 'idle'; game._G.ai.timer = 1e9; }

export function step(game, inp, sec, dt = DT) {
  const n = Math.round(sec / dt);
  for (let i = 0; i < n; i++) game.update(dt, inp);
}

/** Cast now (processed on the next update). Returns the outcome. */
export function cast(game, inp, shape, quality = 'good', extra) {
  let outcome = null;
  const fn = (spell, g, o) => { outcome = o; };
  game.on('cast', fn);
  inp.push({ type: 'cast', g: gesture(shape, quality, extra) });
  game.update(DT, inp);
  game.off('cast', fn);
  return outcome;
}

export function record(game, names) {
  const log = [];
  for (const n of names) game.on(n, (a, b, c) => log.push({ ev: n, a, b, c }));
  return log;
}

/** Advance until the current intent's t reaches `t` (sim seconds). */
export function stepIntentTo(game, inp, t) {
  const st = game.state;
  let guard = 0;
  while (st.enemy.intent && st.enemy.intent.t < t - 1e-9 && guard++ < 10000) game.update(DT, inp);
}

/** Canvas stub: every method is a counting no-op; properties accept writes. */
export function stubCtx() {
  const counts = {};
  const target = { counts, canvas: { width: 216, height: 384 } };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => { counts[k] = (counts[k] || 0) + 1; return args.length ? undefined : undefined; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

export function resetCombo(st) { st.player.combo = 0; }
