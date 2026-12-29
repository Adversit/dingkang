import {block, line, oval, polygon, landscape, foliage} from './bird-plates.mjs'
import {pose} from './birdwatch.mjs'

// Crown, crown light, throat, belly, feather dark, feather, feather edge.
const plumage={
  bell:   ['#141b35','#354865','#172639','#fff4cf','#154274','#188ca7','#6bcfc1'],
  apple:  ['#582f27','#bc6636','#533541','#ead196','#6c372d','#bb6738','#f8b862'],
  cloud:  ['#111b3c','#204676','#b5362a','#fff1c7','#1a3058','#2661a1','#65bcc9'],
  wing:   ['#212637','#7989a2','#253145','#f79034','#373854','#5e6985','#d9e6da'],
  blossom:['#273047','#f6e6b7','#bec57e','#fff4cc','#435744','#78883b','#cfca56'],
  dusk:   ['#1d233a','#434c66','#e4c598','#ffedd0','#385390','#598dcc','#9bdbec'],
}
const ink='#16192e'
const cream='#fff6d4'

function wing(c,p,f,far,swallow) {
  // Fold the elbow first, then the wingtip.
  const end=[-20,-9-f*19], join=[-4,-8-f*11]
  const outer=[4,-6]
  const concave=[-8,-3-f*11]
  const points=[outer,join,end,[-15,-6-f*18],[-16,-5-f*16],[-12,-4-f*15],
    [-12,-2-f*14],concave,[-6,1]]
  if(far) {
    polygon(c,p[4],points)
    line(c,ink,...join,...end)
    return
  }
  polygon(c,ink,points)
  polygon(c,p[4],[outer,join,[-17,-8-f*18],[-10,-5-f*15],concave,[-6,1]])
  polygon(c,p[5],[[3,-5],join,[-11,-8-f*15],concave,[-4,1]])
  line(c,p[6],...outer,...join)
  line(c,p[6],...join,-15,-8-f*17)
  for(let i=0;i<3;i++) {
    line(c,swallow ? p[6] : cream,-8,-6-i-f*(12+i),-13,-7-i-f*(14+i))
  }
  line(c,ink,3,-6,...join)
  line(c,ink,...join,...end)
}

function folded(c,p,id) {
  polygon(c,ink,[[3,-1],[-5,-7],[-19,4],[-14,5],[-16,7],[-8,7],[-2,6]])
  polygon(c,p[4],[[2,0],[-5,-6],[-17,4],[-9,4],[-14,6],[-5,5]])
  polygon(c,p[5],[[1,0],[-5,-5],[-15,3],[-5,3],[-9,5],[-4,4]])
  const stripe=id==='bell' || id==='wing' ? cream : p[6]
  line(c,p[6],-6,-5,-15,3,1)
  line(c,p[4],-2,1,-9,4)
  line(c,stripe,-4,-5,-10,1,2)
  line(c,p[6],-6,3,-13,4)
}

function berry(c,x,y) {
  line(c,'#664126',x,y,x+1,y-7)
  oval(c,'#91b939',x+3,y-5,2,1)
  block(c,'#f7c957',x+1,y-6,2)
  oval(c,'#741132',x,y,5)
  oval(c,'#ff3023',x,y-1,4)
  block(c,'#fff0a9',x+1,y-4,2,2)
}

function face(c,p,id,act,singing,blink) {
  const cheek=id==='apple' || id==='blossom'
  oval(c,ink,7,-7,9,9)
  oval(c,p[0],7,-7,8,8)
  oval(c,p[1],6,-12,6,3)
  block(c,p[1],3,-14,5)
  if(id==='blossom') {
    oval(c,cream,4,-11,5,4)
    block(c,ink,7,-11,6,4)
  }
  if(cheek) {
    oval(c,cream,6,-4,5,3)
    oval(c,id==='apple' ? '#59342b' : p[2],5,-4,2,2)
  }
  if(id==='cloud') {
    oval(c,'#ed612e',11,-6,3,5)
    block(c,p[1],10,-13,2)
  }
  oval(c,'#ca8b45',10,-8,3,3)
  oval(c,ink,10,-8,3,2)
  block(c,'#090f24',9,-10,3,5)
  if(blink) {
    block(c,p[0],7,-11,7,7)
    block(c,'#b6bec1',8,-9,5)
    block(c,'#090f24',8,-8,5)
  } else {
    block(c,'#ffffeb',10,-10,2,2)
    block(c,'#68bcce',9,-7)
  }
  const gape=singing ? 7 : 4
  polygon(c,ink,[[14,-9],[21,-6],[14,gape-8]])
  polygon(c,'#ffb344',[[15,-8],[20,-6],[15,-5]])
  block(c,'#fff389',15,-8,2)
  if(singing) {
    polygon(c,'#e76842',[[15,-5],[18,-5],[15,-2]])
    block(c,'#ffa837',15,-2,2)
  }
  if(act && id==='apple') berry(c,20,1)
  if(act && id==='blossom') {
    oval(c,'#981841',4,-17,7,3)
    oval(c,'#fe4776',3,-17,5,2)
    oval(c,'#fe7498',8,-19,3,3)
    line(c,'#fff4d1',9,-20,3,-16,2)
  }
}

function note(c,x,y) {
  for(const [d,color] of [[3,'#62372d'],[1,'#fff49d']]) {
    oval(c,color,x,y,d+1,d)
    line(c,color,x+2,y,x+2,y-8,d)
    line(c,color,x+2,y-8,x+6,y-6,d)
  }
}

function drawBird(c,spot,b) {
  const {id,action}=spot
  const p=plumage[id]
  const flying=action==='duo'
  const spread=action==='stretch' && b.active || flying
  const swallow=id==='cloud'
  const flap=Math.sin(6*b.a+1)
  const singing=id==='bell' && b.active
  const lifted=b.y<238 || flying
  const lift=singing || spread ? -1 : 0
  c.save()
  c.translate(Math.round(b.x/2),Math.round(b.y/2)+lift)
  c.scale(b.side,1)
  if(spread) {
    c.save()
    c.translate(4,-2)
    c.scale(-.75,.82)
    wing(c,p,flap*.76+.24,true,swallow)
    c.restore()
  }
  const tail=swallow ? 30 : id==='bell' || id==='dusk' ? 32 : id==='apple' ? 21 : 24
  const liftTip=(lifted ? 3 : 6)+Math.round(Math.sin(3*b.a)*2)
  const tailColor=id==='wing' ? '#e8641d' : p[5]
  if(swallow) {
    polygon(c,ink,[[-7,-5],[-tail,liftTip-6],[-19,liftTip-5],[-30,liftTip+7],[-6,4]])
    polygon(c,p[5],[[-8,-4],[-26,liftTip-6],[-17,liftTip-5],[-26,liftTip+4],[-7,3]])
    line(c,cream,-18,liftTip-1,-12,liftTip-3)
  } else {
    polygon(c,ink,[[-7,-4],[-tail,liftTip],[-tail+1,liftTip+5],[-22,liftTip+5],[-6,5]])
    polygon(c,tailColor,[[-7,-3],[-tail+1,liftTip+1],[-tail+2,liftTip+4],[-21,liftTip+4],[-6,4]])
    line(c,p[4],-13,2,-tail+3,liftTip+3)
    line(c,p[6],-14,0,-tail+3,liftTip+1)
  }
  if(!flying) {
    for(const x of [-4,3]) {
      const y=(lifted ? 10 : 13)-lift
      line(c,ink,x,6,x-1,y,2)
      block(c,ink,x-3,y,6,2)
      block(c,'#efa155',x+1,y,2)
    }
  }
  const height=flying ? 7 : 10
  oval(c,ink,-1,0,13,height)
  oval(c,p[4],-1,0,12,height-1)
  oval(c,p[3],2,2,9,height-3)
  oval(c,p[2],5,-2,6,5)
  line(c,cream,4,5,8,2)
  block(c,cream,3,6)
  block(c,cream,2,5)
  face(c,p,id,b.active,singing,Math.cos(4*b.a+.7)>.99)
  if(spread) wing(c,p,flying ? flap : .63+.37*flap,false,swallow)
  else folded(c,p,id)
  c.restore()
  if(singing) {
    const rise=Math.round(Math.sin(b.a*4)*2)
    note(c,b.x/2+23, b.y/2-18+rise)
    note(c,b.x/2+34, b.y/2-23-rise)
  }
}

function drift(c,id,t) {
  const snow=id==='wing'
  const family=foliage[id]
  const flakes=snow ? 72 : 28
  for(let j=1;j<flakes;j++) {
    const speed=1+j%3
    const x=(j*131+48*Math.sin(t*6.283+j)+300)%266-12
    const y=(j*29+t*216*speed)%216
    if(snow) block(c,j%2 ? '#fffcee' : '#fefee5bc',x,y,1+j%2,1+j%2)
    else if(id==='dusk' || id==='cloud') {
      if(y<100) continue
      block(c,'#fbd879b8',x,y,2,2)
      block(c,'#fff999',x,y)
    } else {
      const width=Math.round(Math.sin(j+t*18.85)*3)
      block(c,family[4],x,y,width,2)
      block(c,family[5],x+width,y-1,2)
    }
  }
}

export function makeScene(spot,light) {
  const plate=landscape(spot,light)
  const canvas=document.createElement('canvas')
  canvas.width=240
  canvas.height=216
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const companion=spot.action==='duo' ? document.createElement('canvas') : null
  if(companion) companion.height=companion.width=72
  return tick=>{
    const b=pose(spot,tick)
    c.drawImage(plate,0,0)
    drift(c,spot.id,b.a/(2*Math.PI))
    if(b.peer) {
      const small=companion.getContext('2d')
      small.clearRect(0,0,72,72)
      drawBird(small,spot,{...b.peer,x:72,y:72})
      c.drawImage(companion,Math.round(b.peer.x/2)-28,Math.round(b.peer.y/2)-28,56,56)
    }
    drawBird(c,spot,b)
    return canvas
  }
}

export function birdPortrait(spot) {
  const icon=document.createElement('canvas')
  icon.width=62
  icon.height=54
  const frame=pose(spot,0)
  drawBird(icon.getContext('2d'),spot,{...frame,x:69,y:64,side:1,active:spot.id==='wing'})
  icon.setAttribute('aria-hidden','true')
  return icon
}

// A single transparent sprite follows the in-world viewpoint. Tap it to use
// the same finder as the thumb control. No pixels are sampled from the map.
export function worldBird(canvas,spot,tick) {
  const c=canvas.getContext('2d')
  c.clearRect(0,0,80,66)
  const b=pose(spot,tick)
  const flutter=spot.action==='duo'
  const y=flutter ? 76+Math.sin(b.a*2)*10 : 76-(245-b.y)*.39
  drawBird(c,spot,{...b,x:78,y,side:-1})
  if(b.active) {
    const rise=Math.round(Math.cos(b.a*3)*4)
    block(c,'#ffcd4e',10,16+rise,7,3)
    block(c,'#ffcd4e',12,14+rise,3,7)
    block(c,'#ffffad',13,15+rise,1,5)
    block(c,'#ffffad',11,17+rise,5)
  }
}
