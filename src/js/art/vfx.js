// VFX registry: Art.vfx(key) → {draw(ctx, fx, t)}. Never throws; unknown keys fall back.
import { buildParticles, prog } from './vfx-kit.js';
import { BOLT, PIERCE } from './vfx-bolt.js';
import { SLASH, CHAIN } from './vfx-slash.js';
import { WARD, TRAP } from './vfx-ward.js';
import { FIELD, ULT } from './vfx-field.js';
import { MISC, hit, eproj, combo, reaction, generic } from './vfx-misc.js';
import { ELEMENT_LIST } from './palette.js';

const KIND_TABLES = { bolt: BOLT, pierce: PIERCE, slash: SLASH, chain: CHAIN, ward: WARD, trap: TRAP, field: FIELD, ult: ULT };
export const VFX_KINDS = Object.keys(KIND_TABLES);

export function createVfx(errors = { count: 0, last: null }) {
  buildParticles(['arcane']);
  const cache = new Map();
  const wrap = (fn) => ({
    draw(ctx, fx, t) {
      if (!ctx || !fx) return;
      ctx.save();
      try { fn(ctx, fx, t || 0, prog(fx)); } catch (e) { errors.count++; errors.last = e; /* rendering must never throw */ }
      ctx.restore();
    },
  });
  const resolve = (key) => {
    const k = String(key || '');
    const dot = k.indexOf('.'), head = dot < 0 ? k : k.slice(0, dot), tail = dot < 0 ? '' : k.slice(dot + 1);
    if (ELEMENT_LIST.includes(head)) {
      const tab = KIND_TABLES[tail];
      if (tab && tab[head]) return tab[head];
      if (SHAPE_KIND[tail] && KIND_TABLES[SHAPE_KIND[tail]][head]) return KIND_TABLES[SHAPE_KIND[tail]][head]; // 'fire.tri' also works
      return generic(head);
    }
    if (head === 'hit') return hit(ELEMENT_LIST.includes(tail) ? tail : 'arcane');
    if (head === 'eproj') return eproj(ELEMENT_LIST.includes(tail) ? tail : 'shadow');
    if (head === 'combo') return combo(tail);
    if (head === 'reaction') return reaction(tail);
    if (MISC[k]) return MISC[k];
    return generic('arcane');
  };
  return function vfx(key) {
    let v = cache.get(key);
    if (!v) { v = wrap(resolve(key)); cache.set(key, v); }
    return v;
  };
}
const SHAPE_KIND = { tri: 'bolt', line: 'slash', circle: 'ward', zig: 'chain', vee: 'trap', arrow: 'pierce', spiral: 'field', star: 'ult' };
