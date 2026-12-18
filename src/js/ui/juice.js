// Juice: pixel-wipe screen transitions, haptic patterns per event (respecting the 진동 setting and
// 움직임 줄이기), and the engine's optional hit-stop / shake / flash feed (state.fx or events).
import { h } from './dom.js';

const BUZZ = {
  tap: [6], hit: [8], crit: [14, 20, 14], parry: [15, 25, 15], perfect: [10, 20, 10, 20, 30], hurt: [40],
  guardBreak: [30, 20, 30], interrupt: [12, 18, 24], bossIntro: [80, 60, 120], bossPhase: [60, 40, 90],
  reward: [10, 30, 10], learn: [15, 30, 15], floorClear: [20, 40, 20, 40, 60], victory: [30, 50, 30, 50, 120],
  death: [120, 60, 180], achv: [10, 40, 10, 40, 10], wrong: [25, 25, 25],
};

export function createJuice(app) {
  const frame = document.getElementById('frame');
  let wipeEl = null;
  const api = {
    /** Pixel wipe: 12 bars sweep away with staggered steps. Skipped with reduced motion. */
    wipe() {
      if (app.settings.reduceMotion || !frame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (wipeEl) wipeEl.remove();
      wipeEl = h('div.wipe', Array.from({ length: 12 }, (_, i) => h('i', { style: { animationDelay: `${(i % 2 ? 11 - i : i) * 14}ms` } })));
      frame.appendChild(wipeEl);
      const el = wipeEl;
      setTimeout(() => { el.remove(); if (wipeEl === el) wipeEl = null; }, 520);
    },
    buzz(kind) {
      const s = app.settings;
      if (!s.haptics || !navigator.vibrate) return;
      let p = BUZZ[kind]; if (!p) return;
      if (s.reduceMotion) p = [Math.min(20, p[0])];
      try { navigator.vibrate(p); } catch { /* unsupported */ }
    },
  };
  return api;
}

/** Reads the engine's juice feed for the duel scene: hit-stop seconds, shake 0..1, flash. */
export function fxOf(game) {
  const f = game && game.state && game.state.fx;
  if (!f || typeof f !== 'object') return null;
  return { shake: +f.shake || 0, hitstop: +(f.hitstop ?? f.hitStop) || 0, flash: +f.flash || 0, flashColor: f.flashColor || '#ffffff' };
}
