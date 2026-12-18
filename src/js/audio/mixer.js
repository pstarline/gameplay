// Mix graph, gain staging, ducking and the SFX voice manager (polyphony cap + voice stealing).
//
//   sfx voices ─▶ sfxBus ─────────────────────────────┐
//   music tracks ▶ musicIn ─▶ musicDuck ─▶ musicBus ──┤
//   ambience ────▶ ambIn ───▶ ambDuck ───▶ ambBus ────┼─▶ master ─▶ limiter ─▶ softclip ─▶ out
//   buses ─▶ *Verb sends ─▶ convolver ─▶ reverbOut ───┘      (comp −10 dB 20:1, 3 ms) (tanh)
//   delayIn ─▶ delay ⟲ feedback(lowpass) ─▶ musicIn (lead echo, tempo-synced by the music engine)
import { collect, impulse, softClipCurve } from './synth.js';

/** Bus ceilings: no setting can push a bus past these (the limiter only catches the rest). */
export const LIMITS = Object.freeze({ master: 0.85, sfx: 0.9, music: 0.55, amb: 0.35, reverb: 0.5, delay: 0.35 });
export const MAX_VOICES = 18;
/** Per-cue concurrency caps (cue key → max simultaneous voices). */
export const KEY_CAP = { hit: 3, telegraph: 2, stamp: 2, beat: 1, status: 2, cast: 4, block: 2, hurt: 2, combo: 1, 'ui.click': 2, 'ui.tap': 2 };
/** Higher = harder to steal. */
export const PRIORITY = {
  bossIntro: 9, victory: 9, death: 9, defeat: 9, floorClear: 8, bossPhase: 8, achievement: 7, rarity: 7, learn: 7,
  hurt: 6, parry: 6, reflect: 6, guardBreak: 6, interrupt: 6, wrong: 5, cast: 4, hit: 3, telegraph: 5, block: 4,
};

const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
/** Perceptual-ish volume curve for the settings sliders. */
export const volCurve = (v) => { v = clamp01(v); return v * v; };

export function createMixer(ac) {
  const dest = ac.destination;
  const master = ac.createGain(); master.gain.value = LIMITS.master;
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -10; limiter.knee.value = 4; limiter.ratio.value = 20;
  limiter.attack.value = 0.003; limiter.release.value = 0.2;
  const clip = ac.createWaveShaper(); clip.curve = softClipCurve(ac); clip.oversample = '2x';
  master.connect(limiter); limiter.connect(clip); clip.connect(dest);

  const sfxBus = ac.createGain(); sfxBus.connect(master);
  const musicBus = ac.createGain(); musicBus.connect(master);
  const musicDuck = ac.createGain(); musicDuck.connect(musicBus);
  const musicIn = ac.createGain(); musicIn.connect(musicDuck);
  const ambBus = ac.createGain(); ambBus.connect(master);
  const ambDuck = ac.createGain(); ambDuck.connect(ambBus);
  const ambIn = ac.createGain(); ambIn.connect(ambDuck);

  // shared room reverb, fed post-fader from each bus (so the sliders and ducking also scale the tails)
  const reverbIn = ac.createGain();
  const conv = ac.createConvolver(); conv.buffer = impulse(ac);
  const reverbOut = ac.createGain(); reverbOut.gain.value = LIMITS.reverb;
  reverbIn.connect(conv); conv.connect(reverbOut); reverbOut.connect(master);
  const musicVerb = ac.createGain(); musicVerb.gain.value = 0.4; musicBus.connect(musicVerb); musicVerb.connect(reverbIn);
  const sfxVerb = ac.createGain(); sfxVerb.gain.value = 0.15; sfxBus.connect(sfxVerb); sfxVerb.connect(reverbIn);
  const ambVerb = ac.createGain(); ambVerb.gain.value = 0.5; ambBus.connect(ambVerb); ambVerb.connect(reverbIn);
  // tempo delay for leads (pre-fader send from the music engine, returns into the music bus)
  const delayIn = ac.createGain();
  const delay = ac.createDelay(1.5); delay.delayTime.value = 0.32;
  const fb = ac.createGain(); fb.gain.value = 0.3;
  const fbLp = ac.createBiquadFilter(); fbLp.type = 'lowpass'; fbLp.frequency.value = 2600;
  const delayOut = ac.createGain(); delayOut.gain.value = LIMITS.delay;
  delayIn.connect(delay); delay.connect(fbLp); fbLp.connect(fb); fb.connect(delay);
  fbLp.connect(delayOut); delayOut.connect(musicIn);

  const vol = { sfx: 0.8, music: 0.6 };
  function setVolumes({ sfx, music } = {}) {
    if (sfx != null) vol.sfx = clamp01(sfx);
    if (music != null) vol.music = clamp01(music);
    const now = ac.currentTime;
    sfxBus.gain.setTargetAtTime(Math.min(LIMITS.sfx, volCurve(vol.sfx) * LIMITS.sfx), now, 0.02);
    musicBus.gain.setTargetAtTime(Math.min(LIMITS.music, volCurve(vol.music) * LIMITS.music), now, 0.05);
    // ambience follows the sfx slider (players who mute music for their own playlist keep the room)
    ambBus.gain.setTargetAtTime(Math.min(LIMITS.amb, volCurve(vol.sfx) * LIMITS.amb), now, 0.05);
  }

  // ── ducking: music + ambience dip under big moments; overlapping ducks keep the deepest ──
  let duckUntil = 0, duckDepth = 1;
  function duck(depth = 0.45, hold = 0.5, release = 0.6) {
    depth = Math.min(1, Math.max(0.1, Number.isFinite(depth) ? depth : 0.45));
    hold = Math.min(6, Math.max(0, Number.isFinite(hold) ? hold : 0.5));
    release = Math.min(4, Math.max(0.05, Number.isFinite(release) ? release : 0.6));
    const now = ac.currentTime;
    if (now < duckUntil) { depth = Math.min(depth, duckDepth); hold = Math.max(hold, duckUntil - now); }
    duckDepth = depth; duckUntil = now + hold;
    for (const g of [musicDuck.gain, ambDuck.gain]) {
      g.cancelScheduledValues(now);
      g.setTargetAtTime(depth, now, 0.03);
      g.setTargetAtTime(1, now + hold, release / 3);
    }
  }

  // ── voices ──
  const voices = [];
  let serial = 0;
  function endVoice(v) {
    if (v.dead) return;
    v.dead = true;
    try { v.gain.disconnect(); } catch { /* gone */ }
    const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1);
  }
  function steal(v) {
    const now = ac.currentTime;
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(v.gain.gain.value || 1, now);
      v.gain.gain.linearRampToValueAtTime(0, now + 0.025);
      for (const s of v.srcs) { try { s.stop(now + 0.03); } catch { /* already stopped */ } }
    } catch { /* ignore */ }
    v.end = Math.min(v.end, now + 0.03);
    v.stolen = true;
  }
  /** Drops voices whose sources are past their end (in case onended never fired). */
  function reap() {
    const now = ac.currentTime;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < now - 0.25) endVoice(voices[i]);
  }
  function live(key) { let n = 0; for (const v of voices) if (!v.stolen && (key == null || v.key === key)) n++; return n; }

  /** Runs recipe(ac, voiceGain, t) as one stealable voice. Returns false when dropped. */
  function voice(key, recipe, t, gain = 1) {
    reap();
    const pri = PRIORITY[key] ?? 4;
    const cap = KEY_CAP[key];
    if (cap && live(key) >= cap) {
      const same = voices.find((v) => v.key === key && !v.stolen);
      if (same) steal(same);
    }
    if (live() >= MAX_VOICES) {
      let victim = null;
      for (const v of voices) if (!v.stolen && v.pri <= pri && (!victim || v.pri < victim.pri || (v.pri === victim.pri && v.id < victim.id))) victim = v;
      if (!victim) return false;
      steal(victim);
    }
    const g = ac.createGain(); g.gain.value = Math.min(1, Math.max(0, gain)); g.connect(sfxBus);
    const v = { id: serial++, key, pri, gain: g, srcs: [], left: 0, end: t, dead: false, stolen: false };
    v.add = (srcs, end) => {
      for (const s of srcs) {
        v.srcs.push(s); v.left++;
        s.addEventListener('ended', () => { if (--v.left <= 0) endVoice(v); });
      }
      v.end = Math.max(v.end, end || 0);
    };
    collect(v);
    try { recipe(ac, g, t); } finally { collect(null); }
    if (!v.srcs.length) { endVoice(v); return false; }
    voices.push(v);
    return true;
  }

  setVolumes({});
  return {
    master, limiter, clip, sfxBus, musicBus, musicIn, ambIn, reverbIn, delayIn, delay, musicVerb,
    setVolumes, duck, voice, reap,
    get vol() { return { ...vol }; },
    get voices() { return voices.length; },
    liveVoices: live,
  };
}
