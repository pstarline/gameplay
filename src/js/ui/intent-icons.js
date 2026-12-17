// Pixel intent icons (one per enemy move kind), 13×13 × scale k, drawn centred on (cx, cy) in logical px.
// Silhouettes match the foe tells: sword = strike, big axe = heavy, orb = missile, orbs = volley,
// rune circle = channel, shield = guard, ink drop = curse.

const G = {
  strike: [
    '..........##.', '.........#w#.', '........#w#..', '.......#w#...', '......#w#....', '.....#w#.....',
    '.#..#w#......', '..##w#.......', '..#g#........', '.#g##........', '#g#..#.......', '##...........', '.............'],
  heavy: [
    '.....###.....', '....#www#....', '...#wwwww#...', '...#wwwww#...', '....#www#....', '.....#g#.....',
    '.....#g#.....', '.....#g#.....', '.....#g#.....', '.....#g#.....', '.....#g#.....', '....#ggg#....', '.....###.....'],
  missile: [
    '.............', '....#####....', '...#bbbbb#...', '..#bbwwbbb#..', '..#bwwbbbb#..', '..#bbbbbbb#..',
    '..#bbbbbbb#..', '..#bbbbbbb#..', '...#bbbbb#...', '....#####....', '.....b.b.....', '....b...b....', '.............'],
  volley: [
    '.............', '.###.........', '#bwb#...###..', '#bbb#..#bwb#.', '.###...#bbb#.', '........###..',
    '.....###.....', '....#bwb#....', '....#bbb#....', '.....###.....', '.............', '.............', '.............'],
  channel: [
    '....#####....', '..##ppppp##..', '.#pp.....pp#.', '.#p...w...p#.', '#p...www...p#', '#p..w.w.w..p#',
    '#p.wwwwwww.p#', '#p...w.w...p#', '#p..w...w..p#', '.#p.......p#.', '.#pp.....pp#.', '..##ppppp##..', '....#####....'],
  guard: [
    '.###########.', '#yyyyyyyyyyy#', '#yssssyssssy#', '#yssssyssssy#', '#yyyyyyyyyyy#', '#yssssyssssy#',
    '.#ssssyssss#.', '.#ssssyssss#.', '..#sssysss#..', '...#ssyss#...', '....#sys#....', '.....#y#.....', '......#......'],
  curse: [
    '......#......', '.....#k#.....', '.....#k#.....', '....#kkk#....', '...#kkkkk#...', '..#kkkkkkk#..',
    '..#kwkkkkk#..', '.#kwkkkkkkk#.', '.#kkkkkkkkk#.', '.#kkkkkkkkk#.', '..#kkkkkkk#..', '...##kkk##...', '.....###.....'],
};
G.feint = G.strike;
const COL = { '#': '#0b0812', w: '#ffffff', g: '#c8a040', b: '#6ac8ff', p: '#c46cf0', y: '#f6c84c', s: '#3a4a7a', k: '#2a1640' };
const TINT = { strike: '#ff5a4a', heavy: '#ff9a2a', feint: '#ff5a4a', missile: '#6ac8ff', volley: '#6ac8ff', channel: '#c46cf0', guard: '#f6e07a', curse: '#8a5ab8' };

export function drawIntentIcon(ctx, kind, cx, cy, t = 0, k = 1) {
  const rows = G[kind] || G.strike;
  const x0 = Math.round(cx - 6.5 * k), y0 = Math.round(cy - 6.5 * k) + (Math.floor(t * 4) % 2 ? 0 : -1);
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const c = COL[row[x]];
      if (!c) continue;
      ctx.fillStyle = row[x] === 'w' && (kind === 'strike' || kind === 'feint' || kind === 'heavy') ? TINT[kind] : c;
      ctx.fillRect(x0 + x * k, y0 + y * k, k, k);
    }
  }
}

/** Ring pixels clockwise from 12 o'clock (for the countdown). */
export function ringPixels(cx, cy, r) {
  const out = [];
  const n = Math.round(2 * Math.PI * r * 1.2);
  let last = '';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
    const k = `${x},${y}`;
    if (k !== last) { out.push({ x, y }); last = k; }
  }
  return out;
}
