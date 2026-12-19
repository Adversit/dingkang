import test from 'node:test';
import assert from 'node:assert/strict';
import {extracts} from '../modules/zhizheng-research/lib/local-pairing.ts';
import {textSource, excerptsFrom, matchingIds, selection, excerptDocument, marked,
  positionLabel, sourceQuote, fileKind} from '../modules/zhizheng-research/lib/local-excerpts.ts';
import {renderReport} from '../components/tool-report.ts';

const hash = 'a'.repeat(64);
function make(text, name='研究记录.md') {
  const bytes = new TextEncoder().encode(text);
  return textSource(new File([bytes],name),bytes.buffer,hash);
}

test('original UTF-8 bytes preserve CRLF, CR, LF, repeated lines, indentation and non-BMP offsets', () => {
  const raw = '  原题\r\n\r\n  预算 A：１２％  \r重复\n重复\r\n' + '长'.repeat(499) + '🍐尾注';
  const source = make('\ufeff'+raw);
  assert.equal(source.lines,6);
  assert.equal(source.body,raw);
  assert.deepEqual(source.passages.map(p => p.line), [1,3,4,5,6,6]);
  assert.deepEqual(matchingIds(source,'a : 12 %',false),[1]);
  assert.deepEqual(matchingIds(source,'',true),[1]);
  assert.deepEqual(matchingIds(source,'重复',false),[2,3]);
  assert.deepEqual(matchingIds(source,'不存在',false),[]);
  for (const [i,p] of source.passages.entries()) {
    assert.equal(raw.slice(p.start,p.end),sourceQuote(source,i));
    assert.ok(p.text.length<=500);
    assert.doesNotMatch(p.text,/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u);
  }
  assert.equal(positionLabel(source.passages[1]),'第 3 行');
  assert.equal(source.passages.at(-1).text,'🍐尾注');
});

test('folded matches highlight only source characters and never replace the raw quote', () => {
  const decomposed='Cafe\u0301 館';
  assert.deepEqual(matchingIds(make(decomposed),'Café',false),[0]);
  assert.deepEqual(marked(decomposed,'Café'),[{text:'Cafe\u0301',match:true},{text:' 館',match:false}]);
  assert.deepEqual(marked('ﬃ 報告','ffi'),[{text:'ﬃ',match:true},{text:' 報告',match:false}]);
  const s='🍊 订单 Ａ：１２％。 留存 12%';
  const result=marked(s,'12%');
  assert.equal(result.map(x=>x.text).join(''),s);
  assert.deepEqual(result.filter(x=>x.match).map(x=>x.text),['１２％','12%']);
  assert.deepEqual(marked(s,'  '),[{text:s,match:false}]);
  assert.deepEqual(marked('Ａ  B','ab'),[{text:'Ａ  B',match:true}]);
  assert.deepEqual(marked('1.2+*','+*'),[{text:'1.2',match:false},{text:'+*',match:true}]);
});

test('physical PDF pages, even when empty, stay distinct from text line numbers', () => {
  const pages=['','二页第一段。二页第二段。','二页第一段。'];
  const source={kind:'pdf',file:new File(['abc'],'样本.pdf'),pages,passages:extracts(pages),hash};
  let sheet=excerptsFrom(source);
  assert.equal(sheet.edited,false);
  assert.deepEqual(matchingIds(source,'二页第一',false),[0,2]);
  sheet=selection(selection(sheet,2,''),0,'复查');
  const {report,plain}=excerptDocument(sheet);
  assert.deepEqual(report.rows.map(x=>x.heading),['PDF 第 2 页','PDF 第 3 页']);
  assert.match(plain,/PDF 第 2 页/);
  assert.match(plain,/复查/);
  assert.doesNotMatch(plain,/第二段/);
  assert.match(renderReport(report),/SHA-256/);
});

test('the same selection feeds both exports and leaves out deselected text and private edits', () => {
  const source=make('原文 & 样本\n不外传\n<img src=x onerror=alert(1)> [链接](https://example.com)');
  const empty=excerptsFrom(source);
  let sheet=selection(empty,2,'<script>alert("x")</script>');
  sheet=selection(sheet,1,'内审');
  sheet=selection(sheet,0,'范围待核');
  sheet=selection(sheet,1,null);
  assert.equal(empty.notes.size,0);
  assert.equal(sheet.edited,true);
  sheet.title='核对摘录';
  const {plain,report}=excerptDocument(sheet);
  const html=renderReport(report);
  assert.deepEqual(report.rows.map(row=>row.heading),['第 1 行','第 3 行']);
  for(const output of [html,plain]) {
    assert.match(output,/核对摘录/);
    assert.match(output,/范围待核/);
    assert.match(output,/研究记录\.md/);
    assert.match(output,new RegExp(hash));
    assert.doesNotMatch(output,/不外传|内审|第 2 行|PDF/);
  }
  assert.doesNotMatch(html,/<script|<img|<a href=/i);
  assert.match(html,/&lt;script&gt;/);
});

test('file type and size, unsafe binary input, UTF-8 and source/selection bounds are explicit', () => {
  assert.equal(fileKind({name:'图.PDF',size:42}),'pdf');
  assert.equal(fileKind({name:'表.TXT',size:42}),'text');
  assert.throws(()=>fileKind({name:'空.txt',size:0}),/空/);
  assert.throws(()=>fileKind({name:'过大.md',size:2*1024*1024+1}),/2 MiB/);
  assert.throws(()=>fileKind({name:'压缩.docx',size:42}),/PDF/);
  assert.throws(()=>make('  \r\n\t '),/正文/);
  assert.throws(()=>make('a\u0000zip'),/文本/);
  assert.throws(()=>make('PK\u0003\u0004'),/文本/);
  assert.throws(()=>textSource(new File(['x'],'bad.txt'),new Uint8Array([0xff,0xfe]).buffer,hash),/UTF-8/);
  assert.throws(()=>make('a'.repeat(300001)),/30 万/);
  let sheet=excerptsFrom(make('行\n'.repeat(101)));
  for(let i=0;i<100;i++) sheet=selection(sheet,i,'');
  assert.throws(()=>selection(sheet,100,''),/100/);
  assert.equal(selection(sheet,0,'批注').notes.size,100);
  assert.throws(()=>selection(sheet,0,'评'.repeat(3001)),/3000/);
});
