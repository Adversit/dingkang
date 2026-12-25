import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/starfall-creature-isles.ts';
import { islandSong, songWav } from '../lib/short-games/rescue-song.ts';

function start(seed=3,reducedMotion=false){
  const tones=[];
  let draws=0;
  const round=game.create({
    chime:(...notes)=>tones.push(notes), reducedMotion,
    random:()=>{
      draws++;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    },
  });
  return {round,tones,draws:()=>draws};
}

function point(round,type,i=7){
  round.pointer(type,45+(i%6)*54,108+Math.floor(i/6)*54);
}

function hold(round,cell=7,seconds=.6) {
  point(round,'down',cell);
  round.tick(seconds);
  point(round,'up',cell);
}

test('a tap and an armed hold preview both numbers but only commit on release',()=>{
  const {round,draws,tones}=start();
  point(round,'down');
  assert.match(round.instruction,/松手救 4 只.*蓄力多救 4 只/);
  round.tick(.5);
  assert.equal(round.score,0);
  assert.equal(draws(),36);
  round.tick(.03);
  assert.match(round.instruction,/松手救 8 只.*移开取消/);
  assert.deepEqual(tones.at(-1),[76,84]);
  round.tick(2);
  assert.equal(tones.length,2);
  assert.equal(round.moves,9);
  point(round,'up');
  point(round,'up');
  assert.equal(draws(),44);
  assert.deepEqual(round.home.turns,[{kind:0,total:8,loop:false,companion:{kind:3,total:4}}]);
  assert.deepEqual(round.home.residents.map(r=>r.count),[4,0,0,4]);
  assert.equal(round.score,105);
  assert.equal(round.moves,8);
  const short=start().round;
  hold(short,7,.5);
  assert.deepEqual(short.home.turns,[{kind:0,total:4,loop:false}]);
  assert.equal(short.score,45);
});

test('early slide, pointer cancellation, moving away when armed and release outside never spend a move',()=>{
  const {round,draws}=start();
  const before=round.board.slice();
  for(const [age,event,index] of [[.2,'move',3],[.8,'cancel',7],[.8,'move',8],[.8,'up',12],[.8,'move',40]]) {
    point(round,'down');round.tick(age);point(round,event,index);point(round,'up');
    assert.deepEqual(round.board,before);
    assert.equal(round.instruction,undefined);
    assert.equal(round.moves,9);
    assert.equal(draws(),36);
  }
  hold(round);
  assert.ok(round.home.turns[0].companion);
});

test('tap, drag and closed loop have priority until charged, including backtracking to the start',()=>{
  for(const [route,n,loop] of [[[7,8,7],4,false],[[7,8,14],3,false],[[7,8,14,13,7],11,true]]){
    const {round}=start();
    route.forEach((cell,i)=>point(round,i?'move':'down',cell));
    round.tick(3);
    point(round,'up',route.at(-1));
    assert.deepEqual(round.home.turns,[{kind:0,total:n,loop}]);
  }
});

test('the largest adjacent group wins, ties are stable from every tile, isolated partners are rescuable',()=>{
  for(const cell of [7,8,13,14]) {
    const {round}=start();
    // Exactly two adjacent two-creature groups and several lone neighbours.
    round.board=[
      2,1,1,3,1,2,
      3,0,0,2,3,1,
      1,0,0,2,1,2,
      3,2,1,3,2,1,
      1,3,2,1,3,2,
      2,1,3,2,1,3,
    ];
    hold(round,cell);
    assert.deepEqual(round.home.turns[0].companion,{kind:1,total:2});
  }
  const {round}=start();
  round.board=round.board.map((_,i)=>1+(i%6+Math.floor(i/6))%3);
  for(const i of [7,8,13,14])round.board[i]=0;
  hold(round,8);
  assert.deepEqual(round.home.turns[0].companion,{kind:2,total:1});
});

test('disabled motion still supports touch and Space. A gold loop restores a spent duet once',()=>{
  const a=start(3,true).round,b=start().round;
  const route=[[7,8,105],[0,17,285],[3,30,465],[21,35,525],[24,43,630]];
  for(const [index,[cell,total,score]] of route.entries()){
    if(index===1){a.key('1');b.key('1');}
    hold(a,cell);b.key(' ');
    assert.equal(a.rescued,total);
    assert.equal(a.score,score);
    assert.deepEqual(a.board,b.board);
    assert.deepEqual(a.home,b.home);
    assert.equal(!!a.home.turns[index].companion,index===0||index===2);
  }
  assert.match(a.result.text,/双星同行 2 次/);
  assert.ok(a.result.won);
  assert.equal(a.moves,4);
  assert.equal(a.home.turns[1].loop,true);
});

test('friends get the same board, ordered refills and score. Restarting mid-challenge keeps the rival',()=>{
  const {round,draws}=start();
  const snaps=[round.board.slice()];
  const keys=[' ','1','Enter',' ','Enter','Enter'];
  for(const key of keys){round.key(key);snaps.push(round.board.slice());}
  assert.equal(draws(),36+43);
  let friend=round.rematch();
  assert.equal(friend.home.rival,630);
  friend.key('Enter');
  friend=friend.rematch();
  assert.equal(friend.home.rival,630);
  assert.equal(friend.score,0);
  assert.deepEqual(friend.board,snaps[0]);
  for(const [i,key] of keys.entries()){
    friend.key(key);
    assert.deepEqual(friend.board,snaps[i+1]);
  }
  assert.match(friend.status,/同分/);
  assert.equal(draws(),36+43);
  const different=friend.rematch();
  for(const key of ['Enter','1','Enter','Enter','Enter','Enter','Enter'])different.key(key);
  assert.equal(different.score,570);
  assert.match(different.status,/落后 60 分/);
  const third=different.rematch();
  for(const key of keys)third.key(key);
  assert.match(third.status,/领先 60 分/);
  assert.equal(draws(),36+43);
  assert.equal(start().round.home.rival,undefined);
  assert.deepEqual(round.home.turns,friend.home.turns);
  assert.equal(round.result.text,friend.result.text);
});

test('500 pairs of deterministic rematches conserve groups, turns and scores, including extending supply',()=>{
  let extension=false;
  for(let seed=0;seed<500;seed++){
    const {round,draws}=start(seed);
    for(let i=0;i<9&&!round.result;i++)round.key('Enter');
    const old=draws();
    const challenger=round.rematch();
    for(let i=0;i<9&&!challenger.result;i++){
      if(i===1)challenger.key('1');
      const counts=challenger.board.reduce((a,v)=>{a[v]++;return a;},[0,0,0,0]);
      challenger.key(' ');
      const turn=challenger.home.turns[i], extra=turn.companion?.total??0;
      assert.ok(turn.total-extra>=3&&turn.total-extra<=counts[turn.kind]);
      if(extra) {
        assert.notEqual(turn.kind,turn.companion.kind);
        assert.ok(extra<=counts[turn.companion.kind]);
        assert.ok(!turn.loop);
      }
      assert.equal(challenger.moves,8-i);
      assert.equal(challenger.rescued,challenger.home.residents.reduce((n,r)=>n+r.count,0));
      assert.equal(challenger.score,challenger.rescued*15-15*(i+1)+60*challenger.home.turns.filter(t=>t.loop).length);
    }
    assert.equal(draws(),Math.max(old,36+challenger.rescued));
    if(draws()>old)extension=true;
    assert.equal(challenger.result.won,challenger.rescued>=40);
    const again=challenger.rematch();
    for(let i=0;i<9&&!again.result;i++){if(i===1)again.key('1');again.key(' ');}
    assert.equal(draws(),Math.max(old,36+challenger.rescued));
    assert.deepEqual(again.board,challenger.board);
    assert.equal(again.score,challenger.score);
  }
  assert.ok(extension);
});

test('the second voice is audible, corresponds to the companion, and survives stereo WAV export',async()=>{
  const lead={kind:0,total:8,loop:false};
  const alternate=kind=>islandSong([{...lead,companion:{kind,total:4}}]);
  const solo=islandSong([lead]),duet=alternate(3),other=alternate(2);
  const intro=Math.floor((duet.leadIn+duet.turnDuration/8)*duet.rate);
  for(const channel of ['left','right']){
    assert.ok(duet[channel].every(v=>Number.isFinite(v)&&Math.abs(v)<1));
    assert.deepEqual(duet[channel].slice(0,intro),solo[channel].slice(0,intro));
    const delta=duet[channel].reduce((s,v,i)=>s+Math.abs(v-solo[channel][i]),0);
    assert.ok(delta>100);
    assert.notDeepEqual(duet[channel],other[channel]);
  }
  const encoded=await songWav(duet).arrayBuffer();
  assert.deepEqual(encoded,await songWav(alternate(3)).arrayBuffer());
  assert.notDeepEqual(encoded,await songWav(solo).arrayBuffer());
});
