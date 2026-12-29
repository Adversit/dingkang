// Original pentatonic arrangements for the four locations. Frequencies are MIDI pitches.
const melodies = {
  village:[[74,0,69,71,74,0,76,0],[78,0,76,74,71,0,69,0],[66,69,71,0,69,0,66,0],[64,66,64,0,62,0,0,0]],
  orchard:[[69,71,74,0,78,0,76,74],[71,0,74,71,69,0,66,0],[64,0,66,69,71,69,74,0],[76,74,71,0,69,0,0,0]],
  market:[[74,76,78,0,81,78,76,74],[78,76,74,71,69,0,69,71],[74,74,76,78,81,0,78,76],[74,71,69,71,74,0,0,0]],
  lake:[[78,0,0,81,0,78,76,0],[74,0,71,0,69,0,0,0],[66,0,0,69,71,0,74,0],[71,69,66,0,62,0,0,0]],
};
const bass=[50,47,43,45,47,45,43,50];
const tempo={village:82,orchard:102,market:112,lake:66};

export function fairMusic() {
  let ctx,output,delay,noise,bed,loop,step=0,next=0,muted=true,asleep=false;
  let place='village',dusk=false,listen=false;

  function prepare() {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)throw Error('浏览器暂不支持发声，可以继续静音游玩。');
    ctx=new Audio();
    output=ctx.createGain();
    output.gain.value=.48;
    const compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-18;
    compressor.ratio.value=5;
    output.connect(compressor).connect(ctx.destination);
    delay=ctx.createDelay(1);
    delay.delayTime.value=.268;
    const feedback=ctx.createGain();
    feedback.gain.value=.18;
    delay.connect(feedback).connect(delay);
    feedback.connect(output);
    noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
    const channel=noise.getChannelData(0);
    let low=0;
    for(let i=0;i<channel.length;i++)channel[i]=low=.967*low+.08*(Math.random()-.5);
    const breeze=ctx.createBufferSource();
    const filter=ctx.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=1200;
    breeze.buffer=noise;breeze.loop=true;
    bed=ctx.createGain();bed.gain.value=.24;
    breeze.connect(filter).connect(bed).connect(output);
    breeze.start();
  }

  function pluck(pitch,at,duration,gain,soft=false) {
    const hz=440*2**((pitch-69)/12);
    for(const [multiple,weight] of [[1,1],[2.002,.24],[3.01,.093]]) {
      const wave=ctx.createOscillator();
      wave.frequency.setValueAtTime(hz*multiple*(soft?1.002:1.007),at);
      wave.frequency.exponentialRampToValueAtTime(hz*multiple,at+.066);
      const envelope=ctx.createGain();
      const attack=soft?.095:.008;
      envelope.gain.setValueAtTime(.0001,at);
      envelope.gain.exponentialRampToValueAtTime(gain*weight,at+attack);
      envelope.gain.exponentialRampToValueAtTime(.0001,at+duration/(multiple===1?1:1.35));
      wave.connect(envelope);envelope.connect(output);envelope.connect(delay);
      wave.start(at);wave.stop(at+duration+.02);
    }
  }
  function tap(gain,frequency=1500) {
    const s=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),g=ctx.createGain();
    const now=ctx.currentTime;
    s.buffer=noise;tone.type='bandpass';tone.frequency.value=frequency;
    g.gain.setValueAtTime(gain,now);
    g.gain.exponentialRampToValueAtTime(.0001,now+.135);
    s.connect(tone).connect(g).connect(output);
    s.start(now,Math.random());s.stop(now+.15);
  }
  function schedule() {
    if(!ctx||ctx.state!=='running'||muted||asleep||document.hidden)return;
    if(next<ctx.currentTime)next=ctx.currentTime+.025;
    while(next<ctx.currentTime+.22) {
      const i=step%8,bar=Math.floor(step/8)%8;
      const speed=30/(tempo[place]*(dusk?.83:1));
      if(!listen) {
        const pitch=melodies[place][bar%4][i];
        if(pitch)pluck(pitch-(dusk?12:0),next,speed*4,.115,dusk||place==='lake');
        if(i===0)pluck(bass[bar],next,speed*7,.099,true);
        if(i===4)pluck(bass[bar]+7,next,speed*3,.06,true);
        if(bar>=4 && i%2===1)pluck(bass[bar]+(i===3?19:12),next,speed*2,.045);
      }
      next+=speed;step=(step+1)%64;
    }
  }

  async function sync() {
    clearInterval(loop);
    if(muted||asleep||document.hidden) {
      if(ctx)await ctx.suspend();
      return;
    }
    if(!ctx)prepare();
    await ctx.resume();
    if(muted||asleep||document.hidden)return;
    clearInterval(loop);schedule();loop=setInterval(schedule,95);
  }
  return {
    get enabled(){return !!ctx && !muted;},
    async enable(value) {
      muted=!value;
      try{await sync();}catch(error){muted=true;throw error;}
    },
    async pause(value){asleep=value;await sync();},
    location(id,night,playing) {
      if(place!==id)step=0;
      place=id;dusk=night;listen=playing;
      if(bed)bed.gain.setTargetAtTime((place==='lake'?.46:.17)*(playing?.5:1),ctx.currentTime,.4);
    },
    effect(event,note) {
      if(!ctx||muted||asleep||document.hidden||ctx.state!=='running')return;
      const now=ctx.currentTime;
      if(event==='step')return tap(.22,490);
      if(event==='land')return tap(.74,310);
      if(event==='hoof')return tap(1.16,810);
      if(event==='wood'){
        tap(.67,1160);
        pluck(note,now,.63,.37);
        return;
      }
      if(event==='bell'){
        pluck(83,now,.87,.136);
        pluck(90,now+.072,.71,.077);
        return;
      }
      if(event==='flute')return pluck(note,now,.96,.26,true);
      if(event==='stamp')tap(1.9,820);
      if(event==='fabric')tap(1.4,2400);
      const tune=({
        hop:[64,71],reply:[note],stamp:[62,69,74,78,81],fruit:[note, note+7],
        greet:[71,74],glide:[76,81],miss:[59,57],fabric:[74,78],change:[69,74],
      })[event];
      if(tune)tune.forEach((pitch,i)=>pluck(pitch,now+i*.096,.78,event==='reply'?.29:.195));
    },
  };
}
