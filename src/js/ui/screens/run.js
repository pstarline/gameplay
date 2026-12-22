// Run overlays: duel intro card (boss intro with a banner), reward choice, floor clear with the heal,
// and the run setup sheet (element + ascension). The summary screen lives in summary.js. Canvas UI.
import { VIEW_W, VIEW_H, RUNE_HOW } from '../../contract.js';
import { drawRunMap, drawFoe } from '../run-map.js';
import { rewardIcon, rewardRarity, RARITY_NAME, ascensionList, MODE_NAME } from '../modes.js';
import { SHAPE_GLYPH, josa } from '../text.js';
import { modalCard } from './title.js';
import { C, T } from '../cui/theme.js';

// data templates write '{spell}을(를)': pick the right particle for the filled-in word
const particles = (t) => String(t).replace(/([가-힣A-Za-z0-9]+)(을\(를\)|이\(가\)|은\(는\)|과\(와\))/g, (_, w, p) => josa(w, `${p[0]}/${p[2]}`));
const RAR_C = { common: C.common, rare: C.rare, epic: C.epic };

/** Intro card before each duel: {foe (foeInfo), run, mode, onGo}. Tap anywhere to fight. */
export function introScene(app, { foe, run, mode, onGo }) {
  let done = false, t0 = -1;
  const go = () => { if (done) return; done = true; app.scenes.pop(); onGo && onGo(); };
  const isRun = mode === 'run' || mode === 'daily';
  return {
    overlay: true,
    music: foe.boss ? 'boss' : undefined,
    enter() {
      app.audio.play(foe.boss ? 'bossStart' : 'ui.reveal');
      if (foe.boss) app.juice.buzz('bossIntro');
    },
    render(ctx, t, ui) {
      if (t0 < 0) t0 = t;
      ui.dim(0.7);
      ui.hit('intro-bg', 0, 0, VIEW_W, VIEW_H, go, { sound: null });
      const lines = foe.intro ? ui.wrap(foe.intro, 160, T.s).length : 0;
      const h = 196 + lines * ui.lineH(T.s) + (isRun ? 48 : 0);
      const c = modalCard(ui, 184, h, { border: foe.boss ? C.red : C.gold });
      let y = c.y + 8;
      if (foe.boss) {
        const k = Math.min(1, (t - t0) * 4);
        ctx.fillStyle = C.redD; ctx.fillRect(c.x - 6 + (1 - k) * 40, y, c.w + 12 - (1 - k) * 80, 14);
        ui.text('보스 출현', VIEW_W / 2, y + 3, { size: T.s, bold: true, align: 'center', color: C.text });
        y += 18;
      }
      ui.text(foe.title || `${run.floor}층`, VIEW_W / 2, y, { size: T.s, align: 'center', color: C.muted });
      y += 12;
      ui.frame(c.x + 44, y, 96, 100, { dark: true });
      ctx.save(); ctx.beginPath(); ctx.rect(c.x + 45, y + 1, 94, 98); ctx.clip();
      drawFoe(app, ui, foe.id, c.x + 92, y + 96, t, { scale: 0.82 });
      ctx.restore();
      y += 106;
      ui.text(foe.name, VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: foe.boss ? C.red : C.gold });
      y += ui.lineH(T.xl) + 2;
      if (foe.intro) { y += ui.text(foe.intro, VIEW_W / 2, y, { size: T.s, align: 'center', w: 160, color: C.muted }).h + 4; }
      if (isRun) { y += drawRunMap(ui, run, c.x + 14, y + 2, c.w - 28) + 6; }
      ui.button('b-fight', foe.boss ? '맞서 싸운다!' : '결투!', c.x + 12, c.y + c.h - 32, c.w - 24, 24, go, { kind: 'primary' });
    },
    back() { go(); return true; },
  };
}

/** Reward choice: 3 cards (rarity frames). Tap to inspect, 가져가기 to confirm. {choices, element, onPick(i)} */
export function rewardScene(app, { choices, element, title = '보상을 고르세요', onPick }) {
  let sel = choices.length === 1 ? 0 : -1;
  let done = false, takenAt = -1;
  const icons = choices.map((ch) => rewardIcon(app, ch, element, 24));
  function select(i) {
    if (sel === i && !done) { confirm(); return; } // second tap on the same card takes it
    sel = i;
  }
  function confirm() {
    if (done || sel < 0) return;
    done = true; takenAt = app.ui.t;
    app.cue('reward.pick', null, 'reward'); app.juice.buzz('reward');
    setTimeout(() => { app.scenes.pop(); onPick(sel); }, app.settings.reduceMotion ? 0 : 260);
  }
  const best = choices.map(rewardRarity).sort((a, b) => ['common', 'rare', 'epic'].indexOf(b) - ['common', 'rare', 'epic'].indexOf(a))[0];
  return {
    overlay: true,
    enter() { app.cue('rarity', { rarity: best }, 'ui.reveal'); },
    back() { return true; },
    render(ctx, t, ui) {
      ui.dim(0.78);
      let y = 40;
      ui.text(title, VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: C.gold });
      y += 22;
      choices.forEach((ch, i) => {
        const r = rewardRarity(ch), rc = RAR_C[r] || C.common;
        const on = sel === i, x = 16, w = VIEW_W - 32, h = 40;
        const lift = on ? -2 : 0, gone = done && i !== sel ? 0.35 : 1;
        ctx.save(); ctx.globalAlpha = gone;
        ui.frame(x, y + lift, w, h, { fill: on ? C.panel3 : C.panel, border: rc });
        ui.img(icons[i], x + 8, y + lift + 8, 24, 24);
        ui.text(ch.name || '', x + 40, y + lift + 8, { size: T.m, bold: true, w: w - 48, maxLines: 1 });
        ui.text(RARITY_NAME[r] || '', x + 40, y + lift + 8 + ui.lineH(T.m), { size: T.xs, color: rc, small: true });
        if (on && takenAt >= 0) { ctx.fillStyle = `rgba(246,200,76,${Math.max(0, 0.5 - (t - takenAt) * 2)})`; ctx.fillRect(x, y, w, h); }
        ctx.restore();
        ui.hit('rw-card', x, y, w, h, () => select(i), { sound: 'ui.select', index: i });
        ui.hit(`rw-card-${i}`, x, y, w, h, () => select(i), { sound: 'ui.select' });
        y += h + 6;
      });
      if (sel >= 0) {
        const ch = choices[sel];
        const desc = particles(ch.desc || '');
        const extra = ch.kind === 'rune' && ch.target ? `${SHAPE_GLYPH[ch.target] || ''} ${RUNE_HOW[ch.target] || ''}` : '';
        const dh = 12 + ui.lineH(T.m) + ui.wrap(desc, VIEW_W - 48, T.s).length * ui.lineH(T.s) + (extra ? ui.wrap(extra, VIEW_W - 48, T.xs).length * ui.lineH(T.xs) + 2 : 0);
        ui.frame(16, y + 2, VIEW_W - 32, dh, { dark: true });
        let yy = y + 7;
        yy += ui.text(ch.name || '', 24, yy, { size: T.m, bold: true, color: C.gold }).h;
        yy += ui.text(desc, 24, yy, { size: T.s, w: VIEW_W - 48 }).h + 2;
        if (extra) ui.text(extra, 24, yy, { size: T.xs, w: VIEW_W - 48, color: C.muted, small: true });
      }
      ui.button('b-take', '가져가기', 16, VIEW_H - 44, VIEW_W - 32, 28, confirm, { kind: 'primary', disabled: sel < 0 || done });
    },
  };
}

/** Floor clear: banner, the heal, the map toward the next floor. {floor, hpFrom, hpTo, maxHp, run, onNext} */
export function floorClearScene(app, { floor, hpFrom, hpTo, maxHp, run, onNext }) {
  const heal = Math.max(0, Math.round(hpTo - hpFrom));
  let done = false, t0 = -1;
  const next = () => { if (done) return; done = true; app.scenes.pop(); onNext && onNext(); };
  return {
    overlay: true,
    enter() { app.audio.play('floorClear'); app.juice.buzz('floorClear'); },
    back() { next(); return true; },
    render(ctx, t, ui) {
      if (t0 < 0) t0 = t;
      ui.dim(0.78);
      const c = modalCard(ui, 184, 170, { border: C.gold });
      let y = c.y + 12;
      ui.text('층 돌파', VIEW_W / 2, y, { size: T.s, align: 'center', color: C.muted }); y += 12;
      ui.text(`${floor}층 정복!`, VIEW_W / 2, y, { size: T.xxl, bold: true, align: 'center', color: C.gold }); y += 22;
      y += ui.text(heal ? `잠시 숨을 고르며 체력을 ${heal} 회복했어요.` : '잠시 숨을 골랐어요.', VIEW_W / 2, y, { size: T.s, align: 'center', w: 164 }).h + 4;
      const k = Math.max(0, Math.min(1, (t - t0 - 0.35) * 3));
      const hp = hpFrom + (hpTo - hpFrom) * k;
      ui.bar(c.x + 14, y, c.w - 28, 10, hp / (maxHp || 1), C.red, { label: `${Math.ceil(hp)}` });
      y += 16;
      drawRunMap(ui, { floor: Math.min(3, floor + 1), duel: 1 }, c.x + 14, y, c.w - 28);
      ui.button('b-next-floor', `${Math.min(3, floor + 1)}층으로`, c.x + 12, c.y + c.h - 30, c.w - 24, 22, next, { kind: 'primary' });
    },
  };
}

/** Run setup: element and (once unlocked) ascension level. {mode:'run', element, onStart(asc)} */
export function runSetupScene(app, { element, onStart }) {
  const rec = app.save.data.records;
  const list = ascensionList(app);
  const max = Math.min(rec.ascensionUnlocked || 0, list.length - 1);
  let cur = Math.min(app.save.data.lastAscension || 0, max);
  const e = app.element(element);
  // 견습 모드: suggested ON for the very first run, then remembered
  let easy = app.save.data.easy == null ? (rec.runs || 0) === 0 : !!app.save.data.easy;
  const ed = (app.data.raw && app.data.raw.easy) || {};
  const asc = (i) => (i ? list[i] || { name: `승천 ${i}`, desc: '' } : { name: '기본', desc: '처음 그대로의 탑이에요.' });
  return {
    overlay: true,
    render(ctx, t, ui) {
      ui.dim(0.78);
      const listH = max > 0 ? Math.min(130, (max + 1) * 30) : 0;
      const h = 104 + (max > 0 ? listH + 16 : 0);
      const c = modalCard(ui, 196, h);
      const X = c.x + 8, W = c.w - 16;
      let y = c.y + 10;
      ui.text(MODE_NAME.run, VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: C.gold }); y += 18;
      if (e) {
        const col = ui.elColors(element);
        ui.icon('element', element, VIEW_W / 2 - 46, y, 12);
        ui.text(`${e.name} 속성으로 출발`, VIEW_W / 2 - 30, y + 1, { size: T.s, color: col.light || col.main });
        y += 16;
      }
      y += ui.toggle('rs-easy', ed.name || '견습 모드', X, y, W, easy, (v) => { easy = v; }, { desc: ed.desc || '적이 덜 아프게 때리고 예고가 길어요. 처음이라면 추천해요.' }) + 6;
      if (max > 0) {
        ui.text('승천 단계', X, y, { size: T.s, color: C.gold }); y += 12;
        ui.scroll('asc', X, y, W, listH, (top) => {
          let yy = top;
          for (let i = 0; i <= max; i++) {
            const a = asc(i);
            ui.button(`asc-${i}`, a.name, X, yy, W - 3, 28, () => { cur = i; }, { align: 'left', sub: a.desc || ' ', selected: i === cur, size: T.s, sound: 'ui.select' });
            yy += 30;
          }
          return yy - top;
        });
        y += listH + 4;
      }
      const bw = (W - 6) / 2, by = c.y + c.h - 30;
      ui.button('b-cancel', '취소', X, by, bw, 22, () => app.scenes.pop(), { sound: 'ui.back' });
      ui.button('b-go', '출발', X + bw + 6, by, bw, 22, () => { app.save.data.lastAscension = cur; app.save.data.easy = easy; app.save.flush(); onStart(cur, easy); }, { kind: 'primary' });
    },
  };
}
