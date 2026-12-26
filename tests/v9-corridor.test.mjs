import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {checkBuildings,decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {parseMapPlace,mapWelcome} from '../lib/hub/theme.ts';
import {project} from '../public/apps/xilizhuang-koutou/fair/geo-camera.mjs';
import {block,roadbook,overview,airCamera,passed,nearestPin,limit,focus,games} from '../public/apps/xilizhuang-koutou/corridor/route.mjs';
import {cropHouses} from '../public/apps/xilizhuang-koutou/corridor/relief.mjs';
import {flight,screenLanes} from '../public/apps/xilizhuang-koutou/corridor/flight.mjs';

const home=new URL('../public/apps/xilizhuang-koutou/',import.meta.url);
const data=name=>JSON.parse(readFileSync(new URL('data/'+name+'.json',home),'utf8'));
const world=createWorld(data('roads'));
const {path,points,stops}=roadbook(world);
const surface=readFileSync(new URL('data/terrain.bin',home));
const {groundAt}=decodeTerrain(surface.buffer.slice(surface.byteOffset,surface.byteOffset+surface.byteLength),world.data.origin);

test('shared deep links enter only their permitted place, including a repeated invalid parameter',async t=>{
  t.after(()=>delete globalThis.location);
  globalThis.location=new URL('https://example.org/apps/xilizhuang-koutou/index.html');
  const {mapEntry,corridorPlaces}=await import('../public/apps/xilizhuang-koutou/fair/geo.mjs');
  for(const mode of ['route','ride','town','lake','village',...corridorPlaces]){
    location.search='?map='+mode;
    assert.equal(mapEntry(),mode);
    assert.equal(parseMapPlace(mode),mode);
    location.search+='&map='+mode;
    assert.equal(mapEntry(),null);
  }
  for(const value of ['','__proto__','constructor','Pool','../stops','https://elsewhere/']){
    location.search='?map='+encodeURIComponent(value);
    assert.equal(mapEntry(),null);
  }
  assert.deepEqual([...corridorPlaces],['sandbox','flight','kite',...games.map(g=>g.id)]);
  assert.deepEqual(games.filter(g=>!g.extra).map(g=>g.id),['pool','ridge','guardian','cards','indigo','echo','ferry']);
  assert.deepEqual(games.filter(g=>g.extra).map(g=>g.id),['touhu']);
  for(const {id,label,load} of games){
    assert.equal(mapWelcome[id],label);
    assert.equal((await load()).openStop,(await import(new URL('stops/'+id+'/main.mjs',home))).openStop);
    assert.ok(corridorPlaces.has(id));
    assert.equal(typeof (await import(new URL('stops/'+id+'/main.mjs',home))).openStop,'function');
  }
});

test('the full relief includes every crossing and exactly the intact footprints of the original block',()=>{
  assert.equal(path.stops.length,127);
  assert.ok(Math.abs(path.length-5322.36)<.02);
  assert.equal(points.length,19);
  assert.equal(stops[0],0);
  assert.equal(stops.at(-1),points.length-1);
  for(const [i,p] of points.entries()){
    assert.equal(passed(points,p.m),i);
    assert.ok(Math.abs(p.x-block.x)<block.halfW&&Math.abs(p.z-block.z)<block.halfD);
    assert.ok(groundAt(p.x,p.z)>block.base);
    if(i>0)assert.ok(points[i-1].m<p.m);
  }
  const footprints=['footprints','footprints-extra'].flatMap(name=>checkBuildings(data(name),world));
  assert.equal(cropHouses(footprints).length,2846);
  assert.deepEqual(cropHouses([{points:[[0,0],[0,1],[4700,1]]}]),[]);
});

test('portrait overview, individual stops and every flying camera use the same geographical axes',()=>{
  for(const [w,h] of [[320,332],[390,520],[844,248],[1440,693]]){
    const view=overview(w,h);
    const pins=points.map(p=>project(view,p,groundAt,false));
    for(const [i,s] of pins.entries()){
      assert.ok(s.x>0&&s.y>0&&s.x<w&&s.y<h);
      assert.equal(nearestPin(pins,s,16),i);
      const lens=focus(points[i],w,h);
      assert.deepEqual(project(lens,points[i],groundAt,false),{x:w/2,y:h/2});
      assert.ok(limit({...lens,x:999999,mpp:-10}).mpp>0);
    }
  }
  for(let m=0;m<path.length;m+=3){
    const rig=airCamera(path,m,groundAt,true);
    assert.ok(rig.eye[1]-groundAt(rig.eye[0],rig.eye[2])>20);
    assert.ok(rig.look.every(Number.isFinite));
  }
});

for(const n of [1,2])test('all four seals can be earned and scored exactly once with '+n+' human pilot(s)',()=>{
  const {state,steer,advance}=flight(path.length,n);
  for(const gate of state.gates){
    for(let j=0;j<n;j++)steer(j,gate.lanes[j]);
    assert.equal(advance(gate.m)[0].ok,true);
    assert.equal(advance(gate.m).length,0);
    assert.equal(advance(gate.m-1).length,0);
  }
  assert.equal(state.done,false);
  advance(path.length+40);
  assert.equal(state.high,20);
  assert.equal(state.seals.length,4);
  assert.equal(state.score,3490);
  assert.equal(state.done,true);
  assert.equal(advance(path.length+400).length,0);
  assert.equal(flight(path.length,n).state.score,0);
});

test('one wrong wing cannot earn a joint seal, and dropped frames consume only gates crossed',()=>{
  const {state,steer,advance}=flight(path.length,2);
  steer(0,10);steer(1,-20);steer(1,NaN);
  assert.deepEqual(state.lanes,[1,-1]);
  const events=advance(state.gates[4].m);
  assert.equal(events.length,5);
  assert.equal(events[4].ok,false);
  assert.equal(events[4].points,40);
  assert.equal(state.seals.length,0);
  assert.equal(state.streak,0);
  assert.equal(advance(Infinity).length,0);
  assert.equal(advance(path.length).length,15);
  assert.equal(state.done,true);
  assert.throws(()=>flight(10,3),RangeError);
  for(const w of [320,375,390,844,1440]){
    const x=screenLanes(w,480);
    assert.ok(x(1,0,true)<w/2&&x(-1,1,true)>w/2);
  }
});
