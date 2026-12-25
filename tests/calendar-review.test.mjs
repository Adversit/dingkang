import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseCalendarNote} from '../lib/hub/calendar-intent.ts';
import {reviewCalendar,calendarEntry} from '../lib/hub/calendar-review.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';

const today='2026-12-31';
const date='2027-01-01';
const parse=raw=>parseCalendarNote(raw,today,today);
const review=(raw,...rest)=>reviewCalendar(parse(raw),...rest);
const meeting='【会议通知】明天（周五）议程：\n1、09:00–10:00 评审\n小林：09:40–10:10 拍摄\n地点：南门\n后天下午三点半 交稿';

test('pasted agenda inherits the date, removes markers and speaker labels, keeps source spans and excludes context',()=>{
  const plan=review(meeting);
  assert.deepEqual(plan.rows.map(row=>row.date),[date,date,date,'2027-01-02']);
  assert.deepEqual(plan.rows.map(row=>row.title),['09:00–10:00 评审','09:40–10:10 拍摄','地点：南门','下午三点半 交稿']);
  const photo=plan.rows[1];
  assert.equal(meeting.slice(photo.start,photo.end),'小林：09:40–10:10 拍摄');
  assert.deepEqual(plan.rows.map(row=>row.checked),[true,true,false,true]);
  assert.equal(plan.chosen[2].slot.start,'15:30');
  assert.ok(photo.collision);
  assert.deepEqual(photo.suggested,{date,start:'10:00',end:'10:30',title:'拍摄'});
});

test('a row can move without changing its original clause, adjacent ranges and unselected rows are not conflicts',()=>{
  const photo=review(meeting).rows[1];
  const adjusted=review(meeting,[],{}, {[photo.key]:photo.suggested});
  assert.equal(adjusted.rows[1].title,'10:00–10:30 拍摄');
  assert.equal(adjusted.rows.filter(row=>row.collision).length,0);
  const skipped=review(meeting,[],{[photo.key]:false});
  assert.equal(skipped.rows.filter(row=>row.collision).length,0);
  assert.ok(!skipped.chosen.includes(skipped.rows[2]));
  const series='从明天开始连续三天 10:00–11:00 校稿';
  const middle=review(series).rows[1];
  const changed=review(series,[],{}, {[middle.key]:{...middle.edit,title:'复核',date:'2027-01-10'}});
  assert.deepEqual(changed.rows.map(row=>row.date),[date,'2027-01-10','2027-01-03']);
  assert.deepEqual(changed.rows.map(row=>row.title),['10:00–11:00 校稿','10:00–11:00 复核','10:00–11:00 校稿']);
});

test('conflicts use current selection and existing plans, find first full gap, never move past midnight',()=>{
  const existing=['09:00–10:00 评审','10:05–10:30 讲解','10:20–11:00 面试','11:30 交接','全天'].map(title=>({title,date}));
  const photo=review('明天 09:45–10:15 拍摄',existing).rows[0];
  assert.match(photo.collision,/评审/);
  assert.deepEqual(photo.suggested,{date,title:'拍摄',start:'11:00',end:'11:30'});
  const atLimit=review('明天 23:00-23:40 整理',[{date,title:'23:20–23:50 试音'}]).rows[0];
  assert.ok(atLimit.collision);
  assert.equal(atLimit.suggested,undefined);
  assert.ok(review('明天 9:20 交接',existing).rows[0].collision);
  assert.ok(!review('明天 10:00 交接',existing).rows[0].collision);
  const hidden=review('明天 23:00-23:40 整理',[{date,title:'23:10 试音'}]).rows[0];
  assert.ok(hidden.collision);
  assert.equal(hidden.suggested,undefined);
});

test('equivalent clocks and titles produce one selected item, including saved and edited duplicates',()=>{
  const note='明天下午三点到四点 开会；15:00－16:00 开会；16:00–17:00 校对';
  const rows=review(note).rows;
  assert.deepEqual(rows.map(r=>[r.checked,r.duplicate]),[[true,undefined],[false,'draft'],[true,undefined]]);
  const same=review(note,[],{}, {[rows[2].key]:rows[0].edit});
  assert.equal(same.chosen.length,1);
  const existing=[{date,title:'15:00–16:00 开会'}];
  assert.equal(review(note,existing).chosen.length,1);
  assert.equal(review(note,existing,{[rows[0].key]:true}).chosen.length,2);
  assert.ok(review('9:00 取样').assisted);
  assert.ok(!review('普通计划').assisted);
});

test('adjacent meeting fields in either order form one timed plan and expose the raw source for checking',()=>{
  const subject='会议主题：季度排期';
  const when='会议时间：2027年1月1日（周五）上午9:30–14:00';
  for (const pair of [[subject,when],[when,subject]]) {
    const source='【会议通知】\n'+pair.join('\r\n')+'\n会议号：123456\n密码：仅供参会人';
    const preview=review(source);
    assert.equal(preview.chosen.length,1);
    const [event]=preview.chosen;
    assert.equal(event.date,date);
    assert.deepEqual(event.slot,{start:'09:30',end:'14:00',title:'季度排期'});
    assert.equal(source.slice(event.start,event.end),pair.join('\r\n'));
    assert.doesNotMatch(calendarFile(preview.chosen.map(calendarEntry),'s'),/密码|参会人|123456/);
  }
  assert.ok(review('主题：项目会议\n时间：待定').rows[0].problem);
  assert.equal(review('明天：09:00 签到').rows[0].date,date);
  const duplicate='明天开会；明天开会';
  const first=review(duplicate).rows[0];
  assert.equal(review(duplicate,[],{[first.key]:false}).chosen.length,0);
});

test('invalid clocks, mismatched weekdays and unsupported ranges need explicit correction',()=>{
  for (const source of ['明天 15:00-14:59 复核','明天 下午三点到三点 复核','周四 09:00-10:69 复核',
    '明天 23:30至00:20 复核','明天 09:00–10:00','明天（周一） 09:00 复核','明天 下午25点 复核',
    '明天 上午十五点 复核','明天 14:55–25:00 复核','明天 08:30–09:00–10:00 签到']) {
    const parsed=review(source);
    assert.ok(parsed.rows[0]?.problem,source);
  }
  const bad='明天或后天送审';
  const key=review(bad).rows[0].key;
  const fixed=review(bad,[],{},{[key]:{date,start:'13:00',end:'',title:'送审'}}).rows[0];
  assert.equal(fixed.problem,undefined);
  assert.equal(fixed.title,'13:00 送审');
  assert.equal(fixed.date,date);
});

test('split Chinese sentence boundaries and exclude common meeting credentials from the default selection',()=>{
  const pasted='【紧急通知】明天 9:00 到 11:00 开会。后天下午2点 市场调研\n入会密码：123456\n会议 ID：888\n链接：https://example.invalid/';
  const preview=review(pasted);
  assert.deepEqual(preview.chosen.map(row=>[row.date,row.slot?.title]),[[date,'开会'],['2027-01-02','市场调研']]);
  const file=calendarFile(preview.chosen.map(calendarEntry),'s',new Date('2027-01-01T00:00:00Z'));
  assert.doesNotMatch(file,/密码|123456|888|https/);
  assert.equal(review('明天 09:00 例会，入会口令：样本').chosen.length,0);
  assert.ok(!review('记录收款。紧接着开票').assisted);
});

test('timed calendar files include Beijing UTC instants, ranges and dates with no guessed duration or private material',()=>{
  const items=review('明天 00:10-01:00 评审；下午三点半 访谈；后天跑步').chosen;
  const output=calendarFile(items.map(calendarEntry),'s');
  assert.match(output,/DTSTART:20261231T161000Z\r\nDTEND:20261231T170000Z\r\nSUMMARY:评审/);
  assert.match(output,/DTSTART:20270101T073000Z\r\nSUMMARY:访谈/);
  assert.match(output,/DTSTART;VALUE=DATE:20270102\r\nSUMMARY:跑步/);
  assert.doesNotMatch(output,/VALARM|09:00|ATTENDEE/);
  const legacy=calendarEntry({date,title:'23:59-00:30 原始说明',note:'不导出',id:'private-id'});
  const original=calendarFile([legacy],'s');
  assert.match(original,/DTSTART;VALUE=DATE:20270101/);
  assert.doesNotMatch(original,/不导出|private-id/);
});
