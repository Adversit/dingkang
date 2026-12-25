import assert from 'node:assert/strict';
import test from 'node:test';
import {strFromU8, unzipSync} from 'three/addons/libs/fflate.module.js';
import {addPages, arrange, chapter, createEdition, limit, samples} from '../modules/wandeng-evening/app/evening-book.ts';
import {manuscript, readLetter} from '../modules/wandeng-evening/app/letter-paper.ts';

const jpeg=Uint8Array.of(255,216,255,224,255,217);
const sunset={date:'2026-09-03',body:'日落前的风。\n\n昨晚 & <script>警告</script>🍂',mood:'很不错'};
const later={date:'2026-09-03',body:'傍晚',mood:''};
const before={date:'2026-01-04',body:'  窗台上的花\n\n明天再开。  ',mood:'还平静'};

test('the original sample leaves the diary blank and has three distinct days',()=>{
  assert.equal(samples.length,3);
  assert.equal(new Set(samples.map(p=>p.date)).size,3);
  assert.deepEqual(arrange(samples),samples);
  assert.ok(samples.every(p=>p.body.length>55&&p.title));
});

test('diary chapters keep the selected body and omit identity, memory and client metadata',async()=>{
  const fromDisk=await readLetter(new File([manuscript(sunset)],'private.md'),'2026-01-01');
  const result=chapter({...fromDisk,owner:'X',name:'Y',sources:['Z']});
  assert.deepEqual(result,{...sunset,title:'日落前的风'});
  assert.equal(chapter(before,'  私人的标题  ').title,'私人的标题');
  assert.equal(chapter(before).body,before.body);
  assert.ok(chapter({...later,body:'🍀'.repeat(80)}).title.endsWith('🍀'));
});

test('stable ordering and duplicate detection preserve same-day entries without rewriting edits',()=>{
  const selected={...chapter(sunset),title:'我的标题'};
  const added=addPages([selected],[chapter(before),chapter(sunset),chapter(later)]);
  assert.equal(added.duplicates,1);
  assert.equal(added.pages.length,3);
  const arranged=arrange(added.pages);
  assert.deepEqual(arranged.map(p=>p.body),[before.body,sunset.body,later.body]);
  assert.equal(added.pages[0],selected);
  assert.equal(arranged[1].title,'我的标题');
  assert.equal(addPages(added.pages,[{...selected,date:'2026-12-31'}]).pages.length,4);
});

test('the batch limit never drops entries without reporting the overflow',()=>{
  const all=Array.from({length:limit},(_,i)=>chapter({...later,body:'篇 '+i}));
  assert.equal(addPages(all,[all[0]]).duplicates,1);
  assert.throws(()=>addPages(all,[chapter(later)]),/31/);
  assert.equal(all.length,31);
  assert.throws(()=>chapter({...later,body:'x'+String.fromCharCode(2)}),/字符/);
  assert.throws(()=>chapter({...later,body:'x'+String.fromCharCode(0xd800)}),/字符/);
});

test('selected diary days form a reflowable EPUB with a neutral jacket, individual chapters, safe text and a fresh UUID',()=>{
  const selected=[chapter({...sunset,owner:'PRIVATE-OWNER',sources:['PRIVATE-SOURCE']}),chapter(before)];
  const bytes=createEdition('风和 & 纸<页>',selected,false,jpeg);
  assert.equal(strFromU8(bytes.subarray(30,38)),'mimetype');
  assert.equal(bytes[8],0);
  assert.deepEqual([...bytes.subarray(28,30)],[0,0]);
  const files=unzipSync(bytes);
  const read=name=>strFromU8(files['EPUB/'+name]);
  const book=Object.values(files).map(b=>strFromU8(b,true)).join(' ');
  assert.equal(strFromU8(files.mimetype),'application/epub+zip');
  assert.deepEqual(files['EPUB/cover.jpg'],jpeg);
  assert.match(read('nav.xhtml'),/2026-01-04[\s\S]+2026-09-03/);
  assert.match(read('package.opf'),/风和 &amp; 纸&lt;页&gt;/);
  assert.doesNotMatch(read('package.opf'),/<dc:creator>/);
  assert.match(read('chapter-1.xhtml'),/<p>  窗台上的花<\/p>\n<p><\/p>\n<p>明天再开。  <\/p>/);
  assert.match(read('chapter-2.xhtml'),/昨晚 &amp; &lt;script&gt;警告&lt;\/script&gt;🍂/);
  assert.ok(!book.includes('PRIVATE-'));
  for(const path of Object.keys(files).filter(path=>path.endsWith('.xhtml'))){
    assert.doesNotMatch(strFromU8(files[path]),/很不错|还平静|<script|href="https?:|src="https?:/);
  }
  const second=unzipSync(createEdition('风和 & 纸<页>',selected,true,jpeg));
  assert.match(strFromU8(second['EPUB/chapter-2.xhtml']),/很不错/);
  assert.notEqual(strFromU8(second['EPUB/package.opf']),read('package.opf'));
});

test('empty input, invalid XML and repeated days cannot be silently packaged',()=>{
  const item=chapter(sunset);
  const make=(title,entries)=>createEdition(title,entries,true,jpeg);
  assert.throws(()=>make('',[item]),/书名/);
  assert.throws(()=>make('试读',[]),/一篇/);
  assert.throws(()=>make('试读',[item,{...item}]),/重复/);
  assert.throws(()=>make('试读',[{...item,title:'一'+String.fromCharCode(1)}]),/字符/);
  assert.throws(()=>make('试读',[{...item,body:' '}]),/正文/);
});
