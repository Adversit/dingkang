import test from 'node:test';
import assert from 'node:assert/strict';
import {Arrows, arrowClear, arrowLevel, convoy} from '../public/apps/pocket-arcade-ten/games/arrows.mjs';

test('one touch sweeps the first column and undo restores all four',()=>{
  const g=new Arrows({relay:true});
  g.tap(333,173);
  assert.equal(g.moves,1);
  assert.deepEqual(g.board.flatMap((a,i)=>a.removed?[i]:[]),[0,4,8,12]);
  g.tap(333,173);
  g.tap(20,20);
  assert.equal(g.moves,1);
  g.action('undo');
  assert.deepEqual(g.board,arrowLevel(0));
  assert.equal(g.flying.length,0);
  assert.equal(g.moves,0);
  g.navigate('ArrowDown');
  g.navigate('Enter');
  assert.equal(g.board.filter(a=>a.removed).length,4);
});

test('a crossing breaks a convoy until it leaves the lane',()=>{
  const b=[1,3,1,1].map((dir,x)=>({dir,x,y:0,removed:false}));
  assert.deepEqual(convoy(b,0),[0]);
  assert.deepEqual(convoy(b,2),[]);
  b[1].removed=true;
  assert.deepEqual(convoy(b,0),[0,2,3]);
});

test('blocked tile points at its immediate obstruction without changing the board',()=>{
  const g=new Arrows({relay:true});
  g.tap(529,173);
  assert.equal(g.blocker,1);
  assert.equal(g.moves,1);
  assert.equal(g.history.length,0);
  assert.deepEqual(g.board,arrowLevel(0));
  g.load();
  assert.equal(g.moves,0);
  assert.equal(g.blocker,-1);
});

test('all six par targets can be achieved using only taps; assistance solves the same layouts',()=>{
  for(let startStage=0; startStage<6; startStage++) {
    const g=new Arrows({relay:true,startStage}), assisted=new Arrows({relay:true,startStage});
    while (!g.completed && g.moves<37) {
      const options=g.board.map((_,i)=>convoy(g.board,i)).sort((a,b)=>b.length-a.length);
      const id=options[0][0];
      assert.ok(arrowClear(g.board,id));
      const {x,y,size}=g.layout(),a=g.board[id];
      g.tap(x+(a.x+.5)*size,y+(a.y+.5)*size);
      assisted.action('assist');
      assert.deepEqual(g.board,assisted.board);
    }
    assert.ok(g.completed && assisted.completed);
    assert.equal(g.moves,g.par());
    assert.ok(g.par()<g.board.length);
    assert.ok(!g.usedHint && assisted.usedHint);
    assert.deepEqual(g.records,{});
  }
});

test('assisted completion keeps prior stars in the original storage slot',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const values=new Map([['pocket-puzzle-Arrows', JSON.stringify({0:{moves:16,stars:3},1:{moves:25,stars:2}})]]);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:id=>values.get(id),setItem:(id,data)=>values.set(id,data),
  }});
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous);
    else delete globalThis.localStorage;
  });
  const g=new Arrows({});
  for(let i=0;i<g.par();i++)g.action('assist');
  assert.equal(values.size,1);
  assert.deepEqual(JSON.parse(values.get('pocket-puzzle-Arrows')),{
    0:{moves:g.par(),stars:3},1:{moves:25,stars:2}
  });
  const relay=new Arrows({relay:true});
  assert.deepEqual(relay.records,{});
});
