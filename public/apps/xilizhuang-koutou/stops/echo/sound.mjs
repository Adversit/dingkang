// Original additive mallet voices. A dry attack precedes two quieter reflections from the valley walls.
const bamboo = [[1,1,1.05],[2.013,.22,.4],[3.07,.09,.22],[5.41,.09,.075]]
const bronze = [[1,1,2.3],[1.005,.29,1.5],[2.008,.19,1.1],[2.77,.09,.54],[4.15,.06,.3]]
const strings = [[1,1,3.2],[1.006,.4,2.9],[2,.24,2.2],[3,.07,1.8]]
const hz = midi=>440*Math.pow(2,(midi-69)/12)

export function makeSound(unavailable) {
  let ctx, bus
  const cache=new Map()

  function unlock() {
    try {
      if(!ctx){
        ctx=new AudioContext({latencyHint:'interactive'})
        bus=ctx.createGain()
        bus.gain.value=.78
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-14
        limiter.ratio.value=4
        bus.connect(limiter).connect(ctx.destination)
        for(const [delay,level] of [[.285,.17],[.515,.075]]){
          const echo=ctx.createDelay(),wet=ctx.createGain(),air=ctx.createBiquadFilter()
          echo.delayTime.value=delay
          wet.gain.value=level
          air.frequency.value=1750
          bus.connect(echo).connect(air).connect(wet).connect(limiter)
        }
      }
      if(ctx.state!=='running'){
        const current=ctx
        current.resume().catch(()=>{if(current===ctx)unavailable()})
      }
    } catch { unavailable() }
  }

  // One rendered waveform per pitch, even when two people hit the same beat repeatedly.
  function sample(midi,partials) {
    const id=midi+'-'+(partials===bamboo?'wood':partials===bronze?'bell':'pad')
    if(cache.has(id))return cache.get(id)
    const rate=24000
    const buffer=ctx.createBuffer(1,Math.ceil(rate*partials[0][2]),rate)
    const data=buffer.getChannelData(0)
    const attack=partials===strings?.16:partials===bronze?.007:.004
    for(const [ratio,gain,duration] of partials) {
      const size=Math.floor(duration*rate), fade=Math.exp(-6/size)
      const omega=Math.PI*2*hz(midi)*ratio/rate, step=2*Math.cos(omega)
      let prev=0, current=Math.sin(omega), amp=gain
      for(let i=0;i<size;i++){
        data[i]+=current*amp*Math.min(1,i/(rate*attack),(size-i)/300)
        const next=current*step-prev
        prev=current
        current=next
        amp*=fade
      }
    }
    cache.set(id,buffer)
    return buffer
  }

  function play(midi,voice,level,pan) {
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=sample(midi,voice)
    gain.gain.value=level
    source.connect(gain)
    if(ctx.createStereoPanner){
      const side=ctx.createStereoPanner()
      side.pan.value=pan
      gain.connect(side).connect(bus)
    } else gain.connect(bus)
    source.start()
  }

  function note(song,key,soft=false) {
    if(!ctx)return
    play(song.base+song.tones[key],key<2?bamboo:bronze,soft?.13:.29,(key-1.5)*.28)
  }

  function chord(song,ending=false) {
    if(!ctx)return
    play(song.base-12,strings,.105,-.1)
    play(song.base-5,strings,.065,.18)
    if(ending)play(song.base,strings,.08,0)
  }

  function stop() {
    if(!ctx)return
    bus.gain.value=0
    bus.disconnect()
    void ctx.close()
    ctx=null
    cache.clear()
  }

  return {unlock,note,chord,stop}
}
