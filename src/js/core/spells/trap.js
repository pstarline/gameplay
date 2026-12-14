// trap {dmg, radius, arm (s before active), life (s), triggers (count), summon?:{id, hp, dmg, rate, life}}
// Aim: placed at the rune centre. Summons become allies that shoot the nearest enemy `rate` times/s.
import { areaDamage } from '../combat.js';
import { nearestEnemy } from '../world.js';
import { losClear } from '../physics.js';
import { addZone, addProjectile, zonePower, releaseCast } from './common.js';
import { spawnFx, burst } from '../juice.js';
import { elColor } from '../util.js';

export function cast(G, C) {
  const p = C.p;
  addZone(G, C, {
    type: 'trap', x: C.cx, y: C.cy, radius: p.radius || 20, arm: p.arm != null ? p.arm : 0.5, life: p.life || 8,
    triggers: p.triggers || 1, dmg: (p.dmg || 0) * C.power, summon: p.summon || null, summoned: false, armed: false, cd: 0, C,
  });
}

export function update(G, z, dt) {
  if (!z.armed && z.age >= z.arm) {
    z.armed = true;
    if (z.summon && !z.summoned) { z.summoned = true; spawnAlly(G, z.C, z.x, z.y, z.summon); if (!(z.dmg > 0)) z.dead = true; }
  }
  if (!z.armed || !(z.dmg > 0)) return;
  z.cd -= dt;
  if (z.cd > 0) return;
  const target = nearestEnemy(G.world, z.x, z.y, z.radius, null);
  if (!target) return;
  areaDamage(G, z.x, z.y, z.radius, z.dmg * zonePower(G, z), z.el, null, z.src);
  spawnFx(G, z.vfx, z.x, z.y, 0.35, z.radius * 1.2);
  burst(G, z.x, z.y, 12, elColor(G, z.el), 90, 0.4, 2, 0);
  z.triggers--; z.cd = 0.4;
  if (z.triggers <= 0) z.dead = true;
}

export function spawnAlly(G, C, x, y, s, spriteHint) {
  const id = s.id || 'decoy';
  const has = (k) => !!(k && G.art && G.art.has && G.art.has(k));
  const sprite = has(spriteHint) ? spriteHint : has(id) ? id : has('summon.' + id) ? 'summon.' + id : (spriteHint || id);
  const a = {
    kind: 'ally', id, x, y, r: 6, hp: s.hp || 30, maxHp: s.hp || 30, dmg: (s.dmg || 4) * (C.upMul || 1) * (C.qualityMul || 1),
    rate: s.rate || 0, cd: 0.3, life: s.life || 8, age: 0, sprite, el: C.el, C, dead: false, flash: 0, flip: false,
    decoy: id === 'decoy' || !(s.dmg > 0),
  };
  C.cast.live++; C.cast.hits = Math.max(1, C.cast.hits);
  G.world.allies.push(a);
  spawnFx(G, 'heal', x, y - 6, 0.4, 10);
  return a;
}

export function updateAlly(G, a, dt) {
  a.age += dt; a.flash = Math.max(0, a.flash - dt);
  if (a.age >= a.life || a.hp <= 0) { a.dead = true; burst(G, a.x, a.y - 4, 8, elColor(G, a.el), 50, 0.4, 1, 0); releaseCast(G, a.C.cast); return; }
  if (!(a.dmg > 0) || !(a.rate > 0)) return; // decoys only draw aggro
  a.cd -= dt;
  if (a.cd > 0) return;
  const t = nearestEnemy(G.world, a.x, a.y, 110, null);
  if (!t || !losClear(G.world, a.x, a.y - 4, t.x, t.y)) { a.cd = 0.15; return; }
  const dx = t.x - a.x, dy = t.y - t.r * 0.5 - (a.y - 4), l = Math.hypot(dx, dy) || 1, sp = 170;
  a.flip = dx < 0;
  addProjectile(G, a.C, { x: a.x, y: a.y - 4, vx: dx / l * sp, vy: dy / l * sp, speed: sp, r: 2, dmg: a.dmg, target: t, homing: 0.5, life: 0.9, kind: 'bolt' });
  a.cd = 1 / Math.max(0.1, a.rate);
}
