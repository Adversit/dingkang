import type {ShortDefinition} from './types';

export function soundtrack(game:ShortDefinition, unavailable:()=>void) {
  let ctx:AudioContext|undefined, next=0, beat=0, enabled=true;
  function tone(note:number, time:number, volume:number, duration:number, type:OscillatorType) {
    if (!ctx || !note) return;
    const source=ctx.createOscillator(), gain=ctx.createGain();
    source.type=type;
    source.frequency.value=440*2**((note-69)/12);
    gain.gain.setValueAtTime(0,time);
    gain.gain.linearRampToValueAtTime(volume,time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(gain).connect(ctx.destination);
    source.start(time);
    source.stop(time+duration+.01);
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
    pause() {if(ctx?.state==='running')void ctx.suspend();},
    setEnabled(value:boolean) {
      enabled=value;
      if(!value)this.pause();
    },
    tick() {
      if(!ctx || !enabled || ctx.state!=='running')return;
      const step=30/game.bpm;
      next=Math.max(next,ctx.currentTime);
      while(next<ctx.currentTime+.1) {
        const i=beat%game.melody.length;
        tone(game.melody[i],next,.04,.46,'sine');
        if(beat%4===0)tone((game.melody[i]||72)-24,next,.045,.75,'triangle');
        next+=step;
        beat++;
      }
    },
    chime(...notes:number[]) {
      if(!ctx || !enabled)return;
      const start=ctx.currentTime;
      notes.forEach((n,i)=>tone(n,start+.075*i,.095,.35,'sine'));
    },
    dispose() {
      if(ctx)void ctx.close();
      ctx=undefined;
      beat=next=0;
    }
  };
}
