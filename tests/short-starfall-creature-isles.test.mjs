import test from 'node:test';
import assert from 'node:assert/strict';
import starfall from '../lib/short-games/starfall-creature-isles.ts';

function game(seed=3){
  const sounds=[];
  const round=starfall.create({
    random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),
    chime:(...notes)=>sounds.push(notes), reducedMotion:false
  });
  const send=(type,i)=>round.pointer(type,45+(i%6)*54,108+Math.floor(i/6)*54);
  const play=(...path)=>{
    path.forEach((i,n)=>send(n?'move':'down',i));
    send('up',path.at(-1));
  };
  return {round,send,play,sounds};
}
test('a tap works on the first board; shape and score persist while drawing',()=>{
  const {round,play,sounds}=game();
  const shape=round.board.slice();
  const c=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  round.draw(c);
  assert.deepEqual(shape, round.board);
  play(7);
  assert.equal(round.moves,8);
  assert.ok(round.rescued>=4 && round.score>=45);
  assert.ok(sounds.length>=2);
  assert.equal(round.board.length,36);
  round.tick(.35);
  round.draw(c);
  assert.equal(round.moves,8);
});
test('short, canceled and backtracked paths never use a turn',()=>{
  const {round,play,send}=game();
  play(7,8,14,8);
  send('down',7);send('move',8);send('move',14);send('cancel',14);send('up',14);
  round.pointer('down',-5,341);
  round.pointer('up',-5,341);
  assert.equal(round.moves,9);
  assert.equal(round.score,0);
});
test('closing a loop rescues distant matching companions and awards its bonus',()=>{
  const {round,play}=game();
  round.board[35]=0;
  const group=round.board.filter(k=>k===0).length;
  play(7,8,14,13,7);
  assert.equal(round.rescued,group);
  assert.equal(round.score,group*10+5*(group-3)+60);
});
test('final move counts before loss; no input can change a result',()=>{
  for(const won of [false,true]){
    const {round,play}=game();
    round.moves=1;
    round.rescued=won?37:0;
    play(7,8,14);
    assert.equal(round.result.won,won);
    const before=round.score;
    play(7);
    assert.equal(round.moves,0);
    assert.equal(round.score,before);
  }
});
test('100 random layouts remain actionable through the result',()=>{
  for(let seed=0;seed<100;seed++){
    const {round,play}=game(seed);
    for(let i=0;i<9&&!round.result;i++){
      play(round.suggested[0]);
      assert.equal(round.moves,8-i);
      assert.ok(round.board.every(n=>Number.isInteger(n)&&n>=0&&n<4));
    }
    assert.equal(round.result.won,round.rescued>=40);
  }
});
