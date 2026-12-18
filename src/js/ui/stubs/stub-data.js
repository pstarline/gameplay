// STUB — stands in for src/data (duel team) only when the real module fails to import (or ?stub=data).
// v2 shape from src/js/contract.js: elements, spells[el][shape], foes, quiz, strings. Copy is placeholder.
import { ELEMENTS, SHAPES, ROLE_OF, START_SHAPES } from '../../contract.js';
import { relics, achievements, ascension, tutorial, stubFoes } from './stub-data-m2.js';

const EL = {
  fire: ['불', '#e5532d', '열기', '공격할수록 열기가 쌓여 피해가 커져요. 너무 쌓이면 과열돼요.', '몰아붙이기'],
  ice: ['얼음', '#8ed9f5', '결정', '완벽한 패링과 반사가 적을 1.5초 얼려요.', '정밀 제어'],
  water: ['물', '#2e6fe0', '젖음', '맞은 적이 젖어 다음 공격이 1.5배. 3연속 적중하면 잉크를 돌려받아요.', '유연한 흐름'],
  wind: ['바람', '#7fe0a8', '순풍', '짧은 획일수록 잉크가 덜 들고, 방패와 반사가 빨리 회복돼요.', '속도와 자유'],
  earth: ['대지', '#a07a44', '대지', '방패가 더 오래 버티고 더 많이 막아요. 공격은 조금 느려요.', '단단한 수비'],
  lightning: ['번개', '#f4e04a', '박자', '박자에 맞춰 시전하면 연쇄 피해가 붙어요.', '박자와 순발력'],
  light: ['빛', '#fff2b0', '광휘', '패링과 반사가 광휘를 모아 체력을 회복해요.', '보호와 생존'],
  shadow: ['그림자', '#7a4fb8', '대가', '잉크가 없으면 체력으로 치르고, 적중하면 체력을 훔쳐요.', '위험 감수'],
  nature: ['자연', '#5fb83a', '성장', '저주 피해가 시간이 지날수록 커져요.', '인내와 성장'],
  arcane: ['비전', '#c46cf0', '메아리', '주문서를 톡 치면 방금 룬을 잉크 2배로 다시 써요.', '꾀와 변칙'],
};
const SPELL_NAMES = {
  fire: '화염탄,불꽃 베기,화염 방패,연속 화염,불꽃 거울,불화살,불씨 저주,태양 폭발',
  ice: '얼음 창,서리 베기,얼음 방패,우박,얼음 거울,빙결 화살,서리 저주,절대 영도',
  water: '물대포,물살 베기,물의 장막,물보라,물 거울,물줄기 창,늪의 저주,해일',
  wind: '바람 칼날,돌풍 베기,바람 방패,회오리,바람 거울,질풍 화살,바람의 저주,폭풍',
  earth: '바위 탄,대지 가르기,바위 방패,낙석,수정 거울,바위 창,흙의 저주,대지진',
  lightning: '번개탄,번개 베기,전기 장막,연쇄 번개,번개 거울,뇌격 창,감전 저주,천둥',
  light: '빛의 화살,빛 베기,빛의 방패,빛줄기,빛의 거울,섬광 창,빛의 낙인,심판',
  shadow: '그림자탄,그림자 베기,어둠의 장막,그림자 난무,어둠 거울,그림자 창,어둠의 저주,일식',
  nature: '가시탄,덩굴 베기,나무 방패,가시 소나기,잎사귀 거울,가시 창,독초 저주,세계수',
  arcane: '마력탄,마력 베기,마력 방패,마력 난사,마력 거울,마력 창,비전 저주,별의 폭발',
};
const ROLE_DESC = {
  attack: '적에게 마법탄을 날려요. 적이 빈틈을 보일 때 쓰세요.',
  interrupt: '주문을 준비하는 적을 끊어요. 늦게 끊을수록 더 오래 멈춰요.',
  ward: '0.8초 동안 눈앞에 방패를 세워요. 맞기 직전에 세우면 패링!',
  burst: '경직된 적에게 연속 공격을 퍼부어요.',
  reflect: '0.5초 동안 날아오는 마법탄을 되돌려 보내요.',
  break: '방어 자세를 꿰뚫어 적을 취약하게 만들어요.',
  curse: '오래 그리는 대신 지속 피해와 약화를 걸어요.',
  ult: '잉크를 모두 써서 큰 피해를 줘요 (잉크 80 이상).',
};
const INK = { attack: 12, interrupt: 10, ward: 14, burst: 18, reflect: 14, break: 16, curse: 20, ult: 80 };

const mix = (h, k) => { const n = parseInt(h.slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };

export const elements = Object.fromEntries(ELEMENTS.map((id) => {
  const [name, color, rule, desc, style] = EL[id];
  return [id, { id, name, color, colors: { main: color, light: mix(color, 0.5), dark: mix(color, -0.55), glow: mix(color, 0.75) },
    rule: { id, name: rule, desc }, style, quizBlurb: `${style}을(를) 즐기는 당신에게 어울려요.` }];
}));

export const spells = Object.fromEntries(ELEMENTS.map((el) => {
  const names = SPELL_NAMES[el].split(',');
  return [el, Object.fromEntries(SHAPES.map((shape, i) => {
    const role = ROLE_OF[shape];
    return [shape, { id: `${el}.${shape}`, el, shape, role, name: names[i], desc: ROLE_DESC[role], ink: INK[role], power: 10, params: {} }];
  }))];
}));

export const foes = {
  grave_knight: { id: 'grave_knight', name: '묘지 기사', floor: 1, boss: false, hp: 160, moves: [
    { id: 'slash', kind: 'strike', name: '내려베기', tell: 1.1, dmg: 12 },
    { id: 'bolt', kind: 'missile', name: '영혼탄', tell: 1.0, dmg: 10 },
    { id: 'rite', kind: 'channel', name: '어둠의 의식', tell: 0.9, channel: 2.4, dmg: 24 },
    { id: 'shield', kind: 'guard', name: '방패 세우기', tell: 0.9, dmg: 0 },
  ], pattern: {} },
};

// Personality test: 8 questions × 5 answers; each question's answers cover all 10 elements once.
const QTEXT = [
  ['던전 입구에서 낯선 문을 발견했어요. 당신은?', ['일단 힘껏 걷어차 본다', '문틈으로 조용히 살펴본다', '동료들이 올 때까지 기다린다', '문에 새겨진 무늬를 해독한다', '돌아서 다른 길을 찾는다']],
  ['친구가 내 계획에 반대할 때 나는?', ['내 생각을 열정적으로 설득한다', '근거를 차근차근 정리해 보여준다', '친구 의견도 섞어 새 계획을 만든다', '일단 믿고 따라가 본다', '각자 해 보고 결과로 말하자고 한다']],
  ['갑자기 하루가 통째로 비었다면?', ['미뤄 둔 일을 한 번에 몰아서 끝낸다', '즉흥적으로 멀리 떠난다', '좋아하는 사람들과 시간을 보낸다', '집을 정리하고 화분을 돌본다', '새로운 취미를 시험해 본다']],
  ['게임에서 가장 좋아하는 순간은?', ['적을 한 번에 쓸어버릴 때', '완벽한 타이밍을 맞췄을 때', '동료를 살려냈을 때', '숨겨진 비밀을 찾았을 때', '아슬아슬하게 살아남았을 때']],
  ['어려운 문제 앞에서 나는?', ['정면으로 부딪힌다', '조각조각 나눠서 푼다', '도움을 청하고 같이 푼다', '잠시 쉬고 나중에 떠올린다', '아무도 안 쓴 방법을 찾는다']],
  ['모험 동료에게 듣고 싶은 말은?', ['너 덕분에 이겼어', '너는 늘 침착하구나', '너랑 있으면 편해', '네 선택은 언제나 놀라워', '너는 끝까지 버티는구나']],
  ['마법 학교에서 고른 수업은?', ['전투 마법 실습', '정밀 마법진 제도', '치유와 보호 마법', '고대 주문 연구', '금지된 마법의 역사']],
  ['여행 가방에 꼭 챙기는 것은?', ['간식 잔뜩', '꼼꼼한 일정표', '구급상자', '씨앗이나 기념품을 담을 주머니', '정체 모를 낡은 지도']],
];
function roundRobin(round) {
  const ids = ELEMENTS.slice(1);
  const arr = [ELEMENTS[0], ...ids.slice(round), ...ids.slice(0, round)];
  return [0, 1, 2, 3, 4].map((i) => [arr[i], arr[9 - i]]);
}
export const questions = QTEXT.map(([q, texts], qi) => {
  const pairs = roundRobin(qi);
  return { id: `q${qi + 1}`, q, answers: texts.map((text, ai) => ({ text, el: pairs[ai], reason: text })) };
});

export function scoreQuiz(picks, tbEl) {
  const scores = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  const byEl = Object.fromEntries(ELEMENTS.map((e) => [e, []]));
  picks.forEach((p, qi) => {
    const a = questions[qi] && questions[qi].answers[p];
    if (!a) return;
    for (const e of a.el) { scores[e] += 1; byEl[e].push(a.reason); }
  });
  const ranking = ELEMENTS.map((el) => ({ el, score: scores[el] + (el === tbEl ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score || ELEMENTS.indexOf(a.el) - ELEMENTS.indexOf(b.el));
  const tie = ranking[0].score === ranking[1].score;
  return { scores, ranked: ranking.map((r) => r.el), top: ranking[0].el, runnerUp: ranking[1].el, tie,
    tied: tie ? [ranking[0].el, ranking[1].el] : null, reasons: byEl[ranking[0].el] };
}

export function tieBreak(e1, e2) {
  return { q: '마지막 질문! 둘 중 더 끌리는 쪽은?', answers: [e1, e2].map((e) => ({ text: `${elements[e].style}: ${elements[e].rule.desc}`, el: [e], reason: elements[e].style })) };
}

export const DATA = {
  elements, spells, foes: stubFoes(foes), startShapes: START_SHAPES,
  relics, achievements, ascension, tutorial,
  quiz: { questions, scoreQuiz, tieBreak },
  strings: {},
};
