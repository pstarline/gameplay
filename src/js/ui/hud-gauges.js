// HUD gauges: hearts/HP bar, resource bars, and the per-element rule gauge.
import { h, clear } from './dom.js';

// 9×8 pixel heart, drawn once into data URLs (full / half / empty)
const HEART = ['.##...##.', '#ll#.#ll#', '#lmmmmmm#', '#mmmmmmm#', '.#mmmmm#.', '..#mmm#..', '...#m#...', '....#....'];
function heartURL(kind) {
  const c = document.createElement('canvas'); c.width = 9; c.height = 8; const g = c.getContext('2d');
  const col = { '#': '#0b0612', l: kind === 'empty' ? '#5a4a70' : '#ffb0b0', m: kind === 'empty' ? '#3a2c50' : '#e04a4a' };
  HEART.forEach((row, y) => [...row].forEach((ch, x) => {
    let fill = col[ch];
    if (!fill) return;
    if (kind === 'half' && x > 4 && ch !== '#') fill = ch === 'l' ? '#5a4a70' : '#3a2c50';
    g.fillStyle = fill; g.fillRect(x, y, 1, 1);
  }));
  return `url(${c.toDataURL()})`;
}
let heartsReady = false;
function ensureHearts() {
  if (heartsReady) return; heartsReady = true;
  const r = document.documentElement.style;
  r.setProperty('--heart-full', heartURL('full')); r.setProperty('--heart-half', heartURL('half')); r.setProperty('--heart-empty', heartURL('empty'));
}

/** HP: hearts (1 per HP) when maxHp ≤ 12, otherwise a bar with numbers. */
export function createHp() {
  ensureHearts();
  const el = h('div.hp', { 'aria-label': '체력' });
  let key = '';
  return {
    el,
    update(hp, maxHp) {
      hp = Math.max(0, hp); const k = `${Math.ceil(hp * 2) / 2}/${maxHp}`;
      if (k === key) return;
      const dropped = key && parseFloat(key) > hp;
      key = k;
      clear(el);
      if (maxHp <= 12) {
        el.className = 'hp hearts';
        for (let i = 0; i < maxHp; i++) {
          const v = hp - i;
          el.appendChild(h(`i.heart.${v >= 1 ? 'full' : v >= 0.5 ? 'half' : 'empty'}`));
        }
      } else {
        el.className = 'hp hpbar';
        el.append(h('div.bar.bar-hp', h('div.fill', { style: { width: `${(hp / maxHp) * 100}%` } })), h('span.bar-num', `${Math.ceil(hp)}/${maxHp}`));
      }
      if (dropped) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    },
  };
}

/** Horizontal resource bar (ink, focus). */
export function createBar(cls, label) {
  const fill = h('div.fill'); const ghost = h('div.ghost');
  const el = h(`div.res.${cls}`, h('span.res-label', label), h('div.bar', ghost, fill));
  let last = -1, lastGhost = 1;
  return {
    el,
    update(v, max, dt = 0) {
      const f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
      // delayed "ghost" shows what was just spent
      lastGhost = f > lastGhost ? f : Math.max(f, lastGhost - dt * 0.8);
      const q = Math.round(f * 200);
      if (q !== last) { last = q; fill.style.width = `${f * 100}%`; }
      ghost.style.width = `${lastGhost * 100}%`;
      el.classList.toggle('low', f < 0.2);
    },
  };
}

/** Element rule gauge. Each element gets a fitting visual: heat bar, beat ring, pips, timer… */
export function createRuleGauge(app, element) {
  const e = app.element(element) || {};
  const name = h('span.rule-label');
  const body = h('div.rule-body');
  const el = app.tint(h(`div.rule.frame.dark.rule-${element}`, { 'aria-label': `고유 규칙 ${e.rule || ''}` }, name, body), element);
  let pips = null, bar = null, ring = null, dot = null, key = '';
  const PIP_ELS = { light: 1, lightning: 1, water: 1, arcane: 0, fire: 1 };

  function build(max) {
    clear(body); pips = bar = ring = null;
    if (element === 'lightning') {
      ring = h('div.beat-ring'); dot = h('div.beat-dot');
      body.append(h('div.beat', ring, dot));
    }
    const integral = Number.isInteger(max) && max > 0 && max <= 10;
    if (integral && (PIP_ELS[element] || max <= 5)) {
      pips = Array.from({ length: max }, () => h('i.pip'));
      body.append(h('div.pips', pips));
    } else if (max > 0) {
      bar = h('div.fill');
      body.append(h('div.bar.bar-rule', bar));
    }
  }
  return {
    el,
    update(rule, beat) {
      if (!rule) { el.hidden = true; return; }
      el.hidden = false;
      const max = Number(rule.max) || 0; const v = Math.max(0, Number(rule.value) || 0);
      if (key !== `${max}`) { key = `${max}`; build(max); }
      const label = rule.label || `${rule.name || e.rule || ''}${max > 1 && !pips ? '' : ''}`;
      if (name.textContent !== label) name.textContent = label;
      if (pips) pips.forEach((p, i) => p.classList.toggle('on', i < Math.round(v)));
      if (bar) bar.style.width = `${max ? Math.min(1, v / max) * 100 : 0}%`;
      el.classList.toggle('full', max > 0 && v >= max);
      el.classList.toggle('hot', element === 'fire' && max > 0 && v >= max * 0.8);
      if (ring) {
        // beat 0..1 = phase within the 0.6 s pulse; the ring closes in on the beat moment
        const b = Number(beat) || 0;
        const s = 1 + (1 - b) * 0.7;
        ring.style.transform = `scale(${s.toFixed(3)})`;
        const near = b < 0.2 || b > 0.8;
        dot.classList.toggle('on', near);
      }
    },
  };
}
