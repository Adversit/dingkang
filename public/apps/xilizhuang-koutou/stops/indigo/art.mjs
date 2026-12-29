import { distance, nearest, pitch, targets, dialRadius } from './rules.mjs'
import { frameCloth, proof } from './loom.mjs'

const tau = 2 * Math.PI
const white = '#faf5de'
export const dyes = [
  { name: '靛蓝', ink: '#102c68', light: '#225791', dark: '#061d4f' },
  { name: '松青', ink: '#0b4953', light: '#1d7c7b', dark: '#002d39' },
  { name: '黛紫', ink: '#483479', light: '#83659d', dark: '#27174e' },
]

function dot(c, x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = color
  c.fill()
}

function ring(c, x, y, r, width, color, dash = []) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.strokeStyle = color
  c.lineWidth = width
  c.setLineDash(dash)
  c.stroke()
  c.setLineDash([])
}

const cuts = new Map()
function carve(c, path, color, width) {
  if (!cuts.has(path)) cuts.set(path, new Path2D(path))
  if (width) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke(cuts.get(path))
  } else {
    c.fillStyle = color
    c.fill(cuts.get(path))
  }
}

function radial(c, count, draw) {
  c.save()
  for (let i = 0; i < count; i++) {
    c.save()
    draw(i)
    c.restore()
    c.rotate(tau / count)
  }
  c.restore()
}

function flower(c, size, face, ink, kind) {
  const n = [8, 12, 8][kind]
  c.save()
  c.scale(size / 150, size / 150)
  radial(c, n, () => {
    c.save()
    c.rotate(Math.PI / n)
    carve(c, 'M0 -64 Q-24 -97 0 -134 Q24 -97 0 -64', face)
    carve(c, 'M0 -85 V-121', ink, 3)
    dot(c, 0, -143, 4, face)
    c.restore()
    c.scale(8 / n, 1)
    carve(c, [
      'M0 -31 C-23 -50 -46 -102 0 -150 C46 -102 23 -50 0 -31',
      'M0 -31 C-38 -91 -31 -153 0 -148 C31 -153 38 -91 0 -31',
      'M0 -34 Q-46 -79 -32 -115 Q-30 -152 0 -137 Q30 -152 32 -115 Q46 -79 0 -34',
    ][kind], face)
    carve(c, 'M0 -48 Q-24 -93 0 -129 Q24 -93 0 -48', ink)
    carve(c, 'M0 -65 V-113', face, 4)
    dot(c, 0, -121, 3, face)
  })
  dot(c, 0, 0, 47, ink)
  ring(c, 0, 0, 41, 5, face)
  radial(c, 12, () => dot(c, 0, 30, 5, face))
  dot(c, 0, 0, 19, face)
  radial(c, 6, () => dot(c, 0, 11, 3.5, ink))
  dot(c, 0, 0, 5, ink)
  c.restore()
}

// All figure paths face right. The eye and tail cuts stay legible after a quarter turn.
function fish(c, face, ink) {
  carve(c, 'M-78 5 Q-86 -69 -148 -64 Q-110 -37 -124 -9 Q-120 6 -92 13 Q-142 22 -143 75 Q-124 52 -94 56 Q-76 49 -72 25 Z', face)
  carve(c, 'M-82 4 Q-108 -12 -115 -35 M-83 22 Q-107 29 -124 48 M-75 6 L-91 -41 M-76 34 L-94 47', ink, 4)
  carve(c, 'M-55 -21 C-12 -100 16 -92 57 -73 Q30 -60 25 -41 M-49 36 Q-28 89 5 75 L30 45', face)
  carve(c, 'M-31 -47 Q0 -73 26 -72 M-24 54 L-8 69 M-14 54 L2 63', ink, 4)
  carve(c, 'M-84 13 Q-12 -90 91 -43 Q114 -33 137 0 L125 6 L137 11 Q96 63 8 44 Q-38 29 -84 28Z', face)
  carve(c, 'M77 -49 C36 -44 31 20 71 46 M60 -53 Q13 -36 40 38 M-69 15 Q-31 -39 42 -48', ink, 5)
  dot(c, 93, -15, 15, ink)
  dot(c, 94, -16, 10, face)
  dot(c, 98, -17, 6, ink)
  carve(c, 'M83 21 Q101 35 126 9 M88 13 Q104 17 110 10', ink, 3.5)
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < [2,3,4,3][row]; i++) {
      c.save()
      c.translate(17 - i*19 + row%2*8, -26 + row*16)
      carve(c, 'M8 -8 C-8 -16 -11 10 8 8', ink, 4)
      c.restore()
    }
  }
  carve(c, 'M48 21 Q60 36 33 75 Q13 91 -2 85 L3 70 L-12 73 Q14 59 21 35Z', ink)
  carve(c, 'M45 22 Q46 69 7 77 L17 64 L2 67 Q23 48 23 39 Z', face)
  carve(c, 'M35 36 L22 59', ink, 3)
  dot(c, 135, -35, 5, face)
  ring(c, 116, -55, 8, 4, face)
}

function swallow(c, face, ink) {
  carve(c, 'M-43 -8 Q-91 -33 -144 -22 Q-115 -21 -82 -2 Q-130 7 -155 45 Q-92 12 -48 20 L-12 28 L32 4Z', face)
  carve(c, 'M-44 -7 Q-86 -16 -114 -18 M-43 9 Q-88 3 -125 24', ink, 3.4)
  for (const sign of [-1,1]) {
    c.save()
    c.scale(1,sign)
    carve(c, 'M-36 6 Q-70 36 -77 59 L-47 49 L-67 75 L-34 62 L-50 88 L-16 72 Q-45 106 -91 133 Q50 93 56 15 L25 1Z', face)
    carve(c, 'M-43 43 L-1 22 Q-6 46 -35 63 M-23 77 Q10 55 15 22 M-44 107 Q27 69 30 26 M-23 106 Q41 70 42 24', ink, 4)
    for (let i = 0; i < 5; i++) dot(c, -31 + i * 9, 21 - i*2, 3, ink)
    c.restore()
  }
  carve(c, 'M-64 3 Q-28 -32 36 -25 Q74 -49 106 -12 L148 -5 L107 3 Q73 47 -9 27 Q-38 19 -64 3Z', face)
  carve(c, 'M-50 3 Q-4 -29 62 -16 Q51 -5 66 16 Q16 36 -50 3', ink)
  carve(c, 'M-32 3 Q-11 -11 38 -9 Q15 -1 -32 3 M-8 9 Q40 1 50 9 Q33 20 -8 9', face)
  dot(c, 88, -10, 8.5, ink)
  dot(c, 91, -12, 3, face)
  carve(c, 'M76 -19 Q57 4 84 13 M62 -23 Q46 7 66 21', ink, 4)
  for (let i = 0; i < 5; i++) dot(c, 69+i*10, -45-i*6, 6-i*.8, face)
}

export function motif(c, kind, face, ink, blossom) {
  if (kind === 'flower') flower(c, 142, face, ink, blossom)
  if (kind === 'fish') fish(c, face, ink)
  if (kind === 'bird') swallow(c, face, ink)
}

// Block-printed corners, curling stems and a continuous folded-ribbon border.
function block(c, ink, blossom) {
  c.save()
  c.translate(500, 500)
  radial(c, 4, () => {
    c.save()
    c.translate(-500, -500)
    for (const [y,w] of [[23,4], [31,2], [76,3], [86,5]]) {
      c.fillStyle = white
      c.fillRect(y, y, 1000-2*y, w)
    }
    for (let n = 0; n < 14; n++) {
      c.save()
      c.translate(97 + n*62, 54)
      carve(c, 'M-31 0 L0 -16 L31 0 L0 16Z M-18 0 L0 9 L18 0 L0 -9Z', white)
      dot(c, 0, 0, 4.8, white)
      dot(c, -31, -11, 3.8, white)
      dot(c, -31, 11, 3.8, white)
      c.restore()
    }
    c.save()
    c.translate(52,52)
    radial(c,4,()=>carve(c,'M0 4 Q-14 13 0 19 Q14 13 0 4',white))
    c.restore()

    c.translate(208,208)
    flower(c, 77, white, ink, (blossom+1)%3)
    ring(c, 0, 0, 83, 3, white, [1,10])
    // Mirror the two stems along the scarf diagonal.
    for (let i=0; i<2; i++) {
      c.transform(0,1,1,0,0,0)
      carve(c, 'M-103 -104 Q-51 -21 -83 60 C-112 130 9 181 90 123 Q100 115 109 105', white, 4)
      carve(c, 'M-101 -69 Q-65 -31 -101 20 Q-117 -1 -101 -69 M-76 -74 Q-25 -106 16 -105 Q-50 -120 -76 -74', white)
      carve(c, 'M-70 51 Q-78 111 6 115 Q-11 87 -57 85 M-73 111 Q-63 152 -94 195 Q-114 145 -73 111', white)
      carve(c, 'M-63 81 Q-41 100 -9 109 M-84 132 Q-95 156 -91 176', ink, 3)
      carve(c, 'M-32 143 Q-27 186 -75 218 Q-34 168 -66 135 Q-56 138 -32 143 M-1 145 Q43 151 66 164 Q18 176 -1 145', white)
      carve(c, 'M70 48 C28 70 32 114 70 104 C95 95 84 73 69 78 Q61 80 63 87', white, 5)
      dot(c, 63, 88, 6, white)
      for (let j=0; j<12; j++) dot(c, -103+Math.sin(j*.65)*7, 222+j*12, 3+Math.cos(j*.65), white)
    }
    c.rotate(-Math.PI/4)
    carve(c, 'M0 87 Q-53 136 0 203 Q53 136 0 87', white)
    carve(c, 'M0 104 Q-32 136 0 179 Q32 136 0 104', ink)
    dot(c, 0, 139, 9, white)
    c.restore()
  })
  ring(c,0,0,179,4,white)
  radial(c, 40, i => {
    dot(c,0,-164,i%2 ? 3.5 : 6.5,white)
    if (i%2) carve(c, 'M0 -185 Q-16 -193 0 -206 Q16 -193 0 -185',white)
    else {
      dot(c,0,-199,4,white)
      dot(c,0,-207,2.5,white)
    }
  })
  c.restore()
}

export function fabric(width) {
  const image = document.createElement('canvas')
  image.width = image.height = width
  return image
}

// A slightly irregular alternating warp and weft, pigment skips and dye blooms.
function threads() {
  const tile = fabric(256)
  const c = tile.getContext('2d')
  const pixels = c.createImageData(256,256)
  const strand = Array.from({length:256}, () => Math.random()*22)
  for (let y=0; y<256; ++y) {
    for (let x=0; x<256; ++x) {
      const isWarp = ((x >> 2) + (y >> 2)) % 2
      const p = isWarp ? x : y
      const i = (y*256+x)*4
      const light = (p%4 < 2 || Math.random() < .05) ? 254 : 12
      pixels.data[i] = light
      pixels.data[i+1] = light
      pixels.data[i+2] = light
      pixels.data[i+3] = 7 + strand[p] + Math.random()*27
    }
  }
  c.putImageData(pixels,0,0)
  for (let i=0; i<320; ++i) dot(c, Math.random()*256, Math.random()*256, .2+Math.random()*1.6, i%2 ? '#ffffe588' : '#081e489c')
  return tile
}

function paper(c, dye, blossom) {
  const gradient = c.createLinearGradient(0,0,980,832)
  for (const [at, tone] of [[0,'light'],[.18,'ink'],[.38,'light'],[.6,'ink'],[.95,'dark']]) {
    gradient.addColorStop(at,dye[tone])
  }
  c.fillStyle = gradient
  c.fillRect(0,0,1000,1000)
  for (let i=0; i<80; i++) {
    const x = Math.random()*1000
    const y = Math.random()*1000
    const glow = c.createRadialGradient(x,y,0,x,y,30+Math.random()*155)
    glow.addColorStop(0,i%2 ? '#4c97e331' : '#00072449')
    glow.addColorStop(1,'transparent')
    c.fillStyle = glow
    c.fillRect(x-186,y-186,372,372)
  }
  block(c, dye.ink, blossom)
}

function figure(c, slot, face, ink, blossom) {
  c.save()
  c.translate(slot.x,slot.y)
  c.rotate(slot.turn * Math.PI/2)
  const ratio = { flower: 1, fish: .86, bird: .8 }[slot.kind]
  c.scale(ratio,ratio)
  motif(c, slot.kind, face, ink, blossom)
  c.restore()
}

function weave(c, tile) {
  c.save()
  c.globalAlpha = .56
  c.scale(.83,.83)
  c.fillStyle = c.createPattern(tile, 'repeat')
  c.fillRect(0,0,1210,1210)
  c.restore()
  // Narrow white seams and broad folds catch the light across the resist and the dye.
  for (const [x,y] of [[984,16], [-37,980], [705,635]]) {
    const fold = c.createLinearGradient(0,0,x,y)
    for (const [t,a] of [[0,'#0006'],[.016,'#fff1'],[.11,'#fff0'],[.44,'#fff0'],[.497,'#fff2'],[.509,'#06183724'],[.56,'#fff0'],[.89,'#fff0'],[.984,'#ffffff0b'],[1,'#0b1f3340']]) fold.addColorStop(t,a)
    c.fillStyle = fold
    c.fillRect(0,0,1000,1000)
  }
  c.save()
  c.globalAlpha = .65
  c.setLineDash([8,5])
  c.strokeStyle = white
  c.lineWidth = 1.5
  c.strokeRect(10,10,980,980)
  c.restore()
}

function bearing(c, slot, engaged, piece) {
  const aligned = engaged && slot.turn === piece.turn
  const brass = aligned ? '#88ffd4' : '#ffd265'
  const shade = '#061834'
  c.save()
  c.translate(slot.x,slot.y)
  if (engaged) {
    ring(c,0,0,151,25,shade+'dc')
    ring(c,0,0,151,3,'#ffe09590')
    const step = pitch(piece.kind)
    for (let i=0; i<4; i+=step) {
      const a = i*Math.PI/2
      const lit = i===piece.turn
      dot(c,151*Math.cos(a),151*Math.sin(a),lit ? 17 : 6,lit ? '#fffce4' : '#86b0ca')
    }
  }
  c.rotate(slot.turn*Math.PI/2)
  c.translate(dialRadius,0)
  dot(c,1,3,39,shade+'d8')
  dot(c,0,0,33,brass)
  ring(c,0,0,34,3,'#fff6c5')
  carve(c,'M-19 0L18 0 M3 -15 L18 0 L3 15',shade,10)
  c.restore()
}

// Cache the relief once per placement. Dragging redraws only a sprite and the scattered dye.
export function printShop(canvas) {
  const base = fabric(1600)
  const cloth = fabric(1600)
  const piece = fabric(600)
  const wash = fabric(240)
  const mask = wash.getContext('2d',{willReadFrequently:true})
  const tile = threads()
  const stencil = fabric(684)
  const view = canvas.getContext('2d')
  const floor = base.getContext('2d')
  const print = cloth.getContext('2d')
  const shape = piece.getContext('2d')
  for (const c of [view,floor,print,shape]) {
    c.lineCap = c.lineJoin = 'round'
    const scale = c.canvas.width / (c === shape ? 360 : 1000)
    c.scale(scale,scale)
  }

  function prepare(game, dye, refresh = false) {
    if (refresh) paper(floor, dye, game.blossom)
    print.save()
    if (game.border) {
      frameCloth(print,dye,game.border,stencil)
      print.translate(129,129)
      print.scale(.742,.742)
    }
    print.drawImage(base,0,0,1000,1000)
    for (const slot of game.slots) {
      const fixed = game.placed.has(slot.id)
      const aim = !fixed && slot.kind === game.piece.kind
      print.globalAlpha = fixed ? 1 : aim ? .82 : .22
      figure(print, slot, fixed ? white : '#96e5fa', dye.ink, game.blossom)
      if (aim) ring(print, slot.x, slot.y, 151, 4.5, '#c8f8ff',[7,12])
    }
    print.restore()
    weave(print,tile)
    if (!game.piece) return
    shape.clearRect(0,0,360,360)
    const light = shape.createLinearGradient(70,55,215,305)
    light.addColorStop(0,'#fffaad')
    light.addColorStop(.45,'#ffcf55')
    light.addColorStop(1,'#ff9d40')
    figure(shape,{kind:game.piece.kind, x:180,y:180,turn:0}, light, '#713715', game.blossom)
  }

  // Sample the ink plate itself so that settling grains reveal the actual cuts.
  function transfer(slot, dye, grains) {
    const n = wash.width
    mask.clearRect(0,0,n,n)
    mask.drawImage(piece,0,0,n,n)
    mask.globalCompositeOperation = 'source-in'
    mask.fillStyle = dye.ink
    mask.fillRect(0,0,n,n)
    mask.globalCompositeOperation = 'source-over'
    const alpha = mask.getImageData(0,0,n,n).data
    const a = slot.turn * Math.PI/2
    for (let i=0; i<1400; ++i) {
      const px = Math.floor(Math.random()*n)
      const py = Math.floor(Math.random()*n)
      if (alpha[(py*n+px)*4+3] < 190) continue
      const u = px*360/n-180
      const v = py*360/n-180
      const tx = slot.x + u*Math.cos(a) - v*Math.sin(a)
      const ty = slot.y + u*Math.sin(a) + v*Math.cos(a)
      const theta = Math.random()*tau
      const r = 15 + Math.random()*76
      grains.push({tx,ty,x:tx+Math.sin(theta)*r,y:ty+Math.cos(theta)*r,
        life:1, fade:1.25+Math.random()*.8, size:4+Math.random()*5, color: i%4 ? white : '#91dbff'})
    }
  }
  function draw(game, grains, angle, held, impression, editor, dye) {
    if (editor) {
      proof(view,dye,editor,stencil)
      return
    }
    view.drawImage(cloth, 0, 0, 1000,1000)
    if (impression) {
      view.save()
      view.translate(impression.x,impression.y)
      view.rotate(impression.turn * Math.PI/2)
      view.globalAlpha = Math.min(.96,impression.life*1.55)
      view.drawImage(wash,-180,-180,360,360)
      view.restore()
    }
    const p = game.piece
    if (p) {
      const target = nearest(game)
      const near = distance(p, target) <= target.tolerance
      if (game.guiding && !near) {
        view.save()
        view.translate(p.x,p.y)
        view.rotate(Math.atan2(target.y-p.y,target.x-p.x))
        const length = distance(p,target)
        for (let x=150; x<length-10; x+=24) dot(view,x,0,6,'#fff7bb')
        view.translate(length,0)
        carve(view,'M-40 -25 L-5 0 L-40 25','#fff7bb',10)
        view.restore()
      }
      view.save()
      view.translate(p.x,p.y)
      if (!near) {
        const glow = view.createRadialGradient(0,0,10,0,0,177)
        glow.addColorStop(0,'#061437e6')
        glow.addColorStop(.8,'#040e286e')
        glow.addColorStop(1,'#06143700')
        view.fillStyle = glow
        view.fillRect(-180,-180,360,360)
      }
      view.rotate(angle)
      if (near) view.globalAlpha = held ? .84 : .82
      view.drawImage(piece,-180,-180,360,360)
      view.restore()
      if (p.kind !== 'flower') {
        for (const slot of targets(game)) bearing(view,slot,near && slot===target,p)
      } else if (near) ring(view,target.x,target.y,155,8,'#fff49b')
      if (!near) {
        ring(view,p.x,p.y,158,held ? 5 : 3,'#ffd470',[14,18])
        for (let i=0; i<4; i++) {
          const a = i*Math.PI/2
          dot(view,p.x+158*Math.cos(a),p.y+158*Math.sin(a),8,'#ffdd75')
        }
      }
    }
    for (const grain of grains) {
      view.globalAlpha = Math.min(1,grain.life*3)
      dot(view,grain.x,grain.y,grain.size*grain.life,grain.color)
    }
    view.globalAlpha = 1
  }

  function dispose() {
    for (const surface of [base,cloth,piece,tile,wash,canvas,stencil]) surface.width = 0
  }
  return { prepare, draw, dispose, cloth, transfer }
}
