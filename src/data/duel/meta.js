// 룬 캐스터 v2 — ascension and tutorial data (DUEL team). Read by src/js/duel/mods.js and tutorial.js.

/**
 * DATA.ascension[n] (n = 1..5; index 0 = base game). Levels stack: ascension 3 applies levels 1, 2 and 3.
 * mods (see mods.js): foeHp (+x HP) · tell (tells × (1 − x), may go below the floor minimum) ·
 * floorHeal (+x of max HP between floors) · healMul (+x on heal rewards and relic heals) ·
 * feints (weight of floor-1 feints, normally 0) · regen (+x ink regen).
 */
export const ASCENSION = [
  { name: '기본', desc: '기본 난이도.', mods: {} },
  { name: '승천 1 · 단단한 적', desc: '모든 적의 체력 +10%.', mods: { foeHp: 0.1 } },
  { name: '승천 2 · 빠른 예고', desc: '적의 예고 동작이 10% 빨라져요.', mods: { tell: 0.1 } },
  { name: '승천 3 · 메마른 휴식', desc: '층 사이 회복 25% → 15%, 회복량 −30%.', mods: { floorHeal: -0.1, healMul: -0.3 } },
  { name: '승천 4 · 1층의 속임수', desc: '1층 적도 가짜 공격(속임수)을 써요.', mods: { feints: 1 } },
  { name: '승천 5 · 마른 잉크', desc: '잉크 회복 속도 −15%.', mods: { regen: -0.15 } },
];
export const ASCENSION_MAX = ASCENSION.length - 1;

/** Apprentice (easy) mode: opts.easy. Softer foes, slower tells, more healing and one free revive per run. */
export const EASY = { name: '견습 모드', desc: '적 체력 −20%, 예고 1.25배 느리게, 회복 증가, 쓰러져도 한 번 부활.',
  mods: { foeHp: -0.2, tell: -0.25, floorHeal: 0.15, winHeal: 6, revive: 1 } };

/**
 * DATA.tutorial: scripted first duel vs training_golem. Each step: the golem repeats `move` (null = stands
 * open) until the player answers with `expect` `count` times (default 1). `expect: null` = free exchange
 * (the golem fights normally and can be defeated). `advice` shows after a wrong answer. Text ≤ 40 chars.
 */
export const TUTORIAL = [
  { move: null, expect: 'flick', count: 2, text: '골렘이 빈틈을 보여요! 위로 휙 튕겨 공격!', advice: '주문서에 아래에서 위로 짧게 휙!' },
  { move: 'punch', expect: 'circle', text: '주먹을 들면 원을 그려 막아요. 늦게 그리면 패링!', advice: '근접 공격엔 원(○) 한 바퀴!' },
  { move: 'pebble', expect: 'vee', text: '돌을 던지면 V를 그려 되받아쳐요!', advice: '날아오는 공격엔 V 한 획!' },
  { move: 'hum', expect: 'line', text: '주문을 외우면 가로로 그어 끊어요!', advice: '주문 막대가 차면 가로로 쓱!' },
  { move: null, expect: null, text: '좋아요! 이제 자유롭게 쓰러뜨려 보세요.', advice: '예고를 보고 맞는 룬을 그려요.' },
];
