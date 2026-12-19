import assert from 'node:assert/strict';
import test from 'node:test';
import { Garden, Carrot } from '../public/apps/pocket-arcade-ten/defense.mjs';
import { WaterSort, Parking, Arrows, waterHint, waterSolved } from '../public/apps/pocket-arcade-ten/puzzles.mjs';
import { collectGarden, loadBook, previousGames, scoreRecord } from '../public/apps/pocket-arcade-ten/collection.mjs';

function seeded(t) {
  let state = 503;
  t.mock.method(Math,'random',()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296));
}

test('a blocked water position reports no path; aid solves every generated board and undo restores it',()=>{
  assert.equal(waterHint([[0,1,0,1],[1,0,1,0]]),null);
  for (const Game of [WaterSort,Parking,Arrows]) {
    for(let startStage=0;startStage<6;startStage++) {
      const g=new Game({startStage,relay:true});
      const board=()=>g.tubes||g.cars||g.board;
      const original=structuredClone(board());
      g.action('assist');
      assert.notDeepEqual(board(),original);
      g.action('undo');
      assert.deepEqual(board(),original);
      for(let step=0;!g.completed && step<60;step++)g.action('assist');
      assert.ok(g.completed,`${Game.name} level ${startStage}`);
      if(g.tubes)assert.ok(waterSolved(g.tubes));
      if(g.cars)assert.equal(g.cars[0].x,4);
      if(g.board)assert.ok(g.board.every(a=>a.removed));
    }
  }
});

test('seasonal garden carries perks across three choices and completes a whole eight-wave game',t=>{
  seeded(t);
  const seasons=[];
  let reward,choice;
  const game=new Garden({
    choose:(title,_description,items,cb)=>{seasons.push(title);assert.equal(items.length,3);choice=cb},
    finish:result=>{reward=result},
  });
  const start=game.sun;
  game.action('suggest');
  assert.equal(game.sun,start-50);
  const planted=game.plants.length;
  game.sun=0;
  game.action('suggest');
  assert.equal(game.plants.length,planted);
  game.sun=start-50;
  for(let frame=0;frame<11000&&!game.done;frame++) {
    if(frame%35===0) game.action('suggest');
    game.update(.03);
    if(game.frozen&&!game.done){
      const power=game.power;
      choice(1);
      assert.equal(game.power,power*1.3);
      assert.ok(!game.frozen);
    }
  }
  assert.equal(new Set(seasons).size,3);
  assert.equal(game.wave,8);
  assert.ok(reward.win);
  assert.ok(reward.score>0);
  const full=new Garden({});
  full.plants=Array.from({length:40},(_,i)=>({row:Math.floor(i/8),col:i%8,kind:1}));
  full.action('suggest');
  assert.equal(full.sun,225);
  assert.equal(full.plants.length,40);
});

test('the quick setup spends exactly two tower costs and cannot be bought twice',()=>{
  const g=new Carrot({});
  g.action('auto');g.action('auto');
  assert.equal(g.gold,80);
  assert.deepEqual(g.towers.map(t=>t.node),[2,5]);
  assert.equal(g.pointer.down,false);
});

test('garden counts legacy records, real puzzle stars and the separate expedition without rewriting older saves',()=>{
  const values={
    'pocket-arcade-v1':JSON.stringify({records:{garden:88,unused:70},music:0,sfx:12,other:'kept'}),
    'pocket-ash-expedition-v1':JSON.stringify({run:{wave:4},stats:{best:3}}),
    'pocket-puzzle-WaterSort':JSON.stringify({0:{stars:3},1:{stars:1}}),
  };
  const storage={getItem:key=>values[key]};
  const book=loadBook(storage);
  assert.equal(book.music,0);
  assert.equal(book.other,'kept');
  const ids=['garden','potato','watersort','night'].map(id=>({id}));
  const {played,stars,stamps}=collectGarden(ids,book.records,storage);
  assert.equal(played,3);
  assert.equal(stars,4);
  assert.deepEqual(previousGames(book.records,storage).map(s=>s.id),['garden','potato','watersort']);
  assert.equal(stamps[1].wave,4);
  assert.equal(stamps[2].next,2);
  assert.equal(book.records.garden,88);
  assert.deepEqual(scoreRecord(88),{best:88,wins:0,plays:1});
  assert.deepEqual(scoreRecord({best:'<img>',wins:-3}),{best:0,wins:0,plays:0});
});
