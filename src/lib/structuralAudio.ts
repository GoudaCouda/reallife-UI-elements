/**
 * Surgical Foley WebAudio engine for the Structural-Integrity Password Tester.
 * Synthesizes machined key-switch clicks, bolt-lock clacks when truss members
 * assemble, metallic stress groans, sharp brittle fractures, and vault-grade pings.
 */

class StructuralAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  public setEnabled(next: boolean): void {
    this.enabled = next;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext})
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * 0.8);
    const buffer = this.ctx.createBuffer(1, len, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  /** Crisp aluminum key-switch transient on character entry/backspace */
  public playKeystroke(kind: 'letter' | 'upper' | 'digit' | 'symbol' | 'delete'): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const freq =
      kind === 'symbol'
        ? 4400
        : kind === 'digit'
          ? 3600
          : kind === 'upper'
            ? 3200
            : kind === 'delete'
              ? 1850
              : 2750;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * jitter, now);
    bp.Q.setValueAtTime(3.1, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(kind === 'delete' ? 0.11 : 0.13, now + 0.0007);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.0085);
    src.connect(bp).connect(g).connect(this.ctx.destination);
    src.start(now, Math.random() * 0.45, 0.012);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const baseHz = kind === 'symbol' ? 880 : kind === 'digit' ? 680 : kind === 'delete' ? 290 : 480;
    osc.frequency.setValueAtTime(baseHz * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.25, now + 0.012);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.06, now + 0.0007);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.016);
  }

  /** Precision steel bolt locking a new structural member into the truss */
  public playMemberLock(heavy = false): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 1950 : 2850, now);
    bp.Q.setValueAtTime(2.6, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(heavy ? 0.22 : 0.16, now + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.016);
    src.connect(bp).connect(g).connect(this.ctx.destination);
    src.start(now, Math.random() * 0.45, 0.022);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 380 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 88 : 140, now + 0.028);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(heavy ? 0.17 : 0.11, now + 0.001);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /** Hydraulic ram drop thump against the bridge deck */
  public playRamImpact(rigid: boolean): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Low mechanical weight thud
    const body = this.ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(rigid ? 165 : 132, now);
    body.frequency.exponentialRampToValueAtTime(42, now + 0.068);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(0.32, now + 0.0014);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    body.connect(bg).connect(this.ctx.destination);
    body.start(now);
    body.stop(now + 0.082);

    // Metallic contact burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(rigid ? 3100 : 1200, now);
    bp.Q.setValueAtTime(rigid ? 3.5 : 1.5, now);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.22, now + 0.001);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + (rigid ? 0.022 : 0.04));
    src.connect(bp).connect(sg).connect(this.ctx.destination);
    src.start(now, Math.random() * 0.4, 0.05);

    // Clean high-integrity titanium ring when password effortlessly absorbs full load
    if (rigid) {
      const ring = this.ctx.createOscillator();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(1680, now);
      ring.frequency.exponentialRampToValueAtTime(1640, now + 0.24);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.0001, now);
      rg.gain.linearRampToValueAtTime(0.045, now + 0.002);
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      ring.connect(rg).connect(this.ctx.destination);
      ring.start(now);
      ring.stop(now + 0.3);
    }
  }

  /**
   * Escalating acoustic signature for each of the 4 drop-test items:
   * 0: 5kg brass calibration weight (crisp lab tink-thud)
   * 1: 25kg cast-iron weight (dense iron whump)
   * 2: 100kg forged anvil (heavy steel clang-thunk)
   * 3: 500kg titanium wrecking ball (sub-bass slam + chain rattle + vault ring)
   */
  public playWeightImpact(stage: 0 | 1 | 2 | 3, rigid: boolean): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const specs = [
      {startHz: 320, endHz: 95, bodyGain: 0.16, dur: 0.055, bpHz: 2900, nGain: 0.18, ringHz: 2150, ringGain: 0.04, ringDur: 0.12},
      {startHz: 210, endHz: 56, bodyGain: 0.26, dur: 0.085, bpHz: 1550, nGain: 0.22, ringHz: 1320, ringGain: 0.032, ringDur: 0.15},
      {startHz: 160, endHz: 42, bodyGain: 0.34, dur: 0.11, bpHz: 2100, nGain: 0.26, ringHz: 1780, ringGain: 0.068, ringDur: 0.28},
      {startHz: 122, endHz: 30, bodyGain: 0.44, dur: 0.18, bpHz: 980, nGain: 0.32, ringHz: 1540, ringGain: 0.082, ringDur: 0.42},
    ][stage];

    // Main low impact body thud
    const body = this.ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(specs.startHz, now);
    body.frequency.exponentialRampToValueAtTime(specs.endHz, now + specs.dur);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.0001, now);
    bg.gain.linearRampToValueAtTime(specs.bodyGain, now + 0.0014);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + specs.dur + 0.02);
    body.connect(bg).connect(this.ctx.destination);
    body.start(now);
    body.stop(now + specs.dur + 0.03);

    // Metallic contact burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(specs.bpHz, now);
    bp.Q.setValueAtTime(rigid ? 3.2 : 1.8, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(specs.nGain, now + 0.001);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + (stage === 3 ? 0.06 : 0.032));
    src.connect(bp).connect(ng).connect(this.ctx.destination);
    src.start(now, Math.random() * 0.4, 0.08);

    // Anvil / vault-grade metallic overtone ring
    const ring = this.ctx.createOscillator();
    ring.type = stage >= 2 ? 'triangle' : 'sine';
    ring.frequency.setValueAtTime(specs.ringHz, now);
    ring.frequency.exponentialRampToValueAtTime(specs.ringHz * 0.975, now + specs.ringDur);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(rigid ? specs.ringGain * 1.15 : specs.ringGain * 0.45, now + 0.002);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + specs.ringDur);
    ring.connect(rg).connect(this.ctx.destination);
    ring.start(now);
    ring.stop(now + specs.ringDur + 0.02);

    // Extra subtle steel chain clink for the 500kg wrecking ball
    if (stage === 3) {
      const ch = this.ctx.createBufferSource();
      ch.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, now + 0.045);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.0001, now + 0.045);
      cg.gain.linearRampToValueAtTime(0.09, now + 0.047);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      ch.connect(hp).connect(cg).connect(this.ctx.destination);
      ch.start(now + 0.045, Math.random() * 0.3, 0.05);
    }
  }

  /** Catastrophic center-span fracture crack when a brittle password fails load test */
  public playFracture(): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Sharp metallic/composite snap burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2200, now);
    hp.frequency.exponentialRampToValueAtTime(420, now + 0.08);
    hp.Q.setValueAtTime(1.4, now);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.42, now + 0.0008);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    src.connect(hp).connect(sg).connect(this.ctx.destination);
    src.start(now, Math.random() * 0.3, 0.11);

    // 2. Heavy deck collapse impact
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now + 0.014);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.0001, now + 0.014);
    subG.gain.linearRampToValueAtTime(0.36, now + 0.018);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    sub.connect(subG).connect(this.ctx.destination);
    sub.start(now + 0.014);
    sub.stop(now + 0.17);

    // 3. Tiny secondary splinter tick
    const spl = this.ctx.createBufferSource();
    spl.buffer = this.noiseBuffer;
    const bp2 = this.ctx.createBiquadFilter();
    bp2.type = 'highpass';
    bp2.frequency.setValueAtTime(3800, now + 0.055);
    const sg2 = this.ctx.createGain();
    sg2.gain.setValueAtTime(0.0001, now + 0.055);
    sg2.gain.linearRampToValueAtTime(0.14, now + 0.056);
    sg2.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    spl.connect(bp2).connect(sg2).connect(this.ctx.destination);
    spl.start(now + 0.055, Math.random() * 0.3, 0.04);
  }

  /** Comedic Easter-egg grand piano drop slam: heavy wood thud + detuned discordant chord cluster. */
  public playPianoSlam(): void {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // 1. Heavy hollow wooden body thud on impact
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(108, now);
    thud.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    const thudG = this.ctx.createGain();
    thudG.gain.setValueAtTime(0.0001, now);
    thudG.gain.linearRampToValueAtTime(0.45, now + 0.004);
    thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    thud.connect(thudG).connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.24);

    // 2. Short wood/case rattle burst
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(680, now);
    bp.Q.setValueAtTime(0.9, now);
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.0001, now);
    cg.gain.linearRampToValueAtTime(0.28, now + 0.003);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    crack.connect(bp).connect(cg).connect(this.ctx.destination);
    crack.start(now, Math.random() * 0.2, 0.13);

    // 3. Classic cartoon grand piano cluster smash (slightly detuned strings ringing out)
    const freqs = [92.5, 110.8, 138.6, 146.8, 196.0, 261.6, 277.2, 349.2];
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);
    lp.frequency.exponentialRampToValueAtTime(480, now + 0.9);
    lp.connect(this.ctx.destination);

    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      const detune = (Math.random() - 0.5) * 26;
      osc.frequency.setValueAtTime(f, now + 0.008);
      osc.detune.setValueAtTime(detune, now + 0.008);
      // Slight downward pitch sag from impact
      osc.detune.linearRampToValueAtTime(detune - 14, now + 0.09);
      osc.detune.linearRampToValueAtTime(detune + 4, now + 0.45);

      const g = this.ctx.createGain();
      const peak = idx < 3 ? 0.065 : 0.038;
      g.gain.setValueAtTime(0.0001, now + 0.006);
      g.gain.linearRampToValueAtTime(peak, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72 + (idx % 3) * 0.16);
      osc.connect(g).connect(lp);
      osc.start(now + 0.006);
      osc.stop(now + 1.08);
    });
  }
}

export const structuralAudio = new StructuralAudioEngine();
