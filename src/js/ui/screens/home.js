// Home (scene id 'title'): key art, 모험 시작 / 이어하기, 오늘의 결투, 연습, 마법서, 업적, 설정, and the current
// element emblem (다시 테스트 / 속성 고르기). First launch: 시작하기 → quiz → reveal → tutorial → home. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { dailySeed, dailyElement, MODE_NAME } from '../modes.js';
import { C, T } from '../cui/theme.js';

export function homeScene(app) {
  const save = app.save, rec = save.data.records;
  const quiz = save.data.quiz;
  const el = save.data.lastElement || (quiz && quiz.top) || null;
  const bd = createBackdrop(app, { theme: 'crypt', element: el, dim: 0.5 });
  const keyArt = app.art && typeof app.art.keyArt === 'function' ? app.art.keyArt : null;
  let keyOk = !!keyArt;
  let logo = null;
  try { logo = app.art.logo(2); } catch { /* optional */ }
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

  function drawMenu(ui) {
    const X = 12, W = VIEW_W - 24;
    if (!e) {
      let y = VIEW_H - 84;
      ui.button('b-quiz', '시작하기', X, y, W, 36, () => app.scenes.push('quiz'), { kind: 'primary', sub: '성향 테스트로 내 속성 찾기', size: T.l });
      y += 42;
      ui.button('b-pick', '속성 직접 고르기', X, y, W, 24, () => app.scenes.push('picker', { select: 'fire' }));
      return;
    }
    const run = save.data.run;
    const canResume = run && (run.mode === 'run' || (run.mode === 'daily' && String(run.seed) === String(seed)));
    const rows = [];
    if (canResume) {
      const f = run.cp && run.cp.floor ? `${run.cp.floor}층 ${run.cp.duel || 1}번째 결투` : '진행 중';
      rows.push([36, (y) => ui.button('b-resume-run', '이어하기', X, y, W, 36, resume, { kind: 'primary', sub: `${MODE_NAME[run.mode]} · ${f}`, size: T.l })]);
      rows.push([22, (y) => ui.button('b-run', '새 모험', X, y, W, 22, () => app.scenes.push('confirm', { title: '새 모험을 시작할까요?', text: '진행 중인 모험은 사라져요.', ok: '새 모험', danger: true,
        onOk: () => { save.data.run = null; save.flush(); startRun(); } }))]);
    } else {
      const sub = rec.runWins ? `클리어 ${rec.runWins}회 · 승천 ${rec.ascensionUnlocked}단계 열림` : rec.bestFloor ? `최고 기록 ${rec.bestFloor}층` : '3층의 탑, 12번의 결투';
      rows.push([36, (y) => ui.button('b-run', '모험 시작', X, y, W, 36, startRun, { kind: 'primary', sub, size: T.l })]);
    }
    const de = app.element(dEl);
    const dsub = daily ? (daily.pending ? '오늘 도전함' : `오늘 결과: ${daily.won ? '정복!' : `${daily.floor}층`}`) : `${de ? de.name : ''} 속성 · 하루 한 번`;
    rows.push([28, (y) => ui.button('b-daily', '오늘의 결투', X, y, W, 28, startDaily, { sub: dsub, accent: ui.elColors(dEl).main, color: daily ? C.muted : C.text })]);
    rows.push([24, (y) => {
      const items = [['b-practice', '연습', () => app.scenes.push('practice', { element: el })], ['b-book', '마법서', () => app.scenes.push('book', { element: el })],
        ['b-achv', '업적', () => app.scenes.push('achv')], ['b-settings', '설정', () => app.scenes.push('settings')]];
      const bw = (W - 9) / 4;
      items.forEach(([id, label, f], i) => ui.button(id, label, X + i * (bw + 3), y, bw, 24, f, { size: T.s }));
    }]);
    const total = rows.reduce((s, r) => s + r[0] + 4, 0);
    let y = VIEW_H - 8 - total;
    // element emblem above the menu
    const ey = y - 36, c = ui.elColors(el);
    ui.frame(X, ey, W, 30, { dark: true, border: c.dark });
    ui.icon('element', el, X + 6, ey + 7, 16);
    ui.text('내 속성', X + 27, ey + 5, { size: T.xs, color: C.muted, small: true });
    ui.text(e.name, X + 27, ey + 13, { size: T.l, bold: true, color: c.light || c.main });
    ui.button('b-pick', '바꾸기', X + W - 82, ey + 6, 38, 18, () => app.scenes.push('picker', { select: el }), { kind: 'ghost', size: T.s });
    ui.button('b-quiz', '테스트', X + W - 42, ey + 6, 38, 18, () => app.scenes.push('quiz'), { kind: 'ghost', size: T.s });
    for (const [h, draw] of rows) { draw(y); y += h + 4; }
  }

  return {
    music: 'title',
    render(ctx, t, ui) {
      let drawn = false;
      if (keyOk) {
        try { ctx.save(); keyArt(ctx, VIEW_W, VIEW_H, t); ctx.restore(); drawn = true; } catch (err) { ctx.restore(); keyOk = false; console.warn('[ui] keyArt', err); }
      }
      if (!drawn) bd.render(ctx, t);
      let y = 34;
      if (logo && logo.width) { const w = Math.min(logo.width, 180), h = logo.height * (w / logo.width); ui.img(logo, (VIEW_W - w) / 2, y, w, h); y += h + 4; }
      ui.text('룬 캐스터', VIEW_W / 2, y, { size: T.title, bold: true, align: 'center', color: C.gold });
      ui.text('주문서에 룬을 그려 맞서는 1:1 마법 결투', VIEW_W / 2, y + 24, { size: T.s, align: 'center', color: C.muted });
      drawMenu(ui);
      ui.text(`v${app.version}`, VIEW_W - 4, VIEW_H - 8, { size: T.xs, align: 'right', color: C.dim, small: true });
    },
    back() { return false; },
  };
}
