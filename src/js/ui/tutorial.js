// Practice room: step-by-step drawing tutorial (move → △ → — → ○ → dodge) and a rune guide panel.
import { SHAPES, START_SHAPES } from '../legacy-contract.js';
import { h, btn, clear } from './dom.js';
import { runeDemo } from './runeguide.js';
import { SHAPE_NAME, SHAPE_HOW, KIND_NAME } from './text.js';

const coarse = () => matchMedia('(pointer: coarse)').matches;

function steps(app, element) {
  const sp = (s) => app.spell(`${element}.${s}`);
  const nm = (s) => (sp(s) ? sp(s).name : SHAPE_NAME[s]);
  return [
    { id: 'move', title: '움직이기', text: coarse() ? '왼쪽 엄지를 화면 왼쪽에 대고 끌어서 움직여 보세요.' : 'WASD나 방향키로 움직여 보세요.' },
    { id: 'tri', shape: 'tri', title: `${SHAPE_NAME.tri} → ${nm('tri')}`, text: '오른쪽 화면에 삼각형을 한 붓으로 그려 허수아비를 맞혀 보세요.' },
    { id: 'line', shape: 'line', title: `${SHAPE_NAME.line} → ${nm('line')}`, text: '허수아비를 가로지르게 직선을 그어 보세요. 그은 자리를 베어요.' },
    { id: 'circle', shape: 'circle', title: `${SHAPE_NAME.circle} → ${nm('circle')}`, text: '내 마법사를 감싸도록 원을 그리면 보호막이 돼요.' },
    { id: 'dodge', title: '구르기', text: coarse() ? '왼쪽 화면을 빠르게 두 번 톡톡 치면 굴러서 공격을 피해요.' : '스페이스 바를 누르면 굴러서 공격을 피해요.' },
    { id: 'focus', title: '집중과 품질', text: '그리는 동안에는 시간이 느려져요(집중 게이지). 또박또박 그릴수록 ‘완벽’ 판정으로 더 강해지고, 크게 그리면 잉크를 더 써서 더 세게 맞혀요.', next: true },
    { id: 'done', title: '준비 완료!', text: '나머지 룬은 모험 중에 보상으로 배워요. 별 룬은 층 보스를 쓰러뜨리면 얻어요.', done: true },
  ];
}

export function createTutorial(app, game, { element, step = -1, thenRun = false, proxy }) {
  const list = steps(app, element);
  let i = step, moveT = 0, demo = null, t = 0, guideDemos = [];
  const card = h('div.tut-card.frame');
  const guide = h('div.guide.frame.pe', { hidden: true });
  const guideBtn = btn('룬 안내', () => toggleGuide(), { cls: 'hud-guide pe' });
  const el = h('div.tut', card, guide);
  app.tint(el, element);

  function toggleGuide(force) {
    const show = force != null ? force : guide.hidden;
    guide.hidden = !show; guideBtn.classList.toggle('on', show);
    if (!show) { guideDemos = []; return; }
    const known = (game.state.shapes || START_SHAPES);
    guideDemos = SHAPES.map((s) => ({ s, d: runeDemo(s, { size: 24, color: '#f6c84c' }) }));
    clear(guide).append(
      h('div.guide-head', h('b', '룬 그리는 법'), btn('닫기', () => toggleGuide(false), { kind: 'ghost', cls: 'b-guide-close', sound: 'ui.back' })),
      h('div.scroll.guide-list', guideDemos.map(({ s, d }) => {
        const sp = app.spell(`${element}.${s}`);
        return h(`div.guide-row${known.includes(s) ? '' : '.locked'}`, d.el,
          h('div.grow', h('div', h('b', SHAPE_NAME[s]), ' ', h('span.tag', KIND_NAME[sp && sp.kind] || ''), known.includes(s) ? null : h('span.tag.lock-tag', '판 중 습득')),
            h('p.small.muted', SHAPE_HOW[s]), sp ? h('p.small', sp.name) : null));
      })));
  }

  function show() {
    clear(card);
    if (i < 0 || i >= list.length) { card.hidden = true; return; }
    card.hidden = false;
    const s = list[i];
    demo = s.shape ? runeDemo(s.shape, { size: 32, color: '#f6c84c' }) : null;
    card.append(...[
      h('div.tut-top', h('span.tut-step.small', `연습 ${Math.min(i + 1, list.length)}/${list.length}`), btn('건너뛰기', () => finish(), { kind: 'ghost', cls: 'b-skip', sound: 'ui.back' })),
      h('div.tut-main', demo ? demo.el : null, h('div.grow', h('b.tut-title', s.title), h('p.tut-text', s.text))),
      s.next ? btn('알겠어요', () => advance(), { kind: 'primary', cls: 'b-next' }) : null,
      s.done ? h('div.row.tut-btns',
        btn('계속 연습', () => { i = -1; show(); }, { cls: 'grow b-keep' }),
        thenRun ? btn('모험 떠나기', () => app.startRun({ element }), { kind: 'primary', cls: 'grow b-go' }) : btn('돌아가기', () => app.scenes.back(), { kind: 'primary', cls: 'grow b-go' })) : null].filter(Boolean));
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  }
  function advance() {
    if (i < 0) return;
    if (list[i].shape || list[i].id === 'move' || list[i].id === 'dodge') app.audio.play('reward');
    i++;
    if (list[i] && list[i].done) { app.save.data.tutorialDone = true; app.save.flush(); }
    show();
  }
  function finish() { app.save.data.tutorialDone = true; app.save.flush(); i = list.length - 1; show(); }

  const onCast = (spell, g) => { const s = list[i]; if (s && s.shape && spell && (spell.shape === s.shape || (g && g.shape === s.shape))) advance(); };
  const onDodge = () => { if (list[i] && list[i].id === 'dodge') advance(); };
  game.on('cast', onCast); game.on('dodge', onDodge);
  show();

  return {
    el, guideBtn,
    destroy() { game.off('cast', onCast); game.off('dodge', onDodge); },
    update(dt) {
      t += dt;
      if (demo) demo.tick(t);
      for (const g of guideDemos) g.d.tick(t);
      if (list[i] && list[i].id === 'move') {
        const m = proxy.move || { x: 0, y: 0 };
        if (Math.hypot(m.x, m.y) > 0.3) moveT += dt;
        if (moveT > 0.6) advance();
      }
    },
  };
}
