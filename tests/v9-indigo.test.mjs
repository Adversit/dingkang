import test from 'node:test'
import assert from 'node:assert/strict'
import { newCloth, score, targets, guide, move, turn, settle, pitch, stepsToFit } from '../public/apps/xilizhuang-koutou/stops/indigo/rules.mjs'

test('a rosette clicks into place at the tolerance boundary without a direction', () => {
  const game = newCloth()
  assert.equal(turn(game, -1), 'free')
  const [center] = targets(game)
  move(game, center.x + center.tolerance + 1, center.y)
  assert.equal(settle(game), 'miss')
  assert.equal(game.misses, 1)
  move(game, center.x + center.tolerance, center.y)
  assert.equal(settle(game), 'print')
  assert.equal(game.piece.kind, 'fish')
  assert.equal(targets(game).length, 2)
})

test('reversed pair order, turning in the shadow, no duplicate print or score', () => {
  const game = newCloth()
  move(game, 500, 500)
  settle(game)
  move(game, 491, 745)
  assert.equal(settle(game), 'turn')
  assert.deepEqual([game.piece.x, game.piece.y], [500, 775])
  assert.equal(turn(game, 1), 'print')
  assert.deepEqual([...game.placed], [0, 2])
  move(game, 500, 775)
  assert.equal(settle(game), 'miss')
  assert.equal(targets(game).length, 1)
  assert.equal(score(game), 980)
})

test('a hint is charged once per piece, off-cloth moves stay recoverable', () => {
  const game = newCloth()
  guide(game)
  guide(game)
  assert.equal(score(game), 970)
  move(game, -900, 1200)
  assert.deepEqual([game.piece.x, game.piece.y], [158, 842])
  for (let n = 0; n < 75; n++) settle(game)
  assert.equal(score(game), 500)
  move(game, 500, 500)
  settle(game)
  assert.equal(game.guiding, false)
})

test('all twelve arrangements support either order and exactly one finish per cloth', () => {
  const arrangements = new Set()
  for (let round = 0; round < 12; ++round) {
    for (const order of [[0,1,2,3,4],[0,2,1,4,3]]) {
      const game = newCloth(round)
      arrangements.add(JSON.stringify([game.slots,game.blossom]))
      let finished = 0
      for (const id of order) {
        const slot = targets(game).find(t => t.id === id)
        assert.ok(slot)
        const required = stepsToFit(game.piece,slot)
        assert.ok(Math.abs(required) <= (slot.kind==='bird' ? 4 : 2))
        move(game, slot.x, slot.y + slot.tolerance)
        let verdict = settle(game)
        for (let i=0; i<Math.abs(required); i++) {
          assert.equal(verdict,'turn')
          verdict = turn(game, Math.sign(required))
        }
        if (verdict === 'done') finished++
        assert.ok(game.placed.has(id))
      }
      assert.equal(game.piece, null)
      assert.equal(finished, 1)
      assert.equal(turn(game, 1), undefined)
      assert.equal(settle(game), undefined)
      guide(game)
      assert.equal(score(game), 1000)
      assert.deepEqual(targets(game), [])
    }
  }
  assert.equal(arrangements.size, 12)
})

test('coarse fish and fine feathers have distinct angles and a fresh challenge on replay', () => {
  assert.equal(pitch('fish')*90, 90)
  assert.equal(pitch('bird')*90, 45)
  for (const round of [0,1,2]) {
    const game = newCloth(round)
    const path = []
    while (game.piece) {
      const [slot] = targets(game)
      const steps = stepsToFit(game.piece,slot)
      path.push(steps)
      for (let i=0; i<Math.abs(steps); i++) assert.equal(turn(game,Math.sign(steps)), 'free')
      move(game,slot.x,slot.y)
      settle(game)
    }
    assert.deepEqual(path, [[0,-1,1,1,2],[0,1,2,3,-1],[0,2,-1,-2,3]][round])
  }
})
