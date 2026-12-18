// Animated rune drawing guide on a small canvas: the template path (input/templates.js shapePath) is traced
// stroke by stroke with a glowing pen head, start dot and arrow, looping. Used by the spellbook.
import * as TPL from '../input/templates.js';

function fit(pts, w, hh, pad) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const k = Math.min((w - pad * 2) / Math.max(0.01, x1 - x0), (hh - pad * 2) / Math.max(0.01, y1 - y0));
  const ox = (w - (x1 - x0) * k) / 2 - x0 * k, oy = (hh - (y1 - y0) * k) / 2 - y0 * k;
  return pts.map((p) => ({ x: p.x * k + ox, y: p.y * k + oy }));
}

export function runeGuide(shape, { size = 40, color = '#ffd866', ink = '#3a2614', bg = '#e9d6a6' } = {}) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size; c.className = 'icon rune-guide';
  const g = c.getContext('2d');
  let pts = [];
  try { pts = TPL.shapePath ? fit(TPL.shapePath(shape), size, size, Math.max(4, size * 0.16)) : []; } catch (e) { console.warn('[ui] guide', shape, e); }
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = lens[lens.length - 1] || 1;
  c.tick = (t, still = false) => {
    if (!g) return;
    g.fillStyle = bg; g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(58,38,20,0.18)'; g.fillRect(0, size - 2, size, 2);
    if (pts.length < 2) return;
    const cycle = 2.4, f = still ? 1 : Math.min(1, ((t % cycle) / cycle) * 1.45);
    // faint full template
    g.globalAlpha = 0.22; g.strokeStyle = ink; g.lineWidth = Math.max(1, size / 22); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    g.globalAlpha = 1;
    // traced part
    const upto = f * L;
    g.strokeStyle = ink; g.lineWidth = Math.max(2, size / 14);
    g.beginPath();
    let head = pts[0];
    for (let i = 0; i < pts.length; i++) {
      if (lens[i] > upto) { const a = pts[i - 1], b = pts[i], k = (upto - lens[i - 1]) / ((lens[i] - lens[i - 1]) || 1); head = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; g.lineTo(head.x, head.y); break; }
      head = pts[i]; if (i) g.lineTo(pts[i].x, pts[i].y); else g.moveTo(pts[i].x, pts[i].y);
    }
    g.stroke();
    // start dot + pen head
    const s0 = pts[0], r = Math.max(2, size / 16);
    g.fillStyle = '#2a8a3a'; g.fillRect(Math.round(s0.x - r), Math.round(s0.y - r), r * 2, r * 2);
    if (f < 1) { g.fillStyle = color; g.fillRect(Math.round(head.x - r), Math.round(head.y - r), r * 2, r * 2); }
  };
  c.tick(0, true);
  return c;
}
