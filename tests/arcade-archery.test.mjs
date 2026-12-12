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

test('relay accepts any order and counts each bell once, without ordinary settlement', () => {
  const g=new Archery({relay:true,finish:()=>assert.fail('normal result')});
  tap(g,2);tap(g,2);
  assert.equal(g.hits,1);
  g.action('bell');
  g.action('bell');
  g.action('bell');
  assert.equal(g.hits,3);
  assert.equal(g.frozen,false);
  assert.equal(g.score,0);
});
