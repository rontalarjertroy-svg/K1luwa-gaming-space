import { SfxCueId, SpeakerRole } from './types';

export class CartoonComedyAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recorderDest: MediaStreamAudioDestinationNode | null = null;
  private bgmTimer: number | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private voiceBuffers = new Map<string, AudioBuffer>();
  private step = 0;
  private muted = false;
  private volume = 0.8;
  private sfxEnabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.65;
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

  public setConfig(volume: number, muted: boolean, sfxEnabled: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.sfxEnabled = sfxEnabled;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume * 0.65, this.ctx.currentTime, 0.05);
    }
  }

  public async startBgm(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore autoplay lock
      }
    }
    if (this.bgmTimer !== null) return;
    this.bgmTimer = window.setInterval(() => {
      if (!this.sfxEnabled || this.muted) return;
      this.playComedyPluck();
    }, 340);
  }

  public stopVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }
  }

  public clearVoiceBuffers(): void {
    this.stopVoice();
    this.voiceBuffers.clear();
  }

  public hasVoiceBuffer(key: string): boolean {
    return this.voiceBuffers.has(key);
  }

  public async decodeAndStoreVoice(key: string, base64Wav: string): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      const binary = window.atob(base64Wav);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const buffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
      this.voiceBuffers.set(key, buffer);
      return true;
    } catch {
      return false;
    }
  }

  public playVoiceBuffer(
    key: string,
    playbackRate: number = 1,
    speaker: SpeakerRole = 'narrator',
    targetDurationSec?: number
  ): boolean {
    if (this.muted) return false;
    const buffer = this.voiceBuffers.get(key);
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!buffer || !ctx || !master || ctx.state !== 'running') return false;

    this.stopVoice();
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Fit slightly long clips cleanly into their scene slot without cutting words off
    let fitRate = playbackRate;
    if (targetDurationSec && targetDurationSec > 0.35) {
      const needed = (buffer.duration / targetDurationSec) * playbackRate;
      if (needed > playbackRate) {
        fitRate = Math.min(playbackRate * 1.24, needed);
      }
    }
    src.playbackRate.value = Math.max(0.75, Math.min(1.42, fitRate));

    // Character-specific tonal shaping to mirror the reference cartoon cast
    const filter = ctx.createBiquadFilter();
    const voiceGain = ctx.createGain();
    let echoDelay: DelayNode | null = null;
    let echoFeedback: GainNode | null = null;
    let echoMix: GainNode | null = null;

    if (speaker === 'narrator') {
      filter.type = 'lowshelf';
      filter.frequency.value = 190;
      filter.gain.value = 3.8;
      voiceGain.gain.value = 1.5;
    } else if (speaker === 'spirit') {
      filter.type = 'highshelf';
      filter.frequency.value = 2600;
      filter.gain.value = 2.6;
      voiceGain.gain.value = 1.4;
      // Subtle magical forest shimmer echo for Diwata
      echoDelay = ctx.createDelay(0.5);
      echoDelay.delayTime.value = 0.14;
      echoFeedback = ctx.createGain();
      echoFeedback.gain.value = 0.24;
      echoMix = ctx.createGain();
      echoMix.gain.value = 0.24;
    } else if (speaker === 'spouse') {
      filter.type = 'peaking';
      filter.frequency.value = 2200;
      filter.Q.value = 1.1;
      filter.gain.value = 3.0;
      voiceGain.gain.value = 1.65;
    } else {
      filter.type = 'peaking';
      filter.frequency.value = 1400;
      filter.Q.value = 0.9;
      filter.gain.value = 2.2;
      voiceGain.gain.value = 1.5;
    }

    src.connect(filter);
    filter.connect(voiceGain);
    voiceGain.connect(master);

    if (echoDelay && echoFeedback && echoMix) {
      filter.connect(echoDelay);
      echoDelay.connect(echoFeedback);
      echoFeedback.connect(echoDelay);
      echoDelay.connect(echoMix);
      echoMix.connect(master);
    }

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
      try {
        filter.disconnect();
        voiceGain.disconnect();
        echoDelay?.disconnect();
        echoFeedback?.disconnect();
        echoMix?.disconnect();
      } catch {
        // ignore cleanup errors
      }
    };

    this.activeVoiceSource = src;
    src.start(ctx.currentTime);
    return true;
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public dispose(): void {
    this.stopBgm();
    this.stopVoice();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.recorderDest = null;
    }
  }

  private playComedyPluck(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;
    const bassLine = [130.8, 164.8, 196.0, 164.8, 146.8, 174.6, 220.0, 196.0];
    const freq = bassLine[this.step % bassLine.length];
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const g = ctx.createGain();
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.24);
    this.step += 1;
  }

  public triggerSfx(id: SfxCueId): void {
    if (!this.sfxEnabled || this.muted) return;
    const ctx = this.ensureContext();
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    switch (id) {
      case 'walk_bass':
        this.tone(ctx, master, 'triangle', 110, 82, 0.2, 0.16, now);
        this.tone(ctx, master, 'triangle', 130, 98, 0.2, 0.16, now + 0.28);
        break;
      case 'magic_harp':
        [523, 659, 784, 988, 1175].forEach((f, idx) => {
          this.tone(ctx, master, 'sine', f, f * 1.01, 0.42, 0.12, now + idx * 0.065);
        });
        break;
      case 'boing_upgrade':
        this.tone(ctx, master, 'sawtooth', 180, 620, 0.24, 0.18, now);
        this.tone(ctx, master, 'sine', 620, 320, 0.22, 0.16, now + 0.14);
        break;
      case 'sparkle_ting':
        this.tone(ctx, master, 'sine', 1568, 2093, 0.36, 0.18, now);
        this.tone(ctx, master, 'sine', 2093, 2637, 0.28, 0.12, now + 0.08);
        break;
      case 'laugh_bounce':
        for (let i = 0; i < 4; i++) {
          this.tone(ctx, master, 'triangle', 420 + (i % 2) * 90, 280, 0.12, 0.16, now + i * 0.13);
        }
        break;
      case 'whoosh_dive':
        this.tone(ctx, master, 'sawtooth', 780, 120, 0.38, 0.16, now);
        break;
      case 'record_scratch': {
        this.stopBgm();
        this.tone(ctx, master, 'sawtooth', 980, 140, 0.22, 0.28, now);
        this.tone(ctx, master, 'square', 680, 95, 0.18, 0.22, now + 0.09);
        break;
      }
      case 'dun_dun_dun':
        this.tone(ctx, master, 'sawtooth', 146.8, 138, 0.24, 0.24, now);
        this.tone(ctx, master, 'sawtooth', 138.6, 130, 0.24, 0.24, now + 0.26);
        this.tone(ctx, master, 'sawtooth', 110, 98, 0.72, 0.28, now + 0.54);
        break;
      case 'comic_laugh':
        [520, 640, 560, 720, 600, 780].forEach((f, i) => {
          this.tone(ctx, master, 'triangle', f, f * 0.78, 0.13, 0.18, now + i * 0.14);
        });
        break;
    }
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }
}

export function speakCartoonLine(text: string, speaker: SpeakerRole): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'tl-PH';
    if (speaker === 'narrator') {
      u.pitch = 1.05;
      u.rate = 1.08;
    } else if (speaker === 'hero') {
      u.pitch = 0.85;
      u.rate = 1.0;
    } else if (speaker === 'spirit') {
      u.pitch = 1.38;
      u.rate = 0.96;
    } else {
      u.pitch = 1.25;
      u.rate = 1.18;
    }
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speech errors in headless browsers
  }
}

export function cancelCartoonVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
