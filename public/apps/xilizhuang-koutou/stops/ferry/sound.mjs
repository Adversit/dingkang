// A plucked pentatonic line, with one phrase per paddle stroke.
const tune=[62,66,69,71,69,66,64,62]
export function riverSound(Context) {
  const ctx=new Context()
  const samples=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.48),ctx.sampleRate)
  const foam=samples.getChannelData(0)
  for(let i=0;i<foam.length;i++)foam[i]=Math.random()*2-1
  function pluck(key,at,duration) {
    for(const [harmonic,volume] of [[1,.14],[2.004,.047],[3.02,.017]]){
      const source=ctx.createOscillator(),gain=ctx.createGain()
      const frequency=440*2**((key-69)/12)*harmonic
      source.frequency.setValueAtTime(frequency*1.014,at)
      source.frequency.exponentialRampToValueAtTime(frequency,at+.075)
      gain.gain.setValueAtTime(0,at)
      gain.gain.linearRampToValueAtTime(volume,at+.009)
      gain.gain.exponentialRampToValueAtTime(.0001,at+duration)
      source.connect(gain).connect(ctx.destination)
      source.start(at);source.stop(at+duration)
    }
  }
  function cue(kind,n=0) {
    const at=ctx.currentTime
    const phrase={
      on:[62,69],row:[tune[n%8],tune[(n+1)%8]-12],light:[74,78,81],
      hit:[43,38],brake:[59],won:[62,66,69,76,74],lost:[57,54,50]
    }[kind]
    phrase.forEach((key,i)=>pluck(key,at+i*(kind==='row'?.34:.115),kind==='hit'?.35:1.1))
    if(kind!=='row'&&kind!=='hit')return
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    source.buffer=samples
    filter.type='bandpass'
    filter.frequency.setValueAtTime(kind==='hit'?460:1650,at)
    filter.frequency.exponentialRampToValueAtTime(190,at+.45)
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(.18,at+.06)
    gain.gain.exponentialRampToValueAtTime(.001,at+.47)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(at)
  }
  return {cue,pause:()=>ctx.suspend(),resume:()=>ctx.resume(),dispose:()=>ctx.close()}
}
