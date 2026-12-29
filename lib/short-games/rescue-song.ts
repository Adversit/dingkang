import type {RescueTurn} from './types';

const rate=24000;
const step=60/108/2;
const bells=[72,76,79,81];
const chords=[[48,55,64],[41,48,60],[45,52,60],[43,50,62]];

// Every turn sounds once, in order. The number rescued shapes the answer,
// and each closed loop adds a high bell. Playback and the WAV use this same mix.
export function islandSong(turns:readonly RescueTurn[]) {
  const end=1+turns.length*4;
  const length=Math.ceil(((end+2)*step+1.45)*rate);
  const left=new Float32Array(length);
  const right=new Float32Array(length);
  function voice(beat:number,midi:number,volume:number,pan:number,tail:number,wood=false) {
    const at=Math.round(beat*step*rate);
    const pitch=2*Math.PI*440*2**((midi-69)/12)/rate;
    const frames=Math.round(tail*rate);
    const l=volume*Math.sqrt((1-pan)/2),r=volume*Math.sqrt((1+pan)/2);
    const decay=Math.exp(-6/frames);
    let gain=1;
    for(let i=0;i<frames;i++) {
      const a=pitch*i;
      const timbre=wood?Math.sin(2.74*a)*.46*gain*gain:Math.sin(2*a)*.21;
      const sample=(Math.sin(a)+timbre)*gain*Math.min(1,i/112,(frames-i)/240);
      left[at+i]+=sample*l;
      right[at+i]+=sample*r;
      gain*=decay;
    }
  }
  voice(0,67,.25,-.3,1.1,true);
  for(const [index,{kind,total,loop,companion,flowers=0}] of turns.entries()) {
    const t=1+index*4;
    const [bass,fifth,guide]=chords[index%chords.length];
    const side=[-.53,.44,-.25,.6][kind];
    const note=bells[kind];
    voice(t,bass,.39,0,1.32);
    voice(t+1,fifth,.23,-side,.89);
    voice(t+2.5,guide,.16,side,.88);
    voice(t,note,.39+total*.006,side,1.08,true);
    voice(t+1.5,bells[(kind+total)%4],.24,-side,.65,true);
    if(total>=6)voice(t+2,note+12,.16,side,.73,true);
    if(companion) {
      const response=bells[companion.kind];
      voice(t+.75,response,.31,-side,.81,true);
      voice(t+2.75,response+12,.18,-side,.74,true);
      voice(t+3.25,bells[(kind+companion.total)%4],.16,side,.67,true);
    }
    if(loop) {
      voice(t+2.5,88,.22,-.6,.84,true);
      voice(t+3,91,.22,.6,.84,true);
      voice(t+3.5,96,.16,-.22,.84,true);
    }
    // Opening petals answer in the space just behind the lead mallet.
    for(let j=0;j<flowers;j++){
      voice(t+.42+j*.42,bells[(kind+j)%4]+12,.18,j%2?-.7:.7,.93);
    }
  }
  voice(end,48,.42,0,1.7);
  voice(end,72,.38,-.24,1.47,true);
  voice(end+.5,76,.29,.43,1.56,true);
  voice(end+1,79,.24,-.44,1.48,true);
  voice(end+2,84,.34,.14,1.4,true);
  const delay=Math.round(step*.75*rate);
  for(let i=delay;i<length;i++) {
    const fade=Math.min(1,(length-i)/960);
    left[i]=Math.tanh(left[i]+right[i-delay]*.16)*fade;
    right[i]=Math.tanh(right[i]+left[i-delay]*.16)*fade;
  }
  return {rate,left,right,leadIn:step,turnDuration:step*4};
}

export type IslandSong=ReturnType<typeof islandSong>;

export function songWav({rate,left,right}:IslandSong) {
  const bytes=new ArrayBuffer(44+left.length*4);
  const data=new DataView(bytes);
  function text(at:number,value:string) {
    for(let i=0;i<value.length;i++)data.setUint8(at+i,value.charCodeAt(i));
  }
  text(0,'RIFF');
  data.setUint32(4,bytes.byteLength-8,true);
  text(8,'WAVEfmt ');
  data.setUint32(16,16,true);
  data.setUint16(20,1,true);
  data.setUint16(22,2,true);
  data.setUint32(24,rate,true);
  data.setUint32(28,rate*4,true);
  data.setUint16(32,4,true);
  data.setUint16(34,16,true);
  text(36,'data');
  data.setUint32(40,bytes.byteLength-44,true);
  for(let i=0;i<left.length;i++) {
    data.setInt16(44+i*4,Math.round(left[i]*32767),true);
    data.setInt16(46+i*4,Math.round(right[i]*32767),true);
  }
  return new Blob([bytes],{type:'audio/wav'});
}
