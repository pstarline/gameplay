// 룬 캐스터 — personality test (design team). Contract: QUESTIONS [{q, answers:[{text, el:[e1,e2], reason}]×5}×8].
// Design rule: every question's 5 answers cover all 10 elements exactly once, so each element appears
// exactly 8 times in total (asserted by tests/data/validate.mjs). Playstyle cues per element:
//   fire 몰아붙임 · ice 정밀/침착 · water 유연/지원 · wind 속도/자유 · earth 수비/준비 · lightning 박자/순발력
//   light 보호/생존 · shadow 위험 감수 · nature 인내/성장 · arcane 꾀/변칙
import { ELEMENTS } from '../js/legacy-contract.js';

const a = (text, e1, e2, reason) => ({ text, el: [e1, e2], reason });

export const QUESTIONS = [
  { id: 'door', q: '던전 깊은 곳, 굳게 잠긴 문 앞에 섰어요. 당신은?', answers: [
    a('생각할 것 없이 단숨에 문을 부숴 버린다.', 'fire', 'lightning', '문을 부수고 들어가는 당신'),
    a('자물쇠의 구조를 차분히 살펴 정확하게 연다.', 'ice', 'arcane', '자물쇠의 원리부터 꿰뚫어 보는 당신'),
    a('동료들과 머리를 맞대고 가장 안전한 방법을 찾는다.', 'water', 'light', '함께 길을 찾는 당신'),
    a('환기구나 벽 틈으로 몰래 빠져나갈 길을 찾는다.', 'wind', 'shadow', '남들이 못 본 틈으로 빠져나가는 당신'),
    a('서두르지 않는다. 주변을 단단히 살피며 때를 기다린다.', 'earth', 'nature', '서두르지 않고 때를 기다리는 당신'),
  ] },
  { id: 'ally', q: '동료가 괴물 무리에게 둘러싸였어요!', answers: [
    a('괴물을 끌어모을 덫을 놓고 한꺼번에 처리한다.', 'arcane', 'nature', '덫으로 판을 뒤집는 당신'),
    a('괴물 한가운데로 뛰어들어 휘젓는다.', 'fire', 'wind', '망설임 없이 뛰어드는 당신'),
    a('동료 앞을 가로막고 서서 끝까지 지킨다.', 'light', 'earth', '앞을 막아서서 지켜 주는 당신'),
    a('괴물의 발을 묶고, 그 틈에 동료를 빼낸다.', 'ice', 'water', '흐름을 끊고 동료를 구해 내는 당신'),
    a('위험해도 내가 미끼가 되어 괴물을 끌어낸다.', 'shadow', 'lightning', '스스로 미끼가 되는 당신'),
  ] },
  { id: 'book', q: '처음 보는 마법서를 손에 넣었어요. 어떻게 익힐까요?', answers: [
    a('첫 장부터 한 글자씩, 시간이 걸려도 꼼꼼하게.', 'ice', 'nature', '한 글자씩 꼼꼼히 익히는 당신'),
    a('리듬을 붙여 노래처럼 흥얼거리며 외운다.', 'lightning', 'wind', '노래처럼 흥얼거리며 익히는 당신'),
    a('일단 아무 주문이나 외워 본다. 터지면 그때 배우지!', 'fire', 'shadow', '일단 부딪쳐 보는 당신'),
    a('기초부터 차근차근, 남에게도 가르쳐 줄 수 있게 정리한다.', 'earth', 'light', '기초를 단단히 다지는 당신'),
    a('규칙의 빈틈을 찾아 내 방식대로 비틀어 쓴다.', 'arcane', 'water', '규칙을 내 식으로 바꾸는 당신'),
  ] },
  { id: 'chest', q: '수상한 보물상자. 함정 냄새가 나요.', answers: [
    a('함정이 작동하는 박자를 지켜보다가 그 틈에 연다.', 'lightning', 'nature', '틈이 열리는 순간을 기다리는 당신'),
    a('함정이 있으면 상자째로 부숴 버리면 된다.', 'fire', 'earth', '힘으로 정면 돌파하는 당신'),
    a('함정을 하나하나 찾아 조심스럽게 해제한다.', 'ice', 'light', '조심스럽고 신중한 당신'),
    a('가볍게 툭 열고 재빨리 몸을 뺀다.', 'water', 'wind', '가볍게 치고 빠지는 당신'),
    a('함정을 역이용할 방법부터 떠올린다. 위험할수록 재밌다.', 'shadow', 'arcane', '위험마저 즐기는 당신'),
  ] },
  { id: 'holiday', q: '모험이 없는 하루, 무엇을 할까요?', answers: [
    a('친구들을 모아 시끌벅적하게 논다.', 'fire', 'light', '사람들 사이에서 빛나는 당신'),
    a('혼자 조용히 퍼즐을 풀거나 기록을 갱신한다.', 'ice', 'shadow', '혼자 깊이 파고드는 당신'),
    a('아무 계획 없이 처음 가 보는 곳으로 훌쩍 떠난다.', 'wind', 'arcane', '발길 닿는 대로 떠나는 당신'),
    a('늘 하던 운동 루틴을 리듬 타며 해낸다.', 'earth', 'lightning', '꾸준한 리듬을 지키는 당신'),
    a('화분에 물을 주고, 흐르는 대로 느긋하게 보낸다.', 'nature', 'water', '느긋하게 흐름을 타는 당신'),
  ] },
  { id: 'foe', q: '강한 적과 마주쳤어요. 당신의 싸움 방식은?', answers: [
    a('맞지 않는 게 최고의 공격. 계속 움직이며 깎아낸다.', 'wind', 'light', '맞지 않고 끝까지 버티는 당신'),
    a('약점을 찾아 정확한 순간에 정확하게 찌른다.', 'ice', 'lightning', '정확한 순간을 노리는 당신'),
    a('가장 센 한 방을 준비해서 한 번에 터뜨린다.', 'fire', 'arcane', '한 방에 모든 걸 거는 당신'),
    a('독처럼 천천히, 상대가 무너질 때까지 갉아먹는다.', 'shadow', 'nature', '은근히 갉아먹는 당신'),
    a('단단히 버티며 상대의 흐름이 바뀌길 기다린다.', 'earth', 'water', '버티며 흐름을 읽는 당신'),
  ] },
  { id: 'role', q: '모험가 파티에서 당신의 자리는?', answers: [
    a('누구보다 먼저 달려나가는 돌격대장.', 'fire', 'wind', '누구보다 먼저 달려나가는 당신'),
    a('모두를 챙기고 다친 곳을 돌보는 치유사.', 'light', 'nature', '모두를 돌보는 당신'),
    a('연계를 짜고 판을 읽는 작전 참모.', 'arcane', 'lightning', '판을 읽고 연계를 짜는 당신'),
    a('맨 앞에서 공격을 받아내는 든든한 방패.', 'earth', 'ice', '든든한 방패가 되는 당신'),
    a('궂은일도 마다 않는 그림자 속 해결사.', 'water', 'shadow', '어떤 일이든 해내는 당신'),
  ] },
  { id: 'scene', q: '가장 마음이 끌리는 풍경은?', answers: [
    a('천둥이 우르르 울리는 한밤의 바다.', 'lightning', 'water', '천둥 치는 바다에 끌리는 당신'),
    a('별이 쏟아지는 고요한 탑 꼭대기.', 'arcane', 'light', '별빛 아래 꿈꾸는 당신'),
    a('눈 덮인 산장 안, 타닥거리는 벽난로.', 'fire', 'ice', '뜨거움과 차가움을 모두 품은 당신'),
    a('달빛만 스며드는 깊은 숲 속.', 'shadow', 'nature', '깊은 숲의 고요를 사랑하는 당신'),
    a('끝없이 바람이 부는 바위산 꼭대기.', 'wind', 'earth', '바람 부는 산 정상에 선 당신'),
  ] },
];

/** One line per element for the tie-break question. */
const TIE = {
  fire: ['먼저 치고 들어가서 끝까지 몰아붙인다.', '끝까지 몰아붙이는 당신'],
  ice: ['한 번을 그려도 완벽하게 그린다.', '완벽을 추구하는 당신'],
  water: ['상황에 맞춰 무엇이든 해낸다.', '어떤 상황에도 스며드는 당신'],
  wind: ['누구보다 빠르게, 가볍게 움직인다.', '바람처럼 가벼운 당신'],
  earth: ['미리 준비해 두고 단단히 버틴다.', '단단히 준비하는 당신'],
  lightning: ['리듬을 타며 연속으로 몰아친다.', '리듬을 타는 당신'],
  light: ['다치지 않고 끝까지 살아남는다.', '끝까지 살아남는 당신'],
  shadow: ['위험할수록 더 크게 건다.', '위험을 즐기는 당신'],
  nature: ['천천히, 하지만 확실하게 자라난다.', '천천히 자라나는 당신'],
  arcane: ['아무도 생각 못 한 꾀로 판을 뒤집는다.', '판을 뒤집는 당신'],
};

/** Tie-break question between two elements: 2 answers, each pointing to one element. */
export function tieBreak(e1, e2) {
  const mk = (e) => ({ text: TIE[e][0], el: [e], reason: TIE[e][1] });
  return { id: 'tie', q: '마지막 질문! 둘 중 더 마음이 가는 쪽은?', answers: [mk(e1), mk(e2)] };
}

/**
 * Score the test.
 * @param {number[]} picks  answer index (0..4) per question, in QUESTIONS order
 * @param {string} [tbEl]   element chosen in the tie-break question (answers[i].el[0])
 * @returns {{scores:Object<string,number>, ranking:{el:string,score:number}[], ranked:string[],
 *   top:string, runnerUp:string, tie:boolean, tied:string[]|null, reasons:string[]}}
 */
export function scoreQuiz(picks, tbEl) {
  const scores = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  const chosen = [];
  QUESTIONS.forEach((qq, i) => {
    const ans = qq.answers[picks[i]];
    if (!ans) return;
    chosen.push(ans);
    for (const e of ans.el) scores[e] += 1;
  });
  const order = (x, y) => (scores[y] - scores[x]) || (ELEMENTS.indexOf(x) - ELEMENTS.indexOf(y));
  let ranked = ELEMENTS.slice().sort(order);
  let tied = scores[ranked[0]] === scores[ranked[1]] ? [ranked[0], ranked[1]] : null;
  if (tied && tbEl && tied.includes(tbEl)) {
    const other = tied[0] === tbEl ? tied[1] : tied[0];
    ranked = [tbEl, other, ...ranked.filter((e) => e !== tbEl && e !== other)];
    tied = null;
  }
  const top = ranked[0];
  const reasons = chosen.filter((x) => x.el.includes(top)).map((x) => x.reason);
  if (tbEl === top) reasons.push(TIE[top][1]);
  return {
    scores, ranking: ranked.map((el) => ({ el, score: scores[el] })), ranked,
    top, runnerUp: ranked[1], tie: !!tied, tied, reasons,
  };
}
