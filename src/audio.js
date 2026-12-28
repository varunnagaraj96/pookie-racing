// Procedural Web Audio API synthesizer — zero external audio assets needed

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cryTimer = null;
    this.streakCount = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = m;
    if (m) this.stopCryLoop();
  }

  _tone(freq, dur, type = 'sine', vol = 0.14, slideTo = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playCoin(streak = 0) {
    this.unlock();
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const base = pentatonic[Math.min(streak, pentatonic.length - 1)];
    this._tone(base, 0.13, 'triangle', 0.14, base * 1.15);
    this._tone(base * 1.5, 0.11, 'sine', 0.09, null, 0.05);
  }

  playPowerUp(tier) {
    this.unlock();
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this._tone(n * (1 + tier * 0.04), 0.16, 'triangle', 0.15, null, i * 0.065);
    });
  }

  playJump() {
    this.unlock();
    this._tone(260, 0.16, 'sine', 0.14, 580);
  }

  playLaneSwap() {
    this.unlock();
    this._tone(340, 0.07, 'sine', 0.07, 460);
  }

  playBonk() {
    this.unlock();
    this._tone(180, 0.18, 'sawtooth', 0.16, 65);
    this._tone(120, 0.14, 'square', 0.09, 55, 0.02);
  }

  playShieldBlock() {
    this.unlock();
    this._tone(620, 0.14, 'triangle', 0.16, 980);
    this._tone(440, 0.22, 'sine', 0.12, 320, 0.06);
  }

  playCandySlow() {
    this.unlock();
    this._tone(480, 0.22, 'sine', 0.12, 210);
  }

  playTurbo() {
    this.unlock();
    this._tone(220, 0.45, 'sawtooth', 0.13, 880);
    this._tone(440, 0.45, 'triangle', 0.11, 1320, 0.05);
  }

  playFeedHappy() {
    this.unlock();
    this.stopCryLoop();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.14, 'sine', 0.14, f * 1.05, i * 0.055);
    });
  }

  playPacifierPop(taps) {
    this.unlock();
    this._tone(360 + taps * 70, 0.09, 'sine', 0.13, 520 + taps * 90);
  }

  playBeastRumble() {
    this.unlock();
    this._tone(95, 0.28, 'sawtooth', 0.14, 58);
  }

  startCryLoop() {
    this.unlock();
    if (this.cryTimer) return;
    const wah = () => {
      if (this.muted || !this.ctx) return;
      this._tone(580, 0.26, 'triangle', 0.13, 410);
      this._tone(620, 0.22, 'sine', 0.09, 440, 0.04);
    };
    wah();
    this.cryTimer = window.setInterval(wah, 680);
  }

  stopCryLoop() {
    if (this.cryTimer) {
      window.clearInterval(this.cryTimer);
      this.cryTimer = null;
    }
  }

  playMothersHug() {
    this.unlock();
    this.stopCryLoop();
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((f, i) => {
      this._tone(f, 1.2, 'triangle', 0.11, f * 1.01, i * 0.09);
    });
  }
}

export const sound = new SoundEngine();
