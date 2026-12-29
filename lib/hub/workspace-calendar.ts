/** Pure state, date, and serialization helpers for the homepage workspace calendar (`hub-workspace-calendar`). */

export const WORKSPACE_CALENDAR_MODULE_ID = 'hub-workspace-calendar';
export const WORKSPACE_CALENDAR_TIMEZONE = 'Asia/Shanghai';
export const WORKSPACE_CALENDAR_SCHEMA_VERSION = '1';

export type PlanStatus = 'todo' | 'in_progress' | 'done';

export type WorkRecord = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkPlan = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  note: string;
  status: PlanStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
};

type CalendarEntryInput = { id: string; date: string; title: string; note: string };
export type NewCalendarPlan = Pick<CalendarEntryInput,'id'|'date'|'title'>;
export const scheduleDurations = [15,30,45,60,90];
export type DaySchedule = {
  type:'schedule-day';
  direction:'assign'|'undo';
  date:string;
  duration:number;
  slots:{id:string;start:string;end:string}[];
};
export type CalendarOperation =
  | DaySchedule
  | { type: 'create-plans'; input: NewCalendarPlan[] }
  | { type: 'upsert-record'; input: CalendarEntryInput }
  | { type: 'upsert-plan'; input: CalendarEntryInput & { sourceDate?: string; status: PlanStatus } }
  | { type: 'delete-record' | 'delete-plan'; id: string; date: string };

export type MonthBucket = {
  records: WorkRecord[];
  plans: WorkPlan[];
};

export type CalendarStateMap = Record<string, MonthBucket>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_PREFIX = 'month:';
const MONTH_RE = /^\d{4}-\d{2}$/;

/** Returns today's natural date (`YYYY-MM-DD`) in `Asia/Shanghai` by default. */
export function getTodayDate(now = new Date(), timeZone = WORKSPACE_CALENDAR_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find(p => p.type === 'year')?.value ?? '2026';
  const month = parts.find(p => p.type === 'month')?.value ?? '01';
  const day = parts.find(p => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function monthKeyOf(date: string): string {
  return date.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthHeading(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${y} 年 ${m} 月`;
}

export function formatDateHeading(date: string): string {
  if (!isValidDateKey(date)) return date;
  const [y, m, d] = date.split('-').map(Number);
  const weekdayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${y}年${m}月${d}日 ${weekdayNames[dt.getUTCDay()]}`;
}

export type CalendarCell = {
  date: string;
  day: number;
  inCurrentMonth: boolean;
};

/** Builds a Monday-first 6-week (42-cell) month grid for `YYYY-MM`. */
export function buildMonthGrid(month: string): CalendarCell[] {
  const [y, m] = month.split('-').map(Number);
  const firstDay = new Date(Date.UTC(y, m - 1, 1));
  const mondayIndex = (firstDay.getUTCDay() + 6) % 7; // 0 = Mon .. 6 = Sun
  const start = new Date(Date.UTC(y, m - 1, 1 - mondayIndex));
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(start.getTime() + i * 86_400_000);
    const cy = cur.getUTCFullYear();
    const cm = String(cur.getUTCMonth() + 1).padStart(2, '0');
    const cd = String(cur.getUTCDate()).padStart(2, '0');
    const date = `${cy}-${cm}-${cd}`;
    cells.push({
      date,
      day: cur.getUTCDate(),
      inCurrentMonth: `${cy}-${cm}` === month,
    });
  }
  return cells;
}

function normalizeRecord(raw: unknown): WorkRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id || typeof item.date !== 'string' || !isValidDateKey(item.date)) return null;
  if (typeof item.title !== 'string' || !item.title.trim()) return null;
  return {
    ...item,
    id: item.id,
    date: item.date,
    title: item.title,
    note: typeof item.note === 'string' ? item.note : '',
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
  };
}

function normalizePlan(raw: unknown): WorkPlan | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id || typeof item.date !== 'string' || !isValidDateKey(item.date)) return null;
  if (typeof item.title !== 'string' || !item.title.trim()) return null;
  const status: PlanStatus = item.status === 'in_progress' || item.status === 'done' ? item.status : 'todo';
  return {
    ...item,
    id: item.id,
    date: item.date,
    title: item.title,
    note: typeof item.note === 'string' ? item.note : '',
    status,
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    completedAt: status === 'done' && typeof item.completedAt === 'string' ? item.completedAt : undefined,
  };
}

export class CalendarDataError extends Error {}

// Keep the exact stored form of rows that the operation does not edit, including
// older optional fields and metadata supplied by compatible backup producers.
type OriginalCalendarRows = WeakMap<object, unknown>;

export function parseMonthBucket(raw?: string, originals?: OriginalCalendarRows): MonthBucket {
  try {
    const obj: unknown = JSON.parse(raw ?? '');
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new CalendarDataError();
    const data = obj as Record<string, unknown>;
    function readRows<T extends object>(value: unknown, normalize: (row: unknown) => T | null): T[] {
      if (value === undefined) return [];
      if (!Array.isArray(value)) {
        if (originals) throw new CalendarDataError();
        return [];
      }
      const result: T[] = [];
      for (const rawRow of value) {
        const row = normalize(rawRow);
        if (row) {
          originals?.set(row, rawRow);
          result.push(row);
        } else if (originals) throw new CalendarDataError();
      }
      return result;
    }
    return { ...data, records: readRows(data.records, normalizeRecord), plans: readRows(data.plans, normalizePlan) };
  } catch {
    if (originals) throw new CalendarDataError('日历备份的月份数据无法完整读取。请先导出备份并修复，再保存更改。');
    return { records: [], plans: [] };
  }
}

export function parseCalendarValues(values: Record<string, string>, originals?: OriginalCalendarRows): CalendarStateMap {
  if (originals && values.schemaVersion !== undefined && values.schemaVersion !== WORKSPACE_CALENDAR_SCHEMA_VERSION) {
    throw new CalendarDataError('当前版本无法安全修改这份日历。请先导出备份并核对数据版本。');
  }
  const map: CalendarStateMap = {};
  for (const [key, raw] of Object.entries(values)) {
    if (!key.startsWith(MONTH_KEY_PREFIX)) continue;
    const month = key.slice(MONTH_KEY_PREFIX.length);
    if (!MONTH_RE.test(month)) continue;
    map[month] = parseMonthBucket(raw, originals);
  }
  return map;
}

export function serializeCalendarValues(
  baseValues: Record<string, string>,
  months: CalendarStateMap,
  touchedMonths: Iterable<string>,
  originals?: OriginalCalendarRows,
): Record<string, string> {
  const next: Record<string, string> = {
    ...baseValues,
    schemaVersion: WORKSPACE_CALENDAR_SCHEMA_VERSION,
  };
  for (const month of touchedMonths) {
    if (!MONTH_RE.test(month)) continue;
    const bucket = months[month] ?? { records: [], plans: [] };
    next[`${MONTH_KEY_PREFIX}${month}`] = JSON.stringify(bucket, originals ? (_key, value) => originals.get(value) ?? value : undefined);
  }
  return next;
}

export function createEntryId(prefix: 'rec' | 'plan'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// A calendar entry keeps its ID when moved. Older snapshots can contain the
// same ID in two months; editing that entry repairs both in one CAS write.
function originalEntry<T extends WorkRecord>(
  months: CalendarStateMap,
  select: (bucket: MonthBucket) => T[],
  id: string,
): T | undefined {
  let original: T | undefined;
  for (const bucket of Object.values(months)) {
    for (const entry of select(bucket)) {
      if (entry.id === id && (!original || Date.parse(entry.createdAt) < Date.parse(original.createdAt))) {
        original = entry;
      }
    }
  }
  return original;
}

function storeCalendarEntry(
  months: CalendarStateMap,
  key: keyof MonthBucket,
  id: string,
  entry: WorkRecord | WorkPlan | null,
) {
  const next = { ...months };
  const target = entry ? monthKeyOf(entry.date) : null;
  const touched: string[] = [];
  for (const [month, bucket] of Object.entries(months)) {
    const items = bucket[key];
    if (!items.some(item => item.id === id)) continue;
    if (month === target && entry) {
      const first = items.findIndex(item => item.id === id);
      const unique = items.findIndex((item, index) => index > first && item.id === id) === -1;
      if (items[first] === entry && unique) continue;
      const updated = items.filter((item, i) => item.id !== id || i === first);
      updated[first] = entry;
      next[month] = { ...bucket, [key]: updated };
    } else {
      next[month] = { ...bucket, [key]: items.filter(item => item.id !== id) };
    }
    touched.push(month);
  }
  if (target && entry && !months[target]?.[key].some(item => item.id === id)) {
    const bucket = months[target] ?? { records: [], plans: [] };
    next[target] = { ...bucket, [key]: [entry, ...bucket[key]] };
    touched.push(target);
  }
  return { months: touched.length ? next : months, touched };
}

export function upsertWorkRecord(
  months: CalendarStateMap,
  input: { id?: string; date: string; title: string; note: string },
  nowIso = new Date().toISOString(),
) {
  const id = input.id || createEntryId('rec');
  const existing = originalEntry(months, bucket => bucket.records, id);
  const title = input.title.trim(), note = input.note.trim();
  const record = existing && existing.date === input.date && existing.title === title && existing.note === note
    ? existing
    : { ...existing, id, date: input.date, title, note, createdAt: existing?.createdAt ?? nowIso, updatedAt: nowIso };
  return { ...storeCalendarEntry(months, 'records', id, record), record };
}

export function deleteWorkRecord(months: CalendarStateMap, _date: string, id: string) {
  const removed = originalEntry(months, bucket => bucket.records, id) ?? null;
  return { ...storeCalendarEntry(months, 'records', id, null), removed };
}

export function upsertWorkPlan(
  months: CalendarStateMap,
  input: { id?: string; sourceDate?: string; date: string; title: string; note: string; status: PlanStatus },
  nowIso = new Date().toISOString(),
) {
  const id = input.id || createEntryId('plan');
  const existing = originalEntry(months, bucket => bucket.plans, id);
  const title = input.title.trim(), note = input.note.trim();
  const completedAt = input.status === 'done' ? existing?.completedAt || nowIso : undefined;
  const plan = existing && existing.date === input.date && existing.title === title && existing.note === note
    && existing.status === input.status && existing.completedAt === completedAt
    ? existing
    : { ...existing, id, date: input.date, title, note, status: input.status,
        createdAt: existing?.createdAt ?? nowIso, updatedAt: nowIso, completedAt };
  return { ...storeCalendarEntry(months, 'plans', id, plan), plan };
}

export function deleteWorkPlan(months: CalendarStateMap, _date: string, id: string) {
  const removed = originalEntry(months, bucket => bucket.plans, id) ?? null;
  return { ...storeCalendarEntry(months, 'plans', id, null), removed };
}

/** A lost response is safe to acknowledge only if every original ID and its content match. */
export function batchStatus(months: CalendarStateMap, input: readonly NewCalendarPlan[]) {
  const expected = new Map(input.map(item=>[item.id,item]));
  const matched = new Set<string>();
  for (const [month,bucket] of Object.entries(months)) {
    for (const plan of bucket.plans) {
      const wanted = expected.get(plan.id);
      if (!wanted) continue;
      if (matched.has(plan.id) || month!==monthKeyOf(wanted.date) || plan.date!==wanted.date ||
          plan.title!==wanted.title || plan.note || plan.status!=='todo') return 'collision';
      matched.add(plan.id);
    }
  }
  return !matched.size ? 'new' : matched.size===input.length ? 'saved' : 'collision';
}

export function createCalendarPlans(months: CalendarStateMap, input: readonly NewCalendarPlan[]) {
  const state = batchStatus(months,input);
  if (state==='saved') return {months,touched:[]};
  if (state==='collision') throw new CalendarDataError('这组计划有项目已被修改或移动，请重新核对日历。');
  const now = new Date().toISOString();
  const next = {...months};
  const touched = new Set<string>();
  for (const item of input) {
    const month = monthKeyOf(item.date);
    if (!touched.has(month)) {
      const before = months[month]??{plans:[],records:[]};
      next[month] = {...before,plans:[...before.plans]};
      touched.add(month);
    }
    next[month].plans.unshift({...item,status:'todo',note:'',createdAt:now,updatedAt:now});
  }
  return {months:next,touched:[...touched]};
}

export function calendarTarget(months: CalendarStateMap, operation: Exclude<CalendarOperation,DaySchedule|{type:'create-plans'}>) {
  const plan=operation.type==='upsert-plan'||operation.type==='delete-plan';
  const id='input' in operation?operation.input.id:operation.id;
  return plan?originalEntry(months,bucket=>bucket.plans,id):originalEntry(months,bucket=>bucket.records,id);
}

export function matchesCalendarChange(months: CalendarStateMap, operation: Exclude<CalendarOperation,DaySchedule>) {
  if (operation.type==='create-plans') return batchStatus(months,operation.input)==='saved';
  const entry=calendarTarget(months,operation);
  if (!('input' in operation)) return !entry;
  return !!entry && entry.date===operation.input.date && entry.title===operation.input.title.trim() &&
    entry.note===operation.input.note.trim() &&
    (operation.type==='upsert-record'||('status' in entry&&entry.status===operation.input.status));
}

export function getDayItems(months: CalendarStateMap, date: string): { records: WorkRecord[]; plans: WorkPlan[] } {
  const bucket = months[monthKeyOf(date)];
  if (!bucket) return { records: [], plans: [] };
  return {
    records: bucket.records.filter(r => r.date === date),
    plans: bucket.plans.filter(p => p.date === date),
  };
}

export function getAllRecords(months: CalendarStateMap): WorkRecord[] {
  return Object.values(months)
    .flatMap(b => b.records)
    .sort((a, b) => (a.date !== b.date ? b.date.localeCompare(a.date) : b.updatedAt.localeCompare(a.updatedAt)));
}

export function getAllPlans(months: CalendarStateMap): WorkPlan[] {
  return Object.values(months)
    .flatMap(b => b.plans)
    .sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : b.updatedAt.localeCompare(a.updatedAt)));
}
