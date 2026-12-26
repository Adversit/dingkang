import type {MeetingSlot} from './calendar-openings';

const dayMs = 86_400_000;
const minute = (time:string) => Number(time.slice(0,2))*60 + Number(time.slice(-2));
const two = (n:number) => String(n).padStart(2,'0');
const clock = (value:number) => two(Math.floor(value/60))+':'+two(value%60);

export function meetingStart(slot:MeetingSlot) {
  return Date.parse(slot.date+'T'+slot.start+':00+08:00');
}

/** Input is a chronological subset of the current seven-day planner. Project its times only. */
export function meetingHash(slots:readonly MeetingSlot[]) {
  if (!slots.length) return '';
  const first=slots[0];
  const duration=minute(first.end)-minute(first.start);
  const choices=slots.map(slot=>{
    const day=(Date.parse(slot.date)-Date.parse(first.date))/dayMs;
    return day+slot.start.replace(':','');
  });
  return '#1-'+first.date.replaceAll('-','')+'-'+duration+'-'+choices.join('-');
}

export function readMeeting(hash:string):MeetingSlot[]|null {
  if (hash.length>98 || !/^#1-\d{8}-(?:30|60|90)-0\d{4}(?:-[0-6]\d{4}){0,13}$/.test(hash)) return null;
  const [,stamp,length,...picks]=hash.split('-');
  const base=stamp.slice(0,4)+'-'+stamp.slice(4,6)+'-'+stamp.slice(6);
  const startDay=Date.parse(base);
  if (!Number.isFinite(startDay)||new Date(startDay).toISOString().slice(0,10)!==base) return null;
  const slots:MeetingSlot[]=[];
  let earliest=0;
  for (const pick of picks) {
    const day=Number(pick[0]);
    const hour=Number(pick.slice(1,3));
    const minutes=Number(pick.slice(3));
    const start=hour*60+minutes;
    const end=start+Number(length);
    if (minutes>=60 || minutes%15 || end>=1440 || day*1440+start<earliest) return null;
    const date=new Date(startDay+day*dayMs).toISOString().split('T')[0];
    if (date.length!==10) return null;
    slots.push({date,start:clock(start),end:clock(end)});
    earliest=day*1440+end;
  }
  return slots;
}

export function meetingReply({date,start,end}:MeetingSlot) {
  const [year,month,day]=date.split('-').map(Number);
  const weekday='日一二三四五六'[new Date(date).getUTCDay()];
  return year+'年'+month+'月'+day+'日 周'+weekday+' '+start+'–'+end+'（北京时间）我方便，我们定这个时间好吗？';
}

/** Include both dates across midnight and both offsets across a clock change. */
export function deviceWindow(slot:MeetingSlot,timeZone?:string) {
  const fmt=new Intl.DateTimeFormat('en-GB',{
    timeZone,month:'numeric',day:'numeric',year:'numeric',hourCycle:'h23',
    hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset',
  });
  function local(time:string) {
    const instant=Date.parse(slot.date+'T'+time+':00+08:00');
    const fields=Object.fromEntries(fmt.formatToParts(instant).map(part=>[part.type,part.value]));
    return {
      date:fields.year+'-'+two(Number(fields.month))+'-'+two(Number(fields.day)),
      label:Number(fields.month)+'月'+Number(fields.day)+'日 ',
      time:fields.hour+':'+fields.minute,
      offset:fields.timeZoneName.replace('GMT','UTC'),
    };
  }
  const a=local(slot.start), b=local(slot.end);
  const changed=a.offset!==b.offset;
  if (a.date===slot.date && b.date===slot.date && a.time===slot.start && b.time===slot.end) return '';
  return (a.date!==slot.date||a.date!==b.date?a.label:'')+a.time+(changed?' '+a.offset:'')+
    '–'+(b.date!==a.date?b.label:'')+b.time+(changed?' '+b.offset:'');
}
