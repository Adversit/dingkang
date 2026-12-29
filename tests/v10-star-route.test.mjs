import assert from 'node:assert/strict';
import test from 'node:test';
import {Night} from '../public/apps/pocket-arcade-ten/games/night.mjs';
import {Relay} from '../public/apps/pocket-arcade-ten/relay.mjs';

function point(g,type,i) {
  const {x,y}=g.stars[i];
  g.onPointer(type,x,y);
}

function draw(g,...indices) {
  point(g,'down',indices[0]);
  for(const number of indices.slice(1))point(g,'move',number);
}

function fly(g,n=100) {
  for(let i=0;i<n;i++)g.update(.02);
}

test('tracing is a preview, reverse the last edge to correct, never select twice',()=>{
  const g=new Night({});
  const p={...g.p};
  draw(g,2,3,2,1,0,2);
  assert.deepEqual(g.trace,[g.stars[2],g.stars[1],g.stars[0]]);
  fly(g);
  assert.deepEqual(g.p,p);
  assert.equal(g.collected,0);
  assert.equal(g.started,false);
  g.onPointer('cancel',0,0);
  assert.deepEqual(g.trace,[]);
  assert.equal(g.pointer.down,false);
  point(g,'up',0);
  fly(g);
  assert.equal(g.time,0);
  assert.deepEqual(g.phrase,[]);
});

test('actual arrival plays the note, from the second in a chain it also plays an answer',()=>{
  const sounds=[];
  const g=new Night({sound:(...s)=>sounds.push(s)});
  const first=g.stars;
  draw(g,3,1,2,0);
  assert.deepEqual(sounds,[]);
  point(g,'up',0);
  assert.deepEqual(g.queue,[first[3],first[1],first[2],first[0]]);
  assert.deepEqual(g.phrase,[]);
  fly(g,10);
  assert.deepEqual(g.phrase,[]);
  g.action('pulse');
  for(let i=0;i<305&&g.collected<4;i++)g.update(.02);
  assert.deepEqual(g.phrase,[3,1,2,0].map(i=>first[i].note));
  assert.deepEqual(sounds.slice(1),g.phrase.map((n,i)=>[['place','collect','upgrade'][n],1,i>0]));
  assert.equal(g.score,400);
  assert.equal(g.charged,true);
  assert.deepEqual(g.queue,[]);
  assert.deepEqual(g.trace,[]);
  assert.equal(g.target,null);
  assert.equal(g.chart,1);
  const p={...g.p};
  point(g,'up',3);
  fly(g,10);
  assert.deepEqual(g.p,p);
});

test('a stroke ending at sea abandons an uncommitted chain. A new tap can reroute mid-flight',()=>{
  const g=new Night({});
  draw(g,0,1);
  g.onPointer('up',474,314);
  fly(g,25);
  assert.equal(g.started,false);
  assert.deepEqual(g.queue,[]);
  draw(g,0,1,2);
  point(g,'up',2);
  fly(g,10);
  const before=g.time;
  draw(g,1,2);
  fly(g,15);
  assert.ok(g.time>before);
  g.onPointer('cancel',0,0);
  assert.deepEqual(g.queue,g.stars.slice(0,3));
  draw(g,3);
  point(g,'up',3);
  fly(g);
  assert.deepEqual(g.phrase,[g.stars[3].note]);
  assert.deepEqual(g.queue,[]);
  draw(g,2,0);
  point(g,'up',0);
  g.onPointer('down',400,300);
  g.onPointer('up',400,300);
  assert.deepEqual(g.queue,[]);
  fly(g);
  assert.deepEqual(g.p,{x:400,y:300});
  assert.equal(g.collected,1);
});

test('arriving in an overlapping chart must never play a fifth note before the next gesture',()=>{
  const g=new Night({order:[0,2,1]});
  draw(g,1,2,0,3);
  point(g,'up',3);
  g.action('pulse');
  for(let i=0;i<500&&g.collected<4;i++)g.update(.02);
  assert.equal(g.chart,2);
  const touching=g.stars[2];
  assert.ok(Math.hypot(g.p.x-touching.x,g.p.y-touching.y)<=46);
  fly(g,10);
  assert.equal(g.collected,4);
  assert.equal(touching.lit,false);
  point(g,'down',2);
  point(g,'up',2);
  fly(g,2);
  assert.equal(g.collected,5);
  assert.equal(touching.lit,true);
});

test('keyboard digits route by station number, ignore repeats, undo only pending notes, steering releases queue',()=>{
  const g=new Night({});
  for(const key of ['1','2','3','2','0','5','undo'])g.action(key);
  assert.deepEqual(g.queue,g.stars.slice(0,2));
  fly(g,44);
  assert.equal(g.collected,1);
  for(const key of ['1','undo','undo'])g.action(key);
  assert.deepEqual(g.queue,[]);
  assert.equal(g.collected,1);
  g.action('4');
  g.keys.ArrowRight=true;
  g.update(.04);
  assert.deepEqual(g.queue,[]);
  assert.equal(g.target,null);
  assert.equal(g.score,100);
});

test('a route can cross a later star on the third map without reordering the phrase',()=>{
  const g=new Night({order:[2,0,1]});
  // A previous chart may leave the lantern south of this map, directly below station 4.
  g.p={x:488,y:508};
  draw(g,1,2,0,3);
  point(g,'up',3);
  g.action('pulse');
  const expected=g.queue.map(star=>star.note);
  fly(g,310);
  assert.deepEqual(g.phrase,expected);
  assert.equal(g.collected,4);
  assert.equal(g.chart,0);
});

for(const order of [[0,1,2],[1,2,0],[2,0,1],[0,2,1],[2,1,0],[1,0,2]]) {
  test('four stars in one stroke on chart order '+order.join(' → '),()=>{
    const run=new Relay({practice:'night'});
    run.order=order;
    run.start();
    const got=[];
    for(let i=0;i<3;i++) {
      const {game:g}=run;
      assert.equal(g.chart,order[i]);
      const indices=i===1?[3,2,1,0]:[0,1,2,3];
      draw(g,...indices);
      run.tick(.1);
      assert.equal(g.collected,i*4);
      point(g,'up',indices.at(-1));
      g.action('pulse');
      got.push(...indices.map(j=>g.stars[j].note));
      for(let t=0;t<475&&g.collected<(i+1)*4;t++)run.tick(.02);
      assert.equal(g.collected,(i+1)*4);
      assert.deepEqual(g.phrase,got);
    }
    assert.equal(run.state,'won');
    assert.deepEqual(run.phrase,got);
    assert.equal(run.settle({best:42}).best,42);
    assert.ok(run.game.hp>0);
  });
}
