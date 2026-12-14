// Chest rewards: 3 choices from REWARDS (weighted), invalid ones excluded.
// REWARDS: array or {pool:[...]} of {kind, weight?, amount?, title?, desc?}.
// Choice: {id, kind:'shape'|'upgrade'|'sub'|'maxHp'|'maxInk'|'heal', target?, title, desc, icon:{kind,id}, amount?}
import { SHAPES, ELEMENTS } from '../contract.js';

const SHAPE_KR = { tri: '삼각', line: '직선', circle: '원', zig: '번개꼴', vee: 'V', arrow: '화살', spiral: '나선', star: '별' };
const DEFAULT_POOL = [
  { kind: 'shape', weight: 3 }, { kind: 'upgrade', weight: 3 }, { kind: 'sub', weight: 2 },
  { kind: 'maxHp', weight: 1.5, amount: 20 }, { kind: 'maxInk', weight: 1.5, amount: 20 }, { kind: 'heal', weight: 1.5, amount: 0.4 },
];

function pool(G) {
  const R = G.data.REWARDS;
  const list = Array.isArray(R) ? R : R && Array.isArray(R.pool) ? R.pool : null;
  return list && list.length ? list : DEFAULT_POOL;
}

const MAX_UP = 3;

/** All valid candidate choices for one pool entry. */
function candidates(G, r) {
  const out = [];
  const main = G.element;
  switch (r.kind) {
    case 'shape':
      for (const s of SHAPES) {
        if (s === 'star' || G.shapes.indexOf(s) >= 0) continue;
        const sp = G.spells[main + '.' + s];
        out.push({ kind: 'shape', target: s, title: r.title || '새 룬: ' + (sp ? sp.name : SHAPE_KR[s]), desc: r.desc || (sp ? sp.desc : SHAPE_KR[s] + ' 룬을 배웁니다.'), icon: { kind: 'shape', id: s } });
      }
      break;
    case 'upgrade':
      for (const s of G.shapes) {
        const sp = G.spells[main + '.' + s];
        if (!sp) continue;
        const lv = G.upgrades[sp.id] || 0;
        if (lv >= Math.min(MAX_UP, (sp.up && sp.up.length) || MAX_UP)) continue;
        const up = sp.up || [1.25, 1.5, 1.8];
        out.push({ kind: 'upgrade', target: sp.id, title: (r.title || '강화') + ': ' + sp.name + ' Lv' + (lv + 1), desc: r.desc || '위력 ×' + up[lv], icon: { kind: 'spell', id: sp.id } });
      }
      break;
    case 'sub':
      if (G.floorNo < 2 || G.sub) break;
      for (const el of ELEMENTS) {
        if (el === main) continue;
        const ed = (G.data.ELEMENT_DATA || {})[el] || {};
        out.push({ kind: 'sub', target: el, title: '보조 속성: ' + (ed.name || el), desc: r.desc || '메인 룬 직후 1초 안에 가까이 그린 룬이 ' + (ed.name || el) + ' 속성으로 나가며 콤보를 일으킵니다.', icon: { kind: 'element', id: el } });
      }
      break;
    case 'maxHp': { const a = r.amount || 20; out.push({ kind: 'maxHp', amount: a, title: r.title || '최대 체력 +' + a, desc: r.desc || '최대 체력이 ' + a + ' 늘고 그만큼 회복합니다.', icon: { kind: 'reward', id: 'maxHp' } }); break; }
    case 'maxInk': { const a = r.amount || 20; out.push({ kind: 'maxInk', amount: a, title: r.title || '최대 잉크 +' + a, desc: r.desc || '최대 잉크가 ' + a + ' 늘어납니다.', icon: { kind: 'reward', id: 'maxInk' } }); break; }
    case 'heal': {
      const p = G.world.player;
      if (p.hp >= p.maxHp) break;
      const a = r.amount || 0.4;
      out.push({ kind: 'heal', amount: a, title: r.title || '체력 ' + Math.round(a * 100) + '% 회복', desc: r.desc || '체력을 최대치의 ' + Math.round(a * 100) + '% 회복합니다.', icon: { kind: 'reward', id: 'heal' } });
      break;
    }
    default: break;
  }
  return out;
}

/** opts.rest → only heal/upgrade. Returns up to 3 distinct choices (kinds diversified first). */
export function buildChoices(G, opts) {
  const rest = opts && opts.rest;
  const entries = pool(G).filter((r) => !rest || r.kind === 'heal' || r.kind === 'upgrade');
  const byKind = [];
  for (const r of entries) {
    const c = candidates(G, r);
    if (c.length) byKind.push({ r, c, w: r.weight == null ? 1 : r.weight });
  }
  const picked = [];
  const used = new Set();
  // pass 1: distinct kinds, weighted; pass 2: fill from remaining candidates
  const bag = byKind.slice();
  while (picked.length < 3 && bag.length) {
    let tot = 0; for (const b of bag) tot += b.w;
    let x = G.rng.next() * tot, k = 0;
    for (; k < bag.length - 1; k++) { x -= bag[k].w; if (x <= 0) break; }
    const b = bag.splice(k, 1)[0];
    const c = G.rng.pick(b.c);
    const id = c.kind + ':' + (c.target || '');
    if (used.has(id)) continue;
    used.add(id); picked.push(Object.assign({ id }, c));
  }
  for (const b of byKind) for (const c of b.c) {
    if (picked.length >= 3) break;
    const id = c.kind + ':' + (c.target || '');
    if (!used.has(id)) { used.add(id); picked.push(Object.assign({ id }, c)); }
  }
  return picked;
}

export function applyChoice(G, c) {
  const p = G.world.player;
  switch (c.kind) {
    case 'shape': if (G.shapes.indexOf(c.target) < 0) { G.shapes.push(c.target); G.emit('learn', c.target); } break;
    case 'upgrade': G.upgrades[c.target] = (G.upgrades[c.target] || 0) + 1; break;
    case 'sub': G.sub = c.target; break;
    case 'maxHp': p.maxHp += c.amount; p.hp += c.amount; break;
    case 'maxInk': p.maxInk += c.amount; p.ink += c.amount; break;
    case 'heal': p.hp = Math.min(p.maxHp, p.hp + p.maxHp * c.amount); break;
    default: break;
  }
}
