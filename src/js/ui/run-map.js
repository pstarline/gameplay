// Run progress strip: 3 floors × 4 nodes (boss node distinct), done / current / ahead, and a foe portrait
// canvas that animates the real foe art (used by the intro card, floor clear, pause and summary).
import { FOES } from '../contract.js';
import { h } from './dom.js';

const FLOOR_NAME = { 1: '묘지', 2: '서고', 3: '탑' };

/** run = {floor, duel} (current duel, 1-based); opts.cleared marks the current node as done too. */
export function runMap(run, { cleared = false, compact = false } = {}) {
  const floors = [1, 2, 3].map((f) => h(`div.rm-floor${f === run.floor ? '.cur' : ''}${f < run.floor ? '.done' : ''}`,
    h('span.rm-label', `${f}층${compact ? '' : ` ${FLOOR_NAME[f]}`}`),
    h('div.rm-nodes', FOES[f].map((id, i) => {
      const n = i + 1;
      const done = f < run.floor || (f === run.floor && (n < run.duel || (cleared && n === run.duel)));
      const cur = f === run.floor && n === run.duel && !cleared;
      return h(`i.rm-node${i === 3 ? '.boss' : ''}${done ? '.done' : ''}${cur ? '.cur' : ''}`, { dataset: { foe: id }, title: `${f}-${n}` });
    }))));
  return h(`div.run-map${compact ? '.compact' : ''}`, { 'aria-label': `${run.floor}층 ${run.duel}번째 결투` }, floors);
}

/** Canvas (logical px) showing a foe idle; call .tick(t) from a scene render. */
export function foePortrait(app, id, { w = 96, h: hh = 112, anim = 'idle', scale = 0.82 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = hh; c.className = 'icon foe-portrait';
  c.style.setProperty('--pw', w); c.style.setProperty('--ph', hh);
  const g = c.getContext('2d');
  let ok = !!(app.art && app.art.drawFoe);
  c.tick = (t, a = anim) => {
    if (!g) return;
    g.clearRect(0, 0, w, hh);
    if (!ok) return;
    g.imageSmoothingEnabled = false;
    try { app.art.drawFoe(g, id, a, t, w / 2, hh - 4, { scale }); } catch (e) { ok = false; console.warn('[ui] foe portrait', id, e); }
  };
  c.tick(0);
  return c;
}
