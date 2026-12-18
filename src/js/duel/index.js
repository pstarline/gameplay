// 룬 캐스터 v2 — duel engine entry (contract.js "duel engine" + "M2 additions"). createGame(opts) → Game.
// Modes: 'run' (3 floors × 4 duels with rewards), 'daily' (a run seeded by the local date, fixed element),
// 'tutorial' (scripted duel vs training_golem), 'm1' / 'sim' (one duel, all 8 runes), 'practice' (foe never
// dies, player never drops below 1 HP). opts.ascension 0..5 (DATA.ascension). opts.foe picks the opponent
// for single-duel modes. Feel: state.fx = { shake, hitstop, flash, flashColor } (sim time freezes in hitstop).
import { ELEMENTS, SHAPES, START_SHAPES, TIMING, FOES, M1_FOE, ARENA, PAD } from '../contract.js';
import { makeRng, createEmitter } from './util.js';
import { createRule } from './rules.js';
import { initFoe, updateFoe, startMove, nextImpact } from './foe.js';
import { handleCast, updatePlayer } from './cast.js';
import { hurtPlayer, healPlayer, stagger, pushFx } from './combat.js';
import { outMul } from './statuses.js';
import { buildRewards, applyReward, advance, runFoeId, bossGift, syncRun } from './run.js';
import { installMods, healAmount } from './mods.js';
import { installTutorial } from './tutorial.js';
import { renderArena } from './render.js';

const MODES = ['run', 'daily', 'tutorial', 'm1', 'practice', 'sim'];
const RUN_MODES = new Set(['run', 'daily']);
const FOCUS_REGEN = 0.5;
const TUTORIAL_FOE = 'training_golem';

/** Daily seed from a date (local time): YYYYMMDD as a number. */
export function dailySeed(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
/** Fixed element of a daily seed (same for everyone that day). */
export function dailyElement(seed) {
  let h = (Number(seed) >>> 0) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); h ^= h >>> 15;
  return ELEMENTS[(h >>> 0) % ELEMENTS.length];
}

function newStats() {
  const s = {
    time: 0, casts: 0, fizzles: 0, wrong: 0, hits: 0, parries: 0, blocks: 0, reflects: 0, perfectReflects: 0,
    interrupts: 0, perfectInterrupts: 0, breaks: 0, feints: 0, wasted: 0, bestCombo: 0,
    damageTaken: 0, damageDealt: 0, duelsWon: 0, bossesDefeated: 0, ults: 0, noHitDuels: 0, perfectCasts: 0,
    relics: 0, floor: 1, duel: 1, win: false, revived: false, mode: 'run', element: 'fire', ascension: 0, seed: 0,
  };
  Object.defineProperty(s, 'accuracy', {
    enumerable: true,
    get() { const n = s.casts + s.fizzles; return n ? (s.casts - s.wrong) / n : 0; },
  });
  return s;
}

export function createGame(opts = {}) {
  const { art = null, data, checkpoint = null, settings = {} } = opts;
  const cp = checkpoint && typeof checkpoint === 'object' ? checkpoint : null;
  const mode = (cp && cp.mode && MODES.includes(cp.mode) ? cp.mode : null) || opts.mode || 'run';
  if (!data || !data.spells || !data.foes) throw new TypeError('createGame: data with spells and foes is required');
  if (!MODES.includes(mode)) throw new TypeError('createGame: unknown mode ' + mode);
  const daily = mode === 'daily';
  let seed = opts.seed ?? 1;
  if (daily) seed = cp && cp.seed ? cp.seed : (opts.seed ?? dailySeed(opts.date));
  const element = daily ? dailyElement(seed) : (cp && cp.element) || opts.element || 'fire';
  if (!ELEMENTS.includes(element)) throw new TypeError('createGame: unknown element ' + element);
  const ascMax = data.ascension ? data.ascension.length - 1 : 0;
  const ascension = Math.max(0, Math.min(ascMax, Math.floor(Number(cp ? cp.ascension : opts.ascension) || 0)));
  const single = !RUN_MODES.has(mode);
  const foeId = single ? (mode === 'tutorial' ? TUTORIAL_FOE : opts.foe || M1_FOE) : null;
  if (single && !data.foes[foeId]) throw new TypeError('createGame: unknown foe ' + foeId);

  const em = createEmitter();
  const rng = makeRng(cp && cp.rng != null ? cp.rng : seed);
  const maxHp = cp ? cp.maxHp : 100, maxInk = cp ? cp.maxInk : TIMING.inkMax;
  const startShapes = mode === 'tutorial' ? START_SHAPES.slice() : single ? SHAPES.slice() : START_SHAPES.slice();
  const state = {
    player: {
      hp: cp ? cp.hp : maxHp, maxHp, ink: maxInk, maxInk, focus: TIMING.focusMax, maxFocus: TIMING.focusMax,
      shield: null, reflect: null, combo: 0, statuses: [], rule: { name: '', value: 0, max: 1, label: '' }, recover: 0,
    },
    enemy: null,
    floor: cp ? cp.floor : single ? data.foes[foeId].floor : 1,
    duel: cp ? cp.duel : 1,
    duelsPerFloor: single ? 1 : FOES[1].length,
    element, mode, ascension, seed,
    shapes: cp ? cp.shapes.slice() : startShapes,
    timeScale: 1, paused: false, over: null,
    twist: null, smears: [], sequence: null, sequenceIndex: 0,
    pendingReward: null, bossGift: null, showIntent: true, lastCast: null,
    missiles: [], time: 0, intro: null, phaseLine: null,
    fx: { shake: 0, hitstop: 0, flash: 0, flashColor: '#ffffff' },
    run: single ? null : { floor: 1, duel: 1, duelsPerFloor: FOES[1].length, hp: maxHp, maxHp, relics: [], history: [] },
    daily: daily ? { seed, element } : null,
    tutorial: null,
  };
  const G = {
    state, data, art, rng, mode, settings, emit: em.emit, on: em.on,
    levels: cp ? { ...cp.levels } : {}, bonus: cp ? { ...cp.bonus } : {},
    relics: cp && Array.isArray(cp.relics) ? cp.relics.filter((id) => data.relics && data.relics[id]) : [],
    ascension, easy: !!(cp ? cp.easy : opts.easy), revives: cp ? cp.revives || 0 : 0,
    bolts: [], fx: [], vis: [], stats: newStats(), hands: { anim: 'idle', t: 0 }, foeHpMul: opts.foeHpMul || 1,
    started: false, artOff: {}, duelHit: false, duelHurt: false, clock: 0, animName: null, animFoe: null, animStart: 0,
  };
  if (cp && cp.stats) for (const k in cp.stats) if (k !== 'accuracy' && k in G.stats) G.stats[k] = cp.stats[k];
  if (cp && cp.history && state.run) state.run.history = cp.history.slice();
  Object.assign(G.stats, { mode, element, ascension, seed });
  installMods(G);
  G.spell = (shape) => data.spells[element] && data.spells[element][shape];
  G.hurtPlayer = (d, k, self) => hurtPlayer(G, d, k, self);
  G.healPlayer = (n) => healPlayer(G, n);
  G.addInk = (n) => { const p = state.player; p.ink = Math.min(p.maxInk, p.ink + n); };
  G.foeOutMul = () => outMul(state.enemy.statuses) * (1 + G.mod('foeDmg'));
  G.handsAnim = (anim, t) => { G.hands.anim = anim; G.hands.t = t; };
  G.castFx = (spell, outcome) => {
    if (G.vis.length > 16) G.vis.shift();
    G.vis.push({ key: `${element}.${spell.role}`, role: spell.role, outcome, t: 0, life: spell.params.travel || 0.35 });
  };
  /** Screen feel: shake 0..1, hitstop seconds, flash 0..1. Values only grow; they decay in update(). */
  G.kick = (shake = 0, hitstop = 0, flash = 0, color) => {
    const f = state.fx;
    if (settings.reduceMotion) shake *= 0.3;
    f.shake = Math.min(1, Math.max(f.shake, shake));
    f.hitstop = Math.min(0.25, Math.max(f.hitstop, hitstop));
    if (flash > f.flash) { f.flash = Math.min(1, flash); if (color) f.flashColor = color; }
  };
  G.startMove = (m) => startMove(G, m);
  G.nextImpact = () => nextImpact(G);
  G.stagger = (s) => stagger(G, s);
  G.rule = createRule(G, element);
  if (mode === 'tutorial') installTutorial(G);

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
      G.kick(0.6, 0.12, 0.6, '#fff4b0');
      G.emit('guardBreak');
    }
  };

  // ── duel flow ──
  function startDuel() {
    const id = single ? foeId : runFoeId(state);
    const def = data.foes[id];
    initFoe(G, def);
    const p = state.player;
    p.maxFocus = TIMING.focusMax + G.mod('focus');
    p.ink = p.maxInk; p.focus = p.maxFocus; p.shield = null; p.reflect = null; p.combo = 0; p.statuses = []; p.recover = 0;
    state.showIntent = settings.showIntent ?? state.floor === 1;
    state.intro = { id, name: def.name, title: def.title || '', intro: def.intro || '', boss: !!def.boss, floor: state.floor, duel: state.duel };
    state.phaseLine = null; state.bossGift = null;
    G.rule = createRule(G, element); // relics may have changed the rule params
    G.bolts.length = 0; G.vis.length = 0;
    G.started = false; G.duelHit = false; G.duelHurt = false;
    if (state.run && !state.run.history.includes(id)) state.run.history.push(id);
    syncRun(G);
    G.checkpointData = snapshot();
  }
  function snapshot() {
    const p = state.player, s = {};
    for (const k in G.stats) s[k] = G.stats[k];
    return {
      v: 3, element, mode, seed, ascension, easy: G.easy, floor: state.floor, duel: state.duel, hp: Math.round(p.hp), maxHp: p.maxHp, maxInk: p.maxInk,
      shapes: state.shapes.slice(), levels: { ...G.levels }, bonus: { ...G.bonus }, relics: G.relics.slice(), revives: G.revives,
      history: state.run ? state.run.history.slice() : [], rng: rng.state, stats: s,
    };
  }
  function finish(win) {
    const s = G.stats;
    s.win = win; s.floor = state.floor; s.duel = state.duel; s.relics = G.relics.length;
    state.over = win ? 'victory' : 'death';
    syncRun(G);
    em.emit(win ? 'victory' : 'death', s);
  }
  G.checkEnemy = () => {
    const e = state.enemy;
    if (!e || e.hp > 0 || state.over || state.pendingReward) return;
    if (mode === 'practice') { e.hp = e.maxHp; return; }
    if (G.tutorial) { G.tutorial.clampFoe(e); if (e.hp > 0) return; }
    e.anim = 'die'; e.intent = null; e.channel = null; e.guard = false;
    state.missiles.length = 0; G.bolts.length = 0;
    G.stats.duelsWon++;
    if (G.foe.boss) G.stats.bossesDefeated++;
    if (!G.duelHurt) G.stats.noHitDuels++;
    G.kick(0.7, 0.2, 0.8, '#ffffff');
    em.emit('duelWin', G.foe);
    if (G.tutorial) G.tutorial.finish();
    if (single || (state.floor >= 3 && state.duel >= state.duelsPerFloor)) {
      if (!single) em.emit('floorClear', state.floor);
      finish(true);
      return;
    }
    if (G.mod('winHeal')) healPlayer(G, healAmount(G, G.mod('winHeal')));
    const breath = (data.rewards && data.rewards.winHealMissing) || 0; // catch your breath: part of the missing HP
    if (breath > 0) healPlayer(G, healAmount(G, (state.player.maxHp - state.player.hp) * breath));
    state.bossGift = bossGift(G);
    if (data.rewards && data.rewards.pool) {
      state.pendingReward = buildRewards(G);
      if (!state.pendingReward.length) { state.pendingReward = null; game.chooseReward(-1); return; }
      em.emit('reward', state.pendingReward);
    } else game.chooseReward(-1);
  };
  G.playerDied = () => {
    if (state.over) return;
    if (G.revives < G.mod('revive')) {
      G.revives++; G.stats.revived = true;
      state.player.hp = Math.round(state.player.maxHp * 0.3);
      pushFx(G, 'label', '부활!', '#ffb040', 0, 30);
      G.kick(0.8, 0.2, 1, '#ffb040');
      em.emit('status', 'revive', 'player');
      return;
    }
    G.handsAnim('hurt', 1);
    finish(false);
  };

  function inRect(r, x, y) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }

  function decayFx(dt) {
    const f = state.fx;
    f.shake = Math.max(0, f.shake - dt * 3);
    f.flash = Math.max(0, f.flash - dt * 4);
    if (f.hitstop > 0) { f.hitstop = Math.max(0, f.hitstop - dt); return true; }
    return false;
  }

  function update(dt, input) {
    dt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    G.clock += dt; // real-time clock for render anims; keeps running while paused and after the duel
    if (input && typeof input.tick === 'function') input.tick(dt, game);
    const evs = input && typeof input.poll === 'function' ? (input.poll() || []) : [];
    for (const ev of evs) if (ev && ev.type === 'pause') game.pause(!state.paused);
    if (!G.started) {
      G.started = true;
      if (G.foe.boss) em.emit('bossIntro', G.foe);
      em.emit('duelStart', G.foe);
      if (state.tutorial) em.emit('tutorial', state.tutorial.step);
    }
    if (state.paused || state.over || state.pendingReward) { state.timeScale = 0; decayFx(dt); return; }
    const p = state.player, drawing = !!(input && input.drawing);
    const frozen = decayFx(dt);
    let scale = frozen ? 0 : 1;
    if (drawing && p.focus > 0) { scale *= TIMING.focusScale; p.focus = Math.max(0, p.focus - dt); }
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
      if (advance(G)) { finish(true); return; }
      startDuel();
    },
    checkpoint() { return JSON.parse(JSON.stringify(G.checkpointData || snapshot())); },
  };
  startDuel();
  return game;
}

export { pushFx };
