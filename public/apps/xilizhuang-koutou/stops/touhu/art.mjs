import {bowls,project,pitch,level,origin,arc} from './rules.mjs'

export const tau=2*Math.PI
export const brass='#ffdd8b'
export function tint(c,x,y,x2,y2,...stops){
  const g=c.createLinearGradient(x,y,x2,y2)
  stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v))
  return g
}
export function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
export function oval(c,x,y,rx,ry,fill,stroke,width=1,theta=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,theta,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function path(c,d,fill,stroke,width=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
export function bloom(c,bowl,x,y,r,color=brass){
  c.save();c.translate(x,y);c.scale(r/50,r/50)
  if(bowl.id==='bird'){
    path(c,'M-50 -31Q-18 -28 0 -6Q21 -38 54 -37Q26 -17 12 1L28 -6L24 2L9 6L-17 39L-12 19L-37 34L-6 3Q-28 -13 -50 -31Z',color)
    path(c,'M-47 19Q-18 -1 9 6Q31 13 44 -4',null,color,2)
  }else if(bowl.id==='lotus'){
    for(const a of [-1.32,1.32,-.90,.90,-.46,.46,0]){
      c.save();c.translate(0,21);c.rotate(a)
      const d='M0 0Q-22 -19 0 -64Q22 -19 0 0'
      path(c,d,Math.abs(a)>.2?bowl.body:color,color,2.6)
      path(c,'M0 -4V-41',null,Math.abs(a)>.2?color:bowl.body,2)
      c.restore()
    }
    path(c,'M-43 35Q-32 26 0 31Q32 26 43 35',null,color,3)
  }else{
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      path(c,'M0 -6C-50 -44 -3 -57 0 -46C4 -57 51 -44 0 -6Z',color)
      oval(c,0,-23,2.6,8,bowl.body)
    }
    oval(c,0,0,6,6,color)
  }
  c.restore()
}

// A continuous glaze strip is wrapped once around the body. All marks are original.
export function glaze(bowl){
  const tile=document.createElement('canvas')
  tile.width=1536;tile.height=512
  const c=tile.getContext('2d')
  c.fillStyle=tint(c,0,0,0,512,bowl.body,'#142e37',bowl.body,bowl.body,'#0a2330')
  c.fillRect(0,0,1536,512)
  c.save()
  for(let k=0;k<6;k++){
    const x=k*256
    for(const dx of [x,x+128]){
      c.save();c.translate(dx,252)
      path(c,'M0 -52Q20 -26 60 -49Q46 -36 62 -7Q44 20 0 57Q-44 20 -62 -7Q-46 -36 -60 -49Q-20 -26 0 -52Z','#10233277','#eebb69',3)
      path(c,'M0 -42Q20 -21 50 -39Q39 -28 51 -8Q33 16 0 46Q-33 16 -51 -8Q-39 -28 -50 -39Q-20 -21 0 -42Z',null,'#f9ca83',1.5)
      if(dx===x)bloom(c,bowl,0,-2,43,'#ffebb0')
      else for(let i=0;i<4;i++){
        c.rotate(tau/4)
        path(c,'M0 -7C-27 -15 -4 -40 0 -37C4 -40 27 -15 0 -7',null,'#f2bd7d',3)
      }
      c.restore()
    }
    for(let j=0;j<4;j++){
      c.save();c.translate(x+j*64,113)
      path(c,'M0 -47Q-4 17 31 28Q16 39 0 47Q-16 39 -31 28Q4 17 0 -47Z',null,brass,2)
      path(c,'M0 0Q-2 20 20 28L0 40L-20 28Q2 20 0 0Z','#f4b653')
      for(let i=0;i<2;i++){
        c.translate(32,0)
        path(c,'M0 283L-14 233L0 197L14 233Z',null,'#efc374',2)
        oval(c,0,234,4,14,'#d59955')
      }
      c.restore()
    }
  }
  c.restore()
  for(const y of [157,163,302,310,399,408,434,485]){
    c.fillStyle=y%2?brass:'#c88843'
    c.fillRect(0,y,1536,y%2?2:4)
  }
  for(let x=0;x<1536;x+=32){
    c.save();c.translate(x,419)
    path(c,'M-16 7H-9V-6H9V6H0V1H5M15 -8V8',null,brass,3)
    c.restore()
  }
  return tile
}

export function drawFlat(c,view,game){
  // Alternate view for devices without a WebGL2 context.
  const u=view.unit
  for(const b of [bowls[2],bowls[0],bowls[1]]){
    const mouth=project(view,b), base=project(view,{...b,y:0})
    const r=b.r*100
    c.save();c.translate(mouth.x,mouth.y);c.scale(u/100,u/100)
    const floor=(base.y-mouth.y)*100/u
    const gold=tint(c,-65,0,80,0,'#ae5624','#ffda85','#fff4aa','#af5121','#ffdd8b')
    for(const dy of [6,2,-4])oval(c,0,floor+dy,94,49,dy===2?gold:'#112032','#ffaa5d',.8)
    oval(c,0,floor-11,53,30,gold)
    const clay=tint(c,-80,0,80,0,'#341a24',b.body,b.body,'#172035',b.body)
    const body=`M${-r} -1Q-31 44 -51 65C-106 109 -56 161 0 161C56 161 106 109 51 65Q31 44 ${r} -1Z`
    for(const sign of [-1,1]){
      oval(c,sign*(r+10),42,18,24,null,gold,8)
      oval(c,sign*(r+24),55,9,15,null,gold,3.2)
    }
    path(c,body,clay,gold,2)
    path(c,'M-54 62Q-2 94 54 62M-57 66Q-2 99 57 66M-42 146Q0 168 42 146',null,brass,2)
    oval(c,0,116,33,29,null,brass,1.7)
    bloom(c,b,0,116,24)
    for(const sign of [-1,1]){
      oval(c,sign*54,108,7,20,null,brass,2,sign*.12)
      oval(c,sign*54,108,2,9,brass)
    }
    oval(c,0,5,r+9,(r+9)*pitch,'#995322')
    oval(c,0,0,r+9,(r+9)*pitch,gold)
    oval(c,0,0,r,r*pitch,tint(c,0,-r*pitch,0,r*pitch,'#af652f','#241828','#0b151d'),'#f8ec99',1.7)
    if(game.lit.has(b.id))oval(c,0,5,r*.89,r*.42,'#ffed8a')
    c.restore()
  }
}

function shaft(c,view,plan,t){
  const p=project(view,arc(plan,t)),q=project(view,arc(plan,t-.02))
  c.save();c.translate(p.x,p.y)
  c.rotate(Math.atan2(q.y-p.y,q.x-p.x))
  c.scale(view.unit*.011,view.unit*.011)
  path(c,'M0 0L16 -5L12 0L16 5Z',brass)
  path(c,'M12 0H115',null,brass,4)
  path(c,'M70 0L88 -9H115L103 0L115 9H88Z','#fd5732','#fff4cd',1.4)
  c.restore()
}

function reward(c,view,after){
  const {plan,age,hit}=after
  const goal=bowls.find(b=>b.id===hit)
  const pos=project(view,goal||arc(plan,plan.stop))
  const {unit:u}=view
  c.save()
  const p=age/.7
  c.globalAlpha=Math.max(0,1-p*p)
  light(c,pos.x,pos.y,u*(.53+p),hit?'#ffad4082':'#b3e9ff44')
  const radius=u*(.43+p*(hit?.97:.73))
  oval(c,pos.x,pos.y,radius,radius*pitch,null,hit?'#ffcb5d':'#eaffff',2)
  for(let i=1;i<28;i++){
    const a=i*2.39,l=u*(.44+p*(.35+(i%7)*.178))
    const x=pos.x+Math.cos(a)*l
    const y=pos.y+Math.sin(a)*l*pitch-u*.83*Math.sin(p*Math.PI)*(hit?1:.6)
    const r=u*(.009+i%4*.006)
    oval(c,x,y,r,2.2*r,hit?i%3===0?'#ff7948':'#ffe398':'#b6eaff',null,0,a+p*8)
  }
  c.restore()
}

function guide(c,view,plan,t,held){
  const color=plan.hit?'#ffdf7b':'#c9f7ff'
  const end=project(view,{x:plan.x,y:level,z:plan.z})
  const size=Math.max(8,view.unit*.155)
  const length=held?1:t
  const start=held?.06:Math.max(0,t-.25)
  c.save()
  c.lineCap='round'
  c.lineWidth=held?2:3
  c.strokeStyle=color
  c.shadowColor=plan.hit?'#ffa02b':'#58d2eb'
  c.shadowBlur=8
  if(held)c.setLineDash([2,9])
  c.beginPath()
  for(let i=0;i<=42;i++){
    const point=project(view,arc(plan,start+(length-start)*i/42))
    if(i)c.lineTo(point.x,point.y)
    else c.moveTo(point.x,point.y)
  }
  c.stroke()
  if(held){
    c.setLineDash([])
    oval(c,end.x,end.y,size,size*pitch,'#2b1a17b0',color,2)
    oval(c,end.x,end.y,size*.31,size*.17,color)
    const from=project(view,origin)
    const a=project(view,arc(plan,.05))
    c.translate(from.x,from.y)
    c.rotate(Math.atan2(a.y-from.y,a.x-from.x))
    c.scale(view.unit*.012,view.unit*.012)
    path(c,'M-46 0H27',null,brass,4)
    path(c,'M44 0L18 9L24 0L18 -9Z','#fff4c1')
    path(c,'M-17 0L-43 -11H-59L-51 0L-59 11H-43Z','#d9422a',brass,1.3)
  }
  c.restore()
}

export function paint(c,view,game,{plan,aiming,after,flat,clock,reduced}){
  const {w,h,unit:u}=view
  c.clearRect(0,0,w,h)
  if(!reduced){
    for(let i=1;i<52;i++){
      const p=clock*.67+i*21.22
      const x=w*(.5+.487*Math.sin(i*17.73))+.19*u*Math.sin(p)
      const y=h*(.5+.41*Math.cos(i*7.9))+.155*u*Math.cos(p*.73)
      c.globalAlpha=.48+.39*Math.sin(p*1.61)
      if(y>h*.25)light(c,x,y,4+i%4,'#ff9a344a')
      oval(c,x,y,1+i%3*.23,1+i%3*.22,brass)
    }
    c.globalAlpha=1
  }
  const throwing=game.flight
  const active=aiming&&!throwing&&!game.result
  for(const b of bowls){
    const {x,y}=project(view,b)
    const chosen=active&&plan.hit===b.id
    const lit=game.lit.has(b.id)
    const radius=(b.r+.13)*u
    if(lit){
      light(c,x,y,radius*1.57,'#ffde4fd8')
      bloom(c,b,x,y+.027*u,radius*.38,'#fff9d5')
    }
    if(chosen){
      light(c,x,y,radius*1.8,'#ffc43295')
      oval(c,x,y,radius,radius*pitch,null,'#fff292',Math.min(4,u*.05))
      oval(c,x,y,radius*1.13,radius*pitch*1.13,null,'#ffb338',1.4)
    }
  }
  if(active)guide(c,view,plan,0,true)
  if(throwing&&!reduced){
    const t=throwing.time/throwing.duration
    guide(c,view,throwing.plan,t,false)
    if(flat)shaft(c,view,throwing.plan,t)
  }
  if(after&&!reduced)reward(c,view,after)
}
