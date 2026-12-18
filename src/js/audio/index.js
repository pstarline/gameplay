// Audio facade: SFX + adaptive music + ambience + haptics. Everything is synthesised (no files).
// Unlocks on the first user gesture (autoplay policy), suspends while the page is hidden, respects the
// iOS ring/silent switch (audio session 'ambient'), and recovers from iOS 'interrupted' sessions.
// Public API (stable): unlock play music track setVolumes setHaptics haptic suspend bindGame
// Added in M2 (feature-detect with `audio.features`): duck setIntensity setPhase ambience has cues tracks dispose.
import { SFX, CUES } from './sfx.js';
import { createMusic, resolveTrack } from './music.js';
import { createAmbience, THEMES } from './ambience.js';
import { createMixer } from './mixer.js';
import { TRACK_IDS } from './tracks.js';
import { bindGame as bind } from './bind.js';

const HAPTICS = { hurt: [40], parry: [15, 25, 15], perfect: [12], bossPhase: [60, 40, 90], death: [120, 60, 180], learn: [15, 30, 15], tap: [8], achievement: [20, 40, 20, 40, 60] };
// Rate limits (s) so swarms of hits don't turn into noise.
const MIN_GAP = { hit: 0.04, telegraph: 0.12, fizzle: 0.1, stamp: 0.05, beat: 0.1, status: 0.08, combo: 0.2, rarity: 0.15, bossIntro: 3, bossStart: 3, 'ui.click': 0.03, 'ui.tap': 0.03 };
// Cues that duck the music themselves: key → (opts) → [depth, hold, release] | null.
const DUCK = {
  bossIntro: () => [0.2, 2.2, 0.9], bossStart: () => [0.2, 2.2, 0.9], floorClear: () => [0.2, 2.2, 0.8],
  victory: () => [0.12, 3.8, 1.2], runVictory: () => [0.12, 3.8, 1.2], death: () => [0.12, 3, 1.2], defeat: () => [0.12, 3, 1.2],
  achievement: () => [0.45, 1.1, 0.6], achievementUnlock: () => [0.45, 1.1, 0.6],
  rarity: (o) => (o && o.rarity === 'epic' ? [0.35, 1.3, 0.6] : null),
};
const DUEL_TRACKS = new Set(['crypt', 'library', 'tower', 'boss1', 'boss2', 'boss3', 'tutorial']);

export function createAudio(settings = {}) {
  const win = typeof window !== 'undefined' ? window : {};
  const doc = typeof document !== 'undefined' ? document : null;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const AC = win.AudioContext || win.webkitAudioContext;
  let ac = null, mix = null, music = null, amb = null, timer = 0;
  let wantTrack = null, wantTheme = null, duelCtx = null, intensity = 0.5, phase = 1;
  let hidden = false, userSuspended = false, unlocked = false;
  const last = {};
  const vol = { sfx: settings.sfx ?? 0.8, music: settings.music ?? 0.6 };
  let haptics = settings.haptics ?? true;

  try { if (nav.audioSession) nav.audioSession.type = 'ambient'; } catch { /* unsupported */ }

  const effTrack = () => {
    const id = resolveTrack(wantTrack);
    if (duelCtx && (id == null ? wantTrack != null : DUEL_TRACKS.has(id))) return duelCtx.track; // the bound duel decides
    return id;
  };
  const effTheme = () => (duelCtx ? duelCtx.theme : wantTheme);

  function tick() {
    if (!ac || ac.state !== 'running') return;
    try { music.tick(); amb.tick(); mix.reap(); } catch (e) { console.warn('[audio] tick', e); }
  }
  function ensure() {
    if (ac || !AC) return ac;
    try {
      ac = new AC({ latencyHint: 'interactive' });
      mix = createMixer(ac);
      mix.setVolumes(vol);
      music = createMusic(ac, mix, { scheduler: false });
      amb = createAmbience(ac, mix.ambIn);
      music.setIntensity(intensity); music.setPhase(phase);
      music.play(effTrack()); amb.set(effTheme());
      timer = setInterval(tick, 50);
      if (timer && timer.unref) timer.unref();
      ac.onstatechange = () => { if (ac.state === 'running') tick(); };
    } catch (e) { console.warn('[audio] unavailable', e); ac = null; }
    return ac;
  }
  function wantRunning() { return !hidden && !userSuspended; }
  function resume() {
    if (!ac || !wantRunning()) return;
    if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().then(tick, () => {});
  }

  const unlock = () => {
    ensure();
    if (!ac) return;
    resume();
    if (!unlocked) { // iOS: start a silent buffer inside the gesture so the session really opens
      unlocked = true;
      try {
        const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, ac.sampleRate);
        b.connect(ac.destination); b.onended = () => { try { b.disconnect(); } catch { /* gone */ } };
        b.start(0);
      } catch { /* ignore */ }
    }
  };
  // Listeners stay: an iOS call or Siri can leave the context 'interrupted' and the next tap must resume it.
  const gestures = ['pointerdown', 'keydown', 'touchend'];
  gestures.forEach((ev) => win.addEventListener && win.addEventListener(ev, unlock, { capture: true, passive: true }));
  const onVis = () => {
    hidden = !!(doc && doc.hidden);
    if (!ac) return;
    if (hidden) ac.suspend().catch(() => {}); else resume();
  };
  if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', onVis);
  const onShow = () => { hidden = false; resume(); };
  if (win.addEventListener) win.addEventListener('pageshow', onShow);

  const api = {
    version: 2,
    features: Object.freeze({ duck: true, intensity: true, phase: true, ambience: true, stingers: true, tracks: TRACK_IDS, cues: CUES }),
    tracks: TRACK_IDS,
    cues: CUES,
    unlock,
    /** True when `key` is a known cue. */
    has: (key) => !!SFX[key],
    /**
     * Plays a cue. opts per cue: cast {element, role, quality}, telegraph {kind}, hit {crit}, block {leak},
     * reflect/interrupt {perfect}, status {id}, rarity {rarity}, stamp {quality}, combo {n}; any: {volume 0..1}.
     */
    play(key, opts) {
      if (!ac || ac.state !== 'running' || vol.sfx <= 0) return false;
      const f = SFX[key]; if (!f) return false;
      const now = ac.currentTime;
      if (MIN_GAP[key] && last[key] != null && now - last[key] < MIN_GAP[key]) return false;
      last[key] = now;
      const o = opts || {};
      let ok = false;
      try { ok = mix.voice(key, (c, out, t) => f(c, out, t, o), now + 0.005, o.volume ?? 1); } catch (e) { console.warn('[audio]', key, e); }
      const d = DUCK[key] && DUCK[key](o);
      if (ok && d) api.duck(...d);
      return ok;
    },
    /** Track: 'title' | 'crypt' | 'library' | 'tower' | 'boss1' | 'boss2' | 'boss3' | 'victory' | 'defeat' | 'tutorial' | null (legacy floor1/2/3, boss ok). */
    music(key) {
      wantTrack = key ?? null;
      if (music) music.play(effTrack());
    },
    get track() { return wantTrack; },
    get playing() { return music ? music.key : null; },
    /** Floor ambience: 'crypt' | 'library' | 'tower' | null. bindGame sets it for duels. */
    ambience(theme) {
      wantTheme = THEMES.includes(theme) ? theme : null;
      if (amb) amb.set(effTheme());
    },
    /** Music intensity 0..1 (floor tracks add layers as it rises). bindGame drives it from HP. */
    setIntensity(v) { intensity = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5; if (music) music.setIntensity(intensity); },
    get intensity() { return intensity; },
    /** Boss phase (1 | 2): boss tracks switch to their phase-2 variation at the next bar. */
    setPhase(n) { phase = n >= 2 ? 2 : 1; if (music) music.setPhase(phase); },
    /** Dips music + ambience: depth (gain multiplier 0.1..1), hold (s), release (s). */
    duck(depth, hold, release) { if (mix) mix.duck(depth, hold, release); },
    setVolumes({ sfx, music: m } = {}) {
      if (sfx != null) vol.sfx = Math.min(1, Math.max(0, Number(sfx) || 0));
      if (m != null) vol.music = Math.min(1, Math.max(0, Number(m) || 0));
      if (mix) mix.setVolumes(vol);
    },
    setHaptics(v) { haptics = !!v; },
    haptic(kind) {
      if (!haptics || !nav.vibrate) return;
      const p = HAPTICS[kind]; if (p) try { nav.vibrate(p); } catch { /* unsupported */ }
    },
    suspend(v) {
      userSuspended = !!v;
      if (!ac) return;
      if (v) ac.suspend().catch(() => {}); else resume();
    },
    /** Wires a Game's events to sounds, haptics, music context and intensity. Returns an unbind function. */
    bindGame(game, element) { return bind(api, game, element); },
    /** @internal bindGame's music/ambience context ({track, theme} | null). */
    _setDuelContext(c) {
      duelCtx = c || null;
      if (music) music.play(effTrack());
      if (amb) amb.set(effTheme());
    },
    dispose() {
      clearInterval(timer); timer = 0;
      gestures.forEach((ev) => win.removeEventListener && win.removeEventListener(ev, unlock, { capture: true }));
      if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onVis);
      if (win.removeEventListener) win.removeEventListener('pageshow', onShow);
      if (music) music.dispose(); if (amb) amb.dispose();
      if (ac) ac.close().catch(() => {});
      ac = null;
    },
    /** @internal for tests and the debug overlay. */
    get _debug() { return { ac, mix, music, amb, tick }; },
  };
  return api;
}
