import test from 'node:test';
import assert from 'node:assert/strict';
import {Runner,GROUND} from '../public/apps/cloudrush-runner/engine.js';
import {canPour,pour,WaterSort,waterLevel} from '../public/apps/pocket-arcade-ten/puzzles.mjs';
import {act,initialState,travelPreview} from '../public/apps/mistbound-letters/game.js';
import {summarizeHits} from '../modules/yunque-sanguo/game/hit-summary.ts';

test('jump indicator follows actual jump admission, including buffered landings and flight',()=>{
 const r=new Runner(null,null,()=>{},()=>.5);
 r.loadout={hero:{id:'star',level:5,jumps:2},mount:{id:'fox'}};
 r.run={jumps:0,landings:0,fever:0,mountTime:0,time:1};
 r.player={grounded:true,jumps:0,coyote:.1,buffer:.12,y:GROUND};
 assert.equal(r.jumpsAvailable(),3);r.doJump();assert.equal(r.jumpsAvailable(),2);
 r.player.jumps=3;r.player.buffer=.12;assert.equal(r.jumpsAvailable(),0);
 r.land(285,{y:285});assert.equal(r.run.landings,1);assert.equal(r.player.grounded,false);
 assert.equal(r.jumpsAvailable(),2);
 assert.equal(r.particles.filter(q=>q.landing).length,7);
 assert.ok(r.particles.filter(q=>q.landing).every(q=>q.groundY===285));
 r.run.fever=1;assert.equal(r.jumpsAvailable(),0);
});
test('selected bottle markers match each legal pour and preserve the board, moves and history',()=>{
 const board=[[],[1,0,0],[1,1,1,1],[2],[0],[]];
 const game=Object.create(WaterSort.prototype);
 Object.assign(game,{tubes:board,selected:1,moves:0,history:[]});
 const expected=[true,false,false,false,true,true];
 assert.deepEqual(game.destinations(),expected);
 const before=JSON.stringify(board);
 for(let source=0;source<board.length;source++)for(let target=0;target<board.length;target++){
  assert.equal(canPour(board,source,target),Boolean(pour(board,source,target)));
 }
 assert.equal(JSON.stringify(board),before);assert.equal(game.moves,0);assert.deepEqual(game.history,[]);
 game.selected=-1;assert.ok(game.destinations().every(v=>!v));
 for(let n=0;n<6;n++)assert.equal(waterLevel(n).flat().length,n<2?16:20);
});
test('voyage preview covers locked/current islands, empty energy, free sailing and the day boundary',()=>{
 const s=initialState();s.completed=['harbor'];s.letters=['first'];s.energy=1;s.turn=5;
 const old=structuredClone(s);
 assert.equal(travelPreview(s,'stars').allowed,false);
 assert.equal(travelPreview(s,'harbor').current,true);
 assert.equal(travelPreview(s,'forest').label,'精力 1 → 0');
 assert.deepEqual(s,old);
 assert.equal(act(s,'travel','forest').ok,true);
 assert.deepEqual([s.energy,s.turn,s.day],[0,6,2]);
 assert.equal(travelPreview(s,'harbor').allowed,false);
 assert.equal(act(s,'travel','forest').ok,true);assert.equal(s.turn,6);
 s.infinite=true;assert.equal(travelPreview(s,'harbor').cost,0);
 assert.equal(act(s,'travel','harbor').ok,true);assert.deepEqual([s.energy,s.turn],[0,7]);
});
test('combat summary counts each target once per category and measures actual hit values',()=>{
 const hits=[{uid:'a',kind:'damage',value:7},{uid:'a',kind:'critical',value:13},
  {uid:'b',kind:'dot',value:4},{uid:'b',kind:'shield',value:10},
  {uid:'a',kind:'heal',value:3},{uid:'c',kind:'heal',value:0}];
 assert.equal(summarizeHits(hits),'伤及 2 人 · 伤害 24 / 治疗 1 人 · 治疗 3 / 护盾抵挡 1 人 · 抵挡 10');
 assert.equal(summarizeHits([]),'');
});

test('an active feedback animation stops on a hub, OS or visibility change', async t => {
 const media=new EventTarget(), doc=new EventTarget();
 media.matches=false;
 doc.hidden=false;
 doc.documentElement={dataset:{hubMotion:'on'}};
 let observer,disconnects=0;
 class TestObserver {
  constructor(callback){observer=callback;}
  observe(root,config){assert.equal(root,doc.documentElement);assert.deepEqual(config.attributeFilter,['data-hub-motion']);}
  disconnect(){disconnects++;}
 }
 for(const [name,value] of Object.entries({matchMedia:()=>media,document:doc,MutationObserver:TestObserver})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value});
  t.after(()=>previous?Object.defineProperty(globalThis,name,previous):Reflect.deleteProperty(globalThis,name));
 }
 const {animateFeedback}=await import('../public/apps/game-feedback-motion.mjs?motion-test');
 let starts=0,cancels=0;
 const icon={animate(){
  starts++;let reject;
  const finished=new Promise((_,onReject)=>{reject=onReject;});
  return {finished,cancel(){cancels++;reject(new Error('cancelled'));}};
 }};
 for(const reason of ['hub','system','hidden']){
  const before=starts;
  animateFeedback(icon,[],{duration:220});assert.equal(starts,before+1);
  if(reason==='hub'){doc.documentElement.dataset.hubMotion='off';observer();}
  if(reason==='system'){media.matches=true;media.dispatchEvent(new Event('change'));}
  if(reason==='hidden'){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));}
  await Promise.resolve();
  assert.equal(cancels,starts);assert.equal(disconnects,starts);
  animateFeedback(icon,[],{duration:220});assert.equal(starts,before+1);
  doc.documentElement.dataset.hubMotion='on';media.matches=false;doc.hidden=false;
 }
});
