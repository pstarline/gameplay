// Read-only view of DATA for the UI. Accepts the v2 shape from the contract (DATA.elements[el],
// DATA.spells[el][shape], DATA.quiz, DATA.strings) and falls back to the v1 shape (ELEMENT_DATA,
// SPELLS, QUESTIONS), so the UI keeps working whichever data module is present.
import { ELEMENTS, SHAPES, ROLE_OF, ROLE_NAME } from '../contract.js';

const FALLBACK_COLORS = { main: '#f6c84c', light: '#fff0b0', dark: '#6a4a10', glow: '#fff8d0' };

export function mixHex(hex, to, k) {
  const p = (h) => { const s = String(h || '#888888').replace('#', ''); const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s; const n = parseInt(f, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const a = p(hex), b = p(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
}

export function createDataView(DATA = {}, art = null) {
  const v2el = DATA.elements && typeof DATA.elements === 'object' ? DATA.elements : null;
  const v1el = DATA.ELEMENT_DATA || null;
  const cache = {};

  function element(id) {
    if (!id) return null;
    if (cache[id]) return cache[id];
    const e = (v2el && v2el[id]) || (v1el && v1el[id]);
    if (!e) return null;
    let colors = e.colors || null;
    if (!colors && art && art.palette) { try { colors = art.palette(id); } catch { colors = null; } }
    if (!colors && e.color) colors = { main: e.color, light: mixHex(e.color, '#ffffff', 0.5), dark: mixHex(e.color, '#000000', 0.55), glow: mixHex(e.color, '#ffffff', 0.7) };
    colors = { ...FALLBACK_COLORS, ...(colors || {}) };
    const rule = e.rule && typeof e.rule === 'object' ? e.rule : { name: e.rule || '', desc: e.ruleDesc || '' };
    cache[id] = {
      id, name: e.name || id, colors,
      ruleName: rule.name || '', ruleDesc: rule.desc || e.ruleDesc || '',
      style: e.style || '', blurb: e.quizBlurb || e.blurb || '',
    };
    return cache[id];
  }

  function spell(el, shape) {
    let s = null;
    if (DATA.spells && DATA.spells[el] && DATA.spells[el][shape]) s = DATA.spells[el][shape];
    else if (Array.isArray(DATA.SPELLS)) s = DATA.SPELLS.find((sp) => sp.id === `${el}.${shape}`) || DATA.SPELLS.find((sp) => sp.element === el && sp.shape === shape);
    const role = ROLE_OF[shape];
    return {
      id: `${el}.${shape}`, el, shape, role, roleName: ROLE_NAME[role] || '',
      name: (s && s.name) || ROLE_NAME[role] || shape, chant: (s && s.chant) || '', desc: (s && s.desc) || '', ink: s && Number.isFinite(s.ink) ? s.ink : null,
    };
  }

  const quiz = DATA.quiz && !Array.isArray(DATA.quiz) && typeof DATA.quiz === 'object' ? DATA.quiz : {};
  const questions = quiz.questions || quiz.QUESTIONS || (Array.isArray(DATA.quiz) ? DATA.quiz : null) || DATA.QUESTIONS || [];
  const strings = DATA.strings || DATA.STRINGS || {};

  return {
    raw: DATA,
    elements: ELEMENTS.filter((id) => element(id)),
    element,
    spell,
    spells: (el) => SHAPES.map((s) => spell(el, s)),
    questions,
    scoreQuiz: quiz.scoreQuiz || DATA.scoreQuiz || null,
    tieBreak: quiz.tieBreak || DATA.tieBreak || null,
    duelStrings: (strings && strings.DUEL) || {},
    foeName: (id) => (DATA.foes && DATA.foes[id] && DATA.foes[id].name) || null,
  };
}
