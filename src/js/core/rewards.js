// Chest rewards. Supports the design format REWARDS = {choices, pool[], rules{}, rest[], boss[], floorHeal}
// and a plain array/{pool} of {kind, weight?, amount?, title?, desc?}.
// Choice (contract): {id, kind:'shape'|'upgrade'|'sub'|'maxHp'|'maxInk'|'heal', target?, title, desc, icon:{kind,id}, amount?}
// A 'sub' choice without target opens a second 'reward' with `rules.subOffer` (3) element choices.
import { SHAPES, ELEMENTS } from '../legacy-contract.js';

const SHAPE_KR = { tri: '삼각형', line: '직선', circle: '원', zig: '지그재그', vee: 'V자', arrow: '화살표', spiral: '나선', star: '별' };
const DEFAULT_POOL = [
  { kind: 'shape', weight: 3 }, { kind: 'upgrade', weight: 3 }, { kind: 'sub', weight: 2, minFloor: 2, maxTaken: 1 },
  { kind: 'maxHp', weight: 1.5, amount: 20 }, { kind: 'maxInk', weight: 1.5, amount: 20 }, { kind: 'heal', weight: 1.5, amount: 0.4 },
];
const DEFAULT_TITLES = {
  shape: ['새 룬: {shape}', '{shape} 룬을 배워요. 이제 {spell}을(를) 쓸 수 있어요.'],
  upgrade: ['강화: {spell}', '{spell}의 위력이 강해져요 (최대 3단계).'],
  sub: ['보조 속성: {element}', '{element} 속성을 보조로 얻어요. 주 속성 룬 다음 1초 안에 가까이 그리면 합체 주문이 나가요.'],
  maxHp: ['최대 체력 +{amount}', '최대 체력이 {amount} 늘고 그만큼 회복해요.'],
  maxInk: ['최대 잉크 +{amount}', '최대 잉크가 {amount} 늘어요.'],
  heal: ['회복 {amount%}%', '체력을 최대치의 {amount%}% 회복해요.'],
};
const ICON_KIND = { shape: 'shape', upgrade: 'spell', sub: 'element' };

function cfg(G) {
  const R = G.data.REWARDS;
  if (Array.isArray(R)) return { pool: R, rules: {}, choices: 3 };
  if (R && Array.isArray(R.pool) && R.pool.length) return Object.assign({ rules: {}, choices: 3 }, R);
  return { pool: DEFAULT_POOL, rules: {}, choices: 3 };
}

function fill(G, tpl, c) {
  if (!tpl) return '';
  const sp = c.spellId ? G.spells[c.spellId] : null;
  const ed = c.kind === 'sub' && c.target ? (G.data.ELEMENT_DATA || {})[c.target] : null;
  const names = G.data.SHAPE_NAMES || SHAPE_KR;
  return tpl.replace(/\{(\w+)(%?)\}/g, (m, k, pct) => {
    if (k === 'shape') return names[c.shapeId] || SHAPE_KR[c.shapeId] || c.shapeId || '';
    if (k === 'spell') return sp ? sp.name : '';
    if (k === 'element') return ed ? ed.name : '';
    if (k === 'amount') return String(Math.round((c.amount || 0) * (pct ? 100 : 1) * 10) / 10);
    return m;
  });
}

function make(G, r, kind, target, extra) {
  const c = Object.assign({ id: (r.id || kind) + (target ? ':' + target : ''), kind, target }, extra || {});
  if (r.amount != null && c.amount == null) c.amount = r.amount;
  if (c.amount == null) c.amount = kind === 'heal' ? 0.4 : kind === 'maxHp' || kind === 'maxInk' ? 20 : undefined;
  const t = DEFAULT_TITLES[kind] || ['', ''];
  c.title = fill(G, r.title || t[0], c);
  c.desc = fill(G, r.desc || t[1], c);
  const ik = typeof r.icon === 'string' ? r.icon : ICON_KIND[kind] || 'reward';
  c.icon = { kind: ik, id: ik === 'shape' ? c.shapeId : ik === 'spell' ? c.spellId : ik === 'element' ? (target || G.element) : kind };
  if (target === undefined) delete c.target;
  delete c.shapeId; if (kind !== 'upgrade' && kind !== 'shape') delete c.spellId;
  return c;
}

/** Candidates for one pool entry (empty when invalid now). */
function candidates(G, r, rules) {
  if (r.minFloor && G.floorNo < r.minFloor) return [];
  if (r.maxFloor && G.floorNo > r.maxFloor) return [];
  if (r.maxTaken != null && (G.taken[r.id || r.kind] || 0) >= r.maxTaken) return [];
  const main = G.element, out = [];
  const levels = rules.upgradeLevels || 3;
  switch (r.kind) {
    case 'shape': {
      const list = r.target ? [r.target] : r.targets || SHAPES.filter((s) => s !== 'star');
      for (const s of list) if (G.shapes.indexOf(s) < 0) out.push(make(G, r, 'shape', s, { shapeId: s, spellId: main + '.' + s }));
      break;
    }
    case 'upgrade':
      for (const s of G.shapes) {
        const sp = G.spells[main + '.' + s];
        if (!sp) continue;
        const max = Math.min(levels, (sp.up && sp.up.length) || levels);
        if ((G.upgrades[sp.id] || 0) >= max) continue;
        out.push(make(G, r, 'upgrade', sp.id, { spellId: sp.id, shapeId: s }));
      }
      break;
    case 'sub':
      if (G.sub || (G.floorNo < (r.minFloor || 2))) break;
      out.push(Object.assign(make(G, r, 'sub', undefined), { title: '보조 속성 고르기', desc: (rules.subOffer || 3) + '가지 속성 중 하나를 보조 속성으로 얻어요. 주 속성 룬 다음 1초 안에 가까이 그리면 합체 주문이 나가요.' }));
      break;
    case 'heal':
      if (G.world.player.hp >= G.world.player.maxHp) break;
      out.push(make(G, r, 'heal'));
      break;
    case 'maxHp': case 'maxInk': out.push(make(G, r, r.kind)); break;
    default: break;
  }
  return out;
}

function weightOf(G, r, rules) {
  let w = r.weight == null ? 1 : r.weight;
  const p = G.world.player;
  if (r.kind === 'heal' && rules.healIfBelow && p.hp < p.maxHp * rules.healIfBelow) w *= 3;
  return w;
}

/** opts: {rest, boss}. Returns the choices (3 for chests, by REWARDS.choices). */
export function buildChoices(G, opts) {
  const C = cfg(G), rules = C.rules || {};
  if (opts && opts.boss && Array.isArray(C.boss)) {
    const list = C.boss.filter((b) => b.floor === G.floorNo).flatMap((b) => candidates(G, b, rules).slice(0, 1));
    if (list.length) return list;
  }
  if (opts && opts.rest) {
    const rest = Array.isArray(C.rest) ? C.rest : [{ kind: 'heal', amount: 0.5 }, { kind: 'upgrade' }];
    const out = [];
    for (const r of rest) {
      const c = candidates(G, r, rules);
      if (r.kind === 'upgrade') { shuffle(G, c); out.push(...c.slice(0, 2)); } else if (c.length) out.push(c[0]);
    }
    return out.slice(0, 3);
  }
  const n = C.choices || 3;
  const entries = C.pool.map((r) => ({ r, c: candidates(G, r, rules), w: weightOf(G, r, rules) })).filter((b) => b.c.length && b.w > 0);
  const picked = [], used = new Set();
  const take = (b) => { const c = G.rng.pick(b.c); if (used.has(c.id)) return false; used.add(c.id); picked.push(c); return true; };
  // guarantees
  const sg = rules.shapeGuarantee, ug = rules.subGuarantee;
  const force = [];
  if (sg && G.floorNo === sg.floor && (sg.rooms || []).indexOf(G.roomNo) >= 0) force.push('shape');
  if (ug && G.floorNo === ug.floor && G.roomNo === ug.room) force.push('sub');
  const bag = entries.slice();
  for (const k of force) { const i = bag.findIndex((b) => b.r.kind === k); if (i >= 0) take(bag.splice(i, 1)[0]); }
  while (picked.length < n && bag.length) {
    let tot = 0; for (const b of bag) tot += b.w;
    let x = G.rng.next() * tot, k = 0;
    for (; k < bag.length - 1; k++) { x -= bag[k].w; if (x <= 0) break; }
    take(bag.splice(k, 1)[0]);
  }
  // fill with other targets of already used kinds (e.g. two different shapes) if kinds ran out
  for (const b of entries) for (const c of b.c) { if (picked.length >= n) break; if (!used.has(c.id)) { used.add(c.id); picked.push(c); } }
  return picked;
}

function shuffle(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = G.rng.int(0, i); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

/** Choices for the second step of a 'sub' reward. */
export function subChoices(G) {
  const C = cfg(G), n = (C.rules && C.rules.subOffer) || 3;
  const r = C.pool.find((x) => x.kind === 'sub') || { kind: 'sub' };
  const els = shuffle(G, ELEMENTS.filter((e) => e !== G.element)).slice(0, n);
  return els.map((el) => make(G, r, 'sub', el));
}

/** Applies a choice. Returns follow-up choices (sub pick) or null. */
export function applyChoice(G, c) {
  const p = G.world.player;
  const key = c.id.split(':')[0];
  G.taken[key] = (G.taken[key] || 0) + 1;
  switch (c.kind) {
    case 'shape': if (G.shapes.indexOf(c.target) < 0) { G.shapes.push(c.target); G.emit('learn', c.target); } break;
    case 'upgrade': G.upgrades[c.target] = (G.upgrades[c.target] || 0) + 1; break;
    case 'sub': if (!c.target) return subChoices(G); G.sub = c.target; break;
    case 'maxHp': p.maxHp += c.amount; p.hp += c.amount; break;
    case 'maxInk': p.maxInk += c.amount; p.ink += c.amount; break;
    case 'heal': p.hp = Math.min(p.maxHp, p.hp + p.maxHp * c.amount); break;
    default: break;
  }
  return null;
}

/** HP fraction healed when entering a new floor (REWARDS.floorHeal). */
export function floorHeal(G) { const C = cfg(G); return C.floorHeal || 0; }
