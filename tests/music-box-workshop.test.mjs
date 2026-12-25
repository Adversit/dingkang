import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as instrument from '../lib/astra/instrument.ts';

const code=ts.transpileModule(readFileSync(new URL('../lib/astra/music-box-workshop.ts',import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;
const api={};
runInNewContext(code,{URL,exports:api,require:id=>{assert.equal(id,'./instrument');return instrument;}});
const {addStrips,exampleBatch,serialTag,stripCode}=api;
const local='http://127.0.0.1:49325';
const official='https://dingkang.vercel.app';
const path='/?space=play&demo=music-box&lens=';
const phrase='1.0.57.43.97.02344310';
const many=n=>Array.from({length:n},(_,i)=>i.toString(8).padStart(8,'0')+'@97').join('\n');

test('mixes public links and print codes, omits mirror positions and coalesces identical physical patterns',()=>{
  const text=[official+path+phrase,local+path+'1.1.99.48.138.02344310&style=cozy','1.1.42.27.92.32106547','','  13 00000000@60  '].join('\r\n');
  const {orders,repeated}=addStrips([],text,local);
  assert.deepEqual(Array.from(repeated),[1]);
  assert.deepEqual(Array.from(orders,o=>[o.serial,stripCode(o.lens)]),[[1,'02344310@97'],[2,'32106547@92'],[13,'00000000@60']]);
  for(const {lens} of orders)assert.equal(instrument.encodeLens(lens).slice(0,8),'1.0.0.0.');
  const recovered=orders.map(o=>serialTag(o.serial)+' '+stripCode(o.lens)).join('\n');
  const reopened=addStrips([],recovered,'null').orders;
  assert.deepEqual(orders,reopened);
  assert.deepEqual(addStrips(orders,'02344310@60',local).orders,orders);
});

test('only a canonical guest melody can enter a print job',()=>{
  const accepted=official+path+phrase;
  assert.equal(addStrips([],accepted,'null').orders.length,1);
  for(const bad of ['','   \n','02344@82','02344318@97','02344310@097','02344310@145','00 02344310@97',
    '1.0.57.43.97.0234431',accepted+'&style=other',accepted+'&lens='+phrase,accepted+'&user=example',
    accepted+'#memo',accepted.replace('music-box','other'),accepted.replace('.app/','.app/bad/../'),
    accepted.replace('.app/','.app.invalid/'),accepted.replace('://','://secret@'),accepted.replace('https:','http:'),
    local+path+phrase,'data:text/plain,02344310@97','<svg onload="print()"/>','file:///private/path',
    'a'.repeat(20001)])assert.throws(()=>addStrips([],bad,'null'));
  assert.throws(()=>addStrips([],local+path+phrase,'http://localhost:49325'));
  assert.throws(()=>addStrips([],local+path+phrase+'&style=classic&style=cozy',local));
});

test('typed serials are reserved, and removing a strip preserves every remaining serial',()=>{
  const {orders}=addStrips([],'02344310@97\n01 77777777@142\n99 12345670@90',local);
  assert.deepEqual(Array.from(orders,o=>o.serial),[2,1,99]);
  const saved=JSON.stringify(orders);
  const remaining=orders.filter(o=>o.serial!==1);
  assert.deepEqual(Array.from(addStrips(remaining,'00000000@87',local).orders,o=>o.serial),[2,99,1]);
  assert.throws(()=>addStrips(orders,'\n12345671@94\nbad',local),/第 3 行/);
  assert.throws(()=>addStrips(orders,'01 44444444@83',local),/01 号/);
  assert.equal(saved,JSON.stringify(orders));
});

test('one demonstration page, partial last pages and a maximum six-page job preserve every entry',()=>{
  assert.equal(addStrips([],exampleBatch,'null').orders.length,api.perPage);
  for(const n of [1,5,6,30]){
    const {orders}=addStrips([],many(n)+'\n00000000@60','null');
    assert.equal(orders.length,n);
    assert.equal(orders.at(-1).serial,n);
    assert.equal(Math.ceil(n/api.perPage),n===30?6:n===6?2:1);
  }
  assert.throws(()=>addStrips([],many(31),'null'),/第 31 行/);
});

test('a numbered copy can recover its printed serial when the link occurs first',()=>{
  const linkFirst='01234567@111\n03 01234567@87';
  const {orders}=addStrips([],linkFirst,local);
  assert.equal(orders[0].serial,3);
  assert.equal(orders[0].lens.tempo,111);
  assert.throws(()=>addStrips(orders,'04 01234567@83\n04 00000000@90',local),/第 2 行/);
});
