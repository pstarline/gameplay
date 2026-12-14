// 룬 캐스터 — elemental reactions (design team). Contract: REACTIONS [{status, element, id, name, mul, effect}].
// Trigger: a hit of `element` on a target that carries `status`. mul multiplies that hit's damage.
// effect keys (engine): consume (default true: remove the status), stun (s), freeze (s),
//   status [{id, power, dur}] applied to the target, radius + dmg (AoE burst around the target),
//   spread (copy the triggering status to enemies within radius || 40), ink (refund to the player).
// VFX key: 'reaction.<id>'. Every status here is applied by some spell, rule or combo (validated).

const R = (status, element, id, name, mul, effect, desc) => ({ status, element, id, name, mul, effect, desc });

export const REACTIONS = [
  R('wet', 'lightning', 'electrocute', '감전', 2.0, { stun: 1.0, radius: 50, dmg: 8 },
    '젖은 적에게 번개: 피해 2배, 1초 기절, 주변 50px에 8 피해.'),
  R('oil', 'fire', 'explosion', '폭발', 1.5, { radius: 56, dmg: 30 },
    '기름 묻은 적에게 불: 피해 1.5배, 반경 56px에 30 폭발 피해.'),
  R('freeze', 'earth', 'shatter', '분쇄', 2.5, {},
    '얼어붙은 적에게 대지: 얼음째 부숴 피해 2.5배.'),
  R('burn', 'wind', 'firestorm', '화염 확산', 1.2, { spread: true, radius: 60, consume: false },
    '불타는 적에게 바람: 화상이 주변 60px의 적에게 옮겨 붙어요.'),
  R('poison', 'fire', 'miasma', '독기 폭발', 1.5, { radius: 48, dmg: 16 },
    '중독된 적에게 불: 독기가 터져 반경 48px에 16 피해.'),
  R('wet', 'ice', 'flashfreeze', '즉시 빙결', 1.2, { freeze: 1.5 },
    '젖은 적에게 얼음: 즉시 1.5초 빙결.'),
  R('curse', 'light', 'purge', '정화 폭발', 1.8, { radius: 50, dmg: 20 },
    '저주받은 적에게 빛: 저주가 터지며 피해 1.8배, 반경 50px에 20 피해.'),
  R('chill', 'lightning', 'superconduct', '초전도', 1.6, { stun: 0.6 },
    '둔화된 적에게 번개: 피해 1.6배, 0.6초 기절.'),
  R('root', 'fire', 'wildfire', '덩굴 화염', 1.4, { status: [{ id: 'burn', power: 4, dur: 4 }] },
    '덩굴에 묶인 적에게 불: 덩굴째 타올라 4초간 초당 4 화상.'),
  R('wet', 'earth', 'mud', '진흙', 1.0, { status: [{ id: 'chill', power: 0.6, dur: 4 }, { id: 'root', dur: 0.8 }] },
    '젖은 적에게 대지: 진흙에 빠져 0.8초 속박, 4초간 60% 둔화.'),
  R('poison', 'wind', 'toxicgale', '독풍', 1.1, { spread: true, radius: 60, consume: false },
    '중독된 적에게 바람: 독이 주변 60px의 적에게 퍼져요.'),
  R('burn', 'ice', 'steam', '수증기 폭발', 1.3, { radius: 40, dmg: 10, status: [{ id: 'blind', power: 0.4, dur: 2 }] },
    '불타는 적에게 얼음: 수증기가 터져 반경 40px에 10 피해와 눈부심.'),
  R('freeze', 'fire', 'thermal', '열충격', 2.0, {},
    '얼어붙은 적에게 불: 급격한 온도 차로 피해 2배.'),
  R('blind', 'shadow', 'terror', '공포', 1.5, { status: [{ id: 'root', dur: 1.2 }] },
    '눈이 먼 적에게 그림자: 공포에 질려 1.2초 굳고 피해 1.5배.'),
  R('wet', 'nature', 'bloom', '개화', 1.2, { status: [{ id: 'root', dur: 1.5 }, { id: 'poison', power: 0.8, dur: 4 }] },
    '젖은 적에게 자연: 물을 머금은 덩굴이 자라 1.5초 속박과 독.'),
  R('curse', 'arcane', 'unravel', '저주 해체', 1.6, { ink: 8 },
    '저주받은 적에게 비전: 저주를 풀어 피해 1.6배, 잉크 8 회수.'),
  R('shock', 'water', 'conduct', '전도', 1.5, { spread: true, radius: 50 },
    '감전된 적에게 물: 전기가 물을 타고 주변 50px로 번져요.'),
];
