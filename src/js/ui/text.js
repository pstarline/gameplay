// Shared Korean UI strings and helpers.
export const VERSION = '2.3.0';

export const SHAPE_NAME = { flick: '불씨 튕기기', line: '가르기', circle: '수호 고리', zig: '번개 인장', vee: '거울 매듭', spear: '창 인장', spiral: '소용돌이 인장', star: '별의 인장' }; // = contract RUNE_NAME
/** One-character glyphs for chips and hints (the art icon is preferred where a canvas fits). */
export const SHAPE_GLYPH = { flick: '⇡', line: '—', circle: '○', zig: '↯', vee: 'V', spear: 'ρ', spiral: '@', star: '☆' };
export const QUALITY_NAME = { perfect: '완벽', good: '좋음', faint: '흐림', fail: '불발' };
export const MOVE_NAME = { strike: '근접 공격', heavy: '강공격', missile: '마법탄', volley: '연속 마법탄', channel: '주문 준비', guard: '방어 자세', feint: '근접 공격', curse: '먹물 뿌리기' };
/** Fallback outcome texts (DATA.strings.DUEL.OUTCOME wins when present). */
export const OUTCOME_TEXT = {
  hit: '적중', parry: '패링!', block: '막음', reflect: '반사!', perfectReflect: '완벽 반사!',
  interrupt: '끊기!', perfectInterrupt: '완벽 끊기!', break: '관통!', burst: '연타!', curse: '저주',
  ult: '궁극기!', wasted: '헛방', wrong: '틀린 룬',
};
export const TWIST_TEXT = {
  smear: '먹물이 주문서를 가려요!',
  mirror: '거울 세계! 룬이 좌우로 뒤집혀요',
  sequence: '보이는 순서대로 룬을 그리세요',
};

/** Korean particle choice by final consonant: josa('불', '이/가') → '불이'. */
export function josa(word, pair) {
  const [withB, without] = pair.split('/');
  const ch = String(word).trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  let has;
  if (code >= 0 && code <= 11171) {
    const jong = code % 28;
    has = pair === '으로/로' ? jong !== 0 && jong !== 8 : jong !== 0;
  } else has = /[013678LMNR]$/i.test(ch);
  return word + (has ? withB : without);
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  return m ? `${m}분 ${String(s % 60).padStart(2, '0')}초` : `${s}초`;
}
