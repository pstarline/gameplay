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

/**
 * Vertex/curve description of each rune.
 *   tri    {start 0..2, dir ±1, squash (y scale, 1 = equilateral), skew, mid (start mid-edge)}
 *   line   {}
 *   circle {start (rad), dir ±1, aspect, sweep (rad, default 2π)}
 *   zig    {mirror bool, w, h}
 *   vee    {half (half opening angle, rad), ratio (2nd arm / 1st arm)}
 *   arrow  {barb (rad off the reversed shaft), barbLen (fraction of shaft), side ±1}
 *   spiral {turns, r0, dir ±1, inward bool, start (rad)}
 *   star   {start 0..4, dir ±1}
 * Returns dense points.
 */
export function shapePath(shape, v = {}) {
  switch (shape) {
    case 'tri': {
      const sq = v.squash ?? 1, sk = v.skew ?? 0;
      const base = [-90, 30, 150].map((d) => {
        const a = d * Math.PI / 180;
        return { x: Math.cos(a) + (d === -90 ? sk : 0), y: Math.sin(a) * sq };
      });
      const ord = closedOrder(base, v.start ?? 0, v.dir ?? 1);
      if (v.mid) { // start (and end) halfway along the first edge
        const m = { x: (ord[0].x + ord[1].x) / 2, y: (ord[0].y + ord[1].y) / 2 };
        return densify([m, ord[1], ord[2], ord[0], m]);
      }
      return densify(ord);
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
      const w = v.w ?? 1, h = v.h ?? 1, m = v.mirror ? -1 : 1;
      return densify([{ x: -w * m, y: -h }, { x: w * m, y: -h }, { x: -w * m, y: h }, { x: w * m, y: h }]);
    }
    case 'vee': {
      const h = v.half ?? 0.5, r = v.ratio ?? 1;
      return densify([
        { x: -Math.sin(h), y: -Math.cos(h) },
        { x: 0, y: 0 },
        { x: Math.sin(h) * r, y: -Math.cos(h) * r },
      ]).map((p) => (v.dir === -1 ? { x: -p.x, y: p.y } : p));
    }
    case 'arrow': {
      const b = v.barb ?? 0.6, bl = (v.barbLen ?? 0.35) * 2, side = v.side ?? 1;
      const a = Math.PI + side * b;
      return densify([{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 1 + Math.cos(a) * bl, y: Math.sin(a) * bl }]);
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
    case 'tri':
      for (const squash of [1, 0.7, 1.35]) for (let s = 0; s < 3; s++) for (const mid of [false, true]) both({ squash, start: s, mid });
      break;
    case 'line': V.push({}); break;
    case 'circle': for (const aspect of [1, 1.3]) for (const start of [0, Math.PI / 2]) both({ aspect, start }); break;
    case 'zig':
      for (const m of [false, true]) for (const [w, h] of [[1, 1], [1, 0.6], [0.7, 1]]) V.push({ mirror: m, w, h });
      break;
    case 'vee': for (const half of [0.3, 0.5, 0.75]) for (const ratio of [1, 0.75, 1.33]) both({ half, ratio }); break;
    case 'arrow':
      for (const side of [1, -1]) for (const barb of [0.45, 0.75]) for (const barbLen of [0.25, 0.4]) V.push({ side, barb, barbLen });
      break;
    case 'spiral':
      for (const inward of [false, true]) for (const turns of [1.6, 2.2, 2.8]) both({ inward, turns });
      break;
    case 'star': both({}); break;
  }
  return V;
}

/** Plain-language drawing guide (Korean, shown in the rune lab and usable by the UI). */
export const RUNE_GUIDE = Object.freeze({
  tri: '세 꼭짓점을 이어 닫힌 세모를 그려요. 아무 꼭짓점에서, 어느 방향으로든 시작해도 돼요.',
  line: '곧게 한 번 그어요. 방향이 곧 베는 방향이에요.',
  circle: '시작점으로 돌아오는 동그라미를 그려요. 시계 방향, 반시계 방향 모두 돼요.',
  zig: 'Z처럼 세 번 꺾어 그려요 (거꾸로 된 Z, N 모양도 돼요).',
  vee: 'V처럼 두 팔의 길이를 비슷하게 꺾어 그려요. 어느 쪽을 향해도 돼요.',
  arrow: '쏠 방향으로 길게 그은 뒤, 끝에서 짧게 뒤로 꺾어 화살촉을 그려요 (몸통의 1/4~1/2 길이).',
  spiral: '안에서 밖으로(또는 밖에서 안으로) 한 바퀴 반 이상 돌돌 말아요.',
  star: '다섯 꼭짓점 별을 한 번에 그려요. 시작점으로 돌아와 닫아요.',
});
