// Original low-resolution landscape plates. World goes behind the birds only.
// No frame, player, location history or other players enter these drawing calls.
export function block(c,tint,x,y,w=1,h=1) {
  c.fillStyle=tint
  c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
}

export function line(c,tint,x,y,u,v,width=1) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))))
  c.fillStyle=tint
  const shift=Math.floor(width/2)
  for (let i=0;i<=n;i++) {
    c.fillRect(Math.round(x+(u-x)*i/n)-shift,Math.round(y+(v-y)*i/n)-shift,width,width)
  }
}

export function oval(c,tint,x,y,rx,ry=rx) {
  c.fillStyle=tint
  const radius=Math.ceil(ry)
  for (let j=-radius;j<=radius;j++) {
    const d=Math.round(rx*Math.sqrt(Math.max(0,1-(j/radius)**2)))
    c.fillRect(Math.round(x)-d,Math.round(y)+j,2*d+1,1)
  }
}

export function polygon(c,tint,points) {
  const ys=points.map(p=>p[1])
  const bottom=Math.ceil(Math.max(...ys))
  c.fillStyle=tint
  for (let y=Math.floor(Math.min(...ys));y<bottom;y++) {
    const cuts=[]
    for (let i=0,j=points.length-1;i<points.length;j=i++) {
      const [x1,y1]=points[j], [x2,y2]=points[i]
      if ((y1<=y && y<y2) || (y2<=y && y<y1)) cuts.push(Math.round(x1+(y-y1)*(x2-x1)/(y2-y1)))
    }
    cuts.sort((a,b)=>a-b)
    for (let i=0;i+1<cuts.length;i+=2) c.fillRect(cuts[i],y,cuts[i+1]-cuts[i],1)
  }
}

function stripe(c,top,bottom,colors) {
  const grad=c.createLinearGradient(0,top,0,bottom)
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color))
  c.fillStyle=grad
  c.fillRect(0,top,240,bottom-top)
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}

const tones=[
  {sky:['#589cc0','#9fd9df','#fff4c8','#f3c18f'],orb:'#fffed7',mist:'#fff3cf',mount:['#c5d9c1','#97c2b8','#78a7a0'],glass:['#3e6e88','#5c8ea7','#82afbd','#a5d4d6']},
  {sky:['#685390','#df807d','#ffb779','#fff4b7'],orb:'#fff4ba',mist:'#ffd090',mount:['#d9968b','#ab7a8a','#725777'],glass:['#493d69','#8d617c','#ffad74','#ffde93']},
  {sky:['#142144','#263d72','#5673a0','#c68ba4'],orb:'#fff4ce',mist:'#dacde6',mount:['#686e9b','#534f7d','#323863'],glass:['#222d59','#394c77','#f2a55b','#ffda86']},
]
const green=['#173e44','#20564e','#38805f','#68ac64','#add364','#f0de83']
const red=['#602f42','#913b37','#cd5933','#e58537','#ffb741','#ffdc79']
const pink=['#593856','#934864','#c96f82','#f3949b','#ffb9b6','#ffe0c3']
const spruce=['#182f4d','#254462','#396b81','#6394a3','#b5d3d5','#f7fbec']
const timber=['#372938','#513743','#754b48','#a46c50','#e2a56c']

function sky(c,light,rand,angle) {
  const {sky,orb,mist,mount}=tones[light]
  const moon=light===2
  stripe(c,0,153,sky)
  if (moon) {
    for (let i=0;i<150;i++) {
      const x=rand()*240,y=rand()*92
      block(c,'#fff4dd',x,y)
      if (i%17===0) {
        block(c,'#ffe497ac',x-2,y,5)
        block(c,'#fff7e3ae',x,y-2,1,5)
        glow(c,x,y,8,'#ffdca140')
      }
    }
  }
  const x=angle ? 79 : 165
  const y=moon ? 59 : 72
  glow(c,x,y,84,moon ? '#a6cef566' : '#ffe189c3')
  oval(c,orb,x,y,moon ? 19 : 26)
  if (moon) {
    oval(c,'#e8d9af',x-7,y-5,6)
    oval(c,'#e8d9af',x-2,y-9,5)
    oval(c,'#eee2b7',x+8,y+3,4)
    oval(c,'#efdaa0',x+4,y+10,2)
  }
  for(let n=0;n<10;n++) {
    const left=rand()*290-55
    const top=17+rand()*87
    const length=14+rand()*57
    for (let d=0;d<length;d+=4) {
      const tall=(.32+rand()*.6)*Math.sin(Math.PI*d/length)*9
      block(c,moon ? '#96b4d739' : mist+'80',left+d,top-tall,6,tall)
    }
    block(c,moon ? '#a7c2d967' : '#fff6ccbf',left-8,top,length+18,1)
    block(c,moon ? '#bedbef59' : '#ffe2b3',left+length/2,top+2,length/2,1)
  }
  for(let j=0;j<3;j++) {
    for(let u=0;u<240;u++) {
      const a=u*.041+j*17
      const hill=95+j*13+8*Math.sin(a)+2*Math.sin(a*3)+4*Math.cos(a*2.4)+rand()*2
      block(c,mount[j],u,hill,1,162-hill)
    }
  }
}

function crown(c,x,y,r,colors,rand) {
  // Each canopy has a cool shadow, a sunlit top and clusters of individual leaves.
  oval(c,colors[0],x,y,r*.95,r*.63)
  const parts=13
  for(let j=0;j<parts;j++) {
    const a=j*2*Math.PI/parts
    const px=x+Math.cos(a)*r*.79,py=y+Math.sin(a)*r*.5
    const w=(.2+rand()*.3)*r
    oval(c,colors[1],px,py,w,w*.71)
    oval(c,colors[2],px+1,py-w*.36,w*.94,w*.58)
  }
  for(let j=0;j<r*r*.57;j++) {
    const dx=(rand()-.5)*2,dy=(rand()-.5)*1.39
    if (dx**2+(dy/.69)**2>1) continue
    const px=x+dx*r,py=y+dy*r
    const tint=Math.max(0,Math.min(5,Math.floor(2.1-dy*2.4+dx*.4+rand()*2.1)))
    block(c,colors[tint],px,py,2+rand()*3,1+rand()*2)
    if(j%3===0) block(c,colors[Math.min(5,tint+1)],px+1,py-1,2)
  }
}

function tree(c,x,ground,h,colors,rand) {
  const width=Math.max(2,Math.round(h/13))
  block(c,'#342f3c',x-width/2,ground-h*.74,width,h*.74)
  block(c,'#7d5140',x,ground-h*.62,width*.5,h*.62)
  line(c,'#443342',x,ground-h*.32,x+h*.24,ground-h*.64,Math.ceil(width/2))
  line(c,'#443342',x,ground-h*.46,x-h*.19,ground-h*.65,Math.ceil(width/2))
  crown(c,x,ground-h*.79,h*.35,colors,rand)
  crown(c,x-h*.15,ground-h*.63,h*.29,colors,rand)
  crown(c,x+h*.21,ground-h*.61,h*.24,colors,rand)
}

function lightPost(c,x,y,h,light) {
  block(c,'#252f40',x-2,y-h,5,h)
  block(c,'#76828a',x+1,y-h,1,h)
  block(c,'#282d43',x-4,y-8,9,9)
  block(c,'#212d45',x-8,y-h-13,17,16)
  block(c,light ? '#ffc36e' : '#f5ecd0',x-6,y-h-12,13,12)
  block(c,light ? '#fff7b5' : '#fff8df',x-5,y-h-11,9,8)
  polygon(c,'#25283d',[[x-11,y-h-13],[x-3,y-h-18],[x,y-h-22],[x+11,y-h-13]])
  block(c,'#8d805e',x-11,y-h-14,22)
  if(light) glow(c,x,y-h-7,36,'#ffb44577')
}

function pine(c,x,y,h,rand) {
  block(c,'#283344',x-2,y-h*.4,5,h*.4)
  for(let t=1;t<=5;t++) {
    const top=y-h+t*h*.106-h*.1
    const span=h*t*.047
    polygon(c,spruce[0],[[x,top],[x-span,top+h*.33],[x,top+h*.29],[x+span,top+h*.33]])
    for(let i=0;i<28;i++) {
      const side=(rand()-.5)*2
      const v=.12+.82*rand()
      const tint=side>0 ? 4 : 3
      line(c,spruce[tint],x+v*span*side,top+h*.3*v,
        x+v*span*side*1.25,top+h*.32*v,2)
      if (i%2) block(c,spruce[5],x+v*span*side,top+h*.3*v,3)
    }
  }
}

function school(c,x,top,w,light,rand,winter=false) {
  const glass=tones[light].glass
  const base=winter ? '#a05a48' : '#d8b897'
  const trim=winter ? '#e7c59c' : '#fae2ba'
  const recess=winter ? '#503c48' : '#90645b'
  const mid=x+w*.5
  block(c,base,x,top,w,159-top)
  block(c,recess,x,top,w,5)
  block(c,trim,x-2,top-3,w+4,3)
  for(let t=top+10;t<141;t+=17) {
    block(c,recess,x,t-2,w,1)
    block(c,trim,x,t+10,w,2)
    for(let l=x+3;l<x+w-9;l+=12) {
      block(c,recess,l,t,9,10)
      const tone=Math.floor(rand()*3)
      block(c,glass[tone],l+1,t+1,7,8)
      block(c,glass[Math.min(3,tone+1)],l+1,t+5,7,4)
      block(c,trim,l+4,t+1,1,8)
      block(c,base,l+1,t+2,7,1)
    }
  }
  // Wider central glazed stairwell, copper overhangs and a tiny clock.
  block(c,recess,mid-25,top-13,50,166-top)
  block(c,base,mid-21,top-14,46,166-top)
  block(c,trim,mid-26,top-17,53,3)
  block(c,'#754945',mid-27,top-19,55,2)
  if(winter) {
    polygon(c,'#562938',[[mid-27,top-20],[mid,top-36],[mid+27,top-20]])
    polygon(c,'#ab6850',[[mid-20,top-21],[mid,top-33],[mid+20,top-21]])
    line(c,'#fffce5',mid-30,top-19,mid,top-37,3)
    line(c,'#fffce5',mid,top-37,mid+30,top-19,3)
    block(c,'#fffce5',x-3,top-5,w+6,3)
  }
  for(let d=-17;d<=13;d+=7) {
    block(c,trim,mid+d-1,top+5,7,143-top)
    for(let t=top+6;t<140;t+=10) {
      block(c,glass[d<-3 ? 0 : 1],mid+d,t,6,9)
      block(c,glass[Math.floor(rand()*3)+1],mid+d+1,t+3,4,6)
    }
  }
  oval(c,'#563a42',mid,top-6,8)
  oval(c,'#f6cb7a',mid,top-6,7)
  oval(c,'#ffeac5',mid,top-6,6)
  line(c,'#713c3e',mid,top-6,mid-3,top-9,2)
  line(c,'#713c3e',mid,top-6,mid+4,top-8,2)
  block(c,'#a34035',mid-1,top-7,2,2)
  block(c,trim,mid-31,top+4,62,3)
  block(c,recess,mid-31,top+7,62,2)
  for(let d=-27;d<=27;d+=54) {
    block(c,recess,mid+d-3,top+9,7,145-top)
    block(c,trim,mid+d-2,top+9,6,145-top)
  }
  block(c,recess,mid-33,top+44,66,5)
  block(c,trim,mid-34,top+42,68,3)
  block(c,'#f8efdc',mid-35,top+42,70)
}

function horizon(c,light,rand) {
  for(let i=0;i<17;i++) {
    const x=-10+i*16
    const y=114+rand()*21
    const glass=tones[light].glass
    block(c,tones[light].mount[1],x,y,22,160-y)
    block(c,tones[light].mount[2],x,y,3,160-y)
    block(c,tones[light].mount[0],x-1,y-2,24,2)
    for(let r=0;r<4;r++) {
      for(let d=0;d<4;d++) {
        block(c,glass[rand()>.7 ? 3 : 0],x+4+d*4,y+3+r*5,2,3)
      }
    }
  }
}

function garden(c,family,rand,winter) {
  const pavement=winter ? ['#8cacc2','#eaf6ed'] : ['#a97462','#fbd193']
  stripe(c,147,216,winter ? ['#f9fcef','#9cbacb'] : [family[4],family[1]])
  stripe(c,150,156,pavement)
  polygon(c,pavement[0],[[107,155],[135,155],[207,216],[31,216]])
  polygon(c,pavement[1],[[109,155],[133,155],[199,216],[39,216]])
  for(let i=0;i<215;i++) {
    const x=rand()*240
    const y=154+rand()*62
    const leaf=Math.abs(x-121)>13+(y-153)*1.27
    const color=leaf ? family[Math.floor(rand()*5)] : rand()>.42 ? '#cd80665a' : '#fffdf876'
    block(c,color,x,y,1+rand()*6,1+rand()*1.4)
  }
  for(let d=0;d<3;d++) {
    const x=181+rand()*30
    oval(c,'#302a4642',x,180-d*8,28,2)
  }
}

function bench(c,x,y,light) {
  for(const leg of [x+4,x+38]) {
    block(c,'#312836',leg,y-17,2,20)
    block(c,'#4b3244',leg-2,y-6,2,9)
  }
  for(let d=0;d<3;d++) {
    block(c,'#6b3935',x,y-17+d*3,44,3)
    block(c,light ? '#bf6855' : '#ee9959',x,y-17+d*3,44,1)
  }
  block(c,'#4d2e36',x-1,y-7,46,3)
  block(c,'#f6b052',x-2,y-8,48,1)
}

function branch(c,family,rand) {
  const bark=timber
  // The centred landing surface is shared with the birds' foot positions.
  const limb=[[0,167],[38,154],[61,139],[86,138],[102,139],[153,138],[188,148],[217,173],[240,185]]
  for(let k=0;k<limb.length-1;k++) {
    const [x,y]=limb[k], [u,v]=limb[k+1]
    const w=k<2 || k>5 ? 16 : 10
    line(c,bark[0],x,y+2,u,v+2,w+1)
    line(c,bark[1],x,y+1,u,v+1,w)
    line(c,bark[2],x,y-2,u,v-2,5)
    line(c,bark[4],x,y-4,u,v-4)
    for(let j=0;j<11;j++) {
      const t=rand()
      block(c,bark[Math.floor(rand()*3)+1],x+(u-x)*t,y+(v-y)*t+rand()*5-3,rand()*6+1)
    }
  }
  for(const side of [-1,1]) {
    const root=120+side*51
    line(c,bark[0],root,139,root+side*18,128,4)
    line(c,bark[1],root+side*18,129,root+side*23,103,3)
    line(c,bark[1],root+side*20,117,root+side*38,109,2)
    for(let j=0;j<8;j++) {
      const x=root+side*(17+rand()*19)
      const y=103+rand()*18
      oval(c,family[1],x,y,5,3)
      oval(c,family[j%3+3],x,y-1,4,2)
      block(c,family[5],x,y-3,3)
    }
    if (family===red) {
      for(let j=0;j<5;j++) {
        const x=root+side*(15+rand()*10),y=117+rand()*9
        oval(c,'#7f1c38',x,y,4)
        oval(c,'#f13938',x,y-1,3)
        block(c,'#ffe49a',x+1,y-3,2)
      }
    }
  }
}

export const foliage={bell:green,apple:red,cloud:green,wing:spruce,blossom:pink,dusk:spruce}

export function landscape(spot,light) {
  const canvas=document.createElement('canvas')
  canvas.width=240
  canvas.height=216
  const c=canvas.getContext('2d')
  let seed=1849
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const {id}=spot
  const family=foliage[id]
  const winter=id==='wing'
  const duo=spot.action==='duo'
  sky(c,light,rand,id==='dusk' || id==='blossom')
  if(id==='bell') school(c,16,83,188,light,rand)
  else if(winter) school(c,22,92,212,light,rand,true)
  else {
    horizon(c,light,rand)
    if(duo) school(c,id==='cloud' ? -6 : 147,137,93,light,rand)
  }
  if(light===2) {
    const shade=c.createLinearGradient(0,80,0,152)
    shade.addColorStop(0,'#1b215a00')
    shade.addColorStop(1,'#1b215a80')
    c.fillStyle=shade
    c.fillRect(0,80,240,72)
  }
  garden(c,family,rand,winter)
  for(let i=0;i<18;i++) {
    const x=rand()*240
    if(Math.abs(x-119)<33) continue
    if(winter) pine(c,x,152,18+rand()*34,rand)
    else crown(c,x,145,7+rand()*14,family,rand)
  }
  if(id==='bell') bench(c,149,169,light)
  if(id==='apple') bench(c,50,170,light)
  if(id==='blossom') hedge(c,rand)
  if(winter) {
    for(const [x,h] of [[70,62],[180,87],[45,145],[212,112],[226,150],[27,129]]) {
      pine(c,x,163,h,rand)
    }
  } else {
    const row=['apple','blossom'].includes(id)
    for(const side of [-1,1]) {
      if(row) {
        for(let d=1;d<5;d++) tree(c,120+side*(20+d*15),149+d*5,35+d*19,family,rand)
      }
      const x=120+side*94
      if(id==='cloud' && side<0) continue
      tree(c,x,178,duo ? 76 : id==='bell' ? 116 : 146,family,rand)
      tree(c,x+side*20,196,duo ? 139 : id==='apple' ? 145 : 191,family,rand)
    }
  }
  if(light) block(c,light===2 ? '#121e56a2' : '#b531472d',0,146,240,70)
  if(id==='cloud') {
    pond(c,light,rand)
  } else if(id==='dusk') {
    for(const side of [1,-1]) {
      for(let j=0;j<3;j++) {
        lightPost(c,120+side*(32+j*27),158+j*16,21+j*26,light)
      }
    }
  } else if(winter) {
    stoneFence(c)
  } else {
    if(id!=='blossom') lightPost(c,id==='bell' ? 178 : 49,166,58,light)
    branch(c,family,rand)
  }
  for(const side of [-1,1]) {
    const edge=120+side*109
    if(id==='cloud') {
      crown(c,edge,218,34,family,rand)
      continue
    }
    crown(c,edge,195,58,family,rand)
    crown(c,edge-side*53,215,42,family,rand)
    if(winter) continue
    crown(c,edge,15,duo ? 45 : 85,family,rand)
    if(!duo && id!=='bell') crown(c,edge-side*55,5,49,family,rand)
  }
  if(id==='blossom' || id==='bell') blooms(c,rand,id)
  if(light===1) {
    block(c,'#cc3d5417',0,0,240,216)
    glow(c,167,70,130,'#ff9b5938')
  } else if(light===2) {
    block(c,'#131e6038',0,0,240,216)
    glow(c,85,57,113,'#c2f0ff25')
  } else glow(c,185,35,150,'#fff4b70f')
  const edge=c.createRadialGradient(120,108,65,120,108,154)
  edge.addColorStop(0,'#121c3d00')
  edge.addColorStop(1,'#1122418a')
  c.fillStyle=edge
  c.fillRect(0,0,240,216)
  return canvas
}

function pond(c,light,rand) {
  const glass=tones[light].glass
  const glowX=164
  // A low concrete bank and long broken reflection through the reeds.
  stripe(c,146,216,[glass[0],glass[1],glass[0]])
  block(c,'#59415a',0,145,240,2)
  block(c,glass[3],0,146,240)
  for(let i=0;i<405;i++) {
    const y=147+rand()*66
    const x=rand()*240
    const near=Math.abs(x-glowX)<(6+rand()*(y-132)*.74)
    const color=near ? rand()>.36 ? tones[light].orb : glass[2] : rand()>.65 ? glass[2]+'90' : glass[0]+'6d'
    block(c,color,x,y,2+rand()*11,1)
  }
  for(const x of [155,117,70]) {
    const y=x===70 ? 174 : 184-Math.floor(x/6)
    polygon(c,'#ffdfa1',[[x,y],[x+8,y-9],[x+6,y],[x+13,y-4],[x+9,y+2],[x-5,y+2],[x-10,y-6]])
    polygon(c,'#df5845',[[x-5,y+2],[x+13,y-4],[x+8,y+2]])
    line(c,glass[0],x-5,y+3,x+10,y+3)
  }
  for(let i=0;i<68;i++) {
    const x=rand()*240
    const y=205-9*Math.sin(x*.04)
    const h=8+rand()*(5+Math.abs(x-120)*.26)
    const sway=rand()*13
    line(c,i%2 ? '#152944' : '#472a43',x,y-h,x+sway,y+24,2)
    if(i%4===0) {
      line(c,'#703e3b',x,y-h-6,x+2,y-h+3,3)
      line(c,'#f8ba5e',x-1,y-h-7,x-1,y-h-5)
    }
  }
}

function stoneFence(c) {
  for(let i=0;i<11;i++) {
    const x=18+i*20
    block(c,'#4e6381',x-6,141,12,39)
    block(c,'#8cadc7',x-5,144,7,35)
    block(c,'#d6e4e4',x-5,146,3,30)
    block(c,'#dfe8e3',x-6,169,11,5)
    block(c,'#344f70',x-7,146,14,2)
  }
  for(const y of [134,174]) {
    block(c,'#324669',0,y,240,13)
    block(c,'#7791b2',0,y+3,240,7)
    block(c,'#b7cedc',0,y+4,240,4)
    block(c,'#fffbed',0,y-1,240,4)
    for(let i=0;i<25;i++) block(c,'#fffbed',i*10,y+2,3+i%4,1+i%2)
  }
  for(const x of [44,196]) {
    block(c,'#495478',x-9,125,18,60)
    block(c,'#94b4cd',x-8,126,14,58)
    block(c,'#cae0e9',x-8,125,8,58)
    block(c,'#475977',x-11,122,22,6)
    block(c,'#f8f3dd',x-11,120,22,4)
    oval(c,'#849db4',x,111,10,10)
    oval(c,'#eeeedb',x-2,109,8,7)
    oval(c,'#fffef5',x-1,105,9,5)
  }
}

function blooms(c,rand,kind) {
  const pinkish=kind==='blossom'
  const white=pinkish ? '#ffe8d8' : '#fffbd9'
  for(let i=0;i<(pinkish ? 44 : 22);i++) {
    const x=rand()*240
    const y=rand()>.38 ? 179+rand()*39 : rand()*58
    if(Math.abs(x-120)<(y<60 ? 61 : 41)) continue
    const color=pinkish ? '#ffa1af' : '#ffd45d'
    const size=1+(i%4===1)
    for(let j=0;j<5;j++) {
      const a=j*Math.PI*2/5
      oval(c,j%2===0 ? white : color,x+Math.cos(a)*size*1.6,y+Math.sin(a)*size*1.6,size,size)
    }
    oval(c,pinkish ? '#f97c61' : '#be6022',x,y,1)
  }
}

function hedge(c,rand) {
  for(const side of [-1,1]) {
    const start=120+side*26
    const end=120+side*113
    for(let i=0;i<10;i++) {
      const x=start+side*(i*5+i*i*.52)
      const y=144+i*2+i*i*.44
      line(c,'#753044',x,y-2,x,y+11+i,Math.floor(3+i*.3))
      line(c,'#ffb98b',x+1,y-2,x+1,y+10+i)
    }
    line(c,'#772e43',start,149,end,192,4)
    line(c,'#fa9870',start,148,end,191,2)
    line(c,'#873340',start,155,end,213,3)
    for(let i=0;i<60;i++) {
      const x=rand()*75
      const y=145+x*.8+rand()*18
      oval(c,'#ffcdb3',120+x*side,y,1,1)
    }
  }
}
