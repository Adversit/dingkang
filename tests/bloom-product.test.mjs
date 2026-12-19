import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLight, lightPath, paintInvitation, palettes, phrase, pitches, printSize, projectLights, scoreStars, titleLines,
} from '../lib/hub/bloom-product.ts';

test('light paths ignore jitter and preserve separate pen strokes',()=>{
  const path=[];
  addLight(path,0,0,true);
  addLight(path,.004,-.01,false);
  assert.equal(path.length,1);
  addLight(path,.5,.5,false);
  addLight(path,-1,1,true);
  assert.equal(lightPath(path), 'M500 500l.1 .1L750 250M0 0l.1 .1');
  for(let i=0;i<250;i++) addLight(path,(i%3)/2,0,false);
  assert.equal(path.length,160);
  assert.match(lightPath(path),/^M/);
});

test('conversion to portrait keeps a hand-drawn circle round and out of the text area',()=>{
  for (const [w,h] of [[390,744],[812,315],[1440,840]]) {
    const radius=Math.min(w,h)*.42;
    const [a,b]=projectLights([{x:radius/w,y:0,move:true},{x:0,y:radius/h,move:false}],w,h);
    assert.ok(Math.abs(a.x*1192-b.y*938)<.001,'circle must not stretch');
    const [edge]=projectLights([{x:-1,y:1,move:true}],w,h);
    assert.ok(edge.move && edge.x>=-1.000001 && edge.y<=1.000001);
    assert.ok(edge.x<0 && edge.y>0);
  }
});

test('a tap or a full stroke always creates eight playable pitches and matching star positions',()=>{
  const ascending=Array.from({length:8},(_,i)=>({x:2*i/7-1,y:2*i/7-1,move:!i}));
  assert.deepEqual(phrase(ascending),[0,1,3,4,5,6,8,9]);
  assert.deepEqual(phrase([...ascending].reverse()),phrase(ascending).reverse());
  for (const trace of [[],[ascending[0]],[ascending[7]],ascending]) {
    const index=phrase(trace);
    assert.equal(index.length,8);
    assert.ok(index.every(i=>Number.isFinite(pitches[i])));
    const stars=scoreStars(index);
    stars.forEach(({x,y},i)=>{
      assert.equal(x,342+108*i);
      assert.equal(y,1769-index[i]*11);
      assert.ok(y>1630&&y<1800);
    });
  }
});

test('title fitting respects whole words, graphemes, and literal input',()=>{
  const measure=t=>t.length*100;
  assert.deepEqual(titleLines('夏 之 夜',measure),['夏 之 夜']);
  assert.deepEqual(titleLines('Riverside Concert',measure),['Riverside','Concert']);
  const recital='湖畔仲夏之夜与小提琴室内乐的二十周年纪念庆典';
  const parts=titleLines(recital,measure);
  assert.equal(parts.join(''),recital);
  assert.ok(!parts[1].startsWith('内乐'));
  const long='春日湖畔🎶星河室内乐之夜🧑‍🎨';
  const split=titleLines(long,measure);
  assert.equal(split.length,2);
  assert.equal(split.join(''),long);
  assert.equal(titleLines('👨‍👩‍👧‍👦乐',measure)[0],'👨‍👩‍👧‍👦');
});

test('invitation inscriptions omit empty data and draw special characters as plain text',()=>{
  const text=[];
  const ctx=new Proxy({
    measureText:s=>({width:s.length*100}),
    fillText:(s,x,y,width)=>text.push({s,x,y,width}),
    createLinearGradient:()=>({addColorStop(){}}),
  },{get:(obj,k)=>obj[k]??(()=>{})});
  const draft={palette:0,title:'',time:' ',venue:'',artOnly:false};
  paintInvitation(ctx,{},[],phrase([]),draft);
  paintInvitation(ctx,{},[],phrase([]),{...draft,artOnly:true,title:'private',time:'19:30'});
  assert.deepEqual(text,[]);
  paintInvitation(ctx,{},[],phrase([]),{...draft,title:'夏夜音乐会',time:'19:30',venue:'<主厅> & "北门"'});
  assert.deepEqual(text.slice(1).map(v=>v.s),['夏夜音乐会','19:30','<主厅> & "北门"']);
  assert.ok(text.every(({x,y,width})=>x===printSize.width/2&&y<printSize.height&&(width??0)<printSize.width));
  assert.equal(new Set(palettes.map(p=>p.sky)).size,4);
});
