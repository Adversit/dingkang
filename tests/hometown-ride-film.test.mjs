import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {journey} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {filmDuration} from '../public/apps/xilizhuang-koutou/fair/geo-music.mjs';
import {verifiedRoad} from '../public/apps/xilizhuang-koutou/fair/geo-reference.mjs';
import {rideGame} from '../public/apps/xilizhuang-koutou/ride/journey.mjs';
import {rideShot} from '../public/apps/xilizhuang-koutou/ride/film.mjs';

const world=createWorld(JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/roads.json',import.meta.url),'utf8')));
const path=journey(world),road=verifiedRoad(world,path);
const play=rideGame(path,738,road);
for(let i=0;i<12;i++){
  play.pick(i%2);
  play.step();
}

test('short film follows four views on the same road, preserving the finished order',()=>{
  const saved=JSON.stringify(play.gifts);
  const seen=new Set();
  let prev=null;
  for(let t=0;t<filmDuration;t+=1/60){
    const view=rideShot(t,path,false);
    const {m,dusk,index,lens,phase}=view;
    assert.ok(m>=0&&m<=path.length);
    assert.ok(dusk>=0&&dusk<=1);
    if(index===1||index===2)assert.ok(m>road.start&&m<road.end);
    if(prev){
      assert.ok(m>=prev.m);
      assert.ok(dusk>=prev.dusk);
      if(index===prev.index){
        assert.ok(m-prev.m<=.4);
        assert.ok(Math.abs(phase-prev.phase)<.18);
        assert.ok(Math.abs(lens.reach-prev.lens.reach)<.6);
        assert.ok(Math.abs(lens.high-prev.lens.high)<.6);
        assert.ok(Math.abs(view.orbit-prev.orbit)<.03);
      }
    }
    assert.ok(lens.reach>0&&lens.high>0&&lens.fov>20&&lens.fov<88);
    seen.add(index);
    prev=view;
  }
  assert.deepEqual([...seen],[0,1,2,3]);
  assert.equal(rideShot(-1,path,false).m,0);
  assert.equal(rideShot(filmDuration+1,path,false).m,path.length);
  assert.equal(JSON.stringify(play.gifts),saved);
});

test('reduced motion holds one composed still for each basket',()=>{
  for(let i=0;i<4;i++){
    const from=rideShot(filmDuration*(i+.04)/4,path,true);
    const to=rideShot(filmDuration*(i+.91)/4,path,true);
    assert.equal(from.index,i);
    assert.deepEqual(from,to);
  }
});
