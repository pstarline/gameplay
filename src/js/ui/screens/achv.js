// 업적 / 기록: achievement badges (locked / unlocked, tap for details) and the records (runs, best floor,
// per-element stats, today's daily result). Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { achievementList } from '../modes.js';
import { todayKey } from '../save.js';
import { fmtTime } from '../text.js';
import { C, T } from '../cui/theme.js';

export function achvScene(app, { tab = 'achv' } = {}) {
  const save = app.save, rec = save.data.records;
  const bd = createBackdrop(app, { theme: 'tower', dim: 0.75 });
  const list = achievementList(app);
  const got = list.filter((a) => save.data.achievements[a.id]).length;
  let sel = null;
  const X = 8, W = VIEW_W - 16;

  function badges(ui, top) {
    const cols = 4, gap = 3, bw = (W - 3 - gap * (cols - 1)) / cols, bh = 46;
    list.forEach((a, i) => {
      const on = !!save.data.achievements[a.id], bx = X + (i % cols) * (bw + gap), by = top + Math.floor(i / cols) * (bh + gap);
      ui.button(`achv-${a.id}`, '', bx, by, bw, bh, () => { sel = a; }, { fill: on ? C.panel3 : C.bg2, border: sel === a ? C.focus : on ? C.goldD : null, sound: 'ui.select' });
      ui.img(ui.iconOf('achv', a.id, 24), bx + bw / 2 - 12, by + 4, 24, 24, on ? 1 : 0.3);
      ui.text(a.name, bx + bw / 2, by + 31, { size: T.xs, align: 'center', small: true, w: bw - 4, maxLines: 1, color: on ? C.text : C.dim });
    });
    return Math.ceil(list.length / cols) * (bh + gap);
  }
  function records(ui, top) {
    let y = top;
    const box = (rows) => {
      const h = rows.length * 13 + 8;
      ui.frame(X, y, W - 3, h, { dark: true });
      rows.forEach(([l, v], i) => { ui.text(l, X + 6, y + 5 + i * 13, { size: T.s, color: C.muted }); ui.text(v, X + W - 10, y + 5 + i * 13, { size: T.s, bold: true, align: 'right' }); });
      y += h + 6;
    };
    box([['모험', `${rec.runs}회 · 클리어 ${rec.runWins}회`], ['최고 층', rec.bestFloor ? `${rec.bestFloor}층` : '-'], ['가장 빠른 클리어', rec.bestRunTime ? fmtTime(rec.bestRunTime) : '-'],
      ['열린 승천', `${rec.ascensionUnlocked}단계`], ['최고 콤보', `${rec.bestCombo}`], ['패링', `${rec.parries}회`],
      ['완벽 반사 · 끊기', `${rec.perfectReflects}회 · ${rec.perfectInterrupts}회`], ['모은 유물', `${rec.relicsFound}개`]]);
    const d = rec.daily && rec.daily.date === todayKey() ? rec.daily.result : null;
    ui.text('오늘의 결투', X, y, { size: T.s, color: C.gold }); y += 12;
    box([['오늘 결과', d ? (d.pending ? '도전 중' : d.won ? '정복!' : `${d.floor}층에서 쓰러짐`) : '아직 도전하지 않았어요'], ['지금까지', `${rec.dailyPlayed}회 도전 · ${rec.dailyWins}회 정복`]]);
    ui.text('속성별 기록', X, y, { size: T.s, color: C.gold }); y += 12;
    for (const id of app.data.elements) {
      const e = app.element(id), p = rec.perElement[id] || { runs: 0, wins: 0, bestFloor: 0 }, c = ui.elColors(id);
      ui.frame(X, y, W - 3, 20, { dark: true });
      ui.icon('element', id, X + 4, y + 4, 16, 12);
      ui.text(e.name, X + 20, y + 5, { size: T.s, color: p.runs ? c.light || c.main : C.dim });
      ui.text(p.runs ? `${p.runs}회 · 클리어 ${p.wins} · 최고 ${p.bestFloor}층` : '기록 없음', X + W - 10, y + 6, { size: T.xs, align: 'right', small: true, color: p.runs ? C.text : C.dim });
      y += 22;
    }
    return y - top;
  }

  return {
    music: 'title',
    render(ctx, t, ui) {
      bd.render(ctx, t);
      let y = ui.header('업적과 기록', () => app.scenes.back());
      const bw = (W - 4) / 2;
      ui.button('t-achv', `업적 ${got}/${list.length}`, X, y, bw, 20, () => { tab = 'achv'; }, { kind: tab === 'achv' ? 'primary' : 'ghost', size: T.s, sound: 'ui.select' });
      ui.button('t-rec', '기록', X + bw + 4, y, bw, 20, () => { tab = 'rec'; }, { kind: tab === 'rec' ? 'primary' : 'ghost', size: T.s, sound: 'ui.select' });
      y += 26;
      const detailH = tab === 'achv' ? 48 : 0;
      ui.scroll(`achv-${tab}`, 0, y, VIEW_W, VIEW_H - y - detailH - 6, (top) => (tab === 'achv' ? badges(ui, top) : records(ui, top)));
      if (tab === 'achv') {
        const dy = VIEW_H - detailH - 2;
        ui.frame(X, dy, W, detailH - 2, { dark: true });
        if (!sel) ui.text('배지를 누르면 자세히 볼 수 있어요.', VIEW_W / 2, dy + 18, { size: T.s, align: 'center', color: C.muted });
        else {
          const on = !!save.data.achievements[sel.id];
          ui.text(sel.name, X + 6, dy + 4, { size: T.s, bold: true, color: on ? C.gold : C.text });
          ui.text(sel.desc || '', X + 6, dy + 4 + ui.lineH(T.s), { size: T.xs, w: W - 12, small: true, maxLines: 2 });
          ui.text(on ? '달성했어요!' : '아직 잠겨 있어요.', X + W - 6, dy + 4, { size: T.xs, align: 'right', color: C.muted, small: true });
        }
      }
    },
  };
}
