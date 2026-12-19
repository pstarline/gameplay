// 주문서 — the spell pad. Canvas (logical px): parchment, ink smears, rune guide, live ink trail,
// faint live-guess ghost, released stroke + template ghost (0.4 s), focus gauge.
// DOM (crisp text, positioned on the same logical grid): "주문서" label, live guess chip, release stamp,
// known-rune strip (tap → drawing guide), guide caption.
import { PAD, SHAPES, ROLE_OF, ROLE_NAME, TIMING } from '../contract.js';
import { drawInk, drawGhost, fillPixels, rasterize } from '../input/trail.js';
import { shapePath, RUNE_GUIDE } from '../input/templates.js';
import { h, clear } from './dom.js';
import { SHAPE_NAME, SHAPE_GLYPH, QUALITY_NAME } from './text.js';
import { mixHex } from './data.js';

export const STRIP_W = 20;           // known-rune strip width (logical px)
const GHOST_S = 0.4;                 // template ghost after release
const MORPH_S = 0.15;                // drawn stroke → calligraphic rune
const FLY_S = 0.45;                  // glowing rune lifts off the page toward the enemy
const SIGIL_HELP = 3;                // dotted path for a sigil answer, the first N successful casts
const SIGILS = new Set(['spear', 'zig', 'spiral', 'star']);
const RELEASE_S = 0.7;               // released stroke fade
const STAMP_S = 1.1;                 // stamp on screen
const GUIDE_S = 2.6;                 // rune guide on screen
const CHIP_SURE = 0.6;               // below this the chip is dimmed

const lp = (v) => `calc(var(--u) * ${v})`;

/** n evenly spaced points along a polyline (for the release morph). */
function resampleN(pts, n) {
  if (!pts || pts.length < 2) return Array.from({ length: n }, () => ({ x: (pts && pts[0] && pts[0].x) || 0, y: (pts && pts[0] && pts[0].y) || 0 }));
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = d[d.length - 1] || 1, out = [];
  for (let k = 0, j = 1; k < n; k++) {
    const s = (k / (n - 1)) * L;
    while (j < pts.length - 1 && d[j] < s) j++;
    const f = Math.min(1, Math.max(0, (s - d[j - 1]) / ((d[j] - d[j - 1]) || 1)));
    out.push({ x: pts[j - 1].x + (pts[j].x - pts[j - 1].x) * f, y: pts[j - 1].y + (pts[j].y - pts[j - 1].y) * f });
  }
  return out;
}

/** Drawing area of the pad (pad minus the rune strip and the rolled ends). */
export function padArea(lefty) {
  const x = PAD.x + (lefty ? STRIP_W : 4), w = PAD.w - STRIP_W - 4;
  return { x, y: PAD.y + 9, w, h: PAD.h - 18 };
}

function fallbackParchment(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2614'; g.fillRect(0, 2, w, h - 4);
  g.fillStyle = '#e9d6a6'; g.fillRect(1, 3, w - 2, h - 6);
  g.fillStyle = '#c8a870'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
  return c;
}

/** Deterministic ink blot pixels filling (roughly) a rect. */
function blotPixels(r, seed) {
  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const out = [], cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const lobes = [0, 1, 2, 3, 4].map(() => ({ a: rnd() * 6.28, k: 0.75 + rnd() * 0.35 }));
  for (let y = Math.floor(r.y); y < r.y + r.h; y++) {
    for (let x = Math.floor(r.x); x < r.x + r.w; x++) {
      const dx = (x - cx) / (r.w / 2), dy = (y - cy) / (r.h / 2), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      let edge = 0.78;
      for (const l of lobes) edge += 0.08 * Math.cos(a * 3 - l.a) * l.k;
      if (d < edge) out.push({ x, y, f: d / edge });
    }
  }
  for (let i = 0; i < 6; i++) out.push({ x: Math.round(r.x + rnd() * r.w), y: Math.round(r.y + r.h + rnd() * 4), f: 1 }); // drips
  return out;
}

export function createPad(app, game, { element }) {
  const data = app.data;
  const el0 = data.element(element) || { colors: { main: '#c46cf0', light: '#ffa8f0', dark: '#6a1a70' } };
  // element-tinted glowing ink (v2.1: "spell ink" rather than plain pen)
  const ink = { main: mixHex(el0.colors.dark || el0.colors.main, '#1a1020', 0.35), light: el0.colors.main, glow: mixHex(el0.colors.main, '#e9d6a6', 0.25) };
  const bright = { main: el0.colors.main, light: '#ffffff', glow: el0.colors.light };
  let parchment = null;
  try { parchment = app.art.padArt ? app.art.padArt(PAD.w, PAD.h) : null; } catch (e) { console.warn('[pad] padArt', e); }
  if (!parchment || !parchment.width) parchment = fallbackParchment(PAD.w, PAD.h);

  // ── DOM ──
  const chipIcon = h('span.chip-icon');
  const chipText = h('span.chip-text');
  const chip = h('div.pad-chip', { hidden: true }, chipIcon, chipText);
  const stampIcon = h('span.stamp-icon'); const stampName = h('b.stamp-name'); const stampQ = h('span.stamp-q'); const stampSub = h('span.stamp-sub');
  const stampChant = h('i.stamp-chant');
  const stamp = h('div.pad-stamp', { hidden: true }, h('div.stamp-row', stampIcon, stampName), stampChant, stampQ, stampSub);
  const strip = h('div.pad-strip.pe');
  const caption = h('div.pad-caption', { hidden: true });
  const hint = h('div.pad-hint', '여기에 룬을 그려요');
  const twist = h('div.pad-twist', { hidden: true }, '거울');
  const el = h('div.pad', { style: { left: lp(PAD.x), top: lp(PAD.y), width: lp(PAD.w), height: lp(PAD.h) } },
    h('div.pad-label', '주문서'), twist, hint, chip, stamp, caption, strip);
  app.tint(el, element);

  let t = 0, lastSeen = null, stampT = 0, guide = null, chipKey = '', shapesKey = '', drew = false;
  let released = null; // {points, ghost, at (s), fail}
  let fizzled = null;  // {t, reason}: the engine's fizzle for the stroke released at input.last.t
  let ward = null;     // {kind: 'block'|'reflect', t} while a raised ward waits for its real result
  const blots = new Map();

  const spellLabel = (shape) => { const sp = data.spell(element, shape); return `${sp.name} · ${ROLE_NAME[ROLE_OF[shape]] || ''}`; };
  const iconFor = (shape, size = 16) => app.icon('shape', shape, size, 'icon');

  function showStamp({ shape = null, quality = null, reason = null, outcome = null }) {
    stampT = STAMP_S;
    clear(stampIcon); stampSub.textContent = ''; stampChant.textContent = '';
    stamp.className = 'pad-stamp';
    if (!shape || quality === 'fail' || reason) {
      stamp.classList.add('q-fizzle');
      stampName.textContent = '불발';
      stampQ.textContent = reason || '모양이 애매해요';
      if (shape) stampIcon.appendChild(iconFor(shape, 16));
    } else {
      stamp.classList.add(`q-${quality}`);
      stampIcon.appendChild(iconFor(shape, 16));
      const sp = data.spell(element, shape);
      stampName.textContent = `「${sp.name}」`;
      stampChant.textContent = quality === 'faint' ? '' : sp.chant;
      stampQ.textContent = QUALITY_NAME[quality] || '';
      if (outcome) stampSub.textContent = outcome;
    }
    stamp.hidden = false;
    stamp.classList.remove('pop'); void stamp.offsetWidth; stamp.classList.add('pop');
    app.audio.play(stamp.classList.contains('q-fizzle') ? 'fizzle' : 'stamp', { quality });
  }

  function buildStrip(shapes) {
    clear(strip);
    const list = SHAPES.filter((s) => shapes.includes(s));
    const slot = Math.min(20, Math.floor((PAD.h - 14) / Math.max(1, list.length)));
    strip.style.setProperty('--slot', String(slot));
    for (const s of list) {
      const cost = s === 'star' ? TIMING.ultInk : Math.ceil((data.spell(element, s) || {}).ink || 0);
      const b = h('button.rune-slot', { type: 'button', 'aria-label': `${SHAPE_NAME[s]} 그리는 법 (잉크 ${cost})`, dataset: { shape: s, cost } }, iconFor(s, 16), h('span.rune-cost', String(cost)));
      b.addEventListener('click', () => { app.audio.play('ui.click'); showGuide(s); });
      strip.appendChild(b);
    }
  }

  function showGuide(shape) {
    guide = { shape, t: 0 };
    clear(caption);
    caption.append(h('b', `${SHAPE_GLYPH[shape]} ${spellLabel(shape)}`), h('span', RUNE_GUIDE[shape] || ''));
    caption.hidden = false;
    strip.querySelectorAll('.rune-slot').forEach((n) => n.classList.toggle('on', n.dataset.shape === shape));
  }
  function hideGuide() { guide = null; caption.hidden = true; strip.querySelectorAll('.rune-slot.on').forEach((n) => n.classList.remove('on')); }

  function updateChip(input) {
    let key = '';
    const pv = input.drawing ? input.preview : null;
    if (input.drawing && !pv) key = 'wait';
    else if (pv) key = `${pv.shape}|${pv.locked ? 'L' : pv.ok && pv.score >= CHIP_SURE ? 'S' : 'D'}`;
    if (key === chipKey) return;
    chipKey = key;
    chip.hidden = !key;
    if (!key) return;
    clear(chipIcon);
    chip.className = 'pad-chip';
    if (key === 'wait') { chip.classList.add('dim'); chipText.textContent = '그리는 중…'; return; }
    chipIcon.appendChild(iconFor(pv.shape, 16));
    if (pv.locked) { chip.classList.add('dim', 'locked'); chipText.textContent = `${SHAPE_NAME[pv.shape]} · 모르는 룬`; return; }
    if (!(pv.ok && pv.score >= CHIP_SURE)) chip.classList.add('dim');
    chipText.textContent = spellLabel(pv.shape);
  }

  const uses = () => (app.save && app.save.data && (app.save.data.sigilUses || (app.save.data.sigilUses = {}))) || {};
  function countSigil(shape) {
    const u = uses();
    if ((u[shape] || 0) >= SIGIL_HELP) return;
    u[shape] = (u[shape] || 0) + 1;
    if (app.save && app.save.flush) app.save.flush();
  }
  /** The sigil that answers the foe's current state, if the player still gets help with it. */
  function sigilHint(s) {
    const e = s.enemy;
    if (!e || s.over) return null;
    const want = e.intent && e.intent.kind === 'guard' ? 'spear' : e.staggered > 0.4 ? 'zig' : null;
    if (!want || !(s.shapes || []).includes(want)) return null;
    return (uses()[want] || 0) < SIGIL_HELP ? want : null;
  }

  const api = {
    el,
    showGuide,
    /** Engine fizzle right after a release (no ink, unknown rune…): the stamp shows the engine's reason. */
    onFizzle(reason) {
      const last = app.input && app.input.last;
      // the engine may fizzle this stroke before update() has stamped it: remember the reason so the
      // release shows 불발 + reason (e.g. 잉크 부족) instead of a success stamp
      fizzled = { t: last ? last.t : null, reason: reason || '불발' };
      showStamp({ shape: last && last.g ? last.g.shape : null, quality: 'fail', reason: reason || '불발' });
      if (released) released.fail = true;
    },
    onCast(spell, g, outcome, outcomeText) {
      ward = null;
      if (stampT > 0 && (outcome === 'wrong' || outcome === 'wasted')) { stampSub.textContent = outcomeText || ''; stamp.classList.add('warn'); }
      // 'block'/'reflect' on release only means the ward is raised; the real result arrives later (onWardResult).
      else if (outcome === 'block' || outcome === 'reflect') {
        ward = { kind: outcome, t: 0 };
        if (stampT > 0) stampSub.textContent = outcome === 'block' ? '방패 올림' : '반사 준비';
      }
    },
    /** Real result of a raised ward/reflect: text from parry/block/reflect/feint/hurt events. */
    onWardResult(text, bad = false) {
      if (!ward) return;
      ward = null;
      stampT = Math.max(stampT, 0.7);
      stamp.hidden = false;
      stampSub.textContent = text;
      stamp.classList.toggle('warn', bad);
    },
    onBlocked(reason) { showStamp({ quality: 'fail', reason: reason || '먹물에 가려졌어요' }); },
    update(dt, input) {
      t += dt;
      const s = game.state;
      const sk = (s.shapes || []).join(',');
      if (sk !== shapesKey) { shapesKey = sk; buildStrip(s.shapes || []); }
      twist.hidden = s.twist !== 'mirror';
      el.classList.toggle('mirror', s.twist === 'mirror');
      el.classList.toggle('drawing', !!input.drawing);
      el.classList.toggle('recover', ((s.player && s.player.recover) || 0) > 0);
      const inkNow = (s.player && s.player.ink) || 0;
      for (const n of strip.children) n.classList.toggle('poor', inkNow + 1e-6 < Number(n.dataset.cost));
      if (input.drawing) { if (!drew) { drew = true; hint.hidden = true; } if (guide) hideGuide(); }
      updateChip(input);
      const last = input.last;
      if (last && last.t !== lastSeen) {
        lastSeen = last.t;
        const g = last.g || {};
        const fz = fizzled && fizzled.t === last.t ? fizzled.reason : null;
        released = { points: last.points || g.points || [], ghost: g.quality !== 'fail' && !fz ? last.ghost : null, at: t, fail: g.quality === 'fail' || !!fz };
        if (g.quality !== 'fail' && !fz && SIGILS.has(g.shape)) countSigil(g.shape);
        showStamp({ shape: g.shape, quality: fz ? 'fail' : g.quality, reason: fz || (g.quality === 'fail' ? g.reason : null) });
      }
      if (ward && (ward.t += dt) > 6) ward = null;
      if (stampT > 0) { stampT -= dt; if (stampT <= 0) stamp.hidden = true; }
      if (guide) { guide.t += dt; if (guide.t >= GUIDE_S) hideGuide(); }
    },
    render(ctx, time) {
      const s = game.state, input = app.input;
      const lefty = document.body.classList.contains('lefty');
      const A = padArea(lefty);
      ctx.save();
      ctx.drawImage(parchment, PAD.x, PAD.y);
      ctx.beginPath(); ctx.rect(PAD.x + 1, PAD.y + 4, PAD.w - 2, PAD.h - 8); ctx.clip();
      // mirror twist frame
      if (s.twist === 'mirror') {
        ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 4); ctx.fillStyle = '#4aa8d8';
        ctx.fillRect(A.x + 2, A.y + 1, A.w - 4, 1); ctx.fillRect(A.x + 2, A.y + A.h - 2, A.w - 4, 1);
        ctx.fillRect(A.x + 2, A.y + 1, 1, A.h - 2); ctx.fillRect(A.x + A.w - 3, A.y + 1, 1, A.h - 2);
        for (let y = A.y + 4; y < A.y + A.h - 4; y += 6) ctx.fillRect(Math.round(A.x + A.w / 2), y, 1, 3);
        ctx.globalAlpha = 1;
      }
      // rune guide: template drawn progressively, start dot
      if (guide) {
        const raw = shapePath(guide.shape, {});
        const r = Math.min(A.w, A.h) * 0.36, cx = A.x + A.w / 2, cy = A.y + A.h / 2 - 6;
        const pts = raw.map((p) => ({ x: cx + p.x * r, y: cy + p.y * r }));
        const k = Math.min(1, guide.t / 1.2), n = Math.max(2, Math.round(pts.length * k));
        const fade = guide.t > GUIDE_S - 0.4 ? (GUIDE_S - guide.t) / 0.4 : 1;
        drawGhost(ctx, pts, ink, 0.35 * fade, '#8a6a3a');
        drawInk(ctx, pts.slice(0, n), { main: '#8a5a2a', light: '#c89858', glow: '#e8c890' }, 0, 0.9 * fade);
        fillPixels(ctx, [{ x: Math.round(pts[0].x), y: Math.round(pts[0].y) }], '#c0392b', fade, () => 4);
      }
      // ink smears (block drawing)
      for (const [i, r] of (s.smears || []).entries()) {
        const key = `${r.x},${r.y},${r.w},${r.h}`;
        if (!blots.has(key)) blots.set(key, blotPixels(r, i + 7));
        const px = blots.get(key);
        fillPixels(ctx, px, '#1a1024', 0.92, () => 1);
        fillPixels(ctx, px.filter((p) => p.f < 0.5 && (p.x + p.y) % 7 === 0), '#3a2a50', 0.9, () => 1);
      }
      // released stroke: on success it morphs into the calligraphic rune (MORPH_S), glows and lifts off the
      // page toward the enemy (FLY_S); a fizzle just fades out in grey ink.
      if (released && !input.drawing) {
        const age = t - released.at, ok = !released.fail && released.ghost && released.ghost.length > 1;
        if (!ok) {
          if (age < RELEASE_S) drawInk(ctx, released.points, released.fail ? { main: '#6a6070', light: '#8a8090', glow: '#b8b0a0' } : ink, time, 1 - age / RELEASE_S);
        } else if (age < MORPH_S + FLY_S) {
          if (!released.m) released.m = { a: resampleN(released.points, 48), b: resampleN(released.ghost, 48) };
          const { a, b } = released.m;
          if (age < MORPH_S) {
            const k = 1 - (1 - age / MORPH_S) ** 3;
            drawInk(ctx, a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * k, y: p.y + (b[i].y - p.y) * k })), ink, time, 1);
          } else {
            const k = (age - MORPH_S) / FLY_S, lift = -46 * k * k, al = 1 - k * k;
            const px = rasterize(b.map((p) => ({ x: p.x, y: p.y + lift })));
            fillPixels(ctx, px, bright.glow, 0.55 * al, () => 4);
            fillPixels(ctx, px, bright.main, 0.9 * al, () => 2);
            fillPixels(ctx, px, bright.light, al, () => 1);
          }
        }
      }
      // sigil help: a dotted path of the sigil that answers right now, for the first SIGIL_HELP casts of it
      const help = !input.drawing && !guide && !(released && t - released.at < MORPH_S + FLY_S) ? sigilHint(s) : null;
      if (help) {
        const raw = shapePath(help, {});
        if (raw && raw.length > 1) {
          const r = Math.min(A.w, A.h) * 0.34, cx = A.x + A.w / 2, cy = A.y + A.h / 2 - 4;
          const pts = raw.map((p) => ({ x: cx + p.x * r, y: cy + p.y * r }));
          drawGhost(ctx, pts, ink, 0.32 + 0.1 * Math.sin(time * 5), '#8a5a2a');
          fillPixels(ctx, [{ x: Math.round(pts[0].x), y: Math.round(pts[0].y) }], '#c0392b', 0.8, () => 4);
        }
      }
      // live stroke: faint ghost of the current guess under the ink
      if (input.drawing && input.stroke && input.stroke.length) {
        const pv = input.preview;
        if (pv && pv.ok && !pv.locked && pv.ghost && pv.ghost.length > 1) drawGhost(ctx, pv.ghost, bright, 0.28 + 0.08 * Math.sin(time * 8));
        drawInk(ctx, input.stroke, ink, time, 1);
      }
      ctx.restore();
      // focus gauge: thin bar above the bottom roll, while drawing (and while it refills)
      const p = s.player || {};
      const f = p.maxFocus ? Math.max(0, Math.min(1, p.focus / p.maxFocus)) : 1;
      if (input.drawing || f < 0.999) {
        const gx = A.x + 4, gy = PAD.y + PAD.h - 10, gw = A.w - 8;
        ctx.fillStyle = '#3a2614'; ctx.fillRect(gx - 1, gy - 1, gw + 2, 4);
        ctx.fillStyle = '#6a5a3a'; ctx.fillRect(gx, gy, gw, 2);
        ctx.fillStyle = f > 0.25 ? '#7fd8ff' : '#ff8a5a'; ctx.fillRect(gx, gy, Math.round(gw * f), 2);
        if (input.drawing && (s.timeScale ?? 1) < 0.99) {
          ctx.globalAlpha = 0.18 + 0.08 * Math.sin(time * 10); ctx.fillStyle = '#7fd8ff';
          ctx.fillRect(PAD.x, PAD.y + 4, PAD.w, 1); ctx.fillRect(PAD.x, PAD.y + PAD.h - 5, PAD.w, 1);
          ctx.globalAlpha = 1;
        }
      }
    },
    destroy() { el.remove(); },
  };
  return api;
}
