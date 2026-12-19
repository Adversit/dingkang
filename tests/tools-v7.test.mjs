import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {renderHandout} from '../public/apps/agent-architecture-journey/handout.js';
import {renderReport} from '../components/tool-report.ts';
import {parseBrief,planTasks,requirementDraft} from '../modules/evopm-workbench/lib/brief.ts';
import {clipEvent, digestInfo, pressMarkdown, readClips} from '../modules/zhiliu-radar/lib/press.ts';
import {sourceLine, citeEvidence, locationOf, doiLinks} from '../modules/zhizheng-research/lib/citation.ts';
import {MODULES} from '../public/apps/agent-architecture-journey/lessons.js';
import {cases, traceSteps, exportTrace} from '../public/apps/agent-architecture-journey/trace-model.js';

test('brief handles empty headings and short notes without inventing requirements',()=>{
  assert.deepEqual(parseBrief('  \r\n 验收：'),{sections:[],count:0,markdown:''});
  const one = parseBrief('灯');
  assert.equal(one.count,1);
  assert.match(one.markdown,/## 目标\n\n- 灯/);
  assert.doesNotMatch(one.markdown,/验收|功能/);
});

test('brief groups Chinese and ASCII labels with source line numbers for reclassification',()=>{
  const data = parseBrief('离线便签\n\n- 用户: 通勤者\n支持本地保存\n验收标准：断网可打开\n必须保留换行\n暂不做：同步');
  assert.deepEqual(data.sections.map(s=>s.group),['目标','用户','功能','验收','暂不做']);
  assert.deepEqual(data.sections[3].rows.map(r=>r.index),[4,5]);
  assert.match(data.markdown,/- \[ \] 断网可打开\n- \[ \] 必须保留换行/);
  assert.equal(data.count,6);
});

test('press extracts HTTP sources, removes exact duplicates and accepts URL-only rows',()=>{
  const rows = readClips('甲 https://example.org/a\n甲 https://example.org/a\nhttps://example.org/b\n乙\njavascript:alert(1)\nhttps://');
  assert.equal(rows.length,5);
  assert.equal(rows[1].title,'example.org');
  assert.deepEqual(rows.map(r=>r.sources),[['https://example.org/a'],['https://example.org/b'],[],[],[]]);
  assert.equal(pressMarkdown('草稿',[]),'');
  const exported = pressMarkdown('本周', [rows[2],rows[0]]);
  assert.match(exported,/# 本周\n\n## 1. 乙\n\n## 2. 甲\n\n来源 https:\/\/example.org\/a/);
  assert.doesNotMatch(exported,/\/b/);
});

test('press uses the selected native headline, summary and independent URLs only',()=>{
  const event = {id:'a',displayTitle:'甲',summary:'摘要',reason:'private',items:[
    {canonical_url:'https://a.example'},{canonical_url:'https://a.example'},{canonical_url:'https://b.example'}]};
  const text = pressMarkdown('', [clipEvent(event)]);
  assert.match(text,/摘要/);
  assert.equal(text.match(/来源 /g).length,2);
  assert.doesNotMatch(text,/private/);
});

test('citation separates notes from quotes and only names a PDF page for matching files',()=>{
  const paper = {authors:'作者',year:'2026',title:'示例资料',fileId:'f'};
  const original = {section:'摘要',fileId:'f',fileHash:'first',page:2,quote:'第一行\n第二行',note:'批注内容'};
  const text = citeEvidence(original,paper,[{id:'f',hash:'first'}],true);
  assert.match(text,/手动摘录/);
  assert.match(text,/> 第一行\n> 第二行\n\n作者 · 2026 · 《示例资料》 · PDF 第 2 页\n\n批注　批注内容/);
  assert.match(sourceLine(original,paper,[]),/待核对/);
  assert.doesNotMatch(sourceLine(original,paper,[{id:'f',hash:'new'}]),/第 2 页/);
  assert.doesNotMatch(citeEvidence({...original,fileId:''},paper,[],false),/PDF|示例工作区/);
});

test('a simulated fault changes the edited step and the result without mutating the normal run',()=>{
  for (const scenario of Object.keys(cases)) {
    const normal = traceSteps(scenario,false);
    const failed = traceSteps(scenario,true);
    assert.equal(normal.length,5);
    assert.deepEqual(normal.slice(0,3), failed.slice(0,3));
    assert.notDeepEqual(normal[3].payload,failed[3].payload);
    assert.notDeepEqual(normal[4].payload,failed[4].payload);
    assert.deepEqual(traceSteps(scenario,false),normal);
    for(const step of failed) assert.ok(MODULES[Number(step.stage.slice(0,2))-1]);
  }
  assert.equal(traceSteps('research',true).at(-1).payload.exported_artifact,null);
});

test('architecture export includes notes from other modules and clearly marks simulated results',()=>{
  const text = exportTrace({scenario:'bugfix',traceIndex:4,notes:{'spec-context':'甲笔记','memory-rag':'乙笔记'}},MODULES,true);
  assert.match(text,/模拟数据/);
  assert.match(text,/FIX_REQUIRED/);
  assert.doesNotMatch(text,/VERIFIED_COMPLETE/);
  assert.match(text,/甲笔记[\s\S]*乙笔记/);
});

const canvas = await readFile(new URL('../public/apps/novel-studio/canvas.js',import.meta.url),'utf8');
async function openCanvas(access) {
  const handlers = {}, requests = [], downloads = [], values = new Map();
  const root = {innerHTML:'', querySelector:()=>null, addEventListener:(k,f)=>{handlers[k]=f;}};
  const document = {
    querySelector:q=>q==='#root'?root:null,
    createElement:()=>({setAttribute(){},click(){downloads.push(this.download);}}),
    body:{appendChild(){}},
  };
  const window = {addEventListener(){}};
  async function fetch(url) {
    requests.push(url);
    if(url==='/api/hub/session') {
      if(access==='offline') return Response.json({error:'unavailable'},{status:503});
      return Response.json(access==='guest'?{authenticated:false,userId:null}:{authenticated:true,userId:'reader'});
    }
    if(url.endsWith('/canon')) return Response.json({error:'restricted'},{status:403});
    throw Error('Unexpected route '+url);
  }
  const sessionStorage = {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  vm.runInNewContext(canvas,{window,document,sessionStorage,fetch,confirm:()=>false,URL,Blob,setTimeout:()=>0});
  await new Promise(setImmediate);
  return {root, requests, downloads, values, window,
    input:(id,value)=>handlers.input({target:{id,value}}),
    click:action=>handlers.click({target:{closest:()=>({dataset:{nvAct:action}})}})};
}

for(const access of ['guest','member']) test('novel '+access+' keeps drafts off the server and protects edited text',async()=>{
  const h = await openCanvas(access);
  assert.match(h.root.innerHTML,/章节正文/);
  if (access==='member') assert.match(h.root.innerHTML,/云端作品仅对站主开放/);
  h.input('nv-draft-title','纸船');
  h.input('nv-draft-body','春雨\n第二行');
  assert.equal(await h.window.HubBeforeLeave(),false);
  await h.click('download-md');
  assert.equal(await h.window.HubBeforeLeave(),true);
  h.input('nv-draft-body','春雨\n修改后');
  assert.equal(await h.window.HubBeforeLeave(),false);
  assert.deepEqual(h.downloads,['纸船.md']);
  assert.equal(h.values.size,0);
  assert.deepEqual(h.requests,access==='guest'?['/api/hub/session']:['/api/hub/session','/api/m/novel-studio/canon']);
});

test('novel 503 keeps retry without presenting an empty personal workspace', async()=>{
  const h = await openCanvas('offline');
  assert.match(h.root.innerHTML,/重新加载/);
  assert.doesNotMatch(h.root.innerHTML,/nv-draft-body/);
});

test('brief exports selected lines only and uses real feedback for a new requirement',()=>{
  const draft=parseBrief('甲\n[略] 用户：仅供本地\n验收：手机预览','移动预览');
  assert.equal(draft.count,2);
  assert.match(draft.markdown,/^# 移动预览/);
  assert.doesNotMatch(draft.markdown,/仅供本地/);
  const result=requirementDraft({id:'book',users:'编辑',goal:'离线写作'},
    {title:'随手记',signalIds:['a','b']},
    [{id:'a',productId:'book',text:'地铁里记录灵感\n验收：重新打开保留原文'},
      {id:'b',productId:'other',text:'另一份项目'}]);
  assert.equal(result.acceptance,'重新打开保留原文');
  assert.match(result.story,/编辑[\s\S]*离线写作[\s\S]*地铁/);
  assert.doesNotMatch(result.story,/另一份项目/);
  assert.deepEqual(planTasks({scope:'甲；乙;丙\n丁\n戊',acceptance:'验收一；验收二'}).map(x=>x.text),
    ['甲','乙','丙','丁','戊','验收一','验收二']);
});

test('report treats user values as text and limits links to credential-free web links',()=>{
  const unsafe='<img src=x onerror=alert(1)>';
  const source=renderReport({design:'brief',title:'</title>'+unsafe,label:unsafe,
    context:'<script>alert(1)</script>',facts:['甲'],
    rows:[{heading:'材料',body:unsafe,note:'<b>注</b>',links:['javascript:alert(1)','https://viewer:secret@example.org',
      'https://example.org/?a=1&b=2','data:text/html,foo']}]});
  assert.doesNotMatch(source,/<script|<img|javascript:|data:text|secret/);
  assert.match(source,/&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(source,/href="https:\/\/example.org\/\?a=1&amp;b=2"/);
  assert.equal((source.match(/<a href=/g)||[]).length,1);
  assert.match(source,/default-src 'none'/);
  assert.match(source,/@media print/);
});

test('clip sources never pass login information or non-web URLs through export',()=>{
  const [clip]=readClips('标题 https://user:pw@example.org/path');
  assert.doesNotMatch(clip.title,/user|pw/);
  const event=clipEvent({id:'a',displayTitle:'甲',summary:'概览',items:[
    {canonical_url:'javascript:alert(1)'},{canonical_url:'https://user:pw@example.org/path'},
    {canonical_url:'https://example.org/path'}]});
  assert.deepEqual(event.sources,['https://example.org/path']);
  assert.match(pressMarkdown('',[event],true),/示例素材/);
});

test('an outdated or out-of-bounds PDF cannot supply a valid reading target',()=>{
  const e={fileId:'x',page:2,fileHash:'v',section:'原文'};
  const files=[{id:'x',hash:'v',pages:2}];
  assert.equal(locationOf(e,{fileId:'x'},files).readable,true);
  assert.equal(locationOf(e,{fileId:'new'},files).readable,false);
  assert.equal(locationOf({...e,page:3},{fileId:'x'},files).readable,false);
  assert.equal(locationOf({...e,fileHash:''},{fileId:'x'},files).readable,false);
  assert.deepEqual(doiLinks({doi:'10.1234/a b'}),[]);
  assert.deepEqual(doiLinks({doi:'10.1234/path/test'}),['https://doi.org/10.1234/path/test']);
});

test('both original reading references match the checked-in files and selected passages',async()=>{
  const data=JSON.parse(await readFile(new URL('../modules/zhizheng-research/lib/reading-notes.json',import.meta.url),'utf8'));
  assert.equal(data.length,2);
  for (const entry of data) {
    const bytes=await readFile(new URL('../public/assets/zhizheng-research/'+entry.file,import.meta.url));
    assert.equal(bytes.length,entry.size);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.hash);
    assert.ok(entry.quote.includes(entry.selector));
    assert.match(entry.file,/^notes-[a-z]+-v1\.pdf$/);
    assert.doesNotMatch(JSON.stringify(entry),/夹具|测试资料/);
  }
});

test('teaching handouts show both simulated branches and keep notes out until opted in',()=>{
  for(const [scenario,item] of Object.entries(cases)) {
    const sheet=renderHandout(scenario,MODULES);
    assert.match(sheet,/正常路径[\s\S]*故障路径/);
    assert.doesNotMatch(sheet,/我的笔记/);
    assert.ok(sheet.includes(item.exercise.choices[item.exercise.answer]));
    assert.ok(sheet.includes(item.exercise.why));
    const marked=renderHandout(scenario,MODULES,{[MODULES[0].id]:'<script>本地笔记</script>'});
    assert.match(marked,/&lt;script&gt;本地笔记/);
    assert.doesNotMatch(marked,/<script>/);
  }
});

test('radar digest uses its stored date and source IDs, and clips accept a pasted Markdown link',()=>{
  const digest=digestInfo({id:'a',date:'2026-12-19',event_ids:'["a","b"]',content:'# 编辑部周报\n\n本期内容'});
  assert.equal(digest.title,'编辑部周报');
  assert.equal(digest.count,2);
  assert.equal(digestInfo({...digest,event_ids:'?'}).count,null);
  const [clip]=readClips('- [阅读](https://example.org/path)｜新资料');
  assert.equal(clip.title,'阅读');
  assert.equal(clip.summary,'新资料');
  assert.deepEqual(clip.sources,['https://example.org/path']);
  assert.match(pressMarkdown('',[clip]),/阅读\n\n新资料\n\n来源/);
});
