'use client';

import {useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';
import {CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, Download,
  History, Moon, Pencil, RefreshCw, Search, Trash2, X} from 'lucide-react';
import {buildMonthGrid, calendarTarget, formatDateHeading, formatMonthHeading, getAllPlans, getAllRecords,
  getDayItems, monthKeyOf, type CalendarCell, type WorkPlan} from '@/lib/hub/workspace-calendar';
import {chronologicalPlans} from '@/lib/hub/calendar-day';
import {calendarEntry} from '@/lib/hub/calendar-review';
import type {useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import type {HubThemeId} from '@/lib/hub/theme';
import WorkspaceCalendarComposer, {CalendarFields,composerReview,downloadCalendar,statusText} from './WorkspaceCalendarComposer';
import WorkspaceDaySchedule from './WorkspaceDaySchedule';
import WorkspaceCalendarOpenings from './WorkspaceCalendarOpenings';
import styles from './WorkspaceCalendar.module.css';

type Controller = ReturnType<typeof useWorkspaceCalendar>;
type EntryKind = 'plan'|'record';
const weekdays = ['一','二','三','四','五','六','日'];

function shiftedDate(date:string, n:number) {
  return new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}

// The second day points to the same saved plan. It never gets a new id or completion counter.
function overnightPlans(plans:WorkPlan[]) {
  const dates=new Map<string,{plan:WorkPlan;end:string;title:string}[]>();
  for (const plan of plans) {
    const {slot}=calendarEntry(plan);
    if (!slot?.nextDay||slot.end==='00:00') continue;
    const date=shiftedDate(plan.date,1);
    const carry=dates.get(date)??[];
    carry.push({plan,end:slot.end,title:slot.title});
    dates.set(date,carry);
  }
  return dates;
}

type DatesProps = {
  nights:ReturnType<typeof overnightPlans>;
  calendar: Controller;
  choose: (date:string)=>boolean;
  locked: boolean;
};

function Dates({calendar,choose,locked,nights}:DatesProps) {
  const {currentMonth,months,selectedDate,today}=calendar;
  const [expanded,setExpanded]=useState(false);
  const month=buildMonthGrid(currentMonth);
  const current=currentMonth===monthKeyOf(selectedDate) ? month : buildMonthGrid(monthKeyOf(selectedDate));
  const start=Math.floor(current.findIndex(cell=>cell.date===selectedDate)/7)*7;
  const week=current.slice(start,start+7);

  function move(event:KeyboardEvent<HTMLButtonElement>,cell:CalendarCell,weekly:boolean) {
    const step={ArrowRight:1,ArrowLeft:-1,ArrowUp:-7,ArrowDown:7}[event.key];
    if (!step || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const next=shiftedDate(cell.date,step);
    const grid=event.currentTarget.parentElement!;
    if (choose(next)) requestAnimationFrame(()=>{
      grid.querySelector<HTMLButtonElement>('[data-date="'+next+'"]')?.focus();
    });
    if (weekly && expanded) setExpanded(false);
  }

  function day(cell:CalendarCell, index:number, weekly:boolean) {
    const items=getDayItems(months,cell.date);
    const continued=nights.get(cell.date)?.length;
    const total=items.plans.length;
    const done=items.plans.filter(item=>item.status==='done').length;
    const isActive=cell.date===selectedDate;
    const focusable=isActive || (!weekly && currentMonth!==monthKeyOf(selectedDate) && cell.inCurrentMonth && cell.day===1);
    return <button type="button" key={cell.date} tabIndex={focusable?0:-1} disabled={locked}
      aria-label={formatDateHeading(cell.date)+'，'+total+'项计划，'+items.records.length+'条记录'+(continued?'，前日延续'+continued+'项':'')}
      data-outside={!cell.inCurrentMonth} data-date={cell.date}
      aria-pressed={isActive} aria-current={cell.date===today?'date':undefined}
      onKeyDown={event=>move(event,cell,weekly)}
      onClick={()=>{if (choose(cell.date) && !weekly) setExpanded(false);}}>
      {weekly&&<span>周{weekdays[index]}</span>}
      <b style={{'--day-progress':(total ? 100*done/total : 0)+'%'} as CSSProperties}>{cell.day}</b>
      <i aria-hidden="true" data-night={!!continued} data-plan={!!total||!!continued} data-record={!!items.records.length} data-done={!!total&&total===done}/>
      {weekly&&<small>{continued?'跨日'+continued+'项':total ? done+' / '+total+' 项' : items.records.length ? items.records.length+' 条记录' : ''}</small>}
    </button>;
  }

  return <div className={styles.dates} data-expanded={expanded} data-calendar-surface="true">
    <div className={styles.week}>
      <div className={styles.weekDays}>{week.map((cell,i)=>day(cell,i,true))}</div>
      <div className={styles.weekNav}>
        <button type="button" aria-label="上一周" disabled={locked} onClick={()=>choose(shiftedDate(selectedDate,-7))}><ChevronLeft/><span>上周</span></button>
        <button type="button" aria-controls="calendar-days" aria-expanded={expanded}
          onClick={()=>{if (!expanded) calendar.selectDate(selectedDate);setExpanded(!expanded);}}>
          {expanded?'收起月历':'展开月历'}<ChevronDown/>
        </button>
        <button type="button" aria-label="下一周" disabled={locked} onClick={()=>choose(shiftedDate(selectedDate,7))}><span>下周</span><ChevronRight/></button>
      </div>
    </div>
    <div className={styles.month} id="calendar-days">
      <div className={styles.monthNav}>
        <button type="button" aria-label="上一月" disabled={locked} onClick={()=>calendar.stepMonth(-1)}><ChevronLeft/></button>
        <h3>{formatMonthHeading(currentMonth)}</h3>
        <button type="button" aria-label="下一月" disabled={locked} onClick={()=>calendar.stepMonth(1)}><ChevronRight/></button>
      </div>
      <div className={styles.days}>{weekdays.map(w=><span key={w}>{w}</span>)}
        {month.map((cell,i)=>day(cell,i,false))}
      </div>
    </div>
  </div>;
}

function CalendarComparison({conflict}:{conflict:NonNullable<Controller['conflict']>}) {
  const {operation,latest,sourceDraft}=conflict;
  if (operation.type==='create-plans'||operation.type==='schedule-day') return null;
  const remote=calendarTarget(latest.months,operation);
  const proposed='input' in operation?operation.input:undefined;
  const editing=sourceDraft?.mode==='edit'||(operation.type==='upsert-plan'&&operation.input.sourceDate);
  if (!remote&&proposed&&!editing) return null;

  function version(label:string,value:Pick<WorkPlan,'date'|'title'|'note'>&Partial<Pick<WorkPlan,'status'>>|undefined,empty:string) {
    return <div>
      <dt>{label}</dt>
      <dd>{value?<><strong>{value.title}</strong>
        <small><time dateTime={value.date}>{value.date}</time>{value.status?' · '+statusText[value.status]:''}</small>
        {value.note&&<details><summary>备注</summary><p>{value.note}</p></details>}
      </>:empty}</dd>
    </div>;
  }
  return <dl className={styles.versions} aria-label="冲突内容">
    {version('云端',remote,proposed?'这条安排已删除，重新应用会恢复它。':'这条安排已删除。')}
    {version('本次',proposed,'删除这条安排')}
  </dl>;
}

function Feedback({calendar}:{calendar:Controller}) {
  const {error,conflict,readError,series,saving,loading}=calendar;
  const decision=useRef<HTMLDivElement>(null);
  const needsDecision=!!(conflict||calendar.pendingDay||readError||(error&&!calendar.draft));
  useLayoutEffect(()=>{
    if (!needsDecision) return;
    decision.current?.focus({preventScroll:true});
    decision.current?.scrollIntoView({block:'nearest'});
  },[needsDecision,error,readError]);
  if (readError) return <div role="alert" className={styles.alert} ref={decision} tabIndex={-1}>
    <p>{readError}</p>
    <button type="button" disabled={loading||saving} className={styles.outline} onClick={()=>void calendar.reload()}>重新读取日历</button>
  </div>;
  if (!error && calendar.delayedCheck) return <p className={styles.tip} role="status">另一页有更新，结束编辑后将核对日历。</p>;
  if (!error && calendar.checkIssue) return <div role="alert" className={styles.alert}>
    <p>{calendar.checkIssue}</p>
    <button className={styles.outline} type="button" disabled={!calendar.canCheck} onClick={calendar.checkUpdates}>重新核对</button>
  </div>;
  if (!error) return null;
  return <div role="alert" className={styles.alert} ref={decision} tabIndex={-1}>
    <p>{error}</p>
    {conflict&&<CalendarComparison conflict={conflict}/>}
    <div className={styles.actions}>
      {conflict?<><button type="button" className={styles.outline} disabled={saving||loading}
        onClick={calendar.resolveConflictAdoptCloud}>{series?'载入云端，重新核对清单':'重新载入云端'}</button>
        {calendar.resolveConflictOverwrite?<button type="button" className={styles.primary} disabled={saving||loading}
          onClick={()=>void calendar.resolveConflictOverwrite?.()}>在最新版上重新应用本次修改</button>
          :conflict.operation.type!=='schedule-day'&&<p>部分计划已在别处改动，先对照最新内容。</p>}
      </>:calendar.retryFailedOperation&&<button type="button" className={styles.outline} disabled={saving||loading}
        onClick={()=>void calendar.retryFailedOperation?.()}>重试</button>}
      {calendar.pendingDay&&<button type="button" className={styles.outline} disabled={saving||loading}
        onClick={()=>void calendar.reload()}>重新读取日历</button>}
    </div>
  </div>;
}

function Entries({calendar,locked,kind,data}: {
  calendar:Controller;locked:boolean;kind:EntryKind;data:ReturnType<typeof getDayItems>;
}) {
  const {draft,selectedDate}=calendar;
  const entries=kind==='plan'?data.plans:data.records;
  const editing=draft?.mode==='edit'&&draft.kind===kind?draft:null;
  if (!entries.length&&!editing) return null;
  const done=data.plans.filter(item=>item.status==='done').length;
  const detached=editing&&!entries.some(item=>item.id===editing.id);
  const editor=editing&&<li key={editing.id}>
    {detached&&<p className={styles.tip}>原条目已改期或删除，仍保留你的编辑。</p>}
    <form className={styles.edit} onSubmit={e=>{e.preventDefault();if (!locked) void calendar.submitDraft();}}>
      <fieldset disabled={locked}>
        <label>标题<input autoFocus data-calendar-quick-add required maxLength={120} value={editing.title}
          onChange={e=>calendar.setDraft({...editing,title:e.target.value})}/></label>
        <CalendarFields draft={editing} calendar={calendar}/>
        <div className={styles.actions}>
          <button type="button" onClick={()=>{calendar.setDraft(null);calendar.setError('');}}>取消</button>
          <button className={styles.primary} type="submit">保存</button>
        </div>
      </fieldset>
    </form>
  </li>;

  return <section className={styles.items}>
    <h4>{kind==='plan'?'工作计划':'工作记录'}
      <small>{kind==='plan'?'已完成 '+done+' / '+entries.length:entries.length+' 条'}</small>
    </h4>
    <ul>{detached&&editor}{entries.map(item=>{
      const plan=kind==='plan'?item as WorkPlan:null;
      if (editing?.id===item.id) return editor;

      const completed=plan?.status==='done';
      return <li className={styles.entry} key={item.id}>
        {plan&&<button type="button" className={styles.check} aria-pressed={completed}
          disabled={locked} aria-label={'将 '+item.title+' 标为'+(completed?'待办':'已完成')}
          onClick={()=>void calendar.cyclePlanStatus(plan,completed?'todo':'done')}>
          {completed?<Check/>:plan.status==='in_progress'?<Clock3/>:<Circle/>}
        </button>}
        <div className={styles.entryBody}>
          <strong data-done={completed}>{item.title}</strong>
          {plan&&<small>{statusText[plan.status]}</small>}
          {item.note&&<details><summary>备注</summary><p>{item.note}</p></details>}
        </div>
        <div className={styles.tools}>
          <button type="button" disabled={locked} aria-label={'改期或编辑 '+item.title} onClick={()=>{
            const dirty=draft&&(draft.mode==='edit'||draft.title.trim()||draft.note.trim()||draft.date!==selectedDate||
              (draft.kind==='plan'&&draft.status!=='todo'));
            if (dirty&&!confirm('放弃当前输入并编辑这条日程？')) return;
            if (plan) calendar.openEditPlan(plan);
            else calendar.openEditRecord(item);
          }}><Pencil/></button>
          <button type="button" disabled={locked} aria-label={'删除 '+item.title}
            onClick={()=>{if (confirm('确认删除「'+item.title+'」？')) void (plan?calendar.removePlan(plan):calendar.removeRecord(item));}}><Trash2/></button>
        </div>
      </li>;
    })}</ul>
  </section>;
}

const pageSize=40;

function Timeline({calendar,plans,go,close}:{calendar:Controller;plans:WorkPlan[];go:(date:string)=>void;close:()=>void}) {
  const [filter,setFilter]=useState('');
  const [page,setPage]=useState(0);
  const query=filter.trim().toLowerCase();
  const {timelineTab:tab,months}=calendar;
  const list=useMemo(()=>tab==='recent'?getAllRecords(months):
    plans.filter(item=>tab==='done'?item.status==='done':item.status!=='done'),[tab,months,plans]);
  const filtered=useMemo(()=>query?list.filter(item=>
    [item.date,item.title,item.note].some(text=>text.toLowerCase().includes(query))):list,[list,query]);
  const pages=Math.ceil(filtered.length/pageSize);
  const current=Math.min(page,Math.max(0,pages-1));
  const start=current*pageSize;

  return <section id="calendar-history" className={styles.history} data-calendar-surface="true">
    <div className={styles.historyHead}>
      <div className={styles.tabs} role="group" aria-label="历史筛选">
        {(['upcoming','done','recent'] as const).map((id,index)=><button type="button" key={id}
          aria-pressed={tab===id} onClick={()=>{setPage(0);calendar.setTimelineTab(id);}}>{['待完成','已完成','工作记录'][index]}</button>)}
      </div>
      <label className={styles.search}><Search/><input type="search" autoFocus onKeyDown={e=>{if(e.key==='Escape'&&!filter) close();}}
        placeholder="查标题、备注或日期" aria-label="搜索日历" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}/></label>
    </div>
    <div className={styles.results}>
      <span aria-live="polite">{pages>1?(start+1)+'–'+Math.min(start+pageSize,filtered.length)+' / ':''}{filtered.length} 项</span>
      {pages>1&&<>
        <button type="button" aria-label="历史上一页" disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeft/></button>
        <button type="button" aria-label="历史下一页" disabled={current+1>=pages} onClick={()=>setPage(current+1)}><ChevronRight/></button>
      </>}
      <button type="button" disabled={!calendar.canCheck||calendar.checking} onClick={calendar.checkUpdates}>
        <RefreshCw/>{calendar.checking?'核对中':'核对云端'}
      </button>
    </div>
    {filtered.length?<ul key={tab+':'+current+':'+query}>{filtered.slice(start,start+pageSize).map(item=><li key={item.id}><button type="button"
      onClick={()=>go(item.date)}><time dateTime={item.date}>{item.date}</time><span>{item.title}</span><ChevronRight/></button></li>)}</ul>:
      <p className={styles.tip}>{query?'没有匹配的日程，试试更短的词。':'这里还没有条目。'}</p>}
  </section>;
}

export default function WorkspaceCalendar({calendar,theme,authenticated,onSignIn,signInLabel}:{
  calendar:Controller;
  theme:HubThemeId;
  authenticated:boolean;
  onSignIn:()=>void;
  signInLabel?:string;
}) {
  const [historyOpen,setHistoryOpen]=useState(false);
  const historyRef=useRef<HTMLButtonElement>(null);
  const agendaRef=useRef<HTMLHeadingElement>(null);
  const {selectedDate,today,months,draft,saving,loading,saveNotice,conflict,series,readError}=calendar;
  const locked=!!(saving||loading||conflict||series||calendar.pendingDay);
  const day=useMemo(()=>{
    const items=getDayItems(months,selectedDate);
    return {...items,plans:chronologicalPlans(items.plans)};
  },[months,selectedDate]);
  const all=useMemo(()=>getAllPlans(months),[months]);
  const review=composerReview(calendar,all);
  const nights=useMemo(()=>overnightPlans(all),[all]);
  const carried=nights.get(selectedDate);
  const other=useMemo(()=>{
    const waiting=all.filter(p=>p.status!=='done'&&p.date!==selectedDate&&!carried?.some(row=>row.plan===p));
    return [...waiting.filter(p=>p.date>=today),...waiting.filter(p=>p.date<today).reverse()].slice(0,3);
  },[all,selectedDate,today,carried]);
  const hasDay=carried||day.records.length||day.plans.length||draft?.mode==='edit';

  function choose(date:string) {
    if (locked) return false;
    if (date!==selectedDate&&draft?.mode==='edit') {
      if (!confirm('放弃当前编辑并切换日期？')) return false;
      calendar.setDraft(null);
      calendar.setError('');
    }
    if (draft?.mode==='create'&&draft.date===selectedDate&&date!==selectedDate) {
      calendar.setDraft({...draft,date,downloaded:false,arrangement:undefined});
    }
    calendar.selectDate(date);
    return true;
  }

  function visit(date:string) {
    if (!choose(date)) return;
    setHistoryOpen(false);
    requestAnimationFrame(()=>{
      agendaRef.current?.focus({preventScroll:true});
      agendaRef.current?.scrollIntoView({block:'nearest'});
    });
  }

  return <section className={styles.workspace} aria-label="个人工作台与日历" id="workspace-calendar">
    <header className={styles.header}>
      <div className={styles.heading}><CalendarDays/><h2 aria-label="工作空间日历"><span>工作空间</span>日历</h2></div>
      <div className={styles.headerActions}>
        <button type="button" disabled={locked} onClick={()=>choose(today)}>今天</button>
        <WorkspaceCalendarOpenings key={calendar.ownerKey} existing={all} preview={review.preview}
          authenticated={authenticated} selectedDate={selectedDate}
          checking={calendar.checking} checkIssue={calendar.checkIssue} checkUpdates={calendar.checkUpdates}
          blocked={locked||!!readError||draft?.mode==='edit'||(review.kind==='plan'&&!review.quick&&!!review.text.trim())}/>
        {authenticated&&<button ref={historyRef} type="button" aria-expanded={historyOpen} aria-controls="calendar-history"
          onClick={()=>setHistoryOpen(!historyOpen)}>{historyOpen?<X/>:<History/>}历史总览</button>}
      </div>
    </header>
    {authenticated&&historyOpen&&!readError&&<Timeline key={calendar.ownerKey} calendar={calendar} plans={all} go={visit}
      close={()=>{setHistoryOpen(false);historyRef.current?.focus();}}/>}
    <div className={styles.grid} data-personal={authenticated}>
      <div className={styles.rail}>
        <Dates calendar={calendar} nights={nights} locked={locked} choose={choose}/>
        {authenticated&&!!other.length&&<aside className={styles.next} aria-label="其他日期的待办">
          <h3>其他待办</h3>
          {other.map(plan=><div key={plan.id}>
            <button type="button" disabled={locked} onClick={()=>visit(plan.date)}>
              <time dateTime={plan.date}>{plan.date.slice(5).replace('-','月')}日</time>
              <span>{plan.title}</span>
            </button>
            <button type="button" disabled={locked||!!readError} aria-label={'完成 '+plan.title}
              onClick={()=>void calendar.cyclePlanStatus(plan,'done')}><Check/></button>
          </div>)}
        </aside>}
      </div>

      <div className={styles.agenda}>
        <div className={styles.compose} data-calendar-surface="true">
          <div className={styles.dateHead}>
            <h3 tabIndex={-1} ref={agendaRef}><time dateTime={selectedDate}>{formatDateHeading(selectedDate)}</time></h3>
            <span role="status" className={styles.status}>{loading?'正在读取…':saving?'保存中…':calendar.checking?'核对中…':saveNotice||'北京时间'}</span>
          </div>
          <Feedback calendar={calendar}/>
          <WorkspaceCalendarComposer calendar={calendar} theme={theme} existing={all} authenticated={authenticated} review={review} onSignIn={onSignIn} signInLabel={signInLabel}/>
        </div>
        {authenticated&&!loading&&!readError&&<div className={styles.list} data-calendar-surface="true">
          {carried&&<section aria-label="前日延续" className={styles.carry}>
            {carried.map(({plan,end,title})=><button key={plan.id} type="button" disabled={locked}
              onClick={()=>visit(plan.date)}>
              <Moon aria-hidden="true"/>
              <span><small>前日延续 · 至 <time dateTime={selectedDate+'T'+end+'+08:00'}>{end}</time></small>
                <strong>{title}</strong></span>
              {plan.status==='done'&&<small>已完成</small>}
              <ChevronRight aria-hidden="true"/>
            </button>)}
          </section>}
          {hasDay?<>
            <WorkspaceDaySchedule key={selectedDate} theme={theme} calendar={calendar} plans={day.plans}/>
            <Entries data={day} calendar={calendar} locked={locked} kind="plan"/>
            <Entries data={day} calendar={calendar} locked={locked} kind="record"/>
            {!!day.plans.length&&<button type="button" className={styles.exportDay}
              title="下载本日计划，识别出的时刻按北京时间导入" onClick={()=>downloadCalendar(day.plans)}>
              <Download/>下载当天计划</button>}
          </>:<p className={styles.tip}>{other.length?'当天没有安排，可从其他待办跳到对应日期。':'当天没有安排。'}</p>}
        </div>}
      </div>
    </div>
  </section>;
}
