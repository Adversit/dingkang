import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {journey,decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {project,preset,pan,magnify,follow,blend} from '../public/apps/xilizhuang-koutou/fair/geo-camera.mjs';
import {alongRoad} from '../public/apps/xilizhuang-koutou/fair/geo-route.mjs';

const data=name=>readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+name,import.meta.url));
const world=createWorld(JSON.parse(data('roads.json')));
const path=journey(world);
const {groundAt}=decodeTerrain(Uint8Array.from(data('terrain.bin')).buffer,world.data.origin);
const sizes=[[320,480],[375,620],[390,796],[428,278],[568,267],[640,322],[812,320],[768,1024],[900,548],[1440,853]];

test('the survey route is visible between the controls at both projection angles',()=>{
  for(const [w,h] of sizes)for(const flat of [true,false]){
    const v=preset('route',path.stops,w,h,flat);
    const short=w>h&&h<=475;
    const min=short?49:w<889?122:80;
    const max=h-(short?94:w<=570?132:99);
    for(const stop of path.stops){
      const {x,y}=project(v,stop,groundAt,flat);
      assert.ok(x>=35&&x<w-46&&y>=min&&y<max,[w,h,flat,x,y]);
    }
  }
});

test('reservoir framing aims along the lake and follows a north-up plan at the same location',()=>{
  for(const [w,h] of sizes){
    const v=preset('lake',path.stops,w,h,false);
    const p={x:2165,z:-3310};
    for(const flat of [false,true]){
      const point=project(v,p,groundAt,flat);
      assert.ok(Math.abs(point.x-w/2)<w*.21);
      assert.ok(Math.abs(point.y-h/2)<h*.21);
    }
  }
});

test('pan and pinch preserve the gesture anchor on the horizontal plane',()=>{
  const level=()=>13;
  for(const flat of [false,true]){
    const v=preset('town',path.stops,812,375,flat);
    const p={x:v.x+45,z:v.z+50};
    const a=project(v,p,level,flat);
    pan(v,52,-14,flat);
    const b=project(v,p,level,flat);
    assert.ok(Math.abs(a.x+52-b.x)<1e-7&&Math.abs(a.y-14-b.y)<1e-7);
    magnify(v,.52,flat,b.x-v.width/2,b.y-v.height/2);
    const c=project(v,p,level,flat);
    assert.ok(Math.hypot(b.x-c.x,b.y-c.y)<1e-7);
    magnify(v,.00000001,flat);
    assert.ok(v.mpp>0);
    pan(v,-1e5,1e6,flat);
    assert.ok(v.x<8100&&v.z> -8400);
  }
});

test('the flight never snaps around at a bend and the traveller stays visible',()=>{
  for(const [w,h] of sizes){
    let previous=follow(path,0,w,h);
    for(let m=1;m<path.length;m+=4){
      const v=follow(path,m,w,h),point=project(v,path.locate(m),groundAt,false);
      assert.ok(Math.abs(v.yaw-previous.yaw)<.03,'turn near '+m);
      assert.ok(point.x>0&&point.x<w&&point.y>0&&point.y<h);
      previous=v;
    }
    const start=follow(path,0,w,h),end=follow(path,path.length,w,h);
    assert.equal(end.x,path.stops.at(-1).x);
    assert.equal(end.z,path.stops.at(-1).z);
    assert.deepEqual(blend(start,end,1),end);
    const from={...start,yaw:Math.PI-.03},to={...end,yaw:-Math.PI+.03};
    assert.ok(Math.abs(blend(from,to,.5).yaw-Math.PI)<1e-6);
  }
});

test('hit-testing snaps to measured road distance, clamps bends and leaves blank paper inert',()=>{
  const course=[{m:0},{m:50},{m:180}],line=[{x:10,y:15},{x:30,y:15},{x:30,y:45}];
  assert.ok(Math.abs(alongRoad(21,16,line,course,5)-27.5)<1e-8);
  assert.equal(alongRoad(30,30,line,course,5),115);
  assert.equal(alongRoad(32,14,line,course,5),50);
  assert.equal(alongRoad(10,30,line,course,9),null);
  assert.equal(alongRoad(20,35,[],course,12),null);
  for(const flat of [true,false]){
    const view=preset('route',path.stops,390,790,flat);
    const points=path.stops.map(p=>project(view,p,groundAt,flat));
    for(let i=0;i<points.length;i++){
      const p=points[i];
      assert.ok(Math.abs(alongRoad(p.x,p.y,points,path.stops,7)-path.stops[i].m)<1e-5);
    }
  }
});
