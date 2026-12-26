export const X = 10, Y = 5, R = .33, STEP = 1 / 240
export const pockets = [-X, 0, X].flatMap(x => [-Y, Y].map(y => ({ x, y })))
const inPocket = b => pockets.some(p => distance(p, b) < .77)
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const ball = (x, y) => ({ x, y, vx: 0, vy: 0, sunk: false })

export const layouts = [
  { name:'三球', limit:6, positions:[[-4,-2],[6,3],[-6.4,3.2],[8.5,-2.5]] },
  { name:'五球', limit:8, positions:[[-5,0],[6,2],[-6,3],[-6,-3],[6,-2],[0,-3.3]] },
  { name:'七球', limit:10, positions:[[-4,-2],[6,3],[-6.4,3.2],[8.5,-2.5],[0,3.5],[0,-3.5],[-8,-2.7],[4.2,0]] },
  { name:'一库', limit:3, bank:true, positions:[[-6,-1],[-1.35,-1.78]] }
]

// Solve for the cushion contact with 82% normal restitution.
export const bankMark = { x: -6 * (2*Y-R) / (2*Y-R + .82*(Y-R+1)), y:Y-R }

export function rack(pair = false, level = 0, mirrored = false) {
  if (pair) level = 0
  const layout = layouts[level]
  mirrored = mirrored && level > 0 && !layout.bank
  const game = {
    level, layout, mirrored, balls: layout.positions.map(([x,y]) => ball(mirrored ? -x : x,y)),
    pair, turn: 0, shots: 0, points: [0, 0], rolling: false, over: false,
    angle: Math.atan2(1, 2), scratch: false, gained: 0
  }
  if (layout.bank) game.angle = 1.06
  else if (level) aim(game,game.balls[1].x,game.balls[1].y)
  return game
}

export function strike(game, power) {
  if (game.over || game.rolling) return false
  const cue = game.balls[0]
  cue.vx = power * .25 * Math.cos(game.angle)
  cue.vy = power * .25 * Math.sin(game.angle)
  game.rolling = true
  game.scratch = false
  game.gained = 0
  game.invalidPot = false
  game.rails = 0
  game.hit = false
  game.shots++
  return true
}

// Ray against expanded balls and cushion faces in table coordinates.
export function guide({ balls, angle }) {
  const [cue, ...targets] = balls
  const dx = Math.cos(angle), dy = Math.sin(angle)
  const tx = dx ? ((X - R) * Math.sign(dx) - cue.x) / dx : Infinity
  const ty = dy ? ((Y - R) * Math.sign(dy) - cue.y) / dy : Infinity
  let t = Math.min(tx, ty), hit
  for (const b of targets) {
    if (b.sunk) continue
    const x = b.x - cue.x, y = b.y - cue.y
    const along = x * dx + y * dy
    const h2 = 4 * R * R - (x * dy - y * dx) ** 2
    if (along <= 0 || h2 <= 0) continue
    const near = Math.max(0, along - Math.sqrt(h2))
    if (near < t) { t = near; hit = b }
  }
  const end = { x: cue.x + dx * t, y: cue.y + dy * t }
  const start = hit || end
  const ux = hit ? (hit.x - end.x) / (2 * R) : tx < ty ? -.82 * dx : dx
  const uy = hit ? (hit.y - end.y) / (2 * R) : tx < ty ? dy : -.82 * dy
  let len = hit ? 4.5 : 8
  if (ux) len = Math.min(len, (X * Math.sign(ux) - start.x) / ux)
  if (uy) len = Math.min(len, (Y * Math.sign(uy) - start.y) / uy)
  if (!hit && inPocket(end)) len = 0
  if (!hit && len > 0) {
    const speed = Math.hypot(ux,uy)
    for (const b of targets) {
      if (b.sunk) continue
      const x = b.x - end.x, y = b.y - end.y
      const along = (x*ux + y*uy)/speed
      const h2 = 4*R*R - ((x*uy - y*ux)/speed)**2
      if (along > 0 && h2 >= 0) len = Math.min(len,Math.max(0,along-Math.sqrt(h2))/speed)
    }
  }
  return { end, start, next: { x: start.x + ux * len, y: start.y + uy * len } }
}

// A narrow touch target around a clear pot lines up the ghost ball.
export function aim(game, x, y) {
  const [cue, ...targets] = game.balls
  if (Math.hypot(x - cue.x, y - cue.y) < .1) return
  const raw = Math.atan2(y - cue.y, x - cue.x)
  if (game.layout.bank) {
    game.angle = distance({x,y}, bankMark) < .65 ? Math.atan2(bankMark.y-cue.y,bankMark.x-cue.x) : raw
    return
  }
  const selected = targets.find(b => !b.sunk && distance(b, { x, y }) < .57)
  let closest = selected ? Infinity : .024
  game.angle = raw
  for (const b of targets) {
    if (b.sunk || (selected && selected !== b)) continue
    for (const p of pockets) {
      const d = distance(p, b)
      const nx = (p.x - b.x) / d, ny = (p.y - b.y) / d
      const a = Math.atan2(b.y - 2 * R * ny - cue.y, b.x - 2 * R * nx - cue.x)
      const delta = Math.abs(Math.atan2(Math.sin(a - raw), Math.cos(a - raw)))
      const alignment = nx * Math.cos(a) + ny * Math.sin(a)
      const cost = selected ? d / alignment ** 2 : delta
      if (cost >= closest || alignment < .5) continue
      if (guide({ balls: game.balls, angle: a }).start !== b) continue
      if (targets.some(o => {
        if (o === b || o.sunk) return false
        const k = Math.max(0, Math.min(d, (o.x - b.x) * nx + (o.y - b.y) * ny))
        return Math.hypot(o.x - b.x - k * nx, o.y - b.y - k * ny) < 2 * R
      })) continue
      closest = cost
      game.angle = a
    }
  }
}

function collide(a, b, sound) {
  const d = distance(a, b)
  if (d >= 2 * R || !d) return
  const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d
  const gap = R - d / 2
  a.x -= nx * gap
  a.y -= ny * gap
  b.x += nx * gap
  b.y += ny * gap
  const impulse = .98 * ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny)
  if (impulse <= 0) return
  a.vx -= nx * impulse
  a.vy -= ny * impulse
  b.vx += nx * impulse
  b.vy += ny * impulse
  sound?.('ball', impulse)
  return true
}

export function tick(game, sound) {
  if (!game.rolling) return
  const { balls } = game
  for (const b of balls) {
    if (b.sunk) continue
    b.x += b.vx * STEP
    b.y += b.vy * STEP
    const speed = Math.hypot(b.vx, b.vy)
    if (speed) {
      const scale = Math.max(0, 1 - 6 * STEP / speed)
      b.vx *= scale
      b.vy *= scale
    }
    if (inPocket(b)) {
      b.sunk = true
      b.vx = b.vy = 0
      if (b === balls[0]) game.scratch = true
      else { game.points[game.turn]++; game.gained++ }
      sound?.('pocket', speed)
      continue
    }
    if (Math.abs(b.x) > X - R) {
      b.x = Math.sign(b.x) * (X - R)
      if (b.x * b.vx > 0) {
        if (b === balls[0] && !game.hit) game.rails++
        b.vx *= -.82; sound?.('rail', Math.abs(b.vx)) }
    }
    if (Math.abs(b.y) > Y - R) {
      b.y = Math.sign(b.y) * (Y - R)
      if (b.y * b.vy > 0) {
        if (b === balls[0] && !game.hit) game.rails++
        b.vy *= -.82; sound?.('rail', Math.abs(b.vy)) }
    }
  }
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      if (!balls[i].sunk && !balls[j].sunk && collide(balls[i], balls[j], sound) && i === 0) game.hit = true
    }
  }
  if (balls.some(b => b.vx || b.vy)) return
  game.rolling = false
  if (game.scratch) {
    let x = -4
    while (balls.some(b => !b.sunk && distance(b, { x, y: -2 }) <= R * 2)) x++
    Object.assign(balls[0], ball(x, -2))
  }
  if (game.layout.bank && (!game.gained || game.rails !== 1 || game.scratch)) {
    game.invalidPot = game.gained > 0
    game.balls = game.layout.positions.map(([x,y]) => ball(x,y))
    game.points[0] = game.gained = 0
  }
  game.over = game.shots === game.layout.limit || game.balls.slice(1).every(b => b.sunk)
  if (game.pair && !game.over) game.turn ^= 1
}

export function result({ pair, points: [a, b], shots, layout }) {
  if (pair) return { title: a === b ? '平局' : a > b ? '一号胜' : '二号胜', score: a === b ? 0 : Math.max(a, b) * 100 }
  if (layout.bank) return a ? { title:'一库入袋', score:500 + (3-shots)*50 } : {title:'再试一次',score:0}
  const count = layout.positions.length - 1
  return a === count ? { title: '清台成功', score: count * 100 + (layout.limit - shots) * 50 } : { title: '还差 ' + (count - a) + ' 球', score: 0 }
}
