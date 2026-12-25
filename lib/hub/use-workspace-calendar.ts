'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WORKSPACE_CALENDAR_MODULE_ID,
  batchStatus,
  createEntryId,
  isValidDateKey,
  matchesCalendarChange,
  getTodayDate,
  monthKeyOf,
  parseCalendarValues,
  shiftMonth,
  type CalendarOperation,
  type CalendarStateMap,
  type NewCalendarPlan,
  type PlanStatus,
  type WorkPlan,
  type WorkRecord,
} from './workspace-calendar';
import type {CalendarEdit} from './calendar-review';

export type CalendarSession = {
  authenticated: boolean;
  userId?: string;
  displayName?: string;
} | null;

export type CalendarDraft = (
  | {
      kind: 'record';
      mode: 'create' | 'edit';
      id: string;
      date: string;
      title: string;
      note: string;
    }
  | {
      kind: 'plan';
      mode: 'create' | 'edit';
      id: string;
      sourceDate?: string;
      date: string;
      title: string;
      note: string;
      status: PlanStatus;
    }) & {
  manual?: boolean;
  choices?: Record<string,boolean>;
  edits?: Record<string,CalendarEdit>;
  downloaded?: boolean;
};

function operationFor(draft: CalendarDraft): CalendarOperation {
  const {id, date, title, note} = draft;
  if (draft.kind==='record') return {type:'upsert-record',input:{id,date,title,note}};
  return {type:'upsert-plan',input:{id,date,title,note,status:draft.status,sourceDate:draft.sourceDate}};
}

type Snapshot = {months:CalendarStateMap;revision:number};
type CalendarReply = {error?:string;current?:unknown}|null;
type Series = {plans:NewCalendarPlan[];keys:string[]};

function snapshot(data:unknown):Snapshot {
  const {values,revision}=(data??{}) as {values?:Record<string,string>;revision?:number};
  if (!values||typeof values!=='object'||Array.isArray(values)||Object.values(values).some(v=>typeof v!=='string')||
      typeof revision!=='number'||!Number.isSafeInteger(revision)||revision<0) {
    throw new Error('日历数据不完整，请重新核对。');
  }
  return {months:parseCalendarValues(values,new WeakMap()),revision};
}

type PendingChange = {
  expectedRevision: number;
  operation: CalendarOperation;
  sourceDraft: CalendarDraft | null;
};

type ConflictState = PendingChange & {latest: Snapshot};

export function useWorkspaceCalendar(session: CalendarSession, hubReady: boolean) {
  const today = getTodayDate();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [currentMonth, setCurrentMonth] = useState<string>(monthKeyOf(today));
  const [months, setMonths] = useState<CalendarStateMap>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [readError, setReadError] = useState('');
  const [series, setSeries] = useState<Series | null>(null);
  const [saveNotice, setSaveNotice] = useState('');
  const [draft, setDraft] = useState<CalendarDraft | null>(null);
  const [failedChange, setFailedChange] = useState<PendingChange | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const [timelineTab, setTimelineTab] = useState<'upcoming' | 'done' | 'recent'>('upcoming');

  const ownerRef = useRef<string | undefined>(undefined);
  const savingRequestRef = useRef<symbol | null>(null);
  const revisionRef = useRef<number>(0);
  const editBase = useRef<{ id: string; revision: number } | null>(null);
  const loadSeqRef = useRef(0);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashNotice = useCallback((message: string) => {
    setSaveNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setSaveNotice(''), 3200);
  }, []);

  const userId = session?.authenticated ? session.userId : undefined;
  const [displayOwner, setDisplayOwner] = useState<string>();
  if (userId !== displayOwner) {
    setDisplayOwner(userId);
    setLoading(!!userId);
    setSaving(false);
    setReadError('');
    setTimelineTab('upcoming');
    setSeries(null);
    setFailedChange(null);
    setMonths({});
    setDraft(null);
    setConflict(null);
    setError('');
    setSaveNotice('');
    setSelectedDate(today);
    setCurrentMonth(monthKeyOf(today));
  }

  const expireSession = useCallback(()=>{
    ++loadSeqRef.current;
    savingRequestRef.current=null;
    revisionRef.current=0;
    editBase.current=null;
    setSaving(false);
    setMonths({});
    setLoading(false);
    setTimelineTab('upcoming');
    setSelectedDate(today);
    setCurrentMonth(monthKeyOf(today));
    setDraft(null);
    setSeries(null);
    setFailedChange(null);
    setConflict(null);
    setError('');
    setSaveNotice('');
    setReadError('登录状态已变更，请刷新页面并重新登录。');
  },[today]);

  const loadCalendar = useCallback(() => {
    if (!userId) return Promise.resolve();
    const seq = ++loadSeqRef.current;
    return fetch(`/api/hub/state/${WORKSPACE_CALENDAR_MODULE_ID}`, {
        cache: 'no-store',
        headers: { 'X-Hub-User-Id': userId },
    }).then(async response => {
      const body = await response.json().catch(()=>null) as CalendarReply;
      if (seq !== loadSeqRef.current || ownerRef.current !== userId) return;
      if (response.status===401) return expireSession();
      if (!response.ok) {
        throw new Error(typeof body?.error === 'string' ? body.error : '暂时无法读取工作台日历。');
      }
      const latest = snapshot(body);
      revisionRef.current = latest.revision;
      setReadError('');
      setMonths(latest.months);
      // A same-owner refresh updates the conflict target and leaves the choice to the user.
      setConflict(previous => previous && {...previous,latest});
      return latest;
    }).catch(cause => {
      if (seq === loadSeqRef.current && ownerRef.current === userId) {
        setReadError(cause instanceof Error ? cause.message : '暂时无法读取工作台日历。');
      }
      return false as const;
    }).finally(() => {
      if (seq === loadSeqRef.current && ownerRef.current === userId) setLoading(false);
    });
  }, [userId,expireSession]);

  useEffect(() => {
    ownerRef.current = userId;
    return () => {
      ownerRef.current = undefined;
      savingRequestRef.current = null;
      editBase.current = null;
      revisionRef.current = 0;
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, [userId]);

  useEffect(() => {
    if (hubReady && userId) void loadCalendar();
  }, [hubReady, userId, loadCalendar]);

  const unsaved = !!(saving || conflict || series ||
    (draft && (userId || !draft.downloaded) && (draft.title.trim() || draft.note.trim())));
  useEffect(() => {
    if (!unsaved) return;
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload',guard);
    return () => window.removeEventListener('beforeunload',guard);
  },[unsaved]);

  function reload() {
    if (!userId) return Promise.resolve(false as const);
    setLoading(true);
    return loadCalendar();
  }

  const commitOperation = useCallback(
    async (operation: CalendarOperation, sourceDraft: CalendarDraft | null = null, expectedRevision = revisionRef.current): Promise<boolean> => {
      if (!userId || ownerRef.current !== userId) {
        setError('请先登录工作空间，再保存日历记录。');
        return false;
      }
      if (savingRequestRef.current || !hubReady || loading || readError) return false;
      const requestId = Symbol();
      savingRequestRef.current = requestId;
      setSaving(true);
      setSaveNotice('');
      setFailedChange(null);
      setError('');
      try {
        const response = await fetch('/api/hub/calendar', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-Hub-User-Id': userId },
          body: JSON.stringify({ expectedRevision, operation }),
        });
        const body = await response.json().catch(()=>null) as CalendarReply;
        if (savingRequestRef.current !== requestId || ownerRef.current !== userId) return false;
        if (response.status===401) {
          expireSession();
          return false;
        }
        const stale = response.status===409;
        if (!response.ok&&!stale) {
          throw new Error(typeof body?.error==='string'?body.error:'保存失败，请保留当前输入后重试。');
        }
        const latest = snapshot(stale?body?.current:body);
        const applied=matchesCalendarChange(latest.months,operation);
        if (stale && !(operation.type==='create-plans'&&applied)) {
          setConflict({latest,expectedRevision,operation,sourceDraft});
          setError('另一处更新了日历数据，已保留你的当前输入。请确认如何处理。');
          return false;
        }
        if (!applied || latest.revision<expectedRevision || (!stale&&latest.revision>expectedRevision+1)) {
          throw new Error('回执与本次安排不一致，请先核对云端内容。');
        }
        ++loadSeqRef.current;
        setLoading(false);
        revisionRef.current = latest.revision;
        if (sourceDraft?.mode === 'edit' && editBase.current?.id === sourceDraft.id) {
          editBase.current.revision = latest.revision;
        }
        setMonths(latest.months);
        setConflict(null);
        flashNotice('已保存到云端');
        return true;
      } catch (cause) {
        if (savingRequestRef.current === requestId && ownerRef.current === userId) {
          setFailedChange({ operation, sourceDraft, expectedRevision });
          setError(cause instanceof Error ? cause.message : '保存失败，请重试。');
        }
        return false;
      } finally {
        if (savingRequestRef.current === requestId) {
          savingRequestRef.current = null;
          setSaving(false);
        }
      }
    },
    [flashNotice, hubReady, loading, readError, userId,expireSession],
  );

  const selectDate = useCallback((date: string) => {
    setSelectedDate(date);
    setCurrentMonth(monthKeyOf(date));
  }, []);

  const goToday = useCallback(() => {
    if (draft?.mode==='edit' || series || conflict || saving) return;
    const nowToday = getTodayDate();
    if (draft && draft.date===selectedDate) setDraft({...draft,date:nowToday,downloaded:false});
    selectDate(nowToday);
  }, [draft, series, conflict, saving, selectedDate, selectDate]);

  const stepMonth = useCallback((delta: number) => {
    setCurrentMonth(prev => shiftMonth(prev, delta));
  }, []);

  const openNewRecord = useCallback((date: string) => {
    setDraft({ kind: 'record', mode: 'create', id: createEntryId('rec'), date, title: '', note: '' });
    setError('');
  }, []);

  const openEditRecord = useCallback((record: WorkRecord) => {
    editBase.current = { id: record.id, revision: revisionRef.current };
    setDraft({
      kind: 'record',
      mode: 'edit',
      id: record.id,
      date: record.date,
      title: record.title,
      note: record.note,
    });
    setError('');
  }, []);

  const openNewPlan = useCallback((date: string) => {
    setDraft({ kind: 'plan', mode: 'create', id: createEntryId('plan'), date, title: '', note: '', status: 'todo' });
    setError('');
  }, []);

  const openEditPlan = useCallback((plan: WorkPlan) => {
    editBase.current = { id: plan.id, revision: revisionRef.current };
    setDraft({
      kind: 'plan',
      mode: 'edit',
      id: plan.id,
      sourceDate: plan.date,
      date: plan.date,
      title: plan.title,
      note: plan.note,
      status: plan.status,
    });
    setError('');
  }, []);

  const submitDraft = useCallback(async (prepared?: CalendarDraft) => {
    const pending = prepared ?? draft;
    if (!pending) return;
    if (pending.title.trim().length>120) {
      setError('每项标题最多 120 个字符。');
      return;
    }
    if (!pending.title.trim()) {
      setError('请填写标题。');
      return;
    }
    if (!isValidDateKey(pending.date)) {
      setError('请选择有效日期。');
      return;
    }
    const op = operationFor(pending);
    const revision = pending.mode === 'edit' && editBase.current?.id === pending.id ? editBase.current.revision : revisionRef.current;
    const ok = await commitOperation(op, pending, revision);
    if (ok) {
      setSelectedDate(pending.date);
      setCurrentMonth(monthKeyOf(pending.date));
      setDraft(current => current === pending ? null : current);
    }
    return ok;
  }, [commitOperation, draft]);

  const finishSeries = useCallback((plans:NewCalendarPlan[])=>{
    setSeries(null);
    setDraft(null);
    selectDate(plans[0].date);
    flashNotice('已保存 '+plans.length+' 项计划');
  },[selectDate,flashNotice]);

  async function submitPlans(items: readonly {key:string; date:string; title:string}[]) {
    if (series || conflict || draft?.mode!=='create' || draft.kind!=='plan' || draft.manual ||
        !userId || ownerRef.current!==userId || !hubReady || loading || readError || savingRequestRef.current) return;
    if (!items.length || items.length>12 || items.some(item=>!isValidDateKey(item.date) ||
        !item.title.trim() || item.title.length>120)) {
      setError('请检查日期和标题，再确认所选计划。');
      return;
    }
    const plans=items.map(({date,title},i)=>({date,title:title.trim(),id:i?createEntryId('plan'):draft.id}));
    const operation: CalendarOperation = plans.length===1
      ? {type:'upsert-plan',input:{...plans[0],note:'',status:'todo'}}
      : {type:'create-plans',input:plans};
    setSeries({plans,keys:items.map(item=>item.key)});
    if (await commitOperation(operation,draft)) finishSeries(plans);
  }

  function reviewSeries(latest:Snapshot) {
    if (!series || savingRequestRef.current) return;
    setFailedChange(null);
    const status=batchStatus(latest.months,series.plans);
    setError(status==='collision'?'部分计划已在别处改动，请重新勾选要添加的项目。':'');
    if (status==='saved') {
      finishSeries(series.plans);
      return;
    }
    // Keep the original notice and row edits. New checks must not force-select a cloud duplicate.
    setDraft(previous=>{
      if (!previous) return null;
      const choices=Object.fromEntries(Object.entries(previous.choices??{}).filter(([,value])=>!value));
      if (status==='collision') for (const key of series.keys) choices[key]=false;
      return {...previous,id:createEntryId('plan'),downloaded:false,choices};
    });
    setSeries(null);
  }

  const removeRecord = useCallback(
    async (record: WorkRecord) => {
      await commitOperation({ type: 'delete-record', date: record.date, id: record.id });
    },
    [commitOperation],
  );

  const removePlan = useCallback(
    async (plan: WorkPlan) => {
      await commitOperation({ type: 'delete-plan', date: plan.date, id: plan.id });
    },
    [commitOperation],
  );

  const cyclePlanStatus = useCallback(
    async (plan: WorkPlan, nextStatus: PlanStatus) => {
      await commitOperation({
        type: 'upsert-plan',
        input: {
          id: plan.id,
          sourceDate: plan.date,
          date: plan.date,
          title: plan.title,
          note: plan.note,
          status: nextStatus,
        },
      });
    },
    [commitOperation],
  );

  const replayChange = useCallback(async (change: PendingChange, revision = revisionRef.current) => {
    const ok = await commitOperation(change.operation, change.sourceDraft, revision);
    if (ok && series) return finishSeries(series.plans);
    if (ok && change.sourceDraft) {
      selectDate(change.sourceDraft.date);
      setDraft(current => current === change.sourceDraft ? null : current);
    }
  }, [commitOperation, selectDate, series, finishSeries]);

  const retryFailedOperation = failedChange && (!failedChange.sourceDraft || draft === failedChange.sourceDraft)
    ? () => replayChange(failedChange, failedChange.expectedRevision) : null;

  const collision=!!(conflict&&series&&batchStatus(conflict.latest.months,series.plans)==='collision');
  const resolveConflictOverwrite = collision?null:async () => {
    if (conflict) await replayChange(conflict, conflict.latest.revision);
  };

  function resolveConflictAdoptCloud() {
    if (!conflict) return;
    revisionRef.current = conflict.latest.revision;
    setMonths(conflict.latest.months);
    setConflict(null);
    setFailedChange(null);
    if (series) return reviewSeries(conflict.latest);
    setDraft(current => current === conflict.sourceDraft ? null : current);
    setError('');
    flashNotice('已加载云端最新日历');
  }

  return {
    today,
    ownerKey:displayOwner,
    selectedDate,
    currentMonth,
    months,
    loading:loading || !hubReady,
    saving,
    error,
    readError,
    series,
    submitPlans,
    stopSeries() {
      if (!series || loading || conflict || savingRequestRef.current) return;
      setFailedChange(null);
      setSeries(null);
      setDraft(null);
      setError('');
    },
    async reviewSaved() {
      if (!series || loading || conflict || !userId || savingRequestRef.current) return;
      const latest=await reload();
      if (latest && ownerRef.current===userId) reviewSeries(latest);
    },
    saveNotice,
    draft,
    conflict,
    timelineTab,
    setTimelineTab,
    setDraft,
    setError,
    selectDate,
    goToday,
    stepMonth,
    openNewRecord,
    openEditRecord,
    openNewPlan,
    openEditPlan,
    submitDraft,
    removeRecord,
    removePlan,
    cyclePlanStatus,
    retryFailedOperation,
    resolveConflictOverwrite,
    resolveConflictAdoptCloud,
    reload,
    reloadAfterImport:reload,
  };
}
