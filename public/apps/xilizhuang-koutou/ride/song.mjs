// Original six-beat melody. Two plucked strings, breath, a wooden knock and the
// click of a bicycle bell are synthesised here, with no audio upload or download.
const phrases=[
  [74,0,76,78,81,0,78,0,76,74,0,0],
  [71,74,76,78,76,0,71,0,69,66,0,0],
  [69,71,74,0,76,81,83,0,81,78,0,0],
  [76,78,76,74,0,71,69,0,74,0,0,0],
  [83,0,81,78,76,74,71,0,74,76,0,0],
  [74,78,81,83,0,86,83,0,81,78,0,0],
  [76,0,71,74,78,0,81,0,83,81,78,0],
  [76,74,71,69,0,66,69,71,74,0,0,0],
];
const bass=[50,47,43,45,47,43,45,50];

export function rideSong(){
  let ctx,mix,air,echo,compressor,next=0,tick=0,enabled=false,version=0;
  function tone(pitch,at,duration,volume,type='sine',rate=1) {
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;
    osc.frequency.value=440*rate*2**((pitch-69)/12);
    const level=gain.gain;
    level.setValueAtTime(.00001,at);
    level.exponentialRampToValueAtTime(volume,at+.012);
    level.exponentialRampToValueAtTime(.00001,at+duration);
    osc.connect(gain).connect(mix);
    osc.start(at);osc.stop(at+duration+.02);
  }

  function bell(note,at,amp){
    tone(note,at,.94,amp);
    tone(note,at,.36,amp*.33,'sine',2.744);
    tone(note,at,.22,amp*.095,'sine',4.081);
  }

  function setup(){
    const WebAudio=window.AudioContext||window.webkitAudioContext;
    if(!WebAudio)throw Error('当前浏览器没有音频功能。');
    ctx=new WebAudio();
    mix=ctx.createGain();mix.gain.value=.68;
    compressor=ctx.createDynamicsCompressor();
    compressor.threshold.value=-12;
    compressor.ratio.value=4;
    mix.connect(compressor).connect(ctx.destination);
    const space=ctx.createGain();space.gain.value=.153;
    echo=ctx.createDelay(.6);echo.delayTime.value=.334;
    mix.connect(echo).connect(space).connect(compressor);
    const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*2),ctx.sampleRate);
    const data=noise.getChannelData(0);
    let y=0;
    for(let i=0;i<data.length;i++){
      y=y*.974+(Math.random()-.5)*.059;
      data[i]=y;
    }
    const wind=ctx.createBufferSource();wind.buffer=noise;wind.loop=true;
    air=ctx.createGain();air.gain.value=0;
    wind.connect(air).connect(mix);
    wind.start();
  }

  function close(){
    version++;
    enabled=false;
    if(ctx&&ctx.state!=='closed')void ctx.close();
    ctx=null;
  }
  async function activate() {
    if(!ctx)setup();
    let timer;
    const request=++version;
    try{
      await Promise.race([ctx.resume(),new Promise((_,fail)=>{
        timer=setTimeout(()=>fail(Error('音频未响应，请再试一次。')),3000);
      })]);
      if(request!==version)return false;
      if(ctx.state!=='running')throw Error('音频暂未启动，请再试一次。');
      if(!enabled)next=ctx.currentTime+.05;
      enabled=true;
      return true;
    }catch(error) {
      if(request!==version)return false;
      close();
      throw error;
    }finally{clearTimeout(timer);}
  }
  function pause(){
    version++;
    if(ctx&&ctx.state==='running')void ctx.suspend();
  }
  function update(speed,part) {
    if(!enabled||ctx.state!=='running')return;
    const now=ctx.currentTime;
    air.gain.setTargetAtTime(Math.min(.21,speed*.007),now,.36);
    if(next<now-.1)next=now;
    while(next<now+.145) {
      const n=tick%12,bar=Math.floor(tick/12)%8;
      const pitch=phrases[bar][n];
      if(pitch){
        tone(pitch,next,1.04,.082,'triangle');
        tone(pitch+12,next,.31,.023);
        if(part>=2&&n%3===0)tone(pitch-12,next+.072,1.6,.038);
      }
      if(n%3===0) {
        const root=bass[bar];
        tone(root+[0,7,12,7][n/3],next,1.53,n===0 ? .112 : .076);
        tone(root+19,next+.077,.649,.026,'triangle');
        if(part>=1)tone(n===0?51:63,next,.083,.048,'triangle');
      }
      if(n===11&&bar%2===1&&part===3)bell(81,next,.044);
      tick++;
      next+=part===3 ? .215 : .251;
    }
  }
  function selected(id) {
    if(enabled)bell([78,83,86][id],ctx.currentTime+.017,.142);
  }
  function delivered(kind) {
    if(!enabled)return;
    const notes=kind==='loose'?[74,71]:kind==='finish'?[74,78,81,83,86]:[76,81,86];
    notes.forEach((note,i)=>bell(note,ctx.currentTime+i*.112+.01,.113));
  }
  return {activate,pause,close,update,selected,delivered};
}
