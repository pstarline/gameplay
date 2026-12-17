// Audio facade: SFX + music + haptics. Unlocks on the first user gesture (autoplay policy).
import { SFX } from './sfx.js';
import { createMusic } from './music.js';

const HAPTICS = { hurt: [40], parry: [15, 25, 15], perfect: [12], bossPhase: [60, 40, 90], death: [120, 60, 180], learn: [15, 30, 15] };
// Rate limits (s) so swarms of hits don't turn into noise.
const MIN_GAP = { hit: 0.04, telegraph: 0.12, fizzle: 0.1, stamp: 0.05, beat: 0.1 };

export function createAudio(settings) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null, master, sfxBus, musicBus, music = null;
  let wantTrack = null;
  const last = {};
  const vol = { sfx: settings.sfx, music: settings.music };
  let haptics = settings.haptics;

  function ensure() {
    if (ac || !AC) return ac;
    try {
      ac = new AC({ latencyHint: 'interactive' });
      master = ac.createGain(); master.gain.value = 0.9;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp).connect(ac.destination);
      sfxBus = ac.createGain(); sfxBus.connect(master);
      musicBus = ac.createGain(); musicBus.connect(master);
      applyVolumes();
      music = createMusic(ac, musicBus);
      if (wantTrack) music.play(wantTrack);
    } catch (e) { console.warn('[audio] unavailable', e); ac = null; }
    return ac;
  }
  function applyVolumes() {
    if (!ac) return;
    const curve = (v) => (v <= 0 ? 0 : v * v); // perceptual-ish
    sfxBus.gain.setTargetAtTime(curve(vol.sfx), ac.currentTime, 0.02);
    musicBus.gain.setTargetAtTime(curve(vol.music) * 0.7, ac.currentTime, 0.05);
  }

  const unlock = () => {
    ensure();
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  };
  ['pointerdown', 'keydown', 'touchend'].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  const api = {
    unlock,
    play(key, opts) {
      if (!ac || ac.state !== 'running' || vol.sfx <= 0) return;
      const f = SFX[key]; if (!f) return;
      const now = ac.currentTime;
      if (MIN_GAP[key] && last[key] && now - last[key] < MIN_GAP[key]) return;
      last[key] = now;
      try { f(ac, sfxBus, now + 0.005, opts || {}); } catch (e) { console.warn('[audio]', key, e); }
    },
    music(key) {
      wantTrack = key;
      if (music) music.play(key);
    },
    get track() { return wantTrack; },
    setVolumes({ sfx, music: m }) { if (sfx != null) vol.sfx = sfx; if (m != null) vol.music = m; applyVolumes(); },
    setHaptics(v) { haptics = !!v; },
    haptic(kind) {
      if (!haptics || !navigator.vibrate) return;
      const p = HAPTICS[kind]; if (p) try { navigator.vibrate(p); } catch { /* unsupported */ }
    },
    suspend(v) {
      if (!ac) return;
      if (v) ac.suspend().catch(() => {}); else ac.resume().catch(() => {});
    },
    /** Wires a Game's events to sounds and haptics. Returns an unbind function. */
    bindGame(game, element) {
      const on = {
        cast: (spell, g, outcome) => {
          api.play('cast', { element: (spell && (spell.el || spell.element)) || element, quality: g && g.quality });
          if (outcome === 'wrong') api.play('wrong');
        },
        fizzle: () => api.play('fizzle'),
        hit: (dmg, crit) => api.play('hit', { crit }),
        hurt: () => { api.play('hurt'); api.haptic('hurt'); },
        parry: () => { api.play('parry'); api.haptic('parry'); },
        block: () => api.play('block'),
        reflect: (perfect) => { api.play('reflect', { perfect }); api.haptic('parry'); },
        interrupt: (perfect) => api.play('interrupt', { perfect }),
        guardBreak: () => api.play('guardBreak'),
        telegraph: (move) => api.play('telegraph', { kind: move && (move.kind || move) }),
        combo: (n) => { if (n && n % 5 === 0) api.play('combo'); },
        learn: () => { api.play('learn'); api.haptic('learn'); },
        bossPhase: () => { api.play('bossPhase'); api.haptic('bossPhase'); },
        floorClear: () => api.play('floorClear'),
        rule: (el, what) => { if (what === 'beat') api.play('beat'); else if (what === 'overheat') api.play('hurt'); else if (what === 'radiance') api.play('learn'); },
        victory: () => { api.play('victory'); api.music(null); },
        death: () => { api.play('death'); api.haptic('death'); api.music(null); },
      };
      for (const [ev, fn] of Object.entries(on)) game.on(ev, fn);
      return () => { for (const [ev, fn] of Object.entries(on)) game.off(ev, fn); };
    },
  };
  return api;
}
