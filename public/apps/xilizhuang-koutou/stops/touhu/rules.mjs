// World axes use metres in the miniature court. Positive z points to the player.
export const bowls=[
  {id:'plum',name:'梅花',x:-2.18,y:1.76,z:-.45,r:.5,points:2,body:'#a83526',light:'#ff9166'},
  {id:'lotus',name:'青莲',x:0,y:1.76,z:1.93,r:.59,points:1,body:'#167373',light:'#7ee9d1'},
  {id:'bird',name:'飞燕',x:2.13,y:1.76,z:-1.46,r:.445,points:3,body:'#334d90',light:'#b3caff'},
]
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const pitch=.542
export const vertical=Math.sqrt(1-pitch*pitch)
export const level=bowls[0].y

export function frame(w,h){
  const wide=w/h>=1.15
  const compact=wide&&w<750
  const unit=wide?Math.min(w/(compact?14:11.88),(h-94)/5.72):Math.min(w/7.63,(h-234)/5.42)
  return {w,h,cx:w*(wide&&!compact?.48:.5),cy:h*(wide?.465:.456),unit:Math.max(1,unit)}
}
export function project(view,{x,y,z}){
  const {cx,cy,unit}=view
  return {x:cx+unit*x,y:cy+unit*(z*pitch+(level-y)*vertical)}
}
export function aimAt({cx,cy,unit},px,py){
  return {x:clamp((px-cx)/unit,-3.62,3.62),z:clamp((py-cy)/(unit*pitch),-3.98,3.65)}
}

export function begin(players,side=1){
  return {players,side,turn:0,player:0,limit:players===1?5:8,scores:[0,0],lit:new Set(),flight:null,result:null}
}
export function wind(game){
  const n=Math.floor(game.turn/game.players)
  return game.side*([0,.36,-.82,.94,-.61][n]??0)
}

// A rim can guide a glancing shaft into the vessel. The visible trajectory
// includes this assistance, so a gold landing ring always means a score.
export function shot(game,aim){
  const gust=wind(game)
  const x=aim.x+gust,z=aim.z
  const goal=bowls.find(b=>Math.hypot(x-b.x,(z-b.z)*.78)<=b.r+.19)
  const dx=goal?goal.x+(x-goal.x)*.41:x
  const dz=goal?goal.z+(z-goal.z)*.41:z
  const lift=1.52-.076*dz
  const b=level-origin.y+4*lift
  const stop=goal?1:(b+Math.sqrt(b*b+16*lift*origin.y))/(8*lift)
  return {hit:goal?.id??null,points:goal?.points??0,x:dx,z:dz,gust,lift,stop}
}
export const origin={x:0,y:1.14,z:6.6}
export function arc(plan,t){
  const {gust,lift,x,z}=plan
  return {
    x:x*t+gust*t*(t-1),
    y:origin.y+(level-origin.y)*t+4*lift*t*(1-t),
    z:origin.z+(z-origin.z)*t,
  }
}

export function launch(game,plan){
  if(game.result||game.flight)return false
  game.flight={plan,time:0,duration:.64-.042*plan.z}
  return true
}

export function advance(game,seconds){
  const f=game.flight
  if(!f)return null
  f.time+=seconds
  if(f.time<f.duration*f.plan.stop)return null
  game.flight=null
  const {hit,points}=f.plan
  const player=game.player
  const fresh=!!hit&&!game.lit.has(hit)
  game.turn++
  game.scores[player]+=points
  if(hit)game.lit.add(hit)
  const [a,b]=game.scores
  if(game.players===1){
    if(game.lit.size===bowls.length)game.result='win'
    else if(game.turn===game.limit)game.result='retry'
  }else if(game.turn===game.limit)game.result=a===b?'draw':a>b?'first':'second'
  if(!game.result)game.player=game.turn%game.players
  return {hit,points,player,fresh,plan:f.plan}
}
