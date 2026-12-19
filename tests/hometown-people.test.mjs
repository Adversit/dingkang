import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {facing} from '../public/apps/xilizhuang-koutou/fair/people.mjs';
import {pixels,W,H,people,SETTLED} from '../public/apps/xilizhuang-koutou/fair/people-art.mjs';

function frame(id,options={}){
  const rgba=new Uint8ClampedArray(W*H*4);
  return pixels(rgba,id,options);
}
const stamp=data=>createHash('sha256').update(data).digest('hex');

test('everyone has a distinct readable face, a back and a blink without semi-transparent seams',()=>{
  const portraits=new Set();
  assert.equal(people.length,7);
  assert.equal(new Set(Object.values(SETTLED)).size,4);
  for(const id of people){
    const front=frame(id);
    portraits.add(stamp(front));
    assert.notEqual(stamp(front),stamp(frame(id,{dir:4})),id);
    assert.notEqual(stamp(front),stamp(frame(id,{blink:true})),id);
    const opaque=front.filter((_,i)=>i%4===3);
    assert.ok(opaque.every(a=>a===0||a===255));
    assert.ok(opaque.filter(Boolean).length>=1600);
    assert.ok(new Set(new Uint32Array(front.buffer)).size>20);
  }
  assert.equal(portraits.size,people.length);
});

test('right and left stride poses are exact mirror images and clear previous geometry',()=>{
  const previous=frame('singer',{dir:4,gesture:3});
  for(const dir of [1,2,3])for(const id of people){
    const options={dir,step:Math.PI/2,walk:true};
    const left=new Uint32Array(pixels(previous,id,{...options,dir:-dir}).buffer);
    const right=new Uint32Array(frame(id,options).buffer);
    for(let y=0;y<H;y++){
      const offset=W*y;
      for(let i=0;i<W;i++)assert.equal(left[offset+i],right[offset+W-1-i]);
    }
  }
});

test('twenty walking phases have distinct silhouettes or moving garments and feet stay near the floor',()=>{
  for(const id of people){
    const cycle=new Set();
    for(let k=0;k<20;k++){
      const rgba=frame(id,{dir:2,walk:true,step:k*Math.PI/10});
      const row=Math.floor(new Uint32Array(rgba.buffer).findLastIndex(Boolean)/W);
      assert.ok(row>=H-6&&row<H,id+' last row '+row);
      cycle.add(stamp(rgba));
    }
    assert.equal(cycle.size,20,id);
  }
});

test('camera-relative poses use hysteresis at the side seams and wrap behind the player',()=>{
  for(let dir=-3;dir<=4;dir++)assert.equal(facing(dir*Math.PI/4),dir);
  const threshold=Math.PI/8;
  assert.equal(facing(threshold+.02,0),0);
  assert.equal(facing(threshold-.02,1),1);
  assert.equal(facing(threshold+.1,0),1);
  assert.equal(facing(-Math.PI+.01,4),4);
  assert.equal(facing(Math.PI*2-.03,0),0);
});
