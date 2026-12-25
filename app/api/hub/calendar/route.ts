import { z } from 'zod';
import { failure, HubError, json, readJson, readState, requireMutation, requireUser, writeState } from '@/lib/hub/server';
import {
  CalendarDataError, createCalendarPlans, deleteWorkPlan, deleteWorkRecord, isValidDateKey, parseCalendarValues, serializeCalendarValues,
  upsertWorkPlan, upsertWorkRecord, WORKSPACE_CALENDAR_MODULE_ID, type CalendarOperation, type CalendarStateMap,
} from '@/lib/hub/workspace-calendar';

export const dynamic = 'force-dynamic';

const date = z.string().refine(isValidDateKey);
const id = z.string().refine(value => value.trim().length > 0);
const entry = z.object({ id, date, title: z.string().trim().min(1), note: z.string() });
const plans = z.array(z.object({
  id: z.string().trim().min(1).max(100), date, title: z.string().trim().min(1).max(120),
})).min(2).max(12).refine(items => new Set(items.map(item => item.id)).size === items.length);
const command = z.object({
  expectedRevision: z.number().int().nonnegative().safe(),
  operation: z.discriminatedUnion('type', [
    z.object({ type: z.literal('create-plans'), input: plans }),
    z.object({ type: z.literal('upsert-record'), input: entry }),
    z.object({ type: z.literal('upsert-plan'), input: entry.extend({ sourceDate: date.optional(), status: z.enum(['todo', 'in_progress', 'done']) }) }),
    z.object({ type: z.literal('delete-record'), id, date }),
    z.object({ type: z.literal('delete-plan'), id, date }),
  ]),
});

function applyOperation(months: CalendarStateMap, op: CalendarOperation) {
  switch (op.type) {
    case 'create-plans': return createCalendarPlans(months, op.input);
    case 'upsert-record': return upsertWorkRecord(months, op.input);
    case 'upsert-plan': return upsertWorkPlan(months, op.input);
    case 'delete-record': return deleteWorkRecord(months, op.date, op.id);
    case 'delete-plan': return deleteWorkPlan(months, op.date, op.id);
  }
}

export async function PATCH(request: Request) {
  try {
    const owner = requireUser(request).userId;
    requireMutation(request);
    const query = new URL(request.url).searchParams;
    if (query.has('history') || query.has('revision')) throw new HubError('历史版本只读。请携带当前版本号保存。');
    const parsed = command.safeParse(await readJson(request));
    if (!parsed.success) throw new HubError('请检查日历日期、标题和保存版本，再次提交。');
    const { expectedRevision, operation } = parsed.data;
    const current = await readState(owner, WORKSPACE_CALENDAR_MODULE_ID);
    if (current.revision !== expectedRevision) {
      throw new HubError('日历有新版本，请先核对云端内容。', 409, { current });
    }
    const originals = new WeakMap<object, unknown>();
    const result = applyOperation(parseCalendarValues(current.values, originals), operation);
    if (!result.touched.length) return json(current);
    const values = serializeCalendarValues(current.values, result.months, result.touched, originals);
    return json(await writeState(owner, WORKSPACE_CALENDAR_MODULE_ID, { expectedRevision, values }));
  } catch (error) {
    return failure(error instanceof CalendarDataError ? new HubError(error.message, 422) : error);
  }
}
