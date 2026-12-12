// Human-like bot for the real fight engine (src/js/fight.js + src/js/buffs.js).
// Used by tests/sim/balance.mjs. The bot only sees what the HUD shows (tension
// needle, distance, banner state), and sees it `react` seconds late.
//
// Skill levels (starter gear only: 갈고리 / 미끼 흔들기 / 드랙 풀기):
//   novice  250 ms reaction, notices 65% of telegraphs, cancels 30% of the noticed ones,
//           pushes the needle to the band edge with ±6 noise, no 갈고리
//   blind   diagnostic: novice timing, ignores every telegraph and all gear
//   decent  120 ms reaction, notices 92%, cancels 60%, keeps 3 under the band edge
//   expert   60 ms reaction, notices all, cancels 90%, uses 갈고리 in rests

import { createFight, update } from '../../src/js/fight.js';
import { createLoadout, createBuffEngine } from '../../src/js/buffs.js';

export const SKILLS = {
  novice: { react: 0.25, notice: 0.65, wiggle: 0.3, hiOff: 0, noise: 6, hyst: 10, guard: 2, dragAt: 92, yank: false },
  decent: { react: 0.12, notice: 0.92, wiggle: 0.6, hiOff: -3, noise: 3, hyst: 6, guard: 4, dragAt: 88, yank: true },
  expert: { react: 0.06, notice: 1.0, wiggle: 0.9, hiOff: -2, noise: 1, hyst: 4, guard: 5, dragAt: 86, yank: true },
  // diagnostic: watches only the needle (novice timing), never reads a telegraph, never taps gear
  blind: { react: 0.25, notice: 0, wiggle: 0, hiOff: 0, noise: 6, hyst: 10, guard: 2, dragAt: 999, yank: false },
  idle: null, // never holds, never taps: used for the "letting go never snaps" check
};

export const DT = 1 / 60;
export const MAX_T = 300;          // a fight longer than this counts as 'timeout'
const STATES = ['pull', 'tell', 'dash', 'rest'];
const SLOT = { yank: 0, wiggle: 1, drag: 2 };
const RING = 64;

/**
 * Plays one fight. Returns { result, t, log, minTell } where log is the list of
 * state changes [{s, t, chain}] (for the acceptance checks).
 */
export function playFight(fish, zone, skillName, opts = {}) {
  const sk = SKILLS[skillName];
  const B = createBuffEngine(createLoadout(), { cdMul: opts.cdMul ?? 1 });
  const F = createFight(fish, B, { zone });
  const log = [];
  const drain = () => {
    for (const e of F.events) if (STATES.includes(e)) log.push({ s: e, t: F.t, chain: F.chain, ft: F.ft, dive: F.move === 'dive' });
    F.events.length = 0;
  };
  drain();
  // perception ring buffer (what the player saw `lag` ticks ago)
  const rT = new Float32Array(RING), rD = new Float32Array(RING), rS = new Int8Array(RING);
  const rDive = new Uint8Array(RING), rTired = new Uint8Array(RING), rTell = new Int32Array(RING);
  const lag = sk ? Math.max(0, Math.round(sk.react / DT)) : 0;
  let tick = 0, tellId = 0, lastFs = F.fs, holding = false, noiseAt = -1, noise = 0;
  const tellRoll = new Map(); // tellId -> {noticed, cancel}
  while (!F.result && F.t < MAX_T) {
    if (F.fs === 'tell' && lastFs !== 'tell') tellId++;
    lastFs = F.fs;
    const w = tick % RING;
    rT[w] = F.T; rD[w] = F.D; rS[w] = STATES.indexOf(F.fs); rDive[w] = F.move === 'dive' ? 1 : 0;
    rTired[w] = F.sta <= 0 ? 1 : 0; rTell[w] = F.fs === 'tell' || F.fs === 'dash' ? tellId : 0;
    if (sk) {
      const r = (tick - Math.min(lag, tick)) % RING;
      const p = { T: rT[r], D: rD[r], fs: STATES[rS[r]], dive: !!rDive[r], tired: !!rTired[r], tell: rTell[r] };
      if (F.t >= noiseAt) { noise = (Math.random() * 2 - 1) * sk.noise; noiseAt = F.t + 0.5; }
      let roll = null;
      if (p.tell) {
        roll = tellRoll.get(p.tell);
        if (!roll) { roll = { noticed: Math.random() < sk.notice, cancel: Math.random() < sk.wiggle }; tellRoll.set(p.tell, roll); }
      }
      const U = F.tol.hi + sk.hiOff + noise;
      let want;
      if (roll && roll.noticed && !p.dive) want = false; // "손을 떼세요"
      else want = holding ? p.T < U : p.T < U - sk.hyst;
      if (p.T < F.tol.lo + sk.guard && !(roll && roll.noticed && !p.dive && p.fs === 'dash')) want = true;
      holding = want;
      F.hold = holding;
      // gear taps
      if (roll && roll.noticed && roll.cancel && p.fs === 'tell' && B.use(SLOT.wiggle, F)) { roll.cancel = false; drain(); }
      if (p.T >= sk.dragAt && B.use(SLOT.drag, F)) drain();
      if (sk.yank && (p.fs === 'rest' || p.tired) && p.T < 45 && p.D > 2 && B.use(SLOT.yank, F)) drain();
    } else F.hold = false;
    update(F, DT);
    drain();
    tick++;
  }
  return { result: F.result || 'timeout', t: F.t, log, end: F.end, tol: F.tol };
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
  return v;
}
