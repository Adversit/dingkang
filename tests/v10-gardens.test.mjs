import test from 'node:test';
import assert from 'node:assert/strict';
import rescue from '../lib/short-games/starfall-creature-isles.ts';
import {islandSong} from '../lib/short-games/rescue-song.ts';

function start(grove) {
  return rescue.create({
    grove, random:assert.fail, reducedMotion:true, chime(){}
  });
}

function touch(g,type,slot) {
  g.pointer(type,45+slot%6*54,108+Math.floor(slot/6)*54);
}

function play(g,slot,mode='tap') {
  touch(g,'down',slot);
  if(mode==='hold')g.tick(.65);
  touch(g,mode==='cancel'?'cancel':'up',slot);
}

test('each garden is an authored puzzle with identical tiles and refills on every restart',()=>{
  assert.equal(rescue.chapters.length,4);
  assert.equal(new Set(rescue.chapters.map(c=>c.id)).size,4);
  const starts=new Set();
  for(let i=1;i<=3;i++){
    const a=start(i),b=start(i);
    starts.add(a.board.join(''));
    assert.equal(a.home.garden.name,rescue.chapters[i].name);
    assert.ok(a.home.garden.buds.length>=4);
    const before=structuredClone(a.home.garden);
    play(a,7,'cancel');
    assert.deepEqual(a.home.garden,before);
    assert.equal(a.score,0);
    for(const g of [a,b])play(g,7,'hold');
    assert.equal(a.home.turns.length,1);
    assert.deepEqual(a.board,b.board);
    assert.deepEqual(a.home,b.home);
    assert.deepEqual(a.score,b.score);
    const guest=a.rematch();
    play(guest,7,'hold');
    assert.deepEqual(a.board,guest.board);
    assert.deepEqual(a.home.garden,guest.home.garden);
  }
  assert.equal(starts.size,3);
});

test('each flower plays a stereo answer in the same turn, standard rounds keep their audio',()=>{
  const turn={kind:0,total:9,loop:false,companion:{kind:1,total:4}};
  const normal=islandSong([turn]);
  const pair=islandSong([{...turn,flowers:2}]);
  assert.equal(pair.left.length,normal.left.length);
  assert.notDeepEqual(pair.left.subarray(0,30000),normal.left.subarray(0,30000));
  assert.notDeepEqual(pair.right.subarray(0,30000),normal.right.subarray(0,30000));
  assert.ok(pair.left.every(n=>Math.abs(n)<1));
  assert.deepEqual(islandSong([{...turn,flowers:0}]),normal);
});

test('ice loses one layer per action even across a duet, linked buds need both ends at once',()=>{
  const ice=start(2);
  const original=structuredClone(ice.home);
  touch(ice,'down',7);
  ice.tick(.55);
  touch(ice,'cancel',7);
  assert.deepEqual(ice.home,original);
  play(ice,7,'hold');
  assert.deepEqual(ice.home.garden.buds.map(b=>b.layers),[0,1,1,1,2,2,2]);
  assert.equal(ice.home.turns[0].flowers,1);
  const open=g=>g.home.garden.buds.filter(b=>b.paired).map(b=>b.layers);
  const one=start(3),both=start(3);
  play(one,7);
  assert.deepEqual(open(one),[1,1]);
  touch(both,'down',7);
  assert.match(both.instruction,/照亮 1 处/);
  both.tick(.65);
  assert.match(both.instruction,/照亮 3 处/);
  assert.deepEqual(open(both),[1,1]);
  touch(both,'up',7);
  assert.deepEqual(open(both),[0,0]);
  assert.equal(both.home.turns[0].flowers,2);
});

const wins=[[26,4,7],[7,17,7,15,24,25],[11,7,2,1,20,13,12]];
const losses=[[26,26,33,21,20,26],[3,27,24,12,24,18,14,3],[0,1,7,0,'h0',6,0,1]];
for(let i=0;i<3;i++){
  test('garden '+(i+1)+' can be won by taps, replays the exact supply, and scores remaining steps once',()=>{
    const g=start(i+1);
    const slots=g.home.garden.buds.map(b=>b.slot);
    for(const id of wins[i]) {
      assert.equal(g.result,undefined);
      play(g,id);
      assert.deepEqual(g.home.garden.buds.map(b=>b.slot),slots);
    }
    assert.equal(g.result.won,true);
    assert.equal(g.home.turns.length,wins[i].length);
    assert.equal(g.home.turns.reduce((n,t)=>n+(t.flowers??0),0),slots.length);
    const rescues=g.home.turns.reduce((n,t)=>n+15*t.total-15,0);
    const score=rescues+slots.length*40+g.moves*70;
    play(g,7,'hold');
    g.key('1');
    assert.equal(g.score,score);
    const rematch=g.rematch();
    for(const id of wins[i])play(rematch,id);
    assert.equal(rematch.score,score);
    assert.match(rematch.status,/同分/);
    assert.deepEqual(g.board,rematch.board);
  });
  test('garden '+(i+1)+' can lose and retry with all frost and moves restored',()=>{
    const g=start(i+1);
    const buds=structuredClone(g.home.garden.buds);
    for(const id of losses[i]){
      if(typeof id==='number')play(g,id);
      else play(g,Number(id[1]),'hold');
    }
    assert.equal(g.result.won,false);
    assert.equal(g.moves,0);
    assert.ok(g.home.garden.buds.some(b=>b.layers>0));
    const retry=g.rematch();
    assert.equal(retry.moves,losses[i].length);
    assert.deepEqual(retry.home.garden.buds,buds);
    assert.equal(retry.score,0);
    assert.equal(retry.home.rival,g.score);
  });
}
