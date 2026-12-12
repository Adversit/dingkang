'use client';

import { useState, type FormEvent } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Circle, Clock3, History, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { buildMonthGrid, formatDateHeading, formatMonthHeading, getAllPlans, getAllRecords, getDayItems, type PlanStatus, type WorkPlan } from '@/lib/hub/workspace-calendar';
import type { useWorkspaceCalendar } from '@/lib/hub/use-workspace-calendar';
import { parseCalendarIntent } from '@/lib/hub/calendar-intent';
import styles from './WorkspaceCalendar.module.css';

type Controller = ReturnType<typeof useWorkspaceCalendar>;
type EntryKind = 'plan' | 'record';
const statusText = { todo: '待办', in_progress: '进行中', done: '已完成' };
const nextStatus: Record<PlanStatus, PlanStatus> = { todo: 'in_progress', in_progress: 'done', done: 'todo' };
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

function GuestCalendar({ today, onSignIn }: { today: string; onSignIn: () => void }) {
  const [text, setText] = useState('');
  const intent = parseCalendarIntent(text, today);
  return <div className={styles.guest}>
    <p>本机试填，登录后可记录日程并同步到云端。</p>
    <input data-calendar-quick-add aria-label="试填日程" autoComplete="off" placeholder="明天下午三点开会"
      value={text} maxLength={120} onChange={e => setText(e.target.value)} />
    {intent && <div role="status" className={styles.intent}>{'problem' in intent ? intent.problem :
      <><strong>{formatDateHeading(intent.date)}</strong><p>{intent.title}</p></>}</div>}
    <button type="button" className="hub-button primary" onClick={onSignIn}>登录工作空间</button>
  </div>;
}

export default function WorkspaceCalendar({ calendar, authenticated, onSignIn }: {
  calendar: Controller;
  authenticated: boolean;
  onSignIn: () => void;
}) {
  const [kind, setKind] = useState<EntryKind>('plan');
  const [monthOpen, setMonthOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [options, setOptions] = useState(false);
  const { today, currentMonth, selectedDate, months, draft, saving, loading, conflict, error, saveNotice } = calendar;
  const locked = !authenticated || saving || loading || !!conflict;
  const allPlans = getAllPlans(months);
  const allRecords = getAllRecords(months);
  const day = getDayItems(months, selectedDate);
  const todayPlans = getDayItems(months, today).plans;
  const focus = todayPlans.find(p => p.status === 'in_progress') || todayPlans.find(p => p.status !== 'done')
    || allPlans.filter(p => p.status !== 'done').sort((a, b) => a.date.localeCompare(b.date))[0];
  const addDraft = draft?.mode === 'create' ? draft : null;
  const editDraft = draft?.mode === 'edit' ? draft : null;
  const intent = addDraft?.kind === 'plan' && !options ? parseCalendarIntent(addDraft.title, today) : null;
  const history = [
    ...allPlans.map(item => ({ item, kind: 'plan' as const })),
    ...allRecords.map(item => ({ item, kind: 'record' as const })),
  ].sort((a,b) => b.item.date.localeCompare(a.item.date) || b.item.updatedAt.localeCompare(a.item.updatedAt));
  const filteredHistory = history.filter(({ item }) => calendar.timelineTab === 'recent' ? !('status' in item) :
    'status' in item && (calendar.timelineTab === 'done' ? item.status === 'done' : item.status !== 'done'));

  function selectDay(date: string) {
    if (date === selectedDate) return true;
    if (editDraft && !confirm('放弃当前编辑并切换日期？')) return false;
    if (editDraft) calendar.setDraft(null);
    if (addDraft && addDraft.date === selectedDate) calendar.setDraft({ ...addDraft, date });
    calendar.selectDate(date);
    return true;
  }

  function startQuick(next: EntryKind) {
    if (locked || editDraft) return;
    setKind(next);
    if (addDraft?.kind === next) return;
    const date = addDraft?.date || selectedDate;
    if (next === 'plan') calendar.openNewPlan(date);
    else calendar.openNewRecord(date);
    if (addDraft) calendar.setDraft(fresh => fresh ? { ...fresh, title: addDraft.title, note: addDraft.note } : fresh);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!locked && !intent) void calendar.submitDraft();
  }

  function fields() {
    if (!draft) return null;
    return <div className={styles.fields}>
      <label>日期<input type="date" required value={draft.date} onChange={e => calendar.setDraft({ ...draft, date: e.target.value })} /></label>
      {draft.kind === 'plan' && <label>状态<select value={draft.status} onChange={e => calendar.setDraft({ ...draft, status: e.target.value as PlanStatus })}>
        {Object.entries(statusText).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>}
      <label className={styles.wide}>备注<textarea rows={2} maxLength={1000} value={draft.note} onChange={e => calendar.setDraft({ ...draft, note: e.target.value })} /></label>
    </div>;
  }

  function renderItems(entryKind: EntryKind) {
    const entries = entryKind === 'plan' ? day.plans : day.records;
    return <section className={styles.items}>
      <h4>{entryKind === 'plan' ? '工作计划' : '工作记录'}</h4>
      {!entries.length && <p className={styles.empty}>{entryKind === 'plan' ? '当天暂无计划。' : '当天暂无记录。'}</p>}
      <ul>{entries.map(item => {
        const plan = entryKind === 'plan' ? item as WorkPlan : null;
        if (editDraft?.id === item.id && editDraft.kind === entryKind) return <li key={item.id}>
          <form className={styles.edit} onSubmit={submit}>
            <label>标题<input autoFocus required maxLength={120} value={editDraft.title} onChange={e => calendar.setDraft({ ...editDraft, title: e.target.value })}/></label>
            {fields()}<div className={styles.actions}><button type="button" disabled={saving} onClick={() => calendar.setDraft(null)}>取消</button><button className="hub-button primary" disabled={locked}>保存</button></div>
          </form>
        </li>;
        return <li className={styles.entry} key={item.id}>
          {plan && <button type="button" className={styles.check} disabled={locked} title={statusText[plan.status]} aria-label={`将 ${item.title} 标为${statusText[nextStatus[plan.status]]}`} onClick={() => void calendar.cyclePlanStatus(plan,nextStatus[plan.status])}>
            {plan.status === 'done' ? <Check/> : plan.status === 'in_progress' ? <Clock3/> : <Circle/>}
          </button>}
          <div className={styles.entryBody}><strong data-done={plan?.status === 'done'}>{item.title}</strong>
            {plan && <small>{statusText[plan.status]}</small>}
            {item.note && <details><summary>备注</summary><p>{item.note}</p></details>}
          </div>
          <div className={styles.tools}>
            <button type="button" disabled={locked} aria-label={`改期或编辑 ${item.title}`} onClick={() => {
              const content = addDraft && (addDraft.title.trim() || addDraft.note.trim() || addDraft.date !== selectedDate || (addDraft.kind === 'plan' && addDraft.status !== 'todo'));
              if ((content || editDraft) && !confirm('放弃当前草稿并编辑这条日程？')) return;
              if (plan) calendar.openEditPlan(plan); else calendar.openEditRecord(item);
            }}><Pencil/></button>
            <button type="button" disabled={locked} aria-label={`删除 ${item.title}`} onClick={() => {
              if (confirm(`确认删除「${item.title}」？`)) void (plan ? calendar.removePlan(plan) : calendar.removeRecord(item));
            }}><Trash2/></button>
          </div>
        </li>;
      })}</ul>
    </section>;
  }

  return <section className={styles.workspace} aria-label="个人工作台与日历" id="workspace-calendar">
    <header className={styles.header}><div className={styles.heading}><CalendarDays/><h2>工作空间日历</h2></div>
      <div className={styles.actions}>
        <span role="status" className={styles.status}>{loading ? '同步中…' : saving ? '保存中…' : saveNotice}</span>
        <button type="button" onClick={() => selectDay(today)}>今天</button>
        <button type="button" aria-expanded={historyOpen} aria-controls="calendar-history" onClick={() => setHistoryOpen(!historyOpen)}><History size={16}/>历史总览</button>
      </div>
    </header>
    {error && <div className={styles.alert} role="alert"><p>{error}</p><div className={styles.actions}>
      {conflict ? <><button type="button" onClick={calendar.resolveConflictAdoptCloud} disabled={saving}>重新载入云端</button>
        <button type="button" onClick={() => void calendar.resolveConflictOverwrite()} disabled={saving}>在最新版上重新应用本次修改</button></> :
        calendar.retryFailedOperation && <button type="button" disabled={locked} onClick={() => void calendar.retryFailedOperation?.()}>重试</button>}
    </div></div>}
    <div className={styles.grid}>
      <div className={styles.left}>
        <div className={styles.month} data-calendar-surface="true" data-expanded={monthOpen}>
          <div className={styles.monthNav}><h3>{formatMonthHeading(currentMonth)}</h3>
            <button className={styles.monthToggle} type="button" aria-expanded={monthOpen} aria-controls="calendar-days" onClick={() => setMonthOpen(!monthOpen)}>{monthOpen ? '收起月历' : '展开月历'}<ChevronDown size={15}/></button>
            <div className={styles.arrows}><button type="button" aria-label="上一月" onClick={() => calendar.stepMonth(-1)}><ChevronLeft/></button><button type="button" aria-label="下一月" onClick={() => calendar.stepMonth(1)}><ChevronRight/></button></div>
          </div>
          <div className={styles.monthBody} id="calendar-days"><div className={styles.days}>{weekdays.map(w => <span key={w}>{w}</span>)}
            {buildMonthGrid(currentMonth).map(cell => {
              const items = getDayItems(months,cell.date);
              return <button type="button" key={cell.date} data-outside={!cell.inCurrentMonth} aria-current={cell.date===today?'date':undefined} aria-pressed={cell.date===selectedDate} aria-label={`${formatDateHeading(cell.date)}，${items.plans.length}项计划，${items.records.length}条记录`} onClick={() => selectDay(cell.date)}>
                {cell.day}<i data-plan={!!items.plans.length} data-record={!!items.records.length}/></button>;
            })}</div></div>
        </div>
        <div className={styles.focus} data-calendar-surface="true"><h3>今日重点</h3>
          {focus ? <div><button type="button" className={styles.focusTitle} onClick={() => selectDay(focus.date)}>{focus.title}</button><small>{focus.date} · {statusText[focus.status]}</small>
            <button type="button" disabled={locked} onClick={() => void calendar.cyclePlanStatus(focus,'done')}><Check size={16}/>标为完成</button></div> : <p className={styles.empty}>暂无待推进的计划。</p>}
        </div>
      </div>
      <div className={styles.agenda} data-calendar-surface="true">
        <h3>{formatDateHeading(selectedDate)}</h3>
        {authenticated ? <form onSubmit={submit} className={styles.quick}>
          <div className={styles.kinds} role="group" aria-label="新增类型">
            {(['plan','record'] as const).map(k => <button type="button" disabled={locked || !!editDraft} aria-pressed={(addDraft?.kind || kind) === k} key={k} onClick={() => startQuick(k)}>{k === 'plan' ? '计划' : '记录'}</button>)}
          </div>
          <div className={styles.quickLine}><input data-calendar-quick-add aria-label="快速新增标题" aria-describedby={intent ? 'calendar-preview' : undefined}
              placeholder={(addDraft?.kind || kind) === 'plan' && !options ? '明天下午三点开会' : '写下标题，回车即存…'} required autoComplete="off" maxLength={120} disabled={locked || !!editDraft} value={addDraft?.title || ''}
              onFocus={() => startQuick(kind)} onChange={e => {const title=e.target.value; if (!addDraft) startQuick(kind); calendar.setDraft(prev => prev?.mode === 'create' ? {...prev,title} : prev);}}/>
            <button type="button" aria-label="更多选项" aria-expanded={options} disabled={locked || !!editDraft} onClick={() => {startQuick(kind);setOptions(!options);}}><SlidersHorizontal/></button>
            {!intent && <button className="hub-button primary" disabled={locked || !!editDraft}><Plus size={16}/>添加</button>}
          </div>
          {addDraft && intent && <div className={styles.intent}>
            <div id="calendar-preview" role="status">{'problem' in intent ? intent.problem :
              <><strong>本机识别 · {formatDateHeading(intent.date)}</strong><p>{intent.title}</p></>}</div>
            <div className={styles.actions}>
              {'date' in intent && <button type="button" className="hub-button primary" disabled={locked} onClick={() => {
                const prepared = { ...addDraft, ...intent };
                calendar.setDraft(prepared);
                void calendar.submitDraft(prepared).then(ok => { if (!ok) setOptions(true); });
              }}>确认添加</button>}
              <button type="button" disabled={locked} onClick={() => {
                if ('date' in intent) calendar.setDraft({ ...addDraft, ...intent });
                setOptions(true);
              }}>手动填写</button>
              <button type="button" disabled={locked} onClick={() => calendar.setDraft(null)}>取消</button>
            </div>
          </div>}
          {addDraft && options && fields()}
        </form> : <GuestCalendar today={today} onSignIn={onSignIn}/>}
        {renderItems('plan')}{renderItems('record')}
      </div>
    </div>
    {historyOpen && <section id="calendar-history" className={styles.history} data-calendar-surface="true"><h3>历史总览</h3>
      <div className={styles.kinds} role="group" aria-label="历史筛选">{(['upcoming','done','recent'] as const).map((tab,i) =>
        <button key={tab} onClick={() => calendar.setTimelineTab(tab)} aria-pressed={calendar.timelineTab===tab}>{['待完成','已完成','工作记录'][i]}</button>)}</div>
      {filteredHistory.length ? <ul>{filteredHistory.map(({item,kind:entryKind}) => <li key={entryKind+item.id}><button onClick={() => {if(selectDay(item.date)) setHistoryOpen(false);}}>{item.date}　{item.title}</button></li>)}</ul> : <p className={styles.empty}>暂无对应条目。</p>}
    </section>}
  </section>;
}
