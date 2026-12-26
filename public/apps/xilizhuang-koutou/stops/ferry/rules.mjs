export const shore = 14.6
export const bank = 4.15
export const reach = 6.25
export const steps = 80
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)

const crossings = [
  { name:'芦花渡', flow:.88, pier:.5, lamp:[.64,5.4], strokes:5,
    rocks:[[-2.95,4,.71],[2.95,8.7,.81],[-2.6,11.5,.72]] },
  { name:'回水湾', flow:1.54, pier:-2.2, lamp:[2.7,7.8], strokes:5,
    rocks:[[-.88,4.42,1.26],[-2.94,8.39,.87],[1.02,10.5,1.04],[3.66,3,.48]] },
  { name:'双石门', flow:2.04, pier:2.12, lamp:[-2.65,8.13], strokes:5,
    rocks:[[1.36,3.64,.97],[-3.26,5.35,.72],[.48,7.67,1.12],
      [-.38,11.48,.92],[3.27,10.55,.69],[-3.84,12.83,.51]] },
]

export function crossing(index=0, voyage=0) {
  const level=crossings[index]
  const side=voyage%2?-1:1
  const offset=voyage===0?0:.34*Math.sin(voyage*4.27+index)
  return {
    index,voyage,name:level.name,
    force:level.flow*side, bendOffset:offset,
    pier:{x:level.pier*side+offset,y:shore},
    lamp:{x:level.lamp[0]*side+offset,y:level.lamp[1]},
    rocks:level.rocks.map(([x,y,r],i)=>({x:x*side+(i%2?offset:-offset),y:y+offset,r})),
    boat:{x:0,y:0},cargo:3,strokes:level.strokes,used:0,lit:false,
    phaseName:'ready',message:'',score:0
  }
}

// Speed is in boat lengths per stroke. A reed lamp redirects the sluice for
// subsequent strokes only. The river alternates cross-currents and eddies.
export function current(game,x,y) {
  const reversed=game.stroke?.reversed??game.lit
  const force=game.force*(reversed?-1:1)
  if(game.index===0)return {x:force*(.68+.32*Math.sin(y*.8)),y:.12}
  const bend=Math.cos(y*.55+game.bendOffset)
  const eddy=Math.sin((y-4.2)*.65+game.bendOffset)
  return {x:force*(.16+.89*bend),y:.21+force*.53*eddy*Math.sin(x*.66)}
}

export function aimAt(boat,x,y) {
  const dx=x-boat.x,dy=y-boat.y
  return {angle:Math.atan2(dx,dy),power:clamp(Math.hypot(dx,dy),.9,reach)}
}

// Trace once in world space. The preview, the moving boat and early mooring
// all consume these same points, irrespective of rendering speed.
export function trace(game,{angle,power}) {
  const path=[game.boat]
  let {x,y}=game.boat
  const dx=Math.sin(angle)*power,dy=Math.cos(angle)*power
  for(let i=1;i<=steps;i++) {
    const u=(i-.5)/steps
    const push=2*(1-u)/steps
    const drift=current(game,x,y)
    const weight=6*u*(1-u)/steps*Math.sqrt(power/reach)
    x+=dx*push+drift.x*weight
    y+=dy*push+drift.y*weight
    const p={x,y}
    // The whole landing accepts cargo. Include the boat's beam beyond
    // either mooring post and its longer bow on approach.
    const abeam=Math.max(0,Math.abs(x-game.pier.x)-1.13)
    if(Math.hypot(abeam/.58,(y-game.pier.y)/1.07)<=1) {
      path.push({...p,arrival:true})
      break
    }
    const rock=game.rocks.some(r=>distance(p,r)<r.r+.47)
    if(rock || Math.abs(x)>bank || y>shore+.22 || y<-.48) {
      path.push({...path.at(-1),hit:rock?'石头':'河岸'})
      break
    }
    path.push(p)
  }
  return path
}

export function cast(game,path) {
  if(game.phaseName!=='ready')return
  game.stroke={path,cursor:0,reversed:game.lit}
  game.phaseName='moving'
  game.message=''
  game.strokes--
  game.used++
}

export function advance(game,seconds,brake=false) {
  if(game.phaseName!=='moving')return
  const stroke=game.stroke
  const end=stroke.path.length-1
  const start=Math.floor(stroke.cursor)
  stroke.cursor=Math.min(end,stroke.cursor+seconds*steps/1.38)
  for(let i=start+1;i<=stroke.cursor;i++) {
    game.boat=stroke.path[i]
    if(!game.lit && distance(game.boat,game.lamp)<.85) {
      game.lit=true
      game.strokes++
      game.message='拾到金灯，补一桨 · 下一桨换流'
    }
  }
  if(!brake && stroke.cursor<end)return
  const {arrival,hit}=game.boat
  game.boat={x:game.boat.x,y:game.boat.y}
  game.stroke=null
  if(arrival) {
    game.phaseName='won'
    game.score=game.cargo*300+game.strokes*80+(game.lit?160:0)+game.index*200
    game.message=game.cargo===3?'满载到岸':'送枣到岸'
    return
  }
  if(hit) {
    game.cargo--
    game.message='碰到'+hit+'，落了一篮枣'
  }
  if(!game.cargo || !game.strokes) {
    game.phaseName='lost'
    game.message=!game.cargo?'枣篮都落水了':'桨数用尽了'
    return
  }
  if(brake&&!game.message)game.message='已收桨，可以换个方向'
  game.phaseName='ready'
}
