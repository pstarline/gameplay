// Scene stack. A scene factory gets the shared app object and returns:
//   { el?, music?, input?:bool (enable game input), overlay?:bool (scene below stays visible), enter?(params), exit?(),
//     update?(dt), render?(ctx, t), back?() → true if it handled back itself, resume?() }
// Only the top scene updates; every scene in the stack renders (bottom first) so overlays show
// the paused world underneath.

export function createScenes(app, layer) {
  const factories = {};
  const stack = [];
  const api = {
    stack,
    register(id, factory) { factories[id] = factory; },
    get top() { return stack[stack.length - 1] || null; },
    get id() { return api.top ? api.top.id : null; },
    /** Replace the whole stack. */
    go(id, params) {
      while (stack.length) leave(stack.pop());
      return push(id, params);
    },
    push(id, params) { return push(id, params); },
    /** Replace only the top scene. */
    replace(id, params) { if (stack.length) leave(stack.pop()); return push(id, params); },
    pop() {
      if (stack.length <= 1) return;
      leave(stack.pop());
      const t = api.top;
      if (t) { t.el && t.el.classList.remove('under'); t.resume && t.resume(); refresh(); }
    },
    /** Back button / Esc. Returns false if nothing could go back (e.g. at the title). */
    back() {
      const t = api.top; if (!t) return false;
      if (t.back && t.back()) return true;
      if (stack.length > 1) { app.audio.play('ui.back'); api.pop(); return true; }
      if (t.id !== 'title' && t.id !== 'loading') { app.audio.play('ui.back'); api.go('title'); return true; }
      return false;
    },
    update(dt) { const t = api.top; if (t && t.update) t.update(dt); },
    render(ctx, time) {
      // start from the topmost opaque (non-overlay) scene that draws something
      let i = stack.length - 1;
      while (i > 0 && (stack[i].overlay || !stack[i].render)) i--;
      for (; i < stack.length; i++) if (stack[i].render) stack[i].render(ctx, time);
    },
  };

  function push(id, params) {
    const f = factories[id];
    if (!f) throw new Error(`unknown scene ${id}`);
    const prev = api.top;
    const s = f(app, params || {});
    if (prev && prev.el && !s.overlay) prev.el.classList.add('under');
    s.id = id;
    stack.push(s);
    if (s.el) {
      s.el.classList.add('screen', `scr-${id}`);
      if (s.overlay) s.el.classList.add('overlay');
      layer.appendChild(s.el);
    }
    if (s.enter) s.enter(params || {});
    refresh();
    focusFirst(s);
    return s;
  }
  function leave(s) {
    try { if (s.exit) s.exit(); } finally { if (s.el) s.el.remove(); }
  }
  function refresh() {
    const t = api.top; if (!t) return;
    // music: nearest scene in the stack that declares one
    for (let i = stack.length - 1; i >= 0; i--) {
      const m = typeof stack[i].music === 'function' ? stack[i].music() : stack[i].music;
      if (m !== undefined) { app.audio.music(m); break; }
    }
    if (app.input && app.input.setEnabled) app.input.setEnabled(!!t.input);
    document.body.dataset.scene = t.id;
  }
  function focusFirst(s) {
    // keyboard users: focus the first control without scrolling; skip on touch to avoid focus rings
    if (!s.el || matchMedia('(pointer: coarse)').matches) return;
    const f = s.el.querySelector('[autofocus], button:not([disabled])');
    if (f) f.focus({ preventScroll: true });
  }
  return api;
}
