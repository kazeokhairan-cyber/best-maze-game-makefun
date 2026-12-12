// Procedural sound with WebAudio — no audio files. A soft two-oscillator
// pad hums under the maze; pickups, doors, hurts and the win fanfare are
// little synthesized figures. Everything starts on the first user gesture.
export class MazeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.padTimer = null;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbientPad();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { at = 0, dur = 0.18, type = 'sine', gain = 0.16, slideTo = null } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  startAmbientPad() {
    // Slow minor pad, one chord every six seconds, kept very quiet.
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 261.6]];
    let step = 0;
    const playChord = () => {
      if (!this.ctx) return;
      for (const freq of chords[step % chords.length]) {
        this.tone(freq, { dur: 6.4, type: 'triangle', gain: 0.028 });
        this.tone(freq * 2, { dur: 6.4, type: 'sine', gain: 0.010 });
      }
      step++;
    };
    playChord();
    this.padTimer = setInterval(playChord, 6000);
  }

  footstep() { this.tone(140 + Math.random() * 40, { dur: 0.05, type: 'triangle', gain: 0.018 }); }
  bumpWall() { this.tone(90, { dur: 0.09, type: 'square', gain: 0.045, slideTo: 60 }); }
  collectStar(n) { const base = 660 * Math.pow(1.122, n % 8); this.tone(base, { dur: 0.22, gain: 0.14 }); this.tone(base * 1.5, { at: 0.06, dur: 0.26, gain: 0.10 }); }
  collectKey() { [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, { at: i * 0.07, dur: 0.24, type: 'triangle', gain: 0.14 })); }
  openDoor() { this.tone(130, { dur: 0.5, type: 'sawtooth', gain: 0.06, slideTo: 65 }); this.tone(392, { at: 0.28, dur: 0.3, type: 'triangle', gain: 0.12 }); this.tone(587.3, { at: 0.4, dur: 0.4, type: 'triangle', gain: 0.12 }); }
  lockedDoor() { this.tone(196, { dur: 0.12, type: 'square', gain: 0.07 }); this.tone(185, { at: 0.13, dur: 0.16, type: 'square', gain: 0.07 }); }
  flare() { this.tone(880, { dur: 0.55, type: 'sine', gain: 0.12, slideTo: 1760 }); this.tone(1320, { at: 0.1, dur: 0.5, gain: 0.07, slideTo: 2200 }); }
  breakWall() { this.tone(75, { dur: 0.35, type: 'sawtooth', gain: 0.16, slideTo: 40 }); this.tone(320, { dur: 0.12, type: 'square', gain: 0.06, slideTo: 90 }); }
  hurt() { this.tone(311, { dur: 0.3, type: 'sawtooth', gain: 0.13, slideTo: 155 }); }
  trapSprung() { this.tone(1174.7, { dur: 0.14, type: 'square', gain: 0.08 }); this.tone(233, { at: 0.05, dur: 0.3, type: 'sawtooth', gain: 0.12, slideTo: 116 }); }
  sentryAlarm() { this.tone(987.8, { dur: 0.1, type: 'square', gain: 0.05 }); this.tone(987.8, { at: 0.14, dur: 0.1, type: 'square', gain: 0.05 }); }
  winLevel() { [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.tone(f, { at: i * 0.11, dur: 0.5, type: 'triangle', gain: 0.15 })); }
  gameOver() { [392, 329.6, 261.6, 196].forEach((f, i) => this.tone(f, { at: i * 0.22, dur: 0.55, type: 'triangle', gain: 0.14 })); }
  click() { this.tone(740, { dur: 0.06, type: 'triangle', gain: 0.08 }); }
}
