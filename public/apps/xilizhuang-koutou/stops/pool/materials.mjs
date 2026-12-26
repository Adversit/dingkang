// All artwork is generated on entry. Grain follows the long axis of each rail.
export function surface(T, width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function grain(c, w, h, strength) {
  const pixels = c.getImageData(0, 0, w, h)
  const data = pixels.data
  let seed = 4129
  for (let i = 0; i < data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    const delta = seed / 2147483648 * strength
    for (let j = 0; j < 3; j++) data[i + j] += delta
  }
  c.putImageData(pixels, 0, 0)
}

export function cloth(c, w, h) {
  c.scale(2, 1)
  const lamp = c.createRadialGradient(512, 480, 70, 512, 480, 675)
  lamp.addColorStop(0, '#289fc5')
  lamp.addColorStop(.62, '#1686b3')
  lamp.addColorStop(1, '#0e557c')
  c.fillStyle = lamp
  c.fillRect(0, 0, h, h)
  c.resetTransform()
  for (let i = 0; i < 80; i++) {
    c.strokeStyle = 'rgba(1,24,47,' + .095 * Math.exp(-i / 18) + ')'
    c.lineWidth = 2
    c.strokeRect(i, i, w - 2 * i, h - 2 * i)
  }
  c.strokeStyle = '#d9ffff38'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(512, 0)
  c.lineTo(512, h)
  c.stroke()
  for (const x of [512, 1536]) {
    c.beginPath()
    c.fillStyle = '#0c3c58ab'
    c.arc(x, 512, 7, 0, 2 * Math.PI)
    c.fill()
  }
  // A woven nap underneath the light.
  c.strokeStyle = '#b6edff0e'
  c.lineWidth = 1
  c.beginPath()
  for (let i = -h; i < w; i += 3) {
    c.moveTo(i, 0)
    c.lineTo(i + h, h)
  }
  c.stroke()
  grain(c, w, h, 16)
}

function carving(c, x, y, color) {
  c.save()
  c.translate(x, y)
  c.fillStyle = c.strokeStyle = color
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(-116, 8)
  c.bezierCurveTo(-30, -26, 29, 28, 116, -9)
  c.stroke()
  for (const side of [1, -1]) {
    c.save()
    c.scale(side, side)
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.ellipse(26 + i * 27, -5 - i, 19, 5, -.58, 0, Math.PI * 2)
      c.fill()
    }
    c.beginPath()
    c.ellipse(12, 12, 6, 10, -.35, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  c.restore()
}

export function walnut(c, w, h) {
  const glaze = c.createLinearGradient(0, 0, 0, h)
  for (const [p, color] of [[0,'#411e12'],[.08,'#c1804c'],[.16,'#844225'],[.59,'#622e19'],[.89,'#a2592a'],[1,'#32190f']]) glaze.addColorStop(p, color)
  c.fillStyle = glaze
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 220; i++) {
    c.strokeStyle = i % 3 ? '#26040629' : '#ffd29c26'
    c.lineWidth = .6 + .48 * Math.cos(i * 32)
    c.beginPath()
    for (let x = 0; x <= w; x += 4) {
      const y = i * .6 + 4 * Math.sin(i * .12 + x * .01) + Math.sin(x * .021 + i * .44) * 2
      c.lineTo(x, y)
    }
    c.stroke()
  }
  for (const y of [15, h - 18]) {
    c.fillStyle = '#3a1b0e'
    c.fillRect(0, y, w, 5)
    c.fillStyle = '#ecc47d'
    c.fillRect(0, y + 2, w, 2)
  }
  for (const x of [375, 649]) {
    carving(c, x, 67, '#eea966')
    carving(c, x, 64, '#391407')
  }
  for (const x of [222, 512, 802]) {
    c.beginPath()
    c.moveTo(x, 41)
    c.lineTo(x + 17, 64)
    c.lineTo(x, 87)
    c.lineTo(x - 17, 64)
    c.closePath()
    c.fillStyle = '#fff1c1'
    c.strokeStyle = '#411808'
    c.lineWidth = 7
    c.stroke()
    c.fill()
  }
  grain(c, w, h, 8)
}

export function ballPaint(number, color) {
  return (c, w, h) => {
    c.fillStyle = color
    c.fillRect(0, 0, w, h)
    for (const x of [w / 4, w * .75]) {
      c.beginPath()
      c.arc(x, h / 2, number ? 76 : 12, 0, Math.PI * 2)
      c.fillStyle = number ? '#fff6dc' : '#c63420'
      c.fill()
      if (!number) continue
      c.fillStyle = '#161320'
      c.font = 'bold 125px Arial'
      c.textAlign = 'center'
      c.fillText(String(number), x, h / 2 + 41)
    }
  }
}

export function shade(c, w, h) {
  const g = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2)
  g.addColorStop(0, '#000615ed')
  g.addColorStop(.46, '#04111eb3')
  g.addColorStop(1, '#03031900')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
