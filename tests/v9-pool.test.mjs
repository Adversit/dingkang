import test from 'node:test'
import assert from 'node:assert/strict'
import { aim, bankMark, guide, rack, result, strike, tick, R, X } from '../public/apps/xilizhuang-koutou/stops/pool/physics.mjs'

function settle(game) {
  const sounds = []
  for (let n = 0; game.rolling && n < 1800; n++) tick(game, type => sounds.push(type))
  assert.equal(game.rolling, false)
  return sounds
}

test('opening guide predicts first contact, a single pot and no duplicate strike', () => {
  const game = rack()
  const { start, next, end } = guide(game)
  assert.equal(start, game.balls[1])
  assert.deepEqual(next, { x:10, y:5 })
  assert.ok(Math.abs(Math.hypot(start.x-end.x,start.y-end.y) - 2*R) < 1e-8)
  assert.ok(strike(game,64))
  assert.equal(strike(game,95),false)
  assert.deepEqual(settle(game), ['ball','pocket'])
  assert.deepEqual(game.points,[1,0])
  assert.equal(game.shots,1)
})

test('assist on three different balls clears a solo rack and locks the score', () => {
  const game = rack()
  for (const i of [1,3,2]) {
    const target = game.balls[i]
    aim(game,target.x+.08,target.y-.1)
    assert.equal(guide(game).start,target)
    strike(game,64)
    settle(game)
    assert.ok(target.sunk)
  }
  assert.ok(game.over)
  assert.equal(result(game).score,450)
  assert.equal(strike(game,80),false)
})

test('cushion changes normal speed and keeps the ball inside', () => {
  const game = rack()
  const b = game.balls[0]
  Object.assign(b,{x:X-R-.01,y:0,vx:9,vy:3})
  game.rolling = true
  tick(game)
  assert.equal(b.x,X-R)
  assert.ok(b.vx < -7 && b.vx > -8 && b.vy > 2.9)
})

test('scratch respawns on an unoccupied spot and hands over the turn', () => {
  const game = rack(true)
  Object.assign(game.balls[0],{x:0,y:4})
  Object.assign(game.balls[1],{x:-4,y:-2})
  game.angle = Math.PI/2
  strike(game,40)
  assert.deepEqual(settle(game),['pocket'])
  assert.ok(game.scratch)
  assert.equal(game.balls[0].x,-3)
  assert.equal(game.balls[0].sunk,false)
  assert.equal(game.turn,1)
  assert.deepEqual(game.points,[0,0])
})

test('two players alternate after a pot and the higher score wins', () => {
  const game = rack(true)
  for (const i of [1,3,2]) {
    const b = game.balls[i]
    aim(game,b.x,b.y)
    strike(game,64)
    settle(game)
  }
  assert.deepEqual(game.points,[2,1])
  assert.deepEqual(result(game),{title:'一号胜',score:200})
})

test('six misses finish both modes without awarding a win', () => {
  for (const pair of [true,false]) {
    const game = rack(pair)
    for (let i = 0; i < 6; i++) {
      assert.equal(game.turn,pair ? i%2 : 0)
      strike(game,12)
      settle(game)
    }
    assert.equal(game.over,true)
    assert.equal(result(game).score,0)
  }
})

test('five and seven ball challenges can be cleared by aiming at visible balls', () => {
  for (const [level,route,score] of [[1,[1,2,4,3,5],650],[2,[1,2,3,4,5,6,7],850]]) {
    const game = rack(false,level)
    for (const i of route) {
      const b = game.balls[i]
      assert.ok(!b.sunk)
      aim(game,b.x,b.y)
      strike(game,64)
      settle(game)
      assert.ok(b.sunk)
    }
    assert.ok(game.over)
    assert.equal(result(game).score,score)
  }
})

test('a direct pot does not win the bank challenge, one rail before first contact wins', () => {
  const game = rack(false,3)
  aim(game,8,-1+14*Math.tan(-.06))
  strike(game,64)
  assert.ok(settle(game).includes('pocket'))
  assert.equal(game.rails,0)
  assert.ok(game.invalidPot)
  assert.equal(game.points[0],0)
  assert.equal(game.balls[0].x,-6)
  aim(game,bankMark.x,bankMark.y)
  strike(game,70)
  assert.deepEqual(settle(game),['rail','ball','pocket'])
  assert.equal(game.rails,1)
  assert.ok(game.over)
  assert.equal(result(game).score,550)
})

test('bank challenge ends after three unsuccessful shots and pair retains original layout', () => {
  const game = rack(false,3)
  for(let i=0;i<3;i++){
    strike(game,12)
    settle(game)
  }
  assert.ok(game.over)
  assert.equal(result(game).score,0)
  assert.deepEqual(rack(true,3),rack(true))
})

test('replay flips the five and seven ball layouts, keeping the opening shot playable', () => {
  for (const level of [1,2]) {
    const game = rack(false,level,true)
    const original = rack(false,level)
    game.balls.forEach((b,i) => assert.equal(b.x,-original.balls[i].x))
    strike(game,64)
    settle(game)
    assert.equal(game.points[0],1)
  }
  assert.deepEqual(rack(false,0,true),rack())
})
