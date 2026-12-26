import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deal, play, advance, strength, combos, points, continueSeries, totals } from '../public/apps/xilizhuang-koutou/stops/cards/rules.mjs'

test('both hands are balanced, the computer commits before the player', () => {
  const game = deal()
  assert.deepEqual(game.stalls.map(s => s.points).sort(), [1, 1, 2, 2, 3])
  assert.equal(new Set(game.stalls.map(s => s.suit)).size, 4)
  const committed = game.played[1]
  for (const cards of [game.hands[0], [...game.hands[1], committed]]) {
    assert.equal(new Set(cards.map(c => c.suit)).size, 4)
    assert.deepEqual(cards.map(c => c.rank).sort((a,b) => a-b), [2, 4, 6, 8, 10])
  }
  play(game, 0)
  assert.equal(game.played[1], committed)
})

test('matching beats a larger rank, ties award both seats, first seat rotates', () => {
  const game = deal(true)
  game.stalls[0] = { suit: 2, points: 3 }
  game.stalls[1] = { suit: 0, points: 1 }
  game.hands = [[{ rank: 2, suit: 2 }, { rank: 8, suit: 3 }],
                [{ rank: 4, suit: 1 }, { rank: 4, suit: 0 }]]
  assert.equal(strength(game.hands[0][0], game.stalls[0]), 6)
  play(game, 0)
  assert.equal(game.phase, 'pass')
  play(game, 0)
  assert.equal(game.played[1], null)
  advance(game)
  play(game, 0)
  assert.deepEqual(game.scores, [3, 0])
  advance(game)
  assert.equal(game.turn, 1)
  play(game, 0)
  advance(game)
  play(game, 0)
  assert.deepEqual(game.scores, [4, 1])
})

test('five stalls consume every card once, invalid moves and replayed actions have no effect', () => {
  for (const pair of [true, false]) {
    const game = deal(pair)
    const start = structuredClone(game)
    for (const index of [undefined, null, -1, 0.4, 5]) play(game, index)
    advance(game)
    assert.deepEqual(game, start)
    for (let round = 0; round < 5; round++) {
      assert.equal(game.round, round)
      play(game, 0)
      if (pair) {
        advance(game)
        play(game, 0)
      }
      const shown = structuredClone(game)
      play(game, 0)
      assert.deepEqual(game, shown)
      advance(game)
    }
    assert.equal(game.phase, 'done')
    assert.deepEqual(game.hands, [[], []])
    assert.ok(game.scores.every(score => Number.isInteger(score) && score >= 0 && score <= 9))
    assert.ok(game.scores[0] + game.scores[1] >= 9)
  }
})

test('all three combinations use raw ranks, stack with flowers and never use the opponent’s card', () => {
  for (const [i, rank, miss] of [[0, 8, 6], [1, 6, 8], [2, 10, 3]]) {
    const game = deal(true, [], combos[i])
    game.stalls[1] = { suit: 0, points: 3 }
    game.hands = [[{ rank: 4, suit: 0 }, { rank, suit: 0 }],
                  [{ rank: 1, suit: 1 }, { rank: 5, suit: 2 }]]
    play(game, 0)
    advance(game)
    play(game, 0)
    advance(game)
    assert.equal(points(game, 0, game.hands[0][0]), rank + 8)
    assert.equal(points(game, 0, { rank: miss, suit: 1 }), miss)
    assert.equal(points(game, 1, game.hands[1][0]), 5)
    play(game, 0)
    advance(game)
    const before = game.scores[0]
    play(game, 0)
    assert.equal(game.scores[0], before + 3)
  }
})

test('three games preserve mode and scores, rotate combinations and stop at the final', () => {
  for (const pair of [true, false]) {
    let game = deal(pair)
    const total = [0, 0]
    for (let n = 0; n < 3; n++) {
      assert.equal(continueSeries(game), game)
      assert.equal(game.pair, pair)
      assert.deepEqual(game.previous, [])
      assert.deepEqual(game.scores, [0, 0])
      assert.deepEqual(totals(game), total)
      const ranks = game.hands[0].map(c => c.rank)
      assert.equal(new Set(ranks).size, 5)
      if (n) assert.ok(ranks.some(a => ranks.some(b => a !== b && game.combo.matches(a, b))))
      for (let i = 0; i < 5; i++) {
        play(game, 0)
        if (pair) {
          advance(game)
          play(game, 0)
        }
        advance(game)
      }
      game.scores.forEach((score, i) => total[i] += score)
      assert.deepEqual(totals(game), total)
      const next = continueSeries(game)
      if (n < 2) assert.notEqual(next.combo, game.combo)
      else assert.equal(next, game)
      game = next
    }
  }
})
