/**
 * Synthesized Foley WebAudio engine for the PlotClock dry-erase robotic time picker.
 * Subtle miniature servo ticks, soft felt-tip taps, realistic dry-erase marker glides,
 * smooth felt-eraser swishes, and magnetic tool-dock clicks.
 */
class PlotClockAudioEngine {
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

  /** Soft magnetic latch click when picking up or docking the eraser / marker */
  public playToolClick(pitch = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.032);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.08, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200 * pitch, now);
    bp.Q.setValueAtTime(3.2, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.075, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    n.connect(bp).connect(ng).connect(ctx.destination);
    n.start(now);
    n.stop(now + 0.022);
  }

  /** Quiet miniature servo step whir during rapid travel moves */
  public playServoMove(durationMs = 180) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.06, Math.min(0.45, durationMs / 1000));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.linearRampToValueAtTime(335, now + dur * 0.45);
    osc.frequency.linearRampToValueAtTime(240, now + dur);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.Q.setValueAtTime(2.6, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.028, now + 0.02);
    g.gain.linearRampToValueAtTime(0.022, now + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(bp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  /** Soft felt-tip marker touch against glossy acrylic slate */
  public playMarkerTap() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.Q.setValueAtTime(2.4, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    n.connect(bp).connect(g).connect(ctx.destination);
    n.start(now);
    n.stop(now + 0.02);
  }

  /** Authentic soft dry-erase marker glide sound (gentle filtered friction, zero screech) */
  public playMarkerStroke(durationMs = 190) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.05, Math.min(0.65, durationMs / 1000));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const baseFreq = 1650 + Math.random() * 280;
    bp.frequency.setValueAtTime(baseFreq, now);
    bp.frequency.linearRampToValueAtTime(baseFreq + 340, now + dur * 0.55);
    bp.frequency.linearRampToValueAtTime(baseFreq - 120, now + dur);
    bp.Q.setValueAtTime(4.2, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.018);
    g.gain.linearRampToValueAtTime(0.035, now + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.015);
  }

  /** Soft wide felt-eraser swish sweeping back and forth across the whiteboard */
  public playEraserSweep(durationMs = 260) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.08, Math.min(0.6, durationMs / 1000));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.frequency.linearRampToValueAtTime(1120, now + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(720, now + dur);
    bp.Q.setValueAtTime(1.5, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.068, now + 0.035);
    g.gain.linearRampToValueAtTime(0.056, now + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }
}

export const plotClockAudio = new PlotClockAudioEngine();
