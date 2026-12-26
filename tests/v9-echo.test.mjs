import test from 'node:test'
import assert from 'node:assert/strict'
import {songs, createGame, strike, respond, replay, advance, retry, points, pending} from '../public/apps/xilizhuang-koutou/stops/echo/score.mjs'
import {openStop} from '../public/apps/xilizhuang-koutou/stops/echo/main.mjs'

test('independent stop and three playable, rhythmically distinct compositions',()=>{
  assert.equal(typeof openStop,'function')
  assert.equal(songs.length,3)
  for(const prop of ['tones','phrases'])assert.equal(new Set(songs.map(s=>JSON.stringify(s[prop]))).size,3)
  for(const song of songs){
    const g=createGame(song,false,false)
    assert.deepEqual(g.lines.map(row=>row.length),[3,4,5])
    assert.deepEqual([...new Set(g.lines.flatMap(row=>row.flatMap(n=>n.keys)))].sort(),[0,1,2,3])
    for(const row of g.lines){
      assert.equal(row[0].at,0)
      assert.ok(row.every((beat,i)=>!i||beat.at-row[i-1].at>=350))
      assert.ok(row.some(b=>b.keys[0]<2)&&row.some(b=>b.keys[0]>=2))
    }
  }
})

function perform(g,{loose=false,reverse=false}={}){
  for(const line of g.lines){
    assert.equal(g.phase,'listen')
    assert.equal(strike(g,1,0),null)
    respond(g)
    for(const beat of line){
      for(const [i,key] of (reverse?[...beat.keys].reverse():beat.keys).entries()){
        assert.ok(pending(g).includes(key))
        strike(g,key,beat.at*(loose?3:1)+i*(loose?500:40))
      }
    }
    advance(g)
  }
  assert.equal(g.phase,'won')
  assert.equal(strike(g,0,9999),null)
  replay(g);advance(g);retry(g);respond(g)
  assert.equal(g.phase,'won')
  return points(g)
}

test('every tune allows untimed solo and both orders of a two-person closing chord',()=>{
  for(const song of songs){
    assert.equal(perform(createGame(song,false,false),{loose:true}),1200)
    assert.equal(perform(createGame(song,false,false)),1380)
    assert.equal(perform(createGame(song,true,false)),1455)
    assert.equal(perform(createGame(song,true,true),{reverse:true}),1755)
    assert.equal(perform(createGame(song,true,false),{loose:true}),1200)
  }
})

test('replaying a phrase preserves earned notes, partial chords and mistakes without awarding points',()=>{
  const g=createGame(songs[0],true,false)
  respond(g)
  const [a,b,c]=g.lines[0]
  assert.equal(strike(g,(a.keys[0]+1)%4,0),'wrong')
  strike(g,a.keys[0],100);strike(g,b.keys[0],b.at+100)
  assert.equal(strike(g,c.keys[0],c.at+100),'half')
  assert.equal(strike(g,c.keys[0],c.at+140),null)
  const score=points(g)
  replay(g)
  assert.equal(strike(g,c.keys[1],c.at+200),null)
  respond(g)
  assert.deepEqual(pending(g),[c.keys[1]])
  assert.equal(g.errors,1)
  strike(g,c.keys[1],8000)
  assert.equal(points(g),score+100)
  assert.equal(g.phase,'bridge')
})

test('a missed second phrase can be practised from its start, with the first phrase banked only once',()=>{
  const g=createGame(songs[1],false,true)
  respond(g)
  for(const beat of g.lines[0])strike(g,beat.keys[0],beat.at)
  const bank=points(g)
  advance(g);respond(g)
  strike(g,pending(g)[0],0)
  const wrong=(pending(g)[0]+1)%4
  for(let i=0;i<3;i++)strike(g,wrong,800*i)
  assert.equal(g.phase,'miss')
  assert.equal(strike(g,pending(g)[0],9000),null)
  retry(g)
  assert.equal(g.phase,'listen')
  assert.equal(g.row,1)
  assert.equal(g.index,0)
  assert.equal(g.errors,0)
  assert.equal(points(g),bank)
  assert.equal(points(createGame(songs[1],false,true)),0)
})
