// 룬 캐스터 v2 — duel engine entry (contract.js "duel engine"). createGame(opts) → Game.
// Modes: 'm1' (one duel vs M1_FOE, floor-1 rules, all 8 runes), 'sim' (same, for bots), 'practice'
// (foe never dies, player never drops below 1 HP), 'run' (3 floors × 4 duels with rewards).
// Extension: opts.foe picks the opponent for single-duel modes (balance tool, tests).
import { ELEMENTS, SHAPES, START_SHAPES, TIMING, FOES, M1_FOE, ARENA, PAD } from '../contract.js';
import { makeRng, createEmitter } from './util.js';
import { createRule } from './rules.js';
import { initFoe, updateFoe, startMove, nextImpact } from './foe.js';
import { handleCast, updatePlayer } from './cast.js';
import { hurtPlayer, healPlayer, stagger, pushFx } from './combat.js';
import { outMul } from './statuses.js';
import { buildRewards, applyReward, advance, runFoeId } from './run.js';
import { renderArena } from './render.js';

const MODES = ['run', 'm1', 'practice', 'sim'];
const FOCUS_REGEN = 0.5;

function newStats() {
  const s = {
    time: 0, casts: 0, fizzles: 0, wrong: 0, hits: 0, parries: 0, blocks: 0, reflects: 0, perfectReflects: 0,
    interrupts: 0, perfectInterrupts: 0, breaks: 0, feints: 0, wasted: 0, bestCombo: 0,
    damageTaken: 0, damageDealt: 0, duelsWon: 0,
  };
  Object.defineProperty(s, 'accuracy', {
    enumerable: true,
    get() { const n = s.casts + s.fizzles; return n ? (s.casts - s.wrong) / n : 0; },
  });
  return s;
}

export function createGame(opts = {}) {
  const { art = null, data, element = 'fire', seed = 1, checkpoint = null, settings = {} } = opts;
  const mode = opts.mode || 'run';
  if (!data || !data.spells || !data.foes) throw new TypeError('createGame: data with spells and foes is required');
  if (!ELEMENTS.includes(element)) throw new TypeError('createGame: unknown element ' + element);
  if (!MODES.includes(mode)) throw new TypeError('createGame: unknown mode ' + mode);
  const single = mode !== 'run';
  const foeId = single ? (opts.foe || M1_FOE) : null;
  if (single && !data.foes[foeId]) throw new TypeError('createGame: unknown foe ' + foeId);

  const em = createEmitter();
  const cp = checkpoint && typeof checkpoint === 'object' ? checkpoint : null;
  const rng = makeRng(cp && cp.rng != null ? cp.rng : seed);
  const maxHp = cp ? cp.maxHp : 100, maxInk = cp ? cp.maxInk : TIMING.inkMax;
  const state = {
    player: {
      hp: cp ? cp.hp : maxHp, maxHp, ink: maxInk, maxInk, focus: TIMING.focusMax, maxFocus: TIMING.focusMax,
      shield: null, reflect: null, combo: 0, statuses: [], rule: { name: '', value: 0, max: 1, label: '' }, recover: 0,
    },
    enemy: null,
    floor: cp ? cp.floor : single ? data.foes[foeId].floor : 1,
    duel: cp ? cp.duel : 1,
    duelsPerFloor: single ? 1 : FOES[1].length,
    element,
    shapes: cp ? cp.shapes.slice() : (single ? SHAPES.slice() : START_SHAPES.slice()),
    timeScale: 1, paused: false, over: null,
    twist: null, smears: [], sequence: null, sequenceIndex: 0,
    pendingReward: null, showIntent: true, lastCast: null,
    missiles: [], time: 0,
  };
  const G = {
    state, data, art, rng, mode, settings, emit: em.emit,
    levels: cp ? { ...cp.levels } : {}, bonus: cp ? { ...cp.bonus } : {},
    bolts: [], fx: [], vis: [], stats: newStats(), hands: { anim: 'idle', t: 0 }, foeHpMul: opts.foeHpMul || 1,
    started: false, artOff: {},
  };
  if (cp && cp.stats) for (const k in cp.stats) if (k !== 'accuracy' && k in G.stats) G.stats[k] = cp.stats[k];
  G.spell = (shape) => data.spells[element] && data.spells[element][shape];
  G.hurtPlayer = (d, k, self) => hurtPlayer(G, d, k, self);
  G.healPlayer = (n) => healPlayer(G, n);
  G.addInk = (n) => { const p = state.player; p.ink = Math.min(p.maxInk, p.ink + n); };
  G.foeOutMul = () => outMul(state.enemy.statuses);
  G.handsAnim = (anim, t) => { G.hands.anim = anim; G.hands.t = t; };
  G.castFx = (spell, outcome) => {
    if (G.vis.length > 16) G.vis.shift();
    G.vis.push({ key: `${element}.${spell.role}`, role: spell.role, outcome, t: 0, life: spell.params.travel || 0.35 });
  };
  G.startMove = (m) => startMove(G, m);
  G.nextImpact = () => nextImpact(G);
  G.stagger = (s) => stagger(G, s);
  G.rule = createRule(G, element);

  // ── boss twist: sequence ──
  G.newSequence = () => {
    const pool = state.shapes.filter((s) => s !== 'star');
    state.sequence = [rng.pick(pool), rng.pick(pool), rng.pick(pool)];
    state.sequenceIndex = 0;
  };
  G.sequenceShield = () => !!state.sequence;
  G.sequenceStep = (shape) => {
    const seq = state.sequence;
    if (shape === seq[state.sequenceIndex]) state.sequenceIndex++;
    else state.sequenceIndex = shape === seq[0] ? 1 : 0;
    if (state.sequenceIndex >= seq.length) {
      state.sequence = null; state.sequenceIndex = 0; G.ai.seqT = 8;
      stagger(G, 1.5); state.enemy.vulnerable = TIMING.vulnerable;
      G.emit('guardBreak');
    }
  };

  // ── duel flow ──
  function startDuel() {
    const id = single ? foeId : runFoeId(state);
    initFoe(G, data.foes[id]);
    const p = state.player;
    p.ink = p.maxInk; p.focus = p.maxFocus; p.shield = null; p.reflect = null; p.combo = 0; p.statuses = []; p.recover = 0;
    state.showIntent = settings.showIntent ?? state.floor === 1;
    G.bolts.length = 0; G.vis.length = 0;
    G.started = false;
    G.checkpointData = snapshot();
  }
  function snapshot() {
    const p = state.player, s = {};
    for (const k in G.stats) s[k] = G.stats[k];
    return {
      v: 2, element, mode, floor: state.floor, duel: state.duel, hp: Math.round(p.hp), maxHp: p.maxHp, maxInk: p.maxInk,
      shapes: state.shapes.slice(), levels: { ...G.levels }, bonus: { ...G.bonus }, rng: rng.state, stats: s,
    };
  }
  G.checkEnemy = () => {
    const e = state.enemy;
    if (!e || e.hp > 0 || state.over || state.pendingReward) return;
    if (mode === 'practice') { e.hp = e.maxHp; return; }
    e.anim = 'die'; e.intent = null; e.channel = null; e.guard = false;
    state.missiles.length = 0; G.bolts.length = 0;
    G.stats.duelsWon++;
    em.emit('duelWin', G.foe);
    if (single || (state.floor >= 3 && state.duel >= state.duelsPerFloor)) {
      if (!single) em.emit('floorClear', state.floor);
      state.over = 'victory';
      em.emit('victory', G.stats);
      return;
    }
    if (data.rewards && data.rewards.pool) {
      state.pendingReward = buildRewards(G);
      em.emit('reward', state.pendingReward);
    } else game.chooseReward(-1);
  };
  G.playerDied = () => {
    if (state.over) return;
    state.over = 'death';
    G.handsAnim('hurt', 1);
    em.emit('death', G.stats);
  };

  function inRect(r, x, y) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }

  function update(dt, input) {
    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    if (input && typeof input.tick === 'function') input.tick(dt, game);
    const evs = input && typeof input.poll === 'function' ? (input.poll() || []) : [];
    for (const ev of evs) if (ev && ev.type === 'pause') game.pause(!state.paused);
    if (!G.started) { G.started = true; em.emit('duelStart', G.foe); }
    if (state.paused || state.over || state.pendingReward) { state.timeScale = 0; return; }
    const p = state.player, drawing = !!(input && input.drawing);
    let scale = 1;
    if (drawing && p.focus > 0) { scale = TIMING.focusScale; p.focus = Math.max(0, p.focus - dt); }
    else if (!drawing) p.focus = Math.min(p.maxFocus, p.focus + FOCUS_REGEN * dt);
    const sdt = dt * scale;
    state.timeScale = scale; state.time += sdt; G.stats.time += dt;
    for (const ev of evs) {
      if (state.over || state.pendingReward) break;
      if (!ev) continue;
      if (ev.type === 'cast') handleCast(G, ev.g);
      else if (ev.type === 'tap' && G.rule.echo && (ev.x == null || inRect(ARENA, ev.x, ev.y) || inRect(PAD, ev.x, ev.y))) {
        const echo = G.rule.echo; G.rule.echo = null;
        handleCast(G, echo.g, true);
      }
    }
    if (state.over || state.pendingReward) return;
    updatePlayer(G, sdt);
    G.rule.update(sdt);
    updateFoe(G, sdt);
    if (state.twist === 'sequence' && !state.sequence && G.ai.seqT > 0) { G.ai.seqT -= sdt; if (G.ai.seqT <= 0) G.newSequence(); }
    const rv = G.rule.view, pr = p.rule;
    pr.name = rv.name; pr.value = rv.value; pr.max = rv.max; pr.label = rv.label;
    if (rv.beat != null) pr.beat = rv.beat;
    if (G.hands.t > 0) G.hands.t -= dt; else G.hands.anim = drawing ? 'draw' : 'idle';
    for (let i = G.fx.length - 1; i >= 0; i--) { const f = G.fx[i]; f.t += dt; if (f.t >= f.life) G.fx.splice(i, 1); }
    for (let i = G.vis.length - 1; i >= 0; i--) { const v = G.vis[i]; v.t += sdt; if (v.t >= v.life) G.vis.splice(i, 1); }
  }

  const game = {
    state,
    get stats() { return G.stats; },
    _G: G,
    update,
    render(ctx) { renderArena(G, ctx); },
    on: em.on, off: em.off,
    pause(b) { state.paused = b == null ? !state.paused : !!b; },
    chooseReward(i) {
      const list = state.pendingReward;
      if (list && list[i]) applyReward(G, list[i]);
      if (!list && i !== -1) return;
      state.pendingReward = null;
      if (advance(G)) { state.over = 'victory'; em.emit('victory', G.stats); return; }
      startDuel();
    },
    checkpoint() { return JSON.parse(JSON.stringify(G.checkpointData || snapshot())); },
  };
  startDuel();
  return game;
}

export { pushFx };
