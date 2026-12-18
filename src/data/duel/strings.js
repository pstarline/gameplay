// 룬 캐스터 v2 — Korean strings for the duel (DUEL team). Short: they appear on the 주문서 stamp and HUD.

/** Engine fizzle reasons (input reasons pass through unchanged). */
export const DUEL_FIZZLE = {
  noInk: '잉크 부족',
  ultInk: '잉크 80 필요',
  notLearned: '모르는 룬',
  recover: '숨 고르는 중',
  stunned: '몸이 굳었어요',
  generic: '불발',
};

/** Outcome labels for the cast stamp / floating text. */
export const OUTCOME_TEXT = {
  hit: '적중', parry: '패링!', block: '막음', reflect: '반사!', perfectReflect: '완벽 반사!',
  interrupt: '끊기!', perfectInterrupt: '완벽 끊기!', break: '관통!', burst: '연타!', curse: '저주',
  ult: '궁극기!', wasted: '헛방', wrong: '틀린 룬',
};

/** Intent labels (floor-1 intent icon caption). */
export const INTENT_TEXT = {
  strike: '근접 공격 → ○', heavy: '강공격 → ○', missile: '마법탄 → V', volley: '연속 마법탄 → V',
  channel: '주문 준비 → —', guard: '방어 자세 → ρ', feint: '근접 공격 → ○', curse: '먹물 뿌리기',
};

export const STATUS_NAME = {
  burn: '화상', chill: '둔화', freeze: '빙결', wet: '젖음', shock: '감전', stun: '멈칫', poison: '독',
  root: '속박', blind: '눈부심', curse: '저주', weak: '약화', vulnerable: '취약', smear: '먹물', revive: '부활',
};

export const DUEL_BANNERS = {
  duelStart: '{name}와(과)의 결투',
  duelWin: '승리!',
  floorClear: '{n}층 정복!',
  bossPhase: '{name}의 분노! ({n}단계)',
  overheat: '과열!',
  feint: '속임수!',
  twist: {
    smear: '먹물이 주문서를 가려요!',
    mirror: '거울 세계! 룬이 좌우로 뒤집혀요',
    sequence: '봉인의 순서! 보이는 순서대로 룬을 그리세요',
  },
  bossIntro: '{title} · {name}',
  revive: '불사조의 가호! 다시 일어섰어요',
  death: '쓰러졌어요…',
  victory: '탑 정복!',
};

/** Reward card labels. */
export const REWARD_TEXT = { common: '일반', rare: '희귀', epic: '영웅', rune: '새 룬', relic: '유물', heal: '회복', upgrade: '강화', bossGift: '보스 보상' };

export const DUEL_STRINGS = { FIZZLE: DUEL_FIZZLE, OUTCOME: OUTCOME_TEXT, INTENT: INTENT_TEXT, STATUS: STATUS_NAME, BANNERS: DUEL_BANNERS, REWARD: REWARD_TEXT };
