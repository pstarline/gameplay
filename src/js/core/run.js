// Run flow: floors → rooms (5 combat, rest, boss), waves from the floor budget, door locks, chests,
// rewards, floor transitions, victory; practice room; checkpoints at room start.
import { TILE } from '../legacy-contract.js';
import { T, isSolidTile } from './world.js';
import { generateRoom } from './rooms.js';
import { snapCamera } from './camera.js';
import { queueSpawn, enemyDef } from './enemies.js';
import { buildChoices, applyChoice, floorHeal } from './rewards.js';
import { clearTwist, setTwist } from './twists.js';
import { slowMo, burst, spawnFx } from './juice.js';
import { bfsField } from './physics.js';
import { makeRng } from './util.js';
import { splitInto, splitCount } from './ai/splitter.js';
import { spawnEnemyNow } from './enemies.js';

export const ROOM_TYPES = ['combat', 'combat', 'combat', 'combat', 'combat', 'rest', 'boss'];

export function floorDef(G) { return (G.data.FLOORS || [])[G.floorNo - 1] || { id: 'f' + G.floorNo, theme: 'crypt', rooms: 5, budget: [], enemies: [] }; }
export function roomsPerFloor(G) { return (floorDef(G).rooms || 5) + 2; }
export function roomType(G) {
  const n = roomsPerFloor(G);
  if (G.roomNo >= n) return 'boss';
  if (G.roomNo === n - 1) return 'rest';
  return 'combat';
}

function clearRoomEntities(G) {
  const w = G.world;
  w.enemies.length = 0; w.projectiles.length = 0; w.allies.length = 0; w.obstacles.length = 0;
  w.zones.length = 0; w.spawns.length = 0; w.corpses.length = 0; w.chest = null;
}

function loadLayout(G, room, theme) {
  const w = G.world;
  w.tilesVersion++;
  w.w = room.w; w.h = room.h; w.tiles = room.tiles; w.deco = room.deco; w.theme = theme;
  w.entry = room.entry; w.exit = room.exit; w.room = room;
  const p = w.player;
  p.x = (room.entry.tx + 1.5) * TILE; p.y = (room.entry.ty + 0.8) * TILE;
  p.kx = p.ky = 0; p.dodgeT = 0; p.dirx = 1; p.diry = 0;
  snapCamera(w.camera, w);
  G.navField = bfsField(w, p.x, p.y, G.navField);
}

/** Floor tile nearest the room centre (chest / boss spot). */
function centreSpot(G) {
  const w = G.world;
  let tx = Math.floor(w.w / 2), ty = Math.floor(w.h / 2);
  for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (!isSolidTile(w, tx + dx, ty + dy)) return { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.8) * TILE };
  }
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

export function setDoors(G, locked) {
  const w = G.world;
  w.doorsLocked = locked;
  w.tilesVersion++;
  const e = w.exit, i = e.ty * w.w + e.tx;
  w.tiles[i] = locked ? T.DOOR : T.DOOR_OPEN;
  w.tiles[w.entry.ty * w.w + w.entry.tx] = T.DOOR; // no backtracking
}

const RANGED = ['shooter', 'sniper', 'turret', 'bomber'];
const SHARES = { 1: [1], 2: [0.42, 0.58], 3: [0.25, 0.35, 0.4] };

/**
 * Plans waves for a combat room from the floor budget (FLOORS rules: waves[room], weights, maxElite,
 * maxShooters, firstRoomNoElite; the last wave gets the largest share).
 */
export function planWaves(G) {
  const F = floorDef(G), idx = G.roomNo - 1, rules = F.rules || {};
  const budget = (F.budget && F.budget[idx]) || 6 + idx * 2;
  const ids = (F.enemies || []).filter((id) => enemyDef(G, id) && enemyDef(G, id).role !== 'summon');
  if (!ids.length) return [];
  let n = (F.waves && F.waves[idx]) || (budget >= 10 ? 3 : 2);
  n = Math.max(2, Math.min(3, n));
  const def = (id) => enemyDef(G, id);
  const cost = (id) => Math.max(1, def(id).cost || 1);
  const weight = (id) => (F.weights && F.weights[id] != null ? F.weights[id] : 1);
  const maxElite = rules.maxElite != null ? rules.maxElite : 99, maxRanged = rules.maxShooters != null ? rules.maxShooters : 99;
  const cheapest = Math.min(...ids.map(cost));
  const waves = [];
  let carry = 0;
  for (let k = 0; k < n; k++) {
    let wb = budget * SHARES[n][k] + carry;
    const list = [];
    let elites = 0, ranged = 0;
    const noElite = rules.firstRoomNoElite && G.roomNo === 1 && k === 0;
    if (wb < cheapest) wb = cheapest;
    while (wb >= cheapest - 1e-6 && list.length < 10) {
      const ok = ids.filter((id) => {
        const d = def(id);
        if (cost(id) > wb + 1e-6) return false;
        if (d.role === 'elite' && (noElite || elites >= maxElite)) return false;
        if (RANGED.indexOf(d.ai) >= 0 && ranged >= maxRanged) return false;
        return true;
      });
      if (!ok.length) break;
      let tot = 0; for (const id of ok) tot += weight(id);
      let x = G.rng.next() * tot, pick = ok[ok.length - 1];
      for (const id of ok) { x -= weight(id); if (x <= 0) { pick = id; break; } }
      list.push(pick); wb -= cost(pick);
      if (def(pick).role === 'elite') elites++;
      if (RANGED.indexOf(def(pick).ai) >= 0) ranged++;
    }
    carry = Math.max(0, wb);
    waves.push(list);
  }
  return waves;
}

/** Finds a floor spot ≥ minD px from the player. */
export function spawnSpot(G, minD) {
  const w = G.world, p = w.player;
  for (let i = 0; i < 60; i++) {
    const tx = G.rng.int(2, w.w - 3), ty = G.rng.int(2, w.h - 3);
    if (isSolidTile(w, tx, ty)) continue;
    const x = (tx + 0.5) * TILE, y = (ty + 0.7) * TILE;
    if (Math.hypot(x - p.x, y - p.y) < (i < 40 ? minD : minD / 2)) continue;
    if (G.navField && G.navField[ty * w.w + tx] < 0) continue;
    return { x, y };
  }
  return centreSpot(G);
}

export function enterRoom(G) {
  const R = G.run;
  clearRoomEntities(G);
  clearTwist(G);
  G.boss = null; G.lastMain = null; G.lastCast = null;
  if (G.mode === 'practice') return enterPractice(G);
  const type = roomType(G), F = floorDef(G);
  const layoutSeed = (G.seed * 7919 + G.floorNo * 101 + G.roomNo * 13) >>> 0;
  const room = generateRoom(makeRng(layoutSeed), type); // layout depends only on (seed, floor, room)
  loadLayout(G, room, F.theme || 'crypt');
  R.type = type; R.waves = []; R.waveIdx = -1; R.waveT = 0.8; R.waveAge = 0; R.cleared = false; R.bossT = 0; R.queue = [];
  G.checkpointData = G.makeCheckpoint();
  if (type === 'combat') { R.waves = planWaves(G); setDoors(G, true); }
  else if (type === 'boss') { setDoors(G, true); R.bossT = 1.2; }
  else { setDoors(G, false); R.cleared = true; placeChest(G, true); }
  G.emit('roomStart', { floor: G.floorNo, room: G.roomNo, type, theme: G.world.theme, w: room.w, h: room.h });
}

function enterPractice(G) {
  const room = generateRoom(G.rng, 'practice');
  loadLayout(G, room, 'practice');
  setDoors(G, true);
  const R = G.run; R.type = 'practice'; R.cleared = false; R.waves = []; R.waveIdx = 0; R.queue = [];
  const def = { id: 'dummy', name: '허수아비', element: 'none', hp: 500, speed: 0, r: 7, ai: 'turret', attacks: [], sprite: 'dummy', dummy: true };
  for (let i = 0; i < 3; i++) {
    const x = (14 + i * 3) * TILE, y = (4 + i * 3) * TILE;
    G.world.spawns.push({ def, x, y, t: 0, dur: 0.3, owner: null });
  }
  G.emit('roomStart', { floor: 0, room: 0, type: 'practice', theme: 'practice', w: room.w, h: room.h });
}

function placeChest(G, rest, boss) {
  const s = centreSpot(G);
  G.world.chest = { kind: 'chest', x: s.x, y: s.y, r: 7, opened: false, rest: !!rest, boss: !!boss, sprite: 'chest' };
  spawnFx(G, 'heal', s.x, s.y - 6, 0.5, 16);
}

function aliveCount(G) { return G.world.enemies.length + G.world.spawns.length; }

function roomClear(G, boss) {
  const R = G.run;
  R.cleared = true;
  setDoors(G, false);
  G.stats.rooms++;
  placeChest(G, false, boss);
  G.emit('roomClear');
}

export function updateRun(G, dt) {
  const R = G.run, w = G.world, p = w.player;
  if (R.type === 'combat' && !R.cleared) {
    const maxAlive = floorDef(G).maxAlive || 8;
    if (R.queue.length && aliveCount(G) < maxAlive) {
      const s = spawnSpot(G, 80);
      queueSpawn(G, R.queue.shift(), s.x, s.y);
    }
    const rules = floorDef(G).rules || {};
    R.waveAge += dt;
    const last = R.waveIdx >= R.waves.length - 1;
    const alive = aliveCount(G);
    const advance = R.waveIdx < 0 || (!R.queue.length && (last ? alive === 0 : alive <= (rules.nextAt || 0) || R.waveAge > (rules.waveTimeout || 30)));
    if (advance) {
      R.waveT -= dt;
      if (R.waveT <= 0) {
        R.waveIdx++;
        if (R.waveIdx >= R.waves.length) roomClear(G);
        else { R.queue = R.waves[R.waveIdx].slice(); R.waveT = 0.8; R.waveAge = 0; }
      }
    }
  } else if (R.type === 'boss' && R.bossT > 0) {
    R.bossT -= dt;
    if (R.bossT <= 0) spawnBoss(G);
  }
  // chest
  const c = w.chest;
  if (c && !c.opened && !G.pendingReward && Math.hypot(p.x - c.x, p.y - c.y) < 14) openChest(G);
  // exit door
  if (R.cleared && !w.doorsLocked && G.mode !== 'practice' && !G.pendingReward) {
    const ex = (w.exit.tx + 0.5) * TILE, ey = (w.exit.ty + 0.5) * TILE;
    if (Math.abs(p.x - ex) < 12 && Math.abs(p.y - ey) < 12) nextRoom(G);
  }
}

function openChest(G) {
  const c = G.world.chest;
  c.opened = true; c.sprite = 'chest.open';
  burst(G, c.x, c.y - 6, 20, '#ffe86a', 90, 0.5, 2, 60);
  const choices = buildChoices(G, { rest: c.rest, boss: c.boss });
  if (!choices.length) return;
  G.pendingReward = choices;
  G.emit('reward', choices);
}

export function chooseReward(G, index) {
  const ch = G.pendingReward;
  if (!ch) return false;
  const c = ch[index];
  if (!c) return false;
  const next = applyChoice(G, c);
  G.pendingReward = null;
  if (next && next.length) { G.pendingReward = next; G.emit('reward', next); }
  return true;
}

function nextRoom(G) {
  if (G.roomNo >= roomsPerFloor(G)) {
    const nf = (G.data.FLOORS || []).length || 3;
    if (G.floorNo >= nf) return;
    G.floorNo++; G.roomNo = 1;
    const fh = floorHeal(G), p = G.world.player;
    if (fh > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * fh);
  } else G.roomNo++;
  enterRoom(G);
}

function spawnBoss(G) {
  const F = floorDef(G);
  const def = enemyDef(G, F.boss) || enemyDef(G, Object.keys(G.data.BOSSES || {})[G.floorNo - 1]);
  if (!def) { roomClear(G); return; }
  const s = centreSpot(G);
  G.world.spawns.push({ def, x: s.x + 40, y: s.y, t: 0, dur: 0.8, owner: null, boss: true });
}

/** Hooked from enemies.updateSpawns. */
export function onEnemySpawned(G, e) {
  if (!e.boss || G.boss) return;
  G.boss = e;
  if (e.def.twist) setTwist(G, e.def.twist, e.def.params || {});
  G.emit('bossStart', e);
}

/** Hooked from combat.killEnemy. */
export function onEnemyKilled(G, e) {
  if (e.ai === 'splitter' && !e.child) {
    const id = splitInto(e);
    const n = splitCount(e);
    if (id) for (let k = 0; k < n; k++) {
      const an = (k / n) * Math.PI * 2;
      const c = spawnEnemyNow(G, id, e.x + Math.cos(an) * 5, e.y + Math.sin(an) * 5, null);
      if (c) { c.child = true; c.kx = Math.cos(an) * 120; c.ky = Math.sin(an) * 120; }
    }
  }
  if (e.boss && e === G.boss) {
    slowMo(G, 0.25, 1.4);
    for (const o of G.world.enemies) if (o !== e) o.dead = true;
    G.world.spawns.length = 0;
    clearTwist(G); G.boss = null;
    const nf = (G.data.FLOORS || []).length || 3;
    if (G.floorNo >= nf) { G.victoryT = 1.6; return; }
    G.emit('floorClear', G.floorNo);
    const R = G.data.REWARDS, bossTeaches = R && Array.isArray(R.boss) && R.boss.some((b) => b.floor === G.floorNo && b.kind === 'shape');
    if (!bossTeaches && G.shapes.indexOf('star') < 0) { G.shapes.push('star'); G.emit('learn', 'star'); }
    roomClear(G, true);
  }
}
