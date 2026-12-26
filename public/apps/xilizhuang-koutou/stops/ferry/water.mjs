import {current} from './rules.mjs'

const {sin,cos,PI}=Math
const tau=PI*2
function oval(c,x,y,w,h,ink) {
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,tau)
  c.fillStyle=ink
  c.fill()
}

function stroke(c,points,ink,width=1) {
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=ink;c.lineWidth=width;c.stroke()
}

function sky(c,x,y,r,color) {
  const glow=c.createRadialGradient(x,y,0,x,y,r)
  glow.addColorStop(0,color)
  glow.addColorStop(1,color.slice(0,7)+'00')
  oval(c,x,y,r,r,glow)
}

export function landscape(c,p,index) {
  const {width:w,height:h,scale,py}=p
  const horizon=py(shoreline)
  const sun=w*[.72,.29,.72][index]
  const amber=['#ffcd8c','#f7c6bc','#ffc67b'][index]
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,['#85b9c0','#757fa3','#ee8f60'][index])
  grad.addColorStop(horizon/h*.72,amber)
  grad.addColorStop(horizon/h,'#ffe7af')
  grad.addColorStop(horizon/h+.085,['#91c6ae','#9dc3c9','#e3b682'][index])
  grad.addColorStop(.46,['#398f91','#497797','#588480'][index])
  grad.addColorStop(.82,['#186c71','#244f69','#235665'][index])
  grad.addColorStop(1,'#0a3a48')
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  sky(c,sun,horizon*.68,horizon*.71,'#fff8bddd')
  oval(c,sun,horizon*.68,horizon*.207,horizon*.207,'#fff7c8')
  for(let i=0;i<18;i++){
    const u=i*319.47%w,v=11+(i*179.17)%(horizon*.7)
    oval(c,u,v,scale*(1+i%4),1.4+i%4,'#fff9cd40')
  }
  for(let j=0;j<4;j++) {
    const ridge=[]
    for(let x=-7;x<w+8;x+=3) {
      const a=x/horizon*2.2+index+j*4
      const fade=.33+.67*Math.min(1,Math.abs((x-sun)/w)*4)
      const height=horizon*(.4-j*.067)*fade*(1+.45*sin(a)+.27*sin(a*3.2)+.12*cos(a*8.4)+.04*cos(a*24))
      ridge.push([x,horizon-height])
    }
    c.beginPath();c.moveTo(-7,horizon)
    for(const pt of ridge)c.lineTo(...pt)
    c.lineTo(w+7,horizon)
    c.fillStyle=['#afa29493','#68818da6','#437777be','#285c64'][j];c.fill()
    if(j===3)for(let i=0;i<ridge.length;i+=2){
      const [x,y]=ridge[i]
      const apex=y-2-9*(.5+.5*Math.cos(i*8.3))
      c.beginPath();c.moveTo(x-3,y+2);c.lineTo(x,apex);c.lineTo(x+3,y+2);c.fill()
    }
  }
  for(let i=0;i<6;i++){
    const x=sun-horizon*.43-i*13,y=horizon*.52+sin(i)*6-i*1.5
    stroke(c,[[x-4,y-2],[x,y],[x+3,y-3]],'#6c5348',1.1)
  }
  const shine=c.createLinearGradient(0,horizon,0,h*.76)
  shine.addColorStop(0,'#fff6ca');shine.addColorStop(1,'#ffd29e00')
  c.fillStyle=shine;c.fillRect(0,horizon,w,2)
  for(let i=0;i<460;i++) {
    const f=i/460,y=horizon+(h-horizon)*f
    const x=sun+(cos(i*13.7)*.65+sin(i*27.1)*.35)*scale*(1+f*2)
    oval(c,x,y,scale*(.07+.35*((i*71)%39)/39),.5+(i%4)*.33,shine)
  }
  for(let i=0;i<900;i++) {
    const x=i*117.422%w,y=horizon+i*311.187%(h-horizon)
    oval(c,x,y,(.2+.5*sin(i)**2)*scale,.5+i%4*.5,i%3?'#09395815':'#afffff28')
  }
  for(const s of [-1,1])for(let i=0;i<23;i++){
    const y=i*.89-2,x=p.px(s*(4.88+sin(i)*.39),y)
    sky(c,x,py(y),p.at(y)*1.37,'#06353f99')
  }
}
const shoreline=16.9

export function water(c,p,g,t,path,heading,burst) {
  const {width:w,height:h,px,py,k,at}=p
  c.clearRect(0,0,w,h)
  c.lineCap='round'
  for(let i=0;i<130;i++){
    const y=py(shoreline)+i*389.9%(h-py(shoreline)),x=i*158.37%w+9*sin(.6*t+i)
    oval(c,x,y,2+7*sin(t*1.3+i)**2,.78,'#ffface77')
  }
  // Surface eddies follow exactly the same vector field as the skiff.
  for(let j=0;j<6;j++)for(let i=0;i<4;i++){
    const x=-3.2+i*2.09+.26*sin(5*j+i),y=1.35+j*2.35+.31*cos(i*3+j)
    const v=current(g,x,y), speed=Math.hypot(v.x,v.y)
    if(speed<.22)continue
    c.save()
    const u=at(y)
    c.translate(px(x,y),py(y))
    c.rotate(Math.atan2(-v.y*k,v.x))
    c.scale(u,u)
    c.translate(.18*sin(t*speed*1.67+i),0)
    const len=.26+Math.min(speed,2)*.17
    stroke(c,[[-len,-.04],[-.07,-.04],[.115,0]],'#c1f3db72',.039)
    stroke(c,[[-len*.62,.075],[-.18,.075]],'#d8fefd72',.036)
    stroke(c,[[-.06,-.129],[.14,0],[-.06,.134]],'#e1ffeda1',.049)
    c.restore()
  }
  for(const r of g.rocks) {
    const u=at(r.y)
    oval(c,px(r.x+.08,r.y),py(r.y-.21),r.r*u*1.17,r.r*u*k*1.25,'#08293878')
    for(const dir of [0,PI]){
      c.beginPath()
      c.ellipse(px(r.x,r.y),py(r.y),u*(r.r+.13+.051*sin(t*3)),u*(r.r+.14)*k,0,dir+.2,dir+2.03)
      c.lineWidth=1.65;c.strokeStyle='#e3ffdfa1';c.stroke()
    }
  }
  let u=at(g.pier.y)
  const pier=px(g.pier.x,g.pier.y),edge=py(g.pier.y)
  oval(c,pier,edge,u*1.46,u*.85,'#10374163')
  for(let j=0;j<2;j++) {
    c.beginPath()
    c.ellipse(pier,edge,(1.65+.15*j)*u,k*u*(1.09+.19*j),0,0,PI)
    c.lineWidth=2.2;c.strokeStyle=j?'#fffbc497':'#ffdc6d';c.stroke()
  }
  if(!g.lit) {
    u=at(g.lamp.y)
    const x=px(g.lamp.x,g.lamp.y),y=py(g.lamp.y)
    sky(c,x,y,u*1.11,'#ffe538dc')
    c.beginPath();c.ellipse(x,y,(.67+.06*sin(3*t))*u,.45*u,0,0,tau)
    c.lineWidth=1.6;c.strokeStyle='#ffe48d';c.stroke()
  }
  u=at(g.boat.y)
  if(path) {
    const bad=path.at(-1).hit,guide=path.map(a=>[px(a.x,a.y),py(a.y)])
    const [x,y]=guide.at(-1)
    stroke(c,guide,'#14383c8f',u*.14)
    stroke(c,guide,bad?'#ff9872':'#faffc4',u*.049)
    for(let i=7;i<guide.length;i+=9)oval(c,...guide[i],u*.079,u*.079,bad?'#ff906a':'#fffbc8')
    const r=.27*u
    oval(c,x,y,r+3,r+3,bad?'#a33e2e':'#196867')
    oval(c,x,y,r,r,bad?'#ffa381':'#fff9be')
    if(bad) {
      const a=r*.46
      for(const s of [1,-1])stroke(c,[[x-a,y-a*s],[x+a,y+a*s]],'#8e271b',2.7)
    }else oval(c,x,y,r*.53,r*.53,'#238074')
  }
  if(burst) {
    const life=(t-burst.time)/1.2
    const x=px(burst.x,burst.y),y=py(burst.y)
    const splash=burst.kind==='hit',r=at(burst.y)*(burst.kind==='won'?2.6:1.57)
    c.save()
    c.globalAlpha=1-life*life
    for(let j=0;j<27;j++) {
      const a=j*2.39996,dx=cos(a)*(.56+(j%7)*.11)
      const rise=sin(a)*.71-2.5
      const u=x+r*dx*life*1.35,v=y+r*life*(rise+3.12*life)
      const size=(1-life*.68)*r*(j%3?.039:.068)
      oval(c,u,v,size*.76,size,splash&&j%2?'#e44816':j%3?'#fff7cc':'#ffbe3e')
    }
    c.beginPath();c.ellipse(x,y,r*(.37+life),r*(.27+life*.64),0,0,tau)
    c.strokeStyle=splash?'#ecffff':'#ffedac';c.lineWidth=2.1;c.stroke()
    c.restore()
  }
  const x=px(g.boat.x,g.boat.y),y=py(g.boat.y)
  c.save()
  c.translate(x,y);c.scale(u,u*k);c.rotate(heading)
  oval(c,.085,.16,.77,1.42,'#0a293b86')
  for(const sign of [-1,1])for(let j=0;j<3;j++){
    const f=g.phaseName==='moving'?(t*1.8+j/3)%1:j/3
    c.globalAlpha=(1-f)*.75
    stroke(c,[[.48*sign,-.87+f],[.77*sign,-.11+f],[sign*(.88+f*.39),1.23+f]],'#edfff0',.041)
  }
  c.restore()
}
