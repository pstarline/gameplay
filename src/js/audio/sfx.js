// WebAudio synthesised sound effects. Every recipe is (ac, out, t0, opts) → void.

let noiseBuf = null;
function noise(ac) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
  }
  return noiseBuf;
}

/** Oscillator note with an exponential decay envelope and optional pitch slide. */
export function tone(ac, out, t, { f = 440, to = 0, dur = 0.15, type = 'square', g = 0.2, a = 0.005, vib = 0, vibF = 0, detune = 0 } = {}) {
  const o = ac.createOscillator(); const e = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  if (vib) { const l = ac.createOscillator(); const lg = ac.createGain(); l.frequency.value = vibF || 6; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
  e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a);
  e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(e).connect(out); o.start(t); o.stop(t + dur + 0.05);
}

/** Filtered noise burst with optional filter sweep. */
export function hiss(ac, out, t, { dur = 0.15, g = 0.2, type = 'lowpass', f = 2000, to = 0, q = 1, a = 0.005 } = {}) {
  const s = ac.createBufferSource(); s.buffer = noise(ac); s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  const e = ac.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a);
  e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(e).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

const arp = (ac, out, t, notes, step, o) => notes.forEach((f, i) => tone(ac, out, t + i * step, { f, ...o }));

// Per-element cast timbres (distinct families so each element is recognisable by ear).
const CAST = {
  fire: (ac, o, t, k) => { hiss(ac, o, t, { dur: 0.28, g: 0.28 * k, f: 500, to: 3000, q: 0.7 }); tone(ac, o, t, { f: 180, to: 90, dur: 0.22, type: 'sawtooth', g: 0.12 * k }); },
  ice: (ac, o, t, k) => { arp(ac, o, t, [1568, 2093, 2637], 0.035, { dur: 0.18, type: 'triangle', g: 0.14 * k }); hiss(ac, o, t, { dur: 0.12, g: 0.08 * k, type: 'highpass', f: 6000 }); },
  water: (ac, o, t, k) => { tone(ac, o, t, { f: 260, to: 720, dur: 0.16, type: 'sine', g: 0.3 * k, vib: 30, vibF: 18 }); tone(ac, o, t + 0.07, { f: 420, to: 900, dur: 0.1, type: 'sine', g: 0.15 * k }); },
  wind: (ac, o, t, k) => { hiss(ac, o, t, { dur: 0.3, g: 0.3 * k, type: 'bandpass', f: 400, to: 2400, q: 3, a: 0.04 }); },
  earth: (ac, o, t, k) => { tone(ac, o, t, { f: 110, to: 40, dur: 0.25, type: 'square', g: 0.22 * k }); hiss(ac, o, t, { dur: 0.2, g: 0.2 * k, f: 400, to: 100 }); },
  lightning: (ac, o, t, k) => { tone(ac, o, t, { f: 2200, to: 180, dur: 0.12, type: 'square', g: 0.12 * k }); hiss(ac, o, t, { dur: 0.16, g: 0.18 * k, type: 'highpass', f: 3000 }); tone(ac, o, t + 0.05, { f: 1600, to: 300, dur: 0.08, type: 'sawtooth', g: 0.08 * k }); },
  light: (ac, o, t, k) => { [880, 1109, 1319].forEach((f) => tone(ac, o, t, { f, dur: 0.45, type: 'sine', g: 0.09 * k, a: 0.02 })); },
  shadow: (ac, o, t, k) => { tone(ac, o, t, { f: 150, to: 70, dur: 0.35, type: 'sawtooth', g: 0.12 * k, a: 0.12, detune: 15 }); tone(ac, o, t, { f: 151, to: 69, dur: 0.35, type: 'sawtooth', g: 0.1 * k, a: 0.12, detune: -15 }); },
  nature: (ac, o, t, k) => { tone(ac, o, t, { f: 523, dur: 0.12, type: 'triangle', g: 0.2 * k }); tone(ac, o, t + 0.07, { f: 784, dur: 0.18, type: 'triangle', g: 0.18 * k }); hiss(ac, o, t, { dur: 0.1, g: 0.05 * k, type: 'bandpass', f: 1500 }); },
  arcane: (ac, o, t, k) => { tone(ac, o, t, { f: 660, to: 1320, dur: 0.25, type: 'sine', g: 0.2 * k, vib: 80, vibF: 28 }); tone(ac, o, t, { f: 330, to: 660, dur: 0.25, type: 'triangle', g: 0.08 * k }); },
};

export const SFX = {
  cast: (ac, o, t, { element = 'arcane', quality = 'good' } = {}) => (CAST[element] || CAST.arcane)(ac, o, t, quality === 'faint' ? 0.6 : 1),
  hit: (ac, o, t, { crit } = {}) => { hiss(ac, o, t, { dur: 0.06, g: 0.25, f: 3000 }); tone(ac, o, t, { f: crit ? 320 : 220, to: 80, dur: 0.08, type: 'square', g: 0.12 }); },
  perfect: (ac, o, t) => arp(ac, o, t, [1568, 2093, 3136], 0.05, { dur: 0.3, type: 'triangle', g: 0.12 }),
  fizzle: (ac, o, t) => { tone(ac, o, t, { f: 420, to: 90, dur: 0.3, type: 'sawtooth', g: 0.08 }); hiss(ac, o, t + 0.05, { dur: 0.25, g: 0.1, f: 900, to: 200 }); },
  // telegraph: a two-note warning whose pitch tells the move family (strike low, missile high, channel hum)
  telegraph: (ac, o, t, { kind } = {}) => {
    if (kind === 'channel') { tone(ac, o, t, { f: 196, to: 392, dur: 0.5, type: 'sawtooth', g: 0.06, a: 0.08, vib: 8, vibF: 9 }); return; }
    if (kind === 'guard') { tone(ac, o, t, { f: 330, dur: 0.12, type: 'square', g: 0.06 }); hiss(ac, o, t, { dur: 0.1, g: 0.08, f: 1200 }); return; }
    const f = kind === 'missile' || kind === 'volley' ? 1318 : kind === 'heavy' ? 523 : 784;
    tone(ac, o, t, { f, dur: 0.07, type: 'square', g: 0.06 }); tone(ac, o, t + 0.1, { f: f * 1.25, dur: 0.09, type: 'square', g: 0.06 });
  },
  parry: (ac, o, t) => { tone(ac, o, t, { f: 1760, to: 1200, dur: 0.18, type: 'square', g: 0.12 }); tone(ac, o, t, { f: 2637, dur: 0.35, type: 'triangle', g: 0.1 }); hiss(ac, o, t, { dur: 0.08, g: 0.25, type: 'highpass', f: 4000 }); },
  block: (ac, o, t) => { tone(ac, o, t, { f: 260, to: 180, dur: 0.12, type: 'square', g: 0.12 }); hiss(ac, o, t, { dur: 0.1, g: 0.18, f: 1800, to: 500 }); },
  reflect: (ac, o, t, { perfect } = {}) => { tone(ac, o, t, { f: 600, to: 2400, dur: 0.18, type: 'triangle', g: 0.14 }); if (perfect) arp(ac, o, t + 0.1, [1568, 2093, 2637], 0.04, { dur: 0.2, type: 'square', g: 0.06 }); },
  interrupt: (ac, o, t, { perfect } = {}) => { hiss(ac, o, t, { dur: 0.16, g: 0.3, type: 'bandpass', f: 3000, to: 600, q: 2 }); tone(ac, o, t, { f: 880, to: 220, dur: 0.2, type: 'sawtooth', g: 0.1 }); if (perfect) tone(ac, o, t + 0.12, { f: 1976, dur: 0.25, type: 'triangle', g: 0.1 }); },
  guardBreak: (ac, o, t) => { hiss(ac, o, t, { dur: 0.25, g: 0.3, f: 2500, to: 200 }); tone(ac, o, t, { f: 140, to: 60, dur: 0.25, type: 'square', g: 0.16 }); },
  stamp: (ac, o, t, { quality } = {}) => { tone(ac, o, t, { f: 140, to: 90, dur: 0.06, type: 'square', g: 0.14 }); hiss(ac, o, t, { dur: 0.05, g: 0.12, f: 900 }); if (quality === 'perfect') tone(ac, o, t + 0.04, { f: 2093, dur: 0.12, type: 'triangle', g: 0.07 }); },
  wrong: (ac, o, t) => { tone(ac, o, t, { f: 233, dur: 0.12, type: 'square', g: 0.08 }); tone(ac, o, t + 0.12, { f: 220, dur: 0.18, type: 'square', g: 0.08 }); },
  hurt: (ac, o, t) => { tone(ac, o, t, { f: 320, to: 70, dur: 0.22, type: 'square', g: 0.2 }); hiss(ac, o, t, { dur: 0.15, g: 0.2, f: 1500, to: 300 }); },
  kill: (ac, o, t) => { tone(ac, o, t, { f: 500, to: 1400, dur: 0.08, type: 'square', g: 0.12 }); hiss(ac, o, t + 0.04, { dur: 0.15, g: 0.15, f: 2500, to: 400 }); },
  reaction: (ac, o, t) => { arp(ac, o, t, [523, 784, 1047, 1568], 0.045, { dur: 0.16, type: 'square', g: 0.08 }); hiss(ac, o, t, { dur: 0.3, g: 0.12, f: 3000, to: 600 }); },
  combo: (ac, o, t) => arp(ac, o, t, [392, 523, 659, 784, 1047], 0.04, { dur: 0.14, type: 'square', g: 0.08 }),
  reward: (ac, o, t) => arp(ac, o, t, [523, 659, 784, 1047], 0.07, { dur: 0.25, type: 'triangle', g: 0.15 }),
  learn: (ac, o, t) => { arp(ac, o, t, [784, 988, 1175, 1568, 1976], 0.06, { dur: 0.35, type: 'triangle', g: 0.12 }); hiss(ac, o, t, { dur: 0.6, g: 0.04, type: 'highpass', f: 7000, a: 0.2 }); },
  bossStart: (ac, o, t) => { tone(ac, o, t, { f: 65, dur: 1.4, type: 'sawtooth', g: 0.18, a: 0.2 }); tone(ac, o, t, { f: 98, dur: 1.4, type: 'sawtooth', g: 0.1, a: 0.2 }); [0, 0.35, 0.7].forEach((d) => { tone(ac, o, t + d, { f: 120, to: 40, dur: 0.25, type: 'sine', g: 0.4 }); hiss(ac, o, t + d, { dur: 0.1, g: 0.15, f: 800 }); }); },
  bossPhase: (ac, o, t) => { tone(ac, o, t, { f: 220, to: 110, dur: 0.5, type: 'sawtooth', g: 0.12 }); hiss(ac, o, t, { dur: 0.5, g: 0.12, f: 400, to: 4000 }); },
  victory: (ac, o, t) => { arp(ac, o, t, [523, 659, 784, 1047], 0.12, { dur: 0.3, type: 'square', g: 0.1 }); [523, 659, 784, 1047].forEach((f) => tone(ac, o, t + 0.55, { f, dur: 1.2, type: 'triangle', g: 0.08, a: 0.02 })); },
  death: (ac, o, t) => arp(ac, o, t, [392, 330, 262, 196], 0.18, { dur: 0.4, type: 'triangle', g: 0.15 }),
  floorClear: (ac, o, t) => arp(ac, o, t, [523, 784, 659, 1047], 0.1, { dur: 0.3, type: 'square', g: 0.08 }),
  beat: (ac, o, t) => tone(ac, o, t, { f: 1760, dur: 0.03, type: 'square', g: 0.03 }),
  'ui.click': (ac, o, t) => tone(ac, o, t, { f: 880, to: 1320, dur: 0.05, type: 'square', g: 0.06 }),
  'ui.back': (ac, o, t) => tone(ac, o, t, { f: 660, to: 440, dur: 0.06, type: 'square', g: 0.06 }),
  'ui.select': (ac, o, t) => { tone(ac, o, t, { f: 784, dur: 0.05, type: 'square', g: 0.06 }); tone(ac, o, t + 0.05, { f: 1175, dur: 0.08, type: 'square', g: 0.06 }); },
  'ui.reveal': (ac, o, t) => { hiss(ac, o, t, { dur: 0.8, g: 0.08, type: 'bandpass', f: 300, to: 4000, q: 2, a: 0.6 }); arp(ac, o, t + 0.7, [523, 784, 1047, 1568], 0.06, { dur: 0.4, type: 'triangle', g: 0.12 }); },
  'ui.error': (ac, o, t) => tone(ac, o, t, { f: 200, dur: 0.15, type: 'square', g: 0.08 }),
};
