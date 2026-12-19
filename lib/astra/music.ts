const frequencies = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26];

// Ratios, levels and decay times make the three films sound like struck
// glass, a plucked string and a softer wooden bar respectively.
const partials = [
  [[1, .115, 1.32], [2.01, .038, .78], [3.01, .011, .41], [4.22, .008, .22]],
  [[1, .13, .98], [2, .05, .55], [3, .017, .38], [5, .009, .19]],
  [[1, .135, 1.52], [1.003, .037, 1.09], [3.98, .023, .28]],
];

export class Chimes {
  readonly context = new AudioContext();
  private readonly bus = this.context.createGain();
  private readonly mix = this.context.createGain();
  private lastTime = -1;

  constructor() {
    const ctx = this.context;
    const delay = ctx.createDelay(.5);
    const echo = ctx.createGain();
    delay.delayTime.value = .238;
    echo.gain.value = .19;
    this.bus.connect(delay).connect(echo).connect(this.mix);
    this.bus.connect(this.mix).connect(ctx.destination);
  }

  play(pitch: number, film: number, beat: number) {
    const ctx = this.context, at = ctx.currentTime;
    if (at - this.lastTime < .055) return;
    this.lastTime = at;
    const frequency = frequencies[pitch];
    const tones = partials[film].slice();
    if (beat % 4 === 0) tones.push([frequencies[beat === 0 ? 0 : 3] / 2 / frequency, .086, 1.8]);
    for (const [ratio, level, decay] of tones) {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.frequency.value = frequency * ratio;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + .013);
      gain.gain.exponentialRampToValueAtTime(.0001, at + decay);
      tone.connect(gain).connect(this.bus);
      tone.start(at);
      tone.stop(at + decay + .02);
    }
  }

  capture() {
    const destination = this.context.createMediaStreamDestination();
    this.mix.connect(destination);
    return destination.stream.getAudioTracks()[0];
  }

  fadeLastBeat(tempo: number) {
    const end = this.context.currentTime + 60 / tempo;
    this.mix.gain.setValueAtTime(1, end - .135);
    this.mix.gain.linearRampToValueAtTime(0, end - .02);
  }

  close() {
    return this.context.close();
  }
}
