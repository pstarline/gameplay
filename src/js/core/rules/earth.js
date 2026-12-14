// Terrain: spells leave rock walls (block enemies and shots); traps leave spikes. Bigger rune → longer life.
import { addObstacle } from '../spells/common.js';
import { solidAt } from '../world.js';
import { burst } from '../juice.js';

export function create(G, P) {
  const k = { wallLife: P.wallLife ?? 3, wallLifePerSize: P.wallLifePerSize ?? 0.04, wallHp: P.wallHp ?? 40, spikeDmg: P.spikeDmg ?? 4, maxRocks: P.maxRocks ?? 8 };
  function rock(G, x, y, life, spike) {
    const pl = G.world.player;
    if (solidAt(G.world, x, y)) return;
    if (Math.hypot(x - pl.x, y - pl.y) < 14) return; // never entomb the caster
    let n = 0;
    for (const o of G.world.obstacles) if (o.type === 'rock' && !o.dead) n++;
    if (n >= k.maxRocks) { const old = G.world.obstacles.find((o) => o.type === 'rock' && !o.dead); if (old) old.dead = true; }
    addObstacle(G, {
      type: 'rock', x, y, r: 7, life, hp: k.wallHp, blocksEnemies: true, blocksShots: true,
      thorns: spike ? k.spikeDmg : 0, el: 'earth', acc: 0, sprite: spike ? 'rock' : 'wall.earth', spike: !!spike,
    });
    burst(G, x, y, 6, '#b0844a', 50, 0.35, 1, 40);
  }
  const r = {
    k,
    postCast(G, C) {
      const life = k.wallLife + k.wallLifePerSize * Math.max(0, (C.g.size || 0) - 60);
      if (C.kind === 'slash' && C.segment) {
        const [x1, y1, x2, y2] = C.segment;
        for (let i = 0; i < 3; i++) { const t = (i + 0.5) / 3; rock(G, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, life, false); }
      } else if (C.kind === 'trap') rock(G, C.cx, C.cy, life, true);
      else if (C.kind === 'ward' && C.wardSelf) return;
      else if (C.kind !== 'ult') rock(G, C.cx, C.cy, life, false);
    },
    hud(G) {
      let n = 0; for (const o of G.world.obstacles) if (o.type === 'rock' && !o.dead) n++;
      return { value: n, max: k.maxRocks, label: n + '' };
    },
  };
  return r;
}
