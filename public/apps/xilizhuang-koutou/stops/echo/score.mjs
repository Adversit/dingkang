// Intervals in semitones, beat lengths in eighth-note pulses. The final note rings into the reply.
export const names = ['山', '林', '溪', '月']
export const songs = [
  {title:'晨渡', base:62, tones:[0,4,7,12], pulse:290,
    phrases:[[[0,2],[1,2],[2,4]], [[3,3],[2,2],[1,2],[2,3]], [[0,2],[1,2],[3,3],[2,2],[0,4]]]},
  {title:'松雨', base:57, tones:[0,5,7,10], pulse:235,
    phrases:[[[2,3],[0,2],[1,4]], [[1,2],[1,2],[3,3],[2,3]], [[3,3],[2,2],[0,2],[1,3],[0,4]]]},
  {title:'归灯', base:60, tones:[0,3,7,12], pulse:330,
    phrases:[[[3,2],[2,3],[0,3]], [[1,3],[2,2],[0,2],[3,3]], [[2,2],[3,2],[2,2],[1,3],[0,4]]]},
]

export function createGame(song, duo, memory) {
  const lines=song.phrases.map(row=>{
    let at=0
    return row.map(([key,length],index)=>{
      const pair=duo && index===row.length-1
      const beat={at, duration:length*song.pulse, keys:pair ? [key,[2,3,0,0][key]].sort() : [key]}
      at+=beat.duration
      return beat
    })
  })
  return {song, duo, memory, lines, phase:'listen', row:0, bank:0, rhythm:0, pairs:0, ...newLine()}
}

function newLine() {
  return {index:0, first:null, errors:0, previous:null, hitTime:null, accents:0, together:false}
}

export function pending(g) {
  const beat=g.lines[g.row][g.index]
  return beat ? beat.keys.filter(k=>k!==g.first) : []
}

export function points(g) {
  const notes=g.index*(g.memory?125:100)
  return g.bank+Math.max(0, notes+g.accents*20+(g.together?25:0)-g.errors*20)
}

export function respond(g) {
  if(g.phase==='listen') g.phase='answer'
}

export function replay(g) {
  if(g.phase!=='answer') return
  g.phase='listen'
  g.previous=null
  g.hitTime=null
}

export function retry(g) {
  if(g.phase==='miss') Object.assign(g,newLine(),{phase:'listen'})
}

export function advance(g) {
  if(g.phase!=='bridge') return
  g.bank=points(g)
  g.rhythm+=g.accents
  if(g.together)g.pairs++
  Object.assign(g,newLine(),{row:g.row+1,phase:'listen'})
}

// Timing is relative to the player's last beat. Neither the first note nor a long rest can lose a phrase.
export function strike(g,key,now) {
  if(g.phase!=='answer'||key===g.first) return null
  const line=g.lines[g.row], beat=line[g.index]
  if(!beat.keys.includes(key)) {
    g.previous=null
    g.hitTime=null
    g.errors++
    if(g.errors===3)g.phase='miss'
    return 'wrong'
  }
  if(beat.keys.length===2 && g.first===null){
    g.first=key
    g.hitTime=now
    return 'half'
  }
  const when=g.hitTime??now
  const gap=g.index ? line[g.index-1].duration : 0
  const inTime=g.previous!==null && Math.abs(when-g.previous-gap)<=Math.max(130,gap*.26)
  if(inTime)g.accents++
  g.together=g.hitTime!==null && now-g.hitTime<=180
  g.previous=when
  g.first=g.hitTime=null
  g.index++
  if(g.index===line.length)g.phase=g.row===g.lines.length-1?'won':'bridge'
  return g.together?'together':inTime?'timed':'ok'
}
