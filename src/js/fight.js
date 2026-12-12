// Fight state machine. The reel/tension formulas in update() are the
// prototype's, unchanged; zones, Behavior and buffs only change tolerances
// (band, snap grace, telegraph length) and plug in multipliers that default to 1.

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
  return {
    lo, hi, tell,
    snapGrace: num(z.snapGrace, zid <= 3 ? 0.5 : 0.25),
    restAfterDash: zid <= 3 ? 1.2 : 0, // zones 1-3: every dash is followed by a rest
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
    result: null, end: null, events: [], mods: NO_MODS,
  };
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
    else setState(F, 'dash');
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

function end(F, result, extra = {}) {
  F.result = result;
  F.hold = false;
  F.end = {
    reason: result, t: F.t, D: Math.max(0, F.D), Dmax: F.Dmax,
    limit: F.Dmax * LINE_OUT * F.mods.lineLength, lo: F.tol.lo,
    slack: F.slack, dashHold: F.dashHold, holdRun: F.holdRun,
    rescue: result !== 'caught' && F.D <= RESCUE_AT * F.Dmax, ...extra,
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
  F.t += dt; F.ft -= dt;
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
  pull *= m.pullMul;
  const reelMul = (F.fs === 'rest' ? 1.6 * m.restReel : dive ? 0.6 : F.fs === 'dash' ? 0.25 : 1) * m.reel;
  if (F.hold) { F.T += (6 + 24 * pull) * dt * m.tensionGain; F.D -= 3.2 * reelMul * dt; }
  else { const tgt = 22 * pull; F.T += (tgt - F.T) * Math.min(1, dt * 2.2); F.D += 1.1 * pull * dt * (F.fs === 'dash' ? 2.2 : 1); }
  if (dive && !m.frozen) F.D += DIVE_SPEED * f.stats.str * (tired ? 0.5 : 1) * m.pullMul * dt;
  F.capped = false;
  if (m.noSnap || F.practice) {
    if (F.T > PRACTICE_CAP) { F.T = PRACTICE_CAP; F.capped = true; }
  }
  F.T = Math.max(0, F.T);
  F.sta = Math.max(0, F.sta - dt * Math.max(0, F.T - STAMINA_BAND) / 35 * m.staminaDrain);
  if (F.T < F.tol.lo) F.slack += dt; else F.slack = Math.max(0, F.slack - dt * 2);
  // diagnostics for the fail screen
  F.holdRun = F.hold ? F.holdRun + dt : 0;
  if (F.fs === 'dash' || F.fs === 'tell') { if (F.hold) F.dashHold += dt; } else F.dashHold = 0;
  if (F.T >= SNAP_AT) {
    F.T = SNAP_AT; F.over += dt;
    if (F.over >= F.tol.snapGrace) return end(F, 'snap', { inDash: F.fs === 'dash' || F.fs === 'tell' });
  } else F.over = 0;
  if (F.slack > slackLimit(F)) return end(F, 'slack');
  if (F.D >= F.Dmax * LINE_OUT * m.lineLength) return end(F, 'line');
  if (F.D <= 0) return end(F, 'caught');
  return null;
}

/** Seconds of slack that lose the fish (base + passive grace). */
export function slackLimit(F) { return SLACK_LOSE + (F.mods || NO_MODS).slackGrace; }
