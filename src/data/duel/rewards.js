// 룬 캐스터 v2 — run rewards (DUEL team). After each won duel the engine offers `choices` picks from
// `pool` (distinct kinds, weights), honouring `guarantee`. Choice shape (contract):
//   { id, kind:'rune'|'relic'|'heal'|'upgrade', name, desc, icon, target?, amount? }
// Templates: {shape} = SHAPE_NAMES[target], {spell} = spell name, {amount} / {amount%}.
// M2: element relics are placeholders (one generic relic: rule power +).

export const SHAPE_NAMES_V2 = { flick: '불씨 튕기기', line: '가르기', circle: '수호 고리', zig: '번개 인장', vee: '거울 매듭', spear: '창 인장', spiral: '소용돌이 인장', star: '별의 인장' };

export const REWARDS_V2 = {
  choices: 3,
  pool: [
    { id: 'learn', kind: 'rune', weight: 4, targets: ['spear', 'zig', 'spiral'], icon: 'shape',
      name: '새 룬: {shape}', desc: '{shape} 룬을 배워요. 이제 {spell}을(를) 쓸 수 있어요.' },
    { id: 'upgrade', kind: 'upgrade', weight: 4, amount: 0.2, icon: 'spell',
      name: '강화: {spell}', desc: '{spell}의 위력이 {amount%}% 강해져요 (최대 3단계).' },
    { id: 'maxHp', kind: 'heal', stat: 'maxHp', weight: 2, amount: 15, icon: 'reward',
      name: '최대 체력 +{amount}', desc: '최대 체력이 {amount} 늘고 그만큼 회복해요.' },
    { id: 'maxInk', kind: 'relic', stat: 'maxInk', weight: 2, amount: 15, icon: 'reward',
      name: '최대 잉크 +{amount}', desc: '최대 잉크가 {amount} 늘어요. 궁극기를 더 자주 쓸 수 있어요.' },
    { id: 'heal', kind: 'heal', weight: 2, amount: 0.3, icon: 'reward',
      name: '회복 {amount%}%', desc: '체력을 최대치의 {amount%}% 회복해요.' },
    { id: 'relic', kind: 'relic', stat: 'rule', weight: 1, amount: 0.15, icon: 'element',
      name: '속성 유물', desc: '내 속성 주문의 피해가 {amount%}% 늘어나요.' },
  ],
  /** Floor 1: spear is always offered after the first duel (before the first guard-heavy foe). */
  guarantee: { floor: 1, duel: 1, target: 'spear' },
  upgradeLevels: 3,
  /** Boss rewards replace the pick: star after the floor-1 boss. */
  boss: {
    1: { id: 'boss1', kind: 'rune', target: 'star', icon: 'shape', name: '궁극 룬: 별', desc: '별(☆) 룬을 배워요. 잉크 80 이상일 때 잉크를 모두 써서 궁극기를 시전해요.' },
    2: { id: 'boss2', kind: 'heal', amount: 1, icon: 'reward', name: '완전 회복', desc: '체력을 모두 회복해요.' },
  },
  /** Heal on entering the next floor. */
  floorHeal: 0.25,
};
