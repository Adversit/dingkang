import test from 'node:test';
import assert from 'node:assert/strict';
import {WaterSort, waterHint, waterSolved} from '../public/apps/pocket-arcade-ten/puzzles.mjs';

const click=(g,i)=>{const p=g.positions()[i];g.tap(p.x,p.y)};

test('resonance combines two top layers in one move and undo restores the charge',()=>{
  const g=new WaterSort({relay:true});
  const before=structuredClone(g.tubes);
  click(g,0);
  g.action('resonate');
  assert.deepEqual(g.tubes[0],[0,0,0]);
  assert.deepEqual(g.tubes[3],[3,0,2]);
  assert.deepEqual(g.tubes[4],[1,3]);
  assert.equal(g.moves,1);
  assert.equal(g.charged,false);
  g.action('resonate');
  assert.equal(g.moves,1);
  g.action('undo');
  assert.deepEqual(g.tubes,before);
  assert.equal(g.charged,true);
  assert.equal(g.moves,0);
  assert.equal(g.pourTrail,null);
});

test('empty and single-source targets cost nothing, including a same-bottle tap',()=>{
  const g=new WaterSort({relay:true});
  g.tubes=[[0],[0],[2,1],[],[2],[1]];
  const before=structuredClone(g.tubes);
  for(const i of [0,0,3]){
    click(g,i);
    g.action('resonate');
  }
  g.tap(-30,100);
  assert.deepEqual(g.tubes,before);
  assert.equal(g.moves,0);
  assert.equal(g.history.length,0);
  assert.equal(g.charged,true);
});

test('all six manual solutions reach the independent three-star target, and lock on completion',()=>{
  for(let startStage=0;startStage<6;startStage++){
    const g=new WaterSort({relay:true,startStage});
    while(!g.completed && g.moves<20){
      const move=waterHint(g.tubes);
      assert.ok(move);
      click(g,move.from);
      click(g,move.to);
    }
    assert.ok(g.completed && waterSolved(g.tubes));
    assert.ok(g.moves<=g.par());
    assert.equal(g.usedHint,false);
    const moves=g.moves;
    g.action('undo');
    assert.equal(g.moves,moves);
    g.load();
    assert.ok(g.charged && !g.completed && !g.moves);
  }
});

test('the opening resonance still admits a solution and the hint marks the real next target',()=>{
  const g=new WaterSort({relay:true});
  click(g,0);
  g.action('resonate');
  g.action('hint');
  assert.equal(g.destinations()[g.hint],true);
  assert.equal(g.usedHint,true);
  while(!g.completed && g.moves<20) {
    assert.ok(waterHint(g.tubes));
    g.action('assist');
  }
  assert.ok(g.completed);
});
