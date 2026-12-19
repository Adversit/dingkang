'use client';

import {useRef, type FormEvent} from 'react';
import {Check, Download, Edit3, LogIn, Plus, SlidersHorizontal, X} from 'lucide-react';
import {parseCalendarNote, type CalendarLine} from '@/lib/hub/calendar-intent';
import {calendarFile} from '@/lib/hub/calendar-file';
import {createEntryId, formatDateHeading, type PlanStatus} from '@/lib/hub/workspace-calendar';
import type {CalendarDraft, useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import styles from './WorkspaceCalendar.module.css';

type Controller = ReturnType<typeof useWorkspaceCalendar>;
type Entry = {date:string; title:string};

export const statusText = {todo:'待办',in_progress:'进行中',done:'已完成'};

export function downloadCalendar(items:readonly Entry[]) {
  const body=calendarFile(items,createEntryId('plan'));
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}));
  link.download='日程-'+items[0].date+'.ics';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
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
    <p role="status">已保存 {series.index} / {series.plans.length} 项</p>
    <ol>{series.plans.map((plan,i)=><li key={plan.id} data-received={i<series.index}>
      <span>{fieldsDate(plan.date,today)}</span><strong>{plan.title}</strong>
      <small>{i<series.index?'已保存':i===series.index&&calendar.saving?'正在保存':'待保存'}</small>
    </li>)}</ol>
    {!calendar.saving&&<div className={styles.actions}>
      {!calendar.conflict&&<button type="button" disabled={calendar.loading} onClick={()=>void calendar.reviewRemaining()}>核对后修改剩余项</button>}
      <button type="button" onClick={()=>downloadCalendar(series.plans.slice(series.index))}><Download/>下载未保存项</button>
      {!calendar.conflict&&<button type="button" disabled={calendar.loading} onClick={()=>{
        if (confirm('停止这次排期并清空待处理内容？已经保存的日程会保留。')) calendar.stopSeries();
      }}>停止排期</button>}
    </div>}
  </section>;
}

type Props = {
  calendar:Controller;
  authenticated:boolean;
  existing:readonly Entry[];
  onSignIn:()=>void;
  signInLabel?:string;
};

export default function WorkspaceCalendarComposer({calendar,authenticated,existing,onSignIn,signInLabel='登录工作空间'}:Props) {
  const {draft,series,selectedDate,today,loading,saving,conflict,readError}=calendar;
  const input=useRef<HTMLTextAreaElement>(null);
  const kind=draft?.kind??'plan';
  const text=draft?.title??'';
  const manual=!!draft?.manual;
  const blocked=!!(loading||saving||conflict);
  const readOnly=!!readError;
  const hasDetails=!!draft && (draft.date!==selectedDate || !!draft.note.trim() ||
    (draft.kind==='plan'&&draft.status!=='todo'));
  const quick=kind==='plan'&&!manual&&!hasDetails;
  const preview=quick ? parseCalendarNote(text,today,draft?.date||selectedDate,existing) : null;
  const showPreview=!!(preview && (preview.assisted||(!authenticated&&text.trim())));
  const checked=(row:CalendarLine)=>draft?.choices?.[row.key] ?? !row.duplicate;
  const chosen=preview?.rows.filter(checked)??[];
  const canUse=!!chosen.length&&!preview?.problem&&chosen.every(row=>!row.problem);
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
    calendar.setDraft(current=>current ? {...current,title:value,downloaded:false} : null);
    if (calendar.error&&!conflict) calendar.setError('');
  }

  function toggleManual() {
    if (!draft) begin(kind);
    calendar.setDraft(current=>{
      if (!current) return null;
      if (current.manual) return {...current,manual:false};
      const line=first && !first.problem ? {date:first.date,title:first.title} : {};
      return {...current,...line,manual:true,choices:undefined};
    });
  }

  function selectSource(row:CalendarLine) {
    const field=input.current!;
    field.focus();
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
      placeholder={quick?'例如，明天开会，后天交稿':kind==='record'?'记下今天做了什么':'写下计划标题'}
      value={text} disabled={blocked} onFocus={()=>begin(kind)} onChange={e=>change(e.target.value)}
      onKeyDown={event=>{
        if (event.key!=='Enter' || event.nativeEvent.isComposing || event.shiftKey || !authenticated || showPreview) return;
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }}/>
    {draft&&manual&&<fieldset disabled={blocked}><CalendarFields draft={draft} calendar={calendar}/></fieldset>}
    {showPreview&&preview&&draft?<div className={styles.preview}>
      <div id="calendar-preview" role="status">
        {preview.problem || '本机识别 · 已选 '+chosen.length+' / '+preview.rows.length+' 项'}
      </div>
      <ol>{preview.rows.map((row,index)=><li key={row.key} data-invalid={!!row.problem} data-chosen={checked(row)}>
        <label>
          <input type="checkbox" aria-label={'选择第'+(index+1)+'项'} checked={checked(row)} disabled={blocked}
            onChange={e=>calendar.setDraft({...draft,choices:{...draft.choices,[row.key]:e.target.checked},downloaded:false})}/>
          <span>{row.date && <time dateTime={row.date}>{fieldsDate(row.date,today)}</time>}
            <strong>{row.title}</strong>
            {row.duplicate&&<small>{row.duplicate==='existing'?'当天已有此计划':'清单中已出现'}</small>}
            {row.problem&&<small>{row.problem}</small>}
          </span>
        </label>
        <button type="button" aria-label={'修改第'+(index+1)+'项'} onClick={()=>selectSource(row)} disabled={blocked}><Edit3/></button>
      </li>)}</ol>
      {canUse&&<p className={styles.tip}>按全天日程导出，时刻保留在标题里。</p>}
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
        quick?'分号分隔多件事，普通标题回车保存。':hasDetails&&draft&&!manual?'保存到 '+formatDateHeading(draft.date):'回车保存，日期和备注可手动调整。'}</p>
      <div className={styles.actions}>
        {authenticated?<>{text&&<button type="button" onClick={cancel} disabled={blocked} aria-label="取消新增"><X/></button>}
          <button type="submit" className={styles.primary} disabled={blocked||readOnly||!text.trim()}><Plus/>添加</button>
        </>:<button type="button" disabled={blocked} className={styles.primary}
          onClick={()=>change('明天上午开会，下午写周报；后天跑步')}>填入示例</button>}
      </div>
    </div>}
  </form>;
}
