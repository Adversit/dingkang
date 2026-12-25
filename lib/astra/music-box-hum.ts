// Input is mono, 16 kHz. Each point represents a ten millisecond hop.
// Decimate once before the lag search, retaining over eight samples per period at 920 Hz.
export const sampleRate = 16000;
const hop = 80;
const width = 224;
const lastLag = 112;
const windowLength = width + lastLag + 1;
const minFrames = 6;

type Tone = {start:number; end:number; pitch:number};
export type Reading = Tone & {key:number; adjusted:boolean};
export type Phrase = {
  slots:(Reading | null)[]; contour:(number | null)[]; octave:number;
  captures:number; tempo:number; clippedTempo:boolean;
};

function median(a:number[]) {
  const sorted = [...a].sort((x,y)=>x-y);
  const h = Math.floor(sorted.length/2);
  return (sorted[h]+sorted[sorted.length-1-h])/2;
}

function midi(hz:number) {
  return 69+12*Math.log2(hz/440);
}

// Cumulative mean normalized difference. Aperiodic windows have no acceptable trough.
function estimate(samples:Float32Array, pos:number, curve:Float64Array) {
  let sum=0;
  for(let lag=1;lag<=lastLag+1;lag++) {
    let difference=0;
    for(let i=pos;i<pos+width;i++) {
      const delta=samples[i]-samples[i+lag];
      difference+=delta*delta;
    }
    sum+=difference;
    curve[lag]=sum ? difference*lag/sum : 1;
    const k=lag-1;
    if(k<2 || curve[k]>.16 || curve[k-1]<curve[k] || curve[k]>curve[lag]) continue;
    const denominator=curve[k-1]+curve[lag]-2*curve[k];
    const refined=k+(denominator ? .5*(curve[k-1]-curve[lag])/denominator : 0);
    const hz=sampleRate/2/refined;
    return hz>=72 && hz<=950 ? midi(hz) : null;
  }
  return null;
}

function pitches(pcm:Float32Array) {
  const audio = new Float32Array(Math.floor(pcm.length/2));
  for(let i=0;i<audio.length;i++)audio[i]=(pcm[2*i]+pcm[2*i+1])*.5;
  const strength:number[]=[];
  for(let i=0;i<=audio.length-windowLength;i+=hop) {
    let sum=0;
    for(let j=i;j<i+width;j++)sum+=audio[j]**2;
    strength.push(Math.sqrt(sum/width));
  }
  const floor=Math.max(.0025,Math.max(...strength)*.045);
  const curve=new Float64Array(lastLag+2);
  return strength.map((level,i)=>level>=floor ? estimate(audio,i*hop,curve) : null);
}

// Keep note boundaries in sound time rather than cutting a slow first half or
// stretching the final syllable to fit a metronome. Brief pitch dips can rejoin.
function segments(points:(number|null)[]) {
  const tones:Tone[]=[];
  let start=0, end=0;
  const group:number[]=[];
  function finish() {
    if(group.length>=minFrames) {
      const pitch=median(group);
      const previous=tones.at(-1);
      if(previous && start-previous.end<5 && Math.abs(pitch-previous.pitch)<.7){
        previous.end=end;
      }else tones.push({start,end,pitch});
    }
    group.length=0;
  }
  points.forEach((pitch,i)=>{
    if(pitch===null)return;
    if(group.length && (i-end>=4 || Math.abs(median(group.slice(-12))-pitch)>1.05))finish();
    if(!group.length)start=i;
    end=i+1;
    group.push(pitch);
  });
  finish();
  return tones;
}

function place(tones:Tone[]) {
  // Preserve the endpoints. Discard the shortest interior ornaments first.
  const chosen=tones.slice();
  while(chosen.length>8) {
    let shortest=1;
    for(let i=2;i<chosen.length-1;i++)
      if(chosen[i].end-chosen[i].start<chosen[shortest].end-chosen[shortest].start)shortest=i;
    chosen.splice(shortest,1);
  }
  const gaps=chosen.slice(1).map((t,i)=>t.start-chosen[i].start);
  const pulse=gaps.length?median(gaps):chosen[0].end-chosen[0].start;
  // A wide silent gap is a missing onset. Never invent an eighth note.
  const intervals=gaps.map(()=>1);
  for(let n=chosen.length;n<8;n++){
    const ratios=gaps.map((g,i)=>g/intervals[i]);
    const gap=ratios.indexOf(Math.max(...ratios));
    if(gap<0 || ratios[gap]<pulse*1.55)break;
    intervals[gap]++;
  }
  let index=0;
  const spots=chosen.map((tone,i)=>{
    if(i)index+=intervals[i-1];
    return {index,tone};
  });
  const period=index ? (chosen.at(-1)!.start-chosen[0].start)/index : pulse;
  return {spots,bpm:Math.round(6000/period)};
}

export function transcribe(pcm:Float32Array, frequencies:number[]):Phrase {
  if(pcm.length<sampleRate || pcm.length>sampleRate*12)
    throw Error('请选 1 至 12 秒的短录音。');
  const contour=pitches(pcm);
  const tones=segments(contour);
  if(!tones.length || tones.reduce((n,t)=>n+t.end-t.start,0)<25)
    throw Error('没听清稳定的音高。请靠近一点，单独哼唱，或换一段录音。');
  const {spots,bpm}=place(tones);
  const keys=frequencies.map(midi);
  const closest=(pitch:number)=>{
    const distances=keys.map(k=>Math.abs(k-pitch));
    return distances.indexOf(Math.min(...distances));
  };
  let octave=0, best=Infinity;
  for(const shift of [0,1,-1,2,-2,3]){
    let loss=0;
    for(const {tone} of spots){
      const note=tone.pitch+shift*12;
      loss+=(keys[closest(note)]-note)**2;
    }
    if(loss<best-.01){best=loss;octave=shift;}
  }
  const slots:(Reading|null)[]=Array(8).fill(null);
  for(const {index,tone} of spots){
    const pitch=tone.pitch+octave*12;
    const key=closest(pitch);
    slots[index]={...tone,key,adjusted:Math.abs(pitch-keys[key])>.55};
  }
  const tempo=Math.max(60,Math.min(144,bpm));
  return {slots,contour,octave,captures:tones.length,tempo,clippedTempo:bpm!==tempo};
}

// An explicit synthetic tryout, with a lower register, uneven pulse and vibrato.
// The input follows the same path as a decoded recording.
export function samplePhrase(){
  const pcm=new Float32Array(sampleRate*5);
  let offset=Math.round(sampleRate*.14);
  const lengths=[.55,.58,.47,.82,.62,.59,.69,.31];
  const accents=[.96,.68,.82,1,.74,.63,.85,.57];
  [130.81,164.81,196,246.94,220,196,146.83,130.81].forEach((hz,i)=>{
    let angle=0;
    const count=Math.floor((lengths[i]-.08)*sampleRate);
    for(let j=0;j<count;j++){
      const seconds=j/sampleRate;
      angle+=Math.PI*2*hz*(1+.014*Math.sin(28*seconds))/sampleRate;
      const swell=.4+.6*Math.sin(Math.PI*(j/count)**.65)**2;
      const envelope=accents[i]*swell*Math.min(1,j/350,(count-j)/800);
      pcm[offset+j]=(.26*Math.sin(angle)+.11*Math.sin(2*angle)+.039*Math.sin(3*angle))*envelope;
    }
    offset+=Math.round(lengths[i]*sampleRate);
  });
  return pcm;
}
