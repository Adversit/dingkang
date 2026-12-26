import {pitches,answers,beat,pulses} from './score.mjs';

// Eight eighth notes per phrase, 0 is a rest. Each theme has a call and a
// response; the last two bars vary the harmony and resolve to the tonic.
export const themes = {
  night:    {bpm: 86, root:47, call:[71, 0,66, 0,62,64,66, 0], reply:[69, 0,64,62,59, 0,61, 0]},
  conquest: {bpm:104, root:41, call:[65,69,72, 0,70, 0,65, 0], reply:[67, 0,72,74,76,72,69,67]},
  archery:  {bpm: 30/beat, root:43, call:[67, 0,69,71, 0,74,76, 0], reply:[74, 0,71,67,69, 0,62, 0]},
};
// An existing expedition can still start this side quest from the camp.
const patrolTheme = {bpm:118, root:43, call:[55,62,0,67,65,62,0,58], reply:[60,63,65,67,0,65,63,60], reed:true};
const audioFile = name => new URL('./assets/audio/' + name + '.mp3', import.meta.url).href;

const tones = {
  hurt:[47,40], collect:[pitches[1]],place:[pitches[0]], upgrade:[pitches[2]],
  win:[62,66,69,74,78,81], lose:[64,62,57],
};
const impacts = {
  hurt:'impactPunch_heavy_000',
  upgrade:'impactBell_heavy_000', win:'impactBell_heavy_000', lose:'impactPunch_heavy_000',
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
    this.samples = new Set();
  }
  unlock() {
    if (!window.AudioContext || (!this.book.music&&!this.book.sfx)) return;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => this.report('声音未开启，可在声音设置中重试'));
    } catch {
      this.report('此浏览器不支持合成音乐，改用经典原声');
    }
  }
  playMusic(track, id, round) {
    this.stopMusic();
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
    if(id==='archery' && round?.started) {
      this.cue(round.hits,round.target,round.elapsed);
      return;
    }
    this.music = this.ctx.createGain();
    this.music.gain.value = this.book.music / 100;
    this.music.connect(this.ctx.destination);
    const {bpm, root, call, reply, reed} = id==='potato' ? patrolTheme : themes[id];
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
  // Each input starts a fresh count. Cancel the previous accompaniment as a
  // unit so an early tap never leaves an old cue ringing in the next bar.
  cue(hits,target,elapsed=0) {
    if(!this.ctx || this.book.score==='classic' || !this.book.music || document.hidden)return;
    this.stopMusic();
    this.music=this.ctx.createGain();
    this.music.gain.value=this.book.music/100;
    this.music.connect(this.ctx.destination);
    const count=pulses(hits);
    const start=this.ctx.currentTime-elapsed;
    for(let i=0;i<=count;i++) {
      if(i*beat<elapsed)continue;
      const at=start+i*beat;
      if(i===0)note(this.music,38,at,beat*3,.16,'triangle');
      else if(i===count) {
        note(this.music,pitches[target]-12,at,.4,.18);
        note(this.music,81,at,.085,.063,'triangle');
      } else {
        note(this.music,[50,57,62,66][(i-1)%4],at,beat*1.45,.083);
        note(this.music,74,at,.058,i===count-1?.046:.019,'triangle');
      }
    }
  }
  stopMusic() {
    clearInterval(this.timer);
    this.track?.pause();
    this.track = null;
    this.music?.disconnect();
    this.music = null;
  }
  pause() {
    this.stopMusic();
    clearInterval(this.tune);
    this.highlight?.(-1);
    this.highlight=null;
    for (const clip of this.samples) clip.pause();
    this.samples.clear();
    this.fx?.disconnect();
    this.fx = null;
  }
  replay(url,highlight) {
    if(!this.book.sfx || document.hidden)return;
    this.pause();
    this.unlock();
    const clip=new Audio(url);
    clip.volume=this.book.sfx/100;
    if(this.ctx)this.ctx.createMediaElementSource(clip).connect(this.ctx.destination);
    this.samples.add(clip);
    this.highlight=highlight;
    let current=-1;
    const follow=()=>{
      const i=Math.floor(clip.currentTime/beat);
      if(current!==i && i<12)highlight(i);
      current=i;
    };
    clip.onended=()=>{if(this.samples.has(clip))this.pause();};
    // Loading an audio decoder can outlast a tap or a change of scene.
    // Start the visual clock only when this particular clip is playing.
    clip.play().then(()=>{
      if(!this.samples.has(clip))return;
      follow();
      this.tune=setInterval(follow,30);
    },error=>{
      if(!this.samples.has(clip))return;
      this.pause();
      if(error.name!=='AbortError')this.report('复听失败，可先保存音乐再播放');
    });
  }
  dispose() {
    this.pause();
    if (this.ctx) void this.ctx.close();
    this.ctx=null;
  }
  effect(name, strength = 1, accent = false) {
    if (!this.book.sfx || document.hidden) return;
    const volume = Math.min(1, this.book.sfx / 100 * strength);
    const chime=name==='place'||name==='collect'||name==='upgrade';
    if (!this.ctx || (this.book.score === 'classic' && !chime)) {
      const clip = new Audio(audioFile(chime?impacts.upgrade:impacts[name]));
      if (chime) {
        clip.preservesPitch=false;
        clip.playbackRate=2**((tones[name][0]-pitches[1])/12);
      }
      clip.volume = volume * .55;
      this.samples.add(clip);
      clip.onended = () => this.samples.delete(clip);
      clip.play().catch(error => {
        this.samples.delete(clip);
        if(error.name!=='AbortError') this.report('音效暂时不可用，可以切换到原创配乐');
      });
      return;
    }
    if (!this.fx) {
      this.fx = this.ctx.createGain();
      this.fx.connect(this.ctx.destination);
    }
    const keys = tones[name];
    keys.forEach((pitch,i) => {
      const start=this.ctx.currentTime+(chime?i*.007:i*.09);
      note(this.fx,pitch,start,chime ? .78 : .35,volume*.25,chime?'sine':'triangle');
    });
    if (chime) {
      const pitch=keys[0], start=this.ctx.currentTime;
      note(this.fx,pitch+12,start+.007,.67,volume*.095);
      note(this.fx,pitch+19,start+.025,.27,volume*.044);
      note(this.fx,pitch+26,start+.006,.17,volume*.018);
      if(accent) {
        const answer=answers[pitches.indexOf(pitch)];
        note(this.fx,answer,start+beat/2,.91,volume*.19,'triangle');
        note(this.fx,answer+12,start+beat/2,.53,volume*.071);
      }
    }
  }
}
