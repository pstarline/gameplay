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
 * rhythm: the fish keeps its pull/tell/dash rhythm during the act (tells still show).
 */
export const GIMMICKS = Object.freeze({
  leap: { name: '도약', warn: 1.2, dur: 1.8, answer: 'hold', cls: 'dive',
    params: { taut: 62, gain: 1.4, slip: 8, tire: 0.12, splash: 46, jitter: 0.25 },
    banner: ['날아오른다! 공중에선 계속 감아요', '공중! 감다가 첨벙 순간 손을 떼요'] },
  kelp: { name: '미역 덫', warn: 1.1, dur: 4.5, answer: 'band', cls: 'dive',
    params: { from: 0.08, to: 0.42, cut: 6, drag: 0.8, cutGrace: 0.25, sag: 1.5 }, // band: the lower part of the green
    banner: ['미역에 감긴다! 살살 감을 준비', '미역 덫! 낮은 초록 구간에서 살살'] },
  ram: { name: '박치기', warn: 1.2, dur: 2.6, answer: 'release', cls: 'warn', hideGauge: true,
    params: { bump: 55, soft: 0.3, push: 3, shake: 0.4, hits: 3, gap: 0.8 },
    banner: ['배를 세 번 들이받는다! 쿵 할 때마다 손을 떼요', '쿵! 게이지 대신 줄 색을 보세요'] },
  decoy: { name: '가짜 불빛', warn: 1.0, dur: 1.6, answer: 'hold', cls: 'dive',
    params: { run: 3.2, lure: 1.6, real: 0.7, regen: 3 },
    banner: ['초롱이 번쩍인다! 가짜 신호, 계속 감아요', '불빛에 홀렸다! 지금 감으세요'] },
  ink: { name: '먹물', warn: 1.0, dur: 5, answer: 'float', cls: 'dive', hideGauge: true, rhythm: true,
    params: { swing: 0.6, period: 1.4 },
    banner: ['먹물을 뿜는다! 찌를 보세요', '먹물 속! 찌가 잠기면 손을 떼요'] },
  freeze: { name: '얼음 릴', warn: 1.0, dur: 1.6, answer: 'release', cls: 'warn',
    params: { gain: 3, jam: 25, jitter: 0.3 },
    banner: ['릴이 얼어붙는다! 얼기 전에 손을 떼요', '얼음 릴! 감으면 줄이 바로 끊겨요'] },
  heat: { name: '열기', warn: 1.0, dur: 5, answer: 'band', cls: 'dive',
    params: { amp: 9, period: 2.8, narrow: 12, melt: 8 },
    banner: ['줄이 달아오른다! 구간을 따라가요', '열기! 움직이는 초록 구간을 따라가요'] },
  hypno: { name: '최면', warn: 1.2, dur: 4.5, answer: 'invert', cls: 'warn',
    params: { gain: 1.6 },
    banner: ['달무리 최면! 곧 조작이 뒤집혀요', '최면! 떼면 감기고 누르면 풀려요'] },
  blackhole: { name: '블랙홀', warn: 1.2, dur: 3.4, answer: 'gear', cls: 'warn', cancel: true,
    params: { run: 1.4, gain: 1.5, pull: 1.3 },
    banner: ['블랙홀이 열린다! 미끼 흔들기 준비', '빨려 간다! 미끼 흔들기·멈춤 장비!'] },
});
export const GIMMICK_IDS = Object.freeze(Object.keys(GIMMICKS));
export const GIMMICK_SPECS = Object.freeze([...GIMMICK_IDS, 'remix']);

/** Kelp: only the lower part of the green band is safe (reel gently); at least 14 wide. */
export function kelpBand(tol, p = GIMMICKS.kelp.params) {
  const w = tol.hi - tol.lo, lo = tol.lo + p.from * w;
  return [lo, Math.max(lo + 14, tol.lo + p.to * w)];
}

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
  const j = num(g.def.params.jitter, 0);
  g.len = g.def.dur * (j ? rnd(1 - j, 1 + j) : 1); // act length (leap: the arc shows when it lands)
  F.events.push('gim-warn');
  return true;
}

function finish(F, g, setState, cancelled = false) {
  const decoyReal = g.id === 'decoy' && !cancelled && F.sta > 0 && Math.random() < g.def.params.real;
  const busy = g.def.rhythm && (F.fs === 'tell' || F.fs === 'dash'); // never cut a telegraph or dash short
  g.st = 'idle'; g.t = 0; g.count++; g.last = g.id;
  const ev = g.spec.phases[g.phase].every;
  g.next = rnd(ev[0], ev[1]);
  F.events.push('gim-end');
  if (busy) return;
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

/** Landing jolt (leap): like the dash jolt, uses up tol.shock of the snap grace at 100. */
function splash(F, spike) {
  F.T = Math.min(100, F.T + spike);
  if (F.T >= 100 && !F.practice) F.over = Math.max(F.over, F.tol.shock);
  F.joltAt = F.t; F.jolts++; F.events.push('jolt');
}

/** One ram impact: a braced (let-go) line takes only `soft` of the bump. */
function hit(F, g, p) {
  if (F.reeling) splash(F, p.bump); else F.T = Math.min(99, F.T + p.bump * p.soft); // braced or jolted
  F.D += p.push;
  g.data.hits = (g.data.hits || 0) + 1; g.data.hitAt = g.t;
  F.events.push(F.reeling ? 'gim-miss' : 'gim-hit');
}

// ---- per-gimmick mechanics: start(F,g,p) once at the act, act(F,g,p,gm,dt) each tick, end(F,g,p) ----
const ACTS = {
  leap: {
    start(F) { F.T *= 0.5; },
    act(F, g, p, gm) { gm.pullMul = 0; gm.relTarget = 0; gm.relRate = 3; gm.holdTarget = p.taut; gm.reel = p.gain; gm.slackMul = 2; },
    end(F, g, p) {
      if (F.T < F.tol.lo) { F.D += p.slip; F.events.push('gim-miss'); }                  // slack landing shakes the hook
      else { F.sta = Math.max(0, F.sta - p.tire * F.staMax); F.events.push('gim-good'); } // taut landing tires it
      if (F.reeling) splash(F, p.splash);  // still reeling at the splash: the line snaps taut
    },
  },
  kelp: {
    act(F, g, p, gm) {
      const [lo, hi] = kelpBand(F.tol, p);
      gm.band = [lo, hi]; gm.snapAt = Math.min(100, hi + p.cut); gm.reel = p.drag; gm.grace = p.cutGrace; gm.slackMul = p.sag; // kelp cuts fast
    },
  },
  ram: {
    start(F, g, p) { hit(F, g, p); },
    act(F, g, p, gm) {
      if (g.data.hits < p.hits && g.t >= p.gap * g.data.hits) hit(F, g, p);
      if (g.t - g.data.hitAt < p.shake) gm.holdGain = 1.6; // the hull shudders
    },
  },
  decoy: {
    act(F, g, p, gm, dt) {
      if (F.reeling) { gm.pullMul = 0.4; gm.reel = p.lure; return; }       // mesmerised by its own light
      gm.runOut = p.run * F.fish.stats.str; gm.relTarget = 0; gm.slackMul = 1.4; // flinched: it swims off, the line sags
      F.sta = Math.min(F.staMax, F.sta + p.regen * dt);
    },
  },
  ink: {
    act(F, g, p, gm) { gm.pullMul = 1 + p.swing * Math.sin(g.t * Math.PI * 2 / p.period); },
  },
  freeze: {
    start(F, g, p) { if (F.reeling) { F.T = Math.min(99, F.T + p.jam); F.events.push('gim-miss'); } }, // the spool jams
    act(F, g, p, gm) { gm.holdOff = true; gm.holdGain = p.gain; gm.grace = 0; gm.slackMul = 0; }, // frozen taut: no sag
  },
  heat: {
    act(F, g, p, gm) {
      const off = p.amp * Math.sin(g.t * Math.PI * 2 / p.period);
      const lo = clamp(F.tol.lo + p.narrow + off, 5, 70), hi = clamp(F.tol.hi - p.narrow + off, lo + 14, 92);
      gm.band = [lo, hi]; gm.snapAt = Math.min(100, hi + p.melt);
    },
  },
  hypno: { act(F, g, p, gm) { gm.invert = true; gm.holdGain = p.gain; } },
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
  if (g.t >= g.len) {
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
  const len = g.st === 'warn' ? d.warn : g.st === 'act' ? g.len : 1;
  return {
    id: g.st === 'idle' ? null : g.id, st: g.st, t: g.t, k: clamp(g.t / (len || 1), 0, 1),
    phase: g.phase + 1, phases: g.spec.phases.length, phaseNew, name: d.name || '',
    answer: d.answer || null, hideGauge: g.st === 'act' && !!d.hideGauge,
    invert: g.st === 'act' && g.id === 'hypno', frozen: g.st === 'act' && g.id === 'freeze',
    hits: (g.st === 'act' && g.data.hits) || 0,
  };
}

/** HUD banner [text, cls] for the gimmick, or null (then the usual banner applies). */
export function gimBanner(F) {
  const g = F && F.gim;
  if (!g) return null;
  if (g.st === 'act' && g.def.rhythm && (F.fs === 'tell' || F.fs === 'dash')) return null; // the tail flick wins
  if (g.st === 'warn') return [g.def.banner[0], g.def.cls];
  if (g.st === 'act') return [g.def.banner[1], g.def.cls];
  if (g.phaseT < PHASE_BANNER && g.phase > 0) return [`${g.phase + 1}단계! 더 자주 몰아친다`, 'warn'];
  return null;
}
