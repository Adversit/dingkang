// Eight eighth notes per phrase, 0 is a rest. Each theme has a call and a
// response; the last two bars vary the harmony and resolve to the tonic.
export const themes = {
  garden:   {bpm: 94, root:50, call:[62,66,69,73,74, 0,69,66], reply:[66,71,73,69, 0,66,64, 0]},
  carrot:   {bpm: 84, root:48, call:[72, 0,79,76,74, 0,72, 0], reply:[71,67, 0,74, 0,72,67,64]},
  frontline:{bpm:128, root:45, call:[57,57,64, 0,67,64,60,64], reply:[62, 0,65,67,69, 0,64,60], reed:true},
  potato:   {bpm:118, root:43, call:[55,62, 0,67,65,62, 0,58], reply:[60,63,65,67, 0,65,63,60], reed:true},
  night:    {bpm: 86, root:47, call:[71, 0,66, 0,62,64,66, 0], reply:[69, 0,64,62,59, 0,61, 0]},
  runner:   {bpm:136, root:48, call:[60,64,67, 0,72,67, 0,76], reply:[74,72,69,72, 0,67,64,62], reed:true},
  merge:    {bpm:100, root:46, call:[58,65,70, 0,74, 0,70,65], reply:[67, 0,70,74,77,74, 0,70]},
  bricks:   {bpm:114, root:50, call:[62, 0,69,74, 0,66,69, 0], reply:[76, 0,74,71,69,67,66,64], reed:true},
  conquest: {bpm:104, root:41, call:[65,69,72, 0,70, 0,65, 0], reply:[67, 0,72,74,76,72,69,67]},
  archery:  {bpm: 92, root:43, call:[67, 0,69,71, 0,74,76, 0], reply:[74, 0,71,67,69, 0,62, 0]},
  watersort:{bpm: 78, root:48, call:[60,67, 0,72,76, 0,79, 0], reply:[77,76, 0,72, 0,69,67,64]},
  parking:  {bpm:108, root:45, call:[57, 0,61,64,66, 0,64,61], reply:[59,62, 0,66, 0,69,66,64], reed:true},
  arrows:   {bpm:112, root:53, call:[77, 0,72, 0,69, 0,65,67], reply:[69,72, 0,77, 0,79,76,72]},
};
const audioFile = name => new URL('./assets/audio/' + name + '.mp3', import.meta.url).href;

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
  constructor(book, report = console.warn) {
    this.report = report;
    this.book = book;
    this.previous = {};
    this.samples = new Set();
  }
  unlock() {
    if (!window.AudioContext || this.book.score === 'classic') return;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => this.report('声音未开启，可在声音设置中重试'));
    } catch {
      this.report('此浏览器不支持合成音乐，改用经典原声');
    }
  }
  playMusic(track, id) {
    this.pause();
    if (!this.book.music || document.hidden) return;
    if (this.book.score === 'classic' || !this.ctx) {
      this.track = new Audio(audioFile(track));
      this.track.loop = true;
      this.track.volume = this.book.music * .005;
      this.track.play().catch(error => {
        if (error.name !== 'AbortError') this.report('经典配乐未能播放，可切换到原创配乐');
      });
      return;
    }
    this.music = this.ctx.createGain();
    this.music.gain.value = this.book.music / 100;
    this.music.connect(this.ctx.destination);
    const {bpm, root, call, reply, reed} = themes[id];
    const beat = 30 / bpm;
    let next = this.ctx.currentTime + .03, index = 0;
    const schedule = () => {
      if (next > this.ctx.currentTime + .5) return;
      next = Math.max(next, this.ctx.currentTime);
      const bar = index++ % 4;
      const bass = root + [0, 5, -5, 0][bar];
      const melody = bar % 2 ? reply : call;
      for (const [i, pitch] of melody.entries()) {
        const when = next + i * beat;
        const key = bar === 3 && i >= 6 ? (i === 6 ? root + 12 : 0)
          : bar === 2 && pitch ? pitch - 5 : pitch;
        if (i === 0 || i === 4) note(this.music, bass - 12, when, 4 * beat, .19, 'triangle');
        if (i % 2 === 1) note(this.music, bass + (i % 4 === 1 ? 7 : 12), when, beat*2, .09);
        if (key) {
          note(this.music, key, when, (reed ? 2 : 3.5) * beat, i % 2 ? .105 : .18, reed ? 'triangle' : 'sine');
          note(this.music, key + 19, when, beat, .028);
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
      const clip = new Audio(audioFile(impacts[name] || impacts.hit));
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
