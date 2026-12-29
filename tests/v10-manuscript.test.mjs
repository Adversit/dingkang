import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { inspectFile, chapterMap, nextChapter } from '../public/apps/novel-studio/original.mjs';
import { heading, manuscript, listChapters } from '../public/apps/novel-studio/edition-book.mjs';

const input = (s,name='未命名章节.txt') => new File([s],name);

test('访客重开本机原稿，标题、空段、末尾换行和内文符号均可还原', async () => {
  const content='\n前言\n☃\n\n## 入冬\n避开<img src="">\n\n';
  for (const [file,line] of [['我的稿件.txt','我的稿件'],['其它名字.md','# 我的稿件']]) {
    const draft=await inspectFile(input('\ufeff'+line+'\r\n\r\n'+content.replaceAll('\n','\r\n'),file));
    assert.equal(draft.title,'我的稿件');
    assert.equal(draft.body,content);
    assert.equal(draft.useTitle,true);
    assert.equal(draft.raw,line+'\n\n'+content);
  }
  const ambiguous=await inspectFile(input('停在这里。\n\n第一章\n天地间。'));
  assert.equal(ambiguous.useTitle,false);
  assert.equal(ambiguous.raw,'停在这里。\n\n第一章\n天地间。');
  assert.equal((await inspectFile(input('第一章 春\n\n一行字'))).useTitle,false);
  const plain=await inspectFile(input('　没有书名。'));
  assert.equal(plain.title,'');
  assert.equal(plain.raw,'　没有书名。');
});

test('拒绝意外格式、空文件、超限或损坏数据，不能把乱码当成正文', async () => {
  await assert.rejects(inspectFile(input('not markdown','book.epub')),/TXT/);
  await assert.rejects(inspectFile(input('  \t\n')),/空/);
  await assert.rejects(inspectFile(input(new Uint8Array([0xc2,0x35]))),/UTF-8/);
  await assert.rejects(inspectFile(input('a\0B')),/文本/);
  await assert.rejects(inspectFile(input('a'.repeat(500001))),/50 万/);
  await assert.rejects(inspectFile(input('a'.repeat(2097153))),/2 MB/);
});

test('目录返回 textarea 的 UTF-16 位置，只认独立行标题，插章保护已有空白', () => {
  const source='卷首🌙\n\n  第一章  灯 🌿 \n路。\n第一章里他说。\n\n## B\n桥\n';
  const list=chapterMap(source);
  assert.deepEqual(list.map(({title,start,end})=>[title,source.slice(start,end)]),
    [['开头','卷首🌙'],['第一章  灯 🌿','第一章  灯 🌿'],['B','## B']]);
  assert.deepEqual(chapterMap(''),[]);
  assert.equal(nextChapter(source,'进山'),'\n第3章　进山\n\n');
  assert.equal(nextChapter('', '开篇'),'第1章　开篇\n\n');
  assert.equal(nextChapter('第18章 蓝\n正文\n\n', ''), '第19章\n\n');
  assert.equal(nextChapter('第一章\n有风。','来信'),'\n\n第2章　来信\n\n');
  assert.equal(nextChapter('第十九章　春来\n风',''), '\n\n第20章\n\n');
  assert.equal(nextChapter('第三十章\n正文',''), '\n\n第31章\n\n');
  assert.throws(()=>nextChapter('','山\n水'),/一行/);
  assert.throws(()=>nextChapter('','甲'.repeat(100)),/字/);
});

for (const [id,name,count,size,proof] of [
  ['snow','十七秒的雪',5,146,'5b5324540a'],
  ['scale','木头秤',7,170,'03a59e7f52'],
  ['whale','九楼的鲸',6,137,'01968e6e15'],
]) test(name+'的发布正文与工坊导出、目录、段落和成书记号一致', async () => {
  const row=await readFile(new URL('../public/apps/novel-studio/stories/'+id+'.md',import.meta.url),'utf8');
  const doc=await inspectFile(input(row.trimEnd(),name+'.md'));
  assert.equal(doc.title,name);
  assert.equal(doc.useTitle,true);
  const chapters=chapterMap(doc.body);
  const {groups}=manuscript({local:true,name,scenes:[{title:name,body:doc.body,current:true}]});
  const all=listChapters(groups,true);
  assert.equal(chapters.length,count);
  assert.equal(all.flatMap(c=>c.paragraphs).length,size);
  for(const [n,{title,start,end}] of chapters.entries()) {
    assert.equal(heading(doc.body.slice(start,end)),title);
    assert.equal(all[n].title,title);
    assert.ok(all[n].paragraphs.length>8);
  }
  const digest=await webcrypto.subtle.digest('SHA-256',new TextEncoder().encode(doc.body));
  assert.equal(Buffer.from(digest).toString('hex').slice(0,10),proof);
});
