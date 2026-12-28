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

  /** Satisfying, sharp maple baseball bat CRACK (tight, crisp, never harsh/loud). */
  public playCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Ultra-crisp high-mid maple crack transient
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2950, now);
    hp.Q.setValueAtTime(2.6, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.32, now + 0.0012);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    snap.connect(hp).connect(sg).connect(this.master);
    snap.start(now);
    snap.stop(now + 0.038);

    // 2. Tight resonant wood harmonic (sweet-spot ash/maple ping without booming loudness)
    [
      {freq: 760, end: 420, gain: 0.19, dur: 0.052},
      {freq: 1520, end: 880, gain: 0.12, dur: 0.036},
      {freq: 210, end: 110, gain: 0.14, dur: 0.062},
    ].forEach((p) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.end, now + p.dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.0018);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.dur + 0.012);
      osc.connect(g).connect(this.master!);
      osc.start(now);
      osc.stop(now + p.dur + 0.02);
    });

    // 3. Soft quick air whistle as the key spins away
    const fly = ctx.createBufferSource();
    fly.buffer = this.noiseBuffer;
    const fbp = ctx.createBiquadFilter();
    fbp.type = 'bandpass';
    fbp.frequency.setValueAtTime(1750, now + 0.018);
    fbp.frequency.exponentialRampToValueAtTime(720, now + 0.28);
    fbp.Q.setValueAtTime(1.4, now + 0.018);
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now + 0.018);
    fg.gain.linearRampToValueAtTime(0.095, now + 0.042);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    fly.connect(fbp).connect(fg).connect(this.master);
    fly.start(now + 0.018);
    fly.stop(now + 0.32);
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
