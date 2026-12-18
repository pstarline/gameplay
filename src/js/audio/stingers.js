// Short musical stingers (played on the SFX bus as single voices; the facade ducks or stops the music):
// boss intro, floor clear, run victory fanfare, defeat, achievement, rarity reveals.
import { tone, hiss, ring, arp, midi } from './synth.js';
import { INST, DRUM } from './instruments.js';

const chord = (ac, o, t, inst, notes, d, v) => notes.forEach((n) => INST[inst](ac, o, t, n, d, v));

export const STINGERS = {
  // low brass swell + taiko hits + dissonant cluster, ~2.4 s
  bossIntro: (ac, o, t) => {
    chord(ac, o, t, 'brass', [36, 43, 48], 1.6, 0.9);
    chord(ac, o, t + 0.05, 'choir', [60, 61, 67], 1.8, 0.8);
    [0, 0.42, 0.84, 1.05].forEach((d, i) => DRUM.t(ac, o, t + d, i === 3 ? 1 : 0.85));
    hiss(ac, o, t, { dur: 1.4, g: 0.08, type: 'bandpass', f: 200, to: 3000, q: 1.2, a: 1 });
    tone(ac, o, t + 1.25, { f: 55, to: 30, dur: 1.1, type: 'sawtooth', g: 0.18, a: 0.01, lp: 400 });
    DRUM.c(ac, o, t + 1.25, 1);
  },
  // bright two-bar fanfare, ~2.6 s
  floorClear: (ac, o, t) => {
    const b = 0.13;
    [[72, 1], [76, 1], [79, 1], [84, 3], [83, 1], [84, 6]].reduce((at, [n, len]) => { INST.square(ac, o, t + at * b, n, len * b * 0.9, 0.9); return at + len; }, 0);
    chord(ac, o, t + 7 * b, 'brass', [60, 64, 67], 1.3, 0.8);
    [0, 2, 4, 6].forEach((s) => DRUM.s(ac, o, t + s * b * 0.5, 0.6));
    DRUM.k(ac, o, t + 7 * b, 1); DRUM.c(ac, o, t + 7 * b, 0.9);
    ring(ac, o, t + 7 * b, { f: midi(96), dur: 1.2, g: 0.05 });
  },
  // run victory: heroic I–IV–V–I fanfare with timpani roll, ~4 s
  victory: (ac, o, t) => {
    const b = 0.16;
    const mel = [[67, 1], [72, 1], [76, 1], [79, 2], [76, 1], [79, 6]];
    mel.reduce((at, [n, len]) => { INST.brass(ac, o, t + at * b, n, len * b * 0.92, 0.95); return at + len; }, 0);
    chord(ac, o, t, 'pad', [48, 55, 64], 4 * b, 0.9);
    chord(ac, o, t + 4 * b, 'pad', [53, 57, 65], 2 * b, 0.9);
    chord(ac, o, t + 6 * b, 'pad', [55, 59, 62], 1 * b, 0.9);
    chord(ac, o, t + 6 * b, 'brass', [60, 64, 67], 2.6, 0.75);
    for (let i = 0; i < 10; i++) DRUM.m(ac, o, t + 4 * b + i * 0.045, 0.3 + i * 0.05);
    DRUM.k(ac, o, t + 6 * b, 1); DRUM.c(ac, o, t + 6 * b, 1);
    arp(ac, o, t + 6 * b + 0.2, [1568, 2093, 2637, 3136], 0.07, { dur: 0.5, type: 'triangle', g: 0.05 });
  },
  // defeat: descending minor line over a low drone, ~3 s
  death: (ac, o, t) => {
    [[69, 0], [67, 0.38], [64, 0.76], [63, 1.14]].forEach(([n, at]) => INST.flute(ac, o, t + at, n, 0.5, 0.9));
    chord(ac, o, t, 'pad', [45, 52, 60], 2.2, 0.9);
    tone(ac, o, t + 1.5, { f: midi(33), dur: 1.6, type: 'triangle', g: 0.22, a: 0.02, sus: true, rel: 0.8 });
    chord(ac, o, t + 1.5, 'choir', [57, 60, 64], 1.5, 0.6);
    hiss(ac, o, t + 1.5, { dur: 1.6, g: 0.05, f: 500, to: 120, a: 0.3 });
  },
  // trophy jingle, ~1.4 s
  achievement: (ac, o, t) => {
    arp(ac, o, t, [midi(72), midi(76), midi(79), midi(84), midi(88)], 0.06, { dur: 0.3, type: 'pulse25', g: 0.07, a: 0.003 });
    chord(ac, o, t + 0.32, 'bell', [84, 88, 91], 0.9, 0.8);
    ring(ac, o, t + 0.32, { f: midi(96), dur: 1, g: 0.05 });
    hiss(ac, o, t + 0.3, { dur: 0.6, g: 0.04, type: 'highpass', f: 7000, a: 0.05 });
  },
  // rarity reveal: common → single chime, rare → blue arpeggio, epic → riser + big chord
  rarity: (ac, o, t, { rarity = 'common' } = {}) => {
    if (rarity === 'epic') {
      hiss(ac, o, t, { dur: 0.7, g: 0.1, type: 'bandpass', f: 300, to: 6000, q: 1.5, a: 0.6 });
      tone(ac, o, t, { f: 220, to: 880, dur: 0.7, type: 'sawtooth', g: 0.04, a: 0.5, lp: 2000 });
      chord(ac, o, t + 0.68, 'brass', [60, 64, 67, 71], 1.2, 0.8);
      DRUM.k(ac, o, t + 0.68, 1); DRUM.c(ac, o, t + 0.68, 0.8);
      arp(ac, o, t + 0.7, [1568, 1976, 2349, 3136, 3951], 0.05, { dur: 0.5, type: 'triangle', g: 0.05 });
      return;
    }
    if (rarity === 'rare') {
      arp(ac, o, t, [midi(76), midi(80), midi(83), midi(88)], 0.07, { dur: 0.35, type: 'triangle', g: 0.09 });
      hiss(ac, o, t, { dur: 0.5, g: 0.04, type: 'highpass', f: 6000, a: 0.1 });
      return;
    }
    ring(ac, o, t, { f: midi(84), dur: 0.5, g: 0.07, ratios: [1, 2, 3.01] });
  },
};
