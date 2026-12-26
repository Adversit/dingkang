import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bowls,frame,project,aimAt,shot,arc,begin,launch,advance,wind} from '../public/apps/xilizhuang-koutou/stops/touhu/rules.mjs'
import {games,stampProgress} from '../public/apps/xilizhuang-koutou/corridor/route.mjs'

function fire(game,target) {
  const plan=shot(game,{x:target.x-wind(game),z:target.z})
  assert.ok(launch(game,plan))
  assert.equal(launch(game,plan),false)
  assert.equal(advance(game,.09),null)
  const settled=advance(game,1.6)
  assert.ok(settled)
  assert.equal(advance(game,3),null)
  return settled
}

test('three physical openings project into unobstructed positions and map back to the same shot',()=>{
  for(const [w,h] of [[320,516],[390,796],[844,342],[568,272],[1440,860],[2560,1440]]) {
    const p=frame(w,h)
    for(const bowl of bowls) {
      const {x,y}=project(p,bowl)
      assert.ok(x>=30&&x<=w-30&&y>85&&y<h-90,[w,h,x,y])
      const a=aimAt(p,x,y)
      assert.ok(Math.hypot(a.x-bowl.x,a.z-bowl.z)<1e-5)
      assert.equal(shot(begin(1),a).hit,bowl.id)
    }
  }
})

test('the preview lands exactly where the 3D throw crosses the rim, then sinks or hits the water',()=>{
  for(const side of [-1,1]){
    const game=begin(1,side)
    for(const target of [bowls[1],bowls[1],bowls[0],bowls[2]]){
      const a={x:target.x-wind(game),z:target.z}
      const plan=shot(game,a)
      const start=arc(plan,0),end=arc(plan,1)
      assert.ok(start.y<target.y&&arc(plan,.55).y>target.y)
      assert.ok(Math.hypot(end.x-target.x,end.z-target.z,end.y-target.y)<1e-6)
      assert.ok(arc(plan,1.03).y<end.y)
      assert.ok(arc(plan,.99).y>end.y)
      fire(game,target)
    }
    assert.equal(game.lit.size,3)
    assert.equal(game.scores[0],7)
    assert.equal(game.result,'win')
    assert.equal(launch(game,shot(game,bowls[1])),false)
  }
  const miss=shot(begin(1),{x:-3.35,z:2.4})
  assert.equal(miss.hit,null)
  assert.ok(Math.abs(arc(miss,miss.stop).y)<1e-6)
})

test('five throws at one vase earn points but one lantern, a fresh attempt keeps no old flight',()=>{
  const game=begin(1)
  for(let i=0;i<5;i++)fire(game,bowls[1])
  assert.equal(game.scores[0],5)
  assert.equal(game.lit.size,1)
  assert.equal(game.result,'retry')
  assert.equal(begin(1).lit.size,0)
})

test('a duel pairs the wind exactly and can only finish after eight scored turns',()=>{
  for(const [alternate,outcome] of [[0,'draw'],[1,'second'],[-1,'first']]){
    const game=begin(2)
    for(let i=0;i<4;i++){
      const gust=wind(game)
      assert.equal(game.player,0)
      fire(game,bowls[alternate===-1?2:0])
      assert.equal(game.player,1)
      assert.equal(wind(game),gust)
      assert.equal(game.result,null)
      fire(game,bowls[alternate===1?2:0])
      if(i!==3)assert.equal(game.result,null)
    }
    assert.equal(game.result,outcome)
  }
})

test('the additional game lights up the postcard without becoming a ninth stamp',()=>{
  const book=new Map([['touhu',6],['unknown',0]])
  assert.equal(stampProgress(book),'0 / 8')
  for(const key of ['kite',...games.map(g=>g.id)])book.set(key,9)
  assert.equal(stampProgress(book),'8 / 8')
  assert.equal(games.filter(g=>g.extra).length,1)
  assert.equal(games.find(g=>g.extra).id,'touhu')
})
