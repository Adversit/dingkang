// The game, replay and exported score share the same three bells and tempo.
export const pitches=[69,74,78];
export const answers=[54,57,62];
export const noteMs=305;

export const beat=noteMs/1000;
export const pulses=hits=>6-Math.min(2,Math.floor(hits/4));
export const sampleRate=24000;

function checkPhrase(phrase) {
  if(phrase.length!==12 || ![...phrase].every(n=>Number.isInteger(n)&&n>=0&&n<pitches.length)) {
    throw Error('需要十二个有效的风铃音符');
  }
}

export function bellScore(phrase) {
  checkPhrase(phrase);
  // SMF format 0. At 96 ticks per quarter, each chime lasts 44 ticks with
  // four ticks between strikes. General MIDI program 10 is the glockenspiel.
  const tempo=noteMs*2000;
  const track=[
    0,0xff,0x51,3,tempo>>16,(tempo>>8)&255,tempo&255,
    0,0xc0,10,
  ];
  for(const [i,note] of phrase.entries()) {
    const key=pitches[note];
    track.push(i?4:0,0x90,key,i%4===0?106:85,44,0x80,key,0);
  }
  track.push(4,0xff,0x2f,0);
  return Uint8Array.from([
    0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,
    0x4d,0x54,0x72,0x6b,0,0,0,track.length,
    ...track,
  ]);
}

// Brass partials with a small, slowly beating second mode. The struck shell
// decays sooner at high frequencies. The lower string answers a timed hit.
function voice(key, length, fall, ratios) {
  const samples=new Float32Array(Math.round(length*sampleRate));
  const omega=2*Math.PI*440*2**((key-69)/12);
  for(let i=0;i<samples.length;i++) {
    const t=i/sampleRate;
    const a=Math.min(1,t*260,(length-t)*18)*Math.exp(-fall*t);
    for(const [ratio,weight,damping] of ratios) {
      samples[i]+=weight*a*Math.exp(-damping*t)*Math.sin(ratio*omega*t);
    }
  }
  return samples;
}

const bellHarmonics=[[1,.275,0],[2.006,.09,1],[2.976,.049,3],[4.225,.026,14],[6.06,.022,29]];
const strings=[[1,.18,0],[2,.054,1],[3,.029,4]];
const bells=[], bass=[], echoes=[];

// Three counter-melodies in D. The last three turns of the puzzle each
// choose one bar, answering the original player's chimes on the offbeat.
const replies=[[50,57,62,57],[57,62,66,69],[69,66,57,62]];
const plucks=[];
export function performanceAudio(phrase,accents,reply) {
  checkPhrase(phrase);
  if(accents.length!==12 || ![...accents].every(value=>typeof value==='boolean')) {
    throw Error('需要十二个合拍标记');
  }
  if(reply&&(reply.length!==3||!reply.every(n=>Number.isInteger(n)&&n>=0&&n<3))) {
    throw Error('每小节需要一个有效的对奏声部');
  }
  const stride=noteMs*sampleRate/1000;
  const tail=1.65;
  const samples=new Float32Array(11*stride+Math.round(tail*sampleRate));
  const mix=(voice,start,level)=>{
    for(let i=0;i<voice.length;i++)samples[start+i]+=voice[i]*level;
  };
  for(const [i,id] of phrase.entries()) {
    const start=stride*i;
    const lead=bells[id]??=voice(pitches[id],tail,3.9,bellHarmonics);
    mix(lead,start,i%4===0?1:.84);
    if(i%4===0) {
      const key=[38,33,38][i/4];
      mix(bass[key]??=voice(key,1.35,2.6,strings),start,.8);
    }
    if(accents[i]) {
      const key=answers[id];
      mix(echoes[id]??=voice(key,1.4,3.1,strings),start+stride/2,.85);
    }
  }
  if(reply) {
    for(let i=0;i<samples.length;i++)samples[i]*=.78;
    for(let i=0;i<12;i++) {
      const key=replies[reply[Math.floor(i/4)]][i%4];
      const pluck=plucks[key]??=voice(key,1.1,4.2,strings);
      mix(pluck,(i+.5)*stride,i%4===0?1.15:.95);
    }
  }
  return samples;
}

export function bellWave(samples) {
  const length=samples.length*2;
  const data=new DataView(new ArrayBuffer(44+length));
  data.setUint32(0,0x52494646);  // RIFF
  data.setUint32(4,36+length,true);
  data.setUint32(8,0x57415645);  // WAVE
  data.setUint32(12,0x666d7420); // fmt
  data.setUint32(16,16,true);
  data.setUint16(20,1,true);
  data.setUint16(22,1,true);
  data.setUint32(24,sampleRate,true);
  data.setUint32(28,sampleRate*2,true);
  data.setUint16(32,2,true);
  data.setUint16(34,16,true);
  data.setUint32(36,0x64617461); // data
  data.setUint32(40,length,true);
  for(let i=0;i<samples.length;i++)data.setInt16(44+i*2,Math.round(samples[i]*32767),true);
  return new Uint8Array(data.buffer);
}
