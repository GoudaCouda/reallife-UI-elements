/**
 * Synthesized Foley WebAudio engine for the Acoustic Dome / Cloche Mute Control.
 * - Dome seal / lift: clear cushioned air-seal fwump and crisp suction-release pop.
 * - Incoming notification ping: crisp bell chime ONLY when unmuted.
 * - When muted: notifications are strictly silent (zero muffled/low ping sound).
 */
class MuteAudioEngine {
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
      const length = Math.floor(sampleRate * 0.6);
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

  /** Clear cushioned air-seal "fwump" as the acoustic dome drops onto the bell */
  public playDomeSeal() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(142, now);
    body.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.46, now + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    body.connect(bg).connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.21);

    const puff = ctx.createBufferSource();
    puff.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + 0.13);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.18, now + 0.018);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    puff.connect(lp).connect(pg).connect(ctx.destination);
    puff.start(now);
    puff.stop(now + 0.16);
  }

  /** Crisp air-release lift pop as the acoustic dome lifts away from the bell */
  public playDomeLift() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const pop = ctx.createOscillator();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(148, now);
    pop.frequency.exponentialRampToValueAtTime(295, now + 0.065);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.22, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    pop.connect(pg).connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.1);

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.frequency.linearRampToValueAtTime(1380, now + 0.11);
    bp.Q.setValueAtTime(1.5, now);
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.11, now);
    ag.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    air.connect(bp).connect(ag).connect(ctx.destination);
    air.start(now);
    air.stop(now + 0.13);
  }

  /** Crisp notification bell chime — ONLY played when NOT muted */
  public playPing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const partials = [
      {freq: 880, vol: 0.24, decay: 0.44},
      {freq: 1760, vol: 0.1, decay: 0.28},
      {freq: 2637, vol: 0.048, decay: 0.17},
    ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.vol, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + p.decay + 0.02);
    });
  }
}

export const muteAudio = new MuteAudioEngine();
