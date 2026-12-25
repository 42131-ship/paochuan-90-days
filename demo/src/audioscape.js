// Zero-asset WebAudio sound layer (v0.6).
// All SFX are synthesized from oscillators / filtered noise in code: no
// external audio files, no network requests, no third-party audio library.
// Research refs: KilledByAPixel/ZzFX (code-only waveform synthesis),
// chr15m/jsfxr (parameterized envelopes/slides), howler.js / Tone.js
// (first-gesture unlock + single master mute). See docs/RESEARCH_LOG.md.
const MUTE_KEY = 'pc90-muted-v1';

export class GameAudio {
  constructor() {
    this.supported = typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext);
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.unlocked = false;
    this.activeVoices = 0;
    this.totalVoices = 0;
    this.mutedEvents = 0;
    this.sfxCounts = {};
    this.loopStarts = {};
    this.lastAt = {};
    this.loops = new Map();
    this.ambient = null;
    this.wantAmbient = false;
    this.ducked = false;
    this.masterLevel = 0.82;
    try { this.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage unavailable */ }
    if (this.supported) {
      this._gesture = () => this.unlock();
      window.addEventListener('pointerdown', this._gesture, { capture: true, passive: true });
      window.addEventListener('keydown', this._gesture, { capture: true });
      window.addEventListener('touchstart', this._gesture, { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend().catch(() => {});
        else if (this.unlocked && !this.muted) this.ctx.resume().catch(() => {});
      });
    }
  }

  unlock() {
    if (!this.supported) return false;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.masterLevel;
        this.master.connect(this.ctx.destination);
        const len = Math.floor(this.ctx.sampleRate * 2);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          last = 0.82 * last + 0.18 * w; // gently brown-tinted noise for water/steam
          d[i] = 0.72 * w + 0.28 * last;
        }
        this.noiseBuf = buf;
      }
      this.unlocked = true;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.wantAmbient && !this.muted) this._ensureAmbient();
      return true;
    } catch (err) {
      console.warn('Audio unavailable:', err?.message || err);
      this.supported = false;
      return false;
    }
  }

  get isRunning() { return !!this.ctx && this.ctx.state === 'running'; }

  setMuted(muted) {
    this.muted = !!muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = this.muted ? 0 : this.masterLevel;
    if (this.muted) {
      this.stopAllLoops();
      this._teardownAmbient();
    } else if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      if (this.wantAmbient) this._ensureAmbient();
    } else if (this.wantAmbient) this._ensureAmbient();
    return this.muted;
  }
  toggleMuted() { return this.setMuted(!this.muted); }

  _now() { return this.ctx ? this.ctx.currentTime : 0; }
  _throttle(name, ms) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - (this.lastAt[name] || 0) < ms) return true;
    this.lastAt[name] = now; return false;
  }
  _track(node) {
    this.activeVoices++; this.totalVoices++;
    node.addEventListener('ended', () => { this.activeVoices = Math.max(0, this.activeVoices - 1); }, { once: true });
  }

  _tone({ freq = 440, freqEnd = null, dur = 0.14, type = 'sine', gain = 0.08, when = 0, attack = 0.006, lowpass = 0, bus = null }) {
    if (!this.ctx || this.muted) return null;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    const g = ctx.createGain();
    const peak = Math.max(0.0002, gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let tail = osc;
    if (lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass; f.Q.value = 0.8; osc.connect(f); tail = f; }
    tail.connect(g); g.connect(bus || this.master);
    this._track(osc); osc.start(t); osc.stop(t + dur + 0.04);
    return osc;
  }

  _noise({ dur = 0.09, gain = 0.07, filter = 'bandpass', freq = 1200, freqEnd = null, q = 1.0, when = 0, attack = 0.004, bus = null, rate = 1 }) {
    if (!this.ctx || this.muted || !this.noiseBuf) return null;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true; src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = filter; f.frequency.setValueAtTime(Math.max(20, freq), t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain(); const peak = Math.max(0.0002, gain);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || this.master);
    this._track(src); src.start(t, Math.random() * 1.2); src.stop(t + dur + 0.04);
    return src;
  }

  sfx(name, opts = {}) {
    if (!this.supported) return false;
    if (this.muted) { this.mutedEvents++; return false; }
    if (!this.ctx) return false;
    this.sfxCounts[name] = (this.sfxCounts[name] || 0) + 1;
    const p = opts.pitch ?? 0;
    switch (name) {
      case 'ui': this._tone({ freq: 520, freqEnd: 680, dur: 0.06, type: 'triangle', gain: 0.04 }); break;
      // v1.14: soft boot-on-steel-deck footstep (pitch bumps on sprint).
      case 'step':
        if (this._throttle('step', 110)) return true;
        this._noise({ dur: 0.075, gain: 0.05, filter: 'lowpass', freq: 200 + p * 22, freqEnd: 105, q: 0.7, rate: 0.62 });
        this._tone({ freq: 86 + p * 7, freqEnd: 56, dur: 0.08, type: 'sine', gain: 0.07, lowpass: 420 });
        break;
      case 'alert': this._tone({ freq: 760, dur: 0.14, type: 'triangle', gain: 0.055 }); this._tone({ freq: 620, dur: 0.2, type: 'triangle', gain: 0.055, when: 0.16 }); break;
      case 'hook':
        this._tone({ freq: 1380, freqEnd: 1040, dur: 0.12, type: 'sine', gain: 0.062 });
        this._noise({ dur: 0.045, gain: 0.05, filter: 'bandpass', freq: 3200, q: 4 });
        break;
      case 'ratchet':
        if (this._throttle('ratchet', 42)) return true;
        this._noise({ dur: 0.05, gain: 0.115, filter: 'bandpass', freq: 2500 + p * 16, freqEnd: 1600, q: 4.5 });
        this._tone({ freq: 210 + p * 1.6, freqEnd: 140, dur: 0.045, type: 'square', gain: 0.032, lowpass: 1300 });
        break;
      case 'lock':
        this._tone({ freq: 155, freqEnd: 68, dur: 0.17, type: 'sine', gain: 0.18 });
        this._noise({ dur: 0.085, gain: 0.09, filter: 'lowpass', freq: 520 });
        this._tone({ freq: 980, freqEnd: 880, dur: 0.18, type: 'sine', gain: 0.04, when: 0.03 });
        break;
      case 'scratch':
        if (this._throttle('scratch', 52)) return true;
        this._noise({ dur: 0.078, gain: 0.085, filter: 'bandpass', freq: (2100 + p * 220) % 3600 + 700, freqEnd: 950, q: 1.1, rate: 0.9 + Math.random() * 0.25 });
        this._noise({ dur: 0.05, gain: 0.035, filter: 'highpass', freq: 2800, q: 0.8 });
        break;
      case 'paint':
        if (this._throttle('paint', 58)) return true;
        this._noise({ dur: 0.115, gain: 0.052, filter: 'lowpass', freq: 520 + p * 60, freqEnd: 1150, q: 0.7, rate: 0.8 + Math.random() * 0.2 });
        break;
      case 'stageSwap':
        this._noise({ dur: 0.08, gain: 0.045, filter: 'bandpass', freq: 900, q: 1.2 });
        this._tone({ freq: 620, freqEnd: 880, dur: 0.19, type: 'triangle', gain: 0.06, when: 0.04 });
        break;
      case 'wheelTick':
        if (this._throttle('wheelTick', 62)) return true;
        this._noise({ dur: 0.05, gain: 0.045, filter: 'bandpass', freq: 430 + p * 20, q: 3.2 });
        this._tone({ freq: 118 + p * 2.4, freqEnd: 136 + p * 2.4, dur: 0.065, type: 'triangle', gain: 0.028, lowpass: 1100 });
        break;
      case 'wheelReverse':
        if (this._throttle('wheelReverse', 80)) return true;
        this._noise({ dur: 0.06, gain: 0.04, filter: 'bandpass', freq: 260, freqEnd: 180, q: 3 });
        this._tone({ freq: 130, freqEnd: 92, dur: 0.08, type: 'triangle', gain: 0.032, lowpass: 900 });
        break;
      case 'stampUp':
        this._noise({ dur: 0.06, gain: 0.032, filter: 'highpass', freq: 1600, q: 0.8 });
        break;
      case 'stampThud':
        this._tone({ freq: 165, freqEnd: 54, dur: 0.19, type: 'sine', gain: 0.2 });
        this._noise({ dur: 0.095, gain: 0.125, filter: 'lowpass', freq: 330, q: 0.7 });
        this._tone({ freq: 95, freqEnd: 65, dur: 0.12, type: 'triangle', gain: 0.06, when: 0.02 });
        break;
      case 'stampMiss':
        this._tone({ freq: 270, freqEnd: 180, dur: 0.13, type: 'triangle', gain: 0.045 });
        break;
      case 'bubble':
        if (this._throttle('bubble', 150)) return true;
        this._tone({ freq: 430 + Math.random() * 220, freqEnd: 760 + Math.random() * 260, dur: 0.05, type: 'sine', gain: 0.025 });
        break;
      case 'ripple':
        if (this._throttle('ripple', 170)) return true;
        this._tone({ freq: 920 + Math.random() * 240, freqEnd: 640, dur: 0.07, type: 'sine', gain: 0.018 });
        break;
      case 'hornSteam':
        this._noise({ dur: 0.28, gain: 0.045, filter: 'highpass', freq: 2200, q: 0.7 });
        break;
      case 'success':
        this._tone({ freq: 659.25, dur: 0.16, type: 'triangle', gain: 0.065 });
        this._tone({ freq: 783.99, dur: 0.17, type: 'triangle', gain: 0.06, when: 0.085 });
        this._tone({ freq: 987.77, dur: 0.24, type: 'triangle', gain: 0.055, when: 0.17 });
        break;
      case 'rough':
        this._tone({ freq: 392, dur: 0.15, type: 'triangle', gain: 0.055 });
        this._tone({ freq: 329.63, dur: 0.2, type: 'triangle', gain: 0.05, when: 0.11 });
        break;
      case 'collect':
        this._tone({ freq: 523.25, dur: 0.09, type: 'triangle', gain: 0.05 });
        this._tone({ freq: 783.99, dur: 0.14, type: 'triangle', gain: 0.05, when: 0.07 });
        break;
      default: break;
    }
    return true;
  }

  startLoop(name, variant = '') {
    if (!this.ctx || this.muted || this.loops.has(name)) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0.0001, now); gain.connect(this.master);
    const sources = [];
    if (name === 'water') {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = variant === 'wash' ? 1550 : 1050; bp.Q.value = 0.85;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420; hp.Q.value = 0.6;
      src.connect(bp); bp.connect(hp); hp.connect(gain); src.start(now); sources.push(src);
      gain.gain.exponentialRampToValueAtTime(variant === 'wash' ? 0.105 : 0.12, now + 0.06);
    } else if (name === 'horn') {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 980; lp.Q.value = 0.9; lp.connect(gain);
      for (const [f, type, g] of [[110, 'sawtooth', 0.11], [164.81, 'sawtooth', 0.07], [220, 'triangle', 0.045]]) {
        const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(f * 0.94, now); osc.frequency.exponentialRampToValueAtTime(f, now + 0.16);
        const og = ctx.createGain(); og.gain.value = g; osc.connect(og); og.connect(lp); osc.start(now); sources.push(osc);
      }
      const steam = ctx.createBufferSource(); steam.buffer = this.noiseBuf; steam.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2900; bp.Q.value = 0.8;
      const sg = ctx.createGain(); sg.gain.value = 0.32; steam.connect(bp); bp.connect(sg); sg.connect(gain); steam.start(now); sources.push(steam);
      gain.gain.exponentialRampToValueAtTime(0.17, now + 0.08);
    } else { gain.disconnect(); return; }
    this.loops.set(name, { gain, sources, variant });
    this.loopStarts[name] = (this.loopStarts[name] || 0) + 1;
  }

  stopLoop(name) {
    const l = this.loops.get(name); if (!l) return;
    this.loops.delete(name);
    const ctx = this.ctx, now = ctx.currentTime;
    try {
      l.gain.gain.cancelScheduledValues(now); l.gain.gain.setValueAtTime(Math.max(0.0001, l.gain.gain.value), now);
      l.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      for (const s of l.sources) { try { s.stop(now + 0.09); } catch { /* already stopped */ } }
    } catch { /* ignore */ }
  }
  stopAllLoops() { for (const name of Array.from(this.loops.keys())) this.stopLoop(name); }
  activeLoops() { return this.loops.size; }

  _ensureAmbient() {
    if (!this.ctx || this.muted || this.ambient) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const gain = ctx.createGain(); gain.gain.setValueAtTime(0.0001, now); gain.connect(this.master);
    const sources = [];
    const sea = ctx.createBufferSource(); sea.buffer = this.noiseBuf; sea.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340; lp.Q.value = 0.5;
    sea.connect(lp); lp.connect(gain); sea.start(now); sources.push(sea);
    for (const [f, type, g] of [[55, 'sine', 0.6], [82.41, 'triangle', 0.24]]) {
      const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = g; osc.connect(og); og.connect(gain); osc.start(now); sources.push(osc);
    }
    const level = this.ducked ? 0.32 : 1;
    gain.gain.exponentialRampToValueAtTime(0.026 * level, now + 0.8);
    this.ambient = { gain, sources };
  }
  setAmbient(on) {
    this.wantAmbient = !!on;
    if (on) { if (!this.muted) this._ensureAmbient(); }
    else this._teardownAmbient();
  }
  setDuck(ducked) {
    if (this.ducked === !!ducked) return;
    this.ducked = !!ducked;
    if (this.ambient && this.ctx) {
      const now = this.ctx.currentTime; const g = this.ambient.gain.gain;
      g.cancelScheduledValues(now); g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.exponentialRampToValueAtTime(0.026 * (this.ducked ? 0.32 : 1), now + 0.25);
    }
  }
  _teardownAmbient() {
    if (!this.ambient || !this.ctx) return;
    const a = this.ambient; this.ambient = null; const now = this.ctx.currentTime;
    try {
      a.gain.gain.cancelScheduledValues(now); a.gain.gain.setValueAtTime(Math.max(0.0001, a.gain.gain.value), now);
      a.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      for (const s of a.sources) { try { s.stop(now + 0.15); } catch { /* ignore */ } }
    } catch { /* ignore */ }
  }
  get ambientActive() { return !!this.ambient; }
}
