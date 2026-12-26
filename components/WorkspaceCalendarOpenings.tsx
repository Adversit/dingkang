'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {CalendarClock, Check, ChevronLeft, ChevronRight, Copy, Download, RefreshCw, X} from 'lucide-react';
import {availableDays, meetingDay, meetingText, selectSuggestions, type MeetingPeriod, type MeetingSlot} from '@/lib/hub/calendar-openings';
import {calendarEntry, type reviewCalendar} from '@/lib/hub/calendar-review';
import {calendarFile} from '@/lib/hub/calendar-file';
import {createEntryId} from '@/lib/hub/workspace-calendar';
import {saveCalendarFile} from './WorkspaceCalendarComposer';
import s from './WorkspaceCalendarOpenings.module.css';

type Props={
  selectedDate:string;
  existing:readonly {date:string;title:string}[];
  preview:ReturnType<typeof reviewCalendar>|null;
  authenticated:boolean;
  blocked:boolean;
  checking:boolean;
  checkIssue:string;
  checkUpdates:()=>void;
};
type Day=ReturnType<typeof availableDays>[number];

const nowInBeijing=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,19);
const id=(slot:MeetingSlot)=>slot.date+' '+slot.start;
const label=(date:string)=>Number(date.slice(5,7))+'月'+Number(date.slice(-2))+'日';
const dayMinute=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));

function DayBar({day,selected}:{day:Day;selected:MeetingSlot[]}) {
  function position(start:number,end:number) {
    const left=Math.max(day.from,start);
    return {left:100*(left-day.from)/(day.to-day.from)+'%',width:100*(Math.min(end,day.to)-left)/(day.to-day.from)+'%'};
  }
  return <span className={s.bar} aria-hidden="true">
    {day.from===540&&day.to===1080&&<i className={s.noon} style={position(720,840)}/>}
    {day.earliest>day.from&&<i className={s.elapsed} style={position(day.from,day.earliest)}/>}
    {day.busy.filter(b=>b.end>day.from&&b.start<day.to).map((b,i)=>
      <i key={i} className={s.busy} style={position(b.start,b.end)}/>)}
    {selected.map(slot=><i key={id(slot)} className={s.selected} style={position(dayMinute(slot.start),dayMinute(slot.end))}/>)}
  </span>;
}

function downloadMeeting(slot:MeetingSlot) {
  const body=calendarFile([{date:slot.date,title:'待确认会面',slot}],createEntryId('plan'));
  saveCalendarFile(body,'待确认会面-'+slot.date);
}

function Planner({existing,preview,selectedDate,authenticated,checking,checkIssue,checkUpdates,close}:Props&{close:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const text=useRef<HTMLTextAreaElement>(null);
  const [now,setNow]=useState(nowInBeijing);
  const today=now.slice(0,10);
  const from=selectedDate<today?today:selectedDate;
  const [period,setPeriod]=useState<MeetingPeriod>('day');
  const [duration,setDuration]=useState(60);
  const [weekends,setWeekends]=useState(()=>[0,6].includes(new Date(from+'T00:00Z').getUTCDay()));
  const [week,setWeek]=useState(0);
  const [shift,setShift]=useState(0);
  const [picked,setPicked]=useState<string[]>();
  const [notice,setNotice]=useState<{invitation:string;message:string}>();
  const chosen=preview?.chosen??[];
  const first=meetingDay(from,7*week);
  const last=meetingDay(first,6);
  const previous=meetingDay(first,-1);
  const plans=existing.filter(item=>item.date>=previous&&item.date<=last).map(calendarEntry);
  const days=availableDays([...plans,...chosen],{first,now,duration,period,weekends,shift});
  const suggestions=selectSuggestions(days);
  const selection=picked?days.flatMap(d=>d.choices.filter(c=>picked.includes(id(c)))):suggestions;
  const invitation=checking||checkIssue?'':meetingText(selection);

  useLayoutEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  useEffect(()=>{
    function tick() {
      if (!document.hidden) setNow(nowInBeijing());
    }
    const timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',tick);
    };
  },[]);

  function reset(nextShift=0) {
    setPicked(undefined);
    setNotice(undefined);
    setShift(nextShift);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(invitation);
      setNotice({invitation,message:'已复制，可粘贴到聊天中。'});
    } catch {
      text.current?.focus();
      text.current?.select();
      setNotice({invitation,message:'浏览器无法复制，请手动复制上面的文字。'});
    }
  }
  return <dialog className={s.planner} ref={dialog} aria-labelledby="meeting-heading"
    onCancel={e=>{e.preventDefault();close();}}>
    <div className={s.title}>
      <h3 id="meeting-heading"><CalendarClock/>找空档</h3>
      <button type="button" aria-label="关闭找空档" onClick={close}><X/></button>
    </div>
    <div className={s.contents}>
      <div className={s.filters}>
        <label>会面时长
          <select value={duration} onChange={e=>{setDuration(Number(e.target.value));reset();}}>
            {[30,60,90].map(m=><option value={m} key={m}>{m} 分钟</option>)}
          </select>
        </label>
        <label>北京时间
          <select value={period} onChange={e=>{setPeriod(e.target.value as MeetingPeriod);reset();}}>
            <option value="day">上午和下午</option>
            <option value="am">09:00–12:00</option>
            <option value="pm">14:00–18:00</option>
            <option value="evening">19:00–21:00</option>
          </select>
        </label>
        <label className={s.weekends}>
          <input type="checkbox" checked={weekends} onChange={e=>{setWeekends(e.target.checked);reset();}}/>含周末
        </label>
      </div>
      <div className={s.navigation}>
        <button type="button" aria-label="前七天" disabled={week===0} onClick={()=>{setWeek(week-1);reset();}}><ChevronLeft/></button>
        <strong aria-label={label(first)+'至'+label(last)}>
          <span>{label(first)} — {label(last)}</span>
          <span>{first.slice(5).replace('-','/')}–{last.slice(5).replace('-','/')}</span>
        </strong>
        <button type="button" aria-label="后七天" onClick={()=>{setWeek(week+1);reset();}}><ChevronRight/></button>
      </div>
      <div className={s.legend}>
        <span>{!days.some(day=>day.busy.length)?'暂无安排，请核对':authenticated?'按已存计划和勾选项':'只按本页勾选项'}</span>
        <span><i className={s.busy}/>占用</span><span><i className={s.selected}/>已选</span>
      </div>
      <div className={s.days}>
        {days.map(day=><div key={day.date} className={s.day}>
          <div className={s.axis}>
            <time dateTime={day.date}>{day.date.slice(-2)} <span>周{'日一二三四五六'[day.weekday]}</span></time>
            <DayBar day={day} selected={selection.filter(c=>c.date===day.date)}/>
          </div>
          <div className={s.slots}>
            {day.choices.map(slot=>{
              const active=selection.some(c=>id(slot)===id(c));
              return <button type="button" key={id(slot)} aria-label={label(slot.date)+' '+slot.start+'–'+slot.end}
                aria-pressed={active} onClick={()=>{
                  const ids=selection.map(id);
                  setPicked(active?ids.filter(v=>v!==id(slot)):[...ids,id(slot)]);
                  setNotice(undefined);
                }}>
                {active&&<Check/>}{slot.start}–{slot.end}
              </button>;
            })}
            {!day.choices.length&&<span>{day.uncertain?'有待核对的安排':'没有足够时间'}</span>}
          </div>
        </div>)}
      </div>
      <div className={s.tools}>
        <button type="button" disabled={!days.some(d=>d.alternate)} onClick={()=>reset(shift+1)}><RefreshCw/>换一组</button>
        <button type="button" disabled={!suggestions.length} onClick={()=>{setPicked(selection.length?[]:undefined);setNotice(undefined);}}>
          {selection.length?'清空选择':'选推荐时间'}
        </button>
      </div>
      {days.some(d=>d.uncertain)&&<p className={s.tip}>无时刻按整天占用，只有开始时刻按当日余下时间占用。</p>}
      {checking||checkIssue?null:!suggestions.length?<p className={s.tip}>这一周没有符合条件的时段。可缩短会面、换到晚间或查看后七天。</p>:
        selection.length?<label className={s.message}>邀请文字
          <textarea ref={text} readOnly rows={Math.min(selection.length+1,5)} value={invitation}/>
        </label>:<p className={s.tip}>点选上方时段，生成只含时间的邀请。</p>}
    </div>
    <div className={s.footer}>
      {checking?<p className={s.tip} role="status">正在核对最新安排…</p>:checkIssue?<><p className={s.tip} role="alert">{checkIssue}</p>
        <button className={s.copy} type="button" onClick={checkUpdates}>重新核对</button>
      </>:<>
      {selection.length===1?<button className={s.download} onClick={()=>downloadMeeting(selection[0])} type="button">
        <Download/>下载 ICS
      </button>:<span>选中一段可下载日历</span>}
      <button className={s.copy} onClick={copy} disabled={!selection.length} type="button"><Copy/>复制邀请{selection.length?' · '+selection.length:''}</button>
      {notice?.invitation===invitation&&<p className={s.tip} role="status">{notice.message}</p>}
      </>}
    </div>
  </dialog>;
}

export default function WorkspaceCalendarOpenings(props:Props) {
  const [open,setOpen]=useState(false);
  const invalid=props.preview?.problem||props.preview?.chosen.some(row=>row.problem);
  const blocked=props.blocked||!!invalid;
  return <>
    <button type="button" className={s.trigger} aria-haspopup="dialog" disabled={blocked}
      title={invalid?'请先调整清单中有问题的日期和时间。':undefined} onClick={()=>setOpen(true)}>
      <CalendarClock/>找空档
    </button>
    {open&&!blocked&&<Planner {...props} close={()=>setOpen(false)}/>}
  </>;
}
