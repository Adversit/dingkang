// The valley is an original stage painting. Distances are pictorial, not survey coordinates.
const palettes = [
  {sky:['#f5be8b','#ffe7bb','#fff2c0','#efb580'],mist:'#ffe7bb',sun:'#fff9d9',light:'#ffc677',
   ranges:['#e1a578','#c77d56','#935854','#694556','#384053','#172c3a'],face:'#f4b374',leaf:'#bf5329',river:'#4b7077'},
  {sky:['#94c5bf','#d3e4c7','#ffeac1','#83aba9'],mist:'#dfedd3',sun:'#fff9e0',light:'#ffce84',
   ranges:['#acc1a5','#78a69a','#508389','#316369','#244e53','#132f36'],face:'#b5cb97',leaf:'#83ad6e',river:'#457c79'},
  {sky:['#182548','#41477a','#b77b86','#f7a46e'],mist:'#eeb8ac',sun:'#fff2c2',light:'#ffbc56',
   ranges:['#9c6f85','#705576','#4b456b','#303a5c','#1e2e4e','#101e36'],face:'#ee9075',leaf:'#a64036',river:'#344667'}
]

function random(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}

function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
}
function wash(c,x,y,r,col) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col)
  g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}
function disk(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function polygon(c,col,points) {
  c.fillStyle=col;c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();c.fill()
}
function stroke(c,col,width,points) {
  c.strokeStyle=col;c.lineWidth=width;c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.stroke()
}

// Broad tabular edges, broken into ledges and sunward faces.
function crag(c,w,h,p,rand,index,profile) {
  const shade=p.ranges[index], step=Math.max(2,w/470)
  const pts=[],shards=[]
  let k=1,ledge=0
  for(let x=0;x<w+step;x+=step){
    const u=x/w
    if(k<profile.length-1&&u>profile[k][0])k++
    const [x0,y0]=profile[k-1], [x1,y1]=profile[k]
    const f=Math.min(1,(u-x0)/(x1-x0))
    if(rand()<.22)ledge=(rand()-.5)*.015
    const y=h*(y0+(y1-y0)*f+ledge+Math.sin(x*.082)*.0018+rand()*.003)
    pts.push(x,y)
    if(rand()<.16)shards.push([x,y,step*(1+rand()*8)])
  }
  c.save()
  polygon(c,shade,[0,h,...pts,w,h])
  c.clip()
  for(const [x,y,r] of shards) {
    const d=(.03+rand()*.24)*h
    const side=x>w*.64?1:-1
    polygon(c,rand()<.42?p.face+'52':p.ranges[5]+'29',[x,y-2,x+r,y+3,x+r+side*d*.19,y+d*.73,x+side*d*.16,y+d])
    if(rand()<.65)stroke(c,p.face+'75',.65,[x,y,x+r,y+2,x+r+side*d*.13,y+d*.6])
    for(let i=0;i<4;i++){
      const v=y+d*rand()
      stroke(c,shade+'92',1,[x-2*r,v,x,v-rand()*2,x+r,v])
    }
  }
  c.fillStyle=gradient(c,h*(.2+index*.046),h*.22,[shade+'00',shade+'6e',p.mist+'cf'])
  c.fillRect(0,0,w,h)
  c.restore()
}

function pine(c,x,y,size,col,rand){
  stroke(c,col,size*.065,[x,y,x+size*.038,y-size])
  for(let i=1;i<6;i++){
    const k=i/6,w=size*(.06+.25*k),cy=y-size*(1-k*.82)
    polygon(c,col,[x,cy-size*.2,x-w,cy+rand()*w*.7,x,cy,x+w,cy+rand()*w*.7])
  }
}

function roof(c,x,y,r,p,night){
  c.save();c.translate(x,y);c.scale(r,r)
  c.fillStyle=p.ranges[4]
  c.fillRect(-.75,-.52,1.5,.52)
  c.fillStyle=night?p.light:'#fff0b0'
  for(let i=0;i<4;i++)c.fillRect(-.6+i*.35,-.41,.16,.22)
  polygon(c,p.ranges[5],[-1.15,-.7,-.81,-.66,-.42,-.99,.37,-1.03,.81,-.66,1.15,-.71,.9,-.47,-.92,-.47])
  stroke(c,p.light,.035,[-1.12,-.72,-.78,-.66,-.42,-1,.39,-1.03,.82,-.68])
  if(night)wash(c,0,-.3,1.9,'#ffb94b7d')
  c.restore()
}

function grove(c,w,h,p,rand,right){
  c.save()
  const size=Math.min(w*.42,h*.42)
  c.translate(right?w:0,h*.39)
  c.scale((right?-1:1)*size,size)
  // Crooked trunks and clusters of needles frame the open water.
  const bark=p.ranges[5]
  c.lineCap='round'
  function limb(x,y,dx,dy,depth) {
    const ex=x+dx,ey=y+dy
    const kx=x+dx*.52+rand()*.09,ky=y+dy*.52+.035
    stroke(c,bark,.0037*depth*depth,[x,y,kx,ky,ex,ey])
    stroke(c,p.face+'80',.0018*depth,[x,y-.002*depth*depth,kx,ky-.002*depth*depth,ex,ey])
    if(depth<=2) {
      const count=right?8:14
      for(let j=0;j<count;j++){
        const a=ex+(rand()-.5)*.17,b=ey-rand()*.06
        const r=(.012+rand()*.04)*(right?.8:1)
        c.fillStyle=right?[p.leaf,bark,p.leaf+'d6',p.face][Math.floor(rand()*4)]:[bark,p.ranges[4],bark,p.ranges[5]][Math.floor(rand()*4)]
        c.beginPath();c.ellipse(a,b,r,r*(right?.64:.35),rand()*.6-.3,0,2*Math.PI);c.fill()
        if(rand()<.6)stroke(c,p.face+'84',.003,[a-r*.4,b-r*.3,a+r*.36,b-r*.49])
      }
    }
    if(depth>1) {
      limb(ex,ey,dx*.58+.035,-.04-rand()*.1,depth-1)
      limb(kx,ky,dx*.43-.04,-.07-rand()*.16,depth-1)
    }
  }
  limb(-.12,.46,.28,-.33,4)
  limb(-.1,.34,.22,-.28,3)
  if(!right)limb(-.12,.4,.19,-.55,4)
  c.restore()
}

export function paintValley(c,w,h,tune) {
  const p=palettes[tune],night=tune===2,rand=random(8073)
  const sx=w*.67, sy=h*(night?.229:.245), unit=Math.min(w/780,h/600)
  const r=Math.min(.087*w,.071*h)
  c.fillStyle=gradient(c,0,h*.49,p.sky);c.fillRect(0,0,w,h)
  if(night)for(let i=0;i<170;i++)disk(c,rand()*w,rand()*.28*h,rand()*.96,'#fff2ceaa')
  wash(c,sx,sy,r*3.6,night?'#ffcc816e':'#fff6d9e3')
  disk(c,sx,sy,r,p.sun)
  c.strokeStyle=p.sun+'88';c.lineWidth=.8
  for(const k of [1.13,1.24]){c.beginPath();c.arc(sx,sy,r*k,.07,Math.PI*1.83);c.stroke()}
  for(let i=0;i<25;i++){
    const x=rand()*w,y=h*(.07+rand()*.26),span=(.03+rand()*.17)*w
    for(let j=0;j<6;j++){
      const yy=y+rand()*5*unit
      stroke(c,p.sun+(night?'15':'4c'),rand()*1.6*unit+.2,[x-span*rand(),yy,x,yy-.6*unit,x+span*rand(),yy])
    }
  }
  crag(c,w,h,p,rand,0,[[0,.22],[.12,.25],[.24,.2],[.28,.25],[.36,.24],[.42,.32],[.48,.29],[.51,.306],[.55,.277],[.61,.321],[.7,.29],[.8,.17],[.89,.24],[1,.2]])
  crag(c,w,h,p,rand,1,[[0,.27],[.12,.3],[.2,.265],[.24,.26],[.3,.329],[.38,.309],[.44,.37],[.52,.338],[.59,.38],[.68,.31],[.78,.284],[.84,.278],[.87,.239],[.929,.24],[1,.19]])
  crag(c,w,h,p,rand,2,[[0,.19],[.058,.219],[.091,.278],[.174,.282],[.181,.314],[.216,.322],[.231,.363],[.316,.369],[.4,.423],[.56,.365],[.603,.399],[.72,.347],[.83,.384],[.91,.36],[1,.29]])
  crag(c,w,h,p,rand,3,[[0,.29],[.09,.345],[.16,.37],[.285,.383],[.35,.41],[.44,.42],[.52,.449],[.61,.416],[.74,.404],[.79,.322],[.827,.314],[.84,.288],[.91,.29],[.955,.27],[1,.288]])
  // Mist gathers in the ravine and sunlight follows the river's bends.
  c.fillStyle=gradient(c,h*.35,h*.14,[p.mist+'00',p.mist+'a0']);c.fillRect(0,h*.35,w,h*.2)
  c.fillStyle=gradient(c,h*.46,h*.25,[p.mist,p.river,p.ranges[5]])
  c.fillRect(0,h*.46,w,h*.6)
  for(let i=0;i<1700;i++){
    const t=rand(),x=w*(.55+Math.sin(t*10)*.081+(rand()-.5)*(.062+t*.42)),y=h*(.46+t*.217)
    stroke(c,rand()<.5?p.sun+'67':p.light+'89',.5+rand(),[x,y,x+rand()*w*.03,y])
  }
  for(let j=0;j<5;j++){
    const right=j%2===0
    c.save()
    if(right){c.translate(w,0);c.scale(-1,1)}
    const edge=[.42,.57,.54,.39,.29][j]*w
    const base=(.472+j*.045)*h
    const col=p.ranges[j<2?3:j<4?4:5]
    const top=x=>base-(1-x/edge)*h*(.14+j*.016)-Math.abs(Math.sin(x*.027))*h*.014
    const ridge=[]
    for(let x=0;x<edge;x+=2){
      const y=top(x)
      ridge.push(x,y)
      if(rand()<.46)pine(c,x,y+1,(3+rand()*13)*(j+2)*unit*.52,col,rand)
    }
    polygon(c,col,[0,h,...ridge,edge,base,0,base+.08*h])
    stroke(c,p.light+'80',unit,[0,base+h*.08,edge,base+.002*h,edge*.96,base])
    if(j<3) {
      const size=Math.min(w*.017,h*.024)
      for(const u of [.47,.54,.67,.72,.79,.9]) {
        const x=edge*u
        roof(c,x,top(x)+size*.17,size*(.61+rand()*.73),p,night)
      }
    }
    if(j>1)for(let i=0;i<110;i++){
      const x=rand()*edge*.8,y=top(x)+rand()*h*.18
      disk(c,x,y,Math.min(13,rand()*9*unit),rand()<.2?p.leaf+'6e':p.ranges[5]+'52')
    }
    c.restore()
  }
  grove(c,w,h,p,rand,false);grove(c,w,h,p,rand,true)
  c.fillStyle=gradient(c,h*.36,h*.49,['#0b1c2700','#11253080','#0b1f27d6','#08171c'])
  c.fillRect(0,h*.36,w,h*.64)
  // Fine, deterministic paper tooth. Painted once on resize or tune change.
  for(let i=0;i<w*h*.046;i++){
    c.fillStyle=i%2?'#edd49d12':'#1627230f'
    c.fillRect(rand()*w,rand()*h,.4+rand()*1.3,rand()+.28)
  }
}

function bird(c,x,y,size,wing){
  c.save();c.translate(x,y);c.scale(size,size)
  c.fillStyle='#29303c';c.beginPath();c.moveTo(-1,-wing)
  c.quadraticCurveTo(-.32,-wing*.94,0,0)
  c.quadraticCurveTo(.37,-wing*.76,.95,-wing*.89)
  c.quadraticCurveTo(.4,-wing*.49,.1,.09)
  c.lineTo(.27,.135);c.lineTo(-.32,.21);c.lineTo(-.14,.06)
  c.quadraticCurveTo(-.5,-wing*.61,-1,-wing);c.fill();c.restore()
}

function lantern(c,x,y,s,t){
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  c.rotate(.09*Math.sin(t*1.4))
  wash(c,0,0,48,'#ffbb59b0')
  c.fillStyle='#b73220'
  c.fillRect(-1,12,2,13)
  polygon(c,'#ba4124',[0,20,-3,30,3,30])
  disk(c,0,21,2,'#ffd36f')
  c.fillRect(-8,-16,16,32)
  for(const [size,color] of [[14,'#9f301c'],[12,'#ef5124'],[9,'#ff9637'],[5,'#ffe08a']]){
    c.beginPath();c.ellipse(0,0,size,14,0,0,2*Math.PI);c.fillStyle=color;c.fill()
  }
  c.fillStyle='#803022'
  for(const at of [-16,13]){
    c.fillRect(-8,at,16,3)
    stroke(c,'#ffd889',1.4,[-8,at,8,at])
  }
  c.restore()
}

export function paintAir(c,w,h,tune,time,waves,lit) {
  c.clearRect(0,0,w,h)
  const s=Math.min(w/650,h/500)
  const t=time/1000
  for(let i=0;i<8;i++){
    const x=w*(.60-.044*i+.048*Math.sin(t*.19+i*.31))
    const y=h*(.262+.022*Math.cos(i*1.43+t*.36)+.013*Math.sin(t*.48+i))
    bird(c,x,y,(7+i%4*1.8)*s,.38+.39*Math.sin(t*3.7+i*1.3))
  }
  if(tune===1){
    for(let i=0;i<96;i++){
      const x=(i*541.71%w),y=((i*117+t*155)%(h*.65))
      stroke(c,'#eafaf763',.75,[x,y,x-3*s,y+10*s])
    }
  } else {
    for(let i=0;i<46;i++){
      const x=(.5+.47*Math.sin(i*55+t*.042))*w,y=(.53+.22*Math.sin(i*23+t*.19))*h
      disk(c,x,y,s*(1.4+Math.sin(i+t*1.7)),'#ffe899a8')
    }
  }
  // One lantern rises over the pass for each completed phrase.
  for(let i=0;i<lit;i++){
    const x=w*[.345,.655,.5][i]
    const y=h*(i===2?.375:.346)+Math.sin(t*1.37+i*1.9)*4*s
    lantern(c,x,y,s,t+i)
  }
  for(const wave of waves){
    const age=(time-wave.start)/1450
    if(age<0||age>=1)continue
    const col=wave.wrong?'#ff9477':wave.left?'#a4fff3':'#ffda80'
    const x=wave.x+(.56*w-wave.x)*age
    const y=wave.y+(h*.325-wave.y)*(1-(1-age)**2)
    c.globalAlpha=(1-age)**.8
    c.strokeStyle=col
    for(let i=0;i<3;i++){
      const u=age-i*.085
      if(u<0)continue
      c.lineWidth=(1-u)*2+.4;c.beginPath()
      c.ellipse(x,y,(15+u*159)*s,(10+u*37)*s,0,0,Math.PI*2);c.stroke()
    }
    wash(c,x,y,40*s,col+'ab')
    disk(c,x,y,3*s,'#fffcea')
  }
  c.globalAlpha=1
}
