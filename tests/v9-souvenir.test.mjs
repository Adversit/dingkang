import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {drawSouvenir} from '../public/apps/xilizhuang-koutou/corridor/souvenir.mjs';
import {sandboxCode} from '../public/apps/xilizhuang-koutou/corridor/souvenir-qr.mjs';
import {games} from '../public/apps/xilizhuang-koutou/corridor/route.mjs';

const ids=['kite','pool','ridge','guardian','cards','indigo','echo','ferry'];
const labels=['纸鸢同行','村口台球','山径闯关','石兽守关','口头纸牌','蓝印对花','山谷合奏','枣舟过河'];

test('沿途游戏目录与纪念卡上的七枚游戏印记一致',()=>{
  const entries=new Map(games.map(g=>[g.id,g.label]));
  assert.deepEqual(ids.slice(1).map(id=>entries.get(id)),labels.slice(1));
});

test('纪念卡独立矩阵逐格匹配固定沙盘地址，保留旧邮戳数据边界',()=>{
  const vendor=readFileSync(new URL('../lib/hub/vendor/qrcodegen.ts',import.meta.url),'utf8');
  const exports={};
  runInNewContext(ts.transpileModule(vendor,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
  }}).outputText,{exports});
  const {QrCode,QrSegment,Ecc}=exports;
  const code=QrCode.encodeSegments(QrSegment.makeSegments(
    'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox',
  ),Ecc.MEDIUM,1,40,1);
  assert.equal(code.size,33);
  assert.equal(sandboxCode.length,code.size);
  sandboxCode.forEach((row,y)=>{
    assert.equal(row.length,code.size);
    for(let x=0;x<row.length;x++)assert.equal(row[x],code.getModule(x,y)?'1':'0');
  });
});

test('空卡、零分、重复结算、未知项和八枚全收集均按已取得的游戏记一次',t=>{
  const original=globalThis.Path2D;
  globalThis.Path2D=class { constructor(d){assert.doesNotMatch(d,/NaN|Infinity/);} };
  t.after(()=>{if(original)globalThis.Path2D=original;else delete globalThis.Path2D;});
  const words=[];
  const pixels=[];
  const noop=()=>{};
  let depth=0;
  const ctx={
    createLinearGradient:()=>({addColorStop:noop}),save(){depth++;},restore(){depth--;},
    beginPath:noop,ellipse:noop,arc:noop,stroke:noop,fill:noop,translate:noop,
    rotate:noop,scale:noop,clip:noop,setLineDash:noop,strokeRect:noop,
    getImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData:noop,
    fillText(value){words.push([value,this.fillStyle]);},
    fillRect(x,y,w,h){if(this.fillStyle==='#082334')pixels.push([x,y,w,h]);},
  };
  const canvas={getContext:name=>name==='2d'?ctx:null};
  function verify(stamps,expected){
    words.length=pixels.length=0;
    const snapshot=[...stamps];
    assert.equal(drawSouvenir(canvas,stamps),canvas);
    assert.equal(depth,0);
    assert.deepEqual([canvas.width,canvas.height],[1080,1440]);
    assert.deepEqual([...stamps],snapshot);
    assert.deepEqual(words.filter(([str])=>labels.includes(str)).map(([str])=>str),labels);
    assert.deepEqual(words.filter(([str,color])=>labels.includes(str)&&color==='#fff1cb').map(([str])=>str),expected);
    assert.ok(words.some(([str])=>str===expected.length+' / 8'));
    assert.equal(pixels.length,sandboxCode.join('').replaceAll('0','').length);
    assert.ok(pixels.every(([x,y,w,h])=>x>=0&&y>=0&&x+w<=1080&&y+h<=1440&&w===h));
    assert.ok(!words.some(([str])=>String(str).includes('98765')));
  }
  const stamps=new Map();
  verify(stamps,[]);
  stamps.set('unknown',98765);
  verify(stamps,[]);
  for(let i=0;i<ids.length;i++){
    stamps.set(ids[i],0);
    verify(stamps,labels.slice(0,i+1));
    stamps.set(ids[i],98765);
  }
  verify(stamps,labels);
  stamps.set('touhu',16);
  verify(stamps,labels);
  verify(new Map([['touhu',6]]),[]);
});

test('无法使用 2D 时抛出明确错误',()=>{
  assert.throws(()=>drawSouvenir({getContext:()=>null},new Map()),/无法创建纪念卡画布/);
});
