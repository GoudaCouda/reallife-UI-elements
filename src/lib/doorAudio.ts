/**
 * Synthesized Foley WebAudio engine for DoorLogoutButton.
 * - Latch turn: crisp metallic handle click-clack.
 * - Door open: subtle solid-door sweep & whisper hinge friction.
 * - Footsteps: 3 soft hard-floor heel-toe steps receding progressively further away.
 * - Door shut: muted solid-core wood thock + crisp latch snick behind you.
 */
class DoorAudioEngine {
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
      const length = Math.floor(sampleRate * 1.0);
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

  /** Soft damped tactile settle as the button morphs into a door frame */
  public playMorph() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.085);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    bp.Q.setValueAtTime(1.4, now);
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.001, now);
    ag.gain.linearRampToValueAtTime(0.045, now + 0.025);
    ag.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    air.connect(bp).connect(ag).connect(ctx.destination);
    air.start(now);
    air.stop(now + 0.18);
  }

  /** Crisp brass/steel door handle latch click */
  public playLatchTurn() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Tiny metal tumbler snick
    const s1 = ctx.createBufferSource();
    s1.buffer = this.noiseBuffer;
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime(2400, now);
    bp1.Q.setValueAtTime(4.2, now);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.16, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    s1.connect(bp1).connect(g1).connect(ctx.destination);
    s1.start(now);
    s1.stop(now + 0.024);

    // Secondary bolt retract clack ~42ms later
    const s2 = ctx.createBufferSource();
    s2.buffer = this.noiseBuffer;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.setValueAtTime(1450, now + 0.042);
    bp2.Q.setValueAtTime(3.2, now + 0.042);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.18, now + 0.042);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    s2.connect(bp2).connect(g2).connect(ctx.destination);
    s2.start(now + 0.042);
    s2.stop(now + 0.075);

    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(320, now + 0.042);
    body.frequency.exponentialRampToValueAtTime(110, now + 0.085);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.09, now + 0.042);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    body.connect(bg).connect(ctx.destination);
    body.start(now + 0.042);
    body.stop(now + 0.1);
  }

  /** Soft solid-door swing open air sweep + whisper hinge hint */
  public playDoorOpen() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, now);
    lp.frequency.linearRampToValueAtTime(520, now + 0.14);
    lp.frequency.exponentialRampToValueAtTime(210, now + 0.28);
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.001, now);
    ag.gain.linearRampToValueAtTime(0.08, now + 0.045);
    ag.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    air.connect(lp).connect(ag).connect(ctx.destination);
    air.start(now);
    air.stop(now + 0.32);
  }

  /** Soft realistic hard-floor footstep receding progressively further down the hall */
  public playFootstep(stepIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Distance attenuation: each step gets softer and slightly darker/muffled
    const distGain = stepIndex === 0 ? 1.0 : stepIndex === 1 ? 0.56 : 0.3;
    const cutoff = stepIndex === 0 ? 920 : stepIndex === 1 ? 660 : 460;

    // Soft heel thump
    const heel = ctx.createOscillator();
    heel.type = 'sine';
    heel.frequency.setValueAtTime(98 - stepIndex * 6, now);
    heel.frequency.exponentialRampToValueAtTime(38, now + 0.075);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.18 * distGain, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    heel.connect(hg).connect(ctx.destination);
    heel.start(now);
    heel.stop(now + 0.095);

    // Subtle sole tap on wood/tile floor
    const sole = ctx.createBufferSource();
    sole.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(cutoff, now);
    bp.Q.setValueAtTime(1.8, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.11 * distGain, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    sole.connect(bp).connect(sg).connect(ctx.destination);
    sole.start(now);
    sole.stop(now + 0.045);
  }

  /** Satisfying muted solid-wood door shut thock + final latch catch */
  public playDoorShut() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Solid door leaf hitting the wooden frame
    const thock = ctx.createOscillator();
    thock.type = 'sine';
    thock.frequency.setValueAtTime(126, now);
    thock.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.36, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thock.connect(tg).connect(ctx.destination);
    thock.start(now);
    thock.stop(now + 0.17);

    // Warm frame impact noise
    const impact = ctx.createBufferSource();
    impact.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.075);
    const ig = ctx.createGain();
    ig.gain.setValueAtTime(0.22, now);
    ig.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    impact.connect(lp).connect(ig).connect(ctx.destination);
    impact.start(now);
    impact.stop(now + 0.095);

    // Crisp latch click ~32ms after impact as the bolt seats home
    const latch = ctx.createBufferSource();
    latch.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now + 0.032);
    bp.Q.setValueAtTime(3.6, now + 0.032);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0.14, now + 0.032);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.056);
    latch.connect(bp).connect(lg).connect(ctx.destination);
    latch.start(now + 0.032);
    latch.stop(now + 0.062);
  }

  /** Light welcome unlock sound when signing back in */
  public playReenter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playLatchTurn();
    window.setTimeout(() => {
      this.playDoorOpen();
    }, 65);
  }
}

export const doorAudio = new DoorAudioEngine();
