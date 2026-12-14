// Tiny DOM helpers shared by the screens.

let clickSfx = () => {};
export function setClickSound(f) { clickSfx = f; }

/** h('div.cls#id', {attr, on:{click}}, ...children) */
export function h(sel, props, ...kids) {
  if (props == null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [, tag = 'div', rest = ''] = /^([a-z0-9]*)(.*)$/i.exec(sel);
  const el = document.createElement(tag || 'div');
  rest.replace(/([.#])([\w-]+)/g, (_, k, v) => { if (k === '.') el.classList.add(v); else el.id = v; });
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'on') for (const [ev, f] of Object.entries(v)) el.addEventListener(ev, f);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/** Pixel button. kind: '' | 'primary' | 'ghost' | 'danger'. */
export function btn(label, onClick, { kind = '', cls = '', sound = 'ui.click', attrs = {} } = {}) {
  const b = h(`button.btn${kind ? `.btn-${kind}` : ''}${cls ? `.${cls.split(' ').join('.')}` : ''}`, { type: 'button', ...attrs }, label);
  let busy = false;
  b.addEventListener('click', (e) => {
    if (busy) return; busy = true; setTimeout(() => { busy = false; }, 250); // no double fire
    if (sound) clickSfx(sound);
    onClick(e);
  });
  return b;
}

/** Copies an Art canvas (art may cache and reuse canvases) into a fresh crisp element. */
export function iconEl(src, cls = 'icon') {
  const c = document.createElement('canvas');
  c.className = cls;
  if (!src || !src.width) { c.width = c.height = 1; return c; }
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0);
  return c;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  return m ? `${m}분 ${String(s % 60).padStart(2, '0')}초` : `${s}초`;
}
export const pct = (v) => `${Math.round((v || 0) * (v > 1 ? 1 : 100))}%`;
