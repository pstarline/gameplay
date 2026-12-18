// 룬 캐스터 v2 — relics (DUEL team). DATA.relics[id] = { id, name, desc, rarity, el, icon, mods }
// `mods` are read by src/js/duel/mods.js (summed over owned relics + ascension). Keys:
//   hp, ink (max, on pickup) · regen (ink regen +x) · dmg (all) · dmg_<role> (attack, ward, reflect, interrupt,
//   break, burst, curse, ult) · parry / perfect (window +s) · cut (ward cut +x) · parryHeal · reflectInk ·
//   interruptInk · winHeal (HP after each win) · floorHeal (+x of max HP between floors) · first (first hit of a
//   duel +x) · lowHp (+x damage at ≤ 35% HP) · thorns (blocked damage ×x back) · vuln (+s vulnerable) ·
//   stagger (+x stagger time) · burstHits · curseDur (+s) · combo (+x per combo step) · revive (survive a
//   killing blow once per run at 30% HP) · feintInk (ink back when a feint eats a ward) · focus (+s) ·
//   recover (−x cast recovery) · rule: { param: +delta } (element rule params, element relics only).
// Element relics (el set) are only offered to that element. Rarity: common / rare / epic.

const R = (id, name, rarity, el, desc, mods) => ({ id, name, rarity, el, icon: id, desc, mods });

const LIST = [
  // ── common ──
  R('whetstone', '룬 숫돌', 'common', null, '불씨 튕기기 피해 +15%.', { dmg_attack: 0.15 }),
  R('thick_vellum', '두꺼운 양피지', 'common', null, '최대 체력 +15.', { hp: 15 }),
  R('deep_inkwell', '깊은 잉크병', 'common', null, '최대 잉크 +15.', { ink: 15 }),
  R('hourglass', '수련의 모래시계', 'common', null, '패링 판정 +0.08초.', { parry: 0.08 }),
  R('silver_mirror', '은거울 조각', 'common', null, '완벽 반사 판정 +0.08초.', { perfect: 0.08 }),
  R('tough_thread', '질긴 실', 'common', null, '방패가 막는 피해 +10%.', { cut: 0.1 }),
  R('candle', '휴식의 향초', 'common', null, '결투에서 이길 때마다 체력 6 회복.', { winHeal: 6 }),
  R('pilgrim_bread', '순례자의 빵', 'common', null, '층을 오를 때 회복량 +15%.', { floorHeal: 0.15 }),
  R('quick_quill', '날랜 깃펜', 'common', null, '시전 뒤 숨 고르기 −25%.', { recover: 0.25 }),
  // ── rare ──
  R('hunter_mark', '사냥꾼의 표식', 'rare', null, '결투의 첫 적중 피해 2배.', { first: 1 }),
  R('bell', '끊김의 종', 'rare', null, '끊기에 성공하면 잉크 12 회복.', { interruptInk: 12 }),
  R('cracked_aegis', '깨진 방패 조각', 'rare', null, '관통 뒤 취약 시간 +1.5초.', { vuln: 1.5 }),
  R('storm_band', '천둥 손목띠', 'rare', null, '번개 인장 연타 +1회.', { burstHits: 1 }),
  R('chain_charm', '연쇄 부적', 'rare', null, '연속 성공 1당 피해 +1% 추가.', { combo: 0.01 }),
  R('sap_ring', '수액 반지', 'rare', null, '잉크 회복 속도 +15%.', { regen: 0.15 }),
  R('grail', '피의 성배', 'rare', null, '패링하면 체력 4 회복.', { parryHeal: 4 }),
  R('focus_eye', '집중의 눈', 'rare', null, '집중(느린 시간) 게이지 +1초.', { focus: 1 }),
  R('mirror_ink', '거울 잉크', 'rare', null, '반사에 성공하면 잉크 6 회복.', { reflectInk: 6 }),
  R('feint_lens', '간파의 안경', 'rare', null, '속임수에 방패를 쓰면 잉크를 돌려받아요.', { feintInk: 10 }),
  // ── epic ──
  R('phoenix', '불사조 깃털', 'epic', null, '쓰러질 때 한 번 체력 30%로 되살아나요.', { revive: 1 }),
  R('archmage_seal', '대마법사의 인장', 'epic', null, '모든 주문 피해 +15%.', { dmg: 0.15 }),
  R('time_sand', '시간의 모래', 'epic', null, '적이 휘청이는 시간 +30%.', { stagger: 0.3 }),
  R('thorn_mail', '가시 갑옷', 'epic', null, '방패로 막은 피해만큼 적에게 되돌려요.', { thorns: 1 }),
  R('last_stand', '최후의 저항', 'epic', null, '체력 35% 이하일 때 피해 +35%.', { lowHp: 0.35 }),
  // ── element relics (2 per element) ──
  R('forge_heart', '용광로 심장', 'rare', 'fire', '열기 최대치 +3 (과열이 늦게 와요).', { rule: { max: 3 } }),
  R('ember_quill', '잿불 깃펜', 'common', 'fire', '열기가 식기 전 대기 시간 +1.5초.', { rule: { decayDelay: 1.5 } }),
  R('frost_crown', '서리 왕관', 'rare', 'ice', '빙결 시간 +0.8초.', { rule: { freeze: 0.8 } }),
  R('glacier_shard', '빙하 조각', 'common', 'ice', '패링 판정 +0.12초.', { parry: 0.12 }),
  R('tide_pearl', '조수의 진주', 'rare', 'water', '2번 적중마다 잉크를 돌려받아요.', { rule: { refundHits: -1 } }),
  R('wave_cloak', '물결 망토', 'common', 'water', '반사에 성공하면 잉크 6 회복.', { reflectInk: 6 }),
  R('feather_fan', '깃털 부채', 'rare', 'wind', '순풍 잉크 할인 25% → 40%, 더 크게 그려도 인정.', { rule: { costMul: -0.15, shortSize: 15 } }),
  R('gale_boots', '회오리 장화', 'common', 'wind', '시전 뒤 숨 고르기 −30%.', { recover: 0.3 }),
  R('earth_pulse', '대지의 맥박', 'rare', 'earth', '패링하면 체력 5 회복.', { parryHeal: 5 }),
  R('granite_spikes', '화강암 가시', 'common', 'earth', '방패로 막은 피해의 절반을 되돌려요.', { thorns: 0.5 }),
  R('metronome', '폭풍 메트로놈', 'rare', 'lightning', '박자 판정 ±0.12초 → ±0.17초.', { rule: { window: 0.05 } }),
  R('lightning_rod', '피뢰침', 'common', 'lightning', '끊기에 성공하면 잉크 10 회복.', { interruptInk: 10 }),
  R('sun_lamp', '성광 등잔', 'rare', 'light', '광휘가 2만 모여도 가득 차요.', { rule: { max: -1 } }),
  R('halo_ring', '후광 고리', 'common', 'light', '광휘 회복량 +8.', { rule: { heal: 8 } }),
  R('blood_pact', '피의 계약서', 'rare', 'shadow', '흡수 +5%, 대가는 잉크 4.5당 체력 1.', { rule: { lifesteal: 0.05, inkPerHp: 2 } }),
  R('shadow_fang', '그림자 송곳니', 'common', 'shadow', '체력 35% 이하일 때 피해 +30%.', { lowHp: 0.3 }),
  R('elder_seed', '고목의 씨앗', 'rare', 'nature', '독 최대 중첩 +2, 저주가 더 빨리 자라요.', { rule: { maxStacks: 2, curseGrow: 0.1 } }),
  R('vine_band', '덩굴 손목띠', 'common', 'nature', '저주 지속 +3초.', { curseDur: 3 }),
  R('echo_crystal', '메아리 수정', 'rare', 'arcane', '메아리 잉크 1.3배 → 1배, 대기 +1초.', { rule: { costMul: -0.3, window: 1 } }),
  R('star_inkwell', '별빛 잉크병', 'common', 'arcane', '최대 잉크 +20.', { ink: 20 }),
];

export const RELICS = Object.fromEntries(LIST.map((r) => [r.id, r]));
export const RARITY_WEIGHT = { common: 60, rare: 30, epic: 10 };
export const RARITY_NAME = { common: '일반', rare: '희귀', epic: '영웅' };
