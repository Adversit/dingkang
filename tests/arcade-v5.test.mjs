import assert from 'node:assert/strict';
import test from 'node:test';
import { Garden, Carrot } from '../public/apps/pocket-arcade-ten/defense.mjs';
import { Relay, routeAt, relayRecord, tasks } from '../public/apps/pocket-arcade-ten/relay.mjs';
import { WaterSort, Parking, Arrows, arrowClear, waterHint, parkingHint, waterSolved } from '../public/apps/pocket-arcade-ten/puzzles.mjs';
import { collectGarden, loadBook, recommend, scoreRecord } from '../public/apps/pocket-arcade-ten/collection.mjs';

function tap(game,x,y) {
  game.onPointer('down',x,y);
  game.onPointer('up',x,y);
}
function seeded(t) {
  let state = 503;
  t.mock.method(Math,'random',()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296));
}

test('four consecutive relay routes cover ten classic games and two puzzles with no duplicate stop',()=>{
  const routes=[0,1,2,3].map(routeAt);
  for (const route of routes) assert.equal(new Set(route).size,3);
  assert.deepEqual([...routes.flat()].sort(),Object.keys(tasks).sort());
  assert.notDeepEqual(routeAt(0),routeAt(4));
});

test('carry at most ten seconds, score each gate once, preserve best and fastest after a loss',()=>{
  const relay=new Relay(routeAt(0));
  const game=new relay.task.play({relay:true});
  for (const [row,kind] of [0,0,2,2,3].entries()) {
    game.action(String(kind));
    tap(game,300,133+row*96);
  }
  relay.tick(7,game);
  assert.equal(relay.state,'next');
  assert.equal(relay.score,530);
  relay.tick(6,game);
  assert.equal(relay.elapsed,7);
  assert.equal(relay.score,530);
  relay.advance();
  assert.equal(relay.left,40);
  relay.tick(35.7,{collected:5});
  relay.advance();
  assert.equal(relay.left,34);
  relay.tick(9.2,{board:[{removed:true}]});
  const result=relay.settle({attempts:1});
  assert.equal(result.clears,1);
  assert.equal(result.fastest,51.9);
  assert.equal(result.best,530+343+548);
  const fail=new Relay(routeAt(0));
  fail.tick(31,{plants:[]});
  assert.equal(fail.state,'lost');
  assert.equal(fail.elapsed,30);
  assert.deepEqual(fail.settle(result),result);
  assert.equal(relayRecord().best,0);
});

test('each relay variant can be won inside its 30-second base budget with actual controls',t=>{
  seeded(t);
  for (const [id,task] of Object.entries(tasks)) {
    const g=new task.play({relay:true});
    assert.equal(task.done(g),false,id);
    if(id==='garden') {
      for (const [row,kind] of [0,0,2,2,3].entries()){
        g.action(String(kind));
        tap(g,390,133+row*96);
      }
    }
    if(id==='carrot') {
      for(const xy of [[160,420],[385,525],[380,275],[615,105],[855,130],[850,320],[620,520],[620,340]]) tap(g,...xy);
    }
    if(id==='merge') {
      g.action('buy');g.action('buy');
      for(const index of [0,1,2,3,1,3]) {
        const cell=g.cell(index);
        tap(g,cell.x,cell.y);
      }
    }
    if(id==='conquest') tap(g,350,475);
    if(id==='runner') g.onPointer('down',480,310);
    if(id==='potato'||id==='night') g.onPointer('down',480,310);
    for(let frame=0;frame<1500&&!task.done(g);frame++) {
      if(id==='conquest'&&frame===110) tap(g,330,155);
      if(id==='arrows'&&frame%8===0) {
        const a=g.board.find((_,i)=>arrowClear(g.board,i)),l=g.layout();
        tap(g,l.x+(a.x+.5)*l.size,l.y+(a.y+.5)*l.size);
      }
      if(id==='parking'&&frame%10===0) {
        const {id:car,delta}=parkingHint(g.cars);
        const a=g.cars[car];
        tap(g,270+(a.x+.5)*70,112+(a.y+.5)*70);
        g.action(delta<0?'negative':'positive');
      }
      if(id==='potato') {
        const coin=g.coins[0];
        if (coin) g.onPointer('move',480+coin.x-g.p.x,310+coin.y-g.p.y);
      }
      if(id==='night') {
        const [x,y]=[[220,220],[604,148],[754,420],[312,462],[480,310]][g.collected];
        g.onPointer('move',x,y);
      }
      if(id==='frontline' && g.lights.length) g.onPointer('down',g.lights[0].x,450);
      if(id==='runner') {
        const gate=g.events.find(e=>e.kind==='gate'&&e.z>0);
        if(gate)g.onPointer('move',gate.ops[0].op==='+'?310:670,470);
      }
      if(id==='bricks'&&!g.firing)tap(g,g.blocks[0].x,g.blocks[0].y);
      if(id==='archery'&&g.ready) {
        const t=g.targets.find(t=>!t.dead);
        tap(g,t.x,t.y);
      }
      g.update(.02);
    }
    assert.equal(task.done(g),true,id);
    assert.equal(g.frozen,false,id);
    if(g.records)assert.deepEqual(g.records,{});
  }
});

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
  assert.equal(recommend(stamps,'watersort'),'watersort');
  assert.equal(recommend(stamps,'garden'),'potato');
  assert.equal(stamps[2].next,2);
  assert.equal(book.records.garden,88);
  assert.deepEqual(scoreRecord(88),{best:88,wins:0,plays:1});
  assert.deepEqual(scoreRecord({best:'<img>',wins:-3}),{best:0,wins:0,plays:0});
});
