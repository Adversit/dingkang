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

export type CalendarDraft =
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
    };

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

  const resetAccountData = useCallback(() => {
    savingRequestRef.current = null;
    editBase.current = null;
    setSaving(false);
    revisionRef.current = 0;
    ++loadSeqRef.current;
    setFailedChange(null);
    setMonths({});
    setDraft(null);
    setConflict(null);
    setError('');
    setSaveNotice('');
  }, []);

  const loadCalendar = useCallback(async (afterImport = false) => {
    const userId = session?.authenticated ? session.userId : undefined;
    if (!userId) {
      ownerRef.current = undefined;
      resetAccountData();
      setLoading(false);
      return;
    }
    const seq = ++loadSeqRef.current;
    ownerRef.current = userId;
    setLoading(true);
    if (!afterImport) setError('');
    try {
      const response = await fetch(`/api/hub/state/${WORKSPACE_CALENDAR_MODULE_ID}`, {
        cache: 'no-store',
        headers: { 'X-Hub-User-Id': userId },
      });
      const body = (await response.json().catch(() => ({}))) as Partial<StoredState> & { error?: string };
      if (!response.ok) {
        throw new Error(typeof body.error === 'string' ? body.error : '暂时无法读取工作台日历。');
      }
      if (seq !== loadSeqRef.current || ownerRef.current !== userId) return;
      const values = body.values && typeof body.values === 'object' ? body.values : {};
      revisionRef.current = typeof body.revision === 'number' ? body.revision : 0;
      const parsed = parseCalendarValues(values);
      setMonths(parsed);
      if (afterImport) {
        setConflict(previous => previous && { ...previous, latestValues: values, latestRevision: revisionRef.current,
          latestUpdatedAt: body.updatedAt ?? null });
      } else {
        setConflict(null);
      }
    } catch (cause) {
      if (seq === loadSeqRef.current && ownerRef.current === userId) {
        setError(cause instanceof Error ? cause.message : '暂时无法读取工作台日历。');
      }
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [resetAccountData, session?.authenticated, session?.userId]);

  useEffect(() => {
    if (!hubReady) return;
    if (session?.userId !== ownerRef.current) {
      resetAccountData();
    }
    void loadCalendar();
  }, [hubReady, session?.authenticated, session?.userId, loadCalendar, resetAccountData]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const commitOperation = useCallback(
    async (operation: CalendarOperation, sourceDraft: CalendarDraft | null = null, expectedRevision = revisionRef.current): Promise<boolean> => {
      const userId = session?.authenticated ? session.userId : undefined;
      if (!userId || ownerRef.current !== userId) {
        setError('请先登录私人空间后再保存日历记录。');
        return false;
      }
      if (savingRequestRef.current || loading) return false;
      const requestId = Symbol();
      savingRequestRef.current = requestId;
      setSaving(true);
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
    [flashNotice, loading, session?.authenticated, session?.userId],
  );

  const selectDate = useCallback((date: string) => {
    setSelectedDate(date);
    setCurrentMonth(monthKeyOf(date));
  }, []);

  const goToday = useCallback(() => {
    const nowToday = getTodayDate();
    setSelectedDate(nowToday);
    setCurrentMonth(monthKeyOf(nowToday));
  }, []);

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

  const submitDraft = useCallback(async () => {
    if (!draft) return;
    if (!draft.title.trim()) {
      setError('请填写标题。');
      return;
    }
    if (!isValidDateKey(draft.date)) {
      setError('请选择有效日期。');
      return;
    }
    const op: CalendarOperation =
      draft.kind === 'record'
        ? {
            type: 'upsert-record',
            input: { id: draft.id, date: draft.date, title: draft.title, note: draft.note },
          }
        : {
            type: 'upsert-plan',
            input: {
              id: draft.id,
              sourceDate: draft.sourceDate,
              date: draft.date,
              title: draft.title,
              note: draft.note,
              status: draft.status,
            },
          };
    const revision = draft.mode === 'edit' && editBase.current?.id === draft.id ? editBase.current.revision : revisionRef.current;
    const ok = await commitOperation(op, draft, revision);
    if (ok) {
      setSelectedDate(draft.date);
      setCurrentMonth(monthKeyOf(draft.date));
      setDraft(current => current === draft ? null : current);
    }
    return ok;
  }, [commitOperation, draft]);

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
    if (ok && change.sourceDraft) {
      selectDate(change.sourceDraft.date);
      setDraft(current => current === change.sourceDraft ? null : current);
    }
  }, [commitOperation, selectDate]);

  const retryFailedOperation = failedChange ? async () => {
    if (failedChange.sourceDraft && draft?.id === failedChange.sourceDraft.id && draft !== failedChange.sourceDraft) {
      await submitDraft();
    } else {
      await replayChange(failedChange, failedChange.expectedRevision);
    }
  } : null;

  const resolveConflictOverwrite = useCallback(async () => {
    if (conflict) await replayChange(conflict, conflict.latestRevision);
  }, [conflict, replayChange]);

  const resolveConflictAdoptCloud = useCallback(() => {
    if (!conflict) return;
    revisionRef.current = conflict.latestRevision;
    const parsed = parseCalendarValues(conflict.latestValues);
    setMonths(parsed);
    setConflict(null);
    setFailedChange(null);
    setDraft(current => current === conflict.sourceDraft ? null : current);
    setError('');
    flashNotice('已加载云端最新日历');
  }, [conflict, flashNotice]);

  return {
    today,
    selectedDate,
    currentMonth,
    months,
    loading,
    saving,
    error,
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
    reload: () => loadCalendar(),
    reloadAfterImport: () => loadCalendar(true),
  };
}
