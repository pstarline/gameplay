// Overlays over a duel: pause menu, first-duel hint, and the duel result (승리 / 패배).
import { h, btn, fmtTime } from '../dom.js';
import { SHAPE_GLYPH, josa } from '../text.js';
import { runState, relicInfo, MODE_NAME } from '../modes.js';
import { runMap } from '../run-map.js';

/** Pause menu. Run modes: progress map, relic list, 포기. Practice: 연습 끝내기. Tutorial: 건너뛰기. */
export function pauseScene(app, { element, game, mode = 'm1', onQuit }) {
  const e = app.element(element);
  const s = game.state;
  const isRun = mode === 'run' || mode === 'daily';
  const resume = () => app.scenes.pop();
  const quitText = {
    run: ['모험을 포기할까요?', '지금까지의 기록으로 모험이 끝나요.', '포기'],
    daily: ['오늘의 결투를 포기할까요?', '오늘은 다시 도전할 수 없어요.', '포기'],
    practice: ['연습을 끝낼까요?', '', '끝내기'],
    tutorial: ['훈련을 건너뛸까요?', '설정에서 언제든 다시 할 수 있어요.', '건너뛰기'],
    m1: ['결투를 그만둘까요?', '이번 결투 기록은 남지 않아요.', '그만두기'],
  }[mode] || ['그만둘까요?', '', '그만두기'];
  const quit = () => app.scenes.push('confirm', {
    title: quitText[0], text: quitText[1], ok: quitText[2], danger: isRun,
    onOk: () => { if (onQuit) { app.scenes.pop(); onQuit(); } else app.go('title'); },
  });
  const run = isRun ? runState(game) : null;
  const relics = run ? run.relics.map((id) => relicInfo(app, id)) : [];
  const el = h('div.pause',
    h('div.pause-card.frame',
      h('h2.pause-title', '일시정지'),
      h('div.pause-info.small',
        h('span.tag', MODE_NAME[mode] || '결투'),
        e ? app.tint(h('span.tag.el', e.name), element) : null,
        s.enemy ? h('span', `${josa(s.enemy.name, '과/와')}의 결투`) : null),
      run ? runMap(run, { compact: true }) : null,
      run ? h('div.pause-relics',
        h('div.small.gold', `유물 ${relics.length}개`),
        relics.length ? h('div.scroll.pr-list', relics.map((r) => h(`div.pr-row.r-${r.rarity}`, app.icon('relic', r.id, 16, 'icon'),
          h('div.grow', h('b.small', r.name), h('p.small.muted', r.desc || '')))))
          : h('p.small.muted', '아직 유물이 없어요. 결투에서 이기면 얻을 수 있어요.')) : null,
      h('div.pause-btns',
        btn('계속하기', resume, { kind: 'primary', cls: 'b-resume' }),
        h('div.row',
          btn('결투 요령', () => app.scenes.push('hint', { element }), { cls: 'grow b-hint' }),
          btn('설정', () => app.scenes.push('settings', { inRun: true }), { cls: 'grow b-settings' })),
        mode === 'm1' ? btn('다시 하기', () => app.startDuel(element), { cls: 'b-restart' }) : null,
        btn(isRun ? '포기' : quitText[2], quit, { kind: 'ghost', cls: 'b-quit' }))));
  return { el, overlay: true };
}

const CORE = [
  ['flick', '공격', '빈틈이 보이면 위로 휙!'],
  ['circle', '방패', '칼을 치켜들면 (근접 공격)'],
  ['vee', '반사', '손에 구슬이 빛나면 (마법탄)'],
  ['line', '끊기', '마법진을 펼치면 (주문 준비)'],
];

/** First-duel hint: the four core answers and "the enemy's pose tells you which". */
export function hintScene(app, { element, onClose }) {
  const close = () => { app.scenes.pop(); if (onClose) onClose(); };
  const rows = CORE.map(([shape, role, when]) => {
    const sp = app.data.spell(element, shape);
    return h('div.hint-row', { dataset: { shape } },
      h('span.hint-glyph', SHAPE_GLYPH[shape]),
      app.icon('shape', shape, 16, 'icon hint-icon'),
      h('div.grow', h('b', `${role} · ${sp.name}`), h('span.small.muted', when)));
  });
  const el = app.tint(h('div.hint',
    h('div.hint-card.frame',
      h('h2.hint-title', '결투 요령'),
      h('p.small', '적의 자세를 보고 알맞은 룬을 아래 ', h('b.gold', '주문서'), '에 그려요.'),
      h('div.hint-rows', rows),
      h('p.small.muted', '적 머리 위의 아이콘과 둥근 시계가 무엇이 언제 오는지 알려 줘요. 맞기 직전에 그린 방패는 패링!'),
      btn('알겠어요', close, { kind: 'primary', cls: 'b-hint-ok' }))), element);
  return { el, overlay: true, back() { close(); return true; } };
}

/** Duel result: 승리 / 패배, stats, 다시 하기, 속성 바꾸기, 타이틀. */
export function outcomeScene(app, { won, stats = {}, element, foe }) {
  const e = app.element(element);
  const acc = stats.accuracy != null ? (stats.accuracy > 1 ? stats.accuracy / 100 : stats.accuracy) : null;
  const stat = (label, value, cls) => h(`div.stat.frame.dark.${cls}`, h('span.stat-l.small', label), h('b.stat-v', value));
  const el = app.tint(h(`div.outcome.${won ? 'won' : 'lost'}`,
    h('div.outcome-card.frame',
      h('div.outcome-kicker.small', foe ? `${josa(foe, '과/와')}의 결투` : '결투 결과'),
      h('h2.outcome-title', won ? '승리!' : '패배'),
      h('p.small.outcome-line', won ? `${e ? e.name : ''} 마법으로 이겼어요.` : '적의 자세를 읽고 알맞은 룬으로 답해 보세요.'),
      h('div.stats',
        stat('시간', fmtTime(stats.time), 's-time'),
        stat('정확도', acc != null ? `${Math.round(acc * 100)}%` : '-', 's-acc'),
        stat('패링', `${stats.parries || 0}회`, 's-parry'),
        stat('완벽 반사', `${stats.perfectReflects || 0}회`, 's-reflect'),
        stat('완벽 끊기', `${stats.perfectInterrupts || 0}회`, 's-int'),
        stat('최고 콤보', `${stats.bestCombo || 0}`, 's-combo')),
      h('div.outcome-btns',
        btn('다시 하기', () => app.startDuel(element), { kind: 'primary', cls: 'b-again' }),
        h('div.row',
          btn('속성 바꾸기', () => app.go('picker', { select: element }), { cls: 'grow b-change' }),
          btn('홈으로', () => app.go('title'), { cls: 'grow b-title', sound: 'ui.back' }))))), element);
  return {
    el, overlay: true,
    back() { app.audio.play('ui.back'); app.scenes.go('title'); return true; },
  };
}
