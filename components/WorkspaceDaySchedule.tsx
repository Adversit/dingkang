'use client';

import {useRef, useState} from 'react';
import {CalendarClock, Check, Undo2} from 'lucide-react';
import {prepareDay, schedulable, type DayPreview} from '@/lib/hub/calendar-day';
import {periods} from '@/lib/hub/calendar-openings';
import {scheduleDurations, type WorkPlan} from '@/lib/hub/workspace-calendar';
import type {useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import type {HubThemeId} from '@/lib/hub/theme';
import s from './WorkspaceDaySchedule.module.css';

type Controller=ReturnType<typeof useWorkspaceCalendar>;
type Preview={months:Controller['months'];duration:number;result:ReturnType<typeof prepareDay>};

const {am,pm}=periods;
const ticks=[am.start,am.end,pm.start,pm.end];
const length=pm.end-am.start;
const minute=(clock:string)=>Number(clock.slice(0,2))*60+Number(clock.slice(3));
const hour=(time:number)=>String(time/60).padStart(2,'0');
const position=(time:number)=>(time-am.start)/length;

function TimeMap({items,busy,theme}:Pick<DayPreview,'items'|'busy'>&{theme:HubThemeId}) {
  const planned=items.map(({start,end})=>({kind:'planned',start:minute(start),end:minute(end)}));
  const spans=[
    ...busy.filter(row=>row.start<pm.end&&row.end>am.start)
      .map(row=>({kind:'busy',start:Math.max(am.start,row.start),end:Math.min(pm.end,row.end)})),
    {kind:'break',start:am.end,end:pm.start},...planned,
  ];

  return <div className={s.map} aria-hidden="true">
    {theme==='kinetic'?<svg className={s.dial} viewBox="0 0 168 168">
      <circle cx="84" cy="84" r="57" pathLength="360" transform="rotate(120 84 84)" strokeDasharray="300 360"/>
      {spans.map(({kind,start,end},i)=><circle key={i} data-span={kind} cx="84" cy="84" r="57"
        pathLength="360" transform={'rotate('+(120+position(start)*300)+' 84 84)'}
        strokeDasharray={(end-start)/length*300+' 360'}/>)}
      {ticks.map(time=>{
        const angle=(120+position(time)*300)*Math.PI/180;
        return <text key={time} x={84+73*Math.cos(angle)} y={89+73*Math.sin(angle)}>{hour(time)}</text>;
      })}
      <text x="84" y="81">{planned.reduce((sum,item)=>sum+item.end-item.start,0)}</text>
      <text x="84" y="104">分钟</text>
    </svg>:<div className={s.ruler}>
      {ticks.map(time=><b key={time} style={{left:position(time)*100+'%'}}>{hour(time)}</b>)}
      <div>{spans.map(({kind,start,end},i)=><i key={i} data-span={kind}
        style={{left:position(start)*100+'%',width:(end-start)/length*100+'%'}}/>)}</div>
    </div>}
    <div className={s.legend}>
      <span data-span="planned">本次排入</span>
      {!!busy.length&&<span data-span="busy">已占用</span>}
      <span data-span="break">午休</span>
    </div>
  </div>;
}

export default function WorkspaceDaySchedule({calendar,plans,theme}:{
  calendar:Controller;plans:WorkPlan[];theme:HubThemeId;
}) {
  const [preview,setPreview]=useState<Preview>();
  const trigger=useRef<HTMLButtonElement>(null);
  const panel=useRef<HTMLElement>(null);
  const durationField=useRef<HTMLSelectElement>(null);
  const {selectedDate,months,dayUndo,canScheduleDay}=calendar;
  const count=plans.filter(schedulable).length;
  const result=preview?.months===months?preview.result:undefined;
  const undo=dayUndo?.date===selectedDate?dayUndo:null;

  function review(duration:number) {
    setPreview({months,duration,result:prepareDay(months,selectedDate,duration)});
    if (!result) requestAnimationFrame(()=>{
      durationField.current?.focus({preventScroll:true});
      panel.current?.scrollIntoView({block:'nearest'});
    });
  }

  function returnToAction() {
    requestAnimationFrame(()=>trigger.current?.focus());
  }

  async function apply(operation:DayPreview['operation']) {
    setPreview(undefined);
    if (await calendar.scheduleDay(operation)) returnToAction();
  }

  if (undo) return <div className={s.schedule} role="group" aria-label="本次排时">
    <div className={s.row}>
      <strong role="status"><Check aria-hidden="true"/>已排 {undo.slots.length} 项</strong>
      <button type="button" ref={trigger} disabled={!canScheduleDay} onClick={()=>void apply(undo)}>
        <Undo2 aria-hidden="true"/>撤销本次排时
      </button>
    </div>
  </div>;
  if (!count||selectedDate<calendar.today) return null;

  return <section className={s.schedule} ref={panel} aria-label="当天待办排时">
    {result?<div className={s.preview}>
      <div className={s.row}>
        <strong>排时预览</strong>
        <label>默认
          <select ref={durationField} aria-label="待办默认时长" disabled={!canScheduleDay}
            value={preview?.duration} onChange={event=>review(Number(event.target.value))}>
            {scheduleDurations.map(value=><option key={value} value={value}>{value} 分钟</option>)}
          </select>
        </label>
      </div>
      {'problem' in result?<p role="alert">{result.problem}</p>:<div className={s.plan}>
        <TimeMap theme={theme} items={result.items} busy={result.busy}/>
        <ol aria-label="建议时间" aria-live="polite">
          {result.items.map(item=><li key={item.id}>
            <strong>{item.start}–{item.end}</strong><span>{item.title}</span>
          </li>)}
        </ol>
      </div>}
      <div className={s.row}>
        <button type="button" onClick={()=>{setPreview(undefined);returnToAction();}}>取消预览</button>
        {'operation' in result&&<button type="button" className={s.submit} disabled={!canScheduleDay}
          onClick={()=>void apply(result.operation)}>确认排入 {count} 项</button>}
      </div>
    </div>:<div className={s.row}>
      <span>{count} 项待办未定时</span>
      <button type="button" ref={trigger} disabled={!canScheduleDay} onClick={()=>review(30)}>
        <CalendarClock aria-hidden="true"/>排好当天
      </button>
      {preview&&<small role="status">日历已变化，请重新预览。</small>}
    </div>}
  </section>;
}
