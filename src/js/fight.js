// Fight state machine. The reel/tension formulas in update() are the
// prototype's, unchanged; zones, Behavior and buffs only change tolerances
// (band, snap grace, telegraph length) and plug in multipliers that default to 1.
// Two additions on top: the dash jolt (holding when a dash starts spikes the
// tension: react to the telegraph, not to the needle) and boss gimmicks
// (gimmicks.js), which scale or override terms only while they act.

import { createGim, stepGim, NO_GIM, gimBanner } from './gimmicks.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

export const STAMINA_BAND = 15; // stamina drains above this (prototype formula)
export const SNAP_AT = 100;     // tension at which the snap timer runs
export const SLACK_LOSE = 2.5;  // seconds of slack before the fish escapes
export const LINE_OUT = 1.5;    // fish escapes at D >= Dmax * LINE_OUT
export const ENRAGE_AT = 0.3;   // stamina fraction below which 'enrage' kicks in
export const PRACTICE_CAP = 95; // practice line: tension stops here
export const CHAIN_TELL = 0.6;  // telegraph before a boss's second dash
export const TWITCH = 0.4;      // fakeRest: twitch shown this long before the rest ends
export const DIVE_SPEED = 2.6;  // dive: metres per second added (times str)
export const RESCUE_AT = 0.2;   // "한 번 더!" when failing with D <= 20% of Dmax
export const DASH_RUN = 2.2;    // released line runs out this much faster during a dash (zone default)
/** Dash jolt by zone (Zone.jolt overrides): tension spike and snap-grace seconds it uses up. */
export const JOLT = Object.freeze({ spike: 45, shock: 0.3 });
export const BOSS_SPARE = 0.05; // bosses: a jolt leaves at most this much snap grace
export const BOSS_LINE = 1.4;   // bosses: line runs out at D >= Dmax * 1.3 (tug of war; gear helps)
export const BOSS_RUN = 0.3;    // bosses: extra dashRun

/** Modifiers when no buff engine is attached. buffs.js returns the same shape. */
export const NO_MODS = Object.freeze({
  reel: 1, restReel: 1, tensionGain: 1, pullMul: 1, frozen: false, noSnap: false,
  slackGrace: 0, dashWarn: 0, staminaDrain: 1, lineLength: 1,
});

const SPECIALS = ['double', 'feint', 'enrage', 'zigzag', 'dive', 'fakeRest'];

/** Fills Behavior defaults from schema.js. */
export function behaviorOf(fish) {
  const b = fish.behavior || {};
  let special = SPECIALS.includes(b.special) ? b.special : 'none';
  if (special === 'double' && !fish.boss) special = 'none'; // only bosses chain dashes
  return { tell: b.tell, dashPull: num(b.dashPull, 2.8), rest: num(b.rest, 1), special };
}

/**
 * Tolerances for this fish in this zone (Zone typedef in schema.js).
 * bonus.tell adds telegraph seconds (zone collection bonus, bosses only).
 */
export function tolerance(fish, zone, bonus = {}) {
  const z = zone || {};
  const zid = num(z.id, fish.zone);
  let [lo, hi] = Array.isArray(z.band) && z.band.length === 2 ? z.band.map(Number) : [15, 80];
  if (fish.boss) { lo += 2.5; hi -= 2.5; }
  const zoneTell = fish.boss ? 1.0 : num(z.tell, 0.9);
  let tell = num(fish.behavior && fish.behavior.tell, zoneTell);
  if (fish.boss) tell = Math.max(1.0, tell);
  tell += num(bonus.tell, 0);
  const j = z.jolt || {};
  const snapGrace = num(z.snapGrace, zid <= 3 ? 0.5 : 0.25);
  let shock = num(j.shock, JOLT.shock);
  if (fish.boss) shock = Math.max(shock, snapGrace - BOSS_SPARE);
  return {
    lo, hi, tell, snapGrace,
    restAfterDash: zid <= 3 ? 1.2 : 0, // zones 1-3: every dash is followed by a rest
    spike: num(j.spike, JOLT.spike), shock,
    dashRun: num(z.dashRun, DASH_RUN) + (fish.boss ? BOSS_RUN : 0),
    lineOut: fish.boss ? BOSS_LINE : LINE_OUT,
  };
}

/**
 * Starts a fight.
 *   buffs: object with mods(F) (see buffs.js) or null
 *   opts:  { zone, practice, staminaPct, distMul, bonus:{tell} }
 * F.events collects state changes and cues for the caller (vibration, sound);
 * the caller empties it.
 */
export function createFight(fish, buffs = null, opts = {}) {
  const s = fish.stats;
  const dist = s.dist * num(opts.distMul, 1);
  const sta = s.sta * Math.max(0.05, Math.min(1, num(opts.staminaPct, 1)));
  const F = {
    fish, beh: behaviorOf(fish), tol: tolerance(fish, opts.zone, opts.bonus), buffs,
    practice: !!opts.practice,
    D: dist, Dmax: dist, T: 35, sta, staMax: s.sta,
    fs: 'pull', ft: 2, slack: 0, t: 0, hold: false,
    over: 0,            // seconds tension has sat at SNAP_AT
    move: 'dash',       // 'dash' | 'dive' while fs === 'dash'
    chain: 0, fake: false, twitch: false, swing: 0, capped: false,
    holdRun: 0, dashHold: 0,
    reeling: false,     // effective hold of the last tick (inverted by the hypnosis gimmick)
    joltAt: -9, jolts: 0,
    band: null, banner: null, gm: NO_GIM,
    result: null, end: null, events: [], mods: NO_MODS,
  };
  F.band = [F.tol.lo, F.tol.hi];
  F.gim = createGim(fish);
  setState(F, 'pull');
  return F;
}

export function isEnraged(F) {
  return F.beh.special === 'enrage' && F.sta < ENRAGE_AT * F.staMax;
}

/** Switches fight state. `dur` overrides the random duration (used by buffs). */
export function setState(F, s, dur) {
  F.fs = s;
  F.fake = false; F.twitch = false;
  const tired = F.sta <= 0;
  const m = F.mods || NO_MODS;
  F.ft = dur ?? ({
    pull: rnd(2, 3.5),
    tell: (F.chain > 0 ? CHAIN_TELL : F.tol.tell) + m.dashWarn,
    dash: rnd(1.2, 1.8),
    rest: (tired ? 3.5 : rnd(1.5, 2.5)) * F.beh.rest,
  })[s];
  F.events.push(s);
}

function nextState(F) {
  const sp = F.beh.special;
  if (F.fs === 'pull') {
    const dash = F.fish.stats.dash + (isEnraged(F) ? 0.25 : 0);
    F.chain = 0;
    if (F.sta > 0 && Math.random() < dash) {
      F.move = sp === 'dive' && Math.random() < 0.6 ? 'dive' : 'dash';
      setState(F, 'tell');
    } else {
      setState(F, 'rest');
      // fakeRest: some rests end early in a pull, with a twitch just before
      if (sp === 'fakeRest' && F.sta > 0 && Math.random() < 0.4) { F.ft = rnd(0.6, 1.0) + TWITCH; F.fake = true; }
    }
  } else if (F.fs === 'tell') {
    // feint: some telegraphs end in a rest instead of a dash
    if (sp === 'feint' && F.chain === 0 && Math.random() < 0.35) setState(F, 'rest');
    else { setState(F, 'dash'); if (F.reeling && F.move !== 'dive') jolt(F); } // a dive is reeled through
  } else if (F.fs === 'dash' && sp === 'double' && F.chain === 0 && F.sta > 0) {
    F.chain = 1; F.move = 'dash';        // bosses: one more dash, never a third
    setState(F, 'tell');
  } else if (F.fs === 'dash' && F.tol.restAfterDash > 0) {
    F.chain = 0;
    setState(F, 'rest');
    F.ft = Math.max(F.ft, F.tol.restAfterDash);
  } else {
    F.chain = 0;
    setState(F, 'pull');
  }
}

/**
 * Dash jolt: the dash starts while the reel is held. Tension jumps by tol.spike;
 * if that reaches the snap point, tol.shock seconds of the snap grace are used up,
 * so a player who reads only the needle is too late. Letting go on the
 * telegraph avoids it entirely; noSnap and the practice line still cap it.
 */
function jolt(F) {
  if (!(F.tol.spike > 0)) return;
  F.T = Math.min(SNAP_AT, F.T + F.tol.spike);
  if (F.T >= SNAP_AT && !F.practice) F.over = Math.max(F.over, F.tol.shock);
  F.joltAt = F.t; F.jolts++;
  F.events.push('jolt');
}

function end(F, result, extra = {}) {
  F.result = result;
  F.hold = false;
  F.end = {
    reason: result, t: F.t, D: Math.max(0, F.D), Dmax: F.Dmax,
    limit: F.Dmax * F.tol.lineOut * F.mods.lineLength, lo: F.tol.lo,
    slack: F.slack, dashHold: F.dashHold, holdRun: F.holdRun,
    rescue: result !== 'caught' && F.D <= RESCUE_AT * F.Dmax,
    jolt: F.t - F.joltAt < 1.2, gimmick: F.gim && F.gim.st === 'act' ? F.gim.id : null, ...extra,
  };
  F.events.push(result);
  return result;
}

/**
 * Advances the fight by dt seconds. Returns null while fighting, otherwise
 * 'caught' | 'snap' | 'slack' | 'line'.
 */
export function update(F, dt) {
  if (F.result) return F.result;
  const m = F.mods = F.buffs ? F.buffs.mods(F) : NO_MODS;
  const f = F.fish;
  F.t += dt;
  const gm = F.gm = F.gim ? stepGim(F, dt, setState) : NO_GIM;
  const hold = gm.invert ? !F.hold : F.hold;
  F.reeling = hold;
  if (!F.gim || F.gim.st === 'idle' || (F.gim.st === 'act' && F.gim.def.rhythm)) F.ft -= dt; // the state timer waits while a gimmick plays
  if (F.fake && !F.twitch && F.ft <= TWITCH) { F.twitch = true; F.events.push('twitch'); }
  if (F.ft <= 0) nextState(F);
  const tired = F.sta <= 0;
  const dive = F.fs === 'dash' && F.move === 'dive';
  const str = f.stats.str * (isEnraged(F) ? 1.2 : 1);
  let pull = (dive ? 0.3 : ({ pull: 1, tell: 0.8, dash: F.beh.dashPull, rest: 0.25 })[F.fs]) * str * (tired ? 0.5 : 1);
  if (F.beh.special === 'zigzag' && F.fs === 'pull') {
    F.swing = Math.sin(F.t * 2.25);
    pull *= 0.85 + 0.9 * Math.pow(Math.max(0, Math.sin(F.t * 4.5)), 6); // short spikes
  } else F.swing *= 0.9;
  if (m.frozen) pull = 0;
  pull *= m.pullMul * gm.pullMul;
  const reelMul = (F.fs === 'rest' ? 1.6 * m.restReel : dive ? 0.6 : F.fs === 'dash' ? 0.25 : 1) * m.reel * gm.reel;
  if (hold) {
    if (gm.holdTarget != null) F.T += (gm.holdTarget - F.T) * Math.min(1, dt * 3); // leap: reeling takes up the slack
    else F.T += (6 + 24 * pull) * dt * m.tensionGain * gm.holdGain;
    if (!gm.holdOff) F.D -= 3.2 * reelMul * dt;
  } else {
    const tgt = gm.relTarget ?? 22 * pull;
    F.T += (tgt - F.T) * Math.min(1, dt * 2.2 * gm.relRate);
    F.D += 1.1 * pull * dt * (F.fs === 'dash' ? F.tol.dashRun : 1);
  }
  if (dive && !m.frozen) F.D += DIVE_SPEED * f.stats.str * (tired ? 0.5 : 1) * m.pullMul * dt;
  if (gm.runOut) F.D += gm.runOut * (m.frozen ? 0 : m.pullMul) * dt;
  const snapAt = gm.snapAt ?? SNAP_AT, grace = gm.grace ?? F.tol.snapGrace;
  const [lo, hi] = F.band = gm.band || [F.tol.lo, F.tol.hi];
  F.capped = false;
  if (m.noSnap || F.practice) {
    const cap = Math.min(PRACTICE_CAP, snapAt - 5);
    if (F.T > cap) { F.T = cap; F.capped = true; }
  }
  F.T = Math.max(0, F.T);
  F.sta = Math.max(0, F.sta - dt * Math.max(0, F.T - STAMINA_BAND) / 35 * m.staminaDrain);
  if (F.T < lo) F.slack += dt * gm.slackMul; else F.slack = Math.max(0, F.slack - dt * 2);
  F.banner = gimBanner(F);
  // diagnostics for the fail screen
  F.holdRun = hold ? F.holdRun + dt : 0;
  if (F.fs === 'dash' || F.fs === 'tell') { if (hold) F.dashHold += dt; } else F.dashHold = 0;
  if (F.T >= snapAt) {
    F.T = snapAt; F.over += dt;
    if (F.over >= grace) return end(F, 'snap', { inDash: F.fs === 'dash' || F.fs === 'tell', snapAt, hi });
  } else F.over = 0;
  if (F.slack > slackLimit(F)) return end(F, 'slack');
  if (F.D >= F.Dmax * F.tol.lineOut * m.lineLength) return end(F, 'line');
  if (F.D <= 0) return end(F, 'caught');
  return null;
}

/** Seconds of slack that lose the fish (base + passive grace). */
export function slackLimit(F) { return SLACK_LOSE + (F.mods || NO_MODS).slackGrace; }
