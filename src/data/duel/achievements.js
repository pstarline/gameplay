// 룬 캐스터 v2 — achievements (DUEL team). DATA.achievements = [{ id, name, desc, icon, test(records, lastStats) }]
// The UI calls test() after each run (and on load with lastStats = null) and stores unlocked ids.
// records (contract, UI save): { runs, runWins, bestFloor, ascensionUnlocked, daily:{date,result}, perElement:{el:{runs,wins}} }
// lastStats = Game.stats at the end of a run (duel engine): counters + { mode, element, ascension, win, floor, duel,
//   relics, ults, bossesDefeated, noHitDuels, perfectCasts, revived, time, accuracy, bestCombo, ... }.
// Every test is null-safe: missing records or stats just mean "not yet".

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const S = (s) => s || {};
const R = (r) => r || {};
const runWin = (s) => !!S(s).win && (S(s).mode === 'run' || S(s).mode === 'daily');
const elems = (r, key) => Object.values(R(r).perElement || {}).filter((e) => n(e && e[key]) > 0).length;

const A = (id, name, desc, test) => ({ id, name, desc, icon: id, test });

export const ACHIEVEMENTS = [
  A('tutorial', '첫 주문', '수련 골렘과의 연습을 마쳤어요.', (r, s) => S(s).mode === 'tutorial' && !!S(s).win),
  A('first_win', '첫 승리', '결투에서 처음으로 이겼어요.', (r, s) => n(S(s).duelsWon) >= 1 && S(s).mode !== 'tutorial'),
  A('crypt', '묘지 정복', '묘지기 거미를 쓰러뜨렸어요.', (r, s) => n(S(s).bossesDefeated) >= 1 || n(R(r).bestFloor) >= 2),
  A('library', '서고 정복', '거울 사서를 쓰러뜨렸어요.', (r, s) => n(S(s).bossesDefeated) >= 2 || n(R(r).bestFloor) >= 3),
  A('tower', '탑 정복', '별을 삼킨 자를 쓰러뜨리고 탑을 정복했어요.', (r, s) => runWin(s) || n(R(r).runWins) >= 1),
  A('parry_10', '패링 장인', '한 번의 도전에서 패링 10번.', (r, s) => n(S(s).parries) >= 10),
  A('parry_40', '패링의 달인', '한 번의 도전에서 패링 40번.', (r, s) => n(S(s).parries) >= 40),
  A('reflect_5', '거울의 눈', '한 번의 도전에서 완벽 반사 5번.', (r, s) => n(S(s).perfectReflects) >= 5),
  A('interrupt_5', '침묵의 칼날', '한 번의 도전에서 완벽 끊기 5번.', (r, s) => n(S(s).perfectInterrupts) >= 5),
  A('break_10', '방패 파괴자', '한 번의 도전에서 관통 10번.', (r, s) => n(S(s).breaks) >= 10),
  A('combo_15', '연쇄 시전', '연속 성공 15번.', (r, s) => n(S(s).bestCombo) >= 15),
  A('combo_30', '끊이지 않는 주문', '연속 성공 30번.', (r, s) => n(S(s).bestCombo) >= 30),
  A('ult', '별이 떨어진다', '별의 인장(궁극기)을 시전했어요.', (r, s) => n(S(s).ults) >= 1),
  A('untouched', '무결점 결투', '피해를 하나도 받지 않고 결투에서 이겼어요.', (r, s) => n(S(s).noHitDuels) >= 1),
  A('perfect_50', '완벽한 필체', '한 번의 도전에서 완벽 룬 50번.', (r, s) => n(S(s).perfectCasts) >= 50),
  A('sharp', '정확한 손끝', '룬 40번 이상 그리고 정확도 90% 이상으로 도전을 마쳤어요.',
    (r, s) => n(S(s).casts) + n(S(s).fizzles) >= 40 && n(S(s).accuracy) >= 0.9),
  A('collector', '유물 수집가', '한 번의 도전에서 유물 6개.', (r, s) => n(S(s).relics) >= 6),
  A('phoenix', '잿더미에서', '불사조 깃털로 되살아났어요.', (r, s) => !!S(s).revived),
  A('speedrun', '번개 같은 등반', '15분 안에 탑을 정복했어요.', (r, s) => runWin(s) && n(S(s).time) > 0 && n(S(s).time) < 900),
  A('runs_10', '끈기', '탑에 10번 도전했어요.', (r) => n(R(r).runs) >= 10),
  A('elements_5', '다재다능', '5가지 속성으로 도전했어요.', (r) => elems(r, 'runs') >= 5),
  A('elements_all', '원소의 지배자', '10가지 속성 모두로 탑을 정복했어요.', (r) => elems(r, 'wins') >= 10),
  A('asc_1', '승천', '승천 1 이상에서 탑을 정복했어요.', (r, s) => (runWin(s) && n(S(s).ascension) >= 1) || n(R(r).ascensionUnlocked) >= 2),
  A('asc_5', '별 너머로', '승천 5에서 탑을 정복했어요.', (r, s) => runWin(s) && n(S(s).ascension) >= 5),
  A('daily', '오늘의 탑', '일일 도전을 했어요.', (r, s) => S(s).mode === 'daily' || !!(R(r).daily && R(r).daily.date)),
  A('daily_win', '오늘의 정복자', '일일 도전에서 탑을 정복했어요.',
    (r, s) => (S(s).mode === 'daily' && !!S(s).win) || !!(R(r).daily && R(r).daily.result === 'victory')),
];
