/**
 * Synthesized Foley WebAudio engine for the Terms stamp & sealed envelope Submit control.
 * Rich walnut-stamp impact, rubber ink kiss, heavyweight cotton-paper folds, and glossy seal press.
 */
class DocumentAudioEngine {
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
      const length = Math.floor(sampleRate * 0.7);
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

  /** Heavy walnut-handle rubber stamp slamming & pushing firmly into cotton paper */
  public playStampThud() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Deep solid desk/paper low thump (extra umph!)
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(155, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.13);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.4, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thump.connect(tg).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.16);

    // 2. Crisp wooden block knock transient
    const wood = ctx.createBufferSource();
    wood.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.Q.setValueAtTime(2.6, now);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.26, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    wood.connect(bp).connect(wg).connect(ctx.destination);
    wood.start(now);
    wood.stop(now + 0.044);

    // 3. Subtle inked-rubber surface kiss + heavy follow-through push
    const squish = ctx.createBufferSource();
    squish.buffer = this.noiseBuffer;
    const hbp = ctx.createBiquadFilter();
    hbp.type = 'bandpass';
    hbp.frequency.setValueAtTime(2150, now + 0.008);
    hbp.frequency.exponentialRampToValueAtTime(1100, now + 0.075);
    hbp.Q.setValueAtTime(1.8, now + 0.008);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.075, now + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    squish.connect(hbp).connect(sg).connect(ctx.destination);
    squish.start(now + 0.008);
    squish.stop(now + 0.085);
  }

  /** Soft stamp peel / spring lift click */
  public playStampLift() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.035);
    bp.Q.setValueAtTime(2.2, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.05);
  }

  /** Clean soft paper-wipe sweep when undoing the stamped checkbox */
  public playUndoWipe() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.frequency.exponentialRampToValueAtTime(1050, now + 0.14);
    bp.Q.setValueAtTime(1.5, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.18);
  }

  /** Crisp heavyweight cotton-paper fold & crease sweep (restored rich Foley) */
  public playPaperFold(pitch = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const swoosh = ctx.createBufferSource();
    swoosh.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980 * pitch, now);
    bp.frequency.exponentialRampToValueAtTime(2350 * pitch, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(1400 * pitch, now + 0.24);
    bp.Q.setValueAtTime(1.15, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    swoosh.connect(bp).connect(g).connect(ctx.destination);
    swoosh.start(now);
    swoosh.stop(now + 0.28);

    const crease = ctx.createBufferSource();
    crease.buffer = this.noiseBuffer;
    const cbp = ctx.createBiquadFilter();
    cbp.type = 'highpass';
    cbp.frequency.setValueAtTime(2800 * pitch, now + 0.15);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now + 0.15);
    cg.gain.linearRampToValueAtTime(0.06, now + 0.165);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    crease.connect(cbp).connect(cg).connect(ctx.destination);
    crease.start(now + 0.15);
    crease.stop(now + 0.22);
  }

  /** Rich glossy crimson seal sticker pressing firmly onto the flap seam */
  public playSealStick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(195, now);
    thud.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.24, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thud.connect(tg).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.11);

    const press = ctx.createBufferSource();
    press.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, now);
    bp.frequency.exponentialRampToValueAtTime(1100, now + 0.075);
    bp.Q.setValueAtTime(2.0, now);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.095, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    press.connect(bp).connect(pg).connect(ctx.destination);
    press.start(now);
    press.stop(now + 0.095);

    const seat = ctx.createBufferSource();
    seat.buffer = this.noiseBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(3400, now + 0.045);
    sbp.Q.setValueAtTime(3.6, now + 0.045);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.058, now + 0.045);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    seat.connect(sbp).connect(sg).connect(ctx.destination);
    seat.start(now + 0.045);
    seat.stop(now + 0.075);
  }

  /** Soft dispatch swoosh when the sealed letter slides off to the next page */
  public playDispatch() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.22);
    bp.Q.setValueAtTime(1.1, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.3);
  }

  /** Subtle double nudge tap when clicking Submit before stamping agreement */
  public playWarningTap() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    [0, 0.065].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now + offset);
      osc.frequency.exponentialRampToValueAtTime(92, now + offset + 0.045);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }
}

export const documentAudio = new DocumentAudioEngine();
