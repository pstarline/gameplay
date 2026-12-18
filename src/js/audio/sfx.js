// WebAudio synthesised sound effects. Every recipe is (ac, out, t0, opts) → void.
// Keys are the public cue names for audio.play(key, opts); see docs/design/audio.md.
import { tone, hiss, ring, arp } from './synth.js';
import { castSfx } from './cast.js';
import { STINGERS } from './stingers.js';

export { tone, hiss } from './synth.js'; // v1 compatibility

// Telegraphs: each move kind has its own readable shape (GDD: read, then answer).
const TELE = {
  strike: (ac, o, t) => { hiss(ac, o, t, { dur: 0.28, g: 0.16, type: 'bandpass', f: 500, to: 3200, q: 2.5, a: 0.2 }); tone(ac, o, t, { f: 392, dur: 0.07, type: 'pulse25', g: 0.05 }); },
  heavy: (ac, o, t) => { tone(ac, o, t, { f: 70, to: 48, dur: 0.6, type: 'sawtooth', g: 0.12, a: 0.2, lp: 300 }); hiss(ac, o, t, { dur: 0.6, g: 0.12, f: 180, to: 400, a: 0.3 }); tone(ac, o, t, { f: 262, dur: 0.1, type: 'pulse25', g: 0.05 }); },
  missile: (ac, o, t) => { tone(ac, o, t, { f: 500, to: 1600, dur: 0.45, type: 'sine', g: 0.07, a: 0.3, vib: 30, vibF: 14 }); hiss(ac, o, t, { dur: 0.45, g: 0.05, type: 'highpass', f: 5000, a: 0.3 }); },
  volley: (ac, o, t) => { [0, 0.1, 0.2].forEach((d, i) => tone(ac, o, t + d, { f: 900 + i * 300, to: 1500 + i * 300, dur: 0.09, type: 'sine', g: 0.06, a: 0.02 })); },
  channel: (ac, o, t) => {
    tone(ac, o, t, { f: 147, dur: 0.9, type: 'sawtooth', g: 0.05, a: 0.2, sus: true, rel: 0.25, detune: 12, lp: 900, vib: 4, vibF: 7 });
    tone(ac, o, t, { f: 220, dur: 0.9, type: 'sawtooth', g: 0.04, a: 0.25, sus: true, rel: 0.25, detune: -12, lp: 900 });
    tone(ac, o, t + 0.1, { f: 880, to: 1320, dur: 0.8, type: 'sine', g: 0.03, a: 0.5, vib: 12, vibF: 8 });
  },
  guard: (ac, o, t) => { ring(ac, o, t, { f: 420, dur: 0.35, g: 0.08, ratios: [1, 2.4, 3.9] }); hiss(ac, o, t, { dur: 0.08, g: 0.1, f: 1500 }); },
  curse: (ac, o, t) => { hiss(ac, o, t, { dur: 0.6, g: 0.08, type: 'bandpass', f: 1200, to: 300, q: 8, a: 0.15 }); tone(ac, o, t, { f: 311, to: 233, dur: 0.6, type: 'triangle', g: 0.05, a: 0.1, vib: 10, vibF: 5 }); },
};

const STATUS = {
  burn: (ac, o, t) => { for (let i = 0; i < 4; i++) hiss(ac, o, t + i * 0.04, { dur: 0.02, g: 0.06, type: 'highpass', f: 2600, a: 0.001 }); hiss(ac, o, t, { dur: 0.25, g: 0.06, f: 900 }); },
  freeze: (ac, o, t) => { ring(ac, o, t, { f: 1760, dur: 0.4, g: 0.06 }); hiss(ac, o, t, { dur: 0.1, g: 0.1, type: 'highpass', f: 5000 }); },
  chill: (ac, o, t) => tone(ac, o, t, { f: 2093, dur: 0.15, type: 'triangle', g: 0.04 }),
  shock: (ac, o, t) => tone(ac, o, t, { f: 2000, to: 300, dur: 0.07, type: 'pulse12', g: 0.06 }),
  stun: (ac, o, t) => arp(ac, o, t, [1568, 2093, 1568, 2093], 0.06, { dur: 0.08, type: 'triangle', g: 0.04 }),
  poison: (ac, o, t) => { tone(ac, o, t, { f: 180, to: 320, dur: 0.1, type: 'sine', g: 0.08 }); tone(ac, o, t + 0.08, { f: 150, to: 260, dur: 0.1, type: 'sine', g: 0.06 }); },
  smear: (ac, o, t) => { hiss(ac, o, t, { dur: 0.5, g: 0.12, type: 'bandpass', f: 400, to: 150, q: 3, a: 0.05 }); tone(ac, o, t, { f: 120, to: 70, dur: 0.4, type: 'sine', g: 0.1 }); },
};
const blip = (ac, o, t) => tone(ac, o, t, { f: 660, dur: 0.06, type: 'triangle', g: 0.04 });

export const SFX = {
  cast: castSfx,
  hit: (ac, o, t, { crit } = {}) => {
    hiss(ac, o, t, { dur: 0.07, g: 0.22, f: 3200, a: 0.001 });
    tone(ac, o, t, { f: crit ? 300 : 200, to: 70, dur: 0.1, type: 'square', g: 0.12, a: 0.001 });
    if (crit) ring(ac, o, t + 0.02, { f: 1500, dur: 0.3, g: 0.06 });
  },
  perfect: (ac, o, t) => arp(ac, o, t, [1568, 2093, 3136], 0.05, { dur: 0.3, type: 'triangle', g: 0.1 }),
  fizzle: (ac, o, t) => { hiss(ac, o, t, { dur: 0.35, g: 0.1, type: 'bandpass', f: 1400, to: 250, q: 1.5, a: 0.01 }); tone(ac, o, t, { f: 440, to: 110, dur: 0.3, type: 'triangle', g: 0.06 }); },
  telegraph: (ac, o, t, { kind } = {}) => (TELE[kind] || TELE.strike)(ac, o, t),
  // bright ring: inharmonic partials + transient + clang
  parry: (ac, o, t) => {
    ring(ac, o, t, { f: 1320, dur: 0.9, g: 0.13, ratios: [1, 2.76, 5.4, 8.93] });
    tone(ac, o, t, { f: 1760, to: 1200, dur: 0.15, type: 'pulse25', g: 0.08, a: 0.001 });
    hiss(ac, o, t, { dur: 0.06, g: 0.25, type: 'highpass', f: 4500, a: 0.001 });
    tone(ac, o, t, { f: 110, to: 60, dur: 0.12, type: 'sine', g: 0.25, a: 0.001 });
  },
  block: (ac, o, t, { leak } = {}) => {
    tone(ac, o, t, { f: 240, to: 160, dur: 0.12, type: 'square', g: 0.1, a: 0.001, lp: 1200 });
    hiss(ac, o, t, { dur: 0.12, g: 0.16, f: 1500, to: 400, a: 0.001 });
    ring(ac, o, t, { f: 620, dur: 0.25, g: 0.04, ratios: [1, 2.4] });
    if (leak > 0) tone(ac, o, t + 0.04, { f: 180, to: 90, dur: 0.12, type: 'square', g: 0.07 });
  },
  reflect: (ac, o, t, { perfect } = {}) => {
    tone(ac, o, t, { f: 600, to: 2400, dur: 0.2, type: 'triangle', g: 0.13, a: 0.003 });
    hiss(ac, o, t, { dur: 0.18, g: 0.12, type: 'bandpass', f: 1500, to: 6000, q: 2 });
    if (perfect) {
      ring(ac, o, t + 0.08, { f: 1760, dur: 1, g: 0.11 });
      arp(ac, o, t + 0.1, [1568, 2093, 2637, 3136], 0.04, { dur: 0.25, type: 'pulse25', g: 0.05 });
      tone(ac, o, t + 0.08, { f: 90, to: 40, dur: 0.3, type: 'sine', g: 0.3, a: 0.002 });
    }
  },
  interrupt: (ac, o, t, { perfect } = {}) => {
    hiss(ac, o, t, { dur: 0.16, g: 0.26, type: 'bandpass', f: 3200, to: 600, q: 2, a: 0.002 });
    tone(ac, o, t, { f: 880, to: 200, dur: 0.18, type: 'sawtooth', g: 0.09, a: 0.002 });
    tone(ac, o, t + 0.02, { f: 60, dur: 0.15, type: 'sine', g: 0.2, a: 0.002 });
    if (perfect) ring(ac, o, t + 0.1, { f: 1976, dur: 0.6, g: 0.09 });
  },
  // shatter: glass shards + low crack + falling tone
  guardBreak: (ac, o, t) => {
    for (let i = 0; i < 6; i++) hiss(ac, o, t + i * 0.025, { dur: 0.12, g: 0.1, type: 'bandpass', f: 3000 + i * 900, q: 6, a: 0.001 });
    hiss(ac, o, t, { dur: 0.3, g: 0.22, f: 2500, to: 200, a: 0.001 });
    tone(ac, o, t, { f: 160, to: 45, dur: 0.3, type: 'square', g: 0.14, a: 0.001, lp: 900 });
    ring(ac, o, t + 0.02, { f: 900, dur: 0.5, g: 0.06, ratios: [1, 2.9, 4.7] });
  },
  stamp: (ac, o, t, { quality } = {}) => {
    tone(ac, o, t, { f: 140, to: 85, dur: 0.07, type: 'sine', g: 0.2, a: 0.001 });
    hiss(ac, o, t, { dur: 0.05, g: 0.1, f: 1100, a: 0.001 });
    if (quality === 'perfect') tone(ac, o, t + 0.04, { f: 2093, dur: 0.14, type: 'triangle', g: 0.06 });
  },
  wrong: (ac, o, t) => { tone(ac, o, t, { f: 233, dur: 0.14, type: 'square', g: 0.06, lp: 1500 }); tone(ac, o, t, { f: 247, dur: 0.14, type: 'square', g: 0.06, lp: 1500 }); tone(ac, o, t + 0.14, { f: 185, to: 150, dur: 0.2, type: 'square', g: 0.07, lp: 1200 }); },
  hurt: (ac, o, t) => {
    tone(ac, o, t, { f: 130, to: 45, dur: 0.25, type: 'sine', g: 0.38, a: 0.001 });
    tone(ac, o, t, { f: 320, to: 80, dur: 0.22, type: 'sawtooth', g: 0.1, a: 0.001, lp: 1500 });
    hiss(ac, o, t, { dur: 0.2, g: 0.2, f: 2000, to: 250, a: 0.001 });
  },
  feint: (ac, o, t) => { hiss(ac, o, t, { dur: 0.25, g: 0.1, type: 'bandpass', f: 2500, to: 400, q: 2 }); tone(ac, o, t + 0.1, { f: 330, to: 262, dur: 0.15, type: 'triangle', g: 0.05 }); },
  stagger: (ac, o, t) => tone(ac, o, t, { f: 420, to: 200, dur: 0.45, type: 'triangle', g: 0.07, vib: 40, vibF: 9 }),
  status: (ac, o, t, { id } = {}) => (STATUS[id] || blip)(ac, o, t),
  kill: (ac, o, t) => { tone(ac, o, t, { f: 500, to: 1400, dur: 0.08, type: 'square', g: 0.1 }); hiss(ac, o, t + 0.04, { dur: 0.15, g: 0.13, f: 2500, to: 400 }); },
  duelWin: (ac, o, t) => { tone(ac, o, t, { f: 110, to: 40, dur: 0.4, type: 'sine', g: 0.35, a: 0.002 }); hiss(ac, o, t, { dur: 0.6, g: 0.15, f: 3000, to: 200 }); arp(ac, o, t + 0.25, [784, 1047, 1319, 1568], 0.06, { dur: 0.3, type: 'pulse25', g: 0.06 }); },
  reaction: (ac, o, t) => { arp(ac, o, t, [523, 784, 1047, 1568], 0.045, { dur: 0.16, type: 'square', g: 0.07 }); hiss(ac, o, t, { dur: 0.3, g: 0.1, f: 3000, to: 600 }); },
  combo: (ac, o, t, { n = 5 } = {}) => { const up = Math.min(6, Math.floor(n / 5)) * 2; arp(ac, o, t, [392, 523, 659, 784].map((f) => f * Math.pow(2, up / 12)), 0.04, { dur: 0.14, type: 'pulse25', g: 0.07 }); },
  reward: (ac, o, t) => { hiss(ac, o, t, { dur: 0.4, g: 0.05, type: 'highpass', f: 6000, a: 0.15 }); arp(ac, o, t, [523, 659, 784, 1047], 0.06, { dur: 0.25, type: 'triangle', g: 0.1 }); },
  'reward.pick': (ac, o, t) => { tone(ac, o, t, { f: 110, to: 60, dur: 0.15, type: 'sine', g: 0.25, a: 0.002 }); tone(ac, o, t, { f: 784, dur: 0.12, type: 'pulse25', g: 0.06 }); ring(ac, o, t + 0.06, { f: 1568, dur: 0.6, g: 0.07, ratios: [1, 2, 3.01] }); },
  learn: (ac, o, t) => { arp(ac, o, t, [784, 988, 1175, 1568, 1976], 0.06, { dur: 0.35, type: 'triangle', g: 0.1 }); hiss(ac, o, t, { dur: 0.6, g: 0.04, type: 'highpass', f: 7000, a: 0.2 }); },
  bossPhase: (ac, o, t) => {
    tone(ac, o, t, { f: 110, to: 55, dur: 0.9, type: 'sawtooth', g: 0.12, a: 0.05, lp: 800, detune: 10 });
    tone(ac, o, t, { f: 117, to: 58, dur: 0.9, type: 'sawtooth', g: 0.1, a: 0.05, lp: 800, detune: -10 });
    hiss(ac, o, t, { dur: 0.8, g: 0.12, type: 'bandpass', f: 300, to: 4000, q: 1.2, a: 0.4 });
    tone(ac, o, t + 0.6, { f: 110, to: 60, dur: 0.35, type: 'sine', g: 0.34, a: 0.002 });
  },
  beat: (ac, o, t) => tone(ac, o, t, { f: 1760, dur: 0.03, type: 'square', g: 0.03 }),
  'tutorial.step': (ac, o, t) => { ring(ac, o, t, { f: 1047, dur: 0.5, g: 0.06, ratios: [1, 2, 3.01] }); tone(ac, o, t + 0.08, { f: 1568, dur: 0.3, type: 'triangle', g: 0.05 }); },
  'ui.click': (ac, o, t) => { tone(ac, o, t, { f: 1100, to: 1500, dur: 0.04, type: 'pulse25', g: 0.05, a: 0.001 }); hiss(ac, o, t, { dur: 0.02, g: 0.05, type: 'highpass', f: 4000, a: 0.001 }); },
  'ui.back': (ac, o, t) => tone(ac, o, t, { f: 700, to: 450, dur: 0.06, type: 'pulse25', g: 0.05, a: 0.001 }),
  'ui.select': (ac, o, t) => { tone(ac, o, t, { f: 784, dur: 0.05, type: 'pulse25', g: 0.05 }); tone(ac, o, t + 0.05, { f: 1175, dur: 0.08, type: 'pulse25', g: 0.05 }); },
  'ui.reveal': (ac, o, t) => { hiss(ac, o, t, { dur: 0.8, g: 0.07, type: 'bandpass', f: 300, to: 4000, q: 2, a: 0.6 }); arp(ac, o, t + 0.7, [523, 784, 1047, 1568], 0.06, { dur: 0.4, type: 'triangle', g: 0.1 }); },
  'ui.error': (ac, o, t) => tone(ac, o, t, { f: 200, dur: 0.15, type: 'square', g: 0.06, lp: 1500 }),
  'ui.toggle': (ac, o, t, { on } = {}) => tone(ac, o, t, { f: on === false ? 660 : 990, dur: 0.05, type: 'triangle', g: 0.07 }),
  ...STINGERS,
};
// aliases
SFX['ui.tap'] = SFX['ui.click'];
SFX.bossStart = STINGERS.bossIntro;
SFX.defeat = STINGERS.death;
SFX.runVictory = STINGERS.victory;
SFX.achievementUnlock = STINGERS.achievement;

export const CUES = Object.freeze(Object.keys(SFX));
/** Approximate cue lengths (s), for ducking and tests. */
export const CUE_LEN = { bossIntro: 2.6, bossStart: 2.6, floorClear: 2.4, victory: 4, runVictory: 4, death: 3.2, defeat: 3.2, achievement: 1.4, achievementUnlock: 1.4, rarity: 1.6 };
