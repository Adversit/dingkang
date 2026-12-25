import test from 'node:test';
import assert from 'node:assert/strict';
import game from '../lib/short-games/mistbound-letters.ts';
import {soundtrack} from '../lib/short-games/audio.ts';

const names=['晴帆港','暮潮湾','星夜峡','薄雾岛'];
const signals=[[],[69,73,76],[76,71,73],[73,76,81]];
const turns=[
  [[[120,350],[120,130],[300,130]],[[300,130],[60,130]],[[120,70],[120,290],[300,290]]],
  [[[60,270],[300,270]],[[240,350],[240,70]],[[300,130],[60,130]]],
  [[[60,190],[140,190],[140,290],[300,290]],[[300,299],[60,299]],[[120,350],[120,190],[220,190],[220,70]]],
  [[[228,350],[228,120],[60,120]],[[60,120],[300,120]],[[228,70],[228,230],[122,230],[122,350]]],
];

function embark(voyage) {
  const heard=[],chimes=[];
  let state;
  const round=game.create({
    voyage,reducedMotion:true,random:()=>.5,
    chime:(...notes)=>chimes.push(notes),
    signal:notes=>heard.push(notes),
    drawHarbor(view){state=structuredClone(view);return false;},
  });
  function frame(snapshot=false) {
    const calls=[];
    const c=new Proxy({}, {get:(_,name)=>(...args)=>{
      calls.push([name,...args]);
      return {addColorStop(){}};
    }});
    round.draw(c,snapshot);
    return {...state,calls};
  }
  function drag(from,...points) {
    round.pointer('down',...from);
    const last=points.pop();
    for(const p of points)round.pointer('move',...p);
    round.pointer('up',...last);
  }
  return {round,heard,chimes,frame,drag};
}

test('a tap, slight drift or interrupted grab cannot undock or play a departure chime',()=>{
  for(let chart=0;chart<4;chart++) {
    const {round,frame,chimes}=embark(chart);
    const before=frame(), status=round.status;
    const x=before.ship.x+18, y=before.ship.y-10;
    for(const [event,dx,dy] of [['up',0,0],['up',4,5],['cancel',16,4],['move',500,0]]) {
      round.pointer('down',x,y);
      assert.equal(frame().held,true);
      round.pointer('move',x+3,y+4);
      round.pointer(event,x+dx,y+dy);
      round.pointer('up',x+80,y);
      assert.deepEqual(frame(),before);
      assert.equal(round.status,status);
      assert.deepEqual(chimes,[]);
    }
  }
});

test('grabbing a lit boat near a reef never pulls it onto the finger before the swipe',()=>{
  const {round,frame,drag,heard,chimes}=embark(1);
  drag([60,350],[120,260],[152,238]);
  const before=frame();
  assert.equal(before.buoys[0].lit,true);
  drag([163,227],[163,227]);
  assert.deepEqual(frame(),before);
  assert.match(round.status,/船体 3\/3 · 金标已亮/);
  assert.deepEqual(chimes,[[64,69]]);
  drag([163,227],[157,233]);
  assert.deepEqual(frame().ship,{x:146,y:244});
  assert.deepEqual(heard,[[69]]);
  assert.match(round.status,/船体 3\/3 · 金标已亮/);
  round.pointer('down',146,244);
  round.pointer('move',153,244);
  assert.deepEqual(frame().ship,{x:153,y:244});
  round.pointer('up',153.5,244);
  assert.deepEqual(frame().ship,{x:153.5,y:244});
  drag([153,244],[300,270],[300,350]);
  assert.equal(round.score,160);
});

test('a fast press to release stroke from the edge of the grab ring still crosses a reef once',()=>{
  const {round,frame,drag}=embark(1);
  for(let i=1;i<=3;i++) {
    drag([100,350],[300,350]);
    assert.match(round.status,new RegExp('船体 '+(3-i)+'/3'));
    assert.equal(frame().docked,true);
  }
  assert.equal(round.result.won,false);
  assert.doesNotMatch(round.status,/走虚线/);
});

function distance(a,b,c) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(a.x+t*dx-c.x,a.y+t*dy-c.y);
}

// Independent route finder on the actual 20-unit arrow-key lattice. Keep
// extra clearance from reefs so a theoretical tangent is not a viable path.
function path(view,pick) {
  const {ship,reefs,delivered,ports,buoys}=view;
  const target=ports[delivered+1],mark=buoys[delivered];
  const seen=new Set(),queue=[{p:ship,lit:false,keys:[]}];
  while(queue.length) {
    const {p,lit,keys}=queue.shift();
    for(const [key,dx,dy] of [['ArrowRight',20,0],['ArrowLeft',-20,0],['ArrowDown',0,20],['ArrowUp',0,-20]]) {
      const next={x:p.x+dx,y:p.y+dy};
      if(next.x<32||next.x>328||next.y<36||next.y>384)continue;
      if(reefs.some(r=>distance(p,next,r)<r.radius+10))continue;
      if(!pick&&distance(p,next,mark)<28)continue;
      const collected=lit||distance(p,next,mark)<20;
      if(distance(p,next,target)<=32) {
        if(collected===pick)return [...keys,key];
        continue;
      }
      const id=[next.x,next.y,Number(collected)].join(',');
      if(seen.has(id))continue;
      seen.add(id);
      queue.push({p:next,lit:collected,keys:[...keys,key]});
    }
  }
  assert.fail('No safe path to '+JSON.stringify({target,mark,pick}));
}

test('all 24 combinations of voluntary signals can be played by keyboard with 10 units of reef clearance',()=>{
  for(let chart=1;chart<4;chart++) {
    for(let mask=0;mask<8;mask++) {
      const {frame,round,heard}=embark(chart);
      let score=0;
      const song=[];
      for(let leg=0;leg<3;leg++) {
        const wanted=!!(mask & 1<<leg);
        const directions=path(frame(),wanted);
        for(const key of directions)round.key(key);
        score+=wanted?160:130;
        song.push(wanted?signals[chart][leg]:0);
        assert.equal(round.score,score,names[chart]+' '+mask+' step '+leg);
        assert.equal(round.progress,(leg+1)/3);
        assert.match(round.status,/船体 3\/3/);
      }
      assert.equal(round.result.won,true);
      assert.deepEqual(round.result.nextVoyage,{index:(chart+1)%4,name:names[(chart+1)%4]});
      const expected=song.filter(Boolean).map(note=>[note]);
      if(mask)expected.push([...song,76,81]);
      assert.deepEqual(heard,expected);
      assert.deepEqual(frame().buoys.map(b=>b.lit),song.map(Boolean));
      round.tick(15);
      round.key('ArrowUp');
      assert.equal(round.score,score);
    }
  }
});

test('each chart has distinct port order and a safe unassisted delivery line, including after a grounding',()=>{
  const layouts=new Set();
  for(let chart=0;chart<4;chart++) {
    const {round,drag,frame,heard}=embark(chart);
    const {ports}=frame();
    layouts.add(JSON.stringify(ports));
    for(const [leg,via] of turns[chart].entries()) {
      const {ship}=frame(),to=ports[leg+1];
      if(leg===0) {
        const rock=frame().reefs[0];
        drag([ship.x,ship.y],[rock.x,rock.y]);
        assert.match(round.status,/触礁/);
        round.pointer('down',ship.x,ship.y);
        const {calls}=frame();
        assert.ok(calls.some(([name])=>name==='setLineDash'));
        for(const [x,y] of via)assert.ok(calls.some(([name,a,b])=>name==='lineTo'&&a===x&&b===y));
        round.pointer('cancel',ship.x,ship.y);
      }
      drag([ship.x,ship.y],...via,[to.x,to.y]);
      assert.equal(round.score,120*(leg+1));
    }
    assert.equal(round.result.won,true);
    assert.equal(heard.length,0);
    const card=frame(true);
    assert.ok(card.calls.some(([name,text])=>name==='fillText'&&text===names[chart]));
    assert.deepEqual(card,frame(true));
  }
  assert.equal(layouts.size,4);
});

test('a continuous pass lights once, stays across cancellation and only scores with the letter',()=>{
  const {round,drag,frame,heard}=embark(1);
  round.pointer('down',60,350);
  round.pointer('move',140,205);
  assert.equal(frame().buoys[0].lit,true);
  assert.equal(round.score,0);
  round.pointer('cancel',140,205);
  round.pointer('move',180,210);
  round.pointer('up',300,350);
  assert.deepEqual(frame().ship,{x:140,y:205});
  assert.deepEqual(heard,[[69]]);
  drag([140,205],[120,250],[110,225],[120,250],[300,270],[300,350]);
  assert.equal(round.score,160);
  assert.deepEqual(heard,[[69]]);
  drag([300,350],[240,350],[240,110],[180,110],[180,210]);
  const after=frame();
  assert.deepEqual(after.buoys.map(b=>b.lit),[true,false,false]);
  assert.equal(round.score,160);
  assert.equal(after.delivered,1);
  assert.deepEqual(after.ship,{x:300,y:350});
  assert.match(round.status,/船体 2\/3/);
  drag([300,350],[240,350],[240,70],[300,70]);
  assert.equal(round.score,280);
});

test('a wreck cannot award a signal or advance the chart, and the next attempt starts clean',()=>{
  const {round,drag,frame,heard}=embark(1);
  for(let i=0;i<3;i++)drag([60,350],[180,210]);
  assert.equal(round.result.won,false);
  assert.equal(round.result.nextVoyage,undefined);
  assert.deepEqual(heard,[]);
  assert.deepEqual(frame().buoys.map(b=>b.lit),[false,false,false]);
  const next=embark(1);
  const fresh=next.frame();
  next.round.tick(30);
  assert.deepEqual(next.frame(),fresh);
  assert.equal(next.round.score,0);
});

test('the entire gold halo clears hazard rings and harbor arrival zones on all charts',()=>{
  for(let chart=1;chart<4;chart++) {
    const {ports,reefs,buoys}=embark(chart).frame();
    for(const mark of buoys) {
      for(const item of [...ports,...reefs]) {
        const gap=Math.hypot(mark.x-item.x,mark.y-item.y)-(item.radius??32);
        assert.ok(gap>31,names[chart]+' gap '+gap);
      }
    }
  }
});

test('a horn uses the same ocean clock, including rests, and mute prevents all further notes',t=>{
  const starts=[];
  globalThis.AudioContext=class {
    currentTime=2;
    state='running';
    createOscillator(){return {frequency:{},connect:target=>target,start:t=>starts.push(t),stop(){}};}
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
    suspend(){this.state='suspended';}
    close(){this.state='closed';}
  };
  t.after(()=>{delete globalThis.AudioContext;});
  const music=soundtrack(game,assert.fail);
  music.signal([69]);
  assert.deepEqual(starts,[]);
  music.unlock();
  music.signal([69,0,73]);
  assert.equal(starts.length,6);
  assert.equal(starts[3],starts[0]+2*(30/game.bpm));
  music.setEnabled(false);
  music.signal([81]);
  assert.equal(starts.length,6);
  music.dispose();
});
