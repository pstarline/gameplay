// Turret: stationary; fires whatever attacks it has when in range.
import { tryAttack } from './common.js';
export function update(G, e) { e.speed = 0; tryAttack(G, e); }
