// Reel hold state for one-thumb play. Pure logic with explicit times (ms) so
// it can be tested without a browser; main.js feeds it pointer and key events.
//
//  - Sea press holds the reel; only the pointer that started the hold releases it.
//  - Gear taps never start the reel. But if the reel finger lifted at most
//    LATCH_MS before a gear press, the hold is latched through the gear tap
//    and for RELATCH_MS after it; pressing the sea in that window carries the
//    hold on without a gap. Releasing is always immediate, so letting go on
//    a tail flick is never delayed.
//  - canLatch() can veto the latch (main.js: not while the game says "let go").

export const LATCH_MS = 200;
export const RELATCH_MS = 300;
export const LONG_MS = 420; // gear long-press opens the detail popover instead of firing

export function createReel({ canHold = () => true, canLatch = () => true, onChange = () => {} } = {}) {
  const s = { hold: false, id: null, src: null, liftAt: -1e9, gear: null, latchEnd: 0 };

  function set(hold, src, id = null) {
    const was = s.hold;
    s.hold = hold; s.src = hold ? src : null; s.id = hold && src === 'ptr' ? id : null;
    if (!hold) { s.gear = null; s.latchEnd = 0; }
    if (was !== hold) onChange(hold);
  }

  return {
    get hold() { return s.hold; },
    get source() { return s.src; },
    get pointer() { return s.id; },

    /** Sea press. Returns true if this pointer now holds the reel. */
    seaDown(id, t) {
      if (!canHold()) return false;
      if (s.src === 'ptr' && s.id !== id) return false; // a second finger does not take over
      set(true, 'ptr', id); // also takes over a latched hold without a gap
      return true;
    },
    seaUp(id, t) {
      if (s.src !== 'ptr' || s.id !== id) return;
      set(false);
      s.liftAt = t;
    },

    /** Gear press. Returns true if it latched the reel. Never starts a fresh hold. */
    gearDown(id, t) {
      if (s.src === 'latch') { s.gear = id; s.latchEnd = Infinity; return true; } // tap again inside the window
      if (s.hold || !canHold() || t - s.liftAt > LATCH_MS || !canLatch()) return false;
      set(true, 'latch');
      s.gear = id; s.latchEnd = Infinity;
      return true;
    },
    gearUp(id, t) {
      if (s.src === 'latch' && s.gear === id) s.latchEnd = t + RELATCH_MS;
    },
    /** Ends a latch started by this gear press (it became a long-press for info). */
    unlatch(id) {
      if (s.src === 'latch' && s.gear === id) { set(false); s.liftAt = -1e9; }
    },

    keyDown() { if (canHold() && s.src !== 'ptr') set(true, 'key'); },
    keyUp() { if (s.src === 'key' || s.src === 'latch') set(false); },

    /** Expires a latch whose re-press window has passed. */
    tick(t) {
      if (s.src === 'latch' && t > s.latchEnd) { set(false); s.liftAt = -1e9; }
    },
    release() { set(false); s.liftAt = -1e9; },
  };
}
