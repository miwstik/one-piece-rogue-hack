// Procedural Web Audio API Sound Effects Synthesizer
// Zero external audio dependencies — crisp instant anime action SFX!

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  noiseBuffer(ctx, duration = 0.2) {
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  click() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.045);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  punch(heavy = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Rubber stretch whoosh + thump
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 45 : 70, t + (heavy ? 0.22 : 0.11));
    g.gain.setValueAtTime(heavy ? 0.28 : 0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.24 : 0.12));
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (heavy ? 0.25 : 0.13));

    // Impact noise snap
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.09);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = heavy ? 420 : 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.25 : 0.14, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(t);
  }

  slash(heavy = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, heavy ? 0.24 : 0.13);
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(heavy ? 1400 : 2200, t);
    filt.frequency.exponentialRampToValueAtTime(520, t + (heavy ? 0.22 : 0.12));
    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.24 : 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.23 : 0.12));
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(t);

    // Steel ring
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 1680 : 2100, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.12);
    og.gain.setValueAtTime(0.08, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(og).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  hit(crit = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = crit ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 520 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(crit ? 980 : 65, t + 0.09);
    g.gain.setValueAtTime(crit ? 0.16 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  dash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.15);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, t);
    filt.frequency.exponentialRampToValueAtTime(350, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(t);
  }

  ultimate(type = 'gear2') {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Dramatic Haki / Steam surge
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.55);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(type === 'gear2' ? 1200 : 2400, t);
    filt.frequency.exponentialRampToValueAtTime(300, t + 0.5);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(t);

    // Rising power chord
    const freqs = type === 'gear2' ? [196, 293.6, 392, 587] : [220, 330, 440, 659];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.75, t + idx * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.35 + idx * 0.04);
      g.gain.setValueAtTime(0.09, t + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + idx * 0.04);
      osc.stop(t + 0.58);
    });
  }

  coin() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [987, 1318].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.05);
      g.gain.setValueAtTime(0.11, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.14);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.15);
    });
  }

  heal() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);
      g.gain.setValueAtTime(0.12, t + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.23);
    });
  }

  tabSwitch() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.04);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  summonCharge(isSSR = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.9);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 3.5;
    filt.frequency.setValueAtTime(260, t);
    filt.frequency.exponentialRampToValueAtTime(isSSR ? 2400 : 1500, t + 0.85);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.02, t);
    ng.gain.linearRampToValueAtTime(0.18, t + 0.72);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.88);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(t);

    const base = isSSR ? [220, 330, 440] : [196, 294];
    base.forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.82);
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.88);
    });
  }

  summonHakiCrack() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.42);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.46);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.32);
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(t);
  }

  summonTear(isSSR = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.28);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 1.6;
    filt.frequency.setValueAtTime(2400, t);
    filt.frequency.exponentialRampToValueAtTime(900, t + 0.25);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(t);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSSR ? 180 : 140, t + 0.04);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.34);
    g.gain.setValueAtTime(isSSR ? 0.28 : 0.18, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(g).connect(ctx.destination);
    osc.start(t + 0.04);
    osc.stop(t + 0.38);
  }

  summonStar(idx = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const scale = [1046.5, 1174.7, 1318.5, 1568.0, 2093.0];
    const f = scale[idx % scale.length];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.13, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  summonReveal(rarity = 'R') {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const isSSR = rarity === 'SSR';
    const isSR = rarity === 'SR';
    const notes = isSSR
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0]
      : isSR
        ? [440, 554.37, 659.25, 880, 1108.7]
        : [392, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isSSR ? 'sawtooth' : 'triangle';
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = isSSR ? 3200 : 2400;
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(isSSR ? 0.12 : 0.11, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + (isSSR ? 0.65 : 0.42));
      osc.connect(filt).connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + (isSSR ? 0.68 : 0.45));
    });
  }

  cardFlip(isHigh = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isHigh ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHigh ? 880 : 540, t);
    osc.frequency.exponentialRampToValueAtTime(isHigh ? 1760 : 820, t + 0.08);
    g.gain.setValueAtTime(isHigh ? 0.14 : 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isHigh ? 0.24 : 0.1));
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + (isHigh ? 0.25 : 0.11));
  }

  forgeAnvil() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [1280, 1920, 2640].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.35);
      g.gain.setValueAtTime(0.14 / (i + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
    this.levelUp();
  }

  summonBurst(isSSR = false) {
    this.summonTear(isSSR);
    this.summonReveal(isSSR ? 'SSR' : 'SR');
  }

  levelUp() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 494, 587, 784].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.07;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  warning() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.24].forEach(offset => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t + offset);
      osc.frequency.linearRampToValueAtTime(125, t + offset + 0.19);
      g.gain.setValueAtTime(0.16, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.20);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.21);
    });
  }
}
