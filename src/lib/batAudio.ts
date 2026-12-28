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

  /** Dry, punchy wooden baseball bat CRACK (firecracker snap + damped wood body). */
  public playCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Soft-clipper for crisp snap without harsh digital clipping
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = Math.tanh(x * 3.0);
    }
    shaper.curve = curve;
    shaper.connect(this.master);

    // 1. Broadband "CRACK" transient (the ball snapping off the barrel: 0–12ms)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackBp = ctx.createBiquadFilter();
    crackBp.type = 'bandpass';
    crackBp.frequency.setValueAtTime(1450, now);
    crackBp.Q.setValueAtTime(0.75, now); // wide Q = dry snap, not metallic whistle

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(0.85, now + 0.0006);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

    crack.connect(crackBp).connect(crackGain).connect(shaper);
    crack.start(now);
    crack.stop(now + 0.02);

    // 2. Dense, heavily damped wood "thwack" (low-mid body, NO high ceramic ring)
    const jitter = 0.96 + Math.random() * 0.08;
    [
      {freq: 195 * jitter, gain: 0.34, dur: 0.028}, // solid barrel mass
      {freq: 580 * jitter, gain: 0.3, dur: 0.018}, // dense maple knock
      {freq: 940 * jitter, gain: 0.16, dur: 0.011}, // quick wood bite
    ].forEach((m) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(m.freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(m.gain, now + 0.0008);
      g.gain.exponentialRampToValueAtTime(0.001, now + m.dur);

      osc.connect(g).connect(shaper);
      osc.start(now);
      osc.stop(now + m.dur + 0.008);
    });

    // 3. Subtle 22ms "open air" slapback (sells the crack in space)
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.setValueAtTime(1100, now + 0.022);
    airBp.Q.setValueAtTime(0.9, now + 0.022);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.001, now + 0.022);
    airGain.gain.linearRampToValueAtTime(0.11, now + 0.026);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    air.connect(airBp).connect(airGain).connect(this.master);
    air.start(now + 0.022);
    air.stop(now + 0.095);

    // 4. Quick air whistle as the key spins away
    const fly = ctx.createBufferSource();
    fly.buffer = this.noiseBuffer;
    const fbp = ctx.createBiquadFilter();
    fbp.type = 'bandpass';
    fbp.frequency.setValueAtTime(1750, now + 0.03);
    fbp.frequency.exponentialRampToValueAtTime(720, now + 0.29);
    fbp.Q.setValueAtTime(1.4, now + 0.03);

    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now + 0.03);
    fg.gain.linearRampToValueAtTime(0.085, now + 0.055);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);

    fly.connect(fbp).connect(fg).connect(this.master);
    fly.start(now + 0.03);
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
