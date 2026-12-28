// Synthesized WebAudio arcade sound engine for Pookie Racing (v6 — zero external audio files)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cryTimer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.muted) this.stopCryLoop();
  }

  _tone(freq, dur, type = 'sine', gain = 0.14, freqEnd = null, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playCountdown(step) {
    this.unlock();
    if (step === 'GO') {
      this._tone(587.33, 0.14, 'triangle', 0.16, 880);
      this._tone(880, 0.24, 'sine', 0.15, 1174.66, 0.06);
    } else {
      const pitch = step === 3 ? 440 : step === 2 ? 523.25 : 659.25;
      this._tone(pitch, 0.11, 'triangle', 0.13);
    }
  }

  playCoin(comboStep = 0) {
    this.unlock();
    const semitones = Math.min(12, comboStep);
    const base = 780 * Math.pow(2, semitones / 12);
    this._tone(base, 0.09, 'sine', 0.11, base * 1.28);
    this._tone(base * 1.5, 0.11, 'triangle', 0.08, base * 1.58, 0.035);
  }

  playNiceHop() {
    this.unlock();
    this._tone(660, 0.09, 'triangle', 0.13, 990);
    this._tone(990, 0.14, 'sine', 0.12, 1320, 0.05);
  }

  playOvertake() {
    this.unlock();
    this._tone(523.25, 0.08, 'sine', 0.11, 659.25);
    this._tone(783.99, 0.13, 'triangle', 0.12, 1046.5, 0.05);
  }

  playPowerUp(tier = 1) {
    this.unlock();
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this._tone(n * (1 + tier * 0.045), 0.15, 'triangle', 0.14, null, i * 0.055);
    });
  }

  playJump() {
    this.unlock();
    this._tone(290, 0.14, 'sine', 0.13, 640);
  }

  playLaneSwap() {
    this.unlock();
    this._tone(360, 0.06, 'sine', 0.065, 490);
  }

  playBonk() {
    this.unlock();
    this._tone(180, 0.16, 'sawtooth', 0.15, 65);
    this._tone(120, 0.12, 'square', 0.08, 55, 0.02);
  }

  playShieldBlock() {
    this.unlock();
    this._tone(620, 0.14, 'triangle', 0.15, 980);
    this._tone(440, 0.20, 'sine', 0.11, 320, 0.06);
  }

  playCandySlow() {
    this.unlock();
    this._tone(480, 0.20, 'sine', 0.11, 210);
  }

  playTurbo() {
    this.unlock();
    this._tone(240, 0.42, 'sawtooth', 0.12, 920);
    this._tone(480, 0.42, 'triangle', 0.10, 1380, 0.05);
  }

  playFeedHappy() {
    this.unlock();
    this.stopCryLoop();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.13, 'sine', 0.13, f * 1.05, i * 0.05);
    });
  }

  playPacifierPop(taps) {
    this.unlock();
    this._tone(360 + taps * 70, 0.09, 'sine', 0.12, 520 + taps * 90);
  }

  playBeastRumble() {
    this.unlock();
    this._tone(95, 0.26, 'sawtooth', 0.13, 58);
  }

  startCryLoop() {
    this.unlock();
    if (this.cryTimer) return;
    const wah = () => {
      if (this.muted || !this.ctx) return;
      this._tone(580, 0.24, 'triangle', 0.12, 410);
      this._tone(620, 0.20, 'sine', 0.08, 440, 0.04);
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
      this._tone(f, 1.1, 'triangle', 0.11, f * 1.01, i * 0.085);
    });
  }
}

export const sound = new SoundEngine();
