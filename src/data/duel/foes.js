// 룬 캐스터 v2 — duel opponents (DUEL team). DATA.foes[id] = FoeDef (contract.js):
//   { id, name, floor, boss, hp, el, moves:[MoveDef], pattern, phases? }
// MoveDef { id, kind, name, tell (s), dmg, chain?, feintOf?, channel?, hits?, hold?, flight?, gap? }
//   hold   (guard/curse) seconds the stance/smear lasts          — DUEL extension, default 3
//   flight (missile/volley) seconds a missile flies to the camera — DUEL extension, default 0.7
//   gap    (volley) seconds between missiles                      — DUEL extension, default 0.3
// pattern { gap:[min,max] open time between moves, recover (s open after an attack), weights:{moveId:w} }
// phases  [{ hpBelow, twist, weights }] — boss phase 2/3 swap the weights and set the twist.
// Only grave_knight is fully tuned (M1). The others are rough placeholders (M2: tune with balance.mjs).

const strike = (id, name, tell, dmg, x = {}) => ({ id, kind: 'strike', name, tell, dmg, ...x });
const heavy = (id, name, tell, dmg, x = {}) => ({ id, kind: 'heavy', name, tell, dmg, ...x });
const missile = (id, name, tell, dmg, x = {}) => ({ id, kind: 'missile', name, tell, dmg, flight: 0.7, ...x });
const volley = (id, name, tell, dmg, hits, x = {}) => ({ id, kind: 'volley', name, tell, dmg, hits, flight: 0.7, gap: 0.3, ...x });
const channel = (id, name, tell, ch, dmg, x = {}) => ({ id, kind: 'channel', name, tell, channel: ch, dmg, ...x });
const guard = (id, name, tell, hold, x = {}) => ({ id, kind: 'guard', name, tell, dmg: 0, hold, ...x });
const feint = (id, of, name, tell) => ({ id, kind: 'feint', name, tell, dmg: 0, feintOf: of });
const curse = (id, name, tell, hold) => ({ id, kind: 'curse', name, tell, dmg: 0, hold });

const F = (id, name, floor, el, hp, moves, pattern, phases) => ({
  id, name, floor, boss: !!phases, el, hp, moves, pattern, ...(phases ? { phases } : {}),
});

export const FOES_V2 = {
  // ── floor 1 · crypt (tell ≥ 0.9 s, single moves, intent icon shown) ──
  grave_knight: F('grave_knight', '묘지 기사', 1, 'shadow', 460, [
    strike('slash', '내려베기', 1.1, 13),
    heavy('cleave', '대검 가르기', 1.5, 22),
    missile('soulbolt', '영혼탄', 1.1, 11),
    volley('soulrain', '영혼 세례', 1.2, 8, 2),
    guard('shield', '방패 세우기', 1.1, 3),
    channel('rite', '어둠의 의식', 1.1, 2.6, 28),
    feint('fake', 'slash', '내려베기', 1.1),
  ], { gap: [0.9, 1.5], recover: 0.8, weights: { slash: 3, cleave: 1.5, soulbolt: 2, soulrain: 1, shield: 1.2, rite: 1, fake: 0 } }),
  hex_skeleton: F('hex_skeleton', '저주 해골', 1, 'earth', 200, [
    strike('poke', '뼈 찌르기', 1.1, 10),
    missile('hex', '저주탄', 1.1, 10),
    volley('hexrain', '저주 세례', 1.1, 7, 3),
    channel('bonerite', '뼈 의식', 1.1, 2.2, 24),
  ], { gap: [0.9, 1.5], recover: 0.7, weights: { poke: 2, hex: 3, hexrain: 1.5, bonerite: 1 } }),
  moss_witch: F('moss_witch', '이끼 마녀', 1, 'nature', 210, [
    strike('claw', '이끼 할퀴기', 1.1, 11),
    missile('spore', '포자탄', 1.1, 9),
    channel('bloom', '독꽃 피우기', 1.1, 2.6, 28),
    guard('bark', '나무껍질', 1.1, 3),
  ], { gap: [1.0, 1.6], recover: 0.8, weights: { claw: 2, spore: 2, bloom: 2, bark: 1.5 } }),
  crypt_spider: F('crypt_spider', '묘지기 거미', 1, 'nature', 320, [
    strike('bite', '독니', 1.1, 13),
    heavy('pounce', '덮치기', 1.3, 22),
    volley('web', '거미줄 난사', 1.1, 7, 3),
    curse('smear', '먹물 뿌리기', 1.1, 3),
    guard('carapace', '등딱지', 1.1, 3),
  ], { gap: [0.9, 1.5], recover: 0.7, weights: { bite: 3, pounce: 1.5, web: 2, carapace: 1 } }, [
    { hpBelow: 0.6, twist: 'smear', weights: { bite: 3, pounce: 2, web: 2, smear: 1.5, carapace: 1 } },
  ]),
  // ── floor 2 · library (tell ≥ 0.75 s, chains and feints) ──
  frost_duelist: F('frost_duelist', '서리 결투가', 2, 'ice', 260, [
    strike('thrust', '찌르기', 0.85, 13, { chain: ['icebolt'] }),
    feint('fthrust', 'thrust', '찌르기', 0.85),
    missile('icebolt', '얼음탄', 0.85, 11),
    guard('parry', '받아넘기기', 0.85, 2.5),
  ], { gap: [0.8, 1.3], recover: 0.6, weights: { thrust: 3, fthrust: 1, icebolt: 2, parry: 1.5 } }),
  book_mimic: F('book_mimic', '책 미믹', 2, 'arcane', 250, [
    heavy('chomp', '덥석 물기', 1.1, 22),
    volley('pages', '종이 날리기', 0.85, 7, 3),
    feint('fchomp', 'chomp', '덥석 물기', 1.1),
    channel('spell', '금서 낭독', 0.85, 2.0, 28),
  ], { gap: [0.8, 1.4], recover: 0.6, weights: { chomp: 2, pages: 2, fchomp: 1, spell: 1.5 } }),
  ink_sorcerer: F('ink_sorcerer', '먹물 술사', 2, 'water', 240, [
    missile('ink', '먹물탄', 0.85, 11, { chain: ['inkrain'] }),
    volley('inkrain', '먹물비', 0.85, 7, 3),
    channel('flood', '먹물 범람', 0.85, 2.0, 30),
    curse('blot', '얼룩', 0.9, 3),
  ], { gap: [0.8, 1.3], recover: 0.6, weights: { ink: 3, inkrain: 1.5, flood: 1.5, blot: 1 } }),
  mirror_librarian: F('mirror_librarian', '거울 사서', 2, 'light', 380, [
    strike('tome', '책 내려치기', 0.85, 14, { chain: ['glare'] }),
    missile('glare', '반사광', 0.85, 12),
    feint('ftome', 'tome', '책 내려치기', 0.85),
    guard('mirror', '거울 방패', 0.85, 3),
    channel('verdict', '금서 판결', 0.85, 2.2, 32),
  ], { gap: [0.8, 1.3], recover: 0.6, weights: { tome: 3, glare: 2, ftome: 1, mirror: 1.2, verdict: 1 } }, [
    { hpBelow: 0.55, twist: 'mirror', weights: { tome: 3, glare: 2, ftome: 1.5, mirror: 1, verdict: 1.5 } },
  ]),
  // ── floor 3 · tower (tell ≥ 0.65 s, mixups, faster chains) ──
  storm_knight: F('storm_knight', '폭풍 기사', 3, 'lightning', 300, [
    strike('lunge', '돌진 찌르기', 0.7, 15, { chain: ['spark'] }),
    heavy('thunder', '뇌격', 1.0, 26),
    missile('spark', '번개탄', 0.7, 12),
    feint('flunge', 'lunge', '돌진 찌르기', 0.7),
    guard('aegis', '뇌전 방패', 0.7, 2.5),
  ], { gap: [0.7, 1.1], recover: 0.5, weights: { lunge: 3, thunder: 1.5, spark: 2, flunge: 1.2, aegis: 1 } }),
  void_walker: F('void_walker', '공허 보행자', 3, 'shadow', 280, [
    strike('rend', '공허 할퀴기', 0.7, 14, { chain: ['voidrain'] }),
    volley('voidrain', '공허탄 난사', 0.7, 8, 3),
    feint('frend', 'rend', '공허 할퀴기', 0.7),
    channel('collapse', '붕괴', 0.7, 1.8, 32),
  ], { gap: [0.7, 1.1], recover: 0.5, weights: { rend: 3, voidrain: 2, frend: 1.2, collapse: 1.2 } }),
  seraph_lantern: F('seraph_lantern', '세라프 등불', 3, 'light', 290, [
    missile('ray', '빛줄기', 0.7, 13, { chain: ['ray2'] }),
    missile('ray2', '빛줄기', 0.7, 11),
    volley('halo', '광륜', 0.75, 8, 3),
    guard('wings', '날개 가리기', 0.7, 3),
    channel('judgement', '심판', 0.7, 2.0, 34),
  ], { gap: [0.7, 1.2], recover: 0.5, weights: { ray: 3, halo: 2, wings: 1, judgement: 1.5 } }),
  star_eater: F('star_eater', '별을 삼킨 자', 3, 'arcane', 460, [
    strike('maw', '삼키기', 0.7, 16, { chain: ['comet'] }),
    heavy('crush', '중력 짓누르기', 1.0, 28),
    missile('comet', '혜성', 0.7, 13),
    volley('stardust', '별가루', 0.7, 8, 3),
    feint('fmaw', 'maw', '삼키기', 0.7),
    channel('nova', '초신성', 0.7, 2.0, 36),
  ], { gap: [0.7, 1.1], recover: 0.5, weights: { maw: 3, crush: 1.5, comet: 2, stardust: 1.5, fmaw: 1, nova: 1 } }, [
    { hpBelow: 0.7, twist: 'sequence', weights: { maw: 3, crush: 2, comet: 2, stardust: 2, fmaw: 1.5, nova: 1.5 } },
    { hpBelow: 0.35, twist: 'sequence', weights: { maw: 3, crush: 2, comet: 2.5, stardust: 2, fmaw: 2, nova: 2 } },
  ]),
};
