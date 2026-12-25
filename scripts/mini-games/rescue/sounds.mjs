import game from '../../../lib/short-games/starfall-creature-isles.ts';
import { islandSong } from '../../../lib/short-games/rescue-song.ts';

const rate = 24000;

// Batch-convert the project's mallets and score into small offline mono samples.
function pcm(samples) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF'); data.writeUInt32LE(data.length - 8,4);
  data.write('WAVEfmt ',8); data.writeUInt32LE(16,16);
  data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24); data.writeUInt32LE(rate*2,28);
  data.writeUInt16LE(2,32); data.writeUInt16LE(16,34);
  data.write('data',36); data.writeUInt32LE(data.length-44,40);
  for (let i=0;i<samples.length;i++) {
    const fade = Math.min(1,i/48,(samples.length-i)/560);
    data.writeInt16LE(Math.round(Math.tanh(samples[i])*fade*32767),44+i*2);
  }
  return data;
}
function pluck(wave, note, time, level, duration) {
  const first = Math.round(time*rate), frames=Math.round(rate*duration);
  const pitch = Math.PI*2*440*2**((note-69)/12)/rate;
  for (let i=0;i<frames;i++) {
    const decay = Math.exp(-6*i/frames);
    const at = (first+i)%wave.length;
    wave[at]+=level*Math.min(1,i/96,(frames-i)/280)*decay*
      (Math.sin(i*pitch)+.4*decay*Math.sin(i*pitch*2.74));
  }
}
export function samples() {
  const sounds = new Map();
  const write = (name,data)=>sounds.set('audio/'+name+'.wav', pcm(data));
  const step = 30/game.bpm;
  const loop = new Float32Array(Math.round(game.melody.length*step*rate));
  game.melody.forEach((note,i)=>{
    const root=game.melody[0]+[0,2,-7,-5][Math.floor(i/8)%4]-24;
    if (note) pluck(loop,note,i*step,.106,step*2.8);
    if (i%4===0) pluck(loop,root,i*step,.12,step*4);
    if (i%8===3) pluck(loop,root+7,i*step,.086,step*3);
  });
  write('isles',loop);
  for (const key of [60,64,67,69,72,76,79,81,84,88,91,93,96]) {
    const wave = new Float32Array(.39*rate);
    pluck(wave,key,0,.24,.39);
    write('n'+key,wave);
  }
  function mix(turn, name) {
    const {left,right,rate:actual,leadIn,turnDuration}=islandSong(turn?[turn]:[]);
    if (actual!==rate) throw Error('请核对岛歌采样率');
    const start = Math.round(leadIn*rate);
    const frames = turn ? Math.round(turnDuration*rate) : left.length-start;
    write(name, Float32Array.from({length:frames},(_,i)=>(left[start+i]+right[start+i])*.45));
  }
  for (let kind=0;kind<4;kind++) {
    const turn={kind,total:4,loop:false};
    mix(turn,'p'+kind+'s');
    mix({...turn,total:8,loop:true},'p'+kind+'r');
    for(let friend=0;friend<4;friend++) {
      if (friend!==kind) mix({...turn,total:7,companion:{kind:friend,total:3}},'p'+kind+friend);
    }
  }
  mix(null,'end');
  return sounds;
}
