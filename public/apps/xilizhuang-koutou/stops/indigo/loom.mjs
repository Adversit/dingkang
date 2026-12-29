// Store half of each hand-drawn mark. Public studio coordinates are 0..1000.
// The stencil is the central square. A dot remains a dot when the hand barely moves.
export const maxStrokes = 12
export const maxSamples = 96
export const motifNames = ['空白','枣花','水纹','燕尾']
export const inside = at => Math.max(Math.abs(at.x-500),Math.abs(at.y-500)) <= 320

export function draftBorder(current) {
  // Completed strokes are immutable. The open draft owns its undo history.
  return current ? { ...current, lines: [...current.lines] } : { preset:0, repeats:6, lines:[] }
}

export function appliedBorder(draft) {
  return draft.preset || draft.lines.length ? draftBorder(draft) : null
}

export function sample(line, at) {
  const x = Math.min(100,Math.round(Math.abs(at.x-500)/2.8))
  const y = Math.max(-100,Math.min(100,Math.round((at.y-500)/2.8)))
  const prev = line.at(-1)
  if (prev && Math.hypot(x-prev[0],y-prev[1]) < 3) return
  if (line.length === maxSamples) {
    // Decimate the older half to retain endpoints and keep the fresh stroke responsive.
    for (let i=1; i<maxSamples/4; i++) line[i] = line[i*2]
    line.splice(maxSamples/4,maxSamples/4)
  }
  line.push([x,y])
}

export function addStroke(draft, line) {
  if (!line.length || draft.lines.length >= maxStrokes) return false
  draft.lines.push(line)
  return true
}

const wax = '#fff6d8'
const motifs = [
  '',
  // One half of a bloom, rippled water and the folded wings of a swallow.
  'M0 -95 Q47 -50 0 -14 M9 -9 Q44 -79 91 -66 Q89 -21 23 1 Q63 3 88 25 Q45 44 8 18 M0 35 Q48 64 0 96 M26 49 L49 63',
  'M0 83 Q23 42 64 54 Q33 19 0 43 M0 9 C47 -13 66 27 89 15 C69 -10 83 -47 43 -56 C11 -65 5 -21 32 -21 Q51 -23 40 -36 M0 -84 Q55 -101 84 -64',
  'M0 -34 Q16 -44 32 -19 C43 -41 66 -71 96 -84 Q92 -15 38 8 L63 84 Q13 63 0 12 M32 -6 Q56 -14 69 -38 M0 -50 L0 -68',
]

function dot(c,x,y,r) {
  c.beginPath()
  c.arc(x,y,r,0,Math.PI*2)
  c.fill()
}

function stroke(c, line) {
  const [[x,y]] = line
  if (line.length===1) return dot(c,x,y,10)
  c.beginPath()
  c.moveTo(x,y)
  for (let i=1; i<line.length-1; i++) {
    const [u,v] = line[i]
    const [p,q] = line[i+1]
    c.quadraticCurveTo(u,v,(u+p)/2,(v+q)/2)
  }
  c.lineTo(...line.at(-1))
  c.stroke()
}

function stencil(tile, draft, tracing) {
  const c = tile.getContext('2d')
  const scale = tile.width / 228
  c.setTransform(scale,0,0,scale,tile.width/2,tile.height/2)
  c.clearRect(-114,-114,228,228)
  c.lineCap = c.lineJoin = 'round'
  const pattern = draft.preset ? new Path2D(motifs[draft.preset]) : null
  for (let i=0; i<2; i++) {
    c.fillStyle = c.strokeStyle = wax
    if (pattern) {
      c.lineWidth = 11
      c.stroke(pattern)
    }
    c.lineWidth = 14
    for (const line of draft.lines) stroke(c,line)
    if (tracing) {
      c.fillStyle = c.strokeStyle = '#ffd374'
      stroke(c,tracing)
    }
    c.scale(-1,1)
  }
}

function selvage(c,dye,draft,tile) {
  const pitch = 748/draft.repeats
  const size = Math.min(108,pitch*.9)
  c.save()
  const bath = c.createLinearGradient(85,0,940,840)
  for (const [t,color] of [[0,dye.dark],[.3,dye.ink],[.61,dye.light],[.87,dye.ink],[1,dye.dark]]) {
    bath.addColorStop(t,color)
  }
  c.fillStyle = bath
  c.fillRect(0,0,1000,1000)
  c.lineWidth = 3
  c.strokeStyle = c.fillStyle = wax
  c.strokeRect(14,14,972,972)
  c.strokeRect(118,118,764,764)
  c.lineWidth = 1.5
  c.strokeRect(123,123,754,754)
  c.imageSmoothingQuality = 'medium'
  for (let side=0; side<4; side++) {
    c.save()
    c.translate(66,66)
    c.rotate(Math.PI/4)
    c.lineWidth = 4
    c.strokeRect(-31,-31,62,62)
    c.fillRect(-9,-9,18,18)
    for (let j=0; j<4; j++) {
      dot(c,21,0,4.5)
      c.rotate(Math.PI/2)
    }
    c.restore()
    for (let i=0; i<=draft.repeats; i++) {
      const x = 126+i*pitch
      dot(c,x,66,5)
      dot(c,x,49,2)
      dot(c,x,83,2)
      if (i<draft.repeats) c.drawImage(tile,x+(pitch-size)/2,66-size/2,size,size)
    }
    c.translate(1000,0)
    c.rotate(Math.PI/2)
  }
  c.restore()
}

export function frameCloth(c,dye,border,tile) {
  stencil(tile,border)
  selvage(c,dye,border,tile)
}

export function proof(c,dye,editor,tile) {
  stencil(tile,editor.draft,editor.mark?.points)
  selvage(c,dye,editor.draft,tile)
  c.save()
  // Keep the tracing paper, construction points and live copper guide out of the export.
  const sky = c.createRadialGradient(500,500,40,500,500,460)
  sky.addColorStop(0,dye.light)
  sky.addColorStop(1,dye.dark)
  c.fillStyle = sky
  c.fillRect(129,129,742,742)
  c.lineWidth = 3
  c.strokeStyle = wax+'88'
  c.setLineDash([7,12])
  c.strokeRect(180,180,640,640)
  c.fillStyle = wax+'55'
  for (let x=220; x<=780; x+=70) {
    for (let y=220; y<=780; y+=70) dot(c,x,y,3)
  }
  c.strokeStyle = '#ffca79b0'
  c.beginPath()
  c.moveTo(500,150)
  c.lineTo(500,850)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = '#ffcf7d'
  for (const y of [155,845]) {
    c.save()
    c.translate(500,y)
    c.rotate(Math.PI/4)
    c.fillRect(-9,-9,18,18)
    c.restore()
  }
  c.drawImage(tile,500-114*2.8,500-114*2.8,228*2.8,228*2.8)
  if (editor.cursor) {
    const {x,y} = editor.cursor
    c.lineWidth = 8
    c.beginPath()
    c.arc(x,y,31,0,Math.PI*2)
    c.strokeStyle = '#131a36'
    c.stroke()
    c.lineWidth = 5
    c.strokeStyle = '#ffe485'
    c.stroke()
    dot(c,x,y,5)
  }
  c.restore()
}
