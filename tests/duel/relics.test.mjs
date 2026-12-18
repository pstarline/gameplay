// Relics: rewards offer them with rarity (own element only), picking one applies its mods in the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS } from '../../src/js/contract.js';
import { createGame } from '../../src/js/duel/index.js';
import { applyReward, buildRewards } from '../../src/js/duel/run.js';
import { DATA, duel, step, cast, stepIntentTo, record } from './helpers.mjs';

const give = (G, id) => applyReward(G, { kind: 'relic', target: id });

test('every relic changes the mod table it promises', () => {
  for (const r of Object.values(DATA.relics)) {
    const { G } = duel(r.el || 'fire');
    give(G, r.id);
    assert.ok(G.relics.includes(r.id), r.id);
    for (const [k, v] of Object.entries(r.mods)) {
      if (k === 'rule') for (const [rk, rv] of Object.entries(v)) assert.equal(G.mods.rule[rk], rv, `${r.id} rule.${rk}`);
      else assert.equal(G.mod(k), v, `${r.id} ${k}`);
    }
  }
});

test('reward choices: rarity on every card, relic cards carry target, only own-element relics', () => {
  for (const el of ELEMENTS) {
    const game = createGame({ data: DATA, element: el, mode: 'run', seed: 11 });
    const G = game._G;
    for (let k = 0; k < 30; k++) {
      G.state.duel = 2; // not a boss
      for (const c of buildRewards(G)) {
        assert.ok(['common', 'rare', 'epic'].includes(c.rarity), JSON.stringify(c));
        assert.ok(/[가-힣]/.test(c.name) && /[가-힣]/.test(c.desc), c.id);
        if (c.kind === 'relic') {
          const r = DATA.relics[c.target];
          assert.ok(r && (!r.el || r.el === el), `${el} offered ${c.target}`);
          assert.equal(c.rarity, r.rarity);
        }
      }
    }
  }
});

test('stat relics: max HP / ink on pickup; checkpoint keeps relics', () => {
  const game = createGame({ data: DATA, element: 'arcane', mode: 'run', seed: 2 });
  const G = game._G, p = game.state.player;
  give(G, 'thick_vellum'); give(G, 'star_inkwell');
  assert.equal(p.maxHp, 115);
  assert.equal(p.maxInk, 120);
  give(G, 'thick_vellum');
  assert.equal(p.maxHp, 115, 'no duplicates');
  assert.deepEqual(game.state.run.relics, ['thick_vellum', 'star_inkwell']);
});

test('damage relics: whetstone, archmage seal, hunter mark, last stand', () => {
  const hit = (ids, setup) => {
    const s = duel('ice');
    for (const id of ids) give(s.G, id);
    if (setup) setup(s);
    const hp = s.st.enemy.hp;
    cast(s.game, s.inp, 'flick'); step(s.game, s.inp, 0.6);
    return hp - s.st.enemy.hp;
  };
  const base = hit([]);
  assert.ok(Math.abs(hit(['whetstone']) / base - 1.15) < 0.01);
  assert.ok(Math.abs(hit(['archmage_seal']) / base - 1.15) < 0.01);
  assert.ok(Math.abs(hit(['hunter_mark']) / base - 2) < 0.01, 'first hit doubled');
  assert.ok(Math.abs(hit(['hunter_mark'], (s) => { s.G.duelHit = true; }) / base - 1) < 0.01, 'only the first');
  assert.ok(Math.abs(hit(['last_stand'], (s) => { s.st.player.hp = 30; }) / base - 1.35) < 0.01);
});

test('defence relics: hourglass widens the parry, grail heals on parry, thorn mail reflects blocked damage', () => {
  const s = duel('fire');
  give(s.G, 'hourglass'); give(s.G, 'grail'); give(s.G, 'thorn_mail');
  const log = record(s.game, ['parry']);
  s.G.startMove('slash');
  stepIntentTo(s.game, s.inp, s.st.enemy.intent.tell - 0.45); // outside 0.4, inside 0.48
  s.st.player.hp = 50;
  cast(s.game, s.inp, 'circle'); step(s.game, s.inp, 0.6);
  assert.equal(log.length, 1, 'parried at 0.45 s');
  assert.ok(s.st.player.hp >= 54, 'grail heals');
  const t = duel('fire');
  give(t.G, 'thorn_mail');
  t.G.startMove('slash');
  stepIntentTo(t.game, t.inp, 0.05);
  cast(t.game, t.inp, 'circle');
  const hp = t.st.enemy.hp;
  step(t.game, t.inp, t.st.enemy.intent.tell);
  assert.ok(t.st.enemy.hp < hp, 'blocked damage goes back');
});

test('phoenix feather: survive one killing blow at 30% HP', () => {
  const s = duel('earth');
  give(s.G, 'phoenix');
  s.st.player.hp = 1;
  s.G.startMove('slash');
  step(s.game, s.inp, s.st.enemy.intent.tell + 0.1);
  assert.equal(s.st.over, null);
  assert.equal(s.st.player.hp, 30);
  assert.equal(s.game.stats.revived, true);
  s.st.player.hp = 1;
  s.G.ai.phase = 'idle'; s.G.ai.timer = 1e9;
  s.G.startMove('slash');
  step(s.game, s.inp, s.st.enemy.intent.tell + 0.1);
  assert.equal(s.st.over, 'death', 'only once');
});

test('ink relics and element rule relics', () => {
  const s = duel('lightning');
  give(s.G, 'bell');
  s.G.startMove('rite');
  step(s.game, s.inp, s.st.enemy.intent.tell + 0.5);
  s.st.player.ink = 20;
  cast(s.game, s.inp, 'line');
  assert.ok(s.st.player.ink > 20 - s.G.spell('line').ink + 11, 'bell refunds ink on interrupt');
  // light: sun lamp fills radiance at 2 (rule rebuilt at the next duel)
  const game = createGame({ data: DATA, element: 'light', mode: 'run', seed: 1 });
  give(game._G, 'sun_lamp');
  game._G.state.enemy.hp = 0.01; game._G.bolts.push({ t: 0, life: 0, spell: game._G.spell('flick'), q: 'good', dmg: 50, mul: 1 });
  const idle = { drawing: false, poll: () => [] };
  game.update(0.01, idle); game.update(0.01, idle);
  game.chooseReward(0);
  assert.equal(game._G.rule.p.max, 2);
  game.update(0.01, idle);
  assert.equal(game.state.player.rule.max, 2);
});
