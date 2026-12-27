// 룬 캐스터 v3 P0 — turns a stroke drawn on the board into a spell. The same straight stroke means different
// spells by where it starts: on the mage → 탄, on an enemy → 밀기, on an empty cell → 줄기(장벽).
// A closed loop → 영역 (cells inside). With 번개 ink, a bent stroke through ≥ 2 enemies → 연쇄 (in the order touched).
// 줄기 only grows on empty cells (it shapes the field; it is not a cheap way to hit).
import { W, H, inB, unitAt, mageOf, tileAt } from './sim.js';

export const CELL = 32;
const MAX_WALL = 4, MAX_SHOVE = 3, MAX_CHAIN = 4, CHAIN_GAP = 2;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function pathLen(p) { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; }

/** Cells touched by the stroke, in order, without repeats (sampled every 4 px). */
function cellsAlong(pts, bx, by) {
  const out = [], seen = new Set();
  const add = (x, y) => {
    const cx = Math.floor((x - bx) / CELL), cy = Math.floor((y - by) / CELL), k = cx + ',' + cy;
    if (inB(cx, cy) && !seen.has(k)) { seen.add(k); out.push([cx, cy]); }
  };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[i + 1] || a, n = Math.max(1, Math.ceil(dist(a, b) / 4));
    for (let j = 0; j < n; j++) add(a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n);
  }
  return out;
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

const snap8 = (dx, dy) => {
  const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return [Math.round(Math.cos(a * Math.PI / 4)), Math.round(Math.sin(a * Math.PI / 4))];
};
const snap4 = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);

/** Classify the raw shape: 'tap' | 'line' | 'loop' | 'bent'. */
export function shapeOf(pts) {
  if (pts.length < 2) return 'tap';
  const len = pathLen(pts), d = dist(pts[0], pts[pts.length - 1]);
  if (len < 12) return 'tap';
  if (len > 70 && d < Math.max(18, len * 0.22)) return 'loop';
  if (d / len > 0.86) return 'line';
  return 'bent';
}

/**
 * Spell for a stroke. pts are logical px; (bx, by) is the board's top-left. Returns
 * { type, ink, …, label, cells? } — type null means "nothing happens" (with a reason in label).
 */
export function actionOf(s, pts, ink, bx, by) {
  const shape = shapeOf(pts);
  const cellOf = (p) => [Math.floor((p.x - bx) / CELL), Math.floor((p.y - by) / CELL)];
  const [sx, sy] = cellOf(pts[0]);
  if (shape === 'tap') return { type: null, tap: inB(sx, sy) ? [sx, sy] : null, label: '' };
  const m = mageOf(s);
  const first = pts[0], last = pts[pts.length - 1];
  const along = cellsAlong(pts, bx, by);
  const foes = along.map(([x, y]) => unitAt(s, x, y)).filter((u) => u && u.kind !== 'mage');
  const startUnit = inB(sx, sy) ? unitAt(s, sx, sy) : null;

  if (shape === 'loop') {
    const cells = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (inPoly(bx + (x + 0.5) * CELL, by + (y + 0.5) * CELL, pts)) cells.push([x, y]);
    }
    if (!cells.length) {
      const c = pts.reduce((a, p) => ({ x: a.x + p.x / pts.length, y: a.y + p.y / pts.length }), { x: 0, y: 0 });
      const cc = cellOf(c);
      if (inB(...cc)) cells.push(cc);
    }
    if (!cells.length) return { type: null, label: '판 안에 원을 그려요' };
    return { type: 'area', ink, cells, label: `영역 · ${cells.length}칸` };
  }

  if (startUnit && startUnit.kind === 'mage') {
    const dir = snap8(last.x - first.x, last.y - first.y);
    if (!dir[0] && !dir[1]) return { type: null, label: '' };
    return { type: 'bolt', ink, dir, label: '탄' };
  }

  if (shape === 'bent' && ink === 'zap' && foes.length >= 2) {
    const ids = [];
    for (const u of foes) {
      if (ids.includes(u.id)) continue;
      const prev = ids.length && s.units.find((v) => v.id === ids[ids.length - 1]);
      if (prev && Math.max(Math.abs(prev.x - u.x), Math.abs(prev.y - u.y)) > CHAIN_GAP) break;
      ids.push(u.id);
      if (ids.length >= MAX_CHAIN) break;
    }
    if (ids.length >= 2) return { type: 'chain', ink, ids, label: `연쇄 · ${ids.length}명` };
  }

  if (startUnit && shape === 'line') {
    const dir = snap4(last.x - first.x, last.y - first.y);
    const along1 = dir[0] ? last.x - first.x : last.y - first.y;
    const n = Math.max(1, Math.min(MAX_SHOVE, Math.round(Math.abs(along1) / CELL)));
    return { type: 'shove', id: startUnit.id, dir, dist: n, label: `밀기 · ${n}칸` };
  }

  if (!inB(sx, sy)) return { type: null, label: '판 안에서 시작해요' };
  if (startUnit && shape === 'bent') {
    const dir = snap4(last.x - first.x, last.y - first.y);
    const n = Math.max(1, Math.min(MAX_SHOVE, Math.round(Math.max(Math.abs(last.x - first.x), Math.abs(last.y - first.y)) / CELL)));
    return { type: 'shove', id: startUnit.id, dir, dist: n, label: `밀기 · ${n}칸` };
  }
  const cells = along.filter(([x, y]) => tileAt(s, x, y).k !== 'rock' && !unitAt(s, x, y)).slice(0, MAX_WALL);
  if (!cells.length) return { type: null, label: '줄기는 빈 칸에만 생겨요' };
  return { type: 'wall', ink, cells, label: `줄기 · ${cells.length}칸`, capped: along.length > MAX_WALL };
}
