import {randomStream} from '../stories/ink.mjs';
import {soundBar} from '../stories/score.mjs';

const rate=48000;
function note(ctx,bus,when,length,from,to,gain,attack=.02){
  const wave=ctx.createOscillator();
  wave.frequency.setValueAtTime(from,when);
  wave.frequency.exponentialRampToValueAtTime(to,when+length);
  const amp=ctx.createGain();
  amp.gain.setValueAtTime(.00001,when);
  amp.gain.exponentialRampToValueAtTime(gain,when+attack);
  amp.gain.exponentialRampToValueAtTime(.00001,when+length);
  wave.connect(amp).connect(bus);
  wave.start(when);wave.stop(when+length);
}

function breeze(ctx,bus,when,span,frequency,peak,seed){
  const r=randomStream(seed);
  const sound=ctx.createBuffer(1,Math.ceil(rate*span),rate);
  const data=sound.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=r()*2-1;
  const source=ctx.createBufferSource();
  source.buffer=sound;
  const filter=ctx.createBiquadFilter();
  filter.type='bandpass';filter.Q.value=1.2;
  filter.frequency.setValueAtTime(140,when);
  filter.frequency.exponentialRampToValueAtTime(frequency,when+span*.52);
  filter.frequency.exponentialRampToValueAtTime(270,when+span);
  const amp=ctx.createGain();
  amp.gain.setValueAtTime(.00001,when);
  amp.gain.linearRampToValueAtTime(peak,when+span*.48);
  amp.gain.linearRampToValueAtTime(0,when+span);
  source.connect(filter).connect(amp).connect(bus);
  source.start(when);
}

const foley={
  whale(ctx,bus,at,unit){
    for(const f of [587.33,1174.66,1762]){
      note(ctx,bus,at+.13,1.8,f,f*.997,.052);
    }
    note(ctx,bus,at+.19,3.63*unit,108,288,.078,.54);
    note(ctx,bus,at+1.35*unit,2.52*unit,225,88,.062,.49);
    for(let i=0;i<9;i++){
      const f=301+(i*137)%511;
      note(ctx,bus,at+(1+i*.24)*unit,.18,f,f*1.3,.014);
    }
  },
  snow(ctx,bus,at,unit){
    for(let i=0;i<7;i++){
      const hit=at+(i*.255+.15)*unit;
      note(ctx,bus,hit,.22,285,88,.064,.009);
      note(ctx,bus,hit+.085,.136,183,75,.05,.008);
    }
    breeze(ctx,bus,at+1.6*unit,1.37*unit,3100,.138,704);
    for(const f of [1109,1318,1661])note(ctx,bus,at+2.94*unit,1.3,f,f,.04);
  },
  scale(ctx,bus,at,unit){
    for(const [i,f] of [392,523,659].entries()){
      const hit=at+(.39+i*.74)*unit;
      for(const k of [1,2.61,3.8])note(ctx,bus,hit,.33,f*k,f*k*.95,.117/k,.006);
      note(ctx,bus,hit,.18,226,83,.091,.006);
    }
    note(ctx,bus,at+2.88*unit,1.46,1568,1557,.055);
  },
};

export async function score(template,seconds){
  if(typeof OfflineAudioContext==='undefined')throw new Error('当前浏览器无法合成配乐。请关闭配乐后导出静音片。');
  const ctx=new OfflineAudioContext(1,rate*seconds,rate);
  const bus=ctx.createGain();
  bus.gain.setValueAtTime(0,0);
  bus.gain.linearRampToValueAtTime(.98,.34);
  bus.gain.setValueAtTime(.98,seconds-1.2);
  bus.gain.linearRampToValueAtTime(0,seconds-.064);
  bus.connect(ctx.destination);
  const room=ctx.createDelay(1);
  room.delayTime.value=.294;
  const echo=ctx.createGain();
  echo.gain.value=.18;
  bus.connect(room).connect(echo).connect(bus);
  for(let bar=0,t=.053;t<seconds-1;bar++)t+=soundBar(ctx,bus,template,bar,t);
  const scale=seconds/16;
  for(const [i,beat] of [6,10].entries()){
    breeze(ctx,bus,beat*scale-.48,.94,i?1458:1930,.192,424+i);
    note(ctx,bus,beat*scale-.19,.55,201,67,.056,.19);
  }
  foley[template](ctx,bus,6*scale,scale);
  const chord={whale:[293.66,440,587.33,739.99],snow:[220,329.63,523.25,659.25],scale:[293.66,392,587.33,784]};
  chord[template].forEach((n,i)=>note(ctx,bus,13.6*scale+i*.149,2.3*scale,n,n,.064));
  const rendered=await ctx.startRendering();
  const data=rendered.getChannelData(0);
  let peak=0;
  for(const v of data)peak=Math.max(peak,Math.abs(v));
  if(!(peak>.01))throw new Error('配乐合成失败，请重试。');
  const gain=Math.min(2.2,.84/peak);
  for(let i=0;i<data.length;i++)data[i]*=gain;
  return rendered;
}
