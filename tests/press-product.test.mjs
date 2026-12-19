import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clipEvent, mergeClips, readPress, pressMarkdown, loadMaterial} from '../modules/zhiliu-radar/lib/press.ts';
import {pressReport, sourceCounts} from '../modules/zhiliu-radar/lib/press-report.ts';

test('one story per set of verified web links, distinct anchors and meaningful parameters stay distinct',()=>{
  const {clips, merged}=readPress([
    '甲｜首段 https://EXAMPLE.org/p?utm_source=x&v=1#page=7',
    '甲｜补充引文 https://example.org/p?v=1&fbclid=y#page=7',
    '甲 https://example.org/p?v=1#page=8',
    '甲 https://example.org/p?v=2#page=7',
    '甲 https://second.example/a',
    '甲 https://second.example/a https://example.org/p?v=1#page=7',
    '甲 https://example.org/p?v=1#page=7 https://second.example/a',
    '笔记', '笔记', '笔记｜另有出处',
  ].join('\n'));
  assert.equal(clips.length,7);
  assert.equal(merged,3);
  assert.deepEqual(clips[0].sources,['https://example.org/p?v=1#page=7']);
  assert.deepEqual(clips[0].lines,[1,2]);
  assert.match(clips[0].summary,/首段[\s\S]*补充引文/);
  assert.deepEqual(clips[4].lines,[6,7]);
  assert.deepEqual(sourceCounts(clips),[['example.org',4],['second.example',2],['',2]]);
  const coordinates='https://map.example/place?coords=12.3,45.6#h1';
  assert.deepEqual(readPress(coordinates).clips[0].sources,[coordinates]);
});

test('CSV and TSV honor named columns, quoted cells, multiline summaries, leading BOM and original row numbers',()=>{
  const csv='\ufeff链接,标题,备注,摘要\r\nhttps://a.example/x,"逗号, 与 ""原文""",discard,"前半句\r\n后半句"\r\nhttps://b.example/y,次条,,简述';
  const report=readPress(csv);
  assert.equal(report.format,'CSV');
  assert.equal(report.clips[0].title,'逗号, 与 "原文"');
  assert.equal(report.clips[0].summary,'前半句\n后半句');
  assert.deepEqual(report.clips[1].lines,[4]);
  assert.doesNotMatch(JSON.stringify(report.clips),/discard/);
  const table=readPress('title\tsummary\turl\n清晨\t雾\thttps://example.org/a\n远山\t晴\t');
  assert.equal(table.format,'TSV');
  assert.equal(table.clips[0].summary,'雾');
  assert.deepEqual(table.clips[1].sources,[]);
  assert.throws(()=>readPress('title,url\n"半段,https://x.example'),/第 2 行/);
  assert.throws(()=>readPress('title,url\n三,列,四'),/第 2 行/);
  assert.throws(()=>readPress('title,url\n标题,javascript:alert(1)'),/第 2 行/);
});

test('Markdown, URL-only and plain notes keep sources accessible without exporting credentials or active markup',()=>{
  const result=readPress(' - [阅读](https://example.org/a_(b)#part)｜资料\nhttps://example.org/b?u=1%20a&x=two#h\n摘记\n标题 https://reader:secret@example.org/path\n<img onerror=doBad()> [点击](javascript:alert(1))');
  assert.equal(result.clips[0].title,'阅读');
  assert.deepEqual(result.clips[0].sources,['https://example.org/a_(b)#part']);
  assert.deepEqual(result.clips[1].sources,['https://example.org/b?u=1%20a&x=two#h']);
  assert.deepEqual(result.clips[3].sources,[]);
  const markdown=pressMarkdown('简报',result.clips);
  assert.doesNotMatch(markdown,/secret|<img/);
  assert.match(markdown,/\\\[点击\]/);
});

test('a selected event can merge with local rows while keeping the event key and no private fields in delivery',()=>{
  const event=clipEvent({id:'private-id',displayTitle:'来自情报',summary:'甲',reason:'private-reason',
    items:[{canonical_url:'https://example.org/p'}, {canonical_url:'https://example.org/p?utm_source=a'}]});
  const merged=mergeClips([event,...readPress('来自情报｜乙 https://example.org/p').clips]);
  assert.equal(merged.length,1);
  assert.equal(merged[0].key,'private-id');
  assert.deepEqual(merged[0].lines,[1]);
  assert.match(merged[0].summary,/乙/);
  const report=pressReport('日报',merged);
  assert.doesNotMatch(report,/private-id|private-reason|utm_source/);
});

test('native events restore a precise page only when it belongs to the canonical story',()=>{
  const event=clipEvent({id:'local',displayTitle:'卷二',summary:'索引',items:[
    {canonical_url:'https://library.example/volume.pdf',raw_url:'https://library.example/volume.pdf?utm_source=x#page=32'},
    {canonical_url:'https://library.example/volume.pdf',raw_url:'https://library.example/volume.pdf#page=33'},
    {canonical_url:'https://library.example/index',raw_url:'https://other.example/path#page=2'},
  ]});
  assert.deepEqual(event.sources,['https://library.example/volume.pdf#page=32',
    'https://library.example/volume.pdf#page=33','https://library.example/index']);
});

test('long editorial whitespace and bracket-heavy notes remain plain text',()=>{
  const rows=readPress('标题'+' '.repeat(20000)+'｜摘要\n'+'['.repeat(20000)+'a').clips;
  assert.equal(rows[0].title,'标题');
  assert.equal(rows[0].summary,'摘要');
  assert.equal(rows[1].title.length,20001);
});

test('an inert edition can round-trip quotes, multilingual text, line breaks and multiple source anchors',()=>{
  const rows=readPress('研究 https://example.org/a#one https://example.org/b#two\n第二条').clips;
  rows[1].summary='第一段\n"原文" <script>alert(1)</script> & </template>';
  const title='终稿 <img src=x> & "星光"';
  const report=pressReport(title,rows,true);
  assert.match(report,/default-src 'none'/);
  assert.match(report,/@media print/);
  assert.doesNotMatch(report,/<script|<iframe|<img|<form|<object|<embed/);
  assert.equal(report.match(/<\/template>/g).length,1);
  const restored=loadMaterial('读本.HTML',report);
  assert.equal(restored.title,title);
  assert.equal(restored.sample,true);
  const again=readPress(restored.material).clips;
  assert.deepEqual(again.map(({title,summary,sources})=>({title,summary,sources})), rows.map(({title,summary,sources})=>({title,summary,sources})));
  assert.equal(pressMarkdown(title,again,true),pressMarkdown(title,rows,true));
  assert.throws(()=>loadMaterial('伪装.html','<script>alert(1)</script>'),/知流/);
  assert.throws(()=>loadMaterial('破损.html',report.slice(0,report.indexOf('</template>'))),/知流/);
  assert.throws(()=>loadMaterial('图片.jpg','a'),/格式/);
  assert.throws(()=>loadMaterial('空.csv','title,url\n'),/没有/);
  assert.throws(()=>readPress('m'.repeat(250001)),/25 万/);
  assert.throws(()=>readPress('m\n'.repeat(301)),/300/);
  assert.throws(()=>readPress('https://example.org/a '.repeat(1201)),/1,200/);
});
