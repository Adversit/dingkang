import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCalendarNote, parseCalendarIntent} from '../lib/hub/calendar-intent.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';

const preview = (source, existing = [], selected = '2027-01-03') =>
  parseCalendarNote(source, '2026-12-31', selected, existing);
const dates = plan => plan.rows.map(row => [row.date,row.title]);

test('split a spoken list at day and time cues, keeping the time with the task and rolling over years', () => {
  const text = '明天上午开会，下午写周报；后天跑步';
  const plan = preview(text);
  assert.ok(plan.assisted);
  assert.deepEqual(dates(plan),[
    ['2027-01-01','上午开会'], ['2027-01-01','下午写周报'], ['2027-01-02','跑步'],
  ]);
  assert.deepEqual(plan.rows.map(r=>text.slice(r.start,r.end)),['明天上午开会','下午写周报','后天跑步']);
  assert.deepEqual(dates(preview('今晚修图，明早8点交样，明晚吃饭')),[
    ['2026-12-31','晚上修图'],['2027-01-01','早上8点交样'],['2027-01-01','晚上吃饭'],
  ]);
});

test('preserve plain clauses, numbered lines and selected dates without splitting ordinary commas', () => {
  const plain=preview('整理明天会议材料，附预算、进度');
  assert.equal(plain.assisted,false);
  assert.deepEqual(dates(plain),[['2027-01-03','整理明天会议材料，附预算、进度']]);
  const note=preview(' 1. 发原型\r\n 2. 下周一 10:30 访谈，带好清单\n- 写纪要');
  assert.deepEqual(dates(note),[
    ['2027-01-03','发原型'],['2027-01-04','10:30 访谈，带好清单'],['2027-01-04','写纪要'],
  ]);
  assert.equal(preview('  ').rows.length,0);
});

test('only explicit, bounded daily repeats expand to individual dates', () => {
  const plan = preview('从明天起连续三天晨跑');
  assert.deepEqual(dates(plan),[
    ['2027-01-01','晨跑'],['2027-01-02','晨跑'],['2027-01-03','晨跑'],
  ]);
  assert.equal(new Set(plan.rows.map(r=>r.key)).size,3);
  assert.deepEqual(dates(preview('2028年2月28日开始连续2天拍花')),[
    ['2028-02-28','拍花'],['2028-02-29','拍花'],
  ]);
  for (const text of ['明天连续0天晨跑','今天起连续13天散步','后天开始连续四天','从明天开始连续十七天读书']) {
    const plan=preview(text);
    assert.ok(plan.problem||plan.rows.some(r=>r.problem),text);
  }
});

test('ambiguous dates and invalid times stay visible for correction, without guessing the following day', () => {
  for (const text of ['2月30日出差','明天或后天汇报','周五到周日值班','下个月发稿','今天下午','明年1月2日复盘','周四25点回家','明天 12:76 读书']) {
    const plan=preview(text);
    assert.ok(plan.assisted && plan.rows[0]?.problem,text);
  }
  const plan=preview('明天交稿；2月30日签约；下午开会；后天整理资料');
  assert.deepEqual(plan.rows.map(r=>!!r.problem),[false,true,true,false]);
  assert.equal(plan.rows[2].date,'');
  assert.deepEqual(parseCalendarIntent('明天下午3点讨论方案','2026-12-31'),{date:'2027-01-01',title:'下午3点讨论方案'});
});

test('duplicate hints match both existing and newly chosen items by date and title', () => {
  const plans=[{date:'2027-01-01',title:'讨论  项目',note:'私人备注'}];
  const plan=preview('明天讨论 项目；明天看展；看展；后天看展',plans);
  assert.deepEqual(plan.rows.map(r=>r.duplicate),['existing',undefined,'draft',undefined]);
  assert.equal(new Set(plan.rows.map(r=>r.key)).size,4);
  assert.equal(preview('明天讨论 项目',plans).assisted,true);
  assert.equal(preview('讨论 项目',plans,'2027-01-01').assisted,true);
});

test('long and over-capacity input stays blocked instead of truncating items', () => {
  assert.ok(preview('明天'+'写'.repeat(121)).rows[0].problem);
  assert.ok(preview('写'.repeat(121)).rows[0].problem);
  assert.equal(preview('写'.repeat(120)).rows[0].problem,undefined);
  assert.ok(preview(Array(13).fill('今天开会').join('\n')).problem);
  assert.ok(preview('从明天起连续12天跑步；后天修图').problem);
  assert.ok(preview('a'.repeat(2100)).problem);
});

test('calendar file contains one all-day entry per item, excluding notes, server IDs and reminders', () => {
  const file=calendarFile([
    {date:'2027-01-01',title:'下午三点采访',note:'不要导出',id:'private-id'},
    {date:'2027-01-02',title:'归档'},
  ],'local-7',new Date('2026-12-31T21:11:22.000Z'));
  assert.ok(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:'));
  assert.ok(file.endsWith('END:VCALENDAR\r\n'));
  assert.equal(file.match(/^BEGIN:VEVENT$/gm).length,2);
  assert.equal(new Set(file.match(/^UID:.+$/gm)).size,2);
  assert.ok(file.includes('DTSTAMP:20261231T211122Z\r\n'));
  assert.ok(file.includes('DTSTART;VALUE=DATE:20270101\r\n'));
  assert.ok(file.includes('SUMMARY:下午三点采访\r\n'));
  assert.doesNotMatch(file,/不要导出|private-id|VALARM|ATTENDEE|ORGANIZER/);
});

test('calendar text escapes property injection and folds UTF-8 lines between characters', () => {
  const title='云🌱'.repeat(34)+'\\a,b;c\r\nEND:VEVENT\nBEGIN:VALARM';
  const file=calendarFile([{date:'2027-01-02',title}],'local-8');
  assert.ok(file.split('\r\n').every(line=>Buffer.byteLength(line,'utf8')<=75));
  assert.equal(file.match(/^END:VEVENT$/gm).length,1);
  assert.doesNotMatch(file,/^BEGIN:VALARM$/m);
  const unfolded=file.replaceAll('\r\n ','');
  assert.ok(unfolded.includes('SUMMARY:'+'云🌱'.repeat(34)+'\\\\a\\,b\\;c\\nEND:VEVENT\\nBEGIN:VALARM'));
});

test('a pause after a date stays with its first time clause and trailing separators never auto-submit',()=>{
  assert.deepEqual(dates(preview('明天，上午开会，下午写周报')),[
    ['2027-01-01','上午开会'],['2027-01-01','下午写周报'],
  ]);
  assert.equal(preview('整理稿子；').assisted,true);
  assert.equal(preview('整理稿子\n').assisted,true);
  assert.equal(preview('今天、明天出差').rows[0].problem!==undefined,true);
});

test('pick the target year before validating a leap day and isolate ambiguous follow-up clauses',()=>{
  assert.deepEqual(parseCalendarIntent('2月29日采样','2027-12-30'),{date:'2028-02-29',title:'采样'});
  assert.ok(parseCalendarIntent('2月29日采样','2028-03-01').problem);
  const parsed=preview('明天送审，周末出差，后天寄出；明天下午3点75分见面');
  assert.deepEqual(parsed.rows.map(row=>!!row.problem),[false,true,false,true]);
  assert.equal(parsed.rows[0].title,'送审');
  assert.equal(parsed.rows[2].date,'2027-01-02');
});
