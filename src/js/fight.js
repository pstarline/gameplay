// Fight state machine. The formulas in update() are the prototype's, unchanged;
// buffs and Behavior only plug in through multipliers that default to 1 / 0.

const rnd = (a, b) => a + Math.random() * (b - a);

export const SLACK_BAND = 15;   // tension below this counts as slack
export const SNAP_AT = 100;     // tension at which the line breaks
export const SLACK_LOSE = 2.5;  // seconds of slack before the fish escapes
export const LINE_OUT = 1.5;    // fish escapes at D >= Dmax * LINE_OUT
export const ENRAGE_AT = 0.3;   // stamina fraction below which 'enrage' kicks in

/** Modifiers when no buff engine is attached. buffs.js returns the same shape. */
export const NO_MODS = Object.freeze({
  reel: 1, restReel: 1, tensionGain: 1, pullMul: 1, frozen: false, noSnap: false,
  slackGrace: 0, dashWarn: 0, staminaDrain: 1, lineLength: 1,
});

/** Fills Behavior defaults from schema.js. */
export function behaviorOf(fish) {
  const b = fish.behavior || {};
  return {
    tell: num(b.tell, 0.9),
    dashPull: num(b.dashPull, 2.8),
    rest: num(b.rest, 1),
    special: ['double', 'feint', 'enrage'].includes(b.special) ? b.special : 'none',
  };
}

function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

/**
 * Starts a fight. `buffs` is an object with mods(F) (see buffs.js) or null.
 * F.events collects state changes ('tell','dash','rest','pull') for the caller
 * (vibration, sound); the caller empties it.
 */
export function createFight(fish, buffs = null) {
  const s = fish.stats;
  const F = {
    fish, beh: behaviorOf(fish), buffs,
    D: s.dist, Dmax: s.dist, T: 35, sta: s.sta, staMax: s.sta,
    fs: 'pull', ft: 2, slack: 0, t: 0, hold: false,
    result: null, chain: 0, events: [], mods: NO_MODS,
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
  const tired = F.sta <= 0;
  const m = F.mods || NO_MODS;
  F.ft = dur ?? ({
    pull: rnd(2, 3.5),
    tell: (F.chain > 0 ? 0.5 : F.beh.tell) + m.dashWarn,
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
    setState(F, F.sta > 0 && Math.random() < dash ? 'tell' : 'rest');
  } else if (F.fs === 'tell') {
    // feint: some telegraphs end in a rest instead of a dash
    if (sp === 'feint' && F.chain === 0 && Math.random() < 0.35) setState(F, 'rest');
    else setState(F, 'dash');
  } else if (F.fs === 'dash' && sp === 'double' && F.chain === 0 && F.sta > 0) {
    // double: a second, shorter-telegraphed dash right after the first
    F.chain = 1;
    setState(F, 'tell');
  } else {
    F.chain = 0;
    setState(F, 'pull');
  }
}

function end(F, result) {
  F.result = result;
  F.hold = false;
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
  F.t += dt; F.ft -= dt; if (F.ft <= 0) nextState(F);
  const tired = F.sta <= 0;
  const str = f.stats.str * (isEnraged(F) ? 1.2 : 1);
  let pull = ({ pull: 1, tell: 0.8, dash: F.beh.dashPull, rest: 0.25 })[F.fs] * str * (tired ? 0.5 : 1);
  if (m.frozen) pull = 0;
  pull *= m.pullMul;
  const reelMul = (F.fs === 'rest' ? 1.6 * m.restReel : F.fs === 'dash' ? 0.25 : 1) * m.reel;
  if (F.hold) { F.T += (6 + 24 * pull) * dt * m.tensionGain; F.D -= 3.2 * reelMul * dt; }
  else { const tgt = 22 * pull; F.T += (tgt - F.T) * Math.min(1, dt * 2.2); F.D += 1.1 * pull * dt * (F.fs === 'dash' ? 2.2 : 1); }
  if (m.noSnap) F.T = Math.min(F.T, 95);
  F.T = Math.max(0, F.T);
  F.sta = Math.max(0, F.sta - dt * Math.max(0, F.T - SLACK_BAND) / 35 * m.staminaDrain);
  if (F.T < SLACK_BAND) F.slack += dt; else F.slack = Math.max(0, F.slack - dt * 2);
  if (F.T >= SNAP_AT) return end(F, 'snap');
  if (F.slack > SLACK_LOSE + m.slackGrace) return end(F, 'slack');
  if (F.D >= F.Dmax * LINE_OUT * m.lineLength) return end(F, 'line');
  if (F.D <= 0) return end(F, 'caught');
  return null;
}

/** Slack seconds left before the fish escapes (for the HUD warning). */
export function slackLimit(F) { return SLACK_LOSE + (F.mods || NO_MODS).slackGrace; }
