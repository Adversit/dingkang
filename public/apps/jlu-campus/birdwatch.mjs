// The six viewpoints are in the same local metres as the two qianwei maps.
// These are illustrated bird encounters, not wildlife observations or new OSM labels.
export const routes = {
  south:[
    { id:'bell', opening:0, campus:'south', point:[999.98,755.25], place:'日新楼', bird:'喜鹊',
      action:'song', wish:'等它开口唱歌', title:'窗前第一声', notes:[72,76,79] },
    { id:'apple', opening:190, campus:'south', point:[968,766], place:'林间转角', bird:'麻雀',
      action:'berry', wish:'拍到衔果的瞬间', title:'秋实落枝', notes:[76,79,83] },
    { id:'cloud', opening:162, campus:'south', point:[973.52,811.87], place:'莘子园餐厅', bird:'燕子',
      action:'duo', wish:'让两只燕子同框', title:'一双剪影', notes:[79,83,86,88] },
  ],
  north:[
    { id:'wing', opening:212, campus:'north', point:[660.76,234.11], place:'理化楼', bird:'红尾鸲',
      action:'stretch', wish:'等它展开双翅', title:'石阶展翼', notes:[69,72,76] },
    { id:'blossom', opening:190, campus:'north', point:[614,234], place:'楼前小径', bird:'白头鹎',
      action:'petal', wish:'等花瓣落在头顶', title:'一瓣春风', notes:[74,77,81] },
    { id:'dusk', opening:192, campus:'north', point:[570,236], place:'绿荫路口', bird:'灰喜鹊',
      action:'duo', wish:'让两只灰喜鹊同框', title:'携风归巢', notes:[77,81,84,88] },
  ],
}
export const TICKS = 360
export const lights = ['晨光','晚霞','星夜']
export const albumKey = 'jlu-campus-birdwatch-v1'
export const spots = [...routes.south,...routes.north]

export const separation = (spot,player) => Math.hypot(player.x-spot.point[0],player.y-spot.point[1])

export function inReach(spot,campus,player) {
  return spot.campus===campus && !player.interior && separation(spot,player)<=8
}

export function nextSpot(book,campus) {
  return routes[campus].find(spot=>!book.shots[spot.id]) ?? null
}

// One clock drives the body, beak, wings, fruit and companion. A frozen tick
// recreates the same pose on a phone, in the album, or on a full-sized print.
export function pose(spot,tick) {
  const a = tick*Math.PI*2/TICKS
  const calm = Math.cos(a)
  const pair = spot.action==='duo'
  const leap = ['berry','petal'].includes(spot.action)
  const side = spot.campus==='north' ? -1 : 1
  const x = 240 + side*Math.round(Math.sin(a)*(pair ? 92 : leap ? 82 : 46))
  const y = pair ? 209+Math.round(Math.sin(a*2)*40) :
    245-Math.round(Math.max(0,-Math.cos(a*2))*(leap ? 68 : 14))
  const active = calm>.39
  const bird = {x,y,a,side:calm>=0 ? side : -side,active}
  if (pair) {
    bird.x -= side*32
    bird.peer = {
      x:bird.x+side*Math.round(66+118*(1-calm)),
      y:bird.y-28+Math.round(Math.sin(a*2)*27),
      side:-bird.side,a:a+.48,
    }
  }
  return bird
}

export function automaticAim(spot,tick) {
  const bird=pose(spot,tick)
  if(!bird.peer) return {x:bird.x,y:bird.y}
  return {x:bird.x+16*bird.side,y:bird.y-10}
}

export function scoreSheet(campus,shots) {
  let total=0
  for(const spot of routes[campus]) {
    if(shots[spot.id])total+=expose(spot,shots[spot.id]).stars
  }
  return total
}

const clamp = (v,max)=>Math.max(0,Math.min(max,v))
export function compose({x,y,lens}) {
  const width = lens===1 ? 264 : 360
  const height = width*3/4
  return {
    x:clamp(x-width/2,480-width),y:clamp(y-height/2,432-height),width,height,
  }
}

export function expose(spot,shot) {
  const bird = pose(spot,shot.tick)
  const error = Math.hypot(shot.x-bird.x,shot.y-bird.y)
  if (error>80) return {stars:0,hint:'没拍到，点鸟身就能抓拍。'}
  if (error>42) return {stars:1,hint:'再靠近一点，试着对准眼睛。'}
  let special = bird.active
  if (bird.peer) {
    const {x,y,width,height}=compose(shot)
    const peer = bird.peer
    special = peer.x>=x+46 && peer.x<=x+width-46 && peer.y>=y+46 && peer.y<=y+height-36
  }
  return special ? {stars:3,hint:'拍到「'+spot.title+'」'} : {stars:2,hint:spot.wish}
}

function knownShot(spot,value) {
  if (!value || typeof value!=='object') return null
  const {tick,x,y,lens,light} = value
  if (![tick,x,y,lens,light].every(Number.isInteger) ||
      tick<0 || tick>=TICKS || x<0 || x>480 || y<0 || y>432 ||
      light<0 || light>=lights.length || (lens!==0 && lens!==1)) return null
  const shot = {tick,x,y,lens,light}
  return expose(spot,shot).stars ? shot : null
}

export function parseAlbum(raw) {
  const book={shots:{},readOnly:false}
  if (raw===null) return book
  let value
  try { value=JSON.parse(raw) }
  catch { return {...book,readOnly:true} }
  if (value?.version!==1 || !value.shots || typeof value.shots!=='object' || Array.isArray(value.shots)) {
    return {...book,readOnly:true}
  }
  for (const spot of spots) {
    const shot=knownShot(spot,value.shots[spot.id])
    if (shot) book.shots[spot.id]=shot
  }
  return book
}

export function serializeAlbum(book) {
  return book.readOnly ? null : JSON.stringify({version:1,shots:book.shots})
}

export function bestShot(book,spot,input) {
  const shot=knownShot(spot,input)
  if (!shot) return false
  const old=book.shots[spot.id]
  if (old && expose(spot,old).stars>expose(spot,shot).stars) return false
  book.shots[spot.id]=shot
  return true
}
