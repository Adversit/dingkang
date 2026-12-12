import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bricks } from '../public/apps/pocket-arcade-ten/games/bricks.mjs';

test('bricks: sixteen full volleys with three blessings, or early defeat by constant recalls',t=>{
  let seed=27;
  t.mock.method(Math,'random',()=>((seed=(seed*16807)%2147483647)/2147483647));
  for(const recall of [false,true]) {
    let result;
    const g=new Bricks({choose:(title,text,options,cb)=>cb(1),finish:r=>result=r});
    for(let i=0;i<16 && !g.done;i++) {
      const low=g.blocks.filter(b=>b.kind!=='ball').sort((a,b)=>b.y-a.y || Number(b.kind==='spark')-Number(a.kind==='spark'))[0];
      g.onPointer('down',low.x,low.y);
      g.onPointer('up',low.x,low.y);
      if(recall)g.action('recall');
      else volley(g);
    }
    assert.equal(result.win,!recall);
    assert.equal(g.round,recall?9:16);
    if(!recall)assert.equal(g.damageValue,4);
  }
});

function volley(g) {
  g.action('shoot');
  for (let i=0; i<900 && g.firing; i++) g.update(.02);
  assert.equal(g.firing,false);
}

test('bricks: cancel and orphan release cost nothing, guided opening triggers a row pulse',()=>{
  const sounds=[];
  const g=new Bricks({sound:id=>sounds.push(id)});
  g.onPointer('down',300,200);
  g.onPointer('cancel',300,200);
  g.onPointer('up',300,200);
  assert.equal(g.firing,false);
  const stone=g.blocks.find(b=>b.kind==='spark' && b.y===130);
  g.onPointer('down',stone.x,stone.y);
  g.onPointer('up',stone.x,stone.y);
  g.update(.02);
  g.action('shoot');
  assert.equal(g.toLaunch,5);
  volley(g);
  assert.equal(g.round,2);
  assert.ok(sounds.includes('upgrade'));
  assert.ok(!g.blocks.some(b=>b.y===181 && b.kind!=='ball'));
  assert.ok(g.score>0);
});

test('bricks: a single green pickup gives one extra ball, first return sets next origin',()=>{
  const g=new Bricks({});
  g.blocks=[{x:480,y:300,w:81,h:44,kind:'ball',hp:1}];
  g.aim={x:480,y:100};
  volley(g);
  assert.equal(g.ballCount,7);
  assert.equal(g.launchX,480);
  assert.ok(g.blocks.length);
});

test('bricks: wall preview bounces, recall cannot advance twice, sweep preserves targets',()=>{
  let choose;
  const g=new Bricks({choose:(title,text,options,cb)=>{choose=cb}});
  g.aim={x:915,y:470};
  const path=g.preview();
  assert.ok(path[1].x>path[2].x);
  g.round=4;
  g.blocks=g.blocks.slice(0,1);
  g.action('shoot');
  g.action('recall');
  g.action('recall');
  assert.equal(g.round,5);
  assert.equal(g.frozen,true);
  choose(2);
  assert.ok(g.blocks.length>0);
  g.action('shoot');
  assert.equal(g.firing,true);
});

test('bricks: the last volley wins, hitting the line loses, settlement is unique and retry starts fresh',()=>{
  for(const win of [false,true]) {
    const results=[];
    const ui={finish:r=>results.push(r)};
    const g=new Bricks(ui);
    if(win)g.round=16;
    else g.blocks[0].y=500;
    g.action('shoot');
    g.action('recall');
    g.action('shoot');
    g.update(.04);
    assert.equal(g.firing,false);
    assert.deepEqual(results.map(r=>r.win),[win]);
    const retry=new Bricks(ui);
    assert.deepEqual([retry.score,retry.ballCount,retry.round,retry.done],[0,6,1,false]);
  }
});
