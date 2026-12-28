/**
 * Tactile Mechanical Foley WebAudio engine for PlungerRefreshButton.
 * Modeled after a precision steel ratchet & pinball plunger:
 * - Soft progressive ratchet clicks while compressing the coil
 * - Crisp detent latch clack right at the catch point
 * - Tight metallic frame thwack + subtle damped spring release on snap-back
 */
class PlungerAudioEngine {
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
      this.master.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.master.knee.setValueAtTime(10, this.ctx.currentTime);
      this.master.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.master.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.master.release.setValueAtTime(0.09, this.ctx.currentTime);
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

  /** Soft brushed-steel pawl tick rising slightly in pitch with spring tension (step 0..3) */
  public playRatchet(step = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(4, step));

    // Crisp micro transient
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900 + clamped * 280, now);
    bp.Q.setValueAtTime(4.8, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.11 + clamped * 0.018, now + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    noise.connect(bp).connect(ng).connect(this.master);
    noise.start(now);
    noise.stop(now + 0.028);

    // Subtle steel spring body ping
    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(620 + clamped * 110, now);
    ping.frequency.exponentialRampToValueAtTime(440 + clamped * 80, now + 0.026);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.036 + clamped * 0.006, now + 0.002);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    ping.connect(pg).connect(this.master);
    ping.start(now);
    ping.stop(now + 0.035);
  }

  /** Crisp catch-point detent clack once pulled past threshold */
  public playCatch() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(340, now);
    thud.frequency.exponentialRampToValueAtTime(150, now + 0.042);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.14, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.055);

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3200, now);
    bp.Q.setValueAtTime(5.2, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.16, now + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    click.connect(bp).connect(cg).connect(this.master);
    click.start(now);
    click.stop(now + 0.03);
  }

  /** Snappy pinball-plunger recoil thwack + tight damped metallic spring settle */
  public playSnap() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Fast upward slide whoosh
    const slide = ctx.createBufferSource();
    slide.buffer = this.noiseBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(800, now);
    sbp.frequency.exponentialRampToValueAtTime(2800, now + 0.055);
    sbp.Q.setValueAtTime(1.4, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.16, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    slide.connect(sbp).connect(sg).connect(this.master);
    slide.start(now);
    slide.stop(now + 0.09);

    // 2. Crisp plunger housing stop impact ("thwack")
    const hit = ctx.createOscillator();
    hit.type = 'sine';
    hit.frequency.setValueAtTime(240, now + 0.048);
    hit.frequency.exponentialRampToValueAtTime(88, now + 0.13);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.001, now + 0.048);
    hg.gain.linearRampToValueAtTime(0.26, now + 0.052);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
    hit.connect(hg).connect(this.master);
    hit.start(now + 0.048);
    hit.stop(now + 0.155);

    const stopClick = ctx.createBufferSource();
    stopClick.buffer = this.noiseBuffer;
    const cbp = ctx.createBiquadFilter();
    cbp.type = 'bandpass';
    cbp.frequency.setValueAtTime(2600, now + 0.048);
    cbp.Q.setValueAtTime(3.2, now + 0.048);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now + 0.048);
    cg.gain.linearRampToValueAtTime(0.18, now + 0.051);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
    stopClick.connect(cbp).connect(cg).connect(this.master);
    stopClick.start(now + 0.048);
    stopClick.stop(now + 0.085);

    // 3. Subtle damped steel coil ring (clean, restrained — never cartoonish)
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(880, now + 0.052);
    ring.frequency.exponentialRampToValueAtTime(1020, now + 0.085);
    ring.frequency.exponentialRampToValueAtTime(920, now + 0.16);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now + 0.052);
    rg.gain.linearRampToValueAtTime(0.04, now + 0.058);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    ring.connect(rg).connect(this.master);
    ring.start(now + 0.052);
    ring.stop(now + 0.22);
  }

  /** Soft damped slide-back when released before reaching the catch point */
  public playCancel() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.085);
  }
}

export const plungerAudio = new PlungerAudioEngine();
