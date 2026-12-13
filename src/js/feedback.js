// Non-visual feedback: a generated line-creak sound (WebAudio, no files) that
// starts at tension 85 and speeds up toward 100, vibration pulses from 90,
// and one-shot vibration + sound cues. Audio goes through sfx.js (one shared
// AudioContext, created on the first user gesture, muted with the header toggle).

export const CREAK_AT = 85;
export const PULSE_AT = 90;
const PULSE_EVERY = 0.25;
/** Short patterns for the perfect / combo / hook-set cues (ms, vibrate-pause-vibrate...). */
export const HAPTIC = Object.freeze({
  perfect: [18, 30, 18], combo: [20, 25, 20, 25, 45], 'combo-break': [10],
  nibble: [12], bite: [120, 40, 60],
  'hook-perfect': [30, 30, 30, 30, 90], 'hook-good': [40], 'hook-miss': [60, 40, 160],
});

function canVibrate() {
  try {
    if (!navigator.vibrate) return false;
    return !navigator.userActivation || navigator.userActivation.hasBeenActive;
  } catch { return false; }
}

export function vibrate(pattern) {
  try { if (canVibrate()) navigator.vibrate(pattern); } catch { /* unsupported */ }
}

/** Stick-slip creak: a burst of clicks with shrinking gaps, as a mono buffer. */
function creakBuffer(ac) {
  const len = Math.floor(ac.sampleRate * 0.14);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let pos = 0, gap = 0.012;
  while (pos < len) {
    const n = Math.min(len - pos, Math.floor(ac.sampleRate * 0.003));
    for (let i = 0; i < n; i++) d[pos + i] += (Math.random() * 2 - 1) * (1 - i / n);
    pos += Math.floor(ac.sampleRate * gap);
    gap = Math.max(0.004, gap * 0.82);
  }
  for (let i = 0; i < len; i++) d[i] *= Math.sin(Math.PI * i / len);
  return buf;
}

export function createFeedback(sfx = null) {
  let buf = null, gain = null, bufCtx = null;
  let creakIn = 0, pulseIn = 0;

  function creak(level) {
    const ac = sfx && !sfx.muted ? sfx.ctx() : null;
    if (!ac) return;
    if (bufCtx !== ac) { bufCtx = ac; buf = creakBuffer(ac); gain = ac.createGain(); gain.connect(sfx.out()); }
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.8 + level * 0.5 + Math.random() * 0.1;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 600 + level * 700; bp.Q.value = 4;
    src.connect(bp).connect(gain);
    gain.gain.value = 0.18 + level * 0.3;
    src.start();
  }

  return {
    /** Call from a pointerdown/keydown handler; creates or resumes the AudioContext. */
    unlock() { if (sfx) sfx.unlock(); },
    /** Per frame during a fight. `active` false silences everything. */
    tension(T, dt, active) {
      if (!active) { creakIn = 0; pulseIn = 0; return; }
      if (T >= CREAK_AT) {
        const level = Math.min(1, (T - CREAK_AT) / (100 - CREAK_AT));
        creakIn -= dt;
        if (creakIn <= 0) { creak(level); creakIn = 0.34 - 0.25 * level; }
      } else creakIn = 0;
      if (T >= PULSE_AT) {
        pulseIn -= dt;
        if (pulseIn <= 0) { vibrate(20); pulseIn = PULSE_EVERY; }
      } else pulseIn = 0;
    },
    /** One-shot cues from fight events (F: the fight, for dash vs dive). */
    cue(name, F) {
      if (sfx) sfx.cue(name, F);
      if (name === 'tell') vibrate(60);
      else if (name === 'dash') vibrate([40, 30, 40]);
      else if (name === 'twitch') vibrate(30);
      else if (name === 'caught') vibrate([30, 40, 80]);
      else if (name === 'snap' || name === 'slack' || name === 'line') vibrate(200);
      else if (name === 'gear') vibrate(20);
      else if (HAPTIC[name]) vibrate(HAPTIC[name]);
    },
  };
}
