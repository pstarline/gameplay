// Juice: hit-stop, shake, particle pool, floating numbers, ground rune glows, one-shot VFX pool.
// All pools are preallocated; steady-state frames allocate nothing.
import { addShake } from './camera.js';

// ───────── particles (struct of arrays) ─────────
export function createParticles(cap) {
  return {
    cap, cursor: 0, live: 0,
    x: new Float32Array(cap), y: new Float32Array(cap), vx: new Float32Array(cap), vy: new Float32Array(cap),
    life: new Float32Array(cap), age: new Float32Array(cap), size: new Float32Array(cap), grav: new Float32Array(cap),
    color: new Array(cap).fill('#fff'),
  };
}

export function emitParticle(P, x, y, vx, vy, life, size, color, grav) {
  const i = P.cursor;
  P.cursor = (i + 1) % P.cap;
  P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy;
  P.life[i] = life; P.age[i] = 0; P.size[i] = size; P.color[i] = color; P.grav[i] = grav || 0;
}

/** Radial burst of n particles. */
export function burst(G, x, y, n, color, speed, life, size, grav) {
  const P = G.world.particles, rng = G.fxRng;
  for (let k = 0; k < n; k++) {
    const a = rng.next() * Math.PI * 2, s = speed * (0.35 + rng.next() * 0.65);
    emitParticle(P, x, y, Math.cos(a) * s, Math.sin(a) * s - (grav ? speed * 0.4 : 0), life * (0.6 + rng.next() * 0.6), size, color, grav);
  }
}

export function updateParticles(P, dt) {
  let live = 0;
  for (let i = 0; i < P.cap; i++) {
    if (P.age[i] >= P.life[i]) continue;
    P.age[i] += dt;
    P.vy[i] += P.grav[i] * dt;
    const f = 1 - 3 * dt;
    P.vx[i] *= f; P.vy[i] *= f;
    P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt;
    live++;
  }
  P.live = live;
}

// ───────── floating damage numbers ─────────
export function createNumbers(cap) {
  const list = [];
  for (let i = 0; i < cap; i++) list.push({ active: false, x: 0, y: 0, vy: 0, t: 0, life: 0.8, val: 0, crit: false, color: '#fff', text: null });
  return { list, cursor: 0 };
}

export function spawnNumber(G, x, y, val, crit, color, text) {
  const N = G.world.numbers;
  const n = N.list[N.cursor]; N.cursor = (N.cursor + 1) % N.list.length;
  n.active = true; n.x = x + (G.fxRng.next() * 8 - 4); n.y = y; n.vy = crit ? -42 : -30; n.t = 0;
  n.life = crit ? 1.0 : 0.75; n.val = val; n.crit = !!crit; n.color = color || '#fff'; n.text = text || null;
}

export function updateNumbers(N, dt) {
  for (let i = 0; i < N.list.length; i++) {
    const n = N.list[i]; if (!n.active) continue;
    n.t += dt; n.y += n.vy * dt; n.vy *= 1 - 3 * dt;
    if (n.t >= n.life) n.active = false;
  }
}

// ───────── ground rune glows (where a spell was cast) ─────────
export function createGlows(cap, maxPts) {
  const list = [];
  for (let i = 0; i < cap; i++) list.push({ active: false, n: 0, pts: new Float32Array(maxPts * 2), t: 0, life: 1.0, color: '#fff' });
  return { list, cursor: 0, maxPts };
}

/** Stores a stroke (logical screen points) shifted into world space by (ox,oy). */
export function addGlow(G, points, ox, oy, color) {
  const Gl = G.world.glows;
  const g = Gl.list[Gl.cursor]; Gl.cursor = (Gl.cursor + 1) % Gl.list.length;
  const n = Math.min(points.length, Gl.maxPts);
  const step = points.length / Math.max(1, n);
  for (let i = 0; i < n; i++) {
    const p = points[Math.min(points.length - 1, Math.floor(i * step))];
    g.pts[i * 2] = p.x + ox; g.pts[i * 2 + 1] = p.y + oy;
  }
  g.n = n; g.t = 0; g.life = 1.0; g.color = color; g.active = n > 1;
}

export function updateGlows(Gl, dt) {
  for (let i = 0; i < Gl.list.length; i++) {
    const g = Gl.list[i]; if (!g.active) continue;
    g.t += dt; if (g.t >= g.life) g.active = false;
  }
}

// ───────── one-shot VFX pool (art.vfx keys) ─────────
export function createFxPool(cap) {
  const list = [];
  for (let i = 0; i < cap; i++) list.push({ active: false, key: '', x: 0, y: 0, angle: 0, len: 0, radius: 0, life: 0.3, age: 0, seed: 0, x2: undefined, y2: undefined, width: 0, a: null, b: null, color: null, armed: false });
  return { list, cursor: 0 };
}

export function spawnFx(G, key, x, y, life, radius, x2, y2) {
  const F = G.world.fx;
  const f = F.list[F.cursor]; F.cursor = (F.cursor + 1) % F.list.length;
  f.active = true; f.key = key; f.x = x; f.y = y; f.life = life || 0.3; f.age = 0; f.radius = radius || 8;
  f.angle = 0; f.len = 0; f.width = 0; f.a = f.b = f.color = null; f.armed = false;
  f.x2 = x2; f.y2 = y2; f.seed = (G.fxRng.next() * 1e6) | 0;
  if (x2 !== undefined) { f.angle = Math.atan2(y2 - y, x2 - x); f.len = Math.hypot(x2 - x, y2 - y); }
  return f;
}

export function updateFx(F, dt) {
  for (let i = 0; i < F.list.length; i++) {
    const f = F.list[i]; if (!f.active) continue;
    f.age += dt; if (f.age >= f.life) f.active = false;
  }
}

// ───────── hit-stop / shake / screen feedback ─────────
export function createJuice() {
  return { hitstop: 0, slowmo: 1, slowmoT: 0, edge: 0, edgeColor: '#ff2a2a' };
}

export function hitStop(G, s) { if (s > G.juice.hitstop) G.juice.hitstop = Math.min(0.12, s); }
export function shake(G, amt) { addShake(G.world.camera, amt, G.reduceMotion); }
export function edgeFlash(G, s, color) { G.juice.edge = Math.max(G.juice.edge, s); G.juice.edgeColor = color || '#ff2a2a'; }
export function slowMo(G, scale, dur) { G.juice.slowmo = scale; G.juice.slowmoT = dur; }

/** Advances real-time juice timers; returns the world time multiplier from hit-stop/slow-mo. */
export function updateJuice(G, rdt) {
  const j = G.juice;
  j.edge = Math.max(0, j.edge - rdt);
  if (j.slowmoT > 0) { j.slowmoT -= rdt; if (j.slowmoT <= 0) j.slowmo = 1; }
  if (j.hitstop > 0) { j.hitstop -= rdt; return 0; }
  return j.slowmo;
}
