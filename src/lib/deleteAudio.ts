/**
 * Synthesized Foley WebAudio engine for the physical Delete File control.
 * Zero tonal synth beeps — strictly filtered noise transients and damped metallic partials.
 */
class DeleteAudioEngine {
  private ctx: AudioContext | null = null;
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
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /** Warm walnut-handle pickup tap */
  public playHammerGrab() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.Q.setValueAtTime(2.4, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.04);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.045);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.07, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Forged steel hammer striking a solid machined brass padlock.
   * Pitch rises slightly with accumulated structural loosening.
   */
  public playPadlockHit(intensity = 0.7, damageRatio = 0.3) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.25, Math.min(1, intensity));

    // Crisp transient metallic click
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2800 + damageRatio * 900, now);
    hp.Q.setValueAtTime(1.8, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    noise.connect(hp).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.035);

    // Solid brass inharmonic bell partials
    const pitchShift = 1 + damageRatio * 0.14;
    const partials = [
      {freq: 920 * pitchShift, gain: 0.11 * vol, decay: 0.19},
      {freq: 1710 * pitchShift, gain: 0.075 * vol, decay: 0.14},
      {freq: 2680 * pitchShift, gain: 0.045 * vol, decay: 0.09},
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.96, now + p.decay);
      const og = ctx.createGain();
      og.gain.setValueAtTime(p.gain, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(og).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.01);
    }

    // Heavy low punch
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.2 * vol, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thump.connect(tg).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.11);
  }

  /** Brass shackle snap + lock tumbling free */
  public playPadlockBreak() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Sharp snap
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400, now);
    bp.Q.setValueAtTime(2.6, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.26, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    snap.connect(bp).connect(sg).connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.05);

    // Shackle ring + spring pop
    const pingFreqs = [1320, 2190, 3140];
    pingFreqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    });

    // Subtle secondary tumble clink after drop delay
    const bounceAt = now + 0.28;
    const bOsc = ctx.createOscillator();
    bOsc.type = 'sine';
    bOsc.frequency.setValueAtTime(1120, bounceAt);
    bOsc.frequency.exponentialRampToValueAtTime(980, bounceAt + 0.11);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.045, bounceAt);
    bg.gain.exponentialRampToValueAtTime(0.001, bounceAt + 0.12);
    bOsc.connect(bg).connect(ctx.destination);
    bOsc.start(bounceAt);
    bOsc.stop(bounceAt + 0.13);
  }

  /** Polycarbonate cover latch release + damped hinge lift */
  public playGlassOpen() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Crisp acrylic latch tick
    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.Q.setValueAtTime(3.2, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    click.connect(bp).connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.026);

    // Smooth damped hinge sweep
    const sweep = ctx.createBufferSource();
    sweep.buffer = this.noiseBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(420, now + 0.02);
    sbp.frequency.exponentialRampToValueAtTime(1150, now + 0.18);
    sbp.Q.setValueAtTime(1.4, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.035, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    sweep.connect(sbp).connect(sg).connect(ctx.destination);
    sweep.start(now + 0.02);
    sweep.stop(now + 0.21);
  }

  /** Tactile aluminum plunger press click */
  public playButtonPress() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.setValueAtTime(2.8, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.025);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(56, now + 0.055);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.14, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Micro-burst of crisp cross-cut paper tearing while holding Delete */
  public playShredTick(progress: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Paper rip burst
    const rip = ctx.createBufferSource();
    rip.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const baseFreq = 1650 + Math.random() * 1450 + progress * 420;
    bp.frequency.setValueAtTime(baseFreq, now);
    bp.Q.setValueAtTime(1.5, now);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.052 + Math.random() * 0.024, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.036 + Math.random() * 0.02);
    rip.connect(bp).connect(rg).connect(ctx.destination);
    rip.start(now, Math.random() * 0.35);
    rip.stop(now + 0.07);

    // Very subtle low motor hum pulse
    const hum = ctx.createOscillator();
    hum.type = 'triangle';
    hum.frequency.setValueAtTime(64 + progress * 16, now);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.022, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    hum.connect(hg).connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 0.065);
  }

  /** Quiet mechanical stop once the document finishes feeding */
  public playShredComplete() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.Q.setValueAtTime(3.2, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    click.connect(bp).connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.035);
  }
}

export const deleteAudio = new DeleteAudioEngine();
