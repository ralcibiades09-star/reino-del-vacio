/** Sistema de audio Web Audio API - SFX procedimentales + música */
import { CONFIG } from './config.js';

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.muted = false;
    this.musicSource = null;
    this.musicBuffer = null;
    this.musicLoop = false;
    this.currentMusic = null;
    this.volume = {
      master: CONFIG.AUDIO.MASTER_VOLUME,
      sfx: CONFIG.AUDIO.SFX_VOLUME,
      music: CONFIG.AUDIO.MUSIC_VOLUME,
    };
    this.enabled = true;
    this._init();
  }

  _init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.masterGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);

      this.masterGain.gain.value = this.volume.master;
      this.sfxGain.gain.value = this.volume.sfx;
      this.musicGain.gain.value = this.volume.music;

      // Resume on user interaction
      const resume = () => {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        document.removeEventListener('pointerdown', resume);
        document.removeEventListener('keydown', resume);
      };
      document.addEventListener('pointerdown', resume);
      document.addEventListener('keydown', resume);
    } catch (e) {
      this.enabled = false;
      console.warn('Audio no disponible:', e.message);
    }
  }

  _ensureCtx() {
    if (!this.ctx) this._init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.enabled && this.ctx;
  }

  /** Inicializa/reanuda el contexto de audio (API pública). */
  ensure() {
    return this._ensureCtx();
  }

  // ---- Volumen ----
  setMaster(v) { this.volume.master = Math.max(0, Math.min(1, v)); if (this.masterGain) this.masterGain.gain.value = this.volume.master; }
  setSfx(v) { this.volume.sfx = Math.max(0, Math.min(1, v)); if (this.sfxGain) this.sfxGain.gain.value = this.volume.sfx; }
  setMusic(v) { this.volume.music = Math.max(0, Math.min(1, v)); if (this.musicGain) this.musicGain.gain.value = this.volume.music; }
  toggleMute() { this.muted = !this.muted; if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume.master; return this.muted; }
  isMuted() { return this.muted; }

  // ---- SFX Procedimentales ----
  /** Tono simple con envelope */
  tone({ freq = 440, freqEnd = null, dur = 0.1, type = 'square', vol = 0.05, delay = 0, pitchEnv = 'exp' }) {
    if (!this._ensureCtx() || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) {
      if (pitchEnv === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
      else osc.frequency.linearRampToValueAtTime(freqEnd, t + dur);
    }
    gain.gain.setValueAtTime(vol * this.volume.sfx, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur);
  }

  /** Ruido filtrado (explosiones, impacto) */
  noise({ dur = 0.2, vol = 0.05, freq = 2000, type = 'lowpass', q = 1 }) {
    if (!this._ensureCtx() || this.muted) return;
    const t = this.ctx.currentTime;
    if (!this._noiseBuffer) {
      const sr = this.ctx.sampleRate;
      this._noiseBuffer = this.ctx.createBuffer(1, sr, sr);
      const data = this._noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = this._noiseBuffer;
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(80, t + dur);
    filter.Q.value = q;
    gain.gain.setValueAtTime(vol * this.volume.sfx, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur);
  }

  /** Acorde rápido (power chord) */
  chord(notes, { dur = 0.15, type = 'sawtooth', vol = 0.04 }) {
    notes.forEach((n, i) => this.tone({ freq: n, dur, type, vol, delay: i * 0.01 }));
  }

  // ---- SFX de juego predefinidos ----
  sfx = {
    // Movimiento
    jump: () => this.tone({ freq: 250, freqEnd: 520, dur: 0.1, type: 'square', vol: 0.03 }),
    dash: () => this.tone({ freq: 300, freqEnd: 520, dur: 0.1, type: 'triangle', vol: 0.04 }),
    land: () => this.noise({ dur: 0.08, vol: 0.04, freq: 800 }),

    // Ataques cuerpo a cuerpo
    swing: () => this.tone({ freq: 420, freqEnd: 140, dur: 0.12, type: 'sawtooth', vol: 0.04 }),
    hitLight: () => this.tone({ freq: 200, freqEnd: 60, dur: 0.08, type: 'square', vol: 0.05 }),
    hitMedium: () => { this.tone({ freq: 180, freqEnd: 50, dur: 0.1, type: 'square', vol: 0.06 }); this.noise({ dur: 0.06, vol: 0.03, freq: 1500 }); },
    hitHeavy: () => { this.tone({ freq: 120, freqEnd: 30, dur: 0.18, type: 'square', vol: 0.08 }); this.noise({ dur: 0.12, vol: 0.05, freq: 1000 }); },
    hitCritical: () => { this.chord([440, 660, 880], { dur: 0.15, vol: 0.07 }); this.noise({ dur: 0.1, vol: 0.04, freq: 3000 }); },

    // Proyectiles
    arrow: () => this.tone({ freq: 700, freqEnd: 300, dur: 0.1, type: 'triangle', vol: 0.05 }),
    magic: () => this.tone({ freq: 300, freqEnd: 900, dur: 0.22, type: 'triangle', vol: 0.06 }),
    ki: () => { this.tone({ freq: 220, freqEnd: 60, dur: 0.2, type: 'sawtooth', vol: 0.05 }); this.noise({ dur: 0.15, vol: 0.03, freq: 1800 }); },

    // Habilidades
    teleport: () => this.tone({ freq: 900, freqEnd: 200, dur: 0.25, type: 'triangle', vol: 0.06 }),
    shield: () => this.tone({ freq: 520, freqEnd: 300, dur: 0.06, type: 'sine', vol: 0.05 }),
    guardBreak: () => { this.tone({ freq: 700, freqEnd: 60, dur: 0.3, type: 'sawtooth', vol: 0.1 }); this.noise({ dur: 0.3, vol: 0.12, freq: 3500 }); },
    superStart: () => { this.tone({ freq: 80, freqEnd: 700, dur: 0.6, type: 'sawtooth', vol: 0.09 }); this.noise({ dur: 0.5, vol: 0.09, freq: 3000 }); },
    superHit: () => { this.chord([110, 220, 330], { dur: 0.3, vol: 0.08 }); this.noise({ dur: 0.4, vol: 0.1, freq: 2000 }); },

    // UI
    uiSelect: () => this.tone({ freq: 600, freqEnd: 800, dur: 0.05, type: 'square', vol: 0.03 }),
    uiConfirm: () => this.chord([520, 660, 780], { dur: 0.1, vol: 0.04 }),
    uiCancel: () => this.tone({ freq: 300, freqEnd: 150, dur: 0.08, type: 'square', vol: 0.03 }),
    uiError: () => this.tone({ freq: 200, freqEnd: 100, dur: 0.15, type: 'sawtooth', vol: 0.05 }),
    toast: () => this.tone({ freq: 880, freqEnd: 1200, dur: 0.08, type: 'sine', vol: 0.03 }),

    // Estados
    hurt: () => this.tone({ freq: 160, freqEnd: 50, dur: 0.22, type: 'sawtooth', vol: 0.07 }),
    heal: () => this.chord([520, 660, 780, 1040], { dur: 0.3, type: 'sine', vol: 0.04 }),
    levelUp: () => this.chord([520, 660, 780, 1040, 1320], { dur: 0.5, type: 'triangle', vol: 0.05 }),
    knockout: () => { this.tone({ freq: 110, freqEnd: 30, dur: 0.7, type: 'sawtooth', vol: 0.12 }); this.noise({ dur: 0.7, vol: 0.14, freq: 2500 }); },
    win: () => this.chord([520, 660, 780, 1040, 1320, 1560], { dur: 0.8, type: 'triangle', vol: 0.06 }),
  };

  // ---- Música procedimental ----
  /** Genera una melodía simple y la reproduce en loop */
  playMusic(style = 'menu') {
    if (!this._ensureCtx() || this.muted) return;
    this.stopMusic();

    const patterns = {
      menu: { bpm: 85, scale: [0, 2, 4, 5, 7, 9, 11, 12], base: 130.81, density: 0.4, mood: 'ambient' },
      explore: { bpm: 95, scale: [0, 2, 3, 5, 7, 8, 10, 12], base: 146.83, density: 0.5, mood: 'calm' },
      fight: { bpm: 140, scale: [0, 3, 5, 6, 7, 10, 12], base: 110, density: 0.7, mood: 'driving' },
      boss: { bpm: 160, scale: [0, 1, 3, 5, 6, 8, 10, 11], base: 98, density: 0.8, mood: 'intense' },
      victory: { bpm: 120, scale: [0, 2, 4, 7, 9, 12], base: 261.63, density: 0.6, mood: 'happy' },
    };

    const p = patterns[style] || patterns.menu;
    this.currentMusic = style;
    this.musicLoop = true;

    const beat = 60 / p.bpm;
    const seq = this._generateSequence(p, beat * 16); // 16 beats loop
    this._playSequence(seq, beat);
  }

  _generateSequence(pattern, loopDur) {
    const notes = [];
    const { scale, base, density } = pattern;
    const bars = 4;
    const stepsPerBar = 4;
    const totalSteps = bars * stepsPerBar;
    const stepDur = loopDur / totalSteps;

    for (let step = 0; step < totalSteps; step++) {
      if (Math.random() > density) continue;
      const scaleIdx = Math.floor(Math.random() * scale.length);
      const octave = Math.random() < 0.7 ? 0 : 1;
      const freq = base * Math.pow(2, (scale[scaleIdx] + octave * 12) / 12);
      const dur = stepDur * (Math.random() < 0.3 ? 2 : 1);
      const delay = step * stepDur + Math.random() * stepDur * 0.1;
      const vel = 0.3 + Math.random() * 0.4;
      notes.push({ freq, dur, delay, vel, type: Math.random() < 0.5 ? 'triangle' : 'sine' });
    }
    // Bajo simple
    for (let bar = 0; bar < bars; bar++) {
      const root = base * Math.pow(2, (scale[0] - 12) / 12);
      notes.push({ freq: root, dur: loopDur / bars * 0.9, delay: bar * loopDur / bars, vel: 0.2, type: 'sine' });
    }
    return { notes, loopDur };
  }

  _playSequence(seq, beat) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + 0.1;
    const schedule = (offset) => {
      seq.notes.forEach(n => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = n.type;
        osc.frequency.value = n.freq;
        const t = t0 + offset + n.delay;
        gain.gain.setValueAtTime(n.vel * this.volume.music * 0.3, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + n.dur);
        osc.connect(gain).connect(this.musicGain);
        osc.start(t);
        osc.stop(t + n.dur);
      });
    };
    schedule(0);
    if (this.musicLoop) {
      this._musicTimer = setInterval(() => schedule(seq.loopDur), seq.loopDur * 1000);
    }
  }

  stopMusic() {
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
    this.musicLoop = false;
    this.currentMusic = null;
  }

  crossFadeMusic(newStyle, fadeTime = CONFIG.AUDIO.FADE_TIME) {
    if (!this._ensureCtx()) return;
    const prevGain = this.musicGain.gain.value;
    const steps = 20;
    const stepTime = (fadeTime * 1000) / steps;
    let step = 0;
    const fadeOut = () => {
      step++;
      this.musicGain.gain.value = prevGain * (1 - step / steps);
      if (step < steps) setTimeout(fadeOut, stepTime);
      else {
        this.stopMusic();
        this.musicGain.gain.value = 0;
        this.playMusic(newStyle);
        step = 0;
        const fadeIn = () => {
          step++;
          this.musicGain.gain.value = this.volume.music * (step / steps);
          if (step < steps) setTimeout(fadeIn, stepTime);
          else this.musicGain.gain.value = this.volume.music;
        };
        fadeIn();
      }
    };
    fadeOut();
  }

  // ---- Utilidades ----
  getContext() { return this.ctx; }
  destroy() { this.stopMusic(); if (this.ctx) this.ctx.close(); }
}

// Singleton
export const audio = new AudioSystem();

// Helpers rápidos
export const SFX = {
  jump: () => audio.sfx.jump(),
  dash: () => audio.sfx.dash(),
  land: () => audio.sfx.land(),
  swing: () => audio.sfx.swing(),
  hitLight: () => audio.sfx.hitLight(),
  hitMedium: () => audio.sfx.hitMedium(),
  hitHeavy: () => audio.sfx.hitHeavy(),
  hitCritical: () => audio.sfx.hitCritical(),
  arrow: () => audio.sfx.arrow(),
  magic: () => audio.sfx.magic(),
  ki: () => audio.sfx.ki(),
  teleport: () => audio.sfx.teleport(),
  shield: () => audio.sfx.shield(),
  guardBreak: () => audio.sfx.guardBreak(),
  superStart: () => audio.sfx.superStart(),
  superHit: () => audio.sfx.superHit(),
  uiSelect: () => audio.sfx.uiSelect(),
  uiConfirm: () => audio.sfx.uiConfirm(),
  uiCancel: () => audio.sfx.uiCancel(),
  uiError: () => audio.sfx.uiError(),
  toast: () => audio.sfx.toast(),
  hurt: () => audio.sfx.hurt(),
  heal: () => audio.sfx.heal(),
  levelUp: () => audio.sfx.levelUp(),
  knockout: () => audio.sfx.knockout(),
  win: () => audio.sfx.win(),
};
export const MUSIC = {
  play: (style) => audio.playMusic(style),
  stop: () => audio.stopMusic(),
  crossFade: (style) => audio.crossFadeMusic(style),
};
export const AUDIO_CTRL = {
  setMaster: (v) => audio.setMaster(v),
  setSfx: (v) => audio.setSfx(v),
  setMusic: (v) => audio.setMusic(v),
  toggleMute: () => audio.toggleMute(),
  isMuted: () => audio.isMuted(),
  getVolumes: () => ({ ...audio.volume, muted: audio.muted }),
};