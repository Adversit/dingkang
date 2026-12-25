import assert from 'node:assert/strict';
import test from 'node:test';
import {extracts} from '../modules/zhizheng-research/lib/local-pairing.ts';
import {excerptArchive, excerptDocument, excerptsFrom, fingerprint, readArchive, restoreExcerpts,
  selection, textSource} from '../modules/zhizheng-research/lib/local-excerpts.ts';
import {renderReport} from '../components/tool-report.ts';

const note = '引用 A 🍐\n</template><script>alert(1)</script>';
async function text(body, name = '调研.txt') {
  const file = new File([body],name);
  const bytes = await file.arrayBuffer();
  return textSource(file,bytes,await fingerprint(bytes));
}
const fileOf = html => new File([html],'摘录单.html',{type:'text/html'});
const htmlFor = sheet => excerptArchive(sheet,renderReport);
const archiveOf = async sheet => readArchive(fileOf(await htmlFor(sheet)));

test('one script-free report restores the exact selected line, annotation and title after renaming', async () => {
  const body='\ufeff重复原文\r\n\r\n私密内容 3847\r\n重复原文\r\n<img src=x>&\n';
  const source=await text(body);
  const start={...excerptsFrom(source),title:'赵 & 吴 <校样>'};
  const sheet=selection(selection(start,3,''),2,note);
  const html=await htmlFor(sheet);
  assert.doesNotMatch(html, /私密内容|3847|<img|<script|<a href|<iframe/i);
  assert.match(html,/&lt;script&gt;/);
  assert.match(html,/第 4 行/);
  const packet=await readArchive(fileOf(html));
  const renamed=await text(body,'复印件.md');
  const restored=restoreExcerpts(renamed,packet);
  assert.equal(restored.title,sheet.title);
  assert.equal(restored.edited,false);
  assert.equal(restored.source,renamed);
  assert.deepEqual([...restored.notes],[[2,note],[3,'']]);
  const revision=selection(restored,2,'第二轮');
  assert.equal(restoreExcerpts(source,await archiveOf(revision)).notes.get(2),'第二轮');
  const changed=await text(body.replace('3847','1234'));
  assert.throws(()=>restoreExcerpts(changed,packet),/原件/);
});

test('read-only evidence HTML and unrelated HTML direct editors to a real sheet without guessing its age', async () => {
  const report=renderReport({
    design:'evidence',label:'知证 · 文献摘录',title:'证据对照',context:'知证原创设计说明',
    facts:['2 条摘录'],rows:[{heading:'复核原文',body:'引文',reference:'PDF 第 2 页',note:'复核批注'}],
  });
  for (const html of [report, '<html><script>alert(1)</script></html>']) {
    await assert.rejects(readArchive(fileOf(html)),error=>{
      assert.match(error.message,/复核数据/);
      assert.match(error.message,/下载摘录单/);
      assert.match(error.message,/原件/);
      assert.doesNotMatch(error.message,/新版|旧版|alert/);
      return true;
    });
  }
});

test('physical PDF page, section, verbatim text and offsets are all necessary', async () => {
  const pages=['每周一次。','','每周一次。后续多访谈。'];
  const source={kind:'pdf',file:new File(['test'],'访谈.pdf'),hash:'4'.repeat(64),pages,passages:extracts(pages)};
  const packet=await archiveOf(selection(excerptsFrom(source),1,''));
  assert.deepEqual([...restoreExcerpts(source,packet).notes],[[1,'']]);
  assert.throws(()=>restoreExcerpts({...source,kind:'text'},packet),/原件/);
  for (const patch of [{position:1},{index:0},{start:1},{end:1},{quote:'每周两次。'}]) {
    const entries=[{...packet.entries[0],...patch}];
    assert.throws(()=>restoreExcerpts(source,{...packet,entries}),/位置|原文/);
  }
  assert.throws(()=>restoreExcerpts(source,{...packet,entries:[...packet.entries,...packet.entries]}),/重复|顺序/);
});

test('changed HTML, legacy HTML, invalid bytes and oversized reports leave work untouched', async () => {
  const sheet=selection(excerptsFrom(await text('样本 16 组')),0,'包含对照组');
  const html=await htmlFor(sheet);
  await assert.rejects(readArchive(fileOf(html.replace('样本 16 组','样本 17 组'))),/改动|损坏/);
  await assert.rejects(readArchive(fileOf(renderReport(excerptDocument(sheet).report))),/旧版|复核数据/);
  await assert.rejects(readArchive(fileOf(new Uint8Array([0xff]))),/UTF-8/);
  await assert.rejects(readArchive(fileOf('')),/为空/);
  await assert.rejects(readArchive(fileOf(new Uint8Array(8*1024*1024+1))),/8 MiB/);
  assert.equal(sheet.edited,true);
  assert.equal(sheet.notes.get(0),'包含对照组');
});

test('strict format rejects malformed or excessive data even with a matching checksum', async () => {
  const source=await text('原文 20 份');
  const sheet=selection(excerptsFrom(source),0,'校样');
  const packet=await archiveOf(sheet);
  const rewrite=async data=>{
    const prefix=(await htmlFor(sheet)).split('<template id="zhizheng-excerpts">')[0];
    const html=prefix+'<template id="zhizheng-excerpts">'+JSON.stringify(data)+'</template></body></html>';
    const stamp=await fingerprint(new TextEncoder().encode(html).buffer);
    return readArchive(fileOf(html+'<!--sha256:'+stamp+'-->'));
  };
  for (const fragment of [{version:2},{title:'长'.repeat(121)},{unsent:'不应读取'},{entries:[]},
    {entries:[{...packet.entries[0],note:'超'.repeat(3001)}]}]) {
    await assert.rejects(rewrite({...packet,...fragment}),/格式|版本/);
  }
  await assert.rejects(rewrite({...packet,entries:Array(101).fill(packet.entries[0])}),/100 段/);
});

test('full 100-entry selection with long escaped notes can round-trip within the file limit', async () => {
  const source=await text(('文'.repeat(500)+'\n').repeat(100));
  let sheet=excerptsFrom(source);
  for (let i=0;i<100;i++) sheet=selection(sheet,i,'<'.repeat(3000));
  const restored=restoreExcerpts(source,await archiveOf(sheet));
  assert.deepEqual([...restored.notes],[...sheet.notes]);
});
