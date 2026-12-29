import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findPublication, publicWorks, sampleBooks} from '../lib/hub/public-works.ts';
import {locate, readStory, shelf} from '../public/apps/novel-studio/stories/catalog.mjs';

test('public work links are clean origin-relative destinations and contain no current session parameters',()=>{
  const base='https://example.org/?style=cozy&session=private#note';
  assert.equal(new Set(publicWorks.map(item=>item.href)).size,publicWorks.length);
  assert.equal(new Set(publicWorks.map(item=>item.name)).size,publicWorks.length);
  for(const item of publicWorks) {
    assert.ok(item.name.length);
    assert.match(item.href,/^\/(apps|studio)\//);
    const target=new URL(item.href,base);
    assert.equal(target.origin,'https://example.org');
    assert.equal(target.pathname,item.href);
    assert.equal(target.search+target.hash,'');
  }
  assert.equal(publicWorks.find(item=>item.symbol==='shelf').href,'/apps/novel-studio/shelf.html');
  assert.deepEqual(findPublication('打开小说预告片'),{label:'打开小说预告片',href:'/apps/novel-studio/trailer.html'});
  assert.deepEqual(findPublication('打开镜头展台'),{label:'打开镜头展台',href:'/studio/aperture'});
  assert.deepEqual(findPublication('流金请柬'),{label:'打开流金请柬',href:'/studio/foil'});
});

test('every cover leads to its own first chapter and the displayed quotation belongs to that story',()=>{
  assert.deepEqual(sampleBooks.map(book=>book.id),['whale','snow','scale']);
  for(const book of sampleBooks) {
    const target = new URL(book.href,'https://example.org/?owner=do-not-copy#private');
    assert.equal(target.origin,'https://example.org');
    assert.equal(target.pathname,'/apps/novel-studio/shelf.html');
    assert.equal(target.search,'?book='+book.id);
    assert.equal(target.hash,'');
    const entry=shelf.find(item=>item.id===book.id);
    assert.deepEqual(locate(target.search),{book:entry,index:0});
    const source=readFileSync(new URL('../public/apps/novel-studio/stories/'+entry.file,import.meta.url),'utf8').replaceAll('\r\n','\n');
    const {title,author,chapters}=readStory(entry,source);
    assert.equal(author,'AI 创作');
    assert.equal(book.lines.join(''),book.quote);
    assert.ok(book.lines.length<=4);
    for(const line of book.lines)assert.ok(line.length>0&&line.length<=12,line);
    assert.equal(title,book.name);
    assert.ok(chapters[0].paragraphs.join('\n').includes(book.quote));
  }
});

test('a title wins over fuzzy demo actions without hijacking scheduling, writing or ordinary keywords',()=>{
  for (const book of sampleBooks) {
    for(const query of [book.name,'读《'+book.name+'》','我想试读 '+book.name,'打开《'+book.name+'》']) {
      assert.deepEqual(findPublication(query),{label:'读《'+book.name+'》',href:book.href});
    }
  }
  for(const work of publicWorks) {
    assert.deepEqual(findPublication('打开 '+work.name),{label:'打开'+work.name,href:work.href});
  }
  for(const query of ['书架','短篇小说','读小说','看小说','我想读一本书','读短篇','我想看看短篇小说']) {
    assert.equal(findPublication(query)?.href,'/apps/novel-studio/shelf.html',query);
  }
  for(const query of ['','小说','写小说','写一本小说','小说工坊','请柬','视频','鲸','打开《书》',
    '明天9点读《九楼的鲸》','九楼的鲸?book=scale','木头秤#private','阅读十七秒的雪 会议号123']) {
    assert.equal(findPublication(query),undefined,query);
  }
});
