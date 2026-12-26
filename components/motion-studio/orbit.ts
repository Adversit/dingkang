type Paint = CanvasRenderingContext2D
type Vec = [number, number, number]
type Point = { x: number; y: number; z: number }
const { cos, sin, exp } = Math

function ease(t: number) {
  const f = Math.max(0, Math.min(1, t))
  return f * f * (3 - 2 * f)
}

const lights = new Map<string, HTMLCanvasElement>()

function lightTexture(color: string) {
  const existing = lights.get(color)
  if (existing) return existing
  const image = document.createElement('canvas')
  image.width = image.height = 256
  const brush = image.getContext('2d',{willReadFrequently:true})!
  const g = brush.createRadialGradient(128,128,0,128,128,128)
  g.addColorStop(0, color)
  g.addColorStop(.19, color + '80')
  g.addColorStop(.58, color + '1a')
  g.addColorStop(1, color + '00')
  brush.fillStyle = g
  brush.fillRect(0,0,256,256)
  lights.set(color,image)
  return image
}

function halo(c: Paint, x: number, y: number, radius: number, color: string, opacity: number, squash = 1) {
  if (!opacity) return
  const alpha = c.globalAlpha
  c.globalAlpha = alpha * opacity
  c.drawImage(lightTexture(color),x-radius,y-radius*squash,2*radius,2*radius*squash)
  c.globalAlpha = alpha
}

function path(c: Paint, vertices: Point[]) {
  c.beginPath()
  c.moveTo(vertices[0].x, vertices[0].y)
  for (let i = 1; i < vertices.length; i++) c.lineTo(vertices[i].x, vertices[i].y)
  c.closePath()
}

function strip(c: Paint, a: Point, b: Point, colors: string[]) {
  const g = c.createLinearGradient(a.x, a.y, b.x, b.y)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function line(c: Paint, a: Point, b: Point, color: string | CanvasGradient, width: number) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.lineTo(b.x, b.y)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

// Each face has a polished perimeter, a bevel and a recessed inner reflection.
function face(c: Paint, plane: (u: number, v: number, depth: number) => Point,
  axis: number, t: number, tint: string, power: number, phase: number) {
  const rim = (s: number, z: number) => [
    plane(-s,-s,z), plane(s,-s,z), plane(s,s,z), plane(-s,s,z)
  ]
  const outer = rim(.5,.5)
  const edge = rim(.462,.5)
  const inner = rim(.421,.471)
  const a = outer[0], b = outer[2]
  const top = axis === 1
  const palette = top
    ? ['#a7eaff','#4574b4','#123569','#061e46','#113e80','#93eaff']
    : axis === 0
      ? ['#6fb9ff','#102b68','#040d28','#061439','#0f3061','#205eb6']
      : ['#3061b5','#071d43','#040b1e','#030817','#071a41','#2c8ec5']
  c.save()
  path(c, outer)
  c.fillStyle = strip(c, a, b, palette)
  c.globalAlpha = .81
  c.fill()
  c.globalAlpha = 1
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4
    path(c,[edge[k],edge[j],inner[j],inner[k]])
    c.fillStyle = strip(c,edge[k],edge[j],['#081839d9','#73adf338','#061430b0','#82faff88'])
    c.fill()
    line(c,inner[k],inner[j],'#8fdbff65',.8)
  }
  // The softbox sweeps over the surface as the camera moves.
  const p = .45 + .68*sin(.92*t+phase+axis*1.8)
  const start = plane(p-.8,-.34,.5), end = plane(p+.8,.34,.5)
  const reflection = c.createLinearGradient(start.x,start.y,end.x,end.y)
  reflection.addColorStop(0,'#aaddff00')
  reflection.addColorStop(.32,'#b5dbff08')
  reflection.addColorStop(.486,top ? '#d6faff73' : '#99dfff36')
  reflection.addColorStop(.49,'#ebffff0a')
  reflection.addColorStop(.525,'#bafaff00')
  reflection.addColorStop(.53,'#daffff35')
  reflection.addColorStop(.542,'#9abbff0d')
  reflection.addColorStop(1,'#27aaff00')
  path(c,outer)
  c.fillStyle = reflection
  c.fill()
  // A second, slightly displaced image of the strip light appears in the cut edge.
  const glint = .5 + .47*sin(phase*2 + t*1.28 + axis)
  for (const [distance, hue] of [[.0,'#79acff'],[.008,'#aefeff'],[.016,'#d6a2ff']] as const) {
    const x = -.425+distance
    const from = plane(x,-.426,.477), to = plane(x,.427,.477)
    const band = c.createLinearGradient(from.x,from.y,to.x,to.y)
    band.addColorStop(0,hue+'00')
    band.addColorStop(glint,hue+'b0')
    band.addColorStop(1,hue+'00')
    line(c,from,to,band,1.25)
  }
  const spot = plane(.5-glint,.463,.5)
  halo(c,spot.x,spot.y,22,'#6ffaff',.22)
  const caustic = plane(-.46,.38,.5)
  const focus = plane(.26,.39,.5)
  const concentration = strip(c,caustic,focus,['#358dff00','#549dff64','#74edff00'])
  c.fillStyle = concentration
  path(c,[caustic,plane(-.22,.34+.055*glint,.5),focus,plane(-.25,.406,.5)])
  c.fill()
  const hot = plane(.31,-.35,.47)
  halo(c,hot.x,hot.y,58,tint,.06+power*.16)
  for (let k = 0; k < 4; k++) {
    const j = (k+1)%4
    path(c,[outer[k],outer[j],edge[j],edge[k]])
    const bright = .5+.5*sin(k*2+axis+phase+t*.84)
    c.fillStyle = strip(c,outer[k],outer[j],['#7db7ec','#194a90','#030a18','#0b254d','#4584be'])
    c.fill()
    c.globalAlpha = bright
    c.fillStyle = strip(c,outer[k],outer[j],['#24508d','#7acbff','#efffff','#4285ce','#091f49','#84dfff'])
    c.fill()
    c.globalAlpha = .53+.47*bright
    line(c,edge[k],edge[j],'#dffeff',.95)
    line(c,outer[k],outer[j],'#e1faff',1.55)
    c.globalAlpha = 1
  }
  c.restore()
}

function product(c: Paint, t: number, zoom: number, accent: string, power: number, seed: number) {
  const yaw = -.96 + 1.66*ease(t/5.85) + .12*ease((t-5)/2.6)
  const pitch = .30 + .25*ease(t/3.5) - .14*ease((t-4.6)/2.75)
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch)
  function project([x,y,z]: Vec): Point {
    const front = z*cy-x*sy
    const depth = y*sp + front*cp
    const scale = zoom * 8 / (8-depth)
    return { x:(x*cy+z*sy)*scale, y:(front*sp-y*cp)*scale, z:depth }
  }
  const pieces = []
  for (let i = 0; i < 8; i++) {
    const signs: Vec = [i&1 ? 1:-1,i&2 ? 1:-1,i&4 ? 1:-1]
    const delay = [0,2,4,6,1,3,5,7][i]*.455
    const travel = 1-ease((t-delay)/1.8)
    const spin = travel*(.18*sin(i+seed)+.14*cos(t+i))
    const center: Vec = [
      signs[0]*(.521+travel*(.51+.14*cos(i+seed))),
      signs[1]*(.521+travel*(.40+.18*sin(i*4+t))),
      signs[2]*(.521+travel*.48)
    ]
    function vertex([x,y,z]: Vec) {
      return project([center[0]+x*cos(spin)+z*sin(spin),center[1]+y,center[2]+z*cos(spin)-x*sin(spin)])
    }
    pieces.push({center,vertex,depth:project(center).z})
  }
  pieces.sort((a,b)=>a.depth-b.depth)
  for (const {center,vertex} of pieces) {
    // Determine the camera-facing side of each axis in the local frame.
    const origin = project(center)
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1,1]) {
        const plane = (u:number,v:number,d:number) => {
          const p: Vec = [0,0,0]
          p[axis] = d*sign
          p[(axis+1)%3] = u*sign
          p[(axis+2)%3] = v
          return vertex(p)
        }
        const a = plane(-.5,-.5,.5), b = plane(.5,-.5,.5), d = plane(-.5,.5,.5)
        if ((b.x-a.x)*(d.y-a.y) >= (b.y-a.y)*(d.x-a.x)) continue
        face(c,plane,axis,t,accent,power,origin.x*.004+origin.y*.002)
      }
    }
  }
  if (power > 0) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1,1]) {
        const p: Vec = [0,0,0]
        p[axis] = sign*1.021
        const a = project(p)
        if (a.z < 0) continue
        for (let j=0;j<3;j++) {
          if (axis===j) continue
          for (const dir of [-1,1]) {
            const q: Vec = [...p]
            q[j] = dir*1.021
            const b = project(q)
            for (const [width,alpha] of [[24,.07],[12,.18],[5,.65],[1.8,.94]]) {
              c.globalAlpha = power*alpha
              line(c,a,b,width<2?'#c6faff':accent,width*zoom/140)
            }
          }
        }
        c.globalAlpha = power
        halo(c,a.x,a.y,zoom*.86,accent,.65)
        halo(c,a.x,a.y,zoom*.23,'#e3ffff',.85)
      }
    }
    c.restore()
  }
}

let softbox: HTMLCanvasElement | undefined

function studioBackground() {
  if (softbox) return softbox
  const image = document.createElement('canvas')
  image.width = 1024
  image.height = 896
  const c = image.getContext('2d',{willReadFrequently:true,alpha:false})!
  c.fillStyle = '#01030a'
  c.fillRect(0,0,1024,896)
  c.translate(512,448)
  c.scale(.5,.5)
  halo(c,0,0,590,'#0c3f93',.8)
  c.rotate(-1.07)
  for (const side of [-1,1]) {
    halo(c,235,side*220,580,'#1455bf',.29,.14)
    halo(c,245,side*246,410,'#6dbdff',.14,.021)
    halo(c,245,side*256,350,'#4b80ef',.15,.006)
  }
  softbox = image
  return image
}

function studio(c: Paint, w: number, h: number, x: number, y: number, floor: number,
  t: number, power: number, accent: string, seed: number) {
  c.drawImage(studioBackground(),x-1024,y-896,2048,1792)
  halo(c,x-60,floor-18,640,'#106be3',.63,.29)
  halo(c,x+30,floor,450,accent,power*.56,.13)
  halo(c,x,floor,336,'#72dfff',.54,.046)
  halo(c,x,floor+3,240,'#000411',.95,.1)
  for (let i=0;i<65;i++) {
    const px = x+sin(i*97+seed)*w*.52
    const py = y+cos(i*46+seed)*h*.43-t*6
    c.globalAlpha = (.4+.36*sin(i+t))*.52
    c.fillStyle = '#8ccbff'
    c.fillRect(px,py,i%3+.5,1)
  }
  c.globalAlpha = 1
  for (let i=0;i<12;i++) {
    const px = x+cos(seed+i*7+t*.6)*152
    const py = floor+sin(i*12+t)*17
    halo(c,px,py,35+34*sin(t+i),'#4bcaff',.33,.044)
  }
}

const surfaces = new WeakMap<Paint,Paint>()

export function orbit(ctx: CanvasRenderingContext2D, seconds: number, data: {
  title: string; signature: string; accent: string; seed: number
}) {
  const {width,height} = ctx.canvas
  let c = surfaces.get(ctx)
  if (!c || c.canvas.width!==width || c.canvas.height!==height) {
    const image = document.createElement('canvas')
    image.width = width
    image.height = height
    c = image.getContext('2d',{alpha:false,willReadFrequently:true})!
    surfaces.set(ctx,c)
  }
  const t = Math.min(7.72,seconds)
  const scale = Math.min(width,height)/720
  const w = width/scale, h = height/scale
  const portrait = h>w
  const {accent,seed} = data
  const reveal = ease((t-4.92)/1.56)
  const x = w*(portrait ? .5 : .5-.244*reveal)
  const y = h*(portrait ? .434-.08*reveal : .457)+5*sin(t*2)
  const zoom = (portrait ? 111 : 99) + 52*ease((t-2.8)/2.13)-17*reveal
  const floor = y+285+(portrait ? 22+25*(1-ease(t/4)) : 0)
  const power = t<5 ? 0 : .58+.42*exp(-3*(t-5))
  c.save()
  c.scale(scale,scale)
  studio(c,w,h,x,y,floor,t,power,accent,seed)
  c.translate(x,y)
  product(c,t,zoom,accent,power,seed)
  if (power) {
    const flash = exp(-3.3*(t-5))
    c.globalCompositeOperation='lighter'
    halo(c,0,0,314,accent,.49*flash)
    halo(c,0,0,650,'#6abcff',.88*flash,.034)
    halo(c,0,0,112,'#ecffff',flash)
    c.globalCompositeOperation='source-over'
  }
  c.restore()
  c.save()
  c.scale(scale,scale)
  // Compress and fade a mirrored sample of the actual frame into the dark floor.
  const pos = Math.round(floor*scale)
  if (pos<height) {
    c.save()
    c.translate(0,floor)
    c.scale(1,-.65)
    c.globalAlpha=.39
    c.drawImage(c.canvas,0,0,width,pos,0,-floor,w,floor)
    c.restore()
    const fade = c.createLinearGradient(0,floor,0,floor+172)
    fade.addColorStop(0,'#01041200')
    fade.addColorStop(1,'#01030a')
    c.fillStyle=fade
    c.fillRect(0,floor,w,h-floor)
  }
  if (t>5.38) {
    const enter = ease((t-5.38)/.9)
    const max = portrait ? w*.89 : w*.465
    c.translate(portrait?w/2:w*.73, (portrait?h*.746:h*.46)+22*(1-enter))
    c.textAlign='center'
    c.textBaseline='middle'
    c.globalAlpha=enter
    const title = data.title.trim() || '点亮新作'
    const fontSize = Math.min(82, max / [...title].length - 4)
    c.font='600 '+fontSize+'px "Microsoft YaHei", sans-serif'
    c.letterSpacing='4px'
    c.fillStyle=strip(c,{x:0,y:-42,z:0},{x:0,y:48,z:0},['#c4e5ff','#ffffff','#9cb8da'])
    c.fillText(title,0,0,max)
    c.globalAlpha=ease((t-5.82)/.95)
    c.font='42px "Microsoft YaHei", sans-serif'
    c.letterSpacing='7px'
    c.fillStyle='#b3cbeb'
    c.fillText(data.signature.trim()||'新品发布',0,94,max*.89)
  }
  c.restore()
  ctx.drawImage(c.canvas,0,0)
}
