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

  /** Gentle, airy "shhh" sound hushing the notifications as the headphones seat. */
  public playSigh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    // Soft sibilant "sh" formant band (gentle, airy, never harsh)
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(1750, now + 0.34);
    bp.Q.setValueAtTime(1.25, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.055);
    g.gain.setValueAtTime(0.08, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(bp).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + 0.39);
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
