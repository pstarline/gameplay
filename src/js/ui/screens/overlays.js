// Overlays over a run: reward picker and pause menu.
import { h, btn, fmtTime } from '../dom.js';
import { SHAPE_NAME, KIND_NAME } from '../text.js';

const KIND_LABEL = { shape: '새 룬', upgrade: '강화', sub: '보조 속성', maxHp: '최대 체력', maxInk: '최대 잉크', heal: '회복' };

/** Reward picker: 3 cards, full descriptions (cards scroll, never truncate), tap to choose. */
export function rewardScene(app, { choices, element, upgrades = {}, game, onChoose }) {
  const shown = performance.now();
  let chosen = false;
  const choose = (i, c, card) => {
    if (chosen || performance.now() - shown < 450) return; // swallow taps carried over from combat
    chosen = true;
    card.classList.add('chosen');
    app.audio.play('ui.select');
    setTimeout(() => { app.scenes.pop(); onChoose(i, c); }, 260);
  };
  const cards = choices.map((c, i) => {
    let iconNode = null;
    try { iconNode = c.icon ? app.icon(c.icon.kind, c.icon.id, 24, 'icon reward-icon') : null; } catch { iconNode = null; }
    const extra = [];
    if (c.kind === 'upgrade' && c.target) {
      const lv = upgrades[c.target] || 0;
      const sp = app.spell(c.target);
      const max = sp && sp.up ? sp.up.length : 3;
      extra.push(h('div.cmp', h('span.muted', '강화 단계 '), h('b', `${lv}`), h('span.arrow-r', ' → '), h('b.gold', `${Math.min(max, lv + 1)}`), h('span.muted', ` / ${max}`)));
      if (sp && sp.up && sp.up.length) {
        const cur = lv ? sp.up[lv - 1] : 1, nxt = sp.up[Math.min(sp.up.length - 1, lv)];
        extra.push(h('div.cmp', h('span.muted', '피해 배율 '), `×${cur.toFixed(2)}`, h('span.arrow-r', ' → '), h('b.gold', `×${nxt.toFixed(2)}`)));
      }
    } else if (c.kind === 'shape' && c.target) {
      const sp = app.spell(`${element}.${c.target}`);
      extra.push(h('div.cmp', h('span.tag', SHAPE_NAME[c.target] || c.target), sp ? h('span.tag', KIND_NAME[sp.kind] || sp.kind) : null));
    } else if ((c.kind === 'maxHp' || c.kind === 'heal') && game) {
      extra.push(h('div.cmp', h('span.muted', '현재 체력 '), `${Math.ceil(game.state.hp)} / ${game.state.maxHp}`));
    } else if (c.kind === 'maxInk' && game) {
      extra.push(h('div.cmp', h('span.muted', '현재 최대 잉크 '), `${game.state.maxInk}`));
    }
    const card = h('div.reward-card.frame', { role: 'button', tabindex: '0', dataset: { i: String(i), kind: c.kind } },
      h('div.reward-head', iconNode, h('div.grow', h('span.tag.el', KIND_LABEL[c.kind] || '보상'), h('b.reward-title', c.title))),
      h('div.reward-body.scroll', h('p.reward-desc', c.desc), extra));
    card.addEventListener('click', () => choose(i, c, card));
    card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); choose(i, c, card); } });
    if (c.kind === 'sub' && c.target) app.tint(card, c.target);
    return card;
  });
  const el = app.tint(h('div.reward',
    h('div.reward-titlebar', h('h2', '보상을 하나 고르세요'), h('span.small.muted', '카드를 누르면 바로 골라져요')),
    h('div.reward-cards', cards)), element);
  return {
    el, overlay: true,
    back() { return true; }, // a reward must be chosen
  };
}

/** Pause menu. */
export function pauseScene(app, { mode, element, game, params }) {
  const e = app.element(element);
  const s = game.state;
  const st = game.stats || {};
  const resume = () => app.scenes.pop();
  const toTitle = () => app.scenes.push('confirm', {
    title: mode === 'run' ? '모험을 멈추고 나갈까요?' : '연습을 끝낼까요?',
    text: mode === 'run' ? '지금 방의 시작 지점이 저장돼 있어서, 타이틀의 ‘이어하기’로 다시 시작할 수 있어요.' : '',
    ok: '나가기', onOk: () => app.scenes.go('title'),
  });
  const restartPractice = () => app.scenes.go('practice', { element, tutorial: true, thenRun: !!params.thenRun });
  const el = h('div.pause',
    h('div.pause-card.frame',
      h('h2.pause-title', '일시정지'),
      h('div.pause-info.small',
        e ? app.tint(h('span.tag.el', e.name), element) : null,
        mode === 'run' ? h('span', `${s.floor}층 · 방 ${s.room}`) : h('span', '연습방'),
        st.time != null ? h('span.muted', fmtTime(st.time)) : null),
      h('div.pause-btns',
        btn('계속하기', resume, { kind: 'primary', cls: 'b-resume' }),
        btn('설정', () => app.scenes.push('settings', { inRun: true }), { cls: 'b-settings' }),
        mode === 'practice' ? btn('튜토리얼 다시 보기', restartPractice, { cls: 'b-tutorial' }) : null,
        btn(mode === 'run' ? '타이틀로 나가기' : '연습 끝내기', toTitle, { kind: 'ghost', cls: 'b-quit' }))));
  return { el, overlay: true };
}
