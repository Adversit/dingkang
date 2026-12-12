import test from 'node:test';
import assert from 'node:assert/strict';
import { Merge } from '../public/apps/pocket-arcade-ten/games/merge.mjs';

function tap(g,...ids) {
  for (const i of ids) {
    const {x,y}=g.cell(i);
    g.onPointer('down',x,y);
    g.onPointer('up',x,y);
  }
}

test('first move starts tide and merging clears only the destination lane',()=>{
  const g=new Merge({});
  g.onPointer('down', -10,100);
  g.update(.5);
  assert.equal(g.time,0);
  g.enemies.push({lane:0,y:170,hp:1,heavy:false});
  tap(g,0,1);
  assert.equal(g.turrets[1].lv,2);
  assert.equal(g.turrets[0], null);
  assert.deepEqual(g.enemies.map(e=>e.lane),[0]);
  assert.equal(g.score,70);
  assert.equal(g.gold,127);
  tap(g,2,1,2);
  assert.equal(g.selected,2);
  tap(g,5);
  assert.equal(g.turrets[2],null);
  assert.ok(g.linked(1));
  g.update(.02);
  assert.equal(g.enemies.length,0);
  assert.ok(g.turrets[1].timer < 1);
});

test('original relay input still reaches level three and cannot leak a regular finish',()=>{
  const g=new Merge({relay:true});
  g.action('buy');
  g.action('buy');
  tap(g,0,1,2,3,1,3);
  assert.equal(g.turrets[3].lv,3);
  for(let i=0;i<2000;i++) g.update(.04);
  assert.equal(g.done,false);
  assert.equal(g.base,100);
});

test('unaffordable build, level cap and sale preserve resources',()=>{
  const g=new Merge({});
  tap(g,2,3,4,5,6);
  assert.equal(g.gold,0);
  assert.equal(g.turrets[6],null);
  g.turrets[0].lv=g.turrets[1].lv=6;
  tap(g,0,1);
  assert.equal(g.turrets[0].lv,6);
  assert.equal(g.turrets[1].lv,6);
  g.action('sell');
  assert.equal(g.gold,480);
  assert.equal(g.turrets[1],null);
});

test('eight waves end once, failure locks input and retry starts fresh',t=>{
  let seed=923;
  t.mock.method(Math,'random',()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
  for (const win of [true,false]) {
    const outcomes=[];
    const g=new Merge({finish:r=>outcomes.push(r)});
    tap(g,0,1);
    for(let frame=0;frame<2000;frame++){
      if(win && g.gold>=30 && g.turrets.includes(null)) g.action('buy');
      g.update(.04);
    }
    assert.equal(outcomes.length,1);
    assert.equal(outcomes[0].win,win);
    if(win) assert.equal(g.wave,8);
    const score=g.score;
    tap(g,1,2);
    g.update(.02);
    assert.equal(g.score,score);
  }
  const retry=new Merge({});
  assert.deepEqual([retry.time,retry.score,retry.base,retry.gold],[0,0,100,120]);
});

test('drawing is repeatable without changing the board',()=>{
  const g=new Merge({});
  tap(g,0,1,5);
  const state=JSON.stringify(g);
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{})});
  g.draw(c);
  g.draw(c);
  assert.equal(JSON.stringify(g),state);
});
