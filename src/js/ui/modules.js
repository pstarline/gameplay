// Loads the other teams' modules with a dynamic import and falls back to the local stubs
// (src/js/ui/stubs/*) only when a real module is missing or fails to import.
// `?stub=all` or `?stub=game,input,art,data` forces stubs (deterministic e2e runs).
// Art is feature-detected: any duel function the real art module lacks is borrowed from the stub art.

const forced = (() => {
  try {
    const v = new URLSearchParams(location.search).get('stub');
    if (!v) return new Set();
    return new Set(v === 'all' ? ['game', 'input', 'art', 'data'] : v.split(','));
  } catch { return new Set(); }
})();

async function tryImport(key, realPath, stubPath, pick) {
  if (!forced.has(key)) {
    try {
      const m = await import(realPath);
      const v = pick(m);
      if (v) return { mod: v, stub: false };
      console.info(`[rune-caster] ${realPath}: expected exports missing, using stub`);
    } catch (err) {
      console.info(`[rune-caster] ${realPath} not available (${err && err.message}), using stub`);
    }
  }
  const m = await import(stubPath);
  return { mod: pick(m), stub: true };
}

/** Duel art functions the UI and engine rely on; missing ones come from the stub art. */
export const ART_DUEL_FNS = ['drawArena', 'drawFoe', 'foeSize', 'drawHands', 'padArt'];
const ART_BASE_FNS = ['palette', 'icon', 'portrait', 'logo', 'has', 'vfx'];

/** Returns art with every duel function present; records which ones were borrowed. */
export function patchArt(art, fallback) {
  const borrowed = [];
  const out = art || {};
  for (const k of [...ART_BASE_FNS, ...ART_DUEL_FNS]) {
    if (typeof out[k] !== 'function' && fallback && typeof fallback[k] === 'function') {
      out[k] = fallback[k];
      borrowed.push(k);
    }
  }
  out.uiBorrowed = borrowed;
  return out;
}

/**
 * @param {(p:number, label:string)=>void} progress
 * @returns {Promise<{DATA, loadArt, createInput, createGame, stubs:string[]}>}
 */
export async function loadModules(progress = () => {}) {
  const stubs = [];
  progress(0.05, '데이터를 읽는 중');
  const data = await tryImport('data', '../../data/index.js', './stubs/stub-data.js', (m) => {
    const D = m.DATA;
    if (!D) return null;
    if ((D.elements && D.spells) || (D.ELEMENT_DATA && D.SPELLS)) return m;
    return null;
  });
  if (data.stub) stubs.push('data');

  progress(0.2, '그림 도구를 준비하는 중');
  const art = await tryImport('art', '../art/index.js', './stubs/stub-art.js', (m) => (m.loadArt ? m : null));
  if (art.stub) stubs.push('art');

  progress(0.3, '주문서를 펼치는 중');
  const input = await tryImport('input', '../input/index.js', './stubs/stub-input.js', (m) => (m.createInput ? m : null));
  if (input.stub) stubs.push('input');

  progress(0.4, '결투장을 준비하는 중');
  const game = await tryImport('game', '../duel/index.js', './stubs/stub-game.js', (m) => (m.createGame ? m : null));
  if (game.stub) stubs.push('game');

  const loadArt = async () => {
    const stubArt = await import('./stubs/stub-art.js');
    let a = null;
    try { a = await art.mod.loadArt(); } catch (e) { console.warn('[rune-caster] art failed, using stub', e); stubs.push('art'); }
    const fallback = await stubArt.loadArt();
    if (!a) return patchArt(fallback, null);
    const patched = patchArt(a, fallback);
    if (patched.uiBorrowed.length) console.info(`[rune-caster] art fallbacks: ${patched.uiBorrowed.join(', ')}`);
    return patched;
  };

  // the stub engine stays at hand: modes the real engine does not have yet (e.g. 'tutorial') fall back to it
  const stubGame = game.stub ? game.mod : await import('./stubs/stub-game.js').catch(() => null);

  return {
    DATA: data.mod.DATA,
    loadArt,
    createInput: input.mod.createInput,
    createGame: game.mod.createGame,
    duel: game.mod,
    stubGame,
    stubs,
  };
}
