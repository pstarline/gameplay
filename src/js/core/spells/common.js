// Shared spell runtime: cast records, damage sources, projectile/zone/obstacle factories.

let castSeq = 1;
/** A cast record tracks hits of every entity a cast spawned (accuracy, water streak). */
export function newCastRecord(G, spellId, el, kind) {
  return { id: castSeq++, spellId, el, kind, hits: 0, live: 0, resolved: false };
}

/** Called when an entity owned by the cast is removed. */
export function releaseCast(G, cast) {
  if (!cast) return;
  cast.live--;
  if (cast.live <= 0) resolveCast(G, cast);
}

export function resolveCast(G, cast) {
  if (!cast || cast.resolved || cast.live > 0) return;
  cast.resolved = true;
  if (cast.hits > 0) G.stats.castsHit++;
  if (G.rule && G.rule.onCastResolved) G.rule.onCastResolved(G, cast);
}

/** Damage source shared by all hits of a cast. */
export function makeSrc(C) {
  return { cast: C.cast, crit: C.quality === 'perfect', push: C.p.push || 0, dirx: null, diry: null, status: C.status, player: true, kind: C.kind, quiet: false, lifesteal: C.p.lifesteal || 0 };
}

export function addProjectile(G, C, o) {
  const pr = {
    owner: 'player', x: o.x, y: o.y, vx: o.vx, vy: o.vy, speed: o.speed, r: o.r || 3, dmg: o.dmg, el: C.el,
    life: o.life, age: 0, pierce: o.pierce || 0, hitList: [], homing: o.homing || 0, target: o.target || null,
    splash: o.splash || 0, cast: C.cast, src: C.src, vfx: C.vfx, kind: o.kind || C.kind, width: o.width || 0,
    seed: (G.fxRng.next() * 1e6) | 0, dead: false, len: o.len || 0,
  };
  C.cast.live++;
  G.world.projectiles.push(pr);
  return pr;
}

/** Zones: slash lines, traps, fields, ult and ward visuals. */
export function addZone(G, C, z) {
  z.age = 0; z.dead = false; z.cast = C ? C.cast : null; z.src = C ? C.src : null;
  z.el = z.el || (C && C.el); z.vfx = z.vfx || (C && C.vfx); z.seed = (G.fxRng.next() * 1e6) | 0;
  if (z.cast) z.cast.live++;
  G.world.zones.push(z);
  return z;
}

export function addObstacle(G, o) {
  o.age = 0; o.dead = false; o.seed = (G.fxRng.next() * 1e6) | 0;
  G.world.obstacles.push(o);
  if (G.world.obstacles.length > 24) G.world.obstacles.shift();
  return o;
}

/** Growth multiplier (nature rule) for long-lived zones. */
export function zonePower(G, z) {
  return G.rule && G.rule.zonePower ? G.rule.zonePower(G, z) : 1;
}
