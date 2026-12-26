/** Work locally in Beijing calendar minutes. Only dates and clock ranges leave this calculation. */
export type MeetingSlot={date:string;start:string;end:string};
export type MeetingPeriod='day'|'am'|'pm'|'evening';
type Commitment={date:string;slot?:{start:string;end:string}};
type Options={first:string;now:string;duration:number;period:MeetingPeriod;weekends:boolean;shift?:number};
type Range={start:number;end:number};

const minutes=(t:string)=>Number(t.slice(0,2))*60+Number(t.slice(3,5));
const clock=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const periods={am:{start:540,end:720},pm:{start:840,end:1080},evening:{start:1140,end:1260}};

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
  for (const item of plans) {
    if (item.date<first||item.date>last) continue;
    if (!times.has(item.date)) times.set(item.date,[]);
    times.get(item.date)!.push({
      start:item.slot?minutes(item.slot.start):0,
      end:item.slot?.end?minutes(item.slot.end):1440,
    });
  }
  const days=[];
  for (let i=0;i<7;i++) {
    const date=meetingDay(first,i);
    const weekday=new Date(date+'T00:00Z').getUTCDay();
    if (!weekends&&(weekday===0||weekday===6)) continue;
    const earliest=date===today?minutes(now.slice(11))+(Number(now.slice(17,19))>0?1:0):0;
    const busy=times.get(date)??[];
    busy.sort((a,b)=>a.start-b.start);
    const intervals=ranges.map(range=>starts(range,busy,earliest,duration));
    const choices=intervals.filter(times=>times.length).map(times=>{
      const start=times[shift%times.length];
      return {date,start:clock(start),end:clock(start+duration)};
    });
    days.push({date,weekday,choices,busy,earliest,from:ranges[0].start,to:ranges[ranges.length-1].end,
      alternate:intervals.some(times=>times.length>1),uncertain:busy.some(b=>b.end===1440)});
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
