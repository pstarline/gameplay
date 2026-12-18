// STUB — run / tutorial / practice helpers for stub-game.js (contract "M2 additions"): foe order, reward
// choices with relics, reward application, floor advance, tutorial steps. Deterministic per seed.
import { FOES, SHAPES, START_SHAPES, RUNE_NAME } from '../../contract.js';
import * as M2 from './stub-data-m2.js';

export function makeRng(seed = 1) {
  let s = (Number(seed) || 1) % 2147483647; if (s <= 0) s += 2147483646;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  r.pick = (a) => a[Math.floor(r() * a.length)];
  return r;
}

export function foeIdFor(mode, run, opts) {
  if (mode === 'run' || mode === 'daily') return FOES[run.floor][run.duel - 1];
  if (mode === 'tutorial') return 'training_golem';
  return opts.foe || 'grave_knight';
}

export function introOf(data, id) {
  const f = (data && data.foes && data.foes[id]) || {};
  const x = M2.foeExtras[id] || {};
  const boss = !!f.boss;
  return { id, name: f.name || M2.FOE_NAMES[id] || id, title: f.title || x.title || '', intro: f.intro || x.intro || '', boss };
}

/** Three choices: a rune (if any left), a relic, and heal / max HP. Boss of floor 1 always gives the star. */
export function buildChoices(rng, state, data) {
  const run = state.run;
  const relics = (data && data.relics) || M2.relics;
  const shapeName = (sh) => ((data && data.shapeNames) || {})[sh] || RUNE_NAME[sh] || sh;
  if (run.duel === run.duelsPerFloor && run.floor === 1 && !state.shapes.includes('star')) {
    return [{ id: 'boss1.star', kind: 'rune', target: 'star', name: `궁극 룬: ${shapeName('star')}`, desc: '잉크 80 이상일 때 잉크를 모두 써서 궁극기를 시전해요.', icon: 'shape', rarity: 'epic' }];
  }
  const out = [];
  const unknown = SHAPES.filter((s) => !state.shapes.includes(s) && s !== 'star');
  if (unknown.length) {
    const t = rng.pick(unknown);
    out.push({ id: `learn.${t}`, kind: 'rune', target: t, name: `새 룬: ${shapeName(t)}`, desc: `${shapeName(t)} 룬을 배워요.`, icon: 'shape', rarity: 'rare' });
  }
  const free = Object.values(relics).filter((r) => !run.relics.includes(r.id) && (!r.el || r.el === state.element));
  for (let i = 0; out.length < 2 && free.length; i++) {
    const r = free.splice(Math.floor(rng() * free.length), 1)[0];
    out.push({ id: `relic.${r.id}`, kind: 'relic', target: r.id, name: r.name, desc: r.desc, icon: r.icon || r.id, rarity: r.rarity || 'common' });
  }
  out.push(state.player.hp < state.player.maxHp * 0.6
    ? { id: 'heal', kind: 'heal', amount: 0.3, name: '회복 30%', desc: '체력을 최대치의 30% 회복해요.', icon: 'reward', rarity: 'common' }
    : { id: 'maxHp', kind: 'heal', stat: 'maxHp', amount: 15, name: '최대 체력 +15', desc: '최대 체력이 15 늘고 그만큼 회복해요.', icon: 'reward', rarity: 'common' });
  return out.slice(0, 3);
}

export function applyChoice(state, ch, emit) {
  const p = state.player;
  if (!ch) return;
  if (ch.kind === 'rune' && ch.target && !state.shapes.includes(ch.target)) { state.shapes.push(ch.target); emit('learn', ch.target); }
  else if (ch.kind === 'relic' && ch.target) state.run.relics.push(ch.target);
  else if (ch.stat === 'maxHp') { p.maxHp += ch.amount; p.hp += ch.amount; }
  else if (ch.kind === 'heal') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (ch.amount || 0.3));
}

/** Next duel / floor. Returns true when the run is over (victory). */
export function advanceRun(state, emit) {
  const run = state.run;
  run.duel++;
  if (run.duel > run.duelsPerFloor) {
    emit('floorClear', run.floor);
    if (run.floor >= 3) return true;
    run.floor++; run.duel = 1;
    const p = state.player; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
  }
  state.floor = run.floor; state.duel = run.duel;
  return false;
}

export function tutorialSteps(data) {
  const t = data && Array.isArray(data.tutorial) && data.tutorial.length ? data.tutorial : M2.tutorial;
  return t.map((x) => ({ move: x.move || null, expect: x.expect || null, text: x.text || '' }));
}

export const startShapes = (mode) => (mode === 'run' || mode === 'daily' ? START_SHAPES.slice() : mode === 'tutorial' ? START_SHAPES.slice() : SHAPES.slice());
