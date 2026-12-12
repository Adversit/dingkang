import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCalendarIntent } from '../lib/hub/calendar-intent.ts';

const parse = (s, day='2026-12-12') => parseCalendarIntent(s,day);
test('relative days use the supplied local calendar day and retain time and names', () => {
  assert.deepEqual(parse('明天下午三点和小陈开会'), {date:'2026-12-13', title:'下午三点和小陈开会'});
  assert.deepEqual(parse('帮我安排后天 14:30 沟通', '2026-12-31'), {date:'2027-01-02', title:'14:30 沟通'});
  assert.deepEqual(parse('今天，交付', '2028-02-29'), {date:'2028-02-29',title:'交付'});
});
test('weeks use a Monday start, implicit weekdays mean the next occurrence', () => {
  assert.equal(parse('本周一 例会').date,'2026-12-07');
  assert.equal(parse('下周五晚读书').date,'2026-12-18');
  assert.equal(parse('周一 例会').date,'2026-12-14');
  assert.equal(parse('星期天 跑步','2026-12-13').date,'2026-12-13');
  assert.equal(parse('下周一 复盘','2026-12-13').date,'2026-12-14');
});
test('concrete dates stay exact, month/day chooses next occurrence', () => {
  assert.equal(parse('2028年2月29日 会议').date,'2028-02-29');
  assert.equal(parse('2027-2-3 会议').date,'2027-02-03');
  assert.equal(parse('1月2号假期').date,'2027-01-02');
  assert.equal(parse('12月12日取快递').date,'2026-12-12');
});
test('ambiguous or incomplete dates must not fall through to quick save', () => {
  for (const s of ['2026-02-29 会议','2月30日 例会','明天或后天开会','下周开会','明天', '周末见面', '明天下午三点', '明天和后天跑步','明天25:00去机场','周日到周一休假']) {
    assert.ok(parse(s)?.problem,s);
  }
});
test('manual input, empty strings and ordinary numbers are not reinterpreted', () => {
  for (const s of ['', '  ', '读书', '整理明天会议材料', '2026 项目总结', '第3周复盘']) assert.equal(parse(s),null,s);
});
