/**
 * audio.js - Web Audio API synthesized sound engine for Amber Alembic.
 * Zero external audio files required.
 */
(function (root) {
  'use strict';

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.volume = 0.6;
      this.lastVaporTime = 0;
      this.lastDripTime = 0;
      this.noiseBuffer = null;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }

    setEnabled(val) {
      this.enabled = !!val;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
    }

    createNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    canPlay() {
      return this.enabled && this.ctx && this.volume > 0.01;
    }

    playTone(freq, endFreq, duration, type, gainVal, delay) {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      const peak = (gainVal || 0.14) * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playAlembicActivate(active) {
      this.init();
      if (active) {
        this.playTone(520, 780, 0.14, 'triangle', 0.14, 0);
        this.playTone(880, 1040, 0.16, 'sine', 0.1, 0.05);
      } else {
        this.playTone(480, 310, 0.14, 'triangle', 0.12, 0);
      }
    }

    playVaporMove() {
      if (!this.canPlay() || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      if (now - this.lastVaporTime < 0.25) return;
      this.lastVaporTime = now;

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100 + Math.random() * 400, now);
      filter.Q.setValueAtTime(4.0, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.035 * this.volume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.2);
    }

    playCondense() {
      this.init();
      this.playTone(760, 1180, 0.11, 'sine', 0.09, 0);
    }

    playLiquidCollect(progress) {
      this.init();
      const base = 440 + (progress || 0) * 320;
      this.playTone(base, base * 1.25, 0.15, 'sine', 0.12, 0);
    }

    playGravityRotate() {
      this.init();
      this.playTone(130, 75, 0.45, 'sawtooth', 0.12, 0);
      this.playTone(260, 390, 0.38, 'triangle', 0.1, 0.06);
    }

    playResinDrip() {
      if (!this.canPlay()) return;
      const now = this.ctx.currentTime;
      if (now - this.lastDripTime < 0.3) return;
      this.lastDripTime = now;
      this.playTone(320, 175, 0.12, 'sine', 0.08, 0);
    }

    playResinHarden() {
      this.init();
      this.playTone(210, 140, 0.14, 'square', 0.07, 0);
      this.playTone(420, 290, 0.09, 'triangle', 0.07, 0.03);
    }

    playTempWarning() {
      this.init();
      this.playTone(680, 680, 0.11, 'square', 0.09, 0);
      this.playTone(820, 820, 0.11, 'square', 0.09, 0.14);
    }

    playOverheat() {
      this.init();
      this.playTone(480, 120, 0.5, 'sawtooth', 0.18, 0);
      this.playTone(340, 95, 0.5, 'square', 0.14, 0.1);
    }

    playVictory() {
      this.init();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        this.playTone(n, n, 0.28, 'triangle', 0.14, i * 0.1);
      });
    }

    playGameOver() {
      this.init();
      this.playTone(300, 220, 0.25, 'sawtooth', 0.13, 0);
      this.playTone(220, 130, 0.45, 'sawtooth', 0.13, 0.22);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioEngine;
  } else {
    root.AmberAlembic = root.AmberAlembic || {};
    root.AmberAlembic.AudioEngine = AudioEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
