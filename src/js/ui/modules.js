// Loads the other teams' modules with a dynamic import, and falls back to the local stubs
// (src/js/ui/stubs/*) only when a real module is missing or fails to import.
// After the lead's merge the real modules import fine and the stubs are never loaded.
// `?stub=all` or `?stub=game,input,art,data` forces stubs (deterministic e2e runs).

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

/**
 * @param {(p:number, label:string)=>void} progress
 * @returns {Promise<{DATA, scoreQuiz, tieBreak, loadArt, createInput, drawTrail, drawStick, createGame, stubs:string[]}>}
 */
export async function loadModules(progress = () => {}) {
  const stubs = [];
  progress(0.05, '데이터를 읽는 중');
  const data = await tryImport('data', '../../data/index.js', './stubs/stub-data.js', (m) => {
    if (!m.DATA || !m.DATA.ELEMENT_DATA || !m.DATA.SPELLS) return null;
    return m;
  });
  if (data.stub) stubs.push('data');
  let { scoreQuiz, tieBreak } = data.mod.DATA;
  if (!scoreQuiz || !tieBreak) {
    const q = await tryImport('data', '../../data/quiz.js', './stubs/stub-data.js',
      (m) => (m.scoreQuiz && m.tieBreak ? m : null));
    scoreQuiz = scoreQuiz || q.mod.scoreQuiz;
    tieBreak = tieBreak || q.mod.tieBreak;
  }

  progress(0.2, '그림 도구를 준비하는 중');
  const art = await tryImport('art', '../art/index.js', './stubs/stub-art.js', (m) => (m.loadArt ? m : null));
  if (art.stub) stubs.push('art');

  progress(0.3, '입력 장치를 준비하는 중');
  const input = await tryImport('input', '../input/index.js', './stubs/stub-input.js', (m) => (m.createInput ? m : null));
  if (input.stub) stubs.push('input');
  const trail = await tryImport('input', '../input/trail.js', './stubs/stub-trail.js',
    (m) => (m.drawTrail ? m : null));

  progress(0.4, '세계를 준비하는 중');
  const game = await tryImport('game', '../core/game.js', './stubs/stub-game.js', (m) => (m.createGame ? m : null));
  if (game.stub) stubs.push('game');

  return {
    DATA: data.mod.DATA,
    scoreQuiz,
    tieBreak,
    loadArt: art.mod.loadArt,
    createInput: input.mod.createInput,
    drawTrail: trail.mod.drawTrail,
    drawStick: trail.mod.drawStick || (() => {}),
    createGame: game.mod.createGame,
    stubs,
  };
}
