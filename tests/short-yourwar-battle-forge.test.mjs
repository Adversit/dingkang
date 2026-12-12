import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/yourwar-battle-forge.ts';

function start(index = 0, reducedMotion = false) {
  const notes = [];
  const round = game.create({random:()=>index/8, reducedMotion, chime:(...chord)=>notes.push(chord)});
  const tap = (i) => {
    const x = 52 + (i%5)*64, y = 108 + Math.floor(i/5)*64;
    round.pointer('down',x,y);
    round.pointer('up',x,y);
    round.tick(.2);
  };
  return {round,notes,tap};
}

const keys = {L:'ArrowLeft',R:'ArrowRight',U:'ArrowUp',D:'ArrowDown'};
const steps = {L:-1,R:1,U:-5,D:5};

test('tap and keyboard both reach the star in all eight orientations',()=>{
  const paths = ['UULUR','RRURD','DDRDL','LLDLU','UURUL','RRDRU','DDLDR','LLULD'];
  for (const [index,path] of paths.entries()) {
    const a = start(index), b = start(index,true);
    let cell = [22,10,2,14][index%4];
    for (const dir of path) {
      cell += steps[dir];
      a.tap(cell);
      b.round.key(keys[dir]);
      assert.equal(a.round.status,b.round.status);
    }
    assert.equal(a.round.result?.won,true,index.toString());
    assert.deepEqual(a.round.result,b.round.result);
    assert.equal(a.round.score,210);
    assert.equal(a.notes.length,5);
  }
});

test('walls, edges, diagonals and release do not cost a turn, undo refunds a push',()=>{
  const {round,tap} = start();
  const initial=round.status;
  round.key(keys.D);
  round.key('Tab');
  tap(23);
  tap(16);
  round.pointer('cancel',180,300);
  round.pointer('up',180,300);
  round.pointer('down',-10,300);
  assert.equal(round.status,initial);
  tap(17);
  assert.equal(round.score,50);
  round.pointer('down',296,30);
  assert.equal(round.score,0);
  assert.equal(round.status,initial);
  for (const i of [17,12,7]) tap(i);
  const atEdge=round.status;
  tap(2);
  assert.equal(round.status,atEdge);
  round.key('Enter');
  for (const i of [11,6,7]) tap(i);
  assert.equal(round.result?.won,true);
  assert.equal(round.score,210);
});

test('last move wins before timeout, either outcome freezes and a fresh game resets',()=>{
  for (const won of [true,false]) {
    const {round,tap,notes}=start();
    for(const i of [21,22,21,22,21,22,17,12,11,6,won?7:5]) tap(i);
    assert.equal(round.result?.won,won);
    assert.equal(round.score,won?150:100);
    const snapshot=[round.status,round.score,notes.length];
    round.key('Enter');
    round.key(keys.R);
    tap(6);
    round.tick(10);
    assert.deepEqual([round.status,round.score,notes.length],snapshot);
    assert.equal(round.result?.won,won);
  }
  const {round}=start();
  assert.equal(round.score,0);
  assert.equal(round.result,undefined);
  assert.match(round.status,/11/);
});
