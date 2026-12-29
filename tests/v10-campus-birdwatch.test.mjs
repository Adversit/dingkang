import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createWorld} from '../public/apps/jlu-campus/geometry.js'
import {
  routes, inReach, TICKS, pose, compose, automaticAim, scoreSheet, expose, bestShot, parseAlbum, serializeAlbum, nextSpot,
} from '../public/apps/jlu-campus/birdwatch.mjs'

const snap = (spot,tick=0,dx=0,dy=0,lens=0,light=0) => {
  const bird = pose(spot,tick)
  return {tick,x:bird.x+dx,y:bird.y+dy,lens,light}
}

for (const campus of ['south','north']) {
  const spots = routes[campus]
  test(campus+' starts in range of its first bird and all segments join on real ground',()=>{
    const map = JSON.parse(readFileSync(new URL('../public/apps/jlu-campus/data/qianwei-'+campus+'.json',import.meta.url)))
    const world = createWorld(map)
    assert.equal(spots.length,3)
    assert.deepEqual(spots[0].point,world.spawn)
    const [x,y] = world.spawn
    assert(inReach(spots[0],campus,{x,y}))
    assert(!inReach(spots[0],campus,{x,y,interior:'foyer'}))
    assert(!inReach(spots[0],campus==='south'?'north':'south',{x,y}))
    assert(!inReach(spots[0],campus,{x:x+12,y:y+12}))
    for (const [i,spot] of spots.entries()) {
      assert.equal(spot.campus,campus)
      assert(world.isWalkable(...spot.point,.65))
      const next=spots[(i+1)%3]
      assert.deepEqual(world.nearestWalkable(...spot.point,2),spot.point)
      const route=world.findPath(spot.point,next.point)
      assert(route.length>=2)
      for(let n=1;n<route.length;n++) assert(world.lineWalkable(route[n-1],route[n]))
      assert.equal(inReach(next,campus,{x:spot.point[0],y:spot.point[1]}),false)
    }
  })

  for (const spot of spots) {
    test(spot.id+' lets a player catch the exact illustrated moment with both lenses',()=>{
      for(const lens of [0,1]) {
        let special=0,ordinary=0
        for(let tick=0; tick<TICKS; tick++) {
          const sample=snap(spot,tick,0,0,lens,tick%3)
          const frame=compose(sample)
          const picture=expose(spot,sample)
          assert.equal(frame.width*3,frame.height*4)
          assert(frame.x>=0 && frame.y>=0 && frame.x+frame.width<=480 && frame.y+frame.height<=432)
          assert(sample.x>frame.x+30 && sample.x<frame.x+frame.width-30)
          assert(sample.y>frame.y+26 && sample.y<frame.y+frame.height-26)
          if(picture.stars===3) special++
          else if(picture.stars===2) ordinary++
          assert.equal(expose(spot,{...sample,x:5,y:5}).stars,0)
        }
        assert(special>=TICKS*.16,spot.id+' has enough 3-star time')
        assert(ordinary>=TICKS*.16,spot.id+' also has ordinary poses')
        assert.equal(expose(spot,snap(spot,0,0,0,lens)).stars,3,'reduced motion starts ready')
      }
    })
  }
}

test('the album remembers only the six valid local sketches and recalculates their awards',()=>{
  const [a,b,c]=routes.south
  const shot=snap(a)
  const raw=JSON.stringify({version:1,shots:{
    [a.id]:{...shot,stars:987,nickname:'NEVER',message:'PRIVATE'},
    [b.id]:{...snap(b),tick:TICKS}, [c.id]:{...snap(c),x:'240'},
    unknown:shot, constructor:shot,
  }})
  const book=parseAlbum(raw)
  assert.deepEqual(Object.keys(book.shots),[a.id])
  assert.deepEqual(book.shots[a.id],shot)
  assert.equal(nextSpot(book,'south'),b)
  assert.equal(nextSpot(book,'north'),routes.north[0])
  const encoded=serializeAlbum(book)
  assert.deepEqual(JSON.parse(encoded),{version:1,shots:{[a.id]:shot}})
  assert(!encoded.includes('NEVER')&&!encoded.includes('PRIVATE'))
})

test('retries never replace a better photo, but allow changing the same award to another light',()=>{
  const book=parseAlbum(null)
  const [a,b,c]=routes.north
  assert.equal(nextSpot(book,'north'),a)
  assert.equal(bestShot(book,a,snap(a)),true)
  const off=snap(a,0,68)
  assert.equal(expose(a,off).stars,1)
  assert.equal(bestShot(book,a,off),false)
  assert.deepEqual(book.shots[a.id],snap(a))
  const dusk=snap(a,0,0,0,1,2)
  assert.equal(bestShot(book,a,dusk),true)
  assert.deepEqual(book.shots[a.id],dusk)
  assert.equal(bestShot(book,b,{...snap(b),y:0}),false)
  assert.equal(nextSpot(book,'north'),b)
  bestShot(book,b,snap(b))
  bestShot(book,c,snap(c))
  assert.equal(nextSpot(book,'north'),null)
  assert.deepEqual(parseAlbum(serializeAlbum(book)).shots,book.shots)
})

test('whole-book corruption or an unknown version stays read-only while play can continue',()=>{
  for (const text of ['','{','null','[]','{"version":2,"shots":{}}','{"version":1,"shots":null}']) {
    const book=parseAlbum(text)
    assert.equal(book.readOnly,true)
    const spot=routes.south[0]
    assert.equal(bestShot(book,spot,snap(spot)),true)
    assert.equal(serializeAlbum(book),null)
  }
  assert.equal(parseAlbum(null).readOnly,false)
})

test('framing clamps to the visible canvas and invalid or forged values never restore',()=>{
  const [spot]=routes.south
  for (const invalid of [{lens:2},{light:3},{tick:-1},{tick:Infinity},{x:null},{y:433},{lens:0.5},{tick:'0'}]) {
    const raw=JSON.stringify({version:1,shots:{[spot.id]:{...snap(spot),...invalid}}})
    assert.deepEqual(Object.keys(parseAlbum(raw).shots),[])
  }
  for(const [x,y] of [[0,0],[0,432],[480,432],[480,0]]) {
    const {x:left,y:top,width,height}=compose({x,y,lens:1})
    assert([0,480-width].includes(left) && [0,432-height].includes(top))
  }
})

test('a first visitor gets a ready magpie, then waits one to three seconds for later field moments',()=>{
  for(const spot of [...routes.south,...routes.north]) {
    for(const lens of [0,1]) {
      const stars=tick=>expose(spot,{...automaticAim(spot,tick),tick,lens,light:0}).stars
      assert.equal(stars(0),3)
      let delay=0
      while(delay<240 && stars((spot.opening+delay)%TICKS)<3)delay+=2
      if(spot.id==='bell') assert.equal(delay,0)
      else assert(delay>=60 && delay<=180,spot.id+' waits '+delay+' ticks for a good shot')
    }
  }
})

test('a full reward strip grades real shots from one campus and keeps wing tips in the crop',()=>{
  const book=parseAlbum(null)
  assert.equal(scoreSheet('north',book.shots),0)
  for(const spot of routes.south) {
    bestShot(book,spot,snap(spot))
    if(spot.action==='duo')for(let tick=0;tick<TICKS;tick++) {
      for(const lens of [0,1]) {
        const shot={...automaticAim(spot,tick),tick,lens,light:0}
        if(expose(spot,shot).stars!==3)continue
        const box=compose(shot),peer=pose(spot,tick).peer
        assert(peer.x>=box.x+46 && peer.x<=box.x+box.width-46)
      }
    }
  }
  assert.equal(scoreSheet('south',book.shots),9)
  assert.equal(scoreSheet('north',book.shots),0)
})
