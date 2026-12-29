import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {readingGuide} from '../modules/zhizheng-research/lib/reading-guide.ts';
import {extracts} from '../modules/zhizheng-research/lib/local-pairing.ts';
import {addExcerpts,excerptDocument,excerptMarkdown,fingerprint,excerptsFrom,positionLabel,readingExample,selection,sourceQuote,textSource} from '../modules/zhizheng-research/lib/local-excerpts.ts';

function source(raw) {
  const bytes=new TextEncoder().encode(raw);
  return textSource(new File([bytes],'试验记录.md'),bytes.buffer,'a'.repeat(64));
}

const doc=['# 试验记录','## 研究问题','同一条引文换了页码以后，还能找到它吗？','',
  '## 研究方法','我们构造了六个版本，逐个核对引文。','## 结果','表 1','  逐字查找没有把成功率提高到 ９０％，只能找回 5 例。  ',
  '## 局限性','样本全部来自手工构造，不能推及其他文章。','## 参考文献','结果显示伪造引文也能轻松找到。'].join('\r\n');

test('站内原创短文与读取指纹相符',async()=>{
  const data=await readFile(new URL('../public/assets/zhizheng-research/'+readingExample.name,import.meta.url));
  assert.equal(data.subarray(0,5).toString(),'%PDF-');
  assert.equal(await fingerprint(data),readingExample.hash);
});

test('栏目只定位原段，保留否定、全角数值和空行，不改动输入',()=>{
  const src=source(doc);
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>p.role),['问题','方法','结果','局限']);
  assert.deepEqual(found.map(p=>positionLabel(src.passages[p.index])),['第 3 行','第 6 行','第 9 行','第 11 行']);
  assert.equal(sourceQuote(src,found[2].index),'逐字查找没有把成功率提高到 ９０％，只能找回 5 例。');
  assert.equal(src.body,doc);
});

test('英文论文含编号、个别行内标题、重复页眉和空页时按原 PDF 物理页定位',()=>{
  const pages=['Read with care\n1. Objectives\nCan readers still locate the original quotation?\n2. Methods\nWe compared six versions of one passage.','',
    'Read with care\n3. Results\nExact search recovered\nfive of six quotations.\nLimitations: We tested only artificial changes.'];
  const src={kind:'pdf',pages,passages:extracts(pages)};
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>[p.role,src.passages[p.index].page]),[['问题',1],['方法',1],['结果',3],['局限',3]]);
  assert.equal(sourceQuote(src,found[2].index),'Exact search recovered\nfive of six quotations.');
});

test('优先选取目标论文的直接表述。省去缺少的类别和参考文献',()=>{
  const src=source(['文献综述','已有研究发现，后来的读者找不到大多数原句。','## 数据','26 页',
    '本文旨在比较改稿前后的引用定位效率。','实验结果表明，页码没有随原文一起更新。',
    '第七章 参考文献','我们采用随机对照来证明这是前人方法。','局限在于没有记录实验来源。'].join('\n'));
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>p.role),['问题','结果']);
  assert.deepEqual(found.map(p=>p.index),[4,5]);
});

test('过滤 Markdown 代码、数字清单、表头、引用区、短句和意外截断内容',()=>{
  const src=source(['# 报告','```txt','## 方法','我们采用了不该被归入论文的方法。','```',
    '## 结果','99%','表 2　一次观察的实验数据','变化。','| 单位 | 小组 | 被测结果 |','## 补充材料',
    '21 名读者在周五到访资料室。','我们发现'+'照'.repeat(530)+'。','~~~py','研究目的：现在仍处在未闭合的代码块中。'].join('\n'));
  assert.deepEqual(readingGuide(src),[]);
});

test('PDF 反复出现的同一页眉不挤掉实际证据',()=>{
  const header='研究方法：基于原始页码的对照实验。';
  const pages=[header+'\n1',header+'\n2\n研究方法\n我们分别核对六次改稿后的页码。',header+'\n3'];
  const src={kind:'pdf',pages,passages:extracts(pages)};
  const [pick]=readingGuide(src);
  assert.equal(pick.role,'方法');
  assert.equal(sourceQuote(src,pick.index),'我们分别核对六次改稿后的页码。');
});

test('没有标题的显式句式保留英文否定和数字，谨慎放弃无实词段落',()=>{
  const src=source('We investigated whether paragraph numbers were stable.\nWe conducted a small manual comparison.\nThe results showed no benefit at all.\nOur findings are limited by a single dataset.');
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>p.role),['问题','方法','结果','局限']);
  assert.equal(sourceQuote(src,found[2].index),'The results showed no benefit at all.');
  assert.deepEqual(readingGuide(source('Methods\nResults\nLimitations\nReferences\nWe conducted a long study earlier.')),[]);
});

test('一次选入去重，原有批注和题名保留，导出以原始段落排序',()=>{
  const src=source(doc);
  const indices=readingGuide(src).map(p=>p.index);
  const before=selection({...excerptsFrom(src),title:'我的摘录'},indices[2],'自己写的批注');
  const after=addExcerpts(before,[...indices,indices[3]]);
  assert.equal(before.notes.size,1);
  assert.equal(after.notes.size,4);
  assert.equal(after.notes.get(indices[2]),'自己写的批注');
  assert.equal(after.edited,true);
  assert.equal(after.title,'我的摘录');
  assert.strictEqual(addExcerpts(after,indices),after);
  const md=excerptMarkdown(after);
  assert.match(md,/第 3 行[\s\S]*第 6 行[\s\S]*第 9 行[\s\S]*自己写的批注[\s\S]*第 11 行/);
  assert.doesNotMatch(md,/伪造引文/);
});

test('拒绝整批越界、无效或超过 100 段的写入，不丢失旧内容',()=>{
  const src=source(Array.from({length:103},(_,i)=>i+' 这是本地示例。').join('\n'));
  const original=addExcerpts(excerptsFrom(src),Array.from({length:99},(_,i)=>i));
  assert.throws(()=>addExcerpts(original,[99,100]),/100/);
  for (const value of [-1,103,0.4]) assert.throws(()=>addExcerpts(original,[99,value]),/原文/);
  assert.equal(original.notes.size,99);
  assert.equal(addExcerpts(original,[0,1,1,99]).notes.size,100);
});

test('接近 30 万字符，极短无关行与大量章节都不伪造匹配',()=>{
  const src=source('甲\n'.repeat(120000)+'# 方法\n'.repeat(11000)+'\n结果表明，六个版本里只有一个改写了原句。');
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>p.role),['结果']);
  assert.equal(src.passages[found[0].index].line,131002);
});

test('按新栏目退出相关工作，跳过被引用的句子和加粗的参考文献',()=>{
  const src=source(['## 文 献 综 述','结果显示复用旧页码能找回 99% 的原文。','## 2.1研 究 方 法',
    '“我们使用了与后文完全不同的材料。”','在纸质材料上依次标记四段相同文字。',
    '3．结 果','只有部分记录能够直接复查。','**4. References**','研究目的：证明最后一章能找到原文。'].join('\n'));
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>[p.role,p.index]),[['方法',4],['结果',6]]);
  assert.equal(sourceQuote(src,found[1].index),'只有部分记录能够直接复查。');
});

test('原始标记和全角数字不变；行内括号、星号和断开标题只参与查找',()=>{
  const src=source(['**Objectives**','Can we find a given passage?','【方 法】人工核对两份文字材料中的位置。',
    '**Results:** No difference of ２．５％ was found.','【局限性】','局部差异尚无充分依据。'].join('\r\n'));
  const found=readingGuide(src);
  assert.deepEqual(found.map(p=>p.role),['问题','方法','结果','局限']);
  assert.equal(sourceQuote(src,found[1].index),'【方 法】人工核对两份文字材料中的位置。');
  assert.equal(sourceQuote(src,found[2].index),'**Results:** No difference of ２．５％ was found.');
});

test('半页空白断开主语和否定词时，结果栏目不会把后半段独立列入导读',()=>{
  const long='结果\n不存在'+'任'.repeat(496)+' '+'一份样本能够找到试验前的原文。';
  assert.deepEqual(readingGuide(source(long)),[]);
  const pages=[long];
  assert.deepEqual(readingGuide({kind:'pdf',pages,passages:extracts(pages)}),[]);
});

test('示例改名也带教学标记，重名的其他材料沿用普通来源',()=>{
  const pages=['结果显示两种方法在模拟样本上有所不同。'];
  const pdf={kind:'pdf',file:new File([],'改名的文件.pdf'),pages,passages:extracts(pages),hash:readingExample.hash};
  const sheet=excerptsFrom(pdf);
  const added=addExcerpts(sheet,[0]);
  assert.equal(sheet.title,readingExample.title);
  assert.equal(selection(added,0,null).edited,false);
  assert.equal(selection({...added,title:'我的阅读题目'},0,null).edited,true);
  assert.match(excerptDocument(added).plain,/教学示例 · 构造数据/);
  assert.match(excerptMarkdown({...added,title:'整理结果'}),/教学示例 · 构造数据/);
  const other={...pdf,file:new File([],readingExample.name),hash:'2'.repeat(64)};
  const separate=excerptsFrom(other);
  assert.equal(separate.title,'');
  assert.doesNotMatch(excerptMarkdown(addExcerpts(separate,[0])),/教学示例/);
});
