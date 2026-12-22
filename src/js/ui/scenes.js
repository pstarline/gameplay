// Scene stack. A scene factory gets the shared app object and returns:
//   { music?, input?:bool (enable game input), overlay?:bool (scene below stays visible), enter?(params), exit?(),
//     update?(dt), render?(ctx, t, ui) → draws world and canvas UI, back?() → true if handled, resume?() }
// Only the top scene updates; scenes render bottom first from the topmost opaque one, so overlays show
// the paused world underneath. UI is canvas-drawn (app.ui); hits of lower scenes are covered by the
// overlay's ui.dim()/ui.block().

export function createScenes(app) {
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
      if (t) { t.resume && t.resume(); refresh(); }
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
      let i = stack.length - 1;
      while (i > 0 && (stack[i].overlay || !stack[i].render)) i--;
      for (; i < stack.length; i++) {
        const s = stack[i];
        s.isTop = i === stack.length - 1;
        if (s.render) s.render(ctx, time, app.ui);
      }
    },
  };

  function push(id, params) {
    const f = factories[id];
    if (!f) throw new Error(`unknown scene ${id}`);
    const s = f(app, params || {});
    s.id = id;
    stack.push(s);
    if (s.enter) s.enter(params || {});
    refresh();
    return s;
  }
  function leave(s) { if (s.exit) s.exit(); }
  function refresh() {
    const t = api.top; if (!t) return;
    for (let i = stack.length - 1; i >= 0; i--) {
      const m = typeof stack[i].music === 'function' ? stack[i].music() : stack[i].music;
      if (m !== undefined) { app.audio.music(m); break; }
    }
    if (app.input && app.input.setEnabled) app.input.setEnabled(!!t.input);
    document.body.dataset.scene = t.id;
  }
  return api;
}
