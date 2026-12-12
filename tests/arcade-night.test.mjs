import test from 'node:test';
import assert from 'node:assert/strict';
import { Night } from '../public/apps/pocket-arcade-ten/survival.mjs';

function tap(game,x,y) {
  game.onPointer('down',x,y);
  game.onPointer('up',x,y);
}
function run(game,seconds) {
  for (let step=0;step<seconds*50;step++) game.update(.02);
}

test('first star waits for input, a tap keeps moving, cancelling a drag stops it',()=>{
  const g=new Night({});
  tap(g,-1,5);
  run(g,2);
  assert.equal(g.time,0);
  tap(g,225,160);
  run(g,1.2);
  assert.equal(g.collected,1);
  g.onPointer('down',700,450);
  g.onPointer('move',450,500);
  g.onPointer('cancel',450,500);
  const pos={...g.p};
  run(g,.2);
  assert.deepEqual(g.p,pos);
});

test('one pulse per constellation stops pursuit for three seconds',()=>{
  const g=new Night({});
  tap(g,225,160);
  const start=structuredClone(g.shades);
  g.action('pulse');
  run(g,2);
  g.action('pulse');
  assert.deepEqual(g.shades,start);
  run(g,1.2);
  assert.notDeepEqual(g.shades,start);
});

test('three traversals by touch win once with a fresh pulse at every new chart',()=>{
  const results=[];
  const g=new Night({finish:r=>results.push(r)});
  for(let i=0;i<3;i++) {
    assert.equal(g.charged,true);
    const route=[...g.stars];
    for(const point of route) {
      tap(g,point.x,point.y);
      if(point===route[0])g.action('pulse');
      for(let k=0;k<130&&!point.lit;k++)g.update(.02);
      assert.equal(point.lit,true);
    }
  }
  run(g,50);
  assert.equal(g.collected,12);
  assert.equal(results.length,1);
  assert.ok(results[0].win);
  assert.ok(results[0].score>=1200);
});

test('standing still loses once, restart clears progress, deadline ends the round',()=>{
  const results=[];
  const g=new Night({finish:r=>results.push(r)});
  tap(g,225,160);
  run(g,55);
  assert.equal(g.hp,0);
  assert.equal(results.length,1);
  assert.equal(results[0].win,false);
  const retry=new Night({finish:r=>results.push(r)});
  assert.equal(retry.collected,0);
  assert.equal(retry.hp,3);
  retry.keys.ArrowLeft=true;
  retry.time=44.99;
  retry.update(.02);
  assert.equal(results.length,2);
  assert.match(results[1].text,/时间/);
});
