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
    startedAt: Date.now(),
  };
}

export const isBossEncounter = run => run.encounter >= ENCOUNTERS || !zonePool(run.zone).length;
export const luckOf = run => passiveMods(run.loadout).luck;

/** Rolls the spots for the next encounter (one spot for a boss). */
export function rollSpots(run, rng = Math.random) {
  run.target = null; run.tries = 0;
  if (isBossEncounter(run)) {
    const boss = zoneBoss(run.zone);
    if (boss) return (run.spots = [spotFor(boss)]);
    run.spots = null; // no boss in data: the zone just ends
    return null;
  }
  const pool = zonePool(run.zone), luck = luckOf(run);
  run.spots = Array.from({ length: SPOTS }, () => spotFor(pickFish(pool, luck, rng)));
  return run.spots;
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

/** A failed fight costs a spare line. Returns true if the run is over. */
export function recordFail(run) {
  run.tries += 1; run.fails += 1;
  run.lines = Math.max(0, run.lines - 1);
  if (run.lines <= 0) run.over = true;
  return run.over;
}

export function deepestReached(run) {
  return Math.min(run.complete ? run.zone - 1 : run.zone, ZONES.length);
}
