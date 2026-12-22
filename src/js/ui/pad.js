// 주문서 — the spell pad, all canvas (logical px): parchment, ink smears, rune guide, live ink trail,
// faint live-guess ghost, released stroke + template ghost (0.4 s), focus gauge, "주문서" label, live guess
// chip, release stamp, known-rune strip (tap → drawing guide; taps never reach the rune input), guide caption.
import { PAD, SHAPES, ROLE_OF, ROLE_NAME, TIMING } from '../contract.js';
import { drawInk, drawGhost, fillPixels, rasterize } from '../input/trail.js';
import { shapePath, RUNE_GUIDE } from '../input/templates.js';
import { C, T } from './cui/theme.js';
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

  // text-layer state (drawn in render)
  let stamp = null;   // { shape, quality, name, chant, q, sub, warn, fizzle, t0 }
  let chip = null;    // { shape, text, dim, locked }
  let strip = [];     // [{ shape, cost }]
  let drewOnce = false;
  const STAMP_C = { perfect: ['#b8860b', '#d89a10'], good: ['#2e7d32', '#2e7d32'], faint: ['#6d6475', '#7d7486'], fizzle: ['#b0252e', '#b0252e'] };

  let t = 0, lastSeen = null, stampT = 0, guide = null, shapesKey = '';
  let released = null; // {points, ghost, at (s), fail}
  let fizzled = null;  // {t, reason}: the engine's fizzle for the stroke released at input.last.t
  let ward = null;     // {kind: 'block'|'reflect', t} while a raised ward waits for its real result
  const blots = new Map();

  const spellLabel = (shape) => { const sp = data.spell(element, shape); return `${sp.name} · ${ROLE_NAME[ROLE_OF[shape]] || ''}`; };

  function showStamp({ shape = null, quality = null, reason = null, outcome = null }) {
    stampT = STAMP_S;
    const fizzle = !shape || quality === 'fail' || !!reason;
    if (fizzle) stamp = { shape, fizzle, name: '불발', q: reason || '모양이 애매해요', chant: '', sub: '', quality: 'fizzle', t0: t };
    else {
      const sp = data.spell(element, shape);
      stamp = { shape, fizzle, name: `「${sp.name}」`, chant: quality === 'faint' ? '' : sp.chant || '', q: QUALITY_NAME[quality] || '', sub: outcome || '', quality, t0: t };
    }
    app.audio.play(fizzle ? 'fizzle' : 'stamp', { quality });
  }

  function buildStrip(shapes) {
    strip = SHAPES.filter((s) => shapes.includes(s)).map((s) => ({ shape: s, cost: s === 'star' ? TIMING.ultInk : Math.ceil((data.spell(element, s) || {}).ink || 0) }));
  }
  function showGuide(shape) { guide = { shape, t: 0 }; }
  function hideGuide() { guide = null; }

  function updateChip(input) {
    const pv = input.drawing ? input.preview : null;
    if (input.drawing && !pv) { chip = { text: '그리는 중…', dim: true }; return; }
    if (!pv) { chip = null; return; }
    if (pv.locked) { chip = { shape: pv.shape, text: `${SHAPE_NAME[pv.shape]} · 모르는 룬`, dim: true, locked: true }; return; }
    chip = { shape: pv.shape, text: spellLabel(pv.shape), dim: !(pv.ok && pv.score >= CHIP_SURE) };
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

  /** Labels, chip, stamp, strip, caption (canvas text layer over the parchment). */
  function drawText(ctx, time, ui, s, input, A, lefty) {
    const recover = ((s.player && s.player.recover) || 0) > 0;
    // "주문서" tab label and the mirror twist tag
    const lw = ui.measure('주문서', T.s, true) + 8;
    ctx.globalAlpha = recover ? 0.45 : 1;
    ctx.fillStyle = C.edge; ctx.fillRect(PAD.x + 4, PAD.y, lw, 11); ctx.fillStyle = '#3a2614'; ctx.fillRect(PAD.x + 4, PAD.y - 1, lw, 11);
    ui.text('주문서', PAD.x + 8, PAD.y, { size: T.s, bold: true, color: '#f0dcae', shadow: null });
    ctx.globalAlpha = 1;
    if (s.twist === 'mirror') { const tw = ui.measure('거울', T.s) + 8, tx = PAD.x + PAD.w - 24 - tw; ctx.fillStyle = '#1f5a8a'; ctx.fillRect(tx, PAD.y - 1, tw, 11); ui.text('거울', tx + 4, PAD.y, { size: T.s, color: '#d8f0ff', shadow: null }); }
    const cx = A.x + A.w / 2;
    if (!drewOnce && !stamp && !guide && Math.floor(time / 0.8) % 2 === 0) ui.text('여기에 룬을 그려요', cx, A.y + A.h * 0.42, { size: T.m, align: 'center', color: '#8a6a3a', shadow: null });
    // live guess chip
    if (chip && input.drawing) {
      const iw = chip.shape ? 14 : 0, w = ui.measure(chip.text, T.s, !chip.dim) + iw + 8, x = Math.round(cx - w / 2), y = PAD.y + 9;
      ctx.globalAlpha = chip.dim ? 0.55 : 1;
      ctx.fillStyle = 'rgba(43,26,58,0.88)'; ctx.fillRect(x, y, w, 13);
      if (chip.shape) ui.img(ui.iconOf('shape', chip.shape, 16), x + 3, y + 1, 11, 11);
      ui.text(chip.text, x + 4 + iw, y + 2, { size: T.s, bold: !chip.dim, color: chip.locked ? '#ffb0a0' : '#fff4d0' });
      ctx.globalAlpha = 1;
    }
    // release stamp: slams in rotated, holds, fades
    if (stamp && stampT > 0 && !input.drawing) {
      const age = t - stamp.t0, dur = Math.max(STAMP_S, age + stampT);
      const k = app.settings.reduceMotion ? 1 : Math.min(1, age / 0.13);
      const sc = 1.9 - 0.9 * k, a = Math.min(1, age / 0.13, (dur - age) / 0.25);
      const [col, qbg] = STAMP_C[stamp.quality] || STAMP_C.fizzle;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.translate(Math.round(cx), PAD.y + 26); ctx.rotate((-4 - 6 * (1 - k)) * Math.PI / 180); ctx.scale(sc, sc);
      const iw = stamp.shape ? 14 : 0, nw = ui.measure(stamp.name, T.l + 1, true) + iw + 10;
      ctx.fillStyle = col; ctx.fillRect(-nw / 2 - 2, -10, nw + 4, 20);
      ctx.fillStyle = 'rgba(255,244,208,0.92)'; ctx.fillRect(-nw / 2, -8, nw, 16);
      if (stamp.shape) ui.img(ui.iconOf('shape', stamp.shape, 16), -nw / 2 + 4, -6, 12, 12);
      ui.text(stamp.name, -nw / 2 + 5 + iw, -6, { size: T.l + 1, bold: true, color: col, shadow: null });
      let y = 11;
      if (stamp.chant) { ui.text(stamp.chant, 0, y, { size: T.s, align: 'center', color: el0.colors.dark || '#6a3a8a', shadow: 'rgba(255,244,208,0.7)' }); y += 9; }
      if (stamp.q) { const qw = ui.measure(stamp.q, T.m, true) + 8; ctx.fillStyle = qbg; ctx.fillRect(-qw / 2, y, qw, 11); ui.text(stamp.q, 0, y + 1, { size: T.m, bold: true, align: 'center', color: '#fff', shadow: null }); y += 12; }
      if (stamp.sub) ui.text(stamp.sub, 0, y, { size: T.s, bold: true, align: 'center', color: stamp.warn ? '#b0252e' : '#5a3a10', shadow: 'rgba(255,244,208,0.7)' });
      ctx.restore();
    }
    // known-rune strip: tap → drawing guide; ink cost, dimmed when the ink is short
    const sx = lefty ? PAD.x + 1 : PAD.x + PAD.w - 19, top = PAD.y + 7, avail = PAD.h - 14;
    const slot = Math.min(20, Math.floor(avail / Math.max(1, strip.length)));
    let sy = Math.round(top + (avail - slot * strip.length) / 2);
    const inkNow = (s.player && s.player.ink) || 0;
    for (const r of strip) {
      const on = guide && guide.shape === r.shape, poor = inkNow + 1e-6 < r.cost;
      ctx.fillStyle = on || ui.pressedId === `rune-${r.shape}` ? '#c89858' : 'rgba(58,38,20,0.85)'; ctx.fillRect(sx, sy, 18, slot - 1);
      ctx.fillStyle = '#1d1209'; ctx.fillRect(sx, sy + slot - 1, 18, 1);
      const is = Math.min(13, slot - 3);
      ui.img(ui.iconOf('shape', r.shape, 16), sx + 2, sy + 1, is, is, poor ? 0.35 : 1);
      ui.text(String(r.cost), sx + 17, sy + slot - 7, { size: T.xs - 0.5, align: 'right', small: true, color: poor ? '#ff7a6a' : '#fff3d0', shadow: '#1d1209' });
      ui.hit(`rune-${r.shape}`, sx, sy, 18, slot, () => showGuide(r.shape));
      sy += slot;
    }
    // guide caption
    if (guide) {
      const w = A.w - 8, x = A.x + 4, lines = ui.wrap(RUNE_GUIDE[guide.shape] || '', w - 8, T.xs);
      const h = 6 + ui.lineH(T.s) + lines.length * ui.lineH(T.xs), y = PAD.y + PAD.h - 10 - h;
      ctx.fillStyle = 'rgba(58,38,20,0.88)'; ctx.fillRect(x, y, w, h);
      ui.text(`${SHAPE_GLYPH[guide.shape]} ${spellLabel(guide.shape)}`, x + 4, y + 3, { size: T.s, bold: true, color: '#ffe08a' });
      ui.text(RUNE_GUIDE[guide.shape] || '', x + 4, y + 3 + ui.lineH(T.s), { size: T.xs, w: w - 8, small: true, color: '#fff4d0' });
    }
  }

  const api = {
    showGuide,
    get stamp() { return stampT > 0 && stamp ? `${stamp.name} ${stamp.q} ${stamp.sub}`.trim() : ''; },
    get chip() { return chip ? chip.text : ''; },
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
      if (stampT > 0 && stamp && (outcome === 'wrong' || outcome === 'wasted')) { stamp.sub = outcomeText || ''; stamp.warn = true; }
      // 'block'/'reflect' on release only means the ward is raised; the real result arrives later (onWardResult).
      else if (outcome === 'block' || outcome === 'reflect') {
        ward = { kind: outcome, t: 0 };
        if (stampT > 0 && stamp) stamp.sub = outcome === 'block' ? '방패 올림' : '반사 준비';
      }
    },
    /** Real result of a raised ward/reflect: text from parry/block/reflect/feint/hurt events. */
    onWardResult(text, bad = false) {
      if (!ward) return;
      ward = null;
      if (!stamp) return;
      stampT = Math.max(stampT, 0.7);
      stamp.sub = text; stamp.warn = bad;
    },
    onBlocked(reason) { showStamp({ quality: 'fail', reason: reason || '먹물에 가려졌어요' }); },
    update(dt, input) {
      t += dt;
      const s = game.state;
      const sk = (s.shapes || []).join(',');
      if (sk !== shapesKey) { shapesKey = sk; buildStrip(s.shapes || []); }
      if (input.drawing) { drewOnce = true; if (guide) hideGuide(); }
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
      if (stampT > 0) stampT -= dt;
      if (guide) { guide.t += dt; if (guide.t >= GUIDE_S) hideGuide(); }
    },
    render(ctx, time, ui) {
      const s = game.state, input = app.input;
      const lefty = !!app.settings.lefty;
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
      drawText(ctx, time, ui, s, input, A, lefty);
    },
    destroy() {},
  };
  return api;
}
