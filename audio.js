/**
 * ============================================================================
 *  CyberWarfare — Procedural Web Audio Synthesizer (audio.js)
 *  Builder: Hamid
 * ============================================================================
 *  Generates all weapon fire, Cyber-Slide, hitmarker, kill chime, reload,
 *  and Data Uplink audio cues procedurally with zero external sound files.
 * ============================================================================
 */

(function (global) {
  'use strict';

  class CyberAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.masterGain = null;
    }

    /** Unlock AudioContext on first user interaction (required by browsers). */
    unlock() {
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.muted ? 0 : 0.24;
          this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (e) {
        // Ignore audio errors on restricted devices
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.02);
      }
      return this.muted;
    }

    _ready() {
      return !!(this.ctx && !this.muted && this.ctx.state === 'running');
    }

    _noiseBuffer(duration) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.max(1, Math.floor(sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    /** Pulse AR: crisp sci-fi rifle burst */
    playPulseAR(volume = 0.6) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640 + Math.random() * 60, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.085);

      g.gain.setValueAtTime(0.28 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);

      osc.connect(filter).connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.095);
    }

    /** Rail-Sniper: massive piercing plasma crack */
    playRailSniper(volume = 0.9) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      // High-energy snap
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.34);
      g.gain.setValueAtTime(0.45 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.37);

      // Filtered noise crack
      const noise = this.ctx.createBufferSource();
      noise.buffer = this._noiseBuffer(0.22);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, t);
      bp.frequency.exponentialRampToValueAtTime(280, t + 0.22);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.35 * volume, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      noise.connect(bp).connect(ng).connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.23);
    }

    /** Glitch SMG: rapid high-pitched digital chirp */
    playGlitchSMG(volume = 0.5) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880 + Math.random() * 240, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.045);

      g.gain.setValueAtTime(0.18 * volume, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }

    /** Cyber-Slide dash whoosh */
    playSlide() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this._noiseBuffer(0.24);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.08);
      bp.frequency.exponentialRampToValueAtTime(300, t + 0.24);
      bp.Q.value = 1.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.4, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      noise.connect(bp).connect(g).connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.25);
    }

    /** Hitmarker tick */
    playHitmarker() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1650, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.04);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.05);
    }

    /** Crisp elimination chime */
    playKill() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const notes = [523.25, 659.25, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.045);
        g.gain.setValueAtTime(0.22, t + idx * 0.045);
        g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.16);
        osc.connect(g).connect(this.masterGain);
        osc.start(t + idx * 0.045);
        osc.stop(t + idx * 0.045 + 0.17);
      });
    }

    /** Reload start click */
    playReloadStart() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.setValueAtTime(250, t + 0.05);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    }

    /** Reload complete lock-in */
    playReloadComplete() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.setValueAtTime(760, t + 0.055);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }

    /** Weapon switch tick */
    playSwitch() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(840, t + 0.045);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }

    /** Data Uplink +1% tick */
    playUplinkTick(isPlayer) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isPlayer ? 880 : 280, t);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }

    /** Hurt alert thump */
    playHurt() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }

    /** Uplink zone rotation chime */
    playZoneMove() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      [440, 587.33].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + i * 0.11);
        g.gain.setValueAtTime(0.2, t + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.25);
        osc.connect(g).connect(this.masterGain);
        osc.start(t + i * 0.11);
        osc.stop(t + i * 0.11 + 0.26);
      });
    }
  }

  global.CyberAudio = CyberAudio;
})(window);
