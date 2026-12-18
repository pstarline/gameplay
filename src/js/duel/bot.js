// Duel bots (GDD §7): an `input`-compatible object for mode 'sim'. The engine calls bot.tick(dt, game)
// before poll(), so the bot sees state, "draws" for a realistic time (focus slows the world while it
// draws) and releases gestures. Models: draw time per shape, perception miss, reaction time, timing
// error, wrong-rune rate, feint bite, quality spread, ink reserve, late-interrupt greed, beat timing.
import { TIMING, ROLE_OF } from '../contract.js';
import { makeRng } from './util.js';

export const PROFILES = {
  novice: { draw: 1.0, react: 0.6, miss: 0.25, timing: 0.16, wrong: 0.14, feintBite: 0.85,
    quality: [0.15, 0.5, 0.25, 0.1], late: 0, reserve: 0, beat: 0.1, greed: 0.6, small: 0.2, echo: 0.1, advanced: 0.35,
    pickNoise: 6, mirror: [1.35, 0.15, 0.08] },
  decent: { draw: 0.78, react: 0.42, miss: 0.1, timing: 0.085, wrong: 0.06, feintBite: 0.5,
    quality: [0.3, 0.55, 0.12, 0.03], late: 0.3, reserve: 10, beat: 0.4, greed: 0.2, small: 0.5, echo: 0.6, advanced: 0.8,
    pickNoise: 3, mirror: [1.25, 0.08, 0.04] },
  expert: { draw: 0.58, react: 0.28, miss: 0.03, timing: 0.05, wrong: 0.02, feintBite: 0.2,
    quality: [0.55, 0.4, 0.04, 0.01], late: 0.7, reserve: 14, beat: 0.7, greed: 0.05, small: 0.8, echo: 0.7, advanced: 1,
    pickNoise: 1.5, mirror: [1.1, 0.03, 0.01] },
};

/** Relative drawing effort per shape. */
const EFFORT = { flick: 0.35, line: 0.6, vee: 0.75, circle: 0.85, zig: 1.05, spear: 1.1, spiral: 1.2, star: 1.3 }; // flick = one quick upward throw
const AIM = 0.15;         // aimed ward/reflect age at impact (inside parry 0.4 / perfect 0.35)
const SHAPE_OF = Object.fromEntries(Object.entries(ROLE_OF).map(([s, r]) => [r, s]));

export function createBot(profile = 'decent', opts = {}) {
  const P = typeof profile === 'object' ? profile : PROFILES[profile];
  if (!P) throw new TypeError('createBot: unknown profile ' + profile);
  const rng = makeRng(opts.seed ?? 7);
  const queue = [];
  let now = 0, plan = null, lead = null, greedy = false, roll = 0.5, lateRoll = 0.5, threatD = 0.5, seenIntent = null, seen = { ok: false, at: 0, feint: false }, lastGame = null;

  const bot = {
    drawing: false, stroke: null, preview: null, last: null, profile: P,
    poll() { const q = queue.slice(); queue.length = 0; return q; },
    setAllowed() {}, setMirror() {}, setBlocked() {}, setEnabled() {}, destroy() {},
    tick(dt, game) {
      now += dt; lastGame = game;
      const st = game.state;
      if (st.over) { bot.drawing = false; plan = null; return; }
      if (st.pendingReward) { game.chooseReward(pickReward(st.pendingReward)); return; }
      if (plan) { advancePlan(game, dt); return; }
      decide(game);
    },
  };

  /** Reward pick like a sensible player: new rune (spear > zig > spiral), heal when low, best relic, upgrade. */
  function pickReward(list) {
    const st = lastGame && lastGame.state, p = st && st.player;
    const RANK = { common: 0, rare: 1, epic: 2 };
    let best = 0, bestScore = -1;
    list.forEach((c, i) => {
      let sc = 1;
      if (c.kind === 'rune') sc = { spear: 10, zig: 8, spiral: 3 }[c.target] || 5;
      else if (c.kind === 'heal' && c.stat !== 'maxHp') sc = p && p.hp < p.maxHp * 0.5 ? 9 : p && p.hp < p.maxHp * 0.75 ? 4.5 : 1;
      else if (c.kind === 'relic') sc = 4 + 1.5 * (RANK[c.rarity] || 0);
      else if (c.kind === 'upgrade') sc = c.target === 'flick' || c.target === 'circle' ? 4.2 : 3;
      else if (c.stat === 'maxHp') sc = 3.5;
      sc += rng.next() * P.pickNoise;
      if (sc > bestScore) { bestScore = sc; best = i; }
    });
    return best;
  }

  /** Boss handicaps: mirrored pad and ink smears make drawing slower and sloppier. */
  function handicap() {
    const st = lastGame && lastGame.state;
    if (!st) return { slow: 1, fizzle: 0, wrong: 0 };
    if (st.twist === 'mirror') return { slow: P.mirror[0], fizzle: P.mirror[1], wrong: P.mirror[2] };
    if (st.smears && st.smears.length) return { slow: 1.15, fizzle: 0.08, wrong: 0 };
    return { slow: 1, fizzle: 0, wrong: 0 };
  }

  function drawTime(shape) {
    return Math.min(2, Math.max(0.35, P.draw * EFFORT[shape] * handicap().slow * (1 + 0.15 * rng.gauss())));
  }

  /** Sim seconds that pass while drawing for d real seconds. */
  function simDuring(st, d) {
    const f = st.player.focus;
    return f >= d ? d * TIMING.focusScale : f * TIMING.focusScale + (d - f);
  }

  function gesture(shape) {
    const r = rng.next(), q = P.quality, h = handicap();
    if (h.fizzle && rng.chance(h.fizzle)) return { points: [], center: { x: 108, y: 314 }, size: 80, duration: 0, mirrored: false, shape: null, quality: null, score: 0.3, reason: '모양이 애매해요' };
    const small = rng.chance(P.small);
    const size = small ? 50 + rng.next() * 18 : 80 + rng.next() * 50;
    const base = { points: [], center: { x: 108, y: 314 }, size, duration: 0, mirrored: false };
    if (r < q[0]) return { ...base, shape, quality: 'perfect', score: 0.95, reason: null };
    if (r < q[0] + q[1]) return { ...base, shape, quality: 'good', score: 0.8, reason: null };
    if (r < q[0] + q[1] + q[2]) return { ...base, shape, quality: 'faint', score: 0.6, reason: null };
    return { ...base, shape: null, quality: null, score: 0.3, reason: '모양이 애매해요' };
  }

  function start(game, shape, opts2 = {}) {
    const known = game.state.shapes;
    let s = shape;
    if (opts2.answer && rng.chance(P.wrong + handicap().wrong)) {
      const others = known.filter((k) => k !== shape && k !== 'star');
      s = others[Math.floor(rng.next() * others.length)] || shape;
    }
    const d = opts2.d && s === shape ? opts2.d : drawTime(s);
    lead = null;
    plan = { shape: s, d, t: 0, releaseLeft: opts2.releaseLeft ?? null, beat: !!opts2.beat };
    bot.drawing = true;
  }

  function release(game) {
    const g = gesture(plan.shape);
    g.duration = plan.t;
    queue.push({ type: 'cast', g });
    bot.last = { g, t: now };
    bot.drawing = false;
    const wasAttack = plan.shape === 'flick';
    roll = rng.next();
    plan = null;
    const R = game._G.rule;
    if (wasAttack && R.echo !== undefined && rng.chance(P.echo)) {
      const st = game.state, p = st.player;
      if (!st.enemy.intent && !st.missiles.length && p.ink > 3 * game._G.spell('flick').ink + 5) queue.push({ type: 'tap', x: 108, y: 120 });
    }
  }

  function advancePlan(game, dt) {
    plan.t += dt;
    if (plan.t < plan.d) return;
    const st = game.state, R = game._G.rule;
    if (plan.beat && R.onBeat && !R.onBeat() && !st.enemy.intent && plan.t < plan.d + 0.6) return; // hold for the beat
    release(game);
  }

  function perceive(st) {
    const it = st.enemy.intent;
    if (it === seenIntent) return;
    seenIntent = it;
    if (!it) { seen = { ok: false, at: 0, feint: false }; return; }
    roll = rng.next(); lateRoll = rng.next();
    seen = { ok: !rng.chance(P.miss), at: now + P.react * (0.8 + 0.4 * rng.next()), feint: it.feint && !rng.chance(P.feintBite) };
  }

  function decide(game) {
    const st = game.state, G = game._G, e = st.enemy, p = st.player, known = st.shapes;
    if (!e || e.hp <= 0) return;
    perceive(st);
    const it = e.intent;
    const canAct = now >= seen.at;
    const spell = (s) => G.spell(s);
    const afford = (s, reserve = 0) => known.includes(s) && p.ink >= spell(s).ink + reserve;

    // ── threats needing a timed answer ──
    const missileT = st.missiles.length ? Math.min(...st.missiles.map((m) => m.flight - m.t)) : Infinity;
    let threat = null;
    if (st.missiles.length) threat = { shape: 'vee', at: missileT };
    if (it && seen.ok && canAct && !threat) {
      const left = (it.dur - it.t) / Math.max(0.05, spd(e));
      if ((it.kind === 'strike' || it.kind === 'heavy') && !seen.feint) threat = { shape: 'circle', at: left };
      else if (it.kind === 'missile' || it.kind === 'volley') threat = { shape: 'vee', at: left + (G.ai.move && G.ai.move.flight || 0.7) };
      else if (it.kind === 'channel' && e.channel != null && known.includes('line')) {
        const remain = left; // until blast
        const chDur = G.ai.move.channel || 2;
        const wantLate = lateRoll < P.late ? 0.82 : 0.15;
        const d = drawTime('line') * 1.05;
        if (e.channel >= wantLate - simDuring(st, d) / chDur || remain < simDuring(st, d) + 0.25) { start(game, 'line', { answer: true }); return; }
      } else if (it.kind === 'guard' && it.t >= it.tell * 0.6 && known.includes('spear') && roll < P.advanced && afford('spear')) {
        start(game, 'spear', { answer: true }); return;
      }
    }
    if (threat && threat.shape === 'circle' && p.shield && p.shield.t > threat.at) threat = null;
    if (threat && threat.shape === 'vee' && ((p.reflect && p.reflect.t > threat.at) || (p.shield && p.shield.t > threat.at))) threat = null;
    if (threat) {
      if (lead == null) { lead = AIM + P.timing * rng.gauss(); greedy = rng.chance(P.greed); threatD = drawTime(threat.shape); }
      const d = threatD;
      if (threat.at - lead <= simDuring(st, d) + 0.02) {
        if (threat.shape === 'vee' && roll >= P.advanced && known.includes('circle')) threat.shape = 'circle';
        start(game, threat.shape, { answer: true, d });
        return;
      }
      // not yet: only attack if it fits before the answer is needed
      if (!greedy && threat.at < simDuring(st, drawTime('flick') + drawTime(threat.shape)) + 0.35) return;
    }

    // ── boss seal: draw the shown order when nothing needs an answer ──
    if (st.sequence && !threat && !it && roll < P.advanced) {
      const want = st.sequence[st.sequenceIndex];
      if (known.includes(want) && p.ink >= spell(want).ink + 2) { start(game, want); return; }
    }
    // ── openings ──
    if (e.guard) return;
    const reserve = threat ? 0 : P.reserve;
    if (known.includes('star') && p.ink >= p.maxInk * 0.8 && (e.staggered > 0.6 || !it) && roll < P.advanced) { start(game, 'star'); return; }
    if (e.staggered > 0.5 && afford('zig', reserve * 0.5) && roll < P.advanced) { start(game, 'zig'); return; }
    const cursed = e.statuses.some((s) => s.id === 'curse' && s.t > 2);
    if (!cursed && !it && afford('spiral', reserve + 20) && rng.chance(0.02 * P.advanced)) { start(game, 'spiral'); return; }
    if (afford('flick', reserve)) start(game, 'flick', { beat: st.element === 'lightning' && !it && rng.chance(P.beat) });
  }

  function spd(e) {
    let m = 1;
    for (const s of e.statuses) {
      if (s.id === 'freeze' || s.id === 'stun') return 0.05;
      if (s.id === 'chill' || s.id === 'root') m *= 1 - s.power;
    }
    return m;
  }

  bot._debug = () => ({ plan, seen, now, lastGame: !!lastGame });
  return bot;
}

export { SHAPE_OF };
