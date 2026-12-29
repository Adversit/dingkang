import type {ShortDefinition} from './types';
import type {IslandSong} from './rescue-song';

// Filter a different noise stream in each channel. Keep this generator local:
// changing the sound settings must never advance the game's random sequence.
function breakers(ctx:AudioContext, duration:number) {
  const rate=22050;
  const buffer=ctx.createBuffer(2,Math.ceil(rate*duration),rate);
  let seed=4812;
  for(let channel=0;channel<2;channel++) {
    const samples=buffer.getChannelData(channel);
    let low=0;
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      low+=.095*(seed/2147483648-1-low);
      samples[i]=low;
    }
  }
  return buffer;
}

export function soundtrack(game:ShortDefinition, unavailable:()=>void) {
  let ctx:AudioContext|undefined, next=0, beat=0, enabled=true;
  let sea:AudioBuffer|undefined;
  let recording:{source:AudioBufferSourceNode;start:number;turnDuration:number}|undefined;
  function stopSong() {
    if(!recording)return;
    recording.source.onended=null;
    recording.source.stop();
    recording=undefined;
  }
  const coast=game.arrangement==='coast';
  const mallet=game.arrangement==='grove';
  const bassLine=mallet?[0,2,-7,-5]:[0,-3,-7,-5];
  // Suspended audio keeps scheduled notes. Release them before switching
  // between sailing and the final phrase, or an old horn may resume later.
  const atSea=new Set<AudioScheduledSourceNode>();
  function track(source:AudioScheduledSourceNode) {
    if(!coast)return;
    atSea.add(source);
    source.onended=()=>atSea.delete(source);
  }
  function quietSea() {
    for(const source of atSea)source.stop();
    atSea.clear();
  }
  function wave(start:number,duration:number) {
    if(!ctx)return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    sea??=breakers(ctx,duration);
    source.buffer=sea;
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(.052,start+duration*.42);
    gain.gain.linearRampToValueAtTime(0,start+duration);
    source.connect(gain).connect(ctx.destination);
    track(source);
    source.start(start);
    source.stop(start+duration);
  }
  function tone(note:number, time:number, volume:number, duration:number, type:OscillatorType, partial=1) {
    if (!ctx || !note) return;
    const source=ctx.createOscillator(), gain=ctx.createGain();
    source.type=type;
    source.frequency.value=440*2**((note-69)/12)*partial;
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(volume,time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(gain).connect(ctx.destination);
    track(source);
    source.start(time);
    source.stop(time+duration+.01);
  }
  function horn(key:number,t:number,step:number) {
    if(!key)return;
    // Two gently detuned pipes above the hull's lower resonance.
    tone(key-12,t,.065,step*2.5,'triangle');
    tone(key,t+.026,.105,step*2.2,'sine');
    tone(key,t+.054,.044,step*1.9,'sine',1.006);
  }
  function fail() {
    enabled=false;
    unavailable();
  }
  return {
    unlock() {
      if(!enabled)return;
      try {
        ctx??=new AudioContext();
        if(ctx.state==='suspended') {
          const current=ctx;
          void current.resume().catch(()=>{if(current===ctx) fail();});
        }
      } catch {fail();}
    },
    pause() {
      stopSong();
      quietSea();
      if(coast)next=0;
      if(ctx?.state==='running')void ctx.suspend();
    },
    stopSong,
    songPosition() {
      if(!recording||!ctx)return -1;
      return (ctx.currentTime-recording.start)/recording.turnDuration;
    },
    playSong({rate,left,right,leadIn,turnDuration}:IslandSong,ended:()=>void) {
      if(!ctx||!enabled)return false;
      stopSong();
      try {
        const buffer=ctx.createBuffer(2,left.length,rate);
        buffer.copyToChannel(left,0);
        buffer.copyToChannel(right,1);
        const source=ctx.createBufferSource();
        source.buffer=buffer;
        const volume=ctx.createGain();
        volume.gain.value=.4;
        source.connect(volume).connect(ctx.destination);
        source.onended=()=>{
          if(source!==recording?.source)return;
          recording=undefined;
          ended();
        };
        const start=ctx.currentTime;
        source.start(start);
        recording={source,start:start+leadIn,turnDuration};
        return true;
      } catch {
        fail();
        return false;
      }
    },
    setEnabled(value:boolean) {
      enabled=value;
      if(!value)this.pause();
    },
    tick(score = 0) {
      if(!ctx || !enabled || ctx.state!=='running')return;
      const step=30/game.bpm;
      next=Math.max(next,ctx.currentTime);
      while(next<ctx.currentTime+.1) {
        const i=beat%game.melody.length;
        const root=game.melody[0];
        const bar=Math.floor(beat/8)%8;
        const bass=root+bassLine[bar%4]-24;
        const pitch=game.melody[i];
        const response=bar===3||bar===7;
        if(coast&&beat%8===0)wave(next,step*8);
        if(pitch) {
          const note=pitch+(response?12:0);
          tone(note,next,.045,step*(mallet?1.7:2.4),'sine');
          if(coast)tone(note,next+.018,.017,step*2.75,'triangle',1.004);
          if(mallet)tone(note,next,.024,step*.56,'sine',2.74);
        }
        if(mallet) {
          // The second phrase adds a quiet plucked answer between the marimba notes.
          const third=bar%4===1?3:4;
          if(beat%8===0)tone(bass+7,next+.012,.023,step*5,'sine');
          if(beat%8===3||beat%8===6){
            const reply=bass+12+(beat%8===3?third:7);
            tone(reply,next+step*.42,.027,step*2.1,'triangle');
            if(bar>=4)tone(reply+12,next+step*.78,.016,step*2.4,'sine');
          }
        }
        if(beat%4===0)tone(bass,next,.051,step*3.75,'triangle');
        if(score>0 && beat%4===2)tone(bass+7,next,.044,step*2.5,'sine');
        if(score>=200 && beat%2===1)tone(bass+12,next,.036,step*1.6,'triangle');
        if(pitch&&score>=100&&beat%4===0)tone(pitch+12,next+step*.46,.014,step*2,'sine');
        next+=step;
        beat++;
      }
    },
    signal(notes:readonly number[]) {
      if(!ctx || !enabled)return;
      const start=ctx.currentTime, step=30/game.bpm;
      notes.forEach((key,i)=>horn(key,start+step*i,step));
    },
    whaleSong(pitch:number) {
      if(!ctx||!enabled)return;
      const start=ctx.currentTime;
      const base=440*2**((pitch-69-24)/12);
      // A low sliding call under the signal note. The delayed answer travels
      // in the opposite direction, as if heard through the hull.
      for(const [multiple,offset,level,side] of [[1,0,.116,-.5],[2,.03,.055,-.3],[3.01,.28,.023,.63]]){
        const voice=ctx.createOscillator(),gain=ctx.createGain(),position=ctx.createStereoPanner();
        const t=start+offset,hz=base*multiple;
        voice.frequency.setValueAtTime(hz*.82,t);
        voice.frequency.exponentialRampToValueAtTime(hz*1.18,t+.27);
        voice.frequency.exponentialRampToValueAtTime(hz,t+.65);
        voice.frequency.exponentialRampToValueAtTime(hz*.75,t+1.45);
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(level,t+.18);
        gain.gain.exponentialRampToValueAtTime(.0001,t+1.52);
        position.pan.setValueAtTime(side,t);
        position.pan.linearRampToValueAtTime(-side,t+1.43);
        voice.connect(gain).connect(position).connect(ctx.destination);
        track(voice);
        voice.start(t);
        voice.stop(t+1.55);
      }
      tone(pitch,start+.09,.065,.8,'sine');
      tone(pitch+7,start+.24,.057,.79,'sine');
    },
    voyageSong(notes:readonly number[],beat:number) {
      if(!ctx || !enabled)return;
      quietSea();
      const start=ctx.currentTime;
      // A soft answering bass keeps time through the unlit marks. Each
      // lighthouse replies on arrival, then the last port gives a double call.
      [45,49,50,52,45].forEach((bass,i)=>{
        const t=start+beat*i;
        tone(bass,t,.073,beat*1.7,'sine');
        tone(bass+7,t+beat*.5,.037,beat*.8,'triangle');
      });
      [1,2,3,3.5,4].forEach((at,i)=>{
        const t=start+beat*at;
        horn(notes[i],t,beat*.5);
        if(notes[i])tone(notes[i]+12,t+.013,.026,beat*1.2,'sine');
      });
    },
    chime(...notes:number[]) {
      if(!ctx || !enabled)return;
      const start=ctx.currentTime;
      notes.forEach((n,i)=>{
        const t=start+.075*i;
        tone(n,t,.095,.35,'sine');
        if(coast)tone(n+12,t+.014,.034,.23,'sine');
        if(mallet)tone(n,t,.035,.105,'sine',2.74);
      });
    },
    dispose() {
      stopSong();
      atSea.clear();
      if(ctx)void ctx.close();
      ctx=undefined;
      sea=undefined;
      beat=next=0;
    }
  };
}
