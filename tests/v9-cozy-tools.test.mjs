import test from 'node:test';
import assert from 'node:assert/strict';
import {categories,modules} from '../lib/hub/catalog.ts';
import {cozyRoomArt,cozyRoomTools} from '../lib/hub/cozy-room-art.ts';
import {cozyBuildings} from '../lib/hub/cozy-world.ts';
import {createCozyAudio} from '../lib/hub/cozy-audio.ts';

function inside([x,y],polygon){
  let odd=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [a,b]=polygon[i], [c,d]=polygon[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;
  }
  return odd;
}

test('all four porch lights land on their own building',()=>{
  for(const {id} of categories){
    const house=cozyBuildings[id];
    assert.ok(inside(house.ground,house.polygon),id);
  }
});

test('every active tool has one numbered landmark and keeps the canonical launch object',()=>{
  const seen=[];
  for(const {id} of categories){
    const tools=cozyRoomTools(id,modules);
    assert.deepEqual(tools.map(t=>t.number),tools.map((_,i)=>i+1));
    for(const {entry,spot,point} of tools){
      assert.equal(entry,modules.find(m=>m.id===entry.id));
      assert.equal(spot,cozyRoomArt[id].hotspots[entry.id]);
      assert.ok(spot.action && inside(point,spot.polygon),entry.name);
      seen.push(entry.id);
    }
  }
  assert.deepEqual(seen.sort(),modules.filter(entry=>!entry.archived).map(entry=>entry.id).sort());
});

test('the three short games and both journeys keep separate, stable room numbers',()=>{
  const games=cozyRoomTools('games',modules);
  assert.deepEqual(games.filter(t=>!t.spot.journey).map(t=>t.entry.id),['starfall-creature-isles','pocket-arcade-ten','mistbound-letters']);
  assert.deepEqual(games.filter(t=>t.spot.journey).map(t=>t.entry.id),['jlu-campus','xilizhuang-koutou']);
  assert.deepEqual(games.map(t=>t.number),[1,2,3,4,5]);
  assert.deepEqual(cozyRoomTools('games',[]),[]);
});

test('lighting a room, returning to the island and restoring daylight never enable audio',t=>{
  // No window or AudioContext is present until a visitor explicitly opts in.
  const before=globalThis.document;
  globalThis.document=new EventTarget();
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document;});
  const playing=[];
  const audio=createCozyAudio(value=>playing.push(value));
  audio.setRoom(true);
  audio.setNight(true);
  audio.setRoom(false);
  audio.setNight(false);
  audio.dispose();
  assert.ok(!playing.includes(true));
});
