/**
 * Close-miked Foley WebAudio engine for TearCopyButton.
 * Timed intentionally to the physical sequence:
 * 1. Slot open detent (0ms)
 * 2. Stepped miniature thermal printer feed (70ms -> 410ms, 5 crisp tiny micro-steps)
 * 3. Deliberate pause while hanging from tear teeth (410ms -> 490ms)
 * 4. Diagonal left-to-right rip across serrated steel teeth (490ms -> 640ms)
 * 5. Crisp final snap-off pop (655ms) + soft confirmation tick (700ms)
 */
class TearAudioEngine {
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
      this.master.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.master.release.setValueAtTime(0.09, this.ctx.currentTime);
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.8);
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

  /** Step 1: Tiny crisp mechanical slot detent */
  public playSlotOpen() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const punch = ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(260, now);
    punch.frequency.exponentialRampToValueAtTime(98, now + 0.028);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.14, now + 0.003);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    punch.connect(pg).connect(this.master);
    punch.start(now);
    punch.stop(now + 0.042);

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900, now);
    bp.Q.setValueAtTime(3.6, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.12, now + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    click.connect(bp).connect(cg).connect(this.master);
    click.start(now);
    click.stop(now + 0.02);
  }

  /** Step 2: Single subtle miniature thermal paper line-feed step */
  public playFeedStep(stepIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Tiny stepper roller tick
    const tick = ctx.createOscillator();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(420 + stepIndex * 28, now);
    tick.frequency.exponentialRampToValueAtTime(190, now + 0.022);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.075, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    tick.connect(tg).connect(this.master);
    tick.start(now);
    tick.stop(now + 0.03);

    // Whisper of crisp thermal paper sliding past the rubber roller
    const slide = ctx.createBufferSource();
    slide.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100 + stepIndex * 140, now);
    bp.Q.setValueAtTime(1.6, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.055, now + 0.006);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    slide.connect(bp).connect(sg).connect(this.master);
    slide.start(now, Math.random() * 0.25);
    slide.stop(now + 0.056);
  }

  /** Step 3: Deliberate diagonal rip across serrated steel tear teeth + crisp snap-off */
  public playRip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 6 organic dry fiber tears zipping left-to-right across the perforated seam
    const offsets = [0.0, 0.017, 0.033, 0.05, 0.068, 0.088];
    offsets.forEach((off, idx) => {
      const t = now + off;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;

      const freq = 1850 + idx * 360 + (Math.random() * 180 - 90);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, t);
      bp.Q.setValueAtTime(2.2 + Math.random() * 0.5, t);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(980, t);

      const amp = 0.14 + idx * 0.02;
      const dur = 0.02 + (idx % 2) * 0.005;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(bp).connect(hp).connect(g).connect(this.master!);
      src.start(t, Math.random() * 0.35);
      src.stop(t + dur + 0.008);
    });

    // Crisp bright snap as the last right-hand corner frees cleanly
    const snapT = now + 0.112;
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(4350, snapT);
    sbp.Q.setValueAtTime(2.6, snapT);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, snapT);
    sg.gain.linearRampToValueAtTime(0.24, snapT + 0.003);
    sg.gain.exponentialRampToValueAtTime(0.001, snapT + 0.026);
    snap.connect(sbp).connect(sg).connect(this.master);
    snap.start(snapT, 0.4);
    snap.stop(snapT + 0.034);

    // Whisper confirmation ping as the check icon settles
    const tickT = now + 0.165;
    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1480, tickT);
    ping.frequency.exponentialRampToValueAtTime(1568, tickT + 0.045);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.001, tickT);
    pGain.gain.linearRampToValueAtTime(0.042, tickT + 0.005);
    pGain.gain.exponentialRampToValueAtTime(0.001, tickT + 0.072);
    ping.connect(pGain).connect(this.master);
    ping.start(tickT);
    ping.stop(tickT + 0.082);
  }
}

export const tearAudio = new TearAudioEngine();
