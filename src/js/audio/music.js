// Procedural chiptune: per-track chord progression + seeded pentatonic lead, bass, arpeggio, drums.
// A lookahead scheduler queues notes ~0.25 s ahead; switching tracks crossfades over 1.2 s.
import { tone, hiss } from './sfx.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// chords: root midi note + quality ('m' minor, 'M' major)
const TRACKS = {
  title: { bpm: 88, seed: 7, chords: [[57, 'm'], [53, 'M'], [48, 'M'], [55, 'M']], lead: 'triangle', arp: 'square', drums: 0, leadOct: 24, density: 0.55 },
  floor1: { bpm: 100, seed: 11, chords: [[50, 'm'], [48, 'M'], [50, 'm'], [57, 'm']], lead: 'square', arp: 'triangle', drums: 1, leadOct: 24, density: 0.5 },
  floor2: { bpm: 108, seed: 23, chords: [[52, 'm'], [48, 'M'], [55, 'M'], [50, 'M']], lead: 'triangle', arp: 'square', drums: 1, leadOct: 24, density: 0.6 },
  floor3: { bpm: 118, seed: 31, chords: [[59, 'm'], [55, 'M'], [50, 'M'], [57, 'M']], lead: 'square', arp: 'triangle', drums: 2, leadOct: 24, density: 0.65 },
  boss: { bpm: 140, seed: 47, chords: [[48, 'm'], [44, 'M'], [46, 'M'], [43, 'M']], lead: 'sawtooth', arp: 'square', drums: 3, leadOct: 24, density: 0.7 },
};

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function buildPattern(def) {
  const r = rng(def.seed);
  const bars = [];
  // pentatonic offsets relative to the tonic of the first chord; minor or major flavour
  const minor = def.chords[0][1] === 'm';
  const penta = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  const tonic = def.chords[0][0];
  const motif = [];
  for (let i = 0; i < 8; i++) motif.push(r() < def.density ? penta[Math.floor(r() * 5)] + (r() < 0.25 ? 12 : 0) : null);
  for (let b = 0; b < 8; b++) {
    const [root, q] = def.chords[b % def.chords.length];
    const third = q === 'm' ? 3 : 4;
    const lead = motif.map((n, i) => {
      if (b >= 4 && r() < 0.35) return r() < 0.3 ? null : penta[Math.floor(r() * 5)] + (r() < 0.2 ? 12 : 0);
      return n;
    });
    if (b % 4 === 3) { lead[6] = 0; lead[7] = null; } // phrase ends on the tonic
    bars.push({ root, chord: [0, third, 7], lead: lead.map((n) => (n == null ? null : tonic + def.leadOct + n)) });
  }
  return bars;
}

export function createMusic(ac, out) {
  let cur = null;
  let timer = 0;

  function startTrack(key) {
    const def = TRACKS[key] || TRACKS.title;
    const gain = ac.createGain(); gain.gain.value = 0.0001; gain.connect(out);
    const tr = { key, def, gain, bars: buildPattern(def), step: 0, next: ac.currentTime + 0.1 };
    gain.gain.setValueAtTime(0.0001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(1, ac.currentTime + 1.2);
    return tr;
  }

  function schedule(tr, until) {
    const spb = 60 / tr.def.bpm / 2; // eighth notes
    while (tr.next < until) {
      const t = tr.next; const bar = tr.bars[Math.floor(tr.step / 8) % tr.bars.length]; const i = tr.step % 8;
      const g = tr.gain; const d = tr.def;
      // bass: roots on 1 and 5 (boss: every eighth)
      if (d.drums >= 3 || i % 4 === 0) tone(ac, g, t, { f: midi(bar.root - 12 + (i === 4 && d.drums < 3 ? 7 : 0)), dur: spb * (d.drums >= 3 ? 0.9 : 3.5), type: 'triangle', g: 0.22 });
      // arpeggio: chord tones cycling, quiet
      const ar = bar.chord[i % 3] + (i >= 4 ? 12 : 0);
      tone(ac, g, t, { f: midi(bar.root + 12 + ar), dur: spb * 0.8, type: d.arp, g: 0.035 });
      // lead
      const n = bar.lead[i];
      if (n != null) tone(ac, g, t, { f: midi(n), dur: spb * 1.6, type: d.lead, g: d.lead === 'sawtooth' ? 0.045 : 0.06, vib: 3, vibF: 5 });
      // drums
      if (d.drums) {
        if (i % 4 === 0) tone(ac, g, t, { f: 140, to: 45, dur: 0.12, type: 'sine', g: 0.35 });
        if (d.drums >= 2 && i % 4 === 2) hiss(ac, g, t, { dur: 0.1, g: 0.08, type: 'bandpass', f: 1800, q: 0.8 });
        if (i % 2 === 1 || d.drums >= 3) hiss(ac, g, t, { dur: 0.03, g: 0.03, type: 'highpass', f: 7000 });
      }
      tr.step++; tr.next += spb;
    }
  }

  function tick() {
    if (!cur || ac.state !== 'running') return;
    if (cur.next < ac.currentTime - 0.05) cur.next = ac.currentTime + 0.05; // resumed after a stall
    schedule(cur, ac.currentTime + 0.3);
  }

  return {
    play(key) {
      if (cur && cur.key === key) return;
      if (cur) {
        const old = cur; const t = ac.currentTime;
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), t);
        old.gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
        setTimeout(() => old.gain.disconnect(), 1500);
      }
      cur = key ? startTrack(key) : null;
      if (!timer) timer = setInterval(tick, 60);
      tick();
    },
    stop() { this.play(null); },
    get key() { return cur ? cur.key : null; },
  };
}
