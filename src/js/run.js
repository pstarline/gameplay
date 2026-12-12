// Run structure: harbour -> starting zone -> per zone 3 encounters + boss.
// Pure logic; main.js drives it and ui.js draws it. Reads fish from data only.

import { FISH, ZONES } from '../data/fish.js';
import { RARITIES } from '../data/schema.js';
import { passiveMods } from './buffs.js';

export const RARITY_WEIGHT = Object.freeze({ common: 50, uncommon: 28, rare: 14, epic: 6, legendary: 2 });
export const RARE_PLUS = Object.freeze(['rare', 'epic', 'legendary']);
export const SPARE_LINES = 3;
export const ENCOUNTERS = 3;          // normal encounters before the boss
export const SPOTS = 2;               // fishing spots offered per encounter
export const PITY_AT = 6;             // casts without rare+ before a guaranteed uncaught rare
export const REPEAT_AT = 3;           // catches of a species before its start distance halves

export const RARITY_LABEL = Object.freeze({ common: '흔함', uncommon: '드묾', rare: '희귀', epic: '영웅', legendary: '전설' });
export const SIZE_LABEL = Object.freeze({ s: '작은 그림자', m: '중간 그림자', l: '큰 그림자', xl: '거대한 그림자' });

export const zoneInfo = (z, zones = ZONES) => zones.find(x => x.id === z) || { id: z, name: `${z}구역`, depthLabel: '' };
export const zonePool = (z, fish = FISH) => fish.filter(f => f.zone === z && !f.boss);
export const zoneBoss = (z, fish = FISH) => fish.find(f => f.zone === z && f.boss) || null;
export const zoneHasFish = (z, fish = FISH) => fish.some(f => f.zone === z);
export const sizeOf = f => (f.sprite && SIZE_LABEL[f.sprite.size] ? f.sprite.size : 'm');
export const isRarePlus = f => RARE_PLUS.includes(f.rarity);

/**
 * Rarity weights after luck. `luck` (0..0.6) is an absolute increase of the
 * chance that a roll is rare-or-better, spread over the rare+ tiers by weight.
 * Only tiers that exist in `present` take part.
 */
export function rarityWeights(luck = 0, present = RARITIES) {
  const w = {};
  for (const r of RARITIES) w[r] = present.includes(r) ? RARITY_WEIGHT[r] : 0;
  const total = RARITIES.reduce((a, r) => a + w[r], 0);
  const rare = RARE_PLUS.reduce((a, r) => a + w[r], 0);
  if (luck > 0 && total > 0 && rare > 0 && rare < total) {
    const target = Math.min(0.9, rare / total + luck);
    const kRare = (target * total) / rare;
    const kLow = ((1 - target) * total) / (total - rare);
    for (const r of RARITIES) w[r] *= RARE_PLUS.includes(r) ? kRare : kLow;
  }
  return w;
}

/** Weighted rarity pick, then a uniform pick inside that rarity. */
export function pickFish(pool, luck = 0, rng = Math.random) {
  if (!pool.length) return null;
  const present = RARITIES.filter(r => pool.some(f => f.rarity === r));
  const w = rarityWeights(luck, present);
  const total = present.reduce((a, r) => a + w[r], 0);
  let x = rng() * total, rarity = present[present.length - 1];
  for (const r of present) { if ((x -= w[r]) < 0) { rarity = r; break; } }
  const tier = pool.filter(f => f.rarity === rarity);
  return tier[Math.floor(rng() * tier.length)] || tier[0];
}

/** Zones a run may start from: 1..deepestZone that have fish. */
export function startZones(deepestZone, fish = FISH, zones = ZONES) {
  return zones.filter(z => z.id <= Math.max(1, deepestZone) && zoneHasFish(z.id, fish)).map(z => z.id);
}

export function createRun(startZone, loadout) {
  return {
    startZone, zone: startZone, encounter: 0, lines: SPARE_LINES,
    loadout, spots: null, target: null, tries: 0,
    catches: [], fails: 0, bossesCleared: [], over: false, complete: false,
    bossLosses: 0, rescueUsed: false, startedAt: Date.now(),
  };
}

/** Plain object for localStorage; restoreRun() turns it back into a run. */
export function serializeRun(run) {
  return {
    v: 1, startZone: run.startZone, zone: run.zone, encounter: run.encounter, lines: run.lines,
    catches: run.catches, fails: run.fails, bossesCleared: run.bossesCleared, startedAt: run.startedAt,
    active: run.loadout.active.map(b => (b ? b.id : null)),
    passive: run.loadout.passive.map(b => (b ? b.id : null)),
    // Keep the offered spots and the boss/rescue counters so a reload cannot
    // re-roll spots or reset the "second boss loss ends the run" rule.
    spots: Array.isArray(run.spots) ? run.spots.map(s => ({ id: s.fish.id, pity: !!s.pity })) : null,
    bossLosses: run.bossLosses, rescueUsed: run.rescueUsed,
  };
}

/** Rebuilds a saved run (resumes at the spot choice). Returns null if invalid. */
export function restoreRun(o, buffs, loadout) {
  if (!o || o.v !== 1 || !zoneHasFish(o.zone)) return null;
  const run = createRun(Number(o.startZone) || o.zone, loadout);
  run.zone = o.zone;
  run.encounter = Math.max(0, Math.min(ENCOUNTERS, Number(o.encounter) || 0));
  run.lines = Math.max(1, Math.min(SPARE_LINES, Number(o.lines) || 1));
  run.fails = Number(o.fails) || 0;
  run.startedAt = Number(o.startedAt) || Date.now();
  run.catches = Array.isArray(o.catches) ? o.catches.filter(c => c && typeof c.id === 'string').slice(0, 200) : [];
  run.bossesCleared = Array.isArray(o.bossesCleared) ? o.bossesCleared.filter(Number.isFinite) : [];
  const fill = (ids, group, type) => (Array.isArray(ids) ? ids : []).slice(0, group.length).forEach((id, i) => {
    const b = id && buffs.get(id);
    if (b && b.type === type) group[i] = b;
  });
  fill(o.active, run.loadout.active, 'active');
  fill(o.passive, run.loadout.passive, 'passive');
  if (Array.isArray(o.spots) && o.spots.length) {
    const spots = o.spots.slice(0, SPOTS).map(x => {
      const f = x && FISH.find(ff => ff.id === x.id && ff.zone === run.zone);
      return f && (x.pity ? { ...spotFor(f), pity: true } : spotFor(f));
    });
    if (spots.every(Boolean)) { run.spots = spots; run.keepSpots = true; }
  }
  run.bossLosses = Math.max(0, Math.min(1, Number(o.bossLosses) || 0));
  run.rescueUsed = !!o.rescueUsed;
  return run;
}

/**
 * Zone collection bonus: half of a zone's species caught -> cooldowns x0.9
 * in that zone; all of them -> boss telegraph +0.2 s.
 */
export function zoneBonus(z, isCaught, fish = FISH) {
  const all = fish.filter(f => f.zone === z);
  const got = all.filter(f => isCaught(f.id)).length;
  return {
    got, total: all.length,
    cdMul: all.length && got * 2 >= all.length ? 0.9 : 1,
    tell: all.length && got === all.length ? 0.2 : 0,
  };
}

export const isBossEncounter = run => run.encounter >= ENCOUNTERS || !zonePool(run.zone).length;
export const luckOf = run => passiveMods(run.loadout).luck;

/**
 * Rolls the spots for the next encounter (one spot for a boss).
 * opts.pity = casts in this zone since a rare-or-better; at PITY_AT one spot
 * holds an uncaught rare (opts.isCaught tells which are uncaught).
 */
export function rollSpots(run, rng = Math.random, opts = {}) {
  run.target = null; run.tries = 0;
  if (run.keepSpots && run.spots) { run.keepSpots = false; return run.spots; } // restored save
  run.keepSpots = false; run.rescueUsed = false; run.bossLosses = 0;
  if (isBossEncounter(run)) {
    const boss = zoneBoss(run.zone);
    if (boss) return (run.spots = [spotFor(boss)]);
    run.spots = null; // no boss in data: the zone just ends
    return null;
  }
  const pool = zonePool(run.zone), luck = luckOf(run);
  run.spots = Array.from({ length: SPOTS }, () => spotFor(pickFish(pool, luck, rng)));
  const isCaught = opts.isCaught || (() => false);
  // Pity promises an UNCAUGHT rare-or-better; an already-caught rare spot does not count.
  if ((opts.pity || 0) >= PITY_AT && !run.spots.some(s => s.sparkle && !isCaught(s.fish.id))) {
    const pityFish = pityPick(pool, isCaught, rng);
    if (pityFish) run.spots[Math.floor(rng() * SPOTS)] = { ...spotFor(pityFish), pity: true };
  }
  return run.spots;
}

/** Uncaught 'rare' first, then any uncaught rare+, then any rare+. */
function pityPick(pool, isCaught, rng) {
  const tiers = [
    pool.filter(f => f.rarity === 'rare' && !isCaught(f.id)),
    pool.filter(f => isRarePlus(f) && !isCaught(f.id)),
    pool.filter(isRarePlus),
  ];
  const t = tiers.find(x => x.length);
  return t ? t[Math.floor(rng() * t.length)] : null;
}

function spotFor(fish) {
  return { fish, size: sizeOf(fish), sparkle: isRarePlus(fish), boss: !!fish.boss };
}

export function chooseSpot(run, i) {
  const s = run.spots && run.spots[i];
  if (!s) return null;
  run.target = s.fish;
  return s.fish;
}

/** Advances past the current zone; ends the run if the next zone has no fish. */
function nextZone(run) {
  run.zone += 1; run.encounter = 0;
  if (run.zone > ZONES.length || !zoneHasFish(run.zone)) { run.complete = true; run.over = true; }
}

/**
 * Records a catch. Returns {boss, unlocked} where unlocked is the zone id that
 * became a starting point (or 0).
 */
export function recordCatch(run, sec) {
  const fish = run.target;
  run.tries += 1;
  run.catches.push({ id: fish.id, sec, zone: run.zone, boss: !!fish.boss });
  let unlocked = 0;
  if (fish.boss) {
    run.bossesCleared.push(run.zone);
    unlocked = run.zone + 1 <= ZONES.length ? run.zone + 1 : 0;
    nextZone(run);
  } else {
    run.encounter += 1;
    if (isBossEncounter(run) && !zoneBoss(run.zone)) nextZone(run);
  }
  run.spots = null; run.target = null;
  return { boss: !!fish.boss, unlocked };
}

/**
 * Records a lost fight. `end` is F.end from fight.js. Returns
 *   'rescue'    lost with <= 20% distance left: one free "한 번 더!" per fish
 *   'bossRetry' first boss loss: free retry, gear kept
 *   'retry'     costs a spare line, same fish again
 *   'over'      no lines left, or the boss won twice
 */
export function recordFail(run, end = {}) {
  run.tries += 1; run.fails += 1;
  if (end.rescue && !run.rescueUsed) { run.rescueUsed = true; return 'rescue'; }
  if (run.target && run.target.boss) {
    run.bossLosses += 1;
    if (run.bossLosses >= 2) { run.over = true; return 'over'; }
    return 'bossRetry';
  }
  run.lines = Math.max(0, run.lines - 1);
  if (run.lines <= 0) { run.over = true; return 'over'; }
  return 'retry';
}

export function deepestReached(run) {
  return Math.min(run.complete ? run.zone - 1 : run.zone, ZONES.length);
}

const SIZE_CM = { s: 22, m: 45, l: 90, xl: 180 };
/** Size of a caught fish in cm (for the log's biggest-size record). */
export function rollSize(fish, rng = Math.random) {
  return Math.round(SIZE_CM[sizeOf(fish)] * (0.8 + 0.45 * rng()));
}
