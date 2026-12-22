// Thin Ice — all sound is synthesised in the browser: runner hiss
// that rises with speed, the crackle of a charging drift, a chime
// per tier, and small honest thumps for items. No audio files, so
// the game plays offline from its own folder.

export class LakeSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    // Runner hiss: filtered noise, pitch and level follow speed.
    const length = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    this.engine = this.ctx.createBiquadFilter();
    this.engine.type = 'bandpass';
    this.engine.frequency.value = 420;
    this.engine.Q.value = 0.8;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    source.connect(this.engine).connect(this.engineGain)
      .connect(this.ctx.destination);
    source.start();
  }

  setSpeed(speed, drifting, racing) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const level = this.muted || !racing ? 0
      : Math.min(0.16, speed / 4200) + (drifting ? 0.05 : 0);
    this.engineGain.gain.setTargetAtTime(level, t, 0.09);
    this.engine.frequency.setTargetAtTime(
      340 + speed * 1.5 + (drifting ? 320 : 0), t, 0.09);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    switch (event) {
      case 'count': this.tone(440, 0.16, 'square', 0.1); break;
      case 'go': this.tone(880, 0.4, 'square', 0.14); break;
      case 'drift-start': this.tone(190, 0.22, 'sawtooth', 0.05, 320); break;
      case 'tier-up': this.tone(760, 0.18, 'sine', 0.16, 1180); break;
      case 'boost': this.tone(300, 0.42, 'sawtooth', 0.12, 920); break;
      case 'pad': this.tone(520, 0.3, 'triangle', 0.16, 1040); break;
      case 'crate': this.tone(660, 0.12, 'triangle', 0.14); break;
      case 'item-ready':
        this.tone(880, 0.12, 'triangle', 0.15);
        setTimeout(() => this.tone(1320, 0.16, 'triangle', 0.15), 90);
        break;
      case 'throw': this.tone(900, 0.2, 'sine', 0.1, 420); break;
      case 'snow-hit': case 'spin':
        this.tone(220, 0.34, 'square', 0.13, 90); break;
      case 'drop': this.tone(340, 0.18, 'sine', 0.1, 180); break;
      case 'ward': this.tone(1040, 0.3, 'sine', 0.12, 1560); break;
      case 'ward-block': this.tone(1240, 0.2, 'triangle', 0.16); break;
      case 'whiteout': this.tone(160, 0.9, 'sawtooth', 0.07, 620); break;
      case 'hook': this.tone(500, 0.25, 'square', 0.09, 980); break;
      case 'sling': this.tone(700, 0.3, 'sawtooth', 0.11, 1400); break;
      case 'lap':
        this.tone(784, 0.16, 'triangle', 0.15);
        setTimeout(() => this.tone(1046, 0.22, 'triangle', 0.15), 130);
        break;
      case 'finish':
        [659, 784, 1046, 1318].forEach((f, i) =>
          setTimeout(() => this.tone(f, 0.34, 'triangle', 0.16), i * 150));
        break;
      case 'click': this.tone(620, 0.07, 'triangle', 0.1); break;
    }
  }
}
