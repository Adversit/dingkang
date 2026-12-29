import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {createCalendarPlans,parseCalendarValues, serializeCalendarValues} from '../lib/hub/workspace-calendar.ts';
import {calendarFile} from '../lib/hub/calendar-file.ts';
import {calendarEntry} from '../lib/hub/calendar-review.ts';

const body=readFileSync(new URL('../lib/hub/calendar-day.ts',import.meta.url),'utf8')
  .replace(/from '(\.\/[\w-]+)'/g,(_,path)=>'from '+JSON.stringify(new URL('../lib/hub/'+path+'.ts',import.meta.url).href));
const js=ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {prepareDay, applyDaySchedule, matchesDaySchedule, schedulable, chronologicalPlans}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));

const date='2028-02-29';
const now=date+'T08:30:34';
const row=(id,title,status='todo')=>({id,title,status,date});
const state=plans=>parseCalendarValues({'month:2028-02':JSON.stringify({plans})});
const propose=(plans,time=now)=>prepareDay(state(plans),date,30,time);

test('pick only unscheduled todos, protect fixed entries and fit around midnight, lunch and afternoon',()=>{
  const rows=[
    row('note','编讲义半小时'),row('proof','校对 1小时30分钟'),
    {...row('previous','23:00–次日09:15 夜班'),date:'2028-02-28'},
    row('work','10:00–11:45 门诊','in_progress'),row('pm','14:00–14:45 发票','done'),
    row('fixed','16:45–17:45 接车'),
  ];
  assert.deepEqual(rows.filter(schedulable).map(r=>r.id),['note','proof']);
  const plan=propose(rows);
  assert.deepEqual(plan.operation,{type:'schedule-day',direction:'assign',date,duration:30,slots:[
    {id:'note',start:'09:15',end:'09:45'},{id:'proof',start:'14:45',end:'16:15'},
  ]});
  assert.deepEqual(plan.items.map(i=>i.title),['编讲义半小时','校对 1小时30分钟']);
  assert.doesNotMatch(JSON.stringify(plan.operation),/title|note":|门诊|发票|夜班/);
  assert.ok(plan.busy.length>=3);
});

test('a constrained task that fits earlier is displayed first while operation IDs retain their source order',()=>{
  const plan=propose([row('pm','下午回访'),row('am','上午发票')]);
  assert.deepEqual(plan.items.map(i=>i.id),['am','pm']);
  assert.deepEqual(plan.operation.slots.map(i=>i.id),['pm','am']);
  assert.equal(plan.items[0].start,'09:00');
  assert.equal(plan.items[1].start,'14:00');
  const atNine=propose([row('single','核对数据')],date+'T09:00:00');
  assert.equal(atNine.items[0].start,'09:15');
});

test('the whole group stays in place on ambiguity, capacity, fixed plans and duplicate or unsafe IDs',()=>{
  for(const title of ['全天外出','固定 外勤','高优先级　面试','会议密码839285','腾讯会议号：391','https://example.invalid',
    '09:30 编辑','下午3点 面试']) {
    assert.equal(schedulable(row('ignore',title)),false,title);
  }
  const task=row('a','准备材料');
  for(const set of [
    [],[task,task],[task,row('b','全天会议')],[task,row('c','密码123456')],[task,row('d','09:00 评审')],
    [task,row('f','早上九点半归还') ,row('u','全天面试')],
    [row('p','去门诊9:45')],[row('long','甲'.repeat(109))],
    [row('too-long','走访5小时')],Array.from({length:13},(_,i)=>row(String(i),'事项'+i)),
  ])assert.ok(propose(set).problem,JSON.stringify(set));
  assert.ok(propose([task],'2028-03-01T00:05:09').problem);
  assert.ok(propose([task],date+'T17:30:00').problem);
  const duplicate=state([task]);
  duplicate['2028-01']={records:[],plans:[{...task,date:'2028-01-31'}]};
  assert.ok(prepareDay(duplicate,date,30,now).problem);
  assert.equal(propose([row('__proto__','一项任务')]).operation.slots[0].id,'__proto__');
});

test('version-specific assignment and reversal preserve unknown fields, original IDs and private notes',()=>{
  const values={other:'safe','month:2028-02':JSON.stringify({legacy:7,records:[],plans:[
    {...row('a','上午整理材料'),note:'只给自己',extension:{detail:'preserved'}},
    row('b','下午整理图纸'),row('existing','14:00–15:00 会谈'),
  ]})};
  const originals=new WeakMap();
  const current=parseCalendarValues(values,originals);
  const {operation}=prepareDay(current,date,30,now);
  const apply=op=>applyDaySchedule(current,op,originals,undefined,now);
  const change=apply(operation);
  assert.deepEqual(change.touched,['2028-02']);
  assert.equal(matchesDaySchedule(current,change.months,operation),true);
  assert.equal(matchesDaySchedule(current,current,operation),false);
  const changed=serializeCalendarValues(values,change.months,change.touched,originals);
  const bucket=JSON.parse(changed['month:2028-02']);
  assert.deepEqual(bucket.plans.map(p=>p.title),['09:00–09:30 上午整理材料','15:00–15:30 下午整理图纸','14:00–15:00 会谈']);
  assert.deepEqual(bucket.plans[0].extension,{detail:'preserved'});
  assert.equal(bucket.plans[0].note,'只给自己');
  assert.equal(bucket.plans[1].note,undefined);
  assert.equal(bucket.legacy,7);
  const ics=calendarFile(bucket.plans.map(calendarEntry),'actual');
  assert.match(ics,/DTSTART:20280229T010000Z/);
  assert.match(ics,/DTSTART:20280229T070000Z/);
  const tampered=structuredClone(change.months);
  tampered['2028-02'].plans[0].title+=' 别人修改';
  assert.equal(matchesDaySchedule(current,tampered,operation),false);
  const undo={...operation,direction:'undo'};
  assert.throws(()=>applyDaySchedule(tampered,undo,originals,current,now));
  assert.throws(()=>applyDaySchedule(change.months,undo,originals,undefined,now));
  const redo=applyDaySchedule(change.months,undo,originals,current,'2028-03-01T08:30:00');
  assert.equal(matchesDaySchedule(change.months,redo.months,undo),true);
  assert.deepEqual(redo.months['2028-02'].plans.map(p=>p.title),current['2028-02'].plans.map(p=>p.title));
  assert.throws(()=>applyDaySchedule(current,operation,originals,undefined,date+'T09:00:00'));
  assert.throws(()=>apply({...operation,slots:[...operation.slots].reverse()}));
});

test('existing batch storage order decides assignment while the visible list and export share chronological order',()=>{
  const {months}=createCalendarPlans({},[
    row('first','写开场45分钟'),row('second','回访'),row('third','上午装订15分钟'),
    row('fixed','09:45–10:30 门诊'),row('talk','11:15–12:00 演示'),row('done','14:15–14:30 取件'),
    {...row('night','21:00–次日09:20 夜间值班'),date:'2028-02-28'},
  ]);
  const day=months['2028-02'].plans.filter(item=>item.date===date);
  const old=structuredClone(months);
  assert.deepEqual(chronologicalPlans(day).map(item=>item.id),['fixed','talk','done','third','second','first']);
  const preview=prepareDay(months,date,30,now);
  assert.deepEqual(preview.operation.slots,[
    {id:'third',start:'09:30',end:'09:45'},
    {id:'second',start:'10:30',end:'11:00'},
    {id:'first',start:'14:30',end:'15:15'},
  ]);
  assert.deepEqual(months,old);
  assert.deepEqual(day.map(item=>item.id),['done','talk','fixed','third','second','first']);
});
