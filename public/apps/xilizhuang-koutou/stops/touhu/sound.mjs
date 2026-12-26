// Eight bars in a pentatonic tuning, with paired plucks and struck brass.
export function courtMusic(){
  const audio=new AudioContext()
  const bus=audio.createGain()
  const delay=audio.createDelay(.6),send=audio.createGain()
  bus.gain.value=.72
  delay.delayTime.value=.29
  send.gain.value=.2
  bus.connect(audio.destination)
  bus.connect(delay).connect(send).connect(audio.destination)
  const tune=[76,79,81,0,79,76,74,0,69,72,74,76,74,69,67,0,
              72,76,79,0,81,84,81,0,79,76,74,69,72,0,0,0]
  const bass=[48,43,41,45,48,45,43,48]
  const hz=note=>440*2**((note-69)/12)
  let timer,beat=0,when=0
  function tone(time,freq,peak,len,end=freq,attack=.008){
    const osc=audio.createOscillator(),v=audio.createGain()
    osc.frequency.setValueAtTime(freq,time)
    osc.frequency.exponentialRampToValueAtTime(end,time+len)
    v.gain.setValueAtTime(.0001,time)
    v.gain.linearRampToValueAtTime(peak,time+attack)
    v.gain.exponentialRampToValueAtTime(.0001,time+len)
    osc.connect(v).connect(bus)
    osc.start(time);osc.stop(time+len+.02)
  }
  function pluck(at,f,level,len){
    tone(at,f,level,len,f*.996)
    tone(at,f*2.003,level*.49,len*.68)
    tone(at,f*3.01,level*.14,len*.41)
  }
  function phrase(){
    const now=audio.currentTime
    when=Math.max(when,now)
    while(when<now+.26){
      const bar=Math.floor(beat/4),voice=tune[beat]
      if(beat%4===0)pluck(when,hz(bass[bar]),.079,2.23)
      if(beat%4===2)pluck(when,hz(bass[bar]+7),.043,1.4)
      if(voice)pluck(when,hz(voice),beat%2?.026:.042,1.13)
      beat=(beat+1)%tune.length
      when+=.425
    }
  }
  function pause(){
    clearInterval(timer)
    if(audio.state!=='closed')void audio.suspend()
  }
  function play(){
    clearInterval(timer)
    void audio.resume()
    phrase()
    timer=setInterval(phrase,136)
  }
  function release(){
    const now=audio.currentTime
    tone(now,930,.045,.24,168,.04)
    tone(now,370,.08,.19,119)
  }
  function land(bowl,win){
    const now=audio.currentTime
    if(!bowl){
      tone(now,110,.14,.24,53)
      for(let i=0;i<5;i++)tone(now+.029*i,210+43*i,.046,.089,430+i*62)
      return
    }
    const f=hz([0,72,76,79][bowl.points])
    for(const [factor,peak] of [[1,.162],[2.05,.056],[3.82,.02]]){
      tone(now,f*factor,peak,1.14)
    }
    if(win)[72,76,79,84,88].forEach((n,i)=>pluck(now+.12*(i+1),hz(n),.082,1.5))
  }
  return {play,pause,release,land,dispose(){
    clearInterval(timer)
    bus.disconnect()
    void audio.close()
  }}
}
