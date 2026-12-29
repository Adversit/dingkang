// Original 8-bar themes, MIDI pitches. Schedule against the audio clock, never paint time.
const themes = {
  whale: {
    rate: .72,
    roots:[38,35,31,33,35,30,31,33],
    notes:[69,73,74,78,76,0,74,69, 66,0,62,66,69,0,0,62, 67,69,71,0,74,71,67,66, 64,0,69,73,71,0,69,0,
           71,74,78,81,83,0,81,78, 76,74,73,69,66,0,0,57, 59,62,67,0,69,71,74,78, 76,0,73,71,69,0,0,0],
  },
  snow: {
    rate: .84,
    roots:[33,36,29,31,33,28,29,31],
    notes:[76,0,79,0,81,0,88,0, 84,0,0,83,79,0,0,0, 81,72,76,0,77,0,74,72, 71,0,67,0,62,0,0,0,
           64,69,71,72,76,0,79,0, 76,0,0,72,71,0,67,0, 65,72,77,0,76,74,72,0, 67,0,74,0,76,0,0,0],
  },
  scale: {
    rate: .65,
    roots:[38,31,36,33,38,31,33,38],
    notes:[62,64,67,69,67,0,62,0, 55,59,62,64,67,0,0,0, 72,0,69,67,64,62,60,0, 57,60,62,0,64,0,0,0,
           69,72,74,79,76,0,74,0, 67,0,71,0,69,67,64,62, 60,62,64,67,69,0,64,0, 62,0,57,0,62,0,0,0],
  },
};

function voice(context,dest,time,midi,length,gain,soft=false) {
  const level=context.createGain();
  const wave=context.createOscillator();
  wave.type=soft?'sine':'triangle';
  wave.frequency.value=440*Math.pow(2,(midi-69)/12);
  level.gain.setValueAtTime(.0001,time);
  level.gain.exponentialRampToValueAtTime(gain,time+(soft ? .16 : .022));
  level.gain.exponentialRampToValueAtTime(.0001,time+length);
  wave.connect(level).connect(dest);
  wave.start(time);
  wave.stop(time+length+.02);
}

export function soundBar(context,dest,id,bar,start) {
  const {rate,roots,notes}=themes[id];
  const n=bar%8;
  const root=roots[n];
  voice(context,dest,start,root,rate*5,.093,true);
  voice(context,dest,start+.03,root+7,rate*3,.046,true);
  for (let i=0;i<8;i++) {
    const when=start+i*rate/2;
    const pitch=notes[n*8+i];
    if(i===1 || i===5) voice(context,dest,when,root+19,rate*2,.018,true);
    if(!pitch) continue;
    const volume=i%2===0 ? .052 : .033;
    voice(context,dest,when,pitch,rate*2.9,volume);
    voice(context,dest,when+.017,pitch+12,rate*.75,volume*.24);
    if(i%2===0) voice(context,dest,when+.75*rate,pitch,2*rate,.019,true);
  }
  return rate*4;
}

export function musicPlayer() {
  let context,transport,bus,bar=0,start=0,id,playing=false;
  const pause=()=>{
    clearInterval(transport);
    if (context?.state==='running') void context.suspend();
  };
  const schedule=()=>{
    if (!playing || document.hidden || context.state!=='running') return;
    if(start<context.currentTime) start=context.currentTime+.06;
    while(start<context.currentTime+.48) {
      start+=soundBar(context,bus,id,bar++,start);
    }
  };
  const play=async book=>{
    if(!context) context=new AudioContext();
    if(id!==book){
      if(bus) bus.gain.setTargetAtTime(.0001,context.currentTime,.048);
      bus=context.createGain();
      bus.connect(context.destination);
      id=book;
      bar=0;
      start=context.currentTime+.07;
    }
    playing=true;
    if (document.hidden) return;
    await context.resume();
    if (!playing || document.hidden) { pause(); return; }
    schedule();
    clearInterval(transport);
    transport=setInterval(schedule,180);
  };
  return {
    play,
    stop(){ playing=false; pause(); },
    pause,
    chime(){
      if (playing && context?.state==='running') {
        const base=themes[id].notes[8*(Math.max(0,bar-1)%8)];
        voice(context,bus,context.currentTime+.01,base+12,1.6,.03,true);
        voice(context,bus,context.currentTime+.19,base+19,1.3,.018,true);
      }
    },
  };
}
