import type { SoundTheme } from '../types';

/**
 * Module audio : tous les sons sont synthétisés avec la Web Audio API (oscillateurs),
 * sans fichier externe, donc disponibles hors ligne.
 *
 * Spécificités iOS :
 * - le contexte audio doit être « déverrouillé » par un geste de l'utilisatrice
 *   (premier toucher), sinon Safari le garde muet ;
 * - navigator.audioSession.type = 'ambient' (Safari 17 et plus) permet aux bips de se
 *   mélanger à la musique de l'app Musique au lieu de l'interrompre ;
 * - le mode silencieux de l'iPhone peut couper ces sons.
 */

type Cue = 'beep' | 'workEnd' | 'restEnd' | 'sessionEnd' | 'tick' | 'switch' | 'go';

interface Tone {
  freq: number;
  dur: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
}

const THEMES: Record<SoundTheme, Record<Cue, Tone[]>> = {
  cristal: {
    beep: [{ freq: 1320, dur: 0.12, type: 'sine' }],
    go: [{ freq: 1760, dur: 0.3, type: 'sine' }],
    tick: [{ freq: 2200, dur: 0.04, type: 'sine', gain: 0.5 }],
    workEnd: [
      { freq: 1046, dur: 0.18, type: 'sine' },
      { freq: 1568, dur: 0.35, delay: 0.16, type: 'sine' },
    ],
    restEnd: [
      { freq: 784, dur: 0.15, type: 'sine' },
      { freq: 1175, dur: 0.15, delay: 0.14, type: 'sine' },
      { freq: 1568, dur: 0.3, delay: 0.28, type: 'sine' },
    ],
    switch: [
      { freq: 988, dur: 0.12, type: 'sine' },
      { freq: 988, dur: 0.12, delay: 0.18, type: 'sine' },
    ],
    sessionEnd: [
      { freq: 1046, dur: 0.2, type: 'sine' },
      { freq: 1318, dur: 0.2, delay: 0.18, type: 'sine' },
      { freq: 1568, dur: 0.2, delay: 0.36, type: 'sine' },
      { freq: 2093, dur: 0.6, delay: 0.54, type: 'sine' },
    ],
  },
  bip: {
    beep: [{ freq: 880, dur: 0.1, type: 'square', gain: 0.35 }],
    go: [{ freq: 1320, dur: 0.35, type: 'square', gain: 0.35 }],
    tick: [{ freq: 1500, dur: 0.03, type: 'square', gain: 0.2 }],
    workEnd: [{ freq: 1320, dur: 0.5, type: 'square', gain: 0.35 }],
    restEnd: [
      { freq: 880, dur: 0.12, type: 'square', gain: 0.35 },
      { freq: 1320, dur: 0.3, delay: 0.15, type: 'square', gain: 0.35 },
    ],
    switch: [
      { freq: 1100, dur: 0.1, type: 'square', gain: 0.3 },
      { freq: 1100, dur: 0.1, delay: 0.16, type: 'square', gain: 0.3 },
    ],
    sessionEnd: [
      { freq: 880, dur: 0.15, type: 'square', gain: 0.3 },
      { freq: 1100, dur: 0.15, delay: 0.18, type: 'square', gain: 0.3 },
      { freq: 1320, dur: 0.5, delay: 0.36, type: 'square', gain: 0.3 },
    ],
  },
  bois: {
    beep: [{ freq: 600, dur: 0.07, type: 'triangle', slideTo: 420 }],
    go: [{ freq: 900, dur: 0.18, type: 'triangle', slideTo: 600 }],
    tick: [{ freq: 1000, dur: 0.035, type: 'triangle', slideTo: 700, gain: 0.6 }],
    workEnd: [
      { freq: 700, dur: 0.1, type: 'triangle', slideTo: 500 },
      { freq: 700, dur: 0.1, delay: 0.12, type: 'triangle', slideTo: 500 },
      { freq: 900, dur: 0.2, delay: 0.24, type: 'triangle', slideTo: 650 },
    ],
    restEnd: [
      { freq: 500, dur: 0.12, type: 'triangle', slideTo: 380 },
      { freq: 800, dur: 0.2, delay: 0.14, type: 'triangle', slideTo: 600 },
    ],
    switch: [
      { freq: 650, dur: 0.08, type: 'triangle', slideTo: 480 },
      { freq: 650, dur: 0.08, delay: 0.15, type: 'triangle', slideTo: 480 },
    ],
    sessionEnd: [
      { freq: 500, dur: 0.15, type: 'triangle' },
      { freq: 630, dur: 0.15, delay: 0.16, type: 'triangle' },
      { freq: 750, dur: 0.15, delay: 0.32, type: 'triangle' },
      { freq: 1000, dur: 0.45, delay: 0.48, type: 'triangle' },
    ],
  },
  arcade: {
    beep: [{ freq: 660, dur: 0.08, type: 'sawtooth', gain: 0.25 }],
    go: [{ freq: 660, dur: 0.25, type: 'sawtooth', gain: 0.25, slideTo: 1320 }],
    tick: [{ freq: 1200, dur: 0.03, type: 'sawtooth', gain: 0.15 }],
    workEnd: [{ freq: 1320, dur: 0.35, type: 'sawtooth', gain: 0.25, slideTo: 440 }],
    restEnd: [{ freq: 440, dur: 0.35, type: 'sawtooth', gain: 0.25, slideTo: 1320 }],
    switch: [
      { freq: 880, dur: 0.08, type: 'sawtooth', gain: 0.22 },
      { freq: 1100, dur: 0.08, delay: 0.1, type: 'sawtooth', gain: 0.22 },
    ],
    sessionEnd: [
      { freq: 523, dur: 0.12, type: 'sawtooth', gain: 0.22 },
      { freq: 659, dur: 0.12, delay: 0.13, type: 'sawtooth', gain: 0.22 },
      { freq: 784, dur: 0.12, delay: 0.26, type: 'sawtooth', gain: 0.22 },
      { freq: 1046, dur: 0.5, delay: 0.39, type: 'sawtooth', gain: 0.22, slideTo: 1568 },
    ],
  },
};

export const SOUND_THEME_LABELS: Record<SoundTheme, string> = {
  cristal: 'Cristal',
  bip: 'Bip classique',
  bois: 'Bloc de bois',
  arcade: 'Arcade',
};

interface AudioSessionLike {
  type: string;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  theme: SoundTheme = 'cristal';
  volume = 0.8;

  /** Déclare la session audio « ambient » : les sons se mélangent à la musique. */
  configureSession() {
    try {
      const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
      if (nav.audioSession) nav.audioSession.type = 'ambient';
    } catch {
      /* repli silencieux : API absente */
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.configureSession();
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  /** À appeler dans un gestionnaire de toucher : déverrouille le son sur iOS. */
  unlock() {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state !== 'running') void ctx.resume();
    // Un tampon silencieux joué pendant le geste achève le déverrouillage sur les anciens iOS.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  play(cue: Cue, theme: SoundTheme = this.theme) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime + 0.01;
    for (const t of THEMES[theme][cue]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const start = now + (t.delay ?? 0);
      const peak = (t.gain ?? 0.6) * 0.9;
      osc.type = t.type ?? 'sine';
      osc.frequency.setValueAtTime(t.freq, start);
      if (t.slideTo) osc.frequency.exponentialRampToValueAtTime(t.slideTo, start + t.dur);
      // Enveloppe courte pour éviter les clics.
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
      osc.connect(g).connect(this.master);
      osc.start(start);
      osc.stop(start + t.dur + 0.05);
    }
  }
}

export const audio = new AudioEngine();
export type { Cue };
