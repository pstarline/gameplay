// Contract-shaped minimal DATA for headless engine tests (independent of the design team's numbers).
import { ELEMENTS, SHAPES, KIND_OF, ENEMY_IDS, BOSS_IDS } from '../../src/js/legacy-contract.js';

const STRONG = {
  fire: ['nature', 'ice'], ice: ['wind', 'nature'], water: ['fire', 'earth'], wind: ['earth', 'nature'], earth: ['lightning', 'fire'],
  lightning: ['water', 'wind'], light: ['shadow', 'arcane'], shadow: ['light', 'arcane'], nature: ['water', 'earth'], arcane: ['lightning', 'shadow'],
};
const COLORS = { fire: '#e5532d', ice: '#8ed9f5', water: '#2e6fe0', wind: '#9df2c4', earth: '#b0844a', lightning: '#ffe14a', light: '#fff4b0', shadow: '#8a4ad8', nature: '#5ccf4a', arcane: '#d05cff' };

export const ELEMENT_DATA = Object.fromEntries(ELEMENTS.map((el) => [el, {
  id: el, name: el, rule: el + '-rule', ruleDesc: '', style: '', strong: STRONG[el], weakness: '', params: {},
  colors: { main: COLORS[el], light: '#ffffff', dark: '#000000', glow: COLORS[el] },
}]));

const P = {
  bolt: { dmg: 12, speed: 240, splash: 0, homing: 0.3, count: 1 },
  slash: { dmg: 10, width: 14, maxLen: 130, linger: 0 },
  ward: { shield: 20, dur: 4, radius: 24, reflect: 0, heal: 0, thorns: 0 },
  chain: { dmg: 12, jumps: 3, range: 80, falloff: 0.85 },
  trap: { dmg: 30, radius: 28, arm: 0.4, life: 8, triggers: 1 },
  pierce: { dmg: 18, speed: 320, width: 8, range: 240, pierce: 99 },
  field: { dps: 10, radius: 36, life: 4, pull: 0, slow: 0, hps: 0 },
  ult: { dmg: 80, radius: 0, life: 1 },
};
const COST = { bolt: 14, slash: 16, ward: 20, chain: 22, trap: 20, pierce: 22, field: 28, ult: 80 };

export const SPELLS = [];
for (const el of ELEMENTS) for (const shape of SHAPES) {
  const kind = KIND_OF[shape];
  const p = Object.assign({}, P[kind]);
  if (el === 'earth' && kind === 'ward') { delete p.shield; p.barrier = true; }
  if (el === 'nature' && kind === 'trap') p.summon = { id: 'plant', hp: 30, dmg: 5, rate: 1.5, life: 6 };
  if (el === 'arcane' && kind === 'ult') p.stopTime = 2;
  if (el === 'ice' && kind === 'ult') p.freeze = 2;
  if (el === 'light' && kind === 'ult') p.heal = 0.3;
  if (el === 'water' && kind === 'field') p.hps = 0.05;
  if (el === 'wind' && kind === 'field') p.pull = 40;
  const status = el === 'fire' ? [{ id: 'burn', power: 3, dur: 2 }] : el === 'shadow' ? [{ id: 'curse', power: 1.3, dur: 3 }] : undefined;
  SPELLS.push({
    id: `${el}.${shape}`, element: el, shape, name: `${el} ${shape}`, desc: '', kind, cost: COST[kind], p,
    ...(status ? { status } : {}), perfect: kind === 'bolt' ? { splash: 20 } : undefined,
    vfx: `${el}.${kind}`, sfx: `cast.${el}`, up: [1.25, 1.5, 1.8],
  });
}

const A = {
  melee: { kind: 'melee', telegraph: 0.7, dmg: 6, cd: 1.8, range: 16 },
  shot: { kind: 'shot', telegraph: 0.8, dmg: 6, cd: 2.4, speed: 120, range: 170 },
  spread: { kind: 'spread', telegraph: 0.8, dmg: 5, cd: 3, count: 3, speed: 100, range: 150 },
  charge: { kind: 'charge', telegraph: 0.7, dmg: 8, cd: 2.6, speed: 220, range: 110 },
  slam: { kind: 'slam', telegraph: 0.9, dmg: 10, cd: 3, radius: 26, range: 120 },
  beam: { kind: 'beam', telegraph: 1.0, dmg: 10, cd: 4, width: 8, range: 260 },
  nova: { kind: 'nova', telegraph: 0.8, dmg: 8, cd: 4, radius: 40 },
};
const ROSTER = {
  slime: ['chaser', [A.melee]], skel_archer: ['shooter', [A.shot]], bat: ['dasher', [A.charge]], shroom_shaman: ['summoner', [A.spread, { kind: 'summon', telegraph: 0.9, dmg: 0, cd: 7, count: 1, summon: 'slime' }]],
  bone_knight: ['tank', [A.slam]], wisp: ['bomber', [{ kind: 'nova', telegraph: 0.9, dmg: 12, cd: 99, radius: 30 }]],
  ice_imp: ['shooter', [A.shot]], book_mimic: ['charger', [A.charge]], ink_blob: ['splitter', [A.melee, { kind: 'summon', telegraph: 0.5, dmg: 0, cd: 99, count: 2, summon: 'ink_droplet' }]],
  frost_mage: ['sniper', [A.beam]], candle_golem: ['tank', [A.slam, Object.assign({}, A.nova, { count: 8 })]], paper_swarm: ['chaser', [A.melee]],
  star_eye: ['turret', [A.spread]], storm_knight: ['charger', [A.charge, A.slam]], void_walker: ['dasher', [A.charge]],
  crystal_sentinel: ['tank', [A.beam, A.nova]], comet_bomber: ['bomber', [A.slam]], seraph_lantern: ['healer', [A.shot]],
  spiderling: ['chaser', [A.melee]], ink_droplet: ['chaser', [A.melee]], star_shard: ['bomber', [{ kind: 'nova', telegraph: 0.7, dmg: 10, cd: 99, radius: 26 }]],
};
const FLOOR_OF = (i) => (i < 6 ? 1 : i < 12 ? 2 : 3);
export const ENEMIES = Object.fromEntries(ENEMY_IDS.map((id, i) => {
  const [ai, attacks] = ROSTER[id];
  const summon = i >= 18;
  return [id, {
    id, name: id, element: ELEMENTS[i % ELEMENTS.length], hp: summon ? 12 : 20 + FLOOR_OF(i) * 8, speed: ai === 'turret' ? 0 : 40, r: 6, ai,
    attacks, sprite: 'enemy.' + id, floor: summon ? 1 : FLOOR_OF(i), cost: summon ? 0 : ai === 'tank' || ai === 'summoner' ? 3 : 1 + (i % 2),
    role: summon ? 'summon' : 'basic',
  }];
}));

const boss = (id, el, twist, params) => ({
  id, name: id, element: el, hp: 300, speed: 36, r: 16, ai: 'boss', sprite: 'boss.' + id, floor: 1, cost: 0,
  attacks: [A.shot, A.slam],
  phases: [
    { hpBelow: 1.0, attacks: [A.shot, A.slam] },
    { hpBelow: 0.6, twist, params, attacks: [A.spread, A.charge, { kind: 'summon', telegraph: 0.8, dmg: 0, cd: 8, count: 2, summon: 'spiderling' }] },
    { hpBelow: 0.3, twist, params, attacks: [A.spread, A.beam, A.nova] },
  ],
});
export const BOSSES = {
  [BOSS_IDS[0]]: boss(BOSS_IDS[0], 'nature', 'inkfog', {}),
  [BOSS_IDS[1]]: boss(BOSS_IDS[1], 'arcane', 'mirror', {}),
  [BOSS_IDS[2]]: boss(BOSS_IDS[2], 'shadow', 'sequence', { length: 3, vulnerable: 6 }),
};

export const FLOORS = [
  { id: 1, name: 'f1', theme: 'crypt', rooms: 5, budget: [4, 5, 6, 7, 8], enemies: ENEMY_IDS.slice(0, 6), boss: BOSS_IDS[0], music: 'floor1' },
  { id: 2, name: 'f2', theme: 'library', rooms: 5, budget: [6, 7, 8, 9, 10], enemies: ENEMY_IDS.slice(6, 12), boss: BOSS_IDS[1], music: 'floor2' },
  { id: 3, name: 'f3', theme: 'tower', rooms: 5, budget: [8, 9, 10, 11, 12], enemies: ENEMY_IDS.slice(12, 18), boss: BOSS_IDS[2], music: 'floor3' },
];

export const REWARDS = [
  { kind: 'shape', weight: 3 }, { kind: 'upgrade', weight: 3 }, { kind: 'sub', weight: 2, minFloor: 2 },
  { kind: 'maxHp', weight: 1, amount: 20 }, { kind: 'maxInk', weight: 1, amount: 20 }, { kind: 'heal', weight: 1, amount: 0.4 },
];

export const COMBOS = [
  { a: 'fire', b: 'wind', id: 'firestorm', name: 'firestorm', desc: '', kind: 'field', p: { dps: 12, radius: 50, life: 3 }, status: [{ id: 'burn', power: 3, dur: 3 }], vfx: 'combo.firestorm' },
  { a: 'water', b: 'lightning', id: 'thunderwave', name: 'thunderwave', desc: '', kind: 'chain', p: { dmg: 16, jumps: 5, range: 100, falloff: 1 }, vfx: 'combo.thunderwave' },
  { a: 'ice', b: 'earth', id: 'glacier', name: 'glacier', desc: '', kind: 'slash', p: { dmg: 26, width: 24, maxLen: 160 }, status: [{ id: 'stun', dur: 1 }], vfx: 'combo.glacier' },
];

export const REACTIONS = [
  { status: 'wet', element: 'lightning', id: 'electrocute', name: '감전', mul: 2, effect: { stun: 1 } },
  { status: 'oil', element: 'fire', id: 'explosion', name: '폭발', mul: 1.5, effect: { radius: 50, dmg: 20 } },
  { status: 'freeze', element: 'earth', id: 'shatter', name: '분쇄', mul: 2.5, effect: {} },
  { status: 'burn', element: 'wind', id: 'spread', name: '화염 확산', mul: 1.2, effect: { spread: true, radius: 60, consume: false } },
];

export const DATA = { ELEMENT_DATA, SPELLS, ENEMIES, BOSSES, FLOORS, REWARDS, COMBOS, REACTIONS };
