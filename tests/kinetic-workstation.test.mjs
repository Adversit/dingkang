import assert from 'node:assert/strict';
import test from 'node:test';
import {moduleById, musicBoxDemo} from '../lib/hub/catalog.ts';
import {
  deskTools, deskViewKey, readDeskView, saveDeskView,
  stationFrame, stationIndex, stationSlot, stationStep,
} from '../lib/hub/kinetic-workstation.ts';

test('the orbit only references guest-facing active entries from the real directory',()=>{
  assert.equal(deskTools.length,6);
  assert.equal(new Set(deskTools.map(tool=>tool.id)).size,6);
  assert.equal(new Set(deskTools.map(tool=>tool.name)).size,6);
  for(const {id} of deskTools){
    if(id===musicBoxDemo.id)continue;
    const entry=moduleById(id);
    assert.ok(entry&&!entry.archived,id);
  }
});

test('only the local view switch is saved; incorrect inputs never become UI state',t=>{
  const values=new Map([['old','untouched']]);
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>values.get(key),setItem:(k,v)=>values.set(k,v),
  }});
  assert.equal(readDeskView(),'3d');
  assert.equal(saveDeskView('2d'),true);
  assert.equal(readDeskView(),'2d');
  assert.equal(saveDeskView('3d'),true);
  assert.deepEqual([...values],[['old','untouched'],[deskViewKey,'3d']]);
  for(const invalid of ['', '2D','null','wrong']){
    values.set(deskViewKey,invalid);
    assert.equal(readDeskView(),'3d');
  }
  Object.defineProperty(globalThis,'localStorage',{get(){throw new Error('denied');}});
  assert.equal(readDeskView(),'3d');
  assert.equal(saveDeskView('2d'),false);
});

test('a forward or reverse turn converges on the item nearest the launch position',()=>{
  for(let step=-36;step<=36;step++){
    for(const delta of [-.49,0,.49]){
      const turn=(step+delta)*stationStep;
      const index=stationIndex(turn);
      assert.ok(index>=0&&index<deskTools.length);
      const error=Math.acos(Math.cos(turn+index*stationStep));
      assert.ok(error<stationStep/2);
    }
  }
});

test('every resting position and the full drag arc fit each camera frame',()=>{
  for(const [width,height] of [[288,244],[358,303],[422,245],[550,466],[805,594]]){
    const {unit,cx,cy}=stationFrame(width,height);
    assert.ok(unit>=25);
    for(let deg=0;deg<360;deg++){
      const {x,y,scale}=stationSlot(deg*Math.PI/180);
      assert.ok(cx-Math.abs(x)*unit>=unit*scale);
      assert.ok(cy-Math.abs(y)*unit>=.9*unit*scale);
      assert.ok(Math.hypot(x,y)>2.78,'tool clears the clock');
    }
  }
});
