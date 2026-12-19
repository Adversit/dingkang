import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync} from 'three/addons/libs/fflate.module.js';
import {fromMeeting,review,readPacket,readText,invalidSetup,validateFolder,projectSeed} from '../modules/evopm-workbench/lib/meeting.ts';
import {reviewPrompt,acceptResponse} from '../modules/evopm-workbench/lib/brief-exchange.ts';
import {packageFiles,archive} from '../modules/evopm-workbench/lib/engineering-package.ts';

const raw=[
  '目标：减少对账时间',
  '用户：门店会计',
  '',
  '09:10 林岚：功能：支持导出月报。验收：导出月报在 3 秒内完成。',
  '产品：功能：支持批量退款。',
  '验收：导出月报在 5 秒内完成。',
  '暂不做：批量退款。',
  '项目备注：不公开的报价单 SENSITIVE-413',
  '[略] 用户：另一个顾客 HIDDEN-536',
].join('\r\n');
function sample() {
  const stage=fromMeeting(raw,'门店对账');
  stage.rows.at(-1).selected=false;
  return stage;
}
const item=(stage,text)=>stage.rows.find(row=>row.quote.includes(text));

test('extract verifiable source quotes, speaker and timestamp across line endings and punctuation',()=>{
  const stage=sample();
  assert.equal(stage.rows.length,8);
  assert.deepEqual(stage.rows.map(s=>s.id),['S001','S002','S003','S004','S005','S006','S007','S008']);
  for(const s of stage.rows) assert.equal(raw.split('\r\n')[s.line-1].slice(s.column-1,s.column-1+s.quote.length),s.quote);
  assert.equal(stage.rows[2].quote,'09:10 林岚：功能：支持导出月报。');
  assert.equal(stage.rows[3].line,4);
  assert.equal(stage.rows[3].kind,'验收');
  const monologue=fromMeeting('用户：访客，功能：支持离线编辑，验收：断网后编辑仍保留。暂不做：云同步。');
  assert.deepEqual(monologue.rows.map(s=>s.kind),['用户','功能','验收','暂不做']);
  const mixed=fromMeeting('Goal: Reduce time. Feature: Save search. Acceptance: Search takes 1.5 seconds.');
  assert.equal(mixed.rows[2].kind,'验收');
  assert.ok(mixed.rows[2].quote.includes('1.5'));
  assert.equal(fromMeeting('在地铁里离线记下灵感\n用户：通勤的写作者\n一键新建便签，自动记录时间\n验收：飞行模式下关闭再打开，原文仍在\n暂不做：跨设备同步').rows[2].kind,'功能');
});

test('source links and findings change immediately with scope, priority and manual reassignment',()=>{
  const stage=sample();
  const r=review(stage);
  assert.equal(r.stories.length,2);
  assert.deepEqual(r.stories[0].checks.map(c=>c.row.id),['S004','S006']);
  assert.equal(r.stories[0].row.text,'支持导出月报');
  assert.deepEqual(r.stories[1].checks,[]);
  for (const kind of ['数值待核','范围冲突','缺少验收']) assert.ok(r.issues.some(g=>g.kind===kind),kind);
  assert.ok(r.issues.some(g=>g.ids.join(',')==='S005,S007'));
  assert.equal(r.covered,1);
  assert.ok(!JSON.stringify(r.packet).includes('SENSITIVE-413'));
  assert.ok(!JSON.stringify(r.packet).includes('HIDDEN-536'));
  item(stage,'5 秒').link='S005';
  item(stage,'支持批量').priority='P1';
  item(stage,'支持导出').priority='P3';
  item(stage,'暂不做').selected=false;
  const adjusted=review(stage);
  assert.equal(adjusted.stories[0].row.id,'S005');
  assert.equal(adjusted.stories[0].checks[0].reason,'手动关联');
  assert.equal(adjusted.covered,2);
  assert.ok(!adjusted.issues.some(g=>g.kind==='范围冲突'||g.kind==='数值待核'));
  item(stage,'支持批量').selected=false;
  const filtered=review(stage);
  assert.equal(filtered.covered,1);
  assert.ok(filtered.issues.some(g=>g.kind==='验收待关联'));
  assert.ok(!JSON.stringify(filtered.packet).includes('S005'));
  item(stage,'支持导出').kind='目标';
  assert.equal(review(stage).stories.length,0);
});

test('do not substitute claims for incomplete goals, fuzzy criteria or suggested acceptance',()=>{
  assert.equal(review(fromMeeting('灯')).stories.length,0);
  const stage=fromMeeting('功能：支持离线记录。\n验收：体验好。');
  const result=review(stage);
  assert.equal(result.covered,0);
  assert.ok(result.issues.some(g=>g.kind==='验收不明确'));
  assert.ok(result.stories[0].suggestion.includes('断网'));
  stage.rows[0].notes.push({origin:'本机建议',kind:'验收建议',text:result.stories[0].suggestion});
  assert.equal(review(stage).covered,0);
  assert.equal(review(stage).stories[0].checks.length,1);
});

test('UTF-8 file input, limits and valid feature directories',()=>{
  const encode=s=>new TextEncoder().encode(s);
  assert.equal(readText(encode('\uFEFF顾问 🌱')),'顾问 🌱');
  assert.throws(()=>readText(new Uint8Array([0x82,0x98])),/UTF-8/);
  assert.throws(()=>fromMeeting('\u0000x'),/文本/);
  assert.throws(()=>fromMeeting('   \n[略] 不带走'),/原文/);
  assert.throws(()=>fromMeeting('a'.repeat(30001)),/3 万/);
  assert.throws(()=>fromMeeting('解释\n'.repeat(181)),/180/);
  assert.throws(()=>fromMeeting('a'.repeat(1501)),/1500/);
  for(const bad of ['','001-x/../y','004-$cmd','001-abc\\q','abc','001-home-','001-测试','002-a\ncmd','000-A']) assert.equal(validateFolder(bad),false);
  assert.ok(validateFolder('023-monthly-report'));
});

test('a native seed takes only the current product name and explicitly selected feedback text',()=>{
  const product={id:'A',name:'对账单',repository:'secretRepo',users:'hidden identities'};
  const signals=[{id:'one',productId:'A',text:'公开原文',userKey:'private author'},
    {id:'two',productId:'B',text:'其他产品'}, {id:'three',productId:'A',text:'未勾选'}];
  assert.deepEqual(projectSeed(product,signals,['one','two']),{title:'对账单',source:'公开原文'});
  assert.deepEqual(projectSeed(undefined,signals,['one']),{title:'',source:''});
});

test('review requests carry only selected input and a digest; external text stays unconfirmed',async()=>{
  const doc=review(sample());
  const {prompt,key}=await reviewPrompt(doc);
  assert.match(key,/^[a-f0-9]{64}$/);
  assert.ok(prompt.includes(doc.stories[0].row.quote));
  assert.doesNotMatch(prompt,/SENSITIVE|HIDDEN|门店对账/);
  const response={format:'brief-review/1',key,suggestions:[{
    id:'S003',quote:doc.stories[0].row.quote,kind:'验收建议',text:'给 300 个订单导出，核对订单号无遗漏。',
  }]};
  const check=value=>acceptResponse(value,doc,key);
  const accepted=check(JSON.stringify(response));
  assert.equal(accepted[0].origin,'外部建议');
  assert.equal(accepted[0].id,'S003');
  for(const change of [
    r=>r.key='1'.repeat(64),r=>r.suggestions[0].quote+='变造',r=>r.suggestions[0].id='S008',
    r=>r.suggestions[0].id='S004',r=>r.suggestions[0].kind='已批准',r=>r.approved=true,
    r=>r.suggestions.push(r.suggestions[0]),r=>r.suggestions[0].run='shell',
    r=>r.suggestions[0].text='x'.repeat(301),r=>r.format='brief-review/2',
  ]) {
    const forged=structuredClone(response);
    change(forged);
    assert.throws(()=>check(JSON.stringify(forged)));
  }
  for(const str of ['[]','{','null','x'.repeat(80000)]) assert.throws(()=>check(str));
  const next=sample();
  next.rows[0].selected=false;
  assert.notEqual((await reviewPrompt(review(next))).key,key);
});

test('an engineering bundle is reproducible, UTF-8 and linkable across independent files',()=>{
  const stage=sample();
  stage.folder='023-monthly-report';
  stage.files='src/monthly.ts\ntests/monthly.test.ts';
  stage.stack='TypeScript';
  stage.rollback='退回上一版本，核对已生成的月报。';
  const design=review(stage);
  const files=packageFiles(design);
  const bytes=archive(stage.folder,files);
  const actual=unzipSync(bytes);
  assert.equal(Object.keys(actual).length,7);
  for(const [name,content] of Object.entries(files)) {
    const path='specs/023-monthly-report/'+name;
    assert.ok(actual[path],path);
    assert.equal(new TextDecoder('utf-8',{fatal:true}).decode(actual[path]),content);
    assert.doesNotMatch(content,/SENSITIVE|HIDDEN|S008|已批准|执行成功|服务密钥/);
  }
  assert.match(files['spec.md'],/FR-001/);
  assert.match(files['spec.md'],/AC-001/);
  assert.match(files['spec.md'],/NEEDS CLARIFICATION/);
  assert.match(files['spec.md'],/S003/);
  assert.match(files['plan.md'],/src\/monthly\.ts/);
  assert.match(files['plan.md'],/退回上一版本/);
  assert.match(files['tasks.md'],/- \[ \] T\d{3} \[US1\]/);
  const ids=Array.from(files['tasks.md'].matchAll(/^- \[ \] T(\d+)/gm),m=>Number(m[1]));
  assert.ok(ids.length>=6);
  assert.deepEqual(ids,ids.map((_,i)=>i+1));
  assert.match(files['checklists/requirements.md'],/范围冲突/);
  assert.match(files['sources.md'],/第 4 行/);
  assert.match(files['review.html'],/default-src 'none'/);
  const loaded=readPacket(files['review.json']);
  assert.deepEqual(review(loaded).packet,design.packet);
  assert.equal(loaded.rows.length,7);
  assert.throws(()=>archive('../outside',files));
  assert.throws(()=>archive(stage.folder,{'../run': 'x'}));
});

test('untrusted prose cannot produce HTML, Markdown links, execution steps or file names',()=>{
  const data=fromMeeting('功能：<script>alert("x")</script> [payload](https://evil.invalid) #331 @owner\n验收：<img src=x onerror=alert(1)>。','<svg onload=alert(1)>');
  const files=packageFiles(review(data));
  assert.doesNotMatch(files['review.html'],/<script|<img|<svg|<iframe|<a\b/i);
  assert.match(files['review.html'],/&lt;script&gt;/);
  assert.doesNotMatch(files['spec.md'],/<script|<img|\[payload\]\(|@owner|https:\/\/evil/);
  const stored=JSON.parse(files['review.json']);
  assert.ok(stored.rows[0].quote.includes('<script>'));
  for(const change of [
    d=>d.folder='../outside', d=>d.rows[0].selected=false, d=>d.rows[0].quote='',
    d=>d.rows[0].kind='已批准',d=>d.rows[1].link='S999',d=>d.rows[1].id=d.rows[0].id,
    d=>d.rows[0].column=0,d=>d.command='bad',d=>d.rows[0].quote='x'.repeat(1501),
  ]) {
    const tampered=structuredClone(stored);
    change(tampered);
    assert.throws(()=>readPacket(JSON.stringify(tampered)));
  }
  assert.throws(()=>readPacket('not json'));
});

test('highlight only changed numbers with units and preserve a shared year, row count and speaker timestamp',()=>{
  const stage=fromMeeting('功能：导出月报。\n09:28 甲方：验收：2026 年导出 300 行月报在 3 秒内完成。\n09:31 乙方：验收：2026 年导出 300 行月报在 5 秒内完成。');
  const doc=review(stage);
  const conflict=doc.issues.find(g=>g.kind==='数值待核');
  assert.deepEqual(conflict.marks.map(m=>stage.rows.find(row=>row.id===m.id).quote.slice(m.start,m.end)),['3 秒','5 秒']);
  assert.ok(conflict.message.includes('3 秒')&&conflict.message.includes('5 秒'));
});

test('selected sources retain ordering and offsets, rejected items cannot return through carried fields',()=>{
  const data=sample();
  data.rows[2].notes.push({kind:'风险提示',origin:'外部建议',text:'检查边界'});
  const files=packageFiles(review(data));
  const again=packageFiles(review(readPacket(files['review.json'])));
  assert.deepEqual(Object.keys(files).filter(name=>files[name]!==again[name]),[]);
  for(const change of [d=>d.rows[0].id='S000',d=>d.rows.reverse(),d=>d.rows[3].column=1,d=>d.rows[2].line=1]) {
    const broken=JSON.parse(files['review.json']);
    change(broken);
    assert.throws(()=>readPacket(JSON.stringify(broken)));
  }
});

test('scope and threshold disagreements become clarification tasks, never engineering commitments',()=>{
  const files=packageFiles(review(sample()));
  const criteria=files['spec.md'].split('## Success Criteria')[1].split('## Clarifications')[0];
  assert.doesNotMatch(criteria,/3 秒|5 秒|SC-001/);
  assert.match(criteria,/NEEDS CLARIFICATION/);
  assert.doesNotMatch(files['tasks.md'],/实现 FR-/);
  assert.match(files['tasks.md'],/\[US1\].*Q003/);
  assert.match(files['tasks.md'],/\[US2\].*Q001/);
  assert.doesNotMatch(files['plan.md'],/逐条执行 AC-001/);
  const clear=sample();
  item(clear,'5 秒').selected=false;
  item(clear,'支持批量').selected=false;
  const resolved=packageFiles(review(clear));
  assert.match(resolved['tasks.md'],/实现 FR-001/);
  assert.match(resolved['spec.md'],/SC-001/);
  assert.doesNotMatch(resolved['spec.md'],/5 秒/);
});

test('two complete stories produce independent tasks without cross-linking unrelated measurements',()=>{
  const draft=fromMeeting('目标：对账提速。\n用户：门店会计。\n功能：导出月度对账单。\n验收：导出月度对账单应涵盖全部 3 条记录。\n功能：检索订单。\n验收：按已有订单号检索时只显示 1 条记录。');
  const report=review(draft);
  assert.deepEqual(report.issues,[]);
  assert.equal(report.covered,2);
  const files=packageFiles(report);
  assert.match(files['tasks.md'],/\[US1\].*实现 FR-001/);
  assert.match(files['tasks.md'],/\[US2\].*实现 FR-002/);
  assert.match(files['tasks.md'],/\[US1\].*AC-001/);
  assert.match(files['tasks.md'],/\[US2\].*AC-002/);
  assert.match(files['spec.md'],/SC-002/);
});

test('global threshold disagreements block affected work until resolved',()=>{
  const stage=fromMeeting('目标：优化库存清点。\n用户：仓库管理员。\n功能：导出清点单。\n验收：导出后数量等于所选条数。\n约束：单页最多 40 条。\n约束：单页最多 60 条。');
  const doc=review(stage);
  const blocked=packageFiles(doc);
  assert.doesNotMatch(blocked['tasks.md'],/实现 FR-/);
  assert.deepEqual(doc.stories[0].pending,[0]);
  item(stage,'60 条').selected=false;
  assert.match(packageFiles(review(stage))['tasks.md'],/实现 FR-001/);
});

test('handwritten title and advice must also be readable on reopening',()=>{
  const draft=sample();
  assert.equal(invalidSetup(draft),'');
  draft.title='月结\u2028账单';
  assert.match(invalidSetup(draft),/标题/);
  draft.title='月结账单';
  draft.rows[2].notes=[{origin:'人工补充',kind:'验收建议',text:'带入\u202e两行'}];
  assert.match(invalidSetup(draft),/S003/);
  draft.rows[2].notes[0].text='带入两行';
  assert.equal(invalidSetup(draft),'');
  assert.ok(readPacket(packageFiles(review(draft))['review.json']));
});
