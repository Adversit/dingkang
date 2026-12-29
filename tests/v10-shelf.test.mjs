import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { shelf, locate, readStory, loadStory } from '../public/apps/novel-studio/stories/catalog.mjs';

test('作品深链只选择公开作品，未知路径永不访问任意文件，页码必须是有效整数',async()=>{
  assert.equal(locate('').book.id,'whale');
  assert.equal(locate('?book=../../account'),null);
  assert.equal(locate('?book=scale&chapter=7').index,6);
  for(const n of ['-14','0','1.32','NaN','999','8']) assert.equal(locate('?book=scale&chapter='+n).index,0);
  await assert.rejects(loadStory({file:'https://example.com/'}),/未收录/);
});

test('三个公开的稿件能整书分章，无法用另一篇正文或错误页替代',async()=>{
  const seen = new Set();
  let total=0;
  for(const entry of shelf) {
    assert.ok(!seen.has(entry.id));
    seen.add(entry.id);
    const source=await readFile(new URL('../public/apps/novel-studio/stories/'+entry.file,import.meta.url),'utf8');
    const story=readStory(entry,source);
    assert.equal(story.title,entry.title);
    assert.ok(story.source===source,'download the exact manuscript the reader opened');
    assert.ok(story.count>=5000);
    assert.equal(story.chapters.length,entry.length);
    assert.ok(story.chapters.every(ch=>ch.paragraphs.length && ch.title.startsWith('第')));
    total+=story.chapters.length;
    assert.throws(()=>readStory(entry,'<!doctype html>'),/完整/);
    assert.throws(()=>readStory(entry,source.replace(story.title,'另一篇')),/完整/);
    assert.throws(()=>readStory(entry,source.slice(0,500)),/完整/);
  }
  assert.equal(total,18);
});
