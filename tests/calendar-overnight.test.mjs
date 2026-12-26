import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseCalendarNote} from '../lib/hub/calendar-intent.ts';
import {reviewCalendar,calendarEntry} from '../lib/hub/calendar-review.ts';
import {availableDays,meetingText,selectSuggestions} from '../lib/hub/calendar-openings.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';

const start='2026-12-31', next='2027-01-01';
const shift='今天 23:30–次日10:30 值班';
const first={first:next,now:start+'T21:15:00',duration:60,weekends:true,period:'am'};
const review=(raw,...options)=>reviewCalendar(parseCalendarNote(raw,start,start),...options);
const saved={date:start,title:'23:30–次日10:30 值班'};

test('date marker belongs to the range and is preserved across existing, pasted and hand-edited plans',()=>{
  for(const [raw,end] of [
    [shift,'10:30'],['今晚十一点半到次日一点 巡检','01:00'],['23:30 至 翌日 0:00 收工','00:00'],
    ['晚上十一点半～第二天上午十点一刻 交接','10:15'],['23:30-次日晚上八点 新展','20:00'],
    ['23:30–次日凌晨十二点 备份','00:00'],['23:30-次日12:00 晚班','12:00'],
  ]){
    const [r]=review(raw).rows;
    assert.equal(r.problem,undefined,raw);
    assert.deepEqual(r.slot,{start:'23:30',end,nextDay:true,title:raw.split(' ').at(-1)},raw);
    assert.equal(r.date,start);
    assert.equal(raw.slice(r.start,r.end),raw);
    const [edited]=review(raw,[],{},{[r.key]:r.edit}).rows;
    assert.equal(edited.title,'23:30–次日'+end+' '+r.slot.title);
    assert.deepEqual(calendarEntry(edited).slot,r.slot);
  }
  const [existing]=review('今晚十一点半到翌日上午十点半 值班',[saved]).rows;
  assert.equal(existing.duplicate,'existing');
  assert.equal(existing.checked,false);
  const same=review('09:00-10:00 交接；09:00-次日10:00 交接');
  assert.equal(same.chosen.length,2);
  assert.ok(same.chosen.every(x=>x.collision));
});

test('ambiguous late ranges need one explicit action and never convert old malformed titles silently',()=>{
  const raw='明天 23:30-00:30 巡检';
  const [r]=review(raw).rows;
  assert.ok(r.problem);
  assert.deepEqual(r.rollover,{date:next,start:'23:30',end:'00:30',nextDay:true,title:'巡检'});
  assert.equal(r.slot,undefined);
  assert.equal(calendarEntry(r).title,'23:30-00:30 巡检');
  assert.match(calendarFile([calendarEntry(r)],'d'),/DTSTART;VALUE=DATE:20270101/);
  const [fixed]=review(raw,[],{},{[r.key]:r.rollover}).rows;
  assert.equal(fixed.title,'23:30–次日00:30 巡检');
  assert.equal(fixed.problem,undefined);
  const [short]=review(raw,[],{},{[r.key]:{...r.rollover,end:''}}).rows;
  assert.deepEqual(short.slot,{start:'23:30',end:'',title:'巡检'});
  assert.equal(short.title,'23:30 巡检');
  for(const t of ['10:00–09:00 会商','21:50-22:00-次日01:00 录制','23:30–次日01:15-03:00 采访',
    '23:30–次日 交接','23:30–次日25:00 值班','23:30–次日01:00','23:30–翌日3:80 复核','23:00–00:30']){
    const [bad]=review(t).rows;
    assert.ok(bad.problem,t);
    assert.equal(bad.rollover,undefined,t);
  }
});

test('calendar minutes spanning midnight compare conflicts against both days, including other drafts',()=>{
  const raw=shift+'；明天 09:00-10:00 开会；明天 10:30–11:00 交接';
  const [night,morning,edge]=review(raw).rows;
  assert.match(night.collision,/开会/);
  assert.equal(night.suggested,undefined);
  assert.match(morning.collision,/值班/);
  assert.deepEqual(morning.suggested,{date:next,start:'11:00',end:'12:00',title:'开会'});
  assert.equal(edge.collision,undefined);
  const updated=review(raw,[],{[night.key]:false});
  assert.ok(updated.rows.every(item=>!item.collision));
  assert.ok(review('明天 00:00 倒数',[saved]).rows[0].collision);
  assert.equal(review('明天 10:30 接班',[saved]).rows[0].collision,undefined);
  assert.equal(review('后天 00:00 接班',[saved]).rows[0].collision,undefined);
  assert.deepEqual(review('明天 10:00-11:00 开会',[saved]).rows[0].suggested,
    {date:next,start:'10:30',end:'11:30',title:'开会'});
  assert.ok(review(shift,[{date:next,title:'08:00 早餐'}]).rows[0].collision);
  const [a,b]=review('从今天起连续两天 23:00–次日03:30 巡园').rows;
  assert.equal(a.collision,undefined);
  assert.equal(b.date,next);
  assert.equal(b.slot.nextDay,true);
});

test('first-day availability includes previous evening; only unknown duration days are uncertain',()=>{
  const days=availableDays([calendarEntry(saved)],first);
  assert.deepEqual(days[0].choices,[{date:next,start:'10:30',end:'11:30'}]);
  assert.equal(days[0].uncertain,false);
  const text=meetingText(selectSuggestions(days));
  assert.match(text,/2027年1月1日 周五 10:30–11:30/);
  assert.doesNotMatch(text,/值班|23:30|12月31日/);
  const [evening,morning]=availableDays([calendarEntry(saved)],{...first,first:start});
  assert.deepEqual(evening.busy,[{start:1410,end:1440}]);
  assert.equal(evening.uncertain,false);
  assert.deepEqual(morning.busy,[{start:0,end:630}]);
  const [free]=availableDays(review('今天 23:59–次日00:00 关灯').chosen,first);
  assert.deepEqual(free.busy,[]);
  assert.equal(free.choices[0].start,'09:00');
  assert.ok(availableDays([{date:next}],first)[0].uncertain);
  assert.ok(availableDays(review('明天 08:45 电话').chosen,first)[0].uncertain);
});

test('one UTC calendar event survives year change, local leap day and exact midnight',()=>{
  for(const [date,range,from,to] of [
    [start,'23:30-次日10:30','20261231T153000Z','20270101T023000Z'],
    ['2028-02-28','20:20-翌日09:01','20280228T122000Z','20280229T010100Z'],
    ['2028-02-29','23:30-第二天08:45','20280229T153000Z','20280301T004500Z'],
    ['2027-02-28','23:30–次日00:00','20270228T153000Z','20270228T160000Z'],
  ]){
    const file=calendarFile([calendarEntry({date,title:range+' 值班',note:'内部备注'})],'local');
    assert.equal(file.match(/^BEGIN:VEVENT$/gm).length,1);
    assert.ok(file.includes('DTSTART:'+from+'\r\nDTEND:'+to+'\r\nSUMMARY:值班\r\n'),file);
    assert.doesNotMatch(file,/内部备注|次日|第二天|翌日/);
  }
});

test('a clock starting today can end tomorrow morning; extra date mentions still need review',()=>{
  for (const [raw,end] of [['今晚十一点半到明早八点交接','08:00'],
    ['今天 23:30 至明天 10:30 交接','10:30'],['今天23点半到明天凌晨一点交接','01:00'],
    ['2026-12-31 23:30～明早8:15交接','08:15']]) {
    const [r]=review(raw).rows;
    assert.deepEqual(r.slot,{start:'23:30',end,nextDay:true,title:'交接'},raw);
    assert.equal(raw.slice(r.start,r.end),raw);
    assert.doesNotMatch(r.title,/明天|明早/);
    assert.deepEqual(calendarEntry(r).slot,r.slot);
  }
  for(const raw of ['今天或明天开会','明天23:30到明天上午九点开会','今天安排到明天八点交接',
    '今天23:30到明天或后天交接','今天23:30到明早八点后天交接','今天到明天值班']){
    assert.ok(review(raw).rows[0]?.problem,raw);
  }
});
