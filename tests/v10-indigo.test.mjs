import assert from 'node:assert/strict'
import test from 'node:test'
import { newCloth, move, settle, turn, score, targets, stepsToFit, hitTarget, grip, follow, release, cancel }
  from '../public/apps/xilizhuang-koutou/stops/indigo/rules.mjs'
import { draftBorder, appliedBorder, motifNames, sample, addStroke, maxStrokes, maxSamples }
  from '../public/apps/xilizhuang-koutou/stops/indigo/loom.mjs'

function along(slot, direction, radius = 153) {
  const angle = direction*Math.PI/2
  return { x:slot.x+radius*Math.cos(angle), y:slot.y+radius*Math.sin(angle) }
}

function center(game) {
  move(game, 500, 500)
  assert.equal(settle(game), 'print')
}

for (const startAt of ['piece','shadow']) {
  test('one gesture per motif in all twelve arrangements, starting on the '+startAt, () => {
    for (let round=0; round<12; ++round) {
      for (const reverse of [false, true]) {
        const game = newCloth(round)
        center(game)
        for (let i=1; i<=4; ++i) {
          const slot = targets(game)[reverse ? targets(game).length-1 : 0]
          const gesture = grip(game, startAt==='piece' ? { ...game.piece } : { ...slot })
          follow(game, gesture, slot)
          follow(game, gesture, along(slot, slot.turn+.05))
          assert.equal(game.placed.size, i, 'preview cannot print')
          assert.equal(stepsToFit(game.piece, slot), 0)
          assert.equal(release(game, gesture), i===4 ? 'done' : 'print')
          assert.equal(game.sweeps, i)
        }
        assert.equal(game.piece, null)
        assert.equal(score(game), 1000)
        assert.equal(game.hints+game.misses, 0)
      }
    }
  })
}

test('dragging by the tail preserves grip and cancelling a turn restores every coordinate', () => {
  const game = newCloth()
  center(game)
  const before = structuredClone(game)
  const offset = {x:game.piece.x+50, y:game.piece.y-20}
  const gesture = grip(game, offset)
  follow(game, gesture, {x:450,y:100})
  assert.equal(game.piece.x,400)
  assert.equal(game.piece.y,158)
  follow(game, gesture, {x:550,y:205})
  assert.equal(game.piece.x,500)
  assert.equal(game.piece.y,225)
  follow(game, gesture, {x:685,y:205})
  assert.equal(game.piece.turn,0)
  cancel(game, gesture)
  assert.deepEqual(game,before)
})

test('returning to the centre clears a preview, and a wrong turn still allows a normal correction', () => {
  const game = newCloth()
  center(game)
  const [slot] = targets(game)
  const gesture = grip(game, slot)
  follow(game, gesture, along(slot,0))
  assert.equal(game.piece.turn,0)
  follow(game, gesture, slot)
  assert.equal(game.piece.turn,1)
  follow(game, gesture, along(slot,3))
  assert.equal(release(game, gesture),'turn')
  assert.equal(score(game),1000)
  assert.equal(game.sweeps,0)
  assert.equal(turn(game,1),'print')
  assert.equal(game.sweeps,0)
})

test('feathers have a half-step notch, a short slide only places the piece', () => {
  const game = newCloth()
  center(game)
  for (let i=0;i<2;i++) {
    const [slot] = targets(game)
    const gesture = grip(game, slot)
    follow(game, gesture, along(slot,slot.turn))
    release(game, gesture)
  }
  const [slot] = targets(game)
  const gesture = grip(game, slot)
  follow(game, gesture, along(slot,1,38))
  assert.equal(stepsToFit(game.piece,slot),1)
  follow(game, gesture, along(slot,1.5))
  assert.equal(game.piece.turn,1.5)
  follow(game, gesture, along(slot,slot.turn))
  assert.equal(release(game, gesture),'print')
  assert.equal(game.sweeps,3)
})

test('a finished cloth is inert under new grips, and an off-target release still charges once', () => {
  const game = newCloth()
  const g = grip(game,game.piece)
  follow(game,g,{x:-1,y:-1})
  assert.equal(release(game,g),'miss')
  assert.equal(game.misses,1)
  center(game)
  for (let i=1;i<=4;i++) {
    const [shadow] = targets(game)
    const gesture = grip(game,shadow)
    follow(game,gesture,along(shadow,shadow.turn))
    release(game,gesture)
  }
  assert.equal(grip(game,{x:20,y:20}),null)
  assert.equal(release(game),undefined)
  assert.equal(score(game),980)
})

test('a blank frame is removable, cancelling or undoing never changes an applied frame', () => {
  const draft = draftBorder(null)
  assert.equal(appliedBorder(draft),null)
  draft.preset = 2
  const stamp = appliedBorder(draft)
  assert.equal(motifNames[stamp.preset],'水纹')
  draft.preset = 0
  assert.equal(stamp.preset,2)
  const line = []
  sample(line,{x:526,y:771})
  addStroke(draft,line)
  const accepted = appliedBorder(draft)
  const edit = draftBorder(accepted)
  edit.lines.pop()
  edit.repeats = 4
  assert.equal(appliedBorder(edit),null)
  assert.equal(accepted.lines.length,1)
  assert.equal(accepted.repeats,6)
  assert.equal(newCloth(1).border,null)
})

test('mirror points use one side of the axis, keep dots, cap and thin long strokes', () => {
  const right = [], left = []
  for (const x of [0,25,25,26,190,280]) {
    sample(right,{x:500+x,y:408})
    sample(left,{x:500-x,y:408})
  }
  assert.deepEqual(left,right)
  assert.equal(right.length,4)
  const line = []
  for (let n=0; n<350; n++) sample(line,{x:255+n%21*24,y:100+n%37*29})
  sample(line,{x:1200,y:-300})
  assert.ok(line.length<=maxSamples)
  assert.deepEqual(line.at(-1),[100,-100])
  assert.ok(line.every(([x,y])=> x>=0 && x<=100 && Math.abs(y)<=100))
  const draft = draftBorder(null)
  assert.equal(addStroke(draft,[]),false)
  for (let i=0; i<maxStrokes; i++) {
    const point = []
    sample(point,{x:500,y:506+i*8})
    assert.equal(addStroke(draft,point),true)
  }
  assert.equal(addStroke(draft,line),false)
  assert.equal(draft.lines.length,maxStrokes)
  draft.lines.pop()
  assert.equal(addStroke(draft,line),true)
})

test('tapping the edge of every gold arrow chooses the visible shadow, not a missed drop', () => {
  for (let round=0;round<12;round++) {
    const game = newCloth(round)
    center(game)
    for (let i=0;i<4;i++) {
      const [slot] = targets(game)
      const edge = along(slot,slot.turn,192)
      assert.equal(hitTarget(game,edge),slot)
      const g=grip(game,edge)
      assert.equal(g.pivot,slot)
      assert.equal(hitTarget(game,along(slot,slot.turn+1,192)),undefined)
      follow(game,g,along(slot,slot.turn,320))
      release(game,g)
    }
    assert.equal(game.sweeps,4)
  }
})
