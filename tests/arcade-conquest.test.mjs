import assert from 'node:assert/strict';
import test from 'node:test';
import {Conquest} from '../public/apps/pocket-arcade-ten/arcade.mjs';
import {chartFor} from '../public/apps/pocket-arcade-ten/relay.mjs';

function pick(game, count) {
  const n=game.nodes.find(n=>n.count===count);
  game.onPointer('down',n.x,n.y);
  game.onPointer('up',n.x,n.y);
}

test('conquest ignores water, cancelled gestures, drags and duplicate islands; undo frees a slot',()=>{
  const game=new Conquest({});
  for (const [type,x,y] of [['up',0,0],['cancel',330,155],['up',350,475]]) {
    game.onPointer('down',330,155);
    game.onPointer(type,x,y);
  }
  game.onPointer('up',330,155);
  assert.equal(game.total,0);
  pick(game,2);
  pick(game,2);
  assert.equal(game.total,2);
  game.action('undo');
  game.action('undo');
  assert.equal(game.total,0);
  pick(game,2);
  assert.equal(game.path.length,2);
});

test('the third island settles a miss once, with arithmetic and a fresh retry',()=>{
  const results=[];
  const game=new Conquest({finish:r=>results.push(r)});
  for(const n of [2,3,4,7])pick(game,n);
  game.action('undo');
  assert.equal(results.length,1);
  assert.equal(results[0].win,false);
  assert.match(results[0].text,/2 \+ 3 \+ 4 = 9/);
  assert.equal(game.total,9);
  const retry=new Conquest({});
  assert.equal(retry.total,0);
  assert.equal(retry.score,0);
});

test('three exact routes work with signed values and frozen stage transitions',()=>{
  let next,result;
  const game=new Conquest({choose:(_a,_b,_c,cb)=>{next=cb},finish:r=>{result=r}});
  for(const path of [[2,3,7],[9,7,-4],[14,11,-7]]) {
    for(const n of path) pick(game,n);
    assert.equal(game.total,game.target);
    assert.equal(game.frozen,true);
    game.action('undo');
    assert.equal(game.path.length,4);
    if(!game.done)next(0);
  }
  assert.ok(result.win);
  assert.equal(result.score,1500);
});

test('a relay equation needs three islands, rejects duplicates and settles once',()=>{
  const results=[];
  const game=new Conquest({chart:chartFor(0),finish:r=>results.push(r)});
  for (const n of [1,1,3]) pick(game,n);
  assert.equal(game.total,4);
  assert.equal(results.length,0);
  pick(game,6);
  pick(game,5);
  assert.equal(results.length,1);
  assert.equal(results[0].win,true);
  assert.equal(game.score,500);
  assert.equal(game.frozen,true);
});

test('region plates and island faces share a target, open water does not',()=>{
  const game=new Conquest({chart:chartFor(0)});
  const n=game.nodes[1];
  game.onPointer('down',n.x+21,n.y+95);
  game.onPointer('up',n.x-4,n.y+89);
  assert.equal(game.total,n.count);
  game.action('undo');
  game.onPointer('down',n.x+140,n.y+95);
  game.onPointer('up',n.x,n.y+95);
  assert.equal(game.total,0);
});
