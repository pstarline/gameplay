// Tiny score language → compiled bars for the sequencer.
//
// Melody: whitespace-separated tokens on a grid (default 8 per 4/4 bar, i.e. eighth notes; `res` overrides).
//   degree 1–7 of the track's scale, optional accidental prefix b/#, octave marks ' (up) , (down)
//   '-' holds the previous note one more slot, '.' is a rest, '|' is ignored (bar marker for humans).
// Chords: one roman numeral per bar (i I bII ii iio II III iii iv IV v V VI vi VII viio), 'x/y' = two per bar.
// Form entry: <section>[~][!][+n|-n]   ~ = varied repeat, ! = mirrored (melody inverted around the tonic),
//   ±n = transposed by n semitones.

export const SCALES = Object.freeze({
  minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11],
});
const CHORD = {
  i: [0, 'm'], I: [0, 'M'], bII: [1, 'M'], ii: [2, 'm'], iio: [2, 'd'], II: [2, 'M'], III: [3, 'M'], iii: [4, 'm'],
  iv: [5, 'm'], IV: [5, 'M'], v: [7, 'm'], V: [7, 'M'], VI: [8, 'M'], vi: [9, 'm'], VII: [10, 'M'], viio: [11, 'd'],
};
const QUAL = { m: [0, 3, 7], M: [0, 4, 7], d: [0, 3, 6] };

/** Semitone offset of scale degree index d (0-based, may be negative or ≥ 7) plus accidental. */
export function degSemis(scale, d, acc = 0) {
  const oct = Math.floor(d / 7); const i = ((d % 7) + 7) % 7;
  return scale[i] + 12 * oct + acc;
}

/** Parses a chord token into { root, tones } (semitones relative to the key). */
export function parseChord(tok) {
  const c = CHORD[tok];
  if (!c) throw new Error(`[score] unknown chord ${tok}`);
  return { root: c[0], tones: QUAL[c[1]].map((x) => x + c[0]) };
}

/**
 * Parses a melody string into note events on a token grid: [{ at, len, deg, acc }].
 * at/len are in grid slots from the start of the section.
 */
export function parseMelody(str) {
  const out = []; let at = 0; let last = null;
  for (const tok of str.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    if (tok === '-') { if (last) last.len++; at++; continue; }
    if (tok === '.') { last = null; at++; continue; }
    const m = /^([b#]?)([1-7])([',]*)$/.exec(tok);
    if (!m) throw new Error(`[score] bad melody token ${tok}`);
    const acc = m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0;
    let deg = Number(m[2]) - 1;
    for (const ch of m[3]) deg += ch === "'" ? 7 : -7;
    last = { at, len: 1, deg, acc }; out.push(last); at++;
  }
  return { notes: out, slots: at };
}

function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/**
 * Compiles a form (list of entries) of a track definition into bars:
 * { chords:[{at (16th step), root, tones}], lead:[{s, d, n, deg}] (by step), steps, sec, idx, last, first }
 * All pitches are absolute midi numbers.
 */
export function compile(def, form, seed = 1) {
  const scale = SCALES[def.scale] || SCALES.minor;
  const meter = def.meter || 4; const steps = meter * 4;
  const leadBase = def.root + (def.leadOct ?? 12);
  const bars = [];
  const r = rng(seed);
  form.forEach((entry, fi) => {
    const m = /^([A-Za-z]\w*?)(~?)(!?)([+-]\d+)?$/.exec(entry);
    if (!m || !def.sections[m[1]]) throw new Error(`[score] bad form entry ${entry}`);
    const sec = def.sections[m[1]]; const varied = !!m[2]; const mirror = !!m[3]; const tr = Number(m[4] || 0);
    const chords = sec.chords.trim().split(/\s+/);
    const res = sec.res || meter * 2; const per = steps / res; // 16th steps per grid slot
    const mel = parseMelody(sec.mel || '');
    chords.forEach((ctok, bi) => {
      const parts = ctok.split('/');
      const bar = {
        chords: parts.map((p, k) => { const c = parseChord(p); return { at: Math.round((k * steps) / parts.length), root: def.root + c.root + tr, tones: c.tones.map((x) => def.root + x + tr) }; }),
        lead: new Array(steps).fill(null), steps, sec: m[1], idx: bi, first: bi === 0, last: bi === chords.length - 1, entry: fi,
      };
      bars.push(bar);
    });
    const firstBar = bars.length - chords.length;
    const shift = tr + (mirror ? 12 : 0); // mirrored lines fall below the tonic: lift them an octave
    for (const nt of mel.notes) {
      const deg = mirror ? -nt.deg : nt.deg; const acc = mirror ? -nt.acc : nt.acc;
      const len = nt.len * per; const s0 = nt.at * per;
      const b = firstBar + Math.floor(s0 / steps);
      if (b >= bars.length) continue;
      const s = s0 % steps;
      const ev = { s, d: len, deg, n: leadBase + degSemis(scale, deg, acc) + shift };
      if (varied && len >= 4 && r() < 0.45) {
        // turn ornament: note, upper neighbour, note
        const half = len / 2; const q = Math.max(1, Math.floor(half / 2));
        bars[b].lead[s] = { ...ev, d: half };
        const up = { s: s + half, d: q, deg: deg + 1, n: leadBase + degSemis(scale, deg + 1) + shift };
        const back = { s: s + half + q, d: len - half - q, deg, n: ev.n };
        if (up.s < steps) bars[b].lead[up.s] = up;
        if (back.d > 0 && back.s < steps) bars[b].lead[back.s] = back;
        continue;
      }
      if (varied && len <= 2 && r() < 0.12) { ev.n += 12; ev.deg += 7; }
      if (varied && len <= 2 && r() < 0.08) continue; // breathe: drop a short note now and then
      bars[b].lead[s] = ev;
    }
  });
  return bars;
}

/** Diatonic harmony a third (two scale steps) below a lead event. */
export function thirdBelow(def, ev) {
  const scale = SCALES[def.scale] || SCALES.minor;
  return ev.n - (degSemis(scale, ev.deg) - degSemis(scale, ev.deg - 2));
}
