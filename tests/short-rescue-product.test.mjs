import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/starfall-creature-isles.ts';
import {islandSong,songWav} from '../lib/short-games/rescue-song.ts';
import {soundtrack} from '../lib/short-games/audio.ts';

function open(seed=3,settings={}) {
  let draws=0;
  const sounds=[];
  const round=game.create({
    random:()=>{
      draws++;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    },
    chime:(...notes)=>sounds.push(notes),
    reducedMotion:false,
    ...settings,
  });
  function pointer(event,cell) {
    round.pointer(event,45+54*(cell%6),108+54*Math.floor(cell/6));
  }
  function tap(cell) {
    pointer('down',cell);
    pointer('up',cell);
  }
  return {round,pointer,tap,draws:()=>draws,sounds};
}
function finish(round) {
  for(let i=0;i<9&&!round.result;i++)round.key('Enter');
  assert.ok(round.result);
}
function census(round) {
  return [0,1,2,3].map(k=>round.board.filter(i=>i===k).length);
}

test('a companion needs a previous rescue and at least four matching tiles',()=>{
  const {round,tap,draws}=open(30);
  const before=round.board.slice();
  round.key('1');
  assert.match(round.home.message,/先救回苔芽狸/);
  assert.deepEqual(round.board,before);
  assert.equal(round.moves,9);
  assert.equal(draws(),36);
  tap(7);
  assert.equal(round.home.residents[0].remaining,3);
  round.key('1');
  assert.match(round.home.message,/3 只苔芽狸/);
  assert.equal(round.moves,8);
  assert.equal(round.home.assisted,false);
  assert.deepEqual(round.home.ring,[]);
});

test('the helper rearranges existing tiles for one tap, conserves all species and consumes no random draw',()=>{
  const {round,tap,pointer,draws}=open();
  tap(7);
  const before=census(round);
  const score=round.score, total=round.rescued, calls=draws();
  round.key('1');
  const ring=round.home.ring;
  assert.equal(ring.length,4);
  assert.deepEqual(ring.map(i=>i-ring[0]),[0,1,7,6]);
  assert.ok(ring.every(i=>round.board[i]===0));
  assert.deepEqual(census(round),before);
  assert.equal(draws(),calls);
  assert.equal(round.score,score);
  assert.equal(round.moves,8);
  assert.match(round.home.message,/点金圈/);
  pointer('down',ring[0]);
  pointer('move',ring[1]);
  pointer('cancel',ring[1]);
  pointer('up',ring[1]);
  pointer('down',ring[0]);pointer('move',ring[1]);pointer('up',ring[1]);
  round.key('2');
  assert.deepEqual(round.home.ring,ring);
  assert.equal(round.moves,8);
  tap(ring[2]);
  assert.equal(round.moves,7);
  assert.equal(round.rescued,total+before[0]);
  assert.equal(round.score,score+before[0]*10+(before[0]-3)*5+60);
  assert.deepEqual(round.home.turns.at(-1),{kind:0,total:before[0],loop:true});
  assert.deepEqual(round.home.ring,[]);
  round.key('1');
  assert.match(round.home.message,/帮过忙/);
  assert.deepEqual(round.home.ring,[]);
});

test('a freehand loop and an assisted tap use the same score and refill, on keyboard and touch',()=>{
  const variants=[open(5),open(5),open(5)];
  for(const {round} of variants) {
    round.key('Enter');
    round.key('1');
  }
  const ring=variants[0].round.home.ring;
  variants[0].tap(ring[1]);
  variants[1].round.key(' ');
  variants[2].pointer('down',ring[0]);
  for(const cell of [...ring.slice(1),ring[0]])variants[2].pointer('move',cell);
  variants[2].pointer('up',ring[0]);
  for(const {round} of variants.slice(1)){
    const target=variants[0].round;
    assert.equal(round.score,target.score);
    assert.deepEqual(round.board,target.board);
    assert.deepEqual(round.home,target.home);
  }
});

test('a full nine-step defeat still has a visitable island and never invites score changes',()=>{
  const {round}=open(1);
  finish(round);
  assert.equal(round.result.won,false);
  assert.equal(round.home.turns.length,9);
  assert.equal(round.rescued,38);
  const {result,score}=round;
  round.key('1');
  assert.equal(round.home.visiting,0);
  assert.match(round.home.message,/书签/);
  round.key('Enter');
  round.key('ArrowDown');
  assert.equal(round.result,result);
  assert.equal(round.score,score);
  assert.equal(round.moves,0);
});

test('each home has a different gesture and sound, with static print and reduced motion',()=>{
  const views=[];
  const {round,draws,sounds}=open(0,{drawIsland:(_,v)=>views.push(v),reducedMotion:true});
  finish(round);
  const before=draws();
  assert.equal(round.result.won,true);
  assert.ok(round.home.residents.every(r=>r.count));
  const previous=round.home.turns;
  const calls=new Set();
  for(const [i,word] of ['书签','温石','海螺','果子'].entries()){
    round.key(String(i+1));
    round.tick(.1);
    round.draw({});
    assert.ok(round.home.message.includes(word));
    assert.equal(views.at(-1).home.visiting,i);
    assert.equal(views.at(-1).time,0);
    assert.equal(views.at(-1).visitTime,Infinity);
    assert.equal(round.home.turns,previous);
    calls.add(sounds.at(-1).join(','));
  }
  round.draw({},true);
  assert.equal(views.at(-1).snapshot,true);
  assert.equal(calls.size,4);
  assert.equal(before,draws());
  const next=open().round;
  assert.equal(next.score,0);
  assert.equal(next.home.name,'');
  assert.deepEqual(next.home.turns,[]);
  assert.equal(next.home.assisted,false);
  assert.ok(next.home.residents.every(r=>r.count===0));
});

test('500 different boards finish by single taps, with all totals reconciled',()=>{
  let aided=0;
  for(let i=0;i<500;i++) {
    const {round,tap}=open(i);
    for(let step=0;step<9&&!round.result;step++){
      const {home}=round;
      if(!home.assisted) {
        const candidate=home.residents.findIndex(r=>r.count>0&&r.remaining>=4);
        if(candidate>=0){
          round.key(String(candidate+1));
          assert.equal(round.home.ring.length,4);
          aided++;
        }
      }
      tap(round.suggested[0]);
      assert.equal(round.moves,8-step);
      assert.deepEqual(round.home.residents.map(r=>r.remaining),census(round));
      assert.equal(round.home.turns.reduce((n,t)=>n+t.total,0),round.rescued);
      assert.equal(round.home.residents.reduce((n,r)=>n+r.count,0),round.rescued);
      assert.equal(round.home.turns.reduce((n,t)=>n+t.total*10+(t.total-3)*5+(t.loop?60:0),0),round.score);
    }
    assert.equal(round.result.won,round.rescued>=40);
  }
  assert.ok(aided>450&&aided<=500);
});

test('the stereo waveform is deterministic but changes with rescue order, group size and loops',async()=>{
  const turns=[{kind:2,total:4,loop:false},{kind:0,total:8,loop:true}];
  const song=islandSong(turns);
  const {rate,left,right}=song;
  assert.deepEqual(islandSong(turns).left,left);
  for(const variation of [turns.toReversed(),[{...turns[0],total:5},turns[1]],[turns[0],{...turns[1],loop:false}]])
    assert.equal(islandSong(variation).left.every((v,i)=>v===left[i]),false);
  assert.ok(left.length===right.length&&left.length/rate>4);
  assert.ok(left.some((v,i)=>Math.abs(v-right[i])>.03));
  assert.ok(left.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  assert.ok(right.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  const wav=songWav(song);
  assert.equal(wav.type,'audio/wav');
  const data=new DataView(await wav.arrayBuffer());
  const chars=(a,n)=>String.fromCharCode(...new Uint8Array(data.buffer,a,n));
  assert.equal(chars(0,4),'RIFF');
  assert.equal(chars(8,8),'WAVEfmt ');
  assert.equal(data.getUint32(4,true)+8,data.byteLength);
  assert.equal(data.getUint16(20,true),1);
  assert.equal(data.getUint16(22,true),2);
  assert.equal(data.getUint32(24,true),rate);
  assert.equal(data.getUint16(34,true),16);
  assert.equal(chars(36,4),'data');
  assert.equal(data.getUint32(40,true),left.length*4);
  for(let i=0;i<left.length;i+=61){
    assert.ok(Math.abs(data.getInt16(44+i*4,true)-left[i]*32767)<=.5);
    assert.ok(Math.abs(data.getInt16(46+i*4,true)-right[i]*32767)<=.5);
  }
});

test('preview shares one audio context, refuses muted playback, interrupts and releases recordings',t=>{
  const operations=[];
  const channels=[];
  const finished=()=>operations.push('finish');
  let last,clock=0;
  globalThis.AudioContext=class {
    constructor(){operations.push('open');}
    state='running';
    get currentTime(){return clock;}
    createBuffer(){return {copyToChannel:samples=>channels.push(samples)};}
    createBufferSource(){
      last={connect:dest=>dest,start(){operations.push('start');},stop(){operations.push('stop');}};
      return last;
    }
    createGain(){return {gain:{},connect(){}};}
    async resume(){this.state='running';}
    suspend(){this.state='suspended';}
    close(){operations.push('close');}
  };
  t.after(()=>{delete globalThis.AudioContext;});
  const music=soundtrack(game,assert.fail);
  const clip=islandSong([{kind:3,total:7,loop:true}]);
  assert.equal(music.playSong(clip,finished),false);
  music.unlock();
  assert.equal(music.playSong(clip,finished),true);
  assert.deepEqual(channels,[clip.left,clip.right]);
  assert.ok(music.songPosition()<0);
  clock=clip.leadIn+clip.turnDuration*1.5;
  assert.ok(Math.abs(music.songPosition()-1.5)<=Number.EPSILON*1.5);
  music.setEnabled(false);
  assert.equal(last.onended,null);
  assert.equal(music.songPosition(),-1);
  assert.equal(music.playSong(clip,finished),false);
  music.setEnabled(true);
  music.unlock();
  music.playSong(clip,finished);
  last.onended();
  music.playSong(clip,finished);
  music.dispose();
  assert.deepEqual(operations,['open','start','stop','start','finish','start','stop','close']);
});
