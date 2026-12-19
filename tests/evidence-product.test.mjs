import test from 'node:test';
import assert from 'node:assert/strict';
import {extracts, matchPassages, highlight, searchPassages, manualPair, reviewDirty,
  afterDelivery, layerText, pdfLimits, validateFile, restoreReview} from '../modules/zhizheng-research/lib/local-pairing.ts';
import {reviewManifest, reportHTML, quoteParts} from '../modules/zhizheng-research/lib/local-report.ts';

const oldQuote='线上订单的次日履约率从 76.4% 提高至 93.2%。';
const newQuote='线上订单的次日履约率从 76.4% 提高至 89.5%。';
const stable='结算数据统一采用自然月进行统计。';
const before=['旧版材料\n'+stable,'附件\n'+oldQuote+'客户标识已在采样前脱敏。'];
const after=['跨页测试','校对样张','目标口径\n'+newQuote+'客户标识未在采样前脱敏。',stable];
const align = (a,b,signal) => matchPassages(extracts(a),extracts(b),signal);

test('use PDF physical page order and point at the extracted text without rebuilding quotes',async()=>{
  const rows=await align(before,after);
  assert.equal(rows.length,3);
  const first=rows[0];
  assert.equal(first.kind,'数字不同');
  assert.equal(first.a.text,oldQuote);
  assert.equal(first.b.text,newQuote);
  assert.deepEqual([first.a.page,first.b.page],[2,3]);
  assert.ok(rows.some(r=>r.kind==='表述相近' && r.a.text.includes('已在') && r.b.text.includes('未在')));
  assert.ok(rows.some(r=>r.kind==='文字相同' && r.b.page===4));
  for(const row of rows) {
    assert.equal(before[row.a.page-1].slice(row.a.start,row.a.end),row.a.text);
    assert.equal(after[row.b.page-1].slice(row.b.start,row.b.end),row.b.text);
  }
  assert.deepEqual(rows.map(r=>r.selected),[true,false,false]);
});

test('page text keeps item order, explicit line breaks and offsets around supplementary characters',()=>{
  const page=layerText([{str:'🗂 原始材料',hasEOL:true},{type:'beginMarkedContent'},{str:'次日',hasEOL:false},
    {str:'履约率为 90%。',hasEOL:true},{str:'第二条记录。',hasEOL:false}]);
  assert.equal(page,'🗂 原始材料\n次日履约率为 90%。\n第二条记录。');
  const lines=extracts([page,'','A'.repeat(499)+'🌱'+'B'.repeat(240)]);
  assert.ok(lines.find(line=>line.text==='次日履约率为 90%。'));
  assert.equal(lines.filter(line=>line.page===3).map(line=>line.text).join(''),'A'.repeat(499)+'🌱'+'B'.repeat(240));
  assert.ok(lines.every(line=>!/[\uD800-\uDBFF]$/.test(line.text)));
});

test('compare English passages across revisions without treating every number as a changed quantity',async()=>{
  const rows=await align(['Quarterly revenue reached 1,200.50 million in 2025. Attribution is limited.'],
    ['Quarterly revenue reached 1,460.50 million in 2025. Attribution is limited.']);
  assert.equal(rows[0].kind,'数字不同');
  const marked=highlight(rows[0].a.text,rows[0].b.text);
  assert.deepEqual(marked.filter(p=>p.changed).map(p=>p.text),['1,200.50']);
  assert.equal(marked.map(p=>p.text).join(''),rows[0].a.text);
  assert.deepEqual(highlight(oldQuote,newQuote).filter(p=>p.changed).map(p=>p.text),['93.2%']);
  assert.equal(highlight('预计成交 1,250 万元','预计成交 1250 万元').some(p=>p.changed),false);
  assert.equal(highlight('年度留存率为９１．５％','年度留存率为91.5%').some(p=>p.changed),false);
});

test('unrelated passages, bare numbers and repeated page furniture do not manufacture matches',async()=>{
  const header='项目内部校核资料，谨慎分发';
  const a=['物理系统数据采集','公开材料说明','89231'].map(t=>header+'\n'+t);
  const b=['研究小组于今年成立','云层覆盖率变化','89231'].map(t=>header+'\n'+t);
  assert.deepEqual(await align(a,b),[]);
  const manual=manualPair(extracts(a)[1],extracts(b)[1]);
  assert.ok(manual.manual && manual.selected && manual.unsaved);
  assert.equal(manual.kind,'手动配对');
  assert.equal(manual.a.page,1);
  assert.equal(manual.b.page,1);
});

test('search supports literal punctuation, individual pages, case folding and access beyond automatic suggestions',async()=>{
  const pageTexts=Array.from({length:28},(_,i)=>'复核指标'+String.fromCharCode(0x5200+i)+'的合规等级为 82%。');
  const rows=await align(pageTexts,pageTexts.map(t=>t.replace('82%','81%')));
  assert.equal(rows.length,24);
  assert.equal(new Set(rows.map(p=>p.b.page)).size,24);
  assert.equal(searchPassages(extracts(pageTexts),'合规',28)[0].page,28);
  assert.equal(searchPassages(extracts(['Cost of operations (Q3) is 91%.']),'(q3)').length,1);
  assert.equal(searchPassages(extracts(['成本 新口径']), '成本新口径').length,1);
  assert.deepEqual(searchPassages([],''),[]);
});

test('cancelled comparisons never return delayed results to the page',async()=>{
  const controller=new AbortController();
  controller.abort();
  await assert.rejects(align(before,after,controller.signal),{name:'AbortError'});
});

test('reject empty, oversized and misleading files, accepting a browser with no PDF MIME hint',()=>{
  assert.doesNotThrow(()=>validateFile({size:100,type:'',name:'report.PDF'}));
  assert.throws(()=>validateFile({size:0,name:'blank.pdf'}),/空/);
  assert.throws(()=>validateFile({size:pdfLimits.bytes+1,name:'large.pdf'}),/20/);
  assert.throws(()=>validateFile({size:200,type:'text/plain',name:'sample.txt'}),/PDF/);
});

test('export and review state preserve exact page numbers, exclude private unselected notes and escape active markup',async()=>{
  const pairs=await align(before,after);
  const note='按订单去重 <img src=x onerror=alert(1)> & 复核。';
  pairs[0].note=note;
  pairs[0].unsaved=true;
  pairs[1].note='暂不交付的稿件';
  pairs[1].unsaved=true;
  const sources=[before,after].map((pages,i)=>({
    file:{size:i+3456,name:i?'新版.pdf':'<script>旧版</script>.pdf'},
    pages,hash:String(i+1).repeat(64),passages:extracts(pages),
  }));
  const review={sources,pairs,active:0,title:'客户 <b>核查</b>',edited:true};
  const manifest=reviewManifest(review);
  assert.equal(manifest.entries.length,1);
  assert.equal(manifest.entries[0].a.text,oldQuote);
  assert.equal(manifest.entries[0].b.page,3);
  assert.equal(manifest.entries[0].note,note);
  assert.equal(manifest.sources[1].pages,4);
  assert.equal(manifest.sources[0].sha256,'1'.repeat(64));
  assert.equal(manifest.sources[0].bytes,3456);
  assert.doesNotMatch(JSON.stringify(manifest),/暂不交付|脱敏|统一采用|passages|unsaved/);
  const html=reportHTML(manifest);
  assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt; &amp;/);
  assert.match(html,/&lt;script&gt;旧版/);
  assert.match(html,/第 3 页/);
  assert.match(html,/<mark>93.2%<\/mark>/);
  assert.doesNotMatch(html,/<script|<img|<iframe|暂不交付|演示|脱敏|统一采用/i);
  assert.match(html,/default-src 'none'/);
  assert.ok(reviewDirty(review));
  const sent=afterDelivery(review);
  assert.ok(reviewDirty(sent));
  assert.ok(!sent.pairs[0].unsaved && sent.pairs[1].unsaved);
  sent.pairs[1].selected=true;
  assert.ok(!reviewDirty(afterDelivery(sent)));
});

test('changed word and numeric order are flagged without inferring factual compatibility',async()=>{
  const [pair]=await align(['客户标识已在采样前脱敏。'],['客户标识未在采样前脱敏。']);
  const marked=quote=>quoteParts(quote).filter(p=>p.marked).map(p=>p.text);
  assert.deepEqual(marked(pair.a),['已']);
  assert.deepEqual(marked(pair.b),['未']);
  const [change]=await align(['线上回款率 36%，线下回款率 42%。'],['线上回款率 42%，线下回款率 36%。']);
  assert.equal(change.kind,'数字不同');
  assert.deepEqual(marked(change.a),['36%','42%']);
  assert.equal(change.verdict,'待复核');
  const [equivalent]=await align(['预计订单规模为 1,250 万元。'],['预计订单规模为 1250 万元。']);
  assert.deepEqual(marked(equivalent.a),[]);
});

test('preserve a wrapped line in a long PDF sentence without merging separate complete sentences',async()=>{
  const text='本季度线上订单均按照承诺时效起算，跨区域配送的次日履约率从\n76.4% 提高至 93.2%。';
  const [pair]=await align([text],[text.replace('\n','').replace('93.2','89.5')]);
  assert.equal(pair.kind,'数字不同');
  assert.equal(pair.a.text,text);
  assert.equal(pair.a.start,0);
  assert.equal(pair.a.end,text.length);
  assert.equal(extracts(['目标口径\n线上订单\n其他项目']).length,3);
});

async function exampleReview() {
  const sources=[before,after].map((pages,i)=>({
    file:{size:i+4500,name:(i?'第二':'第一')+'版.pdf'},hash:String(i+3).repeat(64),pages,passages:extracts(pages),
  }));
  const rows=await align(before,after);
  rows[0].note='请再次核对。';
  rows[0].verdict='需要补证';
  const manual=manualPair(sources[0].passages[0],sources[1].passages[1]);
  manual.note='核对封面';
  return {sources,pairs:[...rows,manual],title:'资料交接',active:0,edited:true};
}

test('handoff checks both byte-identical sources and restores actual quotes, including a manual pair',async()=>{
  const original=await exampleReview();
  const manifest=reviewManifest(original);
  manifest.entries[0].a.marks=[[0,2]];
  const reversed={...original,sources:original.sources.toReversed(),pairs:await align(after,before)};
  reversed.sources[0].file.name='改名.pdf';
  const recovered=restoreReview(reversed,JSON.stringify(manifest));
  assert.equal(recovered.title,'资料交接');
  assert.equal(recovered.sources[1].file.name,'改名.pdf');
  assert.deepEqual(recovered.pairs.filter(p=>p.selected).map(p=>p.note),['请再次核对。','核对封面']);
  assert.equal(recovered.pairs[0].verdict,'需要补证');
  assert.deepEqual(quoteParts(recovered.pairs[0].a).filter(p=>p.marked).map(p=>p.text),['93.2%']);
  assert.equal(recovered.pairs.length,4);
  assert.equal(recovered.pairs[1].manual,true);
  assert.equal(reviewDirty(recovered),false);
});

test('refuse altered review anchors, foreign files, oversized fields and duplicates before any state changes',async()=>{
  const review=await exampleReview();
  const snapshot=JSON.stringify(review);
  for (const change of [
    m=>m.version++,m=>m.sources[0].sha256='bad',m=>m.sources[1].bytes++,m=>m.sources[0].pages++,
    m=>m.entries[1].b.text+='!',m=>m.entries[0].a.start++,m=>m.entries[1].a.end--,m=>m.entries[1].a.page=0,
    m=>m.entries.push(m.entries[0]),m=>m.entries.length=0,m=>m.entries[0].note='X'.repeat(3001),
    m=>m.entries[1].verdict='替我批准',m=>m.entries[0].a=null,m=>m.title='Q'.repeat(121),
  ]) {
    const manifest=structuredClone(reviewManifest(review));
    change(manifest);
    assert.throws(()=>restoreReview(review,JSON.stringify(manifest)));
    assert.equal(JSON.stringify(review),snapshot);
  }
  for(const raw of ['','[]','null','{not-json}','{"sources":[],"entries":[]}']) assert.throws(()=>restoreReview(review,raw));
});

test('align recurring metrics by period when templates repeat and pages move',async()=>{
  const value=(year,quarter,n)=>year+' 年第 '+quarter+' 季度的线上订单履约率为 '+n+'%。';
  const a=[value(2024,1,80),value(2024,2,81),value(2025,1,82),value(2025,2,83)];
  const b=[value(2025,2,81),value(2024,2,82),value(2024,1,83),value(2025,1,82)];
  const pairs=await align(a,b);
  assert.equal(pairs.length,4);
  for(const row of pairs) assert.equal(row.a.text.split('为')[0],row.b.text.split('为')[0]);
  assert.deepEqual(pairs.map(row=>row.kind),['数字不同','数字不同','数字不同','文字相同']);
  const rows=await align(['Retention rate in 2022 was 42%. Retention rate in 2023 was 59%.'],
    ['Retention rate in 2023 was 42%. Retention rate in 2022 was 59%.']);
  assert.equal(rows.length,2);
  for(const row of rows) assert.equal(row.a.text.split('was')[0],row.b.text.split('was')[0]);
  const sequence=await align(['项目阶段累计完成人数为 32 人。项目阶段累计完成人数为 64 人。'],
    ['项目阶段累计完成人数为 34 人。项目阶段累计完成人数为 66 人。']);
  assert.deepEqual(sequence.map(row=>row.b.text),['项目阶段累计完成人数为 34 人。','项目阶段累计完成人数为 66 人。']);
});

test('compact manifest holds 100 extensively marked pairs with full Chinese annotations and can be reopened',()=>{
  const sources=['8','9'].map((n,i)=>{
    const pages=Array.from({length:pdfLimits.reviewItems},()=>(' '+n).repeat(250));
    return {file:{size:120000,name:i?'修订说明.pdf':'初稿.pdf'},hash:n.repeat(64),pages,passages:extracts(pages)};
  });
  const pairs=sources[0].passages.map((a,i)=>({...manualPair(a,sources[1].passages[i]),note:'字'.repeat(3000)}));
  const review={sources,pairs,active:0,title:'逐项核查记录',edited:true};
  assert.equal(pairs.length,pdfLimits.reviewItems);
  const raw=JSON.stringify(reviewManifest(review));
  assert.ok(Buffer.byteLength(raw)<pdfLimits.manifestBytes);
  const restored=restoreReview(review,raw);
  assert.equal(restored.pairs.length,pdfLimits.reviewItems);
  assert.equal(restored.pairs.at(-1).note.length,3000);
  assert.equal(restored.pairs[0].a.marks.length,250);
});
