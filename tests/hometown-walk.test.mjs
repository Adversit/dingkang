import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACES} from '../public/apps/xilizhuang-koutou/fair/rules.mjs';
import {lanes,arrivals,stroll,roadPosition} from '../public/apps/xilizhuang-koutou/fair/paths.mjs';

const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const stops=Object.keys(PLACES);
test('every marked road follows the same centre used by the town geometry',()=>{
  assert.deepEqual(Object.keys(arrivals).sort(),stops.slice().sort());
  for(const [name,nodes] of Object.entries(lanes)){
    assert.deepEqual(nodes[0],arrivals.village);
    assert.deepEqual(nodes.at(-1),arrivals[name]);
    for(const point of nodes)assert.ok(d(point,roadPosition(point))<1e-6);
  }
});
for(const a of stops)for(const b of stops)if(a!==b){
  test('walk from '+a+' to '+b+' via the junction without a jump or a shortcut',()=>{
    const route=stroll(a);
    assert.equal(route.near,a);
    route.go(b);
    let frames=0,centre=false,gate=false;
    while(route.moving&&frames<800){
      const last=route.point;
      route.advance(1/60,0,0,false);
      frames++;
      const here=route.point;
      assert.ok(d(last,here)<=.1,'bounded stride');
      assert.ok(d(here,roadPosition(here))<.001,'on a marked road');
      if(Math.abs(here.x)<.2&&Math.abs(here.z-8.28)<.22)centre=true;
      if(here.z<5.1&&here.z>3.1&&Math.abs(here.x)<3){
        assert.ok(Math.abs(here.x)<.58);
        gate=true;
      }
      assert.ok(here.z>-16,'inside the railing');
    }
    assert.ok(centre);
    assert.equal(gate,a==='lake'||b==='lake');
    assert.ok(frames>120&&frames<800);
    assert.equal(route.near,b);
    assert.equal(route.moving,false);
    assert.equal(d(route.point,arrivals[b]),0);
  });
}

test('a ground tap can change course mid-journey, including reduced motion',()=>{
  const route=stroll('market');
  route.go('orchard');
  for(let i=0;i<36;i++)route.advance(.1,0,0,false);
  const hold=route.point;
  route.aim({x:0,z:-900});
  assert.deepEqual(route.point,hold);
  route.advance(0,0,0,true);
  assert.equal(route.near,'lake');
  assert.ok(route.point.z>-16);
  assert.equal(route.moving,false);
  route.go('market');
  route.cancel();
  route.advance(.1,0,0,false);
  assert.equal(route.near,'lake');
  assert.equal(route.moving,false);
});
test('manual input cancels navigation, follows the gate and cannot enter the lake or private yards',()=>{
  const route=stroll('village');
  route.go('orchard');
  route.advance(.05,0,-1,false);
  assert.equal(route.moving,false);
  for(let i=0;i<90;i++){
    route.advance(.1,.27,-1,false);
    if(route.point.z<5.2&&route.point.z>3.1)assert.ok(Math.abs(route.point.x)<.6);
    assert.ok(route.point.z>-16);
  }
  assert.equal(route.near,'lake');
  const old=route.point;
  route.advance(0,-1,0,false);
  assert.deepEqual(route.point,old);
  route.go('village');
  route.advance(.1,0,0,true);
  for(let i=0;i<10;i++)route.advance(.1,0,1,false);
  assert.ok(route.point.z<9.6);
});
test('automatic travel time uses frame duration and does not accelerate on diagonal input',()=>{
  const fast=stroll('market'),slow=stroll('market');
  for(const journey of [fast,slow])journey.go('lake');
  for(let i=0;i<120;i++)fast.advance(1/60,0,0,false);
  for(let i=0;i<40;i++)slow.advance(1/20,0,0,false);
  assert.ok(d(fast.point,slow.point)<.001);
  const start=arrivals.village;
  const test=stroll('village');
  test.advance(.05,1,1,false);
  assert.ok(d(start,test.point)>.18&&d(start,test.point)<.24);
});
