// Buff engine: implements every effect kind in EFFECTS (schema.js).
// Loadout = 3 active slots (tapped, with cooldowns) + 2 passive slots.

import { EFFECTS } from '../data/schema.js';
import { setState, NO_MODS } from './fight.js';
import { cancelGim } from './gimmicks.js';

export const ACTIVE_SLOTS = 3;
export const PASSIVE_SLOTS = 2;

export const ACTIVE_KINDS = ['pullIn', 'tensionDrop', 'reelBoost', 'noSnap', 'freeze', 'cancelDash', 'staminaHit', 'slow'];
export const PASSIVE_KINDS = ['slackGrace', 'tensionGain', 'restReel', 'dashWarn', 'staminaDrain', 'lineLength', 'luck'];

/** Gear every run starts with (the prototype's three base tools). */
export const STARTER_ACTIVES = Object.freeze([
  { id: 'yank', name: '갈고리', desc: '거리 −4m · 텐션 +20', type: 'active', cd: 8, starter: true,
    effects: [{ kind: 'pullIn', m: 4, tension: 20 }] },
  { id: 'wiggle', name: '미끼 흔들기', desc: '돌진 취소', type: 'active', cd: 12, starter: true,
    effects: [{ kind: 'cancelDash', rest: 2 }] },
  { id: 'drag', name: '드랙 풀기', desc: '텐션 −30', type: 'active', cd: 10, starter: true,
    effects: [{ kind: 'tensionDrop', amount: 30 }] },
]);

const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Effects of a buff that the engine can apply for its type; unknown kinds are skipped. */
export function effectsOf(buff) {
  if (!buff || !Array.isArray(buff.effects)) return [];
  const allowed = buff.type === 'passive' ? PASSIVE_KINDS : ACTIVE_KINDS;
  return buff.effects.filter(e => e && Object.hasOwn(EFFECTS, e.kind) && allowed.includes(e.kind));
}

export function createLoadout() {
  return { active: STARTER_ACTIVES.slice(), passive: new Array(PASSIVE_SLOTS).fill(null) };
}

/** Puts buff into slot `i` of the matching slot group. Returns false on a mismatch. */
export function equipBuff(loadout, buff, i) {
  const group = buff && buff.type === 'passive' ? loadout.passive : buff && buff.type === 'active' ? loadout.active : null;
  if (!group || !(i >= 0 && i < group.length)) return false;
  group[i] = buff;
  return true;
}

export function isEquipped(loadout, buff) {
  return [...loadout.active, ...loadout.passive].some(b => b && b.id === buff.id);
}

/**
 * Combined passive values. Multipliers multiply, seconds and chances add.
 * Clamped so stacked passives cannot break the fight.
 */
export function passiveMods(loadout) {
  const p = { slackGrace: 0, tensionGain: 1, restReel: 1, dashWarn: 0, staminaDrain: 1, lineLength: 1, luck: 0 };
  for (const b of loadout.passive) {
    for (const e of effectsOf(b)) {
      switch (e.kind) {
        case 'slackGrace': p.slackGrace += n(e.sec, 0); break;
        case 'tensionGain': p.tensionGain *= n(e.mul, 1); break;
        case 'restReel': p.restReel *= n(e.mul, 1); break;
        case 'dashWarn': p.dashWarn += n(e.sec, 0); break;
        case 'staminaDrain': p.staminaDrain *= n(e.mul, 1); break;
        case 'lineLength': p.lineLength *= n(e.mul, 1); break;
        case 'luck': p.luck += n(e.pct, 0); break;
      }
    }
  }
  p.slackGrace = clamp(p.slackGrace, 0, 5);
  p.tensionGain = clamp(p.tensionGain, 0.4, 2);
  p.restReel = clamp(p.restReel, 0.5, 3);
  p.dashWarn = clamp(p.dashWarn, 0, 1.5);
  p.staminaDrain = clamp(p.staminaDrain, 0.5, 3);
  p.lineLength = clamp(p.lineLength, 0.5, 3);
  p.luck = clamp(p.luck, 0, 0.6);
  return p;
}

/** Every buff that can appear: starters plus each fish's buff, by id. */
export function buffIndex(fish) {
  const m = new Map(STARTER_ACTIVES.map(b => [b.id, b]));
  for (const f of fish) if (f.buff && f.buff.id && !m.has(f.buff.id)) m.set(f.buff.id, f.buff);
  return m;
}

/**
 * Per-fight engine. Pass it to createFight(fish, engine); the fight calls
 * engine.mods(F) every tick. The UI calls use(i, F) and cooldown(i, F.t).
 * opts.cdMul scales cooldowns (zone collection bonus: 0.9).
 */
export function createBuffEngine(loadout, opts = {}) {
  const P = passiveMods(loadout);
  const cdMul = clamp(n(opts.cdMul, 1), 0.5, 1.5);
  const cdOf = b => clamp(n(b.cd, 10), 0, 60) * cdMul;
  const ready = new Array(ACTIVE_SLOTS).fill(0);
  const timed = { reelBoost: null, noSnap: 0, freeze: 0, slow: null };

  function mods(F) {
    const t = F.t;
    return {
      reel: timed.reelBoost && t < timed.reelBoost.until ? timed.reelBoost.mul : 1,
      restReel: P.restReel,
      tensionGain: P.tensionGain,
      pullMul: timed.slow && t < timed.slow.until ? timed.slow.mul : 1,
      frozen: t < timed.freeze,
      noSnap: t < timed.noSnap,
      slackGrace: P.slackGrace,
      dashWarn: P.dashWarn,
      staminaDrain: P.staminaDrain,
      lineLength: P.lineLength,
    };
  }

  function apply(e, F) {
    const t = F.t;
    switch (e.kind) {
      case 'pullIn': F.D = Math.max(0, F.D - n(e.m, 0)); F.T += n(e.tension, 0); break;
      case 'tensionDrop': F.T = Math.max(0, F.T - n(e.amount, 0)); break;
      case 'reelBoost': timed.reelBoost = { until: t + n(e.dur, 0), mul: Math.max(1, n(e.mul, 1)) }; break;
      case 'noSnap': timed.noSnap = Math.max(timed.noSnap, t + n(e.dur, 0)); break;
      case 'freeze': {
        const d = n(e.dur, 0);
        timed.freeze = Math.max(timed.freeze, t + d);
        if (d > 0) setState(F, 'rest', d);
        break;
      }
      case 'cancelDash':
        // prototype 'wiggle': stops a telegraph or dash (or a cancellable boss gimmick,
        // e.g. 별삼킴's black hole); otherwise eases tension a little
        if (cancelGim(F, setState)) break;
        if (F.fs === 'tell' || F.fs === 'dash') {
          // never shorter than the zone's guaranteed post-dash rest (zones 1-3: 1.2 s)
          F.chain = 0; setState(F, 'rest', Math.max(n(e.rest, 2), (F.tol && F.tol.restAfterDash) || 0));
        }
        else F.T = Math.max(0, F.T - 8);
        break;
      case 'staminaHit': F.sta = Math.max(0, F.sta - clamp(n(e.pct, 0), 0, 1) * F.staMax); break;
      case 'slow': timed.slow = { until: t + n(e.dur, 0), mul: clamp(n(e.mul, 1), 0, 1) }; break;
    }
  }

  return {
    loadout,
    passive: P,
    cdMul,
    mods,
    /** 0 = ready, 1 = just used. */
    cooldown(i, t) {
      const b = loadout.active[i];
      if (!b || !b.cd) return 0;
      return clamp((ready[i] - t) / cdOf(b), 0, 1);
    },
    /** Uses active slot i during a fight. Returns true if it fired. */
    use(i, F) {
      const b = loadout.active[i];
      if (!b || !F || F.result || F.t < ready[i]) return false;
      for (const e of effectsOf(b)) apply(e, F);
      ready[i] = F.t + cdOf(b);
      return true;
    },
    /** Remaining seconds of timed effects, for HUD hints. */
    timers(t) {
      return {
        reelBoost: timed.reelBoost ? Math.max(0, timed.reelBoost.until - t) : 0,
        noSnap: Math.max(0, timed.noSnap - t),
        freeze: Math.max(0, timed.freeze - t),
        slow: timed.slow ? Math.max(0, timed.slow.until - t) : 0,
      };
    },
  };
}

export { NO_MODS };
