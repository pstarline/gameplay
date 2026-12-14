// 룬 캐스터 — element data (design team). Shape: contract.js @typedef Element.
// params are consumed by src/js/core/rules/<id>.js; keys are documented in docs/design/balance-notes.md.
// Palettes: hues spread around the wheel AND separated by lightness so the 10 robes stay
// distinguishable under deuteranopia/protanopia (light/ice/wind/lightning are light; shadow/water/earth dark).

export const ELEMENT_DATA = {
  fire: {
    id: 'fire', name: '불', rule: '열기', style: '몰아붙이기',
    ruleDesc: '시전할 때마다 열기 +1, 열기 1당 피해 +3% (최대 10). 10이 되면 과열해 최대 체력 10% 피해를 입고 초기화돼요. 2초 쉬면 초당 1씩 식어요.',
    strong: ['nature', 'ice'],
    weakness: '방어 주문이 약하고 과열을 관리해야 해요. 물 속성 적에게는 피해가 반감돼요.',
    params: { heatPerCast: 1, dmgPerHeat: 0.03, maxHeat: 10, overheatSelfDmg: 0.10, decayDelay: 2, decayPerSec: 1 },
    colors: { main: '#e5532d', light: '#ffa066', dark: '#8a1e12', glow: '#ffd08a' },
  },
  ice: {
    id: 'ice', name: '얼음', rule: '결정', style: '정밀 제어',
    ruleDesc: '완벽하게 그린 룬은 적을 1.2초 얼리고, 보통 룬은 2.5초간 40% 둔화시켜요.',
    strong: ['wind', 'nature'],
    weakness: '한 방 피해가 낮아 정확하게 그리지 못하면 밀려요. 불 속성 적에게 약해요.',
    params: { freezeDur: 1.2, chillSlow: 0.4, chillDur: 2.5 },
    colors: { main: '#8ed9f5', light: '#e3f7ff', dark: '#3b7fa6', glow: '#c8f4ff' },
  },
  water: {
    id: 'water', name: '물', rule: '젖음', style: '유연한 지원',
    ruleDesc: '맞은 적은 4초간 젖어 다음 주문 피해를 1.5배로 받아요. 3연속 적중하면 잉크 15를 돌려받아요.',
    strong: ['fire', 'earth'],
    weakness: '단발 피해가 낮아 연속으로 맞혀야 강해져요. 번개 속성 적이 까다로워요.',
    params: { wetAmp: 1.5, wetDur: 4, refundHits: 3, refundInk: 15 },
    colors: { main: '#2e6fe0', light: '#6fa8ff', dark: '#14327a', glow: '#9cc8ff' },
  },
  wind: {
    id: 'wind', name: '바람', rule: '순풍', style: '속사',
    ruleDesc: '120px보다 짧게 그린 룬은 잉크가 40% 덜 들어요. 맞은 적은 그린 방향으로 밀려나요.',
    strong: ['nature', 'shadow'],
    weakness: '한 방이 가벼워 큰 적을 잡는 데 오래 걸려요. 얼음 속성 적에게 약해요.',
    params: { shortStroke: 120, shortCostMul: 0.6, pushPx: 24 },
    colors: { main: '#a6e8d2', light: '#e6fff6', dark: '#3e8f7a', glow: '#d0fff0' },
  },
  earth: {
    id: 'earth', name: '대지', rule: '지형', style: '수비와 설치',
    ruleDesc: '주문이 닿은 자리에 바위벽이 솟아 적과 탄환을 막아요. 크게 그릴수록 오래 버텨요.',
    strong: ['lightning', 'fire'],
    weakness: '주문이 느리고 무거워 빠른 적을 놓치기 쉬워요. 물 속성 적에게 약해요.',
    params: { wallLife: 3, wallLifePerSize: 0.04, wallHp: 40, spikeDmg: 4 },
    colors: { main: '#a2703a', light: '#d6a866', dark: '#523416', glow: '#e8c890' },
  },
  lightning: {
    id: 'lightning', name: '번개', rule: '박자', style: '리듬 연계',
    ruleDesc: '0.6초마다 울리는 박자에 맞춰(±0.12초) 시전하면 연쇄 +1, 피해 +10% (최대 5중첩). 박자를 놓치면 초기화돼요.',
    strong: ['water', 'wind'],
    weakness: '박자를 놓치면 평범해져요. 대지 속성 적은 전기를 흘려버려요.',
    params: { beat: 0.6, window: 0.12, maxStacks: 5, dmgPerStack: 0.10, chainPerStack: 1 },
    colors: { main: '#f5d83a', light: '#fff6a8', dark: '#9a780c', glow: '#fffbd0' },
  },
  light: {
    id: 'light', name: '빛', rule: '광휘', style: '생존',
    ruleDesc: '맞지 않고 5번 시전하면 광휘가 가득 차요. 그 다음 결계(○)가 체력 20%를 회복하고 상태 이상을 씻어내요.',
    strong: ['shadow', 'arcane'],
    weakness: '폭발력이 부족해 오래 싸워야 해요. 빛 속성 적은 눈부심에 면역이에요.',
    params: { charges: 5, heal: 0.20, cleanse: 1 },
    colors: { main: '#fff0d6', light: '#ffffff', dark: '#c9a24a', glow: '#fffbea' },
  },
  shadow: {
    id: 'shadow', name: '그림자', rule: '대가', style: '고위험 고수익',
    ruleDesc: '잉크가 모자라면 나머지를 체력으로 치러요(잉크 4당 체력 1). 적을 처치하면 최대 체력 3%를 회복해요.',
    strong: ['light', 'arcane'],
    weakness: '방어가 약하고 체력이 곧 잉크라 무리하면 쓰러져요. 빛 속성 적에게 약해요.',
    params: { inkPerHp: 4, killHeal: 0.03 },
    colors: { main: '#5b3a8c', light: '#9a72d0', dark: '#1e1030', glow: '#b48cff' },
  },
  nature: {
    id: 'nature', name: '자연', rule: '성장', style: '느긋한 성장',
    ruleDesc: '덫과 장판은 4초가 지나면 위력이 50% 커져요. 맞은 적에게 독이 1중첩씩 쌓여요(중첩당 초당 0.8, 4초, 최대 5).',
    strong: ['water', 'earth'],
    weakness: '피해가 늦게 들어가 급할 때 약해요. 불 속성 적에게 약해요.',
    params: { growDelay: 4, growMul: 1.5, poisonPerHit: 1, poisonDps: 0.8, poisonDur: 4, poisonMaxStacks: 5 },
    colors: { main: '#4caf3a', light: '#9be06a', dark: '#1f5a1a', glow: '#c8f59a' },
  },
  arcane: {
    id: 'arcane', name: '비전', rule: '메아리', style: '변칙',
    ruleDesc: '시전 후 3초 안에 화면을 톡 치면 마지막 룬을 같은 자리에 다시 시전해요(잉크 2배).',
    strong: ['shadow', 'earth'],
    weakness: '잉크를 많이 써서 잉크 관리가 핵심이에요. 비전 속성 적은 메아리에 덜 맞아요.',
    params: { echoWindow: 3, echoCostMul: 2 },
    colors: { main: '#d04fc4', light: '#f59aeb', dark: '#6a1a66', glow: '#ffc2f7' },
  },
};
