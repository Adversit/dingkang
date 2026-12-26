import assert from 'node:assert/strict';
import test from 'node:test';
import {unzipSync} from 'three/addons/libs/fflate.module.js';
import {archiveNames,archiveTitle,packFiles,checkBundle,maxBytes,fittingCount} from '../components/WorkspaceFilesArchive.ts';

const names=['简报.pdf','简报.pdf','NOTE.txt','Note.TXT','CON.txt','..\\a/b?.txt','__proto__','../','A\u202eexe.doc','阅读'.repeat(100)+'.pdf'];
const rows=names.map((name,i)=>({id:'file-'+i,name,size:2}));
const read=async item=>new Blob([new Uint8Array([rows.indexOf(item),255])]);

test('flat safe names remain unique after normalization and respect the final UTF-8 limit',()=>{
  const safe=archiveNames(rows);
  assert.deepEqual(safe.slice(0,4),['简报.pdf','简报（2）.pdf','NOTE.txt','Note（2）.TXT']);
  assert.notEqual(safe[4],'CON.txt');
  assert.notEqual(safe[6],'__proto__');
  assert.ok(safe.at(-1).endsWith('.pdf'));
  assert.ok(safe.every(name=>name&&!/[\\/:*?"<>|\u202e]/u.test(name)&&!name.startsWith('.')&&Buffer.byteLength(name)<=200));
  const variants=['é.txt','e\u0301.txt','é（2）.txt','É.TXT'];
  assert.equal(new Set(archiveNames(variants.map(name=>({name}))).map(n=>n.toLowerCase())).size,4);
  assert.equal(archiveTitle('讲义.zip'),'讲义.zip');
  assert.equal(archiveTitle('  '),'资料包.zip');
  assert.doesNotMatch(archiveTitle('../NUL.zip'),/[\\/:]/);
});

test('whole selection size, count and file boundaries are validated before any reading', async()=>{
  assert.ok(checkBundle([]));
  assert.equal(checkBundle([{size:maxBytes}]),'');
  assert.ok(checkBundle([{size:maxBytes},{size:1}]));
  assert.ok(checkBundle(Array(51).fill({size:1})));
  assert.ok(checkBundle([{size:NaN}]));
  let count=0;
  await assert.rejects(packFiles([{size:maxBytes+1}],async()=>{++count;} ,new AbortController().signal));
  assert.equal(count,0);
});

test('every file survives independently and the package contains no source ids',async()=>{
  const progress=[];
  const zip=await packFiles(rows,read,new AbortController().signal,n=>progress.push(n));
  const entries=unzipSync(zip);
  assert.deepEqual(Object.keys(entries),archiveNames(rows));
  assert.equal(progress.at(-1),rows.length);
  for (const [index,bytes] of Object.values(entries).entries())assert.deepEqual([...bytes],[index,255]);
  assert.doesNotMatch(Buffer.from(zip).toString('utf8'),/file-\d/);
});

test('bulk selection is an explicit contiguous prefix within both remaining limits',()=>{
  const page=Array.from({length:200},()=>({size:512}));
  assert.equal(fittingCount([],page),50);
  assert.equal(fittingCount(page.slice(0,47),page),3);
  assert.equal(fittingCount([{size:maxBytes-1536}],page),3);
  assert.equal(fittingCount([{size:maxBytes-1023}],page),1);
  assert.equal(fittingCount([{size:maxBytes-1}],page),0);
  assert.equal(fittingCount([],[{size:maxBytes-10},{size:11},{size:1}]),1);
  assert.equal(fittingCount([],[]),0);
  assert.equal(fittingCount([],rows),rows.length);
});

test('interrupted, short and failed reads cannot create partial or stale downloads',async()=>{
  const control=new AbortController();
  let count=0;
  await assert.rejects(packFiles(rows,async item=>{count++;control.abort();return read(item);},control.signal),{name:'AbortError'});
  assert.equal(count,1);
  await assert.rejects(packFiles(rows,async()=>new Blob(['x']),new AbortController().signal),/大小/);
  await assert.rejects(packFiles(rows,async()=>{throw Error('读取中断');},new AbortController().signal),/读取中断/);
});
