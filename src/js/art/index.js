// Art API (see src/js/contract.js). Everything is generated procedurally (no image files).
// Duel art (contract v2): drawArena, drawFoe, foeSize, drawHands, padArt, vfx duel keys.
// v1 API kept: palette, icon, portrait, logo, vfx, has (+ legacy top-down sprites/tiles, built lazily).
import { SpriteBank } from './sprites.js';
import { palette, ELEMENT_LIST } from './palette.js';
import { buildWizard } from './wizard.js';
import { buildTiles, drawTile } from './tiles.js';
import { buildProps } from './props.js';
import { buildEnemy } from './enemy-kit.js';
import { CRYPT_ENEMIES } from './enemies-crypt.js';
import * as LIB from './enemies-library.js';
import * as TOWER from './enemies-tower.js';
import { crypt_spider, mirror_librarian, star_eater, golem } from './bosses.js';
import { createVfx } from './vfx.js';
import { drawStatus } from './status.js';
import { createIcons } from './icons.js';
import { createFoes } from './foes.js';
import { drawArena, arenaPlate } from './arena.js';
import { drawHands, warmHands, staffTip, HAND_ANIMS } from './hands.js';
import { padArt } from './pad.js';
import { keyArt } from './keyart.js';
import { makeCanvas, ctx2d } from './pix.js';

const ENEMY_DEFS = { ...CRYPT_ENEMIES, ...LIB, ...TOWER };
const PROP_IDS = ['chest', 'chest.open', 'dummy', 'rock', 'wall.earth', 'crystal', 'plant', 'decoy', 'door', 'door.open', 'torch'];
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export async function loadArt() {
  const t0 = now(), timings = {};
  let tm = t0;
  const lap = (k) => { const n = now(); timings[k] = +(n - tm).toFixed(1); tm = n; };
  const errors = { count: 0, last: null };
  const guard = (fn) => { try { fn(); } catch (e) { errors.count++; errors.last = e; } };

  // v1 top-down sprites: registered lazily (built only if a legacy screen draws them).
  const bank = new SpriteBank();
  for (const el of ELEMENT_LIST) bank.addLazy('wizard.' + el, () => buildWizard(el));
  let propDefs = null;
  const prop = (id) => () => {
    if (!propDefs) { propDefs = {}; buildProps({ add: (k, d) => { propDefs[k] = d; }, addLazy: (k, fn) => { propDefs[k] = fn; } }); }
    const d = propDefs[id]; return typeof d === 'function' ? d() : d;
  };
  for (const id of PROP_IDS) bank.addLazy(id, prop(id));
  for (const [id, def] of Object.entries(ENEMY_DEFS)) bank.addLazy('enemy.' + id, () => buildEnemy(def));
  for (const [id, def] of Object.entries({ crypt_spider, mirror_librarian, star_eater })) bank.addLazy('boss.' + id, () => buildEnemy(def));
  bank.addLazy('golem', () => buildEnemy(golem));
  let tiles = null;
  lap('legacy');
  const vfx = createVfx(errors);
  const icons = createIcons(bank);
  lap('vfx+icons');
  const foes = createFoes();
  lap('foes');
  const buildMs = now() - t0;

  const foeIcons = new Map();
  const foeIcon = (id, size) => {
    const k = id + ':' + size;
    let c = foeIcons.get(k);
    if (!c) {
      c = makeCanvas(size, size); const g = ctx2d(c), s = foes.size(id), sc = Math.min(size / (s.h + 6), size / (s.w + 4));
      if (g) foes.draw(g, id, 'idle', 0, size / 2, size - 2, { scale: sc });
      foeIcons.set(k, c);
    }
    return c;
  };

  const Art = {
    buildMs,
    debug: { errors, timings, foeErrors: foes.errors },
    // ── duel API (contract v2) ──
    drawArena(ctx, theme, t, rect) { if (ctx) guard(() => drawArena(ctx, theme, +t || 0, rect)); },
    drawFoe(ctx, id, anim, t, cx, footY, opts) { foes.draw(ctx, id, anim, t, cx, footY, opts); },
    foeSize: (id) => foes.size(id),
    drawHands(ctx, element, anim, t, rect) { if (ctx) guard(() => drawHands(ctx, element, anim, +t || 0, rect)); },
    padArt: (w, h) => padArt(w, h),
    /** Animated title illustration filling (0,0,w,h). */
    keyArt(ctx, w, h, t) { if (ctx) guard(() => keyArt(ctx, w, h, t, foes)); },
    vfx,
    // ── duel helpers (not in the contract yet) ──
    foeIds: () => foes.ids.slice(),
    /** Staff-tip screen position for a hand anim: origin for player bolts. */
    staffTip: (element, anim, rect) => staffTip(element, anim, rect),
    /** Build every frame now (loading screens / duel start) so the first tell never hitches. */
    warmFoe: (id) => foes.warm(id),
    warmHands: (element) => warmHands(element),
    warmArena: (theme, w = 216, h = 212) => { arenaPlate(theme, w, h); },
    handAnims: HAND_ANIMS.slice(),
    // ── v1 API ──
    palette,
    has: (id) => bank.has(id) || foes.has(id) || (String(id).startsWith('foe.') && foes.has(String(id).slice(4))),
    icon(kind, id, size) {
      try { if (kind === 'enemy' && foes.has(id)) return foeIcon(id, size || 24); return icons.icon(kind, id, size); } catch (e) { return icons.icon('reward', 'upgrade', size); }
    },
    portrait: (el, size) => icons.portrait(el, size),
    logo: (scale) => icons.logo(scale),
    // legacy (top-down) — kept until the v1 screens are gone
    drawSprite(ctx, id, anim, t, x, y, opts) {
      try { if (!bank.draw(ctx, id, anim, t, x, y, opts)) bank.draw(ctx, 'wizard.arcane', 'idle', t, x, y, opts); } catch (e) { errors.count++; errors.last = e; }
    },
    spriteSize: (id) => bank.size(id),
    animInfo: (id, anim) => bank.info(id, anim),
    warmAll() { bank.warm(Infinity); for (const id of foes.ids) foes.warm(id); },
    drawStatus(ctx, id, x, y, t, h) { drawStatus(ctx, id, x, y, t, h); },
    drawTile(ctx, theme, id, x, y) { try { tiles = tiles || buildTiles(); drawTile(tiles, ctx, theme, id, x, y); } catch (e) { /* ignore */ } },
  };
  // Bake the first arena shortly after load (or on first drawArena), off the critical path.
  if (typeof setTimeout !== 'undefined') setTimeout(() => guard(() => arenaPlate('crypt', 216, 212)), 120);
  return Art;
}
