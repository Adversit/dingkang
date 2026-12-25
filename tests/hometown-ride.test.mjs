import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {verifiedRoad} from '../public/apps/xilizhuang-koutou/fair/geo-reference.mjs';
import {corridor} from '../public/apps/xilizhuang-koutou/ride/corridor.mjs';
import {journey, checkBuildings} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {bundle,completeSet,offer,rideGame,ridingLine,stations} from '../public/apps/xilizhuang-koutou/ride/journey.mjs';

const world=createWorld(JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/roads.json',import.meta.url),'utf8')));
const path=journey(world);

test('one of each or three of a kind makes a basket, bonus follows the customer',()=>{
  assert.equal(bundle([2,1,0]),'mix');
  assert.equal(bundle([1,1,1]),'same');
  assert.equal(bundle([2,1,2]),'loose');
  assert.equal(bundle([0,0]),null);
  assert.equal(completeSet(1,2),0);
  assert.equal(completeSet(2,2),2);
  assert.equal(completeSet(0,1),2);
  const play=rideGame(path,42);
  for (let i=0;i<12;i++) {
    const tray=play.basket();
    const choices=play.pair;
    const desired=play.order;
    let pick=0;
    if (tray.length===1) pick=choices.findIndex(x=>(x===tray[0])===(desired==='same'));
    if (tray.length===2) pick=choices.indexOf(completeSet(...tray));
    assert.ok(play.pick(pick));
    play.step();
  }
  assert.equal(play.score,600);
  assert.equal(play.gifts.length,4);
  assert.equal(play.m,path.length);
  assert.equal(play.finished,true);
  assert.equal(play.pick(0),false);
});

test('every first and second choice admits a correct last selection and never two identical buttons',()=>{
  for(let seed=0;seed<48;seed++) for(let basket=0;basket<4;basket++) {
    const pair=offer(seed,basket,[]);
    assert.equal(new Set(pair).size,2);
    for(const a of pair){
      const next=offer(seed,basket,[a]);
      assert.equal(new Set(next).size,2);
      assert.ok(next.includes(a));
      for(const b of next) {
        const last=offer(seed,basket,[a,b]);
        assert.equal(new Set(last).size,2);
        assert.ok(last.includes(completeSet(a,b)));
        assert.ok(last.every(id=>id>=0&&id<3));
      }
    }
  }
});

test('rider follows the 127 route nodes and the camera has no angle discontinuities',()=>{
  const route=ridingLine(path);
  for(const stop of path.stops) {
    const point=route.pose(stop.m);
    assert.ok(Math.hypot(point.x-stop.x,point.z-stop.z)<.001);
  }
  assert.deepEqual(route.bends.map(x=>Math.round(x)),[1165,1239,4446,4715,4988,5048]);
  let last=route.pose(0);
  for(let m=1;m<=path.length;m++){
    const point=route.pose(m);
    assert.ok(Math.abs(Math.sin(point.yaw-last.yaw))<.13,m);
    assert.ok(Math.abs(Math.sin(point.look-last.look))<.055,m);
    last=point;
  }
  assert.equal(stations.length,12);
  assert.ok(stations.at(-1)<path.length);
});

test('auto travel slows before a turn, holds without an input, ignores rapid double picks and freezes while paused',()=>{
  const play=rideGame(path,3);
  for(let i=0;i<200;i++)play.advance(.1);
  assert.equal(play.picks.length,0);
  assert.ok(play.m>0 && play.m<stations[0]);
  const at=play.m;
  play.advance(.1);
  assert.equal(play.m,at);
  play.paused=true;
  assert.equal(play.pick(0),false);
  play.advance(.1);
  assert.equal(play.m,at);
  play.paused=false;
  let elapsed=0,near=0,fast=0;
  while(!play.finished && elapsed<360){
    if(play.choosing){
      assert.equal(play.pick(1),true);
      assert.equal(play.pick(0),false);
    }
    const prev=play.m;
    play.advance(.05);
    assert.ok(play.m>=prev && play.m<=path.length);
    if(Math.abs(play.m-1165)<3)near=Math.max(near,play.speed);
    if(Math.abs(play.m-1700)<10)fast=Math.max(fast,play.speed);
    elapsed+=.05;
  }
  assert.ok(near>0 && near<12 && fast>27,[near,fast]);
  assert.equal(play.picks.length,12);
  assert.equal(play.finished,true);
  assert.ok(elapsed>130 && elapsed<285,elapsed);
  assert.equal(play.score,play.gifts.reduce((sum,g)=>sum+g.score,0));
});

test('replay varies while reduced motion and real-time play return the same harvest',()=>{
  const play=rideGame(path,57),quiet=rideGame(path,57);
  for(let i=0;i<12;i++){
    if(!play.choosing) for(let n=0;!play.choosing && n<600;n++)play.advance(.1);
    assert.deepEqual(play.pair,quiet.pair);
    const choice=i%3===0?1:0;
    assert.ok(play.pick(choice));
    assert.ok(quiet.pick(choice));
    quiet.step();
  }
  for(let n=0;n<500 && !play.finished;n++)play.advance(.1);
  assert.deepEqual(play.picks,quiet.picks);
  assert.deepEqual(play.gifts,quiet.gifts);
  assert.equal(play.m,path.length);
  assert.notDeepEqual(offer(0,0,[]),offer(321,0,[]));
});

test('every station and metre of road stay clear of the rendered buildings',()=>{
  const data=['footprints','footprints-extra'].flatMap(id=>checkBuildings(
    JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+id+'.json',import.meta.url),'utf8')),world));
  const snapshot=JSON.stringify(data);
  const scene=corridor(world,data);
  assert.equal(data.length,4083);
  assert.equal(scene.footprints.length,data.length);
  assert.equal(JSON.stringify(data),snapshot);
  const solid=scene.footprints.filter(p=>!p.roadOverlap&&!p.waterOverlap);
  const lots=corridor({...world,edges:[]},solid);
  const ref=verifiedRoad(world,path);
  const line=ridingLine(path,ref);
  assert.equal(line.lane(ref.start),0);
  assert.equal(line.lane(ref.end),0);
  assert.ok(line.lane(3150)>2);
  for(let m=0;m<=path.length;m++){
    const width=scene.radiusAt(m);
    const {x,z,yaw}=line.pose(m);
    const shift=line.lane(m);
    assert.ok(shift>=0&&shift+.76<width);
    assert.ok(lots.free(x-Math.cos(yaw)*shift,z+Math.sin(yaw)*shift,.65),'clear at '+m);
    assert.equal(scene.free(x,z,.3),false,'no crops in the road at '+m);
    assert.ok(Math.abs(shift-line.lane(m+1))<.1);
  }
  for(const m of stations)assert.ok(scene.radiusAt(m)>line.lane(m)+1.27);
});
