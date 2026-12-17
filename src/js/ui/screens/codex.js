// Codex: spells seen (per element), enemies met, best records.
import { ELEMENTS } from '../../legacy-contract.js';
import { h, btn, clear, fmtTime } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { spellRow } from './browser.js';

export function codexScene(app, { tab = 'spells' } = {}) {
  const bd = createBackdrop(app, { theme: 'library', dim: 0.65 });
  const codex = app.save.data.codex;
  const body = h('div.codex-body');
  const tabsEl = h('div.codex-tabs', { role: 'tablist' });
  let cur = tab, elCur = app.save.data.lastElement || 'fire';
  const TABS = [['spells', '마법'], ['enemies', '적'], ['records', '기록']];
  TABS.forEach(([id, label]) => tabsEl.appendChild(btn(label, () => show(id), { cls: `codex-tab t-${id}`, sound: 'ui.select', attrs: { role: 'tab', 'data-tab': id } })));

  function spells() {
    const total = (app.DATA.SPELLS || []).length;
    const row = h('div.el-chips', ELEMENTS.map((id) => {
      const n = app.spellsOf(id).filter((sp) => codex.spells.includes(sp.id)).length;
      const b = btn(h('span.tab-inner', app.icon('element', id, 16, 'icon tab-icon'), h('span.tab-name', `${app.element(id).name} ${n}/8`)), () => { elCur = id; show('spells'); },
        { cls: `el-chip${id === elCur ? ' on' : ''}`, sound: 'ui.select', attrs: { 'data-el': id } });
      return app.tint(b, id);
    }));
    return [h('div.codex-count.small.muted', `발견한 마법 ${codex.spells.length} / ${total}`), row,
      h('div.scroll.spell-list.codex-list', app.spellsOf(elCur).map((sp) => spellRow(app, sp, { seen: codex.spells.includes(sp.id) })))];
  }
  function enemies() {
    const all = [...Object.values(app.DATA.ENEMIES || {}), ...Object.values(app.DATA.BOSSES || {}).map((b) => ({ ...b, boss: true }))]
      .sort((a, b) => (a.floor || 0) - (b.floor || 0) || (a.boss ? 1 : 0) - (b.boss ? 1 : 0));
    const met = all.filter((x) => codex.enemies.includes(x.id)).length;
    return [h('div.codex-count.small.muted', `만난 적 ${met} / ${all.length}`),
      h('div.scroll.enemy-grid', all.map((x) => {
        const seen = codex.enemies.includes(x.id);
        const ed = app.element(x.element);
        const card = h(`div.enemy-card.frame.dark${seen ? '' : '.unseen'}${x.boss ? '.is-boss' : ''}`, { dataset: { enemy: x.id } },
          seen ? app.icon('enemy', x.id, 16, 'icon enemy-icon') : h('div.enemy-q', '?'),
          h('div.grow',
            h('b.enemy-name', seen ? x.name : '???'),
            h('div.small.muted', seen ? `${x.boss ? '보스 · ' : ''}${x.floor || 1}층${ed ? ` · ${ed.name}` : ''}` : `${x.floor || 1}층 어딘가`)));
        if (seen && x.element) app.tint(card, x.element);
        return card;
      }))];
  }
  function records() {
    const r = app.save.data.records;
    const item = (l, v) => h('div.stat.frame.dark', h('span.stat-l.small', l), h('b.stat-v', v));
    const q = app.save.data.quiz;
    return [h('div.scroll.records',
      h('div.stats',
        item('도전 횟수', `${r.runs}번`), item('정복 횟수', `${r.wins}번`),
        item('최고 도달', r.bestFloor ? `${r.bestFloor}층` : '-'), item('최고 콤보', `${r.bestCombo}`),
        item('최단 정복', r.bestTime ? fmtTime(r.bestTime) : '-'), item('최고 정확도', r.bestAccuracy ? `${Math.round((r.bestAccuracy > 1 ? r.bestAccuracy / 100 : r.bestAccuracy) * 100)}%` : '-'),
        item('누적 완벽 판정', `${r.perfects}회`), item('누적 처치', `${r.kills}마리`),
        item('발견한 반응', `${codex.reactions.length}종`), item('발견한 조합', `${codex.combos.length}종`)),
      q ? h('p.small.muted.rec-quiz', `성향 테스트 결과: ${app.element(q.top) ? app.element(q.top).name : q.top}`) : null)];
  }
  function show(id) {
    cur = id;
    for (const b of tabsEl.children) b.classList.toggle('on', b.dataset.tab === id);
    clear(body).append(...(id === 'spells' ? spells() : id === 'enemies' ? enemies() : records()));
  }
  const el = h('div.codex',
    h('div.title-bar',
      btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }),
      h('h2', '도감'), tabsEl),
    body);
  show(cur);
  return { el, music: 'title', render(ctx, t) { bd.render(ctx, t); } };
}
