// 룬 캐스터 v2 — run rewards (DUEL team). After each won duel the engine offers `choices` picks from `pool`
// (weighted, distinct entries; `max` lets an entry fill several slots, e.g. two different relics), honouring
// `guarantee`. Choice shape (contract): { id, kind:'rune'|'relic'|'heal'|'upgrade', target?, name, desc, icon, rarity }
// Relic choices carry target = relic id (DATA.relics). Templates: {shape} {spell} {amount} {amount%}.
// Bosses: the gift (`boss[floor]`) is granted at once (state.bossGift, 'learn' for a rune), then the pick is
// 3 relics of rarity ≥ `bossRarity`.

export const SHAPE_NAMES_V2 = { flick: '불씨 튕기기', line: '가르기', circle: '수호 고리', zig: '번개 인장', vee: '거울 매듭', spear: '창 인장', spiral: '소용돌이 인장', star: '별의 인장' };

export const REWARDS_V2 = {
  choices: 3,
  pool: [
    { id: 'learn', kind: 'rune', weight: 4, rarity: 'rare', targets: ['spear', 'zig', 'spiral'], icon: 'shape',
      name: '새 룬: {shape}', desc: '{shape} 룬을 배워요. 이제 {spell}을(를) 쓸 수 있어요.' },
    { id: 'relic', kind: 'relic', weight: 5, max: 2, icon: 'relic', name: '{relic}', desc: '{relicDesc}' },
    { id: 'upgrade', kind: 'upgrade', weight: 3, rarity: 'common', amount: 0.2, icon: 'spell',
      name: '강화: {spell}', desc: '{spell}의 위력이 {amount%}% 강해져요 (최대 3단계).' },
    { id: 'maxHp', kind: 'heal', stat: 'maxHp', weight: 1.5, rarity: 'common', amount: 15, icon: 'reward',
      name: '최대 체력 +{amount}', desc: '최대 체력이 {amount} 늘고 그만큼 회복해요.' },
    { id: 'heal', kind: 'heal', weight: 2, rarity: 'common', amount: 0.3, icon: 'reward',
      name: '회복 {amount%}%', desc: '체력을 최대치의 {amount%}% 회복해요.' },
  ],
  /** Floor 1: spear is always offered after the first duel (before the first guard-heavy foe). */
  guarantee: { floor: 1, duel: 1, target: 'spear' },
  upgradeLevels: 3,
  /** Boss gifts, granted on the win: star after the floor-1 boss, a full heal after the floor-2 boss. */
  boss: {
    1: { id: 'boss1', kind: 'rune', target: 'star', icon: 'shape', rarity: 'epic', name: '궁극 룬: 별의 인장', desc: '별의 인장을 배워요. 잉크 80 이상일 때 잉크를 모두 써서 궁극기를 시전해요.' },
    2: { id: 'boss2', kind: 'heal', amount: 1, icon: 'reward', rarity: 'epic', name: '완전 회복', desc: '체력을 모두 회복해요.' },
  },
  bossRarity: 'rare',
  /** After every won duel: heal this fraction of the missing HP (catch your breath; helps most when low). */
  winHealMissing: 0.5,
  /** Heal on entering the next floor (fraction of max HP). */
  floorHeal: 0.25,
};
