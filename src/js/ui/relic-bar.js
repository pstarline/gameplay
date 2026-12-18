// Relic bar in the duel HUD (run modes): small relic icons under the top HUD; tap one for its description.
import { TOP_HUD } from '../contract.js';
import { h, clear } from './dom.js';
import { relicInfo, runState, RARITY_NAME } from './modes.js';

const lp = (v) => `calc(var(--u) * ${v})`;

export function createRelicBar(app, game) {
  const list = h('div.relic-list');
  const tip = h('div.relic-tip.frame', { hidden: true });
  const el = h('div.relic-bar.pe', { style: { top: lp(TOP_HUD.h + 2), left: lp(3) } }, list, tip);
  let key = '', tipT = 0;
  function show(r, node) {
    clearTimeout(tipT);
    clear(tip).append(h('div.relic-tip-head', app.icon('relic', r.id, 16, 'icon'), h('b', r.name), h(`span.tag.r-${r.rarity}`, RARITY_NAME[r.rarity] || '')), h('p.small', r.desc || ''));
    tip.hidden = false;
    list.querySelectorAll('.relic').forEach((n) => n.classList.toggle('on', n === node));
    tipT = setTimeout(hide, 3200);
  }
  function hide() { tip.hidden = true; list.querySelectorAll('.relic.on').forEach((n) => n.classList.remove('on')); }
  tip.addEventListener('click', hide);
  return {
    el,
    update() {
      const ids = runState(game).relics;
      const k = ids.join(',');
      if (k === key) return;
      const fresh = ids.length > key.split(',').filter(Boolean).length && key !== '';
      key = k; clear(list);
      const shown = ids.slice(-8);
      shown.forEach((id, i) => {
        const r = relicInfo(app, id);
        const b = h(`button.relic.r-${r.rarity}${fresh && i === shown.length - 1 ? '.new' : ''}`, { type: 'button', 'aria-label': r.name, dataset: { relic: id } }, app.icon('relic', id, 16, 'icon'));
        b.addEventListener('click', (e) => { e.stopPropagation(); if (b.classList.contains('on')) hide(); else show(r, b); app.audio.play('ui.click'); });
        list.appendChild(b);
      });
      if (ids.length > shown.length) list.prepend(h('span.relic-more.small', `+${ids.length - shown.length}`));
    },
    destroy() { clearTimeout(tipT); el.remove(); },
  };
}
