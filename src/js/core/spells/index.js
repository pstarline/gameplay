// Spell kind registry: KIND → {cast(G, C), update?(G, zone, dt)}.
import * as bolt from './bolt.js';
import * as slash from './slash.js';
import * as ward from './ward.js';
import * as chain from './chain.js';
import * as trap from './trap.js';
import * as pierce from './pierce.js';
import * as field from './field.js';
import * as ult from './ult.js';

export const KINDS = Object.freeze({ bolt, slash, ward, chain, trap, pierce, field, ult });
/** zone.type → updater */
export const ZONE_UPDATE = Object.freeze({ slash: slash.update, trap: trap.update, field: field.update, ult: ult.update });
export { updateAlly } from './trap.js';
export { updateBarrier } from './ward.js';
