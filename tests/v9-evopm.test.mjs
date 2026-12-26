import assert from 'node:assert/strict';
import test from 'node:test';
import {examples, feedbackView} from '../modules/evopm-workbench/lib/workbench.ts';
import {fromMeeting, review, readPacket} from '../modules/evopm-workbench/lib/meeting.ts';
import {parseBrief} from '../modules/evopm-workbench/lib/brief.ts';
import {packageFiles, reviewSheet} from '../modules/evopm-workbench/lib/engineering-package.ts';

test('the examples have real, linked checks in both the editable brief and the reopened package',()=>{
  for(const example of examples){
    const brief=parseBrief(example.source);
    const doc=review(fromMeeting(example.source,example.name));
    assert.equal(brief.count,doc.rows.length);
    assert.equal(doc.stories.length,2);
    assert.ok(doc.stories.every(s=>s.checks.length===1&&!s.pending.length));
    assert.deepEqual(doc.stories.map(s=>s.checks[0].row.line),[4,6]);
    assert.deepEqual(review(readPacket(packageFiles(doc)['review.json'])).packet,doc.packet);
  }
});

test('review sheet is the same standalone and in the ZIP and keeps unselected data out of editable fields',()=>{
  const draft=fromMeeting(examples[0].source+'\n约束：private item','<img src=x onerror=alert(1)>');
  draft.rows.at(-1).selected=false;
  const doc=review(draft);
  const sheet=reviewSheet(doc);
  assert.equal(packageFiles(doc)['review.html'],sheet);
  assert.doesNotMatch(sheet,/private item|<script|<form|<img|<iframe|<a\b/i);
  assert.match(sheet,/&lt;img/);
  assert.equal(sheet.match(/type="checkbox"/g).length,2);
  assert.equal(sheet.match(/contenteditable="plaintext-only"/g).length,2);
  assert.doesNotMatch(sheet,/ checked|已批准|已部署/);
});

test('conflicting thresholds keep the two original readings but ask for clarification before execution',()=>{
  const doc=review(fromMeeting('目标：控制耗时\n用户：经理\n功能：导出流水\n验收：导出流水耗时 2 秒\n验收：导出流水耗时 3 秒'));
  const sheet=reviewSheet(doc);
  assert.equal(doc.covered,1);
  assert.match(sheet,/暂缓安排实现/);
  assert.match(sheet,/Q001/);
  assert.match(sheet,/2 秒/);
  assert.match(sheet,/3 秒/);
  assert.doesNotMatch(sheet,/type="checkbox"/);
  assert.equal(sheet.match(/contenteditable="plaintext-only"/g).length,1);
});

test('inbox groups exclude archived assignments, filtered results do not clear selected evidence',()=>{
  const signals=[
    {id:'f1',text:'离线保存',source:'访谈',userKey:'QA'},
    {id:'f2',text:'导出月报',source:'邮件',userKey:'BK'},
    {id:'f3',text:'自动同步',source:'邮件',userKey:'CM'},
  ];
  const groups=[{status:'linked',signalIds:['f1']},{status:'discarded',signalIds:['f2']}];
  const selected=['f1','f2','other-project'];
  const unseen=feedbackView(signals,groups,selected,'open','  bk ');
  assert.deepEqual(unseen.visible,[signals[1]]);
  assert.equal(unseen.open,2);
  assert.deepEqual(unseen.chosen,signals.slice(0,2));
  assert.deepEqual(feedbackView(signals,groups,selected,'chosen','邮件').visible,[signals[1]]);
  assert.deepEqual(feedbackView(signals,groups,selected,'all','不存在').visible,[]);
  assert.deepEqual(feedbackView(signals,groups,selected,'all','').visible,signals);
});
