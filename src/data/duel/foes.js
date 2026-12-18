// 룬 캐스터 v2 — duel opponents (DUEL team). DATA.foes[id] = FoeDef (contract.js):
//   { id, name, title, intro, floor, boss, hp, el, sig, moves:[MoveDef], pattern, phases? }
// MoveDef { id, kind, name, tell (s), dmg, chain?, feintOf?, channel?, hits?, hold?, flight?, gap?, sig? }
//   hold   (guard/curse) seconds the stance/smear lasts          — DUEL extension, default 3
//   flight (missile/volley) seconds a missile flies to the camera — DUEL extension, default 0.7
//   gap    (volley) seconds between missiles                      — DUEL extension, default 0.3
//   sig    true on the foe's signature move (intent carries `sig` so the UI can call it out)
// pattern { gap:[min,max] open time between moves, recover (s open after an attack), chain (0..1, floor 2+), weights }
// phases  [{ hpBelow, twist, weights, gap?, recover?, chain?, line? }] — boss phases swap weights/rhythm and set the twist.
// Floor-1 foes carry a feint with weight 0: ascension 4 turns it on (DATA.ascension).
// training_golem is the tutorial dummy (mode 'tutorial'); it is not part of the run (FOE_IDS).

const strike = (id, name, tell, dmg, x = {}) => ({ id, kind: 'strike', name, tell, dmg, ...x });
const heavy = (id, name, tell, dmg, x = {}) => ({ id, kind: 'heavy', name, tell, dmg, ...x });
const missile = (id, name, tell, dmg, x = {}) => ({ id, kind: 'missile', name, tell, dmg, flight: 0.7, ...x });
const volley = (id, name, tell, dmg, hits, x = {}) => ({ id, kind: 'volley', name, tell, dmg, hits, flight: 0.7, gap: 0.3, ...x });
const channel = (id, name, tell, ch, dmg, x = {}) => ({ id, kind: 'channel', name, tell, channel: ch, dmg, ...x });
const guard = (id, name, tell, hold, x = {}) => ({ id, kind: 'guard', name, tell, dmg: 0, hold, ...x });
const feint = (id, of, name, tell) => ({ id, kind: 'feint', name, tell, dmg: 0, feintOf: of });
const curse = (id, name, tell, hold, x = {}) => ({ id, kind: 'curse', name, tell, dmg: 0, hold, ...x });
const SIG = { sig: true };

const F = (id, name, floor, el, hp, info, moves, pattern, phases) => ({
  id, name, floor, boss: !!phases, el, hp, ...info, sig: (moves.find((m) => m.sig) || moves[0]).id, moves, pattern,
  ...(phases ? { phases } : {}),
});

export const FOES_V2 = {
  // ── tutorial ──
  training_golem: F('training_golem', '수련 골렘', 1, 'earth', 90,
    { title: '수련장', intro: '돌로 빚은 수련 상대. 아프게 때리진 않아요.' }, [
      strike('punch', '돌주먹', 1.8, 6),
      missile('pebble', '자갈 던지기', 1.8, 5),
      channel('hum', '웅웅 울리기', 1.6, 3.2, 8, SIG),
      feint('fpunch', 'punch', '돌주먹', 1.8),
    ], { gap: [1.6, 2.2], recover: 1.4, weights: { punch: 2, pebble: 2, hum: 1, fpunch: 0 } }),

  // ── floor 1 · crypt: single moves, tells ≥ 1.1 s, intent icon shown ──
  // 묘지 기사: the teacher. Even rhythm, every kind of answer once; the big cleave is slow and honest.
  grave_knight: F('grave_knight', '묘지 기사', 1, 'shadow', 790,
    { title: '1층 · 묘지 입구', intro: '무덤을 지키는 기사가 녹슨 대검을 든다.', style: '정직한 검사: 고른 박자, 모든 대응을 한 번씩' }, [
      strike('slash', '내려베기', 1.6, 9.3),
      heavy('cleave', '대검 가르기', 2.3, 15.5, SIG),
      missile('soulbolt', '영혼탄', 1.6, 6.3),
      volley('soulrain', '영혼 세례', 1.8, 6.3, 2),
      guard('shield', '방패 세우기', 1.6, 2.5),
      channel('rite', '어둠의 의식', 1.6, 2.8, 17.1),
      feint('fake', 'slash', '내려베기', 1.6),
    ], { gap: [1.6, 2.5], recover: 0.9, weights: { slash: 3, cleave: 1.4, soulbolt: 2, soulrain: 0.8, shield: 0.7, rite: 1, fake: 0 } }),
  // 저주 해골: the caster. Quick rattling rhythm, mostly missiles; the triple hex rain is its trademark.
  hex_skeleton: F('hex_skeleton', '저주 해골', 1, 'earth', 670,
    { title: '1층 · 뼈 무덤', intro: '달그락! 해골이 저주를 손끝에 모은다.', style: '마법탄 난사: 빠른 박자, 반사 연습' }, [
      strike('poke', '뼈 찌르기', 1.5, 6.3),
      missile('hex', '저주탄', 1.5, 6.3),
      volley('hexrain', '저주 세례', 1.8, 6.3, 3, SIG),
      channel('bonerite', '뼈 의식', 1.6, 2.4, 15.5),
      feint('fpoke', 'poke', '뼈 찌르기', 1.5),
    ], { gap: [1.1, 2], recover: 0.7, weights: { poke: 1.5, hex: 3, hexrain: 1.6, bonerite: 0.9, fpoke: 0 } }),
  // 이끼 마녀: the slow brewer. Long pauses, shields herself, then brews a long poison bloom you must cut.
  moss_witch: F('moss_witch', '이끼 마녀', 1, 'nature', 860,
    { title: '1층 · 이끼 동굴', intro: '이끼 마녀가 독꽃 씨앗을 솥에 떨어뜨린다.', style: '느린 주술사: 긴 주문과 방어, 끊기·관통 연습' }, [
      strike('claw', '이끼 할퀴기', 1.6, 7.7),
      missile('spore', '포자탄', 1.6, 6.3),
      channel('bloom', '독꽃 피우기', 1.8, 3.0, 20.1, SIG),
      guard('bark', '나무껍질', 1.6, 3),
      feint('fclaw', 'claw', '이끼 할퀴기', 1.6),
    ], { gap: [1.8, 2.9], recover: 1.0, weights: { claw: 2, spore: 1.5, bloom: 2, bark: 1.4, fclaw: 0 } }),
  // 묘지기 거미 (boss): pounces from the dark; at half HP it spits ink over the 주문서.
  crypt_spider: F('crypt_spider', '묘지기 거미', 1, 'nature', 860,
    { title: '1층 보스', intro: '천장에서 거대한 거미가 내려온다. 먹물 주머니가 부풀었다!', style: '덮치기 보스: 2단계에서 주문서에 먹물' }, [
      strike('bite', '독니', 1.5, 8.5),
      heavy('pounce', '덮치기', 2.2, 13.9, SIG),
      volley('web', '거미줄 난사', 1.6, 5.6, 3),
      curse('smear', '먹물 뿌리기', 1.6, 3.5),
      guard('carapace', '등딱지', 1.6, 2.5),
      feint('fbite', 'bite', '독니', 1.5),
    ], { gap: [1.5, 2.4], recover: 0.8, weights: { bite: 3, pounce: 1.5, web: 1.8, carapace: 0.8, smear: 0, fbite: 0 } }, [
      { hpBelow: 0.5, twist: 'smear', gap: [1.4, 2.1], line: '먹물 주머니가 터졌다! 가려진 곳을 피해 그리세요.',
        weights: { bite: 3, pounce: 1.8, web: 1.8, smear: 1.4, carapace: 0.6, fbite: 0 } },
    ]),

  // ── floor 2 · library: chains and feints, tells ≥ 0.85 s ──
  // 서리 결투가: the fencer. Thrusts in quick doubles that end in an ice bolt; fakes the first thrust.
  frost_duelist: F('frost_duelist', '서리 결투가', 2, 'ice', 1090,
    { title: '2층 · 서가 회랑', intro: '서리 결투가가 세검을 들어 예를 갖춘다.', style: '펜싱: 빠른 연속 찌르기와 속임수' }, [
      strike('thrust', '서리 연격', 1.2, 6.3, { chain: ['thrust2', 'icebolt'], ...SIG }),
      strike('thrust2', '되찌르기', 1.1, 6.3, { chain: ['icebolt'] }),
      feint('fthrust', 'thrust', '서리 연격', 1.2),
      missile('icebolt', '얼음탄', 1.2, 6.3),
      guard('parry', '받아넘기기', 1.2, 2.2),
    ], { gap: [1.4, 2.1], recover: 0.6, chain: 0.6, weights: { thrust: 3, thrust2: 0.6, fthrust: 1.1, icebolt: 1.8, parry: 1.2 } }),
  // 책 미믹: the ambusher. Long lulls, then a huge bite — or a fake one. Spits pages when you wait it out.
  book_mimic: F('book_mimic', '책 미믹', 2, 'arcane', 1210,
    { title: '2층 · 금서 서고', intro: '책장 사이의 낡은 책이… 이빨을 드러낸다!', style: '매복: 긴 정적 뒤 큰 한 방, 가짜 물기' }, [
      heavy('chomp', '덥석 물기', 1.6, 12.4, SIG),
      feint('fchomp', 'chomp', '덥석 물기', 1.6),
      strike('lick', '혓바닥 채찍', 1.1, 6.3, { chain: ['pages'] }),
      volley('pages', '종이 날리기', 1.2, 3.1, 3),
      channel('spell', '금서 낭독', 1.2, 2.2, 15.5),
    ], { gap: [2, 3.1], recover: 0.6, chain: 0.6, weights: { chomp: 2.4, fchomp: 1.3, lick: 1.4, pages: 1.6, spell: 1.2 } }),
  // 먹물 술사: the zoner. Bolt into bolt into rain; floods the page and blots your 주문서.
  ink_sorcerer: F('ink_sorcerer', '먹물 술사', 2, 'water', 1050,
    { title: '2층 · 필사실', intro: '먹물 술사가 깃펜으로 허공에 주문을 쓴다.', style: '원거리: 마법탄 연쇄와 먹물 얼룩' }, [
      missile('ink', '먹물탄', 1.1, 6.3, { chain: ['ink2', 'inkrain'] }),
      missile('ink2', '먹물탄', 1.1, 4.7, { chain: ['inkrain'] }),
      volley('inkrain', '먹물비', 1.2, 3.1, 3),
      channel('flood', '먹물 범람', 1.2, 2.2, 15.5, SIG),
      curse('blot', '얼룩', 1.2, 3),
      strike('slap', '깃펜 찌르기', 1.2, 6.3),
      feint('fslap', 'slap', '깃펜 찌르기', 1.2),
    ], { gap: [1.4, 2.1], recover: 0.6, chain: 0.65, weights: { ink: 3, ink2: 0.5, inkrain: 1.2, flood: 1.4, blot: 0.7, slap: 1, fslap: 0.6 } }),
  // 거울 사서 (boss): calm judge with book-and-glare chains; at 55% it flips the world.
  mirror_librarian: F('mirror_librarian', '거울 사서', 2, 'light', 1150,
    { title: '2층 보스', intro: '거울 사서가 안경을 고쳐 쓴다. "정숙. 판결을 내리겠습니다."', style: '판결 보스: 2단계에서 주문서가 좌우로 뒤집힘' }, [
      strike('tome', '책 내려치기', 1.2, 7, { chain: ['glare'] }),
      missile('glare', '반사광', 1.1, 5.6, { chain: ['tome'] }),
      feint('ftome', 'tome', '책 내려치기', 1.2),
      guard('mirror', '거울 방패', 1.2, 2.5),
      channel('verdict', '금서 판결', 1.2, 2.4, 15.4, SIG),
    ], { gap: [1.4, 2.1], recover: 0.6, chain: 0.55, weights: { tome: 3, glare: 2, ftome: 1, mirror: 1, verdict: 1 } }, [
      { hpBelow: 0.55, twist: 'mirror', gap: [1.5, 2.3], line: '거울 세계! 룬을 좌우로 뒤집어 그리세요.',
        weights: { tome: 2.6, glare: 2, ftome: 1.2, mirror: 0.8, verdict: 1.3 } },
    ]),

  // ── floor 3 · tower: mixups and fast chains, tells ≥ 0.7 s ──
  // 폭풍 기사: rushdown. Lunge, lunge, spark — keeps the pressure on; the thunder slam is slow but huge.
  storm_knight: F('storm_knight', '폭풍 기사', 3, 'lightning', 1330,
    { title: '3층 · 폭풍 계단', intro: '번개를 두른 기사가 돌진 자세를 잡는다.', style: '맹공: 짧은 틈, 찌르기와 번개탄 섞기' }, [
      strike('lunge', '돌진 찌르기', 1, 6.3, { chain: ['spark', 'lunge2'] }),
      strike('lunge2', '연속 찌르기', 0.9, 6.3, { chain: ['spark'] }),
      feint('flunge', 'lunge', '돌진 찌르기', 1),
      missile('spark', '번개탄', 0.9, 6.3, { chain: ['lunge2'] }),
      heavy('thunder', '뇌격', 1.4, 12.4, SIG),
      guard('aegis', '뇌전 방패', 1, 2),
    ], { gap: [1.1, 1.8], recover: 0.5, chain: 0.6, weights: { lunge: 3, lunge2: 0.5, flunge: 1.1, spark: 1.6, thunder: 1.4, aegis: 0.9 } }),
  // 공허 보행자: the trickster. Half its claws are lies; rains void bolts and collapses space.
  void_walker: F('void_walker', '공허 보행자', 3, 'shadow', 1280,
    { title: '3층 · 공허의 방', intro: '공간이 일그러지며 공허 보행자가 걸어 나온다.', style: '속임수: 가짜 공격과 혼합 연계' }, [
      strike('rend', '공허 할퀴기', 1, 6.3, { chain: ['voidrain', 'rend'] }),
      feint('frend', 'rend', '공허 할퀴기', 1),
      volley('voidrain', '공허탄 난사', 1, 3.1, 3, { chain: ['rend'] }),
      channel('collapse', '붕괴', 1.1, 2.0, 15.5, SIG),
      curse('veil', '공허 장막', 1.1, 2.5),
    ], { gap: [1.1, 2], recover: 0.55, chain: 0.55, weights: { rend: 3, frend: 1.6, voidrain: 1.8, collapse: 1.2, veil: 0.5 } }),
  // 세라프 등불: the artillery. Rays in twos and threes, hides behind its wings, then a long judgement.
  seraph_lantern: F('seraph_lantern', '세라프 등불', 3, 'light', 1280,
    { title: '3층 · 빛의 회랑', intro: '여섯 날개의 등불이 눈부시게 타오른다.', style: '포격: 빛줄기 연사, 날개 방어, 긴 심판' }, [
      missile('ray', '빛줄기', 1, 6.3, { chain: ['ray2', 'halo'] }),
      missile('ray2', '빛줄기', 0.9, 4.7, { chain: ['halo', 'flare'] }),
      volley('halo', '광륜', 1.1, 3.1, 3),
      strike('flare', '날개 치기', 1, 6.3),
      guard('wings', '날개 가리기', 1, 2.5),
      channel('judgement', '심판', 1.1, 2.4, 17.1, SIG),
    ], { gap: [1.1, 2], recover: 0.55, chain: 0.6, weights: { ray: 3, ray2: 0.4, halo: 1.4, flare: 1, wings: 1, judgement: 1.4 } }),
  // 별을 삼킨 자 (final boss): everything at once; twice it raises a star seal you must break in rune order.
  star_eater: F('star_eater', '별을 삼킨 자', 3, 'arcane', 1320,
    { title: '최종 보스', intro: '탑 꼭대기, 별을 삼킨 자가 입을 벌린다. 하늘이 어두워진다.', style: '최종 보스: 순서 봉인 2회, 초신성' }, [
      strike('maw', '삼키기', 1, 7, { chain: ['comet', 'crush'] }),
      heavy('crush', '중력 짓누르기', 1.4, 11.2),
      missile('comet', '혜성', 0.9, 5.6, { chain: ['maw'] }),
      volley('stardust', '별가루', 1, 2.8, 3),
      feint('fmaw', 'maw', '삼키기', 1),
      guard('eclipse', '일식 방벽', 1.1, 2.2),
      channel('nova', '초신성', 1.1, 2.6, 16.7, SIG),
    ], { gap: [1.4, 2], recover: 0.55, chain: 0.5, weights: { maw: 3, crush: 1.3, comet: 1.8, stardust: 1.3, fmaw: 1, eclipse: 0.6, nova: 1 } }, [
      { hpBelow: 0.7, twist: 'sequence', line: '별의 봉인! 보이는 순서대로 룬을 그려 부수세요.',
        weights: { maw: 3, crush: 1.5, comet: 2, stardust: 1.5, fmaw: 1.2, eclipse: 0.4, nova: 1.2 } },
      { hpBelow: 0.35, twist: 'sequence', gap: [1.1, 1.8], line: '마지막 봉인! 별이 무너진다!',
        weights: { maw: 3, crush: 1.8, comet: 2.2, stardust: 1.8, fmaw: 1.5, eclipse: 0.4, nova: 1.5 } },
    ]),
};
