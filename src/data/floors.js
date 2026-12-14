// 룬 캐스터 — floors (design team). Contract: {id, name, theme, rooms, budget[], enemies[], boss, music}.
// Extra fields the engine reads if present:
//   waves[room]     number of waves the room budget is split into
//   maxAlive        cap on concurrent enemies (more wait off-screen)
//   weights{id}     spawn pick weight (higher = more common)
//   rules           wave composition rules (see below)
//   rest            rest room after combat room index (0-based) — heal or upgrade
// Wave composition rules (engine: core/rooms):
//   1. Split the room budget into `waves` parts, the last wave gets the largest share (≈ 25/35/40 %).
//   2. Fill a wave by picking weighted enemies whose cost ≤ remaining budget.
//   3. At most `maxElite` elites per wave; elites never in the first wave of room 1.
//   4. At most `maxShooters` ranged enemies (shooter/sniper/turret/bomber) per wave so there is
//      always somewhere safe to stand while drawing.
//   5. Next wave spawns when ≤ `nextAt` enemies remain or after `waveTimeout` s.
//   6. Spawns appear at a door/edge ≥ 80 px from the player with a 0.8 s spawn flash (no damage).

export const FLOORS = [
  {
    id: 1, name: '이끼 낀 지하 묘지', theme: 'crypt', rooms: 5,
    budget: [6, 8, 10, 12, 14],
    waves: [2, 2, 2, 3, 3],
    enemies: ['slime', 'bat', 'skel_archer', 'wisp', 'shroom_shaman', 'bone_knight'],
    weights: { slime: 5, bat: 4, skel_archer: 3, wisp: 3, shroom_shaman: 1.5, bone_knight: 1.5 },
    rules: { maxElite: 1, maxShooters: 2, nextAt: 1, waveTimeout: 25, firstRoomNoElite: true },
    maxAlive: 5, rest: 4, boss: 'crypt_spider', music: 'floor1',
  },
  {
    id: 2, name: '얼어붙은 도서관', theme: 'library', rooms: 5,
    budget: [10, 12, 14, 16, 18],
    waves: [2, 2, 3, 3, 3],
    enemies: ['ice_imp', 'book_mimic', 'ink_blob', 'frost_mage', 'candle_golem', 'paper_swarm', 'skel_archer', 'wisp'],
    weights: { ice_imp: 4, book_mimic: 3, ink_blob: 3, frost_mage: 1.5, candle_golem: 1.2, paper_swarm: 4, skel_archer: 1, wisp: 1 },
    rules: { maxElite: 1, maxShooters: 2, nextAt: 1, waveTimeout: 25, firstRoomNoElite: true },
    maxAlive: 6, rest: 4, boss: 'mirror_librarian', music: 'floor2',
  },
  {
    id: 3, name: '별의 탑', theme: 'tower', rooms: 5,
    budget: [14, 16, 18, 21, 24],
    waves: [2, 3, 3, 3, 3],
    enemies: ['star_eye', 'storm_knight', 'void_walker', 'crystal_sentinel', 'comet_bomber', 'seraph_lantern', 'ice_imp', 'book_mimic'],
    weights: { star_eye: 3, storm_knight: 1.3, void_walker: 4, crystal_sentinel: 1.2, comet_bomber: 3, seraph_lantern: 2, ice_imp: 1, book_mimic: 1 },
    rules: { maxElite: 2, maxShooters: 3, nextAt: 1, waveTimeout: 22, firstRoomNoElite: false },
    maxAlive: 7, rest: 4, boss: 'star_eater', music: 'floor3',
  },
];
