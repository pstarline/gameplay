// Wires a duel Game to the audio facade: every engine event → SFX/haptics/ducking, plus the music
// context (floor/boss/tutorial track, ambience, adaptive intensity from HP, boss phase 2).
import { BOSS_IDS, THEMES } from '../contract.js';

const RARITY = { common: 0, rare: 1, epic: 2 };
const RULE = {
  beat: ['beat'], overheat: ['status', { id: 'burn' }], freeze: ['status', { id: 'freeze' }], refund: ['status', { id: 'chill' }],
  full: ['perfect'], heal: ['learn'], price: ['status', { id: 'poison' }],
};

/** Music track + ambience theme for the duel the game is on now. */
export function duelContext(game) {
  const st = (game && game.state) || {};
  const floor = Math.min(3, Math.max(1, st.floor || 1));
  const theme = THEMES[floor];
  if (st.tutorial || st.mode === 'tutorial') return { track: 'tutorial', theme, boss: false, floor };
  const e = st.enemy;
  const foe = game && game._G && game._G.foe;
  const boss = !!((e && BOSS_IDS.includes(e.id)) || (foe && foe.boss));
  return { track: boss ? `boss${floor}` : theme, theme, boss, floor };
}

/** Target music intensity 0..1 from the duel state (boss, low HP, enemy nearly down, phase 2). */
export function duelIntensity(game, ctx) {
  const st = (game && game.state) || {};
  const p = st.player; const e = st.enemy;
  let I = ctx && ctx.boss ? 0.55 : 0.32 + 0.06 * Math.max(0, (st.duel || 1) - 1);
  if (p && p.maxHp > 0) { const r = p.hp / p.maxHp; if (r < 0.5) I += (0.5 - r) * 0.9; }
  if (e && e.maxHp > 0 && e.hp / e.maxHp < 0.25) I += 0.1;
  if (e && e.phase >= 2) I = Math.max(I, 0.8);
  return Math.min(1, Math.max(0, I));
}

export function bindGame(api, game, element) {
  let ctx = duelContext(game);
  let lastBossIntro = -1e9;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  const bossIntro = () => {
    if (now() - lastBossIntro < 4) return;
    lastBossIntro = now();
    api.play('bossIntro'); api.haptic('bossPhase');
  };
  const refresh = (force) => {
    const next = duelContext(game);
    if (force || next.track !== ctx.track || next.theme !== ctx.theme) {
      ctx = next;
      api._setDuelContext(ctx);
      api.setPhase(1);
    }
    api.setIntensity(duelIntensity(game, ctx));
  };

  const on = {
    cast: (spell, g, outcome) => {
      const role = (spell && spell.role) || 'attack';
      api.play('cast', { element: (spell && (spell.el || spell.element)) || element, role, quality: g && g.quality });
      if (outcome === 'wrong') api.play('wrong');
      if (role === 'ult') api.duck(0.35, 1.1, 0.6);
    },
    fizzle: () => api.play('fizzle'),
    hit: (dmg, crit) => api.play('hit', { crit }),
    hurt: () => { api.play('hurt'); api.haptic('hurt'); refresh(); },
    parry: () => { api.play('parry'); api.haptic('parry'); api.duck(0.6, 0.25, 0.4); },
    block: (leak) => api.play('block', { leak }),
    reflect: (perfect) => {
      api.play('reflect', { perfect }); api.haptic(perfect ? 'perfect' : 'parry');
      if (perfect) api.duck(0.55, 0.3, 0.5);
    },
    interrupt: (perfect) => { api.play('interrupt', { perfect }); if (perfect) api.duck(0.6, 0.25, 0.4); },
    guardBreak: () => { api.play('guardBreak'); api.duck(0.6, 0.3, 0.5); },
    feint: () => api.play('feint'),
    telegraph: (move) => api.play('telegraph', { kind: move && (move.kind || move) }),
    stagger: () => api.play('stagger'),
    status: (id) => api.play('status', { id }),
    rule: (el, what) => { const r = RULE[what]; if (r) api.play(r[0], r[1]); },
    combo: (n) => { if (n && n % 5 === 0) api.play('combo', { n }); },
    duelStart: () => { refresh(true); if (ctx.boss) bossIntro(); },
    bossIntro: () => bossIntro(),
    duelWin: () => { api.play('duelWin'); api.duck(0.5, 0.8, 0.6); },
    reward: (choices) => {
      let best = 'common';
      for (const c of choices || []) if (c && (RARITY[c.rarity] || 0) > RARITY[best]) best = c.rarity;
      api.play('rarity', { rarity: best });
    },
    learn: () => { api.play('learn'); api.haptic('learn'); api.duck(0.5, 0.8, 0.5); },
    bossPhase: (n) => { api.play('bossPhase'); api.haptic('bossPhase'); api.setPhase(n || 2); api.duck(0.35, 1, 0.6); refresh(); },
    floorClear: () => api.play('floorClear'),
    tutorial: () => api.play('tutorial.step'),
    // run over: the stinger owns the moment; duel music stays silent until the scene changes
    victory: () => { api.play('victory'); api._setDuelContext({ ...ctx, track: null, theme: null }); },
    death: () => { api.play('death'); api.haptic('death'); api._setDuelContext({ ...ctx, track: null, theme: null }); },
  };
  for (const [ev, fn] of Object.entries(on)) game.on(ev, fn);
  api._setDuelContext(ctx);
  refresh();
  const poll = setInterval(() => { if (!game.state || !game.state.over) refresh(); }, 400);
  if (poll && poll.unref) poll.unref();

  return () => {
    clearInterval(poll);
    for (const [ev, fn] of Object.entries(on)) game.off(ev, fn);
    api._setDuelContext(null);
    api.setPhase(1);
    api.setIntensity(0.5);
  };
}
