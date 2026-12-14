// Boss: phases by hpBelow (fraction of max HP), each may swap the attack list and start a twist.
// Attacks rotate in order; movement keeps a 60–110 px band. Phase change: brief invulnerability + juice.
import { kite, beginAttack } from './common.js';
import { hitStop, shake, burst, edgeFlash } from '../juice.js';
import { setTwist } from '../twists.js';

function phaseActive(ph, frac) { return ph.hpBelow >= 1 || frac < ph.hpBelow; }

export function checkPhase(G, e) {
  const phases = e.def.phases || [];
  const frac = e.hp / e.maxHp;
  while (e.phaseIdx < phases.length && phaseActive(phases[e.phaseIdx], frac)) {
    const ph = phases[e.phaseIdx];
    e.phaseIdx++;
    if (ph.attacks && ph.attacks.length) { e.attacks = ph.attacks; e.cds = ph.attacks.map(() => 0.8); e.rot = 0; }
    e.tele = null; e.dash = null;
    e.invulnT = ph.hpBelow >= 1 ? 0 : 1.0;
    if (ph.twist) setTwist(G, ph.twist, ph.params || {});
    if (ph.hpBelow < 1) {
      e.phaseNo++;
      hitStop(G, 0.1); shake(G, 5); edgeFlash(G, 0.3, '#ffffff');
      burst(G, e.x, e.y - e.r, 40, '#ffffff', 120, 0.6, 2, 0);
    }
    G.emit('bossPhase', e.phaseNo, ph.twist || null);
  }
}

export function update(G, e, dt) {
  checkPhase(G, e);
  if (e.invulnT > 0) { e.invulnT -= dt; return; }
  kite(G, e, dt, 60, 110);
  if (e.atkGap > 0) return;
  const n = e.attacks.length;
  for (let k = 0; k < n; k++) {
    const i = (e.rot + k) % n;
    if (e.cds[i] > 0) continue;
    beginAttack(G, e, i);
    e.rot = (i + 1) % n;
    return;
  }
}
