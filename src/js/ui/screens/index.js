// Registers every scene and the app-level navigation helpers.
import { loadingScene, titleScene, confirmScene } from './title.js';
import { quizScene } from './quiz.js';
import { resultScene } from './result.js';
import { browserScene } from './browser.js';
import { playScene } from './play.js';
import { rewardScene, pauseScene } from './overlays.js';
import { settingsScene } from './settings.js';
import { resultsScene } from './results.js';
import { codexScene } from './codex.js';

export function registerScenes(scenes) {
  scenes.register('loading', loadingScene);
  scenes.register('title', titleScene);
  scenes.register('confirm', confirmScene);
  scenes.register('quiz', quizScene);
  scenes.register('result', resultScene);
  scenes.register('browser', browserScene);
  scenes.register('run', (app, p) => playScene(app, { ...p, mode: 'run' }));
  scenes.register('practice', (app, p) => playScene(app, { ...p, mode: 'practice' }));
  scenes.register('reward', rewardScene);
  scenes.register('pause', pauseScene);
  scenes.register('settings', settingsScene);
  scenes.register('results', resultsScene);
  scenes.register('codex', codexScene);
}

/** Starts (or continues) a run; replaces the whole stack. */
export function startRun(app, { element, sub = null, checkpoint = null, seed, upgrades } = {}) {
  app.scenes.go('run', { element, sub, checkpoint, seed, upgrades });
}
