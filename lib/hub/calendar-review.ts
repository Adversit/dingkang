import type {CalendarLine,CalendarPreview} from './calendar-intent';

type Entry = {date:string;title:string};
export type CalendarTime = {start:string;end:string;nextDay?:boolean};
export type CalendarEdit = Entry & CalendarTime;
export type CalendarArrangement = {edits:Record<string,CalendarEdit>;skipped:string[]};
type Slot = Omit<CalendarEdit,'date'>;
export type ReviewedLine = CalendarLine & {
  edit:CalendarEdit;
  slot?:Slot;
  checked:boolean;
  collision?:string;
  suggested?:CalendarEdit;
  rollover?:CalendarEdit;
};

const point=/^(?:(凌晨|上午|早上|早晨|中午|下午|傍晚|晚上)\s*)?(?:(\d{1,2})\s*[:：]\s*(\d{1,2})(?!\d)|(\d{1,2}|[零〇一二三四五六七八九十两]{1,3})\s*点(?:\s*(半|一刻|三刻|(?:\d{1,2}|[零〇一二三四五六七八九十两]{1,3})\s*分))?)\s*/;
const separator=/^(?:[-–—－~～至到])\s*/;
const tomorrow=/^(?:次日|翌日|第二天)\s*/;
const hhmm=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const pad=(n:number)=>String(n).padStart(2,'0');
const minute=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3));
const time=(minutes:number)=>pad(Math.floor(minutes/60))+':'+pad(minutes%60);
const invalid='请核对时间。跨日可写「23:00–次日01:00」。';

function number(value:string) {
  if (/^\d+$/.test(value)) return Number(value);
  const digits=value.replaceAll('两','二').replaceAll('〇','零').replace(/[零一二三四五六七八九]/g,c=>String('零一二三四五六七八九'.indexOf(c)));
  if (/^\d?十\d?$/.test(digits)) {
    const [a,b]=digits.split('十');
    return Number(a||'1')*10+Number(b);
  }
  return /^0?\d$/.test(digits)?Number(digits):NaN;
}

function readClock(source:string,inherit='',nextDay=false) {
  const match=source.match(point);
  if (!match) return;
  const [,specified,digits,minutes,spoken,part]=match;
  let hour=number(digits||spoken);
  const period=specified||(hour>0&&hour<12?inherit:'');
  const m=minutes?Number(minutes):!part?0:part==='半'?30:part==='一刻'?15:part==='三刻'?45:number(part.slice(0,-1).trim());
  if (/下午|傍晚|晚上/.test(period)&&hour<12) hour+=12;
  if (period==='中午'&&hour>=1&&hour<=2) hour+=12;
  if (period==='凌晨'&&hour===12) hour=0;
  const value=pad(hour)+':'+pad(m);
  const bad=!hhmm.test(value)||(/凌晨|早上|早晨|上午/.test(period)&&hour>12)||
    (!!spoken&&!period&&!nextDay&&hour>0&&hour<6);
  return {value,bad,period,rest:source.slice(match[0].length)};
}

function clock(title:string):{slot?:Slot;problem?:string;rollover?:Slot} {
  const first=readClock(title);
  if (!first) return {};
  const tail=first.rest.replace(separator,'');
  const range=tail!==first.rest;
  const nextDay=range&&tomorrow.test(tail);
  const last=range ? readClock(tail.replace(tomorrow,''),nextDay?'':first.period,nextDay) : undefined;
  if (first.bad||last?.bad||
      (last&&separator.test(last.rest)&&readClock(last.rest.replace(separator,'').replace(tomorrow,'')))||
      (range&&!last&&(nextDay||!tail||/^\d/.test(tail)))) return {problem:invalid};
  const subject=(last??first).rest.replace(/^[，,、：:\s]+/,'').trim();
  if (!subject) return {problem:'请补充要做的事。'};
  const slot={start:first.value,end:last?.value??'',title:subject};
  if (last&&!nextDay&&last.value<=first.value) {
    if (first.value>='18:00'&&last.value<='12:00') {
      return {problem:'结束早于开始，是否到第二天？',rollover:{...slot,nextDay:true}};
    }
    return {problem:invalid};
  }
  return {slot:nextDay?{...slot,nextDay:true}:slot};
}

/** Legacy plans keep the original title. Only an explicit leading clock becomes an ICS time. */
export function calendarEntry({date,title}:Entry) {
  const slot=clock(title).slot;
  return {date,title:slot?.title??title,slot};
}

function revise(row:CalendarLine, edit?:CalendarEdit) {
  const title=edit?[edit.start+(edit.end?'–'+(edit.nextDay?'次日':'')+edit.end:''),edit.title.trim()].filter(Boolean).join(' '):row.title;
  const date=edit?.date??row.date;
  const parsed=clock(title);
  let problem=row.problem??parsed.problem;
  if (edit) {
    const day=new Date(date+'T00:00:00Z');
    if (!Number.isFinite(day.valueOf())||day.toISOString().slice(0,10)!==date) problem='请补充有效日期。';
    else if (!edit.title.trim()) problem='请补充要做的事。';
    else if (title.length>120) problem='每项标题最多 120 个字符，请缩短。';
    else if ((edit.start&&!hhmm.test(edit.start))||(edit.end&&(!edit.start||!hhmm.test(edit.end)))) problem=invalid;
    else problem=parsed.problem;
  }
  const rollover=parsed.rollover&&problem===parsed.problem&&date ? {date,...parsed.rollover} : undefined;
  const fields=parsed.slot??parsed.rollover;
  return {...row,date,title,problem,slot:parsed.slot,rollover,
    edit:edit??(fields?{date,title:fields.title,start:fields.start,end:fields.end,nextDay:!!parsed.slot?.nextDay}
      :{date,title,start:'',end:''})};
}

const token=({date,title,slot}:Entry&{slot?:Slot})=>
  [date,slot?.start,slot?.end,slot?.nextDay?'next':'',(slot?.title??title).trim().replace(/\s+/g,' ').toLowerCase()].join('|');

// The calendar uses Beijing wall-clock minutes. A UTC date index keeps them independent of the device zone.
const midnight=(date:string)=>Date.parse(date+'T00:00:00Z')/60000;
const until=(slot:Slot)=>minute(slot.end)+(slot.nextDay?1440:0);
type Window = {start:number;end?:number;label:string;token:string;key?:string};
function interval(item:Entry&{slot:Slot},label:string,key?:string):Window {
  const base=midnight(item.date);
  return {start:base+minute(item.slot.start),end:item.slot.end?base+until(item.slot):undefined,label,key,token:token(item)};
}

/** Times have minute precision. Never invent a duration or push a suggestion into tomorrow. */
function checkWindow(row:ReviewedLine, busy:Window[]) {
  if (!row.slot||!row.checked||row.problem) return;
  const base=midnight(row.date);
  const start=base+minute(row.slot.start);
  const length=row.slot.end?base+until(row.slot)-start:1;
  let next=start;
  const own=token(row);
  for (const item of busy) {
    if (item.key===row.key||item.token===own||
        (item.end===undefined?item.start<next:item.end<=next)) continue;
    if (item.start>=next+length) break;
    row.collision??='与'+item.label+'重叠';
    if (item.end===undefined) return;
    next=item.end;
  }
  if (next>start && row.slot.end && next+length<base+1440) {
    row.suggested={date:row.date,title:row.slot.title,start:time(next-base),end:time(next+length-base)};
  }
}

export function reviewCalendar(note:CalendarPreview,existing:readonly Entry[]=[],choices:Record<string,boolean>={},
  edits:Record<string,CalendarEdit>={}, arrangement?:CalendarArrangement) {
  const prepared=note.rows.map(row=>revise(row,edits[row.key]??arrangement?.edits[row.key]));
  // After filling gaps, present a chronological agenda. Each row keeps its source
  // offsets and key, so undo and edits still address the original clause.
  if (arrangement) prepared.sort((a,b)=>{
    const left=a.slot?a.date+a.slot.start:'~';
    const right=b.slot?b.date+b.slot.start:'~';
    return left===right?0:left<right?-1:1;
  });
  const dates=new Set<number>();
  for (const row of prepared) {
    if (!row.date) continue;
    const date=midnight(row.date);
    dates.add(date);
    dates.add(date-1440);
    if (row.slot?.nextDay) dates.add(date+1440);
  }
  const stored=new Set<string>(), seen=new Set<string>();
  const busy:Window[]=[];
  for (const plan of existing) {
    if (!dates.has(midnight(plan.date))) continue;
    const item=calendarEntry(plan);
    stored.add(token(item));
    if (item.slot) busy.push(interval({...item,slot:item.slot},'已有「'+plan.title+'」'));
  }
  const rows=prepared.map<ReviewedLine>((row,index)=>{
    const id=token(row);
    const duplicate=stored.has(id)?'existing':seen.has(id)?'draft':undefined;
    // Assigning time changes a row's duplicate token. Keep previously excluded rows out.
    const checked=choices[row.key]??(!duplicate&&!row.context&&!arrangement?.skipped.includes(row.key));
    if (!row.problem) {
      seen.add(id);
      if (checked&&row.slot) busy.push(interval({...row,slot:row.slot},'第 '+(index+1)+' 项「'+row.slot.title+'」',row.key));
    }
    return {...row,duplicate,checked};
  });
  busy.sort((a,b)=>a.start-b.start);
  for (const row of rows) checkWindow(row,busy);
  const chosen=rows.filter(row=>row.checked);
  return {...note,assisted:note.assisted||rows.some(row=>!!(row.slot||row.problem||row.duplicate)),rows,chosen};
}
