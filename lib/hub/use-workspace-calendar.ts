'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  WORKSPACE_CALENDAR_MODULE_ID,
  createEntryId,
  isValidDateKey,
  getTodayDate,
  monthKeyOf,
  parseCalendarValues,
  shiftMonth,
  type CalendarOperation,
  type CalendarStateMap,
  type PlanStatus,
  type WorkPlan,
  type WorkRecord,
} from './workspace-calendar';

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
  downloaded?: boolean;
};

type PlanDraft = Extract<CalendarDraft, {kind:'plan'}>;
type Series = {plans: PlanDraft[]; index: number};

function operationFor(draft: CalendarDraft): CalendarOperation {
  const {id, date, title, note} = draft;
  if (draft.kind==='record') return {type:'upsert-record',input:{id,date,title,note}};
  return {type:'upsert-plan',input:{id,date,title,note,status:draft.status,sourceDate:draft.sourceDate}};
}

type StoredState = {
  values: Record<string, string>;
  revision: number;
  updatedAt: string | null;
};

type PendingChange = {
  expectedRevision: number;
  operation: CalendarOperation;
  sourceDraft: CalendarDraft | null;
};

type ConflictState = PendingChange & {
  latestValues: Record<string, string>;
  latestRevision: number;
  latestUpdatedAt: string | null;
};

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

  const loadCalendar = useCallback(() => {
    if (!userId) return Promise.resolve();
    const seq = ++loadSeqRef.current;
    return fetch(`/api/hub/state/${WORKSPACE_CALENDAR_MODULE_ID}`, {
        cache: 'no-store',
        headers: { 'X-Hub-User-Id': userId },
    }).then(async response => {
      const body = (await response.json().catch(() => ({}))) as Partial<StoredState> & { error?: string };
      if (!response.ok || !body.values || typeof body.values !== 'object' ||
          typeof body.revision!=='number' || !Number.isSafeInteger(body.revision) || body.revision<0) {
        throw new Error(typeof body.error === 'string' ? body.error : '暂时无法读取工作台日历。');
      }
      if (seq !== loadSeqRef.current || ownerRef.current !== userId) return;
      const values = body.values;
      revisionRef.current = body.revision;
      setReadError('');
      const parsed = parseCalendarValues(values);
      setMonths(parsed);
      // A same-owner refresh updates the conflict target and leaves the choice to the user.
      const latestRevision = body.revision;
      setConflict(previous => previous && {...previous,latestValues:values,latestRevision,
        latestUpdatedAt:body.updatedAt ?? null});
      return true;
    }).catch(cause => {
      if (seq === loadSeqRef.current && ownerRef.current === userId) {
        setReadError(cause instanceof Error ? cause.message : '暂时无法读取工作台日历。');
      }
      return false;
    }).finally(() => {
      if (seq === loadSeqRef.current && ownerRef.current === userId) setLoading(false);
    });
  }, [userId]);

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
    if (!userId) return Promise.resolve(false);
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
        const body = await response.json() as Partial<StoredState> & { error?: string; current?: StoredState };
        if (savingRequestRef.current !== requestId || ownerRef.current !== userId) return false;
        if (response.status === 409 && body.current) {
          setConflict({
            latestValues: body.current.values, latestRevision: body.current.revision,
            latestUpdatedAt: body.current.updatedAt, expectedRevision, operation, sourceDraft,
          });
          setError('另一处更新了日历数据，已保留你的当前输入。请确认如何处理。');
          return false;
        }
        if (!response.ok || typeof body.revision !== 'number' || !body.values) {
          throw new Error(body.error || '保存失败，请保留当前输入后重试。');
        }
        ++loadSeqRef.current;
        setLoading(false);
        revisionRef.current = body.revision;
        if (sourceDraft?.mode === 'edit' && editBase.current?.id === sourceDraft.id) {
          editBase.current.revision = body.revision;
        }
        setMonths(parseCalendarValues(body.values));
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
    [flashNotice, hubReady, loading, readError, userId],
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

  // Each acknowledged row supplies the revision for the next one. On interruption
  // the current row and all remaining IDs stay frozen until an explicit retry.
  const saveSeries = useCallback(async (batch: Series, revision = revisionRef.current) => {
    if (!userId || ownerRef.current!==userId || !hubReady || loading || readError || savingRequestRef.current) return;
    for (let index=batch.index; index<batch.plans.length; index++) {
      const plan=batch.plans[index];
      setSeries({plans:batch.plans,index});
      const saved=await commitOperation(operationFor(plan),plan,revision);
      if (!saved || ownerRef.current!==userId) return;
      revision=revisionRef.current;
    }
    setSeries(null);
    setDraft(null);
    selectDate(batch.plans[0].date);
    flashNotice('已保存 '+batch.plans.length+' 项计划');
  },[userId,hubReady,loading,readError,commitOperation,selectDate,flashNotice]);

  function submitPlans(items: readonly {date:string; title:string}[]) {
    if (series || conflict || draft?.mode!=='create' || draft.kind!=='plan' || draft.manual) return;
    if (!items.length || items.length>12 || items.some(item=>!isValidDateKey(item.date) ||
        !item.title.trim() || item.title.length>120)) {
      setError('请检查日期和标题，再确认所选计划。');
      return;
    }
    const plans=items.map<PlanDraft>(({date,title},i)=>({
      kind:'plan',mode:'create',date,title,id:i ? createEntryId('plan') : draft.id,status:'todo',note:'',
    }));
    return saveSeries({plans,index:0});
  }

  function restoreRemainingDraft() {
    if (!series || savingRequestRef.current) return;
    const remaining=series.plans.slice(series.index);
    setDraft({
      ...remaining[0],
      date:selectedDate,
      id:createEntryId('plan'),
      title:remaining.map(plan=>plan.date+' '+plan.title).join('\n'),
    });
    setFailedChange(null);
    setSeries(null);
    setError('');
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
    if (series && change.sourceDraft===series.plans[series.index]) return saveSeries(series,revision);
    const ok = await commitOperation(change.operation, change.sourceDraft, revision);
    if (ok && change.sourceDraft) {
      selectDate(change.sourceDraft.date);
      setDraft(current => current === change.sourceDraft ? null : current);
    }
  }, [commitOperation, selectDate, series, saveSeries]);

  const retryFailedOperation = failedChange && (!failedChange.sourceDraft || draft === failedChange.sourceDraft ||
      series?.plans[series.index] === failedChange.sourceDraft)
    ? () => replayChange(failedChange, failedChange.expectedRevision) : null;

  const resolveConflictOverwrite = useCallback(async () => {
    if (conflict) await replayChange(conflict, conflict.latestRevision);
  }, [conflict, replayChange]);

  function resolveConflictAdoptCloud() {
    if (!conflict) return;
    revisionRef.current = conflict.latestRevision;
    const parsed = parseCalendarValues(conflict.latestValues);
    setMonths(parsed);
    setConflict(null);
    setFailedChange(null);
    if (series) restoreRemainingDraft();
    else setDraft(current => current === conflict.sourceDraft ? null : current);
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
    async reviewRemaining() {
      // A lost response can hide a saved row. Read it back before creating a new
      // draft so its ID can never be reused for a different selected item.
      if (!series || loading || conflict || !userId || savingRequestRef.current) return;
      if (await reload() && ownerRef.current===userId) restoreRemainingDraft();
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
