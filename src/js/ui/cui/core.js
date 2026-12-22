// Canvas UI core (immediate mode). Every screen draws its UI into the game canvas in logical px
// (216×384) during render(); widgets register hit rects for that frame. Pointer events are routed
// against the last finished frame's hits: a press on a widget is consumed (the game's rune input never
// sees it), anything else falls through to the game (주문서 drawing).
//
//   ui.begin(ctx, t) … scenes draw (ui.button / ui.text / ui.scroll …) … ui.end()
//   Test hooks: ui.ids(), ui.rect(id), ui.center(id) (client px), ui.texts() (strings drawn last frame).
import { VIEW_W, VIEW_H } from '../../contract.js';
import { C, T, FONT, FONT_S, FALLBACK } from './theme.js';
import { installWidgets } from './widgets.js';

const DRAG_PX = 5; // logical px before a press turns into a scroll drag

export function createUI(app, canvas) {
  let live = [];       // hits of the last finished frame (pointer events use these)
  let hits = [];       // hits being registered this frame
  let liveTexts = [], texts = [];
  let liveIssues = [], issues = []; // text drawn outside the screen (layout audit)
  let clips = [];      // clip stack (logical rects) for scroll regions
  let press = null;    // { id, sx, sy, x, y, scroll, start, moved, pid }
  const offsets = new Map();   // scroll offsets by id
  const heights = new Map();   // content heights by scroll id (last frame)
  const measureCache = new Map();
  const toasts = [];
  let wipeAt = -1;

  const ui = {
    ctx: null, t: 0, textScale: 1, C, T,
    get pressedId() { return press && !press.moved ? press.id : null; },

    begin(ctx, t) { ui.ctx = ctx; ui.t = t; hits = []; texts = []; issues = []; clips = []; },
    end() {
      drawToasts();
      drawWipe();
      if (app.landscapeBlock) drawRotate();
      live = hits; liveTexts = texts; liveIssues = issues;
    },

    // ── hits ──
    /** Register a clickable rect. opts: { sound, onDown(x,y), onDrag(x,y), block } */
    hit(id, x, y, w, h, onClick, opts = {}) {
      const clip = clips.length ? clips[clips.length - 1] : null;
      hits.push({ id, x, y, w, h, onClick, clip, scroll: clip && clip.id, ...opts });
    },
    /** Swallow every press inside the rect (modal backdrops). */
    block(x = 0, y = 0, w = VIEW_W, h = VIEW_H, id = 'block') { hits.push({ id, x, y, w, h, block: true }); },

    // ── text ──
    font(size = T.m, bold = false, small = false) {
      const px = Math.max(4, Math.round(size * ui.textScale * 2) / 2);
      return `${bold ? '700 ' : ''}${px}px ${small ? FONT_S : FONT}, ${FALLBACK}`;
    },
    measure(str, size = T.m, bold = false) {
      const key = `${size}|${bold}|${ui.textScale}|${str}`;
      let w = measureCache.get(key);
      if (w == null) {
        const g = ui.ctx; g.save(); g.font = ui.font(size, bold); w = g.measureText(str).width; g.restore();
        if (measureCache.size > 4000) measureCache.clear();
        measureCache.set(key, w);
      }
      return w;
    },
    /** Word-wrap (Korean keep-all: break between words, split a word only if it alone is too wide). */
    wrap(str, maxW, size = T.m, bold = false) {
      const out = [];
      for (const para of String(str ?? '').split('\n')) {
        let line = '';
        for (const word of para.split(' ')) {
          const cand = line ? `${line} ${word}` : word;
          if (ui.measure(cand, size, bold) <= maxW) { line = cand; continue; }
          if (line) out.push(line);
          if (ui.measure(word, size, bold) <= maxW) { line = word; continue; }
          line = '';
          for (const ch of word) {
            if (ui.measure(line + ch, size, bold) > maxW && line) { out.push(line); line = ch; } else line += ch;
          }
        }
        out.push(line);
      }
      return out;
    },
    /** Draw text. opts: size, color, bold, align ('left'|'center'|'right'), w (wrap width), lh (line height ×),
     *  shadow (colour or null), maxLines, alpha. Returns { w, h, lines }. y is the top of the first line. */
    text(str, x, y, opts = {}) {
      const { size = T.m, color = C.text, bold = false, align = 'left', w = 0, lh = 1.3, shadow = C.edge, maxLines = 99, alpha = 1, small = false } = opts;
      const g = ui.ctx; if (!g || str == null || str === '') return { w: 0, h: 0, lines: [] };
      let lines = w > 0 ? ui.wrap(str, w, size, bold) : String(str).split('\n');
      if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = `${lines[maxLines - 1].replace(/.$/, '')}…`; }
      const step = Math.round(size * ui.textScale * lh);
      g.save();
      g.font = ui.font(size, bold, small); g.textBaseline = 'top'; g.textAlign = align;
      if (alpha !== 1) g.globalAlpha *= alpha;
      let maxW = 0;
      lines.forEach((ln, i) => {
        const ly = Math.round(y + i * step), lx = Math.round(x);
        if (shadow) { g.fillStyle = shadow; g.fillText(ln, lx, ly + 1); }
        g.fillStyle = color; g.fillText(ln, lx, ly);
        const lw = ui.measure(ln, size, bold);
        maxW = Math.max(maxW, lw);
        texts.push(ln);
        if (!clips.length) audit(g, align === 'center' ? lx - lw / 2 : align === 'right' ? lx - lw : lx, ly, lw, ln);
      });
      g.restore();
      return { w: maxW, h: lines.length * step, lines };
    },
    lineH(size = T.m, lh = 1.3) { return Math.round(size * ui.textScale * lh); },

    // ── scroll regions ──
    /** Clip to the rect and draw content offset by the scroll position. draw(top) draws from content y = top
     *  and returns the content height (used from the next frame on for the scroll range). */
    scroll(id, x, y, w, h, draw) {
      const contentH = heights.get(id) || h;
      const max = Math.max(0, contentH - h);
      const off = Math.max(0, Math.min(max, offsets.get(id) || 0));
      offsets.set(id, off);
      hits.push({ id: `scroll:${id}`, x, y, w, h, block: true, scroll: id, clip: clips[clips.length - 1] || null });
      const g = ui.ctx;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      clips.push({ id, x, y, w, h });
      try { const ch = draw(y - off); if (ch > 0) heights.set(id, ch); } finally { clips.pop(); g.restore(); }
      if (max > 0) { // scrollbar
        const bh = Math.max(8, h * h / contentH), by = y + (h - bh) * (off / max);
        g.fillStyle = 'rgba(11,6,18,0.6)'; g.fillRect(x + w - 2, y, 2, h);
        g.fillStyle = C.hi; g.fillRect(x + w - 2, Math.round(by), 2, Math.round(bh));
      }
      return off;
    },
    /** Scroll so that a content-relative y range is visible (e2e / focus). */
    scrollInto(id, top, bottom, viewH) { const o = offsets.get(id) || 0; if (top < o) offsets.set(id, top); else if (bottom > o + viewH) offsets.set(id, bottom - viewH); },
    scrollTo(id, v) { offsets.set(id, v); },

    // ── toasts, wipe ──
    toast(text, kind = '') { toasts.push({ text, kind, at: ui.t }); while (toasts.length > 3) toasts.shift(); },
    wipe() { if (!reduced()) wipeAt = ui.t; },

    // ── test hooks ──
    /** Ids of the reachable widgets (above the topmost full-screen modal block). */
    ids() {
      let from = 0;
      live.forEach((x, i) => { if (x.block && !x.scroll && x.w >= VIEW_W && x.h >= VIEW_H) from = i; });
      return [...new Set(live.slice(from).filter((x) => !x.block || x.scroll).map((x) => x.id))];
    },
    rect(id) { const r = [...live].reverse().find((x) => x.id === id); return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null; },
    /** Scrolls a widget inside a scroll region into view. True when it is already fully visible. */
    reveal(id) {
      const r = [...live].reverse().find((x) => x.id === id); if (!r) return false;
      const c = r.clip; if (!c || (r.y >= c.y && r.y + r.h <= c.y + c.h)) return true;
      const o = offsets.get(c.id) || 0;
      offsets.set(c.id, r.y < c.y ? o - (c.y - r.y) - 2 : o + (r.y + r.h - c.y - c.h) + 2);
      return false;
    },
    center(id) { const r = ui.rect(id); return r ? app.view.toClient(r.x + r.w / 2, r.y + r.h / 2) : null; },
    texts() { return liveTexts.slice(); },
    hasText(s) { return liveTexts.some((x) => x.includes(s)); },
    /** Layout audit of the last frame: text outside the screen, widgets outside the screen. */
    audit() {
      const out = liveIssues.slice();
      for (const h of live) if (!h.clip && !h.block && (h.x < -0.5 || h.y < -0.5 || h.x + h.w > VIEW_W + 0.5 || h.y + h.h > VIEW_H + 0.5)) out.push(`widget ${h.id} outside the screen`);
      return out;
    },
  };
  installWidgets(ui, app);

  /** Records text whose box (mapped through the current transform) leaves the logical screen. */
  function audit(g, x, y, w, ln) {
    const m = g.getTransform(), v = app.view;
    const X = (px, py) => (m.a * px + m.c * py + m.e - v.dx) / v.k;
    const x0 = X(x, y), x1 = X(x + w, y);
    if (Math.min(x0, x1) < -1 || Math.max(x0, x1) > VIEW_W + 1) issues.push(`text "${ln.slice(0, 24)}" outside the screen`);
  }
  function reduced() { return app.settings.reduceMotion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); }

  // ── pointer routing ──
  function toLogical(e) {
    const r = canvas.getBoundingClientRect(), v = app.view.inputView();
    return { x: (e.clientX - r.left - v.ox) / v.scale, y: (e.clientY - r.top - v.oy) / v.scale };
  }
  const inside = (h, p) => p.x >= h.x && p.x < h.x + h.w && p.y >= h.y && p.y < h.y + h.h
    && (!h.clip || (p.x >= h.clip.x && p.x < h.clip.x + h.clip.w && p.y >= h.clip.y && p.y < h.clip.y + h.clip.h));
  const topHit = (p) => { for (let i = live.length - 1; i >= 0; i--) if (inside(live[i], p)) return live[i]; return null; };

  function onDown(e) {
    if (e.target !== canvas || (e.button != null && e.button > 0)) return;
    const p = toLogical(e), h = topHit(p);
    if (!h) return; // falls through to the game input (rune drawing)
    e.stopPropagation(); e.preventDefault();
    press = { id: h.block && !h.onDrag ? null : h.id, sx: p.x, sy: p.y, scroll: h.scroll || null, start: h.scroll ? offsets.get(h.scroll) || 0 : 0, moved: false, pid: e.pointerId, hit: h };
    if (h.onDown) h.onDown(p.x, p.y);
    if (h.onDrag) h.onDrag(p.x, p.y);
  }
  function onMove(e) {
    if (!press || e.pointerId !== press.pid) return;
    const p = toLogical(e);
    if (press.hit.onDrag) { press.hit.onDrag(p.x, p.y); e.stopPropagation(); return; }
    if (press.scroll && (press.moved || Math.abs(p.y - press.sy) > DRAG_PX)) {
      press.moved = true;
      offsets.set(press.scroll, press.start - (p.y - press.sy));
    }
    e.stopPropagation();
  }
  function onUp(e) {
    if (!press || e.pointerId !== press.pid) return;
    const pr = press; press = null;
    e.stopPropagation();
    const p = toLogical(e);
    if (pr.hit.onRelease) { pr.hit.onRelease(p.x, p.y); return; }
    if (pr.moved || !pr.id || pr.hit.onDrag) return;
    const h = topHit(p);
    if (!h || h.id !== pr.id || !h.onClick) return;
    if (h.sound !== null) app.audio.play(h.sound || 'ui.click');
    if (app.juice) app.juice.buzz('tap');
    h.onClick(p.x, p.y);
  }
  function onWheel(e) {
    if (e.target !== canvas) return;
    const h = topHit(toLogical(e));
    if (h && h.scroll) { offsets.set(h.scroll, (offsets.get(h.scroll) || 0) + e.deltaY / app.view.inputView().scale); e.preventDefault(); }
  }
  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', () => { press = null; }, true);
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });

  // ── fonts (no CSS): FontFace API ──
  ui.fontsReady = (async () => {
    if (typeof FontFace !== 'function' || !document.fonts) return;
    const faces = [['Galmuri11', 'fonts/Galmuri11.woff2', '400'], ['Galmuri11', 'fonts/Galmuri11-Bold.woff2', '700'], ['Galmuri9', 'fonts/Galmuri9.woff2', '400']];
    await Promise.allSettled(faces.map(async ([fam, url, weight]) => { const f = new FontFace(fam, `url(${url})`, { weight }); await f.load(); document.fonts.add(f); }));
    measureCache.clear();
  })();

  // ── overlays drawn on top of every scene ──
  function drawToasts() {
    const g = ui.ctx;
    for (let i = toasts.length - 1; i >= 0; i--) if (ui.t - toasts[i].at > 2.5) toasts.splice(i, 1);
    let y = 3; // top edge, like a system notification: covers a header for a moment, never a button row
    for (const t of toasts) {
      const age = ui.t - t.at, a = Math.min(1, age * 6, (2.5 - age) * 4);
      const lines = ui.wrap(t.text, 176, T.s);
      const h = lines.length * ui.lineH(T.s) + 8;
      g.save(); g.globalAlpha = Math.max(0, a);
      ui.frame(14, y, 188, h, { fill: t.kind === 'achv' ? C.goldBg : C.panel, border: t.kind === 'achv' ? C.gold : null });
      ui.text(t.text, VIEW_W / 2, y + 4, { size: T.s, align: 'center', w: 176, color: t.kind === 'achv' ? C.gold : C.text });
      g.restore();
      y += h + 3;
    }
  }
  function drawWipe() {
    if (wipeAt < 0) return;
    const age = ui.t - wipeAt; if (age > 0.5) { wipeAt = -1; return; }
    const g = ui.ctx, bw = VIEW_W / 12;
    g.fillStyle = C.edge;
    for (let i = 0; i < 12; i++) {
      const d = (i % 2 ? 11 - i : i) * 0.014, k = Math.max(0, Math.min(1, (age - d) / 0.3));
      const h = Math.round(VIEW_H * (1 - k));
      if (h > 0) g.fillRect(Math.floor(i * bw), 0, Math.ceil(bw), h);
    }
  }
  function drawRotate() {
    const g = ui.ctx;
    g.fillStyle = C.bg; g.fillRect(0, 0, VIEW_W, VIEW_H);
    ui.block();
    g.fillStyle = C.panel3; g.fillRect(88, 130, 40, 70); g.fillStyle = C.edge; g.fillRect(92, 136, 32, 56);
    ui.text('세로로 돌려주세요', VIEW_W / 2, 220, { size: T.xl, bold: true, align: 'center', color: C.gold });
    ui.text('룬 캐스터는 휴대폰을 세로로 들고 주문서에 룬을 그리는 게임이에요.', VIEW_W / 2, 240, { size: T.s, align: 'center', w: 170, color: C.muted });
  }
  return ui;
}
