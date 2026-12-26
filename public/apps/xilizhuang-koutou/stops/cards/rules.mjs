export const suits = ['柿子', '锦鲤', '麦穗', '燕子']

function shuffle(values) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

function flowers() {
  return shuffle([0, 1, 2, 3, Math.floor(Math.random() * 4)])
}

export const combos = [
  { name: '凑十二', hint: '两牌相加等于 12', matches: (a, b) => a + b === 12 },
  { name: '连台阶', hint: '两牌相差 2', matches: (a, b) => Math.abs(a - b) === 2 },
  { name: '挑扁担', hint: '一张 ≤5，一张 ≥6', matches: (a, b) => (a <= 5) !== (b <= 5) },
]

export function deal(pair = false, history = [], combo = null) {
  const awards = shuffle([1, 1, 2, 2, 3])
  const stalls = flowers().map((suit, i) => ({ suit, points: awards[i] }))
  // Two mirrored pairs always allow a sum of twelve and a step of two.
  const low = 2 + Math.floor(Math.random() * 2)
  const ranks = combo
    ? shuffle([low, low + 2, 10 - low, 12 - low, shuffle([1, 6])[0]])
    : [2, 4, 6, 8, 10]
  const hands = [flowers(), flowers()].map(row =>
    row.map((suit, i) => ({ suit, rank: ranks[i] })))
  const game = { pair, stalls, hands, scores: [0, 0], round: 0, history, combo, previous: [] }
  begin(game)
  return game
}

export function continueSeries(game) {
  if (game.phase !== 'done' || game.history.length >= 2) return game
  const combo = shuffle(combos.filter(c => c !== game.combo))[0]
  return deal(game.pair, [...game.history, game.scores], combo)
}

export function totals(game) {
  return game.scores.map((score, i) => game.history.reduce((sum, row) => sum + row[i], score))
}

export function strength(card, stall, combo, last) {
  const chain = last && combo?.matches(last.rank, card.rank)
  return card.rank + (card.suit === stall.suit ? 4 : 0) + (chain ? 4 : 0)
}

export function points(game, seat, card = game.played[seat]) {
  return strength(card, game.stalls[game.round], game.combo, game.previous[seat])
}

function begin(game) {
  game.played = [null, null]
  game.phase = 'pick'
  game.turn = game.pair ? game.round % 2 : 0
  if (game.pair) return

  const stall = game.stalls[game.round]
  // Spend the least valuable card that reaches the target for this stall.
  const hand = game.hands[1]
  const target = 2 + stall.points * 3
  const future = game.stalls.slice(game.round + 1)
  const cost = card => {
    const reserve = future.some(s => s.points > stall.points && s.suit === card.suit)
    return Math.max(0, target - points(game, 1, card)) * 3 + card.rank + (reserve ? 4 : 0)
  }
  const best = hand.reduce((a, b) => cost(a) <= cost(b) ? a : b)
  game.played[1] = hand.splice(hand.indexOf(best), 1)[0]
}

export function play(game, index) {
  const { turn, hands, played, scores, stalls, round } = game
  if (game.phase !== 'pick' || !Number.isInteger(index) || !hands[turn][index]) return
  played[turn] = hands[turn].splice(index, 1)[0]
  if (!played[1 - turn]) {
    game.turn = 1 - turn
    game.phase = 'pass'
    return
  }
  const stall = stalls[round]
  const a = points(game, 0)
  const b = points(game, 1)
  if (a >= b) scores[0] += stall.points
  if (b >= a) scores[1] += stall.points
  game.phase = round === stalls.length - 1 ? 'done' : 'show'
}

export function advance(game) {
  if (game.phase === 'pass') game.phase = 'pick'
  else if (game.phase === 'show') {
    game.previous = game.played
    game.round++
    begin(game)
  }
}
