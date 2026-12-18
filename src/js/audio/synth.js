// Low-level WebAudio building blocks shared by SFX, music, stingers and ambience.
// Every note disconnects its own nodes when its sources end, so nothing finished stays in the graph.
// While a voice collector is set (see mixer.js), each source is also registered with it so the voice
// manager can steal (fade + stop) a whole SFX at once.

/** Hard ceiling for any single envelope peak (gain staging; the limiter sits after the buses). */
export const GMAX = 0.6;

let collector = null;
/** Sets (or clears with null) the voice that receives the sources created next. */
export function collect(voice) { collector = voice; }

const cache = new WeakMap();
function bag(ac) {
  let b = cache.get(ac);
  if (!b) { b = { waves: {}, noise: null, ir: null, curve: null }; cache.set(ac, b); }
  return b;
}

/** 2 s of deterministic white noise (looped by hiss()). */
export function noiseBuffer(ac) {
  const b = bag(ac);
  if (!b.noise) {
    const n = Math.floor(ac.sampleRate * 2);
    b.noise = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.noise.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x3fffffff - 1; }
  }
  return b.noise;
}

/** Synthetic stereo room impulse (exponentially decaying noise) for the shared reverb. */
export function impulse(ac, sec = 1.8, decay = 3) {
  const b = bag(ac);
  if (!b.ir) {
    const n = Math.floor(ac.sampleRate * sec);
    b.ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.ir.getChannelData(c);
      let s = 777 + c * 31;
      for (let i = 0; i < n; i++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const k = i / n;
        d[i] = (s / 0x3fffffff - 1) * Math.pow(1 - k, decay) * (i < 40 ? i / 40 : 1);
      }
    }
  }
  return b.ir;
}

/** tanh soft-clip curve for the final safety stage. */
export function softClipCurve(ac) {
  const b = bag(ac);
  if (!b.curve) {
    const n = 2048; b.curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; b.curve[i] = Math.tanh(x * 1.2) / Math.tanh(1.2); }
  }
  return b.curve;
}

// Custom periodic waves: NES-style pulse widths, a drawbar organ, a nasal reed and a hollow "choir".
const WAVE_DEF = {
  pulse12: { pulse: 0.125 }, pulse25: { pulse: 0.25 }, pulse50: { pulse: 0.5 },
  organ: { h: [1, 0.8, 0.45, 0.5, 0, 0.25, 0, 0.18] },
  reed: { h: [0.4, 1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08] },
  choir: { h: [1, 0.35, 0.55, 0.2, 0.3, 0.08, 0.12] },
};
export const WAVES = Object.freeze(Object.keys(WAVE_DEF));

export function wave(ac, name) {
  const b = bag(ac);
  if (b.waves[name]) return b.waves[name];
  const def = WAVE_DEF[name]; const n = 24;
  const re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    if (def.pulse) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * def.pulse);
    else im[k] = def.h[k - 1] || 0;
  }
  b.waves[name] = ac.createPeriodicWave(re, im, { disableNormalization: false });
  return b.waves[name];
}

function setType(ac, o, type) {
  if (WAVE_DEF[type]) o.setPeriodicWave(wave(ac, type)); else o.type = type;
}

const fin = (v, d) => (Number.isFinite(v) ? v : d);

/** Registers a note: disconnect all nodes when the last source ends; feed the active voice collector. */
export function own(nodes, srcs, end) {
  let left = srcs.length;
  const done = () => {
    if (--left > 0) return;
    for (const n of nodes) { try { n.disconnect(); } catch { /* already gone */ } }
  };
  for (const s of srcs) s.onended = done;
  if (collector) collector.add(srcs, end);
}

/**
 * Amplitude envelope on a gain param.
 *  percussive (default): attack a → exponential decay to silence at t+dur.
 *  sus: attack a → hold g until t+dur → release rel.
 * Returns the time the envelope is silent.
 */
export function envelope(p, t, { g, a = 0.005, dur = 0.15, sus = false, rel = 0.08 }) {
  g = Math.min(GMAX, Math.max(0.0002, fin(g, 0.1)));
  a = Math.max(0.001, Math.min(a, dur * 0.9));
  p.setValueAtTime(0.0001, t);
  if (sus) {
    p.linearRampToValueAtTime(g, t + a);
    p.setValueAtTime(g, t + Math.max(a, dur));
    p.exponentialRampToValueAtTime(0.0001, t + Math.max(a, dur) + rel);
    return t + Math.max(a, dur) + rel;
  }
  p.exponentialRampToValueAtTime(g, t + a);
  p.exponentialRampToValueAtTime(0.0001, t + dur);
  return t + dur;
}

/**
 * Oscillator note. Options:
 *  f, to (slide target), dur, type (OscillatorType or a WAVES name), g, a, sus, rel, detune,
 *  vib (Hz depth), vibF, vibDelay, lp (lowpass Hz), lpTo (filter sweep target), q, hp (highpass Hz), pan.
 */
export function tone(ac, out, t, o = {}) {
  const f = Math.max(20, fin(o.f, 440)); const dur = Math.max(0.01, fin(o.dur, 0.15));
  t = fin(t, ac.currentTime);
  const osc = ac.createOscillator(); const e = ac.createGain();
  const nodes = [osc, e]; const srcs = [osc];
  setType(ac, osc, o.type || 'square');
  osc.frequency.setValueAtTime(f, t);
  if (o.detune) osc.detune.setValueAtTime(o.detune, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.slide || dur));
  const end = envelope(e.gain, t, { g: o.g ?? 0.2, a: o.a, dur, sus: o.sus, rel: o.rel });
  const stop = end + 0.03;
  if (o.vib) {
    const l = ac.createOscillator(); const lg = ac.createGain();
    l.frequency.setValueAtTime(o.vibF || 6, t);
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(o.vib, t + (o.vibDelay || 0.001));
    l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(stop);
    nodes.push(l, lg); srcs.push(l);
  }
  let head = osc;
  if (o.lp) {
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(o.lp, t); fl.Q.value = o.q || 0.7;
    if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(Math.max(40, o.lpTo), t + (o.lpT || dur));
    head.connect(fl); head = fl; nodes.push(fl);
  }
  if (o.hp) {
    const fl = ac.createBiquadFilter(); fl.type = 'highpass'; fl.frequency.setValueAtTime(o.hp, t);
    head.connect(fl); head = fl; nodes.push(fl);
  }
  head.connect(e);
  e.connect(out);
  osc.start(t); osc.stop(stop);
  own(nodes, srcs, stop);
  return stop;
}

/** Filtered noise burst with optional filter sweep. Options: dur, g, type, f, to, q, a, sus, rel. */
export function hiss(ac, out, t, o = {}) {
  const dur = Math.max(0.01, fin(o.dur, 0.15));
  t = fin(t, ac.currentTime);
  const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac); s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = o.type || 'lowpass';
  fl.frequency.setValueAtTime(Math.max(30, fin(o.f, 2000)), t); fl.Q.value = o.q || 1;
  if (o.to) fl.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + dur);
  const e = ac.createGain();
  const end = envelope(e.gain, t, { g: o.g ?? 0.2, a: o.a, dur, sus: o.sus, rel: o.rel });
  const stop = end + 0.03;
  s.connect(fl); fl.connect(e); e.connect(out);
  s.start(t, (t * 7.31) % 1.5); s.stop(stop);
  own([s, fl, e], [s], stop);
  return stop;
}

/** Several tones from one call: notes = [f...] at `step` spacing. */
export function arp(ac, out, t, notes, step, o) {
  let end = t;
  notes.forEach((f, i) => { end = Math.max(end, tone(ac, out, t + i * step, { ...o, f })); });
  return end;
}

/** Inharmonic metallic ring (bells, parries, chimes). ratios relative to f. */
export function ring(ac, out, t, { f = 1200, dur = 0.6, g = 0.12, ratios = [1, 2.76, 5.4, 8.93], a = 0.002 } = {}) {
  let end = t;
  ratios.forEach((r, i) => { end = Math.max(end, tone(ac, out, t, { f: f * r, dur: dur / (1 + i * 0.6), type: 'sine', g: g / (1 + i * 0.8), a })); });
  return end;
}

export const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
