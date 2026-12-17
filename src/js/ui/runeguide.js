// Animated rune drawing guides: a small canvas that "draws" a shape in one stroke, on a loop.
import { SHAPES } from '../legacy-contract.js';

// Single-stroke paths in a -1..1 box, in the order a player draws them.
export const RUNE_PATH = {
  tri: [[0, -0.9], [0.85, 0.7], [-0.85, 0.7], [0, -0.9]],
  line: [[-0.85, 0.6], [0.85, -0.6]],
  circle: Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + (i / 24) * Math.PI * 2; return [Math.cos(a) * 0.85, Math.sin(a) * 0.85]; }),
  zig: [[-0.8, -0.7], [0.8, -0.7], [-0.8, 0.7], [0.8, 0.7]],
  vee: [[-0.8, -0.75], [0, 0.75], [0.8, -0.75]],
  arrow: [[0, 0.85], [0, -0.85], [-0.55, -0.3], [0, -0.85], [0.55, -0.3]],
  spiral: Array.from({ length: 41 }, (_, i) => { const tt = i / 40; const a = tt * Math.PI * 4; const r = 0.9 * (1 - tt * 0.85); return [Math.cos(a) * r, Math.sin(a) * r]; }),
  star: Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; return [Math.cos(a) * 0.9, Math.sin(a) * 0.9]; }),
};

function lengthOf(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }

/** Returns {el, tick(t)}; size is the canvas backing size in px (CSS scales it, pixelated). */
export function runeDemo(shape, { size = 32, color = '#f6c84c', speed = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size; c.className = 'icon rune-demo';
  const g = c.getContext('2d');
  const pts = (RUNE_PATH[shape] || RUNE_PATH.circle).map(([x, y]) => [Math.round(size / 2 + x * size * 0.4) + 0.5, Math.round(size / 2 + y * size * 0.4) + 0.5]);
  const total = lengthOf(pts);
  let lastQ = -1;
  function tick(t) {
    const cyc = 1.6 / speed, hold = 0.7;
    const ph = (t % (cyc + hold)) / cyc;
    const q = Math.min(1, ph);
    const qq = Math.round(q * 60);
    if (qq === lastQ) return; lastQ = qq;
    g.clearRect(0, 0, size, size);
    // faint full path
    g.strokeStyle = 'rgba(244,238,224,0.18)'; g.lineWidth = Math.max(1, size / 16);
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    // drawn part
    let left = total * q; g.strokeStyle = color; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    let hx = pts[0][0], hy = pts[0][1];
    for (let i = 1; i < pts.length && left > 0; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; const d = Math.hypot(bx - ax, by - ay);
      const f = Math.min(1, left / d); hx = ax + (bx - ax) * f; hy = ay + (by - ay) * f; g.lineTo(hx, hy); left -= d;
    }
    g.stroke();
    // start dot + pen head
    g.fillStyle = '#9be36a'; g.fillRect(Math.round(pts[0][0]) - 1, Math.round(pts[0][1]) - 1, 3, 3);
    if (q < 1) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3); }
  }
  tick(0);
  return { el: c, tick };
}

export function allDemos(opts) { return SHAPES.map((s) => ({ shape: s, ...runeDemo(s, opts) })); }
