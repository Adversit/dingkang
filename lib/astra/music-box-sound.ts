import type {Phrase} from './music-box-hum';

export function wavePeaks(pcm:Float32Array, columns:number) {
  return Array.from({length:columns},(_,i)=>{
    const end=Math.floor((i+1)*pcm.length/columns);
    let peak=0;
    for(let j=Math.floor(i*pcm.length/columns);j<end;j++)peak=Math.max(peak,Math.abs(pcm[j]));
    return peak;
  });
}

export type Strike={at:number; beat:number; hz:number; after:boolean};

// Match timbre, register and pulse. Only pitch changes between the two phrases.
export function comparison(song:Phrase,notes:(number|null)[],focus:number,frequencies:number[]):Strike[]{
  if(!song.slots[focus] || notes[focus]===null)return [];
  const first=Math.min(5,Math.max(0,focus-1));
  const step=60/song.tempo;
  const beats=song.slots.slice(first,first+3).flatMap((slot,i)=>{
    const beat=first+i;
    const note=notes[beat];
    if(!slot || note===null)return [];
    const measured=440*2**((slot.pitch+12*song.octave-69)/12);
    return [{beat,at:step*i,measured,corrected:frequencies[note]}];
  });
  const start=beats[0].at;
  const second=beats.at(-1)!.at-start+step+.24;
  return [false,true].flatMap(after=>beats.map(({beat,at,measured,corrected})=>({
    beat,after,at:at-start+(after?second:0),hz:after?corrected:measured,
  })));
}
