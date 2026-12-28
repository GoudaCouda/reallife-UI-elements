/**
 * Clean, satisfying electric-vehicle / precision-servo Foley engine for the
 * wheeled getaway Logout button.
 *
 * Intentionally avoids raw low-frequency sawtooth waves and LFO flutter in favor of
 * silky harmonic sine swells (Taycan/Rivian-style inverter tone), crisp anodized
 * deployment clicks, soft air whoosh, and a clean key-fob return chime.
 */
class GetawayAudioEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
  private outGain: GainNode | null = null;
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

      this.master = this.ctx.createDynamicsCompressor();
      this.master.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.master.knee.setValueAtTime(12, this.ctx.currentTime);
      this.master.ratio.setValueAtTime(3.5, this.ctx.currentTime);
      this.master.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.master.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.outGain = this.ctx.createGain();
      this.outGain.gain.setValueAtTime(0.85, this.ctx.currentTime);

      this.master.connect(this.outGain).connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // Soft pink-ish filtered noise buffer (much silkier than harsh white noise)
    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 1.6);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 1.6;
      }
      this.noiseBuffer = buf;
    }

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Crisp precision latch click + clean damped wheel drop */
  public playWheelPop(delaySec = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const t = ctx.currentTime + delaySec;

    // Tiny machined click
    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3000 + delaySec * 2800, t);
    bp.Q.setValueAtTime(3.8, t);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(0.14, t + 0.004);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
    click.connect(bp).connect(cg).connect(this.master);
    click.start(t);
    click.stop(t + 0.028);

    // Clean tight pneumatic tap
    const tap = ctx.createOscillator();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(220 + delaySec * 360, t + 0.006);
    tap.frequency.exponentialRampToValueAtTime(86, t + 0.07);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, t + 0.006);
    tg.gain.linearRampToValueAtTime(0.19, t + 0.014);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    tap.connect(tg).connect(this.master);
    tap.start(t + 0.006);
    tap.stop(t + 0.09);
  }

  /** Sleek twin electric-motor spool-up pulses (clean sine + soft fifth harmonic) */
  public playEngineRev() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const spool = (offset: number, startHz: number, peakHz: number, dur: number, vol: number) => {
      const t = now + offset;

      // Smooth fundamental sine
      const f1 = ctx.createOscillator();
      f1.type = 'sine';
      f1.frequency.setValueAtTime(startHz, t);
      f1.frequency.exponentialRampToValueAtTime(peakHz, t + dur * 0.48);
      f1.frequency.exponentialRampToValueAtTime(startHz * 1.12, t + dur);

      // Clean musical fifth overtone (gives unmistakable futuristic EV purr)
      const f2 = ctx.createOscillator();
      f2.type = 'sine';
      f2.frequency.setValueAtTime(startHz * 1.5, t);
      f2.frequency.exponentialRampToValueAtTime(peakHz * 1.5, t + dur * 0.48);
      f2.frequency.exponentialRampToValueAtTime(startHz * 1.68, t + dur);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.001, t);
      g1.gain.linearRampToValueAtTime(vol, t + 0.032);
      g1.gain.exponentialRampToValueAtTime(0.001, t + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, t);
      g2.gain.linearRampToValueAtTime(vol * 0.34, t + 0.032);
      g2.gain.exponentialRampToValueAtTime(0.001, t + dur);

      f1.connect(g1).connect(this.master!);
      f2.connect(g2).connect(this.master!);

      f1.start(t);
      f2.start(t);
      f1.stop(t + dur + 0.02);
      f2.stop(t + dur + 0.02);

      // Subtle airy turbine shimmer
      const air = ctx.createBufferSource();
      air.buffer = this.noiseBuffer!;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.linearRampToValueAtTime(1950, t + dur * 0.48);
      bp.frequency.linearRampToValueAtTime(980, t + dur);
      bp.Q.setValueAtTime(1.5, t);
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(0.001, t);
      ag.gain.linearRampToValueAtTime(vol * 0.25, t + 0.035);
      ag.gain.exponentialRampToValueAtTime(0.001, t + dur);
      air.connect(bp).connect(ag).connect(this.master!);
      air.start(t);
      air.stop(t + dur + 0.02);
    };

    spool(0, 220, 392, 0.16, 0.11);
    spool(0.18, 252, 494, 0.2, 0.13);
  }

  /** Silky EV acceleration glide: crisp torque launch, soaring harmonic drive, smooth wind Doppler */
  public playPeelOut() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Clean crisp launch flick (subtle taut air snap — zero fart or bird chirp)
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.setValueAtTime(1600, now);
    sbp.frequency.exponentialRampToValueAtTime(3200, now + 0.09);
    sbp.Q.setValueAtTime(1.8, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.15, now + 0.022);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    snap.connect(sbp).connect(sg).connect(this.master);
    snap.start(now);
    snap.stop(now + 0.16);

    // 2. Smooth futuristic EV inverter sweep (fundamental + fifth + soft octave)
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(185, now + 0.02);
    o1.frequency.exponentialRampToValueAtTime(494, now + 0.72); // smooth cruise climb
    o1.frequency.exponentialRampToValueAtTime(622, now + 0.96); // exit surge
    o1.frequency.exponentialRampToValueAtTime(370, now + 1.38); // clean Doppler glide

    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(185 * 1.5, now + 0.02);
    o2.frequency.exponentialRampToValueAtTime(494 * 1.5, now + 0.72);
    o2.frequency.exponentialRampToValueAtTime(622 * 1.5, now + 0.96);
    o2.frequency.exponentialRampToValueAtTime(370 * 1.5, now + 1.38);

    const o3 = ctx.createOscillator();
    o3.type = 'sine';
    o3.frequency.setValueAtTime(185 * 2, now + 0.02);
    o3.frequency.exponentialRampToValueAtTime(494 * 2, now + 0.72);
    o3.frequency.exponentialRampToValueAtTime(622 * 2, now + 0.96);
    o3.frequency.exponentialRampToValueAtTime(370 * 2, now + 1.38);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.001, now + 0.02);
    g1.gain.linearRampToValueAtTime(0.11, now + 0.1);
    g1.gain.setValueAtTime(0.1, now + 0.92);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.001, now + 0.02);
    g2.gain.linearRampToValueAtTime(0.042, now + 0.12);
    g2.gain.setValueAtTime(0.038, now + 0.92);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.001, now + 0.02);
    g3.gain.linearRampToValueAtTime(0.016, now + 0.14);
    g3.gain.setValueAtTime(0.014, now + 0.92);
    g3.gain.exponentialRampToValueAtTime(0.001, now + 1.38);

    o1.connect(g1).connect(this.master);
    o2.connect(g2).connect(this.master);
    o3.connect(g3).connect(this.master);

    o1.start(now + 0.02);
    o2.start(now + 0.02);
    o3.start(now + 0.02);
    o1.stop(now + 1.42);
    o2.stop(now + 1.42);
    o3.stop(now + 1.42);

    // 3. Silky wide wind whoosh rushing past the car window
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    const wbp = ctx.createBiquadFilter();
    wbp.type = 'bandpass';
    wbp.frequency.setValueAtTime(420, now + 0.05);
    wbp.frequency.exponentialRampToValueAtTime(1650, now + 0.9);
    wbp.frequency.exponentialRampToValueAtTime(340, now + 1.36);
    wbp.Q.setValueAtTime(0.6, now + 0.05);

    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.05);
    wg.gain.linearRampToValueAtTime(0.18, now + 0.56);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    wind.connect(wbp).connect(wg).connect(this.master);
    wind.start(now + 0.05);
    wind.stop(now + 1.42);
  }

  /** Clean, glassy key-fob double chime when signing back in */
  public playReturnBeep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const chime = (offset: number, freq: number, dur: number) => {
      const t = now + offset;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + dur + 0.015);
    };

    chime(0, 1046.5, 0.065);
    chime(0.095, 1318.5, 0.085);
  }
}

export const getawayAudio = new GetawayAudioEngine();
