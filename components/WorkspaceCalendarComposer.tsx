'use client';

import {useRef, useState, type FormEvent} from 'react';
import {Check, Clock3, Download, Edit3, LogIn, Plus, SlidersHorizontal, X} from 'lucide-react';
import {parseCalendarNote} from '@/lib/hub/calendar-intent';
import {calendarEntry, reviewCalendar, type CalendarEdit, type ReviewedLine} from '@/lib/hub/calendar-review';
import {saveCalendarFile} from '@/lib/hub/calendar-download';
import {calendarFile} from '@/lib/hub/calendar-file';
import type {MeetingSlot} from '@/lib/hub/calendar-openings';
import type {HubThemeId} from '@/lib/hub/theme';
import {NextHalfHour,PlanTimes} from './WorkspaceCalendarPlanner';
import {createEntryId, formatDateHeading, type PlanStatus} from '@/lib/hub/workspace-calendar';
import type {CalendarDraft, useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import styles from './WorkspaceCalendar.module.css';

type Controller = ReturnType<typeof useWorkspaceCalendar>;
type Entry = {date:string; title:string};

export const statusText = {todo:'待办',in_progress:'进行中',done:'已完成'};

export function downloadCalendar(items:readonly Entry[]) {
  const body=calendarFile(items.map(calendarEntry),createEntryId('plan'));
  saveCalendarFile(body,'日程-'+items[0].date);
}

function fieldsDate(date:string, today:string) {
  const full=formatDateHeading(date);
  return date.slice(0,4)===today.slice(0,4) ? full.slice(5) : full;
}

export function CalendarFields({draft,calendar}:{draft:CalendarDraft;calendar:Controller}) {
  return <div className={styles.fields}>
    <label>日期<input type="date" required value={draft.date}
      onChange={e=>calendar.setDraft({...draft,date:e.target.value})}/></label>
    {draft.kind==='plan'&&<label>状态<select value={draft.status}
      onChange={e=>calendar.setDraft({...draft,status:e.target.value as PlanStatus})}>
      {Object.entries(statusText).map(([id,text])=><option value={id} key={id}>{text}</option>)}
    </select></label>}
    <label className={styles.wide}>备注<textarea rows={2} maxLength={1000} value={draft.note}
      onChange={e=>calendar.setDraft({...draft,note:e.target.value})}/></label>
  </div>;
}

function Sending({calendar}:{calendar:Controller}) {
  const {series,today}=calendar;
  if (!series) return null;
  return <section className={styles.sending} aria-label="本次保存">
    <p role="status">{calendar.saving?'正在保存':'待核对'} {series.plans.length} 项计划</p>
    <ol>{series.plans.map(plan=><li key={plan.id}>
      <span>{fieldsDate(plan.date,today)}</span><strong>{plan.title}</strong>
    </li>)}</ol>
    {!calendar.saving&&<div className={styles.actions}>
      {!calendar.conflict&&<button type="button" disabled={calendar.loading} onClick={()=>void calendar.reviewSaved()}>核对云端与清单</button>}
      <button type="button" onClick={()=>downloadCalendar(series.plans)}><Download/>下载本次清单</button>
      {!calendar.conflict&&<button type="button" disabled={calendar.loading} onClick={()=>{
        if (confirm('停止这次排期并清空本页草稿？如果云端已经保存，日程会保留。')) calendar.stopSeries();
      }}>停止排期</button>}
    </div>}
  </section>;
}

type ReviewProps = {
  rows:ReviewedLine[];
  today:string;
  blocked:boolean;
  draft:CalendarDraft;
  setDraft:Controller['setDraft'];
  selectSource:(row:ReviewedLine, focus:boolean)=>void;
};

function ReviewList({rows,today,blocked,draft,setDraft,selectSource}:ReviewProps) {
  const [editing,setEditing]=useState('');
  function revise(row:ReviewedLine,edit?:CalendarEdit) {
    const edits={...draft.edits};
    if (edit) edits[row.key]=edit;
    else delete edits[row.key];
    setDraft({...draft,edits,downloaded:false});
  }

  return <ol>{rows.map((row,index)=>{
    const label='第'+(index+1)+'项';
    const active=row.key===editing;
    const {edit,suggested,slot,rollover}=row;
    return <li key={row.key} data-invalid={!!row.problem} data-chosen={row.checked} data-line={index+1}>
      <label>
        <input type="checkbox" aria-label={'选择'+label} checked={row.checked} disabled={blocked}
          onChange={e=>setDraft({...draft,choices:{...draft.choices,[row.key]:e.target.checked},downloaded:false})}/>
        <span>
          {row.date&&<time dateTime={row.date}>{fieldsDate(row.date,today)}</time>}
          {slot&&<b className={styles.clock}>{slot.start}{slot.end&&'–'+(slot.nextDay?'次日':'')+slot.end}</b>}
          <strong>{slot?.title??row.title}</strong>
          {row.duplicate&&<small>{row.duplicate==='existing'?'当天已有此计划':'清单中已出现'}</small>}
          {row.context&&!row.checked&&<small>通知说明，默认不加入</small>}
          {row.problem&&!rollover&&<small role="alert">{row.problem}</small>}
        </span>
      </label>
      <button type="button" aria-label={'修改'+label} aria-expanded={active} disabled={blocked}
        onClick={()=>{selectSource(row,false);setEditing(active?'':row.key);}}><Edit3/></button>
      {rollover&&<div className={styles.collision}>
        <span role="alert"><Clock3 aria-hidden="true"/>{row.problem}</span>
        <button type="button" disabled={blocked} onClick={()=>revise(row,rollover)}>
          确认到次日 {rollover.end}
        </button>
      </div>}
      {row.collision&&<div className={styles.collision}>
        <span><Clock3 aria-hidden="true"/>{row.collision}</span>
        {suggested&&<button type="button" disabled={blocked} onClick={()=>revise(row,suggested)}>
          顺延至 {suggested.start}–{suggested.end}
        </button>}
      </div>}
      {active&&<fieldset className={styles.lineEditor} disabled={blocked}>
        <legend>调整{label}</legend>
        <label>事项<input autoFocus value={edit.title} maxLength={120}
          onChange={e=>revise(row,{...edit,title:e.target.value})}/></label>
        <label>日期<input type="date" value={edit.date}
          onChange={e=>revise(row,{...edit,date:e.target.value})}/></label>
        <label>开始<input type="time" value={edit.start}
          onChange={e=>revise(row,{...edit,start:e.target.value})}/></label>
        <label>结束<input type="time" value={edit.end}
          onChange={e=>revise(row,{...edit,end:e.target.value,nextDay:!!e.target.value&&edit.nextDay})}/></label>
        {edit.end&&<label className={styles.tomorrow}>
          <input type="checkbox" checked={!!edit.nextDay} disabled={!edit.start}
            onChange={e=>revise(row,{...edit,nextDay:e.target.checked})}/>次日结束
        </label>}
        <div className={styles.actions}>
          <button type="button" onClick={()=>selectSource(row,true)}>查看原文</button>
          {draft.edits?.[row.key]&&<button type="button" onClick={()=>revise(row)}>还原</button>}
          <button type="button" className={styles.outline} onClick={()=>setEditing('')}>收起</button>
        </div>
      </fieldset>}
    </li>;
  })}</ol>;
}

type Props = {
  calendar:Controller;
  theme:HubThemeId;
  existing:readonly Entry[];
  authenticated:boolean;
  review:ReturnType<typeof composerReview>;
  onSignIn:()=>void;
  signInLabel?:string;
};

export function composerReview({draft,selectedDate,today}:Controller,existing:readonly Entry[]) {
  const kind=draft?.kind??'plan';
  const text=draft?.title??'';
  const manual=!!draft?.manual;
  const hasDetails=!!draft && (draft.date!==selectedDate || !!draft.note.trim() ||
    (draft.kind==='plan'&&draft.status!=='todo'));
  const quick=kind==='plan'&&!manual&&!hasDetails;
  const preview=quick ? reviewCalendar(parseCalendarNote(text,today,draft?.date||selectedDate),
    existing,draft?.choices,draft?.edits,draft?.arrangement) : null;
  return {kind,text,manual,hasDetails,quick,preview};
}

export default function WorkspaceCalendarComposer({calendar,theme,existing,authenticated,review,onSignIn,signInLabel='登录工作空间'}:Props) {
  const {draft,series,selectedDate,today,loading,saving,conflict,readError}=calendar;
  const input=useRef<HTMLTextAreaElement>(null);
  const {kind,text,manual,hasDetails,quick,preview}=review;
  const blocked=!!(loading||saving||conflict||calendar.pendingDay);
  const readOnly=!!readError;
  const showPreview=!!(preview && (preview.assisted||draft?.fromSearch||(!authenticated&&text.trim())));
  const chosen=preview?.chosen??[];
  const canUse=!!chosen.length&&!preview?.problem&&chosen.every(row=>!row.problem);
  const overlaps=chosen.filter(row=>row.collision).length;
  const timed=chosen.filter(row=>row.slot).length;
  const first=preview?.rows[0];

  function begin(next:CalendarDraft['kind']) {
    if (blocked||draft?.kind===next) return;
    if (draft?.kind==='plan' && draft.status!=='todo' &&
        !confirm('转为记录后会保留标题和备注，并去掉计划状态。继续吗？')) return;
    const date=draft?.date||selectedDate;
    if (next==='record') calendar.openNewRecord(date);
    else calendar.openNewPlan(date);
    if (draft) calendar.setDraft(fresh=>fresh ? {...fresh,title:draft.title,note:draft.note,manual:draft.manual} : null);
  }

  function change(value:string) {
    if (!draft) begin(kind);
    calendar.setDraft(current=>current ? {...current,title:value,downloaded:false,arrangement:undefined,fromSearch:false} : null);
    if (calendar.error&&!conflict) calendar.setError('');
  }

  function reserve(slot:MeetingSlot) {
    const label='专注';
    const text=slot.start+'–'+slot.end+' '+label;
    input.current?.focus({preventScroll:true});
    calendar.selectDate(slot.date);
    calendar.openNewPlan(slot.date,text);
    requestAnimationFrame(()=>{
      input.current?.setSelectionRange(text.length-label.length,text.length);
      input.current?.scrollIntoView({block:'nearest'});
    });
  }

  function toggleManual() {
    if (!draft) begin(kind);
    calendar.setDraft(current=>{
      if (!current) return null;
      if (current.manual) return {...current,manual:false};
      const line=first && !first.problem ? {date:first.date,title:first.title} : {};
      return {...current,...line,manual:true,choices:undefined,edits:undefined,arrangement:undefined,fromSearch:false};
    });
  }

  function selectSource(row:ReviewedLine, focus:boolean) {
    const field=input.current!;
    if (focus) field.focus();
    field.setSelectionRange(row.start,row.end);
  }

  function cancel() {
    calendar.setDraft(null);
    calendar.setError('');
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!authenticated || blocked || readOnly || showPreview || !text.trim()) return;
    void calendar.submitDraft();
  }

  if (series) return <Sending calendar={calendar}/>;
  if (draft?.mode==='edit') return null;
  return <form className={styles.quick} onSubmit={submit}>
    {authenticated?<div className={styles.composeHead}>
      <div className={styles.tabs} role="group" aria-label="新增类型">
        {(['plan','record'] as const).map(k=><button key={k} type="button" aria-pressed={kind===k}
          disabled={blocked} onClick={()=>begin(k)}>{k==='plan'?'计划':'记录'}</button>)}
      </div>
      {(!showPreview || preview!.rows.length===1)&&<button type="button" aria-expanded={manual}
        disabled={blocked} onClick={toggleManual}>
        <SlidersHorizontal/>{manual?'收起选项':kind==='record'||hasDetails?'日期与备注':'手动填写'}
      </button>}
    </div>:<div className={styles.composeHead}>
      <strong>本机排期</strong>
      <button type="button" onClick={onSignIn} disabled={blocked}><LogIn/>{signInLabel}</button>
    </div>}
    <textarea ref={input} rows={quick?2:1} required autoComplete="off"
      data-calendar-quick-add aria-label={authenticated?'快速新增标题':'试填日程'}
      aria-describedby={showPreview?'calendar-preview':'calendar-tip'}
      placeholder={quick?'明天 9:30–10:00 开会；校稿 45分钟':kind==='record'?'记下今天做了什么':'写下计划标题'}
      value={text} disabled={blocked} onFocus={()=>begin(kind)} onChange={e=>change(e.target.value)}
      onKeyDown={event=>{
        if (event.key!=='Enter' || event.nativeEvent.isComposing || event.shiftKey || !authenticated || showPreview) return;
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }}/>
    {draft&&manual&&<fieldset disabled={blocked}><CalendarFields draft={draft} calendar={calendar}/></fieldset>}
    {quick&&draft&&preview&&!preview.problem&&text.trim()&&<PlanTimes key={draft.id}
      draft={draft} rows={preview.rows} existing={existing} setDraft={calendar.setDraft}
      disabled={blocked||readOnly||calendar.checking||!!calendar.checkIssue}/>}
    {showPreview&&preview&&draft?<div className={styles.preview}>
      <div id="calendar-preview" role="status">
        {preview.problem || '本机识别 · 已选 '+chosen.length+' / '+preview.rows.length+' 项'}
        {!!overlaps&&<span className={styles.conflicts}> · {overlaps} 项时间重叠</span>}
      </div>
      <ReviewList rows={preview.rows} today={today} blocked={blocked} draft={draft}
        setDraft={calendar.setDraft} selectSource={selectSource}/>
      {canUse&&<p className={styles.tip}>{timed
        ? '按北京时间导出 '+timed+' 项定时日程'+(timed===chosen.length?'。':'，其余按全天。')
        : '未指定时刻，按全天日程导出。'}</p>}
      {!canUse&&preview.rows.length>1&&<p className={styles.tip}>
        {chosen.length?'请修改或取消勾选有问题的事项。':'请至少选一项。'}
      </p>}
      <div className={styles.actions}>
        {authenticated&&canUse&&<button className={styles.primary} type="button" disabled={blocked||readOnly}
          onClick={()=>void calendar.submitPlans(chosen)}>
          <Check/>{preview.rows.length>1?'确认添加 '+chosen.length+' 项':'确认添加'}
        </button>}
        {canUse&&<button className={authenticated?styles.outline:styles.primary} type="button" disabled={blocked}
          onClick={()=>{downloadCalendar(chosen);calendar.setDraft({...draft,downloaded:true});}}>
          <Download/>下载日历
        </button>}
        <button type="button" onClick={cancel} disabled={blocked}>取消</button>
      </div>
      {draft.downloaded&&<p className={styles.tip} role="status">已生成日历文件，可导入常用日历。</p>}
    </div>:<div className={styles.composeFoot}>
      <p id="calendar-tip" className={styles.tip}>{!authenticated?'只在本页试排，可下载日历文件。':
        quick?'换行或分号分隔，普通标题回车保存。':hasDetails&&draft&&!manual?'保存到 '+formatDateHeading(draft.date):'回车保存，日期和备注可手动调整。'}</p>
      <div className={styles.actions}>
        {authenticated?<>{text&&<button type="button" onClick={cancel} disabled={blocked} aria-label="取消新增"><X/></button>}
          <button type="submit" className={styles.primary} disabled={blocked||readOnly||!text.trim()}><Plus/>添加</button>
        </>:<button type="button" disabled={blocked} className={styles.primary}
          onClick={()=>change('明天 09:00–10:00 产品评审，09:40–10:10 拍摄；后天交稿')}>填入示例</button>}
      </div>
    </div>}
    {quick&&!text.trim()&&!readOnly&&!calendar.checkIssue&&!loading&&<NextHalfHour key={selectedDate}
      theme={theme} date={selectedDate} existing={existing} disabled={blocked||calendar.checking} onReserve={reserve}/>}
  </form>;
}
