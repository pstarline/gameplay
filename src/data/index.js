// 룬 캐스터 — data entry point (DUEL team).
// v2 keys (contract.js): elements, spells, foes, rewards, quiz, strings.
// v1 keys (ELEMENT_DATA, SPELLS, ENEMIES, …) stay exported until the UI and the old engine
// (src/js/core) have moved off them. M2: drop the v1 files and keys.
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
import { ELEMENTS_V2 } from './duel/elements.js';
import { SPELLS_V2, SPELL_V2_BY_ID } from './duel/spells.js';
import { FOES_V2 } from './duel/foes.js';
import { REWARDS_V2, SHAPE_NAMES_V2 } from './duel/rewards.js';
import { DUEL_STRINGS } from './duel/strings.js';
import { RELICS, RARITY_WEIGHT, RARITY_NAME } from './duel/relics.js';
import { ASCENSION, EASY, TUTORIAL } from './duel/meta.js';
import { ACHIEVEMENTS } from './duel/achievements.js';

const quiz = { questions: QUESTIONS, QUESTIONS, scoreQuiz, tieBreak };

export const DATA = {
  // v2
  elements: ELEMENTS_V2,
  spells: SPELLS_V2,
  spellById: SPELL_V2_BY_ID,
  foes: FOES_V2,
  rewards: REWARDS_V2,
  shapeNames: SHAPE_NAMES_V2,
  relics: RELICS,
  rarityWeight: RARITY_WEIGHT,
  rarityName: RARITY_NAME,
  ascension: ASCENSION,
  easy: EASY,
  tutorial: TUTORIAL,
  achievements: ACHIEVEMENTS,
  quiz,
  strings: { ...STRINGS, DUEL: DUEL_STRINGS },
  // v1 (legacy)
  ELEMENT_DATA, SPELLS, ENEMIES, BOSSES, FLOORS, REWARDS, COMBOS, REACTIONS, QUESTIONS,
  STRINGS, SPELL_BY_ID, SHAPE_NAMES, HEALER, scoreQuiz, tieBreak,
};

export {
  ELEMENT_DATA, SPELLS, SPELL_BY_ID, ENEMIES, HEALER, BOSSES, FLOORS, REWARDS, SHAPE_NAMES,
  COMBOS, REACTIONS, QUESTIONS, scoreQuiz, tieBreak, STRINGS,
  ELEMENTS_V2, SPELLS_V2, SPELL_V2_BY_ID, FOES_V2, REWARDS_V2, SHAPE_NAMES_V2, DUEL_STRINGS,
};
