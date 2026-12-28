/**
 * Restrained, playful WebAudio Foley engine for StrutLoginButton.
 * Zero external assets; routed through a DynamicsCompressorNode master bus:
 * - Warm two-note success chime when credentials check out
 * - Crisp little elastic pop as the arms & legs sprout
 * - Subtle dry alternating shoe tap-tock footsteps synced to the strut cycle
 * - Light exit whoosh as the button marches off the right edge
 */
class StrutAudioEngine {
  private ctx: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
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

    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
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

  /** Warm, clean two-note success confirmation chime. */
  public playConfirm() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    [
      {freq: 523.25, t: 0, dur: 0.14, gain: 0.08},
      {freq: 659.25, t: 0.07, dur: 0.22, gain: 0.09},
    ].forEach((note) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + note.t);
      g.gain.linearRampToValueAtTime(note.gain, now + note.t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.dur);
      osc.connect(g).connect(this.master!);
      osc.start(now + note.t);
      osc.stop(now + note.t + note.dur + 0.02);
    });
  }

  /** Clean, punchy cork/bubble pop as the arms or legs sprout out. */
  public playSprout(pitch: 'arms' | 'legs' = 'arms') {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const base = pitch === 'arms' ? 320 : 250;
    const peak = pitch === 'arms' ? 680 : 540;

    // 1. Snappy hollow bubble-pop sweep
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(peak, now + 0.032);
    osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + 0.085);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.098);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);

    // 2. Tiny crisp air-release snap right at the pop peak
    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(pitch === 'arms' ? 2100 : 1650, now + 0.004);
    bp.Q.setValueAtTime(2.8, now + 0.004);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now + 0.004);
    sg.gain.linearRampToValueAtTime(0.1, now + 0.007);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    snap.connect(bp).connect(sg).connect(this.master);
    snap.start(now + 0.004);
    snap.stop(now + 0.035);
  }

  /** Crisp dry shoe tap-tock alternating slightly for left/right footfalls. */
  public playStep(stepIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const isEven = stepIndex % 2 === 0;
    const baseFreq = isEven ? 215 : 185;
    const jitter = 0.96 + Math.random() * 0.08;

    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(baseFreq * jitter, now);
    thud.frequency.exponentialRampToValueAtTime(82 * jitter, now + 0.042);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.11, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.06);

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((isEven ? 1850 : 1620) * jitter, now);
    bp.Q.setValueAtTime(2.6, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.08, now + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    click.connect(bp).connect(cg).connect(this.master);
    click.start(now);
    click.stop(now + 0.03);
  }

  /** Soft air whoosh as the strutting button clears the edge of the card. */
  public playExit() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    bp.Q.setValueAtTime(1.1, now);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.09, now + 0.03);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    whoosh.connect(bp).connect(wg).connect(this.master);
    whoosh.start(now);
    whoosh.stop(now + 0.22);
  }
}

export const strutAudio = new StrutAudioEngine();
