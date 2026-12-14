// 룬 캐스터 — chest / rest / boss rewards (design team).
// Engine picks `choices` entries from `pool` by weight, honouring minFloor/maxFloor/maxTaken and
// `rules`, then expands each into a contract Reward choice
//   {id, kind, target?, title, desc, icon:{kind,id}}
// using the templates below ({shape} = SHAPE_NAMES[target], {spell} = spell name,
// {element} = ELEMENT_DATA[target].name, {amount} / {amount%} = amount).

export const SHAPE_NAMES = { tri: '삼각형', line: '직선', circle: '원', zig: '지그재그', vee: 'V자', arrow: '화살표', spiral: '나선', star: '별' };

export const REWARDS = {
  choices: 3,
  pool: [
    { id: 'learn', kind: 'shape', weight: 4, targets: ['zig', 'vee', 'arrow', 'spiral'], minFloor: 1,
      title: '새 룬: {shape}', desc: '{shape} 룬을 배워요. 이제 {spell}을(를) 쓸 수 있어요.', icon: 'shape' },
    { id: 'upgrade', kind: 'upgrade', weight: 5, amount: 1, minFloor: 1,
      title: '강화: {spell}', desc: '{spell}의 위력이 강해져요 (단계 +1, 최대 3단계).', icon: 'spell' },
    { id: 'sub', kind: 'sub', weight: 4, minFloor: 2, maxTaken: 1,
      title: '보조 속성: {element}', desc: '{element} 속성을 보조로 얻어요. 주 속성 룬 다음 1초 안에 가까이 그리면 합체 주문이 나가요.', icon: 'element' },
    { id: 'maxHp', kind: 'maxHp', weight: 2, amount: 15, minFloor: 1,
      title: '최대 체력 +{amount}', desc: '최대 체력이 {amount} 늘고 그만큼 회복해요.', icon: 'reward' },
    { id: 'maxInk', kind: 'maxInk', weight: 2, amount: 15, minFloor: 1,
      title: '최대 잉크 +{amount}', desc: '최대 잉크가 {amount} 늘어요. 큰 룬과 궁극기를 더 자주.', icon: 'reward' },
    { id: 'heal', kind: 'heal', weight: 2, amount: 0.35, minFloor: 1,
      title: '회복 {amount%}%', desc: '체력을 최대치의 {amount%}% 회복해요.', icon: 'reward' },
  ],
  rules: {
    distinctKinds: true,          // 3 choices never share a kind (except two different shapes when only shapes remain)
    upgradeOnlyKnown: true,       // upgrade targets: known shapes of the main element, level < 3
    upgradeLevels: 3,
    shapeGuarantee: { floor: 1, rooms: [1, 3] }, // chest after rooms 1 and 3 of floor 1 always offers a new shape (if any left)
    subGuarantee: { floor: 2, room: 1 },          // first chest of floor 2 always offers a sub element
    subOffer: 3,                  // a 'sub' choice opens a pick of 3 elements (never the main one)
    healIfBelow: 0.4,             // heal weight ×3 when HP < 40 %
  },
  /** Rest room (after combat room `FLOORS[i].rest`): pick one. */
  rest: [
    { id: 'rest.heal', kind: 'heal', amount: 0.5, title: '휴식', desc: '모닥불 곁에서 체력을 50% 회복해요.', icon: 'reward' },
    { id: 'rest.upgrade', kind: 'upgrade', amount: 1, title: '명상', desc: '주문 하나를 골라 1단계 강화해요.', icon: 'spell' },
  ],
  /** After each floor boss. */
  boss: [
    { floor: 1, kind: 'shape', target: 'star', title: '궁극 룬: 별', desc: '별(☆) 룬을 배워요. 잉크 80% 이상일 때 잉크를 모두 써서 궁극기를 시전해요.', icon: 'shape' },
    { floor: 2, kind: 'heal', amount: 1, title: '완전 회복', desc: '체력을 모두 회복해요.', icon: 'reward' },
    { floor: 3, kind: 'heal', amount: 1, title: '승리', desc: '탑을 정복했어요!', icon: 'reward' },
  ],
  /** Healing between floors (on entering the next floor). */
  floorHeal: 0.3,
};
