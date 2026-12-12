// Boss gimmicks: one telegraphed, answerable mechanic per boss, on top of its
// `special`. Data lives in fish.behavior.gimmick (Gimmick typedef in schema.js).
// fight.js calls stepGim() every tick and applies the returned modifiers. The
// base hold/release formulas stay as they are: a gimmick only scales them,
// overrides a target/band, or adds an extra term, and only during its act.
//
// Cycle: idle -> warn (telegraph >= 1 s: banner + visual + 'gim-warn' cue)
//        -> act (the mechanic, 'gim-act' cue) -> rest >= 1.2 s ('gim-end').
// While a gimmick plays the normal pull/tell/dash/rest timer waits, so a
// gimmick never overlaps a dash and every dash still has its own telegraph.

const rnd = (a, b) => a + Math.random() * (b - a);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const GIM_MIN_WARN = 1.0;  // seconds: no gimmick acts with a shorter telegraph
export const GIM_REST = 1.2;      // seconds of rest after every gimmick
export const GIM_FIRST = 7;       // seconds into the fight before the first gimmick
export const PHASE_BANNER = 1.6;  // seconds the "n단계" banner stays up

/**
 * Gimmick catalogue. answer = what the player must do (bots and tests read it):
 *   hold    keep reeling through the act        release  let go at the act
 *   band    keep the needle in the moved band   float    play by the float (gauge hidden)
 *   invert  press = let go, let go = reel       gear     tap gear (미끼 흔들기 cancels it)
 * banner = [telegraph text, act text]; cls = HUD banner class ('warn' let go, 'dive' keep reeling).
 */
export const GIMMICKS = Object.freeze({
  leap: { name: '도약', warn: 1.2, dur: 1.8, answer: 'hold', cls: 'dive',
    params: { taut: 58, gain: 1.4, slip: 8, tire: 0.12 },
    banner: ['날아오른다! 착지까지 계속 감으세요', '공중! 계속 감아 줄을 팽팽하게'] },
  kelp: { name: '미역 덫', warn: 1.1, dur: 4, answer: 'band', cls: 'dive',
    params: { narrow: 13, cut: 9, drag: 0.8 },
    banner: ['미역에 감긴다! 살살 감을 준비', '미역 덫! 좁아진 초록 구간만'] },
  ram: { name: '박치기', warn: 1.2, dur: 1.6, answer: 'release', cls: 'warn', hideGauge: true,
    params: { bump: 34, soft: 0.3, push: 4, shake: 0.5 },
    banner: ['배를 들이받는다! 부딪히면 손을 떼요', '쿵! 게이지 대신 줄 색을 보세요'] },
  decoy: { name: '가짜 불빛', warn: 1.0, dur: 1.6, answer: 'hold', cls: 'dive',
    params: { run: 3.2, lure: 1.6, real: 0.5 },
    banner: ['초롱이 번쩍인다! 가짜 신호, 계속 감아요', '불빛에 홀렸다! 지금 감으세요'] },
  ink: { name: '먹물', warn: 1.0, dur: 4.5, answer: 'float', cls: 'dive', hideGauge: true,
    params: { swing: 0.5, period: 1.4 },
    banner: ['먹물을 뿜는다! 찌를 보세요', '먹물 속! 찌가 잠기면 손을 떼요'] },
  freeze: { name: '얼음 릴', warn: 1.0, dur: 1.6, answer: 'release', cls: 'warn',
    params: { gain: 2.5 },
    banner: ['릴이 얼어붙는다! 손을 떼요', '얼음 릴! 감으면 줄이 바로 끊겨요'] },
  heat: { name: '열기', warn: 1.0, dur: 5, answer: 'band', cls: 'dive',
    params: { amp: 12, period: 3.2, narrow: 8, melt: 11 },
    banner: ['줄이 달아오른다! 구간을 따라가요', '열기! 움직이는 초록 구간을 따라가요'] },
  hypno: { name: '최면', warn: 1.2, dur: 3, answer: 'invert', cls: 'warn',
    params: {},
    banner: ['달무리 최면! 곧 조작이 뒤집혀요', '최면! 떼면 감기고 누르면 풀려요'] },
  blackhole: { name: '블랙홀', warn: 1.2, dur: 4, answer: 'gear', cls: 'warn', cancel: true,
    params: { run: 3.4, gain: 1.5, pull: 1.3 },
    banner: ['블랙홀이 열린다! 미끼 흔들기 준비', '빨려 간다! 미끼 흔들기·멈춤 장비!'] },
});
export const GIMMICK_IDS = Object.freeze(Object.keys(GIMMICKS));
export const GIMMICK_SPECS = Object.freeze([...GIMMICK_IDS, 'remix']);

/** Modifiers when no gimmick acts (fight.js reads every key). */
export const NO_GIM = Object.freeze({
  pullMul: 1, holdGain: 1, holdTarget: null, holdOff: false, reel: 1, invert: false,
  relTarget: null, relRate: 1, runOut: 0, band: null, snapAt: null, grace: null, slackMul: 1,
});

/**
 * Normalises behavior.gimmick: phases sorted by stamina threshold (1 first),
 * each with the gimmick ids it draws from and its interval range.
 * Returns null for fish without a gimmick.
 */
export function gimmickOf(fish) {
  const b = fish && fish.behavior, g = b && b.gimmick;
  if (!g || !GIMMICK_SPECS.includes(g.id)) return null;
  const base = g.id === 'remix' ? [] : [g.id];
  const every = Array.isArray(g.every) ? g.every : [12, 15];
  const raw = Array.isArray(g.phases) && g.phases.length ? g.phases : [{ at: 1 }];
  const phases = raw.map(p => ({
    at: clamp(num(p.at, 1), 0, 1),
    ids: (Array.isArray(p.ids) && p.ids.length ? p.ids : base).filter(id => GIMMICK_IDS.includes(id)),
    every: Array.isArray(p.every) ? p.every : every,
  })).filter(p => p.ids.length).sort((a, b2) => b2.at - a.at);
  if (!phases.length) return null;
  phases[0].at = 1;
  return { id: g.id, phases, first: num(g.first, GIM_FIRST), over: g.params || {}, warn: g.warn, dur: g.dur, telegraph: g.telegraph };
}

/** Definition of gimmick `id` with the boss's overrides (warn, dur, params, telegraph). */
export function defOf(spec, id) {
  const d = GIMMICKS[id];
  const solo = spec && spec.id === id; // overrides apply to the boss's own gimmick only
  return {
    ...d, id,
    warn: Math.max(GIM_MIN_WARN, num(solo && spec.warn, d.warn)),
    dur: num(solo && spec.dur, d.dur),
    params: { ...d.params, ...(solo ? spec.over : {}) },
    banner: solo && Array.isArray(spec.telegraph) && spec.telegraph.length === 2 ? spec.telegraph : d.banner,
  };
}

export function createGim(fish) {
  const spec = gimmickOf(fish);
  if (!spec) return null;
  return { spec, st: 'idle', id: null, def: null, t: 0, next: spec.first, phase: 0, phaseT: 99, count: 0, last: -1, data: {} };
}

const phaseIndex = (g, frac) => { let i = 0; g.spec.phases.forEach((p, k) => { if (frac <= p.at) i = k; }); return i; };

function pick(g) {
  const ids = g.spec.phases[g.phase].ids;
  if (ids.length === 1) return ids[0];
  const pool = ids.filter(id => id !== g.last);
  return pool[Math.floor(Math.random() * pool.length)] || ids[0];
}

/** Start the telegraph of the next gimmick now (tests use this). */
export function startGim(F, id) {
  const g = F.gim;
  if (!g || g.st !== 'idle') return false;
  g.id = id || pick(g); g.def = defOf(g.spec, g.id);
  g.st = 'warn'; g.t = 0; g.data = {};
  F.events.push('gim-warn');
  return true;
}

function finish(F, g, setState, cancelled = false) {
  const decoyReal = g.id === 'decoy' && !cancelled && F.sta > 0 && Math.random() < g.def.params.real;
  g.st = 'idle'; g.t = 0; g.count++; g.last = g.id;
  const ev = g.spec.phases[g.phase].every;
  g.next = rnd(ev[0], ev[1]);
  F.events.push('gim-end');
  if (decoyReal) { F.chain = 0; F.move = 'dash'; setState(F, 'tell'); } // the real tail flick, fully telegraphed
  else setState(F, 'rest', Math.max(GIM_REST, F.tol.restAfterDash || 0));
}

/**
 * 미끼 흔들기 (cancelDash) on a cancellable gimmick ends it at once.
 * Returns true when it did (buffs.js then skips its usual effect).
 */
export function cancelGim(F, setState) {
  const g = F.gim;
  if (!g || g.st === 'idle' || !g.def.cancel) return false;
  finish(F, g, setState, true);
  F.events.push('gim-cancel');
  return true;
}

// ---- per-gimmick mechanics: start(F,g,p) once at the act, act(F,g,p,gm,dt) each tick, end(F,g,p) ----
const ACTS = {
  leap: {
    start(F) { F.T *= 0.5; },
    act(F, g, p, gm) { gm.pullMul = 0; gm.relTarget = 0; gm.relRate = 3; gm.holdTarget = p.taut; gm.reel = p.gain; gm.slackMul = 2; },
    end(F, g, p) {
      if (F.T < F.tol.lo) { F.D += p.slip; g.data.miss = true; F.events.push('gim-miss'); } // slack landing shakes the hook
      else { F.sta = Math.max(0, F.sta - p.tire * F.staMax); F.events.push('gim-good'); }  // taut landing tires it
    },
  },
  kelp: {
    act(F, g, p, gm) {
      const lo = F.tol.lo + p.narrow, hi = Math.max(lo + 14, F.tol.hi - p.narrow);
      gm.band = [lo, hi]; gm.snapAt = Math.min(100, hi + p.cut); gm.reel = p.drag;
    },
  },
  ram: {
    start(F, g, p) {
      F.T = Math.min(99, F.T + p.bump * (F.reeling ? 1 : p.soft)); // braced (let go) or not
      F.D += p.push;
      if (F.reeling) F.events.push('gim-miss');
    },
    act(F, g, p, gm) { if (g.t < p.shake) gm.holdGain = 1.6; },
  },
  decoy: {
    act(F, g, p, gm, dt) {
      if (F.reeling) { gm.pullMul = 0.4; gm.reel = p.lure; }                // mesmerised by its own light
      else { gm.runOut = p.run * F.fish.stats.str; F.sta = Math.min(F.staMax, F.sta + 2 * dt); } // flinched: it swims off
    },
  },
  ink: {
    act(F, g, p, gm) { gm.pullMul = 1 + p.swing * Math.sin(g.t * Math.PI * 2 / p.period); },
  },
  freeze: {
    act(F, g, p, gm) { gm.holdOff = true; gm.holdGain = p.gain; gm.grace = 0; },
  },
  heat: {
    act(F, g, p, gm) {
      const off = p.amp * Math.sin(g.t * Math.PI * 2 / p.period);
      const lo = clamp(F.tol.lo + p.narrow / 2 + off, 5, 70), hi = clamp(F.tol.hi - p.narrow / 2 + off, lo + 14, 92);
      gm.band = [lo, hi]; gm.snapAt = Math.min(100, hi + p.melt);
    },
  },
  hypno: { act(F, g, p, gm) { gm.invert = true; } },
  blackhole: {
    act(F, g, p, gm) { gm.runOut = p.run * F.fish.stats.str; gm.holdGain = p.gain; gm.pullMul = p.pull; },
  },
};

/**
 * Advances the gimmick. Called by fight.update before the state timer.
 * Returns the modifiers for this tick (NO_GIM when nothing acts).
 */
export function stepGim(F, dt, setState) {
  const g = F.gim;
  if (!g) return NO_GIM;
  g.phaseT += dt;
  const ph = phaseIndex(g, F.sta / F.staMax);
  if (ph > g.phase) {
    g.phase = ph; g.phaseT = 0;
    F.events.push('gim-phase');
    if (g.st === 'idle') g.next = Math.min(g.next, 3);
  }
  if (g.st === 'idle') {
    g.next -= dt;
    if (g.next <= 0 && F.fs === 'pull' && F.sta > 0 && F.ft > 0.4) startGim(F);
    return NO_GIM; // the telegraph itself changes nothing
  }
  g.t += dt;
  const A = ACTS[g.id], p = g.def.params;
  if (g.st === 'warn') {
    if (g.t < g.def.warn) return NO_GIM;
    g.st = 'act'; g.t = 0;
    F.events.push('gim-act');
    if (A.start) A.start(F, g, p);
  }
  if (g.t >= g.def.dur) {
    if (A.end) A.end(F, g, p);
    finish(F, g, setState);
    return NO_GIM;
  }
  const gm = { ...NO_GIM };
  A.act(F, g, p, gm, dt);
  return gm;
}

/** Renderer/HUD view of the gimmick, or null when idle with no phase banner. */
export function gimView(F) {
  const g = F && F.gim;
  if (!g) return null;
  const phaseNew = g.phaseT < PHASE_BANNER && g.phase > 0;
  if (g.st === 'idle' && !phaseNew) return null;
  const d = g.def || {};
  const len = g.st === 'warn' ? d.warn : g.st === 'act' ? d.dur : 1;
  return {
    id: g.st === 'idle' ? null : g.id, st: g.st, t: g.t, k: clamp(g.t / (len || 1), 0, 1),
    phase: g.phase + 1, phases: g.spec.phases.length, phaseNew, name: d.name || '',
    answer: d.answer || null, hideGauge: g.st === 'act' && !!d.hideGauge,
    invert: g.st === 'act' && g.id === 'hypno', frozen: g.st === 'act' && g.id === 'freeze',
  };
}

/** HUD banner [text, cls] for the gimmick, or null (then the usual banner applies). */
export function gimBanner(F) {
  const g = F && F.gim;
  if (!g) return null;
  if (g.st === 'warn') return [g.def.banner[0], g.def.cls];
  if (g.st === 'act') return [g.def.banner[1], g.def.cls];
  if (g.phaseT < PHASE_BANNER && g.phase > 0) return [`${g.phase + 1}단계! 더 자주 몰아친다`, 'warn'];
  return null;
}
