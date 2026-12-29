'use client';

import {useEffect, useMemo, useState} from 'react';
import {CalendarPlus2, ChevronRight, ListChecks, Undo2} from 'lucide-react';
import {arrangePlans, halfHours, nowInBeijing, type MeetingSlot} from '@/lib/hub/calendar-openings';
import {scheduleDurations} from '@/lib/hub/workspace-calendar';
import {calendarEntry, type ReviewedLine} from '@/lib/hub/calendar-review';
import type {CalendarDraft, useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import type {HubThemeId} from '@/lib/hub/theme';
import WorkspaceClock from './WorkspaceClock';
import s from './WorkspaceCalendarPlanner.module.css';

type Entries=readonly {date:string;title:string}[];
type SlotProps={
  theme:HubThemeId;
  date:string;
  existing:Entries;
  onReserve:(slot:MeetingSlot)=>void;
  disabled:boolean;
};

function dateLabel(day:string,today:string) {
  if (day===today) return '今天';
  const weekday='日一二三四五六'[new Date(day+'T00:00Z').getUTCDay()];
  return (day.slice(0,4)===today.slice(0,4)?'':day.slice(0,4)+'年')+
    Number(day.slice(5,7))+'月'+Number(day.slice(-2))+'日 周'+weekday;
}

export function NextHalfHour({theme,date,existing,onReserve,disabled}:SlotProps) {
  const [now,setNow]=useState(nowInBeijing);
  const [picked,setPicked]=useState('');
  const [notice,setNotice]=useState('');
  const plans=useMemo(()=>existing.map(calendarEntry),[existing]);
  const slots=useMemo(()=>halfHours(plans,date,now),[plans,date,now]);
  const index=Math.max(0,slots.findIndex(slot=>slot.date+slot.start===picked));
  const slot=slots[index];

  useEffect(()=>{
    let timer:number;
    function refresh() {
      clearTimeout(timer);
      if (document.hidden) return;
      setNow(nowInBeijing());
      timer=window.setTimeout(refresh,60_000-Date.now()%60_000);
    }
    document.addEventListener('visibilitychange',refresh);
    timer=window.setTimeout(refresh,60_000-Date.now()%60_000);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  },[]);

  function reserve() {
    const current=nowInBeijing();
    if (slot.date+'T'+slot.start<=current) {
      setNow(current);
      setNotice('刚才的空档已过，请重新选择。');
      return;
    }
    onReserve(slot);
  }

  function next() {
    const item=slots[(index+1)%slots.length];
    setPicked(item.date+item.start);
    setNotice('');
  }

  if (!slot) return <p className={s.note} role="status">七天内的白天没有连续半小时，可在「找空档」选晚上。</p>;
  return <section className={s.slot} aria-label="半小时空档" data-clock={theme}>
    <WorkspaceClock theme={theme} start={slot.start}/>
    <div className={s.stamp} aria-live="polite" aria-atomic="true">
      <time dateTime={slot.date}>{dateLabel(slot.date,now.slice(0,10))} · 空档</time>
      <strong>{slot.start}–{slot.end}</strong>
    </div>
    <div className={s.slotButtons}>
      <button type="button" className={s.reserve} disabled={disabled} onClick={reserve}>
        <CalendarPlus2 aria-hidden="true"/>预留半小时
      </button>
      {slots.length>1&&<button type="button" className={s.next} aria-label="换个空档" title="换个空档"
        onClick={next} disabled={disabled}><ChevronRight aria-hidden="true"/></button>}
    </div>
    {notice&&<small role="status">{notice}</small>}
  </section>;
}

type ArrangeProps={
  rows:ReviewedLine[];
  existing:Entries;
  draft:CalendarDraft;
  setDraft:ReturnType<typeof useWorkspaceCalendar>['setDraft'];
  disabled:boolean;
};

export function PlanTimes({rows,existing,draft,setDraft,disabled}:ArrangeProps) {
  const [duration,setDuration]=useState(30);
  const [alert,setAlert]=useState<{draft:CalendarDraft;problem:string;canMove?:boolean}>();
  const issue=alert?.draft===draft?alert:undefined;
  const chosen=rows.filter(row=>row.checked);
  const auto=draft.arrangement;

  function arrange(later=false) {
    const result=arrangePlans(rows,existing.map(calendarEntry),{now:nowInBeijing(),duration,edits:draft.edits,later});
    if ('problem' in result) {
      setAlert({draft,...result});
      return;
    }
    setAlert(undefined);
    const arrangement=auto?{...result,edits:{...auto.edits,...result.edits}}:result;
    setDraft({...draft,arrangement,downloaded:false});
  }

  const active=chosen.filter(row=>auto?.edits[row.key]&&!draft.edits?.[row.key]);
  const canFill=chosen.some(row=>!row.slot&&!draft.edits?.[row.key])&&
    !chosen.some(row=>!!row.problem||row.context);
  if (!auto&&!canFill) return null;
  return <div className={s.controls} data-applied={!!auto}>
    {auto&&<>
      <strong role="status"><ListChecks aria-hidden="true"/>{active.length?'已排 '+active.length+' 项':'已调整清单'}</strong>
      <button type="button" disabled={disabled} onClick={()=>setDraft({...draft,arrangement:undefined,downloaded:false})}>
        <Undo2 aria-hidden="true"/>撤回排时
      </button>
    </>}
    {canFill&&<><label>默认
      <select value={duration} aria-label="默认时长" disabled={disabled} onChange={event=>{
        setDuration(Number(event.target.value));
        setAlert(undefined);
      }}>
        {scheduleDurations.map(value=><option key={value} value={value}>{value} 分钟</option>)}
      </select>
    </label>
    <button disabled={disabled} type="button" onClick={()=>arrange()}><ListChecks aria-hidden="true"/>{auto?'接着排':'排进空档'}</button>
    {issue?<div className={s.issue} role="alert">
      <span>{issue.problem}</span>
      {issue.canMove&&<button type="button" disabled={disabled} onClick={()=>arrange(true)}>允许顺延到工作日</button>}
    </div>:<small>{auto?'保留已排与手动改动，继续安排未定时的项目。':'优先用写明的时长，自动避开午休和已有安排。'}</small>}</>}
  </div>;
}
