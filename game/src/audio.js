// Procedural harbor audio for GLOAMTIDE. Everything is synthesized with
// WebAudio — no files, no network. The context is created lazily on the
// first user gesture, and every call is a safe no-op until then.

export class HarborAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambienceNodes = null;
    this.lastClick = 0;
  }

  // Call from a click/keypress handler. Safe to call repeatedly.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  // ---- small synthesis helpers -------------------------------------------
  tone({ freq = 440, endFreq = null, type = "sine", dur = 0.2, gain = 0.2, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, gain = 0.2, filterFreq = 800, endFilterFreq = null, type = "lowpass", delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (endFilterFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterFreq), t0 + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  // ---- game sounds ---------------------------------------------------------
  castWhoosh() {
    this.noise({ dur: 0.45, gain: 0.16, filterFreq: 500, endFilterFreq: 2400, type: "bandpass" });
  }

  plop() {
    this.tone({ freq: 420, endFreq: 90, type: "sine", dur: 0.22, gain: 0.3 });
    this.noise({ dur: 0.18, gain: 0.1, filterFreq: 900, endFilterFreq: 300 });
  }

  biteBlip() {
    this.tone({ freq: 1180, type: "square", dur: 0.09, gain: 0.12 });
    this.tone({ freq: 1560, type: "square", dur: 0.12, gain: 0.12, delay: 0.1 });
  }

  reelClick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastClick < 0.055) return; // ratchet, not machine gun
    this.lastClick = now;
    this.noise({ dur: 0.03, gain: 0.07, filterFreq: 3200, type: "highpass" });
  }

  splash(big = false) {
    this.noise({ dur: big ? 0.7 : 0.4, gain: big ? 0.3 : 0.18, filterFreq: 1400, endFilterFreq: 250 });
    this.tone({ freq: big ? 180 : 260, endFreq: 60, dur: 0.35, gain: 0.16 });
  }

  catchChime(legendary = false) {
    const notes = legendary ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046];
    notes.forEach((f, i) =>
      this.tone({ freq: f, type: "triangle", dur: 0.5, gain: 0.18, delay: i * 0.09 }),
    );
  }

  snap() {
    this.noise({ dur: 0.08, gain: 0.4, filterFreq: 4000, type: "highpass" });
    this.tone({ freq: 1400, endFreq: 200, type: "sawtooth", dur: 0.18, gain: 0.14 });
  }

  escape() {
    this.tone({ freq: 600, endFreq: 240, type: "triangle", dur: 0.4, gain: 0.16 });
    this.splash(false);
  }

  coin() {
    this.tone({ freq: 1320, type: "square", dur: 0.07, gain: 0.08 });
    this.tone({ freq: 1760, type: "square", dur: 0.16, gain: 0.08, delay: 0.07 });
  }

  denied() {
    this.tone({ freq: 196, type: "square", dur: 0.16, gain: 0.1 });
    this.tone({ freq: 164, type: "square", dur: 0.22, gain: 0.1, delay: 0.13 });
  }

  // Quiet harbor water: filtered noise breathing on a slow LFO, plus the
  // occasional distant buoy bell.
  startAmbience() {
    if (!this.ctx || this.ambienceNodes) return;
    const len = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    lfo.start();
    this.ambienceNodes = { src, lfo, g };
  }
}
