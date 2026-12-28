/**
 * Synthesized Electrical Foley WebAudio engine for the minimalist BreakerThemeSwitch.
 * Crisp electric contact arcs, recognizable transformer power-down/power-up swells,
 * subtle pre-arc voltage tension, and clean staggered relay snaps — electric and rich,
 * without raw harsh sawtooth buzzing.
 */
class BreakerAudioEngine {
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
      const length = Math.floor(sampleRate * 1.4);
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

  /** Crisp short electric spark / arc crackle cluster (used when contacts make or break) */
  private playArcSpark(ctx: AudioContext, at: number, intensity = 1) {
    if (!this.noiseBuffer) return;
    // Three tiny staggered micro-crackles sound like a real electric arc jumping a gap
    const offsets = [0, 0.011, 0.025];
    const freqs = [3400, 4600, 2900];
    const vols = [0.22, 0.14, 0.11];

    offsets.forEach((off, i) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freqs[i], at + off);
      bp.Q.setValueAtTime(2.6 + i * 0.6, at + off);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vols[i] * intensity, at + off);
      g.gain.exponentialRampToValueAtTime(0.001, at + off + 0.019 + i * 0.006);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(at + off);
      src.stop(at + off + 0.032 + i * 0.006);
    });
  }

  /** Subtle energized detent click when the switch first engages tension */
  public playLeverRatchet(tension = 0.5) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600 + tension * 800, now);
    bp.Q.setValueAtTime(3.2, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.02);
  }

  /** Subtle pre-arc electric charge/tension rising as the switch slows over center */
  public playDetentStrain() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(120, now);
    hum.frequency.exponentialRampToValueAtTime(240, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.155);
    hum.connect(g).connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 0.165);

    // Tiny single static pre-snap as contacts near breakover
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3800, now + 0.05);
    bp.Q.setValueAtTime(3.5, now + 0.05);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.045, now + 0.05);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.066);
    s.connect(bp).connect(sg).connect(ctx.destination);
    s.start(now + 0.05);
    s.stop(now + 0.072);
  }

  /** Quick snap-back clack if released before clearing the heavy center detent */
  public playRevertClack() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.06);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.074);

    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.Q.setValueAtTime(2.8, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.08, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    s.connect(bp).connect(sg).connect(ctx.destination);
    s.start(now);
    s.stop(now + 0.026);
  }

  /** Subtle crisp relay tick with a hint of electric snap for staggered UI wake-ups */
  private scheduleRelay(ctx: AudioContext, at: number, freq: number, vol: number) {
    if (!this.noiseBuffer) return;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, at);
    bp.Q.setValueAtTime(3.6, at);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.015);
    s.connect(bp).connect(g).connect(ctx.destination);
    s.start(at);
    s.stop(at + 0.02);

    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(freq * 0.65, at);
    ping.frequency.exponentialRampToValueAtTime(freq * 0.35, at + 0.024);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(vol * 0.35, at);
    pg.gain.exponentialRampToValueAtTime(0.001, at + 0.028);
    ping.connect(pg).connect(ctx.destination);
    ping.start(at);
    ping.stop(at + 0.032);
  }

  /**
   * Throwing the breaker RIGHT -> Power Cut -> Blackout -> Backup Electrical Restore.
   * Crisp arc snap, smooth descending transformer whine (power dying), quiet blackout,
   * then an electric contactor snap + gentle rising inverter hum + staggered relay clicks.
   */
  public playPowerCutAndGenerator() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Crisp mechanical punch + bright electric arc break
    const punch = ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(145, now);
    punch.frequency.exponentialRampToValueAtTime(36, now + 0.11);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.32, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    punch.connect(pg).connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.13);

    this.playArcSpark(ctx, now, 1.0);

    // 2. Classic smooth descending electrical power-down whine (dual harmonic sine/triangle)
    const downFund = ctx.createOscillator();
    downFund.type = 'triangle';
    downFund.frequency.setValueAtTime(180, now + 0.015);
    downFund.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    const downLP = ctx.createBiquadFilter();
    downLP.type = 'lowpass';
    downLP.frequency.setValueAtTime(480, now + 0.015);
    downLP.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    const downG = ctx.createGain();
    downG.gain.setValueAtTime(0.14, now + 0.015);
    downG.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    downFund.connect(downLP).connect(downG).connect(ctx.destination);
    downFund.start(now + 0.015);
    downFund.stop(now + 0.46);

    const downHarm = ctx.createOscillator();
    downHarm.type = 'sine';
    downHarm.frequency.setValueAtTime(540, now + 0.01);
    downHarm.frequency.exponentialRampToValueAtTime(120, now + 0.34);
    const dhG = ctx.createGain();
    dhG.gain.setValueAtTime(0.055, now + 0.01);
    dhG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    downHarm.connect(dhG).connect(ctx.destination);
    downHarm.start(now + 0.01);
    downHarm.stop(now + 0.38);

    // 3. After blackout pause: backup transfer switch snaps in + electric inverter hum catches
    const genAt = now + 0.46;
    this.playArcSpark(ctx, genAt, 0.55);

    const inv = ctx.createOscillator();
    inv.type = 'triangle';
    inv.frequency.setValueAtTime(56, genAt + 0.01);
    inv.frequency.exponentialRampToValueAtTime(120, genAt + 0.36);
    inv.frequency.linearRampToValueAtTime(112, genAt + 0.92);
    const invLP = ctx.createBiquadFilter();
    invLP.type = 'lowpass';
    invLP.frequency.setValueAtTime(190, genAt + 0.01);
    invLP.frequency.linearRampToValueAtTime(340, genAt + 0.4);
    invLP.frequency.exponentialRampToValueAtTime(160, genAt + 1.0);
    const invG = ctx.createGain();
    invG.gain.setValueAtTime(0.001, genAt + 0.01);
    invG.gain.linearRampToValueAtTime(0.11, genAt + 0.22);
    invG.gain.exponentialRampToValueAtTime(0.001, genAt + 1.04);
    inv.connect(invLP).connect(invG).connect(ctx.destination);
    inv.start(genAt + 0.01);
    inv.stop(genAt + 1.06);

    // Subtle pure electrical shimmer harmonic
    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(240, genAt + 0.08);
    shimmer.frequency.exponentialRampToValueAtTime(360, genAt + 0.52);
    const shG = ctx.createGain();
    shG.gain.setValueAtTime(0.001, genAt + 0.08);
    shG.gain.linearRampToValueAtTime(0.025, genAt + 0.32);
    shG.gain.exponentialRampToValueAtTime(0.001, genAt + 0.78);
    shimmer.connect(shG).connect(ctx.destination);
    shimmer.start(genAt + 0.08);
    shimmer.stop(genAt + 0.8);

    // 4. Staggered electrical relay snaps synced to website sections waking back up
    this.scheduleRelay(ctx, now + 0.76, 2200, 0.075);
    this.scheduleRelay(ctx, now + 1.02, 2650, 0.06);
    this.scheduleRelay(ctx, now + 1.28, 3100, 0.048);
  }

  /**
   * Throwing the breaker LEFT -> Mains Power Restore.
   * Crisp arc make-contact, bright smooth rising capacitor/transformer surge,
   * and staggered electric relay snaps across the slower wake-up waves.
   */
  public playPowerUp() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Sharp energized snap + make-contact arc
    const punch = ctx.createOscillator();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(165, now);
    punch.frequency.exponentialRampToValueAtTime(48, now + 0.095);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    punch.connect(pg).connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.12);

    this.playArcSpark(ctx, now, 0.9);

    // 2. Smooth bright electrical power-up surge (low-passed harmonic swell, zero buzz)
    const rise = ctx.createOscillator();
    rise.type = 'triangle';
    rise.frequency.setValueAtTime(72, now + 0.015);
    rise.frequency.exponentialRampToValueAtTime(160, now + 0.34);
    rise.frequency.linearRampToValueAtTime(120, now + 0.88);
    const rLP = ctx.createBiquadFilter();
    rLP.type = 'lowpass';
    rLP.frequency.setValueAtTime(220, now + 0.015);
    rLP.frequency.linearRampToValueAtTime(460, now + 0.34);
    rLP.frequency.exponentialRampToValueAtTime(180, now + 0.95);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now + 0.015);
    rg.gain.linearRampToValueAtTime(0.11, now + 0.16);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
    rise.connect(rLP).connect(rg).connect(ctx.destination);
    rise.start(now + 0.015);
    rise.stop(now + 1.0);

    // Subtle crisp upper charge sweep (gives that unmistakable electric "powering on" sheen)
    const charge = ctx.createOscillator();
    charge.type = 'sine';
    charge.frequency.setValueAtTime(280, now + 0.02);
    charge.frequency.exponentialRampToValueAtTime(640, now + 0.42);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now + 0.02);
    cg.gain.linearRampToValueAtTime(0.032, now + 0.18);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    charge.connect(cg).connect(ctx.destination);
    charge.start(now + 0.02);
    charge.stop(now + 0.58);

    // 3. Staggered electrical relay snaps synced across the slow multi-speed wake-up
    this.scheduleRelay(ctx, now + 0.2, 2400, 0.065);
    this.scheduleRelay(ctx, now + 0.56, 2800, 0.055);
    this.scheduleRelay(ctx, now + 0.92, 3200, 0.048);
    this.scheduleRelay(ctx, now + 1.18, 3600, 0.038);
  }
}

export const breakerAudio = new BreakerAudioEngine();
