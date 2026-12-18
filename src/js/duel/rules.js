// Element rules (GDD §4). One small object per element; the engine calls the hooks it needs.
// Hooks: costMul(spell,g) dmgMul(spell) onCast(spell,g,outcome) onHit(dmg,spell) onParry() onReflect(perfect)
//        onWard(spell) onHurt() update(dt) shortfall(need) → paid? ; view → state.player.rule.
// M2: earth has no gauge mechanic beyond its spell data (longer/stronger wards, slow heavy attacks).
// M2: wind "faster recovery" only shortens ward/reflect lockout; no stroke-direction push.
import { applyStatus } from './statuses.js';
import { ruleParams } from './mods.js';

const OFFENSIVE = new Set(['attack', 'burst', 'break', 'interrupt', 'ult']);

function base(G, el) {
  const def = G.data.elements && G.data.elements[el];
  const r = (def && def.rule) || { id: el, name: el, params: {} };
  return {
    id: r.id, p: G.mods ? ruleParams(G, r.params) : (r.params || {}),
    view: { name: r.name, value: 0, max: 1, label: '' },
    costMul: () => 1, dmgMul: () => 1,
    onCast() {}, onHit() {}, onParry() {}, onReflect() {}, onWard() {}, onHurt() {}, update() {},
    shortfall: () => false,
  };
}

const MAKERS = {
  fire(G, R) {
    const p = R.p; let heat = 0, idle = 0;
    R.view.max = p.max;
    R.dmgMul = (s) => (OFFENSIVE.has(s.role) ? 1 + p.dmgPer * heat : 1);
    R.onCast = (s) => {
      if (!OFFENSIVE.has(s.role)) return;
      idle = 0; heat += p.perCast;
      if (heat >= p.max) {
        heat = 0;
        if (p.selfDmg) G.hurtPlayer(p.selfDmg, 'overheat', true);
        if (p.stall) { const pl = G.state.player; pl.recover = Math.max(pl.recover, p.stall); }
        G.emit('rule', 'fire', 'overheat');
      }
    };
    R.update = (dt) => { idle += dt; if (idle > p.decayDelay) heat = Math.max(0, heat - p.decayPerSec * dt); R.view.value = heat; R.view.label = `열기 ${Math.floor(heat)}`; };
  },
  ice(G, R) {
    const p = R.p;
    R.view.max = p.freeze;
    const freeze = () => { applyStatus(G.state.enemy.statuses, 'freeze', 1, p.freeze); G.emit('status', 'freeze', 'enemy'); G.emit('rule', 'ice', 'freeze'); };
    R.onParry = freeze;
    R.onReflect = (perfect) => { if (perfect) freeze(); };
    R.update = () => {
      const f = G.state.enemy.statuses.find((s) => s.id === 'freeze');
      R.view.value = f ? f.t : 0; R.view.label = f ? '빙결' : '결정';
    };
  },
  water(G, R) {
    const p = R.p; let hits = 0;
    R.view.max = p.refundHits;
    R.onHit = () => {
      hits++;
      if (hits >= p.refundHits) { hits = 0; G.addInk(p.refundInk); G.emit('rule', 'water', 'refund'); }
    };
    R.onHurt = () => { hits = 0; };
    R.update = () => { R.view.value = hits; R.view.label = `젖음 ${hits}/${p.refundHits}`; };
  },
  wind(G, R) {
    const p = R.p; let lastShort = false;
    R.costMul = (s, g) => { lastShort = !!(g && g.size && g.size < p.shortSize); return lastShort ? p.costMul : 1; };
    R.recoverMul = (s) => (s.role === 'ward' || s.role === 'reflect' ? p.recoverMul : 1);
    R.update = () => { R.view.value = lastShort ? 1 : 0; R.view.label = lastShort ? '순풍!' : '순풍'; };
  },
  earth(G, R) {
    R.update = () => { const sh = G.state.player.shield; R.view.value = sh ? 1 : 0; R.view.label = '대지'; };
  },
  lightning(G, R) {
    const p = R.p; let stacks = 0;
    R.view.max = p.max;
    R.dmgMul = (s) => (OFFENSIVE.has(s.role) ? 1 + p.dmgPer * stacks : 1);
    R.beatPhase = () => (G.state.time % p.beat) / p.beat;
    R.onBeat = () => { const ph = G.state.time % p.beat; return Math.min(ph, p.beat - ph) <= p.window; };
    R.onCast = (s) => {
      if (R.onBeat()) { stacks = Math.min(p.max, stacks + 1); G.emit('rule', 'lightning', 'beat'); } else stacks = 0;
    };
    R.update = () => { R.view.value = stacks; R.view.label = `박자 ${stacks}`; R.view.beat = R.beatPhase(); };
  },
  light(G, R) {
    const p = R.p; let rad = 0;
    R.view.max = p.max;
    const charge = () => { rad = Math.min(p.max, rad + 1); if (rad === p.max) G.emit('rule', 'light', 'full'); };
    R.onParry = charge;
    R.onReflect = charge;
    R.onWard = () => { if (rad >= p.max) { rad = 0; G.healPlayer(p.heal); G.emit('rule', 'light', 'heal'); } };
    R.update = () => { R.view.value = rad; R.view.label = `광휘 ${rad}`; };
  },
  shadow(G, R) {
    const p = R.p; let paid = 0;
    R.shortfall = (need) => {
      const pl = G.state.player;
      const hp = Math.ceil((need - pl.ink) / p.inkPerHp);
      if (pl.hp - hp < 1) return false;
      pl.ink = 0; paid += hp;
      G.hurtPlayer(hp, 'price', true);
      G.emit('rule', 'shadow', 'price');
      return true;
    };
    R.onHit = (dmg) => { G.healPlayer(dmg * p.lifesteal); };
    R.update = () => { R.view.value = 0; R.view.label = paid ? `대가 ${paid}` : '대가'; };
  },
  nature(G, R) {
    const p = R.p;
    R.view.max = p.maxStacks;
    R.curseGrow = p.curseGrow;
    R.update = () => {
      const po = G.state.enemy.statuses.find((s) => s.id === 'poison');
      R.view.value = po ? po.stacks : 0; R.view.label = `독 ${R.view.value}`;
    };
  },
  arcane(G, R) {
    const p = R.p;
    R.view.max = p.window;
    R.echo = null; // {shape, g, t}
    R.onCast = (s, g, outcome, echoed) => { R.echo = echoed ? null : { shape: s.shape, g, t: p.window }; };
    R.update = (dt) => {
      if (R.echo) { R.echo.t -= dt; if (R.echo.t <= 0) R.echo = null; }
      R.view.value = R.echo ? R.echo.t : 0; R.view.label = R.echo ? '메아리!' : '메아리';
    };
  },
};

export function createRule(G, el) {
  const R = base(G, el);
  if (MAKERS[el]) MAKERS[el](G, R);
  return R;
}
