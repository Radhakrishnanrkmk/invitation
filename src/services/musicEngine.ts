import type { MusicSettings } from '../types/wedding.ts';

/**
 * Autoplay-safe ambient wedding music controller.
 * Supports admin-uploaded custom MP3/WAV/OGG audio as well as two warm procedural
 * Web Audio wedding motifs (Velvet Harp & Royal Veena) so music works cleanly with zero 404s.
 */
class WeddingMusicEngine {
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private intervalId: number | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private stepIndex = 0;
  private playing = false;
  private currentSettings: MusicSettings | null = null;

  public isPlaying(): boolean {
    return this.playing;
  }

  public async start(settings: MusicSettings): Promise<boolean> {
    if (!settings.enabled) return false;
    this.stop();
    this.currentSettings = settings;

    if (settings.preset === 'custom' && settings.customAudioUrl) {
      try {
        const audio = new Audio(settings.customAudioUrl);
        audio.loop = true;
        audio.volume = Math.max(0.05, Math.min(1, settings.volume));
        await audio.play();
        this.htmlAudio = audio;
        this.playing = true;
        return true;
      } catch {
        this.playing = false;
        return false;
      }
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      const master = this.audioCtx.createGain();
      master.gain.setValueAtTime(0.001, this.audioCtx.currentTime);
      master.gain.exponentialRampToValueAtTime(
        Math.max(0.03, Math.min(0.32, settings.volume * 0.35)),
        this.audioCtx.currentTime + 1.4,
      );
      master.connect(this.audioCtx.destination);
      this.masterGain = master;

      const harpScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
      const veenaScale = [220.0, 246.94, 277.18, 329.63, 369.99, 440.0, 493.88, 554.37];
      const motifIndices =
        settings.preset === 'royal_veena'
          ? [0, 2, 3, 5, 4, 3, 2, 1, 0, 3, 5, 6, 5, 3, 2, 0]
          : [0, 2, 4, 5, 7, 5, 4, 2, 1, 3, 5, 6, 5, 3, 2, 0];
      const scale = settings.preset === 'royal_veena' ? veenaScale : harpScale;

      const pluckNote = () => {
        if (!this.audioCtx || !this.masterGain || !this.playing) return;
        const now = this.audioCtx.currentTime;
        const freq = scale[motifIndices[this.stepIndex % motifIndices.length]];
        const bassFreq = scale[0] * 0.5;

        const osc = this.audioCtx.createOscillator();
        const overtone = this.audioCtx.createOscillator();
        const filter = this.audioCtx.createBiquadFilter();
        const env = this.audioCtx.createGain();

        osc.type = settings.preset === 'royal_veena' ? 'triangle' : 'sine';
        overtone.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        overtone.frequency.setValueAtTime(freq * 2, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(520, now + 2.1);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.32, now + 0.045);
        env.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);

        const overtoneGain = this.audioCtx.createGain();
        overtoneGain.gain.setValueAtTime(0.08, now);

        osc.connect(filter);
        overtone.connect(overtoneGain);
        overtoneGain.connect(filter);
        filter.connect(env);
        env.connect(this.masterGain);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + 2.5);
        overtone.stop(now + 2.5);

        // Soft warm drone every 4 beats
        if (this.stepIndex % 4 === 0) {
          const pad = this.audioCtx.createOscillator();
          const padEnv = this.audioCtx.createGain();
          pad.type = 'sine';
          pad.frequency.setValueAtTime(bassFreq, now);
          padEnv.gain.setValueAtTime(0.0001, now);
          padEnv.gain.linearRampToValueAtTime(0.14, now + 0.6);
          padEnv.gain.exponentialRampToValueAtTime(0.0008, now + 3.4);
          pad.connect(padEnv);
          padEnv.connect(this.masterGain);
          pad.start(now);
          pad.stop(now + 3.5);
        }

        this.stepIndex += 1;
      };

      this.playing = true;
      this.stepIndex = 0;
      pluckNote();
      this.intervalId = window.setInterval(pluckNote, 860);
      return true;
    } catch {
      this.playing = false;
      return false;
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.currentTime = 0;
      this.htmlAudio = null;
    }
    if (this.masterGain && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore teardown errors
      }
      this.masterGain = null;
    }
  }

  public updateVolume(volume: number): void {
    const safe = Math.max(0.05, Math.min(1, volume));
    if (this.htmlAudio) {
      this.htmlAudio.volume = safe;
    }
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(safe * 0.35, this.audioCtx.currentTime, 0.12);
    }
    if (this.currentSettings) {
      this.currentSettings = { ...this.currentSettings, volume: safe };
    }
  }
}

export const musicEngine = new WeddingMusicEngine();
