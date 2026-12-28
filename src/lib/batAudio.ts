/**
 * Restrained, punchy WebAudio Foley engine for BatRevokeRow.
 * Zero external assets; routed through a DynamicsCompressorNode master bus:
 * - Crisp cork/bubble pop as the arms (+ bat) and legs sprout while holding
 * - Subtle dry tap-tock footsteps as the button walks over to the key
 * - Brief rising air tension during the dramatic pullback windup
 * - Iconic wooden baseball bat CRACK + flying-key whistle on impact
 * - Quiet settle tick as the button returns home
 */
class BatAudioEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createDynamicsCompressor();
      this.master.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.master.knee.setValueAtTime(12, this.ctx.currentTime);
      this.master.ratio.setValueAtTime(3.5, this.ctx.currentTime);
      this.master.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.master.release.setValueAtTime(0.14, this.ctx.currentTime);
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.6);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Crisp bubble/cork pop when arms (+ bat) or legs sprout out. */
  public playSprout(part: 'arms' | 'legs') {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const base = part === 'arms' ? 310 : 240;
    const peak = part === 'arms' ? 660 : 510;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(peak, now + 0.032);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.085);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Subtle dry alternating footstep tap-tock. */
  public playStep(stepIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const isEven = stepIndex % 2 === 0;
    const jitter = 0.96 + Math.random() * 0.08;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((isEven ? 210 : 182) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(78 * jitter, now + 0.038);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Brief rising tension whoosh as the bat draws way back. */
  public playWindup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.24);
    bp.Q.setValueAtTime(1.4, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    air.connect(bp).connect(g).connect(this.master);
    air.start(now);
    air.stop(now + 0.28);
  }

  /** Satisfying, sharp maple baseball bat CRACK (sweet-spot modal synthesis). */
  public playCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Gentle soft-clipper to give the crack transient real "bite"
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = Math.tanh(x * 2.4);
    }
    shaper.curve = curve;
    shaper.connect(this.master);

    // 1. Broadband impact transient (leather compressing on maple, 0–14ms)
    const impact = ctx.createBufferSource();
    impact.buffer = this.noiseBuffer;
    const impHp = ctx.createBiquadFilter();
    impHp.type = 'highpass';
    impHp.frequency.setValueAtTime(1100, now);
    const impPeak = ctx.createBiquadFilter();
    impPeak.type = 'peaking';
    impPeak.frequency.setValueAtTime(2400, now);
    impPeak.Q.setValueAtTime(1.5, now);
    impPeak.gain.setValueAtTime(8, now);

    const impGain = ctx.createGain();
    impGain.gain.setValueAtTime(0.001, now);
    impGain.gain.linearRampToValueAtTime(0.55, now + 0.0008);
    impGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    impact.connect(impHp).connect(impPeak).connect(impGain).connect(shaper);
    impact.start(now);
    impact.stop(now + 0.024);

    // 2. Fixed inharmonic wood modes (NO pitch drop — this is what sells "maple")
    const woodModes = [
      {freq: 280, gain: 0.16, dur: 0.038}, // dense barrel thump
      {freq: 1160, gain: 0.24, dur: 0.032}, // hollow wooden "knock"
      {freq: 2380, gain: 0.22, dur: 0.022}, // sweet-spot maple crack
      {freq: 3720, gain: 0.11, dur: 0.014}, // crisp surface snap
    ];

    woodModes.forEach((m) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(m.freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(m.gain, now + 0.001);
      g.gain.exponentialRampToValueAtTime(0.001, now + m.dur);

      osc.connect(g).connect(shaper);
      osc.start(now);
      osc.stop(now + m.dur + 0.01);
    });

    // 3. Resonant wood body burst (filtered noise for natural grain)
    const grain = ctx.createBufferSource();
    grain.buffer = this.noiseBuffer;
    const gbp = ctx.createBiquadFilter();
    gbp.type = 'bandpass';
    gbp.frequency.setValueAtTime(1650, now);
    gbp.Q.setValueAtTime(4.5, now);

    const gg = ctx.createGain();
    gg.gain.setValueAtTime(0.001, now);
    gg.gain.linearRampToValueAtTime(0.28, now + 0.0015);
    gg.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

    grain.connect(gbp).connect(gg).connect(shaper);
    grain.start(now);
    grain.stop(now + 0.05);

    // 4. Soft quick air whistle as the key spins away (slightly delayed so it doesn't mask the crack)
    const fly = ctx.createBufferSource();
    fly.buffer = this.noiseBuffer;
    const fbp = ctx.createBiquadFilter();
    fbp.type = 'bandpass';
    fbp.frequency.setValueAtTime(1750, now + 0.026);
    fbp.frequency.exponentialRampToValueAtTime(720, now + 0.29);
    fbp.Q.setValueAtTime(1.4, now + 0.026);

    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now + 0.026);
    fg.gain.linearRampToValueAtTime(0.09, now + 0.05);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    fly.connect(fbp).connect(fg).connect(this.master);
    fly.start(now + 0.026);
    fly.stop(now + 0.33);
  }

  /** Soft subtle click when the button returns home and tucks its bat away. */
  public playSettle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.032);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.048);
  }
}

export const batAudio = new BatAudioEngine();
