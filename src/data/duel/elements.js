// 룬 캐스터 v2 — elements for the 1:1 duel (DUEL team). Contract: DATA.elements[el].
// rule.params are read by src/js/duel/rules.js; numbers are tuned with src/js/duel/balance.mjs.
// Colours are kept from v1 (src/data/elements.js) so robes/icons stay consistent.
import { ELEMENT_DATA as V1 } from '../elements.js';
import { FLAVOR } from '../strings.js';

const R = (id, name, desc, params) => ({ id, name, desc, params });

const RULES = {
  fire: R('heat', '열기',
    '공격할 때마다 열기 +1, 열기 1당 피해 +5%. 열기가 10이 되면 과열해 0.6초 동안 시전할 수 없고 0으로 돌아가요. 2초 쉬면 식어요.',
    { perCast: 1, dmgPer: 0.05, max: 10, selfDmg: 0, stall: 0.6, decayDelay: 2, decayPerSec: 1.5 }),
  ice: R('crystal', '결정',
    '완벽 패링이나 완벽 반사를 하면 적이 1.5초 얼어붙어요. 얼음 주문에 맞은 적은 느려져요.',
    { freeze: 1.5 }),
  water: R('soak', '젖음',
    '맞은 적은 젖어 다음 피해를 1.15배로 받아요. 3번 연속 적중하면 잉크 8을 돌려받아요.',
    { wetMul: 1.15, refundHits: 3, refundInk: 8 }),
  wind: R('tailwind', '순풍',
    '짧게(작게) 그린 룬은 잉크가 25% 덜 들어요. 방패와 반사 뒤 숨 고르기가 짧아요.',
    { shortSize: 70, costMul: 0.75, recoverMul: 0.4 }),
  earth: R('bedrock', '대지',
    '방패가 더 오래 버티고 더 많이 막아요. 대신 공격이 느리게 날아가요.',
    { wardMul: 1.35, blockCut: 0.95 }),
  lightning: R('beat', '박자',
    '0.6초마다 울리는 박자에 맞춰(±0.12초) 시전하면 연쇄 +1(최대 5), 연쇄 1당 피해 +10%. 박자를 놓치면 초기화돼요.',
    { beat: 0.6, window: 0.12, max: 5, dmgPer: 0.10 }),
  light: R('radiance', '광휘',
    '패링과 반사로 광휘가 차올라요(최대 3). 가득 차면 다음 방패가 체력 10을 회복해요.',
    { max: 3, heal: 10 }),
  shadow: R('price', '대가',
    '잉크가 모자라면 나머지를 체력으로 치러요(잉크 2.5당 체력 1). 공격이 맞으면 피해의 2%를 흡수해요.',
    { inkPerHp: 2.5, lifesteal: 0.02 }),
  nature: R('growth', '성장',
    '공격이 맞으면 독이 쌓여요(최대 5중첩). 저주 피해는 시간이 지날수록 커져요.',
    { poisonDps: 1.0, poisonDur: 5, maxStacks: 5, curseGrow: 0.25 }),
  arcane: R('echo', '메아리',
    '시전 후 3초 안에 전장을 톡 치면 마지막 룬을 다시 시전해요(잉크 1.3배).',
    { window: 3, costMul: 1.3 }),
};

export const ELEMENTS_V2 = Object.fromEntries(Object.keys(RULES).map((el) => [el, {
  id: el,
  name: V1[el].name,
  color: V1[el].colors.main,
  colors: V1[el].colors,
  style: V1[el].style,
  rule: RULES[el],
  quizBlurb: FLAVOR[el],
}]));
