// Status effects on enemies (and the player for a few). Semantics follow contract.js:
// burn {dps,dur} chill {slow,dur} freeze {dur} wet {dur, amp} shock {stun} stun {dur}
// poison {dps per stack, dur, max stacks} root {dur} blind {miss chance, dur} curse {amp, dur}
// oil {dur} push {px}. Spell status entries: {id, power, dur, chance}.
import { knock } from './physics.js';

/** Defaults: power, dur. */
export const STATUS_DEFAULTS = Object.freeze({
  burn: [4, 3], chill: [0.4, 2.5], freeze: [0, 1.2], wet: [1.5, 4], shock: [0.4, 2], stun: [0, 1],
  poison: [1.5, 5], root: [0, 1.5], blind: [0.5, 3], curse: [1.3, 4], oil: [0, 5], push: [20, 0],
});
const POISON_MAX = 6;

/**
 * Applies a status. Returns true if applied. `opts`: {max (poison stacks), dirx, diry (push), cid (cast id)}.
 * Bosses get half-length hard CC (freeze/stun/root).
 */
export function applyStatus(G, e, id, power, dur, opts) {
  if (!e || e.dead) return false;
  const def = STATUS_DEFAULTS[id]; if (!def) return false;
  const p = power == null ? def[0] : power;
  let d = dur == null ? def[1] : dur;
  if (id === 'push') {
    let nx = opts && opts.dirx, ny = opts && opts.diry;
    if (nx == null) { const pl = G.world.player; nx = e.x - pl.x; ny = e.y - pl.y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; }
    knock(e, nx, ny, p);
    return true;
  }
  if (e.boss && (id === 'freeze' || id === 'stun' || id === 'root')) d *= 0.5;
  if (!e.st) e.st = {};
  let s = e.st[id];
  if (!s) { s = e.st[id] = { t: 0, p: 0, n: 0, acc: 0, on: false }; }
  if (id === 'poison') {
    const max = (opts && opts.max) || POISON_MAX;
    s.n = s.on ? Math.min(max, s.n + 1) : 1;
    s.p = Math.max(s.on ? s.p : 0, p);
  } else if (id === 'shock') {
    s.p = p;
    applyStatus(G, e, 'stun', 0, p);
  } else {
    s.p = s.on ? Math.max(s.p, p) : p;
  }
  s.t = Math.max(s.on ? s.t : 0, d || 0.01);
  if (!s.on) s.acc = 0;
  s.on = true;
  s.cid = opts && opts.cid != null ? opts.cid : -1;
  if (id === 'freeze' && e.tele) e.tele = null; // freezing interrupts a wind-up
  if (id === 'stun' && e.tele) e.tele = null;
  G.emit('status', e, id);
  return true;
}

export function hasStatus(e, id) { return !!(e.st && e.st[id] && e.st[id].on); }
export function clearStatus(e, id) { if (e.st && e.st[id]) e.st[id].on = false; }
export function clearAll(e) { if (e.st) for (const k in e.st) e.st[k].on = false; }

/** Movement multiplier from statuses. */
export function speedMul(e) {
  const st = e.st; if (!st) return 1;
  if ((st.freeze && st.freeze.on) || (st.stun && st.stun.on) || (st.root && st.root.on)) return 0;
  let m = 1;
  if (st.chill && st.chill.on) m *= 1 - Math.min(0.9, st.chill.p);
  if (st.oil && st.oil.on) m *= 0.85;
  return m;
}

/** Whether the entity may start/continue attacks. */
export function canAct(e) {
  const st = e.st; if (!st) return true;
  return !((st.freeze && st.freeze.on) || (st.stun && st.stun.on));
}

export function missChance(e) { return e.st && e.st.blind && e.st.blind.on ? e.st.blind.p : 0; }
export function damageTakenMul(e) { return e.st && e.st.curse && e.st.curse.on ? e.st.curse.p : 1; }

/**
 * Ticks durations and damage-over-time. `dot(e, dmg, element)` deals tick damage (no reactions).
 * Ticks every 0.5 s.
 */
export function updateStatuses(G, e, dt, dot) {
  const st = e.st; if (!st) return;
  for (const id in st) {
    const s = st[id]; if (!s.on) continue;
    if (id === 'burn' || id === 'poison') {
      s.acc += dt;
      while (s.acc >= 0.5 && s.on && !e.dead) {
        s.acc -= 0.5;
        const dmg = id === 'burn' ? s.p * 0.5 : s.p * s.n * 0.5;
        dot(e, dmg, id === 'burn' ? 'fire' : 'nature');
      }
    }
    s.t -= dt;
    if (s.t <= 0) { s.on = false; s.n = 0; }
  }
}

/** Fills `out` with the active status ids (for render / HUD), returns out. */
export function activeStatuses(e, out) {
  out.length = 0;
  if (e.st) for (const id in e.st) if (e.st[id].on) out.push(id);
  return out;
}
