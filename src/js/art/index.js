// Art API (see src/js/contract.js). Everything is generated procedurally at load time.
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

const ENEMY_DEFS = { ...CRYPT_ENEMIES, ...LIB, ...TOWER };

export async function loadArt() {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const bank = new SpriteBank();
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const timings = {};
  let tm = now();
  const lap = (k) => { const n = now(); timings[k] = +(n - tm).toFixed(1); tm = n; };
  // v1 top-down sprites are kept for the legacy screens but built lazily (the duel does not use them).
  for (const el of ELEMENT_LIST) bank.addLazy('wizard.' + el, () => buildWizard(el));
  lap('wizards');
  buildProps(bank);
  lap('props');
  // floor-1 enemies are built now; later floors, bosses and the golem build lazily
  // (on first use, or in the background via warm()).
  for (const [id, def] of Object.entries(ENEMY_DEFS)) {
    bank.addLazy('enemy.' + id, () => buildEnemy(def));
  }
  lap('enemies');
  for (const [id, def] of Object.entries({ crypt_spider, mirror_librarian, star_eater })) bank.addLazy('boss.' + id, () => buildEnemy(def));
  bank.addLazy('golem', () => buildEnemy(golem));
  lap('bosses');
  const tiles = buildTiles();
  lap('tiles');
  const errors = { count: 0, last: null };
  const vfx = createVfx(errors);
  const icons = createIcons(bank);
  lap('vfx+icons');
  const foes = createFoes();
  lap('foes');
  const buildMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  const Art = {
    buildMs,
    debug: { errors, timings, foeErrors: foes.errors },
    drawSprite(ctx, id, anim, t, x, y, opts) {
      try { if (!bank.draw(ctx, id, anim, t, x, y, opts)) bank.draw(ctx, 'wizard.arcane', 'idle', t, x, y, opts); } catch (e) { errors.count++; errors.last = e; }
    },
    spriteSize: (id) => bank.size(id),
    has: (id) => bank.has(id) || foes.has(id) || (String(id).startsWith('foe.') && foes.has(String(id).slice(4))),
    // ── duel API (contract v2) ──
    drawFoe(ctx, id, anim, t, cx, footY, opts) { foes.draw(ctx, id, anim, t, cx, footY, opts); },
    foeSize: (id) => foes.size(id),
    foeIds: () => foes.ids.slice(),
    animInfo: (id, anim) => bank.info(id, anim),
    /** Build every lazily-registered sprite now (tests, loading screens). */
    warmAll() { bank.warm(Infinity); },
    palette,
    vfx,
    drawStatus(ctx, id, x, y, t, h) { drawStatus(ctx, id, x, y, t, h); },
    icon(kind, id, size) { try { return icons.icon(kind, id, size); } catch (e) { return icons.icon('reward', 'upgrade', size); } },
    portrait: (el, size) => icons.portrait(el, size),
    logo: (scale) => icons.logo(scale),
    drawTile(ctx, theme, id, x, y) { try { drawTile(tiles, ctx, theme, id, x, y); } catch (e) { /* ignore */ } },
  };
  // Background warm-up: build the remaining sheets one per task so the first boss frame never hitches.
  const warmStep = () => { if (bank.warm(1) > 0) setTimeout(warmStep, 16); };
  if (typeof setTimeout !== 'undefined') setTimeout(warmStep, 250);
  return Art;
}
