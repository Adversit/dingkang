import {light,oval,path,tint,bloom,brass} from './art.mjs'
import {bowls,project,pitch} from './rules.mjs'

function lantern(c,x,y,r,drop,paint,petal){
  c.save();c.translate(x,y);c.scale(r,r)
  c.fillStyle='#090f21';c.fillRect(-.035,-drop,.07,drop)
  light(c,0,0,2.8,'#ffa34165')
  oval(c,0,0,1,1.24,tint(c,0,-1.2,0,1.2,paint,'#ffa449',paint),'#ffc05a',.025)
  for(const w of [.38,.76])oval(c,0,0,w,1.2,null,'#69142390',.035)
  c.fillStyle='#491625'
  for(const y of [-1.22,1.06]){
    c.fillRect(-.48,y,.96,.18)
    c.fillStyle=brass;c.fillRect(-.45,y+.073,.9,.05)
    c.fillStyle='#491625'
  }
  path(c,'M0 1.19V1.81',null,brass,.05)
  path(c,'M0 1.53Q-.25 1.79 -.21 2.42H.22Q.24 1.8 0 1.53',paint)
  oval(c,0,1.59,.112,.112,brass)
  if(petal)bloom(c,petal,0,-.02,.57,'#fff9cc')
  c.restore()
}

function roof(c,x,y,w,height,paint,lit,rand){
  c.save();c.translate(x,y);c.scale(w/100,height/100)
  c.fillStyle=paint;c.fillRect(-42,-62,84,63)
  c.fillStyle='#080f1a88';c.fillRect(-42,-60,84,13)
  for(let i=-3;i<=3;i++){
    const a=rand()
    if(a<.1)continue
    c.fillStyle=a>.65?'#ffce6c':lit
    c.fillRect(i*10-3,-39,6,16)
    c.fillStyle=paint;c.fillRect(i*10-.4,-40,1,18);c.fillRect(i*10-3,-34,6,1.5)
  }
  path(c,'M-56 -86Q-36 -66 -24 -97L23 -97Q35 -68 56 -86L46 -63Q1 -52 -46 -63Z',paint)
  path(c,'M-57 -85Q-42 -71 0 -77Q42 -71 57 -85M-26 -98H26',null,'#7487a4',2.6)
  c.restore()
}

// Paint the still layer just once at each viewport size. The foreground is rendered separately.
export function night(c,view){
  const {w,h,unit:u,cy}=view
  const shore=cy-Math.min(2.13*u,h*.23)
  const block=Math.min(w,h*1.24)
  let seed=257
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  c.fillStyle=tint(c,0,0,0,shore,'#0b1129','#233661','#64629a','#e69386')
  c.fillRect(0,0,w,h)
  for(let i=0;i<160;i++){
    oval(c,rand()*w,rand()*shore,rand()*.84+.2,.7,'#fff1bbac')
  }
  const tall=w/h<1.15
  const short=tall&&h<665
  const mx=w*(tall?(short?.36:.46):.666),my=tall?Math.max(short?85:125,shore*.536):shore*.545
  const m=Math.min(u*.86,shore*.24)
  light(c,mx,my,m*3.2,'#ffdbab84')
  oval(c,mx,my,m,m,tint(c,mx,my-m,mx,my+m,'#fff9d8','#ffcf97'))
  oval(c,mx,my,m*1.13,m*1.13,null,'#ffe8bd88',.8)
  for(let i=0;i<24;i++){
    const x=rand()*w,y=shore*(.35+.5*rand()),a=(.1+rand()*.2)*block
    c.fillStyle=tint(c,x,y,x+a,y,'#ffdcc300','#ffdbc44c','#ffdcc300')
    c.fillRect(x,y,a,.45+1.8*rand())
  }
  for(let k=0;k<4;k++){
    const base=shore*(.772+.064*k)
    const amp=Math.min(shore*(short?.115:.227),u*1.55)
    const cols=['#625989','#444674','#293550','#162a44']
    c.beginPath();c.moveTo(0,shore)
    for(let x=0;x<w+4;x+=3){
      const s=x/block*15+k*19
      const ridge=.7+.23*Math.sin(s*.71)+.31*Math.sin(s*1.8)+.10*Math.sin(s*3.9)+rand()*.09
      c.lineTo(x,base-amp*ridge*(1-k*.13))
    }
    c.lineTo(w,shore);c.closePath()
    c.fillStyle=tint(c,0,base-amp,0,base,cols[k],['#a67595','#87668c','#625573','#384262'][k])
    c.fill()
  }
  c.fillStyle=tint(c,0,shore,0,h,'#2d5a73','#143c54','#0b2c43','#071829')
  c.fillRect(0,shore,w,h-shore+1)
  for(let i=0;i<320;i++){
    const q=rand(),x=mx+(rand()-.5)*m*(1+q*4)
    c.fillStyle=i%6?'#ffc4864a':'#ffe5c786'
    c.fillRect(x,shore+q*h*.51,rand()*m*(q+.18),.6+rand()*1.2)
  }
  for(let i=0;i<2;i++){
    for(let x=0;x<w+u;x+=u*(.32+.32*rand())){
      const a=(.45+rand()*.56)*u,b=a*(.3+rand()*.29)
      const y=shore+2+i*.055*u
      roof(c,x,y,a,b,i?'#10192e':'#2a3147',i?'#df793c':'#c56e58',rand)
      for(let j=0;j<30;j++){
        c.fillStyle=rand()<.35?'#ffbe7c77':'#df7e5f52'
        c.fillRect(x+rand()*a*.74-a*.4,y+rand()*b*1.7,rand()*u*.08,1+rand())
      }
    }
  }
  const tx=w*(tall?(short?.16:.19):.226)
  for(let i=0;i<3;i++)roof(c,tx,shore+u*(.06-i*.3),u*(1.22-i*.23),u*.56,'#101830','#ff9346',rand)
  path(c,`M${tx} ${shore-u*.97}v${-u*.41}`,null,'#151928',Math.max(2,u*.038))
  oval(c,tx,shore-u*1.38,u*.048,u*.048,'#ffdd94')
  for(let i=0;i<3;i++)light(c,tx,shore+u*(.87-i*.28),u*.56,'#f7b3501a')
  for(let i=0;i<650;i++){
    const y=rand(),x=rand()*w
    c.fillStyle=i%3?'#a2d1dd24':'#0d132733'
    c.fillRect(x,shore+y*(h-shore),(.016+rand()*.36)*u*(y+.6),.4+rand()*y*2.8)
  }
  for(const b of bowls){
    const {x,y}=project(view,{...b,y:0})
    light(c,x,y,1.83*u,'#1d95c629')
    for(let i=0;i<105;i++){
      const d=rand()
      c.fillStyle=d<.4?'#0f1a2388':i%5?b.light+'28':'#ffcc764f'
      c.fillRect(x+u*((rand()-.55)*1.62),y+u*(.22+d*1.58),rand()*u*.29,u*.026)
    }
    for(let i=0;i<4;i++)oval(c,x,y,u*(1.03+.104*i),u*pitch*(1.03+.104*i),null,'#afdbe242',i===1?2:.7)
    oval(c,x,y,u*1.09,u*.61,'#07132ca8')
  }
  for(let i=0;i<20;i++){
    const side=i%2?1:-1,x=side<0?rand()*.125*w:w*(1-rand()*.125)
    const y=shore+u*(.34+rand()*1.12)
    light(c,x,y,.28*u,'#ffbc6772')
    oval(c,x,y,.108*u,.047*u,'#ffb761')
    oval(c,x,y-.076*u,.035*u,.072*u,'#fffacd')
  }
  for(const sign of [-1,1]){
    c.save()
    c.translate(sign===1?0:w,0);c.scale(sign,1)
    c.beginPath();c.moveTo(-.1*w,.066*shore);c.quadraticCurveTo(.2*w,.6*shore,.44*w,-.08*shore)
    c.strokeStyle='#111425';c.lineWidth=u*.031;c.stroke()
    for(let i=0;i<4;i++){
      const f=[.061,.165,.243,.32][i]
      const pt=f*w
      const k=sign<0?i:3-i
      const drop=shore*([.67,.46,.34,.19][k]*.53+.20)
      if(i===3||sign===-1&&i>1)continue
      const r=u*(i===0?.211:i===1?.128:.081)
      lantern(c,pt,drop,r,drop/r+1,i%2?'#ef722e':'#ce3830',bowls[k%3])
    }
    c.restore()
  }
  const edge=c.createRadialGradient(w/2,cy,0,w/2,cy,Math.hypot(w,h)*.57)
  edge.addColorStop(.3,'#040b1900');edge.addColorStop(1,'#000610ba')
  c.fillStyle=edge;c.fillRect(0,0,w,h)
}

function fireworks(c,x,y,r,t,color){
  if(t<=0||t>1.42)return
  const progress=1-Math.exp(-t*3.3)
  c.save()
  c.globalAlpha=Math.max(0,1-t/1.42)
  light(c,x,y,r*.79,color+'5b')
  c.lineCap='round'
  for(let i=0;i<42;i++){
    const a=i*2.39996
    const u=Math.cos(a)*r*(.44+.18*(i%4))
    const v=Math.sin(a)*r*(.44+.18*(i%4))
    const tail=Math.max(0,progress-.23*(1-t*.47))
    const sx=x+u*progress,sy=y+v*progress+.24*t*t*r
    const glow=tint(c,x+u*tail,y+v*tail,sx+.01,sy)
    glow.addColorStop(0,color+'00');glow.addColorStop(1,i%3?color:'#ffedbc')
    c.beginPath();c.moveTo(x+u*tail,y+v*tail+.16*t*t*r)
    c.lineTo(sx,sy)
    c.strokeStyle=glow;c.lineWidth=Math.max(1.2,r*.013);c.stroke()
    oval(c,sx,sy,1.5,1.5,'#fff6cb')
  }
  c.restore()
}

export function festival(c,view,rises,clock,reduced){
  const {w,h,unit}=view
  const tall=w/h<1.15
  const m=Math.max(9,Math.min(unit*.231,h*.039))
  let age=Infinity
  for(const [id,start] of rises){
    const b=bowls.find(b=>b.id===id)
    const p=project(view,b)
    const t=clock-start
    age=Math.min(age,t)
    const f=reduced?1:1-Math.pow(1-Math.min(1,t/1.55),2)
    const tx=w*(.5+Math.sign(b.x)*(tall?.24:.133))
    const ty=h*(tall?(h<680?.306:.253):.204)-Math.sign(b.x)*m*.45
    const x=(1-f)*p.x+f*tx+(reduced?0:Math.sin(t*4)*unit*.18*Math.sin(f*Math.PI))
    const y=p.y+(ty-p.y)*f
    const r=m*(.68+f*.32)
    light(c,x,y,3.25*r,'#ff9c3977')
    lantern(c,x,y,r,0,'#ea4827',b)
  }
  if(rises.size===3&&!reduced){
    fireworks(c,w*.24,h*.216,unit*1.79,age-.42,'#ffb045')
    fireworks(c,w*.728,h*.265,unit*1.34,age-.88,'#7cf2ff')
    fireworks(c,w*.59,h*.162,unit*1.93,age-1.48,'#ffc87f')
  }
}
