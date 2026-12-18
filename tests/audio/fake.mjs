// Fake WebAudio for node tests: enough of the API surface for the audio module, with
// - real-ish AudioParam validation (non-finite values and exponential ramps to ≤ 0 throw, like browsers),
// - live-node accounting (a node is live while it has any connection in or out),
// - manual clock: ctx.advance(sec) moves currentTime and fires `ended` for sources whose stop time passed,
// - a record of every gain peak per node kind for the gain-limit tests.

let nodeSerial = 0;

class FakeParam {
  constructor(ctx, value = 0, owner) { this.ctx = ctx; this._v = value; this.owner = owner; this.max = value; this.events = 0; }
  get value() { return this._v; }
  set value(v) { this._check(v); this._set(v); }
  _check(v, t = 0) {
    if (!Number.isFinite(v)) throw new TypeError(`non-finite param value ${v}`);
    if (!Number.isFinite(t)) throw new TypeError(`non-finite time ${t}`);
  }
  _set(v) { this._v = v; if (v > this.max) this.max = v; this.ctx._peak(this, v); this.events++; }
  setValueAtTime(v, t) { this._check(v, t); this._set(v); return this; }
  linearRampToValueAtTime(v, t) { this._check(v, t); this._set(v); return this; }
  exponentialRampToValueAtTime(v, t) {
    this._check(v, t);
    if (v <= 0) throw new RangeError('exponential ramp to a non-positive value');
    this._set(v); return this;
  }
  setTargetAtTime(v, t, tau) { this._check(v, t); if (!Number.isFinite(tau)) throw new TypeError('tau'); this._set(v); return this; }
  setValueCurveAtTime() { return this; }
  cancelScheduledValues(t) { this._check(0, t); return this; }
  cancelAndHoldAtTime(t) { this._check(0, t); return this; }
}

class FakeNode {
  constructor(ctx, kind) {
    this.ctx = ctx; this.kind = kind; this.id = nodeSerial++;
    this.outs = new Set(); this.ins = new Set();
    ctx._nodes.add(this); ctx.created++;
  }
  connect(dst) {
    if (!dst) throw new TypeError('connect to nothing');
    if (dst instanceof FakeParam) { this.outs.add(dst); this.modulator = true; return dst; }
    this.outs.add(dst); if (dst.ins) dst.ins.add(this);
    return dst;
  }
  disconnect() {
    for (const d of this.outs) if (d.ins) d.ins.delete(this);
    this.outs.clear();
  }
  get live() { return this.outs.size > 0 || [...this.ins].some((n) => n.outs.has(this)); }
}

class FakeSource extends FakeNode {
  constructor(ctx, kind) { super(ctx, kind); this.onended = null; this._listeners = []; this.startT = null; this.stopT = Infinity; this.ended = false; }
  addEventListener(ev, fn) { if (ev === 'ended') this._listeners.push(fn); }
  removeEventListener(ev, fn) { this._listeners = this._listeners.filter((f) => f !== fn); }
  start(t = 0) {
    if (this.startT != null) throw new Error('InvalidStateError: start twice');
    if (!Number.isFinite(t)) throw new TypeError('start time');
    this.startT = t; this.ctx._sources.add(this);
  }
  stop(t = 0) {
    if (this.startT == null) throw new Error('InvalidStateError: stop before start');
    if (!Number.isFinite(t)) throw new TypeError('stop time');
    this.stopT = Math.min(this.stopT, Math.max(t, this.ctx.currentTime));
  }
  _end() {
    if (this.ended) return; this.ended = true;
    if (this.onended) this.onended({ target: this });
    for (const f of this._listeners) f({ target: this });
  }
}

export class FakeAudioContext {
  constructor() {
    this.currentTime = 0; this.sampleRate = 8000; this.state = 'suspended';
    this._nodes = new Set(); this._sources = new Set(); this.created = 0; this.peaks = [];
    this.destination = new FakeNode(this, 'destination');
    this.onstatechange = null;
  }
  _peak(param, v) { if (param.owner && param.owner.kind === 'gain') this.peaks.push(v); }
  resume() { this.state = 'running'; if (this.onstatechange) this.onstatechange(); return Promise.resolve(); }
  suspend() { this.state = 'suspended'; if (this.onstatechange) this.onstatechange(); return Promise.resolve(); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  /** Moves the clock; fires `ended` on sources whose stop time has passed. */
  advance(sec, tick) {
    const end = this.currentTime + sec;
    while (this.currentTime < end) {
      this.currentTime = Math.min(end, this.currentTime + 0.05);
      if (tick) tick();
      for (const s of [...this._sources]) if (s.stopT <= this.currentTime) { this._sources.delete(s); s._end(); }
    }
  }
  /** Highest value any amplitude gain (not an LFO depth feeding a param) ever reached. */
  gainPeak() { let m = 0; for (const x of this._nodes) if (x.kind === 'gain' && !x.modulator) m = Math.max(m, x.gain.max); return m; }
  liveNodes() { let n = 0; for (const x of this._nodes) if (x !== this.destination && x.live) n++; return n; }
  liveSources() { return this._sources.size; }
  _osc() { const n = new FakeSource(this, 'osc'); n.frequency = new FakeParam(this, 440, n); n.detune = new FakeParam(this, 0, n); n.type = 'sine'; n.setPeriodicWave = (w) => { if (!w) throw new TypeError('wave'); n.type = 'custom'; }; return n; }
  createOscillator() { return this._osc(); }
  createBufferSource() { const n = new FakeSource(this, 'buffer'); n.buffer = null; n.loop = false; n.playbackRate = new FakeParam(this, 1, n); n.start = ((orig) => (t = 0, off = 0) => {
      if (!Number.isFinite(off)) throw new TypeError('offset');
      orig.call(n, t);
      if (n.buffer && !n.loop) n.stopT = Math.min(n.stopT, t + n.buffer.duration); // one-shot buffers end by themselves
    })(n.start); return n; }
  createGain() { const n = new FakeNode(this, 'gain'); n.gain = new FakeParam(this, 1, n); return n; }
  createBiquadFilter() { const n = new FakeNode(this, 'filter'); n.type = 'lowpass'; n.frequency = new FakeParam(this, 350, n); n.Q = new FakeParam(this, 1, n); n.gain = new FakeParam(this, 0, n); return n; }
  createDynamicsCompressor() {
    const n = new FakeNode(this, 'compressor');
    for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new FakeParam(this, 0, n);
    return n;
  }
  createWaveShaper() { const n = new FakeNode(this, 'shaper'); n.curve = null; n.oversample = 'none'; return n; }
  createConvolver() { const n = new FakeNode(this, 'convolver'); n.buffer = null; n.normalize = true; return n; }
  createDelay() { const n = new FakeNode(this, 'delay'); n.delayTime = new FakeParam(this, 0, n); return n; }
  createStereoPanner() { const n = new FakeNode(this, 'panner'); n.pan = new FakeParam(this, 0, n); return n; }
  createBuffer(ch, len, rate) {
    if (!(len > 0) || !(rate > 0)) throw new RangeError('buffer size');
    const data = Array.from({ length: ch }, () => new Float32Array(len));
    return { numberOfChannels: ch, length: len, sampleRate: rate, duration: len / rate, getChannelData: (i) => data[i] };
  }
  createPeriodicWave(re, im) { if (re.length !== im.length) throw new Error('wave length'); return { re, im }; }
}

/** Installs minimal browser globals; returns { win, fire(type) } to trigger window/document events. */
export function installBrowser() {
  const listeners = {};
  const add = (t, f) => { (listeners[t] ||= []).push(f); };
  const remove = (t, f) => { listeners[t] = (listeners[t] || []).filter((x) => x !== f); };
  const win = { AudioContext: FakeAudioContext, addEventListener: add, removeEventListener: remove };
  globalThis.window = win;
  globalThis.document = { hidden: false, addEventListener: add, removeEventListener: remove };
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: () => true }, configurable: true, writable: true });
  return { win, fire: (t) => (listeners[t] || []).slice().forEach((f) => f({ type: t })), listeners };
}
