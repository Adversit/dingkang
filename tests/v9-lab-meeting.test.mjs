import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calendar, calendarError, compare, dateAfterToday, hours, report,
} from '../public/apps/agent-architecture-journey/schedule.js';

const input = {title:'碰头会', date:'2028-02-29', preference:15, busy:new Set([9,15])};
const rows = compare(input);
const now = new Date(2027,11,31,23,59);

test('四种能力组合分开查询日程和读取偏好，同距优先较晚',()=>{
  assert.deepEqual(rows.map(r=>[r.hour,r.verdict]),[
    [9,'撞期'],[10,'空闲'],[15,'撞期'],[16,'空闲'],
  ]);
  assert.deepEqual(compare({...input,preference:14}).map(r=>r.hour),[9,10,14,14]);
  assert.deepEqual(compare({...input,busy:new Set()}).map(r=>r.verdict),['碰巧空闲','空闲','碰巧空闲','空闲']);
});

test('所有忙闲组合中，工具查询从不选忙时段，未查保持原候选',()=>{
  for (let mask=0; mask<256; mask++) {
    const busy = new Set(hours.filter((_,i)=>mask & (1<<i)));
    const available = hours.filter(hour=>!busy.has(hour));
    for (const preference of hours) {
      const sorted = [...available].sort((a,b)=>Math.abs(a-preference)-Math.abs(b-preference) || b-a);
      assert.deepEqual(compare({busy,preference}).map(r=>r.hour),[9,available[0],preference,sorted[0]]);
    }
  }
});

test('未查、全忙、空标题或无效日期禁止生成事件',()=>{
  assert.equal(dateAfterToday(now),'2028-01-01');
  assert.equal(calendarError(input,rows[3],now),'');
  assert.throws(()=>calendar(input,rows[0],now),/工具/);
  const full = compare({...input,busy:new Set(hours)});
  assert.throws(()=>calendar(input,full[3],now),/空档/);
  assert.throws(()=>calendar({...input,title:'   '},rows[3],now),/主题/);
  for (const date of ['','2027-12-31','2028-02-30','2028-13-01']) {
    assert.throws(()=>calendar({...input,date},rows[3],now),/日期/);
  }
});

test('本地日历草稿含半小时事件，中文与表情按字节折行，不能注入邀请',()=>{
  const title = '复盘🌱'.repeat(12)+';,\\\r\nATTENDEE:test';
  const file = calendar({...input,title},rows[3],now);
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.match(file,/DTSTART:20280229T160000\r\nDTEND:20280229T163000/);
  assert.ok(file.replaceAll('\r\n ','').includes('SUMMARY:'+'复盘🌱'.repeat(12)+'\\;\\,\\\\\\nATTENDEE:test'));
  assert.doesNotMatch(file,/\r\nATTENDEE/);
  assert.ok(file.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
});

test('记录带有四组可复核结果、选择与边界，排除无关笔记',()=>{
  const text = report({...input,notes:'PRIVATE'},rows,2);
  assert.match(text,/当前选择为「只开记忆」/);
  assert.match(text,/工具和记忆　16:00　空闲/);
  assert.match(text,/都不开　09:00　撞期/);
  assert.match(text,/未发送邀请/);
  assert.doesNotMatch(text,/PRIVATE/);
});
