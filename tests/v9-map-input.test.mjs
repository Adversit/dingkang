import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project } from '../public/apps/xilizhuang-koutou/fair/geo-camera.mjs';
import { bindTravel } from '../public/apps/xilizhuang-koutou/fair/geo-controls.mjs';

function map(t,width,height,flat){
  const stage=new EventTarget(), abort=new AbortController();
  const left=76,top=109;
  Object.assign(stage,{clientHeight:height,clientWidth:width,focus(){},setPointerCapture(){},
    getBoundingClientRect:()=>({left,top,width,height})});
  const v={width,height,x:632,z:-529,yaw:.21,tilt:.82,mpp:3};
  const target={x:v.x+168,z:v.z-121};
  const locate=()=>project(v,target,()=>0,flat);
  const initial=locate(),picked=[];
  const prev=globalThis.window;
  globalThis.window=new EventTarget();
  t.after(()=>{abort.abort();if(prev===undefined)delete globalThis.window;else globalThis.window=prev;});
  bindTravel(stage,fn=>fn(v,flat),()=>assert.fail('unexpected play'),(...point)=>picked.push(point),abort.signal);
  function send(type,dx,dy,id=1){
    stage.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{
      clientX:initial.x+left+dx,clientY:initial.y+top+dy,
      pointerId:id,button:0,pointerType:'touch',deltaY:-100,deltaMode:0
    }));
  }
  function follows(dx,dy){
    const p=locate();
    const error=Math.hypot(p.x-initial.x-dx,p.y-initial.y-dy);
    assert.ok(error<.01,'anchor moved by '+error+'px');
  }
  return {send,follows,v,picked,client:[initial.x+left,initial.y+top],abort};
}

for(const [w,h,flat] of [[390,732,true],[1320,650,false],[320,478,false]]){
  test('wheel keeps the selected plot under the cursor in an inset '+w+'px map',t=>{
    const {send,follows,v}=map(t,w,h,flat);
    send('wheel',0,0);
    assert.ok(v.mpp<3);
    follows(0,0);
  });
  test('pinch preserves the midpoint during a pan and twist at '+w+'px',t=>{
    const {send,follows,v}=map(t,w,h,flat);
    send('pointerdown',-28,0);
    send('pointerdown',28,0,2);
    send('pointermove',56,18,2);
    follows(14,9);
    assert.ok(v.mpp<3);
    assert.equal(v.yaw===.21,flat);
    send('pointermove',-44,-10);
    follows(6,4);
    send('pointercancel',0,0);
    send('pointercancel',0,0,2);
    send('pointermove',98,94);
    follows(6,4);
  });
}

test('a tap still reports viewport coordinates and an aborted map ignores input',t=>{
  const {send,picked,client,abort,v}=map(t,390,708,false);
  send('pointerdown',0,0);
  send('pointerup',0,0);
  assert.deepEqual(picked,[[...client,18]]);
  abort.abort();
  send('wheel',0,0);
  assert.equal(v.mpp,3);
});
