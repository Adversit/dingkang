import assert from 'node:assert/strict';
import test from 'node:test';
import {availableDays,selectSuggestions} from '../lib/hub/calendar-openings.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';
import {meetingHash,readMeeting,meetingStart,deviceWindow,meetingReply} from '../lib/hub/meeting-card.ts';

const jan={date:'2027-01-01',start:'09:45',end:'10:45'};
const dec={date:'2026-12-31',start:'15:00',end:'16:00'};
const invite='#1-20261231-60-01500-10945';
const days={first:dec.date,now:'2026-12-31T08:12:12',weekends:true,period:'day',duration:60};

test('copy projects only the chosen Beijing clocks and round trips across New Year',()=>{
  const slots=Object.freeze([Object.freeze({...dec,title:'会议室号',id:'owner'}),jan]);
  assert.equal(meetingHash(slots),invite);
  assert.deepEqual(readMeeting(invite),[dec,jan]);
  assert.deepEqual(readMeeting(meetingHash([jan])),[jan]);
  assert.equal(meetingHash([]),'');
  assert.match(meetingReply(jan),/2027年1月1日.*周五.*09:45–10:45.*北京时间/);
  assert.doesNotMatch(meetingReply(slots[0]),/会议室号|owner|已预约/);
});

test('the sharable planner only suggests strictly future times, even at the exact second',()=>{
  const cfg={...days,now:dec.date+'T09:00:00'};
  assert.equal(availableDays([],{...cfg,futureOnly:true})[0].choices[0].start,'09:15');
  assert.equal(availableDays([],cfg)[0].choices[0].start,'09:00');
});

test('manual and recommended selections preserve all 14 options, leap days and 15 minute offsets',()=>{
  for (const duration of [30,60,90]) {
    const first='2028-02-28';
    const week=availableDays([{date:first,slot:{start:'08:00',end:'09:05'}}],{...days,first,duration});
    assert.equal(week[0].choices[0].start,'09:15');
    const all=week.flatMap(day=>day.choices);
    assert.equal(all.length,14);
    for (const slots of [all,selectSuggestions(week),all.filter((_,i)=>i%4===2),[all.at(-1)]]) {
      const hash=meetingHash(slots);
      assert.ok(hash.length<=98);
      assert.deepEqual(readMeeting(hash),slots);
    }
  }
});

test('invalid snapshots are rejected as a whole',()=>{
  const prefix='#1-20261231-60-';
  for (const fragment of ['', '#',invite.slice(1),invite+'-','%231-20261231-60-01500','#2-20261231-60-01500',
    '#1-20270229-60-00900','#1-20261201-65-00900','#1-20261201-30-10900','#1-99991231-60-00900-10900',
    '#1-20261301-30-00900','#1-20261201-30-90900',invite+'?id=1',invite+'\n',invite+'-<script>',
    ...['','00900-10961','00900-00900','00930-00900','00900-00930','02400','02330','00999',
      '00905','00000-10000-20000-30000-40000-50000-60000-60100-60200-60300-60400-60500-60600-60700-60800',
      '00000'.repeat(50)].map(s=>prefix+s)]) {
    assert.equal(readMeeting(fragment),null,fragment);
  }
});

test('UTC event and local rendering agree on previous day, year and half-hour zones',()=>{
  const instant=meetingStart(jan);
  assert.equal(new Date(instant).toISOString(),'2027-01-01T01:45:00.000Z');
  assert.equal(deviceWindow(jan,'Asia/Shanghai'),'');
  assert.equal(deviceWindow(jan,'Asia/Singapore'),'');
  assert.equal(deviceWindow(jan,'America/Los_Angeles'),'12月31日 17:45–18:45');
  assert.equal(deviceWindow(jan,'Asia/Kolkata'),'07:15–08:15');
  assert.equal(deviceWindow({date:jan.date,start:'09:30',end:'11:00'},'America/Noronha'),'12月31日 23:30–1月1日 01:00');
  const body=calendarFile([{date:jan.date,title:'待确认会面',slot:jan}],'local');
  assert.match(body,/DTSTART:20270101T014500Z\r\nDTEND:20270101T024500Z/);
  assert.equal(body.match(/BEGIN:VEVENT/g).length,1);
});

test('when local clocks fall back two identical times are disambiguated',()=>{
  const fall={date:'2027-11-07',start:'13:30',end:'14:30'};
  assert.match(deviceWindow(fall,'America/New_York'),/01:30.*UTC-4.*01:30.*UTC-5/);
});
