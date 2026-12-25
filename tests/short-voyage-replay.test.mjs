import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/mistbound-letters.ts';
import {soundtrack} from '../lib/short-games/audio.ts';

const A=[60,350],B=[300,70],C=[60,70],D=[300,350];
const first=[[A,[120,350],[120,130],[300,130],B],[B,[300,130],[60,130],C],[C,[120,70],[120,290],[300,290],D]];
const west=[[A,[120,250],[300,270],D],[D,[240,350],[240,110],[180,110],B],[B,[240,170],[60,130],C]];
const straight=[[A,[60,270],[300,270],D],[D,[240,350],[240,70],B],[B,[300,130],[60,130],C]];
const beat=60/game.bpm;

function chart(voyage=0,reducedMotion=false) {
  const heard=[];
  let model;
  const host={voyage,random:()=>.5,reducedMotion,chime(){},
    voyageSong(notes,beat){heard.push({notes,beat});},
    drawHarbor(view){model=structuredClone(view);return false;},
  };
  const round=game.create(host);
  function drag([from,...via]){
    round.pointer('down',...from);
    const last=via.pop();
    for(const point of via)round.pointer('move',...point);
    round.pointer('up',...last);
  }
  function frame(print=false) {
    const calls=[];
    const ctx=new Proxy({}, {get:(_,method)=>(...args)=>{
      calls.push([method,...args]);
      return {addColorStop(){}};
    }});
    round.draw(ctx,print);
    return {calls,model};
  }
  return {round,heard,drag,frame,host};
}

test('the light travels the actual successful crossing at constant arc length, then settles',()=>{
  const {round,drag,heard,frame}=chart();
  drag([A,[180,210]]);
  assert.equal(round.voyageReplay,undefined);
  // This 80-unit detour is absent from both the failed leg and the suggested dashed line.
  drag([A,[60,390],[120,390],[120,130],[300,130],B]);
  drag(first[1]);
  assert.equal(round.voyageReplay,undefined);
  drag(first[2]);
  const result=round.result, print=frame(true), start=frame(), score=round.score;
  assert.equal(result.won,true);
  assert.equal(score,360);
  assert.deepEqual(heard,[{notes:[69,73,76,81,85],beat}]);
  const replay=round.voyageReplay;
  assert.equal(replay.active,true);
  round.tick(beat/12);
  const {calls,model}=frame();
  // 600 units, at 1/12 the light is 10 units along the second segment.
  assert.ok(calls.some(([method,x,y])=>method==='lineTo'&&Math.abs(x-70)<.001&&y===390));
  assert.deepEqual(model,start.model);
  assert.deepEqual(frame(true),print);
  round.tick(beat*6);
  assert.equal(replay.active,false);
  const still=frame();
  assert.notDeepEqual(still,start);
  round.tick(2);
  assert.deepEqual(frame(),still);
  replay.play();
  assert.deepEqual(frame(),start);
  assert.deepEqual(heard,[heard[0],heard[0]]);
  replay.finish();
  assert.deepEqual(frame(),still);
  assert.equal(round.score,score);
  assert.equal(round.result,result);
  assert.deepEqual(frame(true),print);
});

test('all, some and none of the signals keep their actual positions in the melody and on paper',()=>{
  for(const [routes,notes] of [[west,[69,73,76]],[[west[0],straight[1],west[2]],[69,0,76]],[straight,[0,0,0]]]){
    const {round,heard,drag,frame,host}=chart(1,true);
    routes.forEach(drag);
    const replay=round.voyageReplay;
    const still=frame(), print=frame(true);
    assert.equal(replay.active,false);
    assert.deepEqual(heard,[{notes:[...notes,76,81],beat}]);
    assert.deepEqual(still.model.buoys.map(b=>b.lit),notes.map(Boolean));
    replay.play();
    round.tick(.2);
    assert.equal(replay.active,false);
    assert.deepEqual(frame(),still);
    host.reducedMotion=false;
    replay.play();
    round.tick(.8);
    assert.equal(replay.active,true);
    host.reducedMotion=true;
    round.tick(.2);
    assert.equal(replay.active,false);
    assert.deepEqual(frame(),still);
    assert.deepEqual(frame(true),print);
    assert.equal(heard.length,3);
  }
});

test('a wreck cannot start a voyage replay',()=>{
  const {round,drag,heard}=chart();
  for(let i=0;i<3;i++)drag([A,[180,210]]);
  assert.equal(round.result.won,false);
  assert.equal(round.voyageReplay,undefined);
  assert.deepEqual(heard,[]);
});

test('three landfalls and two answers share the horn clock, restarting or muting cancels the queue',t=>{
  const sounds=[];
  const contexts=[];
  globalThis.AudioContext=class {
    currentTime=10;state='running';
    constructor(){contexts.push(this);}
    createOscillator(){
      const voice={frequency:{},connect:gain=>gain,start(time){sounds.push({time,voice});},
        stop(time){if(time===undefined||time<=contexts[0].currentTime)voice.cut=true;}};
      return voice;
    }
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
    suspend(){this.state='suspended';}
    resume(){this.state='running';return Promise.resolve();}
    close(){this.state='closed';}
  };
  t.after(()=>{delete globalThis.AudioContext;});
  const music=soundtrack(game,assert.fail), phrase=[69,0,76,76,81];
  music.voyageSong(phrase,beat);
  assert.equal(sounds.length,0);
  music.unlock();
  music.voyageSong(phrase,beat);
  const first=sounds.slice();
  const heard=(pitch,landing)=>first.some(({time,voice})=>Math.abs(time-10-landing*beat)<.0001&&
    Math.abs(voice.frequency.value-440*2**((pitch-69)/12))<.01);
  assert.ok(heard(57,1)&&heard(64,3)&&heard(64,3.5)&&heard(69,4));
  assert.equal(heard(61,2),false);
  contexts[0].currentTime+=.2;
  music.voyageSong(phrase,beat);
  assert.ok(first.every(({voice})=>voice.cut));
  assert.ok(sounds.some(({voice})=>!voice.cut));
  music.setEnabled(false);
  assert.ok(sounds.every(({voice})=>voice.cut));
  const count=sounds.length;
  music.voyageSong(phrase,beat);
  music.setEnabled(true);
  music.unlock();
  assert.equal(sounds.length,count);
  music.voyageSong(phrase,beat);
  music.pause();
  assert.ok(sounds.every(({voice})=>voice.cut));
  music.dispose();
});
