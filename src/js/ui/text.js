// Shared Korean UI strings and helpers.
export const VERSION = '1.0.0';

export const SHAPE_NAME = { tri: '삼각형', line: '직선', circle: '원', zig: '지그재그', vee: 'V자', arrow: '화살표', spiral: '나선', star: '별' };
export const SHAPE_HOW = {
  tri: '세 꼭짓점을 이어 한 붓으로 닫아요',
  line: '곧게 한 번 그어요',
  circle: '한 바퀴 둥글게 닫아요',
  zig: 'Z처럼 꺾어서 그어요',
  vee: '아래로 내렸다가 위로 올려요',
  arrow: '선을 긋고 끝에서 화살촉을 그려요',
  spiral: '바깥에서 안쪽으로 돌돌 말아요',
  star: '다섯 꼭짓점 별을 한 붓으로 그려요',
};
export const KIND_NAME = { bolt: '탄', slash: '베기', ward: '보호', chain: '연쇄', trap: '덫', pierce: '관통', field: '장판', ult: '궁극기' };
export const TWIST_NAME = { inkfog: '먹물 안개', mirror: '거울 반전', sequence: '봉인 순서' };
export const TWIST_DESC = {
  inkfog: '먹물로 가려진 곳에서는 룬을 시작할 수 없어요',
  mirror: '그린 룬이 좌우로 뒤집혀요',
  sequence: '보이는 순서대로 룬을 그려야 보호막이 깨져요',
};
export const QUALITY_NAME = { perfect: '완벽', good: '좋음', faint: '흐림', fail: '불발' };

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
