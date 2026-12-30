/**
 * Lightweight Web Audio synthesizer for realistic bench acoustics:
 * - Mechanical solenoid ticking synchronized to active injector RPM
 * - Gentle hydraulic pump hum during pressurized rail modes
 * - Shimmering ultrasonic cavitation buzz during bath cycles
 * - Solenoid valve drain hiss
 */
class BenchAudioEngine {
  private ctx: AudioContext | null = null;
  private pumpOsc: OscillatorNode | null = null;
  private pumpGain: GainNode | null = null;
  private ultraOscA: OscillatorNode | null = null;
  private ultraOscB: OscillatorNode | null = null;
  private ultraGain: GainNode | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopContinuous();
    }
  }

  public playSolenoidTick(rpm: number, pulseWidthMs: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    // Higher RPM slightly raises crispness; wider pulse slightly softens body
    osc.type = 'triangle';
    const baseFreq = 1150 + Math.min(900, rpm * 0.14);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.014);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.setValueAtTime(2.0, now);

    const vol = Math.min(0.055, 0.025 + pulseWidthMs * 0.0025);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.02);
  }

  public playUiClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playDrainHiss() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.45;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.4);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playCompleteChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public updateContinuous(params: {
    pumpActive: boolean;
    pressureBar: number;
    ultrasonicActive: boolean;
    frequencyKhz: number;
  }) {
    if (this.muted) {
      this.stopContinuous();
      return;
    }

    if (params.pumpActive || params.ultrasonicActive) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (params.pumpActive) {
        if (!this.pumpOsc || !this.pumpGain) {
          this.pumpOsc = ctx.createOscillator();
          this.pumpGain = ctx.createGain();
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(240, now);
          this.pumpOsc.type = 'sawtooth';
          this.pumpGain.gain.setValueAtTime(0.0001, now);
          this.pumpOsc.connect(filter);
          filter.connect(this.pumpGain);
          this.pumpGain.connect(ctx.destination);
          this.pumpOsc.start(now);
        }
        this.pumpOsc.frequency.setTargetAtTime(68 + params.pressureBar * 16, now, 0.08);
        this.pumpGain.gain.setTargetAtTime(0.02, now, 0.12);
      } else if (this.pumpGain) {
        this.pumpGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }

      if (params.ultrasonicActive) {
        if (!this.ultraOscA || !this.ultraOscB || !this.ultraGain) {
          this.ultraOscA = ctx.createOscillator();
          this.ultraOscB = ctx.createOscillator();
          this.ultraGain = ctx.createGain();
          this.ultraOscA.type = 'sine';
          this.ultraOscB.type = 'sine';
          this.ultraGain.gain.setValueAtTime(0.0001, now);
          this.ultraOscA.connect(this.ultraGain);
          this.ultraOscB.connect(this.ultraGain);
          this.ultraGain.connect(ctx.destination);
          this.ultraOscA.start(now);
          this.ultraOscB.start(now);
        }
        // Audible sub-harmonic representation of cavitation hum
        const base = params.frequencyKhz === 28 ? 640 : params.frequencyKhz === 68 ? 1480 : 980;
        this.ultraOscA.frequency.setTargetAtTime(base, now, 0.1);
        this.ultraOscB.frequency.setTargetAtTime(base + 14, now, 0.1);
        this.ultraGain.gain.setTargetAtTime(0.015, now, 0.15);
      } else if (this.ultraGain) {
        this.ultraGain.gain.setTargetAtTime(0.0001, now, 0.15);
      }
    } else {
      this.stopContinuous();
    }
  }

  public stopContinuous() {
    if (this.pumpGain && this.ctx) {
      this.pumpGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
    if (this.ultraGain && this.ctx) {
      this.ultraGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }
}

export const benchAudio = new BenchAudioEngine();
