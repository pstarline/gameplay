// Duel HUD, all canvas: TOP_HUD (enemy name, HP, phase pips, pause), arena labels (가드/경직/취약, statuses,
// intent caption, boss seal order), floating numbers, outcome callouts, banners, PLAYER_BAR (HP, ink with
// the ult mark, element rule gauge, combo), intent icon + countdown ring, channel bar, hurt flash.
import { TOP_HUD, ARENA, PLAYER_BAR, TIMING, MOVE_ANSWER, ROLE_OF } from '../contract.js';
import { C, T } from './cui/theme.js';
import { MOVE_NAME, OUTCOME_TEXT, SHAPE_GLYPH, TWIST_TEXT, josa } from './text.js';
import { drawIntentIcon, ringPixels } from './intent-icons.js';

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

const CALL_C = { 'c-parry': '#ffe066', 'c-perfect': '#ffe066', 'c-reflect': '#bff0ff', 'c-interrupt': '#e8b0ff', 'c-break': '#ffb070',
  'c-block': '#d8d0e8', 'c-feint': '#ff9a9a', 'c-hot': '#ff8a5a', 'c-noink': '#ff7a6a', 'c-curse': '#d890ff' };
const FLOAT_C = { dmg: '#ffffff', crit: '#ffe066', hurt: '#ff6a6a', dot: '#d890ff' };
const TAG_C = { 가드: ['#f6c84c', '#2a1a06'], 경직: ['#ffe066', '#2a1a06'], 취약: ['#e04a4a', '#ffffff'] };
const ST_C = { curse: ['#5a2a8a', '#f0d8ff'], burn: ['#a0401a', '#ffffff'], chill: ['#2a6a9a', '#ffffff'], freeze: ['#2a6a9a', '#ffffff'] };

/** Bar with a trailing "ghost" that drains after damage. */
function ghostBar() {
  let gv = 1;
  return { f: 0, g: 1, set(v, max, dt) { const f = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0; gv = f > gv ? f : Math.max(f, gv - dt * 0.5); this.f = f; this.g = gv; } };
}
function drawBar(ui, x, y, w, h, b, hi, lo, text) {
  const g = ui.ctx;
  g.fillStyle = C.edge; g.fillRect(x, y, w, h);
  g.fillStyle = '#1d1329'; g.fillRect(x + 1, y + 1, w - 2, h - 2);
  const iw = w - 2;
  if (b.g > b.f) { g.fillStyle = '#f4eee0'; g.globalAlpha = 0.55; g.fillRect(x + 1, y + 1, Math.round(iw * b.g), h - 2); g.globalAlpha = 1; }
  if (b.f > 0) {
    const fw = Math.max(1, Math.round(iw * b.f)), top = Math.max(1, Math.round((h - 2) * 0.35));
    g.fillStyle = lo; g.fillRect(x + 1, y + 1, fw, h - 2);
    g.fillStyle = hi; g.fillRect(x + 1, y + 1, fw, top);
  }
  if (text != null) ui.text(text, x + 3, y + (h - ui.lineH(T.xs)) / 2 + 0.5, { size: T.xs, small: true, color: '#ffffff' });
}

export function createHud(app, game, { element, onPause, label = null }) {
  const data = app.data;
  const S = data.duelStrings || {};
  const outcomeText = (k) => OUTCOME_TEXT[k] || (S.OUTCOME && S.OUTCOME[k]) || k;
  const e0 = data.element(element);
  const col = app.ui.elColors(element);
  const foeHp = ghostBar(), hp = ghostBar(), ink = ghostBar();
  let now = 0; // seconds, advanced in update (pauses with the duel)

  // ── effects ──
  let callout = null, banner = null, inkNeed = null, inkShort = -9, comboPop = -9;
  const floaters = [];
  const pop = (text, ms, cls) => ({ text, cls, t0: now, until: now + ms / 1000 });
  function floater(text, cls, x, y) {
    floaters.push({ text, cls, x, y, t0: now });
    while (floaters.length > 8) floaters.shift();
  }
  let shakeT = 0, shakeAmp = 0, flashT = 0;
  const shake = (amp, sec) => { if (app.settings.reduceMotion) return; shakeAmp = Math.max(shakeAmp, amp); shakeT = Math.max(shakeT, sec); };
  const foeX = () => ARENA.x + ARENA.w / 2;

  let curseShownFor = null;
  const ev = {
    hit: (dmg, crit) => floater(String(Math.round(dmg)), crit ? 'crit' : 'dmg', foeX() + (Math.random() * 40 - 20), ARENA.y + 70 + Math.random() * 20),
    hurt: (dmg) => {
      floater(`-${Math.round(dmg)}`, 'hurt', ARENA.x + 40 + Math.random() * 20, ARENA.y + ARENA.h - 40);
      flashT = 0.35;
      shake(3, 0.3);
    },
    parry: () => { callout = pop(outcomeText('parry'), 900, 'c-parry'); shake(2, 0.15); },
    block: (leak) => { callout = pop(leak > 0 ? `막음 (-${Math.round(leak)})` : outcomeText('block'), 700, 'c-block'); },
    reflect: (perfect) => { callout = pop(outcomeText(perfect ? 'perfectReflect' : 'reflect'), 900, perfect ? 'c-perfect' : 'c-reflect'); },
    interrupt: (perfect) => { callout = pop(outcomeText(perfect ? 'perfectInterrupt' : 'interrupt'), 900, perfect ? 'c-perfect' : 'c-interrupt'); },
    guardBreak: () => { callout = pop(outcomeText('break'), 900, 'c-break'); shake(2, 0.15); },
    feint: () => { callout = pop((S.BANNERS && S.BANNERS.feint) || '속임수!', 800, 'c-feint'); },
    combo: (n) => { if (n >= 2) comboPop = now; },
    duelStart: (foe) => { banner = pop(`${josa((foe && foe.name) || game.state.enemy.name, '과/와')}의 결투`, 1600, 'b-start'); },
    bossPhase: (n, twist) => { banner = pop(twist && TWIST_TEXT[twist] ? TWIST_TEXT[twist] : `${n}단계!`, 2000, 'b-phase'); },
    learn: (shape) => { banner = pop(`새 룬: ${SHAPE_GLYPH[shape] || ''} ${data.spell(element, shape).name}`, 1600, 'b-learn'); },
    rule: (el, what) => { if (what === 'overheat') callout = pop((S.BANNERS && S.BANNERS.overheat) || '과열!', 900, 'c-hot'); },
    // not enough ink: say so loudly, flash the ink bar and mark how much the rune needs
    noInk: (need, have) => {
      callout = pop(`잉크 부족! ${have}/${need}`, 1100, 'c-noink');
      inkNeed = { need: Math.min(100, need), until: now + 1.2 };
      inkShort = now;
    },
    // only the first curse on each foe gets the callout (re-applies/refreshes stay quiet; the 저주 tag shows the rest)
    status: (id, who) => {
      const E = game.state.enemy;
      if (who === 'enemy' && id === 'curse' && E && E !== curseShownFor) { curseShownFor = E; callout = pop('저주! 적이 약해져요', 1000, 'c-curse'); }
    },
    dot: (n) => { if (n > 0) floater(String(n), 'dot', foeX() + (Math.random() * 30 - 15), ARENA.y + 96); },
  };
  for (const [k, f] of Object.entries(ev)) game.on(k, f);

  const live = (p) => p && now < p.until;
  const api = {
    events: ev,
    /** Current callout text (e2e / tests). */
    get callout() { return live(callout) ? callout.text : ''; },
    get banner() { return live(banner) ? banner.text : ''; },
    get shake() { return shakeT > 0 ? { x: Math.round((Math.random() * 2 - 1) * shakeAmp), y: Math.round((Math.random() * 2 - 1) * shakeAmp) } : { x: 0, y: 0 }; },
    destroy() { for (const [k, f] of Object.entries(ev)) game.off(k, f); },
    showIntent() { return !!(game.state.showIntent || app.settings.alwaysIntent); },
    update(dt) {
      const s = game.state, P = s.player || {}, E = s.enemy || {};
      now += dt;
      shakeT = Math.max(0, shakeT - dt); if (!shakeT) shakeAmp = 0;
      flashT = Math.max(0, flashT - dt);
      foeHp.set(E.hp || 0, E.maxHp || 1, dt);
      hp.set(P.hp || 0, P.maxHp || 1, dt);
      ink.set(P.ink || 0, P.maxInk || 100, dt);
    },
    /** Canvas layer over the arena + bars. Call after game.render. */
    render(ctx, t, ui) {
      const s = game.state, E = s.enemy || {}, P = s.player || {};
      // top HUD + player bar backdrops
      ctx.fillStyle = '#0b0812'; ctx.fillRect(TOP_HUD.x, TOP_HUD.y, TOP_HUD.w, TOP_HUD.h);
      ctx.fillStyle = '#2a1d3d'; ctx.fillRect(TOP_HUD.x, TOP_HUD.y + TOP_HUD.h - 1, TOP_HUD.w, 1);
      ctx.fillStyle = '#0b0812'; ctx.fillRect(PLAYER_BAR.x, PLAYER_BAR.y, PLAYER_BAR.w, 384 - PLAYER_BAR.y);
      ctx.fillStyle = '#2a1d3d'; ctx.fillRect(PLAYER_BAR.x, PLAYER_BAR.y, PLAYER_BAR.w, 1);
      // intent icon + countdown ring
      const it = api.showIntent() ? incoming(s) : null;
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
        const ans = MOVE_ANSWER[it.kind] ?? it.answer;
        const cap = (S.INTENT && S.INTENT[it.kind]) || `${MOVE_NAME[it.kind] || it.kind}${ans ? ` → ${ANSWER_GLYPH[ans]}` : ''}`;
        chip(ui, cap, cx, cy + 19, 'rgba(11,8,18,0.82)', C.text);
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
      // foe tags + statuses
      const tags = [E.guard ? '가드' : '', E.staggered > 0 ? '경직' : '', E.vulnerable > 0 ? '취약' : ''].filter(Boolean).map((x) => [x, ...TAG_C[x], x === '경직']);
      const SN = S.STATUS || {};
      for (const x of E.statuses || []) if (SN[x.id] && x.t > 0) tags.push([`${SN[x.id]} ${Math.ceil(x.t)}초`, ...(ST_C[x.id] || ['#3a2a4a', '#e8d8ff']), false]);
      if (tags.length) {
        const ws = tags.map(([txt]) => ui.measure(txt, T.xs) + 6), total = ws.reduce((a, b) => a + b, 0) + (tags.length - 1) * 2;
        let x = ARENA.x + (ARENA.w - total) / 2;
        tags.forEach(([txt, bg, fg, blink], i) => {
          if (!(blink && Math.floor(t * 4) % 2)) chip(ui, txt, x + ws[i] / 2, ARENA.y + ARENA.h - 54, bg, fg);
          x += ws[i] + 2;
        });
      }
      // boss seal order
      const sl = s.twist === 'sequence' && Array.isArray(s.sequence) ? s.sequence : null;
      if (sl) {
        const done = Number(s.sequenceIndex) || 0, lw = ui.measure('봉인 순서', T.xs) + 4, w = lw + sl.length * 16 + 6;
        const x = Math.round(ARENA.x + (ARENA.w - w) / 2), y = ARENA.y + ARENA.h - 76;
        ctx.fillStyle = 'rgba(11,8,18,0.82)'; ctx.fillRect(x, y, w, 18);
        ui.text('봉인 순서', x + 3, y + 5, { size: T.xs, small: true, color: C.gold });
        sl.forEach((sh, i) => {
          const sx = x + lw + 3 + i * 16;
          ctx.fillStyle = i === done && Math.floor(t * 2.5) % 2 ? C.gold : C.edge; ctx.fillRect(sx, y + 2, 14, 14);
          ctx.fillStyle = '#2a2140'; ctx.fillRect(sx + 1, y + 3, 12, 12);
          ui.img(ui.iconOf('shape', sh, 12), sx + 1, y + 3, 12, 12, i < done ? 0.35 : 1);
        });
      }
      // top line: stage tag, foe name, phase pips, HP
      let nx = 4;
      const lb = label ? label() : '';
      if (lb) { const w = ui.measure(lb, T.xs) + 6; ctx.fillStyle = C.panel3; ctx.fillRect(nx, 2, w, 9); ui.text(lb, nx + 3, 3, { size: T.xs, small: true, shadow: null }); nx += w + 3; }
      if (E.name) ui.text(E.name, nx, 2, { size: T.s, bold: true });
      if ((E.phases || 1) > 1) for (let i = 1; i <= E.phases; i++) { const px = 190 - (E.phases - i + 1) * 6; ctx.fillStyle = C.edge; ctx.fillRect(px, 3, 5, 5); ctx.fillStyle = i <= (E.phase || 1) ? C.red : C.panel2; ctx.fillRect(px + 1, 4, 3, 3); }
      drawBar(ui, 4, 12, 190, 6, foeHp, '#ff7a6a', '#c8303a');
      // player bar: HP, ink (+ ult mark, need mark), rule gauge, combo
      const y = PLAYER_BAR.y + 3;
      drawBar(ui, 4, y, 66, 11, hp, '#ff8a8a', '#d8323e', `${Math.ceil(P.hp || 0)}`);
      const ultReady = (P.ink || 0) >= TIMING.ultInk && (s.shapes || []).includes('star');
      const ix = 74, iw = 66;
      drawBar(ui, ix, y, iw, 11, ink, ultReady ? '#fff0a0' : '#9fe0ff', ultReady ? '#e0a020' : '#3a8ae8', `${Math.floor(P.ink || 0)}`);
      const ux = ix + 1 + Math.round((iw - 2) * TIMING.ultInk / 100);
      ctx.fillStyle = C.edge; ctx.fillRect(ux - 1, y - 2, 3, 15); ctx.fillStyle = C.gold; ctx.fillRect(ux, y - 1, 1, 13);
      const sa = now - inkShort;
      if (sa < 0.6 && (app.settings.reduceMotion || Math.floor(sa * 10) % 2 === 0)) { ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 2; ctx.strokeRect(ix - 1, y - 1, iw + 2, 13); }
      if (inkNeed && now < inkNeed.until) { const nx2 = ix + 1 + Math.round((iw - 2) * inkNeed.need / 100); ctx.fillStyle = '#ff4a3a'; ctx.fillRect(nx2 - 1, y - 3, 2, 17); }
      const r = P.rule || null;
      const rx = 144, rw = 44;
      ui.text((r && (r.label || r.name)) || (e0 ? e0.ruleName : ''), rx, y - 1, { size: T.xs, small: true, color: r && typeof r.beat === 'number' && (r.beat < 0.12 || r.beat > 0.88) ? '#ffffff' : col.light || col.main, w: 0, maxLines: 1 });
      const rf = r && r.max ? Math.max(0, Math.min(1, r.value / r.max)) : 0;
      ctx.fillStyle = C.edge; ctx.fillRect(rx, y + 7, rw, 5); ctx.fillStyle = '#1d1329'; ctx.fillRect(rx + 1, y + 8, rw - 2, 3);
      if (!(rf >= 1 && Math.floor(t * 5) % 2)) { ctx.fillStyle = col.main; ctx.fillRect(rx + 1, y + 8, Math.round((rw - 2) * rf), 3); }
      const cb = P.combo || 0;
      if (cb >= 2) {
        const k = Math.max(0, 1 - (now - comboPop) * 4);
        ui.text(`${cb}`, 202, y - 2 - k * 2, { size: T.l + k * 3, bold: true, align: 'center', color: C.gold });
        ui.text('콤보', 202, y + 8, { size: T.xs, small: true, align: 'center', color: C.gold });
      }
      if (flashT > 0) { ctx.globalAlpha = Math.min(0.45, flashT * 1.3); ctx.fillStyle = '#d0202a'; ctx.fillRect(0, 0, 216, 384); ctx.globalAlpha = 1; }
    },
    /** Drawn after the 주문서 and tutorial panel: floaters, callout, banner, pause button. */
    renderTop(ctx, t, ui) {
      for (let i = floaters.length - 1; i >= 0; i--) if (now - floaters[i].t0 > 0.9) floaters.splice(i, 1);
      ctx.save(); ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
      for (const f of floaters) {
        const a = now - f.t0, big = f.cls === 'crit' || Number(f.text) >= 30;
        ui.text(f.text, f.x, f.y - 6 - a * 16, { size: big ? T.xl + 2 : T.l + 1, bold: true, align: 'center', color: FLOAT_C[f.cls] || '#fff', alpha: Math.min(1, (0.9 - a) * 4) });
      }
      ctx.restore();
      if (live(banner)) {
        const a = Math.min(1, (now - banner.t0) * 6, (banner.until - now) * 4);
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = 'rgba(11,8,18,0.8)'; ctx.fillRect(0, ARENA.y + 94, 216, 18);
        ctx.fillStyle = banner.cls === 'b-phase' ? C.red : C.gold; ctx.fillRect(0, ARENA.y + 94, 216, 1); ctx.fillRect(0, ARENA.y + 111, 216, 1);
        ui.text(banner.text, 108, ARENA.y + 98, { size: T.m, bold: true, align: 'center', color: banner.cls === 'b-learn' ? '#bff0ff' : C.text });
        ctx.restore();
      }
      if (live(callout)) {
        const a = now - callout.t0, k = Math.max(0, 1 - a * 6);
        ui.text(callout.text, 108, ARENA.y + 78 - k * 4, { size: (callout.cls === 'c-block' ? T.l : T.xl) + k * 4, bold: true, align: 'center', color: CALL_C[callout.cls] || C.text, alpha: Math.min(1, (callout.until - now) * 5) });
      }
      ui.iconButton('hud-pause', '||', 199, 2, () => onPause(), { size: 15 });
    },
  };
  return api;
}

/** Small label chip centred at (cx, y). */
function chip(ui, text, cx, y, bg, fg) {
  const w = Math.round(ui.measure(text, T.xs) + 6), x = Math.round(cx - w / 2);
  ui.ctx.fillStyle = bg; ui.ctx.fillRect(x, y, w, 9);
  ui.text(text, x + 3, y + 1, { size: T.xs, small: true, color: fg, shadow: null });
}
