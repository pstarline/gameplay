// Duel HUD. DOM (crisp text): TOP_HUD (enemy name, HP, phase pips, pause), arena labels
// (가드/경직/취약, intent caption), floating numbers, outcome callouts, banners, PLAYER_BAR
// (HP, ink with the ult mark, element rule gauge, combo). Canvas: intent icon + countdown ring,
// channel bar, bar backdrops, hurt flash.
import { TOP_HUD, ARENA, PLAYER_BAR, TIMING, MOVE_ANSWER, ROLE_OF } from '../contract.js';
import { h, btn, clear } from './dom.js';
import { MOVE_NAME, OUTCOME_TEXT, SHAPE_GLYPH, TWIST_TEXT, josa } from './text.js';
import { drawIntentIcon, ringPixels } from './intent-icons.js';

const lp = (v) => `calc(var(--u) * ${v})`;
const box = (r) => ({ left: lp(r.x), top: lp(r.y), width: lp(r.w), height: lp(r.h) });
export const INTENT_Y = ARENA.y + 20; // intent icon centre (logical)

/** What the player must answer now: the foe's intent, or (once launched) the nearest missile still in flight. */
export function incoming(s) {
  const E = (s && s.enemy) || {};
  if (E.intent) { const it = E.intent; return it.impact > it.dur ? { ...it, dur: it.impact } : it; }
  let best = null;
  for (const m of (s && s.missiles) || []) {
    if (!m || m.done || !m.flight) continue;
    const left = m.flight - (m.t || 0), dur = m.total || m.flight;
    if (!best || left < best.left) best = { kind: m.kind === 'volley' ? 'volley' : 'missile', dur, t: dur - left, left };
  }
  return best;
}
const ANSWER_GLYPH = Object.fromEntries(Object.entries(ROLE_OF).map(([shape, role]) => [role, SHAPE_GLYPH[shape]]));

function bar(cls, label) {
  const ghost = h('div.ghost'), fill = h('div.fill'), num = h('span.bar-num');
  const el = h(`div.bar.${cls}`, { 'aria-label': label }, ghost, fill, num);
  let gv = 1;
  return {
    el, fill, num,
    set(v, max, dt, text) {
      const f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
      gv = f > gv ? f : Math.max(f, gv - dt * 0.5);
      const w = `${(f * 100).toFixed(1)}%`, g = `${(gv * 100).toFixed(1)}%`;
      if (fill.style.width !== w) fill.style.width = w;
      if (ghost.style.width !== g) ghost.style.width = g;
      if (text != null && num.textContent !== text) num.textContent = text;
    },
  };
}

export function createHud(app, game, { element, onPause, label = null }) {
  const data = app.data;
  const S = data.duelStrings || {};
  const outcomeText = (k) => OUTCOME_TEXT[k] || (S.OUTCOME && S.OUTCOME[k]) || k;
  const e0 = data.element(element);

  // ── top HUD ──
  const foeName = h('span.foe-name');
  const stage = h('span.stage-tag', { hidden: true });
  const pips = h('span.pips');
  const foeHp = bar('bar-foe', '적 체력');
  const pauseBtn = btn(h('span.pause-ic'), () => onPause(), { cls: 'btn-icon hud-pause pe', attrs: { 'aria-label': '일시정지' }, sound: 'ui.click' });
  const top = h('div.top-hud', { style: box(TOP_HUD) }, h('div.top-main', h('div.top-line', h('span.top-name', stage, foeName), pips), foeHp.el), pauseBtn);

  // ── arena overlays ──
  const intentCap = h('div.intent-cap', { hidden: true, style: { top: lp(INTENT_Y + 19) } });
  const tags = h('div.foe-tags', { style: { top: lp(ARENA.y + ARENA.h - 54) } });
  // boss 'sequence' twist (star_eater's seal): the rune order to draw, with progress
  const seq = h('div.seq-row', { hidden: true, style: { top: lp(ARENA.y + ARENA.h - 74) } });
  const floaters = h('div.floaters', { style: box(ARENA) });
  const callout = h('div.callout', { style: { top: lp(ARENA.y + 82) } });
  const banner = h('div.banner', { style: { top: lp(ARENA.y + 96) } });

  // ── player bar ──
  const hp = bar('bar-hp', '체력');
  const ink = bar('bar-ink', '잉크');
  ink.el.appendChild(h('i.ult-mark', { style: { left: `${TIMING.ultInk}%` }, title: '궁극기 80' }));
  const needMark = h('i.ink-need');
  ink.el.appendChild(needMark);
  const ruleName = h('span.rule-name', e0 ? e0.ruleName : '');
  const ruleFill = h('div.fill');
  const rule = h('div.rule', ruleName, h('div.rule-bar', ruleFill));
  const comboN = h('b.combo-n');
  const combo = h('div.combo', { hidden: true }, comboN, h('span', '콤보'));
  const pbar = h('div.player-bar', { style: box(PLAYER_BAR) }, hp.el, ink.el, rule, combo);

  const el = h('div.duel-hud', top, intentCap, tags, seq, floaters, callout, banner, pbar);
  app.tint(el, element);

  // ── effects ──
  const timers = new Map();
  function pop(node, text, ms, cls = '') {
    clearTimeout(timers.get(node));
    node.textContent = text;
    node.className = node.className.split(' ')[0] + (cls ? ` ${cls}` : '');
    node.classList.remove('show'); void node.offsetWidth; node.classList.add('show');
    timers.set(node, setTimeout(() => node.classList.remove('show'), ms));
  }
  function floater(text, cls, x, y) {
    const n = h(`span.floater.${cls}`, { style: { left: lp(x - ARENA.x), top: lp(y - ARENA.y) } }, text);
    floaters.appendChild(n);
    setTimeout(() => n.remove(), 900);
    while (floaters.children.length > 8) floaters.firstChild.remove();
  }
  let shakeT = 0, shakeAmp = 0, flashT = 0;
  const shake = (amp, sec) => { if (app.settings.reduceMotion) return; shakeAmp = Math.max(shakeAmp, amp); shakeT = Math.max(shakeT, sec); };
  const foeX = () => ARENA.x + ARENA.w / 2;

  let curseShownFor = null;
  const ev = {
    hit: (dmg, crit) => floater(String(Math.round(dmg)), `${crit ? 'crit' : 'dmg'}${dmg >= 30 ? '.big' : ''}`, foeX() + (Math.random() * 40 - 20), ARENA.y + 70 + Math.random() * 20),
    hurt: (dmg) => {
      floater(`-${Math.round(dmg)}`, 'hurt', ARENA.x + 40 + Math.random() * 20, ARENA.y + ARENA.h - 40);
      flashT = 0.35;
      shake(3, 0.3);
    },
    parry: () => { pop(callout, outcomeText('parry'), 900, 'c-parry'); shake(2, 0.15); },
    block: (leak) => pop(callout, leak > 0 ? `막음 (-${Math.round(leak)})` : outcomeText('block'), 700, 'c-block'),
    reflect: (perfect) => { pop(callout, outcomeText(perfect ? 'perfectReflect' : 'reflect'), 900, perfect ? 'c-perfect' : 'c-reflect'); },
    interrupt: (perfect) => pop(callout, outcomeText(perfect ? 'perfectInterrupt' : 'interrupt'), 900, perfect ? 'c-perfect' : 'c-interrupt'),
    guardBreak: () => { pop(callout, outcomeText('break'), 900, 'c-break'); shake(2, 0.15); },
    feint: () => pop(callout, (S.BANNERS && S.BANNERS.feint) || '속임수!', 800, 'c-feint'),
    combo: (n) => { if (n >= 2) { comboN.textContent = `${n}`; combo.hidden = false; combo.classList.remove('pop'); void combo.offsetWidth; combo.classList.add('pop'); } },
    duelStart: (foe) => pop(banner, `${josa((foe && foe.name) || game.state.enemy.name, '과/와')}의 결투`, 1600, 'b-start'),
    bossPhase: (n, twist) => pop(banner, twist && TWIST_TEXT[twist] ? TWIST_TEXT[twist] : `${n}단계!`, 2000, 'b-phase'),
    learn: (shape) => pop(banner, `새 룬: ${SHAPE_GLYPH[shape] || ''} ${data.spell(element, shape).name}`, 1600, 'b-learn'),
    rule: (el, what) => { if (what === 'overheat') pop(callout, (S.BANNERS && S.BANNERS.overheat) || '과열!', 900, 'c-hot'); },
    // not enough ink: say so loudly, flash the ink bar and mark how much the rune needs
    noInk: (need, have) => {
      pop(callout, `잉크 부족! ${have}/${need}`, 1100, 'c-noink');
      needMark.style.left = `${Math.min(100, need)}%`;
      pop(needMark, '', 1200, 'ink-need');
      ink.el.classList.remove('short'); void ink.el.offsetWidth; ink.el.classList.add('short');
    },
    // only the first curse on each foe gets the callout (re-applies/refreshes stay quiet; the 저주 tag shows the rest)
    status: (id, who) => {
      const E = game.state.enemy;
      if (who === 'enemy' && id === 'curse' && E && E !== curseShownFor) { curseShownFor = E; pop(callout, '저주! 적이 약해져요', 1000, 'c-curse'); }
    },
    dot: (n) => { if (n > 0) floater(String(n), 'dot', foeX() + (Math.random() * 30 - 15), ARENA.y + 96); },
  };
  for (const [k, f] of Object.entries(ev)) game.on(k, f);

  let comboShown = 0, nameShown = '', pipKey = '', tagKey = '', capKey = '', seqKey = '';
  return {
    el,
    events: ev,
    get shake() { return shakeT > 0 ? { x: Math.round((Math.random() * 2 - 1) * shakeAmp), y: Math.round((Math.random() * 2 - 1) * shakeAmp) } : { x: 0, y: 0 }; },
    destroy() { for (const [k, f] of Object.entries(ev)) game.off(k, f); timers.forEach((x) => clearTimeout(x)); el.remove(); },
    showIntent() { return !!(game.state.showIntent || app.settings.alwaysIntent); },
    update(dt) {
      const s = game.state, P = s.player || {}, E = s.enemy || {};
      shakeT = Math.max(0, shakeT - dt); if (!shakeT) shakeAmp = 0;
      flashT = Math.max(0, flashT - dt);
      if (E.name && E.name !== nameShown) { nameShown = E.name; foeName.textContent = E.name; }
      const lb = label ? label() : '';
      if (lb !== stage.textContent) { stage.textContent = lb; stage.hidden = !lb; }
      foeHp.set(E.hp || 0, E.maxHp || 1, dt);
      const pk = `${E.phase || 1}/${E.phases || 1}`;
      if (pk !== pipKey) {
        pipKey = pk; clear(pips);
        if ((E.phases || 1) > 1) for (let i = 1; i <= E.phases; i++) pips.appendChild(h(`i.pip${i <= (E.phase || 1) ? '.on' : ''}`));
      }
      hp.set(P.hp || 0, P.maxHp || 1, dt, `${Math.ceil(P.hp || 0)}`);
      ink.set(P.ink || 0, P.maxInk || 100, dt, `${Math.floor(P.ink || 0)}`);
      ink.el.classList.toggle('ult-ready', (P.ink || 0) >= TIMING.ultInk && (s.shapes || []).includes('star'));
      const r = P.rule || null;
      if (r) {
        if (ruleName.textContent !== (r.label || r.name || '')) ruleName.textContent = r.label || r.name || '';
        const f = r.max ? Math.max(0, Math.min(1, r.value / r.max)) : 0;
        ruleFill.style.width = `${(f * 100).toFixed(1)}%`;
        rule.classList.toggle('full', f >= 1);
        // lightning: player.rule.beat is the beat phase 0..1; pulse the gauge on the beat
        rule.classList.toggle('on-beat', typeof r.beat === 'number' && (r.beat < 0.12 || r.beat > 0.88));
      }
      const c = P.combo || 0;
      if (c !== comboShown) { comboShown = c; combo.hidden = c < 2; comboN.textContent = `${c}`; }
      // foe state tags
      const tg = [E.guard ? '가드' : '', E.staggered > 0 ? '경직' : '', E.vulnerable > 0 ? '취약' : ''].filter(Boolean);
      // the foe's statuses (저주 5초 …), so a landed curse/burn/chill is visible with its time left
      const SN = S.STATUS || {};
      const sts = (E.statuses || []).filter((x) => SN[x.id] && x.t > 0).map((x) => [x.id, `${SN[x.id]} ${Math.ceil(x.t)}초`]);
      const tk = tg.join(',') + '|' + sts.map((x) => x[1]).join(',');
      if (tk !== tagKey) {
        tagKey = tk; clear(tags);
        tg.forEach((x) => tags.appendChild(h(`span.tag-${{ 가드: 'guard', 경직: 'stagger', 취약: 'vuln' }[x]}`, x)));
        sts.forEach(([id, txt]) => tags.appendChild(h(`span.tag-st.st-${id}`, txt)));
      }
      const sl = s.twist === 'sequence' && Array.isArray(s.sequence) ? s.sequence : null;
      const sk = sl ? `${sl.join(',')}|${s.sequenceIndex || 0}` : '';
      if (sk !== seqKey) {
        seqKey = sk; seq.hidden = !sl; clear(seq);
        if (sl) {
          const done = Number(s.sequenceIndex) || 0;
          seq.append(h('span.seq-l', '봉인 순서'), ...sl.map((sh, i) => h(`span.seq-slot${i < done ? '.done' : ''}${i === done ? '.next' : ''}`, app.icon('shape', sh, 12, 'icon'))));
        }
      }
      // intent caption (only with the icon)
      const it = this.showIntent() ? incoming(s) : null;
      const ck = it ? it.kind : '';
      if (ck !== capKey) {
        capKey = ck; intentCap.hidden = !it;
        if (it) {
          const ans = MOVE_ANSWER[it.kind] ?? it.answer;
          intentCap.textContent = (S.INTENT && S.INTENT[it.kind]) || `${MOVE_NAME[it.kind] || it.kind}${ans ? ` → ${ANSWER_GLYPH[ans]}` : ''}`;
        }
      }
    },
    /** Canvas layer over the arena + bar backdrops. Call after game.render. */
    render(ctx, t) {
      const s = game.state, E = s.enemy || {};
      // top HUD + player bar backdrops
      ctx.fillStyle = '#0b0812'; ctx.fillRect(TOP_HUD.x, TOP_HUD.y, TOP_HUD.w, TOP_HUD.h);
      ctx.fillStyle = '#2a1d3d'; ctx.fillRect(TOP_HUD.x, TOP_HUD.y + TOP_HUD.h - 1, TOP_HUD.w, 1);
      ctx.fillStyle = '#0b0812'; ctx.fillRect(PLAYER_BAR.x, PLAYER_BAR.y, PLAYER_BAR.w, 384 - PLAYER_BAR.y);
      ctx.fillStyle = '#2a1d3d'; ctx.fillRect(PLAYER_BAR.x, PLAYER_BAR.y, PLAYER_BAR.w, 1);
      // intent icon + countdown ring
      const it = this.showIntent() ? incoming(s) : null;
      if (it) {
        const cx = ARENA.x + ARENA.w / 2, cy = INTENT_Y;
        const left = Math.max(0, (it.dur || 1) - (it.t || 0)), frac = it.dur ? left / it.dur : 0;
        ctx.fillStyle = '#0b0812'; ctx.globalAlpha = 0.8; ctx.fillRect(cx - 14, cy - 14, 29, 29); ctx.globalAlpha = 1;
        const ring = ringPixels(cx, cy, 17);
        const n = Math.round(ring.length * frac);
        ctx.fillStyle = '#3a2d52'; for (const p of ring) ctx.fillRect(p.x, p.y, 1, 1);
        ctx.fillStyle = left < TIMING.parryWindow ? (Math.floor(t * 16) % 2 ? '#ff4a3a' : '#ffffff') : left < 0.7 ? '#ffb02a' : '#f4eee0';
        for (let i = 0; i < n; i++) { const p = ring[i]; ctx.fillRect(p.x, p.y, 2, 2); }
        drawIntentIcon(ctx, it.kind, cx, cy, t, 2);
      }
      // channel bar
      if (E.channel != null && E.channel >= 0) {
        const w = 80, x = ARENA.x + (ARENA.w - w) / 2, y = ARENA.y + ARENA.h - 62;
        const late = E.channel >= 1 - TIMING.lateInterrupt;
        ctx.fillStyle = '#0b0812'; ctx.fillRect(x - 1, y - 1, w + 2, 6);
        ctx.fillStyle = '#2a1d3d'; ctx.fillRect(x, y, w, 4);
        ctx.fillStyle = '#5a3a7a'; ctx.fillRect(x + Math.round(w * (1 - TIMING.lateInterrupt)), y, Math.round(w * TIMING.lateInterrupt), 4);
        ctx.fillStyle = late ? (Math.floor(t * 12) % 2 ? '#ffffff' : '#e070ff') : '#c46cf0';
        ctx.fillRect(x, y, Math.round(w * Math.min(1, E.channel)), 4);
      }
      if (flashT > 0) { ctx.globalAlpha = Math.min(0.45, flashT * 1.3); ctx.fillStyle = '#d0202a'; ctx.fillRect(0, 0, 216, 384); ctx.globalAlpha = 1; }
    },
  };
}
