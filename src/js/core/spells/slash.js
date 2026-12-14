// slash {dmg, width, maxLen, linger (s the line stays and re-hits every 0.5 s, 0 = once)}
// Aim: the drawn segment start→end in world coordinates, clamped to maxLen around its midpoint.
import { segDist2 } from '../util.js';
import { damageEnemy } from '../combat.js';
import { addZone } from './common.js';

export function hitSegment(G, x1, y1, x2, y2, w, dmg, el, src) {
  const es = G.world.enemies;
  let n = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead || e.spawning) continue;
    const rr = w / 2 + e.r;
    if (segDist2(e.x, e.y - e.r * 0.5, x1, y1, x2, y2) <= rr * rr) { damageEnemy(G, e, dmg, el, src); n++; }
  }
  return n;
}

export function cast(G, C) {
  const p = C.p;
  let x1 = C.sx, y1 = C.sy, x2 = C.ex, y2 = C.ey;
  let len = Math.hypot(x2 - x1, y2 - y1);
  const maxLen = p.maxLen || 120;
  if (len < 6) { x1 = C.cx - C.dirx * 20; y1 = C.cy - C.diry * 20; x2 = C.cx + C.dirx * 20; y2 = C.cy + C.diry * 20; len = 40; }
  if (len > maxLen) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, k = maxLen / len / 2;
    const dx = x2 - x1, dy = y2 - y1;
    x1 = mx - dx * k; y1 = my - dy * k; x2 = mx + dx * k; y2 = my + dy * k;
  }
  const width = p.width || 12, dmg = (p.dmg || 0) * C.power;
  hitSegment(G, x1, y1, x2, y2, width, dmg, C.el, C.src);
  const linger = p.linger || 0;
  addZone(G, C, { type: 'slash', x: x1, y: y1, x2, y2, width, radius: width / 2, life: Math.max(0.35, linger), linger, acc: 0, dmg });
  C.segment = [x1, y1, x2, y2];
}

export function update(G, z, dt) {
  if (z.linger <= 0) return;
  z.acc += dt;
  if (z.acc >= 0.5) {
    z.acc -= 0.5;
    const q = z.src.quiet; z.src.quiet = true;
    hitSegment(G, z.x, z.y, z.x2, z.y2, z.width, z.dmg, z.el, z.src);
    z.src.quiet = q;
  }
}
