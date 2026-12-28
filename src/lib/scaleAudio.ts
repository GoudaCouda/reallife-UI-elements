/**
 * Synthesized Foley WebAudio engine for the Mechanical Rotary Drum Upload Scale.
 * Strictly dry mechanical transients, ratchet clicks, spring pan thumps, and sapphire glass fracture.
 */
class ScaleAudioEngine {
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
      const length = Math.floor(sampleRate * 0.5);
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

  /** Soft subtle lift whoosh when the parcel rises to be placed onto the scale */
  public playLift() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.11);
    bp.Q.setValueAtTime(1.2, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.035, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  /** Weighted parcel landing on a brushed-aluminum spring-scale platter */
  public playFileDrop(massRatio: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const m = Math.max(0.25, Math.min(1.5, massRatio));

    // Spring-column body thud
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(160 - m * 42, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.13);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(Math.min(0.3, 0.14 + m * 0.1), now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thump.connect(tg).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.16);

    // Metallic platter contact slap
    const tap = ctx.createBufferSource();
    tap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650 - m * 280, now);
    bp.Q.setValueAtTime(2.4, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.095 * Math.min(1.25, m), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    tap.connect(bp).connect(ng).connect(ctx.destination);
    tap.start(now);
    tap.stop(now + 0.032);

    // Faint aluminum pan resonance ring
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(520 - m * 70, now);
    ring.frequency.exponentialRampToValueAtTime(410 - m * 50, now + 0.09);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.022, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    ring.connect(rg).connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.1);
  }

  /**
   * Dry mechanical rotary-dial / gear-pawl ratchet click.
   * Pass `speedNorm` (0..1) so fast drum spinning sounds crisper and louder,
   * slowing down to distinct tactile escapement clicks right before settling.
   */
  public playRotaryTick(speedNorm = 0.5, forward = true) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const spd = Math.max(0.12, Math.min(1, speedNorm));

    // Primary sharp ratchet tooth click (short band-passed impulse)
    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const baseFreq = forward ? 2600 : 1950;
    bp.frequency.setValueAtTime(baseFreq + spd * 950 + (Math.random() - 0.5) * 180, now);
    bp.Q.setValueAtTime(4.8, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.05 + spd * 0.045, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.009 + spd * 0.004);
    click.connect(bp).connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.016);

    // Low hollow drum-casing body tick
    const body = ctx.createBufferSource();
    body.buffer = this.noiseBuffer;
    const lbp = ctx.createBiquadFilter();
    lbp.type = 'bandpass';
    lbp.frequency.setValueAtTime(620 + (forward ? 80 : -60), now);
    lbp.Q.setValueAtTime(2.6, now);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.028 + spd * 0.02, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    body.connect(lbp).connect(bg).connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.02);
  }

  /** Crisp single mechanical detent settling into lock for accepted files */
  public playBalanceLock() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Tiny double pawl seat (click-clack 22ms apart)
    [0, 0.024].forEach((offset, i) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(i === 0 ? 1900 : 2850, now + offset);
      bp.Q.setValueAtTime(4.2, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.065 : 0.048, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.016);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now + offset);
      src.stop(now + offset + 0.022);
    });

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(280, now + 0.02);
    body.frequency.exponentialRampToValueAtTime(140, now + 0.07);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.04, now + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    body.connect(bg).connect(ctx.destination);
    body.start(now + 0.02);
    body.stop(now + 0.085);
  }

  /** Hard mechanical end-stop bottoming out past the 5 MB limit */
  public playLimitStopClank() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(126, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.19);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.24, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);

    const clack = ctx.createBufferSource();
    clack.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, now);
    bp.Q.setValueAtTime(3.0, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.15, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    clack.connect(bp).connect(cg).connect(ctx.destination);
    clack.start(now);
    clack.stop(now + 0.042);
  }

  /** Brittle hairline crack across the sapphire dial window */
  public playGlassCrack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Initial high-tension snap
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.16, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    snap.connect(hp).connect(sg).connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.028);

    // Secondary brittle crystalline stress fractures radiating outward
    const shards = [
      {t: 0.016, f: 5200, g: 0.11, d: 0.018},
      {t: 0.042, f: 6100, g: 0.075, d: 0.014},
      {t: 0.078, f: 4400, g: 0.05, d: 0.016},
    ];
    shards.forEach(({t, f, g, d}) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuffer!;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f, now + t);
      bp.Q.setValueAtTime(3.2, now + t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(g, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      s.connect(bp).connect(gain).connect(ctx.destination);
      s.start(now + t);
      s.stop(now + t + d + 0.005);

      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(f * 0.72, now + t);
      ping.frequency.exponentialRampToValueAtTime(f * 0.45, now + t + 0.03);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(g * 0.14, now + t);
      pg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.032);
      ping.connect(pg).connect(ctx.destination);
      ping.start(now + t);
      ping.stop(now + t + 0.035);
    });
  }
}

export const scaleAudio = new ScaleAudioEngine();
