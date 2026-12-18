// Registers every scene. Flow: title → quiz → reveal → duel (+ hint / pause) → outcome.
import { loadingScene, confirmScene } from './title.js';
import { homeScene } from './home.js';
import { quizScene } from './quiz.js';
import { resultScene } from './result.js';
import { pickerScene } from './picker.js';
import { duelScene } from './duel.js';
import { pauseScene, hintScene, outcomeScene } from './overlays.js';
import { settingsScene } from './settings.js';
import { introScene, rewardScene, floorClearScene, runSetupScene } from './run.js';
import { summaryScene } from './summary.js';
import { practiceScene } from './practice.js';
import { bookScene } from './book.js';
import { achvScene } from './achv.js';

export function registerScenes(scenes) {
  scenes.register('loading', loadingScene);
  scenes.register('title', homeScene);
  scenes.register('confirm', confirmScene);
  scenes.register('quiz', quizScene);
  scenes.register('reveal', resultScene);
  scenes.register('picker', pickerScene);
  scenes.register('duel', duelScene);
  scenes.register('pause', pauseScene);
  scenes.register('hint', hintScene);
  scenes.register('outcome', outcomeScene);
  scenes.register('settings', settingsScene);
  scenes.register('intro', introScene);
  scenes.register('reward', rewardScene);
  scenes.register('floorClear', floorClearScene);
  scenes.register('runSetup', runSetupScene);
  scenes.register('summary', summaryScene);
  scenes.register('practice', practiceScene);
  scenes.register('book', bookScene);
  scenes.register('achv', achvScene);
}
