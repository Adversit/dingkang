import test from 'node:test';
import assert from 'node:assert/strict';
import voyage from '../lib/short-games/mistbound-letters.ts';

function depart(index,motion=false){
  let sea;
  const calls=[],songs=[],whales=[];
  const round=voyage.create({
    voyage:index,reducedMotion:!motion,random:assert.fail,chime(){},
    whaleSong:note=>calls.push(note),
    drawWhale:(_,view)=>whales.push(view),
    voyageSong:(notes,step)=>songs.push([notes,step]),
    drawHarbor(view){sea=structuredClone(view);return false;},
  });
  const c=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  function frame(snapshot=false) {
    whales.length=0;
    round.draw(c,snapshot);return sea;
  }
  function tap(x,y) {
    round.pointer('down',x,y);
    round.pointer('up',x,y);
  }
  function steer(x,y){
    const {ship}=frame();
    round.pointer('down',ship.x,ship.y);
    round.pointer('up',x,y);
  }
  return {round,frame,tap,steer,calls,songs,whales};
}

const safe=[
  [[[120,350],[120,265],[300,265],[300,350]],[[240,350],[240,70],[300,70]],[[300,134],[60,134],[60,70]]],
  [[[300,140],[160,140],[160,266],[60,266],[60,350]],[[60,270],[140,270],[140,145],[60,145],[60,70]],[[60,145],[145,145],[145,301],[230,301],[230,350],[300,350]]],
  [[[300,290],[135,290],[135,183],[60,183],[60,70]],[[60,160],[223,160],[223,70],[300,70]],[[226,70],[226,152],[254,152],[254,290],[135,290],[135,350],[60,350]]],
];

for(const [i,paths] of safe.entries()){
  for(const style of ['tap','steer']){
    test('escort '+(i+1)+' delivers three whales by '+style+' with no overshoot and the real calls',()=>{
      const t=depart(i+4);
      for(const [j,legs] of paths.entries()){
        const before=t.frame();
        for(const point of legs)t[style](...point);
        const after=t.frame();
        assert.equal(after.delivered,j+1);
        assert.equal(after.escort.shells,j+1);
        assert.deepEqual(after.ship,before.ports[j+1]);
        assert.equal(t.round.score,180*(j+1));
        assert.equal(t.calls.length,j+1);
      }
      assert.equal(t.round.result.won,true);
      assert.equal(t.round.result.nextVoyage.index,(i+1)%3+4);
      assert.deepEqual(t.songs[0][0].slice(0,3),t.calls);
      assert.deepEqual(t.frame(true).ship,t.frame().ship);
      t.round.voyageReplay.play();
      assert.equal(t.songs.length,2);
      assert.equal(t.round.voyageReplay.active,false);
    });
  }
}

test('each escort is visible before waking and swims to the wake instead of jumping',()=>{
  for(const [i,paths] of safe.entries()) {
    const t=depart(i+4,true);
    for(const [j,legs] of paths.entries()){
      const before=t.frame();
      const whale=t.whales.find(w=>w.waiting);
      const pearl=before.buoys[j];
      assert.ok(Math.hypot(whale.x-pearl.x,whale.y-pearl.y)>=75);
      assert.ok(before.reefs.every(r=>Math.hypot(whale.x-r.x,whale.y-r.y)>r.radius+20));
      assert.ok(before.ports.every(p=>Math.hypot(whale.x-p.x,whale.y-p.y)>55));
      let joined=false;
      for(const p of legs){
        t.steer(...p);
        const current=t.frame();
        if(joined||!current.buoys[j].lit)continue;
        joined=true;
        const start=t.whales.at(-1);
        assert.deepEqual([start.x,start.y],[whale.x,whale.y]);
        t.round.tick(.2);t.frame();
        const mid=t.whales.at(-1);
        t.round.tick(.6);t.frame();
        const end=t.whales.at(-1);
        assert.ok(Math.hypot(mid.x-start.x,mid.y-start.y)>3);
        assert.ok(Math.hypot(end.x-mid.x,end.y-mid.y)>3);
        assert.ok(Number.isFinite(mid.angle));
      }
      assert.equal(joined,true);
      assert.equal(t.frame().delivered,j+1);
    }
  }
});

test('arriving before the pearl never scores or traps the boat inside the dock',()=>{
  const {tap,round,frame}=depart(4);
  for(const p of [[60,395],[300,395],[300,350]])tap(...p);
  assert.equal(frame().delivered,0);
  assert.equal(round.score,0);
  assert.match(round.status,/先碰珍珠/);
  tap(300,265);tap(120,265);tap(300,265);tap(300,350);
  assert.equal(frame().delivered,1);
  assert.equal(frame().escort.shells,0);
  assert.equal(round.score,160);
});

test('steering can be cancelled before release and redirected during a live crossing',()=>{
  const {round,frame,tap}=depart(4,true);
  const start=frame().ship;
  round.pointer('down',100,285);
  round.pointer('move',120,265);
  round.pointer('cancel',120,265);
  round.tick(1);
  assert.deepEqual(frame().ship,start);
  tap(120,265);
  round.tick(.05);
  const underway=frame().ship;
  assert.ok(underway.y<start.y&&underway.y>265);
  tap(100,305);
  for(let i=0;i<20;i++)round.tick(.05);
  assert.deepEqual(frame().ship,{x:100,y:305});
  assert.equal(frame().buoys[0].lit,false);
});

test('a single fast stroke gains the wider escort margin exactly after the pearl',()=>{
  const g=depart(5);
  for(const p of [[300,140],[130,140],[130,230],[320,235]])g.steer(...p);
  assert.deepEqual(g.frame().ship,{x:320,y:235});
  assert.match(g.round.status,/船体 3\/3/);
  assert.equal(g.frame().buoys[0].lit,false);

  const t=depart(5);
  for(const p of [[300,140],[130,140],[130,273]])t.steer(...p);
  assert.equal(t.frame().buoys[0].lit,false);
  // At x=310 the line passes 29 units away from a reef of radius 26.
  // Joining the pearl near the start changes the required clearance to 33.
  t.steer(329,230);
  const view=t.frame();
  assert.deepEqual(view.ship,view.ports[0]);
  assert.equal(view.buoys[0].lit,false);
  assert.match(t.round.status,/船体 2\/3/);
  assert.equal(t.calls.length,0);
  assert.equal(t.round.score,0);
});

test('a grounding drops only the currently escorted whale and never grants a free delivery',()=>{
  const {tap,round,frame}=depart(4);
  for(const p of safe[0][0])tap(...p);
  for(let hit=1;hit<=3;hit++){
    tap(240,350);tap(240,237);
    assert.ok(frame().buoys[1].lit);
    tap(190,201);
    assert.equal(frame().buoys[1].lit,false);
    assert.equal(frame().buoys[0].lit,true);
    assert.equal(frame().delivered,1);
    assert.equal(round.score,180);
    assert.match(round.status,new RegExp('船体 '+(3-hit)+'/3'));
  }
  assert.equal(round.result.won,false);
  assert.equal(round.voyageReplay,undefined);
  const retry=depart(4);
  assert.equal(retry.frame().delivered,0);
  assert.equal(retry.round.score,0);
});

function distance(a,b,center){
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((center.x-a.x)*dx+(center.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(a.x+t*dx-center.x,a.y+t*dy-center.y);
}

// Independently navigate the actual 20-unit keyboard lattice. Require extra
// clearance on both sides of a pearl, including the newly widened halo.
function route(view,rim) {
  const {ship,reefs,ports,buoys,delivered}=view;
  const target=ports[delivered+1],mark=buoys[delivered];
  const queue=[{p:ship,joined:false,path:[]}],seen=new Set();
  for(const {p,joined,path} of queue){
    for(const [key,dx,dy] of [['ArrowUp',0,-20],['ArrowDown',0,20],['ArrowLeft',-20,0],['ArrowRight',20,0]]){
      const q={x:p.x+dx,y:p.y+dy};
      if(q.x<30||q.x>330||q.y<30||q.y>385)continue;
      const towing=joined||distance(p,q,mark)<20;
      if(reefs.some(r=>distance(p,q,r)<r.radius+9+(towing?rim:0)))continue;
      if(towing&&distance(p,q,target)<30)return [...path,key];
      const id=[q.x,q.y,towing].join(',');
      if(!seen.has(id)){queue.push({p:q,joined:towing,path:[...path,key]});seen.add(id);}
    }
  }
  assert.fail('No safe route for letter '+(delivered+1));
}

test('all nine crossings allow keyboard-only steering with a nine-unit safety margin',()=>{
  for(const [i,rim] of [0,7,12].entries()){
    const t=depart(i+4);
    for(let j=0;j<3;j++){
      const view=t.frame(),p=view.buoys[j];
      assert.equal(view.escort.clearance,0);
      for(const r of view.reefs)assert.ok(Math.hypot(r.x-p.x,r.y-p.y)>r.radius+rim+24);
      for(const port of view.ports)assert.ok(Math.hypot(port.x-p.x,port.y-p.y)>32+24);
      const directions=route(view,rim);
      for(const d of directions){
        t.round.key(d);
        const current=t.frame();
        if(current.delivered===j&&current.buoys[j].lit)assert.equal(current.escort.clearance,rim);
      }
      assert.equal(t.frame().delivered,j+1);
      assert.match(t.round.status,/船体 3\/3/);
    }
    assert.equal(t.round.result.won,true);
  }
});

test('a tap is optional on the ordinary chart, and disabling it does not disturb the hull',()=>{
  const t=depart(1);
  t.tap(120,300);
  assert.deepEqual(t.frame().ship,{x:60,y:350});
  t.round.toggleSail();
  assert.equal(t.round.tapSail,true);
  t.tap(120,300);
  assert.deepEqual(t.frame().ship,{x:120,y:300});
  t.round.toggleSail();
  t.tap(120,180);
  assert.deepEqual(t.frame().ship,{x:120,y:300});
});
