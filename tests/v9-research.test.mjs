import assert from 'node:assert/strict';
import test from 'node:test';
import {filterClips, loadMaterial, pressMarkdown, readPress, redact} from '../modules/zhiliu-radar/lib/press.ts';
import {pressReport} from '../modules/zhiliu-radar/lib/press-report.ts';
import {comparisonRows, pastedSource} from '../modules/zhizheng-research/lib/citation.ts';
import {excerptMarkdown, excerptsFrom, readingSections, selection, textSource} from '../modules/zhizheng-research/lib/local-excerpts.ts';
import {extracts} from '../modules/zhizheng-research/lib/local-pairing.ts';

test('知流 · 站点、标题与缺摘要联合筛选。保留原始序号与排序，不改稿件', () => {
  const rows=readPress('观测｜数据 https://lab.test/a\n日记\n观测 B https://lab.test/b https://ref.test/a').clips;
  const before=structuredClone(rows);
  assert.deepEqual(filterClips(rows,'  b ','lab.test',true),[{item:rows[2],i:2}]);
  assert.deepEqual(filterClips(rows,'','-',false),[{item:rows[1],i:1}]);
  assert.equal(filterClips(rows,'数据','lab.test',true).length,0);
  assert.equal(filterClips(rows,'观测','ref.test',false).length,1);
  assert.deepEqual(filterClips(rows,'','lab.test',true,rows[0].key).map(r=>r.i),[0,2]);
  assert.deepEqual(rows,before);
});

test('知流 · 导读在 HTML 和 Markdown 一致，旧版可重开，注入内容不执行', () => {
  const clips=readPress('一｜原稿 https://lab.test/1\n不外发').clips.slice(0,1);
  const lead=redact('本周回看\n</template><img src=x> https://user:secret@test.example/f');
  const html=pressReport('第 3 期',clips,false,lead);
  const file=loadMaterial('第 3 期.html',html);
  assert.equal(file.edition,true);
  assert.equal(loadMaterial('原稿.txt','下一条').edition,false);
  assert.equal(loadMaterial('无题.html',pressReport('',clips,false,'无题导读')).edition,true);
  assert.equal(file.lead,lead);
  assert.equal(file.title,'第 3 期');
  assert.doesNotMatch(html,/不外发|secret|<img/);
  assert.equal(html.match(/<\/template>/g).length,1);
  const md=pressMarkdown(file.title,readPress(file.material).clips,false,file.lead);
  assert.match(md,/> 本周回看\n> &lt;\/template&gt;/);
  assert.doesNotMatch(md,/不外发|secret|<img/);
  assert.doesNotMatch(pressMarkdown('含链接',clips,false,'https://user:secret@test.example/private'),/secret/);
  const old=pressReport('旧稿',clips);
  assert.equal(loadMaterial('old.html',old).lead,'');
  assert.equal(pressMarkdown('旧稿',clips),'# 旧稿\n\n## 1. 一\n\n原稿\n\n来源 https://lab.test/1\n');
  for(const lead of [null,{},'长'.repeat(501)]){
    const bad=old.replace('id="zhiliu-v1">{','id="zhiliu-v1">{"lead":'+JSON.stringify(lead)+',');
    assert.throws(()=>loadMaterial('bad.html',bad),/知流/);
  }
});

test('知证 · 单条手稿、更多手稿与两份示例分开，普通课题原顺序不变', () => {
  const papers=[{id:'a',source:'原创设计说明 v1.0'},{id:'b',source:pastedSource},{id:'c',source:pastedSource}];
  const entries=[{paperId:'c'},{paperId:'b'},{paperId:'a'}];
  assert.deepEqual(comparisonRows(entries.slice(1),papers,true,false),[entries[1]]);
  assert.deepEqual(comparisonRows(entries,papers,true,false),entries.slice(0,2));
  assert.deepEqual(comparisonRows(entries,papers,true,true),[entries[2]]);
  assert.deepEqual(comparisonRows(entries,papers,false,false),entries);
  assert.deepEqual(comparisonRows(entries.slice(2),papers,true,false),[entries[2]]);
});

function source(text) {
  return textSource(new File([text],'材料.md'),new TextEncoder().encode(text).buffer,'a'.repeat(64));
}

test('知证 · 目录按原始段落索引标记范围，略过空白 PDF 页和代码块内标题',()=>{
  const text=source('说明\n\n# 第一节\n数据\n```py\n# 备注\n```\n## 第二节\n问题');
  assert.deepEqual(readingSections(text).map(s=>[s.start,s.end]),[[0,1],[1,6],[6,8]]);
  assert.equal(readingSections(text)[2].label,'第二节');
  const pages=['甲。乙。','','丙。'];
  const pdf={kind:'pdf',pages,passages:extracts(pages)};
  assert.deepEqual(readingSections(pdf),[{label:'第 1 页',start:0,end:2},{label:'第 3 页',start:2,end:3}]);
});

test('知证 · 普通长文按原件行号分组，章节与空行不会改变引用位置',()=>{
  const plain=source(Array.from({length:17},(_,i)=>'内容 '+i).join('\n\n'));
  assert.deepEqual(readingSections(plain).map(s=>[s.label,s.start,s.end]),[
    ['第 1–15 行',0,8],['第 17–31 行',8,16],['第 33 行',16,17],
  ]);
  const book=source('第一章 研究范围\n说明\n\n第二章 研究对象\n访谈样本');
  assert.deepEqual(readingSections(book).map(s=>[s.label,s.start,s.end]),[
    ['第一章 研究范围',0,2],['第二章 研究对象',2,4],
  ]);
});

test('知证 · 可写作的笔记只带选段，保留同句的原行号、指纹和多行批注',()=>{
  const text=source('未选标题\n同一句\n\n内部记录\n同一句\n<img src=x>');
  let sheet=excerptsFrom(text);
  sheet=selection(sheet,4,'比对\n[链接](javascript:bad)');
  sheet=selection(sheet,3,'判断');
  const md=excerptMarkdown(sheet);
  assert.match(md,/材料\.md/);
  assert.ok(md.includes(text.hash));
  assert.match(md,/第 5 行[\s\S]*> 同一句[\s\S]*判断[\s\S]*第 6 行[\s\S]*> &lt;img src=x&gt;/);
  assert.doesNotMatch(md,/第 2 行|未选标题|内部记录|<img/);
  assert.ok(md.includes('\\[链接'));
  assert.equal(sheet.edited,true);
});
