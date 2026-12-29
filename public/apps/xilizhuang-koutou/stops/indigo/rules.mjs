// Cloth coordinates always span 1000 × 1000, including for a local print.
/** @type {[kind:string, x:number, y:number, turn:number, tolerance:number][]} */
const plan = [
  ['flower', 500, 500, 0, 124],
  ['fish',   500, 225, 0, 96],
  ['fish',   500, 775, 2, 96],
  ['bird',   225, 500, 3, 76],
  ['bird',   775, 500, 1, 76],
]
const starts = [[275, 700], [225, 228], [772, 750], [750, 235], [228, 754]]
// The fish use quarter turns, the smaller feather cuts use eighth turns.
const twists = [
  [0, 1, -1, -1, -2],
  [0, -1, 2, -3, 1],
  [0, 2, 1, 2, -3],
]
export const pitch = kind => kind === 'bird' ? .5 : 1
export const dialRadius = 158

export function stepsToFit(piece, slot) {
  if (piece.kind === 'flower') return 0
  const n = (slot.turn - piece.turn + 4)%4
  return (n > 2 ? n-4 : n)/pitch(piece.kind)
}

function rotate(x, y, turns) {
  for (let i = 0; i < turns; i++) [x, y] = [1000 - y, x]
  return { x, y }
}

function supply(game) {
  const index = game.placed.size
  if (index === plan.length) return null
  const { round, slots } = game
  const remaining = slots.find(t => t.kind === slots[index].kind && !game.placed.has(t.id))
  const turn = (4 + remaining.turn + twists[round % 3][index] * pitch(remaining.kind)) % 4
  return { ...rotate(...starts[index], round % 4), kind: slots[index].kind, turn }
}

export function newCloth(round = 0) {
  const slots = plan.map(([kind, x, y, turn, tolerance], id) => ({
    id, kind, ...rotate(x, y, round % 4), tolerance,
    turn: (turn + round + (id && round % 2 ? 2 : 0)) % 4,
  }))
  const game = {
    round, slots, placed: new Set(), misses: 0, hints: 0, guiding: false,
    blossom: round % 3, sweeps: 0, border: null,
  }
  game.piece = supply(game)
  return game
}

export const score = game => Math.max(500, 1000 - 20 * game.misses - 30 * game.hints)
export const targets = game => game.slots.filter(t => !game.placed.has(t.id) && t.kind === game.piece?.kind)
export const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y)

export function guide(game) {
  if (!game.piece || game.guiding) return
  game.guiding = true
  game.hints++
}

export function move(game, x, y) {
  if (!game.piece) return
  game.piece.x = Math.min(842, Math.max(158, x))
  game.piece.y = Math.min(842, Math.max(158, y))
}

export function nearest(game) {
  return targets(game).sort((a,b) => distance(a,game.piece) - distance(b,game.piece))[0]
}

// The visible arrow projects beyond the shadow. Its entire disc belongs to that stamp.
export function hitTarget(game, at) {
  return targets(game).find(slot => {
    if (distance(slot,at) <= 150) return true
    if (slot.kind === 'flower') return false
    const angle = slot.turn*Math.PI/2
    return Math.hypot(at.x-slot.x-dialRadius*Math.cos(angle), at.y-slot.y-dialRadius*Math.sin(angle)) <= 48
  })
}

// A finger can pick up a loose stamp, or turn it directly from a matching shadow.
export function grip(game, at) {
  const piece = game.piece
  if (!piece) return null
  const pivot = piece.kind === 'flower' ? null : hitTarget(game,at)
  const anchor = pivot ?? (distance(at,piece) <= 160 ? piece : at)
  return {
    start: at, original: { ...piece }, moved: false, directional: false, pivot,
    dx: anchor.x-at.x, dy: anchor.y-at.y,
  }
}

export function follow(game, gesture, at) {
  if (!gesture.moved && distance(gesture.start, at) < 12) return
  gesture.moved = true
  const x = at.x+gesture.dx
  const y = at.y+gesture.dy
  if (!gesture.pivot) {
    move(game, x, y)
    if (game.piece.kind === 'flower') return
    const slot = nearest(game)
    if (distance(game.piece, slot) > slot.tolerance) return
    gesture.pivot = slot
  }
  const pivot = gesture.pivot
  move(game, pivot.x, pivot.y)
  const radius = Math.hypot(x-pivot.x, y-pivot.y)
  // Distinct thresholds keep the dial steady under a fingertip between notches.
  if (radius >= 105) {
    const step = pitch(game.piece.kind)
    const angle = Math.atan2(y-pivot.y, x-pivot.x)
    game.piece.turn = (Math.round(angle/(Math.PI/2*step))*step + 4)%4
    gesture.directional = true
  } else if (radius <= 62) {
    game.piece.turn = gesture.original.turn
    gesture.directional = false
  }
}

export function cancel(game, gesture) {
  Object.assign(game.piece, gesture.original)
}

export function release(game, gesture) {
  const result = settle(game)
  if (gesture?.directional && (result === 'print' || result === 'done')) game.sweeps++
  return result
}

export function turn(game, step) {
  if (!game.piece) return
  game.piece.turn = (game.piece.turn + step*pitch(game.piece.kind) + 4) % 4
  return settle(game, false)
}

export function settle(game, countMiss = true) {
  if (!game.piece) return
  const piece = game.piece
  const slot = nearest(game)
  if (distance(piece, slot) > slot.tolerance) {
    if (countMiss) game.misses++
    return countMiss ? 'miss' : 'free'
  }
  move(game, slot.x, slot.y)
  if (stepsToFit(piece, slot)) return 'turn'
  game.placed.add(slot.id)
  game.guiding = false
  game.piece = supply(game)
  return game.piece ? 'print' : 'done'
}
