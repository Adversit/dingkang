import {isMeetingDetail} from './calendar-intent';
import {arrangePlans, availableDays, nowInBeijing, taskEstimate} from './calendar-openings';
import {calendarEntry} from './calendar-review';
import {CalendarDataError, getDayItems, monthKeyOf, type CalendarStateMap, type DaySchedule, type WorkPlan} from './workspace-calendar';

export type DayPreview={
  operation:DaySchedule;
  items:(DaySchedule['slots'][number]&{title:string})[];
  busy:{start:number;end:number}[];
};

export function chronologicalPlans(plans:WorkPlan[]) {
  return plans.map(plan=>({plan,time:calendarEntry(plan).slot?.start??'24:00'}))
    .sort((a,b)=>a.time.localeCompare(b.time)).map(({plan})=>plan);
}

export function schedulable(plan:WorkPlan) {
  return plan.status==='todo'&&!calendarEntry(plan).slot&&!isMeetingDetail(plan.title)&&
    !/^\s*【?(?:全天|整天|固定|高优先级|勿动|不排时)/.test(plan.title);
}

// Never guess which copy of a legacy cross-month duplicate the user wanted to change.
function targets(months:CalendarStateMap,ids:Set<string>) {
  const rows=new Map<string,WorkPlan>();
  for (const [key,bucket] of Object.entries(months)) {
    for (const plan of bucket.plans) {
      if (!ids.has(plan.id)) continue;
      if (rows.has(plan.id)||monthKeyOf(plan.date)!==key) return;
      rows.set(plan.id,plan);
    }
  }
  if (rows.size===ids.size) return rows;
}

/** Plan in stored list order. We never parse titles as fresh date commands. */
export function prepareDay(months:CalendarStateMap,date:string,duration:number,now=nowInBeijing()):DayPreview|{problem:string} {
  if (date<now.slice(0,10)) return {problem:'请选择今天或以后的日期。'};
  const tasks=getDayItems(months,date).plans.filter(schedulable);
  if (!tasks.length) return {problem:'当天没有可排时的待办。'};
  if (tasks.length>12) return {problem:'每天最多一起排 12 项，请先手动安排一部分。'};
  const ids=new Set(tasks.map(item=>item.id));
  if (ids.size!==tasks.length||tasks.some(item=>!item.id.trim()||item.id.length>100)||!targets(months,ids)) {
    return {problem:'有重复或异常的计划编号，请先逐条核对。'};
  }
  if (tasks.some(item=>item.title.length>108)) return {problem:'加上时刻前，每项标题最多 108 个字符。'};
  const fixed=Object.values(months).flatMap(bucket=>bucket.plans.filter(item=>!ids.has(item.id)).map(calendarEntry));
  if (fixed.some(item=>item.date===date&&!item.slot)) {
    return {problem:'当天还有全天安排或未注明时刻的保留项，请先逐条核对。'};
  }
  const rows=tasks.map(({date,title},i)=>({date,title,checked:true,key:String(i)}));
  const result=arrangePlans(rows,fixed,{now,duration,futureOnly:true});
  if ('problem' in result) return {problem:result.problem};

  const slots=tasks.map(({id},i)=>{
    const {start,end}=result.edits[i];
    return {id,start,end};
  });
  const items=slots.map((slot,i)=>({...slot,title:tasks[i].title})).sort((a,b)=>a.start.localeCompare(b.start));
  const [day]=availableDays(fixed,{first:date,now,duration,period:'day',weekends:true});
  return {operation:{type:'schedule-day',direction:'assign',date,duration,slots},items,busy:day.busy};
}

const prefix=({start,end}:DaySchedule['slots'][number])=>start+'–'+end+' ';
const minutes=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));

/** Compare values, not just a version number. Undo can only reverse the immediately preceding set. */
export function matchesDaySchedule(before:CalendarStateMap,after:CalendarStateMap,command:DaySchedule) {
  const {date,slots,direction,duration}=command;
  const raw=direction==='undo'?after:before;
  const timed=direction==='undo'?before:after;
  const tasks=getDayItems(raw,date).plans.filter(schedulable);
  const ids=new Set(slots.map(item=>item.id));
  if (!tasks.length||tasks.length!==slots.length||ids.size!==slots.length||!targets(raw,ids)) return false;
  const assignments=targets(timed,ids);
  return slots.every((slot,i)=>{
    const source=tasks[i];
    const current=assignments?.get(slot.id);
    return source.id===slot.id&&current?.date===date&&current.status==='todo'&&current.note===source.note&&
      current.title===prefix(slot)+source.title&&minutes(slot.end)-minutes(slot.start)===taskEstimate(source.title,duration).length;
  });
}

export function applyDaySchedule(months:CalendarStateMap,command:DaySchedule,originals:WeakMap<object,unknown>,
  previous?:CalendarStateMap,now=nowInBeijing()) {
  const {date,duration,slots,direction}=command;
  if (direction==='undo') {
    if (!previous||!matchesDaySchedule(months,previous,command)) {
      throw new CalendarDataError('上一版和当前安排不匹配，请核对日历。');
    }
  } else {
    const preview=prepareDay(months,date,duration,now);
    if ('problem' in preview) throw new CalendarDataError(preview.problem);
    const actual=preview.operation.slots;
    if (actual.length!==slots.length||slots.some((item,i)=>item.id!==actual[i].id||
        item.start!==actual[i].start||item.end!==actual[i].end)) {
      throw new CalendarDataError('空档已经变化，请重新预览。');
    }
  }
  const month=monthKeyOf(date);
  const entries=new Map(slots.map(item=>[item.id,prefix(item)]));
  const updatedAt=new Date().toISOString();
  const plans=months[month].plans.map(plan=>{
    const time=entries.get(plan.id);
    if (!time) return plan;
    const raw=originals.get(plan) as WorkPlan;
    if (raw.status!==undefined&&raw.status!=='todo') throw new CalendarDataError('计划状态已变，请核对日历。');
    const title=direction==='undo'?plan.title.slice(time.length):time+plan.title;
    const changed={...plan,title,updatedAt};
    originals.set(changed,{...raw,title,updatedAt});
    return changed;
  });
  return {months:{...months,[month]:{...months[month],plans}},touched:[month]};
}
