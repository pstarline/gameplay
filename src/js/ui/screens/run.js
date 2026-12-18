// Run overlays: duel intro card (boss intro with a banner), reward choice, floor clear with the heal,
// and the run setup sheet (element + ascension). The summary screen lives in summary.js.
import { h, btn, clear } from '../dom.js';
import { runMap, foePortrait } from '../run-map.js';
import { rewardIcon, rewardRarity, RARITY_NAME, ascensionList, MODE_NAME } from '../modes.js';
import { SHAPE_GLYPH, josa } from '../text.js';

// data templates write '{spell}을(를)': pick the right particle for the filled-in word
const particles = (t) => String(t).replace(/([가-힣A-Za-z0-9]+)(을\(를\)|이\(가\)|은\(는\)|과\(와\))/g, (_, w, p) => josa(w, `${p[0]}/${p[2]}`));
import { RUNE_HOW } from '../../contract.js';

/** Intro card before each duel: {foe (foeInfo), run, mode, onGo}. Tap anywhere to fight. */
export function introScene(app, { foe, run, mode, onGo }) {
  const portrait = foePortrait(app, foe.id, { w: 96, h: 112 });
  let done = false;
  const go = () => { if (done) return; done = true; app.scenes.pop(); onGo && onGo(); };
  const card = h(`div.intro-card.frame${foe.boss ? '.boss' : ''}`,
    foe.boss ? h('div.boss-banner', h('span', '보스 출현')) : null,
    h('div.intro-kicker.small', foe.title || `${run.floor}층`),
    h('div.intro-portrait', portrait),
    h('h2.intro-name', foe.name),
    foe.intro ? h('p.intro-line.small', foe.intro) : null,
    mode === 'run' || mode === 'daily' ? runMap(run) : null,
    btn(foe.boss ? '맞서 싸운다!' : '결투!', go, { kind: 'primary', cls: 'b-fight' }));
  const el = h(`div.intro${foe.boss ? '.is-boss' : ''}`, card);
  el.addEventListener('click', (e) => { if (!e.target.closest('button')) go(); });
  return {
    el, overlay: true,
    music: foe.boss ? 'boss' : undefined,
    enter() {
      app.audio.play(foe.boss ? 'bossStart' : 'ui.reveal');
      if (foe.boss) app.juice.buzz('bossIntro');
    },
    render(ctx, t) { portrait.tick(t); },
    back() { go(); return true; },
  };
}

/** Reward choice: 3 cards (rarity frames). Tap to inspect, 가져가기 to confirm. {choices, element, onPick(i)} */
export function rewardScene(app, { choices, element, title = '보상을 고르세요', onPick }) {
  let sel = -1;
  let done = false;
  const detail = h('div.rw-detail.frame.dark');
  const take = btn('가져가기', () => confirm(), { kind: 'primary', cls: 'b-take' });
  const cards = choices.map((ch, i) => {
    const r = rewardRarity(ch);
    const b = btn(h('span.rw-in',
      h('span.rw-ic', rewardIcon(app, ch, element, 24)),
      h('span.rw-text', h('b.rw-name', ch.name || ''), h('span.rw-rar.small', RARITY_NAME[r] || ''))),
    () => select(i), { cls: `rw-card r-${r}`, sound: 'ui.select', attrs: { 'data-i': String(i), 'data-kind': ch.kind || '' } });
    return b;
  });
  function select(i) {
    if (sel === i && !done) { confirm(); return; } // second tap on the same card takes it
    sel = i;
    cards.forEach((c, k) => c.classList.toggle('on', k === i));
    const ch = choices[i];
    clear(detail).append(h('b', ch.name || ''), h('p.small', particles(ch.desc || '')));
    if (ch.kind === 'rune' && ch.target) detail.append(h('p.small.muted', `${SHAPE_GLYPH[ch.target] || ''} ${RUNE_HOW[ch.target] || ''}`));
    detail.hidden = false;
    take.disabled = false;
  }
  function confirm() {
    if (done || sel < 0) return;
    done = true;
    cards[sel].classList.add('taken');
    app.cue('reward.pick', null, 'reward'); app.juice.buzz('reward');
    setTimeout(() => { app.scenes.pop(); onPick(sel); }, app.settings.reduceMotion ? 0 : 260);
  }
  detail.hidden = true; take.disabled = true;
  const el = h('div.reward',
    h('div.reward-card',
      h('h2.reward-title', title),
      h('div.rw-list', cards),
      detail,
      take));
  if (choices.length === 1) select(0);
  const best = choices.map(rewardRarity).sort((a, b) => ['common', 'rare', 'epic'].indexOf(b) - ['common', 'rare', 'epic'].indexOf(a))[0];
  return { el, overlay: true, enter() { app.cue('rarity', { rarity: best }, 'ui.reveal'); }, back() { return true; } };
}

/** Floor clear: banner, the heal, the map toward the next floor. {floor, hpFrom, hpTo, maxHp, run, onNext} */
export function floorClearScene(app, { floor, hpFrom, hpTo, maxHp, run, onNext }) {
  const fill = h('div.fill'), num = h('span.bar-num', `${Math.ceil(hpFrom)}`);
  const bar = h('div.bar.bar-hp.fc-hp', h('div.ghost'), fill, num);
  const pct = (v) => `${Math.max(0, Math.min(100, (v / (maxHp || 1)) * 100)).toFixed(1)}%`;
  fill.style.width = pct(hpFrom);
  const heal = Math.max(0, Math.round(hpTo - hpFrom));
  let done = false;
  const next = () => { if (done) return; done = true; app.scenes.pop(); onNext && onNext(); };
  const el = h('div.floor-clear',
    h('div.fc-card.frame',
      h('div.fc-kicker.small', '층 돌파'),
      h('h2.fc-title', `${floor}층 정복!`),
      h('p.small', heal ? `잠시 숨을 고르며 체력을 ${heal} 회복했어요.` : '잠시 숨을 골랐어요.'),
      bar,
      runMap({ floor: Math.min(3, floor + 1), duel: 1 }),
      btn(`${Math.min(3, floor + 1)}층으로`, next, { kind: 'primary', cls: 'b-next-floor' })));
  return {
    el, overlay: true,
    enter() {
      app.audio.play('floorClear'); app.juice.buzz('floorClear');
      setTimeout(() => { fill.style.width = pct(hpTo); num.textContent = `${Math.ceil(hpTo)}`; }, 350);
    },
    back() { next(); return true; },
  };
}

/** Run setup: element and (once unlocked) ascension level. {mode:'run', element, onStart(asc)} */
export function runSetupScene(app, { element, onStart }) {
  const rec = app.save.data.records;
  const list = ascensionList(app);
  const max = Math.min(rec.ascensionUnlocked || 0, list.length - 1);
  let cur = Math.min(app.save.data.lastAscension || 0, max);
  const e = app.element(element);
  const rows = h('div.asc-list');
  function paint() {
    clear(rows);
    for (let i = 0; i <= max; i++) {
      const a = i ? list[i] || { name: `승천 ${i}`, desc: '' } : { name: '기본', desc: '처음 그대로의 탑이에요.' };
      rows.appendChild(btn(h('span.asc-in', h('b', a.name), h('span.small.muted', a.desc || '')), () => { cur = i; paint(); },
        { cls: `asc-row${i === cur ? ' on' : ''}`, sound: 'ui.select', attrs: { 'data-asc': String(i), 'aria-pressed': String(i === cur) } }));
    }
  }
  paint();
  // 견습 모드: suggested ON for the very first run, then remembered
  let easy = app.save.data.easy == null ? (rec.runs || 0) === 0 : !!app.save.data.easy;
  const ed = (app.data.raw && app.data.raw.easy) || {};
  const sw = h(`button.switch${easy ? '.on' : ''}`, { type: 'button', role: 'switch', 'aria-checked': String(easy), 'aria-label': '견습 모드' }, h('i'));
  const easyRow = h('div.set-row.toggle.rs-easy', h('div.grow', h('div.set-label', ed.name || '견습 모드'),
    h('p.small.muted', ed.desc || '적이 덜 아프게 때리고 예고가 길어요. 처음이라면 추천해요.')), sw);
  easyRow.addEventListener('click', () => { easy = !easy; sw.classList.toggle('on', easy); sw.setAttribute('aria-checked', String(easy)); app.audio.play('ui.select'); });
  const el = h('div.run-setup',
    h('div.rs-card.frame',
      h('h2.rs-title', MODE_NAME.run),
      e ? app.tint(h('div.rs-el', app.icon('element', element, 16, 'icon'), h('span', `${e.name} 속성으로 출발`)), element) : null,
      easyRow,
      max > 0 ? h('div.small.gold', '승천 단계') : null,
      max > 0 ? h('div.scroll.asc-scroll', rows) : null,
      h('div.row',
        btn('취소', () => app.scenes.pop(), { cls: 'grow b-cancel', sound: 'ui.back' }),
        btn('출발', () => { app.save.data.lastAscension = cur; app.save.data.easy = easy; app.save.flush(); onStart(cur, easy); }, { kind: 'primary', cls: 'grow b-go' }))));
  return { el, overlay: true };
}
