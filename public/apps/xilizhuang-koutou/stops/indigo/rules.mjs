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
  const game = { round, slots, placed: new Set(), misses: 0, hints: 0, guiding: false, blossom: round % 3 }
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
