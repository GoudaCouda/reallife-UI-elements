/**
 * Restrained WebAudio Foley engine for ComboCodeInput.
 * Zero external assets; routed through a DynamicsCompressorNode master bus:
 * - Dry mechanical detent clicks when typing or deleting digits
 * - Crisp combination-lock ratchet ticks as each tumbler rolls down toward 0
 * - Metallic latch clack as each drum snaps onto 0
 * - Satisfying vault-unlock release + warm subtle tone once all 6 hit 000000
 */
class ComboAudioEngine {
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
      const len = Math.floor(sr * 0.4);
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

  /** Subtle mechanical detent when entering a digit. */
  public playDigitClick(index: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitch = 1 + index * 0.045;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.022);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.032);

    const tick = ctx.createBufferSource();
    tick.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600 * pitch, now);
    bp.Q.setValueAtTime(3.0, now);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.06, now + 0.002);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    tick.connect(bp).connect(tg).connect(this.master);
    tick.start(now);
    tick.stop(now + 0.018);
  }

  /** Softer muted tick on backspace. */
  public playBackspace() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.024);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.034);
  }

  /** Crisp combination-wheel ratchet click as a tumbler rolls past a digit toward 0. */
  public playTumbleTick(digit: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;
    const tone = (620 - digit * 24) * jitter;

    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2900 * jitter, now);
    bp.Q.setValueAtTime(3.2, now);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.085, now + 0.0015);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    click.connect(bp).connect(cg).connect(this.master);
    click.start(now);
    click.stop(now + 0.02);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(tone, now);
    body.frequency.exponentialRampToValueAtTime(tone * 0.55, now + 0.018);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.04, now + 0.002);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    body.connect(bg).connect(this.master);
    body.start(now);
    body.stop(now + 0.026);
  }

  /** Solid metallic detent clack as a tumbler lands and locks on 0. */
  public playZeroLock(colIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const pitch = 0.94 + colIndex * 0.04;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(240 * pitch, now);
    thud.frequency.exponentialRampToValueAtTime(92 * pitch, now + 0.045);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.14, now + 0.003);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.056);
    thud.connect(tg).connect(this.master);
    thud.start(now);
    thud.stop(now + 0.062);

    const snap = ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100 * pitch, now);
    bp.Q.setValueAtTime(2.6, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.11, now + 0.002);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    snap.connect(bp).connect(sg).connect(this.master);
    snap.start(now);
    snap.stop(now + 0.028);
  }

  /** Heavy vault-latch release + subtle warm two-note chime when all 6 drums hit 000000. */
  public playUnlock() {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Crisp mechanical bolt release
    const bolt = ctx.createOscillator();
    bolt.type = 'sine';
    bolt.frequency.setValueAtTime(160, now);
    bolt.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.18, now + 0.005);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    bolt.connect(bg).connect(this.master);
    bolt.start(now);
    bolt.stop(now + 0.11);

    // 2. Clean quiet confirmation harmonic
    [
      {freq: 523.25, t: 0.03, dur: 0.2, gain: 0.065},
      {freq: 783.99, t: 0.1, dur: 0.34, gain: 0.07},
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
}

export const comboAudio = new ComboAudioEngine();
