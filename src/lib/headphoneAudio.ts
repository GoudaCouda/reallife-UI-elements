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

  /** Clean, minimal non-realistic two-note descending mute chime (soft, calm, zero noise). */
  public playSigh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    [
      {freq: 523.25, t: 0, dur: 0.14, gain: 0.085}, // C5
      {freq: 392.0, t: 0.085, dur: 0.22, gain: 0.075}, // G4 (soft descending "off" interval)
    ].forEach((n) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(n.gain, now + n.t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.dur);
      osc.connect(g).connect(this.master!);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.02);
    });
  }

  /** Light playful flick sound when one arm flings the headphones off. */
  public playHeadphonesOff() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const flick = ctx.createOscillator();
    flick.type = 'triangle';
    flick.frequency.setValueAtTime(240, now);
    flick.frequency.exponentialRampToValueAtTime(520, now + 0.055);
    flick.frequency.exponentialRampToValueAtTime(190, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    flick.connect(g).connect(this.master);
    flick.start(now);
    flick.stop(now + 0.16);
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
