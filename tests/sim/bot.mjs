// Human-like bot for the real fight engine (src/js/fight.js + src/js/buffs.js).
// Used by tests/sim/balance.mjs and tests/sim/gimmicks.mjs. The bot only sees
// what the screen shows (tension needle or, when the gauge is hidden, the line
// colour / float depth; distance; banner state; boss gimmick banner), and sees
// it `react` seconds late.
//
// Skill levels (starter gear: 갈고리 / 미끼 흔들기 / 드랙 풀기):
//   novice  250 ms reaction, notices 65% of telegraphs, cancels 30% of the noticed ones,
//           pushes the needle to the band edge with ±6 noise, no 갈고리
//   decent  120 ms reaction, notices 92%, cancels 60%, keeps 3 under the band edge
//   expert   60 ms reaction, notices all, cancels 90%, uses 갈고리 in rests
//   decentNoGear  decent perception and timing, never taps gear (gear value check)
//   blind   diagnostic: novice timing, reads only the needle: ignores every telegraph,
//           every gimmick banner and all gear
// Noticing scales with the telegraph's length: the miss chance (1 - notice) is
// for a 0.75 s telegraph and grows/shrinks with (0.75 / length)^2, clamped to
// x0.3..x2 (a 0.6 s tail flick is missed more than a 1.2 s boss banner).
// A noticed gimmick is answered the intended way (GIMMICKS[id].answer); an
// unnoticed one is played by the needle alone (and if the gauge is hidden the
// bot keeps doing what it did). An unnoticed 'decoy' flash reads as a real
// telegraph (the player flinches and lets go).

import { createFight, update } from '../../src/js/fight.js';
import { createLoadout, createBuffEngine } from '../../src/js/buffs.js';
import { kelpBand } from '../../src/js/gimmicks.js';
import { GIMMICKS } from '../../src/js/gimmicks.js';

export const SKILLS = {
  novice: { react: 0.25, notice: 0.65, wiggle: 0.3, hiOff: 0, noise: 6, hyst: 10, guard: 2, dragAt: 92, yank: false, gear: true, timing: 0.12, adapt: 0.45, confuse: 0.18 },
  decent: { react: 0.12, notice: 0.92, wiggle: 0.6, hiOff: -3, noise: 3, hyst: 6, guard: 4, dragAt: 88, yank: true, gear: true, timing: 0.07, adapt: 0.3, confuse: 0.08 },
  expert: { react: 0.06, notice: 1.0, wiggle: 0.9, hiOff: -2, noise: 1, hyst: 4, guard: 5, dragAt: 86, yank: true, gear: true, timing: 0.04, adapt: 0.15, confuse: 0.02 },
  decentNoGear: { react: 0.12, notice: 0.92, wiggle: 0, hiOff: -3, noise: 3, hyst: 6, guard: 4, dragAt: 999, yank: false, gear: false, timing: 0.07, adapt: 0.3, confuse: 0.08 },
  // diagnostic: watches only the needle (novice timing), never reads a telegraph, never taps gear
  blind: { react: 0.25, notice: 0, wiggle: 0, hiOff: 0, noise: 6, hyst: 10, guard: 2, dragAt: 999, yank: false, gear: false, timing: 0.12, adapt: 0.45, confuse: 0 },
  idle: null, // never holds, never taps: used for the "letting go never snaps" check
};

export const DT = 1 / 60;
export const MAX_T = 300;          // a fight longer than this counts as 'timeout'
const STATES = ['pull', 'tell', 'dash', 'rest'];
const SLOT = { yank: 0, wiggle: 1, drag: 2 };
const RING = 64;
const HOT_LINE = 80;               // the renderer draws the line coral above this tension
const REF_TELL = 0.75;             // telegraph length the notice rates are quoted for

/** Chance that a telegraph of `len` seconds is noticed. */
export function noticeChance(sk, len) {
  const k = Math.max(0.3, Math.min(2, (REF_TELL / Math.max(0.1, len)) ** 2));
  return 1 - Math.min(1, (1 - sk.notice) * k);
}

const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / Math.SQRT2; }; // ~N(0,1)

/** What the screen shows this tick (a snapshot; the bot reads one `lag` ticks old). */
function snapshot(F, tellId, gimId) {
  const g = F.gim, act = g && g.st !== 'idle';
  return {
    T: F.T, D: F.D, fs: F.fs, dive: F.move === 'dive', tired: F.sta <= 0,
    tell: F.fs === 'tell' || F.fs === 'dash' ? tellId : 0,
    band: F.band.slice(), lo: F.band[0], hi: F.band[1],
    gim: act ? g.id : null, gst: act ? g.st : null, gt: act ? g.t : 0, gimId: act ? gimId : 0, gwarn: act ? g.def.warn : 0, glen: act ? g.len : 0,
    hidden: !!(act && g.st === 'act' && g.def.hideGauge),
  };
}

/**
 * Plays one fight. Returns { result, t, log, end, tol, gims } where log is the list
 * of state changes [{s, t, chain}] (for the acceptance checks) and gims the
 * gimmick events [{e, t, id}].
 */
export function playFight(fish, zone, skillName, opts = {}) {
  const sk = SKILLS[skillName];
  const B = createBuffEngine(createLoadout(), { cdMul: opts.cdMul ?? 1 });
  const F = createFight(fish, B, { zone, practice: !!opts.practice });
  const log = [], gims = [];
  let lastNoticed = null; // was the telegraph before the latest jolt noticed (diagnostics)
  const drain = () => {
    for (const e of F.events) {
      if (STATES.includes(e)) log.push({ s: e, t: F.t, chain: F.chain, ft: F.ft, dive: F.move === 'dive' });
      else if (e.startsWith('gim-') || e === 'jolt') gims.push({ e, t: F.t, id: F.gim ? F.gim.id : null, st: F.gim ? F.gim.st : null, noticed: lastNoticed });
    }
    F.events.length = 0;
  };
  drain();
  const ring = new Array(RING);
  const lag = sk ? Math.max(0, Math.round(sk.react / DT)) : 0;
  let tick = 0, tellId = 0, gimId = 0, lastFs = F.fs, lastGim = 'idle', holding = false, noiseAt = -1, noise = 0, tellLen = 1;
  const tellRoll = new Map(), gimRoll = new Map();
  let seenDecoy = false; // after the first lantern flash, real tells and decoys can be confused
  while (!F.result && F.t < MAX_T) {
    if (F.fs === 'tell' && lastFs !== 'tell') { tellId++; tellLen = F.ft; }
    lastFs = F.fs;
    const gst = F.gim ? F.gim.st : 'idle';
    if (gst === 'warn' && lastGim !== 'warn') gimId++;
    lastGim = gst;
    ring[tick % RING] = snapshot(F, tellId, gimId);
    if (sk) {
      const p = ring[(tick - Math.min(lag, tick)) % RING];
      if (F.t >= noiseAt) { noise = (Math.random() * 2 - 1) * sk.noise; noiseAt = F.t + 0.5; }
      let roll = null, groll = null;
      if (p.tell) {
        roll = tellRoll.get(p.tell);
        if (!roll) {
          roll = { noticed: Math.random() < noticeChance(sk, tellLen), cancel: Math.random() < sk.wiggle };
          if (roll.noticed && seenDecoy && Math.random() < sk.confuse) roll.noticed = false; // "just the lantern again"
          tellRoll.set(p.tell, roll);
        }
      }
      if (p.gimId) {
        groll = gimRoll.get(p.gimId);
        if (!groll) {
          groll = { noticed: Math.random() < noticeChance(sk, p.gwarn), used: false, err: gauss() * sk.timing, err2: gauss() * sk.timing };
          if (p.gim === 'decoy') { if (seenDecoy && groll.noticed && Math.random() < sk.confuse) groll.noticed = false; seenDecoy = true; }
          gimRoll.set(p.gimId, groll);
        }
      }
      if (roll) lastNoticed = roll.noticed;
      const g = groll && groll.noticed ? p.gim : null;          // the gimmick the bot understood
      const flinch = groll && !groll.noticed && p.gim === 'decoy' && sk.notice > 0; // misread flash
      const lo = g ? p.lo : F.tol.lo, hi = g ? p.hi : F.tol.hi;
      const U = hi + sk.hiOff + noise;
      const letGo = (roll && roll.noticed && !p.dive) || flinch;
      let want;
      if (p.hidden && !g) {                                       // gauge hidden and not understood:
        want = holding;                                           // keep going, but the creak (>= 85)
        if (sk.notice > 0 && p.T >= 85) want = false;             // and the slack ring still tell a
        if (sk.notice > 0 && p.T < lo) want = true;               // player who is not reading the needle
      } else {
        // what the bot reads as "tension": the needle, or the line colour / float when hidden
        const T = !p.hidden ? p.T : g === 'ink' ? (p.T > 72 ? 90 : p.T < 40 ? 0 : (holding ? U - 1 : U - sk.hyst + 1)) : (p.T > HOT_LINE ? 99 : 0);
        if (letGo) want = false;                                  // "손을 떼세요"
        else want = holding ? T < U : T < U - sk.hyst;
        if (T < lo + sk.guard && !(roll && roll.noticed && !p.dive && p.fs === 'dash')) want = true;
        if (g && p.gst === 'act') {
          const ans = GIMMICKS[g].answer;
          // leap: the arc shows the landing; aim to let go 0.18 s before the splash (anticipated, so
          // no reaction lag, only timing error). Read from the live state: the arc is extrapolated.
          if (ans === 'hold') want = T < 95 && !(g === 'leap' && F.gim.t > F.gim.len - 0.18 + groll.err);
          else if (ans === 'release') {
            // ram: brace (let go) through each impact, read the line colour in between
            const gap = GIMMICKS.ram.params.gap, k = Math.round(F.gim.t / gap) || 1, at = k * gap; // the next charge is visible
            const nearHit = k < GIMMICKS.ram.params.hits && F.gim.t > at - 0.12 + groll.err2 && F.gim.t < at + 0.3;
            want = g === 'ram' ? (p.gt > 0.3 && !nearHit && T < HOT_LINE) : false;
          }
        }
        if (g === 'freeze' && p.gst === 'warn' && p.gt > p.gwarn - 0.4) want = false;           // let go before it freezes
        if (g === 'freeze' && p.gst === 'act' && F.gim.t < F.gim.len - 0.1 + groll.err2) want = false; // until the frost cracks
        if (g === 'ram' && p.gst === 'warn' && p.gt > p.gwarn - 0.35) want = false;               // brace for the hit
        if (g === 'kelp' && p.gst === 'warn' && p.T > kelpBand(F.tol)[1] - 4) want = false;  // get under the coming band
      }
      if (g === 'hypno' && p.gst === 'act' && p.gt > sk.adapt) want = !want; // answer the inversion (after adapting)
      holding = want;
      F.hold = holding;
      // gear taps
      if (sk.gear) {
        if (roll && roll.noticed && roll.cancel && p.fs === 'tell' && B.use(SLOT.wiggle, F)) { roll.cancel = false; drain(); }
        if (g === 'blackhole' && !groll.used && B.use(SLOT.wiggle, F)) { groll.used = true; drain(); }
        if (!p.hidden && p.T >= sk.dragAt && B.use(SLOT.drag, F)) drain();
        if (sk.yank && (p.fs === 'rest' || p.tired || (g === 'blackhole' && p.gst === 'act')) && p.T < 45 && p.D > 2 && B.use(SLOT.yank, F)) drain();
      }
    } else F.hold = false;
    update(F, DT);
    drain();
    tick++;
  }
  return { result: F.result || 'timeout', t: F.t, log, gims, end: F.end, tol: F.tol };
}

/**
 * Checks the research acceptance rules on one fight's state log.
 * Returns a list of violation strings (empty = fine).
 */
export function checkLog(fish, zoneId, fight) {
  const v = [], L = fight.log, tol = fight.tol, eps = DT * 1.5;
  let streak = 0;
  for (let i = 0; i < L.length; i++) {
    const e = L[i], prev = L[i - 1], next = L[i + 1];
    if (e.s === 'pull' || e.s === 'rest') streak = 0;
    if (e.s === 'dash') {
      streak++;
      if (!prev || prev.s !== 'tell') v.push(`untelegraphed dash at ${e.t.toFixed(2)}s (prev ${prev ? prev.s : 'none'})`);
      else {
        const want = prev.chain > 0 ? 0.6 : tol.tell;
        if (e.t - prev.t < want - eps) v.push(`telegraph ${(e.t - prev.t).toFixed(2)}s < ${want}s at ${prev.t.toFixed(2)}s`);
      }
      if (streak > (fish.boss ? 2 : 1)) v.push(`${streak} dashes in a row at ${e.t.toFixed(2)}s`);
      if (zoneId <= 3 && next) {
        const chained = fish.boss && next.s === 'tell' && next.chain > 0;
        if (!chained && next.s !== 'rest') v.push(`zone ${zoneId}: dash -> ${next.s} without rest at ${next.t.toFixed(2)}s`);
        if (next.s === 'rest') {
          const after = L[i + 2];
          const len = (after ? after.t : fight.t) - next.t;
          if (after && len < 1.2 - eps) v.push(`zone ${zoneId}: rest after dash only ${len.toFixed(2)}s at ${next.t.toFixed(2)}s`);
        }
      }
    }
  }
  // gimmicks: every act comes after its own telegraph of >= 1 s, and is followed by a rest/tell
  const G = fight.gims || [];
  for (let i = 0; i < G.length; i++) {
    if (G[i].e !== 'gim-act') continue;
    const w = G.slice(0, i).reverse().find(x => x.e === 'gim-warn' || x.e === 'gim-end' || x.e === 'gim-act');
    if (!w || w.e !== 'gim-warn') v.push(`gimmick ${G[i].id} acted without a telegraph at ${G[i].t.toFixed(2)}s`);
    else if (G[i].t - w.t < 1.0 - eps) v.push(`gimmick ${G[i].id} telegraph ${(G[i].t - w.t).toFixed(2)}s < 1s`);
  }
  return v;
}
