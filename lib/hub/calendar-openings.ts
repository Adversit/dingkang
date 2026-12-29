import type {CalendarArrangement, CalendarEdit, CalendarTime, ReviewedLine} from './calendar-review';

/** Work locally in Beijing calendar minutes. Only dates and clock ranges leave this calculation. */
export type MeetingSlot={date:string;start:string;end:string};
export type MeetingPeriod='day'|'am'|'pm'|'evening';
type Commitment={date:string;slot?:CalendarTime};
type Options={first:string;now:string;duration:number;period:MeetingPeriod;weekends:boolean;shift?:number;futureOnly?:boolean};
type Range={start:number;end:number};

const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const clock=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export const periods={am:{start:540,end:720},pm:{start:840,end:1080},evening:{start:1140,end:1260}};

export function meetingDay(day:string, offset:number) {
  return new Date(Date.parse(day+'T00:00Z')+offset*86400000).toISOString().slice(0,10);
}

function starts(range:Range, busy:Range[], earliest:number, duration:number) {
  const candidates:number[]=[];
  let time=Math.ceil(Math.max(range.start,earliest)/15)*15;
  for (const block of busy) {
    if (block.end<=time) continue;
    while (time+duration<=Math.min(block.start,range.end)) {
      candidates.push(time);
      time+=30;
    }
    time=Math.ceil(block.end/15)*15;
  }
  while (time+duration<=range.end) {
    candidates.push(time);
    time+=30;
  }
  return candidates;
}

export function availableDays(plans:readonly Commitment[],options:Options) {
  const {now,duration,period,weekends,shift=0}=options;
  const today=now.slice(0,10);
  const first=options.first<today?today:options.first;
  const last=meetingDay(first,6);
  const ranges=period==='day'?[periods.am,periods.pm]:[periods[period]];
  const times=new Map<string,Range[]>();
  const previous=meetingDay(first,-1);
  const uncertain=new Set<string>();
  function block(date:string,start:number,end:number) {
    if (start>=end||date<first||date>last) return;
    const busy=times.get(date);
    if (busy) busy.push({start,end});
    else times.set(date,[{start,end}]);
  }
  for (const {date,slot} of plans) {
    if (date<previous||date>last) continue;
    if (!slot?.end) uncertain.add(date);
    block(date,slot?minutes(slot.start):0,slot?.end&&!slot.nextDay?minutes(slot.end):1440);
    if (slot?.nextDay&&slot.end) block(meetingDay(date,1),0,minutes(slot.end));
  }
  const days=[];
  for (let i=0;i<7;i++) {
    const date=meetingDay(first,i);
    const weekday=new Date(date+'T00:00Z').getUTCDay();
    if (!weekends&&(weekday===0||weekday===6)) continue;
    const earliest=date===today?minutes(now.slice(11))+(options.futureOnly||Number(now.slice(17,19))>0?1:0):0;
    const busy=times.get(date)??[];
    busy.sort((a,b)=>a.start-b.start);
    const intervals=ranges.map(range=>starts(range,busy,earliest,duration));
    const choices=intervals.filter(times=>times.length).map(times=>{
      const start=times[shift%times.length];
      return {date,start:clock(start),end:clock(start+duration)};
    });
    days.push({date,weekday,choices,busy,earliest,from:ranges[0].start,to:ranges[ranges.length-1].end,
      alternate:intervals.some(times=>times.length>1),uncertain:uncertain.has(date)});
  }
  return days;
}

export function selectSuggestions(days:ReturnType<typeof availableDays>) {
  return days.flatMap(d=>d.choices.slice(0,1)).slice(0,3);
}

export function meetingText(slots:readonly MeetingSlot[]) {
  if (!slots.length) return '';
  const dates=slots.map(({date,start,end})=>{
    const [year,month,day]=date.split('-').map(Number);
    const weekday='日一二三四五六'[new Date(date+'T00:00Z').getUTCDay()];
    return year+'年'+month+'月'+day+'日 周'+weekday+' '+start+'–'+end;
  });
  return (dates.length===1?'这个时间方便吗？':'以下哪个时间方便？')+'（北京时间）\n'+dates.join('\n');
}

export const nowInBeijing=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,19);

type ArrangementOptions = {
  now:string;
  duration:number;
  later?:boolean;
  futureOnly?:boolean;
  edits?:Record<string,CalendarEdit>;
};
type Proposal=CalendarArrangement | {problem:string;canMove?:boolean};

const estimate=/(?:[（(]\s*)?(?:(半小时|一刻钟|[一二两三四]小时)|([+-]?\d+(?:\.\d+)?)\s*(分钟|min|小时)(?:\s*(\d+)\s*分(?:钟)?)?)[）)]?$/i;
const namedMinutes=new Map([['一刻钟',15],['半小时',30],['一小时',60],['两小时',120],['二小时',120],['三小时',180],['四小时',240]]);

function estimateLength(match:RegExpMatchArray) {
  const [,named,count,unit,extra]=match;
  if (named) return namedMinutes.get(named)!;
  if (extra&&(unit!=='小时'||!Number.isInteger(+count)||+extra>59)) return NaN;
  return Number(count)*(unit==='小时'?60:1)+Number(extra??0);
}
export function taskEstimate(source:string,duration:number) {
  const match=source.match(estimate);
  return match ? {title:source.slice(0,match.index).trim(),length:estimateLength(match)} : {title:source,length:duration};
}

const periodsOnly=/^(?:全天|中午|凌晨|傍晚|晚上|今晚|午间|午后|早晨|早上|下午|上午)/;
const embeddedClock=/(?:\d{1,2}[:：]\d{1,2}|[零〇一二三四五六七八九十两\d]+点)/;

/** Keep existing and explicitly timed rows fixed. Fill each free interval in input order.
 * A proposal is a reversible overlay on the draft, never a mutation of saved plans. */
type PlanningRow=Pick<ReviewedLine,'checked'|'key'|'title'|'date'|'problem'|'context'|'slot'>;
export function arrangePlans(rows:readonly PlanningRow[],existing:readonly Commitment[],options:ArrangementOptions):Proposal {
  const {now,duration,later=false}=options;
  const chosen=rows.filter(row=>row.checked);
  if (chosen.some(row=>!!row.problem||!!row.context)) return {problem:'请先修正或取消勾选有问题的事项和通知说明。'};
  const edits:Record<string,CalendarEdit>={};
  const fixed=(row:PlanningRow)=>!!row.slot||!!options.edits?.[row.key];
  const occupied=[...existing,...chosen.filter(fixed)];
  for (const row of chosen) {
    if (fixed(row)) continue;
    const {title,length}=taskEstimate(row.title,duration);
    if (!title||title.length+12>120) return {problem:'排时需要标题，标题请控制在 108 个字符内。'};
    if (!Number.isInteger(length)||length<1||length>240) return {problem:'请把每项时长写成 1 至 240 的整数分钟。'};
    const period=/^(?:上午|早晨|早上)/.test(title)?'am':title.startsWith('下午')?'pm':'day';
    if ((period==='day'&&periodsOnly.test(title))||embeddedClock.test(title)) {
      return {problem:'有指定时间的事项，请先在行首写清时刻，或手动调整。'};
    }
    const days=availableDays(occupied,{now,first:row.date,period,duration:length,weekends:true,futureOnly:options.futureOnly});
    const day=days.find(day=>day.choices.length&&
      (day.date===row.date||(later&&day.weekday!==0&&day.weekday!==6)));
    if (!day) return later
      ? {problem:'七天内没有足够的连续空档，请缩短时长或减少勾选。'}
      : {problem:row.date<now.slice(0,10)?'有日期已经过去。':'当天空档不够，已保留原清单。',canMove:true};
    const slot=day.choices[0];
    edits[row.key]={...slot,title};
    occupied.push({date:slot.date,slot});
  }
  if (!Object.keys(edits).length) return {problem:'请勾选至少一件还没定时的事。'};
  return {edits,skipped:rows.filter(row=>!row.checked).map(row=>row.key)};
}

/** One suggestion per half day. Keep the same availability rules as the invitation dialog. */
export function halfHours(plans:readonly Commitment[],first:string,now:string) {
  return availableDays(plans,{first,now,duration:30,period:'day',weekends:true,futureOnly:true})
    .flatMap(day=>day.choices);
}
