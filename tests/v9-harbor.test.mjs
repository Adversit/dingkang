import assert from 'node:assert/strict';
import test from 'node:test';
import {beacon, beamTarget, isHarborWater} from '../components/hub-scenes/harbor-water.ts';

test('the light sweeps both sides of the rock and keeps its brightest pass over the lake', () => {
  const positions=Array.from({length:321},(_,i)=>beamTarget(i/20));
  assert.ok(positions.some(p=>p.x<beacon.x-480));
  assert.ok(positions.some(p=>p.x>beacon.x+480));
  const brightest=positions.reduce((a,b)=>a.intensity>b.intensity?a:b);
  assert.ok(isHarborWater(brightest.x,brightest.y));
  for(const [i,p] of positions.entries()){
    assert.ok(p.intensity>=0 && p.intensity<=1);
    if(i)assert.ok(Math.hypot(p.x-positions[i-1].x,p.y-positions[i-1].y)<20);
  }
});

test('a tap steers the beam to open water, then gives control back to the sweep', () => {
  const tap={x:1080,y:582,time:2};
  const aim=beamTarget(2.4,tap);
  assert.equal(aim.x,tap.x);
  assert.equal(aim.y,tap.y);
  assert.deepEqual(beamTarget(2,tap),beamTarget(2));
  assert.deepEqual(beamTarget(4,tap),beamTarget(4));
  assert.ok(aim.intensity>beamTarget(2.4).intensity);
});
