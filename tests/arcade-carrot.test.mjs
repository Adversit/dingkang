import test from 'node:test';
import assert from 'node:assert/strict';
import {Carrot} from '../public/apps/pocket-arcade-ten/defense.mjs';

function tap(g,x,y) {
  g.onPointer('down',x,y);
  g.onPointer('up',x,y);
}
function finishWave(g) {
  for(let i=0;i<1400 && g.active && !g.done;i++) g.update(.025);
  assert.ok(!g.active || g.done);
}

test('empty frost rings cost nothing, one charge for both rings, group bonus once',()=>{
  const g = new Carrot({});
  g.action('wave');
  tap(g,270,285);
  assert.equal(g.charged,true);
  for(let i=0;i<6;i++) g.enemies.push({x:i<3?270:745,y:i<3?285:360,hp:100});
  tap(g,270,285);
  assert.equal(g.gold,270);
  assert.equal(g.charged,false);
  assert.ok(g.enemies[0].ice>0);
  tap(g,745,360);
  assert.equal(g.enemies[4].hp,100);
  assert.equal(g.gold,270);
});

test('two undefended waves end once, next wave recharges and restart is fresh',()=>{
  const results=[];
  const g=new Carrot({finish:r=>results.push(r)});
  g.action('wave');
  for(let i=0;i<135;i++) g.update(.025);
  tap(g,270,285);
  assert.equal(g.charged,false);
  finishWave(g);
  g.action('wave');
  assert.equal(g.charged,true);
  finishWave(g);
  assert.equal(results[0].win,false);
  const gold=g.gold;
  g.action('auto');
  g.update(.03);
  assert.equal(g.gold,gold);
  assert.equal(results.length,1);
  const fresh=new Carrot({});
  assert.deepEqual([fresh.lives,fresh.gold,fresh.wave],[12,240,0]);
});

test('auto builds once, upgrade and sale charge exact costs',()=>{
  const g = new Carrot({});
  g.action('auto');g.action('auto');
  assert.deepEqual(g.towers.map(t=>t.node),[2,5]);
  tap(g,380,275);
  g.action('upgrade');g.action('upgrade');
  assert.equal(g.gold,20);
  assert.equal(g.towers[0].lv,2);
  g.action('sell');
  assert.equal(g.gold,118);
});

test('eight waves can be won through ordinary single taps',()=>{
  let result;
  const g=new Carrot({finish:r=>{result=r}});
  g.action('auto');
  for(let i=0;i<8&&!g.done;i++) {
    for(const [x,y] of [[380,275],[620,340],[135,255],[160,420],[385,525],[850,320]]) {
      tap(g,x,y);
      g.action('upgrade');
    }
    g.action('wave');
    finishWave(g);
  }
  assert.equal(g.wave,8);
  assert.equal(result.win,true);
  assert.ok(result.score>0);
});
