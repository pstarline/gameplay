// Music instruments: (ac, out, t, note (midi), dur (s), vel 0..1) → end time. Built on synth.js.
// Chip voices (pulse/triangle) for identity, a few warmer layers (organ, pad, choir, harpsichord)
// for the dark-fantasy colour, and a drum kit.
import { tone, hiss, ring, midi } from './synth.js';

const V = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8);

export const INST = {
  // ── leads ──
  pulse25: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'pulse25', g: 0.075 * V(v), a: 0.006, sus: true, rel: 0.09, vib: 4, vibF: 5.5, vibDelay: 0.18, lp: 5200 }),
  pulse12: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'pulse12', g: 0.06 * V(v), a: 0.004, sus: true, rel: 0.06, vib: 3, vibF: 6, vibDelay: 0.2, lp: 6000 }),
  square: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'pulse50', g: 0.06 * V(v), a: 0.005, sus: true, rel: 0.08, vib: 4, vibF: 5, vibDelay: 0.2, lp: 4200 }),
  sawLead: (ac, o, t, n, d, v) => {
    tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.045 * V(v), a: 0.01, sus: true, rel: 0.1, detune: 6, lp: 3200, vib: 5, vibF: 5.5, vibDelay: 0.15 });
    return tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.035 * V(v), a: 0.01, sus: true, rel: 0.1, detune: -6, lp: 3200 });
  },
  flute: (ac, o, t, n, d, v) => {
    hiss(ac, o, t, { dur: Math.min(0.12, d), g: 0.02 * V(v), type: 'bandpass', f: midi(n) * 2, q: 4 });
    return tone(ac, o, t, { f: midi(n), dur: d, type: 'triangle', g: 0.11 * V(v), a: 0.03, sus: true, rel: 0.12, vib: 5, vibF: 5, vibDelay: 0.25 });
  },
  bell: (ac, o, t, n, d, v) => ring(ac, o, t, { f: midi(n), dur: Math.max(0.6, d * 1.5), g: 0.11 * V(v), ratios: [1, 2, 3.01, 4.2] }),
  musicbox: (ac, o, t, n, d, v) => ring(ac, o, t, { f: midi(n), dur: Math.max(0.8, d * 2), g: 0.1 * V(v), ratios: [1, 3.98, 2.76] }),
  harpsi: (ac, o, t, n, d, v) => {
    tone(ac, o, t, { f: midi(n) * 2, dur: 0.12, type: 'pulse12', g: 0.025 * V(v), a: 0.001 });
    return tone(ac, o, t, { f: midi(n), dur: Math.min(0.6, d + 0.25), type: 'pulse25', g: 0.06 * V(v), a: 0.001, lp: 4000, lpTo: 900 });
  },
  brass: (ac, o, t, n, d, v) => {
    tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.06 * V(v), a: 0.03, sus: true, rel: 0.12, detune: 5, lp: 500, lpTo: 2600, lpT: 0.12, vib: 4, vibF: 5, vibDelay: 0.25 });
    return tone(ac, o, t, { f: midi(n), dur: d, type: 'pulse25', g: 0.035 * V(v), a: 0.03, sus: true, rel: 0.12, detune: -5, lp: 2200 });
  },
  // ── pads / chords (sustained for the whole duration) ──
  organ: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'organ', g: 0.035 * V(v), a: 0.08, sus: true, rel: 0.3, vib: 1.5, vibF: 6.5, lp: 2600 }),
  pad: (ac, o, t, n, d, v) => {
    tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.022 * V(v), a: 0.35, sus: true, rel: 0.6, detune: 9, lp: 1100, q: 0.5 });
    return tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.022 * V(v), a: 0.35, sus: true, rel: 0.6, detune: -9, lp: 1100, q: 0.5 });
  },
  choir: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'choir', g: 0.03 * V(v), a: 0.4, sus: true, rel: 0.7, vib: 3, vibF: 5, vibDelay: 0.3, lp: 1800 }),
  reedPad: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'reed', g: 0.024 * V(v), a: 0.15, sus: true, rel: 0.4, lp: 1600 }),
  // ── bass ──
  bassTri: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'triangle', g: 0.2 * V(v), a: 0.004, sus: true, rel: 0.05 }),
  bassPulse: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: d, type: 'pulse25', g: 0.07 * V(v), a: 0.004, sus: true, rel: 0.05, lp: 900, q: 1.5 }),
  bassSaw: (ac, o, t, n, d, v) => {
    tone(ac, o, t, { f: midi(n) / 2, dur: d, type: 'sine', g: 0.12 * V(v), a: 0.004, sus: true, rel: 0.05 });
    return tone(ac, o, t, { f: midi(n), dur: d, type: 'sawtooth', g: 0.06 * V(v), a: 0.004, sus: true, rel: 0.05, lp: 1400, lpTo: 300, lpT: Math.min(d, 0.25), q: 3 });
  },
  // ── arps / ostinato ──
  arpPulse: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: Math.min(d, 0.2), type: 'pulse12', g: 0.04 * V(v), a: 0.002, lp: 5000 }),
  arpTri: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: Math.min(d, 0.22), type: 'triangle', g: 0.07 * V(v), a: 0.002 }),
  pluck: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: Math.min(0.5, d + 0.1), type: 'sawtooth', g: 0.05 * V(v), a: 0.002, lp: 3500, lpTo: 400, q: 2 }),
  strings: (ac, o, t, n, d, v) => tone(ac, o, t, { f: midi(n), dur: Math.min(d, 0.18), type: 'sawtooth', g: 0.03 * V(v), a: 0.005, lp: 2400, detune: 4 }),
};

// ── drums: (ac, out, t, vel) ──
export const DRUM = {
  k: (ac, o, t, v) => { tone(ac, o, t, { f: 150, to: 42, slide: 0.12, dur: 0.22, type: 'sine', g: 0.42 * V(v), a: 0.002 }); hiss(ac, o, t, { dur: 0.02, g: 0.05 * V(v), f: 3000 }); },
  s: (ac, o, t, v) => { hiss(ac, o, t, { dur: 0.14, g: 0.14 * V(v), type: 'bandpass', f: 2200, q: 0.9 }); tone(ac, o, t, { f: 220, to: 160, dur: 0.08, type: 'triangle', g: 0.12 * V(v), a: 0.002 }); },
  h: (ac, o, t, v) => hiss(ac, o, t, { dur: 0.035, g: 0.045 * V(v), type: 'highpass', f: 8000, a: 0.001 }),
  o: (ac, o, t, v) => hiss(ac, o, t, { dur: 0.22, g: 0.04 * V(v), type: 'highpass', f: 7000, a: 0.002 }),
  r: (ac, o, t, v) => tone(ac, o, t, { f: 1700, dur: 0.04, type: 'triangle', g: 0.06 * V(v), a: 0.001 }), // rim / woodblock
  t: (ac, o, t, v) => { tone(ac, o, t, { f: 110, to: 60, dur: 0.35, type: 'sine', g: 0.34 * V(v), a: 0.002 }); hiss(ac, o, t, { dur: 0.08, g: 0.06 * V(v), f: 700 }); }, // taiko
  m: (ac, o, t, v) => tone(ac, o, t, { f: 180, to: 120, dur: 0.18, type: 'sine', g: 0.22 * V(v), a: 0.002 }), // tom
  c: (ac, o, t, v) => hiss(ac, o, t, { dur: 1.1, g: 0.05 * V(v), type: 'highpass', f: 5000, a: 0.003 }), // crash
  p: (ac, o, t, v) => { hiss(ac, o, t, { dur: 0.09, g: 0.1 * V(v), type: 'bandpass', f: 1300, q: 1.2 }); hiss(ac, o, t + 0.012, { dur: 0.07, g: 0.07 * V(v), type: 'bandpass', f: 1500, q: 1.2 }); }, // clap
};

/** Plays an instrument by name; unknown names fall back to pulse25. */
export function play(name, ac, out, t, n, d, v) {
  return (INST[name] || INST.pulse25)(ac, out, t, n, d, v);
}
