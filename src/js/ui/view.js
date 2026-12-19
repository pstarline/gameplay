// Canvas view. The canvas covers the whole viewport (letterbox bars included); the logical 216×384
// portrait game is drawn inside the safe area at an integer device-pixel scale, centred.
// Sets CSS vars on <html>: --u (CSS px per logical px), --gx/--gy/--gw/--gh (game rect), --p.
// The DOM layer (#frame: HUD, 주문서 labels, screens) is positioned on the same rect, so DOM and
// canvas share one coordinate system: logical px × var(--u).
import { VIEW_W, VIEW_H } from '../contract.js';

/** Reads env(safe-area-inset-*) through a probe element (CSS px). */
function safeInsets() {
  if (typeof document === 'undefined' || !document.body) return { t: 0, r: 0, b: 0, l: 0 };
  let p = document.getElementById('safe-probe');
  if (!p) {
    p = document.createElement('div');
    p.id = 'safe-probe';
    p.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(p);
  }
  const cs = getComputedStyle(p);
  return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
}

/** Pure fit: fill the screen (largest scale that fits). Snaps to an integer device-pixel scale only when
 *  that costs < 3% of the size, so pixel art stays crisp without leaving bands around the game. */
export function fitView(W, H, dpr, safe = { t: 0, r: 0, b: 0, l: 0 }) {
  const aw = Math.max(1, W - safe.l - safe.r), ah = Math.max(1, H - safe.t - safe.b);
  const fit = Math.min((aw * dpr) / VIEW_W, (ah * dpr) / VIEW_H);
  const ki = Math.max(1, Math.floor(fit));
  const k = ki / fit >= 0.97 ? ki : fit;
  const gw = VIEW_W * k, gh = VIEW_H * k;
  const dx = Math.round((safe.l + (aw - gw / dpr) / 2) * dpr), dy = Math.round((safe.t + (ah - gh / dpr) / 2) * dpr);
  return { k, dx, dy, integer: k === ki, rect: { x: dx / dpr, y: dy / dpr, w: gw / dpr, h: gh / dpr } };
}

export function createView(canvas) {
  let ctx = null;
  try { ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }); } catch { /* old browsers */ }
  if (!ctx) ctx = canvas.getContext('2d', { alpha: false });
  const view = { canvas, ctx, k: 1, dx: 0, dy: 0, cssScale: 1, rect: { x: 0, y: 0, w: VIEW_W, h: VIEW_H }, W: 0, H: 0, listeners: [], integer: true };

  function resize() {
    const W = Math.max(1, Math.round(window.innerWidth));
    const H = Math.max(1, Math.round(window.innerHeight));
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    const f = fitView(W, H, dpr, safeInsets());
    canvas.width = bw; canvas.height = bh;
    Object.assign(canvas.style, { width: `${W}px`, height: `${H}px`, left: '0px', top: '0px' });
    view.k = f.k; view.dx = f.dx; view.dy = f.dy; view.integer = f.integer;
    view.cssScale = f.k / dpr;
    view.rect = f.rect;
    view.W = W; view.H = H;
    // visible logical extent of the whole canvas (letterbox included), for full-bleed backdrops
    view.ext = { x0: -view.dx / f.k, y0: -view.dy / f.k, x1: (bw - view.dx) / f.k, y1: (bh - view.dy) / f.k };
    const root = document.documentElement.style;
    root.setProperty('--u', `${view.cssScale}px`);
    root.setProperty('--gx', `${view.rect.x}px`); root.setProperty('--gy', `${view.rect.y}px`);
    root.setProperty('--gw', `${view.rect.w}px`); root.setProperty('--gh', `${view.rect.h}px`);
    root.setProperty('--p', `${Math.max(1, Math.round(view.cssScale))}px`);
    view.listeners.forEach((fn) => fn(view));
  }
  /** Clears the letterbox and returns ctx transformed to logical pixels (optionally clipped). Call end() after. */
  view.begin = (clip = true) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // bands around the game use the game's own base colour, so tall/wide screens read as one screen
    ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.setTransform(view.k, 0, 0, view.k, view.dx, view.dy);
    if (clip) { ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip(); }
    ctx.imageSmoothingEnabled = false;
    return ctx;
  };
  view.end = () => ctx.restore();
  /** For createInput(opts.view): CSS px per logical px and the game origin inside the canvas rect. */
  view.inputView = () => ({ scale: view.cssScale, ox: view.rect.x, oy: view.rect.y });
  /** Logical point → client (CSS) px (e2e, DOM anchoring). */
  view.toClient = (x, y) => ({ x: view.rect.x + x * view.cssScale, y: view.rect.y + y * view.cssScale });
  view.onResize = (fn) => view.listeners.push(fn);
  view.resize = resize;
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));
  resize();
  return view;
}
