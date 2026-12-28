/**
 * Restrained, crisp WebAudio Foley engine for LaunchTabButton.
 * Tuned to feel like a true miniature monochrome rocket popping out of an icon frame:
 * - Tiny mechanical fin-unfold / clamp-release tick at t=0
 * - Smooth pressurized thruster buildup during the pad shake
 * - Accelerating air/exhaust whoosh with gentle low-pass rolloff & subtle left-to-right pan
 * - Whisper-quiet detent click when the replacement arrow settles back into the tray
 */
class LaunchAudioEngine {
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
      const len = Math.floor(sr * 1.4);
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
        data[i] = (b0 + b1 + b2 + w * 0.09) * 1.65;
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

  /**
   * Subtle mechanical detent + ignition -> accelerating liftoff panning up-right:
   * - 0.00–0.04s: crisp miniature fin-unfold / latch tick
   * - 0.00–0.28s: thruster hiss rises steadily through the pad shake
   * - 0.28–0.80s: smooth low body swell + accelerating filtered jet whoosh panning right with gentle distance rolloff
   */
  public playLaunch() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    // Route moving liftoff layers through a subtle stereo panner when supported
    const panNode =
      typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    const out: AudioNode = panNode ?? this.master;
    if (panNode) {
      panNode.pan.setValueAtTime(-0.08, now);
      panNode.pan.linearRampToValueAtTime(0.02, now + 0.28);
      panNode.pan.exponentialRampToValueAtTime(0.38, now + 0.78);
      panNode.connect(this.master);
    }

    // 0. Crisp mechanical fin-unfold / clamp-release micro-tick at ignition
    const tick = ctx.createOscillator();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(1480 * jitter, now);
    tick.frequency.exponentialRampToValueAtTime(620 * jitter, now + 0.022);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.09, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    tick.connect(tg).connect(this.master);
    tick.start(now);
    tick.stop(now + 0.032);

    const tickSnap = ctx.createBufferSource();
    tickSnap.buffer = this.pinkBuffer;
    const tbp = ctx.createBiquadFilter();
    tbp.type = 'bandpass';
    tbp.frequency.setValueAtTime(2800 * jitter, now);
    tbp.Q.setValueAtTime(2.6, now);
    const tsg = ctx.createGain();
    tsg.gain.setValueAtTime(0.001, now);
    tsg.gain.linearRampToValueAtTime(0.14, now + 0.002);
    tsg.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    tickSnap.connect(tbp).connect(tsg).connect(this.master);
    tickSnap.start(now);
    tickSnap.stop(now + 0.022);

    // 1. Continuous thruster buildup swelling smoothly from ignition into liftoff
    const exhaust = ctx.createBufferSource();
    exhaust.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380 * jitter, now);
    bp.frequency.exponentialRampToValueAtTime(1020 * jitter, now + 0.28);
    bp.frequency.exponentialRampToValueAtTime(2250 * jitter, now + 0.48);
    bp.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.80);
    bp.Q.setValueAtTime(0.95, now);

    // Gentle distance low-pass rolloff as it climbs off-frame
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200, now);
    lp.frequency.setValueAtTime(4200, now + 0.36);
    lp.frequency.exponentialRampToValueAtTime(1350, now + 0.82);

    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.001, now);
    eg.gain.linearRampToValueAtTime(0.11, now + 0.24);
    eg.gain.linearRampToValueAtTime(0.28, now + 0.36);
    eg.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    exhaust.connect(bp).connect(lp).connect(eg).connect(out);
    exhaust.start(now);
    exhaust.stop(now + 0.85);

    // 2. Soft low thrust bed (warm round sine, never buzzy) supporting the shake + heave
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(88, now + 0.05);
    body.frequency.linearRampToValueAtTime(108, now + 0.29);
    body.frequency.exponentialRampToValueAtTime(58, now + 0.64);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, now + 0.05);
    bg.gain.linearRampToValueAtTime(0.085, now + 0.27);
    bg.gain.linearRampToValueAtTime(0.10, now + 0.35);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
    body.connect(bg).connect(out);
    body.start(now + 0.05);
    body.stop(now + 0.69);

    // 3. Gentle rising turbine/altitude sheen during ascent
    const sheen = ctx.createOscillator();
    sheen.type = 'sine';
    sheen.frequency.setValueAtTime(240 * jitter, now + 0.14);
    sheen.frequency.exponentialRampToValueAtTime(780 * jitter, now + 0.56);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now + 0.14);
    sg.gain.linearRampToValueAtTime(0.022, now + 0.34);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    sheen.connect(sg).connect(out);
    sheen.start(now + 0.14);
    sheen.stop(now + 0.68);
  }

  /**
   * Whisper-quiet mechanical detent as the fresh external-link arrow seats back into its tray.
   */
  public playReturnClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const click = ctx.createOscillator();
    click.type = 'sine';
    click.frequency.setValueAtTime(720 * jitter, now);
    click.frequency.exponentialRampToValueAtTime(340 * jitter, now + 0.024);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    click.connect(g).connect(this.master);
    click.start(now);
    click.stop(now + 0.036);
  }
}

export const launchAudio = new LaunchAudioEngine();
