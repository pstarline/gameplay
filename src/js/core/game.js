// Engine entry point: createGame({art, data, element, sub?, seed?, checkpoint?, mode?, reduceMotion?}) → Game.
// See src/js/contract.js for the API, events and state shape.
import { ELEMENTS, START_SHAPES, SHAPES, VIEW_W } from '../legacy-contract.js';
import { makeRng, createEmitter } from './util.js';
import { createWorld } from './world.js';
import { createPlayer, updatePlayer, updateFocus, startDodge, PLAYER } from './player.js';
import { createJuice, updateJuice, updateParticles, updateNumbers, updateGlows, updateFx } from './juice.js';
import { updateCamera } from './camera.js';
import { createRule } from './rules/index.js';
import { indexReactions } from './reactions.js';
import { handleCast, recastLast } from './caster.js';
import { updateEnemies, updateSpawns, spawnEnemyNow, makeDot } from './enemies.js';
import { updateProjectiles } from './projectiles.js';
import { ZONE_UPDATE, updateAlly, updateBarrier } from './spells/index.js';
import { releaseCast } from './spells/common.js';
import { enterRoom, updateRun, chooseReward, onEnemyKilled, onEnemySpawned, roomsPerFloor } from './run.js';
import { updateTwist, onShapeCast } from './twists.js';
import { bfsField } from './physics.js';
import { activeStatuses } from './statuses.js';
import { renderGame } from './render.js';

const MAX_DT = 0.05;

function indexSpells(list) {
  const out = {};
  for (const s of list || []) if (s && s.id) out[s.id] = s;
  return out;
}

export function createGame(opts) {
  const o = opts || {};
  if (!o.data) throw new Error('createGame: data is required');
  const element = ELEMENTS.indexOf(o.element) >= 0 ? o.element : 'fire';
  const mode = o.mode === 'practice' || o.mode === 'sim' ? o.mode : 'run';
  const seed = (o.seed != null ? o.seed : (Date.now() & 0x7fffffff)) >>> 0;
  const em = createEmitter();
  const G = {
    mode, art: o.art || null, data: o.data, element, sub: o.sub && o.sub !== element && ELEMENTS.indexOf(o.sub) >= 0 ? o.sub : null,
    seed, rng: makeRng(seed), fxRng: makeRng(seed ^ 0x5bd1e995), reduceMotion: !!o.reduceMotion, lefty: !!o.lefty,
    emit: em.emit, world: createWorld(), juice: createJuice(),
    spells: indexSpells(o.data.SPELLS), reactionsByEl: indexReactions(o.data.REACTIONS),
    shapes: mode === 'practice' ? SHAPES.slice() : START_SHAPES.slice(), upgrades: {}, taken: {},
    floorNo: 1, roomNo: 1, run: {},
    stats: { time: 0, casts: 0, perfect: 0, good: 0, faint: 0, fizzles: 0, accuracy: 0, kills: 0, damageTaken: 0, bestCombo: 0, rooms: 0, floor: 1, castsHit: 0 },
    combo: { n: 0, t: 0 }, time: 0, rtime: 0, stopTime: 0, inkRegenMul: 1, timeScale: 1,
    twist: null, fog: null, sequence: null, twistState: { params: {}, seqIdx: 0, fogT: 0, openT: 0, cover: 0 }, boss: null,
    pendingReward: null, paused: false, over: null, victoryT: 0, lastMain: null, lastCast: null,
    navField: null, navT: 0, checkpointData: null, rule: null,
  };
  G.dot = makeDot(G);
  G.rule = createRule(G, element);
  G.onEnemyKilled = (e) => onEnemyKilled(G, e);
  G.onEnemySpawned = (e) => onEnemySpawned(G, e);
  G.onShapeCast = (s) => onShapeCast(G, s);
  G.spawnEnemyNow = (id, x, y, owner) => spawnEnemyNow(G, id, x, y, owner);
  G.recastLast = () => recastLast(G);
  G.onPlayerDeath = () => {
    const p = G.world.player;
    if (p.dead || G.over) return;
    p.dead = true; G.over = 'death';
    G.emit('death', statsView());
  };
  G.makeCheckpoint = () => {
    const p = G.world.player;
    return {
      v: 1, element: G.element, sub: G.sub, seed: G.seed, rng: G.rng.state, floor: G.floorNo, room: G.roomNo,
      hp: p.hp, maxHp: p.maxHp, maxInk: p.maxInk, shapes: G.shapes.slice(), upgrades: Object.assign({}, G.upgrades), taken: Object.assign({}, G.taken),
      stats: Object.assign({}, G.stats),
    };
  };
  const p = createPlayer(element, 0, 0);
  G.world.player = p;
  const cp = o.checkpoint;
  if (cp && typeof cp === 'object' && mode === 'run') {
    if (ELEMENTS.indexOf(cp.sub) >= 0 && cp.sub !== element) G.sub = cp.sub;
    if (cp.seed != null) G.seed = cp.seed >>> 0;
    if (cp.rng != null) G.rng.state = cp.rng;
    G.floorNo = Math.max(1, cp.floor | 0 || 1); G.roomNo = Math.max(1, cp.room | 0 || 1);
    p.maxHp = cp.maxHp || PLAYER.maxHp; p.hp = Math.min(p.maxHp, cp.hp || p.maxHp);
    p.maxInk = cp.maxInk || PLAYER.maxInk; p.ink = p.maxInk;
    if (Array.isArray(cp.shapes)) G.shapes = cp.shapes.filter((s) => SHAPES.indexOf(s) >= 0);
    if (cp.upgrades) G.upgrades = Object.assign({}, cp.upgrades);
    if (cp.taken) G.taken = Object.assign({}, cp.taken);
    if (cp.stats) Object.assign(G.stats, cp.stats);
  }
  enterRoom(G);
  if (cp && cp.rng != null) G.rng.state = cp.rng;

  // ───────── HUD state (one object, refreshed every update) ─────────
  const state = {
    hp: 0, maxHp: 0, ink: 0, maxInk: 0, focus: 0, maxFocus: 0, floor: 1, room: 1, roomsPerFloor: 7,
    element, sub: null, shapes: G.shapes, rule: { name: G.rule ? G.rule.name : '', value: 0, max: 0, label: '' },
    combo: 0, statuses: [], boss: null, beat: 0, timeScale: 1, dodgeCd: 0, pendingReward: null,
    twist: null, sequence: null, fog: null,
    // extensions (backward compatible)
    sequenceIndex: 0, twistWarn: null, shield: 0, paused: false, over: null, roomType: 'combat', mode, onBeat: false,
  };
  const bossView = { name: '', hp: 0, maxHp: 0, phase: 1, shielded: false };
  function refreshState() {
    const pl = G.world.player;
    state.hp = Math.max(0, Math.ceil(pl.hp)); state.maxHp = pl.maxHp;
    state.ink = pl.ink; state.maxInk = pl.maxInk; state.focus = pl.focus; state.maxFocus = pl.maxFocus;
    state.floor = G.floorNo; state.room = G.roomNo; state.roomsPerFloor = roomsPerFloor(G);
    state.sub = G.sub; state.shapes = G.shapes; state.combo = G.combo.n;
    if (G.rule && G.rule.hud) { const h = G.rule.hud(G); state.rule.value = h.value; state.rule.max = h.max; state.rule.label = h.label; }
    activeStatuses(pl, state.statuses);
    if (pl.shield > 0) state.statuses.push('shield');
    const b = G.boss;
    if (b && !b.dead) {
      bossView.name = b.def.name || b.id; bossView.hp = Math.max(0, Math.ceil(b.hp)); bossView.maxHp = b.maxHp;
      bossView.phase = b.phaseNo; bossView.shielded = !!b.shielded; state.boss = bossView;
    } else state.boss = null;
    const lr = G.rule && G.rule.id === 'lightning' ? G.rule : null;
    state.beat = lr ? lr.phase(G) : 0; state.onBeat = lr ? lr.onBeat(G) : false;
    state.timeScale = G.timeScale; state.dodgeCd = pl.dodgeCd; state.pendingReward = G.pendingReward;
    state.twistWarn = G.twistWarn || null; state.twist = G.twist; state.sequence = G.sequence; state.fog = G.fog; state.sequenceIndex = G.twistState.seqIdx;
    state.shield = pl.shield; state.paused = G.paused; state.over = G.over; state.roomType = G.run.type;
  }

  function statsView() {
    const s = G.stats;
    s.accuracy = s.casts ? Math.round((s.castsHit / s.casts) * 100) : 0;
    s.floor = G.floorNo;
    return s;
  }

  function stepWorld(dt, rdt, mx, my) {
    const w = G.world, pl = w.player;
    G.time += dt;
    let dtE = dt;
    if (G.stopTime > 0) { G.stopTime -= dt; dtE = 0; }
    if (!G.pendingReward) updatePlayer(G, pl, dt, mx, my);
    if (G.rule && G.rule.update) G.rule.update(G, dt, rdt);
    G.navT -= dt;
    if (G.navT <= 0) { G.navT = 0.25; G.navField = bfsField(w, pl.x, pl.y, G.navField); }
    if (dtE > 0) { updateSpawns(G, dtE); updateEnemies(G, dtE); }
    updateProjectiles(G, dt, dtE);
    // zones
    const zs = w.zones;
    let k = 0;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      if (!z.dead) {
        z.age += dt;
        if (z.follow) { z.x = pl.x; z.y = pl.y - 6; }
        const up = ZONE_UPDATE[z.type];
        if (up) up(G, z, dt);
        if (z.age >= z.life) z.dead = true;
      }
      if (z.dead) { if (z.cast) releaseCast(G, z.cast); continue; }
      zs[k++] = z;
    }
    zs.length = k;
    const ob = w.obstacles;
    k = 0;
    for (let i = 0; i < ob.length; i++) {
      const o2 = ob[i];
      o2.age += dt;
      if (o2.thorns) updateBarrier(G, o2, dt);
      if (o2.age >= o2.life || (o2.hp != null && o2.hp <= 0)) o2.dead = true;
      if (!o2.dead) ob[k++] = o2;
    }
    ob.length = k;
    const al = w.allies;
    k = 0;
    for (let i = 0; i < al.length; i++) { const a = al[i]; if (!a.dead) updateAlly(G, a, dt); if (!a.dead) al[k++] = a; }
    al.length = k;
    G.combo.t += dt;
    if (G.combo.t > 2.5) G.combo.n = 0;
    updateRun(G, dt);
    updateTwist(G, dt, 0);
  }

  const ZERO = { x: 0, y: 0 };
  const game = {
    update(dt, input) {
      if (G.paused) return;
      const rdt = Math.max(0, Math.min(MAX_DT, +dt || 0));
      const evs = input && typeof input.poll === 'function' ? input.poll() : null;
      const pl = G.world.player;
      if (G.over) { G.rtime += rdt; updateParticles(G.world.particles, rdt); updateNumbers(G.world.numbers, rdt); refreshState(); return; }
      const mv = (input && input.move) || ZERO;
      if (evs) for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        if (!ev) continue;
        if (ev.type === 'pause') { G.paused = true; refreshState(); return; }
        if (G.pendingReward || pl.dead) continue;
        if (ev.type === 'cast') handleCast(G, ev.g);
        else if (ev.type === 'dodge') startDodge(G, pl, mv.x || 0, mv.y || 0);
        else if (ev.type === 'tap' && G.rule && G.rule.onTap) G.rule.onTap(G, ev.x, ev.y);
        else if (ev.type === 'blocked') G.emit('fizzle', ev.reason || '그림판이 가려졌어요');
        // unknown event types are ignored
        if (G.over) break;
      }
      G.rtime += rdt;
      G.stats.time += rdt;
      const drawing = !!(input && input.drawing) && !G.pendingReward;
      const fs = updateFocus(pl, rdt, drawing);
      const js = updateJuice(G, rdt);
      G.timeScale = fs * js;
      const dtw = rdt * G.timeScale;
      updateCamera(G.world.camera, G.world, rdt, G.reduceMotion, G.fxRng);
      if (dtw > 0 && !G.over) stepWorld(dtw, rdt, mv.x || 0, mv.y || 0);
      if (!G.over) updateTwist(G, 0, rdt); // real-time twist timers (fog, mirror warning) run through hit-stop
      updateParticles(G.world.particles, dtw);
      updateFx(G.world.fx, dtw);
      updateNumbers(G.world.numbers, rdt);
      updateGlows(G.world.glows, rdt);
      if (G.victoryT > 0) {
        G.victoryT -= rdt;
        if (G.victoryT <= 0 && !G.over) { G.over = 'victory'; G.emit('victory', statsView()); }
      }
      refreshState();
    },
    render(ctx) {
      if (!ctx || (G.mode === 'sim' && !G.art)) return;
      renderGame(G, ctx);
    },
    on(ev, fn) { em.on(ev, fn); },
    off(ev, fn) { em.off(ev, fn); },
    chooseReward(i) { const ok = chooseReward(G, i); refreshState(); return ok; },
    pause(b) { G.paused = b == null ? !G.paused : !!b; state.paused = G.paused; },
    checkpoint() { return JSON.parse(JSON.stringify(G.checkpointData || G.makeCheckpoint())); },
    setReduceMotion(b) { G.reduceMotion = !!b; },
    /** Left-hand mode: ink fog covers the mirrored (left) draw area. */
    setLefty(b) {
      const v = !!b;
      if (v === G.lefty) return;
      G.lefty = v;
      if (G.fog) G.fog = G.fog.map((r) => ({ x: Math.round((VIEW_W - r.x - r.w) * 10) / 10, y: r.y, w: r.w, h: r.h }));
      state.fog = G.fog;
    },
    get state() { return state; },
    get stats() { return statsView(); },
    get world() { return G.world; },
    /** Internal context (tests/tools only). */
    get _G() { return G; },
  };
  refreshState();
  return game;
}
