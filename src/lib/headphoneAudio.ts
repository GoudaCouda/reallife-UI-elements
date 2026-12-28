/**
 * Restrained WebAudio Foley engine for HeadphoneMuteButton.
 * Zero external assets; routed through a DynamicsCompressorNode master bus:
 * - Soft subtle slide as arms reach up (no dramatic pop!)
 * - Cushioned leather ear-cup thump-seal as headphones clamp onto the button
 * - Tiny, tired synthesized breath sigh
 * - Strictly silent when muted pings arrive (only plays chime when unmuted)
 */
class HeadphoneAudioEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
  private pinkBuffer: AudioBuffer | null = null;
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
      this.master.attack.setValueAtTime(0.006, this.ctx.currentTime);
      this.master.release.setValueAtTime(0.14, this.ctx.currentTime);
      this.master.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.pinkBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.0);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.09) * 1.6;
      }
      this.pinkBuffer = buf;
    }

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Cushioned leather ear-cup thump-seal as headphones clamp down. */
  public playHeadphonesOn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(132, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.28, now + 0.008);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.16);

    const cushion = ctx.createBufferSource();
    cushion.buffer = this.pinkBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(580, now);
    lp.frequency.exponentialRampToValueAtTime(200, now + 0.1);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.14, now + 0.01);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    cushion.connect(lp).connect(cg).connect(this.master);
    cushion.start(now);
    cushion.stop(now + 0.13);
  }

  /** Tiny, dry, annoyed breath sigh right after putting headphones on. */
  public playSigh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;

    const breath = ctx.createBufferSource();
    breath.buffer = this.pinkBuffer;

    // Gentle nasal/mouth exhale formant sweeping downward
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(580, now + 0.22);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.44);
    bp.Q.setValueAtTime(1.8, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.065);
    g.gain.setValueAtTime(0.11, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    breath.connect(bp).connect(g).connect(this.master);
    breath.start(now);
    breath.stop(now + 0.5);
  }

  /** Quiet light lift release when removing the headphones. */
  public playHeadphonesOff() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;

    const lift = ctx.createOscillator();
    lift.type = 'sine';
    lift.frequency.setValueAtTime(140, now);
    lift.frequency.exponentialRampToValueAtTime(255, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    lift.connect(g).connect(this.master);
    lift.start(now);
    lift.stop(now + 0.09);
  }

  /** Crisp bell notification chime — ONLY called when unmuted. */
  public playPing() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    [
      {freq: 880, vol: 0.18, decay: 0.36},
      {freq: 1760, vol: 0.075, decay: 0.22},
    ].forEach((p) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.vol, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g).connect(this.master!);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    });
  }
}

export const headphoneAudio = new HeadphoneAudioEngine();
