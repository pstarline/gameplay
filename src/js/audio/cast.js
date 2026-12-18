// Cast sounds: role (what the rune does) × element (how it sounds). 8 roles × 10 elements = 80 cues,
// composed from a role gesture (envelope, pitch motion, rhythm) and an element timbre + signature accent.
import { tone, hiss, ring, arp } from './synth.js';

const rnd = (t, i) => { const x = Math.sin(t * 9301 + i * 49297) * 233280; return x - Math.floor(x); };

// Element signature accents (ac, out, t, k).
const SIG = {
  crackle: (ac, o, t, k) => { for (let i = 0; i < 5; i++) hiss(ac, o, t + rnd(t, i) * 0.25, { dur: 0.02, g: 0.09 * k, type: 'highpass', f: 2500, a: 0.001 }); },
  chime: (ac, o, t, k) => arp(ac, o, t, [2093, 3136, 2637], 0.04, { dur: 0.25, type: 'triangle', g: 0.07 * k, a: 0.002 }),
  bubble: (ac, o, t, k) => { for (let i = 0; i < 3; i++) tone(ac, o, t + i * 0.05, { f: 300 + i * 120, to: 900 + i * 200, dur: 0.06, type: 'sine', g: 0.1 * k, a: 0.002 }); },
  whistle: (ac, o, t, k) => tone(ac, o, t, { f: 1200, to: 1900, dur: 0.25, type: 'sine', g: 0.05 * k, a: 0.04, vib: 25, vibF: 9 }),
  thud: (ac, o, t, k) => { tone(ac, o, t, { f: 95, to: 38, dur: 0.2, type: 'sine', g: 0.3 * k, a: 0.002 }); hiss(ac, o, t, { dur: 0.15, g: 0.12 * k, f: 300 }); },
  zap: (ac, o, t, k) => { tone(ac, o, t, { f: 2400, to: 200, dur: 0.08, type: 'square', g: 0.07 * k, a: 0.001 }); tone(ac, o, t + 0.04, { f: 1700, to: 260, dur: 0.07, type: 'sawtooth', g: 0.05 * k, a: 0.001 }); },
  shimmer: (ac, o, t, k) => { [1318, 1661, 1976].forEach((f, i) => tone(ac, o, t + i * 0.02, { f, dur: 0.45, type: 'sine', g: 0.045 * k, a: 0.03, vib: 6, vibF: 7 })); },
  whisper: (ac, o, t, k) => hiss(ac, o, t, { dur: 0.45, g: 0.07 * k, type: 'bandpass', f: 700, to: 420, q: 7, a: 0.12 }),
  chirp: (ac, o, t, k) => { tone(ac, o, t, { f: 2100, to: 3100, dur: 0.05, type: 'triangle', g: 0.05 * k, a: 0.002 }); tone(ac, o, t + 0.07, { f: 2400, to: 3300, dur: 0.05, type: 'triangle', g: 0.04 * k, a: 0.002 }); },
  warble: (ac, o, t, k) => tone(ac, o, t, { f: 880, to: 1760, dur: 0.22, type: 'sine', g: 0.07 * k, vib: 70, vibF: 26 }),
};

/** Element timbres: body wave + base pitch, noise texture [filter, Hz, Q], signature. */
export const EL = {
  fire: { w: 'sawtooth', f: 196, tex: ['lowpass', 1400, 0.7], sig: 'crackle', lp: 2200 },
  ice: { w: 'triangle', f: 1046, tex: ['highpass', 6000, 0.7], sig: 'chime' },
  water: { w: 'sine', f: 330, tex: ['bandpass', 900, 2], sig: 'bubble' },
  wind: { w: 'sine', f: 660, tex: ['bandpass', 1300, 4], sig: 'whistle' },
  earth: { w: 'pulse25', f: 98, tex: ['lowpass', 520, 1], sig: 'thud', lp: 900 },
  lightning: { w: 'pulse12', f: 660, tex: ['highpass', 3200, 0.7], sig: 'zap' },
  light: { w: 'sine', f: 784, tex: ['highpass', 5200, 0.7], sig: 'shimmer' },
  shadow: { w: 'sawtooth', f: 110, tex: ['lowpass', 700, 3], sig: 'whisper', lp: 900 },
  nature: { w: 'triangle', f: 523, tex: ['bandpass', 1800, 1.5], sig: 'chirp' },
  arcane: { w: 'sine', f: 440, tex: ['bandpass', 2600, 5], sig: 'warble' },
};

const body = (ac, o, t, e, x) => tone(ac, o, t, { type: e.w, lp: e.lp, ...x, f: e.f * (x.m || 1), to: x.mt ? e.f * x.mt : 0 });
const tex = (ac, o, t, e, x) => hiss(ac, o, t, { type: e.tex[0], f: e.tex[1] * (x.fm || 1), q: e.tex[2], ...x, to: x.tm ? e.tex[1] * x.tm : 0 });
const sig = (ac, o, t, e, k) => SIG[e.sig](ac, o, t, k);

/** Role gestures (ac, out, t, element def, k = quality loudness). */
export const ROLE = {
  attack: (ac, o, t, e, k) => {
    body(ac, o, t, e, { m: 1, mt: 2.2, dur: 0.16, g: 0.16 * k, a: 0.004 });
    tex(ac, o, t, e, { dur: 0.22, g: 0.18 * k, tm: 2.5, a: 0.01 });
    sig(ac, o, t + 0.04, e, k);
  },
  ward: (ac, o, t, e, k) => {
    body(ac, o, t, e, { m: 0.5, dur: 0.45, g: 0.13 * k, a: 0.04, sus: true, rel: 0.2 });
    body(ac, o, t, e, { m: 0.75, dur: 0.45, g: 0.08 * k, a: 0.06, sus: true, rel: 0.2 });
    tone(ac, o, t + 0.05, { f: e.f * 2, to: e.f * 2.5, dur: 0.5, type: 'triangle', g: 0.05 * k, a: 0.08 });
    tex(ac, o, t, e, { dur: 0.35, g: 0.08 * k, a: 0.1, tm: 1.6 });
    sig(ac, o, t + 0.1, e, k * 0.7);
  },
  reflect: (ac, o, t, e, k) => {
    tone(ac, o, t, { f: e.f * 2, dur: 0.25, type: 'triangle', g: 0.11 * k, a: 0.002 });
    tone(ac, o, t + 0.06, { f: e.f * 3, dur: 0.3, type: 'triangle', g: 0.09 * k, a: 0.002 });
    tex(ac, o, t, e, { dur: 0.12, g: 0.1 * k, fm: 1.5 });
    sig(ac, o, t + 0.05, e, k * 0.8);
  },
  interrupt: (ac, o, t, e, k) => {
    hiss(ac, o, t, { dur: 0.16, g: 0.22 * k, type: 'bandpass', f: 4200, to: 600, q: 2.5, a: 0.003 });
    body(ac, o, t, e, { m: 1.5, mt: 0.5, dur: 0.14, g: 0.12 * k, a: 0.002 });
    sig(ac, o, t + 0.06, e, k * 0.6);
  },
  break: (ac, o, t, e, k) => {
    body(ac, o, t, e, { m: 1, mt: 0.25, dur: 0.22, g: 0.17 * k, a: 0.002 });
    tone(ac, o, t + 0.03, { f: 140, to: 45, dur: 0.22, type: 'sine', g: 0.3 * k, a: 0.002 });
    hiss(ac, o, t + 0.02, { dur: 0.09, g: 0.2 * k, type: 'highpass', f: 3500, a: 0.001 });
    sig(ac, o, t + 0.06, e, k);
  },
  burst: (ac, o, t, e, k) => {
    for (let i = 0; i < 4; i++) {
      body(ac, o, t + i * 0.065, e, { m: 1 + i * 0.15, mt: 1.6 + i * 0.15, dur: 0.07, g: 0.12 * k, a: 0.002 });
      tex(ac, o, t + i * 0.065, e, { dur: 0.06, g: 0.1 * k, a: 0.002 });
    }
    sig(ac, o, t + 0.26, e, k);
  },
  curse: (ac, o, t, e, k) => {
    tone(ac, o, t, { f: e.f * 0.7, to: e.f * 0.35, dur: 0.7, type: 'sawtooth', g: 0.07 * k, a: 0.15, detune: 14, lp: 1200 });
    tone(ac, o, t, { f: e.f * 0.71, to: e.f * 0.34, dur: 0.7, type: 'sawtooth', g: 0.06 * k, a: 0.15, detune: -14, lp: 1200 });
    tex(ac, o, t, e, { dur: 0.6, g: 0.08 * k, a: 0.2, tm: 0.5 });
    sig(ac, o, t + 0.2, e, k * 0.8);
  },
  ult: (ac, o, t, e, k) => {
    [1, 1.25, 1.5, 2].forEach((m, i) => body(ac, o, t + i * 0.03, e, { m, dur: 1.1, g: 0.07 * k, a: 0.25, sus: true, rel: 0.5 }));
    hiss(ac, o, t, { dur: 0.9, g: 0.12 * k, type: 'bandpass', f: 300, to: 5000, q: 1.5, a: 0.6 });
    tone(ac, o, t + 0.55, { f: 120, to: 32, dur: 0.6, type: 'sine', g: 0.45 * k, a: 0.003 });
    hiss(ac, o, t + 0.55, { dur: 0.6, g: 0.18 * k, f: 1800, to: 200, a: 0.003 });
    ring(ac, o, t + 0.55, { f: e.f * 2, dur: 1, g: 0.08 * k });
    sig(ac, o, t + 0.55, e, k); sig(ac, o, t + 0.75, e, k * 0.7);
  },
};
export const ROLES = Object.freeze(Object.keys(ROLE));

const Q = { perfect: 1.1, good: 1, faint: 0.6 };

/** cast cue: opts { element, role ('attack' default), quality }. */
export function castSfx(ac, o, t, { element = 'arcane', role = 'attack', quality = 'good' } = {}) {
  const e = EL[element] || EL.arcane; const k = Q[quality] ?? 1;
  (ROLE[role] || ROLE.attack)(ac, o, t, e, k);
  if (quality === 'perfect') arp(ac, o, t + 0.05, [2637, 3520], 0.05, { dur: 0.2, type: 'triangle', g: 0.04, a: 0.002 });
}
