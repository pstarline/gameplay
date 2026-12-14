// 룬 캐스터 — data entry point (design team). Contract keys + extras (STRINGS, scoreQuiz, tieBreak, …).
import { ELEMENT_DATA } from './elements.js';
import { SPELLS, SPELL_BY_ID } from './spells.js';
import { ENEMIES, HEALER } from './enemies.js';
import { BOSSES } from './bosses.js';
import { FLOORS } from './floors.js';
import { REWARDS, SHAPE_NAMES } from './rewards.js';
import { COMBOS } from './combos.js';
import { REACTIONS } from './reactions.js';
import { QUESTIONS, scoreQuiz, tieBreak } from './quiz.js';
import { STRINGS } from './strings.js';

export const DATA = {
  ELEMENT_DATA, SPELLS, ENEMIES, BOSSES, FLOORS, REWARDS, COMBOS, REACTIONS, QUESTIONS,
  // extras
  STRINGS, SPELL_BY_ID, SHAPE_NAMES, HEALER, scoreQuiz, tieBreak,
};

export {
  ELEMENT_DATA, SPELLS, SPELL_BY_ID, ENEMIES, HEALER, BOSSES, FLOORS, REWARDS, SHAPE_NAMES,
  COMBOS, REACTIONS, QUESTIONS, scoreQuiz, tieBreak, STRINGS,
};
