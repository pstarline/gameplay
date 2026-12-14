// 룬 캐스터 — floor bosses (design team). EnemyDef + phases (contract.js).
// phases[i].hpBelow = fraction of max HP at which the phase starts (phase 1 = 1.0).
// Twist params (engine + input read them):
//   inkfog   {patches, w, h (logical px), moveEvery (s), warn (s fog fades in before blocking)}
//   mirror   {flip:'x', warn (s banner before it applies)}
//   sequence {length, shieldHp (absorbed until broken), window (s to finish the order),
//             regen (s until a new sequence after a break), vulnerable (s the shield stays down)}
// Telegraphs: floor 1 boss ≥ 0.7 s, others ≥ 0.5 s.
import { resistFor } from './enemies.js';

const melee = (dmg, cd, telegraph, range = 26) => ({ kind: 'melee', telegraph, dmg, cd, range });
const shot = (dmg, cd, telegraph, speed, range) => ({ kind: 'shot', telegraph, dmg, cd, speed, range });
const spread = (dmg, cd, telegraph, count, speed, range) => ({ kind: 'spread', telegraph, dmg, cd, count, speed, range });
const charge = (dmg, cd, telegraph, speed, range) => ({ kind: 'charge', telegraph, dmg, cd, speed, range });
const slam = (dmg, cd, telegraph, radius, range) => ({ kind: 'slam', telegraph, dmg, cd, radius, range });
const beam = (dmg, cd, telegraph, width, range) => ({ kind: 'beam', telegraph, dmg, cd, width, range });
const nova = (dmg, cd, telegraph, radius, count) => ({ kind: 'nova', telegraph, dmg, cd, radius, count });
const summon = (id, count, cd, telegraph) => ({ kind: 'summon', telegraph, dmg: 0, cd, count, summon: id });

function B(id, name, floor, element, hp, speed, r, phases, desc) {
  return {
    id, name, floor, element, hp, speed, r, ai: 'boss', cost: 0, role: 'boss',
    attacks: phases[0].attacks, phases, resist: resistFor(element), sprite: `boss.${id}`, desc,
  };
}

export const BOSSES = {
  crypt_spider: B('crypt_spider', '묘지기 거미', 1, 'nature', 360, 40, 20, [
    { hpBelow: 1.0, name: '거미줄 사냥',
      attacks: [shot(8, 2.2, 0.8, 130, 200), charge(12, 4.5, 1.0, 220, 150)] },
    { hpBelow: 0.65, name: '먹물 안개', twist: 'inkfog',
      params: { patches: 1, w: 110, h: 80, moveEvery: 7, warn: 1.0 },
      attacks: [spread(7, 3.0, 0.8, 5, 120, 200), charge(12, 4.5, 0.9, 240, 160), summon('spiderling', 3, 9, 1.0)] },
    { hpBelow: 0.3, name: '둥지의 분노', twist: 'inkfog',
      params: { patches: 2, w: 100, h: 72, moveEvery: 5, warn: 0.8 },
      attacks: [spread(7, 2.6, 0.7, 7, 130, 200), slam(14, 4.0, 1.0, 40, 120), summon('spiderling', 4, 8, 1.0)] },
  ], '묘지를 지키는 거대한 거미. 먹물을 뿜어 룬을 그릴 자리를 가려요.'),

  mirror_librarian: B('mirror_librarian', '거울 사서', 2, 'arcane', 660, 46, 18, [
    { hpBelow: 1.0, name: '금서 낭독',
      attacks: [spread(9, 2.6, 0.6, 5, 140, 220), beam(14, 4.0, 1.0, 10, 280)] },
    { hpBelow: 0.6, name: '거울 세계', twist: 'mirror',
      params: { flip: 'x', warn: 1.5 },
      attacks: [spread(9, 2.4, 0.6, 6, 150, 220), beam(15, 3.6, 0.9, 10, 280), summon('book_mimic', 2, 10, 1.0)] },
    { hpBelow: 0.25, name: '찢어진 페이지', twist: 'mirror',
      params: { flip: 'x', warn: 1.0 },
      attacks: [nova(10, 3.2, 0.8, 90, 12), beam(16, 3.2, 0.8, 12, 280), summon('paper_swarm', 2, 9, 0.8)] },
  ], '얼어붙은 도서관의 사서. 거울 속에서는 당신의 룬이 좌우로 뒤집혀요.'),

  star_eater: B('star_eater', '별을 삼킨 자', 3, 'shadow', 900, 44, 24, [
    { hpBelow: 1.0, name: '별빛 포식',
      attacks: [spread(10, 2.6, 0.6, 7, 150, 240), slam(18, 3.8, 0.9, 40, 140)] },
    { hpBelow: 0.7, name: '봉인의 순서', twist: 'sequence',
      params: { length: 3, shieldHp: 9999, window: 8, regen: 6, vulnerable: 6 },
      attacks: [spread(10, 2.4, 0.6, 8, 160, 240), beam(18, 4.0, 0.9, 12, 300), summon('star_shard', 3, 9, 0.8)] },
    { hpBelow: 0.35, name: '붕괴하는 별', twist: 'sequence',
      params: { length: 4, shieldHp: 9999, window: 9, regen: 5, vulnerable: 6 },
      attacks: [nova(12, 3.0, 0.7, 100, 14), beam(20, 3.4, 0.8, 14, 300), charge(18, 4.2, 0.8, 280, 180), summon('star_shard', 4, 8, 0.7)] },
  ], '탑 꼭대기에서 별을 삼키는 존재. 보여주는 순서대로 룬을 그려야 방어막이 깨져요.'),
};
