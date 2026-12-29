import { z } from 'zod';
import { database, failure, HubError, json, readJson, readState, readStateRevision, requireMutation, requireUser, writeState } from '@/lib/hub/server';
import {applyDaySchedule} from '@/lib/hub/calendar-day';
import {
  CalendarDataError, createCalendarPlans, deleteWorkPlan, deleteWorkRecord, isValidDateKey, parseCalendarValues, serializeCalendarValues,
  scheduleDurations, upsertWorkPlan, upsertWorkRecord, WORKSPACE_CALENDAR_MODULE_ID, type CalendarOperation, type CalendarStateMap, type DaySchedule,
} from '@/lib/hub/workspace-calendar';

export const dynamic = 'force-dynamic';

/** Recheck a known personal calendar without transferring or parsing unchanged month buckets. */
export async function GET(request: Request) {
  try {
    const owner = requireUser(request).userId;
    const known = request.headers.get('X-Hub-Calendar-Revision');
    if (!request.headers.has('X-Hub-User-Id') || new URL(request.url).search || !known ||
        !/^(0|[1-9]\d*)$/.test(known) || !Number.isSafeInteger(Number(known))) {
      throw new HubError('请使用当前账号和日历版本核对。');
    }
    const revision = Number(known);
    const row = await database().prepare(
      'SELECT revision,updated_at,CASE WHEN revision>? THEN values_json END AS values_json ' +
      'FROM hub_states WHERE owner_id=? AND module_id=?',
    ).bind(revision, owner, WORKSPACE_CALENDAR_MODULE_ID)
      .first<{revision: number; updated_at: string; values_json: string | null}>();
    if ((row?.revision ?? 0) === revision) {
      return new Response(null, {status: 204, headers: {'Cache-Control': 'private, no-store'}});
    }
    if (!row || row.revision < revision) throw new HubError('云端版本暂时落后，请稍后重新核对。', 409);
    if (!row.values_json) throw new HubError('无法读取最新日历，请重试。', 503);
    return json({values: JSON.parse(row.values_json), revision: row.revision, updatedAt: row.updated_at});
  } catch (error) {
    return failure(error);
  }
}

const date = z.string().refine(isValidDateKey);
const id = z.string().refine(value => value.trim().length > 0);
const entry = z.object({ id, date, title: z.string().trim().min(1), note: z.string() });
const plans = z.array(z.object({
  id: z.string().trim().min(1).max(100), date, title: z.string().trim().min(1).max(120),
})).min(2).max(12).refine(items => new Set(items.map(item => item.id)).size === items.length);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const slots = z.array(z.object({
  id:z.string().min(1).max(100),start:clock,end:clock,
}).strict()).min(1).max(12).refine(items=>new Set(items.map(item=>item.id)).size===items.length);
const command = z.object({
  expectedRevision: z.number().int().nonnegative().safe(),
  operation: z.discriminatedUnion('type', [
    z.object({ type: z.literal('create-plans'), input: plans }),
    z.object({type:z.literal('schedule-day'),direction:z.enum(['assign','undo']),date,
      duration:z.number().refine(minutes=>scheduleDurations.includes(minutes)),slots}).strict(),
    z.object({ type: z.literal('upsert-record'), input: entry }),
    z.object({ type: z.literal('upsert-plan'), input: entry.extend({ sourceDate: date.optional(), status: z.enum(['todo', 'in_progress', 'done']) }) }),
    z.object({ type: z.literal('delete-record'), id, date }),
    z.object({ type: z.literal('delete-plan'), id, date }),
  ]),
});

function applyOperation(months: CalendarStateMap, op: Exclude<CalendarOperation,DaySchedule>) {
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
    if (operation.type==='schedule-day'&&!request.headers.has('X-Hub-User-Id')) {
      throw new HubError('请用当前登录账号重新预览。',401);
    }
    const current = await readState(owner, WORKSPACE_CALENDAR_MODULE_ID);
    if (current.revision !== expectedRevision) {
      throw new HubError('日历有新版本，请先核对云端内容。', 409, { current });
    }
    const originals = new WeakMap<object, unknown>();
    const months = parseCalendarValues(current.values, originals);
    const previous = operation.type==='schedule-day'&&operation.direction==='undo'&&expectedRevision>1
      ? await readStateRevision(owner, WORKSPACE_CALENDAR_MODULE_ID, expectedRevision-1) : null;
    const result = operation.type==='schedule-day'
      ? applyDaySchedule(months,operation,originals,previous?parseCalendarValues(previous.values,originals):undefined)
      : applyOperation(months,operation);
    if (!result.touched.length) return json(current);
    const values = serializeCalendarValues(current.values, result.months, result.touched, originals);
    return json(await writeState(owner, WORKSPACE_CALENDAR_MODULE_ID, { expectedRevision, values }));
  } catch (error) {
    return failure(error instanceof CalendarDataError ? new HubError(error.message, 422) : error);
  }
}
