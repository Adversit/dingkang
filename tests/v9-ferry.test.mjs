import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,aimAt,cast,crossing,current,reach,trace} from '../public/apps/xilizhuang-koutou/stops/ferry/rules.mjs'
import {layout} from '../public/apps/xilizhuang-koutou/stops/ferry/view.mjs'

const forward={angle:0,power:reach}

function stroke(game,aim,tick=2) {
  const path=trace(game,aim)
  cast(game,path)
  for(let i=0;i<200&&game.phaseName==='moving';i++)advance(game,tick)
  assert.equal(game.boat.x,path.at(-1).x)
  assert.equal(game.boat.y,path.at(-1).y)
  return game
}

test('the same surface points map to river metres and back after resizes, with and without the crew panel',()=>{
  for(const [w,h] of [[320,622],[390,796],[1440,850],[812,375]])for(const duo of [true,false]){
    const view=layout(w,h,duo)
    for(const x of [-4,0,3.7])for(const y of [0,5,14.6]){
      const sx=view.px(x,y),sy=view.py(y)
      assert.ok(sx>0&&sx<w&&sy>0&&sy<h)
      const world=view.world(sx,sy)
      assert.ok(Math.abs(world.x-x)<1e-6&&Math.abs(world.y-y)<1e-6)
    }
  }
})

test('default paddle, water taps and the final beam touching the jetty can all bring a full load ashore',()=>{
  for(const [w,h] of [[320,622],[390,796],[1440,850]]){
    const p=layout(w,h).world(w/2,h*.325)
    const g=crossing()
    stroke(g,aimAt(g.boat,p.x,p.y))
    const second=aimAt(g.boat,p.x,p.y)
    stroke(g,second)
    stroke(g,second)
    assert.equal(g.phaseName,'won')
    assert.equal(g.score,1300)
    assert.ok(g.boat.x<0)
  }
})

test('the preview never collects a lamp, braking stops on the actual curve and a lamp reverses subsequent flow just once',()=>{
  const g=crossing(),path=trace(g,forward)
  const drift=current(g,0,5)
  assert.ok(path.at(-1).x>.45)
  assert.ok(!g.lit&&g.strokes===5)
  cast(g,path)
  cast(g,path)
  assert.equal(g.strokes,4)
  advance(g,.2,true)
  assert.equal(g.phaseName,'ready')
  assert.ok(g.boat.y>0&&g.boat.y<3&&!g.lit)
  assert.ok(path.some(n=>n.x===g.boat.x&&n.y===g.boat.y))
  stroke(g,forward)
  assert.ok(g.lit)
  assert.equal(g.strokes,4)
  assert.equal(current(g,0,5).x,-drift.x)
  stroke(g,{angle:Math.PI,power:4})
  assert.equal(g.strokes,3)
})

test('three impacts lose the cargo, exhausted strokes lose separately and a retry starts clean',()=>{
  const g=crossing(1)
  assert.equal(trace(g,forward).at(-1).hit,'石头')
  for(let i=0;i<3;i++)stroke(g,forward)
  assert.equal(g.phaseName,'lost')
  assert.equal(g.cargo,0)
  assert.equal(g.score,0)
  const retry=crossing(1)
  assert.deepEqual(retry.rocks,g.rocks)
  assert.equal(retry.cargo,3)
  for(let i=0;i<5;i++){
    cast(retry,trace(retry,forward))
    advance(retry,0,true)
  }
  assert.equal(retry.phaseName,'lost')
  assert.equal(retry.strokes,0)
  assert.equal(retry.cargo,3)
  assert.equal(retry.score,0)
})

test('three distinct ferries and their return voyages can earn full baskets and a lantern at both frame rates',()=>{
  const routes=[
    [[0],[0],[0]],
    [[4],[0],[-9]],
    [[-2,5],[-2],[0,3],[12]],
  ]
  for(let i=0;i<3;i++)for(const trip of [0,1])for(const tick of [1/60,2]){
    const g=crossing(i,trip)
    assert.notDeepEqual(g.rocks,crossing(i,1-trip).rocks)
    for(const [turns,power=reach] of routes[i]) {
      stroke(g,{angle:Math.PI/24*turns*(trip?-1:1),power},tick)
    }
    assert.equal(g.phaseName,'won')
    assert.equal(g.cargo,3)
    assert.ok(g.lit)
    assert.equal(g.score,[1300,1500,1620][i])
    const result=structuredClone(g)
    cast(g,trace(g,forward))
    advance(g,5)
    assert.deepEqual(g,result)
  }
})
