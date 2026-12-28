/**
 * Restrained WebAudio Foley engine for BurnApiKeyRow.
 * Synthesizes a dry, tactile paper-and-ember burn with zero external assets:
 * - Soft match/flint ignition flick at t=0
 * - Gentle filtered pink-noise burn hiss sweeping quietly as the key chars away
 * - Sparse organic micro-crackles distributed along the burn edge
 * - Quiet dying exhale as the final ember extinguishes
 */
class BurnAudioEngine {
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
      const len = Math.floor(sr * 1.8);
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
   * Plays the full key-revoke burn (~1.38s total):
   * dry ignition flick -> quiet sweeping ember hiss + sparse crackles -> soft extinguish.
   */
  public playBurn(durationMs = 1320) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;
    const dur = durationMs / 1000;
    const jitter = 0.95 + Math.random() * 0.1;

    // 1. Dry ignition flick + faint warm puff at the right edge
    const strike = ctx.createBufferSource();
    strike.buffer = this.pinkBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(2600 * jitter, now);
    sbp.frequency.exponentialRampToValueAtTime(920 * jitter, now + 0.065);
    sbp.Q.setValueAtTime(2.2, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.24, now + 0.004);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.078);
    strike.connect(sbp).connect(sg).connect(this.master);
    strike.start(now);
    strike.stop(now + 0.09);

    const puff = ctx.createOscillator();
    puff.type = 'sine';
    puff.frequency.setValueAtTime(145 * jitter, now);
    puff.frequency.exponentialRampToValueAtTime(56 * jitter, now + 0.11);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.11, now + 0.012);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    puff.connect(pg).connect(this.master);
    puff.start(now);
    puff.stop(now + 0.13);

    // 2. Continuous restrained burn hiss sweeping smoothly downward as the key disappears
    const burn = ctx.createBufferSource();
    burn.buffer = this.pinkBuffer;
    const bbp = ctx.createBiquadFilter();
    bbp.type = 'bandpass';
    bbp.frequency.setValueAtTime(1420 * jitter, now + 0.03);
    bbp.frequency.exponentialRampToValueAtTime(940 * jitter, now + dur * 0.55);
    bbp.frequency.exponentialRampToValueAtTime(480 * jitter, now + dur + 0.12);
    bbp.Q.setValueAtTime(1.15, now + 0.03);

    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, now + 0.02);
    bg.gain.linearRampToValueAtTime(0.14, now + 0.14);
    bg.gain.setValueAtTime(0.13, now + dur * 0.72);
    bg.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.16);
    burn.connect(bbp).connect(bg).connect(this.master);
    burn.start(now + 0.02);
    burn.stop(now + dur + 0.18);

    // 3. Sparse organic paper micro-crackles distributed along the burn
    const crackleCount = 10;
    for (let i = 0; i < crackleCount; i++) {
      const t = now + 0.09 + ((i + Math.random() * 0.85) / crackleCount) * (dur - 0.14);
      const crk = ctx.createBufferSource();
      crk.buffer = this.pinkBuffer;
      const cbp = ctx.createBiquadFilter();
      cbp.type = 'bandpass';
      cbp.frequency.setValueAtTime((1900 + Math.random() * 2400) * jitter, t);
      cbp.Q.setValueAtTime(3.2, t);
      const cg = ctx.createGain();
      const peak = 0.045 + Math.random() * 0.085;
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(peak, t + 0.002);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.016 + Math.random() * 0.018);
      crk.connect(cbp).connect(cg).connect(this.master);
      crk.start(t, Math.random() * 0.8, 0.045);
    }

    // 4. Subtle dying exhale right as the ember reaches the left edge
    const out = ctx.createOscillator();
    out.type = 'sine';
    out.frequency.setValueAtTime(310, now + dur - 0.06);
    out.frequency.exponentialRampToValueAtTime(140, now + dur + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.001, now + dur - 0.06);
    og.gain.linearRampToValueAtTime(0.028, now + dur - 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.11);
    out.connect(og).connect(this.master);
    out.start(now + dur - 0.06);
    out.stop(now + dur + 0.12);
  }

  /** Subtle dry click when restoring a demo key. */
  public playRestore() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.026);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Rising mechanical tension tick as the Revoke button squeezes to charge. */
  public playChargeTick(progress: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const freq = 240 + progress * 380;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.022);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.032 + progress * 0.045, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /** Spring release + quick zipping flame streak fired toward the API key corner. */
  public playSparkLaunch() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;

    // 1. Crisp spring snap release
    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(620, now);
    snap.frequency.exponentialRampToValueAtTime(160, now + 0.045);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.16, now + 0.004);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    snap.connect(sg).connect(this.master);
    snap.start(now);
    snap.stop(now + 0.06);

    // 2. Quick fiery whoosh zipping right-to-left across the gap
    const zip = ctx.createBufferSource();
    zip.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(840, now + 0.17);
    bp.Q.setValueAtTime(1.6, now);
    const zg = ctx.createGain();
    zg.gain.setValueAtTime(0.001, now);
    zg.gain.linearRampToValueAtTime(0.22, now + 0.018);
    zg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    zip.connect(bp).connect(zg).connect(this.master);
    zip.start(now);
    zip.stop(now + 0.21);
  }

  /** Weak little pop + hiss when releasing Revoke early and the spark falls short. */
  public playShortFizzle(charge: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;
    const power = Math.max(0.25, Math.min(1, charge));

    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(320 + power * 180, now);
    pop.frequency.exponentialRampToValueAtTime(110, now + 0.045);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.08 * power, now + 0.004);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    pop.connect(pg).connect(this.master);
    pop.start(now);
    pop.stop(now + 0.06);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.pinkBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    bp.Q.setValueAtTime(1.5, now);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.11 * power, now + 0.012);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    hiss.connect(bp).connect(hg).connect(this.master);
    hiss.start(now);
    hiss.stop(now + 0.21);
  }

  /** Crisp arrow/dart "thwip-thunk" when the flaming first letter sticks sideways into the key corner. */
  public playArrowThwip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.pinkBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    // 1. Sharp fiber/paper pierce transient
    const snap = ctx.createBufferSource();
    snap.buffer = this.pinkBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(2400 * jitter, now);
    sbp.Q.setValueAtTime(2.4, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.28, now + 0.002);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    snap.connect(sbp).connect(sg).connect(this.master);
    snap.start(now);
    snap.stop(now + 0.04);

    // 2. Solid woody "thunk" of the letter lodging into the slip
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(190 * jitter, now);
    thud.frequency.exponentialRampToValueAtTime(58 * jitter, now + 0.07);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.26, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.095);

    // 3. Subtle damped shaft wobble/twang after impact
    const twang = ctx.createOscillator();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(340 * jitter, now + 0.006);
    twang.frequency.exponentialRampToValueAtTime(245 * jitter, now + 0.09);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.006);
    wg.gain.linearRampToValueAtTime(0.065, now + 0.012);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    twang.connect(wg).connect(this.master);
    twang.start(now + 0.006);
    twang.stop(now + 0.12);
  }
}

export const burnAudio = new BurnAudioEngine();
