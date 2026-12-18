// Floor ambience, mixed low under the music: crypt drips + low room rumble, library page rustles +
// candle ticks, tower wind (a filtered noise bed with slow gusts) + distant thunder.
// Random one-shots are scheduled from tick(); the bed is one looping noise source per theme.
import { tone, hiss, noiseBuffer } from './synth.js';

export const THEMES = Object.freeze(['crypt', 'library', 'tower']);

const EVENTS = {
  crypt: [
    { every: [1.4, 4], fn: (ac, o, t, r) => { const f = 900 + r * 900; tone(ac, o, t, { f, to: f * 0.55, dur: 0.07, type: 'sine', g: 0.09, a: 0.002 }); tone(ac, o, t + 0.09, { f: f * 1.3, to: f * 0.8, dur: 0.05, type: 'sine', g: 0.035, a: 0.002 }); } },
    { every: [9, 18], fn: (ac, o, t) => hiss(ac, o, t, { dur: 2.2, g: 0.05, type: 'bandpass', f: 250, to: 140, q: 3, a: 0.8 }) }, // distant groan
  ],
  library: [
    { every: [2.5, 6], fn: (ac, o, t, r) => { const n = 3 + Math.floor(r * 3); for (let i = 0; i < n; i++) hiss(ac, o, t + i * 0.045, { dur: 0.05, g: 0.05, type: 'bandpass', f: 2600 + i * 300, q: 1.2, a: 0.004 }); } },
    { every: [0.9, 2.2], fn: (ac, o, t) => hiss(ac, o, t, { dur: 0.012, g: 0.035, type: 'highpass', f: 3000, a: 0.001 }) }, // candle crackle
  ],
  tower: [
    { every: [14, 28], fn: (ac, o, t) => { hiss(ac, o, t, { dur: 3, g: 0.12, f: 260, to: 70, a: 0.05 }); tone(ac, o, t, { f: 48, to: 32, dur: 2.5, type: 'sine', g: 0.12, a: 0.3 }); } },
  ],
};
const BED = { crypt: { f: 140, q: 0.7, g: 0.05 }, library: { f: 420, q: 0.5, g: 0.022 }, tower: { f: 520, q: 2.2, g: 0.11, wind: true } };

export function createAmbience(ac, out) {
  let cur = null; let seed = 1;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  function start(theme) {
    const now = ac.currentTime; const b = BED[theme];
    const src = ac.createBufferSource(); src.buffer = noiseBuffer(ac); src.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = b.wind ? 'bandpass' : 'lowpass'; fl.frequency.value = b.f; fl.Q.value = b.q;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(b.g, now + 1.5);
    src.connect(fl); fl.connect(g); g.connect(out); src.start(now);
    const next = EVENTS[theme].map((e) => now + 0.5 + r() * e.every[1]);
    return { theme, src, fl, g, b, next, gust: now + 2 };
  }
  function stop(c) {
    const now = ac.currentTime;
    c.g.gain.cancelScheduledValues(now);
    c.g.gain.setValueAtTime(Math.max(0.0001, c.g.gain.value), now);
    c.g.gain.linearRampToValueAtTime(0.0001, now + 0.8);
    c.src.onended = () => { for (const n of [c.src, c.fl, c.g]) try { n.disconnect(); } catch { /* gone */ } };
    c.src.stop(now + 0.85);
  }

  return {
    set(theme) {
      const t = THEMES.includes(theme) ? theme : null;
      if (cur && cur.theme === t) return;
      if (cur) stop(cur);
      cur = t ? start(t) : null;
    },
    tick() {
      if (!cur || ac.state !== 'running') return;
      const now = ac.currentTime; const ev = EVENTS[cur.theme];
      ev.forEach((e, i) => {
        if (cur.next[i] < now - 1) cur.next[i] = now + 0.2; // after a suspend
        if (cur.next[i] < now + 0.2) { e.fn(ac, out, Math.max(now, cur.next[i]), r()); cur.next[i] += e.every[0] + r() * (e.every[1] - e.every[0]); }
      });
      if (cur.b.wind && now >= cur.gust) { // wind: wander the band and the level
        cur.fl.frequency.setTargetAtTime(300 + r() * 700, now, 1.2);
        cur.g.gain.setTargetAtTime(cur.b.g * (0.5 + r() * 0.8), now, 1);
        cur.gust = now + 1.5 + r() * 2.5;
      }
    },
    dispose() { if (cur) stop(cur); cur = null; },
    get theme() { return cur ? cur.theme : null; },
  };
}
