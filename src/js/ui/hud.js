// In-run HUD (DOM overlay positioned over the game rect; pointer-transparent except the pause button).
import { SHAPES } from '../legacy-contract.js';
import { h, btn, clear } from './dom.js';
import { createHp, createBar, createRuleGauge } from './hud-gauges.js';
import { SHAPE_NAME, TWIST_NAME, TWIST_DESC } from './text.js';

const STATUS_NAME = { burn: '화상', chill: '둔화', freeze: '빙결', wet: '젖음', shock: '감전', stun: '기절', poison: '중독', root: '속박', blind: '실명', curse: '저주', oil: '기름', push: '밀림' };

export function createHud(app, game, { mode = 'run', onPause }) {
  const st0 = game.state;
  const element = st0.element;
  const hp = createHp();
  const ink = createBar('ink', '잉크');
  const focus = createBar('focus', '집중');
  const rule = createRuleGauge(app, element);
  const statuses = h('div.statuses');
  const where = h('div.where.small');
  const bossName = h('span.boss-name'); const bossPhase = h('span.boss-phase'); const bossFill = h('div.fill'); const bossGhost = h('div.ghost');
  const boss = h('div.boss', { hidden: true }, h('div.boss-top', bossName, bossPhase), h('div.bar.bar-boss', bossGhost, bossFill));
  const seq = h('div.seq', { hidden: true });
  const mirror = h('div.mirror-frame', { hidden: true }, h('span.mirror-tag', '거울 반전'));
  const comboN = h('b.combo-n'); const combo = h('div.combo-ctr', { hidden: true }, comboN, h('span.combo-l', '콤보'));
  const shapes = h('div.shapes');
  const dodge = h('div.dodge', h('div.dodge-fill'), h('span', '회피'));
  const shield = h('span.shield-chip', { hidden: true });
  const bannerBig = h('div.banner.big'); const bannerMid = h('div.banner.mid'); const bannerSmall = h('div.banner.small-b');
  const pauseBtn = btn(h('span.pause-ic'), () => onPause(), { cls: 'btn-icon hud-pause pe', attrs: { 'aria-label': '일시정지' } });

  const el = h(`div.hud.mode-${mode}`,
    mirror,
    h('div.hud-tl', hp.el, ink.el, focus.el, h('div.hud-mini', dodge, shield, statuses)),
    h('div.hud-tc', where, boss, seq),
    h('div.hud-tr', rule.el, pauseBtn),
    combo,
    h('div.hud-bc', shapes),
    bannerBig, bannerMid, bannerSmall);
  app.tint(el, element);

  // ── known shapes strip ──
  let shapeKey = '';
  function buildShapes(list) {
    clear(shapes);
    for (const s of SHAPES) {
      if (!list.includes(s)) continue;
      const sp = app.spell(`${element}.${s}`);
      shapes.appendChild(h('div.shape-slot', { dataset: { shape: s }, title: sp ? sp.name : SHAPE_NAME[s] },
        app.icon('shape', s, 16, 'icon'), h('span.shape-name', SHAPE_NAME[s])));
    }
  }

  // ── banners ──
  const timers = new Map();
  function banner(slot, html, ms = 1600, cls = '') {
    clearTimeout(timers.get(slot));
    clear(slot);
    slot.className = slot.className.split(' ').filter((c) => ['banner', 'big', 'mid', 'small-b'].includes(c)).join(' ');
    if (cls) cls.split(' ').forEach((c) => slot.classList.add(c));
    slot.append(...(Array.isArray(html) ? html : [html]));
    slot.classList.remove('show'); void slot.offsetWidth; slot.classList.add('show');
    timers.set(slot, setTimeout(() => slot.classList.remove('show'), ms));
  }

  const nameOf = (list, id) => { const x = (app.DATA[list] || []).find((r) => r.id === id); return x ? x.name : null; };
  const ev = {
    fizzle: (reason) => banner(bannerSmall, h('span', h('b', '불발 '), reason || '룬을 알아보지 못했어요'), 1300, 'b-fizzle'),
    reaction: (id) => banner(bannerMid, [h('small', '반응'), h('b', nameOf('REACTIONS', id) || id)], 1200, 'b-reaction'),
    combo: (id) => banner(bannerMid, [h('small', '조합 마법'), h('b', nameOf('COMBOS', id) || id)], 1400, 'b-combo'),
    bossStart: (b) => banner(bannerBig, [h('small', '보스 등장'), h('b', (b && b.name) || (game.state.boss && game.state.boss.name) || '')], 2200, 'b-boss'),
    bossPhase: (n, twist) => banner(bannerBig, [h('small', `${n}페이즈`), h('b', twist ? TWIST_NAME[twist] || twist : '보스가 분노했어요'), twist && TWIST_DESC[twist] ? h('span.b-desc', TWIST_DESC[twist]) : null].filter(Boolean), 2600, 'b-phase'),
    roomClear: () => banner(bannerBig, [h('b', '방 클리어!')], 1300, 'b-clear'),
    floorClear: (f) => banner(bannerBig, [h('small', `${f}층`), h('b', '층 클리어!')], 2000, 'b-clear'),
    roomStart: () => { const s = game.state; if (s.room === 1 && mode === 'run') { const fl = (app.DATA.FLOORS || [])[s.floor - 1]; banner(bannerBig, [h('small', `${s.floor}층`), h('b', fl ? fl.name : `${s.floor}층`)], 1800, 'b-floor'); } },
    learn: (shape) => {
      shapeKey = ''; // rebuild then flash
      setTimeout(() => { const n = shapes.querySelector(`[data-shape="${shape}"]`); if (n) n.classList.add('flash'); }, 30);
      const sp = app.spell(`${element}.${shape}`);
      banner(bannerMid, [h('small', '새 룬 습득'), h('b', sp ? sp.name : SHAPE_NAME[shape] || shape)], 1800, 'b-learn');
    },
    rule: (el, what) => {
      const B = (app.DATA.STRINGS && app.DATA.STRINGS.BANNERS) || {};
      const k = `${el}.${what}`;
      if (k === 'fire.overheat') banner(bannerMid, [h('b', B.overheat || '과열!')], 1200, 'b-hot');
      else if (k === 'light.radiance') banner(bannerMid, [h('b', B.radiance || '광휘 충전 완료')], 1300, 'b-learn');
      else if (k === 'arcane.echo') banner(bannerSmall, h('span', '메아리!'), 800, 'b-info');
      else if (k === 'water.refund') banner(bannerSmall, h('span', '잉크 +15 돌려받음'), 900, 'b-info');
      else if (k === 'shadow.price') banner(bannerSmall, h('span', '모자란 잉크를 체력으로 치렀어요'), 900, 'b-fizzle');
      else if (k === 'sequence.reset') banner(bannerSmall, h('span', '순서가 틀렸어요! 처음부터 다시'), 1200, 'b-fizzle');
      else if (k === 'sequence.break') banner(bannerBig, [h('b', '봉인 해제!')], 1400, 'b-clear');
      if (el === 'lightning') { rule.el.classList.remove('beat-hit', 'beat-miss'); void rule.el.offsetWidth; rule.el.classList.add(what === 'beat' ? 'beat-hit' : 'beat-miss'); }
    },
    blocked: (reason) => banner(bannerSmall, h('span', reason || '먹물이 그림판을 가렸어요'), 900, 'b-fizzle'),
  };
  for (const [k, f] of Object.entries(ev)) if (k !== 'blocked') game.on(k, f);

  let comboShown = 0, bossGhostV = 1, seqKey = '', statusKey = '', warnShown = null, shieldShown = 0;
  const tr = el.querySelector('.hud-tr');
  return {
    el,
    events: ev,
    /** Adds a control to the top-right cluster, left of the pause button. */
    addCorner(node) { tr.insertBefore(node, pauseBtn); },
    destroy() { for (const [k, f] of Object.entries(ev)) if (k !== 'blocked') game.off(k, f); timers.forEach((t) => clearTimeout(t)); },
    update(dt) {
      const s = game.state;
      hp.update(s.hp, s.maxHp);
      ink.update(s.ink, s.maxInk, dt);
      focus.update(s.focus, s.maxFocus, dt);
      rule.update(s.rule, s.beat);
      const sk = (s.shapes || []).join(',');
      if (sk !== shapeKey) { shapeKey = sk; buildShapes(s.shapes || []); }
      // sequence twist: highlight the shapes in order with progress
      const seqList = s.twist === 'sequence' && Array.isArray(s.sequence) ? s.sequence : null;
      const qk = seqList ? `${seqList.join(',')}|${s.sequenceIndex ?? ''}` : '';
      if (qk !== seqKey) {
        seqKey = qk; seq.hidden = !seqList; clear(seq);
        if (seqList) {
          const done = Number(s.sequenceIndex) || 0;
          seq.append(h('span.seq-l.small', '봉인 순서'), ...seqList.map((sh, i) => h(`div.seq-slot${i < done ? '.done' : ''}${i === done ? '.next' : ''}`, app.icon('shape', sh, 16, 'icon'))));
        }
      }
      mirror.hidden = s.twist !== 'mirror';
      if ((s.twistWarn || null) !== warnShown) {
        warnShown = s.twistWarn || null;
        if (warnShown === 'mirror') banner(bannerMid, [h('small', '경고'), h('b', '곧 룬이 좌우로 뒤집혀요!')], 1800, 'b-hot');
        else if (warnShown) banner(bannerMid, [h('small', '경고'), h('b', TWIST_NAME[warnShown] || warnShown)], 1800, 'b-hot');
      }
      const sh = Math.max(0, Math.ceil(s.shield || 0));
      if (sh !== shieldShown) { shieldShown = sh; shield.hidden = !sh; shield.textContent = `보호막 ${sh}`; }
      // floor / room
      const w = mode === 'practice' ? '연습방' : s.roomType === 'rest' ? `${s.floor}층 · 휴식처` : `${s.floor}층 · 방 ${s.room}/${s.roomsPerFloor || 7}`;
      if (where.textContent !== w) where.textContent = w;
      // boss
      if (s.boss) {
        boss.hidden = false; where.hidden = true;
        if (bossName.textContent !== s.boss.name) bossName.textContent = s.boss.name;
        const ph = `${s.boss.phase ? `${s.boss.phase}페이즈` : ''}${s.boss.shielded ? ' · 보호막' : ''}`;
        boss.classList.toggle('shielded', !!s.boss.shielded);
        if (bossPhase.textContent !== ph) bossPhase.textContent = ph;
        const f = s.boss.maxHp ? Math.max(0, s.boss.hp / s.boss.maxHp) : 0;
        bossGhostV = f > bossGhostV ? f : Math.max(f, bossGhostV - dt * 0.4);
        bossFill.style.width = `${f * 100}%`; bossGhost.style.width = `${bossGhostV * 100}%`;
      } else { boss.hidden = true; where.hidden = false; bossGhostV = 1; }
      // combo
      const c = s.combo || 0;
      if (c !== comboShown) {
        combo.hidden = c < 2;
        comboN.textContent = String(c);
        if (c > comboShown) { combo.classList.remove('pop'); void combo.offsetWidth; combo.classList.add('pop'); }
        comboShown = c;
      }
      // statuses on the player
      const sts = Array.isArray(s.statuses) ? s.statuses.map((x) => (typeof x === 'string' ? x : x && x.id)).filter(Boolean) : [];
      const sk2 = sts.join(',');
      if (sk2 !== statusKey) { statusKey = sk2; clear(statuses); sts.forEach((id) => statuses.appendChild(h(`span.st.st-${id}`, STATUS_NAME[id] || id))); }
      // dodge cooldown
      const cd = Math.max(0, Math.min(1, (s.dodgeCd || 0) / 1.2));
      dodge.style.setProperty('--cd', cd.toFixed(3));
      dodge.classList.toggle('ready', cd <= 0);
      el.classList.toggle('focus-on', (s.timeScale ?? 1) < 0.99);
    },
  };
}
