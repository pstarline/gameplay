// Registers every scene. Flow: title → quiz → reveal → duel (+ hint / pause) → outcome.
import { loadingScene, titleScene, confirmScene } from './title.js';
import { quizScene } from './quiz.js';
import { resultScene } from './result.js';
import { pickerScene } from './picker.js';
import { duelScene } from './duel.js';
import { pauseScene, hintScene, outcomeScene } from './overlays.js';
import { settingsScene } from './settings.js';

export function registerScenes(scenes) {
  scenes.register('loading', loadingScene);
  scenes.register('title', titleScene);
  scenes.register('confirm', confirmScene);
  scenes.register('quiz', quizScene);
  scenes.register('reveal', resultScene);
  scenes.register('picker', pickerScene);
  scenes.register('duel', duelScene);
  scenes.register('pause', pauseScene);
  scenes.register('hint', hintScene);
  scenes.register('outcome', outcomeScene);
  scenes.register('settings', settingsScene);
}
