import { SoundtrackMood } from './types';

// Warm Philippine-inspired pentatonic & kundiman harmonic palette (MIDI note numbers)
const MOOD_PATTERNS: Record<
  SoundtrackMood,
  { tempoMs: number; melody: number[]; bass: number[]; pad: number[]; chimeProb: number }
> = {
  dawn: {
    tempoMs: 560,
    melody: [62, 64, 66, 69, 71, 69, 66, 64], // D major pentatonic sunrise
    bass: [50, 50, 47, 47, 45, 45, 50, 50],
    pad: [50, 54, 57, 62],
    chimeProb: 0.28,
  },
  path: {
    tempoMs: 440,
    melody: [64, 66, 69, 71, 74, 71, 69, 66], // Bright gentle walking motif
    bass: [52, 52, 50, 50, 47, 47, 45, 45],
    pad: [52, 56, 59, 64],
    chimeProb: 0.35,
  },
  dusk: {
    tempoMs: 650,
    melody: [59, 62, 64, 66, 69, 66, 64, 62], // Tender B minor kundiman mood
    bass: [47, 47, 43, 43, 45, 45, 42, 42],
    pad: [47, 50, 54, 59],
    chimeProb: 0.45,
  },
  river: {
    tempoMs: 590,
    melody: [60, 64, 67, 71, 72, 71, 67, 64], // Luminous floating river water
    bass: [48, 48, 45, 45, 41, 41, 43, 43],
    pad: [48, 52, 55, 59],
    chimeProb: 0.55,
  },
  fiesta: {
    tempoMs: 360,
    melody: [67, 69, 71, 74, 76, 74, 71, 69], // Lively joyful barrio fiesta
    bass: [55, 55, 50, 50, 52, 52, 48, 48],
    pad: [55, 59, 62, 67],
    chimeProb: 0.62,
  },
  finale: {
    tempoMs: 620,
    melody: [62, 66, 69, 74, 76, 74, 71, 69], // Soaring sunrise resolution
    bass: [50, 50, 45, 45, 47, 47, 50, 50],
    pad: [50, 57, 62, 66],
    chimeProb: 0.48,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class FilipinoSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recorderDest: MediaStreamAudioDestinationNode | null = null;
  private stepTimer: number | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private stepIndex = 0;
  private currentMood: SoundtrackMood = 'dawn';
  private playing = false;
  private volume = 0.72;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.52;
      this.masterGain.connect(this.ctx.destination);
      try {
        this.recorderDest = this.ctx.createMediaStreamDestination();
        this.masterGain.connect(this.recorderDest);
      } catch {
        this.recorderDest = null;
      }
    }
    return this.ctx;
  }

  public getAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.recorderDest ? this.recorderDest.stream : null;
  }

  public setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const target = this.muted ? 0 : this.volume * 0.52;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public setMood(mood: SoundtrackMood): void {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    if (this.playing) {
      this.restartScheduler();
      this.refreshPad();
    }
  }

  public async start(mood: SoundtrackMood): Promise<void> {
    this.currentMood = mood;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Autoplay restriction — ignore gracefully
      }
    }
    if (this.playing) return;
    this.playing = true;
    this.stepIndex = 0;
    this.refreshPad();
    this.restartScheduler();
  }

  public stop(): void {
    this.playing = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.stopPad();
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.recorderDest = null;
    }
  }

  private stopPad(): void {
    const ctx = this.ctx;
    if (!ctx || !this.padGain) return;
    const gain = this.padGain;
    const oscs = this.padOscs;
    this.padGain = null;
    this.padOscs = [];
    try {
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
      window.setTimeout(() => {
        for (const osc of oscs) {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // already stopped
          }
        }
        gain.disconnect();
      }, 900);
    } catch {
      // ignore teardown errors
    }
  }

  private refreshPad(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || !this.playing) return;

    this.stopPad();

    const pattern = MOOD_PATTERNS[this.currentMood];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = this.currentMood === 'fiesta' ? 760 : 520;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 1.2);
    filter.connect(gain);
    gain.connect(master);

    const oscs: OscillatorNode[] = [];
    for (const midi of pattern.pad) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(midi);
      osc.detune.value = (Math.random() - 0.5) * 6;
      osc.connect(filter);
      osc.start();
      oscs.push(osc);
    }

    this.padGain = gain;
    this.padOscs = oscs;
  }

  private restartScheduler(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    const pattern = MOOD_PATTERNS[this.currentMood];
    this.playStep();
    this.stepTimer = window.setInterval(() => {
      if (this.playing) {
        this.playStep();
      }
    }, pattern.tempoMs);
  }

  private playStep(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;

    const pattern = MOOD_PATTERNS[this.currentMood];
    const now = ctx.currentTime;
    const idx = this.stepIndex % pattern.melody.length;

    // 1. Kudyapi / warm nylon guitar plucked melody
    const melodyMidi = pattern.melody[idx];
    this.triggerPluck(midiToFreq(melodyMidi), now, 0.24, 1.35);

    // 2. Soft bass root on downbeats
    if (idx % 2 === 0) {
      const bassMidi = pattern.bass[idx];
      this.triggerBass(midiToFreq(bassMidi), now, 0.2, 1.8);
    }

    // 3. Occasional shimmering kulintang / bamboo chime harmonic
    if (Math.random() < pattern.chimeProb || idx === 4) {
      const chimeNote = pattern.melody[(idx + 2) % pattern.melody.length] + 12;
      this.triggerChime(midiToFreq(chimeNote), now + 0.08, 0.085, 1.9);
    }

    this.stepIndex += 1;
  }

  private triggerPluck(freq: number, startTime: number, peak: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, freq * 5), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.4), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private triggerBass(freq: number, startTime: number, peak: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(master);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private triggerChime(freq: number, startTime: number, peak: number, duration: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(master);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }
}

export function speakNarrationLine(text: string, lang: 'tl-PH' | 'en-US'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.92;
    utterance.pitch = 1.02;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors in restricted environments
  }
}

export function cancelNarration(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
