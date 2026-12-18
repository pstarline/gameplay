// Enemy AI: weighted move picks with readable telegraphs (GDD §5), missiles toward the camera,
// channel bars, guard stances, feints, ink smears, boss phases. Phases: idle → tell → recover (open).
import { TIMING, MOVE_ANSWER, PAD } from '../contract.js';
import { tickStatuses, speedMul, missChance } from './statuses.js';
import { damageEnemy, incomingMelee, incomingMissile, incomingBlast, pushFx } from './combat.js';

const DEFAULT_FLIGHT = 0.7, DEFAULT_GAP = 0.3, DEFAULT_HOLD = 3;

export function initFoe(G, def) {
  const st = G.state;
  const hp = Math.round(def.hp * (G.foeHpMul || 1));
  st.enemy = {
    id: def.id, name: def.name, hp, maxHp: hp, phase: 1, phases: 1 + ((def.phases && def.phases.length) || 0),
    anim: 'idle', statuses: [], intent: null, guard: false, staggered: 0, vulnerable: 0, channel: null,
  };
  st.missiles.length = 0;
  st.smears = [];
  st.twist = null; st.sequence = null; st.sequenceIndex = 0;
  G.foe = def;
  G.ai = {
    phase: 'idle', timer: 1.2, move: null, chainNext: null, animT: 0, smearT: 0, seqT: 0,
    weights: { ...def.pattern.weights }, moves: Object.fromEntries(def.moves.map((m) => [m.id, m])),
  };
}

function tellOf(G, move) {
  const min = TIMING.telegraphMin[G.state.floor] ?? TIMING.telegraphMin[3];
  return Math.max(move.tell, min);
}

/** Start a move now (also used by tests through Game._G.startMove). */
export function startMove(G, move) {
  const st = G.state, e = st.enemy, ai = G.ai;
  if (typeof move === 'string') move = ai.moves[move];
  if (!move) return;
  const real = move.kind === 'feint' ? (ai.moves[move.feintOf] || { kind: 'strike' }) : move;
  const shown = real.kind;
  const tell = tellOf(G, move);
  let dur = tell;
  if (move.kind === 'channel') dur += move.channel || 2;
  if (move.kind === 'guard') dur += move.hold || DEFAULT_HOLD;
  const flight = (shown === 'missile' || shown === 'volley') ? (real.flight || DEFAULT_FLIGHT) : 0;
  e.intent = {
    kind: shown, t: 0, dur, tell, impact: dur + flight, icon: shown, answer: MOVE_ANSWER[shown], feint: move.kind === 'feint',
    name: move.name, moveId: move.id,
  };
  e.channel = move.kind === 'channel' ? 0 : null;
  e.anim = shown === 'guard' ? 'guard' : 'tell.' + shown;
  ai.move = move; ai.phase = 'tell'; ai.chainNext = null;
  G.emit('telegraph', { id: move.id, kind: shown, name: move.name, tell });
}

function pickMove(G) {
  const id = G.rng.weighted(G.ai.weights);
  return (id && G.ai.moves[id]) || G.foe.moves[0];
}

function launch(G, move) {
  const n = move.kind === 'volley' ? (move.hits || 3) : 1;
  for (let i = 0; i < n; i++) {
    G.state.missiles.push({
      kind: move.kind, dmg: move.dmg, t: -i * (move.gap || DEFAULT_GAP), flight: move.flight || DEFAULT_FLIGHT,
      total: tellOf(G, move) + (move.flight || DEFAULT_FLIGHT) + i * (move.gap || DEFAULT_GAP),
      z: 0, el: G.foe.el, x: (G.rng.next() - 0.5) * 40, done: false,
    });
  }
}

function smear(G, hold) {
  const st = G.state, r = G.rng;
  st.smears = [];
  for (let i = 0; i < 2; i++) {
    const w = 56 + r.int(0, 24), h = 40 + r.int(0, 20);
    st.smears.push({ x: PAD.x + r.int(0, PAD.w - w), y: PAD.y + r.int(0, PAD.h - h), w, h });
  }
  G.ai.smearT = hold;
  G.emit('status', 'smear', 'player');
}

function missed(G) {
  if (G.rng.chance(missChance(G.state.enemy.statuses))) { pushFx(G, 'label', '빗나감', '#ccc', 0, 30); return true; }
  return false;
}

function resolve(G, move) {
  const st = G.state, e = st.enemy, ai = G.ai, p = st.player;
  let rec = G.foe.pattern.recover;
  switch (move.kind) {
    case 'strike': case 'heavy':
      if (!missed(G)) incomingMelee(G, move);
      e.anim = 'attack'; ai.animT = 0.35;
      break;
    case 'feint':
      if (p.shield && !p.shield.used) {
        p.shield.used = true;
        if (p.shield.ref) p.shield.ref.outcome = 'wasted';
        p.shield = null;
      }
      G.emit('feint'); G.stats.feints++;
      pushFx(G, 'label', '속임수!', '#f9a', 0, -10);
      rec = 0.5;
      break;
    case 'missile': case 'volley':
      launch(G, move); e.anim = 'cast'; ai.animT = 0.3;
      break;
    case 'channel':
      if (!missed(G)) incomingBlast(G, move);
      e.anim = 'cast'; ai.animT = 0.4; rec += 0.3;
      break;
    case 'guard': rec = 0.3; break;
    case 'curse': smear(G, move.hold || DEFAULT_HOLD); e.anim = 'cast'; ai.animT = 0.3; break;
    default: break;
  }
  e.intent = null; e.channel = null; e.guard = false;
  if (st.over) return;
  ai.phase = 'recover'; ai.timer = rec; ai.move = null;
  if (st.floor >= 2 && move.chain && move.chain.length && G.rng.chance(0.6)) {
    ai.chainNext = ai.moves[G.rng.pick(move.chain)] || null;
    if (ai.chainNext) ai.timer = 0.25;
  }
}

function updateMissiles(G, dt) {
  const ms = G.state.missiles;
  for (let i = ms.length - 1; i >= 0; i--) {
    const m = ms[i];
    if (!m) continue; // a kill clears the list mid-loop
    m.t += dt;
    m.z = m.t <= 0 ? 0 : Math.min(1, m.t / m.flight);
    if (m.t >= m.flight) {
      ms.splice(i, 1);
      if (!G.state.over && !missed(G)) incomingMissile(G, m);
    }
  }
}

function checkPhase(G) {
  const st = G.state, e = st.enemy, def = G.foe;
  if (!def.phases) return;
  const next = def.phases[e.phase - 1];
  if (!next || e.hp / e.maxHp > next.hpBelow) return;
  e.phase++;
  G.ai.weights = { ...next.weights };
  st.twist = next.twist || null;
  if (st.twist === 'sequence') G.newSequence();
  G.emit('bossPhase', e.phase, st.twist);
  e.anim = 'phase'; G.ai.animT = 0.8;
}

export function updateFoe(G, dt) {
  const st = G.state, e = st.enemy, ai = G.ai;
  updateMissiles(G, dt);
  if (ai.smearT > 0) { ai.smearT -= dt; if (ai.smearT <= 0) st.smears = []; }
  if (!e || e.hp <= 0 || st.over) return;
  const dot = tickStatuses(e.statuses, dt);
  if (dot > 0) { damageEnemy(G, dot, { raw: true }); if (st.over) return; }
  checkPhase(G);
  if (e.vulnerable > 0) e.vulnerable = Math.max(0, e.vulnerable - dt);
  if (ai.animT > 0) ai.animT -= dt;
  if (e.staggered > 0) {
    e.staggered -= dt;
    if (e.staggered <= 0) { e.staggered = 0; ai.phase = 'recover'; ai.timer = 0.3; e.anim = 'idle'; }
    return;
  }
  const k = dt * speedMul(e.statuses);
  if (ai.phase === 'idle' || ai.phase === 'recover') {
    if (ai.animT <= 0) e.anim = 'idle';
    ai.timer -= k;
    if (ai.timer <= 0) {
      if (ai.phase === 'recover' && ai.chainNext) startMove(G, ai.chainNext);
      else if (ai.phase === 'recover') { ai.phase = 'idle'; const g = G.foe.pattern.gap; ai.timer = G.rng.range(g[0], g[1]); }
      else startMove(G, pickMove(G));
    }
    return;
  }
  if (ai.phase === 'tell' && e.intent) {
    const it = e.intent, move = ai.move;
    it.t += k;
    if (move.kind === 'channel' && it.t >= it.tell) { e.channel = Math.min(1, (it.t - it.tell) / (move.channel || 2)); e.anim = 'tell.channel'; }
    if (move.kind === 'guard' && it.t >= it.tell) e.guard = true;
    if (it.t >= it.dur) resolve(G, move);
  }
}

/** Seconds (sim, at current speed) until the next damaging impact, or Infinity. Used by bots and tests. */
export function nextImpact(G) {
  const st = G.state, e = st.enemy;
  let best = Infinity;
  for (const m of st.missiles) best = Math.min(best, m.flight - m.t);
  const it = e && e.intent;
  if (it && G.ai.move) {
    const k = G.ai.move.kind;
    if (k === 'strike' || k === 'heavy' || k === 'channel' || k === 'feint') best = Math.min(best, it.dur - it.t);
    if (k === 'missile' || k === 'volley') best = Math.min(best, it.dur - it.t + (G.ai.move.flight || DEFAULT_FLIGHT));
  }
  return best;
}
