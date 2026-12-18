// Adaptive music engine: a lookahead step sequencer (16th notes, ~0.3 s ahead) that plays the
// compositions in tracks.js through per-part layer gains. Intensity (0..1) fades layers in and out;
// boss tracks switch to their phase-2 form at the next bar line; track changes crossfade quickly.
import { TRACKS, ALIAS, DEFAULT_FILL } from './tracks.js';
import { compile, thirdBelow } from './score.js';
import { INST, DRUM } from './instruments.js';

export const PARTS = Object.freeze(['pad', 'bass', 'lead', 'counter', 'arp', 'drums', 'tension']);
const LOOKAHEAD = 0.3;
const FADE_OUT = 0.5, FADE_IN = 0.35;
const PART_GAIN = { pad: 0.9, bass: 0.85, lead: 1, counter: 0.6, arp: 0.7, drums: 0.8, tension: 0.55 };

/** Resolves aliases ('floor1' → 'crypt', …). Unknown keys return null. */
export function resolveTrack(key) {
  if (key == null) return null;
  const k = ALIAS[key] || key;
  return TRACKS[k] ? k : null;
}

const fold = (n, lo) => { while (n < lo) n += 12; while (n >= lo + 12) n -= 12; return n; };
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

function layerTarget(def, part, I) {
  const th = def.layers[part] ?? 0;
  if (th <= 0) return 1;
  const x = clamp01((I - th) / 0.12);
  return x * x * (3 - 2 * x);
}

function chordAt(bar, s) {
  let c = bar.chords[0];
  for (const ch of bar.chords) if (ch.at <= s) c = ch;
  return c;
}

// ── part patterns ──
function bassNote(style, bar, s, c, I) {
  const S = bar.steps; const r = fold(c.root, 36);
  switch (style) {
    case 'root': return s === 0 ? [r, S === 12 ? 12 : 8] : (S === 16 && s === 8 ? [r + 7, 8] : null);
    case 'pulse8': return s % 2 === 0 ? [I > 0.6 && s % 4 === 2 ? r + 12 : r, 1.8] : null;
    case 'drive8': return s % 2 === 0 ? [(s === 6 || s === 14) ? r + 12 : r, 1.7] : null;
    case 'drive16': return [s % 8 === 7 ? r + 12 : r, 0.9];
    case 'gallop': return 'x.xxx.xxx.xxx.xx'[s] === 'x' ? [s % 4 === 0 ? r : r + (s === 15 ? 1 : 0), 0.9] : null;
    case 'walk': {
      if (s % 4) return null;
      const third = c.tones[1] - c.tones[0];
      const seq = [r, r + third, r + 7, r + 10];
      return [seq[(s / 4) % 4], 3.6];
    }
    case 'waltz': return s === 0 ? [r, 4] : (s === 8 && I > 0.5 ? [r + 7, 3] : null);
    default: return s === 0 ? [r, S] : null;
  }
}

function arpNotes(style, bar, s, c) {
  const t = c.tones.map((x) => fold(x, 64)).sort((a, b) => a - b);
  const wide = [t[0], t[1], t[2], t[0] + 12, t[1] + 12, t[2] + 12];
  switch (style) {
    case 'up16': return [[[t[0], t[1], t[2], t[0] + 12][s % 4]], 1];
    case 'broken8': return s % 2 ? null : [[[t[0], t[2], t[1], t[2]][(s / 2) % 4]], 2];
    case 'broken16': return [[[t[0], t[2], t[1], t[2], t[0] + 12, t[2], t[1], t[2]][s % 8]], 1];
    case 'wide16': return [[wide[[0, 1, 2, 3, 4, 5, 4, 3, 2, 1][s % 10]]], 1];
    case 'waltz': return s === 4 || s === 8 ? [t, 2] : null;
    default: return null;
  }
}

export function createMusic(ac, mix, { scheduler = true } = {}) {
  const out = mix.musicIn || mix; // accept a bare node (legacy createMusic(ac, out))
  let cur = null; let timer = 0; let intensity = 0.5; let phase = 1;
  const dying = [];
  const compiled = new Map();

  function bars(id, which) {
    const k = `${id}:${which}`;
    if (!compiled.has(k)) {
      const def = TRACKS[id];
      const form = which === 2 ? def.phase2.form : def.form;
      compiled.set(k, compile(def, form, id.length * 97 + which));
    }
    return compiled.get(k);
  }

  function startTrack(id) {
    const def = TRACKS[id]; const now = ac.currentTime;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_IN);
    gain.connect(out);
    const layers = {};
    const I = def.intensity ?? intensity;
    for (const p of PARTS) {
      const g = ac.createGain(); g.gain.value = layerTarget(def, p, I) * PART_GAIN[p];
      g.connect(gain); layers[p] = g;
    }
    let dsend = null;
    if (mix.delayIn) {
      dsend = ac.createGain(); dsend.gain.value = def.delay || 0; layers.lead.connect(dsend); dsend.connect(mix.delayIn);
      mix.delay.delayTime.setTargetAtTime(Math.min(1.2, (60 / def.bpm) * 0.75), now, 0.05);
    }
    if (mix.musicVerb) mix.musicVerb.gain.setTargetAtTime(Math.min(0.8, def.reverb ?? 0.4), now, 0.3);
    const tr = { id, def, gain, layers, dsend, list: bars(id, 1), phase: 1, pending: 0, bi: 0, st: 0, next: now + 0.08, bpm: def.bpm, fill: false };
    if (phase >= 2 && def.phase2) switchPhase(tr);
    return tr;
  }

  function stopTrack(tr) {
    const now = ac.currentTime; const g = tr.gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(0.0001, now + FADE_OUT);
    dying.push({ tr, at: now + FADE_OUT + 0.6 });
  }

  function release(tr) {
    for (const n of [tr.gain, tr.dsend, ...Object.values(tr.layers)]) { if (n) try { n.disconnect(); } catch { /* gone */ } }
  }

  function switchPhase(tr) {
    tr.list = bars(tr.id, 2); tr.phase = 2; tr.pending = 0; tr.bi = 0; tr.st = 0;
    tr.bpm = tr.def.phase2.bpm || tr.def.bpm; tr.crash = true;
  }

  function applyLayers(tr, tau = 0.6) {
    const I = effI(tr); const now = ac.currentTime;
    for (const p of PARTS) tr.layers[p].gain.setTargetAtTime(layerTarget(tr.def, p, I) * PART_GAIN[p], now, tau);
  }
  const effI = (tr) => Math.max(tr.def.intensity ?? intensity, tr.phase >= 2 ? 0.75 : 0);
  const on = (tr, p) => layerTarget(tr.def, p, effI(tr)) > 0.02;

  function step(tr, t) {
    const def = tr.def; const bar = tr.list[tr.bi]; const s = tr.st; const L = tr.layers;
    const d16 = 60 / tr.bpm / 4; const I = effI(tr); const inst = def.inst;
    const c = chordAt(bar, s);
    // pad: sustained chord on each chord change
    for (let i = 0; i < bar.chords.length; i++) {
      const ch = bar.chords[i];
      if (ch.at !== s || !on(tr, 'pad')) continue;
      const end = i + 1 < bar.chords.length ? bar.chords[i + 1].at : bar.steps;
      for (const n of ch.tones) INST[inst.pad](ac, L.pad, t, fold(n, 55), (end - s) * d16 * 0.97, 0.8);
    }
    // bass
    if (on(tr, 'bass')) {
      const b = bassNote(def.bass, bar, s, c, I);
      if (b) INST[inst.bass](ac, L.bass, t, b[0], b[1] * d16, s % 4 === 0 ? 1 : 0.8);
    }
    // lead + harmony
    const ev = bar.lead[s];
    if (ev) {
      if (on(tr, 'lead')) INST[inst.lead](ac, L.lead, t, ev.n, ev.d * d16 * 0.92, s % 4 === 0 ? 0.95 : 0.8);
      if (ev.d >= 2 && on(tr, 'counter')) INST[inst.counter](ac, L.counter, t, thirdBelow(def, ev), ev.d * d16 * 0.9, 0.7);
    }
    // arpeggio
    if (on(tr, 'arp')) {
      const a = arpNotes(def.arp, bar, s, c);
      if (a) for (const n of a[0]) INST[inst.arp](ac, L.arp, t, n, a[1] * d16 * 0.9, s % 4 === 0 ? 0.9 : 0.65);
    }
    // tension: string ostinato on the root and fifth, two octaves up
    if (on(tr, 'tension') && s % 2 === 0) {
      const r = fold(c.root, 72);
      INST.strings(ac, L.tension, t, s % 4 === 0 ? r : r + 7, d16 * 1.8, s % 8 === 0 ? 0.9 : 0.6);
    }
    // drums
    if (on(tr, 'drums') && def.drums) {
      const lvl = Math.min(def.drumLevel || 2, I >= (def.layers.drums || 0) + 0.3 || tr.phase >= 2 ? 2 : 1);
      const pat = def.drums[lvl] || def.drums[1];
      if (pat) {
        const fill = (bar.last || tr.pending) && lvl >= 1 ? (def.fill || DEFAULT_FILL) : null;
        const half = bar.steps / 2;
        for (const k in pat) {
          const src = fill && fill[k] && s >= half ? fill[k] : pat[k];
          const ch = src[s % src.length];
          if (ch && ch !== '.') DRUM[k](ac, L.drums, t, ch === 'X' ? 1 : ch === 'o' ? 0.45 : 0.78);
        }
        if (fill) for (const k in fill) if (!pat[k] && s >= half && fill[k][s] && fill[k][s] !== '.') DRUM[k](ac, L.drums, t, 0.7);
        if (s === 0 && (tr.crash || (bar.first && bar.entry > 0 && lvl >= 2))) { DRUM.c(ac, L.drums, t, 0.9); tr.crash = false; }
      }
    }
    // advance
    tr.st++;
    if (tr.st >= bar.steps) {
      tr.st = 0;
      if (tr.pending >= 2) switchPhase(tr);
      else tr.bi = (tr.bi + 1) % tr.list.length;
    }
    tr.next += d16;
  }

  function tick() {
    const now = ac.currentTime;
    for (let i = dying.length - 1; i >= 0; i--) if (now >= dying[i].at) { release(dying[i].tr); dying.splice(i, 1); }
    if (!cur || ac.state !== 'running') return;
    if (cur.next < now - 0.1) cur.next = now + 0.05; // resumed after a stall: skip, don't flood
    let guard = 64;
    while (cur.next < now + LOOKAHEAD && guard-- > 0) step(cur, cur.next);
  }

  function ensureTimer() {
    if (timer || !scheduler) return;
    timer = setInterval(tick, 50);
    if (timer && timer.unref) timer.unref();
  }

  return {
    /** Starts (crossfades to) a track; null/unknown stops the music. */
    play(key) {
      const id = resolveTrack(key);
      if (cur && cur.id === id) return;
      if (cur) stopTrack(cur);
      cur = id ? startTrack(id) : null;
      ensureTimer();
      tick();
    },
    stop() { this.play(null); },
    setIntensity(v) {
      intensity = clamp01(v);
      if (cur) applyLayers(cur);
    },
    /** Boss phase (1 or 2+). Phase 2 takes effect at the next bar line on tracks that have one. */
    setPhase(n) {
      phase = n >= 2 ? 2 : 1;
      if (!cur) return;
      if (phase >= 2 && cur.def.phase2 && cur.phase < 2) { cur.pending = 2; applyLayers(cur, 0.3); }
      if (phase < 2 && cur.phase >= 2) { cur.list = bars(cur.id, 1); cur.phase = 1; cur.bi = 0; cur.st = 0; cur.bpm = cur.def.bpm; applyLayers(cur); }
    },
    tick,
    dispose() { if (timer) clearInterval(timer); timer = 0; if (cur) { stopTrack(cur); cur = null; } for (const d of dying.splice(0)) release(d.tr); },
    get key() { return cur ? cur.id : null; },
    get intensity() { return intensity; },
    get phase() { return cur ? cur.phase : phase; },
    get layers() { if (!cur) return {}; const o = {}; for (const p of PARTS) o[p] = layerTarget(cur.def, p, effI(cur)); return o; },
  };
}
