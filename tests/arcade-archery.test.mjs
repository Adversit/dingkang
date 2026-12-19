import test from 'node:test';
import assert from 'node:assert/strict';
import { Archery } from '../public/apps/pocket-arcade-ten/games/archery.mjs';

function tap(game, id) {
  const {x,y} = game.targets[id];
  game.onPointer('down',x,y);
  game.onPointer('up',x,y);
}

test('silent opening waits for an actual bell and rewards precise timing', () => {
  const g=new Archery({});
  g.onPointer('down',1,1);
  g.onPointer('up',480,310);
  g.update(30);
  assert.equal(g.time,0);
  assert.equal(g.hearts,3);
  tap(g,1);
  const first=g.score;
  assert.equal(g.hits,1);
  assert.notEqual(g.target,1);
  g.update(g.period*.75);
  tap(g,g.target);
  assert.ok(g.score>first*2);
  const left=g.elapsed;
  g.frozen=true;
  tap(g,g.target);
  g.update(5);
  assert.equal(g.elapsed,left);
  assert.equal(g.hits,2);
});

test('wrong taps and timeout lose a heart each, retry resets the entire round', () => {
  const result=[];
  const g=new Archery({finish:r=>result.push(r)});
  tap(g,0);
  assert.equal(g.hearts,2);
  g.update(g.period);
  assert.equal(g.hearts,1);
  tap(g,0);
  tap(g,1);
  g.update(30);
  assert.equal(result.length,1);
  assert.equal(result[0].win,false);
  assert.equal(g.hits,0);
  assert.equal(new Archery({}).hearts,3);
});

test('twelve taps complete three faster phrases exactly once', () => {
  const result=[];
  const g=new Archery({finish:r=>result.push(r)});
  const first=g.period;
  for(let i=0;i<12;i++)g.action(String(g.target));
  g.action(String(g.target));
  assert.equal(g.hits,12);
  assert.equal(result.length,1);
  assert.ok(result[0].win);
  assert.ok(g.period<first);
});

test('the last chapter plays the twelve collected notes, including repeated bells',()=>{
  const phrase=[2,1,1,0,2,0,2,2,0,1,2,1];
  const results=[];
  const game=new Archery({phrase,finish:r=>results.push(r)});
  for(const [i,note] of phrase.entries()) {
    assert.equal(game.target,note);
    tap(game,note);
    assert.equal(game.hits,i+1);
  }
  assert.deepEqual(game.played,phrase);
  assert.equal(results.length,1);
  assert.ok(results[0].win);
});

test('the visible strike cue above a bell is tappable without hitting its neighbours',()=>{
  const game=new Archery({phrase:[0,2,1,1,0,2,1,0,1,2,0,2]});
  const [first,,last]=game.targets;
  game.onPointer('down',last.x,last.y-146);
  assert.equal(game.started,false);
  game.onPointer('down',first.x,first.y-146);
  assert.deepEqual(game.played,[0]);
  game.onPointer('down',last.x-48,last.y-158);
  assert.deepEqual(game.played,[0,2]);
  assert.equal(game.hearts,3);
});
