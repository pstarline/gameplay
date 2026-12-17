// 룬 캐스터 — spell builder helpers (design team).
// Descriptions are written as templates so the numbers in the Korean text always match the data:
//   {dmg}            → p.dmg            {summon.hp} → p.summon.hp
//   {burn}           → status 'burn' power, {burn.dur} → its duration, {burn.chance%} → percent
//   {slow%}          → p.slow × 100     (append % to any path for a percentage)
import { KIND_OF } from '../js/legacy-contract.js';

/** Default upgrade curve: damage (or shield/heal for wards) multiplier at upgrade level 1..3. */
export const UP = Object.freeze([1.25, 1.5, 1.8]);

/** Status entry: {id, power?, dur, chance?}. */
export function st(id, power, dur, chance) {
  const s = { id, dur };
  if (power != null) s.power = power;
  if (chance != null && chance < 1) s.chance = chance;
  return s;
}

function fmt(v, pct) {
  if (typeof v !== 'number') return String(v);
  const n = pct ? v * 100 : v;
  return String(Math.round(n * 10) / 10);
}

function resolve(spell, path) {
  const [head, sub] = path.split('.');
  const status = (spell.status || []).find((s) => s.id === head);
  if (status) return status[sub || 'power'] ?? status.dur;
  let v = spell.p[head];
  if (sub != null) v = v == null ? undefined : v[sub];
  return v;
}

/** Fill a description template from the spell's own data. Throws on unknown placeholders. */
export function fill(spell, tpl) {
  return tpl.replace(/\{([\w.]+?)(%?)\}/g, (_, path, pct) => {
    const v = resolve(spell, path);
    if (v == null) throw new Error(`spell ${spell.id}: desc placeholder {${path}} has no value`);
    return fmt(v, pct === '%');
  });
}

/**
 * Build one element's 8 spells.
 * defs: {shape: [name, cost, p, {status?, perfect?, up?}, descTemplate]}
 */
export function element(el, defs) {
  return Object.entries(defs).map(([shape, [name, cost, p, extra, tpl]]) => {
    const kind = KIND_OF[shape];
    const spell = {
      id: `${el}.${shape}`, element: el, shape, name, kind, cost, p,
      vfx: `${el}.${kind}`, sfx: `cast.${el}`, up: (extra && extra.up) || UP.slice(),
    };
    if (extra && extra.status) spell.status = extra.status;
    if (extra && extra.perfect) spell.perfect = extra.perfect;
    spell.desc = fill(spell, tpl);
    return spell;
  });
}
