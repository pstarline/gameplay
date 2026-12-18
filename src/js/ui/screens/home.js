// Home (scene id 'title'): key art, 모험 시작 / 이어하기, 오늘의 결투, 연습, 마법서, 업적, 설정, and the current
// element emblem (다시 테스트 / 속성 고르기). First launch: 시작하기 → quiz → reveal → tutorial → home.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { h, btn, iconEl } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { dailySeed, dailyElement, MODE_NAME } from '../modes.js';

export function homeScene(app) {
  const save = app.save, rec = save.data.records;
  const quiz = save.data.quiz;
  const el = save.data.lastElement || (quiz && quiz.top) || null;
  const bd = createBackdrop(app, { theme: 'crypt', element: el, dim: 0.5 });
  const keyArt = app.art && typeof app.art.keyArt === 'function' ? app.art.keyArt : null;
  let keyOk = !!keyArt;

  let logo = null;
  try { logo = iconEl(app.art.logo(2), 'icon title-logo'); } catch { /* optional */ }
  const e = el ? app.element(el) : null;

  const startRun = () => app.scenes.push('runSetup', { element: el, onStart: (asc, easy) => app.go('duel', { mode: 'run', element: el, ascension: asc, easy }) });
  const resume = () => {
    const r = save.data.run;
    app.go('duel', { mode: r.mode, element: r.element, ascension: r.ascension, seed: r.seed || undefined, easy: !!r.easy, resume: r.cp });
  };
  const seed = dailySeed(app);
  const dEl = dailyElement(app, seed);
  const daily = rec.daily && rec.daily.date === String(seed) ? rec.daily.result : null;
  const startDaily = () => {
    if (daily) { app.toast('오늘의 결투는 하루에 한 번이에요. 내일 다시 만나요!'); return; }
    app.scenes.push('confirm', {
      title: MODE_NAME.daily, text: `오늘은 모두가 ${(app.element(dEl) || {}).name || ''} 속성으로 같은 탑에 올라요. 기회는 하루 한 번!`
        + (save.data.run && save.data.run.mode === 'run' ? ' 진행 중인 모험은 사라져요.' : ''), // only one saved run
      ok: '도전', danger: !!(save.data.run && save.data.run.mode === 'run'), onOk: () => app.go('duel', { mode: 'daily', element: dEl, seed, easy: !!save.data.easy }),
    });
  };

  const menu = [];
  if (!e) {
    menu.push(btn(h('span', '시작하기', h('span.sub', '성향 테스트로 내 속성 찾기')), () => app.scenes.push('quiz'), { kind: 'primary', cls: 'b-quiz b-start' }));
    menu.push(btn('속성 직접 고르기', () => app.scenes.push('picker', { select: 'fire' }), { cls: 'b-pick' }));
  } else {
    const run = save.data.run;
    const canResume = run && (run.mode === 'run' || (run.mode === 'daily' && String(run.seed) === String(seed)));
    if (canResume) {
      const f = run.cp && run.cp.floor ? `${run.cp.floor}층 ${run.cp.duel || 1}번째 결투` : '진행 중';
      menu.push(btn(h('span', '이어하기', h('span.sub', `${MODE_NAME[run.mode]} · ${f}`)), resume, { kind: 'primary', cls: 'b-resume-run big' }));
      menu.push(btn('새 모험', () => app.scenes.push('confirm', { title: '새 모험을 시작할까요?', text: '진행 중인 모험은 사라져요.', ok: '새 모험', danger: true,
        onOk: () => { save.data.run = null; save.flush(); startRun(); } }), { cls: 'b-run' }));
    } else {
      menu.push(btn(h('span', '모험 시작', h('span.sub', rec.runWins ? `클리어 ${rec.runWins}회 · 승천 ${rec.ascensionUnlocked}단계 열림` : rec.bestFloor ? `최고 기록 ${rec.bestFloor}층` : '3층의 탑, 12번의 결투')),
        startRun, { kind: 'primary', cls: 'b-run big' }));
    }
    const de = app.element(dEl);
    menu.push(app.tint(btn(h('span', '오늘의 결투', h('span.sub', daily ? (daily.pending ? '오늘 도전함' : `오늘 결과: ${daily.won ? '정복!' : `${daily.floor}층`}`) : `${de ? de.name : ''} 속성 · 하루 한 번`)),
      startDaily, { cls: `b-daily${daily ? ' done' : ''}` }), dEl));
    menu.push(h('div.home-grid',
      btn(h('span.hg', h('i.hg-ic.ic-practice'), '연습'), () => app.scenes.push('practice', { element: el }), { cls: 'b-practice' }),
      btn(h('span.hg', h('i.hg-ic.ic-book'), '마법서'), () => app.scenes.push('book', { element: el }), { cls: 'b-book' }),
      btn(h('span.hg', h('i.hg-ic.ic-achv'), '업적'), () => app.scenes.push('achv'), { cls: 'b-achv' }),
      btn(h('span.hg', h('i.hg-ic.ic-set'), '설정'), () => app.scenes.push('settings'), { cls: 'b-settings' })));
  }

  const emblem = e ? app.tint(h('div.home-el.frame.dark',
    app.icon('element', el, 16, 'icon home-el-ic'),
    h('div.grow', h('div.small.muted', '내 속성'), h('b.home-el-name', e.name)),
    btn('바꾸기', () => app.scenes.push('picker', { select: el }), { kind: 'ghost', cls: 'b-pick' }),
    btn('테스트', () => app.scenes.push('quiz'), { kind: 'ghost', cls: 'b-quiz' })), el) : null;

  const view = h('div.title.home',
    h('div.title-hero',
      logo,
      h('h1.title-name', '룬 캐스터'),
      h('p.title-tag', '주문서에 룬을 그려 맞서는 1:1 마법 결투')),
    h('div.home-bottom', emblem, h('nav.title-menu', menu)),
    h('div.title-ver.small', `v${app.version}`));

  return {
    el: view, music: 'title',
    render(ctx, t) {
      if (keyOk) {
        try { ctx.save(); keyArt(ctx, VIEW_W, VIEW_H, t); ctx.restore(); return; } catch (err) { ctx.restore(); keyOk = false; console.warn('[ui] keyArt', err); }
      }
      bd.render(ctx, t);
    },
    back() { return false; },
  };
}
