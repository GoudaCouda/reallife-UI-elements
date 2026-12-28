/**
 * Clean, minimal WebAudio Foley engine for HeadphoneMuteButton.
 * Zero external assets; routed through a DynamicsCompressorNode master bus:
 * - Soft cushioned ear-cup tap when the headphones seat flush onto the button
 * - Cute, dry, pitched closed-mouth "hmm" hum (NO noisy static!)
 * - Light crisp lift click when unmuting
 * - Strictly silent when muted pings arrive
 */
class HeadphoneAudioEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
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

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Soft cushioned ear-cup seal tap as the headphones hug the button edges. */
  public playHeadphonesOn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(150, now);
    thud.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.2, now + 0.006);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.11);
  }

  /** Cute, pitched, irritated closed-mouth "hmm" hum (zero white-noise static). */
  public playSigh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(560, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    lp.connect(this.master);

    // Warm pitched vocal-like hum dipping down ("hmmm")
    const fund = ctx.createOscillator();
    fund.type = 'triangle';
    fund.frequency.setValueAtTime(220, now);
    fund.frequency.linearRampToValueAtTime(212, now + 0.05);
    fund.frequency.exponentialRampToValueAtTime(148, now + 0.26);

    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, now);
    fg.gain.linearRampToValueAtTime(0.14, now + 0.032);
    fg.gain.setValueAtTime(0.125, now + 0.11);
    fg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    fund.connect(fg).connect(lp);
    fund.start(now);
    fund.stop(now + 0.3);

    // Subtle soft octave harmonic for human "hmm" warmth
    const harm = ctx.createOscillator();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(440, now);
    harm.frequency.linearRampToValueAtTime(424, now + 0.05);
    harm.frequency.exponentialRampToValueAtTime(296, now + 0.26);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.04, now + 0.032);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    harm.connect(hg).connect(lp);
    harm.start(now);
    harm.stop(now + 0.28);
  }

  /** Quiet light lift release when removing the headphones. */
  public playHeadphonesOff() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const lift = ctx.createOscillator();
    lift.type = 'sine';
    lift.frequency.setValueAtTime(175, now);
    lift.frequency.exponentialRampToValueAtTime(290, now + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    lift.connect(g).connect(this.master);
    lift.start(now);
    lift.stop(now + 0.08);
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
