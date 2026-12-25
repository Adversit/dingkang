import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as score from '../lib/astra/music-box-score.ts';

const code=ts.transpileModule(readFileSync(new URL('../lib/astra/music-box-scan.ts',import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;
const scan={};
runInNewContext(code,{exports:scan,require:id=>{assert.equal(id,'./music-box-score');return score;}});
const targets=score.rows;
function fixture({points=targets.map(row=>[row]),angle=0,mirror=false,arrow=true,contrast=20,dx=0,crop=false}={}){
  const width=1080,height=1080,data=new Uint8ClampedArray(width*height*4);
  const a=Math.cos(angle),b=Math.sin(angle);
  let value=76;
  for(let i=0;i<width*height;i++){
    const px=i%width-540+(crop?225:0),py=Math.floor(i/width)-540;
    const x=90+(a*px+b*py)/5,y=20.5+(a*py-b*px)/5*(mirror?-1:1);
    const visible=x>=0&&x<180&&y>=0&&y<41;
    value=(value*48271)%2147483647;
    let channel=(visible?218:25)+Math.floor(30*value/2147483647);
    const j=Math.round((x-48)/12);
    if(j>=0&&j<8 && Math.abs(x-48-j*12)<3 && points[j].some(row=>(x-48-j*12-(j===2?dx:0))**2+(y-score.trackY(row))**2<1))
      channel=j===2?contrast:20;
    data[4*i]=arrow && x>4&&x<12&&y>16&&y<18?180:channel;
    data[4*i+1]=data[4*i+2]=arrow && x>4&&x<12&&y>16&&y<18?40:channel;
    data[4*i+3]=255;
  }
  return {width,height,data};
}

function read(img,ref=targets){
  const {corners,labeled}=scan.orient(img);
  const {beats}=scan.inspect(img,corners,ref);
  return {corners,labeled,beats,states:Array.from(beats,b=>b.state)};
}

test('the projection matches an independently specified trapezoid including its interior',()=>{
  const f=scan.projection([{x:20,y:40},{x:1040,y:40},{x:700,y:380},{x:20,y:380}]);
  for(const [u,v] of [[0,0],[1,1],[0,1],[.36,.51],[1,.27]]){
    const actual=f(u,v);
    assert.ok(Math.abs(actual.x-(20+1020*u/(1+.5*v)))<1e-8);
    assert.ok(Math.abs(actual.y-(40+510*v/(1+.5*v)))<1e-8);
  }
});

test('ink direction, not expected melody, resolves quarter turn, reversal, mirroring and noise',()=>{
  for(const angle of [0,.4,-.98,Math.PI,Math.PI/2]){
    const source=fixture({angle,mirror:angle<0});
    const {states,labeled,beats}=read(source);
    assert.ok(labeled);
    assert.deepEqual(states,Array(8).fill('match'));
    const wrong=read(source,Array(8).fill(0));
    assert.deepEqual(Array.from(wrong.beats,b=>b.marks[0].row),targets);
    for(let i=0;i<8;i++){
      assert.ok(Math.abs(beats[i].marks[0].x-48-i*12)<.32);
      assert.ok(Math.abs(beats[i].marks[0].y-score.trackY(targets[i]))<.32);
    }
  }
});

test('an empty grid, darkened centers, off-target and multiple holes have distinct outcomes',()=>{
  const points=[[0],[],[9],[4,9],[5],[7],[8],[9]];
  assert.deepEqual(read(fixture({points,angle:-.28})).states,
      ['match','missing','off','extra','match','match','match','match']);
  assert.equal(read(fixture({contrast:126})).states[2],'unclear');
  assert.equal(read(fixture({dx:1.1})).states[2],'unclear');
  assert.equal(read(fixture({arrow:false})).labeled,false);
  for(const row of [0,9,14]){
    assert.deepEqual(read(fixture({points:Array(8).fill([row])}),Array(8).fill(row)).states,Array(8).fill('match'));
  }
  assert.throws(()=>read(fixture({points:Array(8).fill([])})),/暗孔/);
});

test('cropped strips, blank images and invalid corners cannot produce a pass',()=>{
  assert.throws(()=>read(fixture({crop:true})),/截断/);
  const image=fixture();
  const c=scan.edges(image);
  assert.throws(()=>scan.inspect(image,[c[0],c[2],c[1],c[3]],targets),/旋律条/);
  image.data.fill(255);
  assert.throws(()=>read(image),/纸带/);
  image.data.fill(10);
  assert.throws(()=>read(image),/纸带/);
});
