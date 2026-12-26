// Four five-note phrases. Each flight keeps its actual blue & red lanes, plus a two-bit hit mask.
export const demoSong=[
  [-1,0,3],[0,-1,3],[1,0,3],[0,1,1],[1,0,3],
  [1,-1,3],[0,0,3],[-1,1,2],[0,0,3],[-1,-1,3],
  [0,0,3],[1,1,3],[1,0,3],[0,-1,3],[1,1,3],
  [1,1,3],[0,0,3],[-1,1,3],[0,0,3],[-1,-1,3],
];
export const rate=48000;
const step=18000;
const roots=[50,47,43,50];
const blues=[[66,69,71],[62,66,69],[67,71,74],[62,64,69]];
const reds=[[57,62,66],[54,59,62],[55,59,62],[50,57,62]];
export const beatAt=t=>t>=0&&t<8?Math.min(19,Math.floor(t*rate/step)):-1;

export function changePitch(song,i,voice){
  const next=song.slice(),note=song[i].slice();
  note[voice]=note[voice]===1?-1:note[voice]+1;
  next[i]=note;
  return next;
}

const tones=new Map();
const wave=2*Math.PI/rate;

function string(pitch,voice){
  const key=pitch*3+voice;
  if(tones.has(key))return tones.get(key);
  const samples=new Float32Array(voice===2?rate*2:rate*1.25);
  const speed=wave*440*2**((pitch-69)/12);
  const decay=[3.7,4.8,1.9][voice];
  const harmonics=[[1,.24,.12,.035],[1,.37,.09,.04],[1,.46,.16,.03]][voice];
  for(let h=0;h<4;h++){
    const w=speed*(h+1)*(1+.00045*h*h);
    const fall=Math.exp(-(decay+h*3)/rate);
    let amp=harmonics[h];
    for(let i=0;i<samples.length;i++){
      samples[i]+=Math.sin(w*i)*amp;
      amp*=fall;
    }
  }
  // A short attack avoids clicks. Let the lower resonator swell between the two kites.
  const attack=voice===2?1350:165;
  for(let i=0;i<samples.length;i++)samples[i]*=Math.min(1,i/attack,(samples.length-i)/3100);
  tones.set(key,samples);
  return samples;
}

export function pluck(index,voice,lane){
  const phrase=Math.floor(index/5);
  return string((voice?reds:blues)[phrase][lane+1],voice);
}

export function renderSong(song){
  if(song.length!==20)throw RangeError('请先完成这趟飞行。');
  const pcm=new Float32Array(8*rate);
  function mix(at,signal,level){
    const end=Math.min(signal.length,pcm.length-at);
    for(let i=0;i<end;i++)pcm[at+i]+=signal[i]*level;
  }
  for(let n=0;n<20;n++){
    const [blue,red,hits]=song[n],pos=n*step,j=n%5;
    const root=roots[Math.floor(n/5)];
    mix(pos,pluck(n,0,blue),(hits&1) ? .4 : .19);
    mix(pos+(j%2?2840:0),pluck(n,1,red),(hits&2) ? .25 : .13);
    if(j===0||j===3){
      mix(pos,string(root-(j===3?5:0),2),.29);
      mix(pos+4100,string(root+7,2),.104);
      for(let i=0;i<9200;i++){
        const t=i/rate;
        pcm[pos+i]+=.21*Math.sin(2*Math.PI*(67*t-1.4*Math.exp(-27*t)))*Math.exp(-29*t)*Math.min(1,i/170);
      }
    }
    if(j===4&&hits===3){
      mix(pos+2300,string(root+24,0),.16);
      mix(pos+6000,string(root+31,0),.12);
    }
  }
  // Two quiet reflections, at unequal delays, keep single notes articulate.
  let peak=0;
  for(let i=0;i<pcm.length;i++){
    if(i>12720)pcm[i]+=pcm[i-12720]*.105;
    if(i>19488)pcm[i]+=pcm[i-19488]*.065;
    pcm[i]*=Math.min(1,(pcm.length-1-i)/(rate*.51));
    peak=Math.max(peak,Math.abs(pcm[i]));
  }
  const gain=.91/peak;
  for(let i=0;i<pcm.length;i++)pcm[i]*=gain;
  return pcm;
}

export function saveWave(pcm){
  const size=pcm.length*2;
  const buffer=new ArrayBuffer(44+size);
  const view=new DataView(buffer);
  const word=(p,x)=>view.setUint16(p,x,true);
  const dword=(p,x)=>view.setUint32(p,x,true);
  const tag=(p,s)=>new Uint8Array(buffer,p,4).set(new TextEncoder().encode(s));
  tag(0,'RIFF');dword(4,size+36);tag(8,'WAVE');tag(12,'fmt ');dword(16,16);
  word(20,1);word(22,1);dword(24,rate);dword(28,rate*2);word(32,2);word(34,16);
  tag(36,'data');dword(40,size);
  for(let i=0;i<pcm.length;i++)view.setInt16(44+i*2,Math.round(pcm[i]*32767),true);
  return buffer;
}
