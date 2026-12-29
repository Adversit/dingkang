// Ground coordinates, collision and depth stay in engine.js. These are
// local pixel drawings. Every walker has a common point between their feet.
export function walker(c,{direction,moving},color,time,self,reduced,highlight) {
  const side=direction==='left' ? -1 : direction==='right' ? 1 : 0
  const back=direction==='up'
  const frame=moving && !reduced ? Math.floor(time/115)%4 : 0
  const stride=[0,1,0,-1][frame]
  const bob=Math.abs(stride)
  const blink=!reduced && time%4300<105
  const outline='#24233b'
  const hair=self ? '#512f2d' : '#263342'
  const skin='#f6b27c'
  const cap=self ? '#ffc657' : '#c9e6dc'
  const block=(ink,x,y,w,h)=>{
    c.fillStyle=ink
    c.fillRect(x,y,w,h)
  }
  // A foreground building gets a second, brighter silhouette of the body.
  // Its shadow stays on the ground in the original depth pass.
  if(!highlight)block('#28473b38',-7,-1,15,3)
  if(self) {
    c.lineWidth=1.3
    c.strokeStyle='#ffdb65'
    c.beginPath()
    c.ellipse(0,1,11,3,0,0,Math.PI*2)
    c.stroke()
  }
  for(const foot of [-1,1]) {
    const x=foot>0 ? 1 : -4
    const lift=stride===foot ? -2 : 0
    const sweep=side*stride*foot
    block(outline,x+sweep,-7,4,7+lift)
    block(foot>0 ? '#3d5567' : '#4d7288',x+sweep+1,-6,2,5+lift)
    block(outline,x-1+sweep,-2+lift,5,3)
    block('#f7edc7',x-1+sweep,-1+lift,4,1)
    block('#bc6247',x+sweep,-2+lift,3,1)
  }
  c.save()
  c.translate(0,-bob)
  if(side) {
    block(outline,-2-side*6,-14,5,9)
    block('#b86a36',-1-side*6,-13,3,7)
    block('#e8a540',-2-side*6,-11,4,2)
  }
  block(outline,-6,-14,13,10)
  block(color,-5,-13,11,8)
  block('#3c20374a',4,-13,2,8)
  block('#fff1c85e',-4,-11,1,6)
  if(back) {
    block(outline,-4,-13,9,8)
    block('#ae5d32',-3,-12,7,6)
    block('#ffb748',-3,-12,7,2)
    block('#ffe4a2',0,-10,2,2)
  } else if(!side) {
    block('#492f40',-4,-13,2,8)
    block('#492f40',3,-13,2,8)
    block('#f8af4d',-4,-13,1,7)
    block('#f8af4d',3,-13,1,7)
    block('#f9e9be',0,-10,1,5)
    block('#f9e9be',1,-9,2,1)
  }
  for(const arm of [-1,1]) {
    if(arm===side) continue
    const x=side ? (-1+stride*side*2) : arm===1 ? 5 : -7
    const lift=stride===arm ? 1 : 0
    block(outline,x,-12,4,7-lift)
    block(color,x+1,-12,2,4-lift)
    block('#ffca83',x+1,-8-lift,2,2)
  }
  block(outline,-5,-15,11,4)
  block('#ffad36',-5,-14,11,2)
  block('#fff1ac',-3,-14,6,1)
  const knot=side ? -side*5 : -4
  block('#b94128',knot,-12,2,3)
  block('#ffa63e',knot,-12,2,2)
  block(outline,-6,-23,13,10)
  block(outline,-7,-21,15,6)
  block(hair,-6,-22,13,8)
  if(!back) {
    const face=side ? side>0 ? -1 : -6 : -5
    block(skin,face,-21,side ? 8 : 11,7)
    block('#ffdb9b',face+1,-20,side ? 7 : 9,6)
    block(skin,face+1,-15,side ? 6 : 8,1)
    const eyes=side ? [4*side] : [-3,3]
    for(const x of eyes) {
      block('#dd7156',x-1,-16,3,1)
      block(outline,x,-18,1,blink ? 1 : 2)
      if(!blink) block('#fffde4',x,-19,1,1)
    }
    block('#b45244',side*5,-15,1,1)
    block(hair,-6,-21,13,2)
    block(hair,-4+side*3,-20,2,2)
    if(!side) block(hair,2,-20,2,1)
    if(side) block(skin,-side*2,-17,2,2)
  } else {
    block('#394157',-5,-17,10,2)
  }
  // A short brim on the facing side is readable even at walking zoom.
  block(outline,-5,-26,11,6)
  block(outline,-7,-24,15,4)
  block(cap,-5,-25,11,4)
  block(cap,-6,-23,13,2)
  block('#ffffd8',-4,-25,5,1)
  block('#734337',-7+side*2,-21,15,2)
  block(self ? '#fb8c38' : '#6a9c94',-7+side*2,-21,15,1)
  block('#fff4cb',-4+side*3,-23,3,2)
  c.restore()
}

function light(c,x,y,r,alpha) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba(255,188,72,'+alpha+')')
  g.addColorStop(1,'rgba(255,158,60,0)')
  c.fillStyle=g
  c.fillRect(x-r,y-r,r*2,r*2)
}

function kiosk(c,x,title,teal,night) {
  const edge=teal ? '#214552' : '#5e2f3a'
  const paint=teal ? '#176465' : '#9f4142'
  const awning=teal ? '#4b9c93' : '#c94f35'
  const w=122
  c.save()
  c.translate(x-w/2,0)
  c.fillStyle='#6243384d'
  c.fillRect(-4,-65,w+8,72)
  c.fillStyle=edge
  c.fillRect(0,-69,w,69)
  for(let j=0;j<5;j++) {
    const l=4+j*23
    c.fillStyle=night ? '#ffbc6f' : '#6393a0'
    c.fillRect(l,-29,21,25)
    c.fillStyle=night ? '#fff6b4' : '#9cccd0'
    c.fillRect(l+1,-28,18,8)
    c.fillStyle='#57414a'
    c.fillRect(l+1,-17,18,2)
    c.fillRect(l+3,-10-j%2*4,3,7)
    c.fillRect(l+9,-13,5,8)
    c.fillRect(l+15,-11,4,8)
  }
  c.fillStyle=paint
  c.fillRect(0,-67,w,26)
  c.fillStyle='#fbc17a'
  c.fillRect(-2,-70,w+4,3)
  c.fillStyle='#ffe9ad'
  c.font='bold 15px "Microsoft YaHei",sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(title,w/2,-55)
  for(let j=0;j<12;j++) {
    const l=-5+j*11
    c.fillStyle=j%2 ? '#fbe8be' : awning
    c.fillRect(l,-43,11,10)
    c.fillStyle=j%2 ? '#d5b485' : paint
    c.fillRect(l,-33,11,5)
    c.fillRect(l+2,-28,7,2)
  }
  for(const l of [15,106]) {
    c.fillStyle='#68482e'
    c.fillRect(l-6,-12,12,14)
    c.fillStyle='#d67a3b'
    c.fillRect(l-5,-11,10,9)
    c.fillStyle='#2a6847'
    c.fillRect(l-9,-20,18,11)
    c.fillStyle='#66964a'
    c.fillRect(l-5,-23,13,8)
    c.fillStyle='#fff2a5'
    c.fillRect(l-6,-22,4,3)
    c.fillRect(l+3,-16,3,3)
  }
  if(night) {
    light(c,w*.5,-24,95,.17)
    light(c,w*.5,4,74,.25)
  }
  c.restore()
}

export function arcadeDoor(c,q,s,h,night,name) {
  const unit=s/10
  const top=-Math.min(h*.95/unit,240)
  c.save()
  c.translate(q[0],q[1])
  c.scale(unit,unit)
  const wall='#f0d0a1'
  const brass='#c5844c'
  const dusk='#303550'
  const lit=night>.3
  c.fillStyle='#663e4860'
  c.fillRect(-60,top,124,-top+8)
  c.fillStyle=dusk
  c.fillRect(-57,top,114,-top)
  for(let j=0;j<5;j++) {
    const left=-44+18*j
    for(let row=0;row<5;row++) {
      const y=top+3+row*(-top-2)/5
      c.fillStyle=lit ? ['#334360','#445477','#597790','#48668c','#39557a'][j] : ['#577890','#6699b2','#79adbb','#77acb9','#66a0b1'][j]
      c.fillRect(left,y,17,-top/5-2)
      c.fillStyle=lit ? '#ffca791e' : '#cde8e254'
      c.fillRect(left+2,y,4,-top/5-2)
      if(lit && (row*3+j)%4===0) {
        c.fillStyle='#ffdf8e'
        c.fillRect(left+1,y+3,15,5)
      }
    }
  }
  for(const side of [-1,1]) {
    const l=side<0 ? -58 : 46
    c.fillStyle=brass
    c.fillRect(l,top,12,-top)
    c.fillStyle=wall
    c.fillRect(l+1,top,8,-top)
    c.fillStyle='#fff3cc'
    c.fillRect(l+1,top,2,-top)
    for(let i=1;i<10;i++) {
      c.fillStyle='#ac7746'
      c.fillRect(l,top*i/10,10,1)
    }
  }
  // Warm lobby, glazed double doors and a stepped brass canopy.
  c.fillStyle='#8a523b'
  c.fillRect(-42,-57,84,58)
  c.fillStyle=lit ? '#fdae50' : '#87a4ae'
  c.fillRect(-40,-55,80,54)
  c.fillStyle=lit ? '#ffec93' : '#bedbd4'
  c.fillRect(-40,-54,80,13)
  for(let j=0;j<5;j++) {
    c.fillStyle=dusk
    c.fillRect(-41+20*j,-54,3,54)
  }
  c.fillRect(-40,-45,80,3)
  c.fillRect(-40,-3,80,3)
  c.fillStyle=wall
  c.fillRect(-6,-27,2,12)
  c.fillRect(5,-27,2,12)
  c.fillStyle=dusk
  c.fillRect(-61,-68,122,10)
  c.fillStyle=brass
  c.fillRect(-62,-67,124,5)
  c.fillStyle=wall
  c.fillRect(-63,-67,126,2)
  for(let j=-5;j<=5;j++) {
    c.fillStyle=lit ? '#fff3a0' : '#ffdeb1'
    c.fillRect(j*10-1,-61,3,3)
  }
  c.fillStyle=brass
  c.fillRect(-64,top-7,128,10)
  c.fillStyle=wall
  c.fillRect(-65,top-7,130,4)
  if(lit) {
    light(c,0,-45,106,.45)
    light(c,0,8,74,.41)
  }
  if(name.includes('日新')) {
    kiosk(c,-132,'生活服务',true,lit)
    kiosk(c,132,'日新小铺',false,lit)
  }
  c.restore()
}
