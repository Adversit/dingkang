import assert from 'node:assert/strict';
import test from 'node:test';
import {calendarEntry,reviewCalendar} from '../lib/hub/calendar-review.ts';
import {parseCalendarNote} from '../lib/hub/calendar-intent.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';
import {availableDays, meetingText, selectSuggestions} from '../lib/hub/calendar-openings.ts';

const start='2026-12-31';
const settings={first:start,now:'2026-12-31T08:45:00',duration:60,period:'day',weekends:false};
const from=(titles,options={})=>availableDays(titles.map(title=>calendarEntry({title,date:start})),{...settings,...options});
const starts=(row)=>row.choices.map(c=>c.start);
const point='13:00 审阅';

test('one week in Beijing excludes past slots, weekends and lunch; adjacent ranges can meet',()=>{
  const days=from(['09:30–10:40 审稿','10:15–11:00 续会','14:00–16:30 会谈','17:30–19:00 接机']);
  assert.deepEqual(days.map(d=>d.date),['2026-12-31','2027-01-01','2027-01-04','2027-01-05','2027-01-06']);
  assert.deepEqual(starts(days[0]),['11:00','16:30']);
  assert.deepEqual(days[0].choices.map(c=>c.end),['12:00','17:30']);
  assert.deepEqual(starts(from([],{duration:90,now:start+'T10:30:01'})[0]),['14:00']);
  assert.deepEqual(starts(from([],{duration:30,now:start+'T10:30:00'})[0]),['10:30','14:00']);
  assert.deepEqual(starts(from([],{period:'am',now:start+'T09:12:10'})[0]),['09:15']);
  assert.equal(from([],{weekends:true}).length,7);
  assert.equal(from([],{first:'2024-01-01'})[0].date,start);
  assert.equal(from([],{first:'2027-01-07'})[0].date,'2027-01-07');
});

test('no inferred end or all-day availability, and a full week with no suitable time',()=>{
  assert.deepEqual(starts(from([point])[0]),['09:00']);
  assert.deepEqual(starts(from([point],{period:'pm'})[0]),[]);
  assert.deepEqual(starts(from(['全天年会'])[0]),[]);
  assert.deepEqual(starts(from(['09:00–17:12 研讨'],{period:'pm',duration:30})[0]),['17:15']);
  assert.deepEqual(starts(from(['晚上七点至八点半 会谈'],{period:'evening',duration:30})[0]),['20:30']);
  const full=from([]).map(d=>({date:d.date,title:'占用'}));
  assert.deepEqual(selectSuggestions(availableDays(full,settings)),[]);
  assert.equal(meetingText([]),'');
});

test('a live draft contributes only confirmed selections and edits; no busy titles escape',()=>{
  const note=parseCalendarNote('明天 9:00–10:00 客户甲；10:00–11:00 私人回访；下午三点 机密',start,start);
  const selected=reviewCalendar(note,[],{[note.rows[1].key]:false},{[note.rows[0].key]:{
    date:'2027-01-01',start:'09:00',end:'09:45',title:'手动改期'}});
  const days=availableDays(selected.chosen,{...settings,duration:30});
  assert.deepEqual(starts(days[1]),['09:45','14:00']);
  const picks=selectSuggestions(days);
  assert.deepEqual(picks.map(s=>s.date),[start,'2027-01-01','2027-01-04']);
  const text=meetingText(picks);
  assert.match(text,/北京时间/);
  assert.match(text,/2027年1月1日.*09:45[–-]10:15/);
  const ics=calendarFile([{date:picks[1].date,title:'待确认会面',slot:picks[1]}],'test');
  assert.match(ics,/DTSTART:20270101T014500Z/);
  assert.doesNotMatch(text+ics+JSON.stringify(days),/客户甲|私人|机密|手动改期/);
});

test('changing the suggested start stays in the free window, including on leap day',()=>{
  const first='2028-02-29';
  const next=from([],{first,shift:1,period:'pm'});
  assert.equal(next[0].date,first);
  assert.deepEqual(starts(next[0]),['14:30']);
  assert.deepEqual(starts(from(['14:15–16:00 分组','17:00–18:00 汇报'],{shift:1,period:'pm'})[0]),['16:00']);
});

test('first morning and afternoon suggestions agree with exhaustive 15-minute search',()=>{
  const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  for (let i=0;i<1000;i++) {
    const busy=Array.from({length:i%9},(_,k)=>{
      const start=(i*311+k*973)%1350;
      return [start,Math.min(1439,start+1+(i*613+k*403)%210)];
    });
    const plans=busy.map(([a,b])=>({date:start,slot:{start:clock(a),end:clock(b)}}));
    const duration=[30,60,90][i%3];
    const now=start+'T'+clock(i)+':00';
    const expected=[];
    for (const [open,close] of [[540,720],[840,1080]]) {
      for (let t=open;t+duration<=close;t+=15) {
        if (t>=i&&busy.every(([a,b])=>b<=t||a>=t+duration)) {
          expected.push(clock(t));
          break;
        }
      }
    }
    const day=availableDays(plans,{...settings,now,duration})[0];
    assert.deepEqual(starts(day),expected);
  }
});
