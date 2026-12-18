// Canonical rune paths (unit coords ~[-1,1], y down) with variant parameters.
// Used by the recogniser (templates), the trail (ghost preview), the rune lab and the test corpus.
import { densify } from './geom.js';

const TAU = Math.PI * 2;

/** Rotate a vertex list in place order so the closed polygon starts at index s, direction dir. */
function closedOrder(verts, s, dir) {
  const n = verts.length, out = [];
  for (let k = 0; k <= n; k++) out.push(verts[(((s + dir * k) % n) + n) % n]);
  return out;
}

/** Centre a path's bbox on (0,0) and scale its larger side to 2 (unit coords ~[-1,1]). */
function fit(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = 2 / Math.max(x1 - x0, y1 - y0, 1e-9);
  return pts.map((p) => ({ x: (p.x - cx) * k, y: (p.y - cy) * k }));
}

/**
 * Vertex/curve description of each rune (y down; the guide draws these as-is, so oriented runes
 * are given in the direction the player draws them).
 *   flick  {tilt (rad, + = leans right), bow (sideways bulge, fraction of length)}   bottom → top
 *   line   {}                                                                       left → right
 *   circle {start (rad), dir ±1, aspect, sweep (rad, default 2π)}
 *   zig    {turns 2|3, mirror bool, w (half width / half height)}                   top → bottom
 *   vee    {half (half opening angle, rad), ratio (2nd arm / 1st arm), dir ±1}
 *   spear  {stem (stem length / loop diameter), side ±1 (loop to the right = P), sweep (loop turns),
 *           aspect (loop height / width), ring bool (loop sits on top, after a corner)} bottom → top
 *   spiral {turns, r0, dir ±1, inward bool, start (rad)}
 *   star   {start 0..4, dir ±1}
 * Returns dense points.
 */
export function shapePath(shape, v = {}) {
  switch (shape) {
    case 'flick': {
      const t = v.tilt ?? 0, bow = v.bow ?? 0, out = [];
      for (let i = 0; i <= 40; i++) {
        const k = i / 40, y = 0.8 - 1.6 * k, x = bow * 1.6 * 4 * k * (1 - k);
        out.push({ x: x * Math.cos(t) - y * Math.sin(t), y: x * Math.sin(t) + y * Math.cos(t) });
      }
      return out;
    }
    case 'line':
      return densify([{ x: -1, y: 0 }, { x: 1, y: 0 }]);
    case 'circle': {
      const st = v.start ?? 0, dir = v.dir ?? 1, asp = v.aspect ?? 1, sweep = v.sweep ?? TAU;
      const n = Math.max(16, Math.round(sweep / TAU * 96));
      const out = [];
      for (let i = 0; i <= n; i++) {
        const a = st + dir * sweep * i / n;
        out.push({ x: Math.cos(a) * asp, y: Math.sin(a) });
      }
      return out;
    }
    case 'zig': {
      // lightning bolt ϟ, top → bottom: 2 turns (down-left, step right, down-left) or 3 (↘↙↘↙)
      const w = v.w ?? 0.55, m = v.mirror ? -1 : 1;
      const verts = (v.turns ?? 2) === 3
        ? [[-w, -1], [w, -0.5], [-w, 0], [w, 0.5], [-w, 1]]
        : [[w, -1], [-w, 0.12], [w, -0.12], [-w, 1]];
      return fit(densify(verts.map(([x, y]) => ({ x: x * m, y }))));
    }
    case 'vee': {
      const h = v.half ?? 0.5, r = v.ratio ?? 1;
      return densify([
        { x: -Math.sin(h), y: -Math.cos(h) },
        { x: 0, y: 0 },
        { x: Math.sin(h) * r, y: -Math.cos(h) * r },
      ]).map((p) => (v.dir === -1 ? { x: -p.x, y: p.y } : p));
    }
    case 'spear': {
      // stem up from (0, 0) to the spear head T = (0, -L), then a loop of diameter 1
      const L = v.stem ?? 1.5, side = v.side ?? 1, sweep = v.sweep ?? 1, asp = v.aspect ?? 1;
      const out = densify([{ x: 0, y: 0 }, { x: 0, y: -L }]);
      const n = Math.round(72 * sweep);
      for (let i = 1; i <= n; i++) {
        const a = TAU * sweep * i / n;
        // ring: loop centred above T, entered sideways (corner at T); else tangent (P-shaped bowl)
        const p = v.ring
          ? { x: 0.5 * Math.sin(a), y: -L - 0.5 * asp * (1 - Math.cos(a)) }
          : { x: 0.5 * (1 - Math.cos(a)), y: -L - 0.5 * asp * Math.sin(a) };
        out.push({ x: p.x * side, y: p.y });
      }
      return fit(out);
    }
    case 'spiral': {
      const turns = v.turns ?? 2, r0 = v.r0 ?? 0.15, dir = v.dir ?? 1, st = v.start ?? 0;
      const n = Math.round(turns * 96), out = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, a = st + dir * turns * TAU * k, r = r0 + (1 - r0) * k;
        out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      if (v.inward) out.reverse();
      return out;
    }
    case 'star': {
      const verts = [];
      for (let k = 0; k < 5; k++) {
        const a = (-90 + k * 144) * Math.PI / 180;
        verts.push({ x: Math.cos(a), y: Math.sin(a) });
      }
      return densify(closedOrder(verts, v.start ?? 0, v.dir ?? 1));
    }
    default:
      throw new Error('unknown shape ' + shape);
  }
}

/** Template variants per shape (rotation is handled by the matcher, so start points that are
 *  pure rotations of each other are not repeated). */
export function templateVariants(shape) {
  const V = [];
  const both = (o) => { V.push({ ...o, dir: 1 }); V.push({ ...o, dir: -1 }); };
  switch (shape) {
    case 'flick': case 'line': V.push({}); break; // straight strokes are classified structurally
    case 'circle': for (const aspect of [1, 1.3, 1.65]) for (const start of [0, Math.PI / 2]) both({ aspect, start }); break;
    case 'zig':
      for (const mirror of [false, true]) {
        for (const w of [0.4, 0.6, 0.85]) V.push({ mirror, w, turns: 2 });
        for (const w of [0.35, 0.55]) V.push({ mirror, w, turns: 3 });
      }
      break;
    case 'vee': for (const half of [0.3, 0.5, 0.75]) for (const ratio of [1, 0.75, 1.33]) both({ half, ratio }); break;
    case 'spear':
      for (const side of [1, -1]) {
        for (const stem of [1, 1.8]) for (const sweep of [0.95, 1.12]) V.push({ side, stem, sweep });
        for (const stem of [1, 1.8]) V.push({ side, stem, ring: true });
      }
      break;
    case 'spiral':
      for (const inward of [false, true]) for (const turns of [1.6, 2.2, 2.8]) both({ inward, turns });
      break;
    case 'star': both({}); break;
  }
  return V;
}

/** Shapes whose templates may only rotate a little (they are drawn in a set direction):
 *  max template rotation in rad. Others match at any rotation. */
export const ORIENTED = Object.freeze({ zig: 0.6, spear: 0.6 });

/** Plain-language drawing guide (Korean, shown in the rune lab and usable by the UI). */
export const RUNE_GUIDE = Object.freeze({
  flick: '아래에서 위로 짧고 빠르게 휙 튕겨요. 어디서 시작해도 되고, 조금 기울거나 휘어도 돼요.',
  line: '가로로 곧게 한 번 그어요. 왼쪽·오른쪽 어느 방향이든 되고, 방향이 곧 베는 방향이에요.',
  circle: '시작점으로 돌아오는 동그라미를 그려요. 시계 방향, 반시계 방향 모두 돼요.',
  zig: '위에서 아래로 번개(ϟ)를 그려요. 날카롭게 두세 번 꺾고, 옆보다 위아래로 길게.',
  vee: 'V처럼 두 팔의 길이를 비슷하게 꺾어 그려요. 어느 쪽을 향해도 돼요.',
  spear: '아래에서 위로 창대를 그은 뒤, 꼭대기에서 떼지 말고 작은 고리를 한 바퀴 그려요 (P 모양).',
  spiral: '안에서 밖으로(또는 밖에서 안으로) 한 바퀴 반 이상 돌돌 말아요.',
  star: '다섯 꼭짓점 별을 한 번에 그려요. 시작점으로 돌아와 닫아요.',
});
