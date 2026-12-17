// Canvas view. The canvas covers the whole viewport (so thumbs work in the letterbox margins too);
// the logical 384×216 game is drawn inside it at an integer device-pixel scale, centred.
// Sets CSS vars on <html>: --u (CSS px per logical px), --gx/--gy/--gw/--gh (game rect), --p.
import { VIEW_W, VIEW_H } from '../legacy-contract.js';

export function createView(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { canvas, ctx, k: 1, dx: 0, dy: 0, cssScale: 1, rect: { x: 0, y: 0, w: VIEW_W, h: VIEW_H }, W: 0, H: 0, listeners: [] };

  function resize() {
    const W = Math.max(1, Math.round(window.innerWidth));
    const H = Math.max(1, Math.round(window.innerHeight));
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    const fit = Math.min(bw / VIEW_W, bh / VIEW_H);
    // Integer device-pixel scale keeps pixels square and crisp. If that would waste too much of a
    // small low-DPR screen, use the fractional fit instead (nearest-neighbour, slightly uneven).
    const ki = Math.max(1, Math.floor(fit));
    const k = ki / fit >= 0.8 ? ki : fit;
    canvas.width = bw; canvas.height = bh;
    Object.assign(canvas.style, { width: `${W}px`, height: `${H}px`, left: '0px', top: '0px' });
    view.k = k;
    view.dx = Math.round((bw - VIEW_W * k) / 2); view.dy = Math.round((bh - VIEW_H * k) / 2);
    view.cssScale = k / dpr;
    view.rect = { x: view.dx / dpr, y: view.dy / dpr, w: (VIEW_W * k) / dpr, h: (VIEW_H * k) / dpr };
    view.W = W; view.H = H;
    // visible logical extent of the whole canvas (letterbox included), for full-bleed backdrops
    view.ext = { x0: -view.dx / k, y0: -view.dy / k, x1: (bw - view.dx) / k, y1: (bh - view.dy) / k };
    const root = document.documentElement.style;
    root.setProperty('--u', `${view.cssScale}px`);
    root.setProperty('--gx', `${view.rect.x}px`); root.setProperty('--gy', `${view.rect.y}px`);
    root.setProperty('--gw', `${view.rect.w}px`); root.setProperty('--gh', `${view.rect.h}px`);
    root.setProperty('--gr', `${W - view.rect.x - view.rect.w}px`); root.setProperty('--gb', `${H - view.rect.y - view.rect.h}px`);
    root.setProperty('--p', `${Math.max(2, Math.round(view.cssScale))}px`);
    view.listeners.forEach((f) => f(view));
  }
  /** Clears the letterbox and returns ctx transformed + clipped to logical pixels. Call end() after. */
  view.begin = (clip = true) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b0612'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.setTransform(view.k, 0, 0, view.k, view.dx, view.dy);
    if (clip) { ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip(); }
    ctx.imageSmoothingEnabled = false;
    return ctx;
  };
  view.end = () => ctx.restore();
  /** For createInput(opts.view): CSS px per logical px and the game origin inside the canvas rect. */
  view.inputView = () => ({ scale: view.cssScale, ox: view.rect.x, oy: view.rect.y });
  view.onResize = (f) => view.listeners.push(f);
  view.resize = resize;
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));
  resize();
  return view;
}
