import assert from 'node:assert/strict';
import test from 'node:test';
import {isHarborWater, skiffPosition, waveRings} from '../components/hub-scenes/harbor-water.ts';

test('the skiff stays on the lake inside the portrait and desktop home crops for a full crossing', () => {
  for (const [width,height] of [[320,330],[320,440],[375,374],[390,388],[812,216],[1440,490]]) {
    const scale = Math.max(width/2172, height/724);
    const left = (width-2172*scale)*.52;
    const top = (height-724*scale)*.58;
    const positions = [];
    for (let t=0; t<=42; t+=.25) {
      const {x,y} = skiffPosition(t,width/height);
      assert.ok(isHarborWater(x,y));
      assert.ok((x-48)*scale+left>=0 && (x+48)*scale+left<=width);
      assert.ok((y-34)*scale+top>=0 && y*scale+top<=height);
      if (width<=390) assert.ok(y*scale+top<height-62);
      positions.push(x*scale);
    }
    assert.ok(Math.max(...positions)-Math.min(...positions)>48);
  }
});

test('ripples start on open water but avoid the mountain, cabins and foreground rocks', () => {
  for (const [x,y] of [[420,379],[995,553],[1338,632],[1690,566]]) assert.ok(isHarborWater(x,y));
  for (const [x,y] of [[442,212],[886,461],[888,503],[1364,337],[1540,599],[1980,632]]) assert.ok(!isHarborWater(x,y));
});

test('pressing the water creates a longer three-ring pulse while moving makes a single wake', () => {
  assert.equal(waveRings(.03,true).length,1);
  const press=waveRings(.6,true), move=waveRings(.6,false);
  assert.equal(press.length,3);
  assert.equal(move.length,1);
  assert.ok(press[0].radius>move[0].radius && press[0].opacity>move[0].opacity);
  assert.equal(waveRings(1.2,false).length,0);
  assert.equal(waveRings(2,true).length,0);
});
