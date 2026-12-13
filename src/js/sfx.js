// Generated sound effects (WebAudio, no files): reel ticks while holding,
// splashes, a warning blip on a telegraph, a gear chirp, fail stings and a
// short chiptune jingle on a catch (longer for rare fish and bosses).
// The AudioContext is created on the first user gesture (unlock()); the mute
// state persists in localStorage. feedback.js routes its line creak through
// ctx()/out() so mute covers it too.

const KEY = 'deep-angler-mute';
const N = s => 440 * Math.pow(2, (s - 69) / 12); // MIDI note -> Hz

function loadMuted() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

// Catch jingles, [midi note, beats]; one beat = 0.075 s. Original phrases.
const JINGLE = {
  common: [[72, 1], [76, 1], [79, 1], [84, 3]],
  uncommon: [[72, 1], [76, 1], [79, 1], [83, 1], [84, 4]],
  rare: [[74, 1], [78, 1], [81, 1], [86, 2], [81, 1], [86, 1], [90, 5]],
  epic: [[71, 1], [74, 1], [78, 1], [83, 1], [86, 2], [83, 1], [86, 1], [90, 1], [95, 6]],
  legendary: [[72, 1], [76, 1], [79, 1], [84, 1], [79, 1], [84, 1], [88, 1], [91, 2], [88, 1], [91, 1], [96, 7]],
  boss: [[67, 2], [67, 1], [67, 1], [72, 3], [70, 2], [72, 1], [74, 2], [76, 1], [79, 6]],
};
const BASS = { common: 48, uncommon: 48, rare: 50, epic: 47, legendary: 48, boss: 43 };

export function createSfx() {
  let ac = null, master = null, noiseBuf = null, muted = loadMuted();
  let tickIn = 0;

  function ready() { return ac && ac.state === 'running' && !muted; }

  function tone(f0, at, dur, { type = 'square', vol = 0.12, f1 = f0, attack = 0.004, lp = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let node = o.connect(g);
    if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node = g.connect(f); }
    node.connect(master);
    o.start(at); o.stop(at + dur + 0.02);
  }

  function noise(at, dur, { type = 'lowpass', f0 = 2000, f1 = f0, q = 0.7, vol = 0.2 } = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    s.playbackRate.value = 0.9 + Math.random() * 0.2;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(master);
    s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.02);
  }

  function splash(big = false, at = ac.currentTime) {
    noise(at, big ? 0.55 : 0.32, { f0: big ? 3200 : 2400, f1: 300, vol: big ? 0.32 : 0.2 });
    noise(at + 0.04, big ? 0.4 : 0.22, { type: 'bandpass', f0: 5000, f1: 1500, q: 1.2, vol: big ? 0.12 : 0.07 });
    tone(big ? 110 : 140, at, 0.14, { type: 'sine', vol: big ? 0.3 : 0.18, f1: 50 });
  }

  function jingle(key, at) {
    const notes = JINGLE[key] || JINGLE.common, beat = 0.075, rich = key !== 'common' && key !== 'uncommon';
    let t = at;
    for (const [m, b] of notes) {
      const d = b * beat;
      tone(N(m), t, d * 0.95 + 0.04, { type: 'square', vol: 0.07, lp: 4200 });
      if (rich) tone(N(m + 12), t + 0.012, d * 0.6 + 0.03, { type: 'triangle', vol: 0.04 });
      t += d;
    }
    const total = t - at;
    tone(N(BASS[key] || 48), at, total * 0.45, { type: 'triangle', vol: 0.12 });
    tone(N((BASS[key] || 48) + 7), at + total * 0.45, total * 0.55, { type: 'triangle', vol: 0.12 });
    if (rich) for (let k = 0; k < 5; k++) tone(N(96 + (k % 3) * 4), t + k * 0.06, 0.05, { type: 'square', vol: 0.025 });
  }

  return {
    /** Call from a user gesture; creates or resumes the AudioContext. */
    unlock() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!ac) {
          ac = new AC();
          master = ac.createGain();
          master.gain.value = muted ? 0 : 0.9;
          master.connect(ac.destination);
          const len = ac.sampleRate;
          noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
          const d = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ac.state === 'suspended') ac.resume().catch(() => {});
      } catch { ac = null; }
    },
    /** Running context or null (for feedback.js's creak). */
    ctx() { return ac && ac.state === 'running' ? ac : null; },
    out() { return master; },
    get muted() { return muted; },
    setMuted(on) {
      muted = !!on;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* blocked */ }
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ac.currentTime, 0.02);
    },
    /** Per frame: reel ticks while line comes in; `rate` is metres per second. */
    reel(dt, rate, active) {
      if (!active || rate <= 0.05) { tickIn = 0; return; }
      tickIn -= dt;
      if (tickIn > 0) return;
      tickIn = 1 / Math.min(26, 5 + rate * 4.5);
      if (!ready()) return;
      const at = ac.currentTime, p = 1 + Math.min(1, rate / 5) * 0.5;
      noise(at, 0.018, { type: 'highpass', f0: 3800 * p, vol: 0.09 });
      tone(1700 * p, at, 0.012, { vol: 0.025 });
    },
    /** One-shot cues from fight events and UI. `F` is the fight, when there is one. */
    cue(name, F) {
      if (!ready()) return;
      const at = ac.currentTime, dive = F && F.move === 'dive';
      switch (name) {
        case 'tell':
          tone(dive ? 262 : 196, at, 0.08, { vol: 0.16, lp: 1200 });
          tone(dive ? 175 : 147, at + 0.11, 0.12, { vol: 0.16, lp: 1200 });
          break;
        case 'dash':
          if (dive) {
            tone(520, at, 0.35, { type: 'sine', vol: 0.18, f1: 110 });
            for (let k = 0; k < 4; k++) tone(700 + k * 140, at + 0.08 + k * 0.07, 0.05, { type: 'sine', vol: 0.06, f1: 1100 + k * 160 });
          } else splash(false, at);
          break;
        case 'twitch': tone(660, at, 0.05, { vol: 0.06 }); break;
        case 'gear':
          tone(440, at, 0.1, { vol: 0.08, f1: 880 });
          tone(1320, at + 0.08, 0.08, { type: 'triangle', vol: 0.06 });
          break;
        case 'caught': splash(true, at); break;
        case 'snap':
          tone(340, at, 0.22, { type: 'sawtooth', vol: 0.12, f1: 70, lp: 2400 });
          noise(at, 0.08, { type: 'highpass', f0: 2500, vol: 0.12 });
          break;
        case 'slack': case 'line':
          [67, 63, 60].forEach((m, i) => tone(N(m), at + i * 0.13, 0.14, { type: 'triangle', vol: 0.12 }));
          break;
        case 'tap': tone(880, at, 0.03, { vol: 0.03 }); break;
        // ---- perfect release, combo, hook set ----
        case 'perfect': { // bright two-note ding, a step higher per combo
          const k = Math.min(7, Math.max(0, ((F && F.combo) | 0) - 1)), base = 79 + [0, 2, 4, 5, 7, 9, 11, 12][k];
          tone(N(base), at, 0.07, { vol: 0.09 });
          tone(N(base + 7), at + 0.06, 0.16, { type: 'triangle', vol: 0.1 });
          break;
        }
        case 'combo':
          [84, 88, 91, 96].forEach((m, i) => tone(N(m), at + 0.12 + i * 0.05, 0.07, { vol: 0.05 }));
          tone(N(108), at + 0.34, 0.2, { type: 'triangle', vol: 0.05 });
          break;
        case 'combo-break': tone(N(55), at, 0.16, { type: 'triangle', vol: 0.1, f1: N(48) }); break;
        case 'nibble': // a float bobbing: soft low plop
          tone(320, at, 0.07, { type: 'sine', vol: 0.12, f1: 160 });
          noise(at, 0.05, { f0: 900, vol: 0.05 });
          break;
        case 'bite': // the float goes under: splash plus a sharp alarm
          splash(false, at);
          tone(N(88), at, 0.06, { vol: 0.12 }); tone(N(93), at + 0.07, 0.1, { vol: 0.12 });
          break;
        case 'hook-perfect':
          [72, 76, 79, 84].forEach(m => tone(N(m), at, 0.3, { vol: 0.05 }));
          tone(N(96), at + 0.05, 0.25, { type: 'triangle', vol: 0.07 });
          break;
        case 'hook-good': tone(N(72), at, 0.08, { vol: 0.08 }); tone(N(79), at + 0.07, 0.14, { vol: 0.08 }); break;
        case 'hook-miss':
          tone(300, at, 0.3, { type: 'sawtooth', vol: 0.1, f1: 90, lp: 1800 });
          splash(false, at + 0.05);
          break;
        default: break;
      }
    },
    /** Catch fanfare, scheduled `delay` seconds from now. */
    jingle(fish, delay = 0) {
      if (!ready() || !fish) return;
      jingle(fish.boss ? 'boss' : fish.rarity, ac.currentTime + delay);
    },
  };
}
