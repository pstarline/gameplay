// 룬 캐스터 — all 80 spells (design team). SPELLS[i].id = `${element}.${shape}`.
import { FIRE, ICE, WATER, WIND, EARTH } from './spells_a.js';
import { LIGHTNING, LIGHT, SHADOW, NATURE, ARCANE } from './spells_b.js';

export const SPELLS = [
  ...FIRE, ...ICE, ...WATER, ...WIND, ...EARTH,
  ...LIGHTNING, ...LIGHT, ...SHADOW, ...NATURE, ...ARCANE,
];

/** Lookup by id ('fire.tri'). */
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));
