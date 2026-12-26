import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Relay} from '../public/apps/pocket-arcade-ten/relay.mjs';
import {ArcadeSound} from '../public/apps/pocket-arcade-ten/sound.mjs';
import {Tide,readTide,tideHash} from '../public/apps/pocket-arcade-ten/tide.mjs';
import {bellWave,performanceAudio} from '../public/apps/pocket-arcade-ten/score.mjs';

function drag(g,steps) {
  for(const [type,value] of steps) {
    const point=g.nodes.find(n=>n.count===value)??{x:480,y:310};
    g.onPointer(type,point.x,point.y);
  }
}

test('one stroke previews, backtracks, and commits three islands in sailing order',()=>{
  const sounds=[];
  const run=new Relay({seed:0,sound:id=>sounds.push(id)});
  const g=run.game;
  drag(g,[['down',1],['move',4],['move',1],['move',3]]);
  assert.equal(g.total,0);
  assert.equal(g.previewTotal,4);
  assert.deepEqual(g.trace.map(n=>n.count),[1,3]);
  run.tick(.2);
  assert.ok(run.left<20);
  drag(g,[['move',6],['up',6]]);
  assert.equal(run.state,'next');
  assert.deepEqual(run.order,[0,1,2]);
  assert.equal(run.score,500);
  assert.deepEqual(sounds.slice(-3),['collect','upgrade','win']);
});

test('water, interrupted strokes and overdraw preserve previously committed islands',()=>{
  const run=new Relay({seed:0}),g=run.game;
  drag(g,[['down',1],['up',1]]);
  for(const event of ['cancel','up']) {
    drag(g,[['down',6],['move',3],[event,null]]);
    assert.equal(g.total,1);
    assert.equal(g.previewTotal,1);
    assert.equal(g.nodes.filter(n=>n.owner).length,2);
  }
  drag(g,[['down',6],['move',3],['move',2],['up',2]]);
  assert.equal(g.total,1);
  assert.equal(run.state,'play');
  drag(g,[['down',6],['move',3],['up',3]]);
  assert.equal(run.state,'next');
  assert.deepEqual(run.order,[0,2,1]);
});

test('tapping the outer rim of a star still collects it, without changing free sailing',()=>{
  const {game:g}=new Relay({practice:'night'});
  const star=g.stars[0];
  for(const type of ['down','up'])g.onPointer(type,star.x+53,star.y);
  for(let i=0;i<60;i++)g.update(.02);
  assert.equal(g.collected,1);
  assert.deepEqual(g.phrase,[star.note]);
  for(const type of ['down','up'])g.onPointer(type,363,324);
  assert.deepEqual(g.target,{x:363,y:324});
});

const melody=[0,1,2,0,2,0,1,2,1,2,0,1];
const accents=melody.map((_,i)=>i%3===1);
test('the challenge fragment contains only the chimes and their accents',()=>{
  const hash=tideHash(melody,accents);
  assert.match(hash,/^#tide=[0-5]{12}$/);
  assert.deepEqual(readTide(hash),{phrase:melody,accents});
  for(const bad of ['',hash+'0',hash.slice(0,-1),hash+'?user=1','#tide=000001201012',
    '#tide=030301201012','#tide=601201201201','#tide=<script>',hash+'\n'])assert.equal(readTide(bad),null);
});

test('all eight combinations of repeating and non-repeating bars are solvable from every reachable position',()=>{
  for(let mask=0;mask<8;mask++) {
    const source=[0,1,2].flatMap(i=>mask&(1<<i)?[2,0,2,0]:melody.slice(i*4,i*4+4));
    const t=new Tide(source);
    assert.equal(t.solved,false);
    assert.equal(t.reply,null);
    assert.notDeepEqual(t.notes,source);
    assert.equal(t.positions.size,[16,16,16,8,16,8,8,4][mask]);
    for(const {offsets} of t.positions.values()) {
      t.reset();
      t.offsets=offsets.slice();
      assert.equal(t.solved,t.notes.join('')===source.join(''));
      while(!t.solved) {
        const {steps,row}=t.hint;
        t.play(row);
        assert.equal(t.hint.steps,steps-1);
      }
      assert.deepEqual(t.notes,source);
      if(t.history.length)assert.ok(t.reply.every(n=>Number.isInteger(n)));
      t.play(2);
      assert.equal(t.solved,true);
    }
  }
});

test('a pluck moves neighbours in opposite directions and undo restores both, including wraparound',()=>{
  const t=new Tide(melody);
  const start=t.notes;
  const after=[...start.slice(1,4),start[0],...start.slice(4,8),start[11],...start.slice(8,11)];
  t.play(2);
  assert.deepEqual(t.notes,after);
  t.undo();
  t.undo();
  assert.deepEqual(t.notes,start);
  assert.deepEqual(t.history,[]);
  assert.deepEqual(t.notes,new Tide(readTide(tideHash(melody,accents)).phrase).notes);
});

test('two solutions keep the original chimes but make different, bounded answer tracks',()=>{
  const first=new Tide(melody),second=new Tide(melody);
  while(!first.solved)first.play(first.hint.row);
  for(const row of first.history.toReversed())second.play(row);
  assert.deepEqual(first.notes,second.notes);
  assert.notDeepEqual(first.reply,second.reply);
  const solo=performanceAudio(melody,accents);
  const audio=performanceAudio(melody,accents,first.reply);
  const other=performanceAudio(melody,accents,second.reply);
  assert.notDeepEqual(audio.subarray(6000,6100),other.subarray(6000,6100));
  assert.deepEqual(solo,performanceAudio(melody,accents));
  assert.equal(bellWave(audio).length,240284);
  assert.throws(()=>performanceAudio(melody,accents,[3,0,1]));
  for(const n of [0,1,2]) {
    const loud=performanceAudio(Array(12).fill(n),Array(12).fill(true),[n,n,n]);
    assert.ok(loud.every(sample=>Math.abs(sample)<1));
    assert.ok(Math.abs(loud.at(-1))<.0001);
  }
});

test('delayed media starts highlighting on playback and cannot revive an abandoned replay',async()=>{
  const clips=[];
  class SlowClip {
    currentTime=0;
    constructor(){clips.push(this);}
    play(){return new Promise(resolve=>{this.begin=resolve;});}
    pause(){this.paused=true;}
  }
  const sound=new ArcadeSound({music:0,sfx:40});
  const events=[];
  globalThis.document={hidden:false};
  globalThis.window={};
  globalThis.Audio=SlowClip;
  try {
    sound.replay('solo',i=>events.push(i));
    assert.deepEqual(events,[]);
    sound.pause();
    assert.equal(clips[0].paused,true);
    clips[0].begin();
    await Promise.resolve();
    assert.deepEqual(events,[-1]);
    sound.replay('duet',i=>events.push(i));
    clips[1].currentTime=.33;
    clips[1].begin();
    await Promise.resolve();
    assert.deepEqual(events,[-1,1]);
    clips[1].onended();
    assert.deepEqual(events,[-1,1,-1]);
  } finally {
    sound.pause();
    delete globalThis.Audio;
    delete globalThis.window;
    delete globalThis.document;
  }
});
