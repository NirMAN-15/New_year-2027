/* =====================================================================
   Procedural Web Audio API Fireworks & Alpine Chime Soundscape
   Zero external audio files needed. Respects mute toggle cleanly.
   ===================================================================== */

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.noiseBuffer = null;
    this.master = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.36;
    this.master.connect(this.ctx.destination);

    // Reusable 2-second white noise buffer for pops, whooshes & crackles
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.enabled) {
      this.init();
      this.playChime([523.25, 659.25, 783.99], 0.08);
    }
  }

  playLaunch(pitch = 1) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(420 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(1600 * pitch, now + 0.38);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    src.start(now);
    src.stop(now + 0.44);
  }

  playBurst(scale = 1, hasCrackle = false) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.45, 0.22 * scale);

    // Low alpine boom thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.36);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(vol * 0.9, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(oscGain);
    oscGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.45);

    // Airy burst noise tail with mountain echo
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900 + Math.random() * 900, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.95);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 1.1);

    // Optional twinkling crackles
    if (hasCrackle) {
      const pops = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < pops; i++) {
        const t = now + 0.14 + Math.random() * 0.55;
        const cs = this.ctx.createBufferSource();
        cs.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2600 + Math.random() * 1400;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.06, t);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        cs.connect(hp);
        hp.connect(cg);
        cg.connect(this.master);
        cs.start(t);
        cs.stop(t + 0.075);
      }
    }
  }

  playLanternRelease() {
    this.playChime([392.0, 523.25, 659.25, 783.99], 0.09);
  }

  playChime(notes = [523.25, 659.25, 783.99, 1046.5], vol = 0.1) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 1.45);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }
}
