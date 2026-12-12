import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Parking, parkingHint, parkingLevel, slide, gateOpen} from '../public/apps/pocket-arcade-ten/games/parking.mjs';

test('tap a destination or drag past an edge, never through another car',()=>{
  const g=new Parking({relay:true});
  const initial=structuredClone(g.cars);
  g.tap(445,217);
  g.tap(445,147);
  assert.equal(g.cars[1].y,0);
  assert.equal(g.moves,1);
  g.action('undo');
  assert.deepEqual(g.cars,initial);
  g.onPointer('down',445,217);
  g.onPointer('move',445,-300);
  assert.deepEqual(g.cars,initial);
  g.onPointer('cancel',445,-300);
  assert.equal(g.pointer.down,false);
  assert.equal(g.start,null);
  g.onPointer('up',445,-300);
  assert.equal(g.moves,0);
  g.onPointer('down',445,217);
  g.onPointer('up',445,-300);
  assert.equal(g.cars[1].y,0);
  g.onPointer('down',305,287);
  g.onPointer('up',920,287);
  assert.equal(g.cars[0].x,2);
  assert.equal(g.moves,2);
});

test('numbered bays must be occupied on exit and undo releases the gate',()=>{
  const g=new Parking({relay:true,startStage:5});
  assert.equal(g.cars.filter(c=>c.bay!==undefined).length,2);
  assert.equal(gateOpen(g.cars),false);
  for (let i=0;i<50 && !gateOpen(g.cars);i++)g.action('assist');
  assert.ok(gateOpen(g.cars));
  g.action('undo');
  assert.equal(gateOpen(g.cars),false);
  const cars=[{x:0,y:2,h:true,len:2},{x:1,y:0,h:true,len:2,bay:0}];
  assert.equal(slide(cars,0,4),null);
  assert.equal(slide(slide(cars,1,-1),0,4)[0].x,4);
});

test('all six routes can be solved by tapping cells without spending hints',()=>{
  for(let i=0;i<6;i++) {
    const g=new Parking({relay:true,startStage:i});
    assert.deepEqual(g.cars,parkingLevel(i));
    while (!g.completed && g.moves<50) {
      const {id,delta}=parkingHint(g.cars);
      const {x,y,h,len}=g.cars[id];
      const n=g.moves;
      g.tap(305+x*70,147+y*70);
      const offset=delta>0?len:-1;
      g.tap(305+(x+(h?offset:0))*70,147+(y+(h?0:offset))*70);
      assert.equal(g.moves,n+1);
    }
    assert.ok(g.completed && gateOpen(g.cars));
    assert.equal(g.usedHint,false);
  }
});

test('a completed stage stores stars in the original key and leaves other records intact', t=>{
  const saved={'pocket-puzzle-Parking':JSON.stringify({0:{moves:7,stars:3}})};
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>saved[k],setItem:(k,v)=>{saved[k]=v}
  }});
  t.after(()=>{
    if(prior)Object.defineProperty(globalThis,'localStorage',prior);
    else delete globalThis.localStorage;
  });
  const game=new Parking({startStage:5});
  for(let i=0;i<50 && !game.done;i++)game.action('assist');
  assert.equal(game.done,true);
  const result=JSON.parse(saved['pocket-puzzle-Parking']);
  assert.deepEqual(result[0],{moves:7,stars:3});
  assert.equal(result[5].stars,2);
  assert.equal(result[5].moves,game.moves);
});
