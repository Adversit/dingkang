type Brush = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const { PI, sin, cos, exp } = Math
const tau = 2 * PI

function randomSequence(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

function wash(c: Brush, top: number, bottom: number, ...colors: string[]) {
  const gradient = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function oval(c: Brush, color: Paint, x: number, y: number, rx: number, ry = rx) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.fill()
}

function shape(c: Brush, color: Paint, ...points: number[]) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}

function stroke(c: Brush, color: string, width: number, ...points: number[]) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.stroke()
}

function glow(c: Brush, x: number, y: number, r: number, rgb: string, opacity: number) {
  const light = c.createRadialGradient(x, y, 0, x, y, r)
  light.addColorStop(0, rgb)
  light.addColorStop(.32, rgb + '67')
  light.addColorStop(1, rgb + '00')
  const alpha = c.globalAlpha
  c.globalAlpha *= opacity
  c.fillStyle = light
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.globalAlpha = alpha
}

function star(c: Brush, x: number, y: number, r: number, color: string) {
  shape(c, color, x, y-r, x+r*.14, y-r*.16, x+r*.72, y, x+r*.14, y+r*.16,
    x, y+r, x-r*.14, y+r*.16, x-r*.72, y, x-r*.14, y-r*.16)
}

function town(c: Brush, w: number, horizon: number, random: () => number) {
  const tower = w * .755
  const island = (x: number) => Math.max(0, 1 - Math.abs(x - tower) / (w * .28))
  // Rooflines step down towards the open channel.
  for (let row = 0; row < 3; row++) {
    for (let x = -20; x < w;) {
      const width = 18 + random() * 32
      const hill = Math.max(0, 1 - x / (.32 * w), (x/w-.72)*3.6)
      const y = horizon - 7 - (2-row) * (7+hill*38) - 8 * island(x)
      if (x/w < .3 || x/w > .81 || (row === 2 && x/w > .64)) {
        const top = y - 12 - (hill+.24) * random() * 40
        const ridge = x + width*(.2+random()*.6)
        const roof = top - width*(.16 + random()*.23)
        c.fillStyle = ['#435079','#283b5e','#0c213e'][row]
        c.fillRect(x, top, width, horizon-top)
        c.fillStyle = ['#735778','#754761','#364163','#1b3453'][Math.floor(random()*4)]
        c.fillRect(x, top, ridge-x, y-top)
        shape(c, '#142743', x-3, top+1, ridge, roof, x+width+2, top+1)
        stroke(c, '#ed9988', 1.2, x-3,top, ridge,roof)
        if (random() > .5) {
          c.fillStyle = '#1b2441'
          c.fillRect(x+4, roof-3, 4, top-roof+3)
        }
        for (let a = x+4; a < x+width-3; a += 7) {
          for (let b = top+4; b < y-4; b += 10) {
            const lit = random() < .46
            c.fillStyle = lit ? (random()>.5 ? '#ffd493' : '#f29263') : '#132443'
            c.fillRect(a,b,3,5)
            if (lit) glow(c,a+1,b+2,8,'#ff9948',.32)
          }
        }
      }
      x += width - 1
    }
  }
  // Tall, narrow cypresses and a stone breakwater.
  for (const u of [.032,.06,.17,.19,.685,.702,.808,.83,.95,.984]) {
    const x = u*w, h = 30+random()*61
    shape(c,'#081e35',x-8,horizon,x-6,horizon-h*.6,x,horizon-h,x+5,horizon-h*.56,x+8,horizon)
  }
  shape(c,'#101d36',w*.55,horizon,w*.68,horizon-13,tower,horizon-31,w*.9,horizon-9,w,horizon-22,w,horizon)
  c.fillStyle = '#0a1d33'
  c.fillRect(0,horizon-9,.34*w,10)
  for (let x = 0; x < w; x += 8+random()*17) {
    if (x > .34*w && x < .59*w) continue
    const y = horizon-7-6*random()
    glow(c,x,y,13,'#ff922c',.62)
    oval(c,'#ffe8a0',x,y,1.6)
  }
  c.save()
  c.translate(tower,horizon-19)
  const height = 115
  shape(c,'#ffe1b2',-20,0,-11,-height,11,-height,20,0)
  shape(c,'#d35444',-17,-33,-14,-63,14,-63,17,-33)
  shape(c,'#d35444',-12,-95,-11,-height,11,-height,12,-95)
  shape(c,'#212647af',-1,0,2,-height,11,-height,20,0)
  for (let y = -83; y < 0; y += 28) {
    c.fillStyle = '#19294a'
    c.fillRect(-6,y,5,10)
  }
  c.translate(0,-height)
  c.fillStyle = '#101932'
  c.fillRect(-18,-4,36,6)
  c.fillRect(-12,-24,24,21)
  c.fillStyle = '#ffda7a'
  c.fillRect(-9,-22,18,16)
  shape(c,'#2a1a36',-16,-24,0,-38,16,-24)
  stroke(c,'#19253a',2,0,-47,0,-34)
  stroke(c,'#172444',1,-18,0,-18,-10,18,-10,18,0)
  for (let x = -14; x < 18; x += 5) stroke(c,'#1d2844',1,x,0,x,-10)
  glow(c,0,-14,58,'#ff913e',.75)
  glow(c,0,-14,24,'#ffe877',.85)
  oval(c,'#fffce1',0,-14,5)
  c.restore()
}

function backdrop(c: Brush, w: number, h: number, horizon: number, seed: number) {
  const random = randomSequence(seed)
  const moonX = w*.348, moonY = horizon*.38
  c.fillStyle = wash(c,0,horizon,'#040b27','#0d2956','#165876','#846997','#ffb277')
  c.fillRect(0,0,w,horizon+1)
  glow(c,moonX,moonY,240,'#7de0ff',.28)
  for (let i = 0; i < w*.59; i++) {
    const x = random()*w, y = random()*horizon*.8
    const r = random()
    oval(c,r>.7?'#ffebc7':'#b1eaff99',x,y,.22+r*.85)
    if (r > .972) {
      glow(c,x,y,11,'#99deff',.6)
      star(c,x,y,2+random()*5,'#efffff')
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = random()*w, y = (.44+random()*.46)*horizon
    const span = 20+random()*120
    const high = 2+random()*11
    shape(c,'#efa4a62c',x-span,y+1,x-span*.2,y-3,x+6,y-high,x+29,y-3,x+span,y-3,x+10,y+3)
    stroke(c,'#fbc6b252',.8,x-span*.35,y+2,x+span*.65,y-1)
  }
  const radius = h>w ? 54 : 37
  glow(c,moonX,moonY,radius*2.5,'#fff2b2',.41)
  c.save()
  c.translate(moonX,moonY)
  c.rotate(.42)
  c.fillStyle = '#fff4cb'
  c.beginPath()
  c.arc(0,0,radius,-PI*.5,PI*.5,true)
  c.bezierCurveTo(-radius*.5,radius*.62,-radius*.5,-radius*.62,0,-radius)
  c.fill()
  c.restore()
  for (let i = 0; i < 3; i++) {
    const ridge = [0,horizon]
    for (let x = 0; x < w+20; x += 10) {
      const y = (1-.23*(1-i*.28))*horizon + sin(x*.019+i*2)*18 + sin(x*.041)*6 + random()*7
      ridge.push(x,y)
    }
    shape(c,['#70577a99','#404c79','#283e65'][i],...ridge,w+20,horizon)
  }
  town(c,w,horizon,random)
  // Two moored fishing boats, visible between the houses and the distant hills.
  for (const [offset, size] of [[.257,1],[.315,.63]]) {
    c.save()
    c.translate(w*offset,horizon)
    c.scale(size,size)
    shape(c,'#08162c',-34,-12,31,-9,22,1,-22,1)
    stroke(c,'#e19a58',1.5,-35,-12,31,-9)
    stroke(c,'#091932',2,-5,-11,-5,-80)
    stroke(c,'#17213c',1,-31,-12,-5,-78,26,-11)
    shape(c,'#e26a4a',-5,-78,10,-76,-5,-72)
    c.fillStyle='#101c35'
    c.fillRect(-21,-22,23,11)
    c.fillStyle='#ffd47a'
    c.fillRect(-18,-20,5,5)
    c.fillRect(-10,-20,6,5)
    glow(c,-10,-17,14,'#ffaa3c',.52)
    c.restore()
  }
  c.fillStyle = wash(c,horizon,h,'#2e7d95','#0b5274','#043552','#051c35','#030d21')
  c.fillRect(0,horizon,w,h-horizon)
  // A single reflected skyline provides the colours sampled by the moving ripples.
  c.save()
  c.translate(0,horizon*2)
  c.scale(1,-1)
  c.globalAlpha = .45
  c.drawImage(c.canvas,0,0,c.canvas.width,Math.floor(horizon*c.canvas.width/w),0,0,w,horizon)
  c.restore()
  c.fillStyle = wash(c,horizon,horizon*2,'#00294a00','#0033516e','#04284798','#03213ce6')
  c.fillRect(0,horizon,w,horizon)
  glow(c,w*.33,horizon*1.5,175,'#30b8dd',.24)
  for (const u of [.096,.22,.757,.91]) {
    glow(c,w*u,horizon+14,68,'#ff942c',.27)
  }
  const vignette = c.createRadialGradient(w*.5,h*.46,190,w*.5,h*.46,Math.hypot(w,h)*.54)
  vignette.addColorStop(0,'#01102800')
  vignette.addColorStop(.68,'#03102b24')
  vignette.addColorStop(1,'#010516b0')
  c.fillStyle = vignette
  c.fillRect(0,0,w,h)
  // Ripples move with the reflected skyline. Bake the fine texture once.
  for (let i = 0; i < w*1.4; i++) {
    const depth = random()**1.65
    const x = w*random()
    const y = horizon+(h-horizon)*depth
    const phase = x*.08+y*.4
    const shimmer = (.5+.5*sin(phase))**2
    const width = (2+depth*32)*(.3+random())
    const band = Math.abs(x-w*.34) < (45+depth*82)*random()
    const townLight = x < w*.3 || x > w*.63
    c.globalAlpha = (.15+.7*shimmer)*(1-depth*.86)
    const color = band ? '#91f6ff' : townLight && random()>.54 ? '#ffb565' : i%2 ? '#071e40' : '#42b5cf'
    oval(c,color,x+sin(phase*.42)*9,y,width, .5+depth*1.6)
  }
  c.globalAlpha = 1
}

const layers = new WeakMap<Brush, { seed: number; sky: Brush; frame: Brush }>()

// Both canvases are sampled on every draw. Keep their raster path consistent
// when the host switches between preview, resize and PNG readback.
function surface(width: number, height: number) {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  return image.getContext('2d', {willReadFrequently: true, alpha: false})!
}

function sea(c: Brush, image: HTMLCanvasElement, w: number, h: number, horizon: number, seed: number, t: number) {
  const scale = c.canvas.width / w
  c.drawImage(image,0,0,w,h)
  const random = randomSequence(seed+324)
  for (let i = 0; i < 18; i++) {
    const pulse = Math.max(0,sin(1.8*t+i*11))
    star(c,w*random(),horizon*.55*random(),pulse*4,'#e5faffdc')
  }
  for (let y = horizon; y < h; ) {
    const depth = (y-horizon)/(h-horizon)
    const thickness = 1+depth*9
    const d = (3+depth*19)*(sin(y*.61+t*2.2)+.6*sin(y*.27+t*3))
    c.drawImage(image,0,y*scale,c.canvas.width,thickness*scale,d,y,w,thickness)
    y += thickness
  }
  // Broken chains of warm light beneath buildings and blue light beneath the moon.
  for (const [u,color] of [[.755,'#ffb24e'],[.346,'#acfcff'],[.135,'#ff9556']] as const) {
    for (let j = 0; j < 110; j++) {
      const depth = random()**1.3
      const x = w*u+(random()-.5)*(55+depth*130)
      const y = horizon+(h-horizon)*depth*.7
      const pulse = .5+.5*sin(t*3+j*4)
      c.globalAlpha = (1-depth)*(.15+.8*pulse)
      oval(c,color,x+10*sin(t*2+j),y,1+random()*14,.55+depth)
      if (j%14===0) star(c,x,y,pulse*6,'#fff7dc')
    }
  }
  c.globalAlpha = 1
  const beam = horizon-148
  const tilt = .08+.14*sin(t*1.2)
  const light = c.createLinearGradient(w*.755,beam,w*.14,beam)
  light.addColorStop(0,'#fff8d179')
  light.addColorStop(1,'#ffefbb00')
  shape(c,light,w*.755,beam,w*.14,beam+w*(tilt-.06),w*.14,beam+w*(tilt+.06))
  star(c,w*.755,beam,10+3*sin(t*3),'#fff9ce')
  for (let i = 0; i < 8; i++) {
    const x = w*(.33+i*.031)+t*11
    const y = horizon*.64+sin(i*.75)*13+sin(t+i)*4
    const wing = 2+sin(t*5+i*2)*2.3
    stroke(c,'#101b39',1.6,x-6,y-wing,x-2,y-wing*.68,x,y,x+3,y-wing,x+6,y-wing*.84)
  }
}

function envelope(c: Brush, accent: string, light: number) {
  // All folds meet at the wax seal. The leading point is the pivot at (0, 0).
  c.save()
  c.transform(1,0,-.235,.77,0,0)
  c.translate(-122,60)
  oval(c,'#03132788',-3,61,145,16)
  shape(c,'#996244',-122,-60,122,-60,122,65,-122,65)
  shape(c,wash(c,-60,65,'#e5ab72','#ffefbf'),-122,-60,122,-60,122,60,-122,60)
  shape(c,'#fff5cd',-122,-60,-9,8,-122,60)
  shape(c,'#f9d699',122,-60,10,10,122,60)
  shape(c,'#bf8959',-122,60,0,-10,122,60)
  shape(c,wash(c,0,60,'#e3b177','#fff2c9'),-122,60,0,-7,122,60)
  shape(c,'#63302056',-122,-60,122,-60,5,27)
  shape(c,'#89402266',-122,-60,122,-60,3,22)
  shape(c,wash(c,-60,19,'#fff9d9','#ffe6b0','#efc88d'),-122,-60,122,-60,4,19,-4,19)
  stroke(c,'#fff4c4',2,-121,-59,0,18,121,-59)
  stroke(c,'#bf8944',1,-110,-57,0,12,110,-57)
  stroke(c,'#c08949',1,-116,-46,-116,54,116,54,116,-46)
  for (let i = 0; i < 21; i++) {
    stroke(c,'#d1804857',.65,-114+i*11,-57,-115+i*11,-55)
  }
  // Light catches the paper fibres and folded edge from the right.
  const grain = randomSequence(104)
  for (let i = 0; i < 108; i++) {
    const x = grain()*230-115, y = grain()*104-52
    stroke(c,i%2?'#fffae98f':'#a867361c',.64,x,y,x+grain()*5,y-1)
  }
  stroke(c,'#fff8cc',2,121,-59,121,59,-121,59)
  shape(c,'#bb7c4e',-122,-60,-98,-45,-122,-33)
  shape(c,'#fffdea',-122,-60,-101,-42,-122,-38)
  const sheen = c.createLinearGradient(6,62,122,-60)
  sheen.addColorStop(0,'#fffbd500')
  sheen.addColorStop(1,accent)
  c.globalAlpha = light*.52
  c.fillStyle = sheen
  c.fillRect(-122,-60,244,120)
  c.globalAlpha = 1
  c.translate(0,11)
  oval(c,'#69301f88',1,5,23,23)
  oval(c,'#831e29',0,1,22)
  for (let i = 0; i < 15; i++) oval(c,'#a82632',cos(i*tau/15)*17,sin(i*tau/15)*17,6)
  oval(c,'#f77844',0,-1,18)
  oval(c,'#b02428',0,0,16)
  oval(c,accent+'64',0,0,15)
  for (let i = 0; i < 16; i++) {
    const a = i*tau/16
    oval(c,'#ffcf73',13*cos(a),13*sin(a),.85)
  }
  star(c,0,0,13,'#ffe49a')
  oval(c,'#fff5da',0,0,2)
  c.restore()
}

function pier(c: Brush, x: number, y: number, w: number, accent: string, light: number) {
  c.save()
  c.translate(x,y)
  const length = w-x
  shape(c,'#02102287',22,9,length,-38,length,91,21,64)
  shape(c,'#231b2c',22,6,length,-53,length,9,21,64)
  stroke(c,'#995536',2,21,54,length,0)
  for (let i = 0; i < 5; i++) {
    const a = i*17-40
    shape(c,i%2?'#56343a':'#673c39',0,a,length,a-54,length,a-38,0,a+16)
    stroke(c,'#d48d5a',1.7,0,a,length,a-54)
    stroke(c,'#3f2933',1,12,a+8,length,a-43)
  }
  for (let i = 80; i < length; i += 70) {
    stroke(c,'#241e2d',2,i,-40-i*54/length,i+24,44-(i+24)*54/length)
    oval(c,'#de985b',i+15,23-i*54/length,2.1,1.6)
  }
  const wood = c.createLinearGradient(0,0,58,0)
  const bark = ['#d07e45','#63352d','#402734','#241c2a','#141a29']
  bark.forEach((v,i)=>wood.addColorStop(i/4,v))
  c.fillStyle = wood
  c.fillRect(0,-52,58,145)
  oval(c,wood,29,92,29,9)
  for (let i = 3; i < 57; i += 6) {
    stroke(c,'#100f2299',1.6,i,22,i+sin(i)*2,53,i,88+sin(i)*5)
  }
  oval(c,'#321d26',29,-52,30,9)
  oval(c,'#e29757',29,-54,29,8)
  oval(c,'#97513f',29,-54,24,6)
  c.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const a = -24+i*8
    c.beginPath()
    c.moveTo(-2,a)
    c.quadraticCurveTo(26,a+15,60,a+1)
    c.strokeStyle = '#412433'
    c.lineWidth = 9
    c.stroke()
    c.strokeStyle = '#bd814e'
    c.lineWidth = 6.5
    c.stroke()
    for (let j = 0; j < 10; j++) {
      const b = a+sin(j*.32)*7
      stroke(c,'#f9be71',1.6,j*6-1,b+3,j*6+3,b-2)
    }
  }
  oval(c,'#131321',29,-58,24,7)
  c.translate(29,-95)
  glow(c,0,0,106+64*light,accent,.49+.44*light)
  glow(c,0,0,55,'#ff872d',.72)
  c.fillStyle = '#341e29'
  c.fillRect(-22,-28,44,60)
  c.fillStyle = wash(c,-26,27,'#fa8c32','#fff8b6','#ff992a')
  c.fillRect(-18,-25,36,52)
  oval(c,'#ffffe1',0,5,9,19)
  for (const a of [-1,1]) {
    stroke(c,'#862e18',2,a*18,-25,-a*18,27)
    stroke(c,'#ffb659',1,a*22,-22,a*22,24)
  }
  shape(c,'#171c31',-31,-26,-20,-33,-7,-45,7,-45,20,-33,31,-26)
  stroke(c,'#ffa850',2,-31,-26,0,-31,31,-26)
  oval(c,'#211a29',0,-48,5)
  glow(c,0,1,40+light*34,'#ffde83',.45+light*.55)
  if (light) {
    glow(c,0,0,87,accent,light*.8)
    star(c,0,0,light*51,'#fffada')
  }
  c.restore()
}

function arrival(c: Brush, x: number, y: number, t: number, accent: string, seed: number) {
  if (t < 5) return
  const age = t-5
  const random = randomSequence(seed+34)
  c.save()
  c.translate(x,y)
  glow(c,0,0,110,accent,.9*exp(-age*2))
  for (let i = 0; i < 3; i++) {
    const a = age-i*.22
    if (a < 0 || a > 1.6) continue
    const r = 16+450*(1-exp(-a*1.6))
    c.globalAlpha = (1-a/1.6)**1.45
    c.strokeStyle = i === 1 ? accent : '#fff49b'
    c.lineWidth = 2.8
    c.beginPath()
    c.ellipse(0,0,r,r*.39,0,0,tau)
    c.stroke()
    // Small points of light travel with the wave crest.
    for (let j = 0; j < 66; j++) {
      const angle = j*2.4+.14*a
      const radius = r+13*sin(38*j+a*4)
      const px = cos(angle)*radius, py = sin(angle)*radius*.39
      oval(c,j%2 ? accent : '#ffefaf',px,py,3+2*sin(j),1.2)
      if (j%7 === 0) star(c,px,py,6+4*sin(6*a+j),'#fff9e1')
    }
  }
  for (let i = 0; i < 94; i++) {
    const a = age-random()*.45
    const dx = random()*2-1.25
    const speed = 76+random()*260
    if (a < 0) continue
    const px = dx*speed*(1-exp(-a*1.4))
    const py = -speed*a+110*a*a
    if (py > 22) continue
    c.globalAlpha = (1-smooth(a/2))*(.68+.32*sin(12*a+i))
    const size = 1.3+(i%6)
    if (i%5===0) glow(c,px,py,13,accent,.68)
    star(c,px,py,size,i%3?'#ffebad':accent)
  }
  // A pair of rising trails folds back towards the returning flock.
  for (let i = 0; i < 2; i++) {
    const travel = (age-i*.16)/1.48
    if (travel <= 0 || travel >= 1.28) continue
    for (let j = 0; j < 42; j++) {
      const u = travel-j*.0075
      if (u < 0 || u >= 1) continue
      const px = -(310+i*66)*u
      const py = -200*u-93*sin(PI*u)+i*43*sin(1.4*PI*u)
      c.globalAlpha = (1-smooth((u-.78)/.22))*(1-j/42)
      if (j === 0) {
        glow(c,px,py,21,accent,.9)
        star(c,px,py,10,'#fffce5')
      } else {
        oval(c,j%3 ? '#fff9e4' : accent,px,py+(j%4)*u*1.5,1.8-j*.03)
      }
    }
  }
  c.restore()
}

function titles(c: Brush, w: number, h: number, t: number, title: string, signature: string, accent: string) {
  if (t < 6) return
  const fade = smooth((t-6)/.9)
  c.save()
  c.globalAlpha = fade
  c.fillStyle = wash(c,h*.69,h,'#05122800','#031224b5','#020c1ee6')
  c.fillRect(0,h*.69,w,h*.31)
  c.translate(w/2,h*.861+12*(1-fade))
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fff3cb'
  c.font = 'bold 52px "STKaiti", "KaiTi", "Songti SC", "SimSun", serif'
  c.letterSpacing = '5px'
  c.fillText(title || '一封信入港',0,0,w*.88)
  c.globalAlpha = smooth((t-6.32)/.9)
  c.font = '24px "Microsoft YaHei", sans-serif'
  c.letterSpacing = '4px'
  const text = signature || '北岸'
  const edge = Math.min(w*.3,c.measureText(text).width/2+22)
  const baseline = h>w ? 74 : 53
  c.fillText(text,0,baseline,w*.55)
  for (const sign of [-1,1]) {
    stroke(c,'#f6cf8aa8',1,sign*edge,baseline,sign*(edge+63),baseline)
    star(c,sign*(edge+66),baseline,6,accent)
  }
  c.restore()
}

export function harbor(ctx: CanvasRenderingContext2D, seconds: number, data: {
  title: string; signature: string; accent: string; seed: number
}) {
  const {width,height} = ctx.canvas
  const scale = Math.min(width,height)/720
  const w = width/scale, h = height/scale
  const t = Math.min(seconds,7.65)
  const {accent,seed} = data
  const horizon = h*.383
  const dockX = w*.699, dockY = h*.606
  const contactX = dockX - 6.5
  let pair = layers.get(ctx)
  if (!pair || pair.frame.canvas.width !== width || pair.frame.canvas.height !== height) {
    pair = {seed: NaN, sky: surface(width,height), frame: surface(width,height)}
    pair.sky.scale(scale,scale)
    layers.set(ctx,pair)
  }
  if (pair.seed !== seed) {
    backdrop(pair.sky,w,h,horizon,seed)
    pair.seed = seed
  }
  const c = pair.frame
  c.save()
  c.scale(scale,scale)
  sea(c,pair.sky.canvas,w,h,horizon,seed,t)
  const flash = t<5 ? 0 : .35+.65*exp(-(t-5)*1.7)
  const random = randomSequence(seed+71)
  for (let i = 0; i < 165; i++) {
    const v = random()
    const x = dockX+21+(random()-.5)*(90+v*185)
    const y = dockY+32+v*h*.34
    c.globalAlpha = (1-v)*(.27+.2*sin(i+4*t)+flash*.45)
    oval(c,i%3 ? accent : '#fff49f',x+sin(i+t*2)*12,y,random()*32,1+random()*1.6)
  }
  c.globalAlpha = 1
  const course = (time: number) => {
    const u = Math.max(0,Math.min(1,time/5))
    const f = u*(1.27-.27*u)
    return {
      x: contactX - (contactX-w*(h>w ? .49 : .30))*(1-f),
      y: dockY + (1-f)*(.14*h+sin(u*tau)*29+4*sin(time*4)),
      angle: -.21+.09*sin(u*tau)+.12*u+.032*exp(-3*Math.max(0,time-5))*sin(8*Math.max(0,time-5)),
      size: 1.08-.16*u,
    }
  }
  for (let i = 30; i >= 0; i--) {
    const {x,y,size,angle} = course(t-i*.02)
    c.globalAlpha = (1-i/31)*.7*(1-smooth((t-5)/.6))
    for (const side of [-1,1]) {
      const px = x-(248+side*9)*size-i*1.8
      const py = y+size*(47-246*angle)+side*(34+i*.99)+2*sin(i*.5+3*t)
      oval(c,i%2?'#9adaca':'#e0f7e7',px,py,7+i*.39,1+sin(i+t*5)*.6)
      oval(c,'#96e9f4',px+6*sin(i),py+sin(37*i+t*4)*6,2.2,1.25)
    }
  }
  c.globalAlpha = 1
  const boat = course(t)
  // The pale reflection follows the lower edge rather than the centre of the page.
  for (let i = 0; i < 62; i++) {
    const across = random()*220
    const depth = random()
    const x = boat.x-(across+25)*boat.size+sin(i+4*t)*6
    const y = boat.y+(98-across*boat.angle)*boat.size+depth*49
    c.globalAlpha = (1-depth)*.3
    oval(c,i%4 ? '#ffdb9c' : accent,x,y,4+random()*18,1+depth)
  }
  c.globalAlpha = 1
  arrival(c,contactX,dockY,t,accent,seed)
  c.save()
  c.translate(boat.x,boat.y)
  c.rotate(boat.angle)
  c.scale(boat.size,boat.size)
  envelope(c,accent,flash)
  c.restore()
  pier(c,dockX,dockY,w,accent,flash)
  if (t>=5) {
    const energy = exp(-(t-5)*3)
    glow(c,contactX,dockY,74,accent,energy)
    star(c,contactX,dockY,43*energy,'#ffffea')
  }
  titles(c,w,h,t,data.title,data.signature,accent)
  c.restore()
  ctx.drawImage(c.canvas,0,0)
}
