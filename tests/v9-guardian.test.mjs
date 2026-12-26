import test from 'node:test'
import assert from 'node:assert/strict'
import { duel, advance, act, score } from '../public/apps/xilizhuang-koutou/stops/guardian/battle.mjs'

test('wait for first dodge and ignore premature strike or repeated input', () => {
  const b = duel()
  advance(b, 100)
  act(b, 'strike')
  assert.deepEqual(b, duel())
  act(b, 'dodge')
  advance(b, .3)
  act(b, 'dodge')
  advance(b, .16)
  assert.equal(b.phase, 'open')
  advance(b, 2.5)
  act(b, 'strike')
  assert.equal(b.phase, 'miss')
  assert.equal(b.beast, 4)
  assert.equal(b.hero, 3)
})

test('four counters, faster second phase and terminal victory', () => {
  const b = duel()
  for (let i = 0; i < 4; i++) {
    if (i) assert.equal(b.duration, i < 2 ? 2.4 : 1.8)
    act(b, 'dodge')
    advance(b, .45)
    assert.equal(b.duration, i < 2 ? 2.5 : 2)
    act(b, 'strike')
    act(b, 'strike')
    assert.equal(b.beast, 3-i)
    advance(b, .84)
  }
  advance(b, 10)
  assert.equal(b.phase, 'won')
  assert.equal(b.hero, 3)
})

test('three unanswered warnings end the duel, fresh round starts at full health', () => {
  const b = duel()
  act(b, 'dodge')
  advance(b, .45)
  advance(b, 2.5)
  advance(b, .8)
  for (let hp = 2; hp >= 0; hp--) {
    advance(b, 2.4)
    assert.equal(b.hero, hp)
    act(b, 'dodge')
    advance(b, .95)
  }
  assert.equal(b.phase, 'lost')
  assert.equal(duel().hero, 3)
})

function play(b, action) {
  act(b, action)
  advance(b, b.duration)
}

test('frost teaches guard and chains two beats below half armor', () => {
  const b = duel(true)
  act(b, 'dodge')
  advance(b, 100)
  assert.equal(b.phase, 'ready')
  play(b, 'guard')
  act(b, 'heal')
  assert.equal(b.phase, 'open')
  play(b, 'strike')
  assert.equal(b.beast, 4)
  assert.equal(b.move, 'punch')
  play(b, 'dodge')
  play(b, 'strike')
  assert.equal(b.beast, 3)
  for (const next of ['sweep', 'punch']) {
    assert.equal(b.move, next)
    play(b, 'dodge')
    assert.equal(b.phase, 'warn')
    assert.equal(b.move, 'bolt')
    act(b, 'strike')
    assert.equal(b.phase, 'warn')
    play(b, 'guard')
    play(b, 'strike')
  }
  assert.equal(b.beast, 0)
  assert.equal(b.phase, 'won')
  assert.equal(score(b), 1100)
})

test('frost keeps an unused charge, healing trades the counter for one life', () => {
  const b = duel(true)
  play(b, 'guard')
  advance(b, 3)
  advance(b, 1)
  assert.equal(b.charged, true)
  play(b, 'guard')
  assert.equal(b.hero, 2)
  play(b, 'guard')
  play(b, 'heal')
  assert.equal(b.beast, 6)
  assert.equal(b.hero, 3)
  assert.equal(b.charged, false)
  assert.equal(b.phase, 'warn')
})

test('frost wrong inputs and timeout each cost one life, no charge after retry', () => {
  const b = duel(true)
  play(b, 'guard')
  play(b, 'strike')
  play(b, 'guard')
  play(b, 'dodge')
  advance(b, 3)
  advance(b, 1)
  assert.equal(b.phase, 'lost')
  assert.equal(b.hero, 0)
  assert.equal(duel(true).charged, false)
})
