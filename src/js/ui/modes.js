// Game modes for the UI: creates the engine for a mode with feature detection (unknown modes fall back:
// 'daily' → 'run' with the date seed, anything else → the stub engine), plus read-only helpers for foes,
// relics, rewards, the run state and the daily seed. Engine fields outside M1 are all optional here.
import { ELEMENTS, FOES, BOSS_IDS } from '../contract.js';
import { todayKey } from './save.js';
import * as M2 from './stubs/stub-data-m2.js';

export const MODE_NAME = { run: '모험', daily: '오늘의 결투', practice: '연습', tutorial: '튜토리얼', m1: '결투' };
export const RARITY_NAME = { common: '일반', rare: '희귀', epic: '영웅' };

export function dailySeed(app, d = new Date()) {
  const f = app.mods && app.mods.duel && app.mods.duel.dailySeed;
  if (typeof f === 'function') { try { const n = Number(f(d)); if (Number.isFinite(n) && n > 0) return n; } catch { /* fallback */ } }
  return Number(todayKey(d));
}
export function dailyElement(app, seed) {
  const f = app.mods && app.mods.duel && app.mods.duel.dailyElement;
  if (typeof f === 'function') { try { const e = f(seed); if (ELEMENTS.includes(e)) return e; } catch { /* fallback */ } }
  return ELEMENTS[seed % ELEMENTS.length];
}

function unknownMode(e) { return e && /mode/i.test(String(e.message || e)); }

/** createGame for a UI mode. Returns the Game with `uiMode` set; `uiFallback` names a substitute engine path. */
export function createGameFor(app, { mode, element, ascension = 0, foe, seed, checkpoint, easy = false }) {
  const s = app.settings;
  const always = !!s.alwaysIntent;
  const settings = { uiHud: true, alwaysIntent: always, reduceMotion: !!s.reduceMotion };
  if (always || mode === 'practice' || mode === 'tutorial' || mode === 'm1') settings.showIntent = true;
  const base = { art: app.art, data: app.data.raw, element, mode, ascension, settings };
  if (foe) base.foe = foe;
  if (easy && mode !== 'tutorial') base.easy = true;
  if (seed != null) base.seed = seed;
  if (checkpoint) base.checkpoint = checkpoint;
  const tries = [base];
  if (mode === 'daily') tries.push({ ...base, mode: 'run' });
  let err = null;
  for (const opts of tries) {
    try {
      const g = app.mods.createGame(opts);
      g.uiMode = mode; g.uiFallback = opts.mode !== mode ? opts.mode : null;
      return g;
    } catch (e) { err = e; if (!unknownMode(e)) throw e; }
  }
  const stub = app.mods.stubGame;
  if (stub && stub.createGame) {
    console.info(`[ui] mode '${mode}' not in the engine yet, using the stub engine`);
    const g = stub.createGame(base);
    g.uiMode = mode; g.uiFallback = 'stub';
    return g;
  }
  throw err || new Error(`mode ${mode} unavailable`);
}

const floorOf = (id) => [1, 2, 3].find((f) => FOES[f].includes(id)) || 1;

/** Name, floor, boss flag, title and intro line of a foe (data first, then the stub copy). */
export function foeInfo(app, id, intro = null) {
  const D = app.data.raw || {};
  const f = (D.foes && D.foes[id]) || {};
  const x = M2.foeExtras[id] || {};
  const floor = f.floor || floorOf(id);
  const boss = f.boss != null ? !!f.boss : BOSS_IDS.includes(id);
  const i = intro && intro.id === id ? intro : {};
  return {
    id, floor, boss, el: f.el || null,
    name: i.name || f.name || M2.FOE_NAMES[id] || id,
    title: i.title || f.title || x.title || (boss ? `${floor}층 보스` : `${floor}층`),
    intro: i.intro || f.intro || x.intro || '',
  };
}

export const relicTable = (app) => (app.data.raw && app.data.raw.relics) || M2.relics;
export const achievementList = (app) => {
  const a = app.data.raw && app.data.raw.achievements;
  return Array.isArray(a) && a.length ? a : M2.achievements;
};
export const ascensionList = (app) => {
  const a = app.data.raw && app.data.raw.ascension;
  return Array.isArray(a) && a.length > 1 ? a : M2.ascension;
};

export function relicInfo(app, id) {
  const r = relicTable(app)[id];
  return r ? { rarity: 'common', ...r } : { id, name: id, desc: '', rarity: 'common', icon: id };
}

/** Icon canvas element for a reward choice. */
export function rewardIcon(app, ch, element, size = 24) {
  const k = ch.icon && typeof ch.icon === 'object' ? ch.icon : null;
  if (k) return app.icon(k.kind, k.id, size, 'icon');
  if (ch.kind === 'relic' && ch.target && relicTable(app)[ch.target]) return app.icon('relic', ch.target, size, 'icon');
  if (ch.kind === 'rune' || ch.icon === 'shape') return app.icon('shape', ch.target, size, 'icon');
  if (ch.kind === 'upgrade' || ch.icon === 'spell') return app.icon('spell', `${element}.${ch.target}`, size, 'icon');
  if (ch.icon === 'element') return app.icon('element', element, size, 'icon');
  return app.icon('reward', ch.kind === 'heal' ? 'heal' : (ch.icon || ch.kind), size, 'icon');
}
export function rewardRarity(ch) {
  if (ch.rarity) return ch.rarity;
  if (ch.kind === 'rune') return ch.target === 'star' ? 'epic' : 'rare';
  return 'common';
}

/** The run block (contract state.run), derived from floor/duel when the engine predates it. */
export function runState(game) {
  const s = (game && game.state) || {};
  const r = s.run || {};
  return {
    floor: r.floor || s.floor || 1, duel: r.duel || s.duel || 1, duelsPerFloor: r.duelsPerFloor || s.duelsPerFloor || 4,
    hp: r.hp != null ? r.hp : (s.player && s.player.hp), relics: Array.isArray(r.relics) ? r.relics : [], history: r.history || [],
  };
}
