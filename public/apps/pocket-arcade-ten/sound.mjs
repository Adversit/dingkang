// Eight bars of original celesta and bass. Scheduling a bar ahead keeps the
// pulse independent of canvas frame rate; each pause disconnects the music bus.
const bars = [
  [50,62,66,69,73,74,0,69,66], [47,62,66,71,73,69,0,66,0],
  [43,59,62,67,69,71,74,71,66], [45,64,69,73,0,69,66,64,0],
  [50,66,69,74,76,78,0,74,0], [47,78,76,74,71,69,66,62,0],
  [43,59,62,69,71,74,73,71,69], [45,64,66,69,73,74,0,0,0],
];

const tones = {
  shoot:[80], hit:[45], hurt:[42,36], explosion:[40,28], collect:[76,83],
  place:[64,69], upgrade:[66,69,74], win:[62,66,69,74,78,81], lose:[64,62,57], dash:[67,74],
};
const impacts = {
  shoot:'impactGeneric_light_000', hit:'impactMetal_light_000', hurt:'impactPunch_heavy_000',
  explosion:'impactPunch_heavy_000', collect:'impactGlass_light_000', place:'impactWood_medium_000',
  upgrade:'impactBell_heavy_000', win:'impactBell_heavy_000', lose:'impactPunch_heavy_000', dash:'impactGeneric_light_000',
};

function note(bus, key, start, duration, volume, shape = 'sine') {
  const ctx = bus.context, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = shape;
  osc.frequency.value = 440 * 2 ** ((key - 69) / 12);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + .014);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  osc.connect(gain).connect(bus);
  osc.start(start);
  osc.stop(start + duration + .01);
}

export class ArcadeSound {
  constructor(book) {
    this.book = book;
    this.previous = {};
    this.samples = new Set();
  }
  unlock() {
    if (!window.AudioContext || this.book.score === 'classic') return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  playMusic(track) {
    this.pause();
    if (!this.book.music || document.hidden) return;
    if (this.book.score === 'classic' || !this.ctx) {
      this.track = new Audio(`assets/audio/${track}.mp3`);
      this.track.loop = true;
      this.track.volume = this.book.music * .005;
      this.track.play().catch(() => {});
      return;
    }
    this.music = this.ctx.createGain();
    this.music.gain.value = this.book.music / 100;
    this.music.connect(this.ctx.destination);
    const beat = track === 'battle' ? .22 : .32;
    let next = this.ctx.currentTime + .03, index = 0;
    const schedule = () => {
      if (next > this.ctx.currentTime + .5) return;
      next = Math.max(next, this.ctx.currentTime);
      const [bass, ...melody] = bars[index++ % bars.length];
      for (const [i, pitch] of melody.entries()) {
        const when = next + i * beat;
        if (i === 0 || i === 4) note(this.music, bass - 12, when, 4 * beat, .19, 'triangle');
        if (i % 2 === 1) note(this.music, bass + (i % 4 === 1 ? 7 : 12), when, beat*2, .09);
        if (pitch) {
          note(this.music, pitch, when, 3.5 * beat, i % 2 ? .105 : .18);
          note(this.music, pitch + 19, when, beat, .028);
        }
      }
      next += beat * 8;
    };
    schedule();
    this.timer = setInterval(schedule, 200);
  }
  pause() {
    clearInterval(this.timer);
    this.track?.pause();
    this.music?.disconnect();
    this.music = null;
    for (const clip of this.samples) clip.pause();
    this.samples.clear();
    this.fx?.disconnect();
    this.fx = null;
  }
  effect(name, strength = 1) {
    if (!this.book.sfx || document.hidden) return;
    const now = performance.now();
    if (now - this.previous[name] < (name === 'shoot' ? 115 : 75)) return;
    this.previous[name] = now;
    const volume = Math.min(1, this.book.sfx / 100 * strength);
    if (this.book.score === 'classic' || !this.ctx) {
      const clip = new Audio(`assets/audio/${impacts[name] || impacts.hit}.mp3`);
      clip.volume = volume * .55;
      this.samples.add(clip);
      clip.onended = () => this.samples.delete(clip);
      clip.play().catch(() => this.samples.delete(clip));
      return;
    }
    if (!this.fx) {
      this.fx = this.ctx.createGain();
      this.fx.connect(this.ctx.destination);
    }
    const keys = tones[name] ?? tones.hit;
    keys.forEach((pitch,i) => note(this.fx, pitch, this.ctx.currentTime + i*.084,
      keys.length > 1 ? .38 : .09, volume * (keys.length > 1 ? .32 : .12), 'triangle'));
  }
}
