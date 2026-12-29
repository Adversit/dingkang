import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createWorld,newJourney,serialize,restore} from '../public/apps/xilizhuang-koutou/world.mjs';
import {goals,relics,spawn,river,canStand,altitude,waterLevel} from '../public/apps/xilizhuang-koutou/adventure/land.mjs';
import {track,move,segmentClear,screenMotion} from '../public/apps/xilizhuang-koutou/adventure/trail.mjs';
import {advance,collect,newExpedition,readExpedition,nearby,ring} from '../public/apps/xilizhuang-koutou/adventure/story.mjs';

const world=createWorld(JSON.parse(await readFile(new URL('../public/apps/xilizhuang-koutou/data/roads.json',import.meta.url),'utf8')));
const place=(e,p)=>Object.assign(e,{x:p.x,z:p.z});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`);

test('旧旅程、旧乡集、完整探险和两种结局可以一起回读，损坏的新增字段明确报错',()=>{
  const journey=newJourney(world);
  const old=JSON.parse(serialize(world,journey));
  delete old.expedition;
  old.fair.picked=7;
  old.sound=true;
  const loaded=restore(world,JSON.stringify(old));
  assert.equal(loaded.migrated,false);
  assert.equal(loaded.state.fair.picked,7);
  assert.deepEqual(loaded.state.expedition,newExpedition());
  const trip=loaded.state.expedition;
  Object.assign(trip,{phase:4,finds:7,endings:3,yaw:-1.245});
  place(trip,goals[3]);
  assert.deepEqual(restore(world,serialize(world,loaded.state)).state.expedition,trip);
  for(const patch of [{phase:5},{phase:1.1},{endings:4},{endings:0},{finds:8},{x:'0'},{z:300},{yaw:null}]){
    const raw=JSON.stringify({...old,expedition:{...trip,...patch}});
    assert.throws(()=>restore(world,raw),/探险/);
  }
  for(const field of [null,true,[],{},-2,{...trip,x:NaN},{...trip,phase:1,endings:0}])
    assert.throws(()=>readExpedition(field),/探险/);
});

test('屏幕前方随摄像机旋转，斜向、摇杆和键盘速度受控，墙体阻止穿越并允许沿墙滑动',()=>{
  const north=screenMotion(0,1,0);
  close(north.x,0);close(north.z,-1);
  const east=screenMotion(0,1,Math.PI/2);
  close(east.x,1);close(east.z,0);
  const diagonal=screenMotion(1,1,-1.2);
  close(Math.hypot(diagonal.x,diagonal.z),1);
  close(screenMotion(.31,0,0).x,.31);
  const p=newExpedition();
  move(p,0,-4);
  close(p.z,spawn.z-4);
  move(p,40,0);
  assert.ok(p.x<13 && canStand(p.x,p.z,p.phase));
  const before=p.z;
  move(p,1,.45);
  assert.ok(p.z>before && canStand(p.x,p.z,p.phase));
});

test('主线每段在当时的地图可以达到，桥未修好时无法越界，路径简化没有切穿拐角',()=>{
  const trip=newExpedition();
  assert.equal(advance(trip,0),false);
  for(const [i,target] of goals.entries()){
    assert.equal(trip.phase,i);
    const route=track(trip,target,i);
    assert.ok(route.length, 'no route to '+target.id);
    if(i===2)assert.equal(track(trip,goals[3],i).length,0);
    for(const step of route) {
      assert.ok(segmentClear(trip,step,i));
      move(trip,step.x-trip.x,step.z-trip.z);
      close(trip.x,step.x);close(trip.z,step.z);
    }
    assert.equal(nearby(trip).id,target.id);
    assert.equal(advance(trip,i,1),true);
    assert.equal(trip.phase,i+1);
    assert.equal(advance(trip,i-1),false);
  }
  assert.equal(trip.endings,1);
  assert.ok(advance(trip,3,2));
  assert.equal(trip.phase,4);
  assert.equal(trip.endings,3);
  assert.ok(!canStand(river.x,river.z,1));
  assert.ok(canStand(river.x,river.z,3));
  assert.ok(!canStand(river.x+6,river.z,4));
  assert.ok(altitude(river.x,river.z)>waterLevel);
});

test('找齐三件物品靠自己的路线，隔空与重复点击不发奖；三音机关支持试错和重来',()=>{
  const e=newExpedition();
  assert.equal(collect(e,0),false);
  for(const [i,item] of relics.entries()){
    const start=i===2?goals[3]:spawn;
    place(e,start); e.phase=i===2?3:0;
    const route=track(e,item,e.phase);
    assert.ok(route.length);
    place(e,route.at(-1));
    assert.equal(nearby(e).id,item.id);
    assert.equal(collect(e,i),true);
    assert.equal(collect(e,i),false);
  }
  assert.equal(e.finds,7);
  assert.equal(ring(0,0),1);
  assert.equal(ring(1,1),0);
  assert.equal([0,2,1].reduce(ring,0),3);
  assert.equal(ring(2,0),1);
  assert.equal(advance(e,3,2),false);
});

test('院落岔路、河岸和摊位后方可回主街；抵达过程中途存档能继续走',()=>{
  const p=newExpedition();
  let examined=0;
  for(const phase of [0,2,3,4]){
    for(let x=-24.1;x<24;x+=2.84)for(let z=-72.2;z<18;z+=3.09){
      if(!canStand(x,z,phase))continue;
      Object.assign(p,{x,z,phase,endings:phase===4?1:0});
      readExpedition(p);
      const route=track(p,goals[Math.min(phase,3)],phase);
      assert.ok(route.length,JSON.stringify(p));
      for(const point of route){
        assert.ok(segmentClear(p,point,phase));
        place(p,point);
        readExpedition(p);
      }
      examined++;
    }
  }
  assert.ok(examined>900, String(examined));
});

test('枣子不靠手速，错点青枣或重复采摘都不算一颗',async()=>{
  const {harvest,fruit,harvestComplete}=await import('../public/apps/xilizhuang-koutou/adventure/story.mjs');
  const ripe=fruit.flatMap((f,i)=>f.ripe?[i]:[]);
  assert.equal(ripe.length,3);
  const partial=harvest(0,ripe[0]);
  assert.equal(harvest(partial,ripe[0]),partial);
  assert.equal(harvest(partial,fruit.findIndex(f=>!f.ripe)),partial);
  assert.notEqual(partial,harvestComplete);
  assert.equal(ripe.reverse().reduce(harvest,0),harvestComplete);
});

test('自动带路绕过极短的墙角，任一帧停步并刷新都能读回存档',async()=>{
  const {advanceAlong}=await import('../public/apps/xilizhuang-koutou/adventure/trail.mjs');
  const p={...newExpedition(),x:-24.1,z:-32.02999999999996};
  const shortcut={x:-1,z:-27.25};
  assert.ok(canStand(shortcut.x,shortcut.z,0));
  assert.equal(segmentClear(p,shortcut,0),false);
  const route=track(p,goals[0],0);
  assert.ok(route.length>1);
  while(route.length){
    advanceAlong(p,route,.041);
    assert.deepEqual(readExpedition(p),p);
  }
  assert.equal(nearby(p),goals[0]);
});

test('沿途拾珍追踪最近未捡到的可达物件，过桥前不指向镇上，集齐后保留主线入口',async()=>{
  const {nextRelic,unlocked}=await import('../public/apps/xilizhuang-koutou/adventure/story.mjs');
  const e=newExpedition();
  assert.equal(nextRelic(e),relics[0]);
  assert.equal(unlocked(e),false);
  assert.equal(nextRelic(e,2),undefined);
  place(e,relics[0]);
  assert.equal(collect(e,0),true);
  assert.equal(nextRelic(e),relics[1]);
  assert.equal(nextRelic(e,0),undefined);
  place(e,relics[1]);
  assert.equal(collect(e,1),true);
  assert.equal(nextRelic(e),undefined);
  e.phase=3;
  assert.equal(nextRelic(e),relics[2]);
  place(e,relics[2]);
  assert.equal(collect(e,2),true);
  assert.ok(unlocked(readExpedition(e)));
  assert.equal(nextRelic(e),undefined);
  place(e,goals[3]);
  assert.ok(advance(e,3,1));
  assert.ok(unlocked(e));
});

test('拾物带路留出一臂距离，拐角前停下也保持合法位置',async()=>{
  const {stopBefore,distance,advanceAlong}=await import('../public/apps/xilizhuang-koutou/adventure/trail.mjs');
  const p={...newExpedition(),phase:4,endings:1};
  place(p,goals[3]);
  for(const i of [2,1,0]){
    const item=relics[i];
    const route=track(p,item,p.phase);
    stopBefore(p,route,1.42);
    advanceAlong(p,route,300);
    assert.ok(canStand(p.x,p.z,p.phase));
    assert.ok(distance(p,item)>=1 && distance(p,item)<item.range);
    assert.equal(nearby(p),item);
    assert.ok(collect(p,i));
  }
  const bent=[{x:3,z:0},{x:3,z:.5}];
  stopBefore({x:0,z:0},bent,1.5);
  assert.deepEqual(bent,[{x:2,z:0}]);
});
